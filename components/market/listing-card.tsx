import Link from "next/link";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { MapPin, Ship } from "lucide-react";
import { listingPhotoUrl } from "@/lib/storage";
import { formatPricePerUnit, formatQty, formatRelative } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { PublicListing } from "@/lib/listings-public";

export async function ListingCard({ listing }: { listing: PublicListing }) {
  const t = await getTranslations("market");

  return (
    <Link href={`/listing/${listing.id}`} className="group">
      <Card className="h-full overflow-hidden py-0 transition-shadow group-hover:shadow-md">
        <div className="relative aspect-[4/3] bg-muted">
          {listing.photos[0] ? (
            <Image
              src={listingPhotoUrl(listing.photos[0])}
              alt={listing.material_grades?.name ?? ""}
              fill
              sizes="(max-width: 640px) 100vw, 300px"
              className="object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              {t("noPhoto")}
            </div>
          )}
          {listing.is_import && (
            <Badge className="absolute left-2 top-2 gap-1 bg-primary/90">
              <Ship className="size-3" aria-hidden />
              {t("importBadge")}
              {listing.incoterm ? ` · ${listing.incoterm}` : ""}
            </Badge>
          )}
        </div>
        <CardContent className="space-y-1.5 p-3 pt-0 pb-3">
          <p className="font-medium leading-tight">
            {listing.material_grades?.name}
          </p>
          <p className="text-sm">
            {formatQty(listing.quantity, listing.unit)}
            {listing.price_expectation ? (
              <span className="text-muted-foreground">
                {" · "}
                {formatPricePerUnit(listing.price_expectation, listing.unit)}
              </span>
            ) : (
              <span className="text-muted-foreground"> · {t("priceOnRequest")}</span>
            )}
          </p>
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="size-3" aria-hidden />
            {listing.is_import && listing.origin_country
              ? t("importFrom", { country: listing.origin_country, city: listing.city })
              : `${listing.city}, ${listing.state}`}
            <span className="ml-auto">{formatRelative(listing.created_at)}</span>
          </p>
        </CardContent>
      </Card>
    </Link>
  );
}
