/* HANKY — STORY. Chapter 04, "UPPER MANAGEMENT" (T11).

   The route to B (docs/story/HANKY-Masterbriefing.md §6, 04): Tready at
   the base asks where the other entrance is, and the narrator says he
   covered it, when he put the ground in; he made the top bit; he is GOD.
   Then up: one good double jump onto a shelf at the foot of the high
   ground, one choice of route (floating platforms, or terraces round the
   side), and the old entrance up on top, covered over. Like story.js and
   c03.js this is the thin layer and no more: the game does the jumping
   and the building; this decides what the chapter wants next and whether
   it has been done. No DOM, no WebGL, no timers; it runs in Node too,
   which is how the tests drive it.

   - build(S, opt)  the ground, authored block by block: the base, the
                    shelf, the walk round to it, the platforms and the
                    terraces, and the high ground with B on it.
   - the reveal     R1 is said at the base. What it tells is known from the
                    first frame (the route, who the narrator is); what is
                    shown of it waits for the line that shows it: the label
                    GOD and the recap come with C04_D01, or at once when the
                    exchange is skipped, cut off by walking away, or never
                    played. Nothing optional from GOD before that.
   - Runner         ROUTE → DONE. The goal and the ▼ over B are up from the
                    first frame. B is reached when Hanky stands at it now;
                    then GOD's two lines, and the result.
   - flyers         a package switch, off. Off, nothing here spawns, waits
                    or says anything about them. On, two come when Hanky
                    stands on the wide platform (never in the middle of a
                    jump), after a checkpoint; once they have come they have
                    to be beaten before B counts, and a knockout is a retry
                    from the checkpoint. Reach the high ground another way
                    first and they never come. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./story.js'));
  else root.C04 = factory(root.Story);
})(typeof self !== 'undefined' ? self : this, function (Story) {
'use strict';

const HANKY = 1, GARY = 2, TREADY = 3;

/* ---------------- the ground ---------------- */

/* Open ground at Y40, the base on it, and to the north the high ground: a
   wall of rock with a shelf at its foot, three up — one double jump from
   the ground, and wide, so it is not a precise one. Off the shelf's east
   end the rock runs down to the ground in a long slope: the walk round, for
   whoever does not jump. From the shelf, two ways on up to the top, six
   higher: west, two wide floating platforms, two up each with a block of
   air between (a jump each); east, terraces cut in the side, one up a step
   (a walk). On
   top, in the middle, B: a square of old slab in the ground, between four
   worn capped stubs, solid under it here (the chapter that opens it has the
   shaft). Everything is placed here, so the same ground comes back every
   time. A box's corners are its first and last blocks, both included; a
   "stand" is the first air over it. */
const L = {
  id: 'C04',
  ground: 40,
  shelf:     { x0: 51, x1: 78, z0: 50, z1: 57, stand: 43 },
  slope:     { x0: 79, x1: 82, z0: 50, z1: 57 },             /* the walk round: down one every two, east, to the ground */
  platforms: [
    { x0: 43, x1: 49, z0: 50, z1: 56, stand: 45 },             /* off the shelf's west end, one across */
    { x0: 42, x1: 50, z0: 58, z1: 65, stand: 47 }              /* the wide one: one across again, and one to the top */
  ],
  terraces:  { x0: 77, x1: 80, z0: 58, z1: 69 },               /* up one every two, north, level with the top at z68 */
  top:       { x0: 52, x1: 76, z0: 58, z1: 84, stand: 49 },
  cap:       { x0: 63, x1: 65, z0: 72, z1: 74 },               /* B: old slab, flush with the top */
  stubs:     [[62, 71], [66, 71], [62, 75], [66, 75]],         /* two old-stone blocks and a pale slab cap, at its corners */
  b:         { x: 64.5, z: 73.5, r: 3.5 },                     /* standing at B: on the top, within two of its slab */
  base:      { r: 10 },                                        /* this near Tready, on the ground: still at the base */
  hanky:     { x: 64.5, z: 38.5 },
  tready:    { x: 60.5, z: 40.5 },
  flyers:    [[44.5, 60.5], [48.5, 63.5]],                     /* over the wide platform, if they come */
  /* where the ▼ goes: over B */
  marks:     { b: [64.5, 52.4, 73.5] },
  stock: 10
};
L.wide = L.platforms[1];
const MOUNDS = [
  { x: 14, z: 14, r: 18, h: 6 }, { x: 114, z: 18, r: 18, h: 5 }, { x: 116, z: 110, r: 16, h: 6 },
  { x: 12, z: 112, r: 16, h: 5 }, { x: 104, z: 92, r: 14, h: 4 }, { x: 22, z: 70, r: 12, h: 3 }
];

/* the slope's top, at x: the shelf's height at its west end, one down
   every two blocks going east */
const slopeTop = x => L.shelf.stand - 1 - Math.floor((x - L.slope.x0) / 2);
/* the terraces' top, at z: one up from the shelf every two, north */
const terraceTop = z => Math.min(L.top.stand, L.shelf.stand + 1 + Math.floor((z - L.terraces.z0) / 2));

/* the ground as it would be with nothing dug: the first air above it */
function surface(S, x, z) {
  let h = 0;
  for (const b of MOUNDS) {
    const d = Math.hypot(x - b.x, z - b.z) / b.r;
    if (d < 1) h += b.h * (1 - d * d) * (1 - d * d);
  }
  return S.SURFACE + Math.round(h);
}

/* the blocks, as one array: chapter 05 starts from the same ground and
   digs the old passage under B into it */
function voxels(S) {
  const vox = new Uint8Array(S.SX * S.SY * S.SZ);
  const SOIL = 1, DIRT = 2, STONE = 3, DEEP = 4, ROCK = 5, SLAB = 6, PILLAR = 7;
  const set = (x, y, z, m) => { vox[S.idx(x, y, z)] = m; };
  const fill = (x0, x1, y0, y1, z0, z1, m) => {
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) set(x, y, z, m);
  };
  /* a column of the high ground, standing at `stand`: soil on top, earth
     under it, then stone */
  const rock = (x, z, stand) => {
    for (let y = L.ground; y < stand; y++) set(x, y, z, y === stand - 1 ? SOIL : y >= stand - 3 ? DIRT : STONE);
  };
  for (let z = 0; z < S.SZ; z++) for (let x = 0; x < S.SX; x++) {
    const t = surface(S, x, z);
    for (let y = 0; y < t; y++)
      set(x, y, z, y < S.BEDROCK ? ROCK : y >= t - 1 ? SOIL : y >= t - 4 ? DIRT : y >= 18 ? STONE : DEEP);
  }
  const box = (b, f) => { for (let z = b.z0; z <= b.z1; z++) for (let x = b.x0; x <= b.x1; x++) f(x, z); };
  box(L.shelf, (x, z) => rock(x, z, L.shelf.stand));
  box(L.slope, (x, z) => rock(x, z, slopeTop(x)));
  box(L.top, (x, z) => rock(x, z, L.top.stand));
  box(L.terraces, (x, z) => rock(x, z, terraceTop(z)));
  /* the floating platforms: one slab thick, nothing under them */
  for (const p of L.platforms) fill(p.x0, p.x1, p.stand - 1, p.stand - 1, p.z0, p.z1, SLAB);
  /* B: the old slab, set in the top; the stubs round it */
  const c = L.cap;
  fill(c.x0, c.x1, L.top.stand - 1, L.top.stand - 1, c.z0, c.z1, SLAB);
  /* The capped old-stone profile from the cave, now on the skyline.
     Extend only the four existing corners vertically; the route, cap and
     all walking space remain the same. Chapter 05 inherits the entrance. */
  for (const [x, z] of L.stubs) {
    fill(x, x, L.top.stand, L.top.stand + 1, z, z, PILLAR);
    set(x, L.top.stand + 2, z, SLAB);
  }
  return vox;
}

function build(S) {
  /* given the blocks, the sim buries nothing else: no chests, no moles */
  const w = S.createWorld({ mode: 'story', seed: 4, vox: voxels(S) });
  w.log = [];
  w.shafts = null;
  w.heartT = Infinity;
  w.highs = [];
  return w;
}

/* Tready: a player, never a bot, never hurt, never anyone's target */
function actor(S, w, id) {
  let p = S.getPlayer(w, id);
  if (!p) p = S.addPlayer(w, { id, name: id === GARY ? 'GARY' : 'TREADY', color: id === GARY ? 'dummy' : 'blue' });
  p.protT = Infinity; p.untargetable = true; p.hp = S.HP_MAX; p.downT = 0; p.stun = 0;
  return p;
}

/* ---------------- what happened, as the runner's events ---------------- */

const within = (b, p, y0, y1) => p.x >= b.x0 && p.x < b.x1 + 1 && p.z >= b.z0 && p.z < b.z1 + 1 && p.y >= y0 && p.y < y1;

/* where Hanky is, measured from the ground as it was built:
   - ground     down on the ground, by the base or anywhere else
   - base       on the ground, near Tready
   - up         three or more up, on anything (the shelf, a platform, a
                tower of his own): the first climb is done
   - platforms  on (or over) a floating platform
   - wide       standing on the wide one, feet down: where flyers may come
   - terraces   on the terraces
   - top        up on the high ground
   - b          up there, at B */
function where(h) {
  const ground = h.y < L.ground + 1.5;
  const top = within(L.top, h, L.top.stand - 0.1, L.top.stand + 4);
  return {
    ground,
    base: ground && Math.hypot(h.x - L.tready.x, h.z - L.tready.z) < L.base.r,
    up: h.y >= L.shelf.stand - 0.1,
    platforms: L.platforms.some(b => within(b, h, b.stand - 0.1, b.stand + 3)),
    wide: !!h.onGround && within(L.wide, h, L.wide.stand - 0.1, L.wide.stand + 0.1),
    terraces: within(L.terraces, h, L.shelf.stand + 0.9, L.top.stand + 3),
    top,
    b: top && Math.hypot(h.x - L.b.x, h.z - L.b.z) < L.b.r
  };
}
const PLACES = ['ground', 'base', 'up', 'platforms', 'wide', 'terraces', 'top', 'b'];

/* One sim step's story log, read and emptied, and where Hanky is now, as
   the places he has come into or left since the last one (o.was). */
function observe(S, w, o) {
  const ev = [], ep = o.epoch, H = HANKY;
  const h = S.getPlayer(w, H);
  for (const e of w.log) {
    switch (e[0]) {
      case 'jump': if (e[1] === H) ev.push({ type: 'jump', n: e[2], epoch: ep }); break;
      case 'ko': if (e[1] === H) ev.push({ type: 'ko', who: 'hanky', epoch: ep }); break;
      case 'ek': ev.push({ type: 'resolved', id: e[1], epoch: ep }); break;
      case 'elost': ev.push({ type: 'lost', id: e[1], epoch: ep }); break;
    }
  }
  w.log.length = 0;
  const at = h && !(h.downT > 0) ? where(h) : {};
  const was = o.was || {};
  for (const k of PLACES) if (!!at[k] !== !!was[k]) ev.push({ type: 'place', id: k, v: !!at[k], epoch: ep });
  return { ev, at };
}

/* ---------------- the chapter ---------------- */

const ORDER = ['ROUTE', 'DONE'];
const NOTE = 3.5;             /* seconds a note (blocks) stands in for the hint */
const RECAP = 8;              /* time to read the full recap on the move; never locks movement */
/* the cue sheet's hints for the way up: no progress (still below the
   shelf, jumping or not) for this long after the reveal */
const JUMP_HINT = 8;          /* C04_H03 / H04, until a double jump is seen */
const STUCK = 15;             /* C04_H05 */
const FLYERS = 2;

/* what chapter 04 starts from: chapter 03's ending holds */
function freshFacts() {
  return {
    exitPlanKnown: true, oldOpeningKnown: true, olderWorldRevealed: true,
    garyStatus: 'separated', garySeparated: true,
    routeKnown: false, surfaceMadeKnown: false, godIdentityKnown: false,   /* committed as the reveal starts */
    godPublic: false,                                                      /* the label and the recap: shown */
    doubleJumpSeen: false, climbed: false, platformReached: false, route: '',
    flyersStarted: false, flyersCleared: false, flyersBypassed: false,
    bReached: false, chapterComplete: false
  };
}
const freshEnc = () => ({ state: 'IDLE', roster: [], resolved: [], early: [], lost: false });

/* opt: { touch, runId, features: { flyers, ... } (Story.FEATURES),
          receipts: Set of cue ids the campaign has already delivered } */
function Runner(opt) {
  opt = opt || {};
  this.chapterId = 'C04';
  this.runId = opt.runId || 1;
  this.attemptId = 1;
  this.epoch = 1;
  this.touch = !!opt.touch;
  this.features = opt.features || {};
  this.receipts = opt.receipts || new Set();
  this.facts = freshFacts();
  this.step = 'ROUTE';
  this.at = {};                 /* where Hanky is, as last observed */
  this.enc = freshEnc();
  this.down = false; this.failed = false; this.error = '';
  this.stepT = 0; this.stuckT = 0; this.noteT = 0; this.note = '';
  this.recapped = false;
  this.actors = { tready: true };
  this.committed = [];
  this.stale = 0;
  this.started = false;
  this.saved = null;
  this.cued = new Set();        /* exchanges asked for in this chapter run; a retry keeps them */
  this.t = 0;
}

Runner.prototype = {
  /* Tready at the base, Hanky can move, B marked: the reveal, and what it
     tells is known from here (§6 04: committed independent of playback) */
  start() {
    if (this.started) return [];
    this.started = true;
    const f = this.facts, out = [];
    f.routeKnown = true;
    f.surfaceMadeKnown = true;
    f.godIdentityKnown = true;
    this.cue(out, 'R1');                /* if it cannot be said, the presenter says so, and the recap is shown */
    return out;
  },

  cue(out, name) {
    if (this.cued.has(name)) return;
    this.cued.add(name);
    out.push({ do: 'seq', name });
  },

  /* is this still the moment for that exchange? asked when it is wanted
     and on every frame it plays */
  cueOk(name) {
    const f = this.facts;
    switch (name) {
      case 'R1': return this.step === 'ROUTE' && this.actors.tready && !!this.at.base;   /* a talk at the base: walk off and it is over */
      case 'C04_D03': case 'C04_D04': return this.step === 'ROUTE' && f.godPublic;      /* nothing from GOD before he is GOD */
      case 'responsibility': return this.step === 'DONE';
    }
    return true;
  },

  /* the reveal, shown: the label is public from here, and when it was cut
     short the recap says what it would have */
  reveal(cut) {
    this.facts.godPublic = true;
    if (cut && !this.recapped) { this.recapped = true; this.note = 'C04_H01'; this.noteT = RECAP; }
  },

  batch(events) {
    const out = [];
    for (const e of events) {
      if (e.epoch !== this.epoch) { this.stale++; continue; }
      this.handle(e, out);
    }
    this.settle(out);
    return out;
  },
  dispatch(e) { return this.batch([Object.assign({ epoch: this.epoch }, e)]); },

  fact(k, v) {
    if (this.facts[k] === (v === undefined ? true : v)) return false;
    this.facts[k] = v === undefined ? true : v;
    return true;
  },
  say(id) { if (this.noteT > 0 && this.note === 'C04_H01') return; this.note = id; this.noteT = NOTE; },

  handle(e, out) {
    const f = this.facts;
    switch (e.type) {
      case 'place':
        this.at[e.id] = !!e.v;
        if (!e.v || this.step !== 'ROUTE') return;
        /* GOD on the way up, after the reveal, one of the two at most (the
           sheet: "not D03 same scene"). "Oh. That works too." for a first
           climb without the double jump; the switch is read here so that
           a line the presenter would refuse does not rule out the other.
           "Upstairs." for the first floating platform, and only if "The
           invention of upstairs." was really said in this campaign. */
        if (e.id === 'up' && this.fact('climbed') && !f.doubleJumpSeen && f.godPublic && this.features.extra_reactions && !this.cued.has('C04_D04')) this.cue(out, 'C04_D03');
        if (e.id === 'platforms' && this.fact('platformReached') && f.godPublic && this.receipts.has('C01_N13') && !this.cued.has('C04_D03')) this.cue(out, 'C04_D04');
        if (e.id === 'platforms' || e.id === 'terraces') { if (!f.bReached) f.route = e.id; }
        if (e.id === 'top' && this.features.flyers && this.enc.state === 'IDLE' && !f.flyersStarted) {
          f.flyersBypassed = true;           /* up by another way first: they never come */
          this.enc.state = 'BYPASSED';
        }
        if (e.id === 'wide') this.flyers(out);
        return;
      case 'jump':
        if (e.n === 2) this.fact('doubleJumpSeen');
        return;
      case 'talk':                           /* the presenter, on the reveal */
        if (e.what === 'presented' && e.id === 'C04_D01') this.reveal(false);
        else if (e.name === 'R1' && e.what === 'end') this.reveal(false);
        else if (e.name === 'R1' && (e.what === 'skipped' || e.what === 'cancelled' || e.what === 'rejected')) this.reveal(true);
        return;
      case 'build':
        if (e.ok) return;
        if (e.reason === 'material') this.say('M01_H05');
        else if (e.reason === 'obstructed') this.say('M01_H06');
        return;
      case 'ko':
        if (e.who === 'hanky' && !this.down && (this.enc.state === 'ACTIVE' || this.enc.state === 'SPAWNING')) {
          this.down = true;
          this.failed = true;
          this.enc.state = 'FAILED';
          out.push({ do: 'holdDown' });
        }
        return;
      case 'checkpoint':                     /* the session's answer to { do: 'checkpoint' } */
        if (this.enc.state !== 'CHECKPOINT') return;
        if (e.ok) {
          f.flyersStarted = true;
          this.saved = JSON.parse(JSON.stringify(f));
          this.saved.flyersStarted = false;  /* a retry is back to just before they came */
          this.enc.state = 'SPAWNING';
          out.push({ do: 'spawn', kind: 'flyer', n: FLYERS });
        } else {
          this.enc.state = 'BYPASSED';       /* an optional encounter that cannot be made safe is not made */
          f.flyersBypassed = true;
        }
        return;
      case 'spawned':
        this.spawned(e.ids || [], out);
        return;
      case 'resolved':
        if (this.enc.state === 'SPAWNING') { this.enc.early.push(e.id); return; }
        if (this.enc.state !== 'ACTIVE') return;
        if (this.enc.roster.indexOf(e.id) < 0 || this.enc.resolved.indexOf(e.id) >= 0) return;
        this.enc.resolved.push(e.id);
        return;
      case 'lost':
        if (this.enc.state === 'ACTIVE' && this.enc.roster.indexOf(e.id) >= 0 && this.enc.resolved.indexOf(e.id) < 0) this.enc.lost = true;
        return;
      case 'ui':
        if (e.cmd === 'retry' && this.failed) out.push({ do: 'restore' });
        return;
    }
  },

  /* On the wide platform, feet down, with the switch on, B not reached and
     the top not reached another way first: a checkpoint, then two flyers. */
  flyers(out) {
    const f = this.facts;
    if (!this.features.flyers || this.enc.state !== 'IDLE' || f.flyersStarted || f.bReached || this.down) return;
    this.enc.state = 'CHECKPOINT';
    out.push({ do: 'hush' }, { do: 'checkpoint' });
  },

  spawned(ids, out) {
    const E = this.enc;
    if (E.state !== 'SPAWNING') { if (ids.length) out.push({ do: 'despawn', ids }); return; }
    if (ids.length !== FLYERS || new Set(ids).size !== FLYERS) {
      if (ids.length) out.push({ do: 'despawn', ids });
      E.state = 'BYPASSED';                 /* optional: not two of them, so none */
      this.facts.flyersBypassed = true;
      this.facts.flyersStarted = false;
      return;
    }
    E.roster = ids.slice();
    E.state = 'ACTIVE';
    for (const id of E.early) if (E.roster.indexOf(id) >= 0 && E.resolved.indexOf(id) < 0) E.resolved.push(id);
    E.early = [];
  },

  /* the checkpoint is back: a new attempt, a new epoch, the facts as they
     stood just before the flyers, and where Hanky is is seen afresh */
  restored() {
    this.attemptId++;
    this.epoch++;
    this.facts = JSON.parse(JSON.stringify(this.saved));
    this.enc = freshEnc();
    this.at = {};
    this.down = false; this.failed = false; this.error = '';
    this.stepT = 0; this.stuckT = 0; this.noteT = 0;
  },

  go(step) {
    if (this.step === step) return;
    this.committed.push(this.step);
    this.step = step;
    this.stepT = 0;
  },

  /* After the whole batch: flyers beaten when all of them are; B reached
     when Hanky is at it now, standing, and nothing that came is left. A
     knockout in the same step as the last kill is a retry, never a win. */
  settle(out) {
    const f = this.facts, E = this.enc;
    if (E.state === 'ACTIVE' && !this.down && E.roster.length === FLYERS && E.roster.every(id => E.resolved.indexOf(id) >= 0)) {
      E.state = 'CLEARED';
      f.flyersCleared = true;
    }
    const open = E.state === 'CHECKPOINT' || E.state === 'SPAWNING' || E.state === 'ACTIVE' || E.state === 'FAILED';
    if (this.step === 'ROUTE' && this.at.b && !this.down && !open) {
      f.bReached = true;
      f.chapterComplete = true;
      if (!f.godPublic) this.reveal(true);  /* cannot happen from the base, but never a result before the label */
      this.go('DONE');
      out.push({ do: 'complete' });
      this.cue(out, 'responsibility');
    }
  },

  /* env: {} — nothing from the session is needed */
  tick(dt) {
    this.t += dt;
    this.stepT += dt;
    if (this.noteT > 0) this.noteT -= dt;
    /* progress is getting up: a jump that comes back down is none */
    this.stuckT = this.step === 'ROUTE' && !this.at.up && this.facts.godPublic && !this.down ? this.stuckT + dt : 0;
    return [];
  },

  /* one goal, one hint, the buttons that work, a question if one is open */
  view() {
    const t = this.touch, f = this.facts, at = this.at, E = this.enc;
    const v = { obj: '', hint: '', buttons: [], modal: null, mark: '' };
    if (this.step === 'ROUTE') {
      if (E.state === 'SPAWNING' || E.state === 'ACTIVE' || E.state === 'FAILED') {
        v.obj = 'C04_H06';
        v.left = E.roster.length ? E.roster.length - E.resolved.length : FLYERS;
        if (E.lost) v.hint = 'M01_H13';
      } else {
        v.obj = E.state === 'CLEARED' ? 'C04_H07' : 'C04_H02';
        v.mark = 'b';
        if (!at.up) v.hint = this.stuckT >= STUCK ? 'C04_H05' : this.stuckT >= JUMP_HINT && !f.doubleJumpSeen ? (t ? 'C04_H04' : 'C04_H03') : '';
      }
      if (this.noteT > 0) v.hint = this.note;
      v.buttons.push({ id: 'controls', cue: 'M00_H06' });
    }
    if (this.error) v.hint = this.error;
    if (this.failed) v.modal = { title: 'M00_H11', buttons: [{ id: 'retry', cue: 'M00_H12', primary: true }, { id: 'menu', cue: 'M00_H14' }] };
    return v;
  }
};

/* what the session hands the presenter for an exchange the runner asked for */
function talk(run, f) {
  return { guard: () => run.cueOk(f.name) };
}

/* ---------------- the world side ---------------- */

/* What the runner asks of the world, carried out on it — the same code in
   the browser (c04play.js) and in the Node tests. What is shown or said is
   the session's: hooks.say(cue), seq(name), hush(), held(), restored(),
   complete(). */
function Stage(S, w, run, hooks) {
  this.S = S; this.w = w; this.run = run; this.hooks = hooks || {};
  this.was = {};
  this.snap = null;
}
Stage.prototype = {
  get hanky() { return this.S.getPlayer(this.w, HANKY); },
  get tready() { return this.S.getPlayer(this.w, TREADY); },
  hook(name, a, b) { if (this.hooks[name]) this.hooks[name](a, b); },

  /* the chapter as it opens: Hanky at the base, Tready by him, the high
     ground ahead */
  setUp() {
    const S = this.S, w = this.w;
    let h = this.hanky;
    if (!h) h = S.addPlayer(w, { id: HANKY, name: 'HANKY', color: 'red', home: { x: L.hanky.x, z: L.hanky.z } });
    this.place(h, L.hanky.x, L.hanky.z);
    h.yaw = 0; h.inv = L.stock; h.gun = ''; h.ammo = 0; h.hp = S.HP_MAX;
    const t = actor(S, w, TREADY);
    this.place(t, L.tready.x, L.tready.z);
    t.yaw = Math.atan2(h.x - t.x, h.z - t.z);
    /* where Hanky stands is known before the first line asks */
    this.was = observe(S, w, { epoch: this.run.epoch, was: {} }).at;
    this.run.at = Object.assign({}, this.was);
    return h;
  },
  place(p, x, z, y) {
    p.x = x; p.z = z; p.y = y != null ? y : Story.groundAt(this.S, this.w, x, z);
    p.vx = p.vy = p.vz = 0;
    p.teleport = (p.teleport || 0) + 1;
  },

  /* one sim step's log, to the runner */
  step() {
    const o = observe(this.S, this.w, { epoch: this.run.epoch, was: this.was });
    this.was = o.at;
    if (o.ev.length) this.apply(this.run.batch(o.ev));
  },

  apply(effects) {
    const S = this.S, w = this.w, run = this.run;
    for (const f of effects) {
      const h = this.hanky;
      switch (f.do) {
        case 'say': this.hook('say', f.cue); break;
        case 'seq': this.hook('seq', f.name); break;
        case 'hush': this.hook('hush'); break;
        case 'holdDown':
          if (h) h.downT = Infinity;                 /* down until RETRY */
          this.hook('held');
          break;
        case 'checkpoint': {
          let ok = false;
          try {
            this.snap = {
              vox: w.vox.slice(), items: w.items.map(i => Object.assign({}, i)),
              h: { x: h.x, y: h.y, z: h.z, yaw: h.yaw, inv: h.inv, gun: h.gun, ammo: h.ammo }
            };
            ok = this.snap.vox.length === w.vox.length;
          } catch (e) { this.snap = null; }
          this.apply(run.dispatch({ type: 'checkpoint', ok }));
          break;
        }
        case 'spawn': {
          const ids = [];
          for (let i = 0; i < f.n && i < L.flyers.length; i++) {
            const [x, z] = L.flyers[i];
            const e = S.makeEnemy(w, f.kind, x, L.wide.stand + 3.5, z);
            w.enemies.push(e);
            w.fx.push(['spawn', x, e.y, z]);
            ids.push(e.id);
          }
          this.apply(run.dispatch({ type: 'spawned', ids }));
          break;
        }
        case 'despawn':
          w.enemies = w.enemies.filter(e => f.ids.indexOf(e.id) < 0);
          break;
        case 'restore':
          this.restore();
          break;
        case 'complete':
          this.hook('complete');
          break;
      }
    }
  },

  /* The checkpoint, put back as one piece: the ground as it was, Hanky
     where he stood on the wide platform with what he had, nobody else
     about; the flyers come again when he is standing there. */
  restore() {
    const S = this.S, w = this.w, s = this.snap;
    if (!s) return;
    w.vox.set(s.vox);
    w.bdmg.clear();
    w.edits.length = 0;
    w.enemies = []; w.bullets = []; w.fx.length = 0; w.log.length = 0;
    w.items = s.items.map(i => Object.assign({}, i));
    const h = this.hanky;
    h.x = s.h.x; h.y = s.h.y; h.z = s.h.z; h.yaw = s.h.yaw; h.inv = s.h.inv; h.gun = s.h.gun; h.ammo = s.h.ammo;
    h.vx = h.vy = h.vz = 0; h.hp = S.HP_MAX; h.downT = 0; h.protT = S.PROTECT; h.stun = 0; h.grab = 0;
    h.fireCd = h.slamCd = 0; h.pf = h.ps = false;
    h.teleport = (h.teleport || 0) + 1;
    this.was = {};
    this.run.restored();
    this.hook('restored');
  }
};

return { L, HANKY, GARY, TREADY, voxels, build, surface, slopeTop, terraceTop, actor, where, observe, Runner, Stage, talk, ORDER, RECAP, JUMP_HINT, STUCK, FLYERS };
});
