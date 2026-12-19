/* Real-browser 5.2 smoke: deny WebGL, then a short unassisted FREE run
   on each requested quality. This is not the full playtest route.
   HANKY_URL can be http://localhost:8080/ or the standalone file:// URL.
   Use actual hardware for the 5.2 acceptance gate. */
'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
const URL=process.env.HANKY_URL||'http://localhost:8080/';
const OUT=process.env.OUT||process.cwd();
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM ? {executablePath:process.env.CHROMIUM}:{}),
   args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const blocked=await browser.newContext();
  await blocked.addInitScript(()=>{
   const orig=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(t,...a){return t==='webgl'||t==='experimental-webgl'?null:orig.call(this,t,...a);};
  });
  const denied=await blocked.newPage();
  const errors=[];denied.on('pageerror',e=>errors.push(String(e)));
  await denied.goto(URL);
  await denied.locator('#busyTitle').waitFor();
  assert.equal(await denied.locator('#busyTitle').innerText(),'NO 3D');
  assert.equal(await denied.locator('#bBusyBack').innerText(),'RETRY 3D');
  await Promise.all([denied.waitForEvent('load'),denied.locator('#bBusyBack').click()]);
  assert.equal(await denied.locator('#busyTitle').innerText(),'NO 3D');
  assert.deepEqual(errors,[]);
  console.log('PASS denied WebGL has useful recovery message, retry reloads');await blocked.close();
  for (const mode of ['auto','low']){
   const ctx=await browser.newContext({viewport:{width:1280,height:800},deviceScaleFactor:1,acceptDownloads:true});
   const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e)));
   await page.goto(URL);await page.waitForFunction(()=>window.HANKY&&HANKY.phase==='name');
   for(let i=0;i<3 && !(await page.locator('#bQuality').innerText()).includes(mode.toUpperCase());i++)await page.locator('#bQuality').click();
   await page.locator('#perfPanel summary').click();await page.locator('#perfDevice').fill('Playwright software WebGL desktop');
   await page.locator('#perfWarm').selectOption('warm');await page.locator('#perfStart').click();
   await page.locator('#bSoloFree').click();await page.locator('#bSolo').click();
   await page.waitForFunction(()=>HANKY.phase==='play');
   await page.keyboard.down('w');await page.waitForTimeout(600);await page.keyboard.up('w');
   await page.keyboard.press('Space');await page.waitForTimeout(300);
   await page.keyboard.press('r');await page.waitForTimeout(300);
   await page.locator('#quit').click();
   await page.waitForFunction(()=>HANKY.phase==='name');
   if((await page.locator('#perfPanel').getAttribute('open'))===null)await page.locator('#perfPanel summary').click();
   const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#perfSave').click()]);
   const save=path.join(OUT,'browser-perf-'+mode+'.json');
   await download.saveAs(save);const log=JSON.parse(fs.readFileSync(save,'utf8'));
   assert.ok(log.groups.some(g=>g.scene==='free'&&g.requestedQuality===mode&&g.interval.n>0));
   assert.ok(log.groups.filter(g=>g.scene==='free').some(g=>g.delivered.jump>0));
   assert.ok(log.events.some(e=>e.type==='mesh-swap'));
   assert.deepEqual(errors,[]);
   console.log('PASS '+mode+' free route captures visible intervals, input edge, swap and downloadable JSON');
   await ctx.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
