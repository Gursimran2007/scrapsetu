"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireBusiness } from "@/lib/business";
import { listingSchema } from "@/lib/schemas/listing";
import { matchListingToBuyers } from "@/lib/matching";
import { LISTING_EXPIRY_DAYS } from "@/lib/constants";
import type { ActionResult } from "@/app/actions/business";
import type { TablesInsert } from "@/lib/database.types";

function toRow(
  businessId: string,
  isInternational: boolean,
  data: z.infer<typeof listingSchema>
): TablesInsert<"listings"> {
  // Import listings are only available to foreign-exporter accounts (§4).
  const isImport = isInternational && data.is_import;
  return {
    business_id: businessId,
    grade_id: data.grade_id,
    quantity: data.quantity,
    unit: data.unit,
    price_expectation: data.price_expectation ?? null,
    is_negotiable: data.is_negotiable,
    city: data.city,
    state: data.state,
    address: data.address || null,
    photos: data.photos,
    available_from: data.available_from || null,
    available_until: data.available_until || null,
    loading_responsibility: data.loading_responsibility,
    payment_terms_pref: { advance_pct: data.advance_pct },
    description: data.description || null,
    is_import: isImport,
    origin_country: isImport ? data.origin_country || null : null,
    incoterm: isImport ? data.incoterm ?? null : null,
  };
}

export async function createListingAction(input: unknown): Promise<ActionResult> {
  const business = await requireBusiness();
  if (!business.roles.seller) {
    return { error: "Enable the seller role on your business to create listings." };
  }

  const parsed = listingSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid listing" };
  }

  const supabase = await createClient();
  // §2.5: unverified businesses can draft; only verified can go live.
  const status = business.kyc_status === "verified" ? "active" : "draft";
  const { data: listing, error } = await supabase
    .from("listings")
    .insert({
      ...toRow(business.id, business.is_international, parsed.data),
      status,
    })
    .select("id")
    .single();
  if (error) return { error: `Could not create the listing: ${error.message}` };

  // §4 matching: notify buyers with active RFQs in this grade.
  if (status === "active") {
    await matchListingToBuyers(listing.id);
  }

  revalidatePath("/app/listings");
  redirect("/app/listings");
}

const updateSchema = z.object({ id: z.uuid(), data: listingSchema });

export async function updateListingAction(input: unknown): Promise<ActionResult> {
  const business = await requireBusiness();
  const parsed = updateSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid listing" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("listings")
    .update(toRow(business.id, business.is_international, parsed.data.data))
    .eq("id", parsed.data.id)
    .eq("business_id", business.id);
  if (error) return { error: `Could not update the listing: ${error.message}` };

  revalidatePath("/app/listings");
  redirect("/app/listings");
}

const statusChangeSchema = z.object({
  id: z.uuid(),
  action: z.enum(["activate", "remove", "mark_sold", "renew"]),
});

export async function changeListingStatusAction(
  input: unknown
): Promise<ActionResult> {
  const business = await requireBusiness();
  const parsed = statusChangeSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid request" };

  const { id, action } = parsed.data;
  const supabase = await createClient();

  const { data: listing } = await supabase
    .from("listings")
    .select("status")
    .eq("id", id)
    .eq("business_id", business.id)
    .maybeSingle();
  if (!listing) return { error: "Listing not found" };

  if (listing.status === "in_deal") {
    return { error: "This listing is locked while a deal is in progress." };
  }

  let update: { status: "active" | "removed" | "sold"; expires_at?: string };
  switch (action) {
    case "activate":
      if (business.kyc_status !== "verified") {
        return { error: "Your business must be verified before listings go live." };
      }
      update = { status: "active" };
      break;
    case "renew": {
      const expires = new Date();
      expires.setDate(expires.getDate() + LISTING_EXPIRY_DAYS);
      update = { status: "active", expires_at: expires.toISOString() };
      break;
    }
    case "remove":
      update = { status: "removed" };
      break;
    case "mark_sold":
      update = { status: "sold" };
      break;
  }

  const { error } = await supabase
    .from("listings")
    .update(update)
    .eq("id", id)
    .eq("business_id", business.id);
  if (error) return { error: error.message };

  if (update.status === "active") {
    await matchListingToBuyers(id);
  }

  revalidatePath("/app/listings");
  return {};
}
