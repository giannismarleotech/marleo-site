import test from 'node:test';
import assert from 'node:assert/strict';
import {desks,world,W,D,wall} from '../hq/office-world.mjs';
import {stations} from '../hq/office-status.mjs';

test('Each agent has a unique workstation and each department seats eight',()=>{
 assert.deepEqual(desks.map(d=>d.i).sort((a,b)=>a-b),stations.map((_,i)=>i));
 assert.equal(new Set(desks.map(d=>d.x+','+d.z)).size,stations.length);
 for(let bay=0;bay<3;bay++)assert.equal(desks.filter(d=>d.bay===bay).length,8);
});
test('Both camera angles project all workstations inside the floor without hiding the signs',()=>{
 for(const a of [47,69]){
  const angle=a*Math.PI/180;
  const {Y}=world(null,angle);
  assert.ok(Y(0,wall)<0);
  for(const d of desks){
   assert.ok(d.x>55&&d.x<W-55);
   assert.ok(Y(d.z-59,100)>Y(236,0));
   assert.ok(Y(d.z+65)<Y(D));
  }
 }
});
