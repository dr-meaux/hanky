/* The theme song in a real browser (game/music.js): nothing before the
   first tap, then it plays on the menu (heard at the audio graph itself,
   not only music.js's word), streamed in pieces; MUSIC and SOUND switch
   it off and on; a game fades it out and the chapter's first line is
   heard without it; back on the menu it carries on; the settings row
   fits on a phone.

   Not part of `npm test`: it needs a running server and Playwright.
     npm start &                     (or PORT=… node server/index.js)
     HANKY_URL=http://localhost:8080/ node tests/browser-music.js */
const { chromium, devices } = require(process.env.PLAYWRIGHT || 'playwright');
const OUT = (process.env.OUT || require('os').tmpdir()) + '/';
const URL = process.env.HANKY_URL || 'http://localhost:8080/';
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(page, fn, arg, ms) {
  const t0 = Date.now();
  while (Date.now() - t0 < (ms || 8000)) { if (await page.evaluate(fn, arg)) return true; await sleep(50); }
  return false;
}

/* an ear on the song: whatever the media element feeds into the page's
   audio also goes to an analyser, so loud() is what is really coming out */
const EAR = () => {
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (dst) {
    if (typeof MediaElementAudioSourceNode !== 'undefined' && this instanceof MediaElementAudioSourceNode && !this.__ear) {
      this.__ear = this.context.createAnalyser();
      this.__ear.fftSize = 2048;
      connect.call(this, this.__ear);
      window.__ear = this.__ear;
    }
    return connect.apply(this, arguments);
  };
  window.loud = () => {
    if (!window.__ear) return 0;
    const d = new Float32Array(window.__ear.fftSize);
    window.__ear.getFloatTimeDomainData(d);
    let s = 0; for (const x of d) s += x * x;
    return Math.sqrt(s / d.length);
  };
};

(async () => {
  const browser = await chromium.launch({ args: ARGS });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(EAR);
  const page = await ctx.newPage();
  const errors = [], songReq = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', r => { if (/i-think-therefore-i-tank\.mp3/.test(r.url())) songReq.push({ status: r.status(), range: r.request().headers().range || '' }); });
  await page.goto(URL);
  await page.waitForFunction(() => window.HANKY && window.Music && document.getElementById('bMusic'));

  /* ---- before a tap ---- */
  await sleep(800);
  ok(await page.evaluate(() => !Music.playing && Music.paused), 'before any tap: nothing plays');
  ok(songReq.length === 0, 'and the song is not even fetched');
  ok(await page.evaluate(() => document.getElementById('bMusic').textContent === 'MUSIC: ON' && !document.getElementById('bMusic').hidden), 'MUSIC: ON beside SOUND');

  /* ---- the first tap, on the menu ---- */
  await page.mouse.click(20, 20);
  ok(await until(page, () => Music.playing && !Music.paused, null, 3000), 'the first tap: the theme plays');
  ok(await until(page, () => Music.time > 1, null, 6000), 'and goes on (' + (await page.evaluate(() => Music.time.toFixed(2))) + ' s in)');
  ok(await until(page, () => loud() > 0.01, null, 4000), 'heard at the audio graph: level ' + (await page.evaluate(() => loud().toFixed(3))));
  ok(songReq.length > 0 && songReq.every(r => r.status === 200 || r.status === 206), 'streamed from the server (' + songReq.map(r => r.status + (r.range ? ' ' + r.range : '')).join(', ') + ')');
  ok(await page.evaluate(() => HANKY.Sound.state === 'running'), 'through the game\'s own audio, running');

  /* ---- MUSIC off and on ---- */
  await page.click('#bMusic');
  ok(await page.evaluate(() => document.getElementById('bMusic').textContent === 'MUSIC: OFF' && !Music.playing), 'MUSIC: OFF: it stops');
  ok(await until(page, () => Music.paused, null, 1500), 'faded and paused');
  ok(await page.evaluate(() => localStorage.getItem('bb.music') === 'off'), 'remembered');
  const t1 = await page.evaluate(() => Music.time);
  await page.click('#bMusic');
  ok(await until(page, () => Music.playing && !Music.paused && document.getElementById('bMusic').textContent === 'MUSIC: ON', null, 2000), 'MUSIC: ON: back');
  ok(await page.evaluate(t => Music.time >= t, t1), 'where it was, not from the top');

  /* ---- SOUND off and on ---- */
  await page.click('#bSound');
  ok(await until(page, () => !Music.playing && Music.paused, null, 1500), 'SOUND: OFF: the song stops too');
  await page.click('#bSound');
  ok(await until(page, () => Music.playing && !Music.paused, null, 2000), 'SOUND: ON: back');

  /* ---- a game: the song gives way to the story ---- */
  await page.click('#bSoloStory');
  await page.click('#bSolo');
  await until(page, () => HANKY.phase === 'play' && HANKY.story);
  ok(await page.evaluate(() => !Music.playing), 'PLAY: the song fades out');
  ok(await until(page, () => Music.paused, null, 1500), 'and is paused within ' + '1.5 s');
  ok(await until(page, () => Voice.playing === 'C01_N01', null, 2000), 'the narrator\'s first line is heard (C01_N01), the song gone');
  await sleep(300);
  ok(await page.evaluate(() => loud() < 0.002), 'nothing of the song under it (level ' + (await page.evaluate(() => loud().toFixed(4))) + ')');
  const t2 = await page.evaluate(() => Music.time);
  await sleep(1000);
  ok(await page.evaluate(t => Music.time === t, t2), 'it does not run on while paused');

  /* ---- back to the menu ---- */
  await page.click('#quit');
  ok(await until(page, () => HANKY.phase === 'name' && Music.playing && !Music.paused, null, 3000), 'MENU: the song is back');
  ok(await page.evaluate(t => Music.time >= t, t2), 'carrying on where it was (' + (await page.evaluate(() => Music.time.toFixed(1))) + ' s)');
  ok(await until(page, () => loud() > 0.01, null, 3000), 'and heard again');
  ok(errors.length === 0, 'no errors on the page' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  await ctx.close();

  /* ---- MUSIC off from before: a new page stays quiet ---- */
  {
    const c2 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await c2.addInitScript(() => { try { localStorage.setItem('bb.music', 'off'); } catch (e) {} });
    const p2 = await c2.newPage();
    await p2.goto(URL);
    await p2.waitForFunction(() => window.Music && document.getElementById('bMusic'));
    await p2.mouse.click(20, 20);
    await sleep(800);
    ok(await p2.evaluate(() => !Music.playing && document.getElementById('bMusic').textContent === 'MUSIC: OFF'), 'MUSIC off from before: a new page stays quiet, and says so');
    await c2.close();
  }

  /* ---- a phone: the settings row fits ---- */
  {
    const c3 = await browser.newContext(Object.assign({}, devices['iPhone 13 Mini']));
    const p3 = await c3.newPage();
    await p3.goto(URL);
    await p3.waitForFunction(() => window.Music && document.getElementById('bMusic'));
    const fit = await p3.evaluate(() => [...document.querySelectorAll('.modes.settings button')].map(b => {
      const r = document.createRange(); r.selectNodeContents(b);
      return { t: b.textContent, fits: b.scrollWidth <= b.clientWidth + 1, lines: new Set([...r.getClientRects()].map(x => Math.round(x.top))).size, w: b.clientWidth };
    }));
    ok(fit.length === 3 && fit.every(f => f.fits && f.lines === 1), 'phone: SOUND, MUSIC and GRAPHICS fit, one line each (' + fit.map(f => f.t + ' ' + f.w + 'px').join(', ') + ')');
    await p3.screenshot({ path: OUT + 'music-phone-menu.png' });
    await c3.close();
  }

  await browser.close();
  console.log(fails ? fails + ' failed' : 'all passed');
})().catch(e => { console.log('FAIL ' + (e && e.stack || e)); process.exitCode = 1; });
