/* The P2 shaft prototype in a real browser: ?proto=shaft on the menu, the
   cap marked, one dig and the old cap gives way, in with real keys, down,
   the blocks gone for the climb, out with real keys, the result with its
   numbers; the camera down the shaft at every width (screenshots, how
   close it had to come, and your own block left out when the camera is in
   it); a block put back off the way out and in it; RESTART CHECKPOINT;
   leaving; chapter 01 untouched without the flag; a phone.

   Not part of `npm test`: it needs a running server and Playwright.
     npm start &                     (or PORT=… node server/index.js)
     HANKY_URL=http://localhost:8080/ node tests/browser-shaft.js
   PLAYWRIGHT=/path/to/playwright if it is not installed here; OUT= for
   where the screenshots go. */
const { chromium, devices } = require(process.env.PLAYWRIGHT || 'playwright');
const OUT = (process.env.OUT || require('os').tmpdir()) + '/';
const URL = process.env.HANKY_URL || 'http://localhost:8080/';
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function until(page, fn, arg, ms) {
  const t0 = Date.now();
  while (Date.now() - t0 < (ms || 8000)) { if (await page.evaluate(fn, arg)) return true; await sleep(60); }
  return false;
}
const card = page => page.evaluate(() => document.getElementById('story').innerText);
const modal = page => page.evaluate(() => { const m = document.getElementById('stModal'); return m.hidden ? '' : m.innerText; });

/* stand Hanky somewhere, still */
const put = (page, x, y, z) => page.evaluate(([x, y, z]) => {
  const h = HANKY.world.players[0];
  h.x = x; h.y = y; h.z = z; h.vx = h.vy = h.vz = 0; h.teleport++;
}, [x, y, z]);

/* The camera down the shaft, the way placeCamera puts it (no shoulder):
   from Hanky's eye, back along the view, pulled in 0.3 in front of the
   first block, never under 0.6. With the cap off, from both ends of every
   ledge, all round in 16 directions, at the starting pitch and looking
   down. What a player gets by turning the camera, not one lucky angle. */
function sweep(page) {
  return page.evaluate(() => {
    const L = HANKY.story.level, w = HANKY.world, DIST = HANKY.Render.cam.dist;
    for (let z = L.foot.z0; z <= L.foot.z1; z++) for (let x = L.foot.x0; x <= L.foot.x1; x++) Sim.setVoxel(w, x, L.capY, z, 0, true);
    const out = { dist: DIST };
    for (const [name, pitch] of [['level', 0.42], ['down', 1.0]]) {
      const all = [], best = [];
      for (const l of L.ledges) for (const [cx, cz] of [l.cells[0], l.cells[l.cells.length - 1]]) {
        let top = 0;
        for (let k = 0; k < 16; k++) {
          const yaw = k * Math.PI / 8, cp = Math.cos(pitch);
          const hit = Sim.raycast(w, cx + 0.5, l.stand + Sim.EYE, cz + 0.5, Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp, DIST);
          const d = hit ? Math.max(0.6, hit.t - 0.3) : DIST;
          all.push(d); top = Math.max(top, d);
        }
        best.push(top);
      }
      all.sort((a, b) => a - b); best.sort((a, b) => a - b);
      out[name] = { median: all[all.length >> 1], cramped: all.filter(d => d < 1.5).length / all.length, worstBest: best[0] };
    }
    return out;
  });
}

/* Hanky on the middle ledge, the camera turned the best way and then the
   worst, looking down: screenshots for the human half of the gate */
async function shots(page, W, tag) {
  const l = await page.evaluate(() => HANKY.story.level.ledges[2]);
  const [cx, cz] = l.cells[0];
  await put(page, cx + 0.5, l.stand, cz + 0.5);
  const yaws = await page.evaluate(([cx, cy, cz]) => {
    const w = HANKY.world, r = [];
    for (let k = 0; k < 16; k++) {
      const yaw = k * Math.PI / 8, cp = Math.cos(1.0);
      const hit = Sim.raycast(w, cx, cy, cz, Math.sin(yaw) * cp, Math.sin(1.0), Math.cos(yaw) * cp, 9);
      r.push([hit ? hit.t : 9, yaw]);
    }
    r.sort((a, b) => a[0] - b[0]);
    return { worst: r[0][1], best: r[r.length - 1][1] };
  }, [cx + 0.5, l.stand + 1.35, cz + 0.5]);
  const hidden = {};
  for (const name of ['best', 'worst']) {
    await page.evaluate(y => { HANKY.Render.cam.yaw = y; HANKY.Render.cam.pitch = 1.0; }, yaws[name]);
    await sleep(1400);
    hidden[name] = await page.evaluate(() => HANKY.Render.selfHidden);
    await page.screenshot({ path: OUT + 'sh-' + tag + '-w' + W + '-' + name + '.png' });
  }
  return hidden;
}

(async () => {
  const browser = await chromium.launch({ args: ARGS });
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL + '?proto=shaft&w=3');
  await page.waitForFunction(() => window.HANKY && document.getElementById('bSoloStory'));

  /* ---- the menu ---- */
  ok(await page.evaluate(() => document.getElementById('bSoloStory').textContent === 'SHAFT TEST'), '?proto=shaft: the STORY button starts the SHAFT TEST');
  await page.click('#bSoloStory');
  ok((await page.textContent('#soloNote')).includes('P2 prototype'), 'and says it is the P2 prototype');
  ok((await page.textContent('#bSolo')) === 'PLAY', 'PLAY, not REPLAY CHAPTER');
  await page.click('#bSolo');
  await until(page, () => HANKY.phase === 'play' && HANKY.story);
  let s = await page.evaluate(() => HANKY.story && { proto: HANKY.story.proto, W: HANKY.story.W, step: HANKY.story.step, mode: HANKY.world.mode, inv: HANKY.world.players[0].inv });
  ok(s.proto === 'shaft' && s.W === 3 && s.step === 'OPEN' && s.mode === 'story' && s.inv === 30, 'the test starts: width 3, OPEN, a story world, 30 blocks');
  let c = await card(page);
  ok(c.includes('OPEN THE OLD ENTRANCE') && c.includes('Remove the ground covering the old entrance.') && c.includes('SHAFT TEST · WIDTH 3'), 'the card: OPEN THE OLD ENTRANCE, how, and which test');
  ok(c.includes('Try underneath that.'), 'GOD: "Try underneath that."');
  await sleep(1300);
  await page.screenshot({ path: OUT + 'sh-1-open.png' });

  /* ---- the cap off from the lip (the sim's own digs), then in with real keys ---- */
  const L = await page.evaluate(() => HANKY.story.level);
  await put(page, L.foot.x0 + 1.5, L.surface, L.foot.z0 - 0.6);
  await sleep(200);
  const before = await page.evaluate(() => HANKY.world.players[0].inv);
  ok(await page.evaluate(() => { const L = HANKY.story.level, w = HANKY.world; return Sim.dig(w, w.players[0], L.foot.x0 + 1, L.capY, L.foot.z0, {}); }), 'one dig from the lip');
  ok(await until(page, () => Shaft.capLeft(Sim, HANKY.world, HANKY.story.level) === 0, null, 1000), 'and the old cap gives way, all of it');
  const dug = (await page.evaluate(() => HANKY.world.players[0].inv)) - before;
  ok(await until(page, () => document.getElementById('story').innerText.includes('ENTER THE OLD PASSAGE'), null, 2000), 'open, not in: ENTER THE OLD PASSAGE');
  await page.evaluate(() => { HANKY.Render.cam.yaw = Math.PI; });
  await page.keyboard.down('w');
  ok(await until(page, () => HANKY.story.facts.opened, null, 3000), 'W walks him in: the opening is done');
  await page.keyboard.up('w');
  ok(await until(page, () => HANKY.story.step === 'DESCEND' || HANKY.story.step === 'RETURN', null, 1000), 'next: down');
  ok(await until(page, () => document.getElementById('story').innerText.includes("Yes. That's the one."), null, 1500), 'GOD: "Yes. That\'s the one."');
  ok(await page.evaluate(() => HANKY.story.snap), 'a checkpoint after the opening');

  /* ---- down to the bottom ---- */
  await put(page, L.anchor.x, L.floor, L.anchor.z);
  ok(await until(page, () => HANKY.story.step === 'RETURN', null, 2000), 'at the bottom: the way back');
  ok(await page.evaluate(() => HANKY.world.players[0].inv === 0), 'no blocks for the climb');
  c = await card(page);
  ok(c.includes('REACH THE SURFACE') && c.includes('Use the ledges, double jump or build a way up.'), 'REACH THE SURFACE, and the hint');
  ok(await until(page, () => document.getElementById('story').innerText.includes('Prototype: 0 blocks for the climb back.'), null, 6000), 'after GOD\'s line, the prototype says why: 0 blocks for the climb back');
  await sleep(900);
  await page.screenshot({ path: OUT + 'sh-2-bottom.png' });

  /* ---- blocks back where the cap was: off the way out nothing, in it the way out says so ---- */
  await page.evaluate(() => { const L = HANKY.story.level; Sim.setVoxel(HANKY.world, L.foot.x0 + 2, L.capY, L.foot.z0 + 2, Sim.BRICK, true); });
  await sleep(300);
  ok((await card(page)).includes('REACH THE SURFACE'), 'a block off the way out: still REACH THE SURFACE');
  await page.evaluate(() => { const L = HANKY.story.level; Sim.setVoxel(HANKY.world, L.foot.x0 + 2, L.capY, L.foot.z0 + 2, 0, true); });
  await page.evaluate(() => { const L = HANKY.story.level; Sim.setVoxel(HANKY.world, L.passage.x0, L.capY, L.passage.z1, Sim.BRICK, true); });
  ok(await until(page, () => document.getElementById('story').innerText.includes('CLEAR THE EXIT OPENING'), null, 1500), 'one in the passage: CLEAR THE EXIT OPENING');
  await page.evaluate(() => { const L = HANKY.story.level; Sim.setVoxel(HANKY.world, L.passage.x0, L.capY, L.passage.z1, 0, true); });
  ok(await until(page, () => document.getElementById('story').innerText.includes('REACH THE SURFACE'), null, 1500), 'gone again: REACH THE SURFACE');

  /* ---- RESTART CHECKPOINT ---- */
  await page.click('#story button[data-id="restart"]');
  const m1 = await modal(page);
  ok(m1.includes('This restores the checkpoint and resets changes made since then.') && m1.includes('BACK'), 'RESTART CHECKPOINT asks, with BACK');
  await page.keyboard.press('Enter');
  ok(await until(page, () => HANKY.story.epoch === 2 && HANKY.story.facts.opened && !HANKY.story.confirm, null, 2000), 'and restores: opened, a new epoch');
  s = await page.evaluate(() => ({ step: HANKY.story.step, inv: HANKY.world.players[0].inv, cap: (() => { const L = HANKY.story.level; return Sim.voxAt(HANKY.world, L.foot.x0, L.capY, L.foot.z0); })() }));
  ok(s.step === 'DESCEND' && s.inv === 30 + dug && s.cap === 0, 'back to just after the opening: on the way down, the blocks back (30 and the one dug), the cap still off');
  await put(page, L.anchor.x, L.floor, L.anchor.z);
  ok(await until(page, () => HANKY.story.step === 'RETURN' && HANKY.world.players[0].inv === 0, null, 2000), 'down again: the way back, no blocks');

  /* ---- out: the top ledge, then a real jump over the lip ---- */
  const top = L.ledges[L.ledges.length - 1];
  await put(page, top.cells[0][0] + 0.5, top.stand, top.cells[0][1] + 0.5);
  await page.evaluate(() => { HANKY.Render.cam.yaw = 0; HANKY.Render.cam.pitch = 0.42; });
  await until(page, () => HANKY.story.step === 'RETURN', null, 1500);
  await sleep(300);
  await page.keyboard.down('w');
  await page.keyboard.press('Space');
  ok(await until(page, () => HANKY.story.step === 'DONE', null, 3000), 'W and SPACE: out over the lip, the opening clear — done');
  await page.keyboard.up('w');
  ok(await until(page, () => HANKY.story.result, null, 1500), 'the result');
  const m2 = await modal(page);
  ok(m2.includes('SHAFT TEST DONE') && m2.includes('Width 3') && m2.includes('Climb:') && m2.includes('AGAIN') && m2.includes('WIDTH 2') && m2.includes('WIDTH 4') && m2.includes('MAIN MENU'),
     'SHAFT TEST DONE, the numbers, AGAIN / WIDTH 2 / WIDTH 4 / MAIN MENU');
  console.log('     ' + m2.split('\n').filter(l => /Width|Climb|Camera/.test(l)).join('\n     '));
  await page.screenshot({ path: OUT + 'sh-3-done.png' });

  /* ---- AGAIN, then the camera down the shaft at every width ---- */
  await page.keyboard.press('Enter');
  ok(await until(page, () => HANKY.story.W === 3 && HANKY.story.step === 'OPEN' && !HANKY.story.result && HANKY.world.players[0].inv === 30, null, 3000), 'ENTER is AGAIN: a fresh test, same width');
  ok(await modal(page) === '', 'the result is gone');
  await sleep(300);
  await page.screenshot({ path: OUT + 'sh-3-again.png' });
  const cams = {};
  for (const W of [3, 2, 4]) {
    if (W !== 3) {
      await page.evaluate(W => HANKY.story.press('w' + W), W);
      ok(await until(page, W => HANKY.story.W === W && HANKY.story.step === 'OPEN' && HANKY.world.players[0].inv === 30, W, 3000), 'WIDTH ' + W + ': a fresh test at that width');
    }
    cams[W] = await sweep(page);
    const hid = await shots(page, W, 'cam');
    ok(!hid.best && hid.worst, 'WIDTH ' + W + ': turned well Hanky is drawn; turned into the wall, the camera is in him and he is left out');
  }
  for (const W of [2, 3, 4]) {
    const c = cams[W];
    console.log('     width ' + W + ', camera (wants ' + c.dist + '): level median ' + c.level.median.toFixed(1) + ', ' + Math.round(c.level.cramped * 100) + '% of directions under 1.5, best direction at the worst spot ' + c.level.worstBest.toFixed(1) +
                ' | down median ' + c.down.median.toFixed(1) + ', ' + Math.round(c.down.cramped * 100) + '% under 1.5, best at the worst spot ' + c.down.worstBest.toFixed(1));
  }
  ok(cams[2].level.median <= cams[3].level.median && cams[3].level.median <= cams[4].level.median, 'the narrower the shaft, the closer the camera has to come');
  ok([2, 3, 4].every(W => cams[W].down.median >= cams[W].level.median), 'looking down the open shaft gives it more room than looking level');
  const mcam = await page.evaluate(() => HANKY.story.m.cam);
  ok(mcam.t > 0 && mcam.min < Infinity, 'the session measures the camera while Hanky is down the shaft');

  /* ---- leaving ---- */
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  ok(await until(page, () => HANKY.phase === 'name' && !HANKY.story, null, 2000), 'Esc leaves; the test session ends');
  ok(!errors.length, 'no console errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();

  /* ---- without the flag: chapter 01 as before ---- */
  const plain = await browser.newPage();
  await plain.goto(URL);
  await plain.waitForFunction(() => window.HANKY);
  ok(await plain.evaluate(() => document.getElementById('bSoloStory').textContent === 'STORY'), 'without ?proto=shaft: STORY is chapter 01');
  await plain.click('#bSoloStory');
  await plain.click('#bSolo');
  ok(await until(plain, () => HANKY.story && HANKY.story.step === 'MEET' && !HANKY.story.proto, null, 4000), 'and PLAY starts it');
  await sleep(800);
  ok(await plain.evaluate(() => !HANKY.Render.selfHidden), 'with the camera at its usual distance, your own block is drawn');
  await plain.close();

  /* ---- on a phone ---- */
  const pctx = await browser.newContext({ ...devices['Pixel 5'] });
  const ph = await pctx.newPage();
  const perr = [];
  ph.on('pageerror', e => perr.push(String(e)));
  await ph.goto(URL + '?proto=shaft&w=2');
  await ph.waitForFunction(() => window.HANKY);
  await ph.tap('#bSoloStory');
  await ph.tap('#bSolo');
  ok(await until(ph, () => HANKY.story && HANKY.story.proto === 'shaft' && HANKY.story.W === 2), 'phone: the test at width 2');
  const box = await ph.evaluate(() => { const r = document.getElementById('story').getBoundingClientRect(), h = document.getElementById('hotbar').getBoundingClientRect(); return { top: r.top, left: r.left, right: r.right, hb: h.bottom, w: innerWidth }; });
  ok(box.top >= box.hb && box.left >= 0 && box.right <= box.w, 'phone: the card under the hotbar, on screen');
  await sleep(1200);
  await ph.screenshot({ path: OUT + 'sh-4-phone.png' });
  await sweep(ph);
  await shots(ph, 2, 'phone');
  ok(!perr.length, 'phone: no errors' + (perr.length ? ': ' + perr.join(' | ') : ''));
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})().catch(e => { console.log('FAIL crashed: ' + e.stack); process.exitCode = 1; });
