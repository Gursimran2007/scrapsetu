import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { ManualMatchTool } from "@/components/admin/manual-match-tool";

export default async function AdminMatchPage() {
  await requireAdmin();
  const admin = createAdminClient();

  const [{ data: rfqs }, { data: listings }] = await Promise.all([
    admin
      .from("rfqs")
      .select(
        "id, quantity, unit, delivery_city, delivery_state, grade_id, material_grades(name), businesses(trade_name, legal_name)"
      )
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(100),
    admin
      .from("listings")
      .select(
        "id, quantity, unit, city, state, grade_id, material_grades(name), businesses(trade_name, legal_name)"
      )
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Manual match</h1>
        <p className="text-muted-foreground">
          Pair an open RFQ with a live listing — both parties get a deal-room
          invitation (targeted match notification). Grade-compatible pairs are
          highlighted.
        </p>
      </div>
      <ManualMatchTool
        rfqs={(rfqs ?? []).map((r) => ({
          id: r.id,
          gradeId: r.grade_id,
          label: `${r.material_grades?.name} · ${r.quantity} ${r.unit} · ${r.delivery_city}, ${r.delivery_state} · ${r.businesses?.trade_name ?? r.businesses?.legal_name}`,
        }))}
        listings={(listings ?? []).map((l) => ({
          id: l.id,
          gradeId: l.grade_id,
          label: `${l.material_grades?.name} · ${l.quantity} ${l.unit} · ${l.city}, ${l.state} · ${l.businesses?.trade_name ?? l.businesses?.legal_name}`,
        }))}
      />
    </div>
  );
}
