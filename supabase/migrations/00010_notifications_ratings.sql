-- In-app notification inbox (§8) and post-deal ratings (§5 closed).

create type public.notification_channel as enum ('in_app', 'console', 'whatsapp', 'sms');
create type public.notification_status as enum ('pending', 'sent', 'read');

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  channel public.notification_channel not null default 'in_app',
  template_key text not null,
  payload jsonb not null default '{}'::jsonb,
  status public.notification_status not null default 'sent',
  created_at timestamptz not null default now()
);

create index notifications_user_idx on public.notifications (user_id, status, created_at desc);

alter table public.notifications enable row level security;

create policy "notifications_select_own" on public.notifications
  for select using (user_id = (select auth.uid()) or public.is_admin());

-- Users may only flip their own notifications to read.
create policy "notifications_update_own" on public.notifications
  for update using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create table public.ratings (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.deals (id) on delete cascade,
  from_business uuid not null references public.businesses (id),
  to_business uuid not null references public.businesses (id),
  stars integer not null check (stars between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  constraint ratings_once_per_party unique (deal_id, from_business),
  constraint ratings_parties check (from_business <> to_business)
);

create index ratings_to_business_idx on public.ratings (to_business);

alter table public.ratings enable row level security;

create policy "ratings_select_parties_or_admin" on public.ratings
  for select using (
    public.is_admin() or exists (
      select 1 from public.businesses b
      where b.owner_user_id = (select auth.uid())
        and b.id in (from_business, to_business)
    )
  );

-- Inserts flow through the server action (validates deal state = closed).

-- §5 closed: profiles show aggregates only — maintained by trigger.
create or replace function public.refresh_business_rating()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.businesses b
  set rating_avg = sub.avg_stars,
      rating_count = sub.cnt
  from (
    select round(avg(stars)::numeric, 2) as avg_stars, count(*) as cnt
    from public.ratings
    where to_business = new.to_business
  ) sub
  where b.id = new.to_business;
  return new;
end;
$$;

create trigger ratings_refresh_aggregate
  after insert on public.ratings
  for each row execute function public.refresh_business_rating();
