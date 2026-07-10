import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { notify } from "@/lib/notifications/notify";
import { formatDateIst } from "@/lib/format";

export const dynamic = "force-dynamic";

/**
 * Daily job (vercel.json cron): expire listings past their window and warn
 * owners 3 days ahead (§4 auto-expire, §8 listing_expiring).
 * Auth: Vercel cron sends `Authorization: Bearer ${CRON_SECRET}`.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const nowIso = new Date().toISOString();

  // 1. Expire overdue active listings.
  const { data: expired } = await admin
    .from("listings")
    .update({ status: "expired" })
    .eq("status", "active")
    .lt("expires_at", nowIso)
    .select("id");

  // 2. Warn owners about listings expiring in the next 3 days.
  const soonIso = new Date(Date.now() + 3 * 24 * 3600 * 1000).toISOString();
  const { data: expiring } = await admin
    .from("listings")
    .select(
      "id, expires_at, material_grades(name), businesses!inner(owner_user_id)"
    )
    .eq("status", "active")
    .gte("expires_at", nowIso)
    .lte("expires_at", soonIso);

  let warned = 0;
  for (const listing of expiring ?? []) {
    const { data: already } = await admin
      .from("notifications")
      .select("id")
      .eq("user_id", listing.businesses.owner_user_id)
      .eq("template_key", "listing_expiring")
      .contains("payload", { listingId: listing.id })
      .limit(1);
    if (already?.length) continue;

    const { data: userData } = await admin.auth.admin.getUserById(
      listing.businesses.owner_user_id
    );
    await notify({
      recipient: { userId: listing.businesses.owner_user_id },
      templateKey: "listing_expiring",
      payload: {
        listingId: listing.id,
        grade: listing.material_grades?.name ?? "material",
        date: formatDateIst(listing.expires_at),
      },
      locale: userData.user?.user_metadata?.locale === "hi" ? "hi" : "en",
    });
    warned++;
  }

  return NextResponse.json({
    expired: expired?.length ?? 0,
    warned,
  });
}
