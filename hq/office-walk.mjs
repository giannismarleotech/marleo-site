import {desktop} from './workstation.mjs?v=20261228-live3-d186a087cb';
import {annex,specialists,expand} from './specialists.mjs?v=20261222-h10';
import {rooms,solids,onFloor} from './complex.mjs?v=20261222-h10';
import * as T from './vendor/three.module.min.js';
import {campus} from './interior.mjs?v=20261228-live3-d186a087cb';
import {desks,W,D} from './office-world.mjs?v=20261222-xl2';
import {stations,names} from './office-status.mjs?v=20261228-live3-d186a087cb';
import {levels,lifts,lobby,limits,fixed,zones,altStops} from './tower.mjs?v=20261222-h10';
import {television} from './screens.mjs?v=20261222-h10';
import {crew} from './crew.mjs?v=20261228-live3-d186a087cb';
import {stationFor,footprint,hall,suite} from './suites.mjs?v=20261222-h10';
import {entrance,liftControl} from './lift.mjs?v=20261222-h10';
const markup="<style>\n:host{display:block;color:white;font:14px/1.4 system-ui,sans-serif;--bg:#0b1528ed;--edge:#98bbee44}\n*{box-sizing:border-box}\n#office{position:absolute;inset:0;overflow:hidden;overscroll-behavior:none;background:#0d192d;user-select:none;-webkit-user-select:none}\n#view{display:block;width:100%;height:100%;cursor:grab;outline:none;touch-action:none}\n#view:active{cursor:grabbing}\nheader,footer,.card,#map,#joystick,#help{position:absolute;z-index:2;background:var(--bg);border:1px solid var(--edge);border-radius:16px;box-shadow:0 6px 26px #02061b4a;backdrop-filter:blur(14px)}\nheader,footer{display:flex;align-items:center;gap:6px;padding:7px;top:15px;left:16px;right:16px}\nfooter{top:auto;bottom:15px;left:50%;right:auto;transform:translateX(-50%);white-space:nowrap;max-width:96vw}\n.logo{margin:0 7px;font-size:19px;font-weight:840;letter-spacing:-.7px}.logo b{background:linear-gradient(110deg,#ff9b55,#ff447f);background-clip:text;-webkit-background-clip:text;color:transparent;filter:drop-shadow(0 0 7px #ff5b5b59)}.logo span{font-size:11px;margin-left:8px;letter-spacing:.11em}\n#source{margin-right:auto;line-height:1.2;color:#b8cce4;font-size:11px}\nbutton,select{cursor:pointer;background:#233551;color:white;font:600 13px system-ui;border:1px solid #90abdc30;border-radius:10px;padding:10px 12px;min-height:39px}\nselect{max-width:180px}button:hover,select:hover{background:#364d73}button:active{transform:translateY(1px)}button:focus-visible,select:focus-visible{outline:2px solid #ffbc8f}\n#home{background:#ff986e;color:#26192b}\n#map{right:16px;top:88px;padding:8px;width:153px;cursor:crosshair;touch-action:none}\n#map.large{width:min(72vw,70vh,620px);z-index:4}\n#joystick{left:25px;bottom:29px;width:114px;height:114px;border-radius:60px;background:#08163499;touch-action:none;cursor:move;display:grid;place-items:center;box-shadow:inset 0 0 0 7px #c7dafa14}\n#joystick:before{content:'▲';position:absolute;top:6px;color:#ffbe87;font-size:13px}\n#stick{width:46px;height:46px;border-radius:50%;background:#c9e6ffbd;border:2px solid #ffffffac;box-shadow:0 4px 10px #02081754;pointer-events:none}\n#help{top:88px;left:16px;padding:10px 14px;max-width:350px;color:#e3efff;font-size:13px}\n#help strong{display:block;margin-bottom:4px;color:#ffc489}\n.card{bottom:25px;right:16px;width:min(315px,30vw);padding:15px;pointer-events:none}\n#role{color:#bfcee7;font-size:13px;margin:5px 0 10px}\n#name{font-size:18px;font-weight:750}\n#detail{color:white;border-top:1px solid #ffffff24;padding-top:8px;font-size:14px}\n#state{color:#7dfade;font-size:11px;letter-spacing:.06em;text-transform:uppercase;font-weight:bold}\n#cross{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:7px;height:7px;border-radius:50%;background:white;box-shadow:0 0 3px #000;pointer-events:none}\n#notice{position:absolute;inset:0;display:grid;place-items:center;background:#101b30;z-index:10;padding:34px;text-align:center}\n[hidden]{display:none!important}\n@media(max-width:1110px){.card{bottom:90px}#source{max-width:152px}.logo span{display:none}header{gap:4px}button,select{font-size:12px;padding:8px}}\n@media(max-width:760px){header{flex-wrap:wrap;inset:7px 7px auto;padding:5px}.logo{font-size:16px;margin:0 3px}#source{font-size:10px;max-width:125px}#map{width:92px;right:8px;top:113px;padding:4px}#help{top:113px;left:8px;max-width:calc(100% - 115px);font-size:12px;padding:8px}#joystick{left:10px;bottom:82px;width:94px;height:94px}.card{width:calc(100% - 130px);bottom:80px;right:8px;padding:9px}#name{font-size:15px}#role{display:none}#detail{font-size:12px;padding-top:5px;margin-top:3px}#state{font-size:10px}footer{bottom:8px;gap:4px;padding:5px}button,select{font-size:12px;padding:7px}select{max-width:145px}#map.large{width:min(75vw,39vh)}}\n@media(max-height:520px){header{flex-wrap:nowrap;inset:4px 4px auto}.logo,#source{display:none}header button,header select{flex:auto;min-width:0}#map{width:78px;top:65px}#help{top:65px}#joystick{bottom:10px}footer{bottom:6px}.card{width:230px;bottom:64px}#role{display:none}}\n\n#view{position:relative;z-index:1}#tv,#tags{position:absolute;inset:0;pointer-events:none;overflow:hidden}\n.display{position:absolute;left:0;top:0;width:1280px;height:720px;overflow:hidden;background:#0b1720;transform-origin:0 0}\n.display iframe{width:100%;height:100%;border:0;background:#10141a}\n.display span{font-size:23px;background:#0b1628dc;letter-spacing:1px;font-weight:650;position:absolute;bottom:15px;left:18px;border-left:5px solid #ff8863;padding:10px 24px}\n#tags{z-index:1}\n.tag{position:absolute;top:0;left:0;pointer-events:auto;font-size:12px;white-space:nowrap;overflow:hidden;max-width:158px;text-overflow:ellipsis;padding:7px 10px;min-height:32px;background:#101b28ed;box-shadow:0 3px 14px #0005;border:1px solid #ffffff4a;border-radius:20px}\n.tag:hover{background:#182535;border-color:#ffc189}\n.tag:before{content:\"\";display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:6px;background:#b8c2d2}\n.tag[data-status=running]:before{background:#65ffc5;box-shadow:0 0 7px #65ffc5}\n.tag[data-status=error]:before,.tag[data-status=stale]:before{background:#ff935a}\n#channels{display:flex;align-items:center;gap:6px;position:absolute;z-index:2;bottom:86px;left:50%;transform:translateX(-50%);border-radius:14px;background:var(--bg);border:1px solid var(--edge);padding:6px}\n#channels a{display:block;color:white;text-decoration:none;font-size:12px;white-space:nowrap;font-weight:650;padding:7px}\n#channels a:hover{text-decoration:underline}\n#channels:before{content:\"TV\";color:#ffc19d;font-size:11px;letter-spacing:.1em;margin:0 4px;font-weight:750}\n#lift{background:#ffe0bf;color:#172131}\n.card{pointer-events:auto;max-height:calc(100% - 190px);overflow:auto;overscroll-behavior:contain;border-radius:18px;background:#081525f7;box-shadow:0 8px 36px #0005}\n.card #state{color:#ffd29c;padding-right:24px}\n.card[data-status=running] #state{color:#7dfade}\n#dismiss{position:absolute;right:9px;top:9px;font-size:18px;line-height:20px;min-height:28px;padding:3px 8px}\n#label,#forYou strong{display:block;color:#ffbd93;text-transform:uppercase;letter-spacing:.09em;font-size:10px;margin:12px 0 4px}\n#detail,#forYou{overflow-wrap:anywhere;white-space:pre-line;font-size:13px;border:0;padding:0}\n#forYou div{border-top:1px solid #ffffff24;padding:6px 0}\n#personFile{margin-top:11px;background:#e6edf6;color:#10243a;width:100%;min-height:34px;padding:6px 10px}\n#name{margin-top:5px}#channels:has(select:focus){z-index:5}#role{display:block}\n@media(max-width:1140px){#source,.logo span{display:none}.logo{margin-right:auto}header{justify-content:center}#where{width:150px}#lift{width:159px}}\n@media(max-width:950px){.logo{display:none}header{gap:4px}#where,#lift{max-width:22vw}#home{display:none}.card{width:260px;bottom:146px}}\n@media(max-width:760px){\nheader{display:grid;grid-template-columns:repeat(6,1fr);gap:4px}header button,header select{font-size:12px;min-height:34px;min-width:0;padding:5px}#where,#lift{max-width:none;width:100%;grid-column:span 3}#plan{grid-column:span 2}#map,#help{top:99px}\n#channels{bottom:74px;padding:4px;gap:3px;left:auto;right:10px;transform:none}#channels select{max-width:119px}#channels button,#channels select{min-height:32px;padding:4px;font-size:11px}#channels a{font-size:11px}#channels:before{display:none}\n.card{right:9px;width:min(300px,78vw);max-height:calc(100% - 255px);bottom:134px;padding:12px}#name{font-size:16px}#role{font-size:12px;margin:4px 0}#detail{font-size:12px}\n}\n@media(max-height:550px){#help{display:none}#map{width:80px}#map:not(.large):has(+ #help) {right:7px}.card{bottom:56px;max-height:calc(100% - 135px);z-index:3;max-width:230px}footer{bottom:4px}#channels{bottom:60px}}\n\n#office{background:#0a1422}.tag:hover,#personFile:hover{box-shadow:0 0 0 1px #ffb79077,0 5px 26px #ff776546} header,footer,.card,#channels{background:linear-gradient(115deg,#182637f7,#0a1422f5);box-shadow:0 8px 26px #0004,inset 0 1px 0 #ffffff12} #lift,#home{background:linear-gradient(105deg,#ffdbb0,#ff956e);box-shadow:0 2px 15px #fd70662e;color:#291a19} .card{border-color:#f6c99e42}button,select{transition:box-shadow .16s,background-color .16s,border-color .16s} \n#source{display:none}.logo{margin-right:auto;white-space:nowrap}header{justify-content:center}\n#tasks{color:#ffdcbb;background:#2c2931;white-space:nowrap}\n#todo,#landing,#journey,#call{z-index:5;position:absolute;color:#fff;border:1px solid #aebbd146;box-shadow:0 12px 52px #03091680;background:#101b29f7;border-radius:20px;backdrop-filter:blur(16px)}\n#landing,#journey,#call{left:50%;transform:translateX(-50%)}\n#call,#journey{bottom:141px;padding:12px 19px;font-weight:650;white-space:nowrap;color:#ffe0bd}\n#call{border:1px solid #ffbc8f;box-shadow:0 0 18px #ff8a4044}\n#journey{font-size:17px}\n#todo,#landing{overflow:auto;overscroll-behavior:contain;touch-action:pan-y;padding:15px;max-height:calc(100% - 112px);top:94px}\n#landing{width:min(360px,92vw)}#todo{right:13px;width:min(410px,94vw)}\n#todo>button,#landing>button{float:right;padding:0;min-height:31px;width:32px}\n#todo>strong,#landing>strong{display:block;font-size:17px;line-height:32px;margin-bottom:12px}\n#todo div,#landing div{display:grid;gap:6px;clear:both}\n#todo div button,#landing div button{text-align:left;white-space:pre-line;font-variant-numeric:tabular-nums;padding:11px 14px;font-weight:550;line-height:1.55;border-radius:11px}\n#todo div button{background:#1c2938}#todo div button:hover,#landing div button:hover{background:#31415a}\n#todo div b{font-size:13px;color:white}#todo div small{display:block;font-weight:450;font-size:12px;color:#c5d6e8}\n#todo div button[data-alert=true]{border-left:3px solid #ff976a}\n#office.travelling header,#office.travelling footer,#office.travelling #map,#office.travelling #tags,#office.travelling #joystick,#office.travelling #cross,#office.travelling .card,#office.travelling #channels{visibility:hidden}\n#office.travelling #view{pointer-events:none}\n#view{outline:none}#state{max-width:90%}\n@media(min-width:761px) and (max-width:1100px){#home,.logo{display:none}#where,#lift{max-width:19vw}header{padding:5px;gap:4px}header button,header select{font-size:12px;padding:7px}}\n@media(max-width:760px){header{grid-template-columns:repeat(6,1fr)}#tasks{grid-column:span 2}#plan{grid-column:span 1}#full,#home{display:none!important}#plan{font-size:0}#plan::after{content:\"Plan\";font-size:12px}#todo{right:3vw}#call,#journey{bottom:174px;font-size:13px}}\n@media(max-height:500px){#call,#journey{bottom:70px}#todo,#landing{max-height:calc(100% - 105px)}}\n\n\n#options{position:absolute;right:16px;top:201px;display:flex;gap:4px;z-index:3}\n#options button{background:#0d192df2;color:white;padding:5px 10px;min-height:32px;font-size:12px}\n#options button[aria-pressed=true]{color:#ffcb98;border-color:#ffad6e}\n@media(max-width:850px){#options{right:8px;top:181px}#options button{padding:5px 7px}}\n@media(max-height:500px){#options{top:128px}}\n\n#pc{margin-top:10px;width:100%;background:#ffbc91;color:#241e25;min-height:34px}\n#computer{background:#121f32;color:#f5f8ff;width:min(90vw,860px);border:1px solid #54637d;border-radius:20px;max-height:88dvh;overflow:auto;padding:16px}\n#computer::backdrop{background:#020715cc;backdrop-filter:blur(6px)}\n#desktop{display:block;width:100%;border-radius:8px;margin:12px auto}\n#pcClose{float:right}#pcName{font-weight:650;font-size:17px}\n#pcText{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.55;user-select:text;max-height:17vh;overflow:auto}\n#computer button{padding:7px 10px;min-height:32px}\n#computer button[aria-pressed=true],#computer button[aria-pressed=true]:hover{background:#ffbc91;color:#2e1828}\n#office.travelling #options{visibility:hidden}\n.display iframe{width:1920px;height:1080px;transform-origin:0 0;transform:scale(.66666667)}\n.display{background:linear-gradient(124deg,#18293f,#56283f)}\n.display:before{content:attr(data-caption);position:absolute;inset:30% 5%;font:640 65px system-ui;color:#ffeee2;text-align:center}\n</style>\n<div id=\"office\">\n<canvas tabindex=\"0\" aria-label=\"Wandel door Marleo HQ\" id=\"view\"></canvas><div id=\"cross\"></div>\n<div id=\"tv\"></div><div id=\"tags\"></div>\n<div id=\"channels\" hidden><select id=\"channel\" aria-label=\"Website op tv\"></select><button id=\"auto\"></button><a id=\"website\" rel=\"noopener noreferrer\" target=\"_blank\">Open site ↗</a></div>\n<header><div class=\"logo\">marleo<b>.tech</b><span>HQ</span></div><div id=\"source\"></div>\n<button id=\"home\">Startpunt</button><select id=\"lift\" aria-label=\"Lift naar verdieping\"></select><select id=\"where\" aria-label=\"Kies ruimte of agent\"></select><button id=\"tasks\">Werk</button><button id=\"light\">Nacht</button><button id=\"plan\">Plattegrond</button><button id=\"helpbtn\" aria-label=\"Bediening\">?</button><button id=\"full\" aria-label=\"Volledig scherm\">⛶</button><button id=\"leave\" hidden>Sluiten</button></header>\n<div id=\"options\"><button id=\"pace\" aria-label=\"Wandelsnelheid wijzigen\" title=\"Wandelsnelheid · Shift om te sprinten\">1×</button><button id=\"quality\" aria-pressed=\"false\" aria-label=\"Resolutie tot 4K\">4K</button></div><canvas id=\"map\"  width=\"984\" height=\"580\" aria-label=\"Sleep je positie op de plattegrond\"></canvas>\n<div id=\"help\"><strong>Sleep om 360° rond te kijken</strong>Wandel met de joystick, de pijltjes of WASD. Sleep op de plattegrond om je te verplaatsen. Klik op een medewerker of naam voor taken en acties. Draai je om voor de lift. Gebruik E of tik op de lift. Open Werk voor de belangrijkste acties.</div>\n<div id=\"joystick\" aria-label=\"Joystick\"><div id=\"stick\"></div></div>\n<section class=\"card\" hidden><button id=\"dismiss\" aria-label=\"Kaart sluiten\">×</button><div id=\"state\"></div><div id=\"name\"></div><div id=\"role\"></div><div id=\"label\"></div><div id=\"detail\"></div><div id=\"forYou\"></div><button id=\"pc\">Computer openen</button><button id=\"personFile\">Dossier en acties openen</button></section>\n\n<button id=\"call\" hidden>Lift bedienen · E</button>\n<section id=\"landing\" hidden><button id=\"shut\" aria-label=\"Sluiten\">×</button><strong>Kies een verdieping</strong><div></div></section>\n<div id=\"journey\" role=\"status\" hidden></div>\n<section id=\"todo\" hidden><button id=\"hide\" aria-label=\"Sluiten\">×</button><strong>Werk voor jou</strong><div></div></section>\n<footer><button id=\"minus\" aria-label=\"Uitzoomen\">−</button><button id=\"plus\" aria-label=\"Inzoomen\">+</button><button id=\"reverse\">180° draaien</button><button id=\"up\">Hoger</button><button id=\"down\">Lager</button><button id=\"pause\" aria-label=\"Animatie pauzeren\">Ⅱ</button></footer>\n<div id=\"notice\">Marleo HQ wordt opgebouwd…</div>\n</div>\n<dialog id=\"computer\" aria-labelledby=\"pcName\"><button id=\"pcClose\" aria-label=\"Computer sluiten\">✕</button><div id=\"pcName\"></div><canvas id=\"desktop\" width=\"2048\" height=\"1152\"></canvas><div><button data-tab=\"0\">Overzicht</button> <button data-tab=\"1\">Verslag</button> <button data-tab=\"2\">Acties</button></div><p id=\"pcText\"></p></dialog>";
export function walk(host,base,stamp,onClose,inspect,records){
 let rows=expand(base,records);
 const root=host.attachShadow({mode:'open'});root.innerHTML=markup;
 const $=s=>root.querySelector(s),id=n=>$('#'+n),view=id('view'),plan=id('map'),pad=id('joystick'),stick=id('stick'),menu=id('where');
 const ev=new AbortController(),bind=(target,type,fn,opts={})=>target.addEventListener(type,fn,{...opts,signal:ev.signal});
 let stage;
 try{stage=campus(view,true)}catch(e){if(onClose)throw e;id('notice').textContent='Voor het 3D-kantoor heb je een browser met WebGL 2 nodig. Open het bestand in Chrome of Safari met grafische versnelling.';console.error(e);return}
 const p={level:0,night:false,x:648,z:296,eye:127,pitch:.012,yaw:0,fov:66};
 const clamp=(n,min,max)=>Math.max(min,Math.min(n,max)),dist=(x,z)=>Math.hypot(p.x-x,p.z-z),tau=Math.PI*2;
 let target=127,select=-1,moving=false,play=!matchMedia('(prefers-reduced-motion: reduce)').matches,t=.31,joy=[0,0],feet=0,last=0,frame,closed=false,dirty=true;
 let vx=0,vz=0,dismissed=-1,shown=-1,shownRow,nightChoice=null;
 const lift=id('lift'),tv=television(root,p,view,stage.portals),team=crew(root,(i,off)=>{
  if(off){jump(String(i));return}
  if(elevator.riding)return;id("todo").hidden=true;select=i;menu.value=String(i);helpOff();dismissed=-1;dirty=true;show(i)
 });
 bind(view,'hqsky',()=>dirty=true);
 team.locate(rows,t,select);
 levels.forEach((v,i)=>lift.add(new Option('Lift · '+i+' '+v,i)));
 function floor(n){
  if(n!==p.level)target=127;
  lift.value=n;p.level=n;p.night=nightChoice??n===8;
  id('light').textContent=p.night?'Dag':'Nacht';vx=vz=0;dismissed=-1;
  plan.classList.remove('large');helpOff();dirty=true
 }
 function travel(n,[x,z,yaw,pitch]=lobby[n]){
  clearSelection();floor(n);target=p.eye=127;p.fov=innerWidth<660?84:66;
  if(n===1&&innerWidth<660&&x===648){x=343;z=998}
  place(x,z);p.yaw=yaw;p.pitch=pitch;view.focus({preventScroll:true})
 }
 const elevator=liftControl({root,p,choose:floor,finish:travel,prepare:stage.prepare,dirty(){dirty=true},reset(){
  stop();clearSelection();vx=vz=0;show(-1);plan.classList.remove('large');id('todo').hidden=true;helpOff();dirty=true
 }});
 const computer=desktop(root,()=>rows);
 id('pc').onclick=()=>{if(shown>=0){stop();vx=vz=0;computer.open(shown)}};
 const todo=id('todo');
 function rank(r){
  return r.handover?.some(a=>a.priority===1)?0:r.state==='error'?1:r.state==='running'?2:r.handover?.length?3:r.state==='stale'?4:r.state==='queued'?5:6
 }
 function worklist(){
  const todoRows=[...rows].sort((a,b)=>rank(a)-rank(b)||(Date.parse(b.last)||0)-(Date.parse(a.last)||0));
  const count=todoRows.reduce((n,r)=>n+(r.handover?.length||0),0);
  id('tasks').textContent=count?'Werk · '+count:'Werk';
  if(todo.hidden)return;
  const list=todo.querySelector('div'),scroll=todo.scrollTop;list.replaceChildren();
  for(const r of todoRows){
   const b=document.createElement('button'),title=document.createElement('b'),line=document.createElement('small');
   const open=r.handover||[],urgent=open.filter(a=>a.priority===1).length;
   b.dataset.alert=rank(r)<2;
   title.textContent=r.name+'  ·  '+(urgent?urgent+' dringend':open.length?open.length+' open':names[r.state]||'Status onbekend');
   line.textContent=(r.state==='running'?'Nu bezig · ':'')+((r.state!=='running'&&open[0]?.title)||r.detail||r.role);
   b.append(title,line);b.onclick=()=>{todo.hidden=true;jump(String(r.index))};list.append(b)
  }
  todo.scrollTop=scroll
 }
 id('tasks').onclick=()=>{todo.hidden=!todo.hidden;id('landing').hidden=true;worklist();helpOff()};
 id('hide').onclick=()=>{todo.hidden=true;view.focus({preventScroll:true})};

 id('light').onclick=()=>{nightChoice=!p.night;floor(p.level)};
 id('dismiss').onclick=()=>{dismissed=shown;clearSelection();dirty=true;show(-1)};
 id('personFile').hidden=!inspect;
 id('personFile').onclick=()=>{const key=rows[shown]?.id;if(key){dispose();inspect?.(key)}};
 const keys=new Set(),contacts=new Map();
 bind(root,'wheel',e=>e.preventDefault(),{passive:false});
 bind(window,'pagehide',()=>{keys.clear();contacts.clear()});
 const blocks=[...solids,[18,278,15,113],[96,203,104,197],[280,412,35,181],[506,726,39,159],[755,898,16,104],[889,1288,11,90],[838,1020,110,220]];
 for(const d of desks.map(stationFor))if(!d.level)blocks.push(footprint(d));
 for(const x of [432,864])for(let n=0;n<4;n++)blocks.push([x-17,x+17,274+n*392,554+n*392]);
 function free(x,z){
  const Z=entrance[p.level],offset=Math.abs(x-648);
  if(z>Z-23&&offset<183){
   if(offset>119||z>Z+174)return false;
   if(z<Z+22&&(p.open<.85||offset>84))return false;
   return true
  }
  if(p.level){
   const [l,r,u,v]=suite(p.level)?hall:limits;
   return x>l+18&&x<r-18&&z>u+18&&z<v-18&&!fixed[p.level].some(([a,b,c,d])=>x>a-12&&x<b+12&&z>c-12&&z<d+12)
  }
  return onFloor(x,z)&&!solids.some(([a,b,c,d])=>x>a-9&&x<b+9&&z>c-9&&z<d+9)&&(!blocks.some(([a,b,c,d])=>x>a-8&&x<b+8&&z>c-8&&z<d+8)||target>173);
 }
 function place(x,z){
  x=clamp(x,-1792,3088);z=clamp(z,23,2878);
  for(let r=0;r<=210;r+=6)for(let k=0;k<16;k++){
   let X=x+Math.sin(k*tau/16)*r,Z=z+Math.cos(k*tau/16)*r;
   if(free(X,Z)){p.x=X;p.z=Z;dirty=true;return}
  }
 }
 function advance(step,dt){
  const [u,v]=joy;
  const down=(...codes)=>Number(codes.some(c=>keys.has(c)));
  let x=u+down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'),z=v+down('KeyS','ArrowDown')-down('KeyW','ArrowUp');
  const scale=step/Math.max(1,Math.hypot(x,z)),cs=Math.cos(p.yaw),sn=Math.sin(p.yaw);
  const smooth=1-Math.exp(-dt*17);
  vx+=((x*cs-z*sn)*scale/dt-vx)*smooth;vz+=((x*sn+z*cs)*scale/dt-vz)*smooth;
  const a=vx*dt,b=vz*dt;
  moving=Math.hypot(vx,vz)>1.5;
  if(moving){
   const parts=Math.max(1,Math.ceil(Math.hypot(a,b)/5));
   for(let j=0;j<parts;j++){
    if(free(p.x+a/parts,p.z))p.x+=a/parts;
    if(free(p.x,p.z+b/parts))p.z+=b/parts;
   }
   feet+=Math.hypot(a,b)*.024;clearSelection();dirty=true
  }
  const wanted=target+(moving&&play?.46*Math.sin(feet):0);
  if(Math.abs(wanted-p.eye)>.08){p.eye+=(wanted-p.eye)*Math.min(1,dt*11);dirty=true}
 }
 const points=[['Atrium · receptie',648,2616,0,.087],['West · vergaderzaal',-1230,889,0,-.08],['West · bibliotheek',-1230,1064,Math.PI,-.08],['Oost · controlekamer',2526,866,0,-.055],['Oost · servers',2504,1040,Math.PI,-.12],['Skybridge west',-62,606,-Math.PI/2,0],['Skybridge oost',1351,1390,Math.PI/2,0],['Teamruimte',636,321,0,.012],['Lounge',199,288,0,-.17],['Keuken',1061,300,0,-.18],['Directie',216,626,0,-.18],['Marketing',648,626,0,-.18],['Bedrijfsbeheer',1080,626,0,-.18],['Uitzicht',648,1710,Math.PI,.08]];
 points.push(['Lift · inkomhal',648,2409,Math.PI,.025]);
 for(let i=0;i<points.length;i++)menu.add(new Option(points[i][0],'p'+i));
 altStops.forEach(([title],i)=>menu.add(new Option(title,'a'+i)));
 const freeChoice=new Option('Vrij wandelen','free');freeChoice.disabled=true;menu.add(freeChoice);
 const group=document.createElement('optgroup');group.label='Agenten';menu.append(group);
 for(const row of rows)group.append(new Option(row.name,row.index));
 group.label=rows.length+' medewerkers';
 function clearSelection(){select=-1;menu.value='free'}
 function jump(v){
  elevator.cancel();todo.hidden=true;
  if(String(v).startsWith('a')){
   const [,n,...pos]=altStops[+v.slice(1)];travel(n,pos);if(v==="a3"){target=p.eye=181;p.pitch=-.32}menu.value=v;return
  }
  floor(0);target=127;p.fov=innerWidth<600?76:65;
  if(String(v).startsWith('p')){
   const [,x,z,yaw,pitch]=points[+v.slice(1)];
   select=-1;place(x,z);p.yaw=yaw;p.pitch=pitch;
   if(v==='p0'){
    p.fov=innerWidth<660?84:70;p.eye=127;
   }
  }else{
   select=Number(v);const {x,z,level,a,seated}=team.current[select];
   floor(level);target=p.eye=seated?106:128;
   const distance=innerWidth<660?142:117;
   for(const rot of [.49,0,-.55,1.35,-1.35,2.38,-2.38,Math.PI]){
    const X=x+distance*a*Math.sin(rot),Z=z+distance*Math.cos(rot);
    if(free(X,Z)){p.x=X;p.z=Z;break}
    if(rot===Math.PI)place(x,z+distance)
   }
   p.yaw=Math.atan2(x-p.x,p.z-z);p.pitch=innerWidth<660?-.33:-.19;p.fov=innerWidth<660?65:46;
  }
  menu.value=v;show(select);dirty=true;view.focus({preventScroll:true});
 }
 function travelCancel(){const n=p.level;elevator.cancel();travel(n)}
 function helpOff(){id('help').hidden=true}
 menu.onchange=()=>{helpOff();jump(menu.value)};
 id('home').onclick=()=>jump('p0');
 id('source').textContent='Klik op een medewerker';
 id('plan').onclick=()=>{plan.classList.toggle('large');helpOff()};
 id('helpbtn').onclick=()=>id('help').hidden=!id('help').hidden;
 id('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await host.requestFullscreen()}catch{}};
 if(!document.fullscreenEnabled)id('full').hidden=true;
 id('reverse').onclick=()=>{p.yaw+=Math.PI;clearSelection();dirty=true};
 function rise(a){target=clamp(target+a,83,221);place(p.x,p.z);dirty=true}
 id('up').onclick=()=>rise(35);id('down').onclick=()=>rise(-35);
 function zoom(d){p.fov=clamp(p.fov+d,30,95);dirty=true}
 id('plus').onclick=()=>zoom(-8);id('minus').onclick=()=>zoom(8);
 function motion(){id('pause').textContent=play?'Ⅱ':'▶';id('pause').setAttribute('aria-label',play?'Animatie pauzeren':'Animatie starten')}
 motion();id('pause').onclick=()=>{play=!play;motion();dirty=true};
 const span=()=>{const [a,b]=contacts.values();return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0};
 view.onpointerdown=e=>{
  if(e.button!==0)return;helpOff();view.focus({preventScroll:true});view.setPointerCapture(e.pointerId);
  if(contacts.size)for(const q of contacts.values())q.drag=true;
  contacts.set(e.pointerId,{x:e.clientX,y:e.clientY,u:e.clientX,v:e.clientY,drag:!!contacts.size});
 };
 view.onpointermove=e=>{
  const q=contacts.get(e.pointerId);if(!q)return;
  const dx=e.clientX-q.x,dy=e.clientY-q.y,old=span();
  if(Math.hypot(e.clientX-q.u,e.clientY-q.v)>6)q.drag=true;
  q.x=e.clientX;q.y=e.clientY;
  if(old){zoom((old-span())*.17);return}
  const sensitivity=p.fov*Math.PI/180/view.clientHeight*1.52;
  p.yaw-=dx*sensitivity;p.pitch=clamp(p.pitch+dy*sensitivity,-1.47,1.29);
  if(q.drag)clearSelection();dirty=true;
 };
 view.onpointerup=e=>{
  const q=contacts.get(e.pointerId),box=view.getBoundingClientRect();contacts.delete(e.pointerId);
  if(q&&!q.drag){
   const X=e.clientX-box.left,Y=e.clientY-box.top;
   if(Math.cos(p.yaw)<-.72&&p.z>=entrance[p.level]-500&&Math.abs(p.x-648)<160&&Math.abs(X-box.width/2)<box.width*.31&&Math.abs(Y-box.height/2)<box.height*.36)elevator.panelOpen();
   else{
    const n=stage.screenAt(X,Y,box.width,box.height);
    if(n>=0){stop();vx=vz=0;computer.open(n)}else team.hit(X,Y)
   }
  }
 };
 view.onlostpointercapture=view.onpointercancel=e=>contacts.delete(e.pointerId);
 bind(view,'wheel',e=>{e.preventDefault();zoom(e.deltaY*.034)},{passive:false});
 function handleMap(e){
  const r=plan.getBoundingClientRect(),pad=(r.width-plan.clientWidth+parseFloat(getComputedStyle(plan).paddingLeft)*2)/2;
  const [l,right,,bottom]=p.level?(suite(p.level)?hall:limits):[-1810,3106,0,2900];
  clearSelection();place(l+(e.clientX-r.left-pad)/(r.width-2*pad)*(right-l),(e.clientY-r.top-pad)/(r.height-2*pad)*bottom);helpOff();
 }
 plan.onpointerdown=e=>{plan.setPointerCapture(e.pointerId);handleMap(e)};
 plan.onpointermove=e=>{if(plan.hasPointerCapture(e.pointerId))handleMap(e)};
 function joystick(e){
  const r=pad.getBoundingClientRect(),a=e.clientX-r.left-r.width/2,b=e.clientY-r.top-r.height/2;
  const radius=r.width*.31,len=Math.max(radius,Math.hypot(a,b));
  joy=[a/len,b/len];stick.style.transform='translate('+joy[0]*radius+'px,'+joy[1]*radius+'px)';
 }
 pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);helpOff();joystick(e)};
 pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))joystick(e)};
 const stop=()=>{joy=[0,0];stick.style.transform='';keys.clear()};
 pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=stop;
 bind(window,'blur',()=>{stop();vx=vz=0;contacts.clear()});
 bind(window,'keydown',e=>{
  if(id('computer').open)return;
  if(elevator.riding){if(e.key==='Escape')travelCancel();return}
  if(e.key==='Escape'&&(!todo.hidden||!id('landing').hidden)){todo.hidden=true;id('landing').hidden=true;return}
  if(e.code==='KeyE'&&!e.repeat&&elevator.near()&&root.activeElement?.tagName!=='SELECT'){elevator.panelOpen();return}
  if(e.metaKey||e.ctrlKey||e.altKey||root.activeElement?.tagName==='SELECT')return;
  if(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight'].includes(e.code)){
   e.preventDefault();keys.add(e.code);helpOff()
  }
  if(e.key==='0')jump('p0');
  if(e.key==='+'||e.key==='-')zoom(e.key==='+'?-6:6);
  if(e.key==='Escape'&&onClose&&!document.fullscreenElement)dispose()
 });
 bind(window,'keyup',e=>keys.delete(e.code));
 const ctx=plan.getContext('2d');
 function drawMap(active){
  if(p.level){
   const [left,right,,bottom]=suite(p.level)?hall:limits;
   ctx.setTransform(plan.width/(right-left),0,0,plan.height/bottom,-left*plan.width/(right-left),0);
   ctx.fillStyle='#32465b';ctx.fillRect(left,0,right-left,bottom);
   ctx.fillStyle='#152539';for(const [a,b,c,d] of fixed[p.level])ctx.fillRect(a,c,b-a,d-c);
   ctx.fillStyle='#fff';ctx.font='bold 65px system-ui';ctx.textAlign='center';
   for(const [label,x,z] of zones[p.level])ctx.fillText(label,x,z)
  }else{
  ctx.setTransform(plan.width/4916,0,0,plan.height/2900,1810*plan.width/4916,0);
  ctx.fillStyle='#0c1520';ctx.fillRect(-1810,0,4916,2900);
  ctx.fillStyle='#485f70';for(const [a,b,c,d] of rooms)ctx.fillRect(a,c,b-a,d-c);
  ctx.fillStyle='#314964';for(const [a,b,c,d] of blocks)ctx.fillRect(a,c,b-a,d-c);
  ctx.fillStyle='#fff';ctx.font='bold 92px system-ui';ctx.textAlign='center';
  for(const [label,x,z] of [['Vergaderzaal',-1230,264],['Bibliotheek',-1230,1120],['Operations',2526,300],['Servers',2526,1090],['Atrium',648,2460]])ctx.fillText(label,x,z);
  }
  ctx.fillStyle='#ffdab5';ctx.fillRect(472,entrance[p.level],352,210);
  ctx.fillStyle='#131b2b';ctx.font='bold 95px system-ui';ctx.fillText('LIFT',648,entrance[p.level]+137);
  for(const d of team.current)if(d.level===p.level){
   ctx.fillStyle=active===d.i?'#fff':rows[d.i].state==='running'?'#38f0bc':'#ffc489';
   ctx.beginPath();ctx.arc(d.x,d.z,(active===d.i?39:23)*(p.level?.69:1),0,tau);ctx.fill()
  }
  ctx.save();ctx.translate(p.x,p.z);ctx.scale(p.level?1:1.85,p.level?1:1.85);ctx.rotate(p.yaw);
  ctx.fillStyle='#ff906854';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-115,-188);ctx.lineTo(115,-188);ctx.fill();
  ctx.fillStyle='#ff774d';ctx.strokeStyle='white';ctx.lineWidth=10;ctx.beginPath();ctx.moveTo(0,-65);ctx.lineTo(44,40);ctx.lineTo(0,21);ctx.lineTo(-44,40);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()
 }
 function show(i){
  if(i===shown&&rows[i]===shownRow)return;
  shown=i;shownRow=rows[i];
  const card=$('.card');card.hidden=i<0;
  if(i<0)return;
  id('personFile').hidden=!inspect||i>=24;
  if(card.dataset.person!==String(i)){card.scrollTop=0;card.dataset.person=i}const r=rows[i];card.dataset.status=r.state;
  id('label').textContent=({running:'Nu bezig',error:'Probleem',scheduled:'Planning',done:'Laatste resultaat',paused:'Pauze'})[r.state]||'Laatste melding';
  const actions=r.handover||[],box=id('forYou'),label=document.createElement('strong');
  label.textContent=actions.length?'Voor jou · '+actions.length:i>=24?r.report||'Automatische controle':['stale','unknown','error'].includes(r.state)?'Bekijk de status in het dossier':r.report?'Verslag in het dossier':'Geen open acties voor jou';box.replaceChildren(label);
  for(const a of actions.slice(0,3)){
   const row=document.createElement('div');row.textContent=(a.priority===1?'Dringend · ':'')+a.title;
   const fn=a.kind==='invoice'?window.vInvoice:a.kind==='task'?window.mTaskEdit:null;
   if(fn){
    const button=document.createElement('button');button.textContent='Open';button.style.cssText='padding:3px 8px;min-height:26px;margin-left:8px';
    button.onclick=()=>{dispose();fn.call(window,a.ref)};row.append(button)
   }else if(/^[a-f0-9]{12,24}$/.test(a.gmail||'')){
    const link=document.createElement('a');link.textContent='Open in Gmail ↗';
    link.style.cssText='display:block;color:#ffca9b;font-weight:650;margin-top:3px';
    link.href='https://mail.google.com/mail/u/?authuser=giannismarleotech%40gmail.com#all/'+a.gmail;
    link.target='_blank';link.rel='noopener noreferrer';row.append(link)
   }
   box.append(row)
  }
  if(r.next){const when=document.createElement('div');when.textContent='Volgende ronde · '+new Date(r.next).toLocaleString('nl-BE',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Brussels'});box.append(when)}
  const eventTime=r.state==="running"?r.start:r.last;const time=eventTime?new Date(eventTime).toLocaleString('nl-BE',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Brussels'}):'';
  id('state').textContent=(names[r.state]||'Status onbekend')+(time?' · '+time:'');
  id('name').textContent=r.name;id('role').textContent=r.role;
  id('detail').textContent=(r.detail||'Geen recent resultaat beschikbaar.')+(i>=24?' · '+r.checks+' controles':'')+(r.cadence?' · Controle om de '+r.cadence+' min.':'');
 }
 function refresh(){stage.sync(rows);worklist();dirty=true}


 let pace=0;
 const fast=id('pace'),quality=id('quality');
 fast.onclick=()=>{pace=(pace+1)%3;fast.textContent=['1×','1,5×','2×'][pace];helpOff();view.focus({preventScroll:true})};
 quality.onclick=()=>{
  p.ultra=!p.ultra;quality.setAttribute('aria-pressed',String(p.ultra));quality.textContent=p.ultra?'4K ✓':'4K';
  dirty=true;helpOff();view.focus({preventScroll:true})
 };
 let latency=22,adjust=0,ratio=Math.min(devicePixelRatio||1,2);
 function resize(){ratio=Math.min(devicePixelRatio||1,2);dirty=true}
 bind(window,'resize',resize);
 function loop(now){
  if(closed)return;
  frame=requestAnimationFrame(loop);
  if(document.hidden||now-last<14)return;
  if(last&&play&&!document.hidden&&now-last<350){
   latency+=((now-last)-latency)*.085;
   if(now>adjust+1800){
    const limit=Math.min(devicePixelRatio||1,2),old=ratio;
    if(latency>40)ratio=Math.max(.78,ratio-.2);
    else if(latency<21)ratio=Math.min(limit,ratio+.1);
    if(Math.abs(old-ratio)>.01)adjust=now
   }
  }
  const dt=last?Math.min(.09,(now-last)/1000):.016;last=now;
  if(!elevator.animate(now,dt))advance(dt*(keys.has('ShiftLeft')||keys.has('ShiftRight')?645:[315,486,645][pace]),dt);
  const program=now/1000;
  if(!play&&!dirty&&!elevator.riding&&Math.floor(p.program)===Math.floor(program))return;
  p.program=program;computer.update();
  if(play)t+=dt;
  team.locate(rows,t,select);
  const w=view.clientWidth,h=view.clientHeight;
  if(!w||!h)return;
  stage.begin({w,h,ratio,walk:p},t);
  quality.title='Renderresolutie '+view.width+' × '+view.height+(p.ultra?' · Terug naar automatisch':' · Tot 4K');
  let i=elevator.riding?-1:team.draw(stage,p,w,h,rows,t,select);
  if(i!==dismissed)dismissed=-1;
  if(i===dismissed)i=-1;
  show(i);if(dirty||Math.floor(t*5)!==Math.floor((t-dt)*5))drawMap(i);dirty=false;
  tv(stage.lens,w,h,p.program);
  stage.render(t,p.level===0&&team.current[16].pose==='play'&&team.current[17].pose==='play');
  id('notice').hidden=true;
 }
 function dispose(){if(closed)return;closed=true;cancelAnimationFrame(frame);ev.abort();stage.dispose();host.remove();onClose?.()}
 if(onClose){id('leave').hidden=false;id('leave').onclick=dispose}
 jump('p0');refresh();frame=requestAnimationFrame(loop);
 return {dispose,update(next,records){rows=expand(next,records);refresh()}};
}
