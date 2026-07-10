-- Materials taxonomy: Category → (Subcategory) → Grade (§3).

create type public.material_unit as enum ('MT', 'KG');

create table public.material_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  sort_order integer not null default 0
);

create table public.material_grades (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.material_categories (id) on delete cascade,
  subcategory text,
  slug text not null unique,
  name text not null,
  isri_code text,
  unit public.material_unit not null default 'MT',
  description text,
  hsn_code text,
  image_path text,
  sort_order integer not null default 0
);

create index material_grades_category_idx on public.material_grades (category_id);

alter table public.material_categories enable row level security;
alter table public.material_grades enable row level security;

-- Anonymous read (§6); writes only via admin.
create policy "categories_public_read" on public.material_categories
  for select using (true);
create policy "categories_admin_write" on public.material_categories
  for all using (public.is_admin()) with check (public.is_admin());

create policy "grades_public_read" on public.material_grades
  for select using (true);
create policy "grades_admin_write" on public.material_grades
  for all using (public.is_admin()) with check (public.is_admin());
