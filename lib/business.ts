import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import type { Tables } from "@/lib/database.types";

export type Business = Tables<"businesses">;

export async function getOwnBusiness(): Promise<Business | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("businesses")
    .select("*")
    .eq("owner_user_id", user.id)
    .maybeSingle();
  return data;
}

/** For /app pages: signed-in AND has a business profile, else onboarding. */
export async function requireBusiness(): Promise<Business> {
  await requireUser();
  const business = await getOwnBusiness();
  if (!business) redirect("/onboarding");
  return business;
}

/** For quote/accept/transact actions (§2.5): business must be verified. */
export async function requireVerifiedBusiness(): Promise<Business> {
  const business = await requireBusiness();
  if (business.kyc_status !== "verified") redirect("/app/profile");
  return business;
}
