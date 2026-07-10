import { formatInr } from "@/lib/format";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PRICE_INDEX_CITIES } from "@/lib/constants";
import type { PriceCell } from "@/lib/prices";
import type { MaterialGrade } from "@/lib/taxonomy";

interface PriceTableProps {
  grades: MaterialGrade[];
  cells: PriceCell[];
}

export function PriceTable({ grades, cells }: PriceTableProps) {
  const byKey = new Map(cells.map((c) => [`${c.gradeId}|${c.city}`, c]));
  const rows = grades.filter((g) =>
    PRICE_INDEX_CITIES.some((city) => byKey.has(`${g.id}|${city}`))
  );

  if (!rows.length) return null;

  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="min-w-44 bg-card sticky left-0">Grade</TableHead>
            {PRICE_INDEX_CITIES.map((city) => (
              <TableHead key={city} className="text-right">
                {city}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((grade) => (
            <TableRow key={grade.id}>
              <TableCell className="sticky left-0 bg-card font-medium">
                {grade.name}
                <span className="block text-xs font-normal text-muted-foreground">
                  ₹/{grade.unit}
                </span>
              </TableCell>
              {PRICE_INDEX_CITIES.map((city) => {
                const cell = byKey.get(`${grade.id}|${city}`);
                return (
                  <TableCell key={city} className="text-right tabular-nums">
                    {cell ? (
                      <>
                        {formatInr(cell.priceMin)}
                        <span className="text-muted-foreground"> – </span>
                        {formatInr(cell.priceMax)}
                      </>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                );
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
