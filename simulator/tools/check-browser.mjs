import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {launch,devices,AxeBuilder,address} from './browser.mjs';
const browser=await launch(), result=[];
const exportDir=process.env.DW_CHECK_DIR;
if(exportDir)await mkdir(exportDir,{recursive:true});
try{
 for(const [mode,opts] of [['desktop',{viewport:{width:1280,height:820}}],['phone',devices['Pixel 7']]]){
  const context=await browser.newContext(opts),page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(address()+'/?recording=1');
  const state=()=>page.evaluate(()=>window.dwMovie.state());
  await page.getByRole('button',{name:'Replay scan',exact:true}).click();
  await page.waitForFunction(()=>window.dwMovie.state().count===27);
  assert.equal(await page.locator('#state').textContent(),'Ready');
  assert.equal(await page.locator('#known').textContent(),'79%');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  await page.locator('#map').tap({position:await page.locator('#map').evaluate(c=>({x:c.clientWidth*6.7/7.2,y:c.clientHeight*(1-4.8/5.4)}))}).catch(async()=>{
   await page.locator('#map').click({position:await page.locator('#map').evaluate(c=>({x:c.clientWidth*6.7/7.2,y:c.clientHeight*(1-4.8/5.4)}))});
  });
  assert.match(await page.locator('#notice').textContent(),/Unknown/);
  // Use real pointer/touch at preset pixel, not an implementation hook, to set the valid goal.
  const preset=await page.locator('#map').evaluate(c=>({x:c.clientWidth*6.42/7.2,y:c.clientHeight*(1-3.54/5.4)}));
  await (mode==='phone'?page.locator('#map').tap({position:preset}):page.locator('#map').click({position:preset}));
  assert.equal((await state()).state,'driving');
  await page.getByRole('button',{name:'Inject obstacle',exact:true}).click();
  for(let i=0;i<130&&(await state()).state==='driving';i++)await page.evaluate(()=>window.dwMovie.tick(.05));
  assert.equal((await state()).state,'braking');
  if(exportDir&&mode==='desktop')await page.screenshot({path:exportDir+'/DW-braking.jpg',type:'jpeg',quality:93,fullPage:true});
  await page.evaluate(()=>window.dwMovie.tick(1.8));
  assert.match((await state()).note,/Route updated/);
  await page.getByRole('button',{name:'Stop rover',exact:true}).click();
  const stopped=(await state()).position;
  await page.evaluate(()=>window.dwMovie.tick(3));
  assert.deepEqual((await state()).position,stopped);
  await page.getByRole('button',{name:'Drive to marker',exact:true}).click();
  await page.evaluate(()=>window.dwMovie.tick(60));
  assert.equal((await state()).state,'arrived');
  const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
  assert.deepEqual(audit.violations.map(x=>x.id),[]);
  assert.deepEqual(errors,[]);
  if(exportDir)await page.screenshot({path:exportDir+'/DW-'+mode+'.jpg',type:'jpeg',quality:93,fullPage:true});
  result.push({mode,viewport:page.viewportSize(),renderedDepthFrames:27,unknownTapRejected:true,destinationTapAccepted:true,braked:true,replanned:true,stopHeld:true,arrived:true,axeViolations:0,pageErrors:[]});
  await context.close();
 }
 console.log(result);
 await writeFile(new URL('../results/browser-check.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
}finally{await browser.close();}
