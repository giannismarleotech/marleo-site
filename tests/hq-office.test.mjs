import test from 'node:test';
import assert from 'node:assert/strict';
import {statusRows} from '../hq/office-status.mjs';
import {prepareWork} from '../hq/office-work.mjs';
import {room} from '../hq/office-art.mjs';
const date=new Date('2026-12-22T11:00:00Z');
test('Twelve agents have desks; idle and stale states never count as work',()=>{
 const rows=statusRows({});
 assert.equal(rows.length,12);
 rows.forEach((r,i)=>{assert.doesNotMatch(room(i),/undefined|NaN/);assert.notEqual(r.state,'running')});
 const data={extra:[{id:'reply',status:'running',last_started:date.toISOString(),step:'Concept maken'}]};
 const reply=t=>statusRows(data,t).find(r=>r.id==='reply');
 assert.equal(reply(+date).state,'running');
 assert.equal(reply(+date+31*60000).state,'stale');
 data.offline=true;assert.equal(reply(+date).state,'stale');
});
test('Lead jobs and real contact checks are distinct from the plan',()=>{
 const rows=statusRows({jobs:[{kind:'search',status:'failed',error:'Google',updated_at:date.toISOString()}],runs:[{provider:'calendar',dry_run:true,status:'success'}]},+date);
 assert.equal(rows[1].state,'error');assert.equal(rows[0].state,'unknown');
});
test('Local preparation respects opt-outs, excludes customers and produces unsent proposals',()=>{
 const d={id:'a',naam:'Test',segment:'web',stage:'nieuw'},data={deals:[d]};
 for(const extra of [{doNotContact:true},{customerId:'cl'},{waOptOut:true},{relationship:'client'},{contactEvents:[{}]}]){
  const r=prepareWork({deals:[{...d,...extra}],customers:[{id:'cl',type:'klant'}]},date);
  assert.equal(r.actions.filter(x=>x.agent==='proposals').length,0);
 }
 const w=prepareWork(data,date);
 assert.equal(w.actions.length,3);
 assert.doesNotMatch(w.actions.find(x=>x.agent==='proposals').body,/hosting|domein/i);
});
