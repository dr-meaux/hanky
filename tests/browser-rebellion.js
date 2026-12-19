/* D02–D04 in a real browser: chapter 01's branch with ?rebellion=on,
   played with real keys and, on a phone, real touches. The warning on the
   first slam; the cage on the second, built in place with the camera on
   Gary through its slit. Holding fire from there knocks him out
   ("Finally.", back to the yard). Out of the cage by a slam ("That wasn't
   the idea.") or by shooting it ("That was not the part you were supposed
   to shoot."); a slam on Gary from outside brings up the wall.
   Fire through it here. browser-wall.js plays the tunnel route. RESET
   STAGE, RETURN TO PRACTICE, the phone. Last, without the switch: none of
   it. The test moves Hanky next to Gary for the slams on him; everything
   else is keys and touches.

   Not part of `npm test`: it needs a running server and Playwright.
     HANKY_URL=http://localhost:8080/ node tests/browser-rebellion.js
   OUT= for where the screenshots go. */
const { chromium, devices } = require(process.env.PLAYWRIGHT || 'playwright');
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

/* how long a swap takes, measured where it happens */
const TIMER = () => {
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
/* the cage's blocks, counted */
const CAGE = () => { const C = Rebellion.CAGE.shell, w = HANKY.world; let n = 0;
  for (let y = C.y0; y < C.y1; y++) for (let z = C.z0; z < C.z1; z++) for (let x = C.x0; x < C.x1; x++) if (Sim.voxAt(w, x, y, z) === 8) n++; return n; };
const INSIDE = () => { const I = Rebellion.CAGE.inside, h = HANKY.world.players[0]; return h.x > I.x0 && h.x < I.x1 && h.z > I.z0 && h.z < I.z1; };
/* hold a key for a while */
async function hold(page, key, ms) { await page.keyboard.down(key); await sleep(ms); await page.keyboard.up(key); }
/* the two slams that bring the cage */
async function intoCage(page) {
  await slam(page);
  await until(page, () => HANKY.story.reb.stage === 'warned', null, 2000);
  await slam(page);
  return until(page, () => HANKY.story.reb.stage === 'cage', null, 5000);
}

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
  /* A voice may be installed. Even enumeration would make this path
     dependent on the device. Count every contact with the provider. */
  function speechProbe(local) {
    window.__speech = [];
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: function () { __speech.push('new'); } });
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
      getVoices() { __speech.push('voices'); return local ? [{ lang: 'en-GB', localService: true }] : []; },
      speak() { __speech.push('speak'); },
      cancel() { __speech.push('cancel'); }
    } });
  }
  for (const [local, muted] of [[false, false], [true, false], [true, true]]) {
    const normal = await browser.newPage();
    await normal.addInitScript(speechProbe, local);
    if (muted) await normal.addInitScript(() => localStorage.setItem('bb.sound', 'off'));
    await startStory(normal, URL);
    ok(await intoCage(normal), 'ordinary Story: two slams reach the cage, local voice=' + local + ', muted=' + muted);
    ok(await until(normal, () => document.getElementById('story').innerText.includes("There. I've made it simpler."), null, 5000),
      'ordinary Story: RB_N03 is readable');
    ok(await normal.evaluate(() => !Voice.playing && !Music.playing), 'the cage caption has no audio or theme');
    ok(await until(normal, () => HANKY.story.talk.heard.includes('RB_N03'), null, 6000), 'the caption finishes in silence');
    await normal.click('#quit');
    ok(await normal.evaluate(() => __speech.length === 0), 'zero speech calls through exit, local voice=' + local);
    await normal.close();
  }
  await page.addInitScript(speechProbe, true);
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

  /* ---- the switch: TEST VERSIONS, chapter 01 ---- */
  await page.goto(URL + '?rebellion=on');
  await page.waitForFunction(() => window.HANKY && document.getElementById('bSoloStory'));
  ok(await page.evaluate(() => Story.FEATURES.rebellion === true && !document.getElementById('tests').hidden &&
     document.querySelector('#tests button[data-test="rebellion=on"]').classList.contains('sel')), 'TEST VERSIONS: CHAPTER 01 REBELLION, picked, the switch on');
  await startStory(page, URL + '?rebellion=on');
  ok(await page.evaluate(() => HANKY.story.reb.on && HANKY.story.reb.stage === 'none'), 'chapter 01, the branch on and not begun');
  await page.evaluate(TIMER);

  /* ---- slam one: the warning ---- */
  const seen = new Set();
  const watch = setInterval(async () => { try { seen.add(await card(page)); } catch (e) {} }, 60);
  ok(await slam(page), 'R: a real slam on Gary');
  ok(await until(page, () => document.getElementById('story').innerText.includes('Shoot, Hanky. Not hit.'), null, 2500), 'NARRATOR "Shoot, Hanky. Not hit."');
  let r = await reb(page);
  ok(r.stage === 'warned' && !r.detour, 'warned; still the yard');
  ok((await card(page)).includes('KNOCK OUT GARY') && (await btns(page)).includes('skip'), 'the card: KNOCK OUT GARY, SKIP PRACTICE as ever');
  await page.screenshot({ path: OUT + 'rb-warning.png' });

  /* ---- slam two: the cage ---- */
  ok(await slam(page), 'R again, past the cooldown');
  const t0 = Date.now();
  ok(await until(page, () => document.getElementById('story').innerText.includes('Right. I can fix this.'), null, 2500), 'NARRATOR "Right. I can fix this."');
  ok(await until(page, () => HANKY.story.reb.stage === 'cage', null, 2000) && Date.now() - t0 < 1600, 'then the cage, ' + (Date.now() - t0) + ' ms after the slam landed');
  ok(await page.evaluate(() => document.getElementById('story').innerText.includes('Right. I can fix this.') && HANKY.story.reb.parting === 'RB_N02'),
     'the line goes on over the cage');
  clearInterval(watch);
  ok(![...seen].some(t => t.includes('Personal space.')), 'never "Personal space." over the warning');
  ok(await until(page, () => document.getElementById('story').innerText.includes("There. I've made it simpler."), null, 2500), 'NARRATOR "There. I\'ve made it simpler."');
  ok(await page.evaluate(() => !Voice.playing && !__speech.length), 'shortcut: caption only, no device speech');
  await page.keyboard.press('m');
  ok(await page.evaluate(() => !__speech.length && HANKY.story.talk.line === 'RB_N03'), 'mute leaves the cage caption intact');
  await page.keyboard.press('m');
  const sw = await page.evaluate(() => window.__swaps[0]);
  ok(sw && sw.load + sw.mesh < 150, 'the swap: ' + sw.load.toFixed(1) + ' ms to build, ' + sw.mesh.toFixed(1) + ' ms to mesh');
  let at = await page.evaluate(() => {
    const w = HANKY.world, h = w.players[0], g = w.players[1];
    return { h: [h.x, h.y, h.z, h.hp, h.inv], g: [g.x, g.y, g.z, g.hp], bullets: w.bullets.length, epoch: HANKY.story.epoch };
  });
  ok(at.h.join() === '64.5,37,41.5,100,30' && at.g.join() === '64.5,38,52.5,100', 'Hanky on his mark in the cage, Gary on his slab, both whole: ' + at.h.join() + ' / ' + at.g.join());
  ok(await page.evaluate(CAGE) === 187 && at.bullets === 0 && at.epoch === 2, 'the cage stands (187 blocks), nothing loose, a new epoch');
  ok(await page.evaluate(() => { const a = HANKY.Render.aim(), g = HANKY.world.players[1]; return Sim.segBox(a.ox, a.oy, a.oz, a.dx, a.dy, a.dz, 40, g, 0) >= 0 && !Sim.raycast(HANKY.world, a.ox, a.oy, a.oz, a.dx, a.dy, a.dz, Sim.segBox(a.ox, a.oy, a.oz, a.dx, a.dy, a.dz, 40, g, 0)); }),
     'the crosshair is on Gary, through the slit: nothing of the cage in the way');
  ok(await page.evaluate(() => { const c = HANKY.Render.cam, g = HANKY.world.players[1]; const dx = g.x - c.ex, dy = g.y + 1.2 - c.ey, dz = g.z - c.ez, l = Math.hypot(dx, dy, dz); return !Sim.raycast(HANKY.world, c.ex, c.ey, c.ez, dx / l, dy / l, dz / l, l - 0.4); }),
     'and the camera sees him: from where it is, the slit is open to his head');
  let b = await btns(page);
  ok(b.includes('returnPractice') && b.includes('resetStage') && !b.includes('skip'), 'RETURN TO PRACTICE and RESET STAGE on the card; no SKIP');
  ok((await card(page)).includes('SHOOT GARY'), 'the detour explicitly asks for the shot');
  await page.screenshot({ path: OUT + 'rb-cage.png' });

  /* ---- the easy way: hold F, the mouse untouched ---- */
  await page.keyboard.down('f');
  ok(await until(page, () => HANKY.world.players[1].hp < 100, null, 1500), 'holding F from where the scene put the camera: Gary is hit at once');
  ok(await until(page, () => HANKY.story.facts.shotKoGary, null, 6000), 'and knocked out');
  await page.keyboard.up('f');
  ok(await until(page, () => document.getElementById('story').innerText.includes('Finally.'), null, 2500), 'NARRATOR "Finally."');
  ok(await until(page, () => HANKY.story.reb.stage === 'done', null, 4000), 'then the yard');
  at = await page.evaluate(() => ({ r: HANKY.story.reb, step: HANKY.story.step, f: HANKY.story.facts }));
  ok(at.r.outcome === 'shot' && at.f.shotKoGary && at.f.slamHitGary && !at.f.reachedClearing && at.step === 'TERRAIN', 'the shot and the slam count, nothing else; on to the terrain');
  ok(await page.evaluate(CAGE) === 0, 'no cage left in the yard');
  ok(await until(page, () => document.getElementById('story').innerText.includes('Hello again.'), null, 5000), 'GARY "Hello again." once he is up');
  ok(await page.evaluate(() => { const g = HANKY.world.players[1]; return g.y === 37 && Math.hypot(g.x - 64.5, g.z - 52.5) < 4.5; }), 'on the yard floor near his mark, not on a slab in the air');

  /* ---- out by a slam: W to the wall, R, W ---- */
  await replay(page);
  ok(await intoCage(page), 'replay: the cage again');
  await page.evaluate(() => { HANKY.Render.cam.yaw = Math.PI; HANKY.Render.cam.pitch = 0.1; });
  await hold(page, 'w', 900);
  ok(await page.evaluate(() => HANKY.world.players[0].z > 44 && HANKY.world.players[0].z < 45), 'W: up against the front wall, under the slit');
  await page.keyboard.press('r');
  ok(await until(page, () => !Sim.voxAt(HANKY.world, 64, 37, 45), null, 1500), 'R: the slam breaks the wall under the slit');
  await hold(page, 'w', 1200);
  ok(await page.evaluate(INSIDE) === false, 'W: out through the hole');
  ok(await until(page, () => document.getElementById('story').innerText.includes("That wasn't the idea."), null, 3000), 'NARRATOR "That wasn\'t the idea."');
  ok(await page.evaluate(() => HANKY.story.reb.stage === 'cage'), 'getting out moves nothing on');
  ok(await slam(page), 'R on Gary, on his slab');
  ok(await until(page, () => HANKY.story.reb.stage === 'wall' && document.getElementById('story').innerText.includes("I've used something a little more permanent."), null, 5000),
     'D04 the narrator puts up the wall');
  const cost = await page.evaluate(() => window.__swaps[window.__swaps.length - 1]);
  ok(cost && cost.load + cost.mesh < 150, 'wall swap: ' + cost.load.toFixed(1) + ' ms to build, ' + cost.mesh.toFixed(1) + ' ms to mesh');
  ok(await page.evaluate(() => {
    const w = HANKY.world, h = w.players[0], g = w.players[1], a = HANKY.Render.aim();
    const t = Sim.segBox(a.ox, a.oy, a.oz, a.dx, a.dy, a.dz, 40, g, 0);
    return h.z === 41.5 && g.y === 38 && Sim.voxAt(w, 64, 37, 45) === 5 && t > 0 &&
      !Sim.raycast(w, a.ox, a.oy, a.oz, a.dx, a.dy, a.dz, t);
  }), 'the new view still lines up with Gary through the rock');
  await page.screenshot({ path: OUT + 'rb-wall.png' });
  /* Reset while a hand is still down. The next frame must not deliver
     another shot from the previous scene. */
  await page.keyboard.down('f');
  ok(await until(page, () => HANKY.world.players[1].hp < 100, null, 2500), 'D04 holding F has hit Gary');
  await page.click('#story button[data-id="resetStage"]');
  await until(page, () => HANKY.story.epoch === 4, null, 2000);
  await sleep(650);
  ok(await page.evaluate(() => HANKY.story.epoch === 4 && HANKY.world.players[1].hp === 100 &&
    !HANKY.world.players[0].in.fire && !HANKY.world.bullets.length), 'RESET STAGE clears held and queued actions');
  await page.keyboard.up('f');
  await page.keyboard.down('f');
  ok(await until(page, () => HANKY.story.facts.shotKoGary, null, 7000), 'D04 hold F without aiming: Gary knocked out');
  await page.keyboard.up('f');
  ok(await until(page, () => HANKY.story.reb.stage === 'done' && HANKY.story.reb.outcome === 'shot', null, 5500), 'D04 shot route ends in practice');
  ok(await page.evaluate(() => HANKY.story.step === 'TERRAIN' && !HANKY.story.facts.digCollected &&
    !Sim.voxAt(HANKY.world, 64, 37, 45) && Sim.voxAt(HANKY.world, 64, 36, 44) === 1), 'the wall and trench are gone, no free dig');
  ok(await page.evaluate(CAGE) === 0 && (await btns(page)).includes('skip'), 'no cage, SKIP PRACTICE back');

  /* ---- out by shooting it, RESET STAGE, RETURN TO PRACTICE ---- */
  await replay(page);
  ok(await intoCage(page), 'replay: the cage again');
  await page.evaluate(() => HANKY.Render.pointAt(HANKY.world.players[0], 64.5, 37.5, 45.5));
  await page.keyboard.down('f');
  ok(await until(page, () => !Sim.voxAt(HANKY.world, 64, 37, 45), null, 4000), 'F at the wall under the slit: five shots and the block is gone');
  await page.keyboard.up('f');
  await page.evaluate(() => { HANKY.Render.cam.yaw = Math.PI; HANKY.Render.cam.pitch = 0.1; });
  await hold(page, 'w', 2000);
  ok(await page.evaluate(INSIDE) === false, 'W: out through it');
  ok(await until(page, () => document.getElementById('story').innerText.includes('That was not the part you were supposed to shoot.'), null, 3000),
     'NARRATOR "That was not the part you were supposed to shoot."');
  await page.screenshot({ path: OUT + 'rb-shot-out.png' });
  await page.click('#story button[data-id="resetStage"]');
  ok(await until(page, () => HANKY.story.epoch === 3, null, 1500), 'RESET STAGE: built again, another epoch');
  ok(await page.evaluate(CAGE) === 187 && await page.evaluate(INSIDE) && await page.evaluate(() => HANKY.world.players[0].inv === 30), 'the cage whole, Hanky in it on his mark, his blocks back');
  await page.click('#story button[data-id="returnPractice"]');
  ok(await until(page, () => HANKY.story.reb.stage === 'done', null, 1500), 'RETURN TO PRACTICE: back');
  at = await page.evaluate(() => ({ g: [HANKY.world.players[1].x, HANKY.world.players[1].y, HANKY.world.players[1].z], r: HANKY.story.reb, step: HANKY.story.step }));
  b = await btns(page);
  ok(at.g.join() === '64.5,37,52.5' && at.r.outcome === 'returned' && at.step === 'SHOOT' && b.includes('skip') && !b.includes('returnPractice'), 'the yard as it was, Gary on his mark, KNOCK OUT GARY, SKIP PRACTICE');
  await slam(page); await slam(page);
  await sleep(3500);
  ok(await page.evaluate(() => HANKY.story.reb.stage === 'done' && HANKY.story.talk.log.filter(e => e.name === 'RB_N02' && e.type === 'start').length === 1),
     'two more slams: no way back into it this run');

  /* Story 2.2: recovery coverage only. As above, slam(page) repositions
     Hanky next to Gary. These are NOT unassisted escapes; browser-wall.js
     covers the tunnel, fall, reset and bridge by real input. */
  async function detour(stage) {
    await startStory(page, URL + '?rebellion=on');
    if (!await intoCage(page)) throw new Error('could not enter cage');
    for (const next of ['wall', 'gap']) {
      if (stage === 'cage') break;
      if (!await slam(page) || !await until(page, next => HANKY.story.reb.stage === next, next, 3000))
        throw new Error('could not enter ' + next);
      if (next === stage) break;
    }
  }
  for (const stage of ['wall', 'gap']) {
    await detour(stage);
    ok(await page.evaluate(stage => HANKY.story.reb.stage === stage, stage), 'repositioned recovery: ' + stage);
    const before = await page.evaluate(() => JSON.stringify(HANKY.story.facts));
    await page.click('#story button[data-id="returnPractice"]');
    ok(await until(page, () => HANKY.story.reb.stage === 'done', null, 1500) &&
      await page.evaluate(before => JSON.stringify(HANKY.story.facts) === before && HANKY.story.step === 'SHOOT' && HANKY.story.reb.outcome === 'returned', before), stage + ' RETURN TO PRACTICE restores the yard, exactly the prior facts');
  }
  await detour('gap');
  await page.keyboard.down('f');
  ok(await until(page, () => HANKY.story.facts.shotKoGary, null, 7000), 'gap: hold F from spawn, the real shot knockout');
  await page.keyboard.up('f');
  ok(await until(page, () => HANKY.story.reb.stage === 'done', null, 5500) && await page.evaluate(() => {
    const f = HANKY.story.facts;
    return HANKY.story.step === 'TERRAIN' && HANKY.story.reb.outcome === 'shot' && f.shotKoGary && f.slamHitGary && !f.digCollected && !f.reachedClearing && !f.chapterComplete;
  }), 'gap shot route: yard restored, shot and slam real, no invented dig/clearing');
  await detour('gap');
  await page.click('#quit');
  ok(await until(page, () => HANKY.phase === 'name' && !StoryPlay.active, null, 2000), 'menu exits during pending narration: story session stopped');
  await page.click('#bSolo');
  ok(await until(page, () => HANKY.story && HANKY.story.reb.stage === 'none', null, 2000) && await page.evaluate(() => {
    const d = HANKY.story;
    return !d.facts.shotKoGary && !d.facts.slamHitGary && !d.facts.digCollected && !d.facts.reachedClearing && !d.talk.log.some(e => /^RB_/.test(e.name));
  }), 'new Story after menu: no late rebellion line and no carried facts');

  /* ---- switched off (?rebellion=off): none of it ---- */
  await startStory(page, URL);
  ok(await page.evaluate(() => Story.FEATURES.rebellion === true && HANKY.story.reb.on && HANKY.story.reb.stage === 'none'), 'plain STORY: the branch on as well');
  await startStory(page, URL + '?rebellion=off');
  ok(await page.evaluate(() => Story.FEATURES.rebellion === false && !HANKY.story.reb.on), '?rebellion=off: the switch off');
  /* "Personal space." is optional (P3): over who Gary is, it gives way, as it always has */
  await until(page, () => !HANKY.story.talk.playing, null, 15000);
  await slam(page);
  ok(await until(page, () => document.getElementById('story').innerText.includes('Personal space.'), null, 3000), 'a slam first: "Personal space.", as it always was');
  await slam(page);
  await sleep(3500);
  ok(await page.evaluate(() => HANKY.story.reb.stage === 'none' && !HANKY.story.talk.log.some(e => /^RB_/.test(e.name)) && !Sim.voxAt(HANKY.world, 60, 38, 41)), 'a second: nothing of the branch, no cage');
  ok(!errors.length, 'no errors on the page' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));

  /* ---- a phone: the cage, and SHOOT held ---- */
  const pctx = await browser.newContext({ ...devices['iPhone 13'] });
  const ph = await pctx.newPage();
  const perr = [];
  ph.on('pageerror', e => perr.push(String(e)));
  await ph.goto(URL + '?rebellion=on');
  await ph.waitForFunction(() => window.HANKY && document.getElementById('bSoloStory'));
  await ph.tap('#bSoloStory'); await ph.tap('#bSolo');
  await until(ph, () => HANKY.story && HANKY.story.step === 'MEET');
  for (let i = 0; i < 2; i++) {
    await until(ph, () => HANKY.world.players[0].slamCd <= 0 && HANKY.world.players[1].protT <= 0, null, 4000);
    await ph.evaluate(() => { const w = HANKY.world, h = w.players[0], g = w.players[1]; h.x = g.x; h.z = g.z - 1.7; h.y = g.y; h.vx = h.vz = 0; HANKY.Render.cam.yaw = Math.PI; HANKY.Render.cam.pitch = 0.2; });
    await ph.tap('#bAct2');
    await until(ph, n => HANKY.world.players[1].hp <= 100 - 30 * n, i + 1, 1500);
  }
  ok(await until(ph, () => HANKY.story.reb.stage === 'cage', null, 5000), 'phone: two taps on SLAM next to Gary: the cage');
  await sleep(400);
  await ph.screenshot({ path: OUT + 'rb-cage-phone.png' });
  const bb = await ph.evaluate(() => { const r = document.getElementById('bAct1').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  const cdp = await pctx.newCDPSession(ph);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: bb.x, y: bb.y, id: 1 }] });
  ok(await until(ph, () => HANKY.story.facts.shotKoGary, null, 6000), 'phone: SHOOT held, nothing aimed by hand: Gary knocked out through the slit');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  ok(await until(ph, () => HANKY.story.reb.stage === 'done' && HANKY.story.reb.outcome === 'shot', null, 4000), 'phone: "Finally.", the yard');
  ok(!perr.length, 'phone: no errors' + (perr.length ? ': ' + perr.join(' | ') : ''));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
