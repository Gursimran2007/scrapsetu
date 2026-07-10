"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  acceptQuoteAction,
  counterQuoteAction,
  rejectQuoteAction,
  withdrawQuoteAction,
} from "@/app/actions/quotes";
import { counterQuoteSchema } from "@/lib/schemas/quote";
import { ADVANCE_PCT_OPTIONS, QUOTE_VALIDITY_HOURS_DEFAULT } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { MaterialUnit } from "@/lib/database.types";

interface QuoteActionsProps {
  quoteId: string;
  isReceiver: boolean;
  unit: MaterialUnit;
  currentPrice: number;
  currentQty: number;
  currentAdvancePct: number;
}

export function QuoteActions({
  quoteId,
  isReceiver,
  unit,
  currentPrice,
  currentQty,
  currentAdvancePct,
}: QuoteActionsProps) {
  const t = useTranslations("quotes");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [counterOpen, setCounterOpen] = useState(false);
  const [price, setPrice] = useState(String(currentPrice));
  const [quantity, setQuantity] = useState(String(currentQty));
  const [advancePct, setAdvancePct] = useState(String(currentAdvancePct));

  function accept() {
    startTransition(async () => {
      const result = await acceptQuoteAction({ quote_id: quoteId });
      if (result?.error) toast.error(result.error);
    });
  }

  function reject() {
    startTransition(async () => {
      const result = await rejectQuoteAction({ quote_id: quoteId });
      if (result?.error) {
        toast.error(result.error);
        return;
      }
      toast.success(t("rejected"));
      router.refresh();
    });
  }

  function withdraw() {
    startTransition(async () => {
      const result = await withdrawQuoteAction({ quote_id: quoteId });
      if (result?.error) {
        toast.error(result.error);
        return;
      }
      toast.success(t("withdrawn"));
      router.refresh();
    });
  }

  function counter() {
    const parsed = counterQuoteSchema.safeParse({
      quote_id: quoteId,
      price_per_unit: price,
      quantity,
      advance_pct: advancePct,
      validity_hours: QUOTE_VALIDITY_HOURS_DEFAULT,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    startTransition(async () => {
      const result = await counterQuoteAction(parsed.data);
      if (result?.error) toast.error(result.error);
    });
  }

  if (!isReceiver) {
    return (
      <Button variant="outline" onClick={withdraw} disabled={isPending}>
        {t("withdraw")}
      </Button>
    );
  }

  return (
    <div className="flex flex-wrap gap-3">
      <Button
        onClick={accept}
        disabled={isPending}
        className="bg-brand text-brand-foreground hover:bg-brand/90"
      >
        {t("accept")}
      </Button>

      <Dialog open={counterOpen} onOpenChange={setCounterOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" disabled={isPending}>
            {t("counter")}
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("counterTitle")}</DialogTitle>
            <DialogDescription>{t("counterSubtitle")}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="c-price">₹/{unit}</Label>
              <Input
                id="c-price"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                inputMode="decimal"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="c-qty">
                {t("quantity")} ({unit})
              </Label>
              <Input
                id="c-qty"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                inputMode="decimal"
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("advance")}</Label>
              <Select value={advancePct} onValueChange={setAdvancePct}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ADVANCE_PCT_OPTIONS.map((pct) => (
                    <SelectItem key={pct} value={String(pct)}>
                      {pct === 0 ? t("againstDelivery") : `${pct}%`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCounterOpen(false)}>
              {t("cancel")}
            </Button>
            <Button onClick={counter} disabled={isPending}>
              {t("sendCounter")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Button variant="ghost" onClick={reject} disabled={isPending}>
        {t("reject")}
      </Button>
    </div>
  );
}
