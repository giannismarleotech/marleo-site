import * as T from './vendor/three.module.min.js';
// Street grid in world coordinates. Each elevation has a fixed window layout,
// with glass, mullions and interiors filtered to the projected pixel footprint.
const vertexShader=`
varying vec3 world,side,style;
varying vec2 tile;
void main(){
 vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
 world=p.xyz;side=normal;style=instanceColor;
 vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
 vec3 dist=(position+.5)*size;
 tile=vec2(abs(normal.x)>.5?dist.z:dist.x,dist.y);
 gl_Position=projectionMatrix*viewMatrix*p;
}`;
const fragmentShader=`
varying vec3 world,side,style;
varying vec2 tile;
uniform float dusk;
float noise21(vec2 a){
 vec3 p=fract(a.xyx*vec3(.1031,.103,.0973));
 p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
void main(){
 float kind=floor(style.x*5.);
 vec3 ray=world-cameraPosition;
 vec3 r=reflect(normalize(ray),side);
 vec2 grid=tile/vec2(kind==1.?125.:kind==3.?64.:91.,130.);
 vec2 dx=fwidth(grid);
 vec2 cell=floor(grid);
 float seed=style.z*100.;
 float floorKey=noise21(vec2(seed,cell.y));
 float room=noise21(floor(cell/vec2(3.,1.))+seed);
 float n=noise21(cell+seed);
 vec2 gap=.5-abs(fract(grid)-.5);
 vec2 mullion=smoothstep(vec2(.0),max(vec2(.012),dx*.68),gap-vec2(kind==2.?.14:kind==3.?.065:.025,kind==0.?.05:kind==2.?.19:.115));
 float window=mullion.x*mullion.y;
 float skyline=noise21(vec2(floor(atan(r.x,r.z)*15.),seed));
 float refl=smoothstep(-.4,.74,r.y+.22-.27*skyline);
 float glow=pow(max(0.,dot(r,normalize(vec3(.64,.15,-.6)))),12.);
 float sun=.7+.26*side.z-.16*side.x;
 vec3 sky=mix(vec3(.48,.62,.75),vec3(.11,.18,.29),dusk);
 vec3 glazing=sky*(.33+.67*refl+style.y*.32)+glow*vec3(.5,.32,.16)*(1.-dusk);
 glazing*=.75+.13*floorKey+.16*room+.05*n;
 vec3 frame=mix(vec3(.19,.235,.29),vec3(.86,.78,.67),style.y*step(1.,kind))*sun*(1.-dusk*.68);
 float lit=smoothstep(.71,.79,.53*room+.36*floorKey+.26*n);
 vec3 office=mix(vec3(.67,.84,1.),vec3(1.,.72,.38),smoothstep(.15,.55,room))*mix(.65,1.18,n);
 vec3 glass=mix(glazing,office,(.21+dusk*.78)*lit);
 glass+=step(.79,fract(grid.y))*.12*lit;
 vec3 col=mix(frame,glass,window);
 col=mix(col,mix(frame,glazing+vec3(.08)*dusk,.68),smoothstep(.36,1.15,max(dx.x,dx.y)));
 if(abs(side.y)>.5)col=mix(vec3(.39,.43,.48),vec3(.12,.14,.17),dusk);
 col*=.59+.41*smoothstep(-1540.,1700.,world.y);
 float fog=smoothstep(2300.,29500.,length(ray));
 col=mix(col,mix(vec3(.75,.74,.72),vec3(.19,.22,.33),dusk),fog*.78);
 gl_FragColor=vec4(col,1.);
}`;
export function district(scene,materials){
 let state=832542;
 const rnd=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
 const block=new T.BoxGeometry(),crown=new T.IcosahedronGeometry(1,1);
 const windows=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{dusk:{value:0}},toneMapped:false});
 const finish=new T.MeshBasicMaterial({fog:false,toneMapped:false}),lamps=finish.clone();
 materials.push(block,crown,windows,finish,lamps);
 const lots=[[],[],[],[],[],[]],group=new T.Group();scene.add(group);
 const ground=-1580;
 const add=(g,x,y,z,w,h,d,c)=>lots[g].push([x,y,z,w,h,d,c]);
 const concrete=0x575e66,asphalt=0x353942,white=0xb6b8b2;
 add(1,648,ground-20,1100,48000,34,48000,asphalt);
 for(let i=-9;i<9;i++)for(let j=-9;j<9;j++){
  const x=648+(i+.5)*2150,z=1350+(j+.5)*2150;
  if((Math.abs(x-648)<2700&&Math.abs(z-1350)<2600)||Math.hypot(x-648,z-1350)>19200)continue;
  const near=Math.abs(x-648)<8600&&Math.abs(z-1350)<8600;
  const skin=new T.Color().setRGB(rnd(),rnd(),rnd());
  add(1,x,ground+7,z,1530,18,1530,0x73767a);
  const W=724+rnd()*547,D=676+rnd()*546;
  let height=850+Math.pow(rnd(),2.3)*5430;
  if(j===-2&&Math.abs(i+.5)<2)height=[2450,1770,2550,3610][i+2];
  const landmark=(i===-2&&j===-4)||(i===2&&j===-3)||(i===0&&j===-6);
  if(landmark)height=i<0?7640:i>0?6420:6120;
  const podium=300+rnd()*436;
  add(0,x,ground+podium/2,z,1410,podium,1410,skin);
  add(1,x,ground+podium,z,1433,26,1433,concrete);
  let y=ground+podium;
  const tiers=landmark?5:1+Math.floor(rnd()*3);
  for(let k=0;k<tiers;k++){
   const h=(height-podium)*(tiers-k)*2/(tiers*(tiers+1)),w=W*(1-.14*k),d=D*(1-.14*k);
   add(0,x,y+h/2,z,w,h,d,skin);
   add(1,x,y+h,z,w+12,24,d+12,concrete);
   if(landmark||skin.r>.72)for(const a of [-1,1]){
    add(1,x+a*w*.49,y+h/2,z,19,h,d+12,0x82919c);
    if(landmark)add(2,x+a*w*.487,y+h/2,z+d*.5+16,13,h,10,i>0?0xffbe88:0x9bdcff)
   }
   y+=h
  }
  add(1,x,y+62,z,W*.26,124,D*.3,0x515860);
  if(near)for(let k=0;k<4;k++)add(1,x+W*.19,y+26,z+(k-1.5)*D*.09,68,49,49,0x9ca6aa);
  if(landmark||height>4750){
   const mast=landmark?808:276;
   add(1,x,y+mast/2,z,22,mast,22,0x778697);add(2,x,y+mast,z,28,30,28,0xff402a)
  }
  if(!near)continue;
  for(let k=-3;k<=3;k++){
   for(const a of [-1,1]){
    const u=x+a*721,v=z+k*207;
    add(1,u,ground+92,v,14,180,14,0x353c34);
    add(3,u,ground+201,v,58+24*rnd(),85,67,rnd()>.5?0x38584a:0x506447);
    add(1,x+1075+a*158,ground,v,7,2,118,white);
    add(1,x+k*207,ground,z+1075+a*158,118,2,7,white)
   }
   add(1,x+1075,ground+3,z+k*206,12,5,199,0xe4c18b);
   add(1,x+k*206,ground+3,z+1075,199,5,12,0xe4c18b);
   if(k%2===0){
    add(1,x+k*210,ground+138,z+754,10,270,10,0x363f4b);
    add(2,x+k*210,ground+276,z+796,18,9,92,0xffda92)
   }
   for(const a of [-1,1])add(1,x+1075+k*75,ground,z+a*705,42,2,84,white)
  }
 }
 // A distant belt closes the horizon between the taller foreground buildings.
 for(let lane=0;lane<3;lane++)for(let k=0;k<110;k++){
  const theta=(k+lane*.43)*Math.PI*2/110,r=20400+lane*2300;
  const h=4650+rnd()*2450+Math.sin(k*2.7)*480;
  add(0,648+r*Math.cos(theta),ground+h/2,1350+r*Math.sin(theta),1290+rnd()*390,h,1600,new T.Color(rnd(),rnd(),rnd()))
 }
 // Public plaza, station supports and viaduct
 add(1,648,ground+24,1350,3570,44,3550,concrete);
 add(0,648,ground/2,1350,2770,-ground,2840,new T.Color(.2,.6,.5));
 for(let k=-7;k<=7;k++)add(1,648+k*835,-990,-795,59,1160,82,concrete);
 add(1,648,-409,-795,13200,38,151,0x7d8184);
 for(const a of [-1,1])add(1,648,-385,-795+a*29,13200,12,6,0x242a34);
 for(const a of [-1,1])for(let n=0;n<49;n++){
  const x=648+a*(n%2?88:222),z=-1130-302*n-rnd()*80;
  const b=a===1?4:5;
  add(b,x,ground+24,z,67,44,145,[0xa4a8af,0x824138,0xd3cfc5,0x242b31][n%4]);
  add(b,x,ground+53,z,56,22,76,0x232e3b);
  for(const sign of [-1,1])for(const end of [-1,1])add(b,x+sign*21,ground+29,z+end*73,19,12,5,end===a?0xffedc4:0xff3120)
 }
 const temp=new T.Object3D();
 const meshes=lots.map((items,id)=>{
  const m=new T.InstancedMesh(id===3?crown:block,[windows,finish,lamps,finish,lamps,lamps][id],items.length);
  group.add(m);materials.push(m);
  items.forEach(([x,y,z,w,h,d,color],i)=>{
   temp.position.set(x,y,z);temp.scale.set(w,h,d);temp.updateMatrix();
   m.setMatrixAt(i,temp.matrix);m.setColorAt(i,color.isColor?color:new T.Color(color))
  });return m
 });
 // Recycle individual vehicles at the far end of each lane.
 return (t,night)=>{
  windows.uniforms.dusk.value=Number(night);finish.color.setScalar(night?.19:1);
  for(let i=4;i<6;i++){
   const m=meshes[i],data=m.instanceMatrix.array;
   for(let j=0;j<m.count;j+=6){
    const shift=t*(i===4?345:-367);
    const z=lots[i][j][2]+shift;
    const delta=shift-Math.floor((z+15940)/14810)*14810;
    for(let k=j;k<j+6;k++)data[k*16+14]=lots[i][k][2]+delta
   }
   m.instanceMatrix.needsUpdate=true
  }
 }
}
