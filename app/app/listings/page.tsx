import Link from "next/link";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Plus } from "lucide-react";
import { requireBusiness } from "@/lib/business";
import { createClient } from "@/lib/supabase/server";
import { listingPhotoUrl } from "@/lib/storage";
import { formatPricePerUnit, formatQty, formatDateIst } from "@/lib/format";
import { ListingStatusActions } from "@/components/listings/listing-status-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { ListingStatus } from "@/lib/database.types";

const STATUS_VARIANT: Record<ListingStatus, "default" | "secondary" | "outline" | "destructive"> = {
  active: "default",
  draft: "secondary",
  in_deal: "outline",
  sold: "outline",
  expired: "destructive",
  removed: "destructive",
};

export default async function MyListingsPage() {
  const business = await requireBusiness();
  const t = await getTranslations("listings");

  const supabase = await createClient();
  const { data: listings } = await supabase
    .from("listings")
    .select("*, material_grades(name)")
    .eq("business_id", business.id)
    .neq("status", "removed")
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{t("myListings")}</h1>
        <Button asChild>
          <Link href="/app/listings/new">
            <Plus className="size-4" aria-hidden />
            {t("newListing")}
          </Link>
        </Button>
      </div>

      {!listings?.length ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <p className="text-muted-foreground">{t("emptyTitle")}</p>
            <Button asChild variant="outline">
              <Link href="/app/listings/new">{t("emptyCta")}</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {listings.map((listing) => (
            <Card key={listing.id}>
              <CardContent className="flex gap-4 p-4">
                <div className="relative hidden size-20 shrink-0 sm:block">
                  {listing.photos[0] ? (
                    <Image
                      src={listingPhotoUrl(listing.photos[0])}
                      alt=""
                      fill
                      sizes="80px"
                      className="rounded-md border object-cover"
                    />
                  ) : (
                    <div className="size-full rounded-md border bg-muted" />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/app/listings/${listing.id}/edit`}
                      className="font-medium hover:underline"
                    >
                      {listing.material_grades?.name}
                    </Link>
                    <Badge variant={STATUS_VARIANT[listing.status]}>
                      {t(`status.${listing.status}`)}
                    </Badge>
                    {listing.is_import && (
                      <Badge variant="outline">{t("importBadge")}</Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {formatQty(listing.quantity, listing.unit)}
                    {listing.price_expectation
                      ? ` · ${formatPricePerUnit(listing.price_expectation, listing.unit)}`
                      : ""}
                    {` · ${listing.city}, ${listing.state}`}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t("expiresOn", { date: formatDateIst(listing.expires_at) })}
                  </p>
                </div>
                <ListingStatusActions
                  listingId={listing.id}
                  status={listing.status}
                />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
