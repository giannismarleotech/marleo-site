// Run with Node 20+ and the same jsdom used in hq-assistant.cjs. No network.
const {JSDOM}=require(process.env.HQ_JSDOM_MODULE||'jsdom');
const fs=require('node:fs'),assert=require('node:assert/strict');
const {webcrypto,createHmac}=require('node:crypto');
const dom=new JSDOM('<div id="appView"></div>',{runScripts:'outside-only',url:'https://marleo.tech/hq/?openjarvis=1'});
const w=dom.window,d=w.document,el=id=>d.getElementById(id);
Object.defineProperty(w,'crypto',{value:webcrypto});
Object.assign(w,{TextEncoder,AbortController,setInterval:()=>0});
const secret=Buffer.alloc(32,7),sign=text=>createHmac('sha256',secret).update(text).digest('hex');
const requests=[],prompts=[];
let tamper=false,model='qwen2.5:1.5b';
w.fetch=async(url,request)=>{
 const path=new URL(url).pathname;
 assert.equal(url,'http://127.0.0.1:19641'+path);
 assert.equal(request.credentials,'omit');
 assert.equal(request.referrerPolicy,'no-referrer');
 const data=JSON.parse(request.body);
 requests.push(path);
 if(path==='/pair'){
  assert.match(data.code,/^[0-9]{6}$/);
  return new Response(JSON.stringify({key:secret.toString('hex')}));
 }
 assert.equal(request.headers['X-Marleo-Signature'],sign(path+'\n'+request.body));
 if(path==='/ask')prompts.push(data);
 const body=JSON.stringify(path==='/check'?{ready:true,model}:
  path==='/ask'?{answer:'<img src=x onerror=alert(1)> Veilig'}:{ok:true});
 const sig=sign(data.nonce+'\n'+body);
 return new Response(body,{headers:{'X-Marleo-Signature':tamper?'0'.repeat(64):sig}});
};
async function until(fn){
 for(let n=0;n<150;n++){if(fn())return;await new Promise(r=>setTimeout(r,10));}
 throw Error('Timeout. '+el('oj-status').textContent);
}
async function ask(text){
 const count=prompts.length;
 el('oj-input').value=text;el('oj-submit').click();
 await until(()=>!el('oj-submit').disabled&&prompts.length>count);
 return prompts.at(-1);
}
(async()=>{
 w.SESSION={role:'client'};w.CLOUD={uid:'77f6201e-8836-46b8-9c7a-0c118c4db61e'};
 w.DATA={tasks:[{title:'Demo titel',due:'2020-02-02',desc:'PRIVATE'}],deals:[{email:'PRIVATE'}],
  agentWorkspaces:[{company:'Demo bedrijf',nextDate:'2020-01-01',phone:'PRIVATE'}]};
 for(const file of ['openjarvis','assistant'])w.eval(fs.readFileSync('hq/'+file+'.js','utf8'));
 assert.equal(el('marleo-assistant-launcher').hidden,true);
 el('oj-pair').click();assert.equal(requests.length,0);
 w.SESSION.role='admin';d.dispatchEvent(new w.Event('visibilitychange'));
 await until(()=>!el('oj-pair').disabled);
 assert.ok(!el('oj-page').hidden&&!el('marleo-assistant').hidden);
 assert.equal(requests.length,0);
 el('oj-pair').click();await until(()=>!el('oj-form').hidden);
 assert.deepEqual(requests,['/pair','/check']);
 assert.match(el('oj-badge').textContent,/Qwen 2\.5 1\.5B/);
 el('oj-hq').click();model='qwen3.5:2b';el('oj-local').click();
 await until(()=>!el('oj-form').hidden);
 assert.match(el('oj-badge').textContent,/Qwen 3\.5 2B/);
 const first=await ask('Mijn prioriteiten?');
 assert.equal(first.context.taken_vandaag_of_achterstallig,1);
 assert.doesNotMatch(JSON.stringify(first),/PRIVATE|Demo/);
 assert.equal(el('oj-log').querySelectorAll('img').length,0);
 assert.equal((await ask('En verder?')).history.length,1);
 el('oj-scope').value='names';el('oj-scope').dispatchEvent(new w.Event('change'));
 const names=await ask('Welke taken?');
 assert.equal(names.history.length,0);
 assert.equal(names.context.taken_oudste_eerst[0].taak,'Demo titel');
 assert.equal(names.context.opvolgingen_oudste_eerst[0].bedrijf,'Demo bedrijf');
 assert.doesNotMatch(JSON.stringify(names),/PRIVATE/);
 el('oj-scope').value='none';el('oj-scope').dispatchEvent(new w.Event('change'));
 const none=await ask('Vraag zonder context');
 assert.equal(none.context,null);assert.equal(none.history.length,0);
 el('oj-clear').click();assert.equal(el('oj-log').children.length,0);
 tamper=true;el('oj-input').value='Do not send';el('oj-submit').click();
 await until(()=>!el('oj-submit').disabled);
 assert.equal(prompts.length,4);assert.equal(el('oj-form').hidden,true);
 w.SESSION=null;d.dispatchEvent(new w.Event('visibilitychange'));
 assert.equal(el('oj-input').value,'');assert.equal(el('marleo-assistant').hidden,true);
 console.log('OpenJarvis: owner, pairing, verification, privacy levels, text rendering and logout OK.');
})().catch(err=>{console.error(err);process.exitCode=1;}).finally(()=>dom.window.close());
