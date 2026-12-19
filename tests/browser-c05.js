/* Chapter 05, "THE WAY IN", in a real browser (T12).

   With chapter 04 done the menu offers five chapters and CONTINUE STORY;
   chapter 05 opens on the high ground by B with OPEN THE OLD ENTRANCE and
   GOD's "Try underneath that.", the hint about the covering after 15 s;
   one block out of the cap and the rest gives way, Hanky falls in, "Yes.
   That's the one.", FOLLOW THE OLD PASSAGE and RESTART CHECKPOINT; with W
   held he walks across the junction and down the stair into the old
   chamber, where the four come after the checkpoint (CLEAR THE AREA, the
   count going down); a knockout is KNOCKED OUT and RETRY brings the fight
   again; once they are beaten, FIND GARY with Gary marked; next to him the
   reunion line by line with its labels, and the result GARY FOUND · RETURN
   TO THE SURFACE with the recap and CONTINUE STORY first, saved. Replayed and skipped, the same
   result. Chapter 04's CONTINUE STORY goes straight into it; TEST VERSIONS
   opens it with nothing done. A phone fits it all: five chapters in the
   row, the card, the result.

   Needs the game served (npm start, or HANKY_URL=...); OUT= for the
   screenshots. Exits non-zero on a failure. */
'use strict';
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
const says = (page, text, ms) => until(page, t => document.getElementById('story').innerText.includes(t), text, ms || 8000);
const st = page => page.evaluate(() => { const d = HANKY.story; return d && { chapter: d.chapter, step: d.step, facts: d.facts, now: d.now, view: d.view, hanky: d.hanky, gary: d.gary, things: d.things, enc: d.enc, checkpoint: d.checkpoint, failed: d.failed }; });
const put = (page, x, y, z) => page.evaluate(([x, y, z]) => {
  const h = HANKY.world.players[0];
  h.x = x; h.y = y; h.z = z; h.vx = h.vy = h.vz = 0; h.teleport++;
}, [x, y, z]);
const look = (page, yaw, pitch) => page.evaluate(([y, p]) => { HANKY.Render.cam.yaw = y; HANKY.Render.cam.pitch = p; }, [yaw, pitch]);
const line = page => page.evaluate(() => { const s = document.querySelector('#story .say'); return s ? s.innerText.replace(/\s+/g, ' ').trim() : ''; });
async function lines(page, last, ms) {
  const said = [], t0 = Date.now();
  while (Date.now() - t0 < (ms || 40000)) {
    const l = await line(page);
    if (l && said[said.length - 1] !== l) said.push(l);
    if (l === last) break;
    await sleep(80);
  }
  return said;
}
const digCap = page => page.evaluate(() => { const w = HANKY.world; return Sim.dig(w, w.players[0], 64, 48, 73, {}); });
const killAll = page => page.evaluate(() => { for (const e of HANKY.world.enemies.slice()) Sim.killEnemy(HANKY.world, e, 1); });
const DONE_C04 = JSON.stringify({ schemaVersion: 1, campaignRevision: 'x', completedChapterIds: ['C01', 'C02', 'C03', 'C04'] });
const REUNION = ['GARY Hello again.', 'GARY I found the bottom of the other passage.', 'GARY It was blocked at the top.',
                 "GOD That's the passage I covered.", 'GARY Shall we go up, then?'];
const RECAP = 'Gary found the other end of the passage. Clear the way back.';

(async () => {
  const browser = await chromium.launch({ args: ARGS });
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL);
  await page.waitForFunction(() => window.HANKY && document.getElementById('bSoloStory'));

  /* ---- the menu: chapter 04 done ---- */
  await page.evaluate(s => localStorage.setItem('hanky.story', s), DONE_C04);
  await page.click('#bSoloCoop');
  await page.click('#bSoloStory');
  const row = await page.evaluate(() => [...document.querySelectorAll('#chapters button')].map(b => b.textContent + (b.classList.contains('sel') ? '*' : '')));
  ok(row.length === 5 && row[4] === '05 · THE WAY IN*', 'chapter 04 done: five chapters, 05 picked (' + row.join(' | ') + ')');
  const fit = await page.evaluate(() => [...document.querySelectorAll('#chapters button')].every(b => b.scrollWidth <= b.clientWidth + 1 && b.getBoundingClientRect().right <= innerWidth));
  ok(fit, 'every label fits');
  ok((await page.textContent('#bSolo')) === 'CONTINUE STORY' && (await page.textContent('#soloNote')) === '05 · THE WAY IN', 'CONTINUE STORY, and which chapter it is');
  await page.screenshot({ path: OUT + 'c05-0-menu.png' });

  /* ---- on the high ground by B ---- */
  await page.click('#bSolo');
  ok(await until(page, () => HANKY.phase === 'play' && HANKY.story && HANKY.story.chapter === 'C05'), 'CONTINUE STORY: chapter 05');
  let s = await st(page);
  ok(s.step === 'OPEN' && s.hanky.y === 49 && s.hanky.inv === 10 && !s.gary && await page.evaluate(() => HANKY.world.players.length === 1),
     'Hanky on the high ground with B ahead, 10 blocks, nobody else');
  ok(s.view.obj === 'C05_H01' && s.view.mark === 'cap' && (await card(page)).includes('OPEN THE OLD ENTRANCE'), 'OPEN THE OLD ENTRANCE, B marked');
  ok(await says(page, 'Try underneath that.', 3000) && (await line(page)) === 'GOD Try underneath that.', 'GOD: "Try underneath that."');
  await sleep(400);
  await page.screenshot({ path: OUT + 'c05-1-start.png' });
  ok(!(await card(page)).includes('Remove the ground'), 'no hint about the covering yet');
  ok(await says(page, 'Remove the ground covering the old entrance.', 16000), '15 s with B covered: "Remove the ground covering the old entrance."');

  /* ---- B opened ---- */
  await put(page, 64.5, 49, 73.5);
  await sleep(300);
  ok(await digCap(page), 'standing on the cap: one dig');
  ok(await until(page, () => HANKY.story.step === 'DESCEND' && HANKY.story.checkpoint === 'opened', null, 4000), 'the rest gives way, he falls in: B open, a checkpoint when he lands');
  ok(await says(page, "Yes. That's the one.", 3000), 'GOD: "Yes. That\'s the one."');
  const c = await card(page);
  ok(c.includes('FOLLOW THE OLD PASSAGE') && c.includes('RESTART CHECKPOINT'), 'FOLLOW THE OLD PASSAGE, and RESTART CHECKPOINT');
  await look(page, Math.PI, 0.3);
  await sleep(600);
  await page.screenshot({ path: OUT + 'c05-2-junction.png' });

  /* ---- down with real keys ---- */
  await page.keyboard.down('w');
  const down = await until(page, () => HANKY.story.step === 'FIGHT', null, 6000);
  await page.keyboard.up('w');
  s = await st(page);
  ok(down && s.facts.chamberReached && s.hanky.y === 31, 'W held: across the junction, down the stair, into the old chamber');
  ok(await until(page, () => HANKY.story.enc && HANKY.story.enc.state === 'ACTIVE', null, 4000), 'the checkpoint, then the fight');
  s = await st(page);
  ok(s.checkpoint === 'fight' && s.things.map(t => t.kind).sort().join() === 'hopper,walker,walker,walker', 'three walkers and a hopper');
  ok((await card(page)).includes('CLEAR THE AREA') && (await card(page)).includes('4 LEFT'), 'CLEAR THE AREA · 4 LEFT');
  await look(page, 0, 0.35);
  await sleep(500);
  await page.screenshot({ path: OUT + 'c05-3-fight.png' });

  /* ---- knocked out: RETRY ---- */
  await page.evaluate(() => { const h = HANKY.world.players[0]; Sim.hurt(HANKY.world, h, 999, 0, h.x, h.y, h.z, 'touch'); });
  ok(await until(page, () => !document.getElementById('stModal').hidden && document.getElementById('stModal').innerText.includes('KNOCKED OUT'), null, 2000), 'knocked out: KNOCKED OUT');
  await page.click('#stModal button[data-id="retry"]');
  ok(await until(page, () => HANKY.story.enc && HANKY.story.enc.state === 'ACTIVE' && !HANKY.story.failed && HANKY.story.hanky.hp === 100, null, 4000) &&
     await page.evaluate(() => document.getElementById('stModal').hidden), 'RETRY: back before the fight, full health, the four again');
  await page.evaluate(() => { const e = HANKY.world.enemies[0]; Sim.killEnemy(HANKY.world, e, 1); });
  ok(await says(page, '3 LEFT', 2000), 'one beaten: 3 LEFT');
  await killAll(page);
  ok(await until(page, () => HANKY.story.step === 'FIND' && !!HANKY.story.gary, null, 3000), 'all four: Gary is there now');
  ok(await says(page, 'FIND GARY', 1000), 'FIND GARY');
  s = await st(page);
  ok(Math.hypot(s.gary.x - 53.5, s.gary.z - 98.5) < 0.01 && s.view.mark === 'gary', 'near the niche mouth, marked');
  await put(page, 57.5, 31, 98.5);
  await look(page, Math.PI / 2, 0.3);              // forward is (-sin yaw, -cos yaw): towards -x
  await sleep(700);
  await page.screenshot({ path: OUT + 'c05-4-gary.png' });

  /* ---- the reunion, with real keys to him ---- */
  await page.keyboard.down('w');
  const met = await until(page, () => HANKY.story.step === 'DONE', null, 3000);
  await page.keyboard.up('w');
  ok(met, 'W towards him: found');
  ok(await page.evaluate(() => HANKY.story.facts.garyFound && HANKY.story.gary &&
     !document.querySelector('#story .obj,#story .left,#story .hint,#story .keys') &&
     document.getElementById('stModal').hidden),
     'the reunion clears old objective, combat count, hints and help; no result modal over the greeting');
  const said = await lines(page, REUNION[REUNION.length - 1], 30000);
  ok(said.join(' / ') === REUNION.join(' / '), 'the reunion in order, GARY and GOD (' + said.length + ' lines)');
  await sleep(300);
  await page.screenshot({ path: OUT + 'c05-5-reunion.png' });
  ok(await until(page, () => HANKY.story.result, null, 8000), 'then the result');
  const m = await modal(page);
  ok(m.includes('GARY FOUND · RETURN TO THE SURFACE') && m.includes(RECAP) && !m.includes('More chapters are not available yet.') && m.includes('MAIN MENU') && m.includes('REPLAY CHAPTER') &&
     await page.evaluate(() => document.querySelector('#stModal button.pri').dataset.id === 'next' && document.querySelector('#stModal button.pri').textContent.includes('CONTINUE STORY')),
     'GARY FOUND · RETURN TO THE SURFACE, the recap; CONTINUE STORY first (chapter 06 is installed), MAIN MENU, REPLAY CHAPTER');
  ok(await page.evaluate(() => JSON.parse(localStorage.getItem('hanky.story')).completedChapterIds.includes('C05') && HANKY.story.saved), 'saved: chapter 05 done');
  await page.screenshot({ path: OUT + 'c05-6-result.png' });

  /* ---- replayed, everything skipped ---- */
  await page.click('#stModal button[data-id="replay"]');
  ok(await until(page, () => HANKY.story && HANKY.story.chapter === 'C05' && HANKY.story.step === 'OPEN' && !HANKY.story.result, null, 3000), 'REPLAY CHAPTER: from the top');
  if (await page.evaluate(() => Sound.on)) await page.click('#mute');
  ok(await page.evaluate(() => !Sound.on), 'silent replay: SOUND OFF using the in-game control');
  await put(page, 64.5, 49, 73.5); await sleep(300); await digCap(page);
  await until(page, () => HANKY.story.step === 'DESCEND', null, 4000);
  await put(page, 64.5, 31, 92.5);
  await until(page, () => HANKY.story.enc && HANKY.story.enc.state === 'ACTIVE', null, 5000);
  await killAll(page);
  await until(page, () => !!HANKY.story.gary, null, 3000);
  await page.evaluate(() => { const g = HANKY.story.gary; const h = HANKY.world.players[0]; h.x = g.x + 2; h.z = g.z; h.y = g.y; h.teleport++; });
  let skips = 0;
  for (let i = 0; i < 60 && !(await page.evaluate(() => HANKY.story.result)); i++) {
    if (await page.evaluate(() => !!document.querySelector('#story button[data-id="skipTalk"]'))) { await page.click('#story button[data-id="skipTalk"]'); skips++; }
    await sleep(150);
  }
  ok(skips > 0 && (await modal(page)).includes('GARY FOUND') && (await modal(page)).includes(RECAP), 'the reunion skipped: the same result (' + skips + ' skips)');
  await page.click('#stModal button[data-id="menu"]');
  ok(await until(page, () => HANKY.phase === 'name' && !HANKY.story, null, 2000), 'MAIN MENU: the session ends');
  await page.click('#bSoloStory');
  const row5 = await page.evaluate(() => [...document.querySelectorAll('#chapters button')].map(b => b.dataset.ch + (b.classList.contains('sel') ? '*' : '')).join('|'));
  ok(row5 === 'C01|C02|C03|C04|C05|C06*' && (await page.textContent('#bSolo')) === 'CONTINUE STORY', 'all five done: chapter 06 is next, CONTINUE STORY (' + row5 + ')');

  /* ---- chapter 04's CONTINUE STORY goes straight into chapter 05 ---- */
  await page.click('#chapters button[data-ch="C04"]');
  await page.click('#bSolo');
  ok(await until(page, () => HANKY.story && HANKY.story.chapter === 'C04', null, 4000), 'chapter 04 picked: chapter 04');
  await page.evaluate(() => HANKY.story.press('next'));
  ok(await until(page, () => HANKY.story && HANKY.story.chapter === 'C05' && HANKY.world.players.length === 1, null, 3000), 'CONTINUE STORY: chapter 05, in its own world');
  ok(await page.evaluate(() => !document.getElementById('story').hidden && document.getElementById('stModal').hidden), 'one card, no leftover question');
  await page.click('#quit');
  ok(!errors.length, 'no errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();

  /* ---- TEST VERSIONS: chapter 05 with nothing done ---- */
  const tctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const tp = await tctx.newPage();
  const terr = [];
  tp.on('pageerror', e => terr.push(String(e)));
  await tp.goto(URL);
  await tp.waitForFunction(() => window.HANKY);
  await tp.evaluate(() => localStorage.removeItem('hanky.story'));
  await tp.click('#bTests');
  await tp.click('#tests button[data-test="chapter=c05"]');
  await tp.waitForFunction(() => window.HANKY && /chapter=c05/.test(location.search));
  ok(await tp.evaluate(() => document.querySelector('#tests button[data-test="chapter=c05"]').classList.contains('sel')), 'TEST VERSIONS · CHAPTER 05: picked, the page reloaded with it');
  ok((await tp.textContent('#bSolo')) === 'CONTINUE STORY' && (await tp.evaluate(() => document.getElementById('chapters').hidden)), 'STORY is chapter 05, nothing before it done');
  await tp.click('#bSolo');
  ok(await until(tp, () => HANKY.story && HANKY.story.chapter === 'C05' && HANKY.story.step === 'OPEN', null, 3000), 'and plays it');
  if (await tp.evaluate(() => Sound.on)) await tp.click('#mute');
  await put(tp, 64.5, 49, 73.5); await sleep(300); await digCap(tp);
  await until(tp, () => HANKY.story.step === 'DESCEND', null, 4000);
  await put(tp, 64.5, 31, 92.5); await until(tp, () => HANKY.story.enc && HANKY.story.enc.state === 'ACTIVE', null, 5000);
  await put(tp, 51.5, 31, 98.5);
  ok(await tp.evaluate(() => HANKY.story.step === 'FIGHT' && !HANKY.story.gary), 'fresh C05, early at niche: no reunion during combat');
  await killAll(tp);
  ok(await says(tp, 'Hello again.', 4000) && await tp.evaluate(() => !Sound.on), 'fresh C05 with sound off: greeting subtitle, no practice required');
  await tp.click('#story button[data-id="skipTalk"]');
  ok(await until(tp, () => HANKY.story.result, null, 4000) && (await modal(tp)).includes(RECAP), 'fresh C05 with sound off and skipped greeting: same return goal');
  ok(!terr.length, 'no errors' + (terr.length ? ': ' + terr.join(' | ') : ''));
  await tctx.close();

  /* ---- a phone ---- */
  const pctx = await browser.newContext({ ...devices['iPhone 13'] });
  const ph = await pctx.newPage();
  const perr = [];
  ph.on('pageerror', e => perr.push(String(e)));
  await ph.goto(URL);
  await ph.waitForFunction(() => window.HANKY);
  await ph.evaluate(s => localStorage.setItem('hanky.story', s), DONE_C04);
  await ph.reload();
  await ph.waitForFunction(() => window.HANKY);
  await ph.tap('#bSoloCoop');
  await ph.tap('#bSoloStory');
  const cr = await ph.evaluate(() => {
    const p = document.getElementById('chapters'), r = p.getBoundingClientRect();
    return { n: p.querySelectorAll('button').length, fits: r.left >= 0 && r.right <= innerWidth,
             clip: [...p.querySelectorAll('button')].filter(b => b.scrollWidth > b.clientWidth || b.getBoundingClientRect().right > innerWidth).map(b => b.textContent) };
  });
  ok(cr.n === 5 && cr.fits && !cr.clip.length, 'phone: the five chapters on screen, every label fits' + (cr.clip.length ? ' (clipped: ' + cr.clip.join() + ')' : ''));
  await ph.screenshot({ path: OUT + 'c05-7-menu-phone.png' });
  await ph.tap('#bSolo');
  ok(await until(ph, () => HANKY.story && HANKY.story.chapter === 'C05', null, 4000), 'phone: chapter 05');
  const fits = async () => ph.evaluate(() => { const r = document.getElementById('story').getBoundingClientRect(), h = document.getElementById('hotbar').getBoundingClientRect(); return r.top >= h.bottom && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; });
  ok(await says(ph, 'Try underneath that.', 3000) && await fits(), 'phone: the card under the hotbar, on screen, with GOD\'s line');
  await ph.screenshot({ path: OUT + 'c05-8-phone.png' });
  await put(ph, 64.5, 49, 73.5); await sleep(300); await digCap(ph);
  await until(ph, () => HANKY.story.step === 'DESCEND', null, 4000);
  await put(ph, 64.5, 31, 92.5);
  await until(ph, () => HANKY.story.enc && HANKY.story.enc.state === 'ACTIVE', null, 5000);
  ok(await says(ph, '4 LEFT', 2000) && await fits(), 'phone: CLEAR THE AREA · 4 LEFT fits');
  await killAll(ph);
  await until(ph, () => !!HANKY.story.gary, null, 3000);
  await ph.evaluate(() => { const g = HANKY.story.gary; const h = HANKY.world.players[0]; h.x = g.x + 2; h.z = g.z; h.y = g.y; h.teleport++; });
  ok(await says(ph, 'Hello again.', 4000) && await fits(), 'phone: the reunion fits');
  await ph.tap('#story button[data-id="skipTalk"]');
  ok(await until(ph, () => HANKY.story.result, null, 5000), 'phone: through to the result');
  const pm = await ph.evaluate(() => { const b = document.getElementById('stModal').getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight; });
  ok(pm, 'phone: the result on screen');
  await ph.screenshot({ path: OUT + 'c05-9-phone-result.png' });
  ok(!perr.length, 'phone: no errors' + (perr.length ? ': ' + perr.join(' | ') : ''));
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})().catch(e => { console.log('FAIL crashed: ' + e.stack); process.exitCode = 1; });
