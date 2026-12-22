import {facadeLogo} from './office-brand.mjs?v=20261222-at5';
import {makePeople} from './office-people.mjs?v=20261222-at5';
import {stations} from './office-status.mjs?v=20261222-office24';
import * as T from './vendor/three.module.min.js';
import {desks,W,D} from './office-world.mjs?v=20261222-xl2';
import {palettes} from './office-art.mjs?v=20261222-office24';
import {floors} from './office-floors.mjs?v=20261222-office24';

const navy=0x142738,steel=0x455b70,white=0xe6edf2,slate=0x2a4157,ice=0x9bdffc,teal=0x24edd3,gold=0xffbc53,red=0xe6324f,wood=0xb98050;
const accents=[0xffb049,0xff658c,0x55d6ff];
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
export function campus(canvas){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'});
 if(!gl)throw Error('WebGL 2');
 const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:false,antialias:true});
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,16000);
 scene.background=new T.Color(0x1a324e);
 scene.fog=new T.Fog(0x132745,8410,9420);
 scene.add(new T.HemisphereLight(0xfff1de,0x8ba9f1,1.54));
 const sun=new T.DirectionalLight(0xffe6c6,2.42);
 sun.position.set(-750,1650,1450);sun.target.position.set(648,0,945);
 scene.add(sun,sun.target);sun.castShadow=true;
 Object.assign(sun.shadow.camera,{left:-1530,right:1530,top:1420,bottom:-1420,near:50,far:4750});
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.mapSize.set(2048,2048);
 sun.shadow.bias=-.00015;sun.shadow.normalBias=1.35;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
 const fill=new T.DirectionalLight(0x74cfff,1.55);fill.position.set(1200,460,-1200);scene.add(fill);
 const closeup=new T.PerspectiveCamera(44,1,1,6000);
 const night=new T.Fog(0x1a324e,230,1100),haze=scene.fog;
 let lens=camera;
 const cube=new T.BoxGeometry(),round=bevel(),ball=new T.SphereGeometry(.5,14,10),tube=new T.CylinderGeometry(.5,.5,1,16),cone=new T.ConeGeometry(.5,1,12),ring=new T.TorusGeometry(.5,.012,6,56);
 // Single rounded jaw with continuous normals, including the cheeks.
 const detail=new T.SphereGeometry(.5,32,20),head=detail.clone();
 const vertices=head.attributes.position;
 for(let j=0;j<vertices.count;j++){
  const h=vertices.getY(j)*2;
  const fullness=Math.exp(-((h+.44)**2)/.19);
  vertices.setX(j,vertices.getX(j)*(1+.065*fullness));
  vertices.setZ(j,vertices.getZ(j)+.037*fullness);
 }
 head.computeVertexNormals();
 const satin=new T.MeshStandardMaterial({roughness:.67,metalness:.1});
 const light=new T.MeshBasicMaterial(),glass=new T.MeshPhongMaterial({transparent:true,opacity:.32,depthWrite:false,shininess:85});
 const quad=new T.PlaneGeometry();
 const c=document.createElement('canvas');c.width=c.height=128;
 const pen=c.getContext('2d'),gradient=pen.createRadialGradient(64,64,0,64,64,64);
 [1,.92,.6,.22,.07,0].forEach((a,i)=>gradient.addColorStop(i/5,'rgba(255,255,255,'+a+')'));
 pen.fillStyle=gradient;pen.fillRect(0,0,128,128);
 const feather=new T.CanvasTexture(c);
 const contact=new T.MeshBasicMaterial({map:feather,transparent:true,opacity:.72,depthWrite:false});
 const spill=new T.MeshBasicMaterial({map:feather,transparent:true,blending:T.AdditiveBlending,opacity:.46,depthWrite:false});
 const exterior=new T.MeshLambertMaterial();
 const materials=[satin,light,glass,contact,exterior,spill];
 const key=(g,m)=>g.id+'|'+m.id;
 const statics=new Map(),moving=new Map(),obj=new T.Object3D(),tone=new T.Color();
 let dynamic=false;
 const rot=new T.Quaternion(),axis=new T.Vector3(0,1,0),vec=new T.Vector3();
 function shape(g,x,y,z,w,h,d,color,mat=satin,rx=0,ry=0,rz=0){
  const pool=dynamic?moving:statics,k=key(g,mat);
  let group=pool.get(k);
  if(!group){
   group={g,mat,n:0,items:[]};pool.set(k,group);
   if(dynamic){
    group.mesh=mesh(group,g===ball?2048:g===head?24:1024);group.mesh.castShadow=false;group.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
   }
  }
  obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set(rx,ry,rz);obj.updateMatrix();
  if(dynamic){
   group.mesh.setMatrixAt(group.n,obj.matrix);group.mesh.setColorAt(group.n++,tone.set(color));
  }else group.items.push([obj.matrix.clone(),color]);
 }
 function mesh(b,count){
  const m=new T.InstancedMesh(b.g,b.mat,count);m.castShadow=b.mat===satin;m.receiveShadow=m.castShadow;
  m.frustumCulled=false;scene.add(m);return m;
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
  for(let i=0;i<5;i++){
   const k=h*(.68-.094*i),v=y+h*(.33+i*.127);
   shape(cone,x,v,z,k,h*.43,k,festive?(i%2?0x15724a:0x075937):0x244956,festive?satin:exterior);
   if(!festive)shape(cone,x,v+h*.04,z,k*.92,h*.38,k*.92,0x8caed0,exterior);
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
 // VTOL shuttle with swept wings and ducted fans.
 function shuttle(x,z){
  const wing=new T.Shape();
  wing.moveTo(0,-95);wing.lineTo(156,-87);wing.lineTo(160,-54);
  wing.lineTo(24,92);wing.lineTo(0,104);wing.closePath();
  const g=new T.ExtrudeGeometry(wing,{depth:9,bevelSize:2,bevelThickness:1,bevelSegments:1});
  for(const a of [-1,1]){
   const m=new T.Mesh(g,new T.MeshStandardMaterial({color:0x536d8b,metalness:.5,roughness:.43}));
   m.scale.x=a;m.rotation.x=-pi/2;m.position.set(x,-37,z);m.castShadow=true;m.receiveShadow=true;
   scene.add(m);extras.push(m);
   const X=x+a*108;
   pole(X,-37,z+37,73,25,navy);pole(X,-23,z+37,64,5,steel);
   hoop(X,-19,z+37,61,teal);pole(X,-19,z+37,15,7,navy);
   for(let j=0;j<7;j++)shape(cube,X,-18,z+37,4,3,51,navy,satin,0,j*pi/7);
   soft(x+a*40,-27,z+27,37,43,161,navy);
   soft(x+a*40,-5,z+20,26,6,109,steel);
   neon(x+a*40,-2,z+20,5,2,57,ice);
   shape(round,x+a*45,12,z+87,10,68,55,slate,satin,.51,0,-a*.32);
   neon(x+a*154,-24,z+69,7,4,23,a===1?red:teal);
   limb([x+a*26,-42,z+50],[x+a*55,-80,z+52],9,steel);
   soft(x+a*55,-79,z+50,16,10,41,navy);
   neon(x+a*40,-28,z+108,27,19,4,0x55deff);
  }
  orb(x,-29,z-10,74,63,255,0x344c6b);
  orb(x,-9,z-54,50,53,113,0x09233a);
  orb(x,9,z-60,27,19,68,0x217ea4);
  neon(x,1,z+44,8,2,53,0xff784d);
  pole(x,-65,z-78,8,35,steel);soft(x,-79,z-78,13,9,38,navy);
 }
 shuttle(648-906,371);
 // Winter campus, raised landing decks and a layered steel-and-glass facade.
 box(650,-425,940,14000,50,11500,0x547899,exterior);
 for(let i=0;i<220;i++){
  const x=rand()*7200-2900,z=rand()*4500-1600;
  if((x<-110||x>1406||z<-120||z>2110)&&Math.abs(z-900)>140)fir(x,z,70+rand()*245,-400);
 }
 for(let i=0;i<100;i++){
  const x=rand()*8100-3300,z=-1250-rand()*2600,w=100+rand()*260,h=310+rand()*1020;
  box(x,h/2-400,z,w,h,w,0x304c64,exterior);box(x,h-390,z,w+8,15,w+8,0xc1d7de,exterior);
  for(let j=40;j<h;j+=58)box(x,j-400,z+w/2+1,w*.86,12,2,rand()<.23?0xfdb76b:0x5780a0,light);
 }
 // Winter skyline behind the lobby, visible from the indoor cameras.
 for(let i=0;i<48;i++){
  const x=-1660+i*94,h=265+rand()*266;
  const z=-790+rand()*180;
  box(x,h/2-72,z,83,h,78,0x1b3354,exterior);
  for(let j=0;j<12;j++)for(let k=-1;k<=1;k++){
   if(rand()>.51)neon(x+19*k,h-87-j*17,z+40,11,7,2,rand()<.25?0xffbe6e:0x66c4ed);
  }
  if(i%4===0)neon(x,h-68,z,6,6,6,red);
 }
 box(648,-307,895,6100,48,210,navy,exterior);
 for(let i=-20;i<=20;i++)neon(648+i*128,-282,895,68,1,5,0xf7de90);
 for(const d of [-1,1]){
  const x=648+d*906;
  for(const z of [371,1446]){
   box(x,-133,z,620,66,463,steel);box(x,-97,z,618,8,454,navy);
   for(const a of [-1,1]){
    neon(x,-93,z+a*219,615,5,6,ice);
    limb([x-d*250,-360,z+a*195],[x+d*244,-134,z+a*195],32,steel);
   }
   for(let j=0;j<7;j++)box(x+(j-3)*81,-90,z+185,61,6,10,white);
   if(z===371){
    pole(x,-91,z,395,6,0x314b61);hoop(x,-84,z,346,0xffc460);
    for(const a of [-1,1])box(x+a*49,-83,z,24,3,154,white);
    box(x,-82,z,85,3,24,white);
    for(let i=0;i<12;i++)pole(x+Math.cos(i*pi/6)*191,-78,z+Math.sin(i*pi/6)*191,12,12,teal,light);
   }else{
    for(let j=-2;j<=2;j++)for(let n=-1;n<=1;n++){
     shape(cube,x+j*112,-72,z+n*104,103,10,94,0x183664,satin,.26);
     for(const a of [-1,0,1])shape(cube,x+j*112+a*24,-66,z+n*104,2,2,92,0x517ca4,satin,.26);
    }
   }
  }
  // Tapered structural ribs and lit buttresses
  const side=648+d*647;
  for(let j=0;j<6;j++){
   const z=70+j*343;
   limb([side+d*150,-330,z+68],[side,35,z-38],40,steel);
   limb([side+d*152,-310,z+69],[side+d*8,35,z-38],7,ice,light);
   for(let k=0;k<4;k++)box(side+d*(44+k*22),-55-k*68,z,37,23,241,0x546476);
  }
 }
 for(let j=0;j<5;j++){
  const y=-48-j*77;
  box(648,y,944,1275,74,1870,0x1b3851);
  box(648,y-32,944,1324,11,1900,steel);
  neon(648,y-26,1893,1284,5,6,j%2?0x44bde8:0xff9f59);
  for(let k=0;k<23;k++){
   box(25+56*k,y,1879,6,64,5,steel);
   neon(54+56*k,y+3,1880,40,28,2,k%5===0?0xffd39b:0x196588);
  }
 }
 box(W/2,-13,D/2,W,26,D,0x253847);
 box(W/2,-1,D/2,W-17,3,D-20,0x55677b);
 for(let z=40;z<D;z+=78)box(648,.56,z,1270,.3,1,0x435266);
 for(let x=28;x<W;x+=78)box(x,.55,945,1,.3,1870,0x435266);
 for(const x of [6,W-6]){
  box(x,25,945,8,49,1881,ice,glass);box(x,49,945,11,4,1885,navy);neon(x,52,945,7,2,1881,ice);
  for(let z=15;z<D;z+=157)box(x,25,z,12,50,7,steel);
 }
 box(648,64,4,1290,128,9,0x477499,glass);
 box(648,129,4,1300,7,12,navy);
 for(let i=0;i<=18;i++)box(9+i*71,66,4,6,132,14,steel);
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
 box(648,19,D-7,1280,38,12,ice,glass);neon(648,40,D-7,1282,3,7,ice);

 function plant(x,z,y=0,k=1){
  shade(x,z,76*k,76*k,y+2);pole(x,y+15*k,z,32*k,30*k,white);pole(x,y+31*k,z,28*k,2,navy);
  for(let i=0;i<8;i++){
   const a=i*pi/4;
   shape(ball,x+10*k*Math.cos(a),y+k*(46+4*(i%3)),z+10*k*Math.sin(a),12*k,45*k,10*k,i%2?0x328c55:0x17604a,satin,.55*Math.sin(a),0,-.55*Math.cos(a));
  }
 }
 function mug(x,y,z,col){pole(x,y+6,z,11,12,col);pole(x,y+12,z,9,1,0x542a20);shape(ring,x+6,y+6,z,8,8,85,col)}
 // Lounge with a winter display and a double galley.
 box(216,1,113,400,2,194,0x173850);
 for(let i=0;i<3;i++){
  const x=89+65*i;
  soft(x,20,68,64,28,58,0xb96c42);soft(x,46,43,64,60,21,0xc9794b);
  soft(x,35,76,62,11,43,0xde8b53);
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
 box(614,1,115,300,2,146,0x24475b);
 for(const x of [542,692])for(const z of [62,133])box(x,21,z,8,43,8,steel);
 box(616,46,97,175,8,97,0x097581);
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
  box(x,38,z,7,73,203,0x7cc7e9,glass);
  box(x,75,z,10,4,205,steel);neon(x,77,z,6,2,202,ice);
  for(const a of [-1,1])box(x,39,z+a*100,9,77,8,steel);
  plant(x,z+124,1,.87);plant(x,z-120,1,.66);
 }
 // Miniature app screens have role-specific artwork and never expose client data.
 const monitors=[];
 function monitor(i,x,z,a,tilt){
  const c=document.createElement('canvas');c.width=512;c.height=288;
  const p=c.getContext('2d'),accent=palettes[i][0];
  const rect=(x,y,w,h,color)=>{p.fillStyle=color;p.fillRect(x,y,w,h)};
  rect(0,0,512,288,'#101d39');rect(0,0,512,53,'#263659');
  rect(14,14,24,24,accent);p.fillStyle='white';p.font='bold 27px system-ui';p.fillText(stations[i][1],52,36);
  for(let k=0;k<4;k++){
   rect(13,72+54*k,29,29,k===0?accent:'#557193');
   rect(55,75+54*k,85-10*k,8,'#9fb5d0');rect(55,94+54*k,61,6,'#557193');
  }
  rect(158,65,340,209,'#1c3152');
  if([9,13,6,20,23].includes(i)){
   for(let k=0;k<28;k++)rect(173+k%7*45,79+Math.floor(k/7)*47,39,39,(k+i)%5?'#4c6789':accent);
  }else if([12,3,4,16,5,22].includes(i)){
   for(let k=0;k<10;k++){
    const h=35+(k*81+i*11)%105+k*4;
    rect(179+30*k,255-h,20,h,k%2?accent:'#43b0fa');
   }
  }else{
   rect(177,82,68,61,accent);rect(262,81,185,20,'#99ccee');
   for(let k=0;k<6;k++)rect(k<2?262:177,113+k*23,129+(k%3)*42,8,k===5?accent:'#718baa');
  }
  const texture=new T.CanvasTexture(c);
  sign(x,84,z,73,43,texture);
  const m=extras.at(-1);monitors[i]={canvas:c,map:texture};m.rotation.set(0,-a*pi/2,tilt,'ZYX');
  m.rotateOnWorldAxis(axis,.20*a);
  m.material.transparent=false;m.material.depthWrite=true;
 }
 function desk(d){
  const {x,z,dir:a,i,bay}=d,X=n=>x+a*n;
  shade(X(20),z,235,207,2.2);shade(x,z,112,112,3.8);shade(X(70),z,120,194,3.7);
  glow(X(61),4,z,134,182,accents[bay]);
  soft(X(39),2.6,z,157,1.6,154,[0x433e46,0x4a3548,0x21395a][bay]);
  soft(X(71),47,z,71,5,128,navy);neon(X(35),48,z,2,1.6,118,accents[bay]);
  for(const t of [-1,1])box(X(71),26,z+t*55,66,47,6,steel);
  soft(X(71),51,z,73,6,130,0xf3dbba);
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
  mug(X(46),54,z-47,palettes[i][1]);
  if(i%3===0)plant(X(85),z+49,54,.36);
  else{box(X(82),56,z+49,31,3,22,accents[bay]);box(X(82),58,z+49,28,1,20,white);box(X(77),59,z+48,2,1,16,navy)}
  box(X(99),73,z-56,3,39,3,steel);soft(X(88),93,z-56,26,5,9,steel);neon(X(87),90,z-56,22,1,7,0xffdc98);
  pole(x,19,z,9,28,steel);
  for(let j=0;j<5;j++){
   const b=j*pi*.4;
   limb([x,12,z],[x+24*Math.sin(b),8,z+24*Math.cos(b)],5,navy);
   orb(x+24*Math.sin(b),6,z+24*Math.cos(b),7,8,7,navy);
  }
  soft(x,33,z,46,9,47,slate);soft(X(-22),58,z,10,57,44,navy);soft(X(-18),61,z,8,40,39,0x385574);
  soft(X(-22),83,z,13,10,37,0x2d4566);
  soft(X(-23),80,z,14,3,31,palettes[i][1]);
  for(const s of [-1,1])box(X(-23),55,z+s*22,6,46,3,steel);
  for(const b of [-1,1])soft(x,47,z+22*b,31,6,4,steel);
 }
 for(const d of desks)desk(d);
 // Joinery, lighting, ceiling and exterior glazing seen at eye level.
 for(const x of [6,W-6]){
  box(x,152,945,5,205,1884,0x5086b4,glass);
  for(let z=15;z<D;z+=157){
   box(x,154,z,11,220,8,navy);
   neon(x+(x===6?6:-6),172,z,2,114,2,ice);
  }
  for(const y of [62,208,248])box(x,y,945,15,7,1890,steel);
 }
 box(648,142,D-7,1280,212,7,ice,glass);
 for(let i=0;i<13;i++)box(9+i*106,142,D-7,9,220,9,navy);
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
 // Recessed oak panelling and softly lit city windows at the south end.
 for(let i=0;i<15;i++){
  const x=42+i*86;
  neon(x,221,1875,76,3,4,0xffc982);
  if(i<4||i>10)continue;
  for(let k=0;k<8;k++)box(x-35+k*10,107,1876,8,210,9,k%2?0x794b39:0x9b6846);
 }
 for(let i=0;i<37;i++){
  const x=-1300+i*107,h=180+rand()*551,z=2430+rand()*264;
  box(x,h/2-110,z,90,h,90,0x1e3755,exterior);
  for(let j=0;j<14;j++)for(let k=-1;k<=1;k++)if(rand()>.46)
   neon(x+k*23,h-126-j*21,z-46,14,9,2,rand()<.33?0xffce97:0x63b2e3);
 }
 // Parquet detail under the furniture, with narrow grain and plank seams.
 for(const x of [216,648,1080])for(let i=0;i<290;i++){
  const w=18+rand()*60;
  box(x+(rand()-.5)*(352-w),1.68,247+rand()*1628,w,.1,.38,i%2?0xa56f4c:0xdbad85);
 }
 for(const b of statics.values()){
  b.mesh=mesh(b,b.items.length);
  b.items.forEach(([m,color],i)=>{b.mesh.setMatrixAt(i,m);b.mesh.setColorAt(i,tone.set(color))});
  b.items=null;
 }
 const ceiling=new T.Mesh(new T.PlaneGeometry(1290,1880),new T.MeshStandardMaterial({color:0x29354b,roughness:.7}));
 ceiling.rotation.x=pi/2;ceiling.position.set(648,261,945);scene.add(ceiling);extras.push(ceiling);
 dynamic=true;

 const worker=makePeople({shape,ball,head,detail,round,tube,ring,satin,light,limb,orb,mug,shade,neon});
 function begin({w,h,scale=1,cx=648,cy=900,top=185,angle=.73,ratio,focus,walk},t){
  const size=Math.min(ratio,Math.sqrt(3250000/(w*h)),2);
  if(canvas.width!==Math.floor(w*size)||canvas.height!==Math.floor(h*size)){
   renderer.setPixelRatio(size);renderer.setSize(w,h,false);
  }
  const z=(cy-top)/Math.sin(angle);
  camera.position.set(cx,8000*Math.sin(angle),z+8000*Math.cos(angle));camera.lookAt(cx,0,z);
  camera.left=-w/scale/2;camera.right=-camera.left;camera.top=h/scale/2;camera.bottom=-camera.top;
  camera.updateProjectionMatrix();
  lens=camera;scene.fog=haze;
  if(walk){
   lens=closeup;scene.fog=night;
   closeup.aspect=w/h;closeup.fov=walk.fov;
   closeup.position.set(walk.x,walk.eye,walk.z);
   closeup.rotation.set(walk.pitch,-walk.yaw,0,'YXZ');
   night.near=450;night.far=2350;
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
  for(let i=0;i<8;i++){
   const X=((t*(i%2?100:-100)+i*752)%5900+5900)%5900-2300,Z=895+(i%2?48:-48);
   soft(X,-266,Z,79,31,40,i%3===0?red:white);soft(X,-249,Z,42,18,35,steel);
   neon(X+(i%2?40:-40),-265,Z,4,6,30,0xffebb2);
  }
  for(let i=0;i<135;i++){
   const side=i%2?-1:1;
   const X=648+side*(675+i*913%1690)+Math.sin(t+i)*8;
   const Y=260-((t*42+i*577)%650);
   orb(X,Y,i*712%3000-700,4,4,4,white,light);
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
  for(const g of moving.values()){g.mesh.count=g.n;g.mesh.instanceMatrix.needsUpdate=true;g.mesh.instanceColor.needsUpdate=true}
  renderer.render(scene,lens);
 }
 function dispose(){

  for(const b of [...statics.values(),...moving.values()])b.mesh.dispose();
  for(const g of [cube,round,ball,detail,head,tube,cone,ring,quad,feather,...materials,...textures])g.dispose();
  for(const m of extras){m.geometry.dispose();m.material.dispose()}
  sun.shadow.dispose();renderer.dispose();
 }
 return {begin,worker,render,dispose,lens:closeup,monitors};
}
