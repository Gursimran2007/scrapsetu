import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { requireBusiness } from "@/lib/business";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export default async function DashboardPage() {
  const business = await requireBusiness();
  const t = await getTranslations("dashboard");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">
          {t("welcome", { name: business.trade_name ?? business.legal_name })}
        </h1>
        <p className="text-muted-foreground">
          {business.city}, {business.state}
        </p>
      </div>

      {business.kyc_status !== "verified" && (
        <Alert>
          <AlertTitle>
            {business.kyc_status === "rejected"
              ? t("kycRejectedTitle")
              : t("kycPendingTitle")}
          </AlertTitle>
          <AlertDescription className="flex flex-col gap-2">
            {business.kyc_status === "rejected"
              ? t("kycRejectedBody")
              : t("kycPendingBody")}
            <Button asChild size="sm" variant="outline" className="w-fit">
              <Link href="/app/profile">{t("goToProfile")}</Link>
            </Button>
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
