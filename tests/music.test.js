/* The theme song (game/music.js): the file is the song (an MP3 of about
   three minutes, its tags and cover art taken out), it is on the page and
   left out of the offline cache, and the server hands it out in pieces as
   a browser streams it. Then the rules, with the browser stood in for:
   nothing before the first tap, then it plays on a menu, fades out and
   pauses as a game starts, carries on where it was on the next menu,
   and stops for SOUND off, MUSIC off and a hidden tab. */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), { spawn } = require('child_process');
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const ROOT = path.join(__dirname, '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---- a stand-in browser ---- */
const handlers = {}, docHandlers = {}, storeMap = {};
global.window = { addEventListener: (ev, f) => { (handlers[ev] = handlers[ev] || []).push(f); } };
global.document = { hidden: false, addEventListener: (ev, f) => { (docHandlers[ev] = docHandlers[ev] || []).push(f); } };
global.localStorage = { getItem: k => (k in storeMap ? storeMap[k] : null), setItem: (k, v) => { storeMap[k] = String(v); } };
const els = [];
let refuse = false;
global.Audio = function () {
  this.paused = true; this.currentTime = 0; this.volume = 1; this.loop = false; this.src = ''; this.plays = 0;
  els.push(this);
};
Audio.prototype.play = function () {
  this.plays++;
  if (refuse) return Promise.reject(new Error('NotAllowedError'));
  this.paused = false;
  return Promise.resolve();
};
Audio.prototype.pause = function () { this.paused = true; };
const gains = [];
global.Sound = {
  on: true, withMedia: true,
  media(el) {
    if (!this.withMedia) return null;
    const g = { v: 0, el, cancelScheduledValues() {}, setTargetAtTime(v) { this.v = v; } };
    gains.push(g);
    return { gain: g, now: 0 };
  }
};
const tap = () => (handlers.pointerdown || []).forEach(f => f({}));
const vis = () => (docHandlers.visibilitychange || []).forEach(f => f());
const fresh = () => { delete require.cache[require.resolve('../game/music.js')]; for (const k in handlers) delete handlers[k]; for (const k in docHandlers) delete docHandlers[k]; return require('../game/music.js'); };

/* ---- an MP3's length from its frames ---- */
function mp3(file) {
  const b = fs.readFileSync(file);
  let i = 0;
  const id3 = b.slice(0, 3).toString() === 'ID3';
  if (id3) i = 10 + ((b[6] << 21) | (b[7] << 14) | (b[8] << 7) | b[9]);
  const RATES = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
  const K1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], K2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
  let frames = 0, samples = 0, rate = 0;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff || (b[i + 1] & 0xe0) !== 0xe0) { i++; continue; }
    const ver = (b[i + 1] >> 3) & 3, layer = (b[i + 1] >> 1) & 3, bi = b[i + 2] >> 4, si = (b[i + 2] >> 2) & 3, pad = (b[i + 2] >> 1) & 1;
    if (ver === 1 || layer !== 1 || bi === 0 || bi === 15 || si === 3) { i++; continue; }
    rate = RATES[ver][si];
    const per = ver === 3 ? 1152 : 576;
    frames++; samples += per; i += Math.floor((per / 8) * (ver === 3 ? K1 : K2)[bi] * 1000 / rate) + pad;
  }
  return { id3, frames, rate, seconds: rate ? samples / rate : 0, bytes: b.length };
}

function get(port, p, headers) {
  return new Promise((res, rej) => {
    http.get({ host: '127.0.0.1', port, path: p, headers: headers || {} }, r => {
      const chunks = [];
      r.on('data', c => chunks.push(c));
      r.on('end', () => res({ status: r.statusCode, headers: r.headers, body: Buffer.concat(chunks) }));
    }).on('error', rej);
  });
}

(async () => {
  const Music = require('../game/music.js');
  const file = path.join(ROOT, Music.FILE);
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

  /* ---- the file ---- */
  ok(fs.existsSync(file), 'the song is there: ' + Music.FILE);
  const m = mp3(file);
  ok(m.frames > 5000 && m.rate === 48000, 'a real MP3: ' + m.frames + ' frames at ' + m.rate + ' Hz');
  ok(Math.abs(m.seconds - 183.8) < 1, 'three minutes and four seconds of it (' + m.seconds.toFixed(1) + ' s)');
  ok(!m.id3 && m.bytes < 4.5e6, 'tags and cover art taken out (' + (m.bytes / 1e6).toFixed(2) + ' MB, no ID3)');

  /* ---- the page, the cache ---- */
  const at = s => html.indexOf('<script src="game/' + s + '"></script>');
  ok(at('sound.js') >= 0 && at('music.js') > at('sound.js') && at('music.js') < at('main.js'), 'on the page: after sound.js, before main.js');
  ok(/<button id="bMusic">MUSIC: ON<\/button>/.test(html), 'MUSIC beside SOUND on the first screen');
  ok(sw.includes("'./game/music.js'") && !sw.includes('i-think-therefore-i-tank'), 'music.js in the offline cache, the song not (4.4 MB)');
  const re = /const STREAMED = (\/.*\/);/.exec(sw);
  const streamed = re && eval(re[1]);
  ok(!!streamed && streamed.test('/' + Music.FILE) && streamed.test('/hanky/' + Music.FILE) && !streamed.test('/audio/voice/C01_N01.mp3'),
     'the service worker leaves the song to the browser (it streams it), and only the song');
  ok(!sw.includes("'v42-first-voices'"), 'a new cache VERSION');
  const main = fs.readFileSync(path.join(ROOT, 'game/main.js'), 'utf8');
  ok(/function show\(which\)[\s\S]*?Music\.menus\(true\)[\s\S]*?\n\}/.test(main) && /function showGame\(\)\s*\{\s*if \(typeof Music !== 'undefined'\) Music\.menus\(false\)/.test(main),
     'main.js: every menu says so (show), and so does every game (showGame)');

  /* ---- the server: whole, and in pieces ---- */
  const port = 30000 + (process.pid % 20000);
  const srv = spawn(process.execPath, [path.join(ROOT, 'server/index.js')], { env: Object.assign({}, process.env, { PORT: String(port) }), stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise(r => { srv.stdout.on('data', d => { if (/HANKY server on/.test(d)) r(); }); setTimeout(r, 3000); });
  try {
    const whole = fs.readFileSync(file);
    const all = await get(port, '/' + Music.FILE);
    ok(all.status === 200 && all.headers['content-type'] === 'audio/mpeg' && all.headers['accept-ranges'] === 'bytes' && +all.headers['content-length'] === whole.length && all.body.equals(whole),
       'served whole: 200, audio/mpeg, accept-ranges, its length');
    const a = await get(port, '/' + Music.FILE, { Range: 'bytes=1000-1999' });
    ok(a.status === 206 && a.headers['content-range'] === 'bytes 1000-1999/' + whole.length && +a.headers['content-length'] === 1000 && a.body.equals(whole.subarray(1000, 2000)),
       'bytes=1000-1999: 206, those thousand bytes');
    const b = await get(port, '/' + Music.FILE, { Range: 'bytes=' + (whole.length - 500) + '-' });
    ok(b.status === 206 && b.body.equals(whole.subarray(whole.length - 500)), 'bytes=n-: to the end');
    const c = await get(port, '/' + Music.FILE, { Range: 'bytes=-300' });
    ok(c.status === 206 && c.body.equals(whole.subarray(whole.length - 300)), 'bytes=-300: the last 300');
    const d = await get(port, '/' + Music.FILE, { Range: 'bytes=' + (whole.length + 10) + '-' });
    ok(d.status === 416 && d.headers['content-range'] === 'bytes */' + whole.length, 'past the end: 416');
    const e = await get(port, '/' + Music.FILE, { Range: 'bytes=0-' + (whole.length * 2) });
    ok(e.status === 206 && e.body.equals(whole), 'a range past the end is cut to the file');
    const pg = await get(port, '/index.html');
    ok(pg.status === 200 && +pg.headers['content-length'] === fs.statSync(path.join(ROOT, 'index.html')).size, 'the page as before, now with its length');
  } finally { srv.kill(); }

  /* ---- playing ---- */
  Music.menus(true);
  ok(!Music.playing && els.length === 0, 'a menu, but no tap yet: nothing plays, nothing is fetched');
  tap();
  const el = els[0];
  ok(Music.playing && el && !el.paused && el.loop && el.src === Music.FILE && gains[0].v === Music.VOLUME, 'the first tap on a menu: it plays, looped, faded in to ' + Music.VOLUME);
  ok(gains[0].el === el, 'through the game\'s own audio (Sound.media), so SOUND and the limiter cover it');
  el.currentTime = 42;
  Music.menus(false);
  ok(!Music.playing && gains[0].v === 0, 'a game starts: it fades out');
  await sleep(700);
  ok(el.paused, 'and pauses once faded');
  Music.menus(true);
  ok(Music.playing && !el.paused && el.currentTime === 42 && els.length === 1, 'the next menu: it carries on where it was (same element, 42 s in)');
  Music.menus(true);
  ok(el.plays === 2, 'a menu that was already up: no second start');
  Sound.on = false; Music.update();
  ok(!Music.playing && gains[0].v === 0, 'SOUND off: it stops');
  Sound.on = true; Music.update();
  ok(Music.playing, 'SOUND on: back');
  ok(Music.toggle() === false && !Music.playing && storeMap['bb.music'] === 'off', 'MUSIC off: it stops, and that is remembered');
  ok(Music.toggle() === true && Music.playing && storeMap['bb.music'] === 'on', 'MUSIC on: back');
  document.hidden = true; vis();
  ok(!Music.playing, 'the tab hidden: it stops');
  document.hidden = false; vis();
  ok(Music.playing, 'shown again: back');

  /* remembered off: a new page load stays quiet */
  storeMap['bb.music'] = 'off';
  let M2 = fresh();
  M2.menus(true); tap();
  ok(!M2.on && !M2.playing, 'MUSIC off from before: a new page stays quiet');
  storeMap['bb.music'] = 'on';

  /* refused by the browser: it waits for the next tap, and does not ask every frame */
  els.length = 0; refuse = true;
  M2 = fresh();
  M2.menus(true); tap();
  await sleep(10);
  ok(!M2.playing && els[0].plays === 1, 'the browser refuses: not playing');
  M2.menus(true); M2.menus(true);
  ok(els[0].plays === 1, 'and not asked again until another tap');
  refuse = false; tap();
  ok(M2.playing && els[0].plays === 2 && !els[0].paused, 'the next tap: it plays');

  /* a test version opened straight into a game: the first tap unlocks it silently */
  els.length = 0;
  M2 = fresh();
  M2.menus(false); tap();
  await sleep(10);
  ok(!M2.playing && els[0] && els[0].plays === 1 && els[0].paused, 'the first tap in a game: played silently once and paused (iOS needs that)');
  M2.menus(true);
  ok(M2.playing && !els[0].paused, 'then the menu: it plays');

  /* without the page's audio: the element's own volume */
  els.length = 0; Sound.withMedia = false;
  M2 = fresh();
  M2.menus(true); tap();
  ok(M2.playing && els[0].volume === M2.VOLUME, 'no WebAudio: the element\'s own volume (' + els[0].volume + ')');
  M2.menus(false);
  ok(els[0].volume === 0, 'and to 0 as a game starts');
})().catch(e => { console.log('FAIL ' + (e && e.stack || e)); process.exitCode = 1; });
