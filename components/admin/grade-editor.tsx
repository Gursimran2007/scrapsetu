"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Pencil, Plus } from "lucide-react";
import { saveGradeAction } from "@/app/actions/taxonomy";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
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
import type { MaterialGrade } from "@/lib/taxonomy";

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function GradeEditor({
  categoryId,
  grade,
}: {
  categoryId: string;
  grade?: MaterialGrade;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [name, setName] = useState(grade?.name ?? "");
  const [slug, setSlug] = useState(grade?.slug ?? "");
  const [subcategory, setSubcategory] = useState(grade?.subcategory ?? "");
  const [isriCode, setIsriCode] = useState(grade?.isri_code ?? "");
  const [unit, setUnit] = useState<"MT" | "KG">(grade?.unit ?? "MT");
  const [hsnCode, setHsnCode] = useState(grade?.hsn_code ?? "");
  const [description, setDescription] = useState(grade?.description ?? "");

  function save() {
    startTransition(async () => {
      const result = await saveGradeAction({
        id: grade?.id,
        category_id: categoryId,
        slug,
        name,
        subcategory,
        isri_code: isriCode,
        unit,
        hsn_code: hsnCode,
        description,
      });
      if (result?.error) {
        toast.error(result.error);
        return;
      }
      toast.success(grade ? "Grade updated" : "Grade added");
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {grade ? (
          <Button variant="ghost" size="icon" aria-label={`Edit ${grade.name}`}>
            <Pencil className="size-4" />
          </Button>
        ) : (
          <Button variant="outline" size="sm">
            <Plus className="size-4" aria-hidden />
            Add grade
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{grade ? `Edit ${grade.name}` : "Add grade"}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="g-name">Name</Label>
            <Input
              id="g-name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!grade) setSlug(slugify(e.target.value));
              }}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="g-slug">Slug</Label>
            <Input
              id="g-slug"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="font-mono text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="g-sub">Subcategory</Label>
            <Input
              id="g-sub"
              value={subcategory}
              onChange={(e) => setSubcategory(e.target.value)}
              placeholder="e.g. Copper"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="g-isri">ISRI code</Label>
            <Input
              id="g-isri"
              value={isriCode}
              onChange={(e) => setIsriCode(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Unit</Label>
            <Select value={unit} onValueChange={(v) => setUnit(v as "MT" | "KG")}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="MT">MT</SelectItem>
                <SelectItem value="KG">KG</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="g-hsn">HSN code</Label>
            <Input
              id="g-hsn"
              value={hsnCode}
              onChange={(e) => setHsnCode(e.target.value)}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="g-desc">Description</Label>
            <Textarea
              id="g-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button onClick={save} disabled={isPending || !name || !slug}>
            {isPending ? "Saving…" : "Save grade"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
