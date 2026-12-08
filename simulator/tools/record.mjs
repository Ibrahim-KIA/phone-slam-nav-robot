import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {launch,address} from './browser.mjs';
const out=new URL('../results/media/',import.meta.url);
await mkdir(out,{recursive:true});
const width=1280,height=820,fps=12,frames=228;
const browser=await launch();
const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1});
const page=await context.newPage();
const video=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','pipe:0','-vf','scale=1280:820','-c:v','libx264','-preset','fast','-crf','19','-pix_fmt','yuv420p','-r','24','-movflags','+faststart',new URL('DW-Drive-Lab-Demo.mp4',out).pathname],{stdio:['pipe','ignore','inherit']});
const done=once(video,'close');
try{
 await page.goto(address()+'/?recording=1');
 await page.waitForFunction(()=>!!window.dwMovie);
 await page.evaluate(()=>{
  const style=document.createElement('style');style.textContent=`
   .movie-band{position:fixed;bottom:22px;left:50%;transform:translateX(-50%);width:min(1000px,92vw);z-index:99;display:flex;gap:20px;align-items:center;padding:11px 17px;border:1px solid #546256;border-radius:11px;color:#eff9e9;background:#101819f4;font:650 17px system-ui,sans-serif;box-shadow:0 12px 30px #0008}
   .movie-band b{color:#e8f76e;white-space:nowrap;font:750 12px ui-monospace,monospace;letter-spacing:.08em}
   .movie-band span{line-height:1.25}.head{padding-bottom:12px}footer{visibility:hidden}
  `;
  document.head.append(style);
  const el=document.createElement('div');el.className='movie-band';el.innerHTML='<b></b><span></span>';document.body.append(el);
 });
 let lastScan=0,lastCaption='',targetTapped=false,obstacleArmed=false,brakePause=-1;
 const state=()=>page.evaluate(()=>window.dwMovie.state());
 for(let k=0;k<frames;k++){
  const t=k/fps;
  const n=t<1?0:Math.min(27,Math.ceil((t-1)/3.0*27));
  if(n!==lastScan){await page.evaluate(v=>window.dwMovie.scanTo(v),n);lastScan=n;}
  if(t>=4.7&&!targetTapped){
   const c=await page.locator('#map').boundingBox();
   await page.mouse.click(c.x+c.width*6.42/7.2,c.y+c.height*(1-3.54/5.4));
   targetTapped=true;
  }
  if(t>=5.4&&!obstacleArmed){
   await page.getByRole('button',{name:'Inject obstacle',exact:true}).click();
   obstacleArmed=true;
  }
  const before=await state();
  if(before.state==='braking'&&brakePause<0)brakePause=k+10;
  if(targetTapped&&(brakePause<0||k>=brakePause))await page.evaluate(dt=>window.dwMovie.tick(dt),3.25/fps);
  const s=await state();
  const pair=t<1?['DW-01','From a phone scan to an autonomous route.']:t<4?['01 / MAP','Replay 27 synthetic phone poses and mark occupied, free and unknown cells.']:t<4.7?['02 / TAP','The phone confirms the map. Tap the marked free destination.']:s.state==='braking'?['03 / STOP','Obstacle detected. The rover stops before replanning.']:s.state==='arrived'?['04 / ARRIVED','Destination reached. The car stops without another command.']:s.events.some(e=>e.state==='replanned')?['03 / REROUTE','The car follows a new route using the same goal. Playback accelerated.']:['02 / DRIVE','The car follows the planned route autonomously. Playback accelerated.'];
  const next=pair.join(' ');
  if(next!==lastCaption){await page.evaluate(([a,b])=>{document.querySelector('.movie-band b').textContent=a;document.querySelector('.movie-band span').textContent=b;},pair);lastCaption=next;}
  const buf=await page.screenshot({type:'jpeg',quality:89});
  if(!video.stdin.write(buf))await once(video.stdin,'drain');
 }
 const s=await state();
 assert(s.events.some(e=>e.state==='braking'));
 assert(s.events.some(e=>e.state==='replanned'));
 assert.equal(s.state,'arrived');
 video.stdin.end();
 const [exit]=await done;
 assert.equal(exit,0);
 console.log(out.pathname,s);
}finally{
 video.stdin.end();
 await browser.close();
}
