import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {reconstruct,planRoute,Rover,fitsAt,cellMetric} from '../src/nav.mjs';
const raw=await readFile(new URL('../results/phone-scan.json',import.meta.url));
const fixture=JSON.parse(raw),map=reconstruct(fixture);
const vals=[0,0,0];for(const state of map.cells)vals[state]++;
const routeMetrics=[fixture.preset,{x:2.58,y:3.78},{x:6.35,y:1.4}].map(goal=>{
 const n=new Rover(map,fixture.start),p=n.drive(goal);
 for(let i=0;i<2000&&n.state==='driving';i++)n.tick(.06);
 return {goal,result:n.state,routeM:p.lengthM,final:n.position};
});
const rover=new Rover(map,fixture.start),initial=rover.drive(fixture.preset);
rover.scheduleBlock({x:3.18,y:1.74},1.1);
const trace=[];const round=n=>+n.toFixed(4);
let safe=true;
for(let i=0;i<1500;i++){
 trace.push({t:round(i/10),x:round(rover.position.x),y:round(rover.position.y),headingRad:round(rover.angle),
   state:rover.state,remainingGoal:rover.target});
 safe=safe&&fitsAt(rover.map,rover.position);
 if(!['driving','braking'].includes(rover.state))break;
 rover.tick(.1);
}
const d={
  simulation:'low-speed planar indoor model',sensor:'synthetic calibrated phone depth slice, not actual phone capture',
  cameraFrames:fixture.frames.length,raysPerFrame:fixture.frames[0].samples.length,
  fixtureSha256:createHash('sha256').update(raw).digest('hex'),
  grid:{columns:map.nx,rows:map.ny,resolutionM:map.cellM,unknown:vals[0],free:vals[1],occupied:vals[2]},
  start:fixture.start,goal:fixture.preset,threeGoals:routeMetrics,nominalRouteM:initial.lengthM,
  detourDistanceM:round(rover.distance),detourFinalState:rover.state,events:rover.events,
  verifiedPoseSamples:trace.length,allSamplesHaveModeledClearance:safe
};
await writeFile(new URL('../results/report.json',import.meta.url),JSON.stringify(d,null,2)+'\n');
await writeFile(new URL('../results/rover-trace.json',import.meta.url),JSON.stringify({
 metricMap:{bounds:fixture.span,rows:map.ny,columns:map.nx,cellState:[...map.cells]},
 origin:{x:0,y:0},carrierRadiusM:.17,trace,events:rover.events
})+'\n');
console.log(d);
