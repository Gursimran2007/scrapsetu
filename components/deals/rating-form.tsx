"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Star } from "lucide-react";
import { rateDealAction } from "@/app/actions/ratings";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export function RatingForm({ dealId }: { dealId: string }) {
  const t = useTranslations("deals");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [stars, setStars] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState("");

  function submit() {
    startTransition(async () => {
      const result = await rateDealAction({ deal_id: dealId, stars, comment });
      if (result?.error) {
        toast.error(result.error);
        return;
      }
      toast.success(t("ratingThanks"));
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("ratingTitle")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div
          className="flex gap-1"
          role="radiogroup"
          aria-label={t("ratingTitle")}
          onMouseLeave={() => setHovered(0)}
        >
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={stars === value}
              aria-label={`${value}/5`}
              onClick={() => setStars(value)}
              onMouseEnter={() => setHovered(value)}
            >
              <Star
                className={cn(
                  "size-7 transition-colors",
                  (hovered || stars) >= value
                    ? "fill-brand text-brand"
                    : "text-muted-foreground"
                )}
              />
            </button>
          ))}
        </div>
        <Textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          rows={2}
          placeholder={t("ratingCommentHint")}
          maxLength={500}
        />
        <Button onClick={submit} disabled={isPending || stars === 0}>
          {t("ratingSubmit")}
        </Button>
      </CardContent>
    </Card>
  );
}
