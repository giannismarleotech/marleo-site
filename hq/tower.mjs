import {district} from './district.mjs?v=20261222-h10';
import {annex,specialists,expand} from './specialists.mjs?v=20261222-h10';
import {boundaries,positions,divisions,seats,stationFor,footprint} from './suites.mjs?v=20261222-h10';
import {desks} from './office-world.mjs?v=20261222-xl2';
import * as T from './vendor/three.module.min.js';
export const levels=['Kantoor','Projectgalerij','Studio','Auditorium','Sales & klanten','Tech & design','Planning & financiën','Commercieel beheer','Dakterras'];
export const lifts=[0,640,1060,1480,1900,2320,2740,3160,3580];
export const lobby=[[648,2616,0,.09],[648,937,0,.04],[648,825,0,.04],[648,975,0,.08],[648,984,0,.025],[648,984,0,.025],[648,1140,0,-.055],[648,1140,0,-.055],[648,410,0,-.14]];
export const limits=[-590,1886,0,1620];
export const fixed=[[],[[10,1286,100,175],[-380,-108,320,880],[1404,1676,320,880],[-315,240,1120,1260],[1056,1611,1120,1260]],
 [[284,1012,72,168],[348,948,356,521],[-451,-60,655,752],[1375,1728,378,570],[1155,1740,1117,1265],[1148,1164,67,850],[115,132,67,850]],
 [[-200,1496,45,282],...Array.from({length:6},(_,i)=>[[68,562,515+i*136,590+i*136],[734,1228,515+i*136,590+i*136]]).flat(),[-494,-244,750,827],[1540,1790,750,827]],
 [[-497,39,321,477],[-479,45,584,780],[1179,1745,973,1071],[74,452,1130,1360]]];
fixed.splice(4,0,boundaries(4),boundaries(5));
fixed.splice(6,1,[[291,1005,85,162]],[[291,1005,85,162]],
 [[-551,84,592,812],[71,378,1175,1264],[1353,1663,951,1044],[210,330,150,260],[940,1050,150,260],[-467,6,421,522]]);
for(const d of [...desks.map(stationFor),...annex])if(d.level)fixed[d.level].push(footprint(d));
export const screens=[
 [[-1230,138,191,305]],[[343,189,178,560],[953,189,178,560]],[[648,203,170,506]],[[648,208,161,626]],[[648,156,154,448]],[[648,156,154,448]],[[648,191,164,534]],[[648,191,164,534]],[[-231,187,486,394]]
];
export const zones=[[],[['Projecten',648,370],['Atelier',-238,630],['Lounge',1534,630]],
 [['Fotostudio',-261,456],['Live regie',648,311],['Podcast',1540,750]],
 [['Podium',648,358],['Zaal',648,896]],
 ...divisions.map(group=>group.map((name,i)=>[name,...positions[i]])),
 [['Planning',-105,760],['Financiën',1390,760]],[['Verkoop',-105,760],['Kwaliteit',1390,760]],
 [['Skybar',-230,887],['Skyline',648,351],['Heliport',1390,593]]];
export const altStops=[['Studio · fotografie',2,-222,1001,0,-.1],['Studio · podcast',2,1545,886,0,-.1],['Skybar · tv',8,-231,1012,0,.04],['Skyline · buiten',8,648,48,0,-.22],['Heliport',8,1410,886,0,-.23]];
for(let n=4;n<=5;n++)for(const [i,[name,x,z]] of zones[n].entries())altStops.push([name,n,x+((x<0)?-368:368),z+(i<2?344:410),(x<0)?.54:-.54,-.055]);
export function upperFloor(i,{scene,extras,textures,materials,box,soft,neon,shade,shape,limb,pole,orb,glass,satin,light,plant,rand,textPlate,sign,mug,ring,glow,surface}){
 const dark=0x202830,black=0x11161d,linen=0xe1d7c6,iron=0x89969f,wood=0x896347,brass=0xc39865,peach=0xffda99,teal=0x65e5cf,steel=0x36434b;
 const finish=new T.MeshStandardMaterial({roughness:.25,metalness:.73});materials.push(finish);
 const roof=i===8,slate=i===3?0x18202d:0x434d52;
 const rail=(x,y,z,w,h,d)=>box(x,y,z,w,h,d,iron,finish);
 const line=(x,y,z,w,h,d,c=peach)=>neon(x,y,z,w,h,d,c);
 function sofa(x,z,w){
  shade(x,z,w*1.35,175,2);soft(x,16,z,w,20,85,dark);
  for(let n=0;n<3;n++){const X=x+(n-1)*w/3;soft(X,33,z,w/3-2,19,80,0xa27653);soft(X,61,z-35,w/3-2,60,21,0x76513a)}
  for(const s of [-1,1]){
   soft(x+s*(w/2-4),35,z,17,45,88,0x74513b);
   soft(x+s*(w/2-43),62,z-12,53,43,17,s===1?0x5d7979:0xc2b09a,satin,-.25,s*.11,s*.15);
   rail(x+s*(w/2-17),9,z+31,7,16,7)
  }
  for(const h of [26,39])box(x,h,z+40,w-26,1,1,0x67472d)
 }
 function desk(x,z,w){
  shade(x,z,w*1.28,156,2);soft(x,65,z,w,7,93,wood);surface('walnut',x,68.7,z,w-4,89);
  for(const a of [-1,1])box(x+a*(w*.42),31,z,14,63,75,dark);line(x,60,z+43,w*.9,2,2);
 }
 function chair(x,z,tint=dark){
  shade(x,z,86,86,2);pole(x,17,z,9,30,iron,finish);pole(x,5,z,48,5,black);
  soft(x,35,z,56,11,54,tint);soft(x,62,z+23,56,58,11,tint);
  for(const a of [-1,1]){box(x+a*25,48,z,4,22,6,iron);soft(x+a*25,58,z,8,6,41,black)}
 }
 function display(x,y,z,w,h){
  box(x,y,z,w+13,h+13,11,black);box(x,y,z+6,w,h,2,0x182b39,light);
  pole(x,y-h/2-7,z+5,4,3,teal,light)
 }
 function strip(x,z,w,y=312){
  for(const a of [-1,1])pole(x+a*w*.43,(y+366)/2,z,1.8,366-y,steel);
  box(x,y,z,w,9,14,brass,finish);line(x,y-5,z,w*.98,2,10)
 }
 box(648,-21,810,2476,42,1620,steel);
 surface(i===1||i===8?'parquet':'stone',648,1,810,2476,1620,roof?0x82766a:i===1?0xb7aea1:i===3?0x5e6671:0x888d91,false,490);
 const H=roof?101:365;
 for(const d of [-1,1]){
  const X=648+d*1233,Z=810+d*804;
  box(X,H/2,810,4,H,1612,0x91aec4,glass);box(648,H/2,Z,2464,H,4,0xa0bdd1,glass);
  for(let j=0;j<=20;j++){
   const x=-583+j*123;
   if(roof){rail(x,14,Z,6,26,10);rail(x,91,Z,4,17,7);rail(x,51,Z,1.3,96,4)}
   else rail(x,H/2,Z,6,H,8)
  }
  for(let j=0;j<=13;j++)rail(X,H/2,8+j*123,9,H,7);
  for(const y of [6,H-3]){
   rail(X,y,810,10,7,1613);rail(648,y,Z,2468,roof?3:7,roof?6:11)
  }
  line(X-d*14,2,810,2,1,1565);line(648,2,Z-14*d,2410,1,2);
  if(!roof)for(let j=0;j<4;j++){
   const z=215+395*j;limb([X-d*20,0,z],[X-d*20,H,z-170],22,iron,finish);
   limb([X-d*20,0,z],[X-d*20,H,z+170],22,iron,finish)
  }
 }
 if(!roof){
  box(648,373,810,2478,11,1622,slate,finish);
  for(let n=0;n<69;n++)box(-574+n*36,357,810,9,19,1620,i===1?wood:dark);
  for(let z=86;z<1608;z+=192){rail(648,343,z,2467,13,16);if(i!==3)line(648,335,z,2380,2,5)}
  for(const x of [-60,1356])for(const z of [128,852,1470]){
   pole(x,168,z,41,338,dark);pole(x,170,z,43,285,iron,finish);
   for(const y of [28,311])pole(x,y,z,45,3,peach,light);shade(x,z,154,136,2)
  }
 }
 for(const d of [-1,1])for(const z of [110,1395])plant(648+d*1115,z,2,1.95);
 if(!roof)for(const d of [-1,1])for(const z of [420,960])strip(648+d*903,z,479);
 for(const [x,y,z,w] of screens[i]){
  const h=w*9/16;
  box(x,y,z-37,w+73,h+52,38,black);
  for(const d of [-1,1])line(x+d*(w/2+17),y,z-17,3,h+12,3,i===2?teal:peach);
  for(const a of [-1,1]){
   const X=x+a*(w*.5+17),tint=i===2?teal:a>0?0xfb3374:0xff9a54;
   glow(X,y,z-12,78,h*1.6,tint,0);
   glow(X,3,z+46,134,290,tint);
   glow(X,y,z-12,29,h*1.35,tint,0)
  }
  display(x,y,z-8,w,h);
  textPlate('MARLEO    /    PROJECTEN',x,y,z,w*.71,39,'#f1e2c7');
  line(x,9,z-22,w+54,2,5);
 }
 if(i===1){
  for(const d of [-1,1]){
   const X=648+933*d;
   for(let j=0;j<22;j++)box(X-120+j*11.5,124,350,7,248,14,wood);
   textPlate(d<0?'DESIGN':'ENGINEERING',X,169,361,215,32,'#fff0d4');
   for(let j=0;j<3;j++){
    const x=X+(j-1)*78;box(x,45,458,66,90,54,slate);line(x,90,458,64,3,54);
    for(let n=0;n<=j;n++)shape(ring,x,135,458,75,75,164,j===0?iron:brass,finish,.35*n,n*1.07,.2)
   }
   sofa(X,652,218);pole(X,23,794,51,42,brass,finish);pole(X,46,794,111,6,black);mug(X,49,794,linen);
   const cx=648+690*d;desk(cx,1172,525);
   for(let j=-2;j<=2;j++){
    const x=cx+j*97;chair(x,1239);box(x,70,1174,54,3,33,black);display(x,92,1157,48,27);mug(x+35,69,1171,linen);
   }
   plant(cx+299*d,1172,2,1.7)
  }
  for(const x of [342,954])for(const j of [0,1,2]){
   const r=304-77*j;shape(ring,x,319-j*8,667,r,r,264,brass,finish,Math.PI/2);shape(ring,x,316-j*8,667,r,r,166,peach,light,Math.PI/2)
  }
 }
 if(i===2){
  desk(648,417,583);
  for(let k=-2;k<=2;k++){
   const x=648+109*k;chair(x,489);
   for(let j=-4;j<=4;j++){
    const u=x+9*j;box(u,69.8,413,8,2,58,black);box(u,71,416,1,2,33,iron);
    soft(u,72,411+rand()*19,6,3,6,linen);line(u,72,391,4,2,5,j%3===0?teal:peach)
   }
  }
  box(-248,151,108,503,302,9,linen);box(-248,3,326,503,3,435,linen);
  for(const a of [-1,1]){
   const x=-248+a*205;
   pole(x,92,527,5,184,black);for(let n=0;n<3;n++)limb([x,32,527],[x+40*Math.cos(n*2.094),3,527+40*Math.sin(n*2.094)],4,black);
   box(x,203,528,108,118,36,black,satin,0,a*.6);box(x-a*11,203,512,102,111,2,0xfff9ed,light,0,a*.6)
  }
  for(let n=0;n<3;n++)limb([-248,128,702],[-248+51*Math.cos(n*2.094),3,702+51*Math.sin(n*2.094)],6,steel);
  soft(-248,139,702,51,37,65,black);limb([-248,140,670],[-248,140,644],27,black);
  box(-248,140,735,41,24,3,0x405169);line(-235,150,737,3,3,2,0xff5532);
  for(let n=0;n<32;n++)box(1312+n*15,138,172,12,271,20+rand()*29,n%2?wood:dark);
  textPlate('MARLEO     /     ON AIR',1545,173,201,333,52,'#ffb683');
  desk(1548,453,368);for(const d of [-1,1]){
   const x=1548+d*103;chair(x,522,wood);limb([x,68,440],[x+43*d,128,452],5,black);limb([x+43*d,128,452],[x,117,470],5,black);pole(x,109,470,13,26,steel);orb(x,121,470,14,14,14,black);mug(x-48*d,69,456,linen)
  }
  for(const x of [1282,1576])sofa(x,1188,216);
  for(const x of [123,1156]){box(x,143,432,5,286,730,0x7faebb,glass);for(let z=67;z<850;z+=142)box(x,143,z,7,286,7,black)}
 }
 if(i===3){
  box(648,16,215,1664,29,181,black);line(648,23,306,1655,4,3);
  for(const x of [184,1112]){
   for(let j=0;j<3;j++){box(x,70+86*j,194,88,84,66,black);orb(x,70+86*j,227,49,49,7,steel);orb(x,70+86*j,231,20,20,6,black)}
   for(let k=-4;k<=4;k++)box(x+k*17,180,118,9,300,18,wood)
  }
  for(const x of [-368,1664]){desk(x,790,244);for(let j=-2;j<3;j++)mug(x+j*35,69,790,linen)}
  for(const s of [-1,1])for(let n=0;n<6;n++){
   const z=550+n*136;
   for(let k=0;k<7;k++)chair(648+s*(121+69*k),z,n%2?0x383b42:0x624838);
   line(648+s*79,2,z,2,1,125);line(648+s*625,2,z,2,1,125)
  }
  for(let n=-3;n<=3;n++)strip(648+n*225,935,156,320)
 }
 if(i===6||i===7){
  for(const a of [-1,1]){
   const X=648+a*803;
   for(let j=0;j<3;j++){
    const Z=382+j*363;
    strip(X,Z,895,277);
    box(X,2,Z,992,1,267,i===6?0x433e3c:0x26373e);
    for(const n of [-1,1])line(X,3,Z+n*132,992,1,2,i===6?peach:teal)
   }
   for(const z of [166,1322])plant(648+a*728,z,2,1.7)
  }
 }
 if(i===8){
  for(let k=0;k<26;k++)box(-542+k*26,308,543,12,22,613,wood);
  for(const x of [-551,83])for(const z of [246,832])pole(x,155,z,17,312,black);
  for(const z of [261,817])strip(-232,z,635,291);
  for(let n=-6;n<=6;n++){
   const x=-231+n*34;pole(x,68,643,8,122,black);
   for(const y of [38,81]){
    const col=[0x69402c,0x426b56,0x996c34][Math.abs(n)%3];
    pole(x,y+12,622,14,24,col);pole(x,y+28,622,6,11,col);pole(x,y+12,622,15,12,linen)
   }
  }
  box(-231,47,669,502,90,71,dark);box(-231,94,669,522,8,84,linen);
  for(let j=-8;j<=8;j++)box(-231+29*j,47,707,19,79,6,wood);
  surface('stone',-231,98.3,669,521,83,0xd4cbbd,false,186);
  for(const x of [-421,-231,-41]){
   pole(x,261,678,2.4,87,brass,finish);pole(x,219,678,29,18,black);
   pole(x,210,678,26,2,peach,light);glow(x,100,678,213,122,peach)
  }
  line(-231,87,710,501,2,3);
  for(let j=-3;j<=3;j++){const x=-231+j*66;pole(x,29,768,8,58,iron,finish);pole(x,58,768,38,10,wood);pole(x,4,768,35,3,black);mug(x,98,673,linen)}
  for(const x of [224,1508])sofa(x,x<500?1221:999,302);
  for(const x of [271,995]){pole(x,22,205,94,42,black);plant(x,205,42,2.4)}
  pole(1409,5,491,628,7,steel);shape(ring,1409,9,491,529,529,338,linen,satin,Math.PI/2);
  for(const x of [1337,1481])box(x,10,491,39,2,264,linen);
  box(1409,10,491,146,2,36,linen);
  for(let j=0;j<22;j++)pole(1409+302*Math.sin(j*.2856),11,491+302*Math.cos(j*.2856),9,7,j%2?teal:peach,light)
 }
}

// From Poly Haven, sunset_jhbcentral and shanghai_bund, 4096 × 2048.
// The sky uses the source panorama directly, independent of the smaller reflections.
export function city(scene,canvas,extras,materials,textures,rand){
 const shell=new T.Mesh(new T.SphereGeometry(39000,128,64),new T.MeshBasicMaterial({side:T.BackSide,depthWrite:false,toneMapped:false,fog:false}));
 shell.geometry.scale(-1,1,1);shell.material.side=T.FrontSide;shell.renderOrder=-500;shell.frustumCulled=false;
 const twilight={value:0};
 shell.material.onBeforeCompile=shader=>{
  shader.uniforms.twilight=twilight;
  shader.fragmentShader='uniform float twilight;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
   #ifdef USE_MAP
    vec2 uvSky=vMapUv;
    uvSky.y=min(.999,uvSky.y+mix(.175,.026,twilight));
    vec4 skyColor=texture2D(map,uvSky);
    vec3 haze=mix(vec3(.45,.47,.49),vec3(.026,.036,.067),twilight);
    diffuseColor.rgb=mix(haze,skyColor.rgb,smoothstep(.468,.522,vMapUv.y));
   #endif
  `)
 };
 scene.add(shell);extras.push(shell);
 let disposed=false;
 const skies=[];
 function load(n){
  if(skies[n])return;
  const file=n?'harbour-4k.webp':'city-4k.webp';
  const map=new T.TextureLoader().load(new URL('./'+file,import.meta.url).href,()=>{
   if(disposed){map.dispose();return}map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true;
   skies[n]=map;canvas.dispatchEvent(new Event('hqsky'))
  },undefined,()=>{skies[n]=false});skies[n]=true;textures.push(map)
 }
 load(0);
 const tick=district(scene,materials);
 const city=new T.Group();scene.add(city);
 const blocks=new T.BoxGeometry();materials.push(blocks);
 const temp=new T.Object3D();
 const train=new T.InstancedMesh(blocks,new T.MeshBasicMaterial({fog:false}),125);
 train.frustumCulled=false;city.add(train);materials.push(train,train.material);
 const lacquer=new T.Color();
 function railcar(x,y,z,w,h,d,c){
  temp.position.set(x,y,z);temp.scale.set(w,h,d);temp.updateMatrix();
  train.setMatrixAt(train.count,temp.matrix);train.setColorAt(train.count++,lacquer.set(c))
 }
 train.count=0;
 for(let i=0;i<6;i++){
  const x=-166*i;
  railcar(x,514,-1270,162,52,61,0xb5c7d7);
  railcar(x,496,-1270,162,7,62,0x964832);
  railcar(x,533,-1270,160,6,62,0x303743);
  for(let n=-4;n<=4;n++)railcar(x+n*17,519,-1239,14,16,2,n===1||n===2?0x34434f:0xffe6af);
  railcar(x-76,497,-1270,10,20,43,0x242f3c)
 }
 railcar(82,505,-1249,7,5,7,0xffedcc);
 const aircraft=new T.Group();scene.add(aircraft);
 for(let i=0;i<3;i++){
  const jet=new T.Group();aircraft.add(jet);
  for(const [x,y,z,w,h,d,color] of [[0,0,0,84,8,9,0xc0c6ce],[0,0,0,14,4,91,0x909ca6],[-33,7,0,14,13,4,0x5d6570],[0,0,46,5,4,4,0xff3a2a],[0,0,-46,5,4,4,0x5af7ba]]){
   const mat=new T.MeshBasicMaterial({color,fog:false});materials.push(mat);
   const p=new T.Mesh(blocks,mat);p.scale.set(w,h,d);p.position.set(x,y,z);jet.add(p)
  }
 }
 return {
  update(level,lens,t,night){
   load(night?1:0);const sky=skies[+night]?.isTexture?skies[+night]:skies[0];
   shell.visible=!!sky?.isTexture;
   if(shell.visible){shell.position.copy(lens.position);shell.rotation.y=night?5.15:.56;
    if(shell.material.map!==sky){shell.material.map=sky;shell.material.needsUpdate=true}}
   twilight.value=Number(night);tick(t,night);train.position.set(((t*484+6560)%13840)-5870,-871,475);
   aircraft.children.forEach((jet,i)=>{jet.position.set(((t*(104+i*15)+6890*i)%22400)-10100,4600+i*370+Math.sin(t*.12+i)*36,i===1?7560:-7200)});
  },dispose(){disposed=true}
 }
}
