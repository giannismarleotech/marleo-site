import * as T from './vendor/three.module.min.js';
import {lifts} from './tower.mjs?v=20261222-t8';
import {desks} from './office-world.mjs?v=20261222-xl2';
import {names} from './office-status.mjs?v=20261222-t8';
// Ids never change as people move. Routes use open aisles only.
const routes={
 3:[1,60,576,532,576],18:[1,1266,694,802,694],
 4:[2,236,255,236,942],11:[2,1067,954,1067,260],
 12:[3,-93,339,-93,1266],10:[3,1398,1296,1398,356],
 15:[4,137,702,1024,702],13:[4,1104,202,198,202],
 9:[0,246,2462,1030,2462],21:[0,1078,2255,192,2255],
 20:[0,-792,606,338,606],22:[0,996,1390,2080,1390]
};
const rest={16:[492,95,1,'play'],17:[741,95,-1,'play'],19:[1076,124,-1,'coffee']};
export function crew(root,select){
 const tagBox=root.querySelector('#tags'),point=new T.Vector3(),hits=[];
 const badges=Array.from({length:24},(_,i)=>{
  const el=document.createElement('button');el.className='tag';el.hidden=true;el.dataset.agent=i;
  el.onclick=()=>select(i);tagBox.append(el);return el
 });
 const current=[],delays=Array(24).fill(0);let last=0;
 function locate(rows,t,chosen){
  const dt=t-last;last=t;
  for(const d of desks){
   const {i}=d,r=rows[i];
   if(i===chosen&&current[i]&&routes[i]){delays[i]+=dt;current[i].pose='stand';continue}
   let level=0,[x,z,a,pose]=[d.x,d.z,d.dir,r.state==='running'?'running':'desk'],heading=0;
   if(routes[i]){
    const [floor,u,v,j,k]=routes[i],len=Math.hypot(u-j,v-k),dur=len/86;
    const phase=(t-delays[i]+i*.86)%(2*dur+4),back=phase>=dur+2,s=phase%(dur+2);
    const f=back?1-Math.min(1,s/dur):Math.min(1,s/dur);
    level=floor;x=u+(j-u)*f;z=v+(k-v)*f;heading=Math.atan2(j-u,k-v)+(back?Math.PI:0);
    pose=s<dur?'walk':'stand';a=back?1:-1
   }else if(rest[i]&&!['running','queued'].includes(r.state))[x,z,a,pose]=rest[i];
   current[i]={i,d,x,z,a,pose,level,heading,seated:pose==='desk'||pose==='running'}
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
   if(Math.abs(p.pitch)<.7&&(depth< -70||Math.abs(cross)>140+Math.max(0,depth)*Math.tan(p.fov*Math.PI/360)*w/h*1.35))continue;
   if(dist<34&&p.eye<173)continue;
   stage.worker(d,rows[i],x,z,a,pose,t,i===chosen,heading,dist<410,Math.atan2(-dx,-dz));
   if(dist>850||depth<10||(!p.level&&((p.z>1950&&z<1880&&p.x>387&&p.x<909)||(p.z<1880&&z>1950&&x>387&&x<909))))continue;
   const y=lifts[level];
   point.set(x,y+(seated?118:142),z).project(stage.lens);
   if(point.z>1||point.z< -1||Math.abs(point.x)>1.3)continue;
   const left=(point.x+1)*w/2,top=(1-point.y)*h/2;
   point.set(x,y+3,z).project(stage.lens);
   const bottom=(1-point.y)*h/2,wide=Math.max(16,(bottom-top)*.22);
   if(top>h||bottom<0)continue;
   hits.push({i,left,top,bottom,wide,dist});
   const score=dist+Math.abs(cross)*1.85;
   if(score<best&&Math.abs(cross)<depth*.41){best=score;index=i}
  }
  const visible=new Set(),places=[];
  hits.sort((a,b)=>a.dist-b.dist);
  for(const {i,left,top,bottom,dist} of hits){
   if(chosen>=0&&chosen!==i||dist>710||places.length>=(w<650?3:6))continue;
   const x=Math.max(78,Math.min(w-78,left)),y=!p.level&&p.z>2150&&bottom<h-136&&current[i].z>2000?bottom+8:top-39;
   if(y<(w<760?100:75)||y>h-76||left<0||left>w||places.some(([u,v])=>Math.abs(u-x)<159&&Math.abs(v-y)<36))continue;
   places.push([x,y]);visible.add(i);
   const r=rows[i],b=badges[i],title=r.name.length>18?r.person:r.name+(r.handover?.length?' · '+r.handover.length:'');
   if(b.textContent!==title)b.textContent=title;
   b.title=names[r.state]+' · '+r.role;b.dataset.status=r.state;
   b.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px) translateX(-50%)'
  }
  badges.forEach((b,i)=>{b.hidden=!visible.has(i)});
  return chosen>=0?chosen:index
 }
 function hit(x,y){
  const found=hits.find(v=>Math.abs(x-v.left)<=v.wide&&y>=v.top-5&&y<=v.bottom);
  if(found)select(found.i)
 }
 return {locate,draw,hit,current}
}

