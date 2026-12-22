import test from 'node:test';
import assert from 'node:assert/strict';
import {desks,world,W,D,wall} from '../hq/office-world.mjs';
import {stations} from '../hq/office-status.mjs';

test('Each agent has a unique workstation and each department seats eight',()=>{
 assert.deepEqual(desks.map(d=>d.i).sort((a,b)=>a-b),stations.map((_,i)=>i));
 assert.equal(new Set(desks.map(d=>d.x+','+d.z)).size,stations.length);
 for(let bay=0;bay<3;bay++)assert.equal(desks.filter(d=>d.bay===bay).length,8);
});
test('All camera angles project all workstations inside the floor without hiding the signs',()=>{
 for(const a of [42,47,69]){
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
test('The detailed floor has space for three lines of task text under every desk',()=>{
 for(const [a,back,front] of [[47,48,88],[69,48,88],[42,22,74],[69,22,74]]){
  const {Y}=world(null,a*Math.PI/180);
  for(const scale of [.58,.7,.85,1,1.4,2]){
   const labelHeight=Math.max(10,Math.min(17,15.1*scale))*6.02;
   for(const d of desks){
    const lower=(Y(d.z+front))*scale+labelHeight;
    const next=desks.find(n=>n.x===d.x&&n.z>d.z);
    const edge=next?Y(next.z-back,108):Y(D-40);
    assert.ok(lower<edge*scale,'No overlap for agent '+d.i);
   }
  }
 }
});
import {officeFit} from '../hq/office-map.mjs';
test('The office fits both dimensions, including the rear wall and front edge',()=>{
 for(const [a,rear,apron] of [[47,wall+7,20],[69,wall+7,20],[42,249,70],[69,249,70]]){
  const angle=a*Math.PI/180;
  const depth=rear*Math.cos(angle)+(D+8)*Math.sin(angle)+apron;
  for(const [w,h] of [[1328,589],[360,670],[1920,930],[763,246]]){
   const fit=officeFit(w,h,depth);
   assert.ok(fit.height<=h);
   assert.ok((W+10)*fit.scale<=w+.001);
   assert.ok(depth*fit.scale<=fit.height+.001);
  }
 }
});
