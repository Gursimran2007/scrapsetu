-- Daily price index (§7): admin-entered; settled deals append automatically.

create type public.price_point_source as enum ('admin', 'deal');

create table public.price_points (
  id uuid primary key default gen_random_uuid(),
  grade_id uuid not null references public.material_grades (id) on delete cascade,
  city text not null,
  price_min numeric(14, 2) not null check (price_min > 0),
  price_max numeric(14, 2) not null check (price_max >= price_min),
  unit public.material_unit not null default 'MT',
  source public.price_point_source not null default 'admin',
  recorded_on date not null default (now() at time zone 'Asia/Kolkata')::date,
  created_at timestamptz not null default now(),
  constraint price_points_admin_daily unique (grade_id, city, recorded_on, source)
);

create index price_points_grade_city_idx on public.price_points (grade_id, city, recorded_on desc);

alter table public.price_points enable row level security;

create policy "price_points_public_read" on public.price_points
  for select using (true);

create policy "price_points_admin_write" on public.price_points
  for all using (public.is_admin()) with check (public.is_admin());
