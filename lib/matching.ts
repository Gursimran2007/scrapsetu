import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { notify } from "@/lib/notifications/notify";
import { formatQty } from "@/lib/format";
import type { Locale } from "@/lib/locale";
import type { MaterialUnit } from "@/lib/database.types";

/**
 * §4 matching — plain SQL, no ML. Same-state matches are notified first,
 * then the rest of India. Fire-and-forget: failures must not break the
 * triggering action.
 */

interface MatchTarget {
  userId: string;
  sameState: boolean;
}

async function ownerLocale(userId: string): Promise<Locale> {
  const admin = createAdminClient();
  const { data } = await admin.auth.admin.getUserById(userId);
  return data.user?.user_metadata?.locale === "hi" ? "hi" : "en";
}

async function notifyTargets(
  targets: MatchTarget[],
  templateKey: "new_rfq_match" | "new_listing_match",
  payload: { grade: string; quantity: string; location: string }
): Promise<void> {
  const ordered = [...targets].sort(
    (a, b) => Number(b.sameState) - Number(a.sameState)
  );
  for (const target of ordered) {
    await notify({
      recipient: { userId: target.userId },
      templateKey,
      payload,
      locale: await ownerLocale(target.userId),
    });
  }
}

/** New RFQ → notify verified sellers with active listings in the grade. */
export async function matchRfqToSellers(rfqId: string): Promise<void> {
  try {
    const admin = createAdminClient();
    const { data: rfq } = await admin
      .from("rfqs")
      .select(
        "id, grade_id, quantity, unit, delivery_city, delivery_state, business_id, material_grades(name)"
      )
      .eq("id", rfqId)
      .single();
    if (!rfq) return;

    const { data: listings } = await admin
      .from("listings")
      .select("state, businesses!inner(id, owner_user_id, kyc_status)")
      .eq("grade_id", rfq.grade_id)
      .eq("status", "active")
      .eq("businesses.kyc_status", "verified")
      .neq("business_id", rfq.business_id);
    if (!listings?.length) return;

    const byUser = new Map<string, MatchTarget>();
    for (const listing of listings) {
      const owner = listing.businesses.owner_user_id;
      const sameState = listing.state === rfq.delivery_state;
      const existing = byUser.get(owner);
      if (!existing || (!existing.sameState && sameState)) {
        byUser.set(owner, { userId: owner, sameState });
      }
    }

    await notifyTargets([...byUser.values()], "new_rfq_match", {
      grade: rfq.material_grades?.name ?? "material",
      quantity: formatQty(rfq.quantity, rfq.unit as MaterialUnit),
      location: `${rfq.delivery_city}, ${rfq.delivery_state}`,
    });
  } catch (error) {
    console.error("[matching] RFQ match failed:", error);
  }
}

/** New/reactivated listing → notify buyers with active RFQs in the grade. */
export async function matchListingToBuyers(listingId: string): Promise<void> {
  try {
    const admin = createAdminClient();
    const { data: listing } = await admin
      .from("listings")
      .select(
        "id, grade_id, quantity, unit, city, state, business_id, material_grades(name)"
      )
      .eq("id", listingId)
      .single();
    if (!listing || !listing.material_grades) return;

    const { data: rfqs } = await admin
      .from("rfqs")
      .select("delivery_state, businesses!inner(id, owner_user_id, kyc_status)")
      .eq("grade_id", listing.grade_id)
      .eq("status", "active")
      .eq("businesses.kyc_status", "verified")
      .neq("business_id", listing.business_id);
    if (!rfqs?.length) return;

    const byUser = new Map<string, MatchTarget>();
    for (const rfq of rfqs) {
      const owner = rfq.businesses.owner_user_id;
      const sameState = rfq.delivery_state === listing.state;
      const existing = byUser.get(owner);
      if (!existing || (!existing.sameState && sameState)) {
        byUser.set(owner, { userId: owner, sameState });
      }
    }

    await notifyTargets([...byUser.values()], "new_listing_match", {
      grade: listing.material_grades.name,
      quantity: formatQty(listing.quantity, listing.unit),
      location: `${listing.city}, ${listing.state}`,
    });
  } catch (error) {
    console.error("[matching] listing match failed:", error);
  }
}
