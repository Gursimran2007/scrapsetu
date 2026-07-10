import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { requireBusiness } from "@/lib/business";
import { createClient } from "@/lib/supabase/server";
import { dealRef } from "@/lib/deal-ref";
import { formatInr, formatQty, formatRelative } from "@/lib/format";
import { DealStateBadge } from "@/components/deals/deal-state-badge";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default async function DealsPage() {
  const business = await requireBusiness();
  const t = await getTranslations("deals");
  const supabase = await createClient();

  const { data: deals } = await supabase
    .from("deals")
    .select("*, material_grades(name)")
    .or(
      `buyer_business_id.eq.${business.id},seller_business_id.eq.${business.id}`
    )
    .order("updated_at", { ascending: false });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      {!deals?.length ? (
        <p className="rounded-lg border border-dashed p-10 text-center text-muted-foreground">
          {t("empty")}
        </p>
      ) : (
        <div className="grid gap-3">
          {deals.map((deal) => {
            const isBuyer = deal.buyer_business_id === business.id;
            return (
              <Link key={deal.id} href={`/app/deals/${deal.id}`} className="block">
                <Card className="transition-shadow hover:shadow-md">
                  <CardContent className="flex items-center gap-4 p-4">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium">
                          {dealRef(deal.id)} · {deal.material_grades?.name}
                        </p>
                        <DealStateBadge state={deal.state} />
                        <Badge variant="outline">
                          {isBuyer ? t("roleBuying") : t("roleSelling")}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {formatQty(deal.agreed_qty, deal.unit)} ·{" "}
                        {formatInr(deal.amounts.gross)} ·{" "}
                        {formatRelative(deal.updated_at)}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
