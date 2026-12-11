
create table public.hq_contact_agent_keys (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id),
 token_hash text not null unique, label text not null default 'HQ contactagent',
 created_at timestamptz not null default now(), expires_at timestamptz not null default now()+interval '90 days',
 revoked_at timestamptz, last_used_at timestamptz
);
create table public.hq_contact_events (
 id text primary key, user_id uuid not null references auth.users(id), provider text not null check(provider in ('gmail','calendar')),
 deal_id text, customer_id text, payload jsonb not null, updated_at timestamptz not null default now()
);
create index hq_contact_events_owner_updated on public.hq_contact_events(user_id,updated_at desc);
create table public.hq_contact_agent_runs (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id),
 provider text not null check(provider in ('gmail','calendar')), created_at timestamptz not null default now(),
 dry_run boolean not null, received integer not null, matched integer not null, unmatched integer not null,
 skipped integer not null, status text not null check(status in ('success','error')), error text
);
create index hq_contact_agent_runs_owner_created on public.hq_contact_agent_runs(user_id,created_at desc);
alter table public.hq_contact_agent_keys enable row level security;
alter table public.hq_contact_events enable row level security;
alter table public.hq_contact_agent_runs enable row level security;
revoke all on public.hq_contact_agent_keys,public.hq_contact_events,public.hq_contact_agent_runs from anon,authenticated;
grant all on public.hq_contact_agent_keys,public.hq_contact_events,public.hq_contact_agent_runs to service_role;
grant select on public.hq_contact_events,public.hq_contact_agent_runs to authenticated;
create policy contact_events_owner on public.hq_contact_events for select to authenticated using ((select auth.uid())=user_id);
create policy contact_runs_owner on public.hq_contact_agent_runs for select to authenticated using ((select auth.uid())=user_id);
