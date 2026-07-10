"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  cancelDealAction,
  markTransitOrDeliveredAction,
  passQcAction,
  raiseDisputeAction,
  recordWeightAction,
  schedulePickupAction,
} from "@/app/actions/deals";
import { uploadDealImage } from "@/components/deals/deal-doc-upload";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { DealState, MaterialUnit } from "@/lib/database.types";

interface DealActionsProps {
  deal: {
    id: string;
    state: DealState;
    unit: MaterialUnit;
    agreed_qty: number;
  };
  role: "buyer" | "seller";
}

type DialogKind = "pickup" | "weigh" | "qc" | "dispute" | null;

export function DealActions({ deal, role }: DealActionsProps) {
  const t = useTranslations("deals");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [dialog, setDialog] = useState<DialogKind>(null);

  const [pickupDate, setPickupDate] = useState("");
  const [pickupNote, setPickupNote] = useState("");
  const [actualWeight, setActualWeight] = useState(String(deal.agreed_qty));
  const [slipFile, setSlipFile] = useState<File | null>(null);
  const [gradeMatches, setGradeMatches] = useState(true);
  const [moisturePct, setMoisturePct] = useState("0");
  const [qcNotes, setQcNotes] = useState("");
  const [qcFiles, setQcFiles] = useState<FileList | null>(null);
  const [disputeReason, setDisputeReason] = useState("");
  const [evidenceFiles, setEvidenceFiles] = useState<FileList | null>(null);

  function afterAction(result: { error?: string } | undefined, success: string) {
    if (result?.error) {
      toast.error(result.error);
      return;
    }
    toast.success(success);
    setDialog(null);
    router.refresh();
  }

  function schedulePickup() {
    startTransition(async () => {
      afterAction(
        await schedulePickupAction({
          deal_id: deal.id,
          pickup_date: pickupDate,
          note: pickupNote,
        }),
        t("pickupScheduledToast")
      );
    });
  }

  function markSimple(to: "in_transit" | "delivered") {
    startTransition(async () => {
      afterAction(
        await markTransitOrDeliveredAction({ deal_id: deal.id, to }),
        t("stateUpdatedToast")
      );
    });
  }

  function recordWeight() {
    if (!slipFile) {
      toast.error(t("slipRequired"));
      return;
    }
    startTransition(async () => {
      try {
        const path = await uploadDealImage(deal.id, "weighbridge_slip", slipFile);
        afterAction(
          await recordWeightAction({
            deal_id: deal.id,
            actual_weight: actualWeight,
            slip_path: path,
          }),
          t("weightRecordedToast")
        );
      } catch (error) {
        toast.error(error instanceof Error ? error.message : String(error));
      }
    });
  }

  function passQc() {
    const files = Array.from(qcFiles ?? []);
    if (files.length < 2) {
      toast.error(t("qcPhotosRequired"));
      return;
    }
    startTransition(async () => {
      try {
        const paths: string[] = [];
        for (const file of files) {
          paths.push(await uploadDealImage(deal.id, "qc_photo", file));
        }
        afterAction(
          await passQcAction({
            deal_id: deal.id,
            grade_matches: gradeMatches,
            moisture_pct: moisturePct,
            photo_paths: paths,
            notes: qcNotes,
          }),
          t("qcPassedToast")
        );
      } catch (error) {
        toast.error(error instanceof Error ? error.message : String(error));
      }
    });
  }

  function raiseDispute() {
    startTransition(async () => {
      try {
        const paths: string[] = [];
        for (const file of Array.from(evidenceFiles ?? [])) {
          paths.push(await uploadDealImage(deal.id, "other", file));
        }
        afterAction(
          await raiseDisputeAction({
            deal_id: deal.id,
            reason: disputeReason,
            evidence_paths: paths,
          }),
          t("disputeRaisedToast")
        );
      } catch (error) {
        toast.error(error instanceof Error ? error.message : String(error));
      }
    });
  }

  function cancelDeal() {
    startTransition(async () => {
      afterAction(
        await cancelDealAction({ deal_id: deal.id }),
        t("cancelledToast")
      );
    });
  }

  const actions: { key: string; label: string; onClick: () => void; variant?: "default" | "outline" | "destructive" }[] = [];

  if (role === "seller" && deal.state === "advance_paid") {
    actions.push({ key: "pickup", label: t("actionSchedulePickup"), onClick: () => setDialog("pickup") });
  }
  if (role === "seller" && deal.state === "pickup_scheduled") {
    actions.push({ key: "transit", label: t("actionInTransit"), onClick: () => markSimple("in_transit") });
  }
  if (role === "buyer" && deal.state === "in_transit") {
    actions.push({ key: "delivered", label: t("actionDelivered"), onClick: () => markSimple("delivered") });
  }
  if (role === "buyer" && deal.state === "delivered") {
    actions.push({ key: "weigh", label: t("actionRecordWeight"), onClick: () => setDialog("weigh") });
  }
  if (role === "buyer" && deal.state === "qc_pending") {
    actions.push({ key: "qc", label: t("actionPassQc"), onClick: () => setDialog("qc") });
    actions.push({ key: "dispute", label: t("actionDispute"), onClick: () => setDialog("dispute"), variant: "destructive" });
  }
  if (deal.state === "created" || deal.state === "advance_pending") {
    actions.push({ key: "cancel", label: t("actionCancel"), onClick: cancelDeal, variant: "outline" });
  }

  if (!actions.length) return null;

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("actionsTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          {actions.map((action) => (
            <Button
              key={action.key}
              onClick={action.onClick}
              disabled={isPending}
              variant={action.variant ?? "default"}
              className={
                action.variant ? undefined : "bg-brand text-brand-foreground hover:bg-brand/90"
              }
            >
              {action.label}
            </Button>
          ))}
        </CardContent>
      </Card>

      {/* Pickup dialog */}
      <Dialog open={dialog === "pickup"} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("pickupTitle")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="pickup-date">{t("pickupDate")}</Label>
              <Input
                id="pickup-date"
                type="date"
                value={pickupDate}
                onChange={(e) => setPickupDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pickup-note">{t("noteOptional")}</Label>
              <Input
                id="pickup-note"
                value={pickupNote}
                onChange={(e) => setPickupNote(e.target.value)}
                placeholder={t("pickupNoteHint")}
              />
            </div>
          </div>
          <DialogFooter>
            <Button onClick={schedulePickup} disabled={isPending || !pickupDate}>
              {t("actionSchedulePickup")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Weighbridge dialog */}
      <Dialog open={dialog === "weigh"} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("weighTitle")}</DialogTitle>
            <DialogDescription>{t("weighSubtitle")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="weight">
                {t("actualWeight")} ({deal.unit})
              </Label>
              <Input
                id="weight"
                value={actualWeight}
                onChange={(e) => setActualWeight(e.target.value)}
                inputMode="decimal"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="slip">{t("weighSlip")}</Label>
              <Input
                id="slip"
                type="file"
                accept="image/*"
                onChange={(e) => setSlipFile(e.target.files?.[0] ?? null)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button onClick={recordWeight} disabled={isPending}>
              {isPending ? t("uploading") : t("actionRecordWeight")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* QC dialog */}
      <Dialog open={dialog === "qc"} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("qcTitle")}</DialogTitle>
            <DialogDescription>{t("qcSubtitle")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-sm font-medium">
              <Checkbox
                checked={gradeMatches}
                onCheckedChange={(c) => setGradeMatches(c === true)}
              />
              {t("qcGradeMatches")}
            </label>
            <div className="space-y-1.5">
              <Label htmlFor="moisture">{t("qcMoisture")}</Label>
              <Input
                id="moisture"
                value={moisturePct}
                onChange={(e) => setMoisturePct(e.target.value)}
                inputMode="decimal"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="qc-photos">{t("qcPhotos")}</Label>
              <Input
                id="qc-photos"
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => setQcFiles(e.target.files)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="qc-notes">{t("noteOptional")}</Label>
              <Textarea
                id="qc-notes"
                value={qcNotes}
                onChange={(e) => setQcNotes(e.target.value)}
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button onClick={passQc} disabled={isPending}>
              {isPending ? t("uploading") : t("actionPassQc")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dispute dialog */}
      <Dialog open={dialog === "dispute"} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("disputeTitle")}</DialogTitle>
            <DialogDescription>{t("disputeSubtitle")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="dispute-reason">{t("disputeReason")}</Label>
              <Textarea
                id="dispute-reason"
                value={disputeReason}
                onChange={(e) => setDisputeReason(e.target.value)}
                rows={3}
                placeholder={t("disputeReasonHint")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="evidence">{t("disputeEvidence")}</Label>
              <Input
                id="evidence"
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => setEvidenceFiles(e.target.files)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="destructive"
              onClick={raiseDispute}
              disabled={isPending || disputeReason.trim().length < 10}
            >
              {isPending ? t("uploading") : t("actionDispute")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
