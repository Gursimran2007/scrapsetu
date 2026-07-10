import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { dealRef } from "@/lib/deal-ref";
import { availableTransitions } from "@/lib/deal-machine";
import {
  formatDateTimeIst,
  formatInr,
  formatPricePerUnit,
  formatQty,
} from "@/lib/format";
import { AdminDealControls } from "@/components/admin/admin-deal-controls";
import { DealStateBadge } from "@/components/deals/deal-state-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default async function AdminDealDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const admin = createAdminClient();

  const { data: deal } = await admin
    .from("deals")
    .select(
      "*, material_grades(name), buyer:businesses!buyer_business_id(legal_name, trade_name, city, state), seller:businesses!seller_business_id(legal_name, trade_name, city, state)"
    )
    .eq("id", id)
    .maybeSingle();
  if (!deal) notFound();

  const [{ data: events }, { data: payments }, { data: dispute }] =
    await Promise.all([
      admin
        .from("deal_events")
        .select("*")
        .eq("deal_id", id)
        .order("created_at", { ascending: false }),
      admin
        .from("payments")
        .select("*")
        .eq("deal_id", id)
        .order("recorded_at", { ascending: false }),
      admin
        .from("disputes")
        .select("*")
        .eq("deal_id", id)
        .eq("status", "open")
        .maybeSingle(),
    ]);

  const gross = deal.amounts.revised_gross ?? deal.amounts.gross;
  const adminMoves = availableTransitions(deal.state, "admin").map((t) => t.to);

  return (
    <div className="max-w-4xl space-y-4">
      <nav className="text-sm text-muted-foreground">
        <Link href="/admin/deals" className="hover:underline">
          Deal pipeline
        </Link>
        {" / "}
        {dealRef(deal.id)}
      </nav>

      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-semibold">
          {dealRef(deal.id)} · {deal.material_grades?.name}
        </h1>
        <DealStateBadge state={deal.state} />
      </div>

      <div className="grid gap-2 text-sm sm:grid-cols-2">
        <p>
          <span className="text-muted-foreground">Buyer: </span>
          {deal.buyer?.trade_name ?? deal.buyer?.legal_name} (
          {deal.buyer?.city}, {deal.buyer?.state})
        </p>
        <p>
          <span className="text-muted-foreground">Seller: </span>
          {deal.seller?.trade_name ?? deal.seller?.legal_name} (
          {deal.seller?.city}, {deal.seller?.state})
        </p>
      </div>

      {dispute && (
        <Alert variant="destructive">
          <AlertTitle>Open dispute</AlertTitle>
          <AlertDescription>{dispute.reason}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Financials</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
          <div>
            <p className="text-muted-foreground">Agreed</p>
            <p className="font-semibold">
              {formatQty(deal.agreed_qty, deal.unit)} @{" "}
              {formatPricePerUnit(deal.agreed_price, deal.unit)}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">Actual weight</p>
            <p className="font-semibold">
              {deal.actual_weight
                ? formatQty(deal.actual_weight, deal.unit)
                : "—"}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">
              Gross{deal.amounts.revised_gross !== undefined ? " (revised)" : ""}
            </p>
            <p className="font-semibold">{formatInr(gross)}</p>
          </div>
          <div>
            <p className="text-muted-foreground">
              Advance due ({deal.payment_terms.advance_pct}%)
            </p>
            <p className="font-semibold">{formatInr(deal.amounts.advance_due)}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Advance received</p>
            <p className="font-semibold">
              {formatInr(deal.amounts.advance_received)}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">Balance due</p>
            <p className="font-semibold">{formatInr(deal.amounts.balance_due)}</p>
          </div>
          <div>
            <p className="text-muted-foreground">
              Commission ({(deal.commission_rate * 100).toFixed(1)}%)
            </p>
            <p className="font-semibold">{formatInr(deal.amounts.commission)}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Net to seller</p>
            <p className="font-semibold text-brand">
              {formatInr(deal.amounts.net_to_seller)}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">Escrow ref</p>
            <p className="font-mono text-xs font-semibold">
              {deal.virtual_account_ref ?? "—"}
            </p>
          </div>
        </CardContent>
      </Card>

      <AdminDealControls
        dealId={deal.id}
        state={deal.state}
        unit={deal.unit}
        advanceDue={deal.amounts.advance_due}
        commissionRate={deal.commission_rate}
        adminMoves={adminMoves}
        hasOpenDispute={Boolean(dispute)}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Payments</CardTitle>
        </CardHeader>
        <CardContent>
          {!payments?.length ? (
            <p className="text-sm text-muted-foreground">
              No payments recorded yet.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Direction</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>Recorded</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map((payment) => (
                  <TableRow key={payment.id}>
                    <TableCell>{payment.direction}</TableCell>
                    <TableCell className="font-medium">
                      {formatInr(payment.amount)}
                    </TableCell>
                    <TableCell>{payment.method ?? "—"}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {payment.reference ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDateTimeIst(payment.recorded_at)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Audit trail</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {(events ?? []).map((event) => (
            <div key={event.id} className="rounded-md border px-3 py-2 text-sm">
              <p className="font-medium">
                {event.from_state ? `${event.from_state} → ` : ""}
                {event.to_state}
                <span className="ml-2 text-xs font-normal text-muted-foreground">
                  {event.actor_role} · {formatDateTimeIst(event.created_at)}
                </span>
              </p>
              {event.note && (
                <p className="text-muted-foreground">{event.note}</p>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
