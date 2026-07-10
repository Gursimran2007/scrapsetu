"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireBusiness } from "@/lib/business";
import type { ActionResult } from "@/app/actions/business";

const ratingSchema = z.object({
  deal_id: z.uuid(),
  stars: z.coerce.number().int().min(1, "Pick a rating").max(5),
  comment: z.string().trim().max(500).optional().or(z.literal("")),
});

/** §5 closed: both parties leave a 1–5 rating; aggregates only on profiles. */
export async function rateDealAction(input: unknown): Promise<ActionResult> {
  const business = await requireBusiness();
  const parsed = ratingSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid rating" };
  }

  const admin = createAdminClient();
  const { data: deal } = await admin
    .from("deals")
    .select("id, state, buyer_business_id, seller_business_id")
    .eq("id", parsed.data.deal_id)
    .maybeSingle();
  if (!deal) return { error: "Deal not found." };
  if (deal.state !== "closed") {
    return { error: "Ratings open once the deal is closed." };
  }

  const isBuyer = deal.buyer_business_id === business.id;
  const isSeller = deal.seller_business_id === business.id;
  if (!isBuyer && !isSeller) {
    return { error: "You are not a party to this deal." };
  }

  const { error } = await admin.from("ratings").insert({
    deal_id: deal.id,
    from_business: business.id,
    to_business: isBuyer ? deal.seller_business_id : deal.buyer_business_id,
    stars: parsed.data.stars,
    comment: parsed.data.comment || null,
  });
  if (error) {
    if (error.code === "23505") {
      return { error: "You have already rated this deal." };
    }
    return { error: error.message };
  }

  revalidatePath(`/app/deals/${deal.id}`);
  return {};
}
