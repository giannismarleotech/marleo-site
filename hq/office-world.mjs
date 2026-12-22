import {palettes} from './office-art.mjs?v=20261222-office24';
import {floors} from './office-floors.mjs?v=20261222-office24';

export const W=1296,D=1890,wall=114,first=410,pitch=392;
const ink='#19192f',white='#ffefda',dark='#332940',mint='#48ffbc';
const trims=['#ffaf55','#ff69a4','#56d3fc'];
export const desks=floors.flatMap((f,bay)=>f.rooms.map((i,n)=>{
 const dir=n%2?-1:1,mid=216+432*bay;
 return {i,bay,dir,mid,x:mid-dir*116,z:first+Math.floor(n/2)*pitch};
}));
const tones=new Map();
function shade(c,d){
 const key=c+d;
 if(!tones.has(key)){
  const n=parseInt(c.slice(1),16);
  tones.set(key,'rgb('+[16,8,0].map(b=>Math.max(0,Math.min(255,((n>>b)&255)+d))).join(',')+')');
 }
 return tones.get(key);
}
// Orthographic projection. X runs along the facade, Z along the aisles and Y is height.
// The camera looks straight down the aisles, so only front and top faces are visible.
export function world(ctx,angle){
 const s=Math.sin(angle),c=Math.cos(angle),Y=(z,y=0)=>z*s-y*c;
 function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
 function flat(x,z,w,d,color,y=0){rect(x,Y(z,y),w,d*s,color)}
 function box(x,z,y,w,d,h,color,front=shade(color,-39)){
  const a=Y(z,y+h),b=Y(z+d,y+h);
  rect(x,b-.45,w,h*c+.45,front);rect(x,a,w,b-a,color);
 }
 function edge(x,z,y,w,d,h,color,front){
  box(x-2,z-2,y-2,w+4,d+4,h+4,ink,ink);
  box(x,z,y,w,d,h,color,front);
 }
 function shadow(x,z,w,d){
  flat(x+2,z+6,w+4,d+4,'#43233836');flat(x,z+3,w,d,'#33183644');
 }
 function label(t,x,z,h,size,color){
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='900 '+size+'px ui-monospace,Menlo,monospace';ctx.fillStyle=color;ctx.fillText(t,x,Y(z,h));
 }
 function plant(x,z,k=1){
  ctx.save();ctx.translate(x,Y(z));ctx.scale(k,k);
  shadow(-21,-13,40,30);
  edge(-14,-10,0,28,21,24,'#d6755c','#b35345');
  edge(-18,-13,19,36,26,8,'#ffb478','#dc7957');
  flat(-14,-10,28,20,dark,28);
  for(const [a,b,t,r] of [[-4,-6,57,0],[-16,1,44,1],[9,0,45,2],[-8,10,38,0],[4,12,33,1]]){
   edge(a-3,b,27,9,7,t-24,'#359f67','#195459');
   edge(a-6,b-4,t,15,12,9,['#49d77e','#8cdc55','#32bb89'][r]);
   flat(a-5,b-3,8,4,'#c6f683',t+9);
  }
  ctx.restore();
 }
 function mug(x,z,h,col){
  box(x+5,z+2,h+2,5,6,6,col);edge(x-6,z-6,h,12,12,13,col);
  flat(x-4,z-4,8,8,'#612e32',h+13);
 }
 function skyline(x){
  const y=Y(4,99),bottom=Y(4,10),w=198;
  rect(x-5,y-6,w+10,bottom-y+12,ink);
  const grad=ctx.createLinearGradient(0,y,0,bottom);
  grad.addColorStop(0,'#444a96');grad.addColorStop(.6,'#dd7997');grad.addColorStop(1,'#ffbd78');
  rect(x,y,w,bottom-y,grad);
  for(let n=0;n<11;n++){
   const h=(bottom-y)*(.22+.51*((x+39*n)%17)/17);
   rect(x+18*n,bottom-h,18,h,n%2?'#393567':'#514271');
   for(let j=0;j<h-5;j+=7)rect(x+3+18*n,bottom-h+3+j,6,3,(n+j)%3?'#ed9f75':'#9587f1');
  }
  for(const a of [64,131])rect(x+a,y,5,bottom-y,ink);
  box(x-5,4,8,w+10,9,5,'#9097b3');
 }
 function floor(){
  let seed=68;
  function rand(){seed=seed*16807%2147483647;return seed/2147483647}
  box(0,0,-22,W,D,22,'#ac5e46','#34243e');
  for(let z=0;z<D;z+=19){
   const d=Math.min(18,D-z);
   for(let x=0;x<W;){
    const w=Math.min(W-x,Math.floor((x?94:20)+rand()*93));
    flat(x,z,w-1,d,shade(z<210?'#ba725c':'#df945f',Math.floor(rand()*21)-11));
    flat(x,z,w-1,2,'#ffdf943b');
    for(let i=0;i<4;i++)flat(x+rand()*w*.65,z+rand()*d,w*.29,1.3,'#893a2b27');
    x+=w;
   }
  }
  flat(0,0,W,30,'#36142844');
  edge(1,-5,0,W-2,11,wall-5,'#8894b5','#484362');
  [24,245,851,1072].forEach(skyline);
  rect(469,Y(6,103),358,92*c,ink);
  label('MARLEO',607,6,56,Math.min(41,88*c),'#ffebc5');label('HQ',744,6,56,Math.min(41,88*c),'#ff725a');
  for(const x of [482,793])for(let n=0;n<3;n++)rect(x,Y(6,79-n*21),9+4*n,4,'#ff6587');
  for(const x of [1,W-13]){
   box(x,0,0,12,D,28,'#9296b7','#363148');
   flat(x+3,4,6,D-12,'#515273',29);
  }
  // Common room, couch, reading table, arcade, coffee machine and fridge.
  flat(62,23,330,143,'#663f59');flat(67,28,320,133,'#a35168');
  flat(71,32,312,125,'#de9370');flat(74,35,306,119,'#b25569');
  shadow(80,22,223,69);
  edge(80,16,0,216,62,24,'#3f698f');
  for(let n=0;n<3;n++){
   edge(90+n*65,19,26,63,14,39,'#75a7c7');
   edge(90+n*65,36,24,63,40,10,'#628fc1');
  }
  for(const a of [77,282])edge(a,18,24,15,63,24,'#669bc0');
  edge(105,34,32,27,23,20,'#ffc672');edge(236,39,32,29,23,18,'#ff8b89');
  shadow(136,103,114,42);edge(136,102,4,114,44,20,'#ffbc73','#965243');
  flat(173,112,30,22,'#e76868',25);flat(175,113,26,16,white,26);mug(217,118,25,'#f9cc69');
  plant(43,69,1.25);plant(351,61,1.12);
  for(let k=0;k<2;k++){
   const x=825+61*k,col=k?'#fe699f':'#6adeff';
   shadow(x,22,51,55);edge(x,18,0,51,48,53,'#564674');
   edge(x,18,51,51,25,62,'#725985','#302748');
   rect(x+6,Y(44,100),39,39*c,'#181e47');
   for(let i=0;i<3;i++)rect(x+10+10*i,Y(44,89-i*5),7,8,col);
   box(x-1,18,107,53,30,10,col);box(x+8,50,53,6,6,15,col);
   flat(x+29,54,10,6,'#ffe868',55);
  }
  shadow(977,14,245,68);edge(977,13,0,245,64,43,'#9b6151');
  for(let i=0;i<4;i++){edge(982+i*60,76,6,54,3,33,'#da9065');rect(1004+i*60,Y(79,35),12,3,ink)}
  edge(974,12,41,251,68,7,'#ffcf91');
  edge(1001,23,49,60,37,48,'#858da2','#3f3e5a');
  rect(1012,Y(61,84),38,31*c,ink);rect(1011,Y(61,93),19,4,mint);mug(1030,65,49,white);
  for(let j=0;j<3;j++)mug(1114+21*j,42,49,['#eb647f','#f4e3ba','#71bdf7'][j]);
  plant(1199,43,.62);plant(1252,78,1.1);
  // Table tennis court
  flat(454,19,323,139,'#2d4d69');flat(458,23,315,131,'#557795');flat(462,27,307,123,'#405978');
  shadow(531,46,171,94);
  for(const a of [536,688])for(const b of [53,124])box(a,b,0,9,10,39,'#53567a');
  edge(531,46,37,171,94,8,'#e0ffde','#147686');
  flat(534,49,165,88,'#1db1a4',45);flat(534,92,165,2,white,46);
  box(614,41,46,5,104,15,ink);flat(614,41,5,104,'#ecffff',61);
  // Bay entrances and partitions
  for(let b=0;b<3;b++){
   const mid=216+432*b,col=trims[b];
   shadow(mid-150,221,300,15);
   edge(mid-148,220,0,296,16,36,'#797391','#383452');
   flat(mid-145,223,290,9,col,36);
   rect(mid-126,Y(236,37),252,36*c+3,ink);
   label(floors[b].label.toUpperCase(),mid,236,16,17,col);
   for(const x of [mid-146,mid+127])plant(x+9,225,.73);
   for(let j=0;j<4;j++){
    const z=first+j*pitch;
    // Woven mats, low dividers and service tracks.
    const rug=['#885551','#984d60','#42647a'][b];
    shadow(mid-164,z-75,328,154);
    flat(mid-165,z-76,330,154,rug);
    flat(mid-162,z-73,324,148,trims[b]);
    flat(mid-160,z-71,320,144,shade(rug,11));
    for(let k=-63;k<70;k+=7)flat(mid-160,z+k,320,2,'#19203714');
    for(const dir of [-1,1]){
     flat(mid+dir*152-2,z-67,4,132,'#ffecc137');
     const rail=mid+dir*179;
     flat(rail-1,z-98,2,288,'#fffae339');
     for(let q=0;q<4;q++)flat(rail-5,z+91+q*20,10,5,'#ffedb17a');
    }
    flat(mid-154,z+65,308,2,'#ffe29b69');
    shadow(mid-11,z-55,22,116);
    edge(mid-9,z-53,0,18,113,49,'#6a6689');
    flat(mid-5,z-51,10,108,col,49);
   }
  }
  for(const x of [432,864]){
   // Inlaid wayfinding chevrons at the head of the central aisles
   for(const a of [-37,37])for(const z of [239,258])for(let n=-3;n<=3;n++)flat(x+a+n*3,z-3*Math.abs(n),3.2,5,'#ffeb9caa');
   for(let n=0;n<4;n++){
    const z=first-102+n*pitch;
    shadow(x-8,z,16,197);edge(x-7,z,0,14,197,31,'#706c8d');
    flat(x-4,z+3,8,188,'#aca9c7',31);
    plant(x,z+192,.78);
    for(let j=0;j<4;j++)flat(x-3,z+12+j*32,6,16,'#e3ebff',32);
    if(n%2===0)plant(x,z-5,.86);
   }
  }
  for(const x of [42,426,865,1252])plant(x,D-37,.92);
  edge(8,D-11,0,W-16,9,8,'#8582a2');
  for(let j=0;j<3;j++)rect(97+432*j,Y(D,-7),238,4,trims[j]);
 }
 function station(d){
  const {i,x,z,dir}=d;
  ctx.save();ctx.translate(x,Y(z));ctx.scale(dir,1);
  shadow(40,-44,67,103);
  for(const n of [-39,36])edge(44,n,0,58,8,42,'#535375');
  edge(40,-47,39,65,101,9,'#f8b66f','#ab604d');
  flat(43,-45,60,5,'#ffce87',49);
  for(let k=0;k<3;k++)flat(71,k*7+27,28,1,'#dc8853',49);
  flat(72,-23,24,47,'#ae6944',49);edge(78,-13,49,16,28,7,'#596580');
  edge(82,-26,54,15,53,36,'#71799c','#414868');
  flat(83,-24,12,49,'#303552',90);
  edge(42,-15,49,20,40,3,'#393549');
  for(let a=0;a<3;a++)for(let b=0;b<7;b++)flat(44+a*6,-13+b*5,4,3,'#9797b6',53);
  flat(46,27,20,21,'#774357',49);box(52,30,50,9,11,4,'#f1e4dc');
  if(i%3===0)plant(59,-32-48*c/s,.47);
  else mug(59,-31,49,palettes[i][0]);
  if(i%2===1){flat(75,29,21,20,white,49);for(let n=0;n<3;n++)flat(77,32+n*4,15,2,'#b5958e',50)}
  shadow(-34,-19,72,48);
  for(const k of [-27,8])edge(k,15,0,12,12,7,'#554967');
  edge(-25,-20,6,42,42,19,'#39324f');
  edge(-30,-25,23,54,50,10,shade(palettes[i][1],-15));
  edge(-33,-23,26,15,48,38,'#65648b','#373858');
  flat(-32,-21,6,42,palettes[i][0],64);
  // Desk drawers, laptop stands and task lights
  edge(70,51,5,34,4,31,'#af7864','#bd7a53');
  for(const a of [10,23]){
   rect(71,Y(56,a+8),32,1,'#543649');
   rect(81,Y(56,a+5),11,2,'#ffe8a6');
  }
  for(const a of [-27,8])rect(a+1,Y(31,2),9,3,'#9b95ad');
  edge(86,-40,48,8,8,33,'#687e99');
  edge(72,-43,80,23,12,6,palettes[i][0]);
  flat(74,-41,18,8,'#fff6bb',87);
  flat(46,-26,20,5,'#fff1c581',49);
  if(i%2===0){
   edge(77,31,49,13,16,2,ink);
   flat(78,32,11,13,palettes[i][0],52);
   flat(79,35,8,2,white,53);
  }else{
   flat(73,39,10,6,'#ffc237',51);
   flat(95,29,2,18,'#483a75',51);
  }
  ctx.restore();
 }
 // The icons identify responsibilities. Animation on the monitors follows confirmed job status.
 const roles=['people','target','search','chart','cam','pulse','tick','mail','mail','tick','doc','pen','star','date','chat','cam','coin','doc','people','chat','search','doc','tick','date'];
 function symbol(kind,x,y,k,col,bg){
  ctx.save();ctx.translate(x,y);ctx.scale(k,k);
  const px=(a,b,w,h,color=col)=>rect(a-6,b-6,w,h,color);
  switch(kind){
   case 'mail':
    px(0,2,12,9);px(1,3,10,7,bg);
    for(let i=0;i<5;i++){px(i+1,i+3,1,1.4);px(10-i,i+3,1,1.4)}
    break;
   case 'people':px(0,2,4,4);px(7,2,4,4);px(0,7,5,4);px(6,7,6,4);break;
   case 'chart':for(let i=0;i<3;i++)px(i*4,7-i*3,3,4+i*3);break;
   case 'target':case 'search':
    px(1,0,6,8);px(0,1,8,6);px(2,2,4,4,bg);
    for(let i=0;i<5;i++)px(6+i,6+i,2,2);break;
   case 'cam':px(0,3,12,8);px(3,1,6,3);px(4,5,4,4,bg);px(9,4,2,1,bg);break;
   case 'chat':px(0,1,12,8);px(1,9,3,2);px(2,3,8,1,bg);px(2,6,5,1,bg);break;
   case 'date':px(0,1,12,10);px(1,4,10,6,bg);
    for(const a of [2,5,8]){px(a,5,2,1);px(a,7,2,2)}break;
   case 'doc':px(1,0,10,12);for(let n=0;n<3;n++)px(3,2+n*3,n===2?4:6,1,bg);break;
   case 'coin':px(0,2,12,8);px(2,0,8,12);px(3,3,6,6,bg);px(5,2,2,8);break;
   case 'star':px(5,0,2,9);px(4,2,4,6);px(0,4,12,2);px(2,6,8,2);px(2,8,3,3);px(7,8,3,3);break;
   case 'pen':for(let i=0;i<9;i++)px(1+i,9-i,3,3);px(0,11,2,1);break;
   case 'pulse':px(0,6,4,2);px(3,1,2,6);px(5,5,2,6);px(7,4,2,3);px(9,6,3,2);break;
   default:for(let i=0;i<4;i++)px(i,5+i,2,2);for(let i=0;i<8;i++)px(i+3,8-i,2,2);
  }
  ctx.restore();
 }
 function screen(d,state,t){
  ctx.save();ctx.translate(d.x,Y(d.z));ctx.scale(d.dir,1);
  const on=state==='running',color=on?mint:state==='error'?'#ff7374':palettes[d.i][0];
  const y=Y(-23,88),glass=on?'#114849':'#232950';
  rect(65,y-4,30,48*s+11,ink);rect(67,y-2,26,48*s+7,'#645f85');
  rect(68,y,24,48*s+3,glass);rect(69,y+1,22,3,color);
  symbol(roles[d.i],80,y+15,1.26,color,glass);
  for(let n=0;n<3;n++)rect(71,y+26+n*5*s,5+(n*7+d.i+(on?Math.floor(t*8):0))%14,2,n%2?color:'#d2f3ff');
  if(on){
   rect(60,y-8,39,48*s+22,'#46ffe836');
   flat(43,34,15,4,mint,48);
   for(let j=0;j<3;j++)flat(44+j*6,-12+Math.floor((t*42+j*7)%29),5,4,mint,55);
   rect(69,y+5+(t*39)%(44*s),22,1.5,mint);
  }
  if(d.i%3!==0){
   for(let k=0;k<3;k++){
    const f=(t*.55+k/3+d.i*.23)%1;
    rect(57+Math.round(Math.sin(f*9)*3),Y(-31,62)-f*21,3,4,'rgba(255,244,224,'+(.87-f*.85)+')');
   }
  }
  ctx.restore();
 }
 function beacon(d,r,t,away){
  const on=r.state==='running',bad=r.state==='error'||r.state==='stale',due=r.review>0;
  if(away||(!on&&!bad&&!due))return;
  const x=d.x-d.dir*44,y=Y(d.z-29,81)+Math.round(Math.sin(3*t+d.i)*2);
  const col=on?mint:bad?'#ff886f':'#ffce77';
  ctx.save();ctx.translate(x,y);
  rect(-16,-13,32,25,ink);rect(-14,-15,28,29,ink);rect(-5,12,9,6,ink);
  rect(-13,-12,26,23,col);rect(-3,10,6,5,col);
  if(on){
   for(let i=0;i<3;i++)rect(-9+7*i,Math.round(-1-4*Math.sin(6*t-i)),4,4,ink);
  }else{
   ctx.font='900 16px monospace';ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.fillStyle=ink;ctx.fillText(bad?'!':r.review>99?'99+':String(r.review),0,1,24);
  }
  ctx.restore();
 }
 function ambience(t){
  // Scenery only. Arcade games, the harbour skyline and floor robots do not represent jobs.
  for(const [x,k] of [[825,1],[886,-1]]){
   const y=Y(44,100),h=39*c;
   rect(x+6,y,39,h,'#151c40');
   rect(x+8,y+(h-9)*(.5+.5*Math.sin(t*3*k)),3,9,'#feaa5c');
   rect(x+40,y+(h-9)*(.5+.5*Math.cos(t*2.7*k)),3,9,'#85eeff');
   rect(x+24+11*Math.sin(t*3.1),y+h/2+Math.cos(t*5)*h*.29,4,4,'#ffffbb');
  }
  for(const x of [24,245,851,1072]){
   const y=Y(4,92);
   for(let n=0;n<4;n++){
    const px=x+4+((n*38+x+t*4)%183);
    rect(px,y+n%3,6,1.6,'#ffe7ce99');
   }
  }
  for(const x of [432,864]){
   for(let n=0;n<4;n++){
    const z=first-102+n*pitch;
    flat(x-3,z+10+(t*62+n*35)%155,6,18,'#8ff5fc',32);
   }
  }
  for(const [x,offset] of [[27,0],[1269,2]]){
   const z=first+565+650*Math.sin(.28*t+offset);
   ctx.save();ctx.translate(x,Y(z));
   shadow(-12,-7,26,16);
   edge(-13,-8,0,26,20,10,'#b3bde5');
   edge(-10,-8,10,20,13,7,'#ebe9e6');
   rect(-8,Y(6,16),16,6,ink);rect(-5,Y(6,15),3,3,mint);rect(2,Y(6,15),3,3,mint);
   if(Math.sin(t*6)>0)rect(-3,Y(-4,19),6,4,'#ffd85d');
   ctx.restore();
  }
 }

 function person(i,x,z,dir,pose,t){
  const [trim,shirt,skin,hair]=palettes[i],walk=pose==='walk',play=pose==='play',sit=pose==='desk'||pose==='running';
  const coffee=pose==='coffee',busy=pose==='running';
  const phase=Math.sin(t*12+i),swing=play?Math.cos(t*3.4)*dir:0;
  ctx.save();ctx.translate(x,Y(z));ctx.scale(dir*(sit?1.13:1.04),sit?1.12:1.04);
  if(!sit)shadow(-22,-9,45,22);
  for(const a of [-1,1]){
   const h=sit?12:walk?Math.max(0,phase*a*8):0;
   const f=(sit?16:0)+a*(sit?6:11)+(walk?phase*a*8:0);
   edge(f-6,a*7,h+5,12,12,26,'#47466b','#313156');
   edge(f-6,a*7,h,18,14,9,ink,'#36364c');
   flat(f+6,a*7,6,14,white,h+9);
  }
  ctx.translate(play?swing*6:0,walk?Math.abs(phase)*-4:Math.round(Math.sin(2*t+i)*1.8));
  edge(-14,-10,28,32,25,31,shade(shirt,20),shirt);
  rect(-12,Y(15,48),6,16,shade(shirt,-34));rect(7,Y(15,52),4,13,trim);
  if(i===12){rect(1,Y(15,57),14,9,white);rect(6,Y(15,57),6,16,'#ff5773')}
  const lift=coffee?Math.max(0,Math.sin(t*1.6))*24:busy?phase*5:sit?Math.max(0,Math.sin(t*1.4+i)-.8)*15:0;
  const hand=sit?34:play?33+7*swing:coffee?24:15+phase*6;
  edge(13,-6,39,13,13,16,shirt);
  edge(hand-6,0,42+lift,12,12,11,skin,skin);
  if(play){
   box(hand+3,-2,46,6,6,19,'#794230');
   edge(hand-3,-6,58,18,12,22,'#ff5e65','#ec3a59');
  }
  edge(-16,6,38,16,14,18,shade(shirt,14),shirt);
  edge(-12,10,37+lift,hand+5,11,10,shirt,shirt);
  edge(hand-7,11,37+lift,12,12,10,skin,skin);
  if(coffee)mug(hand+6,10,44+lift,white);
  // Stepped cheeks, fringe and expressions on the front of a voxel head.
  ctx.translate(3+(busy?2:Math.round(Math.cos(i+t*.9)*1.5)),Y(10,61));
  const p=(a,b,w,h,col)=>rect(a*3,b*3,w*3,h*3,col);
  edge(-22,-33,0,45,34,41,hair,skin);
  p(-7,-12,14,12,ink);p(-6,-2,12,3,ink);
  p(-6,-10,13,9,skin);p(-5,-1,10,1,skin);
  p(-6,-5,2,4,shade(skin,-30));p(6,-6,2,3,skin);
  const blink=(t+i*.93)%4.8<.17;
  const look=busy?0:Math.sin(t*1.1+i)>.5?-1:0;
  for(const a of [0,5]){
   ctx.save();ctx.translate(look*2,0);
   p(a,blink?-4:-6,1,blink?1:3,ink);
   if(!blink)p(a,-6,.65,.7,white);
   p(a-1,-3,2,1,shade(skin,-23));
   if(i%5===3){p(a-2,-7,4,1,ink);p(a-2,-7,1,4,ink);p(a-2,-4,4,1,ink);p(a+1,-7,1,4,ink)}
   ctx.restore();
  }
  p(2,-2,2,1,'#763739');p(4,-2.5,1,.6,'#763739');
  p(-2.3,-3,1.9,.75,'#df766d');p(5,-3,1.5,.75,'#df766d');
  p(3,-4.4,1,1,shade(skin,-23));p(-7,-13,15,4,hair);p(-7,-10,5,3,hair);
  p(-2,-10,3,2,hair);p(3,-10,2,1.5,hair);p(-7,-8,3,4,hair);p(-8,-11,2,6,hair);
  p(-6,-12,1,4,shade(hair,24));p(-5,-13,7,1,shade(hair,35));p(-4,-12,4,1,shade(hair,19));
  const cap=Y(-33,41)/3;
  p(-5,cap,10,2,hair);p(-3,cap,5,1,shade(hair,29));
  if(i%4===0){
   p(-7,-12,2,9,ink);p(-6,-12,1,8,trim);
   p(-8,-8,5,6,ink);p(-7,-7,3,4,trim);p(-6,-6,2,2,shirt);
  }else if(i%4===1){
   p(-8,cap-1,6,5,ink);p(-8,cap,5,4,hair);p(-6,cap+3,4,1,trim);
   p(-7,-6,2,8,hair);p(-5,-5,2,2,skin);
  }else if(i%4===2){
   p(-7,cap,14,4,shirt);p(-7,-14,17,3,ink);p(-7,-14,16,2,trim);
  }else{p(-8,-10,2,10,hair);p(-5,-6,2,2,skin);p(-5,-4,1,1,'#ffdf65')}
  ctx.restore();
 }
 function ball(t){
  const x=616-84*Math.cos(t*3.4),h=47+Math.abs(Math.cos(t*3.4))*19;
  flat(x-4,92,9,8,'#02395199',46);
  edge(x-4,90,h,9,9,8,'#fffbea','#ffcc7e');
 }
 return {floor,station,screen,person,ball,ambience,beacon,Y};
}
