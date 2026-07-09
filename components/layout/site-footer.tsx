import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/layout/logo";

export async function SiteFooter() {
  const t = await getTranslations();

  return (
    <footer className="mt-auto border-t bg-primary text-primary-foreground">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3">
        <div className="space-y-2">
          <Logo className="text-primary-foreground" />
          <p className="text-sm text-primary-foreground/70">
            {t("common.tagline")}
          </p>
        </div>
        <nav className="grid gap-2 text-sm">
          <Link href="/market" className="hover:text-brand">
            {t("nav.market")}
          </Link>
          <Link href="/prices" className="hover:text-brand">
            {t("nav.prices")}
          </Link>
          <Link href="/about" className="hover:text-brand">
            {t("nav.about")}
          </Link>
          <Link href="/contact" className="hover:text-brand">
            {t("nav.contact")}
          </Link>
        </nav>
        <nav className="grid gap-2 text-sm">
          <Link href="/terms" className="hover:text-brand">
            {t("footer.terms")}
          </Link>
          <Link href="/privacy" className="hover:text-brand">
            {t("footer.privacy")}
          </Link>
        </nav>
      </div>
      <div className="border-t border-primary-foreground/10 py-4 text-center text-xs text-primary-foreground/60">
        © {new Date().getFullYear()} ScrapSetu. {t("footer.rights")}
      </div>
    </footer>
  );
}
