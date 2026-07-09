import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";

export default async function LandingPage() {
  const t = await getTranslations();

  return (
    <section className="mx-auto flex max-w-6xl flex-col items-center gap-6 px-4 py-24 text-center">
      <h1 className="max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl">
        {t("common.tagline")}
      </h1>
      <p className="max-w-xl text-muted-foreground">
        RFQ → quote → escrow → weighbridge → quality check → settlement.
      </p>
      <div className="flex gap-3">
        <Button asChild size="lg" className="bg-brand text-brand-foreground hover:bg-brand/90">
          <Link href="/sign-in">{t("common.getStarted")}</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/prices">{t("nav.prices")}</Link>
        </Button>
      </div>
    </section>
  );
}
