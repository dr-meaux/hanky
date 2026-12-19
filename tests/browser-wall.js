/* D04 and D05 from PLAY through the wall and gap, by input alone. The tests
   read the game to know when to release a key or a touch, never to move
   anybody or set the camera. Run with npm start and Playwright installed:
     HANKY_URL=http://localhost:8080/ node tests/browser-wall.js
   See browser-rebellion.js for the shooting route. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium, devices } = require(process.env.PLAYWRIGHT || 'playwright');
const URL = process.env.HANKY_URL || 'http://localhost:8080/';
const OUT = (process.env.OUT || require('os').tmpdir()) + '/';

/* Log actual runner events and presenter transitions; no gameplay state or
   inputs are changed. Game time excludes menu/background time, wall time
   includes test waits. First subsequent motion proves control is available. */
function installTrace() {
  const trace = window.__refusalTrace = [];
  let runner = null, movedEpoch = 0;
  function record(type, data) {
    trace.push({ type, ms: Math.round(performance.now()), t: runner && runner.t,
      stage: runner && runner.reb.stage, epoch: runner && runner.epoch, ...data });
  }
  const P = Story.Runner.prototype, batch = P.batch, staged = P.staged, tick = P.tick;
  P.batch = function (events) {
    runner = this;
    for (const e of events) if (e.type === 'escaped' || e.type === 'gapFall' || e.type === 'dig' ||
      e.type === 'ko' || e.type === 'build' || e.type === 'ui' || (e.type === 'hit' && e.kind === 'slam' && e.real > 0))
      record('action', { event: { ...e } });
    const before = this.reb.pending, out = batch.apply(this, arguments);
    if (this.reb.pending && this.reb.pending !== before) record('pending', { to: this.reb.pending.to, line: this.reb.pending.line, early: !!this.reb.pending.early });
    return out;
  };
  P.staged = function (stage, ok) {
    runner = this;
    const out = staged.apply(this, arguments), d = HANKY.story, h = HANKY.world.players[0];
    record('scene', { to: stage, ok, line: d.talk.line, playing: d.talk.playing, inventory: h.inv, facts: { ...this.facts } });
    return out;
  };
  P.tick = function () {
    runner = this;
    const out = tick.apply(this, arguments), h = HANKY.world.players[0];
    if (h && this.epoch !== movedEpoch && Math.hypot(h.vx, h.vz) > 0.5) {
      movedEpoch = this.epoch;
      record('motion', { x: h.x, y: h.y, z: h.z });
    }
    return out;
  };
  const emit = Presenter.Presenter.prototype.emit;
  Presenter.Presenter.prototype.emit = function (type, name, ids, why) {
    if (/^RB_N/.test(name) || name === 'gap_reply') record('talk', { event: type, name, why });
    return emit.apply(this, arguments);
  };
}

async function play(browser, phone) {
  const name = phone ? 'touch' : 'desktop';
  const ctx = await browser.newContext(phone ? { ...devices['iPhone 13'], deviceScaleFactor: 1 } :
    { viewport: { width: 1024, height: 690 } });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const check = (v, msg) => { assert.ok(v, name + ' ' + msg); console.log('PASS ' + name + ' ' + msg); };
  const wait = (fn, arg) => page.waitForFunction(fn, arg, { timeout: 12000 });
  const tap = sel => phone ? page.tap(sel) : page.click(sel);
  const press = (key, sel) => phone ? page.tap(sel) : page.keyboard.press(key);
  const slam = () => press('r', '#bAct2');
  const screenshot = tag => page.screenshot({ path: OUT + 'wall-' + name + '-' + tag + '.png' });
  const cdp = phone && await ctx.newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', {
    type, touchPoints: x == null ? [] : [{ x, y, id: 1 }]
  });
  async function drag(dx, dy) {
    if (phone) {
      await touch('touchStart', 270, 340);
      await touch('touchMove', 270 + dx, 340 + dy);
      await touch('touchEnd');
    } else {
      await page.mouse.move(765, 325);
      await page.mouse.down();
      await page.mouse.move(765 + dx, 325 + dy, { steps: 2 });
      await page.mouse.up();
    }
    await page.waitForTimeout(220);
  }
  async function drive(z) {
    if (phone) { await touch('touchStart', 70, 550); await touch('touchMove', 70, 490); }
    else await page.keyboard.down('w');
    try { await wait(z => HANKY.world.players[0].z >= z, z); }
    finally { if (phone) await touch('touchEnd'); else await page.keyboard.up('w'); }
    await wait(() => Math.abs(HANKY.world.players[0].vz) < 0.1 && HANKY.world.players[0].onGround);
  }
  async function dig() {
    await wait(() => HANKY.marks.target && HANKY.marks.target.y === 35 && HANKY.marks.target.z === 45);
    if (phone) {
      const r = await page.locator('#bAct1').boundingBox();
      await touch('touchStart', r.x + r.width / 2, r.y + r.height / 2);
    } else await page.keyboard.down('f');
    try { await wait(() => HANKY.world.players[0].inv > 30); }
    finally { if (phone) await touch('touchEnd'); else await page.keyboard.up('f'); }
    await wait(() => HANKY.story.facts.digCollected);
  }

  await page.goto(URL); // ordinary STORY, branch enabled by default
  await wait(() => window.HANKY && HANKY.phase === 'name');
  if (!phone && await page.evaluate(() => 'serviceWorker' in navigator)) {
    await wait(() => !!navigator.serviceWorker.controller);
    await ctx.setOffline(true);
    await page.reload();
    await wait(() => window.HANKY && HANKY.phase === 'name');
    check(await page.evaluate(() => !navigator.onLine && Story.FEATURES.rebellion), 'cached game reopens offline');
  }
  if (phone && await page.evaluate(() => Sound.on)) await tap('#bSound');
  check(await page.evaluate(() => Sound.on) === !phone, phone ? 'sound off for fast route' : 'sound on for slow route');
  await page.evaluate(installTrace);
  await tap('#bSoloStory'); await tap('#bSolo');
  await wait(() => HANKY.story && HANKY.story.step === 'MEET');
  /* Turn the shoulder view a few degrees to drive straight up the middle. */
  await drag(12, 0);
  await drive(50.15); await slam();
  await wait(() => HANKY.story.reb.stage === 'warned');
  await wait(() => HANKY.world.players[0].slamCd <= 0);
  await drive(55.2); await slam();
  await wait(() => HANKY.story.reb.stage === 'cage');
  check(await page.evaluate(() => HANKY.story.epoch === 2), 'walk to Gary and follow him for the second slam');
  if (!phone) await wait(() => HANKY.story.talk.line === 'RB_N03');
  await drag(12, 0);
  await drive(44.5); await slam();
  await wait(() => !Sim.voxAt(HANKY.world, 64, 37, 45));
  await drive(50.1);
  await wait(() => HANKY.world.players[0].slamCd <= 0);
  await slam();
  await wait(() => HANKY.story.reb.stage === 'wall');
  if (!phone) await wait(() => document.querySelector('#story').innerText.includes('permanent.'));
  check(await page.evaluate(() => HANKY.story.epoch === 3 && !HANKY.story.facts.shotKoGary), 'break out of the cage and bring up the wall');
  await screenshot('entry');
  if (phone) {
    const original = page.viewportSize();
    for (const [width, height] of [[320, 568], [844, 390]]) {
      await page.setViewportSize({ width, height });
      check(await page.evaluate(() => {
        const r = document.getElementById('story').getBoundingClientRect();
        const bar = document.getElementById('hotbar').getBoundingClientRect();
        const separate = r.top >= bar.bottom || r.bottom <= bar.top || r.right <= bar.left || r.left >= bar.right;
        return separate && (r.right <= innerWidth / 2 - 20 || r.bottom <= innerHeight / 2 - 20);
      }), width + '×' + height + ' card clears the hotbar and crosshair');
    }
    await page.setViewportSize(original);
  }

  const attempts = phone ? 1 : 2;
  for (let attempt = 0; attempt < attempts; attempt++) {
    await drag(12, 0); await drive(44.5);
    await press('2', '#hotbar .slot:nth-child(2)');
    await drag(0, 164);
    check(await page.evaluate(() => HANKY.world.players[0].y === 35 && HANKY.slot === 1 &&
      document.querySelector('#story .hint').innerText.includes('FIGHT')), 'selecting BLOCK leaves the shooting instruction on the card');
    await dig();
    check(await page.evaluate(() => !Sim.voxAt(HANKY.world, 64, 35, 45) && Sim.voxAt(HANKY.world, 64, 37, 45) === 5), 'open the dirt below the rock');
    if (attempt + 1 < attempts) {
      await tap('#story button[data-id="resetStage"]');
      await wait(() => HANKY.story.epoch === 4);
      check(await page.evaluate(() => Sim.voxAt(HANKY.world, 64, 35, 45) === 2 && HANKY.world.players[0].inv === 30 &&
        HANKY.story.reb.stage === 'wall' && HANKY.story.facts.digCollected), 'reset restores the ridge and stock, keeping the real dig');
    }
  }
  await drag(0, -164); await press('1', '#hotbar .slot:nth-child(1)');
  await drive(48.45);
  check(await page.evaluate(() => HANKY.story.reb.wallRoute === 'under' && !HANKY.story.reb.pending), 'drive through, no automatic advance');
  await press('Space', '#bJump');
  await wait(() => HANKY.world.players[0].y >= 36.8);
  await drive(50.05); await slam();
  await wait(() => document.getElementById('story').innerText.includes('making the ground'));
  await screenshot('reaction');
  await wait(() => HANKY.story.reb.stage === 'gap');
  check(await page.evaluate(() => HANKY.story.step === 'SHOOT' && HANKY.world.players[0].inv === 63),
    'the tunnel line leads into the two floating platforms');
  /* Verify the reset action itself while the gap card is active. */
  if (phone) {
    const original = page.viewportSize();
    for (const [width, height] of [[360,640],[390,844],[640,360],[844,390]]) {
      await page.setViewportSize({width,height});
      await screenshot('gap-' + width + 'x' + height);
      check(await page.evaluate(() => {
        const r = document.getElementById('story').getBoundingClientRect();
        const b = document.querySelector('#story button[data-id="resetStage"]').getBoundingClientRect();
        return r.left >= 0 && r.right <= innerWidth &&
          (r.right <= innerWidth/2 - 20 || r.bottom <= innerHeight/2 - 20) &&
          b.top >= r.top && b.bottom <= r.bottom;
      }), width + '×' + height + ' gap reset stays outside aim and inside the card');
    }
    await page.setViewportSize(original);
    const epoch = await page.evaluate(() => HANKY.story.epoch);
    await tap('#story button[data-id="resetStage"]');
    await wait(epoch => HANKY.story.epoch > epoch && HANKY.story.reb.stage === 'gap',epoch);
  }
  await drag(6, 0);
  await press('4', '#hotbar .slot:nth-child(4)');
  check(await page.evaluate(() => HANKY.story.view.obj === 'RB_H16' &&
    document.querySelector('#story .hint').innerText.includes('FIGHT')), 'selecting FLOOR earns no route hint');
  async function floor(frontier) {
    await drive(frontier - 2.1);
    const stock = await page.evaluate(() => HANKY.world.players[0].inv);
    await press('r', '#bAct2');
    await wait(stock => HANKY.world.players[0].inv < stock, stock);
    const next = await page.evaluate(() => {
      let z = 44;
      while (z < 59 && Sim.voxAt(HANKY.world, 64, 53, z)) z++;
      return z;
    });
    check(next > frontier, 'FLOOR extends the bridge through row ' + (next - 1));
    return next;
  }
  /* Slow desktop pass: lay just one real FLOOR, then drive off it. A
     fall and a made floor must not count as arrival. Reset using the UI. */
  if (!phone) {
    await floor(44);
    check(await page.evaluate(() => !HANKY.story.reb.escaped && !HANKY.story.reb.pending && !HANKY.story.talk.heard.includes('RB_N10')), 'one placed floor is not a crossing');
    await press('1', '#hotbar .slot:nth-child(1)');
    await page.keyboard.down('w');
    try { await wait(() => HANKY.story.view.hint === 'RB_H11'); }
    finally { await page.keyboard.up('w'); }
    check(await page.evaluate(() => HANKY.world.players[0].y < 52 && !HANKY.story.reb.escaped && !HANKY.story.reb.pending && !HANKY.story.talk.heard.includes('RB_N10') && !HANKY.story.facts.reachedClearing), 'failed bridge: real fall, recovery hint, no false crossing or clearing');
    await screenshot('fall');
    const before = await page.evaluate(() => ({ epoch: HANKY.story.epoch, facts: { ...HANKY.story.facts } }));
    await tap('#story button[data-id="resetStage"]');
    await wait(epoch => HANKY.story.epoch === epoch + 1, before.epoch);
    check(await page.evaluate(f => HANKY.world.players[0].inv === 63 && HANKY.world.players[0].y === 54 && !Sim.voxAt(HANKY.world, 64, 53, 44) && !HANKY.story.reb.escaped && HANKY.story.view.hint !== 'RB_H11' && JSON.stringify(HANKY.story.facts) === JSON.stringify(f), before.facts), 'gap reset restores stock and platforms, preserves exactly the real facts');
    await drag(6, 0); await press('4', '#hotbar .slot:nth-child(4)');
  }
  let frontier = 44;
  while (frontier < 59) {
    frontier = await floor(frontier);
    check(await page.evaluate(() => !HANKY.story.reb.escaped && !HANKY.story.reb.pending), 'placing FLOOR still does not count as arrival');
  }
  await press('1', '#hotbar .slot:nth-child(1)');
  await drive(60.4);
  check(await page.evaluate(() => HANKY.world.players[0].y === 54 && HANKY.world.players[0].inv === 18 &&
    HANKY.story.reb.escaped && !HANKY.story.reb.pending), 'walk across with two spare floors and choose whether to slam');
  await screenshot('arrival');
  if (!phone) await wait(() => HANKY.story.talk.line === 'RB_N10' || HANKY.story.talk.heard.includes('RB_N10'));
  await slam();
  await wait(() => document.getElementById('story').innerText.includes('Fine.'));
  await wait(() => document.getElementById('story').innerText.includes('rest of the tutorial yourself.'));
  await wait(() => HANKY.story.reb.stage === 'adv' && HANKY.story.step === 'PREPARE');
  check(await page.evaluate(() => HANKY.world.players.length === 1 && HANKY.world.players[0].inv === 45 &&
    !HANKY.world.enemies.length && !HANKY.story.facts.shotKoGary), 'after the final slam, prepare in the clearing at your own pace');
  await tap('#story button[data-id="ready"]');
  await tap('#story button[data-id="now"]');
  await wait(() => HANKY.story.step === 'WAVE_1');
  check(await page.evaluate(() => HANKY.world.enemies.length === 9 && HANKY.story.view.left === 9), 'READY starts one mixed wave');
  await tap('#story button[data-id="normalTutorial"]');
  await wait(() => HANKY.story.step === 'PREPARE' && HANKY.story.reb.stage === 'done');
  check(await page.evaluate(() => HANKY.world.enemies.length === 0 && HANKY.world.players[0].inv === 30 &&
    HANKY.story.facts.skipped && !HANKY.story.facts.chapterComplete), 'ordinary preparation starts fresh');
  check(!errors.length, 'no errors ' + errors.join(', '));
  const trace = await page.evaluate(() => window.__refusalTrace);
  fs.writeFileSync(OUT + 'wall-' + name + '-trace.json', JSON.stringify(trace, null, 2));
  for (const scene of trace.filter(e => e.type === 'scene' && ['cage', 'wall', 'gap', 'adv'].includes(e.to))) {
    const ask = trace.filter(e => e.type === 'pending' && e.early && e.to === scene.to && e.epoch === scene.epoch - 1).pop();
    if (!ask) continue; // a RESET STAGE, not an escalation
    const delay = scene.t - ask.t;
    check(delay >= 0.799 && delay < 0.86, scene.to + ' swap at ' + delay.toFixed(3) + ' game seconds from confirmed slam');
    console.log('TRACE ' + name + ' ' + scene.to + ' line=' + scene.line + ' playing=' + scene.playing + ' ms=' + (scene.ms - ask.ms));
  }
  const late = trace.filter(e => e.type === 'talk' && e.event === 'line' && ['RB_N03', 'RB_N06', 'RB_N09'].includes(e.name) &&
    trace.some(a => a.type === 'action' && a.event.type === 'escaped' && a.epoch === e.epoch && a.ms <= e.ms));
  check(!late.length, 'no entry line starts after a confirmed escape');
  check(!trace.some(e => e.type === 'talk' && e.event === 'line' && e.name === 'RB_N09' &&
    trace.some(a => a.type === 'action' && a.event.type === 'build' && a.event.ok && a.epoch === e.epoch && a.ms <= e.ms)),
    'empty-gap description never starts after construction');
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try { await play(browser, false); await play(browser, true); }
  finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
