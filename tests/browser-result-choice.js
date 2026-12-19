/* BMAD 6.1: focused real-browser result screen check.
   Assisted finish via skip, ready, and real enemy resolution; real
   keyboard/touch for the destination choices. Device emulation only.
   HANKY_URL=http://localhost:8080/ PLAYWRIGHT=/path/to/playwright node tests/browser-result-choice.js
   For standalone: set HANKY_URL=file:///absolute/path/HANKY-6.1-silent.html.
*/
'use strict';
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const url = process.env.HANKY_URL || 'http://localhost:8080/';
const launch = { args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] };
if (process.env.CHROMIUM) launch.executablePath=process.env.CHROMIUM;
const btn=id=>'#stModal button[data-id="'+id+'"]';
const wait=(p,fn)=>p.waitForFunction(fn,{},{timeout:20000});

async function finish(page, edited) {
  await page.goto(url);
  await wait(page,()=>window.HANKY && HANKY.phase==='name');
  await page.locator('#bSoloStory').click();
  await page.locator('#bSolo').click();
  await wait(page,()=>HANKY.story && HANKY.story.step==='MEET');
  await page.evaluate(edited=>{
    HANKY.story.press('skip'); HANKY.story.press('yes');
    if(edited) {
      const w=HANKY.world,h=w.players[0];
      h.x=64.5;h.y=40;h.z=67.5;h.vx=h.vy=h.vz=0;
      if(!Sim.dig(w,h,64,39,68,{})) throw Error('dig rejected');
      const a=Sim.anchorOf(h,1),c=Sim.plan(w,1,...a,1,w.players);
      if(c.length!==9||Sim.build(w,h,1,...a,1,c,w.players,{}).length) throw Error('build rejected');
      h.z=66.5;
      HANKY.Render.setWorld(w);
    }
    HANKY.story.press('ready');HANKY.story.press('now');
  },edited);
  await wait(page,()=>HANKY.story.step==='WAVE_1');
  await page.evaluate(()=>{for(const e of HANKY.world.enemies)Sim.hurtEnemy(HANKY.world,e,999,1,e.x,e.y,e.z);});
  await wait(page,()=>HANKY.story.step==='RESULT');
  await page.keyboard.press('Enter'); // reveals the result if dialogue still active
  await page.locator('#stModal[data-result="c01"]').waitFor({state:'visible'});
  assert.match(await page.locator(btn('next')).innerText(),/Chapter 2.*Fresh arena/i);
  assert.match(await page.locator(btn('waves')).innerText(),/Wave 2.*any terrain changes/i);
  assert.equal(await page.locator('#stModal button.pri').count(),0);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'stModal');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(()=>HANKY.story.result),true);
  assert.equal(await page.evaluate(()=>HANKY.world.mode),'story');
}
async function layout(page) {
  const box=await page.evaluate(()=>{
    const card=document.querySelector('#stModal .card');
    return {w:innerWidth,h:innerHeight,card:card.getBoundingClientRect().toJSON(),
      btns:[...card.querySelectorAll('button')].map(b=>b.getBoundingClientRect().toJSON())};
  });
  assert(box.card.left>=0 && box.card.right<=box.w && box.card.top>=0 && box.card.bottom<=box.h);
  for(const b of box.btns)assert(b.height>=44 && b.left>=0 && b.right<=box.w);
}
(async()=>{
  const browser=await chromium.launch(launch);
  try{
    const desktop=await browser.newContext({viewport:{width:1280,height:800}});
    const d=await desktop.newPage();
    await finish(d,true);await layout(d);
    await d.keyboard.press('Tab');
    assert.equal(await d.evaluate(()=>document.activeElement.dataset.id),'next');
    await d.keyboard.press('Tab');
    assert.equal(await d.evaluate(()=>document.activeElement.dataset.id),'waves');
    await d.keyboard.press('Tab');
    assert.equal(await d.evaluate(()=>document.activeElement.dataset.id),'menu');
    await d.keyboard.press('Tab');
    assert.equal(await d.evaluate(()=>document.activeElement.dataset.id),'next');
    await d.keyboard.press('Shift+Tab');
    assert.equal(await d.evaluate(()=>document.activeElement.dataset.id),'menu');
    await d.keyboard.press('Shift+Tab');
    assert.equal(await d.evaluate(()=>document.activeElement.dataset.id),'waves');
    await d.evaluate(()=>{window.__trial=HANKY.world;});
    await d.keyboard.press('Space');
    await wait(d,()=>!HANKY.story && HANKY.world===window.__trial && HANKY.world.mode==='coop');
    assert(await d.evaluate(()=>HANKY.world.players.length===1 && HANKY.world.log===null && Sim.voxAt(HANKY.world,63,40,68)===Sim.BRICK && !Sim.voxAt(HANKY.world,64,39,68)));
    await wait(d,()=>HANKY.wave && HANKY.wave.n===2);
    console.log('PASS desktop: neutral keyboard focus, same world, normal Wave 2');
    await desktop.close();
    for(const viewport of [{width:320,height:568},{width:568,height:320}]){
      const ctx=await browser.newContext({isMobile:true,hasTouch:true,viewport,deviceScaleFactor:1});
      const p=await ctx.newPage();
      await finish(p,false);await layout(p);
      assert(!/your fort/i.test(await p.locator('#stModal').innerText()));
      await p.locator(btn('next')).tap();
      await wait(p,()=>HANKY.story && HANKY.story.chapter==='C02');
      console.log('PASS touch '+viewport.width+'×'+viewport.height+': no invented fort; C02 starts');
      await ctx.close();
    }
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
