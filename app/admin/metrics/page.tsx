import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatInr, formatInrCompact } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { DealState } from "@/lib/database.types";

function weekKey(iso: string): string {
  const date = new Date(iso);
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() - day + 1); // Monday of that week
  return date.toISOString().slice(0, 10);
}

export default async function AdminMetricsPage() {
  await requireAdmin();
  const admin = createAdminClient();

  const [{ data: deals }, { data: businesses }] = await Promise.all([
    admin.from("deals").select("state, amounts, commission_rate, created_at"),
    admin.from("businesses").select("created_at"),
  ]);

  const settledStates: DealState[] = ["settled", "closed"];
  const settled = (deals ?? []).filter((d) => settledStates.includes(d.state));
  const gmv = settled.reduce(
    (sum, d) => sum + (d.amounts.revised_gross ?? d.amounts.gross),
    0
  );
  const commission = settled.reduce((sum, d) => sum + d.amounts.commission, 0);

  const byState = new Map<string, { count: number; value: number }>();
  for (const deal of deals ?? []) {
    const entry = byState.get(deal.state) ?? { count: 0, value: 0 };
    entry.count += 1;
    entry.value += deal.amounts.revised_gross ?? deal.amounts.gross;
    byState.set(deal.state, entry);
  }

  const signupsByWeek = new Map<string, number>();
  for (const business of businesses ?? []) {
    const key = weekKey(business.created_at);
    signupsByWeek.set(key, (signupsByWeek.get(key) ?? 0) + 1);
  }
  const weeks = [...signupsByWeek.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .slice(0, 8);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Metrics</h1>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-2xl font-bold">{formatInrCompact(gmv)}</p>
            <p className="text-sm text-muted-foreground">GMV settled</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-2xl font-bold">{formatInrCompact(commission)}</p>
            <p className="text-sm text-muted-foreground">Commission earned</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-2xl font-bold">{settled.length}</p>
            <p className="text-sm text-muted-foreground">Deals settled</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-2xl font-bold">{businesses?.length ?? 0}</p>
            <p className="text-sm text-muted-foreground">Businesses</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Deals by state</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>State</TableHead>
                  <TableHead className="text-right">Deals</TableHead>
                  <TableHead className="text-right">Value</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[...byState.entries()].map(([state, entry]) => (
                  <TableRow key={state}>
                    <TableCell>{state}</TableCell>
                    <TableCell className="text-right">{entry.count}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatInr(entry.value)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Signups per week</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Week starting</TableHead>
                  <TableHead className="text-right">New businesses</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {weeks.map(([week, count]) => (
                  <TableRow key={week}>
                    <TableCell>{week}</TableCell>
                    <TableCell className="text-right">{count}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
