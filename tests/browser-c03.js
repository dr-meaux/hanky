/* Chapter 03, "A HOLE NEW WORLD", in a real browser (T10).

   With chapter 02 done the menu offers all three chapters and CONTINUE
   STORY; chapter 03 opens at the head of passage A with Gary's line and
   EXPLORE BELOW THE SURFACE; the fall at its foot is dug through, the
   chamber gives OPEN THE BURIED CHEST and the narrator's view, the chest
   is dug to and stepped on and the drill is really in hand; the cave
   beyond makes it RETURN TO THE SURFACE; back with Gary the reveal and his
   departure are said in order, "A little later..." puts walkers in A and
   takes Gary away, Tready's scene follows in order, and the result gives
   CHAPTER 03 COMPLETE with what it came to and offers chapter 04 first
   (CONTINUE STORY). SKIP DIALOGUE drops the rest of an exchange and the chapter still
   ends the same. Chapter 02's CONTINUE STORY goes straight into it, and
   TEST VERSIONS opens it with nothing done. A phone fits it all, the long
   goal at the end too.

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
const st = page => page.evaluate(() => { const d = HANKY.story; return d && { chapter: d.chapter, step: d.step, facts: d.facts, at: d.at, view: d.view, hanky: d.hanky, actors: d.actors, tready: d.tready, gary: d.gary, things: d.things }; });
const put = (page, x, y, z) => page.evaluate(([x, y, z]) => {
  const h = HANKY.world.players[0];
  h.x = x; h.y = y; h.z = z; h.vx = h.vy = h.vz = 0; h.teleport++;
}, [x, y, z]);
const dig = (page, cells) => page.evaluate(cells => { const w = HANKY.world, h = w.players[0]; return cells.map(([x, y, z]) => Sim.dig(w, h, x, y, z, {})); }, cells);
/* the card's spoken line, as WHO text */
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
const DONE_C02 = JSON.stringify({ schemaVersion: 1, campaignRevision: 'x', completedChapterIds: ['C01', 'C02'] });

(async () => {
  const browser = await chromium.launch({ args: ARGS });
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL);
  await page.waitForFunction(() => window.HANKY && document.getElementById('bSoloStory'));

  /* ---- the menu: chapter 02 done ---- */
  await page.evaluate(s => localStorage.setItem('hanky.story', s), DONE_C02);
  await page.click('#bSoloCoop');
  await page.click('#bSoloStory');
  const row = await page.evaluate(() => [...document.querySelectorAll('#chapters button')].map(b => b.textContent + (b.classList.contains('sel') ? '*' : '')));
  ok(row.join('|') === '01 · THE FIRST DAY|02 · THE KING OF SOMEWHERE|03 · A HOLE NEW WORLD*', 'chapter 02 done: three chapters, 03 picked (' + row.join(' | ') + ')');
  ok((await page.textContent('#bSolo')) === 'CONTINUE STORY' && (await page.textContent('#soloNote')) === '03 · A HOLE NEW WORLD', 'CONTINUE STORY, and which chapter it is');
  await page.screenshot({ path: OUT + 'c03-0-menu.png' });

  /* ---- the head of passage A ---- */
  await page.click('#bSolo');
  ok(await until(page, () => HANKY.phase === 'play' && HANKY.story && HANKY.story.chapter === 'C03'), 'CONTINUE STORY: chapter 03');
  let s = await st(page);
  ok(s.step === 'EXPLORE' && s.gary && s.gary.name === 'GARY' && s.tready && s.tready.name === 'TREADY', 'Gary and Tready at the head of A');
  ok(await says(page, 'EXPLORE BELOW THE SURFACE', 2000), 'EXPLORE BELOW THE SURFACE from the first frame');
  ok(await says(page, "You found the box. I'll find the way out.", 3000) && (await card(page)).includes('GARY'), 'GARY: "You found the box. I\'ll find the way out."');
  ok(await page.evaluate(() => !!document.querySelector('#story button[data-id="skipTalk"]')), 'SKIP DIALOGUE while he talks');
  ok(s.view.mark === 'mouth', 'the fall at the foot of A marked');
  await sleep(600);
  await page.screenshot({ path: OUT + 'c03-1-start.png' });

  /* ---- down A, through the fall ---- */
  await put(page, 64.5, 31, 69.5);
  ok(await until(page, () => HANKY.story.at.cutting, null, 2000) && await says(page, 'Hold left mouse button or F', 2000), 'at the fall: the dig hint');
  ok((await dig(page, [[64, 31, 71], [64, 32, 71], [64, 31, 72], [64, 32, 72]])).every(Boolean), 'four blocks dug through it');
  await put(page, 64.5, 31, 76.5);
  ok(await until(page, () => HANKY.story.facts.lowerReached, null, 2000), 'into the chamber');
  ok(await says(page, 'OPEN THE BURIED CHEST', 2000), 'OPEN THE BURIED CHEST');
  ok(await says(page, 'An excellent view of the inside of the ground.', 6000), 'NARRATOR: "An excellent view of the inside of the ground."');
  await page.evaluate(() => { HANKY.Render.cam.yaw = Math.PI; HANKY.Render.cam.pitch = 0.3; });
  await sleep(500);
  await page.screenshot({ path: OUT + 'c03-2-chamber.png' });

  /* ---- the old chest ---- */
  const c = await page.evaluate(() => HANKY.story.level.chest);
  await put(page, c.x + 0.5, 31, c.z - 1.5);
  await sleep(100);
  ok((await dig(page, [[c.x, c.y + 1, c.z]]))[0], 'the earth over it dug');
  await put(page, c.x + 0.5, 31.2, c.z + 0.5);
  ok(await until(page, () => HANKY.story.facts.oldChestOpened, null, 3000), 'stepped on: open');
  s = await st(page);
  ok(s.facts.rewardGranted && s.hanky.gun === 'drill' && s.hanky.ammo === 20, 'DRILL BITS, 20, in hand');
  ok(await says(page, 'EXPLORE THE LOWER AREA', 2000) && await says(page, 'SPECIAL AMMO IS LIMITED', 2000), 'EXPLORE THE LOWER AREA · SPECIAL AMMO IS LIMITED');
  await put(page, 60.5, 31, 82.5);
  await page.evaluate(() => { HANKY.Render.cam.yaw = Math.PI / 2; HANKY.Render.cam.pitch = 0.35; });
  await sleep(700);
  await page.screenshot({ path: OUT + 'c03-3-chest.png' });

  /* ---- the cave beyond, and up ---- */
  await put(page, 42, 33, 82.5);
  ok(await until(page, () => HANKY.story.step === 'RETURN', null, 2000) && await says(page, 'RETURN TO THE SURFACE', 2000), 'the cave beyond: RETURN TO THE SURFACE');
  await put(page, 35.5, 36, 80.5);
  await page.evaluate(() => { HANKY.Render.cam.yaw = 0.3; HANKY.Render.cam.pitch = 0.35; });
  await sleep(700);
  await page.screenshot({ path: OUT + 'c03-4-ramp.png' });
  await put(page, 35.5, 40, 72.5);
  ok(await until(page, () => HANKY.story.at.surface, null, 2000) && (await st(page)).step === 'RETURN', 'out on the ground, not back with them yet');

  /* ---- back with Gary: the reveal, "a little later", Tready ---- */
  await put(page, 62.5, 40, 38.5);
  ok(await until(page, () => HANKY.story.step === 'REVEAL', null, 2000), 'back at the head of A');
  s = await st(page);
  ok(s.facts.olderWorldRevealed && s.facts.garyStatus === 'investigating', 'the chest is the narrator\'s, there and then');
  const said = await lines(page, 'NARRATOR We can try the old opening higher up.', 60000);
  ok(said.join(' / ') === 'GARY Was that box there before us? / NARRATOR Yes. I remember it. / GARY Before the world? / NARRATOR Before the surface. / ' +
     'GARY I\'ll check the passage beyond that chamber. Meet you back here. / TREADY Gary went down there. / NARRATOR Has he come back? / ' +
     'TREADY No. Those things are in the way. / NARRATOR We can try the old opening higher up.',
     'in order, with "a little later" between them (' + said.length + ' lines)');
  s = await st(page);
  ok(s.step === 'DONE' && !s.gary && s.tready && s.things.length === 3 && s.things.every(e => e.kind === 'walker' && e.z > 44 && e.z < 71),
     'Gary gone, Tready at A, three walkers in it');
  ok(s.facts.garySeparated && s.facts.chapterComplete && s.hanky.untargetable, 'separated, complete; for the scene nobody is a target');
  const k = await card(page);
  ok(k.includes("Gary can't get back through the open passage. Reach the old entrance higher up.") && k.includes('The narrator says this chest was here before the surface.'),
     'the goal and the recap on the card');
  await page.screenshot({ path: OUT + 'c03-5-later.png' });
  ok(await until(page, () => HANKY.story.result, null, 8000), 'then the result');
  const m = await modal(page);
  ok(m.includes('CHAPTER 03 COMPLETE') && m.includes("Gary can't get back") && m.includes('before the surface'), 'CHAPTER 03 COMPLETE, with what it came to');
  ok(m.includes('CONTINUE STORY') && await page.evaluate(() => document.querySelector('#stModal button.pri').dataset.id === 'next') &&
     m.includes('MAIN MENU') && m.includes('REPLAY CHAPTER') && !m.includes('More chapters are not available yet.'), 'CONTINUE STORY first: chapter 04 is installed; MAIN MENU, REPLAY CHAPTER');
  ok(await page.evaluate(() => JSON.parse(localStorage.getItem('hanky.story')).completedChapterIds.includes('C03')), 'chapter 03 saved as done');
  await page.screenshot({ path: OUT + 'c03-6-result.png' });

  /* ---- REPLAY CHAPTER, everything skipped ---- */
  await page.click('#stModal button[data-id="replay"]');
  ok(await until(page, () => HANKY.story && HANKY.story.chapter === 'C03' && HANKY.story.step === 'EXPLORE' && !HANKY.story.result, null, 3000), 'REPLAY CHAPTER: the head of A again');
  await page.evaluate(() => { const w = HANKY.world, h = w.players[0]; for (const [y, z] of [[31, 71], [32, 71], [31, 72], [32, 72]]) Sim.dig(w, h, 64, y, z, {}); });
  await put(page, 64.5, 31, 76.5);
  await put(page, c.x + 0.5, 31, c.z - 1.5); await sleep(100);
  await dig(page, [[c.x, c.y + 1, c.z]]);
  await put(page, c.x + 0.5, 31.2, c.z + 0.5);
  await until(page, () => HANKY.story.facts.oldChestOpened, null, 3000);
  await put(page, 42, 33, 82.5);
  await until(page, () => HANKY.story.step === 'RETURN', null, 2000);
  await put(page, 62.5, 40, 38.5);
  ok(await until(page, () => HANKY.story.step === 'REVEAL', null, 2000), 'the way again, quickly');
  let skips = 0;
  for (let i = 0; i < 60 && !(await page.evaluate(() => HANKY.story.result)); i++) {
    if (await page.evaluate(() => !!document.querySelector('#story button[data-id="skipTalk"]'))) { await page.click('#story button[data-id="skipTalk"]'); skips++; }
    await sleep(150);
  }
  s = await st(page);
  ok(skips > 0 && s.step === 'DONE' && s.facts.garySeparated && s.facts.olderWorldRevealed && (await modal(page)).includes("Gary can't get back"),
     'SKIP DIALOGUE through all of it: the same facts, the same result (' + skips + ' skips)');
  await page.click('#stModal button[data-id="menu"]');
  ok(await until(page, () => HANKY.phase === 'name' && !HANKY.story, null, 2000), 'MAIN MENU: the session ends');
  await page.click('#bSoloStory');
  const row3 = await page.evaluate(() => [...document.querySelectorAll('#chapters button')].map(b => b.dataset.ch + (b.classList.contains('sel') ? '*' : '')).join('|'));
  ok(row3 === 'C01|C02|C03|C04*' && (await page.textContent('#bSolo')) === 'CONTINUE STORY', 'all three done: chapter 04 is next, CONTINUE STORY (' + row3 + ')');
  await page.click('#chapters button[data-ch="C03"]');
  ok((await page.textContent('#bSolo')) === 'REPLAY CHAPTER', 'chapter 03 picked: REPLAY CHAPTER');

  /* ---- chapter 02's CONTINUE STORY goes straight into chapter 03 ---- */
  await page.click('#chapters button[data-ch="C02"]');
  await page.click('#bSolo');
  ok(await until(page, () => HANKY.story && HANKY.story.chapter === 'C02', null, 4000), 'chapter 02 picked: chapter 02');
  await page.evaluate(() => HANKY.story.press('next'));
  ok(await until(page, () => HANKY.story && HANKY.story.chapter === 'C03' && HANKY.world.players.length === 3, null, 3000), 'CONTINUE STORY: chapter 03, in its own world');
  ok(await page.evaluate(() => !document.getElementById('story').hidden && document.getElementById('stModal').hidden), 'one card, no leftover question');
  await page.click('#quit');
  ok(!errors.length, 'no errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();

  /* ---- TEST VERSIONS: chapter 03 with nothing done ---- */
  const tctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const tp = await tctx.newPage();
  const terr = [];
  tp.on('pageerror', e => terr.push(String(e)));
  await tp.goto(URL);
  await tp.waitForFunction(() => window.HANKY);
  await tp.evaluate(() => localStorage.removeItem('hanky.story'));
  await tp.click('#bTests');
  await tp.click('#tests button[data-test="chapter=c03"]');
  await tp.waitForFunction(() => window.HANKY && /chapter=c03/.test(location.search));
  ok(await tp.evaluate(() => document.querySelector('#tests button[data-test="chapter=c03"]').classList.contains('sel') && !document.getElementById('tests').hidden), 'TEST VERSIONS · CHAPTER 03: picked, the page reloaded with it');
  ok((await tp.textContent('#bSolo')) === 'CONTINUE STORY' && (await tp.evaluate(() => document.getElementById('chapters').hidden)), 'STORY is chapter 03, nothing before it done');
  await tp.click('#bSolo');
  ok(await until(tp, () => HANKY.story && HANKY.story.chapter === 'C03', null, 3000), 'and plays it');
  ok(!terr.length, 'test version: no errors' + (terr.length ? ': ' + terr.join(' | ') : ''));
  await tctx.close();

  /* ---- on a phone ---- */
  const pctx = await browser.newContext({ ...devices['Pixel 5'] });
  const ph = await pctx.newPage();
  const perr = [];
  ph.on('pageerror', e => perr.push(String(e)));
  await ph.goto(URL);
  await ph.waitForFunction(() => window.HANKY);
  await ph.evaluate(s => localStorage.setItem('hanky.story', s), DONE_C02);
  await ph.reload();
  await ph.waitForFunction(() => window.HANKY);
  await ph.tap('#bSoloCoop');
  await ph.tap('#bSoloStory');
  const cr = await ph.evaluate(() => {
    const p = document.getElementById('chapters'), r = p.getBoundingClientRect();
    return { open: !p.hidden, fits: r.left >= 0 && r.right <= innerWidth, clip: [...p.querySelectorAll('button')].filter(b => b.scrollWidth > b.clientWidth).map(b => b.textContent) };
  });
  ok(cr.open && cr.fits && !cr.clip.length, 'phone: the chapter row on screen, every label fits' + (cr.clip.length ? ' (clipped: ' + cr.clip.join() + ')' : ''));
  await ph.screenshot({ path: OUT + 'c03-7-menu-phone.png' });
  await ph.tap('#bSolo');
  ok(await until(ph, () => HANKY.story && HANKY.story.chapter === 'C03', null, 4000), 'phone: chapter 03');
  ok(await says(ph, 'EXPLORE BELOW THE SURFACE', 3000), 'phone: EXPLORE BELOW THE SURFACE');
  const fits = async () => ph.evaluate(() => { const r = document.getElementById('story').getBoundingClientRect(), h = document.getElementById('hotbar').getBoundingClientRect(); return r.top >= h.bottom && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; });
  ok(await fits(), 'phone: the card under the hotbar, on screen');
  await sleep(800);
  await ph.screenshot({ path: OUT + 'c03-8-phone.png' });
  /* to the end, quickly: the long goal has to fit too */
  await ph.evaluate(() => { const w = HANKY.world, h = w.players[0]; for (const [y, z] of [[31, 71], [32, 71], [31, 72], [32, 72]]) Sim.dig(w, h, 64, y, z, {}); });
  for (const [x, y, z] of [[64.5, 31, 76.5], [64.5, 31, 84.5]]) { await put(ph, x, y, z); await sleep(150); }
  await dig(ph, [[c.x, c.y + 1, c.z]]);
  await put(ph, c.x + 0.5, 31.2, c.z + 0.5);
  await until(ph, () => HANKY.story.facts.oldChestOpened, null, 3000);
  await put(ph, 42, 33, 82.5);
  await until(ph, () => HANKY.story.step === 'RETURN', null, 2000);
  await put(ph, 62.5, 40, 38.5);
  ok(await until(ph, () => HANKY.story.step === 'DONE', null, 40000), 'phone: through to Tready\'s scene');
  ok(await says(ph, "Gary can't get back", 2000) && await fits(), 'phone: the long goal fits on the card, on screen');
  await sleep(600);
  await ph.screenshot({ path: OUT + 'c03-9-phone-later.png' });
  ok(!perr.length, 'phone: no errors' + (perr.length ? ': ' + perr.join(' | ') : ''));
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})().catch(e => { console.log('FAIL crashed: ' + e.stack); process.exitCode = 1; });
