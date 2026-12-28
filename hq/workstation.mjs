import {names} from './office-status.mjs?v=20261228-live3-d186a087cb';
const fmt=new Intl.DateTimeFormat('nl-BE',{timeZone:'Europe/Brussels',hour:'2-digit',minute:'2-digit'});
const when=v=>Number.isFinite(Date.parse(v))?fmt.format(Date.parse(v)):'—';
const tabs=['Overzicht','Verslag','Acties'];
// The monitor and its expanded window use the same live HQ record.
export function paintDesk(canvas,r,t,page=-1){
 const ctx=canvas.getContext('2d'),fraction=(t/6+r.index*.27)%1;
 const active=page<0?Math.floor(t/6+r.index*.27)%3:page;
 const ink='#eef4ff',dim='#adc0dc',accent=['error','stale'].includes(r.state)?'#ffc084':r.state==='running'?'#6decc1':'#a9bfff';
 const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)};
 const label=(str,x,y,size,c=ink,w=960,weight=580)=>{
  ctx.fillStyle=c;ctx.font=weight+' '+size+'px system-ui';ctx.fillText(str,x,y,w)
 };
 ctx.setTransform(canvas.width/1024,0,0,canvas.height/576,0,0);
 rect(0,0,1024,576,'#0e1726');rect(0,0,1024,59,'#28354a');
 label('marleo.tech',24,39,28,ink);label('HQ   /   '+r.department,242,39,23,dim,480);
 label(fmt.format(new Date()),903,39,24);
 const items=r.handover||[];
 rect(0,59,208,517,'#172436');
 for(let i=0;i<3;i++){
  const y=113+i*69;
  if(i===active){rect(12,y-39,184,55,'#30445f');rect(12,y-39,5,55,'#ff9b72')}
  label(tabs[i]+(i===2?'  '+items.length:''),32,y,23,i===active?ink:dim,165)
 }
 label('VOLGENDE',26,433,19,dim);label(when(r.next),26,475,32);
 label(r.name,242,126,37,ink,740);
 rect(245,153,13,13,accent);label(names[r.state]||'Status onbekend',271,169,24,accent,392);
 label('Laatste ronde   '+when(r.last),692,169,22,dim,310);
 rect(242,211,748,250,'#19293e');
 label(active===1?'VERSLAG':active===2?'VOOR GIANNIS':'WERKOPDRACHT',269,252,21,accent);
 const text=active===1?r.report||r.detail:active===2?items.map((a,i)=>(i+1)+'. '+a.title).join('   ')||'Geen open acties voor jou.':r.role+'  ·  '+r.detail;
 const lines=[];let line='';
 ctx.font='530 28px system-ui';
 for(const word of String(text||'Geen gegevens').split(/\s+/).slice(0,150)){
  if(line&&ctx.measureText(line+' '+word).width>677){lines.push(line);line=''}
  line+=(line?' ':'')+word
 }
 if(line)lines.push(line);
 for(let i=0;i<4;i++)if(lines[i])label(lines[i]+(i===3&&lines.length>4?' …':''),269,302+i*39,28,ink,682,530);
 label(r.checks!=null?r.checks+' controles':'Marleo HQ',244,514,22,dim);
 label(page<0?'Automatische weergave':'Bureaublad',694,514,22,dim,320);
 rect(0,562,1024,14,'#233348');
 rect(0,562,1024*(page<0?fraction:1),14,'#ff8b67')
}
export function desktop(root,getRows){
 const id=n=>root.querySelector('#'+n),popup=id('computer'),display=id('desktop'),body=id('pcText');
 let i=-1,tab=0,stamp='';
 const buttons=[...popup.querySelectorAll('[data-tab]')];
 function update(){
  if(!popup.open)return;
  const r=getRows()[i];
  const text=[r.role,r.detail,tab===1?r.report:tab===2?r.handover?.map(a=>a.title).join('\n'):''].filter(Boolean).join('\n');
  const key=[text,r.state,r.last,r.next,r.checks,tab,i,Math.floor(Date.now()/60000)].join('|');
  if(key===stamp)return;stamp=key;
  id('pcName').textContent=r.name;
  paintDesk(display,r,0,tab);
  body.textContent=text;
  buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(tab===j)))
 }
 display.onclick=e=>{
  const box=display.getBoundingClientRect(),x=(e.clientX-box.left)*1024/box.width,y=(e.clientY-box.top)*576/box.height;
  if(x<=208&&y>=69&&y<=276){tab=Math.floor((y-69)/69);tab=Math.min(tab,2);update()}
 };
 buttons.forEach((b,j)=>b.onclick=()=>{tab=j;update()});
 id('pcClose').onclick=()=>popup.close();
 popup.onclose=()=>{id('view').focus({preventScroll:true})};
 return {update,open(index){i=index;tab=0;stamp='';popup.showModal();update()}}
}
