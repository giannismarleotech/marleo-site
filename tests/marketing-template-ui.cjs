/* Customer email design checks; no accounts, sends or provider calls. */
const {JSDOM}=require(process.env.HQ_JSDOM_MODULE||'jsdom');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),dom=new JSDOM('<main id="mainArea"></main>',{url:'https://marleo.tech/hq/',runScripts:'outside-only'}),w=dom.window;
w.esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));w.CPT={};w.cpRich=()=>'<p>Legacy prospect template</p>';w.cpFilters=()=>({});w.mCamp=()=>{};w.rEmails=()=>{};w.rCampagnes=()=>{};
vm.runInContext(fs.readFileSync(path.join(root,'hq/mail-brand.js'),'utf8').replace(/export /g,''),dom.getInternalVMContext());
vm.runInContext(fs.readFileSync(path.join(root,'hq/campaign-audiences.js'),'utf8').replace(/^import .*;\n/m,'').replace(/export /g,''),dom.getInternalVMContext());
const templates=vm.runInContext('customerTemplates',dom.getInternalVMContext());
assert.equal(templates.length,8);
for(const template of templates){
 const html=w.cpRich(template.id,template.body);assert.doesNotMatch(html,/Giannis|456.?92|giannis@/i);const doc=new JSDOM(html).window.document;
 assert.equal(doc.querySelector('h1').textContent,template.body.split('\n\n')[0]);
 assert.match(doc.querySelector('img').src,/assets\/marleo-email-wordmark\.png$/);
 assert.ok(!html.includes('marleo-logo-mail-dark.png'));
 assert.ok(!html.includes('radial-gradient'));
 assert.ok(!html.includes('#ffffff;border-radius:18px'));
 assert.equal(doc.querySelectorAll('.mail-row').length,0);
 assert.equal((template.body.match(/\?/g)||[]).length,1);
 assert.ok(doc.body.textContent.includes(template.body.split('\n\n').at(-1)));
 assert.ok(doc.querySelector('a[href="mailto:info@marleo.tech"]'));
 assert.equal(doc.querySelectorAll('[data-marleo-signature="company"]').length,1);
}
const edited=w.cpRich('klant-ai','Edited title\n\nEdited introduction\n\nA section\n<script>alert(1)</script>\n\nEdited conclusion');
assert.match(edited,/Edited title/);assert.match(edited,/Edited conclusion/);assert.ok(!edited.includes('<script>'));assert.match(edited,/&lt;script&gt;/);
assert.match(w.cpRich('prospect','text'),/Legacy prospect template/);
const prospectTemplates=vm.runInContext('prospectTemplates',dom.getInternalVMContext());
assert.equal(prospectTemplates.length,8);
for(const template of prospectTemplates){
 const doc=new JSDOM(w.cpRich(template.id,template.body)).window.document;
 assert.equal(doc.querySelectorAll('[data-marleo-signature="company"]').length,1);
 assert.doesNotMatch(doc.body.textContent,/Giannis|456.?92/);
 assert.equal(w.CPT[template.id].customerTemplate,false);
}
w.main=()=>w.document.querySelector('main');w.MarleoCampaignTemplates.mount(w.main());
assert.equal(w.document.querySelectorAll('[data-gallery-preview]').length,8);
w.document.querySelector('[data-gallery-audience="prospects"]').click();
assert.equal(w.document.querySelectorAll('[data-gallery-preview^="prospect-"]').length,8);
let previewBody='';w.openM=(title,body,foot)=>{previewBody=body;w.main().innerHTML=body+foot;};
w.MarleoCampaignTemplates.preview('prospect-ai');
assert.ok(previewBody.includes('potentiële klanten'));
assert.equal(w.document.querySelector('iframe').getAttribute('sandbox'),'');
assert.ok(w.document.querySelector('#ct-use-preview'));
console.log('Eight designs for customers and prospects passed: gallery, preview, signature, escaping and unchanged legacy fallback. No mail sent.');
if(process.env.MARLEO_EMAIL_PREVIEW){fs.mkdirSync(process.env.MARLEO_EMAIL_PREVIEW,{recursive:true});fs.writeFileSync(path.join(process.env.MARLEO_EMAIL_PREVIEW,'email-ai.html'),w.cpRich('klant-ai',templates[0].body));}
