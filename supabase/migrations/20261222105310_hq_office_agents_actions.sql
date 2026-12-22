create table public.hq_office_agents (
 id text primary key check (id in ('inbox','reply','planner','proposals','content')),
 user_id uuid not null default '77f6201e-8836-46b8-9c7a-0c118c4db61e' references auth.users(id) on delete cascade,
 status text not null default 'waiting' check (status in ('waiting','running','done','error','paused')),
 step text not null default 'Eerste uitvoering nog niet ontvangen',
 last_started timestamptz, last_finished timestamptz, next_run timestamptz
);
create table public.hq_office_actions (
 id text primary key,
 user_id uuid not null default '77f6201e-8836-46b8-9c7a-0c118c4db61e' references auth.users(id) on delete cascade,
 agent text not null references public.hq_office_agents(id),
 title text not null, body text not null,
 priority integer not null default 2 check(priority between 1 and 3),
 gmail_id text check(gmail_id ~ '^[0-9a-f]{12,24}$'),
 created_at timestamptz not null default now(), resolved boolean not null default false
);
alter table public.hq_office_agents enable row level security;
alter table public.hq_office_actions enable row level security;
revoke all on table public.hq_office_agents,public.hq_office_actions from public,anon,authenticated;
grant select on table public.hq_office_agents,public.hq_office_actions to authenticated;
grant update(resolved) on public.hq_office_actions to authenticated;
create policy office_agents_read on public.hq_office_agents for select to authenticated using ((select auth.uid())=user_id);
create policy office_actions_read on public.hq_office_actions for select to authenticated using ((select auth.uid())=user_id);
create policy office_actions_resolve on public.hq_office_actions for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create index hq_office_actions_lookup on public.hq_office_actions(user_id,resolved,created_at desc);
alter publication supabase_realtime add table public.hq_office_agents, public.hq_office_actions(id,user_id,agent,resolved);
insert into public.hq_office_agents(id) values ('inbox'),('reply'),('planner'),('proposals'),('content');
