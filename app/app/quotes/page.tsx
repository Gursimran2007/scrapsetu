import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { requireBusiness } from "@/lib/business";
import { createClient } from "@/lib/supabase/server";
import { formatPricePerUnit, formatQty, formatRelative } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { QuoteStatus, Tables } from "@/lib/database.types";

const STATUS_VARIANT: Record<QuoteStatus, "default" | "secondary" | "outline" | "destructive"> = {
  pending: "default",
  accepted: "outline",
  countered: "secondary",
  rejected: "destructive",
  expired: "destructive",
  withdrawn: "secondary",
};

type QuoteWithGrade = Tables<"quotes"> & {
  listings: { material_grades: { name: string } | null } | null;
  rfqs: { material_grades: { name: string } | null } | null;
};

function gradeName(quote: QuoteWithGrade): string {
  return (
    quote.listings?.material_grades?.name ??
    quote.rfqs?.material_grades?.name ??
    "—"
  );
}

function isExpired(quote: Tables<"quotes">): boolean {
  return (
    quote.status === "pending" &&
    new Date(quote.valid_until).getTime() < Date.now()
  );
}

export default async function QuotesPage() {
  const business = await requireBusiness();
  const t = await getTranslations("quotes");
  const supabase = await createClient();

  const select =
    "*, listings(material_grades(name)), rfqs(material_grades(name))";
  const [{ data: inbox }, { data: outbox }] = await Promise.all([
    supabase
      .from("quotes")
      .select(select)
      .eq("to_business", business.id)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("quotes")
      .select(select)
      .eq("from_business", business.id)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  function renderList(quotes: QuoteWithGrade[] | null, empty: string) {
    if (!quotes?.length) {
      return (
        <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
          {empty}
        </p>
      );
    }
    return quotes.map((quote) => {
      const expired = isExpired(quote);
      return (
        <Link key={quote.id} href={`/app/quotes/${quote.id}`} className="block">
          <Card className="transition-shadow hover:shadow-md">
            <CardContent className="flex items-center gap-4 p-4">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium">{gradeName(quote)}</p>
                  <Badge
                    variant={expired ? "destructive" : STATUS_VARIANT[quote.status]}
                  >
                    {expired ? t("status.expired") : t(`status.${quote.status}`)}
                  </Badge>
                  {quote.parent_quote_id && (
                    <Badge variant="outline">{t("counterBadge")}</Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">
                  {formatPricePerUnit(quote.price_per_unit, quote.unit)} ·{" "}
                  {formatQty(quote.quantity, quote.unit)} ·{" "}
                  {formatRelative(quote.created_at)}
                </p>
              </div>
            </CardContent>
          </Card>
        </Link>
      );
    });
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <Tabs defaultValue="inbox">
        <TabsList>
          <TabsTrigger value="inbox">
            {t("tabInbox")}
            {inbox?.filter((q) => q.status === "pending" && !isExpired(q)).length ? (
              <Badge className="ml-1.5 bg-brand text-brand-foreground">
                {inbox.filter((q) => q.status === "pending" && !isExpired(q)).length}
              </Badge>
            ) : null}
          </TabsTrigger>
          <TabsTrigger value="outbox">{t("tabOutbox")}</TabsTrigger>
        </TabsList>
        <TabsContent value="inbox" className="space-y-3">
          {renderList(inbox, t("emptyInbox"))}
        </TabsContent>
        <TabsContent value="outbox" className="space-y-3">
          {renderList(outbox, t("emptyOutbox"))}
        </TabsContent>
      </Tabs>
    </div>
  );
}
