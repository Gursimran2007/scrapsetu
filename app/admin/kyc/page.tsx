import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatRelative } from "@/lib/format";
import { KycStatusBadge } from "@/components/kyc-status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { KycStatus } from "@/lib/database.types";

const FILTERS: { value: KycStatus | "all"; label: string }[] = [
  { value: "pending_review", label: "Pending" },
  { value: "verified", label: "Verified" },
  { value: "rejected", label: "Rejected" },
  { value: "all", label: "All" },
];

export default async function KycQueuePage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireAdmin();
  const { status: rawStatus } = await searchParams;
  const status: KycStatus | "all" =
    FILTERS.some((f) => f.value === rawStatus) && rawStatus
      ? (rawStatus as KycStatus | "all")
      : "pending_review";

  const admin = createAdminClient();
  let query = admin
    .from("businesses")
    .select("id, legal_name, trade_name, type, gstin, is_international, country, city, state, kyc_status, created_at")
    .order("created_at", { ascending: true });
  if (status !== "all") query = query.eq("kyc_status", status);
  const { data: businesses } = await query;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">KYC queue</h1>
        <div className="flex gap-1">
          {FILTERS.map((f) => (
            <Button
              key={f.value}
              asChild
              size="sm"
              variant={f.value === status ? "default" : "outline"}
            >
              <Link href={`/admin/kyc?status=${f.value}`}>{f.label}</Link>
            </Button>
          ))}
        </div>
      </div>

      {!businesses?.length ? (
        <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
          No businesses in this state.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Business</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>GSTIN / Country</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Applied</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {businesses.map((b) => (
              <TableRow key={b.id}>
                <TableCell className="font-medium">
                  {b.legal_name}
                  {b.trade_name && (
                    <span className="block text-xs text-muted-foreground">
                      {b.trade_name}
                    </span>
                  )}
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{b.type}</Badge>
                </TableCell>
                <TableCell className="font-mono text-xs">
                  {b.is_international ? b.country : b.gstin}
                </TableCell>
                <TableCell>
                  {b.city}, {b.state}
                </TableCell>
                <TableCell>
                  <KycStatusBadge status={b.kyc_status} />
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {formatRelative(b.created_at)}
                </TableCell>
                <TableCell>
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/admin/kyc/${b.id}`}>Review</Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
