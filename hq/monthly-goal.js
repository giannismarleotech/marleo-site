import {monthlyGoal,brusselsDate} from './monthly-goal-core.mjs?v=20261208';
import {OWNER} from './agents-core.js?v=20261125-research';
const allowed=()=>window.SESSION?.role==='admin'&&window.CLOUD?.uid===OWNER;
const money=n=>new Intl.NumberFormat('nl-BE',{style:'currency',currency:'EUR'}).format(n);
const safe=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let selected=brusselsDate().slice(0,7),pinned=false,last='';
function mount(){
 const main=document.getElementById('mainArea');
 if(!allowed()){document.getElementById('mg-mini')?.remove();return;}
 if(!main)return;
 const month=brusselsDate().slice(0,7),g=monthlyGoal(window.DATA?.invoices,month,Number(window.DATA?.settings?.monthlyGoals?.[month])||25000);
 let bar=document.getElementById('mg-mini');if(!bar){bar=document.createElement('button');bar.id='mg-mini';bar.className='mg-mini';bar.type='button';bar.onclick=()=>go('goals');main.prepend(bar);}
 const html=`<span class="mg-mini-label">Maanddoel</span><strong>${money(g.achieved)} <span>/ ${money(g.target)}</span></strong><progress max="100" value="${Math.max(0,Math.min(100,g.percent))}" aria-label="Voortgang maanddoel"></progress><span class="mg-mini-daily">${money(g.daily||0)}/dag nodig</span><span class="mg-mini-open">Doelen ↗</span>`;
 if(bar.innerHTML!==html)bar.innerHTML=html;
 bar.setAttribute('aria-label',`Open Doelen. Omzet exclusief btw ${money(g.achieved)} van ${money(g.target)}. Nog ${money(g.remaining)}.`);
}
function render(){
 if(!allowed())return;
 if(!pinned)selected=brusselsDate().slice(0,7);
 main().innerHTML='<div class="topbar"><div><h2>Doelen</h2><p class="sub">Van je maandambitie naar een concreet dagplan.</p></div></div><section id="monthly-goal" class="mg-card"></section><section id="mg-plan" class="mg-card"></section><section id="mg-year" class="mg-card"></section>';
 const box=document.getElementById('monthly-goal');
 const target=Number(window.DATA?.settings?.monthlyGoals?.[selected])||25000;
 const g=monthlyGoal(window.DATA?.invoices,selected,target);

 const title=new Date(selected+'-15T12:00:00Z').toLocaleDateString('nl-BE',{month:'long',year:'numeric'});
 const status=g.remaining===0?'Doel behaald!':g.closed?'Maand afgesloten':g.gap>=0?'Op schema ten opzichte van gisteren':money(-g.gap)+' achter op schema t/m gisteren';
 box.innerHTML=`<div class="mg-head"><div><small>JOUW MAANDDOEL · OMZET EXCL. BTW</small><h2>${title}</h2></div><label>Maand<input id="mg-month" type="month" value="${selected}" min="2020-01" max="2100-12"></label></div><div class="mg-total"><strong>${money(g.achieved)}</strong><span>van ${money(g.target)} · ${g.percent.toFixed(1).replace('.',',')}%</span></div><progress max="100" value="${Math.max(0,Math.min(100,g.percent))}" aria-label="Maanddoel omzet"></progress><div class="mg-stats"><div><small>Nog te halen</small><b>${money(g.remaining)}</b></div><div><small>${g.closed?'Dagdoel':'Nodig per kalenderdag'}</small><b>${g.daily===null?'—':money(g.daily)}</b></div><div><small>Resterende dagen ${g.closed?'':'incl. vandaag'}</small><b>${g.remainingDays}</b></div></div><p class="mg-status">${status}</p><details><summary>Doel aanpassen & berekening</summary><form id="mg-form"><label>Doel voor deze maand (€)<input name="target" type="number" min="1" max="100000000" step="0.01" value="${g.target}" required></label><button class="btn sm" type="submit">Doel bewaren</button></form><p>Standaard €25.000 per maand. Definitieve facturen op factuurdatum, exclusief btw, min creditnota’s. Offertes, concepten, geannuleerde en toekomstige facturen tellen niet mee. Dit is omzet, geen winst of ontvangen geld. Alleen facturen in HQ tellen mee.</p><p>Basisritme: ${money(g.baseDaily)} per kalenderdag. Nog te halen ÷ resterende dagen (vandaag inbegrepen), tijdzone België.</p><p id="mg-error" role="alert"></p></details>`;
 box.querySelector('#mg-month').onchange=event=>{if(!event.target.validity.valid||!event.target.value)return;selected=event.target.value;pinned=selected!==brusselsDate().slice(0,7);last='';render();};
 box.querySelector('#mg-form').onsubmit=event=>{event.preventDefault();if(!allowed())return;const input=event.target.elements.target;if(!input.checkValidity())return input.reportValidity();const value=Number(input.value);if(!Number.isFinite(value)||value<=0)return;DATA.settings??={};DATA.settings.monthlyGoals??={};DATA.settings.monthlyGoals[selected]=value;saveData();last='';render();toast('Maanddoel bewaard');};
 renderPlan(g);renderYear();mount();
}
const css=document.createElement('link');css.rel='stylesheet';css.href='monthly-goal.css?v=20261208-2';document.head.append(css);
window.MarleoMonthlyGoal={mount,render};
setInterval(()=>{if(!document.hidden)mount();},30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)mount();});

function renderPlan(g){
 const plan=DATA.settings?.goalPlans?.[selected]||{},average=Number(plan.average)||1000,rate=Number(plan.rate)||25;
 const box=document.getElementById('mg-plan');
 box.innerHTML=`<h2>Maak je doel haalbaar</h2><p>Vul je eigen aannames in. Dit is een verkoopschatting, geen voorspelling of gegarandeerde omzet.</p><form id="mg-plan-form"><label>Gemiddelde opdracht excl. btw (€)<input name="average" type="number" min="1" max="100000000" step="0.01" required value="${average}"></label><label>Offertes die klant worden (%)<input name="rate" type="number" min="1" max="100" step="1" required value="${rate}"></label><button class="btn sm" type="submit">Plan bewaren</button></form><div id="mg-plan-result" aria-live="polite"></div><div class="mg-actions"><button class="btn subtle sm" data-go="quotes">Offertes opvolgen</button><button class="btn subtle sm" data-go="pipeline">Pipeline bekijken</button><button class="btn subtle sm" data-go="tasks">Taken plannen</button></div>`;
 const form=box.querySelector('form');
 function update(){if(!form.checkValidity())return;const avg=Number(form.elements.average.value),conversion=Number(form.elements.rate.value)/100,orders=Math.ceil(g.remaining/avg),quotes=Math.ceil(orders/conversion),perDay=g.remainingDays?Math.ceil(quotes/g.remainingDays):null;
 box.querySelector('#mg-plan-result').innerHTML=`<div class="mg-stats"><div><small>Opdrachten nodig</small><b>${orders}</b></div><div><small>Offertes nodig bij deze aannames</small><b>${quotes}</b></div><div><small>Gemiddeld offertes per kalenderdag</small><b>${perDay===null?'—':perDay}</b></div></div><p>${g.remaining===0?'Je doel is behaald. Volg lopende projecten op en bereid de volgende maand voor.':g.closed?'Deze maand is afgesloten. Gebruik de cijfers om je volgende maand te plannen.':`Begin bij je warme prospects: volg open offertes op en plan ${perDay} offerte${perDay===1?'':'s'} per dag als richtgetal. Check dagelijks of je werkelijke opdrachtwaarde en conversie aansluiten bij je aannames.`}</p><p class="hint">Opdrachten = resterend bedrag ÷ opdrachtwaarde, naar boven afgerond. Offertes = opdrachten ÷ conversie. Bestaande offertes zijn niet automatisch van deze schatting afgetrokken; omzet telt pas na facturatie.</p>`;}
 form.oninput=update;form.onsubmit=event=>{event.preventDefault();if(!allowed()||!form.reportValidity())return;DATA.settings??={};DATA.settings.goalPlans??={};DATA.settings.goalPlans[selected]={average:Number(form.elements.average.value),rate:Number(form.elements.rate.value)};saveData();toast('Verkoopplan bewaard');};
 box.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));update();
}
function renderYear(){
 const year=selected.slice(0,4);let total=0,targetTotal=0;
 const rows=Array.from({length:12},(_,i)=>{const month=year+'-'+String(i+1).padStart(2,'0'),g=monthlyGoal(DATA.invoices,month,Number(DATA.settings?.monthlyGoals?.[month])||25000);total+=g.achieved;targetTotal+=g.target;const label=new Date(month+'-15T12:00:00Z').toLocaleDateString('nl-BE',{month:'long'});return `<tr><th scope="row"><button class="mg-month-link" data-month="${month}">${label}</button></th><td>${money(g.target)}</td><td>${money(g.achieved)}</td><td>${money(g.remaining)}</td></tr>`;}).join('');
 document.getElementById('mg-year').innerHTML=`<h2>Jaaroverzicht ${safe(year)}</h2><p>${money(total)} omzet / ${money(targetTotal)} jaardoel</p><div class="mg-table"><table><thead><tr><th>Maand</th><th>Doel</th><th>Behaald</th><th>Nog te halen</th></tr></thead><tbody>${rows}</tbody></table></div><p class="hint">Toekomstige maanden zijn plannen. Selecteer een maand om je doel en verkoopaannames aan te passen.</p>`;
 document.querySelectorAll('[data-month]').forEach(b=>b.onclick=()=>{selected=b.dataset.month;pinned=true;render();});
}
// Watch page replacement, not the contents of the bar: this also covers asynchronously rendered HQ tabs.
const content=document.getElementById('mainArea');if(content)new MutationObserver(mount).observe(content,{childList:true});
const oldLogout=window.logout;window.logout=function(){document.getElementById('mg-mini')?.remove();pinned=false;selected=brusselsDate().slice(0,7);return oldLogout.apply(this,arguments);};
mount();

// Goals must work even when a separate agents import fails or arrives later.
if(!MENU_ADMIN.some(item=>item[0]==='goals'))MENU_ADMIN.unshift(['goals','Doelen',window.IC?.dash||'']);
const goalGo=window.go;window.go=function(view){
 if(view==='goals'&&allowed()){
  VIEW=view;render();
  document.querySelectorAll('#navmenu [data-v]').forEach(button=>button.classList.toggle('active',button.dataset.v===view));
  document.getElementById('sidebar')?.classList.remove('open');window.scrollTo(0,0);return;
 }
 const result=goalGo.apply(this,arguments);mount();return result;
};
if(allowed()){buildMenu();mount();}

function managedStats(){
 if(!allowed()||window.VIEW!=='analytics'||!window.sb)return;
 const bar=document.querySelector('.a2bar0');
 if(!bar||bar.dataset.webOverview)return;
 bar.dataset.webOverview='1';
 const slot=document.createElement('div');bar.before(slot);
 import('/web-overview.js?v=1').then(m=>{if(slot.isConnected&&allowed())m.mount(slot,window.sb,false,true)}).catch(()=>{slot.textContent='Websiteoverzicht kon niet laden.'});
}
new MutationObserver(managedStats).observe(document.body,{subtree:true,childList:true});
managedStats();
