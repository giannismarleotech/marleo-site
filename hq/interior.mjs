import {paintDesk} from './workstation.mjs?v=20261228-live3-d186a087cb';
import {annex,specialists,expand} from './specialists.mjs?v=20261222-h10';
import {stationFor,suite,suiteFloor} from './suites.mjs?v=20261222-h10';
import {cab} from './lift.mjs?v=20261222-h10';
import {network} from './showroom.mjs?v=20261222-h10';
import {upperFloor,lifts,city,screens} from './tower.mjs?v=20261222-h10';
import {facadeLogo} from './office-brand.mjs?v=20261222-h10';
import {makePeople} from './staff.mjs?v=20261222-h10';
import {build} from './complex.mjs?v=20261222-h10';
import {stations,names} from './office-status.mjs?v=20261228-live3-d186a087cb';
import * as T from './vendor/three.module.min.js';
import {desks,W,D} from './office-world.mjs?v=20261222-xl2';
import {palettes} from './office-art.mjs?v=20261222-office24';
import {floors} from './office-floors.mjs?v=20261222-office24';

const navy=0x142738,steel=0x455b70,white=0xe6edf2,slate=0x2a4157,ice=0xe3eff2,teal=0x24edd3,gold=0xffbc53,red=0xe6324f,wood=0x88664f;
const accents=[0xe0c597,0xb8907e,0x9caeb6];
const pi=Math.PI;
function bevel(){
 const g=new T.BoxGeometry(1,1,1,3,3,3),p=g.attributes.position,n=g.attributes.normal;
 for(let i=0;i<p.count;i++){
  const v=new T.Vector3().fromBufferAttribute(p,i);
  const a=v.clone().clampScalar(-.392,.392);
  v.sub(a).normalize();n.setXYZ(i,v.x,v.y,v.z);
  a.addScaledVector(v,.108);p.setXYZ(i,a.x,a.y,a.z);
 }
 return g;
}
export function campus(canvas,inside=false){
 const gl=canvas.getContext('webgl2',{alpha:inside,antialias:true,powerPreference:'high-performance'});
 if(!gl)throw Error('WebGL 2');
 const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:inside,antialias:true});
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,16000);
 scene.background=new T.Color(0x1a324e);
 scene.fog=new T.Fog(0x132745,8410,9420);
 scene.add(new T.HemisphereLight(0xfff1de,0xb7bdc2,1.41));
 const sun=new T.DirectionalLight(0xfff0de,2.05);
 sun.position.set(-750,1650,1450);sun.target.position.set(648,0,945);
 scene.add(sun,sun.target);sun.castShadow=true;
 Object.assign(sun.shadow.camera,{left:-2750,right:2750,top:2330,bottom:-2330,near:50,far:4750});
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.mapSize.set(2048,2048);
 sun.shadow.bias=-.00015;sun.shadow.normalBias=1.35;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
 const fill=new T.DirectionalLight(0xd3e0ee,1.07);fill.position.set(1200,460,-1200);scene.add(fill);
 const closeup=new T.PerspectiveCamera(44,1,1.5,46000);
 const night=new T.Fog(0x1a324e,230,1100),haze=scene.fog;
 let lens=camera;
 const cube=new T.BoxGeometry(),round=bevel(),ball=new T.SphereGeometry(.5,14,10),tube=new T.CylinderGeometry(.5,.5,1,16),cone=new T.ConeGeometry(.5,1,12),ring=new T.TorusGeometry(.5,.012,6,56);
 const satin=new T.MeshStandardMaterial({roughness:.67,metalness:.1});
 const light=new T.MeshBasicMaterial(),glass=new T.MeshPhongMaterial({transparent:true,opacity:.17,depthWrite:false,shininess:85});
 const quad=new T.PlaneGeometry();
 const c=document.createElement('canvas');c.width=c.height=128;
 const pen=c.getContext('2d'),gradient=pen.createRadialGradient(64,64,0,64,64,64);
 [1,.92,.6,.22,.07,0].forEach((a,i)=>gradient.addColorStop(i/5,'rgba(255,255,255,'+a+')'));
 pen.fillStyle=gradient;pen.fillRect(0,0,128,128);
 const feather=new T.CanvasTexture(c);
 const contact=new T.MeshBasicMaterial({map:feather,transparent:true,opacity:.72,depthWrite:false});
 const spill=new T.MeshBasicMaterial({map:feather,transparent:true,blending:T.AdditiveBlending,opacity:.13,depthWrite:false});
 const exterior=new T.MeshLambertMaterial();
 const materials=[satin,light,glass,contact,exterior,spill];
 const key=(g,m)=>g.id+'|'+m.id;
 const statics=new Map(),moving=new Map(),obj=new T.Object3D(),tone=new T.Color();
 const decks=lifts.map(y=>{const g=new T.Group();g.position.y=y;g.visible=y===0;scene.add(g);return g});
 const actors=new T.Group();scene.add(actors);
 let deck=0,active=0,dynamic=false;
 const rot=new T.Quaternion(),axis=new T.Vector3(0,1,0),vec=new T.Vector3();
 function shape(g,x,y,z,w,h,d,color,mat=satin,rx=0,ry=0,rz=0){
  const pool=dynamic?moving:statics;
  const k=dynamic?key(g,mat):deck+'|'+key(g,mat)+'|'+(x<0?'W':x>1296?'E':z>=1880?'S':'C')+Math.floor(z/730);
  let group=pool.get(k);
  if(!group){
   group={g,mat,deck,n:0,items:[]};pool.set(k,group);
   if(dynamic){
    group.mesh=mesh(group,g===ball?1024:g===tube?768:128);group.mesh.castShadow=false;group.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
   }
  }
  obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set(rx,ry,rz);obj.updateMatrix();
  if(dynamic){
   group.mesh.setMatrixAt(group.n,obj.matrix);group.mesh.setColorAt(group.n++,tone.set(color));return group.n-1;
  }else group.items.push([obj.matrix.clone(),color]);
 }
 function mesh(b,count){
  const m=new T.InstancedMesh(b.g,b.mat,count);m.castShadow=b.mat===satin;m.receiveShadow=m.castShadow||b.mat.isMeshStandardMaterial;
  m.frustumCulled=!dynamic;(dynamic?actors:decks[b.deck]).add(m);return m;
 }
 const box=(...a)=>shape(cube,...a),soft=(...a)=>shape(round,...a),orb=(...a)=>shape(ball,...a);
 const neon=(x,y,z,w,h,d,col)=>box(x,y,z,w,h,d,col,light);
 const shade=(x,z,w,d,y=1)=>shape(quad,x,y,z,w,Math.abs(d),1,0x08091a,contact,-pi/2);
 const glow=(x,y,z,w,h,color,tilt=-pi/2)=>shape(quad,x,y,z,w,h,1,color,spill,tilt);
 const pole=(x,y,z,r,h,col,mat=satin)=>shape(tube,x,y,z,r,h,r,col,mat);
 const hoop=(x,y,z,r,col)=>shape(ring,x,y,z,r,r,85,col,light,pi/2);
 function limb(a,b,r,col,mat=satin){
  const [x,y,z]=a,[X,Y,Z]=b;
  vec.set(X-x,Y-y,Z-z);const len=vec.length();
  rot.setFromUnitVectors(axis,vec.normalize());
  const e=obj.rotation.setFromQuaternion(rot);
  shape(tube,(x+X)/2,(y+Y)/2,(z+Z)/2,r,len,r,col,mat,e.x,e.y,e.z);
 }
 let seed=217;function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 const extras=[],textures=[];
 function sign(x,y,z,w,h,texture,tilt=0){
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}));
  mesh.position.set(x,y,z);mesh.rotation.x=tilt;scene.add(mesh);extras.push(mesh);textures.push(texture);
 }
 function textPlate(text,x,y,z,w,h,color,tilt=0){
  const c=document.createElement('canvas');c.width=1024;c.height=128;
  const p=c.getContext('2d');p.fillStyle=color;p.textAlign='center';p.textBaseline='middle';p.font='800 79px system-ui, sans-serif';p.fillText(text,512,60,985);
  sign(x,y,z,w,h,new T.CanvasTexture(c),tilt);
 }
 function fir(x,z,h,y,festive=false){
  pole(x,y+h*.14,z,.09*h,h*.28,wood,exterior);
  pole(x,y+h*.49,z,6,h*.96,wood);
  for(let n=0;n<18;n++)for(let j=0;j<19;j++){
   const a=j*.331+n*1.229,r=(1-n/19)*h*(.27+.08*rand()),Y=y+34+n*8.6;
   const X=x+Math.sin(a)*r,Z=z+Math.cos(a)*r;
   limb([x,Y+14,z],[X,Y-8,Z],4,0x345542);
   shape(ball,(x+X)/2,Y+4,(z+Z)/2,15,12,r+7,[0x234333,0x30513c,0x1e3929][j%3],satin,.31*Math.cos(a),a,-.31*Math.sin(a))
  }
  if(!festive)return;
  for(let i=0;i<88;i++){
   const f=i/88,a=f*9*pi,r=(1-f)*h*.29+5;
   orb(x+Math.cos(a)*r,y+h*(.17+.75*f),z+Math.sin(a)*r,i%3?5:10,i%3?5:10,i%3?5:10,[0xff1837,0xffd149,0xfff0b5,0xfffbef][i%4],light);
  }
  const star=new T.Shape();
  for(let i=0;i<10;i++){
   const a=i*pi/5,r=i%2?7:17;
   star[i?'lineTo':'moveTo'](Math.sin(a)*r,Math.cos(a)*r);
  }
  star.closePath();
  const tip=new T.Mesh(new T.ExtrudeGeometry(star,{depth:3,bevelSegments:2,bevelThickness:1,bevelSize:1}),new T.MeshBasicMaterial({color:0xffdc49}));
  tip.position.set(x,y+h*1.065,z);tip.rotation.x=-.58;scene.add(tip);extras.push(tip);
  for(let i=0;i<8;i++){
   const a=i*pi/4,s=13+rand()*19,X=x+Math.sin(a)*55,Z=z+Math.cos(a)*55;
   box(X,y+s/2,Z,s,s,s,[red,0x1b8970,0x155293][i%3]);box(X,y+s/2,Z,4,s+1,s+1,gold);box(X,y+s/2,Z,s+1,s+1,4,gold);
  }
 }
 box(648,117,21,432,234,38,0x0d1b32);
 for(let i=-34;i<=34;i++){
  box(648+i*6,117,41,3,232,3,0x1a324b);
 }
 for(let i=0;i<18;i++){
  const x=44+i*71;
  if(x>428&&x<870)continue;
  box(x,62,1,70,126,4,0x0d2841);
  for(let j=0;j<4;j++)box(x+j*12-18,40+j*5,5,7,63+j*10,3,0x21435b);
  neon(x,118,11,65,2.4,4,0xffd69a);
  glow(x,107,14,100,60,0xe68839,0);
 }
 for(const d of [-1,1]){
  const X=648+d*209;
  box(X,165,44,12,134,10,steel);neon(X,175,50,3,98,2,ice);
  limb([X,226,14],[X+d*131,117,14],18,steel);
  limb([X,226,26],[X+d*131,117,26],5,ice,light);
  pole(X,239,14,9,9,red,light);
  for(let i=1;i<=5;i++)box(X+d*21*i,130,14,8,160-i*25,8,steel);
 }
 box(648,235,21,450,6,54,slate);
 neon(648,237,44,423,2.4,2,0x7bbaff);
 for(const d of [-1,1]){
  const X=648+191*d;
  neon(X,85,44,2,71,3,d===1?0xff3f7b:0xff8234);
  glow(X,90,45,38,115,d===1?0xff3f7b:0xff8234,0);
 }
 facadeLogo(scene,extras,textures);
 const leaf=new T.BufferGeometry(),pts=[],idx=[];
 for(let i=0;i<9;i++){
  const t=i/8,w=Math.pow(Math.sin(Math.PI*t),.77)*.51;
  for(let j=-1;j<2;j++)pts.push(j*w,t-.31*t**4,t*t+.18*w*Math.abs(j));
  if(i)for(let k=0;k<2;k++){const a=i*3+k;idx.push(a-3,a-2,a,a-2,a+1,a)}
 }
 leaf.setAttribute('position',new T.Float32BufferAttribute(pts,3));leaf.setIndex(idx);leaf.computeVertexNormals();
 const foliage=new T.MeshStandardMaterial({roughness:.57,side:T.DoubleSide});
 materials.push(leaf,foliage);
 function plant(x,z,y=0,k=1){
  shade(x,z,76*k,76*k,y+2);
  pole(x,y+15*k,z,32*k,30*k,0x676762);pole(x,y+31*k,z,28*k,2,0x271e16);
  for(let i=0;i<38;i++){
   const a=i*2.3999,r=rand(),h=k*(29+37*r);
   shape(leaf,x,y+30*k,z,k*(5+rand()*5),h,k*(32-r*22),[0x475c35,0x293f25,0x657248,0x2d4830][i%4],foliage,0,a);
  }
 }
 function mug(x,y,z,col){pole(x,y+6,z,11,12,col);pole(x,y+12,z,9,1,0x542a20);shape(ring,x+6,y+6,z,8,8,85,col)}
 // Lounge with a winter display and a double galley.
 box(216,1,113,400,2,194,0x36393b);
 for(let i=0;i<3;i++){
  const x=89+65*i;
  soft(x,20,68,64,28,58,0x624933);soft(x,46,43,64,60,21,0x75563e);
  soft(x,35,76,62,11,43,0x906f54);
 }
 for(const x of [51,257])soft(x,32,68,15,51,66,wood);
 for(const x of [91,213])shape(round,x,57,62,32,30,17,0xe9ddd2,satin,-.25,0,.2);
 shade(151,151,154,75,3);pole(151,15,151,50,24,navy);pole(151,31,151,95,8,wood);mug(136,35,148,white);
 box(165,37,156,32,3,21,0x273b4d);box(165,39,156,27,1,18,0x54aebf);
 fir(344,110,194,2,true);
 shade(344,110,172,140,4);shade(159,72,318,124,3);
 glow(344,5,110,251,215,0xff8837);
 for(let i=0;i<24;i++){
  const t=i/24,a=t*9*pi,r=(1-t)*57+7;
  glow(344+Math.cos(a)*r,40+143*t,110+Math.sin(a)*r,18,18,i%5?0xffaf3c:0xff5050,-.55);
 }
 glow(344,210,120,67,67,0xffb025,-.55);
 for(let i=0;i<5;i++){
  const x=939+i*47;
  glow(x,60,50,84,82,0xffaa55);
  box(x,97,41,17,1.8,3,0xad8a5e);
 }
 shade(939,153,227,113,2);shade(616,95,246,165,3);
 for(let i=0;i<12;i++){
  const x=34+i*27;
  neon(x,113-11*Math.sin(i*pi/11),17,4,6,4,i%3?0xffcf77:0xff5077);
  glow(x,113-11*Math.sin(i*pi/11),21,31,31,i%3?0xffbc41:0xff3077,0);
 }
 box(614,1,115,300,2,146,0x35373b);
 for(const x of [542,692])for(const z of [62,133])box(x,21,z,8,43,8,steel);
 box(616,46,97,175,8,97,0x295a59);
 for(const a of [-1,1]){box(616,50.4,97+a*46,174,1,2,white);box(616+a*86,50.4,97,2,1,94,white)}
 box(616,50.4,97,170,1,1.4,white);box(616,60,97,2,20,107,navy);box(616,71,97,3,2,108,white);
 for(const x of [796,856]){
  soft(x,39,60,50,74,60,slate);soft(x,92,42,50,62,30,navy);box(x,96,59,39,41,4,0x203c50);
  neon(x,118,60,42,6,3,x===796?0xff7850:teal);pole(x-9,79,75,5,14,steel);orb(x-9,88,75,10,10,10,red);
  for(let j=0;j<3;j++)pole(x+2+j*6,78,79,4,4,gold);
 }
 for(let i=0;i<6;i++){
  const x=939+i*47;
  box(x,28,43,46,54,62,wood);box(x,36,75,25,3,2,navy);
  if(i<5){box(x,105,24,46,39,31,slate);neon(x,86,40,44,2,3,0xffd791)}
 }
 box(1057,56,43,289,6,69,white);
 box(1026,59,46,57,2,42,steel);box(1026,60,46,49,1,34,navy);
 pole(1026,72,23,4,26,steel);box(1026,85,32,4,4,20,steel);
 box(1106,59,44,70,2,49,navy);
 for(const x of [1088,1124])for(const z of [34,55])hoop(x,61,z,16,0x98a8b5);
 soft(955,76,49,37,40,33,navy);box(955,74,66,22,22,2,steel);
 neon(955,89,67,13,3,2,teal);mug(955,59,72,white);
 for(let i=0;i<3;i++)mug(1160+i*13,59,51,[gold,white,red][i]);
 soft(1232,63,45,63,123,65,0xa9bbc4);box(1232,78,78,61,2,2,navy);box(1210,60,79,4,26,4,steel);
 box(928,26,155,145,50,54,wood);box(928,54,155,164,9,68,0xeee7d9);
 pole(923,62,155,33,7,steel);
 for(let i=0;i<5;i++)orb(912+i*5,69,155+i%2*6,12,12,12,i%2?0xfb7a23:0xc9332a);
 for(const x of [874,976]){
  pole(x,17,208,7,34,navy);pole(x,4,208,26,4,steel);pole(x,36,208,33,9,0xc16e42);
 }
 textPlate('KEUKEN',1048,105,41,165,32,'#fff6dc');
 // Glass dividers, wood floors, recessed aisle lights and department signs.
 for(let j=0;j<3;j++){
  const x=216+j*432;
  for(let k=0;k<69;k++){
   const z=243+24*k;
   box(x,1,z,356,1,23.5,[0xb87e59,0xb98564,0xb28060,0xbf8c63][k%4]);
   box(x-134+(k*53)%274,1.6,z,.9,.3,23,0x956749);
  }
  box(x,24,237,305,46,18,slate);
  neon(x,48,236,288,2,12,accents[j]);textPlate(floors[j].label.toUpperCase(),x,25,247,283,36,'#ffffff');
  for(const a of [-1,1]){
   plant(x+a*156,242,1,.76);
   neon(x+a*180,2,1054,3,1,1632,accents[j]);
   for(let q=0;q<8;q++)glow(x+a*180,3,337+q*202,42,405,accents[j]);
  }
 }
 for(const x of [432,864])for(let n=0;n<4;n++){
  const z=410+392*n;
  box(x,38,z,7,73,203,0xadbcc3,glass);
  box(x,75,z,10,4,205,steel);neon(x,77,z,6,2,202,ice);
  for(const a of [-1,1])box(x,39,z+a*100,9,77,8,steel);
  plant(x,z+124,1,.87);plant(x,z-120,1,.66);
 }
 // Reuse each authenticated status texture on the desk and on the operations wall.
 const monitors=[];let lastRows=[];
 const drawn=[];
 function sync(rows){
  lastRows=rows;studio?.sync(rows);
  for(const r of rows){
   if(!monitors[r.index])continue;
   if(inside){monitors[r.index].tick=-1;continue}
   const current=JSON.stringify([r.state,r.detail,r.role,r.review,r.next]);
   if(drawn[r.index]===current)continue;
   drawn[r.index]=current;
   const {canvas,map}=monitors[r.index],c=canvas.getContext('2d');
   c.fillStyle='#102039';c.fillRect(0,53,512,235);
   c.font='bold 22px system-ui';c.fillStyle=r.state==='running'?'#65f7b4':'#ffb887';c.fillText(names[r.state]||'Geen status',18,91);
   c.fillStyle='#e7f2ff';c.font='500 23px system-ui';
   let line='',y=131;
   for(const word of (r.detail||r.role).split(/\s+/)){
    if(c.measureText(line+' '+word).width>462){c.fillText(line,18,y);line='';y+=31}
    line+=(line?' ':'')+word;
   }
   if(y<=219)c.fillText(line,18,y);
   c.fillStyle='#18273b';c.fillRect(0,231,512,57);
   c.fillStyle='#ffba91';c.font='bold 20px system-ui';c.fillText(r.review?r.review+' te bekijken':r.next?'Volgende ronde '+new Date(r.next).toLocaleTimeString('nl-BE',{hour:'2-digit',minute:'2-digit'}):r.department||r.role,16,268,310);
   c.fillStyle='#fff';c.fillText('marleo.tech',365,268,134);map.needsUpdate=true;
  }
 }
 function allocate(i){
  const c=document.createElement('canvas');c.width=1024;c.height=576;c.getContext('2d').scale(2,2);
  const p=c.getContext('2d'),accent=palettes[i%24][0];
  const rect=(x,y,w,h,color)=>{p.fillStyle=color;p.fillRect(x,y,w,h)};
  rect(0,0,512,288,'#101d39');rect(0,0,512,53,'#263659');
  rect(14,14,24,24,accent);p.fillStyle='white';p.font='bold 27px system-ui';p.fillText(stations[i]?.[1]||specialists[i-24].slice(1,3).join(" · "),52,36,446);
  const texture=new T.CanvasTexture(c);
  monitors[i]={canvas:c,map:texture}
 }
 for(let i=0;i<24;i++)allocate(i);
 function monitor(i,x,z,a,tilt){
  if(!monitors[i])allocate(i);
  sign(x,84,z,73,43,monitors[i].map);
  const m=extras.at(-1);m.rotation.set(0,-a*pi/2,tilt,'ZYX');
  monitors[i].panel=m;m.material.toneMapped=false;
  m.rotateOnWorldAxis(axis,.20*a);
  m.material.transparent=false;m.material.depthWrite=true;
 }
 function desk(d,large=false){
  const {x,z,dir:a,i,bay}=d,X=n=>x+a*n;
  shade(X(20),z,235,207,2.2);shade(x,z,112,112,3.8);shade(X(70),z,120,194,3.7);
  glow(X(61),4,z,134,182,accents[bay]);
  soft(X(39),2.6,z,157,1.6,154,[0x383939,0x444342,0x30383f][bay]);
  soft(X(71),47,z,71,5,128,navy);neon(X(35),48,z,2,1.6,118,accents[bay]);
  for(const t of [-1,1])box(X(71),26,z+t*55,66,47,6,steel);
  soft(X(71),51,z,large?86:73,6,large?171:130,0x795b42);
  if(inside){
   // Compact workstation, front I/O, drive light and cable tray.
   soft(X(89),64,z+32,27,19,15,0x1d2128);
   box(X(75),64,z+32,1,16,13,0x43494e);
   for(let j=0;j<5;j++)box(X(74),61+j*1.1,z+32,.8,.42,10,0x161b23);
   box(X(74),68,z+31,1,1.3,4,0x0b121a);
   neon(X(74),68,z+36,1.4,1.3,1.3,0x6eefe1);
   box(X(95),44,z,10,5,92,0x161c21);
   surface('walnut',X(71),54.15,z,large?82:70,large?167:126,0xc1aa91,false,135);
   for(const b of [-1,1]){
    box(X(74),24,z+b*50,58,4,9,0x15181e);
    box(X(74),5,z+b*50,65,6,9,0x20232b);
    box(X(74),19,z+b*50,17,28,12,0x46484a)
   }
   box(X(102),36,z,4,14,92,0x27282b);
   for(let j=0;j<4;j++)box(X(101),42,z+j*4,2,23,2,0x101419);
   if(large){
    soft(X(59),55,z+65,26,2,16,0x101720);
    box(X(59),56.4,z+65,24,.8,14,0x354960);
    box(X(55),57,z+66,2,.8,7,0xb1a990);
    for(let k=0;k<4;k++)box(X(53)+2*k,56,z-62,1,1,16,k%2?0x232834:0xa99f8b)
   }
  }
  box(X(72),54.4,z,64,1,80,0x344452);
  box(X(88),57,z,23,4,29,navy);pole(X(90),66,z,5,22,steel);
  const tilt=-a*.32;
  shape(round,X(83),83,z,7,50,81,navy,satin,0,.2*a,tilt);
  monitor(i,X(79),z+.9,a,tilt);
  soft(X(43),56,z,19,3,49,navy);
  for(let j=-4;j<=4;j++)for(let k=-1;k<=1;k++)box(X(43+5*k),58,z+j*5,4,1,3.8,k===1&&j===4?accents[bay]:0x99a9c1);
  glow(X(60),59,z,81,95,0x47b0ec);
  shade(X(88),z,49,62,55.2);
  shade(X(45),z-47,32,28,54.7);
  glow(X(84),59,z-48,57,51,0xffb748);
  orb(X(46),58,z+34,8,5,13,white);
  mug(X(46),54,z-47,0x41494e);
  if(i%3===0)plant(X(85),z+49,54,.36);
  else{box(X(82),56,z+49,31,3,22,accents[bay]);box(X(82),58,z+49,28,1,20,white);box(X(77),59,z+48,2,1,16,navy)}
  box(X(99),73,z-56,3,39,3,steel);soft(X(88),93,z-56,26,5,9,steel);neon(X(87),90,z-56,22,1,7,0xffdc98);
  pole(x,19,z,9,28,steel);
  for(let j=0;j<5;j++){
   const b=j*pi*.4;
   limb([x,12,z],[x+24*Math.sin(b),8,z+24*Math.cos(b)],5,navy);
   orb(x+24*Math.sin(b),6,z+24*Math.cos(b),7,8,7,navy);
  }
  soft(x,33,z,46,9,47,slate);soft(X(-22),58,z,10,57,44,navy);soft(X(-18),61,z,8,40,39,0x2d3539);
  if(inside){
   for(const b of [-1,1]){
    box(X(-21),85,z+b*12,3,16,3,steel);
    soft(X(-17),64,z+b*19,6,39,3,0x49535a);
    soft(X(1),53,z+b*23,26,4,6,0x262b31);
    box(X(-4),43,z+b*23,3,16,3,steel)
   }
   soft(X(-21),94,z,11,16,32,0x202830);
   for(let j=0;j<5;j++)soft(X(-14),46+j*7,z,3.8,5.9,34,0x394147);
   for(let j=-4;j<=4;j++)box(X(35),58,z+j*5.1,2.4,1,4,0x515966);
   box(X(48),60.4,z+34,3,1.2,1,0x34383d);
   pole(X(96),54.6,z-36,9,1,0x262529);
   box(X(71),49,z,73,1,large?172:131,0x51331f)
  }
  soft(X(-22),83,z,13,10,37,0x31383c);
  soft(X(-23),80,z,14,3,31,0x41494e);
  for(const s of [-1,1])box(X(-23),55,z+s*22,6,46,3,steel);
  for(const b of [-1,1])soft(x,47,z+22*b,31,6,4,steel);
 }
 const assignments=desks.map(stationFor).concat(annex);
 if(!inside)for(const d of desks)desk(d);
 if(inside){
 for(let j=0;j<3;j++){
  const x=216+j*432;
  for(let i=0;i<4;i++){
   const z=410+392*i;
   box(x,226,z,280,8,39,navy);
   neon(x,221,z,262,3,29,0xffe6bc);
   for(const a of [-1,1])pole(x+a*124,244,z,2,31,steel);
   glow(x,219,z,344,119,0xffc073,pi/2);
   for(const a of [-1,1]){
    const lamp=x+a*156;
    box(lamp,244,z+132,9,17,243,slate);
    neon(lamp,235,z+132,5,2,234,ice);
   }
   for(let k=-3;k<=3;k++)box(x+k*48,253,z,9,9,389,0x495069);
   box(x,249,z-156,432,15,21,0x263953);
  }
 }
 for(const x of [120,195,920,980,1100]){
  pole(x,207,138,2,97,navy);pole(x,161,138,26,21,0xbf8144);
  pole(x,151,138,22,3,0xffce84,light);
  glow(x,149,138,77,77,0xffaf54,pi/2);
 }
 for(let z=297;z<1870;z+=392){
  for(const x of [432,864]){
   for(const d of [-1,1]){
    const u=x+d*25;
    for(let n=0;n<6;n++)box(u,1,z+29+n*57,3,1,26,0x899cb0);
   }
  }
 }
 }
 const kit={inside,scene,extras,textures,materials,box,soft,neon,shade,shape,limb,pole,orb,glass,satin,light,plant,rand,textPlate,sign,mug,ring,glow,monitors};
 const surface=build(kit);
 const studio=inside?network(kit):null;
 const complete=new Set();
 function prepare(n){
  if(complete.has(n))return;
  complete.add(n);
  const first=n?extras.length:0;
  dynamic=false;deck=n;
  if(n){
   if(suite(n))suiteFloor(n,{...kit,surface,desk},studio);
   else upperFloor(n,{...kit,surface})
  }
  if(inside){
   studio.floor(n);
   if(!suite(n))for(const d of assignments)if(d.level===n)desk(d,true)
  }
  for(const m of extras.slice(first))decks[n].add(m);
  for(const b of statics.values()){
   if(b.deck!==n||!b.items)continue;
   b.mesh=mesh(b,b.items.length);
   b.items.forEach(([m,color],i)=>{b.mesh.setMatrixAt(i,m);b.mesh.setColorAt(i,tone.set(color))});
   b.mesh.computeBoundingSphere();b.items=null;
  }
  deck=0;dynamic=true;
  if(lastRows.length)sync(lastRows)
 }
 prepare(0);
 const elevator=inside?cab(scene,materials,textures,glass):null;
 const skyline=inside?city(scene,canvas,extras,materials,textures,rand):null;
 // Clear only the depth-tested TV raster. The sandboxed website stays behind
 // the foreground geometry, including the people crossing the room.
 const portals=[];
 if(inside){
  const cutout=new T.MeshBasicMaterial({color:0,transparent:true,opacity:0,blending:T.NoBlending,depthWrite:false,toneMapped:false,fog:false});
  for(const [i,group] of screens.entries()){
   portals[i]=group.map(([x,y,z,width])=>{
    const portal=new T.Mesh(new T.PlaneGeometry(width,width*9/16),cutout);
    portal.position.set(x,y,z+.25);portal.renderOrder=5000;portal.visible=false;
    decks[i].add(portal);extras.push(portal);return portal
   })
  }
 }
 const panorama=scene.background,backdrop=new T.Color(0x182431);
 dynamic=true;

 const worker=makePeople({materials,textures,shape,ball,round,tube,ring,satin,light,limb,orb,mug,shade,neon});
 let pcClock=0;
 function begin({w,h,scale=1,cx=648,cy=900,top=185,angle=.73,ratio,focus,walk},t){
  const size=walk?.ultra?Math.min(3840/w,2160/h,4):Math.min(ratio,Math.sqrt((walk?8294400:5100000)/(w*h)),2);
  if(canvas.width!==Math.floor(w*size)||canvas.height!==Math.floor(h*size)){
   renderer.setPixelRatio(size);renderer.setSize(w,h,false);
  }
  const z=(cy-top)/Math.sin(angle);
  camera.position.set(cx,8000*Math.sin(angle),z+8000*Math.cos(angle));camera.lookAt(cx,0,z);
  camera.left=-w/scale/2;camera.right=-camera.left;camera.top=h/scale/2;camera.bottom=-camera.top;
  camera.updateProjectionMatrix();
  scene.background=(walk||focus!=null)?panorama:backdrop;
  lens=camera;scene.fog=haze;
  if(walk){
   lens=closeup;scene.fog=night;
   const level=walk.level||0;
   prepare(level);elevator?.(walk);
   pcClock=walk.program??t;studio?.update(pcClock,level);
   if(active!==level){
    decks[active].visible=false;decks[level].visible=true;actors.position.y=lifts[level];
    active=level;sun.position.y=1650+lifts[level];sun.target.position.y=lifts[level];
    renderer.shadowMap.needsUpdate=true
   }
   closeup.aspect=w/h;closeup.fov=walk.fov;
   decks[active].visible=!walk.travelY;actors.visible=!walk.travelY;
   closeup.position.set(walk.x,walk.eye+lifts[level]+(walk.travelY||0),walk.z);
   closeup.rotation.set(walk.pitch,-walk.yaw,0,'YXZ');
   night.near=level?1600:850;night.far=level?6000:4200;
   const dusk=walk.night??level===8;
   renderer.toneMappingExposure=dusk?.87:1.04;
   skyline?.update(level,closeup,t,dusk);
   closeup.updateProjectionMatrix();closeup.updateMatrixWorld();
  }else if(focus!=null){
   lens=closeup;scene.fog=night;
   const desk=desks.find(d=>d.i===focus);
   const ratio=w/h,sway=Math.sin(t*.4);
   closeup.aspect=ratio;closeup.fov=44;
   if(desk){
    const {x,z,dir:a}=desk;
    const dist=Math.max(192,174/ratio);
    closeup.position.set(x+a*(22+dist*(.18+sway*.065)),67+dist*.31,z+dist);
    closeup.lookAt(x+a*27,66,z);
    night.near=dist*1.35;night.far=dist*6.4;
   }else{
    const x=focus===-2?219:focus===-3?1065:648;
    const dist=Math.max(412,603/Math.max(.83,ratio));
    closeup.position.set(x+sway*40,118+dist*.37,74+dist);
    closeup.lookAt(x,focus===-3?84:107,70);night.near=dist*1.39;night.far=dist+1540;
   }
   closeup.updateProjectionMatrix();
  }
  for(const b of moving.values())b.n=0;
  if(active){
   for(const a of [-1,1]){
    const x=648+a*108;
    glow(x,105,(active===4||active===5)?2176:1461,46,298,a>0?0xff3976:0xff9d55,0);
    glow(x,3,(active===4||active===5)?2116:1401,110,305,0xff986a)
   }
   if(active===2)for(let k=0;k<22;k++)neon(548+9*k,74,401,4,2+Math.abs(Math.sin(k*1.41+t*3))*5,2,0x68ffbe);
   if(active===8)for(let k=0;k<4;k++)pole(1409+302*Math.sin(t*.8+k*pi/2),17,491+302*Math.cos(t*.8+k*pi/2),12,6,0xff784d,light);
   return
  }
  for(let i=0;i<24;i++){
   const a=i*2.4,r=57-i*1.8;
   if(Math.cos(t*2+i)>.1)orb(344+Math.cos(a)*r,40+i*6,110+Math.sin(a)*r,7,7,7,i%3?0xfffcc5:0xff6666,light);
  }
  for(const x of [796,856]){
   const color=x===796?0xff7850:teal;
   neon(x+Math.cos(t*3+x)*11,91+Math.sin(t*4)*7,62,3,3,2,0xffffae);
   neon(x+Math.cos(t*3+x)*10,83,62,11,2,2,white);
   for(let j=0;j<8;j++)neon(x-12+(j%4)*8,103+Math.floor(j/4)*4,62,6,2,2,j<4?ice:color);
   glow(x,99,63,52,47,color,0);
  }
 }
 function render(t,rally){
  if(rally){
   const f=t*3.4/pi%2,u=f%1;
   // Parabolic flight between racket, table bounce, net clearance and return.
   const q=Math.min(u,1-u);
   const height=q<.24?73-18*(q/.24)**2:55+26*(1-((q-.5)/.26)**2);
   orb(616+(f<1?1:-1)*(2*u-1)*86,height,97,8,8,8,0xffcd6a,light);
  }
  if(inside)for(const d of assignments){
   if(d.level!==active)continue;
   const pc=monitors[d.i],row=lastRows[d.i];
   if(!pc?.panel||!row)continue;
   const distance=Math.hypot(lens.position.x-d.x,lens.position.z-d.z);
   const tick=Math.floor(pcClock*(distance<275?5:distance<550?1:.25));
   if(pc.tick===tick&&pc.tick>=0)continue;
   pc.tick=tick;paintDesk(pc.canvas,row,pcClock);pc.map.needsUpdate=true
  }
  for(const g of moving.values()){g.mesh.count=g.n;g.mesh.instanceMatrix.needsUpdate=true;g.mesh.instanceColor.needsUpdate=true}
  renderer.render(scene,lens);
 }
 function dispose(){

  for(const b of [...statics.values(),...moving.values()])b.mesh.dispose();
  for(const g of new Set([cube,round,ball,tube,cone,ring,quad,feather,...materials,...textures]))g.dispose();
  for(const m of extras){m.geometry.dispose();m.material.dispose()}
  skyline?.dispose();sun.shadow.dispose();renderer.dispose();
 }
 function screenAt(x,y,w,h){
  const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(x*2/w-1,1-2*y/h),closeup);
  ray.far=350;
  const hit=ray.intersectObjects(monitors.filter(m=>m?.panel?.parent===decks[active]).map(m=>m.panel),false)[0];
  return hit?monitors.findIndex(m=>m?.panel===hit.object):-1
 }
 return {sync,prepare,begin,worker,render,dispose,portals,lens:closeup,monitors,screenAt};
}
