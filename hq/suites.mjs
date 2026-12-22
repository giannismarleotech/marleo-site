import * as T from './vendor/three.module.min.js';
export const hall=[-1380,2676,0,2340];
export const suite=n=>n===4||n===5;
export const seats={1:[4,-465,554,1],14:[4,1761,554,-1],2:[5,-465,554,1],5:[5,1761,554,-1]};
export const divisions=[['Prospectie','Klantcontact','Offertes','Strategie'],['Onderzoek','Monitoring','Ontwerp','Testlab']];
export const positions=[[-702,550],[1998,550],[-702,1700],[1998,1700]];
export function boundaries(n){
 const walls=[[-1380,22,1070,1094],[1274,2676,1070,1094],[1,20,0,420],[1,20,708,1380],[1,20,1680,2340],[1276,1295,0,420],[1276,1295,708,1380],[1276,1295,1680,2340],[245,1051,75,153],[448,847,2100,2340]];
 for(const [x,z] of positions){
  const a=x<0?1:-1;
  walls.push([x-191,x+191,z+70,z+162],[x-472,x-305,z-450,z-370],[x+305,x+472,z-450,z-370]);
  if(z<1000){
   const X=x+a*237;
   walls.push([X-39-(a<0?93:0),X+39+(a>0?93:0),z-98,z+98]);
   walls.push([x-350,x-95,z-242,z+41])
  }else{
   walls.push([x-319,x+319,z-204,z+70]);
  }
 }
 return walls
}
export function suiteFloor(n,{scene,extras,materials,box,soft,neon,shade,shape,limb,pole,orb,glass,light,plant,textPlate,sign,mug,ring,glow,surface,desk},network){
 const graphite=0x29303a,brass=0xb38963,black=0x151a21,white=0xe7e6db,warm=0xffd0a6,accent=n===4?0xff7451:0xfe4081;
 const brushed=new T.MeshStandardMaterial({roughness:.24,metalness:.76});materials.push(brushed);
 const trim=(x,y,z,w,h,d)=>box(x,y,z,w,h,d,brass,brushed);
 const names=divisions[n-4];
 box(648,-13,1170,4056,26,2340,graphite);
 surface('stone',648,1,1170,4056,2340,n===4?0x9b9792:0x777e84,false,505);
 box(648,365,1170,4056,12,2340,0x353942);
 for(let i=0;i<18;i++){
  const z=42+i*131;
  box(648,351,z,4055,16,7,black);neon(648,340,z,1210,3,4,warm)
 }
 function pane(x,z,w,d,interior=false){
  const depth=interior?4:6;
  box(x,172,z,w||depth,340,d||depth,interior?0xd4e7ed:0xa1c6d9,glass);
  for(const h of [6,339])box(x,h,z,w||11,10,d||11,graphite);
  const k=Math.ceil(Math.max(w,d)/(interior?267:153));
  for(let i=0;i<=k;i++){
   const X=x+w*(i/k-.5),Z=z+d*(i/k-.5);
   box(X,174,Z,7,341,7,graphite);trim(X+1,174,Z+1,6,341,6)
  }
  if(interior)for(const y of [81,91,97])box(x,y,z,w||5,y===81?7:1,d||5,0xb7c9ce)
 }
 for(const x of [-1375,2671])pane(x,1170,0,2340);
 for(const z of [6,2334])pane(648,z,4056,0);
 for(const [x,z] of positions.slice(0,2))pane(x,1082,1386,0,true);
 for(const x of [10,1286]){
  for(const [a,b] of [[6,420],[708,1380],[1680,2334]])pane(x,(a+b)/2,0,b-a,true);
  for(const z of [420,708,1380,1680]){
   trim(x,155,z,13,306,13);neon(x,163,z,15,99,15,warm)
  }
  for(const z of [567,1530]){box(x,306,z,14,76,306,graphite);trim(x,261,z,20,8,309)}
 }
 for(const a of [-1,1]){
  const X=648+a*582;
  for(let k=0;k<8;k++){box(X,4,162+k*248,18,8,126,graphite);neon(X,9,162+k*248,4,2,114,accent)}
  for(const z of [175,1080,2171]){plant(X-a*40,z,2,1.65);shade(X-a*40,z,173,170,2)}
  network.tv(X,167,1004,265,-a*Math.PI/2,a===1?'news':'projects');
  network.wall(X,288,1004,187,-a*Math.PI/2);
  pole(648+a*419,158,99,31,316,graphite);
  glow(648+a*419,4,132,180,180,accent)
 }
 box(648,175,106,800,339,64,black);
 for(let k=-25;k<=25;k++)box(648+k*15.3,172,140,7,337,9,0x674433);
 for(const a of [-1,1])neon(648+a*379,167,148,4,295,4,accent);
 network.wall(648,298,150,240);
 box(648,156,147,462,265,9,black);
 for(let k=-2;k<=2;k++)neon(648+166*k,4,1100,2,2,1835,0xd1b490);
 function chair(x,z,a){
  shade(x,z,96,98,2.4);pole(x,18,z,10,26,graphite,brushed);pole(x,5,z,46,5,graphite);
  soft(x,32,z,52,10,52,black);soft(x,61,z+a*23,51,60,8,n===4?0x775541:0x333e4b);
  for(const b of [-1,1]){trim(x+25*b,43,z,4,24,5);soft(x+25*b,55,z,6,5,33,black)}
 }
 for(const [j,[x,z]] of positions.entries()){
  const b=x<0?1:-1,back=z>1100,front=back?1102:20;
  const label=names[j];
  surface('parquet',x,1.5,z,1280,920,n===4?0xb8a28b:0x8e8782,false,450);
  box(x,153,front+20,625,301,28,graphite);surface('walnut',x,153,front+35,620,296,0xaf9580,true);
  network.tv(x,162,front+44,362,0,j%2?'projects':'news');
  network.wall(x,286,front+46,146);
  for(const a of [-1,1]){
   const X=x+a*438;
   box(X,85,z-403,158,165,61,black);
   for(let k=0;k<5;k++){
    box(X,13+k*36,z-395,157,4,69,brass);
    neon(X,11+k*36,z-363,151,1,2,warm);
    for(let l=0;l<9;l++){
     const H=16+(l*j+k*3)%14;
     box(X-60+12*l,15+k*36+H/2,z-376,9,H,17,[0x846d59,0x222c36,0xb3ada1,0x50443e][(l+k)%4])
    }
   }
   plant(X,z-292,2,1.35);
   for(const k of [-1,1])pole(x+a*124+k*72,315,z,2,82,graphite);
   box(x+a*124,274,z,223,10,19,brass);neon(x+a*124,267,z,218,3,16,warm);
   glow(x+a*124,264,z,320,100,warm,Math.PI/2)
  }
  shade(x,z+110,482,178,2.3);
  soft(x,28,z+122,338,55,75,0x413731);
  soft(x,66,z+155,338,64,15,0x695447);
  for(let u=-2;u<=2;u++)soft(x+u*64,56,z+115,63,12,62,0x97795d);
  for(let k=-8;k<=8;k++)trim(x+k*18,53,z+163,2,63,1.5);
  network.wall(x,59,z+165,117);
  textPlate(label.toUpperCase(),x,35,front+47,209,22,'#ffe7c6');
  const labelX=b===1?22:1274;
  textPlate(label.toUpperCase(),labelX,304,back?1530:565,263,47,'#ffe2bf');extras.at(-1).rotation.y=b*Math.PI/2;
  if(!back){
   const [id,v]=Object.entries(seats).find(([key,[floor,X]])=>floor===n&&(X<648?1:-1)===b);
   desk({i:+id,x:v[1],z:v[2],dir:v[3],bay:n-4},true);
   for(let l=-1;l<=1;l++)chair(x-235,z-115+l*79,-1);
   box(x-236,54,z-106,162,8,222,graphite);surface('walnut',x-236,58.4,z-106,161,221);
   for(const k of [-1,1])trim(x-236,28,z-106+k*84,124,52,9)
  }else{
   soft(x,57,z-78,532,10,142,brass);surface('walnut',x,62.4,z-78,524,137);
   for(const a of [-1,1]){
    box(x+a*201,31,z-78,13,59,117,graphite);
    for(let u=-2;u<=2;u++){
     const X=x+u*97;
     chair(X,z-78+a*113,a);mug(X+26,63,z-78+a*44,white);
     soft(X,64,z-78+a*51,33,2,22,black);
     box(X,65.3,z-78+a*51,31,1,20,0x546171)
    }
   }
  }
 }
}


Object.assign(seats,{
  9:[0,374,2238,-1],21:[0,922,2238,1],
  3:[1,159,897,-1],18:[1,1137,897,1],
  4:[2,282,967,-1],11:[2,1014,967,1],
  12:[3,-93,571,-1],10:[3,1389,571,1],
  13:[6,938,1111,1],15:[6,210,898,-1]
});
export const stationFor=d=>{
 const a=seats[d.i];
 if(!a)return {...d,level:0};
 return {...d,level:a[0],x:a[1],z:a[2],dir:a[3]}
};
export const footprint=d=>[d.x+(d.dir>0?-36:-124),d.x+(d.dir>0?124:36),d.z-86,d.z+86];

