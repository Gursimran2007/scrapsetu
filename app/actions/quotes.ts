"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireVerifiedBusiness } from "@/lib/business";
import { quoteSchema, counterQuoteSchema } from "@/lib/schemas/quote";
import { computeDealAmounts } from "@/lib/deal-amounts";
import { dealRef } from "@/lib/deal-ref";
import { performTransition } from "@/lib/deal-transitions";
import { getPaymentProvider } from "@/lib/payments/provider";
import { DEFAULT_COMMISSION_RATE } from "@/lib/constants";
import { notify } from "@/lib/notifications/notify";
import { formatPricePerUnit, formatQty } from "@/lib/format";
import type { ActionResult } from "@/app/actions/business";
import type { Locale } from "@/lib/locale";
import type { Tables } from "@/lib/database.types";

async function businessOwnerRecipient(
  businessId: string
): Promise<{ userId: string; locale: Locale } | null> {
  const admin = createAdminClient();
  const { data: business } = await admin
    .from("businesses")
    .select("owner_user_id")
    .eq("id", businessId)
    .single();
  if (!business) return null;
  const { data } = await admin.auth.admin.getUserById(business.owner_user_id);
  return {
    userId: business.owner_user_id,
    locale: data.user?.user_metadata?.locale === "hi" ? "hi" : "en",
  };
}

function validityToTimestamp(hours: number): string {
  return new Date(Date.now() + hours * 3600_000).toISOString();
}

export async function createQuoteAction(input: unknown): Promise<ActionResult> {
  const business = await requireVerifiedBusiness();

  const parsed = quoteSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid quote" };
  }
  const data = parsed.data;

  const supabase = await createClient();
  let toBusiness: string;
  let unit: Tables<"quotes">["unit"];
  let gradeName = "material";

  if (data.listing_id) {
    // Quoting on a listing = buying. §1: buyers request quotes on listings.
    if (!business.roles.buyer) {
      return { error: "Enable the buyer role to request quotes on listings." };
    }
    const { data: listing } = await supabase
      .from("listings")
      .select("business_id, status, unit, material_grades(name)")
      .eq("id", data.listing_id)
      .maybeSingle();
    if (!listing || listing.status !== "active") {
      return { error: "This listing is no longer active." };
    }
    if (listing.business_id === business.id) {
      return { error: "You cannot quote on your own listing." };
    }
    toBusiness = listing.business_id;
    unit = listing.unit;
    gradeName = listing.material_grades?.name ?? gradeName;
  } else {
    // Quoting on an RFQ = selling.
    if (!business.roles.seller) {
      return { error: "Enable the seller role to quote on RFQs." };
    }
    const { data: rfq } = await supabase
      .from("rfqs")
      .select("business_id, status, unit, material_grades(name)")
      .eq("id", data.rfq_id!)
      .maybeSingle();
    if (!rfq || rfq.status !== "active") {
      return { error: "This RFQ is no longer active." };
    }
    if (rfq.business_id === business.id) {
      return { error: "You cannot quote on your own RFQ." };
    }
    toBusiness = rfq.business_id;
    unit = rfq.unit;
    gradeName = rfq.material_grades?.name ?? gradeName;
  }

  const { data: quote, error } = await supabase
    .from("quotes")
    .insert({
      listing_id: data.listing_id ?? null,
      rfq_id: data.rfq_id ?? null,
      from_business: business.id,
      to_business: toBusiness,
      price_per_unit: data.price_per_unit,
      quantity: data.quantity,
      unit,
      payment_terms: { advance_pct: data.advance_pct },
      delivery_terms: data.delivery_terms || null,
      loading_terms: data.loading_terms || null,
      valid_until: validityToTimestamp(data.validity_hours),
    })
    .select("id")
    .single();
  if (error) return { error: `Could not send the quote: ${error.message}` };

  const recipient = await businessOwnerRecipient(toBusiness);
  if (recipient) {
    await notify({
      recipient: { userId: recipient.userId },
      templateKey: "quote_received",
      payload: {
        quoteId: quote.id,
        grade: gradeName,
        quantity: formatQty(data.quantity, unit),
        price: formatPricePerUnit(data.price_per_unit, unit),
      },
      locale: recipient.locale,
    });
  }

  revalidatePath("/app/quotes");
  redirect(`/app/quotes/${quote.id}`);
}

export async function counterQuoteAction(input: unknown): Promise<ActionResult> {
  const business = await requireVerifiedBusiness();

  const parsed = counterQuoteSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid counter-offer" };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { data: parent } = await supabase
    .from("quotes")
    .select("*")
    .eq("id", data.quote_id)
    .maybeSingle();
  if (!parent) return { error: "Quote not found." };
  if (parent.to_business !== business.id) {
    return { error: "Only the receiving party can counter this quote." };
  }
  if (parent.status !== "pending") {
    return { error: "This quote is no longer open." };
  }
  if (new Date(parent.valid_until).getTime() < Date.now()) {
    return { error: "This quote has expired. Ask for a fresh one." };
  }

  const { data: counter, error } = await supabase
    .from("quotes")
    .insert({
      listing_id: parent.listing_id,
      rfq_id: parent.rfq_id,
      from_business: business.id,
      to_business: parent.from_business,
      price_per_unit: data.price_per_unit,
      quantity: data.quantity,
      unit: parent.unit,
      payment_terms: { advance_pct: data.advance_pct },
      delivery_terms: parent.delivery_terms,
      loading_terms: parent.loading_terms,
      valid_until: validityToTimestamp(data.validity_hours),
      parent_quote_id: parent.id,
    })
    .select("id")
    .single();
  if (error) return { error: `Could not send the counter-offer: ${error.message}` };

  await supabase
    .from("quotes")
    .update({ status: "countered" })
    .eq("id", parent.id);

  const recipient = await businessOwnerRecipient(parent.from_business);
  if (recipient) {
    await notify({
      recipient: { userId: recipient.userId },
      templateKey: "quote_countered",
      payload: {
        quoteId: counter.id,
        grade: "material",
        quantity: formatQty(data.quantity, parent.unit),
        price: formatPricePerUnit(data.price_per_unit, parent.unit),
      },
      locale: recipient.locale,
    });
  }

  revalidatePath("/app/quotes");
  redirect(`/app/quotes/${counter.id}`);
}

const quoteIdSchema = z.object({ quote_id: z.uuid() });

export async function acceptQuoteAction(input: unknown): Promise<ActionResult> {
  const business = await requireVerifiedBusiness();

  const parsed = quoteIdSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid request" };

  const supabase = await createClient();
  const { data: quote } = await supabase
    .from("quotes")
    .select("*")
    .eq("id", parsed.data.quote_id)
    .maybeSingle();
  if (!quote) return { error: "Quote not found." };
  if (quote.to_business !== business.id) {
    return { error: "Only the receiving party can accept this quote." };
  }
  if (quote.status !== "pending") {
    return { error: "This quote is no longer open." };
  }
  if (new Date(quote.valid_until).getTime() < Date.now()) {
    await supabase.from("quotes").update({ status: "expired" }).eq("id", quote.id);
    return { error: "This quote has expired. Ask for a fresh one." };
  }

  // Derive buyer/seller from the quote's context (§4).
  const admin = createAdminClient();
  let buyerBusinessId: string;
  let sellerBusinessId: string;
  let gradeId: string;

  if (quote.listing_id) {
    const { data: listing } = await admin
      .from("listings")
      .select("business_id, grade_id, status")
      .eq("id", quote.listing_id)
      .single();
    if (!listing) return { error: "The listing behind this quote is gone." };
    if (listing.status !== "active") {
      return { error: "The listing behind this quote is no longer active." };
    }
    sellerBusinessId = listing.business_id;
    buyerBusinessId =
      quote.from_business === sellerBusinessId
        ? quote.to_business
        : quote.from_business;
    gradeId = listing.grade_id;
  } else if (quote.rfq_id) {
    const { data: rfq } = await admin
      .from("rfqs")
      .select("business_id, grade_id, status")
      .eq("id", quote.rfq_id)
      .single();
    if (!rfq) return { error: "The RFQ behind this quote is gone." };
    if (rfq.status !== "active") {
      return { error: "The RFQ behind this quote is no longer active." };
    }
    buyerBusinessId = rfq.business_id;
    sellerBusinessId =
      quote.from_business === buyerBusinessId
        ? quote.to_business
        : quote.from_business;
    gradeId = rfq.grade_id;
  } else {
    return { error: "Quote has no listing or RFQ context." };
  }

  // Both parties must still be verified at acceptance time (§2.5).
  const { data: parties } = await admin
    .from("businesses")
    .select("id, kyc_status")
    .in("id", [buyerBusinessId, sellerBusinessId]);
  if (parties?.some((p) => p.kyc_status !== "verified")) {
    return { error: "Both businesses must be KYC-verified to open a deal." };
  }

  const amounts = computeDealAmounts({
    pricePerUnit: quote.price_per_unit,
    quantity: quote.quantity,
    advancePct: quote.payment_terms.advance_pct,
    commissionRate: DEFAULT_COMMISSION_RATE,
  });

  const { data: deal, error: dealError } = await admin
    .from("deals")
    .insert({
      quote_id: quote.id,
      listing_id: quote.listing_id,
      rfq_id: quote.rfq_id,
      buyer_business_id: buyerBusinessId,
      seller_business_id: sellerBusinessId,
      grade_id: gradeId,
      agreed_qty: quote.quantity,
      unit: quote.unit,
      agreed_price: quote.price_per_unit,
      commission_rate: DEFAULT_COMMISSION_RATE,
      amounts,
      payment_terms: quote.payment_terms,
    })
    .select("id")
    .single();
  if (dealError) {
    return { error: `Could not create the deal: ${dealError.message}` };
  }

  await admin.from("quotes").update({ status: "accepted", deal_id: deal.id }).eq("id", quote.id);
  await admin.from("deal_events").insert({
    deal_id: deal.id,
    from_state: null,
    to_state: "created",
    actor_id: (await supabase.auth.getUser()).data.user?.id ?? null,
    actor_role: business.id === buyerBusinessId ? "buyer" : "seller",
    note: `Deal created from accepted quote ${quote.id.slice(0, 8)}`,
  });

  if (quote.listing_id) {
    await admin.from("listings").update({ status: "in_deal" }).eq("id", quote.listing_id);
  }
  if (quote.rfq_id) {
    await admin.from("rfqs").update({ status: "matched" }).eq("id", quote.rfq_id);
  }

  // §5: assign the escrow virtual account and move to advance_pending.
  const virtualAccount = await getPaymentProvider().createVirtualAccount(deal.id);
  await performTransition({
    dealId: deal.id,
    to: "advance_pending",
    actor: { userId: null, role: "system" },
    note: `Escrow virtual account ${virtualAccount.ref} assigned`,
    metadata: { virtual_account_ref: virtualAccount.ref },
    dealUpdate: { virtual_account_ref: virtualAccount.ref },
  });

  const counterpart = await businessOwnerRecipient(quote.from_business);
  if (counterpart) {
    await notify({
      recipient: { userId: counterpart.userId },
      templateKey: "quote_accepted",
      payload: { dealId: deal.id, dealRef: dealRef(deal.id) },
      locale: counterpart.locale,
    });
  }

  revalidatePath("/app/deals");
  redirect(`/app/deals/${deal.id}`);
}

export async function rejectQuoteAction(input: unknown): Promise<ActionResult> {
  const business = await requireVerifiedBusiness();
  const parsed = quoteIdSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid request" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("quotes")
    .update({ status: "rejected" })
    .eq("id", parsed.data.quote_id)
    .eq("to_business", business.id)
    .eq("status", "pending");
  if (error) return { error: error.message };

  revalidatePath("/app/quotes");
  return {};
}

export async function withdrawQuoteAction(input: unknown): Promise<ActionResult> {
  const business = await requireVerifiedBusiness();
  const parsed = quoteIdSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid request" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("quotes")
    .update({ status: "withdrawn" })
    .eq("id", parsed.data.quote_id)
    .eq("from_business", business.id)
    .eq("status", "pending");
  if (error) return { error: error.message };

  revalidatePath("/app/quotes");
  return {};
}
