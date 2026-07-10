/**
 * §11 demo dataset: businesses, listings, RFQs, mid-lifecycle deals and the
 * demo admin. Extended alongside the milestones that add each table —
 * currently businesses + listings; RFQs/deals arrive with M3/M4.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../lib/database.types";

type Admin = SupabaseClient<Database>;

interface DemoBusiness {
  phone: string;
  legal_name: string;
  trade_name: string | null;
  type: Database["public"]["Enums"]["business_type"];
  gstin: string | null;
  is_international: boolean;
  country: string;
  city: string;
  state: string;
  pin: string | null;
  roles: { buyer: boolean; seller: boolean };
  registration_number?: string;
  export_license?: string;
}

/** GSTINs below are structurally valid (correct checksum) demo values. */
export const DEMO_BUSINESSES: DemoBusiness[] = [
  {
    phone: "+919810000001",
    legal_name: "Shakti Steels Private Limited",
    trade_name: "Shakti Steels Ludhiana",
    type: "mill",
    gstin: null, // computed below
    is_international: false,
    country: "IN",
    city: "Ludhiana",
    state: "Punjab",
    pin: "141003",
    roles: { buyer: true, seller: false },
  },
  {
    phone: "+919810000002",
    legal_name: "GreenPoly Recyclers LLP",
    trade_name: "GreenPoly Recyclers Ahmedabad",
    type: "recycler",
    gstin: null,
    is_international: false,
    country: "IN",
    city: "Ahmedabad",
    state: "Gujarat",
    pin: "382405",
    roles: { buyer: true, seller: false },
  },
  {
    phone: "+919810000003",
    legal_name: "Bharat Metal Traders",
    trade_name: "Bharat Metals",
    type: "aggregator",
    gstin: null,
    is_international: false,
    country: "IN",
    city: "Delhi",
    state: "Delhi",
    pin: "110006",
    roles: { buyer: false, seller: true },
  },
  {
    phone: "+919810000004",
    legal_name: "Sai Scrap Solutions",
    trade_name: null,
    type: "dismantler",
    gstin: null,
    is_international: false,
    country: "IN",
    city: "Mandi Gobindgarh",
    state: "Punjab",
    pin: "147301",
    roles: { buyer: false, seller: true },
  },
  {
    phone: "+919810000005",
    legal_name: "Coastal Polymers & Paper Mart",
    trade_name: "Coastal Poly Chennai",
    type: "trader",
    gstin: null,
    is_international: false,
    country: "IN",
    city: "Chennai",
    state: "Tamil Nadu",
    pin: "600019",
    roles: { buyer: true, seller: true },
  },
  {
    phone: "+971500000006",
    legal_name: "Gulf Metals FZE",
    trade_name: "Gulf Metals FZE, Dubai",
    type: "foreign_exporter",
    gstin: null,
    is_international: true,
    country: "United Arab Emirates",
    city: "Dubai",
    state: "Dubai",
    pin: null,
    roles: { buyer: false, seller: true },
    registration_number: "FZE-102934",
    export_license: "DXB-EXP-55821",
  },
];

export const DEMO_ADMIN_PHONE = "+919810000000";

const GSTIN_ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function gstinChecksumChar(first14: string): string {
  let sum = 0;
  for (let i = 0; i < first14.length; i++) {
    const value = GSTIN_ALPHABET.indexOf(first14[i]);
    const product = value * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(product / 36) + (product % 36);
  }
  return GSTIN_ALPHABET[(36 - (sum % 36)) % 36];
}

const STATE_GST_CODE: Record<string, string> = {
  Punjab: "03",
  Delhi: "07",
  Gujarat: "24",
  "Tamil Nadu": "33",
};

function demoGstin(state: string, index: number): string {
  const first14 = `${STATE_GST_CODE[state] ?? "07"}DEMO${String(1000 + index)}A1Z`;
  return first14 + gstinChecksumChar(first14);
}

async function ensureUser(admin: Admin, phone: string, appRole?: string): Promise<string> {
  const { data: existing } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const found = existing?.users.find((u) => u.phone === phone.replace("+", ""));
  if (found) {
    if (appRole && found.app_metadata?.app_role !== appRole) {
      await admin.auth.admin.updateUserById(found.id, {
        app_metadata: { app_role: appRole },
      });
    }
    return found.id;
  }
  const { data, error } = await admin.auth.admin.createUser({
    phone,
    phone_confirm: true,
    ...(appRole ? { app_metadata: { app_role: appRole } } : {}),
  });
  if (error || !data.user) throw new Error(`createUser ${phone}: ${error?.message}`);
  return data.user.id;
}

export async function seedDemoData(
  admin: Admin,
  gradeIdBySlug: Map<string, string>
): Promise<void> {
  // Demo admin (sign in with the test-OTP phone; see README).
  await ensureUser(admin, DEMO_ADMIN_PHONE, "admin");
  console.log(`✓ demo admin user (${DEMO_ADMIN_PHONE})`);

  const businessIdByPhone = new Map<string, string>();
  for (const [i, biz] of DEMO_BUSINESSES.entries()) {
    const userId = await ensureUser(admin, biz.phone);
    const gstin = biz.is_international ? null : demoGstin(biz.state, i);
    const { data, error } = await admin
      .from("businesses")
      .upsert(
        {
          owner_user_id: userId,
          legal_name: biz.legal_name,
          trade_name: biz.trade_name,
          type: biz.type,
          gstin,
          kyc_status: "verified",
          is_international: biz.is_international,
          country: biz.country,
          city: biz.city,
          state: biz.state,
          pin: biz.pin,
          roles: biz.roles,
          registration_number: biz.registration_number ?? null,
          export_license: biz.export_license ?? null,
        },
        { onConflict: "owner_user_id" }
      )
      .select("id")
      .single();
    if (error || !data) throw new Error(`business ${biz.legal_name}: ${error?.message}`);
    businessIdByPhone.set(biz.phone, data.id);
  }
  console.log(`✓ ${DEMO_BUSINESSES.length} demo businesses (all KYC-verified)`);

  await seedListings(admin, gradeIdBySlug, businessIdByPhone);
}

interface DemoListing {
  sellerPhone: string;
  grade: string;
  quantity: number;
  price?: number;
  city: string;
  state: string;
  description: string;
  is_import?: boolean;
  origin_country?: string;
  incoterm?: "FOB" | "CIF" | "CFR";
  advance_pct?: number;
}

const DEMO_LISTINGS: DemoListing[] = [
  { sellerPhone: "+919810000003", grade: "hms-1-2-80-20", quantity: 120, price: 33500, city: "Delhi", state: "Delhi", description: "Mixed HMS from dismantled structures, loading from Naraina yard. DEMO listing." },
  { sellerPhone: "+919810000003", grade: "millberry", quantity: 4, price: 795000, city: "Delhi", state: "Delhi", description: "Bare bright from cable stripping, 99%+. DEMO listing." },
  { sellerPhone: "+919810000003", grade: "ubc", quantity: 12, city: "Delhi", state: "Delhi", description: "Baled UBC, dry. DEMO listing.", advance_pct: 50 },
  { sellerPhone: "+919810000004", grade: "hms-1", quantity: 200, price: 35500, city: "Mandi Gobindgarh", state: "Punjab", description: "Plate cuttings and heavy sections from ship-breaking lots. DEMO listing." },
  { sellerPhone: "+919810000004", grade: "turnings-borings", quantity: 60, price: 27000, city: "Mandi Gobindgarh", state: "Punjab", description: "CI + MS turnings, oil drained. DEMO listing." },
  { sellerPhone: "+919810000004", grade: "ci-scrap", quantity: 80, price: 31500, city: "Ludhiana", state: "Punjab", description: "Machinery castings, broken to charge size. DEMO listing." },
  { sellerPhone: "+919810000005", grade: "pet-flakes", quantity: 25000, price: 72, city: "Chennai", state: "Tamil Nadu", description: "Hot-washed clear flakes, 25T monthly capacity. DEMO listing." },
  { sellerPhone: "+919810000005", grade: "occ", quantity: 50, price: 15500, city: "Chennai", state: "Tamil Nadu", description: "Import-quality OCC bales, 95/5. DEMO listing." },
  { sellerPhone: "+971500000006", grade: "hms-1-2-80-20", quantity: 500, price: 34500, city: "Nhava Sheva", state: "Maharashtra", description: "Container-load HMS 80:20, CIF Nhava Sheva, PSIC available. DEMO import offer.", is_import: true, origin_country: "United Arab Emirates", incoterm: "CIF" },
  { sellerPhone: "+971500000006", grade: "zorba", quantity: 100, price: 148000, city: "Mundra", state: "Gujarat", description: "Zorba 95/5, shredded, CIF Mundra. DEMO import offer.", is_import: true, origin_country: "United Arab Emirates", incoterm: "CIF" },
];

async function seedListings(
  admin: Admin,
  gradeIdBySlug: Map<string, string>,
  businessIdByPhone: Map<string, string>
): Promise<void> {
  // Idempotency: refresh demo listings from scratch each run.
  const demoBusinessIds = [...businessIdByPhone.values()];
  await admin.from("listings").delete().in("business_id", demoBusinessIds);

  const unitFor = async (gradeId: string) => {
    const { data } = await admin
      .from("material_grades")
      .select("unit")
      .eq("id", gradeId)
      .single();
    return data?.unit ?? "MT";
  };

  let count = 0;
  for (const listing of DEMO_LISTINGS) {
    const businessId = businessIdByPhone.get(listing.sellerPhone);
    const gradeId = gradeIdBySlug.get(listing.grade);
    if (!businessId || !gradeId) continue;
    const { error } = await admin.from("listings").insert({
      business_id: businessId,
      grade_id: gradeId,
      quantity: listing.quantity,
      unit: await unitFor(gradeId),
      price_expectation: listing.price ?? null,
      is_negotiable: true,
      city: listing.city,
      state: listing.state,
      photos: [],
      loading_responsibility: "negotiable",
      payment_terms_pref: { advance_pct: listing.advance_pct ?? 30 },
      description: listing.description,
      is_import: listing.is_import ?? false,
      origin_country: listing.origin_country ?? null,
      incoterm: listing.incoterm ?? null,
      status: "active",
    });
    if (error) throw new Error(`listing ${listing.grade}: ${error.message}`);
    count++;
  }
  console.log(`✓ ${count} demo listings`);
}
