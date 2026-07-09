-- Businesses, KYC documents, storage bucket + policies.

create type public.business_type as enum (
  'aggregator', 'dismantler', 'mill', 'foundry', 'recycler', 'trader', 'foreign_exporter'
);

create type public.kyc_status as enum ('pending_review', 'verified', 'rejected');

create type public.business_document_kind as enum (
  'gst_certificate', 'premises_photo', 'cancelled_cheque'
);

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users (id) on delete cascade,
  legal_name text not null,
  trade_name text,
  type public.business_type not null,
  gstin text,
  kyc_status public.kyc_status not null default 'pending_review',
  kyc_rejection_reason text,
  is_international boolean not null default false,
  country text not null default 'IN',
  address text,
  city text not null,
  state text not null,
  pin text,
  roles jsonb not null default '{"buyer": true, "seller": true}'::jsonb,
  registration_number text,
  export_license text,
  iec_counterpart text,
  rating_avg numeric(3, 2),
  rating_count integer not null default 0,
  created_at timestamptz not null default now(),
  constraint businesses_owner_unique unique (owner_user_id),
  constraint businesses_gstin_required check (
    is_international or gstin is not null
  )
);

create index businesses_kyc_status_idx on public.businesses (kyc_status);

create table public.business_documents (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  kind public.business_document_kind not null,
  storage_path text not null,
  uploaded_at timestamptz not null default now()
);

create index business_documents_business_idx on public.business_documents (business_id);

-- Owners must not be able to flip their own KYC state.
create or replace function public.protect_kyc_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() and (
    new.kyc_status is distinct from old.kyc_status
    or new.kyc_rejection_reason is distinct from old.kyc_rejection_reason
    or new.rating_avg is distinct from old.rating_avg
    or new.rating_count is distinct from old.rating_count
  ) then
    raise exception 'kyc/rating columns can only be changed by admins';
  end if;
  return new;
end;
$$;

create trigger businesses_protect_kyc
  before update on public.businesses
  for each row
  execute function public.protect_kyc_columns();

alter table public.businesses enable row level security;
alter table public.business_documents enable row level security;

create policy "businesses_select_own_or_admin" on public.businesses
  for select using (owner_user_id = (select auth.uid()) or public.is_admin());

create policy "businesses_insert_own" on public.businesses
  for insert with check (owner_user_id = (select auth.uid()));

create policy "businesses_update_own_or_admin" on public.businesses
  for update using (owner_user_id = (select auth.uid()) or public.is_admin());

create policy "business_documents_select_own_or_admin" on public.business_documents
  for select using (
    public.is_admin() or exists (
      select 1 from public.businesses b
      where b.id = business_id and b.owner_user_id = (select auth.uid())
    )
  );

create policy "business_documents_insert_own" on public.business_documents
  for insert with check (
    exists (
      select 1 from public.businesses b
      where b.id = business_id and b.owner_user_id = (select auth.uid())
    )
  );

create policy "business_documents_delete_own" on public.business_documents
  for delete using (
    exists (
      select 1 from public.businesses b
      where b.id = business_id and b.owner_user_id = (select auth.uid())
    )
  );

-- Private bucket for KYC documents; path convention: {business_id}/{kind}-{ts}.jpg
insert into storage.buckets (id, name, public)
values ('business-docs', 'business-docs', false)
on conflict (id) do nothing;

create policy "business_docs_rw_own" on storage.objects
  for all using (
    bucket_id = 'business-docs' and (
      public.is_admin() or (storage.foldername(name))[1] in (
        select b.id::text from public.businesses b
        where b.owner_user_id = (select auth.uid())
      )
    )
  )
  with check (
    bucket_id = 'business-docs' and (
      public.is_admin() or (storage.foldername(name))[1] in (
        select b.id::text from public.businesses b
        where b.owner_user_id = (select auth.uid())
      )
    )
  );
