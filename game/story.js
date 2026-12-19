/* HANKY — STORY. Chapter 01, "THE FIRST DAY": the trial.

   This is the thin layer the story package (docs/story/) asks for, and no
   more: the existing game does the moving, fighting, digging, building and
   drawing; this decides what the trial wants next and whether it has been
   done. No DOM, no WebGL, no timers of its own — like the sim it runs in
   Node too, which is how the tests drive it.

   - buildC01(S)        the arena, authored block by block: no random
                        hazards, no chests, no moles, nothing under it.
   - Runner             the chapter as a small state machine. Facts are set
                        only from confirmed events (a real knockout by a real
                        shot, a block really dug), early actions count, and
                        everything is scoped by an epoch so nothing from
                        before a retry can land after it.
   - the encounter      IDLE → SPAWNING → ACTIVE → CLEARED / FAILED, with a
                        roster of the exact enemies it spawned. Only those,
                        beaten for real, clear it; a knockout in the same
                        step as the last kill is a retry, not a win.
   - Progress           which chapters are done, kept apart from everything
                        else in storage, and never fatal when storage is not.
   - handOff            after the trial, the same world as normal WAVES from
                        wave 2: the fort stays, the usual hazards come back.

   The runner returns effects ({ do: 'spawn' } and so on) and the session
   in storyplay.js carries them out against the world. Words come from
   cues.js by cue id; nothing here writes its own lines. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cues.js'));
  else root.Story = factory(root.Cues);
})(typeof self !== 'undefined' ? self : this, function (Cues) {
'use strict';

/* ---------------- switches ---------------- */

/* STORY itself, and the package's optional extras. The extras stay off
   until a playtest earns them; nothing in the trial needs one. */
const FEATURES = Object.assign({ story: true }, Cues.defaults);

/* What a cue says, with {placeholders} filled in. A missing id is a bug,
   and shows as one rather than as silence. */
function say(id, args) {
  const c = Cues.cues[id];
  if (!c) return '[' + id + ']';
  return args ? c.text.replace(/\{(\w+)\}/g, (m, k) => (k in args ? String(args[k]) : m)) : c.text;
}
/* the game's own words, outside the cue sheet; kept to the bare minimum.
   BACK cancels a confirmation, and the designer has kept it as it is
   (docs/story-plan.md, question 1 for the designer). The C06_RESET ones
   are the briefing's "explicit reset notice" (§6 06), which the sheet has
   no row for: chapter 06 starts from its own section, and says so. */
const EXTRA = {
  BACK: 'BACK', C02: 'THE KING OF SOMEWHERE', C03: 'A HOLE NEW WORLD', C04: 'UPPER MANAGEMENT', C05: 'THE WAY IN', C06: 'THE WAY OUT',
  C06_RESET: 'This chapter starts from its own section: B is open and Gary is waiting. Hanky has full health, 10 blocks and the pea-shooter. Changes made before it are not kept.',
  C06_RESET_BTN: 'RESET SECTION',
  C06_RESET_ASK: 'This loads the section again: B open, Gary waiting, full health, 10 blocks. Everything changed since is lost.'
};

/* The chapters, in order, with what the menu calls them: chapter 01's
   title is on the cue sheet (M00_H02); the later ones are only in the
   briefing's chapter list (§6), so their names are kept here, in EXTRA,
   until the sheet has them (docs/story-plan.md, T09). */
const CHAPTERS = [
  { id: 'C01', n: '01', title: () => say('M00_H02') },
  { id: 'C02', n: '02', title: () => EXTRA.C02 },
  { id: 'C03', n: '03', title: () => EXTRA.C03 },
  { id: 'C04', n: '04', title: () => EXTRA.C04 },
  { id: 'C05', n: '05', title: () => EXTRA.C05 },
  { id: 'C06', n: '06', title: () => EXTRA.C06 }
];

/* How long a line stays up: the package's starting value, max(1.6 s,
   words / 2.8), plus a beat for each stop inside it. */
function dwell(text) {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const stops = (text.replace(/[.?!]+\s*$/, '').match(/[.?!,;:·]/g) || []).length;
  return Math.max(1.6, words / 2.8) + stops * 0.25;
}

/* ---------------- the arena ---------------- */

/* A yard sunk three blocks into the ground to practise in, Gary eleven
   blocks ahead. On the far side a ledge two high: one jump onto it, and
   the open ground is a step up from there. A double jump clears any wall
   of the yard, and stairs or a dug step do too — any way up counts. The
   open ground is all of it at Y40; the first wave comes across it from the
   far side. Mounds and two pillars further out frame it. Every block is
   placed here, so the same arena comes back every time. */
const C01 = {
  id: 'C01',
  yard:     { x0: 54, x1: 74, z0: 34, z1: 57, top: 37 },     /* floor: the first air is at y 37 */
  ledge:    { x0: 54, x1: 74, z0: 58, z1: 60, top: 39 },     /* two up from the yard, one under the open ground */
  lip:      { x0: 63, x1: 65, y: 38, z: 58 },
  clearing: { x0: 46, x1: 82, z0: 61, z1: 92, top: 40 },     /* the open ground ahead, where the wave comes */
  hanky:  { x: 64.5, z: 41.5 },
  gary:   { x: 64.5, z: 52.5 },
  garyAfter: { x: 61.5, z: 66.5 },                           /* where he comes back to after the wave */
  spawns: [[58.5, 96.5], [62.5, 97.5], [66.5, 97.5], [70.5, 96.5]],
  encounter: { kind: 'walker', n: 4 },
  countdown: 10,
  stock: 30
};
const normalRoster = C01.spawns.map(([x, z]) => ({ kind: 'walker', x, z }));
const advancedRoster = [
  ...normalRoster,
  { kind: 'walker', x: 74.5, z: 94.5 },
  /* Keep the fast first pair in the forward lane at approximately the
     same travel distances. The wider, slower roster still fans out. */
  { kind: 'hopper', x: 56.5, z: 95.5 },
  { kind: 'hopper', x: 72.5, z: 98.5 },
  { kind: 'flyer', x: 55.5, z: 101.5 },
  { kind: 'brute', x: 69.5, z: 105.5 }
];

/* Terrain can change during preparation. Try adjacent positions if a fort
   or the player's current position makes an authored arrival unsafe. */
function spawnRoster(S, w, roster) {
  const ids = [];
  for (const { kind, x, z } of roster) {
    for (const offset of [0, -3, 3, -6, 6]) {
      const px = x + offset, y = groundAt(S, w, px, z) + (kind === 'flyer' ? 5 : 0);
      if (w.players.some(p => Math.hypot(p.x - px, p.z - z) < 3)) continue;
      const e = S.makeEnemy(w, kind, px, y, z);
      if (e.y + e.h >= S.SY || S.bodySolid(w, e) ||
          w.enemies.some(other => Math.hypot(other.x - px, other.z - z) < other.hw + e.hw)) continue;
      w.enemies.push(e);
      w.fx.push(['spawn', px, y, z]);
      ids.push(e.id);
      break;
    }
  }
  return ids;
}

const MOUNDS = [
  { x: 24, z: 60, r: 16, h: 7 }, { x: 104, z: 66, r: 16, h: 6 }, { x: 28, z: 108, r: 18, h: 8 },
  { x: 100, z: 110, r: 16, h: 7 }, { x: 64, z: 124, r: 16, h: 6 }, { x: 22, z: 20, r: 16, h: 5 },
  { x: 106, z: 20, r: 16, h: 6 }, { x: 64, z: 12, r: 14, h: 4 }
];
const PILLARS = [[42, 74], [85, 74]];

const inBox = (b, x, z) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1;

/* the first air above the ground in each column */
function c01Top(S, x, z) {
  const L = C01;
  if (inBox(L.yard, x, z)) return L.yard.top;
  if (inBox(L.ledge, x, z)) return L.ledge.top;
  let h = 0;
  for (const b of MOUNDS) {
    const d = Math.hypot(x - b.x, z - b.z) / b.r;
    if (d < 1) h += b.h * (1 - d * d) * (1 - d * d);
  }
  return S.SURFACE + Math.round(h);
}

function buildC01(S) {
  /* given the blocks, the sim buries nothing in them: no chests, no moles */
  const w = S.createWorld({ mode: 'story', seed: 1, vox: c01Vox(S) });
  w.log = [];
  w.shafts = null;            /* digging to the bedrock lets nothing out here */
  w.heartT = Infinity;        /* no hearts out of the sky; a beaten walker may still drop one */
  w.highs = [];
  return w;
}

/* the arena's blocks alone, as built: the world above starts from them, and
   the branch's scenes are built on top of a fresh copy */
function c01Vox(S) {
  const vox = new Uint8Array(S.SX * S.SY * S.SZ);
  const SOIL = 1, DIRT = 2, STONE = 3, DEEP = 4, ROCK = 5, PILLAR = 7;
  for (let z = 0; z < S.SZ; z++) for (let x = 0; x < S.SX; x++) {
    const t = c01Top(S, x, z);
    for (let y = 0; y < t; y++)
      vox[S.idx(x, y, z)] = y < S.BEDROCK ? ROCK : y >= t - 1 ? SOIL : y >= t - 4 ? DIRT : y >= 18 ? STONE : DEEP;
  }
  /* Expose a seam of dirt at the front edge. The player still cuts every step. */
  const lip = C01.lip;
  for (let x = lip.x0; x <= lip.x1; x++) vox[S.idx(x, lip.y, lip.z)] = DIRT;
  for (const [px, pz] of PILLARS) {
    const g = c01Top(S, px, pz);
    for (let y = g; y < g + 11; y++) for (let z = pz; z < pz + 2; z++) for (let x = px; x < px + 2; x++) vox[S.idx(x, y, z)] = PILLAR;
  }
  return vox;
}

/* out of the yard and standing on the open ground: up at Y40 (or higher,
   on something), not on the yard floor or the ledge */
const onOpenGround = p => !!p && p.onGround && p.y >= C01.clearing.top - 0.5;

/* where somebody stands on the ground in a column of the arena */
const groundAt = (S, w, x, z) => S.topAt(w, Math.floor(x), Math.floor(z)) + 1;

/* ---------------- after the trial: WAVES, right here ---------------- */

/* The trial is done and Hanky is standing: the same world carries on as
   solo WAVES from wave n (C01_H29). Nothing is rebuilt — the ground, the
   fort and the holes stay as they are. What the story held back comes back
   as WAVES has it, and nothing more: one wave scheduler (the sim's own;
   the story never ran one), chests and moles buried at the break, a shaft
   to the bedrock that can let something out. Everyone but Hanky leaves,
   and the story log goes. The wave before n counts as cleared, so its
   break, bonus and top-up come first, as they would have. */
function handOff(S, w, n, keepId) {
  w.mode = 'coop';
  w.log = null;
  w.shafts = [];
  w.players = w.players.filter(p => p.id === keepId);
  for (const p of w.players) p.home = null;
  w.enemies = w.enemies.filter(e => !e.dead);
  w.over = false; w.result = null;
  w.wave = Math.max(0, (n | 0) - 1);
  w.waveT = -1;                /* the sim books the cleared wave and starts the break */
  return w;
}

/* ---------------- what happened, as the runner's events ---------------- */

/* One sim step's story log, read and emptied. Only the registered Gary
   counts as Gary, and only Hanky's own shots and slams count as his. Where
   Hanky stands is looked at here too: next to Gary, up on the open ground,
   and whether Gary has been knocked somewhere he cannot be reached. */
function observe(S, w, o) {
  const ev = [], ep = o.epoch, H = o.hanky, G = o.gary;
  let offensive = false, garyKo = false;
  for (const e of w.log) {
    switch (e[0]) {
      case 'hit':
        if (G && e[1] === G && e[2] === H) ev.push({ type: 'hit', kind: e[3], real: e[4], epoch: ep });
        if (e[2] === H) offensive = true;
        break;
      case 'ko':
        if (G && e[1] === G) { garyKo = true; ev.push({ type: 'ko', who: 'gary', by: e[2] === H ? 'hanky' : '', kind: e[3], epoch: ep }); }
        else if (e[1] === H) ev.push({ type: 'ko', who: 'hanky', epoch: ep });
        break;
      case 'up': if (G && e[1] === G) ev.push({ type: 'up', who: 'gary', epoch: ep }); break;
      case 'jump': if (e[1] === H) ev.push({ type: 'jump', n: e[2], epoch: ep }); break;
      case 'dig': if (e[1] === H) ev.push({ type: 'dig', epoch: ep }); break;
      case 'ek': ev.push({ type: 'resolved', id: e[1], epoch: ep }); if (e[2] === H) offensive = true; break;
      case 'elost': ev.push({ type: 'lost', id: e[1], epoch: ep }); break;
    }
  }
  w.log.length = 0;
  for (const e of w.fx) if (e[0] === 'eh' && e[5] === H) offensive = true;

  const h = S.getPlayer(w, H), g = G ? S.getPlayer(w, G) : null;
  if (h && !(h.downT > 0)) {
    if (g && !(g.downT > 0) && Math.hypot(h.x - g.x, h.z - g.z) < 5) ev.push({ type: 'near', epoch: ep });
    if (onOpenGround(h)) ev.push({ type: 'region', id: 'clearing', epoch: ep });
  }
  /* measured from where he was put, as built, not from the ground under him
     now (that may be a pit): the yard, or a stage of the branch (o.anchor) */
  const a = o.anchor || { x: C01.gary.x, y: C01.yard.top, z: C01.gary.z };
  const away = !!g && !(g.downT > 0) && (Math.hypot(g.x - a.x, g.z - a.z) > 7 || Math.abs(g.y - a.y) > 2.5);
  if (away !== !!o.wasAway) ev.push({ type: 'garyAway', v: away, epoch: ep });
  return { ev, offensive, away, garyKo };
}

/* ---------------- the chapter ---------------- */

const PRACTICE = ['MEET', 'SHOOT', 'SLAM', 'TERRAIN'];
const STEPS = {
  MEET:    { obj: 'C01_H01', hint: ['C01_H02', 'C01_H03'], done: f => f.metGary },
  SHOOT:   { obj: 'C01_H04', hint: ['C01_H05', 'C01_H06'], done: f => f.shotKoGary, fight: true },
  SLAM:    { obj: 'C01_H07', hint: ['C01_H08', 'C01_H09'], done: f => f.slamHitGary, fight: true },
  TERRAIN: { done: f => f.reachedClearing && f.digCollected },
  PREPARE: { obj: 'C01_H16', hint: ['C01_H17', 'C01_H18'], done: f => f.readyPressed }
};
const ORDER = ['MEET', 'SHOOT', 'SLAM', 'TERRAIN', 'PREPARE', 'COUNTDOWN', 'WAVE_1', 'RESULT'];

/* ---- the branch: Hanky would rather not shoot ----

   docs/story/HANKY-Disobedience-Plan.md. Asked to shoot Gary, Hanky slams
   him instead. One real slam before any shot knockout is a warning; a
   second one and the narrator goes off to change the scene: a cage, then a
   wall, then a gap, each a reply to the last escape, until he gives up.
   Every real slam on Gary in a stage moves it on once, however Hanky got
   to him. A shot knockout ends it ("Finally."), and so does RETURN TO
   PRACTICE; either way the practice goes on from what was really done,
   and the branch is closed for the rest of the run. Behind the switch
   'rebellion' (off): off, none of this exists and the trial is as it was.

   The runner only decides. The session builds each scene in place
   ({ do: 'stage' }) and says when it stands (staged()): a new epoch, so
   nothing from the scene before can count in the one after. */
const REB = {
  SCENES: ['cage', 'wall', 'gap'],
  NEXT: { warned: 'cage', cage: 'wall', wall: 'gap', gap: 'adv' },
  LEAVE: { warned: 'RB_N02', gap: 'gap_reply' },           /* said as he goes off to change it; the swap follows it */
  ENTER: { cage: 'RB_N03', wall: 'RB_N06', gap: 'RB_N09' },
  /* said when Hanky gets out of a scene, by how (the session's watch):
     '' any way at all, 'shot' a shot of his broke the scene's own blocks */
  ESCAPE: { cage: { '': 'RB_N04', shot: 'RB_N05' }, gap: { '': 'RB_N10' } },
  SWAP_MIN: 0.8,                         /* seconds from the slam to the new scene; the line he goes with is said on over it */
  /* The way back to the yard after the shot waits for "Finally." instead:
     until it is said, or SWAP_MAX if that is sooner, stretched to the
     line's own time (every row's delay and dwell, a sequence included)
     and a beat, so a line that never comes cannot keep the scene waiting */
  SWAP_MAX: 3,
  wait(line) {
    let t = 0;
    for (const id of (Cues.sequences && Cues.sequences[line]) || [line]) {
      const c = Cues.cues[id];
      if (c) t += c.delay / 1000 + dwell(c.text);
    }
    return Math.max(this.SWAP_MAX, t ? t + 0.5 : 0);
  }
};

const STALL_HELP = 15;        /* seconds of practice without progress before "Need help?" */
const FIGHT_HELP = 6;         /* seconds with a build piece picked, when the step wants a fight */
const ENC_STALL = 40;         /* seconds of wave without a kill before "Restart checkpoint if…" */
const SPAWN_TRIES = 2;

function freshFacts() {
  return {
    metGary: false, shotKoGary: false, slamHitGary: false, reachedClearing: false, digCollected: false,
    jumpSeen: false, doubleJumpSeen: false, skipped: false, readyPressed: false,
    checkpoint: false, chapterComplete: false, built: 0
  };
}

function freshEncounter() {
  return { state: 'IDLE', roster: [], resolved: [], early: [], earlyLost: [], lostIds: [], tries: 0, lost: false, quietT: 0 };
}

function Runner(opt) {
  opt = opt || {};
  this.chapterId = 'C01';
  this.runId = opt.runId || 1;
  this.attemptId = 1;
  this.epoch = 1;
  this.touch = !!opt.touch;
  this.facts = freshFacts();
  this.step = 'MEET';
  this.confirm = null;          /* 'skip' | 'restart': a question on screen */
  this.countdown = 0;
  this.enc = freshEncounter();
  this.down = false;            /* Hanky knocked out in this attempt */
  this.failed = false;
  this.error = '';              /* a cue id, when the scene cannot go on */
  this.stepT = 0; this.idleT = 0; this.buildSlotT = 0; this.noteT = 0; this.note = '';
  this.garyAway = false;
  this.committed = [];          /* objective commits, once each, in order */
  this.stale = 0;               /* events that arrived from an older epoch, and were dropped */
  this.started = false;
  this.saved = null;            /* the facts as they stood at the checkpoint */
  /* what has been asked of the presenter, once per chapter run, kept apart
     from the facts: a retry restores the facts, never these */
  this.cued = new Set();
  this.t = 0;                   /* time played, for "at least 650 ms after the knockout" */
  this.garyKos = 0; this.garyKoT = -1; this.garyUp = true;
  this.garyHit = false;         /* Hanky has really hit Gary: his offer has been taken up */
  /* the branch, kept apart from the facts: what Hanky has learned stays
     true whatever the narrator does to the scene */
  this.reb = {
    on: !!opt.rebellion,
    stage: 'none',              /* none | warned | cage | wall | gap | adv | done */
    disabled: false,            /* closed for this run: a shot knockout, RETURN TO PRACTICE, a failed build */
    pending: null,              /* { to, t, line, said, fired, hush }: a scene asked for, not yet standing */
    slam: false,                /* a real slam on Gary in this batch, judged once the batch is in */
    escaped: false,             /* this scene's obstacle is behind Hanky, not a lesson fact */
    gapBuilt: false,            /* the empty-gap description is stale after real construction */
    wallRoute: '',              /* under | other, once across. Changes the line only */
    parting: '',                /* the line he goes off with; it is said on over the scene he puts up */
    swaps: 0,                   /* scenes built, resets included */
    outcome: null               /* shot | returned | advanced | won | error */
  };
}

Runner.prototype = {
  get practice() { return PRACTICE.indexOf(this.step) >= 0; },
  get advanced() { return this.reb.stage === 'adv'; },
  get roster() { return this.advanced ? advancedRoster : normalRoster; },
  /* one of the narrator's scenes is up, in place of the yard */
  get detour() { return REB.SCENES.indexOf(this.reb.stage) >= 0; },
  /* the branch can still go on: switched on, not closed, the shot not yet done */
  rebOpen() { const R = this.reb; return R.on && !R.disabled && this.practice && !this.facts.shotKoGary; },

  /* the very start: the arena is up and Hanky can move */
  start() {
    if (this.started) return [];
    this.started = true;
    const out = [];
    /* the intro over the arena, with control from the first frame; then
       who the second tank is. G1 waits for the intro: one exchange at a time */
    this.cue(out, 'I1');
    this.cue(out, 'G1');
    return out;
  },

  /* ask the presenter for an exchange, once per chapter run */
  cue(out, name, extra) {
    if (this.cued.has(name)) return;
    this.cued.add(name);
    out.push(Object.assign({ do: 'seq', name }, extra || {}));
  },

  /* Is this still the moment for that exchange? Asked when it is requested
     and on every frame it plays (the package's typed guards, in place of
     the sheet's free-text conditions). */
  cueOk(name, r) {
    const f = this.facts, calm = this.practice || this.step === 'PREPARE';
    switch (name) {
      case 'I1': return this.practice;                              /* not over a skipped practice */
      case 'G1': return this.practice && this.garyKos === 0;             /* "before first KO" */
      case 'G_respawn': return this.practice && !!r && this.garyKos === r.ko;   /* cancelled by a newer knockout */
      case 'C01_N08': case 'C01_N11': case 'C01_N13': return calm;  /* safe practice, before the preparation ends */
      case 'DJ': return this.practice;
      case 'RB_N14': return this.advanced && this.step === 'WAVE_1' && !this.failed;
      case 'advanced_result': return this.advanced && this.step === 'RESULT';
      case 'trial_result': return this.step === 'RESULT';
      /* the branch: each line while its moment lasts */
      case 'RB_N01': return this.practice && !f.shotKoGary && !this.reb.disabled;
      /* said as he goes, and on over the next scene, until it is done or
         the branch is called off (shot, return, reset, Hanky down) */
      case 'RB_N02': case 'gap_reply': case 'RB_N07': case 'RB_N08': return this.reb.parting === name;
      case 'RB_N10': return this.reb.stage === 'gap' && !this.reb.pending;
      case 'RB_N13': return this.practice;
    }
    if (/^RB_/.test(name)) {
      const R = this.reb;
      /* Entry descriptions stop once the actual obstacle is behind Hanky,
         even if the description was waiting behind a parting line. Escape
         quips are no longer relevant once the next response is on its way. */
      for (const s in REB.ENTER) if (REB.ENTER[s] === name) return R.stage === s && !R.disabled && !R.escaped && !R.pending && (s !== 'gap' || !R.gapBuilt);
      for (const s in REB.ESCAPE) for (const k in REB.ESCAPE[s]) if (REB.ESCAPE[s][k] === name) return R.stage === s && !R.disabled && !R.pending;
    }
    return true;
  },
  /* a row that waits for something real: Gary actually back, 650 ms or more after the knockout */
  cueReady(name, id) {
    if (name === 'G_respawn' && id === 'C01_G03') return this.garyUp && this.t - this.garyKoT >= 0.65;
    return true;
  },

  /* A batch is everything one sim step said. The wave is judged only after
     the whole batch, so a knockout and the last kill in one step can never
     both stand: the knockout wins, and it is a retry. */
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

  handle(e, out) {
    const f = this.facts;
    switch (e.type) {
      case 'near':                                   /* Hanky came up to Gary */
        if (this.practice) this.fact('metGary');
        return;
      case 'hit':                                    /* Hanky hit Gary, for real */
        if (!this.practice) return;
        if (e.real > 0) {
          this.fact('metGary');
          /* the first real hit, shot or slam: the practice has begun, so the
             history in the intro gives way to its one-line recap */
          if (!this.garyHit) { this.garyHit = true; out.push({ do: 'shortIntro' }); }
        }
        if (e.kind === 'slam' && e.real > 0) {
          /* while the branch can go on, the slam is its business (judged
             after the whole batch); "Personal space." would contradict it */
          const open = this.rebOpen();
          if (open) this.reb.slam = true;
          if (this.fact('slamHitGary') && !open) this.cue(out, 'C01_N08');
        }
        return;
      case 'ko':
        if (e.who === 'gary') {
          this.garyKos++; this.garyKoT = this.t; this.garyUp = false;
          if (this.practice && e.by === 'hanky' && e.kind === 'shot' && this.fact('shotKoGary')) {
            /* the shot the practice asked for: a branch under way ends here */
            if (this.reb.pending || this.detour) this.rebEnd('shot', out);
            this.cue(out, 'G_respawn', { ko: this.garyKos });
          }
          return;
        }
        /* Hanky down: a scene asked for and not yet standing is called off
           (the way back to the yard is not) */
        if (e.who === 'hanky' && this.reb.pending && !this.reb.pending.fired && this.reb.pending.to !== 'normal') {
          this.reb.pending = null;
          this.reb.parting = '';
        }
        if (e.who === 'hanky' && (this.step === 'WAVE_1' || this.step === 'COUNTDOWN') && !this.down) {
          this.down = true;
          this.failed = true;
          if (this.enc.state === 'ACTIVE' || this.enc.state === 'SPAWNING') this.enc.state = 'FAILED';
          out.push({ do: 'holdDown' });
        }
        return;
      case 'region':                                 /* up out of the yard, standing on the open ground */
        /* a stage of the branch is not the yard: its heights mean nothing here */
        if (e.id === 'clearing' && this.practice && !this.detour) this.fact('reachedClearing');
        return;
      case 'gapFall':
        if (this.reb.stage === 'gap' && !this.reb.pending) { this.note = 'RB_H11'; this.noteT = 5; }
        return;
      case 'escaped': {                              /* out of the scene: the narrator noticed (optional) */
        if (this.detour) this.reb.escaped = true;
        if (this.reb.stage === 'wall' && !this.reb.pending && !this.reb.wallRoute)
          this.reb.wallRoute = e.how === 'under' ? 'under' : 'other';
        const E = this.detour && !this.reb.pending && REB.ESCAPE[this.reb.stage];
        if (E) this.cue(out, E[e.how] || E['']);
        return;
      }
      case 'talked':                                 /* the presenter is done with an exchange */
        if (this.reb.pending && this.reb.pending.line === e.name) this.reb.pending.said = true;
        if (this.reb.parting === e.name) this.reb.parting = '';
        return;
      case 'up':                                     /* Gary is back on his feet, for real */
        this.garyUp = true;
        return;
      case 'dig':
        if (this.practice) this.fact('digCollected');
        if (this.practice || this.step === 'PREPARE') this.cue(out, 'C01_N11');
        return;
      case 'jump':
        if (e.n === 2) { if (this.fact('doubleJumpSeen') && this.practice) this.cue(out, 'DJ'); }
        else this.fact('jumpSeen');
        return;
      case 'build':
        if (e.ok && e.piece === 'stairs' && (this.practice || this.step === 'PREPARE')) this.cue(out, 'C01_N13');
        if (e.ok) {
          f.built++; this.idleT = 0;
          if (this.reb.stage === 'gap') this.reb.gapBuilt = true;
        }
        else if (e.reason === 'material') { this.note = this.reb.stage === 'gap' ? 'RB_H11' : 'M01_H05'; this.noteT = 2.5; }
        else if (e.reason === 'obstructed') { this.note = 'M01_H06'; this.noteT = 2.5; }
        return;
      case 'garyAway':
        this.garyAway = !!e.v;
        return;
      case 'ui':
        this.command(e.cmd, out);
        return;
      case 'checkpoint':                             /* the session's answer to { do: 'checkpoint' } */
        if (e.ok) {
          this.fact('checkpoint');
          this.saved = JSON.parse(JSON.stringify(this.facts));
          this.go('COUNTDOWN');
          this.countdown = C01.countdown;
        } else {
          /* no checkpoint, no wave: back to preparing, and say so */
          f.readyPressed = false;
          this.error = 'M01_H17';
        }
        return;
      case 'spawned':                                /* the session's answer to { do: 'spawn' } */
        this.spawned(e.ids || [], out);
        return;
      case 'resolved':                               /* an enemy beaten: by Hanky, or by the arena */
        if (this.enc.state === 'SPAWNING') { this.enc.early.push(e.id); return; }
        if (this.enc.state !== 'ACTIVE') return;
        if (this.enc.roster.indexOf(e.id) < 0 || this.enc.resolved.indexOf(e.id) >= 0 || this.enc.lostIds.indexOf(e.id) >= 0) return;
        this.enc.resolved.push(e.id);
        this.enc.quietT = 0;
        return;
      case 'lost':                                   /* gone without being beaten: not a kill */
        if (this.enc.state === 'SPAWNING') { this.enc.earlyLost.push(e.id); return; }
        if (this.enc.state === 'ACTIVE' && this.enc.roster.indexOf(e.id) >= 0 && this.enc.resolved.indexOf(e.id) < 0) {
          if (this.enc.lostIds.indexOf(e.id) < 0) this.enc.lostIds.push(e.id);
          this.enc.lost = true;
        }
        return;
    }
  },

  command(cmd, out) {
    switch (cmd) {
      case 'skip':
        if (this.practice && !this.confirm && !this.detour) this.confirm = 'skip';
        return;
      case 'normalTutorial':
        if (this.advanced && this.step !== 'RESULT') out.push({ do: 'stage', stage: 'normalPrep', hush: true });
        return;
      case 'returnPractice':
        /* back to the yard, as it was; what was learned stays learned, and
           the narrator does not change the scene again in this run */
        if (this.detour && !(this.reb.pending && this.reb.pending.fired)) this.rebEnd('returned', out);
        return;
      case 'resetStage':
        /* this scene as it was built, with the blocks it came with */
        if (this.detour && !this.reb.pending) {
          this.reb.pending = { to: this.reb.stage, t: REB.SWAP_MIN, line: '', said: true, fired: true, hush: true };
          out.push({ do: 'stage', stage: this.reb.stage, hush: true });
        }
        return;
      case 'restart':
        if (this.facts.checkpoint && !this.confirm && ['COUNTDOWN', 'WAVE_1'].indexOf(this.step) >= 0 && !this.failed) this.confirm = 'restart';
        return;
      case 'back':
        this.confirm = null;
        return;
      case 'yes':
        if (this.confirm === 'skip' && this.practice) {
          this.confirm = null;
          this.facts.skipped = true;
          /* a scene asked for and not yet standing goes too */
          if (this.reb.pending) { this.reb.pending = null; this.reb.disabled = true; this.reb.outcome = 'returned'; }
          this.reb.parting = '';
          this.idleT = 0;
          this.go('PREPARE');
          /* whatever was being said is stale now; who Gary is, said once,
             without pretending you practised */
          out.push({ do: 'hush' }, { do: 'say', cue: 'M01_H15' });
        } else if (this.confirm === 'restart') {
          this.confirm = null;
          out.push({ do: 'restore' });
        }
        return;
      case 'reset':
        if (this.practice && this.garyAway) out.push({ do: 'resetGary' });
        return;
      case 'ready':
        /* once: Gary goes somewhere safe, Hanky is mended, the checkpoint is
           taken — and only when it holds does the countdown start */
        if (this.step !== 'PREPARE' || this.facts.readyPressed) return;
        this.facts.readyPressed = true;
        this.error = '';
        out.push({ do: 'removeGary' }, { do: 'heal' }, { do: 'checkpoint' });
        return;
      case 'now':
        if (this.step === 'COUNTDOWN' && this.countdown > 0) this.countdown = 0;
        return;
      case 'rework':
        if (this.failed && this.facts.checkpoint) out.push({ do: 'restore', prepare: true });
        return;
      case 'retry':
        if (this.failed) out.push({ do: 'restore' });
        return;
    }
  },

  /* The session put the checkpoint back: a new attempt, a new epoch, the
     facts as they were when it was taken, and the countdown again. */
  restored(prepare = false) {
    this.attemptId++;
    this.epoch++;
    this.facts = JSON.parse(JSON.stringify(this.saved));
    this.enc = freshEncounter();
    this.down = false; this.failed = false; this.confirm = null; this.error = '';
    this.step = prepare ? 'PREPARE' : 'COUNTDOWN';
    this.countdown = prepare ? 0 : C01.countdown;
    if (prepare) {
      this.facts.readyPressed = false;
      this.facts.checkpoint = false;
    }
    this.noteT = this.buildSlotT = this.stepT = this.idleT = 0;
  },

  spawned(ids, out) {
    const E = this.enc, want = this.roster.length;
    if (E.state !== 'SPAWNING') {
      /* Repeated acknowledgements must not remove actors of the live roster. */
      const extra = ids.filter(id => E.roster.indexOf(id) < 0);
      if (extra.length) out.push({ do: 'despawn', ids: extra });
      return;
    }
    if (ids.length !== want || new Set(ids).size !== want) {
      /* a partial spawn is cleared away and tried again, never half-counted */
      if (ids.length) out.push({ do: 'despawn', ids });
      E.early = []; E.earlyLost = [];  /* discard events of the abandoned batch */
      if (++E.tries < SPAWN_TRIES) out.push({ do: 'spawn', roster: this.roster });
      else { E.state = 'FAILED'; this.error = 'M01_H17'; }
      return;
    }
    E.roster = ids.slice();
    E.state = 'ACTIVE';
    E.quietT = 0;
    E.lostIds = [...new Set(E.earlyLost.filter(id => E.roster.indexOf(id) >= 0))];
    E.lost = E.lostIds.length > 0;
    for (const id of E.early) if (E.roster.indexOf(id) >= 0 && E.resolved.indexOf(id) < 0 && E.lostIds.indexOf(id) < 0) E.resolved.push(id);
    E.early = []; E.earlyLost = [];
    this.go('WAVE_1');
    if (this.advanced) this.cue(out, 'RB_N14');
  },

  /* ---- the branch ---- */

  /* A real slam on Gary came in this batch, and the batch is all in: a shot
     knockout in the same batch has already closed the branch. One slam per
     batch at most counts, and none while a scene is on its way. */
  rebSettle(out) {
    const R = this.reb;
    if (!R.slam) return;
    R.slam = false;
    if (!this.rebOpen() || R.pending) return;
    if (R.stage === 'none') {
      R.stage = 'warned';                          /* still the ordinary practice: one slam can be a mistake */
      this.cue(out, 'RB_N01', { front: true, now: true });
      return;
    }
    if (R.stage === 'warned' || this.detour) this.rebAdvance(out);
  },

  /* on to the next scene: what he says as he goes, then the swap */
  rebAdvance(out) {
    const R = this.reb, to = REB.NEXT[R.stage];
    const line = R.stage === 'wall' ? (R.wallRoute === 'under' ? 'RB_N07' : 'RB_N08') : REB.LEAVE[R.stage] || '';
    /* the scene comes SWAP_MIN after the slam, not after the line: the
       line goes on being said over it (early), and the new scene's own
       line follows it */
    R.pending = { to, t: 0, line, said: !line, fired: false, hush: true, early: true };
    R.parting = line;
    if (line) this.cue(out, line, { front: true, now: true });
  },

  /* The shot, a voluntary return or the end of the preview closes the
     branch for this run. None of these grant unearned practice facts. */
  rebEnd(how, out) {
    const R = this.reb, scene = this.detour;
    R.disabled = true;
    R.outcome = how;
    R.pending = null;
    R.parting = '';
    if (how === 'shot') this.cue(out, 'RB_N13', { front: true, now: true });
    if (!scene) { R.stage = 'done'; return; }
    /* after the shot, what is waiting is about the shot ("Hello again."):
       it goes on being said in the yard */
    if (how === 'shot') R.pending = { to: 'normal', t: 0, line: 'RB_N13', said: false, fired: false, hush: false };
    else { R.pending = { to: 'normal', t: REB.SWAP_MIN, line: '', said: true, fired: true, hush: true }; out.push({ do: 'stage', stage: 'normal', hush: true }); }
  },

  /* The session has built the scene it was asked for (ok), or could not
     and has put the yard back (not ok). A new epoch either way. */
  staged(stage, ok) {
    const R = this.reb, out = [];
    this.epoch++;
    R.pending = null;
    R.escaped = false;
    R.gapBuilt = false;
    R.wallRoute = '';
    if (this.note === 'RB_H11') this.noteT = 0;
    this.idleT = 0;
    this.buildSlotT = 0;
    this.garyAway = false;                         /* he stands where the scene put him */
    const again = R.stage === stage;               /* RESET STAGE: the same scene, built again */
    /* only the line that brought a new scene goes on over it */
    if (!ok || again || stage === 'normal' || stage === 'normalPrep') R.parting = '';
    if ((ok && stage === 'adv') || stage === 'normalPrep') {
      const advanced = stage === 'adv';
      R.stage = advanced ? 'adv' : 'done';
      R.disabled = true;
      R.outcome = advanced ? 'advanced' : 'returned';
      this.enc = freshEncounter();
      this.saved = null;
      this.failed = this.down = false;
      this.confirm = null; this.error = ''; this.noteT = 0;
      this.facts.checkpoint = this.facts.readyPressed = false;
      if (!advanced) this.facts.skipped = true;
      this.go('PREPARE');
      out.push({ do: 'removeGary' });
      return out;
    }
    if (!ok || stage === 'normal') {
      if (!ok) { R.disabled = true; R.outcome = R.outcome || 'error'; this.note = 'RB_H14'; this.noteT = 4; }
      R.stage = 'done';
      return out;
    }
    R.stage = stage;
    R.swaps++;
    if (!again && REB.ENTER[stage]) this.cue(out, REB.ENTER[stage], { front: true });
    return out;
  },

  go(step) {
    if (this.step === step) return;
    this.committed.push(this.step);
    this.step = step;
    this.stepT = 0; this.idleT = 0; this.buildSlotT = 0;
  },

  /* move on through every step whose fact is already true — a slam before
     the shot, the open ground before the dig: early is fine */
  settle(out) {
    this.rebSettle(out);
    while (STEPS[this.step] && STEPS[this.step].done(this.facts) && this.step !== 'PREPARE') this.go(ORDER[ORDER.indexOf(this.step) + 1]);
    const E = this.enc;
    if (this.step === 'WAVE_1' && E.state === 'ACTIVE' && !this.down && !E.lost &&
        E.roster.length === this.roster.length && E.roster.every(id => E.resolved.indexOf(id) >= 0)) {
      E.state = 'CLEARED';
      this.facts.chapterComplete = true;
      if (this.advanced) this.reb.outcome = 'won';
      this.go('RESULT');
      out.push({ do: 'result' });
    }
  },

  /* time passes: only while playing, never while paused or in the background */
  tick(dt, env) {
    env = env || {};
    const out = [];
    this.t += dt;
    this.stepT += dt; this.idleT += dt;
    if (this.noteT > 0) this.noteT -= dt;
    const want = STEPS[this.step] && STEPS[this.step].fight;
    this.buildSlotT = (want || this.step === 'WAVE_1') && env.buildSlot ? this.buildSlotT + dt : 0;
    if (this.step === 'COUNTDOWN' && !this.confirm && !this.failed) {
      this.countdown = Math.max(0, this.countdown - dt);
      if (this.countdown <= 0 && this.enc.state === 'IDLE') {
        this.enc.state = 'SPAWNING';
        out.push({ do: 'spawn', roster: this.roster });
      }
    }
    if (this.step === 'WAVE_1' && this.enc.state === 'ACTIVE') this.enc.quietT += dt;
    if (env.offensive) this.buildSlotT = 0;
    /* a scene on its way: once its line is said, or it has waited long enough */
    const P = this.reb.pending;
    if (P && !P.fired) {
      P.t += dt;
      if (P.t >= REB.SWAP_MIN && (P.early || P.said || P.t >= REB.wait(P.line))) {
        P.fired = true;
        out.push({ do: 'stage', stage: P.to, hush: P.hush, keep: P.early ? P.line : '' });
      }
    }
    return out;
  },

  /* What the screen should say and offer right now, by cue id: one goal,
     one hint, the buttons that work, and a question if one is open. */
  view() {
    const t = this.touch, f = this.facts, v = { obj: '', objArgs: null, hint: '', offer: '', buttons: [], modal: null };
    /* Gary's offer, "Try it on me.", in a line of its own beside whatever
       the narrator is saying: from the first frame, when he can already be
       shot, until he has really been hit, or the practice is over */
    if ((this.step === 'MEET' || this.step === 'SHOOT') && !f.shotKoGary && !this.garyHit) v.offer = 'C01_G02';
    const hintOf = pair => pair[t ? 1 : 0];
    if (this.step === 'TERRAIN') {
      if (!f.reachedClearing) { v.obj = 'C01_H10'; v.hint = f.doubleJumpSeen ? '' : (t ? 'C01_H12' : 'C01_H11'); }
      else { v.obj = 'C01_H13'; v.hint = t ? 'C01_H15' : 'C01_H14'; }
    } else if (STEPS[this.step] && STEPS[this.step].obj) {
      v.obj = STEPS[this.step].obj; v.hint = hintOf(STEPS[this.step].hint);
    }
    if (this.step === 'PREPARE' && !f.built && this.stepT > 8) v.hint = 'C01_H22';
    if (this.step === 'COUNTDOWN') { v.obj = 'C01_H23'; v.objArgs = { seconds: Math.ceil(this.countdown) }; v.hint = ''; }
    if (this.step === 'WAVE_1') {
      v.obj = 'C01_H25';
      v.left = this.enc.roster.length - this.enc.resolved.length;
      if (this.enc.lost || this.enc.quietT > ENC_STALL) v.hint = 'M01_H13';
    }
    if (this.advanced && this.step === 'PREPARE') { v.obj = 'RB_H01'; v.hint = 'RB_H02'; }
    if (this.advanced && this.step === 'WAVE_1') v.obj = 'RB_H12';
    /* The narrator still wants the shot. Leave other uses of the tools to Hanky. */
    if (this.detour) {
      v.obj = f.shotKoGary ? '' : 'RB_H16';
      v.hint = f.shotKoGary ? '' : (t ? 'C01_H06' : 'C01_H05');
    } else if (this.buildSlotT >= FIGHT_HELP) v.hint = this.step === 'WAVE_1' ? 'C01_H26' : (t ? 'M01_H04' : 'M01_H03');
    else if (this.practice && this.idleT >= STALL_HELP) v.hint = 'M01_H02';
    if (this.noteT > 0 && (this.practice || this.step === 'PREPARE')) v.hint = this.note;
    if (this.error) v.hint = this.error;

    if (this.detour) {
      /* a scene of the branch: always a way back, and a way to start it over */
      v.buttons.push({ id: 'returnPractice', cue: 'RB_H03' }, { id: 'resetStage', cue: 'RB_H04' });
    } else if (this.practice) {
      v.buttons.push({ id: 'skip', cue: 'M00_H05' });
      if (this.garyAway) v.buttons.push({ id: 'reset', cue: 'M01_H07' });
    }
    if (this.step === 'PREPARE') v.buttons.push({ id: 'ready', cue: 'C01_H21', primary: true });
    if (this.step === 'COUNTDOWN') v.buttons.push({ id: 'now', cue: 'C01_H24', primary: true });
    if ((this.step === 'COUNTDOWN' || this.step === 'WAVE_1') && f.checkpoint && !this.failed) v.buttons.push({ id: 'restart', cue: 'M00_H09' });
    if (this.advanced && this.step !== 'RESULT' && !this.failed) v.buttons.push({ id: 'normalTutorial', cue: 'RB_H06' });
    if (this.step !== 'RESULT') v.buttons.push({ id: 'controls', cue: 'M00_H06' });

    if (this.confirm === 'skip') v.modal = { text: 'M01_H12', buttons: [{ id: 'yes', cue: 'M00_H05', primary: true }, { id: 'back', label: EXTRA.BACK }] };
    else if (this.confirm === 'restart') v.modal = { text: 'M00_H10', buttons: [{ id: 'yes', cue: 'M00_H09', primary: true }, { id: 'back', label: EXTRA.BACK }] };
    else if (this.failed) {
      const buttons = [{ id: 'retry', cue: this.advanced ? 'RB_H05' : 'M00_H12', primary: true },
                       { id: 'rework', cue: 'M01_H19' }];
      if (this.advanced) buttons.push({ id: 'normalTutorial', cue: 'RB_H06' });
      buttons.push({ id: 'menu', cue: 'M00_H14' });
      v.modal = { title: 'M00_H11', text: this.advanced ? 'RB_H17' : '', buttons };
    }
    if (this.step === 'RESULT') { v.obj = ''; v.hint = ''; v.buttons = []; }
    return v;
  }
};

/* ---------------- talking ---------------- */

/* What the session hands the presenter (presenter.js) for an exchange the
   runner asked for: the runner's guard for it, a wait for each row that
   needs something real first, and the two timings the package sets apart. */
function talk(run, f, rows) {
  const name = f.name, o = { guard: () => run.cueOk(name, f), wait: {} };
  for (const id of rows) o.wait[id] = () => run.cueReady(name, id);
  if (name === 'I1') o.cooldown = 0;        /* the scene's opening, not a reaction to anything: no cooldown after it */
  if (name === 'DJ') o.window = 6;          /* the DJ exception: every line within 6 s of its first */
  if (f.front) o.front = true;              /* the branch answers what just happened, ahead of what was waiting */
  return o;
}

/* ---------------- progress ---------------- */

/* Only which chapters are done, under its own key: unlocks are worked out
   from that and from what is installed, so there is no second record to
   disagree with it. A broken or blocked store is never fatal — the session
   keeps its own copy and the game says it could not save. Beside it, the
   receipts: the few lines the package lets the campaign say only once
   ("once per campaign; record delivered receipt"), by cue id, written when
   the line has really been shown. */
const PROGRESS_KEY = 'hanky.story';
const SCHEMA = 1;
const INSTALLED = ['C01', 'C02', 'C03', 'C04', 'C05', 'C06'];

function Progress(storage) {
  this.storage = storage || null;
  this.data = this.load();
}
Progress.prototype = {
  blank() { return { schemaVersion: SCHEMA, campaignRevision: Cues.revision, completedChapterIds: [], receipts: [] }; },
  load() {
    let raw = null;
    try { raw = this.storage ? this.storage.getItem(PROGRESS_KEY) : null; } catch (e) { raw = null; }
    if (!raw) return this.blank();
    try {
      const d = JSON.parse(raw);
      if (!d || d.schemaVersion !== SCHEMA || !Array.isArray(d.completedChapterIds)) return this.blank();
      return { schemaVersion: SCHEMA, campaignRevision: String(d.campaignRevision || ''),
               completedChapterIds: d.completedChapterIds.filter(id => typeof id === 'string'),
               receipts: Array.isArray(d.receipts) ? d.receipts.filter(id => typeof id === 'string') : [] };
    } catch (e) { return this.blank(); }
  },
  done(id) { return this.data.completedChapterIds.indexOf(id) >= 0; },
  /* true when it was written; false when it only lives in this session */
  complete(id) {
    if (!this.done(id)) this.data.completedChapterIds.push(id);
    this.data.campaignRevision = Cues.revision;
    return this.save();
  },
  heard(id) { return this.data.receipts.indexOf(id) >= 0; },
  receipt(id) {
    if (this.heard(id)) return true;
    this.data.receipts.push(id);
    return this.save();
  },
  save() {
    try {
      if (!this.storage) return false;
      this.storage.setItem(PROGRESS_KEY, JSON.stringify(this.data));
      return true;
    } catch (e) { return false; }
  },
  installed(id) { return INSTALLED.indexOf(id) >= 0; },
  /* a chapter can be played when it is installed and the one before it is done */
  unlocked(id) {
    const i = CHAPTERS.findIndex(c => c.id === id);
    return i >= 0 && this.installed(id) && (i === 0 || this.done(CHAPTERS[i - 1].id));
  },
  /* the chapters on offer, and the one to go on with: the first not yet done */
  offer() {
    const open = CHAPTERS.filter(c => this.unlocked(c.id));
    const next = open.find(c => !this.done(c.id)) || open[open.length - 1];
    return { open, next };
  }
};

return {
  FEATURES, C01, spawnRoster, buildC01, c01Vox, groundAt, inBox, onOpenGround, observe, handOff, Runner, REB, Progress, PROGRESS_KEY, INSTALLED, CHAPTERS,
  say, dwell, talk, EXTRA, cue: id => Cues.cues[id] || null
};
});
