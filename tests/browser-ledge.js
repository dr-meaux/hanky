/* Run as for browser-story.js. Stage the combat and camera, then dig and
   walk using real input. No direct voxel edits or synthetic runner facts. */
'use strict';
const assert = require('node:assert/strict');
const { chromium, devices } = require(process.env.PLAYWRIGHT || 'playwright');
const url = process.env.HANKY_URL || 'http://localhost:8080/';

async function cross(browser, touch, jump) {
  const page = await browser.newPage(touch ? devices['Pixel 5'] : {});
  page.setDefaultTimeout(10000);
  const input = await page.context().newCDPSession(page);
  const finger = (type, point) => input.send('Input.dispatchTouchEvent', { type, touchPoints: point ? [point] : [] });
  const button = id => touch ? page.tap(id) : page.click(id);
  await page.goto(url);
  await button('#bSoloStory');
  await button('#bSolo');
  await page.waitForFunction(() => HANKY.story);
  await page.evaluate(() => {
    const w = HANKY.world, [h, g] = w.players;
    g.protT = 0;
    Sim.hurt(w, g, 100, h.id, g.x, g.y, g.z, 'shot');
    g.downT = 0.05;
  });
  await page.waitForFunction(() => HANKY.story.step === 'SLAM' && HANKY.world.players[1].downT <= 0);
  await page.evaluate(() => {
    const w = HANKY.world, [h, g] = w.players;
    Object.assign(g, { x: 64.5, y: 37, z: 52.5, protT: 0 });
    Sim.hurt(w, g, 10, h.id, g.x, g.y, g.z, 'slam');
    Object.assign(h, { x: 64.9, y: 37, z: 55.5, vx: 0, vz: 0 });
  });
  await page.waitForFunction(() => HANKY.story.step === 'TERRAIN');
  if (!jump) {
    if (touch) await page.locator('#hotbar .slot').nth(1).tap();
    else await page.keyboard.press('2');
    await page.waitForFunction(() => HANKY.slot === 1);
    for (const x of [63, 65, 64]) {
      await page.evaluate(x => HANKY.Render.pointAt(HANKY.world.players[0], x + 0.5, 38.5, 58.1), x);
      await page.waitForFunction(x => {
        const a = HANKY.Render.aim(), b = Sim.raycast(HANKY.world, a.ox, a.oy, a.oz, a.dx, a.dy, a.dz, 40);
        return b && b.x === x && b.y === 38 && b.z === 58;
      }, x);
      if (touch) {
        const b = await page.locator('#bAct1').boundingBox();
        await finger('touchStart', { x: b.x + b.width / 2, y: b.y + b.height / 2 });
      } else await page.keyboard.down('f');
      await page.waitForFunction(x => Sim.voxAt(HANKY.world, x, 38, 58) === 0, x);
      if (touch) await finger('touchEnd');
      else await page.keyboard.up('f');
    }
    assert(await page.evaluate(() => HANKY.story.facts.digCollected && !HANKY.story.facts.reachedClearing));
  }
  await page.evaluate(() => { HANKY.Render.cam.yaw = Math.PI; HANKY.Render.cam.pitch = 0.2; });
  if (touch) {
    const b = await page.locator('#stickZone').boundingBox();
    await finger('touchStart', { x: 55, y: b.y + b.height * 0.7 });
    await finger('touchMove', { x: 55, y: b.y + b.height * 0.7 - 70 });
  } else await page.keyboard.down('w');
  if (jump) {
    await page.waitForFunction(() => HANKY.world.players[0].z > 56.3);
    await page.keyboard.press(' ');
  }
  await page.waitForFunction(() => HANKY.world.players[0].z >= 61 && HANKY.story.facts.reachedClearing);
  if (touch) await finger('touchEnd');
  else await page.keyboard.up('w');
  const story = await page.evaluate(() => ({ step: HANKY.story.step, facts: HANKY.story.facts }));
  assert.equal(story.facts.jumpSeen, jump);
  assert.equal(story.facts.digCollected, !jump);
  assert.equal(story.step, jump ? 'TERRAIN' : 'PREPARE');
  console.log('PASS', touch ? 'touch' : 'keyboard', jump ? 'ignored seam, still needs DIG' : 'off-centre walk into PREPARE');
  await page.close();
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    await cross(browser, false, false);
    await cross(browser, true, false);
    await cross(browser, false, true);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
