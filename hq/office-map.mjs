import {world,W,D,wall,desks} from './office-world.mjs?v=20261222-map1';
import {names} from './office-status.mjs?v=20261222-office24';

export const mapCss=`
.layout{display:grid;grid-template-columns:minmax(0,1fr) clamp(248px,23%,320px);align-items:start;background:#10162b}
#inspect{align-self:stretch;min-width:0;padding:16px}
#map{align-self:center;min-width:0;position:relative;user-select:none;-webkit-user-select:none}
#scene{position:relative;overflow:hidden;overflow:clip;isolation:isolate;touch-action:pan-y;cursor:grab;outline-offset:-3px;background:#10162b}
#scene.zoomed{touch-action:none}
#scene.moving{cursor:grabbing}
#scene canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#pins{position:absolute;inset:0}
.visitor{position:absolute;left:0;top:0;display:flex;align-items:end;justify-content:center;white-space:nowrap;font:bold var(--size,12px)/1.2 monospace;color:#fff4d9}
.visitor[hidden]{display:none}
.visitor span{background:#121528fa;padding:2px 6px;border-radius:4px}
.visitor:hover span{box-shadow:0 0 0 2px #ffc792}
.no-tags .visitor:not(:hover) span{opacity:0}
.pin{position:absolute;display:flex;align-items:center;justify-content:center;top:0;left:0;flex-direction:column;justify-content:flex-start;outline-offset:-2px;touch-action:inherit}
.pin span{background:#121528fa;color:white;display:flex;align-items:center;gap:4px;padding:.23em .48em;box-shadow:0 2px #19122586;border:1.5px solid #49445c;border-radius:4px;font:750 var(--size,12px)/1.07 ui-monospace,Menlo,monospace;white-space:nowrap;letter-spacing:-.03em}
.pin span:before,.key i{content:'';display:inline-block;width:.58em;height:.58em;background:var(--lamp,#a1b5dc);border-radius:50%}
.pin[data-away] span:before{border-radius:1px;background:none;border-left:2px solid #ffc883;border-right:2px solid #ffc883;width:2px;height:.75em}
.pin[data-state=running]{--lamp:#49ffc4;z-index:3}
.pin[data-state=running] span{border-color:#4effb4;background:#0b453d;color:#dcfff2}
.pin[data-state=running] span:before{animation:pulse 1.45s infinite}
.pin[data-state=error],.pin[data-state=stale]{--lamp:#ff8569}
.pin[data-state=paused]{--lamp:#f7ce77}
.pin:is([data-state=error],[data-state=stale]) span{border-color:#ff8966;color:#ffcfbf}
.pin[aria-pressed=true] span,.pin:hover span,.pin:focus-visible span{box-shadow:0 0 0 2px #ffe2af,0 4px #2c172691;border-color:#31213d}
.pin[aria-pressed=true]:after{content:'';border:5px solid transparent;border-top:6px solid #ffe2af;margin-top:2px}
#scene.no-tags .pin:not(:hover):not(:focus-visible):not([aria-pressed=true]):not([data-state=running]):not([data-state=error]) span{opacity:0}
#scene .pin[hidden]{display:none}
#mapbar,#tools,.key{display:flex;align-items:center;flex-wrap:wrap;gap:6px}
#mapbar{justify-content:space-between;padding:9px 10px;background:#121b32}
#tools button{background:#273551;color:#e3eafe;font-size:12px;font-weight:650;border-radius:7px;min-height:32px;min-width:32px;padding:4px 9px;text-align:center}
#tools button:hover,#tools button[aria-pressed=true]{color:#ffe0b7;background:#434263}
#tools [data-act="plus"],#tools [data-act="minus"]{font-size:17px}
.key{color:#d8e0f6;font-size:12px;gap:10px}.key i{margin-right:5px}
#maptext{font-size:12px;padding:0 12px 9px;color:#b7c8e6;background:#121b32}
#map:fullscreen{width:100%;height:100%;overflow:auto;background:#10162b;display:flex;flex-direction:column;justify-content:center}
#map:fullscreen #scene{flex-shrink:0}
#map:fullscreen #maptext{padding:10px 12px}
#floors button:last-child{order:-1}
@container(max-width:1099px){.layout{grid-template-columns:minmax(0,1fr)}#inspect{display:grid;grid-template-columns:minmax(0,1fr) 32%;gap:7px 20px}#inspect>*{grid-column:1}#inspect #history{grid-column:2;grid-row:1/12;margin:0;padding:0;border:0}}
@container(max-width:610px){#inspect{display:flex}#inspect #history{border-top:1px solid #39425a;padding-top:8px}#tools{gap:4px}#tools button{padding:6px;min-height:36px;font-size:11px}#mapbar{padding:8px}#maptext{font-size:11px;padding-left:9px}.key{font-size:11px}}
`;
export const mapMarkup=`<div id="map"><div id="scene" role="group" tabindex="0" aria-label="Marleo HQ in 3D. Zoom met plus en min en beweeg met de pijltjestoetsen."><canvas aria-hidden="true"></canvas><div id="pins"></div></div>
<div id="mapbar"><div id="tools">
<button data-act="minus" aria-label="Uitzoomen">−</button><button data-act="plus" aria-label="Inzoomen">+</button>
<button data-act="fit">Overzicht</button><button data-act="tilt">Bovenaanzicht</button><button data-act="tags" aria-pressed="true">Namen</button><button data-act="full" aria-label="Volledig scherm">⛶</button>
</div><div class="key"><span><i style="--lamp:#49ffc4"></i>Bezig</span><span><i style="--lamp:#ff8569"></i>Controleren</span><span><i></i>Niet bezig</span><span><i style="--lamp:#f7ce77"></i>Pauze</span></div></div>
<div id="maptext"></div></div>`;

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
 return [a+(m-a)*u,b+(v-b)*u,f===1?dir:Math.sign(m-a)||dir];
}

export function mountMap(root,choose,reset){
 const $=s=>root.querySelector(s),scene=$('#scene'),map=$('#map'),canvas=$('canvas'),ctx=canvas.getContext('2d',{alpha:false});
 const base=document.createElement('canvas'),bg=base.getContext('2d');
 const visitors=targets.map(()=>{
  const el=document.createElement('button');el.className='visitor';el.tabIndex=-1;el.hidden=true;el.setAttribute('aria-controls','inspect');
  el.onclick=()=>choose(rows[Number(el.dataset.index)].id);
  $('#pins').append(el);return el;
 });
 const pins=desks.map(d=>{
  const b=document.createElement('button');b.className='pin';b.dataset.index=d.i;
  b.setAttribute('aria-controls','inspect');b.append(document.createElement('span'));$('#pins').append(b);
  b.onclick=e=>{if(e.detail&&performance.now()<blockClick)return;choose(rows[d.i].id)};
  b.onfocus=()=>{if(b.matches(':focus-visible')&&b.dataset.out==='1')center(d)};
  return b;
 });
 let rows=[],chosen,group=-1,motion=true,visible=true,frame=0,last=0,clock=0,tilt=false,full=false;
 let w,h,scale,cx,cy,fit,mh,top,project,zoom=1,dirty=true,cache='',angle;
 let drag,blockClick=0,players=[],cycle=-1,oldGroup;
 function size(){
  if(!rows.length||map.clientWidth<1)return;
  angle=(tilt?69:47)*Math.PI/180;
  top=(wall+7)*Math.cos(angle);mh=top+(D+8)*Math.sin(angle)+20;
  w=map.clientWidth;
  h=full?Math.max(160,innerHeight-$('#mapbar').offsetHeight-$('#maptext').offsetHeight-24):
    group!==3&&w<660?Math.round(Math.min(w*(tilt?1.67:1.39),615)):Math.round(w*mh/(W+10));
  scene.style.height=h+'px';fit=Math.min(w/(W+10),h/mh);
  const ratio=Math.min(2.5,Math.max(1.5,window.devicePixelRatio||1),3400/w);
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  project=world(ctx,angle);cache='';home();
 }
 function home(){
  zoom=group===3?1:Math.max(1,Math.min(w/437,h/(mh*.758))/fit);
  cx=group===3?W/2:216+group*432;
  cy=group===3?mh/2:mh*.622;limit();
 }
 function limit(){
  scale=fit*zoom;
  const dx=w/scale/2,dy=h/scale/2;
  cx=dx>=W/2?W/2:clamp(cx,dx,W-dx);
  cy=dy>=mh/2?mh/2:clamp(cy,dy,mh-dy);
  scene.classList.toggle('zoomed',zoom>1.01);dirty=true;
 }
 function center(d){
  cx=d.x;cy=top+project.Y(d.z,53);limit();draw();
 }
 function changeZoom(f,x=w/2,y=h/2){
  const next=clamp(zoom*f,1,Math.max(3,1.7/fit));
  cx+=(x-w/2)*(1/scale-1/(fit*next));cy+=(y-h/2)*(1/scale-1/(fit*next));
  zoom=next;limit();draw();
 }
 function background(){
  const key=[angle,Math.min(2.3,Math.max(1.25,Math.ceil(scale*canvas.width/w*2)/2))].join('/');
  if(key===cache)return;
  cache=key;const factor=Number(key.split('/')[1]);
  base.width=Math.ceil((W+10)*factor);base.height=Math.ceil(mh*factor);
  bg.setTransform(factor,0,0,factor,5*factor,top*factor);
  const m=world(bg,angle);m.floor();for(const d of desks)m.station(d);
 }
 function breaks(){
  const round=Math.floor(clock/30);
  const idle=desks.filter(d=>['done','scheduled','waiting'].includes(rows[d.i].state)&&d.i!==12);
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
  background();breaks();
  const ratio=canvas.width/w;
  ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#10162b';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.setTransform(ratio*scale,0,0,ratio*scale,ratio*(w/2-cx*scale),ratio*(h/2+(top-cy)*scale));
  ctx.drawImage(base,-5,-top,W+10,mh);
  const phase=clock%30;
  const amount=cycle===0&&phase<4?1:Math.min(1,phase/4,(30-phase)/4);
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
  const font=clamp(16.5*scale,Math.min(10,w/78),15);
  scene.style.setProperty('--size',font+'px');
  for(const [k,d] of desks.entries()){
   const r=rows[d.i],n=players.indexOf(d.i),away=n>=0&&amount>.03;
   const [x,z,dir]=away?route(d,n,amount):[d.x,d.z,d.dir];
   const pose=away?(amount<1?'walk':n===2?'coffee':active?'play':'rest'):r.state==='running'?'running':'desk';
   const pin=pins[k],selected=r.id===chosen;
   const ax=d.mid-d.dir*101,ay=project.Y(d.z-59,100);
   const screenX=w/2+(ax-cx)*scale,screenY=h/2+(ay+top-cy)*scale;
   if(dirty){
    const pw=181*scale,ph=150*scale*Math.sin(angle);
    pin.style.cssText='width:'+pw+'px;height:'+ph+'px;transform:translate('+(screenX-pw/2)+'px,'+screenY+'px)';
    pin.dataset.out=screenX<20||screenX>w-20||screenY<0||screenY>h-15?'1':'0';
    pin.firstChild.textContent=r.name;
    pin.setAttribute('aria-label',r.name+' · '+names[r.state]);pin.title=r.name+' · '+names[r.state]+' · '+r.detail;
    pin.style.opacity=group===3||group===d.bay?'1':'.65';pin.dataset.state=r.state;pin.setAttribute('aria-pressed',String(selected));
   }
   const awayKind=away?(n===2?'coffee':'pingpong'):'';
   if((pin.dataset.away||'')!==awayKind){
    if(away)pin.dataset.away=awayKind;else delete pin.dataset.away;
   }
   if(selected||r.state==='running'){
    ctx.lineWidth=3.5;ctx.strokeStyle=r.state==='running'?'#22ffc5':'#fff3ae';
    ctx.strokeRect(ax-91,project.Y(d.z-88),182,144*Math.sin(angle));
    ctx.fillStyle=r.state==='running'?'#00ffde26':'#ffeea12b';
    ctx.fillRect(ax-90,project.Y(d.z-87),180,142*Math.sin(angle));
   }
   project.screen(d,r.state,clock);
   project.person(d.i,x,z,dir,pose,clock);
  }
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
  if(!last||now-last>=50){
   if(last)clock+=Math.min(.2,(now-last)/1000);
   last=now;draw();
  }
  frame=requestAnimationFrame(loop);
 }
 function start(){if(!frame&&motion&&visible&&!document.hidden)frame=requestAnimationFrame(loop)}
 const io=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;start()});io.observe(scene);
 const ro=new ResizeObserver(()=>{if(w!==map.clientWidth){size();draw()}});ro.observe(map);
 document.addEventListener('visibilitychange',start);
 scene.onpointerdown=e=>{
  if(e.button!==0||zoom<=1)return;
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
  const dir={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
  if(dir&&zoom>1){e.preventDefault();cx+=dir[0]*110/scale;cy+=dir[1]*110/scale;limit();draw()}
  if(e.key==='+'||e.key==='-'){e.preventDefault();changeZoom(e.key==='+'?1.35:1/1.35)}
 };
 scene.addEventListener('wheel',e=>{
  if(!e.altKey)return;
  e.preventDefault();const bounds=scene.getBoundingClientRect();changeZoom(e.deltaY<0?1.16:1/1.16,e.clientX-bounds.left,e.clientY-bounds.top);
 },{passive:false});
 const cmd=id=>$('[data-act="'+id+'"]');
 cmd('minus').onclick=()=>changeZoom(1/1.35);cmd('plus').onclick=()=>changeZoom(1.35);
 cmd('fit').onclick=()=>{reset();home();draw()};
 cmd('tags').onclick=()=>cmd('tags').setAttribute('aria-pressed',String(!scene.classList.toggle('no-tags')));
 cmd('tilt').onclick=()=>{tilt=!tilt;cmd('tilt').textContent=tilt?'Schuin 3D':'Bovenaanzicht';size();draw()};
 function screenChange(){full=root.fullscreenElement===map;cmd('full').textContent=full?'Sluiten':'⛶';size();draw()}
 document.addEventListener('fullscreenchange',screenChange);
 if(!document.fullscreenEnabled||!map.requestFullscreen)cmd('full').hidden=true;
 cmd('full').onclick=async()=>{try{if(full)await document.exitFullscreen();else await map.requestFullscreen()}catch{cmd('full').hidden=true}};
 return {
  paint(data,id,f,animate){
   rows=data;motion=animate;
   const changed=chosen!==id;chosen=id;oldGroup=group;group=f;
   const r=rows.find(a=>a.id===id);
   $('#maptext').textContent=r.name+' · '+names[r.state]+' · '+r.detail;
   if(group!==oldGroup||!w)size();
   dirty=true;
   if(changed&&zoom>1&&group===oldGroup&&pins[desks.findIndex(d=>d.i===r.index)].dataset.out==='1')center(desks.find(d=>d.i===r.index));
   draw();start();
  },
  dispose(){
   cancelAnimationFrame(frame);io.disconnect();ro.disconnect();
   document.removeEventListener('visibilitychange',start);document.removeEventListener('fullscreenchange',screenChange);
   canvas.width=base.width=0;
  }
 };
}
