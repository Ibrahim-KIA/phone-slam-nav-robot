import {reconstruct,Rover,FREE,OCCUPIED,cellMetric,metricCell} from './nav.mjs';
import {drawRoom} from './isometric.mjs';
const $=s=>document.querySelector(s);
const c=$('#map'),g=c.getContext('2d');
const fixture=await fetch('./results/phone-scan.json').then(r=>{if(!r.ok)throw Error('Scan fixture unavailable');return r.json();});
const scene=await fetch('./results/raycast-scene.json').then(r=>r.json());
let count=0,map=reconstruct(fixture,0),rover=new Rover(map,fixture.start),scanTimer=0;
const pos=s=>({x:s.x/fixture.span.widthM*c.width,y:c.height-s.y/fixture.span.heightM*c.height});
const mx=c.width/map.nx,my=c.height/map.ny;
const overviews={ready:'Ready',driving:'Autonomous',braking:'Braking',hold:'Holding',arrived:'Arrived'};
const fixedClock=new URL(location.href).searchParams.get('recording')==='1';
const pace=fixedClock?3:1;
function marker(p,colour,tag){
 const {x,y}=pos(p);
 g.strokeStyle=colour;g.lineWidth=2;g.beginPath();g.arc(x,y,12,0,Math.PI*2);g.stroke();
 g.fillStyle=colour;g.beginPath();g.arc(x,y,4,0,Math.PI*2);g.fill();
 if(tag){g.font='bold 12px system-ui';g.fillText(tag,x-13,y-17);}
}
function show(){
 const current=rover.map;
 g.clearRect(0,0,c.width,c.height);
 for(let y=0;y<current.ny;y++){
  for(let x=0;x<current.nx;x++){
   const i=y*current.nx+x,v=current.cells[i];
   g.fillStyle=v===FREE?((x+y)%8===0?'#3a686d':'#376266'):v===OCCUPIED?'#aa705b':(x+y)%4===0?'#202e35':'#19272e';
   g.fillRect(x*mx,c.height-(y+1)*my,mx+.1,my+.1);
  }
 }
 g.strokeStyle='#66888369';g.lineWidth=1;
 for(let i=5;i<current.nx;i+=5){g.beginPath();g.moveTo(i*mx,0);g.lineTo(i*mx,c.height);g.stroke();}
 for(let j=5;j<current.ny;j+=5){g.beginPath();g.moveTo(0,j*my);g.lineTo(c.width,j*my);g.stroke();}
 if(count>0&&count<fixture.frames.length){
  const frame=fixture.frames[count-1];const p=pos(frame.pose);
  g.fillStyle='#c8f5da3d';g.beginPath();g.moveTo(p.x,p.y);
  for(let i=-12;i<=12;i++){
   const ang=frame.pose.yaw+i/12*.77;
   const q=pos({x:frame.pose.x+1.5*Math.cos(ang),y:frame.pose.y+1.5*Math.sin(ang)});
   g.lineTo(q.x,q.y);
  }
  g.fill();marker(frame.pose,'#e7ffcc','SCAN');
 }else if(count===fixture.frames.length){
  if(rover.path.length){
   g.lineWidth=3;g.strokeStyle='#efff73';g.setLineDash([7,5]);g.beginPath();
   const from=pos(rover.position);g.moveTo(from.x,from.y);
   for(const pt of rover.path.slice(rover.index)){const v=pos(pt);g.lineTo(v.x,v.y);}
   g.stroke();g.setLineDash([]);
  }
  marker(rover.target??fixture.preset,'#eaff86',rover.target?'GOAL':'TAP');
  const {x,y}=pos(rover.position);
  g.save();g.translate(x,y);g.rotate(-rover.angle);
  g.fillStyle='#151c14';g.fillRect(-13,-12,9,25);g.fillRect(5,-12,9,25);
  g.fillStyle='#e9f56f';g.fillRect(-14,-8,29,16);
  g.fillStyle='#2d3823';g.fillRect(-4,-7,7,14);g.fillStyle='#12231c';g.fillRect(11,-6,4,12);
  g.restore();
  const latest=rover.events.findLast(e=>e.obstacle);
  if(latest){marker(latest.obstacle,'#ffc595','OBS');}
 }
 const roomCanvas=$('#room'), roomVisible=count===fixture.frames.length;
 if(roomCanvas.hidden===roomVisible){
  roomCanvas.hidden=!roomVisible;
  $('.car-stage svg').toggleAttribute('hidden',roomVisible);
  $('#room-label').textContent=roomVisible?'Isometric simulator view':'Low-speed electric concept';
 }
 if(roomVisible && roomCanvas.getClientRects().length)drawRoom(roomCanvas,scene,rover);
 const observed=[...map.cells].filter(v=>v).length;
 $('#frames').textContent=count+' / '+fixture.frames.length;
 $('#known').textContent=Math.round(observed/map.cells.length*100)+'%';
 $('#distance').textContent=rover.distance.toFixed(2)+' m';
 const state=count===0?'Standby':count<fixture.frames.length?'Scanning':overviews[rover.state];
 if($('#state').textContent!==state)$('#state').textContent=state;
 const note=count===0?'Start the synthetic scan to reconstruct the map.':count<fixture.frames.length?'Reconstructing the room from synthetic metric depth…':rover.note;
 if($('#notice').textContent!==note)$('#notice').textContent=note;
 $('#goal').disabled=count!==fixture.frames.length;
 $('#block').disabled=rover.state!=='driving'||rover.events.some(e=>e.obstacle)||rover.distance>1.10||!!rover.trigger;
 $('#stop').disabled=!['driving','braking'].includes(rover.state);
}
function scanTo(n){
 count=n;map=reconstruct(fixture,n);rover.reset(map,fixture.start);show();
 if(n===fixture.frames.length)$('#scan').textContent='Replay scan';
}
function runScan(){
 if(scanTimer)clearInterval(scanTimer);
 scanTo(0);
 $('#scan').textContent='Restart scan';
 scanTimer=setInterval(()=>{
   scanTo(count+1);
   if(count===fixture.frames.length){clearInterval(scanTimer);scanTimer=0;$('#scan').textContent='Replay scan';}
 },100);
}
function go(goal){
 if(count!==fixture.frames.length)return;
 rover.drive(goal);show();
}
function block(){
 if(rover.state!=='driving'||rover.distance>1.1)return;
 const pt=rover.path.find((p,i)=>i>=rover.index && Math.hypot(p.x-rover.position.x,p.y-rover.position.y)>1.9);
 if(!pt)return;
 rover.scheduleBlock(pt,Math.max(rover.distance+.1,1.1));
 rover.note='Obstacle scenario armed. The car will brake when it appears.';show();
}
$('#scan').addEventListener('click',runScan);
$('#goal').addEventListener('click',()=>go(fixture.preset));
$('#block').addEventListener('click',block);
$('#stop').addEventListener('click',()=>{rover.stop();show();});
c.addEventListener('click',e=>{
 const R=c.getBoundingClientRect();
 go({x:(e.clientX-R.left)/R.width*fixture.span.widthM,y:(1-(e.clientY-R.top)/R.height)*fixture.span.heightM});
});
function tick(dt){for(let s=dt;s>0;s-=.04)rover.tick(Math.min(.04,s));show();}
if(!fixedClock){
 let last=0;
 const frame=t=>{if(last)tick(Math.min((t-last)/1000,.04)*pace);last=t;requestAnimationFrame(frame);};
 requestAnimationFrame(frame);
}else{
 // Deterministic playback controls for screenshots/acceptance, never a back-end control surface.
 window.dwMovie={scanTo,go,block,tick,stop:()=>{rover.stop();show();},preset:fixture.preset,
   state:()=>({count,state:rover.state,note:rover.note,position:rover.position,distance:rover.distance,events:rover.events})};
 $('#time-mode').textContent='Replay view.';
}
show();
