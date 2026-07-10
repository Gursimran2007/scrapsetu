import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getCategoryBySlug } from "@/lib/taxonomy";
import { getLatestPrices } from "@/lib/prices";
import { publicEnv } from "@/lib/env";
import { TAXONOMY } from "@/lib/taxonomy-data";
import { PRICE_INDEX_CITIES } from "@/lib/constants";
import { PriceTable } from "@/components/prices/price-table";
import { formatDateIst } from "@/lib/format";

export const revalidate = 3600;

export function generateStaticParams() {
  return TAXONOMY.map((c) => ({ category: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category } = await params;
  const seed = TAXONOMY.find((c) => c.slug === category);
  if (!seed) return {};
  return {
    title: `${seed.name} scrap prices today — city-wise daily rates`,
    description: `Today's ${seed.name.toLowerCase()} scrap rates in ${PRICE_INDEX_CITIES.slice(0, 4).join(", ")} and more: ${seed.grades
      .slice(0, 4)
      .map((g) => g.name)
      .join(", ")}.`,
    alternates: {
      canonical: `${publicEnv.NEXT_PUBLIC_SITE_URL}/prices/${category}`,
    },
  };
}

export default async function CategoryPricesPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category: slug } = await params;
  const seed = TAXONOMY.find((c) => c.slug === slug);
  if (!seed) notFound();

  const [category, cells] = await Promise.all([
    getCategoryBySlug(slug),
    getLatestPrices(),
  ]);

  const latestDate = cells.reduce<string | null>(
    (latest, c) => (!latest || c.recordedOn > latest ? c.recordedOn : latest),
    null
  );

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: `ScrapSetu ${seed.name} scrap price index (India)`,
    url: `${publicEnv.NEXT_PUBLIC_SITE_URL}/prices/${slug}`,
    creator: { "@type": "Organization", name: "ScrapSetu" },
    ...(latestDate ? { dateModified: latestDate } : {}),
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <nav className="text-sm text-muted-foreground">
        <Link href="/prices" className="hover:underline">
          Price index
        </Link>
        {" / "}
        {seed.name}
      </nav>
      <div>
        <h1 className="text-3xl font-bold">{seed.name} scrap prices</h1>
        <p className="mt-1 text-muted-foreground">
          Indicative daily ranges by grade and city.
          {latestDate && ` Last updated ${formatDateIst(latestDate)}.`}
        </p>
      </div>

      {category ? (
        <PriceTable grades={category.grades} cells={cells} />
      ) : null}

      {(!category ||
        !category.grades.some((g) => cells.some((c) => c.gradeId === g.id))) && (
        <p className="rounded-lg border border-dashed p-10 text-center text-muted-foreground">
          No {seed.name.toLowerCase()} prices published yet — rates are updated
          daily by the deal desk.
        </p>
      )}
    </div>
  );
}
