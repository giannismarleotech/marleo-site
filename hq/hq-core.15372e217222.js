
/* ============ CONFIG ============ */
var ADMIN_EMAIL="giannis@marleo.tech";
var LS_KEY="marleo_hq_v1";var LS_OLD="marleo_crm_v2";
var VAT_RATE=0.21;

function coCfg(){DATA.settings=DATA.settings||{};if(!DATA.settings.company)DATA.settings.company={name:'Marleo',legal:'Marleo',vat:'BE 1041.196.713',address:'',zip:'',city:'',email:'info@marleo.tech',phone:'',iban:'',bic:'',website:'marleo.tech',pay:'overschrijving',deflang:'nl',terms:'Betaling binnen 14 dagen.'};var co=DATA.settings.company;if(!co.pay)co.pay='overschrijving';if(!co.deflang)co.deflang='nl';return co}


/* ============ SEED ============ */
function seedData(){
  return {comms:[],monitor:[],newco:[],customers:[],deals:[],invoices:[],expenses:[],tasks:[],notes:[],clients:[],appointments:[],products:[],timelogs:[],emailtemplates:[],activity:[{t:Date.now(),txt:'Welkom in Marleo HQ, koppel Airtable via Instellingen om je pipeline te laden'}],settings:{airtable:{token:'',base:'appqZHTc5zbx3hNSh',table:'tblU5dzzAenFL6qbp'},company:{name:'Marleo',legal:'Marleo',vat:'BE 1041.196.713',address:'',zip:'',city:'',email:'info@marleo.tech',phone:'',iban:'',bic:'',website:'marleo.tech',pay:'overschrijving',deflang:'nl',terms:'Betaling binnen 14 dagen. Bij laattijdige betaling is van rechtswege en zonder ingebrekestelling een verwijlintrest verschuldigd.'}},seq:{invoice:2026001}};
}

/* ============ STORAGE ============ */
var storageOK=true,memStore=null;
function loadData(){
  try{
    var raw=localStorage.getItem(LS_KEY);
    if(!raw){var old=localStorage.getItem(LS_OLD);if(old){raw=old}}
    if(raw){var d=JSON.parse(raw);if(!d.expenses)d.expenses=[];if(!d.deals)d.deals=[];if(!d.activitiesLog)d.activitiesLog=[];migrate(d);return d}
  }catch(e){storageOK=false}
  return memStore||seedData();
}
function migrate(d){
  for(var key of ['comms','monitor','newco','customers','invoices','expenses','tasks','notes','clients','activity']){
    if(!Array.isArray(d[key]))d[key]=[];
  }
  d.customers.forEach(function(c){if(!c.type)c.type='klant';if(!c.tags)c.tags=[]});
  if(!d.deals)d.deals=[];
  if(!d.appointments)d.appointments=[];
  if(!d.products)d.products=[];
  if(!d.timelogs)d.timelogs=[];
  if(!d.emailtemplates)d.emailtemplates=[];
}
function saveData(){memStore=DATA;if(window.HQCache){HQCache.save(DATA);return}try{localStorage.setItem(LS_KEY,JSON.stringify(DATA))}catch(e){storageOK=false}}
var DATA=window.hqMobileDevice?seedData():loadData();

/* ===== CLOUD SYNC (Supabase): alle gegevens centraal, overal dezelfde data ===== */

var CLOUD={uid:null,hashes:{},lastPull:null,timer:null,pushTimer:null,busy:false};
function cloudCollections(){return Object.keys(DATA).filter(function(k){return k!=='lastSyncStats'})}
function cloudHash(v){return JSON.stringify(v)}
function cloudSetStatus(txt,warn){var el=document.getElementById('cloudStatus');if(el){el.textContent=txt;el.dataset.status=warn?'warning':'ready';el.style.color=warn?'#F87171':'#4ADE80'}}
async function cloudPull(initial){
  if(!sb||!CLOUD.uid||CLOUD.busy)return;CLOUD.busy=true;
  try{
    var q=sb.from('crm_state').select('collection,data,updated_at').eq('user_id',CLOUD.uid);
    if(CLOUD.lastPull&&!initial)q=q.gt('updated_at',CLOUD.lastPull);
    var r=await q;if(r.error)throw r.error;
    var rows=r.data||[],changed=false,newest=CLOUD.lastPull;
    if(initial&&!rows.length){
      /* eerste keer op dit account: lokale gegevens naar de cloud */
      var hasLocal=(DATA.customers||[]).length||(DATA.invoices||[]).length||(DATA.deals||[]).length;
      if(hasLocal){await cloudPushAll();toast('☁️ Lokale gegevens naar de cloud gezet')}
    }
    var pushBack=false;
    rows.forEach(function(row){
      var h=cloudHash(row.data);
      if(CLOUD.hashes[row.collection]!==h){
        var incoming=row.data;
        /* eerste keer op dit toestel: lokale records die de cloud nog niet kent, meenemen */
        if(initial&&Array.isArray(incoming)&&Array.isArray(DATA[row.collection])&&DATA[row.collection].length){
          var known={};incoming.forEach(function(x){if(x&&x.id)known[x.id]=1;if(x&&x.ref)known['r:'+x.ref]=1;if(x&&x.name)known['n:'+String(x.name).toLowerCase()]=1});
          var extra=DATA[row.collection].filter(function(x){return x&&!(known[x.id]||(x.ref&&known['r:'+x.ref])||(x.name&&known['n:'+String(x.name).toLowerCase()]))});
          if(extra.length){incoming=incoming.concat(extra);pushBack=true}
        }
        DATA[row.collection]=incoming;CLOUD.hashes[row.collection]=pushBack?null:h;changed=true}
      if(!newest||row.updated_at>newest)newest=row.updated_at;
    });
    if(newest)CLOUD.lastPull=newest;
    if(pushBack){cloudPushChanged()}
    if(changed){migrate(DATA);_saveDataLocal();
      if(!initial&&window.hqDataUpdated)hqDataUpdated()}
    cloudSetStatus('☁️ Gesynchroniseerd '+new Date().toLocaleTimeString('nl-BE',{hour:'2-digit',minute:'2-digit'}));
  }catch(e){cloudSetStatus('Sync-fout: '+(e.message||e),true)}
  CLOUD.busy=false;
}
async function cloudPushAll(){cloudCollections().forEach(function(k){CLOUD.hashes[k]=null});await cloudPushChanged()}
async function cloudPushChanged(){
  if(!sb||!CLOUD.uid)return;
  var rows=[];cloudCollections().forEach(function(k){var h=cloudHash(DATA[k]);if(CLOUD.hashes[k]!==h){rows.push({user_id:CLOUD.uid,collection:k,data:DATA[k],updated_at:new Date().toISOString()});CLOUD.hashes[k]=h}});
  if(!rows.length)return;
  try{var r=await sb.from('crm_state').upsert(rows,{onConflict:'user_id,collection'});if(r.error)throw r.error;
    CLOUD.lastPull=rows[0].updated_at;cloudSetStatus('☁️ Opgeslagen '+new Date().toLocaleTimeString('nl-BE',{hour:'2-digit',minute:'2-digit'}));
  }catch(e){rows.forEach(function(x){CLOUD.hashes[x.collection]=null});cloudSetStatus('Opslaan mislukt: '+(e.message||e),true)}
}
function cloudSchedulePush(){if(!CLOUD.uid)return;clearTimeout(CLOUD.pushTimer);CLOUD.pushTimer=setTimeout(cloudPushChanged,800)}
function cloudStart(){
  var refresh;
  function resume(){
    if(document.hidden||!navigator.onLine||!CLOUD.uid||refresh)return;
    refresh=cloudPull(false).then(webLeadsPull).then(autoTasks).finally(function(){refresh=null});
  }
  clearInterval(CLOUD.timer);CLOUD.timer=setInterval(resume,20000);
  document.addEventListener('visibilitychange',resume);
  window.addEventListener('online',resume);
  window.addEventListener('beforeunload',function(){cloudPushChanged()});
}
/* saveData uitbreiden: lokaal + cloud */
var _saveDataLocal=saveData;
saveData=function(){_saveDataLocal();cloudSchedulePush();clearTimeout(window.__atT);window.__atT=setTimeout(autoTasks,1200)};

/* ===== Login via Supabase Auth (admin) ===== */
async function cloudLogin(mail,pass){
  if(!sb)return {error:'Verbinding met de cloud mislukt. Herlaad de pagina.'};
  var r=await sb.auth.signInWithPassword({email:mail,password:pass});
  if(!r.error)return {user:r.data.user};
  if(/invalid login/i.test(r.error.message))return {error:'Ongeldig e-mailadres of wachtwoord.'};
  if(/email not confirmed/i.test(r.error.message))return {error:'Bevestig eerst de e-mail die naar '+mail+' is gestuurd.'};
  return {error:r.error.message};
}
// Supabase can sign this browser out or switch users in another tab.
// Close the active view before an old request can update the new account.
var hqAccount=null,hqLeaving=false;
function hqLock(){
  if(hqLeaving)return;
  hqLeaving=true;
  document.documentElement.classList.add('hq-start');
  window.hqMobileLock?.stop();
  document.getElementById('appView').classList.remove('active');
  clearInterval(CLOUD.timer);clearTimeout(CLOUD.pushTimer);
  CLOUD.uid=null;SESSION=null;
}
if(window.sb?.auth)sb.auth.onAuthStateChange(function(event,session){
  if(hqLeaving||!hqAccount||event==='INITIAL_SESSION')return;
  if(event==='SIGNED_OUT'||(session?.user?.id&&session.user.id!==hqAccount)){
    hqLock();setTimeout(function(){location.reload()},0);
  }
});
async function cloudEnter(user,prepared,session){
  if(hqLeaving)return;
  hqAccount=user.id;
  if(window.hqMobileDevice && user.id==='77f6201e-8836-46b8-9c7a-0c118c4db61e'){
    if(!window.hqMobileLock){hqRetry(true);return}
    const granted=await window.hqMobileLock.request(user.id);
    if(!granted||hqLeaving||hqAccount!==user.id)return;
    const updated=await sb.auth.getSession();
    if(updated.data?.session?.user?.id!==user.id||hqLeaving){hqLock();location.reload();return}
    if(session)session=updated.data.session;
    if(navigator.onLine!==false){
      const read=sb.from('crm_state').select('collection,data,updated_at').eq('user_id',user.id);
      prepared={uid:user.id,read:Promise.resolve(read).catch(()=>null)};
    }
  }
  const stored=window.HQCache?.prepare(user.id);

  if(!await window.hqSyncReady){
    window.hqMobileLock?.stop();
    var error=document.getElementById('loginErr');
    error.textContent='Synchronisatie kon niet laden. Herlaad de pagina om veilig te openen.';
    error.classList.add('show');
    var button=document.querySelector('#loginForm button[type=submit]');
    if(button){button.disabled=false;button.textContent='Inloggen'}
    return;
  }
  const cached=await stored;
  if(hqLeaving||hqAccount!==user.id)return;
  const hasBackup=Array.isArray(cached?.customers);
  if(hasBackup){DATA=cached;migrate(DATA);storageOK=true}
  else DATA=seedData();
  CLOUD.uid=user.id;
  const marker=hasBackup&&window.HQCache?.marker?.(user.id);
  window.hqPrimeSnapshot?.(user.id,marker,hasBackup);
  const preferred=new URLSearchParams(location.search).get('view');
  const age=Date.now()-marker?.confirmedAt;
  // Boot an owner dashboard only from a confirmed, fresh, same-user snapshot.
  // Never unlock a portal, deep link or explicit login using the shortcut.
  const warm=!!(session?.user?.id===user.id && session.expires_at*1000>Date.now()+30000
    && user.id==='77f6201e-8836-46b8-9c7a-0c118c4db61e' && prepared?.uid===user.id
    && (!preferred||['dashboard','home','studio'].includes(preferred))
    && marker?.uid===user.id && age>=0 && age<900000 && !Object.keys(marker.changes||{}).length
    && Array.isArray(cached?.invoices) && Array.isArray(cached?.tasks));
  if(warm)cloudSetStatus('Lokale kopie · actuele gegevens ophalen…');
  const pull=cloudPull(true,prepared,hasBackup,warm);
  const opened=await Promise.all([warm?true:pull,window.hqModulesReady]);
  if(hqLeaving||hqAccount!==user.id)return;
  if(opened[0]===false){
    window.hqMobileLock?.stop();
    CLOUD.uid=null;
    var error=document.getElementById('loginErr');
    error.textContent='Geen verbinding met de cloud en geen lokale kopie. Controleer je verbinding en herlaad de pagina.';
    error.classList.add('show');
    var button=document.querySelector('#loginForm button[type=submit]');
    if(button){button.disabled=false;button.textContent='Inloggen'}
    return;
  }
  SESSION={role:'admin',name:'Giannis',email:user.email};
  cloudStart();enterApp(warm?pull:null);
}
async function cloudChangePassword(np){if(!sb)return;var r=await sb.auth.updateUser({password:np});if(r.error)toast(r.error.message,true);else toast('✅ Wachtwoord gewijzigd')}

function nid(p){DATA.nseq=(typeof DATA.nseq==='number'?DATA.nseq:1)+1;return (p||'id')+Date.now().toString(36)+DATA.nseq}
function logAct(t){DATA.activity.unshift({t:Date.now(),txt:t});DATA.activity=DATA.activity.slice(0,80);saveData()}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
var euroNumber=new Intl.NumberFormat('nl-BE',{minimumFractionDigits:2,maximumFractionDigits:2});
function eur(n){return '\u20AC '+euroNumber.format(Number(n||0))}
function fmtD(s){if(!s)return ', ';var p=String(s).split('-');return p.length===3?p[2]+'/'+p[1]+'/'+p[0]:s}
var hqBrusselsDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Brussels'});
function today(){return hqBrusselsDay.format(new Date())}
var toastT;function toast(m,w){var t=document.getElementById('toast');t.textContent=m;t.classList.toggle('warn',!!w);t.classList.add('show');clearTimeout(toastT);toastT=setTimeout(function(){t.classList.remove('show')},3000)}

/* ============ INVOICE MATH ============ */
function invSub(iv){return iv.lines.reduce(function(s,l){return s+Math.round(l.q*l.p*100)/100},0)}
function invVat(iv){var n=Math.round(invSub(iv)*100);return Math.sign(n)*Math.round(Math.abs(n)*Math.round(VAT_RATE*100)/100)/100}
function invTot(iv){return Math.round((invSub(iv)+invVat(iv))*100)/100}
function invStatus(iv){
  if(iv.status==='betaald')return 'betaald';
  if(iv.status==='concept')return 'concept';
  if(iv.due&&iv.due<today())return 'vervallen';
  return 'openstaand';
}
function custName(id){var c=DATA.customers.find(function(x){return x.id===id});return c?c.name:', '}
function customer(id){return DATA.customers.find(function(x){return x.id===id})}
function nextRef(type){
  type=type||'factuur';var yr=new Date().getFullYear();
  if(type==='offerte'){var on=DATA.invoices.filter(function(i){return i.type==='offerte'}).map(function(i){var m=/(\d+)\s*$/.exec(i.ref||'');return m?parseInt(m[1],10):0});return 'OFF-'+yr+'-'+String((on.length?Math.max.apply(null,on):0)+1).padStart(3,'0')}
  var nums=DATA.invoices.filter(function(i){return i.type!=='offerte'}).map(function(i){var m=/^(\d{4})-(\d+)$/.exec(String(i.ref||'').trim());return m&&m[1]==String(yr)?parseInt(m[2],10):0});
  var mx=nums.length?Math.max.apply(null,nums):0;
  return yr+'-'+String(mx+1).padStart(3,'0');
}

/* ============ AUTH ============ */
var SESSION=null;
async function sha256(str){var b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(str));return Array.from(new Uint8Array(b)).map(function(x){return x.toString(16).padStart(2,'0')}).join('')}
document.getElementById('loginForm').addEventListener('submit',async function(e){
  e.preventDefault();
  var mail=document.getElementById('lmail').value.trim().toLowerCase(),pass=document.getElementById('lpass').value;
  var err=document.getElementById('loginErr');err.classList.remove('show');
  var h;try{h=await sha256(pass)}catch(x){err.textContent="Inloggen vereist een https-verbinding.";err.classList.add('show');return}
  if(mail===ADMIN_EMAIL){var btn=this.querySelector('button[type=submit]');if(btn){btn.disabled=true;btn.textContent='Inloggen\u2026'}
    var res=await cloudLogin(mail,pass);
    if(res.user){document.getElementById('lpass').value='';try{await cloudEnter(res.user)}finally{if(!hqLeaving)hqReveal()}return}
    if(btn){btn.disabled=false;btn.textContent='Inloggen'}
    err.textContent=res.error||'Inloggen mislukt';err.classList.add('show');return}
  var cl=DATA.clients.find(function(c){return c.email.toLowerCase()===mail&&c.hash===h});
  if(cl){SESSION={role:'client',name:cl.name,email:cl.email,customerId:cl.customerId};enterApp();return}
  err.textContent="Ongeldig e-mailadres of wachtwoord.";err.classList.add('show');
});
// ===== Onthoud mij (30 dagen) =====
var REMEMBER_KEY='marleo_remember';
/* ===== DAGSTART: overzicht bij openen van de app ===== */
var DAGSTART_KEY='marleo_dagstart_seen';
function daysBetween(iso){ if(!iso)return null; var d=new Date(iso+'T00:00:00'); var n=new Date(today()+'T00:00:00'); return Math.round((n-d)/86400000); }
function dagstartData(){
  var report=hqLedger('month'),t=report.today;
  var overdue=report.all.overdueRows.map(function(r){return r.iv}),overdueSum=report.all.overdue;
  var openInv=report.all.openRows.filter(function(r){return r.status==='openstaand'}).map(function(r){return r.iv});
  var openSum=report.all.open-overdueSum;
  // Taken vandaag of te laat (niet afgevinkt)
  var tasksDue=DATA.tasks.filter(function(x){return !x.done && x.due && x.due<=t});
  var tasksToday=DATA.tasks.filter(function(x){return !x.done && x.due===t});
  // Afspraken vandaag
  var apptToday=(DATA.appointments||[]).filter(function(a){return a.date===t});
  // Deals met follow-up die vervallen is
  var followDue=DATA.deals.filter(function(d){return d.follow&&d.follow<=t&&d.stage!=='gewonnen'&&d.stage!=='verloren'});
  // Website-aanvragen die nog niet opgevolgd zijn
  var webLeads=DATA.deals.filter(function(d){return (d.kanaal==='Website'||(d.cat||'').toLowerCase().indexOf('website')>=0)&&d.stage!=='gewonnen'&&d.stage!=='verloren'});
  // Offertes die openstaan (quotes / concept-facturen van type offerte)
  var quotes=DATA.invoices.filter(function(iv){return (iv.type==='offerte'||iv.type==='quote')&&iv.status!=='betaald'&&iv.status!=='geweigerd'});
  var revMonth=report.revenue;
  // Klanten die lang niet gecontacteerd zijn (>45 dagen sinds laatste contact/aanmaak)
  var stale=[];
  DATA.customers.forEach(function(c){
    if(c.status==='inactief')return;
    // gebruik lastContact als het bestaat, anders created (beide zijn timestamps)
    var ref=c.lastContact||c.created||null;
    if(!ref)return;
    var days=Math.round((Date.now()-ref)/86400000);
    if(days>=45)stale.push({c:c,days:days});
  });
  stale.sort(function(a,b){return b.days-a.days});
  return {overdue:overdue,overdueSum:overdueSum,openInv:openInv,openSum:openSum,tasksDue:tasksDue,tasksToday:tasksToday,apptToday:apptToday,followDue:followDue,webLeads:webLeads,quotes:quotes,revMonth:revMonth,stale:stale};
}
function dagstartHTML(d){
  var groet=(function(){var h=new Date().getHours();return h<12?'Goeiemorgen':h<18?'Goeiemiddag':'Goeieavond';})();
  var rows=[];
  function urgent(icon,txt,count,color,onclick){
    return '<div class="ds-row" '+(onclick?'onclick="'+onclick+'" style="cursor:pointer"':'')+'>'+
      '<div class="ds-ic" style="background:'+color+'22;color:'+color+'">'+icon+'</div>'+
      '<div class="ds-tx">'+txt+'</div>'+
      (count!==null?'<div class="ds-ct" style="color:'+color+'">'+count+'</div>':'')+
      '</div>';
  }
  // Aandachtspunten (rood/oranje)
  var att=[];
  if(d.overdue.length) att.push(urgent('\u26A0\uFE0F','<b>'+d.overdue.length+' facturen te laat</b><span>'+eur(d.overdueSum)+' openstaand \u00b7 open de factuur voor een herinnering</span>',d.overdue.length,'#EF4056',"closeDagstart();go('invoices')"));
  if(d.followDue.length) att.push(urgent('\uD83D\uDCDE','<b>'+d.followDue.length+' klanten opvolgen</b><span>opvolgdatum verstreken</span>',d.followDue.length,'#F97C1F',"closeDagstart();go('pipeline')"));
  if(d.tasksDue.length) att.push(urgent('\u2705','<b>'+d.tasksDue.length+' taken te doen</b><span>'+d.tasksToday.length+' vandaag'+(d.tasksDue.length-d.tasksToday.length>0?', '+(d.tasksDue.length-d.tasksToday.length)+' te laat':'')+'</span>',d.tasksDue.length,'#E91E7B',"closeDagstart();TASKTAB='today';go('tasks')"));
  if(d.webLeads.length) att.push(urgent('\uD83C\uDF10','<b>'+d.webLeads.length+' website-aanvragen</b><span>nog op te volgen</span>',d.webLeads.length,'#F97C1F',"closeDagstart();go('pipeline')"));
  if(d.quotes.length) att.push(urgent('\uD83D\uDCC4','<b>'+d.quotes.length+' offertes open</b><span>wachten op antwoord</span>',d.quotes.length,'#F97C1F',"closeDagstart();go('invoices')"));
  if(d.stale.length) att.push(urgent('\uD83D\uDD54','<b>'+d.stale.length+' klanten lang niet gehoord</b><span>langer dan 30 dagen</span>',d.stale.length,'#6B7280',"closeDagstart();go('customers')"));

  // Vandaag
  var vandaag=[];
  if(d.apptToday.length){
    vandaag.push('<div class="ds-sub">Afspraken vandaag</div>');
    d.apptToday.sort(function(a,b){return (a.time||'').localeCompare(b.time||'')}).forEach(function(a){
      vandaag.push('<div class="ds-appt" onclick="closeDagstart();go(\'agenda\')"><span class="ds-time">'+(a.time||'--:--')+'</span> <b>'+esc(a.title||'Afspraak')+'</b>'+(a.customerId?' <span class="ds-cust">'+esc(custName(a.customerId))+'</span>':'')+'</div>');
    });
  }

  var attHTML = att.length ? att.join('') : '<div class="ds-allgood">\uD83C\uDF89 Alles onder controle, niks dringends!</div>';
  var vandaagHTML = vandaag.length ? '<div class="ds-today">'+vandaag.join('')+'</div>' : '';

  return '<div class="dagstart">'+
    '<div class="ds-head"><div><div class="ds-greet">'+groet+', Giannis</div><div class="ds-date">'+new Date().toLocaleDateString('nl-BE',{weekday:'long',day:'numeric',month:'long'})+'</div></div></div>'+
    '<div class="ds-money">'+
      '<div class="ds-m"><div class="ds-ml">Omzet deze maand excl. btw</div><div class="ds-mv gtext">'+eur(d.revMonth)+'</div></div>'+
      '<div class="ds-m"><div class="ds-ml">Openstaand incl. btw</div><div class="ds-mv">'+eur(d.openSum+d.overdueSum)+'</div></div>'+
    '</div>'+
    '<div class="ds-section-title">Aandacht nodig</div>'+
    attHTML+
    vandaagHTML+
  '</div>';
}
function showDagstart(force){
  try{
    if(SESSION.role!=='admin')return;
    // maar 1x per dag automatisch tonen (tenzij force)
    var t=today();
    if(!force){
      var seen=localStorage.getItem(DAGSTART_KEY);
      if(seen===t)return;
    }
    localStorage.setItem(DAGSTART_KEY,t);
    var d=dagstartData();
    openM('', dagstartHTML(d), '<button class="btn primary" onclick="closeDagstart()">Aan de slag \u2192</button>', true);
  }catch(e){}
}
function closeDagstart(){closeM();}

function enterApp(opening){
  document.getElementById('loginView').style.display='none';
  document.getElementById('appView').classList.add('active');
  document.getElementById('uName').textContent=SESSION.name;
  document.getElementById('uRole').textContent=SESSION.role==='admin'?'Beheerder':'Klant';
  document.getElementById('uAvatar').textContent=SESSION.name.charAt(0).toUpperCase();
  buildMenu();
  var target='dashboard';
  if(SESSION.role==='admin'&&window.MarleoStudio&&CLOUD.uid==='77f6201e-8836-46b8-9c7a-0c118c4db61e'){
    var preferred=new URLSearchParams(location.search).get('view');
    target=window.MarleoNavigation?.initial?.()||(['invoices','workbench','reports','goals','settings','expenses','vat','bank','webhub','quotes','pipeline','studio','communication','agentcenter','contactreports','n8nimports','agents','customers','tasks','agenda','websites','monitor','websiteleads','leadfinder'].includes(preferred)?preferred:'studio');
  }
  go(SESSION.role==='admin'?target:'cportal');hqReveal();
  function connected(){
    if(hqLeaving)return;
    setTimeout(function(){if(atCfg().token){atPull(true)}},600);
    if(SESSION?.role==='admin'){setTimeout(function(){if(navigator.onLine&&!document.hidden)webLeadsPull().then(autoTasks)},1500);startAutoSync();setTimeout(updateSyncBadge,900);startTaskPopups();initNotifs();if(!window.MarleoStudio)setTimeout(function(){showDagstart(false);},700);}
  }
  if(opening)opening.then(connected);else connected();
  if(!storageOK)toast("Opslag geblokkeerd, open via https zodat wijzigingen bewaard blijven",true);
}
async function logout(){
  if(hqLeaving)return;
  hqLock();
  try{localStorage.removeItem(REMEMBER_KEY)}catch(e){}
  try{
    if(window.sb){
      const result=await sb.auth.signOut();
      if(result?.error)throw result.error;
    }
    location.reload();
  }catch(_){
    hqRetry(true);
    const status=document.getElementById('hq-opening');
    status.childNodes[1].textContent='Afmelden niet bevestigd. Controleer je verbinding.';
    const retry=status.querySelector('button');
    retry.textContent='Opnieuw afmelden';
    retry.onclick=function(){hqLeaving=false;logout()};
  }
}


/* ===== live-sync UI ===== */
var AUTO_SYNC_MS=180000; // 3 min
var _syncTimer=null;
function fmtSince(t){if(!t)return 'nog niet';var s=Math.round((Date.now()-t)/1000);if(s<60)return s+'s geleden';var m=Math.round(s/60);if(m<60)return m+' min geleden';return new Date(t).toLocaleTimeString('nl-BE',{hour:'2-digit',minute:'2-digit'})}
function updateSyncBadge(){
  ['syncBadge','syncBadge2'].forEach(function(id){var e=document.getElementById(id);if(e)fillBadge(e)});
}
function fillBadge(el){
  if(CLOUD&&CLOUD.uid){el.className='syncbadge';el.innerHTML='<span class="sdot"></span>\u2601\ufe0f Cloud-sync actief'+(atCfg().token?' \u00b7 Airtable':'');return}
  el.innerHTML='<span class="sdot off"></span>offline';el.className='syncbadge off';
}
function _oldUpdateSyncBadge(){
  var el=document.getElementById('syncBadge');if(!el)return;
  if(!atCfg().token){el.innerHTML='<span class="sdot off"></span>Airtable niet gekoppeld';el.className='syncbadge off';return}
  el.className='syncbadge';
  el.innerHTML='<span class="sdot"></span>Gesynct '+fmtSince(DATA.lastSync)+' <span class="srefresh">\u21bb</span>';
}
function manualSync(){if(!atCfg().token){go('settings');toast('Koppel eerst Airtable in Instellingen',true);return}atPull(false)}
function startAutoSync(){
  if(_syncTimer)clearInterval(_syncTimer);
  _syncTimer=setInterval(function(){if(atCfg().token&&document.visibilityState==='visible'){atPull(true)}},AUTO_SYNC_MS);
  setInterval(updateSyncBadge,20000); // tijdlabel bijwerken
}

/* ============ NAV ============ */
var VIEW='dashboard';
var IC={
 pipe:'<rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="10" rx="1"/><rect x="17" y="4" width="4" height="13" rx="1"/>',
 chat:'<path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z"/>',
 dash:'<path d="M3 12l9-9 9 9M5 10v10h5v-6h4v6h5V10"/>',
 inv:'<path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6zM14 2v6h6M16 13H8M16 17H8"/>',
 cust:'<path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8zM23 21v-2a4 4 0 00-3-3.87"/>',
 exp:'<path d="M3 6h18M3 12h18M3 18h12"/>',
 vat:'<path d="M9 7h6M9 12h6M9 17h3M5 3h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2z"/>',
 rep:'<path d="M18 20V10M12 20V4M6 20v-6"/>',
 task:'<path d="M9 11l3 3L22 4M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/>',
 note:'<path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4L16.5 3.5z"/>',
 doc:'<path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6zM14 2v6h6M9 13h6M9 17h4"/>',
 cal:'<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
 cat:'<path d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"/>',
 mail:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 7l-10 5L2 7"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 kanban:'<rect x="3" y="3" width="6" height="18" rx="1"/><rect x="10" y="3" width="6" height="12" rx="1"/><rect x="17" y="3" width="4" height="8" rx="1"/>',
 set:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z"/>'
};
var MENU_ADMIN=[
  ['SEC','Overzicht'],
  ['dagstart','Dagstart',IC.dash],
  ['dashboard','Dashboard',IC.dash],
  ['reports','Rapporten',IC.rep],
  ['SEC','CRM'],
  ['pipeline','Pipeline',IC.pipe],
  ['aanvragen','Aanvragen',IC.pipe],
  ['leads','Leadfinder',IC.pipe],
  ['outreach','Outreach',IC.chat],
  ['mailreeks','Mailreeks',IC.chat],
  ['SEC','Planning'],
  ['agenda','Agenda',IC.cal],
  ['board','Takenbord',IC.kanban],
  ['timetrack','Tijdregistratie',IC.clock],
  ['SEC','Boekhouding'],
  ['invoices','Facturen',IC.inv],
  ['quotes','Offertes',IC.doc],
  ['catalog','Catalogus',IC.cat],
  ['expenses','Uitgaven',IC.exp],
  ['personal','Persoonlijke post',IC.doc],
  ['vat','BTW-overzicht',IC.vat],
  ['SEC','Beheer'],
  ['customers','Klanten',IC.cust],
  ['tasks','Taken',IC.task],
  ['notes','Notities',IC.note],
  ['documents','Documenten',IC.doc],
  ['emails','E-mailsjablonen',IC.mail],
  ['settings','Instellingen',IC.set]
];
var MENU_CLIENT=[['cportal','Mijn overzicht',IC.dash],['cinvoices','Mijn facturen',IC.inv],['ctickets','Mijn tickets',IC.task]];
function buildMenu(){
  var items=SESSION.role==='admin'?MENU_ADMIN:MENU_CLIENT,el=document.getElementById('navmenu'),h='';
  items.forEach(function(m){
    if(m[0]==='SEC'){h+='<div class="navsec">'+m[1]+'</div>';return}
    h+='<button data-v="'+m[0]+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+m[2]+'</svg>'+m[1]+'</button>';
  });
  el.innerHTML=h;
  el.querySelectorAll('button').forEach(function(b){b.addEventListener('click',function(){go(b.dataset.v);document.getElementById('sidebar').classList.remove('open')})});
}
function go(v){
  if(v==='dashboard'&&SESSION?.role==='admin'&&CLOUD.uid==='77f6201e-8836-46b8-9c7a-0c118c4db61e'&&!window.MarleoStudio&&!window.MarleoWorkspaceFailed){VIEW=v;document.body.classList.add('hq-studio','hq-attio');main().innerHTML='<section style="padding:32px" role="status"><h1>Welkom bij Marleo</h1><p>Je werkplek wordt geopend…</p></section>';return;}
  if(v==='dagstart'){ showDagstart(true); return; }
  VIEW=v;
  document.querySelectorAll('#navmenu button').forEach(function(b){b.classList.toggle('active',b.dataset.v===v)});
  var R={personal:window.rPersonal,dashboard:rDash,pipeline:rPipeline,leads:rLeads,aanvragen:rAanvragen,outreach:rOutreach,invoices:rInvoices,expenses:rExpenses,vat:rVat,reports:rReports,customers:rCustomers,custpage:rCustPage,tasks:rTasks,notes:rNotes,documents:rDocuments,agenda:rAgenda,board:rBoard,timetrack:rTimetrack,quotes:rQuotes,catalog:rCatalog,emails:rEmails,settings:rSettings,cportal:rCPortal,cinvoices:rCInvoices,ctickets:rCTickets};
  (R[v]||rDash)();window.scrollTo(0,0);
  if(typeof updateSyncBadge==='function')setTimeout(updateSyncBadge,50);
}
function main(){return document.getElementById('mainArea')}
document.getElementById('menuToggle').addEventListener('click',function(){document.getElementById('sidebar').classList.toggle('open')});

/* ============ MODAL ============ */
function openM(title,body,foot,wide){
  document.getElementById('mBox').classList.toggle('quote-mode',/^(?:🔗 )?(?:Offerte|Nieuwe offerte)\b/i.test(title));
  document.getElementById('mTitle').textContent=title;
  document.getElementById('mBody').innerHTML=body;
  document.getElementById('mFoot').innerHTML=foot||'';
  document.getElementById('mBox').classList.toggle('wide',!!wide);
  document.getElementById('mBackdrop').classList.add('open');
}
function closeM(){document.getElementById('mBackdrop').classList.remove('open')}
document.getElementById('mBackdrop').addEventListener('click',function(e){if(e.target===this)closeM()});
document.addEventListener('keydown',function(e){if(e.key==='Escape')closeM()});

/* ============ DASHBOARD ============ */
function totals(){return hqLedger.totals()}
function rDash(){
  var t=totals();
  var recent=DATA.invoices.slice().sort(function(a,b){return (b.date||'').localeCompare(a.date||'')}).slice(0,8);
  main().innerHTML=
  '<div class="topbar"><div><h2>Dashboard</h2><div class="sub">Welkom terug, '+esc(SESSION.name)+' \uD83D\uDC4B</div></div>'+
  '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><span id="syncBadge" class="syncbadge" onclick="manualSync()"></span><button class="btn" onclick="mInvoice()">+ Nieuwe factuur</button></div></div>'+
  '<div class="stats">'+
   '<div class="stat"><div class="label">Totaal gefactureerd</div><div class="val gtext">'+eur(t.inv)+'</div><div class="hint">'+DATA.invoices.length+' facturen</div></div>'+
   '<div class="stat g"><div class="label">Ontvangen</div><div class="val" style="color:var(--green)">'+eur(t.paid)+'</div><div class="hint">'+(t.inv?Math.round(t.paid/t.inv*100):0)+'% van totaal<div class="bar"><i style="width:'+(t.inv?Math.round(t.paid/t.inv*100):0)+'%"></i></div></div></div>'+
   '<div class="stat a"><div class="label">Openstaand</div><div class="val" style="color:var(--amber)">'+eur(t.open)+'</div><div class="hint">'+t.cntOpen+' facturen</div></div>'+
   '<div class="stat r"><div class="label">Vervallen</div><div class="val" style="color:var(--red)">'+eur(t.overdue)+'</div><div class="hint">'+t.cntOverdue+' te laat</div></div>'+
  '</div>'+
  (function(){
    var st=DATA.lastSyncStats||{added:0,updated:0};
    var todayISO=new Date().toISOString().slice(0,10);
    var newToday=DATA.deals.filter(function(d){return d.created&&new Date(d.created).toISOString().slice(0,10)===todayISO}).length;
    if(!atCfg().token) return '';
    return '<div class="panelbox"><h3>\u26a1 Automatisch verwerkt <span id="syncBadge2" class="syncbadge" onclick="manualSync()" style="float:right"></span></h3>'+
    '<div style="display:flex;gap:22px;flex-wrap:wrap">'+
    '<div><div class="val gtext" style="font-size:1.5rem;font-family:var(--disp)">'+newToday+'</div><div class="hint">nieuwe leads vandaag</div></div>'+
    '<div><div class="val" style="font-size:1.5rem;font-family:var(--disp);color:var(--green)">'+(st.added||0)+'</div><div class="hint">bij laatste sync</div></div>'+
    '<div><div class="val" style="font-size:1.5rem;font-family:var(--disp)">'+DATA.deals.length+'</div><div class="hint">leads totaal in pipeline</div></div>'+
    '</div><div class="hint" style="margin-top:10px">Laatste sync met Airtable: '+fmtSince(DATA.lastSync)+'. n8n & Apify voeden Airtable automatisch, open of ververs om nieuwe leads te zien.</div></div>';
  })()+
  (function(){
    // Website-aanvragen: leads met Kanaal 'Website' die nog niet gecontacteerd zijn
    var web=DATA.deals.filter(function(d){return (d.kanaal==='Website'||(d.cat||'').toLowerCase().indexOf('website-aanvraag')>=0)&&d.stage!=='gewonnen'&&d.stage!=='verloren'});
    var nieuw=web.filter(function(d){return d.stage==='nieuw'||!d.laatstContact});
    if(!web.length) return '';
    return '<div class="panelbox" style="border-color:rgba(249,124,31,.4)"><h3>\ud83d\udce9 Nieuwe aanvragen via de site <span style="display:flex;gap:6px">'+(nieuw.length?'<span class="pill hoog">'+nieuw.length+' nieuw</span>':'')+'<button class="btn sm subtle" onclick="dedupeDeals()" title="Dubbele leads samenvoegen">Dubbels opruimen</button></span></h3>'+
    '<div style="overflow-x:auto;margin-top:8px"><table><tbody>'+
    web.slice(0,6).map(function(d){
      return '<tr style="cursor:pointer" onclick="vDeal(\''+d.id+'\')">'+
      '<td><b>'+esc(d.naam)+'</b>'+(d.stage==='nieuw'?' <span class="pill hoog">nieuw</span>':'')+'</td>'+
      '<td style="font-size:.82rem">'+esc(d.email||d.tel||'')+'</td>'+
      '<td style="font-size:.82rem;color:var(--muted)">'+esc((d.note||'').slice(0,50))+'</td>'+
      '<td><span class="pill bezig">'+stageLabel(d.stage)+'</span></td><td style="width:40px"><button class="iconbtn del" title="Verwijderen" onclick="delDeal(\''+d.id+'\',event)">\ud83d\uddd1</button></td></tr>';
    }).join('')+'</tbody></table></div>'+
    '<div style="margin-top:10px"><button class="btn sm subtle" onclick="go(\'aanvragen\')">Alle aanvragen bekijken \u2192</button></div></div>';
  })()+
  (function(){
    var today=new Date().toISOString().slice(0,10);
    var due=DATA.deals.filter(function(d){return d.follow&&d.follow<=today&&d.stage!=='gewonnen'&&d.stage!=='verloren'});
    var open=DATA.deals.filter(function(d){return d.stage!=='gewonnen'&&d.stage!=='verloren'});
    var pv=open.reduce(function(s,d){return s+Number(d.value||0)},0);
    return '<div class="panelbox"><h3>\ud83c\udfaf Vandaag doen <button class="btn sm subtle" onclick="go(\'pipeline\')">Pipeline</button></h3>'+
    '<div style="display:flex;gap:14px;flex-wrap:wrap;margin-bottom:'+(due.length?'14px':'0')+'">'+
    '<div class="hint"><b style="color:var(--text)">'+open.length+'</b> open deals \u00b7 <b class="gtext">'+eur(pv)+'</b> in pipeline \u00b7 <b style="color:'+(due.length?'#FBBF24':'#4ADE80')+'">'+due.length+'</b> op te volgen</div></div>'+
    (due.length?due.slice(0,5).map(function(d){return '<div class="notecard" style="cursor:pointer" onclick="vDeal(\''+d.id+'\')"><div class="meta"><span>\u23f0 '+fmtD(d.follow)+' \u00b7 '+esc(stageLabel(d.stage))+'</span></div><p><b>'+esc(d.naam)+'</b>, '+esc(d.note||d.cat||'')+'</p></div>'}).join(''):'')+
    '</div>';
  })()+'<div class="two-col">'+
   '<div class="panelbox"><h3>Omzet per maand <span style="font-size:.7rem;color:var(--muted);font-family:var(--mono)">gefactureerd, excl. btw</span></h3><canvas id="chart"></canvas></div>'+
   '<div class="panelbox"><h3>Recente activiteit</h3>'+(DATA.activity.length?'<ul class="activity">'+DATA.activity.slice(0,12).map(function(a){return '<li><span class="dot"></span><div>'+esc(a.txt)+'<time>'+new Date(a.t).toLocaleString('nl-BE')+'</time></div></li>'}).join('')+'</ul>':'<div class="empty">Nog geen activiteit</div>')+'</div>'+
  '</div>'+
  '<div class="panelbox"><h3>Recente facturen <button class="btn sm subtle" onclick="go(\'invoices\')">Alle facturen</button></h3>'+invTable(recent)+'</div>';
  drawChart();
}
function drawChart(){
  var cv=document.getElementById('chart');if(!cv)return;
  var ctx=cv.getContext('2d'),W=cv.width=cv.offsetWidth*2,H=cv.height=420;cv.style.height='210px';
  var now=new Date(),labels=[],vals=[];
  for(var i=5;i>=0;i--){
    var d=new Date(now.getFullYear(),now.getMonth()-i,1);
    labels.push(d.toLocaleDateString('nl-BE',{month:'short'}));
    var sum=0;
    DATA.invoices.forEach(function(iv){
      if(iv.status==='concept'||!iv.date)return;
      var dd=new Date(iv.date);
      if(dd.getMonth()===d.getMonth()&&dd.getFullYear()===d.getFullYear())sum+=invSub(iv);
    });
    vals.push(sum);
  }
  var max=Math.max.apply(null,vals.concat([1])),pad=46,bw=(W-pad*2)/6*.5;
  ctx.font='22px IBM Plex Mono';ctx.textAlign='center';
  for(var j=0;j<6;j++){
    var x=pad+(W-pad*2)/6*(j+.5),h=(H-110)*(vals[j]/max),y=H-64-h;
    var g=ctx.createLinearGradient(0,y,0,H-64);g.addColorStop(0,'#E91E7B');g.addColorStop(1,'#F97C1F');
    ctx.fillStyle=g;ctx.beginPath();ctx.roundRect(x-bw/2,y,bw,Math.max(h,4),8);ctx.fill();
    ctx.fillStyle='#9C9CB2';ctx.fillText(labels[j],x,H-26);
    if(vals[j]>0){ctx.fillStyle='#F4F4F8';ctx.fillText('\u20AC'+Math.round(vals[j]).toLocaleString('nl-BE'),x,y-14)}
  }
}

/* ============ INVOICES ============ */
var INVFILTER='alle',INVQ='';
function invTable(list){
  if(!list.length)return '<div class="empty"><span class="big">\uD83D\uDCC4</span>Geen facturen gevonden</div>';
  return '<div style="overflow-x:auto"><table><thead><tr><th>Type</th><th>Nr.</th><th>Klant</th><th>Datum</th><th>Vervalt</th><th class="num">Totaal</th><th>Status</th><th></th></tr></thead><tbody>'+
  list.map(function(iv){
    var st=hqLedger.paymentState(iv);var isOff=(st==='offerte');
    return '<tr onclick="vInvoice(\''+iv.id+'\')"><td><span class="pill '+(isOff?'normaal':'bezig')+'">'+({voorschot:'Voorschot',eindfactuur:'Eindfactuur',creditnota:'Creditnota',offerte:'Offerte'}[iv.type]||'Factuur')+'</span></td><td><b>'+esc(iv.ref)+'</b></td><td>'+esc(custName(iv.customerId))+'</td>'+
    '<td>'+fmtD(iv.date)+'</td><td>'+fmtD(iv.due)+'</td><td class="num"><b>'+eur(invTot(iv))+'</b></td>'+
    '<td>'+(isOff?(iv.signed||iv.status==='aanvaard'?'<span class="pill betaald">✍️ getekend</span>':'<span class="pill normaal">offerte</span>'):hqLedger.paymentBadge(st))+'</td>'+
    '<td><div class="rowactions">'+(!['betaald','openstaand','vervallen'].includes(st)?'':st!=='betaald'?'<button class="iconbtn ok" onclick="event.stopPropagation();payInv(\''+iv.id+'\')" title="Markeer als betaald">\u2713</button>':'<button class="iconbtn" onclick="event.stopPropagation();unpayInv(\''+iv.id+'\')" title="Zet terug op openstaand">\u21BA</button>')+
    '<button class="iconbtn" onclick="event.stopPropagation();invPdf(\''+iv.id+'\')" title="Download PDF">\ud83d\udcc4</button>'+
    '<button class="iconbtn" onclick="event.stopPropagation();mInvoice(\''+iv.id+'\')" title="Bewerken">\u270E</button>'+
    '<button class="iconbtn del" onclick="event.stopPropagation();delInv(\''+iv.id+'\')" title="Verwijderen">\uD83D\uDDD1</button></div></td></tr>';
  }).join('')+'</tbody></table></div>';
}
function rInvoices(){
  if(window.marleoInvoiceBook?.())return;
  var t=totals();
  var list=DATA.invoices.slice().sort(function(a,b){return (b.date||'').localeCompare(a.date||'')});
  if(INVFILTER!=='alle')list=list.filter(function(iv){return invStatus(iv)===INVFILTER});
  if(INVQ){var q=INVQ.toLowerCase();list=list.filter(function(iv){return (iv.ref+' '+custName(iv.customerId)).toLowerCase().includes(q)})}
  var counts={alle:DATA.invoices.length,openstaand:0,betaald:0,vervallen:0};
  DATA.invoices.forEach(function(iv){var s=invStatus(iv);if(counts[s]!==undefined)counts[s]++});
  main().innerHTML=
  '<div class="topbar"><div><h2>Facturen &amp; offertes</h2><div class="sub">'+eur(t.open)+' openstaand \u00B7 '+eur(t.paid)+' ontvangen</div></div>'+
  '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">'+
  '<div class="searchbox"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg><input id="invSearch" placeholder="Zoek op nr. of klant\u2026" value="'+esc(INVQ)+'"></div>'+
  '<button class="btn subtle" onclick="mInvoice();setTimeout(function(){var t=document.getElementById(\'i_type\');if(t){t.value=\'offerte\';t.onchange();}},100)">+ Offerte</button><button class="btn" onclick="mInvoice()">+ Factuur</button></div></div>'+
  '<div class="tabs">'+['alle','openstaand','vervallen','betaald'].map(function(f){
    return '<button class="tab'+(INVFILTER===f?' active':'')+'" onclick="INVFILTER=\''+f+'\';rInvoices()">'+f.charAt(0).toUpperCase()+f.slice(1)+' ('+(counts[f]||0)+')</button>';
  }).join('')+'</div>'+
  '<div class="panelbox" style="padding:8px 12px">'+invTable(list)+'</div>';
  var s=document.getElementById('invSearch');
  s.addEventListener('input',function(){INVQ=s.value;rInvoices();var n=document.getElementById('invSearch');n.focus();n.setSelectionRange(n.value.length,n.value.length)});
}
function vInvoice(id){
  var iv=DATA.invoices.find(function(x){return x.id===id});if(!iv)return;
  var c=customer(iv.customerId)||{},st=hqLedger.paymentState(iv);
  var isOff=(st==='offerte');
  openM(({voorschot:'Voorschotfactuur ',eindfactuur:'Eindfactuur ',creditnota:'Creditnota ',offerte:'Offerte '}[iv.type]||'Factuur ')+iv.ref,
  '<div class="detail-grid">'+
  '<div><div class="lbl">Klant</div><b>'+esc(c.name||', ')+'</b><br><span style="color:var(--muted);font-size:.85rem">'+esc(c.address||'')+(c.vat?'<br>BTW '+esc(c.vat):'')+'</span></div>'+
  '<div><div class="lbl">'+(isOff?'Status':'Betaalstatus')+'</div>'+(isOff?'<span class="pill normaal">'+esc(iv.signed?'Ondertekend':iv.status||'Offerte')+'</span>':hqLedger.paymentBadge(st))+(st==='betaald'&&iv.paidDate?'<br><span style="color:var(--muted);font-size:.8rem">betaald op '+fmtD(iv.paidDate)+'</span>':'')+'</div>'+
  '<div><div class="lbl">'+(isOff?'Offertedatum':'Factuurdatum')+'</div>'+fmtD(iv.date)+'</div>'+
  '<div><div class="lbl">'+(isOff?'Geldig tot':'Vervaldatum')+'</div>'+fmtD(iv.due)+'</div>'+
  '</div>'+
  (window.HQBilling?.detail(iv)||'')+
  '<div style="overflow-x:auto"><table class="'+(isOff?'quote-detail':'')+'"><thead><tr><th>Omschrijving</th><th class="num">Aantal</th><th class="num">Prijs</th><th class="num">Bedrag</th></tr></thead><tbody>'+
  iv.lines.map(function(l){return '<tr style="cursor:default"><td>'+esc(l.d)+'</td><td class="num">'+l.q+'</td><td class="num">'+eur(l.p)+'</td><td class="num">'+eur(l.q*l.p)+'</td></tr>'}).join('')+
  '</tbody></table></div>'+
  '<div class="totbox"><div class="totline"><span>Subtotaal excl. btw</span><b>'+eur(invSub(iv))+'</b></div>'+
  '<div class="totline"><span>BTW 21%</span><b>'+eur(invVat(iv))+'</b></div>'+
  '<div class="totline big"><span>Totaal</span><b class="gtext">'+eur(invTot(iv))+'</b></div></div>'+
  (iv.note?'<div class="notecard" style="margin-top:14px"><div class="meta">'+(isOff?'Afspraken':'Notitie')+'</div><p>'+esc(iv.note)+'</p></div>':''),
  '<button class="btn" onclick="invPdf(\''+iv.id+'\')">\ud83d\udcc4 Download PDF</button>'+
  (!['betaald','openstaand','vervallen'].includes(st)?'':(st!=='betaald'?'<button class="btn subtle" onclick="payInv(\''+iv.id+'\');closeM()">\u2713 Markeer als betaald</button>':'<button class="btn subtle" onclick="unpayInv(\''+iv.id+'\');closeM()">\u21BA Zet terug op openstaand</button>'))+
  '<button class="btn subtle" onclick="closeM();mInvoice(\''+iv.id+'\')">Bewerken</button>'+
  (isOff?'<button class="btn" onclick="offToSplit(\''+iv.id+'\')">\u2192 Voorschot 50% + eindfactuur</button><button class="btn subtle" onclick="offToInvoice(\''+iv.id+'\')">\u2192 E\u00e9n factuur</button>':'')+
  (['openstaand','vervallen'].includes(st)&&canRemindInvoice(iv)?'<button class="btn subtle" onclick="remindMail(\''+iv.id+'\')">Betalingsherinnering sturen</button>':'')+
  (!isOff&&st==='vervallen'?'<button class="btn subtle" onclick="remindWa(\''+iv.id+'\')">\ud83d\udcac Herinnering WhatsApp</button><button class="btn subtle" onclick="remindCopy(\''+iv.id+'\')">Kopieer tekst</button>':''),true);
}
function payInv(id){
  var iv=DATA.invoices.find(function(x){return x.id===id});
  iv.status='betaald';iv.paidDate=today();
  logAct('Factuur '+iv.ref+' gemarkeerd als betaald ('+eur(invTot(iv))+')');saveData();toast('Factuur betaald \uD83D\uDCB6');go(VIEW);
}
function unpayInv(id){
  var iv=DATA.invoices.find(function(x){return x.id===id});
  iv.status='openstaand';iv.paidDate=null;
  logAct('Factuur '+iv.ref+' terug op openstaand');saveData();go(VIEW);
}
function delInv(id){
  var iv=DATA.invoices.find(function(x){return x.id===id});
  if(!confirm('Factuur '+iv.ref+' verwijderen?'))return;
  DATA.invoices=DATA.invoices.filter(function(x){return x.id!==id});
  logAct('Factuur '+iv.ref+' verwijderd');saveData();toast('Factuur verwijderd');go(VIEW);
}
var EDITLINES=[];

function offToInvoice(id){
  var iv=DATA.invoices.find(function(x){return x.id===id});if(!iv)return;
  if(window.HQBilling?.converted(iv))return;
  if(!confirm('Offerte '+iv.ref+' omzetten naar een factuur?'))return;
  iv.type='factuur';iv.ref=nextRef('factuur');iv.status='openstaand';iv.sent=iv.sentAt=iv.gmailId=iv.gmail_id=iv.mailChecked=null;iv.mailPending=true;iv.paidDate=null;iv.date=today();
  logAct('Offerte omgezet naar factuur '+iv.ref);saveData();closeM();toast('Factuur '+iv.ref+' aangemaakt');go(VIEW);
}

function mInvoice(id){
  var iv=id?DATA.invoices.find(function(x){return x.id===id}):null;
  EDITLINES=iv?iv.lines.map(function(l){var o={d:l.d,q:l.q,p:l.p};if(l.disc){o.disc=l.disc;o.pct=l.pct;o.lbl=l.lbl}return o}):[{d:'',q:1,p:0}];
  openM(iv&&iv.type==='offerte'?'Offerte bewerken':id?'Factuur bewerken':'Nieuwe factuur',
  '<div class="frow"><div class="fgroup"><label>Type</label><select id="i_type" onchange="document.getElementById(\'mBox\').classList.toggle(\'quote-mode\',this.value===\'offerte\');document.getElementById(\'mTitle\').textContent=this.options[this.selectedIndex].text+(\''+(id?' bewerken':' aanmaken')+'\');document.getElementById(\'i_ref\').value=nextRef(this.value)">'+[['factuur','Factuur'],['voorschot','Voorschotfactuur'],['eindfactuur','Eindfactuur'],['creditnota','Creditnota'],['offerte','Offerte']].map(function(o){var t=o[0];return '<option value="'+t+'" '+(iv&&iv.type===t?'selected':(!iv&&t==='factuur'?'selected':''))+'>'+o[1]+'</option>'}).join('')+'</select></div>'+
  '<div class="fgroup"><label>Nummer *</label><input id="i_ref" value="'+esc(iv?iv.ref:nextRef('factuur'))+'"></div></div>'+
  '<div class="frow"><div class="fgroup"><label>Klant *</label>'+custPicker('i_cust',iv?iv.customerId:'')+'</div>'+
  '<div class="fgroup"><label>Uw referentie (optioneel)</label><input id="i_yourref" value="'+esc(iv&&iv.yourref?iv.yourref:'')+'" placeholder="bestelbon, dossier..."></div></div>'+
  '<div class="fgroup"><label>Taal van het document</label><select id="i_lang">'+[['nl','Nederlands'],['en','Engels'],['fr','Frans']].map(function(o){var cur=(iv&&iv.lang)?iv.lang:coCfg().deflang;return '<option value="'+o[0]+'" '+(cur===o[0]?'selected':'')+'>'+o[1]+'</option>'}).join('')+'</select></div>'+
  '<div class="frow"><div class="fgroup"><label>Factuurdatum</label><input id="i_date" type="date" value="'+(iv?iv.date:today())+'"></div>'+
  '<div class="fgroup"><label>Vervaldatum</label><input id="i_due" type="date" value="'+(iv?iv.due:'')+'"></div></div>'+
  '<div class="fgroup"><label>Status</label><select id="i_status">'+['concept','openstaand','betaald'].map(function(s){return '<option '+(iv&&iv.status===s?'selected':(!iv&&s==='openstaand'?'selected':''))+'>'+s+'</option>'}).join('')+'</select></div>'+
  '<label style="margin-top:8px">Factuurlijnen</label><div id="lineWrap"></div>'+
  '<div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap;align-items:center">'+
  '<button class="btn subtle sm" onclick="addLine()">+ Lijn toevoegen</button>'+
  (DATA.products&&DATA.products.length?'<select class="catpick" onchange="addFromCatalog(this.value);this.value=\'\'"><option value=\'\'>+ Uit catalogus\u2026</option>'+DATA.products.map(function(p){return '<option value="'+p.id+'">'+esc(p.name)+' ('+eur(p.price)+')</option>'}).join('')+'</select>':'')+
  '</div>'+
  '<div class="totbox" id="i_tot"></div>'+
  '<div class="fgroup" style="margin-top:14px"><label>Notitie (optioneel)</label><textarea id="i_note">'+esc(iv?iv.note:'')+'</textarea></div>',
  '<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn" onclick="saveInvoice(\''+(id||'')+'\')">Opslaan</button>',true);
  renderLines();
}
function renderLines(){
  document.getElementById('lineWrap').innerHTML=EDITLINES.map(function(l,i){
    return '<div class="frow3"><div><textarea rows="2" placeholder="Omschrijving (eerste regel = titel, daaronder detail)" style="min-height:44px" oninput="EDITLINES['+i+'].d=this.value">'+esc(l.d)+'</textarea></div>'+
    '<div><input type="number" step="0.01" placeholder="Aantal" value="'+l.q+'" oninput="EDITLINES['+i+'].q=parseFloat(this.value)||0;calcTot()"></div>'+
    '<div><input type="number" step="0.01" placeholder="Prijs" value="'+l.p+'" oninput="EDITLINES['+i+'].p=parseFloat(this.value)||0;calcTot()"></div>'+
    '<button class="iconbtn del" onclick="EDITLINES.splice('+i+',1);renderLines()" title="Verwijder lijn">\u2715</button></div>';
  }).join('');
  calcTot();
}
function addLine(){EDITLINES.push({d:'',q:1,p:0});renderLines()}
function addFromCatalog(pid){if(!pid)return;var p=DATA.products.find(function(x){return x.id===pid});if(!p)return;
  // vervang lege eerste lijn, anders toevoegen
  if(EDITLINES.length===1&&!EDITLINES[0].d&&!EDITLINES[0].p){EDITLINES[0]={d:p.name+(p.desc?' \u2013 '+p.desc:''),q:1,p:p.price};}
  else{EDITLINES.push({d:p.name+(p.desc?' \u2013 '+p.desc:''),q:1,p:p.price});}
  renderLines();}
function calcTot(){
  var sub=EDITLINES.reduce(function(s,l){return s+Math.round((l.q||0)*(l.p||0)*100)/100},0);
  var vat=invVat({lines:[{q:1,p:sub}]});
  var el=document.getElementById('i_tot');if(!el)return;
  el.innerHTML='<div class="totline"><span>Subtotaal excl. btw</span><b>'+eur(sub)+'</b></div><div class="totline"><span>BTW 21%</span><b>'+eur(vat)+'</b></div><div class="totline big"><span>Totaal</span><b class="gtext">'+eur(sub+vat)+'</b></div>';
}
function saveInvoice(id){
  var ref=document.getElementById('i_ref').value.trim();
  if(!ref){toast('Factuurnummer is verplicht',true);return}
  if(!document.getElementById('i_cust').value){toast('Kies een klant',true);return}
  var lines=EDITLINES.filter(function(l){return l.d.trim()||l.p});
  if(!lines.length){toast('Voeg minstens één factuurlijn toe',true);return}
  var obj={ref:ref,type:(document.getElementById('i_type')||{value:'factuur'}).value,yourref:(document.getElementById('i_yourref')||{value:''}).value.trim(),lang:(document.getElementById('i_lang')||{value:'nl'}).value,customerId:document.getElementById('i_cust').value,date:document.getElementById('i_date').value,
    due:document.getElementById('i_due').value,status:document.getElementById('i_status').value,lines:lines,note:document.getElementById('i_note').value.trim()};
  var iv=id?DATA.invoices.find(function(x){return x.id===id}):null;
  if(id&&!iv){toast('Deze factuur bestaat niet meer.',true);return}
  var payable=function(row){return row&&row.status==='betaald'&&!['offerte','quote','creditnota'].includes(row.type)};
  obj.paidDate=payable(obj)?(payable(iv)?iv.paidDate||null:today()):null;
  if(!id||iv.ref!==ref||iv.customerId!==obj.customerId||iv.type!==obj.type){
    Object.assign(obj,{mailPending:true,sent:null,sentAt:null,gmailId:null,gmail_id:null,mailChecked:null});
  }
  if(id){Object.assign(iv,obj);logAct('Factuur '+ref+' bijgewerkt')}
  else{obj.id=nid('inv');DATA.invoices.push(obj);logAct('Nieuwe factuur '+ref+' aangemaakt')}
  saveData();closeM();toast('Factuur opgeslagen');go(VIEW);
}


/* ============ PDF-GENERATOR (jsPDF, echte PDF) ============ */
function loadJsPDF(cb){
  if(window.jspdf&&window.jspdf.jsPDF){cb();return;}
  var s=document.createElement('script');
  s.src='https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
  s.onload=cb; s.onerror=function(){toast('Kon PDF-module niet laden, check internet',true);};
  document.head.appendChild(s);
}
function invPdf(id){
  var iv=DATA.invoices.find(function(x){return x.id===id});if(!iv)return;
  loadJsPDF(function(){buildInvPdf(iv);});
}
function buildInvPdf(iv,returnData){
  var co=coCfg();var c=customer(iv.customerId)||{};
  var isOff=(iv.type==='offerte');var L=iv.lang||co.deflang||'nl';
  var docTitle={nl:{factuur:'FACTUUR',voorschot:'VOORSCHOTFACTUUR',eindfactuur:'EINDFACTUUR',creditnota:'CREDITNOTA',offerte:'OFFERTE'},
                en:{factuur:'INVOICE',voorschot:'ADVANCE INVOICE',eindfactuur:'FINAL INVOICE',creditnota:'CREDIT NOTE',offerte:'QUOTE'},
                fr:{factuur:'FACTURE',voorschot:'FACTURE D\'ACOMPTE',eindfactuur:'FACTURE FINALE',creditnota:'NOTE DE CRÉDIT',offerte:'DEVIS'}};
  var T={
    nl:{datum:'Datum',verval:isOff?'Geldig tot':'Vervaldag',now:'Onmiddellijk',aan:isOff?'OFFERTE VOOR':'GEFACTUREERD AAN',tav:'T.a.v. ',tb:isOff?'TOTAAL':'TE BETALEN',nowPay:'Onmiddellijk te betalen',before:'Te betalen voor ',oms:'OMSCHRIJVING',aantal:'AANTAL',prijs:'PRIJS',btw:'BTW',tot:'TOTAAL',sub:'Subtotaal excl. btw',btwl:'Btw 21%',tebet:isOff?'Totaal incl. btw':'Te betalen',
        pay:'BETAALGEGEVENS',iban:'IBAN',bic:'BIC',med:'MEDEDELING',beg:'BEGUNSTIGDE',bedrag:'BEDRAG',
        foot:function(now){return (now?'Onmiddellijk betaalbaar op bovenstaand rekeningnummer.':'Betaalbaar binnen de vermelde termijn op bovenstaand rekeningnummer.')+' Bij niet-tijdige betaling is van rechtswege een verwijlintrest van 8% per jaar verschuldigd, vermeerderd met een forfaitaire schadevergoeding van 10% met een minimum van 40 euro. Klachten binnen 8 dagen na factuurdatum.'},
        offfoot:'Deze offerte is vrijblijvend en geldig tot de vermelde datum. Akkoord? Antwoord op deze mail of teken voor akkoord.'},
    en:{datum:'Date',verval:isOff?'Valid until':'Due date',now:'Immediately',aan:isOff?'QUOTE FOR':'BILLED TO',tav:'Attn. ',tb:isOff?'TOTAL':'AMOUNT DUE',nowPay:'Payable immediately',before:'Payable before ',oms:'DESCRIPTION',aantal:'QTY',prijs:'PRICE',btw:'VAT',tot:'TOTAL',sub:'Subtotal excl. VAT',btwl:'VAT 21%',tebet:isOff?'Total incl. VAT':'Amount due',
        pay:'PAYMENT DETAILS',iban:'IBAN',bic:'BIC',med:'REFERENCE',beg:'BENEFICIARY',bedrag:'AMOUNT',
        foot:function(now){return (now?'Payable immediately to the account above.':'Payable within the stated term to the account above.')+' Late payment automatically incurs interest of 8% per year plus a fixed compensation of 10% with a minimum of 40 euro. Complaints within 8 days of the invoice date.'},
        offfoot:'This quote is without obligation and valid until the stated date. Agreed? Reply to this email or sign to approve.'},
    fr:{datum:'Date',verval:isOff?'Valable jusqu\'au':'Échéance',now:'Immédiat',aan:isOff?'DEVIS POUR':'FACTURÉ À',tav:'À l\'att. de ',tb:isOff?'TOTAL':'À PAYER',nowPay:'Payable immédiatement',before:'À payer avant le ',oms:'DESCRIPTION',aantal:'QTÉ',prijs:'PRIX',btw:'TVA',tot:'TOTAL',sub:'Sous-total hors TVA',btwl:'TVA 21%',tebet:isOff?'Total TVA incl.':'À payer',
        pay:'DONNÉES DE PAIEMENT',iban:'IBAN',bic:'BIC',med:'COMMUNICATION',beg:'BÉNÉFICIAIRE',bedrag:'MONTANT',
        foot:function(now){return (now?'Payable immédiatement sur le compte ci-dessus.':'Payable dans le délai indiqué sur le compte ci-dessus.')+' En cas de retard, un intérêt de 8% par an est dû de plein droit, majoré d\'une indemnité forfaitaire de 10% avec un minimum de 40 euros. Réclamations dans les 8 jours.'},
        offfoot:'Ce devis est sans engagement et valable jusqu\'à la date indiquée. D\'accord ? Répondez à cet e-mail ou signez pour accord.'}
  }[L]||{};
  var title=(docTitle[L]||docTitle.nl)[iv.type]||(docTitle[L]||docTitle.nl).factuur;
  var advance=null;
  var adv=(iv.type==='eindfactuur'&&typeof advFinal==='function')?(DATA.invoices.find(function(x){return x.id===iv.advanceId})||DATA.invoices.find(function(x){return x.type==='voorschot'&&x.customerId===iv.customerId&&advFinal(x)===iv})):null;
  if(adv){var ap=advPart(adv);advance={title:L==='en'?'ADVANCE SETTLEMENT':L==='fr'?'DÉCOMPTE ACOMPTE':'VERREKENING VOORSCHOT',rows:[(L==='en'?'Project total: ':L==='fr'?'Total projet : ':'Totaal project: ')+eur(Math.round((ap+invSub(iv))*100)/100)+' excl. btw',adv.ref+' · '+eur(-ap)+' excl. btw',(L==='en'?'Balance: ':L==='fr'?'Solde : ':'Saldo: ')+eur(invSub(iv))+' excl. btw']};}
  var doc=MarleoPDF.invoice(iv,{company:co,customer:c,title:title,labels:T,subtotal:invSub(iv),vat:invVat(iv),total:invTot(iv),advance:advance});
  var fname=title.charAt(0)+title.slice(1).toLowerCase().replace(/ /g,'-')+'-'+(iv.ref||'document')+(c.name?'-'+c.name.replace(/[^a-z0-9]+/gi,'_'):'')+'.pdf';
  if(returnData){var uri=doc.output('datauristring');return {name:fname,b64:uri.slice(uri.indexOf(',')+1)}}
  doc.save(fname);logAct('PDF gemaakt: '+title+' '+iv.ref);
}

/* ============ UITGAVEN ============ */
var EXPCATS=['Software & licenties','Hardware','Hosting & domeinen','Telecom','Verplaatsing','Marketing','Kantoor','Opleiding','Onderaanneming','Andere'];
function rExpenses(){
  var list=DATA.expenses.slice().sort(function(a,b){return (b.date||'').localeCompare(a.date||'')});
  var tot=list.reduce(function(s,e){return s+Number(e.amount||0)},0);
  var vat=list.reduce(function(s,e){return s+Number(e.vat||0)},0);
  main().innerHTML=
  '<div class="topbar"><div><h2>Uitgaven</h2><div class="sub">'+eur(tot)+' aan kosten \u00B7 '+eur(vat)+' aftrekbare btw</div></div>'+
  '<button class="btn" onclick="mExpense()">+ Nieuwe uitgave</button></div>'+
  '<div class="panelbox" style="padding:8px 12px">'+
  (list.length?'<div style="overflow-x:auto"><table><thead><tr><th>Datum</th><th>Leverancier</th><th>Categorie</th><th class="num">Excl. btw</th><th class="num">BTW</th><th class="num">Totaal</th><th></th></tr></thead><tbody>'+
   list.map(function(e){
     return '<tr onclick="mExpense(\''+e.id+'\')"><td>'+fmtD(e.date)+'</td><td><b>'+esc(e.supplier)+'</b>'+(e.desc?'<br><span style="color:var(--muted);font-size:.8rem">'+esc(e.desc)+'</span>':'')+'</td>'+
     '<td><span class="pill normaal">'+esc(e.cat)+'</span></td><td class="num">'+eur(e.amount)+'</td><td class="num">'+eur(e.vat)+'</td><td class="num"><b>'+eur(Number(e.amount)+Number(e.vat))+'</b></td>'+
     '<td><div class="rowactions"><button class="iconbtn del" onclick="event.stopPropagation();delExpense(\''+e.id+'\')">\uD83D\uDDD1</button></div></td></tr>';
   }).join('')+'</tbody></table></div>'
   :'<div class="empty"><span class="big">\uD83E\uDDFE</span>Nog geen uitgaven geregistreerd<br><span style="font-size:.82rem">Voeg je kosten toe om je winst en aftrekbare btw te zien</span></div>')+
  '</div>';
}
function mExpense(id){
  var e=id?DATA.expenses.find(function(x){return x.id===id}):null;
  openM(id?'Uitgave bewerken':'Nieuwe uitgave',
  '<div class="frow"><div class="fgroup"><label>Leverancier *</label><input id="e_sup" value="'+esc(e?e.supplier:'')+'" placeholder="Bijv. Microsoft, Proximus\u2026"></div>'+
  '<div class="fgroup"><label>Datum</label><input id="e_date" type="date" value="'+(e?e.date:today())+'"></div></div>'+
  '<div class="fgroup"><label>Omschrijving</label><input id="e_desc" value="'+esc(e?e.desc:'')+'"></div>'+
  '<div class="frow"><div class="fgroup"><label>Categorie</label><select id="e_cat">'+EXPCATS.map(function(c){return '<option '+(e&&e.cat===c?'selected':'')+'>'+c+'</option>'}).join('')+'</select></div>'+
  '<div class="fgroup"><label>Bedrag excl. btw \u20AC</label><input id="e_amt" type="number" step="0.01" value="'+(e?e.amount:'')+'" oninput="autoVat()"></div></div>'+
  '<div class="fgroup"><label>BTW \u20AC</label><input id="e_vat" type="number" step="0.01" value="'+(e?e.vat:'')+'"><div class="hint">Wordt automatisch berekend aan 21%, pas aan indien nodig.</div></div>',
  '<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn" onclick="saveExpense(\''+(id||'')+'\')">Opslaan</button>');
}
function autoVat(){
  var a=parseFloat(document.getElementById('e_amt').value)||0;
  document.getElementById('e_vat').value=(Math.round(a*VAT_RATE*100)/100).toFixed(2);
}
function saveExpense(id){
  var sup=document.getElementById('e_sup').value.trim();
  if(!sup){toast('Leverancier is verplicht',true);return}
  var o={supplier:sup,date:document.getElementById('e_date').value,desc:document.getElementById('e_desc').value.trim(),
    cat:document.getElementById('e_cat').value,amount:parseFloat(document.getElementById('e_amt').value)||0,vat:parseFloat(document.getElementById('e_vat').value)||0};
  if(id){Object.assign(DATA.expenses.find(function(x){return x.id===id}),o)}
  else{o.id=nid('exp');DATA.expenses.push(o);logAct('Uitgave geregistreerd: '+sup+' ('+eur(o.amount)+')')}
  saveData();closeM();toast('Uitgave opgeslagen');go('expenses');
}
function delExpense(id){
  if(!confirm('Uitgave verwijderen?'))return;
  DATA.expenses=DATA.expenses.filter(function(x){return x.id!==id});saveData();go('expenses');
}

/* ============ BTW ============ */
function quarterOf(d){return Math.floor(new Date(d).getMonth()/3)+1}
function rVat(){
  var year=new Date().getFullYear(),rows=[];
  for(var q=1;q<=4;q++){
    var outV=0,inV=0,outB=0,inB=0;
    DATA.invoices.forEach(function(iv){
      if(iv.status==='concept'||!iv.date)return;
      if(new Date(iv.date).getFullYear()!==year||quarterOf(iv.date)!==q)return;
      outB+=invSub(iv);outV+=invVat(iv);
    });
    DATA.expenses.forEach(function(e){
      if(!e.date||new Date(e.date).getFullYear()!==year||quarterOf(e.date)!==q)return;
      inB+=Number(e.amount||0);inV+=Number(e.vat||0);
    });
    rows.push({q:q,outB:outB,outV:outV,inB:inB,inV:inV,saldo:outV-inV});
  }
  var cq=quarterOf(today()),cur=rows[cq-1];
  main().innerHTML=
  '<div class="topbar"><div><h2>BTW-overzicht '+year+'</h2><div class="sub">Per kwartaal, handig voor je btw-aangifte</div></div></div>'+
  '<div class="stats">'+
   '<div class="stat"><div class="label">BTW op verkopen (Q'+cq+')</div><div class="val gtext">'+eur(cur.outV)+'</div><div class="hint">omzet '+eur(cur.outB)+'</div></div>'+
   '<div class="stat g"><div class="label">Aftrekbare btw (Q'+cq+')</div><div class="val" style="color:var(--green)">'+eur(cur.inV)+'</div><div class="hint">kosten '+eur(cur.inB)+'</div></div>'+
   '<div class="stat a"><div class="label">Te betalen (Q'+cq+')</div><div class="val" style="color:var(--amber)">'+eur(Math.max(cur.saldo,0))+'</div><div class="hint">saldo btw</div></div>'+
   '<div class="stat r"><div class="label">Jaartotaal te betalen</div><div class="val">'+eur(rows.reduce(function(s,r){return s+Math.max(r.saldo,0)},0))+'</div><div class="hint">'+year+'</div></div>'+
  '</div>'+
  '<div class="panelbox"><h3>Per kwartaal</h3><div style="overflow-x:auto"><table><thead><tr><th>Kwartaal</th><th class="num">Omzet excl.</th><th class="num">BTW verkopen</th><th class="num">Kosten excl.</th><th class="num">BTW aankopen</th><th class="num">Saldo</th></tr></thead><tbody>'+
  rows.map(function(r){return '<tr style="cursor:default"><td><b>Q'+r.q+'</b>'+(r.q===cq?' <span class="pill open">huidig</span>':'')+'</td><td class="num">'+eur(r.outB)+'</td><td class="num">'+eur(r.outV)+'</td><td class="num">'+eur(r.inB)+'</td><td class="num">'+eur(r.inV)+'</td><td class="num"><b>'+eur(r.saldo)+'</b></td></tr>'}).join('')+
  '</tbody></table></div><div class="hint" style="margin-top:12px">Let op: dit is een hulpmiddel, geen offici\u00EBle aangifte. Stem af met je boekhouder, bepaalde kosten zijn maar deels aftrekbaar.</div></div>';
}

/* ============ RAPPORTEN ============ */
function rReports(){
  var year=new Date().getFullYear();
  var omzet=0,kosten=0;
  DATA.invoices.forEach(function(iv){if(iv.status!=='concept'&&iv.date&&new Date(iv.date).getFullYear()===year)omzet+=invSub(iv)});
  DATA.expenses.forEach(function(e){if(e.date&&new Date(e.date).getFullYear()===year)kosten+=Number(e.amount||0)});
  var perCust={};
  DATA.invoices.forEach(function(iv){if(iv.status==='concept')return;var k=custName(iv.customerId);perCust[k]=(perCust[k]||0)+invSub(iv)});
  var top=Object.keys(perCust).map(function(k){return[k,perCust[k]]}).sort(function(a,b){return b[1]-a[1]});
  var maxv=top.length?top[0][1]:1;
  main().innerHTML=
  '<div class="topbar"><div><h2>Rapporten '+year+'</h2><div class="sub">Omzet, kosten en resultaat</div></div></div>'+
  '<div class="stats">'+
   '<div class="stat"><div class="label">Omzet excl. btw</div><div class="val gtext">'+eur(omzet)+'</div></div>'+
   '<div class="stat a"><div class="label">Kosten excl. btw</div><div class="val" style="color:var(--amber)">'+eur(kosten)+'</div></div>'+
   '<div class="stat g"><div class="label">Brutowinst</div><div class="val" style="color:var(--green)">'+eur(omzet-kosten)+'</div></div>'+
   '<div class="stat"><div class="label">Gem. factuurbedrag</div><div class="val">'+eur(DATA.invoices.length?omzet/DATA.invoices.length:0)+'</div></div>'+
  '</div>'+
  '<div class="panelbox"><h3>Omzet per maand</h3><canvas id="chart"></canvas></div>'+
  '<div class="panelbox"><h3>Omzet per klant</h3>'+(top.length?top.map(function(t){
    return '<div style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;font-size:.88rem"><span>'+esc(t[0])+'</span><b>'+eur(t[1])+'</b></div><div class="bar"><i style="width:'+Math.round(t[1]/maxv*100)+'%"></i></div></div>';
  }).join(''):'<div class="empty">Geen data</div>')+'</div>';
  drawChart();
}

/* ============ KLANTEN ============ */
var CUSTQ='';
function rCustomers(){
  var list=DATA.customers.slice(),byCustomer=new Map();
  hqLedger.issued({invoices:DATA.invoices}).forEach(function(r){
    var id=r.iv.customerId;
    if(!byCustomer.has(id))byCustomer.set(id,[]);
    byCustomer.get(id).push(r);
  });
  if(CUSTQ){var q=CUSTQ.toLowerCase();list=list.filter(function(c){return (c.name+' '+c.address+' '+c.email).toLowerCase().includes(q)})}
  main().innerHTML=
  '<div class="topbar"><div><h2>Klanten</h2><div class="sub">'+DATA.customers.length+' klanten</div></div>'+
  '<div style="display:flex;gap:10px;flex-wrap:wrap"><div class="searchbox"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg><input id="custSearch" placeholder="Zoek klant\u2026" value="'+esc(CUSTQ)+'"></div>'+
  '<button class="btn" onclick="mCustomer()">+ Nieuwe klant</button></div></div>'+
  '<div class="panelbox" style="padding:8px 12px">'+
  (list.length?'<div style="overflow-x:auto"><table><thead><tr><th>Klant</th><th>Adres</th><th>BTW</th><th>Contact</th><th class="num">Omzet excl. btw</th><th class="num">Open incl. btw</th><th></th></tr></thead><tbody>'+
   list.map(function(c){
     var totals=hqLedger.summary(byCustomer.get(c.id)||[]);
     var om=totals.revenue,op=totals.open;
     return '<tr onclick="vCustomer(\''+c.id+'\')"><td><b>'+esc(c.name)+'</b></td><td>'+(c.address?esc(c.address):'<span class="hint">–</span>')+'</td>'+
     '<td>'+(c.vat?esc(c.vat):'<span style="color:var(--muted)">, </span>')+'</td>'+
     '<td style="font-size:.82rem">'+esc(c.phone||'')+(c.email?'<br>'+esc(c.email):'')+'</td>'+
     '<td class="num">'+eur(om)+'</td><td class="num">'+(op?'<b class="pp-pill pp-payment" data-state="openstaand">'+eur(op)+'</b>':totals.paidCount?hqLedger.paymentBadge('betaald'):'—')+'</td>'+
     '<td><div class="rowactions"><button class="iconbtn" onclick="event.stopPropagation();mCustomer(\''+c.id+'\')">\u270E</button><button class="iconbtn del" onclick="event.stopPropagation();delCustomer(\''+c.id+'\')">\uD83D\uDDD1</button></div></td></tr>';
   }).join('')+'</tbody></table></div>':'<div class="empty">Geen klanten gevonden</div>')+'</div>';
  var s=document.getElementById('custSearch');
  s.addEventListener('input',function(){CUSTQ=s.value;rCustomers();var n=document.getElementById('custSearch');n.focus();n.setSelectionRange(n.value.length,n.value.length)});
}
var CUSTVIEW=null;
function vCustomer(id){CUSTVIEW=id;go('custpage');}
function rCustPage(){
  var id=CUSTVIEW;var c=customer(id);
  if(!c){go('customers');return;}
  // Render defaults for legacy records without writing them back on view.
  c={...c};
  var invs=DATA.invoices.filter(function(i){return i.customerId===id}).sort(function(a,b){return (b.date||'').localeCompare(a.date||'')});
  var figures=hqLedger.summary(hqLedger.issued({invoices:invs}));
  var om=figures.revenue,op=figures.open;
  var ctasks=DATA.tasks.filter(function(t){return t.customerId===id});
  var opentasks=ctasks.filter(function(t){return !t.done});
  var cnotes=DATA.notes.filter(function(n){return n.customerId===id});
  var deal=DATA.deals.find(function(d){return d.customerId===id||d.naam.toLowerCase()===c.name.toLowerCase()});
  var initiaal=c.name.charAt(0).toUpperCase();
  main().innerHTML=
  '<div class="topbar"><div style="display:flex;align-items:center;gap:8px"><button class="btn sm subtle" onclick="go(\'customers\')">\u2190 Klanten</button></div>'+
  '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn subtle" onclick="mCustomer(\''+id+'\')">\u270E Bewerken</button><button class="btn subtle" onclick="go(\'emails\')">\u2709 Sjabloon sturen</button><button class="btn" onclick="mInvoiceFor(\''+id+'\')">+ Factuur / offerte</button></div></div>'+
  // header-kaart
  '<div class="custhero">'+
    '<div class="custav">'+initiaal+'</div>'+
    '<div style="flex:1;min-width:200px">'+
      '<h2 style="margin:0">'+esc(c.name)+'</h2>'+
      '<div class="custtags">'+(c.tags&&c.tags.length?c.tags.map(function(t){return '<span class="pill normaal">'+esc(t)+'</span>'}).join(''):'<span class="pill bezig">Klant</span>')+
        (op>0?'<span class="pp-pill pp-payment" data-state="openstaand">Openstaand · '+eur(op)+'</span>':figures.paidCount?hqLedger.paymentBadge('betaald'):'')+'</div>'+
    '</div>'+
    '<div class="custkpis">'+
      '<div><div class="val gtext">'+eur(om)+'</div><div class="hint">omzet excl. btw</div></div>'+
      '<div><div class="val">'+figures.invoiceCount+'</div><div class="hint">facturen</div></div>'+
      '<div><div class="val">'+opentasks.length+'</div><div class="hint">open taken</div></div>'+
    '</div>'+
  '</div>'+
  // contactgegevens + snelacties
  '<div class="custcols">'+
    '<div class="panelbox"><h3>Contactgegevens</h3>'+
      '<div class="detail-grid" style="margin-top:6px">'+
      '<div><div class="lbl">Adres</div>'+(c.address?esc(c.address):'<span class="hint">–</span>')+'</div>'+
      '<div><div class="lbl">BTW-nummer</div>'+(c.vat?esc(c.vat):'<span style="color:var(--amber)">nog in te vullen</span>')+'</div>'+
      '<div><div class="lbl">Telefoon</div>'+esc(c.phone||', ')+'</div>'+
      '<div><div class="lbl">E-mail</div>'+esc(c.email||', ')+'</div>'+
      '</div>'+
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">'+
       (c.phone?'<a class="btn sm subtle" href="tel:'+esc(c.phone)+'">\ud83d\udcde Bel</a>':'')+
       '<button class="btn sm" onclick="mCompose(\'c\',\''+c.id+'\')">\u2709 Verstuur e-mail</button>'+
       (isMobile(c.phone)?'<a class="btn sm subtle" href="https://wa.me/'+telDigits(c.phone)+'" target="_blank">\ud83d\udcac WhatsApp</a>':'')+
      '</div>'+
      (c.note?'<div class="notecard" style="margin-top:12px"><div class="meta">Notitie</div><p>'+esc(c.note)+'</p></div>':'')+
    '</div>'+
    // gekoppelde deal
    (deal?'<div class="panelbox"><h3>Uit deal</h3>'+
      '<div style="cursor:pointer" onclick="vDeal(\''+deal.id+'\')">'+
      '<div class="detail-grid" style="margin-top:6px">'+
      '<div><div class="lbl">Fase</div><span class="pill bezig">'+stageLabel(deal.stage)+'</span></div>'+
      '<div><div class="lbl">Laatste contact</div>'+(deal.laatstContact?fmtD(deal.laatstContact):', ')+(deal.kanaal?' \u00b7 '+esc(deal.kanaal):'')+'</div>'+
      (deal.rating?'<div><div class="lbl">Rating</div>'+esc(String(deal.rating))+'\u2605</div>':'')+
      (deal.volgendeActie?'<div><div class="lbl">Volgende actie</div>'+esc(deal.volgendeActie)+'</div>':'')+
      '</div></div>'+
      '<button class="btn sm subtle" style="margin-top:10px" onclick="vDeal(\''+deal.id+'\')">Bekijk deal \u2192</button>'+
    '</div>':'')+
  '</div>'+
  rCustServices(c)+rCustAccounts(c)+
  // taken van deze klant
  '<div class="panelbox"><h3>Taken <button class="btn sm" style="float:right" onclick="mTaskFor(\''+id+'\')">+ Taak</button></h3>'+
  (ctasks.length?'<div style="overflow-x:auto;margin-top:6px"><table><tbody>'+ctasks.sort(function(a,b){return (a.done-b.done)||(a.due||'').localeCompare(b.due||'')}).map(function(t){
    return '<tr><td style="width:30px"><input type="checkbox" style="width:18px;height:18px;cursor:pointer" '+(t.done?'checked':'')+' onchange="toggleTaskStay(\''+t.id+'\')"></td>'+
    '<td'+(t.done?' style="text-decoration:line-through;color:var(--muted)"':'')+'><b>'+esc(t.title)+'</b></td>'+
    '<td>'+fmtD(t.due)+'</td><td><span class="pill '+(t.prio==='hoog'?'hoog':'normaal')+'">'+esc(t.prio)+'</span></td></tr>';
  }).join('')+'</tbody></table></div>':'<div class="hint" style="margin-top:6px">Nog geen taken voor deze klant</div>')+'</div>'+
  // facturen
  '<div class="panelbox"><h3>Facturen</h3>'+(invs.length?invTable(invs):'<div class="hint" style="margin-top:6px">Nog geen facturen</div>')+'</div>'+
  // notities
  '<div class="panelbox"><h3>Notities <button class="btn sm" style="float:right" onclick="mNoteFor(\''+id+'\')">+ Notitie</button></h3>'+
  (cnotes.length?cnotes.map(function(n){return '<div class="notecard"><div class="meta">'+new Date(n.t).toLocaleString('nl-BE')+'</div><p>'+esc(n.txt)+'</p></div>'}).join(''):'<div class="hint" style="margin-top:6px">Nog geen notities</div>')+'</div>';
}
function toggleTaskStay(id){var t=DATA.tasks.find(function(x){return x.id===id});if(t){t.done=!t.done;saveData()}rCustPage();}
function mTaskFor(cid){mTask();setTimeout(function(){custPickerSet('t_cust',cid)},100);}
function mNoteFor(cid){mNote();setTimeout(function(){var s=document.getElementById('n_cust');if(s)s.value=cid;},100);}
function mInvoiceFor(cid){mInvoice();setTimeout(function(){custPickerSet('i_cust',cid)},250);}
function mCustomer(id){
  var c=id?customer(id):null;
  openM(id?'Klant bewerken':'Nieuwe klant',
  '<div class="frow"><div class="fgroup"><label>Bedrijfsnaam *</label><input id="c_name" value="'+esc(c?c.name:'')+'"></div><div class="fgroup"><label>Contactpersoon</label><input id="c_contact" value="'+esc(c&&c.contact?c.contact:'')+'" placeholder="Voornaam Naam"></div></div>'+
  '<div class="fgroup"><label>Adres</label><input id="c_addr" value="'+esc(c?c.address:'')+'" placeholder="Straat 1, 9000 Gent"></div>'+
  '<div class="frow"><div class="fgroup"><label>BTW- / ondernemingsnummer</label><div style="display:flex;gap:6px"><input id="c_vat" value="'+esc(c?c.vat:'')+'" placeholder="BE 0123.456.789" onkeydown="if(event.key===\'Enter\'){event.preventDefault();kboLookup()}"><button class="btn sm" id="kbo_btn" type="button" onclick="kboLookup()" title="Gegevens ophalen uit de Kruispuntbank">\ud83d\udd0d KBO</button></div><div class="hint">Typ het nummer en klik op KBO: naam en adres worden ingevuld.</div></div>'+
  '<div class="fgroup"><label>Telefoon</label><input id="c_tel" value="'+esc(c?c.phone:'')+'"></div></div>'+
  '<div class="fgroup"><label>E-mail</label><input id="c_mail" type="email" value="'+esc(c?c.email:'')+'"></div>'+
  '<div class="fgroup"><label>Notitie</label><textarea id="c_note">'+esc(c?c.note:'')+'</textarea></div>',
  '<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn" onclick="saveCustomer(\''+(id||'')+'\')">Opslaan</button>');
}
function saveCustomer(id){
  var n=document.getElementById('c_name').value.trim();
  if(!n){toast('Naam is verplicht',true);return}
  var o={name:n,contact:(document.getElementById('c_contact')||{value:''}).value.trim(),address:document.getElementById('c_addr').value.trim(),vat:document.getElementById('c_vat').value.trim(),
    phone:document.getElementById('c_tel').value.trim(),email:document.getElementById('c_mail').value.trim(),note:document.getElementById('c_note').value.trim()};
  if(id){Object.assign(customer(id),o);logAct('Klant '+n+' bijgewerkt')}
  else{o.id=nid('cust');o.status='actief';o.created=Date.now();DATA.customers.push(o);logAct('Nieuwe klant: '+n)}
  saveData();closeM();toast('Klant opgeslagen');
  var ret=window.__cpReturn;window.__cpReturn=null;var newId=id||o.id;
  if(ret==='i_cust'){mInvoice();setTimeout(function(){custPickerSet('i_cust',newId)},250);return}
  if(ret==='t_cust'){mTask();setTimeout(function(){custPickerSet('t_cust',newId)},100);return}
  go('customers');
}
function delCustomer(id){
  var c=customer(id);
  var n=DATA.invoices.filter(function(i){return i.customerId===id}).length;
  if(n){toast('Verwijder eerst de '+n+' facturen van deze klant',true);return}
  if(!confirm('Klant '+c.name+' verwijderen?'))return;
  DATA.customers=DATA.customers.filter(function(x){return x.id!==id});saveData();go('customers');
}

/* ============ TAKEN ============ */
function rTasks(){
  var list=DATA.tasks.slice().sort(function(a,b){return (a.done-b.done)||(a.due||'').localeCompare(b.due||'')});
  main().innerHTML=
  '<div class="topbar"><div><h2>Taken</h2><div class="sub">'+DATA.tasks.filter(function(t){return !t.done}).length+' openstaand</div></div>'+
  '<button class="btn" onclick="mTask()">+ Nieuwe taak</button></div>'+
  '<div class="panelbox" style="padding:8px 12px">'+
  (list.length?'<div style="overflow-x:auto"><table><thead><tr><th></th><th>Taak</th><th>Klant</th><th>Deadline</th><th>Prioriteit</th><th></th></tr></thead><tbody>'+
   list.map(function(t){
     return '<tr style="cursor:default"><td><input type="checkbox" style="width:18px;height:18px;cursor:pointer" '+(t.done?'checked':'')+' onchange="toggleTask(\''+t.id+'\')"></td>'+
     '<td'+(t.done?' style="text-decoration:line-through;color:var(--muted)"':'')+'><b>'+esc(t.title)+'</b>'+(t.auto?' <span class="pill concept" style="font-size:.62rem">auto</span>':'')+(t.desc?'<br><span style="color:var(--muted);font-size:.8rem;white-space:pre-line">'+esc(t.desc)+'</span>':'')+'</td>'+
     '<td>'+(t.customerId?esc(custName(t.customerId)):', ')+'</td><td>'+fmtD(t.due)+'</td>'+
     '<td><span class="pill '+(t.prio==='hoog'?'hoog':'normaal')+'">'+esc(t.prio)+'</span></td>'+
     '<td><div class="rowactions"><button class="iconbtn del" onclick="delTask(\''+t.id+'\')">\uD83D\uDDD1</button></div></td></tr>';
   }).join('')+'</tbody></table></div>':'<div class="empty"><span class="big">\u2705</span>Geen taken, alles onder controle!</div>')+'</div>';
}
function mTask(){
  openM('Nieuwe taak',
  '<div class="fgroup"><label>Titel *</label><input id="t_title"></div>'+
  '<div class="fgroup"><label>Omschrijving</label><textarea id="t_desc"></textarea></div>'+
  '<div class="frow"><div class="fgroup"><label>Klant</label>'+custPicker('t_cust','')+'</div>'+
  '<div class="fgroup"><label>Deadline</label><input id="t_due" type="date"></div></div>'+
  '<div class="fgroup"><label>Prioriteit</label><select id="t_prio"><option>normaal</option><option>hoog</option></select></div>',
  '<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn" onclick="saveTask()">Opslaan</button>');
}
function saveTask(){
  var t=document.getElementById('t_title').value.trim();
  if(!t){toast('Titel is verplicht',true);return}
  DATA.tasks.push({id:nid('task'),title:t,desc:document.getElementById('t_desc').value.trim(),customerId:document.getElementById('t_cust').value,
    due:document.getElementById('t_due').value,prio:document.getElementById('t_prio').value,done:false});
  logAct('Taak toegevoegd: '+t);saveData();closeM();toast('Taak opgeslagen');go('tasks');
}
function toggleTask(id){var t=DATA.tasks.find(function(x){return x.id===id});t.done=!t.done;t.status=t.done?'klaar':'open';if(t.done)t.doneAt=today();saveData();go('tasks')}
function delTask(id){DATA.tasks=DATA.tasks.filter(function(x){return x.id!==id});saveData();go('tasks')}

/* ============ NOTITIES ============ */


/* ============ CATALOGUS (producten/diensten) ============ */
function rCatalog(){
  var list=DATA.products.slice();
  main().innerHTML=
  '<div class="topbar"><div><h2>Catalogus</h2><div class="sub">Herbruikbare diensten &amp; producten voor je offertes en facturen</div></div>'+
  '<button class="btn" onclick="mProduct()">+ Nieuw item</button></div>'+
  '<div class="panelbox" style="padding:8px 12px">'+
  (list.length?'<div style="overflow-x:auto"><table><thead><tr><th>Naam</th><th>Omschrijving</th><th>Prijs</th><th>Eenheid</th><th></th></tr></thead><tbody>'+
    list.map(function(p){return '<tr style="cursor:default"><td><b>'+esc(p.name)+'</b></td><td style="color:var(--muted)">'+esc(p.desc||'')+'</td><td>'+eur(p.price)+'</td><td style="color:var(--muted)">'+esc(p.unit||'stuk')+'</td>'+
    '<td><div class="rowactions"><button class="iconbtn" onclick="mProduct(\''+p.id+'\')">\u270E</button><button class="iconbtn del" onclick="delProduct(\''+p.id+'\')">\uD83D\uDDD1</button></div></td></tr>';}).join('')+
    '</tbody></table></div>':'<div class="empty"><span class="big">\uD83D\uDCE6</span>Nog geen items. Voeg je vaste diensten toe (bv. "Website basis", "Uur ontwikkeling") zodat je ze met \u00e9\u00e9n klik op een offerte zet.</div>')+'</div>';
}
function mProduct(id){
  var p=id?DATA.products.find(function(x){return x.id===id}):{name:'',desc:'',price:0,unit:'stuk'};
  openM(id?'Item bewerken':'Nieuw item',
    '<div class="fgroup"><label>Naam *</label><input id="p_name" value="'+esc(p.name)+'" placeholder="bv. Website basis"></div>'+
    '<div class="fgroup"><label>Omschrijving</label><input id="p_desc" value="'+esc(p.desc||'')+'" placeholder="korte omschrijving"></div>'+
    '<div class="frow"><div class="fgroup"><label>Prijs (excl. btw)</label><input id="p_price" type="number" step="0.01" value="'+(p.price||0)+'"></div>'+
    '<div class="fgroup"><label>Eenheid</label><input id="p_unit" value="'+esc(p.unit||'stuk')+'" placeholder="stuk, uur, maand"></div></div>',
    '<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn" onclick="saveProduct(\''+(id||'')+'\')">Opslaan</button>');
}
function saveProduct(id){
  var name=document.getElementById('p_name').value.trim();
  if(!name){toast('Geef een naam op',true);return}
  var o={name:name,desc:document.getElementById('p_desc').value.trim(),price:parseFloat(document.getElementById('p_price').value)||0,unit:document.getElementById('p_unit').value.trim()||'stuk'};
  if(id){Object.assign(DATA.products.find(function(x){return x.id===id}),o);}
  else{o.id=nid('prod');DATA.products.push(o);}
  saveData();closeM();rCatalog();toast('Item bewaard');
}
function delProduct(id){if(!confirm('Dit item verwijderen?'))return;DATA.products=DATA.products.filter(function(x){return x.id!==id});saveData();rCatalog();}


/* ============ AGENDA / AFSPRAKEN ============ */
var AGMONTH=null;
function rAgenda(){
  if(!AGMONTH){var n=new Date();AGMONTH={y:n.getFullYear(),m:n.getMonth()};}
  var y=AGMONTH.y,m=AGMONTH.m;
  var maanden=['januari','februari','maart','april','mei','juni','juli','augustus','september','oktober','november','december'];
  var first=new Date(y,m,1),start=(first.getDay()+6)%7,days=new Date(y,m+1,0).getDate();
  var today=new Date();var todayStr=today.getFullYear()+'-'+String(today.getMonth()+1).padStart(2,'0')+'-'+String(today.getDate()).padStart(2,'0');
  var appts=DATA.appointments.slice().sort(function(a,b){return (a.date+a.time).localeCompare(b.date+b.time)});
  function apptsOn(ds){return appts.filter(function(a){return a.date===ds});}
  var cells='';
  for(var i=0;i<start;i++)cells+='<div class="agcell empty"></div>';
  for(var d=1;d<=days;d++){
    var ds=y+'-'+String(m+1).padStart(2,'0')+'-'+String(d).padStart(2,'0');
    var da=apptsOn(ds);
    cells+='<div class="agcell'+(ds===todayStr?' today':'')+'" onclick="mAppt(null,\''+ds+'\')">'+
      '<div class="agday">'+d+'</div>'+
      da.slice(0,3).map(function(a){return '<div class="agchip" onclick="event.stopPropagation();mAppt(\''+a.id+'\')" title="'+esc(a.title)+'">'+esc(a.time||'')+' '+esc(a.title)+'</div>';}).join('')+
      (da.length>3?'<div class="agmore">+'+(da.length-3)+' meer</div>':'')+'</div>';
  }
  var upcoming=appts.filter(function(a){return a.date>=todayStr}).slice(0,6);
  main().innerHTML=
  '<div class="topbar"><div><h2>Agenda</h2><div class="sub">Je afspraken en planning</div></div>'+
  '<button class="btn" onclick="mAppt()">+ Afspraak</button></div>'+
  '<div class="agwrap"><div class="agcal panelbox">'+
  '<div class="aghead"><button class="iconbtn" onclick="agNav(-1)">\u2039</button><h3>'+maanden[m]+' '+y+'</h3><button class="iconbtn" onclick="agNav(1)">\u203A</button><button class="btn subtle sm" onclick="AGMONTH=null;rAgenda()">Vandaag</button></div>'+
  '<div class="aggrid aghdr">'+['ma','di','wo','do','vr','za','zo'].map(function(x){return '<div class="agdow">'+x+'</div>';}).join('')+'</div>'+
  '<div class="aggrid">'+cells+'</div></div>'+
  '<div class="agside panelbox"><h3>Komende afspraken</h3>'+
  (upcoming.length?upcoming.map(function(a){return '<div class="agitem" onclick="mAppt(\''+a.id+'\')"><div class="agitemd">'+fmtD(a.date)+(a.time?' \u00b7 '+esc(a.time):'')+'</div><div class="agitemt">'+esc(a.title)+'</div>'+(a.customerId?'<div class="agitemc">'+esc(custName(a.customerId))+'</div>':'')+'</div>';}).join(''):'<p class="empty" style="padding:16px">Geen komende afspraken.</p>')+
  '</div></div>';
}
function agNav(dir){AGMONTH.m+=dir;if(AGMONTH.m<0){AGMONTH.m=11;AGMONTH.y--;}if(AGMONTH.m>11){AGMONTH.m=0;AGMONTH.y++;}rAgenda();}
function mAppt(id,presetDate){
  var a=id?DATA.appointments.find(function(x){return x.id===id}):{title:'',date:presetDate||'',time:'',customerId:'',note:''};
  var custOpts='<option value="">,  geen klant , </option>'+DATA.customers.map(function(c){return '<option value="'+c.id+'"'+(a.customerId===c.id?' selected':'')+'>'+esc(c.name)+'</option>';}).join('');
  openM(id?'Afspraak bewerken':'Nieuwe afspraak',
    '<div class="fgroup"><label>Titel *</label><input id="a_title" value="'+esc(a.title)+'" placeholder="bv. Kennismaking bij klant"></div>'+
    '<div class="frow" style="grid-template-columns:1fr 1fr 1fr"><div class="fgroup"><label>Datum</label><input id="a_date" type="date" value="'+esc(a.date)+'"></div>'+
    '<div class="fgroup"><label>Tijd</label><input id="a_time" type="time" value="'+esc(a.time)+'"></div></div>'+
    '<div class="fgroup"><label>Klant</label><select id="a_cust">'+custOpts+'</select></div>'+
    '<div class="fgroup"><label>Notitie</label><textarea id="a_note">'+esc(a.note||'')+'</textarea></div>',
    (id?'<button class="btn subtle danger" onclick="delAppt(\''+id+'\')">Verwijderen</button>':'')+'<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn" onclick="saveAppt(\''+(id||'')+'\')">Opslaan</button>');
}
function saveAppt(id){
  var title=document.getElementById('a_title').value.trim();
  if(!title){toast('Geef een titel op',true);return}
  var o={title:title,date:document.getElementById('a_date').value,time:document.getElementById('a_time').value,customerId:document.getElementById('a_cust').value,note:document.getElementById('a_note').value.trim()};
  if(id){Object.assign(DATA.appointments.find(function(x){return x.id===id}),o);}
  else{o.id=nid('appt');DATA.appointments.push(o);logAct('Afspraak: '+title);}
  saveData();closeM();rAgenda();toast('Afspraak bewaard');
}
function delAppt(id){DATA.appointments=DATA.appointments.filter(function(x){return x.id!==id});saveData();closeM();rAgenda();}


/* ============ OFFERTES (aparte weergave) ============ */
function rQuotes(){
  var list=DATA.invoices.filter(function(iv){return iv.type==='offerte';}).sort(function(a,b){return (b.date||'').localeCompare(a.date||'');});
  main().innerHTML=
  '<div class="quote-hero"><div><img src="/assets/marleo-email-logo-20261209.png" alt="Marleo Tech"><h2>Offertes<span class="qcount">'+list.length+' totaal</span></h2></div>'+
  '<button class="btn" onclick="mInvoice();setTimeout(function(){var t=document.getElementById(\'i_type\');if(t){t.value=\'offerte\';if(t.onchange)t.onchange();}},120)">+ Nieuwe offerte</button></div>';
  var host=document.createElement('section');host.id='quote-list';main().append(host);
  host.innerHTML='<style>#quote-list article{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin:12px 0;padding:20px;border:1px solid var(--line);border-radius:16px;background:var(--panel)}#quote-list .qinfo{flex:1 1 270px;min-width:0;overflow-wrap:anywhere}#quote-list small{display:block;line-height:1.55;margin-top:5px}#quote-list .qbuttons{display:flex;gap:8px;flex-wrap:wrap}#quote-list button{min-height:44px}#quote-list .qstate{display:block;margin-top:8px;font-size:14px;font-weight:600}html[data-theme=dark] #quote-list .qstate{color:#ffb477}html[data-theme=dark] #quote-list .signed{color:#85edc9}@media(max-width:680px){#quote-list .qbuttons{width:100%}#quote-list button{flex:auto}#quote-list .primary{flex-basis:100%}}</style><p class="qintro">Controleer de offerte en kies ‘Laten tekenen’ om de persoonlijke link voor je klant te maken.</p>';
  if(!list.length)host.insertAdjacentHTML('beforeend','<p>Nog geen offertes. Kies Nieuwe offerte om te beginnen.</p>');
  list.forEach(function(iv){
    var card=document.createElement('article'),id=iv.id;
    card.innerHTML='<div class="qinfo"><span class="refno">'+esc(iv.ref)+'</span><b>'+esc(custName(iv.customerId))+'</b><small>'+fmtD(iv.date)+(iv.due?' · Geldig tot '+fmtD(iv.due):'')+'</small><span class="qstate"></span></div><strong>'+eur(invTot(iv))+'</strong><div class="qbuttons"></div>';
    var state=card.querySelector('.qstate');
    function status(){state.classList.toggle('signed',!!iv.signed);state.textContent=iv.signed?'Ondertekend door '+iv.signed.name+' · '+new Date(iv.signed.at).toLocaleString('nl-BE'):iv.offerToken?'Link aangemaakt · nog geen handtekening geregistreerd':'Nog geen ondertekenlink'}
    status();
    function action(label,fn,primary){var b=document.createElement('button');b.type='button';b.className='btn '+(primary?'primary':'subtle');b.textContent=label;b.onclick=async function(){if(b.disabled)return;b.disabled=true;try{await fn()}catch(err){toast(err.message,true)}finally{b.disabled=false;status()}};card.querySelector('.qbuttons').append(b)}
    action(iv.signed?'Getekende versie':'Laten tekenen',function(){return offerLink(id)},true);
    action('Openen',function(){vInvoice(id)});
    action('PDF',function(){invPdf(id)});
    if(!iv.signed)action('Bewerken',function(){mInvoice(id)});
    action('Naar factuur',function(){quoteToInvoice(id)});
    host.append(card)
  })
}
function quoteToInvoice(id){
  var q=DATA.invoices.find(function(x){return x.id===id});if(!q)return;
  if(window.HQBilling?.converted(q))return;
  if(!confirm('Deze offerte omzetten naar een factuur? De offerte blijft bestaan.'))return;
  var seq=(DATA.nseq=(typeof DATA.nseq==='number'?DATA.nseq:2026001)+1);
  var ref='FACT-'+new Date().getFullYear()+'-'+String(seq).slice(-4);
  var today=new Date();var ds=today.getFullYear()+'-'+String(today.getMonth()+1).padStart(2,'0')+'-'+String(today.getDate()).padStart(2,'0');
  var due=new Date(today.getTime()+14*864e5);var dds=due.getFullYear()+'-'+String(due.getMonth()+1).padStart(2,'0')+'-'+String(due.getDate()).padStart(2,'0');
  DATA.invoices.push({id:nid('inv'),mailPending:true,ref:ref,type:'factuur',lang:q.lang||'nl',customerId:q.customerId,date:ds,due:dds,status:'openstaand',lines:JSON.parse(JSON.stringify(q.lines)),note:'',yourref:q.yourref||''});
  logAct('Offerte '+q.ref+' omgezet naar factuur '+ref);
  saveData();toast('Factuur '+ref+' aangemaakt');go('invoices');
}


/* ============ TAKENBORD (kanban) ============ */
var BOARDCOLS=[['todo','Te doen'],['doing','Bezig'],['done','Klaar']];
function rBoard(){
  DATA.tasks.forEach(function(t){if(!t.col)t.col=t.done?'done':'todo';});
  main().innerHTML=
  '<div class="topbar"><div><h2>Takenbord</h2><div class="sub">Sleep taken tussen de kolommen</div></div>'+
  '<button class="btn" onclick="mTask()">+ Nieuwe taak</button></div>'+
  '<div class="kanban">'+BOARDCOLS.map(function(col){
    var items=DATA.tasks.filter(function(t){return (t.col||'todo')===col[0];});
    return '<div class="kcol" ondragover="event.preventDefault()" ondrop="boardDrop(event,\''+col[0]+'\')">'+
      '<div class="kcolh">'+col[1]+' <span class="kcount">'+items.length+'</span></div>'+
      items.map(function(t){return '<div class="kcard" draggable="true" ondragstart="boardDrag(event,\''+t.id+'\')" onclick="mTaskEdit(\''+t.id+'\')">'+
        '<div class="kcardt">'+esc(t.title)+'</div>'+
        (t.customerId?'<div class="kcardc">'+esc(custName(t.customerId))+'</div>':'')+
        (t.due?'<div class="kcardd">\uD83D\uDCC5 '+fmtD(t.due)+'</div>':'')+
        (t.prio==='hoog'?'<span class="kprio">hoog</span>':'')+'</div>';}).join('')+
      '</div>';
  }).join('')+'</div>';
}
var _dragId=null;
function boardDrag(e,id){_dragId=id;e.dataTransfer.effectAllowed='move';}
function boardDrop(e,col){e.preventDefault();if(!_dragId)return;var t=DATA.tasks.find(function(x){return x.id===_dragId;});if(t){t.col=col;t.done=(col==='done');saveData();rBoard();}_dragId=null;}
function mTaskEdit(id){/* kaart-klik: geen edit-modal beschikbaar, laat sleep-actie primair */}

/* ============ TIJDREGISTRATIE ============ */
function rTimetrack(){
  var logs=DATA.timelogs.slice().sort(function(a,b){return (b.date||'').localeCompare(a.date||'');});
  var totMin=logs.reduce(function(s,l){return s+(l.minutes||0);},0);
  var byC={};logs.forEach(function(l){var k=l.customerId||'_';byC[k]=(byC[k]||0)+(l.minutes||0);});
  function hm(min){return Math.floor(min/60)+'u '+(min%60)+'m';}
  main().innerHTML=
  '<div class="topbar"><div><h2>Tijdregistratie</h2><div class="sub">Totaal geregistreerd: '+hm(totMin)+'</div></div>'+
  '<button class="btn" onclick="mTimelog()">+ Uren loggen</button></div>'+
  (Object.keys(byC).length?'<div class="statgrid">'+Object.keys(byC).map(function(k){return '<div class="statcard"><div class="statlabel">'+(k==='_'?'Zonder klant':esc(custName(k)))+'</div><div class="statnum">'+hm(byC[k])+'</div></div>';}).join('')+'</div>':'')+
  '<div class="panelbox" style="padding:8px 12px;margin-top:14px">'+
  (logs.length?'<div style="overflow-x:auto"><table><thead><tr><th>Datum</th><th>Klant</th><th>Omschrijving</th><th>Duur</th><th></th></tr></thead><tbody>'+
    logs.map(function(l){return '<tr style="cursor:default"><td>'+fmtD(l.date)+'</td><td>'+(l.customerId?esc(custName(l.customerId)):'\u2014')+'</td><td>'+esc(l.desc||'')+'</td><td>'+hm(l.minutes||0)+'</td>'+
    '<td><div class="rowactions"><button class="iconbtn del" onclick="delTimelog(\''+l.id+'\')">\uD83D\uDDD1</button></div></td></tr>';}).join('')+
    '</tbody></table></div>':'<div class="empty"><span class="big">\u23F1\uFE0F</span>Nog geen uren geregistreerd.</div>')+'</div>';
}
function mTimelog(){
  var today=new Date();var ds=today.getFullYear()+'-'+String(today.getMonth()+1).padStart(2,'0')+'-'+String(today.getDate()).padStart(2,'0');
  var custOpts='<option value="">\u2014 geen klant \u2014</option>'+DATA.customers.map(function(c){return '<option value="'+c.id+'">'+esc(c.name)+'</option>';}).join('');
  openM('Uren loggen',
    '<div class="frow"><div class="fgroup"><label>Datum</label><input id="tl_date" type="date" value="'+ds+'"></div>'+
    '<div class="fgroup"><label>Duur (minuten)</label><input id="tl_min" type="number" step="15" value="60"></div></div>'+
    '<div class="fgroup"><label>Klant</label><select id="tl_cust">'+custOpts+'</select></div>'+
    '<div class="fgroup"><label>Omschrijving</label><input id="tl_desc" placeholder="waaraan gewerkt?"></div>',
    '<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn" onclick="saveTimelog()">Opslaan</button>');
}
function saveTimelog(){
  var min=parseInt(document.getElementById('tl_min').value)||0;
  if(min<=0){toast('Geef een geldige duur op',true);return}
  DATA.timelogs.push({id:nid('tl'),date:document.getElementById('tl_date').value,minutes:min,customerId:document.getElementById('tl_cust').value,desc:document.getElementById('tl_desc').value.trim()});
  saveData();closeM();rTimetrack();toast('Uren geregistreerd');
}
function delTimelog(id){DATA.timelogs=DATA.timelogs.filter(function(x){return x.id!==id});saveData();rTimetrack();}

/* ============ E-MAILSJABLONEN ============ */
var DEFAULT_TEMPLATES=[
  {id:'tpl-eerste',name:'1. Eerste contact (na WhatsApp of Leadfinder)',subject:'Een website voor {bedrijf}?',body:'Dag {naam},\n\nIk ben Giannis van Marleo, webbureau uit Nevele. Ik zocht {bedrijf} op en zag dat jullie nog geen (goede) website hebben, terwijl jullie duidelijk goed bezig zijn.\n\nMijn aanbod is simpel: een professionele website op maat voor €279 excl. btw, eenmalig. Alles inbegrepen, geen abonnement, klaar binnen de week en 100% jullie eigendom.\n\nWil je vrijblijvend een voorbeeld zien? Dan maak ik dat gratis, zodat je kan beoordelen of het iets voor jullie is.\n\nMet vriendelijke groeten,\nGiannis Baert\nMarleo · marleo.tech · 0456 92 00 25 · giannis@marleo.tech'},
  {id:'tpl-demo',name:'2. Demo klaar',subject:'Jullie voorbeeldsite staat klaar',body:'Dag {naam},\n\nZoals beloofd: hier is een voorbeeld van hoe de website van {bedrijf} eruit kan zien:\n{link}\n\nBekijk hem gerust op je telefoon, daar komen de meeste bezoekers vandaan. Alles is nog aanpasbaar: teksten, foto\'s, kleuren.\n\nBevalt het? Dan werk ik hem volledig af voor €279 excl. btw. Je betaalt 50% bij de start en 50% bij oplevering.\n\nIk hoor graag wat je ervan vindt.\n\nGiannis · Marleo · 0456 92 00 25'},
  {id:'tpl-offerte',name:'3. Offerte verstuurd',subject:'Offerte {ref} voor {bedrijf}',body:'Dag {naam},\n\nIn bijlage vind je de offerte {ref} voor jullie website.\n\nKort samengevat:\n• Website op maat, volledig afgewerkt en mobielvriendelijk\n• Inbegrepen: beveiliging, SSL, contactformulier, SEO-basis en Google-profiel\n• Betaling: 50% bij start, 50% bij oplevering\n• Geen abonnement, de site is van jullie\n\nAkkoord? Antwoord gewoon met "ok" op deze mail, dan ontvang je de voorschotfactuur en start ik meteen.\n\nGiannis Baert\nMarleo · marleo.tech · giannis@marleo.tech'},
  {id:'tpl-opvolg',name:'4. Offerte opvolgen (na 3 dagen)',subject:'Nog vragen over offerte {ref}?',body:'Dag {naam},\n\nEen paar dagen geleden stuurde ik de offerte voor de website van {bedrijf}. Ik wilde even polsen of alles duidelijk is, of dat er nog vragen zijn.\n\nGeen haast, maar als je wil starten, dan kan de site er volgende week al staan.\n\nGiannis · Marleo · 0456 92 00 25'},
  {id:'tpl-start',name:'5. Voorschot ontvangen, we starten',subject:'Bedankt! We starten met jullie website',body:'Dag {naam},\n\nBedankt voor de betaling van voorschotfactuur {ref}. Ik start meteen.\n\nOm snel te kunnen werken heb ik dit nodig (mag gewoon via WhatsApp):\n• Logo, als jullie er een hebben\n• Een tiental foto\'s van de zaak, het team of het werk\n• Openingsuren, adres, telefoon en e-mail zoals ze op de site moeten\n• Kort: wat doen jullie, voor wie, en waarom kiezen klanten voor jullie?\n• Links naar Facebook/Instagram als die er zijn\n\nHeb je geen teksten? Geen probleem, die schrijf ik op basis van een kort gesprek.\n\nGiannis · Marleo · giannis@marleo.tech'},
  {id:'tpl-oplevering',name:'6. Website opgeleverd',subject:'Jullie website staat online 🎉',body:'Dag {naam},\n\nDe website van {bedrijf} staat online: {link}\n\nWat er in orde is:\n• Werkt op telefoon, tablet en computer\n• Beveiligd met SSL (slotje in de browser)\n• Contactformulier komt bij jullie in de mailbox\n• Aangemeld bij Google, de site verschijnt de komende dagen in de zoekresultaten\n\nIn de bijlage vind je de eindfactuur {ref} en enkele tips om beter gevonden te worden.\n\nBetaal bij voorkeur via een instantoverschrijving met {ref} als mededeling. Zo kan ons systeem je betaling snel en automatisch aan de factuur koppelen.\n\nMerk je iets dat niet klopt? Laat het weten, kleine aanpassingen doe ik gratis.\n\nVeel succes ermee!\nGiannis · Marleo · 0456 92 00 25'},
  {id:'tpl-review',name:'7. Review vragen (1 week na oplevering)',subject:'Mag ik je iets vragen?',body:'Dag {naam},\n\nJullie site draait nu een week. Ik hoop dat jullie er blij mee zijn!\n\nMag ik je om een kleine gunst vragen? Een korte Google-review helpt mij enorm om andere ondernemers te bereiken. Het duurt 1 minuut:\n{reviewlink}\n\nEn omgekeerd: wil je dat klanten jullie ook reviews geven? Dan help ik je graag met een Google-profiel en een reviewkaartje voor aan de kassa.\n\nBedankt!\nGiannis · Marleo'},
  {id:'tpl-herinner1',name:'8. Betalingsherinnering (vriendelijk)',subject:'Herinnering: factuur {ref}',body:'Dag {naam},\n\nEven een vriendelijke herinnering: factuur {ref} van {bedrag} stond te betalen op {vervaldatum}. Misschien is ze aan je aandacht ontsnapt.\n\nBetaal bij voorkeur via een instantoverschrijving op BE90 9675 5953 1732 met {ref} als mededeling. Zo kan ons systeem je betaling snel en automatisch aan de factuur koppelen.\n\nAl betaald? Dan mag je dit bericht negeren.\n\nBedankt!\nGiannis · Marleo'},
  {id:'tpl-herinner2',name:'9. Betalingsherinnering (dringend)',subject:'Tweede herinnering: factuur {ref}',body:'Dag {naam},\n\nFactuur {ref} van {bedrag} is intussen meer dan twee weken vervallen. Mag ik vragen om ze deze week in orde te brengen?\n\nBetaal bij voorkeur via een instantoverschrijving op BE90 9675 5953 1732 met {ref} als mededeling. Zo kan ons systeem je betaling snel en automatisch aan de factuur koppelen.\n\nIs er een reden waarom ze nog openstaat? Laat het gerust weten, dan zoeken we samen een oplossing.\n\nGiannis Baert · Marleo · 0456 92 00 25'},
  {id:'tpl-seo',name:'10. SEO-pakket voorstellen',subject:'Beter gevonden worden in Google',body:'Dag {naam},\n\nJullie website staat online, maar gevonden worden in Google is een tweede stap. Daarvoor heb ik drie eenmalige pakketten, geen abonnement:\n\n• SEO-start, €89 excl. btw: Google Bedrijfsprofiel optimaliseren, juiste titels en beschrijvingen, aanmelding bij Google, snelheidscheck.\n• SEO-plus, €149 excl. btw: alles van start + 3 geoptimaliseerde teksten, vermeldingen in lokale gidsen en een reviewkaartje met QR-code.\n• SEO-compleet, €249 excl. btw: alles van plus + 6 extra teksten, Google-advertentie opgezet en een rapport na 60 dagen.\n\nAlle prijzen zijn exclusief btw.\n\nIn bijlage een korte uitleg wat SEO precies is en wat je ervan mag verwachten.\n\nInteresse? Dan start ik deze week nog.\n\nGiannis · Marleo · giannis@marleo.tech'},
  {id:'tpl-it1',name:'11. IT & security: eerste contact (B2B)',subject:'Korte security-check van {bedrijf}',body:'Beste,\n\nIk ben Giannis Baert van Marleo, IT- en securitypartner voor kmo\'s in Oost- en West-Vlaanderen.\n\nBij een korte, publieke check van jullie domein viel me op dat de e-mailbeveiliging (SPF/DMARC) niet volledig is ingesteld. Concreet: iemand kan mails versturen die van {bedrijf} lijken te komen, naar jullie klanten of leveranciers. Zo verliezen kmo\'s vandaag het vaakst geld: valse facturen en gewijzigde rekeningnummers.\n\nIk zet dit graag gratis en vrijblijvend voor jullie op een rijtje in een security-check van 30 minuten, met concrete stappen. Geen verkooppraatje.\n\nPast een kort gesprek deze of volgende week?\n\nMet vriendelijke groeten,\nGiannis Baert\nMarleo \u00b7 IT, cloud & security\ngiannis@marleo.tech \u00b7 0456 92 00 25'},
  {id:'tpl-it2',name:'12. IT & security: opvolging (B2B)',subject:'Opvolging: korte security-check van {bedrijf}',body:'Beste,\n\nVorige week stuurde ik jullie een bericht over de e-mailbeveiliging van {bedrijf}. Ik begrijp dat het druk is, dus heel kort:\n\n\u2022 Het probleem: jullie domein is vervalsbaar voor phishing.\n\u2022 De oplossing: een halve dag werk, eenmalig, geen abonnement.\n\u2022 De eerste stap: een gratis check van 30 minuten.\n\nZal ik een voorstel van datum doen?\n\nMet vriendelijke groeten,\nGiannis Baert \u00b7 Marleo \u00b7 0456 92 00 25'},
  {id:'tpl-it3',name:'13. IT & security: na de gratis check (B2B)',subject:'Bevindingen security-check {bedrijf}',body:'Beste,\n\nBedankt voor het gesprek. Zoals afgesproken de samenvatting van de check:\n\n{bevindingen}\n\nMijn voorstel om dit aan te pakken vind je in bijlage (offerte {ref}). Vaste prijs, geen abonnement, en ik voer het uit buiten de kantooruren zodat jullie er niets van merken.\n\nAkkoord? Dan plan ik het in en ontvangen jullie de voorschotfactuur.\n\nMet vriendelijke groeten,\nGiannis Baert \u00b7 Marleo \u00b7 giannis@marleo.tech'}
];

function rEmails(){
  if(!DATA.emailtemplates.length||DATA.emailtemplates.some(function(t){return t.id==='tpl-welkom'})){var own=DATA.emailtemplates.filter(function(t){return String(t.id).indexOf('tpl-')!==0});DATA.emailtemplates=JSON.parse(JSON.stringify(DEFAULT_TEMPLATES)).concat(own);saveData();}
  var list=DATA.emailtemplates;
  main().innerHTML=
  '<div class="topbar"><div><h2>E-mailsjablonen</h2><div class="sub">Kies een sjabloon, selecteer een ontvanger en verstuur vanuit HQ</div></div>'+
  '<button class="btn" onclick="mTemplate()">+ Nieuw sjabloon</button></div>'+
  '<div class="tplgrid">'+list.map(function(t){return '<div class="tplcard"><div class="tplh"><b>'+esc(t.name)+'</b><div class="rowactions"><button class="iconbtn" onclick="mTemplate(\''+t.id+'\')">\u270E</button><button class="iconbtn del" onclick="delTemplate(\''+t.id+'\')">\uD83D\uDDD1</button></div></div>'+
    '<div class="tplsub">'+esc(t.subject)+'</div>'+
    '<pre class="tplbody">'+esc(t.body)+'</pre>'+
    '<div style="display:flex;gap:8px"><button class="btn sm" onclick="useTemplate(\''+t.id+'\')">E-mail versturen</button><button class="btn subtle sm" onclick="copyTemplate(\''+t.id+'\')">\uD83D\uDCCB Kopieer</button></div></div>';}).join('')+'</div>';
}
function mTemplate(id){
  var t=id?DATA.emailtemplates.find(function(x){return x.id===id}):{name:'',subject:'',body:''};
  openM(id?'Sjabloon bewerken':'Nieuw sjabloon',
    '<div class="fgroup"><label>Naam *</label><input id="tpl_name" value="'+esc(t.name)+'"></div>'+
    '<div class="fgroup"><label>Onderwerp</label><input id="tpl_subject" value="'+esc(t.subject)+'"></div>'+
    '<div class="fgroup"><label>Bericht</label><textarea id="tpl_body" style="min-height:160px">'+esc(t.body)+'</textarea></div>',
    (id?'<button class="btn subtle danger" onclick="delTemplate(\''+id+'\')">Verwijderen</button>':'')+'<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn" onclick="saveTemplate(\''+(id||'')+'\')">Opslaan</button>');
}
function saveTemplate(id){
  var name=document.getElementById('tpl_name').value.trim();
  if(!name){toast('Geef een naam op',true);return}
  var o={name:name,subject:document.getElementById('tpl_subject').value.trim(),body:document.getElementById('tpl_body').value};
  if(id){Object.assign(DATA.emailtemplates.find(function(x){return x.id===id}),o);}
  else{o.id=nid('tpl');DATA.emailtemplates.push(o);}
  saveData();closeM();rEmails();toast('Sjabloon bewaard');
}
function delTemplate(id){if(!confirm('Dit sjabloon verwijderen?'))return;DATA.emailtemplates=DATA.emailtemplates.filter(function(x){return x.id!==id});saveData();closeM&&closeM();rEmails();}
function copyTemplate(id){var t=DATA.emailtemplates.find(function(x){return x.id===id});if(!t)return;var txt='Onderwerp: '+t.subject+'\n\n'+t.body;if(navigator.clipboard){navigator.clipboard.writeText(txt).then(function(){toast('Gekopieerd naar klembord');},function(){toast('Kopi\u00ebren mislukt',true);});}else{toast('Kopi\u00ebren niet ondersteund',true);}}


/* ============ MELDINGEN (afspraken + taken) ============ */
var NOTIF_SEEN={};
function initNotifs(){
  // vraag toestemming (1x)
  if('Notification' in window && Notification.permission==='default'){
    // niet meteen bij load; toon een subtiele knop in de UI (zie notifBanner)
  }
  // check elke 60s
  checkNotifs();
  setInterval(checkNotifs,60000);
}
function testSWNotif(){
  // test of de service worker ZELF een melding kan tonen (isoleert push-aflevering van worker-probleem)
  try{
    var w = (window.parent && window.parent!==window) ? window.parent : window;
    if(!('serviceWorker' in w.navigator)){ toast('Geen service worker op dit toestel',true); return; }
    w.navigator.serviceWorker.ready.then(function(reg){
      // methode 1: rechtstreeks via registration.showNotification
      if(reg && reg.showNotification){
        reg.showNotification('Marleo directe test', {
          body: 'Als je DIT ziet, werkt de melding-weergave. Dan ligt het aan de push-aflevering.',
          tag: 'marleo-directtest-'+Date.now(),
          data: { url: './?app=1' }
        }).then(function(){ toast('Testmelding verstuurd via worker'); }).catch(function(e){ toast('Worker-fout: '+e.message,true); });
      }
      // methode 2: ook via postMessage (voor het geval showNotification hier niet mag)
      if(reg && reg.active){ reg.active.postMessage({type:'MARLEO_TEST_NOTIF'}); }
    }).catch(function(e){ toast('Worker niet klaar: '+e.message,true); });
  }catch(e){ toast('Fout: '+e.message,true); }
}
function askNotifPermission(){
  if(!('Notification' in window)){toast('Meldingen niet ondersteund op dit toestel',true);return;}
  var topw=window.parent||window;
  var enableFn=(topw!==window && typeof topw.marleoEnablePush==='function')?topw.marleoEnablePush:(typeof window.marleoEnablePush==='function'?window.marleoEnablePush:null);
  if(!enableFn){
    // geen OneSignal beschikbaar: val terug op alleen in-app meldingen
    Notification.requestPermission().then(function(perm){
      if(perm==='granted'){toast('Meldingen ingeschakeld \u2713');DATA.settings.notifsOn=true;saveData();checkNotifs();}
      else{toast('Meldingen geweigerd',true);}
    });
    return;
  }
  // Roep de volledige push-flow aan (native prompt + OneSignal). Dit MOET direct vanuit de tik lopen.
  toast('Meldingen instellen...');
  var res=enableFn();
  // enableFn is async; toon het log-venster als het klaar is (of na max 12s)
  function toonLog(){
    try{
      var log=(topw&&typeof topw.marleoPushLog==='function')?topw.marleoPushLog():'(geen log)';
      var okGelukt=/GELUKT/i.test(log);
      if(okGelukt){DATA.settings.notifsOn=true;saveData();checkNotifs();}
      openM('Meldingen - status',
        '<div style="line-height:1.6"><p><b>'+(okGelukt?'\u2705 Gelukt!':'Status:')+'</b></p>'+
        '<div style="background:var(--bg2);border:1px solid var(--line);border-radius:10px;padding:12px;font-family:monospace;font-size:.8rem;word-break:break-word;white-space:pre-wrap">'+esc(String(log))+'</div>'+
        (okGelukt?'<p style="margin-top:12px;color:#22C55E;font-size:.85rem">Je ontvangt nu meldingen, ook als de app dicht is.</p>':'<p style="margin-top:12px;color:var(--muted);font-size:.85rem">Werkt het niet? Maak een screenshot van deze tekst en stuur ze door.</p>')+'</div>',
        '<button class="btn" onclick="closeM()">OK</button>');
    }catch(e){}
  }
  if(res && typeof res.then==='function'){ res.then(function(){setTimeout(toonLog,500);}); }
  else { setTimeout(toonLog,9000); }
}
function notifShow(title,body,tag){
  // Tasks stay in the task list; no repeated toast, sound or desktop alert.
  if(/^(task-|taskoverdue-)/.test(String(tag||'')))return;
  if(NOTIF_SEEN[tag])return;
  NOTIF_SEEN[tag]=Date.now();
  // in-app toast altijd
  toast(title+' \u2013 '+body);
  // systeemmelding indien toegestaan
  try{
    if('Notification' in window && Notification.permission==='granted'){
      var n=new Notification(title,{body:body,tag:tag,icon:MARLEO_ICON,badge:MARLEO_ICON});
      n.onclick=function(){window.focus();n.close();};
    }
  }catch(e){}
  // geluidje
  try{ notifBeep(); }catch(e){}
}
function notifBeep(){
  var ctx=new (window.AudioContext||window.webkitAudioContext)();
  var o=ctx.createOscillator(),g=ctx.createGain();
  o.connect(g);g.connect(ctx.destination);
  o.frequency.value=880;o.type='sine';
  g.gain.setValueAtTime(0.0001,ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.15,ctx.currentTime+0.02);
  g.gain.exponentialRampToValueAtTime(0.0001,ctx.currentTime+0.4);
  o.start();o.stop(ctx.currentTime+0.4);
}
function checkNotifs(){
  if(SESSION&&SESSION.role!=='admin')return;
  var now=new Date();
  var todayStr=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');
  var lead=(DATA.settings&&DATA.settings.notifLead)||30; // minuten vooraf
  // afspraken vandaag binnen 'lead' minuten
  (DATA.appointments||[]).forEach(function(a){
    if(a.date!==todayStr||!a.time)return;
    var parts=a.time.split(':');
    var at=new Date(now.getFullYear(),now.getMonth(),now.getDate(),parseInt(parts[0]),parseInt(parts[1]));
    var diffMin=(at-now)/60000;
    if(diffMin>0 && diffMin<=lead){
      notifShow('Afspraak binnenkort',a.title+' om '+a.time+(a.customerId?' ('+custName(a.customerId)+')':''),'appt-'+a.id+'-'+todayStr);
    }
  });
  // taken die vandaag vervallen (1x per dag melden, 's ochtends bij openen)
  (DATA.tasks||[]).forEach(function(t){
    if(t.done||!t.due)return;
    if(t.due===todayStr){
      notifShow('Taak vervalt vandaag',t.title,'task-'+t.id+'-'+todayStr);
    } else if(t.due<todayStr){
      notifShow('Taak is te laat',t.title+' (deadline '+fmtD(t.due)+')','taskoverdue-'+t.id+'-'+todayStr);
    }
  });
}
var MARLEO_ICON='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="%2308080E"/><path d="M50 18 L76 33 L76 63 L50 78 L24 63 L24 33 Z" fill="none" stroke="%23E91E7B" stroke-width="5"/></svg>');

/* ============ DOCUMENTEN / DIENSTENBROCHURES ============ */
var MARLEO_DIENSTEN=[
  {id:'managed-it',icon:'\uD83D\uDEE0\uFE0F',titel:'Managed IT & Support',pitch:'Uw volledige IT-omgeving beheerd en bewaakt, zodat u zich op uw zaak kunt richten.',
   intro:'Bij Marleo nemen we uw volledige IT uit handen. Geen zorgen meer over updates, back-ups of storingen, wij houden alles draaiend en grijpen in nog voor u het merkt.',
   punten:[['Proactieve monitoring','We bewaken uw systemen 24/7 en lossen problemen op voor ze uw werk verstoren.'],
     ['Snelle helpdesk','E\u00e9n aanspreekpunt voor al uw IT-vragen, met korte reactietijden en heldere taal.'],
     ['Onderhoud & updates','Beveiligingsupdates, back-ups en onderhoud gebeuren automatisch en op de achtergrond.'],
     ['Vaste maandprijs','Voorspelbare kosten per gebruiker, zonder verrassingen achteraf.']],
   slot:'Klaar om uw IT zorgeloos te maken? Vraag een gratis IT-doorlichting aan.'},
  {id:'cloud-365',icon:'\u2601\uFE0F',titel:'Cloud & Microsoft 365',pitch:'Werk veilig samen, waar en wanneer u wilt, met een cloud die met u meegroeit.',
   intro:'We brengen uw bestanden, e-mail en samenwerking naar de cloud met Microsoft 365. Altijd de laatste versie, altijd en overal toegankelijk, en veilig opgeslagen.',
   punten:[['Microsoft 365 op maat','Van e-mail en Teams tot SharePoint, ingericht zoals uw team werkt.'],
     ['Veilige migratie','We verhuizen uw data zonder gegevensverlies en zonder stilstand van uw zaak.'],
     ['Samenwerken zonder grenzen','Documenten delen en samen bewerken, op kantoor of onderweg.'],
     ['Automatische back-up','Uw cloudgegevens worden apart bewaard, zodat u nooit iets kwijt bent.']],
   slot:'Wilt u overstappen naar de cloud? We begeleiden u van A tot Z.'},
  {id:'cybersecurity',icon:'\uD83D\uDD10',titel:'Cybersecurity',pitch:'Bescherm uw bedrijf tegen digitale dreigingen met beveiliging die past bij een KMO.',
   intro:'Cyberaanvallen treffen niet alleen grote bedrijven. Marleo beveiligt uw systemen, data en medewerkers met maatregelen die betaalbaar en begrijpelijk zijn.',
   punten:[['Beveiligingsaudit','We brengen uw kwetsbaarheden in kaart en maken een helder actieplan.'],
     ['Bescherming tegen dreigingen','Antivirus, firewalls en e-mailbeveiliging die echt werken.'],
     ['Bewustzijn bij uw team','We trainen uw medewerkers om phishing en oplichting te herkennen.'],
     ['Herstelplan','Mocht er toch iets gebeuren, dan bent u snel weer online dankzij een duidelijk noodplan.']],
   slot:'Benieuwd hoe veilig u vandaag bent? Vraag een gratis beveiligingsscan aan.'},
  {id:'web-dev',icon:'\uD83D\uDCBB',titel:'Web & Development',pitch:'Websites en toepassingen op maat die er professioneel uitzien en gewoon werken.',
   intro:'Van een verzorgde bedrijfswebsite tot maatwerk-software: Marleo bouwt digitale oplossingen die uw zaak vooruithelpen, met oog voor design en gebruiksgemak.',
   punten:[['Websites op maat','Snelle, moderne websites die op elk scherm werken en klanten overtuigen.'],
     ['Maatwerk-toepassingen','Software die exact doet wat uw bedrijf nodig heeft, geen overbodige franjes.'],
     ['Onderhoud & hosting','We houden uw website veilig, snel en up-to-date, zodat u er niet naar hoeft om te kijken.'],
     ['Zichtbaar online','Van vindbaarheid in Google tot een vlotte gebruikerservaring, we denken met u mee.']],
   slot:'Een idee voor een website of toepassing? Laten we het samen uitwerken.'}
];

function rDocuments(){
  main().innerHTML=
  '<div class="topbar"><div><h2>Documenten</h2><div class="sub">Dienstenbrochures in de Marleo-huisstijl, klaar om te delen met prospects en klanten</div></div></div>'+  '<div class="panelbox"><h3>\ud83d\udcd8 Uitleg voor klanten</h3><div class="hint" style="margin-bottom:12px">Korte, begrijpelijke PDF\'s die je meestuurt met een offerte of na oplevering. Staan online op marleo.tech/docs/, dus je kan ook gewoon de link doorsturen.</div><div class="docgrid">'+'<div class="doccard"><div class="docicon">\ud83d\udd0d</div><h3>Wat is SEO?</h3><p>Gevonden worden in Google, in gewone taal, met je drie eenmalige SEO-pakketten.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn sm" href="https://marleo.tech/docs/marleo-uitleg-seo.pdf" target="_blank">Open PDF</a><button class="btn sm subtle" onclick="navigator.clipboard.writeText(\'https://marleo.tech/docs/marleo-uitleg-seo.pdf\');toast(\'Link gekopieerd\')">Kopieer link</button></div></div>'+'<div class="doccard"><div class="docicon">\ud83d\udccd</div><h3>Google Bedrijfsprofiel</h3><p>Aanmaken, verifi\u00ebren, reviews vragen en beantwoorden.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn sm" href="https://marleo.tech/docs/marleo-uitleg-google-bedrijfsprofiel.pdf" target="_blank">Open PDF</a><button class="btn sm subtle" onclick="navigator.clipboard.writeText(\'https://marleo.tech/docs/marleo-uitleg-google-bedrijfsprofiel.pdf\');toast(\'Link gekopieerd\')">Kopieer link</button></div></div>'+'<div class="doccard"><div class="docicon">\ud83e\udde9</div><h3>Zo verloopt een websiteproject</h3><p>Van gratis voorbeeld tot online in 6 stappen, 50/50-betaling, wat inbegrepen is.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn sm" href="https://marleo.tech/docs/marleo-uitleg-werkwijze-website.pdf" target="_blank">Open PDF</a><button class="btn sm subtle" onclick="navigator.clipboard.writeText(\'https://marleo.tech/docs/marleo-uitleg-werkwijze-website.pdf\');toast(\'Link gekopieerd\')">Kopieer link</button></div></div>'+'<div class="doccard"><div class="docicon">\ud83c\udf10</div><h3>Domein, hosting en e-mail</h3><p>Wat is wat, wat kost het, en de veelgestelde vragen.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn sm" href="https://marleo.tech/docs/marleo-uitleg-domein-hosting-email.pdf" target="_blank">Open PDF</a><button class="btn sm subtle" onclick="navigator.clipboard.writeText(\'https://marleo.tech/docs/marleo-uitleg-domein-hosting-email.pdf\');toast(\'Link gekopieerd\')">Kopieer link</button></div></div>'+'<div class="doccard"><div class="docicon">\ud83d\ude80</div><h3>Je website is online. En nu?</h3><p>Acht acties voor de eerste 30 dagen na oplevering.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn sm" href="https://marleo.tech/docs/marleo-uitleg-na-oplevering.pdf" target="_blank">Open PDF</a><button class="btn sm subtle" onclick="navigator.clipboard.writeText(\'https://marleo.tech/docs/marleo-uitleg-na-oplevering.pdf\');toast(\'Link gekopieerd\')">Kopieer link</button></div></div>'+'</div></div>'+
  '<h3 style="margin:18px 0 10px">Dienstenbrochures</h3>'+
  '<div class="hint" style="margin-bottom:16px">Elke brochure opent als een verzorgde PDF die je kunt opslaan, printen of meemailen. Handig als bijlage bij een offerte of om achter te laten na een gesprek.</div>'+
  '<div class="docgrid">'+
  MARLEO_DIENSTEN.map(function(d){
    return '<div class="doccard"><div class="docicon">'+d.icon+'</div>'+
    '<h3>'+esc(d.titel)+'</h3><p>'+esc(d.pitch)+'</p>'+
    '<div style="display:flex;gap:8px;margin-top:14px"><button class="btn sm" onclick="dienstPdf(\''+d.id+'\')">\uD83D\uDCC4 Open brochure</button></div></div>';
  }).join('')+
  '</div>'+
  '<div class="panelbox" style="margin-top:18px"><h3>\uD83D\uDCE6 Alles-in-\u00e9\u00e9n</h3>'+
  '<p class="hint" style="margin-bottom:12px">Wil je alle diensten in \u00e9\u00e9n document? Open de volledige dienstenfolder met alle vier de diensten na elkaar.</p>'+
  '<button class="btn" onclick="dienstPdf(\'alles\')">\uD83D\uDCC4 Volledige dienstenfolder</button></div>';
}

function dienstBrochureHTML(d,co){
  return '<div class="brochure">'+
    '<div class="bhead"><div class="blogo"><img src="'+MarleoPDF.wordmark+'" width="248" height="51" alt="marleo.tech" style="display:block;width:248px;height:auto"></div>'+
    '<div class="btag">'+esc(co.website||'marleo.tech')+'</div></div>'+
    '<div class="bhero"><div class="bicon">'+d.icon+'</div><h1>'+esc(d.titel)+'</h1><p class="bpitch">'+esc(d.pitch)+'</p></div>'+
    '<p class="bintro">'+esc(d.intro)+'</p>'+
    '<div class="bpunten">'+d.punten.map(function(p){return '<div class="bpunt"><div class="bpt">'+esc(p[0])+'</div><div class="bpd">'+esc(p[1])+'</div></div>';}).join('')+'</div>'+
    '<div class="bcta"><div class="bctatext">'+esc(d.slot)+'</div><div class="bctacontact">'+esc(co.email||'info@marleo.tech')+(co.phone?'  \u00b7  '+esc(co.phone):'')+'</div></div>'+
  '</div>';
}

function dienstPdf(which){
  var co=coCfg();
  var lijst=which==='alles'?MARLEO_DIENSTEN:MARLEO_DIENSTEN.filter(function(d){return d.id===which});
  if(!lijst.length)return;
  var css='@page{size:A4;margin:0}*{margin:0;padding:0;box-sizing:border-box}'+
  'body{-webkit-print-color-adjust:exact;print-color-adjust:exact;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#F4F4F8;background:#08080E}'+
  '.brochure{width:210mm;min-height:297mm;padding:22mm 20mm;background:#08080E;position:relative;overflow:hidden;page-break-after:always}'+
  '.brochure:last-child{page-break-after:auto}'+
  '.bhead{display:flex;justify-content:space-between;align-items:center;padding-bottom:20px;border-bottom:1px solid rgba(255,255,255,.1);margin-bottom:44px}'+
  '.blogo{display:flex;align-items:center;gap:12px}.bword{font-size:22px;font-weight:800;letter-spacing:-.5px}'+
  '.btag{font-family:monospace;font-size:12px;color:#9C9CB2;letter-spacing:.1em}'+
  '.bhero{margin-bottom:36px}.bicon{font-size:52px;margin-bottom:18px}'+
  '.bhero h1{font-size:38px;font-weight:800;letter-spacing:-1px;line-height:1.1;margin-bottom:14px;background:linear-gradient(100deg,#F97C1F,#EF4056 50%,#E91E7B);-webkit-background-clip:text;background-clip:text;color:transparent}'+
  '.bpitch{font-size:17px;color:#C8C8D4;line-height:1.5;max-width:80%}'+
  '.bintro{font-size:14px;color:#9C9CB2;line-height:1.75;margin-bottom:38px;max-width:88%}'+
  '.bpunten{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:44px}'+
  '.bpunt{background:#12121D;border:1px solid rgba(255,255,255,.08);border-radius:16px;padding:24px}'+
  '.bpt{font-size:16px;font-weight:700;margin-bottom:8px;color:#fff}'+
  '.bpt::before{content:"";display:inline-block;width:22px;height:3px;background:linear-gradient(100deg,#F97C1F,#E91E7B);border-radius:2px;margin-right:9px;vertical-align:middle}'+
  '.bpd{font-size:13px;color:#9C9CB2;line-height:1.65}'+
  '.bcta{background:linear-gradient(100deg,rgba(249,124,31,.14),rgba(233,30,123,.14));border:1px solid rgba(233,30,123,.35);border-radius:18px;padding:28px 30px;position:absolute;bottom:22mm;left:20mm;right:20mm}'+
  '.bctatext{font-size:17px;font-weight:700;margin-bottom:8px}'+
  '.bctacontact{font-size:14px;color:#F97C1F;font-weight:600}';
  var svgdef='<svg width="0" height="0" style="position:absolute"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F97C1F"/><stop offset=".5" stop-color="#EF4056"/><stop offset="1" stop-color="#E91E7B"/></linearGradient></defs></svg>';
  var html='<!DOCTYPE html><html lang="nl"><head><meta charset="utf-8"><title>Marleo, '+esc(lijst[0].titel)+'</title><style>'+css+
  '.noprint{position:fixed;top:12px;right:12px;display:flex;gap:8px;z-index:10}'+
  '.noprint button{padding:10px 18px;border:none;border-radius:8px;background:linear-gradient(100deg,#F97C1F,#E91E7B);color:#fff;font-weight:700;cursor:pointer;font-size:13px}'+
  '.noprint button.alt{background:#333;color:#eee}@media print{.noprint{display:none}}'+
  '</style></head><body>'+svgdef+
  '<div class="noprint"><button onclick="window.print()">\uD83D\uDCC4 Opslaan als PDF</button><button class="alt" onclick="window.close()">\u2715</button></div>'+
  lijst.map(function(d){return dienstBrochureHTML(d,co);}).join('')+
  '<link rel="stylesheet" href="brand-clarity.css?v=20261209-verified">\n</body></html>';
  var w=window.open('','_blank');
  if(!w){toast('Sta pop-ups toe om de brochure te maken',true);return;}
  w.document.write(html);w.document.close();
  logAct('Brochure geopend: '+(which==='alles'?'volledige folder':lijst[0].titel));
}

function rNotes(){
  var list=DATA.notes.slice().sort(function(a,b){return b.t-a.t});
  main().innerHTML=
  '<div class="topbar"><div><h2>Notities</h2><div class="sub">'+list.length+' notities</div></div>'+
  '<button class="btn" onclick="mNote()">+ Nieuwe notitie</button></div>'+
  '<div class="panelbox">'+(list.length?list.map(function(n){
    return '<div class="notecard"><div class="meta"><span>'+(n.customerId?esc(custName(n.customerId))+' \u00B7 ':'')+new Date(n.t).toLocaleString('nl-BE')+'</span><button class="iconbtn del" onclick="delNote(\''+n.id+'\')" style="width:26px;height:26px">\uD83D\uDDD1</button></div><p>'+esc(n.txt)+'</p></div>';
  }).join(''):'<div class="empty"><span class="big">\uD83D\uDCDD</span>Nog geen notities</div>')+'</div>';
}
function mNote(){
  openM('Nieuwe notitie',
  '<div class="fgroup"><label>Klant (optioneel)</label><select id="n_cust"><option value="">, algemeen, </option>'+DATA.customers.map(function(c){return '<option value="'+c.id+'">'+esc(c.name)+'</option>'}).join('')+'</select></div>'+
  '<div class="fgroup"><label>Notitie *</label><textarea id="n_txt" rows="6"></textarea></div>',
  '<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn" onclick="saveNote()">Opslaan</button>');
}
function saveNote(){
  var t=document.getElementById('n_txt').value.trim();
  if(!t){toast('Notitie is leeg',true);return}
  DATA.notes.push({id:nid('note'),txt:t,customerId:document.getElementById('n_cust').value,t:Date.now()});
  saveData();closeM();toast('Notitie opgeslagen');go('notes');
}
function delNote(id){DATA.notes=DATA.notes.filter(function(x){return x.id!==id});saveData();go('notes')}

/* ============ INSTELLINGEN ============ */
function rSettings(){
  main().innerHTML=(function(){var lf=lfCfg();return '<div class="panelbox" style="margin-bottom:18px"><h3>\ud83c\udf10 Website-aanvragen</h3><div class="hint" style="margin-bottom:8px">Laat je contactformulier posten naar dit adres. Aanvragen verschijnen automatisch in je Pipeline (kanaal Website) en in de Dagstart.</div><div class="fgroup"><label>Endpoint</label><input readonly value="https://ufzwdhbrmycjtlewstaw.supabase.co/functions/v1/aanvraag" onclick="this.select();navigator.clipboard&&navigator.clipboard.writeText(this.value);toast(\'Gekopieerd\')"></div><div class="hint">Velden: naam, bedrijf, email, telefoon, bericht (JSON of gewoon formulier). Een verborgen veld <code>website_url</code> dient als spamval.</div></div><div class="panelbox" style="margin-bottom:18px"><h3>\ud83c\udfaf Leadfinder</h3><div class="hint" style="margin-bottom:10px">Google Places API-key (console.cloud.google.com \u2192 APIs & Services \u2192 Credentials). Wordt versleuteld mee gesynchroniseerd naar je andere toestellen.</div><div class="fgroup"><label>Google Places API-key</label><input type="password" value="'+esc(lf.apiKey||'')+'" placeholder="AIza\u2026" onchange="lfCfg().apiKey=this.value.trim();saveData();toast(\'Opgeslagen\')"></div></div>'})()+(function(){var c=atCfg();return '<div class="panelbox" style="margin-bottom:18px"><h3>\ud83d\udd17 Airtable live-sync</h3>'+
 '<div class="hint" style="margin-bottom:10px">Maak een token op airtable.com/create/tokens met scopes data.records:read + write voor je Marleo CRM-base. De token blijft alleen in deze browser.</div>'+
 '<div class="frow"><div class="fgroup"><label>Personal Access Token</label><input type="password" id="at_token" value="'+esc(c.token)+'" placeholder="pat\u2026" onchange="atCfg().token=this.value.trim();saveData()"></div>'+
 '<div class="fgroup"><label>Base ID</label><input id="at_base" value="'+esc(c.base)+'" onchange="atCfg().base=this.value.trim();saveData()"></div></div>'+
 '<div class="frow"><div class="fgroup"><label>Table ID</label><input id="at_table" value="'+esc(c.table)+'" onchange="atCfg().table=this.value.trim();saveData()"></div><div class="fgroup"></div></div>'+
 '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">'+
 '<button class="btn sm subtle" onclick="atTest()">Test verbinding</button>'+
 '<button class="btn sm" onclick="atPull()">\u2b07 Import uit Airtable</button>'+
 '<button class="btn sm" onclick="atPush()">\u2b06 Push statussen</button></div></div>'})()+
  '<div class="topbar"><div><h2>Instellingen</h2><div class="sub">Account, klantentoegang en back-ups</div></div></div>'+
  (function(){
    var lead=(DATA.settings&&DATA.settings.notifLead)||30;
    setTimeout(function(){pushStatusHtml();tgLoad()},50);
    return '<div class="panelbox" style="margin-bottom:18px"><h3>\ud83d\udd14 Meldingen op je gsm</h3>'+
    '<div class="hint" style="margin-bottom:10px">Je krijgt een melding bij elke website-aanvraag, en elke ochtend om 7u30 een dagoverzicht (taken, vervallen facturen, leads). Op iPhone: eerst Marleo HQ op je beginscherm zetten (Delen \u2192 Zet op beginscherm) en vanaf daar openen.</div>'+
    '<div id="pushstatus"><span class="hint">Laden\u2026</span></div><pre id="pushlog" class="tplbody" style="display:none;margin-top:10px;font-size:.75rem"></pre>'+
    '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:12px"><div class="fgroup" style="margin:0"><label style="font-size:.78rem">Herinnering afspraken vooraf (in de app)</label><select onchange="DATA.settings.notifLead=parseInt(this.value);saveData()">'+
    [15,30,60,120].map(function(m){return '<option value="'+m+'" '+(lead===m?'selected':'')+'>'+(m<60?m+' min':(m/60)+' uur')+' vooraf</option>'}).join('')+'</select></div></div>'+
    '<details style="margin-top:14px"><summary style="cursor:pointer;color:var(--muted);font-size:.85rem">Ook via Telegram (optioneel)</summary><div class="hint" style="margin:8px 0">Maak in Telegram een bot via @BotFather (/newbot), plak de token hier. Stuur je bot een berichtje en haal je chat-id op via @userinfobot.</div><div class="frow"><div class="fgroup"><label>Bot-token</label><input id="tg_token" type="password" placeholder="123456:ABC\u2026"></div><div class="fgroup"><label>Chat-id</label><input id="tg_chat" placeholder="12345678"></div></div><button class="btn sm subtle" onclick="tgSave()">Opslaan en testen</button></details>'+
    '</div>';
  })()+
  (function(){var co=coCfg();return '<div class="panelbox"><h3>\ud83c\udfe2 Bedrijfsgegevens (voor facturen &amp; offertes)</h3>'+
   '<div class="hint" style="margin-bottom:10px">Deze gegevens komen bovenaan elke factuur en offerte. In Belgi\u00eb zijn bedrijfsnaam, adres en BTW-nummer wettelijk verplicht.</div>'+
   '<div class="frow"><div class="fgroup"><label>Handelsnaam</label><input id="co_name" value="'+esc(co.name)+'" onchange="coCfg().name=this.value;saveData()"></div>'+
   '<div class="fgroup"><label>Juridische naam</label><input id="co_legal" value="'+esc(co.legal)+'" onchange="coCfg().legal=this.value;saveData()" placeholder="bv. Marleo BV"></div></div>'+
   '<div class="frow"><div class="fgroup"><label>BTW-nummer *</label><input id="co_vat" value="'+esc(co.vat)+'" onchange="coCfg().vat=this.value;saveData()"></div>'+
   '<div class="fgroup"><label>Adres (straat + nr)</label><input id="co_addr" value="'+esc(co.address)+'" onchange="coCfg().address=this.value;saveData()"></div></div>'+
   '<div class="frow"><div class="fgroup"><label>Postcode</label><input id="co_zip" value="'+esc(co.zip)+'" onchange="coCfg().zip=this.value;saveData()"></div>'+
   '<div class="fgroup"><label>Gemeente</label><input id="co_city" value="'+esc(co.city)+'" onchange="coCfg().city=this.value;saveData()"></div></div>'+
   '<div class="frow"><div class="fgroup"><label>E-mail</label><input id="co_mail" value="'+esc(co.email)+'" onchange="coCfg().email=this.value;saveData()"></div>'+
   '<div class="fgroup"><label>Telefoon</label><input id="co_phone" value="'+esc(co.phone)+'" onchange="coCfg().phone=this.value;saveData()"></div></div>'+
   '<div class="frow"><div class="fgroup"><label>IBAN</label><input id="co_iban" value="'+esc(co.iban)+'" onchange="coCfg().iban=this.value;saveData()" placeholder="BE00 0000 0000 0000"></div>'+
   '<div class="fgroup"><label>BIC</label><input id="co_bic" value="'+esc(co.bic)+'" onchange="coCfg().bic=this.value;saveData()"></div></div>'+
   '<div class="frow"><div class="fgroup"><label>Standaard betaalmethode</label><select id="co_pay" onchange="coCfg().pay=this.value;saveData()">'+
   [['overschrijving','Overschrijving (IBAN)'],['contant','Contant bij oplevering'],['anders','Anders / apart bezorgd']].map(function(o){return '<option value="'+o[0]+'" '+(co.pay===o[0]?'selected':'')+'>'+o[1]+'</option>'}).join('')+'</select></div>'+
   '<div class="fgroup"><label>Standaardtaal facturen</label><select id="co_deflang" onchange="coCfg().deflang=this.value;saveData()">'+
   [['nl','Nederlands'],['en','Engels'],['fr','Frans']].map(function(o){return '<option value="'+o[0]+'" '+(co.deflang===o[0]?'selected':'')+'>'+o[1]+'</option>'}).join('')+'</select></div></div>'+
   '<div class="fgroup"><label>Betalingsvoorwaarden (onderaan factuur)</label><textarea id="co_terms" onchange="coCfg().terms=this.value;saveData()">'+esc(co.terms)+'</textarea></div>'+
   '<button class="btn sm" onclick="toast(\'Bedrijfsgegevens opgeslagen\')">Opslaan</button></div>';})()+
  '<div class="panelbox"><h3>Wachtwoord wijzigen</h3>'+
  '<div class="frow"><div class="fgroup"><label>Nieuw wachtwoord</label><input id="s_pw1" type="password"></div>'+
  '<div class="fgroup"><label>Herhaal</label><input id="s_pw2" type="password"></div></div>'+
  '<button class="btn" onclick="changePw()">Wachtwoord opslaan</button>'+
  '<div class="hint">Je logt in met '+esc(ADMIN_EMAIL)+'. Het wachtwoord wordt versleuteld (SHA-256) in deze browser bewaard.</div></div>'+
  '<div class="panelbox"><h3>Klantentoegang <button class="btn sm" onclick="mClient()">+ Toegang geven</button></h3>'+
  (DATA.clients.length?'<div style="overflow-x:auto"><table><thead><tr><th>Naam</th><th>E-mail</th><th>Gekoppelde klant</th><th></th></tr></thead><tbody>'+
   DATA.clients.map(function(c){return '<tr style="cursor:default"><td><b>'+esc(c.name)+'</b></td><td>'+esc(c.email)+'</td><td>'+esc(custName(c.customerId))+'</td><td><div class="rowactions"><button class="iconbtn del" onclick="delClient(\''+c.id+'\')">\uD83D\uDDD1</button></div></td></tr>'}).join('')+
   '</tbody></table></div>':'<div class="empty">Nog geen klanten met logintoegang<br><span style="font-size:.82rem">Geef een klant toegang zodat die z\u2019n eigen facturen kan bekijken</span></div>')+'</div>'+
  '<div class="panelbox"><h3>Back-up &amp; herstel</h3>'+
  '<p style="color:var(--muted);font-size:.88rem;margin-bottom:14px">Je boekhouding staat in deze browser. Exporteer regelmatig, zeker v\u00F3\u00F3r je browserdata wist of van toestel wisselt.</p>'+
  '<div style="display:flex;gap:10px;flex-wrap:wrap">'+
  '<button class="btn" onclick="exportData()">\u2B07 Exporteer alles (JSON)</button>'+
  '<button class="btn subtle" onclick="exportCsv()">\uD83D\uDCC4 Facturen als CSV</button>'+
  '<label class="btn subtle" style="cursor:pointer">\u2B06 Importeer back-up<input type="file" accept=".json" style="display:none" onchange="importData(event)"></label>'+
  '<button class="btn danger" onclick="resetData()">Alles wissen</button></div></div>';
}
async function changePw(){
  var a=document.getElementById('s_pw1').value,b=document.getElementById('s_pw2').value;
  if(a.length<8){toast('Minstens 8 tekens',true);return}
  if(a!==b){toast('Wachtwoorden komen niet overeen',true);return}
  await cloudChangePassword(a);
  document.getElementById('s_pw1').value='';document.getElementById('s_pw2').value='';
}
function mClient(){
  openM('Klant toegang geven',
  '<div class="fgroup"><label>Naam *</label><input id="cl_name"></div>'+
  '<div class="fgroup"><label>E-mail *</label><input id="cl_mail" type="email"></div>'+
  '<div class="fgroup"><label>Wachtwoord *</label><input id="cl_pw" type="password"><div class="hint">Geef dit door aan je klant, minstens 8 tekens.</div></div>'+
  '<div class="fgroup"><label>Gekoppelde klant *</label><select id="cl_cust">'+DATA.customers.map(function(c){return '<option value="'+c.id+'">'+esc(c.name)+'</option>'}).join('')+'</select></div>',
  '<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn" onclick="saveClient()">Toegang aanmaken</button>');
}
async function saveClient(){
  var n=document.getElementById('cl_name').value.trim(),m=document.getElementById('cl_mail').value.trim(),p=document.getElementById('cl_pw').value;
  if(!n||!m||p.length<8){toast('Vul alles in (wachtwoord min. 8 tekens)',true);return}
  DATA.clients.push({id:nid('cl'),name:n,email:m,hash:await sha256(p),customerId:document.getElementById('cl_cust').value});
  logAct('Portaaltoegang aangemaakt voor '+n);saveData();closeM();toast('Toegang aangemaakt');go('settings');
}
function delClient(id){DATA.clients=DATA.clients.filter(function(x){return x.id!==id});saveData();go('settings')}
function exportData(){
  var blob=new Blob([JSON.stringify(DATA,null,2)],{type:'application/json'});
  var a=document.createElement('a');a.href=URL.createObjectURL(blob);
  a.download='marleo-boekhouding-'+today()+'.json';a.click();toast('Back-up gedownload');
}
function exportCsv(){
  var rows=[['Nummer','Klant','Factuurdatum','Vervaldatum','Excl btw','BTW','Totaal','Status','Betaald op']];
  DATA.invoices.forEach(function(iv){
    rows.push([iv.ref,custName(iv.customerId),iv.date,iv.due,invSub(iv).toFixed(2),invVat(iv).toFixed(2),invTot(iv).toFixed(2),invStatus(iv),iv.paidDate||'']);
  });
  var csv=rows.map(function(r){return r.map(function(c){return '"'+String(c).replace(/"/g,'""')+'"'}).join(';')}).join('\n');
  var blob=new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'});
  var a=document.createElement('a');a.href=URL.createObjectURL(blob);
  a.download='marleo-facturen-'+today()+'.csv';a.click();toast('CSV gedownload, opent in Excel');
}
function importData(ev){
  var f=ev.target.files[0];if(!f)return;
  var r=new FileReader();
  r.onload=function(){
    try{var d=JSON.parse(r.result);if(!d.invoices)throw 0;DATA=d;if(!DATA.expenses)DATA.expenses=[];saveData();toast('Back-up hersteld');go('dashboard')}
    catch(e){toast('Ongeldig back-upbestand',true)}
  };
  r.readAsText(f);
}
function resetData(){
  if(!confirm('ALLE gegevens wissen en terugzetten naar de startdata?'))return;
  if(!confirm('Echt zeker? Dit kan niet ongedaan gemaakt worden.'))return;
  DATA=seedData();saveData();toast('Alles gereset');go('dashboard');
}



/* ============ AIRTABLE LIVE-SYNC ============ */
function atCfg(){return DATA.settings&&DATA.settings.airtable?DATA.settings.airtable:(DATA.settings=DATA.settings||{},DATA.settings.airtable={token:'',base:'appqZHTc5zbx3hNSh',table:'tblU5dzzAenFL6qbp'})}
var AT_ST2STAGE=[[/nog niet gecontacteerd/i,'nieuw'],[/whatsapp verstuurd|gecontacteerd/i,'gecontacteerd'],[/in gesprek/i,'gesprek'],[/demo/i,'demo'],[/offerte/i,'offerte'],[/klant|gewonnen/i,'gewonnen'],[/verloren/i,'verloren'],[/geen whatsapp|niet bereikbaar/i,'nieuw']];
var AT_STAGE2ST={nieuw:'Nog niet gecontacteerd',gecontacteerd:'Gecontacteerd',gesprek:'In gesprek',demo:'Demo gemaakt',offerte:'Offerte verstuurd',gewonnen:'Klant',verloren:'Verloren'};
function atStage(status){for(var i=0;i<AT_ST2STAGE.length;i++){if(AT_ST2STAGE[i][0].test(status||''))return AT_ST2STAGE[i][1]}return 'nieuw'}
function atHeaders(){var c=atCfg();return{'Authorization':'Bearer '+c.token,'Content-Type':'application/json'}}
function atUrl(path){var c=atCfg();return 'https://api.airtable.com/v0/'+c.base+'/'+c.table+(path||'')}
async function atTest(){
  var c=atCfg();if(!c.token){toast('Vul eerst je Airtable-token in',true);return}
  try{var r=await fetch(atUrl('?maxRecords=1'),{headers:atHeaders()});
    if(r.ok){toast('\u2705 Verbinding met Airtable werkt!')}
    else{toast('Airtable zegt: '+r.status+', check token/rechten',true)}
  }catch(e){toast('Netwerkfout: '+e.message,true)}
}
async function atPull(silent){
  var c=atCfg();if(!c.token){toast('Vul eerst je Airtable-token in',true);return}
  if(!silent)toast('Airtable ophalen\u2026');
  try{
    var recs=[],offset='';
    do{
      var r=await fetch(atUrl('?pageSize=100'+(offset?'&offset='+offset:'')),{headers:atHeaders()});
      if(!r.ok){toast('Fout '+r.status+' bij ophalen',true);return}
      var j=await r.json();recs=recs.concat(j.records||[]);offset=j.offset||'';
    }while(offset);
    var added=0,updated=0;
    recs.forEach(function(rec){
      var f=rec.fields||{};if(!f['Naam'])return;
      var ex=DATA.deals.find(function(d){return d.atId===rec.id||d.naam.toLowerCase()===String(f['Naam']).toLowerCase()});
      var stage=atStage(f['Status']);
      var o={atId:rec.id,naam:f['Naam'],tel:f['Telefoon']||'',email:f['E-mailadres']||'',plaats:f['Plaats']||'',cat:f['Categorie']||'',
             rating:f['Rating']||'',reviews:f['Reviews']||'',online:f['Online aanwezigheid']||'',prio:f['Prio']||'',
             kanaal:f['Kanaal']||'',laatstContact:f['Laatste contact']||'',volgendeActie:f['Volgende actie']||'',
             demoLink:f['Demo-link']||'',bericht:f['Bericht']||'',waLink:f['WhatsApp-link']||'',onderwerp:f['Onderwerp']||'',
             note:f['Notities']||'',follow:f['Actie deadline']||''};
      if(ex){var wasStage=ex.stage;Object.assign(ex,o);if(['nieuw'].indexOf(ex.stage)>=0)ex.stage=stage;if(!ex.log)ex.log=[];if(wasStage!==ex.stage)ex.log.push({t:Date.now(),txt:'Airtable-sync: fase \u2192 '+stageLabel(ex.stage)});updated++}
      else{o.id=nid('deal');o.stage=stage;o.value=279;o.log=[{t:Date.now(),txt:'Ge\u00efmporteerd uit Airtable'}];o.created=Date.now();DATA.deals.push(o);added++}
    });
    saveData();logAct('Airtable-sync: '+added+' nieuw, '+updated+' bijgewerkt');
    DATA.lastSync=Date.now();DATA.lastSyncStats={added:added,updated:updated};saveData();
    if(added>0)logAct('\ud83d\udd04 Airtable-sync: '+added+' nieuwe lead'+(added>1?'s':'')+' toegevoegd'+(updated>0?', '+updated+' bijgewerkt':''));
    updateSyncBadge();
    if(!silent||added>0){toast('\u2705 Airtable-sync: '+added+' nieuw, '+updated+' bijgewerkt')}go(VIEW);
  }catch(e){toast('Fout: '+e.message,true)}
}

async function atPushOne(d){
  var c=atCfg();if(!c.token||!d||!d.atId)return;
  try{
    var flds={'Status':AT_STAGE2ST[d.stage]||d.stage,'Laatste contact':(d.laatstContact||new Date().toISOString().slice(0,10))};
    if(d.kanaal)flds['Kanaal']=d.kanaal;
    if(d.volgendeActie)flds['Volgende actie']=d.volgendeActie;
    if(d.follow)flds['Actie deadline']=d.follow;
    if(d.note)flds['Notities']=d.note;
    await fetch(atUrl('/'+d.atId),{method:'PATCH',headers:atHeaders(),body:JSON.stringify({fields:flds,typecast:true})});
  }catch(e){}
}
/* ===== contact-opvolging: gebeld / gemaild / geappt markeren ===== */
function logContact(id,kanaal){
  var d=DATA.deals.find(function(x){return x.id===id});if(!d)return;
  var vandaag=new Date().toISOString().slice(0,10);
  d.kanaal=kanaal;d.laatstContact=vandaag;
  if(d.stage==='nieuw')d.stage='gecontacteerd';
  (d.contacten=d.contacten||[]).push({t:Date.now(),kanaal:kanaal});
  (d.log=d.log||[]).push({t:Date.now(),txt:'\ud83d\udcde '+kanaal+' geregistreerd'});
  logAct(kanaal+' bij '+d.naam);
  atPushOne(d);saveData();
  toast('\u2705 '+kanaal+' genoteerd bij '+d.naam);
  if(document.getElementById('ptModal'))vDeal(id);else go(VIEW);
}
function setVolgende(id){
  var d=DATA.deals.find(function(x){return x.id===id});if(!d)return;
  var actie=prompt('Volgende actie voor '+d.naam+':',d.volgendeActie||'Opvolgen');
  if(actie===null)return;
  var datum=prompt('Op welke datum? (JJJJ-MM-DD)',d.follow||new Date().toISOString().slice(0,10));
  d.volgendeActie=actie;if(datum)d.follow=datum;
  (d.log=d.log||[]).push({t:Date.now(),txt:'\ud83d\udcc5 Volgende actie: '+actie+(datum?' ('+datum+')':'')});
  atPushOne(d);saveData();toast('Volgende actie ingesteld');
  if(document.getElementById('ptModal'))vDeal(id);else go(VIEW);
}
async function atPush(){
  var c=atCfg();if(!c.token){toast('Vul eerst je Airtable-token in',true);return}
  var linked=DATA.deals.filter(function(d){return d.atId});
  if(!linked.length){toast('Geen deals gekoppeld aan Airtable, doe eerst een import',true);return}
  toast('Statussen pushen\u2026');
  var today=new Date().toISOString().slice(0,10),ok=0,fail=0;
  for(var i=0;i<linked.length;i+=10){
    var batch=linked.slice(i,i+10).map(function(d){return{id:d.atId,fields:{'Status':AT_STAGE2ST[d.stage]||d.stage,'Laatste contact':today}}});
    try{
      var r=await fetch(atUrl(),{method:'PATCH',headers:atHeaders(),body:JSON.stringify({records:batch,typecast:true})});
      if(r.ok){ok+=batch.length}else{fail+=batch.length}
    }catch(e){fail+=batch.length}
  }
  logAct('Airtable-push: '+ok+' bijgewerkt'+(fail?', '+fail+' mislukt':''));
  toast(fail?('\u26a0\ufe0f '+ok+' ok, '+fail+' mislukt'):'\u2705 '+ok+' records bijgewerkt in Airtable');
}

/* ============ PIPELINE (CRM) ============ */
var STAGES=[['nieuw','Nieuw'],['gecontacteerd','Gecontacteerd'],['gesprek','In gesprek'],['demo','Demo gemaakt'],['offerte','Offerte'],['gewonnen','Klant \u2713'],['verloren','Verloren']];
var MSG_TPL=function(d){
  var geen=!d.online||/geen website|kapot|zwak/i.test(d.online||'');
  return "Dag! \ud83d\udc4b Ik ben Giannis van Marleo (marleo.tech), webbureau uit Nevele. "+(geen?"Ik zocht "+d.naam+" op en vond geen eigen website, terwijl jullie duidelijk goed bezig zijn. Zonde, want zo lopen jullie klanten mis.":"Ik bekeek de website van "+d.naam+" en zie dat die beter kan: sneller, mobielvriendelijk en beter vindbaar in Google.")+"\n\nMijn aanbod, simpel en eerlijk: een professionele website op maat voor \u20ac279 eenmalig (excl. btw), alles inbegrepen, geen abonnement, klaar binnen de week en 100% jullie eigendom.\n\nWil je vrijblijvend een voorbeeld zien van hoe die er voor "+d.naam+" zou uitzien? Dan maak ik die gratis.\n\nGroeten,\nGiannis \u00b7 marleo.tech \u00b7 0456 92 00 25";
};
function telDigits(t){var x=String(t||'').replace(/[^0-9]/g,'');if(x.indexOf('0032')===0)x=x.slice(2);if(x.charAt(0)==='0')x='32'+x.slice(1);if(x.indexOf('32')!==0)x='32'+x;return x}
function dealWa(d){return 'https://wa.me/'+telDigits(d.tel)+'?text='+encodeURIComponent(MSG_TPL(d))}
function dealMail(d){return 'mailto:'+encodeURIComponent(d.email||'')+'?subject='+encodeURIComponent('Een website voor '+d.naam+'? Gratis demo')+'&body='+encodeURIComponent(MSG_TPL(d))}
function stageLabel(st){var f=STAGES.filter(function(x){return x[0]===st})[0];return f?f[1]:st}
function dealsIn(st){return DATA.deals.filter(function(d){return d.stage===st})}
function pipeValue(st){return dealsIn(st).reduce(function(s,d){return s+Number(d.value||0)},0)}

function rPipeline(){
  var open=DATA.deals.filter(function(d){return d.stage!=='gewonnen'&&d.stage!=='verloren'});
  var totV=open.reduce(function(s,d){return s+Number(d.value||0)},0);
  var today=new Date().toISOString().slice(0,10);
  var due=DATA.deals.filter(function(d){return d.follow&&d.follow<=today&&d.stage!=='gewonnen'&&d.stage!=='verloren'});
  main().innerHTML=
  '<div class="topbar"><div><h2>Pipeline</h2><div class="sub">'+open.length+' open deals \u00b7 '+eur(totV)+' potentieel'+(due.length?' \u00b7 <b style="color:var(--amber)">'+due.length+' op te volgen!</b>':'')+'</div></div>'+
  '<button class="btn" onclick="mDeal()">+ Nieuwe deal</button></div>'+
  '<div class="pipewrap">'+STAGES.map(function(st){
    var list=dealsIn(st[0]);
    return '<div class="pipecol"><div class="pipehead"><span>'+st[1]+'</span><span class="pipesum">'+list.length+' \u00b7 '+eur(pipeValue(st[0]))+'</span></div>'+
    (list.length?list.map(dealCard).join(''):'<div class="pipeempty">, </div>')+'</div>';
  }).join('')+'</div>';
}
function dealCard(d){
  var today=new Date().toISOString().slice(0,10);
  var late=d.follow&&d.follow<=today;
  var ico={Gebeld:'\ud83d\udcde',Gemaild:'\u2709',WhatsApp:'\ud83d\udcac'};
  var contact=d.kanaal?'<span class="cbadge" title="'+esc(d.kanaal)+(d.laatstContact?' op '+fmtD(d.laatstContact):'')+'">'+(ico[d.kanaal]||'\u2713')+'</span>':'';
  return '<div class="dealcard'+(late?' late':'')+'" onclick="vDeal(\''+d.id+'\')">'+
  '<b>'+esc(d.naam)+'</b> '+contact+'<div class="dmeta">'+esc(d.cat||'')+' \u00b7 '+esc(d.plaats||'')+'</div>'+
  '<div class="drow"><span>'+eur(d.value)+'</span>'+(d.follow?'<span class="'+(late?'flate':'fok')+'">\u23f0 '+fmtD(d.follow)+'</span>':'')+'</div>'+
  (d.volgendeActie?'<div class="dnext">\u2192 '+esc(d.volgendeActie)+'</div>':'')+'</div>';
}
function vDeal(id){
  var d=DATA.deals.find(function(x){return x.id===id});if(!d)return;
  openM(d.naam,
  '<div class="detail-grid">'+
  '<div><div class="lbl">Fase</div><span class="pill bezig">'+stageLabel(d.stage)+'</span></div>'+
  '<div><div class="lbl">Waarde</div><b>'+eur(d.value)+'</b></div>'+
  '<div><div class="lbl">Telefoon</div>'+esc(d.tel||', ')+'</div>'+
  '<div><div class="lbl">E-mail</div>'+esc(d.email||', ')+'</div>'+
  '<div><div class="lbl">Plaats</div>'+esc(d.plaats||', ')+'</div>'+
  '<div><div class="lbl">Categorie</div>'+esc(d.cat||', ')+'</div>'+
  (d.rating?'<div><div class="lbl">Rating</div>'+esc(String(d.rating))+'\u2605'+(d.reviews?' ('+esc(String(d.reviews))+')':'')+'</div>':'')+
  (d.online?'<div><div class="lbl">Online</div>'+esc(pipelineWebsiteLabel(d))+'</div>':'')+
  (d.prio?'<div><div class="lbl">Prioriteit</div>'+esc(String(d.prio))+'</div>':'')+
  '<div><div class="lbl">Laatste contact</div>'+(d.laatstContact?fmtD(d.laatstContact):'nog niet')+(d.kanaal?' \u00b7 '+esc(d.kanaal):'')+'</div>'+
  '<div><div class="lbl">Volgende actie</div>'+(d.volgendeActie?esc(d.volgendeActie):', ')+(d.follow?' ('+fmtD(d.follow)+')':'')+'</div>'+
  '</div>'+
  (d.note?'<div class="notecard"><div class="meta">Notitie</div><p>'+esc(d.note)+'</p></div>':'')+
  (d.bericht?'<div class="notecard"><div class="meta">Klaargezet bericht</div><p>'+esc(d.bericht)+'</p></div>':'')+
  '<div class="contactbar"><div class="lbl" style="margin-bottom:6px">Registreer contact</div><div style="display:flex;gap:8px;flex-wrap:wrap">'+
   '<button class="btn sm" onclick="logContact(\''+d.id+'\',\'Gebeld\')">\ud83d\udcde Gebeld</button>'+
   '<button class="btn sm" onclick="logContact(\''+d.id+'\',\'Gemaild\')">\u2709 Gemaild</button>'+
   '<button class="btn sm" onclick="logContact(\''+d.id+'\',\'WhatsApp\')">\ud83d\udcac Geappt</button>'+
   '<button class="btn sm subtle" onclick="setVolgende(\''+d.id+'\')">\ud83d\udcc5 Volgende actie</button>'+
  '</div></div>'+
  '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:12px 0">'+
   (isMobile(d.tel)?'<a class="btn sm" href="'+dealWa(d)+'" target="_blank" onclick="logContact(\''+d.id+'\',\'WhatsApp\')">\ud83d\udcac Open WhatsApp</a>':'')+
   (d.email?'<a class="btn sm" href="'+dealMail(d)+'" onclick="logContact(\''+d.id+'\',\'Gemaild\')">\u2709 Open mail</a>':'')+
   (d.tel?'<a class="btn sm subtle" href="tel:'+esc(d.tel)+'" onclick="logContact(\''+d.id+'\',\'Gebeld\')">\ud83d\udcde Bel</a>':'')+
   (d.demoLink?'<a class="btn sm subtle" href="'+esc(d.demoLink)+'" target="_blank">\ud83d\udd17 Demo</a>':'')+
   '<a class="btn sm subtle" href="https://www.google.com/search?q='+encodeURIComponent(d.naam+' '+(d.plaats||'')+' email contact')+'" target="_blank">\ud83d\udd0d Zoek e-mail</a>'+
  '</div>'+
  '<label>Verplaats naar fase</label><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">'+
  STAGES.map(function(st){return '<button class="btn sm '+(d.stage===st[0]?'':'subtle')+'" onclick="setStage(\''+d.id+'\',\''+st[0]+'\')">'+st[1]+'</button>'}).join('')+'</div>'+
  '<h3 style="font-family:var(--disp);font-size:.92rem;margin:16px 0 8px">Historiek</h3>'+
  ((d.log&&d.log.length)?'<ul class="activity">'+d.log.slice().reverse().map(function(a){return '<li><span class="dot"></span><div>'+esc(a.txt)+'<time>'+new Date(a.t).toLocaleString('nl-BE')+'</time></div></li>'}).join('')+'</ul>':'<div class="hint">Nog geen activiteit</div>'),
  '<button class="btn subtle" style="color:var(--red)" onclick="delDeal(\''+d.id+'\')">\ud83d\uddd1 Verwijderen</button><button class="btn subtle" onclick="closeM();mDeal(\''+d.id+'\')">Bewerken</button>'+
  (d.stage==='gewonnen'?'<button class="btn" onclick="dealToClient(\''+d.id+'\')">\u2192 Maak klant + factuur</button>':''),true);
}
function setStage(id,st){
  var d=DATA.deals.find(function(x){return x.id===id});
  var vorige=d.stage;
  d.stage=st;(d.log=d.log||[]).push({t:Date.now(),txt:'Fase \u2192 '+stageLabel(st)});atPushOne(d);
  logAct('Deal '+d.naam+' \u2192 '+stageLabel(st));
  if(st==='gewonnen'&&vorige!=='gewonnen'){autoWin(d)}
  saveData();closeM();
  if(st==='gewonnen'){toast('\ud83c\udf89 Deal gewonnen! Klant + taken aangemaakt');vDeal(id)}else{go(VIEW)}
}
function autoWin(d){
  // 1) automatisch klant aanmaken (indien nog niet bestaat)
  var c=DATA.customers.find(function(x){return x.name.toLowerCase()===d.naam.toLowerCase()});
  if(!c){c={id:nid('cust'),name:d.naam,address:(d.plaats||''),vat:'',phone:d.tel||'',email:d.email||'',status:'actief',type:'klant',tags:['uit deal'],note:d.note||'',created:Date.now()};DATA.customers.push(c);logAct('\u2705 Automatisch klant aangemaakt: '+d.naam)}
  d.customerId=c.id;
  // 2) automatisch onboarding-taken aanmaken
  var vandaag=new Date();
  function plus(dagen){var x=new Date(vandaag);x.setDate(x.getDate()+dagen);return x.toISOString().slice(0,10)}
  var taken=[
    {title:'Factuur opmaken voor '+d.naam,due:plus(1),prio:'hoog'},
    {title:'Welkomstmail + gegevens opvragen ('+d.naam+')',due:plus(1),prio:'hoog'},
    {title:'Demo/website bouwen voor '+d.naam,due:plus(3),prio:'normaal'},
    {title:'Oplevering + review vragen aan '+d.naam,due:plus(10),prio:'normaal'}
  ];
  taken.forEach(function(t){DATA.tasks.push({id:nid('task'),title:t.title,desc:'Automatisch aangemaakt bij winst van deal',customerId:c.id,due:t.due,prio:t.prio,done:false})});
  logAct('\ud83d\udccb 4 onboarding-taken aangemaakt voor '+d.naam);
}

/* ============ TAKEN-POPUP (HubSpot-stijl herinneringen) ============ */
var _taskPopTimer=null;
var TASKPOP_MS=120000; // elke 2 min opnieuw checken
function dueTasks(){
  var vandaag=new Date().toISOString().slice(0,10);
  return DATA.tasks.filter(function(t){return !t.done && t.due && t.due<=vandaag});
}
function checkTaskPopups(){
  if(SESSION&&SESSION.role!=='admin')return;
  var due=dueTasks();
  if(!due.length){var ex=document.getElementById('taskPop');if(ex)ex.remove();return}
  showTaskPop(due);
}
function showTaskPop(due){
  var ex=document.getElementById('taskPop');if(ex)ex.remove();
  var vandaag=new Date().toISOString().slice(0,10);
  var wrap=document.createElement('div');wrap.id='taskPop';wrap.className='taskpop';
  var items=due.slice(0,5).map(function(t){
    var laat=t.due<vandaag;
    return '<div class="tp-item '+(t.prio==='hoog'?'hoog':'')+'">'+
      '<button class="tp-check" title="Afvinken" onclick="popDone(\''+t.id+'\')">\u2713</button>'+
      '<div class="tp-body"><div class="tp-title">'+esc(t.title)+'</div>'+
      '<div class="tp-meta">'+(laat?'\u26a0\ufe0f Te laat sinds ':'\ud83d\udcc5 Vandaag: ')+fmtD(t.due)+
      (t.customerId?' \u00b7 '+esc(custName(t.customerId)):'')+'</div></div>'+
      '<button class="tp-snooze" title="Morgen herinneren" onclick="popSnooze(\''+t.id+'\')">\u23f0</button></div>';
  }).join('');
  var meer=due.length>5?'<div class="tp-more">+'+(due.length-5)+' meer, zie Taken</div>':'';
  wrap.innerHTML='<div class="tp-head"><span>\ud83d\udd14 '+due.length+' taak'+(due.length>1?'en':'')+' te doen</span>'+
    '<button class="tp-x" onclick="document.getElementById(\'taskPop\').remove()">\u2715</button></div>'+
    items+meer+
    '<button class="tp-all" onclick="document.getElementById(\'taskPop\').remove();go(\'tasks\')">Alle taken bekijken</button>';
  document.body.appendChild(wrap);
}
function popDone(id){var t=DATA.tasks.find(function(x){return x.id===id});if(t){t.done=true;logAct('\u2713 Taak afgevinkt: '+t.title);saveData()}checkTaskPopups();if(VIEW==='tasks')go('tasks');if(VIEW==='dashboard')go('dashboard')}
function popSnooze(id){var t=DATA.tasks.find(function(x){return x.id===id});if(t){var x=new Date();x.setDate(x.getDate()+1);t.due=x.toISOString().slice(0,10);saveData()}checkTaskPopups()}
function startTaskPopups(){
  if(_taskPopTimer)clearInterval(_taskPopTimer);
  setTimeout(checkTaskPopups,1500); // kort na inloggen
  _taskPopTimer=setInterval(function(){if(document.visibilityState==='visible')checkTaskPopups()},TASKPOP_MS);
}

function logDeal(id,txt){var d=DATA.deals.find(function(x){return x.id===id});(d.log=d.log||[]).push({t:Date.now(),txt:txt});saveData()}
function mDeal(id){
  var d=id?DATA.deals.find(function(x){return x.id===id}):null;
  openM(id?'Deal bewerken':'Nieuwe deal',
  '<div class="frow"><div class="fgroup"><label>Naam zaak *</label><input id="d_naam" value="'+esc(d?d.naam:'')+'"></div>'+
  '<div class="fgroup"><label>Waarde \u20ac</label><input id="d_val" type="number" value="'+(d?d.value:279)+'"></div></div>'+
  '<div class="frow"><div class="fgroup"><label>Telefoon</label><input id="d_tel" value="'+esc(d?d.tel:'')+'"></div>'+
  '<div class="fgroup"><label>E-mail</label><input id="d_mail" value="'+esc(d?d.email:'')+'"></div></div>'+
  '<div class="frow"><div class="fgroup"><label>Plaats</label><input id="d_plaats" value="'+esc(d?d.plaats:'')+'"></div>'+
  '<div class="fgroup"><label>Categorie</label><input id="d_cat" value="'+esc(d?d.cat:'')+'"></div></div>'+
  '<div class="frow"><div class="fgroup"><label>Fase</label><select id="d_stage">'+STAGES.map(function(st){return '<option value="'+st[0]+'" '+(d&&d.stage===st[0]?'selected':'')+'>'+st[1]+'</option>'}).join('')+'</select></div>'+
  '<div class="fgroup"><label>Opvolgen op</label><input id="d_follow" type="date" value="'+(d?d.follow:'')+'"></div></div>'+
  '<div class="fgroup"><label>Notitie</label><textarea id="d_note">'+esc(d?d.note:'')+'</textarea></div>',
  '<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn" onclick="saveDeal(\''+(id||'')+'\')">Opslaan</button>');
}
function saveDeal(id){
  var n=document.getElementById('d_naam').value.trim();
  if(!n){toast('Naam is verplicht',true);return}
  var o={naam:n,value:parseFloat(document.getElementById('d_val').value)||0,tel:document.getElementById('d_tel').value.trim(),
    email:document.getElementById('d_mail').value.trim(),plaats:document.getElementById('d_plaats').value.trim(),
    cat:document.getElementById('d_cat').value.trim(),stage:document.getElementById('d_stage').value,
    follow:document.getElementById('d_follow').value,note:document.getElementById('d_note').value.trim()};
  if(id){var d=DATA.deals.find(function(x){return x.id===id});Object.assign(d,o);atPushOne(d)}
  else{o.id=nid('deal');o.log=[{t:Date.now(),txt:'Deal aangemaakt'}];o.created=Date.now();DATA.deals.push(o);logAct('Nieuwe deal: '+n)}
  saveData();closeM();toast('Deal opgeslagen');go(VIEW);
}
function dealToClient(id){
  var d=DATA.deals.find(function(x){return x.id===id});
  var c=DATA.customers.find(function(x){return x.name.toLowerCase()===d.naam.toLowerCase()});
  if(!c){c={id:nid('cust'),name:d.naam,address:(d.plaats||''),vat:'',phone:d.tel||'',email:d.email||'',status:'actief',type:'klant',tags:[],note:d.note||'',created:Date.now()};DATA.customers.push(c);logAct('Klant aangemaakt uit deal: '+d.naam)}
  saveData();closeM();toast('Klant aangemaakt, factuur staat klaar');
  mInvoice();
  setTimeout(function(){
    EDITLINES=[{d:'Webontwikkeling, ontwerp, bouw en oplevering website',q:1,p:Number(d.value)||650}];
    renderLines();calcTot();
    custPickerSet('i_cust',c.id);
  },250);
}

/* ============ OUTREACH ============ */
var ORFILTER='nieuw';
function rOutreach(){
  var list=DATA.deals.filter(function(d){return ORFILTER==='alle'?true:d.stage===ORFILTER});
  main().innerHTML=
  '<div class="topbar"><div><h2>Outreach</h2><div class="sub">Contacteer je pipeline, WhatsApp opent m\u00e9t klaargezet bericht</div></div>'+
  '<button class="btn" onclick="mDeal()">+ Lead toevoegen</button></div>'+
  '<div class="tabs">'+[['nieuw','Te contacteren'],['gecontacteerd','Opvolgen'],['alle','Alle']].map(function(f){
    return '<button class="tab'+(ORFILTER===f[0]?' active':'')+'" onclick="ORFILTER=\''+f[0]+'\';rOutreach()">'+f[1]+' ('+(f[0]==='alle'?DATA.deals.length:dealsIn(f[0]).length)+')</button>';}).join('')+'</div>'+
  (list.length?list.map(function(d){
    return '<div class="panelbox" style="padding:16px;margin-bottom:10px"><div style="display:flex;align-items:flex-start;gap:10px;flex-wrap:wrap">'+
    '<div style="flex:1;min-width:170px"><b style="font-family:var(--disp)">'+esc(d.naam)+'</b><div class="hint">'+esc(d.cat||'')+' \u00b7 '+esc(d.plaats||'')+' \u00b7 '+esc(d.tel||'geen tel')+(d.note?'<br>\ud83d\udcdd '+esc(d.note):'')+'</div></div>'+
    '<span class="pill bezig">'+stageLabel(d.stage)+'</span></div>'+
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">'+
    (isMobile(d.tel)?'<a class="btn sm" href="'+dealWa(d)+'" target="_blank" onclick="logDeal(\''+d.id+'\',\'WhatsApp geopend\')">\ud83d\udcac WhatsApp</a>':'')+
    (d.email?'<a class="btn sm" href="'+dealMail(d)+'">\u2709 Mail</a>':'')+
    '<button class="btn sm subtle" onclick="setStage(\''+d.id+'\',\'gecontacteerd\')">\u2713 Gecontacteerd</button>'+
    '<button class="btn sm subtle" onclick="vDeal(\''+d.id+'\')">Details</button>'+
    '</div></div>';
  }).join(''):'<div class="panelbox"><div class="empty">\ud83c\udf89 Niets te doen in deze lijst</div></div>');
}

/* ============ KLANTPORTAAL ============ */
function myInvoices(){return DATA.invoices.filter(function(i){return i.customerId===SESSION.customerId&&i.status!=='concept'})}
function rCPortal(){
  var invs=myInvoices(),figures=hqLedger.summary(hqLedger.issued({invoices:invs}));
  var c=customer(SESSION.customerId)||{};
  main().innerHTML=
  '<div class="topbar"><div><h2>Welkom, '+esc(SESSION.name)+'</h2><div class="sub">'+esc(c.name||'')+'</div></div></div>'+
  '<div class="stats">'+
   '<div class="stat"><div class="label">Facturen</div><div class="val gtext">'+figures.invoiceCount+'</div></div>'+
   '<div class="stat a"><div class="label">Openstaand</div><div class="val" style="color:var(--amber)">'+eur(figures.open)+'</div><div class="hint">'+figures.openCount+' facturen</div></div>'+
   '<div class="stat g"><div class="label">Betaald</div><div class="val" style="color:var(--green)">'+eur(figures.paid)+'</div></div>'+
   '<div class="stat"><div class="label">Support</div><div class="val" style="font-size:1.1rem">info@marleo.tech</div><div class="hint">ma-vr 9-18u</div></div>'+
  '</div>'+
  '<div class="panelbox"><h3>Mijn facturen</h3>'+cInvTable(invs)+'</div>';
}
function cInvTable(list){
  if(!list.length)return '<div class="empty">Nog geen facturen</div>';
  return '<div style="overflow-x:auto"><table><thead><tr><th>Nr.</th><th>Datum</th><th>Vervalt</th><th class="num">Totaal</th><th>Status</th></tr></thead><tbody>'+
  list.sort(function(a,b){return (b.date||'').localeCompare(a.date||'')}).map(function(iv){var st=hqLedger.paymentState(iv);
    return '<tr style="cursor:default"><td><b>'+esc(iv.ref)+'</b></td><td>'+fmtD(iv.date)+'</td><td>'+fmtD(iv.due)+'</td><td class="num"><b>'+eur(invTot(iv))+'</b></td><td>'+hqLedger.paymentBadge(st)+'</td></tr>';
  }).join('')+'</tbody></table></div>';
}
function rCInvoices(){
  main().innerHTML='<div class="topbar"><div><h2>Mijn facturen</h2><div class="sub">Overzicht van al je facturen</div></div></div><div class="panelbox">'+cInvTable(myInvoices())+'</div>';
}
function rCTickets(){
  main().innerHTML='<div class="topbar"><div><h2>Mijn tickets</h2><div class="sub">Support en vragen</div></div></div>'+
  '<div class="panelbox"><div class="empty"><span class="big">\uD83C\uDFAB</span>Nog geen tickets<br><span style="font-size:.82rem">Mail info@marleo.tech om een ticket te openen</span></div></div>';
}

// Restore once. Never show the legacy sign-in view during session recovery.
document.addEventListener('DOMContentLoaded',async function(){
 try{
  if(hqStartFailed||!sb){hqRetry(true);return}
  var r=await sb.auth.getSession();
  var prepared=await window.hqOpeningRead;
  window.hqOpeningRead=null;
  if(r.data&&r.data.session)await cloudEnter(r.data.session.user,prepared,r.data.session);
 }catch(e){console.error('HQ startup failed',e?.name)}
 finally{
  if(!hqLeaving)hqReveal();
  if('serviceWorker' in navigator&&window.hqFirstInstall&&!hqLeaving){
    navigator.serviceWorker.ready.then(function(reg){
      var files=performance.getEntriesByType('resource').map(e=>new URL(e.name))
        .filter(u=>u.origin===location.origin&&/\.(?:m?js|css|woff2?|png|svg|json)$/.test(u.pathname)&&/^(?:\?v=[\w.-]+)?$/.test(u.search))
        .map(u=>u.pathname+u.search);
      reg.active?.postMessage({type:'HQ_FILL_SHELL',files:files});

    }).catch(function(){});
  }
 }
},{once:true});
/* ===== LEADFINDER: bedrijven zonder (goede) website vinden via n8n + Google Places ===== */
var LEADS=[];var LEADS_BUSY=false;var LFMODE='web';
function lfCfg(){DATA.settings=DATA.settings||{};if(!DATA.settings.leadfinder)DATA.settings.leadfinder={apiKey:'',lastQ:'',lastLoc:''};return DATA.settings.leadfinder}
function lfScoreColor(s){return s>=70?'#EF4056':s>=40?'#F5A623':'#22C55E'}
function lfIsKnown(l){var n=(l.naam||'').toLowerCase();return DATA.deals.some(function(d){return (d.naam||'').toLowerCase()===n})||DATA.customers.some(function(c){return (c.name||'').toLowerCase()===n})}
function rLeads(){
  var c=lfCfg();
  var cards=LEADS.length?LEADS.map(function(l,i){
    var known=lfIsKnown(l);
    var col=lfScoreColor(l.score);
    var flags=(l.flags||[]).slice(0,4).map(function(f){return '<span class="pill concept">'+esc(f)+'</span>'}).join('');
    var web=l.website?(l.siteSource==='gevonden'?'<span class="pill lead" title="Niet op hun Google-profiel, gevonden via hun naam">\ud83d\udd0e zelf gevonden</span> ':'')+'<a href="'+esc(l.website)+'" target="_blank" rel="noopener" style="color:#60A5FA">'+esc(l.website.replace(/^https?:\/\/(www\.)?/,'').replace(/\/$/,''))+'</a>':'<span class="pill">Website nog te controleren</span>';
    var meta=(l.info&&l.info.mail?'<span class="hint">'+esc(l.info.mail)+(l.info.cms?' \u00b7 '+esc(l.info.cms):'')+'</span>':'')+(l.rating?'<span class="hint"> \u00b7 '+esc(l.rating)+'\u2605 ('+(l.reviews||0)+')</span>':'');
    var waTxt=l.tel?(typeof waMsg==='function'?waMsg(Object.assign({},l,{segment:LFMODE==='it'?'it':'web'})):''):'';
    var waUrl=l.tel?'https://wa.me/'+telDigits(l.tel)+'?text='+encodeURIComponent(waTxt):'';
    return '<div class="leadcard" style="border-left-color:'+col+'">'+
      '<div class="lc-top"><div><div class="lc-name">'+esc(l.naam)+'</div>'+(l.adres?'<div class="lc-addr">'+esc(l.adres)+'</div>':'')+'</div>'+
        '<div class="lc-score" style="background:'+col+'">'+l.score+'<small>'+(LFMODE==='it'?'RISICO':'SCORE')+'</small></div></div>'+
      (flags?'<div class="lc-flags">'+flags+'</div>':'')+
      '<div class="lc-web">'+web+(meta?' &nbsp;'+meta:'')+'</div>'+
      '<div class="lc-acts">'+
        (isMobile(l.tel)?'<a class="btn sm" style="background:#25D366;box-shadow:none;color:#fff" href="'+waUrl+'" target="_blank" rel="noopener" onclick="lfWaLog('+i+')">\ud83d\udcac WhatsApp</a>':'')+
        '<button class="btn sm subtle" onclick="lfMail('+i+')">\u2709\ufe0f Mail</button>'+
        (l.tel?'<a class="btn sm subtle" href="tel:'+esc(l.tel.replace(/\s/g,''))+'">\ud83d\udcde Bel</a>':'')+
        (l.website?'<button class="btn sm subtle" onclick="scanLead('+i+')">\ud83d\udd0d Scan</button>':'<button class="btn sm subtle" onclick="demoFromLead('+i+')">\ud83c\udfa8 Demo</button>')+
        '<button class="btn sm subtle" onclick="lfCopyPitch('+i+')">\ud83d\udccb Kopieer</button>'+
        (l.maps?'<a class="btn sm subtle" href="'+esc(l.maps)+'" target="_blank" rel="noopener">\ud83d\udccd Maps</a>':'')+
        (known?'<span class="btn sm full" style="background:#1f3a2e;color:var(--green);cursor:default">\u2713 Staat in je CRM</span>':'<button class="btn sm full" onclick="lfAdd('+i+')">\u2192 Toevoegen aan pipeline</button>')+
      '</div></div>'}).join(''):'';
  main().innerHTML=
  '<div class="topbar"><div><h2>Leadfinder</h2><div class="sub">'+(LFMODE==='it'?'Zoek grotere bedrijven en zie meteen waar hun IT en e-mailbeveiliging tekortschiet':'Zoek bedrijven in een regio en zie meteen wie geen of een zwakke website heeft')+'</div></div>'+
  (LEADS.length?'<button class="btn subtle" onclick="lfAddAll()">'+(LFMODE==='it'?'Alle risico-leads':'Alle rode leads')+' \u2192 Pipeline</button>':'')+'</div>'+
  '<div class="tabs" style="margin-bottom:12px">'+[['web','\ud83c\udf10 Websites (kleine zaken)'],['it','\ud83d\udee1\ufe0f IT & security (grotere bedrijven)']].map(function(m){return '<button class="tab'+(LFMODE===m[0]?' active':'')+'" onclick="LFMODE=\''+m[0]+'\';LEADS=[];rLeads()">'+m[1]+'</button>'}).join('')+'</div>'+
  (LFMODE==='it'?'<div class="hint" style="margin-bottom:10px">Snel zoeken: '+['boekhoudkantoor','advocatenkantoor','bouwbedrijf','transportbedrijf','productiebedrijf','verzekeringskantoor','notaris','architectenbureau','groothandel','tandartspraktijk'].map(function(q){return '<a href="#" style="color:#60A5FA;margin-right:8px;white-space:nowrap" onclick="document.getElementById(\'lf_q\').value=\''+q+'\';return false">'+q+'</a>'}).join('')+'</div>':'')+
  '<div class="panelbox"><div class="frow3" style="grid-template-columns:1.4fr 1fr .6fr auto">'+
    '<div class="fgroup" style="margin:0"><label>Wat zoek je?</label><input id="lf_q" value="'+esc(c.lastQ)+'" placeholder="bv. schoonmaakbedrijf, kapper, garage, dakwerker" onkeydown="if(event.key===\'Enter\')lfSearch()"></div>'+
    '<div class="fgroup" style="margin:0"><label>Waar?</label><input id="lf_loc" value="'+esc(c.lastLoc)+'" placeholder="bv. Deinze, Gent, Roeselare" onkeydown="if(event.key===\'Enter\')lfSearch()"></div>'+
    '<div class="fgroup" style="margin:0"><label>Max.</label><select id="lf_n"><option value="5">5</option><option value="10" selected>10</option><option value="15">15</option><option value="20">20</option></select></div>'+
    '<button class="btn" id="lf_btn" onclick="lfSearch()" '+(LEADS_BUSY?'disabled':'')+'>'+(LEADS_BUSY?'Zoeken\u2026':'Zoeken')+'</button></div>'+
    '<div class="hint" style="margin-top:10px">'+(LFMODE==='it'?'Score = IT-risico op basis van hun domein: SPF/DMARC (phishing in hun naam), https, beveiligingsheaders, zichtbare WordPress-/serverversies en mailprovider. 50+ = concreet aanknopingspunt voor een gratis security-check.':'Score 70+ = geen of kapotte website (bel deze eerst). 40-69 = verouderd of niet mobiel. Onder 40 = in orde.')+'</div></div>'+
  (LEADS.length?'<div class="panelbox"><h3 style="margin-bottom:12px">'+LEADS.length+' resultaten <span class="hint" style="font-weight:400">\u00b7 '+LEADS.filter(function(l){return l.score>=70}).length+' zonder goede website</span></h3>'+
    '<div class="leadgrid">'+cards+'</div></div>'
   :(LEADS_BUSY?'<div class="empty"><span class="big">\u23f3</span>Google doorzoeken en websites controleren\u2026 dit duurt 20 tot 60 seconden.</div>'
   :'<div class="empty"><span class="big">\ud83c\udfaf</span>Vul een branche en een gemeente in en klik op Zoeken.</div>'));
}
function scanLead(i){var l=LEADS[i];if(l)mScan(l.website||'',l.naam||'');}
function lfWaLog(i){var l=LEADS[i];if(!l)return;setTimeout(function(){if(!lfIsKnown(l)){lfAdd(i,true).then(function(){var dd=DATA.deals.find(function(x){return (x.naam||'').toLowerCase()===(l.naam||'').toLowerCase()});if(dd&&typeof logContact==='function')logContact(dd.id,'WhatsApp');rLeads()})}else{var dd=DATA.deals.find(function(x){return (x.naam||'').toLowerCase()===(l.naam||'').toLowerCase()});if(dd&&typeof logContact==='function')logContact(dd.id,'WhatsApp')}},100);}
async function lfSearch(){
  var c=lfCfg();var q=document.getElementById('lf_q').value.trim(),loc=document.getElementById('lf_loc').value.trim(),n=parseInt(document.getElementById('lf_n').value)||20;
  if(!q||!loc){toast('Vul wat en waar in',true);return}
  if(!c.apiKey){toast('Vul eerst je Google Places API-key in bij Instellingen',true);return}
  c.lastQ=q;c.lastLoc=loc;saveData();LEADS=[];LEADS_BUSY=true;rLeads();
  try{
    var fr=await sb.functions.invoke('leadfinder',{body:{query:q,location:loc,max:n,apiKey:c.apiKey,mode:LFMODE}});
    if(fr.error){var msg=fr.error.message||'fout';try{var ctx=await fr.error.context.json();if(ctx&&ctx.error)msg=ctx.error}catch(x){}throw new Error(msg)}
    var j=fr.data||{};if(j.error)throw new Error(j.error);
var list=(Array.isArray(j)?j:(j.leads||j.results||[])).slice(0,n);
    LEADS=list.map(function(x){return {naam:x.naam||x.name||'',adres:x.adres||x.address||'',tel:x.tel||x.phone||'',website:x.website||'',rating:x.rating||'',reviews:x.reviews||0,score:parseInt(x.score)||0,flags:x.flags||[],info:x.info||{},maps:x.maps||'',siteSource:x.siteSource||'',cat:q,plaats:loc,mode:LFMODE}})
      .sort(function(a,b){return b.score-a.score});
    logAct('Leadfinder: '+LEADS.length+' resultaten voor "'+q+' '+loc+'"');
    toast('\u2705 '+LEADS.length+' bedrijven gevonden');
  }catch(e){toast('Leadfinder-fout: '+e.message,true)}
  LEADS_BUSY=false;rLeads();
}
function lfOnline(l){return pipelineWebsiteLabel(l)}
async function lfAdd(i,silent){
  var l=LEADS[i];if(!l||lfIsKnown(l)){if(!silent)toast('Staat al in je CRM');return}
  var o={id:nid('deal'),naam:l.naam,tel:l.tel||'',email:'',plaats:l.plaats||'',cat:(l.mode==='it'?'IT & security \u00b7 ':'')+(l.cat||''),stage:'nieuw',value:l.mode==='it'?990:279,
    rating:l.rating||'',reviews:l.reviews||'',online:lfOnline(l),prio:l.score>=70?'Hoog':l.score>=40?'Normaal':'Laag',
    note:(l.website?'Website: '+l.website+'\n':'')+(l.flags&&l.flags.length?'Bevindingen: '+l.flags.join(', ')+'\n':'')+(l.maps?'Maps: '+l.maps:''),
    log:[{t:Date.now(),txt:'Gevonden via Leadfinder (score '+l.score+')'}],created:Date.now()};
  DATA.deals.push(o);saveData();
  var c=atCfg();
  if(c.token){try{
    var flds={'Naam':o.naam,'Telefoon':o.tel,'Plaats':o.plaats,'Categorie':o.cat,'Status':AT_STAGE2ST.nieuw,'Online aanwezigheid':o.online,'Prio':o.prio,'Notities':o.note};
    if(o.rating)flds['Rating']=String(o.rating);if(o.reviews)flds['Reviews']=String(o.reviews);
    var r=await fetch(atUrl(''),{method:'POST',headers:atHeaders(),body:JSON.stringify({records:[{fields:flds}],typecast:true})});
    if(r.ok){var j=await r.json();o.atId=(j.records&&j.records[0]&&j.records[0].id)||'';saveData()}
  }catch(e){}}
  logAct('Lead toegevoegd: '+o.naam);
  if(!silent){toast('\u2705 '+o.naam+' staat in je pipeline');rLeads()}
}
async function lfAddAll(){
  var todo=[];LEADS.forEach(function(l,i){if(l.score>=(LFMODE==='it'?50:70)&&!lfIsKnown(l))todo.push(i)});
  if(!todo.length){toast('Geen nieuwe rode leads');return}
  if(!confirm(todo.length+' leads toevoegen aan je pipeline?'))return;
  for(var k=0;k<todo.length;k++){await lfAdd(todo[k],true)}
  toast('\u2705 '+todo.length+' leads toegevoegd');rLeads();
}


/* ===== WEBSITE-AANVRAGEN: nieuwe aanvragen van marleo.tech binnenhalen als lead ===== */
async function webLeadsPull(){
  if(!sb||!CLOUD.uid)return;
  try{
    var r=await sb.from('web_leads').select('*').eq('imported',false).order('created_at');
    if(r.error||!r.data||!r.data.length)return;
    var ids=[];
    r.data.forEach(function(w){
      if(DATA.deals.some(function(d){return d.webId===w.id})){ids.push(w.id);return}
      var naam=(w.naam||'')+(w.bedrijf?' ('+w.bedrijf+')':'')||w.email||w.telefoon||'Website-aanvraag';
      var d={id:nid('deal'),webId:w.id,naam:naam,tel:w.telefoon||'',email:w.email||'',plaats:'',cat:'Website-aanvraag',kanaal:'Website',stage:'nieuw',value:0,prio:'Hoog',
        note:(w.bericht||''),follow:today(),laatstContact:'',
        log:[{t:Date.now(),txt:'🌐 Aanvraag via '+(w.bron||'website')+' op '+new Date(w.created_at).toLocaleString('nl-BE')}],created:Date.now()};
      DATA.deals.unshift(d);ids.push(w.id);
      logAct('🌐 Nieuwe website-aanvraag: '+naam);
      notifShow('Nieuwe aanvraag via de website',naam+(w.bericht?' — '+w.bericht.slice(0,80):''),'web'+w.id);
    });
    saveData();
    await sb.from('web_leads').update({imported:true}).in('id',ids);
    if(typeof VIEW!=='undefined'&&(VIEW==='pipeline'||VIEW==='dashboard'||VIEW==='outreach'||VIEW==='aanvragen'))go(VIEW);
  }catch(e){}
}


/* ===== VERKOOP: 50/50 uit offerte, herinneringen, WhatsApp vanuit Leadfinder ===== */
function daysOverdue(iv){if(!iv.due)return 0;return Math.floor((new Date(today()+'T00:00:00')-new Date(iv.due+'T00:00:00'))/864e5)}
function offToSplit(id){
  var q=DATA.invoices.find(function(x){return x.id===id});if(!q)return;
  var tot=invSub(q);
  if(window.HQBilling?.converted(q))return;
  if(!confirm('Offerte '+q.ref+' omzetten naar voorschot (50%) + eindfactuur (saldo)?\nTotaal '+eur(tot)+' excl. btw.'))return;
  var big=q.lines.filter(function(l){return l.q*l.p>=100}),small=q.lines.filter(function(l){return l.q*l.p<100});
  if(!big.length){big=q.lines;small=[]}
  if(tot<=0){toast('Controleer eerst het offertebedrag.',true);return}
  var half=Math.round(invSub({lines:big})*50)/100;
  if(half+invSub({lines:small})<=0){toast('Controleer de verdeling en korting.',true);return}
  var ref1=nextRef('factuur');
  var adv={id:nid('inv'),ref:ref1,type:'voorschot',lang:q.lang||'nl',customerId:q.customerId,date:today(),due:today(),status:'openstaand',yourref:q.yourref||'',note:'',created:Date.now(),
    lines:[{d:big.map(function(l){return l.d.split('\n')[0]}).join(' + ')+' — voorschot 50%\n'+'Totaalprijs '+money(big.reduce(function(s,l){return s+l.q*l.p},0))+' excl. btw; het saldo van '+money(half)+' excl. btw volgt bij oplevering.',q:1,p:half}].concat(small.map(function(l){return {d:l.d,q:l.q,p:l.p}}))};
  DATA.invoices.push(adv);
  var ref2=nextRef('factuur');
  var fin={id:nid('inv'),ref:ref2,type:'eindfactuur',lang:q.lang||'nl',customerId:q.customerId,date:today(),due:today(),status:'concept',yourref:q.yourref||'',note:'Saldo bij voorschot '+ref1,created:Date.now(),
    lines:[{d:big.map(function(l){return l.d.split('\n')[0]}).join(' + ')+' — saldo 50%\nBij oplevering. Voorschot '+ref1+' van '+money(half)+' excl. btw werd eerder gefactureerd.',q:1,p:half}]};
  adv.sourceOfferId=q.id;adv.finalId=fin.id;fin.advanceId=adv.id;adv.mailPending=fin.mailPending=true;
  adv.project={total:Math.round(tot*100)/100,remaining:Math.round((tot-invSub(adv))*100)/100};
  fin.lines[0].p=adv.project.remaining;
  DATA.invoices.push(fin);
  q.status='aanvaard';q.convertedInvoiceId=adv.id;
  logAct('Offerte '+q.ref+' → voorschot '+ref1+' + eindfactuur '+ref2+' (concept)');
  saveData();closeM();toast('✅ Voorschot '+ref1+' klaar, eindfactuur '+ref2+' staat als concept');go('invoices');
}
function money(v){return '€ '+(Math.round(v*100)/100).toLocaleString('nl-BE',{minimumFractionDigits:2,maximumFractionDigits:2})}
function remindText(iv){
  var c=customer(iv.customerId)||{},co=coCfg(),d=daysOverdue(iv),tot=invTot(iv);
  var naam=c.contact?c.contact.split(' ')[0]:(c.name||'');
  if(d<14)return 'Dag '+naam+',\n\nEven een vriendelijke herinnering: factuur '+iv.ref+' van '+money(tot)+' stond te betalen op '+fmtD(iv.due)+'. Misschien is ze aan je aandacht ontsnapt.\n\nOverschrijven kan op '+co.iban+' met mededeling '+iv.ref+'. Al betaald? Dan mag je dit bericht negeren.\n\nBedankt en met vriendelijke groeten,\nGiannis · Marleo';
  return 'Dag '+naam+',\n\nFactuur '+iv.ref+' van '+money(tot)+' is intussen '+d+' dagen vervallen. Mag ik vragen om ze deze week in orde te brengen?\n\nIBAN '+co.iban+' · mededeling '+iv.ref+'\n\nIs er een reden waarom ze nog openstaat? Laat het gerust weten, dan zoeken we een oplossing.\n\nMet vriendelijke groeten,\nGiannis · Marleo';
}
function remindWa(id){var iv=DATA.invoices.find(function(x){return x.id===id});var c=customer(iv.customerId)||{};if(!c.phone){toast('Geen telefoonnummer bij deze klant',true);return}
  window.open('https://wa.me/'+telDigits(c.phone)+'?text='+encodeURIComponent(remindText(iv)));(iv.log=iv.log||[]).push({t:Date.now(),txt:'Herinnering via WhatsApp'});iv.reminded=today();saveData();logAct('Herinnering gestuurd voor '+iv.ref)}
function remindMail(id){var iv=DATA.invoices.find(function(x){return x.id===id});var c=customer(iv.customerId)||{};if(!c.email){toast('Geen e-mailadres bij deze klant',true);return}
  window.open('mailto:'+encodeURIComponent(c.email)+'?subject='+encodeURIComponent('Herinnering factuur '+iv.ref)+'&body='+encodeURIComponent(remindText(iv)));(iv.log=iv.log||[]).push({t:Date.now(),txt:'Herinnering via e-mail'});iv.reminded=today();saveData();logAct('Herinnering gestuurd voor '+iv.ref)}
function remindCopy(id){var iv=DATA.invoices.find(function(x){return x.id===id});navigator.clipboard.writeText(remindText(iv)).then(function(){toast('Herinneringstekst gekopieerd')})}
/* WhatsApp vanuit Leadfinder */
function lfWa(i){var l=LEADS[i];if(!l||!l.tel)return;var d={naam:l.naam,tel:l.tel,online:lfOnline(l)};window.open('https://wa.me/'+telDigits(l.tel)+'?text='+encodeURIComponent(l.mode==='it'?itPitch(l):MSG_TPL(d)));if(!lfIsKnown(l))lfAdd(i,true).then(function(){var dd=DATA.deals.find(function(x){return x.naam===l.naam});if(dd){logContact(dd.id,'WhatsApp')}rLeads()})}


/* ===== AUTOMATISCHE TAKEN: het CRM maakt zelf taken aan op basis van je pipeline en facturen ===== */
function autoTask(key,title,due,prio,customerId,desc){
  if(DATA.tasks.some(function(t){return t.key===key}))return false;
  DATA.tasks.push({id:nid('task'),key:key,title:title,desc:desc||'',customerId:customerId||'',due:due,prio:prio||'normaal',done:false,auto:true,created:Date.now()});
  return true;
}
function plusDays(iso,n){var x=new Date((iso||today())+'T00:00:00');x.setDate(x.getDate()+n);return x.toISOString().slice(0,10)}
function autoTasks(){
  try{
    var t=today(),made=0;
    DATA.deals.forEach(function(d){
      if(d.stage==='gewonnen'||d.stage==='verloren')return;
      var cid=(DATA.customers.find(function(c){return c.name.toLowerCase()===(d.naam||'').toLowerCase()})||{}).id||'';
      if(d.stage==='nieuw'&&!d.laatstContact){
        if(autoTask('deal-contact-'+d.id,'Contacteer '+d.naam+(d.kanaal==='Website'?' (website-aanvraag!)':''),d.kanaal==='Website'?t:plusDays(t,1),d.kanaal==='Website'?'hoog':'normaal',cid,(d.tel?'Tel: '+d.tel+'\n':'')+(d.email?'Mail: '+d.email+'\n':'')+(d.note||'')))made++;
      }
      if((d.stage==='gecontacteerd'||d.stage==='gesprek')&&d.laatstContact&&plusDays(d.laatstContact,3)<=t&&!d.follow){
        if(autoTask('deal-follow-'+d.id+'-'+d.laatstContact,'Opvolgen: '+d.naam,t,'normaal',cid,'Laatste contact op '+fmtD(d.laatstContact)+' via '+(d.kanaal||'?')+'. Nog geen antwoord? Stuur een korte opvolging.'))made++;
      }
      if(d.stage==='demo'&&!d.follow){if(autoTask('deal-demo-'+d.id,'Demo opvolgen: '+d.naam,plusDays(t,2),'normaal',cid,'Vraag wat ze van de demo vinden en stel de offerte voor.'))made++}
    });
    DATA.invoices.forEach(function(iv){
      var c=customer(iv.customerId)||{};var nm=c.name||'klant';
      if(iv.type==='offerte'&&iv.status!=='aanvaard'&&iv.status!=='geweigerd'&&iv.status!=='betaald'&&plusDays(iv.date,3)<=t){
        if(autoTask('off-follow-'+iv.id,'Offerte '+iv.ref+' opvolgen ('+nm+')',t,'hoog',iv.customerId,'Verstuurd op '+fmtD(iv.date)+'. Bel of app even: heeft de klant nog vragen?'))made++;
      }
      if(iv.type==='voorschot'&&iv.status==='betaald'){
        if(autoTask('build-'+iv.id,'Start bouw website: '+nm,plusDays(iv.paidDate||t,1),'hoog',iv.customerId,'Voorschot '+iv.ref+' is betaald. Verzamel teksten, foto\'s en logo bij de klant en start de bouw.'))made++;
        if(autoTask('final-'+iv.id,'Eindfactuur versturen bij oplevering: '+nm,plusDays(iv.paidDate||t,10),'normaal',iv.customerId,'Na oplevering: eindfactuur (concept) nakijken en versturen.'))made++;
      }
      if((iv.type==='eindfactuur'||iv.type==='factuur')&&iv.status==='betaald'&&iv.paidDate){
        if(autoTask('review-'+iv.id,'Review vragen aan '+nm,plusDays(iv.paidDate,7),'normaal',iv.customerId,'Stuur het sjabloon "Review vragen" met je Google-reviewlink.'))made++;
      }
      if(iv.type!=='offerte'&&invStatus(iv)==='vervallen'){
        var lastRem=iv.reminded||'';var weekKey=lastRem?plusDays(lastRem,7):iv.due;
        if(weekKey<=t){if(autoTask('remind-'+iv.id+'-'+weekKey,'Herinnering sturen: factuur '+iv.ref+' ('+nm+')',t,'hoog',iv.customerId,eur(invTot(iv))+' vervallen op '+fmtD(iv.due)+'. Open de factuur en klik op Herinnering WhatsApp of mail.'))made++}
      }
    });
    /* taken automatisch afvinken als het probleem weg is */
    DATA.tasks.forEach(function(tk){
      if(!tk.auto||tk.done)return;
      if(tk.key.indexOf('deal-contact-')===0){var d=DATA.deals.find(function(x){return 'deal-contact-'+x.id===tk.key});if(!d||d.laatstContact||d.stage!=='nieuw'){tk.done=true}}
      if(tk.key.indexOf('remind-')===0){var id=tk.key.split('-')[1];var iv=DATA.invoices.find(function(x){return x.id===id});if(!iv||iv.status==='betaald'){tk.done=true}}
      if(tk.key.indexOf('off-follow-')===0){var iv2=DATA.invoices.find(function(x){return 'off-follow-'+x.id===tk.key});if(!iv2||iv2.status==='aanvaard'||iv2.status==='geweigerd'){tk.done=true}}
    });
    autoRenewTasks();
    if(made){_saveDataLocal();cloudSchedulePush();logAct('🤖 '+made+' taak'+(made>1?'en':'')+' automatisch aangemaakt');if(typeof VIEW!=='undefined'&&(VIEW==='tasks'||VIEW==='dashboard'))go(VIEW)}
  }catch(e){console.warn('autoTasks',e)}
}


/* ===== SJABLOON GEBRUIKEN: klant kiezen, velden invullen, openen in Gmail of WhatsApp ===== */
function tplFill(txt,v){return String(txt||'').replace(/\{(\w+)\}/g,function(m,k){return v[k]!==undefined&&v[k]!==''?v[k]:m})}
function useTemplate(id){
  var t=DATA.emailtemplates.find(function(x){return x.id===id});if(!t)return;
  var custs=DATA.customers.slice().sort(function(a,b){return a.name.localeCompare(b.name)});
  var opts='<option value="">\u2014 kies een klant of lead \u2014</option>'+custs.map(function(c){return '<option value="c:'+c.id+'">'+esc(c.name)+'</option>'}).join('')+
    DATA.deals.filter(function(d){return d.stage!=='verloren'}).map(function(d){return '<option value="d:'+d.id+'">'+esc(d.naam)+' (lead)</option>'}).join('');
  var needs=['ref','bedrag','vervaldatum','link','reviewlink'].filter(function(k){return (t.subject+t.body).indexOf('{'+k+'}')>=0});
  openM('Sjabloon gebruiken: '+t.name,
    '<div class="fgroup"><label>Voor wie?</label><select id="ut_who" onchange="utPreview(\''+id+'\')">'+opts+'</select></div>'+
    needs.map(function(k){return '<div class="fgroup"><label>'+{ref:'Factuur-/offertenummer',bedrag:'Bedrag',vervaldatum:'Vervaldatum',link:'Link naar de site/demo',reviewlink:'Google-reviewlink'}[k]+'</label><input id="ut_'+k+'" oninput="utPreview(\''+id+'\')" placeholder="'+(k==='reviewlink'?'https://g.page/r/\u2026/review':'')+'"></div>'}).join('')+
    '<div class="fgroup"><label>Voorbeeld</label><pre id="ut_prev" class="tplbody" style="max-height:220px;overflow:auto"></pre></div>',
    '<button class="btn subtle" onclick="utCopy(\''+id+'\')">\ud83d\udccb Kopieer</button><button class="btn subtle" onclick="utWa(\''+id+'\')">\ud83d\udcac WhatsApp</button><button class="btn" onclick="utMail(\''+id+'\')">\u2709\ufe0f Open in mail</button>',true);
  utPreview(id);
}
function utVals(id){
  var t=DATA.emailtemplates.find(function(x){return x.id===id});var who=(document.getElementById('ut_who')||{}).value||'';var v={};
  if(who.indexOf('c:')===0){var c=customer(who.slice(2))||{};v.bedrijf=c.name||'';v.naam=c.contact?c.contact.split(' ')[0]:(c.name||'');v.email=c.email||'';v.tel=c.phone||''}
  if(who.indexOf('d:')===0){var d=DATA.deals.find(function(x){return x.id===who.slice(2)})||{};v.bedrijf=d.naam||'';v.naam=d.contact?d.contact.split(' ')[0]:(d.naam||'');v.email=d.email||'';v.tel=d.tel||''}
  ['ref','bedrag','vervaldatum','link','reviewlink'].forEach(function(k){var el=document.getElementById('ut_'+k);if(el&&el.value.trim())v[k]=el.value.trim()});
  return {t:t,v:v,subject:tplFill(t.subject,v),body:tplFill(t.body,v)};
}
function utPreview(id){var r=utVals(id);var p=document.getElementById('ut_prev');if(p)p.textContent='Onderwerp: '+r.subject+'\n\n'+r.body}
function utLog(r){var who=r.v.bedrijf||'';if(who){logAct('\u2709\ufe0f Sjabloon "'+r.t.name+'" gebruikt voor '+who);var d=DATA.deals.find(function(x){return x.naam===who});if(d){d.laatstContact=today();d.kanaal=d.kanaal||'E-mail';(d.log=d.log||[]).push({t:Date.now(),txt:'Sjabloon: '+r.t.name});if(d.stage==='nieuw')d.stage='gecontacteerd';atPushOne(d)}saveData()}}
function utCopy(id){var r=utVals(id);navigator.clipboard.writeText('Onderwerp: '+r.subject+'\n\n'+r.body).then(function(){toast('Gekopieerd');utLog(r)})}
function utMail(id){var r=utVals(id);window.open('https://mail.google.com/mail/?view=cm&fs=1&to='+encodeURIComponent(r.v.email||'')+'&su='+encodeURIComponent(r.subject)+'&body='+encodeURIComponent(r.body));utLog(r);closeM()}
function utWa(id){var r=utVals(id);if(!r.v.tel){toast('Geen telefoonnummer bekend',true);return}window.open('https://wa.me/'+telDigits(r.v.tel)+'?text='+encodeURIComponent(r.body));utLog(r);closeM()}


/* ===== KLANT: diensten, gegevens en verlengingen ===== */
var PROD_CATS=['Websites','Modules','Hosting & e-mail','SEO & marketing','IT & security','Overig'];
function custServices(c){if(!c.services)c.services=[];return c.services}
function custInfo(c){if(!c.info)c.info={domein:'',registrar:'',url:'',hosting:'',mail:'',logins:''};return c.info}
function svcStatus(s){if(s.status==='gestopt')return 'gestopt';if(s.verval&&s.verval<today())return 'vervallen';if(s.verval&&plusDays(today(),30)>=s.verval)return 'verloopt';return 'actief'}
function rCustServices(c){
  var list=custServices(c);var info=custInfo(c);
  var rows=list.length?list.map(function(s){var st=svcStatus(s);var pill={actief:'actief',verloopt:'open',vervallen:'vervallen',gestopt:'inactief'}[st];
    return '<tr><td><b>'+esc(s.name)+'</b>'+(s.note?'<br><span class="hint" style="margin:0">'+esc(s.note)+'</span>':'')+'</td><td>'+eur(s.price)+(s.unit&&s.unit!=='stuk'?' / '+esc(s.unit):'')+'</td><td>'+(s.start?fmtD(s.start):'-')+'</td><td>'+(s.verval?fmtD(s.verval):'-')+'</td><td><span class="pill '+pill+'">'+st+'</span></td>'+
      '<td><div class="rowactions">'+(s.verval&&st!=='gestopt'?'<button class="iconbtn ok" title="Verlengd met 1 jaar" onclick="svcRenew(\''+c.id+'\',\''+s.id+'\')">↻</button>':'')+'<button class="iconbtn" onclick="mService(\''+c.id+'\',\''+s.id+'\')">✎</button><button class="iconbtn del" onclick="delService(\''+c.id+'\',\''+s.id+'\')">🗑</button></div></td></tr>'}).join(''):'';
  var yearly=list.filter(function(s){return svcStatus(s)!=='gestopt'&&/jaar/i.test(s.unit||'')}).reduce(function(a,s){return a+Number(s.price||0)},0);
  var monthly=list.filter(function(s){return svcStatus(s)!=='gestopt'&&/maand/i.test(s.unit||'')}).reduce(function(a,s){return a+Number(s.price||0)},0);
  return '<div class="panelbox"><h3>Wat we doen voor '+esc(c.name)+' <span style="display:flex;gap:6px"><select class="catpick" style="width:auto" onchange="if(this.value){addServiceFromCat(\''+c.id+'\',this.value);this.value=\'\'}"><option value="">+ Uit catalogus…</option>'+DATA.products.map(function(p){return '<option value="'+p.id+'">'+esc(p.name)+' ('+eur(p.price)+')</option>'}).join('')+'</select><button class="btn sm" onclick="mService(\''+c.id+'\')">+ Dienst</button></span></h3>'+
    (list.length?'<div style="overflow-x:auto"><table><thead><tr><th>Dienst</th><th>Prijs</th><th>Sinds</th><th>Vervalt</th><th>Status</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
    '<div class="hint" style="margin-top:8px">Terugkerend: '+eur(yearly)+' per jaar · '+eur(monthly)+' per maand. Bij een vervaldatum krijg je 30 dagen vooraf automatisch een taak.</div>'
    :'<div class="hint" style="margin-top:6px">Nog geen diensten. Kies uit de catalogus wat je voor deze klant doet (website, hosting, SEO…).</div>')+'</div>'+
  '<div class="panelbox"><h3>Gegevens van de klant <button class="btn sm subtle" onclick="mCustInfo(\''+c.id+'\')">✎ Bewerken</button></h3>'+
    '<div class="detail-grid" style="margin-top:6px">'+
    '<div><div class="lbl">Website</div>'+(info.url?'<a href="'+esc(info.url)+'" target="_blank" style="color:#60A5FA">'+esc(info.url)+'</a>':'<span class="hint" style="margin:0">-</span>')+'</div>'+
    '<div><div class="lbl">Domeinnaam</div>'+esc(info.domein||'-')+(info.registrar?' <span class="hint" style="display:inline">('+esc(info.registrar)+')</span>':'')+(info.domeinOwner?' <span class="pill '+(info.domeinOwner==='marleo'?'bezig':'inactief')+'" style="margin-left:6px">'+(info.domeinOwner==='marleo'?'Domein van Marleo':'Domein van klant')+'</span>':'')+(info.domeinVerval?' <span class="hint" style="display:inline">· vervalt '+esc(fmtD(info.domeinVerval))+'</span>':'')+'</div>'+
    '<div><div class="lbl">Hosting</div>'+esc(info.hosting||'-')+'</div>'+
    '<div><div class="lbl">E-mailadressen</div>'+esc(info.mail||'-')+'</div>'+
    '</div>'+(info.logins?'<div class="notecard" style="margin-top:12px"><div class="meta">Logins &amp; toegangen (alleen zichtbaar voor jou)</div><p>'+esc(info.logins)+'</p></div>':'')+'</div>';
}
function addServiceFromCat(cid,pid){var c=customer(cid),p=DATA.products.find(function(x){return x.id===pid});if(!c||!p)return;
  var yearly=/jaar/i.test(p.unit||''),monthly=/maand/i.test(p.unit||'');
  custServices(c).push({id:nid('svc'),productId:p.id,name:p.name,price:p.price,unit:p.unit,start:today(),verval:yearly?plusDays(today(),365):(monthly?plusDays(today(),30):''),status:'actief',note:''});
  saveData();logAct('Dienst toegevoegd bij '+c.name+': '+p.name);rCustPage()}
function mService(cid,sid){var c=customer(cid);var s=sid?custServices(c).find(function(x){return x.id===sid}):{name:'',price:0,unit:'stuk',start:today(),verval:'',status:'actief',note:''};
  openM(sid?'Dienst bewerken':'Dienst toevoegen',
    '<div class="fgroup"><label>Dienst</label><input id="s_name" value="'+esc(s.name)+'" placeholder="bv. Hosting 2026"></div>'+
    '<div class="frow"><div class="fgroup"><label>Prijs (excl. btw)</label><input id="s_price" type="number" step="0.01" value="'+(s.price||0)+'"></div><div class="fgroup"><label>Eenheid</label><select id="s_unit">'+['stuk','maand','jaar','uur'].map(function(u){return '<option '+(s.unit===u?'selected':'')+'>'+u+'</option>'}).join('')+'</select></div></div>'+
    '<div class="frow"><div class="fgroup"><label>Sinds</label><input id="s_start" type="date" value="'+esc(s.start||'')+'"></div><div class="fgroup"><label>Vervalt op (leeg = eenmalig)</label><input id="s_verval" type="date" value="'+esc(s.verval||'')+'"></div></div>'+
    '<div class="frow"><div class="fgroup"><label>Status</label><select id="s_status">'+['actief','gestopt'].map(function(u){return '<option '+(s.status===u?'selected':'')+'>'+u+'</option>'}).join('')+'</select></div><div class="fgroup"><label>Notitie</label><input id="s_note" value="'+esc(s.note||'')+'"></div></div>',
    '<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn" onclick="saveService(\''+cid+'\',\''+(sid||'')+'\')">Opslaan</button>')}
function saveService(cid,sid){var c=customer(cid);var o={name:document.getElementById('s_name').value.trim(),price:parseFloat(document.getElementById('s_price').value)||0,unit:document.getElementById('s_unit').value,start:document.getElementById('s_start').value,verval:document.getElementById('s_verval').value,status:document.getElementById('s_status').value,note:document.getElementById('s_note').value.trim()};
  if(!o.name){toast('Naam is verplicht',true);return}
  if(sid){Object.assign(custServices(c).find(function(x){return x.id===sid}),o)}else{o.id=nid('svc');custServices(c).push(o)}
  saveData();closeM();rCustPage();toast('Dienst opgeslagen')}
function delService(cid,sid){if(!confirm('Deze dienst verwijderen?'))return;var c=customer(cid);c.services=custServices(c).filter(function(x){return x.id!==sid});saveData();rCustPage()}
function svcRenew(cid,sid){var c=customer(cid);var s=custServices(c).find(function(x){return x.id===sid});var base=s.verval&&s.verval>today()?s.verval:today();s.verval=plusDays(base,/maand/i.test(s.unit||'')?30:365);
  var p=DATA.products.find(function(x){return x.id===s.productId});
  if(confirm('Verlengd tot '+fmtD(s.verval)+'. Meteen een factuur aanmaken voor '+eur(s.price)+'?')){
    DATA.invoices.push({id:nid('inv'),mailPending:true,ref:nextRef('factuur'),type:'factuur',lang:'nl',customerId:cid,date:today(),due:plusDays(today(),14),status:'openstaand',yourref:'',note:'',created:Date.now(),lines:[{d:s.name+' — verlenging tot '+fmtD(s.verval)+(p&&p.desc?'\n'+p.desc:''),q:1,p:s.price}]});
    logAct('Verlengingsfactuur aangemaakt voor '+c.name+': '+s.name)}
  saveData();rCustPage();toast('Verlengd tot '+fmtD(s.verval))}
function mCustInfo(cid){var c=customer(cid);var i=custInfo({...c});
  openM('Gegevens van '+c.name,
    '<div class="frow"><div class="fgroup"><label>Website (URL)</label><input id="ci_url" value="'+esc(i.url)+'" placeholder="https://"></div><div class="fgroup"><label>Domeinnaam</label><input id="ci_domein" value="'+esc(i.domein)+'" placeholder="jouwzaak.be"></div></div>'+
    '<div class="frow"><div class="fgroup"><label>Domein geregistreerd bij</label><input id="ci_registrar" value="'+esc(i.registrar)+'" placeholder="Cloudflare, Vimexx, Combell…"></div><div class="fgroup"><label>Hosting</label><input id="ci_hosting" value="'+esc(i.hosting)+'" placeholder="GitHub Pages, Netlify…"></div></div>'+
    '<div class="frow"><div class="fgroup"><label>Wie bezit het domein?</label><select id="ci_owner"><option value="">Nog niet ingevuld</option><option value="klant"'+(i.domeinOwner==='klant'?' selected':'')+'>De klant (staat op hun naam)</option><option value="marleo"'+(i.domeinOwner==='marleo'?' selected':'')+'>Marleo (ik beheer en factureer het)</option></select></div><div class="fgroup"><label>Domein vervalt op</label><input id="ci_verval" type="date" value="'+esc(i.domeinVerval||'')+'"></div></div>'+
    '<div class="fgroup"><label>E-mailadressen</label><input id="ci_mail" value="'+esc(i.mail)+'" placeholder="info@jouwzaak.be (Google Workspace)"></div>'+
    '<div class="fgroup"><label>Logins &amp; toegangen</label><textarea id="ci_logins" rows="4" placeholder="Bv. Google Bedrijfsprofiel: beheerder via giannis@…\nCloudflare: klant is eigenaar, ik heb beheerdersrechten">'+esc(i.logins)+'</textarea></div>',
    '<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn" onclick="saveCustInfo(\''+cid+'\')">Opslaan</button>')}
function saveCustInfo(cid){var c=customer(cid);var i=custInfo(c);['url','domein','registrar','hosting','mail','logins'].forEach(function(k){i[k]=document.getElementById('ci_'+k).value.trim()});i.domeinOwner=document.getElementById('ci_owner').value;i.domeinVerval=document.getElementById('ci_verval').value;saveData();autoRenewTasks();closeM();rCustPage();toast('Gegevens opgeslagen')}
/* verlengingen als automatische taken */
function autoRenewTasks(){var made=0;DATA.customers.forEach(function(c){var i=c.info||{};if(i.domeinOwner==='marleo'&&i.domeinVerval&&plusDays(today(),30)>=i.domeinVerval){if(autoTask('dom-'+c.id+'-'+i.domeinVerval,'Domein verlengen: '+(i.domein||c.name)+' ('+c.name+')',i.domeinVerval<today()?today():plusDays(i.domeinVerval,-30),i.domeinVerval<today()?'hoog':'normaal',c.id,'Domein vervalt op '+fmtD(i.domeinVerval)+'. Jij beheert dit domein: verleng het en factureer de klant.'))made++}});DATA.customers.forEach(function(c){custServices(c).forEach(function(s){if(s.status==='gestopt'||!s.verval)return;if(plusDays(today(),30)>=s.verval){if(autoTask('renew-'+s.id+'-'+s.verval,'Verlenging: '+s.name+' voor '+c.name,s.verval<today()?today():plusDays(s.verval,-30),s.verval<today()?'hoog':'normaal',c.id,'Vervalt op '+fmtD(s.verval)+'. Open de klant en klik op ↻ om te verlengen en te factureren.'))made++}})});if(made){_saveDataLocal();cloudSchedulePush()}}

/* ===== PIPELINE: sleep-en-drop, zoeken, snelle acties ===== */
var PIPEQ='';
function nextStage(st){var i=STAGES.findIndex(function(x){return x[0]===st});return i>=0&&i<STAGES.length-3?STAGES[i+1][0]:st}
function pipeDrag(ev,id){ev.dataTransfer.setData('text/plain',id);ev.dataTransfer.effectAllowed='move'}
function pipeDrop(ev,st){ev.preventDefault();var id=ev.dataTransfer.getData('text/plain');var d=DATA.deals.find(function(x){return x.id===id});if(d&&d.stage!==st){setStage(id,st);saveData();rPipeline()}}
function quickContact(ev,id,kanaal){ev.stopPropagation();var d=DATA.deals.find(function(x){return x.id===id});if(!d)return;
  if(kanaal==='WhatsApp'){if(!d.tel){toast('Geen telefoonnummer',true);return}window.open(dealWa(d))}
  if(kanaal==='E-mail'){if(!d.email){toast('Geen e-mailadres',true);return}window.open(dealMail(d))}
  logContact(id,kanaal);if(d.stage==='nieuw'){d.stage='gecontacteerd';atPushOne(d)}if(!d.follow)d.follow=plusDays(today(),3);saveData();rPipeline()}
function quickNext(ev,id){ev.stopPropagation();var d=DATA.deals.find(function(x){return x.id===id});var ns=nextStage(d.stage);if(ns!==d.stage){setStage(id,ns);saveData();rPipeline()}}
function dealCard(d){
  var t=today();var late=d.follow&&d.follow<=t;
  var ico={Gebeld:'📞',Gemaild:'✉',WhatsApp:'💬','E-mail':'✉',Website:'🌐'};
  var contact=d.kanaal?'<span class="cbadge" title="'+esc(d.kanaal)+(d.laatstContact?' op '+fmtD(d.laatstContact):'')+'">'+(ico[d.kanaal]||'✓')+'</span>':'';
  var days=d.laatstContact?Math.floor((new Date(t)-new Date(d.laatstContact))/864e5):null;
  return '<div class="dealcard'+(late?' late':'')+'" draggable="true" ondragstart="pipeDrag(event,\''+d.id+'\')" onclick="vDeal(\''+d.id+'\')">'+
  '<b>'+esc(d.naam)+'</b> '+contact+(d.kanaal==='Website'?'<span class="pill hoog" style="font-size:.6rem;margin-left:4px">aanvraag</span>':'')+'<div class="dmeta">'+esc(d.cat||'')+(d.plaats?' · '+esc(d.plaats):'')+(d.online?' · '+esc(pipelineWebsiteLabel(d)):'')+'</div>'+
  '<div class="drow"><span>'+eur(d.value)+'</span>'+(d.follow?'<span class="'+(late?'flate':'fok')+'">⏰ '+fmtD(d.follow)+'</span>':(days!==null?'<span class="fok">'+days+'d geleden</span>':''))+'</div>'+
  (d.volgendeActie?'<div class="dnext">→ '+esc(d.volgendeActie)+'</div>':'')+
  '<div class="dacts">'+(d.tel?(isMobile(d.tel)?'<button title="WhatsApp" onclick="quickContact(event,\''+d.id+'\',\'WhatsApp\')">💬</button>':'')+'<button title="Gebeld" onclick="quickContact(event,\''+d.id+'\',\'Gebeld\')">📞</button>':'')+(d.email?'<button title="Mail" onclick="quickContact(event,\''+d.id+'\',\'E-mail\')">✉</button>':'')+(d.stage!=='gewonnen'&&d.stage!=='verloren'?'<button title="Volgende fase" onclick="quickNext(event,\''+d.id+'\')">→</button>':'')+'</div></div>';
}
function rPipeline(){
  var t=today();var all=DATA.deals;var q=PIPEQ.toLowerCase();
  var match=function(d){return !q||(d.naam+' '+(d.plaats||'')+' '+(d.cat||'')).toLowerCase().indexOf(q)>=0};
  var open=all.filter(function(d){return d.stage!=='gewonnen'&&d.stage!=='verloren'});
  var totV=open.reduce(function(s,d){return s+Number(d.value||0)},0);
  var due=open.filter(function(d){return (d.follow&&d.follow<=t)||(d.stage==='nieuw'&&!d.laatstContact)}).sort(function(a,b){return (a.follow||'0').localeCompare(b.follow||'0')});
  var won=all.filter(function(d){return d.stage==='gewonnen'}).length,lost=all.filter(function(d){return d.stage==='verloren'}).length;
  main().innerHTML=
  '<div class="topbar"><div><h2>Pipeline</h2><div class="sub">'+open.length+' open · '+eur(totV)+' potentieel · '+won+' gewonnen · '+lost+' verloren</div></div>'+
  '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><div class="searchbox"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input placeholder="Zoek lead…" value="'+esc(PIPEQ)+'" oninput="PIPEQ=this.value;rPipeline();this.focus();this.setSelectionRange(this.value.length,this.value.length)"></div><button class="btn subtle" onclick="go(\'leads\')">🎯 Leads zoeken</button><button class="btn" onclick="mDeal()">+ Nieuwe deal</button></div></div>'+
  (due.length&&!q?'<div class="panelbox" style="border-color:rgba(245,166,35,.45);margin-bottom:16px"><h3>⏰ Vandaag opvolgen ('+due.length+')</h3><div style="display:flex;gap:8px;flex-wrap:wrap">'+due.slice(0,8).map(function(d){return '<div class="dealcard" style="margin:0;min-width:200px;flex:1" onclick="vDeal(\''+d.id+'\')"><b>'+esc(d.naam)+'</b><div class="dmeta">'+stageLabel(d.stage)+(d.follow?' · '+fmtD(d.follow):' · nog niet gecontacteerd')+'</div><div class="dacts">'+(isMobile(d.tel)?'<button onclick="quickContact(event,\''+d.id+'\',\'WhatsApp\')">💬 WhatsApp</button>':'')+(d.email?'<button onclick="quickContact(event,\''+d.id+'\',\'E-mail\')">✉ Mail</button>':'')+'</div></div>'}).join('')+'</div></div>':'')+
  '<div class="pipewrap">'+STAGES.map(function(st){
    var list=dealsIn(st[0]).filter(match).sort(function(a,b){return (a.follow||'9').localeCompare(b.follow||'9')});
    return '<div class="pipecol" ondragover="event.preventDefault();this.classList.add(\'over\')" ondragleave="this.classList.remove(\'over\')" ondrop="this.classList.remove(\'over\');pipeDrop(event,\''+st[0]+'\')"><div class="pipehead"><span>'+st[1]+'</span><span class="pipesum">'+list.length+' · '+eur(pipeValue(st[0]))+'</span></div>'+
    (list.length?list.map(dealCard).join(''):'<div class="pipeempty">sleep hierheen</div>')+'</div>';
  }).join('')+'</div>';
}

/* ===== CATALOGUS met categorieën ===== */
function rCatalog(){
  var list=DATA.products.slice();
  var groups={};PROD_CATS.forEach(function(c){groups[c]=[]});list.forEach(function(p){var c=p.cat&&groups[p.cat]?p.cat:'Overig';groups[c].push(p)});
  main().innerHTML=
  '<div class="topbar"><div><h2>Catalogus</h2><div class="sub">Je vaste diensten en prijzen. Eén klik op een offerte, factuur of bij een klant.</div></div>'+
  '<button class="btn" onclick="mProduct()">+ Nieuw item</button></div>'+
  (list.length?PROD_CATS.map(function(cat){var ps=groups[cat];if(!ps.length)return '';return '<div class="panelbox" style="padding:12px 16px"><h3>'+esc(cat)+'</h3><div style="overflow-x:auto"><table><thead><tr><th>Naam</th><th>Omschrijving (komt op de PDF)</th><th class="num">Prijs excl.</th><th>Per</th><th></th></tr></thead><tbody>'+
    ps.map(function(p){return '<tr style="cursor:pointer" onclick="mProduct(\''+p.id+'\')"><td><b>'+esc(p.name)+'</b></td><td style="color:var(--muted);max-width:420px">'+esc(p.desc||'')+'</td><td class="num"><b>'+eur(p.price)+'</b></td><td style="color:var(--muted)">'+esc(p.unit||'stuk')+'</td>'+
    '<td><div class="rowactions"><button class="iconbtn" onclick="event.stopPropagation();mProduct(\''+p.id+'\')">✎</button><button class="iconbtn del" onclick="event.stopPropagation();delProduct(\''+p.id+'\')">🗑</button></div></td></tr>'}).join('')+'</tbody></table></div></div>'}).join('')
  :'<div class="panelbox"><div class="empty"><span class="big">📦</span>Nog geen items.</div></div>');
}
function mProduct(id){
  var p=id?DATA.products.find(function(x){return x.id===id}):{name:'',desc:'',price:0,unit:'stuk',cat:'Websites'};
  openM(id?'Item bewerken':'Nieuw item',
    '<div class="frow"><div class="fgroup"><label>Naam *</label><input id="p_name" value="'+esc(p.name)+'" placeholder="bv. Website op maat"></div><div class="fgroup"><label>Categorie</label><select id="p_cat">'+PROD_CATS.map(function(c){return '<option '+((p.cat||'Overig')===c?'selected':'')+'>'+c+'</option>'}).join('')+'</select></div></div>'+
    '<div class="fgroup"><label>Omschrijving (komt onder de lijn op offerte en factuur)</label><textarea id="p_desc" rows="3">'+esc(p.desc||'')+'</textarea></div>'+
    '<div class="frow"><div class="fgroup"><label>Prijs (excl. btw)</label><input id="p_price" type="number" step="0.01" value="'+(p.price||0)+'"></div>'+
    '<div class="fgroup"><label>Per</label><select id="p_unit">'+['stuk','uur','maand','jaar'].map(function(u){return '<option '+((p.unit||'stuk')===u?'selected':'')+'>'+u+'</option>'}).join('')+'</select></div></div>',
    '<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn" onclick="saveProduct(\''+(id||'')+'\')">Opslaan</button>');
}
function saveProduct(id){
  var name=document.getElementById('p_name').value.trim();if(!name){toast('Geef een naam op',true);return}
  var o={name:name,desc:document.getElementById('p_desc').value.trim(),price:parseFloat(document.getElementById('p_price').value)||0,unit:document.getElementById('p_unit').value,cat:document.getElementById('p_cat').value};
  if(id){Object.assign(DATA.products.find(function(x){return x.id===id}),o)}else{o.id=nid('prod');DATA.products.push(o)}
  saveData();closeM();rCatalog();toast('Item bewaard');
}


/* ===== B2B-pitch (IT & security) ===== */
function itPitch(l){
  var fl=(l.flags||[]).filter(function(f){return !/Grotere zaak/.test(f)}).slice(0,3);
  var dom=(l.info&&l.info.domein)||'';
  var bevinding=fl.length?fl.map(function(f){return '\u2022 '+f}).join('\n'):'\u2022 Een aantal basisinstellingen die de meeste bedrijven over het hoofd zien';
  return 'Beste,\n\nIk ben Giannis Baert van Marleo, IT- en securitypartner voor kmo\'s in Oost- en West-Vlaanderen.\n\nBij een korte, publieke check van '+(dom||l.naam)+' viel me dit op:\n'+bevinding+'\n\nDat klinkt technisch, maar het komt hierop neer: iemand kan mails versturen die van jullie lijken te komen, naar jullie klanten of leveranciers. Dat is vandaag de meest voorkomende manier waarop kmo\'s geld verliezen (valse facturen, gewijzigde rekeningnummers).\n\nIk zet dit graag gratis en vrijblijvend voor jullie op een rijtje in een security-check van 30 minuten, met concrete stappen. Geen verkooppraatje. Als er niets aan te doen is, zeg ik dat ook.\n\nPast een kort gesprek deze of volgende week?\n\nMet vriendelijke groeten,\nGiannis Baert\nMarleo \u00b7 IT, cloud & security\ngiannis@marleo.tech \u00b7 0456 92 00 25 \u00b7 marleo.tech';
}
function lfCopyPitch(i){var l=LEADS[i];var txt=l.mode==='it'?itPitch(l):MSG_TPL({naam:l.naam,tel:l.tel,online:lfOnline(l)});
  navigator.clipboard.writeText(txt).then(function(){toast('Bericht gekopieerd, plak het in mail of LinkedIn');if(!lfIsKnown(l))lfAdd(i,true).then(rLeads)})}


/* ===== TAKEN v2: status, checklist, snooze, groepen ===== */
var TASKTAB='todo';
function tStatus(t){return t.done?'klaar':(t.status==='bezig'?'bezig':'open')}
function tSetStatus(id,st){var t=DATA.tasks.find(function(x){return x.id===id});if(!t)return;t.status=st;t.done=(st==='klaar');if(t.done)t.doneAt=today();saveData();toast(st==='klaar'?'✅ Klaar!':st==='bezig'?'Bezig…':'Terug open');rTasks()}
function tCycle(id){var t=DATA.tasks.find(function(x){return x.id===id});var n={open:'bezig',bezig:'klaar',klaar:'open'}[tStatus(t)];tSetStatus(id,n)}
function tSnooze(id,days){var t=DATA.tasks.find(function(x){return x.id===id});t.due=plusDays(today(),days);t.status=t.status||'open';saveData();toast('Verzet naar '+fmtD(t.due));rTasks()}
function tCheck(id,i){var t=DATA.tasks.find(function(x){return x.id===id});t.checklist[i].done=!t.checklist[i].done;if(t.checklist.length&&t.checklist.every(function(c){return c.done})&&!t.done){t.status='klaar';t.done=true;t.doneAt=today();toast('✅ Alles afgevinkt, taak klaar')}saveData();rTasks()}
function tAddCheck(id){var el=document.getElementById('tc_'+id);var v=(el.value||'').trim();if(!v)return;var t=DATA.tasks.find(function(x){return x.id===id});(t.checklist=t.checklist||[]).push({t:v,done:false});if(t.done){t.done=false;t.status='bezig'}saveData();rTasks();setTimeout(function(){var e=document.getElementById('tc_'+id);if(e)e.focus()},50)}
function tCard(t){
  var st=tStatus(t);var late=!t.done&&t.due&&t.due<today();
  var cl=t.checklist||[];var cdone=cl.filter(function(c){return c.done}).length;
  var pill={open:'<span class="pill concept">open</span>',bezig:'<span class="pill bezig">bezig</span>',klaar:'<span class="pill klaar">klaar</span>'}[st];
  return '<div class="taskcard'+(t.done?' done':'')+(late?' late':'')+'" id="task_'+t.id+'">'+
    '<button class="tcheck'+(t.done?' on':st==='bezig'?' half':'')+'" title="Klik: open → bezig → klaar" onclick="tCycle(\''+t.id+'\')">'+(t.done?'✓':st==='bezig'?'◐':'')+'</button>'+
    '<div class="tbody">'+
      '<div class="ttitle" onclick="tExpand(\''+t.id+'\')"><b>'+esc(t.title)+'</b> '+pill+(t.auto?' <span class="pill concept" style="font-size:.6rem">auto</span>':'')+(t.prio==='hoog'&&!t.done?' <span class="pill hoog" style="font-size:.6rem">hoog</span>':'')+'</div>'+
      '<div class="tmeta">'+(t.due?'<span class="'+(late?'flate':'')+'">⏰ '+fmtD(t.due)+(late?' (te laat)':'')+'</span>':'')+(t.customerId?' · <a href="#" onclick="CUSTVIEW=\''+t.customerId+'\';go(\'custpage\');return false" style="color:#60A5FA">'+esc(custName(t.customerId))+'</a>':'')+(cl.length?' · '+cdone+'/'+cl.length+' stappen':'')+'</div>'+
      '<div class="tdetail" id="td_'+t.id+'" style="display:'+(TASKOPEN[t.id]?'block':'none')+'">'+
        (t.desc?'<div class="tdesc">'+esc(t.desc)+'</div>':'')+
        '<div class="tchecks">'+cl.map(function(c,i){return '<label class="tchk"><input type="checkbox" '+(c.done?'checked':'')+' onchange="tCheck(\''+t.id+'\','+i+')"><span'+(c.done?' style="text-decoration:line-through;color:var(--muted)"':'')+'>'+esc(c.t)+'</span></label>'}).join('')+
        '<div class="tchkadd"><input id="tc_'+t.id+'" placeholder="+ stap toevoegen (bv. foto\'s vragen)" onkeydown="if(event.key===\'Enter\')tAddCheck(\''+t.id+'\')"><button class="btn sm subtle" onclick="tAddCheck(\''+t.id+'\')">Toevoegen</button></div></div>'+
        '<div class="tacts">'+(!t.done?'<button onclick="tSnooze(\''+t.id+'\',1)">Morgen</button><button onclick="tSnooze(\''+t.id+'\',7)">+1 week</button>':'')+'<button onclick="mTaskEdit(\''+t.id+'\')">✎ Bewerken</button><button onclick="delTask(\''+t.id+'\')">🗑</button></div>'+
      '</div></div></div>';
}
var TASKOPEN={};
function tExpand(id){TASKOPEN[id]=!TASKOPEN[id];var el=document.getElementById('td_'+id);if(el)el.style.display=TASKOPEN[id]?'block':'none'}
function rTasks(){
  var t=today(),wk=plusDays(t,7);
  var all=DATA.tasks.slice();var open=all.filter(function(x){return !x.done});
  var tabs=[['todo','Te doen',open.length],['today','Vandaag',open.filter(function(x){return x.due&&x.due<=t}).length],['done','Klaar',all.length-open.length],['all','Alle',all.length]];
  var list=TASKTAB==='todo'?open:TASKTAB==='today'?open.filter(function(x){return x.due&&x.due<=t}):TASKTAB==='done'?all.filter(function(x){return x.done}).sort(function(a,b){return (b.doneAt||'').localeCompare(a.doneAt||'')}):all;
  if(TASKTAB!=='done')list.sort(function(a,b){return (a.done-b.done)||((a.due||'9')).localeCompare(b.due||'9')||((b.prio==='hoog')-(a.prio==='hoog'))});
  var groups=TASKTAB==='todo'?[['⚠️ Te laat',function(x){return x.due&&x.due<t}],['📅 Vandaag',function(x){return x.due===t}],['Deze week',function(x){return x.due&&x.due>t&&x.due<=wk}],['Later',function(x){return x.due&&x.due>wk}],['Zonder datum',function(x){return !x.due}]]:[['',function(){return true}]];
  var html='';groups.forEach(function(g){var ls=list.filter(g[1]);if(!ls.length)return;html+=(g[0]?'<div class="tgroup">'+g[0]+' <span class="hint" style="display:inline">('+ls.length+')</span></div>':'')+ls.map(tCard).join('')});
  main().innerHTML=
  '<div class="topbar"><div><h2>Taken</h2><div class="sub">'+open.length+' te doen · klik op het rondje: open → bezig → klaar</div></div><button class="btn" onclick="mTask()">+ Nieuwe taak</button></div>'+
  '<div class="tabs">'+tabs.map(function(x){return '<button class="tab'+(TASKTAB===x[0]?' active':'')+'" onclick="TASKTAB=\''+x[0]+'\';rTasks()">'+x[1]+' ('+x[2]+')</button>'}).join('')+'</div>'+
  (html||'<div class="panelbox"><div class="empty"><span class="big">✅</span>'+(TASKTAB==='done'?'Nog niets afgewerkt.':'Niets te doen, alles onder controle!')+'</div></div>');
}
function mTaskEdit(id){
  var t=DATA.tasks.find(function(x){return x.id===id});if(!t)return;
  openM('Taak bewerken',
  '<div class="fgroup"><label>Titel *</label><input id="t_title" value="'+esc(t.title)+'"></div>'+
  '<div class="fgroup"><label>Omschrijving / wat moet er gebeuren</label><textarea id="t_desc" rows="4">'+esc(t.desc||'')+'</textarea></div>'+
  '<div class="frow"><div class="fgroup"><label>Klant</label>'+custPicker('t_cust',t.customerId||'')+'</div>'+
  '<div class="fgroup"><label>Deadline</label><input id="t_due" type="date" value="'+esc(t.due||'')+'"></div></div>'+
  '<div class="frow"><div class="fgroup"><label>Prioriteit</label><select id="t_prio"><option '+(t.prio!=='hoog'?'selected':'')+'>normaal</option><option '+(t.prio==='hoog'?'selected':'')+'>hoog</option></select></div>'+
  '<div class="fgroup"><label>Status</label><select id="t_status">'+['open','bezig','klaar'].map(function(s){return '<option '+(tStatus(t)===s?'selected':'')+'>'+s+'</option>'}).join('')+'</select></div></div>',
  '<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn" onclick="saveTaskEdit(\''+id+'\')">Opslaan</button>');
}
function saveTaskEdit(id){var t=DATA.tasks.find(function(x){return x.id===id});var title=document.getElementById('t_title').value.trim();if(!title){toast('Titel is verplicht',true);return}
  t.title=title;t.desc=document.getElementById('t_desc').value.trim();t.customerId=document.getElementById('t_cust').value;t.due=document.getElementById('t_due').value;t.prio=document.getElementById('t_prio').value;
  var st=document.getElementById('t_status').value;t.status=st;t.done=(st==='klaar');if(t.done)t.doneAt=t.doneAt||today();
  saveData();closeM();toast('Taak opgeslagen');go(VIEW)}

/* ===== KLANT: accounts & logins (socials, Google, hosting…) ===== */
var ACC_PLATFORMS=['Facebook','Instagram','TikTok','LinkedIn','Google Bedrijfsprofiel','Google Workspace / Gmail','Microsoft 365','Cloudflare','Domein / registrar','Hosting','WordPress','Webshop','E-mail (IMAP)','Andere'];
function custAccounts(c){if(!c.accounts)c.accounts=[];return c.accounts}
function rCustAccounts(c){
  var list=custAccounts(c);
  return '<div class="panelbox"><h3>Accounts &amp; logins <span style="display:flex;gap:6px"><button class="btn sm" onclick="mAccount(\''+c.id+'\')">+ Account</button></span></h3>'+
    (list.length?'<div style="overflow-x:auto"><table><thead><tr><th>Platform</th><th>Login</th><th>Wachtwoord</th><th>Beheer</th><th></th></tr></thead><tbody>'+list.map(function(a){
      return '<tr><td><b>'+esc(a.platform)+'</b>'+(a.url?'<br><a href="'+esc(a.url)+'" target="_blank" style="color:#60A5FA;font-size:.8rem">'+esc(a.url.replace(/^https?:\/\//,'').slice(0,40))+'</a>':'')+'</td>'+
      '<td><span class="mono" style="font-family:var(--mono);font-size:.85rem">'+esc(a.login||'-')+'</span>'+(a.login?' <button class="iconbtn" style="width:24px;height:24px" title="Kopieer" onclick="navigator.clipboard.writeText(\''+esc(a.login).replace(/\'/g,"\\\\'")+'\');toast(\'Gekopieerd\')">⎘</button>':'')+'</td>'+
      '<td>'+(a.pw?'<span id="pw_'+a.id+'" style="font-family:var(--mono);font-size:.85rem">••••••••</span> <button class="iconbtn" style="width:24px;height:24px" title="Toon/verberg" onclick="var e=document.getElementById(\'pw_'+a.id+'\');e.textContent=e.dataset.s?\'••••••••\':\''+esc(a.pw).replace(/\'/g,"\\\\'")+'\';e.dataset.s=e.dataset.s?\'\':\'1\'">👁</button> <button class="iconbtn" style="width:24px;height:24px" title="Kopieer" onclick="navigator.clipboard.writeText(\''+esc(a.pw).replace(/\'/g,"\\\\'")+'\');toast(\'Wachtwoord gekopieerd\')">⎘</button>':'<span class="hint" style="margin:0">-</span>')+'</td>'+
      '<td>'+(a.beheer?'<span class="pill actief">ik beheer</span>':'<span class="pill concept">klant zelf</span>')+(a.note?'<br><span class="hint" style="margin:0">'+esc(a.note)+'</span>':'')+'</td>'+
      '<td><div class="rowactions"><button class="iconbtn" onclick="mAccount(\''+c.id+'\',\''+a.id+'\')">✎</button><button class="iconbtn del" onclick="delAccount(\''+c.id+'\',\''+a.id+'\')">🗑</button></div></td></tr>'}).join('')+'</tbody></table></div>'
    :'<div class="hint" style="margin-top:6px">Nog geen accounts. Voeg toe wat je voor deze klant beheert: Facebook, Instagram, Google Bedrijfsprofiel, hosting…</div>')+
    '<div class="hint" style="margin-top:8px">Alleen zichtbaar na jouw login, opgeslagen in je eigen beveiligde cloud. Deel deze pagina nooit als scherm.</div></div>';
}
function mAccount(cid,aid){var c=customer(cid);var a=aid?custAccounts(c).find(function(x){return x.id===aid}):{platform:'Facebook',login:'',pw:'',url:'',beheer:true,note:''};
  openM(aid?'Account bewerken':'Account toevoegen',
    '<div class="frow"><div class="fgroup"><label>Platform</label><select id="a_platform">'+ACC_PLATFORMS.map(function(p){return '<option '+(a.platform===p?'selected':'')+'>'+p+'</option>'}).join('')+'</select></div><div class="fgroup"><label>URL (optioneel)</label><input id="a_url" value="'+esc(a.url||'')+'" placeholder="https://"></div></div>'+
    '<div class="frow"><div class="fgroup"><label>Login / e-mail</label><input id="a_login" value="'+esc(a.login||'')+'" autocomplete="off"></div><div class="fgroup"><label>Wachtwoord</label><input id="a_pw" type="password" value="'+esc(a.pw||'')+'" autocomplete="new-password"></div></div>'+
    '<div class="frow"><div class="fgroup"><label>Wie beheert dit?</label><select id="a_beheer"><option value="1" '+(a.beheer?'selected':'')+'>Ik beheer dit voor de klant</option><option value="" '+(!a.beheer?'selected':'')+'>Klant beheert zelf</option></select></div><div class="fgroup"><label>Notitie</label><input id="a_note" value="'+esc(a.note||'')+'" placeholder="bv. 2FA via telefoon van klant"></div></div>',
    '<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn" onclick="saveAccount(\''+cid+'\',\''+(aid||'')+'\')">Opslaan</button>')}
function saveAccount(cid,aid){var c=customer(cid);var o={platform:document.getElementById('a_platform').value,url:document.getElementById('a_url').value.trim(),login:document.getElementById('a_login').value.trim(),pw:document.getElementById('a_pw').value,beheer:!!document.getElementById('a_beheer').value,note:document.getElementById('a_note').value.trim()};
  if(aid){Object.assign(custAccounts(c).find(function(x){return x.id===aid}),o)}else{o.id=nid('acc');custAccounts(c).push(o)}saveData();closeM();rCustPage();toast('Account opgeslagen')}
function delAccount(cid,aid){if(!confirm('Dit account verwijderen?'))return;var c=customer(cid);c.accounts=custAccounts(c).filter(function(x){return x.id!==aid});saveData();rCustPage()}


function delDeal(id,ev){if(ev)ev.stopPropagation();var d=DATA.deals.find(function(x){return x.id===id});if(!d)return;if(!confirm('"'+d.naam+'" verwijderen uit je pipeline?'))return;
  DATA.deals=DATA.deals.filter(function(x){return x.id!==id});DATA.tasks=DATA.tasks.filter(function(t){return !(t.key&&t.key.indexOf(id)>=0)});
  if(d.atId&&atCfg().token){try{fetch(atUrl('/'+d.atId),{method:'DELETE',headers:atHeaders()})}catch(e){}}
  logAct('Lead verwijderd: '+d.naam);saveData();closeM();toast('Verwijderd');go(VIEW)}
function dedupeDeals(){
  var seen={},out=[],removed=0;
  DATA.deals.slice().sort(function(a,b){return (a.created||0)-(b.created||0)}).forEach(function(d){
    var key=(d.webId?'w:'+d.webId:'')||('n:'+String(d.naam||'').toLowerCase().replace(/\s*\(.*\)\s*$/,'').trim()+'|'+String(d.email||d.tel||'').toLowerCase());
    if(seen[key]){var keep=seen[key];if(d.laatstContact&&!keep.laatstContact)keep.laatstContact=d.laatstContact;if(!keep.atId&&d.atId)keep.atId=d.atId;removed++;return}
    seen[key]=d;out.push(d)});
  if(removed){DATA.deals=out;saveData();toast(removed+' dubbele lead'+(removed>1?'s':'')+' samengevoegd');go(VIEW)}else toast('Geen dubbels gevonden')}


/* ===== AANVRAGEN: alle website-aanvragen op één pagina ===== */
var AANTAB='open';
function isWebDeal(d){return d.kanaal==='Website'||(d.cat||'').toLowerCase().indexOf('website-aanvraag')>=0||!!d.webId}
function rAanvragen(){
  var all=DATA.deals.filter(isWebDeal).sort(function(a,b){return (b.created||0)-(a.created||0)});
  var open=all.filter(function(d){return d.stage!=='gewonnen'&&d.stage!=='verloren'});
  var list=AANTAB==='open'?open:AANTAB==='nieuw'?open.filter(function(d){return d.stage==='nieuw'}):all;
  main().innerHTML=
  '<div class="topbar"><div><h2>Aanvragen via de website</h2><div class="sub">'+open.length+' open \u00b7 komen automatisch binnen via het contactformulier op marleo.tech</div></div>'+
  '<div style="display:flex;gap:8px;flex-wrap:wrap">'+(list.length?'<button class="btn subtle" onclick="delAanvragen(\'sel\')">\ud83d\uddd1 Geselecteerde verwijderen</button>':'')+'<button class="btn subtle" onclick="dedupeDeals()">Dubbels opruimen</button></div></div>'+
  '<div class="tabs">'+[['nieuw','Nieuw'],['open','Open'],['alle','Alle']].map(function(t){var n=t[0]==='nieuw'?open.filter(function(d){return d.stage==='nieuw'}).length:t[0]==='open'?open.length:all.length;return '<button class="tab'+(AANTAB===t[0]?' active':'')+'" onclick="AANTAB=\''+t[0]+'\';rAanvragen()">'+t[1]+' ('+n+')</button>'}).join('')+'</div>'+
  (list.length?'<div class="panelbox" style="padding:8px 12px"><div style="overflow-x:auto"><table><thead><tr><th style="width:30px"><input type="checkbox" onchange="document.querySelectorAll(\'.aan-sel\').forEach(function(c){c.checked=event.target.checked})"></th><th>Wie</th><th>Contact</th><th>Bericht</th><th>Wanneer</th><th>Status</th><th></th></tr></thead><tbody>'+
    list.map(function(d){var when=d.created?new Date(d.created).toLocaleString('nl-BE',{day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit'}):'';
      return '<tr><td><input type="checkbox" class="aan-sel" value="'+d.id+'" onclick="event.stopPropagation()"></td>'+
      '<td onclick="vDeal(\''+d.id+'\')"><b>'+esc(d.naam)+'</b></td>'+
      '<td onclick="vDeal(\''+d.id+'\')" style="font-size:.85rem">'+(d.email?'<a href="mailto:'+esc(d.email)+'" style="color:#60A5FA" onclick="event.stopPropagation()">'+esc(d.email)+'</a>':'')+(d.tel?'<br><a href="tel:'+esc(d.tel)+'" onclick="event.stopPropagation()">'+esc(d.tel)+'</a>':'')+'</td>'+
      '<td onclick="vDeal(\''+d.id+'\')" style="font-size:.85rem;color:var(--muted);max-width:360px;white-space:pre-line">'+esc((d.note||'').slice(0,220))+'</td>'+
      '<td onclick="vDeal(\''+d.id+'\')" style="font-size:.8rem;color:var(--muted);white-space:nowrap">'+when+'</td>'+
      '<td onclick="vDeal(\''+d.id+'\')"><span class="pill '+(d.stage==='nieuw'?'hoog':d.stage==='gewonnen'?'klaar':d.stage==='verloren'?'inactief':'bezig')+'">'+stageLabel(d.stage)+'</span></td>'+
      '<td><div class="rowactions">'+(isMobile(d.tel)?'<button class="iconbtn" title="WhatsApp" onclick="quickContact(event,\''+d.id+'\',\'WhatsApp\')">\ud83d\udcac</button>':'')+(d.email?'<button class="iconbtn" title="Mail" onclick="quickContact(event,\''+d.id+'\',\'E-mail\')">\u2709</button>':'')+'<button class="iconbtn ok" title="Gewonnen" onclick="event.stopPropagation();setStage(\''+d.id+'\',\'gewonnen\');saveData();rAanvragen()">\u2713</button><button class="iconbtn del" title="Verwijderen" onclick="delDeal(\''+d.id+'\',event)">\ud83d\uddd1</button></div></td></tr>'}).join('')+
    '</tbody></table></div></div>':'<div class="panelbox"><div class="empty"><span class="big">\ud83d\udce9</span>Geen aanvragen'+(AANTAB==='nieuw'?' die nog nieuw zijn':'')+'.</div></div>');
}
function delAanvragen(mode){
  var ids=[].slice.call(document.querySelectorAll('.aan-sel:checked')).map(function(c){return c.value});
  if(!ids.length){toast('Vink eerst aanvragen aan',true);return}
  if(!confirm(ids.length+' aanvra'+(ids.length>1?'gen':'ag')+' verwijderen?'))return;
  DATA.deals=DATA.deals.filter(function(d){return ids.indexOf(d.id)<0});DATA.tasks=DATA.tasks.filter(function(t){return !ids.some(function(id){return t.key&&t.key.indexOf(id)>=0})});
  logAct(ids.length+' aanvragen verwijderd');saveData();toast('Verwijderd');rAanvragen();
}


/* ===== PUSH-MELDINGEN (Web Push via Supabase) ===== */
var VAPID_PUBLIC='BAa6szatFD6JDr3Zk3U7tq0YOhFQvwZ1mNAnlJVC8T2faeH0rJsoeRduTz7lyLK-VDl3nzGUAtGlGJbqYPnhJsQ';
function b64ToU8(s){var p='='.repeat((4-s.length%4)%4);var b=(s+p).replace(/-/g,'+').replace(/_/g,'/');var r=atob(b);var a=new Uint8Array(r.length);for(var i=0;i<r.length;i++)a[i]=r.charCodeAt(i);return a}
function isStandalone(){return window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true}
function isIOS(){return /iPhone|iPad|iPod/.test(navigator.userAgent)}
function pushSupported(){return 'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window}
var PUSHLOG=[];function plog(m){PUSHLOG.push(m);var el=document.getElementById('pushlog');if(el){el.textContent=PUSHLOG.join('\n');el.style.display='block'}}
async function pushRegisterSW(){var reg=await navigator.serviceWorker.register('./sw.js',{scope:'./'});await navigator.serviceWorker.ready;return reg}
async function pushEnable(){
  PUSHLOG=[];
  try{
    if(!pushSupported()){toast('Dit toestel/browser ondersteunt geen push',true);plog('Geen PushManager in deze browser');return}
    if(isIOS()&&!isStandalone()){plog('Op iPhone werkt push alleen vanuit de app op je beginscherm.');openM('Eerst installeren','<p>Op iPhone werken meldingen alleen als Marleo HQ als app op je beginscherm staat.</p><ol style="margin:12px 0 0 18px;line-height:1.8"><li>Tik in Safari op <b>Delen</b> (vierkant met pijl)</li><li>Kies <b>Zet op beginscherm</b></li><li>Open <b>Marleo HQ</b> vanaf je beginscherm en log in</li><li>Kom terug naar Instellingen en tik opnieuw op <b>Meldingen inschakelen</b></li></ol>','<button class="btn" onclick="closeM()">Ok</button>');return}
    var perm=await Notification.requestPermission();plog('Toestemming: '+perm);
    if(perm!=='granted'){toast('Meldingen geweigerd. Zet ze aan via Instellingen > Meldingen > Marleo HQ.',true);return}
    var reg=await pushRegisterSW();plog('Service worker klaar');
    var sub=await reg.pushManager.getSubscription();
    if(!sub){sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64ToU8(VAPID_PUBLIC)});plog('Abonnement aangemaakt')}else plog('Bestaand abonnement');
    await pushSave(sub);
    var r=await sb.functions.invoke('notify',{body:{test:true}});
    var d=r.data||{};plog('Testmelding: '+JSON.stringify(d));
    if(d.push>0){toast('✅ Meldingen staan aan op dit toestel');DATA.settings.pushOn=true;saveData()}
    else toast('Opgeslagen, maar de testmelding mislukte: '+(d.lastErr||d.error||'?'),true);
    if(VIEW==='settings')go('settings');
  }catch(e){plog('Fout: '+e.message);toast('Fout: '+e.message,true)}
}
async function pushSave(sub){
  var j=sub.toJSON();var dev=isIOS()?'iPhone':(/Android/.test(navigator.userAgent)?'Android':'Computer');
  var r=await sb.from('push_subscriptions').upsert({user_id:CLOUD.uid,endpoint:j.endpoint,p256dh:j.keys.p256dh,auth:j.keys.auth,device:dev},{onConflict:'endpoint'});
  if(r.error)throw new Error(r.error.message);plog('Toestel geregistreerd ('+dev+')');
}
async function pushDisable(){try{var reg=await navigator.serviceWorker.getRegistration('./');var sub=reg&&await reg.pushManager.getSubscription();if(sub){await sb.from('push_subscriptions').delete().eq('endpoint',sub.endpoint);await sub.unsubscribe()}DATA.settings.pushOn=false;saveData();toast('Meldingen uit op dit toestel');go('settings')}catch(e){toast(e.message,true)}}
async function pushTest(){var r=await sb.functions.invoke('notify',{body:{test:true}});var d=r.data||{};toast(d.push>0?'Testmelding verstuurd naar '+d.push+' toestel(len)':'Mislukt: '+(d.lastErr||d.error||'geen toestel'),!(d.push>0))}
async function pushDigestNow(){var r=await sb.functions.invoke('notify',{body:{digest:true}});var d=r.data||{};toast(d.push>0||d.telegram?'Dagoverzicht verstuurd':'Mislukt: '+(d.lastErr||d.error||'?'),!(d.push>0||d.telegram))}
async function pushStatusHtml(){
  var n=0,devs=[];try{var r=await sb.from('push_subscriptions').select('device,created_at,last_ok').eq('user_id',CLOUD.uid);devs=r.data||[];n=devs.length}catch(e){}
  var here=false;try{var reg=await navigator.serviceWorker.getRegistration('./');here=!!(reg&&await reg.pushManager.getSubscription())}catch(e){}
  var el=document.getElementById('pushstatus');if(!el)return;
  el.innerHTML=(n?'<div style="margin-bottom:8px">'+devs.map(function(d){return '<span class="pill actief" style="margin-right:6px">'+esc(d.device||'toestel')+(d.last_ok?' ✓':'')+'</span>'}).join('')+'</div>':'<div class="hint" style="margin-bottom:8px">Nog geen toestel gekoppeld.</div>')+
    '<div style="display:flex;gap:8px;flex-wrap:wrap">'+(here?'<span class="pill" style="background:rgba(34,197,94,.15);color:#22C55E">✓ Dit toestel krijgt meldingen</span><button class="btn sm subtle" onclick="pushTest()">Test melding</button><button class="btn sm subtle" onclick="pushDigestNow()">Stuur dagoverzicht nu</button><button class="btn sm subtle" onclick="pushDisable()">Uitzetten hier</button>':'<button class="btn sm" onclick="pushEnable()">🔔 Meldingen inschakelen op dit toestel</button>')+'</div>';
}
/* SW altijd registreren (offline + push-ontvangst), en resubscribe-berichten opvangen */
if('serviceWorker' in navigator){window.hqFirstInstall=!navigator.serviceWorker.controller;navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(function(){});navigator.serviceWorker.addEventListener('message',function(e){if(e.data&&e.data.type==='MARLEO_RESUBSCRIBE'&&CLOUD.uid){try{var j=e.data.sub;sb.from('push_subscriptions').upsert({user_id:CLOUD.uid,endpoint:j.endpoint,p256dh:j.keys.p256dh,auth:j.keys.auth},{onConflict:'endpoint'})}catch(x){}}})}
/* Telegram (optioneel) */
async function tgSave(){var t=document.getElementById('tg_token').value.trim(),c=document.getElementById('tg_chat').value.trim();var r=await sb.from('push_settings').upsert({user_id:CLOUD.uid,telegram_token:t||null,telegram_chat:c||null},{onConflict:'user_id'});if(r.error){toast(r.error.message,true);return}toast('Telegram opgeslagen');if(t&&c){var x=await sb.functions.invoke('notify',{body:{test:true}});var d=x.data||{};toast(d.telegram?'✅ Telegram-test verstuurd':'Telegram mislukt: '+(d.tgErr||d.error||'?'),!d.telegram)}}
async function tgLoad(){try{var r=await sb.from('push_settings').select('telegram_token,telegram_chat').eq('user_id',CLOUD.uid).maybeSingle();var d=r.data||{};var a=document.getElementById('tg_token'),b=document.getElementById('tg_chat');if(a)a.value=d.telegram_token||'';if(b)b.value=d.telegram_chat||''}catch(e){}}


/* ===== KLANT ZOEKEN (combobox) + KBO-opzoeking ===== */
function custPicker(id,selectedId,allowNone){
  var c=selectedId?customer(selectedId):null;
  return '<div class="cpick"><input type="hidden" id="'+id+'" value="'+esc(selectedId||'')+'">'+
    '<input class="cpick-in" id="'+id+'_q" autocomplete="off" placeholder="Typ om te zoeken…" value="'+esc(c?c.name:'')+'" oninput="cpFilter(\''+id+'\')" onfocus="cpFilter(\''+id+'\')" onkeydown="cpKey(event,\''+id+'\')">'+
    '<div class="cpick-dd" id="'+id+'_dd"></div></div>';
}
function cpFilter(id){
  var q=(document.getElementById(id+'_q').value||'').toLowerCase().trim();var dd=document.getElementById(id+'_dd');
  var list=DATA.customers.filter(function(c){return !q||(c.name+' '+(c.address||'')+' '+(c.vat||'')+' '+(c.contact||'')).toLowerCase().indexOf(q)>=0}).sort(function(a,b){return a.name.localeCompare(b.name)}).slice(0,8);
  dd.innerHTML=list.map(function(c){return '<div class="cpick-it" onmousedown="cpPick(\''+id+'\',\''+c.id+'\')"><b>'+esc(c.name)+'</b>'+(c.address?'<span>'+esc(c.address)+'</span>':'')+'</div>'}).join('')+
    '<div class="cpick-it new" onmousedown="cpNew(\''+id+'\')">+ Nieuwe klant'+(q?' “'+esc(document.getElementById(id+'_q').value)+'”':'')+'</div>';
  dd.style.display='block';
  var q2=document.getElementById(id+'_q');q2.onblur=function(){setTimeout(function(){dd.style.display='none'},150)};
}
function cpKey(ev,id){if(ev.key==='Enter'){ev.preventDefault();var f=document.querySelector('#'+id+'_dd .cpick-it:not(.new)');if(f)f.dispatchEvent(new Event('mousedown'))}if(ev.key==='Escape')document.getElementById(id+'_dd').style.display='none'}
function cpPick(id,cid){var c=customer(cid);document.getElementById(id).value=cid;document.getElementById(id+'_q').value=c?c.name:'';document.getElementById(id+'_dd').style.display='none'}
function custPickerSet(id,cid){var h=document.getElementById(id);if(!h)return;h.value=cid||'';var c=cid?customer(cid):null;var q=document.getElementById(id+'_q');if(q)q.value=c?c.name:''}
function cpNew(id){var name=document.getElementById(id+'_q').value.trim();window.__cpReturn=id;mCustomer();setTimeout(function(){var n=document.getElementById('c_name');if(n&&name)n.value=name},50)}
/* KBO */
async function kboLookup(){
  var v=document.getElementById('c_vat').value.trim();if(!v){toast('Vul eerst een btw-/ondernemingsnummer in',true);return}
  var btn=document.getElementById('kbo_btn');if(btn){btn.disabled=true;btn.textContent='Zoeken…'}
  try{
    var r=await sb.functions.invoke('kbo',{body:{vat:v}});var d=r.data||{};
    if(r.error){var msg=r.error.message;try{var ctx=await r.error.context.json();if(ctx&&ctx.error)msg=ctx.error}catch(x){}throw new Error(msg)}
    if(d.error)throw new Error(d.error);
    document.getElementById('c_vat').value=d.vat||v;
    if(!d.found){toast(d.valid===false?'Btw-nummer niet geldig volgens VIES':'Niet gevonden in KBO',true);return}
    var n=document.getElementById('c_name');if(d.name&&(!n.value.trim()||confirm('Naam vervangen door “'+d.name+'”?')))n.value=d.name;
    var addr=[d.street,(d.zip+' '+d.city).trim()].filter(Boolean).join(', ');if(addr)document.getElementById('c_addr').value=addr;
    var note=document.getElementById('c_note');if(d.legalForm&&note&&note.value.indexOf(d.legalForm)<0)note.value=(note.value?note.value+'\n':'')+d.legalForm+(d.status?' · '+d.status:'');
    toast('✅ Gevonden via '+(d.source||'KBO')+(d.valid===false?' (btw-nummer niet actief!)':''));
  }catch(e){toast('Opzoeken mislukt: '+e.message,true)}
  if(btn){btn.disabled=false;btn.textContent='🔍 KBO'}
}


/* ===== KOPPELINGEN: Google Agenda + Gmail, Wise, WhatsApp Cloud API, Website-monitor, LinkedIn ===== */
if(!DATA.comms)DATA.comms=[];if(!DATA.monitor)DATA.monitor=[];
var INT={row:null,loaded:false,waTemplates:null,wiseLast:0,gcalLast:0};
function gCfg(){DATA.settings=DATA.settings||{};if(!DATA.settings.google)DATA.settings.google={clientId:'973261511401-290h0ilg0i3e5gq5utaalje3pgm71n24.apps.googleusercontent.com',from:'giannis@marleo.tech',fromName:'Giannis Baert | Marleo',sync:true};if(!DATA.settings.google.clientId)DATA.settings.google.clientId='973261511401-290h0ilg0i3e5gq5utaalje3pgm71n24.apps.googleusercontent.com';return DATA.settings.google}
async function intLoad(){if(!sb||!CLOUD.uid)return INT.row;var r=await sb.from('integrations').select('*').eq('user_id',CLOUD.uid).maybeSingle();INT.row=r.data||{};INT.loaded=true;return INT.row}
async function intSave(patch){if(!sb||!CLOUD.uid){toast('Niet ingelogd in de cloud',true);return false}patch.user_id=CLOUD.uid;patch.updated_at=new Date().toISOString();var r=await sb.from('integrations').upsert(patch,{onConflict:'user_id'});if(r.error){toast(r.error.message,true);return false}INT.row=Object.assign(INT.row||{},patch);return true}
function commLog(o){o.id=nid('cm');o.t=Date.now();DATA.comms.unshift(o);DATA.comms=DATA.comms.slice(0,500);saveData()}
function liUrl(person,company){var q=[person,company].filter(Boolean).join(' ');return person?'https://www.linkedin.com/search/results/people/?keywords='+encodeURIComponent(q):'https://www.linkedin.com/search/results/companies/?keywords='+encodeURIComponent(company||'')}
function rnd(n){var a=new Uint8Array(n||16);crypto.getRandomValues(a);return Array.from(a).map(function(x){return x.toString(16).padStart(2,'0')}).join('')}

/* ---------- Google (Agenda + Gmail) ---------- */
var G={token:null,exp:0};try{var _g=JSON.parse(sessionStorage.getItem('g_tok')||'null');if(_g&&_g.exp>Date.now())G=_g}catch(e){}
function gConnected(){return !!(gCfg().clientId&&G.token&&Date.now()<G.exp)}
function gLoad(cb){if(window.google&&google.accounts&&google.accounts.oauth2)return cb();var s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.async=true;s.onload=cb;s.onerror=function(){toast('Google-script kon niet laden',true)};document.head.appendChild(s)}
function gToken(interactive){return new Promise(function(res,rej){
  var cfg=gCfg();if(!cfg.clientId){rej(new Error('Vul eerst je Google client-id in bij Instellingen → Koppelingen'));return}
  if(G.token&&Date.now()<G.exp-60000)return res(G.token);
  gLoad(function(){
    var tc=google.accounts.oauth2.initTokenClient({client_id:cfg.clientId,scope:'https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/gmail.send',
      callback:function(r){if(r.error){rej(new Error(r.error_description||r.error));return}G={token:r.access_token,exp:Date.now()+(r.expires_in||3600)*1000};try{sessionStorage.setItem('g_tok',JSON.stringify(G))}catch(e){}gStatus();res(G.token)},
      error_callback:function(e){rej(new Error(e&&e.type==='popup_closed'?'Aanmelden geannuleerd':(e&&e.message)||'Google-aanmelding mislukt'))}});
    tc.requestAccessToken({prompt:interactive?'consent':''});
  });
})}
async function gApi(method,url,body,retry){
  var tok=await gToken(false);
  var r=await fetch(url,{method:method,headers:{Authorization:'Bearer '+tok,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
  if(r.status===401&&!retry){G={token:null,exp:0};try{sessionStorage.removeItem('g_tok')}catch(e){}await gToken(true);return gApi(method,url,body,true)}
  var j=r.status===204?{}:await r.json().catch(function(){return{}});
  if(!r.ok)throw new Error((j.error&&j.error.message)||('Google '+r.status));
  return j;
}
async function gConnect(){var id=(document.getElementById('g_client')||{}).value;if(id!==undefined){gCfg().clientId=id.trim();saveData()}try{await gToken(true);toast('✅ Google gekoppeld');gStatus();gcalPull(true)}catch(e){toast(e.message,true)}}
function gDisconnect(){if(G.token&&window.google&&google.accounts)try{google.accounts.oauth2.revoke(G.token,function(){})}catch(e){}G={token:null,exp:0};try{sessionStorage.removeItem('g_tok')}catch(e){}gStatus();toast('Google losgekoppeld')}
function gStatus(){var el=document.getElementById('g_status');if(!el)return;el.innerHTML=gConnected()?'<span style="color:var(--green)">● Gekoppeld</span> – Agenda en Gmail actief in deze browsersessie':(gCfg().clientId?'<span style="color:var(--amber)">● Client-id ingevuld, nog niet aangemeld</span>':'<span style="color:var(--muted)">○ Niet gekoppeld</span>')}

/* Google Agenda: afspraken tweerichtingsverkeer */
function gcalBody(a){var c=a.customerId?customer(a.customerId):null;var desc=(a.note||'')+(c?'\n\nKlant: '+c.name+(c.phone?' · '+c.phone:'')+(c.email?' · '+c.email:''):'');
  var b={summary:a.title,description:desc.trim(),extendedProperties:{private:{marleo:a.id}}};
  if(a.time){var st=new Date(a.date+'T'+a.time+':00');var en=new Date(st.getTime()+60*60000);b.start={dateTime:a.date+'T'+a.time+':00',timeZone:'Europe/Brussels'};b.end={dateTime:en.getFullYear()+'-'+String(en.getMonth()+1).padStart(2,'0')+'-'+String(en.getDate()).padStart(2,'0')+'T'+String(en.getHours()).padStart(2,'0')+':'+String(en.getMinutes()).padStart(2,'0')+':00',timeZone:'Europe/Brussels'}}
  else{var d2=new Date(a.date+'T12:00:00');d2.setDate(d2.getDate()+1);b.start={date:a.date};b.end={date:d2.toISOString().slice(0,10)}}
  return b}
async function gcalPush(a){if(!gCfg().clientId||!gCfg().sync||!a||!a.date)return;try{
  if(a.gcalId){await gApi('PUT','https://www.googleapis.com/calendar/v3/calendars/primary/events/'+encodeURIComponent(a.gcalId),gcalBody(a))}
  else{var r=await gApi('POST','https://www.googleapis.com/calendar/v3/calendars/primary/events',gcalBody(a));a.gcalId=r.id;saveData()}
  }catch(e){toast('Google Agenda: '+e.message,true)}}
async function gcalDelete(gid){if(!gid||!gCfg().clientId)return;try{await gApi('DELETE','https://www.googleapis.com/calendar/v3/calendars/primary/events/'+encodeURIComponent(gid))}catch(e){}}
async function gcalPull(silent){if(!gCfg().clientId||!gCfg().sync)return;try{
  var tmin=new Date(Date.now()-14*864e5).toISOString(),tmax=new Date(Date.now()+120*864e5).toISOString();
  var r=await gApi('GET','https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&maxResults=250&timeMin='+encodeURIComponent(tmin)+'&timeMax='+encodeURIComponent(tmax));
  var seen={},n=0,upd=0;
  (r.items||[]).forEach(function(ev){if(ev.status==='cancelled')return;seen[ev.id]=1;
    var date=ev.start.date||(ev.start.dateTime||'').slice(0,10),time=ev.start.dateTime?ev.start.dateTime.slice(11,16):'';
    var a=DATA.appointments.find(function(x){return x.gcalId===ev.id});
    if(!a){a=DATA.appointments.find(function(x){return !x.gcalId&&x.date===date&&x.title===(ev.summary||'')});if(a)a.gcalId=ev.id}
    if(a){if(a.title!==(ev.summary||a.title)||a.date!==date||a.time!==time){a.title=ev.summary||a.title;a.date=date;a.time=time;upd++}}
    else{DATA.appointments.push({id:nid('appt'),title:ev.summary||'(zonder titel)',date:date,time:time,customerId:'',note:(ev.description||'').split('\n\nKlant:')[0].slice(0,300),gcalId:ev.id});n++}
  });
  var before=DATA.appointments.length;
  DATA.appointments=DATA.appointments.filter(function(x){if(!x.gcalId)return true;if(x.date<tmin.slice(0,10)||x.date>tmax.slice(0,10))return true;return !!seen[x.gcalId]});
  var gone=before-DATA.appointments.length;INT.gcalLast=Date.now();
  if(n||upd||gone){saveData();if(VIEW==='agenda')rAgenda();if(VIEW==='dashboard')rDash()}
  if(!silent)toast('Google Agenda: '+n+' nieuw, '+upd+' bijgewerkt'+(gone?', '+gone+' verwijderd':''));
  }catch(e){if(!silent)toast('Google Agenda: '+e.message,true)}}
var _saveAppt0=saveAppt;saveAppt=function(id){var before=DATA.appointments.length;_saveAppt0(id);var a=id?DATA.appointments.find(function(x){return x.id===id}):(DATA.appointments.length>before?DATA.appointments[DATA.appointments.length-1]:null);if(a)gcalPush(a)};
var _delAppt0=delAppt;delAppt=function(id){var a=DATA.appointments.find(function(x){return x.id===id});var gid=a&&a.gcalId;_delAppt0(id);if(gid)gcalDelete(gid)};
var _rAgenda0=rAgenda;rAgenda=function(){_rAgenda0();var tb=main().querySelector('.topbar');if(tb&&gCfg().clientId){tb.insertAdjacentHTML('beforeend','<button class="btn subtle" style="margin-left:8px" onclick="gcalPull()">↻ Google Agenda</button>');if(Date.now()-INT.gcalLast>5*60000&&gConnected())gcalPull(true)}};

/* Gmail: verzenden vanuit de CRM */
function b64u(s){return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function b64utf(s){return btoa(unescape(encodeURIComponent(s)))}
function mimeWord(s){return /^[\x20-\x7e]*$/.test(s)?s:'=?UTF-8?B?'+b64utf(s)+'?='}
async function gmSend(o){
  var cfg=gCfg();var from=(cfg.fromName?mimeWord(cfg.fromName)+' ':'')+'<'+(cfg.from||'giannis@marleo.tech')+'>';
  var lines=['From: '+from,'To: '+o.to,'Subject: '+mimeWord(o.subject||''),'MIME-Version: 1.0'];var body;
  if(o.attach){var bnd='marleo_'+Date.now();lines.push('Content-Type: multipart/mixed; boundary="'+bnd+'"');
    body='--'+bnd+'\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n'+b64utf(o.text||'')+'\r\n--'+bnd+'\r\nContent-Type: '+(o.attach.type||'application/pdf')+'; name="'+o.attach.name+'"\r\nContent-Disposition: attachment; filename="'+o.attach.name+'"\r\nContent-Transfer-Encoding: base64\r\n\r\n'+o.attach.b64.replace(/(.{76})/g,'$1\r\n')+'\r\n--'+bnd+'--'}
  else{lines.push('Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64');body=b64utf(o.text||'')}
  var raw=lines.join('\r\n')+'\r\n\r\n'+body;
  return gApi('POST','https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{raw:b64u(raw)});
}
var MAILCTX=null;
function mMail(o){MAILCTX=o||{};
  openM('✉️ E-mail versturen',
   '<div class="frow"><div class="fgroup"><label>Aan</label><input id="gm_to" value="'+esc(o.to||'')+'" placeholder="klant@bedrijf.be"></div><div class="fgroup"><label>Van</label>'+mxFromSel(o)+'</div></div>'+
   '<div class="fgroup"><label>Onderwerp</label><input id="gm_sub" value="'+esc(o.subject||'')+'"></div>'+
   '<div class="fgroup"><label>Bericht</label><textarea id="gm_body" style="min-height:220px">'+esc(o.text||'')+'</textarea></div>'+
   (o.attach?'<div class="hint">📎 Bijlage: <b>'+esc(o.attach.name)+'</b></div>':'')+
   (gCfg().clientId?'':'<div class="hint" style="color:var(--amber)">Gmail is nog niet gekoppeld (Instellingen → Koppelingen). Je kan wel "Open in Gmail" gebruiken.</div>'),
   '<button class="btn subtle" onclick="mMailOpenGmail()">Open in Gmail'+(o.attach?' (zelf PDF toevoegen)':'')+'</button>'+(gCfg().clientId?'<button class="btn" id="gm_send" onclick="mMailSend()">➤ Verstuur</button>':''),true);
}
function mMailOpenGmail(){var to=document.getElementById('gm_to').value,su=document.getElementById('gm_sub').value,b=document.getElementById('gm_body').value;window.open('https://mail.google.com/mail/?view=cm&fs=1&to='+encodeURIComponent(to)+'&su='+encodeURIComponent(su)+'&body='+encodeURIComponent(b));if(MAILCTX?.attach)toast('Voeg de PDF zelf toe in Gmail. Bevestig de verzending daarna in HQ.');else toast('Controleer de mail in Gmail. Verzending is nog niet bevestigd.');closeM()}
async function mMailSend(){var to=document.getElementById('gm_to').value.trim(),su=document.getElementById('gm_sub').value.trim(),b=document.getElementById('gm_body').value;if(!to){toast('Geen ontvanger',true);return}
  var btn=document.getElementById('gm_send');btn.disabled=true;btn.textContent='Versturen…';
  var fs=document.getElementById('gm_from'),ctx=MAILCTX,info=fs&&fs.value==='info';try{var receipt=await gmSend({to:to,subject:su,text:b,attach:ctx.attach,from:info?'info':''});toast('✅ E-mail verstuurd naar '+to+(fs&&fs.value==='info'?' (van info@)':''));mMailAfter({to:to,subject:su,text:b,via:info?'mailer':'gmail-api'},ctx);if(ctx===MAILCTX)closeM();if(ctx.after)ctx.after(info?null:receipt?.id,to);if(ctx===MAILCTX&&VIEW==='custpage')rCustPage()}
  catch(e){toast('Versturen mislukt: '+e.message,true);btn.disabled=false;btn.textContent='➤ Verstuur'}}
function mMailAfter(m,ctx){var o=ctx||MAILCTX||{};commLog({custId:o.custId||'',dealId:o.dealId||'',type:'mail',dir:'out',to:m.to,subject:m.subject,text:m.text,via:m.via,attach:o.attach?o.attach.name:''});
  if(o.dealId){var d=DATA.deals.find(function(x){return x.id===o.dealId});if(d){d.laatstContact=today();d.kanaal='E-mail';(d.log=d.log||[]).push({t:Date.now(),txt:'Mail: '+m.subject});if(d.stage==='nieuw')d.stage='gecontacteerd';saveData()}}
  logAct('✉️ Mail verstuurd: '+m.subject+' → '+m.to)}
/* sjablonen en herinneringen via de CRM-mailer */
function utMail(id){var r=utVals(id);var who=(document.getElementById('ut_who')||{}).value||'';var ctx={to:r.v.email||'',subject:r.subject,text:r.body};if(who.indexOf('c:')===0)ctx.custId=who.slice(2);if(who.indexOf('d:')===0)ctx.dealId=who.slice(2);utLog(r);closeM();setTimeout(function(){mMail(ctx)},50)}
function remindMail(id){var iv=DATA.invoices.find(function(x){return x.id===id});var c=customer(iv.customerId)||{};if(!c.email){toast('Geen e-mailadres bij deze klant',true);return}
  (iv.log=iv.log||[]).push({t:Date.now(),txt:'Herinnering via e-mail'});iv.reminded=today();saveData();logAct('Herinnering gestuurd voor '+iv.ref);closeM();setTimeout(function(){mMail({to:c.email,subject:'Herinnering factuur '+iv.ref,text:remindText(iv),custId:c.id})},50)}
function mailInv(id){var iv=DATA.invoices.find(function(x){return x.id===id});if(!iv)return;var c=customer(iv.customerId)||{};var isOff=iv.type==='offerte';var co=coCfg();
  loadJsPDF(function(){var pdf=buildInvPdf(iv,true);var naam=c.contact?c.contact.split(' ')[0]:'';
    var requestPayment=!isOff && iv.type!=='creditnota' && !['betaald','geannuleerd'].includes(iv.status) && invTot(iv)>0;
    var paymentText='.';
    if(requestPayment){
      var isAdvance=iv.type==='voorschot';
      paymentText=(iv.due?', te betalen tegen '+fmtD(iv.due):'')+'.\n\n'+
        'Betaal bij voorkeur via een instantoverschrijving'+(co.iban?' op '+co.iban:'')+' met '+iv.ref+' als mededeling. '+
        'Zo kan ons systeem je betaling snel en automatisch aan de factuur koppelen.'+
        (isAdvance?' Dan kunnen we vlot met je opdracht starten.':'');
    }
    var txt=isOff?'Beste'+(naam?' '+naam:'')+',\n\nIn bijlage vind je onze offerte '+iv.ref+' ('+eur(invTot(iv))+' incl. btw).\n\nLaat gerust weten als je vragen hebt of iets wil aanpassen. Als alles goed is, mag je gewoon antwoorden op deze mail en dan plannen we de start in.\n\nMet vriendelijke groeten,\nGiannis Baert\nMarleo – '+(co.phone||'')+'\ngiannis@marleo.tech'
      :'Beste'+(naam?' '+naam:'')+',\n\nIn bijlage vind je '+({voorschot:'de voorschotfactuur',eindfactuur:'de eindfactuur',creditnota:'de creditnota'}[iv.type]||'de factuur')+' '+iv.ref+' voor een bedrag van '+eur(invTot(iv))+' incl. btw'+paymentText+'\n\nBedankt voor het vertrouwen!\n\nMet vriendelijke groeten,\nGiannis Baert\nMarleo – '+(co.phone||'')+'\ngiannis@marleo.tech';
    closeM();setTimeout(function(){mMail({to:c.email||'',subject:(isOff?'Offerte ':'Factuur ')+iv.ref+' – Marleo',text:txt,attach:{name:pdf.name,b64:pdf.b64,type:'application/pdf'},custId:c.id,after:function(messageId,recipient){var current=DATA.invoices.find(function(v){return v.id===id&&v.ref===iv.ref&&v.customerId===iv.customerId});if(!current)return;
      (current.log=current.log||[]).push({t:Date.now(),txt:(isOff?'Offerte':'Factuur')+' gemaild naar '+recipient});
      current.sent=today();current.sentAt=new Date().toISOString();current.mailPending=false;current.mailChecked=null;
      current.gmailId=/^[a-f0-9]{12,24}$/i.test(messageId||'')?messageId:null;current.gmail_id=current.gmailId;
      saveData();if(VIEW==='invoices'&&!document.querySelector('.modal-backdrop.open'))window.marleoInvoiceBook?.();}})},50)})}
function mMailDeal(id){var d=DATA.deals.find(function(x){return x.id===id});if(!d)return;closeM();setTimeout(function(){mMail({to:d.email||'',subject:'',text:'Beste'+(d.contact?' '+d.contact.split(' ')[0]:'')+',\n\n',dealId:d.id})},50)}
function mMailCust(id){var c=customer(id);if(!c)return;mMail({to:c.email||'',subject:'',text:'Beste'+(c.contact?' '+c.contact.split(' ')[0]:'')+',\n\n',custId:c.id})}

/* ---------- Wise: betalingen afvinken ---------- */
async function wiseProfiles(){var tok=(document.getElementById('ws_token')||{}).value;if(tok!==undefined&&tok.trim()){if(!await intSave({wise_token:tok.trim()}))return}
  var el=document.getElementById('ws_prof');if(el)el.innerHTML='<option>Laden…</option>';
  var r=await sb.functions.invoke('wise',{body:{mode:'profiles'}});var d=r.data||{};
  if(!d.ok){toast('Wise: '+(d.error||(r.error&&r.error.message)||'?'),true);if(el)el.innerHTML='<option value="">—</option>';return}
  if(el)el.innerHTML='<option value="">— kies profiel —</option>'+d.profiles.map(function(p){return '<option value="'+p.id+'" '+(String(INT.row&&INT.row.wise_profile_id)===String(p.id)?'selected':'')+'>'+esc(p.name)+' ('+p.type.toLowerCase()+')'+(p.balances.length?' – '+p.balances.map(function(b){return b.currency+' '+Number(b.amount||0).toLocaleString('nl-BE',{minimumFractionDigits:2})}).join(', '):'')+'</option>'}).join('');
  toast('✅ Wise-token werkt: '+d.profiles.length+' profiel(en)')}
async function wiseSaveProfile(v){if(await intSave({wise_profile_id:v||null}))toast('Wise-profiel opgeslagen')}
async function wiseSaveKey(){var k=(document.getElementById('ws_key')||{}).value||'';if(await intSave({wise_private_key:k.trim()||null}))toast(k.trim()?'Sleutel opgeslagen':'Sleutel verwijderd')}
function wiseCfgd(){return !!(INT.row&&INT.row.wise_token&&INT.row.wise_profile_id)}
function wiseMatchOne(p,open){var amt=Math.round(p.amount*100);var txt=((p.ref||'')+' '+(p.desc||'')).toUpperCase();
  var byRef=open.filter(function(iv){return iv.ref&&txt.indexOf(String(iv.ref).toUpperCase())>=0});if(byRef.length===1)return {iv:byRef[0],how:'mededeling'};
  var byAmt=open.filter(function(iv){return Math.round(invTot(iv)*100)===amt&&(!p.date||!iv.date||p.date>=iv.date)});
  if(byAmt.length===1)return {iv:byAmt[0],how:'bedrag'};
  if(byAmt.length>1){var c=byAmt.filter(function(iv){var cu=customer(iv.customerId);return cu&&p.from&&cu.name&&p.from.toUpperCase().indexOf(cu.name.toUpperCase().split(' ')[0])>=0});if(c.length===1)return {iv:c[0],how:'bedrag + naam'}}
  return null}
async function wiseSync(silent){if(!wiseCfgd()){if(!silent)toast('Wise nog niet ingesteld (Instellingen → Koppelingen)',true);return}
  if(!silent)toast('Wise-betalingen ophalen…');
  var r=await sb.functions.invoke('wise',{body:{mode:'payments'}});var d=r.data||{};INT.wiseLast=Date.now();
  if(!d.ok){if(!silent)toast('Wise: '+(d.error||(r.error&&r.error.message)||'?'),true);return}
  var pays=d.payments||[];var open=DATA.invoices.filter(function(iv){return iv.type!=='offerte'&&iv.status!=='concept'&&invStatus(iv)!=='betaald'});
  var seen={};DATA.invoices.forEach(function(iv){if(iv.wiseId)seen[iv.wiseId]=1});
  var rows=[],auto=0;
  pays.forEach(function(p){if(p.id&&seen[p.id])return;var m=wiseMatchOne(p,open);
    if(m&&m.how==='mededeling'){m.iv.status='betaald';m.iv.paidDate=p.date||today();m.iv.wiseId=p.id;(m.iv.log=m.iv.log||[]).push({t:Date.now(),txt:'Automatisch betaald via Wise ('+eur(p.amount)+(p.from?' van '+p.from:'')+')'});open=open.filter(function(x){return x!==m.iv});auto++;logAct('🏦 '+m.iv.ref+' betaald via Wise')}
    else rows.push({p:p,m:m})});
  if(auto){saveData();toast('🏦 '+auto+' factu'+(auto>1?'ren':'ur')+' automatisch afgevinkt via Wise');if(VIEW==='invoices'||VIEW==='dashboard')go(VIEW)}
  if(silent)return;
  INT.wiseRows=rows;
  openM('🏦 Wise – inkomende betalingen (90 dagen)',
    (d.scaNeeded?'<div class="hint" style="color:var(--amber);margin-bottom:8px">Wise vroeg extra beveiliging (SCA) voor het rekeninguittreksel; ik gebruikte de activiteitenlijst (zonder mededeling). Voeg een private key toe bij Instellingen → Koppelingen voor volledige gegevens.</div>':'')+
    (rows.length?'<div style="overflow-x:auto"><table><thead><tr><th>Datum</th><th>Van</th><th>Mededeling</th><th class="num">Bedrag</th><th>Koppelen aan</th><th></th></tr></thead><tbody>'+rows.map(function(x,i){var p=x.p;
      return '<tr style="cursor:default"><td>'+fmtD(p.date)+'</td><td>'+esc(p.from||'')+'</td><td style="max-width:220px;font-size:.8rem">'+esc(p.ref||p.desc||'')+'</td><td class="num"><b>'+eur(p.amount)+'</b></td>'+
      '<td><select id="ws_m'+i+'"><option value="">—</option>'+open.map(function(iv){return '<option value="'+iv.id+'" '+(x.m&&x.m.iv.id===iv.id?'selected':'')+'>'+esc(iv.ref)+' · '+esc(custName(iv.customerId))+' · '+eur(invTot(iv))+'</option>'}).join('')+'</select>'+(x.m?'<div class="hint" style="margin:2px 0 0">voorstel op '+x.m.how+'</div>':'')+'</td>'+
      '<td><button class="btn sm" onclick="wiseApply('+i+')">✓ Betaald</button></td></tr>'}).join('')+'</tbody></table></div>':'<div class="hint">Geen nieuwe inkomende betalingen gevonden'+(pays.length?' (alles al gekoppeld)':'')+'.</div>'),
    '<button class="btn subtle" onclick="closeM()">Sluiten</button>',true)}
function wiseApply(i){var x=INT.wiseRows[i];var sel=document.getElementById('ws_m'+i);var iv=DATA.invoices.find(function(v){return v.id===sel.value});if(!iv){toast('Kies een factuur',true);return}
  iv.status='betaald';iv.paidDate=x.p.date||today();iv.wiseId=x.p.id;(iv.log=iv.log||[]).push({t:Date.now(),txt:'Betaald via Wise ('+eur(x.p.amount)+(x.p.from?' van '+x.p.from:'')+')'});saveData();logAct('🏦 '+iv.ref+' betaald via Wise');toast(iv.ref+' afgevinkt');
  sel.closest('tr').style.opacity='.35';sel.closest('tr').querySelector('button').disabled=true;if(VIEW==='invoices')setTimeout(function(){rInvoices()},10)}
var _rInvoices0=rInvoices;rInvoices=function(){_rInvoices0();var tb=main().querySelector('.topbar > div:last-child');if(tb)tb.insertAdjacentHTML('afterbegin','<button class="btn subtle" onclick="wiseSync()" title="Inkomende betalingen ophalen en facturen afvinken">🏦 Wise</button>');
  if(wiseCfgd()&&Date.now()-INT.wiseLast>60*60000)wiseSync(true)};

/* ---------- WhatsApp Cloud API ---------- */
function waCfgd(){return !!(INT.row&&INT.row.wa_token&&INT.row.wa_phone_id)}
async function waSave(){var p={wa_token:(document.getElementById('wa_token').value||'').trim()||null,wa_phone_id:(document.getElementById('wa_phone').value||'').trim()||null,wa_verify_token:(document.getElementById('wa_verify').value||'').trim()||null};
  if(await intSave(p)){toast('WhatsApp-instellingen opgeslagen');waTest()}}
async function waTest(){var el=document.getElementById('wa_status');if(el)el.textContent='Testen…';var r=await sb.functions.invoke('whatsapp',{body:{test:true}});var d=r.data||{};
  if(el)el.innerHTML=d.ok?'<span style="color:var(--green)">● Verbonden: '+esc(d.verified_name||'')+' '+esc(d.display_phone_number||'')+'</span>':'<span style="color:var(--red)">● '+esc(d.error||(r.error&&r.error.message)||'mislukt')+'</span>'}
async function waTemplates(){if(INT.waTemplates)return INT.waTemplates;var r=await sb.functions.invoke('whatsapp',{body:{templates:true}});var d=r.data||{};INT.waTemplates=(d.templates||[]).filter(function(t){return t.status==='APPROVED'});return INT.waTemplates}
async function waHistory(waId){if(!sb||!CLOUD.uid)return[];var r=await sb.from('wa_messages').select('*').eq('user_id',CLOUD.uid).eq('wa_id',waId).order('ts',{ascending:true}).limit(200);return r.data||[]}
function waBubbles(list){if(!list.length)return '<div class="hint" style="padding:20px;text-align:center">Nog geen berichten. Eerste contact? Stuur een goedgekeurd sjabloon.</div>';
  return list.map(function(m){var out=m.direction==='out';return '<div style="display:flex;justify-content:'+(out?'flex-end':'flex-start')+';margin:4px 0"><div style="max-width:78%;padding:8px 12px;border-radius:14px;'+(out?'background:linear-gradient(135deg,#7C3AED,#60A5FA);color:#fff;border-bottom-right-radius:4px':'background:rgba(255,255,255,.08);border-bottom-left-radius:4px')+'"><div style="white-space:pre-wrap;font-size:.9rem">'+esc(m.body)+'</div><div style="font-size:.68rem;opacity:.65;margin-top:3px;text-align:right">'+new Date(m.ts).toLocaleString('nl-BE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+(out?' · '+({sent:'✓',delivered:'✓✓',read:'✓✓ gelezen',failed:'⚠ mislukt'}[m.status]||''):'')+'</div></div></div>'}).join('')}
async function waRender(waId,boxId){var box=document.getElementById(boxId);if(!box)return;var list=await waHistory(waId);box.innerHTML=waBubbles(list);box.scrollTop=box.scrollHeight;
  if(list.length){var ids=list.filter(function(m){return m.direction==='in'&&m.status!=='read_crm'}).map(function(m){return m.id});if(ids.length)sb.from('wa_messages').update({status:'read_crm'}).in('id',ids).then(function(){})}}
function waChatHtml(waId,boxId){return '<div id="'+boxId+'" style="max-height:340px;overflow:auto;padding:8px;background:rgba(0,0,0,.25);border-radius:12px;margin-top:8px"><span class="hint">Laden…</span></div>'+
  '<div style="display:flex;gap:6px;margin-top:8px"><textarea id="'+boxId+'_in" placeholder="Typ een bericht… (Enter = verstuur)" style="min-height:44px;flex:1" onkeydown="if(event.key===\'Enter\'&&!event.shiftKey){event.preventDefault();waSend(\''+waId+'\',\''+boxId+'\')}"></textarea><button class="btn" onclick="waSend(\''+waId+'\',\''+boxId+'\')">➤</button></div>'+
  '<div style="display:flex;gap:6px;align-items:center;margin-top:6px;flex-wrap:wrap"><span class="hint" style="margin:0">Eerste contact / na 24u:</span><select id="'+boxId+'_tpl" style="max-width:220px"><option value="">sjabloon laden…</option></select><button class="btn sm subtle" onclick="waSendTpl(\''+waId+'\',\''+boxId+'\')">Sjabloon sturen</button></div>'}
async function waMount(waId,boxId){waRender(waId,boxId);var sel=document.getElementById(boxId+'_tpl');try{var t=await waTemplates();if(sel)sel.innerHTML='<option value="">— kies sjabloon —</option>'+t.map(function(x){return '<option value="'+esc(x.name)+'|'+esc(x.language)+'">'+esc(x.name)+' ('+esc(x.language)+')</option>'}).join('')}catch(e){if(sel)sel.innerHTML='<option value="">geen sjablonen</option>'}
  clearInterval(INT.waPoll);INT.waPoll=setInterval(function(){if(document.getElementById(boxId))waRender(waId,boxId);else clearInterval(INT.waPoll)},8000)}
async function waSend(waId,boxId){var ta=document.getElementById(boxId+'_in');var txt=(ta.value||'').trim();if(!txt)return;ta.disabled=true;
  var r=await sb.functions.invoke('whatsapp',{body:{to:waId,text:txt}});var d=r.data||{};ta.disabled=false;
  if(!d.ok){toast('WhatsApp: '+(d.error||(r.error&&r.error.message)||'?')+(d.hint?' – '+d.hint:''),true);return}
  ta.value='';waRender(waId,boxId);var c=DATA.customers.find(function(x){return telDigits(x.phone)===waId});commLog({custId:c?c.id:'',type:'wa',dir:'out',to:waId,text:txt})}
async function waSendTpl(waId,boxId){var v=(document.getElementById(boxId+'_tpl')||{}).value||'';if(!v){toast('Kies een sjabloon',true);return}var p=v.split('|');
  var r=await sb.functions.invoke('whatsapp',{body:{to:waId,template:p[0],lang:p[1]||'nl'}});var d=r.data||{};if(!d.ok){toast('WhatsApp: '+(d.error||'?'),true);return}toast('Sjabloon verstuurd');waRender(waId,boxId)}
function rCustComms(c){var mails=DATA.comms.filter(function(m){return m.custId===c.id});var waId=c.phone?telDigits(c.phone):'';
  var h='<div class="panelbox"><h3>Communicatie <span style="display:flex;gap:6px">'+(c.email?'<button class="btn sm" onclick="mMailCust(\''+c.id+'\')">✉️ Mail</button>':'')+'</span></h3>';
  h+=mails.length?'<div style="margin-top:6px">'+mails.slice(0,8).map(function(m){return '<div class="notecard" style="margin-bottom:6px"><div class="meta">'+new Date(m.t).toLocaleString('nl-BE')+' · '+(m.type==='wa'?'WhatsApp':'E-mail'+(m.via==='gmail-api'?' (verstuurd via CRM)':''))+(m.attach?' · 📎 '+esc(m.attach):'')+'</div><p><b>'+esc(m.subject||'')+'</b>'+(m.subject?'<br>':'')+esc(String(m.text||'').slice(0,160))+(String(m.text||'').length>160?'…':'')+'</p></div>'}).join('')+'</div>':'<div class="hint" style="margin-top:6px">Nog geen mails gelogd. Mails die je via de CRM verstuurt komen hier.</div>';
  if(waCfgd()&&waId){h+='<h3 style="margin-top:16px">💬 WhatsApp <span class="hint" style="margin:0">+'+waId+'</span></h3>'+waChatHtml(waId,'wa_c');setTimeout(function(){waMount(waId,'wa_c')},30)}
  else if(waId)h+='<div class="hint" style="margin-top:12px">WhatsApp Cloud API nog niet gekoppeld (Instellingen → Koppelingen) – tot dan opent WhatsApp via de knop hierboven.</div>';
  return h+'</div>'}
function waName(waId){var c=DATA.customers.find(function(x){return telDigits(x.phone)===waId});if(c)return {name:c.name,cid:c.id};var d=DATA.deals.find(function(x){return x.tel&&telDigits(x.tel)===waId});if(d)return {name:d.naam+' (lead)',did:d.id};return null}
async function rWhatsapp(){main().innerHTML='<div class="topbar"><div><h2>WhatsApp</h2><div class="sub">Gesprekken via de Cloud API – inkomend en uitgaand</div></div><div style="display:flex;gap:8px"><button class="btn subtle" onclick="rWhatsapp()">↻</button><button class="btn" onclick="waNewChat()">+ Nieuw gesprek</button></div></div><div id="wa_list" class="panelbox"><span class="hint">Laden…</span></div>';
  if(!waCfgd()){document.getElementById('wa_list').innerHTML='<div class="empty"><span class="big">💬</span>WhatsApp Cloud API nog niet ingesteld.<br><button class="btn" style="margin-top:12px" onclick="go(\'settings\')">Naar Instellingen → Koppelingen</button></div>';return}
  var r=await sb.from('wa_messages').select('wa_id,name,direction,body,status,ts').eq('user_id',CLOUD.uid).order('ts',{ascending:false}).limit(400);var conv={},order=[];
  (r.data||[]).forEach(function(m){if(!conv[m.wa_id]){conv[m.wa_id]={last:m,unread:0,name:m.name};order.push(m.wa_id)}if(m.direction==='in'&&m.status!=='read_crm')conv[m.wa_id].unread++;if(!conv[m.wa_id].name&&m.name)conv[m.wa_id].name=m.name});
  var el=document.getElementById('wa_list');if(!el)return;
  el.innerHTML=order.length?'<div style="overflow-x:auto"><table><tbody>'+order.map(function(id){var c=conv[id],who=waName(id);return '<tr onclick="waOpen(\''+id+'\')"><td style="width:40px"><div class="custav" style="width:36px;height:36px;font-size:.9rem">'+esc(((who&&who.name)||c.name||'?').charAt(0).toUpperCase())+'</div></td><td><b>'+esc((who&&who.name)||c.name||'+'+id)+'</b>'+(c.unread?' <span class="pill hoog">'+c.unread+' nieuw</span>':'')+'<br><span class="hint" style="margin:0">'+(c.last.direction==='out'?'Jij: ':'')+esc(String(c.last.body||'').slice(0,80))+'</span></td><td style="white-space:nowrap;color:var(--muted);font-size:.8rem">'+new Date(c.last.ts).toLocaleString('nl-BE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+'</td></tr>'}).join('')+'</tbody></table></div>':'<div class="empty"><span class="big">💬</span>Nog geen gesprekken. Start er een met "+ Nieuw gesprek".</div>'}
function waOpen(waId){var who=waName(waId);openM('💬 '+((who&&who.name)||'+'+waId),(who&&who.cid?'<button class="btn sm subtle" onclick="closeM();CUSTVIEW=\''+who.cid+'\';go(\'custpage\')">→ Klantfiche</button>':who&&who.did?'<button class="btn sm subtle" onclick="closeM();vDeal(\''+who.did+'\')">→ Lead</button>':'<button class="btn sm subtle" onclick="waToCustomer(\''+waId+'\')">+ Als klant opslaan</button>')+waChatHtml(waId,'wa_m'),'<button class="btn subtle" onclick="closeM();if(VIEW===\'whatsapp\')rWhatsapp()">Sluiten</button>',true);waMount(waId,'wa_m')}
function waToCustomer(waId){closeM();mCustomer();setTimeout(function(){document.getElementById('c_tel').value='+'+waId},60)}
function waNewChat(){openM('Nieuw WhatsApp-gesprek','<div class="fgroup"><label>Klant</label>'+custPicker('wa_new')+'</div><div class="fgroup"><label>Of nummer</label><input id="wa_num" placeholder="+32 4xx xx xx xx"></div>','<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn" onclick="waNewGo()">Open gesprek</button>')}
function waNewGo(){var num=(document.getElementById('wa_num').value||'').trim();var pick=(document.getElementById('wa_new')||{}).value||'';if(!num&&pick){var c=customer(pick);if(c)num=c.phone}
  if(!num){toast('Geen nummer bekend',true);return}closeM();setTimeout(function(){waOpen(telDigits(num))},50)}

/* ---------- Website-monitor ---------- */
function monSites(){return DATA.monitor}
async function rMonitor(){var sites=monSites();
  main().innerHTML='<div class="topbar"><div><h2>Websites</h2><div class="sub">Uptime-monitor: elk uur gecheckt, melding op je gsm bij storing of vervallend domein</div></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn subtle" onclick="monSuggest()">+ Klantensites toevoegen</button><button class="btn subtle" onclick="monCheckNow()">▶ Nu controleren</button><button class="btn" onclick="mMonSite()">+ Website</button></div></div>'+
  '<div id="mon_box" class="panelbox">'+(sites.length?'<div style="overflow-x:auto"><table><thead><tr><th></th><th>Website</th><th>Klant</th><th>Status</th><th>Reactie</th><th>Uptime 24u</th><th>Domein vervalt</th><th>Laatste check</th><th></th></tr></thead><tbody>'+sites.map(function(s){return '<tr id="mon_'+s.id+'"><td><span class="mondot" style="display:inline-block;width:12px;height:12px;border-radius:50%;background:#64748b"></span></td><td><a href="'+esc(s.url)+'" target="_blank" style="color:#60A5FA"><b>'+esc(s.url.replace(/^https?:\/\/(www\.)?/,''))+'</b></a>'+(s.active===false?' <span class="pill inactief">gepauzeerd</span>':'')+'</td><td>'+esc(s.name||(s.cust?custName(s.cust):''))+'</td><td class="m_st">–</td><td class="m_ms">–</td><td class="m_up">–</td><td class="m_exp">–</td><td class="m_at">–</td><td><div class="rowactions"><button class="iconbtn" title="'+(s.active===false?'Hervatten':'Pauzeren')+'" onclick="monToggle(\''+s.id+'\')">'+(s.active===false?'▶':'⏸')+'</button><button class="iconbtn del" onclick="monDel(\''+s.id+'\')">🗑</button></div></td></tr>'}).join('')+'</tbody></table></div>':'<div class="empty"><span class="big">🛰️</span>Nog geen websites. Voeg de sites van je klanten toe, dan bewaak ik ze elk uur.<br><button class="btn" style="margin-top:12px" onclick="monSuggest()">+ Klantensites toevoegen</button></div>')+'</div>';
  if(sites.length)monFill()}
async function monFill(){if(!sb||!CLOUD.uid)return;var since=new Date(Date.now()-864e5).toISOString();var r=await sb.from('monitor_checks').select('url,ok,status,ms,error,domain_expires,checked_at').eq('user_id',CLOUD.uid).gte('checked_at',since).order('checked_at',{ascending:false}).limit(2000);var rows=r.data||[];
  var last={};if(!rows.length){var r2=await sb.from('monitor_checks').select('url,ok,status,ms,error,domain_expires,checked_at').eq('user_id',CLOUD.uid).order('checked_at',{ascending:false}).limit(200);rows=r2.data||[]}
  monSites().forEach(function(s){var u=monNorm(s.url);var mine=rows.filter(function(x){return x.url===u});var tr=document.getElementById('mon_'+s.id);if(!tr)return;
    if(!mine.length){tr.querySelector('.m_st').innerHTML='<span class="hint" style="margin:0">nog niet gecheckt</span>';return}
    var l=mine[0];var up=Math.round(100*mine.filter(function(x){return x.ok}).length/mine.length);
    tr.querySelector('.mondot').style.background=l.ok?'#22c55e':'#ef4444';tr.querySelector('.mondot').style.boxShadow='0 0 10px '+(l.ok?'#22c55e':'#ef4444');
    tr.querySelector('.m_st').innerHTML=l.ok?'<span class="pill betaald">online</span>':'<span class="pill vervallen">'+esc(l.error||'offline')+'</span>';
    tr.querySelector('.m_ms').textContent=l.ms+' ms';tr.querySelector('.m_up').innerHTML='<b style="color:'+(up>=99?'#4ADE80':up>=90?'#FBBF24':'#F87171')+'">'+up+'%</b> <span class="hint" style="margin:0">('+mine.length+' checks)</span>';
    var exp=l.domain_expires;if(exp){var days=Math.round((Date.parse(exp)-Date.now())/864e5);tr.querySelector('.m_exp').innerHTML=fmtD(exp)+' <span class="hint" style="margin:0;color:'+(days<30?'#F87171':'inherit')+'">('+days+' d)</span>'}
    tr.querySelector('.m_at').textContent=new Date(l.checked_at).toLocaleString('nl-BE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})})}
function monNorm(u){u=String(u||'').trim();if(!u)return '';if(!/^https?:\/\//i.test(u))u='https://'+u;return u.replace(/\/+$/,'')}
function mMonSite(){openM('Website bewaken','<div class="fgroup"><label>URL</label><input id="mo_url" placeholder="https://www.klant.be"></div><div class="fgroup"><label>Klant</label>'+custPicker('mo_cust')+'</div>','<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn" onclick="monAdd()">Toevoegen</button>');setTimeout(function(){document.getElementById('mo_url').focus()},30)}
function monAdd(){var u=monNorm(document.getElementById('mo_url').value);if(!u){toast('Geef een URL op',true);return}var cid=(document.getElementById('mo_cust')||{}).value||'';
  if(monSites().some(function(s){return monNorm(s.url)===u})){toast('Staat er al in',true);return}
  DATA.monitor.push({id:nid('mon'),url:u,cust:cid,name:cid?custName(cid):'',active:true,added:today()});saveData();closeM();rMonitor();toast('Toegevoegd – eerste check volgt bij "Nu controleren" of binnen het uur')}
function monSuggest(){var urls=[];DATA.customers.forEach(function(c){var i=c.info||{};[i.url,i.domein].forEach(function(u){if(u&&/\./.test(u))urls.push({u:monNorm(u),c:c})});(c.accounts||[]).forEach(function(a){if(a.url&&/^(website|site|hosting|wordpress|webshop)/i.test(a.platform||''))urls.push({u:monNorm(a.url),c:c})})});
  var have={};DATA.monitor.forEach(function(s){have[monNorm(s.url)]=1});var seen={};urls=urls.filter(function(x){if(!x.u||have[x.u]||seen[x.u])return false;seen[x.u]=1;return true});
  if(!urls.length){toast('Geen nieuwe sites gevonden bij je klanten (vul "Website/URL" in bij de klantgegevens)',true);return}
  openM('Klantensites toevoegen','<div class="hint" style="margin-bottom:8px">Gevonden bij je klanten (Gegevens → URL/domein en accounts):</div>'+urls.map(function(x,i){return '<label style="display:flex;gap:8px;align-items:center;padding:6px 0;cursor:pointer"><input type="checkbox" class="mo_s" data-i="'+i+'" checked style="width:18px;height:18px"><span><b>'+esc(x.u.replace(/^https?:\/\//,''))+'</b> <span class="hint" style="margin:0">'+esc(x.c.name)+'</span></span></label>'}).join(''),'<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn" onclick="monSuggestAdd()">Toevoegen</button>');INT.monSug=urls}
function monSuggestAdd(){var n=0;document.querySelectorAll('.mo_s:checked').forEach(function(cb){var x=INT.monSug[parseInt(cb.dataset.i)];DATA.monitor.push({id:nid('mon'),url:x.u,cust:x.c.id,name:x.c.name,active:true,added:today()});n++});saveData();closeM();rMonitor();toast(n+' websites toegevoegd');if(n)monCheckNow()}
function monToggle(id){var s=DATA.monitor.find(function(x){return x.id===id});if(s){s.active=s.active===false;saveData();rMonitor()}}
function monDel(id){var s=DATA.monitor.find(function(x){return x.id===id});if(!s||!confirm(s.url+' niet meer bewaken?'))return;DATA.monitor=DATA.monitor.filter(function(x){return x.id!==id});saveData();rMonitor()}
async function monCheckNow(){if(!sb||!CLOUD.uid){toast('Niet ingelogd in de cloud',true);return}toast('Websites controleren…');
  try{await cloudPushChanged()}catch(e){}
  var r=await sb.functions.invoke('monitor',{body:{check:true}});var d=r.data||{};if(!d.ok){toast('Monitor: '+(d.error||(r.error&&r.error.message)||'?'),true);return}
  var down=(d.results||[]).filter(function(x){return !x.ok});toast(down.length?'⚠️ '+down.length+' site(s) offline: '+down.map(function(x){return x.url.replace(/^https?:\/\/(www\.)?/,'')}).join(', '):'✅ Alle '+d.checked+' sites online',!!down.length);if(VIEW==='monitor')monFill()}

/* ---------- Instellingen-paneel ---------- */
function intPanel(){var g=gCfg();var row=INT.row||{};var ep='https://ufzwdhbrmycjtlewstaw.supabase.co/functions/v1/whatsapp';
  return '<div class="panelbox" style="margin-bottom:18px"><h3>🔌 Koppelingen</h3>'+
  '<details open style="margin-top:8px"><summary style="cursor:pointer;font-weight:600">📅 Google Agenda &amp; Gmail</summary><div class="hint" style="margin:8px 0">Eénmalig: console.cloud.google.com → project "Marleo leadfinder" → APIs &amp; Services → <b>Library</b>: zet <b>Google Calendar API</b> en <b>Gmail API</b> aan → <b>Credentials</b> → Create credentials → <b>OAuth client ID</b> (Web application), Authorized JavaScript origin <code>https://marleo.tech</code>. Bij "OAuth consent screen" jezelf als testgebruiker toevoegen. Plak het client-id hier.</div>'+
  '<div class="frow"><div class="fgroup"><label>OAuth client-id</label><input id="g_client" value="'+esc(g.clientId||'')+'" placeholder="1234567890-abc.apps.googleusercontent.com" onchange="gCfg().clientId=this.value.trim();saveData();gStatus()"></div><div class="fgroup"><label>Afzender (send-as in Gmail)</label><input value="'+esc(g.from||'')+'" onchange="gCfg().from=this.value.trim();saveData()"></div></div>'+
  '<div class="frow"><div class="fgroup"><label>Afzendernaam</label><input value="'+esc(g.fromName||'')+'" onchange="gCfg().fromName=this.value;saveData()"></div><div class="fgroup"><label>Agenda synchroniseren</label><select onchange="gCfg().sync=this.value===\'1\';saveData()"><option value="1" '+(g.sync!==false?'selected':'')+'>Ja – afspraken in beide richtingen</option><option value="0" '+(g.sync===false?'selected':'')+'>Nee, alleen Gmail</option></select></div></div>'+
  '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="btn sm" onclick="gConnect()">Verbinden met Google</button><button class="btn sm subtle" onclick="gDisconnect()">Loskoppelen</button><span id="g_status" class="hint" style="margin:0"></span></div></details>'+
  '<details style="margin-top:14px"><summary style="cursor:pointer;font-weight:600">🏦 Wise – betalingen automatisch afvinken</summary><div class="hint" style="margin:8px 0">wise.com → Instellingen → <b>API-tokens</b> → nieuw token (alleen-lezen volstaat). De token wordt server-side bewaard. Facturen waarvan het nummer in de mededeling staat worden automatisch op betaald gezet; de rest krijg je als voorstel via de knop 🏦 Wise bij Facturen.</div>'+
  '<div class="frow"><div class="fgroup"><label>API-token</label><input id="ws_token" type="password" value="'+esc(row.wise_token||'')+'" placeholder="xxxxxxxx-xxxx-…"></div><div class="fgroup"><label>Profiel</label><select id="ws_prof" onchange="wiseSaveProfile(this.value)"><option value="">'+(row.wise_profile_id?'profiel #'+esc(row.wise_profile_id)+' (klik "Profielen laden" voor naam)':'— eerst token opslaan —')+'</option></select></div></div>'+
  '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" onclick="wiseProfiles()">Token opslaan &amp; profielen laden</button><button class="btn sm subtle" onclick="wiseSync()">Betalingen ophalen</button></div>'+
  '<details style="margin-top:10px"><summary style="cursor:pointer;color:var(--muted);font-size:.85rem">Extra beveiliging (SCA) – alleen als Wise dat vraagt</summary><div class="hint" style="margin:6px 0">Maak een sleutelpaar: <code>openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out wise.pem</code> en <code>openssl rsa -pubout -in wise.pem -out wise-pub.pem</code>. Upload <b>wise-pub.pem</b> bij Wise (API-tokens → Manage public keys) en plak de inhoud van <b>wise.pem</b> hier.</div><textarea id="ws_key" style="min-height:80px;font-family:monospace;font-size:.72rem" placeholder="-----BEGIN PRIVATE KEY-----">'+esc(row.wise_private_key||'')+'</textarea><button class="btn sm subtle" style="margin-top:6px" onclick="wiseSaveKey()">Sleutel opslaan</button></details></details>'+
  '<details style="margin-top:14px"><summary style="cursor:pointer;font-weight:600">💬 WhatsApp Cloud API</summary><div class="hint" style="margin:8px 0">developers.facebook.com → app aanmaken (type Business) → product <b>WhatsApp</b> toevoegen. Bij <b>API Setup</b> vind je het <b>Phone number ID</b>; maak een <b>permanent token</b> via Business Settings → System users (rechten whatsapp_business_messaging + management). Bij <b>Configuration → Webhook</b>: plak de URL en het verify-token hieronder en abonneer op <b>messages</b>. Gratis tot 1.000 gesprekken/maand; eerste bericht naar een klant moet een goedgekeurd sjabloon zijn.</div>'+
  '<div class="frow"><div class="fgroup"><label>Permanent access token</label><input id="wa_token" type="password" value="'+esc(row.wa_token||'')+'" placeholder="EAAG…"></div><div class="fgroup"><label>Phone number ID</label><input id="wa_phone" value="'+esc(row.wa_phone_id||'')+'" placeholder="1234567890"></div></div>'+
  '<div class="frow"><div class="fgroup"><label>Webhook-URL (kopieer naar Meta)</label><input readonly value="'+ep+'" onclick="this.select();navigator.clipboard&&navigator.clipboard.writeText(this.value);toast(\'Gekopieerd\')"></div><div class="fgroup"><label>Verify-token (kopieer naar Meta)</label><input id="wa_verify" value="'+esc(row.wa_verify_token||('marleo-'+rnd(8)))+'" onclick="this.select()"></div></div>'+
  '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="btn sm" onclick="waSave()">Opslaan &amp; testen</button><span id="wa_status" class="hint" style="margin:0">'+(waCfgd()?'ingesteld':'')+'</span></div></details>'+
  '<details style="margin-top:14px"><summary style="cursor:pointer;font-weight:600">🛰️ Website-monitor</summary><div class="hint" style="margin:8px 0">Werkt meteen, niets in te stellen. Beheer de sites via het menu <b>Websites</b>. Elk uur een check; om 6u ook domein-vervaldatum (KBO/RDAP). Meldingen via je gsm-notificaties.</div><button class="btn sm subtle" onclick="go(\'monitor\')">Naar Websites →</button></details>'+
  '<details style="margin-top:14px"><summary style="cursor:pointer;font-weight:600">🔗 LinkedIn</summary><div class="hint" style="margin:8px 0">LinkedIn heeft geen open API voor zoeken; bij elke klant en lead staat een knop die de contactpersoon of het bedrijf meteen opzoekt op LinkedIn. Bij grotere bedrijven (IT/cybersecurity) handig om de beslisser te vinden.</div></details>'+
  '</div>'}
var _rSettings0=rSettings;rSettings=function(){_rSettings0();var el=main();var tmp=document.createElement('div');tmp.innerHTML=intPanel();el.insertBefore(tmp.firstChild,el.firstChild);gStatus();
  if(!INT.loaded)intLoad().then(function(){var t=document.getElementById('ws_token');if(t&&!t.value)t.value=(INT.row||{}).wise_token||'';var w=document.getElementById('wa_token');if(w&&!w.value)w.value=(INT.row||{}).wa_token||'';var p=document.getElementById('wa_phone');if(p&&!p.value)p.value=(INT.row||{}).wa_phone_id||'';var v=document.getElementById('wa_verify');if(v&&(INT.row||{}).wa_verify_token)v.value=(INT.row||{}).wa_verify_token;var s=document.getElementById('wa_status');if(s&&waCfgd())s.textContent='ingesteld'})};

/* injecties in bestaande schermen: communicatie-blok, LinkedIn-knoppen, mail-via-CRM */
var _rCustPage0=rCustPage;rCustPage=function(){_rCustPage0();var c=customer(CUSTVIEW);if(!c)return;
  var tb=main().querySelector('.topbar > div:last-child');
  if(tb){var lg=liUrl(c.contact,c.name);tb.insertAdjacentHTML('afterbegin','<a class="btn subtle" href="'+lg+'" target="_blank" title="Zoek op LinkedIn">in LinkedIn</a>');
    if(c.email)tb.querySelectorAll('button').forEach(function(b){if(/Sjabloon sturen/.test(b.textContent)){b.setAttribute('onclick','mMailCust(\''+c.id+'\')');b.innerHTML='✉ Mail sturen'}})}
  var tmp=document.createElement('div');tmp.innerHTML=rCustComms(c);
  var notesPanel=Array.prototype.slice.call(main().querySelectorAll('.panelbox')).filter(function(p){return /Notities/.test((p.querySelector('h3')||{}).textContent||'')})[0];
  if(notesPanel)notesPanel.parentNode.insertBefore(tmp.firstChild,notesPanel);else main().appendChild(tmp.firstChild)};
var _vInvoice0=vInvoice;vInvoice=function(id){_vInvoice0(id);var iv=DATA.invoices.find(function(x){return x.id===id});if(!iv)return;var c=customer(iv.customerId)||{};var f=document.getElementById('mFoot');
  if(f&&(gCfg().clientId||c.email)&&!['concept','gepland','geannuleerd'].includes(hqLedger.paymentState(iv)))f.insertAdjacentHTML('afterbegin','<button class="btn" onclick="mailInv(\''+id+'\')">✉️ '+(iv.type==='offerte'?'Offerte':'Factuur')+' mailen</button>')};
var _vDeal0=vDeal;vDeal=function(id){_vDeal0(id);var d=DATA.deals.find(function(x){return x.id===id});if(!d)return;var f=document.getElementById('mFoot');
  if(f){f.insertAdjacentHTML('beforeend','<a class="btn sm subtle" href="'+liUrl(d.contact,d.naam)+'" target="_blank">in LinkedIn</a>');if(gCfg().clientId&&d.email)f.insertAdjacentHTML('beforeend','<button class="btn sm subtle" onclick="mMailDeal(\''+id+'\')">✉ Mail via CRM</button>');
    if(waCfgd()&&d.tel)f.insertAdjacentHTML('beforeend','<button class="btn sm subtle" onclick="closeM();waOpen(\''+telDigits(d.tel)+'\')">💬 WhatsApp-chat</button>')}};

/* menu + routes + hash-links vanuit meldingen */
(function(){var i=MENU_ADMIN.findIndex(function(m){return m[0]==='outreach'});MENU_ADMIN.splice(i+1,0,['whatsapp','WhatsApp',IC.chat]);var j=MENU_ADMIN.findIndex(function(m){return m[0]==='documents'});MENU_ADMIN.splice(j+1,0,['monitor','Websites',IC.rep])})();
var _go0=go;go=function(v){if(v==='whatsapp'){VIEW=v;document.querySelectorAll('#navmenu button').forEach(function(b){b.classList.toggle('active',b.dataset.v===v)});rWhatsapp();window.scrollTo(0,0);return}if(v==='monitor'){VIEW=v;document.querySelectorAll('#navmenu button').forEach(function(b){b.classList.toggle('active',b.dataset.v===v)});rMonitor();window.scrollTo(0,0);return}_go0(v)};
var _enterApp0=enterApp;enterApp=function(){_enterApp0();intLoad().then(function(){var h=location.hash||'';var m=/#wa=(\d+)/.exec(h);if(m){go('whatsapp');setTimeout(function(){waOpen(m[1])},300)}else if(h==='#monitor')go('monitor');if(h)history.replaceState(null,'',location.pathname)})};



/* ===================================================================
   GROEI: 1) Website-scan rapport  2) Demo-generator  3) Opvolgreeksen
   =================================================================== */

/* ---------- gedeeld ---------- */
function gxNormUrl(u){u=String(u||'').trim();if(!u)return '';if(!/^https?:\/\//i.test(u))u='https://'+u;return u.replace(/\/+$/,'')}
function gxDomain(u){try{return new URL(gxNormUrl(u)).hostname.replace(/^www\./,'')}catch(e){return String(u||'').replace(/^https?:\/\/(www\.)?/,'').replace(/\/.*$/,'')}}
function gxAccent(seed){var cols=['#7C3AED','#60A5FA','#0EA5E9','#059669','#F87171','#EA580C','#D97706','#DB2777','#4F46E5','#0F766E'];var n=0;String(seed||'M').split('').forEach(function(c){n+=c.charCodeAt(0)});return cols[n%cols.length]}

/* ===================================================================
   1) WEBSITE-SCAN RAPPORT  (verkoopslokaas met je logo)
   =================================================================== */
var SCAN=null;
function mScan(url,naam,dealId){
  openM('🔍 Gratis website-scan',
    '<div class="hint" style="margin-bottom:8px">Scan de site van een prospect en genereer een rapport met je logo dat je meteen kan doorsturen. Perfecte opener: je toont wat er beter kan vóór je iets vraagt.</div>'+
    '<div class="frow"><div class="fgroup"><label>Website</label><input id="sc_url" value="'+esc(url||'')+'" placeholder="www.bedrijf.be" onkeydown="if(event.key===\'Enter\'){event.preventDefault();scanRun()}"></div>'+
    '<div class="fgroup"><label>Bedrijfsnaam (optioneel)</label><input id="sc_naam" value="'+esc(naam||'')+'" placeholder="Bedrijf bvba"></div></div>'+
    '<input type="hidden" id="sc_deal" value="'+esc(dealId||'')+'">'+
    '<div id="sc_out"></div>',
    '<button class="btn subtle" onclick="closeM()">Sluiten</button><button class="btn" id="sc_btn" onclick="scanRun()">▶ Scan uitvoeren</button>',true);
  setTimeout(function(){var f=document.getElementById('sc_url');if(f&&!url)f.focus();else if(url)scanRun()},50);
}
async function scanRun(){
  var url=gxNormUrl(document.getElementById('sc_url').value);if(!url){toast('Geef een website op',true);return}
  var naam=document.getElementById('sc_naam').value.trim()||gxDomain(url);
  var btn=document.getElementById('sc_btn');btn.disabled=true;btn.textContent='Scannen…';
  document.getElementById('sc_out').innerHTML='<div class="empty" style="padding:24px"><span class="big">⏳</span>Website en e-mailbeveiliging controleren… (10-20 sec)</div>';
  try{
    var r=await sb.functions.invoke('leadfinder',{body:{scan:true,url:url}});var d=r.data||{};
    if(!d.ok)throw new Error(d.error||(r.error&&r.error.message)||'scan mislukt');
    SCAN={url:url,naam:naam,data:d,items:scanItems(d)};
    var score=Math.max(d.web.score,d.it.score);
    var cls=score>=60?'vervallen':score>=30?'concept':'betaald';
    document.getElementById('sc_out').innerHTML=
      '<div class="panelbox" style="margin-top:6px"><div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">'+
      '<div><b style="font-size:1.05rem">'+esc(naam)+'</b><div class="hint" style="margin:0">'+esc(gxDomain(url))+'</div></div>'+
      '<div style="text-align:right"><span class="pill '+cls+'">'+(score>=60?'Veel verbeterpunten':score>=30?'Enkele aandachtspunten':'Redelijk in orde')+'</span></div></div>'+
      '<table style="margin-top:12px"><tbody>'+SCAN.items.map(function(it){return '<tr><td style="width:26px">'+(it.ok?'✅':'⚠️')+'</td><td><b>'+esc(it.label)+'</b><div class="hint" style="margin:0">'+esc(it.detail)+'</div></td></tr>'}).join('')+'</tbody></table>'+
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">'+
        '<button class="btn" onclick="scanPdf()">📄 Download rapport (PDF)</button>'+
        (gCfg&&gCfg().clientId?'<button class="btn subtle" onclick="scanMail()">✉️ Mail rapport naar prospect</button>':'')+
        '<button class="btn subtle" onclick="scanCopy()">📋 Kopieer begeleidende tekst</button>'+
      '</div></div>';
  }catch(e){document.getElementById('sc_out').innerHTML='<div class="hint" style="color:var(--red);padding:12px">Scan mislukt: '+esc(e.message)+'</div>'}
  btn.disabled=false;btn.textContent='▶ Opnieuw scannen';
}
function scanItems(d){
  var it=[];var info=d.info||{};
  it.push({label:'Bereikbaarheid',ok:d.reachable,detail:d.reachable?'Website laadt normaal (HTTP '+d.status+')':'Website reageert niet of geeft een fout – bezoekers haken af'});
  it.push({label:'Beveiligde verbinding (https)',ok:d.https,detail:d.https?'Slotje aanwezig, verbinding is versleuteld':'Géén https – browsers tonen "niet veilig", slecht voor vertrouwen én Google'});
  it.push({label:'Mobielvriendelijk',ok:d.mobile,detail:d.mobile?'Past zich aan op smartphone':'Niet ingesteld voor mobiel – meer dan de helft van je bezoekers surft mobiel'});
  it.push({label:'Bescherming tegen phishing (DMARC)',ok:info.dmarc==='actief',detail:info.dmarc==='actief'?'Ingesteld: mail in jullie naam is beschermd':info.dmarc==='none'?'Staat op "monitoren" – nog geen echte bescherming tegen misbruik van jullie naam':'Niet ingesteld – iemand kan mails versturen alsof ze van jullie komen'});
  it.push({label:'E-mail vervalsbaar? (SPF)',ok:info.spf,detail:info.spf?'SPF ingesteld':'Geen SPF – jullie e-mailadres is makkelijk te vervalsen'});
  if(info.cms&&/wordpress/i.test(info.cms))it.push({label:'Verouderde/zichtbare software',ok:false,detail:info.cms+' is publiek zichtbaar – aanknopingspunt voor hackers, hoort verborgen te zijn'});
  var extra=(d.web.flags||[]).filter(function(f){return !/https|mobiel|laadt niet/i.test(f)});
  extra.slice(0,3).forEach(function(f){it.push({label:f,ok:false,detail:'Verbeterpunt gevonden bij de scan'})});
  return it;
}
function scanIntro(){var s=SCAN;var probs=s.items.filter(function(i){return !i.ok});
  return 'Beste,\n\nIk ben Giannis Baert van Marleo (marleo.tech), webbureau uit Nevele. Ik deed een korte, gratis check van '+s.naam+' en zette de resultaten in bijgevoegd rapport.\n\n'+(probs.length?'Kort samengevat vielen deze punten op:\n'+probs.slice(0,4).map(function(i){return '• '+i.label}).join('\n')+'\n\nStuk voor stuk zaken die klanten of vertrouwen kosten – en allemaal vlot op te lossen.':'Jullie site zit al goed in elkaar – een paar kleine punten kunnen het nog scherper maken.')+'\n\nZin om er eens 10 minuten over te bellen? Ik toon graag vrijblijvend wat ik zou aanpakken.\n\nMet vriendelijke groeten,\nGiannis Baert\nMarleo – '+(coCfg().phone||'')+'\ngiannis@marleo.tech'}
function scanCopy(){navigator.clipboard.writeText(scanIntro()).then(function(){toast('Begeleidende tekst gekopieerd')})}
function scanPdfDoc(cb){var s=SCAN;loadJsPDF(function(){
  var co=coCfg();var jsPDF=window.jspdf.jsPDF;var doc=new jsPDF({unit:'mm',format:'a4'});
  var W=210,M=16,acc=[28,20,31];
  function scanHeader(compact){MarleoPDF.header(doc,{title:'WEBSITE-SCAN',subtitle:new Date().toLocaleDateString('nl-BE'),margin:M,compact:!!compact});}
  scanHeader(false);
  var y=54;
  doc.setTextColor(20,20,30);doc.setFont('helvetica','bold');doc.setFontSize(15);doc.text(s.naam,M,y);
  doc.setFont('helvetica','normal');doc.setFontSize(10);doc.setTextColor(90,95,110);doc.text(gxDomain(s.url),M,y+6);y+=16;
  s.items.forEach(function(it){
    doc.setFont('helvetica','bold');doc.setFontSize(10.5);var titleLines=doc.splitTextToSize(it.label,W-2*M-18);
    doc.setFont('helvetica','normal');doc.setFontSize(8.5);var detailLines=doc.splitTextToSize(it.detail,W-2*M-18);
    var height=Math.max(19,titleLines.length*4.5+detailLines.length*3.7+8);
    if(y+height>265){doc.addPage();scanHeader(true);y=43;}
    doc.setFillColor(it.ok?232:255,it.ok?245:243,it.ok?233:230);doc.roundedRect(M,y-5,W-2*M,height-3,2,2,'F');
    doc.setFillColor(it.ok?34:239,it.ok?197:68,it.ok?94:56);doc.circle(M+6,y-0.5,2.2,'F');
    doc.setFont('helvetica','bold');doc.setFontSize(10.5);doc.setTextColor(it.ok?21:180,it.ok?128:70,it.ok?61:20);doc.text(titleLines,M+12,y+1);
    doc.setFont('helvetica','normal');doc.setFontSize(8.5);doc.setTextColor(70,75,90);doc.text(detailLines,M+12,y+3+titleLines.length*4.5);y+=height;
  });
  if(y>217){doc.addPage();scanHeader(true);y=43;}
  doc.setFillColor(acc[0],acc[1],acc[2]);doc.roundedRect(M,y,W-2*M,45,3,3,'F');MarleoPDF.accent(doc,M,y,W-2*M);
  doc.setTextColor(255,255,255);doc.setFont('helvetica','bold');doc.setFontSize(12);doc.text('Wat ik voor jullie kan doen',M+6,y+10);
  doc.setFont('helvetica','normal');doc.setFontSize(9.5);
  doc.text(doc.splitTextToSize('Ik los deze punten op met een frisse, mobielvriendelijke en veilige website - vanaf €279 excl. btw, eenmalig. Ook losse fixes (https, e-mailbeveiliging) zijn mogelijk. Vrijblijvend een demo? Bel of mail me.',W-2*M-12),M+6,y+18);
  doc.setFont('helvetica','bold');doc.setFontSize(10);doc.text('Giannis Baert · '+(co.phone||'')+' · giannis@marleo.tech',M+6,y+38);
  for(var pg=1;pg<=doc.getNumberOfPages();pg++){doc.setPage(pg);doc.setFont('helvetica','normal');doc.setFontSize(7);doc.setTextColor(100,96,109);doc.text('marleo.tech',M,285);doc.text(pg+' / '+doc.getNumberOfPages(),W-M,285,{align:'right'});}
  cb(doc)})}
function scanPdf(){scanPdfDoc(function(doc){doc.save('Website-scan-'+gxDomain(SCAN.url).replace(/[^a-z0-9]+/gi,'_')+'.pdf');logAct('🔍 Scan-rapport gemaakt voor '+SCAN.naam)})}
function scanMail(){scanPdfDoc(function(doc){var uri=doc.output('datauristring');var b64=uri.slice(uri.indexOf(',')+1);
  var dealId=document.getElementById('sc_deal').value;var d=dealId?DATA.deals.find(function(x){return x.id===dealId}):null;
  closeM();setTimeout(function(){mMail({to:(d&&d.email)||'',subject:'Gratis website-scan van '+SCAN.naam,text:scanIntro(),attach:{name:'Website-scan-'+gxDomain(SCAN.url).replace(/[^a-z0-9]+/gi,'_')+'.pdf',b64:b64,type:'application/pdf'},dealId:dealId||''})},60)})}

/* ===================================================================
   2) DEMO-GENERATOR  (branded one-pager uit leadgegevens)
   =================================================================== */
function mDemo(dealId){
  var d=dealId?DATA.deals.find(function(x){return x.id===dealId}):null;
  var naam=d?d.naam:'';var tel=d?d.tel:'';var plaats=d?d.plaats:'';
  openM('🎨 Demo-website genereren',
    '<div class="hint" style="margin-bottom:8px">Maak in één klik een verzorgde voorbeeldpagina met de gegevens van de prospect. Toon of stuur het als voorproefje: "kijk, dit maakte ik al voor jullie".</div>'+
    '<input type="hidden" id="dm_deal" value="'+esc(dealId||'')+'">'+
    '<div class="frow"><div class="fgroup"><label>Bedrijfsnaam</label><input id="dm_naam" value="'+esc(naam)+'"></div><div class="fgroup"><label>Sector</label><input id="dm_sector" placeholder="bakker, garage, kapper, aannemer…" list="dm_sectors"><datalist id="dm_sectors">'+['Bakkerij','Garage','Kapsalon','Restaurant','Aannemer','Schoonmaak','Tuinaanleg','Dakwerken','Advocaat','Boekhouder','Schrijnwerk','Elektricien','Loodgieter','Schilder'].map(function(x){return '<option>'+x+'</option>'}).join('')+'</datalist></div></div>'+
    '<div class="frow"><div class="fgroup"><label>Slogan / pakkende zin</label><input id="dm_slogan" placeholder="Vakwerk uit de streek, al 20 jaar"></div><div class="fgroup"><label>Plaats</label><input id="dm_plaats" value="'+esc(plaats)+'" placeholder="Deinze"></div></div>'+
    '<div class="frow"><div class="fgroup"><label>Telefoon</label><input id="dm_tel" value="'+esc(tel)+'"></div><div class="fgroup"><label>E-mail</label><input id="dm_mail" value="'+esc(d&&d.email||'')+'" placeholder="info@bedrijf.be"></div></div>'+
    '<div class="frow"><div class="fgroup"><label>Diensten (komma\'s)</label><input id="dm_dienst" placeholder="bv. onderhoud, herstelling, banden"></div><div class="fgroup"><label>Accentkleur</label><input id="dm_kleur" type="color" value="'+gxAccent(naam)+'" style="height:42px;padding:4px"></div></div>',
    '<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn" onclick="demoGen()">✨ Genereer demo</button>',true);
  setTimeout(function(){var s=document.getElementById('dm_sector');if(d&&d.cat)s.value=(d.cat||'').split('·').pop().trim()},30);
}
function demoData(){
  return {naam:document.getElementById('dm_naam').value.trim()||'Uw Bedrijf',sector:document.getElementById('dm_sector').value.trim()||'vakman',
    slogan:document.getElementById('dm_slogan').value.trim(),plaats:document.getElementById('dm_plaats').value.trim(),
    tel:document.getElementById('dm_tel').value.trim(),mail:document.getElementById('dm_mail').value.trim(),
    diensten:document.getElementById('dm_dienst').value.split(',').map(function(s){return s.trim()}).filter(Boolean),
    kleur:document.getElementById('dm_kleur').value};
}
function demoHtml(x){
  var acc=x.kleur||'#7C3AED';var sec=x.sector;var slogan=x.slogan||('Vakwerk'+(x.plaats?' uit '+x.plaats:' uit de streek')+', met zorg voor elk detail.');
  var diensten=x.diensten.length?x.diensten:['Persoonlijke aanpak','Snelle service','Eerlijke prijzen','Jarenlange ervaring'];
  var icons=['✓','★','⚡','❤','⚒','☀'];
  var jaar=new Date().getFullYear();
  return '<!DOCTYPE html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+x.naam+'</title>'+
  '<style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#1a1a2e;line-height:1.6}'+
  'a{color:inherit}.wrap{max-width:1100px;margin:0 auto;padding:0 24px}'+
  'header{position:sticky;top:0;background:rgba(255,255,255,.92);backdrop-filter:blur(10px);border-bottom:1px solid #eee;z-index:10}'+
  'nav{display:flex;justify-content:space-between;align-items:center;padding:16px 24px;max-width:1100px;margin:0 auto}'+
  '.logo{font-weight:800;font-size:1.3rem;color:'+acc+'}.navbtn{background:'+acc+';color:#fff;padding:10px 20px;border-radius:30px;text-decoration:none;font-weight:600;font-size:.9rem}'+
  '.hero{background:linear-gradient(135deg,'+acc+'12,'+acc+'04);padding:90px 0 80px;text-align:center}'+
  '.hero .badge{display:inline-block;background:'+acc+'1a;color:'+acc+';padding:6px 16px;border-radius:20px;font-size:.8rem;font-weight:700;text-transform:uppercase;letter-spacing:.5px;margin-bottom:20px}'+
  '.hero h1{font-size:3rem;font-weight:800;letter-spacing:-1px;margin-bottom:16px}.hero p{font-size:1.25rem;color:#555;max-width:640px;margin:0 auto 32px}'+
  '.cta{display:inline-block;background:'+acc+';color:#fff;padding:16px 36px;border-radius:32px;text-decoration:none;font-weight:700;font-size:1.05rem;box-shadow:0 10px 30px '+acc+'40}'+
  '.cta.ghost{background:#fff;color:'+acc+';border:2px solid '+acc+';box-shadow:none;margin-left:10px}'+
  'section{padding:70px 0}.sectitle{text-align:center;font-size:2rem;font-weight:800;margin-bottom:12px}.subtitle{text-align:center;color:#666;margin-bottom:50px}'+
  '.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:24px}'+
  '.card{background:#fff;border:1px solid #eee;border-radius:16px;padding:30px;transition:.2s;box-shadow:0 4px 20px rgba(0,0,0,.03)}.card:hover{transform:translateY(-4px);box-shadow:0 12px 34px rgba(0,0,0,.08)}'+
  '.card .ic{width:52px;height:52px;border-radius:14px;background:'+acc+'18;color:'+acc+';display:flex;align-items:center;justify-content:center;font-size:1.5rem;margin-bottom:16px}'+
  '.card h3{font-size:1.15rem;margin-bottom:8px}.card p{color:#666;font-size:.95rem}'+
  '.band{background:#0f111a;color:#fff;text-align:center}.band h2{font-size:2rem;margin-bottom:14px}.band p{color:#aab;margin-bottom:28px;font-size:1.1rem}'+
  'footer{background:#0a0b12;color:#8890a0;text-align:center;padding:40px 24px;font-size:.9rem}'+
  '.contactrow{display:flex;gap:30px;justify-content:center;flex-wrap:wrap;margin-top:20px;font-size:1.05rem}.contactrow a{color:'+acc+';font-weight:600;text-decoration:none}'+
  '.demo-tag{position:fixed;bottom:16px;right:16px;background:'+acc+';color:#fff;padding:8px 14px;border-radius:20px;font-size:.75rem;font-weight:700;box-shadow:0 6px 20px rgba(0,0,0,.25);z-index:20}'+
  '@media(max-width:640px){.hero h1{font-size:2.1rem}.hero p{font-size:1.05rem}.cta.ghost{margin-left:0;margin-top:10px}}</style></head><body>'+
  '<header><nav><div class="logo">'+x.naam+'</div><a class="navbtn" href="#contact">Contact</a></nav></header>'+
  '<div class="hero"><div class="wrap"><span class="badge">'+(x.plaats?x.plaats+' e.o.':'Uw '+sec)+'</span><h1>'+x.naam+'</h1><p>'+slogan+'</p><a class="cta" href="#contact">Vraag een offerte</a>'+(x.tel?'<a class="cta ghost" href="tel:'+x.tel.replace(/\s/g,'')+'">Bel '+x.tel+'</a>':'')+'</div></div>'+
  '<section><div class="wrap"><div class="sectitle">Wat we doen</div><div class="subtitle">'+(x.plaats?'Uw '+sec+' in '+x.plaats+' en omstreken':'Kwaliteit waar u op kan rekenen')+'</div><div class="grid">'+
  diensten.map(function(d,i){return '<div class="card"><div class="ic">'+icons[i%icons.length]+'</div><h3>'+d+'</h3><p>Vakkundig en verzorgd, met oog voor detail en een eerlijke prijs.</p></div>'}).join('')+'</div></div></section>'+
  '<section class="band"><div class="wrap"><h2>Klaar om samen te werken?</h2><p>Vrijblijvend een offerte of gewoon even overleggen – wij helpen u graag verder.</p><a class="cta" href="#contact">Neem contact op</a></div></section>'+
  '<section id="contact"><div class="wrap" style="text-align:center"><div class="sectitle">Contact</div><div class="subtitle">'+x.naam+(x.plaats?' · '+x.plaats:'')+'</div><div class="contactrow">'+(x.tel?'<a href="tel:'+x.tel.replace(/\s/g,'')+'">📞 '+x.tel+'</a>':'')+(x.mail?'<a href="mailto:'+x.mail+'">✉ '+x.mail+'</a>':'')+'</div></div></section>'+
  '<footer>© '+jaar+' '+x.naam+' – alle rechten voorbehouden.<br><span style="opacity:.6">Voorbeeldontwerp gemaakt door Marleo · marleo.tech</span></footer>'+
  '<div class="demo-tag">✨ Demo door Marleo</div></body></html>';
}
function demoGen(){
  var x=demoData();var html=demoHtml(x);DEMOHTML=html;DEMONAME=x.naam;
  var dealId=document.getElementById('dm_deal').value;
  if(dealId){var d=DATA.deals.find(function(y){return y.id===dealId});if(d){d.demoMade=today();(d.log=d.log||[]).push({t:Date.now(),txt:'🎨 Demo-website gegenereerd'});if(d.stage==='nieuw'||d.stage==='gecontacteerd')d.stage='demo';saveData()}}
  logAct('🎨 Demo gegenereerd voor '+x.naam);
  openM('✨ Demo klaar: '+esc(x.naam),
    '<div class="hint" style="margin-bottom:10px">Je demo is gemaakt. Bekijk hem, download het HTML-bestand en zet het online (Netlify/GitHub, zoals je gewend bent). Deel daarna de link met de prospect.</div>'+
    '<div style="border:1px solid var(--line);border-radius:12px;overflow:hidden;height:360px"><iframe id="dm_frame" style="width:100%;height:100%;border:0;background:#fff"></iframe></div>',
    '<button class="btn subtle" onclick="demoOpen()">🔍 Groot bekijken</button><button class="btn subtle" onclick="demoDownload()">⬇ Download HTML</button>'+(gCfg&&gCfg().clientId?'<button class="btn" onclick="demoMail(\''+dealId+'\')">✉️ Outreach-mail</button>':'<button class="btn" onclick="demoCopy(\''+dealId+'\')">📋 Outreach-tekst</button>'),true);
  setTimeout(function(){var f=document.getElementById('dm_frame');if(f)f.srcdoc=html},60);
}
var DEMOHTML='',DEMONAME='';
function demoBlob(){return URL.createObjectURL(new Blob([DEMOHTML],{type:'text/html'}))}
function demoOpen(){window.open(demoBlob(),'_blank')}
function demoDownload(){var a=document.createElement('a');a.href=demoBlob();a.download='demo-'+DEMONAME.replace(/[^a-z0-9]+/gi,'-').toLowerCase()+'.html';a.click()}
function demoIntro(d){var vn=d&&d.contact?' '+d.contact.split(' ')[0]:'';
  return 'Beste'+vn+',\n\nIk ben Giannis van Marleo (marleo.tech), webbureau uit Nevele. Ik vond '+DEMONAME+' online en heb spontaan al een voorproefje van een nieuwe website gemaakt – gewoon om te tonen wat mogelijk is:\n\n[PLAK HIER JE DEMO-LINK]\n\nHelemaal vrijblijvend natuurlijk. Als het je bevalt, werk ik het verder af met jullie echte foto\'s en teksten. Een frisse, mobielvriendelijke site vanaf €279 excl. btw, eenmalig.\n\nZin om even te bellen?\n\nMet vriendelijke groeten,\nGiannis Baert\nMarleo – '+(coCfg().phone||'')+'\ngiannis@marleo.tech'}
function demoCopy(dealId){var d=dealId?DATA.deals.find(function(x){return x.id===dealId}):null;navigator.clipboard.writeText(demoIntro(d)).then(function(){toast('Outreach-tekst gekopieerd – vergeet je demo-link niet in te vullen')})}
function demoMail(dealId){var d=dealId?DATA.deals.find(function(x){return x.id===dealId}):null;closeM();setTimeout(function(){mMail({to:(d&&d.email)||'',subject:'Een voorproefje voor '+DEMONAME+' 🎨',text:demoIntro(d),dealId:dealId||''})},60)}

/* ===================================================================
   3) OPVOLGREEKSEN  (automatische cadans van taken)
   =================================================================== */
function seqDefs(){if(!DATA.sequences||!DATA.sequences.length)DATA.sequences=[
  {id:'seq-web',naam:'Koude lead – website',steps:[
    {day:0,ch:'mail',txt:'Eerste mail: stel jezelf voor + gratis scan of demo aanbieden'},
    {day:3,ch:'wa',txt:'WhatsApp/bel: "heb je mijn mailtje gezien?"'},
    {day:7,ch:'bel',txt:'Bellen: kort de voordelen overlopen, demo voorstellen'},
    {day:14,ch:'mail',txt:'Laatste mail: "laatste keer dat ik contacteer, interesse?"'}]},
  {id:'seq-it',naam:'Groter bedrijf – IT/security',steps:[
    {day:0,ch:'mail',txt:'Scan-rapport doorsturen met de bevindingen'},
    {day:4,ch:'bel',txt:'Bellen: rapport toelichten, gesprek voorstellen'},
    {day:10,ch:'mail',txt:'Case/aanbod sturen (e-mailbeveiliging of audit)'},
    {day:21,ch:'bel',txt:'Laatste opvolging'}]}
];return DATA.sequences}
function seqById(id){return seqDefs().find(function(s){return s.id===id})}
var SEQ_CH={mail:{label:'Mail',ic:'✉️'},wa:{label:'WhatsApp',ic:'💬'},bel:{label:'Bellen',ic:'📞'}};
function seqStart(dealId,seqId){var d=DATA.deals.find(function(x){return x.id===dealId});var s=seqById(seqId);if(!d||!s)return;
  d.seq={id:seqId,start:today(),step:0};(d.log=d.log||[]).push({t:Date.now(),txt:'▶ Opvolgreeks gestart: '+s.naam});saveData();
  seqTasks();logAct('Opvolgreeks "'+s.naam+'" gestart voor '+d.naam);toast('Opvolgreeks gestart – taken staan klaar');
  if(typeof VIEW!=='undefined')go(VIEW);
}
function seqStop(dealId,silent){var d=DATA.deals.find(function(x){return x.id===dealId});if(!d||!d.seq)return;
  DATA.tasks=DATA.tasks.filter(function(t){return !(t.seqDeal===dealId&&!t.done)});
  (d.log=d.log||[]).push({t:Date.now(),txt:'⏹ Opvolgreeks gestopt'});d.seq=null;saveData();if(!silent){toast('Opvolgreeks gestopt');if(typeof VIEW!=='undefined')go(VIEW)}}
function seqTasks(){ // idempotent: maakt per lopende reeks de taken aan
  var t=today();
  DATA.deals.forEach(function(d){
    if(!d.seq)return;
    if(d.stage==='gewonnen'||d.stage==='verloren'){seqStop(d.id,true);return}
    var s=seqById(d.seq.id);if(!s)return;
    var cid=(DATA.customers.find(function(c){return c.name.toLowerCase()===(d.naam||'').toLowerCase()})||{}).id||'';
    s.steps.forEach(function(st,i){
      var due=plusDays(d.seq.start,st.day);var key='seq-'+d.id+'-'+i;
      autoTask(key,SEQ_CH[st.ch].ic+' '+SEQ_CH[st.ch].label+' – '+d.naam+' (stap '+(i+1)+'/'+s.steps.length+')',due,st.day<=1?'hoog':'normaal',cid,st.txt+(d.tel?'\nTel: '+d.tel:'')+(d.email?'\nMail: '+d.email:''));
      var tk=DATA.tasks.find(function(x){return x.key===key});if(tk){tk.seqDeal=d.id;tk.seqStep=i}
    });
  });
  saveData();
}
/* wanneer je contact registreert bij een lead: reeks stopt automatisch als ze antwoorden?
   Nee – contact = jij stuurt. We laten de reeks lopen maar tonen voortgang. Bij fase demo/offerte/gewonnen stopt hij vanzelf via seqTasks. */
var _logContact0=(typeof logContact==='function')?logContact:null;
function seqProgress(d){if(!d||!d.seq)return '';var s=seqById(d.seq.id);if(!s)return '';
  var done=DATA.tasks.filter(function(t){return t.seqDeal===d.id&&t.done}).length;
  return '<div class="notecard" style="border-color:rgba(124,58,237,.4)"><div class="meta">▶ Opvolgreeks: '+esc(s.naam)+' – '+done+'/'+s.steps.length+' stappen gedaan</div>'+
    '<div style="display:flex;gap:4px;margin:6px 0">'+s.steps.map(function(st,i){var tk=DATA.tasks.find(function(t){return t.seqDeal===d.id&&t.seqStep===i});var cls=tk&&tk.done?'#22c55e':(tk&&tk.due<=today()?'#F5A623':'#3a3f52');return '<div title="'+esc(SEQ_CH[st.ch].label+': '+st.txt)+'" style="flex:1;height:6px;border-radius:3px;background:'+cls+'"></div>'}).join('')+'</div>'+
    '<button class="btn sm subtle" onclick="seqStop(\''+d.id+'\')">⏹ Stop reeks</button></div>'}
function mSeqStart(dealId){var opts=seqDefs().map(function(s){return '<option value="'+s.id+'">'+esc(s.naam)+' ('+s.steps.length+' stappen)</option>'}).join('');
  openM('▶ Opvolgreeks starten','<div class="fgroup"><label>Welke reeks?</label><select id="seq_pick">'+opts+'</select></div><div class="hint">De CRM maakt automatisch taken aan op de juiste dagen. De reeks stopt vanzelf zodra de lead naar "demo", "offerte" of "gewonnen" gaat – of stop hem handmatig.</div>','<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn" onclick="seqStart(\''+dealId+'\',document.getElementById(\'seq_pick\').value);closeM()">Start</button>')}

/* reeks-beheer in Instellingen */
function seqManagerHtml(){return '<div class="panelbox" style="margin-bottom:18px"><h3>▶ Opvolgreeksen <button class="btn sm" style="float:right" onclick="seqAdd()">+ Nieuwe reeks</button></h3>'+
  '<div class="hint" style="margin-bottom:8px">De vaste opvolgstappen voor koude leads. Pas de dagen, kanalen en teksten aan zoals jij werkt.</div>'+
  seqDefs().map(function(s){return '<div class="notecard" style="margin-bottom:8px"><div style="display:flex;justify-content:space-between"><b>'+esc(s.naam)+'</b><button class="iconbtn del" onclick="seqDel(\''+s.id+'\')">🗑</button></div>'+
    '<table style="margin-top:6px"><tbody>'+s.steps.map(function(st,i){return '<tr><td style="width:70px"><input type="number" value="'+st.day+'" style="width:56px" onchange="seqEdit(\''+s.id+'\','+i+',\'day\',this.value)"> d</td><td style="width:120px"><select onchange="seqEdit(\''+s.id+'\','+i+',\'ch\',this.value)">'+Object.keys(SEQ_CH).map(function(k){return '<option value="'+k+'" '+(st.ch===k?'selected':'')+'>'+SEQ_CH[k].ic+' '+SEQ_CH[k].label+'</option>'}).join('')+'</select></td><td><input value="'+esc(st.txt)+'" onchange="seqEdit(\''+s.id+'\','+i+',\'txt\',this.value)" style="width:100%"></td><td style="width:30px"><button class="iconbtn del" onclick="seqStepDel(\''+s.id+'\','+i+')">×</button></td></tr>'}).join('')+'</tbody></table>'+
    '<button class="btn sm subtle" style="margin-top:6px" onclick="seqStepAdd(\''+s.id+'\')">+ stap</button></div>'}).join('')+'</div>'}
function seqEdit(id,i,f,v){var s=seqById(id);if(!s)return;s.steps[i][f]=(f==='day'?parseInt(v)||0:v);saveData()}
function seqStepAdd(id){var s=seqById(id);s.steps.push({day:(s.steps.length?s.steps[s.steps.length-1].day+7:0),ch:'mail',txt:'Nieuwe stap'});saveData();rSettings()}
function seqStepDel(id,i){var s=seqById(id);s.steps.splice(i,1);saveData();rSettings()}
function seqAdd(){var naam=prompt('Naam van de reeks:','Nieuwe reeks');if(!naam)return;seqDefs().push({id:'seq'+Date.now().toString(36),naam:naam,steps:[{day:0,ch:'mail',txt:'Eerste contact'}]});saveData();rSettings()}
function seqDel(id){if(!confirm('Reeks verwijderen?'))return;DATA.sequences=seqDefs().filter(function(s){return s.id!==id});saveData();rSettings()}

/* ---------- inhaken op bestaande schermen ---------- */
/* vDeal: knoppen voor scan, demo, reeks + reeks-voortgang tonen */
(function(){var _vDeal1=vDeal;vDeal=function(id){_vDeal1(id);var d=DATA.deals.find(function(x){return x.id===id});if(!d)return;
  var body=document.getElementById('mBody');
  if(body&&d.seq){var pd=document.createElement('div');pd.innerHTML=seqProgress(d);if(pd.firstChild)body.appendChild(pd.firstChild)}
  var f=document.getElementById('mFoot');if(!f)return;
  var extra='<button class="btn sm subtle" onclick="closeM();mScan(\''+esc(d.website||(d.note&&(d.note.match(/https?:\/\/[^\s\n]+/)||[])[0])||'')+'\',\''+esc((d.naam||'').replace(/'/g,''))+'\',\''+id+'\')">🔍 Scan</button>'+
    '<button class="btn sm subtle" onclick="closeM();mDemo(\''+id+'\')">🎨 Demo</button>'+
    (d.seq?'':'<button class="btn sm subtle" onclick="closeM();mSeqStart(\''+id+'\')">▶ Opvolgreeks</button>');
  f.insertAdjacentHTML('afterbegin',extra)}})();

/* Leadfinder-rij: scan-knop toevoegen naast de pitch-knop */
(function(){var _rLeads1=rLeads;rLeads=function(){_rLeads1();
  main().querySelectorAll('table tbody tr').forEach(function(tr,i){var acts=tr.querySelector('.rowactions');if(acts&&LEADS[i]&&LEADS[i].website&&!acts.querySelector('.scanbtn')){
    acts.insertAdjacentHTML('beforeend','<button class="btn sm subtle scanbtn" title="Gratis scan-rapport" onclick="mScan(\''+esc(LEADS[i].website)+'\',\''+esc((LEADS[i].naam||'').replace(/\x27/g,''))+'\')">🔍</button>')}})}})();

/* Leadfinder-topbar: losse scan + demo knop */
(function(){var _rLeads2=rLeads;rLeads=function(){_rLeads2();var tb=main().querySelector('.topbar');if(tb&&!tb.querySelector('.gxbtns')){var div=tb.querySelector('div:last-child');
  var html='<span class="gxbtns"></span>';if(div){div.insertAdjacentHTML('afterbegin','<button class="btn subtle" onclick="mScan()">🔍 Losse scan</button><button class="btn subtle" onclick="mDemo()">🎨 Demo maken</button>')}}}})();

/* Instellingen: reeks-beheer erbij */
(function(){var _rSettings1=rSettings;rSettings=function(){_rSettings1();var el=main();var tmp=document.createElement('div');tmp.innerHTML=seqManagerHtml();
  var koppel=Array.prototype.slice.call(el.querySelectorAll('.panelbox')).filter(function(p){return /Koppelingen/.test((p.querySelector('h3')||{}).textContent||'')})[0];
  if(koppel&&koppel.nextSibling)el.insertBefore(tmp.firstChild,koppel.nextSibling);else el.appendChild(tmp.firstChild)}})();

/* reeks-taken meelaten draaien met autoTasks */
(function(){var _autoTasks1=autoTasks;autoTasks=function(){_autoTasks1();try{seqTasks()}catch(e){console.warn('seqTasks',e)}}})();

/* menu: verkoop-tools bereikbaar via Outreach-scherm knoppen */
(function(){var _rOutreach1=(typeof rOutreach==='function')?rOutreach:null;if(_rOutreach1){rOutreach=function(){_rOutreach1();var tb=main().querySelector('.topbar');if(tb){var div=tb.querySelector('div:last-child')||tb;div.insertAdjacentHTML('beforeend','<button class="btn subtle" onclick="mScan()" style="margin-left:6px">🔍 Scan</button><button class="btn subtle" onclick="mDemo()">🎨 Demo</button>')}}}})();



/* ===================================================================
   SEGMENTEN: 🌐 Website-klanten  vs  🛡️ IT & bedrijven
   Duidelijke scheiding door heel de CRM (pipeline, klanten, leads).
   =================================================================== */
var SEG={
  web:{key:'web',label:'Website-klant',short:'Website',ic:'🌐',color:'#60A5FA'},
  it:{key:'it',label:'IT & bedrijf',short:'IT & security',ic:'🛡️',color:'#7C3AED'}
};
function dealSeg(d){if(!d)return 'web';if(d.segment==='web'||d.segment==='it')return d.segment;
  var c=(d.cat||'')+' '+(d.online||'');if(/IT\s*&|security|cyber|IT-risico|audit|NIS2|M365|phishing|managed/i.test(c))return 'it';
  if(Number(d.value||0)>=600)return 'it';return 'web'}
function custSeg(c){if(!c)return 'web';if(c.segment==='web'||c.segment==='it')return c.segment;
  var svc=(c.services||[]).map(function(s){return s.name||''}).join(' ');if(/security|audit|NIS2|M365|managed|firewall|backup|phishing/i.test(svc))return 'it';
  var d=DATA.deals.find(function(x){return x.customerId===c.id||(x.naam||'').toLowerCase()===(c.name||'').toLowerCase()});if(d)return dealSeg(d);
  return 'web'}
function segBadge(seg){var s=SEG[seg]||SEG.web;return '<span class="segpill" style="background:'+s.color+'22;color:'+s.color+';border:1px solid '+s.color+'55">'+s.ic+' '+s.short+'</span>'}
function segDot(seg){var s=SEG[seg]||SEG.web;return '<span class="segdot" title="'+s.label+'" style="background:'+s.color+'"></span>'}
(function(){var st=document.createElement('style');st.textContent=
  '.segpill{display:inline-block;font-size:.62rem;font-weight:700;padding:2px 8px;border-radius:20px;white-space:nowrap;vertical-align:middle;letter-spacing:.2px}'+
  '.segdot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:7px;vertical-align:middle;box-shadow:0 0 6px currentColor}'+
  '.segtabs{display:flex;gap:8px;margin:0 0 14px;flex-wrap:wrap}'+
  '.segtab{border:1px solid var(--line);background:var(--panel,#161822);color:var(--muted);padding:8px 16px;border-radius:12px;cursor:pointer;font-size:.9rem;font-weight:600;display:flex;align-items:center;gap:8px;transition:.15s}'+
  '.segtab:hover{border-color:#999}.segtab.on{color:var(--text);font-weight:700;background:var(--panel2)}'+
  '.segtab .cnt{font-size:.75rem;opacity:.7;font-weight:500}';
  document.head.appendChild(st)})();

/* ---------- Pipeline: segment-filter + badges + gesplitste tellingen ---------- */
var PIPESEG='alle';
(function(){var _dealsIn=dealsIn;dealsIn=function(st){var l=_dealsIn(st);return PIPESEG==='alle'?l:l.filter(function(d){return dealSeg(d)===PIPESEG})}})();
(function(){var _dealCard=dealCard;dealCard=function(d){var h=_dealCard(d);var seg=dealSeg(d);var col=(SEG[seg]||SEG.web).color;
  h=h.replace(/class="dealcard( late)?"/,'class="dealcard$1" style="border-left:3px solid '+col+'"');
  h=h.replace('<div class="dmeta">','<span class="segpill" style="background:'+col+'1f;color:'+col+';border:1px solid '+col+'44;margin-left:4px">'+(SEG[seg]||SEG.web).ic+'</span><div class="dmeta">');
  return h}})();
function pipeSeg(s){PIPESEG=s;rPipeline()}
(function(){var _rPipeline=rPipeline;rPipeline=function(){_rPipeline();
  var open=DATA.deals.filter(function(d){return d.stage!=='gewonnen'&&d.stage!=='verloren'});
  var cw=open.filter(function(d){return dealSeg(d)==='web'}),ci=open.filter(function(d){return dealSeg(d)==='it'});
  var vw=cw.reduce(function(s,d){return s+Number(d.value||0)},0),vi=ci.reduce(function(s,d){return s+Number(d.value||0)},0);
  var bar='<div class="segtabs">'+
    '<div class="segtab'+(PIPESEG==='alle'?' on':'')+'" style="'+(PIPESEG==='alle'?'border-color:#888':'')+'" onclick="pipeSeg(\'alle\')">Alles <span class="cnt">'+open.length+'</span></div>'+
    '<div class="segtab'+(PIPESEG==='web'?' on':'')+'" style="'+(PIPESEG==='web'?'border-color:'+SEG.web.color+';background:'+SEG.web.color+'22':'')+'" onclick="pipeSeg(\'web\')">'+SEG.web.ic+' Website-klanten <span class="cnt">'+cw.length+' · '+eur(vw)+'</span></div>'+
    '<div class="segtab'+(PIPESEG==='it'?' on':'')+'" style="'+(PIPESEG==='it'?'border-color:'+SEG.it.color+';background:'+SEG.it.color+'22':'')+'" onclick="pipeSeg(\'it\')">'+SEG.it.ic+' IT & bedrijven <span class="cnt">'+ci.length+' · '+eur(vi)+'</span></div>'+
    '</div>';
  var wrap=main().querySelector('.pipewrap');var due=main().querySelector('.panelbox');
  var anchor=(due&&due.parentNode===main())?due:wrap;
  if(anchor){var t=document.createElement('div');t.innerHTML=bar;main().insertBefore(t.firstChild,anchor)}
}})();

/* ---------- Deal-modal: segmentkeuze ---------- */
(function(){var _mDeal=mDeal;mDeal=function(id){_mDeal(id);var d=id?DATA.deals.find(function(x){return x.id===id}):null;var seg=d?dealSeg(d):'web';
  var note=document.getElementById('d_note');if(!note)return;var fg=note.closest('.fgroup');
  var div=document.createElement('div');div.className='fgroup';
  div.innerHTML='<label>Type klant</label><div style="display:flex;gap:8px">'+['web','it'].map(function(k){return '<label class="segchoose" style="flex:1;border:1px solid var(--line);border-radius:10px;padding:10px;cursor:pointer;display:flex;gap:8px;align-items:center"><input type="radio" name="d_seg_r" value="'+k+'" '+(seg===k?'checked':'')+' onchange="document.getElementById(\'d_seg\').value=this.value"><span>'+SEG[k].ic+' <b>'+SEG[k].label+'</b><br><span class="hint" style="margin:0">'+(k==='web'?'enkel een website':'IT, security, grotere zaak')+'</span></span></label>'}).join('')+'</div><input type="hidden" id="d_seg" value="'+seg+'">';
  if(fg&&fg.parentNode)fg.parentNode.insertBefore(div,fg)}})();
(function(){var _saveDeal=saveDeal;saveDeal=function(id){var seg=(document.getElementById('d_seg')||{}).value;var before=DATA.deals.length;_saveDeal(id);
  var d=id?DATA.deals.find(function(x){return x.id===id}):(DATA.deals.length>before?DATA.deals[DATA.deals.length-1]:null);if(d&&(seg==='web'||seg==='it')){d.segment=seg;saveData()}}})();

/* leads uit Leadfinder krijgen meteen hun segment */
(function(){if(typeof lfAdd!=='function')return;var _lfAdd=lfAdd;lfAdd=function(i,silent){var seg=(typeof LFMODE!=='undefined'&&LFMODE==='it')?'it':'web';var before=DATA.deals.length;var r=_lfAdd(i,silent);
  Promise.resolve(r).then(function(){if(DATA.deals.length>before){DATA.deals[DATA.deals.length-1].segment=seg;saveData()}});return r}})();

/* ---------- Klanten: segment-filter + badge ---------- */
var CUSTSEG='alle';
function custSegSet(s){CUSTSEG=s;rCustomers()}
(function(){var _rCustomers=rCustomers;rCustomers=function(){_rCustomers();
  var all=DATA.customers;var cw=all.filter(function(c){return custSeg(c)==='web'}).length,ci=all.filter(function(c){return custSeg(c)==='it'}).length;
  var bar='<div class="segtabs">'+
    '<div class="segtab'+(CUSTSEG==='alle'?' on':'')+'" style="'+(CUSTSEG==='alle'?'border-color:#888':'')+'" onclick="custSegSet(\'alle\')">Alle <span class="cnt">'+all.length+'</span></div>'+
    '<div class="segtab'+(CUSTSEG==='web'?' on':'')+'" style="'+(CUSTSEG==='web'?'border-color:'+SEG.web.color+';background:'+SEG.web.color+'22':'')+'" onclick="custSegSet(\'web\')">'+SEG.web.ic+' Website-klanten <span class="cnt">'+cw+'</span></div>'+
    '<div class="segtab'+(CUSTSEG==='it'?' on':'')+'" style="'+(CUSTSEG==='it'?'border-color:'+SEG.it.color+';background:'+SEG.it.color+'22':'')+'" onclick="custSegSet(\'it\')">'+SEG.it.ic+' IT & bedrijven <span class="cnt">'+ci+'</span></div>'+
    '</div>';
  var box=main().querySelector('.panelbox');if(box){var t=document.createElement('div');t.innerHTML=bar;main().insertBefore(t.firstChild,box)}
  main().querySelectorAll('table tbody tr').forEach(function(tr){var m=/vCustomer\('([^']+)'\)/.exec(tr.getAttribute('onclick')||'');if(!m)return;var c=customer(m[1]);if(!c)return;var seg=custSeg(c);
    var td=tr.querySelector('td');if(td&&!td.querySelector('.segdot'))td.insertAdjacentHTML('afterbegin',segDot(seg));
    if(CUSTSEG!=='alle'&&seg!==CUSTSEG)tr.style.display='none'})}})();

/* Klant-modal: segmentkeuze */
(function(){var _mCustomer=mCustomer;mCustomer=function(id){_mCustomer(id);var c=id?customer(id):null;var seg=c?custSeg(c):'web';
  var note=document.getElementById('c_note');if(!note)return;var fg=note.closest('.fgroup');
  var div=document.createElement('div');div.className='fgroup';
  div.innerHTML='<label>Type klant</label><div style="display:flex;gap:8px">'+['web','it'].map(function(k){return '<label style="flex:1;border:1px solid var(--line);border-radius:10px;padding:8px 10px;cursor:pointer;display:flex;gap:7px;align-items:center"><input type="radio" name="c_seg_r" value="'+k+'" '+(seg===k?'checked':'')+' onchange="document.getElementById(\'c_seg\').value=this.value"><span>'+SEG[k].ic+' <b>'+SEG[k].label+'</b></span></label>'}).join('')+'</div><input type="hidden" id="c_seg" value="'+seg+'">';
  if(fg&&fg.parentNode)fg.parentNode.insertBefore(div,fg)}})();
(function(){var _saveCustomer=saveCustomer;saveCustomer=function(id){var seg=(document.getElementById('c_seg')||{}).value;var before=DATA.customers.length;_saveCustomer(id);
  var c=id?customer(id):(DATA.customers.length>before?DATA.customers[DATA.customers.length-1]:null);if(c&&(seg==='web'||seg==='it')){c.segment=seg;saveData()}}})();

/* Klantfiche: segment-badge in de hero */
(function(){var _rCustPage=rCustPage;rCustPage=function(){_rCustPage();var c=customer(CUSTVIEW);if(!c)return;var tags=main().querySelector('.custtags');if(tags&&!tags.querySelector('.segpill'))tags.insertAdjacentHTML('afterbegin',segBadge(custSeg(c))+' ')}})();

/* Dashboard: kleine splitsing tonen in de subtitel van de pipeline-kaart (indien aanwezig) */



/* ===================================================================
   PERSOONLIJKE OUTREACH: bericht past zich aan de situatie van de lead aan
   (geen site / alleen Facebook / kapot / verouderd / ok  +  IT-security)
   =================================================================== */
function leadHay(x){return ((x.flags||[]).join(' ')+' '+(x.online||'')+' '+(x.note||'')+' '+(x.cat||'')).toLowerCase()}
function leadHasWeb(x){return !!x.website||/website:\s*https?:/i.test(x.note||'')||/website ok|verouderd|niet mobiel|kapot/i.test(leadHay(x))}
function leadSituation(x){var h=leadHay(x);
  if(!leadHasWeb(x)||/geen website|geen eigen website/.test(h))return 'geen';
  if(/facebook|instagram|alleen facebook|linktr/.test(h))return 'social';
  if(/laadt niet|kapot|onbereikbaar|timeout|foutpagina|reageert niet/.test(h))return 'kapot';
  if(/verouderd|copyright 20(1|20|21|22)|niet mobiel|gratis sitebouwer|wordpress-standaard|bijna lege|geen https/.test(h))return 'oud';
  return 'ok'}
function leadFirstName(x){var n=x.contact||'';return n?n.split(' ')[0]:''}
function itIssues(x){var h=leadHay(x);var out=[];
  if(/geen dmarc/.test(h))out.push('mails in jullie naam kunnen vervalst worden (geen DMARC-bescherming)');
  else if(/dmarc.*(none|monitor)/.test(h))out.push('jullie phishing-bescherming staat nog op "monitoren" en blokkeert nog niks');
  if(/geen spf/.test(h))out.push('jullie e-mailadres is makkelijk te vervalsen (geen SPF)');
  if(/zonder https|geen https/.test(h))out.push('de website mist een beveiligde https-verbinding');
  if(/wordpress-versie|serverversie|zichtbaar/.test(h))out.push('de gebruikte software is publiek zichtbaar, wat hackers een voorsprong geeft');
  if(/geen hsts|beveiligingsheaders/.test(h))out.push('een aantal beveiligingsinstellingen ontbreken');
  return out}

/* WhatsApp = kort en persoonlijk */
function priceOf(re,fb){try{var p=(DATA.products||[]).find(function(x){return re.test(x.name||'')});return p&&p.price?'€'+String(p.price).replace('.',','):fb}catch(e){return fb}}
function nameHash(s){var n=0;String(s||'').split('').forEach(function(c){n=(n*31+c.charCodeAt(0))>>>0});return n}
function pick(arr,seed){return arr[nameHash(seed)%arr.length]}
/* ===== Persoonlijke berichten v3: sector, gemeente, reviews, concrete bevindingen ===== */
function leadCity(x){var c=x.city||x.plaats||'';if(!c&&x.adres){var m=/\b\d{4}\s+([^,]+)/.exec(x.adres);if(m)c=m[1]}return String(c).trim()}
function leadBenefit(x){var t=((x.cat||'')+' '+(x.sector||'')+' '+(x.naam||'')).toLowerCase();
  if(/kap|barb|coiff|beaut|schoonheid|nagel|salon|massage|wellness/.test(t))return 'klanten ook ’s avonds of in het weekend zelf online een afspraak boeken';
  if(/resto|horeca|frituur|brasser|caf|bistro|pizz|traiteur|bakker|brood|tearoom|snack|bar\b|hotel|b&b/.test(t))return 'je menu, openingsuren en een reservatie- of bestelknop mooi op één plek staan';
  if(/bouw|aannem|dak|schilder|elektr|loodgiet|renov|tegel|schrijnw|tuin|stukad|timmer|install|vloer|keuken|las|metaal|afsluit|omheining/.test(t))return 'je je realisaties toont en mensen meteen een offerte aanvragen';
  if(/garage|auto|carwash|band|polijst|carrosser/.test(t))return 'klanten zelf een afspraak maken en meteen je diensten en prijzen zien';
  if(/ophaal|afval|container|verhuis|vuil|recycl|koerier|transport|taxi|chauffeur/.test(t))return 'klanten meteen online een ophaling, rit of offerte aanvragen';
  if(/poets|schoonmaak|clean|ontruim/.test(t))return 'mensen meteen een prijs aanvragen voor hun woning of kantoor';
  if(/advoc|boekhoud|notar|consult|verzeker|fiscal|architect|immo/.test(t))return 'je professioneler overkomt en nieuwe klanten makkelijker contact opnemen';
  return 'mensen die je op Google zoeken je meteen vinden en contact opnemen'}
function leadReviewLine(x){var r=parseFloat(String(x.rating||'').replace(',','.'))||0,n=parseInt(x.reviews)||0;
  if(r>=4.3&&n>=8)return 'Ik zag dat jullie '+String(r).replace('.',',')+'★ hebben op Google met '+n+' reviews, knap! ';
  if(n>=25)return 'Ik zag dat jullie al '+n+' reviews hebben op Google, dus jullie zijn duidelijk goed bezig. ';
  return ''}
function leadSiteIssues(x){var h=leadHay(x),o=[];
  if(/niet mobiel/.test(h))o.push('niet goed werkt op gsm');
  if(/copyright|verouderd/.test(h))o.push('al een tijdje niet meer bijgewerkt lijkt');
  if(/gratis sitebouwer/.test(h))o.push('op een gratis sitebouwer draait');
  if(/geen https/.test(h))o.push('geen beveiligd slotje heeft');
  if(/bijna lege/.test(h))o.push('bijna leeg is');
  return o.slice(0,2)}
function leadIsNew(x){return !!(x.nieuw||x.bron==='KBO'||/Nieuw bedrijf/.test(x.cat||''))}
function priceWeb(){return priceOf(/^website op maat/i,'€279')}
function priceSeo(){return priceOf(/^seo-start/i,'€89')}

function waMsg(x){var naam=x.naam||x.name||'jullie zaak';var vn=leadFirstName(x);var hi=vn?'Hallo '+vn+'!':pick(['Hallo!','Dag!','Hey!'],naam);
  var seg=(typeof dealSeg==='function')?dealSeg(x):'web';var stad=leadCity(x);
  if(seg==='it'){var is=itIssues(x);
    return hi+' Ik ben Giannis van Marleo uit Nevele. Ik help bedrijven'+(stad?' in de buurt van '+stad:' in de regio')+' met hun IT en beveiliging.\n\n'+
      'Ik deed een korte, publieke check op '+naam+(is.length?' en zag dat '+is[0]+'.':' en zag een paar dingen aan jullie beveiliging die beter kunnen.')+' Dat kan misbruikt worden voor phishing in jullie naam, maar het is vlot op te lossen.\n\n'+
      'Zal ik je het korte overzicht gratis doorsturen? Dan zie je zelf wat er speelt.\n\nGroeten,\nGiannis · Marleo';}
  var ben=leadBenefit(x);
  if(leadIsNew(x)){
    return hi+' Proficiat met de start van '+naam+'! 🎉\n\nIk ben Giannis van Marleo uit Nevele. Ik help nieuwe zaken'+(stad?' in '+stad+' en omgeving':' in de regio')+' met een eerste website, zodat klanten jullie vanaf dag één vinden.\n\n'+
      'Een site waar '+ben+': dat maak ik voor '+priceWeb()+' (excl. btw), eenmalig. Geen abonnement, geen verborgen kosten.\n\n'+
      'Zal ik gratis een voorbeeld maken voor '+naam+'? Dan zie je eerst hoe het eruitziet.\n\nGroeten,\nGiannis · Marleo';}
  var s=leadSituation(x);var rev=leadReviewLine(x);var iss=leadSiteIssues(x);
  if(/niet op google-profiel/.test(leadHay(x)))rev+='Wat me opviel: jullie website staat niet op jullie Google-profiel, dus wie jullie via Google Maps vindt, ziet ze niet. Dat zet ik voor '+priceOf(/bedrijfsprofiel/i,'\u20ac49')+' in orde. ';
  var obs={
    geen:'Ik zocht '+naam+' op Google en vond geen eigen website. Wie jullie zoekt, komt nu enkel op Maps of Facebook terecht.',
    social:'Ik zie dat '+naam+' vooral via Facebook werkt. Niet iedereen zit op Facebook, en op Google worden jullie zo minder gevonden.',
    kapot:'Ik wou jullie website openen, maar die laadt niet (goed). Wie erop klikt, haakt meteen af.',
    oud:'Ik bekeek jullie website en zag dat ze '+(iss.length?iss.join(' en '):'wat verouderd is')+'. Meer dan de helft van je bezoekers kijkt op gsm, dus daar verlies je klanten.',
    ok:'Ik bekeek jullie website, die ziet er al goed uit. Met een paar kleine aanpassingen haal je er nog meer aanvragen uit.'
  }[s];
  if(rev&&s==='geen')obs='Maar een eigen website vond ik niet: wie jullie zoekt, komt nu enkel op Google Maps of Facebook terecht.';
  var prijs=s==='ok'?'Beter gevonden worden op Google kan al vanaf '+priceSeo()+', en een volledig nieuwe site kost '+priceWeb()+' (excl. btw), allebei eenmalig.':
    'Een nieuwe site waar '+ben+', maak ik voor '+priceWeb()+' (excl. btw), eenmalig. Geen abonnement, geen verborgen kosten.';
  return hi+' Ik ben Giannis van Marleo uit Nevele, ik maak websites voor zelfstandigen en kleine zaken'+(stad?' in de buurt van '+stad:'')+'.\n\n'+rev+obs+'\n\n'+prijs+'\n\n'+
    'Zal ik gratis een voorbeeld maken voor '+naam+'? Dan zie je eerst hoe het eruitziet, zonder verplichtingen.\n\nGroeten,\nGiannis · Marleo';
}
function mailMsg(x){var naam=x.naam||x.name||'jullie zaak';var vn=leadFirstName(x);var groet=vn?'Dag '+vn+',':'Dag,';
  var seg=(typeof dealSeg==='function')?dealSeg(x):'web';var stad=leadCity(x);
  var tel=((typeof coCfg==='function'?coCfg().phone:'')||'+32 456 92 00 25');
  var sign='\n\nMet vriendelijke groeten,\n\nGiannis Baert\nMarleo – websites & IT\n'+tel+' · giannis@marleo.tech\nmarleo.tech';
  if(seg==='it'){var is=itIssues(x);var dom=(x.info&&x.info.domein)||naam;
    return {subject:'Iets opgevallen bij '+dom,
      body:groet+'\n\nIk ben Giannis van Marleo uit Nevele. Ik help bedrijven'+(stad?' rond '+stad:' in de regio')+' met hun IT en beveiliging.\n\n'+
        'Bij een korte, publieke check van '+dom+' viel me dit op:\n'+(is.length?is.slice(0,3).map(function(i){return '• '+i}).join('\n'):'• een paar basisinstellingen die vaak vergeten worden')+'\n\n'+
        'Concreet betekent dat: iemand kan vrij makkelijk mails versturen die van jullie lijken te komen, bijvoorbeeld een valse factuur naar een klant. Dat is snel en zonder gedoe op te lossen.\n\n'+
        'Zal ik u het volledige overzicht gratis doorsturen? Of bellen we even 10 minuten, wanneer het u past.'+sign};}
  var ben=leadBenefit(x);
  if(leadIsNew(x)){
    return {subject:'Proficiat met de start van '+naam+'!',
      body:groet+'\n\nProficiat met de start van '+naam+'! Ik ben Giannis van Marleo uit Nevele en ik help nieuwe zaken'+(stad?' in '+stad+' en omgeving':' in de regio')+' met hun eerste website.\n\n'+
        'Zo vinden klanten jullie vanaf dag één op Google, en kunnen ze '+ben.replace(/^(klanten|mensen|je) /,'')+'.\n\n'+
        'Wat het kost: een website op maat kost bij mij '+priceWeb()+' (excl. btw), eenmalig. Geen abonnement, geen verborgen kosten. Wil je ook meteen goed scoren op Google, dan start een SEO-pakket bij '+priceSeo()+'.\n\n'+
        'Zal ik gratis een voorbeeld maken voor '+naam+'? Antwoorden op deze mail volstaat.'+sign};}
  var s=leadSituation(x);var rev=leadReviewLine(x);var iss=leadSiteIssues(x);
  if(/niet op google-profiel/.test(leadHay(x)))rev+='Wat me opviel: jullie website staat niet op jullie Google-profiel. Wie jullie via Google Maps vindt, ziet ze dus niet, en dat kost aanvragen. ';
  var onderwerp={geen:'Een website voor '+naam+'?',social:naam+' enkel op Facebook?',kapot:'De website van '+naam+' laadt niet',oud:'Een frissere website voor '+naam+'?',ok:'Een tip voor de website van '+naam}[s];
  var obs={
    geen:'Ik zocht '+naam+' op Google, maar vond geen eigen website. Wie jullie zoekt, komt nu enkel op Google Maps of Facebook terecht, en daar zie je niet wat jullie allemaal doen.',
    social:'Ik zie dat '+naam+' vandaag vooral via Facebook werkt. Niet iedereen zit op Facebook, en op Google worden jullie zo minder gevonden dan zaken met een eigen site.',
    kapot:'Ik wou jullie website openen, maar die laadt niet (goed). Wie erop klikt, haakt meteen af, en dat zijn net de mensen die al interesse hadden.',
    oud:'Ik bekeek jullie website en zag dat ze '+(iss.length?iss.join(' en '):'wat verouderd is')+'. Meer dan de helft van je bezoekers kijkt op gsm, dus daar gaan klanten verloren.',
    ok:'Ik bekeek jullie website: die ziet er al goed uit. Met een paar gerichte aanpassingen (snelheid, gsm, vindbaarheid op Google) haal je er nog meer aanvragen uit.'
  }[s];
  if(rev&&s==='geen')obs='Maar een eigen website vond ik niet: wie jullie zoekt, komt nu enkel op Google Maps of Facebook terecht, en daar zie je niet wat jullie allemaal doen.';
  return {subject:onderwerp,
    body:groet+'\n\nIk ben Giannis van Marleo uit Nevele. Ik maak websites voor zelfstandigen en kleine zaken'+(stad?' in de buurt van '+stad:'')+'.\n\n'+rev+obs+'\n\n'+
      'Wat ik voorstel: een site waar '+ben+'. Die kost bij mij '+priceWeb()+' (excl. btw), eenmalig, zonder abonnement of verborgen kosten.'+(s==='ok'?' Wil je enkel beter gevonden worden, dan start een SEO-pakket bij '+priceSeo()+'.':'')+'\n\n'+
      'Ik maak gerust eerst een gratis voorbeeld voor '+naam+', zodat je ziet hoe het eruitziet. Antwoorden op deze mail volstaat.'+sign};
}

/* bestaande functies vervangen door de persoonlijke versie */
MSG_TPL=function(d){return waMsg(d)};
itPitch=function(l){return mailMsg(l).body};
if(typeof dealWa==='function')dealWa=function(d){return 'https://wa.me/'+telDigits(d.tel)+'?text='+encodeURIComponent(waMsg(d))};
if(typeof dealMail==='function')dealMail=function(d){var m=mailMsg(d);return 'mailto:'+encodeURIComponent(d.email||'')+'?subject='+encodeURIComponent(m.subject)+'&body='+encodeURIComponent(m.body)};
/* lfWa en lfCopyPitch: persoonlijk, met segment/situatie */
if(typeof lfWa==='function')lfWa=function(i){var l=LEADS[i];if(!l||!l.tel){toast('Geen telefoonnummer',true);return}l.mode=LFMODE;window.open('https://wa.me/'+telDigits(l.tel)+'?text='+encodeURIComponent(waMsg(l)));if(!lfIsKnown(l))lfAdd(i,true).then(rLeads)};
lfCopyPitch=function(i){var l=LEADS[i];l.mode=LFMODE;var txt=(LFMODE==='it')?mailMsg(l).body:waMsg(l);navigator.clipboard.writeText(txt).then(function(){toast('Bericht gekopieerd, plak het in mail, WhatsApp of LinkedIn');if(!lfIsKnown(l))lfAdd(i,true).then(rLeads)})};

/* in de dealfiche: knop om het persoonlijke bericht te kopiëren/mailen */
(function(){if(typeof vDeal!=='function')return;var _vDeal=vDeal;vDeal=function(id){_vDeal(id);var d=DATA.deals.find(function(x){return x.id===id});if(!d)return;var f=document.getElementById('mFoot');if(f&&!f.querySelector('.pmsgbtn'))f.insertAdjacentHTML('afterbegin','<button class="btn sm subtle pmsgbtn" onclick="copyLeadMsg(\''+id+'\')">📝 Persoonlijk bericht</button>')}})();
function copyLeadMsg(id){var d=DATA.deals.find(function(x){return x.id===id});if(!d)return;var seg=(typeof dealSeg==='function')?dealSeg(d):'web';
  if(seg==='it'){var m=mailMsg(d);navigator.clipboard.writeText('Onderwerp: '+m.subject+'\n\n'+m.body).then(function(){toast('Persoonlijke e-mail gekopieerd')})}
  else{navigator.clipboard.writeText(waMsg(d)).then(function(){toast('Persoonlijk WhatsApp-bericht gekopieerd')})}}


/* ===================================================================
   BEZOEKERS-ANALYTICS: privacyvriendelijke teller per klantensite
   =================================================================== */
var AN={key:null,rows:null,period:30,host:'',loaded:false};
async function anKey(){if(AN.key)return AN.key;if(!sb||!CLOUD.uid)return '';var r=await sb.from('analytics_keys').select('key').eq('user_id',CLOUD.uid).maybeSingle();AN.key=(r.data&&r.data.key)||'';return AN.key}
function anSnippet(k){return '<script defer src="https://ufzwdhbrmycjtlewstaw.supabase.co/functions/v1/track?k='+k+'"><\/script>'}
async function anLoad(){if(!sb||!CLOUD.uid)return[];var since=new Date(Date.now()-90*864e5).toISOString();
  var r=await sb.from('analytics_hits').select('host,path,ref,vid,device,country,ts').gte('ts',since).order('ts',{ascending:false}).limit(8000);
  AN.rows=r.data||[];AN.loaded=true;return AN.rows}
function anHosts(){var h={};(AN.rows||[]).forEach(function(x){if(x.host)h[x.host]=(h[x.host]||0)+1});return Object.keys(h).sort(function(a,b){return h[b]-h[a]})}
function anAgg(rows){
  var pv=rows.length,uniq={},pages={},refs={},dev={},days={},hours={},countries={};
  rows.forEach(function(x){uniq[x.vid]=1;pages[x.path||'/']=(pages[x.path||'/']||0)+1;
    var rf=x.ref||'rechtstreeks';refs[rf]=(refs[rf]||0)+1;
    dev[x.device||'?']=(dev[x.device||'?']||0)+1;
    var d=String(x.ts).slice(0,10);days[d]=(days[d]||0)+1;
    var hr=new Date(x.ts).getHours();hours[hr]=(hours[hr]||0)+1;
    if(x.country)countries[x.country]=(countries[x.country]||0)+1;
  });
  return {pv:pv,uniq:Object.keys(uniq).length,pages:pages,refs:refs,dev:dev,days:days,hours:hours,countries:countries};
}
function anTop(obj,n){return Object.keys(obj).map(function(k){return [k,obj[k]]}).sort(function(a,b){return b[1]-a[1]}).slice(0,n||6)}
function anBar(list,total,color){total=total||Math.max.apply(null,list.map(function(x){return x[1]}).concat([1]));
  return list.map(function(x){var pct=Math.round(100*x[1]/total);return '<div style="display:flex;align-items:center;gap:8px;margin:4px 0"><div style="flex:1;min-width:0"><div style="font-size:.82rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(x[0])+'</div><div style="height:6px;background:var(--track);border-radius:3px;overflow:hidden;margin-top:2px"><div style="height:100%;width:'+pct+'%;background:'+(color||'#7C3AED')+'"></div></div></div><b style="font-size:.85rem;width:44px;text-align:right">'+x[1]+'</b></div>'}).join('')}
async function rAnalytics(){
  main().innerHTML='<div class="topbar"><div><h2>Bezoekers</h2><div class="sub">Privacyvriendelijke bezoekersteller – geen cookies, geen banner nodig</div></div><div style="display:flex;gap:8px"><button class="btn subtle" onclick="anSnippetShow()">📋 Tracking-code</button><button class="btn subtle" onclick="AN.rows=null;rAnalytics()">↻ Vernieuwen</button></div></div><div id="an_box" class="panelbox"><span class="hint">Laden…</span></div>';
  await anKey();if(!AN.rows)await anLoad();
  var hosts=anHosts();
  if(!hosts.length){document.getElementById('an_box').innerHTML='<div class="empty"><span class="big">📊</span>Nog geen bezoekers geregistreerd.<br><div class="hint" style="margin:10px 0">Plak de tracking-code in je klantensites, dan verschijnen hier de bezoekers.</div><button class="btn" onclick="anSnippetShow()">📋 Toon tracking-code</button></div>';return}
  if(!AN.host||hosts.indexOf(AN.host)<0)AN.host=hosts[0];
  var since=Date.now()-AN.period*864e5;
  var rows=AN.rows.filter(function(x){return x.host===AN.host&&new Date(x.ts).getTime()>=since});
  var a=anAgg(rows);
  var siteOpts=hosts.map(function(h){return '<option value="'+esc(h)+'" '+(h===AN.host?'selected':'')+'>'+esc(h)+'</option>'}).join('');
  var perTabs=[[1,'Vandaag'],[7,'7 dagen'],[30,'30 dagen'],[90,'90 dagen']].map(function(p){return '<button class="tab'+(AN.period===p[0]?' active':'')+'" onclick="AN.period='+p[0]+';rAnalytics()">'+p[1]+'</button>'}).join('');
  // dag-grafiek
  var dayList=[];for(var i=Math.min(AN.period,30)-1;i>=0;i--){var d=new Date(Date.now()-i*864e5).toISOString().slice(0,10);dayList.push([d,a.days[d]||0])}
  var maxDay=Math.max.apply(null,dayList.map(function(x){return x[1]}).concat([1]));
  var dayBars=dayList.map(function(x){var h=Math.round(100*x[1]/maxDay);return '<div title="'+x[0]+': '+x[1]+' weergaven" style="flex:1;min-width:4px;display:flex;flex-direction:column;justify-content:flex-end;height:80px"><div style="background:#7C3AED;border-radius:3px 3px 0 0;height:'+Math.max(h,x[1]?6:0)+'%"></div></div>'}).join('');
  // uren
  var hourMax=Math.max.apply(null,Object.keys(a.hours).map(function(k){return a.hours[k]}).concat([1]));
  var hourBars='';for(var hh=0;hh<24;hh++){var v=a.hours[hh]||0;hourBars+='<div title="'+hh+'u: '+v+'" style="flex:1;display:flex;flex-direction:column;justify-content:flex-end;height:50px"><div style="background:#60A5FA;border-radius:2px 2px 0 0;height:'+Math.max(Math.round(100*v/hourMax),v?8:0)+'%"></div></div>'}
  var box=document.getElementById('an_box');if(!box)return;
  box.outerHTML=
  '<div class="frow" style="grid-template-columns:1fr auto;align-items:end;margin-bottom:14px"><div class="fgroup" style="margin:0;max-width:340px"><label>Website</label><select onchange="AN.host=this.value;rAnalytics()">'+siteOpts+'</select></div></div>'+
  '<div class="tabs" style="margin-bottom:14px">'+perTabs+'</div>'+
  '<div class="stats" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px;margin-bottom:16px">'+
    '<div class="statcard panelbox" style="padding:16px"><div class="hint">Bezoekers</div><div style="font-family:var(--disp);font-size:1.8rem;font-weight:700">'+a.uniq+'</div></div>'+
    '<div class="statcard panelbox" style="padding:16px"><div class="hint">Paginaweergaven</div><div style="font-family:var(--disp);font-size:1.8rem;font-weight:700">'+a.pv+'</div></div>'+
    '<div class="statcard panelbox" style="padding:16px"><div class="hint">Weergaven/bezoeker</div><div style="font-family:var(--disp);font-size:1.8rem;font-weight:700">'+(a.uniq?(a.pv/a.uniq).toFixed(1):'0')+'</div></div>'+
    '<div class="statcard panelbox" style="padding:16px"><div class="hint">Mobiel</div><div style="font-family:var(--disp);font-size:1.8rem;font-weight:700">'+(a.pv?Math.round(100*(a.dev['mobiel']||0)/a.pv):0)+'%</div></div>'+
  '</div>'+
  '<div class="panelbox" style="margin-bottom:16px"><h3>Bezoek per dag</h3><div style="display:flex;gap:2px;align-items:flex-end;margin-top:10px">'+dayBars+'</div></div>'+
  '<div class="two-col" style="display:grid;grid-template-columns:1fr 1fr;gap:16px">'+
    '<div class="panelbox"><h3>Populairste pagina\'s</h3>'+anBar(anTop(a.pages,7),null,'#7C3AED')+'</div>'+
    '<div class="panelbox"><h3>Waar komen ze vandaan</h3>'+anBar(anTop(a.refs,7),null,'#60A5FA')+'</div>'+
    '<div class="panelbox"><h3>Toestel</h3>'+anBar(anTop(a.dev,4),a.pv,'#059669')+'</div>'+
    '<div class="panelbox"><h3>Op welke uren</h3><div style="display:flex;gap:2px;align-items:flex-end;margin-top:10px">'+hourBars+'</div><div style="display:flex;justify-content:space-between;font-size:.65rem;color:var(--muted);margin-top:4px"><span>0u</span><span>6u</span><span>12u</span><span>18u</span><span>23u</span></div></div>'+
  '</div>';
}
function anSnippetShow(){var k=AN.key||'';
  openM('📋 Tracking-code',
    '<div class="hint" style="margin-bottom:10px">Plak dit één regeltje in de website van je klant, net vóór <code>&lt;/body&gt;</code>. Werkt op elke site. Geen cookies, geen toestemming nodig. Binnen enkele minuten verschijnen de bezoekers hier.</div>'+
    '<div class="fgroup"><label>Jouw tracking-code</label><textarea readonly onclick="this.select()" style="font-family:monospace;font-size:.78rem;min-height:70px">'+esc(anSnippet(k))+'</textarea></div>'+
    '<div class="hint">Sites die je maakt met de CRM-demo krijgen dit automatisch als je wil – vraag het me gerust. Tip: voeg de site ook toe bij <b>Websites</b> zodat je meteen ziet of ze online staat.</div>',
    '<button class="btn subtle" onclick="closeM()">Sluiten</button><button class="btn" onclick="navigator.clipboard.writeText(anSnippet(AN.key||\'\'));toast(\'Gekopieerd\')">📋 Kopieer</button>',true);
}
/* menu + route */
(function(){var i=MENU_ADMIN.findIndex(function(m){return m[0]==='monitor'});if(i<0)i=MENU_ADMIN.length-2;MENU_ADMIN.splice(i+1,0,['analytics','Bezoekers',IC.rep]);
  var _go=go;go=function(v){if(v==='analytics'){VIEW=v;document.querySelectorAll('#navmenu button').forEach(function(b){b.classList.toggle('active',b.dataset.v===v)});rAnalytics();window.scrollTo(0,0);return}_go(v)}})();



/* ===== Leadfinder: mail sturen vanuit een lead ===== */
function lfMail(i){var l=LEADS[i];if(!l)return;l.mode=LFMODE;var m=mailMsg(l);
  var open=function(){var d=DATA.deals.find(function(x){return (x.naam||'').toLowerCase()===(l.naam||'').toLowerCase()});
    if(typeof mMail==='function')mMail({to:l.email||'',subject:m.subject,text:m.body,dealId:d?d.id:''});
    else{window.open('mailto:'+encodeURIComponent(l.email||'')+'?subject='+encodeURIComponent(m.subject)+'&body='+encodeURIComponent(m.body))}};
  if(!lfIsKnown(l)){lfAdd(i,true).then(function(){rLeads();open()})}else open()}

/* ===================================================================
   STATISTIEKEN: alles wat je gedaan hebt, in één overzicht
   =================================================================== */
var STATPER=365;
function statBar(list,color,total){total=total||Math.max.apply(null,list.map(function(x){return x[1]}).concat([1]));
  return list.map(function(x){var pct=total?Math.round(100*x[1]/total):0;return '<div style="display:flex;align-items:center;gap:8px;margin:5px 0"><div style="flex:1;min-width:0"><div style="font-size:.85rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(x[0])+'</div><div style="height:7px;background:var(--track);border-radius:4px;overflow:hidden;margin-top:3px"><div style="height:100%;width:'+pct+'%;background:'+(color||'#7C3AED')+'"></div></div></div><b style="font-size:.9rem;width:52px;text-align:right">'+(typeof x[1]==='number'&&x[2]!=='n'?x[1]:x[1])+'</b></div>'}).join('')}
function statCard(label,val,sub,color){return '<div class="panelbox" style="padding:16px"><div class="hint">'+label+'</div><div style="font-family:var(--disp);font-size:1.7rem;font-weight:700;'+(color?'color:'+color:'')+'">'+val+'</div>'+(sub?'<div class="hint" style="margin-top:2px">'+sub+'</div>':'')+'</div>'}
function rStats(){
  var now=Date.now(),since=now-STATPER*864e5,yr=new Date().getFullYear();
  var D=DATA;
  // ---- deals / leads ----
  var deals=D.deals||[];
  var won=deals.filter(function(d){return d.stage==='gewonnen'}),lost=deals.filter(function(d){return d.stage==='verloren'});
  var open=deals.filter(function(d){return d.stage!=='gewonnen'&&d.stage!=='verloren'});
  var conv=(won.length+lost.length)?Math.round(100*won.length/(won.length+lost.length)):0;
  var pipeV=open.reduce(function(s,d){return s+Number(d.value||0)},0);
  var wonV=won.reduce(function(s,d){return s+Number(d.value||0)},0);
  var viaLead=deals.filter(function(d){return (d.log||[]).some(function(l){return /Leadfinder/i.test(l.txt)})}).length;
  var viaWeb=deals.filter(function(d){return d.kanaal==='Website'||d.webId}).length;
  // segment
  var segW=deals.filter(function(d){return (typeof dealSeg==='function'?dealSeg(d):'web')==='web'}),segI=deals.filter(function(d){return (typeof dealSeg==='function'?dealSeg(d):'web')==='it'});
  // ---- facturen / omzet ----
  var invs=(D.invoices||[]).filter(function(i){return i.type!=='offerte'});
  var betaald=invs.filter(function(i){return i.status==='betaald'});
  var omzetJaar=0,omzetTot=0,openBedrag=0;
  invs.forEach(function(i){if(i.status==='concept')return;var t=invSub(i);omzetTot+=t;if(i.date&&new Date(i.date).getFullYear()===yr)omzetJaar+=t;if(invStatus(i)!=='betaald')openBedrag+=invTot(i)});
  var offs=(D.invoices||[]).filter(function(i){return i.type==='offerte'});
  // gemiddelde betaaltermijn
  var days=[];betaald.forEach(function(i){if(i.date&&i.paidDate){var dd=(new Date(i.paidDate)-new Date(i.date))/864e5;if(dd>=0&&dd<400)days.push(dd)}});
  var gemBetaal=days.length?Math.round(days.reduce(function(a,b){return a+b},0)/days.length):null;
  // maand-omzet (12 mnd)
  var mnd={};for(var mi=11;mi>=0;mi--){var dt=new Date();dt.setMonth(dt.getMonth()-mi);mnd[dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0')]=0}
  invs.forEach(function(i){if(i.status==='concept'||!i.date)return;var k=i.date.slice(0,7);if(k in mnd)mnd[k]+=invSub(i)});
  var mndArr=Object.keys(mnd).map(function(k){return[k,mnd[k]]});var maxMnd=Math.max.apply(null,mndArr.map(function(x){return x[1]}).concat([1]));
  // ---- klanten ----
  var custs=D.customers||[];var custW=custs.filter(function(c){return (typeof custSeg==='function'?custSeg(c):'web')==='web'}).length,custI=custs.length-custW;
  // ---- taken ----
  var tasks=D.tasks||[];var tKlaar=tasks.filter(function(t){return t.done}).length,tOpen=tasks.length-tKlaar;
  // ---- berichten ----
  var comms=D.comms||[];var cMail=comms.filter(function(m){return m.type==='mail'}).length,cWa=comms.filter(function(m){return m.type==='wa'}).length;
  // ---- websites/monitor ----
  var sites=(D.monitor||[]).length;
  // ---- activiteit per week (laatste 8 wkn) ----
  var acts=D.activity||[];
  main().innerHTML=
  '<div class="topbar"><div><h2>Statistieken</h2><div class="sub">Alles wat je met Marleo gedaan hebt, in cijfers</div></div></div>'+
  // hoofd-kpi's
  '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:8px">'+
    statCard('Omzet dit jaar',eur(omzetJaar),'excl. btw','#4ADE80')+
    statCard('Openstaand',eur(openBedrag),(invs.filter(function(i){return invStatus(i)!=='betaald'&&i.status!=='concept'}).length)+' facturen','#FBBF24')+
    statCard('Gewonnen klanten',won.length,eur(wonV)+' waarde')+
    statCard('Conversie',conv+'%',won.length+' gewonnen / '+lost.length+' verloren')+
  '</div>'+
  '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:18px">'+
    statCard('Open pipeline',eur(pipeV),open.length+' deals')+
    statCard('Leads gevonden',viaLead,'via Leadfinder')+
    statCard('Website-aanvragen',viaWeb,'via je site')+
    statCard('Verstuurde offertes',offs.length,offs.filter(function(o){return o.status==='aanvaard'}).length+' aanvaard')+
  '</div>'+
  // omzet per maand
  '<div class="panelbox" style="margin-bottom:16px"><h3>Omzet per maand (12 mnd)</h3><div style="display:flex;gap:4px;align-items:flex-end;height:120px;margin-top:12px">'+
    mndArr.map(function(x){var h=Math.round(100*x[1]/maxMnd);return '<div style="flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:4px"><div title="'+eur(x[1])+'" style="width:100%;background:linear-gradient(180deg,#7C3AED,#60A5FA);border-radius:4px 4px 0 0;height:'+Math.max(h,x[1]?4:0)+'%"></div><span style="font-size:.6rem;color:var(--muted)">'+x[0].slice(5)+'</span></div>'}).join('')+
  '</div></div>'+
  // twee kolommen: pipeline per fase + segment
  '<div class="two-col" style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px">'+
    '<div class="panelbox"><h3>Pipeline per fase</h3>'+statBar(STAGES.map(function(st){return [st[1],deals.filter(function(d){return d.stage===st[0]}).length]}).filter(function(x){return x[1]>0}),'#7C3AED')+'</div>'+
    '<div class="panelbox"><h3>Website-klanten vs IT & bedrijven</h3>'+
      statBar([['🌐 Website-klanten',segW.length],['🛡️ IT & bedrijven',segI.length]],'#60A5FA')+
      '<div class="hint" style="margin-top:8px">Klanten: '+custW+' website · '+custI+' IT</div></div>'+
  '</div>'+
  // activiteitscijfers
  '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:16px">'+
    statCard('Facturen verstuurd',invs.length,betaald.length+' betaald')+
    statCard('Gem. factuurbedrag',eur(invs.length?omzetTot/invs.length:0),'')+
    statCard('Gem. betaaltermijn',gemBetaal!==null?gemBetaal+' dagen':'–','tot betaling')+
    statCard('Berichten verstuurd',cMail+cWa,cMail+' mail · '+cWa+' WhatsApp')+
    statCard('Taken afgewerkt',tKlaar,tOpen+' nog open')+
    statCard('Websites bewaakt',sites,'uptime-monitor')+
  '</div>'+
  // recente activiteit
  '<div class="panelbox"><h3>Recente activiteit</h3>'+(acts.length?'<ul class="activity">'+acts.slice(0,15).map(function(a){return '<li><span class="dot"></span><div>'+esc(a.txt)+'<time>'+new Date(a.t).toLocaleString('nl-BE')+'</time></div></li>'}).join('')+'</ul>':'<div class="empty">Nog geen activiteit</div>')+'</div>';
}
/* menu + route */
(function(){var i=MENU_ADMIN.findIndex(function(m){return m[0]==='reports'});if(i<0)i=1;MENU_ADMIN.splice(i,0,['stats','Statistieken',IC.rep]);
  var _go=go;go=function(v){if(v==='stats'){VIEW=v;document.querySelectorAll('#navmenu button').forEach(function(b){b.classList.toggle('active',b.dataset.v===v)});rStats();window.scrollTo(0,0);return}_go(v)};
  if(typeof buildMenu==='function'&&document.getElementById('navmenu')&&document.getElementById('navmenu').children.length)buildMenu()})();



/* ===================================================================
   NIEUWE BEDRIJVEN: pas gestarte ondernemingen importeren (KBO Open Data)
   en filteren per provincie / sector, klaar om te contacteren.
   =================================================================== */
if(!DATA.newco)DATA.newco=[];
var NCFILT={prov:'',sector:'',per:365,status:'nieuw',q:''};

/* provincie uit postcode */
function zipProv(z){z=parseInt(z,10)||0;
  if(z>=1000&&z<=1299)return 'Brussel';
  if(z>=1300&&z<=1499)return 'Waals-Brabant';
  if((z>=1500&&z<=1999)||(z>=3000&&z<=3499))return 'Vlaams-Brabant';
  if(z>=2000&&z<=2999)return 'Antwerpen';
  if(z>=3500&&z<=3999)return 'Limburg';
  if(z>=4000&&z<=4999)return 'Luik';
  if(z>=5000&&z<=5999)return 'Namen';
  if((z>=6000&&z<=6599)||(z>=7000&&z<=7999))return 'Henegouwen';
  if(z>=6600&&z<=6999)return 'Luxemburg';
  if(z>=8000&&z<=8999)return 'West-Vlaanderen';
  if(z>=9000&&z<=9999)return 'Oost-Vlaanderen';
  return '';}
var PROVS=['Oost-Vlaanderen','West-Vlaanderen','Antwerpen','Vlaams-Brabant','Limburg','Brussel','Waals-Brabant','Luik','Henegouwen','Namen','Luxemburg'];
/* NACE-hoofdsector uit code */
function naceSector(code){var n=parseInt(String(code||'').slice(0,2),10)||0;
  if(n>=1&&n<=3)return 'Landbouw';if(n>=5&&n<=9)return 'Delfstoffen';if(n>=10&&n<=33)return 'Industrie/productie';
  if(n===35)return 'Energie';if(n>=36&&n<=39)return 'Water/afval';if(n>=41&&n<=43)return 'Bouw';
  if(n>=45&&n<=47)return 'Handel';if(n>=49&&n<=53)return 'Transport';if(n>=55&&n<=56)return 'Horeca';
  if(n>=58&&n<=63)return 'IT/media';if(n>=64&&n<=66)return 'Financieel';if(n===68)return 'Vastgoed';
  if(n>=69&&n<=75)return 'Vrije beroepen/advies';if(n>=77&&n<=82)return 'Zakelijke diensten';if(n===84)return 'Overheid';
  if(n===85)return 'Onderwijs';if(n>=86&&n<=88)return 'Gezondheid/welzijn';if(n>=90&&n<=93)return 'Cultuur/sport';
  if(n>=94&&n<=96)return 'Persoonlijke diensten';return 'Overig';}
var NC_SECTORS=['Handel','Horeca','Bouw','Vrije beroepen/advies','Zakelijke diensten','IT/media','Transport','Industrie/productie','Gezondheid/welzijn','Persoonlijke diensten','Vastgoed','Cultuur/sport','Overig'];
function fmtVat(v){v=String(v||'').replace(/[^0-9]/g,'');if(v.length===9)v='0'+v;if(v.length!==10)return v;return 'BE '+v.slice(0,4)+'.'+v.slice(4,7)+'.'+v.slice(7)}

/* ---- CSV helper (sniff , of ;) ---- */
function csvParse(txt){txt=txt.replace(/^﻿/,'');var lines=txt.split(/\r?\n/).filter(function(l){return l.length});if(!lines.length)return[];
  var delim=(lines[0].split(';').length>lines[0].split(',').length)?';':',';
  function row(l){var out=[],cur='',q=false;for(var i=0;i<l.length;i++){var c=l[i];if(q){if(c==='"'){if(l[i+1]==='"'){cur+='"';i++}else q=false}else cur+=c}else{if(c==='"')q=true;else if(c===delim){out.push(cur);cur=''}else cur+=c}}out.push(cur);return out}
  var head=row(lines[0]).map(function(h){return h.trim()});var res=[];
  for(var i=1;i<lines.length;i++){var r=row(lines[i]);var o={};head.forEach(function(h,j){o[h]=(r[j]||'').trim()});res.push(o)}
  return res;}
function kboDate(s){s=String(s||'').trim();var m=/^(\d{2})-(\d{2})-(\d{4})$/.exec(s);if(m)return m[3]+'-'+m[2]+'-'+m[1];m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s);return m?m[0]:''}

/* ---- minimale ZIP-uitpakker (DecompressionStream, geen externe lib) ---- */
async function unzip(buf){var dv=new DataView(buf),td=new TextDecoder();var files={};
  // zoek End Of Central Directory
  var eocd=-1;for(var i=buf.byteLength-22;i>=0&&i>buf.byteLength-22-65536;i--){if(dv.getUint32(i,true)===0x06054b50){eocd=i;break}}
  if(eocd<0)throw new Error('geen geldig zip-bestand');
  var cnt=dv.getUint16(eocd+10,true),off=dv.getUint32(eocd+16,true),p=off;
  for(var k=0;k<cnt;k++){if(dv.getUint32(p,true)!==0x02014b50)break;
    var method=dv.getUint16(p+10,true),csize=dv.getUint32(p+20,true),nlen=dv.getUint16(p+28,true),elen=dv.getUint16(p+30,true),clen=dv.getUint16(p+32,true),lho=dv.getUint32(p+42,true);
    var name=td.decode(new Uint8Array(buf,p+46,nlen));
    // lokale header
    var lnlen=dv.getUint16(lho+26,true),lelen=dv.getUint16(lho+28,true),dstart=lho+30+lnlen+lelen;
    var comp=new Uint8Array(buf,dstart,csize);
    if(/\.csv$/i.test(name)){files[name.split('/').pop()]={method:method,data:comp}}
    p+=46+nlen+elen+clen;
  }
  var out={};
  for(var fn in files){var f=files[fn];var bytes;
    if(f.method===0)bytes=f.data;
    else{var ds=new DecompressionStream('deflate-raw');var stream=new Response(f.data).body.pipeThrough(ds);bytes=new Uint8Array(await new Response(stream).arrayBuffer())}
    out[fn]=new TextDecoder('utf-8').decode(bytes);
  }
  return out;}

/* ---- import: KBO-bestanden (csv of zip) verwerken ---- */
function mNewcoImport(){
  openM('🏢 Nieuwe bedrijven importeren (KBO Open Data)',
    '<div class="hint" style="margin-bottom:10px">1. Maak gratis een account op <b>kbopub.economie.fgov.be/kbo-open-data</b>.<br>2. Download het <b>maandelijkse "Update"-bestand</b> (kleiner) of het Full-bestand.<br>3. Sleep hieronder het <b>.zip</b>-bestand – of de losse CSV\'s (enterprise, denomination, address, activity). Ik filter automatisch de <b>pas gestarte</b> ondernemingen.</div>'+
    '<div class="fgroup"><label>KBO-bestand(en)</label><input type="file" id="nc_file" accept=".zip,.csv" multiple></div>'+
    '<div class="frow"><div class="fgroup"><label>Alleen gestart na</label><select id="nc_since"><option value="90">laatste 3 maanden</option><option value="180">laatste 6 maanden</option><option value="365" selected>dit jaar</option><option value="99999">alles in het bestand</option></select></div>'+
    '<div class="fgroup"><label>Provincie</label><select id="nc_impprov"><option value="">heel België</option>'+PROVS.map(function(p){return '<option>'+p+'</option>'}).join('')+'</select></div></div>'+
    '<div id="nc_prog" class="hint"></div>',
    '<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn" id="nc_go" onclick="newcoImport()">Importeren</button>',true);
}
async function newcoImport(){
  var inp=document.getElementById('nc_file');if(!inp.files.length){toast('Kies eerst een bestand',true);return}
  var sinceDays=parseInt(document.getElementById('nc_since').value)||365;var onlyProv=document.getElementById('nc_impprov').value;
  var prog=document.getElementById('nc_prog'),btn=document.getElementById('nc_go');btn.disabled=true;prog.textContent='Bestanden lezen…';
  try{
    var csv={};
    for(var f=0;f<inp.files.length;f++){var file=inp.files[f];
      if(/\.zip$/i.test(file.name)){prog.textContent='Zip uitpakken…';var un=await unzip(await file.arrayBuffer());for(var n in un)csv[n.toLowerCase()]=un[n]}
      else{csv[file.name.toLowerCase()]=await file.text()}
    }
    function find(part){for(var n in csv){if(n.indexOf(part)>=0)return csv[n]}return ''}
    var entTxt=find('enterprise'),denTxt=find('denomination'),addTxt=find('address'),actTxt=find('activity');
    if(!entTxt){throw new Error('Geen enterprise-bestand gevonden. Upload minstens enterprise(.csv) uit de KBO-data.')}
    prog.textContent='Verwerken…';await new Promise(function(r){setTimeout(r,20)});
    var cutoff=new Date(Date.now()-sinceDays*864e5).toISOString().slice(0,10);
    // enterprises filteren op startdatum
    var ents=csvParse(entTxt);var keep={};
    ents.forEach(function(e){var num=e.EnterpriseNumber||e.EntityNumber;var start=kboDate(e.StartDate);if(!num)return;if(sinceDays<99999&&(!start||start<cutoff))return;keep[num.replace(/\D/g,'')]={num:num,start:start,form:e.JuridicalForm||e.TypeOfEnterprise||''}});
    // namen
    var names={};if(denTxt)csvParse(denTxt).forEach(function(d){var num=(d.EntityNumber||'').replace(/\D/g,'');if(!num||!keep[num])return;var t=d.TypeOfDenomination;if(t&&t!=='001'&&names[num])return;if(!names[num]||d.Language==='2')names[num]=d.Denomination});
    // adressen
    var addr={};if(addTxt)csvParse(addTxt).forEach(function(a){var num=(a.EntityNumber||'').replace(/\D/g,'');if(!num||!keep[num]||addr[num])return;addr[num]={zip:a.Zipcode||'',city:a.MunicipalityNL||a.MunicipalityFR||'',street:(a.StreetNL||a.StreetFR||'')+' '+(a.HouseNumber||'')}});
    // activiteit (eerste nace)
    var nace={};if(actTxt)csvParse(actTxt).forEach(function(a){var num=(a.EntityNumber||'').replace(/\D/g,'');if(!num||!keep[num]||nace[num])return;nace[num]=a.NaceCode||''});
    // samenvoegen + dedupe
    var have={};(DATA.newco||[]).forEach(function(x){have[(x.vat||'').replace(/\D/g,'')]=1});
    DATA.deals.forEach(function(d){if(d.vat)have[String(d.vat).replace(/\D/g,'')]=1});
    DATA.customers.forEach(function(c){if(c.vat)have[String(c.vat).replace(/\D/g,'')]=1});
    var added=0,skip=0;
    Object.keys(keep).forEach(function(num){var e=keep[num];var ad=addr[num]||{};var prov=zipProv(ad.zip);
      if(onlyProv&&prov!==onlyProv)return;if(have[num]){skip++;return}
      var nm=names[num]||('Onderneming '+e.num);
      DATA.newco.push({id:nid('nc'),name:nm,vat:fmtVat(e.num),start:e.start,nace:nace[num]||'',sector:naceSector(nace[num]),
        zip:ad.zip||'',city:ad.city||'',street:(ad.street||'').trim(),prov:prov,form:e.form,bron:'KBO',status:'nieuw',added:today()});
      have[num]=1;added++;
    });
    saveData();if(typeof cloudPushChanged==='function')cloudPushChanged();
    closeM();toast('✅ '+added+' nieuwe bedrijven geïmporteerd'+(skip?' ('+skip+' al gekend)':''));go('newco');
  }catch(e){prog.innerHTML='<span style="color:var(--red)">'+esc(e.message)+'</span>';btn.disabled=false}
}

/* ---- scherm ---- */
function rNewco(){
  var list=(DATA.newco||[]).slice();
  var cutoff=new Date(Date.now()-NCFILT.per*864e5).toISOString().slice(0,10);
  var f=list.filter(function(x){
    if(NCFILT.status==='nieuw'&&x.status!=='nieuw')return false;
    if(NCFILT.status==='gecontacteerd'&&x.status!=='gecontacteerd')return false;
    if(NCFILT.prov&&x.prov!==NCFILT.prov)return false;
    if(NCFILT.sector&&x.sector!==NCFILT.sector)return false;
    if(NCFILT.per<9999&&x.start&&x.start<cutoff)return false;
    if(NCFILT.q){var q=NCFILT.q.toLowerCase();if((x.name+' '+x.city+' '+x.vat+' '+x.sector).toLowerCase().indexOf(q)<0)return false}
    return true;
  }).sort(function(a,b){return (b.start||'').localeCompare(a.start||'')});
  var provCounts={};(DATA.newco||[]).forEach(function(x){if(x.status==='nieuw')provCounts[x.prov]=(provCounts[x.prov]||0)+1});
  main().innerHTML=
  '<div class="topbar"><div><h2>Nieuwe bedrijven</h2><div class="sub">Pas gestarte ondernemingen (KBO) – klaar om te contacteren</div></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" onclick="mNewcoImport()">⬆ KBO-bestand importeren</button></div></div>'+
  '<div class="panelbox" style="padding:12px;margin-bottom:14px"><div class="frow3" style="grid-template-columns:1fr 1fr 1fr">'+
    '<div class="fgroup" style="margin:0"><label>Provincie</label><select onchange="NCFILT.prov=this.value;rNewco()"><option value="">Alle provincies</option>'+PROVS.map(function(pv){return '<option value="'+pv+'" '+(NCFILT.prov===pv?'selected':'')+'>'+pv+(provCounts[pv]?' ('+provCounts[pv]+')':'')+'</option>'}).join('')+'</select></div>'+
    '<div class="fgroup" style="margin:0"><label>Sector</label><select onchange="NCFILT.sector=this.value;rNewco()"><option value="">Alle sectoren</option>'+NC_SECTORS.map(function(s){return '<option value="'+s+'" '+(NCFILT.sector===s?'selected':'')+'>'+s+'</option>'}).join('')+'</select></div>'+
    '<div class="fgroup" style="margin:0"><label>Gestart</label><select onchange="NCFILT.per=parseInt(this.value);rNewco()">'+[[30,'laatste maand'],[90,'laatste 3 mnd'],[365,'dit jaar'],[99999,'alles']].map(function(p){return '<option value="'+p[0]+'" '+(NCFILT.per===p[0]?'selected':'')+'>'+p[1]+'</option>'}).join('')+'</select></div>'+
  '</div><div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap"><div class="searchbox" style="flex:1"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg><input placeholder="Zoek naam, gemeente…" value="'+esc(NCFILT.q)+'" oninput="NCFILT.q=this.value;rNewco();this.focus();this.setSelectionRange(this.value.length,this.value.length)"></div>'+
    '<div class="tabs" style="margin:0">'+[['nieuw','Nieuw'],['gecontacteerd','Gecontacteerd'],['alle','Alle']].map(function(s){return '<button class="tab'+(NCFILT.status===s[0]?' active':'')+'" onclick="NCFILT.status=\''+s[0]+'\';rNewco()">'+s[1]+'</button>'}).join('')+'</div></div></div>'+
  (f.length?'<div class="hint" style="margin-bottom:8px">'+f.length+' bedrijven</div><div class="leadgrid">'+f.map(newcoCard).join('')+'</div>'
   :((DATA.newco||[]).length?'<div class="empty"><span class="big">🔍</span>Geen bedrijven met deze filters.</div>'
    :'<div class="empty"><span class="big">🏢</span>Nog geen nieuwe bedrijven.<br><div class="hint" style="margin:10px 0">Importeer het gratis KBO-maandbestand, dan verschijnen hier alle pas gestarte ondernemingen – gefilterd op provincie en sector.</div><button class="btn" onclick="mNewcoImport()">⬆ KBO-bestand importeren</button></div>'));
}
function newcoCard(x){var i="'"+x.id+"'";var adres=[x.street,(x.zip+' '+x.city).trim()].filter(Boolean).join(', ');
  return '<div class="leadcard" style="border-left-color:#7C3AED">'+
    '<div class="lc-top"><div><div class="lc-name">'+esc(x.name)+'</div>'+(adres?'<div class="lc-addr">'+esc(adres)+'</div>':'')+'</div>'+
      (x.start?'<div class="lc-score" style="background:#7C3AED;width:auto;padding:0 10px;font-size:.7rem">'+esc(fmtD(x.start))+'<small>GESTART</small></div>':'')+'</div>'+
    '<div class="lc-flags">'+(x.sector?'<span class="pill concept">'+esc(x.sector)+'</span>':'')+(x.prov?'<span class="pill concept">'+esc(x.prov)+'</span>':'')+(x.form?'<span class="pill normaal">'+esc(x.form)+'</span>':'')+'</div>'+
    '<div class="lc-web"><span class="hint">'+esc(x.vat)+'</span></div>'+
    '<div class="lc-acts">'+
      '<button class="btn sm" onclick="newcoToDeal('+i+')">→ Naar pipeline</button>'+
      '<button class="btn sm subtle" onclick="newcoKbo('+i+')">🔍 Gegevens (KBO)</button>'+
      '<button class="btn sm subtle" onclick="newcoMsg('+i+')">📝 Bericht</button>'+
      (x.status==='gecontacteerd'?'<span class="btn sm subtle" style="cursor:default;color:var(--green)">✓ Gecontacteerd</span>':'<button class="btn sm subtle" onclick="newcoMark('+i+',\'gecontacteerd\')">Gecontacteerd</button>')+
      '<button class="btn sm subtle" onclick="newcoDel('+i+')">🗑 Negeren</button>'+
    '</div></div>';
}
function newcoGet(id){return (DATA.newco||[]).find(function(x){return x.id===id})}
function newcoMark(id,st){var x=newcoGet(id);if(x){x.status=st;saveData();cloudPushChanged&&cloudPushChanged();rNewco()}}
function newcoDel(id){DATA.newco=(DATA.newco||[]).filter(function(x){return x.id!==id});saveData();cloudPushChanged&&cloudPushChanged();rNewco()}
function newcoToDeal(id){var x=newcoGet(id);if(!x)return;
  var d={id:nid('deal'),naam:x.name,tel:'',email:'',plaats:x.city||'',cat:'Nieuw bedrijf · '+(x.sector||''),stage:'nieuw',value:279,segment:'web',vat:x.vat,
    note:'Pas gestart'+(x.start?' op '+fmtD(x.start):'')+'. '+(x.sector||'')+(x.street?'\n'+x.street+', '+x.zip+' '+x.city:''),
    online:'Website nog te controleren',prio:'Normaal',follow:today(),
    log:[{t:Date.now(),txt:'🏢 Uit "Nieuwe bedrijven" (KBO), gestart '+(x.start?fmtD(x.start):'?')}],created:Date.now()};
  DATA.deals.push(d);x.status='gecontacteerd';saveData();cloudPushChanged&&cloudPushChanged();logAct('Nieuw bedrijf naar pipeline: '+x.name);toast('✅ '+x.name+' staat in je pipeline');rNewco();
}
async function newcoKbo(id){var x=newcoGet(id);if(!x)return;toast('Gegevens ophalen bij KBO…');
  try{var r=await sb.functions.invoke('kbo',{body:{vat:x.vat}});var d=r.data||{};if(!d.found){toast('Niets gevonden bij KBO',true);return}
    if(d.street){x.street=d.street;x.zip=d.zip||x.zip;x.city=d.city||x.city;x.prov=zipProv(x.zip)||x.prov}
    saveData();cloudPushChanged&&cloudPushChanged();toast('✅ Gegevens bijgewerkt');rNewco();
  }catch(e){toast('KBO: '+e.message,true)}}
function newcoMsg(id){var x=newcoGet(id);if(!x)return;
  var lead={naam:x.name,nieuw:true,flags:['Geen website'],online:'Geen website',cat:x.sector||'',sector:x.sector||'',city:x.city||'',tel:x.tel||''};
  var wa=(typeof waMsg==='function')?waMsg(lead):('Dag! Giannis hier van Marleo. Proficiat met de start van '+x.name+'! Al een website nodig?');
  var m=(typeof mailMsg==='function')?mailMsg(lead):{subject:'Website voor '+x.name+'?',body:wa};
  openM('📝 Bericht voor '+esc(x.name),
    '<div class="hint" style="margin-bottom:8px">Pas gestart bedrijf – een felicitatie werkt hier goed. Kopieer en stuur via je eigen kanaal.</div>'+
    '<div class="fgroup"><label>WhatsApp / kort</label><textarea readonly onclick="this.select()" style="min-height:120px">'+esc(wa)+'</textarea></div>'+
    '<div class="fgroup"><label>E-mail</label><textarea readonly onclick="this.select()" style="min-height:150px">'+esc('Onderwerp: '+m.subject+'\n\n'+m.body)+'</textarea></div>',
    '<button class="btn subtle" onclick="navigator.clipboard.writeText('+JSON.stringify(wa).replace(/"/g,'&quot;')+');toast(\'WhatsApp-tekst gekopieerd\')">📋 WhatsApp</button><button class="btn" onclick="newcoMark(\''+x.id+'\',\'gecontacteerd\');closeM()">Markeer gecontacteerd</button>',true);
}
/* menu + route */
(function(){var i=MENU_ADMIN.findIndex(function(m){return m[0]==='leads'});if(i<0)i=MENU_ADMIN.findIndex(function(m){return m[0]==='aanvragen'});MENU_ADMIN.splice(i+1,0,['newco','Nieuwe bedrijven',IC.pipe]);
  var _go=go;go=function(v){if(v==='newco'){VIEW=v;document.querySelectorAll('#navmenu button').forEach(function(b){b.classList.toggle('active',b.dataset.v===v)});rNewco();window.scrollTo(0,0);return}_go(v)};
  if(typeof buildMenu==='function'&&document.getElementById('navmenu')&&document.getElementById('navmenu').children.length)buildMenu()})();



/* ===================================================================
   UI: licht/donker thema, globale zoekbalk, pipeline-lijstweergave,
   demo standaard vanuit profielinfo
   =================================================================== */
/* ---- thema ---- */
function curTheme(){return 'light'}
function applyTheme(){document.documentElement.dataset.theme='light'}
function toggleTheme(){applyTheme()}
applyTheme();
(function(){try{var raw=localStorage.getItem(LS_KEY);}catch(e){}applyTheme()})();

/* ---- globale zoekbalk (klanten, deals, facturen, nieuwe bedrijven) ---- */
function gSearchOpen(){
  openM('Zoeken',
    '<input id="gs_in" placeholder="Zoek klant, lead, factuur, bedrijf…" autocomplete="off" oninput="gSearchRun()" onkeydown="if(event.key===\'Escape\')closeM()" style="font-size:1.05rem;padding:14px">'+
    '<div id="gs_out" style="margin-top:12px;max-height:52vh;overflow:auto"></div>','',true);
  setTimeout(function(){var i=document.getElementById('gs_in');if(i)i.focus()},60);
}
function gSearchRun(){var q=(document.getElementById('gs_in').value||'').toLowerCase().trim();var out=document.getElementById('gs_out');
  if(q.length<2){out.innerHTML='<div class="hint" style="padding:10px">Typ minstens 2 letters…</div>';return}
  var res=[];
  (DATA.customers||[]).forEach(function(c){if((c.name+' '+(c.email||'')+' '+(c.phone||'')+' '+(c.vat||'')+' '+(c.city||'')).toLowerCase().indexOf(q)>=0)res.push({t:'Klant',n:c.name,s:c.city||c.email||'',ic:'👤',go:'CUSTVIEW=\''+c.id+'\';go(\'custpage\')'})});
  (DATA.deals||[]).forEach(function(d){if((d.naam+' '+(d.plaats||'')+' '+(d.cat||'')+' '+(d.email||'')+' '+(d.tel||'')).toLowerCase().indexOf(q)>=0)res.push({t:'Lead',n:d.naam,s:stageLabel(d.stage)+(d.plaats?' · '+d.plaats:''),ic:'🎯',go:'vDeal(\''+d.id+'\')'})});
  (DATA.invoices||[]).forEach(function(iv){if((iv.ref+' '+custName(iv.customerId)).toLowerCase().indexOf(q)>=0)res.push({t:(iv.type==='offerte'?'Offerte':'Factuur'),n:iv.ref+' – '+custName(iv.customerId),s:eur(invTot(iv)),ic:'📄',go:'vInvoice(\''+iv.id+'\')'})});
  (DATA.newco||[]).forEach(function(x){if((x.name+' '+(x.city||'')+' '+(x.vat||'')).toLowerCase().indexOf(q)>=0)res.push({t:'Nieuw bedrijf',n:x.name,s:(x.sector||'')+(x.city?' · '+x.city:''),ic:'🏢',go:'go(\'newco\')'})});
  res=res.slice(0,30);
  out.innerHTML=res.length?res.map(function(r){return '<div class="gs-item" onclick="closeM();'+r.go+'" style="display:flex;gap:10px;align-items:center;padding:10px 12px;border-radius:10px;cursor:pointer">'+
    '<span style="font-size:1.1rem">'+r.ic+'</span><div style="flex:1;min-width:0"><b>'+esc(r.n)+'</b><div class="hint" style="margin:0">'+esc(r.s)+'</div></div><span class="pill concept">'+r.t+'</span></div>'}).join(''):'<div class="hint" style="padding:10px">Niks gevonden voor "'+esc(q)+'"</div>';
}
(function(){var st=document.createElement('style');st.textContent='.gs-item:hover{background:var(--panel2)}'+
  '.gsearch{display:flex;align-items:center;gap:8px;width:100%;background:var(--panel2);border:1px solid var(--line);border-radius:10px;padding:9px 12px;color:var(--muted);cursor:text;font-size:.85rem;margin-bottom:14px}'+
  '.gsearch svg{width:15px;height:15px;flex-shrink:0}';document.head.appendChild(st)})();
/* zoekbalk bovenaan de sidebar zetten */
function mountGSearch(){var nav=document.getElementById('navmenu');if(!nav||document.getElementById('gsearchBar'))return;
  var bar=document.createElement('div');bar.id='gsearchBar';bar.className='gsearch';bar.onclick=gSearchOpen;
  bar.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg><span>Zoeken…</span>';
  nav.parentNode.insertBefore(bar,nav);
}
document.addEventListener('keydown',function(e){if((e.ctrlKey||e.metaKey)&&e.key==='k'){e.preventDefault();gSearchOpen()}});

/* thema-knop + zoekknop in de userbox */
function mountUiButtons(){var ub=document.querySelector('.userbox');if(!ub)return;
  if(!document.getElementById('themeBtn')){var tb=document.createElement('button');tb.id='themeBtn';tb.title='Wissel licht/donker';tb.style.cssText='background:none;border:none;color:var(--muted);padding:5px;font-size:.72rem;white-space:nowrap';tb.textContent=curTheme()==='dark'?'☀️ Licht':'🌙 Donker';tb.onclick=toggleTheme;ub.appendChild(tb)}
}
var _enterAppUi=(typeof enterApp==='function')?enterApp:null;
if(_enterAppUi){enterApp=function(){_enterAppUi();applyTheme();setTimeout(function(){mountGSearch();mountUiButtons()},60)}}

/* ---- pipeline: lijst- of bordweergave (minder scrollen) ---- */
var PIPEVIEW=(function(){try{return localStorage.getItem('pipeview')||'lijst'}catch(e){return 'lijst'}})();
(function(){var st=document.createElement('style');st.textContent=
  '.pipewrap.lijst{flex-direction:column;overflow-x:visible}'+
  '.pipewrap.lijst .pipecol{min-width:100%;width:100%}'+
  '.pipewrap.lijst .pipecol .dealcard{display:inline-block;width:calc(33.333% - 8px);vertical-align:top;margin:0 8px 8px 0}'+
  '@media(max-width:820px){.pipewrap.lijst .pipecol .dealcard{width:100%;margin-right:0}}'+
  '.pipeviewtoggle{display:inline-flex;border:1px solid var(--line);border-radius:10px;overflow:hidden}'+
  '.pipeviewtoggle button{background:var(--panel2);border:none;color:var(--muted);padding:8px 12px;font-size:.82rem;cursor:pointer}'+
  '.pipeviewtoggle button.on{background:var(--grad);color:#fff}';
  document.head.appendChild(st)})();
function setPipeView(v){PIPEVIEW=v;try{localStorage.setItem('pipeview',v)}catch(e){}rPipeline()}
(function(){var _rPipeline=rPipeline;rPipeline=function(){_rPipeline();
  var wrap=main().querySelector('.pipewrap');if(wrap&&PIPEVIEW==='lijst')wrap.classList.add('lijst');
  var ctrl=main().querySelector('.topbar > div:last-child');
  if(ctrl&&!main().querySelector('.pipeviewtoggle')){ctrl.insertAdjacentHTML('afterbegin','<div class="pipeviewtoggle"><button class="'+(PIPEVIEW==='lijst'?'on':'')+'" onclick="setPipeView(\'lijst\')">☰ Lijst</button><button class="'+(PIPEVIEW==='board'?'on':'')+'" onclick="setPipeView(\'board\')">▦ Bord</button></div>')}
}})();

/* ---- demo standaard vanuit profielinfo ---- */
function demoFromLead(i){var l=LEADS[i];if(!l)return;mDemo(null,{naam:l.naam,tel:l.tel,plaats:l.plaats||(l.adres||'').split(',').pop().trim(),email:l.email,sector:(l.cat||'').split('·').pop().trim()})}
function demoFromCust(id){var c=customer(id);if(!c)return;mDemo(null,{naam:c.name,tel:c.phone,email:c.email,plaats:c.city||(c.address||'').split(',').pop().trim(),sector:(c.sector||''),street:c.address})}
(function(){if(typeof mDemo!=='function')return;var _mDemo=mDemo;mDemo=function(dealId,pf){_mDemo(dealId);
  setTimeout(function(){var d=dealId?DATA.deals.find(function(x){return x.id===dealId}):null;var src=pf||d;if(!src)return;
    function set(id,v){var el=document.getElementById(id);if(el&&!el.value&&v)el.value=v}
    set('dm_naam',src.naam||src.name);set('dm_tel',src.tel||src.phone);set('dm_mail',src.email);set('dm_plaats',src.plaats||src.city);
    var sec=src.sector||(src.cat?String(src.cat).split('·').pop().trim():'');set('dm_sector',sec);
  },70)}})();
/* demo-knop op klantfiche */
(function(){if(typeof rCustPage!=='function')return;var _rCustPage=rCustPage;rCustPage=function(){_rCustPage();var c=customer(CUSTVIEW);if(!c)return;var tb=main().querySelector('.topbar > div:last-child');if(tb&&!tb.querySelector('.democustbtn'))tb.insertAdjacentHTML('beforeend','<button class="btn subtle democustbtn" onclick="demoFromCust(\''+c.id+'\')">🎨 Demo</button>')}})();



/* ===== WhatsApp enkel naar Belgische gsm-nummers (04.. / +32 4..) ===== */
function isMobileDigits(x){return /^324(5[5-9]|[6-9]\d)\d{6}$/.test(String(x||''))}
function isMobile(t){if(!t)return false;var raw=String(t).replace(/[^0-9+]/g,'');if(!raw)return false;return isMobileDigits(telDigits(raw))}
/* vangnet: elke wa.me-link of -popup naar een vast nummer tegenhouden */
document.addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a[href*="wa.me/"]');if(!a)return;
  var m=/wa\.me\/(\d+)/.exec(a.getAttribute('href')||'');if(m&&!isMobileDigits(m[1])){e.preventDefault();e.stopImmediatePropagation();toast('Vast nummer: WhatsApp kan hier niet, bel of mail',true)}},true);
(function(){var _open=window.open;window.open=function(u){var m=/wa\.me\/(\d+)/.exec(String(u||''));if(m&&!isMobileDigits(m[1])){toast('Vast nummer: WhatsApp kan hier niet, bel of mail',true);return null}return _open.apply(window,arguments)}})();

/* ===== Pipeline: compacte lijst (1 regel per deal, geen eindeloos scrollen) ===== */
var PIPEONLYDUE=false,PIPECLOSED=(function(){try{return JSON.parse(localStorage.getItem('pipeclosed')||'{"gewonnen":1,"verloren":1}')}catch(e){return {gewonnen:1,verloren:1}}})();
function pipeToggleStage(st){PIPECLOSED[st]=!PIPECLOSED[st];try{localStorage.setItem('pipeclosed',JSON.stringify(PIPECLOSED))}catch(e){}rPipeline()}
function pipeStageSet(id,st){setStage(id,st);saveData();rPipeline()}
(function(){var st=document.createElement('style');st.textContent=
 '.plist{width:100%;border-collapse:collapse;font-size:.88rem}'+
 '.plist td{padding:7px 8px;border-bottom:1px solid var(--line);vertical-align:middle}'+
 '.plist tr.pl-row:hover td{background:var(--panel2)}'+
 '.plist tr.pl-head td{background:var(--bg2);font-family:var(--disp);font-weight:700;font-size:.8rem;cursor:pointer;padding:9px 8px;position:sticky;top:0;z-index:1}'+
 '.plist .pl-name{font-weight:600;cursor:pointer}.plist .pl-sub{color:var(--muted);font-size:.74rem}'+
 '.plist select{padding:4px 6px!important;font-size:.78rem!important;width:auto;min-width:120px;border-radius:8px}'+
 '.plist .pl-acts{display:flex;gap:4px;justify-content:flex-end}'+
 '.plist .pl-acts button,.plist .pl-acts a{background:var(--panel2);border:1px solid var(--line);color:var(--text);border-radius:8px;padding:4px 8px;font-size:.85rem;cursor:pointer;min-height:0}'+
 '.plist .late{color:var(--red);font-weight:700}'+
 '.pl-wrap{background:var(--panel);border:1px solid var(--line);border-radius:14px;overflow:auto;max-height:calc(100vh - 260px)}'+
 '@media(max-width:760px){.plist .pl-hide{display:none}.pl-wrap{max-height:none}.plist select{min-width:0}}';
 document.head.appendChild(st)})();
(function(){var _rP=rPipeline;rPipeline=function(){_rP();if(PIPEVIEW!=='lijst')return;
  var wrap=main().querySelector('.pipewrap');if(!wrap)return;
  var t=today();var q=(typeof PIPEQ!=='undefined'?PIPEQ:'').toLowerCase();
  var match=function(d){return !q||(d.naam+' '+(d.plaats||'')+' '+(d.cat||'')).toLowerCase().indexOf(q)>=0};
  var isDue=function(d){return d.stage!=='gewonnen'&&d.stage!=='verloren'&&((d.follow&&d.follow<=t)||(d.stage==='nieuw'&&!d.laatstContact))};
  var rows='';var total=0;
  STAGES.forEach(function(st){var list=dealsIn(st[0]).filter(match);if(PIPEONLYDUE)list=list.filter(isDue);
    list.sort(function(a,b){return (a.follow||'9').localeCompare(b.follow||'9')});total+=list.length;
    if(!list.length&&PIPEONLYDUE)return;
    var closed=!!PIPECLOSED[st[0]];var val=list.reduce(function(s,d){return s+Number(d.value||0)},0);
    rows+='<tr class="pl-head" onclick="pipeToggleStage(\''+st[0]+'\')"><td colspan="6">'+(closed?'▸':'▾')+' '+st[1]+' <span style="color:var(--muted);font-weight:500">· '+list.length+' · '+eur(val)+'</span></td></tr>';
    if(closed)return;
    rows+=list.map(function(d){var seg=(typeof dealSeg==='function')?dealSeg(d):'web';var col=(typeof SEG!=='undefined'&&SEG[seg])?SEG[seg].color:'#2563EB';
      var late=d.follow&&d.follow<=t;
      return '<tr class="pl-row"><td style="width:6px;padding:0;background:'+col+'"></td>'+
        '<td><div class="pl-name" onclick="vDeal(\''+d.id+'\')">'+esc(d.naam)+'</div><div class="pl-sub">'+esc([d.plaats,d.cat].filter(Boolean).join(' · '))+'</div></td>'+
        '<td class="pl-hide" style="white-space:nowrap">'+eur(d.value)+'</td>'+
        '<td class="pl-hide" style="white-space:nowrap">'+(d.follow?'<span class="'+(late?'late':'')+'">⏰ '+fmtD(d.follow)+'</span>':(d.stage==='nieuw'&&!d.laatstContact?'<span class="late">nog bellen</span>':'<span class="pl-sub">–</span>'))+'</td>'+
        '<td><select onclick="event.stopPropagation()" onchange="pipeStageSet(\''+d.id+'\',this.value)">'+STAGES.map(function(s){return '<option value="'+s[0]+'" '+(s[0]===d.stage?'selected':'')+'>'+s[1]+'</option>'}).join('')+'</select></td>'+
        '<td><div class="pl-acts">'+(isMobile(d.tel)?'<a title="WhatsApp" href="'+dealWa(d)+'" target="_blank" rel="noopener" onclick="pipeWaLog(event,\''+d.id+'\')">💬</a>':'')+(d.tel?'<a title="Bel" href="tel:'+esc(String(d.tel).replace(/\s/g,''))+'" onclick="quickContact(event,\''+d.id+'\',\'Gebeld\')">📞</a>':'')+(d.email?'<button title="Mail" onclick="quickContact(event,\''+d.id+'\',\'E-mail\')">✉</button>':'')+'</div></td></tr>'}).join('');
  });
  var dueN=DATA.deals.filter(isDue).length;
  var bar='<div style="display:flex;gap:8px;align-items:center;margin-bottom:10px;flex-wrap:wrap"><button class="btn sm '+(PIPEONLYDUE?'':'subtle')+'" onclick="PIPEONLYDUE=!PIPEONLYDUE;rPipeline()">⏰ Enkel op te volgen ('+dueN+')</button><span class="hint" style="margin:0">Klik op een fase om ze open of dicht te klappen · fase wijzigen via het keuzemenu</span></div>';
  var html=bar+'<div class="pl-wrap"><table class="plist"><tbody>'+(rows||'<tr><td class="pl-sub" style="padding:18px">Geen deals</td></tr>')+'</tbody></table></div>';
  var box=document.createElement('div');box.innerHTML=html;
  // grote "vandaag opvolgen"-kaart weg in lijstweergave (zit nu in de filterknop)
  Array.prototype.slice.call(main().querySelectorAll('.panelbox')).forEach(function(p){var h=p.querySelector('h3');if(h&&/Vandaag opvolgen/.test(h.textContent))p.remove()});
  wrap.replaceWith(box);
}})();


function pipeWaLog(ev,id){ev.stopPropagation();var d=DATA.deals.find(function(x){return x.id===id});if(!d)return;setTimeout(function(){logContact(id,'WhatsApp');if(d.stage==='nieuw'){d.stage='gecontacteerd'}if(!d.follow)d.follow=plusDays(today(),3);saveData();rPipeline()},150)}


/* ===================================================================
   BANK (Wise): saldo, potjes en transacties, ververst automatisch
   =================================================================== */
var BANK={data:null,filter:'klant',busy:false,timer:null,err:''};
function bankIsClient(t){return t.incoming&&!t.pending&&!t.own&&!t.interbalance&&!t.refund}
async function bankLoad(silent){
  if(BANK.busy)return;if(!sb||!CLOUD.uid)return;
  if(!INT.loaded)await intLoad();
  if(!wiseCfgd()){BANK.err='nocfg';if(VIEW==='bank')rBank();return}
  BANK.busy=true;if(!silent&&VIEW==='bank')bankStatus('Verversen…');
  try{var r=await sb.functions.invoke('wise',{body:{mode:'overview',days:120}});var d=r.data||{};
    if(!d.ok)throw new Error(d.error||(r.error&&r.error.message)||'Wise gaf geen antwoord');
    BANK.data=d;BANK.err='';
    bankAutoLink();
  }catch(e){BANK.err=e.message}
  BANK.busy=false;if(VIEW==='bank')rBank();
}
/* inkomende klantbetalingen automatisch aan open facturen koppelen (enkel bij 1 duidelijke match) */
function bankAutoLink(){if(!BANK.data)return;var linked=0;
  var seen={};DATA.invoices.forEach(function(iv){if(iv.wiseId)seen[iv.wiseId]=1});
  var open=DATA.invoices.filter(function(iv){return iv.type!=='offerte'&&iv.status!=='concept'&&invStatus(iv)!=='betaald'});
  BANK.data.transactions.filter(bankIsClient).forEach(function(t){if(seen[t.id])return;
    var m=wiseMatchOne({amount:t.amount,from:t.title,ref:'',desc:t.desc,date:t.date},open);
    var nameOk=m&&(function(){var c=customer(m.iv.customerId);if(!c||!c.name)return false;var w=c.name.toUpperCase().split(/\s+/).filter(function(x){return x.length>2});return w.some(function(x){return t.title.toUpperCase().indexOf(x)>=0})})();
    if(m&&(m.how==='mededeling'||m.how==='bedrag + naam'||(m.how==='bedrag'&&nameOk))){m.iv.status='betaald';m.iv.paidDate=t.date;m.iv.wiseId=t.id;(m.iv.log=m.iv.log||[]).push({t:Date.now(),txt:'Automatisch betaald via Wise ('+eur(t.amount)+' van '+t.title+')'});open=open.filter(function(x){return x!==m.iv});linked++;logAct('🏦 '+m.iv.ref+' betaald via Wise')}
  });
  if(linked){saveData();toast('🏦 '+linked+' factu'+(linked>1?'ren':'ur')+' automatisch op betaald gezet')}
}
function bankStatus(t){var el=document.getElementById('bank_status');if(el)el.textContent=t}
function bankLinkedInv(t){return DATA.invoices.find(function(iv){return iv.wiseId===t.id})}
function bankLink(tid){var t=(BANK.data.transactions||[]).find(function(x){return x.id===tid});var sel=document.getElementById('bl_'+btoa(tid).replace(/[^a-z0-9]/gi,'').slice(-12));if(!t||!sel||!sel.value){toast('Kies een factuur',true);return}
  var iv=DATA.invoices.find(function(x){return x.id===sel.value});if(!iv)return;iv.status='betaald';iv.paidDate=t.date;iv.wiseId=t.id;(iv.log=iv.log||[]).push({t:Date.now(),txt:'Betaald via Wise ('+eur(t.amount)+' van '+t.title+')'});saveData();logAct('🏦 '+iv.ref+' gekoppeld aan Wise-betaling');toast(iv.ref+' staat op betaald');rBank()}
function bankUnlink(ivid){var iv=DATA.invoices.find(function(x){return x.id===ivid});if(!iv)return;iv.wiseId=null;iv.status='openstaand';iv.paidDate='';saveData();rBank()}
function rBank(){
  var el=main();
  var top='<div class="topbar"><div><h2>Bank</h2><div class="sub">Wise · <span id="bank_status">'+(BANK.data?'Laatst ververst '+new Date(BANK.data.fetchedAt).toLocaleTimeString('nl-BE',{hour:'2-digit',minute:'2-digit'})+' · ververst elke minuut':'')+'</span></div></div><div style="display:flex;gap:8px"><button class="btn subtle" onclick="bankLoad()">↻ Nu verversen</button></div></div>';
  if(BANK.err==='nocfg'){el.innerHTML=top+'<div class="panelbox"><div class="empty"><span class="big">🏦</span>Wise is nog niet gekoppeld.<br><button class="btn" style="margin-top:12px" onclick="go(\'settings\')">Naar Instellingen → Koppelingen</button></div></div>';return}
  if(!BANK.data){el.innerHTML=top+'<div class="panelbox">'+(BANK.err?'<div class="hint" style="color:var(--red)">Fout: '+esc(BANK.err)+'</div>':'<span class="hint">Laden…</span>')+'</div>';if(!BANK.busy&&!BANK.err)bankLoad();return}
  var d=BANK.data;var eurBal=d.balances.filter(function(b){return b.currency==='EUR'});
  var total=eurBal.reduce(function(s,b){return s+b.amount},0);
  var tx=d.transactions||[];
  var now=new Date();var mStart=new Date(now.getFullYear(),now.getMonth(),1).toISOString().slice(0,10);
  var klant=tx.filter(bankIsClient);
  var dezeMaand=klant.filter(function(t){return t.date>=mStart}).reduce(function(s,t){return s+t.amount},0);
  var openInv=DATA.invoices.filter(function(iv){return iv.type!=='offerte'&&iv.status!=='concept'&&invStatus(iv)!=='betaald'});
  var openSum=openInv.reduce(function(s,iv){return s+invTot(iv)},0);
  var list=BANK.filter==='klant'?klant:BANK.filter==='in'?tx.filter(function(t){return t.incoming}):tx;
  var cards='<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin-bottom:14px">'+
    '<div class="panelbox" style="padding:16px;margin:0;border-color:rgba(34,197,94,.45)"><div class="hint">Totaal op Wise</div><div style="font-family:var(--disp);font-size:1.9rem;font-weight:700;color:var(--green)">'+eur(total)+'</div><div class="hint">'+eurBal.length+' rekening'+(eurBal.length>1?'en':'')+'/potjes</div></div>'+
    eurBal.map(function(b){return '<div class="panelbox" style="padding:16px;margin:0"><div class="hint">'+esc(b.type==='SAVINGS'?'🥫 '+b.name:'💳 '+b.name)+'</div><div style="font-family:var(--disp);font-size:1.4rem;font-weight:700">'+eur(b.amount)+'</div></div>'}).join('')+
    '<div class="panelbox" style="padding:16px;margin:0"><div class="hint">Klanten betaalden deze maand</div><div style="font-family:var(--disp);font-size:1.4rem;font-weight:700;color:var(--green)">'+eur(dezeMaand)+'</div></div>'+
    '<div class="panelbox" style="padding:16px;margin:0"><div class="hint">Nog te ontvangen</div><div style="font-family:var(--disp);font-size:1.4rem;font-weight:700;color:var(--amber)">'+eur(openSum)+'</div><div class="hint">'+openInv.length+' open facturen</div></div>'+
  '</div>';
  var tabs='<div class="tabs" style="margin-bottom:10px">'+[['klant','Betalingen van klanten ('+klant.length+')'],['in','Alles inkomend'],['alle','Alle transacties']].map(function(f){return '<button class="tab'+(BANK.filter===f[0]?' active':'')+'" onclick="BANK.filter=\''+f[0]+'\';rBank()">'+f[1]+'</button>'}).join('')+'</div>';
  var invOpts=openInv.map(function(iv){return '<option value="'+iv.id+'">'+esc(iv.ref)+' · '+esc(custName(iv.customerId))+' · '+eur(invTot(iv))+'</option>'}).join('');
  var rows=list.slice(0,300).map(function(t){var li=bankLinkedInv(t);var sid='bl_'+btoa(t.id).replace(/[^a-z0-9]/gi,'').slice(-12);
    var tag=t.pending?'<span class="pill open">onderweg</span>':t.own?'<span class="pill concept">eigen rekening</span>':t.interbalance?'<span class="pill concept">potje</span>':t.refund?'<span class="pill concept">terugbetaling</span>':'';
    var koppel='';
    if(bankIsClient(t)){koppel=li?'<span class="pill betaald">✓ '+esc(li.ref)+'</span> <button class="iconbtn" title="Ontkoppelen" onclick="bankUnlink(\''+li.id+'\')">×</button>':(openInv.length?'<select id="'+sid+'" style="padding:4px 6px!important;font-size:.78rem!important;width:auto;max-width:220px"><option value="">— koppel aan factuur —</option>'+invOpts+'</select> <button class="btn sm" onclick="bankLink(\''+t.id.replace(/'/g,'')+'\')">✓</button>':'')}
    return '<tr style="cursor:default"><td style="white-space:nowrap">'+fmtD(t.date)+'</td><td><b>'+esc(t.title)+'</b>'+(t.desc?'<div class="hint" style="margin:0">'+esc(t.desc)+'</div>':'')+'</td><td>'+tag+'</td><td class="num" style="white-space:nowrap;font-weight:700;color:'+(t.amount>=0?'#4ADE80':'var(--text)')+'">'+(t.amount>=0?'+ ':'− ')+eur(Math.abs(t.amount)).replace('€ ','€ ')+'</td><td>'+koppel+'</td></tr>'}).join('');
  el.innerHTML=top+(BANK.err?'<div class="hint" style="color:var(--red);margin-bottom:8px">Laatste verversing mislukt: '+esc(BANK.err)+'</div>':'')+cards+tabs+
    '<div class="panelbox" style="padding:8px 12px"><div style="overflow-x:auto"><table><thead><tr><th>Datum</th><th>Van / naar</th><th></th><th class="num">Bedrag</th><th>Factuur</th></tr></thead><tbody>'+(rows||'<tr><td colspan="5" class="hint" style="padding:16px">Geen transacties</td></tr>')+'</tbody></table></div></div>';
}
/* automatisch verversen: elke minuut als de Bank-tab open staat, elk kwartier op de achtergrond */
setInterval(function(){if(document.visibilityState==='visible'&&VIEW==='bank')bankLoad(true)},60000);
setInterval(function(){if(document.visibilityState==='visible'&&CLOUD.uid&&wiseCfgd&&INT.loaded&&wiseCfgd())bankLoad(true)},15*60000);
document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible'&&VIEW==='bank')bankLoad(true)});
/* auto-afvinken ook bij match op bedrag + naam */
(function(){var _ws=wiseSync;wiseSync=function(silent){if(silent){bankLoad(true);return}return _ws(silent)}})();
/* menu + route */
(function(){var i=MENU_ADMIN.findIndex(function(m){return m[0]==='invoices'});MENU_ADMIN.splice(i<0?MENU_ADMIN.length-1:i,0,['bank','Bank',IC.inv]);
  var _go=go;go=function(v){if(v==='bank'){VIEW=v;document.querySelectorAll('#navmenu button').forEach(function(b){b.classList.toggle('active',b.dataset.v===v)});rBank();window.scrollTo(0,0);if(!BANK.data||Date.now()-new Date(BANK.data.fetchedAt).getTime()>60000)bankLoad(true);return}_go(v)};
  if(typeof buildMenu==='function'&&document.getElementById('navmenu')&&document.getElementById('navmenu').children.length)buildMenu()})();



/* ===================================================================
   OFFERTE ONLINE LATEN TEKENEN (marleo.tech/offerte/?t=...)
   =================================================================== */
function offToken(){var a=new Uint8Array(18);crypto.getRandomValues(a);return Array.from(a).map(function(b){return 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'[b%58]}).join('')}
function offSnapshot(iv){var co=coCfg();var c=customer(iv.customerId)||{};
  return {ref:iv.ref,date:iv.date,valid:iv.due||'',
    company:{name:co.name||'Marleo',legal:co.legal||co.name||'Marleo',vat:co.vat||'',address:co.address||'',zip:co.zip||'',city:co.city||'',email:co.email||'giannis@marleo.tech',phone:co.phone||'+32 456 92 00 25',iban:co.iban||''},
    customer:{name:c.name||'',contact:c.contact||'',address:c.address||'',vat:c.vat||'',email:c.email||''},
    lines:(iv.lines||[]).map(function(l){return {d:l.d,q:l.q,p:l.p}}),
    sub:invSub(iv),vat:invVat(iv),tot:invTot(iv),vatRate:VAT_RATE,note:iv.note||'',
    terms:iv.offerTerms||(DATA.settings&&DATA.settings.offerTerms)||('Prijzen excl. btw. Bij akkoord ontvang je een voorschotfactuur van 50%, het saldo volgt bij oplevering.'+(iv.due?' Deze offerte is geldig tot '+fmtD(iv.due)+'.':''))};
}
function offUrl(tok){return 'https://marleo.tech/offerte/?t='+tok}
async function offerLink(ivid){var iv=DATA.invoices.find(function(x){return x.id===ivid});if(!iv||iv.type!=='offerte')return;
  if(!sb||!CLOUD.uid){toast('Niet ingelogd in de cloud',true);return}
  var r=await sb.from('offer_links').select('token,status,signed_name,signed_at,viewed_at').eq('user_id',CLOUD.uid).eq('invoice_id',iv.id).order('created_at',{ascending:false}).limit(1);
  if(r.error){toast('Ondertekenlink laden mislukt: '+r.error.message,true);return}
  var row=(r.data&&r.data[0])||null;
  if(!row){var tok=offToken();var ins=await sb.from('offer_links').insert({token:tok,user_id:CLOUD.uid,invoice_id:iv.id,data:offSnapshot(iv)});if(ins.error){toast(ins.error.message,true);return}row={token:tok,status:'open'}}
  else if(row.status!=='getekend'){var updated=await sb.from('offer_links').update({data:offSnapshot(iv)}).eq('user_id',CLOUD.uid).eq('token',row.token).neq('status','getekend').select('token');if(updated.error||!updated.data?.length){toast('De offerte kon niet worden bijgewerkt. Vernieuw de ondertekenstatus en probeer opnieuw.',true);return}} // altijd de laatste versie tonen
  if(iv.offerToken!==row.token){iv.offerToken=row.token;saveData()}
  var url=offUrl(row.token);var c=customer(iv.customerId)||{};var vn=c.contact?c.contact.split(' ')[0]:'';
  var txt='Dag'+(vn?' '+vn:'')+', hier is de offerte '+iv.ref+' ('+eur(invTot(iv))+' incl. btw). Je kan ze bekijken, downloaden en meteen online ondertekenen via deze link:\n'+url+'\n\nGroeten, Giannis (Marleo)';
  var st=row.status==='getekend'?'<div class="notecard" style="border-color:rgba(34,197,94,.5)"><b>✍️ Ondertekend</b> door '+esc(row.signed_name)+' op '+new Date(row.signed_at).toLocaleString('nl-BE')+'</div>':(row.viewed_at?'<div class="hint">Link geopend op '+new Date(row.viewed_at).toLocaleString('nl-BE')+'</div>':'<div class="hint">Nog niet geopend door de klant.</div>');
  openM('🔗 Offerte '+esc(iv.ref)+' laten tekenen',
    st+'<div class="fgroup" style="margin-top:10px"><label>Link voor de klant</label><input readonly value="'+esc(url)+'" onclick="this.select()"></div>'+
    '<div class="fgroup"><label>Bericht</label><textarea id="off_txt" style="min-height:120px">'+esc(txt)+'</textarea></div>'+
    '<div class="hint">De klant ziet de offerte, kan ze downloaden als PDF en tekent met vinger of muis. HQ haalt de ondertekenstatus automatisch op zolang het geopend is. Na ondertekening wordt de offerte aanvaard; naam en tijdstip blijven zichtbaar.</div>',
    '<button class="btn subtle" onclick="copyQuoteUrl(this)">📋 Kopieer link</button>'+
    (isMobile(c.phone)?'<a class="btn subtle" href="https://wa.me/'+telDigits(c.phone)+'?text='+encodeURIComponent(txt)+'" target="_blank" rel="noopener">💬 WhatsApp</a>':'')+
    '<button class="btn subtle" onclick="window.open(\''+url+'\',\'_blank\')">👁 Bekijk</button>'+
    '<button class="btn" onclick="offMail(\''+iv.id+'\')">E-mail opstellen</button>',true);
}
async function copyQuoteUrl(btn){var field=document.getElementById('off_txt').parentElement.previousElementSibling.querySelector('input');try{await navigator.clipboard.writeText(field.value);btn.textContent='Link gekopieerd'}catch(e){field.focus();field.select();toast('Kopieer de geselecteerde link handmatig',true)}}
function offMail(ivid){var iv=DATA.invoices.find(function(x){return x.id===ivid});var c=customer(iv.customerId)||{};var txt=(document.getElementById('off_txt')||{}).value||'';closeM();
  setTimeout(function(){mMail({to:c.email||'',subject:'Offerte '+iv.ref+' – online bekijken en ondertekenen',text:txt,custId:c.id})},60)}
/* ondertekende offertes binnenhalen */
async function offPoll(){if(!sb||!CLOUD.uid)return;try{
  var r=await sb.from('offer_links').select('invoice_id,status,signed_name,signed_at').eq('user_id',CLOUD.uid).eq('status','getekend');
  if(r.error)throw r.error;var changed=0;(r.data||[]).forEach(function(o){var iv=DATA.invoices.find(function(x){return x.id===o.invoice_id});if(!iv||iv.signed)return;
    iv.status='aanvaard';iv.signed={name:o.signed_name,at:o.signed_at};(iv.log=iv.log||[]).push({t:Date.now(),txt:'✍️ Online ondertekend door '+o.signed_name});
    logAct('✍️ Offerte '+iv.ref+' ondertekend door '+o.signed_name);changed++;
    var d=DATA.deals.find(function(x){return x.customerId===iv.customerId||(x.naam||'').toLowerCase()===(custName(iv.customerId)||'').toLowerCase()});if(d&&d.stage!=='gewonnen'){d.stage='gewonnen';(d.log=d.log||[]).push({t:Date.now(),txt:'Offerte '+iv.ref+' getekend → klant'})}
    if(typeof autoTask==='function')autoTask('off-signed-'+iv.id,'Voorschotfactuur sturen: '+custName(iv.customerId)+' (offerte '+iv.ref+' getekend)',today(),'hoog',iv.customerId,'Open de offerte en klik op "→ Voorschot 50% + eindfactuur".');
    toast('✍️ Offerte '+iv.ref+' is ondertekend door '+o.signed_name);
  });
  if(changed){saveData();if(typeof VIEW!=='undefined'&&(VIEW==='invoices'||VIEW==='quotes'||VIEW==='dashboard'||VIEW==='pipeline'))go(VIEW)}
}catch(e){}}
setInterval(function(){if(document.visibilityState==='visible')offPoll()},60000);
(function(){var _e=enterApp;enterApp=function(){_e();setTimeout(offPoll,1500)}})();
/* knop + status in de offerte-weergave */
(function(){var _v=vInvoice;vInvoice=function(id){_v(id);var iv=DATA.invoices.find(function(x){return x.id===id});if(!iv||iv.type!=='offerte')return;
  var body=document.getElementById('mBody');if(body&&!body.querySelector('.offer-signing-panel')){var panel=document.createElement('section');panel.className='notecard offer-signing-panel';panel.style.cssText='margin-bottom:16px;padding:16px;display:flex;flex-wrap:wrap;align-items:center;gap:12px';var info=document.createElement('div');info.style.flex='1 1 220px';var title=document.createElement('b');title.textContent='Digitaal ondertekenen';var description=document.createElement('p');description.className='hint';description.textContent=iv.signed?'Deze offerte is online ondertekend. Bekijk de ondertekende versie via de link.':'Maak een ondertekenlink en stuur die naar je klant. De klant tekent online met vinger of muis, zonder account.';info.append(title,description);var button=document.createElement('button');button.className='btn';button.textContent=iv.signed?'Ondertekende offerte bekijken':'Offerte digitaal laten tekenen';button.onclick=async function(){button.disabled=true;try{await offerLink(id)}catch(error){toast('Ondertekenlink niet beschikbaar: '+error.message,true)}finally{button.disabled=false}};var refresh=document.createElement('button');refresh.className='btn subtle';refresh.textContent='Ondertekenstatus vernieuwen';refresh.onclick=async function(){refresh.disabled=true;await offPoll();vInvoice(id)};panel.append(info,button,refresh);body.prepend(panel);}
  var f=document.getElementById('mFoot');if(f&&!f.querySelector('.offlinkbtn'))f.insertAdjacentHTML('afterbegin','<button class="btn offlinkbtn" onclick="offerLink(\''+id+'\')">'+(iv.signed?'✍️ Getekend – bekijk':'🔗 Laten tekenen')+'</button>');
  if(iv.signed){var b=document.getElementById('mBody');if(b)b.insertAdjacentHTML('afterbegin','<div class="notecard" style="border-color:rgba(34,197,94,.5);margin-bottom:12px"><b>✍️ Online ondertekend</b> door '+esc(iv.signed.name)+' op '+new Date(iv.signed.at).toLocaleString('nl-BE')+'</div>')}
}})();



/* ===================================================================
   NIEUWE BEDRIJVEN AUTOMATISCH (KBO Open Data, dagelijkse controle)
   =================================================================== */
var KBOF={busy:false};
async function newcoFeedPull(){if(!sb||!CLOUD.uid)return 0;try{
  var r=await sb.from('newco_feed').select('id,vat,data').eq('user_id',CLOUD.uid).eq('imported',false).limit(2000);
  var rows=r.data||[];if(!rows.length)return 0;
  if(!DATA.newco)DATA.newco=[];var have={};DATA.newco.forEach(function(x){have[String(x.vat||'').replace(/\D/g,'')]=1});
  DATA.deals.forEach(function(d){if(d.vat)have[String(d.vat).replace(/\D/g,'')]=1});DATA.customers.forEach(function(c){if(c.vat)have[String(c.vat).replace(/\D/g,'')]=1});
  var n=0;rows.forEach(function(row){var d=row.data||{};var k=String(d.vat||'').replace(/\D/g,'');if(!k||have[k])return;have[k]=1;
    DATA.newco.push({id:nid('nc'),name:d.name,vat:d.vat,start:d.start,nace:d.nace||'',sector:naceSector(d.nace),zip:d.zip||'',city:d.city||'',street:d.street||'',prov:zipProv(d.zip),form:d.type||'',tel:d.tel||'',email:d.email||'',web:d.web||'',bron:'KBO',status:'nieuw',added:today()});n++});
  var ids=rows.map(function(x){return x.id});for(var i=0;i<ids.length;i+=500)await sb.from('newco_feed').update({imported:true}).in('id',ids.slice(i,i+500));
  if(n){saveData();logAct('🏢 '+n+' nieuwe bedrijven binnengehaald (KBO)');if(VIEW==='newco')rNewco()}
  return n}catch(e){return 0}}
async function kboRunNow(force){if(KBOF.busy)return;KBOF.busy=true;toast('KBO-gegevens ophalen… dit kan 1 tot 2 minuten duren');
  try{var r=await sb.functions.invoke('kbofeed',{body:{run:true,force:!!force}});var d=r.data||{};
    if(!d.ok)throw new Error(d.error||(r.error&&r.error.message)||'mislukt');
    var n=await newcoFeedPull();
    toast(d.melding?d.melding:('✅ '+(n||d.nieuw||0)+' nieuwe bedrijven binnengehaald'+(d.gevonden?' ('+d.gevonden+' gestart in de laatste 4 maanden)':'')));
    if(VIEW==='newco')rNewco();if(VIEW==='settings')rSettings();
  }catch(e){toast('KBO: '+e.message,true)}KBOF.busy=false}
async function kboSaveLogin(){var u=(document.getElementById('kbo_user').value||'').trim(),p=(document.getElementById('kbo_pass').value||'').trim();
  if(!u||!p){toast('Vul gebruikersnaam en wachtwoord in',true);return}
  if(!await intSave({kbo_user:u,kbo_pass:p}))return;
  var st=document.getElementById('kbo_status');if(st)st.textContent='Inloggen testen…';
  var r=await sb.functions.invoke('kbofeed',{body:{test:true}});var d=r.data||{};
  if(st)st.innerHTML=d.ok?'<span style="color:var(--green)">● Ingelogd bij KBO – nieuwste bestand: '+esc((d.files&&(d.files.update||d.files.full)||'').split('/').pop())+'</span>':'<span style="color:var(--red)">● '+esc(d.error||'mislukt')+'</span>';
  if(d.ok){toast('✅ KBO gekoppeld – eerste ophaling start');kboRunNow(true)}}
function kboPanel(){var row=INT.row||{};
  return '<details style="margin-top:14px" '+(row.kbo_user?'':'open')+'><summary style="cursor:pointer;font-weight:600">🏢 Nieuwe bedrijven (KBO Open Data)</summary>'+
  '<div class="hint" style="margin:8px 0">Maak eenmalig een gratis account op <b>kbopub.economie.fgov.be/kbo-open-data</b> (Registreren). Vul die login hier in. Daarna controleert de CRM <b>elke ochtend</b> of er een nieuw KBO-bestand is en zet alle pas gestarte bedrijven (heel België) automatisch klaar in <b>Nieuwe bedrijven</b>. Je krijgt een melding op je gsm.</div>'+
  '<div class="frow"><div class="fgroup"><label>KBO-gebruikersnaam</label><input id="kbo_user" value="'+esc(row.kbo_user||'')+'" autocomplete="off"></div><div class="fgroup"><label>KBO-wachtwoord</label><input id="kbo_pass" type="password" value="'+esc(row.kbo_pass||'')+'" autocomplete="new-password"></div></div>'+
  '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="btn sm" onclick="kboSaveLogin()">Opslaan &amp; testen</button><button class="btn sm subtle" onclick="kboRunNow(true)">↻ Nu ophalen</button><span id="kbo_status" class="hint" style="margin:0">'+
  (row.kbo_last_error?'<span style="color:var(--red)">● '+esc(row.kbo_last_error)+'</span>':row.kbo_last_run?'Laatste controle: '+new Date(row.kbo_last_run).toLocaleString('nl-BE')+(row.kbo_last_file?' · '+esc(String(row.kbo_last_file).split('/').pop()):''):(row.kbo_user?'':'Nog niet gekoppeld'))+'</span></div></details>'}
/* in het Koppelingen-paneel zetten */
(function(){var _ip=intPanel;intPanel=function(){var h=_ip();var i=h.lastIndexOf('</div>');return h.slice(0,i)+kboPanel()+h.slice(i)}})();
/* Nieuwe bedrijven-scherm: ophalen i.p.v. importeren */
(function(){var _r=rNewco;rNewco=function(){_r();var tb=main().querySelector('.topbar > div:last-child');var row=INT.row||{};
  if(tb){tb.innerHTML='<button class="btn" onclick="'+(row.kbo_user?'kboRunNow()':'go(\'settings\')')+'">'+(row.kbo_user?'↻ Nu ophalen':'⚙️ KBO koppelen')+'</button><button class="btn subtle" onclick="mNewcoImport()" title="Handmatig een KBO-bestand importeren">⬆</button>'}
  var sub=main().querySelector('.topbar .sub');if(sub)sub.innerHTML='Pas gestarte ondernemingen, heel België – '+(row.kbo_user?(row.kbo_last_run?'automatisch bijgewerkt, laatste controle '+new Date(row.kbo_last_run).toLocaleDateString('nl-BE'):'automatisch elke ochtend'):'<b style="color:var(--amber)">koppel KBO in Instellingen om ze automatisch binnen te krijgen</b>');
  var em=main().querySelector('.empty');if(em&&!(DATA.newco||[]).length)em.innerHTML='<span class="big">🏢</span>'+(row.kbo_user?'Nog geen nieuwe bedrijven binnengehaald.<br><button class="btn" style="margin-top:12px" onclick="kboRunNow(true)">↻ Nu ophalen</button>':'Koppel eenmalig je gratis KBO-account, dan komen alle nieuwe bedrijven hier automatisch binnen.<br><button class="btn" style="margin-top:12px" onclick="go(\'settings\')">⚙️ KBO koppelen</button>');
}})();
/* extra info op de kaart: telefoon/mail/web uit KBO */
(function(){var _c=newcoCard;newcoCard=function(x){var h=_c(x);var extra=[x.tel?'📞 '+esc(x.tel):'',x.email?'✉ '+esc(x.email):'',x.web?'🌐 '+esc(x.web):''].filter(Boolean).join(' · ');
  if(extra)h=h.replace('<div class="lc-acts">','<div class="lc-web"><span class="hint">'+extra+'</span></div><div class="lc-acts">');
  if(x.tel&&isMobile(x.tel))h=h.replace('<div class="lc-acts">','<div class="lc-acts"><a class="btn sm" style="background:#25D366;box-shadow:none;color:#fff" target="_blank" rel="noopener" href="https://wa.me/'+telDigits(x.tel)+'?text='+encodeURIComponent(waMsg({naam:x.name,nieuw:true,flags:['Geen website'],online:'Geen website',sector:x.sector||'',cat:x.sector||'',city:x.city||''}))+'" onclick="newcoMark(\''+x.id+'\',\'gecontacteerd\')">💬 WhatsApp</a>');
  return h}})();
/* nieuwe telefoon/mail meenemen naar de deal */
(function(){var _t=newcoToDeal;newcoToDeal=function(id){var x=newcoGet(id);_t(id);var d=DATA.deals[DATA.deals.length-1];if(x&&d&&d.naam===x.name){d.tel=d.tel||x.tel||'';d.email=d.email||x.email||'';saveData()}}})();
/* automatisch binnenhalen bij openen en elke 10 minuten */
(function(){var _e=enterApp;enterApp=function(){_e();setTimeout(function(){intLoad().then(newcoFeedPull)},2500)}})();
setInterval(function(){if(document.visibilityState==='visible')newcoFeedPull()},10*60000);
(function(){var _l=intLoad;intLoad=async function(){var r=await _l();try{var u=document.getElementById('kbo_user');if(u&&!u.value&&r&&r.kbo_user){u.value=r.kbo_user;document.getElementById('kbo_pass').value=r.kbo_pass||''}}catch(e){}return r}})();


/* ===== Bestaande leads opnieuw controleren op een eigen website ===== */
async function dealFindSite(id,silent){var d=DATA.deals.find(function(x){return x.id===id});if(!d)return false;
  if(!silent)toast('Zoeken naar een website voor '+d.naam+'…');
  try{var r=await sb.functions.invoke('leadfinder',{body:{findSite:true,name:d.naam}});var u=(r.data||{}).url||'';
    if(u){d.website=u;d.online='Website gevonden (niet op Google-profiel)';d.note=(d.note?d.note+'\n':'')+'Website: '+u+' (niet op Google-profiel)';(d.log=d.log||[]).push({t:Date.now(),txt:'🔎 Website gevonden: '+u});saveData();if(!silent){toast('✅ Website gevonden: '+u.replace(/^https?:\/\/(www\.)?/,''));closeM();vDeal(id)}return true}
    else{d.siteChecked=today();saveData();if(!silent)toast('Geen eigen website gevonden voor '+d.naam);return false}
  }catch(e){if(!silent)toast('Zoeken mislukt: '+e.message,true);return false}}
function dealNoSite(d){return !d.website&&/geen website/i.test((d.online||'')+' '+(d.note||'')+' '+((d.flags||[]).join(' ')))&&!/Website:\s*http/i.test(d.note||'')}
async function recheckAllNoSite(){var list=DATA.deals.filter(function(d){return d.stage!=='gewonnen'&&d.stage!=='verloren'&&dealNoSite(d)&&!d.siteChecked});
  if(!list.length){toast('Geen leads meer om na te kijken');return}
  toast(list.length+' leads zonder website nakijken…');var n=0;
  for(var i=0;i<list.length;i+=4){var part=list.slice(i,i+4);var res=await Promise.all(part.map(function(d){return dealFindSite(d.id,true)}));n+=res.filter(Boolean).length}
  toast('✅ Klaar: bij '+n+' van de '+list.length+' leads toch een website gevonden');if(VIEW==='pipeline')rPipeline()}
(function(){var _v=vDeal;vDeal=function(id){_v(id);var d=DATA.deals.find(function(x){return x.id===id});if(!d||!dealNoSite(d))return;var f=document.getElementById('mFoot');if(f&&!f.querySelector('.recheckbtn'))f.insertAdjacentHTML('afterbegin','<button class="btn sm subtle recheckbtn" onclick="dealFindSite(\''+id+'\')">🔎 Toch een website?</button>')}})();
(function(){var _r=rPipeline;rPipeline=function(){_r();var n=DATA.deals.filter(function(d){return d.stage!=='gewonnen'&&d.stage!=='verloren'&&dealNoSite(d)&&!d.siteChecked}).length;if(!n)return;
  var ctrl=main().querySelector('.topbar > div:last-child');if(ctrl&&!ctrl.querySelector('.recheckall'))ctrl.insertAdjacentHTML('beforeend','<button class="btn subtle recheckall" onclick="recheckAllNoSite()" title="Zoekt via de bedrijfsnaam of leads zonder website er toch een hebben">🔎 Nakijken ('+n+')</button>')}})();



/* ===================================================================
   PIPELINE v3: status, regio, volgende stap en notities in één overzicht
   =================================================================== */
var BE_CITIES={
 'Oost-Vlaanderen':'gent,deinze,lokeren,aalst,oudenaarde,nevele,eeklo,dendermonde,sint-niklaas,zottegem,ninove,geraardsbergen,ronse,wetteren,wachtebeke,zelzate,evergem,lochristi,merelbeke,melle,destelbergen,de pinte,sint-martens-latem,lievegem,waarschoot,zomergem,lovendegem,aalter,knesselare,maldegem,assenede,kaprijke,sint-laureins,zulte,nazareth,kruisem,zwalm,horebeke,brakel,lierde,herzele,sint-lievens-houtem,erpe-mere,lede,wichelen,berlare,zele,hamme,waasmunster,temse,kruibeke,beveren,stekene,moerbeke,sint-gillis-waas,laarne,oosterzele,gavere,denderleeuw,haaltert,maarkedal,wortegem-petegem,kluisbergen,drongen,mariakerke,wondelgem,ledeberg,gentbrugge,sint-amandsberg,oostakker,zwijnaarde,merelbeke-melle,kalken,landegem,vosselare,hansbeke,sint-denijs-westrem,afsnee,astene,petegem,bachte-maria-leerne,machelen-aan-de-leie,ursel,oosteeklo',
 'West-Vlaanderen':'brugge,kortrijk,waregem,tielt,oostende,roeselare,ieper,knokke-heist,knokke,blankenberge,de haan,middelkerke,nieuwpoort,koksijde,de panne,veurne,diksmuide,poperinge,menen,wevelgem,harelbeke,kuurne,lendelede,izegem,ingelmunster,meulebeke,pittem,ruiselede,wingene,oostkamp,beernem,zedelgem,torhout,lichtervelde,hooglede,staden,moorslede,zonnebeke,wervik,heuvelland,mesen,vleteren,alveringem,lo-reninge,houthulst,langemark-poelkapelle,kortemark,koekelare,gistel,oudenburg,jabbeke,damme,zuienkerke,bredene,deerlijk,anzegem,avelgem,spiere-helkijn,zwevegem,dentergem,oostrozebeke,wielsbeke,ledegem,ardooie,beveren-leie,sint-eloois-vijve,desselgem,sint-andries,assebroek,sint-kruis,heule,marke,bissegem,aarsele,kanegem',
 'Antwerpen':'antwerpen,antwerp,mechelen,turnhout,lier,mol,geel,herentals,boom,mortsel,kontich,edegem,hove,boechout,wommelgem,schoten,brasschaat,kapellen,stabroek,zoersel,malle,brecht,wuustwezel,kalmthout,essen,hoogstraten,rijkevorsel,beerse,vosselaar,oud-turnhout,arendonk,retie,dessel,balen,meerhout,laakdal,westerlo,herselt,hulshout,heist-op-den-berg,putte,bonheiden,sint-katelijne-waver,duffel,rumst,niel,schelle,hemiksem,aartselaar,wijnegem,ranst,zandhoven,grobbendonde,grobbendonk,vorselaar,nijlen,berlaar,willebroek,puurs,bornem,sint-amands,deurne,berchem,borgerhout,merksem,ekeren,hoboken,wilrijk,zwijndrecht,olen,kasterlee,lille,lint,schilde,zoersel',
 'Vlaams-Brabant':'leuven,vilvoorde,halle,aarschot,diest,tienen,zaventem,dilbeek,asse,grimbergen,machelen,wemmel,overijse,tervuren,kortenberg,herent,rotselaar,haacht,kampenhout,steenokkerzeel,zemst,kapelle-op-den-bos,londerzeel,meise,merchtem,opwijk,affligem,liedekerke,ternat,lennik,gooik,pepingen,beersel,sint-pieters-leeuw,drogenbos,linkebeek,sint-genesius-rode,hoeilaart,huldenberg,bertem,oud-heverlee,bierbeek,boutersem,holsbeek,lubbeek,glabbeek,tielt-winge,bekkevoort,scherpenheuvel-zichem,begijnendijk,tremelo,keerbergen,boortmeerbeek,landen,linter,zoutleeuw,geetbets,kortenaken,hoegaarden,kraainem,wezembeek-oppem,roosdaal,herne,galmaarden,bever,heverlee,kessel-lo,wilsele',
 'Limburg':'hasselt,genk,sint-truiden,tongeren,beringen,lommel,maasmechelen,bilzen,diepenbeek,zonhoven,houthalen-helchteren,heusden-zolder,lummen,herk-de-stad,halen,nieuwerkerken,alken,wellen,kortessem,borgloon,heers,gingelom,riemst,lanaken,dilsen-stokkem,maaseik,kinrooi,bree,bocholt,peer,hamont-achel,neerpelt,pelt,overpelt,hechtel-eksel,leopoldsburg,tessenderlo,ham,oudsbergen,opglabbeek,meeuwen-gruitrode,as,zutendaal,hoeselt,voeren,herstappe',
 'Brussel':'brussel,brussels,bruxelles,anderlecht,elsene,ixelles,etterbeek,schaarbeek,schaerbeek,ukkel,uccle,vorst,forest,jette,laken,molenbeek,sint-jans-molenbeek,sint-gillis,saint-gilles,oudergem,auderghem,watermaal-bosvoorde,sint-lambrechts-woluwe,sint-pieters-woluwe,evere,ganshoren,koekelberg,sint-agatha-berchem,sint-joost-ten-node',
 'Waals-Brabant':'waver,wavre,nijvel,nivelles,ottignies,louvain-la-neuve,waterloo,braine-l\'alleud,eigenbrakel,tubize,rixensart,genval,jodoigne,la hulpe,lasne,genappe',
 'Henegouwen':'charleroi,bergen,mons,doornik,tournai,moeskroen,mouscron,la louvière,ath,binche,soignies,edingen,enghien,lessines,peruwelz,comines',
 'Luik':'luik,liège,liege,verviers,seraing,herstal,eupen,spa,huy,waremme,sankt vith',
 'Namen':'namen,namur,dinant,gembloux,andenne,ciney,philippeville',
 'Luxemburg':'aarlen,arlon,bastogne,marche-en-famenne,libramont,durbuy,bouillon,virton'};
var BE_CITYMAP=(function(){var m={};Object.keys(BE_CITIES).forEach(function(p){BE_CITIES[p].split(',').forEach(function(c){m[c.trim()]=p})});return m})();
var CITY_NL={antwerp:'Antwerpen',brussels:'Brussel',bruxelles:'Brussel',ghent:'Gent',bruges:'Brugge',louvain:'Leuven',liege:'Luik','liège':'Luik',namur:'Namen',mons:'Bergen',munich:'München',milan:'Milaan',lisbon:'Lissabon',paris:'Parijs',rome:'Rome'};
var FOREIGN={amsterdam:'Nederland',rotterdam:'Nederland',utrecht:'Nederland','den haag':'Nederland',eindhoven:'Nederland',breda:'Nederland',maastricht:'Nederland',paris:'Frankrijk',lyon:'Frankrijk',lille:'Frankrijk',marseille:'Frankrijk',berlin:'Duitsland',munich:'Duitsland','münchen':'Duitsland',hamburg:'Duitsland','köln':'Duitsland',cologne:'Duitsland',barcelona:'Spanje',madrid:'Spanje',valencia:'Spanje',milan:'Italië',rome:'Italië',lisbon:'Portugal',porto:'Portugal',london:'Verenigd Koninkrijk',ottawa:'VS / Canada',vancouver:'VS / Canada',toronto:'VS / Canada',surrey:'VS / Canada'};
function titleCase(s){return String(s||'').toLowerCase().replace(/(^|[\s\-'(])([a-zà-ÿ])/g,function(a,b,c){return b+c.toUpperCase()})}
function dealRegion(d){if(d._rg&&d._rgK===(d.plaats||'')+'|'+(d.tel||''))return d._rg;
  var raw=String(d.plaats||'').trim();var low=raw.toLowerCase();var main=low.replace(/\s*\(.*\)\s*/g,'').trim();var sub=(/\(([^)]+)\)/.exec(low)||[])[1]||'';
  var tel=String(d.tel||'').replace(/[^\d+()]/g,'');var land='',prov='',stad='';
  var provHit=PROVS.filter(function(p){return p.toLowerCase()===main})[0];
  if(provHit){land='België';prov=provHit}
  else if(BE_CITYMAP[main]||BE_CITYMAP[sub]){land='België';prov=BE_CITYMAP[main]||BE_CITYMAP[sub];stad=CITY_NL[main]||titleCase(main)}
  else if(FOREIGN[main]){land=FOREIGN[main];stad=CITY_NL[main]||titleCase(main)}
  else{var z=/\b(\d{4})\b/.exec(raw);if(z&&zipProv(z[1])){land='België';prov=zipProv(z[1])}
    stad=titleCase(main);
    if(!land){if(/^\+32|^0[1-9]/.test(tel))land='België';else if(/^\+1|^\(\d{3}\)/.test(tel))land='VS / Canada';else if(/^\+31/.test(tel))land='Nederland';else if(/^\+33/.test(tel))land='Frankrijk';else if(/^\+49/.test(tel))land='Duitsland';else if(/^\+34/.test(tel))land='Spanje';else if(/^\+39/.test(tel))land='Italië';else if(/^\+351/.test(tel))land='Portugal';else if(/^\+44/.test(tel))land='Verenigd Koninkrijk';else land=raw?'Buitenland (overig)':'Onbekend'}}
  var r={land:land,prov:land==='België'?(prov||'België – andere'):'',stad:stad,be:land==='België'};
  r.groep=r.be?r.prov:'🌍 '+land;
  try{Object.defineProperty(d,'_rg',{value:r,enumerable:false,configurable:true,writable:true});Object.defineProperty(d,'_rgK',{value:(d.plaats||'')+'|'+(d.tel||''),enumerable:false,configurable:true,writable:true})}catch(e){}
  return r}
function provShort(p){return {'Oost-Vlaanderen':'O-Vl','West-Vlaanderen':'W-Vl','Vlaams-Brabant':'Vl-Br','Waals-Brabant':'W-Br'}[p]||p}

/* ---- status ---- */
function dContacts(d){return (d.contacten||[]).filter(function(c){return c&&c.t})}
function dContacted(d){return d.stage!=='nieuw'||dContacts(d).length>0}
function dLast(d){var c=dContacts(d);if(c.length){var l=c[c.length-1];return {date:new Date(l.t).toISOString().slice(0,10),kanaal:l.kanaal||''}}
  if(d.stage!=='nieuw'&&d.laatstContact)return {date:d.laatstContact,kanaal:d.kanaal||''};return null}
function daysSince(iso){if(!iso)return null;return Math.floor((new Date(today()+'T00:00:00')-new Date(iso+'T00:00:00'))/864e5)}
function dOpen(d){return d.stage!=='gewonnen'&&d.stage!=='verloren'}
function dFollow(d){if(!d.follow)return '';var l=dLast(d);if(l&&l.date&&d.follow<l.date)return '';return d.follow}
function dDue(d){if(!dOpen(d))return false;var t=today();var f=dFollow(d);if(f)return f<=t;
  if(d.stage==='gecontacteerd'){var l=dLast(d);return !!(l&&daysSince(l.date)>=5)}return false}
function dNote(d){var l=(d.log||[]).filter(function(x){return x&&x.note});return l.length?l[l.length-1]:null}
var PTABS=[
 ['todo','⏰','Te doen',function(d){return dDue(d)},'Opvolging gepland voor vandaag of eerder, of al 5+ dagen geen reactie'],
 ['nieuw','🆕','Nog te contacteren',function(d){return d.stage==='nieuw'&&!dContacted(d)},'Nog nooit gecontacteerd'],
 ['wacht','📨','Gecontacteerd',function(d){return d.stage==='gecontacteerd'||(d.stage==='nieuw'&&dContacted(d))},'Bericht gestuurd, wacht op reactie'],
 ['lopend','💬','Lopend',function(d){return /gesprek|demo|offerte/.test(d.stage)},'In gesprek, demo of offerte'],
 ['klant','✅','Klant',function(d){return d.stage==='gewonnen'},''],
 ['verloren','❌','Verloren',function(d){return d.stage==='verloren'},''],
 ['alle','📋','Alles',function(){return true},'']];
var P3=(function(){var s={};try{s=JSON.parse(localStorage.getItem('pipe3')||'{}')}catch(e){}return {tab:s.tab||'todo',reg:s.reg||'alle',stad:s.stad||'alle',grp:s.grp||'regio',closed:s.closed||{},lim:60}})();
function p3Save(){try{localStorage.setItem('pipe3',JSON.stringify({tab:P3.tab,reg:P3.reg,stad:P3.stad,grp:P3.grp,closed:P3.closed}))}catch(e){}}
function p3Set(k,v){P3[k]=v;if(k==='reg')P3.stad='alle';if(k!=='closed')P3.lim=60;p3Save();rPipeline()}
function p3Grp(g){P3.closed[g]=!P3.closed[g];p3Save();rPipeline()}
function p3RegOk(d){var r=dealRegion(d);var v=P3.reg;
  if(v==='alle')return true;if(v==='be')return r.be;if(v==='buiten')return !r.be;
  if(v.indexOf('prov:')===0)return r.be&&r.prov===v.slice(5);if(v.indexOf('land:')===0)return r.land===v.slice(5);return true}

(function(){var st=document.createElement('style');st.textContent=
 '.p3tabs{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px;margin:0 0 12px}'+
 '.p3tab{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:9px 10px;cursor:pointer;text-align:left;color:var(--text);min-width:0}'+
 '.p3tab .n{font-family:var(--disp);font-size:1.35rem;font-weight:800;line-height:1.1}.p3tab .l{font-size:.74rem;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
 '.p3tab.on{border-color:#FBBF24;background:rgba(251,191,36,.12)}.p3tab.hot .n{color:var(--red)}'+
 '.p3filters{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px}'+
 '.p3filters select{width:auto;min-width:150px;padding:7px 10px!important;border-radius:10px}'+
 '.p3progress{height:8px;border-radius:6px;background:var(--track);overflow:hidden;margin:4px 0 12px}.p3progress i{display:block;height:100%;background:linear-gradient(90deg,#4ADE80,#60A5FA)}'+
 '.p3list{background:var(--panel);border:1px solid var(--line);border-radius:14px;overflow:hidden}'+
 '.p3gh{display:flex;justify-content:space-between;align-items:center;padding:9px 14px;background:var(--bg2);font-weight:700;font-size:.84rem;cursor:pointer;border-bottom:1px solid var(--line);position:sticky;top:0;z-index:1}'+
 '.p3gh span.c{color:var(--muted);font-weight:500}'+
 '.p3r{display:grid;grid-template-columns:5px minmax(0,1.7fr) 140px minmax(0,1.15fr) minmax(0,1.5fr) auto;gap:12px;align-items:center;padding:9px 14px 9px 0;border-bottom:1px solid var(--line)}'+
 '.p3r:hover{background:var(--panel2)}.p3r .bar{align-self:stretch;border-radius:0 4px 4px 0}'+
 '.p3r .nm{font-weight:700;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.p3r .nm:hover{text-decoration:underline}'+
 '.p3r .sb{font-size:.75rem;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'+
 '.p3r select{padding:5px 8px!important;font-size:.8rem!important;border-radius:9px;width:100%}'+
 '.p3r .ok{color:var(--green);font-weight:600;font-size:.82rem}.p3r .no{color:var(--amber);font-weight:600;font-size:.82rem}.p3r .late{color:var(--red);font-weight:700}'+
 '.p3r .nx{font-size:.82rem;cursor:pointer}.p3r .nt{font-size:.75rem;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer}'+
 '.p3r .ac{display:flex;gap:5px;justify-content:flex-end}'+
 '.p3r .ac a,.p3r .ac button{background:var(--panel2);border:1px solid var(--line);color:var(--text);border-radius:9px;padding:6px 9px;font-size:.85rem;cursor:pointer;text-decoration:none;min-height:0;line-height:1}'+
 '.p3r .ac .up{background:#FBBF24;color:#111;border-color:#FBBF24;font-weight:700}'+
 '.p3more{padding:12px;text-align:center}'+
 '.chipset{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 12px}.chipset button{background:var(--panel2);border:1px solid var(--line);color:var(--text);border-radius:20px;padding:7px 12px;font-size:.83rem;cursor:pointer}'+
 '.chipset button.on{background:#FBBF24;color:#111;border-color:#FBBF24;font-weight:700}'+
 '@media(max-width:1100px){.p3tabs{grid-template-columns:repeat(4,minmax(0,1fr))}}'+
 '@media(max-width:760px){.p3tabs{grid-template-columns:repeat(3,minmax(0,1fr))}.p3tab .n{font-size:1.1rem}'+
 '.p3r{grid-template-columns:5px minmax(0,1fr) minmax(0,1fr);grid-template-areas:"b n s" "b c x" "b a a";row-gap:6px;padding-right:12px}'+
 '.p3r .bar{grid-area:b}.p3r .c1{grid-area:n}.p3r .c2{grid-area:s;width:130px}.p3r .c3{grid-area:c}.p3r .c4{grid-area:x}.p3r .ac{grid-area:a;justify-content:flex-start;flex-wrap:wrap}'+
 '.p3filters select{flex:1 1 45%;min-width:0}.p3tab .l{white-space:normal;line-height:1.2}'+
 '.p3top .segtabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.p3top .segtab{padding:7px 8px;font-size:.78rem;flex-direction:column;align-items:flex-start;gap:2px}'+
 '.p3top .topbar > div:last-child{display:grid!important;grid-template-columns:1fr 1fr;gap:6px}.p3top .topbar > div:last-child .searchbox{grid-column:1/-1}.p3top .topbar .btn{padding:9px 10px;font-size:.84rem}}';
 document.head.appendChild(st)})();

function p3Row(d){var r=dealRegion(d);var seg=(typeof dealSeg==='function')?dealSeg(d):'web';var col=(SEG[seg]||SEG.web).color;var t=today();
  var l=dLast(d);var n=dNote(d);var id=d.id.replace(/'/g,"\\'");
  var contact=l?'<div class="ok">✓ '+fmtD(l.date).slice(0,5)+(l.kanaal?' · '+esc(l.kanaal):'')+'</div><div class="sb">'+(daysSince(l.date)===0?'vandaag':daysSince(l.date)+' d geleden')+'</div>':'<div class="no">✗ Nog niet</div><div class="sb">gecontacteerd</div>';
  var fo=dFollow(d);var next=fo?'<span class="'+(fo<=t?'late':'')+'">⏰ '+fmtD(fo).slice(0,5)+'</span> '+esc(d.volgendeActie||'Opvolgen'):(dOpen(d)?(d.stage==='nieuw'&&!dContacted(d)?'<span class="no">→ Eerste bericht sturen</span>':(dDue(d)?'<span class="late">→ Opvolgen (geen reactie)</span>':'<span class="sb">+ volgende stap plannen</span>')):'<span class="sb">–</span>');
  var place=[r.stad,r.be?provShort(r.prov):r.land].filter(Boolean).join(' · ');
  return '<div class="p3r"><div class="bar" style="background:'+col+'"></div>'+
   '<div class="c1" style="min-width:0"><div class="nm" onclick="vDeal(\''+id+'\')" title="'+esc(d.naam)+'">'+esc(d.naam)+'</div><div class="sb">📍 '+esc(place||'?')+(d.cat?' · '+esc(d.cat):'')+(d.value?' · '+eur(d.value):'')+'</div><div class="sb">'+pipelineWebsiteHTML(d)+'</div></div>'+
   '<div class="c2"><select onchange="pipeStageSet(\''+id+'\',this.value)">'+STAGES.map(function(s){return '<option value="'+s[0]+'" '+(s[0]===d.stage?'selected':'')+'>'+s[1]+'</option>'}).join('')+'</select></div>'+
   '<div class="c3" style="min-width:0">'+contact+'</div>'+
   '<div class="c4" style="min-width:0"><div class="nx" onclick="pUpd(\''+id+'\')">'+next+'</div>'+(n?'<div class="nt" onclick="pUpd(\''+id+'\')" title="'+esc(n.note)+'">📝 '+esc(n.note)+'</div>':'')+'</div>'+
   '<div class="ac">'+(isMobile(d.tel)?'<a title="WhatsApp" href="'+dealWa(d)+'" target="_blank" rel="noopener" onclick="pipeWaLog(event,\''+id+'\')">💬</a>':'')+
   (d.tel?'<a title="Bellen" href="tel:'+esc(String(d.tel).replace(/[^\d+]/g,''))+'" onclick="setTimeout(function(){pUpd(\''+id+'\',\'Gebeld\')},400)">📞</a>':'')+
   (d.email?'<button title="Mail" onclick="quickContact(event,\''+id+'\',\'E-mail\')">✉</button>':'')+
   '<button class="up" title="Contact, resultaat, notitie of volgende stap" onclick="pUpd(\''+id+'\')">📝 Update</button></div></div>'}

(function(){var _rP=rPipeline;rPipeline=function(){_rP();if(PIPEVIEW!=='lijst')return;
  var old=main().querySelector('.pl-wrap');var box=old?old.parentNode:main().querySelector('.pipewrap');if(!box)return;
  var q=(typeof PIPEQ!=='undefined'?PIPEQ:'').toLowerCase();
  var base=DATA.deals.filter(function(d){return (typeof PIPESEG==='undefined'||PIPESEG==='alle'||dealSeg(d)===PIPESEG)&&(!q||(d.naam+' '+(d.plaats||'')+' '+(d.cat||'')+' '+(d.tel||'')+' '+(d.email||'')).toLowerCase().indexOf(q)>=0)});
  var inReg=base.filter(p3RegOk);
  var inStad=P3.stad==='alle'?inReg:inReg.filter(function(d){return dealRegion(d).stad===P3.stad});
  var tabFn=(PTABS.filter(function(x){return x[0]===P3.tab})[0]||PTABS[0])[3];
  /* tabs */
  var tabs='<div class="p3tabs">'+PTABS.map(function(tb){var n=inStad.filter(tb[3]).length;return '<button class="p3tab'+(P3.tab===tb[0]?' on':'')+(tb[0]==='todo'&&n?' hot':'')+'" title="'+esc(tb[4])+'" onclick="p3Set(\'tab\',\''+tb[0]+'\')"><div class="n">'+n+'</div><div class="l">'+tb[1]+' '+tb[2]+'</div></button>'}).join('')+'</div>';
  var open=inStad.filter(dOpen);var cont=open.filter(dContacted).length;var pct=open.length?Math.round(cont/open.length*100):0;
  var prog='<div class="hint" style="margin:0">'+cont+' van de '+open.length+' open leads al gecontacteerd ('+pct+'%)</div><div class="p3progress"><i style="width:'+pct+'%"></i></div>';
  /* regio-filter met aantallen */
  var cnt={},lands={};base.forEach(function(d){var r=dealRegion(d);if(r.be)cnt[r.prov]=(cnt[r.prov]||0)+1;else lands[r.land]=(lands[r.land]||0)+1});
  var beN=base.filter(function(d){return dealRegion(d).be}).length;
  var regSel='<select onchange="p3Set(\'reg\',this.value)"><option value="alle">🗺️ Alle regio’s ('+base.length+')</option><option value="be" '+(P3.reg==='be'?'selected':'')+'>🇧🇪 Heel België ('+beN+')</option>'+
   PROVS.concat(['België – andere']).filter(function(p){return cnt[p]}).map(function(p){return '<option value="prov:'+esc(p)+'" '+(P3.reg==='prov:'+p?'selected':'')+'>&nbsp;&nbsp;'+esc(p)+' ('+cnt[p]+')</option>'}).join('')+
   '<option value="buiten" '+(P3.reg==='buiten'?'selected':'')+'>🌍 Buitenland ('+(base.length-beN)+')</option>'+
   Object.keys(lands).sort().map(function(l){return '<option value="land:'+esc(l)+'" '+(P3.reg==='land:'+l?'selected':'')+'>&nbsp;&nbsp;'+esc(l)+' ('+lands[l]+')</option>'}).join('')+'</select>';
  var sc={};inReg.forEach(function(d){var s=dealRegion(d).stad;if(s)sc[s]=(sc[s]||0)+1});
  var stadSel='<select onchange="p3Set(\'stad\',this.value)"><option value="alle">📍 Alle gemeenten</option>'+Object.keys(sc).sort().map(function(s){return '<option '+(P3.stad===s?'selected':'')+' value="'+esc(s)+'">'+esc(s)+' ('+sc[s]+')</option>'}).join('')+'</select>';
  var grpSel='<select onchange="p3Set(\'grp\',this.value)"><option value="regio" '+(P3.grp==='regio'?'selected':'')+'>Groeperen per regio</option><option value="stad" '+(P3.grp==='stad'?'selected':'')+'>Groeperen per gemeente</option><option value="fase" '+(P3.grp==='fase'?'selected':'')+'>Groeperen per fase</option><option value="geen" '+(P3.grp==='geen'?'selected':'')+'>Niet groeperen</option></select>';
  var filters='<div class="p3filters">'+regSel+stadSel+grpSel+((P3.reg!=='alle'||P3.stad!=='alle')?'<button class="btn sm subtle" onclick="P3.reg=\'alle\';p3Set(\'stad\',\'alle\')">✕ Filter wissen</button>':'')+'</div>';
  /* lijst */
  var list=inStad.filter(tabFn);
  var si=function(d){return STAGES.findIndex(function(s){return s[0]===d.stage})};
  list.sort(function(a,b){
    if(P3.tab==='todo')return (dFollow(a)||'0').localeCompare(dFollow(b)||'0');
    if(P3.tab==='nieuw')return (Number(a.prio||9)-Number(b.prio||9))||(Number(b.rating||0)-Number(a.rating||0));
    if(P3.tab==='wacht'){var la=dLast(a),lb=dLast(b);return ((la&&la.date)||'').localeCompare((lb&&lb.date)||'')}
    return si(a)-si(b)||(a.follow||'9').localeCompare(b.follow||'9')});
  var keyOf=function(d){var r=dealRegion(d);return P3.grp==='regio'?r.groep:P3.grp==='stad'?((r.stad||'?')+(r.be?' ('+provShort(r.prov)+')':' – '+r.land)):P3.grp==='fase'?stageLabel(d.stage):''};
  var groups={},order=[];list.forEach(function(d){var k=keyOf(d);if(!groups[k]){groups[k]=[];order.push(k)}groups[k].push(d)});
  if(P3.grp==='regio')order.sort(function(a,b){var ia=PROVS.indexOf(a),ib=PROVS.indexOf(b);ia=ia<0?(a.indexOf('🌍')===0?100:50):ia;ib=ib<0?(b.indexOf('🌍')===0?100:50):ib;return ia-ib||a.localeCompare(b)});
  else if(P3.grp==='stad')order.sort(function(a,b){return groups[b].length-groups[a].length||a.localeCompare(b)});
  else if(P3.grp==='fase')order.sort(function(a,b){return STAGES.findIndex(function(s){return s[1]===a})-STAGES.findIndex(function(s){return s[1]===b})});
  var shown=0,html='';
  order.forEach(function(k){var g=groups[k];var closed=!!P3.closed[P3.grp+':'+k];
    if(P3.grp!=='geen')html+='<div class="p3gh" onclick="p3Grp(\''+esc((P3.grp+':'+k).replace(/'/g,"\\'"))+'\')"><span>'+(closed?'▸':'▾')+' '+esc(k)+'</span><span class="c">'+g.length+' leads · '+g.filter(dContacted).length+' gecontacteerd</span></div>';
    if(closed)return;g.forEach(function(d){if(shown<P3.lim){html+=p3Row(d);shown++}})});
  if(list.length>shown&&shown>=P3.lim)html+='<div class="p3more"><button class="btn sm subtle" onclick="P3.lim+=60;rPipeline()">Toon meer ('+(list.length-shown)+' resterend)</button></div>';
  var tb=PTABS.filter(function(x){return x[0]===P3.tab})[0];
  var emptyTxt={todo:'🎉 Niets meer op te volgen. Tijd om nieuwe leads te contacteren?',nieuw:'Iedereen in deze selectie is al gecontacteerd.',wacht:'Niemand in afwachting.',lopend:'Nog geen lopende gesprekken.',klant:'Nog geen klanten in deze selectie.',verloren:'Niets verloren 👍',alle:'Geen leads in deze selectie.'}[P3.tab];
  var out='<div>'+tabs+filters+prog+(tb&&tb[4]?'<div class="hint" style="margin:0 0 8px">'+tb[1]+' <b>'+tb[2]+'</b>: '+esc(tb[4])+'</div>':'')+
    '<div class="p3list">'+(html||'<div class="empty" style="padding:28px">'+emptyTxt+'</div>')+'</div></div>';
  var nb=document.createElement('div');nb.innerHTML=out;box.replaceWith(nb.firstChild);main().classList.add('p3top');
  var sub=main().querySelector('.topbar .sub');if(sub){var all=DATA.deals;sub.textContent=all.length+' leads · '+all.filter(dContacted).length+' gecontacteerd · '+all.filter(function(d){return d.stage==='nieuw'&&!dContacted(d)}).length+' nog niet · '+all.filter(dDue).length+' op te volgen · '+all.filter(function(d){return d.stage==='gewonnen'}).length+' klant'}
}})();

/* ---- snelle update: contact + resultaat + fase + notitie + volgende stap ---- */
var PU={};
var PU_RES=[['Geen antwoord','gecontacteerd','Opnieuw proberen',3],['Terugbellen','gecontacteerd','Terugbellen',1],['Interesse','gesprek','Afspraak / voorstel',2],['Demo gestuurd','demo','Demo bespreken',3],['Offerte gestuurd','offerte','Offerte opvolgen',4],['Geen interesse','verloren','',0],['Klant geworden','gewonnen','',0]];
function pUpd(id,kanaal){var d=DATA.deals.find(function(x){return x.id===id});if(!d)return;
  PU={id:id,kanaal:kanaal||'',res:'',stage:d.stage,follow:d.follow||'',actie:d.volgendeActie||''};
  var l=dLast(d);var n=dNote(d);var chips=function(key,arr){return '<div class="chipset" id="pu_'+key+'">'+arr.map(function(x){return '<button type="button" data-v="'+esc(x[0])+'" onclick="puPick(\''+key+'\',this)">'+x[1]+'</button>'}).join('')+'</div>'};
  openM(d.naam,
   '<div class="hint" style="margin:0 0 12px">'+esc([d.tel,d.email,dealRegion(d).stad].filter(Boolean).join(' · '))+'<br>Laatste contact: <b>'+(l?fmtD(l.date)+(l.kanaal?' via '+esc(l.kanaal):''):'nog niet')+'</b>'+(n?'<br>Laatste notitie: <i>'+esc(n.note)+'</i>':'')+'</div>'+
   '<label>1. Hoe had je contact?</label>'+chips('k',[['WhatsApp','💬 WhatsApp'],['Gebeld','📞 Gebeld'],['E-mail','✉ Gemaild'],['Langsgegaan','🚶 Langsgegaan'],['','Geen contact, enkel notitie']])+
   '<label>2. Resultaat</label>'+chips('r',PU_RES.map(function(r){return [r[0],r[0]]}))+
   '<div class="frow"><div class="fgroup"><label>Fase</label><select id="pu_stage">'+STAGES.map(function(s){return '<option value="'+s[0]+'" '+(s[0]===d.stage?'selected':'')+'>'+s[1]+'</option>'}).join('')+'</select></div>'+
   '<div class="fgroup"><label>Volgende stap</label><input id="pu_actie" value="'+esc(d.volgendeActie||'')+'" placeholder="bv. Terugbellen, demo tonen…"></div></div>'+
   '<label>Wanneer?</label>'+chips('f',[['','Geen'],['1','Morgen'],['3','Over 3 dagen'],['7','Over 1 week'],['14','Over 2 weken'],['30','Over 1 maand']])+
   '<input type="date" id="pu_date" value="'+esc(d.follow||'')+'" style="max-width:200px;margin:-4px 0 12px">'+
   '<div class="fgroup"><label>Notitie</label><textarea id="pu_note" rows="3" placeholder="Wat werd er gezegd? bv. eigenaar is er pas na 17u, wil prijs voor webshop…"></textarea></div>'+
   ((d.log&&d.log.length)?'<details><summary style="cursor:pointer;font-size:.85rem;color:var(--muted)">Historiek ('+d.log.length+')</summary><ul class="activity" style="margin-top:8px">'+d.log.slice().reverse().slice(0,25).map(function(a){return '<li><span class="dot"></span><div>'+esc(a.txt)+'<time>'+new Date(a.t).toLocaleString('nl-BE')+'</time></div></li>'}).join('')+'</ul></details>':''),
   '<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn subtle" onclick="closeM();vDeal(\''+id+'\')">Volledige fiche</button><button class="btn" onclick="puSave()">✓ Opslaan</button>');
  if(kanaal){var b=document.querySelector('#pu_k button[data-v="'+kanaal+'"]');if(b)b.classList.add('on')}
  setTimeout(function(){var t=document.getElementById('pu_note');if(t&&window.innerWidth>760)t.focus()},80)}
function puPick(key,btn){var set=btn.parentNode;var was=btn.classList.contains('on');set.querySelectorAll('button').forEach(function(b){b.classList.remove('on')});if(!was)btn.classList.add('on');var v=was?null:btn.getAttribute('data-v');
  if(key==='k')PU.kanaal=v||'';
  if(key==='r'){PU.res=v||'';var r=PU_RES.filter(function(x){return x[0]===v})[0];if(r){document.getElementById('pu_stage').value=r[1];
      if(r[2])document.getElementById('pu_actie').value=r[2];
      if(r[3]){document.getElementById('pu_date').value=plusDays(today(),r[3]);document.querySelectorAll('#pu_f button').forEach(function(b){b.classList.toggle('on',b.getAttribute('data-v')===String(r[3]))})}
      else{document.getElementById('pu_date').value='';document.getElementById('pu_actie').value=''}
      if(!PU.kanaal&&v!=='Klant geworden'){}}}
  if(key==='f'){document.getElementById('pu_date').value=v?plusDays(today(),parseInt(v,10)):''}}
function puSave(){var d=DATA.deals.find(function(x){return x.id===PU.id});if(!d)return;
  var note=(document.getElementById('pu_note').value||'').trim();var st=document.getElementById('pu_stage').value;
  var actie=(document.getElementById('pu_actie').value||'').trim();var dt=document.getElementById('pu_date').value||'';
  var parts=[];
  if(PU.kanaal){(d.contacten=d.contacten||[]).push({t:Date.now(),kanaal:PU.kanaal});d.kanaal=PU.kanaal;d.laatstContact=today();parts.push({WhatsApp:'💬',Gebeld:'📞','E-mail':'✉',Langsgegaan:'🚶'}[PU.kanaal]+' '+PU.kanaal);logAct(PU.kanaal+' bij '+d.naam)}
  if(PU.res)parts.push(PU.res);
  if(note)parts.push('“'+note+'”');
  if(actie!==(d.volgendeActie||'')||dt!==(d.follow||'')){d.volgendeActie=actie;d.follow=dt;if(dt||actie)parts.push('Volgende: '+(actie||'opvolgen')+(dt?' op '+fmtD(dt):''))}
  if(PU.kanaal&&st==='nieuw')st='gecontacteerd';
  if(parts.length){var e={t:Date.now(),txt:parts.join(' · ')};if(note)e.note=note;(d.log=d.log||[]).push(e)}
  if(!dt&&PU.kanaal&&st==='gecontacteerd'&&!PU.res){d.follow=plusDays(today(),3);d.volgendeActie=d.volgendeActie||'Opvolgen'}
  if(st==='verloren'||st==='gewonnen'){if(st!==d.stage){d.follow='';d.volgendeActie=''}}
  closeM();
  if(st!==d.stage){setStage(d.id,st);saveData();if(st!=='gewonnen'&&VIEW==='pipeline')rPipeline()}
  else{try{atPushOne(d)}catch(e){}saveData();if(VIEW==='pipeline')rPipeline();else go(VIEW)}
  toast('✅ '+d.naam+' bijgewerkt')}
/* notities zichtbaar in de fiche + knop */
(function(){var _v=vDeal;vDeal=function(id){_v(id);var f=document.getElementById('mFoot');if(f&&!f.querySelector('.pupdbtn'))f.insertAdjacentHTML('afterbegin','<button class="btn sm pupdbtn" style="background:#FBBF24;color:#111" onclick="pUpd(\''+id+'\')">📝 Update / notitie</button>')}})();



(function(){var _g=go;go=function(v){try{main().classList.remove('p3top')}catch(e){}return _g.apply(this,arguments)}})();
/* ===== Garages: meerprijs occasiemodule (zelf wagens online zetten) ===== */
(function(){function ensure(){if(!DATA||!DATA.products)return;if(DATA.products.some(function(p){return /occasiemodule/i.test(p.name||'')}))return;
  DATA.products.push({id:nid('p'),name:'Occasiemodule (zelf wagens online zetten)',cat:'Modules',unit:'stuk',price:170,desc:'Beheerpagina waarop je zelf wagens toevoegt, aanpast of als verkocht markeert: foto’s, prijs, bouwjaar, kilometerstand, brandstof en opties. Met overzicht, filters en een contactknop per wagen.'});saveData()}
 var _e=enterApp;enterApp=function(){_e();setTimeout(ensure,4000)}})();
function isCarDealer(x){var t=((x.cat||'')+' '+(x.sector||'')+' '+(x.naam||x.name||'')).toLowerCase();return /garage|auto|occasion|car dealer|dealer|wagen|autobedrijf|car repair|used car/.test(t)&&!/carwash|car wash|band|polijst|detailing|verhuur/.test(t)}
function priceCars(){return priceOf(/^occasiemodule/i,'€170')}
function carLine(x){var naam=x.naam||x.name||'jullie zaak';return 'Verkopen jullie ook wagens? Dan kan ik er een occasiemodule bij zetten, zodat jullie zelf wagens online plaatsen met foto’s, prijs en kilometerstand, zonder mij te moeten bellen. Dat kost '+priceCars()+' extra (excl. btw), ook eenmalig.'}
function carInsert(txt,x){var m=/\n\n(Zal ik gratis|Ik maak gerust)/.exec(txt);if(!m)return txt+'\n\n'+carLine(x);return txt.slice(0,m.index)+'\n\n'+carLine(x)+txt.slice(m.index)}
(function(){var _w=waMsg;waMsg=function(x){var s=_w(x);try{if(dealSeg(x)!=='it'&&isCarDealer(x))s=carInsert(s,x)}catch(e){}return s};
 var _m=mailMsg;mailMsg=function(x){var o=_m(x);try{if(dealSeg(x)!=='it'&&isCarDealer(x))o.body=carInsert(o.body,x)}catch(e){}return o}})();


/* ===================================================================
   LEAD TOEVOEGEN v2: situatie aanvinken + live persoonlijk bericht
   =================================================================== */
var SITS=[
 ['geen','Geen website'],['social','Enkel Facebook / Instagram'],['oud','Website verouderd'],['mobiel','Niet goed op gsm'],
 ['kapot','Website werkt niet'],['traag','Website traag'],['onvindbaar','Slecht vindbaar op Google'],['gprofiel','Google-profiel onvolledig'],
 ['goedrev','Sterke reviews'],['weinigrev','Weinig reviews'],['reserv','Geen online reservatie / afspraken'],['shop','Verkoopt producten, geen webshop'],
 ['mail','Geen eigen e-mailadres (gmail/hotmail)'],['nieuw','Pas gestart'],['ok','Website is in orde']];
var SECTORS=['Kapper / barbier','Schoonheidssalon / nagels','Restaurant / café','Bakker / traiteur','Frituur / snack','Bouw / renovatie','Schilder','Elektricien / loodgieter','Dakwerken','Tuinaanleg','Garage / autohandel','Carwash / detailing','Poetsdienst','Winkel / boetiek','Fitness / coach','Fotograaf','Boekhouder / advocaat','Immo','Hotel / B&B','Ophaaldienst / afval / containers','Verhuisbedrijf','Transport / koerier','Taxi / chauffeur','Rijschool','Kinderopvang','Dierenarts / dierenzorg','Kinesist / therapeut','Tandarts / dokter','Apotheek / opticien','Bloemist','Slager / groentewinkel','Fietsen / motoren','Verwarming / HVAC','Zonnepanelen / installatie','Ramen / deuren / glas','Vloeren / keuken / meubelen','Stukadoor / tegelzetter','Alarm / beveiliging','Drukkerij / signalisatie','Evenementen / DJ / catering','Yoga / dans / sportclub','Opleiding / coaching','Marketing / reclame','IT-bedrijf / webdesign','Landbouw / tuinbouw','Vzw / vereniging','Anders'];
var BRONNEN=[['maps','Google Maps'],['fb','Facebook'],['ig','Instagram'],['voorbij','Voorbij gereden / langsgegaan'],['viavia','Via via / aanbeveling'],['kbo','Nieuw bedrijf (KBO)'],['anders','Anders']];
var LF2={sit:{},seg:'web'};
(function(){var st=document.createElement('style');st.textContent=
 '.sitchips{display:flex;flex-wrap:wrap;gap:7px;margin:6px 0 4px}.sitchips button{background:var(--panel2);border:1px solid var(--line);color:var(--text);border-radius:20px;padding:7px 12px;font-size:.82rem;cursor:pointer}'+
 '.sitchips button.on{background:#FBBF24;color:#111;border-color:#FBBF24;font-weight:700}'+
 '.lf2grid{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:18px}'+
 '.lf2prev{background:var(--bg2);border:1px solid var(--line);border-radius:14px;padding:12px;position:sticky;top:0}'+
 '.lf2prev pre{white-space:pre-wrap;font-family:inherit;font-size:.84rem;line-height:1.5;margin:8px 0 0;max-height:52vh;overflow:auto;color:var(--text)}'+
 '.lf2tabs{display:flex;gap:6px}.lf2tabs button{flex:1;background:var(--panel2);border:1px solid var(--line);color:var(--muted);border-radius:9px;padding:6px;font-size:.8rem;cursor:pointer}.lf2tabs button.on{color:var(--text);border-color:#FBBF24}'+
 '.sitpills{display:flex;flex-wrap:wrap;gap:5px;margin-top:4px}.sitpills span{font-size:.7rem;padding:2px 8px;border-radius:12px;background:rgba(251,191,36,.14);color:var(--amber);border:1px solid rgba(251,191,36,.35)}'+
 '@media(max-width:820px){.lf2grid{grid-template-columns:1fr}.lf2prev{position:static}}';
 document.head.appendChild(st)})();

function sitFromLegacy(d){var s={};if(!d)return s;var h=leadHay(d);var k=leadSituation(d);
  if(k==='geen')s.geen=1;if(k==='social')s.social=1;if(k==='kapot')s.kapot=1;if(k==='oud')s.oud=1;if(k==='ok')s.ok=1;
  if(/niet mobiel/.test(h))s.mobiel=1;var r=parseFloat(String(d.rating||'').replace(',','.'))||0,n=parseInt(d.reviews)||0;if(r>=4.3&&n>=8)s.goedrev=1;else if(n&&n<8)s.weinigrev=1;
  if(/nieuw bedrijf/i.test(d.cat||'')||d.bron==='KBO')s.nieuw=1;return s}

mDeal=function(id){var d=id?DATA.deals.find(function(x){return x.id===id}):null;
  LF2.sit={};(d&&d.sit&&d.sit.length?d.sit:Object.keys(sitFromLegacy(d))).forEach(function(k){LF2.sit[k]=1});
  LF2.seg=d?dealSeg(d):'web';LF2.tab='wa';
  var v=function(k){return esc(d&&d[k]!=null?String(d[k]):'')};
  var catVal=d?d.cat||'':'';
  openM(id?'Lead bewerken':'Lead toevoegen',
  '<div class="lf2grid"><div>'+
  '<div class="frow"><div class="fgroup"><label>Naam zaak *</label><input id="d_naam" value="'+v('naam')+'" oninput="lf2Prev()"></div><div class="fgroup"><label>Voornaam contactpersoon</label><input id="d_contact" value="'+v('contact')+'" placeholder="bv. Jan" oninput="lf2Prev()"></div></div>'+
  '<div class="frow"><div class="fgroup"><label>Sector</label><input id="d_cat" list="lf2sect" value="'+esc(catVal)+'" placeholder="Kies of typ…" oninput="lf2Prev()"><datalist id="lf2sect">'+SECTORS.map(function(s){return '<option value="'+esc(s)+'">'}).join('')+'</datalist></div><div class="fgroup"><label>Gemeente</label><input id="d_plaats" value="'+v('plaats')+'" oninput="lf2Prev()"></div></div>'+
  '<div class="frow"><div class="fgroup"><label>Telefoon</label><input id="d_tel" value="'+v('tel')+'"></div><div class="fgroup"><label>E-mail</label><input id="d_mail" value="'+v('email')+'" oninput="lf2Prev()"></div></div>'+
  '<div class="frow"><div class="fgroup"><label>Website (als ze er een hebben)</label><input id="d_web" value="'+v('website')+'" placeholder="www.…" oninput="lf2Prev()"></div><div class="fgroup"><label>Waar gezien?</label><select id="d_bron" onchange="lf2Prev()"><option value="">–</option>'+BRONNEN.map(function(b){return '<option value="'+b[0]+'" '+(d&&d.seen===b[0]?'selected':'')+'>'+b[1]+'</option>'}).join('')+'</select></div></div>'+
  '<label>Type klant</label><div class="sitchips" id="lf2seg">'+[['web','🌐 Website / kleine zaak'],['it','🛡️ IT & bedrijf']].map(function(s){return '<button type="button" data-k="'+s[0]+'" class="'+(LF2.seg===s[0]?'on':'')+'" onclick="lf2Seg(\''+s[0]+'\')">'+s[1]+'</button>'}).join('')+'</div>'+
  '<label style="margin-top:8px;display:block">Situatie (vink aan wat je zag)</label><div class="sitchips" id="lf2sit">'+SITS.map(function(s){return '<button type="button" data-k="'+s[0]+'" class="'+(LF2.sit[s[0]]?'on':'')+'" onclick="lf2Sit(\''+s[0]+'\')">'+s[1]+'</button>'}).join('')+'</div>'+
  '<div class="frow"><div class="fgroup"><label>Google-score (optioneel)</label><input id="d_rating" value="'+v('rating')+'" placeholder="4,8" oninput="lf2Prev()"></div><div class="fgroup"><label>Aantal reviews</label><input id="d_reviews" type="number" value="'+v('reviews')+'" oninput="lf2Prev()"></div></div>'+
  '<div class="fgroup"><label>Wat viel je op? (komt letterlijk in je bericht)</label><input id="d_obs" value="'+v('obs')+'" placeholder="bv. jullie taarten zien er echt top uit op Instagram" oninput="lf2Prev()"></div>'+
  '<div class="frow"><div class="fgroup"><label>Fase</label><select id="d_stage">'+STAGES.map(function(st){return '<option value="'+st[0]+'" '+((d?d.stage:'nieuw')===st[0]?'selected':'')+'>'+st[1]+'</option>'}).join('')+'</select></div><div class="fgroup"><label>Waarde €</label><input id="d_val" type="number" value="'+(d?d.value:279)+'"></div><div class="fgroup"><label>Opvolgen op</label><input id="d_follow" type="date" value="'+v('follow')+'"></div></div>'+
  '<div class="fgroup"><label>Interne notitie</label><textarea id="d_note" rows="2">'+v('note')+'</textarea></div>'+
  '</div><div><div class="lf2prev"><div class="lf2tabs"><button id="lf2t_wa" class="on" onclick="LF2.tab=\'wa\';lf2Prev()">💬 WhatsApp</button><button id="lf2t_mail" onclick="LF2.tab=\'mail\';lf2Prev()">✉ E-mail</button></div><pre id="lf2pre"></pre><div style="display:flex;gap:6px;margin-top:8px"><button class="btn sm subtle" onclick="lf2Copy()">📋 Kopieer</button></div><div class="hint" style="margin:6px 0 0">Past zich live aan terwijl je aanvinkt en invult.</div></div></div></div>',
  '<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn" onclick="saveDeal(\''+(id||'')+'\')">Opslaan</button>',true);
  lf2Prev()};
function lf2Seg(k){LF2.seg=k;document.querySelectorAll('#lf2seg button').forEach(function(b){b.classList.toggle('on',b.getAttribute('data-k')===k)});lf2Prev()}
function lf2Sit(k){LF2.sit[k]=!LF2.sit[k];
  var excl={geen:['oud','mobiel','kapot','traag','ok'],ok:['geen','kapot','oud'],goedrev:['weinigrev'],weinigrev:['goedrev']};
  if(LF2.sit[k]&&excl[k])excl[k].forEach(function(x){delete LF2.sit[x]});
  if(LF2.sit[k]&&['oud','mobiel','kapot','traag'].indexOf(k)>=0){delete LF2.sit.geen;delete LF2.sit.ok}
  document.querySelectorAll('#lf2sit button').forEach(function(b){b.classList.toggle('on',!!LF2.sit[b.getAttribute('data-k')])});lf2Prev()}
function lf2Read(){var g=function(i){var e=document.getElementById(i);return e?e.value.trim():''};
  return {naam:g('d_naam'),contact:g('d_contact'),cat:g('d_cat'),plaats:g('d_plaats'),tel:g('d_tel'),email:g('d_mail'),website:g('d_web'),seen:g('d_bron'),
   rating:g('d_rating'),reviews:g('d_reviews'),obs:g('d_obs'),sit:Object.keys(LF2.sit).filter(function(k){return LF2.sit[k]}),segment:LF2.seg}}
function lf2Prev(){var x=lf2Read();if(!x.naam)x.naam='[naam zaak]';var pre=document.getElementById('lf2pre');if(!pre)return;
  ['wa','mail'].forEach(function(t){var b=document.getElementById('lf2t_'+t);if(b)b.classList.toggle('on',LF2.tab===t)});
  if(LF2.tab==='mail'){var m=mailMsg(x);pre.textContent='Onderwerp: '+m.subject+'\n\n'+m.body}else pre.textContent=waMsg(x)}
function lf2Copy(){var t=document.getElementById('lf2pre').textContent;navigator.clipboard.writeText(t).then(function(){toast('Bericht gekopieerd')})}
saveDeal=function(id){var x=lf2Read();if(!x.naam){toast('Naam is verplicht',true);return}
  var o={naam:x.naam,contact:x.contact,cat:x.cat,plaats:x.plaats,tel:x.tel,email:x.email,website:x.website,seen:x.seen,rating:x.rating,reviews:x.reviews,obs:x.obs,sit:x.sit,segment:x.segment,
    value:parseFloat(document.getElementById('d_val').value)||0,stage:document.getElementById('d_stage').value,follow:document.getElementById('d_follow').value,note:document.getElementById('d_note').value.trim()};
  o.online=x.sit.indexOf('geen')>=0?'Geen website':x.sit.indexOf('social')>=0?'Enkel Facebook/Instagram':x.sit.indexOf('kapot')>=0?'Website werkt niet':(x.sit.indexOf('oud')>=0||x.sit.indexOf('mobiel')>=0)?'Website verouderd':(x.website?'Heeft website':'');
  if(id){var d=DATA.deals.find(function(q){return q.id===id});Object.assign(d,o);(d.log=d.log||[]).push({t:Date.now(),txt:'Gegevens/situatie bijgewerkt'});try{atPushOne(d)}catch(e){}}
  else{o.id=nid('deal');o.log=[{t:Date.now(),txt:'Lead handmatig toegevoegd'+(x.seen?' (gezien via '+(BRONNEN.filter(function(b){return b[0]===x.seen})[0]||[,''])[1]+')':'')}];o.created=Date.now();o.bron='handmatig';DATA.deals.push(o);logAct('Nieuwe lead: '+o.naam)}
  saveData();closeM();toast(id?'Lead bijgewerkt':'✅ Lead toegevoegd');if(VIEW==='pipeline')rPipeline();else go(VIEW)};

/* ---------- Berichten v4: gebouwd op de aangevinkte situatie ---------- */
function has(x,k){return (x.sit||[]).indexOf(k)>=0}
function sectorWord(x){var c=(x.cat||'').toLowerCase();var m={kapper:'kapper',barb:'barbier',schoonheid:'schoonheidssalon',nagel:'nagelstudio',restaurant:'restaurant',caf:'café',bakker:'bakker',traiteur:'traiteur',frituur:'frituur',bouw:'renovatie',renov:'renovatie',schilder:'schilder',elektr:'elektricien',loodgiet:'loodgieter',dak:'dakwerker',tuin:'tuinaannemer',garage:'garage',auto:'garage',carwash:'carwash',detail:'car detailing',poets:'poetsdienst',winkel:'winkel',boetiek:'boetiek',fitness:'personal trainer',coach:'coach',fotograaf:'fotograaf',boekhoud:'boekhouder',advoca:'advocaat',immo:'immokantoor',hotel:'hotel','b&b':'B&B'};
  for(var k in m)if(c.indexOf(k)>=0)return m[k];return ''}
function capF(s){s=String(s||'').trim();if(!s)return '';s=s.charAt(0).toUpperCase()+s.slice(1);return /[.!?]$/.test(s)?s:s+'.'}
function v4Opener(x,naam,stad){var o={maps:'Ik kwam '+naam+' tegen op Google Maps',fb:'Ik zag '+naam+' op Facebook',ig:'Ik zag jullie Instagram',voorbij:'Ik kwam onlangs voorbij jullie zaak',viavia:'Ik hoorde via via over '+naam,kbo:'Ik zag dat '+naam+' pas gestart is'}[x.seen]||'';
  var obs=String(x.obs||'').trim();
  if(o&&obs)return o+', en '+obs.replace(/\.$/,'')+'.';
  if(o)return o+'.';if(obs)return capF(obs);return ''}
function v4Problems(x,naam,stad){var p=[];var sw=sectorWord(x);
  if(has(x,'kapot'))p.push('Alleen: jullie website laadt niet (goed). Wie erop klikt, haakt meteen af.');
  else if(has(x,'geen')&&has(x,'social'))p.push('Ik vond wel jullie Facebook of Instagram, maar geen eigen website. Wie jullie via Google zoekt, vindt dus weinig.');
  else if(has(x,'geen'))p.push('Alleen vond ik geen eigen website. Wie jullie zoekt, komt enkel op Google Maps terecht en ziet niet wat jullie allemaal doen.');
  else if(has(x,'social'))p.push('Jullie werken vooral via Facebook of Instagram. Wie daar niet zit, vindt jullie op Google moeilijk.');
  var iss=[];if(has(x,'oud'))iss.push('oogt wat verouderd');if(has(x,'mobiel'))iss.push('werkt niet goed op gsm');if(has(x,'traag'))iss.push('laadt traag');
  if(iss.length)p.push('Jullie website '+iss.join(' en ')+'. Meer dan de helft van de mensen kijkt op hun gsm, dus daar gaan klanten verloren.');
  if(has(x,'onvindbaar')&&p.length<2)p.push('Als ik zoek op "'+(sw||'jullie diensten')+(stad?' '+stad:'')+'", komen jullie niet bovenaan, terwijl jullie concurrenten dat wel doen.');
  if(has(x,'gprofiel')&&p.length<2)p.push('Jullie Google-profiel is ook nog niet volledig, en daar kijken de meeste mensen eerst.');
  if(has(x,'reserv')&&p.length<2)p.push('Online reserveren of een afspraak boeken kan nog niet, terwijl veel mensen dat ’s avonds of in het weekend willen doen.');
  if(has(x,'shop')&&p.length<2)p.push('Jullie producten kunnen nog nergens online besteld worden.');
  if(has(x,'mail')&&dealSeg(x)==='it'&&p.length<2)p.push('Jullie mailen nog via een gratis adres. Een e-mailadres op jullie eigen domein oogt professioneler en is beter te beveiligen.');
  return p.slice(0,2)}
function v4Rev(x,after){var r=parseFloat(String(x.rating||'').replace(',','.'))||0,n=parseInt(x.reviews)||0;
  if(r>=4.3&&n>=8)return (after?'Jullie ':'Ik zag dat jullie ')+String(r).replace('.',',')+'★ '+(after?'op Google met '+n+' reviews zijn ook knap!':'hebben op Google met '+n+' reviews, knap!');
  if(has(x,'goedrev'))return 'Jullie reviews op Google zijn trouwens sterk!';return ''}
function v4Offer(x,it){var need=has(x,'geen')||has(x,'social')||has(x,'kapot')||has(x,'oud')||has(x,'mobiel')||has(x,'traag');
  var o=[];var ben=has(x,'reserv')?'mensen meteen zien wat jullie doen en jullie makkelijk contacteren':leadBenefit(x);
  if(need)o.push({t:'een nieuwe website waar '+ben,p:priceOf(/^website op maat/i,'€279')});
  if(has(x,'reserv'))o.push({t:'online reserveren of afspraken boeken',p:priceOf(/^reservatiemodule/i,'€170'),extra:need});
  if(has(x,'shop'))o.push(need?{t:'een webshop erbij',p:priceOf(/^webshopmodule/i,'€249'),extra:1}:{t:'een webshop op maat',p:priceOf(/^webshop op maat/i,'€499')});
  if(typeof isCarDealer==='function'&&isCarDealer(x)&&need)o.push({t:'een occasiemodule om zelf wagens online te zetten, als jullie ook wagens verkopen',p:priceOf(/^occasiemodule/i,'€170'),extra:1});
  if(has(x,'gprofiel'))o.push({t:'jullie Google-profiel volledig in orde',p:priceOf(/^google bedrijfsprofiel/i,'€49')});
  if(has(x,'onvindbaar')||(!need&&!o.length))o.push({t:'beter gevonden worden op Google (SEO)',p:priceOf(/^seo-start/i,'€89'),vanaf:1});
  if(has(x,'mail'))o.push({t:'een professioneel e-mailadres op jullie eigen naam',p:priceOf(/^professioneel e-mailadres/i,'€29'),jaar:1});
  return o.filter(function(i){return !i.extra})}
function v4ResaNote(x){return ''}
function v4PriceTxt(i){return (i.extra?'+':'')+(i.vanaf?'vanaf ':'')+i.p+(i.jaar?' per jaar':'')}
function v4Wa(x){var naam=x.naam||'jullie zaak';var vn=leadFirstName(x);var stad=leadCity(x);var hi=vn?'Hallo '+vn+'!':'Hallo!';
  var it=dealSeg(x)==='it';var out=[];
  var intro=(has(x,'nieuw')?'Proficiat met de start van '+naam+'! 🎉 ':'')+'Ik ben Giannis van Marleo uit Nevele'+(it?', ik help bedrijven met hun IT en beveiliging.':', ik maak websites voor zelfstandigen en kleine zaken'+(stad?' in de buurt van '+stad:'')+'.');
  out.push(hi+' '+intro);
  var op=v4Opener(x,naam,stad);var rev=v4Rev(x,!!op);
  var pr=v4Problems(x,naam,stad);
  var para=[op,rev.trim()].filter(Boolean).join(' ');if(para)out.push(para);if(pr.length)out.push(pr.join(' '));
  var of=v4Offer(x,it);
  if(it){out.push('Ik doe graag een gratis, korte check van jullie IT en e-mailbeveiliging: waar zitten de risico’s en wat kan beter. Vrijblijvend.');}
  else if(of.length){var first=of[0];var s='Mijn voorstel: '+first.t+'. Dat kost '+v4PriceTxt(first)+' (excl. btw)'+(first.jaar?'.':', eenmalig, zonder abonnement of verborgen kosten.');
    var rest=of.slice(1).map(function(i){return i.t+' ('+v4PriceTxt(i)+')'});if(rest.length)s+=' Ook mogelijk: '+rest.join(', ')+' (alle prijzen excl. btw).';out.push(s);if(v4ResaNote(x))out.push(v4ResaNote(x))}
  var need=has(x,'geen')||has(x,'social')||has(x,'kapot')||has(x,'oud')||has(x,'mobiel')||has(x,'traag');
  out.push(it?'Zal ik je even bellen?':(need?'Zal ik gratis een voorbeeld maken voor '+naam+'? Dan zie je eerst hoe het eruitziet, zonder verplichtingen.':'Zal ik je eens kort tonen wat ik zou doen? Vrijblijvend natuurlijk.'));
  return out.join('\n\n')+'\n\nGroeten,\nGiannis · Marleo'}
function v4Mail(x){var naam=x.naam||'jullie zaak';var vn=leadFirstName(x);var stad=leadCity(x);var it=dealSeg(x)==='it';
  var tel=((typeof coCfg==='function'?coCfg().phone:'')||'+32 456 92 00 25');
  var sign='\n\nMet vriendelijke groeten,\n\nGiannis Baert\nMarleo – websites & IT\n'+tel+' · giannis@marleo.tech\nmarleo.tech';
  var subj=has(x,'kapot')?'De website van '+naam+' laadt niet':has(x,'geen')?'Een website voor '+naam+'?':has(x,'social')?naam+' ook buiten Facebook vinden':(has(x,'oud')||has(x,'mobiel')||has(x,'traag'))?'Een frissere website voor '+naam+'?':has(x,'reserv')?'Online reserveren bij '+naam+'?':has(x,'onvindbaar')?naam+' beter vindbaar op Google':has(x,'nieuw')?'Proficiat met de start van '+naam+'!':'Een idee voor '+naam;
  var b=[(vn?'Dag '+vn+',':'Dag,')];
  b.push((has(x,'nieuw')?'Proficiat met de start van '+naam+'! ':'')+'Ik ben Giannis van Marleo uit Nevele. '+(it?'Ik help bedrijven met hun IT en beveiliging.':'Ik maak websites voor zelfstandigen en kleine zaken'+(stad?' in de buurt van '+stad:'')+'.'));
  var op=v4Opener(x,naam,stad);var rev=v4Rev(x,!!op);var p1=[op,rev.trim()].filter(Boolean).join(' ');if(p1)b.push(p1);
  var pr=v4Problems(x,naam,stad);if(pr.length)b.push(pr.join(' '));
  var of=v4Offer(x,it);
  if(!it&&of.length)b.push('Wat ik voorstel:\n'+of.map(function(i){return '• '+i.t.charAt(0).toUpperCase()+i.t.slice(1)+': '+v4PriceTxt(i)+(i.jaar?'':' eenmalig')}).join('\n')+'\n\nAlle prijzen zijn excl. btw, zonder abonnement of verborgen kosten.'+(v4ResaNote(x)?'\n\n'+v4ResaNote(x):''));
  if(it)b.push('Ik doe graag een gratis, korte check van jullie IT en e-mailbeveiliging: waar zitten de risico’s en wat kan beter. Past een gesprek van 10 minuten deze week?');
  else{var need=has(x,'geen')||has(x,'social')||has(x,'kapot')||has(x,'oud')||has(x,'mobiel')||has(x,'traag');
    b.push(need?'Ik maak gerust eerst een gratis voorbeeld voor '+naam+', zodat je ziet hoe het eruitziet. Antwoorden op deze mail volstaat.':'Zal ik je kort tonen wat ik zou aanpassen? Antwoorden op deze mail volstaat.')}
  return {subject:subj,body:b.join('\n\n')+sign}}
(function(){var _w=waMsg,_m=mailMsg;
  waMsg=function(x){if(x&&((x.sit&&x.sit.length)||x.obs||x.seen))return v4Wa(x);return _w(x)};
  mailMsg=function(x){if(x&&((x.sit&&x.sit.length)||x.obs||x.seen))return v4Mail(x);return _m(x)}})();

/* situatie zichtbaar in de fiche + knop om te bewerken */
(function(){var _v=vDeal;vDeal=function(id){_v(id);var d=DATA.deals.find(function(x){return x.id===id});if(!d)return;
  var body=document.getElementById('mBody');var sit=(d.sit&&d.sit.length)?d.sit:Object.keys(sitFromLegacy(d));
  if(body&&!body.querySelector('.sitbox')){var h='<div class="sitbox" style="margin:0 0 12px"><div class="lbl">Situatie</div><div class="sitpills">'+(sit.length?sit.map(function(k){var s=SITS.filter(function(q){return q[0]===k})[0];return '<span>'+esc(s?s[1]:k)+'</span>'}).join(''):'<span style="opacity:.7">nog niets aangevinkt</span>')+'</div>'+(d.obs?'<div class="hint" style="margin:6px 0 0">Opgevallen: '+esc(d.obs)+'</div>':'')+'</div>';body.insertAdjacentHTML('afterbegin',h)}
  if(body)body.innerHTML=body.innerHTML.replace(/>, </g,'>–<');
  var f=document.getElementById('mFoot');if(f){f.classList.add('dealfoot');f.querySelectorAll('button').forEach(function(b){if(b.textContent.trim()==='Bewerken')b.innerHTML='✅ Situatie &amp; gegevens'})}}})();
(function(){var st=document.createElement('style');st.textContent='#mFoot.dealfoot{flex-wrap:wrap;gap:6px;justify-content:flex-end}#mFoot.dealfoot .btn{padding:8px 12px;font-size:.8rem;min-height:0}';document.head.appendChild(st)})();
/* knoppen hernoemen */
(function(){var _r=rPipeline;rPipeline=function(){_r();main().querySelectorAll('.topbar button').forEach(function(b){if(/Nieuwe deal/.test(b.textContent))b.textContent='+ Lead toevoegen'})}})();


/* ================= Agenda v2: afspraken bij leads/klanten, Google Meet automatisch ================= */
var AG2={view:'lijst',sel:{},pending:false};
try{AG2.view=localStorage.getItem('ag2view')||'lijst'}catch(e){}
var AKINDS=[['meet','📹 Google Meet'],['klant','📍 Bij klant'],['tel','📞 Telefonisch'],['kantoor','🏢 Bij ons']];
function akLabel(k){var r=AKINDS.filter(function(x){return x[0]===k})[0];return r?r[1]:'📅 Afspraak'}
function ag2Today(){var n=new Date();return n.getFullYear()+'-'+String(n.getMonth()+1).padStart(2,'0')+'-'+String(n.getDate()).padStart(2,'0')}
function ag2Who(a){if(a.dealId){var d=DATA.deals.find(function(x){return x.id===a.dealId});if(d)return {t:'lead',n:d.naam,id:d.id,d:d}}
  if(a.customerId){var c=customer(a.customerId);if(c)return {t:'klant',n:c.name,id:c.id,c:c}}return null}
function ag2Open(a){var w=ag2Who(a);return w?(w.t==='lead'?'vDeal(\''+w.id+'\')':'go(\'customers\')'):''}
function ag2Dur(m){return m>=60&&m%60===0?(m/60)+' u':m+' min'}
function ag2DayLabel(ds){var t=ag2Today();var d=new Date(ds+'T12:00:00');var n=['zondag','maandag','dinsdag','woensdag','donderdag','vrijdag','zaterdag'][d.getDay()];
  var tm=new Date();tm.setDate(tm.getDate()+1);var tms=tm.getFullYear()+'-'+String(tm.getMonth()+1).padStart(2,'0')+'-'+String(tm.getDate()).padStart(2,'0');
  return (ds===t?'Vandaag':ds===tms?'Morgen':n)+' · '+fmtD(ds)}
function ag2Card(a){var w=ag2Who(a);var past=a.date<ag2Today();
  return '<div class="ag2card'+(past?' past':'')+'"><div class="ag2time">'+esc(a.time||'hele dag')+(a.time&&a.dur?'<small>'+ag2Dur(a.dur)+'</small>':'')+'</div>'+
  '<div class="ag2main" onclick="mAppt(\''+a.id+'\')"><div class="ag2t">'+esc(a.title)+'</div>'+
  '<div class="ag2s"><span class="ag2k">'+akLabel(a.kind||(a.meetLink?'meet':''))+'</span>'+(w?' <span class="ag2w">'+(w.t==='lead'?'🎯 ':'👤 ')+esc(w.n)+'</span>':'')+(a.location?' <span>· '+esc(a.location)+'</span>':'')+(a.guestEmail?' <span>· ✉ '+esc(a.guestEmail)+'</span>':'')+'</div></div>'+
  '<div class="ag2act">'+(a.meetLink?'<a class="btn sm ag2join" href="'+esc(a.meetLink)+'" target="_blank" rel="noopener">▶ Deelnemen</a>':'')+
  (w&&w.t==='lead'?'<button class="btn subtle sm" onclick="vDeal(\''+w.id+'\')">Lead</button>':'')+'</div></div>'}
function ag2List(){var t=ag2Today();var all=DATA.appointments.slice().sort(function(a,b){return (a.date+(a.time||'')).localeCompare(b.date+(b.time||''))});
  var up=all.filter(function(a){return a.date>=t});var g={},order=[];up.forEach(function(a){if(!g[a.date]){g[a.date]=[];order.push(a.date)}g[a.date].push(a)});
  var html=order.length?order.map(function(ds){return '<div class="ag2day'+(ds===t?' today':'')+'">'+ag2DayLabel(ds)+'</div>'+g[ds].map(ag2Card).join('')}).join(''):'<div class="empty" style="padding:30px;text-align:center">Geen komende afspraken.<br><br><button class="btn" onclick="mAppt()">📅 Eerste afspraak boeken</button></div>';
  var past=all.filter(function(a){return a.date<t}).slice(-5).reverse();
  if(past.length)html+='<div class="ag2day" style="margin-top:22px;opacity:.7">Recent voorbij</div>'+past.map(ag2Card).join('');
  return html}
var _rAg2=rAgenda;
rAgenda=function(){_rAg2();var m=main();var tb=m.querySelector('.topbar');if(!tb)return;
  var old=tb.querySelector('button.btn:not(.subtle)');if(old&&/Afspraak/.test(old.textContent)){old.textContent='📅 Nieuwe afspraak'}
  var tg=document.createElement('div');tg.className='ag2tg';
  tg.innerHTML='<button class="'+(AG2.view==='lijst'?'on':'')+'" onclick="ag2Set(\'lijst\')">Lijst</button><button class="'+(AG2.view==='maand'?'on':'')+'" onclick="ag2Set(\'maand\')">Maand</button>';
  tb.insertBefore(tg,tb.children[1]||null);
  var st=(gCfg().clientId?(gConnected()?'<span style="color:#86EFAC">● Google Agenda gekoppeld</span>':'<button class="btn sm" onclick="gConnect()">🔗 Verbind Google (Meet &amp; Agenda)</button>'):'');
  if(st)tb.querySelector('.sub').insertAdjacentHTML('beforeend',' · '+st);
  if(AG2.view==='lijst'){var w=m.querySelector('.agwrap');if(w){var t=ag2Today();var up=DATA.appointments.filter(function(a){return a.date>=t});
    var wk=new Date();wk.setDate(wk.getDate()+7);var wks=wk.toISOString().slice(0,10);
    w.className='ag2wrap';w.innerHTML='<div class="ag2left panelbox">'+ag2List()+'</div>'+
      '<div class="ag2side panelbox"><h3>Overzicht</h3><div class="ag2stat"><b>'+up.filter(function(a){return a.date===t}).length+'</b><span>vandaag</span></div><div class="ag2stat"><b>'+up.filter(function(a){return a.date<=wks}).length+'</b><span>komende 7 dagen</span></div><div class="ag2stat"><b>'+up.filter(function(a){return a.meetLink}).length+'</b><span>met Meet-link</span></div>'+
      '<button class="btn" style="width:100%;margin-top:14px" onclick="mAppt()">📅 Nieuwe afspraak</button>'+
      '<p style="font-size:.76rem;color:var(--muted);margin-top:12px">Afspraken komen automatisch in je Google Agenda. Kies "Google Meet" en de link wordt vanzelf gemaakt en naar de gast gemaild.</p></div>'}}};
function ag2Set(v){AG2.view=v;try{localStorage.setItem('ag2view',v)}catch(e){}rAgenda()}

/* ---------- formulier ---------- */
function ag2Opts(a){var o='<option value="">– Niemand / eigen afspraak –</option><option value="__new">＋ Nieuwe lead of klant aanmaken…</option>';
  var ds=DATA.deals.filter(function(d){return d.stage!=='verloren'}).slice().sort(function(a,b){return String(a.naam).localeCompare(String(b.naam))});
  o+='<optgroup label="Klanten">'+DATA.customers.slice().sort(function(a,b){return String(a.name).localeCompare(String(b.name))}).map(function(c){return '<option value="c:'+c.id+'"'+(a.customerId===c.id&&!a.dealId?' selected':'')+'>'+esc(c.name)+'</option>'}).join('')+'</optgroup>';
  o+='<optgroup label="Leads">'+ds.map(function(d){return '<option value="d:'+d.id+'"'+(a.dealId===d.id?' selected':'')+'>'+esc(d.naam)+(d.plaats?' · '+esc(d.plaats):'')+'</option>'}).join('')+'</optgroup>';return o}
function ag2Kind(k){AG2.kind=k;document.querySelectorAll('.ag2kbtn').forEach(function(b){b.classList.toggle('on',b.dataset.k===k)});
  var meet=document.getElementById('a_meet');if(meet)meet.checked=(k==='meet');var loc=document.getElementById('a_locwrap');if(loc)loc.style.display=(k==='klant'||k==='kantoor')?'':'none'}
function ag2Pick(){var v=document.getElementById('a_who').value;var nw=document.getElementById('a_newwrap');nw.style.display=v==='__new'?'':'none';
  var em='',pl='',tel='';
  if(v.indexOf('d:')===0){var d=DATA.deals.find(function(x){return x.id===v.slice(2)});if(d){em=d.email||'';pl=d.plaats||'';var t=document.getElementById('a_title');if(t&&!t.value.trim())t.value='Afspraak '+d.naam}}
  if(v.indexOf('c:')===0){var c=customer(v.slice(2));if(c){em=c.email||'';pl=c.address||'';var t2=document.getElementById('a_title');if(t2&&!t2.value.trim())t2.value='Afspraak '+c.name}}
  var g=document.getElementById('a_guest');if(g&&(!g.value||g.dataset.auto==='1')){g.value=em;g.dataset.auto='1'}
  var l=document.getElementById('a_loc');if(l&&(!l.value||l.dataset.auto==='1')&&pl){l.value=pl;l.dataset.auto='1'}
  var inv=document.getElementById('a_inv');if(inv&&em&&!inv.dataset.touched)inv.checked=true}
mAppt=function(id,presetDate,pre){
  var a=id?DATA.appointments.find(function(x){return x.id===id}):Object.assign({title:'',date:presetDate||ag2Today(),time:'10:00',dur:45,kind:'meet',customerId:'',dealId:'',guestEmail:'',location:'',note:'',meetLink:''},pre||{});
  if(!a.kind)a={...a,kind:'meet'};AG2.kind=a.kind;
  var wantMeet=id?!!a.meetLink:(a.kind==='meet');
  var durs=[15,30,45,60,90,120];if(durs.indexOf(a.dur||45)<0)durs.push(a.dur);
  openM(id?'Afspraak bewerken':'📅 Nieuwe afspraak',
   '<div class="fgroup"><label>Titel *</label><input id="a_title" value="'+esc(a.title)+'" placeholder="bv. Kennismaking website"></div>'+
   '<div class="fgroup"><label>Soort afspraak</label><div class="ag2kinds">'+AKINDS.map(function(k){return '<button type="button" class="ag2kbtn'+(a.kind===k[0]?' on':'')+'" data-k="'+k[0]+'" onclick="ag2Kind(\''+k[0]+'\')">'+k[1]+'</button>'}).join('')+'</div></div>'+
   '<div class="frow" style="grid-template-columns:1fr 1fr 1fr"><div class="fgroup"><label>Datum</label><input id="a_date" type="date" value="'+esc(a.date)+'"></div><div class="fgroup"><label>Tijd</label><input id="a_time" type="time" value="'+esc(a.time)+'"></div>'+
   '<div class="fgroup"><label>Duur</label><select id="a_dur">'+durs.map(function(m){return '<option value="'+m+'"'+((a.dur||45)==m?' selected':'')+'>'+ag2Dur(m)+'</option>'}).join('')+'</select></div></div>'+
   '<div class="fgroup"><label>Met wie (lead of klant)</label><select id="a_who" onchange="ag2Pick()">'+ag2Opts(a)+'</select></div>'+
   '<div id="a_newwrap" style="display:none" class="ag2new"><div class="ag2kinds" style="margin-bottom:8px"><label><input type="radio" name="a_nt" value="lead" checked> 🎯 Lead</label><label style="margin-left:14px"><input type="radio" name="a_nt" value="klant"> 👤 Klant</label></div>'+
     '<div class="frow"><div class="fgroup"><label>Naam bedrijf / persoon *</label><input id="a_nn"></div><div class="fgroup"><label>Plaats</label><input id="a_np"></div></div>'+
     '<div class="frow"><div class="fgroup"><label>Telefoon</label><input id="a_nt2"></div><div class="fgroup"><label>E-mail</label><input id="a_ne" type="email"></div></div></div>'+
   '<div class="fgroup"><label>E-mail gast (voor uitnodiging)</label><input id="a_guest" type="email" value="'+esc(a.guestEmail||'')+'" placeholder="naam@bedrijf.be" oninput="this.dataset.auto=\'0\'"></div>'+
   '<div class="fgroup" id="a_locwrap" style="'+(a.kind==='klant'||a.kind==='kantoor'?'':'display:none')+'"><label>Locatie / adres</label><input id="a_loc" value="'+esc(a.location||'')+'" placeholder="Straat, gemeente" oninput="this.dataset.auto=\'0\'"></div>'+
   '<div class="ag2chk"><label><input type="checkbox" id="a_meet"'+(wantMeet?' checked':'')+'> 📹 Google Meet-link automatisch maken</label>'+
   '<label><input type="checkbox" id="a_inv" onchange="this.dataset.touched=1"'+(a.gcalId?'':' checked')+'> ✉ Uitnodiging naar gast mailen (via Google Agenda)</label></div>'+
   (a.meetLink?'<div class="ag2link">📹 <a href="'+esc(a.meetLink)+'" target="_blank" rel="noopener">'+esc(a.meetLink)+'</a> <button class="btn subtle sm" onclick="navigator.clipboard.writeText(\''+esc(a.meetLink)+'\');toast(\'Link gekopieerd\')">Kopieer</button></div>':'')+
   '<div class="fgroup"><label>Notitie</label><textarea id="a_note">'+esc(a.note||'')+'</textarea></div>',
   (id?'<button class="btn subtle danger" onclick="delAppt(\''+id+'\')">Verwijderen</button>':'')+(a.meetLink?'<a class="btn subtle" href="'+esc(a.meetLink)+'" target="_blank" rel="noopener">▶ Deelnemen</a>':'')+'<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn" id="a_save" onclick="saveAppt(\''+(id||'')+'\')">Opslaan</button>');
  if(!id)setTimeout(function(){var g=document.getElementById('a_guest');if(g&&!g.value)g.dataset.auto='1';ag2Pick()},0)};

saveAppt=async function(id){
  var g=function(i){var e=document.getElementById(i);return e?e.value.trim():''};
  var title=g('a_title');if(!title){toast('Geef een titel op',true);return}
  var date=g('a_date');if(!date){toast('Kies een datum',true);return}
  var who=g('a_who'),dealId='',customerId='';
  if(who==='__new'){var nn=g('a_nn');if(!nn){toast('Geef een naam voor de nieuwe lead/klant',true);return}
    var isK=(document.querySelector('input[name=a_nt]:checked')||{}).value==='klant';
    if(isK){var c={id:nid('cust'),name:nn,contact:'',address:g('a_np'),vat:'',phone:g('a_nt2'),email:g('a_ne'),note:'',status:'actief',created:Date.now()};DATA.customers.push(c);customerId=c.id;logAct('Nieuwe klant: '+nn)}
    else{var d={id:nid('deal'),naam:nn,contact:'',cat:'',plaats:g('a_np'),tel:g('a_nt2'),email:g('a_ne'),website:'',sit:[],stage:'gecontacteerd',value:0,follow:'',note:'',created:Date.now(),bron:'agenda',log:[{t:Date.now(),txt:'Lead aangemaakt via afspraak'}]};DATA.deals.push(d);dealId=d.id;logAct('Nieuwe lead: '+nn)}
    if(!g('a_guest')&&g('a_ne'))document.getElementById('a_guest').value=g('a_ne')}
  else if(who.indexOf('d:')===0)dealId=who.slice(2);else if(who.indexOf('c:')===0)customerId=who.slice(2);
  var o={title:title,date:date,time:g('a_time'),dur:parseInt(g('a_dur'))||45,kind:AG2.kind||'meet',dealId:dealId,customerId:customerId,guestEmail:g('a_guest'),location:g('a_loc'),note:g('a_note')};
  var wantMeet=document.getElementById('a_meet').checked&&!!o.time;var invite=document.getElementById('a_inv').checked&&!!o.guestEmail;
  if(document.getElementById('a_meet').checked&&!o.time){toast('Kies een tijd om een Meet-link te maken',true);return}
  var a;
  if(id){a=DATA.appointments.find(function(x){return x.id===id});Object.assign(a,o)}else{o.id=nid('appt');DATA.appointments.push(o);a=o;logAct('Afspraak: '+title)}
  if(dealId){var dl=DATA.deals.find(function(x){return x.id===dealId});if(dl){(dl.log=dl.log||[]).push({t:Date.now(),txt:'📅 Afspraak gepland: '+akLabel(o.kind).replace(/^\S+\s/,'')+' op '+fmtD(date)+(o.time?' om '+o.time:'')});dl.follow=date;dl.volgendeActie=title;if(dl.stage==='nieuw')dl.stage='gecontacteerd'}}
  saveData();closeM();rAgenda();toast('Afspraak bewaard'+((wantMeet||invite||gCfg().sync)&&gCfg().clientId?' – Google wordt bijgewerkt…':''));
  if(gCfg().clientId&&(gCfg().sync||wantMeet)){try{await gcalPush(a,{meet:wantMeet,invite:invite});
    if(a.meetLink)toast('✅ In Google Agenda + Meet-link gemaakt'+(invite?' en uitnodiging verstuurd':''));else toast('✅ In Google Agenda gezet')}catch(e){toast('Google: '+e.message+' – klik "Verbind Google" in de agenda',true)}
    if(VIEW==='agenda')rAgenda()}
  else if(wantMeet)toast('Verbind eerst Google (Instellingen → Koppelingen) om een Meet-link te maken',true)};

/* ---------- Google push met Meet, gasten en locatie ---------- */
function ag2Iso(d,t,plus){var s=new Date(d+'T'+t+':00');var e=new Date(s.getTime()+plus*60000);var p=function(n){return String(n).padStart(2,'0')};return e.getFullYear()+'-'+p(e.getMonth()+1)+'-'+p(e.getDate())+'T'+p(e.getHours())+':'+p(e.getMinutes())+':00'}
gcalBody=function(a){var w=ag2Who(a);var c=a.customerId?customer(a.customerId):null;
  var lines=[a.note||''];if(w)lines.push((w.t==='lead'?'Lead: ':'Klant: ')+w.n);var ph=(w&&w.d&&w.d.tel)||(c&&c.phone)||'';if(ph)lines.push('Tel: '+ph);
  var b={summary:a.title,description:lines.filter(Boolean).join('\n\n').trim(),extendedProperties:{private:{marleo:a.id}}};
  if(a.location)b.location=a.location;
  if(a.time){b.start={dateTime:a.date+'T'+a.time+':00',timeZone:'Europe/Brussels'};b.end={dateTime:ag2Iso(a.date,a.time,a.dur||60),timeZone:'Europe/Brussels'}}
  else{var d2=new Date(a.date+'T12:00:00');d2.setDate(d2.getDate()+1);b.start={date:a.date};b.end={date:d2.toISOString().slice(0,10)}}
  if(a.guestEmail)b.attendees=[{email:a.guestEmail}];return b};
gcalPush=async function(a,opt){opt=opt||{};if(!gCfg().clientId||!a||!a.date)return;
  var b=gcalBody(a);var qs='?conferenceDataVersion=1&sendUpdates='+(opt.invite?'all':'none');
  if(opt.meet&&!a.meetLink)b.conferenceData={createRequest:{requestId:'mh'+Date.now()+Math.random().toString(36).slice(2,8),conferenceSolutionKey:{type:'hangoutsMeet'}}};
  var r;
  if(a.gcalId)r=await gApi('PATCH','https://www.googleapis.com/calendar/v3/calendars/primary/events/'+encodeURIComponent(a.gcalId)+qs,b);
  else r=await gApi('POST','https://www.googleapis.com/calendar/v3/calendars/primary/events'+qs,b);
  a.gcalId=r.id;if(r.hangoutLink)a.meetLink=r.hangoutLink;saveData();return r};
/* pull: neemt Meet-link, gasten en locatie over en koppelt automatisch aan lead/klant via e-mail */
gcalPull=async function(silent){if(!gCfg().clientId||!gCfg().sync)return;try{
  var tmin=new Date(Date.now()-14*864e5).toISOString(),tmax=new Date(Date.now()+120*864e5).toISOString();
  var r=await gApi('GET','https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&maxResults=250&timeMin='+encodeURIComponent(tmin)+'&timeMax='+encodeURIComponent(tmax));
  var seen={},n=0,upd=0;
  (r.items||[]).forEach(function(ev){if(ev.status==='cancelled'||!ev.start)return;seen[ev.id]=1;
    var date=ev.start.date||(ev.start.dateTime||'').slice(0,10),time=ev.start.dateTime?ev.start.dateTime.slice(11,16):'';
    var dur=ev.start.dateTime&&ev.end&&ev.end.dateTime?Math.round((new Date(ev.end.dateTime)-new Date(ev.start.dateTime))/60000):0;
    var guest=((ev.attendees||[]).filter(function(x){return !x.self&&!x.organizer&&x.email}).map(function(x){return x.email})[0])||'';
    var a=DATA.appointments.find(function(x){return x.gcalId===ev.id});
    if(!a){a=DATA.appointments.find(function(x){return !x.gcalId&&x.date===date&&x.title===(ev.summary||'')});if(a)a.gcalId=ev.id}
    if(a){if(a.title!==(ev.summary||a.title)||a.date!==date||a.time!==time||(ev.hangoutLink||'')!==(a.meetLink||'')||(dur&&a.dur!==dur)){a.title=ev.summary||a.title;a.date=date;a.time=time;a.meetLink=ev.hangoutLink||a.meetLink||'';if(dur)a.dur=dur;upd++}}
    else{a={id:nid('appt'),title:ev.summary||'(zonder titel)',date:date,time:time,dur:dur||60,kind:ev.hangoutLink?'meet':'',customerId:'',dealId:'',guestEmail:guest,location:ev.location||'',meetLink:ev.hangoutLink||'',note:(ev.description||'').split('\n\n')[0].slice(0,300),gcalId:ev.id};DATA.appointments.push(a);n++}
    if(guest&&!a.dealId&&!a.customerId){var gl=guest.toLowerCase();var c=DATA.customers.filter(function(x){return (x.email||'').toLowerCase()===gl})[0];var dd=DATA.deals.filter(function(x){return (x.email||'').toLowerCase()===gl})[0];if(c)a.customerId=c.id;else if(dd)a.dealId=dd.id}
  });
  var before=DATA.appointments.length;
  DATA.appointments=DATA.appointments.filter(function(x){if(!x.gcalId)return true;if(x.date<tmin.slice(0,10)||x.date>tmax.slice(0,10))return true;return !!seen[x.gcalId]});
  var gone=before-DATA.appointments.length;INT.gcalLast=Date.now();
  if(n||upd||gone){saveData();if(VIEW==='agenda')rAgenda();if(VIEW==='dashboard')rDash()}
  if(!silent)toast('Google Agenda: '+n+' nieuw, '+upd+' bijgewerkt'+(gone?', '+gone+' verwijderd':''));
  }catch(e){if(!silent)toast('Google Agenda: '+e.message,true)}};

/* ---------- knop "Afspraak" op leadfiche en klantenlijst ---------- */
(function(){var _v=vDeal;vDeal=function(id){_v(id);var f=document.getElementById('mFoot');if(f&&!f.querySelector('.agbtn'))f.insertAdjacentHTML('afterbegin','<button class="btn sm agbtn" style="background:#60A5FA;color:#0b1220" onclick="closeM();mAppt(null,\'\',{dealId:\''+id+'\',title:\'Afspraak \'+(DATA.deals.find(function(x){return x.id===\''+id+'\'})||{}).naam})">📅 Afspraak</button>')}})();
(function(){var st=document.createElement('style');st.textContent=
'.ag2wrap{display:grid;grid-template-columns:1fr 260px;gap:14px}@media(max-width:900px){.ag2wrap{grid-template-columns:1fr}}'+
'.ag2tg{display:inline-flex;background:var(--bg2);border:1px solid var(--line);border-radius:10px;overflow:hidden;margin:0 10px}.ag2tg button{background:none;border:0;color:var(--muted);padding:8px 14px;cursor:pointer;font-size:.85rem}.ag2tg button.on{background:var(--grad);color:#fff}'+
'.ag2day{font-family:var(--disp);font-weight:600;font-size:.95rem;margin:16px 0 8px;text-transform:capitalize}.ag2day.today{color:var(--red)}.ag2day:first-child{margin-top:0}'+
'.ag2card{display:flex;align-items:center;gap:14px;background:var(--bg2);border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin-bottom:8px}.ag2card.past{opacity:.6}'+
'.ag2time{min-width:64px;font-weight:700;font-size:1.05rem}.ag2time small{display:block;font-weight:400;font-size:.7rem;color:var(--muted)}'+
'.ag2main{flex:1;cursor:pointer;min-width:0}.ag2t{font-weight:600}.ag2s{font-size:.78rem;color:var(--muted);margin-top:3px}.ag2k{background:rgba(255,255,255,.07);border-radius:6px;padding:1px 7px;color:var(--text)}.ag2w{color:var(--text)}'+
'.ag2act{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}.ag2join{background:#16a34a;color:#fff;text-decoration:none}'+
'.ag2stat{display:flex;align-items:baseline;gap:8px;margin:8px 0}.ag2stat b{font-family:var(--disp);font-size:1.6rem}.ag2stat span{color:var(--muted);font-size:.85rem}'+
'.ag2kinds{display:flex;flex-wrap:wrap;gap:6px}.ag2kbtn{background:var(--bg2);border:1px solid var(--line);color:var(--text);border-radius:999px;padding:7px 13px;cursor:pointer;font-size:.82rem}.ag2kbtn.on{background:var(--grad);border-color:transparent;color:#fff}'+
'.ag2new{background:var(--bg2);border:1px dashed var(--line);border-radius:10px;padding:12px;margin-bottom:12px}.ag2chk{display:flex;flex-direction:column;gap:8px;margin:6px 0 12px;font-size:.88rem}.ag2chk label{display:flex;gap:8px;align-items:center;cursor:pointer}'+
'.ag2link{background:rgba(22,163,74,.12);border:1px solid rgba(22,163,74,.4);border-radius:10px;padding:8px 12px;margin-bottom:12px;font-size:.8rem;word-break:break-all}.ag2link a{color:#86EFAC}';
document.head.appendChild(st)})();

/* ---------- zoekvelden: focus behouden + doorzoekbare keuzelijst ---------- */
(function(){var _r=rPipeline;rPipeline=function(){var a=document.activeElement;var was=a&&a.tagName==='INPUT'&&/Zoek lead/.test(a.placeholder||'');var pos=was?a.selectionStart:0;
  _r.apply(this,arguments);
  if(was){var n=main().querySelector('input[placeholder^="Zoek lead"]');if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch(e){}}}}})();
/* searchable: past select 'a_who' aan naar invoer + lijst */
function ag2Items(sel){var out=[];sel.querySelectorAll('option').forEach(function(o){if(o.value==='')return;var g=o.parentNode.tagName==='OPTGROUP'?o.parentNode.label:'';out.push({v:o.value,t:o.textContent,g:g})});return out}
function ag2Combo(){var sel=document.getElementById('a_who');if(!sel||document.getElementById('a_whoq'))return;
  var items=ag2Items(sel);items=items.filter(function(i){return i.v!=='__new'}).concat(items.filter(function(i){return i.v==='__new'}));sel.style.display='none';
  var cur=sel.options[sel.selectedIndex];
  var box=document.createElement('div');box.style.position='relative';
  box.innerHTML='<input id="a_whoq" autocomplete="off" placeholder="Typ om te zoeken: klant of lead…" value="'+esc(sel.value?cur.textContent:'')+'"><div id="a_whol" class="ag2dd" style="display:none"></div>';
  sel.parentNode.insertBefore(box,sel);
  var inp=box.querySelector('#a_whoq'),dd=box.querySelector('#a_whol');
  function pick(v,t){sel.value=v;inp.value=v?(v==='__new'?'＋ Nieuwe lead of klant':t):'';dd.style.display='none';sel.dispatchEvent(new Event('change'))}
  function show(){var q=inp.value.toLowerCase().trim();var s=(inp.dataset.sel===inp.value)?'':q;
    var list=items.filter(function(i){return !s||i.t.toLowerCase().indexOf(s)>=0||i.v==='__new'});
    var h='<div class="ag2opt" data-v="">– Niemand / eigen afspraak –</div>';var lastg='';
    list.slice(0,40).forEach(function(i){if(i.g!==lastg&&i.v!=='__new'){if(i.g)h+='<div class="ag2grp">'+esc(i.g)+'</div>';lastg=i.g}h+='<div class="ag2opt" data-v="'+esc(i.v)+'">'+esc(i.t)+'</div>'});
    if(!list.length)h+='<div class="ag2grp">Geen resultaat – kies "Nieuwe lead of klant"</div>';
    dd.innerHTML=h;dd.style.display='block'}
  inp.addEventListener('focus',function(){inp.select();show()});
  inp.addEventListener('input',function(){inp.dataset.sel='';show()});
  dd.addEventListener('mousedown',function(e){var o=e.target.closest('.ag2opt');if(!o)return;e.preventDefault();var v=o.dataset.v;var it=items.filter(function(i){return i.v===v})[0];pick(v,it?it.t:'');inp.dataset.sel=inp.value});
  inp.addEventListener('blur',function(){setTimeout(function(){dd.style.display='none'},120)});
  inp.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();var f=dd.querySelectorAll('.ag2opt')[1]||dd.querySelector('.ag2opt');if(f&&dd.style.display!=='none'){var v=f.dataset.v;var it=items.filter(function(i){return i.v===v})[0];pick(v,it?it.t:'');inp.dataset.sel=inp.value;inp.blur()}}});
  inp.dataset.sel=inp.value}
(function(){var _m=mAppt;mAppt=function(){_m.apply(this,arguments);setTimeout(ag2Combo,0)};
 var st=document.createElement('style');st.textContent='.ag2dd{position:absolute;left:0;right:0;top:100%;z-index:50;background:var(--panel);border:1px solid var(--line);border-radius:10px;max-height:240px;overflow:auto;box-shadow:0 20px 50px rgba(0,0,0,.5);margin-top:4px}.ag2opt{padding:9px 12px;cursor:pointer;font-size:.9rem}.ag2opt:hover{background:var(--bg2)}.ag2grp{padding:6px 12px;font-size:.7rem;text-transform:uppercase;letter-spacing:.06em;color:var(--muted)}';document.head.appendChild(st)})();

/* ================= Online boeken + beschikbaarheid + privé afspraken ================= */
var BKDEF={on:true,hours:{'1':[['09:00','12:00'],['13:00','19:00']],'2':[['09:00','12:00'],['13:00','19:00']],'3':[['09:00','12:00'],['13:00','19:00']],'4':[['09:00','12:00'],['13:00','19:00']],'5':[['09:00','12:00'],['13:00','19:00']]},dur:30,buffer:15,notice:12,horizon:30,kinds:['meet','tel'],auto:false,meetLink:'',intro:'Gratis en vrijblijvend kennismakingsgesprek van 30 minuten',blocks:[]};
function bkCfg(){DATA.settings=DATA.settings||{};if(!DATA.settings.booking)DATA.settings.booking=JSON.parse(JSON.stringify(BKDEF));var c=DATA.settings.booking;if(!c.migrated){c.on=true;c.migrated=true;if(c.auto===undefined)c.auto=false}if(!c.blocks)c.blocks=[];if(!c.hours)c.hours={};return c}
function bkMin(t){var p=String(t||'0:0').split(':');return (+p[0]||0)*60+(+p[1]||0)}
var BKTIMER=null;
function bkPushSoon(){clearTimeout(BKTIMER);BKTIMER=setTimeout(bkPush,1500)}
async function bkPush(){try{if(!sb||!CLOUD||!CLOUD.uid)return;var c=bkCfg(),t=ag2Today(),busy=[];
  DATA.appointments.forEach(function(a){if(a.date<t||a.declined)return;if(a.time){var s=bkMin(a.time);busy.push({d:a.date,s:s,e:s+(a.dur||60)})}else if(a.kind==='prive')busy.push({d:a.date,s:0,e:1440})});
  var blocks=c.blocks.filter(function(b){return (b.to||b.from)>=t});
  var data={on:!!c.on,hours:c.hours,dur:c.dur,buffer:c.buffer,notice:c.notice,horizon:c.horizon,kinds:c.kinds,auto:c.auto===true,meetLink:c.meetLink||'',intro:c.intro||'',busy:busy,blocks:blocks};
  var r=await sb.from('booking_config').upsert({id:1,data:data,updated_at:new Date().toISOString()});if(r.error)console.warn('bkPush',r.error.message)}catch(e){console.warn('bkPush',e)}}

/* ---- binnenkomende boekingen verwerken ---- */
var BKBUSY=false;
async function bkPull(){if(BKBUSY||!sb||!CLOUD||!CLOUD.uid)return;BKBUSY=true;try{
  var r=await sb.from('bookings').select('*').eq('processed',false).order('created_at');if(r.error||!r.data||!r.data.length){BKBUSY=false;return}
  var n=0;for(var i=0;i<r.data.length;i++){var b=r.data[i];
    if(DATA.appointments.some(function(a){return a.bookingId===b.id}))continue;
    var em=(b.email||'').toLowerCase();var dl=DATA.deals.filter(function(x){return (x.email||'').toLowerCase()===em})[0];var cu=DATA.customers.filter(function(x){return (x.email||'').toLowerCase()===em})[0];
    var dealId='',custId='';
    if(cu)custId=cu.id;else if(dl)dealId=dl.id;
    else{var d={id:nid('deal'),naam:b.bedrijf||b.naam,contact:b.naam,cat:'',plaats:'',tel:b.telefoon||'',email:b.email,website:'',sit:[],stage:'gecontacteerd',value:0,follow:b.d,volgendeActie:'Afspraak',note:'',created:Date.now(),bron:'boekpagina',log:[{t:Date.now(),txt:'🌐 Boekte zelf een afspraak via de website'}]};DATA.deals.push(d);dealId=d.id}
    var pend=b.status==='aangevraagd';
    var a={id:nid('appt'),title:(b.kind==='meet'?'Kennismaking (Meet)':b.kind==='tel'?'Telefonisch gesprek':'Afspraak')+' – '+(b.bedrijf||b.naam),date:b.d,time:b.t,dur:b.dur||30,kind:b.kind,dealId:dealId,customerId:custId,guestEmail:b.email,location:'',note:[b.naam+(b.telefoon?' · '+b.telefoon:''),b.bericht].filter(Boolean).join('\n'),meetLink:'',bookingId:b.id,pending:pend,fromWeb:true,guestName:b.naam};
    DATA.appointments.push(a);n++;logAct('Online afspraak: '+b.naam);
    var linked=dealId?DATA.deals.filter(function(x){return x.id===dealId})[0]:null;if(linked){(linked.log=linked.log||[]).push({t:Date.now(),txt:'📅 Afspraak geboekt via website: '+fmtD(b.d)+' om '+b.t});linked.follow=b.d}
    await sb.from('bookings').update({processed:true}).eq('id',b.id);
    if(!pend)await bkFinish(a,true)}
  saveData();if(n){bkPushSoon();if(VIEW==='agenda')rAgenda();if(VIEW==='dashboard')try{rDash()}catch(e){};toast('📅 '+n+' nieuwe online afspraak'+(n>1?'en':''))}
  }catch(e){console.warn('bkPull',e)}BKBUSY=false}
/* Google-event + Meet + bevestigingsmail; mislukt = knop op de kaart */
async function bkFinish(a,quiet){var c=bkCfg();
  if(a.kind==='meet'&&!a.meetLink&&c.meetLink&&!gConnected())a.meetLink=c.meetLink;
  if(gConnected()&&gCfg().clientId){try{await gcalPush(a,{meet:a.kind==='meet',invite:a.kind==='meet'});if(a.kind==='meet'&&a.meetLink)a.mailed=true}catch(e){if(!quiet)toast('Google: '+e.message,true)}}
  if(!a.mailed&&gConnected()&&a.guestEmail){try{await bkMail(a,true);a.mailed=true}catch(e){}}
  saveData()}
function bkMailText(a){var d=new Date(a.date+'T12:00:00');var dag=['zondag','maandag','dinsdag','woensdag','donderdag','vrijdag','zaterdag'][d.getDay()];
  var naam=((a.note||'').split(/[ ·\n]/)[0])||'';var who=ag2Who(a);var voor=who&&who.d&&who.d.contact?who.d.contact.split(' ')[0]:(naam||'');
  var wat=a.kind==='meet'?'Het gesprek gaat door via Google Meet:\n'+(a.meetLink||'(de link volgt in de kalenderuitnodiging)'):a.kind==='tel'?'Ik bel je op het nummer dat je opgaf'+((who&&who.d&&who.d.tel)?' ('+who.d.tel+')':'')+'.':a.kind==='klant'?'Ik kom langs'+(a.location?' op '+a.location:'')+'.':'Locatie: '+(a.location||'volgt');
  return {subject:'Bevestiging afspraak – '+dag+' '+fmtD(a.date)+(a.time?' om '+a.time:''),
   text:'Hallo'+(voor?' '+voor:'')+',\n\nBedankt voor je afspraak! Bij deze de bevestiging:\n\n📅 '+dag+' '+fmtD(a.date)+(a.time?' om '+a.time:'')+(a.dur?' ('+ag2Dur(a.dur)+')':'')+'\n'+wat+'\n\nKan je toch niet? Antwoord gewoon op deze mail, dan zoeken we een ander moment.\n\nTot dan!\n\nGiannis Baert\nFounder · Marleo\nT +32 456 92 00 25\nmarleo.tech'}}
async function bkMail(a,quiet){if(!a.guestEmail){toast('Geen e-mailadres bij deze afspraak',true);return}var m=bkMailText(a);await gmSend({to:a.guestEmail,subject:m.subject,text:m.text});a.mailed=true;saveData();if(!quiet)toast('✅ Bevestiging verstuurd naar '+a.guestEmail)}
async function bkMailBtn(id){var a=DATA.appointments.find(function(x){return x.id===id});if(!a)return;try{await bkMail(a);rAgenda()}catch(e){toast(e.message,true)}}
async function bkMeetBtn(id){var a=DATA.appointments.find(function(x){return x.id===id});if(!a)return;try{await gcalPush(a,{meet:true,invite:!!a.guestEmail});toast(a.meetLink?'✅ Meet-link gemaakt':'Geen link ontvangen');rAgenda()}catch(e){toast('Google: '+e.message,true)}}
async function bkDecide(id,ok){var a=DATA.appointments.find(function(x){return x.id===id});if(!a)return;
  if(ok){a.pending=false;saveData();if(a.bookingId)await sb.from('bookings').update({status:'bevestigd'}).eq('id',a.bookingId);await bkFinish(a);toast('✅ Bevestigd');rAgenda()}
  else{if(!confirm('Afspraak weigeren? Het tijdslot komt weer vrij.'))return;a.declined=true;if(a.bookingId)await sb.from('bookings').update({status:'geannuleerd'}).eq('id',a.bookingId);var gid=a.gcalId;DATA.appointments=DATA.appointments.filter(function(x){return x.id!==id});saveData();if(gid)gcalDelete(gid);bkPushSoon();rAgenda();toast('Afspraak geweigerd – tijdslot vrijgegeven')}}

/* ---- kaarten uitbreiden: privé, in afwachting, knoppen ---- */
AKINDS.push(['prive','🔒 Privé']);
var _card0=ag2Card;ag2Card=function(a){var h=_card0(a);
  var btn='';if(a.pending)btn+='<button class="btn sm" style="background:#16a34a" onclick="bkDecide(\''+a.id+'\',true)">✓ Bevestig</button><button class="btn subtle sm" onclick="bkDecide(\''+a.id+'\',false)">✕ Weiger</button>';
  if(a.kind==='meet'&&!a.meetLink&&!a.pending)btn+='<button class="btn sm" style="background:#2563eb" onclick="bkMeetBtn(\''+a.id+'\')">📹 Meet-link maken</button>';
  if(a.fromWeb&&!a.mailed&&!a.pending&&a.guestEmail)btn+='<button class="btn subtle sm" onclick="bkMailBtn(\''+a.id+'\')">✉ Bevestig per mail</button>';
  if(btn)h=h.replace('<div class="ag2act">','<div class="ag2act">'+btn);
  if(a.pending)h=h.replace('class="ag2card','class="ag2card pend').replace('<div class="ag2t">','<div class="ag2t"><span class="ag2pill">In afwachting</span> ');
  if(a.fromWeb)h=h.replace('<div class="ag2t">','<div class="ag2t"><span class="ag2pill web">🌐 Website</span> ');
  return h};
var _who0=ag2Who;ag2Who=function(a){return a.kind==='prive'?null:_who0(a)};
var _ag2List0=ag2List;ag2List=function(){var h=_ag2List0();var c=bkCfg(),t=ag2Today();var bl=c.blocks.filter(function(b){return (b.to||b.from)>=t}).sort(function(a,b){return a.from.localeCompare(b.from)});
  if(bl.length)h+='<div class="ag2day" style="margin-top:22px">🚫 Niet beschikbaar</div>'+bl.map(function(b,i){var idx=c.blocks.indexOf(b);return '<div class="ag2card"><div class="ag2time" style="min-width:110px;font-size:.85rem">'+fmtD(b.from)+((b.to&&b.to!==b.from)?' → '+fmtD(b.to):'')+'</div><div class="ag2main"><div class="ag2t">'+esc(b.note||'Niet beschikbaar')+'</div><div class="ag2s">'+((b.s!=null&&b.s!=='')?esc(b.st+'–'+b.et):'hele dag')+' · niet te boeken op de website</div></div><div class="ag2act"><button class="btn subtle sm danger" onclick="bkDelBlock('+idx+')">Verwijder</button></div></div>'}).join('');return h};
/* prive: verberg irrelevante velden */
var _k0=ag2Kind;ag2Kind=function(k){_k0(k);var p=k==='prive';['a_who','a_guest'].forEach(function(id){var e=document.getElementById(id);var g=e&&e.closest('.fgroup');if(g)g.style.display=p?'none':''});var w=document.getElementById('a_whoq');if(w&&w.parentNode)w.parentNode.style.display=p?'none':'';var ch=document.querySelector('.ag2chk');if(ch)ch.style.display=p?'none':'';var nw=document.getElementById('a_newwrap');if(nw&&p)nw.style.display='none'};
var _mA0=mAppt;mAppt=function(id,pd,pre){_mA0(id,pd,pre);var k=AG2.kind;if(k==='prive')setTimeout(function(){ag2Kind('prive')},20)};
var _sA0=saveAppt;saveAppt=function(id){if(AG2.kind==='prive'){var s=document.getElementById('a_who');if(s)s.value='';var g=document.getElementById('a_guest');if(g)g.value='';var m=document.getElementById('a_meet');if(m)m.checked=false;var iv=document.getElementById('a_inv');if(iv)iv.checked=false}return _sA0(id)};
var _gb0=gcalBody;gcalBody=function(a){var b=_gb0(a);if(a.kind==='prive'){b.visibility='private';delete b.attendees}return b};
var _sv2=saveAppt;saveAppt=function(id){var r=_sv2(id);bkPushSoon();return r};
var _da2=delAppt;delAppt=function(id){_da2(id);bkPushSoon()};
var _gp2=gcalPull;gcalPull=async function(s){await _gp2(s);bkPushSoon()};

/* ---- niet beschikbaar ---- */
function mBlock(){var t=ag2Today();openM('🚫 Niet beschikbaar',
  '<div class="hint" style="margin-bottom:10px">In deze periode kunnen klanten niets boeken op de website.</div>'+
  '<div class="frow"><div class="fgroup"><label>Van</label><input id="bl_from" type="date" value="'+t+'"></div><div class="fgroup"><label>Tot en met</label><input id="bl_to" type="date" value="'+t+'"></div></div>'+
  '<div class="ag2chk"><label><input type="checkbox" id="bl_all" checked onchange="document.getElementById(\'bl_tw\').style.display=this.checked?\'none\':\'\'"> Hele dag(en)</label></div>'+
  '<div class="frow" id="bl_tw" style="display:none"><div class="fgroup"><label>Vanaf</label><input id="bl_st" type="time" value="09:00"></div><div class="fgroup"><label>Tot</label><input id="bl_et" type="time" value="12:00"></div></div>'+
  '<div class="fgroup"><label>Reden (voor jezelf)</label><input id="bl_note" placeholder="bv. Vakantie, bij klant, dokter"></div>',
  '<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn" onclick="bkSaveBlock()">Opslaan</button>')}
function bkSaveBlock(){var f=document.getElementById('bl_from').value,to=document.getElementById('bl_to').value||f;if(!f){toast('Kies een datum',true);return}if(to<f)to=f;
  var all=document.getElementById('bl_all').checked;var b={from:f,to:to,note:document.getElementById('bl_note').value.trim()};
  if(!all){b.st=document.getElementById('bl_st').value;b.et=document.getElementById('bl_et').value;b.s=bkMin(b.st);b.e=bkMin(b.et);if(b.e<=b.s){toast('Eindtijd moet na starttijd liggen',true);return}}
  bkCfg().blocks.push(b);saveData();closeM();bkPushSoon();rAgenda();toast('Geblokkeerd – niet te boeken op de website')}
function bkDelBlock(i){bkCfg().blocks.splice(i,1);saveData();bkPushSoon();rAgenda()}

/* ---- instellingen boekpagina ---- */
var BKDAYS=[['1','Maandag'],['2','Dinsdag'],['3','Woensdag'],['4','Donderdag'],['5','Vrijdag'],['6','Zaterdag'],['0','Zondag']];
function mBook(){var c=bkCfg();var link='https://marleo.tech/afspraak/';
  var rows=BKDAYS.map(function(d){var r=c.hours[d[0]]||[];var on=r.length>0;var r1=r[0]||['09:00','12:00'],r2=r[1]||['13:00','19:00'];
   return '<div class="bkrow"><label class="bkd"><input type="checkbox" id="bk_on'+d[0]+'"'+(on?' checked':'')+'> '+d[1]+'</label><input type="time" id="bk_a'+d[0]+'" value="'+r1[0]+'"><span>–</span><input type="time" id="bk_b'+d[0]+'" value="'+r1[1]+'"><span class="bksep">en</span><input type="time" id="bk_c'+d[0]+'" value="'+(r[1]?r2[0]:'')+'"><span>–</span><input type="time" id="bk_d'+d[0]+'" value="'+(r[1]?r2[1]:'')+'"></div>'}).join('');
  var k=function(v,l){return '<label><input type="checkbox" class="bk_k" value="'+v+'"'+(c.kinds.indexOf(v)>=0?' checked':'')+'> '+l+'</label>'};
  openM('⚙ Boekpagina & beschikbaarheid',
   '<div class="ag2chk"><label><input type="checkbox" id="bk_master"'+(c.on?' checked':'')+'> <b>Online boeken aan</b> (klanten kiezen zelf een moment)</label></div>'+
   '<div class="ag2link" style="background:rgba(96,165,250,.12);border-color:rgba(96,165,250,.4)">🔗 <a href="'+link+'" target="_blank" rel="noopener" style="color:#93c5fd">'+link+'</a> <button class="btn subtle sm" onclick="navigator.clipboard.writeText(\''+link+'\');toast(\'Link gekopieerd\')">Kopieer</button></div>'+
   '<div class="fgroup"><label>Wanneer ben je beschikbaar?</label><div class="bkgrid">'+rows+'</div></div>'+
   '<div class="frow" style="grid-template-columns:1fr 1fr 1fr 1fr"><div class="fgroup"><label>Duur (min)</label><select id="bk_dur">'+[15,20,30,45,60,90].map(function(m){return '<option'+(c.dur==m?' selected':'')+'>'+m+'</option>'}).join('')+'</select></div>'+
   '<div class="fgroup"><label>Pauze erna (min)</label><select id="bk_buf">'+[0,5,10,15,30].map(function(m){return '<option'+(c.buffer==m?' selected':'')+'>'+m+'</option>'}).join('')+'</select></div>'+
   '<div class="fgroup"><label>Minstens vooraf (uur)</label><input id="bk_notice" type="number" min="0" value="'+c.notice+'"></div>'+
   '<div class="fgroup"><label>Vooruit boeken (dagen)</label><input id="bk_hor" type="number" min="1" max="90" value="'+c.horizon+'"></div></div>'+
   '<div class="fgroup"><label>Soorten afspraak op de website</label><div class="ag2chk" style="flex-direction:row;flex-wrap:wrap;gap:16px">'+k('meet','📹 Google Meet')+k('tel','📞 Telefonisch')+k('klant','📍 Bij jou langskomen')+'</div></div>'+
   '<div class="ag2chk"><label><input type="checkbox" id="bk_auto"'+(c.auto===true?' checked':'')+'> Meteen automatisch bevestigen (uit = jij bevestigt eerst zelf, aanbevolen)</label></div>'+
   '<div class="fgroup"><label>Vaste Meet-link (optioneel, voor als Google niet gekoppeld is)</label><input id="bk_meet" value="'+esc(c.meetLink||'')+'" placeholder="https://meet.google.com/abc-defg-hij"></div>'+
   '<div class="fgroup"><label>Tekst bovenaan de boekpagina (optioneel)</label><input id="bk_intro" value="'+esc(c.intro||'')+'" placeholder="bv. Gratis kennismaking van 30 minuten"></div>'+
   '<div style="display:flex;gap:8px;margin-top:4px"><button class="btn subtle" onclick="closeM();mBlock()">🚫 Niet beschikbaar toevoegen</button></div>',
   '<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn" onclick="bkSaveCfg()">Opslaan</button>',true)}
function bkSaveCfg(){var c=bkCfg();var g=function(i){return document.getElementById(i)};c.on=g('bk_master').checked;var hours={};
  BKDAYS.forEach(function(d){var k=d[0];if(!g('bk_on'+k).checked)return;var r=[];var a=g('bk_a'+k).value,b=g('bk_b'+k).value,cc=g('bk_c'+k).value,dd=g('bk_d'+k).value;if(a&&b&&b>a)r.push([a,b]);if(cc&&dd&&dd>cc)r.push([cc,dd]);if(r.length)hours[k]=r});
  c.hours=hours;c.dur=parseInt(g('bk_dur').value)||30;c.buffer=parseInt(g('bk_buf').value)||0;c.notice=parseInt(g('bk_notice').value)||0;c.horizon=Math.min(90,parseInt(g('bk_hor').value)||30);
  c.kinds=[].slice.call(document.querySelectorAll('.bk_k')).filter(function(x){return x.checked}).map(function(x){return x.value});if(!c.kinds.length)c.kinds=['meet'];
  c.auto=g('bk_auto').checked;c.meetLink=g('bk_meet').value.trim();c.intro=g('bk_intro').value.trim();saveData();closeM();bkPush().then(function(){toast(c.on?'✅ Boekpagina staat aan':'Opgeslagen (boekpagina staat uit)')})}

/* ---- knoppen in de agenda ---- */
var _rA3=rAgenda;rAgenda=function(){_rA3();var tb=main().querySelector('.topbar');var aw=main().querySelector('.ag2wrap,.agwrap');if(tb&&aw)aw.insertAdjacentHTML('beforebegin','<div class="ag2tools"><button class="btn subtle sm" onclick="mBlock()">🚫 Niet beschikbaar</button><button class="btn subtle sm" onclick="mAppt(null,\'\',{kind:\'prive\',title:\'\'})">🔒 Privé afspraak</button><button class="btn subtle sm" onclick="mBook()">⚙ Boekpagina &amp; beschikbaarheid</button><a class="btn subtle sm" href="https://marleo.tech/afspraak/" target="_blank" rel="noopener">🔗 Open boekpagina</a><button class="btn subtle sm" onclick="navigator.clipboard.writeText(\'https://marleo.tech/afspraak/\');toast(\'Link gekopieerd: marleo.tech/afspraak\')">📋 Kopieer link</button></div>');
  bkPull();if(!INT.bkPushed){INT.bkPushed=1;bkPushSoon()}};
setInterval(function(){if(document.visibilityState==='visible')bkPull()},120000);
setTimeout(function(){bkPull();bkPushSoon()},6000);
(function(){var st=document.createElement('style');st.textContent='.bkgrid{display:flex;flex-direction:column;gap:6px}.bkrow{display:flex;align-items:center;gap:6px;font-size:.85rem}.bkrow .bkd{width:110px;display:flex;gap:6px;align-items:center;cursor:pointer}.bkrow input[type=time]{width:96px;padding:6px 8px}.bksep{color:var(--muted);margin:0 4px}.ag2tools{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px}.ag2chk input[type=checkbox],.bkrow input[type=checkbox]{width:auto;flex:none;margin:0}.ag2chk label,.bkrow label{margin:0;color:var(--text);font-weight:500;font-size:.88rem}.ag2day{text-transform:none!important}.ag2day::first-letter{text-transform:uppercase}.ag2pill{font-size:.66rem;padding:1px 7px;border-radius:999px;background:rgba(251,191,36,.18);color:var(--amber);font-weight:600;vertical-align:middle}.ag2pill.web{background:rgba(96,165,250,.18);color:#93c5fd}.ag2card.pend{border-color:#FBBF24}';document.head.appendChild(st)})();

/* ================= Dossier per lead/klant: demo-sites, domein/hosting, logins (versleuteld) ================= */
var DS={kind:'',id:'',w:null,key:null,show:{}};
function dsObj(k,id){return k==='deal'?DATA.deals.find(function(x){return x.id===id}):customer(id)}
function dsName(o,k){return k==='deal'?o.naam:o.name}
function dsB64(b){var s='';new Uint8Array(b).forEach(function(x){s+=String.fromCharCode(x)});return btoa(s)}
function dsUn64(s){var r=atob(s),u=new Uint8Array(r.length);for(var i=0;i<r.length;i++)u[i]=r.charCodeAt(i);return u}
async function dsDerive(pass,salt){var km=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt:salt,iterations:200000,hash:'SHA-256'},km,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function dsEnc(txt){var iv=crypto.getRandomValues(new Uint8Array(12));var ct=await crypto.subtle.encrypt({name:'AES-GCM',iv:iv},DS.key,new TextEncoder().encode(txt));var o=new Uint8Array(12+ct.byteLength);o.set(iv);o.set(new Uint8Array(ct),12);return dsB64(o)}
async function dsDec(b64){try{var u=dsUn64(b64);var pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:u.slice(0,12)},DS.key,u.slice(12));return new TextDecoder().decode(pt)}catch(e){return null}}
function dsVault(){DATA.settings=DATA.settings||{};return DATA.settings.vault||null}
function dsUnlockUI(){dsCollect();DS.keep={k:DS.kind+DS.id,w:DS.w};var first=!dsVault();
  openM(first?'🔐 Kluis instellen':'🔐 Kluis ontgrendelen',
   '<div class="hint" style="margin-bottom:10px">'+(first?'Kies een kluiswachtwoord. Alle wachtwoorden in de dossiers worden hiermee <b>versleuteld</b> voor ze worden opgeslagen. Vergeet je dit wachtwoord, dan zijn de opgeslagen wachtwoorden niet meer te herstellen.':'Vul je kluiswachtwoord in om opgeslagen wachtwoorden te bekijken.')+'</div>'+
   '<div class="fgroup"><label>Kluiswachtwoord</label><input id="vt_pw" type="password" autocomplete="off" onkeydown="if(event.key===\'Enter\')dsUnlock()"></div>'+(first?'<div class="fgroup"><label>Herhaal</label><input id="vt_pw2" type="password" autocomplete="off" onkeydown="if(event.key===\'Enter\')dsUnlock()"></div>':''),
   '<button class="btn subtle" onclick="dsOpen(DS.kind,DS.id)">Annuleren</button><button class="btn" onclick="dsUnlock()">'+(first?'Instellen':'Ontgrendelen')+'</button>');
  setTimeout(function(){var e=document.getElementById('vt_pw');if(e)e.focus()},50)}
async function dsUnlock(){var pw=document.getElementById('vt_pw').value;if(!pw){toast('Vul een wachtwoord in',true);return}var v=dsVault();
  if(!v){var p2=document.getElementById('vt_pw2').value;if(pw.length<6){toast('Minstens 6 tekens',true);return}if(pw!==p2){toast('De twee wachtwoorden zijn verschillend',true);return}
    var salt=crypto.getRandomValues(new Uint8Array(16));DS.key=await dsDerive(pw,salt);DATA.settings.vault={salt:dsB64(salt),check:await dsEnc('marleo-kluis')};saveData();toast('🔐 Kluis ingesteld')}
  else{var k=await dsDerive(pw,dsUn64(v.salt));DS.key=k;var ok=await dsDec(v.check);if(ok!=='marleo-kluis'){DS.key=null;toast('Verkeerd kluiswachtwoord',true);return}toast('🔓 Kluis ontgrendeld')}
  dsOpen(DS.kind,DS.id)}
function dsLock(){DS.key=null;DS.show={};dsOpen(DS.kind,DS.id)}

async function dsOpen(kind,id){var o=dsObj(kind,id);if(!o)return;DS.kind=kind;DS.id=id;
  var d=o.dossier||{};var info=kind==='klant'||kind==='cust'?custInfo(o):{};
  if(kind==='cust')DS.kind='cust';
  var w={demos:(d.demos||[]).map(function(x){return Object.assign({},x)}),dom:Object.assign({domein:'',registrar:'',hosting:'',dns:'',mail:'',owner:'',verval:''},d.dom||{}),logins:(d.logins||[]).map(function(x){return Object.assign({},x)}),notes:d.notes||''};
  if(DS.kind==='cust'){['domein','registrar','hosting','mail'].forEach(function(k){if(!w.dom[k]&&info[k])w.dom[k]=info[k]});if(!w.dom.owner&&info.domeinOwner)w.dom.owner=info.domeinOwner;if(!w.dom.verval&&info.domeinVerval)w.dom.verval=info.domeinVerval;if(!w.demos.length&&info.url)w.demos.push({label:'Live website',url:info.url,note:''})}
  if(DS.kind==='deal'&&!w.demos.length&&o.website)w.demos.push({label:'Huidige website',url:o.website,note:''});
  /* van lead naar klant: dossier van de lead meenemen */
  if(DS.kind==='cust'&&!(d.demos||d.logins)){var em=(o.email||'').toLowerCase(),nm=(o.name||'').toLowerCase();var dl=DATA.deals.filter(function(x){return x.dossier&&((em&&(x.email||'').toLowerCase()===em)||(x.naam||'').toLowerCase()===nm)})[0];if(dl){w.demos=(dl.dossier.demos||[]).map(function(x){return Object.assign({},x)});w.logins=(dl.dossier.logins||[]).map(function(x){return Object.assign({},x)});Object.keys(dl.dossier.dom||{}).forEach(function(k){if(!w.dom[k])w.dom[k]=dl.dossier.dom[k]});toast('Dossier van de lead overgenomen')}}
  if(DS.keep&&DS.keep.k===DS.kind+id)w=DS.keep.w;DS.keep=null;
  if(DS.key)for(var i=0;i<w.logins.length;i++){var l=w.logins[i];if(l.pw===undefined||l.pw===''){l.pw=l.pwEnc?(await dsDec(l.pwEnc)):'';if(l.pw===null)l.pw='⚠ kon niet ontcijferen'}}
  DS.w=w;dsRender()}
function dsRender(){var w=DS.w,o=dsObj(DS.kind,DS.id);var unlocked=!!DS.key;
  var demos=w.demos.map(function(x,i){return '<div class="dsrow"><input placeholder="Naam (Demo / Live)" value="'+esc(x.label||'')+'" data-f="demos.'+i+'.label" style="flex:0 0 130px"><input placeholder="https://…" value="'+esc(x.url||'')+'" data-f="demos.'+i+'.url">'+
     (x.url?'<a class="btn sm subtle" href="'+esc(x.url)+'" target="_blank" rel="noopener" title="Open">↗</a><button class="btn sm subtle" title="Voorbeeld hier tonen" onclick="dsPrev('+i+')">👁</button><button class="btn sm subtle" title="Kopieer link" onclick="navigator.clipboard.writeText(\''+esc(x.url)+'\');toast(\'Link gekopieerd\')">📋</button>':'')+'<button class="btn sm subtle danger" onclick="dsDel(\'demos\','+i+')">✕</button></div>'}).join('');
  var logins=w.logins.map(function(x,i){var vis=DS.show[i];return '<div class="dslogin"><div class="dsrow"><input placeholder="Dienst (Cloudflare, Vimexx, Combell…)" value="'+esc(x.label||'')+'" data-f="logins.'+i+'.label"><input placeholder="Inlog-URL" value="'+esc(x.url||'')+'" data-f="logins.'+i+'.url"><button class="btn sm subtle danger" onclick="dsDel(\'logins\','+i+')">✕</button></div>'+
     '<div class="dsrow"><input placeholder="Gebruikersnaam / e-mail" value="'+esc(x.user||'')+'" data-f="logins.'+i+'.user">'+(unlocked?'<input type="'+(vis?'text':'password')+'" autocomplete="new-password" placeholder="Wachtwoord" value="'+esc(x.pw||'')+'" data-f="logins.'+i+'.pw"><button class="btn sm subtle" onclick="dsToggle('+i+')">'+(vis?'🙈':'👁')+'</button><button class="btn sm subtle" onclick="dsCopyPw('+i+')">📋</button>':'<input disabled placeholder="🔒 wachtwoord (kluis is vergrendeld)"'+(x.pwEnc?' value="••••••••"':'')+'>')+'</div>'+
     '<div class="dsrow"><select data-f="logins.'+i+'.who" style="flex:0 0 190px"><option value="klant"'+(x.who!=='ik'&&x.who!=='samen'?' selected':'')+'>Klant is eigenaar</option><option value="ik"'+(x.who==='ik'?' selected':'')+'>Ik beheer dit</option><option value="samen"'+(x.who==='samen'?' selected':'')+'>Samen / beheerdersrechten</option></select><input placeholder="Notitie (2FA, waar bewaard…)" value="'+esc(x.note||'')+'" data-f="logins.'+i+'.note"></div></div>'}).join('');
  var dm=w.dom;var f=function(k,l,p){return '<div class="fgroup"><label>'+l+'</label><input value="'+esc(dm[k]||'')+'" placeholder="'+p+'" data-f="dom.'+k+'"></div>'};
  openM('📁 Dossier – '+esc(dsName(o,DS.kind)),
   '<div class="dssec">🖥 Demo &amp; websites</div>'+(demos||'<div class="hint" style="margin-bottom:6px">Nog geen demo. Voeg de link toe van de site die je maakte (bv. Netlify- of GitHub-link).</div>')+'<button class="btn sm subtle" onclick="dsAdd(\'demos\')">＋ Demo / website toevoegen</button><div id="ds_prev"></div>'+
   '<div class="dssec">🌐 Domein &amp; hosting</div><div class="frow">'+f('domein','Domeinnaam','jouwzaak.be')+f('registrar','Geregistreerd bij','Cloudflare, Vimexx, Combell…')+'</div><div class="frow">'+f('hosting','Hosting','GitHub Pages, Netlify…')+f('dns','DNS / nameservers','Cloudflare…')+'</div>'+'<div class="frow"><div class="fgroup"><label>Wie bezit het domein?</label><select data-f="dom.owner"><option value="">Nog niet ingevuld</option><option value="klant"'+(dm.owner==='klant'?' selected':'')+'>De klant (staat op hun naam)</option><option value="marleo"'+(dm.owner==='marleo'?' selected':'')+'>Marleo (ik beheer en factureer het)</option></select></div><div class="fgroup"><label>Domein vervalt op</label><input type="date" value="'+esc(dm.verval||'')+'" data-f="dom.verval"></div></div>'+f('mail','E-mailadressen &amp; provider','info@jouwzaak.be (Google Workspace)')+
   '<div class="dssec">🔑 Logins &amp; toegangen <span style="float:right;font-size:.75rem;font-weight:500">'+(unlocked?'<a href="#" onclick="dsLock();return false" style="color:#86EFAC">🔓 ontgrendeld · vergrendel</a>':'<a href="#" onclick="dsUnlockUI();return false" style="color:#FCD34D">🔒 ontgrendel de kluis</a>')+'</span></div>'+
   (logins||'<div class="hint" style="margin-bottom:6px">Meestal blijven logins bij de klant. Noteer hier wie waar eigenaar van is en, indien nodig, de toegang.</div>')+'<button class="btn sm subtle" onclick="dsAdd(\'logins\')">＋ Login toevoegen</button>'+
   '<div class="dssec">📝 Notities</div><textarea data-f="notes" rows="3" placeholder="Afspraken, wat nog moet gebeuren, contactpersoon bij de klant…">'+esc(w.notes||'')+'</textarea>',
   '<button class="btn subtle" onclick="closeM()">Sluiten</button><button class="btn" onclick="dsSave()">Opslaan</button>',true)}
function dsCollect(){document.querySelectorAll('#modal [data-f],.modal [data-f]').forEach(function(el){var p=el.dataset.f.split('.');var t=DS.w;for(var i=0;i<p.length-1;i++)t=t[p[i]];t[p[p.length-1]]=el.value})}
function dsAdd(k){dsCollect();DS.w[k].push(k==='demos'?{label:DS.w.demos.length?'':'Demo',url:'',note:''}:{label:'',url:'',user:'',pw:'',who:'klant',note:''});dsRender()}
function dsDel(k,i){dsCollect();DS.w[k].splice(i,1);DS.show={};dsRender()}
function dsToggle(i){dsCollect();DS.show[i]=!DS.show[i];dsRender()}
function dsCopyPw(i){dsCollect();var p=DS.w.logins[i].pw||'';if(!p){toast('Geen wachtwoord',true);return}navigator.clipboard.writeText(p);toast('Wachtwoord gekopieerd')}
function dsPrev(i){dsCollect();var u=DS.w.demos[i].url;var el=document.getElementById('ds_prev');if(!el)return;el.innerHTML='<div class="dsprev"><div class="dsprevh"><span>'+esc(u)+'</span><span><a href="'+esc(u)+'" target="_blank" rel="noopener" class="btn sm subtle">↗ Volledig</a> <button class="btn sm subtle" onclick="document.getElementById(\'ds_prev\').innerHTML=\'\'">✕</button></span></div><iframe src="'+esc(u)+'" loading="lazy" referrerpolicy="no-referrer"></iframe></div>';el.scrollIntoView({behavior:'smooth',block:'nearest'})}
async function dsSave(){dsCollect();var w=DS.w,o=dsObj(DS.kind,DS.id);
  var logins=[];for(var i=0;i<w.logins.length;i++){var l=w.logins[i];if(!(l.label||l.user||l.url||l.pw||l.pwEnc||l.note))continue;var n={label:l.label||'',url:l.url||'',user:l.user||'',who:l.who||'klant',note:l.note||''};
    if(DS.key){n.pwEnc=l.pw?await dsEnc(l.pw):''}else n.pwEnc=l.pwEnc||'';logins.push(n)}
  o.dossier={demos:w.demos.filter(function(x){return x.url||x.label}),dom:w.dom,logins:logins,notes:w.notes};
  if(DS.kind==='cust'){var i2=custInfo(o);['domein','registrar','hosting','mail'].forEach(function(k){i2[k]=w.dom[k]||''});i2.domeinOwner=w.dom.owner||'';i2.domeinVerval=w.dom.verval||'';var live=w.demos.filter(function(x){return /live/i.test(x.label||'')})[0]||w.demos[0];if(live&&!i2.url)i2.url=live.url}
  if(DS.kind==='deal'){(o.log=o.log||[]).push({t:Date.now(),txt:'📁 Dossier bijgewerkt'});if(!o.demoUrl&&w.demos[0])o.demoUrl=w.demos[0].url}
  saveData();closeM();toast('Dossier opgeslagen');if(VIEW==='custpage')try{rCustPage()}catch(e){}}

/* ---- knoppen ---- */
(function(){var _v=vDeal;vDeal=function(id){_v(id);var f=document.getElementById('mFoot');if(f&&!f.querySelector('.dsbtn')){var d=DATA.deals.find(function(x){return x.id===id});var n=d&&d.dossier?((d.dossier.demos||[]).length+(d.dossier.logins||[]).length):0;f.insertAdjacentHTML('afterbegin','<button class="btn sm dsbtn" style="background:#8B5CF6;color:#fff" onclick="closeM();dsOpen(\'deal\',\''+id+'\')">📁 Dossier'+(n?' ('+n+')':'')+'</button>')}}})();
(function(){var _c=rCustPage;rCustPage=function(){_c.apply(this,arguments);var hs=main().querySelectorAll('h3');hs.forEach(function(h){if(/Gegevens van de klant/.test(h.textContent)&&!h.querySelector('.dsbtn')){var m=h.innerHTML.match(/mCustInfo\('([^']+)'\)/);if(m)h.insertAdjacentHTML('beforeend',' <button class="btn sm dsbtn" style="background:#8B5CF6;color:#fff" onclick="dsOpen(\'cust\',\''+m[1]+'\')">📁 Dossier</button>')}})}})();
(function(){var st=document.createElement('style');st.textContent='.dssec{font-family:var(--disp);font-weight:600;margin:16px 0 8px;padding-top:12px;border-top:1px solid var(--line)}.dssec:first-child{border-top:0;margin-top:0;padding-top:0}.dsrow{display:flex;gap:6px;margin-bottom:6px;align-items:center}.dsrow input,.dsrow select{flex:1;min-width:0}.dslogin{background:var(--bg2);border:1px solid var(--line);border-radius:10px;padding:8px;margin-bottom:8px}.dsprev{border:1px solid var(--line);border-radius:10px;overflow:hidden;margin-top:10px}.dsprevh{display:flex;justify-content:space-between;align-items:center;padding:6px 10px;background:var(--bg2);font-size:.75rem;gap:8px}.dsprevh span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dsprev iframe{width:100%;height:340px;border:0;background:#fff}';document.head.appendChild(st)})();

/* ================= Handtekening automatisch in elke verzonden mail ================= */
var SIG_HTML='<table cellpadding="0" cellspacing="0" border="0" style="color:#1a1a22;font-size:medium;border-collapse:collapse"><tbody><tr><td valign="middle" style="padding:0 20px 0 0;vertical-align:middle"><a href="https://marleo.tech/" style="text-decoration:none"><img src="https://marleo.tech/marleo-logo-mail.png" width="140" height="29" alt="marleo.tech" style="display:block;width:140px;height:29px;border:0"></a></td><td valign="middle" style="padding:0 20px 0 0;vertical-align:middle"><table cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse"><tbody><tr><td width="3" height="33" style="width:3px;height:33px;background:#f97c1f;font-size:0;line-height:0">&nbsp;</td></tr><tr><td width="3" height="33" style="width:3px;height:33px;background:#ef4056;font-size:0;line-height:0">&nbsp;</td></tr><tr><td width="3" height="33" style="width:3px;height:33px;background:#e91e7b;font-size:0;line-height:0">&nbsp;</td></tr></tbody></table></td><td valign="middle" style="padding:0;vertical-align:middle"><table cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse"><tbody><tr><td style="padding:0;font-size:17px;line-height:22px;font-weight:bold;color:#14141c">Giannis Baert</td></tr><tr><td style="padding:0 0 8px;font-size:13px;line-height:18px;color:#6a6a7e">Founder</td></tr><tr><td style="padding:0"><table cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse"><tbody><tr><td width="20" style="width:20px;padding:0;font-size:13px;line-height:21px;color:#f97c1f;font-weight:bold">T</td><td style="padding:0;font-size:13px;line-height:21px"><a href="tel:+32456920025" style="color:#1a1a22;text-decoration:none">+32 456 92 00 25</a></td></tr><tr><td width="20" style="width:20px;padding:0;font-size:13px;line-height:21px;color:#ef4056;font-weight:bold">E</td><td style="padding:0;font-size:13px;line-height:21px"><a href="mailto:giannis@marleo.tech" style="color:#1a1a22;text-decoration:none">giannis@marleo.tech</a></td></tr><tr><td width="20" style="width:20px;padding:0;font-size:13px;line-height:21px;color:#e91e7b;font-weight:bold">W</td><td style="padding:0;font-size:13px;line-height:21px"><a href="https://marleo.tech/" style="color:#1a1a22;text-decoration:none">marleo.tech</a></td></tr></tbody></table></td></tr></tbody></table></td></tr></tbody></table>';
var SIG_TXT='Giannis Baert\nFounder\nT +32 456 92 00 25\nE giannis@marleo.tech\nW marleo.tech';
function sigStrip(t){var l=String(t||'').replace(/\s+$/,'').split('\n');
  while(l.length&&/^\s*(giannis( baert)?(\s*[|·\-–]\s*marleo)?|founder.*|marleo|marleo\.tech|www\.marleo\.tech|https?:\/\/marleo\.tech\/?|t\s*\+?32.*|e\s+giannis@marleo\.tech|w\s+marleo\.tech|tel\.?:?\s*\+?32.*|giannis\b.*(marleo|@marleo|0456|\+32).*|marleo\s*[·|\-–].*|.*0456 92 00 25.*|giannis@marleo\.tech.*|)\s*$/i.test(l[l.length-1]))l.pop();
  return l.join('\n')}
function sigHtmlBody(t){var e=String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');e=e.replace(/(https?:\/\/[^\s<]+)/g,'<a href="$1">$1</a>').replace(/\n/g,'<br>');return e}
gmSend=async function(o){var cfg=gCfg();var from=(cfg.fromName?mimeWord(cfg.fromName)+' ':'')+'<'+(cfg.from||'giannis@marleo.tech')+'>';
  var body=o.noSig?String(o.text||''):ensureClose(sigStrip(o.text));
  var txt=o.noSig?body:body+'\n\n'+SIG_TXT;
  var html='<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#1a1a22">'+sigHtmlBody(body)+(o.noSig?'':'<br><br>'+SIG_HTML)+'</div>';
  var A='alt_'+Date.now().toString(36),lines=['From: '+from,'To: '+o.to,'Subject: '+mimeWord(o.subject||''),'MIME-Version: 1.0'];
  var pk=await cidPack(html);
  var alt='--'+A+'\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n'+b64utf(txt).replace(/(.{76})/g,'$1\r\n')+htmlPart(A,pk)+'\r\n--'+A+'--';
  var raw;
  if(o.attach){var M='mix_'+Date.now().toString(36);lines.push('Content-Type: multipart/mixed; boundary="'+M+'"');
    raw=lines.join('\r\n')+'\r\n\r\n--'+M+'\r\nContent-Type: multipart/alternative; boundary="'+A+'"\r\n\r\n'+alt+'\r\n--'+M+'\r\nContent-Type: '+(o.attach.type||'application/pdf')+'; name="'+o.attach.name+'"\r\nContent-Disposition: attachment; filename="'+o.attach.name+'"\r\nContent-Transfer-Encoding: base64\r\n\r\n'+o.attach.b64.replace(/(.{76})/g,'$1\r\n')+'\r\n--'+M+'--'}
  else{lines.push('Content-Type: multipart/alternative; boundary="'+A+'"');raw=lines.join('\r\n')+'\r\n\r\n'+alt}
  return gApi('POST','https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{raw:b64u(raw)})};
/* bevestigingsmail: geen eigen handtekening meer, die komt automatisch */
var _bmt=bkMailText;bkMailText=function(a){var m=_bmt(a);m.text=sigStrip(m.text);return m};

/* ================= Mobiel: swipe-menu, onderbalk, betere verhoudingen ================= */
(function(){
var st=document.createElement('style');st.textContent=
'#sbBack{position:fixed;inset:0;background:rgba(5,5,10,.6);backdrop-filter:blur(3px);z-index:55;opacity:0;pointer-events:none;transition:opacity .25s}#sbBack.on{opacity:1;pointer-events:auto}'+
'#mnav{display:none}'+
'@media(max-width:860px){'+
 'aside{width:min(82vw,320px)!important;left:-100%;overflow-y:auto;-webkit-overflow-scrolling:touch;padding-bottom:calc(30px + env(safe-area-inset-bottom))}'+
 'aside.open{left:0}aside{height:100dvh!important}#navmenu{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch}'+
 '.menu-toggle{display:none!important}'+
 '#mnav{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:50;background:rgba(21,22,36,.94);backdrop-filter:blur(14px);border-top:1px solid var(--line);padding:6px 6px calc(6px + env(safe-area-inset-bottom));justify-content:space-around}'+
 '#mnav button{flex:1;background:none;border:0;color:var(--muted);display:flex;flex-direction:column;align-items:center;gap:3px;padding:7px 2px;font:inherit;font-size:.66rem;border-radius:12px;min-width:0}'+
 '#mnav button svg{width:22px;height:22px}#mnav button.on{color:#fff;background:rgba(239,64,86,.16)}#mnav button.on svg{color:#FF6A3D}'+
 'main{padding:16px 14px calc(96px + env(safe-area-inset-bottom))!important}'+
 '.topbar{flex-direction:row!important;flex-wrap:wrap;align-items:center!important;gap:8px!important}.topbar>div:first-child{flex:1 1 100%}.topbar>.btn{flex:1 1 auto}.searchbox input{padding-left:40px!important}.ag2side{padding:10px 14px!important}.ag2side h3{display:none}.ag2side .ag2stat b{font-size:1.2rem}'+
 '.topbar .btn{width:auto!important;min-height:42px}'+
 '.topbar>.btn,.topbar>div>.btn{flex:0 0 auto}'+
 '.topbar h2{font-size:1.3rem}.topbar .sub{font-size:.8rem}'+
 '.ag2tg{margin:0!important}.ag2tools{gap:6px}.ag2tools .btn{flex:1 1 auto;justify-content:center;text-align:center}'+
 '.ag2card{flex-wrap:wrap;gap:8px 12px;padding:12px}.ag2time{min-width:58px}.ag2main{flex:1 1 60%}.ag2act{flex:1 1 100%;justify-content:flex-start}'+
 '.ag2wrap{grid-template-columns:1fr!important}.ag2side{order:-1}.ag2side .ag2stat{display:inline-flex;margin:4px 14px 4px 0}.ag2side>.btn,.ag2side>p{display:none}'+
 '.bkrow{flex-wrap:wrap}.bkrow .bkd{width:100%}.dsrow{flex-wrap:wrap}.dsrow input,.dsrow select{flex:1 1 140px!important}'+
 'input,select,textarea{font-size:16px!important}'+
 '.frow{grid-template-columns:1fr!important}'+
 '.statgrid,.stats{grid-template-columns:1fr 1fr!important}'+
 'h3{font-size:1rem}'+
'}';
document.head.appendChild(st);
var back=document.createElement('div');back.id='sbBack';document.body.appendChild(back);
var nav=document.createElement('nav');nav.id='mnav';
var ic={dashboard:'<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',pipeline:'<path d="M4 5h4v14H4zM10 5h4v9h-4zM16 5h4v6h-4z"/>',agenda:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',customers:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',more:'<path d="M4 7h16M4 12h16M4 17h16"/>'};
var tabs=[['dashboard','Start'],['pipeline','Pipeline'],['agenda','Agenda'],['customers','Klanten'],['more','Menu']];
nav.innerHTML=tabs.map(function(t){return '<button data-v="'+t[0]+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+ic[t[0]]+'</svg>'+t[1]+'</button>'}).join('');
document.body.appendChild(nav);
function sb(){return document.getElementById('sidebar')}
function openSb(){sb().classList.add('open');back.classList.add('on')}
function closeSb(){sb().classList.remove('open');back.classList.remove('on')}
nav.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;if(b.dataset.v==='more'){sb().classList.contains('open')?closeSb():openSb()}else{closeSb();go(b.dataset.v)}});
back.addEventListener('click',closeSb);
document.getElementById('sidebar').addEventListener('click',function(e){if(e.target.closest('button[data-v]'))setTimeout(closeSb,0)});
function markNav(){var v=(typeof VIEW!=='undefined')?VIEW:'';nav.querySelectorAll('button').forEach(function(b){b.classList.toggle('on',b.dataset.v===v)})}
var _go=go;go=function(v){var r=_go.apply(this,arguments);markNav();return r};
/* zichtbaar alleen in de app (niet op het inlogscherm) */
var hqAppView=document.getElementById('appView');
function syncMobileNav(){nav.style.visibility=hqAppView.classList.contains('active')?'visible':'hidden';markNav()}
var navObserver=new MutationObserver(syncMobileNav);
navObserver.observe(hqAppView,{attributes:true,attributeFilter:['class']});
navObserver.observe(document.body,{attributes:true,attributeFilter:['data-st-view']});
syncMobileNav();
/* swipe: vanaf de linkerrand naar rechts = openen, naar links = sluiten */
var x0=null,y0=0,t0=0,mode='';
document.addEventListener('touchstart',function(e){if(window.innerWidth>860||e.touches.length!==1)return;var t=e.touches[0];x0=t.clientX;y0=t.clientY;t0=Date.now();mode=sb().classList.contains('open')?'close':(x0<30?'open':'')},{passive:true});
document.addEventListener('touchend',function(e){if(x0===null)return;var t=e.changedTouches[0];var dx=t.clientX-x0,dy=Math.abs(t.clientY-y0);
  if(mode==='open'&&dx>60&&dy<70)openSb();else if(mode==='close'&&dx<-50&&dy<80)closeSb();x0=null;mode=''},{passive:true});
window.addEventListener('resize',function(){if(window.innerWidth>860)closeSb()});
})();

/* ================= Extra e-mailsjablonen + versturen via CRM (met handtekening) ================= */
var TPL_EXTRA=[
{id:'tpl-x14',name:'14. Website is klaar en live',subject:'Je nieuwe website is live 🎉',body:'Hallo {naam},\n\nGoed nieuws: de nieuwe website van {bedrijf} staat online!\n\nBekijk hem hier: {link}\n\nWat je nu best even doet:\n- Klik rustig door alle pagina\'s, ook op je gsm\n- Controleer of alle gegevens kloppen (adres, openingsuren, telefoonnummer)\n- Laat me weten als je nog iets wil laten aanpassen\n\nDelen mag natuurlijk: stuur de link gerust door naar klanten, of zet hem in je socials en in je e-mailhandtekening.\n\nBedankt voor het vertrouwen!'},
{id:'tpl-x15',name:'15. Domeingegevens nodig',subject:'Gegevens van je domeinnaam nodig voor de website',body:'Hallo {naam},\n\nOm de nieuwe website van {bedrijf} online te zetten heb ik enkele gegevens van je domeinnaam nodig.\n\nKan je mij dit bezorgen?\n1. Wat is je domeinnaam? ({domein})\n2. Bij wie is het geregistreerd (bv. Vimexx, Combell, Cloudflare, One.com)?\n3. Wie is de eigenaar of contactpersoon van de domeinnaam?\n\nHeb je nog geen domeinnaam? Dan regel ik dat graag voor je op jouw naam.\n\nHoe geef je toegang? Deel liefst geen wachtwoord via mail. Twee veilige manieren:\n- Je voegt mij toe als beheerder of gemachtigde bij je registrar (giannis@marleo.tech)\n- Of je stuurt de gegevens per telefoon door, dan help ik je stap voor stap\n\nJouw domeinnaam blijft altijd van jou. Ik zorg alleen dat alles correct gekoppeld wordt.'},
{id:'tpl-x16',name:'16. Toegang delen (hosting, mail, Google Bedrijfsprofiel)',subject:'Toegang tot je online accounts, zo doen we het veilig',body:'Hallo {naam},\n\nOm alles voor {bedrijf} correct in te stellen heb ik toegang nodig tot een paar online accounts. Dat kan veilig, zonder dat je wachtwoorden hoeft te delen:\n\n- Google Bedrijfsprofiel: voeg giannis@marleo.tech toe als beheerder (Instellingen > Personen en toegang)\n- Hosting of domein: voeg mij toe als gebruiker of gemachtigde, of geef me even telefonisch de nodige gegevens\n- E-mail: bij een overstap plan ik met jou een moment om alles samen in te stellen, zodat er geen mails verloren gaan\n\nJe blijft altijd eigenaar van je accounts. Wil je dat ik het samen met je doe? Boek een moment dat past: {boeklink}'},
{id:'tpl-x17',name:'17. Teksten, logo en foto\'s nodig',subject:'Wat ik nog nodig heb voor je website',body:'Hallo {naam},\n\nDe demo van {bedrijf} vordert goed. Om af te werken heb ik nog dit van je nodig:\n\n- Je logo (liefst als PNG of SVG)\n- Foto\'s van je zaak, je werk of je team (hoe echter, hoe beter)\n- Openingsuren, adres en telefoonnummer\n- Eventuele teksten of menu\'s / prijslijst\n- Links naar je Facebook of Instagram\n\nJe mag alles gewoon per mail of WhatsApp sturen. Heb je iets niet? Geen probleem, dan maak ik een voorstel dat je nadien kan aanpassen.'},
{id:'tpl-x18',name:'18. Feedback op de demo vragen',subject:'Wat vind je van de demo?',body:'Hallo {naam},\n\nDe demo van je website staat klaar: {link}\n\nBekijk hem gerust op je computer en op je gsm en laat me weten:\n- Wat vind je goed?\n- Wat wil je anders (kleuren, teksten, foto\'s, onderdelen)?\n- Ontbreekt er iets?\n\nDe aanpassingen doe ik snel. Wanneer je tevreden bent, zetten we hem live op je eigen domeinnaam.'},
{id:'tpl-x19',name:'19. Akkoord om live te zetten',subject:'Klaar om live te gaan?',body:'Hallo {naam},\n\nDe website van {bedrijf} is helemaal af. Als jij akkoord bent, zet ik hem online op jouw domeinnaam.\n\nHet enige wat ik nog van je nodig heb:\n1. Een korte bevestiging (mag gewoon per mail: "akkoord")\n2. De gegevens van je domeinnaam, als ik die nog niet heb\n\nNa het live zetten ontvang je de factuur ({bedrag}). Meestal staat alles binnen één werkdag online.'},
{id:'tpl-x20',name:'20. Herinnering: ik wacht nog op je info',subject:'Nog even wachten op je gegevens',body:'Hallo {naam},\n\nEven een vriendelijke herinnering: voor de website van {bedrijf} wacht ik nog op de gegevens die ik eerder vroeg.\n\nZodra ik die heb, kan ik meteen verder. Kan je dit deze week bezorgen? Loopt het vast of weet je niet goed wat ik bedoel, laat het me weten, dan help ik je even telefonisch.'},
{id:'tpl-x21',name:'21. Afspraak bevestigd (Meet of plaats)',subject:'Bevestiging van onze afspraak',body:'Hallo {naam},\n\nBedankt! Hierbij de bevestiging van onze afspraak. Je vindt alle details ook in de kalenderuitnodiging.\n\nKan je toch niet? Antwoord gewoon op deze mail, dan zoeken we een ander moment. Je kan ook zelf een nieuw moment kiezen: {boeklink}\n\nTot dan!'},
{id:'tpl-x22',name:'22. Bedankt na het gesprek',subject:'Bedankt voor het gesprek',body:'Hallo {naam},\n\nBedankt voor het fijne gesprek vandaag. Even kort wat we bespraken en wat de volgende stap is:\n\n- Wat we bespraken: [korte samenvatting]\n- Volgende stap: ik werk een voorstel uit en stuur het je binnen enkele dagen\n\nHeb je ondertussen vragen? Stuur gerust een mail of bel me.'},
{id:'tpl-x23',name:'23. Domein of hosting verloopt binnenkort',subject:'Je domeinnaam / hosting moet binnenkort verlengd worden',body:'Hallo {naam},\n\nHeads-up: de verlenging van {domein} (of je hosting) komt eraan. Om te vermijden dat je website of e-mail plots offline gaat, regelen we dit best tijdig.\n\nWil je dat ik de verlenging voor je opvolg? Antwoord gewoon "ja", dan zorg ik dat alles in orde blijft.'},
{id:'tpl-x24',name:'24. Onderhoud & hosting aanbieden',subject:'Zorgeloos online blijven: onderhoud en hosting',body:'Hallo {naam},\n\nNu de website van {bedrijf} live staat, houd ik hem graag voor je in orde. Dat is handig, zodat jij er niet meer naar hoeft om te kijken:\n\n- Hosting, domein en beveiliging in orde\n- Kleine aanpassingen (teksten, foto\'s, openingsuren)\n- Back-ups en updates\n- Snelle hulp als er iets is\n\nInteresse? Dan stuur ik je een duidelijk voorstel met een vaste maandprijs, zonder verrassingen.'},
{id:'tpl-x25',name:'25. Website-overdracht: gegevens vragen aan vorige leverancier',subject:'Vraag tot overdracht van domeinnaam en website',body:'Beste,\n\nIk werk in opdracht van {bedrijf} en vraag namens hen de overdracht van hun domeinnaam en website.\n\nConcreet vragen we:\n- de transfercode (auth code) van de domeinnaam {domein}\n- de gegevens van de hosting en de bestaande mailboxen (servergegevens en toegang), zodat er geen mails verloren gaan\n- een lijst van lopende diensten en de einddatums\n\nLaat me weten wat je nodig hebt om dit vlot te laten verlopen. Een schriftelijke bevestiging van de klant bezorg ik meteen.'},
{id:'tpl-x26',name:'26. Google Bedrijfsprofiel optimaliseren aanbieden',subject:'Meer klanten via Google: je bedrijfsprofiel',body:'Hallo {naam},\n\nVeel klanten zoeken eerst op Google Maps voor ze bellen of langskomen. Een goed ingevuld Google Bedrijfsprofiel maakt daar het verschil: juiste openingsuren, foto\'s, diensten en reviews.\n\nIk kan dat voor {bedrijf} opzetten of verbeteren, en je meteen tonen hoe je makkelijk meer reviews krijgt. Zal ik je een voorstel sturen?'}
];
(function(){TPL_EXTRA.forEach(function(t){if(!DEFAULT_TEMPLATES.some(function(x){return x.id===t.id}))DEFAULT_TEMPLATES.push(t)})})();
function tplSync(){if(!DATA.emailtemplates)return;if(!DATA.emailtemplates.length){DATA.emailtemplates=JSON.parse(JSON.stringify(DEFAULT_TEMPLATES));saveData();return}var ids={};DATA.emailtemplates.forEach(function(t){ids[t.id]=1});var n=0;TPL_EXTRA.forEach(function(t){if(!ids[t.id]){DATA.emailtemplates.push(JSON.parse(JSON.stringify(t)));n++}});if(n)saveData()}
(function(){var _r=rEmails;rEmails=function(){tplSync();return _r.apply(this,arguments)}})();
/* auto-invullen uit dossier + boeklink */
(function(){var _u=utVals;utVals=function(id){var r=_u(id);var v=r.v;var who=(document.getElementById('ut_who')||{}).value||'';var o=null,cu=null;
  if(who.indexOf('d:')===0)o=DATA.deals.find(function(x){return x.id===who.slice(2)});if(who.indexOf('c:')===0){o=customer(who.slice(2));cu=o}
  var ds=o&&o.dossier?o.dossier:{};if(!v.link){var dm=(ds.demos||[])[0];if(dm&&dm.url)v.link=dm.url;else if(cu&&custInfo(cu).url)v.link=custInfo(cu).url}
  if(!v.domein){var dn=(ds.dom&&ds.dom.domein)||(cu&&custInfo(cu).domein)||'';v.domein=dn||'jouw domeinnaam'}
  v.boeklink='https://marleo.tech/afspraak/';
  r.subject=tplFill(r.t.subject,v);r.body=tplFill(r.t.body,v);return r}})();
/* verstuur direct via CRM met handtekening */
async function utSend(id){var r=utVals(id);if(!r.v.email){toast('Geen e-mailadres bij deze lead of klant',true);return}
  if(PHRE.test(r.body+r.subject)&&!confirm('Er staan nog lege velden in de mail ('+(r.body+r.subject).match(PHRE)[0]+'). Toch versturen?'))return;
  try{await gmSend({to:r.v.email,subject:r.subject,text:r.body,from:mxIsCold(r.v.email)&&MXSRV.ready?'info':''});toast('✅ Verstuurd naar '+r.v.email+(mxIsCold(r.v.email)&&MXSRV.ready?' (van info@)':''));utLog(r);closeM()}catch(e){toast('Versturen mislukt: '+e.message,true)}}
(function(){var _u=useTemplate;useTemplate=function(id){_u(id);var f=document.getElementById('mFoot');if(f&&!f.querySelector('.utsend')&&gCfg().clientId)f.insertAdjacentHTML('beforeend','<button class="btn utsend" style="background:#16a34a" onclick="utSend(\''+id+'\')">📨 Verstuur nu</button>')}})();

/* ================= Mooie huisstijl-mails voor afspraken + validatie (geen dubbel, geen verleden) ================= */
function bkMailCfg(){var c=bkCfg();if(!c.mail)c.mail={recv:true,conf:true,decl:true,rem:true};if(c.mail.rem30===undefined)c.mail.rem30=true;return c.mail}
function mxEsc(s){return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
function mxDayName(d){return ['zondag','maandag','dinsdag','woensdag','donderdag','vrijdag','zaterdag'][new Date(d+'T12:00:00').getDay()]}
function mxDateLong(d){var x=new Date(d+'T12:00:00');return mxDayName(d)+' '+x.getDate()+' '+['januari','februari','maart','april','mei','juni','juli','augustus','september','oktober','november','december'][x.getMonth()]+' '+x.getFullYear()}
function mxEnd(a){if(!a.time)return '';var m=bkMin(a.time)+(a.dur||30);return String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0')}
function mxFirst(a){var n=a.guestName||'';if(!n){var w=ag2Who(a);n=(w&&w.d&&w.d.contact)||''}if(!n)n=((a.note||'').split(/[ ·\n]/)[0])||'';return n.split(' ')[0]}
function mxICS(a){var s=new Date(a.date+'T'+(a.time||'09:00')+':00'),e=new Date(s.getTime()+(a.dur||30)*60000);var f=function(d){return d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')};
  var loc=a.kind==='meet'?(a.meetLink||'Google Meet'):a.kind==='tel'?'Telefonisch':(a.location||'');
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Marleo//Afspraak//NL','METHOD:PUBLISH','BEGIN:VEVENT','UID:'+a.id+'@marleo.tech','DTSTAMP:'+f(new Date()),'DTSTART:'+f(s),'DTEND:'+f(e),'SUMMARY:Afspraak met Marleo','LOCATION:'+loc.replace(/[,;]/g,' '),'DESCRIPTION:'+(a.kind==='meet'&&a.meetLink?'Google Meet: '+a.meetLink+'\\n':'')+'Wijzigen? Antwoord op de bevestigingsmail of boek opnieuw via marleo.tech/afspraak','END:VEVENT','END:VCALENDAR'].join('\r\n')}
function mxGcal(a){var s=new Date(a.date+'T'+(a.time||'09:00')+':00'),e=new Date(s.getTime()+(a.dur||30)*60000);var f=function(d){return d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')};
  return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text='+encodeURIComponent('Afspraak met Marleo')+'&dates='+f(s)+'/'+f(e)+'&details='+encodeURIComponent((a.meetLink?'Google Meet: '+a.meetLink:'')+'\nWijzigen: marleo.tech/afspraak')+'&location='+encodeURIComponent(a.kind==='meet'?(a.meetLink||'Google Meet'):a.location||'')}
function mxBtn(href,label,bg){return '<table cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 6px"><tr><td style="border-radius:10px;background:'+(bg||'#ef4056')+';background-image:linear-gradient(100deg,#f97c1f,#ef4056 55%,#e91e7b)"><a href="'+mxEsc(href)+'" style="display:inline-block;padding:14px 26px;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px">'+label+'</a></td></tr></table>'}
function mxShell(o){var year=new Date().getFullYear();
  return '<!DOCTYPE html><html><body style="margin:0;padding:0;background:#f3f4f9"><table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f3f4f9"><tr><td align="center" style="padding:28px 14px">'+
  '<table width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;border-radius:18px;overflow:hidden;background:#ffffff;box-shadow:0 10px 40px rgba(20,24,40,.10)">'+
  '<tr><td bgcolor="#12131c" style="background:#12131c;padding:22px 32px"><table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#12131c"><tr><td bgcolor="#12131c" style="font-family:Arial,Helvetica,sans-serif;font-size:26px;font-weight:800;color:#ffffff"><img src="https://marleo.tech/marleo-logo-mail-dark.png" width="190" height="48" alt="marleo.tech" style="display:block;border:0;outline:none;width:190px;height:48px;font-family:Arial,Helvetica,sans-serif;font-size:24px;font-weight:800;color:#ffffff"></td><td align="right" bgcolor="#12131c" style="font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:2px;color:#9aa0b8;text-transform:uppercase">'+mxEsc(o.tag||'')+'</td></tr></table></td></tr>'+
  '<tr><td style="height:4px;line-height:4px;font-size:0;background:#ef4056;background-image:linear-gradient(90deg,#f97c1f,#ef4056,#e91e7b)">&nbsp;</td></tr>'+
  '<tr><td style="padding:34px 32px 8px;font-family:Arial,Helvetica,sans-serif;color:#1a1a22">'+
  '<div style="font-size:26px;line-height:1.2;font-weight:800;color:#14141c;margin:0 0 14px">'+o.title+'</div>'+
  '<div style="font-size:15px;line-height:1.65;color:#3d3f52">'+o.intro+'</div>'+(o.card||'')+(o.after||'')+
  '</td></tr>'+
  '<tr><td style="padding:10px 32px 30px">'+(o.close===false?'':'<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#3d3f52;margin:6px 0 16px">Met vriendelijke groeten,</div>')+(typeof SIG_HTML!=='undefined'?'<div style="border-top:1px solid #ececf3;padding-top:22px;margin-top:8px">'+SIG_HTML+'</div>':'')+'</td></tr>'+
  '<tr><td style="background:#f8f8fc;padding:16px 32px;font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.6;color:#8a8ca0">Marleo · Graaf van Hoornestraat 2B, 9850 Nevele · BTW BE 1041.196.713<br>Je krijgt deze mail omdat je een afspraak boekte via marleo.tech. <a href="https://marleo.tech/privacy/" style="color:#8a8ca0">Privacy</a></td></tr>'+
  '</table></td></tr></table></body></html>'}
function mxCard(a){var wat=a.kind==='meet'?'📹 Videogesprek via Google Meet':a.kind==='tel'?'📞 Telefonisch gesprek':a.kind==='klant'?'📍 Ik kom bij je langs':'📍 Op afspraak';
  var extra=a.kind==='meet'?(a.meetLink?'<tr><td style="padding:6px 0 0;font-size:13px;color:#6a6a7e">Meet-link</td></tr><tr><td style="font-size:14px"><a href="'+mxEsc(a.meetLink)+'" style="color:#ef4056;font-weight:700;text-decoration:none">'+mxEsc(a.meetLink.replace('https://',''))+'</a></td></tr>':'<tr><td style="padding:6px 0 0;font-size:13px;color:#6a6a7e">De Meet-link stuur ik je bij de bevestiging.</td></tr>'):a.kind==='tel'?'<tr><td style="padding:6px 0 0;font-size:13px;color:#6a6a7e">Ik bel je op het nummer dat je opgaf.</td></tr>':(a.location?'<tr><td style="padding:6px 0 0;font-size:14px;color:#3d3f52">'+mxEsc(a.location)+'</td></tr>':'');
  return '<table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 4px;background:#f7f7fb;border-radius:12px"><tr><td width="5" style="width:5px;border-radius:12px 0 0 12px;background:#ef4056;background-image:linear-gradient(180deg,#f97c1f,#ef4056,#e91e7b)">&nbsp;</td><td style="padding:18px 22px;font-family:Arial,Helvetica,sans-serif"><table cellpadding="0" cellspacing="0" border="0"><tr><td style="font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#8a8ca0;padding-bottom:4px">Afspraak</td></tr><tr><td style="font-size:20px;font-weight:800;color:#14141c;text-transform:capitalize">'+mxEsc(mxDateLong(a.date))+'</td></tr><tr><td style="font-size:17px;font-weight:700;color:#ef4056;padding-top:2px">'+mxEsc(a.time||'')+(mxEnd(a)?' – '+mxEnd(a):'')+'</td></tr><tr><td style="font-size:14px;color:#3d3f52;padding-top:10px">'+wat+'</td></tr>'+extra+'</table></td></tr></table>'}
function mxBuild(kind,a){var n=mxFirst(a);var hi='Hallo'+(n?' '+mxEsc(n):'')+',';var sub,html,text;
  if(kind==='recv'){sub='Aanvraag ontvangen – '+mxDayName(a.date)+' '+fmtD(a.date)+(a.time?' om '+a.time:'');
    html=mxShell({tag:'Aanvraag',title:'Bedankt, ik heb je aanvraag ontvangen',intro:hi+'<br><br>Leuk dat je een afspraak wil! Dit moment is voor jou gereserveerd. Ik bevestig het zo snel mogelijk, meestal binnen één werkdag.',card:mxCard(a),after:'<div style="font-size:13px;line-height:1.6;color:#6a6a7e;margin-top:14px">Past dit toch niet? Kies gerust een ander moment via <a href="https://marleo.tech/afspraak/" style="color:#ef4056">marleo.tech/afspraak</a> of antwoord op deze mail.</div>'});
    text=hi.replace(/<[^>]+>/g,'')+'\n\nBedankt voor je aanvraag! Dit moment is voor jou gereserveerd; ik bevestig het zo snel mogelijk, meestal binnen één werkdag.\n\n'+mxDateLong(a.date)+' om '+(a.time||'')+'\n\nPast dit toch niet? Antwoord op deze mail of kies een ander moment: https://marleo.tech/afspraak/'}
  else if(kind==='conf'){sub='Bevestigd: afspraak op '+mxDayName(a.date)+' '+fmtD(a.date)+(a.time?' om '+a.time:'');
    var btn=(a.kind==='meet'&&a.meetLink)?mxBtn(a.meetLink,'📹 Deelnemen via Google Meet'):'';
    html=mxShell({tag:'Bevestigd',title:'Je afspraak is bevestigd ✅',intro:hi+'<br><br>Top, alles staat vast! Hieronder vind je de details. De afspraak zit ook als bijlage (.ics) in deze mail, dan staat hij meteen in je agenda.',card:mxCard(a),after:btn+'<div style="font-size:13px;line-height:1.7;color:#6a6a7e;margin-top:10px"><a href="'+mxEsc(mxGcal(a))+'" style="color:#ef4056;font-weight:700;text-decoration:none">📅 Toevoegen aan Google Agenda</a><br>Kan je toch niet? Antwoord op deze mail of kies een ander moment via <a href="https://marleo.tech/afspraak/" style="color:#ef4056">marleo.tech/afspraak</a>.</div>'});
    text=hi.replace(/<[^>]+>/g,'')+'\n\nJe afspraak is bevestigd:\n'+mxDateLong(a.date)+' om '+(a.time||'')+'\n'+(a.kind==='meet'?'Google Meet: '+(a.meetLink||'link volgt'):a.kind==='tel'?'Ik bel je.':(a.location||''))+'\n\nToevoegen aan agenda: '+mxGcal(a)+'\nKan je toch niet? Antwoord op deze mail of boek opnieuw: https://marleo.tech/afspraak/'}
  else if(kind==='rem30'){sub='Over 30 minuten: onze afspraak om '+(a.time||'');
    var btn3=(a.kind==='meet'&&a.meetLink)?mxBtn(a.meetLink,'📹 Deelnemen via Google Meet'):'';
    html=mxShell({tag:'Zo meteen',title:'Over 30 minuten ⏰',intro:hi+'<br><br>Onze afspraak begint over een halfuur.',card:mxCard(a),after:btn3+'<div style="font-size:13px;line-height:1.6;color:#6a6a7e;margin-top:10px">Tot zo meteen! Lukt het toch niet? Antwoord even op deze mail.</div>'});
    text=hi.replace(/<[^>]+>/g,'')+'\n\nOnze afspraak begint over een halfuur, om '+(a.time||'')+'.\n'+(a.kind==='meet'&&a.meetLink?'Google Meet: '+a.meetLink+'\n':'')+'\nTot zo meteen! Lukt het toch niet? Antwoord even op deze mail.'}
  else if(kind==='rem'){sub='Herinnering: vandaag om '+(a.time||'')+' onze afspraak';
    var btn2=(a.kind==='meet'&&a.meetLink)?mxBtn(a.meetLink,'📹 Deelnemen via Google Meet'):'';
    html=mxShell({tag:'Herinnering',title:'Tot vandaag! ⏰',intro:hi+'<br><br>Een vriendelijke herinnering: onze afspraak is vandaag.',card:mxCard(a),after:btn2+'<div style="font-size:13px;line-height:1.6;color:#6a6a7e;margin-top:10px">Lukt het toch niet? Laat het me even weten door op deze mail te antwoorden.</div>'});
    text=hi.replace(/<[^>]+>/g,'')+'\n\nEen vriendelijke herinnering: onze afspraak is vandaag ('+mxDateLong(a.date)+') om '+(a.time||'')+'.\n'+(a.meetLink?'Google Meet: '+a.meetLink+'\n':'')+'\nLukt het toch niet? Antwoord op deze mail.'}
  else{sub='Ander moment nodig voor je afspraak';
    html=mxShell({tag:'Afspraak',title:'Helaas past dit moment niet',intro:hi+'<br><br>Bedankt voor je aanvraag. Op '+mxEsc(mxDateLong(a.date))+(a.time?' om '+mxEsc(a.time):'')+' lukt het me helaas niet. Kies gerust een ander moment dat wel past, dan bevestig ik het snel.',after:mxBtn('https://marleo.tech/afspraak/','Kies een ander moment')+'<div style="font-size:13px;color:#6a6a7e">Liever bellen? <a href="tel:+32456920025" style="color:#ef4056">+32 456 92 00 25</a></div>'});
    text=hi.replace(/<[^>]+>/g,'')+'\n\nBedankt voor je aanvraag. Op '+mxDateLong(a.date)+(a.time?' om '+a.time:'')+' lukt het me helaas niet. Kies gerust een ander moment: https://marleo.tech/afspraak/\n\nLiever bellen? +32 456 92 00 25'}
  return {subject:sub,html:html,text:text+'\n\nMet vriendelijke groeten,\n\n'+SIG_TXT}}
/* gmSend: ondersteunt kant-en-klare HTML */
(function(){var _g=gmSend;gmSend=async function(o){if(!o.html)return _g(o);
  var cfg=gCfg();var from=(cfg.fromName?mimeWord(cfg.fromName)+' ':'')+'<'+(cfg.from||'giannis@marleo.tech')+'>';
  var A='alt_'+Date.now().toString(36),lines=['From: '+from,'To: '+o.to,'Subject: '+mimeWord(o.subject||''),'MIME-Version: 1.0'];
  var pk=await cidPack(o.html);
  var alt='--'+A+'\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n'+b64utf(o.text||'').replace(/(.{76})/g,'$1\r\n')+htmlPart(A,pk)+'\r\n--'+A+'--';var raw;
  if(o.attach){var M='mix_'+Date.now().toString(36);lines.push('Content-Type: multipart/mixed; boundary="'+M+'"');raw=lines.join('\r\n')+'\r\n\r\n--'+M+'\r\nContent-Type: multipart/alternative; boundary="'+A+'"\r\n\r\n'+alt+'\r\n--'+M+'\r\nContent-Type: '+o.attach.type+'; name="'+o.attach.name+'"\r\nContent-Disposition: attachment; filename="'+o.attach.name+'"\r\nContent-Transfer-Encoding: base64\r\n\r\n'+o.attach.b64.replace(/(.{76})/g,'$1\r\n')+'\r\n--'+M+'--'}
  else{lines.push('Content-Type: multipart/alternative; boundary="'+A+'"');raw=lines.join('\r\n')+'\r\n\r\n'+alt}
  return gApi('POST','https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{raw:b64u(raw)})}})();
var CIDC={};
async function cidPack(html){var parts=[],n=0,seen={};var re=/src="https:\/\/marleo\.tech\/(marleo-logo-mail(?:-dark)?\.png)"/g,m,names=[];while((m=re.exec(html)))if(names.indexOf(m[1])<0)names.push(m[1]);
  for(var i=0;i<names.length;i++){var f=names[i];try{if(!CIDC[f]){var r=await fetch('https://marleo.tech/'+f,{cache:'force-cache'});if(!r.ok)throw 0;var buf=new Uint8Array(await r.arrayBuffer()),bin='';for(var j=0;j<buf.length;j+=8192)bin+=String.fromCharCode.apply(null,buf.subarray(j,j+8192));CIDC[f]=btoa(bin)}
    var cid='img'+i+'.'+Date.now().toString(36)+'@marleo.tech';html=html.split('src="https://marleo.tech/'+f+'"').join('src="cid:'+cid+'"');parts.push({cid:cid,name:f,b64:CIDC[f]})}catch(e){}}
  return {html:html,parts:parts}}
function htmlPart(A,pk){var h='\r\n--'+A+'\r\n';var enc=function(x){return b64utf(x).replace(/(.{76})/g,'$1\r\n')};
  if(!pk.parts.length)return h+'Content-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n'+enc(pk.html);
  var R='rel_'+Date.now().toString(36);var o=h+'Content-Type: multipart/related; boundary="'+R+'"\r\n\r\n--'+R+'\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n'+enc(pk.html);
  pk.parts.forEach(function(x){o+='\r\n--'+R+'\r\nContent-Type: image/png; name="'+x.name+'"\r\nContent-ID: <'+x.cid+'>\r\nContent-Disposition: inline; filename="'+x.name+'"\r\nContent-Transfer-Encoding: base64\r\n\r\n'+x.b64.replace(/(.{76})/g,'$1\r\n')});
  return o+'\r\n--'+R+'--'}
var MXLOCK={};
async function mxClaim(a,k){var key=a.id+k;if(MXLOCK[key])return false;MXLOCK[key]=1;
  try{if(a.bookingId&&typeof sb!=='undefined'&&sb){var col={recv:'mail_recv',conf:'mail_conf',rem:'mail_rem',rem30:'mail_rem30'}[k];if(col){var u={};u[col]=true;var r=await sb.from('bookings').update(u).eq('id',a.bookingId).eq(col,false).select('id');if(!r.error&&r.data&&!r.data.length){return false}}}}catch(e){}
  return true}
function mxRelease(a,k){delete MXLOCK[a.id+k];try{if(a.bookingId&&sb){var col={recv:'mail_recv',conf:'mail_conf',rem:'mail_rem',rem30:'mail_rem30'}[k];if(col){var u={};u[col]=false;sb.from('bookings').update(u).eq('id',a.bookingId).then(function(){})}}}catch(e){}}
async function mxSend(kind,a,to){var m=mxBuild(kind,a);var o={to:to||a.guestEmail,subject:m.subject,html:m.html,text:m.text};
  if(kind==='conf')o.attach={name:'afspraak-marleo.ics',type:'text/calendar; charset=utf-8; method=PUBLISH',b64:b64utf(mxICS(a))};return mxDeliver(o)}
async function mxDeliver(o){if(MXSRV.ready){try{var r=await sb.functions.invoke('mailer',{body:{action:'send',mail:{to:o.to,subject:o.subject,html:o.html,text:o.text,attach:o.attach,from:o.from}}});if(r&&r.data&&r.data.ok)return r.data;console.warn('resend',r&&(r.error||r.data))}catch(e){console.warn('resend',e)}}
  if(!gConnected())throw new Error('Mail niet verstuurd: Resend niet bereikbaar en Google niet verbonden');return gmSend(o)}
/* koppel aan de boekingsflow */
bkMail=async function(a,quiet){if(!a.guestEmail){toast('Geen e-mailadres bij deze afspraak',true);return}await mxSend('conf',a);a.mailed=true;saveData();if(!quiet)toast('✅ Bevestiging verstuurd naar '+a.guestEmail)};
bkFinish=async function(a,quiet){var c=bkCfg(),mc=bkMailCfg();
  if(a.kind==='meet'&&!a.meetLink&&c.meetLink&&!gConnected())a.meetLink=c.meetLink;
  var conn=gConnected()&&gCfg().clientId;
  if(conn){try{await gcalPush(a,{meet:a.kind==='meet',invite:!mc.conf||!a.guestEmail})}catch(e){if(!quiet)toast('Google: '+e.message,true)}}
  if(conn&&mc.conf&&a.guestEmail&&!a.mailed&&await mxClaim(a,'conf')){a.mailed=true;a.confDay=ag2Today();saveData();try{await mxSend('conf',a)}catch(e){a.mailed=false;mxRelease(a,'conf');if(!quiet)toast('Mail: '+e.message,true)}}
  saveData()};
var _bkDecide0=bkDecide;bkDecide=async function(id,ok){var a=DATA.appointments.find(function(x){return x.id===id});
  if(!ok&&a&&a.guestEmail&&bkMailCfg().decl&&gConnected()){try{if(confirm('Afspraak weigeren en een vriendelijke mail sturen met een link naar een ander moment?')){await mxSend('decl',a);toast('✉ Mail verstuurd')}}catch(e){toast('Mail: '+e.message,true)}}
  return _bkDecide0(id,ok)};
/* ontvangstmail + herinneringen bij elke pull */
var _bkPull0=bkPull,MXPULL=false;bkPull=async function(){await _bkPull0();
  if(MXPULL)return;MXPULL=true;try{if(!gConnected()){MXPULL=false;return}var mc=bkMailCfg(),t=ag2Today(),tm=new Date();tm.setDate(tm.getDate()+1);var tms=tm.getFullYear()+'-'+String(tm.getMonth()+1).padStart(2,'0')+'-'+String(tm.getDate()).padStart(2,'0');var ch=false;
   for(var i=0;i<DATA.appointments.length;i++){var a=DATA.appointments[i];if(!a.guestEmail||a.kind==='prive'||a.declined)continue;
     if(a.fromWeb&&a.pending&&!a.mRecv&&mc.recv&&a.date>=t&&await mxClaim(a,'recv')){a.mRecv=true;ch=true;saveData();try{await mxSend('recv',a)}catch(e){a.mRecv=false;mxRelease(a,'recv')}}
   }
   if(ch)saveData()}catch(e){}MXPULL=false};
/* bij bevestigen van een aangevraagde afspraak: ook geen dubbele mail */
/* knop op de kaart voor ontvangstbevestiging */
var _c3=ag2Card;ag2Card=function(a){var h=_c3(a);if(a.fromWeb&&a.pending&&!a.mRecv&&a.guestEmail)h=h.replace('<div class="ag2act">','<div class="ag2act"><button class="btn subtle sm" onclick="mxRecvBtn(\''+a.id+'\')">✉ Stuur ontvangstmail</button>');
  if(a.conflict)h=h.replace('<div class="ag2t">','<div class="ag2t"><span class="ag2pill" style="background:rgba(239,68,68,.18);color:#FCA5A5">⚠ Overlap</span> ');return h};
async function mxRecvBtn(id){var a=DATA.appointments.find(function(x){return x.id===id});if(!a)return;try{await mxSend('recv',a);a.mRecv=true;saveData();toast('✅ Ontvangstmail verstuurd');rAgenda()}catch(e){toast(e.message,true)}}

/* ---- instellingen: e-mails aanklikken + voorbeeld ---- */
(function(){var _m=mBook;mBook=function(){_m();var body=document.getElementById('mBody')||document.querySelector('.modal .mbody,.modal-body');if(!body)return;var mc=bkMailCfg();
  var ck=function(k,l,d){return '<label style="display:flex;gap:8px;align-items:flex-start;margin:0 0 6px"><input type="checkbox" class="bk_m" data-k="'+k+'"'+(mc[k]?' checked':'')+' style="width:auto;margin-top:3px"><span><b>'+l+'</b><br><span style="color:var(--muted);font-size:.78rem">'+d+'</span></span> <button type="button" class="btn subtle sm" style="margin-left:auto;flex:none" onclick="mxPrev(\''+k+'\')">👁 Voorbeeld</button></label>'};
  body.insertAdjacentHTML('beforeend','<div class="dssec">✉ E-mails aan bezoekers (huisstijl)</div>'+ck('recv','Ontvangstmail','Meteen bij een nieuwe aanvraag: "je aanvraag is ontvangen".')+ck('conf','Bevestigingsmail','Als jij bevestigt: details, Meet-knop, agenda-bijlage (.ics).')+ck('decl','Weigermail','Vriendelijke mail met knop naar een ander moment.')+ck('rem','Herinnering op de dag zelf','Automatisch de ochtend van de afspraak (vanaf 08:00).')+ck('rem30','Herinnering 30 min ervoor','Automatisch een halfuur voor de start, met Meet-knop.')+'<div class="hint" style="margin-top:6px">Mails worden verstuurd vanuit je Gmail zodra je in de CRM bent ingelogd bij Google.</div>')};
  var _s=bkSaveCfg;bkSaveCfg=function(){var mc=bkMailCfg();document.querySelectorAll('.bk_m').forEach(function(x){mc[x.dataset.k]=x.checked});return _s()}})();
function mxSample(){var d=new Date();d.setDate(d.getDate()+2);var ds=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');return {id:'demo',date:ds,time:'10:00',dur:30,kind:'meet',guestName:'Sarah',guestEmail:'sarah@voorbeeld.be',meetLink:'https://meet.google.com/abc-defg-hij'}}
function mxPrev(k){var a=mxSample();var m=mxBuild(k,a);var ov=document.createElement('div');ov.style.cssText='position:fixed;inset:0;z-index:300;background:rgba(5,5,10,.85);display:flex;flex-direction:column;align-items:center;padding:16px';
  ov.innerHTML='<div style="width:100%;max-width:680px;display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap;align-items:center"><b style="flex:1;color:#fff">'+mxEsc(m.subject)+'</b><input id="mx_to" value="giannis@marleo.tech" style="width:210px;font-size:14px!important"><button class="btn sm" id="mx_send">📨 Stuur test</button><button class="btn subtle sm" id="mx_x">✕ Sluiten</button></div><iframe style="flex:1;width:100%;max-width:680px;border:0;border-radius:12px;background:#fff" srcdoc="'+m.html.replace(/&/g,'&amp;').replace(/"/g,'&quot;')+'"></iframe>';
  document.body.appendChild(ov);ov.querySelector('#mx_x').onclick=function(){ov.remove()};
  ov.querySelector('#mx_send').onclick=async function(){try{await mxSend(k,a,ov.querySelector('#mx_to').value.trim());toast('✅ Testmail verstuurd')}catch(e){toast('Mislukt: '+e.message,true)}}}

/* ---- validatie in de CRM: geen verleden, geen overlap ---- */
function ag2Conflict(id,date,time,dur){if(!time)return null;var s=bkMin(time),e=s+(dur||30);
  var hit=DATA.appointments.filter(function(x){return x.id!==id&&x.date===date&&x.time&&!x.declined&&s<bkMin(x.time)+(x.dur||60)&&e>bkMin(x.time)})[0];if(hit)return hit.title+' ('+hit.time+')';
  var bl=bkCfg().blocks.filter(function(b){return b.from<=date&&date<=(b.to||b.from)&&(b.s==null||(s<b.e&&e>b.s))})[0];if(bl)return 'Niet beschikbaar: '+(bl.note||'geblokkeerd');return null}
(function(){var _s=saveAppt;saveAppt=function(id){var g=function(i){var e=document.getElementById(i);return e?e.value:''};var date=g('a_date'),time=g('a_time'),dur=parseInt(g('a_dur'))||45;
  if(date){var when=new Date(date+'T'+(time||'23:59')+':00');if(when<new Date()&&!confirm('Deze afspraak ligt in het verleden. Toch opslaan?'))return;
    if(AG2.kind!=='prive'){var c=ag2Conflict(id,date,time,dur);if(c&&!confirm('Let op, dit overlapt met: '+c+'.\nToch opslaan?'))return}}
  return _s(id)}})();
/* online boeking die botst met iets in de agenda: markeer */
(function(){var _p=bkPull;bkPull=async function(){await _p();var ch=false;DATA.appointments.forEach(function(a){if(a.fromWeb&&a.time&&!a.conflict&&!a.declined){var hit=DATA.appointments.some(function(x){return x.id!==a.id&&x.date===a.date&&x.time&&!x.declined&&bkMin(a.time)<bkMin(x.time)+(x.dur||60)&&bkMin(a.time)+(a.dur||30)>bkMin(x.time)&&(x.fromWeb?x.id<a.id:true)});if(hit){a.conflict=true;ch=true}}});if(ch){saveData();if(VIEW==='agenda')rAgenda()}}})();
/* bkPull: gastnaam bewaren */
(function(){var _p=bkPull;})();

/* ================= Annuleren & verplaatsen: gast wordt altijd verwittigd ================= */
function mcOn(k){return bkMailCfg()[k]!==false}
var _mxCard0=mxCard;mxCard=function(a){var h=_mxCard0(a);var t=mxEsc(mxDateLong(a.date));return h.replace('text-transform:capitalize">'+t,'">'+t.charAt(0).toUpperCase()+t.slice(1))};
var _mxCard1=mxCard;mxCard=function(a){var h=_mxCard1(a);var g=mxEsc(mxGcal(a));var t=mxEsc(mxDateLong(a.date));t=t.charAt(0).toUpperCase()+t.slice(1);
  h=h.replace('>'+t+'</td>','><a href="'+g+'" style="color:#14141c;text-decoration:none">'+t+'</a></td>');
  var t2=mxEsc(a.time||'')+(mxEnd(a)?' – '+mxEnd(a):'');if(a.time)h=h.replace('>'+t2+'</td>','><a href="'+g+'" style="color:#ef4056;text-decoration:none">'+t2+'</a></td>');return h};
mxICS=function(a,method){method=method||'PUBLISH';var s=new Date(a.date+'T'+(a.time||'09:00')+':00'),e=new Date(s.getTime()+(a.dur||30)*60000);var f=function(d){return d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')};
  var loc=a.kind==='meet'?(a.meetLink||'Google Meet'):a.kind==='tel'?'Telefonisch':(a.location||'');
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Marleo//Afspraak//NL','METHOD:'+method,'BEGIN:VEVENT','UID:'+a.id+'@marleo.tech','SEQUENCE:'+(method==='CANCEL'||a.moved?Math.floor(Date.now()/60000)%100000:0),'STATUS:'+(method==='CANCEL'?'CANCELLED':'CONFIRMED'),'DTSTAMP:'+f(new Date()),'DTSTART:'+f(s),'DTEND:'+f(e),'SUMMARY:Afspraak met Marleo','LOCATION:'+loc.replace(/[,;]/g,' '),'DESCRIPTION:'+(a.kind==='meet'&&a.meetLink?'Google Meet: '+a.meetLink+'\\n':'')+'Wijzigen? Antwoord op de bevestigingsmail of boek opnieuw via marleo.tech/afspraak','END:VEVENT','END:VCALENDAR'].join('\r\n')};
(function(){var _b=mxBuild;mxBuild=function(kind,a){
  if(kind!=='canc'&&kind!=='resc')return _b(kind,a);
  var n=mxFirst(a);var hi='Hallo'+(n?' '+mxEsc(n):'')+',';var when=mxDateLong(a.date)+(a.time?' om '+a.time:'');
  if(kind==='canc'){var why=a.reason?'<div style="background:#f7f7fb;border-radius:10px;padding:12px 16px;margin:16px 0 0;font-size:14px;color:#3d3f52"><i>“'+mxEsc(a.reason)+'”</i></div>':'';
    return {subject:'Afspraak geannuleerd – '+mxDayName(a.date)+' '+fmtD(a.date)+(a.time?' om '+a.time:''),
      html:mxShell({tag:'Geannuleerd',title:'Je afspraak is geannuleerd',intro:hi+'<br><br>Helaas moet ik onze afspraak van <b>'+mxEsc(when)+'</b> annuleren. Mijn excuses voor het ongemak.'+why,after:mxBtn('https://marleo.tech/afspraak/','Kies een nieuw moment')+'<div style="font-size:13px;line-height:1.6;color:#6a6a7e">De afspraak is ook uit je agenda verwijderd (bijlage). Liever bellen? <a href="tel:+32456920025" style="color:#ef4056">+32 456 92 00 25</a></div>'}),
      text:hi.replace(/<[^>]+>/g,'')+'\n\nHelaas moet ik onze afspraak van '+when+' annuleren. Mijn excuses voor het ongemak.'+(a.reason?'\n\n"'+a.reason+'"':'')+'\n\nKies een nieuw moment: https://marleo.tech/afspraak/\nLiever bellen? +32 456 92 00 25\n\n'+SIG_TXT};}
  var btn=(a.kind==='meet'&&a.meetLink)?mxBtn(a.meetLink,'📹 Deelnemen via Google Meet'):'';
  return {subject:'Afspraak verplaatst – nieuw moment: '+mxDayName(a.date)+' '+fmtD(a.date)+(a.time?' om '+a.time:''),
    html:mxShell({tag:'Verplaatst',title:'Je afspraak is verplaatst 🔄',intro:hi+'<br><br>Onze afspraak is verplaatst. Dit is het <b>nieuwe moment</b>:',card:mxCard(a),after:btn+'<div style="font-size:13px;line-height:1.7;color:#6a6a7e;margin-top:10px"><a href="'+mxEsc(mxGcal(a))+'" style="color:#ef4056;font-weight:700;text-decoration:none">📅 Toevoegen aan Google Agenda</a> (de bijlage werkt ook)<br>Past dit niet? Antwoord op deze mail of kies zelf een ander moment via <a href="https://marleo.tech/afspraak/" style="color:#ef4056">marleo.tech/afspraak</a>.</div>'}),
    text:hi.replace(/<[^>]+>/g,'')+'\n\nOnze afspraak is verplaatst. Nieuw moment: '+when+'.\n'+(a.meetLink?'Google Meet: '+a.meetLink+'\n':'')+'\nPast dit niet? Antwoord op deze mail of kies een ander moment: https://marleo.tech/afspraak/\n\n'+SIG_TXT}}})();
(function(){var _s=mxSend;mxSend=async function(kind,a,to){if(kind!=='canc'&&kind!=='resc')return _s(kind,a,to);
  var m=mxBuild(kind,a);return mxDeliver({to:to||a.guestEmail,subject:m.subject,html:m.html,text:m.text,attach:{name:kind==='canc'?'afspraak-geannuleerd.ics':'afspraak-marleo.ics',type:'text/calendar; charset=utf-8; method='+(kind==='canc'?'CANCEL':'PUBLISH'),b64:b64utf(mxICS(a,kind==='canc'?'CANCEL':'PUBLISH'))}})}})();

/* ---- annuleren met mail ---- */
function mCancel(id){var a=DATA.appointments.find(function(x){return x.id===id});if(!a)return;var em=a.guestEmail;var ok=!!em&&mcOn('canc');
  openM('✕ Afspraak annuleren',
   '<div style="margin-bottom:12px"><b>'+esc(a.title)+'</b><br><span style="color:var(--muted)">'+esc(mxDateLong(a.date))+(a.time?' om '+esc(a.time):'')+'</span></div>'+
   (em?'<div class="ag2chk"><label><input type="checkbox" id="cn_mail"'+(ok?' checked':'')+'> ✉ Mail sturen naar '+esc(em)+' (met knop om een nieuw moment te kiezen)</label></div><div class="fgroup"><label>Reden (optioneel, komt in de mail)</label><textarea id="cn_why" rows="2" placeholder="bv. Ik ben onverwacht ziek"></textarea></div><div class="hint" style="margin-bottom:6px">De afspraak verdwijnt uit je agenda en Google Agenda, en het tijdslot komt weer vrij op de boekpagina.</div>':'<div class="hint">Er is geen e-mailadres bij deze afspraak, dus er wordt geen mail gestuurd.</div>'),
   '<button class="btn subtle" onclick="closeM()">Terug</button><button class="btn" style="background:#dc2626" onclick="cancelDo(\''+id+'\')">Annuleer afspraak</button>')}
async function cancelDo(id){var a=DATA.appointments.find(function(x){return x.id===id});if(!a)return;var send=(document.getElementById('cn_mail')||{}).checked;var why=((document.getElementById('cn_why')||{}).value||'').trim();
  if(send&&a.guestEmail){try{await mxSend('canc',Object.assign({},a,{reason:why}));toast('✉ Annuleringsmail verstuurd')}catch(e){toast('Mail niet verstuurd: '+e.message+' – vink de mail uit of verbind Google',true);return}}
  var gid=a.gcalId;DATA.appointments=DATA.appointments.filter(function(x){return x.id!==id});
  if(a.bookingId&&sb)try{await sb.from('bookings').update({status:'geannuleerd'}).eq('id',a.bookingId)}catch(e){}
  var dl=a.dealId?DATA.deals.find(function(x){return x.id===a.dealId}):null;if(dl)(dl.log=dl.log||[]).push({t:Date.now(),txt:'❌ Afspraak van '+fmtD(a.date)+(a.time?' '+a.time:'')+' geannuleerd'+(send?' (gast verwittigd per mail)':'')});
  logAct('Afspraak geannuleerd: '+a.title);saveData();if(gid)gcalDelete(gid);bkPushSoon();closeM();rAgenda();toast('Afspraak geannuleerd')}
/* knop in het bewerkvenster */
(function(){var _m=mAppt;mAppt=function(id,pd,pre){_m(id,pd,pre);if(!id)return;var f=document.getElementById('mFoot');if(f&&!f.querySelector('.cnbtn'))f.insertAdjacentHTML('afterbegin','<button class="btn subtle cnbtn" style="color:#FCA5A5" onclick="mCancel(\''+id+'\')">✕ Annuleren &amp; verwittigen</button>')}})();
/* verplaatst: gast verwittigen */
(function(){var _s=saveAppt;saveAppt=function(id){var g=function(i){var e=document.getElementById(i);return e?e.value:''};var a=id?DATA.appointments.find(function(x){return x.id===id}):null;var send=false,changed=false;
  if(a&&a.guestEmail&&a.kind!=='prive'&&(a.date!==g('a_date')||(a.time||'')!==g('a_time'))){changed=true;if(mcOn('resc')&&gConnected())send=confirm('Datum of tijd is gewijzigd. Mail met het nieuwe moment sturen naar '+a.guestEmail+'?')}
  var r=_s(id);return Promise.resolve(r).then(function(){if(changed&&send){var b=DATA.appointments.find(function(x){return x.id===id});if(b){b.moved=true;mxSend('resc',b).then(function(){toast('✉ Verplaatsingsmail verstuurd')}).catch(function(e){toast('Mail mislukt: '+e.message,true)})}}})}})();
/* instellingen: extra vinkjes */
(function(){var _m=mBook;mBook=function(){_m();var body=document.getElementById('mBody');if(!body)return;var mc=bkMailCfg();var anchor=body.querySelector('.hint:last-child');
  var ck=function(k,l,d){return '<label style="display:flex;gap:8px;align-items:flex-start;margin:0 0 6px"><input type="checkbox" class="bk_m" data-k="'+k+'"'+(mc[k]!==false?' checked':'')+' style="width:auto;margin-top:3px"><span><b>'+l+'</b><br><span style="color:var(--muted);font-size:.78rem">'+d+'</span></span> <button type="button" class="btn subtle sm" style="margin-left:auto;flex:none" onclick="mxPrev(\''+k+'\')">👁 Voorbeeld</button></label>'};
  var html=ck('canc','Annuleringsmail','Als je een afspraak annuleert: excuses + knop voor een nieuw moment.')+ck('resc','Verplaatsingsmail','Als je datum of tijd wijzigt: het nieuwe moment.');
  if(anchor)anchor.insertAdjacentHTML('beforebegin',html);else body.insertAdjacentHTML('beforeend',html)}})();
(function(){var _p=mxPrev;mxPrev=function(k){if(k==='canc'||k==='resc'){var a=mxSample();if(k==='canc')a.reason='Ik ben onverwacht verhinderd';var m=mxBuild(k,a);var ov=document.createElement('div');ov.style.cssText='position:fixed;inset:0;z-index:300;background:rgba(5,5,10,.85);display:flex;flex-direction:column;align-items:center;padding:16px';
  ov.innerHTML='<div style="width:100%;max-width:680px;display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap;align-items:center"><b style="flex:1;color:#fff">'+mxEsc(m.subject)+'</b><input id="mx_to" value="giannis@marleo.tech" style="width:210px;font-size:14px!important"><button class="btn sm" id="mx_send">📨 Stuur test</button><button class="btn subtle sm" id="mx_x">✕ Sluiten</button></div><iframe style="flex:1;width:100%;max-width:680px;border:0;border-radius:12px;background:#fff" srcdoc="'+m.html.replace(/&/g,'&amp;').replace(/"/g,'&quot;')+'"></iframe>';
  document.body.appendChild(ov);ov.querySelector('#mx_x').onclick=function(){ov.remove()};ov.querySelector('#mx_send').onclick=async function(){try{await mxSend(k,a,ov.querySelector('#mx_to').value.trim());toast('✅ Testmail verstuurd')}catch(e){toast('Mislukt: '+e.message,true)}};return}
  return _p(k)}})();

/* automatische herinneringen: dezelfde dag (vanaf 08:00) + 30 min voor de start */
var MXREM=false;
async function mxRemind(){if(MXREM||!gConnected())return;MXREM=true;try{var mc=bkMailCfg(),t=ag2Today(),now=new Date(),nm=now.getHours()*60+now.getMinutes(),ch=false;
  for(var i=0;i<DATA.appointments.length;i++){var a=DATA.appointments[i];
    if(!a.guestEmail||!a.time||a.date!==t||a.pending||a.declined||a.kind==='prive')continue;
    var st=bkMin(a.time),left=st-nm;if(left<=0)continue;
    if(mc.rem30&&!a.mRem30&&left<=30&&await mxClaim(a,'rem30')){a.mRem30=true;a.mRem=true;ch=true;saveData();try{await mxSend('rem30',a)}catch(e){a.mRem30=false;mxRelease(a,'rem30')}continue}
    if(mc.rem&&!a.mRem&&nm>=480&&left>60&&a.confDay!==t&&await mxClaim(a,'rem')){a.mRem=true;ch=true;saveData();try{await mxSend('rem',a)}catch(e){a.mRem=false;mxRelease(a,'rem')}}}
  if(ch)saveData()}catch(e){}MXREM=false}
setInterval(function(){if(document.visibilityState==='visible')mxRemind()},60000);setTimeout(mxRemind,9000);
var _bkPull2=bkPull;bkPull=async function(){await _bkPull2();mxRemind()};

/* ===== Server-mails via Resend: herinneringen ook met CRM dicht ===== */
var MXSRV={ready:false,checked:0};
async function mxSrvCheck(){try{if(!sb||!CLOUD||!CLOUD.uid)return;var r=await sb.functions.invoke('mailer',{body:{ping:true}});MXSRV.ready=!!(r&&r.data&&r.data.ready);MXSRV.checked=Date.now()}catch(e){}}
function mxHash(x){var h=5381;for(var i=0;i<x.length;i++)h=((h<<5)+h+x.charCodeAt(i))|0;return String(h)}
function mxDesired(){var mc=bkMailCfg(),out=[],now=Date.now(),t=ag2Today();
  DATA.appointments.forEach(function(a){if(!a.guestEmail||!a.time||a.pending||a.declined||a.kind==='prive'||a.date<t)return;
    var st=new Date(a.date+'T'+a.time+':00').getTime();if(!(st>now))return;
    if(mc.rem30){var at=st-30*60000;if(at>now-60000)out.push({a:a,kind:'rem30',at:at})}
    if(mc.rem){var d8=new Date(a.date+'T08:00:00').getTime();if(st-d8>60*60000&&d8>now-60000&&a.confDay!==a.date)out.push({a:a,kind:'rem',at:d8})}});
  return out}
var MXSYNC=false;
async function mxSyncQueue(){if(MXSYNC||!MXSRV.ready||!sb||!CLOUD||!CLOUD.uid)return;MXSYNC=true;try{
  var since=new Date(Date.now()-864e5).toISOString();
  var r=await sb.from('mail_queue').select('id,appt_id,kind,send_at,sig,status').in('kind',['rem','rem30']).in('status',['pending','sending','sent']).gte('send_at',since);if(r.error)throw r.error;
  var rows=r.data||[],want=mxDesired(),keep={};
  for(var i=0;i<want.length;i++){var w=want[i],m=mxBuild(w.kind,w.a),sig=mxHash(m.html+'|'+new Date(w.at).toISOString());
    var hit=rows.filter(function(x){return x.appt_id===w.a.id&&x.kind===w.kind&&x.sig===sig})[0];
    if(hit){keep[hit.id]=1;continue}
    if(rows.some(function(x){return x.appt_id===w.a.id&&x.kind===w.kind&&x.status==='sent'&&Math.abs(new Date(x.send_at).getTime()-w.at)<60000}))continue;
    var ins=await sb.from('mail_queue').insert({send_at:new Date(w.at).toISOString(),to_email:w.a.guestEmail,subject:m.subject,html:m.html,body_text:m.text||null,kind:w.kind,appt_id:w.a.id,sig:sig,status:'pending'}).select('id');
    if(ins.data&&ins.data[0])keep[ins.data[0].id]=1}
  var stale=rows.filter(function(x){return x.status==='pending'&&!keep[x.id]}).map(function(x){return x.id});
  if(stale.length)await sb.from('mail_queue').update({status:'cancelled',error:'afspraak gewijzigd of geannuleerd'}).in('id',stale)
  }catch(e){console.warn('mxSync',e)}MXSYNC=false}
var _mxRemind0=mxRemind;mxRemind=async function(){if(MXSRV.ready)return;return _mxRemind0()};
setTimeout(async function(){await mxSrvCheck();mxSyncQueue()},7000);
setInterval(async function(){if(document.visibilityState!=='visible')return;if(Date.now()-MXSRV.checked>600000)await mxSrvCheck();mxSyncQueue()},60000);

/* ===== Afzender kiezen: persoonlijk (Giannis via Gmail) of koud/algemeen (info@ via Resend) ===== */
function mxIsCold(email){var e=String(email||'').toLowerCase();if(!e)return false;if(DATA.customers.some(function(c){return (c.email||'').toLowerCase()===e}))return false;
  var d=DATA.deals.filter(function(x){return (x.email||'').toLowerCase()===e})[0];return !!d&&d.stage==='nieuw'&&!d.laatstContact}
function mxFromSel(o){var g=gCfg(),pers=esc((g.fromName||'Giannis Baert')+' <'+(g.from||'giannis@marleo.tech')+'>');
  if(!MXSRV.ready)return '<input value="'+pers+'" readonly>';
  var cold=mxIsCold(o&&o.to);
  return '<select id="gm_from"><option value="giannis"'+(cold?'':' selected')+'>'+pers+' – persoonlijk</option><option value="info"'+(cold?' selected':'')+'>Marleo &lt;info@marleo.tech&gt; – koud / algemeen</option></select>'}
(function(){var _g=gmSend;gmSend=async function(o){
  if(o&&o.from==='info'){if(!MXSRV.ready)throw new Error('info@ verzenden is nog niet actief (Resend)');
    var body=o.noSig?String(o.text||''):sigStrip(o.text),txt=o.noSig?body:body+'\n\n'+SIG_TXT;
    var html='<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#1a1a22">'+sigHtmlBody(body)+(o.noSig?'':'<br><br>'+SIG_HTML)+'</div>';
    var r=await sb.functions.invoke('mailer',{body:{action:'send',mail:{to:o.to,subject:o.subject,html:html,text:txt,attach:o.attach}}});
    if(r&&r.data&&r.data.ok)return r.data;throw new Error((r&&r.data&&r.data.error)||(r&&r.error&&r.error.message)||'Resend fout')}
  return _g(o)}})();

/* ================= E-mailmarketing: campagnes met opvolging ================= */
var CAMP={list:[],rows:[],unsub:[],loaded:false};
function cpEsc(s){return esc(s==null?'':s)}
async function cpLoad(){if(!sb||!CLOUD||!CLOUD.uid)return;
  var a=await sb.from('campaigns').select('*').order('created_at',{ascending:false});CAMP.list=a.data||[];
  var b=await sb.from('mail_queue').select('id,campaign_id,deal_id,to_email,status,error,send_at,sent_at,delivered_at,opened_at,clicked_at,opens,clicks,bounced,complained').not('campaign_id','is',null).limit(5000);CAMP.rows=b.data||[];
  var c=await sb.from('mail_unsub').select('*').order('created_at',{ascending:false});CAMP.unsub=c.data||[];CAMP.loaded=true}
function cpStats(id){var r=CAMP.rows.filter(function(x){return x.campaign_id===id});
  var s={tot:r.length,gepland:0,verstuurd:0,afgeleverd:0,geopend:0,geklikt:0,bounce:0,klacht:0,afgemeld:0,mislukt:0};
  r.forEach(function(x){if(x.status==='pending'||x.status==='sending')s.gepland++;if(x.status==='sent')s.verstuurd++;if(x.delivered_at)s.afgeleverd++;if(x.opened_at)s.geopend++;if(x.clicked_at)s.geklikt++;if(x.bounced)s.bounce++;if(x.complained)s.klacht++;if(x.status==='cancelled'&&x.error==='afgemeld')s.afgemeld++;if(x.status==='failed')s.mislukt++});return s}
async function rCampagnes(){
  main().innerHTML='<div class="topbar"><div><h2>Campagnes</h2><div class="sub">E-mailmarketing naar je leads, met opvolging van geopend, geklikt en afgemeld</div></div><button class="btn" onclick="mCamp()">+ Nieuwe campagne</button></div><div class="card" style="padding:16px">Laden…</div>';
  try{await cpLoad()}catch(e){}
  var warn=MXSRV.ready?'':'<div class="card" style="border-color:#FBBF24;margin-bottom:12px"><b style="color:var(--amber)">Resend is nog niet actief.</b> Campagnes worden pas verstuurd zodra de Resend-sleutel in Supabase staat.</div>';
  var h='<div class="topbar"><div><h2>Campagnes</h2><div class="sub">E-mailmarketing naar je leads, met opvolging van geopend, geklikt en afgemeld</div></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn subtle" onclick="cpUnsubList()">🚫 Afgemeld ('+CAMP.unsub.length+')</button><button class="btn" onclick="mCamp()">+ Nieuwe campagne</button></div></div>'+warn;
  if(!CAMP.list.length)h+='<div class="card" style="padding:22px;text-align:center;color:var(--muted)">Nog geen campagnes. Maak er één: kies wie je wil mailen, schrijf je bericht en het systeem verstuurt het gespreid, elke dag een beperkt aantal.</div>';
  CAMP.list.forEach(function(c){var s=cpStats(c.id),pct=function(n){return s.verstuurd?Math.round(100*n/s.verstuurd)+'%':'–'};
    h+='<div class="card" style="margin-bottom:12px;padding:16px"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><div><b style="font-size:1.05rem">'+cpEsc(c.name)+'</b><div style="color:var(--muted);font-size:.85rem">'+cpEsc(c.subject)+' · '+new Date(c.created_at).toLocaleDateString('nl-BE')+' · max '+c.daily_limit+'/dag</div></div><div style="display:flex;gap:6px"><button class="btn subtle" onclick="cpDetail(\''+c.id+'\')">Details</button>'+(s.gepland?'<button class="btn subtle" onclick="cpStop(\''+c.id+'\')">⏹ Stop</button>':'')+'</div></div>'+
    '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(90px,1fr));gap:8px;margin-top:12px">'+[['Gepland',s.gepland],['Verstuurd',s.verstuurd],['Afgeleverd',s.afgeleverd],['Geopend',s.geopend+' ('+pct(s.geopend)+')'],['Geklikt',s.geklikt+' ('+pct(s.geklikt)+')'],['Afgemeld',s.afgemeld],['Bounce',s.bounce],['Spamklacht',s.klacht]].map(function(x){return '<div style="background:var(--track);border-radius:10px;padding:8px 10px"><div style="font-size:.7rem;color:var(--muted)">'+x[0]+'</div><b>'+x[1]+'</b></div>'}).join('')+'</div></div>'});
  main().innerHTML=h}
function cpVars(d,t){var first=String(d.contact||'').trim().split(/\s+/)[0]||'';
  return String(t).replace(/\{aanhef\}/g,first?'Hallo '+first+',':'Hallo,').replace(/\{contact\}/g,first).replace(/\{bedrijf\}/g,d.naam||'jouw zaak').replace(/\{plaats\}/g,d.plaats||'').replace(/\{categorie\}/g,d.cat||'')}
function cpAudience(f){var used={};CAMP.rows.forEach(function(x){used[String(x.to_email).toLowerCase()]=1});var un={};CAMP.unsub.forEach(function(x){un[x.email]=1});
  var cust={};(DATA.customers||[]).forEach(function(c){if(c.email)cust[c.email.toLowerCase()]=1});var seen={};
  return DATA.deals.filter(function(d){var e=String(d.email||'').toLowerCase().trim();if(!e||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)||seen[e])return false;
    if(un[e]||cust[e])return false;if(!f.again&&used[e])return false;
    if(f.stage&&f.stage!=='alle'&&d.stage!==f.stage)return false;if(d.stage==='verloren'||d.stage==='gewonnen')return false;
    if(f.cat&&String(d.cat||'').toLowerCase().indexOf(f.cat.toLowerCase())<0)return false;
    if(f.plaats&&String(d.plaats||'').toLowerCase().indexOf(f.plaats.toLowerCase())<0)return false;
    seen[e]=1;return true})}
function cpFilters(){var g=function(i){var e=document.getElementById(i);return e?e.value.trim():''};return {stage:g('cp_stage'),cat:g('cp_cat'),plaats:g('cp_plaats'),again:(document.getElementById('cp_again')||{}).checked}}
function cpPrev(){var f=cpFilters(),a=cpAudience(f),n=+document.getElementById('cp_lim').value||20;var el=document.getElementById('cp_count');if(!el)return;
  el.innerHTML='<b>'+a.length+'</b> ontvangers · verspreid over ongeveer <b>'+Math.max(1,Math.ceil(a.length/n))+'</b> werkdag(en)';
  var pv=document.getElementById('cp_pv');if(pv){var d=a[0];pv.textContent=d?cpVars(d,document.getElementById('cp_body').value):'(geen ontvangers gevonden met deze filters)'}}
function mCamp(){
  var body='<div class="fgroup"><label>Naam (intern)</label><input id="cp_name" placeholder="bv. Kappers Deinze oktober"></div>'+
  '<div class="frow"><div class="fgroup"><label>Fase van de lead</label><select id="cp_stage" onchange="cpPrev()"><option value="nieuw">Nieuw (nog niet gecontacteerd)</option><option value="alle">Alle fases</option>'+STAGES.filter(function(s){return s[0]!=='nieuw'&&s[0]!=='gewonnen'&&s[0]!=='verloren'}).map(function(s){return '<option value="'+s[0]+'">'+s[1]+'</option>'}).join('')+'</select></div><div class="fgroup"><label>Categorie bevat</label><input id="cp_cat" placeholder="bv. kapper" oninput="cpPrev()"></div><div class="fgroup"><label>Plaats bevat</label><input id="cp_plaats" placeholder="bv. Deinze" oninput="cpPrev()"></div></div>'+
  '<label style="display:flex;gap:8px;align-items:center;margin:0 0 10px;font-size:.85rem"><input type="checkbox" id="cp_again" style="width:auto" onchange="cpPrev()"> Ook leads die al in een vorige campagne zaten</label>'+
  '<div id="cp_count" class="hint" style="margin-bottom:10px"></div>'+
  '<div class="fgroup"><label>Onderwerp</label><input id="cp_sub" placeholder="bv. Een nieuwe website voor {bedrijf}?"></div>'+
  '<div class="fgroup"><label>Bericht <span style="color:var(--muted);font-weight:400">— {aanhef} {contact} {bedrijf} {plaats} {categorie}</span></label><textarea id="cp_body" oninput="cpPrev()" style="min-height:190px">{aanhef}\n\nIk kwam {bedrijf} tegen en dacht meteen: daar valt online nog winst te halen. Ik help lokale zaken met een snelle, moderne website die klanten oplevert.\n\nHeb je deze week 15 minuten voor een kort gesprek? Je kan zelf een moment kiezen: https://marleo.tech/afspraak/\n\nMet vriendelijke groeten</textarea></div>'+
  '<div class="fgroup"><label>Voorbeeld (eerste ontvanger)</label><div id="cp_pv" style="white-space:pre-wrap;background:var(--track);border-radius:10px;padding:10px;font-size:.85rem;color:var(--muted);max-height:140px;overflow:auto"></div></div>'+
  '<div class="frow"><div class="fgroup"><label>Max. per dag</label><input id="cp_lim" type="number" value="20" min="1" max="100" oninput="cpPrev()"></div><div class="fgroup"><label>Testmail naar</label><input id="cp_test" value="giannis@marleo.tech"></div></div>'+
  '<div class="hint">Verstuurd van Marleo &lt;info@marleo.tech&gt; op werkdagen tussen 09:00 en 16:30, gespreid. Elke mail bevat je handtekening en een afmeldlink. Afgemelde adressen krijgen nooit meer een campagne.</div>';
  openM('📧 Nieuwe campagne',body,'<button class="btn subtle" onclick="cpTest()">📨 Stuur test</button><button class="btn subtle" id="cp_go" onclick="cpSchedule()">Inplannen</button><button class="btn" id="cp_now" onclick="cpSendNow()">Nu versturen</button>',true);
  (async function(){try{if(!CAMP.loaded)await cpLoad()}catch(e){}cpPrev()})()}
function cpHtml(text){return '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#1a1a22">'+sigHtmlBody(ensureClose(text))+'<br><br>'+SIG_HTML+'</div>'}
async function cpTest(){var to=document.getElementById('cp_test').value.trim();if(!to){toast('Vul een testadres in',true);return}var a=cpAudience(cpFilters())[0]||{naam:'Voorbeeldbedrijf',contact:'Sarah',plaats:'Deinze',cat:'Kapper'};
  var tx=ensureClose(cpVars(a,document.getElementById('cp_body').value));
  try{if(MXSRV.ready){var r=await sb.functions.invoke('mailer',{body:{action:'send',mail:{to:to,marketing:true,subject:'[TEST] '+cpVars(a,document.getElementById('cp_sub').value),html:cpHtml(tx),text:window.MarleoMarketingText(tx)}}});if(!(r&&r.data&&r.data.ok))throw new Error((r&&r.error&&r.error.message)||'Resend fout')}
   else await gmSend({to:to,marketing:true,subject:'[TEST] '+cpVars(a,document.getElementById('cp_sub').value),html:cpHtml(tx),text:tx,from:'info'});
   toast('✅ Testmail (met ontwerp) verstuurd naar '+to)}catch(e){toast('Test mislukt: '+e.message,true)}}
function cpSlots(n,limit){var out=[],now=new Date(),day=new Date(now);day.setSeconds(0,0);
  var i=0;while(i<n){var dow=day.getDay();if(dow>0&&dow<6){var start=9*60+5,end=16*60+30,cur=day.getHours()*60+day.getMinutes()+5,lo=Math.max(start,cur);
      if(day.toDateString()!==now.toDateString())lo=start;var room=end-lo;
      if(room>=10){var take=Math.min(limit,n-i,Math.floor(room/4)+1);var step=take>1?room/(take-1):0;
        for(var k=0;k<take;k++){var m=Math.round(lo+k*step+(Math.random()*2-1));var t=new Date(day);t.setHours(Math.floor(m/60),m%60,Math.floor(Math.random()*50),0);if(t<new Date(Date.now()+60000))t=new Date(Date.now()+60000+k*240000);out.push(t)}i+=take}}
    day=new Date(day.getFullYear(),day.getMonth(),day.getDate()+1,0,0,0)}
  return out}
var CP_SENDING=false;
function cpSendNow(){return cpSchedule(true)}
async function cpSchedule(sendNow){
  if(CP_SENDING)return;
  if(!MXSRV.ready){toast('Resend is nog niet actief',true);return}
  var name=document.getElementById('cp_name').value.trim(),sub=document.getElementById('cp_sub').value.trim(),txt=document.getElementById('cp_body').value,lim=Math.max(1,Math.min(100,+document.getElementById('cp_lim').value||20));
  if(!name||!sub||!txt.trim()){toast('Vul naam, onderwerp en bericht in',true);return}
  var f=cpFilters(),aud=cpAudience(f);if(!aud.length){toast('Geen ontvangers met deze filters',true);return}
  if(aud.some(function(d){return /\{\w+\}/.test(cpVars(d,sub)+' '+cpVars(d,txt))})){toast('Niet elke ontvanger heeft een volledig ingevuld voorstel. Vul de velden in of vink die ontvanger uit.',true);return}
  var slots=sendNow?aud.map(function(_,i){return new Date(Date.now()+i*2000)}):cpSlots(aud.length,lim),when=function(d){return typeof cpScheduleStamp==='function'?cpScheduleStamp(d.toISOString()):d.toLocaleString('nl-BE')};
  if(!confirm('Campagne "'+name+'" '+(sendNow?'nu versturen naar ':'inplannen voor ')+aud.length+' ontvangers:\n'+aud.slice(0,8).map(function(d){return '• '+(d.naam||d.email)}).join('\n')+(aud.length>8?'\n… en '+(aud.length-8)+' anderen':'')+'\n\nEerste verzending: '+when(slots[0])+'\nLaatste verzending: '+when(slots[slots.length-1])+(sendNow?'\nVerzending start via de wachtrij, doorgaans binnen enkele minuten. Het dagmaximum geldt niet voor Nu versturen.':'\nBelgische tijd · maximaal '+lim+' per werkdag.')+'\n\n'+(sendNow?'Deze campagne nu versturen?':'Deze campagne definitief inplannen?')))return;
  CP_SENDING=true;var btn=document.getElementById(sendNow?'cp_now':'cp_go'),other=document.getElementById(sendNow?'cp_go':'cp_now');btn.disabled=true;if(other)other.disabled=true;btn.textContent=sendNow?'Verzending starten…':'Inplannen…';
  try{var c=await sb.from('campaigns').insert({name:name,subject:sub,body:txt,filters:f,daily_limit:lim,status:'gepland'}).select('id');if(c.error)throw c.error;var cid=c.data[0].id;
    var rows=aud.map(function(d,i){var tx=window.MarleoMarketingText(ensureClose(cpVars(d,txt)));return {send_at:slots[i].toISOString(),to_email:String(d.email).trim(),subject:cpVars(d,sub),html:cpHtml(cpVars(d,txt)),body_text:tx,kind:'campaign',campaign_id:cid,deal_id:d.id||null,status:'pending'}});
    for(var i=0;i<rows.length;i+=50){var r=await sb.from('mail_queue').insert(rows.slice(i,i+50));if(r.error)throw r.error}
    aud.forEach(function(d){if(!d.id)return;(d.log=d.log||[]).push({t:Date.now(),txt:'📧 Ingepland in campagne "'+name+'"'})});saveData();logAct('Campagne ingepland: '+name+' ('+aud.length+')');
    closeM();toast(sendNow?'Campagne staat klaar voor directe verzending naar '+aud.length+' ontvangers':'Campagne ingepland voor '+aud.length+' ontvangers');rCampagnes()}
  catch(e){toast('Mislukt: '+(e.message||e),true)}finally{CP_SENDING=false;btn.disabled=false;btn.textContent=sendNow?'Nu versturen':'Inplannen';if(other)other.disabled=false}}
async function cpStop(id){if(!confirm('Alle nog niet verstuurde mails van deze campagne annuleren?'))return;
  await sb.from('mail_queue').update({status:'cancelled',error:'gestopt'}).eq('campaign_id',id).eq('status','pending');toast('Campagne gestopt');rCampagnes()}
function cpDetail(id){var c=CAMP.list.filter(function(x){return x.id===id})[0];if(!c)return;var r=CAMP.rows.filter(function(x){return x.campaign_id===id}).sort(function(a,b){return (b.clicked_at?2:b.opened_at?1:0)-(a.clicked_at?2:a.opened_at?1:0)});
  var st=function(x){return x.complained?'🚨 spamklacht':x.bounced?'⛔ bounce':x.error==='afgemeld'?'🚫 afgemeld':x.clicked_at?'🔥 geklikt':x.opened_at?'👀 geopend':x.delivered_at?'✅ afgeleverd':x.status==='sent'?'📤 verstuurd':x.status==='pending'?'⏳ '+new Date(x.send_at).toLocaleString('nl-BE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):x.status==='failed'?'❌ '+cpEsc(x.error):'– '+cpEsc(x.error||x.status)};
  var h='<div class="hint" style="margin-bottom:8px">Bovenaan staan de warmste leads: wie geklikt of geopend heeft, kan je best opbellen of persoonlijk mailen.</div><div style="max-height:60vh;overflow:auto">'+r.map(function(x){var d=DATA.deals.filter(function(y){return y.id===x.deal_id})[0];
    return '<div style="display:flex;justify-content:space-between;gap:8px;padding:8px 4px;border-bottom:1px solid var(--line)"><div><b>'+cpEsc(d?d.naam:x.to_email)+'</b><div style="color:var(--muted);font-size:.8rem">'+cpEsc(x.to_email)+'</div></div><div style="text-align:right;white-space:nowrap">'+st(x)+(d?'<div><a href="#" onclick="closeM();vDeal(\''+d.id+'\');return false" style="font-size:.8rem">Open lead</a></div>':'')+'</div></div>'}).join('')+'</div>';
  openM('📧 '+c.name,h,'',true)}
function cpUnsubList(){var h='<div style="max-height:60vh;overflow:auto">'+(CAMP.unsub.length?CAMP.unsub.map(function(x){return '<div style="display:flex;justify-content:space-between;padding:8px 4px;border-bottom:1px solid var(--line)"><span>'+cpEsc(x.email)+'</span><span style="color:var(--muted);font-size:.8rem">'+cpEsc(x.source||'')+' · '+new Date(x.created_at).toLocaleDateString('nl-BE')+'</span></div>'}).join(''):'<div style="color:var(--muted)">Nog niemand afgemeld.</div>')+'</div>';openM('🚫 Afgemelde adressen',h,'',true)}
(function(){var i=MENU_ADMIN.findIndex(function(m){return m[0]==='outreach'});if(i>=0&&!MENU_ADMIN.some(function(m){return m[0]==='campagnes'}))MENU_ADMIN.splice(i+1,0,['campagnes','Campagnes',IC.chat]);
  var _go=go;go=function(v){if(v==='campagnes'){VIEW=v;document.querySelectorAll('#navmenu button').forEach(function(b){b.classList.toggle('active',b.dataset.v===v)});rCampagnes();window.scrollTo(0,0);return}_go(v)};
  if(typeof buildMenu==='function'&&document.getElementById('navmenu')&&document.getElementById('navmenu').children.length)buildMenu()})();

/* ===== Campagne-sjablonen (huisstijl, met afbeelding) + eigen lijst met adressen ===== */
var CPT={
 it:{n:'🖥️ Managed IT – nooit meer IT-problemen',sub:'Minder IT-gedoe voor {bedrijf}?',
  body:'{aanhef}\n\nIk ben Giannis van Marleo uit Nevele. Ik neem de IT van kleine bedrijven uit handen, zodat jij je kan focussen op je werk.',
  bul:[['Beheer & support','Pc\'s, netwerk en printers die gewoon werken, en snel hulp als het even niet lukt.'],['Beveiliging & back-ups','Je gegevens veilig, ook bij een storing, een virus of een verloren laptop.'],['Eén vast aanspreekpunt','Geen callcenter, maar één persoon die jouw zaak kent.']],
  end:'Wil je dat ik eens vrijblijvend meekijk naar jullie IT? Dat kost je niets.',cta:'Plan een gratis kennismaking'},
 mail:{n:'🔒 E-mailbeveiliging – gratis check',sub:'Kan iemand mailen in naam van {bedrijf}?',
  body:'{aanhef}\n\nIk ben Giannis van Marleo uit Nevele. Zonder de juiste instellingen kan iemand e-mails versturen die eruitzien alsof ze van jullie komen. Dat is makkelijk te voorkomen.',
  bul:[['Gratis check van je domein','Ik controleer SPF, DKIM en DMARC en stuur je een duidelijk overzicht.'],['Minder phishing in jullie naam','Nepmails met jullie naam worden geblokkeerd voor ze klanten bereiken.'],['Meer mails in de inbox','Goed ingestelde mail komt vaker aan en belandt minder in spam.']],
  end:'Zal ik de check voor jullie doen? Het duurt een dag en je zit nergens aan vast.',cta:'Vraag de gratis check aan'},
 cloud:{n:'☁️ Cloud & back-ups',sub:'Zijn de gegevens van {bedrijf} veilig opgeslagen?',
  body:'{aanhef}\n\nIk ben Giannis van Marleo uit Nevele. Wat als je laptop morgen niet meer opstart? Voor veel zaken is dat het moment waarop ze merken dat er geen goede back-up is.',
  bul:[['Automatische back-ups','Je bestanden en mails worden elke dag veilig bewaard, zonder dat je eraan denkt.'],['Professionele mailboxen','E-mail op je eigen domein, met gedeelde agenda\'s en contacten.'],['Overal aan je bestanden','Werk vanaf kantoor, thuis of onderweg, op elk toestel.']],
  end:'Ik kijk graag vrijblijvend mee wat er bij jullie al is en wat er ontbreekt.',cta:'Plan een gratis kennismaking'},
 web:{n:'🌐 Websites',sub:'Een website voor {bedrijf} die klanten oplevert',
  body:'{aanhef}\n\nIk ben Giannis van Marleo uit Nevele. Ik maak snelle, moderne websites voor zelfstandigen en kleine zaken.',
  bul:[['Snel en mobielvriendelijk','De meeste bezoekers komen via hun gsm. Jouw site is er klaar voor.'],['Vindbaar op Google','Zodat klanten in de buurt jou vinden en niet je concurrent.'],['Vanaf €279 excl. btw, eenmalig','Zonder abonnement en zonder verborgen kosten.']],
  end:'Zal ik gratis een voorbeeld voor {bedrijf} maken? Dan zie je eerst hoe het eruitziet, zonder verplichtingen.',cta:'Ja, toon me een voorbeeld'},
 ai:{n:'🤖 AI & automatisering',sub:'Minder herhaald werk bij {bedrijf}',
  body:'{aanhef}\n\nIk ben Giannis van Marleo uit Nevele. Veel zaken verliezen uren aan werk dat een computer perfect kan doen: facturen, opvolging, herinneringen en rapporten.',
  bul:[['Automatische opvolging','Herinneringen, offertes en facturen vertrekken op het juiste moment.'],['Slimme assistent','AI die mails voorbereidt en vragen van klanten beantwoordt, onder jouw controle.'],['Overzicht zonder moeite','Rapporten en cijfers die vanzelf klaarstaan.']],
  end:'Vertel me wat jou de meeste tijd kost, dan zeg ik eerlijk wat er te automatiseren valt.',cta:'Plan een gratis gesprek'}};
function cpRich(k,text,preview){var t=CPT[k];var esc2=function(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')};
  var paras=String(text).split(/\n\s*\n/).map(function(p){return '<p style="margin:0 0 14px;font-size:15px;line-height:1.65;color:#3d3f52">'+sigHtmlBody(p)+'</p>'}).join('');
  var cards=t.bul.map(function(b){return '<tr><td style="padding:0 0 10px"><table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f7f7fb;border-radius:12px"><tr><td width="5" style="width:5px;background:#ef4056;background-image:linear-gradient(180deg,#f97c1f,#ef4056,#e91e7b);border-radius:12px 0 0 12px">&nbsp;</td><td style="padding:14px 18px;font-family:Arial,Helvetica,sans-serif"><div style="font-size:15px;font-weight:700;color:#14141c">'+esc2(b[0])+'</div><div style="font-size:14px;line-height:1.55;color:#5a5c70;margin-top:3px">'+esc2(b[1])+'</div></td></tr></table></td></tr>'}).join('');
  return '<!DOCTYPE html><html><body style="margin:0;padding:0;background:#f3f4f9"><table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f3f4f9"><tr><td align="center" style="padding:24px 12px"><table width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;border-radius:16px;overflow:hidden;background:#ffffff">'+
  '<tr><td bgcolor="#12131c" style="background:#12131c;padding:0"><img src="https://marleo.tech/marleo-mail-'+k+'.png" width="600" alt="Marleo – '+esc2(t.n.replace(/^\S+\s/,''))+'" style="display:block;width:100%;max-width:600px;height:auto;border:0;background:#12131c;color:#ffffff;font-family:Arial,sans-serif;font-size:22px;font-weight:800"></td></tr>'+
  '<tr><td style="height:4px;line-height:4px;font-size:0;background:#ef4056;background-image:linear-gradient(90deg,#f97c1f,#ef4056,#e91e7b)">&nbsp;</td></tr>'+
  '<tr><td style="padding:28px 30px 6px;font-family:Arial,Helvetica,sans-serif">'+paras+'<table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:18px 0 8px">'+cards+'</table>'+
  '<p style="margin:14px 0 0;font-size:15px;line-height:1.65;color:#3d3f52">'+sigHtmlBody(t.end)+'</p>'+mxBtn('https://marleo.tech/afspraak/',esc2(t.cta))+
  '<div style="font-size:13px;color:#6a6a7e;margin:0 0 6px">Liever antwoorden? Reageer gewoon op deze mail.</div></td></tr>'+
  '<tr><td style="padding:6px 30px 26px;font-family:Arial,Helvetica,sans-serif"><div style="font-size:15px;line-height:1.6;color:#3d3f52;margin:0 0 14px">Met vriendelijke groeten,</div>'+SIG_HTML+'</td></tr></table></td></tr></table></body></html>'}
var CPTPL='';
function cpPickTpl(k){CPTPL=k;var t=CPT[k];if(!t)return;document.getElementById('cp_sub').value=t.sub;document.getElementById('cp_body').value=t.body;
  var n=document.getElementById('cp_name');if(!n.value)n.value=t.n.replace(/^\S+\s/,'');cpPrev()}
function cpPreviewHtml(){var a=cpAudience(cpFilters())[0]||{naam:'Voorbeeldbedrijf',contact:'Sarah',plaats:'Deinze',cat:'Kapper'};var txt=cpVars(a,document.getElementById('cp_body').value);
  var html=CPTPL?cpRich(CPTPL,txt):cpHtml(txt);var ov=document.createElement('div');ov.style.cssText='position:fixed;inset:0;z-index:400;background:rgba(5,5,10,.9);display:flex;flex-direction:column;align-items:center;padding:14px';
  ov.innerHTML='<button class="btn" style="margin-bottom:10px" id="cpx">Sluiten</button><iframe style="width:min(680px,100%);flex:1;border:0;border-radius:10px;background:#fff"></iframe>';document.body.appendChild(ov);ov.querySelector('iframe').srcdoc=html;ov.querySelector('#cpx').onclick=function(){ov.remove()}}
function cpParseExtra(){var el=document.getElementById('cp_extra');if(!el)return [];var out=[];
  el.value.split(/\n/).forEach(function(l){l=l.trim();if(!l)return;var m=l.match(/[^\s<>,;]+@[^\s<>,;]+\.[^\s<>,;]+/);if(!m)return;var e=m[0].toLowerCase();var rest=l.replace(m[0],'').replace(/[<>,;]/g,' ').trim();out.push({id:'',email:e,contact:rest,naam:'',stage:'extra'})});return out}
var _cpAud0=cpAudience;cpAudience=function(f){var base=f.stage==='geen'?[]:_cpAud0(f);var seen={};base.forEach(function(d){seen[String(d.email).toLowerCase()]=1});
  var used={};CAMP.rows.forEach(function(x){used[String(x.to_email).toLowerCase()]=1});var un={};CAMP.unsub.forEach(function(x){un[x.email]=1});
  cpParseExtra().forEach(function(d){if(seen[d.email]||un[d.email]||(!f.again&&used[d.email]))return;seen[d.email]=1;base.push(d)});return base};
var _mCamp0=mCamp;mCamp=function(){_mCamp0();var body=document.getElementById('mBody');if(!body)return;
  var opt='<option value="">✍️ Eigen tekst (gewone mail)</option>'+Object.keys(CPT).map(function(k){return '<option value="'+k+'">'+CPT[k].n+'</option>'}).join('');
  body.insertAdjacentHTML('afterbegin','<div class="fgroup"><label>Sjabloon (huisstijl-mail met afbeelding)</label><select id="cp_tpl" onchange="cpPickTpl(this.value)">'+opt+'</select></div>');
  var st=document.getElementById('cp_stage');if(st)st.insertAdjacentHTML('afterbegin','<option value="geen">Geen leads uit het CRM (alleen de lijst hieronder)</option>');
  var again=document.getElementById('cp_again');if(again&&again.parentNode)again.parentNode.insertAdjacentHTML('afterend','<div class="fgroup"><label>Extra e-mailadressen <span style="color:var(--muted);font-weight:400">— één per regel, eventueel met voornaam erachter</span></label><textarea id="cp_extra" oninput="cpPrev()" placeholder="info@kapsalon.be Lotte\nzaak@bedrijf.be" style="min-height:80px"></textarea></div>');
  var foot=document.getElementById('mFoot');if(foot)foot.insertAdjacentHTML('afterbegin','<button class="btn subtle" onclick="cpPreviewHtml()">👁 Voorbeeld</button>');CPTPL=''};
cpHtml=(function(_h){return function(text){return CPTPL?cpRich(CPTPL,text):_h(text)}})(cpHtml);
var _cpSch0=cpSchedule;cpSchedule=async function(sendNow){var f0=cpFilters;cpFilters=function(){var x=f0();x.tpl=CPTPL;return x};try{return await _cpSch0(sendNow)}finally{cpFilters=f0}};

/* ===== Sector-sjablonen + typen in plaats van selecteren ===== */
(function(){
 var S=function(o){return o};
 CPT.ophaal=S({img:'ophaal',cat:'ophaal,afval,container,verhuis,vuil,recycl',n:'🚛 Ophaaldiensten & containers',sub:'Ophalingen van {bedrijf} online regelen?',
  body:'{aanhef}\n\nIk ben Giannis van Marleo uit Nevele. Ik maak websites voor ophaal- en containerdiensten, zodat klanten hun aanvraag meteen online kunnen doen.',
  bul:[['Online ophaling aanvragen','Klanten kiezen zelf datum en type, jij krijgt alles netjes binnen in plaats van losse telefoontjes.'],['Tarieven en zones duidelijk','Wat je ophaalt, waar je komt en wat het kost, meteen zichtbaar.'],['Gevonden in je regio','Wie "container huren" of "ophaaldienst" zoekt in jouw buurt, vindt jou.']],
  end:'Zal ik gratis een voorbeeld maken voor {bedrijf}? Dan zie je eerst hoe het eruitziet, zonder verplichtingen.',cta:'Ja, toon me een voorbeeld'});
 CPT.horeca=S({img:'horeca',cat:'restaurant,café,cafe,bistro,frituur,snack,bakker,traiteur,tearoom,bar,hotel,b&b',n:'🍽️ Horeca',sub:'Meer gasten voor {bedrijf}, ook online',
  body:'{aanhef}\n\nIk ben Giannis van Marleo uit Nevele. Ik maak websites voor horecazaken, met menu, openingsuren en makkelijk contact.',
  bul:[['Menu en openingsuren altijd up-to-date','Geen verouderde pdf meer: gasten zien meteen wat ze zoeken, ook op hun gsm.'],['Vindbaar op Google','Zodat gasten in de buurt jou vinden als ze honger hebben.'],['Snel en verzorgd','Een site die de sfeer van jouw zaak weergeeft.']],
  end:'Zal ik gratis een voorbeeld maken voor {bedrijf}? Dan zie je eerst hoe het eruitziet, zonder verplichtingen.',cta:'Ja, toon me een voorbeeld'});
 CPT.bouw=S({img:'bouw',cat:'bouw,renov,aannem,dak,schilder,elektr,loodgiet,tegel,schrijn,tuin,stukad,timmer,vloer,las,metaal',n:'🔨 Bouw & vakmensen',sub:'Meer offerteaanvragen voor {bedrijf}',
  body:'{aanhef}\n\nIk ben Giannis van Marleo uit Nevele. Ik maak websites voor vakmensen die hun werk willen tonen en offerteaanvragen willen ontvangen.',
  bul:[['Toon je realisaties','Foto\'s van je beste werk overtuigen meer dan elke folder.'],['Offerte in één klik','Klanten vullen een kort formulier in en jij krijgt alles wat je nodig hebt.'],['Lokaal gevonden','"Dakwerker in mijn buurt" en jij staat ertussen.']],
  end:'Zal ik gratis een voorbeeld maken voor {bedrijf}? Dan zie je eerst hoe het eruitziet, zonder verplichtingen.',cta:'Ja, toon me een voorbeeld'});
 CPT.beauty=S({img:'beauty',cat:'kapper,barb,coiff,schoonheid,nagel,salon,massage,wellness,beauty',n:'💇 Kappers & beauty',sub:'Klanten van {bedrijf} zelf online laten boeken',
  body:'{aanhef}\n\nIk ben Giannis van Marleo uit Nevele. Ik maak websites voor kappers en beautysalons, met alles wat klanten willen weten en makkelijk contact.',
  bul:[['Diensten en prijzen duidelijk','Geen vragen meer per telefoon over wat je doet en wat het kost.'],['Sfeer en werk in beeld','Laat zien wat je maakt, zodat nieuwe klanten meteen vertrouwen krijgen.'],['Vindbaar op Google','Zodat klanten uit de buurt jou vinden.']],
  end:'Zal ik gratis een voorbeeld maken voor {bedrijf}? Dan zie je eerst hoe het eruitziet, zonder verplichtingen.',cta:'Ja, toon me een voorbeeld'});
 CPT.auto=S({img:'auto',cat:'garage,auto,carwash,band,polijst,carrosser,occasie',n:'🚗 Garages & auto',sub:'Meer afspraken voor {bedrijf}, minder telefoons',
  body:'{aanhef}\n\nIk ben Giannis van Marleo uit Nevele. Ik maak websites voor garages en autobedrijven, met diensten, prijzen en makkelijk contact.',
  bul:[['Diensten en prijzen zichtbaar','Onderhoud, herstelling, keuring: klanten zien meteen wat je doet.'],['Occasies online tonen','Zet je wagens zelf online, met foto\'s en prijs.'],['Lokaal gevonden','Wie een garage in de buurt zoekt, vindt jou eerst.']],
  end:'Zal ik gratis een voorbeeld maken voor {bedrijf}? Dan zie je eerst hoe het eruitziet, zonder verplichtingen.',cta:'Ja, toon me een voorbeeld'});
 CPT.praktijk=S({img:'praktijk',cat:'advoc,boekhoud,notar,consult,verzeker,fiscal,architect,immo,kine,tandarts,dokter,praktijk,coach',n:'💼 Praktijken & advies',sub:'Een professionele website voor {bedrijf}',
  body:'{aanhef}\n\nIk ben Giannis van Marleo uit Nevele. Ik maak sobere, professionele websites voor praktijken en adviesbureaus.',
  bul:[['Professioneel eerste indruk','Nieuwe klanten zoeken je eerst online. Een verzorgde site schept meteen vertrouwen.'],['Diensten helder uitgelegd','Wat je doet, voor wie en hoe ze je bereiken.'],['Gemakkelijk contact','Een duidelijke plek om een afspraak of vraag te sturen.']],
  end:'Zal ik gratis een voorbeeld maken voor {bedrijf}? Dan zie je eerst hoe het eruitziet, zonder verplichtingen.',cta:'Ja, toon me een voorbeeld'});
})();
cpRich=(function(_r){return function(k,text,p){var t=CPT[k];if(t&&t.img){var h=_r(k,text,p);return h.replace('marleo-mail-'+k+'.png','marleo-mail-'+t.img+'.png')}return _r(k,text,p)}})(cpRich);
var _cpPick0=cpPickTpl;cpPickTpl=function(k){_cpPick0(k);var t=CPT[k];var c=document.getElementById('cp_cat');if(t&&c){c.value=t.cat||'';cpPrev()}};
/* categorie-filter: meerdere zoektermen met komma (OR) + suggesties */
var _cpAud1=cpAudience;cpAudience=function(f){var terms=String(f.cat||'').toLowerCase().split(',').map(function(x){return x.trim()}).filter(Boolean);
  if(terms.length<2)return _cpAud1(f);var g=Object.assign({},f,{cat:''});return _cpAud1(g).filter(function(d){var c=String(d.cat||'').toLowerCase();return !d.id||terms.some(function(t){return c.indexOf(t)>=0})})};
(function(){var _m=mCamp;mCamp=function(){_m();var c=document.getElementById('cp_cat');if(!c)return;c.setAttribute('list','cp_catlist');c.placeholder='typ een sector, bv. ophaal of kapper (meerdere: komma)';
  var cats={};SECTORS.forEach(function(s){cats[s]=1});DATA.deals.forEach(function(d){if(d.cat)cats[String(d.cat).split('·').pop().trim()]=1});
  c.insertAdjacentHTML('afterend','<datalist id="cp_catlist">'+Object.keys(cats).sort().map(function(x){return '<option value="'+esc(x)+'">'}).join('')+'</datalist>')}})();
/* KBO-nieuwe bedrijven: sector typen i.p.v. selecteren */
(function(){var _r=rNewco;rNewco=function(){_r();var sel=document.querySelector('select[onchange*="NCFILT.sector"]');if(!sel)return;
  var inp=document.createElement('input');inp.value=NCFILT.sector||'';inp.placeholder='Alle sectoren – typ om te zoeken';inp.setAttribute('list','nc_sectlist');inp.style.minWidth='170px';
  var dl='<datalist id="nc_sectlist">'+NC_SECTORS.map(function(s){return '<option value="'+esc(s)+'">'}).join('')+'</datalist>';
  inp.onchange=function(){NCFILT.sector=NC_SECTORS.filter(function(s){return s.toLowerCase()===inp.value.trim().toLowerCase()})[0]||'';if(inp.value.trim()&&!NCFILT.sector){var m=NC_SECTORS.filter(function(s){return s.toLowerCase().indexOf(inp.value.trim().toLowerCase())>=0});NCFILT.sector=m.length===1?m[0]:''}rNewco()};
  sel.parentNode.replaceChild(inp,sel);inp.insertAdjacentHTML('afterend',dl)}})();

/* ===== Campagne: duidelijk wie de ontvangers zijn (lijst + uitvinken) ===== */
var CPEXC={};
var cpAudienceAll=cpAudience;
cpAudience=function(f){return cpAudienceAll(f).filter(function(d){return !CPEXC[String(d.email).toLowerCase().trim()]})};
function cpTog(e,on){CPEXC[decodeURIComponent(e)]=!on;cpPrev()}
function cpAllTog(on){cpAudienceAll(cpFilters()).forEach(function(d){CPEXC[String(d.email).toLowerCase().trim()]=!on});cpPrev()}
var _cpPrev4=cpPrev;
cpPrev=function(){_cpPrev4();var el=document.getElementById('cp_count');if(!el)return;
  var all=cpAudienceAll(cpFilters()),sel=all.filter(function(d){return !CPEXC[String(d.email).toLowerCase().trim()]});
  var n=+document.getElementById('cp_lim').value||20;
  el.innerHTML='Deze campagne gaat naar <b>'+sel.length+'</b> van '+all.length+' gevonden leads · verspreid over ongeveer <b>'+Math.max(1,Math.ceil(sel.length/n))+'</b> werkdag(en)';
  var box=document.getElementById('cp_list');if(!box){box=document.createElement('div');box.id='cp_list';el.parentNode.insertBefore(box,el.nextSibling)}
  if(!all.length){box.innerHTML='';return}
  box.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;margin:0 0 6px"><b style="font-size:.85rem">Ontvangers</b><span style="font-size:.8rem"><a href="#" onclick="cpAllTog(true);return false">alles aan</a> · <a href="#" onclick="cpAllTog(false);return false">alles uit</a></span></div><div style="max-height:200px;overflow:auto;border:1px solid var(--line);border-radius:10px;margin-bottom:12px">'+
   all.map(function(d){var e=String(d.email).toLowerCase().trim(),on=!CPEXC[e];return '<label style="display:flex;gap:8px;align-items:center;padding:7px 10px;border-bottom:1px solid var(--line);font-size:.83rem;cursor:pointer;margin:0;'+(on?'':'opacity:.45')+'"><input type="checkbox" style="width:auto" '+(on?'checked':'')+' onchange="cpTog(\''+encodeURIComponent(e)+'\',this.checked)"><span style="flex:1;min-width:0"><b>'+cpEsc(d.naam||e)+'</b>'+(d.contact?' · '+cpEsc(d.contact):'')+'<br><span style="color:var(--muted)">'+cpEsc(e)+(d.plaats?' · '+cpEsc(d.plaats):'')+(d.cat?' · '+cpEsc(d.cat):'')+'</span></span></label>'}).join('')+'</div>'};
var _mCamp4=mCamp;mCamp=function(){CPEXC={};_mCamp4.apply(this,arguments)};

/* ===== Campagne-reacties: "ja toon voorbeeld" / "afspraak" zichtbaar in CRM + mail ===== */
var RXU='https://ufzwdhbrmycjtlewstaw.supabase.co/functions/v1/reageer?q=__QID__&a=';
cpRich=(function(_r){return function(k,text,p){var h=_r(k,text,p),t=CPT[k]||{},ja=/^Ja/i.test(t.cta||'');
  var i=h.lastIndexOf('href="https://marleo.tech/afspraak/"');
  if(i>=0){h=h.slice(0,i)+'href="'+RXU+(ja?'ja':'afspraak')+'"'+h.slice(i+'href="https://marleo.tech/afspraak/"'.length)}
  if(ja){h=h.replace('<div style="font-size:13px;color:#6a6a7e;margin:0 0 6px">Liever antwoorden?','<div style="font-size:13px;color:#6a6a7e;margin:0 0 8px">Liever eerst even praten? <a href="'+RXU+'afspraak" style="color:#ef4056">Plan zelf een moment</a>.</div><div style="font-size:13px;color:#6a6a7e;margin:0 0 6px">Of antwoord')}
  return h}})(cpRich);
var cpQ=function(h,id){return String(h).split('__QID__').join(id||'test')};
cpTest=(function(_t){return async function(){var _h=cpHtml;cpHtml=function(x){return cpQ(_h(x),'test')};try{return await _t()}finally{cpHtml=_h}}})(cpTest);
var _cpPH=cpPreviewHtml;cpPreviewHtml=function(){var _h=cpHtml;cpHtml=function(x){return cpQ(_h(x),'test')};try{return _cpPH()}finally{cpHtml=_h}};
/* id vooraf bepalen zodat elke mail een eigen, persoonlijke link krijgt */
var _cpIns=null;
cpSchedule=(function(_s){return async function(sendNow){if(CP_SENDING)return;var q=sb.from.bind(sb);sb.from=function(tb){var o=q(tb);if(tb==='mail_queue'){var ins=o.insert.bind(o);o.insert=function(rows){if(Array.isArray(rows))rows=rows.map(function(r){var id=(crypto.randomUUID?crypto.randomUUID():null);if(!id||r.kind!=='campaign')return r;r.id=id;r.html=cpQ(r.html,id);return r});return ins(rows)}}return o};try{return await _s(sendNow)}finally{sb.from=q}}})(cpSchedule);
/* laden + weergave */
cpLoad=async function(){if(!sb||!CLOUD||!CLOUD.uid)return;
  var a=await sb.from('campaigns').select('*').order('created_at',{ascending:false});CAMP.list=a.data||[];
  var b=await sb.from('mail_queue').select('id,campaign_id,deal_id,to_email,status,error,send_at,sent_at,delivered_at,opened_at,clicked_at,opens,clicks,bounced,complained,reaction,reacted_at').not('campaign_id','is',null).limit(5000);CAMP.rows=b.data||[];
  var c=await sb.from('mail_unsub').select('*').order('created_at',{ascending:false});CAMP.unsub=c.data||[];CAMP.loaded=true;cpSyncReact()};
function cpSyncReact(){var ch=false;CAMP.rows.forEach(function(x){if(!x.reaction||!x.deal_id)return;var d=DATA.deals.filter(function(y){return y.id===x.deal_id})[0];if(!d)return;
  d.rx=d.rx||{};var key=x.id;if(d.rx[key])return;d.rx[key]=1;
  (d.log=d.log||[]).push({t:new Date(x.reacted_at||Date.now()).getTime(),txt:(x.reaction==='afspraak'?'📅 Wil een afspraak (via campagnemail)':'🔥 Wil een voorbeeld (via campagnemail: "Ja, toon me een voorbeeld")')});
  d.hot=true;ch=true;toast((x.reaction==='afspraak'?'📅 ':'🔥 ')+(d.naam||x.to_email)+(x.reaction==='afspraak'?' wil een afspraak':' wil een voorbeeld'))});if(ch)saveData()}
var _cpDet5=cpDetail;
var CPR=function(x){return x.reaction==='afspraak'?'📅 wil afspraak':x.reaction==='ja'?'🔥 wil voorbeeld':''};
rCampagnes=(function(_r){return async function(){if(!MXSRV.ready){try{await mxSrvCheck()}catch(e){}}await _r();
  var re=CAMP.rows.filter(function(x){return x.reaction}).sort(function(a,b){return new Date(b.reacted_at)-new Date(a.reacted_at)});
  var box='<div class="card" style="margin-bottom:12px;padding:16px;border-color:'+(re.length?'#F97C1F':'var(--line)')+'"><b>🔥 Reacties op je campagnes</b> <span style="color:var(--muted);font-size:.85rem">(klik op "Ja, toon me een voorbeeld" of "Plan een afspraak")</span>'+
   (re.length?re.map(function(x){var d=DATA.deals.filter(function(y){return y.id===x.deal_id})[0];return '<div style="display:flex;justify-content:space-between;gap:8px;padding:9px 2px;border-bottom:1px solid var(--line);flex-wrap:wrap"><div><b>'+cpEsc(d?d.naam:x.to_email)+'</b> · '+CPR(x)+'<div style="color:var(--muted);font-size:.8rem">'+cpEsc(x.to_email)+' · '+new Date(x.reacted_at).toLocaleString('nl-BE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+'</div></div><div style="display:flex;gap:6px;align-items:center">'+(d?'<button class="btn subtle sm" onclick="vDeal(\''+d.id+'\')">Open lead</button>':'')+'<a class="btn subtle sm" href="mailto:'+cpEsc(x.to_email)+'">✉ Mail</a></div></div>'}).join(''):'<div style="color:var(--muted);margin-top:6px">Nog geen reacties. Zodra iemand klikt, zie je het hier, in het leadlogboek en krijg je een mail op giannis@marleo.tech.</div>')+'</div>';
  var m=main();var anchor=m.querySelector('.card');if(anchor)anchor.insertAdjacentHTML('beforebegin',box);else m.insertAdjacentHTML('beforeend',box)}})(rCampagnes);
cpDetail=function(id){_cpDet5(id);var b=document.getElementById('mBody');if(!b)return;
  CAMP.rows.filter(function(x){return x.campaign_id===id&&x.reaction}).forEach(function(x){var el=[].slice.call(b.querySelectorAll('div')).filter(function(e){return e.children.length===0&&e.textContent===x.to_email})[0];if(el){var c=el.parentNode.parentNode;var r=c.children[1];if(r)r.insertAdjacentHTML('afterbegin','<div style="color:#F97C1F;font-weight:700">'+CPR(x)+'</div>')}})};
setInterval(async function(){if(document.visibilityState!=='visible'||!sb||!CLOUD||!CLOUD.uid)return;try{await cpLoad()}catch(e){}},120000);
setTimeout(function(){try{if(sb&&CLOUD&&CLOUD.uid)cpLoad()}catch(e){}},6000);

/* ===== Campagne: duidelijke doelgroep (klant / lead / nieuw), redenen van uitsluiting, persoonlijk ===== */
var CPWEB={'':'Alle',geen:'Geen website / enkel social of gids',zwak:'Zwakke, verouderde of kapotte website',heeft:'Heeft een goede website'};
function cpWebKind(d){var o=String(d.online||'').toLowerCase();if(/geen website|enkel|kapot|zwak|verouderd|niet op google/.test(o)){return /geen website|enkel/.test(o)?'geen':'zwak'}if(/website/.test(o))return 'heeft';return ''}
function cpIsInbound(d){return d.cat==='Website-aanvraag'||d.kanaal==='Website'}
function cpFirst(d){return String(d.contact||'').trim().split(/\s+/)[0]||''}
var _cpF6=cpFilters;cpFilters=function(){var x=_cpF6(),g=function(i){var e=document.getElementById(i);return e?e.value:''};x.web=g('cp_web');x.named=!!(document.getElementById('cp_named')||{}).checked;return x};
cpAudienceAll=(function(_a){return function(f){var st=f.stage==='opvolg';var base=_a(st?Object.assign({},f,{stage:'alle'}):f);
  return base.filter(function(d){if(!d.id)return true;if(cpIsInbound(d))return false;
    if(st&&['gesprek','demo','offerte'].indexOf(d.stage)<0)return false;
    if(f.web&&cpWebKind(d)!==f.web)return false;if(f.named&&!cpFirst(d))return false;return true})}})(cpAudienceAll);
function cpWhy(f){var un={};CAMP.unsub.forEach(function(x){un[x.email]=1});var cu={};(DATA.customers||[]).forEach(function(c){if(c.email)cu[c.email.toLowerCase().trim()]=1});
  var used={};CAMP.rows.forEach(function(x){used[String(x.to_email).toLowerCase()]=1});var inc={};cpAudienceAll(f).forEach(function(d){inc[d.id]=1});
  var n={geen:0,klant:0,afgemeld:0,verloren:0,inkomend:0,eerder:0,anders:0},seen={};
  DATA.deals.forEach(function(d){if(inc[d.id])return;var e=String(d.email||'').toLowerCase().trim();
    if(!e||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e))n.geen++;else if(cu[e]||d.stage==='gewonnen')n.klant++;else if(un[e])n.afgemeld++;else if(d.stage==='verloren')n.verloren++;else if(cpIsInbound(d))n.inkomend++;else if(!f.again&&used[e])n.eerder++;else n.anders++});
  return n}
var _cpPrev6=cpPrev;
cpPrev=function(){_cpPrev6();var el=document.getElementById('cp_count');if(!el)return;var f=cpFilters(),all=cpAudienceAll(f),sel=all.filter(function(d){return !CPEXC[String(d.email).toLowerCase().trim()]});
  var SL={};STAGES.forEach(function(s){SL[s[0]]=s[1]});
  var box=document.getElementById('cp_list');
  if(box){box.innerHTML=all.length?'<div style="display:flex;justify-content:space-between;align-items:center;margin:0 0 6px"><b style="font-size:.85rem">Ontvangers ('+sel.length+' van '+all.length+')</b><span style="font-size:.8rem"><a href="#" onclick="cpAllTog(true);return false">alles aan</a> · <a href="#" onclick="cpAllTog(false);return false">alles uit</a></span></div><div style="max-height:230px;overflow:auto;border:1px solid var(--line);border-radius:10px;margin-bottom:8px">'+
   all.map(function(d){var e=String(d.email).toLowerCase().trim(),on=!CPEXC[e],fn=cpFirst(d),wk=cpWebKind(d),nb=/^Nieuw bedrijf/.test(d.cat||'');
    var tag=function(t,c){return '<span style="display:inline-block;font-size:.68rem;padding:1px 7px;border-radius:99px;margin-right:4px;background:'+c+'22;color:'+c+'">'+t+'</span>'};
    var badges=(d.id?tag(nb?'🆕 nieuw bedrijf':'Lead · '+(SL[d.stage]||d.stage),nb?'#22C55E':'#60A5FA'):tag('Extra adres','#A78BFA'))+(wk==='geen'?tag('geen website','#F97C1F'):wk==='zwak'?tag('zwakke site','#FBBF24'):wk==='heeft'?tag('heeft site','#94A3B8'):'')+(fn?'':tag('⚠ geen voornaam → "Hallo,"','#FBBF24'));
    return '<div style="display:flex;gap:8px;align-items:flex-start;padding:7px 10px;border-bottom:1px solid var(--line);font-size:.83rem;'+(on?'':'opacity:.45')+'"><input type="checkbox" style="width:auto;margin-top:3px" '+(on?'checked':'')+' onchange="cpTog(\''+encodeURIComponent(e)+'\',this.checked)"><span style="flex:1;min-width:0"><a href="#" onclick="cpPreviewFor(\''+encodeURIComponent(e)+'\');return false" style="font-weight:700;color:inherit" title="Toon de mail zoals deze persoon hem krijgt">'+cpEsc(d.naam||e)+'</a>'+(fn?' · '+cpEsc(d.contact):'')+'<br><span style="color:var(--muted)">'+cpEsc(e)+(d.plaats?' · '+cpEsc(d.plaats):'')+(d.cat?' · '+cpEsc(String(d.cat).replace(/^Nieuw bedrijf · /,'')):'')+'</span><br>'+badges+'</span></div>'}).join('')+'</div>':''}
  var w=document.getElementById('cp_why');if(!w){w=document.createElement('div');w.id='cp_why';w.className='hint';w.style.marginBottom='12px';var b=document.getElementById('cp_list');if(b)b.parentNode.insertBefore(w,b.nextSibling)}
  var n=cpWhy(f),parts=[];[['klant','🤝 huidige klanten (nooit gemaild)'],['afgemeld','🚫 afgemeld'],['geen','✉ zonder geldig e-mailadres'],['verloren','❌ verloren leads'],['inkomend','📥 inkomende aanvragen via website (die contacteer je persoonlijk)'],['eerder','📨 al eerder in een campagne'],['anders','⏭ andere fase of filter']].forEach(function(p){if(n[p[0]])parts.push('<b>'+n[p[0]]+'</b> '+p[1])});
  var named=sel.filter(function(d){return cpFirst(d)}).length,extra='';
  var t=CPT[CPTPL];if(t&&t.cat){var kw=String(t.cat).toLowerCase().split(',').map(function(x){return x.trim()}).filter(Boolean);var fit=sel.filter(function(d){var c=String(d.cat||'').toLowerCase();return kw.some(function(k){return c.indexOf(k)>=0})}).length;
    if(sel.length&&fit<sel.length)extra='<br>⚠ <b>'+(sel.length-fit)+'</b> ontvangers passen niet bij de sector van dit sjabloon ('+cpEsc(t.n.replace(/^\S+\s/,''))+'). Vul hierboven "Categorie bevat" in of vink ze uit.'}
  w.innerHTML='👤 <b>'+named+'</b> van '+sel.length+' hebben een voornaam ("Hallo Sarah,"), de rest krijgt "Hallo,".'+extra+(parts.length?'<br>Niet meegenomen: '+parts.join(' · '):'')};
function cpPreviewFor(e){e=decodeURIComponent(e);var a=cpAudienceAll(cpFilters()).filter(function(d){return String(d.email).toLowerCase().trim()===e})[0];if(!a)return;
  var html=cpQ(cpHtml(cpVars(a,document.getElementById('cp_body').value)),'test');var ov=document.createElement('div');ov.style.cssText='position:fixed;inset:0;z-index:400;background:rgba(5,5,10,.9);display:flex;flex-direction:column;align-items:center;padding:14px';
  ov.innerHTML='<div style="color:#fff;margin-bottom:8px">Zo ziet <b>'+cpEsc(a.naam||e)+'</b> de mail · onderwerp: '+cpEsc(cpVars(a,document.getElementById('cp_sub').value))+'</div><button class="btn" style="margin-bottom:10px" id="cpx">Sluiten</button><iframe style="width:min(680px,100%);flex:1;border:0;border-radius:10px;background:#fff"></iframe>';document.body.appendChild(ov);ov.querySelector('iframe').srcdoc=html;ov.querySelector('#cpx').onclick=function(){ov.remove()}}
var _mCamp6=mCamp;mCamp=function(){_mCamp6.apply(this,arguments);
  var st=document.getElementById('cp_stage');if(st){var lab={geen:'Geen leads uit het CRM (alleen extra adressen)',nieuw:'🆕 Nieuwe leads: nog niet gecontacteerd',alle:'Alle actieve leads (geen klanten)',gecontacteerd:'📨 Al gecontacteerd, nog geen gesprek'};
    [].slice.call(st.options).forEach(function(o){if(lab[o.value])o.text=lab[o.value]});
    if(![].some.call(st.options,function(o){return o.value==='opvolg'}))st.insertAdjacentHTML('beforeend','<option value="opvolg">💬 In opvolging (gesprek, demo of offerte)</option>');
    var lb=st.parentNode.querySelector('label');if(lb)lb.textContent='Wie? (huidige klanten krijgen nooit een campagne)';
    var row=st.closest('.frow');if(row&&!document.getElementById('cp_web'))row.insertAdjacentHTML('afterend','<div class="frow"><div class="fgroup"><label>Website van de lead</label><select id="cp_web" onchange="cpPrev()">'+Object.keys(CPWEB).map(function(k){return '<option value="'+k+'">'+CPWEB[k]+'</option>'}).join('')+'</select></div><div class="fgroup"><label style="display:flex;gap:8px;align-items:center;margin-top:22px"><input type="checkbox" id="cp_named" style="width:auto" onchange="cpPrev()"> Alleen leads met een voornaam</label></div></div>')}
  cpPrev()};

/* ===== Social media planner (Instagram via Metricool) ===== */
var SOC={list:[],loaded:false,open:{}};
async function socLoad(){if(!sb||!CLOUD||!CLOUD.uid)return;var r=await sb.from('social_posts').select('*').order('publish_at',{ascending:true});SOC.list=r.data||[];SOC.loaded=true}
function socToggle(id){SOC.open[id]=!SOC.open[id];rSocial()}
async function rSocial(){
  if(!SOC.loaded){main().innerHTML='<div class="topbar"><div><h2>Social media</h2></div></div><div class="card" style="padding:16px">Laden…</div>';try{await socLoad()}catch(e){}}
  var now=Date.now(),L=SOC.list,fut=L.filter(function(p){return new Date(p.publish_at).getTime()>now}),past=L.filter(function(p){return new Date(p.publish_at).getTime()<=now});
  var st=function(p){var t=new Date(p.publish_at).getTime();if(p.status==='gepost')return ['✅ Gepost','#22C55E'];if(t<=now)return ['⏳ Tijd verstreken, controleer in Metricool','#FBBF24'];return ['🗓 Ingepland','#60A5FA']};
  var fmt=function(p){var d=new Date(p.publish_at);return d.toLocaleDateString('nl-BE',{weekday:'short',day:'numeric',month:'long'})+' · '+d.toLocaleTimeString('nl-BE',{hour:'2-digit',minute:'2-digit'})};
  var next=fut[0];var last=L.length?L[L.length-1]:null;
  var stat=function(a,b){return '<div style="background:var(--track);border-radius:10px;padding:10px 12px"><div style="font-size:.7rem;color:var(--muted)">'+a+'</div><b>'+b+'</b></div>'};
  var h='<div class="topbar"><div><h2>Social media</h2><div class="sub">Instagram @marleo.tech · planning via Metricool, elke werkdag om 10:00 automatisch gepost</div></div><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn subtle" target="_blank" rel="noopener" href="https://app.metricool.com/">Open Metricool</a><a class="btn subtle" target="_blank" rel="noopener" href="https://www.instagram.com/marleo.tech/">Open Instagram</a></div></div>'+
  '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-bottom:14px">'+stat('Ingepland',fut.length)+stat('Volgende post',next?fmt(next):'–')+stat('Laatst ingepland tot',last?new Date(last.publish_at).toLocaleDateString('nl-BE',{day:'numeric',month:'short'}):'–')+stat('Gepost tot nu',L.filter(function(p){return p.status==='gepost'}).length)+'</div>';
  if(!L.length)h+='<div class="card" style="padding:22px;text-align:center;color:var(--muted)">Nog geen posts in de planner.</div>';
  var card=function(p){var s=st(p),o=SOC.open[p.id],body=String(p.body||''),sh=body.length>170&&!o?body.slice(0,170).replace(/\s+\S*$/,'')+'…':body;
    return '<div class="card" style="margin-bottom:10px;padding:12px;display:flex;gap:14px;flex-wrap:wrap"><img src="'+cpEsc(p.image||'')+'" alt="" loading="lazy" style="width:112px;height:140px;object-fit:cover;border-radius:10px;background:var(--track);flex:none"><div style="flex:1;min-width:220px"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>'+cpEsc(p.title||'Post')+'</b><span style="font-size:.75rem;padding:2px 9px;border-radius:99px;background:'+s[1]+'22;color:'+s[1]+'">'+s[0]+'</span></div><div style="color:var(--muted);font-size:.82rem;margin:2px 0 8px">'+fmt(p)+' · Instagram</div><div style="white-space:pre-wrap;font-size:.86rem;line-height:1.5">'+cpEsc(sh)+'</div>'+(body.length>170?'<a href="#" onclick="socToggle(\''+p.id+'\');return false" style="font-size:.8rem">'+(o?'Minder tonen':'Volledige tekst')+'</a>':'')+(p.metrics&&p.metrics.likes!=null?'<div style="margin-top:8px;font-size:.82rem">❤ '+(p.metrics.likes||0)+' · 💬 '+(p.metrics.comments||0)+' · 👁 '+(p.metrics.reach||0)+'</div>':'')+'</div></div>'};
  if(fut.length)h+='<h3 style="margin:14px 0 8px">Komende posts</h3>'+fut.map(card).join('');
  if(past.length)h+='<h3 style="margin:18px 0 8px">Al aan de beurt geweest</h3>'+past.slice().reverse().map(card).join('');
  h+='<div class="hint" style="margin-top:12px">Deze pagina toont de planning zoals ze in Metricool staat. De cijfers (likes, bereik) verschijnen zodra de eerste posts gepubliceerd zijn en ik de planning bijwerk.'+(L.length?' Laatst bijgewerkt: '+new Date(L.reduce(function(m,p){return p.synced_at>m?p.synced_at:m},'')).toLocaleString('nl-BE',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'')+'</div>';
  main().innerHTML=h}
(function(){var i=MENU_ADMIN.findIndex(function(m){return m[0]==='campagnes'});if(i>=0&&!MENU_ADMIN.some(function(m){return m[0]==='social'}))MENU_ADMIN.splice(i+1,0,['social','Social media',IC.chat]);
  var _g2=go;go=function(v){if(v==='social'){VIEW=v;document.querySelectorAll('#navmenu button').forEach(function(b){b.classList.toggle('active',b.dataset.v===v)});rSocial();window.scrollTo(0,0);return}_g2(v)};
  if(typeof buildMenu==='function'&&document.getElementById('navmenu')&&document.getElementById('navmenu').children.length)buildMenu()})();

/* ===== E-mailsjablonen: verzenden in huisstijl met handtekening ===== */
function utLinks(t){return String(t||'').split('\n').map(function(l){var m=l.trim();
  if(/^(?!https?:\/\/)(www\.|[a-z0-9-]+\.[a-z0-9.-]+\.[a-z]{2,}|[a-z0-9-]+\.(netlify\.app|github\.io|pages\.dev|vercel\.app|be|com|nl|eu|tech))(\/\S*)?$/i.test(m))return 'https://'+m;return l}).join('\n')}
function utHtml(subject,body){var LK='color:#ef4056;font-weight:700;text-decoration:underline';
  var subj=String(subject||'')+' '+String(body||''),lbl=/demo|voorbeeld/i.test(subj)?'👀 Bekijk de demo':'🌐 Bekijk de website';
  var paras=ensureClose(sigStrip(utLinks(body))).split(/\n\s*\n/).map(function(p){
    var lines=p.split('\n'),out=[],buf=[];
    var flush=function(){if(buf.length){out.push('<p style="margin:0 0 14px">'+sigHtmlBody(buf.join('\n')).replace(/<a href="([^"]+)">[^<]*<\/a>/g,function(m,u){return '<a href="'+u+'" style="'+LK+'">'+mxEsc(u.replace(/^https?:\/\//,'').replace(/\/$/,''))+'</a>'})+'</p>');buf=[]}};
    lines.forEach(function(l){if(/^https?:\/\/\S+$/.test(l.trim())){flush();out.push(mxBtn(l.trim(),lbl)+'<div style="font-size:12px;color:#8a8ca0;margin:0 0 14px;word-break:break-all">'+mxEsc(l.trim())+'</div>')}else buf.push(l)});flush();return out.join('')}).join('');
  return mxShell({tag:'Marleo',title:mxEsc(subject),intro:paras,close:false}).replace('Je krijgt deze mail omdat je een afspraak boekte via marleo.tech. ','Je ontvangt deze mail van Marleo. ')}
utSend=async function(id){var r=utVals(id);if(!r.v.email){toast('Geen e-mailadres bij deze lead of klant',true);return}
  if(PHRE.test(r.body+r.subject)&&!confirm('Er staan nog lege velden in de mail ('+(r.body+r.subject).match(PHRE)[0]+'). Toch versturen?'))return;
  var html=utHtml(r.subject,r.body),txt=sigStrip(r.body)+'\n\n'+SIG_TXT,cold=mxIsCold(r.v.email)&&MXSRV.ready;
  try{if(cold||!gConnected())await mxDeliver({to:r.v.email,subject:r.subject,html:html,text:txt});else await gmSend({to:r.v.email,subject:r.subject,html:html,text:txt});
    toast('✅ Verstuurd naar '+r.v.email+(cold?' (van info@)':''));utLog(r);closeM()}catch(e){toast('Versturen mislukt: '+e.message,true)}};
function utPreviewHtml(id){var r=utVals(id);var ov=document.createElement('div');ov.style.cssText='position:fixed;inset:0;z-index:500;background:rgba(5,5,10,.9);display:flex;flex-direction:column;align-items:center;padding:14px';
  ov.innerHTML='<button class="btn" style="margin-bottom:10px" id="utx">Sluiten</button><iframe style="width:min(680px,100%);flex:1;border:0;border-radius:10px;background:#fff"></iframe>';document.body.appendChild(ov);ov.querySelector('iframe').srcdoc=utHtml(r.subject,r.body);ov.querySelector('#utx').onclick=function(){ov.remove()}}
(function(){var _u=useTemplate;useTemplate=function(id){_u(id);var f=document.getElementById('mFoot');if(!f)return;
  if(!f.querySelector('.utsend')&&(MXSRV.ready||gConnected()))f.insertAdjacentHTML('beforeend','<button class="btn utsend" style="background:#16a34a" onclick="utSend(\''+id+'\')">📨 Verstuur nu</button>');
  if(!f.querySelector('.utprev'))f.insertAdjacentHTML('afterbegin','<button class="btn subtle utprev" onclick="utPreviewHtml(\''+id+'\')">👁 Voorbeeld</button>')}})();

/* ===== E-mail sturen vanuit klant of lead: zelf schrijven of sjabloon ===== */
var MC={kind:'',id:''};
function mcParty(){var o=MC.kind==='c'?(customer(MC.id)||{}):(DATA.deals.find(function(x){return x.id===MC.id})||{});
  return MC.kind==='c'?{o:o,bedrijf:o.name||'',contact:o.contact||'',email:o.email||'',tel:o.phone||''}:{o:o,bedrijf:o.naam||'',contact:o.contact||'',email:o.email||'',tel:o.tel||''}}
function mCompose(kind,id){MC={kind:kind,id:id};var p=mcParty();
  var opts='<option value="">✍️ Zelf schrijven</option>'+(DATA.emailtemplates||[]).map(function(t){return '<option value="'+t.id+'">'+esc(t.name)+'</option>'}).join('');
  openM('✉ E-mail naar '+p.bedrijf,
   '<div class="frow"><div class="fgroup"><label>Aan</label><input id="mc_to" value="'+esc(p.email)+'" placeholder="e-mailadres" oninput="mcHint()"></div><div class="fgroup"><label>Verstuur van</label><select id="mc_from" onchange="mcHint()"><option value="giannis"'+(MC.kind==='c'||(p.o.stage&&p.o.stage!=='nieuw')?' selected':'')+'>Giannis Baert &lt;giannis@marleo.tech&gt; (persoonlijk)</option><option value="info"'+(MC.kind==='d'&&(!p.o.stage||p.o.stage==='nieuw')?' selected':'')+'>Marleo &lt;info@marleo.tech&gt; (koud/algemeen)</option></select></div></div><div id="mc_hint" class="hint" style="margin:-4px 0 10px"></div>'+
   '<div class="fgroup"><label>Sjabloon</label><select id="mc_tpl" onchange="mcPick()">'+opts+'</select></div>'+
   '<div class="fgroup"><label>Onderwerp</label><input id="mc_sub" placeholder="Onderwerp"></div>'+
   '<div class="fgroup"><label>Bericht</label><textarea id="mc_body" style="min-height:220px" placeholder="Schrijf hier je bericht…">'+esc(mcGreet())+'</textarea></div>'+
   '<div class="hint">Je e-mailhandtekening wordt automatisch onderaan toegevoegd, in de huisstijl van Marleo. Vul eventuele {velden} in voor je verstuurt.</div>',
   '<button class="btn subtle" onclick="mcPreview()">👁 Voorbeeld</button><button class="btn" style="background:#16a34a" onclick="mcSend()">📨 Verstuur</button>',true);mcHint()}
function mcHint(){var f=document.getElementById('mc_from'),h=document.getElementById('mc_hint');if(!f||!h)return;h.textContent=f.value==='giannis'?(gConnected()?'Gaat via je Gmail, verschijnt ook in je Verzonden-map.':'Gaat via Resend met jouw naam als afzender. Antwoorden komen op giannis@marleo.tech.'):'Gaat via Resend van info@marleo.tech. Antwoorden komen op info@marleo.tech.'}
function mcVars(){var p=mcParty();return {bedrijf:p.bedrijf,naam:p.contact?p.contact.split(' ')[0]:p.bedrijf,email:p.email,tel:p.tel,boeklink:'https://marleo.tech/afspraak/'}}
function mcPick(){var id=document.getElementById('mc_tpl').value;var body=document.getElementById('mc_body');
  if(!id){document.getElementById('mc_sub').value='';body.value=mcGreet();return}
  var t=DATA.emailtemplates.find(function(x){return x.id===id});if(!t)return;
  var tmp=document.createElement('select');tmp.id='ut_who';tmp.style.display='none';tmp.innerHTML='<option value="'+MC.kind+':'+MC.id+'" selected>x</option>';document.body.appendChild(tmp);
  var r;try{r=utVals(id)}finally{tmp.remove()}
  var p=mcParty();if(!p.contact){r.body=r.body.replace(/^(Dag|Hallo|Beste)\s+[^\n,]*,/,'$1,')}
  document.getElementById('mc_sub').value=r.subject;body.value=sigStrip(r.body)}
function mcGreet(){var p=mcParty(),fn=p.contact?p.contact.split(' ')[0]:'';return (fn?'Dag '+fn+',':'Dag,')+'\n\n\n\nMet vriendelijke groeten'}
function mcVal(){return {to:document.getElementById('mc_to').value.trim(),sub:document.getElementById('mc_sub').value.trim(),body:document.getElementById('mc_body').value}}
function mcPreview(){var m=mcVal();var ov=document.createElement('div');ov.style.cssText='position:fixed;inset:0;z-index:500;background:rgba(5,5,10,.9);display:flex;flex-direction:column;align-items:center;padding:14px';
  ov.innerHTML='<button class="btn" style="margin-bottom:10px" id="mcx">Sluiten</button><iframe style="width:min(680px,100%);flex:1;border:0;border-radius:10px;background:#fff"></iframe>';document.body.appendChild(ov);ov.querySelector('iframe').srcdoc=utHtml(m.sub||'(onderwerp)',m.body);ov.querySelector('#mcx').onclick=function(){ov.remove()}}
async function mcSend(){var m=mcVal();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m.to)){toast('Vul een geldig e-mailadres in',true);return}if(!m.sub||!m.body.trim()){toast('Vul onderwerp en bericht in',true);return}
  if(PHRE.test(m.sub+m.body)&&!confirm('Er staan nog lege velden in de mail ('+(m.sub+m.body).match(PHRE)[0]+'). Toch versturen?'))return;
  m.body=ensureClose(utLinks(m.body));var html=utHtml(m.sub,m.body),txt=sigStrip(m.body)+'\n\n'+SIG_TXT,fr=(document.getElementById('mc_from')||{}).value||'info',cold=fr==='info';
  try{if(fr==='info')await mxDeliver({to:m.to,subject:m.sub,html:html,text:txt,from:'info'});else if(gConnected())await gmSend({to:m.to,subject:m.sub,html:html,text:txt});else{if(!MXSRV.ready)throw new Error('Resend is niet actief en Google niet verbonden');await mxDeliver({to:m.to,subject:m.sub,html:html,text:txt,from:'giannis'})}
    var p=mcParty(),o=p.o;(o.log=o.log||[]).push({t:Date.now(),txt:'✉️ E-mail verstuurd: "'+m.sub+'"'});if(MC.kind==='d'){o.laatstContact=today()}saveData();logAct('E-mail verstuurd naar '+p.bedrijf+': '+m.sub);
    toast('✅ Verstuurd naar '+m.to+(cold?' (van info@)':' (van giannis@)'));closeM()}catch(e){toast('Versturen mislukt: '+e.message,true)}}
/* knoppen */
(function(){var _vd=vDeal;vDeal=function(id){_vd(id);var f=document.getElementById('mFoot');if(f&&!f.querySelector('.mcbtn'))f.insertAdjacentHTML('afterbegin','<button class="btn subtle mcbtn" onclick="mCompose(\'d\',\''+id+'\')">✉ Verstuur e-mail</button>')}})();

/* ===== Afsluiting, aanhef en opschoning voor alle mails ===== */
var PHRE=/\{\w+\}|\[[^\]\n]{3,}\]/;
function ensureClose(t){var s=sigStrip(String(t||''));var last=s.split('\n').filter(function(l){return l.trim()}).slice(-3).join(' ');
  if(/groeten|groetjes|hartelijk|met dank/i.test(last))return s;return s.replace(/\s+$/,'')+'\n\nMet vriendelijke groeten,'}
(function(){var _v=utVals;utVals=function(id){var r=_v(id);var who=(document.getElementById('ut_who')||{}).value||'',o=null;
  if(who.indexOf('c:')===0)o=customer(who.slice(2));else if(who.indexOf('d:')===0)o=DATA.deals.find(function(x){return x.id===who.slice(2)});
  var hasC=!!(o&&o.contact),fn=hasC?String(o.contact).split(' ')[0]:'';
  var b=r.body;if(hasC)b=b.replace(/^Beste,/,'Beste '+fn+',');else b=b.replace(/^(Dag|Hallo|Beste)\s+[^\n,]*,/,'$1,');
  r.body=ensureClose(utLinks(b));return r}})();
setTimeout(function(){try{if(!DATA.emailtemplates||DATA.tplFix2)return;var rep=[['\nGroeten,\nGiannis Baert','\nMet vriendelijke groeten,\nGiannis Baert'],['stuurde ik u een bericht','stuurde ik jullie een bericht'],['vindt u in bijlage','vind je in bijlage'],['ontvangt u de voorschotfactuur','ontvangen jullie de voorschotfactuur'],['Bedankt!\nGiannis · Marleo','Bedankt en met vriendelijke groeten,\nGiannis · Marleo']];
  DATA.emailtemplates.forEach(function(t){rep.forEach(function(r){t.body=String(t.body).split(r[0]).join(r[1])});if(/^Re: Korte security-check/.test(t.subject))t.subject=t.subject.replace(/^Re: Korte/,'Opvolging: korte')});DATA.tplFix2=1;saveData()}catch(e){}},4000);

document.addEventListener('click',function(e){var h=e.target.closest&&e.target.closest('.taskpop .tp-head');if(h&&!e.target.closest('.tp-x')&&window.innerWidth<=760){var t=document.getElementById('taskPop');if(t)t.remove();go('tasks')}});


/* ===== Voorschotfactuur websiteproject ===== */
function waDefPrice(){var p=(DATA.products||[]).find(function(x){return /website/i.test(x.name||'')});return p?p.price:279}
function mWebAdvance(cid){
  var def=waDefPrice();
  openM('Voorschotfactuur websiteproject',
  '<p style="color:var(--muted);font-size:.9rem;margin-bottom:12px">Maakt een voorschotfactuur met het juiste nummer. De eindfactuur (saldo) maak je later met één klik vanuit deze voorschotfactuur.</p>'+
  '<div class="fgroup"><label>Klant *</label>'+custPicker('wa_cust',cid||'')+'</div>'+
  '<div class="fgroup"><label>Omschrijving</label><input id="wa_desc" value="Website op maat"></div>'+
  '<div class="frow"><div class="fgroup"><label>Totaalprijs project (excl. btw) *</label><input id="wa_tot" type="number" step="0.01" value="'+def+'" oninput="waCalc()"></div>'+
  '<div class="fgroup"><label>Voorschot</label><select id="wa_pct" onchange="waCalc()"><option value="50" selected>50%</option><option value="30">30%</option><option value="40">40%</option><option value="100">100% (volledig vooraf)</option></select></div></div>'+
  '<div class="frow"><div class="fgroup"><label>Factuurdatum</label><input id="wa_date" type="date" value="'+today()+'"></div><div class="fgroup"><label>Vervaldatum</label><input id="wa_due" type="date" value="'+plusDays(today(),14)+'"></div></div>'+
  '<div class="fgroup"><label>Taal van het document</label><select id="wa_lang"><option value="nl">Nederlands</option><option value="fr">Frans</option><option value="en">Engels</option></select></div>'+
  '<div class="totbox" id="wa_sum"></div>',
  '<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn" onclick="saveWebAdvance()">Voorschotfactuur aanmaken</button>',true);
  setTimeout(waCalc,50);
}
function waCalc(){var t=parseFloat((document.getElementById('wa_tot')||{}).value)||0,p=parseFloat((document.getElementById('wa_pct')||{}).value)||50,a=Math.round(t*p)/100,el=document.getElementById('wa_sum');
  if(el)el.innerHTML='<div>Voorschot '+p+'%: <b>'+eur(a)+'</b> excl. btw ('+eur(Math.round(a*121)/100)+' incl. 21% btw)</div><div style="color:var(--muted)">Saldo bij oplevering: '+eur(Math.round((t-a)*100)/100)+' excl. btw</div>'}
function saveWebAdvance(){
  var cid=document.getElementById('wa_cust').value;if(!cid){toast('Kies een klant');return}
  var t=parseFloat(document.getElementById('wa_tot').value)||0;if(t<=0){toast('Vul de totaalprijs in');return}
  var p=parseFloat(document.getElementById('wa_pct').value)||50,a=Math.round(t*p)/100,desc=(document.getElementById('wa_desc').value||'Website op maat').trim();
  var ref=nextRef('factuur');
  var line=p>=100?desc+' — volledige betaling vooraf\nTotaalprijs '+money(t)+' excl. btw.':desc+' — voorschot '+p+'%\nTotaalprijs '+money(t)+' excl. btw; het saldo van '+money(Math.round((t-a)*100)/100)+' excl. btw volgt bij oplevering.';
  var iv={id:nid('inv'),ref:ref,type:p>=100?'factuur':'voorschot',lang:document.getElementById('wa_lang').value,customerId:cid,date:document.getElementById('wa_date').value||today(),due:document.getElementById('wa_due').value||'',status:'openstaand',yourref:'',note:'',created:Date.now(),
    lines:[{d:line,q:1,p:a}],project:{desc:desc,total:t,pct:p}};
  iv.mailPending=true;DATA.invoices.push(iv);logAct('Voorschotfactuur '+ref+' ('+eur(a)+') voor '+custName(cid));saveData();closeM();toast('✅ Voorschotfactuur '+ref+' aangemaakt');
  if(typeof VIEW!=='undefined')go(VIEW);setTimeout(function(){vInvoice(iv.id)},150);
}
function mkFinalFromAdvance(id){
  var v=DATA.invoices.find(function(x){return x.id===id});if(!v)return;
  var pr=v.project||{},adv=invSub(v),tot=pr.total||adv*2,desc=pr.desc||((v.lines[0]||{}).d||'Website').split('\n')[0].replace(/ — voorschot.*$/,'');
  var saldo=Math.round((tot-adv)*100)/100;
  var inp=prompt('Eindfactuur voor '+custName(v.customerId)+'\nTotaalprijs project excl. btw (voorschot '+eur(adv)+' wordt afgetrokken):',String(tot));if(inp===null)return;
  tot=parseFloat(String(inp).replace(',','.'))||tot;saldo=Math.round((tot-adv)*100)/100;if(saldo<=0){toast('Saldo is 0, geen eindfactuur nodig');return}
  var ref=nextRef('factuur');
  var fin={id:nid('inv'),ref:ref,type:'eindfactuur',lang:v.lang||'nl',customerId:v.customerId,date:today(),due:plusDays(today(),14),status:'openstaand',yourref:v.yourref||'',note:'Saldo na voorschotfactuur '+v.ref,created:Date.now(),
    lines:[{d:desc+' — saldo bij oplevering\nTotaalprijs '+money(tot)+' excl. btw, min voorschot '+v.ref+' van '+money(adv)+' excl. btw.',q:1,p:saldo}],advanceId:v.id};
  DATA.invoices.push(fin);v.finalId=fin.id;logAct('Eindfactuur '+ref+' ('+eur(saldo)+') na voorschot '+v.ref);saveData();closeM();toast('✅ Eindfactuur '+ref+' aangemaakt');
  if(typeof VIEW!=='undefined')go(VIEW);setTimeout(function(){vInvoice(fin.id)},150);
}
(function(){var _vi=vInvoice;vInvoice=function(id){_vi(id);var iv=DATA.invoices.find(function(x){return x.id===id});if(!iv)return;var f=document.getElementById('mFoot');if(!f)return;
  if(iv.type==='voorschot'){var fin=iv.finalId&&DATA.invoices.find(function(x){return x.id===iv.finalId})||DATA.invoices.find(function(x){return x.advanceId===iv.id||(x.type==='eindfactuur'&&x.note&&x.note.indexOf(iv.ref)>=0)});
    f.insertAdjacentHTML('afterbegin',fin?'<button class="btn subtle" onclick="closeM();vInvoice(\''+fin.id+'\')">Eindfactuur '+esc(fin.ref)+' bekijken</button>':'<button class="btn" onclick="mkFinalFromAdvance(\''+id+'\')">→ Eindfactuur (saldo) maken</button>')}
}})();
(function(){var _ri=rInvoices;rInvoices=function(){_ri();var bar=document.querySelector('.topbar .btn[onclick="mInvoice()"]');if(bar&&!document.getElementById('waBtn'))bar.insertAdjacentHTML('beforebegin','<button class="btn subtle" id="waBtn" onclick="mWebAdvance()">+ Voorschot website</button>')};
 if(typeof rCustPage==='function'){}
})();
(function(){var _go=go;go=function(v){_go.apply(this,arguments);setTimeout(function(){var b=document.querySelector('.topbar button[onclick^="mInvoiceFor("]');if(b&&!document.getElementById('waCBtn')){var cid=(b.getAttribute('onclick').match(/'([^']+)'/)||[])[1];b.insertAdjacentHTML('beforebegin','<button class="btn subtle" id="waCBtn" onclick="mWebAdvance(\''+cid+'\')">+ Voorschotfactuur</button>')}},0)}})();


/* ===== Korting op facturen/offertes ===== */
function discBase(){return EDITLINES.reduce(function(s,l){return l.disc?s:s+Math.round((l.q||0)*(l.p||0)*100)/100},0)}
function discSync(){var b=discBase();EDITLINES.forEach(function(l){if(l.disc==='pct'){l.q=1;l.p=-Math.round(b*(l.pct||0))/100;l.d='Korting '+String(l.pct).replace('.',',')+'%'+(l.lbl?' – '+l.lbl:'')}})}
function addDiscount(){var t=document.getElementById('dc_t').value,v=parseFloat(String(document.getElementById('dc_v').value).replace(',','.'))||0,lbl=(document.getElementById('dc_l').value||'').trim();
  if(v<=0){toast('Vul een korting in',true);return}
  if(t==='pct'){if(v>100){toast('Maximaal 100%',true);return}EDITLINES.push({disc:'pct',pct:v,lbl:lbl,d:'',q:1,p:0})}
  else EDITLINES.push({disc:'eur',d:'Korting'+(lbl?' – '+lbl:''),q:1,p:-Math.abs(v)});
  document.getElementById('dc_v').value='';document.getElementById('dc_l').value='';renderLines()}
(function(){
 var _rl=renderLines;renderLines=function(){discSync();_rl();
   var w=document.getElementById('lineWrap');if(!w)return;
   [].forEach.call(w.querySelectorAll('.frow3'),function(row,i){var l=EDITLINES[i];if(!l||!l.disc)return;row.classList.add('discrow');
     if(l.disc==='pct'){var ins=row.querySelectorAll('input,textarea');ins.forEach(function(x){x.readOnly=true});var q=row.querySelector('input');if(q)q.style.visibility='hidden'}});
   if(!document.getElementById('dcBox')){var bx=document.createElement('div');bx.id='dcBox';bx.className='dcbox';
     bx.innerHTML='<span class="dcl">Korting</span><select id="dc_t"><option value="pct">%</option><option value="eur">€ (excl. btw)</option></select><input id="dc_v" type="number" step="0.01" min="0" placeholder="bv. 10"><input id="dc_l" placeholder="reden (optioneel), bv. vaste klant"><button class="btn subtle sm" onclick="addDiscount()">+ Korting toevoegen</button>';
     var tot=document.getElementById('i_tot');if(tot)tot.parentNode.insertBefore(bx,tot)}};
 var _ct=calcTot;calcTot=function(){discSync();_ct();
   var el=document.getElementById('i_tot'),d=EDITLINES.reduce(function(s,l){return l.disc?s+Math.round(l.q*l.p*100)/100:s},0);
   if(el&&d){el.insertAdjacentHTML('afterbegin','<div class="totline"><span>Bedrag vóór korting</span><b>'+eur(discBase())+'</b></div><div class="totline" style="color:#16a34a"><span>Korting</span><b>'+eur(d)+'</b></div>')}
   EDITLINES.forEach(function(l,i){if(l.disc==='pct'){var r=document.querySelectorAll('#lineWrap .frow3')[i];if(r){var ins=r.querySelectorAll('input');if(ins[1])ins[1].value=l.p;var ta=r.querySelector('textarea');if(ta)ta.value=l.d}}})};
 var st=document.createElement('style');st.textContent='.dcbox{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:12px 0 4px;padding:10px 12px;border:1px dashed var(--border,#3a3a44);border-radius:10px}.dcbox .dcl{font-weight:700;font-size:.85rem;margin-right:4px}.dcbox select,.dcbox input{width:auto;flex:0 1 auto;min-width:0}.dcbox #dc_v{width:90px}.dcbox #dc_l{flex:1 1 160px}.discrow textarea,.discrow input{color:#16a34a!important;font-weight:700}@media(max-width:640px){.dcbox #dc_l{flex-basis:100%}.dcbox .btn{width:100%}}';document.head.appendChild(st);
})();


/* ===== Eindfactuur-flow + zekere omzet in stats ===== */
var WEB_STD='Website op maat – Ontwerp en bouw, onbeperkte revisies, beveiliging en SSL, SEO-basis, contactformulier en koppeling met je Google-profiel. 100% jouw eigendom, geen abonnement.';
// A project total may cover the entire advance invoice, including one-off
// items. Older documents instead encode only the first line's project.
function advPart(v){
  var l=(v.lines||[])[0],p=v.project||{},first=l?Math.round((l.q||0)*(l.p||0)*100)/100:0;
  if(p.total>0 && p.remaining!=null && p.remaining!=='' && Number.isFinite(+p.remaining) && +p.remaining>=0 && +p.remaining<=+p.total)
    return Math.round((+p.total-p.remaining)*100)/100;
  return first;
}
function advTotal(v){
  if(v.project&&v.project.total)return Number(v.project.total);
  for(var i=0;i<(v.lines||[]).length;i++){var m=String(v.lines[i].d||'').match(/totaal(?:prijs)?\s*(?:€\s*)?(\d[\d.]*(?:,\d{1,2})?)/i);if(m)return parseFloat(m[1].replace(/\./g,'').replace(',','.'))}
  return Math.round(advPart(v)*2*100)/100;
}
function advDesc(v){if(v.project&&v.project.desc)return v.project.desc;return (String(((v.lines||[])[0]||{}).d||'Website op maat').split('\n')[0].split(/ — |, voorschot| \(totaal/)[0]||'Website op maat').trim()}
function advFinal(v){
  var inv=DATA.invoices;
  return (v.finalId&&inv.find(function(x){return x.id===v.finalId}))||inv.find(function(x){return x.type==='eindfactuur'&&x.advanceId===v.id})||
    inv.find(function(x){return x.type==='eindfactuur'&&!x.advanceId&&x.customerId===v.customerId&&(x.date||'')>=(v.date||'')&&(x.note||'').indexOf('voorschot')<0})||
    inv.find(function(x){return x.type==='eindfactuur'&&(x.note||'').indexOf(v.ref)>=0})||null;
}
function openAdvances(cid){return DATA.invoices.filter(function(v){return v.type==='voorschot'&&!v.financePlanDismissed&&!v.financePlanIgnored&&['betaald','vervallen','openstaand'].includes(hqLedger.paymentState(v))&&(!cid||v.customerId===cid)&&!advFinal(v)&&advTotal(v)-advPart(v)>0.009})}
function plannedFinals(){
  var r=openAdvances().map(function(v){return {adv:v,cid:v.customerId,saldo:Math.round((advTotal(v)-advPart(v))*100)/100}});
  DATA.invoices.forEach(function(x){if(x.type==='eindfactuur'&&x.status==='concept')r.push({fin:x,cid:x.customerId,saldo:invSub(x)})});
  return r;
}
function plannedSum(){return plannedFinals().reduce(function(s,p){return s+p.saldo},0)}

/* modal: kies klant -> alles ingevuld */
function mFinal(cid,advId){
  openM('Eindfactuur maken',
  '<p style="color:var(--muted);font-size:.9rem;margin-bottom:12px">Kies de klant. Het voorschot wordt automatisch opgezocht en afgetrokken.</p>'+
  '<div class="fgroup"><label>Klant *</label>'+custPicker('ef_cust',cid||'')+'</div>'+
  '<div id="ef_body"></div>',
  '<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn" id="ef_go" onclick="saveFinal()">Eindfactuur aanmaken</button>',true);
  window.EF_ADV=advId||'';efFill();
}
function efFill(){
  var cid=(document.getElementById('ef_cust')||{}).value,b=document.getElementById('ef_body');if(!b)return;
  if(!cid){b.innerHTML='';return}
  var list=openAdvances(cid);
  var adv=list.find(function(v){return v.id===window.EF_ADV})||list[0];
  if(!adv){window.EF_ADV='';b.innerHTML='<div class="notecard" style="margin-top:6px"><p>Geen open voorschotfactuur gevonden voor deze klant. Vul het totaal in, dan wordt het een gewone eindfactuur zonder aftrek.</p></div>'+efFields(null,0,'Website op maat');efCalc();return}
  window.EF_ADV=adv.id;
  b.innerHTML=(list.length>1?'<div class="fgroup"><label>Voorschot</label><select id="ef_adv" onchange="window.EF_ADV=this.value;efFill()">'+list.map(function(v){return '<option value="'+v.id+'"'+(v.id===adv.id?' selected':'')+'>'+esc(v.ref)+' · '+eur(advPart(v))+' · '+fmtD(v.date)+'</option>'}).join('')+'</select></div>':
    '<div class="hint" style="margin:4px 0 10px">Voorschot <b>'+esc(adv.ref)+'</b> van '+fmtD(adv.date)+': '+eur(advPart(adv))+' excl. btw'+' '+hqLedger.paymentBadge(hqLedger.paymentState(adv))+'</div>')+
    efFields(adv,advTotal(adv),advDesc(adv));
  efCalc();
}
function efFields(adv,tot,desc){
  return '<div class="fgroup"><label>Omschrijving</label><input id="ef_desc" value="'+esc(/^website op maat$/i.test(desc)?WEB_STD:desc)+'"></div>'+
  '<div class="frow"><div class="fgroup"><label>Totaalprijs project (excl. btw)</label><input id="ef_tot" type="number" step="0.01" value="'+tot+'" oninput="efCalc()"></div>'+
  '<div class="fgroup"><label>Al gefactureerd excl. btw</label><input id="ef_adv_amt" type="number" step="0.01" value="'+(adv?advPart(adv):0)+'" oninput="efCalc()"></div></div>'+
  '<div class="frow"><div class="fgroup"><label>Factuurdatum</label><input id="ef_date" type="date" value="'+today()+'"></div><div class="fgroup"><label>Vervaldatum</label><input id="ef_due" type="date" value="'+plusDays(today(),14)+'"></div></div>'+
  '<div class="totbox" id="ef_sum"></div>';
}
function efCalc(){var t=parseFloat((document.getElementById('ef_tot')||{}).value)||0,a=parseFloat((document.getElementById('ef_adv_amt')||{}).value)||0,s=Math.round((t-a)*100)/100,el=document.getElementById('ef_sum');
  if(el)el.innerHTML='<div class="totline"><span>Saldo excl. btw</span><b>'+eur(s)+'</b></div><div class="totline big"><span>Te betalen incl. 21% btw</span><b class="gtext">'+eur(invTot({lines:[{q:1,p:s}]}))+'</b></div>'}
function saveFinal(){
  var cid=(document.getElementById('ef_cust')||{}).value;if(!cid){toast('Kies een klant',true);return}
  var adv=window.EF_ADV&&DATA.invoices.find(function(x){return x.id===window.EF_ADV&&x.customerId===cid});
  if(window.EF_ADV&&(!adv||!openAdvances(cid).includes(adv))){toast('Controleer de facturatieplanning. Dit voorschot is niet meer beschikbaar.',true);return}
  var t=parseFloat(document.getElementById('ef_tot').value)||0,a=parseFloat(document.getElementById('ef_adv_amt').value)||0,s=Math.round((t-a)*100)/100;
  if(a<0||t<=0||!Number.isFinite(s)){toast('Controleer het projectbedrag en het voorschot.',true);return}
  if(s<=0){toast('Saldo is 0, geen eindfactuur nodig',true);return}
  var desc=(document.getElementById('ef_desc').value||'Website op maat').trim();
  var line=adv?desc+'\nSaldo: totaalprijs '+money(t)+' excl. btw, min voorschot '+adv.ref+' ('+money(a)+' excl. btw).':desc;
  var ref=nextRef('factuur');
  var fin={id:nid('inv'),ref:ref,type:'eindfactuur',lang:(adv&&adv.lang)||'nl',customerId:cid,date:document.getElementById('ef_date').value||today(),due:document.getElementById('ef_due').value||'',status:'openstaand',yourref:(adv&&adv.yourref)||'',note:'',created:Date.now(),
    lines:[{d:line,q:1,p:s}],advanceId:adv?adv.id:undefined};
  fin.mailPending=true;DATA.invoices.push(fin);if(adv)adv.finalId=fin.id;
  logAct('Eindfactuur '+ref+' ('+eur(s)+') voor '+custName(cid)+(adv?' na voorschot '+adv.ref:''));saveData();closeM();toast('✅ Eindfactuur '+ref+' aangemaakt');
  if(typeof VIEW!=='undefined')go(VIEW);setTimeout(function(){vInvoice(fin.id)},150);
}
mkFinalFromAdvance=function(id){var v=DATA.invoices.find(function(x){return x.id===id});if(v)mFinal(v.customerId,id)};
(function(){var _p=cpPick;cpPick=function(id,cid){_p(id,cid);if(id==='ef_cust'){window.EF_ADV='';efFill()}}})();

/* knop in voorschot-detail: juiste koppeling */
(function(){var _vi=vInvoice;vInvoice=function(id){_vi(id);var iv=DATA.invoices.find(function(x){return x.id===id});var f=document.getElementById('mFoot');if(!iv||!f||iv.type!=='voorschot')return;
  f.querySelectorAll('button').forEach(function(b){var o=b.getAttribute('onclick')||'';if(o.indexOf('mkFinalFromAdvance')>=0||/Eindfactuur .* bekijken/.test(b.textContent))b.remove()});
  var fin=advFinal(iv);
  if(!fin&&!openAdvances(iv.customerId).includes(iv))return;
  f.insertAdjacentHTML('afterbegin',fin?'<button class="btn subtle" onclick="closeM();vInvoice(\''+fin.id+'\')">Eindfactuur '+esc(fin.ref)+' bekijken</button>':'<button class="btn" onclick="closeM();mFinal(\''+iv.customerId+'\',\''+iv.id+'\')">→ Eindfactuur maken</button>')}})();

/* rij-knop in factuurlijst */
(function(){var _it=invTable;invTable=function(list){var h=_it(list);
  openAdvances().forEach(function(v){var k='<button class="iconbtn" onclick="event.stopPropagation();invPdf(\''+v.id+'\')"';
    h=h.replace(k,'<button class="iconbtn ok" style="width:auto;padding:0 8px;font-size:.72rem" onclick="event.stopPropagation();mFinal(\''+v.customerId+'\',\''+v.id+'\')" title="Eindfactuur maken">→ Eind</button>'+k)});
  return h}})();

/* nieuwe factuur: type kiezen = juiste flow */
(function(){var _mi=mInvoice;mInvoice=function(id){_mi(id);if(id)return;var s=document.getElementById('i_type');if(!s)return;var old=s.onchange;
  s.onchange=function(){var v=s.value,cid=(document.getElementById('i_cust')||{}).value||'';
    if(v==='voorschot'&&!window.WA_FREE){closeM();setTimeout(function(){mWebAdvance(cid)},60);return}
    if(v==='eindfactuur'){closeM();setTimeout(function(){mFinal(cid)},60);return}
    if(old)old.call(s)}}})();

/* Facturen-pagina: knop + blok met eindfacturen die nog moeten komen */
function plannedPanel(){
  var p=plannedFinals();if(!p.length)return '';
  return '<div class="panelbox" id="plannedBox" style="border-color:rgba(74,222,128,.35)"><h3>📌 Eindfacturen nog te maken <span class="pill betaald">'+eur(plannedSum())+' zeker</span></h3>'+
  '<div style="overflow-x:auto"><table><tbody>'+p.map(function(x){
    return '<tr style="cursor:default"><td><b>'+esc(custName(x.cid))+'</b></td><td style="color:var(--muted);font-size:.85rem">'+(x.adv?'voorschot '+esc(x.adv.ref)+' ('+eur(advPart(x.adv))+(invStatus(x.adv)==='betaald'?', betaald':'')+')':'concept '+esc(x.fin.ref))+'</td><td class="num"><b>'+eur(x.saldo)+'</b></td>'+
    '<td style="text-align:right">'+(x.adv?'<button class="btn sm" onclick="mFinal(\''+x.cid+'\',\''+x.adv.id+'\')">→ Eindfactuur</button>':'<button class="btn sm subtle" onclick="vInvoice(\''+x.fin.id+'\')">Openen</button>')+'</td></tr>'}).join('')+
  '</tbody></table></div><div class="hint" style="margin-top:8px">Saldo excl. btw. Telt mee als zekere omzet in Statistieken.</div></div>';
}
(function(){var _ri=rInvoices;rInvoices=function(){_ri();
  var bar=document.getElementById('waBtn');if(bar&&!document.getElementById('efBtn'))bar.insertAdjacentHTML('afterend','<button class="btn subtle" id="efBtn" onclick="mFinal()">+ Eindfactuur</button>');
  if(document.getElementById('pp-book'))return;
  var tabs=document.querySelector('#mainArea .tabs')||document.querySelector('.tabs');if(tabs&&!document.getElementById('plannedBox'))tabs.insertAdjacentHTML('beforebegin',plannedPanel())}})();

/* Statistieken + dashboard: zekere omzet */
(function(){var _rs=rStats;rStats=function(){_rs.apply(this,arguments);
  var yr=new Date().getFullYear(),om=0;DATA.invoices.forEach(function(i){if(i.type!=='offerte'&&i.status!=='concept'&&i.date&&new Date(i.date).getFullYear()===yr)om+=invSub(i)});
  var ps=plannedSum(),n=plannedFinals().length;
  var g=main().querySelector('.topbar')&&main().querySelector('.topbar').nextElementSibling;if(!g||document.getElementById('zekerRow'))return;
  g.insertAdjacentHTML('afterend','<div id="zekerRow" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:8px">'+
    statCard('Zeker nog te factureren',eur(ps),n+' eindfactu'+(n===1?'ur':'ren')+' na voorschot','#38BDF8')+
    statCard('Omzet dit jaar + zeker',eur(om+ps),'gefactureerd '+eur(om)+' + eindfacturen','#4ADE80')+'</div>')}})();
(function(){var _rd=rDash;rDash=function(){_rd.apply(this,arguments);var s=document.querySelector('#mainArea .stats')||document.querySelector('.stats');
  if(s&&!document.getElementById('dashZeker'))s.insertAdjacentHTML('afterend','<div id="dashZeker">'+plannedPanel().replace('id="plannedBox"','')+'</div>')}})();
(function(){var _wa=mWebAdvance;mWebAdvance=function(cid){_wa(cid);var b=document.getElementById('mBody')||document.querySelector('.modal .modal-body');var f=document.getElementById('mFoot');
  if(f)f.insertAdjacentHTML('afterbegin','<button class="btn subtle" style="margin-right:auto" onclick="window.WA_FREE=1;closeM();setTimeout(function(){mInvoice();var t=document.getElementById(\'i_type\');t.value=\'voorschot\';document.getElementById(\'i_ref\').value=nextRef(\'voorschot\');window.WA_FREE=0},60)">Vrije voorschotfactuur</button>')}})();


/* ===== Intakeformulier (marleo.tech/intake) ===== */
var INTAKES={};// token -> row (cache)
function intakeUrl(tok){return 'https://marleo.tech/intake/?t='+tok}
function intakeSnap(c){return {name:c.name||'',contact:c.contact||'',email:c.email||'',phone:c.phone||'',address:c.address||'',vat:c.vat||''}}
async function intakeFetch(cid){if(!sb||!CLOUD.uid)return [];var q=sb.from('intake_links').select('*').eq('user_id',CLOUD.uid).order('created_at',{ascending:false});if(cid)q=q.eq('customer_id',cid);var r=await q;(r.data||[]).forEach(function(x){INTAKES[x.token]=x});return r.data||[]}
async function intakeLink(cid){var c=customer(cid);if(!c)return;
  if(!sb||!CLOUD.uid){toast('Niet ingelogd in de cloud',true);return}
  var rows=await intakeFetch(cid);var row=rows[0];
  if(!row){var tok=offToken()+offToken().slice(0,6);var ins=await sb.from('intake_links').insert({token:tok,user_id:CLOUD.uid,customer_id:cid,data:intakeSnap(c)});if(ins.error){toast(ins.error.message,true);return}row={token:tok,status:'open'};logAct('Intake-link gemaakt voor '+c.name)}
  else await sb.from('intake_links').update({data:intakeSnap(c)}).eq('token',row.token);
  var url=intakeUrl(row.token),vn=c.contact?String(c.contact).replace(/^.*,\s*/,'').split(' ')[0]:'';
  var txt='Dag'+(vn?' '+vn:'')+',\n\nNog eens bedankt voor het vertrouwen! Om je website te bouwen heb ik wat info en foto\'s nodig. Via deze link vul je alles op je eigen tempo in, ook vanop je gsm:\n'+url+'\n\nAlles wordt automatisch bewaard, dus je kan later verdergaan. Lukt iets niet, bel of app me gerust.\n\nGroeten,\nGiannis – Marleo\n0456 92 00 25';
  var st=row.status==='ingediend'?'<div class="notecard" style="border-color:rgba(34,197,94,.5)"><b>✅ Ingevuld</b> op '+new Date(row.submitted_at).toLocaleString('nl-BE')+' <button class="btn sm" style="margin-left:8px" onclick="closeM();intakeView(\''+row.token+'\')">Bekijken</button></div>':(row.viewed_at?'<div class="hint">👀 Geopend op '+new Date(row.viewed_at).toLocaleString('nl-BE')+', nog niet verstuurd.</div>':'<div class="hint">Nog niet geopend door de klant.</div>');
  openM('📋 Intake voor '+esc(c.name),
    st+'<div class="fgroup" style="margin-top:10px"><label>Link voor de klant</label><input readonly value="'+esc(url)+'" onclick="this.select()"></div>'+
    '<div class="fgroup"><label>Bericht</label><textarea id="ik_txt" style="min-height:170px">'+esc(txt)+'</textarea></div>'+
    '<div class="hint">De klant vult in: gegevens, diensten, logo, kleuren, foto\'s, openingsuren, socials, domein en wensen. Je krijgt een melding zodra het binnen is, en er komt automatisch een taak "website bouwen".</div>',
    '<button class="btn subtle" onclick="navigator.clipboard.writeText(\''+url+'\');toast(\'Link gekopieerd\')">📋 Kopieer</button>'+
    (isMobile(c.phone)?'<a class="btn subtle" href="https://wa.me/'+telDigits(c.phone)+'?text='+encodeURIComponent(txt)+'" target="_blank" rel="noopener">💬 WhatsApp</a>':'')+
    '<button class="btn subtle" onclick="window.open(\''+url+'\',\'_blank\')">👁 Bekijk</button>'+
    '<button class="btn" onclick="intakeMail(\''+cid+'\')">✉️ Mail link</button>',true);
}
function intakeMail(cid){var c=customer(cid)||{};var txt=(document.getElementById('ik_txt')||{}).value||'';closeM();setTimeout(function(){mMail({to:c.email||'',subject:'Je nieuwe website – even alles invullen',text:txt,custId:cid})},60)}

var IK_LABELS=[['bedrijf','Zaak'],['contact','Contact'],['telefoon','Telefoon'],['email','E-mail'],['btw','Btw'],['adres','Adres'],['regio','Regio'],['sector','Sector'],['sinds','Sinds'],['beschrijving','Wat ze doen'],['diensten','Diensten'],['usp','Waarom kiezen voor hen'],['doelgroep','Doelgroep'],['stijl','Stijl'],['voorbeelden','Voorbeeldsites'],['opafspraak','Enkel op afspraak'],['urenextra','Uitzonderingen uren'],['facebook','Facebook'],['instagram','Instagram'],['tiktok','TikTok/andere'],['google','Google-profiel'],['googlelink','Google-link'],['paginas','Onderdelen'],['talen','Talen'],['huidigesite','Huidige site'],['domein','Domein'],['domeinnaam','Domeinnaam'],['registrar','Registrar'],['mailadressen','Mailadressen'],['wensen','Wensen'],['deadline','Deadline'],['geenlogo','Heeft geen logo'],['stockok','Sfeerbeelden ok']];
var IK_DAYS=['Ma','Di','Wo','Do','Vr','Za','Zo'];
function ikVal(v){if(v===true)return 'ja';if(Array.isArray(v))return v.join(', ');return String(v==null?'':v)}
function ikHours(a){var H=a.uren||{};var s=IK_DAYS.map(function(d,i){var h=H[i];return d+' '+(h&&h.open?h.van+'–'+h.tot:'gesloten')});return Object.keys(H).length?s.join(' · '):''}
async function intakeView(tok){
  var row=INTAKES[tok];if(!row){var r=await sb.from('intake_links').select('*').eq('token',tok).maybeSingle();row=r.data;if(row)INTAKES[tok]=row}
  if(!row){toast('Intake niet gevonden',true);return}
  var a=row.answers||{},files=row.files||[],c=customer(row.customer_id)||{};
  var paths=files.map(function(f){return f.path});var urls={};
  if(paths.length){var s=await sb.storage.from('intake').createSignedUrls(paths,3600);(s.data||[]).forEach(function(x){urls[x.path]=x.signedUrl})}
  var rows=IK_LABELS.filter(function(l){var v=a[l[0]];return v!==undefined&&v!==''&&v!==false&&!(Array.isArray(v)&&!v.length)}).map(function(l){return '<tr style="cursor:default"><td style="color:var(--muted);white-space:nowrap;vertical-align:top">'+l[1]+'</td><td style="white-space:pre-line">'+esc(ikVal(a[l[0]]))+'</td></tr>'});
  var hrs=ikHours(a);if(hrs)rows.splice(15,0,'<tr style="cursor:default"><td style="color:var(--muted)">Openingsuren</td><td>'+esc(hrs)+'</td></tr>');
  if(!a.kleurkies&&(a.kleur1||a.kleur2))rows.push('<tr style="cursor:default"><td style="color:var(--muted)">Kleuren</td><td>'+[a.kleur1,a.kleur2].filter(Boolean).map(function(k){return '<span style="display:inline-flex;align-items:center;gap:6px;margin-right:12px"><i style="width:18px;height:18px;border-radius:5px;background:'+esc(k)+';display:inline-block;border:1px solid var(--line)"></i>'+esc(k)+'</span>'}).join('')+'</td></tr>');
  else if(a.kleurkies)rows.push('<tr style="cursor:default"><td style="color:var(--muted)">Kleuren</td><td>Marleo mag kiezen (op basis van logo)</td></tr>');
  var grp={logo:'Logo',foto:'Foto\'s',doc:'Documenten'};
  var fh=Object.keys(grp).map(function(k){var fs=files.filter(function(f){return f.kind===k});if(!fs.length)return '';return '<h4 style="margin:14px 0 8px">'+grp[k]+' ('+fs.length+')</h4><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px">'+fs.map(function(f){var u=urls[f.path]||'';var img=/^image\/(jpeg|png|webp|gif|svg)/.test(f.type);return '<a href="'+esc(u)+'" target="_blank" rel="noopener" download="'+esc(f.name)+'" style="display:block;aspect-ratio:1;border-radius:10px;overflow:hidden;background:var(--panel2,#222);border:1px solid var(--line);position:relative;font-size:.72rem;color:var(--muted);text-decoration:none">'+(img&&u?'<img src="'+esc(u)+'" style="width:100%;height:100%;object-fit:cover">':'<span style="position:absolute;inset:8px;display:flex;align-items:center;justify-content:center;text-align:center">📄 '+esc(f.name)+'</span>')+'</a>'}).join('')+'</div>'}).join('');
  openM('📋 Intake – '+esc(a.bedrijf||c.name||''),
    '<div class="hint" style="margin-bottom:10px">'+(row.status==='ingediend'?'✅ Ingestuurd op '+new Date(row.submitted_at).toLocaleString('nl-BE'):'⏳ Nog niet ingestuurd (tussentijds bewaard)')+(row.imported_at?' · overgenomen in klantfiche':'')+'</div>'+
    (rows.length?'<div style="overflow-x:auto"><table><tbody>'+rows.join('')+'</tbody></table></div>':'<div class="empty">Nog niets ingevuld</div>')+fh,
    (row.customer_id?'<button class="btn subtle" onclick="intakeImport(\''+tok+'\')">⤵ Overnemen in klantfiche</button>':'')+
    '<button class="btn subtle" onclick="intakeBrief(\''+tok+'\')">⬇ Bouwbrief (.json)</button>'+
    '<button class="btn subtle" onclick="intakeZipLinks(\''+tok+'\')">⬇ Alle bestanden</button>'+
    (row.customer_id?'<button class="btn" onclick="closeM();vCustomer(\''+row.customer_id+'\')">Naar klant</button>':''),true);
}
async function intakeImport(tok){var row=INTAKES[tok];if(!row)return;var a=row.answers||{},c=customer(row.customer_id);if(!c){toast('Klant niet gevonden',true);return}
  var map={phone:'telefoon',email:'email',address:'adres',vat:'btw',contact:'contact'},n=0;
  Object.keys(map).forEach(function(k){var v=(a[map[k]]||'').trim();if(v&&(!c[k]||/geen gegevens/i.test(c[k]))){c[k]=v;n++}});
  c.dossier=c.dossier||{};c.dossier.intake={token:tok,socials:{facebook:a.facebook||'',instagram:a.instagram||'',tiktok:a.tiktok||''},google:a.googlelink||'',domein:a.domeinnaam||'',registrar:a.registrar||'',mail:a.mailadressen||''};
  if(a.domeinnaam){c.info=c.info||{};if(!c.info.domein)c.info.domein=a.domeinnaam;if(!c.info.registrar&&a.registrar)c.info.registrar=a.registrar}
  await sb.from('intake_links').update({imported_at:new Date().toISOString()}).eq('token',tok);row.imported_at=new Date().toISOString();
  logAct('Intake overgenomen in klantfiche '+c.name);saveData();toast('✅ '+n+' gegevens ingevuld, socials en domein bewaard');closeM();vCustomer(c.id)}
function intakeBrief(tok){var row=INTAKES[tok];if(!row)return;var a=row.answers||{};
  var brief={klant:a.bedrijf||'',sector:a.sector||'',contact:{naam:a.contact,telefoon:a.telefoon,email:a.email,adres:a.adres,btw:a.btw,regio:a.regio},
    inhoud:{beschrijving:a.beschrijving,diensten:String(a.diensten||'').split('\n').map(function(s){return s.trim()}).filter(Boolean),usp:a.usp,doelgroep:a.doelgroep,sinds:a.sinds,wensen:a.wensen},
    stijl:{kleuren:a.kleurkies?null:[a.kleur1,a.kleur2],stijl:a.stijl||[],voorbeelden:a.voorbeelden||''},
    uren:{dagen:a.uren||{},opAfspraak:!!a.opafspraak,extra:a.urenextra||''},
    socials:{facebook:a.facebook,instagram:a.instagram,tiktok:a.tiktok,google:a.googlelink},
    site:{paginas:a.paginas||[],talen:a.talen||['Nederlands'],huidig:a.huidigesite,domein:a.domeinnaam,registrar:a.registrar,mail:a.mailadressen,deadline:a.deadline},
    bestanden:(row.files||[]).map(function(f){return {soort:f.kind,naam:f.name,pad:f.path}})};
  var b=new Blob([JSON.stringify(brief,null,2)],{type:'application/json'});var l=document.createElement('a');l.href=URL.createObjectURL(b);l.download='bouwbrief-'+String(a.bedrijf||'klant').replace(/[^a-z0-9]+/gi,'-').toLowerCase()+'.json';l.click()}
async function intakeZipLinks(tok){var row=INTAKES[tok];if(!row||!(row.files||[]).length){toast('Geen bestanden');return}
  var s=await sb.storage.from('intake').createSignedUrls(row.files.map(function(f){return f.path}),3600);var list=s.data||[];toast('⬇ '+list.length+' bestanden worden gedownload…');
  for(var i=0;i<list.length;i++){try{var r=await fetch(list[i].signedUrl);var bl=await r.blob();var l=document.createElement('a');l.href=URL.createObjectURL(bl);l.download=(row.files[i].kind+'-'+(i+1)+'-'+row.files[i].name).replace(/[^\w.\-]+/g,'_');l.click();await new Promise(function(r){setTimeout(r,350)})}catch(e){}}}

/* nieuwe inzendingen -> taak + melding */
async function intakeSync(){if(!sb||!CLOUD.uid)return;var rows=await intakeFetch();var made=0;
  rows.forEach(function(r){if(r.status!=='ingediend'||!r.customer_id)return;var c=customer(r.customer_id);var nm=c?c.name:((r.answers||{}).bedrijf||'klant');
    if(autoTask('intake-'+r.token,'Website bouwen: intake van '+nm+' is binnen',today(),'hoog',r.customer_id,'Open de klant → Intake bekijken. Bouwbrief en foto\'s staan klaar.'))made++});
  if(made){saveData();toast('📋 '+made+' nieuwe intake'+(made>1?'s':'')+' binnen');if(typeof VIEW!=='undefined'&&VIEW==='dashboard')rDash()}}
setTimeout(intakeSync,6000);setInterval(intakeSync,5*60*1000);

/* klantpagina: knop + status */
(function(){var _go=go;go=function(v){_go.apply(this,arguments);if(v!=='custpage')return;setTimeout(async function(){var cid=CUSTVIEW;var b=document.querySelector('.topbar button[onclick^="mInvoiceFor("]');
  if(b&&!document.getElementById('ikBtn'))b.insertAdjacentHTML('beforebegin','<button class="btn subtle" id="ikBtn" onclick="intakeLink(\''+cid+'\')">📋 Intake</button>');
  var rows=await intakeFetch(cid);var r=rows[0];if(!r||CUSTVIEW!==cid)return;var hero=document.querySelector('.custhero');if(!hero||document.getElementById('ikBox'))return;
  var n=(r.files||[]).length,st=r.status==='ingediend'?'✅ Intake ingevuld op '+new Date(r.submitted_at).toLocaleDateString('nl-BE')+' · '+n+' bestanden':(r.viewed_at?'👀 Intake geopend, nog niet verstuurd'+(n?' · '+n+' bestanden al geüpload':''):'⏳ Intake verstuurd, nog niet geopend');
  hero.insertAdjacentHTML('afterend','<div class="panelbox" id="ikBox" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;'+(r.status==='ingediend'?'border-color:rgba(34,197,94,.45)':'')+'"><div><b>📋 Intake</b><div class="hint" style="margin:2px 0 0">'+st+'</div></div><div style="display:flex;gap:8px"><button class="btn sm subtle" onclick="intakeLink(\''+cid+'\')">Link</button><button class="btn sm" onclick="intakeView(\''+r.token+'\')">Bekijken</button></div></div>')},50)}})();

/* dashboard: binnengekomen intakes die nog niet overgenomen zijn */
(function(){var _rd=rDash;rDash=function(){_rd.apply(this,arguments);var list=Object.keys(INTAKES).map(function(k){return INTAKES[k]}).filter(function(r){return r.status==='ingediend'&&!r.imported_at});
  var s=main().querySelector('.stats');if(!list.length||!s||document.getElementById('ikDash'))return;
  s.insertAdjacentHTML('afterend','<div class="panelbox" id="ikDash" style="border-color:rgba(34,197,94,.45)"><h3>📋 Nieuwe intakes</h3>'+list.map(function(r){var c=customer(r.customer_id)||{};return '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--line)"><div><b>'+esc(c.name||(r.answers||{}).bedrijf||'Klant')+'</b><div class="hint" style="margin:0">'+new Date(r.submitted_at).toLocaleString('nl-BE')+' · '+(r.files||[]).length+' bestanden</div></div><button class="btn sm" onclick="intakeView(\''+r.token+'\')">Bekijken</button></div>'}).join('')+'</div>')}})();


/* ===== WhatsApp-ronde: persoonlijke berichten, jij drukt op verzenden ===== */
var WR={list:[],i:0,mode:'nieuw',seg:'alle',sent:0,max:20};
function wrFollowMsg(d){var vn=leadFirstName(d);var naam=d.naam||'jullie zaak';var n=(d.contacten||[]).length;
  if(n>=2)return (vn?'Dag '+vn+'! ':'Dag! ')+'Laatste berichtje van mij, beloofd 🙂 Als een nieuwe website voor '+naam+' later nog interessant wordt, mag je me altijd sturen. Succes ermee!\n\nGiannis · Marleo';
  return (vn?'Dag '+vn+', ':'Dag, ')+'Giannis van Marleo hier. Ik stuurde je een paar dagen geleden een berichtje over een website voor '+naam+'. Zal ik gratis een voorbeeld maken, zodat je ziet hoe het eruit kan zien? Zonder verplichting.\n\nGroeten,\nGiannis';}
function wrQueue(){var t=today();
  var ok=function(d){if(!d.tel||!isMobile(d.tel))return false;if(d.stage==='gewonnen'||d.stage==='verloren'||d.waOptOut)return false;if(WR.seg!=='alle'&&(typeof dealSeg==='function'?dealSeg(d):'web')!==WR.seg)return false;return true};
  var l=DATA.deals.filter(function(d){if(!ok(d))return false;
    var waN=(d.contacten||[]).filter(function(c){return c.kanaal==='WhatsApp'}).length,viaWa=waN>0||d.kanaal==='WhatsApp';
    if(WR.mode==='nieuw')return !viaWa&&['nieuw','gecontacteerd'].indexOf(d.stage)>=0;
    var due=d.follow?d.follow<=t:(d.laatstContact&&d.laatstContact<=plusDays(t,-4));
    return viaWa&&['nieuw','gecontacteerd','demo','gesprek'].indexOf(d.stage)>=0&&due&&waN<3});
  l.sort(function(a,b){var pa=(a.prio==='hoog'?0:1),pb=(b.prio==='hoog'?0:1);if(pa!==pb)return pa-pb;return (Number(b.reviews||0))-(Number(a.reviews||0))});
  return l}
function wrCounts(){var m=WR.mode;WR.mode='nieuw';var a=wrQueue().length;WR.mode='opvolgen';var b=wrQueue().length;WR.mode=m;return {nieuw:a,opvolgen:b}}
function mWaRonde(){var c=wrCounts();
  openM('💬 WhatsApp-ronde',
  '<p class="hint" style="margin-bottom:12px">Per lead staat een persoonlijk bericht klaar. Jij tikt op <b>WhatsApp</b>, kijkt het na en drukt op verzenden. HQ noteert het contact en zet een opvolging over 4 dagen.</p>'+
  '<div class="fgroup"><label>Wat</label><select id="wr_mode"><option value="nieuw">Nieuwe leads, eerste bericht ('+c.nieuw+')</option><option value="opvolgen">Opvolgen, geen antwoord gekregen ('+c.opvolgen+')</option></select></div>'+
  '<div class="frow"><div class="fgroup"><label>Soort</label><select id="wr_seg"><option value="alle">Alle</option><option value="web">Websites</option><option value="it">IT &amp; security</option></select></div>'+
  '<div class="fgroup"><label>Aantal deze ronde</label><select id="wr_max"><option>10</option><option selected>20</option><option>30</option></select></div></div>'+
  '<div class="notecard" style="margin-top:6px"><p style="margin:0">Tip: max. 20 à 30 nieuwe per dag. Stuur je er veel meer en markeren mensen ze als spam, dan kan WhatsApp je nummer blokkeren.</p></div>',
  '<button class="btn subtle" onclick="closeM()">Annuleren</button><button class="btn" onclick="wrStart()">Start ronde</button>',true)}
function wrStart(){WR.mode=document.getElementById('wr_mode').value;WR.seg=document.getElementById('wr_seg').value;WR.max=+document.getElementById('wr_max').value||20;
  WR.list=wrQueue().slice(0,WR.max);WR.i=0;WR.sent=0;if(!WR.list.length){toast('Geen leads met gsm-nummer in deze selectie');return}closeM();setTimeout(wrShow,60)}
function wrShow(){var d=WR.list[WR.i];if(!d){wrDone();return}
  var msg=WR.mode==='opvolgen'?wrFollowMsg(d):waMsg(d);
  var info=[d.cat,d.plaats||leadCity(d),d.rating?('★ '+d.rating+(d.reviews?' ('+d.reviews+')':'')):'',pipelineWebsiteLabel(d)].filter(Boolean).join(' · ');
  var last=(d.contacten||[]).slice(-1)[0];
  openM('💬 '+(WR.i+1)+' / '+WR.list.length+' · '+esc(d.naam),
  '<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px"><div class="hint" style="margin:0">'+esc(info)+'</div><div class="hint" style="margin:0">📱 '+esc(d.tel)+'</div></div>'+
  (last?'<div class="hint" style="margin:0 0 8px">Vorig contact: '+new Date(last.t).toLocaleDateString('nl-BE')+' via '+esc(last.kanaal)+'</div>':'')+
  '<div class="bar" style="height:5px;margin-bottom:12px"><i style="width:'+Math.round(WR.i/WR.list.length*100)+'%"></i></div>'+
  '<div class="fgroup"><label>Bericht (pas gerust aan)</label><textarea id="wr_txt" style="min-height:260px;font-size:.95rem">'+esc(msg)+'</textarea></div>'+
  '<div class="hint">'+WR.sent+' verstuurd deze ronde</div>',
  '<button class="btn subtle" onclick="wrSkip(\'verloren\')" title="Verkeerd nummer of geen interesse">✕ Geen interesse</button>'+
  '<button class="btn subtle" onclick="wrSkip()">Overslaan</button>'+
  '<button class="btn" style="background:#25D366;box-shadow:none" onclick="wrSend()">💬 WhatsApp →</button>',true)}
function wrSend(){var d=WR.list[WR.i];var txt=(document.getElementById('wr_txt')||{}).value||'';if(!d)return;
  window.open('https://wa.me/'+telDigits(d.tel)+'?text='+encodeURIComponent(txt),'_blank');
  var t=Date.now();d.kanaal='WhatsApp';d.laatstContact=today();if(d.stage==='nieuw')d.stage='gecontacteerd';
  (d.contacten=d.contacten||[]).push({t:t,kanaal:'WhatsApp'});(d.log=d.log||[]).push({t:t,txt:'💬 WhatsApp-ronde: '+(WR.mode==='opvolgen'?'opvolgbericht':'eerste bericht')+' verstuurd'});
  d.follow=plusDays(today(),(d.contacten.length>=3)?30:4);
  if(typeof commLog==='function')try{commLog({dealId:d.id,type:'wa',dir:'out',to:d.tel,text:txt,via:'wa.me'})}catch(e){}
  if(typeof atPushOne==='function')try{atPushOne(d)}catch(e){}
  WR.sent++;WR.i++;saveData();setTimeout(wrShow,400)}
function wrSkip(st){var d=WR.list[WR.i];if(d&&st==='verloren'){d.stage='verloren';d.waOptOut=true;(d.log=d.log||[]).push({t:Date.now(),txt:'WhatsApp-ronde: geen interesse / verkeerd nummer'});saveData()}WR.i++;wrShow()}
function wrDone(){logAct('WhatsApp-ronde: '+WR.sent+' berichten verstuurd');saveData();
  openM('✅ Ronde klaar','<p>'+WR.sent+' berichten verstuurd. Wie niet antwoordt, verschijnt over 4 dagen bij <b>Opvolgen</b> in een nieuwe ronde.</p>','<button class="btn" onclick="closeM();go(VIEW)">Sluiten</button>')}

/* knop in pipeline + dashboard */
(function(){var _r=rPipeline;rPipeline=function(){_r.apply(this,arguments);var bar=main().querySelector('.topbar');if(!bar||document.getElementById('wrBtn'))return;var c=wrCounts(),n=c.nieuw+c.opvolgen;var tgt=bar.lastElementChild||bar;
  tgt.insertAdjacentHTML('afterbegin','<button class="btn subtle" id="wrBtn" onclick="mWaRonde()">💬 WhatsApp-ronde'+(n?' ('+n+')':'')+'</button>')}})();
(function(){var _rd=rDash;rDash=function(){_rd.apply(this,arguments);var c=wrCounts();if(!c.nieuw&&!c.opvolgen)return;var s=main().querySelector('.stats');if(!s||document.getElementById('wrDash'))return;
  s.insertAdjacentHTML('afterend','<div class="panelbox" id="wrDash" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><div><b>💬 WhatsApp-ronde</b><div class="hint" style="margin:2px 0 0">'+c.nieuw+' nieuwe leads klaar · '+c.opvolgen+' om op te volgen</div></div><button class="btn sm" onclick="mWaRonde()">Start</button></div>')}})();


/* ===== Automatische WhatsApp voor warme leads (instellingen) ===== */
var WA_TPL_LEAD='Dag {{1}}, bedankt voor je aanvraag bij Marleo! Ik heb ze goed ontvangen en neem vandaag nog contact met je op. Liever meteen iets vragen? Antwoord gewoon op dit bericht. Groeten, Giannis';
var WA_TPL_BOEK='Dag {{1}}, je afspraak met Marleo op {{2}} om {{3}} is goed ontvangen. De bevestiging krijg je ook per mail. Moet je verzetten? Antwoord gewoon op dit bericht. Tot dan! Giannis';
var WA_WELCOME='Dag {naam}, bedankt voor je bericht! 👋 Ik ben Giannis van Marleo. Ik antwoord zo snel mogelijk, meestal binnen het uur tijdens de werkdag. Wil je meteen een afspraak? marleo.tech/afspraak';
function waAutoCfg(){var a=(INT.row&&INT.row.wa_auto)||{};return {lead:a.lead||{},boek:a.boek||{},welcome:a.welcome||{}}}
function waAutoPanel(){var a=waAutoCfg();
  function row(k,lbl,tpl,vars){var c=a[k];return '<div class="notecard" style="margin:10px 0"><label style="display:flex;gap:10px;align-items:center;font-weight:600;cursor:pointer"><input type="checkbox" id="waa_'+k+'_on"'+(c.on?' checked':'')+' style="width:18px;height:18px">'+lbl+'</label>'+
    '<div class="frow" style="margin-top:8px"><div class="fgroup"><label>Sjabloonnaam (zoals goedgekeurd in Meta)</label><input id="waa_'+k+'_tpl" list="waa_tpls" value="'+esc(c.tpl||'')+'" placeholder="'+(k==='lead'?'marleo_aanvraag':'marleo_afspraak')+'"></div><div class="fgroup"><label>Taal</label><select id="waa_'+k+'_lang">'+['nl','nl_BE','en','fr'].map(function(l){return '<option'+((c.lang||'nl')===l?' selected':'')+'>'+l+'</option>'}).join('')+'</select></div></div>'+
    '<div class="hint" style="margin:0">Maak in Meta een sjabloon (categorie <b>Utility</b>) met precies deze variabelen: '+vars+'. Voorbeeldtekst:</div><textarea readonly style="min-height:64px;margin-top:6px;font-size:.85rem" onclick="this.select()">'+esc(tpl)+'</textarea></div>'}
  return '<details style="margin-top:14px" id="waAutoBox"><summary style="cursor:pointer;font-weight:600">🤖 Automatische WhatsApp voor warme leads</summary>'+
  '<div class="hint" style="margin:8px 0">Alleen naar mensen die zelf contact opnemen en op je site <b>"Stuur me ook een bevestiging via WhatsApp"</b> aanvinken, of die jou eerst een WhatsApp sturen. Zo blijf je binnen de regels van WhatsApp en de GDPR. Werkt pas nadat de WhatsApp Cloud API hierboven ingesteld is.</div>'+
  row('lead','Aanvraag via contactformulier → bevestiging',WA_TPL_LEAD,'{{1}} = voornaam')+
  row('boek','Afspraak geboekt → bevestiging',WA_TPL_BOEK,'{{1}} = voornaam, {{2}} = datum (bv. "dinsdag 14 oktober"), {{3}} = uur')+
  '<div class="notecard" style="margin:10px 0"><label style="display:flex;gap:10px;align-items:center;font-weight:600;cursor:pointer"><input type="checkbox" id="waa_w_on"'+(a.welcome.on?' checked':'')+' style="width:18px;height:18px">Iemand stuurt jou voor het eerst een WhatsApp → welkomstbericht</label>'+
  '<div class="fgroup" style="margin-top:8px"><label>Tekst ({naam} = voornaam)</label><textarea id="waa_w_txt" style="min-height:80px">'+esc(a.welcome.text||WA_WELCOME)+'</textarea></div><div class="hint" style="margin:0">Geen sjabloon nodig: de klant stuurde zelf eerst.</div></div>'+
  '<datalist id="waa_tpls"></datalist><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="btn sm" onclick="waAutoSave()">Opslaan</button><span class="hint" id="waa_st" style="margin:0"></span></div></details>'}
async function waAutoSave(){var g=function(id){return document.getElementById(id)};
  var wa={lead:{on:g('waa_lead_on').checked,tpl:g('waa_lead_tpl').value.trim(),lang:g('waa_lead_lang').value},boek:{on:g('waa_boek_on').checked,tpl:g('waa_boek_tpl').value.trim(),lang:g('waa_boek_lang').value},welcome:{on:g('waa_w_on').checked,text:g('waa_w_txt').value.trim()}};
  if((wa.lead.on&&!wa.lead.tpl)||(wa.boek.on&&!wa.boek.tpl)){toast('Vul de sjabloonnaam in',true);return}
  if(await intSave({wa_auto:wa})){INT.row=INT.row||{};INT.row.wa_auto=wa;toast('✅ Automatische WhatsApp opgeslagen');var s=g('waa_st');if(s)s.textContent=waCfgd()?'actief':'opgeslagen, wacht op WhatsApp Cloud API'}}
(function(){var _rs=rSettings;rSettings=function(){_rs.apply(this,arguments);
  function put(){var old=document.getElementById('waAutoBox');if(old)old.remove();var anchor=[].slice.call(main().querySelectorAll('details')).find(function(d){return /WhatsApp Cloud API/.test(d.textContent)});if(!anchor)return;anchor.insertAdjacentHTML('afterend',waAutoPanel());
    if(waCfgd()&&typeof waTemplates==='function')waTemplates().then(function(ts){var dl=document.getElementById('waa_tpls');if(dl)dl.innerHTML=(ts||[]).map(function(t){return '<option value="'+esc(t.name)+'">'+esc(t.language+' · '+t.category)+'</option>'}).join('')}).catch(function(){})}
  if(INT.loaded)put();else intLoad().then(put)}})();


/* ===== AGENTS: meldingen van de dagelijkse Marleo-agents (leads, opvolging, site-bewaker) ===== */
var AGI=[],AGSEEN={};
async function agFetch(){if(!sb||!CLOUD.uid)return;try{var r=await sb.from('agent_inbox').select('*').eq('user_id',CLOUD.uid).eq('status','nieuw').order('created_at',{ascending:false}).limit(200);if(r.error)return;
  var fresh=(r.data||[]).filter(function(x){return !AGSEEN[x.id]});var first=!Object.keys(AGSEEN).length;(r.data||[]).forEach(function(x){AGSEEN[x.id]=1});AGI=r.data||[];
  if(!first&&fresh.length)notifShow('🤖 '+fresh.length+' nieuwe agent-melding'+(fresh.length>1?'en':''),fresh[0].title,'ag'+fresh[0].id);
  if(typeof VIEW!=='undefined'&&VIEW==='dashboard'&&(fresh.length||first))go('dashboard')}catch(e){}}
var AGICON={lead:'🎯',opvolg:'🔁',site:'🛰️',info:'💡'},AGNAME={leads:'Leads-agent',opvolg:'Opvolg-agent',site:'Site-bewaker',social:'Social-agent'};
async function agSet(id,st){var x=AGI.find(function(a){return a.id===id});await sb.from('agent_inbox').update({status:st,done_at:new Date().toISOString()}).eq('id',id);AGI=AGI.filter(function(a){return a.id!==id});var el=document.getElementById('ag_'+id);if(el)el.remove();if(!AGI.length){var p=document.getElementById('agDash');if(p)p.remove()}}
function agLead(id){var x=AGI.find(function(a){return a.id===id});if(!x)return;var g=x.data||{};
  var low=function(s){return String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'')},tn=function(s){return String(s||'').replace(/\D/g,'').slice(-9)};
  var dup=DATA.deals.find(function(d){return (g.naam&&low(d.naam)===low(g.naam))||(g.tel&&tn(d.tel)&&tn(d.tel)===tn(g.tel))});
  if(dup){toast('Staat al in je pipeline: '+dup.naam,true);agSet(id,'dubbel');return}
  var d={id:nid('deal'),agentId:x.id,naam:g.naam||x.title,tel:g.tel||'',email:g.email||'',plaats:g.plaats||'',cat:g.cat||'',website:g.web||'',kanaal:'Agent',stage:'nieuw',value:0,prio:'Normaal',
    note:[g.web?'Website: '+g.web:'Geen website gevonden',g.waarom||'',g.bron?'Bron: '+g.bron:''].filter(Boolean).join('\n'),waVoorstel:g.bericht||'',follow:today(),laatstContact:'',
    log:[{t:Date.now(),txt:'🤖 Voorgesteld door Leads-agent'}],created:Date.now()};
  DATA.deals.unshift(d);logAct('🤖 Lead uit agent: '+d.naam);saveData();agSet(id,'gedaan');toast('In pipeline gezet: '+d.naam)}
function agRow(x){var g=x.data||{},b='';
  if(x.kind==='lead'){b='<button class="btn sm" onclick="agLead(\''+x.id+'\')">→ Pipeline</button>'+(g.web?'<a class="btn sm subtle" target="_blank" href="'+esc(/^https?:/.test(g.web)?g.web:'https://'+g.web)+'">Site</a>':'')}
  else if(g.url)b='<a class="btn sm" target="_blank" href="'+esc(g.url)+'">Open</a>';
  b+='<button class="btn sm subtle" onclick="agSet(\''+x.id+'\',\''+(x.kind==='lead'?'genegeerd':'gedaan')+'\')">'+(x.kind==='lead'?'Negeer':'✓ Gedaan')+'</button>';
  return '<div id="ag_'+x.id+'" style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;padding:9px 0;border-top:1px solid var(--line)"><div style="min-width:0"><b>'+(AGICON[x.kind]||'💡')+' '+esc(x.title)+'</b><div class="hint" style="margin:2px 0 0;white-space:pre-line">'+esc((x.body||'').slice(0,260))+'</div>'+(x.kind==='lead'&&g.bericht?'<details style="margin-top:4px"><summary class="hint" style="cursor:pointer;margin:0">Voorgesteld bericht</summary><div class="hint" style="white-space:pre-line;margin:4px 0">'+esc(g.bericht)+'</div></details>':'')+'<div class="hint" style="margin:2px 0 0;opacity:.7">'+(AGNAME[x.agent]||x.agent)+' · '+new Date(x.created_at).toLocaleString('nl-BE')+'</div></div><div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;flex:none">'+b+'</div></div>'}
function mAgents(){openM('🤖 Agent-meldingen',(AGI.length?AGI.map(agRow).join(''):'<p class="hint">Niets open. De agents draaien elke werkdag en zetten hier wat je moet bekijken.</p>'),'<button class="btn" onclick="closeM()">Sluiten</button>',true)}
(function(){var _rd=rDash;rDash=function(){_rd.apply(this,arguments);var s=main().querySelector('.stats');if(!AGI.length||!s||document.getElementById('agDash'))return;
  var cnt={};AGI.forEach(function(x){cnt[x.kind]=(cnt[x.kind]||0)+1});
  s.insertAdjacentHTML('afterend','<div class="panelbox" id="agDash" style="border-color:rgba(255,42,134,.45)"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h3 style="margin:0">🤖 Agents <span class="hint">'+Object.keys(cnt).map(function(k){return (AGICON[k]||'')+' '+cnt[k]}).join(' · ')+'</span></h3><button class="btn sm subtle" onclick="mAgents()">Alles ('+AGI.length+')</button></div>'+AGI.slice(0,6).map(agRow).join('')+'</div>')}})();
setTimeout(agFetch,4000);setInterval(agFetch,5*60*1000);

/* ===== MAILREEKS: automatische koude mails (Supabase + Resend) ===== */
var MR={cfg:null,leads:[],sends:[],tab:'actief',defaults:null};
var MR_API='https://ufzwdhbrmycjtlewstaw.supabase.co/functions/v1/outreach';
var MR_GEN=['info','contact','hallo','hello','hi','admin','office','mail','post','sales','verkoop','reservaties','reservatie','reservations','reserveren','booking','bookings','boekingen','bestellingen','orders','welkom','team','service','klantendienst','support','receptie','secretariaat','kantoor','algemeen','administratie','boekhouding','offerte','offertes','vragen','afspraak','afspraken','shop','winkel','webshop','events','zaal','salon','studio','praktijk','garage','atelier'];
var MR_FREE=/@(gmail|hotmail|outlook|live|yahoo|icloud|me|telenet|skynet|proximus|msn|scarlet)\./i;
function mrGeneric(e){e=String(e||'').trim().toLowerCase();var m=e.match(/^([^@]+)@([^@]+\.[a-z]{2,})$/);if(!m)return false;if(MR_FREE.test(e))return false;return MR_GEN.indexOf(m[1].replace(/[.\-_0-9]/g,''))>=0||MR_GEN.indexOf(m[1])>=0}
var MR_ST={wachtrij:['Wachtrij','#94A3B8'],actief:['Actief','#38BDF8'],beantwoord:['Beantwoord','#4ADE80'],uitgeschreven:['Uitgeschreven','#F87171'],bounce:['Bounce','#F87171'],klaar:['Reeks klaar','#A78BFA'],gepauzeerd:['Gepauzeerd','#FBBF24']};
async function mrLoad(){if(!sb||!CLOUD.uid)return;var a=await Promise.all([sb.from('outreach_cfg').select('*').eq('user_id',CLOUD.uid).maybeSingle(),sb.from('outreach_leads').select('*').eq('user_id',CLOUD.uid).order('created_at',{ascending:false}).limit(2000),sb.from('outreach_sends').select('*').eq('user_id',CLOUD.uid).order('sent_at',{ascending:false}).limit(500)]);
  MR.cfg=a[0].data;MR.leads=a[1].data||[];MR.sends=a[2].data||[];
  if(!MR.defaults){try{var s=await sb.auth.getSession();var r=await fetch(MR_API,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+s.data.session.access_token},body:JSON.stringify({action:'defaults'})});MR.defaults=(await r.json()).templates}catch(e){MR.defaults=[]}}}
function mrTpl(){return (MR.cfg&&MR.cfg.templates&&MR.cfg.templates.length)?MR.cfg.templates:(MR.defaults||[])}
async function rMailreeks(){main().innerHTML='<div class="topbar"><div><h2>📨 Mailreeks</h2><div class="sub">Laden…</div></div></div>';await mrLoad();if(VIEW!=='mailreeks')return;mrRender()}
function mrRender(){
  var c=MR.cfg||{},L=MR.leads,cnt=function(s){return L.filter(function(l){return l.status===s}).length};
  var t0=new Date();t0.setHours(0,0,0,0);var today=MR.sends.filter(function(s){return !s.test&&!s.error&&new Date(s.sent_at)>=t0}).length;
  var mainDom=/@marleo\.tech$/i.test(c.from_email||'');
  var live=c.enabled&&!c.test_mode&&!mainDom;
  var st=live?'<span style="color:var(--green)">● Live: verstuurt automatisch op werkdagen '+(c.hour_from||9)+'u–'+(c.hour_to||17)+'u, max '+(c.daily_limit||20)+'/dag</span>':(c.enabled&&mainDom&&!c.test_mode?'<span style="color:var(--amber)">● Wacht op verzenddomein (hallo.marleo.tech): er gaat niets weg vanaf marleo.tech zelf</span>':'<span style="color:var(--amber)">● '+(c.test_mode!==false?'Testmodus: er gaat niets naar leads':'Uitgeschakeld')+'</span>');
  var rate=function(a,b){return b?Math.round(a/b*100)+'%':'–'};
  var contacted=L.filter(function(l){return l.step>0}).length;
  var tabs=[['actief','Actief + wachtrij'],['beantwoord','Beantwoord'],['klaar','Klaar'],['stop','Gestopt'],['alle','Alle']];
  var list=L.filter(function(l){return MR.tab==='alle'||(MR.tab==='actief'?['actief','wachtrij','gepauzeerd'].indexOf(l.status)>=0:MR.tab==='stop'?['uitgeschreven','bounce'].indexOf(l.status)>=0:l.status===MR.tab)});
  var tpl=mrTpl(),sd=c.step_days||[0,4,10];
  main().innerHTML='<div class="topbar"><div><h2>📨 Mailreeks</h2><div class="sub">'+st+'</div></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn subtle" onclick="mrAddManual()">+ Handmatig</button><button class="btn" onclick="mrFromPipeline()">+ Uit pipeline</button></div></div>'+
  '<div class="stats">'+[['In wachtrij',cnt('wachtrij')],['Lopend',cnt('actief')],['Vandaag verstuurd',today],['Beantwoord',cnt('beantwoord')+' <span class="hint">('+rate(cnt('beantwoord'),contacted)+')</span>'],['Uitgeschreven',cnt('uitgeschreven')],['Bounces',cnt('bounce')]].map(function(s){return '<div class="stat"><div class="label">'+s[0]+'</div><div class="val">'+s[1]+'</div></div>'}).join('')+'</div>'+
  '<div class="panelbox"><h3>⚙️ Instellingen</h3><div class="grid2" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px">'+
   '<div class="fgroup"><label>Status</label><select id="mr_on"><option value="0"'+(!c.enabled?' selected':'')+'>Uit</option><option value="1"'+(c.enabled?' selected':'')+'>Aan</option></select></div>'+
   '<div class="fgroup"><label>Modus</label><select id="mr_test"><option value="1"'+(c.test_mode!==false?' selected':'')+'>Test (enkel naar mij)</option><option value="0"'+(c.test_mode===false?' selected':'')+'>Live (naar leads)</option></select></div>'+
   '<div class="fgroup"><label>Max per dag</label><input id="mr_lim" type="number" min="1" max="150" value="'+(c.daily_limit||20)+'"></div>'+
   '<div class="fgroup"><label>Testadres</label><input id="mr_testto" value="'+esc(c.test_to||'giannis@marleo.tech')+'"></div>'+
   '<div class="fgroup"><label>Afzendernaam</label><input id="mr_fn" value="'+esc(c.from_name||'Giannis | Marleo')+'"></div>'+
   '<div class="fgroup"><label>Afzender-adres</label><input id="mr_fe" value="'+esc(c.from_email||'giannis@marleo.tech')+'"></div>'+
   '<div class="fgroup"><label>Antwoorden naar</label><input id="mr_rt" value="'+esc(c.reply_to||'giannis@marleo.tech')+'"></div>'+
   '<div class="fgroup"><label>Uren (van–tot)</label><div style="display:flex;gap:6px"><input id="mr_hf" type="number" min="6" max="20" value="'+(c.hour_from||9)+'"><input id="mr_ht" type="number" min="7" max="22" value="'+(c.hour_to||17)+'"></div></div>'+
   '<div class="fgroup"><label>Dagen tussen mails</label><input id="mr_sd" value="'+sd.join(', ')+'"></div>'+
  '</div><div class="hint" style="margin-top:8px">Live versturen kan pas vanaf een apart verzendadres (bv. giannis@hallo.marleo.tech), nooit vanaf @marleo.tech zelf. Antwoorden komen binnen op je gewone mailbox. Elke mail heeft een uitschrijflink; afgemelde adressen krijgen nooit nog iets.</div>'+
  '<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn" onclick="mrSave()">Bewaren</button><button class="btn subtle" onclick="mrTest()">✉️ Stuur 3 testmails naar mij</button></div></div>'+
  '<div class="panelbox"><h3>✍️ Mails in de reeks</h3><div class="hint" style="margin-bottom:8px">Variabelen: {bedrijf} {plaats} {cat} {opener} (persoonlijke zin van de Leads-agent; valt weg als die leeg is). Uitschrijflink en bedrijfsgegevens worden automatisch onderaan gezet.</div>'+
   tpl.map(function(t,i){return '<div style="border-top:1px solid var(--line);padding-top:10px;margin-top:10px"><b>Mail '+(i+1)+'</b> <span class="hint">· dag '+(sd[i]!=null?sd[i]:'?')+'</span><input id="mr_s'+i+'" value="'+esc(t.subject)+'" style="width:100%;margin:6px 0"><textarea id="mr_b'+i+'" rows="8" style="width:100%">'+esc(t.body)+'</textarea></div>'}).join('')+
   '<div style="display:flex;gap:8px;margin-top:10px"><button class="btn" onclick="mrSave()">Bewaren</button><button class="btn subtle" onclick="mrResetTpl()">Standaardteksten terugzetten</button></div></div>'+
  '<div class="tabs">'+tabs.map(function(t){var n=L.filter(function(l){return t[0]==='alle'||(t[0]==='actief'?['actief','wachtrij','gepauzeerd'].indexOf(l.status)>=0:t[0]==='stop'?['uitgeschreven','bounce'].indexOf(l.status)>=0:l.status===t[0])}).length;return '<button class="tab'+(MR.tab===t[0]?' active':'')+'" onclick="MR.tab=\''+t[0]+'\';mrRender()">'+t[1]+' ('+n+')</button>'}).join('')+'</div>'+
  (list.length?'<div class="panelbox" style="padding:0;overflow:auto"><table class="tbl"><thead><tr><th>Bedrijf</th><th>E-mail</th><th>Stap</th><th>Volgende</th><th>Status</th><th></th></tr></thead><tbody>'+list.slice(0,400).map(function(l){var s=MR_ST[l.status]||[l.status,'#999'];
   return '<tr><td><b>'+esc(l.naam)+'</b><div class="hint" style="margin:0">'+esc([l.cat,l.plaats].filter(Boolean).join(' · '))+'</div></td><td>'+esc(l.email)+'</td><td>'+l.step+'/'+tpl.length+'</td><td>'+(['actief','wachtrij'].indexOf(l.status)>=0&&l.next_at?new Date(l.next_at).toLocaleDateString('nl-BE'):'–')+'</td><td><span class="pill" style="background:'+s[1]+'22;color:'+s[1]+'">'+s[0]+'</span></td><td style="white-space:nowrap">'+
   (['actief','wachtrij','gepauzeerd','klaar'].indexOf(l.status)>=0?'<button class="btn sm" onclick="mrReplied(\''+l.id+'\')" title="Deze lead heeft geantwoord">✓ Antwoord</button> ':'')+
   (['actief','wachtrij'].indexOf(l.status)>=0?'<button class="btn sm subtle" onclick="mrSet(\''+l.id+'\',\'gepauzeerd\')">Pauze</button>':l.status==='gepauzeerd'?'<button class="btn sm subtle" onclick="mrSet(\''+l.id+'\',\''+(l.step?'actief':'wachtrij')+'\')">Hervat</button>':'')+'</td></tr>'}).join('')+'</tbody></table></div>':'<div class="panelbox"><div class="empty"><span class="big">📨</span>Nog niets hier. De Leads-agent vult de wachtrij elke werkdag, of voeg zelf toe vanuit je pipeline.</div></div>');
}
function mrVal(id){return (document.getElementById(id)||{}).value}
async function mrSave(){var tpl=mrTpl().map(function(t,i){return {subject:(mrVal('mr_s'+i)||t.subject).trim(),body:(mrVal('mr_b'+i)||t.body).trim()}});
  var sd=String(mrVal('mr_sd')||'0,4,10').split(/[,; ]+/).map(Number).filter(function(x){return !isNaN(x)});
  var p={user_id:CLOUD.uid,enabled:mrVal('mr_on')==='1',test_mode:mrVal('mr_test')!=='0',daily_limit:Math.max(1,Math.min(150,parseInt(mrVal('mr_lim'))||20)),test_to:mrVal('mr_testto').trim(),from_name:mrVal('mr_fn').trim(),from_email:mrVal('mr_fe').trim().toLowerCase(),reply_to:mrVal('mr_rt').trim(),hour_from:parseInt(mrVal('mr_hf'))||9,hour_to:parseInt(mrVal('mr_ht'))||17,step_days:sd.length?sd:[0,4,10],templates:tpl,updated_at:new Date().toISOString()};
  if(!p.test_mode&&/@marleo\.tech$/i.test(p.from_email))toast('Opgeslagen. Live versturen start pas met een adres op hallo.marleo.tech',true);
  var r=await sb.from('outreach_cfg').upsert(p,{onConflict:'user_id'});if(r.error){toast(r.error.message,true);return}MR.cfg=Object.assign(MR.cfg||{},p);if(!(!p.test_mode&&/@marleo\.tech$/i.test(p.from_email)))toast('Mailreeks opgeslagen');mrRender()}
async function mrResetTpl(){if(!confirm('Standaardteksten terugzetten? Je eigen aanpassingen gaan verloren.'))return;await sb.from('outreach_cfg').update({templates:[]}).eq('user_id',CLOUD.uid);MR.cfg.templates=[];mrRender()}
async function mrTest(){await mrSave();try{var s=await sb.auth.getSession();var r=await fetch(MR_API,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+s.data.session.access_token},body:JSON.stringify({action:'test'})});var j=await r.json();if(j.error)throw new Error(j.error);toast('✉️ '+j.sent.length+' testmails verstuurd naar '+(MR.cfg.test_to||'jou'))}catch(e){toast(e.message,true)}}
async function mrSet(id,st){var r=await sb.from('outreach_leads').update({status:st,next_at:new Date().toISOString()}).eq('id',id);if(r.error){toast(r.error.message,true);return}var l=MR.leads.find(function(x){return x.id===id});if(l)l.status=st;mrRender()}
async function mrReplied(id){var l=MR.leads.find(function(x){return x.id===id});if(!l)return;await sb.from('outreach_leads').update({status:'beantwoord',next_at:null}).eq('id',id);l.status='beantwoord';
  var d=l.deal_id&&DATA.deals.find(function(x){return x.id===l.deal_id});if(!d)d=DATA.deals.find(function(x){return (x.email||'').toLowerCase()===l.email.toLowerCase()});
  if(d){d.stage='gesprek';d.follow=today();(d.log=d.log||[]).push({t:Date.now(),txt:'📨 Antwoordde op de mailreeks'})}
  else{d={id:nid('deal'),naam:l.naam,email:l.email,tel:l.tel||'',plaats:l.plaats||'',cat:l.cat||'',website:l.web||'',kanaal:'Mailreeks',stage:'gesprek',value:0,prio:'Hoog',note:'Antwoordde op de automatische mailreeks',follow:today(),laatstContact:today(),log:[{t:Date.now(),txt:'📨 Antwoordde op de mailreeks'}],created:Date.now()};DATA.deals.unshift(d)}
  logAct('📨 Antwoord op mailreeks: '+l.naam);saveData();toast('In pipeline als gesprek: '+l.naam);mrRender()}
async function mrInsert(rows){var ex={};MR.leads.forEach(function(l){ex[l.email.toLowerCase()]=1});rows=rows.filter(function(r){var k=r.email.toLowerCase();if(ex[k])return false;ex[k]=1;return true});
  if(!rows.length){toast('Niets nieuws om toe te voegen',true);return 0}
  var r=await sb.from('outreach_leads').insert(rows.map(function(x){return Object.assign({user_id:CLOUD.uid,status:'wachtrij',next_at:new Date().toISOString()},x)}));if(r.error){toast(r.error.message,true);return 0}return rows.length}
function mrFromPipeline(){var inMr={};MR.leads.forEach(function(l){inMr[l.email.toLowerCase()]=1});
  var c=DATA.deals.filter(function(d){return d.email&&['nieuw','gecontacteerd'].indexOf(d.stage)>=0&&!inMr[d.email.toLowerCase()]&&!d.waOptOut});
  var ok=c.filter(function(d){return mrGeneric(d.email)}),no=c.length-ok.length;
  openM('📨 Leads uit je pipeline toevoegen','<p class="hint">Enkel algemene bedrijfsadressen (info@, contact@, …) mogen zonder toestemming gemaild worden. '+no+' leads met een persoonlijk of gratis adres (gmail, hotmail, voornaam@) worden overgeslagen.</p>'+
   (ok.length?'<label style="display:flex;gap:8px;margin:8px 0"><input type="checkbox" checked onchange="document.querySelectorAll(\'.mrpk\').forEach(function(x){x.checked=this.checked}.bind(this))"> Alles</label><div style="max-height:50vh;overflow:auto">'+ok.map(function(d){return '<label style="display:flex;gap:8px;padding:6px 0;border-top:1px solid var(--line)"><input type="checkbox" class="mrpk" value="'+d.id+'" checked><span><b>'+esc(d.naam)+'</b> <span class="hint">'+esc(d.email)+' · '+esc(d.plaats||'')+'</span></span></label>'}).join('')+'</div>':'<p>Geen geschikte leads gevonden.</p>'),
   (ok.length?'<button class="btn" onclick="mrPickSave()">Toevoegen aan reeks</button>':'')+'<button class="btn subtle" onclick="closeM()">Annuleren</button>',true)}
async function mrPickSave(){var ids=[].slice.call(document.querySelectorAll('.mrpk:checked')).map(function(x){return x.value});
  var rows=ids.map(function(id){var d=DATA.deals.find(function(x){return x.id===id});return {naam:d.naam,email:d.email.trim().toLowerCase(),tel:d.tel||'',plaats:d.plaats||'',cat:d.cat||'',web:d.website||'',deal_id:d.id,bron:'pipeline',opener:''}});
  var n=await mrInsert(rows);closeM();if(n){toast(n+' leads in de wachtrij');rMailreeks()}}
function mrAddManual(){openM('📨 Lead toevoegen','<div class="fgroup"><label>Bedrijfsnaam</label><input id="mm_n"></div><div class="fgroup"><label>E-mail (algemeen adres)</label><input id="mm_e" placeholder="info@zaak.be"></div><div class="fgroup"><label>Gemeente</label><input id="mm_p"></div><div class="fgroup"><label>Sector</label><input id="mm_c"></div><div class="fgroup"><label>Persoonlijke openingszin (optioneel)</label><textarea id="mm_o" rows="3" placeholder="Ik zag jullie zaak op Google: mooie reviews, maar nog geen eigen website."></textarea></div>','<button class="btn" onclick="mrManSave()">Toevoegen</button><button class="btn subtle" onclick="closeM()">Annuleren</button>')}
async function mrManSave(){var e=mrVal('mm_e').trim().toLowerCase(),n=mrVal('mm_n').trim();if(!n||!e){toast('Naam en e-mail zijn verplicht',true);return}
  if(!mrGeneric(e)&&!confirm(e+' lijkt een persoonlijk adres. Koude mails naar persoonlijke adressen mogen enkel met toestemming. Toch toevoegen?'))return;
  var c=await mrInsert([{naam:n,email:e,plaats:mrVal('mm_p').trim(),cat:mrVal('mm_c').trim(),opener:mrVal('mm_o').trim(),bron:'handmatig'}]);closeM();if(c){toast('Toegevoegd');rMailreeks()}}
(function(){var _go=go;go=function(v){if(v==='mailreeks'){VIEW=v;document.querySelectorAll('#navmenu button').forEach(function(b){b.classList.toggle('active',b.dataset.v===v)});rMailreeks();window.scrollTo(0,0);return}_go.apply(this,arguments)}})();

/* ===== POLISH: lijn-iconen i.p.v. emoji, overgangen, schuivende tabs, tellende cijfers ===== */
(function(){
var P={
check:'<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
mail:'<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
send:'<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
inbox:'<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
msg:'<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
clip:'<rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>',
cal:'<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
globe:'<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
phone:'<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
eye:'<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
eyeoff:'<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68M6.61 6.61A13.53 13.53 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61M2 2l20 20"/>',
search:'<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
bank:'<path d="M3 22h18M6 18v-7M10 18v-7M14 18v-7M18 18v-7M12 2l8 5H4z"/>',
pen:'<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8"/>',
video:'<path d="m22 8-6 4 6 4V8Z"/><rect width="14" height="12" x="2" y="6" rx="2"/>',
alert:'<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4M12 17h.01"/>',
clock:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
bot:'<rect width="18" height="12" x="3" y="8" rx="2"/><path d="M12 8V4H8M2 14h2M20 14h2M15 13v2M9 13v2"/>',
palette:'<circle cx="13.5" cy="6.5" r="1"/><circle cx="17.5" cy="10.5" r="1"/><circle cx="8.5" cy="7.5" r="1"/><circle cx="6.5" cy="12.5" r="1"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.65-.75 1.65-1.69 0-.44-.18-.84-.44-1.13-.29-.29-.44-.65-.44-1.13a1.64 1.64 0 0 1 1.67-1.67h2c3.05 0 5.56-2.5 5.56-5.55C21.97 6.01 17.46 2 12 2z"/>',
building:'<rect width="16" height="20" x="4" y="2" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"/>',
ban:'<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
trash:'<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
link:'<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
pin:'<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
cloud:'<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
spark:'<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/>',
target:'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
cog:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
lock:'<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
unlock:'<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',
flame:'<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
down:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
up:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
shield:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
user:'<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
xc:'<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/>',
folder:'<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
activity:'<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
moon:'<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
square:'<rect width="14" height="14" x="5" y="5" rx="2"/>',
pause:'<path d="M8 5v14M16 5v14"/>',
skip:'<path d="m5 4 10 8-10 8V4zM19 5v14"/>',
heart:'<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
monitor:'<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8M12 17v4"/>',
paperclip:'<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
bulb:'<path d="M9 18h6M10 22h4M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"/>',
repeat:'<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
refresh:'<path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/>',
plug:'<path d="M12 22v-5M9 8V2M15 8V2M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/>',
key:'<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>',
bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
wrench:'<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
map:'<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/>',
rocket:'<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09zM12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/>',
car:'<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>',
box:'<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/>',
receipt:'<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8H8M16 12H8M13 16H8"/>',
card:'<rect width="20" height="14" x="2" y="5" rx="2"/><path d="M2 10h20"/>',
euro:'<path d="M4 10h12M4 14h9M19 6a7.7 7.7 0 0 0-5.2-2A7.9 7.9 0 0 0 6 12c0 4.4 3.5 8 7.8 8 2 0 3.8-.8 5.2-2"/>',
brief:'<rect width="20" height="14" x="2" y="7" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
chart:'<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
book:'<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
phone2:'<rect width="14" height="20" x="5" y="2" rx="2"/><path d="M12 18h.01"/>',
smile:'<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>',
scissors:'<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.12 15.88M14.47 14.48 20 20M8.12 8.12 12 12"/>',
utensils:'<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
zap:'<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
arrowr:'<path d="M5 12h14M12 5l7 7-7 7"/>',
arrowu:'<path d="M12 19V5M5 12l7-7 7 7"/>',
arrowd:'<path d="M12 5v14M19 12l-7 7-7-7"/>'
};
var E={'✅':'check','👍':'check','✉':'mail','📧':'mail','📨':'send','📤':'up','📥':'inbox','📩':'inbox','💬':'msg','📋':'clip','📅':'cal','🗓':'cal','🌐':'globe','🌍':'globe','📞':'phone','📱':'phone2','👁':'eye','👀':'eye','🙈':'eyeoff','🔍':'search','🔎':'search','🏦':'bank','✍':'pen','✎':'pen','📝':'file','📄':'file','📘':'book','📹':'video','⚠':'alert','🚨':'alert','⏰':'clock','⏳':'clock','⏱':'clock','🕔':'clock','🤖':'bot','🎨':'palette','🏢':'building','🚫':'ban','⛔':'ban','🗑':'trash','🔗':'link','📍':'pin','📌':'pin','☁':'cloud','🎉':'spark','✨':'spark','🆕':'spark','🎯':'target','⚙':'cog','🔒':'lock','🔐':'lock','🔑':'key','🔓':'unlock','🔥':'flame','⬇':'arrowd','⬆':'arrowu','➤':'arrowr','🛡':'shield','👤':'user','🚶':'user','💇':'scissors','🤝':'users','❌':'xc','📁':'folder','🛰':'activity','☀':'sun','🌙':'moon','⏹':'square','⏸':'pause','⏭':'skip','❤':'heart','🖥':'monitor','💻':'monitor','📎':'paperclip','💡':'bulb','🔁':'repeat','🔄':'refresh','🔌':'plug','🔔':'bell','🔨':'wrench','🛠':'wrench','⚒':'wrench','🗺':'map','🚀':'rocket','🚗':'car','🚛':'car','📦':'box','🧩':'box','🥫':'box','🧾':'receipt','🎫':'receipt','💳':'card','💶':'euro','💼':'brief','📊':'chart','🙂':'smile','🍽':'utensils','⚡':'zap'};
var RX=/(?:[\u{1F1E6}-\u{1F1FF}]{2})|(?:[\u{1F000}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{2712}\u{2714}\u{2716}-\u{2716}\u{2728}-\u{27BF}\u{2B00}-\u{2BFF}\u{23E9}-\u{23FA}\u{231A}\u{231B}\u{2328}\u{23CF}])\u{FE0F}?(?:\u{200D}[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]\u{FE0F}?)*/gu;
var SKIP={TEXTAREA:1,INPUT:1,SCRIPT:1,STYLE:1,SVG:1,svg:1,TITLE:1,NOSCRIPT:1};
function svg(n){return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+P[n]+'</svg>'}
window.icoSvg=svg;window.ICONS=P;
function strip(s){return s.replace(RX,'').replace(/️/g,'')}
window.noEmoji=strip;
function fix(t){var v=t.nodeValue;if(!v||!RX.test(v)){RX.lastIndex=0;return}RX.lastIndex=0;var par=t.parentNode;if(!par)return;
  for(var a=par;a;a=a.parentNode){if(a.nodeType===1&&(SKIP[a.nodeName]||a.isContentEditable))return}
  if(par.nodeName==='OPTION'||par.nodeName==='OPTGROUP'){t.nodeValue=strip(v).replace(/^\s+/,'');return}
  var frag=document.createDocumentFragment(),last=0,m,any=false;
  v.replace(RX,function(match,off){var before=v.slice(last,off);if(before)frag.appendChild(document.createTextNode(before));var key=match.replace(/️/g,'').replace(/‍.*$/,'');var n=E[key];
    if(n){var w=document.createElement('span');w.className='icw';w.innerHTML=svg(n);frag.appendChild(w);any=true}
    last=off+match.length;if(v.charAt(last)===' '&&n)last++;return match});
  var rest=v.slice(last);if(rest)frag.appendChild(document.createTextNode(rest));
  par.replaceChild(frag,t)}
function walk(root){if(!root)return;if(root.nodeType===3){fix(root);return}if(root.nodeType!==1||SKIP[root.nodeName])return;
  var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,null),list=[],n;while(n=w.nextNode())list.push(n);list.forEach(fix)}
window.icoWalk=walk;
var mo=new MutationObserver(function(ms){ms.forEach(function(m){if(m.type==='characterData')fix(m.target);else m.addedNodes.forEach(walk)})});
function start(){walk(document.body);mo.observe(document.body,{childList:true,subtree:true,characterData:true});document.title=strip(document.title)}
if(document.body)start();else document.addEventListener('DOMContentLoaded',start);
/* systeemmeldingen ook zonder emoji */
if(typeof notifShow==='function'){var _n=notifShow;window.notifShow=notifShow=function(t,b,g){return _n.call(this,strip(String(t||'')).trim(),strip(String(b||'')).trim(),g)}}

/* schuivende indicator onder de actieve tab */
var TABPOS={};
function tabSlider(){document.querySelectorAll('#mainArea .tabs').forEach(function(tb,i){var a=tb.querySelector('.tab.active');if(!a)return;tb.classList.add('has-ind');
  var ind=tb.querySelector('.tabind');if(!ind){ind=document.createElement('span');ind.className='tabind';tb.insertBefore(ind,tb.firstChild)}
  var key=(window.VIEW||'')+':'+i,to={l:a.offsetLeft,t:a.offsetTop,w:a.offsetWidth,h:a.offsetHeight},from=TABPOS[key]||to;
  ind.style.transition='none';ind.style.transform='translate('+from.l+'px,'+from.t+'px)';ind.style.width=from.w+'px';ind.style.height=from.h+'px';ind.offsetWidth;
  ind.style.transition='';ind.style.transform='translate('+to.l+'px,'+to.t+'px)';ind.style.width=to.w+'px';ind.style.height=to.h+'px';TABPOS[key]=to})}
var tabFrame;
if(typeof go==='function'){var _go=go;window.go=go=function(){
  var result=_go.apply(this,arguments);
  cancelAnimationFrame(tabFrame);tabFrame=requestAnimationFrame(tabSlider);
  return result
}}
window.addEventListener('resize',function(){TABPOS={};tabSlider()});
/* tabs die enkel de inhoud hertekenen (zonder go) ook laten schuiven */
document.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('.tab'))setTimeout(tabSlider,0)},true);
})();

/* ===== DUIDELIJK MENU: logische groepen, eigen iconen, tellers, zoeken ===== */
(function(){
var I=window.ICONS||{};
var X={home:'<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',funnel:'<path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/>',mega:'<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',insta:'<rect width="20" height="20" x="2" y="2" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/>',kanban:'<rect x="3" y="3" width="6" height="18" rx="1"/><rect x="10" y="3" width="6" height="12" rx="1"/><rect x="17" y="3" width="4" height="8" rx="1"/>',checksq:'<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',layout:'<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18M9 21V9"/>',chev:'<path d="m6 9 6 6 6-6"/>'};
function ic(n){return X[n]||I[n]||I.file||''}
var GROUPS=[
 ['Vandaag',[['dagstart','Vandaag','sun','Wat staat er vandaag op de planning'],['dashboard','Overzicht','home','Cijfers, aanvragen en meldingen']]],
 ['Klanten zoeken',[['leads','Leads zoeken','search','Zaken zonder goede website vinden'],['newco','Nieuwe bedrijven','building','Pas opgerichte bedrijven'],['aanvragen','Site-aanvragen','inbox','Wat binnenkwam via marleo.tech'],['pipeline','Pipeline','funnel','Al je leads en hun status']]],
 ['Contacteren',[['outreach','Contactlijst','send','Leads één voor één contacteren'],['whatsapp','WhatsApp','msg','Berichten en WhatsApp-ronde'],['mailreeks','Automatische mails','mail','Mailreeks die zelf verstuurt'],['campagnes','Campagnes','mega','Mailcampagnes'],['social','Social media','insta','Posts en stories']]],
 ['Klanten',[['customers','Klanten','users','Klantenfiches en dossiers'],['agenda','Agenda','cal','Afspraken en boekingen'],['board','Takenbord','kanban','Taken per kolom'],['tasks','Takenlijst','checksq','Alle taken als lijst'],['quotes','Offertes','file','Offertes maken en opvolgen']]],
 ['Privé', [['personal','Persoonlijke post','folder','Persoonlijke facturen en brieven controleren']]],
 ['Geld',[['invoices','Facturen','receipt','Facturen, voorschotten en eindfacturen'],['bank','Bank','bank','Betalingen afpunten'],['expenses','Uitgaven','card','Kosten en aankopen'],['vat','Btw-overzicht','euro','Btw per kwartaal'],['catalog','Producten & prijzen','box','Je vaste diensten en prijzen']]],
 ['Cijfers',[['analytics','Websitestatistieken','activity','Bezoekers, bronnen, pagina’s en acties'],['stats','Statistieken','chart','Omzet en groei'],['reports','Rapporten','file','Jaaroverzicht'],['monitor','Websites','monitor','Staan de klantsites online']]],
 ['Meer',[['notes','Notities','pen',''],['documents','Documenten','folder',''],['emails','Mailsjablonen','layout',''],['timetrack','Tijdregistratie','clock',''],['settings','Instellingen','cog','Koppelingen en bedrijfsgegevens']]]
];
function avail(){var s={};(window.MENU_ADMIN||[]).forEach(function(m){if(m[0]!=='SEC')s[m[0]]=m});return s}
function ls(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){return null}}
function count(v){try{var t=today();
  if(v==='aanvragen')return DATA.deals.filter(function(d){return d.kanaal==='Website'&&d.stage==='nieuw'}).length;
  if(v==='invoices')return DATA.invoices.filter(function(i){return i.status==='openstaand'&&i.due&&i.due<t}).length;
  if(v==='board')return (DATA.tasks||[]).filter(function(x){return !x.done&&x.col!=='done'&&x.due&&x.due<=t}).length;
  if(v==='dashboard')return (window.AGI||[]).length;
  if(v==='agenda')return (DATA.appointments||[]).filter(function(a){return a.date===t}).length;
 }catch(e){}return 0}
var BAD={invoices:'warn'};
window.updateNavBadges=function(){document.querySelectorAll('#navmenu button[data-v]').forEach(function(b){var n=count(b.dataset.v),s=b.querySelector('.nbadge');if(!s)return;s.textContent=n>99?'99+':n;s.style.display=n?'':'none'})};
var _bm=buildMenu;
window.buildMenu=buildMenu=function(){
  if(!SESSION||SESSION.role!=='admin')return _bm.apply(this,arguments);
  var have=avail(),used={},el=document.getElementById('navmenu'),h='<div class="navsearch"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+ic('search')+'</svg><input id="navq" placeholder="Zoek in menu…" autocomplete="off"></div>';
  GROUPS.forEach(function(g){var items=g[1].filter(function(it){return have[it[0]]||it[0]==='dagstart'});
    if(g[0]==='Meer')Object.keys(have).forEach(function(k){if(!GROUPS.some(function(G){return G[1].some(function(it){return it[0]===k})}))items.push([k,have[k][1],'file',''])});
    if(!items.length)return;var col=g[0]==='Meer'&&ls('hq_more')!=='open';
    h+='<div class="navgrp'+(col?' closed':'')+'" data-g="'+g[0]+'"><button type="button" class="navsec navsec-btn" data-grp="'+g[0]+'">'+g[0]+(g[0]==='Meer'?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+ic('chev')+'</svg>':'')+'</button><div class="navitems">';
    items.forEach(function(it){used[it[0]]=1;h+='<button data-v="'+it[0]+'" title="'+esc(it[3]||it[1])+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+ic(it[2])+'</svg><span class="nlabel">'+esc(it[1])+'</span><span class="nbadge'+(BAD[it[0]]?' warn':'')+'" style="display:none"></span></button>'});
    h+='</div></div>'});
  el.innerHTML=h;
  el.querySelectorAll('button[data-v]').forEach(function(b){b.addEventListener('click',function(){go(b.dataset.v);var sb=document.getElementById('sidebar');if(sb)sb.classList.remove('open')})});
  el.querySelectorAll('.navsec-btn').forEach(function(b){b.addEventListener('click',function(){if(b.dataset.grp!=='Meer')return;var g=b.parentNode;g.classList.toggle('closed');ls('hq_more',g.classList.contains('closed')?'':'open')})});
  var q=document.getElementById('navq');q.addEventListener('input',function(){var s=q.value.trim().toLowerCase();el.querySelectorAll('.navgrp').forEach(function(g){var any=false;g.querySelectorAll('button[data-v]').forEach(function(b){var hit=!s||b.textContent.toLowerCase().indexOf(s)>=0||(b.title||'').toLowerCase().indexOf(s)>=0;b.style.display=hit?'':'none';if(hit)any=true});g.style.display=any?'':'none';if(s)g.classList.remove('closed')})});
  q.addEventListener('keydown',function(e){if(e.key==='Enter'){var f=[].slice.call(el.querySelectorAll('button[data-v]')).find(function(b){return b.style.display!=='none'});if(f){f.click();q.value='';q.dispatchEvent(new Event('input'))}}if(e.key==='Escape'){q.value='';q.dispatchEvent(new Event('input'));q.blur()}});
  if(window.VIEW)el.querySelectorAll('button[data-v]').forEach(function(b){b.classList.toggle('active',b.dataset.v===VIEW)});
  updateNavBadges();
};
var TT={outreach:'Contactlijst',mailreeks:'Automatische mails',aanvragen:'Site-aanvragen',leads:'Leads zoeken',tasks:'Takenlijst',catalog:'Producten & prijzen',emails:'Mailsjablonen',vat:'Btw-overzicht'};
function setTitle(v){if(window.VIEW!==v)return;var h=document.querySelector('#mainArea .topbar h2');if(!h||!TT[v])return;var ico=h.querySelector('.icw');h.textContent=TT[v];if(ico)h.insertBefore(ico,h.firstChild)}
var titleTimer;var _g=go;window.go=go=function(v){_g.apply(this,arguments);try{clearTimeout(titleTimer);setTitle(v);titleTimer=setTimeout(function(){setTitle(v)},400);var a=document.querySelector('#navmenu button.active');if(a){var g=a.closest('.navgrp');if(g&&g.classList.contains('closed'))g.classList.remove('closed')}updateNavBadges()}catch(e){}};
document.addEventListener('keydown',function(e){if(e.key==='/'&&!/INPUT|TEXTAREA|SELECT/.test((document.activeElement||{}).tagName||'')){var q=document.getElementById('navq');if(q){e.preventDefault();q.focus()}}});
setInterval(function(){try{updateNavBadges()}catch(e){}},60000);
if(window.SESSION&&document.getElementById('navmenu')&&document.getElementById('navmenu').children.length)buildMenu();
})();

/* ===== WEBSITESTATISTIEKEN v2: gedetailleerd, cookieloos ===== */
var A2={rows:null,host:'marleo.tech',days:30,loadedAt:0,tab:'pages'};
async function a2Load(force){if(A2.rows&&!force&&Date.now()-A2.loadedAt<120000)return A2.rows;if(!sb||!CLOUD.uid)return A2.rows=[];
  var since=new Date(Date.now()-185*864e5).toISOString(),all=[],from=0,step=1000;
  for(var guard=0;guard<80;guard++){var r=await sb.from('analytics_hits').select('host,path,ref,vid,device,country,ts,type,ev,label,title,browser,os,lang,sw,utm_source,utm_medium,utm_campaign,dur,scroll,pid').gte('ts',since).order('ts',{ascending:false}).range(from,from+step-1);
    if(r.error||!r.data)break;all=all.concat(r.data);if(r.data.length<step)break;from+=step}
  A2.rows=all.filter(function(x){return x.host&&!/invalid$|^localhost|^127\./.test(x.host)});A2.loadedAt=Date.now();return A2.rows}
function a2Src(x){var u=(x.utm_source||'').toLowerCase(),r=(x.ref||'').toLowerCase();var s=u||r;
  if(!s)return 'Rechtstreeks';if(/google/.test(s))return /ads/.test(s)?'Google Ads':'Google';if(/bing/.test(s))return 'Bing';if(/instagram|^ig$/.test(s))return 'Instagram';if(/facebook|fb\.|^fb$|m\.facebook|l\.facebook/.test(s))return 'Facebook';
  if(/linkedin|lnkd/.test(s))return 'LinkedIn';if(/tiktok/.test(s))return 'TikTok';if(/whatsapp|wa\.me/.test(s))return 'WhatsApp';if(/duckduckgo/.test(s))return 'DuckDuckGo';if(/chatgpt|openai|perplexity|claude/.test(s))return 'AI-assistent';if(/mail|outlook|gmail/.test(s))return 'E-mail';return s}
function a2Win(days,offset){var now=new Date(),end,start;if(days===1){start=new Date(now);start.setHours(0,0,0,0);start=new Date(start.getTime()-offset*864e5);end=new Date(start.getTime()+864e5)}else{end=new Date(now.getTime()-offset*days*864e5);start=new Date(end.getTime()-days*864e5)}return [start.getTime(),end.getTime()]}
function a2Filter(rows,host,win){return rows.filter(function(x){var t=new Date(x.ts).getTime();return (host==='*'||x.host===host)&&t>=win[0]&&t<win[1]})}
var A2CONV={bellen:'Bellen',mail:'Mailen',whatsapp:'WhatsApp',afspraak:'Afspraak',formulier:'Formulier',knop:'Knop'};
function a2Agg(rows){var pv=[],ev=[],lv=[];rows.forEach(function(x){var t=x.type||'pageview';if(t==='pageview')pv.push(x);else if(t==='event')ev.push(x);else if(t==='leave')lv.push(x)});
  var visits={},byPid={};pv.forEach(function(x){var k=x.vid+'|'+String(x.ts).slice(0,10);(visits[k]=visits[k]||[]).push(x);if(x.pid)byPid[x.pid]=x});
  var vkeys=Object.keys(visits),nVisits=vkeys.length,bounce=vkeys.filter(function(k){return visits[k].length===1}).length;
  var durs=lv.filter(function(x){return x.dur>0}),tot=durs.reduce(function(s,x){return s+x.dur},0),scr=lv.filter(function(x){return x.scroll!=null});
  var conv=ev.filter(function(x){return A2CONV[x.ev]}),convV={};conv.forEach(function(x){convV[x.vid+'|'+String(x.ts).slice(0,10)]=1});
  return {pv:pv,ev:ev,lv:lv,visits:visits,byPid:byPid,nPv:pv.length,nVisitors:Object.keys(pv.reduce(function(o,x){o[x.vid]=1;return o},{})).length,nVisits:nVisits,
    bounce:nVisits?bounce/nVisits:0,avgDur:durs.length?tot/durs.length:0,visitDur:nVisits?tot/nVisits:0,avgScroll:scr.length?scr.reduce(function(s,x){return s+x.scroll},0)/scr.length:0,
    nConv:conv.length,convRate:nVisits?Object.keys(convV).length/nVisits:0,conv:conv}}
function a2Count(list,fn){var o={};list.forEach(function(x){var k=fn(x);if(k==null||k==='')return;o[k]=(o[k]||0)+1});return Object.keys(o).map(function(k){return [k,o[k]]}).sort(function(a,b){return b[1]-a[1]})}
function a2Fmt(n){return Math.round(n).toLocaleString('nl-BE')}
function a2Dur(s){s=Math.round(s);if(!s)return '0s';var m=Math.floor(s/60),r=s%60;return m?m+'m '+(r<10?'0':'')+r+'s':r+'s'}
function a2Delta(a,b,inv){if(!b&&!a)return '';if(!b)return '<span class="a2d up">nieuw</span>';var p=(a-b)/b*100;var good=inv?p<0:p>0;return '<span class="a2d '+(Math.abs(p)<1?'':good?'up':'down')+'">'+(p>0?'+':'')+Math.round(p)+'%</span>'}
function a2Kpi(label,val,delta,hint){return '<div class="stat a2k"><div class="label">'+label+'</div><div class="val">'+val+'</div><div class="hint">'+(delta||'')+(hint?' <span>'+hint+'</span>':'')+'</div></div>'}
function a2Table(title,head,rows,empty){return '<div class="panelbox a2p"><h3>'+title+'</h3>'+(rows.length?'<div class="a2tw"><table class="a2t"><thead><tr>'+head.map(function(h,i){return '<th'+(i?' class="r"':'')+'>'+h+'</th>'}).join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>':'<div class="hint">'+(empty||'Nog geen gegevens in deze periode.')+'</div>')+'</div>'}
function a2Bars(title,list,total,max){max=max||8;total=total||list.reduce(function(s,x){return s+x[1]},0)||1;var top=list.slice(0,max),mx=top.length?top[0][1]:1;
  return '<div class="panelbox a2p"><h3>'+title+'</h3>'+(top.length?top.map(function(x){return '<div class="a2bar"><div class="a2bl"><span>'+esc(x[0])+'</span><b>'+a2Fmt(x[1])+' <i>'+Math.round(x[1]/total*100)+'%</i></b></div><div class="a2bt"><div style="width:'+Math.max(2,x[1]/mx*100)+'%"></div></div></div>'}).join(''):'<div class="hint">Nog geen gegevens.</div>')+'</div>'}
function a2Chart(cur,days,win){var buckets=[],hourly=days===1,n=hourly?24:days,step=hourly?3600e3:864e5;
  for(var i=0;i<n;i++)buckets.push({t:win[0]+i*step,pv:0,v:{}});
  cur.pv.forEach(function(x){var i=Math.floor((new Date(x.ts).getTime()-win[0])/step);if(buckets[i]){buckets[i].pv++;buckets[i].v[x.vid]=1}});
  var W=1000,H=220,P=28,mx=Math.max(4,Math.max.apply(null,buckets.map(function(b){return b.pv})));mx=Math.ceil(mx/4)*4;
  var X=function(i){return P+(W-2*P)*(n===1?0.5:i/(n-1))},Y=function(v){return H-P-(H-2*P)*v/mx};
  var line=function(f){return buckets.map(function(b,i){return (i?'L':'M')+X(i).toFixed(1)+' '+Y(f(b)).toFixed(1)}).join(' ')};
  var lp=line(function(b){return b.pv}),lv=line(function(b){return Object.keys(b.v).length});
  var area=lp+' L'+X(n-1).toFixed(1)+' '+(H-P)+' L'+X(0).toFixed(1)+' '+(H-P)+' Z';
  var grid='';for(var g=0;g<=4;g++){var y=Y(mx*g/4);grid+='<line x1="'+P+'" x2="'+(W-P)+'" y1="'+y+'" y2="'+y+'" class="a2g"/><text x="'+(P-6)+'" y="'+(y+4)+'" class="a2ax" text-anchor="end">'+Math.round(mx*g/4)+'</text>'}
  var lab='',every=Math.max(1,Math.ceil(n/8));buckets.forEach(function(b,i){if(i%every===0||i===n-1){var d=new Date(b.t);lab+='<text x="'+X(i)+'" y="'+(H-6)+'" class="a2ax" text-anchor="middle">'+(hourly?d.getHours()+'u':d.getDate()+'/'+(d.getMonth()+1))+'</text>'}});
  var hits=buckets.map(function(b,i){var d=new Date(b.t);var lbl=hourly?d.getHours()+':00':d.toLocaleDateString('nl-BE',{weekday:'short',day:'numeric',month:'short'});return '<rect x="'+(X(i)-(W-2*P)/n/2)+'" y="'+P+'" width="'+((W-2*P)/n)+'" height="'+(H-2*P)+'" fill="transparent" data-t="'+lbl+'" data-pv="'+b.pv+'" data-v="'+Object.keys(b.v).length+'" data-x="'+X(i)+'"/>'}).join('');
  return '<div class="a2chart" onmousemove="a2Tip(event)" onmouseleave="a2Tip()"><svg viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none"><defs><linearGradient id="a2gr" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ff2a86" stop-opacity=".35"/><stop offset="1" stop-color="#ff2a86" stop-opacity="0"/></linearGradient><linearGradient id="a2ln" x1="0" x2="1"><stop offset="0" stop-color="#ff8a2b"/><stop offset="1" stop-color="#ff2a86"/></linearGradient></defs>'+grid+'<path d="'+area+'" fill="url(#a2gr)"/><path d="'+lp+'" fill="none" stroke="url(#a2ln)" stroke-width="2.5" vector-effect="non-scaling-stroke"/><path d="'+lv+'" fill="none" stroke="#f6f2f5" stroke-opacity=".55" stroke-width="1.6" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>'+lab+'<line class="a2cur" x1="0" x2="0" y1="'+P+'" y2="'+(H-P)+'" style="display:none"/>'+hits+'</svg><div class="a2tip" style="display:none"></div><div class="a2leg"><span><i style="background:linear-gradient(90deg,#ff8a2b,#ff2a86)"></i>Paginaweergaven</span><span><i class="dash"></i>Bezoekers</span></div></div>'}
function a2Tip(e){var box=document.querySelector('.a2chart');if(!box)return;var tip=box.querySelector('.a2tip'),cur=box.querySelector('.a2cur');if(!e||!e.target||!e.target.dataset||e.target.dataset.t==null){tip.style.display='none';cur.style.display='none';return}
  var d=e.target.dataset;tip.innerHTML='<b>'+d.t+'</b><br>'+d.pv+' weergaven · '+d.v+' bezoekers';tip.style.display='block';var r=box.getBoundingClientRect();var x=e.clientX-r.left;tip.style.left=Math.min(r.width-170,Math.max(0,x+12))+'px';tip.style.top='8px';cur.setAttribute('x1',d.x);cur.setAttribute('x2',d.x);cur.style.display=''}
function a2Heat(cur){var g=[];for(var d=0;d<7;d++){g.push([]);for(var h=0;h<24;h++)g[d].push(0)}cur.pv.forEach(function(x){var t=new Date(x.ts);g[(t.getDay()+6)%7][t.getHours()]++});var mx=Math.max.apply(null,g.map(function(r){return Math.max.apply(null,r)}).concat([1]));
  var dn=['ma','di','wo','do','vr','za','zo'];return '<div class="panelbox a2p"><h3>Wanneer bezoeken ze je site</h3><div class="a2heat">'+g.map(function(r,d){return '<div class="a2hr"><span>'+dn[d]+'</span>'+r.map(function(v,h){return '<i title="'+dn[d]+' '+h+'u: '+v+' weergaven" style="opacity:'+(v?0.15+0.85*v/mx:0.06)+'"></i>'}).join('')+'</div>'}).join('')+'<div class="a2hr a2hx"><span></span>'+[0,3,6,9,12,15,18,21].map(function(h){return '<em style="grid-column:span 3">'+h+'u</em>'}).join('')+'</div></div></div>'}
function a2Csv(){var rows=A2.rows||[];var h=['ts','host','type','path','title','ref','utm_source','utm_campaign','device','browser','os','lang','sw','ev','label','dur','scroll'];var esc2=function(v){v=v==null?'':String(v);return /[",\n;]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
  var csv=h.join(';')+'\n'+rows.filter(function(x){return A2.host==='*'||x.host===A2.host}).map(function(x){return h.map(function(k){return esc2(x[k])}).join(';')}).join('\n');var a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['﻿'+csv],{type:'text/csv'}));a.download='statistieken-'+(A2.host==='*'?'alle':A2.host)+'.csv';a.click()}
async function rAnalytics(){
  main().innerHTML='<div class="topbar"><div><h2>Websitestatistieken</h2><div class="sub">Laden…</div></div></div><div class="panelbox"><div class="a2skel"></div></div>';
  await a2Load();if(VIEW!=='analytics')return;var rows=A2.rows||[];
  var hosts=a2Count(rows.filter(function(x){return (x.type||'pageview')==='pageview'}),function(x){return x.host}).map(function(x){return x[0]});
  if(hosts.indexOf('marleo.tech')<0)hosts.unshift('marleo.tech');if(A2.host!=='*'&&hosts.indexOf(A2.host)<0)A2.host=hosts[0];
  var win=a2Win(A2.days,0),pw=a2Win(A2.days,1),cur=a2Agg(a2Filter(rows,A2.host,win)),prev=a2Agg(a2Filter(rows,A2.host,pw));
  var live=a2Filter(rows,A2.host,[Date.now()-30*60e3,Date.now()+60e3]).filter(function(x){return (x.type||'pageview')==='pageview'});var liveN=Object.keys(live.reduce(function(o,x){o[x.vid]=1;return o},{})).length;
  var per=[[1,'Vandaag'],[7,'7 dagen'],[30,'30 dagen'],[90,'90 dagen']];
  var pages={};cur.pv.forEach(function(x){var p=pages[x.path]||(pages[x.path]={v:0,u:{},t:x.title||'',d:0,dn:0,s:0,sn:0,c:0});p.v++;p.u[x.vid]=1;if(!p.t&&x.title)p.t=x.title});
  cur.lv.forEach(function(x){var p=pages[x.path];if(!p)return;if(x.dur>0){p.d+=x.dur;p.dn++}if(x.scroll!=null){p.s+=x.scroll;p.sn++}});cur.conv.forEach(function(x){if(pages[x.path])pages[x.path].c++});
  var pageRows=Object.keys(pages).sort(function(a,b){return pages[b].v-pages[a].v}).slice(0,15).map(function(k){var p=pages[k];return '<tr><td><div class="a2path">'+esc(k)+'</div><div class="hint" style="margin:0">'+esc((p.t||'').slice(0,70))+'</div></td><td class="r">'+a2Fmt(p.v)+'</td><td class="r">'+Object.keys(p.u).length+'</td><td class="r">'+(p.dn?a2Dur(p.d/p.dn):'–')+'</td><td class="r">'+(p.sn?Math.round(p.s/p.sn)+'%':'–')+'</td><td class="r">'+(p.c||'–')+'</td></tr>'});
  var entry={},exit={};Object.keys(cur.visits).forEach(function(k){var l=cur.visits[k].slice().sort(function(a,b){return new Date(a.ts)-new Date(b.ts)});entry[l[0].path]=(entry[l[0].path]||0)+1;exit[l[l.length-1].path]=(exit[l[l.length-1].path]||0)+1});
  var toL=function(o){return Object.keys(o).map(function(k){return [k,o[k]]}).sort(function(a,b){return b[1]-a[1]})};
  var visitSrc={};Object.keys(cur.visits).forEach(function(k){var f=cur.visits[k].slice().sort(function(a,b){return new Date(a.ts)-new Date(b.ts)})[0];var s=a2Src(f);visitSrc[s]=(visitSrc[s]||0)+1});
  var convBy=a2Count(cur.conv,function(x){return A2CONV[x.ev]}),convLab=a2Count(cur.conv,function(x){return A2CONV[x.ev]+': '+(x.label||'').slice(0,40)});
  var camps=a2Count(cur.pv.filter(function(x){return x.utm_campaign||x.utm_source}),function(x){return [x.utm_source||'?',x.utm_medium,x.utm_campaign].filter(Boolean).join(' / ')});
  var sw=a2Count(cur.pv.filter(function(x){return x.sw}),function(x){return x.sw<480?'Gsm (<480px)':x.sw<1024?'Tablet (480–1023px)':x.sw<1600?'Laptop (1024–1599px)':x.sw<2560?'Groot scherm (1600–2559px)':'4K / ultrabreed (2560px+)'});
  var langs=a2Count(cur.pv,function(x){return x.lang?x.lang.slice(0,2).toUpperCase():null});
  var recent=cur.pv.slice(0,25).map(function(x){var m=Math.round((Date.now()-new Date(x.ts))/60000);var ago=m<1?'net nu':m<60?m+' min':m<1440?Math.round(m/60)+' u':Math.round(m/1440)+' d';return '<tr><td>'+ago+'</td><td><span class="a2path">'+esc(x.path)+'</span></td><td>'+esc(a2Src(x))+'</td><td>'+esc([x.device,x.browser,x.os].filter(Boolean).join(' · '))+'</td>'+(A2.host==='*'?'<td>'+esc(x.host)+'</td>':'')+'</tr>'});
  var siteRows=hosts.map(function(h){var c=a2Agg(a2Filter(rows,h,win)),p=a2Agg(a2Filter(rows,h,pw));return '<tr class="a2click" onclick="A2.host=\''+esc(h)+'\';rAnalytics()"><td><b>'+esc(h)+'</b></td><td class="r">'+c.nVisitors+' '+a2Delta(c.nVisitors,p.nVisitors)+'</td><td class="r">'+a2Fmt(c.nPv)+'</td><td class="r">'+(c.nVisits?Math.round(c.bounce*100)+'%':'–')+'</td><td class="r">'+c.nConv+'</td></tr>'});
  var empty=!cur.nPv;
  main().innerHTML='<div class="topbar"><div><h2>Websitestatistieken</h2><div class="sub"><span class="a2live"><i></i>'+liveN+' nu op de site</span> · cookieloos, geen IP-adressen bewaard</div></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn subtle" onclick="a2Csv()">Exporteer CSV</button><button class="btn subtle" onclick="a2Load(true).then(rAnalytics)">Vernieuwen</button><button class="btn subtle" onclick="anSnippetShow()">Tracking-code</button></div></div>'+
  '<div class="a2bar0"><select onchange="A2.host=this.value;rAnalytics()"><option value="*"'+(A2.host==='*'?' selected':'')+'>Alle websites</option>'+hosts.map(function(h){return '<option'+(h===A2.host?' selected':'')+'>'+esc(h)+'</option>'}).join('')+'</select><div class="tabs" style="margin:0">'+per.map(function(p){return '<button class="tab'+(A2.days===p[0]?' active':'')+'" onclick="A2.days='+p[0]+';rAnalytics()">'+p[1]+'</button>'}).join('')+'</div><span class="hint" style="margin:0">vergeleken met de vorige '+(A2.days===1?'dag':A2.days+' dagen')+'</span></div>'+
  '<div class="stats a2stats">'+a2Kpi('Bezoekers',a2Fmt(cur.nVisitors),a2Delta(cur.nVisitors,prev.nVisitors))+a2Kpi('Paginaweergaven',a2Fmt(cur.nPv),a2Delta(cur.nPv,prev.nPv))+a2Kpi('Pagina’s per bezoek',cur.nVisits?(cur.nPv/cur.nVisits).toFixed(1).replace('.',','):'0',a2Delta(cur.nVisits?cur.nPv/cur.nVisits:0,prev.nVisits?prev.nPv/prev.nVisits:0))+a2Kpi('Gem. bezoekduur',a2Dur(cur.visitDur),a2Delta(cur.visitDur,prev.visitDur))+
   a2Kpi('Bouncepercentage',cur.nVisits?Math.round(cur.bounce*100)+'%':'–',a2Delta(cur.bounce,prev.bounce,true),'1 pagina en weg')+a2Kpi('Scrolldiepte',cur.avgScroll?Math.round(cur.avgScroll)+'%':'–',a2Delta(cur.avgScroll,prev.avgScroll))+a2Kpi('Acties',a2Fmt(cur.nConv),a2Delta(cur.nConv,prev.nConv),'bellen, mail, WhatsApp, formulier')+a2Kpi('Conversie',cur.nVisits?(cur.convRate*100).toFixed(1).replace('.',',')+'%':'–',a2Delta(cur.convRate,prev.convRate),'bezoeken met een actie')+'</div>'+
  (empty?'<div class="panelbox"><div class="empty">Nog geen bezoekers in deze periode voor '+esc(A2.host==='*'?'je websites':A2.host)+'. marleo.tech wordt vanaf nu gemeten; de eerste cijfers verschijnen binnen enkele minuten na een bezoek.</div></div>':'')+
  '<div class="panelbox a2p"><h3>Verloop</h3>'+a2Chart(cur,A2.days,win)+'</div>'+
  '<div class="a2grid">'+a2Bars('Waar komen bezoekers vandaan',toL(visitSrc),cur.nVisits)+a2Bars('Acties op de site',convBy,cur.nConv)+'</div>'+
  a2Table('Pagina’s',['Pagina','Weergaven','Bezoekers','Gem. tijd','Scroll','Acties'],pageRows)+
  '<div class="a2grid">'+a2Bars('Instappagina’s',toL(entry),cur.nVisits)+a2Bars('Uitstappagina’s',toL(exit),cur.nVisits)+'</div>'+
  '<div class="a2grid3">'+a2Bars('Toestel',a2Count(cur.pv,function(x){return x.device?x.device.charAt(0).toUpperCase()+x.device.slice(1):null}),cur.nPv,4)+a2Bars('Browser',a2Count(cur.pv,function(x){return x.browser}),null,6)+a2Bars('Besturingssysteem',a2Count(cur.pv,function(x){return x.os}),null,6)+'</div>'+
  (function(){var lands=a2Count(cur.pv,function(x){return x.country});return lands.length?'<div class="a2grid3">'+a2Bars('Schermgrootte',sw,null,5)+a2Bars('Taal van de browser',langs,null,6)+a2Bars('Land',lands,null,6)+'</div>':'<div class="a2grid">'+a2Bars('Schermgrootte',sw,null,5)+a2Bars('Taal van de browser',langs,null,6)+'</div>'})()+
  a2Heat(cur)+
  '<div class="a2grid">'+a2Bars('Campagnes (utm-links)',camps,null,8)+a2Bars('Op welke knoppen geklikt',convLab,null,8)+'</div>'+
  a2Table('Laatste bezoeken',['Wanneer','Pagina','Bron','Toestel'].concat(A2.host==='*'?['Site']:[]),recent)+
  (hosts.length>1?a2Table('Per website',['Website','Bezoekers','Weergaven','Bounce','Acties'],siteRows):'')+
  '<div class="hint" style="margin-top:6px">Tip: gebruik in je Instagram-bio of mails links zoals <code>marleo.tech/?utm_source=instagram&amp;utm_campaign=bio</code>, dan zie je hier precies welke post of mail bezoekers oplevert.</div>';
}
(function(){var i=MENU_ADMIN.findIndex(function(m){return m[0]==='analytics'});if(i>=0)MENU_ADMIN[i][1]='Websitestatistieken'})();
