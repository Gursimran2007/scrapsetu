"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Link2 } from "lucide-react";
import { manualMatchAction } from "@/app/actions/match";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface MatchItem {
  id: string;
  gradeId: string;
  label: string;
}

export function ManualMatchTool({
  rfqs,
  listings,
}: {
  rfqs: MatchItem[];
  listings: MatchItem[];
}) {
  const [isPending, startTransition] = useTransition();
  const [rfqId, setRfqId] = useState<string | null>(null);
  const [listingId, setListingId] = useState<string | null>(null);

  const selectedRfq = useMemo(
    () => rfqs.find((r) => r.id === rfqId) ?? null,
    [rfqs, rfqId]
  );

  function match() {
    if (!rfqId || !listingId) return;
    startTransition(async () => {
      const result = await manualMatchAction({ rfq_id: rfqId, listing_id: listingId });
      if (result?.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Match invitations sent to both parties.");
      setRfqId(null);
      setListingId(null);
    });
  }

  function renderColumn(
    title: string,
    items: MatchItem[],
    selected: string | null,
    onSelect: (id: string) => void,
    highlightGrade?: string
  ) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{title}</CardTitle>
        </CardHeader>
        <CardContent className="max-h-96 space-y-1.5 overflow-y-auto">
          {!items.length && (
            <p className="text-sm text-muted-foreground">Nothing active.</p>
          )}
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className={cn(
                "w-full rounded-md border px-3 py-2 text-left text-sm transition-colors",
                selected === item.id
                  ? "border-brand bg-brand/10"
                  : "hover:bg-secondary",
                highlightGrade &&
                  item.gradeId === highlightGrade &&
                  selected !== item.id &&
                  "border-chart-4"
              )}
            >
              {item.label}
            </button>
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        {renderColumn("Open RFQs (demand)", rfqs, rfqId, setRfqId)}
        {renderColumn(
          "Live listings (supply)",
          listings,
          listingId,
          setListingId,
          selectedRfq?.gradeId
        )}
      </div>
      <Button
        onClick={match}
        disabled={!rfqId || !listingId || isPending}
        className="bg-brand text-brand-foreground hover:bg-brand/90"
      >
        <Link2 className="size-4" aria-hidden />
        {isPending ? "Sending invitations…" : "Send match invitations"}
      </Button>
    </div>
  );
}
