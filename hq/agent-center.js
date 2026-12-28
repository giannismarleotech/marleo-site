import './notifications.js?v=20261228-live3-d186a087cb';

import './mail-brand.js?v=20261211-mail10';
import {refreshTeam} from './team-center.js?v=20261228-live3-d186a087cb';

const OWNER='77f6201e-8836-46b8-9c7a-0c118c4db61e';
const allowed=()=>window.CLOUD?.uid===OWNER&&window.SESSION?.role==='admin';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function api(body){const r=await sb.functions.invoke('hq-contact-agent',{body});if(r.error||!r.data?.ok)throw Error(r.data?.error||'Contactagent niet bereikbaar');return r.data;}
const agents=[
 ['Contactagent','Registreert Gmail en Google Calendar bij de juiste klant.','contact'],
 ['Leadagent','Zoekt websiteklanten en grotere bedrijven in Europa. Dagelijkse zoekrondes binnen het maandbudget.','planned'],
 ['Onderzoeksagent','Controleert bedrijfsidentiteit, website en openbare contactgegevens.','planned'],
 ['Verkoop & opvolging','Bereidt persoonlijke antwoorden en opvolging voor. Nieuwe prospects wachten op jouw akkoord.','planned'],
 ['Marketingagent','Dagelijkse ideeën en campagneconcepten. Verzending via hello@marleo.tech na doelgroep- en inhoudscontrole.','planned'],
 ['Websitecontrole','Geplande bereikbaarheidscontroles met zichtbare fouten.','planned'],
 ['Postvak & taken','Controleert gekoppelde mailmetadata en openstaande taken; maakt controlepunten voor jou.','triage']
];
let refreshTimer;
const setMarkup=(id,html)=>{const e=document.getElementById(id);if(e&&e.innerHTML!==html)e.innerHTML=html;};

function date(v){return Date.parse(v)?new Date(v).toLocaleString('nl-BE',{timeZone:'Europe/Brussels'}):'Nog niet uitgevoerd';}
export async function renderAgentCenter(){
 if(!allowed())return;
 main().innerHTML='<section class="ac-page"><header><div><small>MARLEO / AGENTS</small><h2>Mijn agents</h2><p>Open een agent voor de laatste uitvoering, resultaten en planning.</p></div><button class="btn subtle" id="ac-refresh">Vernieuwen</button></header><div id="ac-message" role="status">Status ophalen…</div><section class="ac-workfloor" aria-label="Agentoverzicht"><div class="ac-floor-head"><div><h3>Team en bediening</h3><p>Actuele status · automatisch vernieuwd</p></div><span class="ac-live">Status &amp; planning</span></div><div class="ac-metrics" id="ac-metrics"></div><div class="ac-grid" id="ac-agents"></div><p class="ac-legend">Een afgeronde controle is de laatst bevestigde uitvoering.</p></section><section class="ac-card"><h3>Jouw werkwijze</h3><ul><li>Bestaande klanten: automatische voorbereiding; verzending alleen met voldoende bevestigde context. Twijfel gaat naar jouw controle.</li><li>Nieuwe prospects: eerst jouw goedkeuring.</li><li>Twijfel, ontbrekende informatie of een toezegging: eerst jouw controle.</li><li>Marketing: dagelijkse concepten. Kies de ontvanger en controleer de tekst vóór verzending vanuit hello@marleo.tech.</li></ul><p>De gekoppelde diensten voeren de geplande controles uit. De werkvoorraad toont de resultaten en goedkeuringen.</p></section><details class="ac-card ac-settings"><summary>Instellingen en contactsleutels</summary><h3>Contactagent aansluiten</h3><p>Een aparte sleutel mag alleen contactmetadata aanleveren. Geen toegang tot facturen, klantinhoud of verzendfuncties.</p><button class="btn" id="ac-key">Maak contactsleutel voor n8n</button><div id="ac-secret"></div><div id="ac-keys"></div></details><section class="ac-card"><h3>Recente contactcontroles</h3><p>Niet-eenduidige e-mailadressen worden niet aan een klant gekoppeld.</p><div id="ac-runs"></div></section></section>';
 const page=document.querySelector('.ac-page');
 const notice=document.createElement('p');
 notice.setAttribute('role','status');
 notice.textContent='Kantoor laden…';
 page.tryTarget=()=>{
  const t=page.alertTarget;
  if(!t||!page.isConnected)return;
  if(t.review){
   const queue=page.querySelector('#ac-team-queue'),box=document.getElementById('team-item-'+t.review);
   if(!queue||!box)return;
   queue.open=true;box.hidden=false;box.open=true;
   box.querySelector('summary')?.focus({preventScroll:true});box.scrollIntoView({block:'center'});
  }else if(t.action){
   if(!page.office?.openAction?.(t.action,t.agent))return;
  }else if(t.agent?.startsWith('watch-')){
   const row=[...page.querySelectorAll('[data-watch]')].find(x=>x.dataset.watch===t.agent);
   if(!row)return;
   page.querySelector('#ac-register').open=true;row.open=true;row.scrollIntoView({block:'center'});
  }else if(t.agent&&page.office?.choose){page.office.choose(t.agent)}
  else return;
  page.alertTarget=null;
 };
 // Fetch both status APIs while the optional 3D module downloads.
 const first=refresh();
 const btn=page.querySelector('#ac-refresh');btn.onclick=refresh;

 page.querySelector('#ac-message').before(notice);
 try{
  const {showOffice}=await import('./office-view.mjs?v=20261228-live3-d186a087cb');
  if(!page.isConnected||!allowed())return;
  showOffice(page,window.sb,OWNER,refresh);
  if(page.cloud)page.office.update(page.cloud);
  page.office.jobs();
  notice.remove();
 }catch{
  if(!page.isConnected||!allowed())return;
  notice.textContent='De kantoorweergave is niet beschikbaar. De agenten staan hieronder.';
 }

 document.getElementById('ac-key').onclick=async ev=>{ev.target.disabled=true;try{const d=await api({action:'create_key'});const box=document.getElementById('ac-secret');box.innerHTML='<p>Kopieer naar een nieuwe Bearer Auth credential <b>Marleo HQ contactagent</b> in n8n. Gebruik uitsluitend het domein <code>ufzwdhbrmycjtlewstaw.supabase.co</code>. Deze sleutel wordt eenmalig getoond.</p><input type="password" readonly autocomplete="off" aria-label="Eenmalige contactsleutel"><button class="btn subtle">Kopieer contactsleutel</button>';box.querySelector('input').value=d.token;box.querySelector('button').onclick=async()=>{try{await navigator.clipboard.writeText(d.token);document.getElementById('ac-message').textContent='Contactsleutel gekopieerd.';}catch{document.getElementById('ac-message').textContent='Selecteer het sleutelveld en kopieer handmatig.';}};await refresh();}catch(e){document.getElementById('ac-message').textContent=e.message;}finally{ev.target.disabled=false;}};
 clearInterval(refreshTimer);
 refreshTimer=setInterval(()=>{if(!document.querySelector('.ac-page')){clearInterval(refreshTimer);return;}if(!document.hidden)refresh();},30000);
 await first;
}
window.addEventListener('hq-alert-resume',()=>{if(allowed()&&document.querySelector('.ac-page'))refresh()});
async function refresh(){
 const page=document.querySelector('.ac-page');if(!allowed()||!page)return;
 if(page.busy){page.refreshPending=true;return}
 page.busy=true;
 page.setCloud=data=>{page.cloud={...page.cloud,...data};page.office?.update(data)};
 const grid=document.getElementById('ac-agents');
 if(!grid.children.length){
 grid.innerHTML=agents.map(([name,desc,type],i)=>'<details class="ac-station" data-agent="'+type+'"><summary><span class="ac-state"></span><h3>'+esc(name)+'</h3><p>'+esc(desc)+'</p><span class="ac-open">Details bekijken</span></summary><div class="ac-station-detail">'+(type==='contact'?'<p>Controleert elk uur Gmail (laatste 2 dagen) en Google Agenda (gisteren tot 30 dagen vooruit). Alleen eenduidige dossiermatches worden gekoppeld.</p><small class="ac-provider-dates"></small><p>Deze agent verstuurt en verwijdert geen e-mails.</p>':'<p>De actuele uitvoeringsstatus wordt opgehaald.</p>')+'</div></details>').join('');
 }

 const btn=page.querySelector('#ac-refresh');btn.disabled=true;btn.textContent='Vernieuwen…';
 const pendingTeam=refreshTeam();
 page.office?.jobs();
 try{
 const d=await window.MarleoAlerts.timeout(api({action:'status'}));if(!page.isConnected||!allowed())return;
 d.runs=(d.runs||[]).filter(window.MarleoAlerts.real).sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at));
 d.keys=d.keys||[];
 page.setCloud({runs:d.runs,contactError:false});
 const providers=['gmail','calendar'].map(p=>d.runs.find(r=>r.provider===p&&!r.dry_run));
 const active=providers.every(r=>r?.status==='success'&&Date.now()-Date.parse(r.created_at)<2*3600000);
 
 
 const hasError=providers.some(r=>r?.status==='error');
 const status=hasError?'Controle mislukt':active?'Wacht op volgende uurcontrole':'Geen recente live controle';
 const state=hasError?'error':active?'ready':'waiting';
 const lastLive=providers.filter(Boolean);
 grid.querySelectorAll('.ac-station').forEach(el=>{const contact=el.dataset.agent==='contact';if(contact){el.dataset.state=state;el.querySelector('.ac-state').textContent=status;}else if(!el.querySelector('.ac-state').textContent){el.dataset.state='waiting';el.querySelector('.ac-state').textContent='Status ophalen…';}});
 grid.querySelector('.ac-provider-dates').innerHTML='Gmail: '+esc(date(providers[0]?.created_at))+'<br>Agenda: '+esc(date(providers[1]?.created_at));
 document.getElementById('ac-metrics').innerHTML='<div><strong>'+ (active?'1':'0')+'</strong><span>Contactagent · recente controle</span></div><div><strong>'+lastLive.reduce((n,r)=>n+Number(r.matched||0),0)+'</strong><span>Matches in laatste controles</span></div><div><strong>'+lastLive.reduce((n,r)=>n+Number(r.unmatched||0),0)+'</strong><span>Zonder eenduidig dossier</span></div><div><strong>'+ (hasError?'Actie nodig':active?'Recent':'Onbekend')+'</strong><span>Contactagent</span></div>';
 document.getElementById('ac-message').setAttribute('role','status');
 document.getElementById('ac-message').textContent='Bijgewerkt: '+date(new Date().toISOString())+(hasError?' · Controleer de fout hieronder.':' · Je kunt dit overzicht open laten staan.');
 await pendingTeam;if(!page.isConnected)return;
 setMarkup('ac-keys',d.keys.map(k=>'<p>'+esc(k.label)+' · '+(k.revoked_at?'Ingetrokken':Date.parse(k.expires_at)<Date.now()?'Verlopen':'Geldig tot '+esc(date(k.expires_at)))+(!k.revoked_at?' <button class="btn subtle" data-revoke="'+esc(k.id)+'">Intrekken</button>':'')+'</p>').join(''));
 document.querySelectorAll('[data-revoke]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await api({action:'revoke_key',id:b.dataset.revoke});await refresh();}catch(e){document.getElementById('ac-message').textContent=e.message;b.disabled=false;}});
 setMarkup('ac-runs',d.runs.length?d.runs.slice(0,20).map(r=>'<div class="ac-run"><b>'+esc(r.provider==='gmail'?'Gmail':'Google Calendar')+' · '+esc(r.status==='error'?'Fout':r.status==='success'?'Controle geslaagd':'Geen bevestiging')+'</b><span>'+esc(date(r.created_at))+'</span><span>'+Number(r.received||0)+' ontvangen · '+Number(r.matched||0)+' gekoppeld · '+Number(r.unmatched||0)+' zonder eenduidige match · '+Number(r.skipped||0)+' overgeslagen</span>'+(r.error?'<span>'+esc(r.error)+'</span>':'')+'</div>').join(''):'<p>Nog geen bevestigde uitvoeringen ontvangen.</p>');
 }catch(e){if(!page.isConnected)return;page.setCloud({contactError:true});const el=document.getElementById('ac-message');if(el){el.textContent='Status niet beschikbaar: '+e.message;el.setAttribute('role','alert');document.querySelectorAll('.ac-station[data-agent=contact] .ac-state').forEach(x=>x.textContent='Verbinding controleren');}}finally{await pendingTeam;page.busy=false;btn.disabled=false;btn.textContent='Vernieuwen';
 if(page.refreshPending&&page.isConnected&&!document.hidden){page.refreshPending=false;setTimeout(refresh,100)}
 }
}
const style=document.createElement('style');style.textContent='.ac-page{max-width:1450px;margin:auto;padding:20px}.ac-page header{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;margin-bottom:24px}.ac-page h2{font-size:clamp(28px,4vw,42px);margin:8px 0}.ac-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:18px;margin:20px 0}.ac-card{background:var(--card,#fff);color:var(--text,#251f2b);border:1px solid var(--line,#aaa6);border-radius:20px;padding:24px;margin-bottom:18px}.ac-grid .ac-card{margin:0}.ac-card p,.ac-card li{line-height:1.6}.ac-state{display:inline-block;padding:6px 10px;border:1px solid var(--line,#aaa6);border-radius:99px;font-size:12px;font-weight:650}.ac-run{display:grid;gap:6px;padding:15px 0;border-bottom:1px solid var(--line,#aaa6)}.ac-page .btn{min-height:44px}.ac-page input{width:100%;margin:12px 0}.ac-page code{overflow-wrap:anywhere}@media(max-width:600px){.ac-page{padding:10px}.ac-card{padding:18px}.ac-page header .btn{width:100%}}';document.head.append(style);
if(!MENU_ADMIN.some(x=>x[0]==='agentcenter'))MENU_ADMIN.push(['agentcenter','Agentcentrum',window.IC?.cust||'']);
window.MarleoAgentCenter={render:renderAgentCenter};
const prior=window.go;window.go=function(v){if(v!=='agentcenter')return prior.apply(this,arguments);if(!allowed())return;if(window.MarleoStudio?.navigate)return window.MarleoStudio.navigate(v);VIEW=v;document.body.classList.remove('hq-leadfinder');const result=renderAgentCenter();document.querySelectorAll('#navmenu button').forEach(b=>b.classList.toggle('active',b.dataset.v===v));document.getElementById('sidebar')?.classList.remove('open');window.scrollTo({top:0,behavior:'instant'});return result;};
if(allowed()){buildMenu();if(new URLSearchParams(location.search).get('view')==='agentcenter')go('agentcenter');}


const floorStyle=document.createElement('style');floorStyle.textContent=`
#ac-register summary{cursor:pointer;min-height:44px;padding:10px 0}
#ac-register>summary{font-weight:640}
#ac-register .ac-live-list{max-height:min(65vh,700px);overflow:auto;overscroll-behavior:contain}
#ac-register .ac-live-list details{border-top:1px solid #e7e7e7;padding:4px 0;overflow-wrap:anywhere}
#ac-register .ac-live-list summary{display:grid;grid-template-columns:1fr minmax(120px,24%) 120px;gap:8px;align-items:center}
#ac-register .ac-live-list p{margin:0 0 12px}
@media(max-width:650px){#ac-register .ac-live-list summary{grid-template-columns:1fr auto}#ac-register .ac-live-list summary small{grid-column:1/-1}}

.ac-page{--ac-ink:#223047;--ac-muted:#536078;--ac-line:#dfe4ec;--ac-paper:#fff;color:var(--ac-ink);padding:10px;max-width:2100px}
.ac-page h2,.ac-page h3{color:var(--ac-ink)!important}.ac-page p,.ac-page small,.ac-page li{color:var(--ac-muted)!important}.ac-page header small{font-weight:750;letter-spacing:.14em;color:#a52c63!important}
.ac-page .ac-card{background:var(--ac-paper)!important;color:var(--ac-ink)!important;border-color:var(--ac-line)!important;box-shadow:0 6px 24px #273c5605}
#ac-message{min-height:28px;font-size:13px;color:var(--ac-muted);margin-bottom:16px}
.ac-workfloor{padding:28px;border:1px solid var(--ac-line);border-radius:24px;background:linear-gradient(140deg,#f9fbff,#f6f3f8);margin-bottom:24px;overflow:hidden}
.ac-floor-head{display:flex;align-items:start;justify-content:space-between;gap:16px;flex-wrap:wrap}.ac-floor-head h3{margin:0;font-size:23px}.ac-floor-head p{margin:5px 0 0}.ac-live{background:white;border:1px solid var(--ac-line);padding:8px 12px;border-radius:20px;font-size:12px;font-weight:650}
.ac-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:24px 0}.ac-metrics>div{background:white;border:1px solid var(--ac-line);border-radius:14px;padding:18px}.ac-metrics strong{font-size:27px;line-height:1.2;display:block;font-variant-numeric:tabular-nums}.ac-metrics span{display:block;color:var(--ac-muted);font-size:12px;margin-top:8px}
.ac-grid{grid-template-columns:repeat(3,minmax(0,1fr));align-items:start}.ac-station{background:white;border:1px solid var(--ac-line);border-radius:19px;overflow:hidden;box-shadow:0 8px 20px #26395206}.ac-station summary{padding:20px;cursor:pointer;list-style:none;color:var(--ac-ink)!important}.ac-station summary::-webkit-details-marker{display:none}.ac-station summary:focus-visible{outline:3px solid #aa2c67;outline-offset:-4px}.ac-station h3{font-size:18px;margin:14px 0 6px}.ac-station p{line-height:1.6;font-size:14px;margin:0}.ac-open{display:block;font-size:12px;color:#922c60;font-weight:700;margin-top:16px}.ac-station[open] .ac-open{display:none}.ac-station-detail{padding:0 20px 20px;border-top:1px solid var(--ac-line)}.ac-station-detail p{margin-top:16px}.ac-provider-dates{display:block;margin-top:12px}
.ac-state{background:#edf0f5;color:#4e5b70;border:none;font-size:11px;line-height:1.5}.ac-station[data-state=ready] .ac-state{background:#e2f2eb;color:#176247}.ac-station[data-state=error] .ac-state{background:#fce5e9;color:#9c2841}.ac-station[data-state=waiting] .ac-state{background:#fff0d9;color:#815411}
.ac-scene{height:110px;position:relative;margin:0 0 16px;perspective:500px;background:radial-gradient(ellipse at 50% 85%,#dce4ef 0,transparent 65%);border-radius:12px}.ac-desk{position:absolute;width:136px;height:53px;left:calc(50% - 68px);top:47px;background:#d6deea;transform:rotateX(53deg) rotateZ(-14deg);border:1px solid #bac7d9;box-shadow:0 8px 0 #aab9cf,0 16px 14px #25375316;border-radius:7px}.ac-screen{position:absolute;z-index:2;left:calc(50% - 35px);top:8px;width:62px;height:42px;background:#f8faff;border:5px solid #72859d;border-radius:7px;transform:rotateY(-17deg) rotateZ(-5deg);display:grid;place-items:center;font-size:23px;color:#77869b;box-shadow:3px 4px 0 #c0cad8}.ac-person{position:absolute;z-index:3;left:calc(50% + 33px);top:53px;width:23px;height:35px;background:#b8c2d1;border-radius:12px 12px 5px 5px;transform:rotate(-8deg);box-shadow:3px 4px 0 #8e9eb3}.ac-person:before{content:'';position:absolute;left:3px;top:-15px;width:17px;height:17px;background:#e6c6b5;border-radius:50%;border:1px solid #d5ab99}.ac-station[data-state=ready] .ac-screen{color:#a52c63;background:#fff0f7;border-color:#ad527b}.ac-station[data-state=ready] .ac-person{background:#ae4673;box-shadow:3px 4px 0 #813354}.ac-legend{font-size:12px;line-height:1.7;margin-bottom:0}.ac-settings>summary{cursor:pointer;font-weight:700;min-height:30px}.ac-settings:not([open]){padding-bottom:18px}.ac-run{font-size:13px}.ac-run b{color:var(--ac-ink)}
@media(prefers-reduced-motion:no-preference){.ac-station{transition:box-shadow .18s,border-color .18s}.ac-station:hover{border-color:#b9a2bb;box-shadow:0 10px 24px #25375312}.ac-station:hover .ac-screen{transform:rotateY(-8deg) rotateZ(-2deg)}.ac-screen{transition:transform .25s}.ac-station[open] .ac-station-detail{animation:ac-reveal .18s ease-out}@keyframes ac-reveal{from{opacity:0}to{opacity:1}}}
@media(max-width:1100px){.ac-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.ac-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:600px){.ac-page{padding:4px}.ac-workfloor{padding:16px;border-radius:18px}.ac-grid{grid-template-columns:minmax(0,1fr)}.ac-metrics{gap:8px}.ac-metrics>div{padding:12px}.ac-metrics strong{font-size:23px}.ac-scene{height:90px}.ac-station summary{padding:16px}.ac-page header h2{font-size:29px}}
`;document.head.append(floorStyle);

// Use one matching foreground/background palette for the entire agent workspace.
const contrastFix=document.createElement("style");contrastFix.textContent=`
html[data-hq-ui] #mainArea .ac-page{--ac-ink:#25272e;--ac-muted:#535b69;--ac-line:#dce0e7;--ac-paper:#ffffff;--ac-floor:#f6f7fa;--ac-accent:#893655;color:var(--ac-ink)!important;font-size:14px;line-height:1.6}
html[data-hq-ui][data-theme="dark"] #mainArea .ac-page{--ac-ink:#f2f4f8;--ac-muted:#c2cad7;--ac-line:#465163;--ac-paper:#242b36;--ac-floor:#1d232d;--ac-accent:#ffb1d0;color-scheme:dark}
html[data-hq-ui] #mainArea .ac-page :is(h1,h2,h3,h4,b,strong,summary,label,pre){color:var(--ac-ink)!important;-webkit-text-fill-color:var(--ac-ink)!important}
html[data-hq-ui] #mainArea .ac-page :is(p,small,li,#ac-message,.ac-metrics span,.ac-real-status){color:var(--ac-muted)!important;-webkit-text-fill-color:var(--ac-muted)!important}
html[data-hq-ui] #mainArea .ac-page :is(.ac-card,.ac-station,.ac-metrics>div,.ac-live){background:var(--ac-paper)!important;color:var(--ac-ink)!important;border-color:var(--ac-line)!important;box-shadow:none!important}
html[data-hq-ui] #mainArea .ac-page .ac-workfloor{background:var(--ac-floor)!important;border-color:var(--ac-line)!important;box-shadow:none!important}
html[data-hq-ui] #mainArea .ac-page :is(.ac-open,a:not(.btn),header small){color:var(--ac-accent)!important;-webkit-text-fill-color:var(--ac-accent)!important}
html[data-hq-ui] #mainArea .ac-page .ac-station-detail{border-color:var(--ac-line)!important}
html[data-hq-ui] #mainArea .ac-page .btn{background:#34353d!important;color:#fff!important;-webkit-text-fill-color:#fff!important;border-color:#555d6c!important}
html[data-hq-ui] #mainArea .ac-page .btn.subtle{background:var(--ac-paper)!important;color:var(--ac-ink)!important;-webkit-text-fill-color:var(--ac-ink)!important;border:1px solid var(--ac-line)!important}
html[data-hq-ui] #mainArea .ac-page :is(input,textarea,select){background:var(--ac-paper)!important;color:var(--ac-ink)!important;-webkit-text-fill-color:var(--ac-ink)!important;border-color:var(--ac-line)!important}
html[data-hq-ui] #mainArea .ac-page .team-item-status{background:var(--ac-floor)!important;color:var(--ac-ink)!important;-webkit-text-fill-color:var(--ac-ink)!important}
html[data-hq-ui] #mainArea .ac-page .ac-scene{height:120px!important;margin-bottom:18px!important;overflow:hidden}
html[data-hq-ui] #mainArea .ac-page h2{font-size:28px!important;line-height:1.25!important}
html[data-hq-ui] #mainArea .ac-page h3{font-size:18px!important;line-height:1.4!important}
html[data-hq-ui] #mainArea .ac-page :is(.ac-open,.ac-state,.ac-metrics span){font-size:13px!important}
html[data-hq-ui][data-theme="dark"] #mainArea .ac-page .ac-scene{background:linear-gradient(transparent 65%,#343f50 65%,#293341)!important;border-color:var(--ac-line)!important}
html[data-hq-ui][data-theme="dark"] #mainArea .ac-page .ac-state{background:#354154!important;color:#e4eaf3!important;-webkit-text-fill-color:#e4eaf3!important}
html[data-hq-ui][data-theme="dark"] #mainArea .ac-page [data-state=ready] .ac-state{background:#183f33!important;color:#b1efd3!important;-webkit-text-fill-color:#b1efd3!important}
html[data-hq-ui][data-theme="dark"] #mainArea .ac-page [data-state=error] .ac-state{background:#4b2734!important;color:#ffd0da!important;-webkit-text-fill-color:#ffd0da!important}
html[data-hq-ui][data-theme="dark"] #mainArea .ac-page [data-state=waiting] .ac-state{background:#44351e!important;color:#ffe1a3!important;-webkit-text-fill-color:#ffe1a3!important}
`;document.head.append(contrastFix);
function syncThemeLabel(){const b=document.getElementById("themeBtn");if(!b)return;const dark=document.documentElement.getAttribute("data-theme")==="dark";const label=dark?"Licht":"Donker";if(b.textContent!==label)b.textContent=label;b.setAttribute("aria-label",dark?"Licht thema inschakelen":"Donker thema inschakelen");}
new MutationObserver(syncThemeLabel).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});
new MutationObserver(syncThemeLabel).observe(document.getElementById("sidebar")||document.body,{childList:true,subtree:true});syncThemeLabel();



import './studio.js?v=20261228-live3-d186a087cb';
