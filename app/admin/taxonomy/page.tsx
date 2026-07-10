import { requireAdmin } from "@/lib/auth";
import { getTaxonomy } from "@/lib/taxonomy";
import { GradeEditor } from "@/components/admin/grade-editor";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default async function AdminTaxonomyPage() {
  await requireAdmin();
  const taxonomy = await getTaxonomy();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Taxonomy manager</h1>
        <p className="text-muted-foreground">
          Categories are fixed (§3); grades can be added or edited per category.
        </p>
      </div>

      {!taxonomy.length && (
        <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
          Taxonomy is empty — run <code>pnpm seed</code> first.
        </p>
      )}

      {taxonomy.map((category) => (
        <Card key={category.id}>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>{category.name}</CardTitle>
            <GradeEditor categoryId={category.id} />
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Grade</TableHead>
                  <TableHead>Subcategory</TableHead>
                  <TableHead>ISRI</TableHead>
                  <TableHead>Unit</TableHead>
                  <TableHead>HSN</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {category.grades.map((grade) => (
                  <TableRow key={grade.id}>
                    <TableCell className="font-medium">
                      {grade.name}
                      <span className="block text-xs font-normal text-muted-foreground">
                        {grade.slug}
                      </span>
                    </TableCell>
                    <TableCell>
                      {grade.subcategory ? (
                        <Badge variant="outline">{grade.subcategory}</Badge>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {grade.isri_code ?? "—"}
                    </TableCell>
                    <TableCell>{grade.unit}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {grade.hsn_code ?? "—"}
                    </TableCell>
                    <TableCell>
                      <GradeEditor categoryId={category.id} grade={grade} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
