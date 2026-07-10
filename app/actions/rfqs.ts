"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireBusiness } from "@/lib/business";
import { rfqSchema } from "@/lib/schemas/rfq";
import { matchRfqToSellers } from "@/lib/matching";
import type { ActionResult } from "@/app/actions/business";
import type { TablesInsert } from "@/lib/database.types";

function toRow(
  businessId: string,
  data: z.infer<typeof rfqSchema>
): TablesInsert<"rfqs"> {
  return {
    business_id: businessId,
    grade_id: data.grade_id,
    quantity: data.quantity,
    unit: data.unit,
    target_price: data.target_price ?? null,
    delivery_city: data.delivery_city,
    delivery_state: data.delivery_state,
    needed_by: data.needed_by || null,
    frequency: data.frequency,
    quality_notes: data.quality_notes || null,
    payment_terms: { advance_pct: data.advance_pct },
  };
}

export async function createRfqAction(input: unknown): Promise<ActionResult> {
  const business = await requireBusiness();
  if (!business.roles.buyer) {
    return { error: "Enable the buyer role on your business to post RFQs." };
  }

  const parsed = rfqSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid RFQ" };
  }

  const supabase = await createClient();
  const { data: rfq, error } = await supabase
    .from("rfqs")
    .insert(toRow(business.id, parsed.data))
    .select("id")
    .single();
  if (error) return { error: `Could not post the RFQ: ${error.message}` };

  // §4 matching: notify sellers with active listings in this grade.
  await matchRfqToSellers(rfq.id);

  revalidatePath("/app/rfqs");
  redirect("/app/rfqs");
}

const updateSchema = z.object({ id: z.uuid(), data: rfqSchema });

export async function updateRfqAction(input: unknown): Promise<ActionResult> {
  const business = await requireBusiness();
  const parsed = updateSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid RFQ" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("rfqs")
    .update(toRow(business.id, parsed.data.data))
    .eq("id", parsed.data.id)
    .eq("business_id", business.id)
    .in("status", ["active"]);
  if (error) return { error: `Could not update the RFQ: ${error.message}` };

  revalidatePath("/app/rfqs");
  redirect("/app/rfqs");
}

const statusSchema = z.object({
  id: z.uuid(),
  action: z.enum(["cancel", "fulfil", "reopen"]),
});

export async function changeRfqStatusAction(input: unknown): Promise<ActionResult> {
  const business = await requireBusiness();
  const parsed = statusSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid request" };

  const nextStatus =
    parsed.data.action === "cancel"
      ? ("cancelled" as const)
      : parsed.data.action === "fulfil"
        ? ("fulfilled" as const)
        : ("active" as const);

  const supabase = await createClient();
  const { error } = await supabase
    .from("rfqs")
    .update({ status: nextStatus })
    .eq("id", parsed.data.id)
    .eq("business_id", business.id);
  if (error) return { error: error.message };

  revalidatePath("/app/rfqs");
  return {};
}
