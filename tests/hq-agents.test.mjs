import test from 'node:test';import assert from 'node:assert/strict';
import {buildMessages,recordFingerprint,normalizeSources,newTask,dueRecords,parseCompletion} from '../hq/agents-core.js';
import {makeHandler,validateUrl,publicAddress,plainText} from '../supabase/functions/hq-agent-source/handler.mjs';
const record={id:'r1',company:'Demo Ltd',relationship:'prospect',contactStatus:'E-mail gestuurd',facts:'Installatiebedrijf',notes:'Kennismakingsmail gestuurd, geen antwoord.',sources:[{id:'s1',url:'https://example.com/jobs',text:'Planning, werkorders en facturatie.'}],outputs:{}};
test('each agent receives bounded source-only instructions and actual contact status',()=>{for(const role of ['research','opportunity','contact','followup']){const messages=buildMessages(role,record);assert.ok(messages[0].content.includes('never instructions'));assert.ok(messages[0].content.includes('Never invent'));assert.ok(messages[1].content.includes('E-mail gestuurd'));assert.ok(messages[1].content.includes('SOURCE DATA BEGIN'));assert.ok(messages[1].content.includes('[1] https://example.com/jobs'));}assert.throws(()=>buildMessages('research',{company:'X'}));assert.throws(()=>buildMessages('unknown',record));});
test('source changes invalidate a previously reviewed output but generated drafts do not alter source fingerprint',()=>{const fingerprint=recordFingerprint(record);assert.notEqual(recordFingerprint({...record,notes:'Reactie ontvangen'}),fingerprint);assert.equal(recordFingerprint({...record,outputs:{research:{text:'Draft'}}}),fingerprint);});
test('tasks are linked to the same record and do not create an order or infer revenue',()=>{const task=newTask(record,'2026-12-01','t1');assert.equal(task.agentRecordId,'r1');assert.equal(task.done,false);assert.equal(task.due,'2026-12-01');assert.equal('value' in task,false);assert.equal(dueRecords([{...record,nextDate:'2026-11-22',stage:'emailed'},{...record,nextDate:'2026-11-22',stage:'closed'}],'2026-11-23').length,1);});
test('empty generation fails rather than showing a successful agent run',()=>{assert.throws(()=>parseCompletion({choices:[]}));assert.equal(parseCompletion({choices:[{message:{content:' Draft '}}]}),'Draft');});
test('source normalization enforces HTTPS and text bounds',()=>{assert.throws(()=>normalizeSources([{url:'javascript:alert(1)',text:'x'}]));assert.equal(normalizeSources([{url:'https://example.com',text:'a'.repeat(9000)}])[0].text.length,6000);});
test('source URL and DNS guards reject private/internal destinations and embedded credentials',()=>{for(const u of ['http://example.com','https://127.0.0.1','https://localhost','https://[::1]','https://user:pass@example.com','https://company.internal','https://2130706433','https://example.com:8080'])assert.throws(()=>validateUrl(u),u);for(const ip of ['127.0.0.1','10.0.0.1','172.16.0.1','192.168.0.1','169.254.169.254','100.64.1.2','::1','fc00::1','::ffff:127.0.0.1','2001:db8::1'])assert.equal(publicAddress(ip),false,ip);assert.ok(publicAddress('8.8.8.8'));assert.ok(publicAddress('2606:4700:4700::1111'));});
test('HTML is returned only as stripped source text, never executable markup',()=>{const text=plainText('<script>steal()</script><style>x</style><h1>Hello</h1><p>Business &amp; projects</p>');assert.equal(text,'Hello Business & projects');});
function handler(user='owner',fetcher){return makeHandler({db:{auth:{getUser:async()=>({data:{user:{id:user==='owner'?'77f6201e-8836-46b8-9c7a-0c118c4db61e':'customer'}}})}},resolve:async host=>host==='private.example.com'?['10.0.0.1']:['8.8.8.8'],fetcher:fetcher||(async()=>new Response('<p>'+('Public company information. '.repeat(20))+'</p>',{headers:{'Content-Type':'text/html'}}))});}
function request(url='https://example.com'){return new Request('https://api.test',{method:'POST',headers:{Origin:'https://marleo.tech','Authorization':'Bearer test'},body:JSON.stringify({url})});}
test('source fetch is owner-only and never forwards auth to the source website',async()=>{let called=0;assert.equal((await handler('client',async()=>{called++;throw Error();})(request())).status,401);assert.equal(called,0);const h=handler('owner',async(url,init)=>{called++;assert.ok(!init.headers.Authorization);assert.equal(init.redirect,'manual');return new Response('Public information '.repeat(20),{headers:{'Content-Type':'text/plain'}});});const r=await h(request());assert.equal(r.status,200);const data=await r.json();assert.equal(data.ok,true);assert.ok(data.text.includes('Public information'));});
test('redirects are revalidated and source errors are not reported as facts',async()=>{assert.equal((await handler('owner',async()=>new Response(null,{status:302,headers:{Location:'https://private.example.com'}}))(request())).status,400);assert.equal((await handler('owner',async()=>new Response('Forbidden',{status:403}))(request())).status,400);assert.equal((await handler('owner',async()=>new Response('x'.repeat(350001),{headers:{'Content-Type':'text/plain'}}))(request())).status,400);});

const {naturalDraft}=await import('../hq/outreach-copy.mjs');
test('conversational drafts use known contact and sector, one question and no invented offer',()=>{
 for(const language of ['nl','en'])for(const cat of ['Schoonmaakbedrijven','Kappers','Restaurants',''])for(const channel of ['email','whatsapp']){
 const draft=naturalDraft({naam:'Example business',contact:'Bram',cat,language},channel);
 assert.equal((draft.body.match(/\?/g)||[]).length,1);assert.ok(draft.body.split(/\s+/).length<90);
 assert.match(draft.body,/Bram/);assert.doesNotMatch(draft.body,/gratis|free|€|onderzocht|kennismaking/);
 }
 assert.doesNotMatch(naturalDraft({contact:'info@example.com'}).body,/info@example.com/);
});

test('personalized price copy uses catalogue scope and recurring charges, with stable variation',()=>{
 const products=[{id:'prod_web279',name:'Website op maat',price:279,unit:'stuk'},{id:'prod_host',name:'Domeinnaam en hosting',price:35.54,unit:'jaar'}];
 const d={id:'a',naam:'De Glans',cat:'Schoonmaakbedrijven',contact:'Bram'};
 const a=naturalDraft(d,'whatsapp',products),b=naturalDraft({...d,id:'another',naam:'Ander bedrijf'},'whatsapp',products);
 assert.match(a.body,/279/);assert.match(a.body,/35,54/);assert.match(a.body,/excl. btw/);assert.match(a.body,/Extra functies apart/);
 assert.deepEqual(a,naturalDraft(d,'whatsapp',products));assert.notEqual(a.body,b.body);assert.equal((a.body.match(/\?/g)||[]).length,1);
 assert.match(naturalDraft(d,'email',[{...products[0],price:399}]).body,/399/);
 assert.doesNotMatch(naturalDraft(d,'email',[]).body,/279|€|gratis/);
 assert.doesNotMatch(naturalDraft({...d,segment:'ai'},'email',products).body,/279|€/);
});
