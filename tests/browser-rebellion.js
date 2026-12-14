/* D02 in a real browser: chapter 01's branch with ?rebellion=on, played
   with real keys. The warning on the first slam, the swap asked for on the
   second; with no scene built yet (D03 builds the cage) the yard stays and
   the card says so. Then a stand-in scene registered from the test, to try
   the loader for real: the swap in place, the camera on Gary, RESET STAGE,
   RETURN TO PRACTICE, and the shot knockout in a scene ("Finally." and back
   to the yard). Last, without the switch: none of it.

   Not part of `npm test`: it needs a running server and Playwright.
     HANKY_URL=http://localhost:8080/ node tests/browser-rebellion.js
   OUT= for where the screenshots go. */
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const OUT = (process.env.OUT || require('os').tmpdir()) + '/';
const URL = process.env.HANKY_URL || 'http://localhost:8080/';
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function until(page, fn, arg, ms) {
  const t0 = Date.now();
  while (Date.now() - t0 < (ms || 8000)) { if (await page.evaluate(fn, arg)) return true; await sleep(40); }
  return false;
}
const card = page => page.evaluate(() => document.getElementById('story').innerText);
const reb = page => page.evaluate(() => HANKY.story.reb);
const btns = page => page.evaluate(() => [...document.querySelectorAll('#story button')].map(b => b.dataset.id).join());

/* stand next to Gary, facing him, and press R: a real slam */
async function slam(page) {
  await until(page, () => { const g = HANKY.world.players[1]; return !(g.downT > 0) && g.protT <= 0 && HANKY.world.players[0].slamCd <= 0; }, null, 6000);
  await page.evaluate(() => {
    const w = HANKY.world, h = w.players[0], g = w.players[1];
    h.x = g.x; h.z = g.z - 1.7; h.y = g.y; h.vx = h.vz = 0;
    HANKY.Render.cam.yaw = Math.PI; HANKY.Render.cam.pitch = 0.2;
  });
  await sleep(120);
  const hp = await page.evaluate(() => HANKY.world.players[1].hp);
  await page.keyboard.press('r');
  return until(page, hp => HANKY.world.players[1].hp < hp, hp, 1500);
}
/* hold F with the crosshair on Gary until he is down */
async function shootDown(page) {
  await page.keyboard.down('f');
  const t0 = Date.now();
  let down = false;
  while (Date.now() - t0 < 8000 && !down) {
    down = await page.evaluate(() => {
      const w = HANKY.world, h = w.players[0], g = w.players[1];
      if (g.downT > 0) return true;
      HANKY.Render.pointAt(h, g.x, g.y + 0.8, g.z);
      return false;
    });
    await sleep(50);
  }
  await page.keyboard.up('f');
  return down;
}
const said = (page, id) => page.evaluate(id => HANKY.story.talk.heard.indexOf(id) >= 0, id);

/* a stand-in for the cage, until D03 builds it: Gary moved, one pillar */
const STANDIN = () => {
  Rebellion.STAGES.cage = {
    hanky: { x: 64.5, y: 37, z: 41.5, yaw: 0 }, gary: { x: 61.5, y: 37, z: 50.5 }, stock: 30,
    blocks(S, vox) { for (let y = 37; y < 40; y++) vox[S.idx(69, y, 46)] = S.BRICK; }
  };
  /* how long the swap takes, measured where it happens */
  const load = Rebellion.load;
  window.__swaps = [];
  Rebellion.load = function () {
    const t = performance.now(), r = load.apply(this, arguments);
    window.__swaps.push({ load: performance.now() - t, mesh: 0 });
    return r;
  };
  const sw = Render.setWorld;
  Render.setWorld = function () { const t = performance.now(), r = sw.apply(this, arguments); if (window.__swaps.length) window.__swaps[window.__swaps.length - 1].mesh = performance.now() - t; return r; };
};

async function startStory(page, url) {
  await page.goto(url);
  await page.waitForFunction(() => window.HANKY && document.getElementById('bSoloStory'));
  await page.click('#bSoloStory');
  await page.click('#bSolo');
  await until(page, () => HANKY.phase === 'play' && HANKY.story && HANKY.story.step === 'MEET');
  await page.keyboard.press('Enter');                 /* SKIP INTRO */
}
async function replay(page) {
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await until(page, () => HANKY.phase === 'name', null, 2000);
  await page.click('#bSolo');
  await until(page, () => HANKY.phase === 'play' && HANKY.story && HANKY.story.step === 'MEET');
  await page.keyboard.press('Enter');
}

(async () => {
  const browser = await chromium.launch({ args: ARGS });
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

  /* ---- the switch: TEST VERSIONS, chapter 01 ---- */
  await page.goto(URL + '?rebellion=on');
  await page.waitForFunction(() => window.HANKY && document.getElementById('bSoloStory'));
  ok(await page.evaluate(() => Story.FEATURES.rebellion === true && !document.getElementById('tests').hidden &&
     document.querySelector('#tests button[data-test="rebellion=on"]').classList.contains('sel')), 'TEST VERSIONS: CHAPTER 01 REBELLION, picked, the switch on');
  await startStory(page, URL + '?rebellion=on');
  ok(await page.evaluate(() => HANKY.story.reb.on && HANKY.story.reb.stage === 'none'), 'chapter 01, the branch on and not begun');

  /* ---- slam one: the warning ---- */
  const seen = new Set();
  const watch = setInterval(async () => { try { seen.add(await card(page)); } catch (e) {} }, 60);
  ok(await slam(page), 'R: a real slam on Gary');
  ok(await until(page, () => document.getElementById('story').innerText.includes('Shoot, Hanky. Not hit.'), null, 2500), 'NARRATOR "Shoot, Hanky. Not hit."');
  let r = await reb(page);
  ok(r.stage === 'warned' && !r.detour, 'warned; still the yard');
  ok((await card(page)).includes('KNOCK OUT GARY') && (await btns(page)).includes('skip'), 'the card: KNOCK OUT GARY, SKIP PRACTICE as ever');
  await page.screenshot({ path: OUT + 'rb-warning.png' });

  /* ---- slam two: the swap asked for, and no scene to swap to yet ---- */
  ok(await slam(page), 'R again, past the cooldown');
  ok(await until(page, () => document.getElementById('story').innerText.includes('Right. I can fix this.'), null, 2500), 'NARRATOR "Right. I can fix this."');
  const pos = await page.evaluate(() => { const h = HANKY.world.players[0]; return [h.x, h.z]; });
  ok(await until(page, () => document.getElementById('story').innerText.includes('That scene could not be built. Back to the practice.'), null, 4500),
     'no cage yet (D03): "That scene could not be built. Back to the practice."');
  r = await reb(page);
  ok(r.stage === 'done' && r.outcome === 'error' && !r.detour, 'the branch over for this run');
  ok(await page.evaluate(p => { const h = HANKY.world.players[0]; return Math.hypot(h.x - p[0], h.z - p[1]) < 0.5; }, pos), 'the yard untouched, Hanky where he stood');
  clearInterval(watch);
  ok(![...seen].some(t => t.includes('Personal space.')), 'never "Personal space." over the warning');
  ok(await shootDown(page), 'and holding F still knocks Gary out');
  ok(await until(page, () => HANKY.story.step === 'TERRAIN', null, 2000), 'the shot and the slam both done: on to the terrain');

  /* ---- a stand-in scene: the loader for real ---- */
  await page.evaluate(STANDIN);
  await replay(page);
  ok(await page.evaluate(() => HANKY.story.epoch === 1 && HANKY.story.reb.stage === 'none'), 'replay: a fresh run, the branch open again');
  await slam(page);
  await until(page, () => HANKY.story.reb.stage === 'warned', null, 2000);
  await slam(page);
  const t0 = Date.now();
  ok(await until(page, () => HANKY.story.reb.stage === 'cage', null, 4500), 'the second slam: into the stand-in scene (' + (Date.now() - t0) + ' ms)');
  const sw = await page.evaluate(() => window.__swaps[0]);
  ok(sw && sw.load + sw.mesh < 150, 'the swap: ' + sw.load.toFixed(1) + ' ms to build, ' + sw.mesh.toFixed(1) + ' ms to mesh');
  let at = await page.evaluate(() => {
    const w = HANKY.world, h = w.players[0], g = w.players[1];
    return { h: [h.x, h.y, h.z, h.hp, h.inv], g: [g.x, g.y, g.z, g.hp], pillar: Sim.voxAt(w, 69, 38, 46), bullets: w.bullets.length, epoch: HANKY.story.epoch };
  });
  ok(at.h.join() === '64.5,37,41.5,100,30' && at.g.join() === '61.5,37,50.5,100', 'everybody where the scene says, whole: Hanky ' + at.h.join() + ', Gary ' + at.g.join());
  ok(at.pillar === 8 && at.bullets === 0 && at.epoch === 2, 'its blocks built, nothing loose, a new epoch');
  ok(await page.evaluate(() => { const a = HANKY.Render.aim(), g = HANKY.world.players[1]; return Sim.segBox(a.ox, a.oy, a.oz, a.dx, a.dy, a.dz, 40, g, 0) >= 0; }),
     'the camera turned to Gary: the crosshair is on him');
  let b = await btns(page);
  ok(b.includes('returnPractice') && b.includes('resetStage') && !b.includes('skip'), 'RETURN TO PRACTICE and RESET STAGE on the card; no SKIP');
  ok((await card(page)).includes('KNOCK OUT GARY'), 'the goal is still the ordinary one: KNOCK OUT GARY');
  await page.screenshot({ path: OUT + 'rb-standin.png' });

  /* ---- RESET STAGE ---- */
  await page.evaluate(() => { const w = HANKY.world; Sim.setVoxel(w, 69, 38, 46, Sim.AIR); const h = w.players[0]; h.x = 58.5; h.z = 38.5; h.inv = 3; });
  await page.click('#story button[data-id="resetStage"]');
  ok(await until(page, () => HANKY.story.epoch === 3, null, 1500), 'RESET STAGE: built again, another epoch');
  at = await page.evaluate(() => { const w = HANKY.world, h = w.players[0]; return { h: [h.x, h.z, h.inv], pillar: Sim.voxAt(w, 69, 38, 46), stage: HANKY.story.reb.stage }; });
  ok(at.pillar === 8 && at.h.join() === '64.5,41.5,30' && at.stage === 'cage', 'the block back, Hanky on his mark with his blocks, the same scene');

  /* ---- RETURN TO PRACTICE ---- */
  await page.click('#story button[data-id="returnPractice"]');
  ok(await until(page, () => HANKY.story.reb.stage === 'done', null, 1500), 'RETURN TO PRACTICE: back');
  at = await page.evaluate(() => { const w = HANKY.world, g = w.players[1]; return { g: [g.x, g.z], pillar: Sim.voxAt(w, 69, 38, 46), r: HANKY.story.reb, step: HANKY.story.step }; });
  ok(at.pillar === 0 && at.g.join() === '64.5,52.5' && !at.r.detour && at.r.outcome === 'returned', 'the yard as it was, Gary on his own mark');
  b = await btns(page);
  ok(at.step === 'SHOOT' && (await card(page)).includes('KNOCK OUT GARY') && b.includes('skip') && !b.includes('returnPractice'), 'the ordinary practice: KNOCK OUT GARY, SKIP PRACTICE');
  await slam(page); await slam(page);
  await sleep(3500);
  ok(await page.evaluate(() => HANKY.story.reb.stage === 'done' && !HANKY.story.reb.detour && HANKY.story.talk.log.filter(e => e.name === 'RB_N02' && e.type === 'start').length === 1),
     'two more slams: no way back into it this run');
  await page.screenshot({ path: OUT + 'rb-returned.png' });

  /* ---- the shot in a scene: "Finally.", the yard, the greeting ---- */
  await replay(page);
  await slam(page);
  await until(page, () => HANKY.story.reb.stage === 'warned', null, 2000);
  await slam(page);
  ok(await until(page, () => HANKY.story.reb.stage === 'cage', null, 4500), 'replay: into the stand-in scene again');
  ok(await shootDown(page), 'hold F on Gary in the scene: knocked out');
  ok(await until(page, () => document.getElementById('story').innerText.includes('Finally.'), null, 2500), 'NARRATOR "Finally."');
  ok(await until(page, () => HANKY.story.reb.stage === 'done', null, 4000), 'then the yard');
  at = await page.evaluate(() => ({ r: HANKY.story.reb, step: HANKY.story.step, f: HANKY.story.facts }));
  ok(at.r.outcome === 'shot' && at.f.shotKoGary && at.f.slamHitGary && !at.f.reachedClearing, 'the shot and the slam count, nothing else');
  ok(at.step === 'TERRAIN', 'on to the terrain');
  ok(await until(page, () => document.getElementById('story').innerText.includes('Hello again.'), null, 5000), 'and GARY "Hello again." once he is up, in the yard');
  ok(await page.evaluate(() => { const g = HANKY.world.players[1]; return Math.hypot(g.x - 64.5, g.z - 52.5) < 4.5; }), 'back near his yard mark, not the scene\'s');

  /* ---- without the switch: none of it ---- */
  await startStory(page, URL);
  ok(await page.evaluate(() => Story.FEATURES.rebellion === false && !HANKY.story.reb.on), 'no ?rebellion: the switch off');
  /* "Personal space." is optional (P3): over who Gary is, it gives way, as it always has */
  await until(page, () => !HANKY.story.talk.playing, null, 15000);
  await slam(page);
  ok(await until(page, () => document.getElementById('story').innerText.includes('Personal space.'), null, 3000), 'a slam first: "Personal space.", as it always was');
  await slam(page);
  await sleep(3500);
  ok(await page.evaluate(() => HANKY.story.reb.stage === 'none' && !HANKY.story.talk.log.some(e => /^RB_/.test(e.name))), 'a second: nothing of the branch');

  ok(!errors.length, 'no errors on the page' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
