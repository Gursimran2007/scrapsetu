import Link from "next/link";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ChevronRight } from "lucide-react";
import { getTaxonomy } from "@/lib/taxonomy";
import { getPublicListings } from "@/lib/listings-public";
import { ListingCard } from "@/components/market/listing-card";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Scrap market — browse verified supply by material",
  description:
    "Browse live scrap and recycled-material listings across India: ferrous, copper, aluminium, plastics, paper, e-waste and more. Seller identities verified, contact after deal confirmation.",
};

export const revalidate = 600;

export default async function MarketPage() {
  const [taxonomy, latest] = await Promise.all([
    getTaxonomy(),
    getPublicListings({ limit: 8 }),
  ]);
  const t = await getTranslations("market");

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8">
      <div>
        <h1 className="text-3xl font-bold">{t("title")}</h1>
        <p className="mt-1 text-muted-foreground">{t("subtitle")}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {taxonomy.map((category) => (
          <Link key={category.id} href={`/market/${category.slug}`}>
            <Card className="transition-shadow hover:shadow-md">
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="font-semibold">{category.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {t("gradeCount", { count: category.grades.length })}
                  </p>
                </div>
                <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {latest.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">{t("latestListings")}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {latest.map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
