"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { approveKycAction, rejectKycAction } from "@/app/actions/kyc";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function KycActions({ businessId }: { businessId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState("");

  function approve() {
    startTransition(async () => {
      const result = await approveKycAction(businessId);
      if (result?.error) {
        toast.error(result.error);
        return;
      }
      toast.success("KYC approved");
      router.push("/admin/kyc");
    });
  }

  function reject() {
    startTransition(async () => {
      const result = await rejectKycAction({ businessId, reason });
      if (result?.error) {
        toast.error(result.error);
        return;
      }
      toast.success("KYC rejected");
      setRejectOpen(false);
      router.push("/admin/kyc");
    });
  }

  return (
    <div className="flex gap-3">
      <Button onClick={approve} disabled={isPending}>
        Approve KYC
      </Button>
      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogTrigger asChild>
          <Button variant="destructive" disabled={isPending}>
            Reject…
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject KYC</DialogTitle>
            <DialogDescription>
              The reason is sent to the applicant so they can fix and reapply.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="reject-reason">Reason</Label>
            <Textarea
              id="reject-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. GST certificate image is unreadable"
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={reject}
              disabled={isPending || reason.trim().length < 3}
            >
              Reject KYC
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
