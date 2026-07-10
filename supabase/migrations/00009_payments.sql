-- Recorded escrow payments (§ tech stack: MVP manual escrow).

create type public.payment_direction as enum ('buyer_in', 'seller_out', 'refund');

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.deals (id) on delete cascade,
  direction public.payment_direction not null,
  amount numeric(14, 2) not null check (amount > 0),
  method text,
  reference text,
  recorded_by uuid not null references auth.users (id),
  recorded_at timestamptz not null default now()
);

create index payments_deal_idx on public.payments (deal_id);

alter table public.payments enable row level security;

-- Parties see their deal's money trail; only the service role writes
-- (admin server actions via the PaymentProvider adapter).
create policy "payments_select_parties_or_admin" on public.payments
  for select using (
    public.is_admin() or exists (
      select 1 from public.deals d
      where d.id = deal_id and public.is_deal_party(d)
    )
  );
