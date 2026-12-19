/* BMAD 6.2 — real browser presentation + actual Node WebSocket server.
   Two independent automated desktop browser contexts, not two human players.
   Start npm start first; HANKY_URL can point at the local Node server.
   Set PLAYWRIGHT and CHROMIUM when using external installations. */
'use strict';
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const url = process.env.HANKY_URL || 'http://localhost:8080/';
const launch={args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']};
if(process.env.CHROMIUM) launch.executablePath=process.env.CHROMIUM;
const wait=(p,fn,arg)=>p.waitForFunction(fn,arg,{timeout:30000,polling:100});
const ck=(b,s)=>{assert(b,s);console.log('PASS '+s);};
const click=(p,id)=>p.locator('#'+id).click({timeout:30000});
const mode=(p,m)=>wait(p,m=>HANKY.phase==='play'&&HANKY.world?.mode===m&&HANKY.snaps>0,m);
const calm=(p,c)=>p.evaluate(c=>!HANKY.story&&HANKY.world.log===null&&document.querySelector('#story').hidden&&document.querySelector('#stModal').hidden&&Voice.playing===''&&Voice.count===c&&HANKY.Sound.on,c);
async function join(p,name,room){
 await p.locator('#fName').fill(name);await p.locator('#fRoom').fill(room);await click(p,'bJoin');
 await wait(p,()=>HANKY.phase==='lobby'&&!!Net.id);
}
async function roster(p,n){await wait(p,n=>document.querySelectorAll('#lPlayers li').length===n,n);}
(async()=>{
 const browser=await chromium.launch(launch);let errors=[];
 try{
  const a=await (await browser.newContext({viewport:{width:1000,height:700}})).newPage();
  const b=await (await browser.newContext({viewport:{width:1000,height:700}})).newPage();
  for(const p of [a,b]){p.on('pageerror',e=>errors.push(String(e)));await p.goto(url);await wait(p,()=>window.HANKY&&HANKY.phase==='name'&&!!window.Voice);}
  // Deliberately leave a speaking chapter instead of joining only from a new page.
  await click(a,'bSoloStory');await wait(a,()=>Voice.ready.length===Object.keys(Voice.LINES).length);
  await click(a,'bSolo');await wait(a,()=>HANKY.story&&Voice.playing!=='');
  const voiceCount=await a.evaluate(()=>Voice.count);
  ck(voiceCount>0,'A entered Story with a real decoded recording playing');
  await click(a,'quit');await wait(a,()=>HANKY.phase==='name'&&!HANKY.story&&Voice.playing==='');
  ck(await a.evaluate(()=>document.querySelector('#story').hidden&&document.querySelector('#stModal').hidden),'Story overlay and voice stopped on exit');
  const afterVoice=await a.evaluate(()=>Voice.count);
  const room='W62QA';await join(a,'QA A',room);await join(b,'QA B',room);
  await roster(a,2);await roster(b,2);
  ck(await a.evaluate(()=>Net.id)!==await b.evaluate(()=>Net.id),'Two browsers in same fresh lobby, unique client IDs');
  await click(a,'bStart');await mode(a,'coop');
  await wait(b,()=>document.querySelector('#lobbyNote').textContent.includes('ready up to jump in'));
  await click(b,'bReady');await mode(b,'coop');
  await wait(a,()=>HANKY.view?.players.length===2);await wait(b,()=>HANKY.view?.players.length===2);
  ck(await calm(a,afterVoice)&&await calm(b,0),'Late join: both clients show two players, no chapter HUD/log or narrator');
  await wait(a,()=>HANKY.wave?.n===1);await wait(b,()=>HANKY.wave?.n===1);
  ck(await calm(a,afterVoice)&&await calm(b,0),'Actual online Wave 1 rendered by both clients with narrator silent');
  await click(b,'quit');await click(a,'quit');await wait(a,()=>HANKY.phase==='lobby'&&!document.querySelector('#bStart').disabled);
  for(const [m,id] of [['free','bFree'],['vs','bVs']]){
   await click(a,id);await wait(b,id=>document.querySelector('#'+id).classList.contains('sel'),id);
   if(!(await b.locator('#bReady').getAttribute('class')).includes('on'))await click(b,'bReady');
   await wait(b,()=>document.querySelector('#bReady').classList.contains('on'));
   await click(a,'bStart');await mode(a,m);await mode(b,m);
   await wait(a,()=>HANKY.view?.players.length===2);await wait(b,()=>HANKY.view?.players.length===2);
   // Run past the normal first-wave delay (wall time; protocol suite checks sim time).
   await a.waitForTimeout(5000);
   ck(await a.evaluate(()=>HANKY.wave===null)&&await b.evaluate(()=>HANKY.wave===null)&&await calm(a,afterVoice)&&await calm(b,0),'Online '+m+': no Wave HUD, chapter HUD/log or voice');
   await click(b,'quit');await click(a,'quit');await wait(a,()=>HANKY.phase==='lobby'&&!document.querySelector('#bStart').disabled);
  }
  ck(errors.length===0,'No uncaught page errors');
  console.log('INFO Automated headless Chromium desktop; two contexts, one machine. No human coordination or real phones.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
