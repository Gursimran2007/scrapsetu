import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireBusiness } from "@/lib/business";
import { createClient } from "@/lib/supabase/server";
import {
  formatDateTimeIst,
  formatInr,
  formatPricePerUnit,
  formatQty,
} from "@/lib/format";
import { QuoteActions } from "@/components/quotes/quote-actions";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import type { Tables } from "@/lib/database.types";

type SupabaseServerClient = Awaited<
  ReturnType<typeof import("@/lib/supabase/server").createClient>
>;

/** Version history: walk parent quotes up the counter-offer chain. */
async function fetchQuoteChain(
  supabase: SupabaseServerClient,
  parentQuoteId: string | null
): Promise<Tables<"quotes">[]> {
  const chain: Tables<"quotes">[] = [];
  let cursor = parentQuoteId;
  while (cursor) {
    const { data: parent } = await supabase
      .from("quotes")
      .select("*")
      .eq("id", cursor)
      .maybeSingle();
    if (!parent) break;
    chain.push(parent);
    cursor = parent.parent_quote_id;
  }
  return chain;
}

function isQuoteExpired(quote: Pick<Tables<"quotes">, "status" | "valid_until">): boolean {
  return (
    quote.status === "pending" &&
    new Date(quote.valid_until).getTime() < Date.now()
  );
}

export default async function QuoteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const business = await requireBusiness();
  const t = await getTranslations("quotes");
  const supabase = await createClient();

  const { data: quote } = await supabase
    .from("quotes")
    .select(
      "*, listings(id, city, state, material_grades(name)), rfqs(id, delivery_city, delivery_state, material_grades(name))"
    )
    .eq("id", id)
    .maybeSingle();
  if (!quote) notFound();

  const isReceiver = quote.to_business === business.id;
  const expired = isQuoteExpired(quote);

  const history = await fetchQuoteChain(supabase, quote.parent_quote_id);

  const gradeName =
    quote.listings?.material_grades?.name ??
    quote.rfqs?.material_grades?.name ??
    "—";
  const location = quote.listings
    ? `${quote.listings.city}, ${quote.listings.state}`
    : quote.rfqs
      ? `${quote.rfqs.delivery_city}, ${quote.rfqs.delivery_state}`
      : "—";

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <nav className="text-sm text-muted-foreground">
        <Link href="/app/quotes" className="hover:underline">
          {t("title")}
        </Link>
        {" / "}
        {gradeName}
      </nav>

      <Card>
        <CardHeader className="flex-row items-start justify-between">
          <CardTitle className="text-xl">
            {gradeName}
            <span className="mt-1 block text-sm font-normal text-muted-foreground">
              {location}
              {quote.listings && (
                <>
                  {" · "}
                  <Link
                    href={`/listing/${quote.listings.id}`}
                    className="text-brand hover:underline"
                  >
                    {t("viewListing")}
                  </Link>
                </>
              )}
            </span>
          </CardTitle>
          <Badge variant={expired ? "destructive" : "default"}>
            {expired ? t("status.expired") : t(`status.${quote.status}`)}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div>
              <p className="text-muted-foreground">{t("pricePerUnit")}</p>
              <p className="font-semibold">
                {formatPricePerUnit(quote.price_per_unit, quote.unit)}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">{t("quantity")}</p>
              <p className="font-semibold">
                {formatQty(quote.quantity, quote.unit)}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">{t("total")}</p>
              <p className="font-semibold">
                {formatInr(quote.price_per_unit * quote.quantity)}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">{t("advance")}</p>
              <p className="font-semibold">
                {quote.payment_terms.advance_pct === 0
                  ? t("againstDelivery")
                  : `${quote.payment_terms.advance_pct}%`}
              </p>
            </div>
          </div>
          <Separator />
          <div className="grid gap-2 text-sm text-muted-foreground">
            <p>
              {t("direction")}:{" "}
              <span className="font-medium text-foreground">
                {isReceiver ? t("directionReceived") : t("directionSent")}
              </span>
            </p>
            <p>
              {t("validUntil")}: {formatDateTimeIst(quote.valid_until)}
            </p>
            {quote.delivery_terms && (
              <p>
                {t("deliveryTerms")}: {quote.delivery_terms}
              </p>
            )}
            {quote.loading_terms && (
              <p>
                {t("loadingTerms")}: {quote.loading_terms}
              </p>
            )}
          </div>

          {quote.status === "pending" && !expired && (
            <QuoteActions
              quoteId={quote.id}
              isReceiver={isReceiver}
              unit={quote.unit}
              currentPrice={quote.price_per_unit}
              currentQty={quote.quantity}
              currentAdvancePct={quote.payment_terms.advance_pct}
            />
          )}
          {quote.status === "accepted" && quote.deal_id && (
            <p className="text-sm">
              {t("acceptedNotice")}{" "}
              <Link
                href={`/app/deals/${quote.deal_id}`}
                className="font-medium text-brand hover:underline"
              >
                {t("openDealRoom")}
              </Link>
            </p>
          )}
        </CardContent>
      </Card>

      {history.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("historyTitle")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {history.map((version) => (
              <div
                key={version.id}
                className="flex items-center justify-between rounded-md border px-3 py-2 text-sm"
              >
                <span>
                  {formatPricePerUnit(version.price_per_unit, version.unit)} ·{" "}
                  {formatQty(version.quantity, version.unit)}
                </span>
                <span className="text-xs text-muted-foreground">
                  {version.from_business === business.id
                    ? t("directionSent")
                    : t("directionReceived")}{" "}
                  · {formatDateTimeIst(version.created_at)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
