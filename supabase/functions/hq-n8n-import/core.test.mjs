
import assert from 'node:assert/strict';
import {normalize,existingMatch,hash} from './core.mjs';
const a=normalize({company:{name:'Voorbeeld Bouw',address:'Gent',website:null,publicEmail:'info@example.org'},sourceUrls:['https://maps.google.com/?q=test'],classification:{leadApproved:true}});
assert.equal(a.payload.leadApproved,false);assert.equal(a.status,'review');assert.equal(a.website,null);
const b=normalize({company:{name:'Andere',website:'https://facebook.com/test'},sourceUrls:['https://example.org','https://example.org'],classification:{qualityBucket:'Niet passend bij zoekopdracht'}});
assert.equal(b.website,null);assert.equal(b.status,'mismatch');assert.equal(b.sources.length,1);assert.equal(a.sources.length,1);
assert.throws(()=>normalize({company:{name:'Geen bron'}}));
assert.equal(existingMatch(a,[{collection:'customers',data:[{id:'one',name:'VOORBEELD BOUW'}]}]).customer,true);
assert.equal(existingMatch(a,[{collection:'deals',data:[{id:'two',naam:'anders',email:'info@example.org',stage:'nieuw'}]}]).customer,false);
assert.equal(existingMatch(a,[{collection:'customers',data:[{name:'Iets anders'}]}]),null);
assert.equal((await hash('test')).length,64);
console.log('8 controles geslaagd: onbevestigde status, bronisolatie, ontdubbeling, ontbrekende bronnen en bestaande klanten/prospects.');
