const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('hq/index.html','utf8'),code=html.slice(html.indexOf('function notifShow('),html.indexOf('function notifBeep('));let toasts=0,beeps=0;
const ctx={NOTIF_SEEN:{},toast:()=>toasts++,notifBeep:()=>beeps++,window:{},MARLEO_ICON:''};vm.createContext(ctx);vm.runInContext(code,ctx);
for(let i=0;i<5;i++){ctx.notifShow('Taak','Test','task-1-2026-12-08');ctx.notifShow('Te laat','Test','taskoverdue-1-2026-12-08');}
assert.equal(toasts,0);assert.equal(beeps,0);
ctx.notifShow('Afspraak','Test','appt-1-2026-12-08');assert.equal(toasts,1);assert.equal(beeps,1);
ctx.notifShow('Afspraak','Test','appt-1-2026-12-08');assert.equal(toasts,1);
assert(html.includes('type="module" src="monthly-goal.js?v=20261208-3"'));
console.log('Repeated task alerts silent; appointment reminder deduplicated; independent goal entry present.');
