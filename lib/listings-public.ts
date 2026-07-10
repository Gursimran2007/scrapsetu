import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/lib/database.types";

/**
 * Public (anonymous) listing shape. §1/§4 masking: no business identity,
 * no exact address — the columns are simply never selected here.
 */
export const PUBLIC_LISTING_COLUMNS =
  "id, grade_id, quantity, unit, price_expectation, is_negotiable, city, state, photos, loading_responsibility, payment_terms_pref, description, is_import, origin_country, incoterm, available_from, available_until, created_at" as const;

export type PublicListing = Pick<
  Tables<"listings">,
  | "id"
  | "grade_id"
  | "quantity"
  | "unit"
  | "price_expectation"
  | "is_negotiable"
  | "city"
  | "state"
  | "photos"
  | "loading_responsibility"
  | "payment_terms_pref"
  | "description"
  | "is_import"
  | "origin_country"
  | "incoterm"
  | "available_from"
  | "available_until"
  | "created_at"
> & {
  material_grades: {
    name: string;
    slug: string;
    isri_code: string | null;
    category_id: string;
  } | null;
};

export interface PublicListingFilters {
  gradeIds?: string[];
  state?: string;
  minQty?: number;
  maxQty?: number;
  importOnly?: boolean;
  limit?: number;
}

export async function getPublicListings(
  filters: PublicListingFilters = {}
): Promise<PublicListing[]> {
  try {
    const supabase = await createClient();
    let query = supabase
      .from("listings")
      .select(
        `${PUBLIC_LISTING_COLUMNS}, material_grades(name, slug, isri_code, category_id)`
      )
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(filters.limit ?? 50);

    if (filters.gradeIds?.length) query = query.in("grade_id", filters.gradeIds);
    if (filters.state) query = query.eq("state", filters.state);
    if (filters.minQty !== undefined) query = query.gte("quantity", filters.minQty);
    if (filters.maxQty !== undefined) query = query.lte("quantity", filters.maxQty);
    if (filters.importOnly) query = query.eq("is_import", true);

    const { data } = await query;
    return data ?? [];
  } catch {
    return [];
  }
}

export async function getPublicListing(id: string): Promise<PublicListing | null> {
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("listings")
      .select(
        `${PUBLIC_LISTING_COLUMNS}, material_grades(name, slug, isri_code, category_id)`
      )
      .eq("status", "active")
      .eq("id", id)
      .maybeSingle();
    return data;
  } catch {
    return null;
  }
}
