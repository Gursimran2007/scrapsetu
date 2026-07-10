-- Seller supply listings (§4).

create type public.listing_status as enum (
  'draft', 'active', 'in_deal', 'sold', 'expired', 'removed'
);

create type public.loading_responsibility as enum ('seller', 'buyer', 'negotiable');

create type public.incoterm as enum ('FOB', 'CIF', 'CFR');

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  grade_id uuid not null references public.material_grades (id),
  quantity numeric(12, 3) not null check (quantity > 0),
  unit public.material_unit not null default 'MT',
  price_expectation numeric(14, 2) check (price_expectation is null or price_expectation > 0),
  is_negotiable boolean not null default true,
  city text not null,
  state text not null,
  address text,
  photos jsonb not null default '[]'::jsonb,
  available_from date,
  available_until date,
  loading_responsibility public.loading_responsibility not null default 'negotiable',
  payment_terms_pref jsonb not null default '{"advance_pct": 30}'::jsonb,
  description text,
  is_import boolean not null default false,
  origin_country text,
  incoterm public.incoterm,
  status public.listing_status not null default 'draft',
  expires_at timestamptz not null default now() + interval '30 days',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint listings_import_fields check (
    not is_import or (origin_country is not null and incoterm is not null)
  )
);

create index listings_business_idx on public.listings (business_id);
create index listings_grade_status_idx on public.listings (grade_id, status);
create index listings_state_idx on public.listings (state);

create trigger listings_set_updated_at
  before update on public.listings
  for each row execute function public.set_updated_at();

alter table public.listings enable row level security;

-- Owners manage their own listings; the public sees active ones (identity
-- masking is column-level and enforced in the app's public queries).
create policy "listings_select_active_or_own_or_admin" on public.listings
  for select using (
    status = 'active'
    or public.is_admin()
    or exists (
      select 1 from public.businesses b
      where b.id = business_id and b.owner_user_id = (select auth.uid())
    )
  );

create policy "listings_insert_own" on public.listings
  for insert with check (
    exists (
      select 1 from public.businesses b
      where b.id = business_id and b.owner_user_id = (select auth.uid())
    )
  );

create policy "listings_update_own_or_admin" on public.listings
  for update using (
    public.is_admin()
    or exists (
      select 1 from public.businesses b
      where b.id = business_id and b.owner_user_id = (select auth.uid())
    )
  );

create policy "listings_delete_own_or_admin" on public.listings
  for delete using (
    public.is_admin()
    or exists (
      select 1 from public.businesses b
      where b.id = business_id and b.owner_user_id = (select auth.uid())
    )
  );

-- Public bucket for listing photos (previews are public by design; KYC docs
-- stay in the private business-docs bucket).
insert into storage.buckets (id, name, public)
values ('listing-photos', 'listing-photos', true)
on conflict (id) do nothing;

create policy "listing_photos_public_read" on storage.objects
  for select using (bucket_id = 'listing-photos');

create policy "listing_photos_owner_write" on storage.objects
  for insert with check (
    bucket_id = 'listing-photos' and (storage.foldername(name))[1] in (
      select b.id::text from public.businesses b
      where b.owner_user_id = (select auth.uid())
    )
  );

create policy "listing_photos_owner_delete" on storage.objects
  for delete using (
    bucket_id = 'listing-photos' and (
      public.is_admin() or (storage.foldername(name))[1] in (
        select b.id::text from public.businesses b
        where b.owner_user_id = (select auth.uid())
      )
    )
  );
