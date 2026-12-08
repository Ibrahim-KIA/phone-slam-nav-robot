export function drawRoom(canvas,scene,rover){
 const ctx=canvas.getContext('2d');
 const proj=([x,y,z])=>[204+x*34-y*28,34+x*12+y*13-z*42];
 function poly(pts,fill,stroke='#162521'){
  const p=pts.map(proj);
  ctx.beginPath();ctx.moveTo(...p[0]);for(const v of p.slice(1))ctx.lineTo(...v);ctx.closePath();
  ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=stroke;ctx.lineWidth=1.2;ctx.stroke();
 }
 function box(x1,y1,x2,y2,z1,z2,col){
  poly([[x2,y1,z1],[x2,y2,z1],[x2,y2,z2],[x2,y1,z2]],col[2]);
  poly([[x1,y2,z1],[x2,y2,z1],[x2,y2,z2],[x1,y2,z2]],col[1]);
  poly([[x1,y1,z2],[x2,y1,z2],[x2,y2,z2],[x1,y2,z2]],col[0]);
 }
 const {W,H,rects}=scene;
 ctx.fillStyle='#0d1717';ctx.fillRect(0,0,canvas.width,canvas.height);
 poly([[0,0,0],[W,0,0],[W,H,0],[0,H,0]],'#3c4b46');
 for(let x=0;x<W;x+=.48){
  const end=Math.min(x+.48,W);
  poly([[x,0,.004],[end,0,.004],[end,H,.004],[x,H,.004]],Math.round(x/.48)%2?'#46554b':'#425146','#4b5f52');
 }
 box(0,0,W,.1,0,.55,['#637464','#526454','#354c3e']);
 box(0,0,.1,H,0,.44,['#758571','#5a6f5b','#415747']);
 const sorted=[
  ...rects.slice(4).map((b,i)=>({d:(b[0]+b[1]+b[2]+b[3])/2,n:i,b})),
  {d:rover.position.x+rover.position.y,n:100},
 ];
 const alarm=rover.events.findLast(e=>e.obstacle);
 if(alarm){const {x,y}=alarm.obstacle;sorted.push({d:x+y,n:101,b:[x-.14,y-.14,x+.14,y+.14]});}
 for(const item of sorted.sort((a,b)=>a.d-b.d)){
  if(item.n===100){
   const {x,y}=rover.position, yaw=rover.angle;
   const rotate=(a,b,z)=>[x+a*Math.cos(yaw)-b*Math.sin(yaw),y+a*Math.sin(yaw)+b*Math.cos(yaw),z];
   const body=(a,b,l,h,z,col)=>poly([rotate(a,b,z),rotate(l,b,z),rotate(l,h,z),rotate(a,h,z)],col);
   body(-.185,-.135,.185,.135,.052,'#1b2517');
   body(-.174,-.103,.172,.103,.096,'#dfe96e');
   body(-.069,-.085,.075,.085,.146,'#50634e');
   body(.126,-.088,.173,.088,.102,'#fcffb2');
  }else{
   const [x1,y1,x2,y2]=item.b;
   const col=item.n===101?['#e89d70','#aa5f40','#693b31']:item.n===0?['#b6ab85','#847858','#6a614c']:['#8f9b78','#65765c','#495744'];
   box(x1,y1,x2,y2,0,[.33,.50,.40,.32,.40,.40][item.n]??.18,col);
   if(item.n===0)box(x1,y1,x2,y1+.18,.33,.59,col);
   if(item.n===1)box(x1-.02,y1-.02,x2+.02,y2+.02,.5,.535,['#c1bb90','#8c8669','#737350']);
  }
 }
 const [lx,ly]=proj([rover.position.x,rover.position.y,.105]);
 ctx.strokeStyle='#e7f46e';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(lx,ly,7,0,2*Math.PI);ctx.stroke();
 ctx.beginPath();ctx.moveTo(lx+5,ly-5);ctx.lineTo(lx+15,ly-16);ctx.lineTo(lx+24,ly-16);ctx.stroke();
 ctx.fillStyle='#e7f46e';ctx.font='bold 9px system-ui';ctx.fillText('DW',lx+26,ly-13);
 ctx.fillStyle='#d4e2ce';ctx.font='10px monospace';ctx.fillText('STUDIO A  /  SIMULATION CAMERA',14,248);
}
