export const FREE=1, OCCUPIED=2, UNKNOWN=0;
export const footprintM=.17;
const round=n=>+n.toFixed(4);
export function reconstruct(scan, count=scan.frames.length){
 const {span:{widthM,heightM,cellM},intrinsics:{cx,fx}}=scan;
 const nx=Math.round(widthM/cellM),ny=Math.round(heightM/cellM);
 const free=new Uint16Array(nx*ny),occupied=new Uint16Array(nx*ny);
 const id=(x,y)=>y*nx+x;
 function addr(x,y){
  const i=Math.floor(x/cellM),j=Math.floor(y/cellM);
  return i>=0&&j>=0&&i<nx&&j<ny?id(i,j):-1;
 }
 for(const {pose:{x,y,yaw},samples} of scan.frames.slice(0,count)){
  for(const {u,zM,q,hit} of samples){
   if(zM===null || q<.5 || zM<=0)continue;
   const offset=Math.atan((u-cx)/fx), angle=yaw+offset;
   const r=zM/Math.cos(offset),dx=Math.cos(angle),dy=Math.sin(angle);
   let prev=-2;
   for(let d=0; d<Math.max(0,r-(hit?cellM*.90:0));d+=cellM*.32){
    const p=addr(x+d*dx,y+d*dy);
    if(p>=0&&prev!==p)free[p]++;
    prev=p;
   }
   if(hit){
    const p=addr(x+(r+cellM*.12)*dx,y+(r+cellM*.12)*dy);
    if(p>=0)occupied[p]++;
   }
  }
 }
 const cells=Uint8Array.from(free,(f,i)=>occupied[i]>0?OCCUPIED:f>=2?FREE:UNKNOWN);
 return {nx,ny,cellM,cells,free,occupied};
}
export function metricCell(map,{x,y}){
 return [Math.floor(x/map.cellM),Math.floor(y/map.cellM)];
}
export function cellMetric(map,[x,y]){return {x:round((x+.5)*map.cellM),y:round((y+.5)*map.cellM)};}
export function at(map,x,y){return x<0||y<0||x>=map.nx||y>=map.ny?UNKNOWN:map.cells[y*map.nx+x];}
export function safeCenter(map,x,y,r=footprintM){
 if(at(map,x,y)!==FREE)return false;
 const bound=Math.ceil(r/map.cellM+.5);
 for(let dy=-bound;dy<=bound;dy++){
  for(let dx=-bound;dx<=bound;dx++){
   if(Math.hypot(Math.max(0,Math.abs(dx)-.5), Math.max(0,Math.abs(dy)-.5))*map.cellM<=r
    &&at(map,x+dx,y+dy)!==FREE)return false;
  }
 }
 return true;
}
export function fitsAt(map,where,r=footprintM){
 const loX=Math.floor((where.x-r)/map.cellM),hiX=Math.floor((where.x+r)/map.cellM);
 const loY=Math.floor((where.y-r)/map.cellM),hiY=Math.floor((where.y+r)/map.cellM);
 for(let y=loY;y<=hiY;y++)for(let x=loX;x<=hiX;x++){
  const dX=Math.max(0,x*map.cellM-where.x,where.x-(x+1)*map.cellM);
  const dY=Math.max(0,y*map.cellM-where.y,where.y-(y+1)*map.cellM);
  if(Math.hypot(dX,dY)<=r&&at(map,x,y)!==FREE)return false;
 }
 return true;
}
class MinHeap{
 constructor(){this.a=[];}
 push(x){let i=this.a.push(x)-1;while(i>0){const p=(i-1)>>1;if(this.a[p][0]<=x[0])break;this.a[i]=this.a[p];i=p;}this.a[i]=x;}
 pop(){const top=this.a[0],last=this.a.pop();if(this.a.length){let i=0;for(;;){let c=i*2+1;if(c>=this.a.length)break;if(c+1<this.a.length&&this.a[c+1][0]<this.a[c][0])c++;if(this.a[c][0]>=last[0])break;this.a[i]=this.a[c];i=c;}this.a[i]=last;}return top;}
}
const directions=[[1,0],[0,1],[-1,0],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
export function planRoute(map,start,goal){
 const [sx,sy]=metricCell(map,start),[gx,gy]=metricCell(map,goal);
 const status=at(map,gx,gy);
 if(status===UNKNOWN)return {ok:false,reason:'Unknown space. Scan it before driving.'};
 if(status===OCCUPIED)return {ok:false,reason:'That point is occupied.'};
 if(!safeCenter(map,gx,gy))return {ok:false,reason:'That point is too close to a wall or unknown space.'};
 if(!safeCenter(map,sx,sy))return {ok:false,reason:'The rover start has no confirmed clearance.'};
 const key=(x,y)=>y*map.nx+x;
 const a=key(sx,sy),b=key(gx,gy),dist=new Float64Array(map.cells.length).fill(Infinity);
 const prev=new Int32Array(map.cells.length).fill(-1), safe=new Int8Array(map.cells.length).fill(-1);
 const isSafe=(x,y)=>{
  if(x<0||y<0||x>=map.nx||y>=map.ny)return false;
  const p=key(x,y);if(safe[p]<0)safe[p]=safeCenter(map,x,y)?1:0;
  return safe[p]===1;
 };
 const queue=new MinHeap();dist[a]=0;queue.push([Math.hypot(gx-sx,gy-sy),a,0]);
 while(queue.a.length){
  const [,p,g]=queue.pop();
  if(g!==dist[p])continue;
  if(p===b){
   const route=[];for(let k=b;k!==-1;k=prev[k])route.push(cellMetric(map,[k%map.nx,Math.floor(k/map.nx)]));
   route.reverse();let length=0;
   for(let n=1;n<route.length;n++)length+=Math.hypot(route[n].x-route[n-1].x,route[n].y-route[n-1].y);
   return {ok:true,route,lengthM:round(length)};
  }
  const x=p%map.nx,y=Math.floor(p/map.nx);
  for(const [dx,dy] of directions){
   const X=x+dx,Y=y+dy;
   if(!isSafe(X,Y)||dx&&dy&&(!isSafe(X,y)||!isSafe(x,Y)))continue;
   const n=key(X,Y),G=g+Math.hypot(dx,dy);
   if(G>=dist[n])continue;
   prev[n]=p;dist[n]=G;
   queue.push([G+Math.hypot(gx-X,gy-Y),n,G]);
  }
 }
 return {ok:false,reason:'No safe route. The rover is holding position.'};
}
export function addObservedObstacle(map,where,r=.12){
 const [cx,cy]=metricCell(map,where),span=Math.ceil((r+map.cellM*.7)/map.cellM);
 const cells=Uint8Array.from(map.cells);
 for(let y=cy-span;y<=cy+span;y++){
  for(let x=cx-span;x<=cx+span;x++){
   if(x<0||y<0||x>=map.nx||y>=map.ny)continue;
   if(Math.hypot((x-cx)*map.cellM,(y-cy)*map.cellM)<=r+map.cellM*.60)cells[y*map.nx+x]=OCCUPIED;
  }
 }
 return {...map,cells};
}
export const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
export class Rover{
 constructor(map,start){this.reset(map,start);}
 reset(map,start){
  this.map=map;this.position=cellMetric(map,metricCell(map,start));this.start={...this.position};
  this.angle=0;this.path=[];this.target=null;this.index=0;this.state='ready';this.note='Tap a blue floor cell to send a destination.';
  this.speed=.26;this.distance=0;this.trigger=null;this.replanDelay=0;this.events=[];
 }
 placeObstacle(where){
  this.map=addObservedObstacle(this.map,where);
  if(this.state==='driving')this._brakeForObstacle(where);
 }
 _brakeForObstacle(where){
  this.state='braking';this.note='Local obstacle detected. Rover stopped before replanning.';
  this.replanDelay=.65;
  this.events.push({state:'braking',position:{...this.position},obstacle:{...where}});
 }
 drive(goal,{keepExistingOnReject=false,resetDistance=true}={}){
  const result=planRoute(this.map,this.position,goal);
  if(!result.ok){
   this.note=result.reason;
   if(!keepExistingOnReject){this.path=[];this.index=0;this.target=null;this.state='hold';}
   return result;
  }
  this.target={...goal};this.path=result.route;
  const centre=this.path[0];
  const aligned=Math.hypot(centre.x-this.position.x,centre.y-this.position.y)<.00001;
  this.index=aligned?1:0;
  this.state=this.index<this.path.length?'driving':'arrived';
  if(resetDistance){this.distance=0;this.trigger=null;}
  this.note=this.state==='arrived'?'Already at that destination.':'Route accepted. DW is driving autonomously.';
  return result;
 }
 stop(){
  this.path=[];this.index=0;this.target=null;this.state='hold';this.replanDelay=0;this.trigger=null;
  this.note='Stop pressed. Rover holding position.';this.events.push({state:'hold',position:{...this.position}});
 }
 scheduleBlock(where,afterM){this.trigger={where,afterM};}
 tick(dt){
  if(!Number.isFinite(dt)||dt<=0)return;
  dt=Math.min(dt,.1);
  if(this.state==='braking'){
   this.replanDelay-=dt;
   if(this.replanDelay>0)return;
   const goal=this.target;
   const r=goal?this.drive(goal,{resetDistance:false}):{ok:false};
   if(r.ok)this.note='Route updated. DW is moving around the new obstacle.';
   else{this.state='hold';this.note='No safe detour. Rover holding position.';}
   this.events.push({state:r.ok?'replanned':'hold',position:{...this.position}});
   return;
  }
  if(this.state!=='driving')return;
  if(this.trigger&&this.distance>=this.trigger.afterM){
   const {where}=this.trigger;this.trigger=null;this.placeObstacle(where);return;
  }
  const next=this.path[this.index];
  if(!next)return;
  const x=next.x-this.position.x,y=next.y-this.position.y,d=Math.hypot(x,y);
  // Turn before accelerating; conservative stop-and-turn controller.
  if(d>1e-6){
   const goal=Math.atan2(y,x),delta=wrapAngle(goal-this.angle);
   if(Math.abs(delta)>.015){
    this.angle=wrapAngle(this.angle+Math.sign(delta)*Math.min(Math.abs(delta),dt*2.9));return;
   }
  }
  const step=Math.min(d,dt*this.speed);
  if(d>1e-6){
   const candidate={x:this.position.x+x/d*step,y:this.position.y+y/d*step};
   if(!fitsAt(this.map,candidate)){
    this.stop();this.note='Clearance changed. Rover holding position.';return;
   }
   this.position=candidate;this.distance+=step;
  }
  if(d<=step+1e-6){
   this.position={...next};this.index++;
   if(this.index>=this.path.length){
    this.state='arrived';this.note='Destination reached. Rover stopped.';this.events.push({state:'arrived',position:{...this.position}});
   }
  }
 }
}
