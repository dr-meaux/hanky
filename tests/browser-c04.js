/* Chapter 04, "UPPER MANAGEMENT", in a real browser (T11).

   With chapter 03 done the menu offers all four chapters and CONTINUE
   STORY; chapter 04 opens at the base with Tready and REACH THE OLD
   ENTRANCE from the first frame; R1 is said in order with NARRATOR on the
   narrator's lines until "You're GOD?", and GOD from "Yes.", with no recap
   and no hint on the card while it plays; the double-jump hint 8 s after
   "Yes." with Hanky still on the ground; with the real keys a
   double jump makes the shelf, and running jumps make the two floating
   platforms and the top; at B GOD says his two lines, and the result is
   CHAPTER 04 COMPLETE · THE OLD ENTRANCE with the recap, and CONTINUE
   STORY first (chapter 05). Replayed and skipped at once, the recap is on the card at once and
   the chapter ends the same. Chapter 03's CONTINUE STORY goes straight
   into it; TEST VERSIONS opens it with nothing done, and CHAPTER 04 FLYERS
   brings two flyers on the wide platform, to be beaten before B counts. A
   phone fits it all: the four chapters in the row, the card, the touch
   hint, the result.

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
const st = page => page.evaluate(() => { const d = HANKY.story; return d && { chapter: d.chapter, step: d.step, facts: d.facts, at: d.at, view: d.view, hanky: d.hanky, tready: d.tready, things: d.things, enc: d.enc, features: d.features }; });
const put = (page, x, y, z) => page.evaluate(([x, y, z]) => {
  const h = HANKY.world.players[0];
  h.x = x; h.y = y; h.z = z; h.vx = h.vy = h.vz = 0; h.teleport++;
}, [x, y, z]);
const look = (page, yaw, pitch) => page.evaluate(([y, p]) => { HANKY.Render.cam.yaw = y; HANKY.Render.cam.pitch = p; }, [yaw, pitch]);
/* the card's spoken line, as WHO text */
const line = page => page.evaluate(() => { const s = document.querySelector('#story .say'); return s ? s.innerText.replace(/\s+/g, ' ').trim() : ''; });
/* the lines as they come, and every card seen meanwhile */
async function lines(page, last, ms) {
  const said = [], cards = [], t0 = Date.now();
  while (Date.now() - t0 < (ms || 40000)) {
    const l = await line(page);
    cards.push(await card(page));
    if (l && said[said.length - 1] !== l) said.push(l);
    if (l === last) break;
    await sleep(80);
  }
  return { said, cards };
}
/* run with W the way the camera looks, and press SPACE when f(h) holds */
async function runJump(page, yaw, f, ms) {
  await look(page, yaw, 0.35);
  await sleep(150);
  await page.keyboard.down('w');
  const jumped = await until(page, f, null, ms || 3000);
  await page.keyboard.press('Space');
  await sleep(700);
  await page.keyboard.up('w');
  await sleep(300);
  return jumped;
}
const DONE_C03 = JSON.stringify({ schemaVersion: 1, campaignRevision: 'x', completedChapterIds: ['C01', 'C02', 'C03'] });
const R1_TEXT = ["TREADY Where's the other entrance?", 'NARRATOR Higher up. I covered it.', 'TREADY You covered it?', 'NARRATOR When I put the ground in.',
                 'TREADY You made the world?', 'NARRATOR The top bit.', "TREADY You're GOD?", 'GOD Yes.', 'TREADY Who made the rest?',
                 "GOD I don't know. It was already there."];
const RECAP = "GOD made the surface. He doesn't know who made the rest. The old entrance is higher up.";

(async () => {
  const browser = await chromium.launch({ args: ARGS });
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL);
  await page.waitForFunction(() => window.HANKY && document.getElementById('bSoloStory'));

  /* ---- the menu: chapter 03 done ---- */
  await page.evaluate(s => localStorage.setItem('hanky.story', s), DONE_C03);
  await page.click('#bSoloCoop');
  await page.click('#bSoloStory');
  const row = await page.evaluate(() => [...document.querySelectorAll('#chapters button')].map(b => b.textContent + (b.classList.contains('sel') ? '*' : '')));
  ok(row.join('|') === '01 · THE FIRST DAY|02 · THE KING OF SOMEWHERE|03 · A HOLE NEW WORLD|04 · UPPER MANAGEMENT*', 'chapter 03 done: four chapters, 04 picked (' + row.join(' | ') + ')');
  ok((await page.textContent('#bSolo')) === 'CONTINUE STORY' && (await page.textContent('#soloNote')) === '04 · UPPER MANAGEMENT', 'CONTINUE STORY, and which chapter it is');
  await page.screenshot({ path: OUT + 'c04-0-menu.png' });

  /* ---- the base ---- */
  await page.click('#bSolo');
  ok(await until(page, () => HANKY.phase === 'play' && HANKY.story && HANKY.story.chapter === 'C04'), 'CONTINUE STORY: chapter 04');
  let s = await st(page);
  ok(s.step === 'ROUTE' && s.tready && s.tready.name === 'TREADY' && s.at.base && await page.evaluate(() => HANKY.world.players.length === 2), 'Hanky and Tready at the base, nobody else');
  ok(s.view.mark === 'b' && s.facts.godIdentityKnown && s.facts.routeKnown && !s.facts.godPublic, 'B marked from the first frame; the reveal known, not yet shown');
  let c = await card(page);
  ok(c.includes('REACH THE OLD ENTRANCE') && !c.includes('Space · Press again'), 'REACH THE OLD ENTRANCE from the first frame, no hint yet');
  ok(await says(page, "Where's the other entrance?", 3000) && (await card(page)).includes('TREADY'), 'TREADY: "Where\'s the other entrance?"');
  ok(await page.evaluate(() => !!document.querySelector('#story button[data-id="skipTalk"]')), 'SKIP DIALOGUE while they talk');
  await sleep(500);
  await page.screenshot({ path: OUT + 'c04-1-start.png' });

  /* ---- R1 in full ---- */
  const r1 = await lines(page, R1_TEXT[R1_TEXT.length - 1], 60000);
  ok(r1.said.join(' / ') === R1_TEXT.join(' / '), 'R1 in order, NARRATOR until "You\'re GOD?", GOD from "Yes." (' + r1.said.length + ' lines)');
  const godAt = r1.cards.findIndex(k => /\bGOD\b/.test(k.replace(RECAP, '').replace("You're GOD?", '')));
  const yesAt = r1.cards.findIndex(k => k.includes('Yes.'));
  ok(godAt >= 0 && godAt === yesAt, 'no GOD label on the card before "Yes."');
  ok(!r1.cards.some(k => k.includes(RECAP)), 'no recap on the card while it plays');
  ok(!r1.cards.slice(0, yesAt).some(k => k.includes('Space · Press again')), 'no hint before "Yes."');
  await sleep(1500);
  s = await st(page);
  ok(s.facts.godPublic && !(await card(page)).includes(RECAP), 'heard in full: GOD public, no recap needed');
  ok(await says(page, 'Space · Press again in the air', 9000), 'still on the ground 8 s after "Yes.": "Space · Press again in the air"');

  /* ---- up, with the real keys: a double jump onto the shelf ---- */
  await put(page, 64.5, 40, 46.5);
  await look(page, Math.PI, 0.3);
  await sleep(250);
  await page.keyboard.down('w');
  await page.keyboard.press('Space');
  await sleep(330);
  await page.keyboard.press('Space');
  const shelf = await until(page, () => HANKY.world.players[0].y >= 42.9 && HANKY.world.players[0].onGround, null, 2500);
  await page.keyboard.up('w');
  ok(shelf, 'W, SPACE, SPACE: a double jump onto the shelf');
  s = await st(page);
  ok(s.facts.doubleJumpSeen && s.at.up && !(await card(page)).includes('Space · Press again'), 'the double jump seen; up, the hint gone');
  await sleep(400);
  await page.screenshot({ path: OUT + 'c04-2-shelf.png' });

  /* ---- the platforms: three running jumps ---- */
  await put(page, 56.5, 43, 53.5);
  ok(await runJump(page, Math.PI / 2, () => HANKY.world.players[0].x < 51.8) && await until(page, () => HANKY.story.at.platforms && HANKY.world.players[0].onGround, null, 1500),
     'W west, SPACE at the end of the shelf: onto platform one');
  await put(page, 46.5, 45, 53.5);
  ok(await runJump(page, Math.PI, () => HANKY.world.players[0].z > 56.2) && await until(page, () => HANKY.story.at.wide, null, 1500), 'W north, SPACE at its edge: onto the wide one');
  await look(page, Math.PI / 2 + 0.9, 0.35);
  await sleep(500);
  await page.screenshot({ path: OUT + 'c04-3-wide.png' });
  await put(page, 47.5, 47, 61.5);
  ok(await runJump(page, -Math.PI / 2, () => HANKY.world.players[0].x > 50.2) && await until(page, () => HANKY.story.at.top, null, 1500), 'W east, SPACE at its edge: up on the top');
  s = await st(page);
  ok(s.step === 'ROUTE' && s.facts.route === 'platforms' && !s.things.length, 'not at B yet; by the platforms; nothing came');

  /* ---- B ---- */
  await put(page, 64.5, 49, 70.5);
  await look(page, Math.PI, 0.45);
  ok(await until(page, () => HANKY.story.step === 'DONE', null, 2000), 'at B: done');
  const resp = await lines(page, 'GOD I should have looked underneath.', 15000);
  ok(resp.said.join(' / ') === 'GOD There was an opening here. / GOD I should have looked underneath.', 'GOD: "There was an opening here." "I should have looked underneath."');
  await page.screenshot({ path: OUT + 'c04-4-b.png' });
  ok(await until(page, () => HANKY.story.result, null, 8000), 'then the result');
  const m = await modal(page);
  ok(m.includes('CHAPTER 04 COMPLETE · THE OLD ENTRANCE') && m.includes(RECAP), 'CHAPTER 04 COMPLETE · THE OLD ENTRANCE, with the recap');
  ok(m.includes('CONTINUE STORY') && await page.evaluate(() => document.querySelector('#stModal button.pri').dataset.id === 'next') &&
     m.includes('MAIN MENU') && m.includes('REPLAY CHAPTER') && !m.includes('More chapters are not available yet.'), 'CONTINUE STORY first: chapter 05 is installed; MAIN MENU, REPLAY CHAPTER');
  ok(await page.evaluate(() => JSON.parse(localStorage.getItem('hanky.story')).completedChapterIds.includes('C04')), 'chapter 04 saved as done');
  await page.screenshot({ path: OUT + 'c04-5-result.png' });

  /* ---- REPLAY CHAPTER, skipped at once ---- */
  await page.click('#stModal button[data-id="replay"]');
  ok(await until(page, () => HANKY.story && HANKY.story.chapter === 'C04' && HANKY.story.step === 'ROUTE' && !HANKY.story.result, null, 3000), 'REPLAY CHAPTER: the base again');
  await says(page, "Where's the other entrance?", 3000);
  await page.click('#story button[data-id="skipTalk"]');
  ok(await says(page, RECAP, 500) && (await card(page)).includes('REACH THE OLD ENTRANCE') && !(await line(page)), 'SKIP DIALOGUE on the first line: the recap at once, the goal still there');
  s = await st(page);
  ok(s.facts.godPublic && s.view.mark === 'b', 'the label public, B still marked');
  await page.screenshot({ path: OUT + 'c04-6-skipped.png' });
  await put(page, 64.5, 49, 70.5);
  let skips = 0;
  for (let i = 0; i < 60 && !(await page.evaluate(() => HANKY.story.result)); i++) {
    if (await page.evaluate(() => !!document.querySelector('#story button[data-id="skipTalk"]'))) { await page.click('#story button[data-id="skipTalk"]'); skips++; }
    await sleep(150);
  }
  ok(skips > 0 && (await modal(page)).includes('CHAPTER 04 COMPLETE') && (await modal(page)).includes(RECAP), 'B, GOD skipped too: the same result (' + skips + ' skips)');
  await page.click('#stModal button[data-id="menu"]');
  ok(await until(page, () => HANKY.phase === 'name' && !HANKY.story, null, 2000), 'MAIN MENU: the session ends');
  await page.click('#bSoloStory');
  const row4 = await page.evaluate(() => [...document.querySelectorAll('#chapters button')].map(b => b.dataset.ch + (b.classList.contains('sel') ? '*' : '')).join('|'));
  ok(row4 === 'C01|C02|C03|C04|C05*' && (await page.textContent('#bSolo')) === 'CONTINUE STORY', 'all four done: chapter 05 is next, CONTINUE STORY (' + row4 + ')');

  /* ---- chapter 03's CONTINUE STORY goes straight into chapter 04 ---- */
  await page.click('#chapters button[data-ch="C03"]');
  await page.click('#bSolo');
  ok(await until(page, () => HANKY.story && HANKY.story.chapter === 'C03', null, 4000), 'chapter 03 picked: chapter 03');
  await page.evaluate(() => HANKY.story.press('next'));
  ok(await until(page, () => HANKY.story && HANKY.story.chapter === 'C04' && HANKY.world.players.length === 2, null, 3000), 'CONTINUE STORY: chapter 04, in its own world');
  ok(await page.evaluate(() => !document.getElementById('story').hidden && document.getElementById('stModal').hidden), 'one card, no leftover question');
  await page.click('#quit');
  ok(!errors.length, 'no errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();

  /* ---- TEST VERSIONS: chapter 04 with nothing done; then with flyers ---- */
  const tctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const tp = await tctx.newPage();
  const terr = [];
  tp.on('pageerror', e => terr.push(String(e)));
  await tp.goto(URL);
  await tp.waitForFunction(() => window.HANKY);
  await tp.evaluate(() => localStorage.removeItem('hanky.story'));
  await tp.click('#bTests');
  await tp.click('#tests button[data-test="chapter=c04"]');
  await tp.waitForFunction(() => window.HANKY && /chapter=c04/.test(location.search));
  ok(await tp.evaluate(() => document.querySelector('#tests button[data-test="chapter=c04"]').classList.contains('sel') && !document.getElementById('tests').hidden), 'TEST VERSIONS · CHAPTER 04: picked, the page reloaded with it');
  ok((await tp.textContent('#bSolo')) === 'CONTINUE STORY' && (await tp.evaluate(() => document.getElementById('chapters').hidden)), 'STORY is chapter 04, nothing before it done');
  await tp.click('#bSolo');
  ok(await until(tp, () => HANKY.story && HANKY.story.chapter === 'C04' && !HANKY.story.features.flyers, null, 3000), 'and plays it, flyers off');
  await tp.click('#quit');
  await tp.click('#bTests');
  if (await tp.evaluate(() => document.getElementById('tests').hidden)) await tp.click('#bTests');
  await tp.click('#tests button[data-test="chapter=c04&flyers=on"]');
  await tp.waitForFunction(() => window.HANKY && /flyers=on/.test(location.search));
  ok(await tp.evaluate(() => document.querySelector('#tests button[data-test="chapter=c04&flyers=on"]').classList.contains('sel')), 'CHAPTER 04 FLYERS: picked');
  await tp.click('#bSolo');
  ok(await until(tp, () => HANKY.story && HANKY.story.chapter === 'C04' && HANKY.story.features.flyers, null, 3000), 'chapter 04 with flyers on');
  await tp.click('#story button[data-id="skipTalk"]');
  await put(tp, 46.5, 47.2, 61.5);
  ok(await until(tp, () => HANKY.story.enc.state === 'ACTIVE' && HANKY.story.things.filter(e => e.kind === 'flyer').length === 2, null, 3000), 'on the wide platform: two flyers');
  ok(await says(tp, 'CLEAR THE PLATFORM', 1000) && (await card(tp)).includes('2 LEFT'), 'CLEAR THE PLATFORM · 2 LEFT');
  await look(tp, Math.PI / 2 + 0.9, 0.2);
  await sleep(700);
  await tp.screenshot({ path: OUT + 'c04-7-flyers.png' });
  await put(tp, 64.5, 49, 70.5);
  await sleep(300);
  ok((await st(tp)).step === 'ROUTE', 'at B with them about: not done');
  await tp.evaluate(() => { const w = HANKY.world; for (const e of w.enemies.slice()) Sim.killEnemy(w, e, 1); });
  ok(await until(tp, () => HANKY.story.step === 'DONE', null, 2000), 'both beaten, at B: done');
  ok(!terr.length, 'test versions: no errors' + (terr.length ? ': ' + terr.join(' | ') : ''));
  await tctx.close();

  /* ---- on a phone ---- */
  const pctx = await browser.newContext({ ...devices['Pixel 5'] });
  const ph = await pctx.newPage();
  const perr = [];
  ph.on('pageerror', e => perr.push(String(e)));
  await ph.goto(URL);
  await ph.waitForFunction(() => window.HANKY);
  await ph.evaluate(s => localStorage.setItem('hanky.story', s), DONE_C03);
  await ph.reload();
  await ph.waitForFunction(() => window.HANKY);
  await ph.tap('#bSoloCoop');
  await ph.tap('#bSoloStory');
  const cr = await ph.evaluate(() => {
    const p = document.getElementById('chapters'), r = p.getBoundingClientRect();
    return { open: !p.hidden, n: p.querySelectorAll('button').length, fits: r.left >= 0 && r.right <= innerWidth,
             clip: [...p.querySelectorAll('button')].filter(b => b.scrollWidth > b.clientWidth || b.getBoundingClientRect().right > innerWidth).map(b => b.textContent) };
  });
  ok(cr.open && cr.n === 4 && cr.fits && !cr.clip.length, 'phone: the four chapters on screen, every label fits' + (cr.clip.length ? ' (clipped: ' + cr.clip.join() + ')' : ''));
  await ph.screenshot({ path: OUT + 'c04-8-menu-phone.png' });
  await ph.tap('#bSolo');
  ok(await until(ph, () => HANKY.story && HANKY.story.chapter === 'C04', null, 4000), 'phone: chapter 04');
  ok(await says(ph, 'REACH THE OLD ENTRANCE', 3000), 'phone: REACH THE OLD ENTRANCE');
  const fits = async () => ph.evaluate(() => { const r = document.getElementById('story').getBoundingClientRect(), h = document.getElementById('hotbar').getBoundingClientRect(); return r.top >= h.bottom && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; });
  await says(ph, 'Higher up. I covered it.', 6000);
  ok(await fits(), 'phone: the card under the hotbar, on screen, with a line on it');
  await sleep(500);
  await ph.screenshot({ path: OUT + 'c04-9-phone.png' });
  await ph.tap('#story button[data-id="skipTalk"]');
  ok(await says(ph, RECAP, 1000) && await fits(), 'phone: the recap fits');
  ok(await says(ph, 'Tap JUMP again in the air.', 10000) && await fits(), 'phone: 8 s on the ground after it, "Tap JUMP again in the air.", and it fits');
  await put(ph, 64.5, 49, 70.5);
  ok(await until(ph, () => HANKY.story.result, null, 30000), 'phone: through to the result');
  const pm = await ph.evaluate(() => { const r = document.querySelector('#stModal .box, #stModal > div') || document.getElementById('stModal'); const b = r.getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight; });
  ok(pm, 'phone: the result on screen');
  await ph.screenshot({ path: OUT + 'c04-10-phone-result.png' });
  ok(!perr.length, 'phone: no errors' + (perr.length ? ': ' + perr.join(' | ') : ''));
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})().catch(e => { console.log('FAIL crashed: ' + e.stack); process.exitCode = 1; });
