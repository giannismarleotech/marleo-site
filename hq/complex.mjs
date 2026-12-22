import * as T from './vendor/three.module.min.js';
import {facadeLogo} from './office-brand.mjs?v=20261222-h10';
// Shared plan for glazing, floor slabs, collisions and map.
export const rooms=[[0,1296,0,1890],[0,1296,1890,2900],[-1810,-650,0,1890],[1946,3106,0,1890],
 ...[-650,1296].flatMap(x=>[606,1390].map(z=>[x,x+650,z-102,z+102]))];
export const solids=[
 [387,909,1880,1952],[464,832,2045,2130],[-1555,-905,300,770],[-1590,-870,136,188],[-1616,-844,1813,1874],
 [2110,2942,108,214],...[0,1,2].map(n=>[2200,2852,318+n*133,449+n*133]),
 ...[0,1,2,3].map(n=>[2100+238*n,2194+238*n,1115,1665]),
 ...[-1,1].flatMap(s=>[[648+s*532-49,648+s*532+49,2075,2600],[-1230+s*312-130,-1230+s*312+130,1180,1665]]),
 ...[-1230,2526].flatMap(x=>[-1,1].map(s=>[x+308*s-205,x+308*s+205,935,955]))
];
export function onFloor(x,z){
 return rooms.some(([l,r,t,b],i)=>{
  let min=l+17,max=r-17;
  if(i>=4){min-=46;max+=46}
  return x>=min&&x<=max&&z>=(i===1?t-22:t+20)&&z<=(i===0?b+22:b-20)
 })
}
// Keep the first frame complete even with reduced motion and a cold cache.
const images=Object.fromEntries(await Promise.all(['skyline','walnut','stone','parquet'].map(async name=>
 [name,await new T.ImageLoader().loadAsync(new URL('./'+name+'.webp',import.meta.url).href)])));
export function build({inside,scene,extras,textures,materials,box,soft,neon,shade,shape,limb,pole,orb,glass,satin,light,plant,rand,textPlate,sign,mug,ring,glow,monitors}){
 const frame=0x293238,silver=0x8e999f,brass=0xb48b56,pearl=0xe0ddd2,strip=0xffe6bd,cool=0xd4e8f4,leather=0x554539,black=0x191f24;
 const metal=new T.MeshStandardMaterial({roughness:.29,metalness:.78});
 materials.push(metal);
 // Poly Haven: sunset_jhbcentral, wooden_floor_02, concrete_floor_02, dark_wood.
 // https://polyhaven.com/ (CC0)
 
 function texture(name){

  const m=new T.Texture(images[name]);m.needsUpdate=true;
  m.colorSpace=T.SRGBColorSpace;textures.push(m);return m
 }
 const sky=texture('skyline');sky.mapping=T.EquirectangularReflectionMapping;
 scene.background=sky;scene.environment=sky;scene.environmentIntensity=.46;
 // A view-dependent reflected skyline, more pronounced at grazing angles.
 glass.envMap=sky;glass.combine=T.MixOperation;glass.reflectivity=.49;glass.opacity=.18;
 glass.specular.setHex(0xc5deed);glass.shininess=125;
 glass.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
   float fresnel=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);
   vec3 echo = inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
   vec3 hit = cameraPosition - inverseTransformDirection(vViewPosition,viewMatrix)*length(vViewPosition);
   vec2 ceiling = hit.xz+echo.xz*137./max(.035,echo.y);
   vec2 beam = abs(fract(ceiling/vec2(435.,192.))-.5);
   float strip = (1.-smoothstep(.007,.023+min(.18,fwidth(beam.y)),beam.y))*(1.-smoothstep(.29,.32,beam.x));
   strip*=smoothstep(.09,.58,echo.y)*smoothstep(185.,290.,vViewPosition.z);
   diffuseColor.a=.076+fresnel*.52+.105*strip;
   outgoingLight+=strip*vec3(.54,.44,.33);
   outgoingLight+=vec3(.11,.16,.17)*fresnel;
   #include <opaque_fragment>
  `)
 };

 const surfaces={};
 function surface(name,x,y,z,w,d,tint=0xffffff,vertical=false,pitch=300){
  const key=name+w+'/'+d+'/'+pitch+'/'+tint;
  if(!surfaces[key]){
   const m=texture(name);m.wrapS=m.wrapT=T.RepeatWrapping;m.repeat.set(w/pitch,d/pitch);m.anisotropy=4;
   textures.push(m);surfaces[key]=new T.MeshStandardMaterial({map:m,roughness:name==='stone'?.37:.56,color:tint});materials.push(surfaces[key])
  }
  const mesh=new T.Mesh(new T.PlaneGeometry(w,d),surfaces[key]);mesh.position.set(x,y,z);
  if(!vertical)mesh.rotation.x=-Math.PI/2;
  mesh.receiveShadow=true;scene.add(mesh);extras.push(mesh)
 }
 for(const [i,[l,r,t,b]] of rooms.entries()){
  const w=r-l,d=b-t,x=(l+r)/2,z=(t+b)/2,H=i===1?492:i<4?283:221;
  box(x,-19,z,w,38,d,frame);
  surface(i===2?'parquet':'stone',x,.89,z,w,d,i===2?0xc1ac91:0xaab3b9,false,430);
  if(i<4)for(let f=0;f<6;f++){
   const h=-81-f*87;
   box(x,h,z,w-27,86,d-27,0x263645,metal);
   box(x,h+41,z,w+14,11,d+14,silver,metal);
   for(let j=l+15;j<r;j+=73){
    box(j,h,b-11,6,80,6,silver,metal);
    if(rand()<.24)neon(j+34,h,b-12,54,30,1,0xc0ad8e)
   }
  }
  if(inside&&i!==1){
   const lid=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshStandardMaterial({color:0x394249}));
   lid.rotation.x=Math.PI/2;lid.position.set(x,H,z);scene.add(lid);extras.push(lid);
   if(i>1)for(let j=t+24;j<b;j+=48){
    box(x,H-9,j,w,17,7,frame);
    if(i>3||j%192===24)neon(x,H-18,j,w*.94,2,4,strip)
   }
  }
  function wall(X,Z,width,depth){
   const n=Math.ceil(Math.max(width,depth)/99),dx=width/n,dz=depth/n;
   const h=inside?H:Math.min(126,H);
   box(X,h/2,Z,width||3,h,depth||3,0x9aacb7,glass);
   for(let j=0;j<=n;j++)box(X+(j-n/2)*dx,h/2,Z+(j-n/2)*dz,6,h,6,frame,metal);
   for(const y of [6,h-6,...(inside?[h*.76]:[])])box(X,y,Z,width||9,8,depth||9,silver,metal)
  }
  if(i<=3){
   if(i!==1)wall(x,t,w,0);
   if(i===1){wall(231,b,462,0);wall(1065,b,462,0)}else if(i!==0)wall(x,b,w,0);
   for(const side of [l,r]){
    if(i===1||side===-1810||side===3106)wall(side,z,0,d);
    else for(const [a,b] of [[0,504],[708,1288],[1492,1890]])wall(side,(a+b)/2,0,b-a);
   }
  }else{
   for(const edge of [t,b]){
    wall(x,edge,w,0);
    for(let k=0;k<4;k++){
     const a=l+k*w/4;
     limb([a,4,edge],[a+w/4,inside?H:120,edge],10,silver,metal);
     limb([a,inside?H:120,edge],[a+w/4,4,edge],10,silver,metal)
    }
    box(x,81,edge,w,7,11,frame);neon(x,13,edge,w,3,13,strip)
   }
   for(let u=l+26;u<r;u+=98)box(u,1,z,1,1,201,frame);
   for(const a of [-1,1])neon(x,1.2,z+72*a,650,1,2,cool)
  }
 }
 for(const x of [216,648,1080])surface('parquet',x,1.64,1058,356,1655,0xc0b29f);
 // Two-storey atrium with a glazed diagrid canopy and cantilevered galleries.
 const save=extras.length;
 facadeLogo(scene,extras,textures);
 for(const m of extras.slice(save)){
  m.position.x=648+(m.position.x-648)*1.12;m.position.z+=1903;m.position.y=202.7+(m.position.y-177.7)*1.12;m.scale.multiplyScalar(1.12)
 }
 box(648,143,1913,524,286,67,frame);
 surface('walnut',648,143,1947,522,285,0x939698,true);
 for(let k=-35;k<=35;k++)box(648+k*7.3,143,1947,2.4,281,3,0x352e27,metal);
 for(const a of [-1,1]){
  const X=648+a*525;
  box(648+a*259,143,1949,4,284,4,brass,metal);neon(648+a*252,144,1951,2,257,2,strip);
  for(const z of [2110,2550]){
   pole(X,19,z,85,36,black);plant(X,z,33,1.95);shade(X,z,211,211,3)
  }
  for(const z of [1920,2250,2580]){
   const x=648+a*621;
   for(const k of [-1,1])limb([x,3,z+151],[x-a*74,inside?476:160,z+151+k*154],24,silver,metal);
  }
  if(inside){
   box(X,244,2387,244,29,1000,frame);box(X,244,2387,249,13,1000,silver,metal);
   neon(X-a*121,232,2387,4,4,1000,strip);
   box(X-a*115,298,2387,4,80,1000,0x8cb2ba,glass);box(X-a*115,337,2387,6,5,1000,silver,metal);
   for(let n=0;n<57;n++)box(X,222,1908+n*17,213,15,6,0x95684c);
  }
  for(let n=0;n<7;n++)box(648+a*(380+n*29),1.25,2390,1,.6,1007,brass,metal);
  for(const z of [2230,2350,2470]){soft(X,26,z,72,48,116,leather);soft(X+a*32,57,z,16,57,116,leather);soft(X,47,z,69,11,114,0x896a55)}
 }
 if(inside){
  for(let n=0;n<=8;n++){
   const z=1890+n*126;
   for(const a of [-1,1]){
    limb([648,566,z],[648+a*640,476,z],17,silver,metal);
    limb([648,560,z],[648+a*639,470,z],3,cool,light);
    box(648+a*324,519,z,654,3,126,0xa9bbc4,glass,0,0,-a*.14);
   }
  }
  for(let j=-6;j<=6;j++)box(648+j*106,566-Math.abs(j)*15,2395,9,13,1010,frame,metal);
  for(const [y,w] of [[336,245],[387,403],[444,570]]){
   shape(ring,648,y,2290,w,w,365,brass,metal,Math.PI/2);
   shape(ring,648,y-4,2290,w,w,174,strip,light,Math.PI/2);
   for(let k=0;k<4;k++)pole(648+Math.sin(k*1.571)*w/2,(y+510)/2,2290+Math.cos(k*1.571)*w/2,1.3,510-y,frame)
  }
 }
 for(const a of [-1,1]){
  const hue=a<0?0xff792d:0xf61c71;
  const x=648+252*a;
  glow(x,154,1954,68,337,hue,0);glow(x,154,1954,23,287,hue,0);
  glow(x,3,2005,96,301,hue);glow(x,3,1977,37,206,hue);
  for(const z of [2180,2440,2700]){
   glow(648+a*404,230,z,95,550,0xffd69a,Math.PI/2);
   glow(648+a*400,2.4,z,87,498,0xffbb7a)
  }
  glow(648+145*a,2.7,2182,119,231,hue);
  glow(648+145*a,2.9,2154,87,120,hue);
  neon(648+a*170,40,2129,2,53,2,hue);
  glow(648+a*170,39,2131,29,100,hue,0)
 }
 glow(648,2.9,2157,450,151,0xffcd8c);
 glow(648,66,2130,402,42,0xffb36e,0);
 shade(648,2092,534,218,2);
 box(648,36,2088,350,68,72,frame);surface('walnut',648,39,2125,346,56,0xffffff,true);
 for(let j=-26;j<=26;j++)box(648+j*6.5,38,2126,2,54,3,brass,metal);
 box(648,71,2088,368,6,86,pearl);neon(648,67,2126,350,2,3,strip);neon(648,10,2126,346,2,3,strip);
 for(const x of [542,754]){box(x,84,2082,4,22,4,frame);soft(x,97,2084,52,30,4,black)}
 textPlate('R E C E P T I E',648,112,1951,183,25,'#f9dfb1');
 textPlate('TEAM',321,197,1894,116,29,'#ffffff');
 textPlate('TEAM',975,197,1894,116,29,'#ffffff');
 // Glazed clerestory encloses the section above the team room.
 if(inside){
  for(let j=0;j<=16;j++){
   const x=j*81,h=558-Math.abs(x-648)*.14;
   box(x,(h+283)/2,1889,7,h-283,7,frame,metal);
   if(j<16)box(x+40,(h+283)/2,1889,81,h-283,3,0x92a6b0,glass);
  }
  box(648,282,1890,1296,17,21,silver,metal);
  neon(648,274,1900,1291,4,4,strip);
  for(const x of [321,975])box(x,197,1891,120,31,5,black)
 }
 // Boardroom, library and quiet work lounge.
 function seat(x,z,a){
  shade(x,z,82,91,2);pole(x,17,z,9,29,silver,metal);pole(x,4,z,41,4,frame);
  soft(x,35,z,46,9,46,black);soft(x,61,z+a*20,47,59,9,frame);
  for(const s of [-1,1]){box(x+s*21,46,z,3,20,4,silver,metal);soft(x+s*21,55,z,6,4,30,black)}
 }
 for(const x of [-1230,2526]){
  for(const s of [-1,1]){
   const X=x+s*308;
   box(X,115,945,410,230,8,0x939fa9,glass);
   for(let j=-2;j<=2;j++)box(X+j*101,115,945,5,230,14,frame);
   box(X,225,945,415,11,15,frame);neon(X,215,945,412,3,17,strip);
   plant(x+s*478,113,0,1.56);plant(x+s*471,1770,0,1.55)
  }
 }
 box(-1230,117,166,720,234,32,black);surface('walnut',-1230,117,183,720,234,0xffffff,true);
 box(-1230,138,186,349,173,5,frame);
 textPlate('MARLEO    /    PROJECTEN',-1230,138,190,294,32,'#f3efe9');
 textPlate('M A R L E O     /     B O A R D R O O M',-1230,38,185,468,40,'#ffefe1');
 shade(-1230,535,925,520,2);
 for(const x of [-1435,-1025])box(x,29,535,51,58,146,frame);
 soft(-1230,62,535,636,9,225,leather);
 surface('walnut',-1230,66.6,535,632,220,0xffffff,false,285);
 box(-1230,67,535,518,2,27,frame);neon(-1230,68.2,535,408,1,1,strip);
 for(const s of [-1,1])for(let n=0;n<6;n++){
  const x=-1475+98*n;
  seat(x,535+s*152,s);box(x,68,535+s*80,48,2,31,black);
  box(x,69.2,535+s*80,43,1,26,0x36434a);
  mug(x+34,67,535+s*80,pearl);
 }
 if(inside)for(const z of [445,625]){
  box(-1230,198,z,564,11,13,brass,metal);neon(-1230,192,z,553,2,9,strip);
  for(const x of [-1460,-1000])pole(x,240,z,2,80,black)
 }
 for(const s of [-1,1]){
  const X=-1230+s*312;
  for(let n=0;n<5;n++){
   const z=1232+n*90;
   soft(X,26,z,88,44,88,0x645443);soft(X,48,z,88,13,87,0x907861);
   soft(X+s*36,73,z,18,59,89,0x73614e);
  }
  for(const z of [1300,1550]){
   pole(X-s*93,20,z,39,39,brass,metal);pole(X-s*93,42,z,84,6,black);mug(X-s*93,45,z,pearl)
  }
 }
 for(let j=0;j<7;j++){
  const y=8+j*32;
  box(-1230,y,1844,766,5,55,leather);neon(-1230,y-3,1820,758,2,2,strip);
  if(j<6)for(let k=0;k<98;k++){
   const h=12+rand()*15;
   box(-1596+k*7.5,y+h/2+2,1847,6,h,36,[frame,leather,silver,0x594337,0x3f4a50][(rand()*5)|0])
  }
 }
 // The operations wall is fed by the same per-agent status textures as the desks.
 box(2526,135,156,843,269,92,frame);
 for(const [i,m] of monitors.entries()){
  const x=2526+(i%8-3.5)*98,y=202-Math.floor(i/8)*61;
  sign(x,y,204,94,58,m.map);
 }
 textPlate('M A R L E O    /    O P E R A T I O N S',2526,32,205,395,37,'#edf6ff');
 for(let row=0;row<3;row++){
  const z=358+133*row;
  box(2526,30,z,643,58,55,frame);box(2526,61,z,656,5,68,silver,metal);
  for(let n=0;n<6;n++){
   const x=2256+108*n;
   seat(x,z+61,1);box(x,74,z,5,24,7,black);box(x,91,z,76,45,5,black);
   sign(x,91,z+3,72,41,monitors[row*6+n].map);box(x,65,z+21,37,2,13,frame)
  }
 }
 for(let k=0;k<4;k++)for(let n=0;n<6;n++){
  const x=2147+k*238,z=1165+n*89;
  box(x,99,z,87,196,86,black);box(x,199,z,93,4,88,silver,metal);
  for(const s of [-1,1]){
   const X=x+s*44;
   box(X,101,z,2,180,78,frame);neon(X+s,194,z,2,2,74,cool);
   for(let j=0;j<15;j++){
    box(X+s,13+j*12,z,3,9,71,black);
    for(let i=0;i<3;i++)neon(X+s*3,14+j*12,z-27+4*i,1,1.5,2,rand()<.92?0x63eabb:0xff9d42);
    box(X+s*3,14+j*12,z+10,1,2,27,frame)
   }
  }
 }
 for(let n=0;n<3;n++)neon(2266+n*238,1,1405,2,1,721,cool)
 return surface;
}
