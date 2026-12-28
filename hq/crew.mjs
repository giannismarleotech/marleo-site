import {annex,specialists,expand} from './specialists.mjs?v=20261222-h10';
import * as T from './vendor/three.module.min.js';
import {lifts} from './tower.mjs?v=20261222-h10';
import {desks} from './office-world.mjs?v=20261222-xl2';
import {names} from './office-status.mjs?v=20261228-live3-d186a087cb';
import {stationFor} from './suites.mjs?v=20261222-h10';
const assigned=desks.map(stationFor).concat(annex);
export function crew(root,select){
 const tagBox=root.querySelector('#tags'),point=new T.Vector3(),hits=[];
 const badges=Array.from({length:assigned.length},(_,i)=>{
  const el=document.createElement('button');el.className='tag';el.hidden=true;el.dataset.agent=i;
  el.onclick=()=>select(i,el.dataset.out==='1');tagBox.append(el);return el
 });
 const current=[];
 function locate(rows,t,chosen){
  for(const d of assigned){
   const {i,x,z,dir:a,level}=d,r=rows[i];
   // A run is the only event that enables typing. No background patrols.
   const pose=r.state==='running'?'running':'desk';
   current[i]={i,d,x,z,a,pose,level,heading:0,seated:true}
  }
  return current
 }
 function draw(stage,p,w,h,rows,t,chosen){
  hits.length=0;
  let best=335,index=-1;
  for(const actor of current){
   const {i,d,x,z,a,pose,level,heading,seated}=actor;
   if(p.level!==level)continue;
   const dx=x-p.x,dz=z-p.z,dist=Math.hypot(dx,dz),depth=dx*Math.sin(p.yaw)-dz*Math.cos(p.yaw);
   const cross=dx*Math.cos(p.yaw)+dz*Math.sin(p.yaw);
   const edgeMarker=w<660&&p.z>2450&&p.level===0&&z>2000&&depth>50;
   if(!edgeMarker&&Math.abs(p.pitch)<.7&&(depth< -70||Math.abs(cross)>140+Math.max(0,depth)*Math.tan(p.fov*Math.PI/360)*w/h*1.35))continue;
   if(dist<34&&p.eye<173)continue;
   stage.worker(d,rows[i],x,z,a,pose,t,i===chosen,heading,dist<410,Math.atan2(-dx,-dz));
   if(dist>850||depth<10||(!p.level&&((p.z>1950&&z<1880&&p.x>387&&p.x<909)||(p.z<1880&&z>1950&&x>387&&x<909))))continue;
   const y=lifts[level];
   point.set(x,y+(seated?118:142),z).project(stage.lens);
   if(point.z>1||point.z< -1||Math.abs(point.x)>(edgeMarker?2.45:1.3))continue;
   const left=(point.x+1)*w/2,top=(1-point.y)*h/2;
   point.set(x,y+3,z).project(stage.lens);
   const bottom=(1-point.y)*h/2,wide=Math.max(16,(bottom-top)*.22);
   if(top>h||bottom<0)continue;
   hits.push({i,left,top,bottom,wide,dist,edgeMarker});
   const score=dist+Math.abs(cross)*1.85;
   if(score<best&&Math.abs(cross)<depth*.41){best=score;index=i}
  }
  const visible=new Set(),places=[];
  hits.sort((a,b)=>a.dist-b.dist);
  for(const {i,left,top,bottom,dist,edgeMarker} of hits){
   if(chosen>=0&&chosen!==i||dist>710||places.length>=(w<650?3:6))continue;
   const x=Math.max(78,Math.min(w-78,left)),y=!p.level&&p.z>2150&&bottom<h-136&&current[i].z>2000?bottom+8:top-39;
   if(y<(w<760?100:75)||y>h-76||(!edgeMarker&&(left<0||left>w))||places.some(([u,v])=>Math.abs(u-x)<159&&Math.abs(v-y)<36))continue;
   places.push([x,y]);visible.add(i);
   const r=rows[i],b=badges[i],title=r.person+' · '+(r.state==='running'?'Bezig':r.state==='error'?'Fout':r.handover?.length?r.handover.length+(r.handover.length===1?' actie':' acties'):r.department);
   const off=left<0||left>w;
   const label=off?(left<0?'‹  '+r.person:r.person+'  ›'):title;
   if(b.textContent!==label){b.textContent=label;b.dataset.out=off?'1':'0'}
   const tooltip=r.name+' · '+names[r.state]+' · '+r.detail;
   if(b.title!==tooltip)b.title=tooltip;
   if(b.dataset.status!==r.state)b.dataset.status=r.state;
   b.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px) translateX(-50%)'
  }
  badges.forEach((b,i)=>{if(b.hidden===visible.has(i))b.hidden=!visible.has(i)});
  return chosen>=0?chosen:index
 }
 function hit(x,y){
  const found=hits.find(v=>Math.abs(x-v.left)<=v.wide&&y>=v.top-5&&y<=v.bottom);
  if(found)select(found.i)
 }
 return {locate,draw,hit,current}
}

