"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { performTransition } from "@/lib/deal-transitions";
import { getPaymentProvider } from "@/lib/payments/provider";
import {
  isWeightVarianceExceeded,
  reviseAmountsForWeight,
} from "@/lib/deal-amounts";
import { WEIGHT_TOLERANCE } from "@/lib/constants";
import { formatInr, formatQty } from "@/lib/format";
import type { ActionResult } from "@/app/actions/business";
import type { DealAmounts, DealState, Tables } from "@/lib/database.types";

function revalidateDeal(dealId: string) {
  revalidatePath(`/admin/deals/${dealId}`);
  revalidatePath("/admin/deals");
  revalidatePath(`/app/deals/${dealId}`);
  revalidatePath("/app/deals");
}

async function loadDeal(dealId: string): Promise<Tables<"deals"> | null> {
  const admin = createAdminClient();
  const { data } = await admin.from("deals").select("*").eq("id", dealId).maybeSingle();
  return data;
}

/** Effective gross after any weighbridge revision. */
function effectiveGross(amounts: DealAmounts): number {
  return amounts.revised_gross ?? amounts.gross;
}

const advanceSchema = z.object({
  deal_id: z.uuid(),
  amount: z.coerce.number().positive("Enter the received amount"),
  method: z.string().trim().max(60).optional().or(z.literal("")),
  reference: z.string().trim().max(120).optional().or(z.literal("")),
});

/** §5: advance_pending → advance_paid, admin records the buyer's advance. */
export async function recordAdvanceAction(input: unknown): Promise<ActionResult> {
  const adminUser = await requireAdmin();
  const parsed = advanceSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid payment" };
  }

  const deal = await loadDeal(parsed.data.deal_id);
  if (!deal) return { error: "Deal not found." };

  await getPaymentProvider().recordInbound({
    dealId: deal.id,
    direction: "buyer_in",
    amount: parsed.data.amount,
    method: parsed.data.method || undefined,
    reference: parsed.data.reference || undefined,
    recordedBy: adminUser.id,
  });

  const amounts: DealAmounts = {
    ...deal.amounts,
    advance_received: parsed.data.amount,
    balance_due:
      Math.round((effectiveGross(deal.amounts) - parsed.data.amount) * 100) / 100,
  };

  const result = await performTransition({
    dealId: deal.id,
    to: "advance_paid",
    actor: { userId: adminUser.id, role: "admin" },
    note: `Advance ${formatInr(parsed.data.amount)} recorded against ${deal.virtual_account_ref ?? "escrow"}`,
    metadata: { amount: parsed.data.amount, reference: parsed.data.reference },
    dealUpdate: { amounts },
    notifyParties: {
      templateKey: "advance_recorded",
      payload: { amount: formatInr(parsed.data.amount) },
      to: ["buyer", "seller"],
    },
  });
  if (result.error) return { error: result.error };

  revalidateDeal(deal.id);
  return {};
}

const settlementSchema = z.object({
  deal_id: z.uuid(),
  method: z.string().trim().max(60).optional().or(z.literal("")),
  reference: z.string().trim().max(120).optional().or(z.literal("")),
});

/**
 * §5 settled: admin releases the seller payout net of commission, the deal
 * closes, both parties are asked to rate, and the settled price feeds the
 * price index (identities excluded).
 */
export async function recordSettlementAction(input: unknown): Promise<ActionResult> {
  const adminUser = await requireAdmin();
  const parsed = settlementSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid settlement" };

  const deal = await loadDeal(parsed.data.deal_id);
  if (!deal) return { error: "Deal not found." };

  const gross = effectiveGross(deal.amounts);
  const commission = Math.round(gross * deal.commission_rate * 100) / 100;
  const netToSeller = Math.round((gross - commission) * 100) / 100;

  await getPaymentProvider().recordOutbound({
    dealId: deal.id,
    direction: "seller_out",
    amount: netToSeller,
    method: parsed.data.method || undefined,
    reference: parsed.data.reference || undefined,
    recordedBy: adminUser.id,
  });

  const amounts: DealAmounts = {
    ...deal.amounts,
    commission,
    net_to_seller: netToSeller,
    balance_due: 0,
  };

  const result = await performTransition({
    dealId: deal.id,
    to: "settled",
    actor: { userId: adminUser.id, role: "admin" },
    note: `Settled: ${formatInr(netToSeller)} released to seller (commission ${formatInr(commission)} @ ${(deal.commission_rate * 100).toFixed(1)}%)`,
    metadata: { net_to_seller: netToSeller, commission },
    dealUpdate: { amounts },
    notifyParties: {
      templateKey: "settlement_done",
      payload: { amount: formatInr(netToSeller) },
      to: ["buyer", "seller"],
    },
  });
  if (result.error) return { error: result.error };

  // §5: closed after settlement; parties are invited to rate.
  await performTransition({
    dealId: deal.id,
    to: "closed",
    actor: { userId: null, role: "system" },
    note: "Deal closed — ratings open",
    notifyParties: { templateKey: "rating_request", to: ["buyer", "seller"] },
  });

  // Mark the listing sold / RFQ fulfilled.
  const admin = createAdminClient();
  if (deal.listing_id) {
    await admin.from("listings").update({ status: "sold" }).eq("id", deal.listing_id);
  }
  if (deal.rfq_id) {
    await admin.from("rfqs").update({ status: "fulfilled" }).eq("id", deal.rfq_id);
  }

  // §6 price_points: settled deals auto-append (city + price, no identities).
  const qty = deal.actual_weight ?? deal.agreed_qty;
  const pricePerUnit = qty > 0 ? Math.round((gross / qty) * 100) / 100 : deal.agreed_price;
  let city: string | null = null;
  if (deal.listing_id) {
    const { data: listing } = await admin
      .from("listings")
      .select("city")
      .eq("id", deal.listing_id)
      .maybeSingle();
    city = listing?.city ?? null;
  } else if (deal.rfq_id) {
    const { data: rfq } = await admin
      .from("rfqs")
      .select("delivery_city")
      .eq("id", deal.rfq_id)
      .maybeSingle();
    city = rfq?.delivery_city ?? null;
  }
  if (city) {
    const { error: priceError } = await admin.from("price_points").upsert(
      {
        grade_id: deal.grade_id,
        city,
        price_min: pricePerUnit,
        price_max: pricePerUnit,
        unit: deal.unit,
        source: "deal",
      },
      { onConflict: "grade_id,city,recorded_on,source" }
    );
    if (priceError) {
      console.error(`[settle] price point append failed: ${priceError.message}`);
    }
  }

  revalidateDeal(deal.id);
  return {};
}

const disputeResolutionSchema = z.object({
  deal_id: z.uuid(),
  resolution: z.enum(["release_full", "release_partial", "refund"]),
  revised_amount: z.coerce.number().positive().optional(),
  note: z.string().trim().min(3, "Add a resolution note").max(1000),
});

/** §5 dispute resolution: release full / release partial / refund. */
export async function resolveDisputeAction(input: unknown): Promise<ActionResult> {
  const adminUser = await requireAdmin();
  const parsed = disputeResolutionSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid resolution" };
  }
  const { deal_id, resolution, revised_amount, note } = parsed.data;

  if (resolution === "release_partial" && !revised_amount) {
    return { error: "Enter the revised amount for a partial release." };
  }

  const deal = await loadDeal(deal_id);
  if (!deal) return { error: "Deal not found." };

  const admin = createAdminClient();

  if (resolution === "refund") {
    if (deal.amounts.advance_received > 0) {
      await getPaymentProvider().recordInbound({
        dealId: deal.id,
        direction: "refund",
        amount: deal.amounts.advance_received,
        method: "escrow refund",
        recordedBy: adminUser.id,
      });
    }
    const result = await performTransition({
      dealId: deal.id,
      to: "cancelled_refund",
      actor: { userId: adminUser.id, role: "admin" },
      note,
      notifyParties: {
        templateKey: "dispute_resolved",
        payload: { resolution: "refund to buyer" },
        to: ["buyer", "seller"],
      },
    });
    if (result.error) return { error: result.error };
  } else {
    const amounts: DealAmounts = { ...deal.amounts };
    if (resolution === "release_partial" && revised_amount) {
      amounts.revised_gross = revised_amount;
      amounts.commission =
        Math.round(revised_amount * deal.commission_rate * 100) / 100;
      amounts.net_to_seller =
        Math.round((revised_amount - amounts.commission) * 100) / 100;
    }
    const result = await performTransition({
      dealId: deal.id,
      to: "admin_resolved",
      actor: { userId: adminUser.id, role: "admin" },
      note,
      metadata: { resolution, revised_amount: revised_amount ?? null },
      dealUpdate: { amounts },
      notifyParties: {
        templateKey: "dispute_resolved",
        payload: {
          resolution:
            resolution === "release_full"
              ? "full release to seller"
              : `partial release (${formatInr(revised_amount ?? 0)})`,
        },
        to: ["buyer", "seller"],
      },
    });
    if (result.error) return { error: result.error };

    await performTransition({
      dealId: deal.id,
      to: "settlement_pending",
      actor: { userId: null, role: "system" },
      note: "Dispute resolved — awaiting settlement",
    });
  }

  await admin
    .from("disputes")
    .update({
      status: "resolved",
      resolution,
      resolution_note: note,
      revised_amount: revised_amount ?? null,
      resolved_by: adminUser.id,
      resolved_at: new Date().toISOString(),
    })
    .eq("deal_id", deal.id)
    .eq("status", "open");

  revalidateDeal(deal.id);
  return {};
}

const overrideSchema = z.object({
  deal_id: z.uuid(),
  to: z.enum([
    "advance_pending", "advance_paid", "pickup_scheduled", "in_transit",
    "delivered", "weighed", "qc_pending", "qc_passed", "renegotiated",
    "admin_resolved", "settlement_pending", "settled", "closed",
    "cancelled", "cancelled_refund",
  ] satisfies DealState[] as [DealState, ...DealState[]]),
  note: z.string().trim().min(3, "Overrides need a note for the audit trail").max(1000),
  actual_weight: z.coerce.number().positive().optional(),
});

/** Admin state override (§7): any transition the machine allows admins. */
export async function adminOverrideAction(input: unknown): Promise<ActionResult> {
  const adminUser = await requireAdmin();
  const parsed = overrideSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid override" };
  }

  const deal = await loadDeal(parsed.data.deal_id);
  if (!deal) return { error: "Deal not found." };

  let dealUpdate: { actual_weight?: number; amounts?: DealAmounts } | undefined;
  if (parsed.data.to === "weighed" && parsed.data.actual_weight) {
    const varianceExceeded = isWeightVarianceExceeded(
      deal.agreed_qty,
      parsed.data.actual_weight,
      WEIGHT_TOLERANCE
    );
    dealUpdate = {
      actual_weight: parsed.data.actual_weight,
      amounts: varianceExceeded
        ? reviseAmountsForWeight({
            pricePerUnit: deal.agreed_price,
            actualWeight: parsed.data.actual_weight,
            advancePct: deal.payment_terms.advance_pct,
            commissionRate: deal.commission_rate,
            advanceReceived: deal.amounts.advance_received,
          })
        : deal.amounts,
    };
  }

  const result = await performTransition({
    dealId: deal.id,
    to: parsed.data.to,
    actor: { userId: adminUser.id, role: "admin" },
    note: parsed.data.note,
    metadata: parsed.data.actual_weight
      ? {
          actual_weight: parsed.data.actual_weight,
          agreed_qty: deal.agreed_qty,
          override: true,
        }
      : { override: true },
    dealUpdate,
  });
  if (result.error) return { error: result.error };

  if (parsed.data.to === "weighed" && parsed.data.actual_weight) {
    // Weighed always opens the QC window (§5).
    await performTransition({
      dealId: deal.id,
      to: "qc_pending",
      actor: { userId: null, role: "system" },
      note: `Re-weighed at ${formatQty(parsed.data.actual_weight, deal.unit)} — QC window reopened`,
    });
  }

  revalidateDeal(deal.id);
  return {};
}

const commissionSchema = z.object({
  deal_id: z.uuid(),
  commission_rate: z.coerce
    .number()
    .min(0, "Rate cannot be negative")
    .max(0.1, "Rate above 10% is not allowed"),
});

/** §5: commission rate configurable per deal (default 3%). */
export async function setCommissionRateAction(input: unknown): Promise<ActionResult> {
  await requireAdmin();
  const parsed = commissionSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid rate" };
  }

  const deal = await loadDeal(parsed.data.deal_id);
  if (!deal) return { error: "Deal not found." };
  if (["settled", "closed", "cancelled", "cancelled_refund"].includes(deal.state)) {
    return { error: "Commission cannot change after settlement." };
  }

  const gross = effectiveGross(deal.amounts);
  const commission = Math.round(gross * parsed.data.commission_rate * 100) / 100;
  const amounts: DealAmounts = {
    ...deal.amounts,
    commission,
    net_to_seller: Math.round((gross - commission) * 100) / 100,
  };

  const admin = createAdminClient();
  const { error } = await admin
    .from("deals")
    .update({ commission_rate: parsed.data.commission_rate, amounts })
    .eq("id", deal.id);
  if (error) return { error: error.message };

  revalidateDeal(deal.id);
  return {};
}
