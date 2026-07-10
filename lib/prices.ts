import { createClient } from "@/lib/supabase/server";
import type { MaterialUnit } from "@/lib/database.types";

export interface PriceCell {
  gradeId: string;
  city: string;
  priceMin: number;
  priceMax: number;
  unit: MaterialUnit;
  recordedOn: string;
}

/**
 * Latest admin-entered price per grade × city (most recent recorded_on wins).
 * Safe against a missing/unseeded database — returns [].
 */
export async function getLatestPrices(): Promise<PriceCell[]> {
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("price_points")
      .select("grade_id, city, price_min, price_max, unit, recorded_on")
      .eq("source", "admin")
      .order("recorded_on", { ascending: false })
      .limit(2000);
    if (!data) return [];

    const seen = new Set<string>();
    const cells: PriceCell[] = [];
    for (const row of data) {
      const key = `${row.grade_id}|${row.city}`;
      if (seen.has(key)) continue;
      seen.add(key);
      cells.push({
        gradeId: row.grade_id,
        city: row.city,
        priceMin: row.price_min,
        priceMax: row.price_max,
        unit: row.unit,
        recordedOn: row.recorded_on,
      });
    }
    return cells;
  } catch {
    return [];
  }
}

/** Prices for a specific date (admin editor). */
export async function getPricesForDate(recordedOn: string): Promise<PriceCell[]> {
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("price_points")
      .select("grade_id, city, price_min, price_max, unit, recorded_on")
      .eq("source", "admin")
      .eq("recorded_on", recordedOn)
      .limit(2000);
    return (data ?? []).map((row) => ({
      gradeId: row.grade_id,
      city: row.city,
      priceMin: row.price_min,
      priceMax: row.price_max,
      unit: row.unit,
      recordedOn: row.recorded_on,
    }));
  } catch {
    return [];
  }
}

export function todayIst(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
  }).format(new Date());
}
