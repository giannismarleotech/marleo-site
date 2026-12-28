
const OWNER='77f6201e-8836-46b8-9c7a-0c118c4db61e';
const owner=()=>window.CLOUD?.uid===OWNER&&window.SESSION?.role==='admin';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels={review:'Te controleren',mismatch:'Sector controleren',existing_customer:'Bestaande klant — mogelijke match',existing_prospect:'Bestaand dossier — mogelijke match',dismissed:'Afgewezen'};
let rows=[],offset=0,filter='',query='',busy=false;
async function api(body){const r=await sb.functions.invoke('hq-n8n-import',{body});if(r.error){let d;try{d=await r.error.context?.json();}catch{}throw Error(d?.error||'Koppeling niet bereikbaar. Meld je opnieuw aan of probeer later.');}if(!r.data?.ok)throw Error(r.data?.error||'Actie mislukt.');return r.data;}
function notice(s){const el=document.getElementById('ni-status');if(el)el.textContent=s;}
async function load(){if(busy)return;busy=true;notice('Resultaten laden…');try{const d=await api({action:'list',offset});rows=d.rows;list();notice(rows.length+' resultaten geladen.');}catch(e){notice(e.message);}finally{busy=false;}}
function list(){
 const root=document.getElementById('ni-list');if(!root)return;
 const shown=rows.filter(r=>(!filter||r.status===filter)&&[r.company_name,r.website,r.phone,r.email,r.address].join(' ').toLowerCase().includes(query.toLowerCase()));
 root.innerHTML=shown.map(r=>'<article class="ni-card"><div><span class="pill">'+esc(labels[r.status]||r.status)+'</span><h3>'+esc(r.company_name)+'</h3><p>'+esc(r.category||'Categorie onbekend')+' · '+esc(r.address||'Adres onbekend')+'</p></div><dl><dt>Website</dt><dd>'+(r.website?'<a target="_blank" rel="noopener noreferrer" href="'+esc(r.website)+'">'+esc(r.website)+'</a>':'Niet gevonden — nog te verifiëren')+'</dd><dt>Telefoon</dt><dd>'+esc(r.phone||'Niet gevonden')+'</dd><dt>E-mail</dt><dd>'+esc(r.email||'Niet gevonden')+'</dd><dt>Ontvangen</dt><dd>'+esc(new Date(r.created_at).toLocaleString('nl-BE'))+'</dd></dl><details><summary>Bronnen en controlepunten</summary><ul>'+r.reasons.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul><p>Geïmporteerde bronnen; identiteit en inhoud zijn nog niet bevestigd.</p>'+r.sources.map((s,i)=>'<p><a target="_blank" rel="noopener noreferrer" href="'+esc(s)+'">Bron '+(i+1)+' · '+esc(s)+'</a></p>').join('')+'</details><button class="btn subtle" data-ni-open="'+esc(r.id)+'">'+(r.status.startsWith('existing_')?'Bekijk bestaande registratie':'Open onderzoeksdossier')+'</button></article>').join('')||'<p class="panelbox">Geen resultaten in deze selectie. Een n8n-test met dryRun=true bewaart niets.</p>';
 root.querySelectorAll('[data-ni-open]').forEach(b=>b.onclick=()=>open(rows.find(r=>r.id===b.dataset.niOpen)));
 document.getElementById('ni-prev').disabled=offset===0;document.getElementById('ni-next').disabled=rows.length<100;
}
function open(r){
 if(!r||!owner())return;
 if(r.status==='existing_customer'){const c=(DATA.customers||[]).find(c=>c.id===r.match_record_id);if(c&&window.vCustomer)return vCustomer(c.id);}
 if(r.status.startsWith('existing_')&&window.MarleoDirectory?.openRecord)return MarleoDirectory.openRecord(r.match_record_id);
 DATA.agentWorkspaces=DATA.agentWorkspaces||[];
 let record=DATA.agentWorkspaces.find(x=>x.importCandidateId===r.id);
 if(!record){
  record={id:crypto.randomUUID(),importCandidateId:r.id,company:r.company_name,website:r.website||'',language:'nl',relationship:'prospect',stage:'new',contactStatus:'Nog niet gecontacteerd',facts:'ONBEVESTIGDE IMPORT. Categorie: '+(r.category||'onbekend')+'. Adres: '+(r.address||'onbekend')+'.',notes:r.reasons.join('\n'),sources:r.sources.filter(u=>u.startsWith('https://')).slice(0,8).map(url=>({id:crypto.randomUUID(),url,text:'Onbevestigde bron uit Apify-import; inhoud en bedrijfsidentiteit nog te onderzoeken.',method:'search'})),outputs:{},prospect:{email:r.email||'',phone:r.phone||'',services:[],description:'Te controleren import uit n8n'},dossier:{status:'review',reviewReasons:r.reasons},created:Date.now(),updated:Date.now()};
  DATA.agentWorkspaces.push(record);saveData();
 }
 if(window.MarleoAgents?.open)MarleoAgents.open(record.id);
}
async function status(){
 const target=document.getElementById('ni-connections');if(!target)return;
 try{const d=await api({action:'status'});target.innerHTML='<p><b>Tavily:</b> '+(d.tavilyConfigured?'Sleutel aanwezig in HQ. Gebruik internetonderzoek in een bedrijfsdossier.':'Nog geen sleutel ingesteld in HQ.')+'</p><p><b>n8n endpoint</b><br><code>'+esc(d.endpoint)+'</code></p><p>Een importsleutel mag uitsluitend bedrijven aanleveren. Geen toegang tot facturen, bestaande klantgegevens of berichten. Geldigheid: 90 dagen.</p><button class="btn" id="ni-create">Maak importsleutel voor n8n</button><div id="ni-secret"></div><ul>'+d.keys.map(k=>'<li>'+esc(k.label)+' · '+(k.revoked_at?'Ingetrokken':new Date(k.expires_at)<new Date()?'Verlopen':'Geldig tot '+esc(new Date(k.expires_at).toLocaleDateString('nl-BE')))+' · '+(k.last_used_at?'Laatst gebruikt: '+esc(new Date(k.last_used_at).toLocaleString('nl-BE')):'Nog niet gebruikt')+(!k.revoked_at?' <button class="btn subtle" data-ni-revoke="'+esc(k.id)+'">Intrekken</button>':'')+'</li>').join('')+'</ul>';
 target.querySelector('#ni-create').onclick=async ev=>{ev.target.disabled=true;try{const d=await api({action:'create_key'});const box=document.getElementById('ni-secret');box.innerHTML='<p>Kopieer deze sleutel nu naar de n8n-credential <b>Marleo HQ import</b>. Hij wordt alleen hier eenmalig getoond. Gebruik voor deze credential uitsluitend het domein <code>ufzwdhbrmycjtlewstaw.supabase.co</code>.</p><input type="password" readonly aria-label="Eenmalige importsleutel" autocomplete="off"><button class="btn subtle" id="ni-copy">Kopieer importsleutel</button>';box.querySelector('input').value=d.token;box.querySelector('#ni-copy').onclick=async()=>{try{await navigator.clipboard.writeText(box.querySelector('input').value);notice('Importsleutel gekopieerd. Plak uitsluitend in de HQ-credential in n8n.');}catch{notice('Kopiëren niet toegestaan: selecteer het sleutelveld en kopieer handmatig.');}};notice('Importsleutel aangemaakt; alleen gehasht opgeslagen in HQ.');}catch(e){notice(e.message);ev.target.disabled=false;}};
 target.querySelectorAll('[data-ni-revoke]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await api({action:'revoke_key',id:b.dataset.niRevoke});await status();notice('Importsleutel ingetrokken.');}catch(e){notice(e.message);b.disabled=false;}});
 }catch(e){target.textContent=e.message;}
}
function render(){
 main().innerHTML='<section class="ni-workspace"><div class="topbar"><div><h2>n8n & leadimport</h2><p>Onderzoeksresultaten uit Apify. Geen automatische goedkeuring of berichten.</p></div><button class="btn" id="ni-refresh">Vernieuwen</button></div><details class="panelbox"><summary>Koppelingen instellen · n8n en Tavily</summary><div id="ni-connections">Instellingen laden…</div></details><div class="ni-filters"><label>Zoeken<input id="ni-search" type="search" placeholder="Bedrijf, telefoon, e-mail of gemeente" value="'+esc(query)+'"></label><label>Status<select id="ni-filter"><option value="">Alle ontvangen bedrijven</option>'+Object.entries(labels).map(([v,t])=>'<option value="'+v+'"'+(filter===v?' selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label></div><p id="ni-status" role="status"></p><div id="ni-list"></div><div class="ni-pages"><button class="btn subtle" id="ni-prev">Vorige 100</button><button class="btn subtle" id="ni-next">Volgende 100</button></div></section>';
 document.getElementById('ni-refresh').onclick=load;
 document.getElementById('ni-search').oninput=e=>{query=e.target.value;list();};
 document.getElementById('ni-filter').onchange=e=>{filter=e.target.value;list();};
 document.getElementById('ni-prev').onclick=()=>{offset=Math.max(0,offset-100);load();};
 document.getElementById('ni-next').onclick=()=>{offset+=100;load();};
 list();status();return load();
}
const css=document.createElement('style');css.textContent='.ni-workspace{max-width:1450px;margin:auto}.ni-filters{display:flex;flex-wrap:wrap;gap:16px;margin:20px 0}.ni-filters label{flex:1;min-width:220px;display:grid;gap:8px}.ni-workspace input,.ni-workspace select{width:100%;min-height:44px}.ni-workspace summary{cursor:pointer;padding:12px 0;font-weight:650}.ni-workspace code,.ni-workspace a{overflow-wrap:anywhere}.ni-card{background:var(--card);color:var(--text);border:1px solid var(--border,#7775);border-radius:18px;padding:24px;margin:16px 0}.ni-card h3{margin:12px 0}.ni-card dl{display:grid;grid-template-columns:110px 1fr;gap:10px}.ni-card dd{margin:0;overflow-wrap:anywhere}.ni-card dt{font-weight:600}.ni-card details{margin-bottom:16px}.ni-pages{display:flex;gap:12px}.ni-workspace .btn{min-height:44px}#ni-connections{padding:10px 0}#ni-secret{max-width:720px}#ni-secret input{margin:12px 0}@media(max-width:600px){.ni-card{padding:16px}.ni-card dl{grid-template-columns:1fr;gap:5px}.ni-card dd{margin-bottom:10px}.ni-workspace .topbar{flex-wrap:wrap}}';document.head.append(css);
if(!MENU_ADMIN.some(x=>x[0]==='n8nimports'))MENU_ADMIN.push(['n8nimports','n8n & leadimport',window.IC?.cust||'']);
window.MarleoN8nImports={render};
const prior=window.go;window.go=function(v){if(v!=='n8nimports')return prior.apply(this,arguments);if(!owner())return;if(window.MarleoStudio?.navigate)return window.MarleoStudio.navigate(v);VIEW=v;document.body.classList.remove('hq-leadfinder');const result=render();document.querySelectorAll('#navmenu button').forEach(b=>b.classList.toggle('active',b.dataset.v===v));document.getElementById('sidebar')?.classList.remove('open');window.scrollTo(0,0);return result;};
if(owner()){buildMenu();if(new URLSearchParams(location.search).get('view')==='n8nimports')go('n8nimports');}

import './agent-center.js?v=20261228-live3-d186a087cb';
