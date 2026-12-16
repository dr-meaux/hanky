/* HANKY — STORY: who is talking, and when (T07).

   The cue sheet's exchanges played as text, by the package's rules
   (docs/story/HANKY-Masterbriefing.md §8):

   - one exchange at a time; a new one never cuts into one that is playing;
   - P0/P1 exchanges wait their turn in order; of the optional ones (P2/P3)
     at most one waits, and only for 3 s from the moment that set it off;
   - after an optional exchange, 8 s before the next optional one;
   - priorities choose between exchanges, never inside one: once an
     exchange starts, its rows play in their order;
   - a row behind a feature switch that is off is left out; an exchange
     with nothing left to say is not played at all;
   - each row is checked when it is asked for and again when it plays
     (the guard): when its context has gone, the rest of it goes too;
   - a row can wait for something real to happen first (Gary actually
     back), for a while; when it does not, the rest goes;
   - a SILENCE row is a pause of its own length, and nothing is shown;
   - a line counts as presented after its reading time (or a deliberate
     NEXT), not on its first frame; only presented lines count as heard;
   - an exchange is played once per chapter run: a retry from a checkpoint
     does not repeat it, a whole new run starts afresh;
   - SKIP drops the rest of the exchange; leaving the scene drops all of
     it, queued or not; the session gives the recap of what was lost;
   - going into the background drops what is optional.

   No DOM and no timers: the session calls tick(dt) every frame, like the
   runner, and this runs in Node too, which is how the tests drive it. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Presenter = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

const TTL = 3;              /* an optional exchange waits this long for its turn, from its event */
const COOLDOWN = 8;         /* after an optional exchange, before the next optional one */
const MAX_WAIT = 8;         /* a row waiting for something real gives up after this */

const rank = p => +String(p).slice(1);      /* 'P2' → 2 */

/* o: { cues: the Cues module ({ cues, sequences }), features: { name: on },
        dwell: (text, id) → seconds on screen } */
function Presenter(o) {
  this.cues = o.cues.cues;
  this.seqs = o.cues.sequences;
  this.features = o.features || {};
  this.dwell = o.dwell;
  this.heard = new Set();       /* cue ids presented in this chapter run */
  this.played = new Set();      /* exchanges started in this chapter run */
  this.log = [];                /* what happened, for whoever is debugging */
  this.out = [];
  this.active = null;
  this.queue = [];              /* P0/P1, waiting in order */
  this.optional = null;         /* the one optional exchange allowed to wait */
  this.coolT = 0;
}

Presenter.prototype = {
  /* the rows of an exchange: a sequence from the sheet, or one cue on its
     own; rows behind a feature that is off are left out */
  rows(name) {
    const ids = this.seqs[name] || (this.cues[name] ? [name] : []);
    return ids.filter(id => { const c = this.cues[id]; return c && !(c.gate && !this.features[c.gate]); });
  },
  silent(id) { return this.cues[id].kind === 'SILENCE'; },

  /* Ask for an exchange. opt:
       guard()        still the right moment? checked now, and on every frame it plays
       wait: {id: f}  a row that waits until f() is true (up to maxWait seconds)
       window         seconds from its first line within which every line must start
       cooldown       seconds after it before the next optional (default: 8 if optional)
       once: false    may be played again in this run (a recap)
       front: true    ahead of the others waiting (a recap after a skip)
     true if it is playing or waiting; false, and why in the log, if not. */
  play(name, opt) {
    opt = opt || {};
    const ids = this.rows(name);
    if (!ids.some(id => !this.silent(id))) return this.no(name, 'off');
    if (opt.once !== false && this.played.has(name)) return this.no(name, 'once');
    if ((this.active && this.active.req.name === name) || this.queue.some(q => q.name === name) || (this.optional && this.optional.name === name))
      return this.no(name, 'queued');
    if (opt.guard && !opt.guard()) return this.no(name, 'context');
    const pri = Math.min.apply(null, ids.map(id => rank(this.cues[id].pri)));
    const req = { name, ids, pri, opt, age: 0 };
    if (pri <= 1) {
      if (opt.front) this.queue.unshift(req); else this.queue.push(req);
    } else if (!this.optional || pri < this.optional.pri) {
      if (this.optional) this.emit('dropped', this.optional.name);
      this.optional = req;
    } else return this.no(name, 'busy');
    this.next();
    return true;
  },
  no(name, why) { this.emit('rejected', name, null, why); return false; },
  emit(type, name, ids, why) {
    const e = { type, name };
    if (ids) e.ids = ids;
    if (why) e.why = why;
    this.out.push(e);
    this.log.push(e);
    if (this.log.length > 60) this.log.shift();
  },

  /* nothing playing: the next in line, if its moment has not passed */
  next() {
    while (!this.active) {
      let req = null;
      if (this.queue.length) req = this.queue.shift();
      else if (this.optional && this.coolT <= 0) { req = this.optional; this.optional = null; }
      if (!req) return;
      if (req.opt.guard && !req.opt.guard()) { this.emit('cancelled', req.name, req.ids, 'context'); continue; }
      this.played.add(req.name);
      this.active = { req, i: 0, phase: 'delay', t: this.cues[req.ids[0]].delay / 1000, waited: 0, first: -1, since: 0 };
      this.emit('start', req.name);
    }
  },

  /* time passes, only while the game is being played; returns what happened */
  tick(dt) {
    this.coolT = Math.max(0, this.coolT - dt);
    if (this.optional) {
      this.optional.age += dt;
      if (this.optional.age > TTL) { this.emit('expired', this.optional.name); this.optional = null; }
    }
    const A = this.active;
    if (A) {
      A.since += dt;
      if (A.req.opt.guard && !A.req.opt.guard()) this.stop('cancelled', 'context');
      else this.advance(A, dt);
    }
    this.next();
    const out = this.out;
    this.out = [];
    return out;
  },

  advance(A, dt) {
    let left = dt;
    while (this.active === A) {
      const id = A.req.ids[A.i];
      if (A.phase === 'delay') {
        if (A.t > left) { A.t -= left; return; }
        left -= A.t;
        if (this.silent(id)) { this.row(A, false); continue; }       /* a pause, and it is over */
        A.phase = 'wait';
      }
      if (A.phase === 'wait') {
        const w = A.req.opt.wait && A.req.opt.wait[id];
        if (w && !w()) {
          A.waited += left;
          if (A.waited > (A.req.opt.maxWait != null ? A.req.opt.maxWait : MAX_WAIT)) this.stop('cancelled', 'waited');
          return;
        }
        const at = A.since - left;
        if (A.req.opt.window && A.first >= 0 && at - A.first > A.req.opt.window) { this.stop('cancelled', 'window'); return; }
        if (A.first < 0) A.first = at;
        A.phase = 'line';
        A.t = this.dwell(this.cues[id].text, id);
        this.emit('line', id);
      }
      if (A.t > left) { A.t -= left; return; }
      left -= A.t;
      this.row(A, true);
    }
  },

  /* a row is over: heard, if it was a line; then the next row, or the end */
  row(A, said) {
    const id = A.req.ids[A.i];
    if (said) { this.heard.add(id); this.emit('presented', id); }
    A.i++;
    A.waited = 0;
    if (A.i < A.req.ids.length) { A.phase = 'delay'; A.t = this.cues[A.req.ids[A.i]].delay / 1000; return; }
    this.active = null;
    const cd = A.req.opt.cooldown != null ? A.req.opt.cooldown : A.req.pri > 1 ? COOLDOWN : 0;
    this.coolT = Math.max(this.coolT, cd);
    this.emit('end', A.req.name);
  },

  /* the playing exchange, and what was not said of it */
  stop(type, why) {
    const A = this.active;
    if (!A) return [];
    this.active = null;
    const lost = A.req.ids.slice(A.i).filter(id => !this.silent(id));
    this.emit(type, A.req.name, lost, why);
    return lost;
  },

  /* NEXT: the line on screen has been read */
  nextLine() {
    const A = this.active;
    if (A && A.phase === 'line') { this.row(A, true); this.next(); }
  },
  /* SKIP: the rest of this exchange goes; the ids that were not said come back */
  skip() {
    const lost = this.stop('skipped');
    this.next();
    return lost;
  },
  /* The scene is over (a retry, a skip of the whole practice, the result):
     nothing that was waiting is said after it. The essential ids that were
     lost come back, for the session's recap. History is kept. keep names
     one exchange that goes on into the new scene (the line said as the
     scene changes): it is not stopped, nor taken out of the queue. */
  leave(keep) {
    const going = this.active && !(keep && this.active.req.name === keep);
    const lost = going ? this.stop('cancelled', 'scene').slice() : [];
    const kept = [];
    for (const q of this.queue) {
      if (keep && q.name === keep) { kept.push(q); continue; }
      this.emit('cancelled', q.name, q.ids, 'scene'); lost.push.apply(lost, q.ids);
    }
    if (this.optional) this.emit('cancelled', this.optional.name, this.optional.ids, 'scene');
    this.queue = kept; this.optional = null;
    return lost.filter(id => !this.silent(id) && rank(this.cues[id].pri) <= 1);
  },
  /* into the background: what is optional goes, what is essential waits */
  pause() {
    if (this.active && this.active.req.pri > 1) this.stop('cancelled', 'pause');
    if (this.optional) { this.emit('cancelled', this.optional.name, this.optional.ids, 'pause'); this.optional = null; }
    this.next();
  },

  /* the line on screen, if one is: { id, who, text } */
  get current() {
    const A = this.active;
    if (!A || A.phase !== 'line') return null;
    const id = A.req.ids[A.i], c = this.cues[id];
    return { id, who: c.who, text: c.text };
  },
  get playing() { return this.active ? this.active.req.name : ''; },
  /* something is being said, or is about to be */
  get busy() { return !!this.active || this.queue.length > 0; }
};

return { Presenter, TTL, COOLDOWN, MAX_WAIT };
});
