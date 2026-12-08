import {monthlyGoal,brusselsDate} from './monthly-goal-core.mjs?v=20261208';
import {OWNER} from './agents-core.js?v=20261125-research';
const allowed=()=>window.SESSION?.role==='admin'&&window.CLOUD?.uid===OWNER;
const money=n=>new Intl.NumberFormat('nl-BE',{style:'currency',currency:'EUR'}).format(n);
let selected=brusselsDate().slice(0,7),pinned=false,last='';
function mount(){
 if(!allowed()||window.VIEW!=='controlcenter')return;
 const host=document.querySelector('.cc-quick-nav');if(!host)return;
 if(!pinned)selected=brusselsDate().slice(0,7);
 let box=document.getElementById('monthly-goal');if(!box){box=document.createElement('section');box.id='monthly-goal';box.className='mg-card';host.after(box);last='';}
 const target=Number(window.DATA?.settings?.monthlyGoals?.[selected])||25000;
 const g=monthlyGoal(window.DATA?.invoices,selected,target);
 const key=JSON.stringify([selected,g]);if(last===key)return;last=key;
 const title=new Date(selected+'-15T12:00:00Z').toLocaleDateString('nl-BE',{month:'long',year:'numeric'});
 const status=g.remaining===0?'Doel behaald!':g.closed?'Maand afgesloten':g.gap>=0?'Op schema ten opzichte van gisteren':money(-g.gap)+' achter op schema t/m gisteren';
 box.innerHTML=`<div class="mg-head"><div><small>JOUW MAANDDOEL · OMZET EXCL. BTW</small><h2>${title}</h2></div><label>Maand<input id="mg-month" type="month" value="${selected}" min="2020-01" max="2100-12"></label></div><div class="mg-total"><strong>${money(g.achieved)}</strong><span>van ${money(g.target)} · ${g.percent.toFixed(1).replace('.',',')}%</span></div><progress max="100" value="${Math.max(0,Math.min(100,g.percent))}" aria-label="Maanddoel omzet"></progress><div class="mg-stats"><div><small>Nog te halen</small><b>${money(g.remaining)}</b></div><div><small>${g.closed?'Dagdoel':'Nodig per kalenderdag'}</small><b>${g.daily===null?'—':money(g.daily)}</b></div><div><small>Resterende dagen ${g.closed?'':'incl. vandaag'}</small><b>${g.remainingDays}</b></div></div><p class="mg-status">${status}</p><details><summary>Doel aanpassen & berekening</summary><form id="mg-form"><label>Doel voor deze maand (€)<input name="target" type="number" min="1" max="100000000" step="0.01" value="${g.target}" required></label><button class="btn sm" type="submit">Doel bewaren</button></form><p>Standaard €25.000 per maand. Definitieve facturen op factuurdatum, exclusief btw, min creditnota’s. Offertes, concepten, geannuleerde en toekomstige facturen tellen niet mee. Dit is omzet, geen winst of ontvangen geld. Alleen facturen in HQ tellen mee.</p><p>Basisritme: ${money(g.baseDaily)} per kalenderdag. Nog te halen ÷ resterende dagen (vandaag inbegrepen), tijdzone België.</p><p id="mg-error" role="alert"></p></details>`;
 box.querySelector('#mg-month').onchange=event=>{if(!event.target.validity.valid||!event.target.value)return;selected=event.target.value;pinned=selected!==brusselsDate().slice(0,7);last='';mount();};
 box.querySelector('#mg-form').onsubmit=event=>{event.preventDefault();if(!allowed())return;const input=event.target.elements.target;if(!input.checkValidity())return input.reportValidity();const value=Number(input.value);if(!Number.isFinite(value)||value<=0)return;DATA.settings??={};DATA.settings.monthlyGoals??={};DATA.settings.monthlyGoals[selected]=value;saveData();last='';mount();toast('Maanddoel bewaard');};
}
const css=document.createElement('link');css.rel='stylesheet';css.href='monthly-goal.css?v=20261208';document.head.append(css);
window.MarleoMonthlyGoal={mount};
setInterval(()=>{if(!document.hidden)mount();},30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)mount();});
