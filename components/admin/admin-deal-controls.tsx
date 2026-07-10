"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  adminOverrideAction,
  recordAdvanceAction,
  recordSettlementAction,
  resolveDisputeAction,
  setCommissionRateAction,
} from "@/app/actions/admin-deals";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import type { DealState, MaterialUnit } from "@/lib/database.types";

interface AdminDealControlsProps {
  dealId: string;
  state: DealState;
  unit: MaterialUnit;
  advanceDue: number;
  commissionRate: number;
  adminMoves: DealState[];
  hasOpenDispute: boolean;
}

export function AdminDealControls({
  dealId,
  state,
  unit,
  advanceDue,
  commissionRate,
  adminMoves,
  hasOpenDispute,
}: AdminDealControlsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [advanceAmount, setAdvanceAmount] = useState(String(advanceDue));
  const [advanceMethod, setAdvanceMethod] = useState("NEFT");
  const [advanceRef, setAdvanceRef] = useState("");

  const [settleMethod, setSettleMethod] = useState("NEFT");
  const [settleRef, setSettleRef] = useState("");

  const [resolution, setResolution] = useState<"release_full" | "release_partial" | "refund">("release_full");
  const [revisedAmount, setRevisedAmount] = useState("");
  const [resolutionNote, setResolutionNote] = useState("");

  const [overrideTo, setOverrideTo] = useState<DealState | "">("");
  const [overrideNote, setOverrideNote] = useState("");
  const [overrideWeight, setOverrideWeight] = useState("");

  const [rate, setRate] = useState(String(commissionRate * 100));

  function run(action: () => Promise<{ error?: string } | undefined>, success: string) {
    startTransition(async () => {
      const result = await action();
      if (result?.error) {
        toast.error(result.error);
        return;
      }
      toast.success(success);
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Deal desk controls</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {state === "advance_pending" && (
          <div className="space-y-2">
            <p className="text-sm font-semibold">Record buyer advance</p>
            <div className="flex flex-wrap items-end gap-2">
              <div className="space-y-1">
                <Label htmlFor="adv-amount" className="text-xs">Amount (₹)</Label>
                <Input id="adv-amount" value={advanceAmount} onChange={(e) => setAdvanceAmount(e.target.value)} inputMode="decimal" className="w-32" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="adv-method" className="text-xs">Method</Label>
                <Input id="adv-method" value={advanceMethod} onChange={(e) => setAdvanceMethod(e.target.value)} className="w-28" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="adv-ref" className="text-xs">UTR / reference</Label>
                <Input id="adv-ref" value={advanceRef} onChange={(e) => setAdvanceRef(e.target.value)} className="w-40" />
              </div>
              <Button
                disabled={isPending}
                onClick={() =>
                  run(
                    () =>
                      recordAdvanceAction({
                        deal_id: dealId,
                        amount: advanceAmount,
                        method: advanceMethod,
                        reference: advanceRef,
                      }),
                    "Advance recorded — contacts unlocked"
                  )
                }
              >
                Record advance
              </Button>
            </div>
          </div>
        )}

        {state === "settlement_pending" && (
          <div className="space-y-2">
            <p className="text-sm font-semibold">Settle deal (release to seller)</p>
            <div className="flex flex-wrap items-end gap-2">
              <div className="space-y-1">
                <Label htmlFor="set-method" className="text-xs">Method</Label>
                <Input id="set-method" value={settleMethod} onChange={(e) => setSettleMethod(e.target.value)} className="w-28" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="set-ref" className="text-xs">UTR / reference</Label>
                <Input id="set-ref" value={settleRef} onChange={(e) => setSettleRef(e.target.value)} className="w-40" />
              </div>
              <Button
                disabled={isPending}
                className="bg-brand text-brand-foreground hover:bg-brand/90"
                onClick={() =>
                  run(
                    () =>
                      recordSettlementAction({
                        deal_id: dealId,
                        method: settleMethod,
                        reference: settleRef,
                      }),
                    "Deal settled and closed"
                  )
                }
              >
                Settle & close
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Pays out gross minus commission and closes the deal. The settled
              price feeds the price index anonymously.
            </p>
          </div>
        )}

        {hasOpenDispute && state === "disputed" && (
          <div className="space-y-2">
            <p className="text-sm font-semibold">Resolve dispute</p>
            <div className="flex flex-wrap items-end gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Resolution</Label>
                <Select value={resolution} onValueChange={(v) => setResolution(v as typeof resolution)}>
                  <SelectTrigger className="w-44">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="release_full">Release full</SelectItem>
                    <SelectItem value="release_partial">Release partial</SelectItem>
                    <SelectItem value="refund">Refund buyer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {resolution === "release_partial" && (
                <div className="space-y-1">
                  <Label htmlFor="rev-amount" className="text-xs">Revised gross (₹)</Label>
                  <Input id="rev-amount" value={revisedAmount} onChange={(e) => setRevisedAmount(e.target.value)} inputMode="decimal" className="w-36" />
                </div>
              )}
            </div>
            <Textarea
              value={resolutionNote}
              onChange={(e) => setResolutionNote(e.target.value)}
              placeholder="Resolution note (shared with both parties)"
              rows={2}
            />
            <Button
              variant="destructive"
              disabled={isPending || resolutionNote.trim().length < 3}
              onClick={() =>
                run(
                  () =>
                    resolveDisputeAction({
                      deal_id: dealId,
                      resolution,
                      revised_amount:
                        resolution === "release_partial" ? revisedAmount : undefined,
                      note: resolutionNote,
                    }),
                  "Dispute resolved"
                )
              }
            >
              Apply resolution
            </Button>
          </div>
        )}

        <Separator />

        <div className="space-y-2">
          <p className="text-sm font-semibold">State override</p>
          <div className="flex flex-wrap items-end gap-2">
            <div className="space-y-1">
              <Label className="text-xs">Move to</Label>
              <Select value={overrideTo} onValueChange={(v) => setOverrideTo(v as DealState)}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Select state" />
                </SelectTrigger>
                <SelectContent>
                  {adminMoves.map((to) => (
                    <SelectItem key={to} value={to}>
                      {to}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {overrideTo === "weighed" && (
              <div className="space-y-1">
                <Label htmlFor="ov-weight" className="text-xs">
                  Actual weight ({unit})
                </Label>
                <Input id="ov-weight" value={overrideWeight} onChange={(e) => setOverrideWeight(e.target.value)} inputMode="decimal" className="w-28" />
              </div>
            )}
            <div className="min-w-48 flex-1 space-y-1">
              <Label htmlFor="ov-note" className="text-xs">Audit note (required)</Label>
              <Input id="ov-note" value={overrideNote} onChange={(e) => setOverrideNote(e.target.value)} placeholder="Why is the desk overriding?" />
            </div>
            <Button
              variant="outline"
              disabled={isPending || !overrideTo || overrideNote.trim().length < 3}
              onClick={() =>
                run(
                  () =>
                    adminOverrideAction({
                      deal_id: dealId,
                      to: overrideTo,
                      note: overrideNote,
                      actual_weight:
                        overrideTo === "weighed" && overrideWeight
                          ? overrideWeight
                          : undefined,
                    }),
                  "State updated"
                )
              }
            >
              Apply override
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Only transitions the §5 machine allows admins are listed — every
            override lands on the audit trail.
          </p>
        </div>

        <Separator />

        <div className="space-y-2">
          <p className="text-sm font-semibold">Commission</p>
          <div className="flex items-end gap-2">
            <div className="space-y-1">
              <Label htmlFor="comm-rate" className="text-xs">Rate (%)</Label>
              <Input id="comm-rate" value={rate} onChange={(e) => setRate(e.target.value)} inputMode="decimal" className="w-24" />
            </div>
            <Button
              variant="outline"
              disabled={isPending}
              onClick={() =>
                run(
                  () =>
                    setCommissionRateAction({
                      deal_id: dealId,
                      commission_rate: Number(rate) / 100,
                    }),
                  "Commission updated"
                )
              }
            >
              Update rate
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
