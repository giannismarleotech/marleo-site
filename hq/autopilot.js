/* Real cloud schedule and execution state. No simulated staff activity. */
(function(){
const OWNER='77f6201e-8836-46b8-9c7a-0c118c4db61e',allowed=()=>window.CLOUD?.uid===OWNER&&window.SESSION?.role==='admin';
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const when=s=>s?new Date(s).toLocaleString('nl-BE',{timeZone:'Europe/Brussels',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}):'Nog niet gestart';
let office=null,officeHost=null;let cfg=null,jobs=[],busy=false,error='',loading=false,last=0;
async function api(body){const r=await sb.functions.invoke('hq-autopilot',{body});if(r.error||!r.data?.ok)throw Error(r.data?.error||'Planning kon niet worden geladen.');return r.data;}
async function load(){if(loading||!allowed())return;loading=true;try{cfg=await api({action:'status'});error='';last=Date.now();}catch(err){error=err.message;}finally{loading=false;paint();}}
const team=[
 {name:'Lead Scout',steps:['Bedrijven zoeken'],desc:'Zoekt echte bedrijven in België en Europa.',auto:true},
 {name:'Research',steps:['Bedrijfswebsites lezen','Bedrijfsonderzoek','Brononderzoek'],desc:'Leest websites en bewaart controleerbare bronnen.',auto:true},
 {name:'Quality',steps:['Bedrijven selecteren','Bedrijfsdossiers en aanknopingspunten onderzoeken'],desc:'Controleert bedrijfsgegevens en verwijdert dubbele resultaten.',auto:true},
 {name:'Strategist',steps:['AI- & CRM-kansen','Gezamenlijke AI-voorbereiding'],desc:'Bereidt AI- en CRM-kansen voor op dossieropdracht.'},
 {name:'Copywriter',steps:['Contactvoorbereiding'],desc:'Schrijft mailconcepten op dossieropdracht. Versturen blijft apart.'},
 {name:'Follow-up',steps:['Opvolging'],desc:'Bereidt opvolging voor op basis van echte contactnotities.'}
];
const labels={working:'Aan het werk',done:'Afgerond',waiting:'Beschikbaar',unknown:'Update ontbreekt',failed:'Aandacht nodig'};
function station(t){
 const active=jobs.find(j=>['queued','running'].includes(j.status)&&t.steps.includes(j.step));
 const previous=jobs.find(j=>t.steps.includes(j.step)||j.events?.some(v=>t.steps.includes(v.step)));
 const job=active||previous,ev=job?.events?.filter(v=>t.steps.includes(v.step)).at(-1);
 const stale=active&&(!Date.parse(active.updated_at)||Date.now()-Date.parse(active.updated_at)>180000);
 const state=error?'unknown':stale?'unknown':active?'working':job?.status==='failed'&&t.steps.includes(job.step)?'failed':ev?.status==='completed'?'done':'waiting';
 return {...t,job,state,message:active?active.title:ev?.message||t.desc};
}
function paint(){const el=document.getElementById('hq-autopilot-office');if(!el||!allowed())return;
const focused=document.activeElement?.closest('#hq-autopilot-office')?document.activeElement:null,focusId=focused?.id,focusStation=focused?.dataset?.station;
const running=jobs.find(j=>['queued','running'].includes(j.status)),stale=running&&Date.now()-Date.parse(running.updated_at)>180000;
const stations=team.map(station);
const latest=jobs.find(j=>j.title?.startsWith('Automatische zoekronde'));
const preserved=el.querySelector('.ap-floor');preserved?.remove();
el.innerHTML='<div class="ap-heading"><div><p class="cc-kicker">MARLEO / DIGITAAL KANTOOR</p><h2>Je AI-team op de werkvloer</h2><p>Dagelijks een zoekronde · afwisselend websiteklanten en grote bedrijven in Europa</p></div><button class="btn '+(cfg?.enabled?'subtle':'')+'" id="ap-toggle" '+(!cfg||busy?'disabled':'')+'>'+(busy?'Opslaan…':cfg?.enabled?'Automatisering pauzeren':'Automatisering starten')+'</button></div>'+
'<div class="ap-schedule"><span><b>'+(!cfg?'Status onbekend':cfg.enabled?'Planning actief':'Planning gepauzeerd')+'</b><small>'+(error?e(error):e(cfg?.note||'Planning laden…'))+'</small></span><span><b>'+e(cfg?.enabled?when(cfg.nextRun):'Geen geplande uitvoering')+'</b><small>Volgende ronde · Belgische tijd</small></span><span><b>'+e(cfg?cfg.attempts+' / '+cfg.monthlyLimit:'—')+'</b><small>Automatische zoekaanvragen deze maand</small></span></div>'+
'<div id="ap-floor-slot"></div><div class="ap-desks">'+stations.map((t,i)=>'<button type="button" class="ap-desk '+t.state+'" data-station="'+i+'"><small>'+String(i+1).padStart(2,'0')+' / '+(t.auto?'AUTOMATISCHE ZOEKRONDE':'OP DOSSIEROPDRACHT')+'</small><h3>'+e(t.name)+'</h3><strong class="ap-status">'+labels[t.state]+'</strong><p>'+e(t.message)+'</p><span class="ap-detail">'+(t.job?'Bekijk opdracht en bronnen':'Nog geen opdracht')+'</span></button>').join('')+'</div>'+
'<div class="ap-bottom"><div><h3>Wat gebeurt er nu?</h3><p>'+e(stale?'De cloudwerker heeft te lang geen update gemeld. Deze uitvoering wordt gecontroleerd.':running?running.step+' · '+running.title:cfg?.enabled?'Wacht op de volgende geplande ronde. Je mag HQ sluiten.':'De automatische zoekrondes staan stil.')+'</p>'+(running?.events?.length?'<ol>'+running.events.slice(-3).map(v=>'<li><time>'+when(v.at)+'</time> '+e(v.step)+' — '+e(v.message||v.status)+'</li>').join('')+'</ol>':'')+'</div><div><h3>Laatste automatische ronde</h3><p>'+e(latest?latest.title:'Nog geen automatische ronde geregistreerd.')+'</p>'+(latest?'<button class="btn subtle sm" id="ap-result">Resultaten en bronbewijs bekijken</button>':'')+'</div></div>'+
'<p class="hint">Maximaal 600 automatische zoekaanvragen per kalendermaand. Handmatige zoekopdrachten gebruiken daarnaast providerquota. Geen automatische e-mails of betaalde upgrade. Fouten en lege resultaten blijven zichtbaar; een kandidaat is nog geen geïnteresseerde klant.</p>';
el.querySelector('#ap-toggle').onclick=async()=>{if(busy||!cfg)return;busy=true;paint();try{cfg=await api({action:'configure',enabled:!cfg.enabled});error='';}catch(err){error=err.message;}finally{busy=false;paint();}};
el.querySelectorAll('[data-station]').forEach(button=>{const t=stations[Number(button.dataset.station)];button.disabled=!t.job;button.onclick=()=>window.MarleoControl?.openJob(t.job.id);});
el.querySelector('#ap-result')?.addEventListener('click',()=>window.MarleoControl?.openJob(latest.id));

const slot=el.querySelector('#ap-floor-slot');if(preserved)slot.append(preserved);else{office?.dispose();office=null;slot.innerHTML='<div class="ap-floor ap-floor-real"><div class="ap-floor-label"><span>LIVE WERKVLOER</span><span>6 SPECIALISTEN · CLOUDSTATUS</span></div><div id="ap-3d-host" class="ap-3d-host"><p class="ap-3d-loading">Werkvloer laden…</p></div><div class="ap-3d-tools"><span>Sleep om te draaien · klik op een agent voor zijn opdracht</span><div><button id="ap-motion">Beweging pauzeren</button><button id="ap-reset">Camera herstellen</button></div></div></div>';officeHost=el.querySelector('#ap-3d-host');const host=officeHost;import('./office-scene.js?v=20261208-growth1').then(({createOffice})=>{if(host!==officeHost||!host.isConnected)return;host.replaceChildren();office=createOffice(host,id=>window.MarleoControl?.openJob(id));office.update(team.map(station));}).catch(()=>{if(host.isConnected)host.innerHTML='<p class="ap-3d-loading">3D kon niet laden. De echte agentstatussen staan hieronder.</p>';});}
office?.update(stations);el.querySelector('#ap-motion').onclick=ev=>{if(office)ev.target.textContent=office.toggleMotion()?'Beweging pauzeren':'Beweging hervatten';};el.querySelector('#ap-reset').onclick=()=>office?.reset();
if(focusId)el.querySelector('#'+focusId)?.focus({preventScroll:true});else if(focusStation!==undefined)el.querySelector('[data-station="'+focusStation+'"]')?.focus({preventScroll:true});
}
function mount(){if(!allowed()||window.VIEW!=='controlcenter')return;let el=document.getElementById('hq-autopilot-office');if(!el){const anchor=document.getElementById('gh-office-anchor')||document.querySelector('.cc-quick-nav');if(!anchor)return;el=document.createElement('section');el.id='hq-autopilot-office';el.className='cc-panel ap-office';anchor.after(el);}paint();if(Date.now()-last>30000)load();}
const style=document.createElement('link');style.rel='stylesheet';style.href='autopilot.css?v=20261208-growth1';document.head.append(style);
window.MarleoAutopilot={mount,dispose:()=>{office?.dispose();office=null;officeHost=null;},progress:rows=>{jobs=rows;mount();paint();}};
setInterval(()=>{if(allowed()&&window.VIEW==='controlcenter'&&!document.hidden)load();else if(!allowed()){cfg=null;jobs=[];last=0;}},30000);
})();

