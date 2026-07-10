import { useTranslations } from "next-intl";
import { formatDateTimeIst } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Tables } from "@/lib/database.types";

const DOT_STYLE: Record<string, string> = {
  disputed: "bg-destructive",
  cancelled: "bg-muted-foreground",
  cancelled_refund: "bg-muted-foreground",
  settled: "bg-chart-4",
  closed: "bg-chart-4",
};

export function DealTimeline({ events }: { events: Tables<"deal_events">[] }) {
  const t = useTranslations("deals");
  const tStates = useTranslations("deals.states");

  if (!events.length) {
    return <p className="text-sm text-muted-foreground">{t("noEvents")}</p>;
  }

  return (
    <ol className="relative space-y-4 border-l pl-4">
      {events.map((event) => (
        <li key={event.id} className="relative">
          <span
            className={cn(
              "absolute -left-[21.5px] top-1.5 size-2.5 rounded-full",
              DOT_STYLE[event.to_state] ?? "bg-brand"
            )}
            aria-hidden
          />
          <p className="text-sm font-medium">
            {tStates(event.to_state)}
            <span className="ml-2 text-xs font-normal text-muted-foreground">
              {t(`actors.${event.actor_role}`)} ·{" "}
              {formatDateTimeIst(event.created_at)}
            </span>
          </p>
          {event.note && (
            <p className="text-sm text-muted-foreground">{event.note}</p>
          )}
        </li>
      ))}
    </ol>
  );
}
