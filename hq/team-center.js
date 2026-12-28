function queueTools(section){
 const tools=document.createElement('div')
 tools.id='review-tools'
 tools.innerHTML='<div class="rq-tabs" role="group" aria-label="Filter resultaten"></div><input type="search" placeholder="Zoek in resultaten…" aria-label="Zoek in resultaten"><select aria-label="Soort resultaat"><option value="">Alle soorten</option></select><button type="button" class="btn" data-next>Open eerste</button>'
 const list=section.querySelector('#ac-team-items')
 list.before(tools)
 const search=tools.querySelector('input'),kind=tools.querySelector('select'),next=tools.querySelector('[data-next]')
 const more=document.createElement('button')
 more.type='button';more.className='btn';more.textContent='Meer tonen';list.after(more)
 let mode='todo',limit=6,items=[],shown=[]
 const tabs={todo:'Te doen',errors:'Problemen',history:'Historiek',all:'Alles'}
 const group=i=>['failed','uncertain'].includes(i.status)?'errors':i.status==='review'?'todo':'history'
 const labelsByKind={email:'E-mail',campaign:'Campagne',research:'Onderzoek',lead:'Lead',task:'Taak',triage:'Postvak',report:'Rapport'}
 for(const key of Object.keys(tabs)){
  const b=document.createElement('button');b.type='button';b.dataset.filter=key;b.className='btn'
  b.onclick=()=>{for(const box of list.children)if(box.open)box.open=false;mode=key;limit=6;drawQueue()}
  tools.firstElementChild.append(b)
 }
 function drawQueue(){
  const q=search.value.toLowerCase().trim()
  const matches=items.filter(i=>(!kind.value||i.kind===kind.value)&&(!q||i.search.includes(q)))
  for(const b of tools.firstElementChild.children){
   const key=b.dataset.filter
   const title=tabs[key]+' · '+matches.filter(i=>key==='all'||group(i)===key).length
   if(b.textContent!==title)b.textContent=title
   b.setAttribute('aria-pressed',String(mode===key))
  }
  shown=matches.filter(i=>mode==='all'||group(i)===mode)
  const visible=new Set(shown.slice(0,limit).map(i=>i.id))
  for(const box of list.children)box.hidden=!visible.has(box.id.slice(10))&&!box.open
  more.hidden=shown.length<=limit
  next.disabled=!shown.length
  const empty=section.querySelector('#ac-team-empty')
  empty.hidden=shown.length>0
  if(!shown.length)empty.textContent=q||kind.value?'Geen resultaten voor deze selectie.':mode==='todo'?'Geen openstaande controles.':'Geen resultaten in deze selectie.'
 }
 search.oninput=kind.onchange=()=>{limit=6;drawQueue()}
 more.onclick=()=>{limit+=10;drawQueue()}
 next.onclick=()=>{if(!shown.length)return;const box=document.getElementById('team-item-'+shown[0].id);box.open=true;box.querySelector('summary').focus({preventScroll:true});box.scrollIntoView({block:'nearest'})}
 list.addEventListener('toggle',e=>{if(e.target.parentNode===list&&!e.target.open)drawQueue()},true)
 section.updateItems=rows=>{
  items=rows.map(i=>({id:String(i.id),status:i.status,kind:i.kind,search:[i.title,i.subject,i.recipient,i.body].join(' ').toLowerCase()}))
  for(const k of new Set(items.map(i=>i.kind).filter(Boolean)))if(![...kind.options].some(o=>o.value===k))kind.add(new Option(labelsByKind[k]||k,k))
  const ids=new Set(items.map(i=>i.id))
  for(const box of [...list.children])if(!ids.has(box.id.slice(10))){if(!box.open)box.remove();else{box.querySelectorAll('button').forEach(b=>b.disabled=true);box.querySelector('.team-item-status').textContent='Niet meer beschikbaar'}}
  const errors=items.filter(i=>group(i)==='errors').length
  setTeamText('ac-team-count',items.filter(i=>group(i)==='todo').length+' te controleren'+(errors?' · '+errors+' problemen':''))
  drawQueue()
 }
}

let requestId=0;
const escapeTeam=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const teamDate=s=>s?new Date(s).toLocaleString('nl-BE',{timeZone:'Europe/Brussels'}):'Nog niet uitgevoerd';
const labels={review:'Jouw controle nodig',approved:'Goedgekeurd · wacht op verzending',sending:'Wordt verstuurd',sent:'Verzenddienst heeft mail aanvaard',rejected:'Afgewezen',done:'Bekeken / afgerond',failed:'Verzending mislukt',uncertain:'Verzending onzeker · controleren'};
async function teamApi(body){const r=body.action==='status'?await window.MarleoAlerts.team():await sb.functions.invoke('hq-team',{body});if(r.error||!r.data?.ok)throw Error(r.data?.error||'Agentteam niet bereikbaar');return r.data;}
function setTeamText(id,text){const e=document.getElementById(id);if(e&&e.textContent!==text)e.textContent=text;}
function message(text){setTeamText('ac-team-message',text);}
export function renderTeamExtras(){const page=document.querySelector('.ac-page');if(!page||document.getElementById('ac-team-queue'))return;
 const section=document.createElement('details');section.className='ac-card';section.id='ac-team-queue';section.innerHTML='<summary><strong>Werkvoorraad &amp; goedkeuringen</strong><span id="ac-team-count" class="ac-team-count" role="status">Status ophalen…</span><span class="ac-team-toggle">Werkvoorraad openen</span></summary><div class="ac-team-body"><p>Onderzoek en concepten zijn geen verzonden berichten. Open een item om het te controleren. Een mail wordt pas verzonden na de knop “Goedkeuren en versturen”.</p><div id="ac-team-message" role="status"></div><div id="ac-team-stats"></div><p id="ac-team-empty" role="status" hidden></p><div id="ac-team-items"></div></div>';
 section.addEventListener('toggle',()=>{section.querySelector('.ac-team-toggle').textContent=section.open?'Werkvoorraad sluiten':'Werkvoorraad openen';});
 page.querySelector('.ac-workfloor').before(section);section.open=true;queueTools(section);
}
export async function refreshTeam(){
 renderTeamExtras();if(!document.querySelector('.ac-page'))return;
 const page=document.querySelector('.ac-page'),seq=++requestId;try{const d=await teamApi({action:'status'});if(!page.isConnected||seq!==requestId)return;
 page.setCloud({team:d,teamError:false});
 const cards=[...document.querySelectorAll('.ac-station')];
 function card(i,state,label,detail){const el=cards[i];if(!el)return;el.dataset.state=state;el.querySelector('.ac-state').textContent=label;let info=el.querySelector('.ac-real-status');if(!info){info=document.createElement('div');info.className='ac-real-status';el.querySelector('.ac-station-detail').replaceChildren(info);}info.textContent=detail;}
 for(const [id,index] of Object.entries({research:2,sales:3,marketing:4,triage:6})){
  if(!d.agents.some(a=>a.id===id)){
   card(index,'waiting','Geen status','Nog geen bevestigde uitvoering ontvangen.');
   cards[index]?.querySelector('.ac-team-actions')?.remove();
  }
 }
 if(!d.lead)card(1,'waiting','Geen status','Nog geen bevestigde uitvoering ontvangen.');
 else {
 const freshLead=d.lead?.last_tick&&Date.now()-Date.parse(d.lead.last_tick)<20*60000;
 const leadFailed=d.lead.enabled&&/mislukt|failed|fout/i.test(d.lead.note||'');
 card(1,leadFailed?'error':d.lead.enabled&&freshLead?'ready':'waiting',leadFailed?'Laatste zoekronde mislukt':d.lead.enabled?d.lead.next_run?'Volgende zoekronde gepland':freshLead?'Recent gecontroleerd':'Geen recente controle':'Gepauzeerd','Laatste ronde: '+teamDate(d.lead.last_run)+' · Volgende: '+teamDate(d.lead.next_run)+' · '+(d.lead.note||'')+(d.lead.monthly_limit?' · Zoekbudget '+(d.lead.attempts||0)+'/'+d.lead.monthly_limit+'.':''));
 }
 const positions={research:2,sales:3,marketing:4,triage:6};
 for(const a of d.agents){
  const i=positions[a.id];if(!Number.isInteger(i))continue;
  const running=a.status==='running',late=running?!(Date.now()-Date.parse(a.last_started)<1800000):a.next_run&&Date.now()-Date.parse(a.next_run)>300000;
  const state=!a.enabled?'waiting':a.status==='error'?'error':late?'waiting':running?'running':a.last_finished?'ready':'waiting';
  const label=!a.enabled?'Gepauzeerd':state==='error'?'Controle nodig':late?'Status verouderd':running?'Aan het werk':a.next_run?'Gepland':a.last_finished?'Afgerond':'Wacht';
  card(i,state,label,(a.step||'')+' · Laatste uitvoering '+teamDate(a.last_finished)+(a.enabled&&a.next_run?' · Volgende '+teamDate(a.next_run):'')+(a.error?' · '+a.error:''));
  const el=cards[i];if(!el)continue;let actions=el.querySelector('.ac-team-actions');if(!actions){actions=document.createElement('div');actions.className='ac-team-actions';actions.innerHTML='<button class="btn subtle" data-team-run="'+a.id+'">Nu uitvoeren</button> <button class="btn subtle" data-team-pause="'+a.id+'"></button>';el.querySelector('.ac-station-detail').append(actions);}
  const run=actions.querySelector('[data-team-run]'),pause=actions.querySelector('[data-team-pause]');run.disabled=a.status==='running'||!a.enabled;pause.disabled=false;pause.textContent=a.enabled?'Pauzeren':'Hervatten';
  run.onclick=async()=>{run.disabled=true;try{const r=await teamApi({action:'run',agent:a.id});message(r.started?'Agent gestart; resultaten verschijnen hier.':'Er loopt al een uitvoering.');await refreshTeam();}catch(e){message(e.message);run.disabled=false;}};
  pause.onclick=async()=>{pause.disabled=true;try{await teamApi({action:'configure',agent:a.id,enabled:!a.enabled});await refreshTeam();}catch(e){message(e.message);}finally{pause.disabled=false;}};
 }
 const latest=new Map();for(const m of d.monitor)if(!latest.has(m.url))latest.set(m.url,m);const monitors=[...latest.values()],bad=monitors.filter(m=>!m.ok),stale=monitors.some(m=>Date.now()-Date.parse(m.checked_at)>2*3600000);
 card(5,bad.length?'error':monitors.length&&!stale?'ready':'waiting',bad.length?bad.length+' website(s) vragen controle':monitors.length&&!stale?'Uurcontrole actief':'Geen recente websitecontrole',monitors.map(m=>m.url+' · '+(m.ok?'Bereikbaar':m.error||'Fout')+' · '+teamDate(m.checked_at)).join('\n'));
 const reviewCount=d.items.filter(i=>i.status==='review').length;
 setTeamText('ac-team-count',reviewCount+' te controleren');
 setTeamText('ac-team-stats',reviewCount+' items wachten op jouw controle · '+d.items.filter(i=>i.status==='sent').length+' mails door verzenddienst aanvaard · '+(d.senderConfigured?'Verzenddienst beschikbaar':'Verzenddienst ontbreekt')+' · Openstaande taken: '+(d.operations.counts?.tasks??'onbekend'));
 const list=document.getElementById('ac-team-items');
 for(const row of d.items){let box=document.getElementById('team-item-'+row.id);if(!box){const item=row;box=document.createElement('details');box.id='team-item-'+item.id;box.className='ac-team-item';box.innerHTML='<summary><strong>'+escapeTeam(item.title)+'</strong><span class="team-item-status"></span><small>'+teamDate(item.created_at)+'</small></summary><div class="team-item-content"></div>';list.append(box);box.ontoggle=()=>{if(!box.open||box.dataset.built)return;box.dataset.built='1';const item=box.current;
  const content=box.querySelector('.team-item-content');
  if(item.kind==='email'){content.innerHTML='<label>Ontvanger<input data-field="recipient" type="email" value="'+escapeTeam(item.recipient)+'"></label><label>Onderwerp<input data-field="subject" value="'+escapeTeam(item.subject)+'"></label><label>Bericht<textarea data-field="body" rows="12">'+escapeTeam(item.body)+'</textarea></label><p>'+escapeTeam(item.detail?.warning||'Controleer de doelgroep, informatie en contactstatus.')+'</p><button class="btn" data-approve>Goedkeuren en versturen</button> ';}
  else{content.innerHTML='<pre>'+escapeTeam(item.body||'')+'</pre>'+(item.detail?.gmailUrl?'<a target="_blank" rel="noopener" href="'+escapeTeam(item.detail.gmailUrl)+'">Oorspronkelijke mail zoeken in Gmail ↗</a>':'')+(item.detail?.warning?'<p>'+escapeTeam(item.detail.warning)+'</p>':'')+'<button class="btn subtle" data-done>Bekeken / afgerond</button> ';}
  content.insertAdjacentHTML('beforeend','<button class="btn subtle" data-reject>Afwijzen</button><p class="team-item-error" role="status"></p>');
  const decide=async(decision)=>{if(box.busy||box.current.status!=='review')return;box.busy=true;const buttons=[...content.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);try{const body={action:'review',id:item.id,decision};for(const e of content.querySelectorAll('[data-field]'))body[e.dataset.field]=e.value;await teamApi(body);box.open=false;message(decision==='approve'?'Goedgekeurd. De verzenddienst wordt aangeroepen; de status wordt bijgewerkt.':'Keuze opgeslagen.');await refreshTeam();}catch(e){content.querySelector('.team-item-error').textContent=e.message;box.busy=false;buttons.forEach(b=>b.disabled=false);box.sync();}};
  content.querySelector('[data-approve]')?.addEventListener('click',()=>decide('approve'));content.querySelector('[data-done]')?.addEventListener('click',()=>decide('done'));content.querySelector('[data-reject]').onclick=()=>decide('reject');
  if(item.kind==='campaign'){const form=document.createElement('details');form.innerHTML='<summary>Maak een campagnemail voor een ontvanger</summary><p>Kies een passend publiek. Neem geen onbevestigde claims over. Dit bewaart eerst een concept.</p><label>Ontvanger<input type="email" data-campaign="recipient"></label><label>Onderwerp<input data-campaign="subject"></label><label>Definitieve mailtekst<textarea rows="10" data-campaign="body"></textarea></label><button class="btn subtle">Mailconcept bewaren</button>';content.append(form);form.querySelector('button').onclick=async ev=>{ev.target.disabled=true;try{const body={action:'campaign_email',id:item.id};for(const e of form.querySelectorAll('[data-campaign]'))body[e.dataset.campaign]=e.value;await teamApi(body);message('Campagnemail bewaard. Controleer en verstuur het nieuwe item in de werkvoorraad.');await refreshTeam();}catch(e){message(e.message);}finally{ev.target.disabled=false;}};}
 box.sync();};box.sync=()=>{const item=box.current;const error=box.querySelector('.team-item-error');if(error)error.textContent=item.error||'';
 for(const b of box.querySelectorAll('[data-approve],[data-reject],[data-done]'))b.disabled=item.status!=='review'||box.busy;};}
 if(box.current&&box.current.status!==row.status)box.busy=false;box.current=row;box.dataset.status=row.status;box.querySelector('.team-item-status').textContent=labels[row.status]||row.status;box.sync();
 }
 document.getElementById('ac-team-queue').updateItems(d.items);
 page.tryTarget?.();
 }catch(e){if(!page.isConnected||seq!==requestId)return;page.setCloud({teamError:true});setTeamText('ac-team-count','Status niet beschikbaar');message('De laatste controle kon niet worden bijgewerkt.');
 for(const card of page.querySelectorAll('.ac-station:not([data-agent=contact])')){
  card.dataset.state='waiting';card.querySelector('.ac-state').textContent='Status niet beschikbaar';
  card.querySelectorAll('.ac-team-actions button').forEach(b=>b.disabled=true);
 }}
}
const style=document.createElement('style');style.textContent='.ac-team-item{border-top:1px solid #d5dce7;padding:18px 0}.ac-team-item summary{display:flex;flex-wrap:wrap;gap:12px;cursor:pointer;min-height:44px;align-items:center}.ac-team-item summary strong{flex:1;min-width:180px}.team-item-status{background:#edf1f8;padding:5px 10px;border-radius:20px;font-size:12px;color:#31415b}.team-item-content{padding-top:18px}.team-item-content pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;line-height:1.65;color:#223047}.team-item-content label{display:block;color:#223047;margin:10px 0}.team-item-content textarea,.team-item-content input{display:block;width:100%;padding:12px;border:1px solid #b7c3d4;border-radius:10px;background:#fff!important;color:#223047!important;font:inherit}.ac-real-status{white-space:pre-line;font-size:13px;line-height:1.6;color:#526079}.ac-team-actions{margin-top:16px;display:flex;gap:8px;flex-wrap:wrap}.ac-station[data-state=running] .ac-screen{animation:teamPulse 1.5s ease-in-out infinite}@keyframes teamPulse{50%{box-shadow:0 0 20px #de3b7944}}@media(prefers-reduced-motion:reduce){.ac-station[data-state=running] .ac-screen{animation:none}}';document.head.append(style);

const queueStyle=document.createElement('style')
queueStyle.textContent=`@layer hqQueue{
#mainArea #ac-team-queue{padding:clamp(14px,2vw,26px)!important;margin:16px 0!important}
#mainArea #ac-team-queue [hidden]{display:none!important}
#mainArea #review-tools,#review-tools .rq-tabs{display:flex!important;gap:8px;align-items:center;flex-wrap:wrap;margin:12px 0}
#review-tools .rq-tabs{width:100%;margin:0}
#mainArea #review-tools :is(input,select){flex:1 1 160px!important;min-width:0!important;width:auto!important;min-height:44px!important;padding:10px!important;border-radius:12px!important}
#mainArea #review-tools button[aria-pressed=true]{background:linear-gradient(104deg,#ff982e,#ff578a)!important;color:#09090f!important;-webkit-text-fill-color:#09090f!important}
#mainArea #ac-team-items .ac-team-item{padding:10px 14px!important;margin:7px 0!important;overflow-wrap:anywhere;scroll-margin-top:85px}
#mainArea #ac-team-items summary strong{min-width:min(100%,180px)!important}
#mainArea #ac-team-items summary:after{content:'Bekijk';font-size:13px;font-weight:600}
#mainArea #ac-team-items details[open]>summary:after{content:'Sluit'}
html[data-theme=dark] #mainArea #ac-team-queue :is(pre,label,summary,strong,.ac-team-toggle,.ac-team-count,.team-item-status,#ac-team-stats),html[data-theme=dark] #mainArea .ac-page .ac-real-status{color:#f3eef8!important;-webkit-text-fill-color:currentColor!important}
html[data-theme=dark] #mainArea #ac-team-queue :is(.ac-team-toggle,.ac-team-count,.team-item-status){background:#302638!important;border-radius:10px!important;padding:6px 10px!important}
html[data-theme=dark] #mainArea #ac-team-items [data-status=review] .team-item-status{background:#46301d!important;color:#ffd595!important}
html[data-theme=dark] #mainArea #ac-team-items :is([data-status=failed],[data-status=uncertain]) .team-item-status{background:#502335!important;color:#ffc4d7!important}
#mainArea .ac-page .ac-scene{display:none!important}
#mainArea .ac-page .ac-station summary{padding:16px!important}
#mainArea .ac-page .ac-station summary h3{margin:12px 0 6px!important}
#mainArea .ac-page .ac-station[open] .ac-open{font-size:0!important}
#mainArea .ac-page .ac-station[open] .ac-open:after{content:'Details sluiten';font-size:13px}
@media(max-width:600px){#review-tools .rq-tabs button{flex:1 1 42%;min-height:44px}#mainArea #ac-team-items summary strong{flex-basis:100%!important}}
@media(prefers-reduced-motion:no-preference){#mainArea .ac-page :is(button,summary){transition:background-color .15s,border-color .15s,box-shadow .15s!important}#mainArea .ac-page .ac-station:hover{border-color:#d67899!important}}
}`
document.head.append(queueStyle)
