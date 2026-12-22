import * as T from './vendor/three.module.min.js';
import {palettes} from './office-art.mjs?v=20261222-office24';

const ink=0x171d31,trouser=0x303955,shoe=0xf5f0e9,milk=0xfff5e1;
const haircuts=['crop','wave','coils','bun','bob','cap','crop','bun','wave','bob','sweep','cap',
                'sweep','bun','cap','bob','coils','sweep','bun','crop','cap','wave','coils','bob'];
const suits=[3,10,12,16,17,18],specks=[2,5,7,10,13,16,20,22],phones=[0,4,8,11,14,19,21];
const pi=Math.PI;
export function makePeople({shape,ball,head,detail,round,tube,ring,satin,light,limb,orb,mug,shade,neon}){
 const tint=(c,amount)=>new T.Color(c).offsetHSL(0,0,amount).getHex();
 const team=palettes.map(([accent,coat,skin,hair],i)=>({
  accent,coat:i===12?0x203353:coat,skin,hair,hairLight:tint(hair,.068),dark:tint(coat,-.17),
  cheeks:tint(skin,-.07),style:haircuts[i],suit:suits.includes(i),glasses:specks.includes(i),headset:phones.includes(i)
 }));
 const euler=new T.Euler(),local=new T.Quaternion(),headRotation=new T.Quaternion(),v=new T.Vector3();
 return function worker(d,r,x,z,a,pose,t,chosen,heading,near){
  const i=d.i,{coat,accent,dark,skin,hair,hairLight,cheeks,style,suit,glasses,headset}=team[i];
  const work=pose==='running',sit=pose==='desk'||work,walk=pose==='walk',play=pose==='play',coffee=pose==='coffee';
  const step=Math.sin(t*8.6+i),breathe=Math.sin(t*2.7+i),wave=play?Math.cos(t*3.4)*a:0;
  const base=sit?39:47+(walk?Math.abs(step)*3:play?wave*1.6:0);
  const ax=d.x+d.dir*37;
  if(work){
   neon(d.x+d.dir*83,109,d.z+23*Math.sin(t*2.7),3,1.8,24,0x47ffca);
  }
  if(chosen||work||r.state==='error'){
   const col=work?0x38ffce:r.state==='error'?0xff4569:0xffbc53;
   for(const b of [-1,1]){
    neon(ax,4,d.z+b*77,158,1,2.4,col);neon(ax+b*78,4,d.z,2.4,1,156,col);
   }
  }
  if(!sit)shade(x,z,82,56,3);
  const yaw=walk?heading:a*(sit?1.32:play?1.25:.55);
  const ca=Math.cos(yaw),sa=Math.sin(yaw);
  const at=(u,v,w)=>[x+ca*u+sa*w,base+v,z+ca*w-sa*u];
  const part=(g,u,v,w,l,h,b,c,p=0,roll=0,m=satin)=>shape(g,...at(u,v,w),l,h,b,c,m,p,yaw,roll);
  const body=(...args)=>part(ball,...args);
  const line=(u,v,radius,c)=>limb(at(...u),at(...v),radius,c);
  const bob=.65*breathe,lean=work?2.3+Math.sin(4*t+i):sit?.85:0;
  for(const s of [-1,1]){
   const hip=at(8*s,0,0),knee=at(9*s,sit?-6:walk?-18+4*step*s:-20,sit?22:walk?10*s*step+4:3);
   const ankle=at(10*s,8-base+(walk?Math.max(0,step*s*11):0),sit?26:walk?17*step*s:play?s*8:1);
   limb(hip,knee,13,trouser);orb(...knee,13,13,13,trouser);limb(knee,ankle,11.8,ink);
   for(const [h,y,c] of [[10,1,suit?0x362b35:coat],[3,-4.5,shoe]]){
    shape(round,ankle[0]+sa*4,ankle[1]+y,ankle[2]+ca*4,13,h,22,c,satin,0,yaw);
   }
   for(let j=0;j<2;j++)shape(round,ankle[0]+sa*(5+j*3),ankle[1]+6,ankle[2]+ca*(5+j*3),9,1,1.3,shoe,satin,0,yaw);
  }
  body(0,3,0,34,17,27,trouser);
  part(round,0,19+bob,lean,33,30,24,coat);
  body(0,29+bob,lean,38,19,26,coat);
  part(round,0,6+bob,lean,33.6,4,24.3,suit?ink:dark);
  body(0,37+bob,lean,14,15,14,skin);
  if(suit){
   part(round,0,23+bob,12+lean,14,24,2.3,milk);
   for(const s of [-1,1]){
    part(round,9*s,22+bob,13+lean,6,26,3,i===12?0x304e77:dark,0,-s*.29);
    part(round,4.7*s,33+bob,13+lean,7,9,3,milk,0,-s*.63);
   }
   part(round,0,23+bob,14+lean,4.2,17,2.5,i===12?0xff654b:accent);
   part(round,0,31+bob,15+lean,5,5,3,i===12?0xff654b:accent,0,.785);
   part(round,-12,24+bob,14+lean,6,2,2,milk);
  }else{
   body(0,31+bob,lean-8,43,20,25,dark);
   part(tube,0,34+bob,lean,26,5,24,coat);
   for(const s of [-1,1]){
    line([s*4,32+bob,13+lean],[s*6,20+bob,13+lean],1.2,milk);
    body(s*6,20+bob,13+lean,1.7,3,1.7,ink);
   }
   part(round,0,12+bob,12+lean,20,7,3,dark);
   part(round,-11,25+bob,12.6+lean,5,4,2,accent,0,.15);
  }
  for(const s of [-1,1]){
   const shoulder=at(16*s,28+bob,lean),lift=coffee&&s===1?10+10*Math.sin(t*1.6):0;
   const beat=Math.sin(t*13+i+s*2),mouse=s===-a&&i%3===0;
   const hand=sit?[x+a*(mouse?44:41)+(work?1.8*beat:0),mouse?63:63+(work?2.1*beat:.3*breathe),z+(mouse?34:10*s*-a)+(work?Math.cos(t*4+s)*2:0)]:
    at(play?8*s:15*s,play?14+4*wave:walk?0:14+lift,play?(s===-a?30-6*wave:14):walk?-15*step*s:18);
   const elbow=at(21*s,13+bob,sit?14:walk?-9*step*s:6);
   const cuff=hand.map((u,j)=>u*.78+elbow[j]*.22);
   orb(...shoulder,15,15,15,coat);limb(shoulder,elbow,13,coat);orb(...elbow,13,13,13,coat);
   limb(elbow,cuff,11.7,coat);limb(cuff,hand.map((u,j)=>u*.58+cuff[j]*.42),9.2,suit?milk:dark);
   if(s===-1)orb(...cuff,12,12,12,ink);
   orb(...hand,11,9,10,skin);orb(hand[0],hand[1]+2.5,hand[2]+a*s*4,6,5,5,skin);
   if(coffee&&s===1)mug(hand[0],hand[1]-3,hand[2],milk);
   if(play&&s===-a){
    const [u,v,w]=hand,paddle=[u+8*a,v+11,z+3];
    limb(hand,paddle,4,0xb4703e);
    shape(ball,...paddle,5,22,20,0xed345a,satin,0,a*.48);
   }
  }
  // One articulated head transform for eyes, cheeks, hair, frames and headset.
  const glance=sit&&!work?Math.pow(.5+.5*Math.sin(.94*t+i*1.6),4):0;
  const hy=walk?yaw:a*(sit?1.03-.6*glance:play?1.25:.38)+Math.sin(t*1.1+i)*.08;
  const pitch=sit?-.18-.14*glance+(work?.065*Math.sin(t*4):0):-.13+.075*breathe;
  const center=at(0,56+bob,lean+1);
  headRotation.setFromEuler(euler.set(pitch,hy,.04*breathe,'YXZ'));
  function point(u,y,w){
   v.set(u,y,w).applyQuaternion(headRotation);
   return [v.x+center[0],v.y+center[1],v.z+center[2]];
  }
  function face(u,y,w,l,h,b,c,roll=0,rx=0,g=ball,mat=satin){
   local.setFromEuler(euler.set(rx,0,roll,'XYZ')).premultiply(headRotation);
   euler.setFromQuaternion(local,'XYZ');
   if(near&&g===ball)g=detail;
   shape(g,...point(u,y,w),l,h,b,c,mat,euler.x,euler.y,euler.z);
  }
  face(0,0,0,44,45,44,skin,0,0,head);
  const blink=(t+i*.38)%(3.4+.12*(i%9))<.125;
  for(const s of [-1,1]){
   face(21*s,-3,0,8,12,8,skin);face(22*s,-3,2,5,7,5,cheeks);

   face(8*s,-2,20.6,5.5,blink?1:8,3.6,0x21182b);
   if(!blink)face(8*s-.7,-.45,22.3,1.9,1.9,1.3,0xffffff,0,0,ball,light);
   face(8*s,4.5,20.1,8.5,2.2,2.5,hair,s*.12);
   if(glasses){
    face(9*s,-2,23,16,14,145,ink,0,0,ring);
    limb(point(s*17,0,22),point(s*22,2,0),1.5,ink);
   }
  }
  if(glasses)limb(point(-2,-1,22),point(2,-1,22),1.5,ink);
  face(0,-6,21.8,4.3,4,3.2,skin);
  for(const s of [-1,1])face(s*2,-11.4,20.35,5.4,1.45,2.2,0x833e40,.23*s);
  if(style==='cap')face(0,3,-8,44,32,33,hair);
  else face(0,7,-6,47,38,41,hair);
  for(const s of [-1,1])face(s*19,6,0,9,22,19,hair);
  if(style==='cap'){
   face(0,15,0,53,33,54,coat);face(0,12,17,49,4,32,accent,0,-.08);
   face(0,31,0,5,4,5,dark);face(0,19,26,7,7,2.5,milk,.785,-.22,round);
  }else if(style==='coils'){
   for(let j=0;j<12;j++)face(18*Math.sin(j*pi/6),15+Math.sin(j*4)*2,18*Math.cos(j*pi/6),15,17,15,j%3?hair:hairLight);
   for(let j=0;j<5;j++)face(10*Math.sin(j*1.26),23,10*Math.cos(j*1.26),19,16,18,hair);
  }else{
   const sweep=i%3===1?-1:1;
   face(0,16,2,49,26,43,hair);
   face(-sweep*8,15,14,34,16,19,hair,sweep*.37);
   face(sweep*14,13,12,19,15,18,hair,-sweep*.64);
   face(-sweep*6,21,16,28,8,11,hairLight,sweep*.33);
   if(style==='bun'){
    face(0,23,-12,30,13,28,accent);face(0,30,-13,31,26,30,hair);
    face(-6,35,-8,21,14,18,hairLight,.18);
   }
   if(style==='bob'||style==='wave'){
    face(0,-4,-14,48,46,26,hair);
    for(const s of [-1,1]){
     face(s*20,-4,2,11,39,22,hair,-s*.08);
     if(style==='wave')face(s*20,-18,-8,13,32,21,hairLight,s*.32);
    }
   }
   if(style==='sweep')face(3,22,6,45,16,32,hair,.21);
  }
  if(headset){
   for(const s of [-1,1]){
    face(23*s,-2,0,12,23,23,ink);face(28*s,-2,0,6,17,18,accent);
    face(30*s,-2,0,4,11,11,dark);
    limb(point(s*25,1,0),point(s*23,19,0),4,ink);
    limb(point(s*23,19,0),point(s*12,31,0),4,ink);
   }
   limb(point(-12,31,0),point(12,31,0),4,ink);
   limb(point(-24,-8,5),point(-10,-13,22),2,ink);face(-9,-13,22,7,4,4,ink);
  }
 };
}

