import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatRelative } from "@/lib/format";
import { KycStatusBadge } from "@/components/kyc-status-badge";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default async function AdminBusinessesPage() {
  await requireAdmin();
  const admin = createAdminClient();

  const { data: businesses } = await admin
    .from("businesses")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Businesses</h1>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Business</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Roles</TableHead>
            <TableHead>Location</TableHead>
            <TableHead>KYC</TableHead>
            <TableHead>Rating</TableHead>
            <TableHead>Joined</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {(businesses ?? []).map((b) => (
            <TableRow key={b.id}>
              <TableCell className="font-medium">
                <Link href={`/admin/kyc/${b.id}`} className="hover:underline">
                  {b.trade_name ?? b.legal_name}
                </Link>
                {b.is_international && (
                  <Badge variant="outline" className="ml-2">
                    {b.country}
                  </Badge>
                )}
              </TableCell>
              <TableCell>{b.type}</TableCell>
              <TableCell className="text-muted-foreground">
                {[b.roles.buyer ? "buyer" : null, b.roles.seller ? "seller" : null]
                  .filter(Boolean)
                  .join(" · ")}
              </TableCell>
              <TableCell>
                {b.city}, {b.state}
              </TableCell>
              <TableCell>
                <KycStatusBadge status={b.kyc_status} />
              </TableCell>
              <TableCell>
                {b.rating_avg ? `${b.rating_avg}★ (${b.rating_count})` : "—"}
              </TableCell>
              <TableCell className="text-muted-foreground">
                {formatRelative(b.created_at)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
