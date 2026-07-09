"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { getOwnBusiness } from "@/lib/business";
import { businessProfileSchema } from "@/lib/schemas/business";
import { getGstVerificationProvider } from "@/lib/gst/provider";
import type { TablesInsert } from "@/lib/database.types";

export interface ActionResult {
  error?: string;
}

export async function createBusinessAction(
  input: unknown
): Promise<ActionResult> {
  const user = await requireUser();

  const parsed = businessProfileSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  const data = parsed.data;

  const existing = await getOwnBusiness();
  if (existing) {
    return { error: "A business profile already exists for this account." };
  }

  let row: TablesInsert<"businesses">;
  if (data.is_international) {
    row = {
      owner_user_id: user.id,
      legal_name: data.legal_name,
      trade_name: data.trade_name || null,
      type: data.type,
      is_international: true,
      country: data.country,
      address: data.address || null,
      city: data.city,
      state: data.state,
      roles: data.roles,
      registration_number: data.registration_number,
      export_license: data.export_license || null,
      iec_counterpart: data.iec_counterpart || null,
    };
  } else {
    // §2.3: validate GSTIN through the adapter before accepting.
    const gst = await getGstVerificationProvider().verify(data.gstin);
    if (!gst.valid) {
      return { error: "GSTIN failed verification. Check the number and try again." };
    }
    row = {
      owner_user_id: user.id,
      legal_name: gst.legalName ?? data.legal_name,
      trade_name: data.trade_name || null,
      type: data.type,
      gstin: data.gstin,
      is_international: false,
      country: "IN",
      address: data.address || null,
      city: data.city,
      state: data.state,
      pin: data.pin,
      roles: data.roles,
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("businesses").insert(row);
  if (error) {
    return { error: `Could not create the business profile: ${error.message}` };
  }

  redirect("/app/profile");
}

const documentRecordSchema = z.object({
  kind: z.enum(["gst_certificate", "premises_photo", "cancelled_cheque"]),
  storage_path: z.string().min(1),
});

export async function recordBusinessDocumentAction(
  input: unknown
): Promise<ActionResult> {
  await requireUser();
  const business = await getOwnBusiness();
  if (!business) return { error: "Create your business profile first." };

  const parsed = documentRecordSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid document details." };

  if (!parsed.data.storage_path.startsWith(`${business.id}/`)) {
    return { error: "Document path does not belong to your business." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("business_documents").insert({
    business_id: business.id,
    kind: parsed.data.kind,
    storage_path: parsed.data.storage_path,
  });
  if (error) return { error: `Could not save the document: ${error.message}` };

  revalidatePath("/app/profile");
  return {};
}
