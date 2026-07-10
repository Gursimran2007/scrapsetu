"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { createRfqAction, updateRfqAction } from "@/app/actions/rfqs";
import { rfqSchema } from "@/lib/schemas/rfq";
import { ADVANCE_PCT_OPTIONS, INDIAN_STATES } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { CategoryWithGrades } from "@/lib/taxonomy";
import type { Tables } from "@/lib/database.types";

interface RfqFormProps {
  defaultCity: string;
  defaultState: string;
  taxonomy: CategoryWithGrades[];
  rfq?: Tables<"rfqs">;
}

export function RfqForm({ defaultCity, defaultState, taxonomy, rfq }: RfqFormProps) {
  const t = useTranslations("rfqs");
  const [isPending, startTransition] = useTransition();

  const [gradeId, setGradeId] = useState(rfq?.grade_id ?? "");
  const [quantity, setQuantity] = useState(rfq ? String(rfq.quantity) : "");
  const [targetPrice, setTargetPrice] = useState(
    rfq?.target_price ? String(rfq.target_price) : ""
  );
  const [city, setCity] = useState(rfq?.delivery_city ?? defaultCity);
  const [state, setState] = useState(rfq?.delivery_state ?? defaultState);
  const [neededBy, setNeededBy] = useState(rfq?.needed_by ?? "");
  const [frequency, setFrequency] = useState<"one_time" | "weekly" | "monthly">(
    rfq?.frequency ?? "one_time"
  );
  const [qualityNotes, setQualityNotes] = useState(rfq?.quality_notes ?? "");
  const [advancePct, setAdvancePct] = useState(
    String(rfq?.payment_terms.advance_pct ?? 30)
  );

  const selectedGrade = taxonomy
    .flatMap((c) => c.grades)
    .find((g) => g.id === gradeId);
  const unit = selectedGrade?.unit ?? "MT";

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const input = {
      grade_id: gradeId,
      quantity,
      unit,
      target_price: targetPrice === "" ? undefined : targetPrice,
      delivery_city: city,
      delivery_state: state,
      needed_by: neededBy,
      frequency,
      quality_notes: qualityNotes,
      advance_pct: advancePct,
    };
    const parsed = rfqSchema.safeParse(input);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    startTransition(async () => {
      const result = rfq
        ? await updateRfqAction({ id: rfq.id, data: parsed.data })
        : await createRfqAction(parsed.data);
      if (result?.error) toast.error(result.error);
    });
  }

  return (
    <form onSubmit={submit}>
      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="space-y-2">
            <Label>{t("grade")}</Label>
            <Select value={gradeId} onValueChange={setGradeId}>
              <SelectTrigger>
                <SelectValue placeholder={t("gradePlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                {taxonomy.map((category) => (
                  <SelectGroup key={category.id}>
                    <SelectLabel>{category.name}</SelectLabel>
                    {category.grades.map((grade) => (
                      <SelectItem key={grade.id} value={grade.id}>
                        {grade.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="rfq-qty">
                {t("quantity")} ({unit})
              </Label>
              <Input
                id="rfq-qty"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                inputMode="decimal"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="rfq-price">
                {t("targetPrice")} (₹/{unit})
              </Label>
              <Input
                id="rfq-price"
                value={targetPrice}
                onChange={(e) => setTargetPrice(e.target.value)}
                inputMode="decimal"
                placeholder={t("optional")}
              />
            </div>
            <div className="space-y-2">
              <Label>{t("frequency")}</Label>
              <Select
                value={frequency}
                onValueChange={(v) =>
                  setFrequency(v as "one_time" | "weekly" | "monthly")
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="one_time">{t("freqOneTime")}</SelectItem>
                  <SelectItem value="weekly">{t("freqWeekly")}</SelectItem>
                  <SelectItem value="monthly">{t("freqMonthly")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="rfq-city">{t("deliveryCity")}</Label>
              <Input
                id="rfq-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>{t("deliveryState")}</Label>
              <Select value={state} onValueChange={setState}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {INDIAN_STATES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="rfq-needed">{t("neededBy")}</Label>
              <Input
                id="rfq-needed"
                type="date"
                value={neededBy}
                onChange={(e) => setNeededBy(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>{t("advanceOffered")}</Label>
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
              <Label htmlFor="rfq-notes">{t("qualityNotes")}</Label>
              <Textarea
                id="rfq-notes"
                value={qualityNotes}
                onChange={(e) => setQualityNotes(e.target.value)}
                rows={2}
                placeholder={t("qualityNotesHint")}
              />
            </div>
          </div>

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? t("saving") : rfq ? t("saveRfq") : t("postRfq")}
          </Button>
        </CardContent>
      </Card>
    </form>
  );
}
