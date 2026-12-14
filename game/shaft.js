/* HANKY — STORY prototype P2 (T05): a short real shaft under a cap.

   What the package's gate P2 asks to see before any underground content is
   made (docs/story/HANKY-Masterbriefing.md, §4 "Ruimtelijk contract A/B"
   and §10, T05):

   - the old entrance B is a real hole in the real ground, under a cap the
     player takes away with whatever works: digging, a slam, shots;
   - "the opening is clear" is read off the blocks as they are now, so a
     block put back in it counts, and it is a different fact from "Hanky
     got into the shaft" — a tunnel of his own into the shaft opens
     nothing. What has to be clear is the way out: a fixed passage one
     block by two, from the top of the climb out onto the ground;
   - the cap is old and gives way as one: once anything takes a block out
     of it, the rest falls in, so one dig, a slam or a shot opens it;
   - the camera copes in a shaft one tank wide, or a little wider;
   - the way back up from the bottom works with no blocks in hand and the
     pea shooter: ledges two apart, one jump each;
   - a checkpoint after the opening puts it all back.

   No DOM, no WebGL: like story.js it runs in Node too, which is how the
   tests climb it. shaftplay.js is the session around it in the browser.

   - level(W)       the geometry, W = 2, 3 or 4 blocks wide
   - build(S, W)    the world, authored block by block
   - blockers(...)  what is in the opening right now: the predicate
   - crumble(...)   the rest of the cap falls in
   - observe(...)   one sim step, as what the runner needs to know
   - Runner         OPEN → DESCEND → RETURN → DONE */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./story.js'));
  else root.Shaft = factory(root.Story);
})(typeof self !== 'undefined' ? self : this, function (Story) {
'use strict';

const WIDTHS = [2, 3, 4];
const C = 64;                 /* the shaft is centred on the arena */
const SURF = 40;              /* first air over the ground: where you stand up top */
const CAP_Y = 39;             /* the top layer of the ground over the shaft is the cap */
const FLOOR = 28;             /* where you stand at the bottom, in the old chamber */
const CH_TOP = 31;            /* the chamber is four high */
const SHAFT_LO = 32;          /* the shaft runs from the chamber's ceiling up to the cap */
const LEDGES = 5;             /* 30, 32, 34, 36, 38: then a jump out onto the ground at 40 */
const MAT = { SOIL: 1, DIRT: 2, STONE: 3, DEEP: 4, ROCK: 5, SLAB: 6, PILLAR: 7 };   /* sim.js's numbers */

/* Words the prototype needs and the cue sheet has no business holding:
   this is a test rig, not a chapter. */
const PROTO = {
  name: 'SHAFT TEST',
  note: 'P2 prototype: open the old entrance, go down, come back up with no blocks.',
  zero: 'Prototype: 0 blocks for the climb back.',
  done: 'SHAFT TEST DONE',
  again: 'AGAIN',
  width: 'WIDTH {w}'
};

/* ---------------- the geometry ---------------- */

/* A W×W shaft from the ground down into a wide chamber. Up the inside, a
   spiral of ledges along the walls: each one a side of the shaft, starting
   at a corner and stopping one short of the next, two above the one before
   — one jump each, onto the next corner. The same wall comes round again
   eight higher, so there is head room for every jump. The two lowest stand
   in the chamber, so they are posts from its floor. The top one is right
   under the cap: from it, one jump out over the north lip.

   The opening that has to be clear is the way out, and nothing more: the
   north-west corner, one block across and two along the west wall — over
   the end of the last ledge but one and the start of the top one, where
   the last two jumps go — from the layer under the cap to two layers of
   air over it. That is tank-sized (a tank is 0.7 wide and 1.6 tall), it
   is what the climb out needs open (the tests climb out with only that
   open), and a block anywhere else in the hole is in nobody's way. */
function level(W) {
  W = WIDTHS.indexOf(W) >= 0 ? W : 3;
  const x0 = C - (W >> 1), z0 = C - (W >> 1), x1 = x0 + W - 1, z1 = z0 + W - 1;
  const side = [
    i => [x0 + i, z0],          /* north wall, going east */
    i => [x1, z0 + i],          /* east wall, going south */
    i => [x1 - i, z1],          /* south wall, going west */
    i => [x0, z1 - i]           /* west wall, going north */
  ];
  const ledges = [];
  for (let j = 0; j < LEDGES; j++) {
    const cells = [];
    for (let i = 0; i < W - 1; i++) cells.push(side[j % 4](i));
    ledges.push({ stand: FLOOR + 2 + 2 * j, cells });
  }
  return {
    W,
    foot: { x0, x1, z0, z1 },
    cap: { x0, x1, z0, z1, y0: CAP_Y, y1: CAP_Y },
    passage: { x0, x1: x0, z0, z1: z0 + 1, y0: CAP_Y - 1, y1: SURF + 1 },
    chamber: { x0: C - 6, x1: C + 6, z0: C - 6, z1: C + 6, y0: FLOOR, y1: CH_TOP },
    ledges,
    rim: { x: x0 + 0.5, z: z0 - 0.5, stand: SURF },    /* off the top ledge, over the north lip */
    anchor: { x: C + 0.5, z: z1 + 3.5 },                /* where Gary would wait: the bottom of the way back */
    start: { x: C + 0.5, z: z0 - 7.5 },
    surface: SURF, floor: FLOOR, capY: CAP_Y
  };
}

/* the world: ground everywhere, the chamber and the shaft dug out of it,
   the cap on top, the ledges up the inside, two pillars far off to steer by */
function build(S, W) {
  const L = level(W);
  const { SOIL, DIRT, STONE, DEEP, ROCK, SLAB, PILLAR } = MAT;
  const vox = new Uint8Array(S.SX * S.SY * S.SZ);
  const set = (x, y, z, m) => { vox[S.idx(x, y, z)] = m; };
  for (let z = 0; z < S.SZ; z++) for (let x = 0; x < S.SX; x++)
    for (let y = 0; y < SURF; y++)
      set(x, y, z, y < S.BEDROCK ? ROCK : y >= SURF - 1 ? SOIL : y >= SURF - 4 ? DIRT : y >= 18 ? STONE : DEEP);
  for (const [px, pz] of [[C - 22, C + 14], [C + 20, C - 16]])
    for (let y = SURF; y < SURF + 10; y++) for (let z = pz; z < pz + 2; z++) for (let x = px; x < px + 2; x++) set(x, y, z, PILLAR);
  const ch = L.chamber, f = L.foot;
  for (let y = ch.y0; y <= ch.y1; y++) for (let z = ch.z0; z <= ch.z1; z++) for (let x = ch.x0; x <= ch.x1; x++) set(x, y, z, 0);
  for (let y = SHAFT_LO; y < CAP_Y; y++) for (let z = f.z0; z <= f.z1; z++) for (let x = f.x0; x <= f.x1; x++) set(x, y, z, 0);
  for (let z = f.z0; z <= f.z1; z++) for (let x = f.x0; x <= f.x1; x++) set(x, CAP_Y, z, SLAB);
  for (const l of L.ledges) {
    const top = l.stand - 1;
    for (const [x, z] of l.cells)
      for (let y = top < SHAFT_LO ? FLOOR : top; y <= top; y++) set(x, y, z, PILLAR);
  }
  /* given the blocks, the sim buries nothing in them */
  const w = S.createWorld({ mode: 'story', seed: 2, vox });
  w.log = [];
  w.shafts = null;
  w.heartT = Infinity;
  w.highs = [];
  return w;
}

/* ---------------- the predicate ---------------- */

/* Every block in a box that is not air, now: the cap, anything left of it,
   and anything put there since. Up to `max` of them, or all. There is no
   cache: the opening is at most 4×4×4, a few dozen reads a step. */
function blockers(S, w, b, max) {
  const out = [];
  for (let y = b.y0; y <= b.y1; y++) for (let z = b.z0; z <= b.z1; z++) for (let x = b.x0; x <= b.x1; x++)
    if (S.voxAt(w, x, y, z) !== 0) { out.push([x, y, z]); if (max && out.length >= max) return out; }
  return out;
}
const openNow = (S, w, L) => blockers(S, w, L.passage, 1).length === 0;

/* The cap as authored: how much of it is still there. Built blocks are
   brick, never slab, so a block put back is not cap. */
function capLeft(S, w, L) {
  let n = 0;
  const c = L.cap;
  for (let z = c.z0; z <= c.z1; z++) for (let x = c.x0; x <= c.x1; x++) if (S.voxAt(w, x, c.y0, z) === MAT.SLAB) n++;
  return n;
}
/* The old cap gives way: every slab of it left goes, each with its dust.
   Only slab — a block anyone put there stays where it was put. */
function crumble(S, w, L) {
  const c = L.cap, out = [];
  for (let z = c.z0; z <= c.z1; z++) for (let x = c.x0; x <= c.x1; x++)
    if (S.voxAt(w, x, c.y0, z) === MAT.SLAB) {
      S.setVoxel(w, x, c.y0, z, 0, true);
      w.fx.push(['break', x, c.y0, z, MAT.SLAB]);
      out.push([x, c.y0, z]);
    }
  return out;
}

/* ---------------- where Hanky is ---------------- */

const over = (b, p) => p.x >= b.x0 && p.x <= b.x1 + 1 && p.z >= b.z0 && p.z <= b.z1 + 1;
/* below the cap, in the shaft or in the chamber — however he got there */
function inside(L, p) {
  if (!p) return false;
  if (p.y < L.capY - 0.5 && over(L.foot, p)) return true;
  return p.y >= L.chamber.y0 - 0.5 && p.y <= L.chamber.y1 + 0.5 && over(L.chamber, p);
}
/* standing on the chamber floor: the bottom */
const atBottom = (L, p) => !!p && p.onGround && Math.abs(p.y - L.floor) < 0.01 && over(L.chamber, p);
/* standing up top again: on the ground, or on anything higher */
const onSurface = (L, p) => !!p && p.onGround && p.y >= L.surface - 0.01;

/* One sim step, read: Hanky's jumps and digs out of the story log (which is
   emptied), and where he is and whether the opening is clear, now. */
function observe(S, w, L, o) {
  const ev = [], ep = o.epoch, H = o.hanky;
  for (const e of w.log) {
    if (e[1] !== H) continue;
    if (e[0] === 'jump') ev.push({ type: 'jump', n: e[2], epoch: ep });
    else if (e[0] === 'dig') ev.push({ type: 'dig', epoch: ep });
  }
  w.log.length = 0;
  const h = S.getPlayer(w, H), left = capLeft(S, w, L);
  ev.push({ type: 'now', epoch: ep, open: openNow(S, w, L),
            inside: inside(L, h), bottom: atBottom(L, h), surface: onSurface(L, h),
            broken: left > 0 && left < L.W * L.W });
  return ev;
}

/* ---------------- the runner ---------------- */

function freshFacts() {
  return { shaftReached: false, openingEverConfirmed: false, opened: false, bottomReached: false, done: false };
}
function freshClimb() {
  return { t: 0, jumps: 0, doubles: 0, digs: 0, built: 0, stock: null };
}

function Runner(opt) {
  opt = opt || {};
  this.W = level(opt.W).W;
  this.touch = !!opt.touch;
  this.zeroStock = opt.zeroStock !== false;
  this.epoch = 1;
  this.attemptId = 1;
  this.step = 'OPEN';
  this.facts = freshFacts();
  /* derived, never stored as true: what the last step saw */
  this.now = { open: false, inside: false, bottom: false, surface: false };
  this.confirm = null;
  this.error = '';
  this.saved = null;            /* the facts and step as they stood after the opening */
  this.stale = 0;
  this.committed = [];
  this.m = { t: 0, open: 0, descend: 0, climb: freshClimb(),
             cam: { t: 0, sum: 0, min: Infinity, low: 0 } };
}

Runner.prototype = {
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

  handle(e, out) {
    const f = this.facts, c = this.m.climb;
    switch (e.type) {
      case 'now':
        this.now = { open: !!e.open, inside: !!e.inside, bottom: !!e.bottom, surface: !!e.surface, broken: !!e.broken };
        /* reaching counts however he got there, and stays counted */
        if (e.inside) f.shaftReached = true;
        if (e.open) f.openingEverConfirmed = true;
        if (e.bottom && f.opened) f.bottomReached = true;
        return;
      case 'jump':
        if (this.step === 'RETURN') { if (e.n === 2) c.doubles++; else c.jumps++; }
        return;
      case 'dig':
        if (this.step === 'RETURN') c.digs++;
        return;
      case 'build':
        if (this.step === 'RETURN' && e.ok) c.built++;
        return;
      case 'ui':
        this.command(e.cmd, out);
        return;
      case 'checkpoint':
        if (e.ok) this.saved = { facts: JSON.parse(JSON.stringify(this.facts)), step: this.step };
        else this.error = 'M01_H17';
        return;
    }
  },

  command(cmd, out) {
    switch (cmd) {
      case 'restart':
        if (this.step !== 'DONE' && !this.confirm) this.confirm = 'restart';
        return;
      case 'back':
        this.confirm = null;
        return;
      case 'yes':
        if (this.confirm === 'restart') { this.confirm = null; out.push({ do: 'restore', snap: !!this.saved }); }
        return;
    }
  },

  go(step, out) {
    if (this.step === step) return;
    this.committed.push(this.step);
    this.step = step;
    if (step === 'RETURN') this.enterReturn(out);
  },
  enterReturn(out) {
    this.m.climb = freshClimb();
    if (this.zeroStock) out.push({ do: 'stock', n: 0 });
  },

  /* The opening task is done only when Hanky has got into the shaft AND
     the opening is clear in the same look — in either order, however it
     was opened. Then a checkpoint. The way out is done only when he stands
     up top AND the opening is clear again in the same look. */
  settle(out) {
    const f = this.facts, n = this.now;
    /* something took a block out of the cap: the rest of it goes, once */
    if (n.broken) { n.broken = false; out.push({ do: 'crumble' }); }
    if (this.step === 'OPEN' && f.shaftReached && n.open) {
      f.opened = true;
      if (n.bottom) f.bottomReached = true;
      out.push({ do: 'say', cue: 'C05_D02' });
      this.go(f.bottomReached ? 'RETURN' : 'DESCEND', out);
      out.push({ do: 'checkpoint' });
    }
    if (this.step === 'DESCEND' && f.bottomReached) this.go('RETURN', out);
    if (this.step === 'RETURN' && n.surface && n.open) {
      f.done = true;
      this.go('DONE', out);
      out.push({ do: 'result' });
    }
  },

  /* The session put things back: a new attempt and epoch, and the facts
     and step from the checkpoint (or from the very start, when the
     opening was never made). */
  restored(snap) {
    const out = [];
    this.attemptId++;
    this.epoch++;
    this.confirm = null; this.error = '';
    this.now = { open: false, inside: false, bottom: false, surface: false };
    if (snap && this.saved) {
      this.facts = JSON.parse(JSON.stringify(this.saved.facts));
      this.step = this.saved.step;
      if (this.step === 'RETURN') this.enterReturn(out);
    } else {
      this.facts = freshFacts();
      this.step = 'OPEN';
      this.saved = null;
    }
    return out;
  },

  /* time, and what the camera did while Hanky was down the shaft */
  tick(dt, env) {
    env = env || {};
    const m = this.m;
    m.t += dt;
    if (this.step === 'OPEN') m.open += dt;
    else if (this.step === 'DESCEND') m.descend += dt;
    else if (this.step === 'RETURN') m.climb.t += dt;
    if (env.stock != null && this.step === 'RETURN' && m.climb.stock == null) m.climb.stock = env.stock;
    if (env.inside && env.cam != null && this.step !== 'DONE') {
      const c = m.cam;
      c.t += dt; c.sum += env.cam * dt; c.min = Math.min(c.min, env.cam);
      if (env.cam < 1.5) c.low += dt;
    }
    return [];
  },

  view() {
    const f = this.facts, n = this.now, v = { obj: '', hint: '', say: '', buttons: [], modal: null, mark: '' };
    if (this.step === 'OPEN') {
      /* into the shaft with the cap still on is not the opening: the goal
         stays on the cap, and the cap stays marked */
      if (n.open && !f.shaftReached) v.obj = 'C05_H07';
      else { v.obj = 'C05_H01'; v.hint = 'C05_H02'; v.mark = 'cap'; }
    } else if (this.step === 'DESCEND') {
      v.obj = 'C05_H03';
    } else if (this.step === 'RETURN') {
      if (n.open) { v.obj = 'C06_H03'; v.hint = 'C06_H04'; }
      else { v.obj = 'C06_H08'; v.mark = 'blockers'; }
    }
    if (this.error) v.hint = this.error;
    if (this.step !== 'DONE') {
      v.buttons.push({ id: 'restart', cue: 'M00_H09' });
      v.buttons.push({ id: 'controls', cue: 'M00_H06' });
    }
    if (this.confirm === 'restart')
      v.modal = { text: 'M00_H10', buttons: [{ id: 'yes', cue: 'M00_H09', primary: true }, { id: 'back', label: Story.EXTRA.BACK }] };
    return v;
  }
};

/* the numbers the gate is judged on, as lines for the result */
function summary(r) {
  const m = r.m, c = m.climb, cam = m.cam, s = x => x.toFixed(1) + ' s';
  const lines = [
    'Width ' + r.W + ' · opened in ' + s(m.open) + ' · down in ' + s(m.descend) + ' · back up in ' + s(c.t),
    'Climb: ' + c.jumps + ' jumps, ' + c.doubles + ' double · ' + c.built + ' blocks built · ' + c.digs + ' dug · started with ' + (c.stock == null ? '?' : c.stock) + ' blocks'
  ];
  if (cam.t > 0)
    lines.push('Camera in the shaft: ' + (cam.sum / cam.t).toFixed(1) + ' blocks on average, closest ' + cam.min.toFixed(1) +
               ' · under 1.5 for ' + Math.round(cam.low / cam.t * 100) + '% of ' + s(cam.t));
  return lines;
}

return { WIDTHS, PROTO, MAT, level, build, blockers, openNow, capLeft, crumble, inside, atBottom, onSurface, observe, Runner, summary };
});
