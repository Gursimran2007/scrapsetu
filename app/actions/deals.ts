"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireBusiness } from "@/lib/business";
import { performTransition, actorRoleForDeal } from "@/lib/deal-transitions";
import {
  isWeightVarianceExceeded,
  reviseAmountsForWeight,
} from "@/lib/deal-amounts";
import { maskContactDetails } from "@/lib/contact-masking";
import { WEIGHT_TOLERANCE } from "@/lib/constants";
import { formatDateIst, formatQty } from "@/lib/format";
import type { ActionResult } from "@/app/actions/business";
import type { Json, Tables } from "@/lib/database.types";

async function loadDealForParty(dealId: string): Promise<
  | { deal: Tables<"deals">; business: Tables<"businesses">; role: "buyer" | "seller" }
  | { error: string }
> {
  const business = await requireBusiness();
  const supabase = await createClient();
  const { data: deal } = await supabase
    .from("deals")
    .select("*")
    .eq("id", dealId)
    .maybeSingle();
  if (!deal) return { error: "Deal not found." };
  const role = actorRoleForDeal(deal, business.id, false);
  if (role !== "buyer" && role !== "seller") {
    return { error: "You are not a party to this deal." };
  }
  return { deal, business, role };
}

function revalidateDeal(dealId: string) {
  revalidatePath(`/app/deals/${dealId}`);
  revalidatePath("/app/deals");
}

const pickupSchema = z.object({
  deal_id: z.uuid(),
  pickup_date: z.iso.date("Pick a pickup date"),
  note: z.string().trim().max(500).optional().or(z.literal("")),
});

export async function schedulePickupAction(input: unknown): Promise<ActionResult> {
  const parsed = pickupSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  const ctx = await loadDealForParty(parsed.data.deal_id);
  if ("error" in ctx) return ctx;

  const supabase = await createClient();
  const userId = (await supabase.auth.getUser()).data.user?.id ?? null;

  const result = await performTransition({
    dealId: ctx.deal.id,
    to: "pickup_scheduled",
    actor: { userId, role: ctx.role },
    note: parsed.data.note || `Pickup scheduled for ${parsed.data.pickup_date}`,
    metadata: { pickup_date: parsed.data.pickup_date },
    notifyParties: {
      templateKey: "pickup_scheduled",
      payload: { date: formatDateIst(parsed.data.pickup_date) },
      to: [ctx.role === "seller" ? "buyer" : "seller"],
    },
  });
  if (result.error) return { error: result.error };

  revalidateDeal(ctx.deal.id);
  return {};
}

const simpleTransitionSchema = z.object({
  deal_id: z.uuid(),
  to: z.enum(["in_transit", "delivered"]),
});

export async function markTransitOrDeliveredAction(
  input: unknown
): Promise<ActionResult> {
  const parsed = simpleTransitionSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid input" };
  const ctx = await loadDealForParty(parsed.data.deal_id);
  if ("error" in ctx) return ctx;

  const supabase = await createClient();
  const userId = (await supabase.auth.getUser()).data.user?.id ?? null;

  const result = await performTransition({
    dealId: ctx.deal.id,
    to: parsed.data.to,
    actor: { userId, role: ctx.role },
  });
  if (result.error) return { error: result.error };

  revalidateDeal(ctx.deal.id);
  return {};
}

const weightSchema = z.object({
  deal_id: z.uuid(),
  actual_weight: z.coerce.number().positive("Enter the weighbridge weight"),
  slip_path: z.string().min(1, "Upload the weighbridge slip photo"),
});

export async function recordWeightAction(input: unknown): Promise<ActionResult> {
  const parsed = weightSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  const ctx = await loadDealForParty(parsed.data.deal_id);
  if ("error" in ctx) return ctx;
  const { deal, role } = ctx;

  if (!parsed.data.slip_path.startsWith(`${deal.id}/`)) {
    return { error: "Weighbridge slip must be uploaded to this deal." };
  }

  const supabase = await createClient();
  const userId = (await supabase.auth.getUser()).data.user?.id ?? null;
  const actualWeight = parsed.data.actual_weight;

  const varianceExceeded = isWeightVarianceExceeded(
    deal.agreed_qty,
    actualWeight,
    WEIGHT_TOLERANCE
  );
  // §5: outside tolerance, all amounts recalculate off the actual weight.
  const amounts = varianceExceeded
    ? reviseAmountsForWeight({
        pricePerUnit: deal.agreed_price,
        actualWeight,
        advancePct: deal.payment_terms.advance_pct,
        commissionRate: deal.commission_rate,
        advanceReceived: deal.amounts.advance_received,
      })
    : deal.amounts;

  const admin = createAdminClient();
  const { error: docError } = await admin.from("deal_documents").insert({
    deal_id: deal.id,
    kind: "weighbridge_slip",
    storage_path: parsed.data.slip_path,
    uploaded_by: userId ?? deal.buyer_business_id,
  });
  if (docError) return { error: docError.message };

  const result = await performTransition({
    dealId: deal.id,
    to: "weighed",
    actor: { userId, role },
    note: `Weighbridge: ${formatQty(actualWeight, deal.unit)} (agreed ${formatQty(deal.agreed_qty, deal.unit)})`,
    metadata: {
      actual_weight: actualWeight,
      agreed_qty: deal.agreed_qty,
      variance_exceeded: varianceExceeded,
    },
    dealUpdate: { actual_weight: actualWeight, amounts },
    notifyParties: {
      templateKey: "weight_recorded",
      payload: { weight: formatQty(actualWeight, deal.unit) },
      to: [role === "buyer" ? "seller" : "buyer"],
    },
  });
  if (result.error) return { error: result.error };

  // §5: weighed → qc_pending is automatic.
  await performTransition({
    dealId: deal.id,
    to: "qc_pending",
    actor: { userId: null, role: "system" },
    note: "Quality check window opened",
  });

  revalidateDeal(deal.id);
  return {};
}

const qcSchema = z.object({
  deal_id: z.uuid(),
  grade_matches: z.boolean(),
  moisture_pct: z.coerce.number().min(0).max(100),
  photo_paths: z.array(z.string().min(1)).min(2, "Add at least 2 QC photos"),
  notes: z.string().trim().max(1000).optional().or(z.literal("")),
});

export async function passQcAction(input: unknown): Promise<ActionResult> {
  const parsed = qcSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid QC checklist" };
  }
  const ctx = await loadDealForParty(parsed.data.deal_id);
  if ("error" in ctx) return ctx;
  const { deal, role } = ctx;

  if (!parsed.data.grade_matches) {
    return {
      error: "If the grade does not match, raise a dispute instead of passing QC.",
    };
  }
  if (parsed.data.photo_paths.some((p) => !p.startsWith(`${deal.id}/`))) {
    return { error: "QC photos must be uploaded to this deal." };
  }

  const supabase = await createClient();
  const userId = (await supabase.auth.getUser()).data.user?.id ?? null;

  const admin = createAdminClient();
  const { error: docError } = await admin.from("deal_documents").insert(
    parsed.data.photo_paths.map((path) => ({
      deal_id: deal.id,
      kind: "qc_photo" as const,
      storage_path: path,
      uploaded_by: userId ?? deal.buyer_business_id,
    }))
  );
  if (docError) return { error: docError.message };

  const result = await performTransition({
    dealId: deal.id,
    to: "qc_passed",
    actor: { userId, role },
    note: parsed.data.notes || "QC passed",
    metadata: {
      grade_matches: parsed.data.grade_matches,
      moisture_pct: parsed.data.moisture_pct,
      qc_photos: parsed.data.photo_paths,
    },
    notifyParties: {
      templateKey: "qc_result",
      payload: { result: "passed" },
      to: ["seller"],
    },
  });
  if (result.error) return { error: result.error };

  // §5: qc_passed → settlement_pending is automatic.
  await performTransition({
    dealId: deal.id,
    to: "settlement_pending",
    actor: { userId: null, role: "system" },
    note: "Awaiting settlement by the deal desk",
  });

  revalidateDeal(deal.id);
  return {};
}

const disputeSchema = z.object({
  deal_id: z.uuid(),
  reason: z.string().trim().min(10, "Describe the problem (min 10 characters)").max(2000),
  evidence_paths: z.array(z.string().min(1)).max(8).default([]),
});

export async function raiseDisputeAction(input: unknown): Promise<ActionResult> {
  const parsed = disputeSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid dispute" };
  }
  const ctx = await loadDealForParty(parsed.data.deal_id);
  if ("error" in ctx) return ctx;
  const { deal, business, role } = ctx;

  if (parsed.data.evidence_paths.some((p) => !p.startsWith(`${deal.id}/`))) {
    return { error: "Evidence photos must be uploaded to this deal." };
  }

  const supabase = await createClient();
  const userId = (await supabase.auth.getUser()).data.user?.id ?? null;

  const result = await performTransition({
    dealId: deal.id,
    to: "disputed",
    actor: { userId, role },
    note: parsed.data.reason,
    metadata: { evidence: parsed.data.evidence_paths },
    notifyParties: {
      templateKey: "dispute_raised",
      to: ["seller", "buyer"],
    },
  });
  if (result.error) return { error: result.error };

  const admin = createAdminClient();
  const { error: disputeError } = await admin.from("disputes").insert({
    deal_id: deal.id,
    raised_by: business.id,
    reason: parsed.data.reason,
    evidence: parsed.data.evidence_paths as Json,
  });
  if (disputeError) {
    console.error(`[deals] dispute row insert failed: ${disputeError.message}`);
  }

  revalidateDeal(deal.id);
  return {};
}

const cancelSchema = z.object({
  deal_id: z.uuid(),
  note: z.string().trim().max(500).optional().or(z.literal("")),
});

export async function cancelDealAction(input: unknown): Promise<ActionResult> {
  const parsed = cancelSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid input" };
  const ctx = await loadDealForParty(parsed.data.deal_id);
  if ("error" in ctx) return ctx;
  const { deal, role } = ctx;

  const supabase = await createClient();
  const userId = (await supabase.auth.getUser()).data.user?.id ?? null;

  const result = await performTransition({
    dealId: deal.id,
    to: "cancelled",
    actor: { userId, role },
    note: parsed.data.note || `Cancelled by ${role}`,
  });
  if (result.error) return { error: result.error };

  // Release the locked listing/RFQ back to the market.
  const admin = createAdminClient();
  if (deal.listing_id) {
    await admin
      .from("listings")
      .update({ status: "active" })
      .eq("id", deal.listing_id)
      .eq("status", "in_deal");
  }
  if (deal.rfq_id) {
    await admin
      .from("rfqs")
      .update({ status: "active" })
      .eq("id", deal.rfq_id)
      .eq("status", "matched");
  }

  revalidateDeal(deal.id);
  return {};
}

const messageSchema = z.object({
  deal_id: z.uuid(),
  body: z.string().trim().min(1, "Message is empty").max(2000),
});

export async function sendDealMessageAction(input: unknown): Promise<ActionResult> {
  const parsed = messageSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid message" };
  }
  const ctx = await loadDealForParty(parsed.data.deal_id);
  if ("error" in ctx) return ctx;
  const { deal, business } = ctx;

  const supabase = await createClient();
  const userId = (await supabase.auth.getUser()).data.user?.id;
  if (!userId) return { error: "Not signed in." };

  // §4: strip phone-number-looking patterns server-side.
  const body = maskContactDetails(parsed.data.body);

  const { error } = await supabase.from("deal_messages").insert({
    deal_id: deal.id,
    sender_business_id: business.id,
    sender_user_id: userId,
    body,
  });
  if (error) return { error: error.message };

  return {};
}

const dealDocumentSchema = z.object({
  deal_id: z.uuid(),
  kind: z.enum(["weighbridge_slip", "qc_photo", "invoice", "eway_bill", "lc_copy", "other"]),
  storage_path: z.string().min(1),
});

export async function recordDealDocumentAction(
  input: unknown
): Promise<ActionResult> {
  const parsed = dealDocumentSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid document" };
  const ctx = await loadDealForParty(parsed.data.deal_id);
  if ("error" in ctx) return ctx;

  if (!parsed.data.storage_path.startsWith(`${ctx.deal.id}/`)) {
    return { error: "Document path does not belong to this deal." };
  }

  const supabase = await createClient();
  const userId = (await supabase.auth.getUser()).data.user?.id;
  if (!userId) return { error: "Not signed in." };

  const { error } = await supabase.from("deal_documents").insert({
    deal_id: ctx.deal.id,
    kind: parsed.data.kind,
    storage_path: parsed.data.storage_path,
    uploaded_by: userId,
  });
  if (error) return { error: error.message };

  revalidateDeal(ctx.deal.id);
  return {};
}
