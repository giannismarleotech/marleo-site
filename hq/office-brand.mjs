import * as T from './vendor/three.module.min.js';

// Vector outlines in the 1000 × 216 coordinate system of Marleo's original
// marleo-email-logo-light-20261209.png. Each counter is cut out of the solid.
export const mark=[
 ['M95 2 L183 52 L183 165 L95 214 L7 165 L7 52 Z','M95 18 L20 60 L20 157 L95 199 L169 157 L169 60 Z'],
 ['M80 84 Q84 78 77 75 Q73 74 70 78 L46 108 L70 139 Q74 144 79 139 Q82 136 79 132 L62 108 Z'],
 ['M99 73 C101 65 113 68 111 76 L90 144 C88 152 76 149 79 140 Z'],
 ['M110 84 Q107 78 113 75 Q117 74 120 78 L143 108 L120 139 Q116 144 111 139 Q107 136 111 132 L128 108 Z'],
 ['M265 85 L283 85 L283 98 C289 81 313 77 322 99 C330 78 368 76 368 107 L368 156 L348 156 L348 111 C348 95 327 96 327 112 L327 156 L307 156 L307 111 C307 95 284 96 284 112 L284 156 L265 156 Z'],
 ['M379 103 C384 78 441 74 441 108 L441 156 L422 156 L422 146 C410 164 377 159 377 135 C377 105 422 119 422 107 C422 94 401 95 397 106 Z','M421 122 C415 127 396 123 396 136 C396 148 421 146 421 130 Z'],
 ['M454 85 L472 85 L472 98 Q480 80 497 85 L497 102 Q473 95 473 116 L473 156 L454 156 Z'],
 ['M504 61 L523 61 L523 156 L504 156 Z'],
 ['M553 125 C554 145 576 148 583 134 L600 138 C593 167 534 165 534 121 C534 71 604 70 601 125 Z','M553 113 L583 113 C581 93 556 93 553 113 Z'],
 ['M609 120 C609 71 678 72 678 120 C678 169 609 170 609 120 Z','M628 120 C628 149 659 149 659 120 C659 92 628 92 628 120 Z'],
 ['M691 146 C691 131 713 131 713 146 C713 161 691 161 691 146 Z'],
 ['M732 68 L751 68 L751 85 L765 85 L765 99 L751 99 L751 133 Q751 145 764 140 L767 155 Q732 164 732 135 L732 99 L723 99 L723 85 L732 85 Z'],
 ['M790 125 C791 145 813 148 820 134 L838 138 C831 167 771 165 771 121 C771 71 842 70 839 125 Z','M790 113 L821 113 C819 93 793 93 790 113 Z'],
 ['M913 107 L895 111 C891 92 865 94 865 120 C865 146 890 149 895 129 L913 133 C906 170 846 164 846 120 C846 76 906 71 913 107 Z'],
 ['M923 61 L942 61 L942 98 C953 76 988 79 988 110 L988 156 L969 156 L969 113 C969 94 942 95 942 114 L942 156 L923 156 Z']
];
function outline(s){
 const p=new T.Shape(),tokens=s.match(/[A-Z]|\d+/g),n=()=>Number(tokens.shift()),y=()=>216-n();
 while(tokens.length){
  const cmd=tokens.shift();
  if(cmd==='M')p.moveTo(n(),y());
  if(cmd==='L')p.lineTo(n(),y());
  if(cmd==='Q')p.quadraticCurveTo(n(),y(),n(),y());
  if(cmd==='C')p.bezierCurveTo(n(),y(),n(),y(),n(),y());
  if(cmd==='Z')p.closePath();
 }
 return p;
}
export function facadeLogo(scene,extras,textures){
 const shapes=mark.map(([s,...holes])=>{
  const p=outline(s);p.holes=holes.map(outline);return p;
 });
 const g=new T.ExtrudeGeometry(shapes,{depth:11,curveSegments:24,bevelSegments:4,bevelThickness:1.55,bevelSize:1.2});
 const v=g.attributes.position,colors=[],amber=new T.Color(0xff8234),rose=new T.Color(0xff287f),tint=new T.Color();
 for(let i=0;i<v.count;i++){
  const x=v.getX(i),y=v.getY(i);
  if(x>230&&x<685)tint.set(0xf5fbff);
  else tint.lerpColors(amber,rose,T.MathUtils.clamp(x<230?(x+216-y)/405:(x-686)/307,0,1));
  colors.push(tint.r,tint.g,tint.b);
 }
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 const mat=new T.MeshStandardMaterial({vertexColors:true,metalness:.28,roughness:.24});
 // Illuminate just the letter faces. Keep the bevels, backs and returns shaded.
 mat.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * .80;');
 };
 const letters=new T.Mesh(g,mat);
 letters.scale.setScalar(.405);letters.position.set(445.5,134,46);letters.castShadow=true;
 scene.add(letters);extras.push(letters);
 // The edge glow follows the vector outlines. The foreground stays true geometry
 // even on ultra-wide displays or when standing right below the lettering.
 const c=document.createElement('canvas');c.width=2360;c.height=792;
 const ctx=c.getContext('2d');ctx.scale(2,2);ctx.translate(90,90);
 const gradient=ctx.createLinearGradient(0,0,180,216);
 gradient.addColorStop(0,'#ff994a');gradient.addColorStop(1,'#ff176d');
 const tech=ctx.createLinearGradient(680,0,986,0);
 tech.addColorStop(0,'#ff752e');tech.addColorStop(1,'#ff126a');
 const paths=mark.map(s=>new Path2D(s.join(' ')));
 for(const [radius,strength] of [[62,.95],[25,.82],[9,.4]]){
  ctx.filter='blur('+radius+'px)';
  paths.forEach((path,i)=>{
   ctx.globalAlpha=strength*(i>=4&&i<10?.47:1);
   ctx.fillStyle=i<4?gradient:i<10?'#a1dfff':tech;
   ctx.fill(path,'evenodd')
  })
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;textures.push(map);
 const layer=(z,opacity)=>{
  const panel=new T.Mesh(new T.PlaneGeometry(478,160),new T.MeshBasicMaterial({map,blending:T.AdditiveBlending,opacity,transparent:true,depthWrite:false,toneMapped:false}));
  panel.position.set(648,177.7,z);scene.add(panel);extras.push(panel)
 };
 layer(46.4,.84);layer(52.4,.14)
}
