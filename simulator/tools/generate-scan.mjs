import {writeFile} from 'node:fs/promises';
const W=7.2,H=5.4,C=.12;
// Rectangles describe the ray-casting scene, never imported by the planner.
const rects=[
 [0,0,W,.12],[0,H-.12,W,H],[0,0,.12,H],[W-.12,0,W,H],
 [0.38,.36,2.55,1.12], // sofa
 [3.03,2.02,4.22,3.43], // island
 [5.75,2.05,6.92,2.68], // sideboard
 [2.30,4.40,4.80,5.28], // low storage
 [5.85,4.10,7.10,4.33], // private alcove front
 [5.85,4.10,6.08,5.30], // private alcove side
];
const poses=[
 [.78,1.55,0],[.78,1.55,-1.10],[.78,1.55,2.15],[.78,1.55,1.4],
 [2.42,1.50,-1.25],[2.42,1.50,.25],[2.42,1.50,1.1],
 [2.50,3.55,-1.55],[2.50,3.55,-.3],[2.50,3.55,1.22],
 [1.40,3.85,-2.4],[1.40,3.85,2.2],[1.40,3.85,.34],
 [4.88,3.88,2.92],[4.88,3.88,1.62],[4.88,3.88,.13],
 [5.25,3.12,1.44],[5.25,3.12,0],[5.25,3.12,-1.56],
 [4.87,1.08,1.42],[4.87,1.08,-.74],[4.87,1.08,3.02],
 [6.41,1.12,1.2],[6.41,1.12,-.32],[6.41,1.12,2.85],
 [.80,3.98,-1.51], [.81,1.57,.012]
];
function hit(x,y,dx,dy,[x1,y1,x2,y2]){
 let near=-Infinity,far=Infinity;
 for(const [p,q,l,h] of [[x,dx,x1,x2],[y,dy,y1,y2]]){
  if(Math.abs(q)<1e-9){if(p<l||p>h)return Infinity;continue;}
  const a=(l-p)/q,b=(h-p)/q;near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));
 }
 return near<=far&&near>0?near:Infinity;
}
const round=n=>Math.round(n*10000)/10000;
const cx=80,fx=82,maxM=5.2;
const frames=poses.map(([x,y,yaw],idx)=>({
 tMs:idx*600,pose:{x,y,yaw},
 samples:Array.from({length:81},(_,i)=>{
  const u=i*2;
  const offset=Math.atan((u-cx)/fx);
  const a=yaw+offset;
  const d=Math.min(...rects.map(r=>hit(x,y,Math.cos(a),Math.sin(a),r)));
  const quality=(Math.abs(u-cx)>65)?.57:1;
  if((idx*111+i*67)%119===0)return {u,zM:null,q:.1,hit:false};
  const valid=d<maxM;
  return {u,zM:round(Math.min(d,maxM)*Math.cos(offset)),q:quality,hit:valid};
 })
}));
const fixture={
 schema:'dw.planar-phone-depth.v1',dataKind:'synthetic pinhole-camera depth and known poses',
 description:'Deterministic 2D camera-depth slice; not raw RGB or actual phone measurements.',
 span:{widthM:W,heightM:H,cellM:C}, intrinsics:{cx,fx,depthType:'optical-axis-metres'},
 start:{x:1.02,y:1.74}, preset:{x:6.42,y:3.54},
 frames
};
await writeFile(new URL('../results/phone-scan.json',import.meta.url),JSON.stringify(fixture)+'\n');
if(process.argv.includes('--scene')) await writeFile(new URL('../results/raycast-scene.json',import.meta.url), JSON.stringify({W,H,rects})+'\n');
