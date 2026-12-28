export const people=['Jonas','Noor','Kai','Lotte','Milan','Max','Felix','Amara','Lucas','Lina','Elias','Oscar','Emma','Jules','Ruben','Naomi','Malik','Sarah','Victor','Yuna','Arne','Louise','Arthur','Nora'];
export const stations=[
 ['contact','Contacten','Gmail en agenda aan dossiers koppelen'],
 ['lead','Leads','Nieuwe bedrijven zoeken'],
 ['research','Onderzoek','Bedrijfsgegevens en websites controleren'],
 ['sales','Verkoop','Voorstellen en opvolging voorbereiden'],
 ['marketing','Marketing','Campagneconcepten maken'],
 ['monitor','Websites','Bereikbaarheid van websites controleren'],
 ['triage','Taken','Postvak en openstaande taken nakijken'],
 ['inbox','Inbox','Belangrijke mail herkennen en reclame opruimen'],
 ['reply','Antwoorden','Antwoorden als concept in Gmail voorbereiden'],
 ['planner','Dagplanning','Taken en deadlines rangschikken'],
 ['proposals','Voorstellen','Persoonlijke voorstellen voor prospects voorbereiden'],
 ['content','Content','Teksten voor sociale media schrijven'],
 ['ceo','CEO','Prioriteiten, open beslissingen en fouten samenbrengen'],
 ['calendar','Agenda','Afspraken in HQ en laatste Google-controle bijhouden'],
 ['whatsapp','WhatsApp','Een persoonlijk WhatsApp-concept voorbereiden'],
 ['social','Social media','Stories en beeldideeën uitwerken'],
 ['billing','Facturen','Open posten en vervaldata controleren'],
 ['quotes','Offertes','Openstaande offertes opvolgen'],
 ['clients','Klanten','Ontbrekende klantgegevens opsporen'],
 ['support','Support','Vragen uit het klantenportaal verzamelen'],
 ['dedupe','Dubbele leads','Gelijke bedrijfsnamen signaleren'],
 ['imports','Nieuwe leads','Bedrijven in de importwachtrij controleren'],
 ['quality','Datakwaliteit','Ontbrekende contactgegevens bij leads vinden'],
 ['followup','Opvolging','Tijdige herinneringen voor de pipeline']
].map(([id,label,role],i)=>[id,people[i]+' · '+label,role,label]);
export const names={unknown:'Geen gegevens',waiting:'Wacht',scheduled:'Gepland',running:'Aan het werk',error:'Controle nodig',paused:'Gepauzeerd',done:'Afgerond',queued:'In wachtrij',stale:'Status verouderd',stopped:'Gestopt'};
const time=s=>Date.parse(s)||0;
const jobRole={search:'lead',research:'research',contact:'sales',opportunity:'sales',followup:'sales',workflow:'triage'};
export function statusRows(data,now=Date.now()){
 const {team,runs,jobs=[],offline}=data;
 return stations.map(([id,name,role],index)=>{
  let state='unknown',last,next,detail='Nog geen uitvoering ontvangen.',error='',start;
  const a=team?.agents?.find(x=>x.id===id);
  if(index>=7){
   const extra=data.extra?.find(x=>x.id===id);
   if(extra){
    last=extra.last_finished;start=extra.last_started;next=extra.status==='paused'?null:extra.next_run;
    state=Object.hasOwn(names,extra.status)?extra.status:'unknown';
    if(state==='done'&&!time(last))state='unknown';
    detail=extra.step||role;
   }
  }else if(a){
   last=a.last_finished;next=a.enabled?a.next_run:null;start=a.last_started;
   state=!a.enabled?'paused':a.status==='running'?'running':a.status==='error'?'error':next?'scheduled':time(last)?'done':'waiting';
   detail=a.step||role;error=a.error||'';
  }else if(id==='lead'&&team?.lead){
   const l=team.lead;
   last=l.last_run;next=l.enabled?l.next_run:null;
   state=!l.enabled?'paused':/mislukt|failed|fout/i.test(l.note)?'error':'scheduled';
   detail=l.note||role;
  }else if(id==='monitor'&&team?.monitor?.length){
   const latest=new Map();
   for(const m of team.monitor)if(!latest.has(m.url))latest.set(m.url,m);
   const failures=[...latest.values()].filter(m=>!m.ok).length;
   last=team.monitor[0].checked_at;
   state=failures?'error':now-time(last)>7200000?'stale':'done';
   detail=failures?failures+' van '+latest.size+' gecontroleerde websites vragen aandacht.':latest.size+' websites bereikbaar bij de laatste controles.';
  }else if(id==='contact'&&runs){
   const checks=['gmail','calendar'].map(p=>runs.find(r=>!r.dry_run&&r.provider===p)).filter(Boolean);
   if(checks.length){
    last=checks.map(r=>r.created_at).sort().at(-1);
    state=checks.some(r=>r.status==='error')?'error':checks.length<2||checks.some(r=>now-time(r.created_at)>7200000)?'stale':'done';
    detail=checks.map(r=>(r.provider==='gmail'?'Gmail':'Agenda')+' · '+(r.status==='error'?'controle mislukt':(r.matched||0)+' gekoppeld')).join(' / ');
   }
  }
  const job=jobs.find(j=>jobRole[j.kind]===id);
  if(job&&time(job.updated_at)>=Math.max(time(start),time(last))&&!(state==='paused'&&job.status!=='running')){
   state=({queued:'queued',running:'running',failed:'error',completed:'done',stopped:'stopped'})[job.status]||'unknown';
   start=job.started_at||job.updated_at;
   last=job.finished_at||(!['queued','running'].includes(job.status)?job.updated_at:last);
   detail=job.status==='failed'?'Opdracht mislukt bij deze stap · '+(job.step||role):job.step||role;
   error=job.error||'';
  }
  if((state==='running'||state==='queued')&&(!time(start)||now-time(start)>30*60000||time(start)>now+60000))state='stale';
  if(state==='scheduled'&&time(next)&&now>time(next)+5*60000)state='stale';
  if(state==='scheduled'&&!time(next))state=time(last)?'done':'waiting';
  if(offline||data[index>=7?'extraError':id==='contact'?'contactError':'teamError'])state='stale';
  const record=data.extra?.find(x=>x.id===id);
  if(record?.cadence_minutes&&state==='done'&&time(next)&&now>time(next)+5*60000)state='stale';
  if(['inbox','reply'].includes(id)&&state==='done'&&!next&&now-time(last)>7200000)state='stale';
  if(state==='stale'&&detail==='Nog geen uitvoering ontvangen.')detail='Geen actuele gegevens ontvangen.';
  const review=index>=7?(data.actions||[]).filter(x=>x.agent===id&&!x.resolved).length:(team?.items||[]).filter(i=>i.agent===id&&i.status==='review').length;
  return {id,index,name,person:people[index],department:stations[index][3],role,state,detail,error,last,next,start,review,report:record?.report,cadence:record?.cadence_minutes,checks:record?.checks};
 });
}
