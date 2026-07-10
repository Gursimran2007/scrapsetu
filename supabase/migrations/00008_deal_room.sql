-- Deal room: messages (realtime chat), documents, disputes (§4, §5).

create type public.deal_document_kind as enum (
  'weighbridge_slip', 'qc_photo', 'invoice', 'eway_bill', 'lc_copy', 'other'
);

create type public.dispute_status as enum ('open', 'resolved');

create type public.dispute_resolution as enum (
  'release_full', 'release_partial', 'refund'
);

create table public.deal_messages (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.deals (id) on delete cascade,
  sender_business_id uuid not null references public.businesses (id),
  sender_user_id uuid not null references auth.users (id),
  body text not null,
  attachments jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index deal_messages_deal_idx on public.deal_messages (deal_id, created_at);

create table public.deal_documents (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.deals (id) on delete cascade,
  kind public.deal_document_kind not null,
  storage_path text not null,
  uploaded_by uuid not null references auth.users (id),
  created_at timestamptz not null default now()
);

create index deal_documents_deal_idx on public.deal_documents (deal_id);

create table public.disputes (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.deals (id) on delete cascade,
  raised_by uuid not null references public.businesses (id),
  reason text not null,
  evidence jsonb not null default '[]'::jsonb,
  status public.dispute_status not null default 'open',
  resolution public.dispute_resolution,
  resolution_note text,
  revised_amount numeric(14, 2),
  resolved_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index disputes_deal_idx on public.disputes (deal_id);

alter table public.deal_messages enable row level security;
alter table public.deal_documents enable row level security;
alter table public.disputes enable row level security;

create policy "deal_messages_select_parties_or_admin" on public.deal_messages
  for select using (
    public.is_admin() or exists (
      select 1 from public.deals d
      where d.id = deal_id and public.is_deal_party(d)
    )
  );

-- Inserts flow through the server action (contact-masking filter §4);
-- the check still binds the sender to their own business + deal.
create policy "deal_messages_insert_party_sender" on public.deal_messages
  for insert with check (
    sender_user_id = (select auth.uid())
    and exists (
      select 1 from public.businesses b
      where b.id = sender_business_id
        and b.owner_user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.deals d
      where d.id = deal_id and public.is_deal_party(d)
    )
  );

create policy "deal_documents_select_parties_or_admin" on public.deal_documents
  for select using (
    public.is_admin() or exists (
      select 1 from public.deals d
      where d.id = deal_id and public.is_deal_party(d)
    )
  );

create policy "deal_documents_insert_parties_or_admin" on public.deal_documents
  for insert with check (
    (
      uploaded_by = (select auth.uid())
      and exists (
        select 1 from public.deals d
        where d.id = deal_id and public.is_deal_party(d)
      )
    ) or public.is_admin()
  );

create policy "disputes_select_parties_or_admin" on public.disputes
  for select using (
    public.is_admin() or exists (
      select 1 from public.deals d
      where d.id = deal_id and public.is_deal_party(d)
    )
  );

-- Dispute rows are written by server actions (buyer raise, admin resolve).

-- Private bucket for deal documents; path: {deal_id}/{kind}-{ts}.jpg
insert into storage.buckets (id, name, public)
values ('deal-docs', 'deal-docs', false)
on conflict (id) do nothing;

create policy "deal_docs_rw_parties" on storage.objects
  for all using (
    bucket_id = 'deal-docs' and (
      public.is_admin() or exists (
        select 1 from public.deals d
        where d.id::text = (storage.foldername(name))[1]
          and public.is_deal_party(d)
      )
    )
  )
  with check (
    bucket_id = 'deal-docs' and (
      public.is_admin() or exists (
        select 1 from public.deals d
        where d.id::text = (storage.foldername(name))[1]
          and public.is_deal_party(d)
      )
    )
  );

-- Realtime chat (§4): broadcast inserts on deal_messages.
alter publication supabase_realtime add table public.deal_messages;
alter publication supabase_realtime add table public.deal_events;
