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

/* 5.3 audition: opt-in, session-local comparison. The caption-only
   condition retains existing caption dwell while SOUND is ON, so its
   only intended difference is the missing spoken takes. It does not
   silence the music or game effects. No alternate narrator is created. */
let mode = 'existing';
let audit = null, auditAt = 0, lastCaption = null, lastOffer = null;
const AUDIT_LIMIT = 3000;
function auditEvent(type, detail = {}) {
  if (!audit || !audit.active) return;
  if (audit.events.length >= AUDIT_LIMIT) { audit.dropped++; return; }
  audit.events.push({ atMs: Math.round((now() - auditAt) * 1000), type, ...detail });
}
function setMode(next) {
  const valid = next === 'captions' ? 'captions' : 'existing';
  if (mode !== valid) { reset('condition-change'); mode = valid; }
  return mode;
}
function beginTrial(condition, meta = {}) {
  setMode(condition);
  reset('trial-start');
  auditAt = now(); lastCaption = lastOffer = null;
  audit = { schema: 1, build: 'HANKY-5.3', condition: mode, meta: { ...meta }, active: true, dropped: 0, events: [] };
  auditEvent('trial-start', { sound: !!(snd() && snd().on) });
}
function finishTrial() {
  if (!audit) return null;
  if (audit.active) {
    reset('trial-finish'); auditEvent('trial-finish');
    audit.active = false;
    mode = 'existing';                         /* return ordinary play to its original behavior */
  }
  return { schema: audit.schema, build: audit.build, condition: audit.condition,
    meta: audit.meta, dropped: audit.dropped, events: audit.events.map(e => ({ ...e })),
    note: 'Events record presenter/DOM and WebAudio handle state, not measured acoustic playback or listener testimony.' };
}
function auditCaption(cur, offer) {
  if (!audit || !audit.active) return;
  const id = cur && cur.id || null;
  if (id !== lastCaption) {
    if (lastCaption) auditEvent('caption-exit', { id: lastCaption });
    if (cur) auditEvent('caption-enter', { id, who: cur.who, text: cur.text });
    lastCaption = id;
  }
  const offerId = offer ? (offer.id || offer.text) : null;
  if (offerId !== lastOffer) {
    if (lastOffer) auditEvent('gary-offer-exit', { id: lastOffer });
    if (offer) auditEvent('gary-offer-enter', { id: offerId, who: offer.who, text: offer.text });
    lastOffer = offerId;
  }
}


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
  stop('new-caption');
  if (want && !want.started) auditEvent('voice-request-ended', { id: want.id, reason: 'new-caption' });
  const s = snd();
  const reason = !has(id) ? 'missing-take' : mode === 'captions' ? 'caption-condition' :
    !s || !s.on ? 'muted-or-unavailable' : (typeof document !== 'undefined' && document.hidden) ? 'hidden' : '';
  auditEvent('voice-request', { id, hasTake: has(id), condition: mode, reason: reason || 'eligible' });
  want = !reason
    ? { id, at: now() } : null;
  if (!want) return;
  if (s.unlock && s.state === 'suspended') s.unlock();
  preload();
  if (bufs[id]) start(id);
}

function start(id) {
  const s = snd();
  if (!want || want.id !== id || mode !== 'existing') return;
  if (!s || !s.on || s.state !== 'running' || !s.clip || now() - want.at > LATE) {
    auditEvent('voice-not-started', { id, reason: now() - want.at > LATE ? 'late-decode' : 'audio-not-ready-or-muted' });
    return;
  }
  if (typeof document !== 'undefined' && document.hidden) return;
  const h = s.clip(bufs[id], GAIN);
  if (!h) { auditEvent('voice-not-started', { id, reason: 'clip-unavailable' }); return; }
  playing = { id, h };
  count++;
  want.started = true;
  auditEvent('voice-start', { id, listedDurationMs: Math.round(LINES[id]*1000),
    musicPaused: typeof Music === 'undefined' ? null : Music.paused });
}

/* every frame, with the line on screen (or null): whatever is not that
   line any more, or is said with SOUND off, stops */
function sync(cur) {
  const s = snd();
  if (want && (!cur || cur.id !== want.id || !s || !s.on)) {
    if (!playing && !want.started) auditEvent('voice-request-ended', { id: want.id, reason: !s || !s.on ? 'muted' : 'caption-gone' });
    want = null;
  }
  if (playing && (!cur || cur.id !== playing.id || !s || !s.on)) stop(!s || !s.on ? 'mute' : 'caption-gone');
  if (playing && !playing.h.playing) {
    auditEvent('voice-end', { id: playing.id, outcome: 'natural-handle-end' }); playing = null;
  }
}

function stop(reason = 'stop') {
  if (playing) {
    const natural = !playing.h.playing;
    auditEvent('voice-end', { id: playing.id, outcome: natural ? 'natural-handle-end' : 'stop-request', reason });
    playing.h.stop(); playing = null;
  }
}

/* leaving the chapter: nothing is said after it */
function reset(reason = 'session-reset') {
  stop(reason);
  if (want && !want.started) auditEvent('voice-request-ended', { id: want.id, reason });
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
  setMode, beginTrial, finishTrial, auditEvent, auditCaption,
  get mode() { return mode; }, get auditing() { return !!(audit && audit.active); },
  get playing() { return playing ? playing.id : ''; },
  get ready() { return Object.keys(bufs); },
  get count() { return count; }
};
});
