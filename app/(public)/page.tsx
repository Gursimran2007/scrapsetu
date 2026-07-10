import Link from "next/link";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import {
  BadgeCheck,
  FileText,
  Handshake,
  IndianRupee,
  Scale,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { getTaxonomy } from "@/lib/taxonomy";
import { getPublicListings } from "@/lib/listings-public";
import { publicEnv } from "@/lib/env";
import { ListingCard } from "@/components/market/listing-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const revalidate = 600;

export const metadata: Metadata = {
  alternates: { canonical: publicEnv.NEXT_PUBLIC_SITE_URL },
};

export default async function LandingPage() {
  const t = await getTranslations("landing");
  const [taxonomy, latest] = await Promise.all([
    getTaxonomy(),
    getPublicListings({ limit: 4 }),
  ]);

  const steps = [
    { icon: FileText, title: t("step1Title"), body: t("step1Body") },
    { icon: Handshake, title: t("step2Title"), body: t("step2Body") },
    { icon: Truck, title: t("step3Title"), body: t("step3Body") },
    { icon: IndianRupee, title: t("step4Title"), body: t("step4Body") },
  ];

  const trust = [
    { icon: BadgeCheck, title: t("trust1Title"), body: t("trust1Body") },
    { icon: Scale, title: t("trust2Title"), body: t("trust2Body") },
    { icon: ShieldCheck, title: t("trust3Title"), body: t("trust3Body") },
  ];

  return (
    <>
      {/* Hero */}
      <section className="bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-16 sm:py-24">
          <h1 className="max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl">
            {t("heroTitle")}
          </h1>
          <p className="max-w-2xl text-lg text-primary-foreground/80">
            {t("heroSubtitle")}
          </p>
          <div className="flex flex-wrap gap-3">
            <Button
              asChild
              size="lg"
              className="bg-brand text-brand-foreground hover:bg-brand/90"
            >
              <Link href="/sign-in">{t("heroCta")}</Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
            >
              <Link href="/prices">{t("heroPrices")}</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="text-2xl font-bold">{t("howTitle")}</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, i) => (
            <Card key={step.title}>
              <CardContent className="space-y-2 p-4">
                <div className="flex items-center gap-2">
                  <span className="flex size-8 items-center justify-center rounded-full bg-brand/10 text-sm font-bold text-brand">
                    {i + 1}
                  </span>
                  <step.icon className="size-5 text-muted-foreground" aria-hidden />
                </div>
                <p className="font-semibold">{step.title}</p>
                <p className="text-sm text-muted-foreground">{step.body}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Trust */}
      <section className="border-y bg-card">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-14 sm:grid-cols-3">
          {trust.map((item) => (
            <div key={item.title} className="flex gap-3">
              <item.icon className="size-8 shrink-0 text-brand" aria-hidden />
              <div>
                <p className="font-semibold">{item.title}</p>
                <p className="text-sm text-muted-foreground">{item.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Categories */}
      {taxonomy.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-14">
          <h2 className="text-2xl font-bold">{t("categoriesTitle")}</h2>
          <div className="mt-6 flex flex-wrap gap-3">
            {taxonomy.map((category) => (
              <Link key={category.id} href={`/market/${category.slug}`}>
                <Card className="transition-shadow hover:shadow-md">
                  <CardContent className="px-5 py-3">
                    <p className="font-medium">{category.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {t("gradeCount", { count: category.grades.length })}
                    </p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Latest listings */}
      {latest.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pb-14">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold">{t("latestTitle")}</h2>
            <Link href="/market" className="text-sm text-brand hover:underline">
              {t("viewAll")}
            </Link>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {latest.map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        </section>
      )}

      {/* Bottom CTA */}
      <section className="mx-auto max-w-6xl px-4 pb-16">
        <Card className="bg-primary text-primary-foreground">
          <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
            <h2 className="text-2xl font-bold">{t("bottomCtaTitle")}</h2>
            <p className="max-w-xl text-primary-foreground/80">
              {t("bottomCtaBody")}
            </p>
            <Button
              asChild
              size="lg"
              className="bg-brand text-brand-foreground hover:bg-brand/90"
            >
              <Link href="/sign-in">{t("heroCta")}</Link>
            </Button>
          </CardContent>
        </Card>
      </section>
    </>
  );
}
