import * as T from './vendor/three.module.min.js';
import {mark} from './office-brand.mjs?v=20261222-h9';
import {levels} from './tower.mjs?v=20261222-h9';
export const sites=['marleo.tech','airmasters.be','ferconstruction.be','abfirestop.be','monga-automotive.be','nabili.be','ovhconstruct.be','trusttap.be','cafenava.be','beautysalonelena.be'];
const paths=mark.map(parts=>new Path2D(parts.join(' ')));
export function wordmark(ctx,x,y,w){
 ctx.save();ctx.translate(x,y);ctx.scale(w/1000,w/1000);
 const ink=ctx.createLinearGradient(0,0,168,216),edge=ctx.createLinearGradient(680,0,993,0);
 for(const paint of [ink,edge]){paint.addColorStop(0,'#ff9948');paint.addColorStop(1,'#ff246e')}
 paths.forEach((v,i)=>{ctx.fillStyle=i<4?ink:i<10?'#f8faff':edge;ctx.fill(v,'evenodd')});ctx.restore()
}
const clock=new Intl.DateTimeFormat('nl-BE',{timeZone:'Europe/Brussels',hour:'2-digit',minute:'2-digit'});
export function network({textures,materials,sign,extras,box,neon,glow}){
 const feeds=[],stamp=document.createElement('canvas');
 stamp.width=3072;stamp.height=664;wordmark(stamp.getContext('2d'),0,0,3072);
 const logo=new T.CanvasTexture(stamp);logo.colorSpace=T.SRGBColorSpace;textures.push(logo);
 const dark=0x141b24;
 function wall(x,y,z,w,angle=0){
  sign(x,y,z,w,w*.216,logo);const m=extras.at(-1);m.rotation.y=angle;m.material.toneMapped=false;
  return m
 }
 function texture(){
  const raster=document.createElement('canvas');raster.width=1024;raster.height=576;
  const mat=new T.CanvasTexture(raster);mat.colorSpace=T.SRGBColorSpace;mat.generateMipmaps=false;mat.minFilter=T.LinearFilter;
  textures.push(mat);return mat
 }
 const base=texture(),projects=texture();
 const get=cn=>cn==='projects'?projects:base;
 function tv(x,y,z,w,angle=0,cn='news'){
  const c=Math.cos(angle),s=Math.sin(angle),h=w*9/16;
  const at=d=>[x+s*d,y,z+c*d];
  box(...at(-6),w+11,h+11,10,dark,undefined,0,angle);
  box(...at(-10),w+13,h+13,5,0x697783,undefined,0,angle);
  sign(x,y,z,w,h,get(cn));const m=extras.at(-1);m.rotation.y=angle;
  m.material.toneMapped=false;m.material.depthWrite=true;m.material.transparent=false;
  feeds.push(m);
  neon(x+c*(w*.43),y-h/2-2,z-s*(w*.43),2,1.3,2,0x75edcc);
  glow(x,y-h*.51,z,w*1.12,h*.58,cn==='news'?0xff9548:0xff3276,0)
 }
 let updated=-1,rows=[],signature='',headlines=[];
 function sync(next){
  const key=next.map(r=>[r.state,r.last,r.start,r.review,r.attention].join('/')).join('|');
  if(key===signature)return;signature=key;updated=-1;rows=next;
  headlines=[...next].filter(r=>r.last||r.start).sort((a,b)=>Date.parse(b.state==='running'?b.start:b.last)-Date.parse(a.state==='running'?a.start:a.last)).map(r=>{
   const when=r.state==='running'?r.start:r.last;
   const state=({done:'afgerond',running:'bezig',paused:'pauze',stale:'controle nodig',error:'controle nodig',scheduled:'gepland',queued:'in wachtrij'})[r.state]||'update';
   return (Number.isFinite(Date.parse(when))?clock.format(new Date(when))+'   ':'')+r.name+'   /   '+state
  })
 }
 function update(t,level){
  const tick=Math.floor(t*4);
  if(updated===tick)return;updated=tick;
  const date=new Date(),cut=Math.floor(t/8),live=rows.filter(r=>r.state==='running').length;
  const count=rows.reduce((n,r)=>n+(r.attention??r.review??0),0);
  for(const [index,feed] of [base,projects].entries()){
   const c=feed.image.getContext('2d'),accent=index?'#ff5581':'#ffb373';
   const g=c.createLinearGradient(0,0,1024,576);
   g.addColorStop(0,'#0b1425');g.addColorStop(.63,'#131d2b');g.addColorStop(1,index?'#622a3a':'#533847');
   c.fillStyle=g;c.fillRect(0,0,1024,576);
   c.lineWidth=2;
   for(let j=0;j<20;j++){
    c.strokeStyle='rgba(255,131,103,'+(.055+.09*Math.sin(j*.16))+')';
    c.beginPath();c.arc(1050,390,100+18*j+10*Math.sin(t*.56+j*.17),0,Math.PI*2);c.stroke()
   }
   wordmark(c,46,34,297);
   function label(value,x,y,size,color='#f5fbff',width=922){
    c.fillStyle=color;c.font='650 '+size+'px system-ui';c.fillText(value,x,y,width)
   }
   label('BRUSSEL    '+clock.format(date),743,78,26,'#d7e3ef');
   c.fillStyle='#ffffff2a';c.fillRect(48,121,928,2);
   label(index?'PROJECTEN    /    '+String(cut%sites.length+1).padStart(2,'0'):'HQ NIEUWS    /    '+levels[level].toUpperCase(),48,191,28,accent);
   if(index){
    label(sites[cut%sites.length],46,324,85);
    label('Websites   /   CRM   /   Automatisering',49,405,34,'#c7d5e7');
   }else{
    label(live+' bezig',46,307,74);label(count+' te bekijken',517,306,55,'#fff',455);
    label(headlines[cut%headlines.length]||'Wachten op de eerste HQ-update',48,404,35,'#d8e6f4');
   }
   c.fillStyle=accent;c.fillRect(48,473,925*((t%8)/8),5);
   label(index?'MARLEO TECH    /    DIGITALE PROJECTEN':'TEAMOVERZICHT    /    '+rows.length+' MEDEWERKERS',48,536,23,'#d6dcec');
   label('marleo.tech',790,536,27,accent);feed.needsUpdate=true
  }
 }
 function floor(n){
  if(!n){
   for(const a of [-1,1]){
    tv(648+a*384,212,2010,193,-a*.17,a===1?'projects':'news');
    for(const d of [-1,1])box(648+a*384+d*74,276,1999+a*d*13,4,43,5,dark);
    box(648+a*384,300,1998,219,9,24,dark);
    tv(648+a*525,146,2386,278,-a*Math.PI/2,a===1?'projects':'news');
    wall(648+a*525,258,2386,178,-a*Math.PI/2);
    wall(648+a*474,175,25,142);
    tv(648+a*378,226,1870,163,Math.PI,a===1?'projects':'news')
   }
   tv(-1230,157,1798,302,Math.PI,'projects');
   tv(2526,156,1825,320,Math.PI);
   wall(-1230,245,190,170);wall(2526,245,215,173);
   for(const x of [-325,1621])for(const z of [606,1390]){
    wall(x,137,z-96,218);tv(x,107,z+97,198,Math.PI,z===606?'news':'projects')
   }
  }else if(n===6){
   tv(1461,147,1021,256,Math.PI);wall(-231,70,785,225)
  }else if(n<4){
   for(const a of [-1,1]){
    tv(648+a*1167,157,1099,306,-a*Math.PI/2,a<0?'news':'projects');
    wall(648+a*1167,285,1099,156,-a*Math.PI/2)
   }
  }
 }
 return {wall,tv,floor,sync,update}
}

