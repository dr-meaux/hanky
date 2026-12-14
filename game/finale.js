/* HANKY — STORY prototype P3 (T06): the finale, C05 and C06, short.

   What the package's gate P3 asks to see before the last two chapters are
   made (docs/story/HANKY-Masterbriefing.md, §4 "Ruimtelijk contract A/B",
   §6 chapters 05 and 06, §10 T06):

   - a platform route up to B, the old entrance, higher than the ground;
   - B opened as in the P2 shaft (the cap, the 1×2 way-out passage), then
     the old passage down: the junction under the shaft, a stair, and the
     wide old chamber at the bottom;
   - C05's fight there (3 walkers and a hopper, registered), and Gary only
     after it is clear: put at his anchor when it is safe, found when Hanky
     is next to him now — not because he walked past earlier;
   - the reunion, then C06: by default its own authored section with B open
     and the chapter's loadout, said out loud ("reset"); or, to compare, the
     same live world carrying on with nothing topped up ("live");
   - C06's fight in the junction on the way up (2 walkers, a hopper and a
     brute), where the route is: the posts and ledges, the junction floor
     and the stair are old stone that nothing breaks, so the brute's crater
     cannot take the way out with it;
   - out through B only when it is clear now, the exit fight is clear, Gary
     is found and Hanky is standing up top — then a safe epilogue, its
     anchors checked before anything counts, one ending, and the result.

   Like story.js and shaft.js this runs in Node too: the tests play it with
   the real sim. Stage is the world's side of it (spawning, checkpoints,
   loading a section, the epilogue), so the tests and the browser session
   (finaleplay.js) carry out the runner's effects with the same code.

   - level()          the geometry
   - build(S, opt)    the world, authored block by block (opt.open: B open)
   - observe(...)     one sim step, as what the runner needs to know
   - Runner           ROUTE → OPEN → DESCEND → FIGHT05 → FIND → REUNION →
                      (BREAK) → TO_EXIT → FIGHT06 → ASCENT → EPILOGUE →
                      ENDING → RESULT
   - Stage            the runner's effects, carried out on a world */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./story.js'), require('./shaft.js'), require('./cues.js'));
  else root.Finale = factory(root.Story, root.Shaft, root.Cues);
})(typeof self !== 'undefined' ? self : this, function (Story, Shaft, Cues) {
'use strict';

const MAT = Shaft.MAT;
const HANKY = 1, GARY = 2, TREADY = 3;
const MODES = ['reset', 'live'];

/* the ground, and the plateau B is on */
const GROUND = 40;            /* first air on the ground */
const PLAT = 44;              /* first air on the plateau: four up */
const CAP_Y = 43;             /* the plateau's top layer over the shaft is the cap */
const W = 3;                  /* the shaft's width: gate P2's recommendation */
const LEDGES = 5;             /* 34, 36, 38, 40, 42: then a jump out onto the plateau at 44 */
const SHAFT_LO = 37;          /* the shaft runs from the junction's ceiling up to the cap */

/* the old passage, top to bottom; every box is inclusive, in blocks */
const PLATEAU = { x0: 52, x1: 76, z0: 52, z1: 76 };
const STEP = { x0: 60, x1: 63, z0: 48, z1: 51, top: 43 };      /* three up: one double jump, then a step onto the plateau */
const STAIR = { x0: 54, x1: 56, z0: 49, z1: 51, top: 42 };     /* two up: one jump, then another onto the plateau */
const JUNC = { x0: 56, x1: 72, z0: 56, z1: 72, y0: 32, y1: 36 };   /* under the shaft: five high, wide open */
const TUNNEL = { x0: 63, x1: 65, z0: 47, z1: 55, y0: 32, y1: 34 }; /* off the junction to the north: where the exit fight comes from */
const STAIRS = { x0: 63, x1: 65, z0: 73, z1: 78, top: 31 };        /* down to the south, one block a step: you walk it */
const DEEP = { x0: 54, x1: 74, z0: 79, z1: 95, y0: 26, y1: 30 };   /* the old chamber: C05's fight */
const NICHE = { x0: 47, x1: 53, z0: 88, z1: 90, y0: 26, y1: 28 };  /* off its west wall, blocked at the far end: where Gary is */

/* Words the prototype needs and the cue sheet has no business holding:
   this is a test rig, not the chapters. */
const PROTO = {
  name: 'FINALE TEST',
  note: 'P3 prototype: up to B, open it, down to Gary, then the way out and the epilogue.',
  reset: 'Prototype: chapter 06 starts from its own section. B is open, Gary is waiting, and Hanky has 100 health, 30 blocks and the pea shooter. What changed in chapter 05 is not kept.',
  live: 'Prototype: the same world carries on. B is as you left it; health and blocks are not topped up.',
  resetBtn: 'RESET SECTION',
  resetAsk: 'This loads chapter 06\'s section again: B open, Gary waiting, 100 health, 30 blocks. Everything changed since is lost.',
  done: 'FINALE TEST DONE',
  again: 'AGAIN',
  mode: 'C06: {mode}',
  fromC06: 'START AT C06',
  later: 'A little later...'
};

/* ---------------- the geometry ---------------- */

function level() {
  const x0 = 63, z0 = 63, x1 = x0 + W - 1, z1 = z0 + W - 1;
  /* the P2 spiral: each ledge a side of the shaft, from a corner to one
     short of the next, two above the one before; the two lowest stand in
     the junction, so they are posts from its floor */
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
    ledges.push({ stand: JUNC.y0 + 2 + 2 * j, cells });
  }
  return {
    W,
    foot: { x0, x1, z0, z1 },
    cap: { x0, x1, z0, z1, y0: CAP_Y, y1: CAP_Y },
    /* the way out that has to be clear, as in P2: one by two over the last two jumps */
    passage: { x0, x1: x0, z0, z1: z0 + 1, y0: CAP_Y - 1, y1: PLAT + 1 },
    plateau: PLATEAU, step: STEP, stair: STAIR, junction: JUNC, tunnel: TUNNEL, stairs: STAIRS, deep: DEEP, niche: NICHE,
    ledges,
    rim: { x: x0 + 0.5, z: z0 - 0.5, stand: PLAT },
    start: { x: 56.5, z: 41.5, stand: GROUND },                 /* on the ground, the plateau ahead, B up to the right */
    anchor: { x: 50.5, z: 89.5, stand: DEEP.y0 },               /* Gary: in the niche, at the bottom */
    c06: { x: 54.5, z: 89.5, stand: DEEP.y0 },                  /* where chapter 06's section starts Hanky: next to him */
    /* the fights' spots, in order; the spare ones are for when one is taken */
    spawns: {
      c05: [[57.5, 93.5], [64.5, 94.5], [71.5, 93.5], [64.5, 91.5], [60.5, 92.5], [68.5, 92.5]].map(([x, z]) => [x, DEEP.y0, z]),
      c06: [[59.5, 58.5], [69.5, 58.5], [64.5, 57.5], [64.5, 50.5], [61.5, 57.5], [67.5, 57.5]].map(([x, z]) => [x, JUNC.y0, z])
    },
    /* the epilogue: the three of them on the plateau, north of the old entrance */
    epi: {
      hanky: { x: 67.5, z: 57.5, stand: PLAT },
      gary: { x: 64.5, z: 56.5, stand: PLAT },
      tready: { x: 61.5, z: 57.5, stand: PLAT }
    },
    ground: GROUND, plat: PLAT, capY: CAP_Y, floor: JUNC.y0, deepFloor: DEEP.y0, shaftLo: SHAFT_LO
  };
}
const L0 = level();

/* the blocks, as one array: the ground, the plateau, the way up to it, the
   old passage dug out of it with floors of old stone, the cap (unless B is
   open), the ledges */
function voxels(S, opt) {
  opt = opt || {};
  const L = L0, { SOIL, DIRT, STONE, DEEP: DEEPM, ROCK, SLAB, PILLAR } = MAT;
  const vox = new Uint8Array(S.SX * S.SY * S.SZ);
  const set = (x, y, z, m) => { vox[S.idx(x, y, z)] = m; };
  const box = (b, y0, y1, m) => { for (let y = y0; y <= y1; y++) for (let z = b.z0; z <= b.z1; z++) for (let x = b.x0; x <= b.x1; x++) set(x, y, z, m); };
  const inP = (x, z) => x >= PLATEAU.x0 && x <= PLATEAU.x1 && z >= PLATEAU.z0 && z <= PLATEAU.z1;
  for (let z = 0; z < S.SZ; z++) for (let x = 0; x < S.SX; x++) {
    const top = inP(x, z) ? PLAT : GROUND;
    for (let y = 0; y < top; y++)
      set(x, y, z, y < S.BEDROCK ? ROCK : y >= top - 1 ? SOIL : y >= top - 4 ? DIRT : y >= 18 ? STONE : DEEPM);
  }
  box(STEP, GROUND, STEP.top - 1, PILLAR);
  box(STAIR, GROUND, STAIR.top - 1, PILLAR);
  /* the junction, the tunnel north, the old chamber and the niche: air, on old stone */
  for (const b of [JUNC, TUNNEL, DEEP, NICHE]) { box(b, b.y0, b.y1, 0); box(b, b.y0 - 1, b.y0 - 1, ROCK); }
  /* the stair: a block down each step south, five high over each */
  for (let z = STAIRS.z0; z <= STAIRS.z1; z++) {
    const s = STAIRS.top - (z - STAIRS.z0);
    for (let x = STAIRS.x0; x <= STAIRS.x1; x++) { for (let y = s; y <= s + 4; y++) set(x, y, z, 0); set(x, s - 1, z, ROCK); }
  }
  const f = L.foot;
  for (let y = SHAFT_LO; y < CAP_Y; y++) for (let z = f.z0; z <= f.z1; z++) for (let x = f.x0; x <= f.x1; x++) set(x, y, z, 0);
  for (let z = f.z0; z <= f.z1; z++) for (let x = f.x0; x <= f.x1; x++) set(x, CAP_Y, z, opt.open ? 0 : SLAB);
  for (const l of L.ledges) {
    const top = l.stand - 1;
    for (const [x, z] of l.cells) for (let y = top < SHAFT_LO ? JUNC.y0 : top; y <= top; y++) set(x, y, z, ROCK);
  }
  return vox;
}

function build(S, opt) {
  const w = S.createWorld({ mode: 'story', seed: 3, vox: voxels(S, opt) });
  w.log = [];
  w.shafts = null;
  w.heartT = Infinity;
  w.highs = [];
  return w;
}

/* ---------------- where Hanky is ---------------- */

const over = (b, p) => p.x >= b.x0 && p.x <= b.x1 + 1 && p.z >= b.z0 && p.z <= b.z1 + 1;
const within = (b, p) => over(b, p) && p.y >= b.y0 - 0.5 && p.y <= b.y1 + 0.5;
function inStairs(p) {
  if (!over(STAIRS, p)) return false;
  const s = STAIRS.top - (Math.min(STAIRS.z1, Math.max(STAIRS.z0, Math.floor(p.z))) - STAIRS.z0);
  return p.y >= s - 1.5 && p.y <= s + 4;
}
/* below the cap, in the shaft or anywhere in the old passage — however he got there */
function inside(L, p) {
  if (!p) return false;
  if (p.y < L.capY - 0.5 && over(L.foot, p)) return true;
  return within(JUNC, p) || within(TUNNEL, p) || within(DEEP, p) || within(NICHE, p) || inStairs(p);
}
/* in the old chamber at the bottom, a step past the stair's foot */
const inDeep = p => !!p && (within(NICHE, p) || (within(DEEP, p) && p.z >= DEEP.z0 + 1));
/* the exit area: the junction and the shaft over it */
const inJunction = (L, p) => !!p && over(JUNC, p) && p.y >= JUNC.y0 - 0.5 && p.y < L.capY - 0.5;
/* standing up top: the ground or the plateau, anywhere but on a ledge in the shaft */
const onSurface = (L, p) => !!p && p.onGround && p.y >= GROUND - 0.01 && !(over(L.foot, p) && p.y < PLAT - 0.01);
/* on the plateau, by the old entrance */
const atB = (L, p) => !!p && p.onGround && p.y >= PLAT - 0.01 &&
  Math.hypot(p.x - (L.foot.x0 + W / 2), p.z - (L.foot.z0 + W / 2)) < 6;
/* next to Gary, now */
const near = (a, b) => !!a && !!b && Math.hypot(a.x - b.x, a.z - b.z) < 3 && Math.abs(a.y - b.y) < 1.5;

/* One sim step, read: what Hanky did and what happened to the fight out of
   the story log (which is emptied), and where things stand, now. */
function observe(S, w, L, o) {
  const ev = [], ep = o.epoch, H = o.hanky || HANKY;
  for (const e of w.log) {
    switch (e[0]) {
      case 'jump': if (e[1] === H) ev.push({ type: 'jump', n: e[2], epoch: ep }); break;
      case 'dig': if (e[1] === H) ev.push({ type: 'dig', epoch: ep }); break;
      case 'ko': if (e[1] === H) ev.push({ type: 'ko', epoch: ep }); break;
      case 'ek': ev.push({ type: 'resolved', id: e[1], by: e[2], epoch: ep }); break;
      case 'elost': ev.push({ type: 'lost', id: e[1], epoch: ep }); break;
    }
  }
  w.log.length = 0;
  const h = S.getPlayer(w, H), g = S.getPlayer(w, GARY), up = !!h && !(h.downT > 0);
  const left = Shaft.capLeft(S, w, L);
  ev.push({ type: 'now', epoch: ep, open: Shaft.openNow(S, w, L),
            inside: up && inside(L, h), surface: up && onSurface(L, h), atB: up && atB(L, h),
            deep: up && inDeep(h), junction: up && inJunction(L, h), nearGary: up && near(h, g),
            grounded: up && h.onGround, broken: left > 0 && left < W * W });
  return ev;
}

/* ---------------- the runner ---------------- */

const ENC = {
  c05: { step: 'FIGHT05', kinds: ['walker', 'walker', 'walker', 'hopper'], next: 'FIND', fact: 'c05Cleared' },
  c06: { step: 'FIGHT06', kinds: ['walker', 'walker', 'hopper', 'brute'], next: 'ASCENT', fact: 'exitCleared' }
};
const SPAWN_DELAY = 1.5;      /* seconds from the checkpoint to the first of them */
const SPAWN_TRIES = 2;
const ENC_STALL = 40;         /* seconds of fight without a kill before "Restart checkpoint if…" */
const ROUTE_HELP = 25;        /* seconds on the ground before "Try STAIRS or FLOOR…" */
const C06_STEPS = ['TO_EXIT', 'FIGHT06', 'ASCENT'];
const PLAYING = ['ROUTE', 'OPEN', 'DESCEND', 'FIGHT05', 'FIND', 'REUNION', 'TO_EXIT', 'FIGHT06', 'ASCENT'];

function freshFacts() {
  return {
    platformReached: false, shaftReached: false, openingEverConfirmed: false, opened: false,
    chamberReached: false, c05Cleared: false, garyShown: false, garyFound: false,
    c06Started: false, exitReached: false, exitCleared: false, playerExit: false,
    garyReturned: false, campaignComplete: false, doubleJumpSeen: false
  };
}
const freshEnc = id => ({ id, state: 'IDLE', roster: [], resolved: [], early: [], tries: 0, lost: false, quietT: 0, delay: SPAWN_DELAY, t: 0 });
/* what the last step saw; `seen` is false until a step has been looked at
   since the world changed, so the card never says "blocked" from a guess */
const freshNow = () => ({ seen: false, open: false, inside: false, surface: false, atB: false, deep: false, junction: false, nearGary: false, grounded: false, broken: false });

function Runner(opt) {
  opt = opt || {};
  this.mode = MODES.indexOf(opt.c06) >= 0 ? opt.c06 : 'reset';
  this.from = opt.from === 'c06' ? 'c06' : 'c05';
  this.touch = !!opt.touch;
  this.epoch = 1;
  this.attemptId = 1;
  this.step = this.from === 'c06' ? 'LOAD06' : 'ROUTE';
  this.facts = freshFacts();
  if (this.from === 'c06') { this.facts.opened = this.facts.garyFound = true; }    /* chapter 06's preconditions, as authored */
  this.now = freshNow();
  this.enc = null;
  this.down = false; this.failed = false;
  this.confirm = null;          /* 'restart' | 'reset': a question on screen */
  this.error = '';
  this.saved = null;            /* the last checkpoint: { label, step, facts } */
  this.cpWant = null;           /* a checkpoint to take as soon as Hanky stands */
  this.cpLabel = null;
  this.stale = 0;
  this.committed = [];
  this.stepT = 0;
  this.m = { t: 0, steps: {}, fight: { c05: 0, c06: 0 }, ko: { c05: 0, c06: 0 }, restores: 0, resets: 0,
             c06: null, jumps: 0, doubles: 0, digs: 0, built: 0 };
}

Runner.prototype = {
  /* the very start: chapter 06 on its own loads its section first */
  start() {
    return this.step === 'LOAD06' ? [{ do: 'load06', mode: 'reset' }] : [];   /* live has nothing to carry on from */
  },

  /* A batch is everything one sim step said, judged after the whole of it:
     a knockout and the last kill in one step is a retry, never a win. */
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

  get fighting() { return this.step === 'FIGHT05' || this.step === 'FIGHT06'; },

  handle(e, out) {
    const f = this.facts, E = this.enc, m = this.m;
    switch (e.type) {
      case 'now':
        this.now = { seen: true, open: !!e.open, inside: !!e.inside, surface: !!e.surface, atB: !!e.atB, deep: !!e.deep,
                     junction: !!e.junction, nearGary: !!e.nearGary, grounded: !!e.grounded, broken: !!e.broken };
        /* reaching counts however he got there, and stays counted */
        if (e.inside) f.shaftReached = true;
        if (e.open) f.openingEverConfirmed = true;
        if (e.atB) f.platformReached = true;
        return;
      case 'jump':
        if (e.n === 2) { m.doubles++; f.doubleJumpSeen = true; } else m.jumps++;
        return;
      case 'dig': m.digs++; return;
      case 'build': if (e.ok) m.built++; return;
      case 'ko':
        if (this.down) return;
        this.down = true;
        this.failed = true;
        this.confirm = null;
        if (E) { m.ko[E.id]++; if (E.state === 'ACTIVE' || E.state === 'SPAWNING') E.state = 'FAILED'; }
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
      case 'checkpoint':                       /* the session's answer to { do: 'checkpoint' } */
        if (e.ok) this.saved = { label: this.cpLabel, step: this.step, facts: JSON.parse(JSON.stringify(this.facts)) };
        else this.error = 'M01_H17';           /* no checkpoint, no fight: it never starts without one */
        this.cpLabel = null;
        return;
      case 'gary':                             /* the session's answer to { do: 'gary' } */
        if (e.ok) f.garyShown = true;
        else this.error = 'M01_H17';
        return;
      case 'c06':                              /* the session's answer to { do: 'load06' } */
        if (!e.ok) { this.error = 'M01_H17'; return; }
        this.error = '';
        this.mode = e.mode || this.mode;
        if (!m.c06) m.c06 = { mode: this.mode, hp: e.hp, inv: e.inv };
        /* a section loaded again is a new attempt: nothing from before it counts */
        if (e.again) { this.epoch++; this.attemptId++; this.down = this.failed = false; }
        this.now = freshNow();
        f.c06Started = true;
        f.exitReached = f.exitCleared = f.playerExit = false;
        this.enc = null;
        this.saved = null;
        this.go('TO_EXIT', out);
        return;
      case 'epilogue':                         /* the session's answer to { do: 'epilogue' } */
        if (this.step !== 'EPILOGUE') return;
        if (!e.ok) { this.error = 'M01_H17'; return; }
        this.error = '';
        if (!f.campaignComplete) {
          f.garyReturned = true;
          f.campaignComplete = true;
          this.committed.push('CAMPAIGN');
        }
        this.go('ENDING', out);
        return;
      case 'ui':
        this.command(e.cmd, out);
        return;
    }
  },

  command(cmd, out) {
    switch (cmd) {
      case 'restart':
        if (this.saved && !this.confirm && !this.failed && PLAYING.indexOf(this.step) >= 0) this.confirm = 'restart';
        return;
      case 'reset':
        if (!this.confirm && !this.failed && C06_STEPS.indexOf(this.step) >= 0) this.confirm = 'reset';
        return;
      case 'back':
        this.confirm = null;
        return;
      case 'yes':
        if (this.confirm === 'restart') { this.confirm = null; out.push({ do: 'restore' }); }
        else if (this.confirm === 'reset') {
          this.confirm = null;
          this.m.resets++;
          this.go('LOAD06', out);
          out.push({ do: 'load06', mode: 'reset', again: true });
        }
        return;
      case 'retry':
        if (this.failed) out.push({ do: 'restore' });
        return;
      case 'next':                             /* the lines are done, or skipped */
        if (this.step === 'REUNION') {
          if (this.mode === 'reset') this.go('BREAK', out);
          else { out.push({ do: 'banner', cue: 'C05_H06' }, { do: 'say', cue: 'M01_H10' }); this.go('LOAD06', out); out.push({ do: 'load06', mode: 'live' }); }
        } else if (this.step === 'ENDING') this.go('RESULT', out);
        return;
      case 'continue':
        if (this.step === 'BREAK') { this.go('LOAD06', out); out.push({ do: 'load06', mode: this.mode }); }
        return;
      case 'reload':
        if (this.step === 'LOAD06' && this.error) { this.error = ''; out.push({ do: 'load06', mode: this.from === 'c06' ? 'reset' : this.mode }); }
        return;
      case 'epiRetry':
        if (this.step === 'EPILOGUE' && this.error) { this.error = ''; out.push({ do: 'epilogue' }); }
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
      case 'OPEN':
        if (f.platformReached) out.push({ do: 'say', cue: 'C04_D05' }, { do: 'say', cue: 'C04_D06' });
        out.push({ do: 'say', cue: 'C05_D01' });             /* "Try underneath that." */
        return;
      case 'FIGHT05': case 'FIGHT06': {
        const id = step === 'FIGHT05' ? 'c05' : 'c06';
        this.enc = freshEnc(id);
        this.cpWant = id;                                    /* the pre-fight checkpoint, before anything spawns */
        return;
      }
      case 'FIND':
        out.push({ do: 'gary' });                            /* only now: the fight is over */
        return;
      case 'REUNION':
        if (!f.garyFound) { f.garyFound = true; this.committed.push('FOUND'); }
        out.push({ do: 'seq', name: 'reunion' });
        return;
      case 'TO_EXIT':
        this.cpWant = 'c06start';
        out.push({ do: 'say', cue: 'C06_G01' });             /* "I'll head up when it's clear." */
        return;
      case 'ASCENT':
        this.cpWant = 'ascent';
        out.push({ do: 'say', cue: 'C06_D01' });             /* "You know the way now." */
        return;
      case 'EPILOGUE':
        out.push({ do: 'epilogue' });
        return;
      case 'ENDING':
        out.push({ do: 'ending' });
        return;
      case 'RESULT':
        out.push({ do: 'result' });
        return;
    }
  },

  spawned(ids, out) {
    const E = this.enc;
    if (!E || E.state !== 'SPAWNING') { if (ids.length) out.push({ do: 'despawn', ids }); return; }
    const want = ENC[E.id].kinds.length;
    if (ids.length !== want || new Set(ids).size !== want) {
      /* a partial spawn is cleared away and tried again, never half-counted */
      if (ids.length) out.push({ do: 'despawn', ids });
      if (++E.tries < SPAWN_TRIES) out.push({ do: 'spawn', enc: E.id, kinds: ENC[E.id].kinds });
      else { E.state = 'FAILED'; this.error = 'M01_H17'; }
      return;
    }
    E.roster = ids.slice();
    E.state = 'ACTIVE';
    E.quietT = 0;
    for (const id of E.early) if (E.roster.indexOf(id) >= 0 && E.resolved.indexOf(id) < 0) E.resolved.push(id);
    E.early = [];
  },

  /* move on through everything that is already true — order-free, as P2 */
  settle(out) {
    const f = this.facts, n = this.now;
    /* something took a block out of the cap: the rest of it goes, once */
    if (n.broken) { n.broken = false; out.push({ do: 'crumble' }); }
    for (let guard = 0; guard < 12; guard++) {
      const was = this.step;
      if (this.step === 'ROUTE' && (f.platformReached || f.shaftReached || f.openingEverConfirmed)) this.go('OPEN', out);
      /* B is open only when Hanky is in AND the way out is clear in the same look */
      if (this.step === 'OPEN' && f.shaftReached && n.open) {
        f.opened = true;
        out.push({ do: 'say', cue: 'C05_D02' });
        this.go('DESCEND', out);
        this.cpWant = 'opened';
      }
      if (this.step === 'DESCEND' && n.deep) { f.chamberReached = true; this.go('FIGHT05', out); }
      if (this.fighting && !this.down) {
        const E = this.enc, want = ENC[E.id].kinds.length;
        if (E.state === 'ACTIVE' && E.roster.length === want && E.roster.every(id => E.resolved.indexOf(id) >= 0)) {
          E.state = 'CLEARED';
          f[ENC[E.id].fact] = true;
          this.go(ENC[E.id].next, out);
        }
      }
      /* Gary is there, and Hanky is next to him now: found */
      if (this.step === 'FIND' && f.garyShown && n.nearGary) this.go('REUNION', out);
      if (this.step === 'TO_EXIT' && n.junction) { f.exitReached = true; this.go('FIGHT06', out); }
      /* the way out: up top AND B clear now AND the exit fight over AND Gary found */
      if (C06_STEPS.indexOf(this.step) >= 0 && !this.down && n.surface && n.open && f.exitCleared && f.garyFound) {
        f.playerExit = true;
        this.go('EPILOGUE', out);
      }
      if (this.step === was) break;
    }
    if (this.cpWant && n.grounded && !this.down && PLAYING.indexOf(this.step) >= 0) {
      this.cpLabel = this.cpWant;
      this.cpWant = null;
      out.push({ do: 'checkpoint' });
    }
  },

  /* The session put the last checkpoint back: a new attempt and epoch, the
     facts and the step as they were when it was taken, and its fight (if it
     was taken before one) to come again. */
  restored() {
    this.attemptId++;
    this.epoch++;
    this.m.restores++;
    this.down = false; this.failed = false; this.confirm = null; this.error = '';
    this.now = freshNow();
    this.cpWant = null; this.cpLabel = null;
    this.enc = null;
    if (this.saved) {
      this.facts = JSON.parse(JSON.stringify(this.saved.facts));
      this.step = this.saved.step;
      if (this.fighting) this.enc = freshEnc(this.step === 'FIGHT05' ? 'c05' : 'c06');
    }
    this.stepT = 0;
    return [];
  },

  /* time passes: only while playing */
  tick(dt) {
    const out = [], m = this.m, E = this.enc;
    m.t += dt;
    m.steps[this.step] = (m.steps[this.step] || 0) + dt;
    this.stepT += dt;
    if (this.fighting && E && !this.failed) {
      /* the fight starts only once its own checkpoint holds */
      if (E.state === 'IDLE' && this.saved && this.saved.label === E.id && !this.confirm) {
        E.delay -= dt;
        if (E.delay <= 0) { E.state = 'SPAWNING'; out.push({ do: 'spawn', enc: E.id, kinds: ENC[E.id].kinds }); }
      }
      if (E.state === 'ACTIVE') { E.quietT += dt; E.t += dt; m.fight[E.id] += dt; }
    }
    return out;
  },

  /* what the screen should say and offer: one goal, one hint, the buttons
     that work, a question if one is open, and what to mark in the world */
  view() {
    const f = this.facts, n = this.now, E = this.enc, t = this.touch;
    const v = { obj: '', objArgs: null, hint: '', note: '', buttons: [], modal: null, mark: '', left: 0 };
    switch (this.step) {
      case 'ROUTE':
        v.obj = 'C04_H02'; v.mark = 'cap';
        v.hint = this.stepT > ROUTE_HELP ? 'C04_H05' : f.doubleJumpSeen ? '' : (t ? 'C04_H04' : 'C04_H03');
        break;
      case 'OPEN':
        if (n.open && !f.shaftReached) v.obj = 'C05_H07';
        else { v.obj = 'C05_H01'; v.hint = 'C05_H02'; v.mark = 'cap'; }
        break;
      case 'DESCEND': v.obj = 'C05_H03'; break;
      case 'FIGHT05': case 'FIGHT06':
        v.obj = this.step === 'FIGHT05' ? 'C05_H04' : 'C06_H02';
        if (E && E.state === 'ACTIVE') v.left = E.roster.length - E.resolved.length;
        if (E && (E.lost || E.quietT > ENC_STALL)) v.hint = 'M01_H13';
        break;
      case 'FIND': v.obj = 'C05_H05'; if (f.garyShown) v.mark = 'gary'; break;
      case 'TO_EXIT':
        if (n.open || !n.seen) v.obj = 'C06_H01';
        else { v.obj = 'C06_H08'; v.mark = 'blockers'; }
        break;
      case 'ASCENT':
        if (n.open || !n.seen) { v.obj = 'C06_H03'; v.hint = 'C06_H04'; }
        else { v.obj = 'C06_H08'; v.mark = 'blockers'; }
        break;
      case 'REUNION': case 'ENDING':
        v.buttons.push({ id: 'next', cue: 'M01_H01' });    /* SKIP DIALOGUE: never held up by the lines */
        break;
    }
    if (this.error) v.hint = this.error;
    if (PLAYING.indexOf(this.step) >= 0 && !this.failed) {
      if (this.saved) v.buttons.push({ id: 'restart', cue: 'M00_H09' });
      if (C06_STEPS.indexOf(this.step) >= 0) v.buttons.push({ id: 'reset', label: PROTO.resetBtn });
      v.buttons.push({ id: 'controls', cue: 'M00_H06' });
    }
    if (this.confirm === 'restart')
      v.modal = { text: 'M00_H10', buttons: [{ id: 'yes', cue: 'M00_H09', primary: true }, { id: 'back', label: Story.EXTRA.BACK }] };
    else if (this.confirm === 'reset')
      v.modal = { note: PROTO.resetAsk, buttons: [{ id: 'yes', label: PROTO.resetBtn, primary: true }, { id: 'back', label: Story.EXTRA.BACK }] };
    else if (this.failed)
      v.modal = { title: 'M00_H11', buttons: [{ id: 'retry', cue: 'M00_H12', primary: true }, { id: 'menu', cue: 'M00_H14' }] };
    else if (this.step === 'BREAK')
      v.modal = { title: 'C05_H06', text: 'M01_H10', note: PROTO.reset,
                  buttons: [{ id: 'continue', cue: 'M00_H13', primary: true }, { id: 'menu', cue: 'M00_H14' }] };
    else if ((this.step === 'EPILOGUE' || this.step === 'LOAD06') && this.error)
      v.modal = { text: 'M01_H17', buttons: [{ id: this.step === 'EPILOGUE' ? 'epiRetry' : 'reload', cue: 'M00_H12', primary: true }, { id: 'menu', cue: 'M00_H14' }] };
    return v;
  }
};

/* the numbers gate P3 is judged on, as lines for the result */
function summary(r) {
  const m = r.m, s = k => (m.steps[k] || 0).toFixed(0) + ' s';
  const lines = [];
  if (r.from === 'c05')
    lines.push('C05: up to B ' + s('ROUTE') + ' · opened ' + s('OPEN') + ' · down ' + s('DESCEND') +
               ' · fight ' + m.fight.c05.toFixed(0) + ' s (' + m.ko.c05 + ' KO) · to Gary ' + s('FIND'));
  lines.push('C06 ' + (m.c06 ? m.c06.mode : r.mode) + ': to the exit ' + s('TO_EXIT') + ' · fight ' + m.fight.c06.toFixed(0) + ' s (' + m.ko.c06 + ' KO) · out ' + s('ASCENT') +
             (m.c06 ? ' · began with ' + Math.round(m.c06.hp) + ' health, ' + m.c06.inv + ' blocks' : ''));
  lines.push('Restarts ' + m.restores + ' · section resets ' + m.resets + ' · ' + m.jumps + ' jumps, ' + m.doubles + ' double · ' + m.built + ' built · ' + m.digs + ' dug');
  return lines;
}

/* ---------------- the world's side ---------------- */

/* standing room at (x, y, z) for something h high: solid under, air in it */
function roomAt(S, w, x, y, z, h) {
  const bx = Math.floor(x), bz = Math.floor(z);
  if (!S.solidAt(w, bx, y - 1, bz)) return false;
  for (let k = 0; k < Math.ceil(h || S.PH); k++) if (S.solidAt(w, bx, y + k, bz)) return false;
  return true;
}

function setUp(p, x, y, z, yaw) {
  p.x = x; p.y = y; p.z = z; p.vx = p.vy = p.vz = 0;
  if (yaw != null) p.yaw = yaw;
  p.teleport = (p.teleport || 0) + 1;
}
/* Gary or Tready: a player, never a bot, never hurt, never anyone's target */
function actor(S, w, id) {
  let p = S.getPlayer(w, id);
  if (!p) {
    p = id === GARY ? S.addPlayer(w, { id, name: 'GARY', color: 'dummy' })
                    : S.addPlayer(w, { id, name: 'TREADY', color: 'blue' });
    if (id === TREADY) p.skin = 'crown';
  }
  p.protT = Infinity; p.untargetable = true; p.hp = S.HP_MAX; p.downT = 0; p.stun = 0;
  return p;
}
const face = (p, q) => { p.yaw = Math.atan2(q.x - p.x, q.z - p.z); };

/* Gary at his anchor, or as near it as is safe: in the niche or the
   chamber, on its floor, with room, not on top of Hanky, no enemy close */
function garySpot(S, w, L) {
  const a = L.anchor, h = S.getPlayer(w, HANKY), y = a.stand;
  for (let r = 0; r <= 3; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
    const x = a.x + dx, z = a.z + dz, p = { x, y, z };
    if (!within(NICHE, p) && !within(DEEP, p)) continue;
    if (!roomAt(S, w, x, y, z)) continue;
    if (h && Math.hypot(h.x - x, h.z - z) < 1.2 && Math.abs(h.y - y) < 2) continue;
    if (w.enemies.some(e => !e.dead && Math.hypot(e.x - x, e.z - z) < 6)) continue;
    return { x, y, z };
  }
  return null;
}

/* the fight's enemies, each on a spot with room for it, in order */
function spawnAt(S, w, L, id, kinds) {
  const spots = L.spawns[id].slice(), ids = [];
  for (const kind of kinds) {
    let k = spots.findIndex(([x, y, z]) => roomAt(S, w, x, y, z, S.ENEMY[kind].h));
    if (k < 0) break;
    const [x, y, z] = spots.splice(k, 1)[0];
    const e = S.makeEnemy(w, kind, x, y, z);
    w.enemies.push(e);
    w.fx.push(['spawn', x, y, z]);
    ids.push(e.id);
  }
  return ids;
}

/* the authored blocks back in, and nothing left over from before */
function author(S, w, open) {
  w.vox.set(voxels(S, { open }));
  w.dirty.fill(1);
  w.bdmg.clear(); w.edits.length = 0;
  w.enemies = []; w.bullets = []; w.items = []; w.fx.length = 0; if (w.log) w.log.length = 0;
}

function snapshot(S, w) {
  const h = S.getPlayer(w, HANKY), g = S.getPlayer(w, GARY);
  return {
    vox: w.vox.slice(), items: w.items.map(i => Object.assign({}, i)),
    h: { x: h.x, y: h.y, z: h.z, yaw: h.yaw, inv: h.inv, gun: h.gun, ammo: h.ammo },
    g: g ? { x: g.x, y: g.y, z: g.z, yaw: g.yaw } : null
  };
}
function restoreSnap(S, w, snap) {
  w.vox.set(snap.vox);
  w.dirty.fill(1);
  w.bdmg.clear(); w.edits.length = 0;
  w.enemies = []; w.bullets = []; w.fx.length = 0; if (w.log) w.log.length = 0;
  w.items = snap.items.map(i => Object.assign({}, i));
  const h = S.getPlayer(w, HANKY);
  setUp(h, snap.h.x, snap.h.y, snap.h.z, snap.h.yaw);
  h.inv = snap.h.inv; h.gun = snap.h.gun; h.ammo = snap.h.ammo;
  /* a retry starts at full health: the trial's rule, and no way to be stuck low */
  h.hp = S.HP_MAX; h.downT = 0; h.protT = S.PROTECT; h.stun = 0; h.grab = 0; h.fireCd = h.slamCd = 0; h.pf = h.ps = false;
  if (snap.g) { const g = actor(S, w, GARY); setUp(g, snap.g.x, snap.g.y, snap.g.z, snap.g.yaw); }
  else S.removePlayer(w, GARY);
}

/* Chapter 06 begins. Reset: its own section, authored — B open, Gary at
   his anchor, Hanky next to him with the chapter's loadout. Live: the world
   as it is, Hanky as he is, nothing topped up. */
function load06(S, w, L, mode) {
  const h = S.getPlayer(w, HANKY);
  if (mode === 'live') {
    if (S.getPlayer(w, GARY)) return true;
    const s = garySpot(S, w, L);
    if (!s) return false;
    const g = actor(S, w, GARY);
    setUp(g, s.x, s.y, s.z);
    return true;
  }
  author(S, w, true);
  S.removePlayer(w, TREADY);
  setUp(h, L.c06.x, L.c06.stand, L.c06.z, Math.PI / 2);
  h.inv = Story.C01.stock; h.hp = S.HP_MAX; h.gun = ''; h.ammo = 0;
  h.downT = 0; h.protT = S.PROTECT; h.stun = 0; h.grab = 0; h.fireCd = h.slamCd = 0; h.pf = h.ps = false;
  const g = actor(S, w, GARY), s = garySpot(S, w, L);
  if (!s) { S.removePlayer(w, GARY); return false; }
  setUp(g, s.x, s.y, s.z);
  face(g, h);
  return roomAt(S, w, h.x, h.y, h.z);
}

/* "A little later...": the three of them on the plateau by the old
   entrance, a quiet world with B open as authored. Every anchor is checked
   before anything counts; `fault` puts a block where Gary should stand, so
   a test can see a failed load being retried. */
function stageEpilogue(S, w, L, fault) {
  author(S, w, true);
  const A = L.epi, h = S.getPlayer(w, HANKY), g = actor(S, w, GARY), t = actor(S, w, TREADY);
  if (fault) S.setVoxel(w, Math.floor(A.gary.x), A.gary.stand, Math.floor(A.gary.z), MAT.PILLAR, true);
  setUp(h, A.hanky.x, A.hanky.stand, A.hanky.z);
  setUp(g, A.gary.x, A.gary.stand, A.gary.z);
  setUp(t, A.tready.x, A.tready.stand, A.tready.z);
  h.downT = 0; h.hp = S.HP_MAX; h.protT = Infinity; h.stun = 0; h.grab = 0;
  face(h, g); face(g, h); face(t, h);
  return [[h, A.hanky], [g, A.gary], [t, A.tready]].every(([p, a]) =>
    !!p && p.x === a.x && p.z === a.z && roomAt(S, w, a.x, a.stand, a.z) && !over(L.foot, p));
}

/* The runner's effects, carried out on a world: the same code for the
   tests and for the browser. `hooks` is how the session hears about what
   it draws or says: say(cue), seq(name), banner(cue), shake(), down(),
   moved() (the world was swapped under the camera), ending(), result(). */
function Stage(S, w, L, run, hooks) {
  this.S = S; this.w = w; this.L = L; this.run = run;
  this.hooks = hooks || {};
  this.snap = null;
  this.faults = { epilogue: 0 };          /* tests: how many epilogue loads to fail */
}
Stage.prototype = {
  hook(name, a) { if (this.hooks[name]) this.hooks[name](a); },
  step() {
    this.apply(this.run.batch(observe(this.S, this.w, this.L, { hanky: HANKY, epoch: this.run.epoch })));
  },
  apply(effects) {
    const S = this.S, w = this.w, L = this.L, run = this.run;
    for (const f of effects) {
      const h = S.getPlayer(w, HANKY);
      switch (f.do) {
        case 'say': this.hook('say', f.cue); break;
        case 'seq': this.hook('seq', f.name); break;
        case 'banner': this.hook('banner', f.cue); break;
        case 'crumble': if (Shaft.crumble(S, w, L).length) this.hook('shake'); break;
        case 'holdDown': if (h) h.downT = Infinity; this.hook('down'); break;
        case 'checkpoint': {
          let ok = false;
          try { this.snap = snapshot(S, w); ok = this.snap.vox.length === w.vox.length; } catch (e) { this.snap = null; }
          this.apply(run.dispatch({ type: 'checkpoint', ok }));
          break;
        }
        case 'restore':
          if (this.snap) { restoreSnap(S, w, this.snap); this.hook('moved'); }
          else if (h) { h.downT = 0; h.hp = S.HP_MAX; h.protT = S.PROTECT; w.enemies = []; }   /* nothing to go back to: up where he is */
          this.apply(run.restored());
          break;
        case 'spawn': {
          const ids = spawnAt(S, w, L, f.enc, f.kinds);
          this.apply(run.dispatch({ type: 'spawned', ids }));
          break;
        }
        case 'despawn': w.enemies = w.enemies.filter(e => f.ids.indexOf(e.id) < 0); break;
        case 'gary': {
          const s = garySpot(S, w, L);
          if (s) { const g = actor(S, w, GARY); setUp(g, s.x, s.y, s.z); if (h) face(g, h); this.hook('gary', g); }
          this.apply(run.dispatch({ type: 'gary', ok: !!s }));
          break;
        }
        case 'load06': {
          const ok = load06(S, w, L, f.mode);
          if (f.mode !== 'live') { this.snap = null; this.hook('moved'); }
          this.hook('chapter', f.mode);
          this.apply(run.dispatch({ type: 'c06', ok, mode: f.mode, again: !!f.again, hp: h ? h.hp : 0, inv: h ? h.inv : 0 }));
          break;
        }
        case 'epilogue': {
          const fault = this.faults.epilogue > 0;
          if (fault) this.faults.epilogue--;
          const ok = stageEpilogue(S, w, L, fault);
          this.snap = null;
          this.hook('moved');
          this.apply(run.dispatch({ type: 'epilogue', ok }));
          break;
        }
        case 'ending': this.hook('ending'); break;
        case 'result': this.hook('result'); break;
      }
    }
  }
};

return { MAT, PROTO, MODES, HANKY, GARY, TREADY, ENC, level, voxels, build, inside, inDeep, inJunction, onSurface, atB, observe,
         Runner, summary, roomAt, garySpot, spawnAt, snapshot, restoreSnap, load06, stageEpilogue, Stage };
});
