import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Plus } from "lucide-react";
import { requireBusiness } from "@/lib/business";
import { createClient } from "@/lib/supabase/server";
import { formatDateIst, formatPricePerUnit, formatQty, formatRelative } from "@/lib/format";
import { RfqStatusActions } from "@/components/rfqs/rfq-status-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { RfqStatus } from "@/lib/database.types";

const STATUS_VARIANT: Record<RfqStatus, "default" | "secondary" | "outline" | "destructive"> = {
  active: "default",
  matched: "outline",
  fulfilled: "outline",
  expired: "destructive",
  cancelled: "destructive",
};

export default async function RfqsPage() {
  const business = await requireBusiness();
  const t = await getTranslations("rfqs");
  const supabase = await createClient();

  const [{ data: myRfqs }, { data: openDemand }] = await Promise.all([
    supabase
      .from("rfqs")
      .select("*, material_grades(name)")
      .eq("business_id", business.id)
      .order("created_at", { ascending: false }),
    business.roles.seller && business.kyc_status === "verified"
      ? supabase
          .from("rfqs")
          .select("*, material_grades(name)")
          .eq("status", "active")
          .neq("business_id", business.id)
          .order("created_at", { ascending: false })
          .limit(30)
      : Promise.resolve({ data: null }),
  ]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        {business.roles.buyer && (
          <Button asChild>
            <Link href="/app/rfqs/new">
              <Plus className="size-4" aria-hidden />
              {t("newRfq")}
            </Link>
          </Button>
        )}
      </div>

      <Tabs defaultValue="mine">
        <TabsList>
          <TabsTrigger value="mine">{t("tabMine")}</TabsTrigger>
          <TabsTrigger value="open">{t("tabOpen")}</TabsTrigger>
        </TabsList>

        <TabsContent value="mine" className="space-y-3">
          {!myRfqs?.length ? (
            <Card>
              <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
                <p className="text-muted-foreground">{t("emptyMine")}</p>
                {business.roles.buyer && (
                  <Button asChild variant="outline">
                    <Link href="/app/rfqs/new">{t("emptyMineCta")}</Link>
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            myRfqs.map((rfq) => (
              <Card key={rfq.id}>
                <CardContent className="flex items-start gap-4 p-4">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/app/rfqs/${rfq.id}/edit`}
                        className="font-medium hover:underline"
                      >
                        {rfq.material_grades?.name}
                      </Link>
                      <Badge variant={STATUS_VARIANT[rfq.status]}>
                        {t(`status.${rfq.status}`)}
                      </Badge>
                      {rfq.frequency !== "one_time" && (
                        <Badge variant="outline">
                          {t(`freq.${rfq.frequency}`)}
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {formatQty(rfq.quantity, rfq.unit)}
                      {rfq.target_price
                        ? ` · ${t("target")} ${formatPricePerUnit(rfq.target_price, rfq.unit)}`
                        : ""}
                      {` · ${rfq.delivery_city}, ${rfq.delivery_state}`}
                    </p>
                    {rfq.needed_by && (
                      <p className="text-xs text-muted-foreground">
                        {t("neededByShort", { date: formatDateIst(rfq.needed_by) })}
                      </p>
                    )}
                  </div>
                  <RfqStatusActions rfqId={rfq.id} status={rfq.status} />
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="open" className="space-y-3">
          {business.kyc_status !== "verified" ? (
            <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
              {t("openNeedsVerification")}
            </p>
          ) : !openDemand?.length ? (
            <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
              {t("emptyOpen")}
            </p>
          ) : (
            openDemand.map((rfq) => (
              <Card key={rfq.id}>
                <CardContent className="flex items-start gap-4 p-4">
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-medium">{rfq.material_grades?.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatQty(rfq.quantity, rfq.unit)}
                      {rfq.target_price
                        ? ` · ${t("target")} ${formatPricePerUnit(rfq.target_price, rfq.unit)}`
                        : ""}
                      {` · ${rfq.delivery_city}, ${rfq.delivery_state}`}
                      {` · ${formatRelative(rfq.created_at)}`}
                    </p>
                    {rfq.quality_notes && (
                      <p className="text-xs text-muted-foreground">
                        {rfq.quality_notes}
                      </p>
                    )}
                  </div>
                  {business.roles.seller && (
                    <Button asChild size="sm">
                      <Link href={`/app/quotes/new?rfq=${rfq.id}`}>
                        {t("sendQuote")}
                      </Link>
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
