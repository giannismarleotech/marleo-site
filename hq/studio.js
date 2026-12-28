import {websiteProposal,mentionsHostingOrDomain,naturalDraft} from './outreach-copy.mjs?v=20261222-wacopy';
import {messageLanguage,attachLanguage} from './whatsapp-language.js?v=20261222-wacopy';

const isWebsite=d=>!['it','crm','ai','large'].includes(d.segment)&&d.alexType!=='crm'&&(['web','website','websites'].includes(d.segment)||d.services?.some?.(s=>/^website\b/i.test(s?.name||s)));
const waNumber=d=>String(d.phone||d.tel||'').replace(/\D/g,'').replace(/^00/,'').replace(/^04/,'324');
const blockedContact=d=>d.waOptOut||d.doNotContact||d.optOut||d.unsubscribed||d.emailOptOut||/geen interesse|niet meer contacteren|afgemeld/i.test(String(d.note||''));
const uncontacted=d=>d.stage==='nieuw'&&!d.laatstContact&&!d.contacten?.length&&!d.contactEvents?.some?.(e=>e.direction==='in'||['sent','confirmed','delivered','read','opened'].includes(e.status));
function audience(){
 const customers=(window.DATA.customers||[]).filter(Boolean);
 const deals=(window.DATA.deals||[]).filter(Boolean);
 const clients=customers.filter(c=>c.type==='klant');
 const members=new Set(clients.map(c=>c.id).filter(Boolean));
 const excluded=new Set([...customers,...deals].filter(blockedContact).map(waNumber).filter(Boolean));
 const previous=new Set([...clients,...deals.filter(d=>!uncontacted(d))].map(waNumber).filter(Boolean));
 return {
  blocked:d=>blockedContact(d)||excluded.has(waNumber(d)),
  eligible:d=>isWebsite(d)&&uncontacted(d)&&!members.has(d.customerId)&&!previous.has(waNumber(d))&&d.relationship!=='client'&&d.type!=='klant'
 };
}
function proposal(d,lang=messageLanguage(d)){
 return roundDrafts.get(d.id)?.[lang]??websiteProposal(d,lang);
}
// Keep unsent edits local. Every visible shortcut for this deal must match the editor.
function bindProposal(area,link,d,number){
 const id=String(d.id);
 const update=()=>{
  const texts=roundDrafts.get(d.id)||{};
  texts[picker?.value||messageLanguage(d)]=area.value;
  roundDrafts.set(d.id,texts);
  link.href='https://wa.me/'+number+'?text='+encodeURIComponent(area.value.trim());
  for(const node of document.querySelectorAll('[data-wa-preview]')){
   if(node.dataset.waPreview!==id)continue;
   if(node.tagName==='A')node.href=link.href;
   else node.textContent=area.value;
  }
 };
 area.value=proposal(d);
 link.href='https://wa.me/'+number+'?text='+encodeURIComponent(area.value.trim());
 area.oninput=update;
 const picker=attachLanguage(area,d,{getText:lang=>proposal(d,lang)});
 if(picker)picker.parentElement.style.cssText='display:block;width:100%;margin:4px 0;font-weight:600';
}

// Website contact round. Keep edits in memory and only persist confirmed outcomes.
const roundDrafts=new Map();
function compactFilter(parent,label,buttons,onSelect){
 const select=document.createElement('select');
 select.className='hq-compact-filter';
 select.setAttribute('aria-label',label);
 buttons.forEach((b,i)=>select.add(new Option(b.textContent,String(i))));
 select.onchange=()=>onSelect(select.selectedIndex);
 parent.before(select);
 return select;
}
function websiteRound(box,list){
 const mobile=x=>/^324[5-9]\d{7}$/.test(x.wa);
 const recipients=audience();
 const seen=new Set(),rows=list.filter(x=>x.fresh&&mobile(x)&&!recipients.blocked(x.d)&&recipients.eligible(x.d)&&!seen.has(x.wa)&&seen.add(x.wa));
 const groups=[['Geen site gevonden',rows.filter(x=>['notfound','none'].includes(x.type))],['Site verbeteren',rows.filter(x=>x.type==='improve')],['Overige',rows.filter(x=>!['notfound','none','improve'].includes(x.type))]];
 const panel=document.createElement('div');panel.id='gsm-round';box.querySelector('.ax-brand').after(panel);
 let group=groups.findIndex(g=>g[1].length);if(group<0)group=0;
 let id='';
 try{[group,id]=JSON.parse(sessionStorage.getItem('hq-gsm-v1'))||[group,'']}catch{}
 if(!groups[group])group=0;
 function show(index){
 const [label,items]=groups[group],n=items.length;
 const i=index==null?Math.max(0,items.findIndex(x=>x.d.id===id)):(index+n)%Math.max(n,1);
 const x=items[i];id=x?.d.id||'';
 try{sessionStorage.setItem('hq-gsm-v1',JSON.stringify([group,id]))}catch{}
 panel.innerHTML=`<style>
 #gsm-round{border-bottom:1px solid #dcdce5;padding-bottom:18px;margin-bottom:20px;min-width:0}
 #gsm-round :is(select,textarea){display:block!important;background:#fff!important;color:#191928!important;-webkit-text-fill-color:#191928!important;border:1px solid #aaaaba!important;border-radius:10px;width:100%!important;max-width:100%;font:16px/1.45 system-ui!important;padding:10px!important;margin:8px 0 12px}
 #gsm-round textarea{height:clamp(280px,44vh,420px)!important;box-sizing:border-box;resize:vertical}
 #gsm-round .ax-tabs{margin:10px 0}#gsm-round .ax-tabs>*{justify-content:center;flex:1 1 auto}
 html body #mainArea #gsm-round .hot{background:#25172a!important;color:white!important;-webkit-text-fill-color:white!important}
 html body #mainArea #gsm-round .actions>a.hot,html body #mainArea #web-hub .wh-line>a[href^="https://wa.me/"],html body #mainArea #alex-desk .ax-tabs>a[href^="https://wa.me/"]{display:flex!important;align-items:center!important;justify-content:center!important;min-height:51px!important;background:#086346!important;color:white!important;-webkit-text-fill-color:white!important;border:0!important;font-weight:700!important;touch-action:manipulation}
 @media(max-width:680px){html body #mainArea #gsm-round .actions>a.hot,html body #mainArea #web-hub .wh-line>a{flex:1 0 100%!important;width:100%!important;order:-1}#gsm-round .ax-flex{gap:4px}#gsm-round .ax-flex strong{order:-1;width:100%;text-align:center}#gsm-round .ax-flex button{flex:1;justify-content:center}#web-hub .wh-row .wh-line{flex:1 0 100%}}
 #gsm-round progress{width:100%;accent-color:#ce285b;height:7px}
 </style><h2>Websiteleads met gsm</h2><p>Werk ze één voor één af. Je kunt later terug naar een overgeslagen bedrijf.</p>
 <div class="ax-tabs">${groups.map(([l,a],j)=>'<button class="'+(group===j?'hot':'')+'" aria-pressed="'+(group===j)+'">'+l+' · '+a.length+'</button>').join('')}</div>
 <div class="round-body"></div>`;
 const tabs=panel.querySelector('.ax-tabs');
 function changeGroup(j){group=j;show(0)}
 const groupsMenu=compactFilter(tabs,'Groep websiteleads',[...tabs.children],changeGroup);
 groupsMenu.selectedIndex=group;
 [...tabs.children].forEach((b,j)=>b.onclick=()=>changeGroup(j));
 const body=panel.lastElementChild;
 if(!x){body.textContent='Geen nieuwe gsm-leads in deze groep.';return}
 const {d,wa,draft,site,source}=x;
 body.innerHTML=`<div class="ax-flex"><button>← Vorige</button><strong>${i+1} van ${n}</strong><button>Volgende →</button></div><progress value="${i+1}" max="${n}"></progress>
 <select aria-label="Kies een bedrijf"></select><h3></h3><p></p><strong></strong><div class="ax-tabs links"></div>
 <label for="wa-round-text">Websitevoorstel voor WhatsApp</label><textarea id="wa-round-text" aria-label="Persoonlijk bericht" placeholder="Schrijf hier je bericht"></textarea>
 <div class="ax-tabs actions"></div><p>WhatsApp is niet geverifieerd. Openen verstuurt niets. Bevestig hieronder alleen wat je echt hebt gedaan.</p>
 <div class="ax-tabs result"></div><p role="status"></p>`;
 const [prev,next]=body.querySelectorAll('button');prev.onclick=()=>show(i-1);next.onclick=()=>show(i+1);prev.disabled=next.disabled=n===1;
 const pick=body.querySelector('select');items.forEach(({d},j)=>pick.add(new Option([d.naam,d.plaats].filter(Boolean).join(' · '),j)));pick.selectedIndex=i;pick.onchange=()=>show(pick.selectedIndex);
 body.querySelector('h3').textContent=[d.naam,d.plaats,d.cat].filter(Boolean).join(' · ');
 body.querySelector('p').textContent=d.alexReason||label;
 body.querySelector('p + strong').textContent=d.tel;
 const field=body.querySelector('textarea');
 function add(cls,title,action){
 const el=document.createElement(typeof action==='string'?'a':'button');el.textContent=title;
 if(typeof action==='string'){el.href=action;el.target='_blank';el.rel='noopener noreferrer'}else el.onclick=action;
 body.querySelector('.'+cls).append(el);return el}
 if(source)add('links','Bron',source);if(site)add('links','Website',site);add('links','Dossier',()=>window.vDeal(d.id));
 const waLink=add('actions','WhatsApp openen','https://wa.me/'+wa);waLink.className='hot';
 bindProposal(field,waLink,d,wa);
 add('actions','Bellen','tel:+'+wa);if(d.email)add('actions','E-mail opstellen',()=>window.mMail({to:d.email,dealId:d.id,subject:'Website voor '+d.naam,text:draft}));
 add('actions','Kopiëren',async()=>{try{await navigator.clipboard.writeText(field.value);body.lastElementChild.textContent='Bericht gekopieerd.'}catch{field.select();body.lastElementChild.textContent='Kopieer de geselecteerde tekst.'}});
 function finish(isWA){
 if(!allowed()||!window.DATA.deals.includes(d)||d.stage!=='nieuw'||d.laatstContact||d.doNotContact||d.optOut||d.unsubscribed||d.waOptOut||d.emailOptOut){window.go('pipeline');return}
 if(!confirm((isWA?'Heb je het WhatsApp-bericht naar ':'Heb je telefonisch gesproken met ')+d.naam+'? De lead gaat naar Gecontacteerd.'))return;
 const now=new Date(),channel=isWA?'WhatsApp':'Gebeld';
 (d.contacten??=[]).push({t:+now,kanaal:channel});d.laatstContact=now.toLocaleDateString('sv-SE',{timeZone:'Europe/Brussels'});
 (d.log??=[]).push({t:+now,txt:channel+' · handmatig bevestigd'});
 (d.contactEvents??=[]).push({id:crypto.randomUUID(),dealId:d.id,direction:'out',channel:isWA?'whatsapp':'phone',status:'confirmed',address:'+'+wa,at:now.toISOString(),source:'manual',text:channel+' · handmatig bevestigd'});
 roundDrafts.delete(d.id);show(i+1);window.setStage(d.id,'gecontacteerd');
 }
 add('result','Bevestig verzending via WhatsApp',()=>finish(true));add('result','Bevestig telefoongesprek',()=>finish(false));
 }
 show();
}

import {renderSalesBoard,renderContactReports} from './sales-board.mjs?v=20261211-regions13';
import {esc,day,money,stamp,shortText,briefHTML,dashboardData,normalizeMail,filterMails,mailLabels} from './studio-core.mjs?v=20261211-1';
const OWNER='77f6201e-8836-46b8-9c7a-0c118c4db61e';
const allowed=()=>window.SESSION?.role==='admin'&&window.CLOUD?.uid===OWNER;
const root=()=>document.getElementById('mainArea');
const glyphs={home:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',pipe:'<path d="M4 5h16M6 12h12M9 19h6"/>',mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>',users:'<circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6M18 15a5 5 0 0 1 3 6"/>',task:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="m8 11 3 3 5-6"/>',agent:'<rect x="4" y="7" width="16" height="13" rx="3"/><path d="M12 3v4M8 12v2M16 12v2M9 17h6"/>',search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 11h18"/>',settings:'<path d="M4 7h16M4 17h16"/><circle cx="8" cy="7" r="3"/><circle cx="16" cy="17" r="3"/>',doc:'<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h6"/>'};
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(glyphs[k]||glyphs.doc)+'</svg>';
const style=document.getElementById('hq-studio-style')||document.createElement('link');if(!style.isConnected){style.rel='stylesheet';style.href=new URL('./studio.css?v=20261211-1',import.meta.url).href;document.head.append(style);}
const attioStyle=document.getElementById('hq-attio-style')||document.createElement('link');if(!attioStyle.isConnected){attioStyle.rel='stylesheet';attioStyle.href=new URL('./attio-workspace.css?v=20261211-clarity9',import.meta.url).href;document.head.append(attioStyle);}
const primary=[['studio','Dashboard','home'],['monitor','Websitecontrole','doc'],['websites','Mijn portfolio','doc'],['agentcenter','Mijn agents','agent'],['communication','E-mail & campagnes','mail'],['webhub','Websiteklanten','users'],['pipeline','Pipeline','pipe'],['agents','Bedrijven','users'],['customers','Klanten','users'],['tasks','Taken & opvolging','task'],['agenda','Agenda','calendar']];
const growth=[['websiteleads','Websiteklanten zoeken','search'],['leadfinder','Grote bedrijven zoeken','search'],['n8nimports','Leadimport','doc']];
let navKey='',team=null,teamError='',lastTeam=0,teamPending=null;
// The approved board workspace is light. Old cloud preferences must not restore dark component styles.
// Marleo HQ · workspace navigation. Additional installed modules remain discoverable.
const ppById=id=>document.getElementById(id);
const ppMark=key=>`<svg viewBox="0 0 28 32" width="27" height="31" fill="none" aria-hidden="true"><defs><linearGradient id="${key}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ff8a2b"/><stop offset="1" stop-color="#ff2a86"/></linearGradient></defs><path d="M14 1.5 26 8.25v15.5L14 30.5 2 23.75V8.25z" stroke="url(#${key})" stroke-width="2"/><path d="M11 12l-3 4 3 4M17 12l3 4-3 4M15.5 11l-3 10" stroke="url(#${key})" stroke-width="1.8" stroke-linecap="round"/></svg><strong>marleo<span>.tech</span></strong>`;
const ppIcons={
 invoice:'M5 3h14v18l-3.5-2-3.5 2-3.5-2L5 21z M9 8h6M9 12h5',
 quote:'M12 4H5v16h14v-7M10 14l1-4 8-8 3 3-8 8-4 1Z',
 stats:'M4 20V12M12 20V4M20 20V9', card:'M3 5h18v14H3z M3 10h18M7 15h3',
 globe:'M21 12A9 9 0 1 1 3 12a9 9 0 1 1 18 0ZM3 12h18 M12 3q8 9 0 18-8-9 0-18Z',
 bank:'m3 9 9-6 9 6zM6 12v5m6-5v5m6-5v5M3 21h18',
 activity:'M2 12h5l4-9 4 18 3-9h4', arrow:'M4 12h16m-6-6 6 6-6 6', right:'m9 6 6 6-6 6',left:'m15 6-6 6 6 6',plus:'M5 12h14M12 5v14',down:'m6 9 6 6 6-6',
 desk:'M3 7h18v13H3zM8 7V4h8v3M3 12q9 3 18 0M12 12v3',
 list:'M9 6h12M9 12h12M9 18h12M3 6h1m-1 6h1m-1 6h1',
 menu:'M3 5h18M3 12h18M3 19h18',x:'M5 5l14 14M19 5 5 19',
 focus:'M20 9a9 9 0 1 1-5-5M16 12a4 4 0 1 1-4-4M12 12l9-9m-4 0v4h4',
 clock:'M21 12A9 9 0 1 1 3 12a9 9 0 0 1 18 0ZM12 7v5l3 2',
 file:'M6 3h8l5 5v13H6zM14 3v6h5M9 13h7M9 17h4',check:'m4 13 5 5L20 6',
 trash:'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7',
 download:'M4 16v5h16v-5M12 3v12m-5-5 5 5 5-5'
};
const pi=k=>ppIcons[k] ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ppIcons[k]}"/></svg>`:icon(k);
const ppGroups=[
 ['Werkruimte',[['studio','Overzicht','home'],['stats','Statistieken','stats'],['tasks','Taken','task'],['agenda','Agenda','calendar'],['communication','E-mail','mail']]],
 ['Financiën',[['invoices','Facturen','invoice'],['quotes','Offertes','quote'],['expenses','Uitgaven','card'],['reports','Financieel rapport','stats'],['goals','Maanddoel','focus']]],
 ['Relaties',[['customers','Klanten','users'],['pipeline','Pipeline','pipe'],['websites','Websites','globe'],['monitor','Websitecontrole','activity']]],
 ['Automatisering',[['workbench','Werkbank','desk'],['agentcenter','Agents','agent']]],
 ['Meer financiën',[['bank','Bank','bank'],['vat','Btw-overzicht','file'],['catalog','Catalogus','list']]],
 ['Verkoop',[['webhub','Websiteklanten','globe'],['agents','Bedrijven','users'],...growth]]
];
function ppDrawer(open){
 const side=ppById('sidebar');
 side.classList.toggle('open',open);
 ppById('brand-more')?.setAttribute('aria-expanded',String(open));
 if(open)requestAnimationFrame(()=>ppById('brand-close')?.focus());
}
function nav(){
 if(!allowed())return;
 document.body.classList.add('hq-studio','hq-attio','hq-monday','pp-ready');
 const el=ppById('navmenu'),side=ppById('sidebar');if(!el||!side)return;
 const used=new Set(ppGroups.flatMap(([,items])=>items.map(x=>x[0])));
 const rest=(window.MENU_ADMIN||[]).filter(([id])=>id!=='SEC'&&!used.has(id)&&!['dashboard','controlcenter','dagstart','campagnes','settings'].includes(id)&&used.add(id));
 const key=JSON.stringify(rest.map(([id,label])=>[id,label]));
 const button=([id,label,k])=>`<button data-st-nav data-v="${esc(id)}">${pi(k||'file')}<span>${esc(label)}</span></button>`;
 if(navKey!==key||!el.querySelector('[data-st-nav]')||el.firstElementChild?.className!=='st-nav-group'){
  navKey=key; el.setAttribute('role','navigation');el.setAttribute('aria-label','Marleo HQ');
  el.innerHTML=[...ppGroups,['Overige modules',rest.map(x=>[x[0],x[1],'file'])]].map(([label,list],i)=>i<4?
    `<div class="st-nav-group">${label}</div>${list.map(button).join('')}`:
    `<details class="pp-more"><summary>${label}${pi('down')}</summary>${list.map(button).join('')}</details>`).join('')+button(['settings','Instellingen','settings']);
  el.onclick=e=>{const b=e.target.closest('button[data-v]');if(!b)return;ppDrawer(false);if(b.dataset.v===window.VIEW&&ppDetail){window.MarleoNavigation?.back(window.VIEW);return;}if(b.dataset.v==='tasks')window.TASKTAB='todo';if(b.dataset.v==='invoices'){window.MarleoNavigation?.capture();window.INVFILTER='alle';window.INVQ='';ppSort='';ppPage=0;}if(window.VIEW!==b.dataset.v||['invoices','tasks'].includes(b.dataset.v))window.go(b.dataset.v);};
 }
 for(const b of el.querySelectorAll('[data-st-nav]')){
  const active=b.dataset.v===window.VIEW||(b.dataset.v==='communication'&&window.VIEW==='campagnes')||(b.dataset.v==='customers'&&window.VIEW==='custpage');
  b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');if(active&&b.closest('details'))b.closest('details').open=true;
 }
 document.body.classList.toggle('st-home',['studio','workbench','communication'].includes(window.VIEW));document.body.dataset.stView=window.VIEW;syncCommunicationNav();
 if(!ppById('st-workspacebar')){
  const bar=document.createElement('header');bar.id='st-workspacebar';
  bar.innerHTML=`<button id="brand-more" aria-label="Menu openen" aria-controls="sidebar" aria-expanded="false">${pi('menu')}</button><button class="pp-word" aria-label="Marleo overzicht">${ppMark('ppMobile')}</button><button class="pp-search" aria-label="Zoeken">${pi('search')}</button>`;
  ppById('appView').prepend(bar);
  bar.querySelector('.pp-search').onclick=()=>window.gSearchOpen();
  const toOverview=()=>{ppDrawer(false);el.querySelector('[data-v="studio"]')?.click();window.scrollTo(0,0);};
  bar.querySelector('.pp-word').onclick=toOverview;
  ppById('brand-more').onclick=()=>ppDrawer(!side.classList.contains('open'));
  side.querySelector('.brand').innerHTML=`<button class="pp-word" aria-label="Marleo overzicht">${ppMark('ppLogo')}</button><button id="brand-close" aria-label="Menu sluiten">${pi('x')}</button>`;
  side.querySelector('.pp-word').onclick=toOverview;
  ppById('brand-close').onclick=()=>{ppDrawer(false);ppById('brand-more').focus();};
  const h=document.createElement('button');h.className='pp-health';h.innerHTML=pi('activity')+'<span id="st-system-health">Systeemstatus</span>';
  h.onclick=()=>{ppDrawer(false);ppById('hq-health-strip')?.click()};side.insertBefore(h,ppById('cloudStatus'));
 }
 window.mountGSearch?.();const search=ppById('gsearchBar');
 if(search&&!search.hasAttribute('tabindex')){
  search.setAttribute('tabindex',0);search.setAttribute('role','button');search.setAttribute('aria-label','Zoeken');
  search.innerHTML=pi('search')+'<span>Zoeken</span><kbd>'+(/Mac|iPhone|iPad/.test(navigator.platform)?'⌘ K':'Ctrl K')+'</kbd>';
  search.onclick=()=>{ppDrawer(false);window.gSearchOpen();};
  search.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();search.click();}};
 }
 const dock=ppById('hqDock')?.querySelector('[data-route=analytics]');
 if(dock){dock.dataset.route='invoices';dock.innerHTML=pi('invoice')+'Facturen';dock.onclick=()=>window.go('invoices');}
 ppById('brand-more')?.setAttribute('aria-expanded',String(side.classList.contains('open')));
 window.MarleoAlerts?.mount();
}


let ppPeriod='year',ppOffset=0,ppTab='recent',ppPage=0,ppSort='',ppMetric='revenue',ppDetail='',ppSlice=0;
const ppMoney=new Intl.NumberFormat('nl-BE',{minimumFractionDigits:2,maximumFractionDigits:2});
const euros=n=>'€ '+ppMoney.format(n);
const ppDates=new Intl.DateTimeFormat('nl-BE',{day:'numeric',month:'short',timeZone:'Europe/Brussels'});
const ppDay=d=>/^\d{4}-\d\d-\d\d$/.test(d||'')?ppDates.format(new Date(d+'T12:00Z')).replace('.',''):'—';
const ppFull=d=>/^\d{4}-\d\d-\d\d$/.test(d||'')?d.split('-').reverse().join('/'):'—';
const ppNames={versturen:'Te versturen',verstuurd:'Verstuurd',onbekend:'Onbekend',nakijken:'Onbetaald zonder bewijs',betaald:'Betaald',openstaand:'Open',vervallen:'Vervallen',creditnota:'Creditnota',concept:'Concept',alle:'Alle',nulsaldo:'Nulsaldo',gepland:'Gepland',geannuleerd:'Geannuleerd',controle:'Controle'};
const ppStatus=r=>window.hqLedger.paymentBadge(r.status);
function ppPlot(l){
 const rows=l.trend,values=rows.flatMap(r=>[r.value,r.previous]);
 const high=Math.max(...values,0),low=Math.min(...values,0);
 if(!high&&!low)return '<div class="pp-zero">Geen omzet in deze periode of de vorige.</div>';
 const raw=(high-low)/4,scale=10**Math.floor(Math.log10(raw)),step=scale*[1,1.5,2,2.5,3,4,5,6,8,10].find(n=>n*scale>=raw);
 const hi=Math.ceil(high/step),lo=Math.floor(low/step),ny=hi-lo;
 const yy=v=>(hi-v/step)*100/ny,xx=i=>i/(rows.length-1)*100;
 const label=v=>'€ '+(Math.abs(v)>=1000?(v/1000).toLocaleString('nl-BE')+'k':v.toLocaleString('nl-BE'));
 const path=key=>rows.map((r,i)=>key==='value'&&r.future?'':(i?' L':'M')+xx(i)+' '+yy(r[key])).join('');
 const last=rows.findLastIndex(r=>!r.future),grid=Array.from({length:ny+1},(_,i)=>`<span style="top:${100*i/ny}%"><em>${label((hi-i)*step)}</em></span>`).join('');
 const prev=rows.some(r=>r.previous);
 return `<div class="pp-chart"><div class="pp-plot">
   ${grid}<svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
   <defs><linearGradient id="ppWash" x1="0%" y1="0%" x2="0%" y2="100%"><stop stop-color="var(--tone)" stop-opacity=".10"/><stop offset="1" stop-color="var(--tone)" stop-opacity="0"/></linearGradient></defs>
   <path d="${path('value')} L${xx(last)} ${yy(0)} H0Z" fill="url(#ppWash)"/>
   ${prev?`<path d="${path('previous')}" fill="none" stroke="#bdbdbd" stroke-width="1.5" stroke-dasharray="4 5" vector-effect="non-scaling-stroke"/>`:''}
   <path d="${path('value')}" fill="none" stroke="var(--tone)" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>
   ${rows.map((r,i)=>`<button data-detail="${ppMetric}:${i}" ${r.future?'disabled':''} class="pp-point ${last===i?'pp-end':''}" style="left:${xx(i)}%;width:${100/(rows.length-1)}% !important;--y:${yy(r.value)}%" aria-label="${r.label} · ${r.future?'Nog te komen':euros(r.value)}, ${l.prevLabel} · ${euros(r.previous)}">
    ${!r.future?'<i></i>':''}<em class="${rows.length>15?(i%5?'pp-skip':''):rows.length===12&&i%2?'pp-alt':''}">${r.label}</em>
    <span class="pp-tip" style="${xx(i)<26?'left:0':xx(i)>73?'right:0':'left:50%;transform:translateX(-50%)'}">${r.label} · ${l.label}<b>${r.future?'Nog te komen':euros(r.value)}</b>${l.prevLabel} · ${euros(r.previous)}</span></button>`).join('')}
 </div></div>`;
}
const ppHeading=(title,sub)=>`<div><h1>${title}</h1><p>${esc(sub)}</p></div>`;
function ppRows(rows){
 return rows.map(r=>`<button class="pp-row" data-iv="${esc(r.id)}">
 <span><b>${esc(r.customer)}</b><small>${esc(r.ref)} · ${ppDay(r.date)}</small></span>
 ${ppStatus(r)}<strong>${euros(r.total)}</strong>${pi('right')}</button>`).join('')||'<div class="pp-empty">Geen facturen in deze selectie.</div>';
}
function ppRecent(l){
 const filter=[['recent','Recent'],['openstaand','Open'],['vervallen','Vervallen'],['betaald','Betaald']];
 const current={recent:l.rows,openstaand:l.openRows,vervallen:l.overdueRows,betaald:l.paidRows}[ppTab];
 return `<div class="pp-line"><h2>Facturen</h2><button class="pp-link" data-jump="${ppTab==='recent'?'alle':ppTab}">Alles bekijken ${pi('arrow')}</button></div><div class="pp-filters">${filter.map(([id,text])=>`<button data-tab="${id}" aria-pressed="${ppTab===id}">${text}</button>`).join('')}</div>
 <div class="pp-rows">${ppRows(current.slice(0,5))}</div>`;
}
function ppPulse(l){
 const s=dashboardData(window.DATA||{},team?.items||[]);
 const pulse=(route,k,name,n)=>`<button class="pp-action" ${route==='pipeline'?'data-detail="follow"':route==='agenda'?'data-detail="today"':'data-go="'+route+'"'}><i>${pi(k)}</i><span>${name}</span><b>${n}</b>${pi('right')}</button>`;
 const tasks=s.tasks,today=tasks.filter(t=>t.due&&t.due<=l.today);
 return `<div class="pp-line"><h2>Op te volgen</h2><button class="pp-link" data-go="workbench">Werkbank ${pi('arrow')}</button></div>
 ${pulse('tasks','task','Taken t/m vandaag',today.length)}
 ${pulse('pipeline','pipe','Deals opvolgen',s.due.length)}
 ${pulse('agentcenter','agent','Te beoordelen',team?s.review.length:teamError?'Onbekend':'…')}
 ${pulse('agenda','calendar','Afspraken vandaag',(window.DATA.appointments||[]).filter(a=>a?.id&&a.date===l.today&&!a.cancelled&&!['geannuleerd','cancelled'].includes(a.status)).length)}
 <button class="pp-action" data-go="goals"><i>${pi('focus')}</i><span>Maanddoel</span>${pi('right')}</button>`;
}
// Colour indicates a particular measure. Text and units stay visible without colour.
const ppKeys=['revenue','billed','received','offers','cost','result','vat','credits','paid','open','late'];
const ppKind={revenue:'stats',billed:'invoice',received:'bank',offers:'quote',cost:'card',result:'activity',vat:'file',credits:'invoice',paid:'check',open:'clock',late:'clock',customers:'users'};
const ppNamesLong={...ppNames,verzonden:'Verzonden',getekend:'Ondertekend',aanvaard:'Aanvaard'};
const ppReport=()=>['reports','stats'].includes(window.VIEW);
const ppReportNum=n=>n.toLocaleString('nl-BE',{maximumFractionDigits:1});
const ppDisplay=m=>m.key==='customers'?String(m.total):euros(m.total);
const ppPeriodBar=l=>`<div class="mx-time">
 <div class="pp-switch" role="group" aria-label="Periode">${[['month','Maand'],['quarter','Kwartaal'],['year','Jaar']].map(([id,t])=>`<button data-period="${id}" aria-pressed="${ppPeriod===id}">${t}</button>`).join('')}</div>
 <div class="pp-pager"><button data-step="-1" aria-label="Vorige periode" ${Number(l.start.slice(0,4))<=1900?'disabled':''}>${pi('left')}</button>
 <button class="mx-reset" data-now title="Ga naar de huidige periode" aria-label="${l.label} · Terug naar de huidige periode">${l.label}</button>
 <button data-step="1" aria-label="Volgende periode" ${!ppOffset?'disabled':''}>${pi('right')}</button></div>
 </div>`;
function ppSpark(m){
 const values=m.trend.filter(x=>!x.future).map(x=>x.value);
 if(!values.length||!values.some(Boolean))return '';
 const max=Math.max(...values,0),min=Math.min(...values,0),y=v=>26-(v-min)/(max-min)*23;
 const bars=values.map((v,i)=>`<rect x="${(i+.12)*100/values.length}" y="${Math.min(y(v),y(0))}" width="${.74*100/values.length}" height="${Math.max(Math.abs(y(v)-y(0)),1.3)}" rx="1" opacity="${i===values.length-1?1:.64}"/>`).join('');
 return `<svg class="mx-spark" viewBox="0 0 100 30" preserveAspectRatio="none" fill="currentColor" aria-hidden="true">${bars}</svg>`;
}
function ppTile(m){
 return `<button class="mx-tile" data-detail="${m.key}" data-tone="${m.key}" title="Bekijk ${m.label.toLowerCase()}">
 <span><i>${pi(ppKind[m.key])}</i>${m.label}${pi('right')}</span>
 <b>${ppDisplay(m)}</b><small>${m.unit}${ppSpark(m)}</small></button>`;
}
function ppCard(l,report=false){
 const m=l.metrics[ppMetric]||l.metrics.revenue;
 const diff=m.previous>0?(m.total-m.previous)/m.previous*100:null;
 const good=diff===null?'':diff===0?'same':(diff>0)!==['cost','open','late'].includes(ppMetric)?'up':'down';
 return `<section class="pp-card pp-sales" data-tone="${m.key}">
 <div class="pp-line"><div class="pp-revenue-title">
 <h2><select id="mx-measure" aria-label="Grafiek kiezen">${ppKeys.map(k=>`<option value="${k}" ${k===m.key?'selected':''}>${l.metrics[k].label}</option>`).join('')}</select>${pi('down')}</h2>
 <span>${m.unit}</span></div>
 <button class="pp-link" data-detail="${m.key}">Details ${pi('arrow')}</button></div>
 <div class="pp-line pp-amount"><button data-detail="${m.key}"><strong>${ppDisplay(m)}</strong></button></div>
 <button class="pp-comp" data-detail="${m.key}:prev">${diff===null?'':`<b data-change="${good}">${diff>0?'+':''}${ppReportNum(diff)}%</b>`}<span>${l.prevLabel} · ${euros(m.previous)}</span></button>
 ${ppPlot({...l,trend:m.trend})}<div class="pp-foot"><button class="pp-link mx-count" data-detail="${m.key}">${ppMetric==='revenue'||ppMetric==='billed'?`${l.invoiceCount} ${l.invoiceCount===1?'factuur':'facturen'}${l.creditCount?' · '+l.creditCount+' '+(l.creditCount===1?'creditnota':'creditnota’s'):''} op factuurdatum`:ppMetric==='received'?`${m.current.length} op betaaldatum`:`${m.current.length} ${m.current.length===1?'post':'posten'} · ${l.label}`}</button>
 ${report?`<button class="pp-link" data-go="studio">Overzicht ${pi('arrow')}</button>`:`<button class="pp-link" data-go="reports">Financieel rapport ${pi('arrow')}</button>`}</div>
 </section>`;
}
function ppBalances(l){
 const a=l.all,sum=a.paid+a.open,ratio=sum?a.paid/sum*100:0,late=sum?a.overdue/sum*100:0;
 const pay=(id,title,amount,count)=>`<button class="pp-pay" data-jump="${id}"><span>${title}<em>${count}</em></span><b>${euros(amount)}</b>${pi('right')}</button>`;
 return `<section class="pp-card pp-balance">
 <div class="pp-line"><h2>Betalingen</h2><span>Alle jaren · incl. btw</span></div>
 <button class="pp-number" data-jump="openstaand">${euros(a.open)}</button><p>Nog te ontvangen</p>
 <button class="pp-bar" data-jump="alle" aria-label="Bekijk alle facturen"><i style="width:${ratio}%"></i><b style="width:${sum?Math.max(0,100-ratio-late):0}%"></b><em style="width:${late}%"></em></button>
 <div class="pp-legend">${sum?ppReportNum(ratio)+'% van het factuurbedrag betaald':'Nog geen factuurbedragen'}</div>
 <div class="pp-payments">${pay('betaald','Betaald',a.paid,a.paidCount)}${pay('openstaand','Openstaand',a.open,a.openCount)}${pay('vervallen','Waarvan vervallen',a.overdue,a.overdueCount)}</div>
 </section>`;
}
const ppStage={nieuw:'Nieuw',gecontacteerd:'Gecontacteerd',gesprek:'In gesprek',demo:'Demo',offerte:'Offerte',gewonnen:'Gewonnen',verloren:'Verloren'};
function ppSales(){
 const stages=new Map(), deals=window.DATA.deals||[];
 for(const d of deals){
  if(!d?.id)continue;
  const key=d.stage||'nieuw';
  if(!stages.has(key))stages.set(key,[]);
  stages.get(key).push(d);
 }
 const won=stages.get('gewonnen')?.length||0,lost=stages.get('verloren')?.length||0;
 const bars=[...new Set([...Object.keys(ppStage),...stages.keys()])].map(k=>[k,stages.get(k)||[]]).filter(([,v])=>v.length);
 return `<section class="pp-card mx-analysis"><div class="pp-line"><h2>Verkoop</h2><button class="pp-link" data-go="pipeline">Pipeline ${pi('arrow')}</button></div>
 <p>Alle deals · ${won+lost?ppReportNum(100*won/(won+lost))+'% gewonnen van '+(won+lost)+' afgesloten deals':'nog geen afgesloten deals'}</p>
 ${bars.map(([k,v])=>`<button class="mx-stagerow" data-detail="stage:${esc(k)}" data-tone="${k==='gewonnen'?'paid':k==='verloren'?'late':'billed'}"><span>${esc(ppStage[k]||k)}</span><i><em style="width:${v.length/deals.length*100}%"></em></i><b>${v.length}</b>${pi('right')}</button>`).join('')||'<div class="pp-empty">Nog geen deals.</div>'}</section>`;
}
function ppTop(l){
 const m=l.metrics.customers,max=Math.max(1,m.current[0]?.amount||0);
 return `<section class="pp-card mx-analysis"><div class="pp-line"><h2>Omzet per klant</h2><button class="pp-link" data-detail="customers">Alle ${m.total} ${pi('arrow')}</button></div>
 <p>${l.label} · klanten met een factuur · excl. btw</p>
 ${m.current.slice(0,6).map(({row,amount})=>`<button class="mx-stagerow" data-client="${esc(row.id)}" data-tone="revenue"><span>${esc(row.customer)}</span><i><em style="width:${Math.max(0,amount/max*100)}%"></em></i><b>${euros(amount)}</b>${pi('right')}</button>`).join('')||'<div class="pp-empty">Geen gefactureerde klanten in deze periode.</div>'}</section>`;
}
function ppStatTable(l){
 const columns=['revenue','billed','received','cost','result'];
 const labels=['Omzet excl.','Facturen incl.','Ontvangen incl.','Kosten excl.','Resultaat excl.'];
 return `<section class="pp-card mx-table"><div class="pp-line"><h2>${l.period==='month'?'Per dag':'Per maand'}</h2><span>${l.label} · bedragen in euro</span></div>
 <div class="mx-scroll"><table><thead><tr><th>Periode</th>${labels.map(name=>`<th>${name}</th>`).join('')}</tr></thead><tbody>
 ${l.trend.map((r,i)=>r.future?'':`<tr><th scope="row">${r.label}</th>${columns.map(key=>`<td><button data-detail="${key}:${i}" data-tone="${key}" aria-label="${l.metrics[key].label} ${r.label} · ${euros(l.metrics[key].trend[i].value)}">${ppMoney.format(l.metrics[key].trend[i].value)}</button></td>`).join('')}</tr>`).join('')}
 </tbody></table></div></section>`;
}
function ppReportView(l){
 const m=l.metrics,plan=window.plannedPanel?.()||'';
 const tiles=keys=>`<section class="mx-tiles">${keys.map(k=>ppTile(m[k])).join('')}</section>`;
 const stat=k=>`<button class="pp-pay" data-detail="${k}" data-tone="${k}"><span>${m[k].label}<em>${m[k].current.length}</em></span><b>${euros(m[k].total)}</b>${pi('right')}</button>`;
 const days=l.paidRows.map(r=>(Date.parse(r.paidDate)-Date.parse(r.date))/86400000).filter(n=>Number.isFinite(n)&&n>=0);
 return `<div class="pp-title">${ppHeading(window.VIEW==='stats'?'Statistieken':'Financieel rapport',window.VIEW==='stats'?'Klanten, verkoop en financiën':'Op factuurdatum en betaaldatum')}${ppPeriodBar(l)}</div>
 ${window.VIEW==='stats'?`<div class="pp-grid">${ppTop(l)}${ppSales()}</div>`:''}
 ${tiles(['revenue','billed','received','offers'])}
 <div class="pp-grid">${ppCard(l,true)}<section class="pp-card mx-analysis"><div class="pp-line"><h2>Factuurstatus</h2><span>${l.label}</span></div><p>Op factuurdatum · incl. btw</p>
 ${stat('paid')}${stat('open')}${stat('late')}<p>${days.length?'Gemiddelde betaaltermijn van '+days.length+' '+(days.length===1?'factuur':'facturen')+' met betaaldatum · '+ppReportNum(days.reduce((n,x)=>n+x,0)/days.length)+' dagen':'Geen betaaltermijn beschikbaar.'}</p>
 <p>Vervallen bedragen tellen mee bij openstaand. Ontvangsten staan op betaaldatum.</p></section></div>
 ${tiles(['cost','result','vat','credits'])}
 ${ppStatTable(l)}${plan?`<details class="pp-plan"><summary>Facturatieplanning ${pi('down')}</summary>${plan}</details>`:''}`;
}
function ppDetailData(l,id){
 const [key,part]=id.split(':'),m=l.metrics[key];
 if(key==='stage'||key==='follow'){
  const name=id.slice(6),follow=key==='follow';
  const deals=(window.DATA.deals||[]).filter(d=>d?.id&&(follow?!['gewonnen','verloren'].includes(d.stage)&&d.follow&&d.follow<=l.today:(d.stage||'nieuw')===name));
  const rows=deals.map(d=>({kind:'deal',row:{id:d.id,customer:d.naam||d.name||'Bedrijf',ref:d.plaats||'',status:ppStage[d.stage]||d.stage},day:d.follow,amount:Number(d.value)||0}));
  if(follow)rows.sort((a,b)=>String(a.day).localeCompare(String(b.day)));
  return {title:follow?'Deals opvolgen':ppStage[name]||name,sub:follow?'Tot en met vandaag':'Alle jaren',summary:rows.length+' deals',note:'Geschatte dealwaarde · geen gefactureerde omzet.',rows};
 }
 if(key==='today'){
  const rows=(window.DATA.appointments||[]).filter(a=>a?.id&&a.date===l.today&&!a.cancelled&&!['geannuleerd','cancelled'].includes(a.status)).sort((a,b)=>String(a.time).localeCompare(String(b.time))).map(a=>({kind:'appointment',row:{id:a.id,customer:a.title||'Afspraak',ref:a.time||'Hele dag'}}));
  return {title:'Afspraken vandaag',sub:ppFull(l.today),summary:rows.length+(rows.length===1?' afspraak':' afspraken'),note:'Open een afspraak voor de details.',rows};
 }
 const prev=part==='prev', all=part==null||prev,series=prev?m.prior:m.current,bucket=Number(part);
 const rows=all?series:series.filter(r=>r.bucket===bucket);
 const amount=prev?m.previous:all?m.total:m.trend[bucket]?.value;
 const label=all?(prev?l.prevLabel:l.label):(l.period==='year'?m.trend[bucket].label+' '+l.label:m.trend[bucket].label+' · '+l.label);
 return {title:m.label,sub:label+' · '+m.unit,summary:key==='customers'?String(rows.length):euros(amount),note:m.note,rows};
}
function ppDetailView(l){
 const {title,sub,rows,summary,note}=ppDetailData(l,ppDetail);
 const n=20;
 ppSlice=Math.max(0,Math.min(Math.ceil(rows.length/n)-1,ppSlice));
 const start=ppSlice*n,end=Math.min(start+n,rows.length);
 return `<div class="mx-return"><button class="pp-link" data-back>${pi('left')} Terug naar ${window.VIEW==='reports'?'financieel rapport':window.VIEW==='stats'?'statistieken':'overzicht'}</button></div>
 <div class="pp-title">${ppHeading(esc(title),sub)}<strong class="mx-sum">${summary}</strong></div>
 <section class="pp-card mx-detail"><p>${esc(note)}</p>
 ${rows.slice(start,end).map(({row,day,kind,amount})=>`<button class="pp-row" data-source="${kind}" data-id="${esc(row.id)}">
 <span><b>${esc(row.customer)}</b><small>${esc([row.ref,day&&ppFull(day)].filter(Boolean).join(' · '))}</small></span>
 <span>${kind==='invoice'?ppStatus(row):row.status?`<span class="pp-pill" data-state="${esc(row.status)}">${esc(ppNamesLong[row.status]||row.status)}</span>`:''}</span>
 <strong>${amount==null?'':euros(amount)}</strong>${pi('right')}</button>`).join('')||'<div class="pp-empty">Geen resultaten voor deze selectie.</div>'}
 ${rows.length?`<div class="pp-foot"><span>${start+1}–${end} van ${rows.length}</span>${rows.length>n?`<div class="pp-pager"><button data-slice="-1" aria-label="Vorige pagina" ${!start?'disabled':''}>${pi('left')}</button><button data-slice="1" aria-label="Volgende pagina" ${end===rows.length?'disabled':''}>${pi('right')}</button></div>`:''}</div>`:''}</section>`;
}
const ppLongDate=new Intl.DateTimeFormat('nl-BE',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Brussels'});
function ppHome(){
 const report=ppReport(),l=window.hqLedger.insights(ppPeriod,ppOffset),a=l.all;
 const date=ppLongDate.format(new Date()),pulse=ppPulse(l);
 const top=`<div class="pp-title">${ppHeading('Overzicht',date[0].toUpperCase()+date.slice(1))}
 <button class="pp-primary" data-new>${pi('plus')} Nieuwe factuur</button></div>`;
 const content=ppDetail?ppDetailView(l):report?ppReportView(l):`${top}
 <div class="mx-head"><h2>Financieel overzicht</h2>${ppPeriodBar(l)}</div>
 <div class="mx-tiles">${['billed','received','offers','customers'].map(k=>ppTile(l.metrics[k])).join('')}</div>
 <div class="pp-grid">${ppCard(l)}${ppBalances(l)}
 <section class="pp-card pp-latest">${ppRecent(a)}</section>
 <section class="pp-card pp-pulse" id="pp-pulse">${pulse}</section></div>`;
 let host=ppById('paper');
 if(!host){root().innerHTML='<div id="paper" class="pp-core"></div>';host=ppById('paper');}
 const signature=content.replace(pulse,'');
 if(host._signature===signature){
  const panel=ppById('pp-pulse');
  if(panel&&panel._pulse!==pulse){panel.innerHTML=pulse;panel._pulse=pulse;}
  return;
 }
 host._signature=signature;
 host.dataset.page=ppDetail?'details':report?'reports':'studio';
 host.innerHTML=content;
 const pulseBox=ppById('pp-pulse');if(pulseBox)pulseBox._pulse=pulse;
 host.onchange=e=>{
  if(e.target.id!=='mx-measure')return;
  ppMetric=e.target.value;ppHome();ppById('mx-measure')?.focus({preventScroll:true});
 };
 const topOfPage=()=>{window.scrollTo({top:0,behavior:'instant'});root().scrollTop=0;};
 host.onclick=e=>{
  const b=e.target.closest('button');if(!b||b.disabled||!allowed())return;
  const d=b.dataset;
  if('back' in d){
   if(window.MarleoNavigation&&history.state?.parent)return window.MarleoNavigation.back(window.VIEW);
   ppDetail='';ppHome();topOfPage();return;
  }
  if(d.detail){
   window.MarleoNavigation?.capture();
   ppDetail=d.detail;ppSlice=0;ppHome();topOfPage();window.MarleoNavigation?.record();
   if(!e.detail)host.querySelector('[data-back]')?.focus({preventScroll:true});
   return;
  }
  if(d.slice){ppSlice+=Number(d.slice);ppHome();topOfPage();return;}
  if(d.source){
   const fn={invoice:'vInvoice',quote:'vInvoice',expense:'mExpense',customer:'vCustomer',deal:'vDeal',appointment:'mAppt'}[d.source];
   if(fn)return window[fn](d.id);
  }
  if(d.client)return window.vCustomer(d.client);
  if('new' in d)return window.mInvoice();
  if(d.iv)return window.vInvoice(d.iv);
  if(d.go){if(d.go==='tasks')window.TASKTAB='today';return window.go(d.go);}
  if(d.jump){window.INVFILTER=d.jump;window.INVQ='';ppSort='';ppPage=0;return window.go('invoices');}
  if('now' in d)ppOffset=0;
  else if(d.step)ppOffset=Math.max(-1200,Math.min(0,ppOffset+Number(d.step)));
  else if(d.period){ppPeriod=d.period;ppOffset=0;}
  else if(d.tab)ppTab=d.tab;
  else return;
  ppHome();
  if(e.detail===0)host.querySelector('now' in d?'[data-now]':d.tab?'[data-tab="'+ppTab+'"]':d.period?'[data-period="'+ppPeriod+'"]':'[data-step="'+d.step+'"]')?.focus({preventScroll:true});
 };
}

// Keep invoice actions bound to the existing document editor and PDF flow.
// An issued, paid or signed document is not proof of dispatch. Keep Gmail
// references in the signed-in workspace only, never in the app bundle.
function fuProof(iv){
 const entry=window.DATA?.billingEvidence?.find(x=>x.id===iv.id&&x.ref===iv.ref);
 return entry&&(!entry.amount||entry.amount===Math.round(window.invTot(iv)*100))?entry:null;
}
function fuLink(id,label='Open Gmail'){
 return /^[0-9a-f]{12,24}$/i.test(id||'')?`<a class="fu-link" href="https://mail.google.com/mail/u/?authuser=giannismarleotech%40gmail.com#all/${id}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`:'';
}
function fuState(iv){
 const payment=window.hqLedger.paymentState(iv),proof=fuProof(iv);
 const sent=iv.sentAt||iv.sent||(proof?.kind==='sent'?proof.date:null);
 const mid=iv.gmailId||iv.gmail_id||proof?.gmailId;
 const day=typeof sent==='string'?sent.slice(0,10):'';
 if(payment==='geannuleerd')return {key:'skip',text:'Geannuleerd'};
 if(sent||mid||iv.mailChecked==='sent')return {key:'sent',text:'Verstuurd'+(day&&ppFull(day)!=='—'?' · '+ppFull(day):''),mid};
 if(payment==='concept')return {key:'draft',text:'Nog niet definitief'};
 if(payment==='gepland')return {key:'later',text:'Gepland'};
 if(iv.mailChecked==='other')return {key:'other',text:'Anders bezorgd'};
 if(iv.mailPending===true)return {key:'send',text:'Nog te versturen'};
 return {key:'check',text:'Verzending onbekend'};
}
function fuDetail(iv){
 const status=fuState(iv),proof=fuProof(iv),fin=iv.type==='voorschot'&&window.advFinal?.(iv);
 const row=iv.type==='voorschot'&&!fin?window.hqBillingPlan?.().find(r=>r.invoice.id===iv.id&&!r.review&&!r.ignored):null;
 const next=row?`Bij oplevering · Eindfactuur opmaken en mailen voor ${euros(row.balance)} excl. btw${row.estimated?' (raming, controleer eerst het totaal)':''}.`:
 fin?`Eindfactuur ${esc(fin.ref)} · ${fuState(fin).text}`:iv.type==='eindfactuur'&&status.key==='send'?'Eindfactuur aangemaakt. Controleer de pdf en verstuur de mail.':'';
 return `<div class="fu-detail"><b>E-mail · ${esc(status.text)}</b> ${fuLink(status.mid)}
 ${status.key==='check'||status.key==='send'||status.key==='other'||iv.mailChecked==='sent'?`<button class="fu-link" data-fu-check="${esc(iv.id)}">Verzendstatus bijwerken</button>`:''}
 ${next?`<div>${next}</div>`:''}
 ${proof?.deposit?`<div>Voorschot van ${euros(proof.deposit/100)} ontvangen. Verreken bij de eindafrekening. ${fuLink(proof.receiptId,'Bevestiging')}</div>`:''}
 ${proof?.relatedId?fuLink(proof.relatedId,'Gerelateerde mail'):''}</div>`;
}
function fuCheck(iv){
 const current=fuState(iv);
 window.openM('Verzending · '+esc(iv.ref),`<p>${esc(window.custName(iv.customerId))} · ${esc(current.text)}</p><p class="hint">Wijzig alleen de opvolging. Je verstuurt geen mail en verandert de betaalstatus niet.</p>
 <div class="fgroup"><label for="fu-choice">Verzending</label><select id="fu-choice">${[['check','Onbekend'],['send','Nog te versturen'],['sent','Per e-mail verstuurd'],['other','Anders bezorgd']].map(([k,label])=>`<option value="${k}" ${k===current.key?'selected':''}>${label}</option>`).join('')}</select></div>`,
 '<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn" id="fu-save">Opslaan</button>');
 ppById('fu-save').onclick=()=>{
  const doc=window.DATA.invoices.find(x=>x.id===iv.id&&x.ref===iv.ref);
  if(!doc||doc.sent||doc.sentAt||fuProof(doc)?.gmailId){window.closeM();window.toast('De factuur is gewijzigd. Controleer de verzending opnieuw.');return;}
  const val=ppById('fu-choice').value;
  doc.mailChecked=val;doc.mailPending=val==='send';window.saveData();window.closeM();window.go(window.VIEW);
 };
}
function fuQueue(){
 const docs=window.DATA.invoices||[],items=[];
 const docName=iv=>esc(window.custName(iv.customerId));
 const view=iv=>`<button type="button" class="fu-link" data-iv="${esc(iv.id)}">${esc(iv.ref)} →</button>`;
 for(const {invoice:iv,balance,ignored,review,estimated} of window.hqBillingPlan?.()||[]){
  if(ignored||review||balance<=0)continue;
  const draft=iv.type==='eindfactuur',adv=draft?docs.find(x=>x.type==='voorschot'&&window.advFinal(x)?.id===iv.id):iv;
  const mail=fuState(adv||iv),ready=!!iv.deliveryReady;
  const amount=euros(balance),gross=euros(window.invTot({lines:[{q:1,p:balance}]}));
  const buttons=estimated?`<button data-plan-edit="${esc(iv.id)}">Saldo nakijken</button>`:draft?
   `<button data-invoice-edit="${esc(iv.id)}">Concept openen</button>`:`<button data-final-create="${esc(iv.id)}">Eindfactuur maken</button>`;
  items.push(`<div class="fu-row"><div><div class="fu-name"><b>${docName(iv)}</b>${adv?window.hqLedger.paymentBadge(window.hqLedger.paymentState(adv)):''}</div>
  <div class="fu-meta">${adv?'Voorschot':'Concept'} ${view(adv||iv)} · ${esc(mail.text)} ${fuLink(mail.mid)}</div>
  <div class="fu-next"><strong>${estimated?'Saldo controleren':ready?'Project klaar':'Bij oplevering'}</strong> · ${draft?'Eindfactuur '+esc(iv.ref)+' afronden':'Eindfactuur maken'} en mailen</div></div>
  <div class="fu-amount"><b>${estimated?'± ':''}${amount} excl. btw</b><small>${gross} incl. btw</small></div>
  <div class="fu-actions">${buttons}${estimated?'':`<button data-fu-ready="${esc(iv.id)}" aria-pressed="${ready}">${ready?'Terug naar planning':'Project klaar'}</button>`}</div></div>`);
 }
 for(const rec of window.DATA.billingEvidence||[]){
  if(!rec.deposit&&!rec.relatedId)continue;
  const iv=docs.find(v=>v.id===rec.id&&v.ref===rec.ref);
  if(!iv||rec.closed||!fuProof(iv)||iv.status==='geannuleerd')continue;
  if(rec.deposit&&(iv.type!=='offerte'||iv.convertedInvoiceId||docs.some(i=>i.quoteId===iv.id||i.sourceOfferId===iv.id)))continue;
  const isDeposit=!!rec.deposit;
  items.push(`<div class="fu-row"><div><div class="fu-name"><b>${docName(iv)}</b>${view(iv)}</div>
   <div class="fu-next">${isDeposit?'Voorschot ontvangen · verrekenen bij de eindafrekening':'Creditnota · controleer verzending en terugbetaling'}</div></div>
   <div class="fu-amount"><b>${euros(isDeposit?rec.deposit/100:Math.abs(window.invTot(iv)))}</b><small>${isDeposit?'Ontvangst bevestigd':'Incl. btw'}</small></div>
   <div class="fu-actions">${fuLink(rec.receiptId||rec.relatedId,'Bekijk mail')}<button data-fu-close="${esc(iv.id)}">Afhandelen</button></div></div>`);
 }
 return items.join('');
}
function fuSummary(rows){
 const n=k=>rows.filter(r=>r.mail.key===k).length;
 const check=rows.filter(r=>r.mail.key==='check'&&['openstaand','vervallen'].includes(r.status)).length;
 const list=fuQueue();
 return `<section class="pp-card fu-box"><div class="fu-head"><h2>Opvolging</h2><div>
  <button data-filter="versturen">Te versturen <em>${n('send')}</em></button>
  <button data-filter="verstuurd">Verstuurd <em>${n('sent')}</em></button>
  <button data-filter="onbekend">Onbekend <em>${n('check')}</em></button></div></div>
  ${check?`<button class="fu-watch" data-filter="nakijken">${check} onbetaald zonder verzendbewijs · Controleer eerst de verzending →</button>`:''}
  ${list}</section>`;
}
window.HQBilling={detail:fuDetail,state:fuState,converted(iv){
 const doc=window.DATA.invoices.find(x=>x.type!=='offerte'&&x.customerId===iv.customerId&&
  (x.sourceOfferId===iv.id||x.quoteId===iv.id||x.id===iv.convertedInvoiceId)&&!['geannuleerd','void','cancelled','canceled'].includes(x.status));
 if(!doc)return false;
 window.toast('Al gefactureerd via '+doc.ref+'. Controleer dit document.');window.vInvoice(doc.id);return true;
}};
document.addEventListener('click',event=>{
 const d=event.target.closest('button')?.dataset;
 if(!d)return;
 const id=d.fuCheck||d.fuClose||d.fuReady||d.fuMail;
 if(!id||!allowed())return;
 const iv=window.DATA.invoices.find(i=>i.id===id);if(!iv)return;
 if(d.fuCheck)return fuCheck(iv);
 if(d.fuMail)return window.mailInv(id);
 if(d.fuClose){
  const rec=fuProof(iv);
  if(!rec||!window.confirm('Opvolging voor '+iv.ref+' afsluiten? De betaalstatus en de factuur blijven ongewijzigd.'))return;
  rec.closed=true;
 }else if(d.fuReady){
  iv.deliveryReady=!iv.deliveryReady;
 }
 window.saveData();window.go(window.VIEW);window.MarleoAlerts?.check?.();
});


function ppBook(){
 if(!allowed())return false;
 const a=window.hqLedger().all,rows=[...a.rows],seen=new Set(rows.map(r=>r.id));
 const names=new Map((window.DATA.customers||[]).map(c=>[c.id,c.name]));
 for(const iv of window.DATA.invoices||[]){
  if(!iv||seen.has(iv.id)||['offerte','quote'].includes(iv.type))continue;
  const status=window.hqLedger.paymentState(iv);
  rows.push({iv,id:iv.id,ref:iv.ref||'',customer:names.get(iv.customerId)||'—',date:iv.date||'',due:iv.due,status,total:status==='controle'?null:window.invTot(iv),type:iv.type||'factuur'});
 }
 rows.sort((a,b)=>(b.date||'').localeCompare(a.date||''));
 for(const row of rows)row.mail=fuState(row.iv);
 const plan=window.plannedPanel?.()||'';
 const advances=new Set((window.openAdvances?.()||[]).map(v=>v.id));
 const card=(id,label,amount,n)=>`<button data-filter="${id}"><span>${label}<em>${n}</em></span><b>${euros(amount)}</b></button>`;
 root().innerHTML=`<div id="pp-book" class="pp-core">
 <div class="topbar pp-title">${ppHeading('Facturen','Alle jaren · bedragen inclusief btw')}<div class="pp-actions">
 <button class="btn subtle" data-offer>${pi('plus')} Offerte</button>
 <button class="btn" data-new onclick="mInvoice()">${pi('plus')} Nieuwe factuur</button></div></div>
 <div class="pp-totals">${card('openstaand','Openstaand',a.open,a.openCount)}${card('vervallen','Waarvan vervallen',a.overdue,a.overdueCount)}${card('betaald','Betaald',a.paid,a.paidCount)}</div>
 ${fuSummary(rows)}
 ${plan?`<details class="pp-plan"><summary>Facturatieplanning ${pi('down')}</summary>${plan}</details>`:''}
 <section class="pp-card pp-list"><div class="pp-bookbar">
 <label class="pp-find">${pi('search')}<input type="search" aria-label="Zoek op nummer of klant" placeholder="Zoek op nummer of klant" id="invSearch" value="${esc(window.INVQ)}"></label>
 <select aria-label="Facturen sorteren" id="pp-sort"><option value="date">Nieuwste eerst</option><option value="due">Eerst vervallend</option><option value="sum">Hoogste bedrag</option><option value="name">Klant A–Z</option></select></div>
 <div class="tabs pp-filters" id="pp-tabs"></div>
 <div id="pp-results"></div></section></div>`;
 const host=ppById('pp-book'),size=25,results=ppById('pp-results'),tabs=ppById('pp-tabs'),sort=ppById('pp-sort');
 const filters=['alle','openstaand','vervallen','betaald','concept','creditnota','gepland','geannuleerd','nulsaldo','controle'].filter((id,i)=>i<4||rows.some(r=>r.status===id));
 filters.splice(2,0,'versturen');
 if(window.INVFILTER==='nakijken'||rows.some(r=>r.mail.key==='check'&&['openstaand','vervallen'].includes(r.status)))filters.push('nakijken');
 filters.push('verstuurd','onbekend');
 if(!filters.includes(window.INVFILTER))window.INVFILTER='alle';
 sort.value=ppSort||(['openstaand','vervallen'].includes(window.INVFILTER)?'due':'date');
 const match=(r,f)=>f==='versturen'?r.mail.key==='send':f==='verstuurd'?r.mail.key==='sent':f==='onbekend'?r.mail.key==='check':f==='nakijken'?r.mail.key==='check'&&['openstaand','vervallen'].includes(r.status):f==='alle'||r.status===f||(f==='openstaand'&&r.status==='vervallen');
 const title=r=>({factuur:'Factuur',voorschot:'Voorschot',creditnota:'Creditnota',eindfactuur:'Eindfactuur'}[r.type]||'Factuur');
 function render(){
  const q=(window.INVQ||'').trim().toLocaleLowerCase('nl-BE');
  const found=q?rows.filter(r=>(r.ref+' '+r.customer+' '+title(r)).toLocaleLowerCase('nl-BE').includes(q)):rows;
  const list=found.filter(r=>match(r,window.INVFILTER));
  const order=sort.value;
  if(order==='due')list.sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'));
  if(order==='sum')list.sort((a,b)=>b.total-a.total);
  if(order==='name')list.sort((a,b)=>a.customer.localeCompare(b.customer,'nl-BE'));
  tabs.innerHTML=filters.map(id=>`<button data-f="${id}" aria-pressed="${id===window.INVFILTER}">${id==='openstaand'?'Openstaand':ppNames[id]} <em>${found.filter(r=>match(r,id)).length}</em></button>`).join('');
  host.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===window.INVFILTER)));
  ppPage=Math.max(0,Math.min(ppPage,Math.ceil(list.length/size)-1));
  const begin=ppPage*size,end=Math.min(list.length,begin+size);
  results.innerHTML=list.length?`<div class="pp-columns"><span>Klant / nummer</span><span>Datum</span><span>Vervalt</span><span>Betaalstatus</span><span>Totaal</span><span></span></div>
   ${list.slice(begin,end).map((r,i)=>`<div class="pp-record">
   <button class="pp-entry" data-iv="${esc(r.id)}">
   <span><b>${esc(r.customer)}</b><small>${title(r)} · ${esc(r.ref)}</small><small class="fu-status" data-mail="${r.mail.key}">${esc(r.mail.text)}</small></span>
   <span>${ppFull(r.date)}</span><span>${ppFull(r.due)}</span>${ppStatus(r)}
   <strong>${r.total===null?'—':euros(r.total)}</strong></button>
   <button data-more="${i+begin}" aria-label="Acties voor ${esc(r.ref)}">•••</button></div>`).join('')}
   <div class="pp-foot"><span aria-live="polite">${begin+1}–${end} van ${list.length}</span><div class="pp-pager">
   <button data-pg="-1" aria-label="Vorige pagina" ${!begin?'disabled':''}>${pi('left')}</button>
   <button data-pg="1" aria-label="Volgende pagina" ${end===list.length?'disabled':''}>${pi('right')}</button></div></div>`:'<div class="pp-empty" role="status">Geen facturen gevonden. <button class="pp-link" data-filter="alle">Filters wissen</button></div>';
  results.querySelectorAll('[data-more]').forEach(b=>b.onclick=()=>{
   const r=list[Number(b.dataset.more)];
   const actions=[['Bekijken',()=>window.vInvoice(r.id)],['Download PDF',()=>window.invPdf(r.id)],['Bewerken',()=>window.mInvoice(r.id)]];
   if(['send','check','other'].includes(r.mail.key)||r.iv.mailChecked==='sent')actions.push(['Verzendstatus bijwerken',()=>fuCheck(r.iv)]);
   if(['send','check'].includes(r.mail.key))actions.splice(1,0,['Mail voorbereiden',()=>window.mailInv(r.id)]);
   if(advances.has(r.id))actions.push(['Eindfactuur maken',()=>window.mFinal(r.iv.customerId,r.id)]);
   if(['betaald','openstaand','vervallen'].includes(r.status))actions.push(r.status==='betaald'?['Zet terug op openstaand',()=>window.unpayInv(r.id)]:['Markeer als betaald',()=>window.payInv(r.id)]);
   actions.push(['Verwijderen…',()=>window.delInv(r.id)]);
   window.openM('Acties · '+r.ref,'<div class="pp-options">'+actions.map(([label],i)=>`<button class="btn subtle" data-option="${i}">${label}</button>`).join('')+'</div>','');
   ppById('mBody').querySelectorAll('[data-option]').forEach(o=>o.onclick=()=>{window.closeM();actions[Number(o.dataset.option)][1]();});
  });
 }
 ppById('invSearch').oninput=e=>{window.INVQ=e.target.value;ppPage=0;render();};
 sort.onchange=()=>{ppSort=sort.value;ppPage=0;render();};
 host.onclick=e=>{
  const b=e.target.closest('button');if(!b||b.disabled)return;
  const d=b.dataset;
  if(d.iv)return window.vInvoice(d.iv);
  if('offer' in d){window.mInvoice();const sel=ppById('i_type');if(sel){sel.value='offerte';sel.onchange?.();}return;}
  if(d.f||d.filter){
   window.INVFILTER=d.f||d.filter;
   if(d.filter){window.INVQ='';ppById('invSearch').value='';}
   ppSort=sort.value=['openstaand','vervallen'].includes(window.INVFILTER)?'due':'date';
   ppPage=0;render();
   if(d.filter)host.querySelector('.pp-list').scrollIntoView({block:'start'});
   tabs.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  if(d.pg){ppPage+=Number(d.pg);render();tabs.scrollIntoView({block:'start'});}
 };
 render();return true;
}
window.marleoInvoiceBook=ppBook;


function communicationNav(active){return `<nav id="st-communication-nav" class="st-section-nav" aria-label="E-mail en campagnes">${[['communication','Berichten'],['campagnes','Campagnes']].map(([route,label])=>`<button data-go="${route}" ${route===active?'aria-current="page"':''}>${label}</button>`).join('')}</nav>`;}
function syncCommunicationNav(){if(!allowed()||window.VIEW!=='campagnes'||document.getElementById('st-communication-nav'))return;const area=root();area.insertAdjacentHTML('afterbegin',communicationNav('campagnes'));bindRoutes(document.getElementById('st-communication-nav'));}
new MutationObserver(syncCommunicationNav).observe(root(),{childList:true});
const followDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(value||'')?value.split('-').reverse().join('/'):(value||'Nog niet gepland');
async function loadTeam(force=false){if(!allowed())return;if(teamPending)return teamPending;if(!force&&team&&Date.now()-lastTeam<25000)return team;
 teamPending=(async()=>{try{const r=await (window.MarleoAlerts?.team()??window.sb.functions.invoke('hq-team',{body:{action:'status'}}));if(r.error||!r.data?.ok)throw Error('Agentstatus kon niet worden geladen.');team=r.data;lastTeam=Date.now();teamError='';return team;}catch(e){teamError=e.message;return team;}finally{teamPending=null;}})();return teamPending;}
function bindRoutes(container=root()){container.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>window.go(b.dataset.go));container.querySelectorAll('[data-deal]').forEach(b=>b.onclick=()=>window.vDeal(b.dataset.deal));container.querySelectorAll('[data-record]').forEach(b=>b.onclick=()=>window.MarleoAgents?.open(b.dataset.record));}
function header(title,desc,action=''){return `<div class="st-topline"><span>${icon('home')} Marleo HQ <span>/</span> ${esc(title)}</span><span>${esc(new Date().toLocaleDateString('nl-BE',{timeZone:'Europe/Brussels',weekday:'long',day:'numeric',month:'long'}))}</span></div><header class="st-header"><div><span class="st-eyebrow">JOUW BEDRIJF. ÉÉN WERKPLEK.</span><h1>${esc(title)}</h1><p>${esc(desc)}</p></div><div class="st-actions">${action}</div></header>`;}
const homeParts=new Map();
function homePart(id,html){const el=document.getElementById(id);if(!el||homeParts.get(id)===html)return;if(el.contains(document.activeElement)&&document.activeElement!==document.body)return;el.innerHTML=html;homeParts.set(id,html);}
function opsDesk(){
 const box=document.getElementById('ops-desk'),d=window.DATA||{}
 if(!box)return
 const customers=d.customers||[],sites=d.monitor||[],leads=(d.deals||[]).filter(x=>x.stage==='nieuw'&&x.naam)
 const signature=JSON.stringify([customers.map(c=>[c.id,c.name]),sites,leads.map(l=>[l.id,l.naam])])
 if(box._sig===signature)return
 box._sig=signature
 const opts=(a,f)=>a.map((x,i)=>'<option value="'+i+'">'+esc(f(x))+'</option>').join('')
 box.innerHTML=`<h2>Werkbank</h2><p>Maak een concept of plan een actie. Alleen zichtbaar in HQ.</p>
 <details><summary>Klanten · support, partners en offertes</summary>
 <label>Klant<select id="op-c"><option value="">Kies een klant</option>${opts(customers,x=>x.name)}</select></label>
 <div id="op-info"></div><label>Onderwerp<input id="op-sub" maxlength="160" placeholder="Bijv. contactformulier aanpassen"></label>
 <button data-job="Support">Supporttaak aanmaken</button><button data-job="Partner">Doorverwijzing registreren</button><button id="op-quote">Nieuwe offerte openen</button>
 <label>Optionele diensten · richtprijzen per maand<select id="op-price">${opts(['Monitoring €9','Technische controles €19','Google Business €29','AI-chatbot €39','E-mailmarketing €49','SEO €79','AI-receptie €99','Social media €149','CRM €99'],x=>x)}</select></label>
 <button data-job="Abonnement">Prijsvoorstel voorbereiden</button><small>Controleer kosten en btw. Start geen abonnement of factuur.</small>
 <p role="status" id="op-msg"></p></details>
 <details><summary>Scanner · status en rapporten</summary><label>Website<select id="op-site">${opts(sites,x=>x.name||x.url)}</select></label><div id="op-links"></div><button id="op-report">Meetrapport afgelopen 30 dagen maken</button><p style="white-space:pre-line" id="op-out" role="status"></p><a href="/website-audit/" target="_blank" rel="noopener">Andere website scannen ↗</a></details>
 <details><summary>Studio · lokaal websitevoorbeeld</summary><label>Nieuwe lead<select id="op-lead"><option value="">Kies een lead</option>${opts(leads,x=>[x.naam,x.plaats].filter(Boolean).join(' · '))}</select></label><label>Belangrijkste dienst<input id="op-service" maxlength="100" placeholder="Bijv. dakrenovatie"></label><label>Eigen projectfoto<input id="op-img" type="file" accept="image/png,image/jpeg,image/webp"></label><button id="op-make">Voorbeeld maken</button><div id="op-preview"></div></details>
 <details><summary>Connect · digitale contactkaart</summary><div style="background:#f8f8f8;color:#161616;padding:22px;border-radius:14px;text-align:center"><strong style="font-size:24px;color:#111">marleo.tech</strong><p style="color:#111!important">Websites · CRM · AI · IT</p><img width="200" style="max-width:100%;image-rendering:pixelated" alt="QR-code Marleo contactpagina" src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAJQAAACUCAYAAAB1PADUAAAAAklEQVR4AewaftIAAATOSURBVO3BQY4cSRIEQdNA/f/Lun30UwCJ9GpyuCaCP1K15KRq0UnVopOqRSdVi06qFp1ULTqpWnRSteikatFJ1aKTqkUnVYtOqhadVC06qVr0yUtAfpOaGyC/Sc0E5A01E5DfpOaNk6pFJ1WLTqoWfbJMzSYgT6iZgNyomYA8AeRGzQ2QJ9RsArLppGrRSdWik6pFn3wZkCfUPAHkCTUTkBs1E5BJzQ2QbwLyhJpvOqladFK16KRq0Sf/GDVvqJmAPAFkUjMBmdT8S06qFp1ULTqpWvTJ/zk1N2omIBOQSc0TQCY1/2UnVYtOqhadVC365MvU/ElAnlBzo+YNNROQN9T8TU6qFp1ULTqpWvTJMiB/MzUTkBsgk5oJyKRmAjKpeQPI3+ykatFJ1aKTqkWfvKTmbwLkBsifBGRSc6Pmv+SkatFJ1aKTqkX4Iy8AmdRMQDapeQPIpOYNIDdq3gCySc03nVQtOqladFK16JOX1ExAbtRMQG7U3ADZBOQJNTdAfpOaJ4BMat44qVp0UrXopGrRJy8BmdTcAJnUTEAmIDdqJiCTmhsgbwCZ1NyomYBMap4A8oaaTSdVi06qFp1ULfrkDwMyqbkBcqNmAjKpeULNBGRSc6NmAvIGkEnNBGRSMwGZ1Gw6qVp0UrXopGrRJy+pmYC8AeRGzQTkRs0TaiYgTwCZ1NyoeULNE0AmNd90UrXopGrRSdUi/JFFQG7UTEAmNW8AeULNE0Bu1ExAbtRMQN5Q8wSQSc0bJ1WLTqoWnVQt+uTL1LwB5EbNpGYCMql5Q80NkBs1N2omIJOaGyA3aiY1m06qFp1ULTqpWvTJS0AmNTdAnlBzA2RScwPkRs0EZFIzAZnU/CYgk5obIJOaTSdVi06qFp1ULfrkl6l5Asik5gk1E5BJzY2aJ4BMaiYgk5oJyKRmAjKpmYDcqPmmk6pFJ1WLTqoW4Y+8AGRSMwGZ1HwTkEnNE0CeUPMEkG9SMwGZ1ExAJjVvnFQtOqladFK16JM/DMikZgLyTUDeADKpuVEzAZnUTEC+Sc2mk6pFJ1WLTqoWffJlaiYgN0AmNU8A2aRmAjKpuQFyo2YCcqNmAnKjZgIyqdl0UrXopGrRSdWiT74MyKTmBsgE5EbNDZAn1ExAngByo2YC8gSQJ4DcAJnUvHFSteikatFJ1SL8kf8wIDdqJiA3am6AvKFmAjKpeQLIJjVvnFQtOqladFK16JOXgPwmNZOaCciNmjfU3ACZ1ExAngAyqXlDzTedVC06qVp0UrXok2VqNgG5ATKpeQLIpGYCMqmZgExqNql5Qs0NkEnNppOqRSdVi06qFn3yZUCeUPM3UfMGkEnNBGQCsgnIpGYCMql546Rq0UnVopOqRZ/8Y4BMam7UTECeUDMBuQEyqdkE5Ak1m06qFp1ULTqpWvTJP0bNBOQNNROQCciNmgnIE0A2AZnUbDqpWnRSteikatEnX6bmm9RMQG7UbFIzAZmATGomIJOaSc0E5Ak1E5BvOqladFK16KRq0SfLgPwmIE8AmdRMQN5QcwNkUjMBmdTcqLkBMqn5ppOqRSdVi06qFuGPVC05qVp0UrXopGrRSdWik6pFJ1WLTqoWnVQtOqladFK16KRq0UnVopOqRSdVi06qFv0Pj4IvRts8T2MAAAAASUVORK5CYII="></div><a href="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAJQAAACUCAYAAAB1PADUAAAAAklEQVR4AewaftIAAATOSURBVO3BQY4cSRIEQdNA/f/Lun30UwCJ9GpyuCaCP1K15KRq0UnVopOqRSdVi06qFp1ULTqpWnRSteikatFJ1aKTqkUnVYtOqhadVC06qVr0yUtAfpOaGyC/Sc0E5A01E5DfpOaNk6pFJ1WLTqoWfbJMzSYgT6iZgNyomYA8AeRGzQ2QJ9RsArLppGrRSdWik6pFn3wZkCfUPAHkCTUTkBs1E5BJzQ2QbwLyhJpvOqladFK16KRq0Sf/GDVvqJmAPAFkUjMBmdT8S06qFp1ULTqpWvTJ/zk1N2omIBOQSc0TQCY1/2UnVYtOqhadVC365MvU/ElAnlBzo+YNNROQN9T8TU6qFp1ULTqpWvTJMiB/MzUTkBsgk5oJyKRmAjKpeQPI3+ykatFJ1aKTqkWfvKTmbwLkBsifBGRSc6Pmv+SkatFJ1aKTqkX4Iy8AmdRMQDapeQPIpOYNIDdq3gCySc03nVQtOqladFK16JOX1ExAbtRMQG7U3ADZBOQJNTdAfpOaJ4BMat44qVp0UrXopGrRJy8BmdTcAJnUTEAmIDdqJiCTmhsgbwCZ1NyomYBMap4A8oaaTSdVi06qFp1ULfrkDwMyqbkBcqNmAjKpeULNBGRSc6NmAvIGkEnNBGRSMwGZ1Gw6qVp0UrXopGrRJy+pmYC8AeRGzQTkRs0TaiYgTwCZ1NyoeULNE0AmNd90UrXopGrRSdUi/JFFQG7UTEAmNW8AeULNE0Bu1ExAbtRMQN5Q8wSQSc0bJ1WLTqoWnVQt+uTL1LwB5EbNpGYCMql5Q80NkBs1N2omIJOaGyA3aiY1m06qFp1ULTqpWvTJS0AmNTdAnlBzA2RScwPkRs0EZFIzAZnU/CYgk5obIJOaTSdVi06qFp1ULfrkl6l5Asik5gk1E5BJzY2aJ4BMaiYgk5oJyKRmAjKpmYDcqPmmk6pFJ1WLTqoW4Y+8AGRSMwGZ1HwTkEnNE0CeUPMEkG9SMwGZ1ExAJjVvnFQtOqladFK16JM/DMikZgLyTUDeADKpuVEzAZnUTEC+Sc2mk6pFJ1WLTqoWffJlaiYgN0AmNU8A2aRmAjKpuQFyo2YCcqNmAnKjZgIyqdl0UrXopGrRSdWiT74MyKTmBsgE5EbNDZAn1ExAngByo2YC8gSQJ4DcAJnUvHFSteikatFJ1SL8kf8wIDdqJiA3am6AvKFmAjKpeQLIJjVvnFQtOqladFK16JOXgPwmNZOaCciNmjfU3ACZ1ExAngAyqXlDzTedVC06qVp0UrXok2VqNgG5ATKpeQLIpGYCMqmZgExqNql5Qs0NkEnNppOqRSdVi06qFn3yZUCeUPM3UfMGkEnNBGQCsgnIpGYCMql546Rq0UnVopOqRZ/8Y4BMam7UTECeUDMBuQEyqdkE5Ak1m06qFp1ULTqpWvTJP0bNBOQNNROQCciNmgnIE0A2AZnUbDqpWnRSteikatEnX6bmm9RMQG7UbFIzAZmATGomIJOaSc0E5Ak1E5BvOqladFK16KRq0SfLgPwmIE8AmdRMQN5QcwNkUjMBmdTcqLkBMqn5ppOqRSdVi06qFuGPVC05qVp0UrXopGrRSdWik6pFJ1WLTqoWnVQtOqladFK16KRq0UnVopOqRSdVi06qFv0Pj4IvRts8T2MAAAAASUVORK5CYII=" download="Marleo-Contact.png">QR-code downloaden</a><a href="/contact/" target="_blank" rel="noopener">Contactpagina ↗</a></details><details><summary>Academy · aan de slag</summary><p>1. Open een lead bij Pipeline. Controleer bron, eerdere contacten en afmeldingen.</p><p>2. Kies die lead bij Studio. Vul een bevestigde dienst in en gebruik een foto waarvoor je toestemming hebt. Het voorbeeld blijft lokaal.</p><p>3. Bekijk de websitecontrole. Deel een rapport pas nadat je het domein en de meetperiode hebt gecontroleerd.</p><p>4. Volg een klantvraag op via Support. Werk de taak bij en vink ze af zodra het probleem is opgelost.</p></details>`
 const get=id=>box.querySelector('#op-'+id),client=()=>customers[get('c').value],msg=t=>get('msg').textContent=t
 get('c').onchange=()=>{const c=client();get('info').textContent=c?((d.tasks||[]).filter(t=>t.customerId===c.id&&!t.done).length+' open taken · '+(d.invoices||[]).filter(i=>i.customerId===c.id&&i.type==='offerte').length+' offertes'):'';msg('');get('sub').value=''}
 box.querySelectorAll('[data-job]').forEach(b=>b.onclick=()=>{
 const c=client(),kind=b.dataset.job,sub=kind==='Abonnement'?get('price').selectedOptions[0].textContent+' per maand':get('sub').value.trim()
 if(!c||!sub)return msg('Kies een klant en vul het onderwerp in.')
 const title=kind+' · '+c.name+' · '+sub,existing=d.tasks.find(t=>!t.done&&t.customerId===c.id&&t.title===title)
 if(existing)return window.mTaskEdit(existing.id)
 const key='desk-'+crypto.randomUUID()
 if(!window.saveData||!window.mTaskEdit)return msg('Taken zijn nog niet beschikbaar. Vernieuw HQ.');d.tasks.push({key,id:crypto.randomUUID(),title,due:day(),prio:'normaal',customerId:c.id,desc:kind==='Abonnement'?'Intern voorstel. Controleer marge, btw en voorwaarden.':'Vul de details en volgende stap aan.',done:false,auto:false,created:Date.now()})
 window.saveData();msg('Taak aangemaakt. Vul de details aan.');window.mTaskEdit(d.tasks.find(t=>t.key===key).id)
 })
 get('quote').onclick=()=>{const c=client();if(!c)return msg('Kies eerst een klant.');window.mInvoice();const t=document.getElementById('i_type');if(t){t.value='offerte';t.dispatchEvent(new Event('change'));window.custPickerSet('i_cust',c.id)}}
 const site=()=>sites[get('site').value]
 get('site').onchange=()=>{get('out').textContent='';get('links').innerHTML=site()?'<a href="/website-audit/?url='+encodeURIComponent(site().url)+'" target="_blank" rel="noopener">Gratis website-audit openen ↗</a>':''}
 get('site').onchange()
 get('report').onclick=async()=>{const s=site(),o=get('out');if(!s)return;o.textContent='Metingen ophalen…'
 try{const {data,error}=await window.sb.from('monitor_checks').select('ok,ms,checked_at').eq('user_id',OWNER).eq('url',s.url).gte('checked_at',new Date(Date.now()-2592000000).toISOString()).order('checked_at',{ascending:false}).limit(1000)
 if(error)throw error;if(site()!==s)return
 const times=data.filter(x=>Number.isFinite(x.ms)),ok=data.filter(x=>x.ok===true).length
 o.textContent=s.name+' · '+s.url+'\n'+(data.length?ok+' van '+data.length+' controles geslaagd. Laatste meting '+stamp(data[0].checked_at)+'. '+(times.length?'Gemiddelde responstijd '+Math.round(times.reduce((a,t)=>a+t.ms,0)/times.length)+' ms. ':'')+(ok<data.length?'Controleer de afwijkingen bij Uptime en beheer.':'')+(data.length===1000?' Alleen laatste 1000 controles.':''):'Geen metingen voor dit adres in de afgelopen 30 dagen.')
 }catch{if(site()===s)o.textContent='Metingen konden niet worden opgehaald.'}}
 get('make').onclick=()=>{const l=leads[get('lead').value],a=get('service').value.trim(),p=get('preview'),file=get('img').files[0]
 if(!l||!a){p.textContent='Kies een lead en vul een dienst in.';return}
 if(file&&(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>8000000)){p.textContent='Kies een PNG, JPEG of WebP tot 8 MB.';return}
 const show=src=>{const html='<meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><meta name=robots content=noindex><style>body{margin:0;background:#101b28;color:white;font:18px system-ui}main{padding:7vw}h1{font-size:clamp(32px,7vw,92px);line-height:1;overflow-wrap:anywhere}b{color:#ffd39e}img{width:100%;max-height:48vh;object-fit:cover}p{line-height:1.6}</style><main><b>'+esc(l.naam)+'</b><h1>'+esc(a)+'</h1><p>'+esc(l.plaats||'')+'</p>'+(src?'<img alt="" src="'+src+'">':'')+'<p>Een project in gedachten? Bespreek je plannen met '+esc(l.naam)+'.</p><footer>Ontwerpvoorstel · Marleo Tech</footer></main>'
 p.innerHTML='<iframe title="Voorbeeld" sandbox style="width:100%;height:360px;border:0"></iframe><a download="Marleo-concept.html">HTML downloaden</a>';p.firstChild.srcdoc=html;const u=URL.createObjectURL(new Blob([html],{type:'text/html'}));p.lastChild.href=u;setTimeout(()=>URL.revokeObjectURL(u),600000)}
 if(!file)return show('');const r=new FileReader();r.onload=()=>show(r.result);r.readAsDataURL(file)}
}
function workOverview(){
 const el=document.getElementById('mq'),d=window.DATA||{},today=day()
 if(!el)return
 const tasks=(d.tasks||[]).filter(t=>/^(emma|max|ops|desk|report)-/.test(t.key||'')).sort((a,b)=>a.due.localeCompare(b.due))
 const leads=(d.deals||[]).filter(x=>x.kanaal==='Dagselectie'&&x.stage==='nieuw'&&x.created&&day(new Date(+x.created))===today)
 const open=tasks.filter(t=>!t.done&&t.due<=today)
 const item=t=>'<button data-mtask="'+esc(t.id)+'"><span>'+esc(t.title)+'<small>'+esc(t.due)+(t.done?' · Afgerond':t.due<today?' · Achterstallig':' · Open')+'</small></span>Bekijken →</button>'
 homePart('mq-next',open.map(item).join('')+leads.map(x=>'<button data-deal="'+esc(x.id)+'"><span>'+esc(x.naam)+'<small>Alex · '+esc(x.plaats)+' · '+(x.note?.includes('Concept Alex')?'Bericht nakijken':'Lead bekijken')+'</small></span>Open →</button>').join('')||'<p>Geen open dagselectie of agenttaken voor vandaag.</p>')
 homePart('mq-later',tasks.filter(t=>!open.includes(t)).reverse().slice(0,30).sort((a,b)=>Number(a.done)-Number(b.done)||a.due.localeCompare(b.due)).map(item).join('')||'<p>Geen andere resultaten.</p>')
 el.onclick=e=>{const b=e.target.closest('[data-mtask]');if(b)window.mTaskEdit(b.dataset.mtask)}
 const source=d.monitor||[],key=JSON.stringify(source)
 if(el._key===key&&Date.now()-el._last<60000)return
 el._key=key;el._last=Date.now()
 const query=el.querySelector('input'),filter=el.querySelector('select'),list=el.querySelector('#mq-list'),status=el.querySelector('#mq-count')
 let checks=new Map(),msg='Metingen ophalen…'
 function draw(){
 const all=source.map(s=>{
 const u=s.url.replace(/\/+$/,''),v=checks.get(u)
 const k=s.active===false?'Pauze':!v?'Geen meting':Date.now()-Date.parse(v.checked_at)>7200000?'Verouderd':v.ok?'Online':'Controleren'
 return {name:s.name,url:u,k,hint:v?stamp(v.checked_at)+' · '+(v.status||'geen HTTP-status')+(v.ms!=null?' · '+v.ms+' ms':''):'Nog geen recente meting'}
 })
 all.push({name:'Air Masters Stables',url:'https://marleo.tech/bekijk/air-masters-stables/',k:'Portfolio',hint:'Alleen voorbeeld · geen live domein'})
 const count=t=>all.filter(x=>x.k===t).length
 const visible=all.filter(x=>(!filter.value||x.k===filter.value)&&(x.name+' '+x.url).toLowerCase().includes(query.value.toLowerCase().trim()))
 status.textContent=all.length+' projecten · '+(msg||count('Online')+' online · '+count('Controleren')+' controleren · '+(count('Geen meting')+count('Verouderd'))+' zonder recente meting')+' · '+visible.length+' getoond'
 list.innerHTML=visible.sort((a,b)=>Number(b.k==='Controleren')-Number(a.k==='Controleren')||a.name.localeCompare(b.name)).map(x=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(/^https?:\/\//i.test(x.url)?x.url:'#')+'"><span>'+esc(x.name||x.url)+'<small>'+esc(x.url.replace(/^https?:\/\//,'')+(/\.(dev|netlify.app)$/.test(x.url)?' · voorbeeld':'') )+'</small><small>'+esc(x.hint)+'</small></span><strong data-k="'+x.k+'">'+x.k+' ↗</strong></a>').join('')||'<p>Geen projecten voor dit filter.</p>'
 }
 query.oninput=filter.onchange=draw;draw()
 ;(async()=>{try{const r=await window.sb.from('monitor_checks').select('url,ok,status,ms,checked_at').eq('user_id',OWNER).gte('checked_at',new Date(Date.now()-86400000).toISOString()).order('checked_at',{ascending:false}).limit(1000)
 if(r.error)throw r.error
 for(const x of r.data)if(!checks.has(x.url))checks.set(x.url,x)
 msg=''
 }catch{msg='Metingen niet beschikbaar'}if(el.isConnected&&el._key===key)draw()})()
}

const mqStyle=document.createElement('style');mqStyle.textContent="#home-dashboard #mq{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin:16px 0;grid-column:1/-1;color:#202034}\n#mq section{min-width:0;background:white;border:1px solid #dedde6;border-radius:17px;padding:clamp(14px,2vw,24px)}\n#mq section h2{font-size:20px!important;color:#191927!important;margin:0 0 6px}#mq section p,#mq small{display:block;color:#545568!important;font:400 14px/1.5 system-ui!important;margin:4px 0 10px}\n#mq button,#mq a,#mq summary,#mq select,#mq input{box-sizing:border-box!important;display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:pointer;width:100%;min-height:46px;padding:12px 3px!important;font:600 14px/1.35 system-ui!important;color:#242337!important;background:white!important;text-align:left;border:0!important;border-top:1px solid #e8e7ee!important;text-decoration:none}\n#mq span{min-width:0;overflow-wrap:anywhere;flex:1}#mq small{margin:2px 0 0}#mq strong{font-size:12px;color:#625339}#mq strong[data-k=Online]{color:#05664d}#mq strong[data-k=Controleren]{color:#ae163c}\n#mq .mq-actions{display:flex;gap:7px;margin:10px 0 0;flex-wrap:wrap}#mq .mq-actions>*{flex:1 1 124px;min-width:0;justify-content:center;padding:9px!important;border-radius:10px!important;border:1px solid #cdcdd9!important;font-size:16px!important}\n#mq .mq-actions button{background:#242135!important;color:white!important;font-size:14px!important}#mq :is(a,button,summary):hover{background:#fff1ed!important;color:#912340!important}#mq summary{color:#982047!important}\n#mq-list,#mq-next,#mq-later{max-height:300px;overflow:auto;scrollbar-width:thin}#mq-list{margin-top:10px}\n@media(max-width:940px){#home-dashboard #mq{grid-template-columns:minmax(0,1fr)}}\n@media(max-width:760px){html body.hq-studio #appView #mainArea{min-width:0!important;width:100%!important;max-width:100vw!important;box-sizing:border-box!important;margin-left:0!important;padding-inline:12px!important;overflow-x:auto!important}\nbody.hq-studio #mainArea :is(.home-welcome,.topbar,.cc-head,.st-head,.sb-heading){flex-wrap:wrap!important;gap:10px!important}\nbody.hq-studio #mainArea :is(.home-columns,.home-agent-grid,.ws-grid,.cc-grid){display:grid!important;grid-template-columns:minmax(0,1fr)!important}\nbody.hq-studio #mainArea :is(.home-panel,.home-columns>*,.panelbox,.cc-workspace,.st-page,#home-dashboard){min-width:0!important;max-width:100%!important;box-sizing:border-box!important;overflow-wrap:anywhere}\nbody.hq-studio #mainArea :is(.home-panel,.panelbox,.cc-table-wrap){overflow-x:auto}\nbody.hq-studio :is(#mainArea,#mBox) :is(input,textarea,select){min-width:0!important;max-width:100%!important;font-size:16px!important}\nbody.hq-studio :is(#mainArea,#mBox,#sidebar) :is(.btn,.home-row,.navmenu button){min-height:44px!important;white-space:normal!important}\nbody.hq-studio #mBackdrop #mBox{box-sizing:border-box!important;max-width:100vw!important;max-height:95dvh!important}body.hq-studio #mBox #mBody{overflow:auto!important;min-height:0}\nbody.hq-studio #sidebar.open{max-width:92vw!important;overflow-y:auto!important;max-height:100dvh!important}\nbody.hq-studio #mainArea .home-summary{grid-template-columns:repeat(2,minmax(0,1fr))!important}body.hq-studio #mainArea .home-summary button{min-width:0!important;white-space:normal!important;overflow-wrap:anywhere}}";document.head.append(mqStyle);
function dashboard(){
 if(!allowed())return;
 if(window.VIEW==='studio')return ppHome();
 if(window.VIEW!=='workbench')return;
 const s=dashboardData(window.DATA||{},team?.items||[]),ready=!!team;
 if(!document.getElementById('home-dashboard')){
  homeParts.clear();root().innerHTML=`<div id="home-dashboard"><header class="home-welcome"><div><span class="home-eyebrow">MIJN WERKRUIMTE / OVERZICHT</span><h1>Werkbank</h1><p>Jouw acties, websites en verkoop op één plek.</p></div><button class="home-secondary" id="home-refresh" aria-label="Overzicht vernieuwen" title="Overzicht vernieuwen">Overzicht vernieuwen</button></header><div id="mq"><section><h2>Wat vraagt jouw aandacht?</h2><p>Open een concept of lead om het te bekijken. Er wordt niets automatisch verstuurd vanuit dit overzicht.</p><button id="open-workbench" onclick="document.getElementById(\x27ops-desk\x27).scrollIntoView({block:\x27start\x27})">Naar werkbank · klanten, scanner en Studio ↓</button><div id="mq-review"></div><div id="mq-next"></div><details><summary>Planning en afgewerkte agenttaken</summary><div id="mq-later"></div></details><details><summary>Wat hebben mijn agents gedaan?</summary><div id="mq-history"></div></details><div class="mq-actions"><button data-go="tasks">Alle taken</button><button data-go="agentcenter">Agentactiviteit</button></div></section><section><h2>Mijn websites</h2><p id="mq-count" aria-live="polite"></p><div class="mq-actions"><input type="search" aria-label="Zoek website" placeholder="Zoek klant of domein"><select aria-label="Filter op status"><option value="">Alle statussen</option><option>Controleren</option><option>Online</option><option>Geen meting</option><option>Verouderd</option><option>Pauze</option><option>Portfolio</option></select></div><div id="mq-list"></div><div class="mq-actions"><button data-go="monitor">Uptime en beheer</button><button data-go="websites">Portfolio</button></div></section><section id="ops-desk" style="grid-column:1/-1;scroll-margin-top:100px"></section></div><div id="home-summary" class="home-summary"></div><div class="home-columns"><section class="home-panel home-agenda"><header><div><h2>Overige opvolging</h2><p>Opvolgingen, open taken en resultaten om te controleren</p></div><button class="home-link" data-go="tasks">Alle taken →</button></header><div id="home-actions" class="home-list"></div></section><section class="home-panel home-agents"><header><div><h2>Je digitale team</h2><p>Je agents en hun actuele status</p></div><button class="home-link" data-go="agentcenter">Open agents →</button></header><div id="home-agent-grid" class="home-agent-grid"></div><div id="home-status" class="home-status" role="status"></div></section><section class="home-panel home-customers"><header><div><h2>Recente deals</h2><p>Bedrijven in je pipeline en hun volgende opvolging</p></div><button class="home-link" data-go="pipeline">Alle deals →</button></header><div id="home-customers"></div></section><section class="home-panel home-correspondence"><header><div><h2>Recente correspondentie</h2><p>Geregistreerde agentacties en verzendingen</p></div><button class="home-link" data-go="communication">Alle berichten →</button></header><div id="home-activity" class="home-list"></div></section><section class="home-panel home-pipeline"><header><div><h2>Je verkooppipeline</h2><p>Van eerste contact tot offerte</p></div><button class="home-link" data-go="pipeline">Open deals →</button></header><div id="home-pipeline"></div></section></div><footer class="home-footer">Statusupdates verversen automatisch. Een geplande agent is niet voortdurend aan het werk.</footer></div>`;
  document.getElementById('home-dashboard').onclick=e=>{const route=e.target.closest('[data-go]'),deal=e.target.closest('[data-deal]');if(route)window.go(route.dataset.go);else if(deal)window.vDeal(deal.dataset.deal);};
  document.getElementById('home-refresh').onclick=async e=>{const b=e.currentTarget;document.getElementById("mq")._last=0;b.disabled=true;b.textContent='Bijwerken…';await loadTeam(true);if(['studio','workbench'].includes(window.VIEW))dashboard();b.disabled=false;b.textContent='Overzicht vernieuwen';};
 }
 workOverview();opsDesk();
 prospectDesk();
 homePart('mq-review',(!ready?'<p>'+ (teamError?'Agentstatus niet beschikbaar':'Agentresultaten ophalen…')+'</p>':s.review.length?'<button data-go="agentcenter">'+s.review.length+' resultaten wachten op je beoordeling →</button>':'')+(s.due.length?'<button data-go="pipeline">'+s.due.length+' deals op te volgen →</button>':''))

 const contacts=[...(window.DATA?.deals||[])].slice(-5).reverse();
 homePart('home-customers',contacts.length?`<div class="home-contact-scroll"><table class="home-contact-table"><thead><tr><th>Bedrijf / contact</th><th>Status</th><th>Volgende opvolging</th><th></th></tr></thead><tbody>${contacts.map(d=>`<tr><td><span class="contact-initial">${esc((d.naam||'?').slice(0,1).toUpperCase())}</span><b>${esc(d.naam||'Naam ontbreekt')}</b></td><td><span class="home-agent-state">${esc(({nieuw:'Nieuw',gecontacteerd:'Benaderd',gesprek:'In gesprek',demo:'Demo',offerte:'Offerte',gewonnen:'Klant',verloren:'Afgesloten'})[d.stage]||d.stage||'Nieuw')}</span></td><td>${esc(followDate(d.follow))}</td><td><button class="home-link" data-deal="${esc(d.id)}" aria-label="Open ${esc(d.naam||'contact')}">Openen →</button></td></tr>`).join('')}</tbody></table></div>`:'<p class="home-empty">Je hebt nog geen deals. Maak een deal aan of zoek nieuwe leads.</p>');
 const pending=ready?s.review.length:'—';
 homePart('home-summary',`<button data-go="agentcenter"><span>Wacht op jouw controle</span><strong>${pending}</strong><small>Concepten & agentresultaten →</small></button><button data-go="tasks"><span>Open taken</span><strong>${s.tasks.length}</strong><small>Bekijk je actielijst →</small></button><button data-go="pipeline"><span>Opvolging nodig</span><strong>${s.due.length}</strong><small>Vandaag of achterstallig →</small></button>`);
 const definitions=[['research','Onderzoeksagent','Controleert bedrijven en contactgegevens.','search'],['sales','Verkoopagent','Bereidt voorstellen en opvolging voor.','users'],['marketing','Marketingagent','Maakt campagneconcepten voor je doelgroep.','mail'],['triage','Postvakagent','Controleert mailmetadata en open taken.','task']];
 homePart('home-agent-grid',definitions.map(([id,label,desc,k])=>{const a=team?.agents?.find(a=>a.id===id);const status=teamError?'Status verouderd':!ready?'Status ophalen…':!a?'Geen status':!a.enabled?'Gepauzeerd':a.status==='running'?(Date.now()-Date.parse(a.last_started)<1800000?'Aan het werk':'Status verouderd'):a.status==='error'?'Controle nodig':a.next_run?'Gepland':a.last_finished?'Afgerond':'Wacht';return `<button class="home-agent" data-go="agentcenter"><span class="home-agent-icon">${icon(k)}</span><span class="home-agent-state ${status==='Aan het werk'?'working':a?.status==='error'?'attention':''}">${esc(status)}</span><h3>${label}</h3><p>${desc}</p><small>${a?.last_finished?'Laatste uitvoering '+stamp(a.last_finished):'Details & werkvoorraad bekijken →'}</small></button>`;}).join(''));
 homePart('home-status',teamError?`<span class="home-error">${esc(teamError)} Gebruik ‘Overzicht vernieuwen’ om opnieuw te proberen.</span>`:ready?`${s.review.length} resultaten wachten op je controle. Laatste statuscontrole: ${stamp(lastTeam)}.`:'De actuele agentstatus wordt opgehaald. Je kunt ondertussen gewoon verder werken.');
 const actions=[...(ready&&s.review.length?[{label:s.review.length+' agentresultaten controleren',hint:'Bekijk de inhoud voordat je goedkeurt',route:'agentcenter'}]:[]),...s.due.slice(0,3).map(d=>({label:d.naam||'Bedrijf opvolgen',hint:'Opvolging · '+followDate(d.follow),deal:d.id})),...s.tasks.filter(t=>!/^(emma|max)-/.test(t.key||"")).slice(0,4).map(t=>({label:t.title||t.text||'Open taak',hint:t.due?'Taak · '+followDate(t.due):'Nog geen datum',route:'tasks'}))].slice(0,5);
 homePart('home-actions',actions.map((x,i)=>`<button class="home-row" ${x.deal?'data-deal="'+esc(x.deal)+'"':'data-go="'+x.route+'"'}><span class="home-number">${i+1}</span><span><b>${esc(x.label)}</b><small>${esc(x.hint)}</small></span><span>→</span></button>`).join('')||'<p class="home-empty">Geen open opvolgingen of taken. Je kunt nieuwe taken toevoegen vanuit Taken & opvolging.</p>');
 const recent=(team?.items||[]).filter(i=>['sent','done','failed','uncertain'].includes(i.status)).sort((a,b)=>Date.parse(b.sent_at||b.updated_at||b.created_at)-Date.parse(a.sent_at||a.updated_at||a.created_at)).slice(0,4);
 homePart('mq-history',recent.map(i=>'<button data-go="'+(i.kind==='email'?'communication':'agentcenter')+'"><span>'+esc(i.subject||i.title||'Agentactie')+'<small>'+esc(stamp(i.sent_at||i.updated_at||i.created_at))+' · '+esc(({sent:'Verstuurd',done:'Afgerond',failed:'Mislukt',uncertain:'Resultaat controleren'})[i.status])+'</small></span>Details →</button>').join('')||'<p>Geen recente resultaten geladen.</p>')
 homePart('home-activity',recent.map(i=>`<button class="home-row" data-go="${i.kind==='email'?'communication':'agentcenter'}"><span class="home-agent-icon">${icon(i.kind==='email'?'mail':'task')}</span><span><b>${esc(shortText(i.subject||i.title,85))}</b><small>${esc(i.recipient||'Agentresultaat')} · ${stamp(i.sent_at||i.updated_at)}</small></span><span class="home-agent-state">${esc(mailLabels[i.status]||(i.status==='done'?'Afgerond':'Controle nodig'))}</span></button>`).join('')||`<p class="home-empty">${ready?'Nog geen afgeronde agentacties. Campagnemails vind je bij E-mail & campagnes.':teamError?'Activiteit kon niet worden opgehaald.':'Activiteit wordt opgehaald…'}</p>`);
 homePart('home-pipeline',`<div class="home-pipeline-total"><strong>${s.open.length}</strong><span>open deals</span><button class="home-link" data-go="websiteleads">Nieuwe leads zoeken →</button></div><div class="home-phases">${s.stages.map(x=>`<button data-go="pipeline"><span>${x.label}</span><b>${x.count}</b><i style="--phase-width:${s.open.length?Math.round(x.count/s.open.length*100):0}%"></i></button>`).join('')}</div><p class="home-note">Verzonden betekent aanvaard door de verzenddienst. Afleverbevestigingen vind je bij E-mail.</p>`);
}
let mailState={tab:'all',q:'',from:'',to:'',filters:false},mails=[],mailLoaded=false,mailErrors=[],offset=0,more=false,mailBusy=false;
async function loadMails(reset=true){if(mailBusy||!allowed())return;mailBusy=true;if(reset)offset=0;mailErrors=[];setMailMessage('Berichten ophalen…');try{const size=100;const results=await Promise.allSettled([window.sb.from('hq_team_items').select('id,kind,status,recipient,subject,body,detail,created_at,updated_at,sent_at,provider_id,error').eq('user_id',OWNER).eq('kind','email').order('created_at',{ascending:false}).range(offset,offset+size-1),window.sb.from('mail_queue').select('id,to_email,subject,body_text,status,error,created_at,sent_at,send_at,resend_id,delivered_at,bounced,deal_id').order('created_at',{ascending:false}).range(offset,offset+size-1)]);let found=[];more=false;results.forEach((result,i)=>{const source=i?'queue':'agent';if(result.status==='rejected'||result.value.error){mailErrors.push((i?'Geplande mails':'Agentmails')+' konden niet worden geladen.');return;}const rows=result.value.data||[];more=more||rows.length===size;found.push(...rows.map(r=>normalizeMail(r,source)));});mails=reset?found:[...new Map([...mails,...found].map(r=>[r.id,r])).values()];offset+=size;mailLoaded=true;if(window.VIEW==='communication')renderMailRows();}finally{mailBusy=false;setMailMessage(mailErrors.join(' ')||(mails.length+' berichten geladen. Gmail-berichten die niet in HQ geregistreerd zijn, staan alleen in Gmail.'));const b=document.getElementById('st-mail-more');if(b){b.disabled=!more;b.hidden=!more;}}}
function setMailMessage(t){const e=document.getElementById('st-mail-message');if(e)e.textContent=t;}
const mailTabs=[['all','Alle berichten'],['sent','Verzonden'],['review','Te controleren'],['queued','Wachtrij'],['failed','Fouten & onzeker']];
function communication(){
 root().innerHTML=`<div class="st-page st-communication">${header('E-mail & campagnes','Bekijk de inhoud, ontvanger en status van je berichten.','<button class="btn subtle" id="st-mail-refresh">Vernieuwen</button>')}${communicationNav('communication')}<div class="st-tabs" role="tablist" aria-label="Berichtenstatus">${mailTabs.map(([id,label])=>`<button role="tab" data-mail-tab="${id}" aria-selected="${mailState.tab===id}">${label}</button>`).join('')}</div><div class="st-mail-searchbar"><label class="st-mail-search">Zoeken<input id="st-mail-q" type="search" placeholder="Ontvanger, onderwerp of bericht…" value="${esc(mailState.q)}"></label><label class="st-mail-mobile-status">Status<select id="st-mail-status">${mailTabs.map(([id,label])=>`<option value="${id}" ${mailState.tab===id?'selected':''}>${label}</option>`).join('')}</select></label></div><details class="st-date-filters" id="st-date-filters" ${mailState.filters?'open':''}><summary>Filter op datum <span id="st-date-active">${mailState.from||mailState.to?'· actief':''}</span></summary><div class="st-date-fields"><label>Vanaf<input id="st-mail-from" type="date" value="${esc(mailState.from)}"></label><label>Tot en met<input id="st-mail-to" type="date" value="${esc(mailState.to)}"></label><button class="btn subtle" id="st-mail-clear">Datums wissen</button></div></details><section class="st-panel"><header><h2 id="st-mail-count">Berichten laden…</h2><span class="st-badge">HQ + agents</span></header><div class="st-table-wrap" id="st-mail-results"></div><p id="st-mail-message" class="st-message" role="status"></p><div class="st-pages"><p class="st-footnote">Open een bericht voor inhoud, tijdstip en verzendstatus.</p><button class="btn subtle" id="st-mail-more" hidden>Oudere berichten laden</button></div></section></div>`;
 bindRoutes();
 const selectTab=id=>{mailState.tab=id;root().querySelectorAll('[data-mail-tab]').forEach(x=>x.setAttribute('aria-selected',String(x.dataset.mailTab===id)));document.getElementById('st-mail-status').value=id;renderMailRows();};
 for(const b of root().querySelectorAll('[data-mail-tab]'))b.onclick=()=>selectTab(b.dataset.mailTab);
 document.getElementById('st-mail-status').onchange=e=>selectTab(e.target.value);
 document.getElementById('st-date-filters').ontoggle=e=>{mailState.filters=e.currentTarget.open;};
 for(const [id,key]of [['st-mail-q','q'],['st-mail-from','from'],['st-mail-to','to']])document.getElementById(id).addEventListener(key==='q'?'input':'change',e=>{mailState[key]=e.target.value;document.getElementById('st-date-active').textContent=mailState.from||mailState.to?'· actief':'';renderMailRows();});
 document.getElementById('st-mail-clear').onclick=()=>{mailState.from='';mailState.to='';document.getElementById('st-mail-from').value='';document.getElementById('st-mail-to').value='';document.getElementById('st-date-active').textContent='';renderMailRows();};
 document.getElementById('st-mail-refresh').onclick=()=>loadMails(true);document.getElementById('st-mail-more').onclick=()=>loadMails(false);if(mailLoaded)renderMailRows();loadMails(true);
}
function renderMailRows(){const list=document.getElementById('st-mail-results');if(!list)return;const rows=filterMails(mails,mailState);document.getElementById('st-mail-count').textContent=rows.length+(rows.length===1?' bericht':' berichten')+' in deze selectie';list.innerHTML=rows.length?`<table class="st-mail-table"><thead><tr><th>Bericht & ontvanger</th><th>Status</th><th>Datum</th><th>Verzendroute</th></tr></thead><tbody>${rows.map(r=>`<tr data-mail="${esc(r.id)}" tabindex="0" role="button" aria-label="Open ${esc(r.title)}"><td>${esc(r.title)}<small>${esc(r.to)}</small></td><td data-label="Status"><span class="st-badge ${['sent','delivered'].includes(r.status)?'good':['failed','error','uncertain','bounced'].includes(r.status)?'bad':'warn'}">${esc(mailLabels[r.status]||r.status)}</span></td><td data-label="Datum">${stamp(r.at)}</td><td data-label="Route">${r.source==='agent'?'Agent · hello':'HQ-verzenddienst'}</td></tr>`).join('')}</tbody></table>`:'<div class="st-empty"><b>Geen berichten in deze selectie</b><p>Probeer een andere status, zoekterm of periode.</p></div>';for(const row of list.querySelectorAll('[data-mail]')){row.onclick=()=>openMail(row.dataset.mail);row.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openMail(row.dataset.mail);}};}const b=document.getElementById('st-mail-more');b.hidden=!more;}
function openMail(id){const r=mails.find(x=>x.id===id);if(!r)return;const review=r.source==='agent'&&r.status==='review';window.openM(r.title,`<dl class="st-mail-meta"><dt>Aan</dt><dd>${esc(r.to)}</dd><dt>Status</dt><dd>${esc(mailLabels[r.status]||r.status)}</dd><dt>Aangemaakt</dt><dd>${stamp(r.createdAt)}</dd><dt>Verzonden</dt><dd>${stamp(r.sentAt)}</dd><dt>Afgeleverd</dt><dd>${r.deliveredAt?stamp(r.deliveredAt):'Niet bevestigd'}</dd></dl>${r.error?'<p class="st-alert st-error">'+esc(r.error)+'</p>':''}${review?'<p class="st-alert">Controleer ontvanger, aanbod en tekst. Goedkeuren verstuurt deze ene mail.</p><label>Ontvanger<input id="st-review-to" type="email" value="'+esc(r.to)+'"></label><label>Onderwerp<input id="st-review-subject" value="'+esc(r.title)+'"></label><label>Bericht<textarea id="st-review-body" rows="12">'+esc(r.body)+'</textarea></label>':'<div class="st-mail-body">'+esc(r.body||'Voor dit oudere bericht is geen tekstversie opgeslagen. De verzendregistratie staat hierboven.')+'</div>'}<p class="st-footnote">${r.source==='agent'?'Agentmail via hello@marleo.tech.':'Verstuurd of ingepland via de HQ-verzenddienst.'} Verzonden betekent dat de verzenddienst het bericht heeft aanvaard; dit bewijst geen ontvangst of lezing.</p><p id="st-review-error" role="status"></p>`,review?'<button class="btn subtle" id="st-review-reject">Afwijzen</button> <button class="btn" id="st-review-approve">Goedkeuren en versturen</button> <button class="btn subtle" onclick="closeM()">Sluiten</button>':'<button class="btn subtle" onclick="closeM()">Sluiten</button>',true);
 if(review){for(const decision of ['approve','reject'])document.getElementById('st-review-'+decision).onclick=async()=>{const buttons=[...document.querySelectorAll('#mFoot button')];buttons.forEach(b=>b.disabled=true);try{const recipient=document.getElementById('st-review-to'),subject=document.getElementById('st-review-subject'),body=document.getElementById('st-review-body');if(!recipient.reportValidity())throw Error('Controleer het e-mailadres.');const res=await window.sb.functions.invoke('hq-team',{body:{action:'review',id:r.sourceId,decision,recipient:recipient.value,subject:subject.value,body:body.value}});if(res.error||!res.data?.ok)throw Error(res.data?.error||'De wijziging is niet bevestigd. Vernieuw eerst voor je opnieuw probeert.');window.closeM();await loadMails(true);}catch(e){document.getElementById('st-review-error').textContent=e.message;}finally{buttons.forEach(b=>b.disabled=false);}};}}
const previousBuild=window.buildMenu;window.buildMenu=function(){const r=previousBuild.apply(this,arguments);nav();return r;};
const previousGo=window.go;window.go=function(view){if(!allowed())return previousGo.apply(this,arguments);if(view==='dashboard'||view==='home')view='studio';let result;if(['studio','workbench','communication','pipeline','webhub','contactreports','agentcenter','n8nimports'].includes(view)){window.VIEW=view;document.body.classList.remove('hq-leadfinder');document.getElementById('sidebar')?.classList.remove('open');if(view==='studio'||view==='workbench'){
 dashboard();
 if(!team||Date.now()-lastTeam>=25000){
  const home=document.querySelector('#paper,#home-dashboard');
  loadTeam().then(()=>{if(window.VIEW===view&&home?.isConnected)dashboard();});
 }
}else if(view==='webhub')webHub();else if(view==='pipeline')(renderSalesBoard(),prospectDesk());else if(view==='contactreports')renderContactReports();else if(view==='agentcenter')result=window.MarleoAgentCenter?.render();else if(view==='n8nimports')result=window.MarleoN8nImports?.render();else communication();}else result=previousGo.call(this,view);nav();return result;};
// Keep refreshes quiet. Only the overview is redrawn; never a customer form or open dialog.
setInterval(async()=>{if(!allowed()||document.hidden||!['studio','workbench'].includes(window.VIEW)||document.getElementById('mBackdrop')?.classList.contains('open'))return;await loadTeam();if(['studio','workbench'].includes(window.VIEW))dashboard();},30000);
window.addEventListener('hq-alert-resume',async()=>{
 if(!allowed()||document.hidden||!['studio','workbench'].includes(window.VIEW))return;
 await loadTeam(true);
 if(!ppById('mBackdrop')?.classList.contains('open'))dashboard();
});
let initialized=false;function boot(){if(!allowed())return;nav();if(!initialized){initialized=true;if(window.VIEW!=='dashboard'&&window.VIEW!=='controlcenter')return;const wanted=new URLSearchParams(location.search).get('view');if(['studio','workbench','home','pipeline','webhub','communication','invoices','reports','quotes','customers','tasks','agenda','expenses','monitor','websites','agentcenter','goals','settings'].includes(wanted))window.go(wanted==='home'?'studio':wanted);else if(!wanted&&['dashboard','controlcenter','studio'].includes(window.VIEW))window.go('studio');}}
if(document.getElementById('appView')?.classList.contains('active'))queueMicrotask(boot);else{const entry=new MutationObserver(()=>{if(document.getElementById('appView')?.classList.contains('active')){entry.disconnect();boot();}});entry.observe(document.getElementById('appView'),{attributes:true,attributeFilter:['class']});}
window.MarleoStudio={
 renderStats(){if(!allowed()||!ppReport())return false;ppHome();return true;},
 state:()=>({ppPeriod,ppOffset,ppTab,ppPage,sort:ppById('pp-sort')?.value||ppSort,ppMetric,detail:ppDetail,ppSlice}),
 restore:s=>{
  if(!s)return;
  ({ppPeriod,ppOffset,ppTab,ppPage,sort:ppSort,ppMetric,detail:ppDetail,ppSlice}=s);
 },
 refreshShell:nav,handles:v=>['studio','workbench','communication','pipeline','webhub','contactreports','agentcenter','n8nimports'].includes(v),render:v=>{if(['agentcenter','n8nimports'].includes(v)){window.VIEW=v;const result=v==='agentcenter'?window.MarleoAgentCenter?.render():window.MarleoN8nImports?.render();nav();return result;}window.VIEW=v;['studio','workbench'].includes(v)?dashboard():v==='webhub'?webHub():v==='pipeline'?(renderSalesBoard(),prospectDesk()):v==='contactreports'?renderContactReports():communication();nav();},openMail,refresh:()=>loadTeam(true),briefHTML};

document.addEventListener('keydown',e=>{if(e.key==='Escape'){document.getElementById('sidebar')?.classList.remove('open');document.getElementById('brand-more')?.setAttribute('aria-expanded','false');}});
const healthWatch=new MutationObserver(()=>{const label=document.getElementById('st-system-health'),strip=document.getElementById('hq-health-strip');if(label&&strip){const text=strip.textContent.split(' · ')[0]||'Systeemstatus';if(label.textContent!==text)label.textContent=text;}});healthWatch.observe(root(),{childList:true,subtree:true,characterData:true});

const originalDeal=window.vDeal;if(originalDeal)window.vDeal=function(id){const result=originalDeal.apply(this,arguments);if(allowed()){const deal=(window.DATA?.deals||[]).find(d=>d.id===id),body=document.getElementById('mBody');if(deal&&body){body.querySelector('.st-brief')?.remove();body.insertAdjacentHTML('afterbegin',briefHTML(deal));}}return result;};

// Animate route changes without delaying navigation or remounting forms.
const motionRuns=new WeakMap();
function revealWorkspace(element,drawer=false){
 if(!element?.animate)return;
 motionRuns.get(element)?.cancel();
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const slide=drawer&&window.VIEW==='pipeline'&&matchMedia('(min-width:861px)').matches;
 const frames=drawer
  ? [{opacity:.82,transform:slide?'translateX(12px)':'translateY(6px)'},{opacity:1,transform:'none'}]
  : [{opacity:.9},{opacity:1}];
 const animation=element.animate(frames,{duration:drawer?165:125,easing:'cubic-bezier(.22,.75,.22,1)'});
 motionRuns.set(element,animation);
}
let restoreFrame=0;
const motionGo=window.go;
window.go=function(view){
 if(allowed()&&(view==='home'||view==='dashboard')){view='studio';arguments[0]=view;}
 if(window.MarleoNavigation?.restoring?.()){cancelAnimationFrame(restoreFrame);return motionGo.apply(this,arguments);}
 cancelAnimationFrame(restoreFrame);
 const previous=window.VIEW,area=root(),position=previous!==view?null:{x:scrollX,y:scrollY,top:area?.scrollTop||0,left:document.getElementById('sb-results')?.scrollLeft||0,resultsTop:document.getElementById('sb-results')?.scrollTop||0,lanes:[...document.querySelectorAll('.sb-lane')].map(e=>[e.dataset.phase,e.querySelector('.sb-cards')?.scrollTop||0])};
 if(allowed()&&previous!==view){
  window.MarleoNavigation?.capture();
  ppDetail='';ppSlice=0;
 }
 const result=motionGo.apply(this,arguments);
 if(allowed()&&ppReport()&&!ppById('paper'))ppHome();
 if(allowed()){
  if(previous!==window.VIEW){root()?.scrollTo({top:0,left:0,behavior:'instant'});window.scrollTo({top:0,left:0,behavior:'instant'});window.MarleoNavigation?.record();revealWorkspace(root());}
  else if(position) restoreFrame=requestAnimationFrame(()=>{if(previous!==window.VIEW)return;window.scrollTo({left:position.x,top:position.y,behavior:'instant'});if(root())root().scrollTop=position.top;const board=document.getElementById('sb-results');if(board){board.scrollLeft=position.left;board.scrollTop=position.resultsTop;}if(position.lanes.length){
   const offsets=new Map(position.lanes);
   for(const lane of document.querySelectorAll('.sb-lane')){
    const top=offsets.get(lane.dataset.phase),cards=lane.querySelector('.sb-cards');
    if(cards&&top!=null)cards.scrollTop=top;
   }
  }});
  const url=new URL(location.href);if(url.searchParams.get('view')!==window.VIEW){url.searchParams.set('view',window.VIEW);history.replaceState(history.state,'',url);}
 }
 return result;
};
// Late module wrappers delegate here so every route uses the same shell and history.
window.MarleoStudio.navigate=window.go;
const motionOpen=window.openM;
window.openM=function(){const wasOpen=document.getElementById('mBackdrop')?.classList.contains('open'),result=motionOpen.apply(this,arguments);if(allowed()&&!wasOpen){
 const body=document.getElementById('mBody');
 if(body)body.scrollTop=0;
 revealWorkspace(document.getElementById('mBox'),true);
}return result;};


function webHub(){
 if(!allowed())return;
 const clients=(window.DATA.customers||[]).filter(c=>c&&c.type==='klant'&&!/^testbedrijf$/i.test(c.name||''));
 const linked=new Set(clients.map(c=>c.id));
 const isWeb=isWebsite;
 const leads=(window.DATA.deals||[]).filter(d=>d&&isWeb(d)&&!linked.has(d.customerId)&&!['gewonnen','verloren'].includes(d.stage));
 const phoneNr=waNumber,recipients=audience();
 const seen=new Set(),mobile=[];
 for(const c of [...clients.filter(isWeb),...leads]){
 const nr=phoneNr(c);if(!/^324[5-9]\d{7}$/.test(nr)||recipients.blocked(c)||seen.has(nr))continue;
 seen.add(nr);mobile.push(c)}
 const groups=[['Nieuwe prospects',leads.filter(d=>d.stage==='nieuw')],['In opvolging',leads.filter(d=>d.stage!=='nieuw')],['Websiteklanten',clients.filter(isWeb)],['Klant zonder categorie',clients.filter(c=>!c.segment&&!isWeb(c))]];
 groups.push(['WhatsApp · prospects',mobile.filter(c=>leads.includes(c))],['WhatsApp · klanten',mobile.filter(c=>clients.includes(c))]);
 root().innerHTML=`<section id="web-hub"><style>
 #web-hub>.hq-compact-filter{display:none!important} #web-hub{max-width:1080px;margin:auto;padding:12px;min-width:0;color:#22202e;background:#fff;border-radius:16px}
 html body #mainArea #web-hub .wh-line>a[href^="https://wa.me/"]{background:#086346!important;color:white!important;min-height:52px!important;touch-action:manipulation}
 @media(max-width:680px){#web-hub .wh-row .wh-line{flex:1 0 100%!important}#web-hub .wh-line>a{flex-basis:100%!important}}
 #web-hub *{box-sizing:border-box;overflow-wrap:anywhere}
 #web-hub .wh-line{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}
 html body #mainArea #web-hub .wh-line>:is(button,a),html body #mainArea #web-hub .wh-search{flex:1 1 144px;display:flex;align-items:center;justify-content:center;text-align:center;min-height:48px;height:auto!important;border-radius:12px;padding:10px!important;background:#f4f3f7!important;color:#221c2a!important;-webkit-text-fill-color:currentColor!important;border:1px solid #dedbe3;font:600 15px/1.4 system-ui!important;white-space:normal!important;text-decoration:none}
 html body #mainArea #web-hub .wh-line>[aria-pressed=true]{background:#321d31!important;color:white!important;border-bottom:3px solid #f76351}
 html body #mainArea #web-hub .wh-search{width:100%;text-align:left;font-size:16px!important}
 #web-hub .wh-row{border-bottom:1px solid #dedbe3;padding:16px 4px;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
 html body #mainArea #web-hub :is(.wh-label,.wh-info){color:#242030!important;-webkit-text-fill-color:currentColor!important;font:500 16px/1.5 system-ui!important}
 #web-hub .wh-row .wh-line{margin:0;flex:0 1 350px}
 </style><div class="wh-label"><b>Websites</b> · Verkoop en klanten</div><div class="wh-line wh-tabs"></div><div id="wh-content"></div></section>`;
 const hub=root().firstElementChild,content=hub.lastElementChild,tabs=hub.querySelector('.wh-tabs');
 function button(parent,title,fn){const b=document.createElement('button');b.textContent=title;b.onclick=fn;parent.append(b);return b}
 function select(index){
 groupFilter.selectedIndex=index;
 [...tabs.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(index===j)));
 content.innerHTML='<header></header>';
 if(index===0){prospectDesk(content,groups[0][1]);return}
 content.innerHTML='<input class="wh-search" type="search" aria-label="Zoek in deze groep" placeholder="Zoek op naam, plaats of nummer"><div></div>';
 const field=content.firstElementChild,out=content.lastElementChild;
 function draw(){
 out.replaceChildren();
 const rows=groups[index][1].filter(c=>[c.name,c.naam,c.plaats,c.tel,c.phone,c.email,c.stage,c.laatstContact].join(' ').toLowerCase().includes(field.value.trim().toLowerCase())).sort((a,b)=>(index===4?Number(b.stage==='nieuw')-Number(a.stage==='nieuw'):0)||String(a.name||a.naam).localeCompare(String(b.name||b.naam),'nl'));
 if(!rows.length)out.textContent='Geen resultaten';
 for(const c of rows){
 const row=document.createElement('div');row.className='wh-row';row.innerHTML='<div class="wh-info"><b></b><br><span></span></div><div class="wh-line"></div>';
 row.querySelector('b').textContent=c.name||c.naam;
 row.querySelector('span').textContent=[c.plaats,c.phone||c.tel,c.stage,c.follow].filter(Boolean).join(' · ');
 const menu=row.lastElementChild;
 button(menu,'Dossier',()=>index===1||index===4?window.vDeal(c.id):window.vCustomer(c.id));
 const tel=String(c.phone||c.tel||'').replace(/\D/g,'').replace(/^00/,'').replace(/^04/,'324');
 if(/^324[5-9]\d{7}$/.test(tel)&&!recipients.blocked(c)){
 const a=document.createElement('a');a.href='https://wa.me/'+tel;a.textContent='WhatsApp openen';a.target='_blank';a.rel='noopener noreferrer';
 if(index>=4){
 const name=c.naam||c.name||'',fresh=index===4&&recipients.eligible(c);

 const area=document.createElement('textarea');area.placeholder='Bekijk eerst het eerdere contact in het dossier.';area.setAttribute('aria-label','Bericht voor '+name);area.style.cssText='width:100%;flex:1 0 100%;height:clamp(245px,40vh,385px);font:16px/1.4 system-ui;padding:10px;color:var(--ph-ink,#191927);background:var(--ph-panel,white);border:1px solid var(--ph-edge,#bbb);border-radius:10px';
 const notice=document.createElement('p');notice.className='wh-info';notice.textContent=(c.laatstContact?'Laatste contact '+c.laatstContact+' · ':'')+'Controleer toestemming en eerdere berichten. WhatsApp niet geverifieerd.';
 const refresh=()=>{a.href='https://wa.me/'+tel+(area.value.trim()?'?text='+encodeURIComponent(area.value.trim()):'')};menu.append(notice,area);
 if(fresh||index===5)bindProposal(area,a,c,tel);else area.oninput=refresh;
 a.style.setProperty('order','2','important')
 }else if(index===2){
  a.href+='?text='+encodeURIComponent(proposal(c));
 }
 menu.append(a)}
 out.append(row)
 }}
 field.oninput=draw;draw()
 }
 groups.forEach(([label,rows],i)=>button(tabs,label+' · '+rows.length,()=>select(i)));
 const groupFilter=compactFilter(tabs,'Groep websites',[...tabs.children],select);
 select(0)
}

const quickIcons={
 'E-mail opstellen':'M3 5H21V19H3Z M3 6L12 13 21 6',
 'Bellen':'M6 3H4Q2.5 3 3 6C4 14 10 20 18 21Q21 21.5 21 20V16L16 14 14 16Q10 14 8 10L10 8 8 3Z',
 'WhatsApp openen':'M4 17A9.5 9.5 0 1 1 8 21L2 22Z M8 8Q8 14 16 16M8 8L10 10M16 16L14 14',
 'Dossier':'M2 6Q2 4 4 4H9L12 7H20Q22 7 22 9V18Q22 20 20 20H4Q2 20 2 18Z M3 10H21'
};
function prospectDesk(custom,subset){
 const host=custom||root().querySelector('#home-dashboard,#sales-board');if(!host||!allowed())return;
 const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Brussels'}),today=fmt.format(new Date());
 const date=n=>Number(n)>0&&Number.isFinite(new Date(+n).getTime())?fmt.format(+n):'';
 const link=v=>{try{const u=new URL(v);return /^https?:$/.test(u.protocol)?u.href:''}catch{return ''}};
 const types={none:'Zonder website · bevestigd',notfound:'Geen site gevonden',improve:'Site verbeteren',crm:'CRM / IT / AI',check:'Website controleren',existing:'Website aanwezig'};
 const recipients=audience();
 const list=(subset||window.DATA?.deals||[]).filter(d=>d&&!['gewonnen','verloren'].includes(d.stage)&&!d.doNotContact&&!d.optOut&&!d.unsubscribed&&!d.waOptOut&&!d.emailOptOut).map(d=>{
 const note=String(d.note||''),source=link(d.alexSource||note.match(/Bron:\s*(https?:\/\/\S+)/i)?.[1]),site=link(window.pipelineWebsite?.(d)||d.website);
 const type=['crm','it','ai'].includes(d.segment)?'crm':source&&d.alexReason&&['none','notfound','improve','crm'].includes(d.alexType)&&!(site&&['none','notfound'].includes(d.alexType))?d.alexType:site?'existing':'check';
 const fresh=d.stage==='nieuw'&&!d.laatstContact&&!d.contactEvents?.some?.(ev=>ev.status==='sent'||ev.direction==='in');
 const draft=String(d.alexDraft||note.split(/Concept Alex\s*·\s*niet verstuurd/i)[1]?.split(/\n\s*\n(?:Bron:|Log:)/)[0]||d.bericht||'').trim();
 const phone=String(d.tel||'').replace(/[^0-9]/g,'').replace(/^00/,'');
 const wa=phone.replace(/^04(?=\d{8}$)/,'324');
 return {d,source,site,type,fresh,draft,phone,wa,day:date(d.created),due:!!d.follow&&d.follow<=today};
 }).sort((a,b)=>Number(b.d.created||0)-Number(a.d.created||0));
 let box=host.querySelector('#alex-desk');
 const signature=JSON.stringify([today,list.map(x=>[x.d,x.site])]);if(box?._sig===signature)return;
 const old=box?._state||{},state={filter:old.filter||(custom?'new':list.some(x=>x.fresh&&x.day===today)?'today':'new'),q:old.q||'',limit:old.limit||3};
 if(!box){box=document.createElement('section');box.id='alex-desk';host.querySelector('header').after(box)}
 box._state=state;box._sig=signature;
 const filters=[
 ['today','Vandaag nieuw',x=>x.fresh&&x.day===today],['new','Alle nieuwe',x=>x.fresh],['none','Zonder website',x=>x.fresh&&x.type==='none'],['notfound','Geen site gevonden',x=>x.fresh&&x.type==='notfound'],['improve','Site verbeteren',x=>x.fresh&&x.type==='improve'],['crm','CRM / IT / AI',x=>x.fresh&&x.type==='crm'],['check','Site controleren',x=>x.fresh&&x.type==='check'],['due','Opvolgen',x=>x.due],['draft','Met concept',x=>x.fresh&&x.draft],['all','Alle open',()=>true]];
 box.innerHTML=`<style>
 html body #mainArea #alex-desk{
 --ax-bg:#fff;--ax-card:#f6f6fb;--ax-ink:#191927;--ax-muted:#454458;--ax-border:#c4c4d2;--ax-button:#fff;--ax-active:#2a1c30;--ax-on:#fff;--ax-accent:#962450;--ax-hover:#ffe9e2;
 background:var(--ax-bg)!important;color:var(--ax-ink)!important;border-color:var(--ax-border)!important;
}
html[data-theme="dark"] body #mainArea #alex-desk{
 --ax-bg:#13131d;--ax-card:#1c1c2a;--ax-ink:#faf9ff;--ax-muted:#d1cfdf;--ax-border:#505066;--ax-button:#29293a;--ax-active:#ffae82;--ax-on:#22111c;--ax-accent:#ffadbf;--ax-hover:#423046
}
html body #mainArea #alex-desk article{background:var(--ax-card)!important;border-color:var(--ax-border)!important}
html body #mainArea #alex-desk :is(h2,h3,b,strong,article,article div,details){color:var(--ax-ink)!important}
html body #mainArea #alex-desk h3{font-size:18px!important;line-height:1.35!important}
html body #mainArea #alex-desk p{color:var(--ax-muted)!important;font-size:15px!important;line-height:1.55!important}
html body #mainArea #alex-desk summary{color:var(--ax-accent)!important}
html body #mainArea #alex-desk :is(button,input,a,.ax-text){background:var(--ax-button)!important;color:var(--ax-ink)!important;border-color:var(--ax-border)!important;font-size:15px!important;line-height:1.4!important}
html body #mainArea #alex-desk input::placeholder{color:var(--ax-muted)!important;opacity:1!important}
html body #mainArea #alex-desk :is(button,a):hover{background:var(--ax-hover)!important}
html body #mainArea #alex-desk :is(button[aria-pressed=true],a.ax-main,button.ax-main){background:var(--ax-active)!important;color:var(--ax-on)!important;border-color:var(--ax-active)!important}
html body #mainArea #alex-desk .ax-tag{background:#ffede7!important;color:#812414!important}
html body #mainArea #alex-desk :is(h3,p,b,strong,button,a,summary,.ax-text){white-space:normal!important;overflow-wrap:anywhere!important;max-width:100%;height:auto!important;opacity:1!important;-webkit-text-fill-color:currentColor!important}
html body #mainArea #alex-desk .ax-text{white-space:pre-line!important}
@media(max-width:650px){html body #mainArea #alex-desk input{font-size:16px!important}html body #mainArea #alex-desk :is(button,a){min-height:44px!important;padding:9px!important}}
 #mainArea #alex-desk button.ax-more,#mainArea #alex-desk .hq-compact-filter{display:none!important}
 #alex-desk .ax-contact{display:flex;gap:3px 12px;flex-wrap:wrap}
 #alex-desk .ax-contact span{min-width:0}
 #alex-desk .ax-quick,#alex-desk .ax-other{margin-top:8px}
 #alex-desk .ax-quick svg{flex:none}
 html body #mainArea #alex-desk .ax-quick a[href^="https://wa.me/"]{background:#076044!important;color:white!important}

 #alex-desk{grid-column:1/-1;min-width:0;margin:16px 0 24px;padding:clamp(12px,2vw,24px);background:#fff;border:1px solid #dcdce5;border-radius:18px;color:#191928;line-height:1.5;font-size:15px;box-shadow:0 6px 24px #19192808}
 #alex-desk.ax-fold>:is(p,.ax-tabs,.ax-list),#alex-desk.ax-fold input{display:none!important} #alex-desk *{box-sizing:border-box;letter-spacing:normal;text-transform:none;overflow-wrap:anywhere}
 #alex-desk :is(.ax-flex,.ax-tabs){display:flex;align-items:center;gap:8px;flex-wrap:wrap}
 #alex-desk .ax-flex{justify-content:space-between}
 #alex-desk :is(h2,h3,b,strong){margin:0;color:#171625;font-weight:700}
 #alex-desk h2{font-size:23px}#alex-desk h3{font-size:18px}
 #alex-desk p{font-size:14px;color:#49495d;margin:5px 0 10px}
 #alex-desk :is(button,a,input){min-height:42px;max-width:100%;height:auto;white-space:normal;display:inline-flex;align-items:center;gap:7px;background:white;color:#212135;border:1px solid #cfcfda;border-radius:10px;line-height:1.35;font-family:inherit;font-size:14px;font-weight:600;padding:9px 13px;text-decoration:none;cursor:pointer;transition:background .16s}
 #alex-desk input{width:min(100%,290px);cursor:text;font-weight:400}
 #alex-desk :is(button,a):hover{background:#fff1eb;border-color:#da5e46}
 #alex-desk :is([aria-pressed=true],.ax-main){background:#211929;color:white;border-color:#211929}
 #alex-desk :focus-visible{outline:3px solid #cc3568;outline-offset:2px}
 #alex-desk .ax-tag{font-size:13px;font-weight:700;background:#ffede7;color:#822c19;border-radius:7px;padding:4px 9px}
 #alex-desk article{display:block;background:#fafafd;border:1px solid #dfdfe9;border-radius:13px;padding:15px;margin:10px 0}
 #alex-desk details{padding:10px 0;color:#252537}#alex-desk summary{cursor:pointer;font-weight:600}
 #alex-desk .ax-text{white-space:pre-line;background:#fff;border-left:3px solid #e74965;padding:12px;color:#242133}
 #alex-desk .ax-brand{background:linear-gradient(100deg,#ff9038,#ee3275);height:4px;width:62px;border-radius:5px;margin-bottom:10px}
 @media(max-width:650px){#alex-desk .ax-tabs>*{flex:1 1 43%;justify-content:center}#alex-desk input{width:100%}#alex-desk article{padding:11px}}
 </style><div class="ax-brand"></div><div class="ax-flex"><h2>Prospects van Alex</h2><button class="ax-hide" aria-expanded="true">Inklappen</button><input type="search" placeholder="Zoek bedrijf, regio of gsm" aria-label="Zoek op bedrijf, regio, e-mail of nummer"></div>
 <p class="ax-today">08.00 · ${list.filter(x=>x.day===today&&x.d.kanaal==='Dagselectie').length} open in de dagselectie</p>
 <div class="ax-tabs">${filters.map(([id,label,test])=>`<button data-tab="${id}">${label} · ${list.filter(test).length}</button>`).join('')}</div>
 <p aria-live="polite"></p><div class="ax-list"></div>`;
 const filterPicker=compactFilter(box.querySelector(':scope > .ax-tabs'),'Filter prospects',[...box.querySelectorAll('[data-tab]')],i=>choose(filters[i][0]));
 const hide=box.querySelector(".ax-hide");hide.onclick=()=>{const folded=box.classList.toggle("ax-fold");hide.textContent=folded?"Prospects tonen":"Inklappen";hide.setAttribute("aria-expanded",String(!folded))};if(box.classList.contains("ax-fold")){box.classList.remove("ax-fold");hide.click()};
 const search=box.querySelector('input'),out=box.querySelector('.ax-list');search.value=state.q;
 function draw(){
 filterPicker.selectedIndex=filters.findIndex(f=>f[0]===state.filter);
 const [,label,test]=filters.find(f=>f[0]===state.filter);
 box.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===state.filter)));
 const rows=list.filter(x=>test(x)&&[x.d.naam,x.d.contact,x.d.plaats,x.d.cat,x.d.tel,x.phone,x.d.email,x.site].join(' ').toLowerCase().includes(state.q.trim().toLowerCase()));
 box.querySelector('[aria-live]').textContent=label+' · '+rows.length+(rows.length===1?' resultaat':' resultaten')+(state.filter==='none'?' · Alleen expliciet bevestigd. Kijk ook bij “Geen site gevonden”.':state.filter==='notfound'?' · Alex vond bij controle geen eigen website. Vraag dit eerst na.':'');
 box.querySelector('[aria-live]').classList.toggle('ax-repeated',!state.q.trim()&&!['none','notfound'].includes(state.filter));
 out.replaceChildren();
 if(!rows.length)out.innerHTML='<p>Geen prospects in deze selectie. Bekijk alle open dossiers of pas je zoekterm aan.</p>';
 rows.slice(0,state.limit).forEach(({d,site,source,type,day,phone,wa,draft,due,fresh})=>{
 const el=document.createElement('article'),E=v=>esc(String(v||''));
 const email=/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(d.email||''),mobile=/^324\d{8}$/.test(wa)&&!recipients.blocked(d);
 const showOffer=mobile&&fresh&&type!=='crm'&&recipients.eligible(d);
 let waText=showOffer?proposal(d):'';
 if(!showOffer&&mobile&&fresh&&(!isWebsite(d)||type==='crm')){
  // Old Alex drafts may contain add-ons. Keep the saved email draft intact.
  waText=mentionsHostingOrDomain(draft)
   ? naturalDraft({...d,segment:d.segment||(type==='crm'?'crm':'web'),language:messageLanguage(d)},'whatsapp',window.DATA?.products||[]).body
   : draft;
 }
 const next=d.volgendeActie||(due?'Neem opnieuw contact op':!fresh?'Bekijk de contactgeschiedenis':!email&&!phone?'Vul contactgegevens aan':type==='check'||type==='notfound'?'Vraag na of er een eigen website is':draft?'Lees het concept en kies je kanaal':'Bekijk de bron en schrijf een persoonlijk bericht');
 el.innerHTML=`<div class="ax-flex"><h3>${E(d.naam)||'Naam ontbreekt'}</h3><span class="ax-tag">${types[type]}</span></div>
 <p>${[d.contact,d.cat,d.plaats,day===today?'Vandaag':day,d.kanaal].filter(Boolean).map(E).join(' · ')}</p>
 <div class="ax-contact"><b>${E(d.tel)||'Geen telefoon'}</b><span>${E(d.email)||'Geen e-mailadres'}</span></div>
 <p>${E(d.alexReason||String(d.note||'').match(/^Mogelijke toepassing:\s*([^\n]*?)\s*Bron:/i)?.[1])}</p>
 <strong>Volgende stap · ${E(next)} ${E(d.follow)}</strong>
 ${showOffer?'<details><summary>WhatsApp-voorstel bekijken</summary><p class="ax-text" data-wa-preview="'+E(d.id)+'">'+E(waText)+'</p></details>':''}
 ${draft&&fresh&&(!showOffer||email)?'<details><summary>'+(showOffer?'E-mailconcept van Alex':'Concept van Alex bekijken')+'</summary><p class="ax-text">'+E(draft)+'</p></details>':''}
 <div class="ax-tabs ax-quick"></div>
 <button type="button" class="ax-more" aria-expanded="false">Meer acties</button>
 <div class="ax-tabs ax-other"></div>`;
 const more=el.querySelector('.ax-more');
 more.onclick=()=>{
  const show=more.getAttribute('aria-expanded')!=='true';
  more.setAttribute('aria-expanded',String(show));
  more.textContent=show?'Minder acties':'Meer acties';
 };
 let bar=el.querySelector('.ax-quick');
 function action(label,fn,primary=false){const b=document.createElement(typeof fn==='string'?'a':'button');b.textContent=label;if(typeof fn==='string'){b.href=fn;b.target='_blank';b.rel='noopener noreferrer'}else b.onclick=fn;if(primary)b.className='ax-main';
 if(bar.classList.contains('ax-quick')){
  const path=quickIcons[label];
  if(path){
   b.innerHTML='<svg aria-hidden="true" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="'+path+'"/></svg>';
   const caption=document.createElement('span');
   caption.textContent=label.split(' ')[0];b.append(caption);b.setAttribute('aria-label',label);
  }
 }
 bar.append(b)}
 if(email)action('E-mail opstellen',()=>window.mMail({to:d.email,dealId:d.id,subject:(type==='crm'?'Een idee voor ':'Website voor ')+(d.naam||'jullie bedrijf'),text:fresh?draft:''}),true);
 if(mobile){
  action('WhatsApp openen','https://wa.me/'+wa+'?text='+encodeURIComponent(waText.trim()),!email);
  if(showOffer)bar.lastElementChild.dataset.waPreview=String(d.id);
 }
 if(phone.length>=8)action('Bellen','tel:'+(String(d.tel).trim().startsWith('+')?'+'+phone:String(d.tel).replace(/\D/g,'')));
 action('Dossier',()=>window.vDeal(d.id));
 bar=el.querySelector('.ax-other');
 if(site)action('Website',site);if(source)action('Bron',source);
 action('Gegevens wijzigen',()=>window.mDeal(d.id));
 action('Opvolging plannen',()=>window.setVolgende(d.id));
 if(type!=='crm')action('Voorbeeld maken',()=>window.mDemo(d.id));
 action('Offerte maken',()=>{window.mInvoice();const t=document.getElementById('i_type');if(t){t.value='offerte';t.dispatchEvent(new Event('change'));const c=document.getElementById('i_cust');const client=d.customerId&&window.customer?.(d.customerId),q=document.getElementById('i_cust_q');if(client&&c&&q){c.value=d.customerId;q.value=client.name}else t.closest('.frow')?.insertAdjacentHTML('beforebegin','<p>Kies eerst de juiste klant voor '+E(d.naam)+'.</p>')}});
 if(mobile)more.insertAdjacentHTML('beforebegin','<p class="ax-hint">WhatsApp niet geverifieerd. Openen verstuurt niets.</p>');
 out.append(el);
 });
 if(rows.length>state.limit){const b=document.createElement('button');b.textContent='Meer tonen ('+(rows.length-state.limit)+')';b.onclick=()=>{state.limit+=10;draw()};out.append(b)}
 }
 function choose(key){state.filter=key;state.limit=3;draw()}
 box.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>choose(b.dataset.tab));
 search.oninput=()=>{state.q=search.value;state.limit=4;draw()};draw();
 if(custom||host.id==='sales-board')websiteRound(box,list);
 if(host.id==='sales-board'){const open=document.createElement('button');open.textContent='Alle websiteklanten →';open.onclick=()=>window.go('webhub');box.prepend(open)}
 if(custom){box.querySelector(':scope > .ax-flex h2').textContent='Alle nieuwe websiteprospects';if(!box.classList.contains('ax-fold')) hide.click()}
}
