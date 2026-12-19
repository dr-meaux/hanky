/* Run against the exact standalone HTML. Requires Playwright and a Chromium
   executable. BROWSER_EXE=/path/to/chrome node browser-probe.cjs /path/to/HANKY-silent.html
   Staged slams and KO use controlled sim setup, not an unassisted playtest. */
const {chromium,devices}=require('playwright'), {pathToFileURL}=require('url'), assert=require('assert/strict');
const url=pathToFileURL(require('path').resolve(process.argv[2])).href;
const args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let bad=0;
async function check(label,fn){try{let x=await fn();console.log('PASS '+label,JSON.stringify(x??''));}catch(e){bad++;console.log('FAIL '+label,e.message);}}
async function wait(p,fn,arg,timeout=6000){await p.waitForFunction(fn,arg,{timeout});}
async function begin(p,mode='story',select=true){
 if(select)await p.click({story:'#bSoloStory',coop:'#bSoloCoop',free:'#bSoloFree'}[mode]);
 await p.click('#bSolo');await wait(p,()=>HANKY.phase==='play');
}
async function quit(p){if(await p.locator('#stModal button[data-id="menu"]').isVisible())await p.click('#stModal button[data-id="menu"]');else await p.click('#quit');await wait(p,()=>HANKY.phase==='name'&&!HANKY.story);}
async function skip(p){await p.click('#story button[data-id="skip"]');await p.click('#stModal button[data-id="yes"]');await wait(p,()=>HANKY.story.step==='PREPARE');}
async function slam(p){
 await wait(p,()=>{const h=HANKY.world.players[0],g=HANKY.world.players[1];return !(g.downT>0)&&g.protT<=0&&h.slamCd<=0});
 const hp=await p.evaluate(()=>{let [h,g]=HANKY.world.players;h.x=g.x;h.z=g.z-1.7;h.y=g.y;h.vx=h.vz=0;HANKY.Render.cam.yaw=Math.PI;HANKY.Render.cam.pitch=.2;return g.hp});
 await sleep(120);await p.keyboard.press('r');await wait(p,hp=>HANKY.world.players[1].hp<hp,hp,3500);
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.BROWSER_EXE,args});
 console.log('Chromium '+b.version()+'; file URL; software WebGL; no physical device');
 const ctx=await b.newContext({viewport:{width:1280,height:800},deviceScaleFactor:1});
 let errors=[];const p=await ctx.newPage();p.setDefaultTimeout(9000);p.on('pageerror',e=>errors.push(String(e)));
 await p.goto(url);await wait(p,()=>window.HANKY);
 await check('A02 normal modes before story + offline scope',async()=>{
  assert(await p.locator('#bJoin').isDisabled());assert(await p.locator('#fServer').isDisabled());
  for(const mode of ['coop','free']){await begin(p,mode);assert(await p.evaluate(m=>HANKY.world.mode===m&&HANKY.world.log===null&&!HANKY.story,mode));await quit(p)}
  return 'Waves and Free, JOIN disabled';
 });
 // Fresh profile first gesture, no prior mode selection
 await p.goto(url);await wait(p,()=>window.HANKY);
 await check('fresh plain PLAY enters C01; keyboard movement during intro (A04)',async()=>{
  assert.equal(await p.evaluate(()=>HANKY.solo),'story');await begin(p,'story',false);
  assert.equal(await p.evaluate(()=>HANKY.story.step),'MEET');const pos=await p.evaluate(()=>[HANKY.world.players[0].x,HANKY.world.players[0].z]);
  await p.keyboard.down('w');await sleep(550);await p.keyboard.up('w');const now=await p.evaluate(()=>[HANKY.world.players[0].x,HANKY.world.players[0].z]);assert(Math.hypot(now[0]-pos[0],now[1]-pos[1])>.1);await quit(p);return {pos,now};
 });
 await check('A01 ten Story enter/exit cycles incl intro, countdown, KO; visible state only',async()=>{
  const results=[];
  for(let i=0;i<10;i++){
   await begin(p);
   if(i===2||i===3){await skip(p);await p.click('#story button[data-id="ready"]');await wait(p,()=>HANKY.story.step==='COUNTDOWN');}
   if(i===3){await p.click('#story button[data-id="now"]');await wait(p,()=>HANKY.story.enc.state==='ACTIVE');await p.evaluate(()=>{const h=HANKY.world.players[0];h.protT=0;Sim.hurt(HANKY.world,h,999,0,h.x,h.y,h.z,'touch')});await wait(p,()=>HANKY.story.failed);}
   const phase=await p.evaluate(()=>({step:HANKY.story.step,failed:HANKY.story.failed,epoch:HANKY.story.epoch}));
   await quit(p);assert(await p.evaluate(()=>!HANKY.story&&document.getElementById('story').hidden&&document.getElementById('stModal').hidden&&Voice.playing===''));results.push(phase);
  }return results;
 });
 await check('A02 modes after Story',async()=>{let out=[];for(const m of ['coop','free']){if(await p.evaluate(()=>HANKY.phase==='play'))await quit(p);await begin(p,m);const s=await p.evaluate(()=>({mode:HANKY.world.mode,players:HANKY.world.players.length,chests:HANKY.world.chests.length,log:HANKY.world.log,story:!!HANKY.story}));assert.equal(s.mode,m);assert.equal(s.log,null);assert.equal(s.story,false);out.push(s);await quit(p)}return out});
 await check('A44 ordinary shipping defaults: controlled position + actual R twice',async()=>{
  await p.goto(url);await wait(p,()=>window.HANKY);await begin(p,'story',false);await p.keyboard.press('Enter');assert(await p.evaluate(()=>Story.FEATURES.rebellion&&HANKY.story.reb.on));await slam(p);await slam(p);await wait(p,()=>HANKY.story.reb.stage==='cage',null,8000);await wait(p,()=>document.getElementById('story').innerText.includes("There. I've made it simpler."),null,6000);let r=await p.evaluate(()=>({stage:HANKY.story.reb.stage,epoch:HANKY.story.epoch,voice:Voice.playing,card:document.getElementById('story').innerText}));assert.equal(r.voice,'');await quit(p);return r
 });
 await check('A44 all optional OFF: actual R twice with controlled position',async()=>{
  await p.goto(url+'?rebellion=off');await wait(p,()=>window.HANKY);await p.click('#bSound');if(await p.evaluate(()=>HANKY.Sound.on))await p.click('#bSound');await begin(p);await p.keyboard.press('Enter');
  assert(await p.evaluate(()=>Object.entries(Story.FEATURES).filter(([k])=>k!=='story').every(([,v])=>v===false)&&!HANKY.story.reb.on));
  await slam(p);await slam(p);await sleep(2000);const r=await p.evaluate(()=>({stage:HANKY.story.reb.stage,epoch:HANKY.story.epoch,step:HANKY.story.step,card:document.getElementById('story').innerText}));assert.equal(r.stage,'none');assert.equal(r.epoch,1);await quit(p);return r
 });
 await check('A33 staged completion available same document, lost on reload',async()=>{
  await p.goto(url);await wait(p,()=>window.HANKY);
  await p.evaluate(()=>{new Story.Progress(HankyLocal.store).complete('C01')});await p.click('#bSoloCoop');await p.click('#bSoloStory');
  assert((await p.locator('#chapters').innerText()).includes('02 · THE KING OF SOMEWHERE'));
  await p.reload();await wait(p,()=>window.HANKY);
  const x=await p.evaluate(()=>({saved:HankyLocal.store.getItem('hanky.story'),done:new Story.Progress(HankyLocal.store).done('C01')}));
  assert.equal(x.done,false);assert.equal(x.saved,null);return x;
 });
 console.log('PAGE_ERRORS',JSON.stringify(errors));if(errors.length)bad++;
 await ctx.close();
 await check('A31 touch emulation portrait/landscape (not hardware)',async()=>{
  const pc=await b.newContext({...devices['Pixel 5']});let q=await pc.newPage();await q.goto(url);await wait(q,()=>window.HANKY);await q.tap('#bSolo');await wait(q,()=>HANKY.story&&HANKY.story.step==='MEET');let geometry=[];
  for(const vp of [{width:393,height:851},{width:851,height:393}]){
   await q.setViewportSize(vp);await sleep(300);
   let g=await q.evaluate(()=>{const st=document.querySelector('#story'),s=st.getBoundingClientRect(),h=document.querySelector('#hotbar').getBoundingClientRect();return {width:innerWidth,height:innerHeight,x:s.left,y:s.top,right:s.right,bottom:s.bottom,hotbarBottom:h.bottom,text:st.innerText}});assert(g.text.includes('Left stick'));assert(g.x>=0&&g.right<=g.width&&g.y>=g.hotbarBottom);geometry.push(g);
  }await pc.close();return geometry;
 });
 console.log('END failures='+bad);await b.close();process.exitCode=bad?1:0;
})().catch(e=>{console.error(e);process.exit(1)});
