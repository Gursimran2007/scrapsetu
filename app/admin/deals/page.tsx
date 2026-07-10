import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { dealRef } from "@/lib/deal-ref";
import { formatInrCompact, formatRelative } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { DealState } from "@/lib/database.types";

const PIPELINE: { state: DealState; label: string }[] = [
  { state: "created", label: "Created" },
  { state: "advance_pending", label: "Advance pending" },
  { state: "advance_paid", label: "Advance paid" },
  { state: "pickup_scheduled", label: "Pickup scheduled" },
  { state: "in_transit", label: "In transit" },
  { state: "delivered", label: "Delivered" },
  { state: "weighed", label: "Weighed" },
  { state: "qc_pending", label: "QC pending" },
  { state: "disputed", label: "Disputed" },
  { state: "renegotiated", label: "Renegotiated" },
  { state: "admin_resolved", label: "Resolved" },
  { state: "settlement_pending", label: "Settlement" },
  { state: "settled", label: "Settled" },
];

const STUCK_MS = 48 * 3600 * 1000;

function isStuck(updatedAt: string): boolean {
  return Date.now() - new Date(updatedAt).getTime() > STUCK_MS;
}

export default async function AdminDealsPage() {
  await requireAdmin();
  const admin = createAdminClient();

  const { data: deals } = await admin
    .from("deals")
    .select(
      "id, state, agreed_qty, unit, amounts, updated_at, material_grades(name), buyer:businesses!buyer_business_id(trade_name, legal_name), seller:businesses!seller_business_id(trade_name, legal_name)"
    )
    .not("state", "in", "(closed,cancelled,cancelled_refund)")
    .order("updated_at", { ascending: true });

  const stuckCount = deals?.filter((d) => isStuck(d.updated_at)).length ?? 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Deal pipeline</h1>
        {stuckCount > 0 && (
          <Badge variant="destructive">
            {stuckCount} deal{stuckCount > 1 ? "s" : ""} stuck &gt;48h
          </Badge>
        )}
      </div>

      <div className="flex gap-3 overflow-x-auto pb-4">
        {PIPELINE.map(({ state, label }) => {
          const column = deals?.filter((d) => d.state === state) ?? [];
          return (
            <div key={state} className="w-64 shrink-0">
              <p className="mb-2 flex items-center justify-between text-sm font-semibold">
                {label}
                <span className="text-muted-foreground">{column.length}</span>
              </p>
              <div className="space-y-2">
                {column.map((deal) => {
                  const stuck = isStuck(deal.updated_at);
                  return (
                    <Link
                      key={deal.id}
                      href={`/admin/deals/${deal.id}`}
                      className="block"
                    >
                      <Card
                        className={cn(
                          "py-0 transition-shadow hover:shadow-md",
                          stuck && "border-destructive"
                        )}
                      >
                        <CardContent className="space-y-1 p-3 text-sm">
                          <p className="font-medium">
                            {dealRef(deal.id)} · {deal.material_grades?.name}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {deal.buyer?.trade_name ?? deal.buyer?.legal_name} ←{" "}
                            {deal.seller?.trade_name ?? deal.seller?.legal_name}
                          </p>
                          <p className="flex justify-between text-xs">
                            <span className="font-semibold">
                              {formatInrCompact(
                                deal.amounts.revised_gross ?? deal.amounts.gross
                              )}
                            </span>
                            <span
                              className={cn(
                                "text-muted-foreground",
                                stuck && "font-medium text-destructive"
                              )}
                            >
                              {formatRelative(deal.updated_at)}
                            </span>
                          </p>
                        </CardContent>
                      </Card>
                    </Link>
                  );
                })}
                {!column.length && (
                  <p className="rounded-md border border-dashed p-3 text-center text-xs text-muted-foreground">
                    Empty
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
