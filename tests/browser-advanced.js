/* Story 2.3 — real browser combat/recovery. The branch-entry fixture
   repositions Hanky next to Gary for the five real R presses. From advanced
   PREPARE onward, no actor, terrain, health, camera, ammo or outcome is set.
   The automated combat driver reads sim positions to choose real mouse drags
   and WASD/F/R. It is not a human or unaided target-player playtest.
   PROBE_ONLY=1 runs the comparable idle/fort loss & recovery without a win.
   HANKY_URL=http://localhost:8080/ node tests/browser-advanced.js */
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs');
const { chromium, devices } = require(process.env.PLAYWRIGHT || 'playwright');
const URL = process.env.HANKY_URL || 'http://localhost:8080/', OUT = (process.env.OUT || require('os').tmpdir()) + '/';
const check = (v,m) => { assert.ok(v,m); console.log('PASS '+m); };
const sleep = ms => new Promise(r=>setTimeout(r,ms));
function installTrace() {
  const trace = window.__advancedTrace=[];
  const spawn=Story.spawnRoster;
  Story.spawnRoster=function(S,w,roster){const ids=spawn.apply(this,arguments);if(roster.length===9)trace.push({type:'spawn',t:w.time,attempt:HANKY.story.attempt,ms:performance.now(),actors:w.enemies.map(e=>({id:e.id,kind:e.kind,x:e.x,y:e.y,z:e.z})),hp:w.players[0].hp});return ids;};
  const step=Sim.step;
  Sim.step=function(w,dt){
    const h=w.players[0], before=h&&h.hp, d=HANKY.story, live=d&&d.reb&&d.reb.stage==='adv'&&d.step==='WAVE_1'&&!d.failed;
    const result=step.apply(this,arguments);
    if(live&&h){
      if(h.hp<before){const hit=w.fx.find(e=>e[0]==='hit'&&e[1]===h.id&&e[6]>0),kb=w.fx.find(e=>e[0]==='kb'&&e[1]===h.id),dmg=hit&&hit[6],e=w.enemies.filter(e=>Sim.ENEMY[e.kind].dmg===dmg).sort((a,b)=>Math.hypot(a.x-h.x,a.z-h.z)-Math.hypot(b.x-h.x,b.z-h.z))[0];
        trace.push({type:'damage',t:w.time,attempt:d.attempt,ms:performance.now(),before,hp:h.hp,dmg,kind:e&&e.kind,heading:kb?Math.atan2(-kb[2],-kb[4])*180/Math.PI:e&&Math.atan2(e.x-h.x,e.z-h.z)*180/Math.PI,source:kb?'inverse knockback':'nearest matching enemy',x:h.x,y:h.y,z:h.z});}
      for(const e of w.fx)if(e[0]==='ek')trace.push({type:'kill',t:w.time,attempt:d.attempt,id:e[1],kind:Sim.EKINDS[e[2]]});
    }
    return result;
  };
}
const wait = (page,fn,arg,timeout=14000) => page.waitForFunction(fn,arg,{timeout});
const btn=(page,id,modal=false)=>page.click((modal?'#stModal':'#story')+' button[data-id="'+id+'"]');
async function snapshot(page) {return page.evaluate(()=>{const w=HANKY.world,h=w.players[0],d=HANKY.story,c=Render.cam;let hash=2166136261;for(const b of w.vox)hash=Math.imul(hash^b,16777619)>>>0;return {t:w.time,ms:performance.now(),step:d.step,stage:d.reb.stage,epoch:d.epoch,attempt:d.attempt,terrain:hash,stock:h.inv,hp:h.hp,gun:h.gun,ammo:h.ammo,score:h.score,deaths:h.deaths,kills:h.kills,worldScore:w.score,worldKills:w.kills,xyz:[h.x,h.y,h.z],camera:[c.yaw,c.pitch,c.dist],facts:{...d.facts},enc:d.enc.state,actors:w.enemies.length,buttons:d.view.modal?.buttons.map(b=>b.id)||d.view.buttons.map(b=>b.id)};});}
function sameSetup(a,b){return ['terrain','stock','gun','ammo','score','deaths','kills','worldScore','worldKills'].every(k=>a[k]===b[k])&&a.xyz.every((v,i)=>Math.abs(v-b.xyz[i])<.15)&&a.camera.every((v,i)=>Math.abs(v-b.camera[i])<.02)&&b.hp===100&&!b.actors;}
async function entry(page){
  await page.goto(URL); await wait(page,()=>window.HANKY&&HANKY.phase==='name');
  if(await page.evaluate(()=>Sound.on))await page.click('#bSound');
  await page.evaluate(installTrace); await page.click('#bSoloStory');await page.click('#bSolo');
  await wait(page,()=>HANKY.story&&HANKY.story.step==='MEET');await page.keyboard.press('Enter');
  for(const stage of ['warned','cage','wall','gap','adv']){
    await wait(page,()=>{const h=HANKY.world.players[0],g=HANKY.world.players[1];return g&&g.downT<=0&&g.protT<=0&&h.slamCd<=0;});
    await page.evaluate(()=>{const h=HANKY.world.players[0],g=HANKY.world.players[1];h.x=g.x;h.y=g.y;h.z=g.z-1.65;h.vx=h.vy=h.vz=0;Render.cam.yaw=Math.PI;Render.cam.pitch=.1;});
    await sleep(120);await page.keyboard.press('r');await wait(page,s=>HANKY.story.reb.stage===s,stage);
  }
  await wait(page,()=>HANKY.world.players[0].onGround);
  check(await page.evaluate(()=>HANKY.story.step==='PREPARE'&&HANKY.world.players[0].inv===45&&!HANKY.story.facts.shotKoGary),'assisted branch-entry fixture reaches advanced PREPARE with real slams');
}
async function start(page,ready=true){
  if(ready)await btn(page,'ready'); await wait(page,()=>HANKY.story.step==='COUNTDOWN');
  await btn(page,'now');await wait(page,()=>HANKY.story.step==='WAVE_1');
  const kinds=await page.evaluate(()=>HANKY.world.enemies.map(e=>e.kind).sort().join());
  check(kinds==='brute,flyer,hopper,hopper,walker,walker,walker,walker,walker','actual nine-enemy mixed roster');
}
async function fail(page){await wait(page,()=>HANKY.story.failed&&HANKY.story.view.modal,undefined,50000);await wait(page,()=>!document.querySelector('#stModal').hidden);check(await page.evaluate(()=>!HANKY.story.facts.chapterComplete&&HANKY.story.view.modal.buttons.map(b=>b.id).join()==='retry,rework,normalTutorial,menu'),'KO has retry, rework, normal exit and menu; no clear');}
async function drag(page,dx,dy){dx=Math.round(Math.max(-360,Math.min(360,dx)));dy=Math.round(Math.max(-235,Math.min(235,dy)));if(!dx&&!dy)return;await page.mouse.move(640,350);await page.mouse.down();if(Math.abs(dx)+Math.abs(dy)<5)await page.mouse.move(650,350);await page.mouse.move(640+dx,350+dy);await page.mouse.up();}
async function combat(page,tactic){
  const keys=new Set();async function move(to){for(const k of [...keys])if(!to.includes(k)){await page.keyboard.up(k);keys.delete(k);}for(const k of to)if(!keys.has(k)){await page.keyboard.down(k);keys.add(k);}}
  const begun=Date.now(); let loops=0;
  await page.keyboard.press('1');await page.keyboard.down('f');
  try{while(Date.now()-begun<90000){const plan=await page.evaluate(tactic=>{
      const w=HANKY.world,h=w.players[0],d=HANKY.story,c=Render.cam;if(d.failed||d.step==='RESULT')return {done:true,failed:d.failed,hp:h.hp,left:w.enemies.length};
      const dist=e=>Math.hypot(e.x-h.x,e.z-h.z),foes=w.enemies.slice().sort((a,b)=>dist(a)-dist(b));if(!foes.length)return {done:false,dx:0,dy:0,keys:[]};
      const e=foes.find(e=>{const a=[e.x-h.x,e.y+e.h*.5-h.y-Sim.MUZZLE,e.z-h.z],l=Math.hypot(...a);return !e.burrow&&!Sim.raycast(w,h.x,h.y+Sim.MUZZLE,h.z,...a.map(v=>v/l),Math.max(0,l-e.hw));})||foes[0];
      const D0=dist(e),lead=Math.min(.57,D0/55+.06),x=e.x+e.vx*lead,z=e.z+e.vz*lead,y=e.y+e.h*.5+e.vy*lead;
      const X=x-h.x,Z=z-h.z,D=Math.max(.9,Math.hypot(X,Z));let yaw,pitch=c.pitch;
      for(let i=0;i<3;i++){const off=.8*Math.max(0,Math.min(1,(1.1-pitch)/.5)),a=Math.asin(Math.min(.9,off/D));yaw=Math.atan2(-X,-Z)+a;pitch=Math.atan2(h.y+Sim.EYE-y,D*Math.cos(a));}
      pitch=Math.max(-.25,Math.min(1.35,pitch)); const delta=Math.atan2(Math.sin(yaw-c.yaw),Math.cos(yaw-c.yaw));
      let ks=[],best=-Infinity;
      if(tactic==='mobile' && dist(foes[0])<15){
        for(const [mx,mz,keys] of [[0,1,['w']],[0,-1,['s']],[1,0,['d']],[-1,0,['a']],[1,1,['d','w']],[-1,1,['a','w']],[1,-1,['d','s']],[-1,-1,['a','s']]]){
          const l=Math.hypot(mx,mz),dx=(Math.cos(yaw)*mx-Math.sin(yaw)*mz)/l,dz=(-Math.sin(yaw)*mx-Math.cos(yaw)*mz)/l,px=h.x+dx*4,pz=h.z+dz*4,py=Story.groundAt(Sim,w,px,pz);if(px<47||px>81||pz<61||pz>92||py>h.y+1.1)continue;
          const score=Math.min(...foes.map(e=>Math.hypot(px-e.x,pz-e.z)))-.03*Math.hypot(px-64.5,pz-77);if(score>best){best=score;ks=keys;}
        }
      }
      return {dx:-delta/.0062,dy:(pitch-c.pitch)/.0062,keys:ks,slam:D0<2.4&&Math.abs(e.y-h.y)<1.8&&h.slamCd<=0,jump:tactic==='mobile'&&dist(foes[0])<1.6&&h.onGround,done:false,hp:h.hp,left:foes.length};
    },tactic);if(plan.done)return plan;await drag(page,plan.dx,plan.dy);await move(plan.keys);if(plan.slam)await page.keyboard.press('r');if(plan.jump)await page.keyboard.press('Space');if(++loops%30===0)console.log('COMBAT '+tactic+' hp='+plan.hp+' left='+plan.left);await sleep(35);}
    return {timeout:true};
  }finally{await move([]);await page.keyboard.up('f');}
}
async function run(browser){
  const ctx=await browser.newContext({viewport:{width:1024,height:690},deviceScaleFactor:1}), page=await ctx.newPage(), errors=[], log=[];
  page.on('pageerror',e=>errors.push(e.message));const shot=tag=>page.screenshot({path:OUT+'advanced-'+tag+'.png'});
  try{
    if(process.env.EXIT_FIXTURE==='1'){
      await entry(page);await start(page);
      console.log('FIXTURE inject kills solely for result-button race (not real combat)');
      await page.evaluate(()=>{const w=HANKY.world;for(const e of w.enemies.slice())Sim.killEnemy(w,e,w.players[0].id);});
      await wait(page,()=>HANKY.story.step==='RESULT');await finish('fixture',process.env.EXIT_ROUTE!=='waves');return;
    }
    if(process.env.WIN_ONLY==='1'){
      await entry(page);await page.keyboard.press('5');await page.keyboard.press('r');await wait(page,()=>HANKY.world.players[0].inv===36);await page.keyboard.press('1');
      await page.keyboard.down('w');try{await wait(page,()=>HANKY.world.players[0].y>=42.8&&HANKY.world.players[0].onGround);}finally{await page.keyboard.up('w');}await wait(page,()=>Math.abs(HANKY.world.players[0].vz)<.1);
      log.push({tag:'fort-top',state:await snapshot(page)});await shot('fort-top');await start(page);await finish('fort',true);check(!errors.length,'no page errors');return;
    }
    await entry(page);await start(page);await shot('spawn');await fail(page);log.push({tag:'idle-ko',state:await snapshot(page)});await shot('ko');
    const t0=Date.now();await btn(page,'normalTutorial',true);await wait(page,()=>HANKY.story.reb.stage==='done'&&HANKY.story.step==='PREPARE');const normal=await snapshot(page);log.push({tag:'leave',latencyMs:Date.now()-t0,state:normal,trace:await page.evaluate(()=>window.__advancedTrace)});
    check(normal.stock===30&&normal.actors===0&&normal.enc==='IDLE'&&normal.facts.skipped&&!normal.facts.shotKoGary&&!normal.facts.chapterComplete,'visible LEAVE returns to normal preparation, not a reward or penalty');await shot('normal-prep');
    await entry(page);await page.keyboard.press('3');await page.keyboard.press('r');await wait(page,()=>HANKY.world.players[0].inv===36);await page.keyboard.press('1');
    const saved=await snapshot(page);log.push({tag:'fort-saved',state:saved});await shot('fort');await start(page);
    /* Real fire breaks the player's own wall; leave the wave to defeat us. */
    await page.keyboard.down('f');await sleep(1300);await page.keyboard.up('f');await fail(page);const ruined=await snapshot(page);log.push({tag:'fort-ko',state:ruined});check(ruined.terrain!==saved.terrain,'failed fort terrain actually changed');
    let t=Date.now();await btn(page,'retry',true);await wait(page,()=>HANKY.story.step==='COUNTDOWN'&&!HANKY.story.failed);const retried=await snapshot(page);log.push({tag:'retry',latencyMs:Date.now()-t,state:retried});check(sameSetup(saved,retried),'RETRY restores fort, stock, gun/ammo, score, position, camera and health');await shot('retry');
    await start(page,false);
    /* The restored fort really does protect a stationary player. Leave it
       using normal movement to deliberately exercise a second defeat. */
    await page.keyboard.down('d');await sleep(700);await page.keyboard.up('d');await page.keyboard.down('w');await sleep(800);await page.keyboard.up('w');
    await fail(page);t=Date.now();await btn(page,'rework',true);await wait(page,()=>HANKY.story.step==='PREPARE'&&!HANKY.story.failed);const rework=await snapshot(page);log.push({tag:'rework',latencyMs:Date.now()-t,state:rework});check(sameSetup(saved,rework)&&!rework.facts.checkpoint&&!rework.facts.readyPressed,'REWORK restores saved setup and permits untimed preparation');
    await page.keyboard.down('d');await sleep(500);await page.keyboard.up('d');await wait(page,()=>Math.abs(HANKY.world.players[0].vx)<.1);await page.keyboard.press('5');await page.keyboard.press('r');await wait(page,()=>HANKY.world.players[0].inv<36);await page.keyboard.press('1');const revised=await snapshot(page);log.push({tag:'revised',state:revised});check(revised.terrain!==rework.terrain&&revised.stock<rework.stock,'reworked real defence changes terrain/stock');await shot('reworked');
    if(process.env.PROBE_ONLY==='1'){await btn(page,'normalTutorial');await wait(page,()=>HANKY.story.reb.stage==='done');check((await snapshot(page)).stock===30,'leave from reworked preparation restores normal stock');return;}
    await start(page);await finish('mobile', false);
    check(!errors.length,'no page errors');
  }finally{try{log.push({tag:'last-trace',trace:await page.evaluate(()=>window.__advancedTrace),errors});fs.writeFileSync(OUT+'advanced-trace.json',JSON.stringify(log,null,2));}finally{await ctx.close();}}
  async function finish(tactic,next){
    const result=tactic==='fixture'?{done:true,failed:false,injected:true}:await combat(page,tactic);log.push({tag:tactic+'-result',result,state:await snapshot(page)});check(result.done&&!result.failed&&await page.evaluate(()=>HANKY.story.step==='RESULT'&&HANKY.story.reb.outcome==='won'&&HANKY.story.facts.chapterComplete&&HANKY.story.enc.resolved.length===9),(tactic==='fixture'?'injected result fixture reaches result':'real-input '+tactic+' shooting earns advanced result'));
    await page.keyboard.press('Enter');await wait(page,()=>!document.querySelector('#stModal').hidden&&document.querySelector('#stmTitle').innerText.includes('FAILED SUCCESSFULLY'));await shot('result');
    check(await page.evaluate(()=>{const p=JSON.parse(localStorage.getItem(Story.PROGRESS_KEY));return p.completedChapterIds.includes('C01')&&!!document.querySelector('#stModal button[data-id="next"]')&&!!document.querySelector('#stModal button[data-id="waves"]');}),'advanced result saves C01 and offers both continuation paths');
    if(next){if(process.env.EXIT_KEY==='1')await page.keyboard.press('Enter');else await btn(page,'next',true);await sleep(200);const destination=await page.evaluate(()=>({chapter:HANKY.story&&HANKY.story.chapter,step:HANKY.story&&HANKY.story.step,phase:HANKY.phase}));log.push({tag:'next-destination',destination});console.log('NEXT '+JSON.stringify(destination));await wait(page,()=>HANKY.story&&HANKY.story.chapter==='C02');check(await page.evaluate(()=>HANKY.story.chapter==='C02'&&HANKY.world.mode==='story'),'CONTINUE STORY reaches chapter 02');await shot('chapter02');}
    else{
      await page.evaluate(()=>{window.__wonWorld=HANKY.world;window.__wonRoster=HANKY.story.enc.roster.slice();});
      await btn(page,'waves',true);await wait(page,()=>!HANKY.story&&HANKY.world.mode==='coop'&&HANKY.world.wave===1&&HANKY.world.waveT>0);
      const handoff=await page.evaluate(()=>({sameWorld:HANKY.world===window.__wonWorld,players:HANKY.world.players.length,wave:HANKY.world.wave,waveT:HANKY.world.waveT,oldRoster:window.__wonRoster,actors:HANKY.world.enemies.map(e=>({id:e.id,kind:e.kind,hidden:e.hidden}))}));log.push({tag:'waves-destination',handoff});
      check(handoff.sameWorld&&handoff.players===1&&handoff.actors.every(e=>e.kind==='mole'&&!handoff.oldRoster.includes(e.id)),'CONTINUE SURVIVING uses same arena and wave-2 break, no orphan roster; new buried moles allowed');await shot('waves');
    }
  }
}
(async()=>{const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{await run(browser);}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
