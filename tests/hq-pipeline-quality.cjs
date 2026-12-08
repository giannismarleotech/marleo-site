const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const w={URL,DATA:{customers:[{id:'c',website:'https://client.test'}]},CPWEB:{},rPipeline:()=>{},esc:s=>s};w.window=w;vm.createContext(w);vm.runInContext(fs.readFileSync('hq/pipeline-quality.js','utf8'),w);
const stale={naam:'Company',website:'https://company.test',online:'Geen website',flags:['Geen website']};
assert.equal(w.pipelineWebsite(stale),'https://company.test/');assert.equal(w.cpWebKind(stale),'heeft');assert.equal(w.dealNoSite(stale),false);
assert.equal(w.leadSituation({online:'Geen website'}),'unknown');assert.equal(w.pipelineWebsite({note:'Website: https://note.test'}),'https://note.test/');assert.equal(w.pipelineWebsite({customerId:'c'}),'https://client.test/');assert.equal(w.pipelineWebsite({website:'javascript:alert(1)'}),'');assert.equal(w.cpWebKind({}),'onbekend');
assert(!/geen (eigen )?website|beter kunnen|phishing|eerste website/.test(w.waMsg(stale)));assert.equal(stale.online,'Geen website','Historical data must be retained');console.log('Pipeline: missing data, contradictory claims, notes, linked customers, safe links and neutral drafts passed.');
