
const labels={todo:'Nog contacteren',pending:'Verzending bevestigen',contacted:'Gecontacteerd',conversation:'In gesprek',won:'Klant',lost:'Afgesloten'};
export function contactState(d){
 const events=(d.contactEvents||[]).filter(e=>e&&e.id);
 const confirmed=events.filter(e=>['sent','delivered','read','received','confirmed'].includes(e.status)).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
 const pending=events.filter(e=>e.status==='opened').sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
 let key=d.stage==='gewonnen'?'won':d.stage==='verloren'?'lost':pending.length?'pending':['gesprek','demo','offerte'].includes(d.stage)||confirmed.some(e=>e.direction==='in')?'conversation':confirmed.length||d.laatstContact||d.stage==='gecontacteerd'?'contacted':'todo';
 return {key,pending,last:confirmed[0]||null,manual:!confirmed.length&&!!d.laatstContact};
}
export function dailyActivity(deals,day){return periodActivity(deals,day,day);}
export function periodActivity(deals,from='',to=''){
 const seen=new Set(),rows=[];
 for(const d of deals)for(const e of d.contactEvents||[]){
 if(!e.id||seen.has(e.id)||!e.at)continue;
 const date=new Date(e.at);if(isNaN(date))continue;
 const local=date.toLocaleDateString('sv-SE',{timeZone:'Europe/Brussels'});
 if((from&&local<from)||(to&&local>to))continue;seen.add(e.id);rows.push({...e,dealId:d.id,company:d.naam});
 }
 rows.sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
 const sent=rows.filter(e=>['email','whatsapp'].includes(e.channel)&&e.direction!=='in'&&['sent','delivered','read','confirmed'].includes(e.status));
 return {rows,sent,companies:new Set(sent.map(e=>e.dealId)).size,replies:rows.filter(e=>e.direction==='in'&&e.status==='received').length,pending:rows.filter(e=>e.status==='opened').length};
}

export function dealAmount(d){const n=Number(d.value);return Number.isFinite(n)&&n>0?n:0;}
export function opportunityTotals(deals){
 const open=deals.filter(d=>!['gewonnen','verloren'].includes(d.stage));
 return {open:open.reduce((n,d)=>n+dealAmount(d),0),won:deals.filter(d=>d.stage==='gewonnen').reduce((n,d)=>n+dealAmount(d),0),offers:open.filter(d=>d.stage==='offerte').reduce((n,d)=>n+dealAmount(d),0),missing:open.filter(d=>!dealAmount(d)).length,count:open.length};
}
export function shiftDay(day,offset){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10);}

const pipelineStages=[['nieuw','Nieuw'],['gecontacteerd','Gecontacteerd'],['gesprek','In gesprek'],['demo','Demo'],['offerte','Offerte'],['gewonnen','Gewonnen'],['verloren','Verloren']];
export function pipelineSummary(deals){
 const totals=opportunityTotals(deals);
 return {...totals,total:deals.length,allValue:deals.reduce((n,d)=>n+dealAmount(d),0),
 lost:deals.filter(d=>d.stage==='verloren').reduce((n,d)=>n+dealAmount(d),0),
 stages:pipelineStages.map(([id,label])=>{const rows=deals.filter(d=>(d.stage||'nieuw')===id);return {id,label,count:rows.length,value:rows.reduce((n,d)=>n+dealAmount(d),0)};})};
}

const money=n=>new Intl.NumberFormat('nl-BE',{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(n);

export function matchesPipeline(d,query){
 const normal=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const text=normal([d.naam,d.tel,d.email,d.plaats,d.cat,d.website,d.url,d.note,d.volgendeActie,d.service,d.segment,d.stage,d.info?.country,d.info?.address].filter(Boolean).join(' '));
 const q=normal(query).trim();if(!q)return true;
 const digits=q.replace(/\D/g,'');if(digits.length>=4&&/^[+\d\s()./-]+$/.test(q))return String(d.tel||'').replace(/\D/g,'').includes(digits.replace(/^00/,''));
 return q.split(/\s+/).every(word=>text.includes(word));
}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=s=>{if(!s)return 'Nog geen contact';const d=new Date(s);return isNaN(d)?'Datum onbekend':d.toLocaleDateString('nl-BE',{day:'2-digit',month:'short',year:'numeric'});};
let pipelineView='overview',stageFilter='',expandedTotals=false;
let historyDays=7,scenario=25,period='all',periodMonth=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Brussels'}).slice(0,7),rangeFrom='',rangeTo='',historyLimit=100;
export function monthBounds(month){const [y,m]=month.split('-').map(Number);return [month+'-01',new Date(Date.UTC(y,m,0)).toISOString().slice(0,10)];}
let filter='all',query='',dueOnly=false,focus=false,activityDay=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Brussels'});
const css=`
#mainArea:has(#pipeline-workspace){width:auto!important;max-width:none!important;min-width:0!important;padding:28px!important;background:#f5f4f7!important;color:#272333!important}
#pipeline-workspace{--text:#272333;--muted:#665e70;--line:#e4dfe8;--card:#fff;--bg:#f5f4f7;color:#272333;font:14px/1.5 Inter,Arial,sans-serif;max-width:none;width:100%;padding-top:30px}
#pipeline-workspace *{box-sizing:border-box}
#pipeline-workspace h1{font-size:30px;letter-spacing:-.8px;margin:0;color:#272333}
#pipeline-workspace p{color:#665e70;margin:5px 0}
.pw-head,.pw-tools,.pw-actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.pw-head{justify-content:space-between;margin-bottom:24px}
#pipeline-workspace button,#pipeline-workspace input{font:inherit}
#pipeline-workspace button{border:1px solid #dcd5e0;background:#fff;color:#3e3449;border-radius:10px;padding:9px 13px;cursor:pointer;white-space:nowrap;transition:background .15s,border-color .15s}
#pipeline-workspace button:hover{border-color:#b52668;background:#fff5fa}
#pipeline-workspace button:focus-visible,#pipeline-workspace input:focus-visible{outline:3px solid #e8a9c7;outline-offset:2px}
#pipeline-workspace .pw-primary{background:#a92161;color:white;border-color:#a92161}
.pw-tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:20px}
#pipeline-workspace .pw-tab{text-align:left;padding:17px 19px;white-space:normal}
.pw-tab strong{display:block;font-size:28px;line-height:1.3;margin-top:5px;color:#292333}
#pipeline-workspace .pw-tab[aria-pressed=true]{border:2px solid #af286a;padding:16px 18px;background:#fff3f9}
.pw-tools{background:white;border:1px solid #e4dfe8;border-radius:14px;padding:14px;margin-bottom:14px}
#pipeline-workspace input[type=search]{flex:1;min-width:210px;border:1px solid #dcd5e0;background:#faf9fb;border-radius:9px;padding:10px 12px;color:#272333}
.pw-tools label{display:flex;gap:7px;align-items:center;color:#51465c}
.pw-summary{display:flex;justify-content:space-between;gap:10px;padding:0 2px 12px;color:#665e70}
.pw-table{width:100%;border-collapse:separate;border-spacing:0;background:white;border:1px solid #e4dfe8;border-radius:14px;overflow:hidden}
.pw-table th{text-align:left;background:#eeebf1;color:#65586f;padding:12px 16px;font-size:11px;text-transform:uppercase;letter-spacing:.8px}
.pw-table td{padding:18px 16px;border-top:1px solid #eeeaf1;vertical-align:top;color:#302838}
.pw-table tbody tr:hover{background:#fdf9fc}
#pipeline-workspace .pw-name{font-weight:700;font-size:16px;background:transparent;border:0;padding:0;text-align:left;white-space:normal;color:#33273d}
.pw-sub{display:block;font-size:12px;color:#74697e;margin-top:4px;overflow-wrap:anywhere}
.pw-contact{display:block;font-size:12px;color:#51485c;overflow-wrap:anywhere;margin-top:3px}
.pw-badge{display:inline-block;padding:5px 9px;border-radius:7px;font-size:12px;font-weight:650;background:#edf0f7;color:#465474}
.pw-badge.pending{background:#fff0d9;color:#865719}.pw-badge.contacted{background:#e5f3ed;color:#226649}.pw-badge.conversation{background:#efe7fa;color:#70419c}.pw-badge.won{background:#dff3ea;color:#226649}
.pw-overdue{color:#a12750;font-weight:600}.pw-next{max-width:290px;font-size:13px}
.pw-activity{background:#fff;border:1px solid #e4dfe8;border-radius:14px;padding:20px;margin:0 0 20px}
.pw-activity-head{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.pw-metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:16px 0}
.pw-metrics div{background:#f7f4f8;border-radius:10px;padding:12px}.pw-metrics strong{display:block;font-size:25px;color:#a92161}
#pipeline-workspace input[type=date]{background:white;color:#302838;border:1px solid #dcd5e0;border-radius:9px;padding:8px;font:inherit}
@media(max-width:600px){.pw-metrics{grid-template-columns:repeat(2,1fr)}}
.pw-mobile-only{display:none!important}
.pw-stage-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px;margin-bottom:12px}
#pipeline-workspace .pw-stage{display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:17px!important;text-align:left;white-space:normal}
.pw-stage strong{font-size:20px}.pw-stage b{font-size:16px}
#pipeline-workspace [hidden]{display:none!important}
.pw-empty{text-align:center;padding:50px 18px!important}
#pipeline-workspace details{background:white;border:1px solid #e4dfe8;border-radius:12px;margin-top:18px;padding:12px 16px}
#pipeline-workspace summary{cursor:pointer;color:#66586f}
#pipeline-workspace #pipeline-contact-status{margin:0!important;border:0!important;box-shadow:none!important;background:white!important;color:#403547!important}
#pipeline-workspace #pipeline-contact-status p,#pipeline-workspace #pipeline-contact-status .hint{color:#665e70!important}
body.pw-focus #mainArea{position:fixed;inset:0;z-index:900;overflow:auto;margin:0!important}
body.pw-focus #mBackdrop{z-index:2000}body.pw-focus #toast{z-index:2100}
@media(min-width:1200px){.pw-table td:first-child{width:25%}.pw-table td:nth-child(2){width:19%}.pw-table td:nth-child(3){width:16%}.pw-table td:nth-child(4){width:25%}}
@media(max-width:1100px){.pw-table thead{display:none}.pw-table,.pw-table tbody{display:block}.pw-table tr{display:grid;grid-template-columns:1fr 1fr;border-top:1px solid #e4dfe8;padding:8px}.pw-table td{display:block;border:0;padding:10px}.pw-table td:last-child{grid-column:1/-1}.pw-tabs{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:600px){#mainArea:has(#pipeline-workspace){padding:16px!important}.pw-table tr{grid-template-columns:1fr}.pw-head h1{font-size:25px}.pw-tab strong{font-size:23px}.pw-summary{flex-direction:column}}
`;
function render(){
 const root=main();if(!document.getElementById('pw-style')){const style=document.createElement('style');style.id='pw-style';style.textContent=css;document.head.append(style);}
 document.body.classList.toggle('pw-focus',focus);
 const deals=DATA.deals||[],today=new Date().toLocaleDateString('en-CA'),states=new Map(deals.map(d=>[d,contactState(d)]));
 const totals=pipelineSummary(deals);
 const count=k=>deals.filter(d=>states.get(d).key===k).length;
 root.innerHTML='<section id="pipeline-workspace"><header class="pw-head"><div><p>MARLEO · SALES WORKSPACE</p><h1>Jouw pipeline</h1><p>Wie moet je contacteren? Wie wacht op opvolging? Alles in één overzicht.</p></div><div class="pw-actions"><button data-command="focus">'+(focus?'Normaal scherm':'Volledig scherm')+'</button><button data-command="search">Klanten zoeken</button><button class="pw-primary" data-command="new">+ Bedrijf toevoegen</button></div></header><nav class="pw-actions" style="margin-bottom:20px" aria-label="Pipelineweergave"><button data-pw-view="overview" aria-pressed="'+(pipelineView==='overview')+'">Volledige pipeline</button><button data-pw-view="reports" aria-pressed="'+(pipelineView==='reports')+'">Contactrapporten · dag / maand</button></nav><section id="pw-overview" data-expanded="'+expandedTotals+'" '+(pipelineView!=='overview'?'hidden':'')+'><div class="pw-metrics"><div>Totale potentiële dealwaarde<strong>'+money(totals.open)+'</strong><span class="pw-sub">'+totals.count+' open dossiers · alle datums</span></div><div>Volledige pipeline<strong>'+totals.total+' dossiers</strong><span class="pw-sub">Inclusief gewonnen en verloren</span></div><div>Offertes in behandeling<strong>'+money(totals.offers)+'</strong><span class="pw-sub">Onderdeel van het open potentieel</span></div><div>Gewonnen opdrachten<strong>'+money(totals.won)+'</strong><span class="pw-sub">Dealwaarde · niet hetzelfde als betaald</span></div></div><button id="pw-expand-totals" class="pw-mobile-only" aria-expanded="'+expandedTotals+'">'+(expandedTotals?'Minder totalen':'Offertes & gewonnen opdrachten tonen')+'</button><p class="pw-sub">Potentieel is de som van de huidige bedragen in alle open deals. '+totals.missing+' open dossiers hebben nog geen bedrag. Controleer eerder ingevulde standaardbedragen.</p><h2 style="margin:22px 0 12px">Je pipeline per fase</h2><label class="pw-mobile-only">Fase<select id="pw-stage-select"><option value="">Alle fases</option>'+totals.stages.map(st=>'<option value="'+st.id+'" '+(stageFilter===st.id?'selected':'')+'>'+st.label+' · '+st.count+' · '+money(st.value)+'</option>').join('')+'</select></label><div class="pw-stage-grid">'+totals.stages.map(st=>'<button class="pw-stage" data-stage="'+st.id+'" aria-pressed="'+(stageFilter===st.id)+'"><span>'+st.label+'</span><strong>'+st.count+' dossiers</strong><b>'+money(st.value)+'</b></button>').join('')+'</div><p class="pw-sub">Klik een fase voor de bijbehorende dossiers. Verloren dealwaarde: '+money(totals.lost)+' · niet opgenomen in het potentieel.</p></section><div class="pw-tools"><input id="pw-global-search" type="search" aria-label="Zoeken in volledige pipeline" placeholder="Zoek in de volledige pipeline: bedrijf, telefoon, e-mail, gemeente…" value="'+esc(query)+'"><button id="pw-show-results">Toon bedrijven</button><button id="pw-clear-search">Wis zoekopdracht</button><span id="pw-search-count" aria-live="polite"></span></div><p class="pw-sub">Zoeken filtert de bedrijvenlijst hieronder. De contactrapporten behouden hun eigen periode.</p><div id="pw-activity" class="pw-activity" '+(pipelineView!=='reports'?'hidden':'')+'></div><p class="pw-sub">Bedrijvenoverzicht hieronder: alle huidige dossiers, onafhankelijk van de gekozen contactperiode.</p><nav class="pw-tabs" aria-label="Contactstatus">'+['todo','pending','contacted','conversation'].map(k=>'<button class="pw-tab" data-filter="'+k+'" aria-pressed="'+(filter===k)+'">'+labels[k]+'<strong>'+count(k)+'</strong></button>').join('')+'</nav><div class="pw-tools"><input id="pw-search" type="search" aria-label="Zoek bedrijf, telefoon of e-mail" placeholder="Zoek bedrijf, telefoon, e-mail of gemeente…" value="'+esc(query)+'"><button data-filter="all">Volledige pipeline ('+deals.length+')</button><button data-filter="active">Alle actieve ('+deals.filter(d=>!['won','lost'].includes(states.get(d).key)).length+')</button><button data-filter="won">Klanten ('+count('won')+')</button><button data-filter="lost">Afgesloten ('+count('lost')+')</button><label><input id="pw-due" type="checkbox" '+(dueOnly?'checked':'')+'> Opvolging vandaag</label></div><div id="pw-results"></div><details><summary>Contactregistratie &amp; synchronisatie</summary><div id="pipeline-contact-status"></div><button data-command="sync">Nu synchroniseren</button><button data-command="mailbox">Mailbox koppelen</button></details></section>';
 const activity=root.querySelector('#pw-activity');

 function showActivity(){
 const [from,to]=period==='day'?[activityDay,activityDay]:period==='month'?monthBounds(periodMonth):period==='range'?[rangeFrom,rangeTo]:['',''];
 const periodLabel=period==='all'?'Alle datums':period==='day'?date(activityDay):period==='month'?periodMonth:(from?date(from):'Begin')+' t/m '+(to?date(to):'Nu');
 const a=periodActivity(deals,from,to),t=opportunityTotals(deals),sentIds=new Set(a.sent.map(e=>e.dealId));
 const contacted=deals.filter(d=>sentIds.has(d.id)),contactPotential=opportunityTotals(contacted).open;
 const follow=deals.filter(d=>d.follow&&(!from||d.follow>=from)&&(!to||d.follow<=to)&&!['gewonnen','verloren'].includes(d.stage));
 const failed=a.rows.filter(e=>e.status==='failed').length;
 const status={opened:'Geopend · onbevestigd',not_sent:'Niet verstuurd',confirmed:'Verstuurd · door jou bevestigd',sent:'Verstuurd',delivered:'Afgeleverd',read:'Gelezen',received:'Reactie ontvangen',failed:'Verzending mislukt'};
 const metric=(label,value,note)=>'<div>'+label+'<strong>'+value+'</strong><span class="pw-sub">'+note+'</span></div>';
 const companyButton=(d)=>'<button class="pw-name" data-company="'+esc(d.id)+'">'+esc(d.naam||d.company)+'</button>';
 activity.innerHTML='<div class="pw-activity-head"><div><strong>Volledige pipeline & contacthistoriek</strong><p>Periode: '+esc(periodLabel)+' · totalen over de volledige gekozen periode.</p></div><div class="pw-actions"><button id="pw-prev" aria-label="Vorige dag">←</button><input id="pw-day" type="date" aria-label="Datum contactactiviteit" value="'+esc(activityDay)+'"><button id="pw-nextday" aria-label="Volgende dag">→</button><button id="pw-today">Vandaag</button></div></div>'+
 '<div class="pw-tools"><button data-period="all" aria-pressed="'+(period==='all')+'">Alle datums</button><button data-period="day" aria-pressed="'+(period==='day')+'">Per dag</button><button data-period="month" aria-pressed="'+(period==='month')+'">Per maand</button><button data-period="range" aria-pressed="'+(period==='range')+'">Eigen periode</button><label>Maand <input id="pw-month" type="month" value="'+esc(periodMonth)+'"></label><label>Van <input id="pw-from" type="date" value="'+esc(rangeFrom)+'"></label><label>Tot en met <input id="pw-to" type="date" value="'+esc(rangeTo)+'"></label></div><p id="pw-period-error" role="alert"></p><div class="pw-metrics">'+metric('Verstuurde berichten',a.sent.length,'WhatsApp '+a.sent.filter(e=>e.channel==='whatsapp').length+' · E-mail '+a.sent.filter(e=>e.channel==='email').length)+metric('Bedrijven gecontacteerd',a.companies,'Elk bedrijf telt eenmaal in deze periode')+metric('Reacties ontvangen',a.replies,'Geregistreerde inkomende berichten')+metric('Geplande opvolging',follow.length,'Volgens de ingestelde opvolgdatum')+metric('Verzending bevestigen',a.pending,'Niet meegeteld als verstuurd')+metric('Verzending mislukt',failed,'Controleer de contacthistoriek')+metric('Potentieel bij periodecontacten',money(contactPotential),'Huidige dealwaarden van open prospects die je in deze periode aanschreef')+metric('Zonder dealbedrag',contacted.filter(d=>!dealAmount(d)).length,'Vul een bedrag in via het dossier')+'</div>'+
 '<h3>Gecontacteerde bedrijven · '+esc(periodLabel)+'</h3>'+
 (contacted.length?'<table class="pw-table"><thead><tr><th>Bedrijf</th><th>Contacten in periode</th><th>Huidige fase & bedrag</th><th>Volgende stap</th></tr></thead><tbody>'+contacted.map(d=>{const events=a.sent.filter(e=>e.dealId===d.id);return '<tr><td>'+companyButton(d)+'<span class="pw-sub">'+esc(d.tel||'')+'<br>'+esc(d.email||'')+'</span></td><td>'+events.length+' bericht(en)<span class="pw-sub">'+events.map(e=>esc(new Date(e.at).toLocaleString('nl-BE',{timeZone:'Europe/Brussels',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})+' · '+e.channel)).join('<br>')+'</span></td><td>'+esc(labels[contactState(d).key])+'<span class="pw-sub">'+(dealAmount(d)?money(dealAmount(d)):'Bedrag ontbreekt')+'</span></td><td>'+esc(d.volgendeActie||'Volgende stap nog invullen')+'<span class="pw-sub">'+(d.follow?'Opvolgen: '+esc(date(d.follow)):'Geen opvolgdatum')+'</span><button data-edit-company="'+esc(d.id)+'">Bedrag / opvolging aanpassen</button></td></tr>';}).join('')+'</tbody></table>':'<p>Geen bevestigde uitgaande berichten geregistreerd in deze periode.</p>')+
 '<details open><summary>Geplande opvolging in deze periode ('+follow.length+')</summary>'+(follow.length?follow.map(d=>'<div class="pw-summary">'+companyButton(d)+'<span>'+esc(date(d.follow))+' · '+esc(d.volgendeActie||'Contact opnemen')+' · '+money(dealAmount(d))+'</span><button data-edit-company="'+esc(d.id)+'">Opvolging aanpassen</button></div>').join(''):'<p>Geen opvolging gepland in deze periode.</p>')+'</details>'+
 '<details><summary>Contacthistoriek van deze periode ('+a.rows.length+')</summary>'+(a.rows.length?'<table class="pw-table"><thead><tr><th>Tijdstip</th><th>Bedrijf</th><th>Kanaal & status</th><th>Bericht en bron</th></tr></thead><tbody>'+a.rows.slice(0,historyLimit).map(e=>'<tr><td>'+esc(new Date(e.at).toLocaleString('nl-BE',{timeZone:'Europe/Brussels',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}))+'</td><td>'+companyButton({id:e.dealId,naam:e.company})+'</td><td>'+esc(e.channel)+'<span class="pw-sub">'+esc(status[e.status]||e.status)+'</span></td><td><strong>'+esc(e.subject||'')+'</strong><p style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(e.text||'Geen berichttekst beschikbaar')+'</p><span class="pw-sub">'+esc(e.source||'CRM-registratie')+'</span>'+(e.status==='opened'?'<button data-confirm-event="'+esc(e.id)+'">Verstuurd of niet?</button>':'')+'</td></tr>').join('')+'</tbody></table>':'<p>Geen activiteit geregistreerd.</p>')+(a.rows.length>historyLimit?'<button id="pw-more">Meer gebeurtenissen tonen ('+(a.rows.length-historyLimit)+' resterend)</button>':'')+'</details>'+
 '<details open><summary>Alle maanden met contactactiviteit</summary><table class="pw-table"><thead><tr><th>Maand</th><th>Verstuurd</th><th>Bedrijven</th><th>Reacties</th><th>Onbevestigd</th></tr></thead><tbody>'+[...new Set(periodActivity(deals).rows.map(e=>new Date(e.at).toLocaleDateString('sv-SE',{timeZone:'Europe/Brussels'}).slice(0,7)))].sort().reverse().map(month=>{const r=periodActivity(deals,...monthBounds(month));return '<tr><td><button data-month="'+month+'">'+month+'</button></td><td>'+r.sent.length+'</td><td>'+r.companies+'</td><td>'+r.replies+'</td><td>'+r.pending+'</td></tr>';}).join('')+'</tbody></table><p class="pw-sub">Klik een maand om alle bijbehorende bedrijven en berichten te bekijken.</p></details>'+
 '<details open><summary>Dagvergelijking · afgelopen '+historyDays+' dagen t/m '+esc(date(activityDay))+'</summary><div class="pw-actions"><button data-days="7">7 dagen</button><button data-days="30">30 dagen</button></div><table class="pw-table"><thead><tr><th>Dag</th><th>Verstuurd</th><th>Bedrijven</th><th>Reacties</th><th>Onbevestigd</th></tr></thead><tbody>'+Array.from({length:historyDays},(_,i)=>{const day=shiftDay(activityDay,-i),r=dailyActivity(deals,day);return '<tr><td><button data-day="'+day+'">'+esc(date(day))+'</button></td><td>'+r.sent.length+'</td><td>'+r.companies+'</td><td>'+r.replies+'</td><td>'+r.pending+'</td></tr>';}).join('')+'</tbody></table></details>'+
 '<details open><summary>Potentiële omzet · huidige volledige pipeline</summary><div class="pw-metrics">'+metric('Open dealwaarde',money(t.open),t.count+' open prospects · niet gegarandeerd')+metric('Offertes in behandeling',money(t.offers),'Onderdeel van de open dealwaarde')+metric('Gewonnen dealwaarde',money(t.won),'Alle gewonnen deals · geen betaalde omzet')+metric('Open deals zonder bedrag',t.missing,'Niet opgenomen in de bedragen')+'</div><label>Verkoopsimulatie: als je <input id="pw-scenario" type="number" min="0" max="100" step="1" value="'+scenario+'" style="width:80px;padding:8px"> % van de open dealwaarde wint</label><p><strong id="pw-scenario-result">'+money(t.open*scenario/100)+'</strong> mogelijke orderwaarde. Dit is een eigen scenario, geen voorspelling.</p><p class="pw-sub">Bedragen komen uit je dealvelden en kunnen eerder ingevulde standaardbedragen bevatten. Controleer ze per bedrijf. Historische dagrapporten tonen de huidige dealwaarde en fase, geen historische omzetsnapshot. Gewonnen opdrachten zijn niet hetzelfde als ontvangen betalingen.</p></details>'+
 '<p class="pw-sub">Alle tijden: België. Oude contacten zonder verzendregistratie en berichten buiten gekoppelde kanalen ontbreken in deze tellingen. Handmatig bevestigde berichten tellen op de bevestigingsdatum. Opvolgdatums tonen de huidige planning, niet of een taak historisch werd uitgevoerd.</p>';
 activity.querySelector('#pw-day').onchange=e=>{if(e.target.value){period='day';historyLimit=100;activityDay=e.target.value;showActivity();}};
 activity.querySelector('#pw-prev').onclick=()=>{period='day';historyLimit=100;activityDay=shiftDay(activityDay,-1);showActivity();};
 activity.querySelector('#pw-nextday').onclick=()=>{period='day';historyLimit=100;activityDay=shiftDay(activityDay,1);showActivity();};
 activity.querySelector('#pw-today').onclick=()=>{activityDay=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Brussels'});showActivity();};

 activity.querySelectorAll('[data-period]').forEach(b=>b.onclick=()=>{period=b.dataset.period;historyLimit=100;showActivity();});
 activity.querySelectorAll('[data-month]').forEach(b=>b.onclick=()=>{period='month';periodMonth=b.dataset.month;historyLimit=100;showActivity();});
 activity.querySelector('#pw-month').onchange=e=>{if(e.target.value){periodMonth=e.target.value;period='month';historyLimit=100;showActivity();}};
 const changeRange=()=>{const f=activity.querySelector('#pw-from').value,t=activity.querySelector('#pw-to').value;if(f&&t&&f>t){activity.querySelector('#pw-period-error').textContent='De einddatum moet op of na de begindatum liggen.';return;}rangeFrom=f;rangeTo=t;period='range';historyLimit=100;showActivity();};
 activity.querySelector('#pw-from').onchange=changeRange;activity.querySelector('#pw-to').onchange=changeRange;
 activity.querySelector('#pw-more')?.addEventListener('click',()=>{historyLimit+=100;showActivity();});

 activity.querySelector('#pw-scenario').oninput=e=>{scenario=Math.max(0,Math.min(100,Number(e.target.value)||0));activity.querySelector('#pw-scenario-result').textContent=money(t.open*scenario/100);};
 activity.querySelectorAll('[data-days]').forEach(b=>b.onclick=()=>{historyDays=Number(b.dataset.days);showActivity();});
 activity.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{period='day';historyLimit=100;activityDay=b.dataset.day;showActivity();});
 activity.querySelectorAll('[data-company]').forEach(b=>b.onclick=()=>vDeal(b.dataset.company));
 activity.querySelectorAll('[data-edit-company]').forEach(b=>b.onclick=()=>mDeal(b.dataset.editCompany));
 activity.querySelectorAll('[data-confirm-event]').forEach(b=>b.onclick=()=>window.MarleoContacts?.confirm(b.dataset.confirmEvent));
 }

 if(pipelineView==='reports')showActivity();
 const results=root.querySelector('#pw-results');
 function list(){
 const q=query.toLowerCase().trim();
 const rows=deals.filter(d=>{const s=states.get(d);return(!stageFilter||(d.stage||'nieuw')===stageFilter)&&(filter==='all'||(filter==='active'?!['won','lost'].includes(s.key):s.key===filter))&&(!dueOnly||(d.follow&&d.follow<=today))&&matchesPipeline(d,q);}).sort((a,b)=>{const aDue=a.follow&&a.follow<=today?0:1,bDue=b.follow&&b.follow<=today?0:1;return aDue-bDue||String(a.follow||'9999').localeCompare(String(b.follow||'9999'))||String(a.naam||'').localeCompare(String(b.naam||''));});
 root.querySelector('#pw-search-count').textContent=rows.length+' dossiers · '+money(opportunityTotals(rows).open)+' open potentieel';
 root.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===filter)));
 results.innerHTML='<div class="pw-summary"><span><strong>'+rows.length+' bedrijven</strong> · '+(stageFilter?(pipelineStages.find(st=>st[0]===stageFilter)?.[1]||stageFilter):(labels[filter]||(filter==='all'?'Volledige pipeline · alle datums':'Alle actieve prospects')))+'</span><span>Open potentieel in selectie: '+money(opportunityTotals(rows).open)+'</span></div><table class="pw-table"><thead><tr><th>Bedrijf & contactgegevens</th><th>Status & dealwaarde</th><th>Laatste contact</th><th>Volgende stap</th><th>Acties</th></tr></thead><tbody>'+ (rows.length?rows.map((d,i)=>{const s=states.get(d),last=s.last;return '<tr data-row="'+i+'"><td><button class="pw-name" data-action="detail">'+esc(d.naam||'Naam ontbreekt')+'</button><span class="pw-sub">'+esc([d.cat,d.plaats].filter(Boolean).join(' · '))+'</span><span class="pw-contact">'+esc(d.tel||'Geen telefoonnummer')+'</span><span class="pw-contact">'+esc(d.email||'Geen e-mailadres')+'</span></td><td><span class="pw-badge '+s.key+'">'+labels[s.key]+'</span><span class="pw-sub">'+(dealAmount(d)?money(dealAmount(d)):'Bedrag ontbreekt')+'</span><span class="pw-sub">'+esc(s.key==='pending'?'Controleer of je het bericht verstuurd hebt':d.stage==='demo'?'Demo gemaakt':d.stage==='offerte'?'Offerte verstuurd':s.manual?'Bestaande registratie in CRM':s.key==='todo'?'Nog geen contact geregistreerd':'')+'</span></td><td>'+esc(date(last?.at||d.laatstContact))+'<span class="pw-sub">'+esc(last?(last.direction==='in'?'Reactie · ':'Verstuurd · ')+last.channel:d.kanaal||'')+'</span></td><td><div class="pw-next">'+esc(s.key==='pending'?'Bevestig of het bericht is verstuurd.':d.volgendeActie||(s.key==='todo'?'Stuur een eerste voorstel.':s.key==='contacted'?'Volg het gesprek op en plan je volgende contact.':'Bekijk het dossier en bepaal je volgende stap.'))+'</div><span class="pw-sub '+(d.follow&&d.follow<=today?'pw-overdue':'')+'">'+esc(d.follow?'Opvolgen: '+date(d.follow):'Geen opvolgdatum ingesteld')+'</span></td><td><div class="pw-actions">'+(s.pending.length?'<button class="pw-primary" data-action="confirm">Verstuurd?</button>':'')+(d.tel?'<button data-action="whatsapp">WhatsApp</button>':'')+(d.email?'<button data-action="email">E-mail</button>':'')+'<button data-action="edit">Opvolging</button></div></td></tr>';}).join(''):'<tr><td class="pw-empty" colspan="5"><strong>Geen bedrijven in deze selectie</strong><p>Kies een andere status of pas je zoekopdracht aan.</p></td></tr>')+'</tbody></table>';
 results.querySelectorAll('[data-action]').forEach(b=>b.onclick=e=>{const d=rows[Number(b.closest('[data-row]').dataset.row)],a=b.dataset.action;if(a==='detail')vDeal(d.id);if(a==='edit')mDeal(d.id);if(a==='confirm')window.MarleoContacts?.confirm(states.get(d).pending[0].id);if(a==='whatsapp'||a==='email')quickContact(e,d.id,a==='whatsapp'?'WhatsApp':'E-mail');});
 }
 list();
 function search(value){query=value;filter='all';stageFilter='';dueOnly=false;root.querySelector('#pw-due').checked=false;root.querySelector('#pw-search').value=value;root.querySelector('#pw-global-search').value=value;list();}
 root.querySelector('#pw-search').oninput=e=>search(e.target.value);
 root.querySelector('#pw-global-search').oninput=e=>search(e.target.value);
 root.querySelector('#pw-show-results').onclick=()=>results.scrollIntoView({block:'start',behavior:'auto'});
 root.querySelector('#pw-global-search').onkeydown=e=>{if(e.key==='Enter')results.scrollIntoView({block:'start',behavior:'auto'});};
 root.querySelector('#pw-clear-search').onclick=()=>{search('');root.querySelector('#pw-global-search').focus();};
 root.querySelector('#pw-due').onchange=e=>{dueOnly=e.target.checked;list();};
 root.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;stageFilter='';render();});
 root.querySelector('#pw-expand-totals').onclick=()=>{expandedTotals=!expandedTotals;root.querySelector('#pw-overview').dataset.expanded=String(expandedTotals);const b=root.querySelector('#pw-expand-totals');b.setAttribute('aria-expanded',String(expandedTotals));b.textContent=expandedTotals?'Minder totalen':'Offertes & gewonnen opdrachten tonen';};
 root.querySelector('#pw-stage-select').onchange=e=>{stageFilter=e.target.value;filter='all';query='';dueOnly=false;render();};
 root.querySelectorAll('[data-pw-view]').forEach(b=>b.onclick=()=>{pipelineView=b.dataset.pwView;render();});
 root.querySelectorAll('[data-stage]').forEach(b=>b.onclick=()=>{stageFilter=stageFilter===b.dataset.stage?'':b.dataset.stage;filter='all';query='';dueOnly=false;render();});
 root.querySelectorAll('[data-command]').forEach(b=>b.onclick=()=>{switch(b.dataset.command){case'focus':focus=!focus;render();break;case'search':go('websiteleads');break;case'new':mDeal();break;case'sync':window.MarleoContacts?.sync();break;case'mailbox':window.MarleoContacts?.connectMailbox();break;}});
}
window.rPipeline=render;
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&focus&&!document.getElementById('mBackdrop')?.classList.contains('open')){focus=false;document.body.classList.remove('pw-focus');if(window.VIEW==='pipeline')render();}});
new MutationObserver(()=>{if(!document.getElementById('pipeline-workspace'))document.body.classList.remove('pw-focus');}).observe(document.getElementById('mainArea'),{childList:true});
if(window.VIEW==='pipeline')render();
