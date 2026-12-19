/* The story's recorded lines (game/voice.js): every recording belongs to a
   cue on the sheet and has the file name the sheet gives it, is a real MP3
   as long as voice.js says, is on the page and in the offline cache; a line
   with a recording stays on screen long enough to be heard; and a
   recording plays only with its own line, stops when that line goes or
   SOUND is switched off, never starts late, and is gone with the chapter.
   The audio is a stand-in here: the browser test hears the real one. */
'use strict';
const fs = require('fs'), path = require('path');
const Cues = require('../game/cues.js'), Story = require('../game/story.js'), Presenter = require('../game/presenter.js');
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const ROOT = path.join(__dirname, '..');

/* ---- a stand-in for the page's audio and fetch, before voice.js looks ---- */
const clips = [];
const fake = {
  on: true, state: 'running', awake: true, slow: false,
  pending: [],
  unlock() {},
  decode(bytes) {
    if (!this.awake) return null;
    const p = new Promise((res, rej) => {
      const done = () => (bytes && bytes.byteLength > 100 ? res({ bytes: bytes.byteLength }) : rej(new Error('bad')));
      if (this.slow) this.pending.push(done); else done();
    });
    return p;
  },
  clip(buf, v) {
    if (!this.on) return null;
    const h = { buf, v, stopped: false, ended: false, get playing() { return !this.stopped && !this.ended; }, stop() { this.stopped = true; } };
    clips.push(h);
    return h;
  }
};
global.Sound = fake;
global.fetch = async u => {
  const f = path.join(ROOT, u);
  if (!fs.existsSync(f)) return { ok: false };
  const b = fs.readFileSync(f);
  return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) };
};
let clock = 1000;
const realNow = performance.now.bind(performance);
performance.now = () => clock * 1000;
const Voice = require('../game/voice.js');
const flush = () => new Promise(r => setTimeout(r, 0));

/* ---- the sheet's filename column ---- */
function rowsOf(text) {
  const rows = [];
  let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f.replace(/\r$/, '')); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows;
}
const sheet = rowsOf(fs.readFileSync(path.join(ROOT, 'docs/story/HANKY-Cues.csv'), 'utf8').replace(/^﻿/, ''));
const head = sheet[0], ID = head.indexOf('id'), FILE = head.indexOf('filename'), EN = head.indexOf('english');
const fileOf = {}, textOf = {};
for (const r of sheet.slice(1)) if (r[ID]) { fileOf[r[ID]] = r[FILE]; textOf[r[ID]] = r[EN]; }

/* ---- an MP3's length from its frames (MPEG-1/2/2.5 layer III) ---- */
function mp3(file) {
  const b = fs.readFileSync(file);
  let i = 0;
  if (b.slice(0, 3).toString() === 'ID3') i = 10 + ((b[6] << 21) | (b[7] << 14) | (b[8] << 7) | b[9]);
  const RATES = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
  const KBPS1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
  const KBPS2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
  let frames = 0, samples = 0, rate = 0, kbps = 0;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff || (b[i + 1] & 0xe0) !== 0xe0) { i++; continue; }
    const ver = (b[i + 1] >> 3) & 3, layer = (b[i + 1] >> 1) & 3, bi = b[i + 2] >> 4, si = (b[i + 2] >> 2) & 3, pad = (b[i + 2] >> 1) & 1;
    if (ver === 1 || layer !== 1 || bi === 0 || bi === 15 || si === 3) { i++; continue; }
    rate = RATES[ver][si];
    kbps = (ver === 3 ? KBPS1 : KBPS2)[bi];
    const per = ver === 3 ? 1152 : 576;
    const len = Math.floor((per / 8) * kbps * 1000 / rate) + pad;
    frames++; samples += per; i += len;
  }
  return { id3: b.slice(0, 3).toString() === 'ID3', frames, rate, kbps, seconds: rate ? samples / rate : 0 };
}

(async () => {
  const ids = Object.keys(Voice.LINES);
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

  /* ---- the files ---- */
  ok(ids.length === 6 && ['C01_N01', 'C01_N03', 'C01_N05', 'C01_N06', 'C01_G01', 'C01_N07'].every(id => Voice.has(id)),
     'six recorded lines: C01_N01, N03, N05, N06, G01, N07 (' + ids.join(' ') + ')');
  for (const id of ids) {
    const f = path.join(ROOT, Voice.file(id));
    ok(Cues.cues[id].who === (id === 'C01_G01' ? 'GARY' : 'NARRATOR'), id + ': correct speaker');
    ok(!!Cues.cues[id], id + ': a cue on the sheet');
    ok(fileOf[id] === id + '.mp3' && path.basename(f) === fileOf[id], id + ': the file name the sheet gives it (' + fileOf[id] + ')');
    ok(fs.existsSync(f), id + ': ' + Voice.file(id) + ' is there');
    if (!fs.existsSync(f)) continue;
    const m = mp3(f);
    ok(m.frames > 10 && m.rate >= 22050, id + ': a real MP3 (' + m.frames + ' frames, ' + m.kbps + ' kbps, ' + m.rate + ' Hz)');
    ok(Math.abs(m.seconds - Voice.LINES[id]) < 0.1, id + ': as long as voice.js says (' + m.seconds.toFixed(2) + ' s from its frames, ' + Voice.LINES[id] + ' s listed)');
    ok(sw.includes("'./" + Voice.file(id) + "'"), id + ': in the offline cache (sw.js)');
  }
  const files = fs.readdirSync(path.join(ROOT, 'audio/voice'));
  ok(files.every(f => ids.includes(f.replace(/\.mp3$/, ''))), 'no file in audio/voice without its line in voice.js (' + files.length + ' files)');
  ok(sw.includes("'./game/voice.js'") && !sw.includes("'v41-first-day'"), 'voice.js in the offline cache, and a new cache VERSION');
  const at = s => html.indexOf('<script src="game/' + s + '"></script>');
  ok(at('voice.js') > at('sound.js') && at('voice.js') < at('storyplay.js') && at('sound.js') >= 0, 'on the page: after sound.js, before storyplay.js');
  ok(/'\.mp3': 'audio\/mpeg'/.test(fs.readFileSync(path.join(ROOT, 'server/index.js'), 'utf8')), 'the server says what an .mp3 is');

  /* ---- time on screen ---- */
  for (const id of ids) {
    const read = Story.dwell(Cues.cues[id].text), t = Math.max(read, Voice.length(id));
    ok(t >= Voice.LINES[id] + Voice.LATE && t >= read, id + ': on screen ' + t.toFixed(2) + ' s, voice ' + Voice.LINES[id] + ' s (reading time ' + read.toFixed(2) + ' s)');
  }
  ok(Voice.length('C01_N02') === 0 && Voice.length('nope') === 0, 'a line with no recording keeps its reading time');
  fake.on = false;
  ok(Voice.length('C01_N01') === 0, 'with SOUND off, every line keeps its reading time');
  fake.on = true;
  /* the presenter asks with the id */
  let asked = [];
  const pres = new Presenter.Presenter({ cues: Cues, features: Story.FEATURES, dwell: (text, id) => { asked.push(id); return Math.max(Story.dwell(text), Voice.length(id)); } });
  pres.play('C01_N07', { once: false });
  const ev = [];
  for (let i = 0; i < 400 && pres.busy; i++) for (const e of pres.tick(1 / 60)) ev.push(e);
  ok(asked[0] === 'C01_N07', 'the presenter tells dwell which line it is (' + asked.join(',') + ')');
  ok(ev.some(e => e.type === 'line' && e.name === 'C01_N07'), "and says 'line' as it comes on screen, which is when the voice starts");

  /* ---- playing ---- */
  Voice.preload();
  for (let i = 0; i < 20 && Voice.ready.length < ids.length; i++) await flush();
  ok(Voice.ready.length === ids.length, 'every recording fetched and decoded (' + Voice.ready.length + ')');
  const L = id => ({ id, who: Cues.cues[id].who, text: Cues.cues[id].text });

  Voice.line('C01_N01'); Voice.sync(L('C01_N01'));
  ok(Voice.playing === 'C01_N01' && clips.length === 1 && clips[0].v > 0, 'its line comes on screen: it is said');
  clock += 1; Voice.sync(L('C01_N01'));
  ok(Voice.playing === 'C01_N01' && !clips[0].stopped, 'and goes on while the line is there');
  Voice.sync(L('C01_N02'));
  ok(Voice.playing === '' && clips[0].stopped, 'the line goes (the next one, unrecorded): the voice stops');
  Voice.line('C01_N02'); Voice.sync(L('C01_N02'));
  ok(clips.length === 1 && Voice.playing === '', 'a line with no recording is only read');

  Voice.line('C01_N03'); Voice.sync(L('C01_N03'));
  Voice.sync(null);
  ok(clips[1] && clips[1].stopped && Voice.playing === '', 'SKIP INTRO (no line on screen): the voice stops');
  Voice.line('C01_N05'); Voice.sync(L('C01_N05'));
  fake.on = false; Voice.sync(L('C01_N05'));
  ok(clips[2] && clips[2].stopped && Voice.playing === '', 'SOUND switched off mid-line: the voice stops');
  Voice.line('C01_N06'); Voice.sync(L('C01_N06'));
  ok(clips.length === 3 && Voice.playing === '', 'with SOUND off, nothing is said');
  fake.on = true;
  Voice.line('C01_N06'); Voice.sync(L('C01_N06'));
  Voice.line('C01_G01'); Voice.sync(L('C01_G01'));
  ok(clips[3].stopped && Voice.playing === 'C01_G01' && clips.length === 5, 'the next recorded line takes over from the one before');
  clips[4].ended = true; Voice.sync(L('C01_G01'));
  ok(Voice.playing === '', 'a recording that has ended is not playing');
  Voice.line('C01_N07'); Voice.reset();
  ok(clips[5].stopped && Voice.playing === '', 'leaving the chapter: the voice stops');

  /* late: a recording not ready when its line starts is played only if it is ready soon after */
  const Voice2 = (() => { delete require.cache[require.resolve('../game/voice.js')]; return require('../game/voice.js'); })();
  fake.slow = true;
  Voice2.preload();
  for (let i = 0; i < 20; i++) await flush();
  const n0 = clips.length;
  Voice2.line('C01_N01'); Voice2.sync(L('C01_N01'));
  clock += Voice2.LATE / 2;
  fake.pending.splice(0).forEach(f => f()); for (let i = 0; i < 5; i++) await flush();
  ok(clips.length === n0 + 1 && Voice2.playing === 'C01_N01', 'decoded just after its line started (' + (Voice2.LATE / 2) + ' s): still said');
  Voice2.sync(L('C01_N02'));
  ok(Voice2.playing === '', '(and stopped with its line)');
  /* a fresh module, slow again: ready too late */
  const Voice3 = (() => { delete require.cache[require.resolve('../game/voice.js')]; return require('../game/voice.js'); })();
  Voice3.preload();
  for (let i = 0; i < 20; i++) await flush();
  Voice3.line('C01_N05'); Voice3.sync(L('C01_N05'));
  clock += Voice3.LATE + 0.2;
  const n1 = clips.length;
  fake.pending.splice(0).forEach(f => f()); for (let i = 0; i < 5; i++) await flush();
  ok(clips.length === n1 && Voice3.playing === '', 'ready only ' + (Voice3.LATE + 0.2).toFixed(2) + ' s into its line: not said late, only read');
  /* audio asleep (no tap yet): nothing is decoded until it wakes */
  const Voice4 = (() => { delete require.cache[require.resolve('../game/voice.js')]; return require('../game/voice.js'); })();
  fake.slow = false; fake.awake = false;
  Voice4.preload();
  for (let i = 0; i < 20; i++) await flush();
  ok(Voice4.ready.length === 0, 'before the first tap the files are fetched, not decoded');
  fake.awake = true; Voice4.preload();
  for (let i = 0; i < 20 && Voice4.ready.length < ids.length; i++) await flush();
  ok(Voice4.ready.length === ids.length, 'and decoded once the audio is awake');
  for (const id of ['C01_N02', 'C01_N04', 'RB_N03']) {
    Voice.line(id);
    ok(!Voice.has(id) && !Voice.playing && Story.say(id) === textOf[id], id + ': caption only');
  }
  const count = clips.length;
  fake.state = 'suspended';
  Voice.line('C01_N01');
  fake.state = 'running';
  Voice.sync(L('C01_N01'));
  ok(clips.length === count, 'a denied context never queues a source for the next unlock');
  for (const cause of ['mute', 'scene', 'exit']) {
    delete require.cache[require.resolve('../game/voice.js')];
    const V = require('../game/voice.js');
    fake.slow = true;
    V.line('C01_N01');
    for (let i = 0; i < 10; i++) await flush();
    if (cause === 'mute') {
      fake.on = false; V.sync(L('C01_N01')); fake.on = true;
    } else if (cause === 'scene') V.sync(L('RB_N03'));
    else V.reset();
    fake.pending.splice(0).forEach(f => f());
    await flush();
    ok(V.ready.length === 6 && V.count === 0, cause + ': pending decode within grace period cannot revive a line');
  }
  performance.now = realNow;
})().catch(e => { console.log('FAIL ' + (e && e.stack || e)); process.exitCode = 1; });
