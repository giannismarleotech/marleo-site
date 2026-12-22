export const floors=[
 {label:'Directie & planning',rooms:[12,13,9,6,7,8,0,19]},
 {label:'Verkoop & marketing',rooms:[3,14,10,23,4,11,15,1]},
 {label:'Bedrijfsbeheer',rooms:[16,17,18,5,2,20,21,22]}
];
export const floorCss=`
#floors{display:flex;flex-wrap:wrap;gap:6px;padding:12px 14px}
#floors button{color:#c6d3ec;padding:9px 13px;border-radius:10px;font-weight:600;background:#202d48;font-size:13px}
#floors button[aria-pressed=true]{color:#221d2a;background:#ffbc91}
#floors button:hover{box-shadow:inset 0 0 0 1px #ffbc91}
#floors .working:after{content:' •';color:#3ad7a5}
#floors [aria-pressed=true].working:after{color:#005a49}
#summary{padding:10px 16px;background:#1a253f;display:flex;gap:10px;flex-wrap:wrap;font-size:13px;align-items:center}
#summary button{font-weight:650;text-decoration:underline;text-underline-offset:3px;color:#ffd2af}
#summary b{letter-spacing:.04em}
#report{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.55;border-top:1px solid #495268;margin:0;padding:12px 0 0;font:13px/1.5 system-ui;color:#e3eaf9;max-height:270px;overflow:auto}
#schedule{font-size:12px;color:#a8bedf}
#inspect{gap:9px}
#inspect a{border-radius:8px;color:#161d30;background:#aad7ff;text-decoration:none;padding:9px 12px;font-weight:600;font-size:13px}
#inspect [hidden],.room[hidden]{display:none!important}
#summary [hidden]{display:none}
#inspect #history{margin-top:auto}
#busy{background:#121c32}#busy.active{background:#0c473c}
#busy:not(.active) button{color:#a7e9ef}
#counts{font-weight:650}
#inspect #copy{background:#ffbf98;color:#201727}
#tasks h3{margin-top:0}
.room[data-index="12"]:not([data-state="running"]) b{color:#ffd29a}
.room[data-index="12"]:after{content:'★';color:#ffc57f;position:absolute;top:7px;right:9px;font-size:19px}
.room[data-index="12"][data-state="error"]:after{content:'!';color:#261524}
.room[data-state="done"] .seat{color:#b4d7ee}
.room:not([hidden]){animation:appear .24s ease-out}
.tower{isolation:isolate}
@keyframes appear{from{opacity:.55;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}
@container(max-width:940px){#inspect{display:flex}#inspect #history{margin-top:4px}#report{max-height:none}}
@container(max-width:610px){#floors{padding:8px;display:grid;grid-template-columns:1fr 1fr}#floors button{padding:9px 5px;text-align:center;font-size:12px}#summary{font-size:12px;padding:10px 12px}#busy{font-size:12px;padding:9px 12px}}
`;
export function typeset(floor,rows,shadow,choose,switchFloor){
 const bar=shadow.querySelector('#floors');
 if(!bar.children.length){
  [...floors.map(f=>f.label),'Alle 24'].forEach((label,i)=>{
   const b=document.createElement('button');b.textContent=label;b.onclick=()=>switchFloor(i);bar.append(b);
  });
 }
 for(const [i,b] of [...bar.children].entries()){
  b.setAttribute('aria-pressed',String(i===floor));
  b.classList.toggle('working',!!floors[i]?.rooms.some(j=>rows[j].state==='running'));
 }
 for(const b of shadow.querySelectorAll('.room')){
  b.hidden=!!floors[floor]&&!floors[floor].rooms.includes(Number(b.dataset.index));
 }
 const summary=shadow.querySelector('#summary'),chief=rows[12],errors=rows.filter(r=>r.state==='error');
 const key=[chief.state,chief.detail,errors.map(r=>r.id).join()].join('|');
 if(summary.dataset.key!==key){
  summary.dataset.key=key;summary.replaceChildren();
  const b=document.createElement('button');b.textContent='CEO-overzicht';b.onclick=()=>choose('ceo');summary.append(b);
  const line=document.createElement('span');line.textContent=chief.detail;summary.append(line);
  for(const r of errors){const alert=document.createElement('button');alert.textContent='Controle nodig · '+r.name;alert.onclick=()=>choose(r.id);summary.append(alert)}
 }
}
