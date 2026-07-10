-- Buyer RFQs and the quote/counter-offer mechanism (§4).

create type public.rfq_status as enum (
  'active', 'matched', 'fulfilled', 'expired', 'cancelled'
);

create type public.rfq_frequency as enum ('one_time', 'weekly', 'monthly');

create type public.quote_status as enum (
  'pending', 'accepted', 'rejected', 'countered', 'expired', 'withdrawn'
);

create table public.rfqs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  grade_id uuid not null references public.material_grades (id),
  quantity numeric(12, 3) not null check (quantity > 0),
  unit public.material_unit not null default 'MT',
  target_price numeric(14, 2) check (target_price is null or target_price > 0),
  delivery_city text not null,
  delivery_state text not null,
  needed_by date,
  frequency public.rfq_frequency not null default 'one_time',
  quality_notes text,
  payment_terms jsonb not null default '{"advance_pct": 30}'::jsonb,
  status public.rfq_status not null default 'active',
  expires_at timestamptz not null default now() + interval '30 days',
  created_at timestamptz not null default now()
);

create index rfqs_business_idx on public.rfqs (business_id);
create index rfqs_grade_status_idx on public.rfqs (grade_id, status);

alter table public.rfqs enable row level security;

-- Owner + admin full visibility; verified businesses can browse active
-- demand to quote on it (buyer identity is masked app-side).
create policy "rfqs_select_active_or_own_or_admin" on public.rfqs
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.businesses b
      where b.id = business_id and b.owner_user_id = (select auth.uid())
    )
    or (
      status = 'active'
      and exists (
        select 1 from public.businesses b
        where b.owner_user_id = (select auth.uid())
          and b.kyc_status = 'verified'
      )
    )
  );

create policy "rfqs_insert_own" on public.rfqs
  for insert with check (
    exists (
      select 1 from public.businesses b
      where b.id = business_id and b.owner_user_id = (select auth.uid())
    )
  );

create policy "rfqs_update_own_or_admin" on public.rfqs
  for update using (
    public.is_admin()
    or exists (
      select 1 from public.businesses b
      where b.id = business_id and b.owner_user_id = (select auth.uid())
    )
  );

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid references public.listings (id),
  rfq_id uuid references public.rfqs (id),
  deal_id uuid,
  from_business uuid not null references public.businesses (id),
  to_business uuid not null references public.businesses (id),
  price_per_unit numeric(14, 2) not null check (price_per_unit > 0),
  quantity numeric(12, 3) not null check (quantity > 0),
  unit public.material_unit not null default 'MT',
  payment_terms jsonb not null default '{"advance_pct": 30}'::jsonb,
  delivery_terms text,
  loading_terms text,
  valid_until timestamptz not null default now() + interval '72 hours',
  status public.quote_status not null default 'pending',
  parent_quote_id uuid references public.quotes (id),
  created_at timestamptz not null default now(),
  constraint quotes_context check (listing_id is not null or rfq_id is not null),
  constraint quotes_parties check (from_business <> to_business)
);

create index quotes_from_idx on public.quotes (from_business, status);
create index quotes_to_idx on public.quotes (to_business, status);
create index quotes_listing_idx on public.quotes (listing_id);
create index quotes_rfq_idx on public.quotes (rfq_id);

alter table public.quotes enable row level security;

create policy "quotes_select_parties_or_admin" on public.quotes
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.businesses b
      where b.owner_user_id = (select auth.uid())
        and b.id in (from_business, to_business)
    )
  );

-- Only verified businesses may quote (§2.5), and only as themselves.
create policy "quotes_insert_verified_sender" on public.quotes
  for insert with check (
    exists (
      select 1 from public.businesses b
      where b.id = from_business
        and b.owner_user_id = (select auth.uid())
        and b.kyc_status = 'verified'
    )
  );

-- Status flips (accept/reject/withdraw/counter-mark) by either party;
-- field-level rules are enforced in server actions.
create policy "quotes_update_parties_or_admin" on public.quotes
  for update using (
    public.is_admin()
    or exists (
      select 1 from public.businesses b
      where b.owner_user_id = (select auth.uid())
        and b.id in (from_business, to_business)
    )
  );
