import test from 'node:test';
import assert from 'node:assert/strict';
import {naturalDraft,websiteProposal,mentionsHostingOrDomain} from '../hq/outreach-copy.mjs';

const web={id:'a',segment:'web',naam:'Fietsen Marco',plaats:'Gent',cat:'Fietsherstellingen',stage:'nieuw',
 alexDraft:'Dag Marco, ik zag dat je ook fietsen herstelt. Mag ik iets laten zien? Groeten, Giannis van Marleo',
 note:'INTERN'};
const products=[{id:'prod_web279',name:'Website op maat',price:279},{id:'prod_host',name:'Domeinnaam en hosting, 1 jaar',unit:'jaar',price:35.54}];
test('website WhatsApp keeps a concrete detail and replaces the short question with the complete proposal',()=>{
 const before=JSON.stringify(web),body=naturalDraft(web,'whatsapp',products).body;
 for(const part of ['Dag Marco,','ook fietsen herstelt','foto van hun fiets','€279 excl. btw','zonder meerkosten','onbeperkte revisies','gratis en vrijblijvend'])assert.ok(body.includes(part),part);
 assert.equal(JSON.stringify(web),before);
 assert.doesNotMatch(body,/vanaf|INTERN|Mag ik iets|35[,.]54|hosting|domein/i);
 assert.equal(body.match(/\?/g)?.length,1);
 assert.equal(websiteProposal(web,'nl',products),body);
 assert.doesNotMatch(websiteProposal({...web,alexDraft:'Dag Marco, ik maak sites vanaf €500. Iets voor jou?'},'nl',products),/500|vanaf/);
});
test('NL, EN, FR proposals work without a prior draft, no add-ons with or without a catalogue',()=>{
 for(const [language,part,cta] of [['nl','€279','gratis'],['en','€279','free'],['fr','279 €','gratuitement']]){
  for(const catalog of [[],products]){
   const body=naturalDraft({...web,language,alexDraft:''},'whatsapp',catalog).body;
   for(const phrase of [web.naam,web.plaats,part,cta])assert.ok(body.includes(phrase),phrase);
   assert.doesNotMatch(body,/35[,.]54|undefined|INTERN|hosting|domein|domain|h[ée]bergement/i);
  }
 }
 assert.match(websiteProposal({...web,alexType:'improve'}),/vernieuwde website/);
});
test('no pitch for current customers, opt-outs, follow-ups or other services',()=>{
 for(const state of [{waOptOut:true},{doNotContact:true},{unsubscribed:true},{stage:'gesprek'},{laatstContact:'2026-01-02'},{contactEvents:[{status:'confirmed'}]}])
  assert.equal(websiteProposal({...web,...state}),'');
 for(const state of [{type:'klant'},{relationship:'client'},{stage:'gewonnen'}]){
  const msg=websiteProposal({...web,...state});
  assert.match(msg,/contactgegevens/);
  assert.doesNotMatch(msg,/279/);
 }
 for(const segment of ['crm','ai','it','large'])assert.doesNotMatch(naturalDraft({...web,segment},'whatsapp',products).body,/279|vrijblijvend/);
});

test('WhatsApp ignores old add-on pitches and keeps the catalogue and email intact',()=>{
 for(const term of ['webhosting','DOMEINNAAM','domain name','nom de domaine','hébergement']){
  const alexDraft='Dag Marco, ik wil je helpen met '+term+'. Interesse?';
  assert.ok(mentionsHostingOrDomain(alexDraft));
  assert.doesNotMatch(websiteProposal({...web,alexDraft}),/wil je helpen/);
 }
 const catalog=[...products,{id:'prod_crm1',name:'CRM op maat',price:359},{id:'prod_crmhost',name:'CRM hosting',price:48.57,unit:'maand'}];
 for(const language of ['nl','en','fr']){
  for(const segment of ['crm','large','web','website','websites','it','ai']){
   const {body}=naturalDraft({...web,language,segment},'whatsapp',catalog);
   assert.doesNotMatch(body,/hosting|domein|domain|h[ée]bergement|48[.,]57|35[.,]54/i);
  }
 }
 const email=naturalDraft(web,'email',catalog);
 assert.match(email.body,/Hosting.*35,54/);
 assert.equal(email.pricing.recurring.amount,35.54);
});
