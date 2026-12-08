const {JSDOM}=require(process.env.HQ_JSDOM_MODULE||'jsdom');
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
(async()=>{
const dom=new JSDOM('<main id="mainArea"><h1>Control Center</h1></main>',{runScripts:'outside-only',url:'https://marleo.tech/hq/'}),w=dom.window;
w.MENU_ADMIN=[];w.buildMenu=()=>{};w.scrollTo=()=>{};w.SESSION={role:'admin'};w.CLOUD={uid:'owner-fixture'};w.VIEW='controlcenter';w.DATA={invoices:[],settings:{}};w.setInterval=()=>0;let saved=0;w.saveData=()=>saved++;w.toast=()=>{};w.logout=()=>{w.SESSION=null;};w.main=()=>w.document.querySelector('main');w.go=v=>{w.VIEW=v;if(v==='goals')w.MarleoMonthlyGoal.render();else w.main().innerHTML='<h1>'+v+'</h1>';};
vm.runInContext(fs.readFileSync('hq/monthly-goal-core.mjs','utf8').replace(/export /g,''),dom.getInternalVMContext());
vm.runInContext("const OWNER='owner-fixture';\n"+fs.readFileSync('hq/monthly-goal.js','utf8').replace(/^import .*\n/gm,''),dom.getInternalVMContext());
assert.equal(w.document.querySelectorAll('#mg-mini').length,1);assert.equal(w.document.querySelector('#monthly-goal'),null);
w.document.querySelector('#mg-mini').click();assert.equal(w.VIEW,'goals');assert.equal(w.document.querySelectorAll('#mg-year tbody tr').length,12);
const form=w.document.querySelector('#mg-form');form.elements.target.value='30000';form.dispatchEvent(new w.Event('submit',{cancelable:true}));assert.equal(saved,1);assert.equal(Object.values(w.DATA.settings.monthlyGoals)[0],30000);
const plan=w.document.querySelector('#mg-plan-form');plan.elements.average.value='1000';plan.elements.rate.value='50';plan.dispatchEvent(new w.Event('input'));assert(w.document.querySelector('#mg-plan-result').textContent.includes('60'));plan.dispatchEvent(new w.Event('submit',{cancelable:true}));assert.equal(saved,2);
w.go('invoices');await Promise.resolve();assert.equal(w.document.querySelectorAll('#mg-mini').length,1);assert.equal(w.document.querySelector('#monthly-goal'),null);
w.DATA.invoices=[{type:'factuur',status:'betaald',date:vm.runInContext('brusselsDate()',dom.getInternalVMContext()),lines:[{q:1,p:10000}]}];w.MarleoMonthlyGoal.mount();assert(w.document.querySelector('#mg-mini').textContent.includes('10.000'));
w.go('goals');const month=w.document.querySelector('#mg-month');month.value='2025-01';month.dispatchEvent(new w.Event('change'));assert(w.document.querySelector('#monthly-goal').textContent.includes('afgesloten'));assert(w.document.querySelector('#mg-mini').textContent.includes('10.000'));
w.logout();await Promise.resolve();assert.equal(w.document.querySelector('#mg-mini'),null);w.SESSION={role:'client'};w.go('cportal');await Promise.resolve();assert.equal(w.document.querySelector('#mg-mini'),null);
dom.window.close();console.log('Goal UI: compact bar persists across pages, detail navigation, year history, monthly saving, planner and owner/logout isolation passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
