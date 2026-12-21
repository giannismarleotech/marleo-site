import test from 'node:test';
import assert from 'node:assert/strict';
import {naturalDraft,websiteProposal} from '../hq/outreach-copy.mjs';

const web={id:'a',segment:'web',naam:'Fietsen Marco',plaats:'Gent',cat:'Fietsherstellingen',stage:'nieuw',
 alexDraft:'Dag Marco, ik zag dat je ook fietsen herstelt. Mag ik iets laten zien? Groeten, Giannis van Marleo',
 note:'INTERN'};
const products=[{id:'prod_web279',name:'Website op maat',price:279},{id:'prod_host',name:'Domeinnaam en hosting, 1 jaar',unit:'jaar',price:35.54}];
test('website WhatsApp keeps a concrete detail and replaces the short question with the complete proposal',()=>{
 const before=JSON.stringify(web),body=naturalDraft(web,'whatsapp',products).body;
 for(const part of ['Dag Marco,','ook fietsen herstelt','foto van hun fiets','€279 excl. btw','zonder meerkosten','onbeperkte revisies','35,54 per jaar','gratis en vrijblijvend'])assert.ok(body.includes(part),part);
 assert.equal(JSON.stringify(web),before);
 assert.doesNotMatch(body,/vanaf|INTERN|Mag ik iets/);
 assert.equal(body.match(/\?/g)?.length,1);
 assert.equal(websiteProposal(web,'nl',products),body);
 assert.doesNotMatch(websiteProposal({...web,alexDraft:'Dag Marco, ik maak sites vanaf €500. Iets voor jou?'},'nl',products),/500|vanaf/);
});
test('NL, EN, FR proposals work without a prior draft, hosting fees are not invented',()=>{
 for(const [language,part,cta] of [['nl','€279','gratis'],['en','€279','free'],['fr','279 €','gratuitement']]){
  const body=naturalDraft({...web,language,alexDraft:''},'whatsapp').body;
  for(const phrase of [web.naam,web.plaats,part,cta])assert.ok(body.includes(phrase),phrase);
  assert.doesNotMatch(body,/35[,.]54|undefined|INTERN/);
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
