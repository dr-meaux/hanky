/* Chapter 06, "THE WAY OUT", in a real browser (T12).

   With chapter 05 done the menu offers all six chapters, two to a line,
   and CONTINUE STORY; chapter 06 opens in the old chamber next to Gary,
   with REACH THE EXIT PASSAGE, the reset notice and "I'll head up when
   it's clear."; with W held Hanky walks up the stair into the junction,
   where the four come after the checkpoint (CLEAR THE EXIT AREA, the count
   going down); a knockout is KNOCKED OUT and RETRY brings the fight again;
   once they are beaten, "You know the way now." and REACH THE SURFACE; a
   block in B is CLEAR THE EXIT OPENING; RESET SECTION asks, then loads the
   section again with the notice. Out at the top: "A little later...", the
   three of them on the high ground, E1 and E2 line by line with their
   labels, and the campaign's result: CAMPAIGN COMPLETE · STILL STANDING,
   "Hanky and Gary made it back to the surface.", KEEP EXPLORING, REPLAY
   CHAPTERS, MAIN MENU; saved. KEEP EXPLORING leaves him in the quiet world;
   REPLAY CHAPTERS is the menu at the chapter row. Chapter 05's CONTINUE
   STORY goes straight into it; TEST VERSIONS opens it with nothing done
   (and then there is no chapter row to go back to). A phone fits it all:
   six chapters in the row, the card with the notice, the result.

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
const st = page => page.evaluate(() => { const d = HANKY.story; return d && { chapter: d.chapter, step: d.step, facts: d.facts, view: d.view, hanky: d.hanky, gary: d.gary, tready: d.tready, things: d.things, enc: d.enc, checkpoint: d.checkpoint, failed: d.failed, resets: d.resets }; });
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
const killAll = page => page.evaluate(() => { for (const e of HANKY.world.enemies.slice()) Sim.killEnemy(HANKY.world, e, 1); });
const fight = async page => {
  await put(page, 63.5, 37, 75.5);
  await until(page, () => HANKY.story.enc && HANKY.story.enc.state === 'ACTIVE', null, 5000);
  await killAll(page);
  return until(page, () => HANKY.story.step === 'ASCENT', null, 3000);
};
const out = page => put(page, 64.5, 49, 67.5);         /* up on the high ground, north of B */
const done = n => JSON.stringify({ schemaVersion: 1, campaignRevision: 'x', completedChapterIds: ['C01', 'C02', 'C03', 'C04', 'C05', 'C06'].slice(0, n) });
const E = ['TREADY Who found the way out?', 'GARY I did.', 'GARY Hanky helped.', 'GOD Well done, Gary.',
           'GOD In the beginning, there was nothing.', 'GARY There was.', 'GOD Yes.', 'GOD In the beginning of this particular bit...'];
const RECAP = 'Hanky and Gary made it back to the surface.';

(async () => {
  const browser = await chromium.launch({ args: ARGS });
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL);
  await page.waitForFunction(() => window.HANKY && document.getElementById('bSoloStory'));

  /* ---- the menu: chapter 05 done ---- */
  await page.evaluate(s => localStorage.setItem('hanky.story', s), done(5));
  await page.click('#bSoloCoop');
  await page.click('#bSoloStory');
  const row = await page.evaluate(() => [...document.querySelectorAll('#chapters button')].map(b => b.textContent + (b.classList.contains('sel') ? '*' : '')));
  ok(row.length === 6 && row[5] === '06 · THE WAY OUT*', 'chapter 05 done: six chapters, 06 picked (' + row.join(' | ') + ')');
  const grid = await page.evaluate(() => {
    const bs = [...document.querySelectorAll('#chapters button')], r = bs.map(b => b.getBoundingClientRect());
    return { cols: new Set(r.map(x => Math.round(x.left))).size, rows: new Set(r.map(x => Math.round(x.top))).size,
             fit: bs.every(b => b.scrollWidth <= b.clientWidth + 1 && b.getBoundingClientRect().right <= innerWidth) };
  });
  ok(grid.cols === 2 && grid.rows === 3 && grid.fit, 'two to a line, three lines, every label fits');
  ok((await page.textContent('#bSolo')) === 'CONTINUE STORY' && (await page.textContent('#soloNote')) === '06 · THE WAY OUT', 'CONTINUE STORY, and which chapter it is');
  await page.screenshot({ path: OUT + 'c06-0-menu.png' });

  /* ---- in the old chamber, next to Gary ---- */
  await page.click('#bSolo');
  ok(await until(page, () => HANKY.phase === 'play' && HANKY.story && HANKY.story.chapter === 'C06'), 'CONTINUE STORY: chapter 06');
  let s = await st(page);
  ok(s.step === 'TO_EXIT' && s.hanky.y === 31 && s.hanky.inv === 10 && s.hanky.hp === 100 && s.hanky.gun === '' && s.gary && Math.abs(s.gary.x - 50.5) < 0.01 && !s.tready,
     'Hanky next to Gary in the chamber: full health, 10 blocks, the pea-shooter; Gary at his anchor');
  let c = await card(page);
  ok(c.includes('REACH THE EXIT PASSAGE') && c.includes('starts from its own section') && c.includes('not kept'), 'REACH THE EXIT PASSAGE, and the reset notice');
  ok(c.includes('RESTART CHECKPOINT') && c.includes('RESET SECTION') && c.includes('CONTROLS'), 'RESTART CHECKPOINT, RESET SECTION, CONTROLS');
  ok(await says(page, "I'll head up when it's clear.", 4000) && (await line(page)) === "GARY I'll head up when it's clear.", 'GARY: "I\'ll head up when it\'s clear."');
  await sleep(300);
  await page.screenshot({ path: OUT + 'c06-1-start.png' });
  ok(await until(page, () => !document.getElementById('story').innerText.includes('own section'), null, 12000), 'the notice goes after a while');

  /* ---- up the stair with real keys ---- */
  await put(page, 64.5, 31, 95.5);
  await look(page, 0, 0.3);                                  /* forward is (-sin yaw, -cos yaw): north */
  await sleep(200);
  await page.keyboard.down('w');
  const up = await until(page, () => HANKY.story.step === 'FIGHT', null, 6000);
  await page.keyboard.up('w');
  ok(up && (await st(page)).hanky.y === 37, 'W held: up the stair into the junction, the exit fight');
  ok(await until(page, () => HANKY.story.enc && HANKY.story.enc.state === 'ACTIVE', null, 4000), 'the checkpoint, then the fight');
  s = await st(page);
  ok(s.checkpoint === 'fight' && s.things.map(t => t.kind).sort().join() === 'brute,hopper,walker,walker', 'two walkers, a hopper and a brute');
  ok((await card(page)).includes('CLEAR THE EXIT AREA') && (await card(page)).includes('4 LEFT'), 'CLEAR THE EXIT AREA · 4 LEFT');
  await sleep(500);
  await page.screenshot({ path: OUT + 'c06-2-fight.png' });

  /* ---- knocked out: RETRY ---- */
  await page.evaluate(() => { const h = HANKY.world.players[0]; h.protT = 0; Sim.hurt(HANKY.world, h, 999, 0, h.x, h.y, h.z, 'touch'); });
  ok(await until(page, () => !document.getElementById('stModal').hidden && document.getElementById('stModal').innerText.includes('KNOCKED OUT'), null, 2000), 'knocked out: KNOCKED OUT');
  await page.click('#stModal button[data-id="retry"]');
  ok(await until(page, () => HANKY.story.enc && HANKY.story.enc.state === 'ACTIVE' && !HANKY.story.failed && HANKY.story.hanky.hp === 100, null, 4000), 'RETRY: back before the fight, the four again');
  await page.evaluate(() => Sim.killEnemy(HANKY.world, HANKY.world.enemies[0], 1));
  ok(await says(page, '3 LEFT', 2000), 'one beaten: 3 LEFT');
  await killAll(page);
  ok(await until(page, () => HANKY.story.step === 'ASCENT', null, 3000), 'all four: the way up');
  ok(await says(page, 'You know the way now.', 4000) && (await line(page)) === 'GOD You know the way now.', 'GOD: "You know the way now."');
  ok((await card(page)).includes('REACH THE SURFACE'), 'REACH THE SURFACE');
  await look(page, 0.4, -0.9);
  await sleep(600);
  await page.screenshot({ path: OUT + 'c06-3-up.png' });

  /* ---- B blocked, then RESET SECTION ---- */
  await page.evaluate(() => Sim.setVoxel(HANKY.world, 63, 48, 73, Sim.BRICK, true));
  ok(await says(page, 'CLEAR THE EXIT OPENING', 2000), 'a block in B: CLEAR THE EXIT OPENING');
  await page.click('#story button[data-id="reset"]');
  ok((await modal(page)).includes('loads the section again') && (await modal(page)).includes('RESET SECTION') && (await modal(page)).includes('BACK'), 'RESET SECTION asks first');
  await page.click('#stModal button[data-id="yes"]');
  ok(await until(page, () => HANKY.story.step === 'TO_EXIT' && HANKY.story.resets === 1 && HANKY.story.hanky.y === 31, null, 3000) &&
     await page.evaluate(() => document.getElementById('stModal').hidden && !Sim.solidAt(HANKY.world, 63, 48, 73)), 'yes: the section again, B open, by Gary');
  ok((await card(page)).includes('own section'), 'and the notice again');

  /* ---- out, and the ending ---- */
  await fight(page);
  await out(page);
  ok(await until(page, () => HANKY.story.step === 'ENDING', null, 3000), 'up top, B clear, the fight over: out');
  s = await st(page);
  ok(s.facts.campaignComplete && s.tready && Math.abs(s.hanky.x - 67.5) < 0.01 && Math.abs(s.gary.x - 64.5) < 0.01 && Math.abs(s.tready.x - 61.5) < 0.01,
     'the three of them on the high ground; the campaign complete');
  ok(await page.evaluate(() => JSON.parse(localStorage.getItem('hanky.story')).completedChapterIds.includes('C06')), 'saved: chapter 06 done');
  await sleep(400);
  await page.screenshot({ path: OUT + 'c06-4-later.png' });
  const said = await lines(page, E[E.length - 1], 45000);
  ok(said.join(' / ') === E.join(' / '), 'E1 then E2, in order, with their labels (' + said.length + ' lines)');
  await page.screenshot({ path: OUT + 'c06-5-ending.png' });
  ok(await until(page, () => HANKY.story.result, null, 8000), 'then the result');
  const m = await modal(page);
  ok(m.includes('CAMPAIGN COMPLETE · STILL STANDING') && m.includes(RECAP) && m.includes('KEEP EXPLORING') && m.includes('REPLAY CHAPTERS') && m.includes('MAIN MENU') &&
     await page.evaluate(() => document.querySelector('#stModal button.pri').dataset.id === 'explore'),
     'CAMPAIGN COMPLETE · STILL STANDING, the recap; KEEP EXPLORING first, REPLAY CHAPTERS, MAIN MENU');
  await page.screenshot({ path: OUT + 'c06-6-result.png' });

  /* ---- KEEP EXPLORING ---- */
  await page.click('#stModal button[data-id="explore"]');
  ok(await page.evaluate(() => document.getElementById('stModal').hidden && HANKY.phase === 'play'), 'KEEP EXPLORING: the result goes, he stays');
  c = await card(page);
  ok(c.includes('MAIN MENU') && !c.includes('RESET SECTION') && !c.includes('REACH'), 'only MAIN MENU on the card');
  const x0 = (await st(page)).hanky;
  await look(page, Math.PI, 0.3);
  await page.keyboard.down('w'); await sleep(800); await page.keyboard.up('w');
  await sleep(2000);
  const x1 = (await st(page)).hanky;
  ok(Math.hypot(x1.x - x0.x, x1.z - x0.z) > 1 && !(await st(page)).things.length && (await page.evaluate(() => HANKY.world.enemies.length)) === 0, 'he walks about; nothing comes');
  await page.screenshot({ path: OUT + 'c06-7-explore.png' });
  await page.click('#story button[data-id="menu"]');
  ok(await until(page, () => HANKY.phase === 'name' && !HANKY.story, null, 2000), 'MAIN MENU: the session ends');
  await page.click('#bSoloStory');
  const row6 = await page.evaluate(() => [...document.querySelectorAll('#chapters button')].map(b => b.dataset.ch + (b.classList.contains('sel') ? '*' : '')).join('|'));
  ok(row6 === 'C01|C02|C03|C04|C05|C06*' && (await page.textContent('#bSolo')) === 'REPLAY CHAPTER', 'all six done: REPLAY CHAPTER (chapter 06)');

  /* ---- replayed, the ending skipped: REPLAY CHAPTERS ---- */
  await page.click('#bSolo');
  ok(await until(page, () => HANKY.story && HANKY.story.chapter === 'C06' && HANKY.story.step === 'TO_EXIT', null, 4000), 'REPLAY CHAPTER: chapter 06 again');
  await fight(page); await out(page);
  await until(page, () => HANKY.story.step === 'ENDING', null, 3000);
  let skips = 0;
  for (let i = 0; i < 80 && !(await page.evaluate(() => HANKY.story.result)); i++) {
    if (await page.evaluate(() => !!document.querySelector('#story button[data-id="skipTalk"]'))) { await page.click('#story button[data-id="skipTalk"]'); skips++; }
    await sleep(150);
  }
  ok(skips === 1 && (await modal(page)).includes('CAMPAIGN COMPLETE') && (await modal(page)).includes(RECAP), 'SKIP DIALOGUE once: the rest of the ending goes, the same result');
  await page.click('#stModal button[data-id="chapters"]');
  ok(await until(page, () => HANKY.phase === 'name' && !HANKY.story && !document.getElementById('chapters').hidden, null, 2000) &&
     await page.evaluate(() => { const r = document.getElementById('chapters').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }),
     'REPLAY CHAPTERS: the menu, with the chapter row in view');
  await page.click('#chapters button[data-ch="C02"]');
  ok((await page.textContent('#bSolo')) === 'REPLAY CHAPTER' && (await page.textContent('#soloNote')) === '02 · THE KING OF SOMEWHERE', 'and any of them to pick');

  /* ---- chapter 05's CONTINUE STORY goes straight into chapter 06 ---- */
  await page.click('#chapters button[data-ch="C05"]');
  await page.click('#bSolo');
  ok(await until(page, () => HANKY.story && HANKY.story.chapter === 'C05', null, 4000), 'chapter 05 picked: chapter 05');
  await page.evaluate(() => HANKY.story.press('next'));
  ok(await until(page, () => HANKY.story && HANKY.story.chapter === 'C06' && HANKY.story.step === 'TO_EXIT' && HANKY.world.players.length === 2, null, 3000), 'CONTINUE STORY: chapter 06, in its own section');
  ok(await page.evaluate(() => !document.getElementById('story').hidden && document.getElementById('stModal').hidden) && (await card(page)).includes('own section'),
     'one card, no leftover question, the notice on it');
  await page.click('#quit');
  ok(!errors.length, 'no errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();

  /* ---- TEST VERSIONS: chapter 06 with nothing done ---- */
  const tctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const tp = await tctx.newPage();
  const terr = [];
  tp.on('pageerror', e => terr.push(String(e)));
  await tp.goto(URL);
  await tp.waitForFunction(() => window.HANKY);
  await tp.evaluate(() => localStorage.removeItem('hanky.story'));
  await tp.click('#bTests');
  await tp.click('#tests button[data-test="chapter=c06"]');
  await tp.waitForFunction(() => window.HANKY && /chapter=c06/.test(location.search));
  ok(await tp.evaluate(() => document.querySelector('#tests button[data-test="chapter=c06"]').classList.contains('sel')), 'TEST VERSIONS · CHAPTER 06: picked, the page reloaded with it');
  ok((await tp.textContent('#bSolo')) === 'CONTINUE STORY' && (await tp.evaluate(() => document.getElementById('chapters').hidden)), 'STORY is chapter 06, nothing before it done');
  await tp.click('#bSolo');
  ok(await until(tp, () => HANKY.story && HANKY.story.chapter === 'C06' && HANKY.story.step === 'TO_EXIT', null, 3000), 'and plays it');
  await fight(tp); await out(tp);
  await until(tp, () => HANKY.story.step === 'ENDING', null, 3000);
  await until(tp, () => !!document.querySelector('#story button[data-id="skipTalk"]'), null, 6000);
  await tp.click('#story button[data-id="skipTalk"]');
  ok(await until(tp, () => HANKY.story.result, null, 5000), 'through to the result');
  const tm = await modal(tp);
  ok(tm.includes('KEEP EXPLORING') && tm.includes('MAIN MENU') && !tm.includes('REPLAY CHAPTERS'), 'no chapter row to go back to: KEEP EXPLORING and MAIN MENU, no REPLAY CHAPTERS');
  ok(!terr.length, 'no errors' + (terr.length ? ': ' + terr.join(' | ') : ''));
  await tctx.close();

  /* ---- a phone ---- */
  const pctx = await browser.newContext({ ...devices['iPhone 13'] });
  const ph = await pctx.newPage();
  const perr = [];
  ph.on('pageerror', e => perr.push(String(e)));
  await ph.goto(URL);
  await ph.waitForFunction(() => window.HANKY);
  await ph.evaluate(s => localStorage.setItem('hanky.story', s), done(5));
  await ph.reload();
  await ph.waitForFunction(() => window.HANKY);
  await ph.tap('#bSoloCoop');
  await ph.tap('#bSoloStory');
  const cr = await ph.evaluate(() => {
    const p = document.getElementById('chapters'), r = p.getBoundingClientRect();
    return { n: p.querySelectorAll('button').length, fits: r.left >= 0 && r.right <= innerWidth,
             clip: [...p.querySelectorAll('button')].filter(b => b.scrollWidth > b.clientWidth || b.getBoundingClientRect().right > innerWidth).map(b => b.textContent) };
  });
  ok(cr.n === 6 && cr.fits && !cr.clip.length, 'phone: the six chapters on screen, every label fits' + (cr.clip.length ? ' (clipped: ' + cr.clip.join() + ')' : ''));
  await ph.screenshot({ path: OUT + 'c06-8-menu-phone.png' });
  await ph.tap('#bTests');
  const tr = await ph.evaluate(() => [...document.querySelectorAll('#tests button')].filter(b => b.scrollWidth > b.clientWidth + 1 || b.getBoundingClientRect().right > innerWidth).map(b => b.textContent));
  ok(!tr.length, 'phone: every TEST VERSIONS label fits' + (tr.length ? ' (clipped: ' + tr.join() + ')' : ''));
  await ph.tap('#bTests');
  await ph.tap('#bSolo');
  ok(await until(ph, () => HANKY.story && HANKY.story.chapter === 'C06', null, 4000), 'phone: chapter 06');
  const fits = async () => ph.evaluate(() => { const r = document.getElementById('story').getBoundingClientRect(), h = document.getElementById('hotbar').getBoundingClientRect(); return r.top >= h.bottom && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; });
  ok(await says(ph, "I'll head up when it's clear.", 4000) && (await card(ph)).includes('own section') && await fits(), 'phone: the card with the notice and Gary\'s line, under the hotbar, on screen');
  await ph.screenshot({ path: OUT + 'c06-9-phone.png' });
  await fight(ph);
  ok(await says(ph, 'REACH THE SURFACE', 3000) && await fits(), 'phone: REACH THE SURFACE fits');
  await out(ph);
  await until(ph, () => HANKY.story.step === 'ENDING', null, 3000);
  ok(await says(ph, 'Who found the way out?', 6000) && await fits(), 'phone: the ending fits');
  await ph.screenshot({ path: OUT + 'c06-10-phone-ending.png' });
  await ph.tap('#story button[data-id="skipTalk"]');
  ok(await until(ph, () => HANKY.story.result, null, 5000), 'phone: through to the result');
  const pm = await ph.evaluate(() => { const b = document.getElementById('stModal').getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight; });
  ok(pm, 'phone: the result on screen');
  await ph.screenshot({ path: OUT + 'c06-11-phone-result.png' });
  ok(!perr.length, 'phone: no errors' + (perr.length ? ': ' + perr.join(' | ') : ''));
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})().catch(e => { console.log('FAIL crashed: ' + e.stack); process.exitCode = 1; });
