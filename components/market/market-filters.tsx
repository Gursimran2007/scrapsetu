"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { INDIAN_STATES } from "@/lib/constants";

interface MarketFiltersProps {
  state: string;
  minQty: string;
  maxQty: string;
  importOnly: boolean;
}

const ALL_STATES = "__all__";

export function MarketFilters(initial: MarketFiltersProps) {
  const t = useTranslations("market");
  const router = useRouter();
  const pathname = usePathname();

  const [state, setState] = useState(initial.state || ALL_STATES);
  const [minQty, setMinQty] = useState(initial.minQty);
  const [maxQty, setMaxQty] = useState(initial.maxQty);
  const [importOnly, setImportOnly] = useState(initial.importOnly);

  function apply(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (state !== ALL_STATES) params.set("state", state);
    if (minQty) params.set("min_qty", minQty);
    if (maxQty) params.set("max_qty", maxQty);
    if (importOnly) params.set("import", "1");
    router.push(params.size ? `${pathname}?${params}` : pathname);
  }

  return (
    <form
      onSubmit={apply}
      className="flex flex-wrap items-end gap-3 rounded-lg border bg-card p-3"
    >
      <div className="w-full space-y-1 sm:w-44">
        <label className="text-xs font-medium text-muted-foreground">
          {t("filterState")}
        </label>
        <Select value={state} onValueChange={setState}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_STATES}>{t("allStates")}</SelectItem>
            {INDIAN_STATES.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <label className="text-xs font-medium text-muted-foreground">
          {t("filterMinQty")}
        </label>
        <Input
          value={minQty}
          onChange={(e) => setMinQty(e.target.value)}
          inputMode="decimal"
          className="w-24"
        />
      </div>
      <div className="space-y-1">
        <label className="text-xs font-medium text-muted-foreground">
          {t("filterMaxQty")}
        </label>
        <Input
          value={maxQty}
          onChange={(e) => setMaxQty(e.target.value)}
          inputMode="decimal"
          className="w-24"
        />
      </div>
      <label className="flex items-center gap-2 pb-2 text-sm">
        <Checkbox
          checked={importOnly}
          onCheckedChange={(c) => setImportOnly(c === true)}
        />
        {t("filterImportOnly")}
      </label>
      <Button type="submit" size="sm">
        {t("applyFilters")}
      </Button>
    </form>
  );
}
