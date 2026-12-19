/* HANKY — STORY. Chapter 03, "A HOLE NEW WORLD" (T10).

   The exploration chapter (docs/story/HANKY-Masterbriefing.md §6, 03):
   down the open passage A, through a fall of loose earth, into a chamber
   with an old chest in its floor, on into the next open cave and back up
   to the light; then Gary asks about the chest, goes to look further on,
   and a little later he has not come back. Like story.js and c02.js this
   is the thin layer and no more: the game does the walking and the
   digging; this decides what the chapter wants next and whether it has
   been done. No DOM, no WebGL, no timers; it runs in Node too, which is
   how the tests drive it.

   - build(S)       the ground, authored block by block: the cutting that is
                    passage A, the fall at its foot, the chamber, the old
                    chest, the cave beyond with its slot of sky and a ramp up
                    it, and the dark passage further on that Gary takes.
   - the chest      the sim's fixed loot again (a w.chests entry with an id
                    and an item): DRILL BITS, every time. Only that chest,
                    opened for real, with the drill really in hand, counts.
   - Runner         EXPLORE → RETURN → REVEAL → DONE. Exploring is three
                    facts in any order (the chamber, the chest, the cave
                    beyond); the way back is asked for only when all three
                    hold. Back with Gary, what the chest means is known —
                    whatever is said of it — and "a little later" is a step
                    of its own: Gary gone, the passage full of walkers.
   - no hazards     the mole and the hot spring are package switches, both
                    off; with them off nothing here spawns, waits or says
                    anything about them. No encounter, so no checkpoint. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./story.js'));
  else root.C03 = factory(root.Story);
})(typeof self !== 'undefined' ? self : this, function (Story) {
'use strict';

const HANKY = 1, GARY = 2, TREADY = 3;

/* ---------------- the ground ---------------- */

/* Open ground at Y40. Passage A is a cutting open to the sky, seven wide,
   going down a step every three blocks from the camp at its head to nine
   under the ground at its foot: shallow enough that the camera, behind and
   above Hanky, stays above the steps on the way down. There it runs into
   the hill: a mouth choked with loose earth to the height of a tank, a gap
   at the top to see through. Behind it a chamber six high, two stone
   columns, and at the far end an old chest under one block of loose
   earth, between two worn stubs of something made. Out of the chamber two
   ways: west, up a short passage into a wider cave with a slot of sky in
   its roof and a ramp of rubble up through it, which comes out on the
   ground again; east, a dark passage, down, which is where Gary goes.
   Everything is placed here, so the same ground comes back every time. A
   box's corners are its first and last blocks, both included. */
const L = {
  id: 'C03',
  ground: 40,
  cutting: { x0: 61, x1: 67, z0: 44, z1: 70 },              /* passage A: floor top 39 at z44, a step down every three */
  mouth:   { x0: 62, x1: 66, z0: 71, z1: 72, y0: 31, y1: 34, fall: 33 },   /* the fall fills it up to y33 */
  chamber: { x0: 54, x1: 74, z0: 73, z1: 89, y0: 31, y1: 36 },
  columns: [[57, 78], [70, 78]],                            /* 2×2, floor to ceiling */
  chest:   { id: 'C03_CHEST', x: 64, y: 29, z: 86, item: 'drill' },
  stubs:   [[62, 86], [66, 86]],                            /* two high, either side of it */
  west:    { x0: 46, x1: 53, z0: 79, z1: 81 },              /* chamber → cave, up two */
  east:    { x0: 75, x1: 88, z0: 81, z1: 83 },              /* Gary's: on and down */
  cave:    { x0: 30, x1: 45, z0: 76, z1: 89, y0: 33, y1: 37 },
  ramp:    { x0: 34, x1: 37, z0: 76, z1: 87 },              /* top 34 at z87, up one every two, the ground at z75 */
  /* One repeated, worn-stone frame: flush jambs on the chamber's west
     opening and the two edges of an existing step on the daylight ramp.
     The blocks replace solid ground: no new collision or stairs. */
  frames: [
    { posts: [[53, 78], [53, 82]], y: 31, band: [[53, 34, 78], [53, 34, 82]] },
    { posts: [[34, 83], [37, 83]], y: 33, band: [[34, 35, 83], [37, 35, 83]] }
  ],
  camp:    { x: 64.5, z: 40.5, r: 8 },                      /* by the head of the cutting */
  hanky:   { x: 64.5, z: 35.5 },
  tready:  { x: 60.5, z: 41.5 },
  gary:    { x: 68.5, z: 41.5 },
  things:  [[62.5, 52.5], [65.5, 55.5], [63.5, 58.5]],      /* "a little later": in the passage, in sight of its head */
  /* where the ▼ goes for each goal: over the fall, the chest, the way west */
  marks:   { mouth: [64.5, 35.6, 71.5], chest: [64.5, 32.8, 86.5], next: [47, 35.4, 80.5],
             chamber: [64.5, 33.6, 80.5], caveDoor: [45.5, 35.6, 80.5] },
  stock: 10
};
const MOUNDS = [
  { x: 14, z: 14, r: 18, h: 6 }, { x: 114, z: 18, r: 18, h: 5 }, { x: 116, z: 110, r: 16, h: 6 },
  { x: 12, z: 112, r: 16, h: 5 }, { x: 98, z: 40, r: 14, h: 4 }, { x: 104, z: 92, r: 14, h: 4 }
];
const inBox = Story.inBox;

/* where the floor of the cutting is: the first air in it, at z */
const cutFloor = z => L.ground - 1 - Math.floor((z - L.cutting.z0) / 3);
/* the ramp's top in the cave, at z: up one every two from z87 */
const rampTop = z => L.cave.y0 + 1 + Math.floor((L.ramp.z1 - z) / 2);
/* the passages' floors */
const westFloor = x => x >= 50 ? 31 : x >= 48 ? 32 : 33;
const eastFloor = x => x < 80 ? 31 : 31 - Math.floor((x - 78) / 2);

/* the ground as it would be with nothing dug: the first air above it */
function surface(S, x, z) {
  let h = 0;
  for (const b of MOUNDS) {
    const d = Math.hypot(x - b.x, z - b.z) / b.r;
    if (d < 1) h += b.h * (1 - d * d) * (1 - d * d);
  }
  return S.SURFACE + Math.round(h);
}

function build(S) {
  const vox = new Uint8Array(S.SX * S.SY * S.SZ);
  const SOIL = 1, DIRT = 2, STONE = 3, DEEP = 4, ROCK = 5, SLAB = 6, PILLAR = 7;
  const set = (x, y, z, m) => { vox[S.idx(x, y, z)] = m; };
  const air = (x0, x1, y0, y1, z0, z1) => {
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) set(x, y, z, 0);
  };
  const fill = (x0, x1, y0, y1, z0, z1, m) => {
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) set(x, y, z, m);
  };
  for (let z = 0; z < S.SZ; z++) for (let x = 0; x < S.SX; x++) {
    const t = surface(S, x, z);
    for (let y = 0; y < t; y++)
      set(x, y, z, y < S.BEDROCK ? ROCK : y >= t - 1 ? SOIL : y >= t - 4 ? DIRT : y >= 18 ? STONE : DEEP);
  }
  const top = S.SY - 1;
  /* passage A: open to the sky all the way down */
  const C = L.cutting;
  for (let z = C.z0; z <= C.z1; z++) air(C.x0, C.x1, cutFloor(z), top, z, z);
  /* the mouth, and the fall of loose earth in it */
  const M = L.mouth;
  air(M.x0, M.x1, M.y0, M.y1, M.z0, M.z1);
  fill(M.x0, M.x1, M.y0, M.fall, M.z0, M.z1, DIRT);
  /* the chamber, its columns, the old chest and what stands by it */
  const R = L.chamber;
  air(R.x0, R.x1, R.y0, R.y1, R.z0, R.z1);
  for (const [x, z] of L.columns) fill(x, x + 1, R.y0, R.y1, z, z + 1, STONE);
  const c = L.chest;
  fill(c.x - 1, c.x + 1, R.y0 - 1, R.y0 - 1, c.z - 1, c.z + 1, DIRT);   /* loose earth over it */
  set(c.x, c.y, c.z, S.CHEST);
  for (const [x, z] of L.stubs) fill(x, x, R.y0, R.y0 + 1, z, z, PILLAR);
  /* west, up into the cave */
  const W = L.west;
  for (let x = W.x0; x <= W.x1; x++) air(x, x, westFloor(x), westFloor(x) + 2, W.z0, W.z1);
  /* east, Gary's way: on, and down out of sight */
  const E = L.east;
  for (let x = E.x0; x <= E.x1; x++) air(x, x, eastFloor(x), eastFloor(x) + 2, E.z0, E.z1);
  /* the cave beyond, and the ramp of rubble up through the slot in its roof */
  const V = L.cave, P = L.ramp;
  air(V.x0, V.x1, V.y0, V.y1, V.z0, V.z1);
  for (let z = P.z0; z <= P.z1; z++) {
    const t = rampTop(z);
    fill(P.x0, P.x1, V.y0, t - 1, z, z, DIRT);
    if (t + 2 > V.y1) air(P.x0, P.x1, t, top, z, z);              /* no head room under the roof: open to the sky */
  }
  /* The same silhouette on the west opening and the ramp, in the stone
     palette already used by the chest stubs. The chamber jambs replace
     solid wall; the ramp posts are inlaid into the existing rise. */
  for (const f of L.frames) {
    for (const [x, z] of f.posts) {
      fill(x, x, f.y, f.y + 1, z, z, PILLAR);
      set(x, f.y + 2, z, SLAB);
    }
    const [a, b] = f.band;
    fill(a[0], b[0], a[1], b[1], a[2], b[2], SLAB);
  }
  /* given the blocks, the sim buries nothing else: this one chest, no moles */
  const w = S.createWorld({ mode: 'story', seed: 3, vox });
  w.chests.push({ id: c.id, x: c.x, y: c.y, z: c.z, item: c.item });
  w.log = [];
  w.shafts = null;
  w.heartT = Infinity;
  w.highs = [];
  return w;
}

/* Gary or Tready: a player, never a bot, never hurt, never anyone's target */
function actor(S, w, id) {
  let p = S.getPlayer(w, id);
  if (!p) p = S.addPlayer(w, { id, name: id === GARY ? 'GARY' : 'TREADY', color: id === GARY ? 'dummy' : 'blue' });
  p.protT = Infinity; p.untargetable = true; p.hp = S.HP_MAX; p.downT = 0; p.stun = 0;
  return p;
}

/* where somebody can stand near an anchor on the ground: at about the
   ground's height, with room over it */
function spotNear(S, w, a, avoid) {
  for (let r = 0; r <= 4; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
    const x = Math.floor(a.x) + dx, z = Math.floor(a.z) + dz, y = S.topAt(w, x, z) + 1;
    if (Math.abs(y - L.ground) > 2 || S.solidAt(w, x, y, z) || S.solidAt(w, x, y + 1, z)) continue;
    if ((avoid || []).some(p => p && Math.hypot(p.x - (x + 0.5), p.z - (z + 0.5)) < 1.4 && Math.abs(p.y - y) < 2)) continue;
    return { x: x + 0.5, y, z: z + 0.5 };
  }
  return null;
}

/* ---------------- what happened, as the runner's events ---------------- */

const itemOf = (S, i) => i < S.GUNS.length ? S.GUNS[i] : S.SKINS[i - S.GUNS.length] || '';
const within = (b, p, y0, y1) => p.x >= b.x0 && p.x < b.x1 + 1 && p.z >= b.z0 && p.z < b.z1 + 1 && p.y >= y0 && p.y < y1;

/* where Hanky is: in passage A, in the chamber, in the cave beyond, up on
   the ground, by the camp; measured from the ground as it was built */
function where(h) {
  const up = h.y >= L.ground - 0.5;
  return {
    cutting: !up && within(L.cutting, h, 0, L.ground),
    lower: within(L.chamber, h, L.chamber.y0 - 1.5, L.chamber.y1 + 1),
    next: within(L.cave, h, L.cave.y0 - 1.5, L.cave.y1 + 1),
    surface: up,
    camp: up && Math.hypot(h.x - L.camp.x, h.z - L.camp.z) < L.camp.r
  };
}
const PLACES = ['cutting', 'lower', 'next', 'surface', 'camp'];

/* One sim step's story log, read and emptied, and where Hanky is now, as
   the places he has come into or left since the last one (o.was). */
function observe(S, w, o) {
  const ev = [], ep = o.epoch, H = HANKY;
  const h = S.getPlayer(w, H);
  for (const e of w.log) {
    switch (e[0]) {
      case 'loot':
        if (e[1] === H) {
          const item = itemOf(S, e[3]);
          ev.push({ type: 'loot', chest: e[2], item, held: !!h && h.gun === item && h.ammo > 0, epoch: ep });
        }
        break;
      case 'empty': if (e[1] === H) ev.push({ type: 'empty', epoch: ep }); break;
      case 'ko': if (e[1] === H) ev.push({ type: 'ko', who: 'hanky', epoch: ep }); break;
    }
  }
  w.log.length = 0;
  const at = h && !(h.downT > 0) ? where(h) : {};
  const was = o.was || {};
  for (const k of PLACES) if (!!at[k] !== !!was[k]) ev.push({ type: 'place', id: k, v: !!at[k], epoch: ep });
  return { ev, at };
}

/* ---------------- the chapter ---------------- */

const ORDER = ['EXPLORE', 'RETURN', 'REVEAL', 'DONE'];
const NOTE = 3.5;             /* seconds a note (special ammo, blocks) stands in for the hint */
const REVEAL_MAX = 40;        /* "a little later" comes after the talk with Gary, or after this, whichever is first */

/* what chapter 03 starts from: chapter 02's plan is known */
function freshFacts() {
  return {
    exitPlanKnown: true, oldOpeningKnown: true,
    lowerReached: false, oldChestOpened: false, rewardGranted: false, nextReached: false, specialSpent: false,
    explored: false, returned: false, olderWorldRevealed: false,
    garyStatus: 'present', garySeparated: false, chapterComplete: false
  };
}

/* opt: { touch, runId } */
function Runner(opt) {
  opt = opt || {};
  this.chapterId = 'C03';
  this.runId = opt.runId || 1;
  this.attemptId = 1;
  this.epoch = 1;
  this.touch = !!opt.touch;
  this.facts = freshFacts();
  this.step = 'EXPLORE';
  this.at = {};                 /* where Hanky is, as last observed */
  this.error = '';
  this.stepT = 0; this.noteT = 0; this.note = '';
  this.actors = { gary: true, tready: true };   /* who is standing at the head of the passage now */
  this.committed = [];
  this.stale = 0;
  this.started = false;
  this.later = false;           /* "a little later" asked for */
  this.cued = new Set();        /* exchanges asked for in this chapter run */
  this.t = 0;
}

Runner.prototype = {
  get exploring() { return this.step === 'EXPLORE' || this.step === 'RETURN'; },

  /* Gary and Tready at the head of the passage, Hanky can move: Gary's
     line, and EXPLORE BELOW THE SURFACE from the first frame */
  start() {
    if (this.started) return [];
    this.started = true;
    const out = [];
    this.cue(out, 'C03_G01');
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
    const f = this.facts, A = this.actors;
    switch (name) {
      case 'C03_G01': return this.step === 'EXPLORE' && A.gary;                       /* Gary there, at A */
      case 'C03_N01': return this.exploring && !!this.at.lower;                       /* in the chamber, looking at it */
      case 'O1': return this.step === 'REVEAL' && A.gary && f.oldChestOpened;         /* that chest, and Gary there to ask */
      case 'departure': return this.step === 'REVEAL' && A.gary;
      case 'O2': return this.step === 'DONE' && A.tready && !A.gary;                  /* Gary gone; Tready saw why */
    }
    return true;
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
  say(id) { this.note = id; this.noteT = NOTE; },

  handle(e, out) {
    const f = this.facts;
    switch (e.type) {
      case 'place':
        this.at[e.id] = !!e.v;
        if (!e.v || !this.exploring) return;
        if (e.id === 'lower' && this.fact('lowerReached')) this.cue(out, 'C03_N01');
        if (e.id === 'next') this.fact('nextReached');
        return;
      case 'loot':
        /* only the designated chest, and only once; anything else in the
           ground would be a chest, and nothing more */
        if (e.chest !== L.chest.id || !this.exploring || !this.fact('oldChestOpened')) return;
        if (e.item === L.chest.item && e.held) { this.fact('rewardGranted'); this.say('C02_H02'); }
        else this.error = 'M01_H17';         /* it gave something else: the scene is broken, and says so */
        return;
      case 'empty':                          /* the drill is spent, and the pea-shooter is back */
        if (f.rewardGranted && this.fact('specialSpent')) this.say('C02_H03');
        return;
      case 'build':
        if (e.ok) return;
        if (e.reason === 'material') this.say('M01_H05');
        else if (e.reason === 'obstructed') this.say('M01_H06');
        return;
      case 'later':                          /* the session's answer to { do: 'later' }: who is there now */
        if (this.step !== 'REVEAL' || !this.later) return;
        this.actors = { gary: false, tready: !!e.tready };
        /* Gary has gone down A and not come back, and A is full of them:
           so it stands from here on, whatever is said about it after */
        f.garyStatus = 'separated';
        f.garySeparated = true;
        f.chapterComplete = true;
        this.go('DONE');
        out.push({ do: 'complete' });
        this.cue(out, 'O2');
        return;
      case 'ui':
        return;                              /* nothing on this chapter's card asks the runner anything */
    }
  },

  go(step) {
    if (this.step === step) return;
    this.committed.push(this.step);
    this.step = step;
    this.stepT = 0;
  },

  /* After the whole batch: the three facts make the way back the goal;
     back at the head of the passage with all three, it is Gary's scene.
     The chest is the narrator's from there — Gary's question is answered
     whether it is heard or skipped — and Gary is off to look. */
  settle(out) {
    const f = this.facts;
    if (this.step === 'EXPLORE' && f.lowerReached && f.oldChestOpened && f.nextReached) {
      f.explored = true;
      this.go('RETURN');
    }
    if (this.step === 'RETURN' && this.at.camp && !this.error) {
      f.returned = true;
      f.olderWorldRevealed = true;
      f.garyStatus = 'investigating';
      this.go('REVEAL');
      this.cue(out, 'O1');
      this.cue(out, 'departure');
    }
  },

  /* env: { quiet: nothing being said or waiting } */
  tick(dt, env) {
    env = env || {};
    const out = [];
    this.t += dt;
    this.stepT += dt;
    if (this.noteT > 0) this.noteT -= dt;
    /* the talk with Gary is over (or skipped, or never came): a little later */
    if (this.step === 'REVEAL' && !this.later && ((env.quiet && this.stepT > 0.5) || this.stepT > REVEAL_MAX)) {
      this.later = true;
      out.push({ do: 'hush' }, { do: 'later' });
    }
    return out;
  },

  /* one goal, one hint, the buttons that work */
  view() {
    const t = this.touch, f = this.facts, at = this.at;
    const v = { obj: '', hint: '', buttons: [], modal: null, mark: '' };
    const dig = t ? 'C01_H15' : 'C01_H14';
    if (this.step === 'EXPLORE') {
      if (!f.lowerReached && (f.oldChestOpened || f.nextReached)) {
        /* Direct excavation and cave-first exploration may leave the
           chamber itself unseen. Name only the missing discovery. On the
           surface use A; from the cave point back through its real exit. */
        v.obj = 'C03_H09';
        v.mark = at.next ? 'caveDoor' : at.surface || at.cutting ? 'mouth' : 'chamber';
        if (at.cutting) v.hint = dig;
      } else if (!f.lowerReached) {
        v.obj = 'C03_H01'; v.mark = 'mouth';
        if (at.cutting) v.hint = dig;
      } else if (!f.oldChestOpened) {
        v.obj = 'C03_H02'; v.mark = at.next ? 'caveDoor' : 'chest';
        if (at.lower) v.hint = dig;
      } else {
        v.obj = 'C03_H03'; v.mark = 'next';
      }
    } else if (this.step === 'RETURN') {
      /* Gary's arrow through a solid roof is not a route. Underground the
         old stone and daylight are the landmark; once outside Gary is
         the destination. Returning through A or a self-dug route works. */
      v.obj = at.surface ? 'C03_H10' : 'C03_H06';
      v.mark = at.surface ? 'camp' : '';
    } else if (this.step === 'DONE') {
      v.obj = 'C03_H07';
      v.hint = 'M01_H09';
    }
    if (this.noteT > 0 && this.exploring) v.hint = this.note;
    if (this.error) v.hint = this.error;
    if (this.step !== 'DONE') v.buttons.push({ id: 'controls', cue: 'M00_H06' });
    return v;
  }
};

/* what the session hands the presenter for an exchange the runner asked for */
function talk(run, f) {
  return { guard: () => run.cueOk(f.name) };
}

/* ---------------- the world side ---------------- */

/* What the runner asks of the world, carried out on it — the same code in
   the browser (c03play.js) and in the Node tests. What is shown or said is
   the session's: hooks.say(cue), seq(name), hush(), banner(cue), later(),
   complete(). */
function Stage(S, w, run, hooks) {
  this.S = S; this.w = w; this.run = run; this.hooks = hooks || {};
  this.was = {};
  this.things = [];
}
Stage.prototype = {
  get hanky() { return this.S.getPlayer(this.w, HANKY); },
  get gary() { return this.S.getPlayer(this.w, GARY); },
  get tready() { return this.S.getPlayer(this.w, TREADY); },
  hook(name, a, b) { if (this.hooks[name]) this.hooks[name](a, b); },

  /* the chapter as it opens: Hanky, and the two of them at the head of A */
  setUp() {
    const S = this.S, w = this.w;
    let h = this.hanky;
    if (!h) h = S.addPlayer(w, { id: HANKY, name: 'HANKY', color: 'red', home: { x: L.hanky.x, z: L.hanky.z } });
    this.place(h, L.hanky.x, L.hanky.z);
    h.yaw = 0; h.inv = L.stock; h.gun = ''; h.ammo = 0; h.hp = S.HP_MAX;
    for (const [id, a] of [[TREADY, L.tready], [GARY, L.gary]]) {
      const p = actor(S, w, id);
      this.place(p, a.x, a.z);
      p.yaw = Math.PI;                           /* looking back at Hanky */
    }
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
    for (const f of effects) {
      switch (f.do) {
        case 'say': this.hook('say', f.cue); break;
        case 'seq': this.hook('seq', f.name); break;
        case 'hush': this.hook('hush'); break;
        case 'later': this.later(); break;
        case 'complete': this.hook('complete'); break;
      }
    }
  },

  /* "A little later...": Gary has gone down A, and is not back; the
     passage has filled with walkers, standing about in it, which is what
     Tready saw. Hanky is at the head of it with Tready, looking down, and for
     the scene nothing goes after anybody: nobody here is a target, and
     nobody can be hurt. Whoever cannot be placed is not there, and the
     runner is told so. */
  later() {
    const S = this.S, w = this.w, h = this.hanky;
    this.hook('banner', 'C03_S01');
    if (this.gary) S.removePlayer(w, GARY);
    if (h) {
      this.place(h, L.hanky.x, L.hanky.z);
      h.yaw = 0; h.untargetable = true; h.protT = Infinity; h.downT = 0;
    }
    let t = null;
    const spot = spotNear(S, w, L.tready, [h]);
    if (spot) { t = actor(S, w, TREADY); this.place(t, spot.x, spot.z, spot.y); t.yaw = 0; }
    else if (this.tready) S.removePlayer(w, TREADY);
    this.things = [];
    for (const [x, z] of L.things) {
      const e = S.makeEnemy(w, 'walker', x, Story.groundAt(S, w, x, z), z);
      e.yaw = Math.PI;                            /* facing up the passage */
      w.enemies.push(e);
      this.things.push(e.id);
    }
    this.hook('later');
    this.apply(this.run.dispatch({ type: 'later', tready: !!t, things: this.things.length }));
  }
};

return { L, HANKY, GARY, TREADY, build, surface, cutFloor, rampTop, actor, spotNear, where, observe, Runner, Stage, talk, ORDER, REVEAL_MAX };
});
