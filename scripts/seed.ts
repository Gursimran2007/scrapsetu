/**
 * Idempotent seed (§11): taxonomy, 7 days of price-index demo data.
 * Demo businesses, listings, RFQs and mid-lifecycle deals are added by
 * seedDemoData() further down. Run: pnpm seed
 */
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../lib/database.types";
import { TAXONOMY } from "../lib/taxonomy-data";
import { PRICE_INDEX_CITIES } from "../lib/constants";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey || url.includes("placeholder")) {
  console.error(
    "Seed needs a real Supabase project. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local (see README)."
  );
  process.exit(1);
}

const admin = createClient<Database>(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

/** Deterministic jitter so repeated seeds produce identical demo data. */
function jitter(key: string): number {
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) | 0;
  }
  return (Math.abs(hash) % 1000) / 1000; // 0..0.999
}

/** DEMO price ballparks (₹ per grade unit) — §11. */
const BASE_PRICES: Record<string, { min: number; max: number }> = {
  "hms-1": { min: 34000, max: 38000 },
  "hms-1-2-80-20": { min: 32000, max: 36000 },
  "hms-1-2-70-30": { min: 31000, max: 34500 },
  lms: { min: 28500, max: 31500 },
  "shredded-scrap": { min: 33500, max: 37000 },
  "crc-bundles": { min: 36500, max: 40000 },
  "plate-structural": { min: 35000, max: 38500 },
  "turnings-borings": { min: 26000, max: 29000 },
  "rail-scrap": { min: 37000, max: 41000 },
  "ci-scrap": { min: 30000, max: 33500 },
  millberry: { min: 770000, max: 820000 },
  "berry-candy": { min: 740000, max: 790000 },
  "birch-cliff": { min: 700000, max: 750000 },
  "copper-cable": { min: 350000, max: 480000 },
  "brass-honey": { min: 460000, max: 500000 },
  "brass-pipe": { min: 470000, max: 510000 },
  "gun-metal": { min: 520000, max: 560000 },
  tense: { min: 155000, max: 172000 },
  "taint-tabor": { min: 165000, max: 182000 },
  zorba: { min: 140000, max: 158000 },
  trump: { min: 130000, max: 145000 },
  ubc: { min: 150000, max: 165000 },
  "aluminium-wheels": { min: 175000, max: 192000 },
  "aluminium-wire": { min: 180000, max: 198000 },
  "lead-battery": { min: 92000, max: 102000 },
  "zinc-die-cast": { min: 195000, max: 215000 },
  "ss-304": { min: 135000, max: 150000 },
  "ss-316": { min: 195000, max: 215000 },
  "pet-bottles": { min: 38, max: 46 },
  "pet-flakes": { min: 68, max: 78 },
  hdpe: { min: 52, max: 62 },
  "ldpe-film": { min: 40, max: 50 },
  pp: { min: 48, max: 58 },
  pvc: { min: 30, max: 38 },
  abs: { min: 62, max: 74 },
  occ: { min: 14500, max: 17000 },
  onp: { min: 17500, max: 20000 },
  "mixed-office-paper": { min: 12500, max: 14500 },
  "kraft-waste": { min: 13500, max: 15500 },
  "pcb-high": { min: 900, max: 1400 },
  "pcb-medium": { min: 350, max: 550 },
  "pcb-low": { min: 90, max: 160 },
  "mixed-e-waste": { min: 45, max: 75 },
  "wire-cable-scrap": { min: 140, max: 220 },
  "whole-tyres": { min: 9500, max: 12500 },
  "tyre-shreds": { min: 7500, max: 9500 },
  "crumb-rubber": { min: 18, max: 26 },
  "glass-cullet": { min: 3200, max: 4200 },
  "textile-waste": { min: 12, max: 22 },
  "used-batteries": { min: 60, max: 85 },
};

/** City premium/discount vs base (rough freight/demand spread). */
const CITY_FACTOR: Record<string, number> = {
  Delhi: 1.0,
  Mumbai: 1.02,
  Chennai: 1.01,
  Kolkata: 0.97,
  Ludhiana: 1.03,
  Ahmedabad: 1.0,
  Jaipur: 0.98,
  Hyderabad: 0.99,
};

function isoDateDaysAgo(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);
}

async function seedTaxonomy(): Promise<Map<string, string>> {
  const gradeIdBySlug = new Map<string, string>();

  for (const [i, category] of TAXONOMY.entries()) {
    const { data: cat, error } = await admin
      .from("material_categories")
      .upsert(
        { slug: category.slug, name: category.name, sort_order: i },
        { onConflict: "slug" }
      )
      .select("id")
      .single();
    if (error || !cat) throw new Error(`category ${category.slug}: ${error?.message}`);

    for (const [j, grade] of category.grades.entries()) {
      const { data: g, error: gradeError } = await admin
        .from("material_grades")
        .upsert(
          {
            category_id: cat.id,
            slug: grade.slug,
            name: grade.name,
            subcategory: grade.subcategory ?? null,
            isri_code: grade.isri_code ?? null,
            unit: grade.unit ?? "MT",
            hsn_code: grade.hsn_code ?? null,
            description: grade.description ?? null,
            sort_order: j,
          },
          { onConflict: "slug" }
        )
        .select("id")
        .single();
      if (gradeError || !g) throw new Error(`grade ${grade.slug}: ${gradeError?.message}`);
      gradeIdBySlug.set(grade.slug, g.id);
    }
  }

  console.log(
    `✓ taxonomy: ${TAXONOMY.length} categories, ${gradeIdBySlug.size} grades`
  );
  return gradeIdBySlug;
}

async function seedPrices(gradeIdBySlug: Map<string, string>): Promise<void> {
  const unitBySlug = new Map(
    TAXONOMY.flatMap((c) => c.grades.map((g) => [g.slug, g.unit ?? "MT"] as const))
  );

  const rows = [];
  for (const [slug, base] of Object.entries(BASE_PRICES)) {
    const gradeId = gradeIdBySlug.get(slug);
    if (!gradeId) continue;
    for (const city of PRICE_INDEX_CITIES) {
      for (let daysAgo = 0; daysAgo < 7; daysAgo++) {
        const date = isoDateDaysAgo(daysAgo);
        const factor =
          (CITY_FACTOR[city] ?? 1) *
          (0.985 + 0.03 * jitter(`${slug}|${city}|${date}`));
        const spread = base.max - base.min;
        const min = Math.round(base.min * factor);
        const max = Math.round(min + spread * (0.85 + 0.3 * jitter(`${slug}|${city}|${date}|s`)));
        rows.push({
          grade_id: gradeId,
          city,
          price_min: min,
          price_max: max,
          unit: unitBySlug.get(slug) ?? ("MT" as const),
          source: "admin" as const,
          recorded_on: date,
        });
      }
    }
  }

  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await admin
      .from("price_points")
      .upsert(rows.slice(i, i + 500), {
        onConflict: "grade_id,city,recorded_on,source",
      });
    if (error) throw new Error(`price_points: ${error.message}`);
  }
  console.log(
    `✓ price index: ${rows.length} cells (${PRICE_INDEX_CITIES.length} cities × 7 days) — DEMO DATA`
  );
}

async function main() {
  const gradeIdBySlug = await seedTaxonomy();
  await seedPrices(gradeIdBySlug);
  const demo = await import("./seed-demo");
  await demo.seedDemoData(admin, gradeIdBySlug);
  console.log("Seed complete.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
