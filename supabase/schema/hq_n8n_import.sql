-- Applied through migration hq_scoped_n8n_import; schema reference, do not rerun blindly.

create table public.hq_import_keys (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id),
 token_hash text not null unique, label text not null default 'n8n', created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '90 days', revoked_at timestamptz,
 last_used_at timestamptz
);
alter table public.hq_import_keys enable row level security;
revoke all on public.hq_import_keys from anon, authenticated;
grant all on public.hq_import_keys to service_role;
create table public.hq_import_candidates (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id),
 fingerprint text not null, company_name text not null, website text, phone text, email text, address text,
 category text, sources jsonb not null default '[]', payload jsonb not null default '{}',
 status text not null default 'review' check(status in ('review','mismatch','existing_customer','existing_prospect','dismissed')),
 match_record_id text, reasons jsonb not null default '[]',
 created_at timestamptz not null default now(), unique(user_id,fingerprint)
);
alter table public.hq_import_candidates enable row level security;
revoke all on public.hq_import_candidates from anon, authenticated;
grant select on public.hq_import_candidates to authenticated;
grant all on public.hq_import_candidates to service_role;
create policy own_import_candidates on public.hq_import_candidates for select to authenticated using ((select auth.uid())=user_id);
create index hq_import_candidates_owner_date on public.hq_import_candidates(user_id,created_at desc);
