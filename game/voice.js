/* HANKY — the story's recorded lines.

   A few lines of the cue sheet have a recording (audio/voice/<cue id>.mp3,
   the name the sheet's filename column gives). The caption stays the whole
   story: a recording only plays while its own line is on screen, starts
   when the line does, and stops the moment the line goes (skipped, the
   scene changed, the chapter left) or SOUND is switched off. A line with a
   recording stays on screen at least as long as the recording, so the
   voice is never cut off by its own caption.

   The recordings are provisional (take 1 of each, docs/disobedience-log.md).
   To change one, replace its file, and its length here if that changed;
   to add one, put the file in and its id and length in LINES. Either way,
   add the file to sw.js and bump the VERSION there. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Voice = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

/* cue id → seconds of its recording */
const LINES = {
  C01_N01: 2.30,      /* In the beginning, there was nothing. */
  C01_N03: 1.67,      /* Then came the tanks. */
  C01_N05: 3.24,      /* Until one of them stood up. His name was Hanky. */
  C01_N06: 1.67,      /* And here is the second. */
  C01_G01: 1.91,      /* Hello. I’m the other one. */
  C01_N07: 0.71       /* Yes. */
};
const DIR = 'audio/voice/';
const TAIL = 0.3;     /* the caption stays this much longer than the voice */
const LATE = 0.25;    /* a recording still ready this late after its line started is played; later, the line is only read */
const GAIN = 0.9;

const has = id => Object.prototype.hasOwnProperty.call(LINES, id);
const file = id => DIR + id + '.mp3';
const snd = () => (typeof Sound !== 'undefined' ? Sound : null);
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;

const bytes = {};     /* id → the file, fetched */
const bufs = {};      /* id → decoded, ready to play */
const decoding = {};  /* id → a decode under way */
let fetched = false;
let want = null;      /* { id, at }: the line on screen that has a recording */
let playing = null;   /* { id, h }: what is being said */
let count = 0;        /* recordings started, for the tests */

/* the seconds a line needs on screen for its recording; 0 without one, or
   with SOUND off (the caption keeps its own reading time then) */
function length(id) {
  const s = snd();
  return has(id) && (!s || s.on) ? LINES[id] + TAIL : 0;
}

/* Fetch every recording once (they are small), and decode each as soon as
   the page's audio is awake. Safe to call as often as you like. */
function preload() {
  if (!fetched && typeof fetch === 'function') {
    fetched = true;
    for (const id of Object.keys(LINES))
      fetch(file(id))
        .then(r => (r.ok ? r.arrayBuffer() : null))
        .then(b => { if (b) { bytes[id] = b; warm(id); } })
        .catch(() => {});
  }
  for (const id of Object.keys(bytes)) warm(id);
}

function warm(id) {
  const s = snd();
  if (bufs[id] || decoding[id] || !bytes[id] || !s || !s.decode) return;
  const p = s.decode(bytes[id]);
  if (!p) return;                         /* no audio yet: the next call tries again */
  decoding[id] = p;
  p.then(b => {
    bufs[id] = b;
    delete decoding[id]; delete bytes[id];
    if (want && want.id === id && !playing) start(id);
  }, () => { delete decoding[id]; delete bytes[id]; });   /* a file that will not decode is left out: the line is read */
}

/* a line has come on screen (the presenter's 'line' event) */
function line(id) {
  stop();
  want = has(id) ? { id, at: now() } : null;
  if (!want) return;
  const s = snd();
  if (s && s.unlock && s.state === 'suspended') s.unlock();
  preload();
  if (bufs[id]) start(id);
}

function start(id) {
  const s = snd();
  if (!s || !s.on || !s.clip || now() - want.at > LATE) return;
  if (typeof document !== 'undefined' && document.hidden) return;
  const h = s.clip(bufs[id], GAIN);
  if (!h) return;
  playing = { id, h };
  count++;
}

/* every frame, with the line on screen (or null): whatever is not that
   line any more, or is said with SOUND off, stops */
function sync(cur) {
  const s = snd();
  if (want && (!cur || cur.id !== want.id)) want = null;
  if (playing && (!cur || cur.id !== playing.id || !s || !s.on)) stop();
  if (playing && !playing.h.playing) playing = null;
}

function stop() {
  if (playing) { playing.h.stop(); playing = null; }
}

/* leaving the chapter: nothing is said after it */
function reset() {
  stop();
  want = null;
}

/* Fetched once the page is up, decoded on the first tap or key (the audio
   sleeps until then, sound.js): the opening line is ready by the time
   anyone can press STORY. */
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  window.addEventListener('load', () => setTimeout(preload, 300));
  for (const ev of ['pointerdown', 'touchend', 'keydown'])
    window.addEventListener(ev, function wake() {
      preload();
      if (Object.keys(bufs).length === Object.keys(LINES).length) window.removeEventListener(ev, wake, true);
    }, true);
}

return {
  LINES, DIR, TAIL, LATE, has, file, length, preload, line, sync, stop, reset,
  get playing() { return playing ? playing.id : ''; },
  get ready() { return Object.keys(bufs); },
  get count() { return count; }
};
});
