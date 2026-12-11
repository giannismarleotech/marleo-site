// Save independent scroll containers alongside each history entry.
function paneSnapshot(){return [...document.querySelectorAll('#sb-results, .sb-lane .sb-cards')].map(el=>({phase:el.closest('.sb-lane')?.dataset.phase||null,x:el.scrollLeft,y:el.scrollTop}));}
function restorePanes(panes){for(const p of panes||[]){const el=p.phase?[...document.querySelectorAll('.sb-lane')].find(l=>l.dataset.phase===p.phase)?.querySelector('.sb-cards'):document.getElementById('sb-results');if(el){el.scrollLeft=p.x;el.scrollTop=p.y;}}}
// Save disclosure state by stable identifiers, so table groups stay collapsed on Back/Forward.
function detailKey(el,index){return el.id?'id:'+el.id:el.dataset.stage?'stage:'+el.dataset.stage:el.dataset.phase?'phase:'+el.dataset.phase:el.dataset.agent?'agent:'+el.dataset.agent+':'+(el.querySelector('h3')?.textContent.trim()||index):'summary:'+index+':'+(el.querySelector('summary')?.textContent.trim()||'');}
function detailSnapshot(){return [...document.querySelectorAll('#mainArea details')].map((el,index)=>({key:detailKey(el,index),open:el.open}));}
function restoreDetails(details){const states=new Map((details||[]).map(d=>[d.key,d.open]));for(const [index,el]of [...document.querySelectorAll('#mainArea details')].entries()){const key=detailKey(el,index);if(states.has(key))el.open=states.get(key);}}
// Keep route history in the tab. No company data, mail bodies or secrets in URLs/history state.
const entries=new Map();let sequence=0,restoring=false,explicitCapture=false,restoreSequence=0,pendingRestore=null;
const globals=['INVFILTER','INVQ','CUSTQ','CUSTVIEW','ORFILTER','PIPEQ'];
const current=()=>history.state?.marleoNavigation;
const restorationPending=()=>pendingRestore?.id===current()&&pendingRestore?.view===window.VIEW;
const modalOpen=()=>document.getElementById('mBackdrop')?.classList.contains('open');
function snapshot(){return {view:window.VIEW,globals:Object.fromEntries(globals.map(k=>[k,window[k]])),agents:window.MarleoAgents?.state?.(),control:window.MarleoControl?.state?.(),directory:window.MarleoDirectory?.state?.(),sales:window.MarleoSalesBoard?.state?.(),panes:paneSnapshot(),details:detailSnapshot(),scroll:window.scrollY||0,mainScroll:document.getElementById('mainArea')?.scrollTop||0,fields:[...document.querySelectorAll('#mainArea input[type="search"],#mainArea input[type="date"],#mainArea select')].filter(el=>el.id).map(el=>({id:el.id,value:el.value})),modal:modalOpen()?{title:document.getElementById('mTitle').textContent,body:[...document.getElementById('mBody').childNodes],foot:[...document.getElementById('mFoot').childNodes],wide:document.getElementById('mBox').classList.contains('wide')}:null};}
function capture(){if(restoring)return;const id=current();if(id&&!restorationPending())entries.set(id,snapshot());explicitCapture=true;}
function routeKey(s){return JSON.stringify([s.view,s.view==='custpage'?s.globals.CUSTVIEW:null,s.view==='agents'?s.agents?.selected:null,!!s.modal]);}
function record(force=false){if(restoring||!window.SESSION)return;const s=snapshot(),previous=entries.get(current());if(!force&&previous&&routeKey(previous)===routeKey(s)){entries.set(current(),s);explicitCapture=false;return;}const id=++sequence;entries.set(id,s);history.pushState({marleoNavigation:id},'',location.pathname+location.search);explicitCapture=false;}
if(window.vCustomer){const previousCustomer=window.vCustomer;window.vCustomer=function(){capture();return previousCustomer.apply(this,arguments);};}
const originalGo=window.go;window.go=function(){if(restoring)return originalGo.apply(this,arguments);if(!explicitCapture)capture();const result=originalGo.apply(this,arguments);record();return result;};
const originalOpen=window.openM;window.openM=function(){if(!restoring&&!explicitCapture)capture();const result=originalOpen.apply(this,arguments);if(!restoring)record(true);return result;};
const originalClose=window.closeM;window.closeM=function(){const wasOpen=modalOpen();const result=originalClose.apply(this,arguments);if(!restoring&&wasOpen&&current()){entries.set(current(),snapshot());explicitCapture=false;}return result;};
function restore(s){
 const restoration={id:current(),view:s.view,sequence:++restoreSequence};pendingRestore=restoration;
 const isCurrent=()=>restoreSequence===restoration.sequence&&current()===restoration.id&&window.VIEW===restoration.view;
 const position=()=>{if(!isCurrent())return;restoreDetails(s.details);window.scrollTo(0,s.scroll);const main=document.getElementById('mainArea');if(main)main.scrollTop=s.mainScroll;restorePanes(s.panes);};
 const complete=()=>{
  if(!isCurrent()){if(pendingRestore===restoration)pendingRestore=null;return;}
  const wasRestoring=restoring;restoring=true;
  try{
   window.MarleoStudio?.refreshShell?.();
   for(const field of s.fields||[]){const el=document.getElementById(field.id);if(el&&el.value!==field.value){el.value=field.value;el.dispatchEvent(new Event(el.tagName==='SELECT'||el.type==='date'?'change':'input',{bubbles:true}));}}
   restoreDetails(s.details);
   if(s.modal){originalOpen(s.modal.title,'','',s.modal.wide);document.getElementById('mBody').replaceChildren(...s.modal.body);document.getElementById('mFoot').replaceChildren(...s.modal.foot);}
   position();requestAnimationFrame(position);
  }finally{restoring=wasRestoring;if(pendingRestore===restoration)pendingRestore=null;}
 };
 restoring=true;
 try{
  originalClose();for(const [key,value] of Object.entries(s.globals))window[key]=value;
  window.MarleoAgents?.restore?.(s.agents);window.MarleoControl?.restore?.(s.control);window.MarleoDirectory?.restore?.(s.directory);window.MarleoSalesBoard?.restore?.(s.sales);
  const result=window.MarleoStudio?.handles(s.view)?window.MarleoStudio.render(s.view):originalGo(s.view);
  window.MarleoStudio?.refreshShell?.();
  // Late-loaded routes finish rendering after their data arrives. Never restore onto a newer entry.
  if(result&&typeof result.then==='function')Promise.resolve(result).then(complete,complete);else complete();
 }finally{restoring=false;explicitCapture=false;}
}
window.addEventListener('popstate',event=>{if(!window.SESSION)return;const saved=entries.get(event.state?.marleoNavigation);if(saved)restore(saved);});
// Capture filter/scroll changes before a browser Back (which changes history.state first).
let scheduled=false;function refresh(){if(scheduled||restoring)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;if(!restoring&&!restorationPending()&&current()&&window.SESSION){entries.set(current(),snapshot());}});}
document.addEventListener('toggle',event=>{if(event.target.matches?.('#mainArea details'))refresh();},true);document.addEventListener('input',refresh);document.addEventListener('change',refresh);document.addEventListener('scroll',refresh,{passive:true,capture:true});
const logout=window.logout;window.logout=function(){entries.clear();history.replaceState(null,'',location.pathname+location.search);return logout.apply(this,arguments);};
const id=++sequence;entries.set(id,snapshot());history.replaceState({marleoNavigation:id},'',location.pathname+location.search);
window.MarleoNavigation={capture,record,back:()=>history.back()};


// Keep edits in their dossier and preserve position on same-view refreshes.
function scrollSnapshot(){return {x:window.scrollX||0,y:window.scrollY||0,main:document.getElementById('mainArea')?.scrollTop||0,modal:document.getElementById('mBody')?.scrollTop||0,details:[...document.querySelectorAll('#mainArea details')].map((el,i)=>({key:el.id||el.querySelector('summary')?.textContent||String(i),open:el.open})),view:window.VIEW,customer:window.CUSTVIEW};}
function restoreScroll(s,modal=false){
 const apply=()=>{if(window.VIEW!==s.view||(s.view==='custpage'&&window.CUSTVIEW!==s.customer))return;for(const [i,el]of [...document.querySelectorAll('#mainArea details')].entries()){const key=el.id||el.querySelector('summary')?.textContent||String(i),state=s.details?.find(d=>d.key===key);if(state)el.open=state.open;}window.scrollTo({left:s.x,top:s.y,behavior:'instant'});const main=document.getElementById('mainArea');if(main)main.scrollTop=s.main;if(modal&&modalOpen()){const body=document.getElementById('mBody');if(body)body.scrollTop=s.modal;}};
 apply();requestAnimationFrame(apply);
}
let customerSaveContext=null,editDealReturn=null,movingCustomer=false;
const stableGo=window.go;
window.go=function(view){
 if(customerSaveContext&&view==='customers'){view='custpage';window.CUSTVIEW=customerSaveContext;}
 const s=scrollSnapshot(),same=view===window.VIEW&&!movingCustomer;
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
 const result=dealBefore.apply(this,arguments);if(box)box.dataset.stableDeal=String(id);
 if(same)restoreScroll(s,true);
 return result;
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

const customerBefore=window.vCustomer;if(customerBefore)window.vCustomer=function(id){movingCustomer=id!==window.CUSTVIEW;try{return customerBefore.apply(this,arguments);}finally{movingCustomer=false;}};

const transitions=new WeakMap();
function gentleReveal(element){
 if(window.MarleoStudio||!element?.animate||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
 transitions.get(element)?.cancel();
 transitions.set(element,element.animate([{opacity:.82},{opacity:1}],{duration:140,easing:'ease-out'}));
}
const animatedGo=window.go;window.go=function(view){const before=window.VIEW,result=animatedGo.apply(this,arguments);if(before!==window.VIEW)gentleReveal(document.getElementById('mainArea'));return result;};
const animatedOpen=window.openM;window.openM=function(title){const opening=!modalOpen(),previous=document.getElementById('mTitle')?.textContent,result=animatedOpen.apply(this,arguments);if(opening||previous!==title)gentleReveal(document.getElementById('mBox'));return result;};

