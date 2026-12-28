import {specialists} from './specialists.mjs?v=20261222-h10';
import {priorities} from './worklist.mjs?v=20261222-h10';
import {floors,typeset,floorCss} from './office-floors.mjs?v=20261222-office24';

import {actionQueue,queueCss} from './office-actions.mjs?v=20261228-agents5';
import {mountMap,mapMarkup,mapCss} from './office-map.mjs?v=20261228-live3-d186a087cb';
import {names,stations,statusRows} from './office-status.mjs?v=20261228-live3-d186a087cb';
const stamp=t=>Date.parse(t)?new Intl.DateTimeFormat('nl-BE',{timeZone:'Europe/Brussels',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}).format(new Date(t)):'—';
const txt=(n,v)=>{if(n.textContent!==v)n.textContent=v};
const styles=`
:host{
 --ink:#171717;--secondary:#595959;--edge:#e5e5e5;--accent:#ac1d50;
 --font:var(--pp-font,MarleoInter,system-ui,sans-serif);--brand:var(--pp-brand,linear-gradient(112deg,#ff892b,#ff2a86));
 display:block!important;container-type:inline-size;margin:0 0 18px!important;min-width:0;
 color-scheme:light;font:14px/1.48 var(--font);letter-spacing:normal;color:var(--ink);-webkit-text-fill-color:currentColor;text-align:left
}
*{box-sizing:border-box}
button{font:inherit;cursor:pointer;color:inherit;letter-spacing:normal;border:0;background:none;padding:0;text-align:left}
[hidden]{display:none!important}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.shell,#tasks{border-radius:18px;border:1px solid var(--edge);background:#fff;color:var(--ink)}
.shell{margin-bottom:18px;overflow:clip}
.top,.actions,.meta,.line,.tabs{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.top{justify-content:space-between;padding:18px 20px;gap:12px}
.top b{font-size:19px;letter-spacing:-.03em}.top span{font-size:13px;color:var(--secondary)}
#connection::before,.status::before{content:'';display:inline-block;width:7px;height:7px;border-radius:99px;background:#888;margin:0 7px 1px 0}
#connection[data-ok=true]::before,[data-state=running] .status::before{background:#13815d}
#inspect:is([data-state=error],[data-state=stale]) .status::before,#floors button.working:after{background:var(--brand)}
#floors button.working:after{content:'';display:inline-block;width:7px;height:7px;border-radius:100%;margin-left:5px}
.top button,.actions button{padding:9px 13px;font-weight:600;font-size:13px}
.layout{display:block}.status{font-size:13px;font-weight:550}
@keyframes pulse{50%{box-shadow:0 0 0 3px #1c865826}}
.still *,.still *::before,.still *::after{animation-play-state:paused!important}
.shell :is(.layout,#map,#summary,#inspect,#agent-panel,#panel-top,#floors,#busy,#mapbar,#tools,#maptext,#view-task,#events,.actions,#info){
 background:white;color:var(--ink);border-color:var(--edge);box-shadow:none
}
.shell :is(#mapbar,#floors,.top,#inspect,#panel-top,#busy,#summary) :is(button,a,select){
 background:white;color:var(--ink);border:1px solid #dcdcdc;box-shadow:none;border-radius:9px;
 font-family:var(--font);min-width:0;max-width:100%;line-height:1.35;min-height:44px
}
.shell :is(#floors,#mapbar,.top,#inspect) :is(button[aria-pressed=true],#detail,#jump){background:var(--ink);border-color:var(--ink);color:#fff}
.shell :is(#summary,#floors,#mapbar,#info){border-top:1px solid var(--edge)}
#floors{padding:14px;gap:8px}
#summary{padding:12px 16px;gap:8px 12px;line-height:1.5;overflow-wrap:anywhere}
#summary span{flex:1 1 200px;color:#444}
.shell #summary button{font-weight:620;padding:8px 11px;text-decoration:none}
#inspect{display:flex;flex-direction:column;overflow-wrap:anywhere;gap:10px}
.line{justify-content:space-between;gap:6px}.line b{font-size:20px;letter-spacing:-.025em}
#desc,.meta,#inspect :is(#schedule,#report,#runtime),#info{font-size:13px;line-height:1.55;color:var(--secondary)}
#inspect #task,#inspect[data-state=running] #task,#inspect[data-state=running] #runtime{color:var(--ink)}
#inspect #report{font-family:inherit;border-color:var(--edge);white-space:pre-wrap}
#task{margin:2px 0}
#error{color:var(--accent);font-size:14px;white-space:pre-wrap}#error:empty,#schedule:empty,#runtime:empty{display:none}
.actions{gap:7px}.meta{justify-content:space-between;gap:6px}.meta b{color:#222;font-weight:570}
#history{border-top:1px solid var(--edge);padding-top:12px}
#history strong{font-size:14px;letter-spacing:-.01em}
.shell #inspect #events button{display:flex;justify-content:space-between;align-items:center;width:100%;gap:8px;border:0;border-bottom:1px solid var(--edge);border-radius:0;font-size:13px}
#events time{font-variant-numeric:tabular-nums;color:var(--secondary);white-space:nowrap}
.shell #info{font-size:13px;line-height:1.55;color:var(--secondary);padding:14px 18px}
#panel-top{border-bottom:1px solid var(--edge);flex-wrap:wrap;gap:8px;font-size:13px}
#panel-top span{flex:1}
#agent-panel{max-height:85dvh}#agent-panel::backdrop{background:#0005}
#mapbar{padding:10px 12px}
#zoomLevel{width:5ch;white-space:nowrap;color:#444}
#tools button{min-width:36px}
.shell #mapbar #busy{background:#fff;color:var(--ink);font-weight:560;padding:8px 0 0;gap:8px;align-items:center;border-radius:0}
#mapbar #busy b{border:0;font-size:12px;letter-spacing:0;padding:0}
.shell #mapbar #busy button{background:white;border-color:var(--edge);text-align:left;color:#252525;padding:8px;font-size:13px;font-weight:520}
#mapbar #busy button time,#mapbar .key,#mapbar .key span{color:#505050!important}
#mapbar #busy:not(.active) button{flex:1}
#mapbar #busy.active button{flex:1 0 min(78%,260px)}
#mapbar #busy.active button:only-of-type{min-width:0;flex:1}
#mapbar #busy:has(b:only-child){border:0;padding:3px 0 0}
.shell #maptext,.shell #view-task{font-size:13px;line-height:1.5;border-bottom:1px solid var(--edge);color:#444}
#scene{background:#fafafa}
#pins .pin .badge,#pins .visitor span{color:var(--ink);background:#fff;border-color:#c4c4c4;box-shadow:0 1px 4px #0002;font-family:var(--font)}
#pins .pin .badge small,#pins .pin .badge time{color:#444}
#pins .pin .badge b::before,#mapbar .key i{background:#757575}
#pins .pin[data-state=running] .badge b::before,#mapbar .key span:first-child i{background:#13815d}
#pins .pin[data-state=running] .badge::after{background:#13815d}
#pins .pin:is([data-state=error],[data-state=stale]) .badge b::before,#mapbar .key span:nth-child(2) i{background:var(--accent)}
#pins .pin[data-state=paused] .badge b::before,#mapbar .key span:nth-child(4) i{background:#b35b11}
#pins .pin[data-away] .badge b::before{background:none;border-color:#934813}
#pins .pin:is([aria-pressed=true],:hover,:focus-visible) .badge{box-shadow:0 0 0 2px var(--accent),0 1px 5px #0003}
@media(hover:hover){
 .shell :is(#mapbar,#floors,.top,#inspect,#panel-top,#busy,#summary) :is(button,a):hover{border-color:var(--ink)}
 #events button:hover{text-decoration:underline}
}
@container(min-width:730px){.layout>#inspect{display:grid;grid-template-columns:minmax(0,1fr) 32%;gap:8px 24px}}
@container(max-width:680px){
 .top{padding:14px;gap:10px}
 .top .tabs{gap:6px}
 .top .tabs:first-child{width:100%;justify-content:space-between}
 #connection{margin-left:auto}
 .top .tabs:last-child{width:100%;display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}
 .top .tabs:last-child button{padding:6px 3px;text-align:center;font-size:12px}
 #counts{font-size:12px;font-weight:500;order:2;width:100%}
 #floors{padding:10px;grid-template-columns:repeat(2,minmax(0,1fr))}
 #summary{padding:10px 14px;font-size:13px}
 #tools{display:flex!important;flex-wrap:wrap!important;gap:6px}
 .shell #tools>button{flex:auto;font-size:12px;padding:5px 7px}
 .shell #tools [data-act=full]{font-size:0;min-width:38px}
 .shell #tools :is([data-act=plus],[data-act=minus]){font-size:19px;min-width:38px}
 #mapbar{padding:10px}
 .shell #mapbar #busy{flex-wrap:wrap}
 #mapbar #busy b{font-size:13px}
 .shell #mapbar #busy button{flex:1 0 100%;min-width:0;text-align:left;white-space:normal;overflow-wrap:anywhere}
 .shell #mapbar #busy.active button{flex:1 0 100%}
 #panel-top:has(#portrait:not([hidden])) span{flex-basis:100%}
 .shell #info{padding:12px 15px}
}
`;

export function showOffice(page,client,owner,refresh){
 const host=document.createElement('div');host.id='agent-office';
 page.querySelector('#ac-message').before(host);
 const shadow=host.attachShadow({mode:'open'});
 shadow.innerHTML=`<style>${floorCss}${mapCss}${styles}${queueCss}</style><section class="shell" aria-label="Marleo-kantoor">
 <div class="top"><div class="tabs"><b>Agentoverzicht</b><span id="counts"></span><span id="connection"></span></div><div class="tabs"><button id="jump">Actielijst</button><button id="walk-in">Wandelen</button><button id="motion"></button></div></div>
 <div id="summary"></div><div id="busy" aria-live="polite"></div><div id="floors" role="group" aria-label="Afdelingen"></div><div class="layout">${mapMarkup}
 <aside id="inspect"><div class="line"><b id="name"></b><span class="status"></span></div>
 <div id="desc"></div><div id="runtime"></div><div id="task" aria-live="polite"></div><div id="error"></div><div id="schedule"></div><div id="report"></div>
 <div class="meta">Laatste uitvoering <b id="last"></b></div><div class="meta">Volgende uitvoering <b id="next"></b></div>
 <div class="actions"><button id="review" hidden>Goedkeuringen</button><button id="copy" hidden>Tekst kopiëren</button><button id="link" hidden></button><a id="google" hidden target="_blank" rel="noopener noreferrer" href="https://calendar.google.com/calendar/u/?authuser=giannismarleotech%40gmail.com">Google Agenda</a><button id="detail">Details en bediening</button><button id="work"></button></div>
 <div id="history"><strong>Recente activiteit</strong><div id="events"></div></div></aside></div>
 <dialog id="agent-panel" aria-labelledby="name"><div id="panel-top"><span>Marleo HQ · Agent</span><button id="portrait" hidden>Van dichtbij</button><button id="panel-close">Sluiten ×</button></div></dialog><div id="info"></div></section><section id="tasks"></section>`;
 const $=s=>shadow.querySelector(s);
 let state={jobs:[]},chosen=null,floor=3,extraSeq=0,channel,live=false,timer,disposed=false,syncAt=0,jobSeq=0;
 const queue=actionQueue(shadow,client,owner,extra,new Map(stations.map(([id,,,label])=>[id,label])));
 let watchTimer;
 // Only signed-in cloud records can attest to an execution. Local tasks
 // and invoices remain available in the handover and action list.
 let motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
 function showMotion(){ $('.shell').classList.toggle('still',!motion);txt($('#motion'),motion?'Animatie uit':'Animatie aan') }
 const map=mountMap(shadow,choose,()=>{floor=3;paint()});
 showMotion();$('#motion').onclick=()=>{motion=!motion;showMotion();paint()};
 const panel=$('#agent-panel'),inspect=$('#inspect'),layout=$('.layout');
 let roaming,currentRows,walkHost;
 const enter=$('#walk-in');
 function leaveWalk(){
  walkHost?.remove();walkHost=null;roaming=null;
  if(disposed)return;
  map.enableMap();enter.disabled=false;enter.focus({preventScroll:true});paint()
 }
 enter.onclick=async()=>{
  if(enter.disabled||!currentRows)return;
  enter.disabled=true;enter.textContent='Kantoor openen…';
  try{
   const {walk}=await import('./office-walk.mjs?v=20261228-live3-d186a087cb');
   if(disposed||!host.isConnected)return;
   walkHost=document.createElement('div');
   walkHost.style.cssText='position:fixed;inset:0;z-index:2147483640;background:#0b1528';
   walkHost.setAttribute('role','dialog');
   walkHost.setAttribute('aria-label','Door Marleo HQ wandelen');
   document.body.append(walkHost);
   if(!new URL(location.href).searchParams.has("walk"))map.paint(currentRows,selectedRow.id,floor,false);
   roaming=walk(walkHost,currentRows,'Marleo HQ · Agenten',leaveWalk,choose,state.extra||[]);
   enter.textContent='Wandelen';
   const currentUrl=new URL(location.href);
   if(currentUrl.searchParams.has('walk')){
    currentUrl.searchParams.delete('walk');
    history.replaceState(history.state,'',currentUrl);
   }
  }catch(e){leaveWalk();enter.textContent='Wandelen niet beschikbaar';console.warn(e)}
 };
 let selectedRow,activityRows=[],activityStart=0;
 function elapsed(start){
  const seconds=Math.floor(Math.max(0,Date.now()-Date.parse(start))/1000);
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
 }
 function showActivity(){
  const bar=$('#busy');
  if(!activityRows.length)return;
  if(bar.classList.contains('active')){
   for(const node of bar.querySelectorAll('time'))txt(node,elapsed(node.dateTime));
  }else{
   const i=motion?Math.floor((Date.now()-activityStart)/7000)%activityRows.length:0;
   if(bar.dataset.item===String(i)||(bar.dataset.item!==''&&bar.matches(':focus-within,:hover')))return;
   const r=activityRows[i],b=bar.querySelector('button');
   txt(b,r.name+' · '+stamp(r.last).split(', ').at(-1)+' · '+r.detail);
   b.title=b.textContent;b.onclick=()=>choose(r.id);bar.dataset.item=String(i);
  }
 }
 function tick(){
  const r=selectedRow;
  if(!r)return;
  const active=r.state==='running',since=Date.parse(active?r.start:r.last);
  const duration=active&&since?elapsed(r.start):'';
  txt($('#runtime'),[active&&since?'Bezig sinds '+stamp(r.start)+' · '+duration:'',r.review?r.review+' te bekijken':''].filter(Boolean).join(' · '));
 }
 const ticker=setInterval(()=>{if(!host.isConnected){dispose();return}if(!document.hidden){if(selectedRow?.state==='running')tick();showActivity()}},1000);
 function close(){
  if(panel.open)panel.close();
  if(inspect.parentNode!==layout)layout.append(inspect);
 }
 $('#panel-close').onclick=close;
 $('#portrait').onclick=()=>{close();map.portrait()};
 panel.oncancel=e=>{e.preventDefault();close()};
 panel.onclick=e=>{if(e.target===panel)close()};
 inspect.addEventListener('click',e=>{
  if(e.target.closest('#detail,#link,#work,#review')){close();if(shadow.fullscreenElement)document.exitFullscreen().catch(()=>{})}
 },true);
 function choose(id){
  chosen=id;
  const index=stations.findIndex(([key])=>key===id);
  if(floors[floor]&&!floors[floor].rooms.includes(index))floor=floors.findIndex(f=>f.rooms.includes(index));
  paint();
  if(panel.showModal){
   if(!panel.open){
    (shadow.fullscreenElement||$('.shell')).append(panel);
    panel.append(inspect);panel.showModal();
   }
   panel.scrollTop=0;
  }else inspect.scrollIntoView({block:'nearest',behavior:motion?'smooth':'instant'});
 }
 $('#work').onclick=()=>{
  const agentId=$('#work').dataset.agent;
  if(stations.findIndex(([id])=>id===agentId)>=7){queue.open('open',agentId);return}
  const legacyQueue=page.querySelector('#ac-team-queue');if(!legacyQueue)return;
  legacyQueue.open=true;
  const item=state.team?.items?.find(i=>i.agent===agentId&&i.status==='review');
  const box=item&&document.getElementById('team-item-'+item.id);
  if(box){box.hidden=false;box.open=true}
  (box||legacyQueue).scrollIntoView({block:'center'});
 };
 // All registered checks are visible without loading the 3D walk.
 const register=document.createElement('details');
 register.id='ac-register';register.className='ac-card';
 register.innerHTML='<summary>Agentstatus ophalen…</summary><div class="ac-live-list"></div>';
 host.after(register);
 function registry(rows,watches){
  const checks=watches.map(a=>{
   const due=a.next_run&&Date.now()-Date.parse(a.next_run)>300000;
   const running=a.status==='running',stuck=running&&!(Date.now()-Date.parse(a.last_started)<1800000);
   const stale=state.offline||state.extraError||stuck||(a.status==='done'&&due);
   return {id:a.id,name:specialists.find(x=>x[0]===a.id)?.slice(1,3).join(' · ')||a.id,detail:a.step,last:a.last_finished,next:a.next_run,
    state:stale?'stale':a.status==='done'&&!Date.parse(a.last_finished)?'unknown':a.status};
  });
  const items=[...rows,...checks],list=register.lastChild;
  const key=JSON.stringify(items.map(r=>[r.id,r.detail,r.state,r.last,r.next]));
  if(key===register.dataset.key)return;
  register.dataset.key=key;
  const trouble=items.filter(r=>['error','stale'].includes(r.state)).length;
  register.firstChild.textContent='Alle agents en controles ('+items.length+')'+(trouble?' · '+trouble+' na te kijken':'');
  const opened=new Set([...list.children].filter(x=>x.open).map(x=>x.dataset.watch));
  list.replaceChildren();
  const rank={running:1,error:2,stale:3,queued:4};
  for(const item of items.sort((a,b)=>(rank[a.state]||5)-(rank[b.state]||5))){
   const entry=document.createElement('details'),head=document.createElement('summary');
   const name=document.createElement('b'),status=document.createElement('span'),when=document.createElement('small');
   name.textContent=item.name;status.textContent=names[item.state]||names.unknown;
   when.textContent=stamp(item.last);head.append(name,status,when);
   const detail=document.createElement('p');
   detail.textContent=[item.detail,item.last?'Laatste uitvoering '+stamp(item.last):'',item.next?'Volgende uitvoering '+stamp(item.next):''].filter(Boolean).join(' · ');
   entry.dataset.watch=item.id;entry.open=opened.has(item.id);entry.append(head,detail);
   if(item.index!==undefined){
    const show=document.createElement('button');show.className='btn subtle';show.textContent='Open agent';
    show.onclick=()=>choose(item.id);entry.append(show);
   }
   list.append(entry);
  }
 }
 function paint(){
  if(disposed||!page.isConnected)return;
  const combined=state;
  const rows=statusRows(combined);
  for(const row of rows){
   const work=row.index>=7?(combined.actions||[]).filter(a=>!a.resolved&&a.agent===row.id)
    :(combined.team?.items||[]).filter(a=>a.status==='review'&&a.agent===row.id);
   row.handover=work.map(a=>({title:a.title||a.subject||'Te beoordelen',priority:a.priority||2,gmail:a.gmail_id||''})).sort((a,b)=>a.priority-b.priority);
  }
  priorities(rows,window.DATA);
  const busy=rows.filter(r=>r.state==='running');
  const current=rows.find(r=>r.id===chosen)||rows[12];
  typeset(floor,rows,shadow,choose,i=>{floor=i;chosen=stations[floors[i]?.rooms[0]??12][0];paint();map.focusFloor()});
  currentRows=rows;roaming?.update(rows,state.extra||[]);
  if(!roaming)map.paint(rows,current.id,floor,motion);
  queue.render(combined);
  const bar=$('#busy');
  const recent=rows.filter(r=>Date.parse(r.last)&&['done','scheduled'].includes(r.state)).sort((a,b)=>Date.parse(b.last)-Date.parse(a.last)).slice(0,5);
  const fallback=!syncAt?'Gegevens ophalen…':state.offline?'Offline · laatste bekende gegevens':!recent.length?'Geen bevestigde uitvoering.':'';
  activityRows=busy.length?busy:fallback?[]:recent;
  const activity=JSON.stringify([fallback,activityRows.map(r=>[r.id,r.detail,r.state,r.last,r.start])]);
  if(bar.dataset.key!==activity){
   bar.dataset.key=activity;bar.dataset.item='';activityStart=Date.now();
   bar.classList.toggle('active',!!busy.length);bar.replaceChildren();
   bar.setAttribute('aria-live','off');
   const label=document.createElement('b');
   label.textContent=busy.length?'Nu bezig':activityRows.length?'Recent klaar':fallback;
   bar.append(label);
   if(busy.length){
    for(const r of busy){
     const b=document.createElement('button'),timer=document.createElement('time');
     timer.dateTime=r.start;
     b.append(r.name+' · ',timer,' · '+r.detail);b.title=r.detail;b.onclick=()=>choose(r.id);bar.append(b);
    }
   }else if(activityRows.length)bar.append(document.createElement('button'));
  }
  showActivity();
  $('#detail').hidden=current.index>=7;
  $('#detail').onclick=()=>{const el=page.querySelectorAll('.ac-station')[current.index];if(el){el.open=true;el.scrollIntoView({block:'center'});el.querySelector('summary').focus({preventScroll:true})}};
  $('#work').dataset.agent=current.id;
  const watches=(combined.extra||[]).filter(a=>a.id.startsWith('watch-'));
  registry(rows,watches);
  const activeWatches=watches.filter(a=>a.status==='running'&&Date.now()-Date.parse(a.last_started)<1800000&&!state.offline&&!state.extraError);
  txt($('#counts'),rows.length+' op de kaart · '+watches.length+' controles · '+(busy.length+activeWatches.length)+' bezig');
  const connection=$('#connection'),ok=live&&!state.offline&&!state.teamError&&!state.contactError&&!state.jobError&&!state.extraError&&!!syncAt;
  connection.dataset.ok=ok;
  txt(connection,state.offline?'Offline':!syncAt?'Verbinden…':state.teamError||state.contactError||state.jobError||state.extraError?'Deels beschikbaar':ok?'Live':'Elke 30 sec.');

  selectedRow=current;tick();
  $('#inspect').dataset.state=current.state;
  txt($('#name'),current.name);txt($('.line .status'),names[current.state]);
  txt($('#desc'),current.role);
  txt($('#task'),(current.state==='running'?'Nu · ':current.state==='stale'?'Laatst bekend · ':'')+current.detail);
  txt($('#error'),current.error);
  const report=$('#report'),copy=$('#copy'),link=$('#link');
  report.hidden=!current.report;txt(report,current.report||'');
  txt($('#schedule'),current.cadence?('Elke '+(current.cadence===1?'minuut':current.cadence%60===0?current.cadence/60+' uur':current.cadence+' minuten')+' · '+Number(current.checks||0)+' controles'):['reply','inbox'].includes(current.id)?'Via de gekoppelde automatisering':'');
  $('#google').hidden=current.id!=='calendar';
  $('#review').hidden=current.id!=='ceo';
  $('#review').onclick=()=>{const q=page.querySelector('#ac-team-queue');if(q){q.open=true;q.scrollIntoView({block:'start'});q.querySelector('[data-filter=todo]')?.click()}};
  const target={ceo:['Actielijst',()=>queue.open()],billing:['Bekijk facturen',()=>queue.open('bills')],quotes:['Bekijk offertes',()=>queue.open('quotes')],planner:['Eigen taken',()=>queue.open('mine')],calendar:['HQ-agenda',()=>window.go('agenda')],clients:['Klanten',()=>window.go('customers')],imports:['Naar import',()=>window.go('n8nimports')],dedupe:['Pipeline',()=>window.go('pipeline')],quality:['Pipeline',()=>window.go('pipeline')],followup:['Pipeline',()=>window.go('pipeline')],whatsapp:['Controleer prospect',()=>window.go('pipeline')],lead:['Leadzoeker',()=>window.go('websiteleads')]}[current.id];
  link.hidden=!target;if(target){txt(link,target[0]);link.onclick=target[1]}
  copy.hidden=!current.report||!['content','whatsapp','proposals','social'].includes(current.id)||current.report.startsWith('Geen bijkomende');
  txt(copy,'Tekst kopiëren');copy.onclick=async()=>{try{await navigator.clipboard.writeText(current.report);txt(copy,'Gekopieerd')}catch{txt(copy,'Selecteer de tekst hierboven')}};
  
  txt($('#last'),stamp(current.last));txt($('#next'),stamp(current.next));
  $('#work').hidden=!current.review;txt($('#work'),current.review+' te bekijken');
  txt($('#info'),(syncAt?'Bijgewerkt om '+new Date(syncAt).toLocaleTimeString('nl-BE',{timeZone:'Europe/Brussels'})+' · ':'')+'Brusselse tijd. De tijden bij de bureaus tonen de laatste controle. Gele cijfers geven open acties aan. Pauzes zijn animaties.'+(state.jobError?' Opdrachtenlog niet bereikbaar.':''));
  const history=rows.filter(r=>r.last||r.state==='running').map(r=>({...r,at:r.state==='running'?r.start:r.last})).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at)).slice(0,4);
  const events=$('#events'),key=JSON.stringify(history.map(r=>[r.id,r.state,r.at]));
  if(key!==events.dataset.key){
   events.dataset.key=key;events.replaceChildren();
   for(const r of history){
    const b=document.createElement('button'),t=document.createElement('time');
    b.textContent=r.name+(r.state==='running'?' bezig':r.state==='error'?' · fout':'');
    t.textContent=stamp(r.at);b.append(t);b.onclick=()=>choose(r.id);events.append(b);
   }
   if(!history.length)events.textContent='Nog geen activiteit ontvangen.';
  }
 }
 function update(data){
  if(disposed)return;
  Object.assign(state,data);
  if(data.extra||data.team||data.runs||data.jobs)syncAt=Date.now();
  if(data.extra||data.actions||data.extraError)window.MarleoAlerts?.officeUpdate(data);
  paint();page.tryTarget?.();
 }
 async function extra(){
  const seq=++extraSeq;
  try{
   const [agents,actions]=await window.MarleoAlerts.timeout(Promise.all([
    client.from('hq_office_agents').select('id,status,step,last_started,last_finished,next_run,report,cadence_minutes,checks').eq('user_id',owner),
    client.from('hq_office_actions').select('id,agent,title,body,priority,gmail_id,resolved,created_at').eq('user_id',owner).order('resolved').order('priority').order('created_at',{ascending:false}).limit(1000)
   ]));
   if(seq!==extraSeq)return;
   const data={extraError:!!(agents.error||actions.error)};
   if(!agents.error&&agents.data)data.extra=agents.data.filter(window.MarleoAlerts.real);
   if(!actions.error&&actions.data)data.actions=actions.data.filter(window.MarleoAlerts.real);
   update(data);
  }catch{if(seq===extraSeq)update({extraError:true})}
 }
 async function jobs(){

  extra();
  const seq=++jobSeq;
  try{
   const r=await window.MarleoAlerts.timeout(client.from('hq_agent_jobs').select('id,kind,status,step,started_at,updated_at,finished_at,error').eq('user_id',owner).order('updated_at',{ascending:false}).limit(30));
   if(r.error)throw r.error;
   if(seq===jobSeq)update({jobs:r.data.filter(window.MarleoAlerts.real),jobError:false});
  }catch{if(seq===jobSeq)update({jobError:true})}
 }
 function reconcile(){
  clearTimeout(timer);
  timer=setTimeout(()=>{if(!disposed&&!document.hidden)refresh()},850);
 }
 function change(table,row){
  if(disposed||row.user_id!==owner||!window.MarleoAlerts.real(row))return;
  if(table==='hq_office_agents'&&row.id?.startsWith('watch-')){
   // One snapshot for all checks in this transaction.
   clearTimeout(watchTimer);watchTimer=setTimeout(()=>{if(!disposed)extra()},350);return
  }
  if(table==='hq_office_agents'){
   ++extraSeq;
   const previous=state.extra?.find(x=>x.id===row.id);
   update({extra:[{...previous,...row},...(state.extra||[]).filter(x=>x.id!==row.id)],extraError:false});
  }else if(table==='hq_team_agents'&&state.team){
   const list=state.team.agents;
   state.team.agents=list.map(a=>a.id===row.id?{...a,...row,error:row.status==='error'?a.error:null}:a);
   update({teamError:false});
  }else if(table==='hq_agent_jobs'){
   ++jobSeq;
   update({jobs:[row,...state.jobs.filter(j=>j.id!==row.id)].slice(0,30),jobError:false});
  }else if(table==='hq_contact_agent_runs'&&!row.dry_run){
   update({runs:[row,...(state.runs||[])].slice(0,20),contactError:false});
  }
  reconcile();
 }
 function connect(){
  if(!client?.channel||disposed)return;
  try{
   channel=client.channel('office-'+crypto.randomUUID());
   for(const [table,event] of [['hq_office_agents','UPDATE'],['hq_office_actions','*'],['hq_team_agents','UPDATE'],['hq_agent_jobs','*'],['hq_contact_agent_runs','INSERT'],['monitor_checks','INSERT']]){
    channel.on('postgres_changes',{schema:'public',table,event,filter:'user_id=eq.'+owner},e=>change(table,e.new||{}));
   }
   channel.subscribe(s=>{live=s==='SUBSCRIBED';paint();if(live)reconcile()});
  }catch{live=false;paint()}
 }
 function visibility(){
  state.offline=!navigator.onLine;paint();

 }
 function dispose(){
  if(disposed)return;disposed=true;roaming?.dispose();clearInterval(ticker);close();clearTimeout(timer);clearTimeout(watchTimer);map.dispose();observer.disconnect();
  document.removeEventListener('visibilitychange',visibility);
  window.removeEventListener('online',visibility);window.removeEventListener('offline',visibility);
  if(channel)client.removeChannel(channel);
 }
 const observer=new MutationObserver(()=>{if(!host.isConnected)dispose()});
 observer.observe(page.parentElement,{childList:true});
 document.addEventListener('visibilitychange',visibility);
 window.addEventListener('online',visibility);window.addEventListener('offline',visibility);
 state.offline=!navigator.onLine;paint();connect();
 page.office={update,jobs,choose,openAction:(id,agent)=>state.actions&&queue.open('open',agent,id)};
 page.tryTarget?.();
 const url=new URL(location.href);
 if(url.searchParams.get('view')==='agentcenter'&&url.searchParams.get('walk')==='1'){
  requestAnimationFrame(()=>{if(!disposed&&host.isConnected)enter.click()});
 }
}
