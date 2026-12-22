import * as T from './vendor/three.module.min.js';
import {lifts,levels} from './tower.mjs?v=20261222-h10';
import {wordmark} from './showroom.mjs?v=20261222-h10';
export const entrance=[2680,1385,1385,1385,2100,2100,1385,1385,1385];
export function cab(scene,materials,textures,glass){
 const group=new T.Group();scene.add(group);
 const cube=new T.BoxGeometry(),metal=new T.MeshStandardMaterial({color:0x9aa2a6,roughness:.27,metalness:.8});
 const steel=new T.MeshStandardMaterial({color:0x1d2532,metalness:.55,roughness:.35});
 const gold=new T.MeshStandardMaterial({color:0xcca47f,metalness:.74,roughness:.28});
 const line=new T.MeshBasicMaterial({color:0xffd5ab}),slit=new T.MeshBasicMaterial({color:0xff784b});
 materials.push(cube,metal,steel,gold,line,slit);
 function box(x,y,z,w,h,d,m,parent=group){
  const part=new T.Mesh(cube,m);part.position.set(x,y,z);part.scale.set(w,h,d);parent.add(part);return part
 }
 box(0,1,100,324,4,221,steel);box(0,3.2,100,260,1,194,metal);
 box(0,236,99,326,14,219,steel);box(0,226,100,208,3,121,line);
 box(0,119,204,315,226,5,glass);
 const wings=[];
 for(const a of [-1,1]){
  box(a*152,116,100,6,230,202,glass);
  box(a*156,115,194,11,231,20,gold);
  box(a*141,223,105,6,4,179,line);
  box(a*144,81,98,6,6,190,metal);
  box(a*147,6,98,5,5,195,line);
  box(a*143,120,-1,50,239,24,steel);
  box(a*111,115,-1,8,232,18,gold);
  box(a*118,120,-14,3,217,3,line);
  box(a*141,116,-16,28,69,6,metal);
  for(const y of [106,127])box(a*141,y,-20,11,10,2,line);
  const door=new T.Group();group.add(door);wings.push([a,door]);
  box(0,114,0,108,224,5,metal,door);
  for(const x of [-50,50])box(x,114,0,3,225,7,steel,door);
  box(-a*44,114,0,2,225,7,slit,door);
  for(const y of [18,206])box(0,y,0,105,1,7,gold,door)
 }
 box(0,248,0,339,45,33,steel);
 box(0,82,192,286,5,6,gold);
 const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=174;
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;textures.push(map);
 const badge=new T.MeshBasicMaterial({map,toneMapped:false});
 const panel=new T.PlaneGeometry(305,40);materials.push(badge,panel);
 for(const [z,y,a,v] of [[-17,248,Math.PI,1],[18,206,0,.68],[198,137,Math.PI,.73]]){
  const display=new T.Mesh(panel,badge);group.add(display);display.position.set(0,y,z);display.rotation.y=a;display.scale.setScalar(v)
 }
 let shown='';
 return (p)=>{
  const l=p.level,z=entrance[l],h=lifts[l]+(p.travelY||0);
  group.position.set(648,h,z);
  for(const [a,part] of wings)part.position.x=a*(54+106*(p.open||0));
  const n=lifts.reduce((best,height,i)=>Math.abs(height-h)<Math.abs(lifts[best]-h)?i:best,0);
  const label=(p.arrow||'LIFT')+'   0'+n+'   /   '+levels[n].toUpperCase();
  if(label!==shown){
   shown=label;const ctx=canvas.getContext('2d');ctx.fillStyle='#111b28';ctx.fillRect(0,0,1280,174);
   wordmark(ctx,43,43,412);ctx.fillStyle='#ffcd98';ctx.font='650 60px system-ui';ctx.fillText(label,530,111,707);map.needsUpdate=true
  }
 }
}
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
export function liftControl({root,p,choose,reset,prepare,finish,dirty}){
 const id=n=>root.querySelector('#'+n),select=id('lift'),call=id('call'),panel=id('landing'),bar=id('journey'),office=id('office');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const near=()=>Math.abs(p.x-648)<160&&p.z>=entrance[p.level]-279;
 function panelOpen(){
  if(ride)return;
  reset();panel.hidden=!panel.hidden;dirty()
 }
 const list=panel.querySelector('div');
 for(let i=levels.length-1;i>=0;i--){
  const b=document.createElement('button');b.textContent='0'+i+'   '+levels[i];b.onclick=()=>go(i);b.dataset.floor=i;list.append(b)
 }
 const view=id('view');
 let ride=null;
 function cancel(){
  ride=null;p.travelY=0;p.arrow='';p.open=0;panel.hidden=true;bar.hidden=true;
  office.classList.remove('travelling');call.hidden=true;select.value=p.level
 }
 function go(n){
  if(ride)return;
  reset();panel.hidden=true;
  const from=p.level;
  if(reduced.matches||from===n){cancel();finish(n);return}
  ride={from,to:n,start:performance.now(),duration:1250+Math.abs(from-n)*200,prepared:false};
  select.value=n;bar.hidden=false;office.classList.add('travelling');
  p.open=1;p.arrow=from<n?'▲':'▼';p.x=648;p.z=entrance[from]+142;p.eye=126;p.yaw=0;p.pitch=.08;p.fov=82;
  bar.textContent='Instappen  ·  '+levels[n];view.focus({preventScroll:true});dirty()
 }
 function animate(now,dt){
  if(!ride){
   const close=near(),inside=p.z>=entrance[p.level]-40&&Math.abs(p.x-648)<117;
   const want=close&&(inside||Math.cos(p.yaw)<-.2||!panel.hidden);
   call.hidden=ride||!want||!panel.hidden;
   if(!close)panel.hidden=true;
   const delta=want?1:-1;
   const next=reduced.matches?Number(want):Math.max(0,Math.min(1,(p.open||0)+delta*dt*1.65));
   if(next!==p.open){p.open=next;dirty()}
   return false
  }
  const {start,duration,from,to}=ride,ms=now-start;
  const part=ease((ms-650)/duration),exit=ms-duration-650;
  p.open=1-ease(ms/580)+ease(exit/590);
  // After arrival the new deck already supplies the full vertical offset.
  p.travelY=exit<0?(lifts[to]-lifts[from])*part:0;
  if(ms>=590&&!ride.prepared){prepare(to);ride.prepared=true}
  if(ms>600)bar.textContent=p.arrow+'    '+String(to).padStart(2,'0')+'    '+levels[to];
  if(exit>=0&&p.level!==to){choose(to);p.z=entrance[to]+142}
  if(exit>620){
   const s=ease((exit-620)/940);
   p.z=entrance[to]+142-s*356;p.pitch=.08-.06*s;p.fov=82-(innerWidth<660?0:15)*s;
   if(s===1){cancel();p.open=1;select.value=to;dirty();return false}
  }
  dirty();return true
 }
 select.onchange=()=>go(+select.value);
 call.onclick=panelOpen;id('shut').onclick=()=>{panel.hidden=true;view.focus({preventScroll:true})};
 return {animate,go,cancel,near,panelOpen,get riding(){return !!ride}}
}

