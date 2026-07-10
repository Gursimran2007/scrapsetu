import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getGradeBySlug } from "@/lib/taxonomy";
import { getPublicListings } from "@/lib/listings-public";
import { TAXONOMY } from "@/lib/taxonomy-data";
import { ListingCard } from "@/components/market/listing-card";
import { MarketFilters } from "@/components/market/market-filters";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string; grade: string }>;
}): Promise<Metadata> {
  const { category, grade } = await params;
  const seed = TAXONOMY.find((c) => c.slug === category)?.grades.find(
    (g) => g.slug === grade
  );
  if (!seed) return {};
  return {
    title: `${seed.name} scrap for sale — live listings & sellers`,
    description: `Live ${seed.name} listings from verified Indian and international sellers${seed.isri_code ? ` (${seed.isri_code})` : ""}. Weighbridge-checked deals with escrow on ScrapSetu.`,
  };
}

export default async function GradeMarketPage({
  params,
  searchParams,
}: {
  params: Promise<{ category: string; grade: string }>;
  searchParams: Promise<{
    state?: string;
    min_qty?: string;
    max_qty?: string;
    import?: string;
  }>;
}) {
  const [{ category: categorySlug, grade: gradeSlug }, filters] =
    await Promise.all([params, searchParams]);

  const resolved = await getGradeBySlug(categorySlug, gradeSlug);
  if (!resolved) {
    const seedExists = TAXONOMY.some(
      (c) => c.slug === categorySlug && c.grades.some((g) => g.slug === gradeSlug)
    );
    if (!seedExists) notFound();
  }
  const t = await getTranslations("market");

  const minQty = filters.min_qty ? Number(filters.min_qty) : undefined;
  const maxQty = filters.max_qty ? Number(filters.max_qty) : undefined;

  const listings = resolved
    ? await getPublicListings({
        gradeIds: [resolved.grade.id],
        state: filters.state || undefined,
        minQty: Number.isFinite(minQty) ? minQty : undefined,
        maxQty: Number.isFinite(maxQty) ? maxQty : undefined,
        importOnly: filters.import === "1",
        limit: 24,
      })
    : [];

  const seedGrade = TAXONOMY.find((c) => c.slug === categorySlug)?.grades.find(
    (g) => g.slug === gradeSlug
  );
  const name = resolved?.grade.name ?? seedGrade?.name ?? gradeSlug;
  const categoryName =
    resolved?.category.name ??
    TAXONOMY.find((c) => c.slug === categorySlug)?.name ??
    categorySlug;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div>
        <nav className="text-sm text-muted-foreground">
          <Link href="/market" className="hover:underline">
            {t("title")}
          </Link>
          {" / "}
          <Link href={`/market/${categorySlug}`} className="hover:underline">
            {categoryName}
          </Link>
          {" / "}
          {name}
        </nav>
        <h1 className="mt-1 text-3xl font-bold">{name}</h1>
        {(resolved?.grade.isri_code ?? seedGrade?.isri_code) && (
          <p className="text-sm text-muted-foreground">
            {resolved?.grade.isri_code ?? seedGrade?.isri_code}
          </p>
        )}
        {(resolved?.grade.description ?? seedGrade?.description) && (
          <p className="mt-2 max-w-2xl text-muted-foreground">
            {resolved?.grade.description ?? seedGrade?.description}
          </p>
        )}
      </div>

      <MarketFilters
        state={filters.state ?? ""}
        minQty={filters.min_qty ?? ""}
        maxQty={filters.max_qty ?? ""}
        importOnly={filters.import === "1"}
      />

      {listings.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {listings.map((listing) => (
            <ListingCard key={listing.id} listing={listing} />
          ))}
        </div>
      ) : (
        <div className="space-y-3 rounded-lg border border-dashed p-10 text-center">
          <p className="text-muted-foreground">{t("emptyGrade")}</p>
          <p className="text-sm text-muted-foreground">
            {t("emptyGradeCta")}{" "}
            <Link href="/sign-in" className="font-medium text-brand hover:underline">
              {t("postRfq")}
            </Link>
          </p>
        </div>
      )}
    </div>
  );
}
