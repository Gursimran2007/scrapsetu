import Link from "next/link";
import type { Metadata } from "next";
import { getTaxonomy } from "@/lib/taxonomy";
import { getLatestPrices } from "@/lib/prices";
import { publicEnv } from "@/lib/env";
import { PRICE_INDEX_CITIES } from "@/lib/constants";
import { PriceTable } from "@/components/prices/price-table";
import { formatDateIst } from "@/lib/format";
import { Badge } from "@/components/ui/badge";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Today's scrap prices in India — daily scrap price index",
  description: `Daily scrap rates by grade and city: HMS, copper, aluminium, PET, OCC and more across ${PRICE_INDEX_CITIES.join(", ")}. Updated by the ScrapSetu deal desk.`,
  alternates: { canonical: `${publicEnv.NEXT_PUBLIC_SITE_URL}/prices` },
  openGraph: {
    title: "Today's scrap prices in India — ScrapSetu price index",
    description:
      "Daily scrap rates by grade and city, updated by the ScrapSetu deal desk.",
    type: "website",
  },
};

export default async function PricesPage() {
  const [taxonomy, cells] = await Promise.all([getTaxonomy(), getLatestPrices()]);

  const latestDate = cells.reduce<string | null>(
    (latest, c) => (!latest || c.recordedOn > latest ? c.recordedOn : latest),
    null
  );

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: "ScrapSetu daily scrap price index (India)",
    description:
      "Daily indicative scrap prices by material grade and city across India.",
    url: `${publicEnv.NEXT_PUBLIC_SITE_URL}/prices`,
    creator: { "@type": "Organization", name: "ScrapSetu" },
    ...(latestDate ? { dateModified: latestDate } : {}),
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div>
        <h1 className="text-3xl font-bold">Scrap price index</h1>
        <p className="mt-1 text-muted-foreground">
          Indicative daily ranges by grade and city, curated by the ScrapSetu
          deal desk from dealer and mill quotes.
          {latestDate && ` Last updated ${formatDateIst(latestDate)}.`}
        </p>
      </div>

      {taxonomy.map((category) => {
        const table = (
          <PriceTable
            key={category.id}
            grades={category.grades}
            cells={cells}
          />
        );
        const hasRows = category.grades.some((g) =>
          cells.some((c) => c.gradeId === g.id)
        );
        if (!hasRows) return null;
        return (
          <section key={category.id} className="space-y-3">
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-semibold">{category.name}</h2>
              <Link
                href={`/prices/${category.slug}`}
                className="text-sm text-brand hover:underline"
              >
                View {category.name} prices →
              </Link>
            </div>
            {table}
          </section>
        );
      })}

      {!cells.length && (
        <p className="rounded-lg border border-dashed p-10 text-center text-muted-foreground">
          The price index has no data yet. Check back soon — rates are updated
          daily by the deal desk.
        </p>
      )}

      <p className="text-xs text-muted-foreground">
        <Badge variant="outline" className="mr-2">
          Disclaimer
        </Badge>
        Prices are indicative ranges for negotiation reference only, not offers
        to buy or sell. Actual deal prices depend on quality, quantity and
        location.
      </p>
    </div>
  );
}
