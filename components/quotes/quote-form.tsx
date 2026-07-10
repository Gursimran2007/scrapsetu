"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { createQuoteAction } from "@/app/actions/quotes";
import { quoteSchema } from "@/lib/schemas/quote";
import { ADVANCE_PCT_OPTIONS, QUOTE_VALIDITY_HOURS_DEFAULT } from "@/lib/constants";
import { formatInr } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import type { MaterialUnit } from "@/lib/database.types";

interface QuoteFormProps {
  listingId?: string;
  rfqId?: string;
  unit: MaterialUnit;
  defaultPrice?: number;
  defaultQty: number;
  defaultAdvancePct: number;
}

export function QuoteForm({
  listingId,
  rfqId,
  unit,
  defaultPrice,
  defaultQty,
  defaultAdvancePct,
}: QuoteFormProps) {
  const t = useTranslations("quotes");
  const [isPending, startTransition] = useTransition();

  const [price, setPrice] = useState(defaultPrice ? String(defaultPrice) : "");
  const [quantity, setQuantity] = useState(String(defaultQty));
  const [advancePct, setAdvancePct] = useState(String(defaultAdvancePct));
  const [validityHours, setValidityHours] = useState(
    String(QUOTE_VALIDITY_HOURS_DEFAULT)
  );
  const [deliveryTerms, setDeliveryTerms] = useState("");
  const [loadingTerms, setLoadingTerms] = useState("");

  const totalPreview =
    Number(price) > 0 && Number(quantity) > 0
      ? formatInr(Number(price) * Number(quantity))
      : null;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = quoteSchema.safeParse({
      listing_id: listingId,
      rfq_id: rfqId,
      price_per_unit: price,
      quantity,
      validity_hours: validityHours,
      advance_pct: advancePct,
      delivery_terms: deliveryTerms,
      loading_terms: loadingTerms,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    startTransition(async () => {
      const result = await createQuoteAction(parsed.data);
      if (result?.error) toast.error(result.error);
    });
  }

  return (
    <form onSubmit={submit}>
      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="q-price">
                {t("pricePerUnit")} (₹/{unit})
              </Label>
              <Input
                id="q-price"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                inputMode="decimal"
                required
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="q-qty">
                {t("quantity")} ({unit})
              </Label>
              <Input
                id="q-qty"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                inputMode="decimal"
                required
              />
            </div>
          </div>

          {totalPreview && (
            <p className="rounded-md bg-secondary px-3 py-2 text-sm">
              {t("totalPreview")}: <span className="font-semibold">{totalPreview}</span>
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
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
            <div className="space-y-2">
              <Label>{t("validity")}</Label>
              <Select value={validityHours} onValueChange={setValidityHours}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="24">24 {t("hours")}</SelectItem>
                  <SelectItem value="48">48 {t("hours")}</SelectItem>
                  <SelectItem value="72">72 {t("hours")}</SelectItem>
                  <SelectItem value="168">7 {t("days")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="q-delivery">{t("deliveryTerms")}</Label>
              <Textarea
                id="q-delivery"
                value={deliveryTerms}
                onChange={(e) => setDeliveryTerms(e.target.value)}
                rows={2}
                placeholder={t("deliveryTermsHint")}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="q-loading">{t("loadingTerms")}</Label>
              <Textarea
                id="q-loading"
                value={loadingTerms}
                onChange={(e) => setLoadingTerms(e.target.value)}
                rows={2}
                placeholder={t("loadingTermsHint")}
              />
            </div>
          </div>

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? t("sending") : t("sendQuote")}
          </Button>
        </CardContent>
      </Card>
    </form>
  );
}
