import {monthlyGoal,brusselsDate} from './monthly-goal-core.mjs?v=20261208';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>new Intl.NumberFormat('nl-BE',{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(n);
export function overviewData(data={},jobs=[],today=brusselsDate()){
 const deals=Array.isArray(data.deals)?data.deals:[],open=deals.filter(d=>!['gewonnen','verloren'].includes(d.stage));
 const target=Number(data.settings?.monthlyGoals?.[today.slice(0,7)]);
 const goal=monthlyGoal(data.invoices,today.slice(0,7),Number.isFinite(target)&&target>0?target:25000,today);
 const amount=d=>Number.isFinite(Number(d.value))&&Number(d.value)>0?Number(d.value):0;
 const stages=[['nieuw','Nieuw'],['gecontacteerd','Gecontacteerd'],['gesprek','In gesprek'],['demo','Demo'],['offerte','Offerte']];
 const seen=new Set(),contacts=[];
 for(const d of deals)for(const e of d.contactEvents||[]){
  if(e.status!=='sent'||e.direction==='in'||!e.at||!Number.isFinite(Date.parse(e.at)))continue;
  const key=e.id||[d.id,e.at,e.channel].join(':');if(seen.has(key))continue;seen.add(key);contacts.push({...e,day:brusselsDate(new Date(e.at))});
 }
 const days=Array.from({length:7},(_,i)=>{const date=new Date(today+'T12:00:00Z');date.setUTCDate(date.getUTCDate()-6+i);const day=brusselsDate(date);return {day,count:contacts.filter(e=>e.day===day).length};});
 return {goal,open,total:open.reduce((n,d)=>n+amount(d),0),missing:open.filter(d=>!amount(d)).length,
 tasks:(data.tasks||[]).filter(t=>!t.done).sort((a,b)=>String(a.due||'9999').localeCompare(String(b.due||'9999'))),
 due:open.filter(d=>d.follow&&d.follow<=today).sort((a,b)=>String(a.follow).localeCompare(String(b.follow))),
 stages:stages.map(([id,label])=>({label,count:open.filter(d=>(d.stage||'nieuw')===id).length})),
 days,contactsToday:contacts.filter(e=>e.day===today).length,
 running:jobs.filter(j=>j.status==='running').length,queued:jobs.filter(j=>j.status==='queued').length,failed:jobs.filter(j=>j.status==='failed').length};
}
function openSection(id){const el=document.getElementById(id);if(!el)return;el.open=true;el.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});window.dispatchEvent(new Event('resize'));}
export function renderOverview(jobs=[],loaded=false,error=''){
 const parent=document.querySelector('.cc-workspace');if(!parent)return;
 let root=document.getElementById('marleo-overview');if(!root){root=document.createElement('section');root.id='marleo-overview';root.setAttribute('aria-label','Jouw bedrijf in één overzicht');parent.prepend(root);}
 const today=brusselsDate(),s=overviewData(window.DATA||{},jobs,today),g=s.goal;
 const percent=Math.max(0,Math.min(100,g.percent));
 const actions=[...s.due.map(d=>({label:d.naam||'Bedrijfsdossier',hint:'Opvolging · '+d.follow,deal:d.id})),...s.tasks.map(t=>({label:t.title||'Open taak',hint:t.due?'Gepland · '+t.due:'Nog geen datum',route:'tasks'}))].slice(0,4);
 const peak=Math.max(1,...s.days.map(d=>d.count));
 const html=`<header class="mo-welcome"><div><p>MARLEO HQ · JOUW WERKPLEK</p><h1>Overzicht. Focus. Vooruit.</h1><span>${esc(new Date(today+'T12:00:00Z').toLocaleDateString('nl-BE',{weekday:'long',day:'numeric',month:'long'}))}</span></div><button class="btn" data-mo-route="websiteleads">+ Nieuwe klanten zoeken</button></header>
 <button class="mo-command" data-mo-search><span class="mo-command-icon">⌕</span><span><b>Waar wil je aan werken?</b><small>Zoek een klant, factuur of onderdeel in HQ</small></span><span aria-hidden="true">→</span></button>
 <div class="mo-grid">
 <article class="mo-card mo-today"><header><h2>Vandaag doen</h2><button data-mo-route="tasks">Alle taken →</button></header><p class="mo-caption">${s.due.length} opvolgingen aan de beurt · ${s.tasks.length} open taken</p><div class="mo-todos">${actions.length?actions.map(a=>`<button ${a.deal?'data-mo-deal="'+esc(a.deal)+'"':'data-mo-route="tasks"'}><span class="mo-dot"></span><span><b>${esc(a.label)}</b><small>${esc(a.hint)}</small></span><span aria-hidden="true">→</span></button>`).join(''):'<p class="mo-empty">Geen geplande opvolgingen voor vandaag. Open je pipeline en bepaal je volgende stap.</p>'}</div><button class="mo-bottom-link" data-mo-route="pipeline">Bekijk alle bedrijven →</button></article>
 <article class="mo-card"><header><h2>Maanddoel</h2><button data-mo-route="goals" aria-label="Doelen openen">→</button></header><span class="mo-big">${money(g.achieved)}</span><p class="mo-caption">Omzet excl. btw · doel ${money(g.target)}</p><progress value="${percent}" max="100" aria-label="Voortgang maanddoel"></progress><p class="mo-caption">${money(g.remaining)} te gaan</p><b>${money(g.daily||0)} per dag nodig</b></article>
 <article class="mo-card mo-progress"><header><h2>Jouw voortgang</h2><button data-mo-route="goals" aria-label="Berekening maanddoel bekijken">→</button></header><div class="mo-ring" style="--progress:${percent}%" role="img" aria-label="${Math.round(g.percent)} procent van maanddoel"><span><b>${Math.round(g.percent)}%</b><small>van je maanddoel</small></span></div><p class="mo-caption">Gebaseerd op geregistreerde facturen</p></article>
 <article class="mo-card mo-pipeline"><header><h2>Open pipeline</h2><button data-mo-route="pipeline">Alles bekijken →</button></header><span class="mo-big">${money(s.total)}</span><p class="mo-caption">${s.open.length} open dossiers · potentieel, geen omzet</p><div class="mo-stages">${s.stages.map(x=>`<div><span>${x.label}</span><b>${x.count}</b></div>`).join('')}</div><small>${s.missing} dossiers zonder bedrag</small></article>
 <article class="mo-card"><header><h2>Contactactiviteit</h2><button data-mo-route="pipeline" aria-label="Contactregistraties openen">→</button></header><div class="mo-activity-total"><b>${s.contactsToday}</b><span>verstuurd vandaag</span></div><div class="mo-bars" role="img" aria-label="${esc(s.days.map(d=>d.day+': '+d.count+' verstuurd').join(', '))}">${s.days.map(d=>`<div><span>${d.count}</span><i style="height:${Math.max(3,62*d.count/peak)}px"></i><small>${esc(new Date(d.day+'T12:00:00Z').toLocaleDateString('nl-BE',{weekday:'short'}))}</small></div>`).join('')}</div><p class="mo-caption">Laatste 7 dagen · bevestigde registraties</p></article>
 <article class="mo-card"><header><h2>AI-team</h2><button data-mo-section="cc-office-section">Werkvloer →</button></header><div class="mo-activity-total"><b>${loaded?s.running:'—'}</b><span>opdrachten actief</span></div><p class="mo-caption">${error?'Status kon niet worden bijgewerkt.':loaded?s.queued+' in wachtrij · '+s.failed+' met een fout':'Status wordt opgehaald…'}</p><div class="mo-agent-state"><span class="mo-dot"></span>${error?'Controle nodig':!loaded?'Verbinden…':s.running?'Je agents zijn bezig':s.queued?'Opdrachten wachten op uitvoering':'Klaar voor een opdracht'}</div><button class="mo-bottom-link" data-mo-section="mo-diagnostics">Opdrachten & controles →</button></article>
 <article class="mo-card mo-shortcuts"><header><h2>Snel naar</h2><span class="mo-caption">Jouw dagelijkse werk</span></header><div><button data-mo-section="mo-prospects"><b>Prospects</b><small>Bedrijven & dossiers →</small></button><button data-mo-route="leadfinder"><b>Grote bedrijven</b><small>Nieuwe kansen zoeken →</small></button><button data-mo-route="customers"><b>Klanten</b><small>Bestaande relaties →</small></button><button data-mo-route="portals"><b>Klantenportalen</b><small>Projecten & toegang →</small></button></div></article>
 </div>`;
 if(root._html===html)return;root._html=html;root.innerHTML=html;
 root.querySelectorAll('[data-mo-route]').forEach(b=>b.onclick=()=>window.go(b.dataset.moRoute));
 root.querySelectorAll('[data-mo-deal]').forEach(b=>b.onclick=()=>window.vDeal(b.dataset.moDeal));
 root.querySelectorAll('[data-mo-section]').forEach(b=>b.onclick=()=>openSection(b.dataset.moSection));
 root.querySelector('[data-mo-search]').onclick=()=>window.gSearchOpen?.();
}

const style=document.createElement('link');style.rel='stylesheet';style.href=new URL('./dashboard-overview.css?v=20261209-cards2',import.meta.url).href;document.head.append(style);
