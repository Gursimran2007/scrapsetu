/**
 * §11 demo dataset: businesses, listings, RFQs, mid-lifecycle deals and the
 * demo admin. Idempotent: demo listings/RFQs/deals are wiped and re-created
 * on every run. IMPORTANT: only imports pure lib modules (no "server-only").
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, DealState } from "../lib/database.types";
import { computeDealAmounts } from "../lib/deal-amounts";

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

  await wipeDemoTradingData(admin, [...businessIdByPhone.values()]);
  const listingIds = await seedListings(admin, gradeIdBySlug, businessIdByPhone);
  await seedRfqs(admin, gradeIdBySlug, businessIdByPhone);
  await seedDeals(admin, gradeIdBySlug, businessIdByPhone, listingIds);
}

/** Delete demo trading rows in FK-safe order so the seed can re-run. */
async function wipeDemoTradingData(admin: Admin, businessIds: string[]): Promise<void> {
  const { data: demoDeals } = await admin
    .from("deals")
    .select("id")
    .in("buyer_business_id", businessIds);
  const dealIds = (demoDeals ?? []).map((d) => d.id);
  if (dealIds.length) {
    // quotes hold an FK to deals — detach before deleting deals.
    await admin.from("quotes").update({ deal_id: null }).in("deal_id", dealIds);
    await admin.from("deals").delete().in("id", dealIds);
  }
  await admin.from("quotes").delete().in("from_business", businessIds);
  await admin.from("rfqs").delete().in("business_id", businessIds);
  await admin.from("listings").delete().in("business_id", businessIds);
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
): Promise<Map<string, string>> {
  const unitFor = async (gradeId: string) => {
    const { data } = await admin
      .from("material_grades")
      .select("unit")
      .eq("id", gradeId)
      .single();
    return data?.unit ?? "MT";
  };

  const listingIds = new Map<string, string>();
  for (const listing of DEMO_LISTINGS) {
    const businessId = businessIdByPhone.get(listing.sellerPhone);
    const gradeId = gradeIdBySlug.get(listing.grade);
    if (!businessId || !gradeId) continue;
    const { data, error } = await admin
      .from("listings")
      .insert({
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
      })
      .select("id")
      .single();
    if (error || !data) throw new Error(`listing ${listing.grade}: ${error?.message}`);
    listingIds.set(`${listing.sellerPhone}|${listing.grade}`, data.id);
  }
  console.log(`✓ ${listingIds.size} demo listings`);
  return listingIds;
}

const DEMO_RFQS = [
  { buyerPhone: "+919810000001", grade: "hms-1-2-80-20", quantity: 200, target: 33000, city: "Ludhiana", state: "Punjab", frequency: "monthly" as const, notes: "Monthly requirement for induction furnace. Max 2% dust. DEMO RFQ." },
  { buyerPhone: "+919810000001", grade: "shredded-scrap", quantity: 100, target: 35500, city: "Ludhiana", state: "Punjab", frequency: "one_time" as const, notes: "Trial lot, quality decides repeat orders. DEMO RFQ." },
  { buyerPhone: "+919810000002", grade: "pet-bottles", quantity: 50000, target: 42, city: "Ahmedabad", state: "Gujarat", frequency: "weekly" as const, notes: "Clear baled bottles, max 5% coloured. DEMO RFQ." },
  { buyerPhone: "+919810000002", grade: "hdpe", quantity: 20000, target: 56, city: "Ahmedabad", state: "Gujarat", frequency: "one_time" as const, notes: "Blow-grade regrind preferred. DEMO RFQ." },
];

async function seedRfqs(
  admin: Admin,
  gradeIdBySlug: Map<string, string>,
  businessIdByPhone: Map<string, string>
): Promise<void> {
  let count = 0;
  for (const rfq of DEMO_RFQS) {
    const businessId = businessIdByPhone.get(rfq.buyerPhone);
    const gradeId = gradeIdBySlug.get(rfq.grade);
    if (!businessId || !gradeId) continue;
    const { data: grade } = await admin
      .from("material_grades")
      .select("unit")
      .eq("id", gradeId)
      .single();
    const { error } = await admin.from("rfqs").insert({
      business_id: businessId,
      grade_id: gradeId,
      quantity: rfq.quantity,
      unit: grade?.unit ?? "MT",
      target_price: rfq.target,
      delivery_city: rfq.city,
      delivery_state: rfq.state,
      frequency: rfq.frequency,
      quality_notes: rfq.notes,
      payment_terms: { advance_pct: 30 },
    });
    if (error) throw new Error(`rfq ${rfq.grade}: ${error.message}`);
    count++;
  }
  console.log(`✓ ${count} demo RFQs`);
}

interface DemoDeal {
  buyerPhone: string;
  sellerPhone: string;
  listingKey: string;
  grade: string;
  qty: number;
  price: number;
  advancePct: number;
  /** States to walk through after `created`, in order. */
  walk: DealState[];
  actualWeight?: number;
  dispute?: { reason: string };
}

/** §11: two deals mid-lifecycle so the admin pipeline demos well. */
const DEMO_DEALS: DemoDeal[] = [
  {
    buyerPhone: "+919810000001",
    sellerPhone: "+919810000004",
    listingKey: "+919810000004|hms-1",
    grade: "hms-1",
    qty: 200,
    price: 35200,
    advancePct: 30,
    walk: [
      "advance_pending", "advance_paid", "pickup_scheduled",
      "in_transit", "delivered", "weighed", "qc_pending",
    ],
    actualWeight: 197.8,
  },
  {
    buyerPhone: "+919810000002",
    sellerPhone: "+919810000005",
    listingKey: "+919810000005|pet-flakes",
    grade: "pet-flakes",
    qty: 25000,
    price: 71,
    advancePct: 50,
    walk: [
      "advance_pending", "advance_paid", "pickup_scheduled",
      "in_transit", "delivered", "weighed", "qc_pending", "disputed",
    ],
    actualWeight: 24350,
    dispute: {
      reason:
        "Flakes show visible yellowing and PVC contamination above 200 ppm — not the hot-washed clear grade quoted. Requesting price revision. DEMO dispute.",
    },
  },
];

const WALK_NOTES: Partial<Record<DealState, string>> = {
  advance_pending: "Escrow virtual account assigned",
  advance_paid: "Advance recorded by deal desk (demo)",
  pickup_scheduled: "Pickup scheduled (demo)",
  in_transit: "Material dispatched (demo)",
  delivered: "Delivery confirmed by buyer (demo)",
  weighed: "Weighbridge weight recorded (demo)",
  qc_pending: "Quality check window opened",
  disputed: "Buyer raised a quality dispute (demo)",
};

const WALK_ACTORS: Partial<Record<DealState, Database["public"]["Enums"]["actor_role"]>> = {
  advance_pending: "system",
  advance_paid: "admin",
  pickup_scheduled: "seller",
  in_transit: "seller",
  delivered: "buyer",
  weighed: "buyer",
  qc_pending: "system",
  disputed: "buyer",
};

async function seedDeals(
  admin: Admin,
  gradeIdBySlug: Map<string, string>,
  businessIdByPhone: Map<string, string>,
  listingIds: Map<string, string>
): Promise<void> {
  for (const demo of DEMO_DEALS) {
    const buyerId = businessIdByPhone.get(demo.buyerPhone);
    const sellerId = businessIdByPhone.get(demo.sellerPhone);
    const gradeId = gradeIdBySlug.get(demo.grade);
    const listingId = listingIds.get(demo.listingKey);
    if (!buyerId || !sellerId || !gradeId || !listingId) continue;

    const { data: grade } = await admin
      .from("material_grades")
      .select("unit")
      .eq("id", gradeId)
      .single();
    const unit = grade?.unit ?? "MT";

    // Accepted quote behind the deal (buyer offered on the listing).
    const { data: quote, error: quoteError } = await admin
      .from("quotes")
      .insert({
        listing_id: listingId,
        from_business: buyerId,
        to_business: sellerId,
        price_per_unit: demo.price,
        quantity: demo.qty,
        unit,
        payment_terms: { advance_pct: demo.advancePct },
        status: "accepted",
      })
      .select("id")
      .single();
    if (quoteError || !quote) throw new Error(`demo quote: ${quoteError?.message}`);

    const amounts = computeDealAmounts({
      pricePerUnit: demo.price,
      quantity: demo.qty,
      advancePct: demo.advancePct,
      commissionRate: 0.03,
    });

    const { data: deal, error: dealError } = await admin
      .from("deals")
      .insert({
        quote_id: quote.id,
        listing_id: listingId,
        buyer_business_id: buyerId,
        seller_business_id: sellerId,
        grade_id: gradeId,
        agreed_qty: demo.qty,
        unit,
        agreed_price: demo.price,
        amounts,
        payment_terms: { advance_pct: demo.advancePct },
      })
      .select("id")
      .single();
    if (dealError || !deal) throw new Error(`demo deal: ${dealError?.message}`);

    await admin.from("quotes").update({ deal_id: deal.id }).eq("id", quote.id);
    await admin.from("listings").update({ status: "in_deal" }).eq("id", listingId);
    await admin.from("deal_events").insert({
      deal_id: deal.id,
      from_state: null,
      to_state: "created",
      actor_role: "buyer",
      note: "Deal created from accepted quote (demo)",
    });

    // Walk the §5 lifecycle, recording an event per hop.
    let previous: DealState = "created";
    for (const state of demo.walk) {
      const dealUpdate: Database["public"]["Tables"]["deals"]["Update"] = {
        state,
      };
      if (state === "advance_pending") {
        dealUpdate.virtual_account_ref = `SSVA-${deal.id.slice(0, 8).toUpperCase()}`;
      }
      if (state === "advance_paid") {
        dealUpdate.amounts = {
          ...amounts,
          advance_received: amounts.advance_due,
          balance_due: Math.round((amounts.gross - amounts.advance_due) * 100) / 100,
        };
      }
      if (state === "weighed" && demo.actualWeight) {
        dealUpdate.actual_weight = demo.actualWeight;
      }
      const { error: walkError } = await admin
        .from("deals")
        .update(dealUpdate)
        .eq("id", deal.id);
      if (walkError) throw new Error(`demo deal walk ${state}: ${walkError.message}`);
      await admin.from("deal_events").insert({
        deal_id: deal.id,
        from_state: previous,
        to_state: state,
        actor_role: WALK_ACTORS[state] ?? "system",
        note: WALK_NOTES[state] ?? null,
      });
      previous = state;
    }

    // Advance payment record for the money trail.
    const { data: adminUsers } = await admin.auth.admin.listUsers({ perPage: 1000 });
    const desk = adminUsers?.users.find(
      (u) => u.phone === DEMO_ADMIN_PHONE.replace("+", "")
    );
    if (desk) {
      await admin.from("payments").insert({
        deal_id: deal.id,
        direction: "buyer_in",
        amount: amounts.advance_due,
        method: "NEFT",
        reference: `DEMO-UTR-${deal.id.slice(0, 6).toUpperCase()}`,
        recorded_by: desk.id,
      });
    }

    if (demo.dispute) {
      await admin.from("disputes").insert({
        deal_id: deal.id,
        raised_by: buyerId,
        reason: demo.dispute.reason,
      });
    }
  }
  console.log(`✓ ${DEMO_DEALS.length} demo deals mid-lifecycle (qc_pending + disputed)`);
}
