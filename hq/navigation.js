// Save independent scroll containers alongside each history entry.
function paneSnapshot(){return [...document.querySelectorAll('#sb-results, .sb-lane .sb-cards')].map(el=>({phase:el.closest('.sb-lane')?.dataset.phase||null,x:el.scrollLeft,y:el.scrollTop}));}
function restorePanes(panes){for(const p of panes||[]){const el=p.phase?[...document.querySelectorAll('.sb-lane')].find(l=>l.dataset.phase===p.phase)?.querySelector('.sb-cards'):document.getElementById('sb-results');if(el){el.scrollLeft=p.x;el.scrollTop=p.y;}}}
// Save disclosure state by stable identifiers, so table groups stay collapsed on Back/Forward.
function detailKey(el,index){return el.id?'id:'+el.id:el.dataset.stage?'stage:'+el.dataset.stage:el.dataset.phase?'phase:'+el.dataset.phase:el.dataset.agent?'agent:'+el.dataset.agent+':'+(el.querySelector('h3')?.textContent.trim()||index):'summary:'+index+':'+(el.querySelector('summary')?.textContent.trim()||'');}
function detailSnapshot(){return [...document.querySelectorAll('#mainArea details')].map((el,index)=>({key:detailKey(el,index),open:el.open}));}
function restoreDetails(details){const states=new Map((details||[]).map(d=>[d.key,d.open]));for(const [index,el]of [...document.querySelectorAll('#mainArea details')].entries()){const key=detailKey(el,index);if(states.has(key))el.open=states.get(key);}}
// Route keys and an opaque pointer are the only values exposed in browser history.
// Filters, customer data, unsent forms and DOM fragments stay in memory.
const entries=new Map();
const fields=['INVFILTER','INVQ','CUSTQ','CUSTVIEW','ORFILTER','PIPEQ','TASKTAB','AGMONTH'];
const routes=new Set(('studio tasks agenda communication invoices quotes expenses reports goals customers pipeline websites monitor workbench agentcenter bank vat catalog webhub agents websiteleads leadfinder n8nimports stats aanvragen newco outreach social whatsapp mailreeks board timetrack personal seo notes documents analytics emails hosting portals enterprise settings contactreports campagnes').split(' '));
const byId=id=>document.getElementById(id);
const current=()=>history.state?.marleoNavigation;
const modalOpen=()=>byId('mBackdrop')?.classList.contains('open');
const token=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const account=()=>window.CLOUD?.uid||window.SESSION?.customerId;
const admin=()=>window.SESSION?.role==='admin';
let restoring=false,explicitCapture=false,restoreSequence=0,pendingRestore=null,closing=null,first=true;
const restorationPending=()=>pendingRestore?.id===current()&&pendingRestore?.view===window.VIEW;
const validCustomer=id=>!!id&&window.DATA?.customers?.some(c=>c.id===id);
const customerKey=id=>'hq.route.'+account()+'.'+id;
function initial(){
 const view=new URL(location.href).searchParams.get('view');
 if(!admin())return null;
 if(view==='custpage'){
  let id;
  try{id=sessionStorage.getItem(customerKey(current()));}catch{}
  if(validCustomer(id)){window.CUSTVIEW=id;return 'custpage';}
  return 'customers';
 }
 return routes.has(view)?view:view==='leads'?'leadfinder':'studio';
}
function snapshot(){
 const view=window.VIEW,box=byId('mBox');
 return {view,account:account(),globals:Object.fromEntries(fields.map(k=>[k,k==='AGMONTH'&&window[k]?{...window[k]}:window[k]])),
  studio:window.MarleoStudio?.state?.(),agents:window.MarleoAgents?.state?.(),control:window.MarleoControl?.state?.(),
  directory:window.MarleoDirectory?.state?.(),sales:window.MarleoSalesBoard?.state?.(),panes:paneSnapshot(),details:detailSnapshot(),
  scroll:window.scrollY||0,mainScroll:byId('mainArea')?.scrollTop||0,
  modal:modalOpen()?{title:byId('mTitle').textContent,body:[...byId('mBody').childNodes],foot:[...byId('mFoot').childNodes],
   wide:box.classList.contains('wide'),deal:box.dataset.stableDeal,scroll:byId('mBody').scrollTop}:null};
}
function store(id,s){
 entries.set(id,s);
 // Keep a bounded tab-only reference for reloads without putting a customer in a link.
 if(s.view==='custpage'&&validCustomer(s.globals.CUSTVIEW)){
  try{sessionStorage.setItem(customerKey(id),s.globals.CUSTVIEW);}catch{}
 }
 if(entries.size>80){
  const oldest=entries.keys().next().value;
  entries.delete(oldest);try{sessionStorage.removeItem(customerKey(oldest));}catch{}
 }
}
function capture(){
 if(restoring||first||explicitCapture||closing||restorationPending())return;
 const prev=entries.get(current());
 if(prev&&prev.view===window.VIEW){
  const s=snapshot();
  // Some classic handlers assign CUSTVIEW immediately before calling go().
  if(prev.view==='custpage')s.globals.CUSTVIEW=prev.globals.CUSTVIEW;
  store(current(),s);
 }
 explicitCapture=true;
}
function routeKey(s){return JSON.stringify([s.view,s.view==='custpage'?s.globals.CUSTVIEW:null,s.view==='agents'?s.agents?.selected:null,s.studio?.detail,!!s.modal]);}
function labelReturn(){
 const button=document.querySelector('#mainArea .topbar button');
 if(window.VIEW==='custpage'&&button?.getAttribute('onclick')==="go('customers')"){
  button.textContent=history.state?.parent?'← Terug':'← Klanten';
 }
}
function record(force=false){
 if(restoring||!window.SESSION)return;
 const s=snapshot(),id=current(),prev=entries.get(id);
 explicitCapture=false;
 const replaceMenu=closing?.id===id&&closing?.menu&&!!s.modal;
 if(closing&&closing.id===id){
  if(!s.modal&&s.view===closing.view&&s.globals.CUSTVIEW===closing.customer)return;
  closing=null;
 }
 if(!first&&!force&&prev&&routeKey(prev)===routeKey(s)){store(id,s);labelReturn();return;}
 const replace=first||!id||replaceMenu,uid=replace&&typeof id==='string'?id:token();
 const state={marleoNavigation:uid,parent:replace?history.state?.parent||null:id};
 const url=new URL(location.href);
 if(admin())url.searchParams.set('view',s.view);
 first=false;activeId=uid;
 store(uid,s);history[replace?'replaceState':'pushState'](state,'',url);labelReturn();
}
function back(fallback='studio'){
 if(history.state?.parent&&(!entries.has(history.state.parent)||entries.get(history.state.parent).account===account()))history.back();
 else if(modalOpen())window.closeM();
 else window.go(fallback);
}
const originalGo=window.go,originalOpen=window.openM,originalClose=window.closeM;
window.go=function(view){
 if(restoring)return originalGo.apply(this,arguments);
 capture();
 if(view!==window.VIEW&&modalOpen())originalClose();
 const result=originalGo.apply(this,arguments);
 record();return result;
};
window.openM=function(){
 if(!restoring)capture();
 const result=originalOpen.apply(this,arguments);
 byId('mBody').scrollTop=0;
 if(!restoring){record(!repeatDeal);queueMicrotask(refresh);}
 return result;
};
window.closeM=function(){
 const wasOpen=modalOpen();
 if(wasOpen&&!restoring)capture();
 const result=originalClose.apply(this,arguments);
 if(!restoring&&wasOpen&&!first){
  explicitCapture=false;
  const id=current(),parent=history.state?.parent;
  if(!parent||!entries.has(parent)){store(id,snapshot());return result;}
  // Existing handlers often close one dialog and open its next step synchronously.
  // Wait until that operation finishes before traversing the stack.
  const ticket={id,view:window.VIEW,customer:window.CUSTVIEW,menu:!!byId('mBody').querySelector('.pp-options')};
  closing=ticket;
  queueMicrotask(()=>{
   if(ticket!==closing||id!==current()||modalOpen())return;
   history.back();
  });
 }
 return result;
};
function restore(s,from){
 const restoration={id:current(),view:s.view,sequence:++restoreSequence};pendingRestore=restoration;
 const isCurrent=()=>restoreSequence===restoration.sequence&&current()===restoration.id&&window.VIEW===restoration.view;
 const position=()=>{if(!isCurrent())return;restoreDetails(s.details);window.scrollTo({top:s.scroll,left:0,behavior:'instant'});const main=byId('mainArea');if(main)main.scrollTop=s.mainScroll;restorePanes(s.panes);if(s.modal&&modalOpen())byId('mBody').scrollTop=s.modal.scroll||0;};
 const complete=()=>{
  if(!isCurrent()){if(pendingRestore===restoration)pendingRestore=null;return;}
  const busy=restoring;restoring=true;
  try{
   window.MarleoStudio?.refreshShell?.();labelReturn();
   if(s.modal){
    originalOpen(s.modal.title,'','',s.modal.wide);
    byId('mBody').replaceChildren(...s.modal.body);byId('mFoot').replaceChildren(...s.modal.foot);
    if(s.modal.deal)byId('mBox').dataset.stableDeal=s.modal.deal;
   }
   position();requestAnimationFrame(position);
  }finally{restoring=busy;if(pendingRestore===restoration)pendingRestore=null;}
 };
 restoring=true;
 try{
  originalClose();delete byId('mBox').dataset.stableDeal;
  byId('sidebar')?.classList.remove('open');byId('brand-more')?.setAttribute('aria-expanded','false');
  for(const [key,value] of Object.entries(s.globals))window[key]=value;
  window.MarleoAgents?.restore?.(s.agents);window.MarleoControl?.restore?.(s.control);window.MarleoDirectory?.restore?.(s.directory);window.MarleoSalesBoard?.restore?.(s.sales);
  window.MarleoStudio?.restore?.(s.studio);
  // A dialog traversal on the same view keeps the underlying DOM and its listeners.
  const same=from&&s.view===window.VIEW&&s.view===from.view&&(s.view!=='custpage'||from.globals.CUSTVIEW===s.globals.CUSTVIEW)&&!!(s.modal||from.modal);
  const result=same?null:window.go(s.view);
  if(result&&typeof result.then==='function')Promise.resolve(result).then(complete,complete);else complete();
 }finally{restoring=false;explicitCapture=false;}
}
let activeId=current();
if('scrollRestoration'in history)history.scrollRestoration='manual';
window.addEventListener('popstate',event=>{
 if(!window.SESSION)return;
 const from=entries.get(activeId),id=event.state?.marleoNavigation;
 activeId=id;closing=null;explicitCapture=false;
 const saved=entries.get(id);
 if(saved&&saved.account===account()&&(saved.view!=='custpage'||validCustomer(saved.globals.CUSTVIEW)))return restore(saved,from);
 // A reload discards the in-memory stack. Fall back to the public route, never the last screen.
 restoreSequence++;pendingRestore=null;
 originalClose();first=true;window.go(admin()?initial():'cportal');
});
let scheduled=false;
function refresh(){
 if(scheduled||restoring||first||closing)return;
 scheduled=true;const id=current();
 requestAnimationFrame(()=>{scheduled=false;if(!restoring&&!closing&&!restorationPending()&&id===current()&&id&&window.SESSION)store(id,snapshot());});
}
document.addEventListener('toggle',event=>{if(event.target.matches?.('#mainArea details'))refresh();},true);
document.addEventListener('input',refresh);document.addEventListener('change',refresh);document.addEventListener('scroll',refresh,{passive:true,capture:true});
document.addEventListener('click',event=>{
 const dock=event.target.closest?.('#hqDock button[data-route]');
 // Re-use the sidebar's reset rules and permissions. Scroll both possible roots.
 if(dock&&admin()&&document.body.classList.contains('pp-ready')){
  const link=[...document.querySelectorAll('#navmenu [data-st-nav]')].find(el=>el.dataset.v===dock.dataset.route);
  if(link){
   event.preventDefault();event.stopPropagation();
   if(window.VIEW!==dock.dataset.route||dock.dataset.route==='studio')link.click();
   window.scrollTo({top:0,left:0,behavior:'instant'});
   byId('mainArea')?.scrollTo({top:0,left:0,behavior:'instant'});
   refresh();return;
  }
 }
 const button=event.target.closest?.('#mainArea .topbar button, #mainArea > button');
 if(button&&((window.VIEW==='custpage'&&button.getAttribute('onclick')==="go('customers')")||(window.VIEW==='contactreports'&&button.textContent.includes('Terug naar dealbord')))){
  event.preventDefault();event.stopPropagation();back(window.VIEW==='custpage'?'customers':'pipeline');return;
 }
 refresh();
},true);
const logout=window.logout;
window.logout=function(){
 for(const id of entries.keys())try{sessionStorage.removeItem(customerKey(id));}catch{}
 entries.clear();closing=null;first=true;restoreSequence++;pendingRestore=null;
 const url=new URL(location.href);url.searchParams.delete('view');history.replaceState(null,'',url);
 return logout.apply(this,arguments);
};
window.MarleoNavigation={capture,record,back,initial,restoring:()=>restoring};

// Keep edits in their dossier and preserve position on same-view refreshes.
function scrollSnapshot(){return {x:window.scrollX||0,y:window.scrollY||0,main:document.getElementById('mainArea')?.scrollTop||0,modal:document.getElementById('mBody')?.scrollTop||0,details:[...document.querySelectorAll('#mainArea details')].map((el,i)=>({key:el.id||el.querySelector('summary')?.textContent||String(i),open:el.open})),view:window.VIEW,customer:window.CUSTVIEW};}
function restoreScroll(s,modal=false){
 const apply=()=>{if(window.VIEW!==s.view||(s.view==='custpage'&&window.CUSTVIEW!==s.customer))return;for(const [i,el]of [...document.querySelectorAll('#mainArea details')].entries()){const key=el.id||el.querySelector('summary')?.textContent||String(i),state=s.details?.find(d=>d.key===key);if(state)el.open=state.open;}window.scrollTo({left:s.x,top:s.y,behavior:'instant'});const main=document.getElementById('mainArea');if(main)main.scrollTop=s.main;if(modal&&modalOpen()){const body=document.getElementById('mBody');if(body)body.scrollTop=s.modal;}};
 apply();requestAnimationFrame(apply);
}
let customerSaveContext=null,editDealReturn=null,movingCustomer=false,repeatDeal=false;
const stableGo=window.go;
window.go=function(view){
 if(customerSaveContext&&view==='customers'){view='custpage';window.CUSTVIEW=customerSaveContext;}
 if(restoring)return stableGo.call(this,view);
 const same=view===window.VIEW&&!movingCustomer,s=same?scrollSnapshot():null;
 const result=stableGo.call(this,view);
 if(same)restoreScroll(s);
 return result;
};
const saveCustomerBefore=window.saveCustomer;
if(saveCustomerBefore)window.saveCustomer=function(id){
 const s=scrollSnapshot();customerSaveContext=id&&window.VIEW==='custpage'&&window.CUSTVIEW===id?id:null;
 try{const result=saveCustomerBefore.apply(this,arguments);if(customerSaveContext)restoreScroll(s);return result;}
 finally{customerSaveContext=null;}
};
const dealBefore=window.vDeal;
if(dealBefore)window.vDeal=function(id){
 const box=document.getElementById('mBox'),same=modalOpen()&&box?.dataset.stableDeal===String(id),s=scrollSnapshot();
 repeatDeal=same;
 try{
  const result=dealBefore.apply(this,arguments);if(box&&modalOpen())box.dataset.stableDeal=String(id);
  if(same)restoreScroll(s,true);
  return result;
 }finally{repeatDeal=false;}
};
const openBefore=window.openM;
window.openM=function(){const box=document.getElementById('mBox');if(box)delete box.dataset.stableDeal;return openBefore.apply(this,arguments);};
const editBefore=window.mDeal;
if(editBefore)window.mDeal=function(id){editDealReturn=id&&document.getElementById('mBox')?.dataset.stableDeal===String(id)?{id,scroll:scrollSnapshot()}:null;return editBefore.apply(this,arguments);};
const saveDealBefore=window.saveDeal;
if(saveDealBefore)window.saveDeal=function(id){const origin=editDealReturn,result=saveDealBefore.apply(this,arguments);if(origin&&origin.id===id&&!modalOpen()){editDealReturn=null;window.vDeal(id);restoreScroll(origin.scroll,true);}return result;};
for(const name of ['setStage','logContact','setVolgende']){
 const before=window[name];if(!before)continue;
 window[name]=function(id){const same=modalOpen()&&document.getElementById('mBox')?.dataset.stableDeal===String(id),s=scrollSnapshot();
 const result=before.apply(this,arguments);
 if(same&&(window.DATA?.deals||[]).some(d=>d.id===id)){window.vDeal(id);restoreScroll(s,true);}
 return result;
 };
}

const customerBefore=window.vCustomer;if(customerBefore)window.vCustomer=function(id){capture();movingCustomer=id!==window.CUSTVIEW;try{return customerBefore.apply(this,arguments);}finally{movingCustomer=false;}};

const transitions=new WeakMap();
function gentleReveal(element){
 if(window.MarleoStudio||!element?.animate||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
 transitions.get(element)?.cancel();
 transitions.set(element,element.animate([{opacity:.82},{opacity:1}],{duration:140,easing:'ease-out'}));
}
const animatedGo=window.go;window.go=function(view){const before=window.VIEW,result=animatedGo.apply(this,arguments);if(before!==window.VIEW)gentleReveal(document.getElementById('mainArea'));return result;};
const animatedOpen=window.openM;window.openM=function(title){const opening=!modalOpen(),previous=document.getElementById('mTitle')?.textContent,result=animatedOpen.apply(this,arguments);if(opening||previous!==title)gentleReveal(document.getElementById('mBox'));return result;};

