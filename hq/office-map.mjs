import {world,W,D,wall,desks} from './office-world.mjs?v=20261222-xl2';
import {names} from './office-status.mjs?v=20261228-live3-d186a087cb';

export const mapCss=`
/* Workstations show the real execution state independently of the lounge animations. */
.shell{overflow:clip}
.layout{display:block;background:#10162b}
#inspect{min-width:0;padding:20px;user-select:text}
#map{min-width:0;position:relative;user-select:none;-webkit-user-select:none}
#scene{position:relative;overflow:hidden;overflow:clip;isolation:isolate;touch-action:pan-y;cursor:default;outline-offset:-3px;background:#10162b}
#map:not(.tour) .shot,#map:not(.tour) #view-task,#map.tour #tools>:not(.shot,[data-act=full],[data-act=fit],[data-act=mode]),#map.tour :is(.key,#maptext){display:none}
#map.tour #tools{display:flex;flex-wrap:wrap}
#map.tour #scene{cursor:default;touch-action:pan-y}
#map.tour #tools .shot{order:1}
#map.tour #tools [data-act=back],#map.tour #tools [data-act=forward]{font-size:21px;line-height:1}
#tools #cameras{background:#263753;color:#fff;border-radius:7px;border:0;padding:7px;font:650 13px system-ui;min-height:34px;max-width:170px;order:1}#map.tour #tools [data-act=back]{order:0}
#view-task{padding:10px 14px;background:#101a2f;color:#e3efff;font-size:13px;overflow-wrap:anywhere}
#tools [data-act=tour]{background:linear-gradient(112deg,#9b314a,#753369);color:white}
#scene.zoomed{cursor:grab}
#scene.free{touch-action:none}
#scene.moving{cursor:grabbing}
#scene canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#pins{position:absolute;inset:0}
.visitor{position:absolute;left:0;top:0;display:flex;align-items:end;justify-content:center;white-space:nowrap;font:bold var(--size,12px)/1.2 monospace;color:#fff4d9}
.visitor[hidden]{display:none}
.visitor span{background:#121528fa;padding:2px 6px;border-radius:4px}
.visitor:hover span{box-shadow:0 0 0 2px #ffc792}
.no-tags .visitor:not(:hover) span{opacity:0}
.pin{position:absolute;display:flex;align-items:center;justify-content:flex-end;top:0;left:0;flex-direction:column;outline-offset:-2px;touch-action:inherit;--lamp:#a8cdfb}
.pin .badge{position:relative;background:#14192ff7;color:white;display:flex;flex-direction:column;justify-content:center;width:100%;gap:.23em;box-shadow:0 3px #44253773;border:1px solid #554959;border-radius:7px;padding:.35em .52em;font:550 var(--size,12px)/1.24 system-ui,sans-serif;letter-spacing:0;text-align:left;overflow:hidden}
.badge b{display:flex;align-items:center;gap:.32em;white-space:nowrap;font-size:1.07em;font-weight:750}
.badge b:before,.key i{content:'';display:inline-block;width:.58em;height:.58em;background:var(--lamp,#a1b5dc);border-radius:50%;flex:none}
.badge b>span{min-width:0;overflow:hidden;text-overflow:ellipsis}.badge time{flex:none;margin-left:auto;color:var(--lamp);font-size:.86em;font-weight:650;font-variant-numeric:tabular-nums}
.badge small{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;min-height:3.72em;font-size:1em;font-weight:500;overflow:hidden;overflow-wrap:anywhere;color:#e5e9f4}
.pin[data-away] b:before{border-radius:1px;background:none;border-left:2px solid #ffc883;border-right:2px solid #ffc883;width:2px;height:.75em}
#scene[data-mode="3d"]:not(.no-tags) .pin[data-review]:before{content:attr(data-review);position:absolute;top:3%;right:5%;border-radius:1em;padding:.16em .44em;background:#ffcd63;color:#30220d;box-shadow:0 1px 4px #07112488;font:800 var(--size,12px)/1.1 system-ui}
.pin[data-state=running]{--lamp:#49ffc4;z-index:3}
.pin[data-state=running] .badge{border-color:#4effb4;background:#083e36;color:#dcfff2;box-shadow:0 0 0 2px #36ffac,0 0 18px #65ffcc77}
.pin[data-state=running] small{color:white}
.pin[data-state=running] b:before{animation:pulse 1.45s infinite}
.pin[data-state=running] .badge:after{content:'';height:2px;position:absolute;bottom:0;left:0;width:40%;background:#76ffc8;animation:swipe 1.6s ease-in-out infinite alternate}
@keyframes swipe{to{transform:translateX(150%)}}
.pin[data-state=error],.pin[data-state=stale]{--lamp:#ff9076}
.pin[data-state=paused]{--lamp:#f7ce77}
.pin:is([data-state=error],[data-state=stale]) .badge{border-color:#ff8966;background:#422633;color:#ffcfbf}
.pin[aria-pressed=true] .badge,.pin:hover .badge,.pin:focus-visible .badge{box-shadow:0 0 0 2px #ffe2af,0 4px #2c172691;border-color:#31213d}
#scene.no-tags .pin:not(:hover):not(:focus-visible):not([aria-pressed=true]):not([data-state=running]):not([data-state=error]) .badge{opacity:0}
#scene.compact .badge{padding:.32em .45em;width:max-content;max-width:100%;border-radius:3px}
#scene.compact .badge small,#scene.compact .badge time{display:none}
#scene .pin[hidden]{display:none}
#mapbar,#tools,.key{display:flex;align-items:center;flex-wrap:wrap;gap:6px}
#mapbar{position:sticky;top:0;z-index:5;justify-content:space-between;padding:8px 12px;background:#101a2ff7;border-top:1px solid #303b54}
#mapbar #busy{width:100%;border-radius:8px;display:flex;align-items:center;gap:7px;flex-wrap:nowrap;overflow-x:auto;padding:7px 10px;background:#1a2843;font-size:13px;font-weight:600;line-height:1.45}
#mapbar #busy.active{background:#0b453b;color:#9dffdf}
#mapbar #busy b{flex:none;padding-right:10px;border-right:1px solid #ffffff3b;font-size:12px;letter-spacing:.025em}
#mapbar #busy button{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border:none;padding:2px 6px;font-size:13px;color:#e3eafe}
#mapbar #busy button:hover{text-decoration:underline}
#mapbar #busy button time{color:#8cecd8;letter-spacing:.015em;font-variant-numeric:tabular-nums}
#mapbar #busy button+button{border-left:1px solid #ffffff42}
#mapbar #busy.active button{min-width:min(100%,260px)}
#tools button{background:#273551;color:#e3eafe;font-size:13px;font-weight:650;border-radius:7px;min-height:34px;min-width:34px;padding:4px 10px;text-align:center}
#tools button:hover,#tools button[aria-pressed=true]{color:#ffe0b7;background:#434263}
#tools [data-act="plus"],#tools [data-act="minus"]{font-size:17px}
#tools [data-act="full"]{color:#ffe3bf;border:1px solid #8e6e62}
.key{color:#d8e0f6;font-size:12px;gap:10px}.key i{margin-right:5px}
#maptext{font-size:14px;padding:12px 16px;color:#d9e1f3;background:#121b32;overflow-wrap:anywhere}
#zoomLevel{width:4ch;font-size:12px;color:#cbe1ff;text-align:center;font-variant-numeric:tabular-nums}
#tools button:disabled{opacity:.5;cursor:default}
#tools [data-act=fit]{background:#ffd3a1;color:#141123}
#tools [data-act=fit]:hover{background:#ffbc72;color:#141123}
#mapbar{position:relative}
#maptext{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#scene{background:#10162b;overscroll-behavior:contain}
#scene.compact .badge{padding:.24em .31em}
#scene.compact .badge b{font-size:1em}
#map:fullscreen{width:100%;height:100%;overflow:auto;background:#10162b}
#floors button:last-child{order:-1}
#agent-panel{width:min(550px,94vw);max-height:86vh;border:1px solid #536281;box-shadow:0 25px 85px #0008;color:white;border-radius:18px;background:#161f35;padding:0;overflow:auto;overscroll-behavior:contain}
#agent-panel::backdrop{background:#080e2094;backdrop-filter:blur(2px)}
#panel-top{display:flex;justify-content:space-between;align-items:center;gap:12px;background:#0e172c;color:#c0cfe8;font-weight:650;padding:9px 16px;position:sticky;top:0;z-index:1}
#panel-top button{background:#303e58;padding:6px 12px;color:#fff;border-radius:8px}
#inspect #task{color:#fff;font-size:16px;line-height:1.45}
#inspect #runtime{color:#acd8fc;font-size:13px;font-variant-numeric:tabular-nums}
#inspect #runtime:empty{display:none}
#inspect[data-state=running] #task,#inspect[data-state=running] #runtime{color:#75ffca}
@container(min-width:730px){.layout>#inspect{display:grid;grid-template-columns:minmax(0,1fr) 32%;gap:7px 25px}.layout>#inspect>*{grid-column:1}.layout>#inspect #history{grid-column:2;grid-row:1/12;margin:0;padding:0;border:0}}
@container(max-width:900px){#mapbar .key{display:none}}
@container(max-width:480px){#tools{display:grid;grid-template-columns:repeat(3,1fr) 2.7fr 1.65fr 1.1fr;width:100%}#tools [data-act=tilt]{grid-column:span 3}#tools:has([data-act=tour]:not([hidden])){display:flex}#tools:has([data-act=tour]:not([hidden]))>*{flex:auto}#tools:has([data-act=tour]:not([hidden])) [data-act=full]{order:2}#tools [data-act=tags]{grid-column:span 1}#tools [data-act=mode]{grid-column:span 1}#tools [data-act=full]{grid-area:1/6}}
@container(max-width:680px){#inspect{padding:15px}#tools{gap:4px}#tools button{padding:5px;min-height:36px;font-size:11px}#tools [data-act=full]{font-size:0}#tools [data-act=full]:before{content:'⛶';font-size:18px}#mapbar{padding:8px;gap:8px}#maptext{font-size:12px;padding:10px}.key{font-size:10px;gap:6px}#mapbar #busy button{font-size:12px;padding:1px 3px}#mapbar #busy{padding:6px}#mapbar #busy b{font-size:11px;padding-right:6px}.key i{margin-right:3px}}

`;
export const mapMarkup=`<div id="map"><div id="scene" role="group" tabindex="0" aria-label="Marleo HQ in 3D. Zoom met plus en min en beweeg met de pijltjestoetsen."><canvas aria-hidden="true"></canvas><div id="pins"></div></div>
<div id="mapbar"><div id="tools">
<button data-act="minus" aria-label="Uitzoomen">−</button><output id="zoomLevel" aria-label="Zoomniveau"></output><button data-act="plus" aria-label="Inzoomen">+</button>
<button data-act="fit" title="Alle bureaus in beeld (0)">Alle bureaus</button><button data-act="complex" hidden>Hele complex</button><button data-act="wide">Groot</button><button data-act="tilt">Bovenaanzicht</button><button data-act="tour" hidden>Rondkijken</button><button data-act="mode">3D-kantoor</button><button data-act="tags" aria-pressed="true">Taken</button><button data-act="full" aria-label="Volledig scherm">⛶ Volledig scherm</button>
<select id="cameras" class="shot" aria-label="Kies camera"></select><button data-act="back" class="shot" aria-label="Vorige camera">‹</button><button data-act="forward" class="shot" aria-label="Volgende camera">›</button><button class="shot" data-act="agent" hidden>Agentdetails</button></div><div class="key"><span><i style="--lamp:#49ffc4"></i>Bezig</span><span><i style="--lamp:#ff8569"></i>Nakijken</span><span><i></i>Gecontroleerd</span><span><i style="--lamp:#f7ce77"></i>Pauze</span><span style="color:#ffcd78">▣ Acties</span></div></div>
<div id="view-task"></div><div id="maptext"></div></div>`;

export function officeFit(width,height,depth){
 const scale=Math.min(width/(W+10),height/depth);
 return {scale,height:Math.ceil(scale*depth)};
}
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
const targets=[[492,95,1],[741,95,-1],[1076,124,-1]];
function route(d,n,f){
 const [x,z,dir]=targets[n],aisle=d.mid-d.dir*177;
 const points=[[d.x,d.z],[aisle,d.z],[aisle,184],[x,184],[x,z]];
 let len=0;
 const lengths=points.slice(1).map(([x,z],k)=>len+=Math.hypot(x-points[k][0],z-points[k][1]));
 const dist=f*len,j=Math.max(0,lengths.findIndex(l=>l>=dist));
 const start=lengths[j-1]||0,u=(dist-start)/(lengths[j]-start);
 const [a,b]=points[j],[m,v]=points[j+1];
 return [a+(m-a)*u,b+(v-b)*u,f===1?dir:Math.sign(m-a)||dir,Math.atan2(m-a,v-b)];
}

export function mountMap(root,choose,reset){
 const $=s=>root.querySelector(s),scene=$('#scene'),map=$('#map'),canvas=$('canvas'),ctx=canvas.getContext('2d',{alpha:false});
 const base=document.createElement('canvas'),bg=base.getContext('2d');
 const visitors=targets.map(()=>{
  const el=document.createElement('button');el.className='visitor';el.tabIndex=-1;el.hidden=true;el.setAttribute('aria-controls','inspect');
  el.onclick=e=>{if(!e.detail||performance.now()>=blockClick)choose(rows[Number(el.dataset.index)].id)};
  $('#pins').append(el);return el;
 });
 map.prepend($('#mapbar'));
 $('#mapbar').append($('#busy'));
 const times=new Intl.DateTimeFormat('nl-BE',{timeZone:'Europe/Brussels',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const day=new Intl.DateTimeFormat('nl-BE',{timeZone:'Europe/Brussels',day:'2-digit',month:'2-digit'});
 function badge(pin,r){
  const done=r.state==='done'||r.state==='scheduled',when=Date.parse(r.last);
  const stamp=when?(day.format(when)===day.format(Date.now())?times.format(when):day.format(when)):'';
  const flag=({running:'BEZIG',error:'Fout',stale:'Oud',paused:'Pauze',unknown:'?',waiting:'Wacht',queued:'Wachtrij',stopped:'Stop'})[r.state]||stamp||'Plan';
  const generic=/^(Controle (uitgevoerd|afgerond|voltooid)|Voltooid)\.?$/i.test(r.detail);
  const brief=(r.state==='stale'?'Laatst · ':r.state==='error'?'Controle · ':'')+(generic?r.role:r.detail);
  const title=r.name+' · '+names[r.state]+(done&&stamp?' · '+stamp:'')+' · '+brief+(r.review?' · '+r.review+' te bekijken':'');
  if(pin.title!==title){
   const b=pin.querySelector('b'),time=pin.querySelector('time');
   b.firstChild.textContent=r.person||r.name;
   pin.querySelector('small').title=r.name;
   time.textContent=flag;time.title=done&&stamp?'Laatste controle om '+stamp:names[r.state];
   pin.querySelector('small').textContent=(r.department?r.department+' · ':'')+brief;
   pin.setAttribute('aria-label',title);pin.title=title;
  }
 }
 const pins=desks.map(d=>{
  const b=document.createElement('button');b.className='pin';b.dataset.index=d.i;
  b.setAttribute('aria-controls','inspect');b.innerHTML='<span class="badge"><b><span></span><time></time></b><small></small></span>';$('#pins').append(b);
  b.onclick=e=>{if(e.detail&&performance.now()<blockClick)return;choose(rows[d.i].id)};
  b.onfocus=()=>{if(b.matches(':focus-visible')&&b.dataset.out==='1')center(d)};
  return b;
 });
 let rows=[],chosen,group=-1,motion=true,visible=true,frame=0,last=0,clock=0,tilt=false,full=false;
 let focus=null,campus=null,closed=false,displayRatio=1;
 const layer=document.createElement('canvas');
 layer.setAttribute('aria-hidden','true');canvas.after(layer);layer.hidden=true;
 function use3D(on){
  layer.hidden=!on;canvas.hidden=on;
  cmd('tour').hidden=$('#portrait').hidden=!on;
  setFocus(null);
  cmd('mode').textContent=on?'2D-kantoor':'3D-kantoor';cmd('complex').hidden=!on;dirty=true;
  scene.dataset.mode=on?'3d':'pixel';size();draw();
 }
 let w,h,scale,wide=false,homeZoom=1,cx,cy,fit,mh,top,project,zoom=1,dirty=true,cache='',angle;
 let drag,blockClick=0,players=[],cycle=-1,oldGroup;
 function size(){
  if(!rows.length||map.clientWidth<1)return;
  angle=(tilt?69:layer.hidden?47:42)*Math.PI/180;
  top=(layer.hidden?wall+7:249)*Math.cos(angle);mh=top+(D+8)*Math.sin(angle)+(layer.hidden?20:70);
  w=map.clientWidth;
  const vh=Math.floor(Math.min(innerHeight,window.visualViewport?.height||innerHeight));
  const usable=Math.max(80,vh-$('#mapbar').offsetHeight-$('#maptext').offsetHeight-(full?4:40));
  const bounds=officeFit(w,usable,mh);
  const expanded=focus===null&&(wide||group!==3);
  const natural=group===3?w/(W+10):Math.min(w/439,Math.max(1.02,w/946));
  h=focus!==null?Math.min(usable,Math.max(330,Math.floor(w*.64))):expanded?Math.ceil(mh*natural):bounds.height;
  fit=bounds.scale;
  scene.style.height=h+'px';
  $('#mapbar').style.position=expanded?'sticky':'relative';
  const ratio=Math.min(2.5,Math.max(1.5,window.devicePixelRatio||1),3600/w,3900/h,Math.sqrt(10000000/(w*h)));
  if(layer.hidden){canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)}
  else{canvas.width=canvas.height=base.width=base.height=1;displayRatio=ratio}
  project=world(ctx,angle);cache='';home();
 }
 function home(){
  zoom=homeZoom=group===3&&!wide?1:h/mh/fit;
  cx=group===3?W/2:216+group*432;
  cy=mh/2;limit();
 }
 function minZoom(){return layer.hidden?.65:Math.min(w/5080,h/(3020*Math.sin(angle)+top))/fit}
 function limit(){
  scale=fit*zoom;
  const dx=w/scale/2,dy=h/scale/2;
  const outer=layer.hidden?0:1880,max=layer.hidden?mh:top+2950*Math.sin(angle);
  cx=dx>=W/2+outer?W/2:clamp(cx,-outer+dx,W+outer-dx);
  cy=dy>=max/2?max/2:clamp(cy,dy,max-dy);
  $('#pins').hidden=focus!==null||(!layer.hidden&&zoom<.74);
  $('#zoomLevel').textContent=Math.round(zoom*100)+'%';
  cmd('minus').disabled=zoom<=minZoom()+.001;
  cmd('plus').disabled=zoom>=Math.max(3,2/fit)-.001;
  cmd('wide').setAttribute('aria-pressed',String(wide));
  scene.classList.toggle('zoomed',zoom>minZoom()+.001);
  scene.classList.toggle('free',zoom>minZoom()+.001);
  scene.classList.toggle('compact',scale<.58);dirty=true;
 }
 function center(d){
  cx=d.x;cy=top+project.Y(d.z,53);limit();draw();
 }
 function changeZoom(f,x=w/2,y=h/2){
  if(f<1&&zoom<=homeZoom+.01&&(wide||group!==3)){
   const prev=zoom,oldX=cx,oldY=cy;
   fitAll(false);
   zoom=prev;cx=oldX;cy=oldY;limit();
   x=w/2;y=h/2;
  }
  let next=clamp(zoom*f,minZoom(),Math.max(3,2/fit));
  if(f<1&&zoom>1.01&&next<1)next=1;
  if(f>1&&zoom<.99&&next>1)next=1;
  cx+=(x-w/2)*(1/scale-1/(fit*next));cy+=(y-h/2)*(1/scale-1/(fit*next));
  zoom=next;limit();draw();if(zoom<=1&&!full)reveal();
 }
 function background(){
  const key=[angle,Math.min(2.15,Math.max(1,Math.ceil(scale*canvas.width/w*2)/2))].join('/');
  if(key===cache)return;
  cache=key;const factor=Number(key.split('/')[1]);
  base.width=Math.ceil((W+10)*factor);base.height=Math.ceil(mh*factor);
  bg.setTransform(factor,0,0,factor,5*factor,top*factor);
  const m=world(bg,angle);m.floor();for(const d of desks)m.station(d);
 }
 function breaks(){
  const round=Math.floor(clock/22);
  const idle=desks.filter(d=>rows[d.i].state==='paused'&&d.i!==12&&d.i!==focus);
  if(round!==cycle){cycle=round;players=[]}
  for(let n=0;n<3;n++){
   if(idle.some(d=>d.i===players[n]))continue;
   players[n]=undefined;
   const options=idle.filter(d=>!players.includes(d.i));
   if(options.length)players[n]=options[(round*5+n*7+2)%options.length].i;
  }
 }
 function draw(){
  if(!rows.length||!w||!project)return;
  if(layer.hidden)background();
  breaks();
  const ratio=layer.hidden?canvas.width/w:displayRatio;
  if(!layer.hidden&&dirty)campus.sync(rows);
  if(!layer.hidden)campus.begin({w,h,scale,cx,cy,top,angle,ratio,focus},clock);
  else{
  ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#10162b';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.setTransform(ratio*scale,0,0,ratio*scale,ratio*(w/2-cx*scale),ratio*(h/2+(top-cy)*scale));
  ctx.drawImage(base,-5,-top,W+10,mh);
  project.ambience(clock);
  }
  const phase=clock%22;
  const amount=cycle===0&&phase<4?1:Math.min(1,phase/4,(22-phase)/4);
  for(const [n,b] of visitors.entries()){
   const i=players[n],hide=i===undefined||amount!==1;
   if(b.hidden!==hide){b.hidden=hide;if(!hide)b.style.width=''}
   if(hide)continue;
   if(b.dataset.index!==String(i)){
    const tag=document.createElement('span');tag.textContent=rows[i].name;
    b.dataset.index=i;b.title=rows[i].name+' · '+(n===2?'Koffie':'Pingpong');b.replaceChildren(tag);
   }
   if(dirty||!b.style.width){
    const [x,z]=targets[n],pw=128*scale,ph=127*scale;
    b.style.cssText='width:'+pw+'px;height:'+ph+'px;transform:translate('+(w/2+(x-cx)*scale-pw/2)+'px,'+(h/2+(project.Y(z+60)+top-cy)*scale-ph)+'px)';
   }
  }
  const active=players[0]!==undefined&&players[1]!==undefined&&amount===1;
  const font=scale<.58?clamp(23*scale,5,11):clamp(15.1*scale,10,17);
  if(dirty)scene.style.setProperty('--size',font+'px');
  for(const [k,d] of desks.entries()){
   const r=rows[d.i],n=players.indexOf(d.i),away=n>=0&&amount>.03;
   const [x,z,dir,heading]=away?route(d,n,amount):[d.x,d.z,d.dir];
   const pose=away?(amount<1?'walk':n===2?'coffee':active?'play':'rest'):r.state==='running'?'running':'desk';
   const pin=pins[k],selected=r.id===chosen;
   const ax=d.mid-d.dir*103,ay=project.Y(d.z-(layer.hidden?48:22),108);
   const screenX=w/2+(ax-cx)*scale,screenY=h/2+(ay+top-cy)*scale;
   if(dirty){
    const pw=196*scale,ph=scale*(project.Y(d.z+(layer.hidden?88:74))-ay)+(scale<.58?font*2:font*6.02);
    pin.style.cssText='width:'+pw+'px;height:'+ph+'px;transform:translate('+(screenX-pw/2)+'px,'+screenY+'px)';
    pin.dataset.out=screenX<20||screenX>w-20||screenY<0||screenY>h-15?'1':'0';
    badge(pin,r);
    if(r.review>0)pin.dataset.review=String(r.review);else delete pin.dataset.review;

    pin.style.opacity=group===3||group===d.bay?'1':'.65';pin.dataset.state=r.state;pin.setAttribute('aria-pressed',String(selected));
   }
   const awayKind=away?(n===2?'coffee':'pingpong'):'';
   if((pin.dataset.away||'')!==awayKind){
    if(away)pin.dataset.away=awayKind;else delete pin.dataset.away;
   }
   if(!layer.hidden){campus.worker(d,r,x,z,dir,pose,clock,selected||focus===d.i,(heading||0)+(phase>18?Math.PI:0),focus===d.i||(focus<0&&away),focus===d.i?Math.atan2(campus.lens.position.x-x,campus.lens.position.z-z):null);continue}
   if(selected||r.state==='running'){
    ctx.lineWidth=3.5;ctx.strokeStyle=r.state==='running'?'#22ffc5':'#fff3ae';
    ctx.strokeRect(ax-91,project.Y(d.z-88),182,144*Math.sin(angle));
    ctx.fillStyle=r.state==='running'?'#00ffde26':'#ffeea12b';
    ctx.fillRect(ax-90,project.Y(d.z-87),180,142*Math.sin(angle));
   }
   project.screen(d,r.state,clock);
   project.beacon(d,r,clock,away);
   project.person(d.i,x,z,dir,pose,clock);
  }
  if(!layer.hidden){campus.render(clock,active);dirty=false;return}
  if(active)project.ball(clock);
  if(group!==3){
   ctx.fillStyle='#10162b66';
   ctx.fillRect(-6,-top,group*432+6,mh);
   ctx.fillRect((group+1)*432,-top,(2-group)*432+6,mh);
  }
  dirty=false;
 }
 function loop(now){
  if(!visible||!motion||document.hidden){last=0;frame=0;return}
  if(!last||now-last>=(layer.hidden?55:32)){
   if(last)clock+=Math.min(.2,(now-last)/1000);
   last=now;draw();
  }
  frame=requestAnimationFrame(loop);
 }
 function start(){if(!frame&&motion&&visible&&!document.hidden)frame=requestAnimationFrame(loop)}
 const io=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;start()});io.observe(scene);
 let resizeFrame=0,barHeight=0;
 function resize(){
  cancelAnimationFrame(resizeFrame);
  resizeFrame=requestAnimationFrame(()=>{barHeight=$('#mapbar').offsetHeight;size();draw()});
 }
 const ro=new ResizeObserver(()=>{if(w!==map.clientWidth||barHeight!==$('#mapbar').offsetHeight)resize()});
 ro.observe(map);ro.observe($('#mapbar'));
 window.addEventListener('resize',resize);
 window.visualViewport?.addEventListener('resize',resize);
 function reveal(){
  if(full){map.scrollTop=0;return}
  const rect=map.getBoundingClientRect();
  if(rect.top<0||rect.bottom>innerHeight)map.scrollIntoView({block:'center',behavior:'instant'});
 }
 const stops=[-1,-2,-3,...desks.map(d=>d.i)];
 function setFocus(index){
  focus=index;
  map.classList.toggle('tour',index!==null);
  $('#pins').hidden=index!==null;
  if(index!==null&&rows.length){
   const r=rows[index],cams=$('#cameras');
   if(!cams.options.length){
    for(const i of stops){
     cams.add(new Option(i<0?['Marleo HQ','Lounge','Keuken'][-i-1]:rows[i].name,i));
    }
    cams.onchange=()=>visit(Number(cams.value));
   }
   cams.value=String(index);
   $('#view-task').textContent=r?names[r.state]+' · '+r.detail:[ 'Marleo Tech · Pingpong','Lounge · Kerstboom','Keuken · Koffiebar'][-index-1];
   cmd('agent').hidden=!r;
  }
 }
 function visit(index){
  if(!campus||layer.hidden||!stops.includes(index))return;
  wide=false;setFocus(index);size();draw();reveal();
 }
 function step(by){
  visit(stops[(stops.indexOf(focus)+by+stops.length)%stops.length]);
 }
 function fitAll(align=true){
  setFocus(null);
  wide=false;reset();size();draw();if(align)reveal();
 }
 document.addEventListener('visibilitychange',start);
 scene.onpointerdown=e=>{
  if(focus!==null||e.button!==0||zoom<=minZoom())return;
  drag={x:e.clientX,y:e.clientY,cx,cy,p:e.pointerId};
 };
 scene.onpointermove=e=>{
  if(!drag||drag.p!==e.pointerId)return;
  const x=drag.x-e.clientX,y=drag.y-e.clientY;
  if(!drag.on&&Math.hypot(x,y)<6)return;
  if(!drag.on){drag.on=true;scene.setPointerCapture(e.pointerId);scene.classList.add('moving')}
  cx=drag.cx+x/scale;cy=drag.cy+y/scale;limit();draw();
 };
 scene.onpointercancel=scene.onpointerup=()=>{if(drag?.on)blockClick=performance.now()+150;drag=null;scene.classList.remove('moving')};
 scene.onkeydown=e=>{
  if(focus!==null){
   if(['ArrowRight','ArrowLeft','Escape','0'].includes(e.key)){
    e.preventDefault();
    if(e.key.startsWith('Arrow'))step(e.key==='ArrowRight'?1:-1);else fitAll();
   }
   return;
  }
  const dir={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
  if(dir&&zoom>minZoom()){e.preventDefault();cx+=dir[0]*110/scale;cy+=dir[1]*110/scale;limit();draw()}
  if(e.key==='0'){e.preventDefault();fitAll()}
  if(e.key==='+'||e.key==='-'){e.preventDefault();changeZoom(e.key==='+'?1.35:1/1.35)}
 };
 scene.addEventListener('wheel',e=>{
  if(focus!==null||(!e.altKey&&!e.ctrlKey&&!full))return;
  e.preventDefault();const bounds=scene.getBoundingClientRect();changeZoom(Math.exp(clamp(-e.deltaY*(e.ctrlKey?.012:.003),-.25,.25)),e.clientX-bounds.left,e.clientY-bounds.top);
 },{passive:false});
 const cmd=id=>$('[data-act="'+id+'"]');
 const fallback=()=>{if(!closed){cmd('complex').hidden=true;cmd('mode').hidden=true;use3D(false)}};
 layer.addEventListener('webglcontextlost',fallback);
 cmd('tour').onclick=()=>visit(-1);
 cmd('back').onclick=()=>step(-1);cmd('forward').onclick=()=>step(1);
 cmd('agent').onclick=()=>choose(rows[focus].id);
 const mode=cmd('mode'),preference='marleo:office-map:v2';
 function remember(on){try{localStorage.setItem(preference,on?'3d':'2d')}catch{}}
 async function enableMap(explicit=false){
  if(closed||!map.isConnected||mode.disabled||!layer.hidden||mode.hidden)return;
  if(!explicit){
   if(matchMedia('(prefers-reduced-motion: reduce), (pointer:coarse)').matches||navigator.connection?.saveData||(navigator.deviceMemory||0)<8||(navigator.hardwareConcurrency||0)<6)return;
   try{if(localStorage.getItem(preference)!=='3d')return}catch{return}
  }
  mode.disabled=true;mode.textContent='3D laden…';
  try{
   if(!campus){
    const {campus:create}=await import('./interior.mjs?v=20261228-live3-d186a087cb');
    if(closed||!map.isConnected)return;
    campus=create(layer);
   }
   use3D(true);remember(true);
  }catch{remember(false);fallback()}
  finally{mode.disabled=false}
 }
 mode.onclick=()=>{if(layer.hidden)enableMap(true);else{use3D(false);remember(false)}};
 if(new URL(location.href).searchParams.get('walk')!=='1')setTimeout(()=>enableMap(),450);
 cmd('minus').onclick=()=>changeZoom(1/1.35);cmd('plus').onclick=()=>changeZoom(1.35);
 cmd('fit').onclick=()=>fitAll();
 cmd('complex').onclick=()=>{fitAll(false);zoom=minZoom();cx=W/2;cy=top+1420*Math.sin(angle);limit();draw();reveal()};
 cmd('wide').onclick=()=>{reset();wide=true;size();draw();map.scrollIntoView({block:'start',behavior:'instant'})};
 cmd('tags').onclick=()=>cmd('tags').setAttribute('aria-pressed',String(!scene.classList.toggle('no-tags')));
 cmd('tilt').onclick=()=>{tilt=!tilt;cmd('tilt').textContent=tilt?'Schuin 3D':'Bovenaanzicht';size();draw();if(!wide&&group===3)reveal()};
 function screenChange(){full=root.fullscreenElement===map;cmd('full').textContent=full?'Sluiten':'⛶ Volledig scherm';if(focus===null)fitAll();else visit(focus)}
 document.addEventListener('fullscreenchange',screenChange);
 if(!document.fullscreenEnabled||!map.requestFullscreen)cmd('full').hidden=true;
 cmd('full').onclick=async()=>{try{if(full)await document.exitFullscreen();else await map.requestFullscreen()}catch{cmd('full').hidden=true}};
 return {
  enableMap,
  portrait(){visit(rows.findIndex(r=>r.id===chosen))},
  focusFloor(){setFocus(null);wide=false;size();draw();if(group===3)reveal()},
  paint(data,id,f,animate){
   rows=data;motion=animate;if(focus!==null)setFocus(focus);
   const changed=chosen!==id;chosen=id;oldGroup=group;group=f;
   const r=rows.find(a=>a.id===id);
   $('#maptext').textContent=r.name+' · '+names[r.state]+' · '+r.detail;
   if(group!==oldGroup||!w){wide=false;size()}
   dirty=true;
   if(changed&&zoom>1&&group===oldGroup&&pins[desks.findIndex(d=>d.i===r.index)].dataset.out==='1')center(desks.find(d=>d.i===r.index));
   draw();start();
  },
  dispose(){
   closed=true;layer.removeEventListener('webglcontextlost',fallback);campus?.dispose();
   cancelAnimationFrame(frame);cancelAnimationFrame(resizeFrame);io.disconnect();ro.disconnect();
   window.removeEventListener('resize',resize);window.visualViewport?.removeEventListener('resize',resize);
   document.removeEventListener('visibilitychange',start);document.removeEventListener('fullscreenchange',screenChange);
   canvas.width=base.width=0;
  }
 };
}
