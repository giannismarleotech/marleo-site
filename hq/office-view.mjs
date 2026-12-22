import {floors,typeset,floorCss} from './office-floors.mjs?v=20261222-office24';
import {prepareWork} from './office-work.mjs?v=20261222-office24';
import {breaks,loungeCss} from './office-lounge.mjs?v=20261222-office24';
import {actionQueue} from './office-actions.mjs?v=20261222-office24';
import {room,skyline} from './office-art.mjs?v=20261222-office24';
import {names,stations,statusRows} from './office-status.mjs?v=20261222-office24';
const stamp=t=>Date.parse(t)?new Intl.DateTimeFormat('nl-BE',{timeZone:'Europe/Brussels',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}).format(new Date(t)):'—';
const txt=(n,v)=>{if(n.textContent!==v)n.textContent=v};
const styles=`
:host{display:block;container-type:inline-size;margin:0 0 18px;font:14px/1.45 system-ui,sans-serif;letter-spacing:normal;color:#f8f8ff;-webkit-text-fill-color:currentColor;text-align:left;min-width:0}
*{box-sizing:border-box}button{font:inherit;cursor:pointer;color:inherit;letter-spacing:normal;border:0;background:none;padding:0;text-align:left}button:focus-visible{outline:3px solid #fff;outline-offset:1px}button:hover{color:white}button[hidden]{display:none}
.shell{background:#0b1021;border-radius:20px;overflow:hidden;border:1px solid #313857}
.top,.actions,.meta,.line,.tabs{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.top{justify-content:space-between;padding:15px 20px;gap:8px}.top b{font-size:18px}.top span{color:#bbcae7;font-size:13px}
#connection:before,.status:before{content:'';display:inline-block;width:7px;height:7px;border-radius:99px;background:currentColor;margin:0 7px 1px 0}
#connection[data-ok=true]{color:#79e6c6}.top button,.actions button{background:#26314d;padding:9px 13px;border-radius:10px;font-weight:600;font-size:13px}
.top button:hover,.actions button:hover{background:#41486b}
.layout{display:grid;grid-template-columns:minmax(0,1fr) clamp(265px,26%,365px)}
.art{position:relative;isolation:isolate;overflow:hidden;background:linear-gradient(180deg,#131e42,#605285 36%,#fc9876 65%,#3f3258 88%);display:flex;flex-direction:column;justify-content:end;align-items:center;padding:0 4% 12px}
.sky{position:absolute;width:100%;height:100%;inset:0;z-index:-1}
.brand{font-size:clamp(23px,3cqw,38px);font-weight:850;letter-spacing:-.06em;display:flex;gap:6px;align-items:center;padding:14px 0 9px;position:relative;text-shadow:0 1px 18px #ffa3da66}
.brand em{font-style:normal;color:#ff946a;background:linear-gradient(90deg,#ff982e,#ff427c);background-clip:text;-webkit-text-fill-color:transparent}.brand svg{width:1.04em}
.tower{width:100%;position:relative;display:grid;grid-template-columns:repeat(8,1fr);gap:8px;padding:8px 0;background:linear-gradient(90deg,transparent 11%,#141930 11% 89%,transparent 89%)}
.tower:before,.tower:after{content:'';position:absolute;z-index:-1;left:8%;top:-1px;width:84%;height:8px;background:linear-gradient(#bbb9cb,#5f6179 32%,#2d334c 38%,#101934);border-top:2px solid #ffa483;border-radius:12px 12px 2px 2px;box-shadow:0 -1px 9px #fd7067a6}
.tower:after{left:16%;width:5px;height:48px;top:-50px;background:#a4a4b9;border-top:4px solid #ff3956;box-shadow:8px 20px #686f89;animation:signal 3s ease-in-out infinite}
.room{position:relative;min-width:0;grid-column:span 2;background:#11182d;box-shadow:0 0 0 5px #11182d;transition:filter .2s,transform .2s}
.room:first-child{grid-column:2/span 2}
.room svg{width:100%;display:block}
.room:hover{filter:brightness(1.2)}
.room[aria-pressed=true]{outline:2px solid #ffaf83;outline-offset:1px;z-index:2;border-radius:3px}
.room b,.room .status{display:block;padding:0 9px}
.room b{font-size:clamp(13px,1.3cqw,17px);margin-top:5px}
.status{color:#bfcee7;font-size:12px;font-weight:550;margin-bottom:6px}
[data-state=running] .status{color:#66f4c1}
[data-state=error] .status,[data-state=stale] .status{color:#ffb48c}
[data-state=done] .status{color:#9edbfc}
.room[data-state=running] svg{filter:brightness(1.25)}
.room[data-state=paused] svg,.room[data-state=unknown] svg{filter:saturate(.5) brightness(.77)}
.room[data-state=running] .typing{transform-origin:78px 75px;animation:type .28s ease-in-out infinite alternate}
.room[data-state=running] .screen{filter:drop-shadow(0 0 4px #81ffe0)}
.scan{opacity:0}.room[data-state=running] .scan{animation:scan 1.7s ease-in-out infinite}
.head{transform-origin:76px 67px;animation:think 7s ease-in-out infinite}.eye{animation:blink 5s infinite;transform-origin:91px 51px}
.room[data-state=running] .head{animation-duration:1.4s}
.room[data-state=running] .status:before{animation:pulse 1.4s infinite}
.room[data-state=error]:after{content:'!';position:absolute;top:7px;right:7px;font-size:13px;line-height:20px;width:20px;background:#ffb48c;color:#271c30;text-align:center;border-radius:50%;font-weight:900}
@keyframes type{to{transform:rotate(-8deg)}}
@keyframes think{45%{transform:rotate(3deg)}70%{transform:rotate(-2deg)}}
@keyframes blink{0%,94%,100%{transform:scaleY(1)}96%{transform:scaleY(.06)}}
@keyframes signal{50%{border-color:#fffae7}}
@keyframes scan{0%,100%{opacity:0}50%{opacity:1}90%{transform:translateY(24px)}}
@keyframes pulse{50%{box-shadow:0 0 9px 2px #5affa6}}
.still *,.still *:before,.still *:after{animation-play-state:paused!important}
.foot{height:13px;background:linear-gradient(90deg,#ff8b38,#ff468b);width:103%;border-radius:1px 1px 12px 12px;border-top:4px solid #383e58;border-bottom:6px solid #10142a}
aside{background:#161f35;padding:20px;overflow-wrap:anywhere;display:flex;flex-direction:column;gap:10px}
.line{justify-content:space-between;gap:6px}.line b{font-size:21px}.line .status{margin:0}
#desc,.meta,#last,#next,#info{font-size:13px;color:#c0cce2}
#task{font-size:15px;line-height:1.5;margin:2px 0}
#error{color:#ffc19d;font-size:13px;white-space:pre-wrap}#error:empty{display:none}
#detail{background:#ffd4b1;color:#291c28}
.actions{gap:7px}.meta{justify-content:space-between;gap:6px}.meta b{color:#eaf1ff;font-weight:550}
#history{border-top:1px solid #39425a;margin-top:6px;padding-top:12px}
#history strong{font-size:13px}
#events button{display:flex;justify-content:space-between;align-items:center;width:100%;gap:8px;border-bottom:1px solid #ffffff0f;color:#e3eaff;min-height:36px;font-size:12px}
#events button:hover{color:#ffc88c}#events time{font-variant-numeric:tabular-nums;color:#c0cce2;white-space:nowrap}#info{font-size:12px;padding:10px 18px}
@container(max-width:940px){.layout{grid-template-columns:1fr}aside{display:grid;grid-template-columns:1fr 1fr;gap:6px 20px}aside>*{grid-column:1}#history{grid-column:2;grid-row:1/8;border:0;padding:0;margin:0}.art{padding-inline:6%}}
@container(max-width:610px){.top{padding:10px 12px}.top span,.top button{font-size:12px}.top b{font-size:16px}.tabs{gap:8px}.art{padding-inline:5%}.tower{grid-template-columns:repeat(4,1fr);gap:7px}.room:first-child{grid-column:span 2}.room:last-child{grid-column:2/span 2}.room b,.room .status{padding:0 5px}.room .status{font-size:11px}.tower:before{left:-3%;width:106%}.tower:after{left:4%}.brand{font-size:22px}.room svg{max-height:106px}aside{display:flex;padding:15px}#history{margin-top:8px}#events button{min-height:42px}.room b{margin-top:2px}.room .status{margin-bottom:3px}.foot{width:63%}.tower{background:linear-gradient(90deg,transparent 24%,#141930 24% 76%,transparent 76%)}}
`;
const mark='<svg viewBox="0 0 40 44" fill="none" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round"><defs><linearGradient id="brand" x2="1" y2="1"><stop stop-color="#ff992e"/><stop offset="1" stop-color="#ff297c"/></linearGradient></defs><path stroke="url(#brand)" d="M20 2L38 12V32L20 42L2 32V12ZM14 17L10 22L14 27M26 17L30 22L26 27M23 15L17 29"/></svg>';
export function showOffice(page,client,owner,refresh){
 const host=document.createElement('div');host.id='agent-office';
 page.querySelector('#ac-message').before(host);
 const shadow=host.attachShadow({mode:'open'});
 shadow.innerHTML=`<style>${styles}${loungeCss}${floorCss}</style><section class="shell" aria-label="Marleo-kantoor">
 <div class="top"><div class="tabs"><b>Werkvloer</b><span id="counts"></span></div><div class="tabs"><span id="connection"></span><button id="jump">Acties</button><button id="motion"></button></div></div>
 <div id="summary"></div><div id="busy" aria-live="polite"></div><div id="floors" role="group" aria-label="Afdelingen"></div><div class="layout"><div class="art">${skyline()}<div class="brand">${mark}<span>marleo<em>.tech</em></span></div>
 <div id="lounge"></div><div class="tower">${floors.flatMap(f=>f.rooms).map(i=>'<button class="room" data-index="'+i+'" style="--offset:-'+i*.64+'s" aria-controls="inspect">'+room(i)+'<b>'+stations[i][1]+'</b><span class="status"></span><span class="seat"></span></button>').join('')}</div>
 <div class="foot"></div></div>
 <aside id="inspect"><div class="line"><b id="name"></b><span class="status"></span></div>
 <div id="desc"></div><div id="task" aria-live="polite"></div><div id="error"></div><div id="schedule"></div><div id="report"></div>
 <div class="meta">Laatste uitvoering <b id="last"></b></div><div class="meta">Volgende uitvoering <b id="next"></b></div>
 <div class="actions"><button id="review" hidden>Goedkeuringen</button><button id="copy" hidden>Tekst kopiëren</button><button id="link" hidden></button><a id="google" hidden target="_blank" rel="noopener noreferrer" href="https://calendar.google.com/calendar/u/?authuser=giannismarleotech%40gmail.com">Google Agenda</a><button id="detail">Details en bediening</button><button id="work"></button></div>
 <div id="history"><strong>Recente activiteit</strong><div id="events"></div></div></aside></div>
 <div id="info"></div><section id="tasks"></section></section>`;
 const $=s=>shadow.querySelector(s),rooms=[...shadow.querySelectorAll('.room')];
 let state={jobs:[]},chosen=null,turn=0,floor=0,extraSeq=0,channel,live=false,timer,disposed=false,syncAt=0,jobSeq=0;
 const queue=actionQueue(shadow,client,owner,extra);
 let local=prepareWork(window.DATA);
 function arrange(){
  const localIds=local.agents.filter(a=>!state.extra?.some(x=>x.id===a.id&&x.status!=='waiting')).map(a=>a.id);
  const localItems=local.actions.filter(a=>localIds.includes(a.agent)).map(a=>{
   try{return {...a,resolved:localStorage.getItem('hq-done-'+owner+a.id)==='1'}}catch{return a}
  });
  return {...state,extra:[...local.agents.filter(a=>localIds.includes(a.id)),...(state.extra||[])],
   actions:[...(state.actions||[]),...localItems].sort((a,b)=>a.priority-b.priority)};
 }
 let motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
 function showMotion(){ $('.shell').classList.toggle('still',!motion);txt($('#motion'),motion?'Animatie uit':'Animatie aan') }
 showMotion();$('#motion').onclick=()=>{motion=!motion;showMotion()};
 function choose(id){
  chosen=id;
  const index=stations.findIndex(([key])=>key===id);
  if(floors[floor]&&!floors[floor].rooms.includes(index))floor=floors.findIndex(f=>f.rooms.includes(index));
  paint();
  if(host.clientWidth<941)$('#inspect').scrollIntoView({block:'nearest',behavior:motion?'smooth':'instant'});
 }
 rooms.forEach(b=>b.onclick=()=>choose(stations[b.dataset.index][0]));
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
 function paint(){
  if(disposed||!page.isConnected)return;
  const combined=arrange();
  const rows=statusRows(combined);
  const busy=rows.filter(r=>r.state==='running');
  const current=rows.find(r=>r.id===chosen)||rows[12];
  typeset(floor,rows,shadow,choose,i=>{floor=i;chosen=stations[floors[i]?.rooms[0]??12][0];paint()});
  breaks(shadow,rows,turn,choose);
  queue.render(combined);
  const bar=$('#busy');
  const recent=rows.filter(r=>r.last&&r.cadence&&r.state==='done').sort((a,b)=>Date.parse(b.last)-Date.parse(a.last))[0];
  const activity=busy.map(r=>r.name+' · '+r.detail).join('|')||(!syncAt?'Gegevens ophalen…':state.offline?'Offline · laatste bekende gegevens':rows.some(r=>r.state==='unknown'||r.state==='stale')?'Geen bevestigde uitvoering · sommige statussen ontbreken':recent?'Geen taak bezig · laatste controle door '+recent.name+' om '+stamp(recent.last):'Het team wacht op de volgende opdracht.');
  if(bar.dataset.key!==activity){
   bar.dataset.key=activity;bar.classList.toggle('active',!!busy.length);bar.textContent=busy.length?'Nu bezig':activity;
   for(const r of busy){const b=document.createElement('button');b.textContent=r.name+' · '+r.detail;b.onclick=()=>choose(r.id);bar.append(b)}
  }
  $('#detail').hidden=current.index>=7;
  $('#detail').onclick=()=>{const el=page.querySelectorAll('.ac-station')[current.index];if(el){el.open=true;el.scrollIntoView({block:'center'});el.querySelector('summary').focus({preventScroll:true})}};
  $('#work').dataset.agent=current.id;
  txt($('#counts'),rows.length+' agents · '+busy.length+' bezig');
  const connection=$('#connection'),ok=live&&!state.offline&&!state.teamError&&!state.contactError&&!state.jobError&&!state.extraError&&!!syncAt;
  connection.dataset.ok=ok;
  txt(connection,state.offline?'Offline':!syncAt?'Verbinden…':state.teamError||state.contactError||state.jobError||state.extraError?'Deels beschikbaar':ok?'Live':'Elke 30 sec.');
  for(const b of rooms){
   const r=rows[b.dataset.index];b.dataset.state=r.state;b.setAttribute('aria-pressed',String(r.id===current.id));
   txt(b.querySelector('.status'),names[r.state]);b.title=r.detail;
  }
  $('#inspect').dataset.state=current.state;
  txt($('#name'),current.name);txt($('.line .status'),names[current.state]);
  txt($('#desc'),current.role);
  txt($('#task'),(current.state==='running'?'Nu · ':current.state==='stale'?'Laatst bekend · ':'')+current.detail);
  txt($('#error'),current.error);
  const report=$('#report'),copy=$('#copy'),link=$('#link');
  report.hidden=!current.report;txt(report,current.report||'');
  txt($('#schedule'),current.cadence?('Elke '+(current.cadence===1?'minuut':current.cadence%60===0?current.cadence/60+' uur':current.cadence+' minuten')+' · '+current.checks+' controles'):['reply','inbox'].includes(current.id)?'Elk uur via Gmail':'');
  $('#google').hidden=current.id!=='calendar';
  $('#review').hidden=current.id!=='ceo';
  $('#review').onclick=()=>{const q=page.querySelector('#ac-team-queue');if(q){q.open=true;q.scrollIntoView({block:'start'});q.querySelector('[data-filter=todo]')?.click()}};
  const target={ceo:['Actielijst',()=>queue.open()],billing:['Bekijk facturen',()=>queue.open('bills')],quotes:['Bekijk offertes',()=>queue.open('quotes')],planner:['Eigen taken',()=>queue.open('mine')],calendar:['HQ-agenda',()=>window.go('agenda')],clients:['Klanten',()=>window.go('customers')],imports:['Naar import',()=>window.go('n8nimports')],dedupe:['Pipeline',()=>window.go('pipeline')],quality:['Pipeline',()=>window.go('pipeline')],followup:['Pipeline',()=>window.go('pipeline')],whatsapp:['Controleer prospect',()=>window.go('pipeline')],lead:['Leadzoeker',()=>window.go('websiteleads')]}[current.id];
  link.hidden=!target;if(target){txt(link,target[0]);link.onclick=target[1]}
  copy.hidden=!current.report||!['content','whatsapp','proposals','social'].includes(current.id)||current.report.startsWith('Geen bijkomende');
  txt(copy,'Tekst kopiëren');copy.onclick=async()=>{try{await navigator.clipboard.writeText(current.report);txt(copy,'Gekopieerd')}catch{txt(copy,'Selecteer de tekst hierboven')}};
  
  txt($('#last'),stamp(current.last));txt($('#next'),stamp(current.next));
  $('#work').hidden=!current.review;txt($('#work'),current.review+' te bekijken');
  txt($('#info'),(syncAt?'Bijgewerkt om '+new Date(syncAt).toLocaleTimeString('nl-BE',{timeZone:'Europe/Brussels'})+' · ':'')+'Tijden in Brussel. Pauzes zijn animaties. De klok toont de laatste controle en de volgende planning. Contacten en Websites melden het resultaat na afloop.'+(state.jobError?' Opdrachtenlog niet bereikbaar.':''));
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
  Object.assign(state,data);syncAt=Date.now();paint();
 }
 async function extra(){
  const seq=++extraSeq;
  try{
   const [agents,actions]=await Promise.all([
    client.from('hq_office_agents').select('id,status,step,last_started,last_finished,next_run,report,cadence_minutes,checks').eq('user_id',owner),
    client.from('hq_office_actions').select('id,agent,title,body,priority,gmail_id,resolved,created_at').eq('user_id',owner).order('resolved').order('priority').order('created_at',{ascending:false}).limit(1000)
   ]);
   if(agents.error||actions.error)throw Error();
   if(seq===extraSeq)update({extra:agents.data,actions:actions.data,extraError:false})
  }catch{if(seq===extraSeq)update({extraError:true})}
 }
 async function jobs(){
  local=prepareWork(window.DATA);
  extra();
  const seq=++jobSeq;
  try{
   const r=await client.from('hq_agent_jobs').select('id,kind,status,step,started_at,updated_at,finished_at,error').eq('user_id',owner).order('updated_at',{ascending:false}).limit(30);
   if(r.error)throw r.error;
   if(seq===jobSeq)update({jobs:r.data,jobError:false});
  }catch{if(seq===jobSeq)update({jobError:true})}
 }
 function reconcile(){
  clearTimeout(timer);
  timer=setTimeout(()=>{if(!disposed&&!document.hidden)refresh()},850);
 }
 function change(table,row){
  if(disposed||row.user_id!==owner)return;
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
  if(!disposed&&!document.hidden&&!state.offline)refresh();
 }
 function dispose(){
  disposed=true;clearTimeout(timer);clearInterval(rotation);observer.disconnect();
  document.removeEventListener('visibilitychange',visibility);
  window.removeEventListener('online',visibility);window.removeEventListener('offline',visibility);
  if(channel)client.removeChannel(channel);
 }
 const rotation=setInterval(()=>{if(!host.isConnected){dispose();return}if(!document.hidden&&motion){turn++;paint()}},24000);
 const observer=new MutationObserver(()=>{if(!host.isConnected)dispose()});
 observer.observe(page.parentElement,{childList:true});
 document.addEventListener('visibilitychange',visibility);
 window.addEventListener('online',visibility);window.addEventListener('offline',visibility);
 state.offline=!navigator.onLine;paint();connect();
 page.office={update,jobs};
}
