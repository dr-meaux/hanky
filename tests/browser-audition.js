/* Real-browser 5.3 A/B smoke, plus download verification. Browser execution
   and acoustic listening are independent. HANKY_URL can be hosted or file://.
   Other routes: browser-voice.js, browser-narrator.js, browser-rebellion.js. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
const URL=process.env.HANKY_URL||'http://localhost:8080/', OUT=process.env.OUT||process.cwd();
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{}),args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const observed={};
 try{
  for(const mode of ['existing','captions']){
   const ctx=await browser.newContext({viewport:{width:1280,height:800},acceptDownloads:true});
   const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
   await page.addInitScript(()=>{
    window.__voiceNodes=[];const P=window.AudioBufferSourceNode?.prototype;if(!P)return;
    const start=P.start;P.start=function(){window.__voiceNodes.push({time:performance.now(),duration:this.buffer?.duration||0});return start.apply(this,arguments);};
   });
   await page.goto(URL);await page.waitForFunction(()=>window.HANKY&&HANKY.phase==='name');
   await page.locator('#bSoloStory').click();await page.waitForFunction(()=>Voice.ready.length===6);
   await page.locator('#voicePanel summary').click();await page.locator('#voiceCondition').selectOption(mode);
   await page.locator('#voiceTrial').fill('browser-slow');await page.locator('#voiceArm').click();
   await page.waitForFunction(()=>Voice.auditing&&HANKY.Sound.on);
   await page.locator('#bSolo').click();await page.waitForFunction(()=>HANKY.phase==='play'&&HANKY.story);
   await page.waitForFunction(()=>HANKY.story.talk.heard.includes('C01_N07'),null,{timeout:35000});
   assert.equal(await page.evaluate(()=>Music.paused),true);
   const src=await page.evaluate(()=>window.__voiceNodes.filter(x=>Object.values(Voice.LINES).some(d=>Math.abs(d-x.duration)<.1)));
   assert.equal(src.length,mode==='existing'?6:0);
   await page.locator('#quit').click();
   if((await page.locator('#voicePanel').getAttribute('open'))===null)await page.locator('#voicePanel summary').click();
   const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#voiceSave').click()]);
   const save=path.join(OUT,'browser-audition-'+mode+'.json');await download.saveAs(save);
   const report=JSON.parse(fs.readFileSync(save,'utf8'));assert.equal(report.condition,mode);
   assert.equal(report.events.filter(e=>e.type==='voice-start').length,mode==='existing'?6:0);
   assert.ok(report.events.filter(e=>e.type==='voice-start').every(e=>e.musicPaused===true));
   observed[mode]=report.events.filter(e=>e.type==='caption-enter').slice(0,8).map(e=>[e.id,e.who,e.text]);
   assert.equal(await page.evaluate(()=>Voice.mode),'existing');assert.deepEqual(errors,[]);
   console.log('PASS '+mode+' slow route: decoded source count, music paused, exported event timeline, ordinary voice restored');
   await ctx.close();
  }
  assert.deepEqual(observed.existing,observed.captions);
  console.log('PASS A/B exact caption order, text and speaker labels match');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
