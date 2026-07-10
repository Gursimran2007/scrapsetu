"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { savePricesAction } from "@/app/actions/prices";
import { PRICE_INDEX_CITIES, type PriceIndexCity } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { CategoryWithGrades } from "@/lib/taxonomy";
import type { PriceCell } from "@/lib/prices";

interface PriceEditorProps {
  taxonomy: CategoryWithGrades[];
  today: string;
  todayCells: PriceCell[];
  latestCells: PriceCell[];
}

type GridValue = { min: string; max: string };

function cellKey(gradeId: string, city: string) {
  return `${gradeId}|${city}`;
}

export function PriceEditor({
  taxonomy,
  today,
  todayCells,
  latestCells,
}: PriceEditorProps) {
  const [isPending, startTransition] = useTransition();
  const [categoryId, setCategoryId] = useState(taxonomy[0]?.id ?? "");

  const initialGrid = useMemo(() => {
    const grid = new Map<string, GridValue>();
    // Prefill from the latest published day, then overlay today's values.
    for (const cell of latestCells) {
      grid.set(cellKey(cell.gradeId, cell.city), {
        min: String(cell.priceMin),
        max: String(cell.priceMax),
      });
    }
    for (const cell of todayCells) {
      grid.set(cellKey(cell.gradeId, cell.city), {
        min: String(cell.priceMin),
        max: String(cell.priceMax),
      });
    }
    return grid;
  }, [todayCells, latestCells]);

  const [grid, setGrid] = useState<Map<string, GridValue>>(initialGrid);

  const category = taxonomy.find((c) => c.id === categoryId);

  function setCell(gradeId: string, city: string, field: "min" | "max", value: string) {
    setGrid((prev) => {
      const next = new Map(prev);
      const key = cellKey(gradeId, city);
      const cell = next.get(key) ?? { min: "", max: "" };
      next.set(key, { ...cell, [field]: value });
      return next;
    });
  }

  function save() {
    if (!category) return;
    const entries: {
      grade_id: string;
      city: PriceIndexCity;
      price_min: string;
      price_max: string;
      unit: "MT" | "KG";
    }[] = [];
    for (const grade of category.grades) {
      for (const city of PRICE_INDEX_CITIES) {
        const cell = grid.get(cellKey(grade.id, city));
        if (!cell || cell.min.trim() === "" || cell.max.trim() === "") continue;
        entries.push({
          grade_id: grade.id,
          city,
          price_min: cell.min,
          price_max: cell.max,
          unit: grade.unit,
        });
      }
    }
    if (!entries.length) {
      toast.error("Enter at least one complete min–max pair.");
      return;
    }
    startTransition(async () => {
      const result = await savePricesAction({ recorded_on: today, entries });
      if (result?.error) {
        toast.error(result.error);
        return;
      }
      toast.success(`Saved ${entries.length} price cells for ${category.name}.`);
    });
  }

  if (!taxonomy.length) {
    return (
      <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
        Taxonomy is empty — run <code>pnpm seed</code> first.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <Tabs value={categoryId} onValueChange={setCategoryId}>
        <TabsList className="h-auto flex-wrap">
          {taxonomy.map((c) => (
            <TabsTrigger key={c.id} value={c.id}>
              {c.name}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {category && (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="sticky left-0 min-w-44 bg-muted/50 p-2 text-left font-medium">
                  Grade
                </th>
                {PRICE_INDEX_CITIES.map((city) => (
                  <th key={city} className="min-w-36 p-2 text-left font-medium">
                    {city}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {category.grades.map((grade) => (
                <tr key={grade.id} className="border-b last:border-0">
                  <td className="sticky left-0 bg-card p-2 font-medium">
                    {grade.name}
                    <span className="block text-xs font-normal text-muted-foreground">
                      ₹/{grade.unit}
                    </span>
                  </td>
                  {PRICE_INDEX_CITIES.map((city) => {
                    const cell = grid.get(cellKey(grade.id, city)) ?? {
                      min: "",
                      max: "",
                    };
                    return (
                      <td key={city} className="p-1.5">
                        <div className="flex items-center gap-1">
                          <Input
                            value={cell.min}
                            onChange={(e) =>
                              setCell(grade.id, city, "min", e.target.value)
                            }
                            inputMode="decimal"
                            placeholder="min"
                            className="h-8 w-16 px-1.5 text-xs"
                            aria-label={`${grade.name} ${city} min`}
                          />
                          <span className="text-muted-foreground">–</span>
                          <Input
                            value={cell.max}
                            onChange={(e) =>
                              setCell(grade.id, city, "max", e.target.value)
                            }
                            inputMode="decimal"
                            placeholder="max"
                            className="h-8 w-16 px-1.5 text-xs"
                            aria-label={`${grade.name} ${city} max`}
                          />
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Button onClick={save} disabled={isPending}>
        {isPending ? "Saving…" : `Save ${category?.name ?? ""} prices for ${today}`}
      </Button>
    </div>
  );
}
