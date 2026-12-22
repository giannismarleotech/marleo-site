-- Only status fields for the office. Existing owner RLS remains in effect.
alter publication supabase_realtime add table
 public.hq_team_agents (id,user_id,status,enabled,step,last_started,last_finished,next_run,run_count),
 public.hq_agent_jobs (id,user_id,kind,status,step,updated_at,started_at,finished_at),
 public.hq_contact_agent_runs (id,user_id,provider,dry_run,status,created_at,matched,unmatched),
 public.monitor_checks (id,user_id,ok,checked_at);
