import {briefHTML,shortText} from './studio-core.mjs?v=20261211-1';
import {dossierHTML} from './company-dossier.js?v=20261208-1';
import {OWNER,newTask} from './agents-core.js?v=20261125-research';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const SERVICES=['AI & automatisering','CRM op maat','Klantportaal','Systeemkoppelingen','Managed IT','Cybersecurity','Cloud & Microsoft 365','Website','Webshop','Branding'];
const owner=()=>window.SESSION?.role==='admin'&&window.CLOUD?.uid===OWNER;
const cash=n=>new Intl.NumberFormat('nl-BE',{style:'currency',currency:'EUR'}).format(Number(n)||0);
const url=v=>{try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}};
export function checked(r){const p=r.prospect||{};return !!(r.company?.trim()&&url(r.website)&&url(p.evidenceUrl)&&p.checkedAt&&['manual','website-evidence-rules'].includes(p.checkMethod));}
export function publicContacts(r){
 const host=v=>{try{return new URL(v).hostname.replace(/^www\./,'');}catch{return '';}};
 const own=host(r.website),found=[],seen=new Set();
 for(const source of r.sources||[]){if(!own||host(source.url)!==own||source.method!=='fetch')continue;
 const text=String(source.text||'');
 const emails=text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)||[];
 const phones=[...text.matchAll(/(?:tel(?:efoon|ephone)?|phone|tél(?:éphone)?|gsm)\s*[:.]?\s*(\+?[0-9][0-9 ()/.-]{6,22}[0-9])/gi)].map(m=>m[1]);
 for(const [kind,values] of [['E-mail',emails],['Telefoon',phones]])for(const value of values){const key=kind+value.toLowerCase();if(seen.has(key)||found.length>=15)continue;seen.add(key);found.push({kind,value,source:source.url});}
 }
 return found;
}

const link=(v,label)=>url(v)?`<a href="${esc(url(v))}" target="_blank" rel="noopener noreferrer">${esc(label||v)} ↗</a>`:'Nog niet vastgelegd';
export function profile(r){const p=r.prospect||{};return briefHTML(r)+`<details class="ag-card"><summary>Bedrijfsgegevens, bronnen & diensten beheren</summary><section class="pr-profile ag-card"><div class="ag-cardhead"><div><p class="ag-kicker">BEDRIJF / PROSPECT</p><h2>${esc(r.company)}</h2><span class="pr-badge ${checked(r)?'yes':''}">${checked(r)?'Identiteit nagekeken':'Identiteit nog controleren'}</span></div><button id="pr-edit" class="btn">Bedrijfsfiche & diensten</button></div><dl class="pr-fields">${[['Officiële website',link(r.website)],['Sector',esc(p.sector||'Onbekend')],['Vestiging',esc([p.city,p.country].filter(Boolean).join(', ')||'Onbekend')],['Bedrijfsgrootte',esc(p.size||'Onbekend')],['Ondernemingsnummer',esc(p.registration||'Onbekend')],['Contactpersoon',esc([p.contact,p.role].filter(Boolean).join(' · ')||'Nog zoeken')],['Zakelijk e-mailadres',esc(p.email||'Onbekend')],['Telefoon',esc(p.phone||'Onbekend')],['LinkedIn / contactpagina',link(p.contactUrl)],['Prioriteit',esc(p.priority||'Normaal')],['Mogelijke projectwaarde',cash(p.value)+' (inschatting)'],['Bewijs identiteit',link(p.evidenceUrl,'Bron bekijken')]].map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl><h3>Wat doet dit bedrijf?</h3><p>${esc(p.description||r.facts||'Nog geen onderbouwde beschrijving vastgelegd. Start internetonderzoek of vul de activiteit met bron in.')}</p><h3>Gevonden zakelijke contactgegevens</h3><div class="pr-contact-list">${publicContacts(r).map(c=>`<p><b>${esc(c.kind)}:</b> ${esc(c.value)} · ${link(c.source,'Bron')}</p>`).join('')||'<p>Nog geen contactgegevens uit gelezen officiële pagina’s. Start internetonderzoek of voeg een contactpagina toe.</p>'}</div><h3>Mogelijke Marleo-diensten</h3><div class="pr-chips">${(p.services||[]).map(s=>`<span>${esc(s)}</span>`).join('')||'<span>Nog geen dienst gekozen</span>'}</div><p>${esc(p.need||'Leg vast welk proces of probleem je wilt bespreken.')}</p><p class="hint">${p.checkedAt?'Controle: '+esc(new Date(p.checkedAt).toLocaleDateString('nl-BE'))+'. ':''}${p.checkMethod==='website-evidence-rules'?'Activiteit en locatie onderbouwd op de bedrijfswebsite; geen registercontrole.':'Handmatige controle van de bedrijfsidentiteit aan de bron.'} Grootte, budget en interesse blijven onbekend tenzij je ze vastlegt. Diensten zijn voorstellen, geen bevestigde behoeften.</p></section></details>`;}
export function editProfile(r,onDone){if(!owner())return;const p=r.prospect||{};
 const input=(key,label,type='text')=>`<label>${label}<input name="${key}" type="${type}" maxlength="250" value="${esc(p[key]||'')}"></label>`;
 openM('Bedrijfsfiche · '+r.company,`<form id="pr-form" class="ag-form"><div class="pr-edit-grid"><label>Officiële website<input name="website" type="url" required value="${esc(r.website||'')}" placeholder="https://bedrijf.be"></label>${input('sector','Sector')}${input('city','Stad / vestiging')}${input('country','Land')}<label>Medewerkers (vastgesteld, niet geschat)<select name="size">${['Onbekend','1–9','10–49','50–249','250–999','1000+'].map(v=>`<option${p.size===v?' selected':''}>${v}</option>`).join('')}</select></label>${input('registration','Ondernemingsnummer')}${input('contact','Contactpersoon')}${input('role','Functie')}${input('email','Zakelijk e-mailadres','email')}${input('phone','Zakelijke telefoon')}${input('contactUrl','LinkedIn / contactpagina','url')}<label>Prioriteit<select name="priority">${['Normaal','Hoog','Laag'].map(v=>`<option${p.priority===v?' selected':''}>${v}</option>`).join('')}</select></label><label>Mogelijke projectwaarde excl. btw (€)<input name="value" type="number" min="0" max="100000000" step="0.01" value="${Number(p.value)||0}"></label>${input('evidenceUrl','Bron die naam, activiteit en locatie bevestigt','url')}</div><label>Bedrijfsomschrijving (met bron)<textarea name="description" maxlength="3000" rows="3">${esc(p.description||'')}</textarea></label><fieldset><legend>Mogelijke diensten</legend><div class="pr-services">${SERVICES.map((s,i)=>`<label><input type="checkbox" name="service" value="${i}"${p.services?.includes(s)?' checked':''}>${s}</label>`).join('')}</div></fieldset><label>Concrete behoefte / te toetsen voorstel<textarea name="need" maxlength="3000" rows="3">${esc(p.need||'')}</textarea></label><label><input name="confirmed" type="checkbox"${checked(r)?' checked':''}> Ik heb de bedrijfsnaam, activiteit en vestiging gecontroleerd bij de opgegeven bron.</label><p class="hint">Vink dit alleen aan na controle. Een zoekfragment of AI-tekst alleen is onvoldoende. Niet-gecontroleerde dossiers blijven in Te controleren.</p><p id="pr-error" class="ag-error" role="alert"></p><button class="btn" type="submit">Bedrijfsfiche bewaren</button></form>`,'<button class="btn subtle" onclick="closeM()">Sluiten</button>',true);
 const form=document.getElementById('pr-form');form.onsubmit=event=>{event.preventDefault();if(!owner()||!form.reportValidity())return;const data=new FormData(form),website=url(data.get('website')),evidence=url(data.get('evidenceUrl')),confirmed=data.get('confirmed')==='on';if(!website||(confirmed&&!evidence)){document.getElementById('pr-error').textContent='Gebruik een officiële https:// website en voeg voor bevestiging een geldige bron toe.';return;}
 const next={...p};for(const k of ['sector','city','country','size','registration','contact','role','email','phone','priority','need','description'])next[k]=String(data.get(k)||'').trim();next.contactUrl=url(data.get('contactUrl'));next.evidenceUrl=evidence;next.value=Number(data.get('value'));next.services=data.getAll('service').map(i=>SERVICES[Number(i)]).filter(Boolean);next.checkedAt=confirmed?new Date().toISOString():null;next.checkMethod=confirmed?'manual':null;r.website=website;r.prospect=next;r.updated=Date.now();saveData();closeM();onDone();};
}
let mode='all',query='',size='all',service='all';
const stageNames={new:'Nieuw',emailed:'Gecontacteerd',replied:'In gesprek',meeting:'Afspraak',proposal:'Voorstel',won:'Gewonnen',closed:'Afgesloten'};
const isLarge=r=>['50–249','250–999','1000+'].includes(r.prospect?.size);
const due=r=>r.nextDate&&r.nextDate<=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Brussels'})&&!['won','closed'].includes(r.stage);
let activeCard=null;
function prospectDetail(r,labels,open,redraw,position=null){
 activeCard=r.id;const p=r.prospect||{},contacts=publicContacts(r);
 const panel=document.getElementById('pr-detail');panel.hidden=false;
 panel.innerHTML=`<div class="pr-detail-top"><button class="pr-back" id="pr-close">← Alle bedrijven</button><span class="pr-badge ${checked(r)?'yes':''}">${checked(r)?'Bron nagekeken':'Nog te controleren'}</span></div><div class="pr-detail-title"><div class="pr-monogram">${esc(r.company.slice(0,2).toUpperCase())}</div><div><h2>${esc(r.company)}</h2><p>${esc([p.sector,p.city].filter(Boolean).join(' · ')||'Prospect')}</p></div></div><div class="pr-detail-links">${link(r.website,'Bedrijfswebsite')}${p.contactUrl?link(p.contactUrl,'Contactpagina'):''}</div><section><span class="pr-section-label">01 / HET BEDRIJF</span><h3>Wat doen ze?</h3><p>${esc(p.description||r.facts||'De bedrijfsomschrijving ontbreekt nog. Open de website en vul de bedrijfsfiche aan.')}</p><div class="pr-facts-inline"><span>${esc(p.size||'Grootte onbekend')}</span><span>${esc([p.city,p.country].filter(Boolean).join(' · ')||'Vestiging nog te controleren')}</span></div></section><section><span class="pr-section-label">02 / JOUW AANBOD</span><h3>Wat kun je aanbieden?</h3><p class="hint">Kies mogelijke diensten. Dit zijn jouw voorstellen, geen bevestigde behoeften.</p><div class="pr-service-picker">${SERVICES.map((s,i)=>`<button data-pr-service="${i}" aria-pressed="${!!p.services?.includes(s)}">${p.services?.includes(s)?'✓ ': '+ '}${esc(s)}</button>`).join('')}</div><p>${esc(p.need||'Nog geen concrete aanleiding vastgelegd.')}</p></section><section><span class="pr-section-label">03 / CONTACT</span><h3>Wie kun je bereiken?</h3><p><strong>${esc(p.contact||'Beslisser nog zoeken')}</strong>${p.role?' · '+esc(p.role):''}</p>${p.email?`<p>${esc(p.email)}</p>`:''}${p.phone?`<p>${esc(p.phone)}</p>`:''}${contacts.map(c=>`<div class="pr-contact-row"><span>${esc(c.value)}</span>${link(c.source,'Bron')}</div>`).join('')}${!p.email&&!p.phone&&!contacts.length?'<p class="hint">Nog geen zakelijke contactgegevens vastgelegd.</p>':''}</section><section><span class="pr-section-label">04 / VOLGENDE STAP</span><h3>Wat ga je doen?</h3><form id="pr-follow-form"><div class="pr-follow-grid"><label>Status<select name="stage">${Object.entries(stageNames).map(([v,t])=>`<option value="${v}"${(r.stage||'new')===v?' selected':''}>${t}</option>`).join('')}</select></label><label>Opvolgdatum<input name="date" type="date" value="${esc(r.nextDate||'')}"></label></div><label>Volgende actie<input name="action" maxlength="250" value="${esc(r.nextAction||'')}" placeholder="Bijvoorbeeld: IT-verantwoordelijke zoeken"></label><label>Jouw notities<textarea name="notes" rows="3" maxlength="4000" placeholder="Wat wil je onthouden?">${esc(r.notes||'')}</textarea></label><button class="btn" type="submit">Opvolging bewaren</button><span id="pr-saved" role="status"></span></form></section><div class="pr-detail-footer"><button class="btn subtle" id="pr-edit-simple">Bedrijfsgegevens bewerken</button><button class="pr-back" id="pr-advanced">Onderzoek & AI-concepten →</button></div>`;
 const researchButton=document.createElement('button');researchButton.className='btn';researchButton.textContent='Onderzoek & AI';researchButton.onclick=()=>open(r.id);panel.querySelector('.pr-detail-links').append(researchButton);
 if(r.dossier){const b=document.createElement('button');b.className='btn subtle';b.textContent='Onderzoeksresultaten bekijken';b.onclick=()=>openM(r.company,dossierHTML(r.dossier),'<button class="btn subtle" onclick="closeM()">Sluiten</button>',true);panel.querySelector('.pr-detail-links').append(b);}
 panel.querySelector('.pr-detail-links').insertAdjacentHTML('afterend',briefHTML(r));
 panel.querySelector('#pr-close').onclick=()=>{activeCard=null;panel.hidden=true;document.querySelector(`[data-pr-open="${CSS.escape(r.id)}"]`)?.focus();};
 const refreshDetail=()=>{const position={panel:panel.scrollTop,main:main().scrollTop,page:window.scrollY};redraw();prospectDetail(r,labels,open,redraw,position);};
 panel.querySelector('.pr-detail-links').before(leadActions(r,()=>editProfile(r,refreshDetail),refreshDetail));
 panel.querySelector('#pr-edit-simple').onclick=()=>editProfile(r,()=>refreshDetail());
 panel.querySelector('#pr-advanced').onclick=()=>open(r.id);
 panel.querySelectorAll('[data-pr-service]').forEach(b=>b.onclick=()=>{if(!owner())return;const s=SERVICES[Number(b.dataset.prService)];r.prospect=r.prospect||{};const values=new Set(r.prospect.services||[]);values.has(s)?values.delete(s):values.add(s);r.prospect.services=[...values];r.updated=Date.now();saveData();b.setAttribute('aria-pressed',String(values.has(s)));b.textContent=(values.has(s)?'✓ ':'+ ')+s;});
 panel.querySelector('form').onsubmit=e=>{e.preventDefault();if(!owner())return;const d=new FormData(e.target);r.stage=d.get('stage');r.contactStatus=labels[r.stage]||stageNames[r.stage];r.nextDate=d.get('date');r.nextAction=d.get('action').trim();r.notes=d.get('notes').trim();r.updated=Date.now();saveData();refreshDetail();document.getElementById('pr-saved').textContent='Bewaard';};
 if(position){panel.scrollTop=position.panel;main().scrollTop=position.main;window.scrollTo(0,position.page);}else panel.querySelector('#pr-close').focus({preventScroll:true});
}
export function renderProspects(records,labels,open,add,focusId=null){
 if(!owner())return;
 const isClient=r=>r.relationship==='client'||!!window.MarleoDirectory?.customer(r);
 const list=records.filter(r=>!isClient(r));
 const counts={fresh:list.filter(fresh).length,all:list.length,large:list.filter(isLarge).length,today:list.filter(due).length,review:list.filter(r=>!checked(r)).length,clients:records.filter(isClient).length};
 const selected=records.filter(r=>(mode==='clients'?isClient(r):!isClient(r))&&(mode!=='fresh'||fresh(r))&&(mode!=='large'||isLarge(r))&&(mode!=='today'||due(r))&&(mode!=='review'||!checked(r))&&(size==='all'||isLarge(r))&&(service==='all'||r.prospect?.services?.includes(service))&&[r.company,r.prospect?.sector,r.prospect?.city,r.prospect?.contact].join(' ').toLowerCase().includes(query.toLowerCase())).sort((a,b)=>Number(fresh(b))-Number(fresh(a))||Number(due(b))-Number(due(a))||Number(isLarge(b))-Number(isLarge(a))||Number(b.prospect?.priority==='Hoog')-Number(a.prospect?.priority==='Hoog')||a.company.localeCompare(b.company));
 main().innerHTML=`<div class="pr-workspace"><header class="pr-header"><div><p class="pr-section-label">MARLEO / GROEI</p><h1>Bedrijven & leads</h1><p>Open een bedrijf om te bellen, een bericht te schrijven of een taak in te plannen.</p></div><div class="pr-header-actions"><button class="btn subtle" id="pr-new">+ Zelf toevoegen</button><button class="btn" id="pr-search-new">Nieuwe bedrijven zoeken ↗</button></div></header><nav class="pr-view-tabs" aria-label="Prospects filteren">${[['all','Alle prospects'],['fresh','Nieuw vandaag'],['large','Grotere bedrijven'],['today','Opvolgen'],['review','Nog controleren'],['clients','Bestaande klanten']].map(([v,t])=>`<button data-mode="${v}" aria-pressed="${mode===v}">${t}<span>${counts[v]}</span></button>`).join('')}</nav><div class="pr-toolbar"><label class="pr-search-label"><span>Zoek een bedrijf</span><input id="pr-query" type="search" value="${esc(query)}" placeholder="Naam, sector of regio…"></label><label><span>Aanbod</span><select id="pr-service"><option value="all">Alle diensten</option>${SERVICES.map(s=>`<option${service===s?' selected':''}>${esc(s)}</option>`).join('')}</select></label><label><span>Omvang</span><select id="pr-size"><option value="all">Alle groottes</option><option value="large"${size==='large'?' selected':''}>50+ medewerkers</option></select></label></div><div class="pr-list-caption"><span>${selected.length} bedrijven</span><span>Opvolging eerst · grotere bedrijven bovenaan</span></div><div class="pr-cards">${selected.map(r=>{const p=r.prospect||{},contact=p.contact||p.email||publicContacts(r)[0]?.value;return `<article class="pr-company-card"><div class="pr-card-top"><span class="pr-monogram">${esc(r.company.slice(0,2).toUpperCase())}</span><span class="pr-stage">${esc(stageNames[r.stage]||'Nieuw')}</span></div><h2>${esc(r.company)}</h2><p class="pr-company-meta">${esc([p.sector,p.city].filter(Boolean).join(' · ')||'Bedrijfsinformatie nog aanvullen')}${isLarge(r)?' · '+esc(p.size)+' medewerkers':''}</p><p class="pr-description">${esc(shortText(p.description||r.facts||'Bekijk de website en vul aan wat dit bedrijf doet.'))}</p><div class="pr-chips">${(p.services||[]).slice(0,3).map(s=>`<span>${esc(s)}</span>`).join('')||'<span class="pr-muted">+ Kies je aanbod</span>'}</div><p class="pr-card-contact">${contact?'Contact: '+esc(contact):'Contactpersoon nog zoeken'}</p><div class="pr-next ${due(r)?'due':''}"><span>VOLGENDE STAP${r.nextDate?' · '+esc(r.nextDate):''}</span><p>${esc(r.nextAction||'Kies wat je wilt doen')}</p></div><footer><small class="${checked(r)?'pr-verified':''}">${checked(r)?'✓ Bron nagekeken':'○ Nog te controleren'}</small><button class="btn subtle" data-pr-open="${esc(r.id)}">Bekijk bedrijf →</button></footer></article>`;}).join('')}</div>${selected.length?'':`<div class="pr-empty"><h2>${records.length?'Geen bedrijven in deze selectie':'Je prospectoverzicht begint hier.'}</h2><p>${records.length?'Kies een ander tabblad of wis je zoekopdracht.':'Zoek bedrijven of voeg zelf een prospect toe. Elk bedrijf krijgt één overzichtelijke fiche.'}</p><button class="btn subtle" id="pr-reset">${records.length?'Toon alle prospects':'Zoek je eerste bedrijven'}</button></div>`}<aside id="pr-detail" class="pr-detail" aria-label="Bedrijfsfiche" hidden></aside></div>`;
 const redraw=()=>renderProspects(records,labels,open,add);
 document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;activeCard=null;redraw();});
 document.querySelectorAll('[data-pr-open]').forEach(b=>b.onclick=()=>prospectDetail(records.find(r=>r.id===b.dataset.prOpen),labels,open,redraw));
 document.getElementById('pr-new').onclick=add;document.getElementById('pr-search-new').onclick=()=>window.MarleoControl?.showSearch();
 document.getElementById('pr-reset')?.addEventListener('click',()=>{mode='all';query='';size='all';service='all';records.length?redraw():window.MarleoControl?.showSearch();});
 document.getElementById('pr-query').oninput=e=>{query=e.target.value;const pos=e.target.selectionStart;activeCard=null;redraw();const f=document.getElementById('pr-query');f.focus();f.setSelectionRange(pos,pos);};document.getElementById('pr-size').onchange=e=>{size=e.target.value;activeCard=null;redraw();};document.getElementById('pr-service').onchange=e=>{service=e.target.value;activeCard=null;redraw();};
 document.getElementById('pr-detail').onkeydown=e=>{if(e.key==='Escape'){activeCard=null;e.currentTarget.hidden=true;}};
 if(focusId){const record=records.find(r=>r.id===focusId);if(record)prospectDetail(record,labels,open,redraw);}
 window.MarleoMonthlyGoal?.mount();
}

const css=document.createElement('link');css.rel='stylesheet';css.href='prospects.css?v=20261208-cards';document.head.append(css);


const dayKey=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Brussels'});
const fresh=r=>Number.isFinite(Number(r.created))&&dayKey.format(Number(r.created))===dayKey.format(Date.now());
export function leadActions(r,edit,refresh){
 const p=r.prospect||{},deal=(DATA.deals||[]).find(d=>(r.dealId&&d.id===r.dealId)||d.agentRecordId===r.id);
 const phone=(p.phone||deal?.tel||'').trim(),email=(p.email||deal?.email||'').trim();
 const bar=document.createElement('section');
 bar.className='ag-card';bar.style.cssText='padding:18px;border-top:3px solid #ff2a86;margin:12px 0;overflow-wrap:anywhere';
 bar.innerHTML='<strong style="font-size:19px">'+esc(r.company)+'</strong><p style="font-size:15px;margin:6px 0 12px">'+esc([p.city,phone,email].filter(Boolean).join(' · ')||'Vul de contactgegevens aan om te starten.')+'</p><div style="display:flex;flex-wrap:wrap;gap:8px"></div>';
 const row=bar.querySelector('div');
 function action(label,fn,primary=false){
  const b=document.createElement('button');b.type='button';b.className=primary?'btn':'btn subtle';b.textContent=label;b.style.minHeight='42px';b.onclick=fn;row.append(b);
 }
 const digits=phone.replace(/\D/g,'');
 const intl=phone.startsWith('+')?digits:digits.startsWith('00')?digits.slice(2):digits.startsWith('0')&&(!p.countryCode||p.countryCode==='BE')?'32'+digits.slice(1):digits;
 if(/^\+?[\d ()./-]+$/.test(phone)&&/^\d{8,15}$/.test(intl)){
  if(![deal,r].some(x=>x&&(x.waOptOut||x.doNotContact||x.unsubscribed||x.optOut||x.emailOptOut)))action('WhatsApp',()=>{
   const wa=window.MarleoMessageLanguage;
   if(!wa)return toast('WhatsApp wordt nog geladen. Probeer opnieuw.',true);
   const services=p.services||[];
   const segment=deal?.segment||(services.includes('Website')?'web':'crm');
   wa.openWhatsApp({id:r.id,naam:r.company,tel:phone,contact:p.contact,cat:p.sector,segment,language:r.language,countryCode:r.countryCode,
    plaats:p.city,stage:deal?.stage,laatstContact:deal?.laatstContact,contacten:deal?.contacten,contactEvents:deal?.contactEvents,alexType:deal?.alexType,alexDraft:deal?.alexDraft,relationship:r.relationship==='client'||window.MarleoDirectory?.customer(r)?'client':r.relationship},{
    phoneDigits:intl,onOpen:text=>{if(deal)window.MarleoContacts?.pending(deal,'whatsapp',text);}
   });
  },true);
  action('Bellen',()=>location.href='tel:'+phone.replace(/[^+\d]/g,''));
 }
 if(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))action('E-mail schrijven',()=>mMail({to:email,subject:'',text:'',dealId:deal?.id||'',custId:r.customerId||''}));
 if(deal)action('Deal openen',()=>vDeal(deal.id));
 else action('Naar pipeline',()=>{if(!checked(r))return edit();window.MarleoAgents.addDeal(r);});
 action('Opvolging plannen',()=>{
  openM('Opvolgen · '+r.company,'<form id="lead-plan"><label>Wat ga je doen?<input name="action" required maxlength="250" value="'+esc(r.nextAction||'Contact opnemen')+'"></label><label>Opvolgdatum<input type="date" name="date" required value="'+esc(r.nextDate||dayKey.format(Date.now()))+'"></label><button class="btn" type="submit">Taak opslaan</button></form>','<button class="btn subtle" onclick="closeM()">Annuleren</button>');
  document.getElementById('lead-plan').onsubmit=e=>{
   e.preventDefault();if(!owner())return;
   const f=new FormData(e.target),next=f.get('action').trim(),date=f.get('date');if(!next||!date)return;
   DATA.tasks??=[];
   const existing=DATA.tasks.find(t=>t.agentRecordId===r.id&&!t.done&&t.agentTaskDate===date);
   r.nextAction=next;r.nextDate=date;r.updated=Date.now();if(deal)deal.follow=date;
   if(existing)existing.desc=next;else DATA.tasks.push(newTask(r,date,nid('task')));
   saveData();closeM();refresh();toast('Opvolging bewaard in Taken');
  };
 });
 action('Gegevens aanvullen',edit);
 const status=document.createElement('p');status.style.margin='12px 0 0';status.textContent=r.nextDate?'Opvolging op '+r.nextDate+' · '+(r.nextAction||'Contact opnemen'):'Nog geen opvolging gepland';bar.append(status);
 return bar;
}
