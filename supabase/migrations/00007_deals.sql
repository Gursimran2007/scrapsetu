-- Deals + audit trail (§5, §6). Created here because accepting a quote
-- creates a deal (M3); the room/lifecycle UI lands with M4/M5.

create type public.deal_state as enum (
  'created', 'advance_pending', 'advance_paid', 'pickup_scheduled',
  'in_transit', 'delivered', 'weighed', 'qc_pending', 'qc_passed',
  'disputed', 'renegotiated', 'admin_resolved', 'settlement_pending',
  'settled', 'closed', 'cancelled', 'cancelled_refund'
);

create type public.actor_role as enum ('buyer', 'seller', 'admin', 'system');

create table public.deals (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes (id),
  listing_id uuid references public.listings (id),
  rfq_id uuid references public.rfqs (id),
  buyer_business_id uuid not null references public.businesses (id),
  seller_business_id uuid not null references public.businesses (id),
  grade_id uuid not null references public.material_grades (id),
  agreed_qty numeric(12, 3) not null check (agreed_qty > 0),
  unit public.material_unit not null default 'MT',
  agreed_price numeric(14, 2) not null check (agreed_price > 0),
  actual_weight numeric(12, 3),
  state public.deal_state not null default 'created',
  virtual_account_ref text,
  commission_rate numeric(5, 4) not null default 0.03,
  amounts jsonb not null,
  payment_terms jsonb not null default '{"advance_pct": 30}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint deals_parties check (buyer_business_id <> seller_business_id)
);

create index deals_buyer_idx on public.deals (buyer_business_id, state);
create index deals_seller_idx on public.deals (seller_business_id, state);
create index deals_state_idx on public.deals (state);

create trigger deals_set_updated_at
  before update on public.deals
  for each row execute function public.set_updated_at();

alter table public.deals add constraint deals_quote_unique unique (quote_id);
alter table public.quotes
  add constraint quotes_deal_fkey foreign key (deal_id) references public.deals (id);

create table public.deal_events (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.deals (id) on delete cascade,
  from_state public.deal_state,
  to_state public.deal_state not null,
  actor_id uuid references auth.users (id),
  actor_role public.actor_role not null,
  note text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index deal_events_deal_idx on public.deal_events (deal_id, created_at);

alter table public.deals enable row level security;
alter table public.deal_events enable row level security;

create or replace function public.is_deal_party(deal public.deals)
returns boolean
language sql
stable
as $$
  select exists (
    select 1 from public.businesses b
    where b.owner_user_id = (select auth.uid())
      and b.id in (deal.buyer_business_id, deal.seller_business_id)
  );
$$;

create policy "deals_select_parties_or_admin" on public.deals
  for select using (public.is_admin() or public.is_deal_party(deals));

-- All deal writes flow through server actions using the service role
-- (state machine + §5 actor rules are enforced in lib/deal-machine.ts);
-- no direct client writes.

create policy "deal_events_select_parties_or_admin" on public.deal_events
  for select using (
    public.is_admin() or exists (
      select 1 from public.deals d
      where d.id = deal_id and public.is_deal_party(d)
    )
  );

-- Counterparty visibility: once two businesses share a deal, each may see
-- the other's business row (contact fields stay masked in the app until
-- the §4 threshold state).
create policy "businesses_select_deal_counterparty" on public.businesses
  for select using (
    exists (
      select 1
      from public.deals d
      join public.businesses mine
        on mine.owner_user_id = (select auth.uid())
      where mine.id in (d.buyer_business_id, d.seller_business_id)
        and businesses.id in (d.buyer_business_id, d.seller_business_id)
    )
  );
