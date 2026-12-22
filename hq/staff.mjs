import * as T from './vendor/three.module.min.js';
// Facial meshes, morphs, skin samples and hair adapted from MakeHuman HM08 and
// the system asset pack (CC0), https://www.makehumancommunity.org/.
// Each record contains eye offsets followed by two indexed meshes, in centimetre-scale local coordinates.
// Garment atlas and fitted, articulated jackets derived from MakeHuman elegant suits (CC0).
const salon=Promise.all([new T.ImageLoader().loadAsync(new URL('./cuts.webp',import.meta.url).href),
 fetch(new URL('./cuts.bin',import.meta.url)).then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()})]).catch(()=>[]);
const wardrobe=Promise.all([new T.ImageLoader().loadAsync(new URL('./weave.webp',import.meta.url).href),
 fetch(new URL('./tailoring.bin',import.meta.url)).then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()})]).catch(()=>[]);
const [atlas,data]=await Promise.all([new T.ImageLoader().loadAsync(new URL('./styles.webp',import.meta.url).href),fetch(new URL('./portraits.bin',import.meta.url)).then(r=>{if(!r.ok)throw Error('Portretten '+r.status);return r.arrayBuffer()})]);
const [faceMap,coords]=await Promise.all([new T.ImageLoader().loadAsync(new URL('./faces.webp',import.meta.url).href),fetch(new URL('./faceuv.bin',import.meta.url)).then(r=>r.arrayBuffer())]);
const [[fabric,patterns],[cuts,locks]]=await Promise.all([wardrobe,salon]);
const ink=0x20232b,white=0xe6e5e0,pi=Math.PI;
const outfits=[0x243244,0x69717d,0x78504a,0x384353,0x59645f,0x374756,0x948881,0x48585c,0x354655,0x223447,0x42424b,0x415161];
export function makePeople({shape,ball,round,tube,satin,light,limb,orb,mug,shade,neon,materials,textures}){
 let off=0,source=data;
 function read(C,n){let start=off;off+=n*C.BYTES_PER_ELEMENT;return new C(source.slice(start,off))}
 const keep=g=>{materials.push(g);return g};
 let cursor=0;
 const motion=[];
 const formal=[];
 let cloth;
 if(fabric&&patterns){
  const weave=new T.Texture(fabric);weave.needsUpdate=true;weave.colorSpace=T.SRGBColorSpace;weave.anisotropy=4;textures.push(weave);
  cloth=keep(new T.MeshStandardMaterial({map:weave,roughness:.84,side:T.DoubleSide}));
  cloth.onBeforeCompile=shader=>{
   shader.vertexShader='attribute vec4 tailoring;\n'+shader.vertexShader.replace('#include <begin_vertex>', `
    #include <begin_vertex>
    float forearm=smoothstep(12.,32.,position.z);
    transformed.z+=tailoring.x*smoothstep(1.,41.,position.y)*(1.-forearm)+forearm*(tailoring.y+sign(position.x)*tailoring.z);
    transformed.y+=forearm*tailoring.w;
   `)
  };
  let b=0;
  function take(C,n){let start=b;b+=C.BYTES_PER_ELEMENT*n;return new C(patterns.slice(start,b))}
  for(let i=0;i<2;i++){
   const [n,k]=take(Uint32Array,2),g=keep(new T.BufferGeometry());
   g.setAttribute('position',new T.Float32BufferAttribute(Float32Array.from(take(Int16Array,n*3),v=>v*.01),3));
   g.setAttribute('uv',new T.BufferAttribute(take(Uint16Array,n*2),2,true));
   g.setAttribute('tailoring',new T.InstancedBufferAttribute(new Float32Array(512),4));
   g.setIndex(new T.BufferAttribute(take(Uint16Array,k),1));g.computeVertexNormals();formal.push(g)
  }
 }
 const diffuse=new T.Texture(faceMap);diffuse.needsUpdate=true;diffuse.colorSpace=T.SRGBColorSpace;diffuse.anisotropy=4;textures.push(diffuse);
 const skin=keep(new T.MeshStandardMaterial({vertexColors:true,roughness:.61,map:diffuse}));
 skin.onBeforeCompile=shader=>{
  shader.vertexShader='attribute float painted; attribute vec4 expression; varying float blendFace;\n'+shader.vertexShader.replace('#include <begin_vertex>', `
   #include <begin_vertex>
   blendFace=painted;
   vec2 offset=vec2(abs(position.x)-expression.z,position.y-expression.w);
   float front=smoothstep(3.2,5.6,position.z);
   float eyelid=exp(-0.7*offset.x*offset.x-1.6*offset.y*offset.y)*front;
   transformed.y-=expression.x*(offset.y+.17)*eyelid;
   float corner=exp(-.54*pow(abs(abs(position.x)-1.65),2.)-.50*pow(abs(position.y-expression.w+5.25),2.))*front;
   transformed.y+=expression.y*corner*.49;
   transformed.x+=expression.y*corner*.16*sign(position.x);
  `);
  shader.fragmentShader='varying float blendFace;\n'+shader.fragmentShader.replace('#include <map_fragment>','').replace('#include <color_fragment>',`
   #include <color_fragment>
   vec4 pigment=texture2D(map,vMapUv);
   diffuseColor.rgb=mix(diffuseColor.rgb,pigment.rgb,step(.995,blendFace)*pigment.a*.91);
   // Preserve detail in the shadows of the baked skin texture.
   float shade=1.-smoothstep(.076,.27,diffuseColor.r);
   diffuseColor.rgb+=shade*vec3(.012,.004,.002);
   diffuseColor.rgb*=0.91+shade*.22;
  `)
 };
 const map=new T.Texture(atlas);map.needsUpdate=true;
 textures.push(map);map.colorSpace=T.SRGBColorSpace;
 const hair=keep(new T.MeshStandardMaterial({map,alphaTest:.28,side:T.DoubleSide,roughness:.67}));
 const rgb=new T.Color();
 function readMesh(isHair){
  const [n,k]=read(Uint32Array,2),g=keep(new T.BufferGeometry());
  g.setAttribute('position',new T.Float32BufferAttribute(Float32Array.from(read(Int16Array,n*3),x=>x*.01),3));
  if(isHair)g.setAttribute('uv',new T.BufferAttribute(read(Uint16Array,n*2),2,true));
  else{
   g.setAttribute('uv',new T.BufferAttribute(new Uint16Array(coords.slice(cursor,cursor+4*n)),2,true));cursor+=4*n;
   g.setAttribute('painted',new T.BufferAttribute(new Uint8Array(coords.slice(cursor,cursor+n)),1));cursor+=n;
   g.setAttribute('expression',new T.InstancedBufferAttribute(new Float32Array(128*4),4));
   const colors=Float32Array.from(read(Uint8Array,n*3),v=>v/255);
   for(let j=0;j<colors.length;j+=3)rgb.fromArray(colors,j).convertSRGBToLinear().toArray(colors,j);
   g.setAttribute('color',new T.BufferAttribute(colors,3));
  }
  if(!isHair){
   const p=g.attributes.position;
   for(let j=0;j<n;j++){
    const t=T.MathUtils.clamp((-p.getY(j)-6)/4,0,1);
    p.setX(j,p.getX(j)*(1-.55*t));p.setZ(j,p.getZ(j)*(1-.7*t))
   }
  }
  if(isHair){
   const p=g.attributes.position;
   // Pull long fringes away from the brow without moving the scalp.
   for(let j=0;j<n;j++){
    const z=p.getZ(j),y=p.getY(j);
    const lift=T.MathUtils.smoothstep(z,3.8,7.3)*T.MathUtils.smoothstep(y,-4,1)*(1-T.MathUtils.smoothstep(y,4,10));
    p.setY(j,y+lift*3.1)
   }
  }
  g.setIndex(new T.BufferAttribute(read(Uint16Array,k),1));g.computeVertexNormals();return g;
 }
 const faces=Array.from({length:6},()=>({eye:read(Float32Array,3),face:readMesh(false),hair:readMesh(true)}));
 let spare;
 if(locks&&cuts){
  const weave=new T.Texture(cuts);weave.colorSpace=T.SRGBColorSpace;weave.needsUpdate=true;textures.push(weave);
  spare=keep(hair.clone());spare.map=weave;off=0;source=locks;
  for(const model of faces)model.cut=readMesh(true)
 }
 const spectacle=keep(new T.TorusGeometry(1,.044,7,30));
 const rim=keep(new T.MeshStandardMaterial({roughness:.31,metalness:.51}));
 function tailor(sections){
  const p=[],indices=[],g=keep(new T.BufferGeometry()),N=20;
  for(const [j,[y,w,d,z=0]] of sections.entries())for(let n=0;n<N;n++){
   const a=n*2*pi/N,u=j*N+n,v=j*N+(n+1)%N;
   p.push(Math.sin(a)*w,y,Math.cos(a)*d+z);
   if(j)indices.push(u-N,v-N,u,v-N,v,u);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(indices);g.computeVertexNormals();return g;
 }
 // Conform each eyebrow ribbon to the individual forehead, once per portrait.
 for(const model of faces){
  const head=new T.Mesh(model.face,skin),ray=new T.Raycaster(),p=[],tri=[];
  const [x,y,z]=model.eye;
  for(const a of [-1,1])for(let n=0;n<11;n++){
   const k=n/10,dx=(k-.5)*3.25;
   for(const edge of [0,1]){
    const X=a*(x+dx),Y=y+1.23+.46*Math.sin(k*Math.PI)-.08*k+(edge-.5)*(.42-.19*k);
    ray.set(new T.Vector3(X,Y,14),new T.Vector3(0,0,-1));
    const hit=ray.intersectObject(head,false)[0];
    p.push(X,Y,(hit?.point.z??z)+.065)
   }
   const i=p.length/3-2;if(n)tri.push(i-2,i-1,i,i,i-1,i+1)
  }
  const g=keep(new T.BufferGeometry());
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(tri);g.computeVertexNormals();model.brow=g
 }
 const brows=keep(new T.MeshStandardMaterial({roughness:1,side:T.DoubleSide}));
 const jackets=[0,1].map(f=>tailor([[-5,0,0],[-4,13.3,9],[1,13.5,9],[10,12-f,8],[17,11.8-f,8],[27,14-f,9,1],[32,14-f,9,1],[36,15-f,7.8],[39,13,6.6],[42,6,5],[42,0,0]]));
 const sleeve=tailor([[-.57,.14,.14],[-.5,.4,.4],[-.43,.46,.46],[-.37,.43,.43],[-.2,.46,.46],[.18,.53,.53],[.43,.53,.53],[.56,.38,.38],[.63,0,0]]);
 const pant=tailor([[-.53,0,0],[-.52,.42,.46],[-.47,.42,.44],[-.42,.39,.39],[-.38,.42,.39],[-.08,.46,.48],[.25,.51,.51],[.46,.51,.49],[.54,.4,.45],[.58,0,0]]);
 const v=new T.Vector3(),vec=new T.Vector3(),up=new T.Vector3(0,1,0),q=new T.Quaternion(),e=new T.Euler();
 function segment(g,A,B,w,col){
  v.set(...A);vec.set(...B).sub(v);let l=vec.length();v.addScaledVector(vec,.5);
  e.setFromQuaternion(q.setFromUnitVectors(up,vec.normalize()));
  shape(g,v.x,v.y,v.z,w,l,w,col,satin,e.x,e.y,e.z)
 }
 return function worker(d,r,x,z,a,pose,t,chosen,heading,near,look){
  const i=d.i,idx=[0,3,4,1,2,0,0,5,4,3,2,0,1,0,4,5,2,1,0,3,4,1,0,5,
    4,1,0,3,2,5,0,1,4,3,0,5,2,1,4,3,0,1,1,0,5,4,3,2,1,0,3,4,1,2,5,0,3,4,1,0][i]??i%6,f=idx%2;
  const suit=outfits[i%12],tr=0x282e38,hand=[0xc88468,0xd18c73,0x57352a,0xd29073,0xc0866a,0x663c2f][idx];
  const work=pose==='running',sit=pose==='desk'||work,walk=pose==='walk',play=pose==='play',coffee=pose==='coffee';
  const engaged=chosen&&look!=null;
  const m=motion[i]??={time:t,att:engaged?1:0,run:work?1:0,angle:null};
  const dt=t-m.time;m.time=t;
  const ease=dt>0&&dt<1?1-Math.exp(-7*dt):1;
  m.att+=(Number(engaged)-m.att)*ease;m.run+=(Number(work)-m.run)*ease;
  const breath=Math.sin(t*(1.43+.06*(i%6))+i),step=Math.sin(t*7.9+i),bob=.32*breath;
  const lean=sit?3+.52*breath+.55*Math.sin(.63*t+3*i)+2.2*m.run+.55*Math.sin(t*1.1+i)-m.att:play?7:1;
  const fitted=sit&&cloth,reach=31.5+1.95*m.run+.63*Math.sin(t*1.47+i)+.48*Math.sin(t*.56+i*5);
  const tap=m.run*Math.sin(t*6.37+i)*.93+.49*Math.sin(1.34*t+i),rise=m.run*(.53+.53*Math.sin(t*8.6+i));
  const y=sit?44:68+(walk?Math.abs(step)*2:0),yaw=walk?heading:pose==='stand'&&chosen&&look!=null?look:a*(sit?1.49-m.att*.30:play?1.52:.6);
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const at=(u,h,w)=>[x+c*u+s*w,y+h,z+c*w-s*u];
  const part=(g,u,h,w,W,H,D,col,tilt=0,roll=0)=>{e.set(tilt,yaw,roll,'YXZ');e.reorder('XYZ');shape(g,...at(u,h,w),W,H,D,col,satin,e.x,e.y,e.z)};
  if(!sit)shade(x,z,76,51,3);
  if(sit&&(chosen||work||r.state==='error'))neon(d.x+d.dir*34,50,d.z,1,2,112,work?0x50e4bb:r.state==='error'?0xe45342:0xffcc88);
  for(const j of [-1,1]){
   const hip=at(6.7*j,0,0),knee=at(8*j,sit?-6:walk?-30+Math.max(0,step*j*5):-30,sit?30:walk?12*j*step+4:3);
   const ankle=at(j*9,8-y+(walk?Math.max(0,Math.sin(t*7.9+i+1)*j*10):0),sit?31:walk?23*step*j:play?j*11:0);
   segment(pant,hip,knee,13,tr);orb(...knee,11,11,11,tr);segment(pant,knee,ankle,10,tr);
   for(const [dy,w,h,col] of [[-1,10,8,0x2d2626],[-4,10.5,2,0x19181c]])shape(round,ankle[0]+s*4,ankle[1]+dy,ankle[2]+c*4,w,h,21,col,satin,0,yaw);
  }
  if(fitted){
   const g=formal[f],color=[0xebefff,0xffeee1,0xa7cddd,0xc6afa2,0xb6b8eb,0xbbe3d3][i%6];
   const k=shape(g,...at(0,bob,0),1,1,1,color,cloth,0,yaw);
   g.attributes.tailoring.setXYZW(k,lean-2,reach-34,tap,rise);g.attributes.tailoring.needsUpdate=true
  }else part(jackets[f],0,bob,0,1,1,1,suit,lean/39);
  part(tube,0,43+bob,lean,9,12,9,hand,.09);
  if(!fitted)part(tube,0,41+bob,lean,12,4,12,white,.08);
  for(const j of [-1,1]){
   if(!fitted)limb(at(j*4,40+bob,5+lean),at(0,29+bob,10+lean*.7),1.35,white);
   if(!fitted)part(ball,j*(13-f),34+bob,lean,11,11,11,suit);
   const shoulder=at(j*(14-f),34+bob,lean),elbow=at(j*16,sit?12:play?16:coffee&&j===1?13:10,sit?12:play?13:walk?-8*step*j:5);
   const w=sit?reach+tap*j:play?j===1?32+Math.cos(t*3.4)*a*7:21:coffee&&j===1?21:walk?-18*step*j:8;
   const h=sit?15.3+rise:play?13:coffee&&j===1?27:-11;
   const u=sit?10*j:play?j===1?3:-21:15*j;
   const wrist=at(u,h,w);
   if(!fitted){segment(sleeve,shoulder,elbow,9.7,suit);segment(sleeve,elbow,wrist,8.2,suit)}
   if(fitted){
    limb(at(u,h,w-5.8),at(u,h,w+1),5.4,hand);
    limb(at(u,h,w-5.5),at(u,h,w-2.8),6.9,white)
   }else limb(wrist,at(u,h+1,w-2),7,white);
   if(sit){
    part(ball,u,h,w+3,7,3.8,8,hand);
    for(let k=0;k<4;k++)limb(at(u+k*1.35-2,h,w+4),at(u+k*1.45-2,h-1.6+m.run*.8*Math.sin(13*t+k*2+i+j),w+9-k*.45),1.35,hand);
    limb(wrist,at(u-4*j,h-1,w+4),1.9,hand)
   }else orb(...at(u,h-3,w+1),6,9,5,hand);
   if(play&&j===1){limb(wrist,at(u,h-5,w+5),2,ink);part(ball,u,h-10,w+6,15,16,2,0x9d302e,.3)}
   if(coffee&&j===1)mug(...at(u,h-7,w+5),white);
  }
  if(near&&!fitted){
   part(round,-7,29+bob,9.3+lean*.7,6.9,4.6,.6,0xedece4,.05,.04);
   part(round,-7,30+bob,9.73+lean*.7,6.6,1.2,.35,0xa1373c);
   part(round,-7,28+bob,9.73+lean*.7,4.7,.48,.35,ink)
  }
  if(!fitted)for(const h of [12,19,25])part(ball,0,h+bob,9.5+lean*h/39,1.3,1.3,1.3,ink);
  const {face,hair:style,eye}=faces[idx],delta=look==null?0:Math.atan2(Math.sin(look-yaw),Math.cos(look-yaw));
  const glance=Math.sin(t*.83+i)*.116+.09*Math.sin(t*1.66+i*7)+.21*Math.pow(Math.max(0,Math.sin(.57*t+i*3)),5);
  const desired=yaw+T.MathUtils.lerp(glance-(sit?.05*a:0),T.MathUtils.clamp(delta,-1.04,1.04),m.att);
  if(m.angle==null)m.angle=desired;
  m.angle+=Math.atan2(Math.sin(desired-m.angle),Math.cos(desired-m.angle))*ease;
  const swivel=m.angle;
  const blink=Math.pow(Math.max(0,Math.cos(t*(1.38+.093*(i%7))+i*3.1)),320);
  const smile=.12+.59*m.att+.09*Math.sin(t*1.35+i);
  const nod=(sit?.11+.095*Math.sin(.95*t+i):0)-m.att*.22+.029*Math.sin(t*1.87+i)+.048*Math.sin(t*2.71+i)*m.run;
  const anchor=at(0,51+bob,lean+1);
  q.setFromEuler(e.set(nod,swivel,.027*Math.sin(t*.81+i),'YXZ'));e.setFromQuaternion(q,'XYZ');
  const factor=.944+((i*7)%11)*.0108;
  const alt=!!spare&&idx!==3&&[3,5,6,9,10,13,16,19,20,21,23,24,25,26,29,31,32,33,36,37,38,41,43,44,45,46,49,50,53,54,55,57,59].includes(i);
  const instance=shape(face,...anchor,factor,1,1,i%4===0?0xf0dfd4:0xffffff,skin,e.x,e.y,e.z);
  face.attributes.expression.setXYZW(instance,blink,smile,eye[0],eye[1]);face.attributes.expression.needsUpdate=true;
  const raised=.11*smile+.041*Math.sin(t*2.3+i);
  shape(faces[idx].brow,anchor[0],anchor[1]+raised,anchor[2],factor,1,1,idx===2||idx===5?0x241815:0x49332b,brows,e.x,e.y,e.z);
  if(idx===1&&!alt){v.set(0,.92,-.55).applyQuaternion(q);anchor[0]+=v.x;anchor[1]+=v.y;anchor[2]+=v.z}
  const tone=[0x865841,0x684232,0xd9c8b3,0x8f6956,0xcac1b2,0x775044,0xb99274][i%7];
  shape(alt?faces[idx].cut:style,...anchor,factor,1,1,tone,alt?spare:hair,e.x,e.y,e.z);
  if(idx===1&&!alt){anchor[0]-=v.x;anchor[1]-=v.y;anchor[2]-=v.z}
  for(const j of [-1,1]){
   if(near&&i%4===0){
    const mount=(g,dx,dy,dz,w,h,l)=>{
     v.set(j*dx,eye[1]+dy,eye[2]+dz).applyQuaternion(q);
     shape(g,anchor[0]+v.x,anchor[1]+v.y,anchor[2]+v.z,w,h,l,i%8?0x50392c:0x202530,rim,e.x,e.y,e.z)
    };
    mount(spectacle,3.01*factor,-.12,1.94,2.54*factor,1.85,2.5);
    mount(round,5.55*factor,.04,-1.7,.19,.24,7.4);
    mount(round,.44,.28,1.95,1.03,.22,.21)
   }
   const put=(dx,dy,dz,w,h,l,col)=>{
    v.set(j*eye[0]*factor+dx,eye[1]+dy,eye[2]+dz).applyQuaternion(q);
    shape(ball,anchor[0]+v.x,anchor[1]+v.y,anchor[2]+v.z,w,h,l,col,satin,e.x,e.y,e.z)
   };
   put(0,0,0,1.98,1.98,1.98,blink>.56?hand:idx===2||idx===5?0xada299:0xc9c0b3);
   const gaze=(1-m.att)*.113*Math.tanh(4*Math.sin(t*2.54+i));
   if(blink<.56){
    put(gaze,-.06,.92,1.01,1.01,.22,i%3===0?0x384645:0x493122);put(gaze,-.06,1.01,.51,.51,.11,0x141211);put(gaze-.12,.13,1.065,.13,.13,.08,white)
   }
  }
 }
}
