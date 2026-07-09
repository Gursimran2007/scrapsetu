import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/layout/logo";
import { LanguageToggle } from "@/components/layout/language-toggle";

export async function SiteHeader() {
  const t = await getTranslations();

  return (
    <header className="sticky top-0 z-40 border-b bg-card/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
        <Logo />
        <nav className="hidden items-center gap-6 text-sm font-medium sm:flex">
          <Link href="/market" className="hover:text-brand">
            {t("nav.market")}
          </Link>
          <Link href="/prices" className="hover:text-brand">
            {t("nav.prices")}
          </Link>
          <Link href="/about" className="hover:text-brand">
            {t("nav.about")}
          </Link>
        </nav>
        <div className="flex items-center gap-2">
          <LanguageToggle />
          <Button asChild size="sm">
            <Link href="/sign-in">{t("common.signIn")}</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
