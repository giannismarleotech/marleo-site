import * as T from './vendor/three.module.min.js';
import {screens,lifts} from './tower.mjs?v=20261222-t8';

// The browser composites live pages into the perspective of each physical display.
const channels=['marleo.tech','airmasters.be','ferconstruction.be','abfirestop.be','monga-automotive.be','nabili.be','ovhconstruct.be','trusttap.be','cafenava.be','beautysalonelena.be'];
export function television(root,p,canvas,portals){
 const id=n=>root.querySelector('#'+n);
 const layer=id('tv'),controls=id('channels'),list=id('channel'),link=id('website'),auto=id('auto');
 let channel=0,cycle=true,next=0,previous=-1;
 channels.forEach((s,i)=>list.add(new Option(s,i)));
 const panels=[0,1].map(()=>{
  const box=document.createElement('div');box.className='display';box.hidden=true;layer.append(box);return box
 });
 const update=()=>{
  list.value=channel;link.href='https://'+channels[channel]+'/';
  auto.textContent=cycle?'Ⅱ':'▶';auto.title=cycle?'Zender vasthouden':'Automatisch wisselen';auto.setAttribute('aria-label',auto.title);
  canvas.dispatchEvent(new Event('hqsky'))
 };
 update();
 list.onchange=()=>{channel=Number(list.value);cycle=false;update()};
 auto.onclick=()=>{cycle=!cycle;next=0;update()};
 function load(panel,domain){
  if(panel.dataset.key===domain)return;
  panel.dataset.key=domain;
  const frame=document.createElement('iframe');
  frame.setAttribute('sandbox','allow-scripts');frame.referrerPolicy='no-referrer';
  frame.tabIndex=-1;frame.title=domain;frame.src='https://'+domain+'/';
  const label=document.createElement('span');label.textContent='MARLEO    /    '+domain;
  panel.replaceChildren(frame,label)
 }
 const vp=new T.Matrix4(),local=new T.Matrix4(),screen=new T.Matrix4(),v=new T.Vector3(),scale=new T.Vector3();
 return (lens,w,h,t)=>{
  const level=p.level;
  if(previous!==level){next=0;previous=level}
  let showing=false;
  vp.multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse);
  for(const [i,panel] of panels.entries()){
   const info=screens[level][i];if(info)portals[level][i].visible=false;panel.hidden=true;
   if(!info)continue;
   const [x,y,z,width]=info;
   if(p.z<=z+25||(!level&&(p.x> -660||p.z>951))||(level===2&&(p.x<135||p.x>1145))||(level===4&&p.x>620))continue;
   v.set(x,y+lifts[level],z).applyMatrix4(vp);
   if(v.z< -1||v.z>1||Math.abs(v.x)>1.65||Math.abs(v.y)>1.6)continue;
   if(!showing&&cycle){
    if(!next)next=t+28;
    if(t>=next){channel=(channel+1)%channels.length;next=t+28;update()}
   }
   const offset=showing?1:0;showing=true;
   local.makeTranslation(x-width/2,y+width*9/32+lifts[level],z).scale(scale.set(width/1280,-width/1280,1));
   screen.set(w/2,0,0,w/2,0,-h/2,0,h/2,0,0,0,0,0,0,0,1).multiply(vp).multiply(local);
   const m=screen.elements,s=m[15];for(let j=0;j<16;j++)m[j]/=s;m[8]=m[9]=m[11]=0;m[10]=1;
   load(panel,channels[(channel+offset)%channels.length]);
   panel.style.transform='matrix3d('+screen.elements.join(',')+')';panel.hidden=false;portals[level][i].visible=true
  }
  for(const panel of panels)if(panel.hidden&&panel.dataset.key){panel.replaceChildren();delete panel.dataset.key}
  controls.hidden=!showing;
 }
}

