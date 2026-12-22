import {palettes} from './office-art.mjs?v=20261222-office24';
const player=(i,x,y,flip,kind)=>{
 const [p,c,s,h]=palettes[i];
 const arm=kind==='coffee'?'<path d="M2 -51L11 -38L21 -48" stroke="'+s+'" stroke-width="8" stroke-linecap="round" fill="none"/><g transform="translate(21 -50)"><circle cx="-5" cy="-2" r="4" fill="none" stroke="#fff" stroke-width="2"/><rect x="-4" y="-10" width="13" height="13" rx="3" fill="#faf7ec"/><path class="steam" d="M2 -12q8-5 0-13" fill="none" stroke="#fff"/></g>':
 '<path d="M1 -51L17 -37L33 -48" fill="none" stroke="'+s+'" stroke-width="8" stroke-linecap="round"/><path d="M29 -43L40 -54" stroke="#ffc899" stroke-width="5"/><ellipse cx="42" cy="-57" rx="6" ry="10" transform="rotate(22 42 -57)" fill="'+(flip?'#65eada':'#ff5164')+'" stroke="#fae8c9" stroke-width="1.6"/>';
 return `<g transform="translate(${x} ${y}) scale(${flip?-1:1} 1)">
 <ellipse cy="1" rx="22" ry="4" fill="#0c1226" opacity=".62"/>
 <path d="M-5 -33L-14 -4M5 -33L18 -4" stroke="#151b34" stroke-width="10" stroke-linecap="round"/>
 <path d="M-17 -2h11M16 -2h10" stroke="#e0eaff" stroke-width="5" stroke-linecap="round"/>
 <g class="${kind==='coffee'?'wander':'rally'}"><path fill="${c}" d="M-12 -26L-13 -50Q-12 -64 1 -64Q16 -62 12 -46L12 -26Z"/>
 <path d="M-7 -50L-16 -32" stroke="${s}" stroke-width="7" stroke-linecap="round"/><path d="M-8 -52L-13 -43" stroke="${c}" stroke-width="10" stroke-linecap="round"/>
 <g class="nod"><rect x="-13" y="-89" width="30" height="29" rx="11" fill="${s}"/>
 <path d="M-14 -66Q-24 -95 1 -92Q18 -93 18 -82L0 -79L-4 -70Z" fill="${h}"/>
 ${i%3===0?'<circle cx="-14" cy="-88" r="8" fill="'+h+'"/>':''}
 <circle cx="11" cy="-74" r="1.8" fill="#17162b"/>
 <circle cx="-3" cy="-71" r="3" fill="${s}"/>
 <path stroke="#7d3f38" stroke-width="1.2" d="M8 -66q3 2 6 -1" fill="none"/>
 <path d="M-13 -86L1 -89" stroke="${p}" stroke-width="2.5"/></g>
 <g class="${kind}">${arm}<path d="M-1 -53L8 -45" stroke="${p}" stroke-width="11" stroke-linecap="round"/></g></g></g>`;
};
export const loungeCss=`
#lounge{display:block;width:100%;position:relative;background:#11182d;border-radius:20px 20px 0 0;overflow:hidden;border:5px solid #11182d;margin:0 auto 1px}
#lounge svg{display:block;width:100%}.rally{transform-origin:0 -26px;animation:sway 1.8s ease-in-out infinite}.serve,.return{transform-origin:0 -51px;animation:serve 1.8s linear infinite}.return{animation-delay:-.9s}
.ball{animation:arc 1.8s linear infinite}.bounce{animation:bounce 1.8s linear infinite}.coffee{transform-origin:1px -52px;animation:sip 6s ease infinite}.nod{transform-origin:0 -61px;animation:think 3.1s ease-in-out infinite}
.steam{animation:steam 1.6s ease-out infinite}.wander{animation:shift 5s ease-in-out infinite}
@keyframes shift{50%{transform:translate(1px,1.5px)}}
@keyframes sway{50%{transform:translateY(3px) rotate(-5deg)}}
@keyframes serve{0%,100%{transform:rotate(0)}9%{transform:rotate(-30deg)}38%,70%{transform:rotate(23deg)}94%{transform:rotate(12deg)}}
@keyframes arc{0%,100%{transform:translateX(0)}50%{transform:translateX(214px)}}
@keyframes bounce{0%,50%,100%{transform:translateY(0)}8%,58%{transform:translateY(-13px)}16%,66%{transform:translateY(-15px)}24%,74%{transform:translateY(-8px)}33%,83%{transform:translateY(14px)}41%,91%{transform:translateY(-1px)}}
@keyframes sip{0%,45%,100%{transform:rotate(0)}55%,68%{transform:rotate(-32deg)}}
@keyframes steam{to{opacity:0;transform:translateY(-8px)}}
#breaks{display:flex;flex-wrap:wrap;justify-content:center;gap:4px 16px;padding:6px;color:#e5e9ff;font-size:12px}
#breaks button:hover{color:#ffbf96;text-decoration:underline}.room[data-away] .bodypart,.room[data-away] .typing{visibility:hidden}.room[data-away] .screen{opacity:.35}
.room .seat{display:block;padding:0 9px 5px;color:#bbc7e7;font-size:11px}
.room[data-state=running]{box-shadow:0 0 0 3px #68efb2,0 0 22px #3cfaa080;z-index:3}
.room[data-state=running] .seat{color:#79ffcd;font-weight:700}
.room .status{margin-bottom:0}
.room:not([data-away]):not([data-state=running]) .typing{transform-origin:80px 75px;animation:rest 7s ease infinite;animation-delay:var(--offset)}
@keyframes rest{0%,50%,100%{transform:rotate(6deg)}60%,72%{transform:rotate(-32deg)}}
.tower:before,.tower:after{display:none}.tower{background:#12192b;gap:7px;padding:4px}.room:first-child,.room:last-child{grid-column:span 2}.art{justify-content:center;padding:0 3% 12px}.foot{width:102%}
#busy{display:flex;align-items:center;gap:6px 12px;padding:10px 18px;font-size:13px;background:#1a253f;flex-wrap:wrap}
#busy.active{background:#0d433a;color:#a8ffdb}
#busy button{font-weight:650;border-bottom:1px dotted currentColor}.top{padding:10px 14px}
#tasks{padding:15px 19px;background:#141d32}
#tasks h3{margin:0 0 10px;font-size:17px}
#tasks details{padding:10px 0;border-top:1px solid #35405a;overflow-wrap:anywhere}#tasks summary{cursor:pointer}#tasks p{white-space:pre-wrap;max-width:76ch;color:#dfe8ff}
#tasks details b{color:#ffbf91;font-size:12px;margin-right:8px}#tasks button,#tasks a,#jump{font:600 13px/1.4 system-ui;background:#2c3959;color:white;padding:9px 11px;border-radius:8px;text-decoration:none;display:inline-block;margin:2px 6px 4px 0}
#tasks button:hover,#tasks a:hover{background:#425786}#tasks [aria-pressed=true],#jump{background:#ffcbab;color:#201c2b}#tasks small{color:#aab8d3}
#tasks [hidden]{display:none}
@container(min-width:941px){.art{padding:0 4% 12px}.room svg{max-height:133px}.brand{padding:4px}.layout{grid-template-columns:minmax(0,1fr) clamp(270px,27%,355px)}aside{gap:14px}}
@container(max-width:610px){.room .seat{padding-inline:5px;font-size:10px}#breaks{gap:4px;font-size:11px}.tower{gap:6px}.layout{display:flex;flex-direction:column}.art{padding:0 2% 12px}.room svg{max-height:none}#lounge svg{width:100%;height:auto}.brand{padding:6px 0}#tasks{padding:12px}.top .tabs{gap:5px}.top button,#jump{font-size:11px;padding:7px}.room .status{white-space:normal}.room b{font-size:12px;overflow-wrap:anywhere}}
`;
export function breaks(shadow,rows,turn,choose){
 const idle=rows.filter(r=>['scheduled','done','paused','waiting'].includes(r.state));
 const rotation=idle.length?turn%idle.length:0;
 const [left,right,cafe]=[...idle.slice(rotation),...idle.slice(0,rotation)];
 const ping=left&&right,coffee=cafe||(!ping?left:null);
 const display=shadow.querySelector('#lounge');
 const key=[left?.id,right?.id,coffee?.id].join('|');
 if(display.dataset.key!==key){
  display.dataset.key=key;
  display.innerHTML=`<svg viewBox="0 0 760 145" aria-hidden="true">
   <defs><linearGradient id="glass" x2="0" y2="1"><stop stop-color="#343668"/><stop offset="1" stop-color="#f39589"/></linearGradient><pattern id="win" width="20" height="14" patternUnits="userSpaceOnUse"><rect x="3" y="2" width="5" height="5" fill="#efb587"/><rect x="12" y="2" width="5" height="5" fill="#7595c3"/></pattern></defs>
   <path fill="url(#glass)" d="M0 0H760V145H0Z"/>
   ${Array.from({length:31},(_,i)=>'<path d="M'+i*26+' 111V'+(35+(i*61)%57)+'h25V111" fill="#1e2d50"/><path d="M'+i*26+' 111V'+(39+(i*61)%57)+'h25V111" fill="url(#win)" opacity=".55"/>').join('')}
   <path stroke="#151c34" stroke-width="5" d="M0 46H760M0 103H760${Array.from({length:9},(_,i)=>'M'+(85*i+18)+' 0V110').join('')}"/>
   <path d="M0 107H760V145H0Z" fill="#3d4863"/><path stroke="#232f48" stroke-width="2" d="M0 113H760M0 136H760"/>
   <path fill="#14182b" d="M0 0H760V9H0Z"/><path stroke="#fdad84" stroke-width="3" d="M35 8H160M206 8H360M487 8H702"/>
   <path fill="#252641" d="M425 8H445V144H425Z"/><path stroke="#ff698f" stroke-width="2" d="M435 8V144"/>
   <path d="M488 122V81H598V122Z" fill="#8d554d"/><path stroke="#ffd398" stroke-width="5" d="M483 79H604"/><rect x="507" y="35" rx="6" width="51" height="43" fill="#292942" stroke="#dfc4ac" stroke-width="2"/><rect x="512" y="40" width="41" height="12" rx="2" fill="#5b889b"/><path stroke="#e7dbba" stroke-width="3" d="M533 52V60"/><path fill="#fff" d="M523 64H541V76H523Z"/><path fill="#fb974d" d="M570 60H590V77H570Z"/><path stroke="#b37c61" stroke-width="3" d="M517 82V120M548 82V120M580 82V120"/>
   <path fill="#23314d" d="M705 104Q654 41 700 66Q681 2 709 33Q722 14 714 78Q761 40 732 85L718 105Z"/><path fill="#309991" d="M715 110Q658 49 708 84Q698 0 719 91Q760 43 719 110Z"/><path fill="#edb88e" d="M695 98H735L730 129H701Z"/>
   <path stroke="#151c32" stroke-width="8" d="M133 89V129M287 89V129M133 119H287"/><path d="M104 85H316L302 76H118Z" fill="#249b96" stroke="#f1fbff" stroke-width="2"/><path d="M103 89H317" stroke="#0f545b" stroke-width="6"/><path d="M210 85V63" stroke="#e2eceb" stroke-width="4"/>
   ${ping?player(left.index,61,125,false,'serve')+player(right.index,359,125,true,'return')+'<g class="ball"><g class="bounce"><circle cx="103" cy="68" r="4" fill="#ffef82" stroke="#fff"/></g></g>':''}
   ${coffee?player(coffee.index,640,125,true,'coffee'):''}
   </svg><div id="breaks"></div>`;
  const line=display.querySelector('#breaks');
  for(const [label,r] of [['Pingpong',ping?left:null],['tegen',right],['Koffie',coffee]])if(r){
   const b=document.createElement('button');b.textContent=label+' · '+r.name;b.onclick=()=>choose(r.id);line.append(b);
  }
  if(!line.children.length)line.textContent='Pauzeruimte vrij';
 }
 for(const b of shadow.querySelectorAll('.room')){
  const r=rows[b.dataset.index],where=ping&&(r===left||r===right)?'Pingpong':r===coffee?'Koffie':'';
  b.toggleAttribute('data-away',!!where);
  const label=where?'Pauze · '+where:r.state==='running'?'Nu bezig':r.state==='error'?'Bekijk melding':r.state==='paused'?'Pauze':r.review?r.review+' te bekijken':r.state==='stale'||r.state==='unknown'?'Geen live signaal':'Aan het bureau';
  const seat=b.querySelector('.seat');if(seat.textContent!==label)seat.textContent=label;
 }
}
