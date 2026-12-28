import {contactState,dealAmount,pipelineSummary,matchesPipeline,geography,dealService,contactEvidence,regionalSummary} from './sales-board-core.mjs?v=20261211-regions13';
import {esc,money,day} from './studio-core.mjs?v=20261211-1';
const phases=[['nieuw','Nieuw'],['gecontacteerd','Gecontacteerd'],['gesprek','In gesprek'],['demo','Demo / voorstel'],['offerte','Offerte'],['gewonnen','Gewonnen'],['verloren','Verloren']];
const state={q:'',service:'all',pane:'deals',region:'',city:'',from:'',to:'',scope:'open',activity:'all',sort:'follow',mode:'list',filtersOpen:false,phase:'nieuw',limits:{},collapsed:{}};
let reportRenderer,municipalities=[],geoLoaded=false;
const serviceLabels={all:'Alle diensten',web:'Websiteklanten',it:'IT-beheer',crm:'CRM',ai:'AI',unknown:'Dienst niet ingevuld'};
const date=s=>s?new Date(s).toLocaleString('nl-BE',{timeZone:'Europe/Brussels',dateStyle:'medium',timeStyle:'short'}):'Geen geregistreerd contact';
const geo=d=>geography(d,municipalities);
let evidenceCache=new WeakMap();
const evidence=d=>{if(!evidenceCache.has(d))evidenceCache.set(d,contactEvidence(d,state.from,state.to));return evidenceCache.get(d);};
const safeLink=s=>{try{const u=new URL(/^https?:\/\//i.test(s)?s:'https://'+s);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:'';}catch{return '';}};
const extraStyle=document.createElement('link');extraStyle.rel='stylesheet';extraStyle.href=new URL('./sales-regions.css?v=20261211-regions13',import.meta.url).href;document.head.append(extraStyle);
function baseRows(){return rows().filter(d=>(state.service==='all'||dealService(d)===state.service)&&(!state.q||matchesPipeline(d,state.q))&&(state.scope==='all'||(state.scope==='open'?!['gewonnen','verloren'].includes(d.stage):d.stage===state.scope)));}
function proof(d){const c=evidence(d);return c.contacted?(c.provider?'Verzending geregistreerd':'Door jou bevestigd'):c.replies.length?'Antwoord ontvangen':c.pending.length?'Alleen contactvenster geopend':c.legacy?'Oude status · geen verzendbewijs':c.out.length?'Contact buiten gekozen periode':'Geen uitgaand contact geregistreerd';}
function overview(id){const d=rows().find(x=>x.id===id);if(!d)return;const g=geo(d),c=contactEvidence(d),url=safeLink(d.website||d.url||''),demo=safeLink(d.demoUrl||d.demoLink||'');
 const fields=[['Dienst',serviceLabels[dealService(d)]],['Gemeente',g.city],['Regio',g.region],['Land',g.country],['Contactpersoon',d.contact],['E-mailadres',d.email],['Telefoon',d.tel],['Bron',d.bron||d.info?.source],['Fase',phases.find(x=>x[0]===(d.stage||'nieuw'))?.[1]],['Opvolgdatum',d.follow],['Volgende actie',d.volgendeActie],['Laatste uitgaande contact',c.last?date(c.last.at)+' · '+(c.last.status==='confirmed'?'door jou bevestigd':c.last.channel):'Geen verzendregistratie']];
 const observations=Array.isArray(d.sit)?d.sit.map(v=>({geen:'Geen website geregistreerd',oud:'Verouderde website',mobiel:'Mobiele weergave controleren',traag:'Laadsnelheid controleren',social:'Alleen sociale media',ok:'Website aanwezig',weinigrev:'Weinig reviews',goedrev:'Goede reviews'}[v]||v)).join(' · '):'';
 window.openM(d.naam||'Bedrijfsdossier',`<div class="sr-dossier"><p>Bedrijfsgegevens, websitekans en contactgeschiedenis op één plek.</p><dl>${fields.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v||'Niet ingevuld')}</dd></div>`).join('')}</dl><h3>Website & voorstel</h3><p>${url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">Website openen ↗</a>`:'Geen website ingevuld'}${demo?` · <a href="${esc(demo)}" target="_blank" rel="noopener noreferrer">Demo / voorstel openen ↗</a>`:''}</p><p>${esc(observations||'Websitebeoordeling nog niet ingevuld')}${d.websiteCheckedAt?' · gecontroleerd '+esc(date(d.websiteCheckedAt)):''}</p><h3>Notities</h3><p class="sr-preserve">${esc([d.note,d.obs].filter(Boolean).join('\n')||'Geen notities')}</p><h3>Contactgeschiedenis (${c.events.length})</h3><p>Een geopend contactvenster is geen verzending. Oude CRM-statussen zonder gebeurtenis blijven apart vermeld.</p>${c.legacy?`<p class="sr-note">Oude CRM-registratie: ${esc(d.laatstContact||d.stage)}. Geen bijbehorend verzendbewijs beschikbaar.</p>`:''}${c.events.length?c.events.map(e=>`<details><summary>${esc(date(e.at))} · ${esc(e.channel)} · ${esc({confirmed:'Door jou bevestigd',opened:'Geopend · niet bevestigd',sent:'Verzonden',delivered:'Afgeleverd',received:'Ontvangen',failed:'Mislukt',not_sent:'Niet verstuurd',read:'Gelezen',scheduled:'Afspraak gepland',cancelled:'Geannuleerd'}[e.status]||e.status)}${e.subject?' · '+esc(e.subject):''}</summary><p>${esc(e.source||'Bron niet ingevuld')} · ${esc(e.address||'')}</p><b>${esc(e.subject||'Bericht')}</b><p class="sr-preserve">${esc(e.text||'Geen berichtinhoud opgeslagen')}</p></details>`).join(''):'<p>Geen contactgebeurtenissen geregistreerd.</p>'}</div>`,`<button class="btn subtle" id="sr-full">Volledig dossier</button><button class="btn" id="sr-edit">Gegevens & opvolging aanpassen</button>`,true);
 document.getElementById('sr-full').onclick=()=>{window.closeM();window.vDeal(id);};document.getElementById('sr-edit').onclick=()=>{window.closeM();window.mDeal(id);};
}
window.MarleoSalesBoard={refresh:()=>{if(window.VIEW==='pipeline'&&document.getElementById('sr-metrics')&&!document.getElementById('mBackdrop')?.classList.contains('open'))paint(true);},state:()=>({...state,limits:{...state.limits},collapsed:{...state.collapsed},leadFilter:{...el('sb-prospects')?.querySelector('#alex-desk')?._state}}),restore:s=>{if(s)Object.assign(state,s,{limits:{...s.limits},collapsed:{...s.collapsed}});}};
const root=()=>document.getElementById('mainArea');
const rows=()=>window.DATA?.deals||[];
let today=day();
const isDue=d=>d.follow&&d.follow<=today&&!['gewonnen','verloren'].includes(d.stage);
const contactLabels={todo:'Nog contacteren',pending:'Verzending bevestigen',contacted:'Gecontacteerd',conversation:'In gesprek',won:'Klant',lost:'Afgesloten'};

let showProspects;
const el=id=>document.getElementById(id);
const option=(items,value)=>items.map(([id,label])=>`<option value="${esc(id)}" ${id===value?'selected':''}>${esc(label)}</option>`).join('');
const filter=(id,label,items=[],value)=>`<label>${label}<select id="${id}">${option(items,value)}</select></label>`;
const num=(n,s,p)=>`${n} ${n===1?s:p}`;
const stat=(label,n)=>`<div><span>${label}</span><strong>${n}</strong></div>`;
const arrow='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="m9 6 6 6-6 6"/></svg>';

function regionPanel(base){
 const summary=regionalSummary(base,municipalities,state.from,state.to);
 el('sr-metrics').innerHTML=stat('Dossiers',base.length)+stat('Gecontacteerd',summary.reduce((a,r)=>a+r.contacted,0))+stat('Antwoord',summary.reduce((a,r)=>a+r.replied,0))+stat('Zonder bewijs',summary.reduce((a,r)=>a+r.unrecorded+r.legacy,0));
 el('sr-regions').innerHTML=summary.map(r=>`<button data-region="${esc(r.region)}">
  <span class="sp-province"><strong>${esc(r.region)}</strong><small>${num(r.total,'dossier','dossiers')}</small></span>
  <span>Gecontacteerd <b>${r.contacted}</b></span><span>Antwoord <b>${r.replied}</b></span>
  <span>Oude status <b>${r.legacy}</b></span><span>Laatste contact <b>${r.last?esc(date(r.last)):'Geen registratie'}</b></span>
  ${arrow}</button>`).join('')||'<p>Geen dossiers gevonden. Pas je zoekterm of filters aan.</p>';
 for(const b of el('sr-regions').querySelectorAll('button'))b.onclick=()=>{
  state.region=b.dataset.region;state.city='';state.activity=el('sb-activity').value='all';state.limits={};showPane('deals');
  el('sp-filter').focus();window.scrollTo({top:0,behavior:'instant'});
 };
 el('sr-geo-note').textContent=geoLoaded?'Regio op basis van de opgeslagen gemeente. Dossiers zonder herkende gemeente blijven zichtbaar.':'Gemeenten laden…';
}
function row(d){
 const g=geo(d),key=contactState(d).key,ev=evidence(d);
 const contact=ev.legacy?'Geen verzendbewijs':contactLabels[key];
 const showDate=d.follow?esc(String(d.follow).replace(/^(\d{4})-(\d\d)-(\d\d)$/,'$3/$2/$1')):'';
 return `<button type="button" class="sp-row" data-open="${esc(d.id)}">
   <span class="sp-name"><strong>${esc(d.naam||'Naam ontbreekt')}</strong><small>${esc(g.city)}${dealService(d)==='unknown'?'':' · '+esc(serviceLabels[dealService(d)])}</small></span>
   <span class="sp-value">${dealAmount(d)?money(dealAmount(d)):'Geen bedrag'}</span>
   <span class="sp-contact"><span class="sp-state" title="${esc(proof(d))}" data-key="${ev.legacy?'legacy':key}">${esc(contact)}</span>${ev.last?`<small>${esc(date(ev.last.at))}</small>`:''}</span>
   <span class="sp-next">${esc(d.volgendeActie||'Actie plannen')}<small class="${isDue(d)?'sp-urgent':''}">${showDate||'Geen datum'}</small></span>
   ${arrow}</button>`;
}
function group(phase,label,deals){
 const limit=state.limits[phase]||30;
 const cards=deals.slice(0,limit).map(row).join('')+(deals.length>limit?`<button class="sp-more" data-more="${phase}">Meer tonen · nog ${deals.length-limit}</button>`:'');
 const cap=`<span class="sp-phase">${label} <small>${deals.length}</small></span><b>${money(deals.reduce((n,d)=>n+dealAmount(d),0))}</b>`;
 if(state.mode==='board')return `<section class="sp-lane ${state.phase===phase?'sp-current':''}" data-phase="${phase}"><header>${cap}</header><div>${cards||'<p>Geen deals in deze fase</p>'}</div></section>`;
 if(!deals.length)return '';
 return `<details class="sp-group" data-stage="${phase}" ${state.collapsed[phase]?'':'open'}>
  <summary>${arrow}${cap}</summary>
  <div class="sp-cols"><span>Bedrijf en plaats</span><span>Waarde</span><span>Contact</span><span>Volgende actie</span></div>
  ${cards}</details>`;
}
function paint(preserve=false){
 if(!el('sales-board'))return;
 const leads=state.pane==='leads',regions=state.pane==='regions';
 if(leads){showProspects?.();return}
 const target=el('sb-results'),oldY=window.scrollY;
 today=day();
 const base=baseRows();
 const places=base.map(geo),cities=new Map(places.filter(g=>!state.region||g.region===state.region).map(g=>[g.cityKey,g.city]));
 el('sr-region').innerHTML=option([['','Alle'],...[...new Set(places.map(g=>g.region))].sort().map(v=>[v,v])],state.region);
 el('sr-city').innerHTML=option([['','Alle'],...[...cities].sort((a,b)=>a[1].localeCompare(b[1],'nl'))],state.city);
 const active=[state.service!=='all',state.scope!=='open',!regions&&state.activity!=='all',!regions&&state.region,!regions&&state.city,!regions&&state.sort!=='follow',state.from||state.to].filter(Boolean).length;
 el('sp-filter').textContent=active?`Filters · ${active}`:'Filters';
 el('sp-filter').classList.toggle('sp-used',active>0);
 const period=state.from||state.to;
 const chips=[state.service!=='all'&&serviceLabels[state.service],state.scope!=='open'&&el('sb-scope').selectedOptions[0].textContent,!regions&&state.activity!=='all'&&el('sb-activity').selectedOptions[0].textContent,!regions&&state.region,!regions&&state.city&&el('sr-city').selectedOptions[0]?.textContent].filter(Boolean);
 el('sp-range').hidden=!period&&!chips.length;
 el('sp-range').textContent=[...chips,period?['Contact',state.from&&'vanaf '+state.from,state.to&&'tot en met '+state.to].filter(Boolean).join(' '):''].filter(Boolean).join(' · ');
 if(regions){regionPanel(base);return}
 evidenceCache=new WeakMap();
 const list=selected(base),all=pipelineSummary(rows()),sum=list.reduce((n,d)=>n+dealAmount(d),0);
 const scopePhases=state.scope==='open'?phases.slice(0,5):state.scope==='all'?phases:phases.filter(p=>p[0]===state.scope);
 if(!scopePhases.some(([key])=>key===state.phase)||!list.some(d=>(d.stage||'nieuw')===state.phase)){
  state.phase=(list[0]?.stage||scopePhases[0][0]);
 }
 const counts=scopePhases.map(([key,label])=>[key,label+' ('+list.filter(d=>(d.stage||'nieuw')===key).length+')']);
 el('sb-mobile-phase').innerHTML=option(counts,state.phase);
 el('sp-phase-switch').hidden=state.mode!=='board'||!list.length;
 const due=rows().filter(isDue).length;
 el('sb-total').innerHTML=stat('Open deals',all.count)+stat('Dealwaarde',money(all.open))+'<button type="button" data-follow aria-label="Alle open deals die vandaag of eerder opvolging vragen" aria-pressed="'+(state.activity==='due')+'"><span>Opvolgen</span><strong>'+due+'</strong></button>';
 el('sp-missing').textContent=all.missing?num(all.missing,'open deal zonder bedrag.','open deals zonder bedrag.'):'';
 el('sb-selection').textContent=`${num(list.length,'deal','deals')} · ${money(sum)}`;
 el('sb-selection').title='Waarde in deze selectie';
 target.className=state.mode==='list'?'sp-list':'sp-grid';
 target.innerHTML=list.length?scopePhases.map(([phase,label])=>group(phase,label,list.filter(d=>(d.stage||'nieuw')===phase))).join(''):
   `<div class="sp-empty"><strong>${rows().length?'Geen passende deals':'Nog geen deals'}</strong><p>${rows().length?'Verander je zoekterm of filters.':'Maak je eerste deal met de knop bovenaan.'}</p>${rows().length?'<button data-reset>Alles tonen</button>':''}</div>`;
 target.querySelectorAll('.sp-group').forEach(g=>g.ontoggle=()=>{if(g.isConnected)state.collapsed[g.dataset.stage]=!g.open});
 if(preserve)window.scrollTo({top:oldY,behavior:'instant'});
}
function showPane(pane){
 state.pane=pane;
 const leads=pane==='leads',regions=pane==='regions';
 el('sales-board').dataset.pane=pane;
 el('sb-prospects').hidden=!leads;el('sp-regular').hidden=leads;
 el('sp-deals').hidden=pane!=='deals';el('sb-total').hidden=pane!=='deals';el('sp-regions').hidden=!regions;
 el('sp-common').hidden=regions;
 for(const b of el('sp-nav').children)b.setAttribute('aria-pressed',String(b.dataset.panel===pane));
 paint();
}
export function renderSalesBoard(prospects){
 if(typeof prospects==='function')showProspects=prospects;
 if(!reportRenderer&&window.rPipeline)reportRenderer=window.rPipeline;
 window.rPipeline=()=>window.VIEW==='contactreports'?renderContactReports():renderSalesBoard();
 const services=Object.entries(serviceLabels).map(([v,l])=>[v,`${l} (${rows().filter(d=>v==='all'||dealService(d)===v).length})`]);
 root().innerHTML=`<div id="sales-board">
   <header class="sp-head"><h1>Pipeline</h1><button id="sb-add">+ Nieuwe deal</button></header>
   <div id="sp-nav" aria-label="Onderdelen verkoop" role="group">
    <button data-panel="deals">Deals</button><button data-panel="leads">Leads</button><button data-panel="regions">Regio’s</button>
   </div>
   <div id="sb-prospects" hidden></div>
   <div id="sp-regular">
    <div id="sb-total" aria-label="Volledige pipeline"></div>
    <div class="sp-tools">
      <label class="sp-query"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 6 6"/></svg><input id="sb-search" type="search" aria-label="Zoek op bedrijf, plaats, telefoon of e-mail" placeholder="Zoek deal…" value="${esc(state.q)}"></label>
      <button id="sp-filter" aria-controls="sp-options" aria-expanded="false">Filters</button>
    </div>
    <div id="sp-options" hidden>
      ${filter('sr-services','Dienst',services,state.service)}
      ${filter('sb-scope','Deals',[['open','Open deals'],['all','Alle deals'],['gewonnen','Gewonnen'],['verloren','Verloren']],state.scope)}
      <div id="sp-common">
       ${filter('sb-activity','Opvolging',[['all','Alles'],['due','Opvolgen'],['todo','Nog contacteren'],['pending','Verzending bevestigen'],['contacted','Bevestigd contact'],['replied','Antwoord ontvangen'],['legacy','Oude status zonder bewijs']],state.activity)}
       ${filter('sb-sort','Sorteren',[['follow','Opvolgdatum'],['value','Hoogste waarde'],['name','Bedrijfsnaam']],state.sort)}
       ${filter('sr-region','Regio')+filter('sr-city','Gemeente')}
      </div>
      <button data-reset>Filters wissen</button>
    </div>
    <div id="sp-range" hidden></div>
    <div id="sp-deals">
     <div class="sp-toolbar"><span id="sb-selection" role="status"></span>
      <div class="sp-switch" role="group" aria-label="Weergave">
      <button data-mode="list">Lijst</button><button data-mode="board">Bord</button></div>
     </div>
     <label id="sp-phase-switch" hidden>Fase<select id="sb-mobile-phase"></select></label>
     <div id="sb-results"></div>
     <p class="sp-note">Bovenaan zie je de potentiële waarde van alle open deals en het aantal dat je vandaag of eerder moest opvolgen. <span id="sp-missing"></span></p>
    </div>
    <section id="sp-regions" hidden>
     <div id="sr-metrics"></div>
     <p>Een dossier telt als gecontacteerd bij een geregistreerde of bevestigde verzending. Een oude status alleen is onvoldoende.</p>
     <div class="sp-dates"><label>Contact vanaf<input type="date" id="sr-from" value="${esc(state.from)}"></label><label>Tot en met<input type="date" id="sr-to" value="${esc(state.to)}"></label><button id="sr-dates-clear">Alle datums</button></div>
     <p id="sr-date-error" role="alert"></p>
     <p>Datums filteren alleen het contact en de antwoorden. Kies een regio om de deals te bekijken.</p>
     <div id="sr-regions"></div><p id="sr-geo-note"></p>
    </section>
   </div>
   <footer class="sp-links"><button id="sb-reports">Contactrapporten</button><button data-route="communication">Communicatie</button><button data-route="agentcenter">Agents</button></footer>
  </div>`;
 if(state.leadFilter)el('sales-board')._wbLeads={...state.leadFilter};
 function modes(){for(const b of root().querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===state.mode))}
 modes();
 el('sp-nav').onclick=e=>{const b=e.target.closest('button[data-panel]');if(b)showPane(b.dataset.panel)};
 function showFilters(open){
  state.filtersOpen=open;
  el('sp-options').hidden=!open;
  el('sp-filter').setAttribute('aria-expanded',String(open));
 }
 showFilters(state.filtersOpen);
 el('sp-filter').onclick=()=>showFilters(!state.filtersOpen);
 root().querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{state.mode=b.dataset.mode;modes();paint()});
 root().querySelectorAll('[data-route]').forEach(b=>b.onclick=()=>window.go(b.dataset.route));
 el('sp-regular').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.open)return overview(b.dataset.open);
  if(b.dataset.more){const id=b.dataset.more;state.limits[id]=(state.limits[id]||30)+30;paint(true);return}
  if(b.hasAttribute('data-reset'))resetFilters(!!b.closest('.sp-empty'));
 };
 function resetFilters(empty,due=false){
   Object.assign(state,{service:'all',region:'',city:'',from:'',to:'',scope:empty?'all':'open',activity:due?'due':'all',sort:'follow',limits:{},collapsed:{}});
   if(empty){state.q='';el('sb-search').value=''}
   for(const [id,key] of [['sr-services','service'],['sb-scope','scope'],['sb-activity','activity'],['sb-sort','sort'],['sr-from','from'],['sr-to','to']])el(id).value=state[key];
   el('sr-date-error').textContent='';paint();
   showFilters(false);
   el('sp-filter').focus();
 }
 el('sb-total').onclick=e=>{
  if(!e.target.closest('[data-follow]'))return;
  const toggle=state.activity!=='due';
  el('sb-search').value=state.q='';
  resetFilters(false,toggle);
  el('sb-total').querySelector('[data-follow]').focus({preventScroll:true});
 };
 el('sb-mobile-phase').onchange=e=>{
  state.phase=e.target.value;
  el('sb-results').querySelectorAll('.sp-lane').forEach(l=>l.classList.toggle('sp-current',l.dataset.phase===state.phase));
 };
 el('sr-services').onchange=e=>{state.service=e.target.value;state.region='';state.city='';state.limits={};paint()};
 document.getElementById('sb-search').oninput=e=>{state.q=e.target.value;state.region='';state.city='';state.limits={};paint();};
 for(const [id,key]of [['sb-scope','scope'],['sb-activity','activity'],['sb-sort','sort']])document.getElementById(id).onchange=e=>{state[key]=e.target.value;if(key==='scope'){state.region='';state.city='';}state.limits={};paint();};
 for(const [id,key]of [['sr-region','region'],['sr-city','city']])document.getElementById(id).onchange=e=>{state[key]=e.target.value;if(key==='region')state.city='';paint();};
 for(const [id,key]of [['sr-from','from'],['sr-to','to']])document.getElementById(id).onchange=e=>{const from=document.getElementById('sr-from').value,to=document.getElementById('sr-to').value;if(from&&to&&from>to){document.getElementById('sr-date-error').textContent='De einddatum moet op of na de begindatum liggen.';return;}document.getElementById('sr-date-error').textContent='';state.from=from;state.to=to;paint();};
 document.getElementById('sr-dates-clear').onclick=()=>{state.from='';state.to='';document.getElementById('sr-from').value='';document.getElementById('sr-to').value='';document.getElementById('sr-date-error').textContent='';paint();};
 if(!geoLoaded)fetch(new URL('./be-municipalities.json',import.meta.url)).then(r=>{if(!r.ok)throw Error('Gemeentes');return r.json();}).then(data=>{municipalities=data.municipalities||[];geoLoaded=true;if(window.VIEW==='pipeline'&&document.getElementById('sr-metrics'))paint(true);}).catch(()=>{if(document.getElementById('sr-geo-note'))document.getElementById('sr-geo-note').textContent='Gemeente-indeling niet beschikbaar. Opgeslagen plaatsen blijven zichtbaar.';});
 document.getElementById('sb-add').onclick=()=>window.mDeal();document.getElementById('sb-reports').onclick=()=>window.go('contactreports');showPane(state.pane);
}
export function renderContactReports(){if(!reportRenderer){renderSalesBoard();}reportRenderer?.();root().querySelector('[data-pw-view="reports"]')?.click();const back=document.createElement('button');back.className='btn subtle';back.textContent='← Terug naar dealbord';back.onclick=()=>window.go('pipeline');root().prepend(back);}
function selected(base){return base.filter(d=>{const g=geo(d),c=evidence(d);return(!state.region||g.region===state.region)&&(!state.city||g.cityKey===state.city)&&(state.activity==='all'||(state.activity==='due'?isDue(d):state.activity==='contacted'?c.contacted:state.activity==='replied'?c.replies.length:state.activity==='legacy'?c.legacy:state.activity==='todo'?!c.out.length&&!c.legacy:state.activity==='pending'?c.pending.length:false));}).sort((a,b)=>state.sort==='value'?dealAmount(b)-dealAmount(a):state.sort==='name'?String(a.naam||'').localeCompare(String(b.naam||''),'nl'):String(a.follow||'9999').localeCompare(String(b.follow||'9999')));}
