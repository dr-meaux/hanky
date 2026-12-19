/* A31 layout and input trial. Run against control and candidate with the
   same HANKY_URL/OUT settings, changing only the build. Real browser events;
   the KO is intentionally forced via Sim.hurt, not a player observation.
   The gap and a genuine floor edit are in browser-wall.js. */
'use strict';
const fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const URL = process.env.HANKY_URL || 'http://localhost:8080/';
const OUT = process.env.OUT || path.join(require('os').tmpdir(),'hanky-a31');
fs.mkdirSync(OUT,{recursive:true});
let failures=0;
const check=(v,m)=>{console.log((v?'PASS ':'FAIL ')+m);if(!v)failures++;};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function run(browser,width,height,phone) {
  const size=width+'x'+height, ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:phone,isMobile:phone});
  const page=await ctx.newPage(), errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  const tap=sel=>phone?page.locator(sel).tap():page.locator(sel).click();
  const wait=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:10000});
  const shot=tag=>page.screenshot({path:path.join(OUT,size+'-'+tag+'.png')});
  async function layout(tag) {
    await shot(tag);
    const issues=await page.evaluate(()=>{
      const active=el=>el && !el.hidden && el.getClientRects().length;
      const rect=el=>el.getBoundingClientRect();
      const collides=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
      const aim={left:innerWidth/2-20,right:innerWidth/2+20,top:innerHeight/2-20,bottom:innerHeight/2+20};
      const story=document.querySelector('#story'), hotbar=document.querySelector('#hotbar');
      const nodes=[story,hotbar,...document.querySelectorAll('#btns .btn,#quit,#mute')].filter(active), failures=[];
      for(const el of nodes){
        const r=rect(el);if(r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5)failures.push(el.id+' out of screen');
        if(collides(r,aim))failures.push(el.id+' on aim');
      }
      if(active(story)&&active(hotbar)&&collides(rect(story),rect(hotbar)))failures.push('story on hotbar');
      if(active(story))for(const b of story.querySelectorAll('button')){
        const r=rect(b), card=rect(story);
        if(r.top<card.top-1||r.bottom>card.bottom+1)failures.push(b.dataset.id+' outside story card');
      }
      return failures;
    });
    check(!issues.length,size+' '+tag+' '+issues.join('; '));
  }
  await page.goto(URL); await wait(()=>window.HANKY&&HANKY.phase==='name');
  await page.locator('#bSolo').scrollIntoViewIfNeeded();await shot('menu');
  check(await page.locator('#bSolo').isVisible(),size+' PLAY reachable');
  await tap('#bSound');
  await tap('#bSolo');await wait(()=>HANKY.story&&HANKY.story.step==='MEET');
  await wait(()=>/NARRATOR/.test(document.querySelector('#story').innerText)&&/Try it on me/.test(document.querySelector('#story').innerText));
  check(await page.evaluate(()=>!Sound.on&&/MEET GARY/.test(document.querySelector('#story').innerText)),size+' mute preserves objective and two speakers');
  await layout('gary-offer');
  if(phone){
    const cdp=await ctx.newCDPSession(page);
    const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    const point=async(sel,id)=>{const r=await page.locator(sel).boundingBox();return {x:r.x+r.width/2,y:r.y+r.height/2,id};};
    const a=await point('#bAct1',1), floor=await point('#hotbar .slot:nth-child(4)',2);
    const yaw=await page.evaluate(()=>Render.cam.yaw);
    await touch('touchStart',[a]);await wait(()=>Input.state.act1);
    a.x+=8;a.y-=8;
    await touch('touchMove',[a]);await sleep(80);
    check(await page.evaluate(y=>Math.abs(Render.cam.yaw-y)>0.001,yaw),size+' SHOOT drag changes aim');
    await touch('touchStart',[a,floor]);await wait(()=>HANKY.slot===3);
    check(await page.evaluate(()=>!Input.state.act1&&document.getElementById('bAct1').textContent==='DIG'&&document.getElementById('bAct2').textContent==='BUILD'),size+' slot tap releases SHOOT; DIG/BUILD shown');
    await touch('touchEnd',[]);await layout('floor-selected');
    await tap('#hotbar .slot:nth-child(1)');
    check(await page.evaluate(()=>HANKY.slot===0&&!Input.state.act1&&document.getElementById('bAct1').textContent==='SHOOT'),size+' return to FIGHT without firing');
    const hand=await point('#bAct1',3);await touch('touchStart',[hand]);await wait(()=>Input.state.act1);
    await page.setViewportSize({width:height,height:width});await sleep(250);
    check(await page.evaluate(()=>!Input.state.act1&&!document.getElementById('bAct1').classList.contains('on')),size+' rotation cancels held hand');
    await touch('touchEnd',[]).catch(()=>{});
    await page.setViewportSize({width,height});
    await tap('#bJump');
  } else { await page.keyboard.press('4');await wait(()=>HANKY.slot===3);await layout('floor-selected');await page.keyboard.press('1'); }
  await tap('#story button[data-id="skip"]');await wait(()=>!document.getElementById('stModal').hidden);
  await tap('#stModal button[data-id="yes"]');await wait(()=>HANKY.story.step==='PREPARE');
  await tap('#story button[data-id="ready"]');await wait(()=>HANKY.story.step==='COUNTDOWN');
  await layout('countdown');
  await tap('#story button[data-id="now"]');await wait(()=>HANKY.story.step==='WAVE_1');
  await page.evaluate(()=>{const h=HANKY.world.players[0];h.protT=0;Sim.hurt(HANKY.world,h,999,0,h.x,h.y,h.z);});
  await wait(()=>!document.getElementById('stModal').hidden);
  await shot('ko');
  for(const b of await page.locator('#stModal button').all()){
    await b.scrollIntoViewIfNeeded();check(await b.isVisible(),size+' KO '+await b.innerText()+' visible');
  }
  await tap('#stModal button[data-id="retry"]');await wait(()=>HANKY.story.step==='COUNTDOWN'&&!HANKY.story.failed);
  check(!errors.length,size+' no page errors '+errors.join('; '));await ctx.close();
}
(async()=>{
  const browser=await chromium.launch({...(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{}),args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try { for(const [w,h,t] of [[360,640,true],[390,844,true],[640,360,true],[844,390,true],[1280,800,false]]) await run(browser,w,h,t); }
  finally {await browser.close();}
  if(failures)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
