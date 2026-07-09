import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import type { KycStatus } from "@/lib/database.types";

export function KycStatusBadge({ status }: { status: KycStatus }) {
  const t = useTranslations("common");

  if (status === "verified") {
    return (
      <Badge className="bg-chart-4 text-primary hover:bg-chart-4">
        {t("verified")}
      </Badge>
    );
  }
  if (status === "rejected") {
    return <Badge variant="destructive">{t("rejected")}</Badge>;
  }
  return <Badge variant="secondary">{t("pendingReview")}</Badge>;
}
