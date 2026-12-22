/* One local chat endpoint. No Supabase credentials, remote inference or CRM mutations. */
(function(){
'use strict';
const base='http://127.0.0.1:19641', enc=new TextEncoder();
const models=new Map([['qwen3.5:2b','Qwen 3.5 2B'],['qwen2.5:1.5b','Qwen 2.5 1.5B']]);
const uuid=()=>crypto.randomUUID?.()||'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{
 const n=crypto.getRandomValues(new Uint8Array(1))[0]&15;
 return (c==='x'?n:(n&3)|8).toString(16);
});
const clip=(value,length)=>Array.from(String(value||'')).slice(0,length).join('');
const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
const bytes=s=>{
 if(!/^[a-f0-9]{64}$/.test(s||'')) throw Error('signature');
 return Uint8Array.from(s.match(/../g),n=>parseInt(n,16));
};

// IndexedDB can persist a CryptoKey without making the secret exportable.
async function device(action,value){
 const db=await new Promise((resolve,reject)=>{
  const req=indexedDB.open('marleo-hq-local-assistant',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('device');
  req.onsuccess=()=>resolve(req.result);
  req.onerror=req.onblocked=()=>reject(Error('storage'));
 });
 try{
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction('device',action==='get'?'readonly':'readwrite'), store=tx.objectStore('device');
   const result=action==='save'?store.put(value,'key'):action==='remove'?store.delete('key'):store.get('key');
   tx.oncomplete=()=>resolve(result.result);
   tx.onabort=tx.onerror=()=>reject(Error('storage'));
  });
 }finally{db.close();}
}

async function send(path,payload,key,signal){
 const headers={'Content-Type':'application/json'};
 if(key) Object.assign(payload,{nonce:uuid(),stamp:Date.now()});
 const body=JSON.stringify(payload);
 if(key)headers['X-Marleo-Signature']=hex(await crypto.subtle.sign('HMAC',key,enc.encode(path+'\n'+body)));
 const response=await fetch(base+path,{method:'POST',headers,body,signal,credentials:'omit',
  cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',mode:'cors'});
 if(!response.ok)throw Error(String(response.status));
 const raw=await response.text();
 if(key && !await crypto.subtle.verify('HMAC',key,bytes(response.headers.get('X-Marleo-Signature')),
    enc.encode(payload.nonce+'\n'+raw)))throw Error('signature');
 return JSON.parse(raw);
}

window.createMarleoJarvis=function({panel,owner,snapshot,date,onHQ,state,stopVoice}){
 const style=document.createElement('link');
 style.rel='stylesheet';style.href='openjarvis.css?v=20261222-1';document.head.append(style);
 const hq=panel.querySelector('.ma-conversation');
 const tabs=document.createElement('div');
 tabs.className='oj-tabs';tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Kies een assistent');
 tabs.innerHTML='<button type="button" aria-pressed="true" id="oj-hq">Marleo HQ</button><button type="button" aria-pressed="false" id="oj-local">OpenJarvis</button>';
 panel.querySelector('.ma-header-right').before(tabs);
 const page=document.createElement('section');
 page.id='oj-page';page.hidden=true;page.setAttribute('aria-label','OpenJarvis op deze Mac');
 page.innerHTML=`
 <div class="oj-row oj-bar"><div><strong>OpenJarvis</strong><span id="oj-badge">Op deze Mac</span></div>
  <button type="button" id="oj-clear" hidden>Gesprek wissen</button>
  <button type="button" id="oj-unlink" hidden>Ontkoppelen</button></div>
 <div id="oj-scroll">
  <div id="oj-setup">
   <h3>Verbind je Mac met HQ</h3>
   <p>Open het installatiebestand op je Mac. Zodra de installatie klaar is, kun je hier verbinden.</p>
   <p>Sta lokale netwerktoegang toe voor marleo.tech. Kies op je Mac alleen ‘Koppelen’ als je in beide vensters dezelfde code ziet.</p>
   <button id="oj-pair" class="oj-primary" type="button">Koppel deze Mac</button>
   <output id="oj-code" hidden></output>
  </div>
  <div id="oj-welcome" hidden>
   <h3>Waar wil je mee beginnen?</h3>
   <p>Ik kan je helpen plannen of een tekst opstellen. Ik pas niets aan in HQ en verstuur geen berichten.</p>
   <div class="oj-row"><button type="button" data-prompt="Welke drie prioriteiten stel je voor op basis van mijn HQ-cijfers?">Plan mijn werkdag</button>
    <button type="button" data-prompt="Schrijf een kort, vriendelijk WhatsApp-bericht om een offerte op te volgen.">Schrijf een opvolgbericht</button></div>
  </div>
  <div id="oj-log" role="log" aria-live="polite"></div>
  <p id="oj-status" role="status"></p>
  <button type="button" id="oj-retry" hidden>Verbinding controleren</button>
 </div>
 <form id="oj-form" hidden>
  <div class="oj-row"><label for="oj-scope">Gegevens uit HQ</label>
    <select id="oj-scope"><option value="none">Geen</option><option value="counts" selected>Alleen aantallen</option><option value="names">Ook taak- en bedrijfsnamen</option></select></div>
  <p id="oj-summary"></p>
  <label for="oj-input" class="oj-label">Vraag aan OpenJarvis</label>
  <textarea id="oj-input" rows="2" maxlength="1500" placeholder="Stel je vraag aan OpenJarvis…"></textarea>
  <div class="oj-row"><span>Op je Mac · onthoudt de laatste twee vragen en antwoorden</span>
   <button type="submit" class="oj-primary" id="oj-submit">Vraag stellen</button></div>
 </form>`;
 hq.after(page);
 const el=id=>panel.querySelector('#oj-'+id);
 const chat=el('log'),input=el('input'),form=el('form'),scope=el('scope'),status=el('status');
 let modelLabel="",active=false,visible=false,key=null,history=[],job=null,connected=false,temporary=false;
 const allowed=()=>active&&visible&&owner()&&!panel.hidden;
 const showEnd=()=>{el('scroll').scrollTop=el('scroll').scrollHeight;};
 const counts=()=>{
  const s=snapshot();
  const data={datum:date(),taken_vandaag_of_achterstallig:s.tasks.length,open_offertes:s.quotes.length,
   dossiers_op_te_volgen:s.due.length,open_verkoopkansen:s.deals.length,bedrijfsdossiers:s.records.length};
  if(scope.value==='names'){
   const take=(rows,field,when,label)=>rows.slice().sort((a,b)=>String(a[when]).localeCompare(String(b[when])))
      .slice(0,6).map(r=>({datum:clip(r[when],10),[label]:clip(r[field],80)}));
   data.taken_oudste_eerst=take(s.tasks,'title','due','taak');
   data.opvolgingen_oudste_eerst=take(s.due,'company','nextDate','bedrijf');
  }
  return data;
 };
 function summary(){
  if(!allowed())return;
  const s=counts();
  const n=(v,one,many)=>v+' '+(v===1?one:many);
  el('summary').textContent=scope.value==='none'?'Geen gegevens uit HQ.':[
   n(s.taken_vandaag_of_achterstallig,'taak','taken')+' t/m vandaag',
   n(s.open_offertes,'open offerte','open offertes'),s.dossiers_op_te_volgen+' op te volgen',
   n(s.open_verkoopkansen,'open verkoopkans','open verkoopkansen'),
   n(s.bedrijfsdossiers,'dossier','dossiers')].join(' · ')+
   (scope.value==='names'?' · max. 6 taken en 6 bedrijven met datum':'');
 }
 function ui(online,note=''){
  connected=online;
  el('badge').textContent=online?'Verbonden · '+modelLabel:key?'Verbinding controleren':'Op deze Mac';
  page.dataset.online=String(online);
  el('setup').hidden=online||!!key;
  el('welcome').hidden=!online||!!chat.children.length;
  el('retry').hidden=online||!key;
  el('unlink').hidden=!key;
  el('clear').hidden=!chat.children.length;
  form.hidden=!online;
  status.textContent=note||(online&&temporary?'Deze browser onthoudt de koppeling alleen voor dit tabblad.':'');
  if(online)summary();
 }
 function busy(on){
  for(const name of ['pair','submit','retry','unlink','scope'])el(name).disabled=on;
  input.readOnly=on;
  el('code').hidden=true;
  if(allowed())state(on?'OPENJARVIS IS BEZIG':connected?'OPENJARVIS VERBONDEN':'OPENJARVIS OP JE MAC');
 }
 function cancel(){
  job?.abort();job=null;busy(false);
  el('code').textContent='';status.textContent='';
 }
 function clear(){
  history=[];chat.replaceChildren();input.value='';
  el('welcome').hidden=!connected;el('clear').hidden=true;status.textContent='';
 }
 function message(label,text){
  const item=document.createElement('article'),title=document.createElement('strong'),p=document.createElement('p');
  item.className='ma-message'+(label==='Jij'?' user':'');
  title.textContent=label;p.textContent=text;item.append(title,p);chat.append(item);
  while(chat.children.length>20)chat.firstElementChild.remove();
  el('welcome').hidden=true;el('clear').hidden=false;showEnd();
 }
 async function run(kind){
  if(!allowed()||job)return;
  if(location.origin!=='https://marleo.tech'||!crypto.subtle||window.top!==window){
   ui(false,'Gebruik OpenJarvis rechtstreeks op https://marleo.tech/hq/ in Chrome of Firefox.');return;
  }
  const task=job=new AbortController(),valid=()=>allowed()&&job===task;
  const timer=setTimeout(()=>task.abort(),kind==='ask'?300000:kind==='pair'?95000:15000);
  const post=(path,data)=>send(path,data,path==='/pair'?null:key,task.signal);
  busy(true);
  try{
   if(kind==='load'&&!key){
    const stored=await device('get').catch(()=>null);
    if(!valid())return;
    if(stored)key=stored;
   }
   if(kind==='pair'){
    const code=String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000).padStart(6,'0');
    el('code').textContent=code;el('code').hidden=false;
    status.textContent='Bevestig deze code in het venster op je Mac.';
    showEnd();const result=await post('/pair',{code});
    if(!valid())return;
    const secret=await crypto.subtle.importKey('raw',bytes(result.key),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
    if(!valid())return;
    key=secret;temporary=false;
    try{await device('save',key);}catch{temporary=true;}
    if(!valid())return;
    el('code').hidden=true;
   }
   if(!key){ui(false);return;}
   if(kind==='unlink'){
    await post('/unlink',{});
    if(!valid())return;
    key=null;clear();scope.value='counts';ui(false,'Deze browser is ontkoppeld.');
    await device('remove').catch(()=>{});return;
   }
   if(kind==='ask'){
    const question=input.value.trim();
    if(!connected||!question)return;
    // Recheck the device before sending any conversation or HQ context.
    const check=await post('/check',{});
    if(!valid())return;
    if(check.ready!==true||!models.has(check.model))throw Error('503');
    const context=scope.value==='none'?null:counts();
    summary();message('Jij',question);input.value='';status.textContent='OpenJarvis werkt aan je antwoord…';showEnd();
    let result;
    try{result=await post('/ask',{question,history,context});}
    catch(error){if(valid())input.value=question;throw error;}
    if(!valid())return;
    if(typeof result.answer!=='string'||!result.answer.trim())throw Error('503');
    history.push([clip(question,1000),clip(result.answer,1000)]);history=history.slice(-2);
    input.value='';message('OpenJarvis',result.answer);status.textContent='';showEnd();input.focus();return;
   }
   ui(false,'OpenJarvis controleren…');
   const result=await post('/check',{});
   if(!valid())return;
   if(result.ready!==true||!models.has(result.model))throw Error('503');
   modelLabel=models.get(result.model);ui(true);input.focus();
  }catch(error){
   if(!valid())return;
   if(error.message==='401'||error.message==='signature'){
    key=null;clear();ui(false,'De koppeling is niet meer geldig. Koppel je Mac opnieuw.');
    await device('remove').catch(()=>{});
   }else if(error.message==='403'){
    ui(false,'Koppeling geweigerd of verlopen. Je kunt opnieuw proberen.');
   }else if(error.message==='429'){
    ui(connected,'Je Mac is nog bezig met een andere vraag. Probeer het zo meteen opnieuw.');
   }else if(kind==='ask'&&error.message==='400'){
    ui(true,'Deze vraag is te lang. Kort je vraag in of kies minder gegevens.');
   }else{
    ui(false,kind==='unlink'?'Ontkoppelen is niet gelukt. Start OpenJarvis op je Mac en probeer opnieuw.':
     'Geen antwoord van je Mac. Open het startbestand opnieuw en controleer of je browser lokale toegang voor marleo.tech toestaat.');
   }
   showEnd();
  }finally{
   clearTimeout(timer);
   if(job===task){job=null;busy(false);}
  }
 }
 function mode(useLocal){
  active=useLocal;page.hidden=!active;hq.hidden=active;
  panel.classList.toggle('oj-active',active);
  el('local').setAttribute('aria-pressed',String(active));el('hq').setAttribute('aria-pressed',String(!active));
 }
 function open(force){
  visible=true;
  if(force)mode(true);
  if(!active)return false;
  stopVoice();ui(false);run('load');return true;
 }
 function close(){visible=false;cancel();}
 el('local').onclick=()=>{if(owner()&&!active){mode(true);open(true);}};
 el('hq').onclick=()=>{if(owner()&&active){close();mode(false);onHQ();}};
 el('pair').onclick=()=>run('pair');
 el('retry').onclick=()=>run('load');
 el('unlink').onclick=()=>run('unlink');
 el('clear').onclick=()=>{cancel();clear();if(allowed())ui(connected);};
 scope.onchange=()=>{history=[];summary();status.textContent='Vorige berichten gaan niet mee bij je volgende vraag.';};
 form.onsubmit=e=>{e.preventDefault();run('ask');};
 page.querySelectorAll('[data-prompt]').forEach(b=>b.onclick=()=>{input.value=b.dataset.prompt;input.focus();});
 return {open,close,reset(){
  if(!active&&!key&&!history.length&&!visible)return;
  close();mode(false);key=null;clear();scope.value='counts';el('summary').textContent='';ui(false);
 }};
};
})();
