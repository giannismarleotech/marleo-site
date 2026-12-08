create or replace function public.hq_quality_analyze(snapshot jsonb)
returns jsonb language sql immutable set search_path='' as $$
with customers as (select x from jsonb_array_elements(coalesce(snapshot->'customers','[]'::jsonb)) x),
records as (select x from jsonb_array_elements(coalesce(snapshot->'deals','[]'::jsonb)) x union all select x from jsonb_array_elements(coalesce(snapshot->'agentWorkspaces','[]'::jsonb)) x),
issues as (
 select x->>'id' id,coalesce(x->>'naam',x->>'company','Bedrijf') name,'broken_customer_link' code,'Klantkoppeling verwijst naar een ontbrekend dossier' reason from records where coalesce(x->>'customerId','')<>'' and not exists(select 1 from customers c where c.x->>'id'=x->>'customerId')
 union all
 select x->>'id',coalesce(x->>'naam',x->>'company','Bedrijf'),'website_mismatch','Websitelink komt niet overeen met het bedrijf' from records where x#>>'{crmReview,websiteStatus}'='mismatch'
 union all
 select min(x->>'id'),min(coalesce(x->>'naam',x->>'company','Bedrijf')),'duplicate_id','Hetzelfde dossier-ID staat meerdere keren opgeslagen' from records group by x->>'id' having count(*)>1
), numbered as(select *,row_number() over(order by code,name) n from issues)
select jsonb_build_object('count',(select count(*) from issues),'items',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'code',code,'reason',reason)) from numbered where n<=60),'[]'::jsonb),'scope','Klantkoppelingen, dubbele dossier-ID’s en vastgelegde websitefouten; geen volledige technische uptimecontrole');
$$;
CREATE OR REPLACE FUNCTION public.hq_operations_run()
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare owner_id uuid:='77f6201e-8836-46b8-9c7a-0c118c4db61e'; snapshot jsonb; newest timestamptz; report_value jsonb; config public.hq_operations;
begin
 if current_user not in ('postgres','service_role') and auth.uid() is distinct from owner_id then raise exception 'Niet toegestaan' using errcode='42501'; end if;
 select * into config from public.hq_operations where user_id=owner_id for update;
 if not found then raise exception 'Bedrijfscontrole niet ingesteld'; end if;
 if not config.enabled then return jsonb_build_object('paused',true); end if;
 -- Debounce manual clicks; cron never loops or uses external credits.
 if config.checked_at>now()-interval '1 minute' then return jsonb_build_object('cached',true); end if;
 select coalesce(jsonb_object_agg(collection,data),'{}'::jsonb),max(updated_at) into snapshot,newest
 from public.crm_state where user_id=owner_id and collection in ('deals','tasks','enterpriseProjects','customers','agentWorkspaces');
 if snapshot='{}'::jsonb then raise exception 'Geen cloudgegevens beschikbaar'; end if;
 report_value:=public.hq_operations_analyze(snapshot,to_char(now() at time zone 'Europe/Brussels','YYYY-MM-DD')) || jsonb_build_object('quality',public.hq_quality_analyze(snapshot));
 update public.hq_operations set report=report_value,checked_at=now(),source_updated_at=newest,next_run=now()+interval '1 hour' where user_id=owner_id;
 return jsonb_build_object('ok',true,'checkedAt',now());
end $function$

