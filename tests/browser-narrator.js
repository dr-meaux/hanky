/* Run like browser-voice.js. JSON lines are relative to each PLAY.
   Measure DOM captions and actual Web Audio sources separately. */
'use strict';
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const url = process.env.HANKY_URL || 'http://localhost:8080/';

function probe() {
  const events = window.trace = [];
  let zero, caption, line;
  const log = (event, id, fields) => events.push({ ms: Math.round(performance.now() - zero), event, id, ...fields });
  document.getElementById('bSolo').addEventListener('click', () => { zero = performance.now(); }, true);
  new MutationObserver(() => {
    const node = document.querySelector('#story .say:not(.offer)');
    const id = node && HANKY.story && HANKY.story.talk.line;
    if (id === caption) return;
    if (caption) log('clear', caption);
    if (id) log('caption', id, { text: node.textContent });
    caption = id;
  }).observe(document.getElementById('story'), { childList: true });
  const say = Voice.line;
  Voice.line = id => { line = id; say(id); };
  const play = Sound.clip;
  let source;
  const proto = AudioBufferSourceNode.prototype, start = proto.start, stop = proto.stop;
  proto.start = function (...args) {
    if (source) {
      this.cue = source;
      log('start', this.cue, { duration: this.buffer.duration, menuPaused: Music.paused });
      this.addEventListener('ended', () => log('ended', this.cue));
    }
    return start.apply(this, args);
  };
  proto.stop = function (...args) {
    if (this.cue) log('stop', this.cue);
    return stop.apply(this, args);
  };
  Sound.clip = (...args) => {
    source = line;
    try { return play(...args); } finally { source = null; }
  };
  const load = Rebellion.load;
  Rebellion.load = (...args) => { log('scene', args[2]); return load(...args); };
}

async function slam(p) {
  await p.waitForFunction(() => HANKY.world.players[0].slamCd <= 0 && HANKY.world.players[1].protT <= 0);
  await p.evaluate(() => {
    const [h, g] = HANKY.world.players;
    Object.assign(h, { x: g.x, y: g.y, z: g.z - 1.7, vx: 0, vz: 0 });
    Object.assign(HANKY.Render.cam, { yaw: Math.PI, pitch: 0.2 });
  });
  await p.waitForTimeout(140);
  await p.keyboard.press('r');
}

async function test(browser, route) {
  const p = await browser.newPage({ serviceWorkers: 'block' });
  p.setDefaultTimeout(15000);
  let held;
  if (route === 'late') await p.route('**/audio/voice/C01_N01.mp3', r => { held = r; });
  if (route === 'missing') await p.route('**/audio/voice/*.mp3', r => r.fulfill({ status: 404, body: '' }));
  if (route === 'denied') await p.addInitScript(() => { window.AudioContext = window.webkitAudioContext = undefined; });
  await p.goto(url);
  await p.evaluate(probe);
  await p.click('#bSoloStory');
  if (route === 'late') await p.waitForFunction(() => Voice.ready.length === 5);
  else if (route !== 'missing' && route !== 'denied') await p.waitForFunction(() => Voice.ready.length === 6);
  if (route === 'full') await p.waitForFunction(() => Music.time > 1);
  await p.click('#bSolo');
  const caption = id => p.waitForFunction(id => HANKY.story?.talk.line === id, id);
  const voice = id => p.waitForFunction(id => Voice.playing === id, id);
  await caption('C01_N01');
  if (route === 'full') {
    await p.waitForFunction(() => HANKY.story.talk.heard.includes('C01_N07'), null, { timeout: 60000 });
    await slam(p);
    await caption('RB_N01');
    await slam(p);
    await caption('RB_N03');
    await p.waitForFunction(() => HANKY.story.talk.heard.includes('RB_N03'));
  } else if (route === 'late') {
    await slam(p);
    await caption('RB_N01');
    await slam(p);
    await caption('RB_N03');
    await held.continue();
    await p.waitForFunction(() => Voice.ready.includes('C01_N01'));
    await p.waitForFunction(() => HANKY.story.talk.heard.includes('RB_N03'));
    assert.equal(await p.evaluate(() => Voice.count), 0);
  } else if (route === 'missing' || route === 'denied') {
    await caption('C01_N02');
    assert.equal(await p.evaluate(() => Voice.count), 0);
  } else {
    await voice('C01_N01');
    if (route === 'hit') {
      await p.keyboard.down('f');
      await p.waitForFunction(() => HANKY.world.players[1].hp < 100);
      await p.keyboard.up('f');
      await caption('M00_H03');
    } else if (route === 'exit') {
      await p.click('#quit');
      await p.waitForFunction(() => !HANKY.story && Music.playing);
      await p.waitForTimeout(300);
      await p.evaluate(() => { window.previous = trace.slice(); trace.length = 0; });
      await p.click('#bSolo');
      await voice('C01_N01');
      assert.equal(await p.evaluate(() => Voice.count), 2);
      await caption('C01_N02');
      console.log(JSON.stringify({ route: 'restart', events: await p.evaluate(() => trace.slice()) }));
    } else if (route === 'mute') {
      await p.keyboard.press('m');
      await voice('');
      await p.keyboard.press('m');
      await caption('C01_N02');
    } else {
      await p.keyboard.press('Enter');
      await caption('M00_H03');
      if (route === 'background') {
        await voice('C01_N06');
        await p.evaluate(() => {
          Object.defineProperty(document, 'hidden', { value: true, configurable: true });
          document.dispatchEvent(new Event('visibilitychange'));
        });
        await voice('');
        await p.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
        await p.waitForTimeout(250);
        assert(await p.evaluate(() => !Voice.playing && Voice.count === 2));
      }
    }
    await p.waitForTimeout(160);
  }
  const events = await p.evaluate(() => window.previous || trace);
  console.log(JSON.stringify({ route, events }));
  const starts = events.filter(e => e.event === 'start');
  assert(starts.every(e => e.menuPaused));
  if (route === 'full') {
    assert.deepEqual(starts.map(e => e.id), ['C01_N01','C01_N03','C01_N05','C01_N06','C01_G01','C01_N07']);
    assert(!events.some(e => e.event === 'stop'));
    for (const e of starts) {
      const end = events.find(x => x.event === 'ended' && x.id === e.id);
      const next = starts.find(x => x.ms > e.ms);
      assert(end && (!next || next.ms >= end.ms));
    }
    assert(events.some(e => e.event === 'scene' && e.id === 'cage'));
  } else if (!['missing','denied','late'].includes(route)) {
    assert(events.some(e => e.event === 'stop' && e.id === 'C01_N01'));
    if (route === 'background') assert(events.some(e => e.event === 'stop' && e.id === 'C01_N06'));
  }
  await p.close();
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  try {
    for (const route of process.argv.length > 2 ? process.argv.slice(2) : ['full','hit','mute','skip','exit','background','missing','denied','late'])
      await test(browser, route);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
