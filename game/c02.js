/* HANKY — STORY. Chapter 02, "THE KING OF SOMEWHERE" (T09).

   The defence chapter (docs/story/HANKY-Masterbriefing.md §6, 02): a camp
   with Tready and Gary in it, a chest to dig up with a weapon in it, one
   attack to see off from one side, and then the plan — the government, and
   a second way out. Like story.js this is the thin layer and no more: the
   game does the moving, digging, building and fighting; this decides what
   the chapter wants next and whether it has been done. No DOM, no WebGL,
   no timers; it runs in Node too, which is how the tests drive it.

   - build(S)       the camp, authored block by block: a knoll to stand on,
                    an old ditch in front of it the attackers fall into,
                    open ground behind it to get away over, and one chest.
   - the chest      the sim's fixed loot (a w.chests entry with an id and an
                    item): it gives the scattergun, every time. Only that
                    chest, opened for real, with the gun really in hand,
                    counts; any other chest is just a chest.
   - Runner         CHEST → PREPARE → ATTACK → DONE. The attack is one
                    encounter with a known roster, as in chapter 01; a
                    checkpoint is taken at every START ATTACK, and a retry
                    goes back to preparing with the camp as it stood.
   - the plan       the facts the next chapters stand on (exitPlanKnown,
                    oldOpeningKnown) are set when the attack is beaten, not
                    when somebody has finished saying them. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./story.js'));
  else root.C02 = factory(root.Story);
})(typeof self !== 'undefined' ? self : this, function (Story) {
'use strict';

const HANKY = 1, GARY = 2, TREADY = 3;

/* ---------------- the camp ---------------- */

/* Open ground at Y40. The camp is on a knoll two up, with a step of one
   round its back and sides, so it is a walk up from behind and a jump up
   from the front. Six blocks in front of it an old ditch, three deep: a
   walker that drops in cannot jump out, and sits there until it digs —
   which is the defence the level shows before anybody builds one. Behind
   the knoll the ground is open all the way back: a way out, with or
   without a wall. They come from the far side, over open ground. */
const L = {
  id: 'C02',
  ground: 40,
  knoll: { x0: 54, x1: 74, z0: 50, z1: 66, top: 42 },
  apron: { x0: 52, x1: 76, z0: 48, z1: 66, top: 41 },        /* the step up round its back and sides */
  ditch: { x0: 46, x1: 82, z0: 72, z1: 74, top: 37 },        /* the floor of it: three under the ground */
  camp:  { x: 64, z: 58, r: 12 },                            /* close enough to be in the camp */
  hanky:  { x: 64.5, z: 47.5 },
  tready: { x: 61.5, z: 56.5 },
  gary:   { x: 67.5, z: 56.5 },  // regroup and comparison
  scout:  { x: 56.5, z: 62.5 },  // west of the patch, beyond the dig line
  /* two blocks of earth over it, under a patch of loose dirt */
  chest:  { id: 'C02_CHEST', x: 58, y: 39, z: 61, item: 'scatter' },
  spawns: [[58.5, 108.5], [62.5, 110.5], [66.5, 110.5], [70.5, 108.5]],
  encounter: { kind: 'walker', n: 4 },
  stock: 30
};
const MOUNDS = [
  { x: 20, z: 40, r: 18, h: 7 }, { x: 108, z: 44, r: 18, h: 6 }, { x: 64, z: 10, r: 16, h: 5 },
  { x: 16, z: 100, r: 16, h: 6 }, { x: 112, z: 96, r: 16, h: 5 }, { x: 18, z: 4, r: 14, h: 4 }
];
const inBox = Story.inBox;

/* the first air above the ground in each column */
// Story 3.2. The level supplies the approach. Combat still uses ordinary voxels.
function top(S, x, z, original = false) {
  if (!original) {
    if (x === 66 && inBox(L.ditch, x, z)) return L.ground;
    if (z === 67 && x >= 64 && x <= 66) return L.ground + 1;
  }
  if (inBox(L.knoll, x, z)) return L.knoll.top;
  if (inBox(L.apron, x, z)) return L.apron.top;
  if (inBox(L.ditch, x, z)) return L.ditch.top;
  let h = 0;
  for (const b of MOUNDS) {
    const d = Math.hypot(x - b.x, z - b.z) / b.r;
    if (d < 1) h += b.h * (1 - d * d) * (1 - d * d);
  }
  return S.SURFACE + Math.round(h);
}

function build(S, original = false) {
  const vox = new Uint8Array(S.SX * S.SY * S.SZ);
  const SOIL = 1, DIRT = 2, STONE = 3, DEEP = 4, ROCK = 5;
  for (let z = 0; z < S.SZ; z++) for (let x = 0; x < S.SX; x++) {
    const t = top(S, x, z, original);
    for (let y = 0; y < t; y++)
      vox[S.idx(x, y, z)] = y < S.BEDROCK ? ROCK : y >= t - 1 ? SOIL : y >= t - 4 ? DIRT : y >= 18 ? STONE : DEEP;
  }
  // Exposed dirt gives the crossing a continuous, diggable surface.
  if (!original) for (let z = 64; z <= L.ditch.z1; z++)
    vox[S.idx(66, top(S, 66, z) - 1, z)] = DIRT;
  /* loose dirt over the chest, so it can be found by looking */
  const c = L.chest, t = top(S, c.x, c.z);
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) vox[S.idx(c.x + dx, t - 1, c.z + dz)] = DIRT;
  vox[S.idx(c.x, c.y, c.z)] = S.CHEST;
  /* given the blocks, the sim buries nothing else: this one chest, no moles */
  const w = S.createWorld({ mode: 'story', seed: 2, vox });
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

/* where somebody can stand near an anchor: on the ground as it is now, at
   about the height the camp was built at, with room over it */
function spotNear(S, w, a, avoid) {
  for (let r = 0; r <= 4; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
    const x = Math.floor(a.x) + dx, z = Math.floor(a.z) + dz, y = S.topAt(w, x, z) + 1;
    if (Math.abs(y - L.knoll.top) > 2 || S.solidAt(w, x, y, z) || S.solidAt(w, x, y + 1, z)) continue;
    if ((avoid || []).some(p => p && Math.hypot(p.x - (x + 0.5), p.z - (z + 0.5)) < 1.4 && Math.abs(p.y - y) < 2)) continue;
    return { x: x + 0.5, y, z: z + 0.5 };
  }
  return null;
}

/* ---------------- what happened, as the runner's events ---------------- */

const itemOf = (S, i) => i < S.GUNS.length ? S.GUNS[i] : S.SKINS[i - S.GUNS.length] || '';

/* One sim step's story log, read and emptied. A chest is reported with its
   id and what came out, and with whether Hanky really has it in hand now. */
function observe(S, w, o) {
  const ev = [], ep = o.epoch, H = HANKY;
  let offensive = false;
  const h = S.getPlayer(w, H);
  for (const e of w.log) {
    switch (e[0]) {
      case 'ko': if (e[1] === H) ev.push({ type: 'ko', who: 'hanky', epoch: ep }); break;
      case 'hit': if (e[2] === H) offensive = true; break;
      case 'ek': ev.push({ type: 'resolved', id: e[1], epoch: ep }); if (e[2] === H) offensive = true; break;
      case 'elost': ev.push({ type: 'lost', id: e[1], epoch: ep }); break;
      case 'loot':
        if (e[1] === H) {
          const item = itemOf(S, e[3]);
          ev.push({ type: 'loot', chest: e[2], item, held: !!h && h.gun === item && h.ammo > 0, epoch: ep });
        }
        break;
      case 'empty': if (e[1] === H) ev.push({ type: 'empty', epoch: ep }); break;
    }
  }
  w.log.length = 0;
  for (const e of w.fx) if (e[0] === 'eh' && e[5] === H) offensive = true;
  const inCamp = !!h && !(h.downT > 0) && Math.hypot(h.x - L.camp.x, h.z - L.camp.z) < L.camp.r;
  if (inCamp !== !!o.wasInCamp) ev.push({ type: 'camp', v: inCamp, epoch: ep });
  return { ev, offensive, inCamp };
}

/* ---------------- the chapter ---------------- */

const ORDER = ['CHEST', 'PREPARE', 'ATTACK', 'DONE'];
const ENC_STALL = 40;
const SPAWN_TRIES = 2;
const NOTE = 3.5;             /* seconds a note (special ammo, blocks) stands in for the hint */

function freshFacts() {
  return {
    chestOpened: false, weaponGranted: false, specialSpent: false,
    readyPressed: false, checkpoint: false, defenceComplete: false, crowned: false,
    exitPlanKnown: false, oldOpeningKnown: false, chapterComplete: false, built: 0
  };
}
const freshEnc = () => ({ state: 'IDLE', roster: [], resolved: [], early: [], tries: 0, lost: false, quietT: 0 });

/* opt: { touch, runId, receipts: Set of cue ids the campaign has already
   delivered (Progress), for the lines said once per campaign } */
function Runner(opt) {
  opt = opt || {};
  this.chapterId = 'C02';
  this.runId = opt.runId || 1;
  this.attemptId = 1;
  this.epoch = 1;
  this.touch = !!opt.touch;
  this.receipts = opt.receipts || new Set();
  this.facts = freshFacts();
  this.step = 'CHEST';
  this.confirm = null;
  this.enc = freshEnc();
  this.down = false; this.failed = false; this.error = '';
  this.stepT = 0; this.idleT = 0; this.buildSlotT = 0; this.noteT = 0; this.note = '';
  this.inCamp = false;
  this.actors = { gary: true, tready: true };   /* who is standing in the camp now */
  this.committed = [];
  this.stale = 0;
  this.started = false;
  this.saved = null;
  this.cued = new Set();        /* exchanges asked for in this chapter run; a retry keeps them */
  this.t = 0;
}

Runner.prototype = {
  get safe() { return this.step === 'CHEST' || this.step === 'PREPARE'; },

  /* the camp is up, Tready and Gary are in it, Hanky can move: the plan,
     and the chest (C02_H01 is the goal from the first frame) */
  start() {
    if (this.started) return [];
    this.started = true;
    const out = [];
    this.cue(out, 'K1');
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
      case 'K1': return this.safe && A.gary && A.tready;                 /* safe camp, before the attack */
      case 'W1': return this.step === 'PREPARE' && f.weaponGranted;      /* the real gun; no fight coming yet */
      case 'chest_question': return this.step === 'PREPARE' && A.gary;
      case 'C01_N13': return this.safe;
      case 'C02_N04': return this.step === 'DONE';
      case 'K2': return this.step === 'DONE' && f.crowned && A.tready;
      case 'K3': return this.step === 'DONE' && A.gary && A.tready;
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
    this.idleT = 0;
    return true;
  },
  say(id) { this.note = id; this.noteT = NOTE; },

  handle(e, out) {
    const f = this.facts;
    switch (e.type) {
      case 'loot':
        /* only the designated chest, and only once; anything else in the
           ground is a chest, and nothing more */
        if (e.chest !== L.chest.id || this.step !== 'CHEST' || !this.fact('chestOpened')) return;
        if (e.item === L.chest.item && e.held) {
          this.fact('weaponGranted');
          this.say('C02_H02');
          this.cue(out, 'W1');
        } else this.error = 'M01_H17';      /* it gave something else: the scene is broken, and says so */
        this.go('PREPARE');
        return;
      case 'empty':                          /* the special ammo is gone, and the pea-shooter is back */
        if (f.weaponGranted && this.fact('specialSpent')) this.say('C02_H03');
        return;
      case 'ko':
        if (e.who === 'hanky' && this.step === 'ATTACK' && !this.down) {
          this.down = true;
          this.failed = true;
          if (this.enc.state === 'ACTIVE' || this.enc.state === 'SPAWNING') this.enc.state = 'FAILED';
          out.push({ do: 'holdDown' });
        }
        return;
      case 'camp':
        this.inCamp = !!e.v;
        return;
      case 'build':
        if (e.ok && e.piece === 'stairs' && this.safe && !this.receipts.has('C01_N13')) this.cue(out, 'C01_N13');
        if (e.ok) { f.built++; this.idleT = 0; }
        else if (e.reason === 'material') this.say('M01_H05');
        else if (e.reason === 'obstructed') this.say('M01_H06');
        return;
      case 'ui':
        this.command(e.cmd, out);
        return;
      case 'checkpoint':                     /* the session's answer to { do: 'checkpoint' } */
        if (e.ok) {
          this.fact('checkpoint');
          this.saved = JSON.parse(JSON.stringify(this.facts));
          this.saved.readyPressed = false;   /* a retry is back to preparing, START ATTACK again */
          this.enc = freshEnc();
          this.enc.state = 'SPAWNING';
          out.push({ do: 'spawn', kind: L.encounter.kind, n: L.encounter.n });
        } else {
          f.readyPressed = false;
          this.error = 'M01_H17';
          out.push({ do: 'regroup' });       /* nobody stays away for an attack that is not coming */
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
        this.enc.quietT = 0;
        return;
      case 'lost':
        if (this.enc.state === 'ACTIVE' && this.enc.roster.indexOf(e.id) >= 0 && this.enc.resolved.indexOf(e.id) < 0)
          this.enc.lost = true;
        return;
      case 'regrouped':                      /* the session's answer to { do: 'regroup' }: who is back, crowned or not */
        this.actors = { gary: !!e.gary, tready: !!e.tready };
        if (this.step === 'DONE') {
          if (e.crown && e.tready) this.fact('crowned');
          this.cue(out, 'K2');
          this.cue(out, 'K3');
        }
        return;
      case 'withdrew':
        this.actors = { gary: false, tready: false };
        return;
    }
  },

  command(cmd, out) {
    switch (cmd) {
      case 'attack':
        /* once: Tready and Gary take cover, Hanky is mended, the checkpoint
           is taken — and only when it holds do they come */
        if (this.step !== 'PREPARE' || this.facts.readyPressed || this.failed) return;
        this.facts.readyPressed = true;
        this.error = '';
        out.push({ do: 'hush' }, { do: 'withdraw' }, { do: 'heal' }, { do: 'checkpoint' });
        return;
      case 'restart':
        if (this.facts.checkpoint && !this.confirm && this.step === 'ATTACK' && !this.failed) this.confirm = 'restart';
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
    }
  },

  /* the checkpoint is back: a new attempt, a new epoch, the facts as they
     stood, and preparing again with START ATTACK */
  restored() {
    this.attemptId++;
    this.epoch++;
    this.facts = JSON.parse(JSON.stringify(this.saved));
    this.enc = freshEnc();
    this.down = false; this.failed = false; this.confirm = null; this.error = '';
    this.step = 'PREPARE';
    this.stepT = 0; this.idleT = 0; this.buildSlotT = 0; this.noteT = 0;
  },

  spawned(ids, out) {
    const E = this.enc, want = L.encounter.n;
    if (E.state !== 'SPAWNING') { if (ids.length) out.push({ do: 'despawn', ids }); return; }
    if (ids.length !== want || new Set(ids).size !== want) {
      if (ids.length) out.push({ do: 'despawn', ids });
      if (++E.tries < SPAWN_TRIES) out.push({ do: 'spawn', kind: L.encounter.kind, n: want });
      else { E.state = 'FAILED'; this.error = 'M01_H17'; this.facts.readyPressed = false; out.push({ do: 'regroup' }); }
      return;
    }
    E.roster = ids.slice();
    E.state = 'ACTIVE';
    E.quietT = 0;
    for (const id of E.early) if (E.roster.indexOf(id) >= 0 && E.resolved.indexOf(id) < 0) E.resolved.push(id);
    E.early = [];
    this.go('ATTACK');
  },

  go(step) {
    if (this.step === step) return;
    this.committed.push(this.step);
    this.step = step;
    this.stepT = 0; this.idleT = 0; this.buildSlotT = 0;
  },

  /* The attack is judged after the whole batch: a knockout in the same
     step as the last kill is a retry, never a win. When it is beaten the
     chapter is done, there and then — the plan is known from here on,
     whatever is said about it after. */
  settle(out) {
    const E = this.enc, f = this.facts;
    if (this.step === 'ATTACK' && E.state === 'ACTIVE' && !this.down &&
        E.roster.length === L.encounter.n && E.roster.every(id => E.resolved.indexOf(id) >= 0)) {
      E.state = 'CLEARED';
      f.defenceComplete = true;
      f.exitPlanKnown = true;
      f.oldOpeningKnown = true;
      f.chapterComplete = true;
      this.go('DONE');
      out.push({ do: 'complete' });
      this.cue(out, 'C02_N04');
      out.push({ do: 'regroup' });
    }
  },

  /* env: { buildSlot, offensive, quiet: nothing being said or waiting } */
  tick(dt, env) {
    env = env || {};
    const out = [];
    this.t += dt;
    this.stepT += dt; this.idleT += dt;
    if (this.noteT > 0) this.noteT -= dt;
    this.buildSlotT = this.step === 'ATTACK' && env.buildSlot ? this.buildSlotT + dt : 0;
    if (env.offensive) this.buildSlotT = 0;
    if (this.step === 'ATTACK' && this.enc.state === 'ACTIVE') this.enc.quietT += dt;
    /* after the chest, once it is quiet: Gary's question, with Gary there
       and Hanky back in the camp */
    if (this.step === 'PREPARE' && this.facts.chestOpened && this.inCamp && this.actors.gary && env.quiet)
      this.cue(out, 'chest_question');
    return out;
  },

  /* one goal, one hint, the buttons that work, a question if one is open */
  view() {
    const t = this.touch, f = this.facts, v = { obj: '', hint: '', buttons: [], modal: null, mark: '' };
    if (this.step === 'CHEST') { v.obj = 'C02_H01'; v.hint = t ? 'C01_H15' : 'C01_H14'; v.mark = 'chest'; }
    else if (this.step === 'PREPARE') {
      v.obj = 'C02_H04'; v.hint = 'C02_H05';
      v.buttons.push({ id: 'attack', cue: 'C02_H06', primary: true });
    } else if (this.step === 'ATTACK') {
      v.obj = 'C02_H07';
      v.left = this.enc.roster.length - this.enc.resolved.length;
      if (this.enc.lost || this.enc.quietT > ENC_STALL) v.hint = 'M01_H13';
      if (this.buildSlotT >= 6) v.hint = 'C01_H26';
    }
    if (this.noteT > 0 && this.step !== 'DONE') v.hint = this.note;
    if (this.error) v.hint = this.error;
    if (this.step === 'ATTACK' && f.checkpoint && !this.failed) v.buttons.push({ id: 'restart', cue: 'M00_H09' });
    if (this.step !== 'DONE') v.buttons.push({ id: 'controls', cue: 'M00_H06' });
    if (this.confirm === 'restart') v.modal = { text: 'M00_H10', buttons: [{ id: 'yes', cue: 'M00_H09', primary: true }, { id: 'back', label: Story.EXTRA.BACK }] };
    else if (this.failed) v.modal = { title: 'M00_H11', buttons: [{ id: 'retry', cue: 'M00_H12', primary: true }, { id: 'menu', cue: 'M00_H14' }] };
    return v;
  }
};

/* what the session hands the presenter for an exchange the runner asked for */
function talk(run, f) {
  return { guard: () => run.cueOk(f.name) };
}

/* ---------------- the world side ---------------- */

/* What the runner asks of the world, carried out on it — the same code in
   the browser (c02play.js) and in the Node tests. What is shown or said is
   the session's: hooks.say(cue), seq(name), hush(), puff(player, gold),
   restored(), complete(). */
function Stage(S, w, run, hooks, options = {}) {
  this.scouting = !options.oldGary;
  this.S = S; this.w = w; this.run = run; this.hooks = hooks || {};
  this.snap = null;
  this.wasInCamp = false;
  this.offensive = false;
}
Stage.prototype = {
  get hanky() { return this.S.getPlayer(this.w, HANKY); },
  get gary() { return this.S.getPlayer(this.w, GARY); },
  get tready() { return this.S.getPlayer(this.w, TREADY); },
  hook(name, a, b) { if (this.hooks[name]) this.hooks[name](a, b); },

  /* the camp as the chapter opens: Hanky, and the two of them in it */
  setUp() {
    const S = this.S, w = this.w;
    let h = this.hanky;
    if (!h) h = S.addPlayer(w, { id: HANKY, name: 'HANKY', color: 'red', home: { x: L.hanky.x, z: L.hanky.z } });
    this.place(h, L.hanky.x, L.hanky.z);
    h.yaw = 0; h.inv = L.stock; h.gun = ''; h.ammo = 0; h.hp = S.HP_MAX;
    for (const [id, a] of [[TREADY, L.tready], [GARY, this.scouting ? L.scout : L.gary]]) {
      const p = actor(S, w, id);
      this.place(p, a.x, a.z);
      p.yaw = Math.PI;                           /* looking back at Hanky */
    }
    this.lookAtCamp(0);
    return h;
  },
  // Turn toward the find, then glance back at Hanky. Only the real, unopened
  // marked chest can draw Gary's attention. No delayed action survives pickup.
  lookAtCamp(dt) {
    const h = this.hanky, g = this.gary, t = this.tready;
    if (!h) return;
    if (t) t.yaw = Math.atan2(h.x - t.x, h.z - t.z);
    if (!g) return;
    const c = L.chest;
    const searching = this.scouting && this.run.step === 'CHEST' &&
      this.S.voxAt(this.w, c.x, c.y, c.z) === this.S.CHEST &&
      this.w.chests.some(q => q.id === c.id && q.x === c.x && q.y === c.y && q.z === c.z);
    const look = searching && this.run.stepT % 4.4 >= 1.1;
    const yaw = look ? Math.atan2(c.x + .5 - g.x, c.z + .5 - g.z)
                     : Math.atan2(h.x - g.x, h.z - g.z);
    const delta = yaw - g.yaw;
    g.yaw = searching && dt > 0
      ? g.yaw + Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-9 * dt))
      : yaw;
  },
  place(p, x, z, y) {
    p.x = x; p.z = z; p.y = y != null ? y : Story.groundAt(this.S, this.w, x, z);
    p.vx = p.vy = p.vz = 0;
    p.teleport = (p.teleport || 0) + 1;
  },

  /* one sim step's log, to the runner */
  step() {
    const o = observe(this.S, this.w, { epoch: this.run.epoch, wasInCamp: this.wasInCamp });
    this.wasInCamp = o.inCamp;
    if (o.offensive) this.offensive = true;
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
        case 'withdraw':                             /* they take cover: out of the arena, as Gary did in chapter 01 */
          for (const id of [TREADY, GARY]) {
            const p = S.getPlayer(w, id);
            if (p) { this.hook('puff', p); S.removePlayer(w, id); }
          }
          this.apply(run.dispatch({ type: 'withdrew' }));
          break;
        case 'heal':
          if (h) h.hp = S.HP_MAX;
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
          for (let i = 0; i < f.n && i < L.spawns.length; i++) {
            const [x, z] = L.spawns[i];
            const e = S.makeEnemy(w, f.kind, x, Story.groundAt(S, w, x, z), z);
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
        case 'regroup':
          this.regroup();
          break;
        case 'complete':
          this.hook('complete');
          break;
      }
    }
  },

  /* The checkpoint, put back as one piece: the ground as it was (the fort,
     the opened chest), Hanky where he stood with what he had in hand — the
     special gun and its shells as they were, no more — nobody else about. */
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
    this.run.restored();
    this.hook('restored');
  },

  /* Tready and Gary back in the camp, where there is room, near where they
     stood; after the attack, Tready with a crown on. Whoever cannot be
     placed is not there, and the runner is told so. */
  regroup() {
    const S = this.S, w = this.w, h = this.hanky, crown = this.run.step === 'DONE';
    const got = {};
    for (const [id, a] of [[TREADY, L.tready], [GARY, L.gary]]) {
      let p = S.getPlayer(w, id);
      const spot = spotNear(S, w, a, [h, id === GARY ? this.tready : null]);
      if (!spot) { if (p) S.removePlayer(w, id); got[id] = null; continue; }
      p = actor(S, w, id);
      this.place(p, spot.x, spot.z, spot.y);
      if (h) p.yaw = Math.atan2(h.x - p.x, h.z - p.z);
      if (id === TREADY && crown) p.skin = 'crown';
      this.hook('puff', p, id === TREADY && crown);
      got[id] = p;
    }
    const t = got[TREADY];
    this.apply(this.run.dispatch({ type: 'regrouped', gary: !!got[GARY], tready: !!t, crown: !!t && t.skin === 'crown' }));
  }
};

return { L, HANKY, GARY, TREADY, build, top, actor, spotNear, observe, Runner, Stage, talk, ORDER };
});
