/* HANKY 3D — every sound in the game, made on the spot with WebAudio.
   No sound files: a few oscillators and a second of noise, shaped by
   envelopes and filters, are enough for blocks that go pew, thud and pop —
   and it costs nothing to download and works offline like the rest. (The
   story's recorded voice lines, voice.js, and the theme song, music.js,
   are the files.)
   Sounds out in the world are quieter with distance and pan to the side
   they are on, as heard from your block looking the way the camera does. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Sound = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

let ctx = null, master = null, noise = null;
let on = true;
const VOLUME = 0.8;
const MAX_VOICES = 28;                 /* past this, only the sounds that matter get through */
const lis = { x: 0, y: 0, z: 0, rx: 1, rz: 0 };
const last = new Map();                /* when each sound last went off, so a burst is one sound */
let busy = [];                         /* when each sound still playing ends */

function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function store(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
on = load('bb.sound') !== 'off';

function ensure() {
  if (ctx) return ctx;
  const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  if (!AC) return null;
  try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { try { ctx = new AC(); } catch (e2) { return null; } }
  /* a soft limiter at the end, so a brute going off next to a slam never clips */
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 6;
  comp.attack.value = 0.003; comp.release.value = 0.2;
  master = ctx.createGain();
  master.gain.value = on ? VOLUME : 0;
  master.connect(comp); comp.connect(ctx.destination);
  /* one second of white noise: every hiss, crunch and boom is this, filtered */
  const n = ctx.sampleRate;
  noise = ctx.createBuffer(1, n, n);
  const d = noise.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

/* Browsers let a page make sound only after a tap or a key, and iOS only
   from inside one — so the first of either, anywhere, wakes it up. */
function unlock() {
  const c = ensure();
  if (!c) return;
  if (c.state === 'suspended') c.resume().catch(() => {});
  try {
    const b = c.createBufferSource();
    b.buffer = c.createBuffer(1, 1, 22050);
    b.connect(c.destination); b.start(0);
  } catch (e) {}
}
if (typeof window !== 'undefined') {
  for (const ev of ['pointerdown', 'touchend', 'keydown', 'mousedown'])
    window.addEventListener(ev, function wake() {
      unlock();
      if (ctx && ctx.state === 'running') window.removeEventListener(ev, wake, true);
    }, true);
  /* nothing plays to a hidden tab */
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {});
    else ctx.resume().catch(() => {});
  });
}

/* ---------------- the building blocks ---------------- */

/* a tone that slides from f0 to f1, with a quick attack and a fall-away */
function tone(out, t, type, f0, f1, dur, v, attack) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  const a = attack || 0.004;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out);
  o.start(t); o.stop(t + dur + 0.03);
}

/* noise through a filter that sweeps from f0 to f1 */
function hiss(out, t, dur, v, type, f0, f1, q, attack) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise;
  f.type = type; f.Q.value = q || 0.8;
  f.frequency.setValueAtTime(f0, t);
  if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const a = attack || 0.003;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(out);
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.03);
}

/* a few notes, one after another */
function notes(out, t, type, freqs, step, len, v) {
  freqs.forEach((f, i) => tone(out, t + i * step, type, f, f, i === freqs.length - 1 ? len * 2.5 : len, v, 0.006));
  return (freqs.length - 1) * step + len * 2.5;
}

/* ---------------- the sounds ---------------- */

/* Each one: how loud, how far off it can still be heard, how close
   together two of them may go off, and how to make it. `fn` returns how
   long it lasts. `must` gets through even when everything is going off. */
const R = {
  /* guns: the pea-shooter, then the five from the chests */
  shot:     { vol: 0.22, gap: 0.04, fn: (o, t) => { tone(o, t, 'square', 900, 420, 0.07, 0.5); hiss(o, t, 0.03, 0.3, 'highpass', 3000); return 0.07; } },
  scatter:  { vol: 0.45, gap: 0.08, fn: (o, t) => { hiss(o, t, 0.22, 1, 'lowpass', 3200, 500); tone(o, t, 'sine', 150, 50, 0.16, 0.8); return 0.22; } },
  rapid:    { vol: 0.16, gap: 0.03, fn: (o, t) => { tone(o, t, 'triangle', 1300, 600, 0.045, 0.6); hiss(o, t, 0.03, 0.3, 'bandpass', 2500, 0, 1.5); return 0.05; } },
  slug:     { vol: 0.55, gap: 0.1, far: 55, fn: (o, t) => { tone(o, t, 'sine', 110, 35, 0.45, 1); hiss(o, t, 0.4, 0.8, 'lowpass', 900, 120); tone(o, t, 'square', 70, 40, 0.2, 0.3); return 0.45; } },
  drill:    { vol: 0.22, gap: 0.05, fn: (o, t) => { tone(o, t, 'sawtooth', 220, 880, 0.14, 0.4); hiss(o, t, 0.1, 0.3, 'bandpass', 1500, 3000, 2); return 0.14; } },
  ricochet: { vol: 0.22, gap: 0.05, fn: (o, t) => { tone(o, t, 'sine', 1700, 900, 0.09, 0.6); tone(o, t + 0.01, 'triangle', 2400, 1800, 0.06, 0.2); return 0.1; } },

  /* being hit, hitting, going down */
  hit:      { vol: 0.32, gap: 0.03, fn: (o, t) => { hiss(o, t, 0.07, 0.9, 'bandpass', 1400, 900, 1.2); tone(o, t, 'square', 240, 120, 0.08, 0.4); return 0.08; } },
  hurt:     { vol: 0.5, gap: 0.08, must: true, fn: (o, t) => { tone(o, t, 'sine', 180, 55, 0.22, 1); hiss(o, t, 0.15, 0.7, 'lowpass', 1200, 200); return 0.22; } },
  eh:       { vol: 0.2, gap: 0.025, fn: (o, t) => { hiss(o, t, 0.04, 0.8, 'highpass', 2500); tone(o, t, 'triangle', 700, 420, 0.05, 0.5); return 0.05; } },
  ek:       { vol: 0.4, gap: 0.05, fn: (o, t) => { tone(o, t, 'square', 520, 70, 0.24, 0.5); hiss(o, t, 0.22, 0.8, 'lowpass', 1800, 200); return 0.24; } },
  coin:     { vol: 0.28, gap: 0.06, fn: (o, t) => { tone(o, t, 'sine', 988, 988, 0.07, 0.5); tone(o, t + 0.07, 'sine', 1319, 1319, 0.14, 0.5); return 0.21; } },
  ko:       { vol: 0.45, gap: 0.1, fn: (o, t) => { tone(o, t, 'square', 520, 60, 0.5, 0.5); tone(o, t, 'triangle', 260, 40, 0.5, 0.4); hiss(o, t, 0.4, 0.5, 'lowpass', 1000, 100); return 0.5; } },
  down:     { vol: 0.55, gap: 0.5, must: true, fn: (o, t) => { tone(o, t, 'sawtooth', 300, 40, 0.9, 0.35); tone(o, t, 'sine', 200, 30, 0.9, 0.8); return 0.9; } },
  heart:    { vol: 0.35, gap: 0.85, must: true, fn: (o, t) => { tone(o, t, 'sine', 70, 45, 0.1, 1); tone(o, t + 0.18, 'sine', 66, 42, 0.12, 0.7); return 0.3; } },

  /* the ground */
  slam:     { vol: 0.6, gap: 0.08, far: 50, fn: (o, t) => { tone(o, t, 'sine', 90, 32, 0.45, 1); hiss(o, t, 0.4, 1, 'lowpass', 600, 80); return 0.45; } },
  boom:     { vol: 0.75, gap: 0.08, far: 70, must: true, fn: (o, t) => { tone(o, t, 'sine', 70, 24, 0.8, 1); hiss(o, t, 0.8, 1, 'lowpass', 900, 60); return 0.8; } },
  chip:     { vol: 0.1, gap: 0.03, far: 25, fn: (o, t) => { hiss(o, t, 0.035, 0.8, 'bandpass', 2800, 0, 2); return 0.04; } },
  break:    { vol: 0.28, gap: 0.03, fn: (o, t) => { hiss(o, t, 0.16, 1, 'lowpass', 1600, 250); tone(o, t, 'triangle', 190, 80, 0.12, 0.5); return 0.16; } },
  dig:      { vol: 0.3, gap: 0.03, fn: (o, t, p) => { const k = p.k || 1; hiss(o, t, 0.16, 1, 'lowpass', 1600 * k, 250 * k); tone(o, t, 'triangle', 190 * k, 80 * k, 0.12, 0.5); return 0.16; } },
  scrape:   { vol: 0.1, gap: 0.09, far: 20, fn: (o, t, p) => { hiss(o, t, 0.045, 0.6, 'bandpass', (p.k || 1) * (1500 + Math.random() * 700), 0, 3); return 0.05; } },
  build:    { vol: 0.3, gap: 0.05, fn: (o, t) => { tone(o, t, 'triangle', 300, 220, 0.08, 0.8); hiss(o, t, 0.05, 0.5, 'lowpass', 900); return 0.08; } },
  jump:     { vol: 0.13, gap: 0.05, fn: (o, t, p) => { tone(o, t, 'square', p.double ? 420 : 280, p.double ? 900 : 560, 0.09, 0.4); return 0.09; } },
  click:    { vol: 0.15, gap: 0.03, fn: (o, t) => { tone(o, t, 'triangle', 660, 520, 0.04, 0.6); return 0.04; } },

  /* good things */
  heal:     { vol: 0.3, gap: 0.2, fn: (o, t) => notes(o, t, 'sine', [523, 659, 784], 0.07, 0.07, 0.5) },
  bath:     { vol: 0.16, gap: 0.5, fn: (o, t) => { tone(o, t, 'sine', 784, 988, 0.15, 0.5); return 0.15; } },
  chest:    { vol: 0.38, gap: 0.1, must: true, fn: (o, t) => { hiss(o, t, 0.4, 0.25, 'highpass', 6000); return notes(o, t, 'triangle', [784, 988, 1175, 1568], 0.07, 0.07, 0.5); } },
  empty:    { vol: 0.25, gap: 0.2, fn: (o, t) => { tone(o, t, 'square', 180, 160, 0.025, 0.6); tone(o, t + 0.08, 'square', 160, 140, 0.025, 0.6); return 0.11; } },

  /* the run */
  wave:     { vol: 0.35, gap: 1, must: true, fn: (o, t) => horn(o, t) },
  clear:    { vol: 0.28, gap: 1, must: true, fn: (o, t) => notes(o, t, 'square', [523, 659, 784, 1047], 0.09, 0.09, 0.4) },
  over:     { vol: 0.35, gap: 1, must: true, fn: (o, t) => notes(o, t, 'triangle', [523, 440, 349, 262], 0.16, 0.14, 0.6) },
  win:      { vol: 0.32, gap: 1, must: true, fn: (o, t) => notes(o, t, 'square', [523, 659, 784, 659, 1047], 0.1, 0.1, 0.4) },

  /* what lives down there */
  rumble:   { vol: 0.45, gap: 0.3, far: 50, fn: (o, t) => { hiss(o, t, 0.7, 1, 'lowpass', 220, 120, 0.8, 0.08); tone(o, t, 'sine', 50, 35, 0.6, 0.6, 0.08); return 0.7; } },
  pop:      { vol: 0.45, gap: 0.08, fn: (o, t) => { hiss(o, t, 0.3, 1, 'lowpass', 1200, 150); tone(o, t, 'sine', 160, 55, 0.25, 0.7); return 0.3; } },
  spawn:    { vol: 0.2, gap: 0.04, far: 50, fn: (o, t) => { hiss(o, t, 0.35, 0.8, 'lowpass', 400, 150, 0.8, 0.03); return 0.35; } },

  /* what comes up out of the holes */
  vent:     { vol: 0.7, gap: 0.3, far: 70, must: true, fn: (o, t) => { hiss(o, t, 1.4, 1, 'lowpass', 160, 90, 0.8, 0.2); tone(o, t, 'sine', 42, 30, 1.4, 0.8, 0.2); return 1.4; } },
  blub:     { vol: 0.18, gap: 0.05, far: 25, fn: (o, t) => { tone(o, t, 'sine', 180, 520, 0.09, 0.6, 0.01); return 0.09; } },
  squelch:  { vol: 0.3, gap: 0.15, far: 25, fn: (o, t) => { hiss(o, t, 0.25, 1, 'bandpass', 500, 200, 4); tone(o, t, 'sine', 140, 90, 0.2, 0.5); return 0.25; } },
  grab:     { vol: 0.5, gap: 0.3, must: true, fn: (o, t) => { hiss(o, t, 0.3, 1, 'bandpass', 600, 180, 4); tone(o, t, 'sine', 160, 80, 0.3, 0.6); return 0.3; } },
  shimmer:  { vol: 0.08, gap: 0.2, far: 25, fn: (o, t) => { tone(o, t, 'sine', 1200, 1800, 0.3, 0.3, 0.05); tone(o, t + 0.05, 'sine', 1800, 2400, 0.3, 0.2, 0.05); return 0.35; } },
  whoosh:   { vol: 0.45, gap: 0.3, must: true, fn: (o, t) => { hiss(o, t, 0.55, 1, 'bandpass', 300, 3200, 1.5, 0.05); tone(o, t, 'sine', 220, 1100, 0.5, 0.3, 0.05); return 0.55; } },
  coo:      { vol: 0.12, gap: 1, far: 30, fn: (o, t) => { tone(o, t, 'sine', 480, 520, 0.18, 0.6, 0.03); tone(o, t + 0.25, 'sine', 520, 440, 0.3, 0.6, 0.03); return 0.55; } }
};

/* the horn that starts a wave: two saws a fifth apart, opening up and closing */
function horn(o, t) {
  const f = ctx.createBiquadFilter(), g = ctx.createGain();
  f.type = 'lowpass'; f.Q.value = 2;
  f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(1400, t + 0.25); f.frequency.linearRampToValueAtTime(400, t + 0.9);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.7, t + 0.08);
  g.gain.setValueAtTime(0.7, t + 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
  f.connect(g); g.connect(o);
  for (const fr of [110, 165, 110.6]) {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth'; osc.frequency.value = fr;
    osc.connect(f); osc.start(t); osc.stop(t + 1);
  }
  return 1;
}

/* ---------------- playing them ---------------- */

/* Where the ears are — your block, or the camera's target — and which way
   is right: the camera's right hand, flat on the ground. */
function listen(x, y, z, yaw) {
  lis.x = x; lis.y = y; lis.z = z;
  lis.rx = Math.cos(yaw); lis.rz = -Math.sin(yaw);
}

/* Play `name`, out in the world at (x, y, z), or right in your ears when
   there is no position. `opt` goes to the sound itself (a pitch, say). */
function play(name, x, y, z, opt) {
  if (!on || !ctx || ctx.state !== 'running') return false;
  const r = R[name];
  if (!r) return false;
  const now = ctx.currentTime;
  if (now - (last.has(name) ? last.get(name) : -9) < (r.gap || 0.03)) return false;
  if (busy.length >= MAX_VOICES) busy = busy.filter(e => e > now);
  if (busy.length >= MAX_VOICES && !r.must) return false;
  let gain = r.vol, pan = 0;
  if (x != null) {
    const dx = x - lis.x, dy = y - lis.y, dz = z - lis.z, d = Math.hypot(dx, dy, dz);
    const far = r.far || 40;
    if (d >= far) return false;
    gain *= Math.pow(1 - d / far, 1.5);
    const l = Math.hypot(dx, dz);
    if (l > 0.3) pan = Math.max(-0.85, Math.min(0.85, (dx * lis.rx + dz * lis.rz) / l * 0.85 * Math.min(1, l / 4)));
  }
  if (gain < 0.008) return false;
  last.set(name, now);
  const out = ctx.createGain();
  out.gain.value = gain;
  let tail = out;
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; out.connect(p); tail = p; }
  tail.connect(master);
  const dur = r.fn(out, now + 0.005, opt || {}) || 0.3;
  busy.push(now + dur);
  /* let go of the nodes once it has finished */
  setTimeout(() => { try { tail.disconnect(); if (tail !== out) out.disconnect(); } catch (e) {} }, (dur + 0.3) * 1000);
  return true;
}

/* a buzz in the hand, on the phones that have one, when the sound is on */
function buzz(ms) {
  if (!on || typeof navigator === 'undefined' || !navigator.vibrate) return;
  try { navigator.vibrate(ms); } catch (e) {}
}

/* A recorded clip (a voice line, voice.js): decoded by the page's own audio
   and played through the same volume and limiter as everything else, so
   SOUND turns it off too. Neither does anything before the first tap or key
   has woken the audio up (decode gives null then). */
function decode(bytes) {
  if (!ctx) return null;
  return new Promise((ok, no) => {
    try {
      const p = ctx.decodeAudioData(bytes, ok, no);
      if (p && p.then) p.then(ok, no);
    } catch (e) { no(e); }
  });
}
function clip(buffer, v) {
  if (!ctx || !buffer || !on) return null;
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = buffer;
  g.gain.value = v == null ? 1 : v;
  src.connect(g); g.connect(master);
  let done = false;
  src.onended = () => { done = true; };
  src.start();
  return {
    get playing() { return !done; },
    /* a quick fade, not a click */
    stop() {
      if (done) return;
      done = true;
      const t = ctx.currentTime;
      /* A suspended context cannot run a fade until the tab returns. */
      if (document.hidden) { src.disconnect(); src.stop(); return; }
      g.gain.setTargetAtTime(0, t, 0.015);
      try { src.stop(t + 0.08); } catch (e) {}
    }
  };
}

/* A long piece of music (music.js): streamed by a media element, not
   decoded whole, and fed through the same volume and limiter, so SOUND
   silences it too. Its own gain comes back, for fading; null if this
   browser cannot (music.js then uses the element's own volume). */
function media(el) {
  const c = ensure();
  if (!c || !c.createMediaElementSource) return null;
  try {
    const src = c.createMediaElementSource(el), g = c.createGain();
    g.gain.value = 0;
    src.connect(g); g.connect(master);
    return { gain: g.gain, get now() { return c.currentTime; } };
  } catch (e) { return null; }
}

function setOn(v) {
  on = !!v;
  store('bb.sound', on ? 'on' : 'off');
  if (master) master.gain.setTargetAtTime(on ? VOLUME : 0, ctx.currentTime, 0.02);
  if (on) unlock();
}

return {
  play, listen, unlock, buzz, decode, clip, media,
  get on() { return on; }, set on(v) { setOn(v); },
  toggle() { setOn(!on); return on; },
  get state() { return ctx ? ctx.state : 'none'; },
  get voices() { return ctx ? busy.filter(e => e > ctx.currentTime).length : 0; },
  names: Object.keys(R)
};
});
