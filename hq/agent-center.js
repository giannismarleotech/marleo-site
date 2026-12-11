
const OWNER='77f6201e-8836-46b8-9c7a-0c118c4db61e';
const allowed=()=>window.CLOUD?.uid===OWNER&&window.SESSION?.role==='admin';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function api(body){const r=await sb.functions.invoke('hq-contact-agent',{body});if(r.error||!r.data?.ok)throw Error(r.data?.error||'Contactagent niet bereikbaar');return r.data;}
const agents=[
 ['Contactagent','Registreert Gmail en Google Calendar bij de juiste klant.','contact'],
 ['Leadagent','Zoekt websiteklanten en grotere bedrijven in Europa. De bestaande leadimport blijft apart beschikbaar.','planned'],
 ['Onderzoeksagent','Controleert bedrijfsidentiteit, website en openbare contactgegevens.','planned'],
 ['Verkoop & opvolging','Bereidt persoonlijke antwoorden en opvolging voor. Nieuwe prospects wachten op jouw akkoord.','planned'],
 ['Marketingagent','Dagelijkse ideeën en campagneconcepten. Apart afzenderadres nog in te richten.','planned'],
 ['Websitecontrole','Geplande controles met concrete herstelvoorstellen en taken voor jou.','planned']
];
let running=false;
function date(v){return v?new Date(v).toLocaleString('nl-BE',{timeZone:'Europe/Brussels'}):'Nog niet uitgevoerd';}
export async function renderAgentCenter(){
 if(!allowed())return;
 main().innerHTML='<section class="ac-page"><header><div><small>MARLEO / AGENTS</small><h2>Jouw digitale team</h2><p>Echte uitvoeringen, contactregistratie en duidelijke grenzen voor automatisering.</p></div><button class="btn subtle" id="ac-refresh">Vernieuwen</button></header><div id="ac-message" role="status">Status ophalen…</div><div class="ac-grid" id="ac-agents"></div><section class="ac-card"><h3>Jouw werkwijze</h3><ul><li>Bestaande klanten: passende routineberichten mogen automatisch zodra de verzendagent is getest en ingericht.</li><li>Nieuwe prospects: eerst jouw goedkeuring.</li><li>Twijfel, ontbrekende informatie of een toezegging: eerst jouw controle.</li><li>Marketing: aparte afzender voorgesteld — hello@marleo.tech. Nog niet geactiveerd.</li></ul><p>Dit is de afgesproken werkwijze. Verkoop- en marketingverzending zijn nog niet ingericht; er worden vanuit deze nieuwe agents geen berichten verstuurd.</p></section><section class="ac-card"><h3>Contactagent aansluiten</h3><p>Een aparte sleutel mag alleen contactmetadata aanleveren. Geen toegang tot facturen, klantinhoud of verzendfuncties.</p><button class="btn" id="ac-key">Maak contactsleutel voor n8n</button><div id="ac-secret"></div><div id="ac-keys"></div></section><section class="ac-card"><h3>Recente contactcontroles</h3><p>Een test schrijft geen contacten weg. Niet-eenduidige e-mailadressen worden niet aan een klant gekoppeld.</p><div id="ac-runs"></div></section></section>';
 document.getElementById('ac-refresh').onclick=refresh;
 document.getElementById('ac-key').onclick=async ev=>{ev.target.disabled=true;try{const d=await api({action:'create_key'});const box=document.getElementById('ac-secret');box.innerHTML='<p>Kopieer naar een nieuwe Bearer Auth credential <b>Marleo HQ contactagent</b> in n8n. Gebruik uitsluitend het domein <code>ufzwdhbrmycjtlewstaw.supabase.co</code>. Deze sleutel wordt eenmalig getoond.</p><input type="password" readonly autocomplete="off" aria-label="Eenmalige contactsleutel"><button class="btn subtle">Kopieer contactsleutel</button>';box.querySelector('input').value=d.token;box.querySelector('button').onclick=async()=>{try{await navigator.clipboard.writeText(d.token);document.getElementById('ac-message').textContent='Contactsleutel gekopieerd.';}catch{document.getElementById('ac-message').textContent='Selecteer het sleutelveld en kopieer handmatig.';}};await refresh();}catch(e){document.getElementById('ac-message').textContent=e.message;}finally{ev.target.disabled=false;}};
 await refresh();
}
async function refresh(){
 if(running||!document.getElementById('ac-agents'))return;running=true;
 try{
 const d=await api({action:'status'});if(!document.getElementById('ac-agents'))return;
 const providers=['gmail','calendar'].map(p=>d.runs.find(r=>r.provider===p&&!r.dry_run));
 const active=providers.every(r=>r?.status==='success'&&Date.now()-Date.parse(r.created_at)<2*3600000);
 const tested=d.runs.some(r=>r.dry_run&&r.status==='success');
 document.getElementById('ac-agents').innerHTML=agents.map(([name,desc,type])=>'<article class="ac-card"><span class="ac-state">'+esc(type==='contact'?(active?'Recente cloudcontroles ontvangen':tested?'Test ontvangen — nog niet live':'Wacht op koppeling en eerste test'):'Nog in te richten')+'</span><h3>'+esc(name)+'</h3><p>'+esc(desc)+'</p>'+(type==='contact'?'<small>Gmail: '+esc(date(providers[0]?.created_at))+'<br>Agenda: '+esc(date(providers[1]?.created_at))+'</small>':'')+'</article>').join('');
 document.getElementById('ac-message').textContent='Status gecontroleerd: '+date(new Date().toISOString())+'. Dit overzicht activeert geen workflows.';
 document.getElementById('ac-keys').innerHTML=d.keys.map(k=>'<p>'+esc(k.label)+' · '+(k.revoked_at?'Ingetrokken':Date.parse(k.expires_at)<Date.now()?'Verlopen':'Geldig tot '+esc(date(k.expires_at)))+(!k.revoked_at?' <button class="btn subtle" data-revoke="'+esc(k.id)+'">Intrekken</button>':'')+'</p>').join('');
 document.querySelectorAll('[data-revoke]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await api({action:'revoke_key',id:b.dataset.revoke});await refresh();}catch(e){document.getElementById('ac-message').textContent=e.message;b.disabled=false;}});
 document.getElementById('ac-runs').innerHTML=d.runs.length?d.runs.slice(0,20).map(r=>'<div class="ac-run"><b>'+esc(r.provider==='gmail'?'Gmail':'Google Calendar')+' · '+esc(r.status==='error'?'Fout':r.dry_run?'Test geslaagd':'Cloudcontrole geslaagd')+'</b><span>'+esc(date(r.created_at))+'</span><span>'+r.received+' ontvangen · '+r.matched+' gekoppeld · '+r.unmatched+' zonder eenduidige match · '+r.skipped+' overgeslagen</span>'+(r.error?'<span>'+esc(r.error)+'</span>':'')+'</div>').join(''):'<p>Nog geen uitvoeringen ontvangen. De nieuwe contactagent is nog niet actief.</p>';
 }catch(e){const el=document.getElementById('ac-message');if(el)el.textContent=e.message;}finally{running=false;}
}
const style=document.createElement('style');style.textContent='.ac-page{max-width:1450px;margin:auto;padding:20px}.ac-page header{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;margin-bottom:24px}.ac-page h2{font-size:clamp(28px,4vw,42px);margin:8px 0}.ac-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:18px;margin:20px 0}.ac-card{background:var(--card,#fff);color:var(--text,#251f2b);border:1px solid var(--line,#aaa6);border-radius:20px;padding:24px;margin-bottom:18px}.ac-grid .ac-card{margin:0}.ac-card p,.ac-card li{line-height:1.6}.ac-state{display:inline-block;padding:6px 10px;border:1px solid var(--line,#aaa6);border-radius:99px;font-size:12px;font-weight:650}.ac-run{display:grid;gap:6px;padding:15px 0;border-bottom:1px solid var(--line,#aaa6)}.ac-page .btn{min-height:44px}.ac-page input{width:100%;margin:12px 0}.ac-page code{overflow-wrap:anywhere}@media(max-width:600px){.ac-page{padding:10px}.ac-card{padding:18px}.ac-page header .btn{width:100%}}';document.head.append(style);
if(!MENU_ADMIN.some(x=>x[0]==='agentcenter'))MENU_ADMIN.push(['agentcenter','Agentcentrum',window.IC?.cust||'']);
const prior=window.go;window.go=function(v){if(v!=='agentcenter')return prior.apply(this,arguments);if(!allowed())return;VIEW=v;document.body.classList.remove('hq-leadfinder');renderAgentCenter();document.querySelectorAll('#navmenu button').forEach(b=>b.classList.toggle('active',b.dataset.v===v));document.getElementById('sidebar')?.classList.remove('open');window.scrollTo(0,0);};
if(allowed()){buildMenu();if(new URLSearchParams(location.search).get('view')==='agentcenter')go('agentcenter');}
