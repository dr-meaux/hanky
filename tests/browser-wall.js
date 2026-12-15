/* D04 and D05 from PLAY through the wall and gap, by input alone. The tests
   read the game to know when to release a key or a touch, never to move
   anybody or set the camera. Run with npm start and Playwright installed:
     HANKY_URL=http://localhost:8080/ node tests/browser-wall.js
   See browser-rebellion.js for the shooting route. */
'use strict';
const assert = require('node:assert/strict');
const { chromium, devices } = require(process.env.PLAYWRIGHT || 'playwright');
const URL = process.env.HANKY_URL || 'http://localhost:8080/';
const OUT = (process.env.OUT || require('os').tmpdir()) + '/';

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

  await page.goto(URL + '?rebellion=on');
  await wait(() => window.HANKY && HANKY.phase === 'name');
  if (!phone && await page.evaluate(() => 'serviceWorker' in navigator)) {
    await wait(() => !!navigator.serviceWorker.controller);
    await ctx.setOffline(true);
    await page.reload();
    await wait(() => window.HANKY && HANKY.phase === 'name');
    check(await page.evaluate(() => !navigator.onLine && Story.FEATURES.rebellion), 'cached game reopens offline');
  }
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
  await drag(12, 0);
  await drive(44.5); await slam();
  await wait(() => !Sim.voxAt(HANKY.world, 64, 37, 45));
  await drive(50.1);
  await wait(() => HANKY.world.players[0].slamCd <= 0);
  await slam();
  await wait(() => HANKY.story.reb.stage === 'wall' && document.querySelector('#story').innerText.includes('permanent.'));
  check(await page.evaluate(() => HANKY.story.epoch === 3 && !HANKY.story.facts.shotKoGary), 'break out of the cage and bring up the wall');
  await screenshot('entry');
  if (phone) {
    const original = page.viewportSize();
    for (const [width, height] of [[320, 568], [844, 390]]) {
      await page.setViewportSize({ width, height });
      check(await page.evaluate(() => {
        const r = document.getElementById('story').getBoundingClientRect();
        return r.top >= document.getElementById('hotbar').getBoundingClientRect().bottom &&
          (r.right < innerWidth / 2 || r.bottom < innerHeight / 2);
      }), width + '×' + height + ' card clears the hotbar and crosshair');
    }
    await page.setViewportSize(original);
  }

  for (let attempt = 0; attempt < 2; attempt++) {
    await drag(12, 0); await drive(44.5);
    await press('2', '#hotbar .slot:nth-child(2)');
    await drag(0, 164);
    check(await page.evaluate(() => HANKY.world.players[0].y === 35 && HANKY.slot === 1 &&
      document.querySelector('#story .hint').innerText.includes('FIGHT')), 'selecting BLOCK leaves the shooting instruction on the card');
    await dig();
    check(await page.evaluate(() => !Sim.voxAt(HANKY.world, 64, 35, 45) && Sim.voxAt(HANKY.world, 64, 37, 45) === 5), 'open the dirt below the rock');
    if (!attempt) {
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
  await drag(6, 0);
  await press('4', '#hotbar .slot:nth-child(4)');
  check(await page.evaluate(() => HANKY.story.view.obj === 'RB_H16' &&
    document.querySelector('#story .hint').innerText.includes('FIGHT')), 'selecting FLOOR earns no route hint');
  let frontier = 44;
  while (frontier < 59) {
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
    frontier = next;
  }
  await press('1', '#hotbar .slot:nth-child(1)');
  await drive(60.4);
  check(await page.evaluate(() => HANKY.world.players[0].y === 54 && HANKY.world.players[0].inv === 18 &&
    !HANKY.story.reb.pending), 'walk across with two spare floors and choose whether to slam');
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
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try { await play(browser, false); await play(browser, true); }
  finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
