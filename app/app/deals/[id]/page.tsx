import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireBusiness } from "@/lib/business";
import { createClient } from "@/lib/supabase/server";
import { dealRef } from "@/lib/deal-ref";
import { contactsVisible } from "@/lib/deal-machine";
import { formatInr, formatPricePerUnit, formatQty } from "@/lib/format";
import { DealStateBadge } from "@/components/deals/deal-state-badge";
import { DealTimeline } from "@/components/deals/deal-timeline";
import { DealChat } from "@/components/deals/deal-chat";
import { DealActions } from "@/components/deals/deal-actions";
import { DealDocuments } from "@/components/deals/deal-documents";
import { RatingForm } from "@/components/deals/rating-form";
import { Star } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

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
  const role = isBuyer ? ("buyer" as const) : ("seller" as const);
  const counterpartyId = isBuyer
    ? deal.seller_business_id
    : deal.buyer_business_id;

  const [
    { data: counterparty },
    { data: events },
    { data: documents },
    { data: messages },
    { data: dispute },
    { data: ownRating },
    {
      data: { user },
    },
  ] = await Promise.all([
    supabase.from("businesses").select("*").eq("id", counterpartyId).maybeSingle(),
    supabase
      .from("deal_events")
      .select("*")
      .eq("deal_id", deal.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("deal_documents")
      .select("*")
      .eq("deal_id", deal.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("deal_messages")
      .select("*")
      .eq("deal_id", deal.id)
      .order("created_at", { ascending: true })
      .limit(200),
    supabase
      .from("disputes")
      .select("*")
      .eq("deal_id", deal.id)
      .eq("status", "open")
      .maybeSingle(),
    supabase
      .from("ratings")
      .select("stars, comment")
      .eq("deal_id", deal.id)
      .eq("from_business", business.id)
      .maybeSingle(),
    supabase.auth.getUser(),
  ]);

  const signedDocuments = await Promise.all(
    (documents ?? []).map(async (doc) => {
      const { data } = await supabase.storage
        .from("deal-docs")
        .createSignedUrl(doc.storage_path, 60 * 10);
      return { ...doc, signedUrl: data?.signedUrl ?? null };
    })
  );

  const showContacts = contactsVisible(deal.state);
  const varianceFlagged = Boolean(
    deal.actual_weight && deal.amounts.revised_gross !== undefined
  );

  return (
    <div className="mx-auto max-w-5xl space-y-4">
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

      {deal.state === "disputed" && dispute && (
        <Alert variant="destructive">
          <AlertTitle>{t("disputeOpenTitle")}</AlertTitle>
          <AlertDescription>
            {dispute.reason} — {t("disputeOpenBody")}
          </AlertDescription>
        </Alert>
      )}

      {varianceFlagged && (
        <Alert>
          <AlertTitle>{t("varianceTitle")}</AlertTitle>
          <AlertDescription>
            {t("varianceBody", {
              actual: formatQty(deal.actual_weight ?? 0, deal.unit),
              agreed: formatQty(deal.agreed_qty, deal.unit),
              gross: formatInr(deal.amounts.gross),
            })}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("summaryTitle")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <div>
                  <p className="text-muted-foreground">{t("agreedQty")}</p>
                  <p className="font-semibold">
                    {formatQty(deal.agreed_qty, deal.unit)}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">{t("agreedPrice")}</p>
                  <p className="font-semibold">
                    {formatPricePerUnit(deal.agreed_price, deal.unit)}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">
                    {deal.actual_weight ? t("actualWeight") : t("gross")}
                  </p>
                  <p className="font-semibold">
                    {deal.actual_weight
                      ? formatQty(deal.actual_weight, deal.unit)
                      : formatInr(deal.amounts.gross)}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">{t("advanceDue")}</p>
                  <p className="font-semibold">
                    {formatInr(deal.amounts.advance_due)}
                    <span className="block text-xs font-normal text-muted-foreground">
                      {deal.payment_terms.advance_pct === 0
                        ? t("againstDelivery")
                        : `${deal.payment_terms.advance_pct}%`}
                    </span>
                  </p>
                </div>
              </div>

              {deal.virtual_account_ref && (
                <>
                  <Separator />
                  <p className="text-sm">
                    <span className="text-muted-foreground">
                      {t("escrowRef")}:{" "}
                    </span>
                    <span className="font-mono font-medium">
                      {deal.virtual_account_ref}
                    </span>
                    {deal.state === "advance_pending" && isBuyer && (
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {t("escrowInstructions", {
                          amount: formatInr(deal.amounts.advance_due),
                        })}
                      </span>
                    )}
                  </p>
                </>
              )}
            </CardContent>
          </Card>

          {["settlement_pending", "settled", "closed"].includes(deal.state) && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t("breakdownTitle")}</CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="space-y-1.5 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">
                      {t("gross")}
                      {deal.amounts.revised_gross !== undefined
                        ? ` (${t("revised")})`
                        : ""}
                    </dt>
                    <dd className="font-medium tabular-nums">
                      {formatInr(deal.amounts.revised_gross ?? deal.amounts.gross)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">{t("advanceReceived")}</dt>
                    <dd className="font-medium tabular-nums">
                      {formatInr(deal.amounts.advance_received)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">{t("balance")}</dt>
                    <dd className="font-medium tabular-nums">
                      {formatInr(deal.amounts.balance_due)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">
                      {t("commission", {
                        rate: (deal.commission_rate * 100).toFixed(1),
                      })}
                    </dt>
                    <dd className="font-medium tabular-nums">
                      {formatInr(deal.amounts.commission)}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t pt-1.5">
                    <dt className="font-medium">{t("netToSeller")}</dt>
                    <dd className="font-semibold tabular-nums text-brand">
                      {formatInr(deal.amounts.net_to_seller)}
                    </dd>
                  </div>
                </dl>
              </CardContent>
            </Card>
          )}

          {deal.state === "closed" &&
            (ownRating ? (
              <Card>
                <CardContent className="flex items-center gap-2 p-4 text-sm">
                  <span className="text-muted-foreground">
                    {t("yourRating")}:
                  </span>
                  <span className="flex items-center gap-0.5 font-medium">
                    {ownRating.stars}
                    <Star className="size-4 fill-brand text-brand" aria-hidden />
                  </span>
                  {ownRating.comment && (
                    <span className="text-muted-foreground">
                      “{ownRating.comment}”
                    </span>
                  )}
                </CardContent>
              </Card>
            ) : (
              <RatingForm dealId={deal.id} />
            ))}

          <DealActions
            deal={{
              id: deal.id,
              state: deal.state,
              unit: deal.unit,
              agreed_qty: deal.agreed_qty,
            }}
            role={role}
          />

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("timelineTitle")}</CardTitle>
            </CardHeader>
            <CardContent>
              <DealTimeline events={events ?? []} />
            </CardContent>
          </Card>

          <DealDocuments dealId={deal.id} documents={signedDocuments} />
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("counterpartyTitle")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              {counterparty ? (
                <>
                  <p className="font-medium">
                    {counterparty.trade_name ?? counterparty.legal_name}
                  </p>
                  <p className="text-muted-foreground">
                    {counterparty.city}, {counterparty.state}
                    {counterparty.is_international
                      ? ` · ${counterparty.country}`
                      : ""}
                  </p>
                  {counterparty.rating_avg !== null && (
                    <p className="flex items-center gap-1">
                      <Star className="size-3.5 fill-brand text-brand" aria-hidden />
                      {counterparty.rating_avg} ({counterparty.rating_count})
                    </p>
                  )}
                  {showContacts ? (
                    <>
                      {counterparty.address && <p>{counterparty.address}</p>}
                      {counterparty.gstin && (
                        <p className="font-mono text-xs">
                          GSTIN: {counterparty.gstin}
                        </p>
                      )}
                      <p className="text-xs text-chart-4">
                        {t("contactsVisible")}
                      </p>
                    </>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      {t("contactsMasked")}
                    </p>
                  )}
                </>
              ) : (
                <p className="text-muted-foreground">—</p>
              )}
            </CardContent>
          </Card>

          <DealChat
            dealId={deal.id}
            ownBusinessId={business.id}
            ownUserId={user?.id ?? ""}
            counterpartyName={
              counterparty?.trade_name ?? counterparty?.legal_name ?? "—"
            }
            initialMessages={messages ?? []}
          />
        </div>
      </div>
    </div>
  );
}
