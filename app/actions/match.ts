"use server";

import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { notify } from "@/lib/notifications/notify";
import { formatQty } from "@/lib/format";
import type { ActionResult } from "@/app/actions/business";
import type { Locale } from "@/lib/locale";

const manualMatchSchema = z.object({
  rfq_id: z.uuid(),
  listing_id: z.uuid(),
});

async function ownerRecipient(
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

/**
 * §4 manual match: the deal desk pairs an RFQ with a listing. Both parties
 * get a targeted match invitation — the seller is prompted to quote on the
 * RFQ, the buyer is pointed at the listing.
 */
export async function manualMatchAction(input: unknown): Promise<ActionResult> {
  await requireAdmin();
  const parsed = manualMatchSchema.safeParse(input);
  if (!parsed.success) return { error: "Pick both an RFQ and a listing." };

  const admin = createAdminClient();
  const [{ data: rfq }, { data: listing }] = await Promise.all([
    admin
      .from("rfqs")
      .select("id, business_id, quantity, unit, delivery_city, delivery_state, status, material_grades(name)")
      .eq("id", parsed.data.rfq_id)
      .single(),
    admin
      .from("listings")
      .select("id, business_id, quantity, unit, city, state, status, material_grades(name)")
      .eq("id", parsed.data.listing_id)
      .single(),
  ]);

  if (!rfq || rfq.status !== "active") return { error: "RFQ is not active." };
  if (!listing || listing.status !== "active") {
    return { error: "Listing is not active." };
  }
  if (rfq.business_id === listing.business_id) {
    return { error: "RFQ and listing belong to the same business." };
  }

  const [seller, buyer] = await Promise.all([
    ownerRecipient(listing.business_id),
    ownerRecipient(rfq.business_id),
  ]);

  if (seller) {
    await notify({
      recipient: { userId: seller.userId },
      templateKey: "new_rfq_match",
      payload: {
        rfqId: rfq.id,
        grade: rfq.material_grades?.name ?? "material",
        quantity: formatQty(rfq.quantity, rfq.unit),
        location: `${rfq.delivery_city}, ${rfq.delivery_state}`,
      },
      locale: seller.locale,
    });
  }
  if (buyer) {
    await notify({
      recipient: { userId: buyer.userId },
      templateKey: "new_listing_match",
      payload: {
        listingId: listing.id,
        grade: listing.material_grades?.name ?? "material",
        quantity: formatQty(listing.quantity, listing.unit),
        location: `${listing.city}, ${listing.state}`,
      },
      locale: buyer.locale,
    });
  }

  return {};
}
