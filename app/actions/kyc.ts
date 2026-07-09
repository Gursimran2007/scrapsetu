"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { notify } from "@/lib/notifications/notify";
import type { Locale } from "@/lib/locale";
import type { ActionResult } from "@/app/actions/business";

async function ownerRecipientLocale(userId: string): Promise<Locale> {
  const admin = createAdminClient();
  const { data } = await admin.auth.admin.getUserById(userId);
  return data.user?.user_metadata?.locale === "hi" ? "hi" : "en";
}

export async function approveKycAction(businessId: string): Promise<ActionResult> {
  await requireAdmin();
  const admin = createAdminClient();

  const { data: business, error } = await admin
    .from("businesses")
    .update({ kyc_status: "verified", kyc_rejection_reason: null })
    .eq("id", businessId)
    .select("owner_user_id, legal_name")
    .single();
  if (error) return { error: error.message };

  await notify({
    recipient: { userId: business.owner_user_id },
    templateKey: "kyc_approved",
    payload: { businessId, legalName: business.legal_name },
    locale: await ownerRecipientLocale(business.owner_user_id),
  });

  revalidatePath("/admin/kyc");
  return {};
}

const rejectSchema = z.object({
  businessId: z.uuid(),
  reason: z.string().trim().min(3, "Give the applicant a reason").max(500),
});

export async function rejectKycAction(input: unknown): Promise<ActionResult> {
  await requireAdmin();
  const parsed = rejectSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const admin = createAdminClient();
  const { data: business, error } = await admin
    .from("businesses")
    .update({
      kyc_status: "rejected",
      kyc_rejection_reason: parsed.data.reason,
    })
    .eq("id", parsed.data.businessId)
    .select("owner_user_id")
    .single();
  if (error) return { error: error.message };

  await notify({
    recipient: { userId: business.owner_user_id },
    templateKey: "kyc_rejected",
    payload: { businessId: parsed.data.businessId, reason: parsed.data.reason },
    locale: await ownerRecipientLocale(business.owner_user_id),
  });

  revalidatePath("/admin/kyc");
  return {};
}
