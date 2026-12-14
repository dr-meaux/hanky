/* Chapter 02, "THE KING OF SOMEWHERE", in a real browser (T09).

   With chapter 01 done the menu offers both chapters and CONTINUE STORY;
   chapter 02 opens on the camp with the plan (K1) and DIG UP THE CHEST;
   the chest is dug up and stepped on, and the scattergun is really in
   hand; Gary asks who buried it; START ATTACK sends Tready and Gary to
   cover and four walkers come from the far side; a knockout is a retry
   back to preparing, gun and all; the clear brings Tready back crowned,
   the government and the way out are said (and can be skipped), and the
   result names the plan and offers chapter 03 first (CONTINUE STORY); the
   menu then offers chapter 03 too. Chapter 01's CONTINUE STORY goes straight into
   it, and TEST VERSIONS opens it without chapter 01. A phone fits it all.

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
const st = page => page.evaluate(() => { const d = HANKY.story; return d && { chapter: d.chapter, step: d.step, facts: d.facts, epoch: d.epoch, enc: d.enc, failed: d.failed, hanky: d.hanky, actors: d.actors, tready: d.tready, gary: d.gary }; });
const put = (page, x, y, z) => page.evaluate(([x, y, z]) => {
  const h = HANKY.world.players[0];
  h.x = x; h.y = y; h.z = z; h.vx = h.vy = h.vz = 0; h.teleport++;
}, [x, y, z]);
const DONE_C01 = JSON.stringify({ schemaVersion: 1, campaignRevision: 'x', completedChapterIds: ['C01'] });

(async () => {
  const browser = await chromium.launch({ args: ARGS });
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL);
  await page.waitForFunction(() => window.HANKY && document.getElementById('bSoloStory'));

  /* ---- the menu: nothing done, then chapter 01 done ---- */
  await page.evaluate(() => localStorage.removeItem('hanky.story'));
  await page.click('#bSoloCoop');
  await page.click('#bSoloStory');
  ok(await page.evaluate(() => document.getElementById('chapters').hidden) && (await page.textContent('#bSolo')) === 'PLAY', 'nothing done: no chapter row, PLAY (chapter 01)');
  await page.evaluate(s => localStorage.setItem('hanky.story', s), DONE_C01);
  await page.click('#bSoloCoop');
  await page.click('#bSoloStory');
  const row = await page.evaluate(() => [...document.querySelectorAll('#chapters button')].map(b => b.textContent + (b.classList.contains('sel') ? '*' : '')));
  ok(row.join('|') === '01 · THE FIRST DAY|02 · THE KING OF SOMEWHERE*', 'chapter 01 done: both chapters, 02 picked (' + row.join(' | ') + ')');
  ok((await page.textContent('#bSolo')) === 'CONTINUE STORY' && (await page.textContent('#soloNote')) === '02 · THE KING OF SOMEWHERE', 'CONTINUE STORY, and which chapter it is');
  await page.screenshot({ path: OUT + 'c02-0-menu.png' });

  /* ---- the camp ---- */
  await page.click('#bSolo');
  ok(await until(page, () => HANKY.phase === 'play' && HANKY.story && HANKY.story.chapter === 'C02'), 'CONTINUE STORY: chapter 02');
  let s = await st(page);
  ok(s.step === 'CHEST' && s.tready && s.tready.color === 'blue' && !s.tready.skin && s.gary && s.gary.name === 'GARY', 'the camp: Tready (blue, no crown yet) and Gary');
  ok(await says(page, 'DIG UP THE CHEST', 2000), 'DIG UP THE CHEST from the first frame');
  ok(await says(page, 'Right. We need a plan.', 3000) && (await card(page)).includes('TREADY'), 'TREADY: "Right. We need a plan."');
  ok(await page.evaluate(() => !!document.querySelector('#story button[data-id="skipTalk"]')), 'SKIP DIALOGUE while he talks');
  ok(await says(page, 'Leave some space to move.', 12000), '…and the advice: "Leave some space to move."');
  await page.evaluate(() => { HANKY.Render.cam.pitch = 0.5; });
  await sleep(600);
  await page.screenshot({ path: OUT + 'c02-1-camp.png' });

  /* ---- the chest: dig the two blocks over it, step down onto it ---- */
  const c = await page.evaluate(() => HANKY.story.level.chest);
  await put(page, c.x + 0.5, 42, c.z - 1.5);
  await sleep(150);
  const dug = await page.evaluate(c => { const w = HANKY.world, h = w.players[0]; return Sim.dig(w, h, c.x, c.y + 2, c.z, {}) && Sim.dig(w, h, c.x, c.y + 1, c.z, {}); }, c);
  ok(dug, 'the two blocks over it dug');
  await put(page, c.x + 0.5, 41.5, c.z + 0.5);
  ok(await until(page, () => HANKY.story.facts.chestOpened, null, 3000), 'stepped onto it: open');
  s = await st(page);
  ok(s.facts.weaponGranted && s.hanky.gun === 'scatter' && s.hanky.ammo === 22, 'the scattergun, 22 shells, in hand');
  ok(await says(page, 'PREPARE YOUR DEFENCE', 2000) && await says(page, 'SPECIAL AMMO IS LIMITED', 2000), 'PREPARE YOUR DEFENCE · SPECIAL AMMO IS LIMITED');
  ok(await page.evaluate(() => { const b = document.querySelector('#story button.pri'); return b && b.dataset.id === 'attack' && b.innerText.includes('START ATTACK'); }), 'START ATTACK, on ENTER');
  await put(page, 64.5, 42, 60.5);
  ok(await says(page, 'Who buried that?', 14000), 'GARY: "Who buried that?"');
  ok(await says(page, "I don't know.", 6000), 'NARRATOR: "I don\'t know."');
  ok(await says(page, 'Leave yourself a way out.', 6000), 'and the tip: "Leave yourself a way out."');
  await page.screenshot({ path: OUT + 'c02-2-prepare.png' });

  /* ---- START ATTACK ---- */
  await page.keyboard.press('Enter');
  ok(await until(page, () => HANKY.story.step === 'ATTACK', null, 2000), 'ENTER: START ATTACK');
  s = await st(page);
  ok(s.enc.roster.length === 4 && !s.tready && !s.gary, 'four walkers; Tready and Gary have taken cover');
  ok(await page.evaluate(() => HANKY.world.enemies.length === 4 && HANKY.world.enemies.every(e => e.kind === 'walker' && e.z > 100)), 'all from the far side');
  ok(await says(page, 'DEFEAT THE ATTACKERS', 2000) && await says(page, '4 LEFT', 2000) && await says(page, 'RESTART CHECKPOINT', 2000), 'DEFEAT THE ATTACKERS · 4 LEFT · RESTART CHECKPOINT');
  await page.evaluate(() => { HANKY.Render.cam.pitch = 0.25; });
  await sleep(2500);
  await page.screenshot({ path: OUT + 'c02-3-attack.png' });

  /* ---- knocked out: a retry, back to preparing ---- */
  const ammo0 = (await st(page)).hanky.ammo;
  await page.evaluate(() => { const h = HANKY.world.players[0]; h.hp = 1; h.protT = 0; h.gun = ''; h.ammo = 0; for (const e of HANKY.world.enemies) { e.x = h.x + 0.5; e.z = h.z; e.y = h.y; } });
  ok(await until(page, () => HANKY.story.failed, null, 3000), 'knocked out');
  ok((await modal(page)).includes('KNOCKED OUT') && (await modal(page)).includes('RETRY'), 'KNOCKED OUT · RETRY');
  await page.keyboard.press('Enter');
  ok(await until(page, () => HANKY.story.step === 'PREPARE' && HANKY.story.epoch === 2, null, 2000), 'RETRY: preparing again, a new attempt');
  s = await st(page);
  ok(s.hanky.gun === 'scatter' && s.hanky.ammo === ammo0 && !(await modal(page)), 'with the gun and its shells as they were');
  ok(await page.evaluate(() => HANKY.world.enemies.length === 0 && !!document.querySelector('#story button[data-id="attack"]')), 'nobody about; START ATTACK again');
  await page.keyboard.press('Enter');
  ok(await until(page, () => HANKY.story.step === 'ATTACK' && HANKY.world.enemies.length === 4, null, 2000), 'the attack again');

  /* ---- the clear ---- */
  /* as long as a real attack takes: the narrator's last joke is 8 s behind */
  ok(await until(page, () => HANKY.story.talk.cool === 0, null, 10000), 'the attack outlasts the pause after an optional line');
  await page.evaluate(() => { for (const e of HANKY.world.enemies.slice()) Sim.killEnemy(HANKY.world, e, 1); });
  ok(await until(page, () => HANKY.story.step === 'DONE', null, 2000), 'all four beaten');
  s = await st(page);
  ok(s.facts.exitPlanKnown && s.facts.oldOpeningKnown && s.facts.chapterComplete, 'the plan is known at once');
  ok(s.tready && s.tready.skin === 'crown' && s.gary && Math.abs(s.tready.y - 42) < 0.01, 'Tready is back, wearing a crown; Gary too');
  const prog = await page.evaluate(() => JSON.parse(localStorage.getItem('hanky.story')));
  ok(prog.completedChapterIds.join() === 'C01,C02', 'progress saved: C02 complete');
  await page.evaluate(() => { const t = HANKY.world.players.find(p => p.id === 3), h = HANKY.world.players[0]; h.x = t.x; h.z = t.z - 4.5; h.y = t.y; h.vx = h.vz = 0; h.teleport++; HANKY.Render.cam.yaw = Math.PI; HANKY.Render.cam.pitch = 0.25; });
  /* what the card says, line by line, until Tready answers Gary */
  const said = [];
  let shot = false;
  for (let i = 0; i < 300; i++) {
    const c = await card(page);
    const line = c.split('\n').find(l => /^(NARRATOR|TREADY|GARY) /.test(l));
    if (line && said[said.length - 1] !== line) said.push(line);
    if (!shot && line === 'GARY What kind?') { await page.screenshot({ path: OUT + 'c02-4-crown.png' }); shot = true; }
    if (line === 'TREADY Good point. Find us another way out.') break;
    await sleep(100);
  }
  ok(said.join(' / ') === "NARRATOR Well done. / TREADY Good news. We've discovered a system of government. / GARY What kind? / TREADY Me. / GARY If they get in, how do we get out? / TREADY Good point. Find us another way out.",
     'in order: "Well done." — the government ("What kind?" "Me.") — "If they get in, how do we get out?" "Good point. Find us another way out." (' + said.length + ' lines)');
  /* SKIP DIALOGUE: the rest goes, and the result has the plan */
  await page.click('#story button[data-id="skipTalk"]');
  ok(await until(page, () => HANKY.story.result, null, 4000), 'SKIP DIALOGUE: the result');
  const m = await modal(page);
  ok(m.includes('CHAPTER 02 COMPLETE · FIND A SECOND WAY OUT'), 'CHAPTER 02 COMPLETE · FIND A SECOND WAY OUT');
  ok(m.includes('Gary will look for a second way out. Start with the open passage.'), 'the plan in one line, though it was skipped');
  ok(m.includes('CONTINUE STORY') && await page.evaluate(() => document.querySelector('#stModal button.pri').dataset.id === 'next') &&
     m.includes('MAIN MENU') && m.includes('REPLAY CHAPTER') && !m.includes('More chapters are not available yet.'), 'CONTINUE STORY first: chapter 03 is installed; MAIN MENU, REPLAY CHAPTER');
  await page.screenshot({ path: OUT + 'c02-5-result.png' });

  /* ---- REPLAY CHAPTER, then the menu ---- */
  await page.click('#stModal button[data-id="replay"]');
  ok(await until(page, () => HANKY.story && HANKY.story.chapter === 'C02' && HANKY.story.step === 'CHEST' && !HANKY.story.result, null, 3000), 'REPLAY CHAPTER: the camp again, from the start');
  ok(await says(page, 'Right. We need a plan.', 3000), 'with its lines again: a new run');
  await page.click('#quit');
  ok(await until(page, () => HANKY.phase === 'name' && !HANKY.story, null, 2000), 'MENU: the session ends');
  await page.click('#bSoloStory');
  const row2 = await page.evaluate(() => [...document.querySelectorAll('#chapters button')].map(b => b.dataset.ch + (b.classList.contains('sel') ? '*' : '')).join('|'));
  ok(row2 === 'C01|C02|C03*' && (await page.textContent('#bSolo')) === 'CONTINUE STORY', 'both done: chapter 03 is next, CONTINUE STORY (' + row2 + ')');
  await page.click('#chapters button[data-ch="C02"]');
  ok((await page.textContent('#bSolo')) === 'REPLAY CHAPTER', 'chapter 02 picked: REPLAY CHAPTER');

  /* ---- chapter 01's CONTINUE STORY goes straight into chapter 02 ---- */
  await page.click('#chapters button[data-ch="C01"]');
  await page.click('#bSolo');
  ok(await until(page, () => HANKY.story && HANKY.story.step === 'MEET', null, 4000), 'chapter 01 picked: chapter 01');
  await page.evaluate(() => HANKY.story.press('next'));
  ok(await until(page, () => HANKY.story && HANKY.story.chapter === 'C02' && HANKY.world.players.length === 3, null, 3000), 'CONTINUE STORY: chapter 02, in its own world');
  ok(await page.evaluate(() => !document.getElementById('story').hidden && document.getElementById('stModal').hidden), 'one card, no leftover question');
  await page.click('#quit');
  ok(!errors.length, 'no errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();

  /* ---- TEST VERSIONS: chapter 02 without chapter 01 ---- */
  const tctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const tp = await tctx.newPage();
  const terr = [];
  tp.on('pageerror', e => terr.push(String(e)));
  await tp.goto(URL);
  await tp.waitForFunction(() => window.HANKY);
  await tp.evaluate(() => localStorage.removeItem('hanky.story'));
  await tp.click('#bTests');
  await tp.click('#tests button[data-test="chapter=c02"]');
  await tp.waitForFunction(() => window.HANKY && /chapter=c02/.test(location.search));
  ok(await tp.evaluate(() => document.querySelector('#tests button[data-test="chapter=c02"]').classList.contains('sel') && !document.getElementById('tests').hidden), 'TEST VERSIONS · CHAPTER 02: picked, the page reloaded with it');
  ok((await tp.textContent('#bSolo')) === 'CONTINUE STORY' && (await tp.evaluate(() => document.getElementById('chapters').hidden)), 'STORY is chapter 02, chapter 01 not done');
  await tp.click('#bSolo');
  ok(await until(tp, () => HANKY.story && HANKY.story.chapter === 'C02', null, 3000), 'and plays it');
  ok(!terr.length, 'test version: no errors' + (terr.length ? ': ' + terr.join(' | ') : ''));
  await tctx.close();

  /* ---- on a phone ---- */
  const pctx = await browser.newContext({ ...devices['Pixel 5'] });
  const ph = await pctx.newPage();
  const perr = [];
  ph.on('pageerror', e => perr.push(String(e)));
  await ph.goto(URL);
  await ph.waitForFunction(() => window.HANKY);
  await ph.evaluate(s => localStorage.setItem('hanky.story', s), DONE_C01);
  await ph.reload();
  await ph.waitForFunction(() => window.HANKY);
  await ph.tap('#bSoloCoop');
  await ph.tap('#bSoloStory');
  const cr = await ph.evaluate(() => {
    const p = document.getElementById('chapters'), r = p.getBoundingClientRect();
    return { open: !p.hidden, fits: r.left >= 0 && r.right <= innerWidth, clip: [...p.querySelectorAll('button')].filter(b => b.scrollWidth > b.clientWidth).map(b => b.textContent) };
  });
  ok(cr.open && cr.fits && !cr.clip.length, 'phone: the chapter row on screen, every label fits' + (cr.clip.length ? ' (clipped: ' + cr.clip.join() + ')' : ''));
  await ph.screenshot({ path: OUT + 'c02-6-menu-phone.png' });
  await ph.tap('#bSolo');
  ok(await until(ph, () => HANKY.story && HANKY.story.chapter === 'C02', null, 4000), 'phone: chapter 02');
  ok(await says(ph, 'DIG UP THE CHEST', 3000) && await says(ph, 'Hold DIG', 3000), 'phone: the touch hint (Hold DIG)');
  const box = await ph.evaluate(() => { const r = document.getElementById('story').getBoundingClientRect(), h = document.getElementById('hotbar').getBoundingClientRect(); return { top: r.top, left: r.left, right: r.right, hb: h.bottom, w: innerWidth }; });
  ok(box.top >= box.hb && box.left >= 0 && box.right <= box.w, 'phone: the card under the hotbar, on screen');
  await sleep(1200);
  await ph.screenshot({ path: OUT + 'c02-7-phone.png' });
  ok(!perr.length, 'phone: no errors' + (perr.length ? ': ' + perr.join(' | ') : ''));
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})().catch(e => { console.log('FAIL crashed: ' + e.stack); process.exitCode = 1; });
