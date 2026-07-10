import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { requireBusiness } from "@/lib/business";
import { createClient } from "@/lib/supabase/server";
import { dealRef } from "@/lib/deal-ref";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DealStateBadge } from "@/components/deals/deal-state-badge";
import type { DealState } from "@/lib/database.types";

const SELLER_ACTION_STATES: DealState[] = ["advance_paid", "pickup_scheduled"];
const BUYER_ACTION_STATES: DealState[] = ["in_transit", "delivered", "qc_pending"];
const OPEN_DEAL_STATES = "(closed,cancelled,cancelled_refund)";

const nowIso = () => new Date().toISOString();

export default async function DashboardPage() {
  const business = await requireBusiness();
  const t = await getTranslations("dashboard");
  const supabase = await createClient();

  const [
    { data: deals },
    { count: pendingQuotes },
    { count: activeListings },
    { count: activeRfqs },
  ] = await Promise.all([
    supabase
      .from("deals")
      .select("id, state, buyer_business_id, seller_business_id, material_grades(name)")
      .or(
        `buyer_business_id.eq.${business.id},seller_business_id.eq.${business.id}`
      )
      .not("state", "in", OPEN_DEAL_STATES)
      .order("updated_at", { ascending: false }),
    supabase
      .from("quotes")
      .select("id", { count: "exact", head: true })
      .eq("to_business", business.id)
      .eq("status", "pending")
      .gt("valid_until", nowIso()),
    supabase
      .from("listings")
      .select("id", { count: "exact", head: true })
      .eq("business_id", business.id)
      .eq("status", "active"),
    supabase
      .from("rfqs")
      .select("id", { count: "exact", head: true })
      .eq("business_id", business.id)
      .eq("status", "active"),
  ]);

  const actionNeeded = (deals ?? []).filter((deal) => {
    const isBuyer = deal.buyer_business_id === business.id;
    return isBuyer
      ? BUYER_ACTION_STATES.includes(deal.state)
      : SELLER_ACTION_STATES.includes(deal.state);
  });

  const stats = [
    { label: t("statDeals"), value: deals?.length ?? 0, href: "/app/deals" },
    { label: t("statQuotes"), value: pendingQuotes ?? 0, href: "/app/quotes" },
    ...(business.roles.seller
      ? [{ label: t("statListings"), value: activeListings ?? 0, href: "/app/listings" }]
      : []),
    ...(business.roles.buyer
      ? [{ label: t("statRfqs"), value: activeRfqs ?? 0, href: "/app/rfqs" }]
      : []),
  ];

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

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((stat) => (
          <Link key={stat.label} href={stat.href}>
            <Card className="transition-shadow hover:shadow-md">
              <CardContent className="p-4">
                <p className="text-2xl font-bold">{stat.value}</p>
                <p className="text-sm text-muted-foreground">{stat.label}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("actionNeededTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {pendingQuotes ? (
            <Link
              href="/app/quotes"
              className="flex items-center justify-between rounded-md border border-brand/40 bg-brand/5 px-3 py-2 text-sm hover:bg-brand/10"
            >
              <span className="font-medium">
                {t("quotesToAnswer", { count: pendingQuotes })}
              </span>
              <span className="text-brand">→</span>
            </Link>
          ) : null}
          {actionNeeded.map((deal) => (
            <Link
              key={deal.id}
              href={`/app/deals/${deal.id}`}
              className="flex items-center justify-between rounded-md border px-3 py-2 text-sm hover:bg-secondary"
            >
              <span className="font-medium">
                {dealRef(deal.id)} · {deal.material_grades?.name}
              </span>
              <DealStateBadge state={deal.state} />
            </Link>
          ))}
          {!pendingQuotes && !actionNeeded.length && (
            <p className="text-sm text-muted-foreground">{t("allClear")}</p>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-3">
        {business.roles.seller && (
          <Button asChild>
            <Link href="/app/listings/new">{t("ctaNewListing")}</Link>
          </Button>
        )}
        {business.roles.buyer && (
          <Button asChild variant="outline">
            <Link href="/app/rfqs/new">{t("ctaNewRfq")}</Link>
          </Button>
        )}
        <Button asChild variant="outline">
          <Link href="/prices">{t("ctaPrices")}</Link>
        </Button>
      </div>
    </div>
  );
}
