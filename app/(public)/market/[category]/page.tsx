import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getCategoryBySlug } from "@/lib/taxonomy";
import { getPublicListings } from "@/lib/listings-public";
import { TAXONOMY } from "@/lib/taxonomy-data";
import { ListingCard } from "@/components/market/listing-card";
import { Badge } from "@/components/ui/badge";

export const revalidate = 600;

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
    title: `${seed.name} scrap listings — live supply across India`,
    description: `Browse live ${seed.name.toLowerCase()} scrap listings: ${seed.grades
      .slice(0, 5)
      .map((g) => g.name)
      .join(", ")} and more. Verified sellers, masked contacts, managed deals.`,
  };
}

export default async function CategoryMarketPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category: slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) {
    if (!TAXONOMY.some((c) => c.slug === slug)) notFound();
    // DB not seeded yet — render the empty state.
  }
  const t = await getTranslations("market");

  const listings = category
    ? await getPublicListings({
        gradeIds: category.grades.map((g) => g.id),
        limit: 24,
      })
    : [];

  const seed = TAXONOMY.find((c) => c.slug === slug);
  const name = category?.name ?? seed?.name ?? slug;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div>
        <nav className="text-sm text-muted-foreground">
          <Link href="/market" className="hover:underline">
            {t("title")}
          </Link>
          {" / "}
          {name}
        </nav>
        <h1 className="mt-1 text-3xl font-bold">{name}</h1>
      </div>

      <div className="flex flex-wrap gap-2">
        {(category?.grades ?? []).map((grade) => (
          <Link key={grade.id} href={`/market/${slug}/${grade.slug}`}>
            <Badge variant="outline" className="px-3 py-1 text-sm hover:bg-secondary">
              {grade.name}
            </Badge>
          </Link>
        ))}
      </div>

      {listings.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {listings.map((listing) => (
            <ListingCard key={listing.id} listing={listing} />
          ))}
        </div>
      ) : (
        <p className="rounded-lg border border-dashed p-10 text-center text-muted-foreground">
          {t("emptyCategory")}
        </p>
      )}
    </div>
  );
}
