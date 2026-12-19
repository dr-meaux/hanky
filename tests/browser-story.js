/* The chapter 01 trial in a real browser: menu, the intro and SKIP INTRO,
   who Gary is, practice with real keys ("Hello again." after his respawn),
   prepare, READY, countdown, wave, knockout and retry, restart checkpoint,
   result, wave 2 handoff, skip, phone layout, and the normal modes.

   Not part of `npm test`: it needs a running server and Playwright.
     npm start &                     (or PORT=… node server/index.js)
     HANKY_URL=http://localhost:8080/ node tests/browser-story.js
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
const st = page => page.evaluate(() => HANKY.story && { step: HANKY.story.step, facts: HANKY.story.facts, epoch: HANKY.story.epoch, enc: HANKY.story.enc, failed: HANKY.story.failed });
const card = page => page.evaluate(() => document.getElementById('story').innerText);
const modal = page => page.evaluate(() => { const m = document.getElementById('stModal'); return m.hidden ? '' : m.innerText; });

(async () => {
  const browser = await chromium.launch({ args: ARGS });
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL);
  await page.waitForFunction(() => window.HANKY && document.getElementById('bSoloStory'));

  /* ---- the menu ---- */
  ok(await page.evaluate(() => !document.getElementById('bSoloStory').hidden && document.getElementById('bSoloStory').textContent === 'STORY'), 'STORY is on the menu');
  ok(await page.evaluate(() => document.querySelector('#bSoloStory.sel') && document.getElementById('bSolo').textContent === 'PLAY' &&
    localStorage.getItem('bb.solo') === null), 'fresh menu offers STORY and PLAY without saving a mode');
  const note = await page.textContent('#soloNote');
  ok(note.includes('THE FIRST DAY') && note.includes('The first upright tank. His name was Hanky.'), 'it says what it is: ' + note);
  await page.click('#bSolo');
  await until(page, () => HANKY.phase === 'play' && HANKY.story);
  ok(await page.evaluate(() => HANKY.Sound.state === 'running' && !Music.playing), 'PLAY alone wakes audio and ends menu music');
  let s = await st(page);
  ok(s && s.step === 'MEET', 'PLAY starts chapter 01: MEET');
  let c = await card(page);
  ok(c.includes('MEET GARY') && c.includes('WASD to move · Mouse or arrow keys to look'), 'the card: MEET GARY, and how to move');
  ok(await until(page, () => document.getElementById('story').innerText.includes('In the beginning, there was nothing.'), null, 1500), 'the intro: NARRATOR "In the beginning, there was nothing."');
  c = await card(page);
  ok(c.includes('NARRATOR') && c.includes('SKIP INTRO') && c.includes('ENTER'), 'with SKIP INTRO (ENTER), over the arena');
  ok(await page.evaluate(() => HANKY.story.talk.playing === 'I1'), 'the presenter is playing I1');
  /* D01: Gary's offer in its own line beside the intro, not after it */
  ok(await until(page, () => /GARY\s+Try it on me\./.test(document.getElementById('story').innerText) && document.getElementById('story').innerText.includes('NARRATOR'), null, 1500),
     'D01: GARY "Try it on me." is on the card beside the narrator from the start');
  /* D01: the opening puts the crosshair on Gary, not on the floor */
  const cam0 = await page.evaluate(() => ({ yaw: HANKY.Render.cam.yaw, pitch: HANKY.Render.cam.pitch }));
  ok(await page.evaluate(() => {
    const a = HANKY.Render.aim(), g = HANKY.world.players[1];
    return Sim.segBox(a.ox, a.oy, a.oz, a.dx, a.dy, a.dz, 40, g, 0) >= 0;
  }), 'D01: the crosshair starts on Gary (pitch ' + cam0.pitch.toFixed(2) + ')');
  await page.keyboard.down('a');
  await sleep(300);
  await page.keyboard.up('a');
  ok(await page.evaluate(() => Math.abs(HANKY.world.players[0].x - 64.5) > 0.3), 'control from the first frame: Hanky moves while it plays');
  /* back where he started, the camera as the opening had it */
  await page.evaluate(c => { const h = HANKY.world.players[0]; h.x = 64.5; h.z = 41.5; h.vx = h.vz = 0; HANKY.Render.cam.yaw = c.yaw; HANKY.Render.cam.pitch = c.pitch; }, cam0);
  await page.screenshot({ path: OUT + 's0-intro.png' });
  await page.keyboard.press('Enter');
  ok(await until(page, () => document.getElementById('story').innerText.includes('The first upright tank. His name was Hanky.'), null, 1500), 'ENTER skips it; what it was for, in one line');
  c = await card(page);
  ok(!c.includes('SKIP INTRO') && await page.evaluate(() => HANKY.story.talk.log.some(e => e.type === 'skipped' && e.name === 'I1')), 'the intro is gone, SKIP INTRO with it');
  ok(await until(page, () => document.getElementById('story').innerText.includes('And here is the second.'), null, 5000), 'then: "And here is the second."');
  ok(await until(page, () => /GARY\s+Hello\. I’m the other one\./.test(document.getElementById('story').innerText), null, 4000), 'Gary introduces himself in his own words');
  ok(await page.evaluate(() => !/Try it on me/.test(document.getElementById('story').innerText)), 'D01: while Gary says his own line, his offer steps aside');
  ok(await until(page, () => /GARY\s+Try it on me\./.test(document.getElementById('story').innerText), null, 4000),
     'and then his offer is back, with his name: nobody has hit him yet');
  const w0 = await page.evaluate(() => ({ n: HANKY.world.players.length, gary: HANKY.world.players[1].name, mode: HANKY.world.mode,
    log: Array.isArray(HANKY.world.log), h: [HANKY.world.players[0].x, HANKY.world.players[0].y, HANKY.world.players[0].z] }));
  ok(w0.n === 2 && w0.gary === 'GARY · PRACTICE PARTNER' && w0.mode === 'story' && w0.log, 'Hanky and Gary, with his label; a story world');
  await page.screenshot({ path: OUT + 's1-meet.png' });

  /* ---- shoot him: real keys, the camera as the opening framed it ---- */
  await page.keyboard.down('f');
  const firstHit = await until(page, () => HANKY.world.players[1].hp < 100, null, 3000);
  ok(firstHit, 'D01: holding F from the opening view hits him at once');
  ok(await until(page, () => !/Try it on me/.test(document.getElementById('story').innerText), null, 500), 'D01: the first real hit takes his offer up: it goes');
  /* ten hits, two seconds; 6 s leaves room for a loaded machine */
  const shot = await until(page, () => HANKY.story.facts.shotKoGary, null, 6000);
  await page.keyboard.up('f');
  ok(shot, 'holding F knocks Gary out');
  s = await st(page);
  ok(s.facts.metGary && s.step === 'SLAM', 'next: the slam');
  c = await card(page);
  ok(c.includes('GET CLOSE · SLAM GARY') && c.includes('Select FIGHT · Right mouse button or R'), 'the card: GET CLOSE · SLAM GARY');
  ok(await page.evaluate(() => HANKY.world.players[1].name === 'GARY'), 'the label comes off after the first knockout');
  ok(await page.evaluate(() => HANKY.world.players[1].downT > 0 && !HANKY.story.lines.length), 'while he is down: quiet');
  ok(await until(page, () => document.getElementById('story').innerText.includes('Hello again.'), null, 4000), 'back on his feet: GARY "Hello again."');
  ok(await page.evaluate(() => !(HANKY.world.players[1].downT > 0)), 'said only once he is really back');

  /* ---- slam him: walk up, press R ---- */
  await until(page, () => !(HANKY.world.players[1].downT > 0) && HANKY.world.players[1].protT <= 0, null, 6000);
  await page.evaluate(() => {
    const w = HANKY.world, h = w.players[0], g = w.players[1];
    h.x = g.x; h.z = g.z - 1.7; h.y = g.y; h.vx = h.vz = 0;
    HANKY.Render.cam.yaw = Math.PI; HANKY.Render.cam.pitch = 0.2;
  });
  await sleep(150);
  await page.keyboard.press('r');
  ok(await until(page, () => HANKY.story.facts.slamHitGary, null, 3000), 'R slams him');
  s = await st(page);
  ok(s.step === 'TERRAIN', 'next: the terrain');
  c = await card(page);
  ok(c.includes('REACH THE OPEN GROUND') && c.includes('Space to jump · Press again in the air'), 'the card: REACH THE OPEN GROUND, how to jump');

  /* ---- dig: pick BLOCK, look down, hold F ---- */
  await page.keyboard.press('2');
  await page.evaluate(() => { const h = HANKY.world.players[0]; h.x = 64.5; h.z = 44.5; h.y = 37; HANKY.Render.cam.yaw = Math.PI; HANKY.Render.cam.pitch = 1.1; });
  await sleep(200);
  await page.keyboard.down('f');
  const dug = await until(page, () => HANKY.story.facts.digCollected, null, 4000);
  await page.keyboard.up('f');
  ok(dug, 'holding F with BLOCK picked digs a block, and it counts');

  /* ---- the ledge: run at it, jump once ---- */
  await page.evaluate(() => { const h = HANKY.world.players[0]; h.x = 64.5; h.z = 55.4; h.y = 37; h.vx = h.vz = 0; HANKY.Render.cam.yaw = Math.PI; HANKY.Render.cam.pitch = 0.3; });
  await sleep(150);
  await page.keyboard.down('w');
  await sleep(140);
  await page.keyboard.press(' ');
  const up = await until(page, () => HANKY.story.facts.reachedClearing, null, 3000);
  await page.keyboard.up('w');
  ok(up, 'W and one space: up the ledge onto the open ground');
  s = await st(page);
  ok(s.facts.jumpSeen && s.step === 'PREPARE', 'practice done: PREPARE');
  c = await card(page);
  ok(c.includes('PREPARE YOUR DEFENCE') && c.includes('READY') && c.includes('ENTER'), 'the card: PREPARE YOUR DEFENCE, READY (ENTER)');

  /* ---- build something ---- */
  await page.keyboard.press('3');
  await page.evaluate(() => { const h = HANKY.world.players[0]; h.vx = h.vz = 0; HANKY.Render.cam.yaw = Math.PI; HANKY.Render.cam.pitch = 0.4; });
  await sleep(200);
  const inv0 = await page.evaluate(() => HANKY.world.players[0].inv);
  await page.keyboard.press('r');
  await sleep(300);
  const inv1 = await page.evaluate(() => HANKY.world.players[0].inv);
  ok(inv1 < inv0, 'R puts a WALL up (' + inv0 + ' → ' + inv1 + ' blocks)');
  const bricks = () => page.evaluate(() => { let n = 0; const v = HANKY.world.vox; for (let i = 0; i < v.length; i++) if (v[i] === Sim.BRICK) n++; return n; });
  const built = await bricks();
  await page.screenshot({ path: OUT + 's2-prepare.png' });

  /* ---- READY ---- */
  await page.evaluate(() => { HANKY.world.players[0].hp = 60; });
  await page.keyboard.press('Enter');
  ok(await until(page, () => HANKY.story.step === 'COUNTDOWN', null, 2000), 'ENTER: READY');
  const r0 = await page.evaluate(() => ({ n: HANKY.world.players.length, hp: HANKY.world.players[0].hp, snap: HANKY.story.snap }));
  ok(r0.n === 1 && r0.hp === 100 && r0.snap, 'Gary has gone somewhere safe, Hanky is mended, a checkpoint is taken');
  c = await card(page);
  ok(/WAVE 1 IN (10|9)/.test(c) && c.includes('START NOW') && c.includes('RESTART CHECKPOINT'), 'the card: WAVE 1 IN 10, START NOW, RESTART CHECKPOINT');
  await page.keyboard.press('Enter');
  ok(await until(page, () => HANKY.story.step === 'WAVE_1', null, 2000), 'ENTER again: START NOW');
  const e0 = await page.evaluate(() => ({ n: HANKY.world.enemies.length, kinds: HANKY.world.enemies.map(e => e.kind).join(), roster: HANKY.story.enc.roster.length, wave: HANKY.wave }));
  ok(e0.n === 4 && e0.kinds === 'walker,walker,walker,walker' && e0.roster === 4, 'exactly four walkers, registered');
  ok(!e0.wave, 'no canvas wave card under the story card');
  c = await card(page);
  ok(c.includes('SURVIVE WAVE 1') && c.includes('4 LEFT'), 'the card: SURVIVE WAVE 1, 4 LEFT');
  await page.evaluate(() => { const e = HANKY.world.enemies[0]; Sim.hurtEnemy(HANKY.world, e, 999, 1, e.x, e.y, e.z); });
  ok(await until(page, () => document.getElementById('story').innerText.includes('3 LEFT'), null, 1500), 'one beaten: 3 LEFT');
  await sleep(1500);
  await page.screenshot({ path: OUT + 's3-wave.png' });

  /* ---- knocked out, retry ---- */
  await page.evaluate(() => { const h = HANKY.world.players[0]; h.protT = 0; Sim.hurt(HANKY.world, h, 999, 0, h.x, h.y, h.z); });
  ok(await until(page, () => HANKY.story.failed, null, 2000), 'knocked out in the wave');
  const m1 = await modal(page);
  ok(m1.includes('KNOCKED OUT') && m1.includes('RETRY') && m1.includes('MAIN MENU'), 'KNOCKED OUT · RETRY · MAIN MENU');
  await sleep(3200);
  ok(await page.evaluate(() => HANKY.world.players[0].downT === Infinity), 'and he stays down: the sim does not bring him back by itself');
  await page.screenshot({ path: OUT + 's4-ko.png' });
  await page.keyboard.press('Enter');
  ok(await until(page, () => HANKY.story.step === 'COUNTDOWN' && HANKY.story.epoch === 2, null, 2000), 'ENTER: RETRY puts the checkpoint back, countdown again');
  const r1 = await page.evaluate(() => ({ en: HANKY.world.enemies.length, hp: HANKY.world.players[0].hp, down: HANKY.world.players[0].downT }));
  ok(r1.en === 0 && r1.hp === 100 && r1.down === 0, 'no walkers, Hanky up and mended');
  ok(await bricks() === built, 'the wall built before READY is still standing');
  ok(await modal(page) === '', 'the card is gone');

  /* ---- restart checkpoint, on purpose ---- */
  await page.click('#story button[data-id="restart"]');
  const m2 = await modal(page);
  ok(m2.includes('This restores the checkpoint and resets changes made since then.') && m2.includes('BACK'), 'RESTART CHECKPOINT says what it resets, with BACK');
  await page.click('#stModal button[data-id="yes"]');
  ok(await until(page, () => HANKY.story.epoch === 3 && HANKY.story.step === 'COUNTDOWN', null, 2000), 'and restarts');

  /* Reworking a fort restores the checkpoint view and allows a new READY. */
  const camera = () => page.evaluate(() => {
    const { yaw, pitch, dist } = HANKY.Render.cam;
    return [yaw, pitch, dist].join();
  });
  const savedView = await camera();
  await page.keyboard.press('Enter');
  await until(page, () => HANKY.story.step === 'WAVE_1', null, 2000);
  await page.evaluate(() => {
    HANKY.Render.look(0.9, 0.1, 1);
    const h = HANKY.world.players[0];
    h.protT = 0; Sim.hurt(HANKY.world, h, 999, 0, h.x, h.y, h.z);
  });
  await page.click('#stModal button[data-id="rework"]');
  ok(await until(page, () => HANKY.story.step === 'PREPARE' && !HANKY.story.failed &&
    HANKY.world.players[0].hp === 100 && !HANKY.world.enemies.length, null, 2000), 'rework returns to quiet preparation');
  ok(await bricks() === built && await camera() === savedView, 'rework restores both fort and checkpoint view');
  await page.keyboard.press('Enter');
  ok(await until(page, () => HANKY.story.step === 'COUNTDOWN', null, 2000), 'ready with the revised preparation');

  /* ---- the wave, won ---- */
  await page.keyboard.press('Enter');
  await until(page, () => HANKY.story.step === 'WAVE_1', null, 2000);
  await page.evaluate(() => { for (const e of HANKY.world.enemies) Sim.hurtEnemy(HANKY.world, e, 999, 1, e.x, e.y, e.z); });
  ok(await until(page, () => HANKY.story.step === 'RESULT', null, 2000), 'all four beaten: RESULT');
  ok(await until(page, () => HANKY.story.lines.indexOf('Is that all of them?') >= 0 || HANKY.story.lines.length === 0, null, 1500), 'the result lines are queued');
  const g = await page.evaluate(() => HANKY.story.gary);
  ok(g && g.name === 'GARY' && Math.abs(g.y - 40) < 0.01, 'Gary is back, on the open ground');
  let saw = new Set();
  for (let i = 0; i < 40 && !(await page.evaluate(() => HANKY.story.result)); i++) { saw.add(await card(page)); await sleep(150); }
  const said = Array.from(saw).join('\n');
  ok(said.includes('Is that all of them?') && said.includes("That's all of those."), '"Is that all of them?" — "That\'s all of those."');
  const m3 = await modal(page);
  ok(m3.includes('CHAPTER 01 COMPLETE · STILL STANDING') && m3.includes('Wave 2 · Keep this arena and any terrain changes.') && m3.includes('CONTINUE SURVIVING') && m3.includes('MAIN MENU'), 'CHAPTER 01 COMPLETE · STILL STANDING, CONTINUE SURVIVING, MAIN MENU');
  ok(m3.includes('CONTINUE STORY') && m3.includes('Chapter 2 · Fresh arena. Terrain changes are not carried over.') &&
    await page.evaluate(() => !document.querySelector('#stModal button.pri')), 'CONTINUE STORY: chapter 02 is installed; neither destination is preselected');
  await page.keyboard.press('Enter');
  ok(await page.evaluate(() => HANKY.story && HANKY.story.result), 'Enter without a focused result button does not start another round');
  const prog = await page.evaluate(() => JSON.parse(localStorage.getItem('hanky.story')));
  ok(prog && prog.schemaVersion === 1 && prog.completedChapterIds.join() === 'C01', 'progress saved: C01 complete');
  await page.screenshot({ path: OUT + 's5-result.png' });

  /* ---- wave 2, in this arena ---- */
  const score0 = await page.evaluate(() => { window.__storyWorld = HANKY.world; return HANKY.world.score; });
  await page.click('#stModal button[data-id="waves"]');
  ok(await until(page, () => HANKY.world === window.__storyWorld && HANKY.world.mode === 'coop' && !HANKY.story, null, 2000), 'CONTINUE SURVIVING: the same world, co-op now, the story gone');
  const h2 = await page.evaluate(() => ({ n: HANKY.world.players.length, name: HANKY.world.players[0].name, down: HANKY.world.players[0].downT }));
  ok(h2.n === 1 && h2.name === 'HANKY' && !(h2.down > 0), 'Hanky alone and standing: Gary has gone');
  ok(await bricks() === built, 'the wall built before READY is still standing');
  ok(await until(page, () => HANKY.wave && HANKY.wave.n === 1 && HANKY.wave.next > 0, null, 2000), 'first the break, as after any cleared wave');
  ok(await page.evaluate(s0 => HANKY.world.score === s0 + 250 && HANKY.world.chests.length > 0, score0), 'wave 1 paid its bonus, and chests are buried');
  ok(await page.evaluate(() => document.getElementById('story').hidden && document.getElementById('stModal').hidden && HANKY.world.log === null), 'no story card, no story log');
  ok(await until(page, () => HANKY.wave && HANKY.wave.n === 2 && HANKY.world.enemies.some(e => !e.hidden), null, 11000), 'then wave 2, in the same arena');
  ok(await page.evaluate(() => HANKY.world === window.__storyWorld), 'still the same world');
  await sleep(800);
  await page.screenshot({ path: OUT + 's8-wave2.png' });

  /* ---- back to the menu: replay ---- */
  await page.click('#quit');
  await until(page, () => HANKY.phase === 'name');
  await page.click('#bSoloStory');
  await page.reload();
  ok(await page.evaluate(() => HANKY.solo === 'story' && localStorage.getItem('bb.solo') === 'story'), 'remember story across reload');
  const row = await page.evaluate(() => { const c = document.getElementById('chapters'); return c.hidden ? '' : c.innerText; });
  ok(row.includes('01 · THE FIRST DAY') && row.includes('02 · THE KING OF SOMEWHERE'), 'chapter 01 done: both chapters in a row');
  ok((await page.textContent('#bSolo')) === 'CONTINUE STORY' && (await page.textContent('#soloNote')).includes('THE KING OF SOMEWHERE'), 'chapter 02 picked: CONTINUE STORY');
  await page.click('#chapters button[data-ch="C01"]');
  ok((await page.textContent('#bSolo')) === 'REPLAY CHAPTER', 'chapter 01 picked: REPLAY CHAPTER');

  /* ---- skip ---- */
  await page.click('#bSolo');
  await until(page, () => HANKY.story && HANKY.story.step === 'MEET');
  ok(await page.evaluate(() => HANKY.story.epoch === 1 && HANKY.world.players.length === 2), 'replay: a fresh start');
  await page.click('#story button[data-id="skip"]');
  ok((await modal(page)).includes('Skip the practice and prepare for the first attack?'), 'SKIP PRACTICE asks');
  await page.keyboard.press('Enter');
  ok(await until(page, () => HANKY.story.step === 'PREPARE', null, 2000), 'ENTER confirms: PREPARE');
  s = await st(page);
  ok(s.facts.skipped && !s.facts.shotKoGary && !s.facts.metGary, 'skipped, and no practice made up');
  /* ENTER commits PREPARE immediately. The presenter draws the recap on its next frame. */
  ok(await until(page, () => document.getElementById('story').innerText.includes('Hanky was the first tank to stand up. Gary was the second.'), null, 1000), 'who Gary is, said anyway');
  await page.click('#story button[data-id="controls"]');
  c = await card(page);
  ok(c.includes('Select FIGHT · Hold left mouse button or F') && c.includes('1–5 or scroll to select · Q switches fight/build'), 'CONTROLS shows the controls');

  /* ---- leaving mid-chapter ---- */
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  ok(await until(page, () => HANKY.phase === 'name' && !HANKY.story, null, 2000), 'Esc leaves; the story session ends');

  /* ---- the normal modes are what they were ---- */
  await page.click('#bSoloCoop');
  await page.reload();
  ok(await page.evaluate(() => HANKY.solo === 'coop' && localStorage.getItem('bb.solo') === 'coop'), 'remember coop across reload');
  await page.click('#bSolo');
  await until(page, () => HANKY.phase === 'play');
  ok(await page.evaluate(() => HANKY.world.mode === 'coop' && HANKY.world.log === null && HANKY.world.chests.length > 0 && !HANKY.story), 'WAVES: co-op, chests, no story');
  ok(await until(page, () => HANKY.wave && HANKY.wave.n === 1, null, 7000), 'WAVES starts at wave 1');
  await page.click('#quit');
  await page.click('#bSoloFree');
  await page.reload();
  ok(await page.evaluate(() => HANKY.solo === 'free' && localStorage.getItem('bb.solo') === 'free'), 'remember free across reload');
  await page.click('#bSolo');
  await until(page, () => HANKY.phase === 'play');
  ok(await page.evaluate(() => HANKY.world.mode === 'free' && HANKY.world.players.length === 4 && HANKY.world.log === null), 'FREE: three dummies, no story');
  await page.click('#quit');

  ok(!errors.length, 'no console errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();

  /* A test URL or an unknown preference must not opt anyone into Story. */
  const menu = await browser.newPage();
  await menu.goto(URL + '?chapter=c02');
  ok(await menu.evaluate(() => HANKY.solo === 'coop' && localStorage.getItem('bb.solo') === null), 'chapter shortcut still waits for a mode choice');
  const progress = JSON.stringify({ schemaVersion: 1, completedChapterIds: ['C01'], receipts: [] });
  await menu.evaluate(data => {
    localStorage.setItem('hanky.story', data);
    localStorage.setItem('bb.solo', 'unknown');
  }, progress);
  await menu.goto(URL);
  ok(await menu.evaluate(() => HANKY.solo === 'coop' && localStorage.getItem('bb.solo') === 'unknown'), 'unknown mode keeps the WAVES fallback');
  await menu.evaluate(() => localStorage.removeItem('bb.solo'));
  await menu.reload();
  ok(await menu.evaluate(data => document.getElementById('bSolo').textContent === 'CONTINUE STORY' &&
    document.querySelector('#chapters .sel').dataset.ch === 'C02' && localStorage.getItem('hanky.story') === data &&
    localStorage.getItem('bb.solo') === null, progress), 'existing progress without a mode offers chapter 02 without writing');
  await menu.close();

  /* ---- switched off ---- */
  const off = await browser.newPage();
  await off.addInitScript(() => localStorage.setItem('bb.solo', 'story'));
  await off.goto(URL + '?story=0');
  await off.waitForFunction(() => window.HANKY);
  ok(await off.evaluate(() => document.getElementById('bSoloStory').hidden), '?story=0: no STORY button');
  await off.click('#bSolo');
  ok(await until(off, () => HANKY.phase === 'play' && HANKY.world.mode === 'coop' && !HANKY.story), '?story=0 overrides saved Story');
  await off.close();

  /* ---- on a phone ---- */
  const pctx = await browser.newContext({ ...devices['Pixel 5'] });
  const ph = await pctx.newPage();
  const perr = [];
  ph.on('pageerror', e => perr.push(String(e)));
  await ph.goto(URL);
  await ph.waitForFunction(() => window.HANKY);
  ok(await ph.evaluate(() => !!document.querySelector('#bSoloStory.sel') && localStorage.getItem('bb.solo') === null), 'phone: STORY selected before any tap');
  await ph.tap('#bSolo');
  ok(await until(ph, () => HANKY.story && HANKY.story.step === 'MEET' && HANKY.world.players[1].name.startsWith('GARY')), 'phone: first tap on PLAY meets Gary');
  c = await card(ph);
  ok(c.includes('Left stick to move · Drag the right side to look') && !c.includes('ENTER'), 'phone: touch controls in the card, no keys');
  await ph.screenshot({ path: OUT + 's6-phone.png' });
  const box = await ph.evaluate(() => { const r = document.getElementById('story').getBoundingClientRect(), h = document.getElementById('hotbar').getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, hb: h.bottom, w: innerWidth }; });
  ok(box.top >= box.hb && box.left >= 0 && box.right <= box.w, 'phone: the card sits under the hotbar, on screen');
  await ph.tap('#story button[data-id="skip"]');
  await ph.tap('#stModal button[data-id="yes"]');
  ok(await until(ph, () => HANKY.story.step === 'PREPARE', null, 2000), 'phone: tap SKIP PRACTICE, tap to confirm');
  c = await card(ph);
  ok(c.includes('Choose a build piece · Tap BUILD'), 'phone: Choose a build piece · Tap BUILD');
  await ph.tap('#story button[data-id="ready"]');
  ok(await until(ph, () => HANKY.story.step === 'COUNTDOWN', null, 2000), 'phone: tap READY');
  await ph.screenshot({ path: OUT + 's7-phone-countdown.png' });
  ok(!perr.length, 'phone: no errors' + (perr.length ? ': ' + perr.join(' | ') : ''));
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})().catch(e => { console.log('FAIL crashed: ' + e.stack); process.exitCode = 1; });
