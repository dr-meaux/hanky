/* HANKY — STORY. Chapter 05, "THE WAY IN" (T12).

   B opened, and the old passage under it followed down to Gary
   (docs/story/HANKY-Masterbriefing.md §4 "Ruimtelijk contract A/B", §6 05).
   Hanky starts on the high ground by the old entrance, where chapter 04
   left him, and GOD says "Try underneath that." The cap is P2's: take one
   block of the old slab out and the rest of it gives way. B counts as open
   only when Hanky has been inside AND the way-out passage is clear now, in
   either order; a tunnel of his own into the shaft is not B. Then down: the
   ledges in the shaft, the junction under it, a stair, and the wide old
   chamber at the bottom, where three walkers and a hopper are. Only once
   they are beaten is Gary put near the mouth of his niche off the chamber,
   and he is found when Hanky stands next to him with a clear sightline. The reunion, and the
   chapter is done. Like c04.js this is the thin layer and no more: no DOM,
   no WebGL, no timers; it runs in Node too, which is how the tests drive
   it.

   - L, build(S, opt)  chapter 04's ground with the old passage dug under
                       B; chapter 06 starts down here, with B open
                       (opt.open)
   - observe           one sim step: the log, and where things stand now
   - Runner            OPEN → DESCEND → FIGHT → FIND → DONE
   - Stage             the runner's effects on a world: the same code in
                       the browser (c05play.js) and the tests

   The way the passage is laid out is the P3 prototype's (finale.js), which
   the designer played and passed: the same shaft, ledges, junction, stair
   and chamber, set five higher under chapter 04's B. Its floors, posts,
   ledges and stair are old stone that nothing breaks. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./story.js'), require('./shaft.js'), require('./c04.js'));
  else root.C05 = factory(root.Story, root.Shaft, root.C04);
})(typeof self !== 'undefined' ? self : this, function (Story, Shaft, C04) {
'use strict';

const HANKY = 1, GARY = 2, TREADY = 3;
const MAT = Shaft.MAT;

/* ---------------- the ground ---------------- */

/* Chapter 04's ground as it was built: the base, the shelf, the platforms
   and terraces, and the high ground with B on it, at 49. Under B, the old
   passage, top to bottom: the shaft, three wide, from the cap down to the
   junction's ceiling, with five ledges round its walls two apart, the two
   lowest on posts from the junction floor; the junction, seventeen square
   and five high; a short tunnel off it to the north (chapter 06's fight
   comes from there); a stair from its south side down five, a block a
   step; and the old chamber, wide and five high, with a niche off its west
   wall, closed at the far end, where Gary is. A box's corners are its
   first and last blocks, both included; a "stand" is the first air over
   it. */
const C4 = C04.L;
const TOP = C4.top.stand;              /* 49 */
const CAP_Y = TOP - 1;                 /* 48: the old slab, flush with the top */
const W = 3;
const L = {
  id: 'C05',
  W,
  ground: C4.ground, top: TOP, capY: CAP_Y,
  foot:     { x0: 63, x1: 65, z0: 72, z1: 74 },                            /* chapter 04's B, and the shaft under it */
  cap:      { x0: 63, x1: 65, z0: 72, z1: 74, y0: CAP_Y, y1: CAP_Y },
  /* the way out that has to be clear (P2): one by two, over the last jump
     out, up to head height on top */
  passage:  { x0: 63, x1: 63, z0: 72, z1: 73, y0: CAP_Y - 1, y1: TOP + 1 },
  shaftLo: 42,                                                             /* the shaft: from here up to the cap */
  junction: { x0: 56, x1: 72, z0: 65, z1: 81, y0: 37, y1: 41 },
  tunnel:   { x0: 63, x1: 65, z0: 56, z1: 64, y0: 37, y1: 39 },
  stairs:   { x0: 63, x1: 65, z0: 82, z1: 87, top: 36 },                   /* down south, a block a step: walked */
  deep:     { x0: 54, x1: 74, z0: 88, z1: 104, y0: 31, y1: 35 },           /* the old chamber */
  niche:    { x0: 47, x1: 53, z0: 97, z1: 99, y0: 31, y1: 33 },
  hanky:    { x: 64.5, z: 67.5 },                                          /* on the high ground, B ahead: where chapter 04 ended */
  anchor:   { x: 50.5, z: 98.5, stand: 31 },                               /* Gary: canonical reset for C06 */
  reunion:  { x: 53.5, z: 98.5, stand: 31 },                               /* C05 only: visible just inside the niche mouth */
  c06:      { x: 54.5, z: 98.5, stand: 31 },                               /* chapter 06: Hanky next to him */
  /* the fights' spots, in order; the spare ones are for when one is taken */
  spawns: {
    c05: [[57.5, 102.5], [64.5, 103.5], [71.5, 102.5], [64.5, 100.5], [60.5, 101.5], [68.5, 101.5]].map(([x, z]) => [x, 31, z]),
    c06: [[59.5, 67.5], [69.5, 67.5], [64.5, 66.5], [64.5, 59.5], [61.5, 66.5], [67.5, 66.5]].map(([x, z]) => [x, 37, z])
  },
  /* chapter 06's "a little later": the three of them on the high ground,
     north of the old entrance */
  epi: {
    hanky:  { x: 67.5, z: 66.5, stand: TOP },
    gary:   { x: 64.5, z: 65.5, stand: TOP },
    tready: { x: 61.5, z: 66.5, stand: TOP }
  },
  /* where the ▼ goes: over B, over the head of the stair */
  marks: { cap: [64.5, TOP + 2.4, 73.5], stair: [64.5, 39.6, 82.5] },
  stock: C4.stock
};
/* the P2 spiral: each ledge a side of the shaft, from a corner to one short
   of the next, two above the one before */
L.ledges = (function () {
  const { x0, x1, z0, z1 } = L.foot;
  const side = [i => [x0 + i, z0], i => [x1, z0 + i], i => [x1 - i, z1], i => [x0, z1 - i]];
  const out = [];
  for (let j = 0; j < 5; j++) {
    const cells = [];
    for (let i = 0; i < W - 1; i++) cells.push(side[j % 4](i));
    out.push({ stand: L.junction.y0 + 2 + 2 * j, cells });
  }
  return out;
})();

function voxels(S, opt) {
  opt = opt || {};
  const vox = C04.voxels(S);
  const set = (x, y, z, m) => { vox[S.idx(x, y, z)] = m; };
  const box = (b, y0, y1, m) => { for (let y = y0; y <= y1; y++) for (let z = b.z0; z <= b.z1; z++) for (let x = b.x0; x <= b.x1; x++) set(x, y, z, m); };
  /* the junction, the tunnel, the chamber and the niche: air, on old stone */
  for (const b of [L.junction, L.tunnel, L.deep, L.niche]) { box(b, b.y0, b.y1, 0); box(b, b.y0 - 1, b.y0 - 1, MAT.ROCK); }
  /* the stair: a block down each step south, five high over each */
  const st = L.stairs;
  for (let z = st.z0; z <= st.z1; z++) {
    const s = st.top - (z - st.z0);
    for (let x = st.x0; x <= st.x1; x++) { for (let y = s; y <= s + 4; y++) set(x, y, z, 0); set(x, s - 1, z, MAT.ROCK); }
  }
  /* the shaft, under the cap; the cap itself is chapter 04's */
  box(L.foot, L.shaftLo, CAP_Y - 1, 0);
  if (opt.open) box(L.foot, CAP_Y, CAP_Y, 0);
  for (const l of L.ledges) {
    const top = l.stand - 1;
    for (const [x, z] of l.cells) for (let y = top < L.shaftLo ? L.junction.y0 : top; y <= top; y++) set(x, y, z, MAT.ROCK);
  }
  return vox;
}

function build(S, opt) {
  const w = S.createWorld({ mode: 'story', seed: 5, vox: voxels(S, opt) });
  w.log = [];
  w.shafts = null;
  w.heartT = Infinity;
  w.highs = [];
  return w;
}

/* Gary or Tready: a player, never a bot, never hurt, never anyone's target */
function actor(S, w, id) {
  let p = S.getPlayer(w, id);
  if (!p) {
    p = S.addPlayer(w, { id, name: id === GARY ? 'GARY' : 'TREADY', color: id === GARY ? 'dummy' : 'blue' });
    if (id === TREADY) p.skin = 'crown';
  }
  p.protT = Infinity; p.untargetable = true; p.hp = S.HP_MAX; p.downT = 0; p.stun = 0;
  return p;
}

/* ---------------- where Hanky is ---------------- */

const over = (b, p) => p.x >= b.x0 && p.x < b.x1 + 1 && p.z >= b.z0 && p.z < b.z1 + 1;
const within = (b, p) => over(b, p) && p.y >= b.y0 - 0.5 && p.y <= b.y1 + 0.5;
function inStairs(p) {
  const st = L.stairs;
  if (!over(st, p)) return false;
  const s = st.top - (Math.min(st.z1, Math.max(st.z0, Math.floor(p.z))) - st.z0);
  return p.y >= s - 1.5 && p.y <= s + 4;
}
/* below the cap, in the shaft or anywhere in the old passage — however he
   got there */
function inside(p) {
  if (!p) return false;
  if (p.y < CAP_Y - 0.5 && over(L.foot, p)) return true;
  return within(L.junction, p) || within(L.tunnel, p) || within(L.deep, p) || within(L.niche, p) || inStairs(p);
}
/* in the old chamber, a step past the stair's foot, or in the niche */
const inDeep = p => !!p && (within(L.niche, p) || (within(L.deep, p) && p.z >= L.deep.z0 + 1));
/* the exit area: the junction and the shaft over it */
const inJunction = p => !!p && over(L.junction, p) && p.y >= L.junction.y0 - 0.5 && p.y < CAP_Y - 0.5;
/* standing up top: on the ground or higher, and not anywhere in the old
   passage (the junction's top is above the ground outside) */
const onSurface = p => !!p && !!p.onGround && p.y >= L.ground - 0.01 && !inside(p);
/* next to Gary, now */
const near = (a, b) => !!a && !!b && Math.hypot(a.x - b.x, a.z - b.z) < 3 && Math.abs(a.y - b.y) < 1.5;

/* Near, with a real sightline from tank to tank. Do not require a camera
   angle or a prescribed route; a player-created wall must not count as
   having met someone through it. Only short rays, after the near check. */
function canMeet(S, w, a, b) {
  if (!near(a, b)) return false;
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, len = Math.hypot(dx, dy, dz);
  return len < 1e-6 || !S.raycast(w, a.x, a.y + S.PH * 0.75, a.z, dx / len, dy / len, dz / len, len);
}

/* One sim step, read: what happened, out of the story log (which is
   emptied), and where things stand now. */
function observe(S, w, o) {
  const ev = [], ep = o.epoch, H = HANKY;
  for (const e of w.log) {
    switch (e[0]) {
      case 'jump': if (e[1] === H) ev.push({ type: 'jump', n: e[2], epoch: ep }); break;
      case 'ko': if (e[1] === H) ev.push({ type: 'ko', epoch: ep }); break;
      case 'ek': ev.push({ type: 'resolved', id: e[1], epoch: ep }); break;
      case 'elost': ev.push({ type: 'lost', id: e[1], epoch: ep }); break;
    }
  }
  w.log.length = 0;
  const h = S.getPlayer(w, H), g = S.getPlayer(w, GARY), up = !!h && !(h.downT > 0);
  const left = Shaft.capLeft(S, w, L);
  ev.push({ type: 'now', epoch: ep, open: Shaft.openNow(S, w, L),
            inside: up && inside(h), deep: up && inDeep(h), junction: up && inJunction(h), surface: up && onSurface(h),
            nearGary: up && canMeet(S, w, h, g), grounded: up && !!h.onGround, broken: left > 0 && left < W * W });
  return ev;
}

/* ---------------- the chapter ---------------- */

const ORDER = ['OPEN', 'DESCEND', 'FIGHT', 'FIND', 'DONE'];
const KINDS = ['walker', 'walker', 'walker', 'hopper'];
const SPAWN_DELAY = 1.5;      /* seconds from the checkpoint to the first of them */
const SPAWN_TRIES = 2;
const STALL = 40;             /* seconds of fight without a kill before "Restart checkpoint if…" */
const OPEN_HELP = 15;         /* seconds with B still covered before "Remove the ground covering…" */

/* what chapter 05 starts from: chapter 04's ending holds */
function freshFacts() {
  return {
    exitPlanKnown: true, oldOpeningKnown: true, olderWorldRevealed: true, godPublic: true, bReached: true,
    garyStatus: 'separated',
    shaftReached: false, openingEverConfirmed: false, opened: false, chamberReached: false,
    encounterStarted: false, encounterCleared: false, garyShown: false, garyFound: false, chapterComplete: false
  };
}
const freshEnc = () => ({ state: 'IDLE', roster: [], resolved: [], early: [], tries: 0, lost: false, quietT: 0, delay: SPAWN_DELAY });
/* what the last step saw; `seen` is false until a step has been looked at
   since the world changed, so nothing is judged on a guess */
const freshNow = () => ({ seen: false, open: false, inside: false, deep: false, junction: false, surface: false, nearGary: false, grounded: false, broken: false });

/* opt: { touch, runId, features } */
function Runner(opt) {
  opt = opt || {};
  this.chapterId = 'C05';
  this.runId = opt.runId || 1;
  this.attemptId = 1;
  this.epoch = 1;
  this.touch = !!opt.touch;
  this.features = opt.features || {};
  this.facts = freshFacts();
  this.step = 'OPEN';
  this.now = freshNow();
  this.enc = null;
  this.down = false; this.failed = false; this.confirm = null; this.error = '';
  this.saved = null;            /* the last checkpoint: { label, step, facts } */
  this.cpWant = null;           /* a checkpoint to take as soon as Hanky stands */
  this.cpLabel = null;
  this.stepT = 0; this.coverT = 0; this.note = ''; this.noteT = 0;
  this.committed = [];
  this.stale = 0;
  this.started = false;
  this.cued = new Set();        /* exchanges asked for in this run; a retry keeps them */
  this.t = 0;
}

Runner.prototype = {
  /* Hanky on the high ground by B: GOD's pointer */
  start() {
    if (this.started) return [];
    this.started = true;
    const out = [];
    this.cue(out, 'C05_D01');
    return out;
  },

  cue(out, name) {
    if (this.cued.has(name)) return;
    this.cued.add(name);
    out.push({ do: 'seq', name });
  },

  /* is this still the moment for it? asked when it is wanted and on every
     frame it plays */
  cueOk(name) {
    const f = this.facts;
    switch (name) {
      case 'C05_D01': return this.step === 'OPEN' && !f.opened;
      case 'C05_D02': return this.step === 'DESCEND' && f.opened;          /* "still relevant": not once the fight is on */
      case 'reunion': return this.step === 'DONE' && f.garyFound;
    }
    return true;
  },

  batch(events) {
    const out = [];
    for (const e of events) {
      if (e.epoch !== this.epoch) { this.stale++; continue; }
      this.handle(e, out);
    }
    /* A confirmed restart owns this batch. Never award a reunion on the
       previous position while its checkpoint restoration is pending. */
    if (!out.some(f => f.do === 'restore')) this.settle(out);
    return out;
  },
  dispatch(e) { return this.batch([Object.assign({ epoch: this.epoch }, e)]); },

  handle(e, out) {
    const f = this.facts, E = this.enc;
    switch (e.type) {
      case 'now':
        this.now = { seen: true, open: !!e.open, inside: !!e.inside, deep: !!e.deep, junction: !!e.junction, surface: !!e.surface,
                     nearGary: !!e.nearGary, grounded: !!e.grounded, broken: !!e.broken };
        /* reaching counts however he got there, and stays counted */
        if (e.inside) f.shaftReached = true;
        if (e.open) f.openingEverConfirmed = true;
        return;
      case 'ko':
        if (this.down) return;
        this.down = true;
        this.failed = true;
        this.confirm = null;
        if (E && (E.state === 'ACTIVE' || E.state === 'SPAWNING')) E.state = 'FAILED';
        out.push({ do: 'holdDown' });
        return;
      case 'resolved':
        if (!E) return;
        if (E.state === 'SPAWNING') { E.early.push(e.id); return; }
        if (E.state !== 'ACTIVE' || E.roster.indexOf(e.id) < 0 || E.resolved.indexOf(e.id) >= 0) return;
        E.resolved.push(e.id);
        E.quietT = 0;
        return;
      case 'lost':
        if (E && E.state === 'ACTIVE' && E.roster.indexOf(e.id) >= 0 && E.resolved.indexOf(e.id) < 0) E.lost = true;
        return;
      case 'spawned':
        this.spawned(e.ids || [], out);
        return;
      case 'checkpoint':                     /* the session's answer to { do: 'checkpoint' } */
        if (e.ok) this.saved = { label: this.cpLabel, step: this.step, facts: JSON.parse(JSON.stringify(f)) };
        else if (this.cpLabel === 'fight') this.error = 'M01_H17';   /* no checkpoint, no fight */
        this.cpLabel = null;
        return;
      case 'gary':                           /* the session's answer to { do: 'gary' } */
        if (e.ok) f.garyShown = true;
        else this.error = 'M01_H17';
        return;
      case 'build':
        if (e.ok || this.step === 'DONE') return;
        if (e.reason === 'material') this.say('M01_H05');
        else if (e.reason === 'obstructed') this.say('M01_H06');
        return;
      case 'ui':
        this.command(e.cmd, out);
        return;
    }
  },
  say(id) { this.note = id; this.noteT = 3.5; },

  command(cmd, out) {
    switch (cmd) {
      case 'restart':
        if (this.saved && !this.confirm && !this.failed && this.step !== 'DONE') this.confirm = 'restart';
        return;
      case 'back':
        this.confirm = null;
        return;
      case 'yes':
        if (this.confirm === 'restart') { this.confirm = null; out.push({ do: 'restore' }); }
        return;
      case 'retry':
        if (this.failed) out.push({ do: 'restore' });
        return;
      case 'again':                          /* "This scene could not load": try it again */
        if (!this.error) return;
        this.error = '';
        if (this.step === 'FIND' && !this.facts.garyShown) out.push({ do: 'gary' });
        else if (this.step === 'FIGHT') {
          if (this.saved && this.saved.label === 'fight') this.enc = freshEnc();
          else this.cpWant = 'fight';
        }
        return;
    }
  },

  go(step, out) {
    if (this.step === step) return;
    this.committed.push(this.step);
    this.step = step;
    this.stepT = 0;
    const f = this.facts;
    switch (step) {
      case 'DESCEND':
        this.cue(out, 'C05_D02');            /* "Yes. That's the one." */
        this.cpWant = 'opened';              /* the checkpoint after the opening */
        return;
      case 'FIGHT':
        this.enc = freshEnc();
        this.cpWant = 'fight';               /* before anything spawns */
        return;
      case 'FIND':
        /* Retire fight/approach presentation; the actual world remains
           live. A confirmation the player opened is still their choice. */
        this.note = ''; this.noteT = 0;
        out.push({ do: 'hush' }, { do: 'gary' });   /* only now: the fight is over */
        return;
      case 'DONE':
        f.garyFound = true;
        f.garyStatus = 'found';
        f.chapterComplete = true;
        this.note = ''; this.noteT = 0;
        out.push({ do: 'hush' }, { do: 'complete' });
        this.cue(out, 'reunion');
        return;
    }
  },

  spawned(ids, out) {
    const E = this.enc;
    if (!E || E.state !== 'SPAWNING') { if (ids.length) out.push({ do: 'despawn', ids }); return; }
    const want = KINDS.length;
    if (ids.length !== want || new Set(ids).size !== want) {
      /* a partial spawn is cleared away and tried again, never half-counted */
      if (ids.length) out.push({ do: 'despawn', ids });
      if (++E.tries < SPAWN_TRIES) out.push({ do: 'spawn', kinds: KINDS });
      else { E.state = 'FAILED'; this.error = 'M01_H17'; }
      return;
    }
    E.roster = ids.slice();
    E.state = 'ACTIVE';
    E.quietT = 0;
    this.facts.encounterStarted = true;
    for (const id of E.early) if (E.roster.indexOf(id) >= 0 && E.resolved.indexOf(id) < 0) E.resolved.push(id);
    E.early = [];
  },

  /* After the whole batch, everything that is already true, in order: a
     knockout and the last kill in one step is a retry, never a win. */
  settle(out) {
    const f = this.facts, n = this.now;
    /* something took a block out of the cap: the rest of the old slab goes */
    if (n.broken) { n.broken = false; out.push({ do: 'crumble' }); }
    for (let guard = 0; guard < 8; guard++) {
      const was = this.step;
      /* open: been inside, and the way out clear now — either order (A38);
         inside by a way of his own, with the cap still on, is not it (A36) */
      if (this.step === 'OPEN' && f.shaftReached && n.open) { f.opened = true; this.go('DESCEND', out); }
      if (this.step === 'DESCEND' && n.deep) { f.chamberReached = true; this.go('FIGHT', out); }
      if (this.step === 'FIGHT' && !this.down) {
        const E = this.enc;
        if (E.state === 'ACTIVE' && E.roster.length === KINDS.length && E.roster.every(id => E.resolved.indexOf(id) >= 0)) {
          E.state = 'CLEARED';
          f.encounterCleared = true;
          this.go('FIND', out);
        }
      }
      /* Gary is there, and Hanky can actually meet him now. Do not play
         a greeting underneath the player's unresolved restart question. */
      if (this.step === 'FIND' && f.garyShown && n.nearGary && !this.down && !this.confirm && !this.error) this.go('DONE', out);
      if (this.step === was) break;
    }
    if (this.cpWant && n.grounded && !this.down && this.step !== 'DONE') {
      this.cpLabel = this.cpWant;
      this.cpWant = null;
      out.push({ do: 'checkpoint' });
    }
  },

  /* The session put the last checkpoint back: a new attempt and epoch, the
     facts and the step as they were when it was taken, and its fight (if
     it was taken before one) to come again. */
  restored() {
    this.attemptId++;
    this.epoch++;
    this.down = false; this.failed = false; this.confirm = null; this.error = '';
    this.now = freshNow();
    this.cpWant = null; this.cpLabel = null;
    this.enc = null;
    if (this.saved) {
      this.facts = JSON.parse(JSON.stringify(this.saved.facts));
      this.step = this.saved.step;
      if (this.step === 'FIGHT') this.enc = freshEnc();
    }
    this.stepT = 0; this.coverT = 0; this.note = ''; this.noteT = 0;
    return [];
  },

  tick(dt) {
    const out = [], E = this.enc;
    this.t += dt;
    this.stepT += dt;
    if (this.noteT > 0) this.noteT -= dt;
    this.coverT = this.step === 'OPEN' && this.now.seen && !this.now.open ? this.coverT + dt : 0;
    if (this.step === 'FIGHT' && E && !this.failed && !this.error) {
      /* the fight starts only once its own checkpoint holds */
      if (E.state === 'IDLE' && this.saved && this.saved.label === 'fight' && !this.confirm) {
        E.delay -= dt;
        if (E.delay <= 0) { E.state = 'SPAWNING'; out.push({ do: 'spawn', kinds: KINDS }); }
      }
      if (E.state === 'ACTIVE') E.quietT += dt;
    }
    return out;
  },

  /* one goal, one hint, the buttons that work, a question if one is open,
     and what to mark in the world */
  view() {
    const f = this.facts, n = this.now, E = this.enc;
    const v = { obj: '', hint: '', left: 0, buttons: [], modal: null, mark: '' };
    switch (this.step) {
      case 'OPEN':
        if (n.open && !f.shaftReached) v.obj = 'C05_H07';                  /* open, not yet in */
        else { v.obj = 'C05_H01'; v.mark = 'cap'; if (this.coverT >= OPEN_HELP) v.hint = 'C05_H02'; }
        break;
      case 'DESCEND': v.obj = 'C05_H03'; v.mark = 'stair'; break;
      case 'FIGHT':
        v.obj = 'C05_H04';
        v.left = E && E.state === 'ACTIVE' ? E.roster.length - E.resolved.length : KINDS.length;
        if (E && (E.lost || E.quietT > STALL)) v.hint = 'M01_H13';
        break;
      case 'FIND': v.obj = 'C05_H05'; if (f.garyShown) v.mark = 'gary'; break;
    }
    if (this.step !== 'DONE' && this.noteT > 0 && this.note) v.hint = this.note;
    if (this.step !== 'DONE' && !this.failed) {
      if (this.saved) v.buttons.push({ id: 'restart', cue: 'M00_H09' });
      v.buttons.push({ id: 'controls', cue: 'M00_H06' });
    }
    if (this.confirm === 'restart')
      v.modal = { text: 'M00_H10', buttons: [{ id: 'yes', cue: 'M00_H09', primary: true }, { id: 'back', label: Story.EXTRA.BACK }] };
    else if (this.failed)
      v.modal = { title: 'M00_H11', buttons: [{ id: 'retry', cue: 'M00_H12', primary: true }, { id: 'menu', cue: 'M00_H14' }] };
    else if (this.error)
      v.modal = { text: this.error, buttons: [{ id: 'again', cue: 'M00_H12', primary: true }, { id: 'menu', cue: 'M00_H14' }] };
    return v;
  }
};

/* what the session hands the presenter for an exchange the runner asked for */
function talk(run, f) {
  return { guard: () => run.cueOk(f.name) };
}

/* ---------------- the world side ---------------- */

/* standing room at (x, y, z) for something h high: solid under, air in it */
function roomAt(S, w, x, y, z, h) {
  const bx = Math.floor(x), bz = Math.floor(z);
  if (!S.solidAt(w, bx, y - 1, bz)) return false;
  for (let k = 0; k < Math.ceil(h || S.PH); k++) if (S.solidAt(w, bx, y + k, bz)) return false;
  return true;
}
function place(p, x, y, z, yaw) {
  p.x = x; p.y = y; p.z = z; p.vx = p.vy = p.vz = 0;
  if (yaw != null) p.yaw = yaw;
  p.teleport = (p.teleport || 0) + 1;
}
const face = (p, q) => { p.yaw = Math.atan2(q.x - p.x, q.z - p.z); };

/* Gary at his anchor, or as near it as is safe: in the niche or the
   chamber, on its floor, with room, not on top of Hanky, no enemy close */
function garySpot(S, w, a) {
  a = a || L.anchor;                        /* keep the C06 reset unchanged */
  const h = S.getPlayer(w, HANKY), y = a.stand;
  for (let r = 0; r <= 3; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
    const x = a.x + dx, z = a.z + dz, p = { x, y, z };
    if (!within(L.niche, p) && !within(L.deep, p)) continue;
    if (!roomAt(S, w, x, y, z)) continue;
    if (h && Math.hypot(h.x - x, h.z - z) < 1.2 && Math.abs(h.y - y) < 2) continue;
    if (w.enemies.some(e => !e.dead && Math.hypot(e.x - x, e.z - z) < 6)) continue;
    return { x, y, z };
  }
  return null;
}

/* a fight's enemies, each on a spot with room for it, in order */
function spawnAt(S, w, spots, kinds) {
  spots = spots.slice();
  const ids = [];
  for (const kind of kinds) {
    const k = spots.findIndex(([x, y, z]) => roomAt(S, w, x, y, z, S.ENEMY[kind].h));
    if (k < 0) break;
    const [x, y, z] = spots.splice(k, 1)[0];
    const e = S.makeEnemy(w, kind, x, y, z);
    w.enemies.push(e);
    w.fx.push(['spawn', x, y, z]);
    ids.push(e.id);
  }
  return ids;
}

function snapshot(S, w) {
  const h = S.getPlayer(w, HANKY), g = S.getPlayer(w, GARY);
  return {
    vox: w.vox.slice(), items: w.items.map(i => Object.assign({}, i)),
    h: { x: h.x, y: h.y, z: h.z, yaw: h.yaw, inv: h.inv, gun: h.gun, ammo: h.ammo },
    g: g ? { x: g.x, y: g.y, z: g.z, yaw: g.yaw } : null
  };
}
/* the checkpoint back as one piece: the ground, Hanky where he stood with
   what he had and full health, Gary only if he was there, nothing else */
function restoreSnap(S, w, snap) {
  w.vox.set(snap.vox);
  w.dirty.fill(1);
  w.bdmg.clear(); w.edits.length = 0;
  w.enemies = []; w.bullets = []; w.fx.length = 0; if (w.log) w.log.length = 0;
  w.items = snap.items.map(i => Object.assign({}, i));
  const h = S.getPlayer(w, HANKY);
  place(h, snap.h.x, snap.h.y, snap.h.z, snap.h.yaw);
  h.inv = snap.h.inv; h.gun = snap.h.gun; h.ammo = snap.h.ammo;
  h.hp = S.HP_MAX; h.downT = 0; h.protT = S.PROTECT; h.stun = 0; h.grab = 0; h.fireCd = h.slamCd = 0; h.pf = h.ps = false;
  if (snap.g) { const g = actor(S, w, GARY); place(g, snap.g.x, snap.g.y, snap.g.z, snap.g.yaw); }
  else S.removePlayer(w, GARY);
}

/* The runner's effects, carried out on a world: the same code for the
   tests and for the browser. What is shown or said is the session's:
   hooks.say(cue), seq(name), hush(), shake(), held(), restored(),
   gary(g), complete(). */
function Stage(S, w, run, hooks) {
  this.S = S; this.w = w; this.run = run; this.hooks = hooks || {};
  this.snap = null;
  this.faults = { gary: 0, spawn: 0 };     /* tests: how many of each to fail */
}
Stage.prototype = {
  get hanky() { return this.S.getPlayer(this.w, HANKY); },
  get gary() { return this.S.getPlayer(this.w, GARY); },
  hook(name, a) { if (this.hooks[name]) this.hooks[name](a); },

  /* the chapter as it opens: Hanky on the high ground with B ahead, as
     chapter 04 left him; nobody else */
  setUp() {
    const S = this.S, w = this.w;
    let h = this.hanky;
    if (!h) h = S.addPlayer(w, { id: HANKY, name: 'HANKY', color: 'red', home: { x: L.hanky.x, z: L.hanky.z } });
    place(h, L.hanky.x, TOP, L.hanky.z, 0);
    h.inv = L.stock; h.gun = ''; h.ammo = 0; h.hp = S.HP_MAX;
    return h;
  },

  step() {
    this.apply(this.run.batch(observe(this.S, this.w, { epoch: this.run.epoch })));
  },

  apply(effects) {
    const S = this.S, w = this.w, run = this.run;
    for (const f of effects) {
      const h = this.hanky;
      switch (f.do) {
        case 'say': this.hook('say', f.cue); break;
        case 'seq': this.hook('seq', f.name); break;
        case 'hush': this.hook('hush'); break;
        case 'crumble': if (Shaft.crumble(S, w, L).length) this.hook('shake'); break;
        case 'holdDown': if (h) h.downT = Infinity; this.hook('held'); break;
        case 'checkpoint': {
          let ok = false;
          try { this.snap = snapshot(S, w); ok = this.snap.vox.length === w.vox.length; } catch (e) { this.snap = null; }
          this.apply(run.dispatch({ type: 'checkpoint', ok }));
          break;
        }
        case 'restore':
          if (this.snap) restoreSnap(S, w, this.snap);
          else if (h) { h.downT = 0; h.hp = S.HP_MAX; h.protT = S.PROTECT; w.enemies = []; }   /* nothing to go back to: up where he is */
          this.apply(run.restored());
          this.hook('restored');
          break;
        case 'spawn': {
          const short = this.faults.spawn > 0 && this.faults.spawn--;      /* tests: only one of them comes */
          const ids = spawnAt(S, w, L.spawns.c05, short ? f.kinds.slice(0, 1) : f.kinds);
          this.apply(run.dispatch({ type: 'spawned', ids }));
          break;
        }
        case 'despawn': w.enemies = w.enemies.filter(e => f.ids.indexOf(e.id) < 0); break;
        case 'gary': {
          let s = garySpot(S, w, L.reunion) || garySpot(S, w);
          if (this.faults.gary > 0) { this.faults.gary--; s = null; }
          if (s) { const g = actor(S, w, GARY); place(g, s.x, s.y, s.z); if (h) face(g, h); this.hook('gary', g); }
          this.apply(run.dispatch({ type: 'gary', ok: !!s }));
          break;
        }
        case 'complete': this.hook('complete'); break;
      }
    }
  }
};

return { L, HANKY, GARY, TREADY, MAT, KINDS, ORDER, OPEN_HELP, STALL, voxels, build, actor, inside, inDeep, inJunction, onSurface, near, canMeet,
         observe, Runner, talk, roomAt, place, face, garySpot, spawnAt, snapshot, restoreSnap, Stage };
});
