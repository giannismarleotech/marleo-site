/* One owner-only inbox. Read state is local to this device. Looking at an item
   never completes an action, changes a task, runs an agent or sends a message. */
const owner='77f6201e-8836-46b8-9c7a-0c118c4db61e';
const allowed=()=>window.CLOUD?.uid===owner && window.SESSION?.role==='admin';
const byId=id=>document.getElementById(id);
const clock=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Brussels',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const dayLabel=d=>d?.slice(0,10).split('-').reverse().join('/');
const real=r=>r&&!r.dry_run&&!r.is_test&&!r.detail?.dry_run&&!/^(?:test|dry.run|demo|local)[-_:]/i.test(String(r.id));
const key='hq:alerts:v2:'+owner;
let memory={},started=false,panel,showMore=24,notices=[],teamRequest,officeRequest;
let reviews=[],actions=[],agents=[],failed=new Set(),lastCheck=0,painted='',resumeAt=0;
function load(){
 try{memory=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{}
}
function remember(keys){
 load();
 const now=Date.now();
 for(const k of keys)memory[k]=now;
 const entries=Object.entries(memory).filter(([,at])=>now-at<120*86400000).sort((a,b)=>b[1]-a[1]);
 memory=Object.fromEntries(entries.slice(0,4500));
 try{localStorage.setItem(key,JSON.stringify(memory))}catch{}
}
function node(tag,text,cls){
 const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;
}
function button(text,run,cls){
 const b=node('button',text,cls);b.type='button';b.onclick=run;return b;
}
function timeout(promise){
 let timer;
 return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Statuscontrole duurt te lang.')),12000)})]).finally(()=>clearTimeout(timer));
}
function team(){
 if(!allowed())return Promise.reject(Error('Geen actieve sessie.'));
 if(teamRequest)return teamRequest;
 teamRequest=timeout(window.sb.functions.invoke('hq-team',{body:{action:'status'}})).then(r=>{
  if(!allowed()||r.error||!r.data?.ok)throw Error('Teamstatus niet beschikbaar.');
  const d=r.data;
  d.items=(d.items||[]).filter(real);
  d.agents=d.agents||[];d.operations=d.operations||{};d.monitor=d.monitor||[];
  reviews=d.items.filter(i=>['review','failed','uncertain'].includes(i.status));
  failed.delete('team');return r;
 }).catch(e=>{failed.add('team');throw e}).finally(()=>{teamRequest=null;check()});
 return teamRequest;
}
function office(){
 if(!allowed()||document.hidden||!window.sb||!navigator.onLine)return;
 if(officeRequest)return officeRequest;
 const read=(table,columns)=>window.sb.from(table).select(columns).eq('user_id',owner);
 officeRequest=Promise.allSettled([
  timeout(read('hq_office_actions','id,agent,title,priority,created_at').eq('resolved',false).order('priority').order('created_at',{ascending:false}).limit(1000)),
  timeout(read('hq_office_agents','id,status,last_started,last_finished,next_run,cadence_minutes'))
 ]).then(res=>{
  if(!allowed())return;
  res.forEach(({value},i)=>{
   const source=i?'agents':'acties';
   if(!Array.isArray(value?.data)||value.error){failed.add(source);return}
   failed.delete(source);
   if(i)agents=value.data.filter(real);else actions=value.data.filter(real);
  });
  lastCheck=Date.now();check();
 }).finally(()=>{officeRequest=null});
 return officeRequest;
}
function officeUpdate(data){
 if(!allowed())return;
 if(data.actions){actions=data.actions.filter(r=>!r.resolved&&real(r));failed.delete('acties')}
 if(data.extra){agents=data.extra.filter(real);failed.delete('agents')}
 if(data.extraError)failed.add('acties');
 check();
}
function rows(){
 const data=window.DATA||{},list=new Map();
 const [today,time]=clock.format(new Date()).split(' '),at=Date.parse(today+'T'+time+':00Z');
 const lead=Number(data.settings?.notifLead)||30;
 function add(id,title,hint,priority,run,when='',appointment=false){
  if(!list.has(id))list.set(id,{id,title,hint,priority,run,when,appointment});
 }
 for(const a of data.appointments||[]){
  if(!a?.id||a.cancelled||['geannuleerd','cancelled'].includes(a.status))continue;
  const delta=(Date.parse(a.date+'T'+(a.time||'').slice(0,5)+':00Z')-at)/60000;
  if(!(delta<=lead&&delta>-Math.max(60,a.dur||0)))continue;
  add('appt:'+a.id+':'+a.date+':'+a.time,a.title||'Afspraak','Agenda · '+(delta<0?'begonnen om ':a.date>today?'morgen ':'vandaag ')+a.time,0,()=>window.mAppt(a.id),a.date+a.time,delta>=0);
 }
 for(const task of data.tasks||[]){
  if(!task?.id||task.done||task.status==='klaar'||!task.due||task.due>today)continue;
  add('task:'+task.id+':'+task.due+':'+(task.due<today?'late':'due'),task.title||'Taak','Taken · '+(task.due<today?'te laat sinds '+dayLabel(task.due):'vandaag'),task.prio==='hoog'?1:3,()=>window.mTaskEdit(task.id),task.due);
 }
 for(const d of data.deals||[]){
  if(d?.webId&&d.stage==='nieuw')add('web'+d.webId,d.naam||'Nieuwe aanvraag','Aanvraag via de website',1,()=>window.vDeal(d.id));
 }
 if(typeof window.hqLedger==='function'){
  for(const r of window.hqLedger.issued({invoices:data.invoices})){
   if(r.status!=='vervallen'&&!(r.status==='openstaand'&&r.due===today))continue;
   add('bill:'+r.id+':'+r.due+':'+r.status,'Factuur '+r.ref,'Facturen · '+(r.due===today?'vervalt vandaag':'vervallen op '+dayLabel(r.due)),2,()=>window.vInvoice(r.id),r.due);
  }
 }
 if(window.HQBilling){
  for(const iv of data.invoices||[]){
   if(!iv?.id||iv.type==='offerte')continue;
   if(iv.mailPending&&window.HQBilling.state(iv).key==='send')
    add('dispatch:'+iv.id+':'+iv.ref,iv.ref+' · Mail voorbereiden','Facturatie · nog te versturen',2,()=>window.vInvoice(iv.id),iv.date);
  }
  if((data.invoices||[]).some(iv=>iv.deliveryReady)){
   for(const row of window.hqBillingPlan?.()||[]){
    if(row.ignored||row.review||!row.invoice.deliveryReady)continue;
    add('delivery:'+row.invoice.id,'Eindfactuur · '+window.custName(row.invoice.customerId),'Project klaar · factuur afronden en mailen',2,()=>window.go('invoices'));
   }
  }
 }
 for(const a of actions){
  add('office:'+a.id,a.title||'Agentactie','Agents · '+(a.priority===1?'dringend':a.priority===3?'idee':'actie')+(a.created_at?' · '+dayLabel(a.created_at):''),a.priority===1?1:4,()=>target({action:a.id,agent:a.agent}),a.created_at);
 }
 for(const i of reviews){
  const review=i.status==='review';
  add('team:'+i.id+':'+i.status,i.title||i.subject||'Agentresultaat',review?'Agents · te beoordelen':'Agents · controle nodig',review?4:1,()=>target({review:i.id}),i.created_at);
 }
 for(const a of agents){
  const when=a.last_started||a.last_finished;
  const stuck=a.status==='running'&&!(Date.now()-Date.parse(a.last_started)<1800000);
  const late=a.status==='done'&&a.cadence_minutes&&Date.now()-Date.parse(a.next_run)>300000;
  if(a.status!=='error'&&!stuck&&!late)continue;
  add('agent:'+a.id+':'+when,'Agent · '+a.id,stuck||late?'Geen recente bevestiging':'Laatste uitvoering mislukt',1,()=>target({agent:a.id}));
 }
 for(const a of window.AGI||[])if(real(a))add('ag'+a.id,a.title||'Agentmelding','Agents · inkomend',4,()=>window.mAgents(),a.created_at);
 return [...list.values()].sort((a,b)=>a.priority-b.priority||String(a.when).localeCompare(String(b.when))*(a.priority===4?-1:1));
}
function target(detail){
 if(!byId('agent-office')||window.VIEW!=='agentcenter')window.go('agentcenter');
 const p=document.querySelector('.ac-page');
 if(!p)return;
 p.alertTarget=detail;
 p.tryTarget?.();
}
function check(){
 if(!allowed()||!started){if(panel?.open)panel.close();return}
 load();
 notices=rows();
 const unread=notices.filter(i=>!memory['read:'+i.id]);
 const n=unread.length;
 for(const el of document.querySelectorAll('.hq-alert-trigger')){
  const label=n?'Meldingen, '+n+' ongelezen':'Meldingen';
  if(el.getAttribute('aria-label')!==label){
   el.setAttribute('aria-label',label);el.title=label;
   el.dataset.count=n>99?'99+':n?String(n):'';
  }
 }
 if(panel?.open)render();
 const fresh=unread.filter(r=>!memory['seen:'+r.id]);
 if(!fresh.length)return;
 if(document.hidden){
  if(window.Notification?.permission==='granted'&&pushHere()){
   for(const a of fresh.filter(r=>r.appointment))systemAlert(a);
  }
  return;
 }
 if(panel?.open||byId('mBackdrop')?.classList.contains('open'))return;
 // One quiet digest on return, even after several missed events.
 remember(fresh.map(r=>'seen:'+r.id));
 const notice=byId('hq-alert-notice');
 notice.textContent=fresh.length===1?fresh[0].hint+' · '+fresh[0].title:fresh.length+' nieuwe meldingen · Open de bel';
 notice.hidden=window.VIEW!=='studio'&&window.VIEW!=='dashboard';
 clearTimeout(notice.timer);notice.timer=setTimeout(()=>notice.hidden=true,4200);
}
const sending=new Set();
async function systemAlert(a){
 if(sending.has(a.id))return;
 sending.add(a.id);
 try{
  const reg=await navigator.serviceWorker?.getRegistration('./');
  if(!reg?.showNotification||!allowed()||!document.hidden)return;
  load();if(memory['seen:'+a.id])return;
  await reg.showNotification('Marleo HQ · Afspraak',{body:a.hint,tag:'hq-'+a.id,icon:'./mark-192.png?v=20261228-live3-d186a087cb',data:{url:new URL('./?view=agenda',location.href).href}});
  remember(['seen:'+a.id]);
 }catch{/* The inbox remains accessible without push permission. */}
 finally{sending.delete(a.id)}
}
function open(){
 if(!allowed())return;
 byId('hq-alert-notice').hidden=true;
 showMore=24;painted='';
 if(!panel.open)panel.showModal();
 check();
 if(Date.now()-lastCheck>10000)office();
}
function render(){
 const list=byId('hq-alert-list'), unread=notices.filter(i=>!memory['read:'+i.id]);
 const view=notices.slice().sort((a,b)=>Number(!!memory['read:'+a.id])-Number(!!memory['read:'+b.id]));
 const state=JSON.stringify([view.map(i=>[i.id,i.title,i.hint]),unread.length,showMore]);
 byId('hq-alert-state').textContent=!navigator.onLine?'Offline · laatst bekende gegevens':failed.size?'Niet alle agentgegevens zijn actueel.':!lastCheck?'Agentmeldingen ophalen…':unread.length+' ongelezen op dit toestel';
 byId('hq-alert-read').disabled=!unread.length;
 if(state===painted)return;
 painted=state;
 const focused=document.activeElement?.dataset.notice;
 list.replaceChildren();
 for(const row of view.slice(0,showMore)){
  const b=button('',()=>{
   if(!allowed())return;
   const source=rows().find(x=>x.id===row.id);
   if(!source){check();return}
   remember(['read:'+row.id,'seen:'+row.id]);panel.close();check();source.run();
  });
  b.dataset.notice=row.id;b.dataset.read=String(!!memory['read:'+row.id]);
  b.append(node('small',row.hint),node('strong',row.title));list.append(b);
  if(focused===row.id)b.focus({preventScroll:true});
 }
 if(!notices.length)list.append(node('p','Geen open meldingen.'));
 if(view.length>showMore)list.append(button('Meer tonen ('+(view.length-showMore)+')',()=>{showMore+=30;render()}));
}
function setup(){
 const style=node('style');
 style.textContent=`
 @layer paper{
 @media(min-width:861px){body.pp-ready #sidebar .brand .pp-word{font-size:19px!important;gap:6px!important}}
 @media(min-width:861px) and (max-width:1180px){body.pp-ready #sidebar .brand .pp-word{font-size:16px!important;gap:4px!important}}
 body.pp-ready #sidebar #hq-alert-bell,body.pp-ready #st-workspacebar #hq-alert-mobile{display:flex!important;position:relative!important;align-items:center!important;justify-content:center!important;overflow:visible!important;width:40px!important;height:40px!important;flex:none!important;cursor:pointer!important}
 body.pp-ready #st-workspacebar #hq-alert-mobile{margin-left:auto!important}
 body.pp-ready #st-workspacebar .pp-word{margin-left:10px!important}
 .hq-alert-trigger:not([data-count=""])[data-count]::after{content:attr(data-count)!important;position:absolute!important;top:-1px!important;right:-3px!important;display:grid!important;place-items:center!important;min-width:17px!important;height:17px!important;padding:0 3px!important;color:white!important;-webkit-text-fill-color:white!important;border-radius:20px!important;background:#b72058!important;font:650 10px/1 system-ui!important}
 @media(max-width:860px){body.pp-ready #sidebar #hq-alert-bell{display:none!important}}
 }
 #hq-alert-dialog{position:fixed;inset:0;margin:auto;padding:0;width:min(460px,calc(100vw - 24px));max-width:100%;border:1px solid #ddd;border-radius:18px;background:white;color:#181818;box-shadow:0 12px 70px #0002;font:14px/1.45 MarleoInter,system-ui,sans-serif}
 #hq-alert-dialog[open]{display:flex;flex-direction:column;max-height:min(730px,84dvh)}
 #hq-alert-dialog::backdrop{background:#0005}
 #hq-alert-dialog :is(header,footer){display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 20px;flex-shrink:0;flex-wrap:wrap}
 #hq-alert-dialog h2{margin:0;font:650 21px/1.3 MarleoInter,system-ui,sans-serif}
 #hq-alert-dialog button,#hq-alert-notice{border:none;background:none;cursor:pointer;font:550 14px/1.4 MarleoInter,system-ui,sans-serif;color:#171717;-webkit-text-fill-color:currentColor;padding:10px;box-shadow:none;border-radius:8px;min-height:42px}
 #hq-alert-dialog button:disabled{opacity:.5;cursor:default}
 #hq-alert-dialog button:hover{background:#f6f6f6}
 #hq-alert-list{overflow:auto;overscroll-behavior:contain;border-block:1px solid #eee;min-height:68px}
 #hq-alert-list button{display:grid;position:relative;width:100%;text-align:left;padding:14px 28px 14px 35px;gap:3px;white-space:normal;overflow-wrap:anywhere;border-bottom:1px solid #f1f1f1;border-radius:0}
 #hq-alert-list p{padding:10px 24px}
 #hq-alert-list [data-read=false]::before{content:'';position:absolute;left:15px;top:19px;width:8px;height:8px;border-radius:50%;background:#c52662}
 #hq-alert-dialog small{font-size:12px;color:#666;font-weight:450}
 #hq-alert-dialog strong{font-size:14px;font-weight:610}
 #hq-alert-notice:not([hidden]){display:block;pointer-events:auto;position:fixed;z-index:96;bottom:calc(26px + env(safe-area-inset-bottom));right:88px;max-width:min(360px,calc(100vw - 104px));padding:14px 20px;background:#171717;color:white;box-shadow:0 5px 16px #0001;overflow-wrap:anywhere}
 #hq-alert-notice[hidden]{display:none!important}
 @media(max-width:860px){#hq-alert-notice{right:16px!important;max-width:calc(100vw - 32px)!important;bottom:calc(94px + env(safe-area-inset-bottom))!important}}
 `;
 document.head.append(style);
 panel=node('dialog');panel.id='hq-alert-dialog';panel.setAttribute('aria-labelledby','hq-alert-title');
 panel.innerHTML='<header><div><h2 id="hq-alert-title">Meldingen</h2><small id="hq-alert-state" role="status"></small></div></header><div id="hq-alert-list"></div><footer></footer>';
 panel.querySelector('header').append(button('Sluiten',()=>panel.close()));
 const all=button('Alles als gelezen',()=>{remember(notices.flatMap(i=>['read:'+i.id,'seen:'+i.id]));check()});
 all.id='hq-alert-read';
 panel.querySelector('footer').append(all,button('Instellingen',()=>{panel.close();window.go('settings');requestAnimationFrame(()=>byId('pushstatus')?.closest('.panelbox')?.scrollIntoView())}));
 panel.onclick=e=>{if(e.target===panel)panel.close()};
 panel.onclose=()=>{remember(notices.map(i=>'seen:'+i.id));check()};
 const notice=button('',open);notice.id='hq-alert-notice';notice.setAttribute('aria-live','polite');notice.hidden=true;
 document.body.append(panel,notice);
 document.addEventListener('pointerdown',e=>{if(!notice.contains(e.target))notice.hidden=true;},true);
 document.addEventListener('scroll',()=>notice.hidden=true,{passive:true,capture:true});
 window.addEventListener('storage',e=>{if(e.key===key)check()});
 function resume(){
  if(!allowed()||document.hidden||Date.now()-resumeAt<1200)return;
  resumeAt=Date.now();check();office();
  window.dispatchEvent(new Event('hq-alert-resume'));
 }
 document.addEventListener('visibilitychange',resume);
 window.addEventListener('online',resume);
 window.addEventListener('offline',check);
 window.addEventListener('pageshow',e=>{if(e.persisted)resume()});
 window.addEventListener('focus',resume);
 setInterval(()=>{if(!allowed())return;check();if(!document.hidden&&Date.now()-lastCheck>=30000&&window.VIEW!=='agentcenter')office()},15000);
}
function mount(){
 if(!allowed())return;
 if(started&&window.VIEW!=='studio'&&window.VIEW!=='dashboard')byId('hq-alert-notice').hidden=true;
 if(!started){started=true;setup();office()}
 for(const [id,parent,before] of [['hq-alert-bell',document.querySelector('#sidebar .brand')],['hq-alert-mobile',byId('st-workspacebar'),document.querySelector('#st-workspacebar .pp-search')]]){
  if(!parent||byId(id))continue;
  const b=button('',open,'hq-alert-trigger');b.id=id;b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-controls',panel.id);
  b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 20a2 2 0 0 0 4 0"/></svg>';
  parent.insertBefore(b,before||null);
 }
 check();
}
window.MarleoAlerts={mount,check,team,officeUpdate,timeout,real,open};
for(const [name,fn] of Object.entries({startTaskPopups:mount,initNotifs:mount,checkNotifs:check,checkTaskPopups:check,notifShow:()=>queueMicrotask(check)})){
 const prior=window[name];
 window[name]=function(){return allowed()?fn(...arguments):prior?.apply(this,arguments)};
}
if(byId('appView')?.classList.contains('active'))mount();

// Settings reflect this browser's subscription and the owner's stored endpoint.
// Changing a device never sends a test, changes other devices or saves all settings.
let pushBusy=false,pushReading=0;
function pushHere(){
 try{return localStorage.getItem(key+':push')!=='off'}catch{return true}
}
async function browserSubscription(){
 const reg=await navigator.serviceWorker.getRegistration('./');
 return reg?.pushManager?.getSubscription();
}
async function pushStatus(){
 const el=byId('pushstatus');
 if(!el||!allowed())return;
 const seq=++pushReading;
 const hint=el.previousElementSibling;
 if(hint?.classList.contains('hint'))hint.textContent='Je meldingen staan altijd onder de bel. Schakel per toestel ook systeemmeldingen in.';
 if(window.isIOS()&&!window.isStandalone()){
  el.textContent='Open deze app via het beginscherm van je iPhone of iPad. Kies eerst in Safari ‘Delen’ en ‘Zet op beginscherm’.';
  return;
 }
 if(!window.pushSupported()){el.textContent='Deze browser ondersteunt geen systeemmeldingen.';return}
 if(pushBusy){el.textContent='Toestel bijwerken…';return}
 el.textContent='Toestel controleren…';
 try{
  const [sub,r]=await timeout(Promise.all([browserSubscription(),window.sb.from('push_subscriptions').select('endpoint,device,last_ok').eq('user_id',owner)]));
  if(!el.isConnected||!allowed()||seq!==pushReading)return;
  if(r.error||!Array.isArray(r.data))throw Error();
  const linked=sub&&r.data.some(d=>d.endpoint===sub.endpoint);
  const denied=Notification.permission==='denied';
  const active=linked&&Notification.permission==='granted';
  const status=denied?'Meldingen zijn geblokkeerd in je browserinstellingen.':active?'Dit toestel is geregistreerd.':sub?'De koppeling met dit toestel is onvolledig.':'Op dit toestel uitgeschakeld.';
  const group=node('div');
  group.style.cssText='display:flex;gap:8px;flex-wrap:wrap;margin-top:8px';
  el.replaceChildren(node('strong',status),group);
  for(const d of r.data)group.append(node('span',(d.device||'Toestel')+(sub?.endpoint===d.endpoint?' · hier':''),'pill'));
  if(!active&&!denied)group.append(button(sub?'Koppeling herstellen':'Meldingen inschakelen',()=>setPush(true),'btn sm'));
  if(active)group.append(button('Stuur dagoverzicht nu',async e=>{
   const b=e.currentTarget;b.disabled=true;
   try{if(allowed())await timeout(window.pushDigestNow())}
   catch{window.toast('Verzending niet bevestigd.',true)}
   finally{b.disabled=false}
  },'btn sm subtle'));
  if(sub)group.append(button('Uitzetten hier',()=>setPush(false),'btn sm subtle'));
 }catch{
  if(!el.isConnected||seq!==pushReading)return;
  el.replaceChildren(node('p','De koppeling kon niet worden gecontroleerd.'),button('Opnieuw controleren',pushStatus,'btn sm subtle'));
 }
}
async function setPush(on){
 if(pushBusy||!allowed()||!window.pushSupported())return;
 pushBusy=true;pushStatus();
 try{
  if(on){
   if(await Notification.requestPermission()!=='granted')return;
   const reg=await timeout(window.pushRegisterSW());
   const sub=await timeout(reg.pushManager.getSubscription())||await timeout(reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:window.b64ToU8(window.VAPID_PUBLIC)}));
   if(!allowed())return;
   const {endpoint,keys}=sub.toJSON();
   const device=window.isIOS()?'iPhone':/Android/.test(navigator.userAgent)?'Android':'Computer';
   const r=await timeout(window.sb.from('push_subscriptions').upsert({user_id:owner,endpoint,p256dh:keys.p256dh,auth:keys.auth,device},{onConflict:'endpoint'}));
   if(r.error)throw Error();
  }else{
   const sub=await timeout(browserSubscription());
   if(!allowed())return;
   if(sub){
    const r=await timeout(window.sb.from('push_subscriptions').delete().eq('user_id',owner).eq('endpoint',sub.endpoint));
    if(r.error||!await timeout(sub.unsubscribe()))throw Error();
   }
  }
  try{localStorage.setItem(key+':push',on?'on':'off')}catch{}
 }catch{window.toast('Toestel niet bijgewerkt. Controleer je verbinding en probeer opnieuw.',true)}
 finally{pushBusy=false;pushStatus()}
}
for(const [name,fn] of Object.entries({pushEnable:()=>setPush(true),pushDisable:()=>setPush(false),pushStatusHtml:pushStatus})){
 const prior=window[name];
 window[name]=function(){return allowed()?fn():prior?.apply(this,arguments)};
}
window.addEventListener('hq-alert-resume',pushStatus);
if(byId('pushstatus'))pushStatus();

// Service-worker clicks should respect the same routing and editing state as
// an ordinary click. If the tab is busy, the worker can open a fresh one.
const pushViews=new Set(('studio tasks agenda communication invoices quotes expenses reports goals customers pipeline websites monitor workbench agentcenter bank vat catalog webhub agents websiteleads leadfinder n8nimports stats aanvragen newco outreach social whatsapp mailreeks board timetrack personal seo notes documents analytics emails hosting portals enterprise settings contactreports campagnes').split(' '));
function editing(){
 if(document.querySelector('#mBackdrop.open,dialog[open],#mainArea [contenteditable=true]'))return true;
 if(document.activeElement?.matches('input,textarea,select,[contenteditable=true]'))return true;
 for(const el of document.querySelectorAll('#mainArea input,#mainArea textarea,#mainArea select')){
  if(el.disabled||el.type==='hidden')continue;
  if(el.tagName==='SELECT'){
   const i=[...el.options].findIndex(o=>o.defaultSelected);
   if(el.selectedIndex!==Math.max(0,i))return true;
  }else if(['radio','checkbox'].includes(el.type)?el.checked!==el.defaultChecked:el.value!==el.defaultValue)return true;
 }
 return false;
}
navigator.serviceWorker?.addEventListener('message',e=>{
 const m=e.data,reply=e.ports?.[0];
 if(m?.type!=='HQ_OPEN_NOTIFICATION'||!reply)return;
 let opened=false;
 try{
  if(!allowed()||!window.MarleoStudio||!byId('appView')?.classList.contains('active')||!Number.isFinite(m.expires)||Date.now()>m.expires||editing())return;
  const view=m.view==='leads'?'leadfinder':pushViews.has(m.view)?m.view:'studio';
  if(window.VIEW!==view)window.go(view);
  if(window.VIEW===view){
   window.scrollTo(0,0);
   if(byId('mainArea'))byId('mainArea').scrollTop=0;
   opened=true;
  }
 }finally{reply.postMessage(opened);reply.close()}
});
