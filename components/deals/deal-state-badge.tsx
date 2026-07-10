import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { DealState } from "@/lib/database.types";

const STATE_STYLE: Partial<Record<DealState, string>> = {
  created: "bg-secondary text-secondary-foreground",
  advance_pending: "bg-brand/15 text-brand",
  advance_paid: "bg-brand text-brand-foreground",
  pickup_scheduled: "bg-chart-3/20 text-primary",
  in_transit: "bg-chart-3/20 text-primary",
  delivered: "bg-chart-3/30 text-primary",
  weighed: "bg-chart-3/30 text-primary",
  qc_pending: "bg-brand/15 text-brand",
  qc_passed: "bg-chart-4/30 text-primary",
  disputed: "bg-destructive text-white",
  renegotiated: "bg-brand/15 text-brand",
  admin_resolved: "bg-chart-4/30 text-primary",
  settlement_pending: "bg-brand/15 text-brand",
  settled: "bg-chart-4 text-primary",
  closed: "bg-primary text-primary-foreground",
  cancelled: "bg-muted text-muted-foreground",
  cancelled_refund: "bg-muted text-muted-foreground",
};

export function DealStateBadge({ state }: { state: DealState }) {
  const t = useTranslations("deals.states");
  return (
    <Badge className={cn("border-transparent", STATE_STYLE[state])}>
      {t(state)}
    </Badge>
  );
}
