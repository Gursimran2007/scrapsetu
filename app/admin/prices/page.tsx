import { requireAdmin } from "@/lib/auth";
import { getTaxonomy } from "@/lib/taxonomy";
import { getPricesForDate, getLatestPrices, todayIst } from "@/lib/prices";
import { PriceEditor } from "@/components/admin/price-editor";

export default async function AdminPricesPage() {
  await requireAdmin();
  const today = todayIst();
  const [taxonomy, todayCells, latestCells] = await Promise.all([
    getTaxonomy(),
    getPricesForDate(today),
    getLatestPrices(),
  ]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Price index editor</h1>
        <p className="text-muted-foreground">
          Enter today&apos;s ranges ({today}, IST). Empty cells are skipped;
          existing values for today are overwritten. Cells prefill from the
          most recent published day.
        </p>
      </div>
      <PriceEditor
        taxonomy={taxonomy}
        today={today}
        todayCells={todayCells}
        latestCells={latestCells}
      />
    </div>
  );
}
