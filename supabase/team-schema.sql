
create table public.hq_team_agents (
 id text primary key check(id in ('research','sales','marketing','triage')),
 user_id uuid not null default '77f6201e-8836-46b8-9c7a-0c118c4db61e' references auth.users(id),
 enabled boolean not null default true,
 status text not null default 'scheduled',
 step text not null default 'Wacht op eerste uitvoering',
 interval_minutes integer not null check(interval_minutes>=60),
 next_run timestamptz not null default now(),
 last_started timestamptz, last_finished timestamptz,
 error text, run_token uuid, run_count integer not null default 0
);
create table public.hq_team_items (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default '77f6201e-8836-46b8-9c7a-0c118c4db61e' references auth.users(id),
 agent text not null references public.hq_team_agents(id),
 dedupe_key text not null unique,
 kind text not null check(kind in ('research','email','campaign','task')),
 title text not null,
 status text not null default 'review' check(status in ('review','approved','rejected','sending','sent','failed','uncertain','done')),
 recipient text, subject text, body text,
 detail jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 approved_at timestamptz, sent_at timestamptz, provider_id text, error text
);
create index hq_team_items_owner_created on public.hq_team_items(user_id,created_at desc);
alter table public.hq_team_agents enable row level security;
alter table public.hq_team_items enable row level security;
revoke all on public.hq_team_agents,public.hq_team_items from anon,authenticated;
grant select on public.hq_team_agents,public.hq_team_items to authenticated;
grant all on public.hq_team_agents,public.hq_team_items to service_role;
create policy team_agents_owner on public.hq_team_agents for select to authenticated using ((select auth.uid())=user_id);
create policy team_items_owner on public.hq_team_items for select to authenticated using ((select auth.uid())=user_id);
create function public.hq_team_claim(wanted text default null)
returns setof public.hq_team_agents language plpgsql set search_path='' as $$
declare chosen text;
begin
 if current_user not in ('postgres','service_role') then raise exception 'Niet toegestaan' using errcode='42501';end if;
 update public.hq_team_agents set status='error',step='Onderbroken uitvoering',error='De cloudwerker is onderbroken; de volgende geplande ronde probeert opnieuw.',run_token=null
 where status='running' and last_started<now()-interval '4 minutes';
 select id into chosen from public.hq_team_agents where enabled and status<>'running' and (next_run<=now() or id=wanted)
 and (wanted is null or id=wanted) order by next_run,id for update skip locked limit 1;
 if chosen is null then return;end if;
 return query update public.hq_team_agents set status='running',step='Voorbereiden',last_started=now(),
 next_run=now()+make_interval(mins=>interval_minutes),run_token=gen_random_uuid(),error=null,run_count=run_count+1 where id=chosen returning *;
end $$;
revoke all on function public.hq_team_claim(text) from public,anon,authenticated;
grant execute on function public.hq_team_claim(text) to service_role;
insert into public.hq_team_agents(id,interval_minutes) values ('research',360),('sales',120),('marketing',1440),('triage',60);
