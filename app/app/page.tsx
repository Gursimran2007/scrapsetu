import { getTranslations } from "next-intl/server";

export default async function DashboardPage() {
  const t = await getTranslations();

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{t("nav.dashboard")}</h1>
      <p className="text-muted-foreground">{t("common.emptyState")}</p>
    </div>
  );
}
