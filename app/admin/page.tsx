import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { dealRef } from "@/lib/deal-ref";
import { formatInrCompact, formatRelative } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const STUCK_MS = 48 * 3600 * 1000;

function isStuck(updatedAt: string): boolean {
  return Date.now() - new Date(updatedAt).getTime() > STUCK_MS;
}

export default async function AdminDashboardPage() {
  await requireAdmin();
  const admin = createAdminClient();

  const [{ data: deals }, { count: pendingKyc }, { count: activeListings }, { count: activeRfqs }] =
    await Promise.all([
      admin
        .from("deals")
        .select("id, state, amounts, updated_at, material_grades(name)")
        .not("state", "in", "(closed,cancelled,cancelled_refund)"),
      admin
        .from("businesses")
        .select("id", { count: "exact", head: true })
        .eq("kyc_status", "pending_review"),
      admin
        .from("listings")
        .select("id", { count: "exact", head: true })
        .eq("status", "active"),
      admin
        .from("rfqs")
        .select("id", { count: "exact", head: true })
        .eq("status", "active"),
    ]);

  const stuck = (deals ?? [])
    .filter((d) => isStuck(d.updated_at))
    .sort(
      (a, b) =>
        new Date(a.updated_at).getTime() - new Date(b.updated_at).getTime()
    );
  const pipelineGmv = (deals ?? []).reduce(
    (sum, d) => sum + (d.amounts.revised_gross ?? d.amounts.gross),
    0
  );
  const disputed = (deals ?? []).filter((d) => d.state === "disputed").length;
  const needsMoney = (deals ?? []).filter(
    (d) => d.state === "advance_pending" || d.state === "settlement_pending"
  ).length;

  const stats = [
    { label: "Active deals", value: String(deals?.length ?? 0), href: "/admin/deals" },
    { label: "Pipeline GMV", value: formatInrCompact(pipelineGmv), href: "/admin/deals" },
    { label: "Money actions due", value: String(needsMoney), href: "/admin/deals" },
    { label: "Open disputes", value: String(disputed), href: "/admin/deals" },
    { label: "KYC pending", value: String(pendingKyc ?? 0), href: "/admin/kyc" },
    { label: "Live listings", value: String(activeListings ?? 0), href: "/admin/match" },
    { label: "Open RFQs", value: String(activeRfqs ?? 0), href: "/admin/match" },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Ops dashboard</h1>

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
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="text-base">
            Stuck deals (&gt;48h in one state)
          </CardTitle>
          <Button asChild size="sm" variant="outline">
            <Link href="/admin/deals">Open pipeline</Link>
          </Button>
        </CardHeader>
        <CardContent className="space-y-2">
          {!stuck.length ? (
            <p className="text-sm text-muted-foreground">
              Nothing stuck. The pipeline is moving.
            </p>
          ) : (
            stuck.slice(0, 10).map((deal) => (
              <Link
                key={deal.id}
                href={`/admin/deals/${deal.id}`}
                className="flex items-center justify-between rounded-md border border-destructive/40 px-3 py-2 text-sm hover:bg-secondary"
              >
                <span className="font-medium">
                  {dealRef(deal.id)} · {deal.material_grades?.name}
                </span>
                <span className="flex items-center gap-2">
                  <Badge variant="outline">{deal.state}</Badge>
                  <span className="text-destructive">
                    {formatRelative(deal.updated_at)}
                  </span>
                </span>
              </Link>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
