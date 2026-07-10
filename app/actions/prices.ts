"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { PRICE_INDEX_CITIES } from "@/lib/constants";
import type { ActionResult } from "@/app/actions/business";

const priceEntrySchema = z
  .object({
    grade_id: z.uuid(),
    city: z.enum(PRICE_INDEX_CITIES),
    price_min: z.coerce.number().positive(),
    price_max: z.coerce.number().positive(),
    unit: z.enum(["MT", "KG"]),
  })
  .refine((e) => e.price_max >= e.price_min, {
    message: "Max price must be ≥ min price",
  });

const savePricesSchema = z.object({
  recorded_on: z.iso.date(),
  entries: z.array(priceEntrySchema).min(1, "Nothing to save"),
});

export async function savePricesAction(input: unknown): Promise<ActionResult> {
  await requireAdmin();

  const parsed = savePricesSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid price data" };
  }

  const admin = createAdminClient();
  const { error } = await admin.from("price_points").upsert(
    parsed.data.entries.map((entry) => ({
      grade_id: entry.grade_id,
      city: entry.city,
      price_min: entry.price_min,
      price_max: entry.price_max,
      unit: entry.unit,
      source: "admin" as const,
      recorded_on: parsed.data.recorded_on,
    })),
    { onConflict: "grade_id,city,recorded_on,source" }
  );
  if (error) return { error: `Could not save prices: ${error.message}` };

  revalidatePath("/prices");
  revalidatePath("/admin/prices");
  return {};
}
