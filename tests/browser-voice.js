/* The story's recorded lines in a real browser (game/voice.js): the files
   are served as MP3, decoded by the page's own audio after the first tap,
   and each is played while its own line is on screen, in chapter 01's
   intro and Gary's introduction; M (SOUND off), SKIP INTRO and the main
   menu stop it, a line without a recording is only read, and with SOUND
   off from the start nothing is played and the lines keep their reading
   time. What the browser actually started is watched at the audio nodes
   themselves (each source's decoded length), not only voice.js's word.

   Not part of `npm test`: it needs a running server and Playwright.
     npm start &                     (or PORT=… node server/index.js)
     HANKY_URL=http://localhost:8080/ node tests/browser-voice.js */
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const URL = process.env.HANKY_URL || 'http://localhost:8080/';
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(page, fn, arg, ms) {
  const t0 = Date.now();
  while (Date.now() - t0 < (ms || 8000)) { if (await page.evaluate(fn, arg)) return true; await sleep(40); }
  return false;
}
const card = page => page.evaluate(() => document.getElementById('story').innerText);

/* every buffer source the page starts or stops, with its decoded length:
   the voice is the only sound that long that starts on its own */
const WATCH = () => {
  window.__src = [];
  const P = window.AudioBufferSourceNode && AudioBufferSourceNode.prototype;
  if (!P) return;
  const start = P.start, stop = P.stop;
  P.start = function () { window.__src.push({ ev: 'start', dur: this.buffer ? this.buffer.duration : 0, t: performance.now(), line: window.Voice && window.Voice.playing }); this.__w = window.__src.length; return start.apply(this, arguments); };
  P.stop = function () { window.__src.push({ ev: 'stop', dur: this.buffer ? this.buffer.duration : 0, t: performance.now() }); return stop.apply(this, arguments); };
};
const voices = page => page.evaluate(() => window.__src.filter(s => s.dur > 0.5));

async function begin(browser, soundOff) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  if (soundOff) await ctx.addInitScript(() => { try { localStorage.setItem('bb.sound', 'off'); } catch (e) {} });
  await ctx.addInitScript(WATCH);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL);
  await page.waitForFunction(() => window.HANKY && window.Voice && document.getElementById('bSoloStory'));
  return { ctx, page, errors };
}

(async () => {
  const browser = await chromium.launch({ args: ARGS });

  /* ---- the files, as the server gives them ---- */
  {
    const { ctx, page } = await begin(browser);
    for (const id of await page.evaluate(() => Object.keys(Voice.LINES))) {
      const r = await page.request.get(URL + 'audio/voice/' + id + '.mp3');
      const b = await r.body();
      ok(r.ok() && /audio\/mpeg/.test(r.headers()['content-type']) && b.length > 5000, id + '.mp3 is served as audio/mpeg (' + b.length + ' bytes)');
    }
    await ctx.close();
  }

  /* ---- with SOUND on: the intro, heard ---- */
  const { ctx, page, errors } = await begin(browser);
  await page.click('#bSoloStory');            /* the first tap: the audio wakes, the recordings are decoded */
  ok(await until(page, () => Voice.ready.length === Object.keys(Voice.LINES).length, null, 5000),
     'after the first tap every recording is decoded: ' + (await page.evaluate(() => Voice.ready.join(' '))));
  await page.click('#bSolo');
  await until(page, () => HANKY.phase === 'play' && HANKY.story);
  ok(await page.evaluate(() => HANKY.Sound.state === 'running' && HANKY.Sound.on), 'the audio is running, SOUND on');

  ok(await until(page, () => document.getElementById('story').innerText.includes('In the beginning, there was nothing.'), null, 1500), 'the intro starts: "In the beginning, there was nothing."');
  ok(await until(page, () => Voice.playing === 'C01_N01', null, 400), 'and is heard: C01_N01 playing with its caption');
  let v = await voices(page);
  const n01 = v.find(s => s.ev === 'start' && Math.abs(s.dur - 2.3) < 0.1);
  ok(!!n01, 'the browser started a ' + (n01 ? n01.dur.toFixed(2) : '?') + ' s recording, decoded from C01_N01.mp3');
  /* the caption stays until the voice is done */
  const t0 = await page.evaluate(() => performance.now());
  await until(page, () => !document.getElementById('story').innerText.includes('In the beginning, there was nothing.'), null, 5000);
  const shown = (await page.evaluate(() => performance.now())) - t0;
  ok(shown >= 2000, 'the caption stays at least as long as the voice (' + (shown / 1000).toFixed(2) + ' s more after the check)');
  ok(await until(page, () => document.getElementById('story').innerText.includes('Which, in retrospect, was going rather well.'), null, 3000), 'next: "Which, in retrospect, was going rather well."');
  ok(await page.evaluate(() => Voice.playing === ''), 'which has no recording: only read');
  v = await voices(page);
  ok(!v.some(s => s.ev === 'stop' && Math.abs(s.dur - 2.3) < 0.1), 'C01_N01 was heard to its end, not stopped');

  ok(await until(page, () => Voice.playing === 'C01_N03', null, 4000) && (await card(page)).includes('Then came the tanks.'), '"Then came the tanks.": heard with its caption');
  /* M: SOUND off, the voice stops at once */
  await page.keyboard.press('m');
  ok(await until(page, () => Voice.playing === '', null, 300), 'M (SOUND off) mid-line: the voice stops');
  ok((await voices(page)).some(s => s.ev === 'stop' && Math.abs(s.dur - 1.67) < 0.1), 'the browser stopped the 1.67 s recording');
  ok((await card(page)).includes('Then came the tanks.'), 'the caption carries on without it');
  await page.keyboard.press('m');
  ok(await page.evaluate(() => HANKY.Sound.on), 'M again: SOUND on');

  ok(await until(page, () => Voice.playing === 'C01_N05', null, 6000) && (await card(page)).includes('His name was Hanky.'), '"Until one of them stood up. His name was Hanky.": heard');
  await page.keyboard.press('Enter');         /* SKIP INTRO */
  ok(await until(page, () => Voice.playing === '', null, 300), 'SKIP INTRO mid-line: the voice stops');
  ok(await until(page, () => document.getElementById('story').innerText.includes('The first upright tank. His name was Hanky.'), null, 1500), 'and the one-line recap is read');

  ok(await until(page, () => Voice.playing === 'C01_N06', null, 6000) && (await card(page)).includes('And here is the second.'), '"And here is the second.": heard');
  ok(await until(page, () => Voice.playing === 'C01_G01', null, 4000) && /GARY\s+Hello\. I’m the other one\./.test(await card(page)), 'GARY "Hello. I’m the other one.": heard, in his own voice');
  ok(await until(page, () => Voice.playing === 'C01_N07', null, 4000) && /NARRATOR\s+Yes\./.test(await card(page)), 'NARRATOR "Yes.": heard');
  v = await voices(page);
  const durs = v.filter(s => s.ev === 'start').map(s => s.dur.toFixed(2));
  ok(durs.length === 6, 'six recordings started in all (' + durs.join(', ') + ' s)');
  ok(await page.evaluate(() => Voice.count) === 6, 'voice.js agrees: 6');
  /* the line goes, the voice is over or stops with it */
  ok(await until(page, () => Voice.playing === '', null, 3000), 'and once "Yes." is done, nothing is playing');

  ok(errors.length === 0, 'no errors on the page' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  await ctx.close();

  /* ---- leaving the chapter mid-line ---- */
  {
    const { ctx, page, errors } = await begin(browser);
    await page.click('#bSoloStory'); await page.click('#bSolo');
    await until(page, () => HANKY.phase === 'play' && HANKY.story);
    ok(await until(page, () => Voice.playing === 'C01_N01', null, 2000), 'a second run: C01_N01 heard again (a new chapter run hears everything)');
    await page.click('#quit');
    ok(await until(page, () => Voice.playing === '', null, 300), 'the chapter is left mid-line: the voice stops');
    await page.click('#bSolo');
    ok(await until(page, () => Voice.playing === 'C01_N01' && Voice.count === 2, null, 3000),
       'restart: a single fresh opening cue');
    ok((await voices(page)).filter(e => e.ev === 'start').length === 2, 'two chapter starts, two actual voice sources');
    ok(errors.length === 0, 'no errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
    await ctx.close();
  }

  /* ---- with SOUND off from the start ---- */
  {
    const { ctx, page, errors } = await begin(browser, true);
    await page.click('#bSoloStory'); await page.click('#bSolo');
    await until(page, () => HANKY.phase === 'play' && HANKY.story);
    ok(await page.evaluate(() => !HANKY.Sound.on), 'SOUND off (saved from before)');
    ok(await until(page, () => document.getElementById('story').innerText.includes('In the beginning, there was nothing.'), null, 1500), 'the intro is on screen');
    await sleep(600);
    ok(await page.evaluate(() => Voice.playing === '' && Voice.count === 0) && (await voices(page)).length === 0, 'and nothing is played');
    const t1 = await page.evaluate(() => performance.now());
    await until(page, () => !document.getElementById('story').innerText.includes('In the beginning, there was nothing.'), null, 5000);
    const s1 = (await page.evaluate(() => performance.now())) - t1 + 600;
    ok(s1 < 2600, 'the line keeps its own reading time (~' + (s1 / 1000).toFixed(2) + ' s)');
    ok(errors.length === 0, 'no errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
    await ctx.close();
  }

  await browser.close();
  console.log(fails ? fails + ' failed' : 'all passed');
})().catch(e => { console.log('FAIL ' + (e && e.stack || e)); process.exitCode = 1; });
