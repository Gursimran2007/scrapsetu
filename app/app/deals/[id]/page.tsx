import { notFound } from "next/navigation";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { requireBusiness } from "@/lib/business";
import { createClient } from "@/lib/supabase/server";
import { dealRef } from "@/lib/deal-ref";
import { formatInr, formatPricePerUnit, formatQty } from "@/lib/format";
import { DealStateBadge } from "@/components/deals/deal-state-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default async function DealRoomPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const business = await requireBusiness();
  const t = await getTranslations("deals");
  const supabase = await createClient();

  const { data: deal } = await supabase
    .from("deals")
    .select("*, material_grades(name)")
    .eq("id", id)
    .maybeSingle();
  if (!deal) notFound();

  const isBuyer = deal.buyer_business_id === business.id;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <nav className="text-sm text-muted-foreground">
        <Link href="/app/deals" className="hover:underline">
          {t("title")}
        </Link>
        {" / "}
        {dealRef(deal.id)}
      </nav>

      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-semibold">
          {dealRef(deal.id)} · {deal.material_grades?.name}
        </h1>
        <DealStateBadge state={deal.state} />
        <Badge variant="outline">
          {isBuyer ? t("roleBuying") : t("roleSelling")}
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("summaryTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div>
            <p className="text-muted-foreground">{t("agreedQty")}</p>
            <p className="font-semibold">{formatQty(deal.agreed_qty, deal.unit)}</p>
          </div>
          <div>
            <p className="text-muted-foreground">{t("agreedPrice")}</p>
            <p className="font-semibold">
              {formatPricePerUnit(deal.agreed_price, deal.unit)}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">{t("gross")}</p>
            <p className="font-semibold">{formatInr(deal.amounts.gross)}</p>
          </div>
          <div>
            <p className="text-muted-foreground">{t("advanceDue")}</p>
            <p className="font-semibold">{formatInr(deal.amounts.advance_due)}</p>
          </div>
        </CardContent>
      </Card>

      <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        {t("roomComingSoon")}
      </p>
    </div>
  );
}
