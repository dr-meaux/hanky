/* HANKY — the theme song, "I Think, Therefore I Tank", on the menus.

   It plays while a menu is up (the first screen, the lobby, the results),
   from the first tap or key (browsers allow no sound before one), loops,
   and fades out the moment a game starts, so nothing in the game is ever
   said over it; back on a menu it carries on where it was. SOUND off
   silences it with everything else, and MUSIC off (beside SOUND on the
   first screen) silences only it. A hidden tab hears nothing.

   It is streamed by an <audio> element, not decoded whole (three minutes
   would be ~70 MB of samples), through the game's own volume and limiter
   where the browser can (sound.js). It is not in the offline cache: at
   4.4 MB that would be most of the game's download, so offline the menus
   are quiet. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Music = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

const FILE = 'audio/music/i-think-therefore-i-tank.mp3';
const TITLE = 'I Think, Therefore I Tank';
const VOLUME = 0.45;          /* under the menu clicks */
const IN = 1.5, OUT = 0.4;    /* seconds to fade in on a menu, and out as a game starts */

function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function store(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
const snd = () => (typeof Sound !== 'undefined' ? Sound : null);
const hidden = () => typeof document !== 'undefined' && document.hidden;

let on = load('bb.music') !== 'off';
let el = null, out = null;    /* the element, and its gain in the page's audio (null: its own volume) */
let woken = false;            /* a tap or key has come: the browser lets it play */
let menus = false;            /* a menu is up (main.js) */
let playing = false;
let pauseT = 0;

function setup() {
  if (el) return el;
  if (typeof Audio === 'undefined') return null;
  el = new Audio();
  el.loop = true;
  el.preload = 'auto';
  el.src = FILE;
  const s = snd();
  out = s && s.media ? s.media(el) : null;
  if (!out) el.volume = 0;
  return el;
}

function fade(v, t) {
  if (out) {
    const now = out.now;
    out.gain.cancelScheduledValues(now);
    out.gain.setTargetAtTime(v, now, t / 3);
  } else el.volume = v;
}

function wanted() {
  const s = snd();
  return on && woken && menus && (!s || s.on) && !hidden();
}

/* play or stop, as things now are */
function update() {
  const w = wanted();
  if (w === playing) return;
  playing = w;
  clearTimeout(pauseT);
  if (w) {
    if (!setup()) { playing = false; return; }
    fade(VOLUME, IN);
    const p = el.play();
    /* refused (no tap the browser counts yet): wait for the next one */
    if (p && p.catch) p.catch(() => { playing = false; woken = false; });
  } else if (el) {
    fade(0, OUT);
    pauseT = setTimeout(() => { if (!playing) el.pause(); }, OUT * 1000 + 150);
  }
}

/* the first tap or key: if a menu is up it starts; if not (a test version
   opened straight into a game), the element is played silently once and
   paused, which is what iOS needs before it lets it play later */
function wake() {
  if (woken) return;
  woken = true;
  update();
  if (!playing && on && setup()) {
    const p = el.play();
    if (p && p.then) p.then(() => { if (!playing) el.pause(); }, () => { woken = false; });
  }
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  for (const ev of ['pointerdown', 'touchend', 'keydown', 'mousedown']) window.addEventListener(ev, wake, true);
  document.addEventListener('visibilitychange', update);
}

return {
  FILE, TITLE, VOLUME,
  /* main.js: a menu has come up (true) or a game has started (false) */
  menus(v) { menus = !!v; update(); },
  /* Chapter 1 can speak on its first frame. Stop the stream before the
     yard is built, preserving its position for the next menu. */
  enterStory() {
    menus = false;
    update();
    clearTimeout(pauseT);
    if (el) el.pause();
  },
  /* after SOUND is switched */
  update,
  get on() { return on; },
  toggle() { on = !on; store('bb.music', on ? 'on' : 'off'); update(); return on; },
  get playing() { return playing; },
  get time() { return el ? el.currentTime : 0; },
  get paused() { return !el || el.paused; }
};
});
