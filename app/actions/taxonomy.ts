"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ActionResult } from "@/app/actions/business";

const slugSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug must be lowercase-kebab-case");

const gradeSchema = z.object({
  id: z.uuid().optional(),
  category_id: z.uuid(),
  slug: slugSchema,
  name: z.string().trim().min(2).max(120),
  subcategory: z.string().trim().max(80).optional().or(z.literal("")),
  isri_code: z.string().trim().max(40).optional().or(z.literal("")),
  unit: z.enum(["MT", "KG"]),
  hsn_code: z.string().trim().max(12).optional().or(z.literal("")),
  description: z.string().trim().max(500).optional().or(z.literal("")),
});

export async function saveGradeAction(input: unknown): Promise<ActionResult> {
  await requireAdmin();
  const parsed = gradeSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid grade" };
  }
  const { id, ...data } = parsed.data;

  const row = {
    ...data,
    subcategory: data.subcategory || null,
    isri_code: data.isri_code || null,
    hsn_code: data.hsn_code || null,
    description: data.description || null,
  };

  const admin = createAdminClient();
  const { error } = id
    ? await admin.from("material_grades").update(row).eq("id", id)
    : await admin.from("material_grades").insert(row);
  if (error) return { error: `Could not save the grade: ${error.message}` };

  revalidatePath("/admin/taxonomy");
  revalidatePath("/market");
  revalidatePath("/prices");
  return {};
}
