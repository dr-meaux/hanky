/* The P3 finale prototype in a real browser: ?proto=finale on the menu; up
   to B with real keys (a double jump); B opened; down the stair on foot;
   the C05 fight; Gary only after it; the reunion and the chapter break with
   its reset notice; chapter 06 from its own section; the exit fight with
   the brute; a block in the way out; out with real keys; the epilogue with
   Tready; the result and KEEP EXPLORING; then the live variant, a
   knockout and RETRY, RESET SECTION; leaving; chapter 01 untouched without
   the flag; TEST VERSIONS on the front screen, picking each test; a phone
   starting at chapter 06. Screenshots of each beat.

   Not part of `npm test`: it needs a running server and Playwright.
     npm start &                     (or PORT=… node server/index.js)
     HANKY_URL=http://localhost:8080/ node tests/browser-finale.js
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
const says = (page, text, ms) => until(page, t => document.getElementById('story').innerText.includes(t), text, ms || 6000);
const st = page => page.evaluate(() => { const d = HANKY.story; return d && { step: d.step, facts: d.facts, saved: d.saved, enc: d.enc && d.enc.state, mode: d.mode, epoch: d.epoch }; });

/* stand Hanky somewhere, still */
const put = (page, x, y, z) => page.evaluate(([x, y, z]) => {
  const h = HANKY.world.players[0];
  h.x = x; h.y = y; h.z = z; h.vx = h.vy = h.vz = 0; h.teleport++;
}, [x, y, z]);
const look = (page, yaw, pitch) => page.evaluate(([y, p]) => { HANKY.Render.cam.yaw = y; if (p != null) HANKY.Render.cam.pitch = p; }, [yaw, pitch]);
/* the fight's enemies beaten, as if shot by Hanky */
const beat = page => page.evaluate(() => { for (const e of HANKY.world.enemies.slice()) Sim.killEnemy(HANKY.world, e, 1); });
const press = (page, id) => page.evaluate(id => HANKY.story.press(id), id);

(async () => {
  const browser = await chromium.launch({ args: ARGS });
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL + '?proto=finale');
  await page.waitForFunction(() => window.HANKY && document.getElementById('bSoloStory'));

  /* ---- the menu ---- */
  ok(await page.evaluate(() => document.getElementById('bSoloStory').textContent === 'FINALE TEST'), '?proto=finale: the STORY button starts the FINALE TEST');
  await page.click('#bSoloStory');
  ok((await page.textContent('#soloNote')).includes('P3 prototype'), 'and says it is the P3 prototype');
  ok((await page.textContent('#bSolo')) === 'PLAY', 'PLAY, not REPLAY CHAPTER');
  await page.click('#bSolo');
  await until(page, () => HANKY.phase === 'play' && HANKY.story);
  const L = await page.evaluate(() => HANKY.story.level);
  let s = await st(page);
  ok(s.step === 'ROUTE' && await page.evaluate(() => HANKY.world.mode === 'story' && HANKY.world.players[0].inv === 30), 'the test starts on the ground: a story world, 30 blocks');
  let c = await card(page);
  ok(c.includes('REACH THE OLD ENTRANCE') && c.includes('Space · Press again in the air') && c.includes('FINALE TEST · C06: RESET'), 'the card: REACH THE OLD ENTRANCE, the double jump, which test');
  await sleep(1400);
  await page.screenshot({ path: OUT + 'fin-1-route.png' });

  /* ---- up to B with real keys: run at the step, jump, jump again at the top ---- */
  await put(page, 61.5, L.start.stand, 45.2);
  await look(page, Math.PI, 0.42);
  await sleep(250);
  await page.keyboard.down('w');
  await page.keyboard.press('Space');
  await sleep(330);
  await page.keyboard.press('Space');
  const upTop = await until(page, () => HANKY.world.players[0].y >= 43 && HANKY.world.players[0].onGround, null, 2500);
  ok(upTop, 'W, SPACE, SPACE: a double jump onto the step');
  const onB = await until(page, () => HANKY.story.step === 'OPEN', null, 5000);
  await page.keyboard.up('w');
  ok(onB, 'and on along the plateau to B');
  ok(await says(page, 'There was an opening here.'), 'GOD: "There was an opening here."');
  ok(await says(page, 'I should have looked underneath.') && await says(page, 'Try underneath that.'), '"I should have looked underneath." "Try underneath that."');
  c = await card(page);
  ok(c.includes('OPEN THE OLD ENTRANCE') && c.includes('Remove the ground covering the old entrance.'), 'OPEN THE OLD ENTRANCE');
  await page.screenshot({ path: OUT + 'fin-2-b.png' });

  /* ---- B open: one dig under his feet ---- */
  await put(page, 64.5, L.plat, 64.5);
  await sleep(200);
  ok(await page.evaluate(() => Sim.dig(HANKY.world, HANKY.world.players[0], 64, HANKY.story.level.capY, 64, {})), 'standing on the cap, one dig under his feet');
  ok(await until(page, () => HANKY.story.step === 'DESCEND' && HANKY.story.saved === 'opened', null, 3000), 'the cap goes, he falls in: B open, a checkpoint when he lands');
  ok(await says(page, "Yes. That's the one.") && (await card(page)).includes('FOLLOW THE OLD PASSAGE'), '"Yes. That\'s the one." FOLLOW THE OLD PASSAGE');
  await look(page, Math.PI, 0.42);
  await sleep(900);
  await page.screenshot({ path: OUT + 'fin-3-junction.png' });

  /* ---- down the stair on foot ---- */
  await put(page, 64.5, L.floor, 71.0);
  await look(page, Math.PI, 0.42);
  await sleep(250);
  await page.keyboard.down('w');
  ok(await until(page, () => HANKY.story.step === 'FIGHT05', null, 4000), 'W down the stair: into the old chamber, the fight');
  await sleep(500);
  await page.keyboard.up('w');
  ok(await until(page, () => HANKY.story.saved === 'c05' && HANKY.story.enc.state === 'ACTIVE', null, 4000), 'a checkpoint, then they come');
  ok(await page.evaluate(() => HANKY.story.enemies.slice().sort().join() === 'hopper,walker,walker,walker'), 'three walkers and a hopper');
  c = await card(page);
  ok(c.includes('CLEAR THE AREA') && c.includes('4 LEFT'), 'CLEAR THE AREA · 4 LEFT');
  await look(page, 0, 0.42);
  await sleep(600);
  await page.screenshot({ path: OUT + 'fin-4-fight05.png' });
  ok(await page.evaluate(() => !HANKY.story.gary), 'no Gary while they are about');
  await beat(page);
  ok(await until(page, () => HANKY.story.step === 'FIND' && HANKY.story.gary, null, 2000), 'beaten: Gary is there now');
  ok((await card(page)).includes('FIND GARY'), 'FIND GARY');
  await look(page, Math.PI / 2, 0.42);
  await sleep(1200);
  await page.screenshot({ path: OUT + 'fin-5-find.png' });

  /* ---- the reunion, the break ---- */
  const g = await page.evaluate(() => HANKY.story.gary);
  await put(page, g.x + 2.2, g.y, g.z);
  ok(await until(page, () => HANKY.story.step === 'REUNION' && HANKY.story.facts.garyFound, null, 2000), 'next to him: found');
  ok(await says(page, 'Hello again.', 4000), 'GARY: "Hello again." (after a silence)');
  ok(await says(page, 'I found the bottom of the other passage.', 6000), '"I found the bottom of the other passage."');
  await page.screenshot({ path: OUT + 'fin-6-reunion.png' });
  await page.click('#story button[data-id="next"]');
  ok(await until(page, () => HANKY.story.step === 'BREAK', null, 1500), 'SKIP DIALOGUE: on to the end of the chapter');
  const mb = await modal(page);
  ok(mb.includes('GARY FOUND · RETURN TO THE SURFACE') && mb.includes('Gary found the other end of the passage. Clear the way back.') &&
     mb.includes('Prototype: chapter 06 starts from its own section') && mb.includes('CONTINUE STORY') && mb.includes('MAIN MENU'),
     'the break: GARY FOUND, the recap, the reset said out loud, CONTINUE STORY / MAIN MENU');
  await page.screenshot({ path: OUT + 'fin-7-break.png' });
  await page.keyboard.press('Enter');
  ok(await until(page, () => HANKY.story.step === 'TO_EXIT', null, 2000), 'ENTER: chapter 06');
  s = await page.evaluate(() => { const h = HANKY.world.players[0]; return { hp: h.hp, inv: h.inv, gun: h.gun }; });
  ok(s.hp === 100 && s.inv === 30 && s.gun === '', 'from its section: 100 health, 30 blocks, the pea shooter');
  ok(await says(page, "I'll head up when it's clear.") && (await card(page)).includes('REACH THE EXIT PASSAGE'), 'GARY: "I\'ll head up when it\'s clear." REACH THE EXIT PASSAGE');
  await sleep(700);
  await page.screenshot({ path: OUT + 'fin-8-c06.png' });

  /* ---- the exit fight ---- */
  await put(page, 64.5, L.floor, 70.5);
  ok(await until(page, () => HANKY.story.step === 'FIGHT06' && HANKY.story.saved === 'c06' && HANKY.story.enc.state === 'ACTIVE', null, 4000), 'into the junction: a checkpoint, then they come');
  ok(await page.evaluate(() => HANKY.story.enemies.slice().sort().join() === 'brute,hopper,walker,walker') && (await card(page)).includes('CLEAR THE EXIT AREA'),
     'CLEAR THE EXIT AREA: two walkers, a hopper, a brute');
  await look(page, 0, 0.42);
  await sleep(900);
  await page.screenshot({ path: OUT + 'fin-9-fight06.png' });
  await beat(page);
  ok(await until(page, () => HANKY.story.step === 'ASCENT', null, 2000), 'beaten: the way up');
  ok(await says(page, 'You know the way now.') && (await card(page)).includes('REACH THE SURFACE'), 'GOD: "You know the way now." REACH THE SURFACE');

  /* ---- a block in the way out, then out with real keys ---- */
  await page.evaluate(() => { const L = HANKY.story.level; Sim.setVoxel(HANKY.world, L.passage.x0, L.capY, L.passage.z1, Sim.BRICK, true); });
  ok(await says(page, 'CLEAR THE EXIT OPENING', 1500), 'a block in the way out: CLEAR THE EXIT OPENING');
  await page.evaluate(() => { const L = HANKY.story.level; Sim.setVoxel(HANKY.world, L.passage.x0, L.capY, L.passage.z1, 0, true); });
  ok(await says(page, 'REACH THE SURFACE', 1500), 'gone again: REACH THE SURFACE');
  const top = L.ledges[L.ledges.length - 1];
  await put(page, top.cells[0][0] + 0.5, top.stand, top.cells[0][1] + 0.5);
  await look(page, 0, 0.42);
  await sleep(300);
  await page.keyboard.down('w');
  await page.keyboard.press('Space');
  ok(await until(page, () => HANKY.story.step === 'ENDING', null, 3000), 'W and SPACE: out over the lip, and the epilogue is ready');
  await page.keyboard.up('w');
  ok(await page.evaluate(() => HANKY.story.facts.campaignComplete && HANKY.story.tready && HANKY.story.tready.skin === 'crown' && HANKY.story.enemies.length === 0),
     'campaign complete; Tready there with the crown; nobody else');
  await sleep(1300);
  await page.screenshot({ path: OUT + 'fin-10-later.png' });
  ok(await says(page, 'Who found the way out?', 6000), 'TREADY: "Who found the way out?"');
  ok(await says(page, 'Hanky helped.', 6000), 'GARY: "I did." … "Hanky helped."');
  await page.screenshot({ path: OUT + 'fin-11-epilogue.png' });
  await page.click('#story button[data-id="next"]');
  ok(await until(page, () => HANKY.story.result, null, 2000), 'SKIP DIALOGUE: the result');
  const mr = await modal(page);
  ok(mr.includes('CAMPAIGN COMPLETE · STILL STANDING') && mr.includes('Hanky and Gary made it back to the surface.') && mr.includes('C05:') && mr.includes('C06 reset') &&
     mr.includes('KEEP EXPLORING') && mr.includes('MAIN MENU') && mr.includes('AGAIN') && mr.includes('C06: LIVE') && mr.includes('START AT C06') && !mr.includes('REPLAY CHAPTERS'),
     'CAMPAIGN COMPLETE, the recap, the numbers; KEEP EXPLORING / MAIN MENU / AGAIN / C06: LIVE / START AT C06; no REPLAY CHAPTERS');
  console.log('     ' + mr.split('\n').filter(l => /^C0|Restarts/.test(l)).join('\n     '));
  await page.screenshot({ path: OUT + 'fin-12-result.png' });
  await page.keyboard.press('Enter');
  ok(await until(page, () => HANKY.story.exploring && document.getElementById('stModal').hidden, null, 1500), 'ENTER is KEEP EXPLORING: the card goes');
  c = await card(page);
  ok(c.includes('MAIN MENU') && !c.includes('RESTART'), 'and only MAIN MENU is left on the card');
  await page.keyboard.down('a');
  await sleep(700);
  await page.keyboard.up('a');
  ok(await page.evaluate(() => HANKY.story.enemies.length === 0 && HANKY.story.step === 'RESULT'), 'walking about the epilogue: quiet');

  /* ---- live: no break, nothing topped up; a knockout and RETRY ---- */
  await press(page, 'mode');
  ok(await until(page, () => HANKY.story.step === 'ROUTE' && HANKY.story.opts.c06 === 'live', null, 2000), 'C06: LIVE — a fresh test');
  ok((await card(page)).includes('C06: LIVE'), 'the card says which');
  await put(page, 64.5, L.plat, 64.5);
  await sleep(200);
  await page.evaluate(() => Sim.dig(HANKY.world, HANKY.world.players[0], 64, HANKY.story.level.capY, 64, {}));
  await until(page, () => HANKY.story.saved === 'opened', null, 3000);
  await put(page, 64.5, L.deepFloor, 81.5);
  await until(page, () => HANKY.story.enc && HANKY.story.enc.state === 'ACTIVE', null, 4000);
  await beat(page);
  await until(page, () => HANKY.story.gary, null, 2000);
  const g2 = await page.evaluate(() => HANKY.story.gary);
  await page.evaluate(() => { const h = HANKY.world.players[0]; h.hp = 52; h.inv = 11; });
  await put(page, g2.x + 2.2, g2.y, g2.z);
  await until(page, () => HANKY.story.step === 'REUNION', null, 2000);
  await page.click('#story button[data-id="next"]');
  ok(await until(page, () => HANKY.story.step === 'TO_EXIT', null, 1500) && await modal(page) === '', 'live: no break, straight on to chapter 06');
  ok(await says(page, 'Prototype: the same world carries on.'), 'and it says so: nothing topped up');
  s = await page.evaluate(() => { const h = HANKY.world.players[0]; return { hp: h.hp, inv: h.inv }; });
  ok(s.hp === 52 && s.inv === 11, 'Hanky as he was: 52 health, 11 blocks');
  await put(page, 64.5, L.floor, 70.5);
  ok(await until(page, () => HANKY.story.enc && HANKY.story.enc.state === 'ACTIVE', null, 4000), 'the exit fight');
  await page.evaluate(() => { const h = HANKY.world.players[0]; Sim.hurt(HANKY.world, h, 999, 0, h.x, h.y, h.z, 'touch'); });
  ok(await until(page, () => HANKY.story.failed, null, 1500), 'knocked out');
  const mk = await modal(page);
  ok(mk.includes('KNOCKED OUT') && mk.includes('RETRY') && mk.includes('MAIN MENU'), 'KNOCKED OUT · RETRY / MAIN MENU');
  await page.keyboard.press('Enter');
  ok(await until(page, () => !HANKY.story.failed && HANKY.story.step === 'FIGHT06' && HANKY.world.players[0].hp === 100, null, 2000), 'RETRY: the pre-fight checkpoint, full health');
  ok(await until(page, () => HANKY.story.enc.state === 'ACTIVE', null, 4000), 'and they come again');
  await page.click('#story button[data-id="reset"]');
  const mz = await modal(page);
  ok(mz.includes("loads chapter 06's section again") && mz.includes('RESET SECTION') && mz.includes('BACK'), 'RESET SECTION asks, and says what is lost');
  await page.keyboard.press('Enter');
  ok(await until(page, () => HANKY.story.step === 'TO_EXIT' && HANKY.story.enemies.length === 0 && HANKY.world.players[0].inv === 30, null, 2000), 'reset: the section as authored, the chapter\'s loadout');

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
  ok(await plain.evaluate(() => document.getElementById('bSoloStory').textContent === 'STORY'), 'without ?proto=finale: STORY is chapter 01');
  await plain.click('#bSoloStory');
  await plain.click('#bSolo');
  ok(await until(plain, () => HANKY.story && HANKY.story.step === 'MEET' && !HANKY.story.proto, null, 4000), 'and PLAY starts it');
  await plain.close();

  /* ---- TEST VERSIONS on the front screen: no address to type ---- */
  const mctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const mp = await mctx.newPage();
  const merr = [];
  mp.on('pageerror', e => merr.push(String(e)));
  const menuReady = () => mp.waitForFunction(() => window.HANKY && HANKY.phase === 'name');
  const sel = () => mp.evaluate(() => ({
    story: document.getElementById('bSoloStory').textContent, storySel: document.getElementById('bSoloStory').classList.contains('sel'),
    open: !document.getElementById('tests').hidden, link: !document.getElementById('bTests').hidden,
    test: [...document.querySelectorAll('#tests button.sel')].map(b => b.textContent).join(), q: location.search
  }));
  await mp.goto(URL + '?server=ws%3A%2F%2Flocalhost%3A1');
  await menuReady();
  let m = await sel();
  ok(m.link && !m.open && m.story === 'STORY', 'the front screen: a TEST VERSIONS link, closed; STORY is chapter 01');
  await mp.click('#bTests');
  m = await sel();
  ok(m.open && m.test === 'STORY', 'opened: STORY, SHAFT, FINALE, FINALE FROM C06, FINALE C06 LIVE; STORY is the one loaded');
  await Promise.all([mp.waitForURL(/proto=finale/), mp.click('#tests button[data-test="proto=finale"]')]);
  await menuReady();
  m = await sel();
  ok(m.story === 'FINALE TEST' && m.storySel && m.open && m.test === 'FINALE', 'FINALE: reloaded as the FINALE TEST, picked, the list still open');
  ok(/server=/.test(m.q), 'the rest of the address is kept (' + m.q + ')');
  await mp.click('#bSolo');
  ok(await until(mp, () => HANKY.story && HANKY.story.proto === 'finale' && HANKY.story.step === 'ROUTE', null, 4000), 'and PLAY starts it');
  await mp.keyboard.press('Escape');
  await mp.keyboard.press('Escape');
  await until(mp, () => HANKY.phase === 'name', null, 2000);
  await Promise.all([mp.waitForURL(/from=c06/), mp.click('#tests button[data-test="proto=finale&from=c06"]')]);
  await menuReady();
  m = await sel();
  ok(m.story === 'FINALE TEST' && m.test === 'FINALE FROM C06', 'FINALE FROM C06: picked');
  await mp.click('#bSolo');
  ok(await until(mp, () => HANKY.story && HANKY.story.step === 'TO_EXIT', null, 4000), 'and PLAY starts at chapter 06');
  await mp.keyboard.press('Escape');
  await mp.keyboard.press('Escape');
  await until(mp, () => HANKY.phase === 'name', null, 2000);
  await Promise.all([mp.waitForURL(/c06=live/), mp.click('#tests button[data-test="proto=finale&c06=live"]')]);
  await menuReady();
  m = await sel();
  ok(m.test === 'FINALE C06 LIVE' && !/from=/.test(m.q), 'FINALE C06 LIVE: picked, and FROM C06 is gone from the address');
  await Promise.all([mp.waitForURL(/proto=shaft/), mp.click('#tests button[data-test="proto=shaft"]')]);
  await menuReady();
  m = await sel();
  ok(m.story === 'SHAFT TEST' && m.test === 'SHAFT' && !/c06=/.test(m.q), 'SHAFT: the SHAFT TEST');
  await Promise.all([mp.waitForURL(u => !/proto=/.test(String(u))), mp.click('#tests button[data-test=""]')]);
  await menuReady();
  m = await sel();
  ok(m.story === 'STORY' && m.storySel && !m.open && /server=/.test(m.q), 'STORY: back to chapter 01, the list closed again');
  await mp.click('#bSolo');
  ok(await until(mp, () => HANKY.story && HANKY.story.step === 'MEET' && !HANKY.story.proto, null, 4000), 'and PLAY starts chapter 01');
  ok(!merr.length, 'menu: no errors' + (merr.length ? ': ' + merr.join(' | ') : ''));
  await mctx.close();

  /* ---- on a phone, from chapter 06 ---- */
  const pctx = await browser.newContext({ ...devices['Pixel 5'] });
  const ph = await pctx.newPage();
  const perr = [];
  ph.on('pageerror', e => perr.push(String(e)));
  await ph.goto(URL + '?proto=finale&from=c06');
  await ph.waitForFunction(() => window.HANKY);
  const tb = await ph.evaluate(() => {
    const p = document.getElementById('tests'), r = p.getBoundingClientRect();
    return { open: !p.hidden, fits: r.left >= 0 && r.right <= innerWidth, clip: [...p.querySelectorAll('button')].filter(b => b.scrollWidth > b.clientWidth).map(b => b.textContent) };
  });
  ok(tb.open && tb.fits && !tb.clip.length, 'phone: the test versions open, on screen, every label fits' + (tb.clip.length ? ' (clipped: ' + tb.clip.join() + ')' : ''));
  await ph.screenshot({ path: OUT + 'fin-14-menu-phone.png' });
  await ph.tap('#bSoloStory');
  await ph.tap('#bSolo');
  ok(await until(ph, () => HANKY.story && HANKY.story.proto === 'finale' && HANKY.story.step === 'TO_EXIT'), 'phone, &from=c06: chapter 06 from its section');
  ok(await says(ph, 'Prototype: chapter 06 starts from its own section'), 'with the reset said, as there was no break to say it');
  const box = await ph.evaluate(() => { const r = document.getElementById('story').getBoundingClientRect(), h = document.getElementById('hotbar').getBoundingClientRect(); return { top: r.top, left: r.left, right: r.right, hb: h.bottom, w: innerWidth }; });
  ok(box.top >= box.hb && box.left >= 0 && box.right <= box.w, 'phone: the card under the hotbar, on screen');
  await sleep(1200);
  await ph.screenshot({ path: OUT + 'fin-13-phone.png' });
  ok(!perr.length, 'phone: no errors' + (perr.length ? ': ' + perr.join(' | ') : ''));
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})().catch(e => { console.log('FAIL crashed: ' + e.stack); process.exitCode = 1; });
