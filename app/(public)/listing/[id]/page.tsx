import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Lock, MapPin, Ship } from "lucide-react";
import { getPublicListing } from "@/lib/listings-public";
import { getOwnBusiness } from "@/lib/business";
import { getTaxonomy } from "@/lib/taxonomy";
import { listingPhotoUrl } from "@/lib/storage";
import {
  formatDateIst,
  formatPricePerUnit,
  formatQty,
  formatRelative,
} from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default async function PublicListingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const listing = await getPublicListing(id);
  if (!listing) notFound();

  const t = await getTranslations("market");
  const business = await getOwnBusiness();
  const taxonomy = await getTaxonomy();
  const category = taxonomy.find(
    (c) => c.id === listing.material_grades?.category_id
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <nav className="text-sm text-muted-foreground">
        <Link href="/market" className="hover:underline">
          {t("title")}
        </Link>
        {category && (
          <>
            {" / "}
            <Link href={`/market/${category.slug}`} className="hover:underline">
              {category.name}
            </Link>
          </>
        )}
        {listing.material_grades && category && (
          <>
            {" / "}
            <Link
              href={`/market/${category.slug}/${listing.material_grades.slug}`}
              className="hover:underline"
            >
              {listing.material_grades.name}
            </Link>
          </>
        )}
      </nav>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="grid grid-cols-2 gap-2">
          {listing.photos.length ? (
            listing.photos.map((path, i) => (
              <div
                key={path}
                className={`relative aspect-[4/3] ${i === 0 ? "col-span-2" : ""}`}
              >
                <Image
                  src={listingPhotoUrl(path)}
                  alt={`${listing.material_grades?.name ?? "Listing"} photo ${i + 1}`}
                  fill
                  sizes="(max-width: 768px) 100vw, 400px"
                  className="rounded-md border object-cover"
                />
              </div>
            ))
          ) : (
            <div className="col-span-2 flex aspect-[4/3] items-center justify-center rounded-md border bg-muted text-muted-foreground">
              {t("noPhoto")}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold">
              {listing.material_grades?.name}
            </h1>
            {listing.is_import && (
              <Badge className="gap-1">
                <Ship className="size-3" aria-hidden />
                {t("importBadge")}
                {listing.incoterm ? ` · ${listing.incoterm}` : ""}
              </Badge>
            )}
          </div>
          {listing.material_grades?.isri_code && (
            <p className="text-sm text-muted-foreground">
              {listing.material_grades.isri_code}
            </p>
          )}

          <Card>
            <CardContent className="grid gap-2 p-4 text-sm">
              <p className="text-lg font-semibold">
                {formatQty(listing.quantity, listing.unit)}
                {listing.price_expectation ? (
                  <span className="ml-2 text-brand">
                    {formatPricePerUnit(listing.price_expectation, listing.unit)}
                  </span>
                ) : null}
                {listing.is_negotiable && (
                  <span className="ml-2 text-sm font-normal text-muted-foreground">
                    {t("negotiable")}
                  </span>
                )}
              </p>
              <p className="flex items-center gap-1 text-muted-foreground">
                <MapPin className="size-4" aria-hidden />
                {listing.is_import && listing.origin_country
                  ? t("importFrom", {
                      country: listing.origin_country,
                      city: listing.city,
                    })
                  : `${listing.city}, ${listing.state}`}
              </p>
              {(listing.available_from || listing.available_until) && (
                <p className="text-muted-foreground">
                  {t("available")}:{" "}
                  {listing.available_from
                    ? formatDateIst(listing.available_from)
                    : "—"}{" "}
                  →{" "}
                  {listing.available_until
                    ? formatDateIst(listing.available_until)
                    : "—"}
                </p>
              )}
              <p className="text-muted-foreground">
                {t("loadingLabel")}: {t(`loadingValues.${listing.loading_responsibility}`)}
              </p>
              <p className="text-muted-foreground">
                {t("advanceLabel")}:{" "}
                {listing.payment_terms_pref.advance_pct === 0
                  ? t("againstDelivery")
                  : `${listing.payment_terms_pref.advance_pct}%`}
              </p>
              <p className="text-xs text-muted-foreground">
                {t("posted")} {formatRelative(listing.created_at)}
              </p>
            </CardContent>
          </Card>

          {listing.description && (
            <p className="text-sm leading-relaxed">{listing.description}</p>
          )}

          <Card className="border-brand/40 bg-brand/5">
            <CardContent className="space-y-3 p-4">
              <p className="flex items-center gap-2 text-sm font-medium">
                <Lock className="size-4 text-brand" aria-hidden />
                {t("maskedNotice")}
              </p>
              {business?.kyc_status === "verified" ? (
                <Button
                  asChild
                  className="w-full bg-brand text-brand-foreground hover:bg-brand/90"
                >
                  <Link href={`/app/quotes/new?listing=${listing.id}`}>
                    {t("requestQuote")}
                  </Link>
                </Button>
              ) : business ? (
                <Button asChild className="w-full" variant="outline">
                  <Link href="/app/profile">{t("verifyToQuote")}</Link>
                </Button>
              ) : (
                <Button
                  asChild
                  className="w-full bg-brand text-brand-foreground hover:bg-brand/90"
                >
                  <Link href={`/sign-in?next=/listing/${listing.id}`}>
                    {t("signInToQuote")}
                  </Link>
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
