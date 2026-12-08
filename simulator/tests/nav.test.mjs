import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {reconstruct,safeCenter,metricCell,at,FREE,OCCUPIED,UNKNOWN,planRoute,Rover,fitsAt} from '../src/nav.mjs';

const fixture=JSON.parse(readFileSync(new URL('../results/phone-scan.json',import.meta.url)));
const map=reconstruct(fixture);
const goals=[fixture.preset,{x:2.58,y:3.78},{x:6.35,y:1.4}];
const wall={x:3.1,y:2.1},unknown={x:6.70,y:4.8};
const location=(point,m=map)=>at(m,...metricCell(m,point));
const canMove=r=>['driving','braking'].includes(r.state);
function finish(r){
 for(let i=0;i<5000&&canMove(r);i++){
  r.tick(.04);
  assert.equal(fitsAt(r.map,r.position),true);
 }
}
test('camera calibration recovers 60 × 45 grid; no images or floor-plan geometry are required',()=>{
 assert.equal(fixture.frames.length,27);
 assert.deepEqual([map.nx,map.ny,map.cellM],[60,45,.12]);
 assert.equal(location(wall),OCCUPIED);
 assert.equal(location(unknown),UNKNOWN);
 assert.equal(location(fixture.start),FREE);
 assert.equal(reconstruct({...fixture,frames:[]}).cells.every(c=>c===UNKNOWN),true);
 const invalid=structuredClone(fixture);
 for(const f of invalid.frames)for(const r of f.samples)r.q=.15;
 assert.equal(reconstruct(invalid).cells.every(c=>c===UNKNOWN),true);
});
test('autonomous routes to three taps, continuous clearance and destination reached',()=>{
 for(const goal of goals){
  const r=new Rover(map,fixture.start),result=r.drive(goal);
  assert.equal(result.ok,true);
  for(const node of result.route)assert.equal(safeCenter(map,...metricCell(map,node)),true);
  finish(r);
  assert.equal(r.state,'arrived');
  assert(Math.hypot(r.position.x-goal.x,r.position.y-goal.y)<map.cellM/Math.SQRT2);
 }
});
test('an occupied, unknown or region without footprint margin is not accepted as free',()=>{
 for(const [g,label] of [[wall,/occupied/],[unknown,/Unknown/],[{x:.13,y:1.7},/close/]]){
  const r=planRoute(map,fixture.start,g);
  assert.equal(r.ok,false);assert.match(r.reason,label);
 }
});
test('a clear but isolated point has no valid route',()=>{
 const blocked={...map,cells:Uint8Array.from(map.cells)};
 for(let y=0;y<blocked.ny;y++)blocked.cells[y*blocked.nx+30]=OCCUPIED;
 assert.match(planRoute(blocked,fixture.start,fixture.preset).reason,/No safe route/);
});
test('brake stops movement before deterministic replanning around sensed obstruction',()=>{
 const r=new Rover(map,fixture.start);
 const base=r.drive(fixture.preset);
 r.scheduleBlock({x:3.18,y:1.74},1.1);
 for(let i=0;i<400&&r.state==='driving';i++)r.tick(.04);
 assert.equal(r.state,'braking');
 const p={...r.position};for(let i=0;i<10;i++)r.tick(.04);
 assert.deepEqual(r.position,p);
 finish(r);
 assert.equal(r.state,'arrived');
 assert(r.distance>base.lengthM);
 assert.deepEqual(r.events.map(e=>e.state),['braking','replanned','arrived']);
});
test('stop persists; if obstruction occupies the destination rover holds',()=>{
 const r=new Rover(map,fixture.start);
 r.drive(fixture.preset);r.stop();const p={...r.position};r.tick(.1);
 assert.equal(r.state,'hold');assert.deepEqual(r.position,p);
 r.drive(fixture.preset);r.placeObstacle(fixture.preset);
 for(let i=0;i<20;i++)r.tick(.04);
 assert.equal(r.state,'hold');assert.deepEqual(r.position,p);
});
