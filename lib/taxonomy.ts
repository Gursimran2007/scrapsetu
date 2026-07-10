import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/lib/database.types";

export type MaterialCategory = Tables<"material_categories">;
export type MaterialGrade = Tables<"material_grades">;

export interface CategoryWithGrades extends MaterialCategory {
  grades: MaterialGrade[];
}

/**
 * Full taxonomy, ordered. Returns [] when the database is unreachable
 * (e.g. prerender before Supabase is configured) so public pages degrade
 * to empty states instead of crashing.
 */
export async function getTaxonomy(): Promise<CategoryWithGrades[]> {
  try {
    const supabase = await createClient();
    const [{ data: categories }, { data: grades }] = await Promise.all([
      supabase.from("material_categories").select("*").order("sort_order"),
      supabase.from("material_grades").select("*").order("sort_order"),
    ]);
    if (!categories) return [];
    return categories.map((category) => ({
      ...category,
      grades: (grades ?? []).filter((g) => g.category_id === category.id),
    }));
  } catch {
    return [];
  }
}

export async function getCategoryBySlug(
  slug: string
): Promise<CategoryWithGrades | null> {
  const taxonomy = await getTaxonomy();
  return taxonomy.find((c) => c.slug === slug) ?? null;
}

export async function getGradeBySlug(
  categorySlug: string,
  gradeSlug: string
): Promise<{ category: CategoryWithGrades; grade: MaterialGrade } | null> {
  const category = await getCategoryBySlug(categorySlug);
  const grade = category?.grades.find((g) => g.slug === gradeSlug);
  return category && grade ? { category, grade } : null;
}
