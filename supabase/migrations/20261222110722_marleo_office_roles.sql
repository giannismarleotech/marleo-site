-- Private Marleo office work. No outbound sends. One current result per role.
alter table public.hq_office_agents drop constraint hq_office_agents_id_check,
 add constraint hq_office_agents_id_check check (id in ('inbox','reply','planner','proposals','content','ceo','calendar','whatsapp','social','billing','quotes','clients','support','dedupe','imports','quality','followup')),
 add column report text, add column cadence_minutes integer check(cadence_minutes between 1 and 1440),
 add column checks bigint not null default 0;
insert into public.hq_office_agents(id,user_id,cadence_minutes,next_run)
select id,'77f6201e-8836-46b8-9c7a-0c118c4db61e',cadence,now()
from (values ('planner',15),('proposals',60),('content',360),('ceo',1),('calendar',5),('whatsapp',30),('social',360),('billing',60),('quotes',30),('clients',60),('support',5),('dedupe',60),('imports',15),('quality',15),('followup',15)) as role(id,cadence)
on conflict(id) do update set cadence_minutes=excluded.cadence_minutes,next_run=excluded.next_run
where hq_office_agents.user_id=excluded.user_id;
create function public.marleo_office_tick() returns void language plpgsql
security invoker set search_path=pg_catalog,public as $$
declare
 owner_id constant uuid:='77f6201e-8836-46b8-9c7a-0c118c4db61e';
 day_key date:=(now() at time zone 'Europe/Brussels')::date;
 a record; j jsonb; info text; summary text; topic text; tag text; n integer; urgent integer; total integer; idx integer;
 last_sync timestamptz; lead_name text; category text; issue text; proposed text;
begin
 if not pg_try_advisory_xact_lock(834124906) then return; end if;
 idx:=(day_key-date '2026-01-01')%7+1;
 for a in select id,cadence_minutes from public.hq_office_agents where user_id=owner_id
  and status<>'paused' and cadence_minutes is not null and next_run<=now()
  order by (id='ceo'),id for update skip locked
 loop
 begin
  info:=null; summary:=null; issue:=null; n:=0; urgent:=0; total:=0; j:='[]'::jsonb;
  update public.hq_office_agents set status='running',step='Gegevens controleren',last_started=clock_timestamp()
   where user_id=owner_id and id=a.id;
  tag:=case when a.id in ('billing','quotes') then 'invoices' when a.id in ('whatsapp','proposals','dedupe','quality','followup') then 'deals'
    when a.id='planner' then 'tasks' when a.id='calendar' then 'appointments' when a.id='clients' then 'customers' end;
  if tag is not null then
   select data into j from public.crm_state where user_id=owner_id and collection=tag;
   if jsonb_typeof(j) is distinct from 'array' then raise exception 'missing collection';end if;
  end if;
  case a.id
  when 'ceo' then
   select count(*) filter(where priority=1),count(*) into urgent,total from public.hq_office_actions where user_id=owner_id and not resolved;
   select count(*) into n from public.hq_team_items where user_id=owner_id and status='review';
   summary:=format('%s dringend · %s open acties · %s te beoordelen',urgent,total,n);
   select string_agg('• '||title,E'\n' order by priority,created_at desc) into info from
    (select title,priority,created_at from public.hq_office_actions where user_id=owner_id and not resolved order by priority,created_at desc limit 5) sub;
   select note into issue from public.hq_autopilot where user_id=owner_id and note ~* 'mislukt|failed|fout';
   info:=concat_ws(E'\n\n',coalesce(info,'Geen open agentacties.'),case when issue is not null then 'Leads · '||issue end,
    (select string_agg(step,E'\n' order by id) from public.hq_office_agents where user_id=owner_id and id in ('calendar','billing','planner','support') and last_finished is not null),
    (select string_agg('Controle nodig · '||id,E'\n') from public.hq_team_agents where user_id=owner_id and status='error'));
  when 'calendar' then
   select max(created_at) into last_sync from public.hq_contact_agent_runs where user_id=owner_id and provider='calendar' and not dry_run and status='success';
   select count(*),count(*) filter(where x->>'date'=day_key::text),string_agg((x->>'date')||' '||coalesce(x->>'time','')||' · '||left(coalesce(x->>'title','Afspraak'),100),E'\n' order by x->>'date',x->>'time')
    into total,n,info from jsonb_array_elements(j) x where x->>'date' between day_key::text and (day_key+6)::text;
   summary:=format('%s afspraken vandaag · %s in de komende 7 dagen in HQ',n,total);
   info:=coalesce(info,'Geen afspraak in de HQ-agenda voor deze week.')||E'\nLaatste geslaagde Google-contactcontrole · '||coalesce(to_char(last_sync at time zone 'Europe/Brussels','DD/MM HH24:MI'),'onbekend')||E'\nControleer Google Agenda voor afspraken die nog niet in HQ staan.';
  when 'planner' then
   with t as (select x from jsonb_array_elements(j) x where coalesce(x->>'done','false')<>'true'),
    ranked as (select x,row_number() over(order by coalesce(x->>'auto','false')='true',(x->>'prio'='hoog') desc nulls last,nullif(x->>'due','') nulls last) rn from t)
   select count(*),count(*) filter(where x->>'auto'='true'),count(*) filter(where x->>'prio'='hoog'),
    string_agg(coalesce(nullif(x->>'due',''),'Geen datum')||' · '||left(x->>'title',110),E'\n' order by rn) filter(where rn<=8) into total,n,urgent,info from ranked;
   summary:=format('%s eigen taken · %s automatische taken · %s hoge prioriteit',total-n,n,urgent);
  when 'billing','quotes' then
   with docs as (select x,row_number() over(order by x->>'due') rn from jsonb_array_elements(j) x where x->>'status'='openstaand' and
    (case when a.id='billing' then x->>'type' in ('factuur','voorschot','eindfactuur') else x->>'type'='offerte' end))
   select count(*),count(*) filter(where nullif(x->>'due','')<day_key::text),string_agg(coalesce(x->>'ref',x->>'type')||' · '||coalesce(nullif(x->>'due',''),'Geen vervaldag'),E'\n' order by rn) filter(where rn<=10) into total,n,info from docs;
   summary:=format('%s openstaande %s · %s voorbij de datum',total,case when a.id='billing' then 'facturen' else 'offertes' end,n);
   info:=concat_ws(E'\n',info,'Controleer de actuele status in het dossier vóór opvolging.');
  when 'clients' then
   with c as (select x from jsonb_array_elements(j) x where x->>'type'='klant')
   select count(*),count(*) filter(where nullif(x->>'email','') is null or nullif(x->>'phone','') is null),
    string_agg(left(x->>'name',80),E'\n') filter(where nullif(x->>'email','') is null or nullif(x->>'phone','') is null) into total,n,info from c;
   summary:=format('%s klanten nagekeken · %s met ontbrekende telefoon of e-mail',total,n);
  when 'support' then
   select count(*),left(string_agg(left(subject,90),E'\n' order by created_at),1200) into n,info from public.hq_portal_tickets where user_id=owner_id and status in ('open','in_progress');
   summary:=format('%s open supportvragen in het klantenportaal',n);
  when 'imports' then
   select count(*),left(string_agg(left(company_name,80),E'\n' order by created_at desc),1000) into n,info from public.hq_import_candidates where user_id=owner_id and status='review';
   summary:=format('%s geïmporteerde bedrijven wachten op controle',n);
  when 'dedupe' then
   with d as (select lower(trim(x->>'naam')) label,count(*) c from jsonb_array_elements(j) x where nullif(trim(x->>'naam'),'') is not null group by 1 having count(*)>1)
    select count(*),left(string_agg(label||' × '||c,E'\n' order by c desc),1100) into n,info from d;
   summary:=format('%s mogelijke dubbele bedrijfsnamen gevonden',n);
  when 'quality','followup' then
   with d as (select x,row_number() over(order by x->>'follow',x->>'naam') rn from jsonb_array_elements(j) x where coalesce(x->>'stage','') not in ('gewonnen','verloren')
    and coalesce(x->>'doNotContact','false')<>'true' and coalesce(x->>'unsubscribed','false')<>'true'
    and case when a.id='followup' then nullif(x->>'follow','')<=day_key::text else nullif(trim(x->>'tel'),'') is null and nullif(trim(x->>'email'),'') is null end)
   select count(*),string_agg(concat_ws(' · ',nullif(x->>'follow',''),left(x->>'naam',90)),E'\n' order by rn) filter(where rn<=10) into n,info from d;
   summary:=n||case when a.id='followup' then ' opvolgingen vandaag of achterstallig' else ' open dossiers zonder telefoon of mailadres' end;
  when 'whatsapp','proposals' then
   with prospects as (select x from jsonb_array_elements(j) x where x->>'stage'='nieuw' and x->>'segment'='web'
    and nullif(trim(x->>'naam'),'') is not null and x->>'naam' !~* 'domein|domain|hosting|h[eé]bergement|https?://|@|[[:cntrl:]]'
    and coalesce(x->>'relationship','')<>'client' and coalesce(x->>'type','')<>'klant'
    and coalesce(x->>'laatstContact','')='' and coalesce(x->>'contacten','[]') in ('[]','null') and coalesce(x->>'contactEvents','[]') in ('[]','null')
    and not (x @> '{"waOptOut":true}' or x @> '{"doNotContact":true}' or x @> '{"optOut":true}' or x @> '{"emailOptOut":true}' or x @> '{"unsubscribed":true}')
    and coalesce(x->>'note','') !~* 'geen interesse|niet meer contacteren|afgemeld'
    and (a.id<>'whatsapp' or regexp_replace(x->>'tel','[^0-9]','','g') ~ '^(0|0032|32)4[5-9][0-9]{7}$')
    and not exists(select 1 from public.crm_state cs cross join lateral jsonb_array_elements(cs.data) c where cs.user_id=owner_id and cs.collection='customers' and c->>'type'='klant' and (c->>'id'=x->>'customerId' or lower(c->>'name')=lower(x->>'naam') or nullif(regexp_replace(c->>'phone','[^0-9]','','g'),'')=regexp_replace(x->>'tel','[^0-9]','','g')))
   )
   select left(x->>'naam',80),lower(x->>'cat'),count(*) over() into lead_name,category,n from prospects order by md5((x->>'id')||day_key::text||a.id) limit 1;
   proposed:=case when category ~ 'restaurant|food|bakker|frit|eetwinkel' then 'de kaart en openingsuren tonen, met een knop om meteen een bestelling te bespreken'
    when category ~ 'tuin|bouw|dak|plak|schilder|kuis|cleaning' then 'eerst enkele realisaties tonen en bezoekers een foto laten meesturen voor een offerte'
    when category ~ 'kapper|salon|praktijk' then 'de diensten tonen en klanten meteen een afspraak laten aanvragen'
    else 'jullie aanbod met eigen foto’s tonen en het makkelijk maken om op de gsm contact op te nemen' end;
   if lead_name is null then summary:='Geen nieuwe kandidaat gevonden voor een concept.';
   elsif a.id='whatsapp' then
    summary:='WhatsApp-concept voor '||lead_name||' · niet verstuurd';
    info:='Dag, Giannis van Marleo Tech hier.'||E'\n\nIk heb een idee voor '||lead_name||'. Op jullie website zou ik '||proposed||'.'||E'\n\nVoor eenmalig €279 excl. btw maak ik een website op maat, inclusief mobiele versie, contactformulier, basis-SEO en onbeperkte aanpassingen. Zal ik gratis en vrijblijvend een voorbeeld van de startpagina maken?';
   else
    summary:='Websitevoorstel voorbereid voor '||lead_name;
    info:='Voor '||lead_name||' zou ik '||proposed||'.'||E'\n\nOmvang · ontwerp op maat, mobiele versie, contactformulier, basis-SEO en onbeperkte revisies.\nPrijs · eenmalig €279 excl. btw.\nEerste stap · gratis en vrijblijvend een voorbeeld laten beoordelen.';
   end if;
  when 'content' then
   summary:='Tekst voor een nieuwe Marleo-post voorbereid';
   info:=(array[
   'Je klant wil een prijs, maar je mist de afmetingen en de locatie. Met twee extra velden en een foto in je offerteformulier kun je vaak al bij het eerste antwoord concreet worden. Welke vraag stel jij altijd opnieuw?',
   'Bel je eigen zaak eens via je website op je gsm. Hoeveel keer moest je tikken? Een zichtbare belknop op het juiste moment kan het verschil maken voor iemand die onderweg is.',
   '“Ik dacht dat jij die klant ging terugbellen.” Zet bij elke aanvraag één naam en één datum. Zo ziet iedereen wie aan zet is, ook als een collega onverwacht afwezig is.',
   'Je mooiste project staat nog tussen honderden foto’s op je gsm. Kies er twee uit, voor en na, en vertel wat de klant precies wilde. Zo maak je meteen duidelijk wat je kunt betekenen.',
   'Een offerteaanvraag hoeft geen lange vragenlijst te zijn. Vraag eerst wat je écht nodig hebt om iemand terug te bellen. De details kun je daarna samen bespreken.',
   'Stuur eens een testbericht via je eigen contactformulier. Waar komt het binnen? En wie neemt het over als je morgen verlof hebt?',
   'Een klant belt voor de tweede keer. Hoe snel vind jij de laatste afspraak terug? In een gedeeld klantendossier zie je meteen wat er is afgesproken en wat nog openstaat.'
   ])[idx];
  when 'social' then
   summary:='Story en beeldplan voor vandaag klaargezet';
   info:='Story 1 · '||(array['Wat ontbreekt er vaak in je offerteaanvragen?','Hoe snel vind jij onze belknop?','Wie belt de klant terug?','Voor en na, welke verandering valt je op?','Haak jij af bij een lang formulier?','Wanneer heb jij je contactformulier voor het laatst getest?','Weet jij wat er bij het vorige gesprek afgesproken werd?'])[idx]||
    E'\nStory 2 · Toon een kort voorbeeld met fictieve gegevens. Gebruik de tekst van Content als toelichting.\nStory 3 · Vraagsticker “Wat zou jij in jouw zaak willen vereenvoudigen?”\nFormaat · 9:16. Controleer het beeld voor je publiceert.';
  else continue;
  end case;
  update public.hq_office_agents set status='done',step=summary,report=coalesce(info,'Geen bijkomende aandachtspunten.'),last_finished=clock_timestamp(),
   next_run=date_trunc('minute',now())+make_interval(mins=>a.cadence_minutes),checks=checks+1 where user_id=owner_id and id=a.id;
 exception when others then
  update public.hq_office_agents set status='error',step='Controle mislukt ('||sqlstate||')',report=null,last_finished=clock_timestamp(),next_run=now()+interval '10 minutes' where user_id=owner_id and id=a.id;
 end;
 end loop;
end
$$;
revoke all on function public.marleo_office_tick() from public,anon,authenticated;
