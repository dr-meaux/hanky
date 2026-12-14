/* HANKY 3D — shared simulation.
   Runs unchanged in the browser (solo play, client prediction) and in Node
   (the authoritative server). No DOM, no WebGL, no timers: feed it inputs,
   call step(), read the world. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Sim = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

/* ---------------- the numbers ---------------- */

/* The world is a box of blocks, y up. 128 across is a big arena for four;
   96 tall leaves 56 blocks of sky over 40 of earth. Every 16-cube is a
   chunk: the unit that gets meshed, and that gets marked dirty when it
   changes, so an edit costs one small rebuild and not the whole world. */
const SX = 128, SY = 96, SZ = 128;
const CHUNK = 16;
const CX = SX / CHUNK, CY = SY / CHUNK, CZ = SZ / CHUNK;
const SURFACE = 40;          /* first air block above flat ground */
const BEDROCK = 2;           /* bottom layers nothing can break */

const TICK = 1 / 60;
const G = 32;                /* blocks per second, per second */
const SPD = 7;               /* run speed, blocks per second */
/* Two and a third blocks of rise, and the air jump adds as much again. Not
   two: at exactly two you catch the lip of every two-high wall and every
   two-deep hole you dig, which is the worst kind of almost. One jump clears
   two blocks cleanly; it takes three to stop a jumper, five a double. */
const JUMP = 12.2;
const FALL_MAX = 50;         /* kept under a block per tick, so nothing falls through a floor */
const PW = 0.7, PH = 1.6;    /* a player is a block that fits a one-wide, two-high hole */

/* the four player colors, unchanged from 2D */
const COLORS = [
  { id: 'red',    label: 'RED',    body: '#e8172a', hurt: '#ff8f9a', dark: '#a30f1d' },
  { id: 'orange', label: 'ORANGE', body: '#f0a010', hurt: '#ffd88a', dark: '#a86e07' },
  { id: 'green',  label: 'GREEN',  body: '#3ddc4a', hurt: '#adf3b4', dark: '#249a2e' },
  { id: 'blue',   label: 'BLUE',   body: '#3a8ff0', hurt: '#a9cffb', dark: '#2160a8' }
];
/* the practice dummies of a solo run: grey, so they never pass for a player */
const DUMMY = { id: 'dummy', label: 'DUMMY', body: '#9a9aa2', hurt: '#e4e4e8', dark: '#5c5c63' };
const colorOf = id => COLORS.find(c => c.id === id) || (id === 'dummy' ? DUMMY : COLORS[0]);

/* Materials. The index is the byte stored in the world; the colour is the
   face before light. Same house style as 2D: grey and earth, and nothing
   bright that could be mistaken for a player. The earth darkens with depth
   so a deep shaft reads as depth. Anything somebody built is one pale warm
   tone, so a wall that was put there never passes for the ground.
   `dig` is how long a block takes to dig out by hand, in seconds, and
   `hp` how many shots it stands; 0 is never. A chest is a block too — the
   one bright thing in the ground, so a glint of it in a trench is a find. */
const AIR = 0, SOIL = 1, DIRT = 2, STONE = 3, DEEP = 4, ROCK = 5, SLAB = 6, PILLAR = 7, BRICK = 8, CHEST = 9;
const MAT = [
  null,
  { id: 'soil',    rgb: [0x7a, 0x72, 0x64], dig: 0.2,  hp: 2 },
  { id: 'dirt',    rgb: [0x63, 0x5c, 0x51], dig: 0.25, hp: 2 },
  { id: 'stone',   rgb: [0x56, 0x53, 0x4e], dig: 0.45, hp: 4 },
  { id: 'deep',    rgb: [0x4a, 0x48, 0x45], dig: 0.6,  hp: 5 },
  { id: 'bedrock', rgb: [0x36, 0x36, 0x3c], dig: 0,    hp: 0 },
  { id: 'slab',    rgb: [0x84, 0x84, 0x8a], dig: 0.5,  hp: 4 },
  { id: 'pillar',  rgb: [0x66, 0x66, 0x6c], dig: 0.5,  hp: 4 },
  { id: 'built',   rgb: [0xa8, 0x9a, 0x80], dig: 0.35, hp: 5 },
  { id: 'chest',   rgb: [0xc4, 0x86, 0x1c], dig: 0,    hp: 0 }
];

/* layers are contiguous in memory, which is exactly what run-length
   encoding wants: flat ground is one long run per layer */
const idx = (x, y, z) => x + z * SX + y * SX * SZ;

/* ---------------- voxels ---------------- */

function voxAt(w, x, y, z) {
  if (x < 0 || y < 0 || z < 0 || x >= SX || y >= SY || z >= SZ) return AIR;
  return w.vox[idx(x, y, z)];
}

/* for collision: the arena has walls you cannot see, and a floor under the floor */
function solidAt(w, x, y, z) {
  if (y < 0) return true;
  if (y >= SY) return false;
  if (x < 0 || z < 0 || x >= SX || z >= SZ) return true;
  return w.vox[idx(x, y, z)] !== AIR;
}

/* Every change goes through here, so the chunk that holds it — and the
   neighbour across a chunk face, whose faces it can also change — get
   rebuilt. `record` puts it on the wire for the clients. */
function setVoxel(w, x, y, z, m, record) {
  if (x < 0 || y < 0 || z < 0 || x >= SX || y >= SY || z >= SZ) return false;
  const i = idx(x, y, z);
  if (w.vox[i] === m) return false;
  w.vox[i] = m;
  if (w.bdmg && w.bdmg.size) w.bdmg.delete(i);     /* a new block starts unhurt */
  const cx = (x / CHUNK) | 0, cy = (y / CHUNK) | 0, cz = (z / CHUNK) | 0;
  markDirty(w, cx, cy, cz);
  const lx = x % CHUNK, ly = y % CHUNK, lz = z % CHUNK;
  if (lx === 0) markDirty(w, cx - 1, cy, cz); else if (lx === CHUNK - 1) markDirty(w, cx + 1, cy, cz);
  if (ly === 0) markDirty(w, cx, cy - 1, cz); else if (ly === CHUNK - 1) markDirty(w, cx, cy + 1, cz);
  if (lz === 0) markDirty(w, cx, cy, cz - 1); else if (lz === CHUNK - 1) markDirty(w, cx, cy, cz + 1);
  if (record) {
    w.edits.push([x, y, z, m]);
    /* dug down to the bedrock: something may come up (rolled in step) */
    if (m === AIR && y === BEDROCK && w.shafts) w.shafts.push(x, z);
  }
  return true;
}

function markDirty(w, cx, cy, cz) {
  if (cx < 0 || cy < 0 || cz < 0 || cx >= CX || cy >= CY || cz >= CZ) return;
  w.dirty[cx + cz * CX + cy * CX * CZ] = 1;
}

/* ---------------- making an arena ---------------- */

/* mulberry32: small, fast, and the same numbers in Node and every browser */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generate(w, seed) {
  const R = rng(seed);

  /* The ground: flat enough to fight on, with a few mounds to break the
     sightlines — smooth bumps rather than noise, so it never goes spiky. */
  const bumps = [];
  for (let i = 0; i < 7; i++)
    bumps.push({ x: 12 + R() * (SX - 24), z: 12 + R() * (SZ - 24), r: 7 + R() * 12, h: 2 + R() * 5 });
  const top = new Int16Array(SX * SZ);
  for (let z = 0; z < SZ; z++) for (let x = 0; x < SX; x++) {
    let h = 0;
    for (const b of bumps) {
      const d = Math.hypot(x - b.x, z - b.z) / b.r;
      if (d < 1) h += b.h * (1 - d * d) * (1 - d * d);
    }
    const t = SURFACE + Math.round(h);
    top[x + z * SX] = t;
    for (let y = 0; y < t; y++)
      w.vox[idx(x, y, z)] = y < BEDROCK ? ROCK : y >= t - 1 ? SOIL : y >= t - 4 ? DIRT : y >= 18 ? STONE : DEEP;
  }
  const ground = (x, z) => top[Math.max(0, Math.min(SX - 1, x)) + Math.max(0, Math.min(SZ - 1, z)) * SX];

  /* Floating slabs in tiers three blocks apart, the way the 2D arena had
     ledges. A double jump rises about four, so each tier is in reach of the
     one below; every slab above the first tier is placed near one in the
     tier under it, so the whole stack can be climbed from the ground. */
  const slabs = [];
  const TIERS = [[42, 43, 8], [45, 46, 7], [48, 49, 6], [51, 52, 5], [54, 55, 4]];
  const gap = (a, b) => Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w),
                                     Math.max(a.z, b.z) - Math.min(a.z + a.d, b.z + b.d));
  TIERS.forEach(([lo, hi, want], t) => {
    let made = 0, tries = 0;
    while (made < want && tries++ < 600) {
      const s = { w: 5 + Math.floor(R() * 7), d: 5 + Math.floor(R() * 7) };
      s.x = 4 + Math.floor(R() * (SX - 8 - s.w));
      s.z = 4 + Math.floor(R() * (SZ - 8 - s.d));
      s.y = lo + Math.floor(R() * (hi - lo + 1));
      s.t = t;
      /* room to stand under it, and nowhere near another slab */
      let clear = true;
      for (let z = s.z; z < s.z + s.d && clear; z++)
        for (let x = s.x; x < s.x + s.w; x++) if (ground(x, z) > s.y - 3) { clear = false; break; }
      if (!clear) continue;
      if (slabs.some(o => gap(o, s) < 2)) continue;
      /* in reach of the ground, or of a slab one tier down */
      if (t === 0) { if (s.y + 1 - ground(s.x + (s.w >> 1), s.z + (s.d >> 1)) > 4) continue; }
      else if (!slabs.some(o => o.t === t - 1 && gap(o, s) <= 4)) continue;
      slabs.push(s);
      made++;
    }
  });
  for (const s of slabs)
    for (let z = s.z; z < s.z + s.d; z++) for (let x = s.x; x < s.x + s.w; x++) w.vox[idx(x, s.y, z)] = SLAB;
  w.highs = slabs.filter(s => s.t >= 3).map(s => ({ x: s.x + s.w / 2, y: s.y, z: s.z + s.d / 2, w: s.w, d: s.d }));

  /* a few pillars: landmarks to steer by, and something to hide behind */
  for (let i = 0, made = 0; i < 60 && made < 4; i++) {
    const px = 10 + Math.floor(R() * (SX - 22)), pz = 10 + Math.floor(R() * (SZ - 22)), pw = 2 + Math.floor(R() * 2);
    const box = { x: px, z: pz, w: pw, d: pw };
    if (slabs.some(o => gap(o, box) < 2)) continue;
    const h = 8 + Math.floor(R() * 8), g = ground(px, pz);
    for (let y = g; y < g + h && y < SY; y++)
      for (let z = pz; z < pz + pw; z++) for (let x = px; x < px + pw; x++) w.vox[idx(x, y, z)] = PILLAR;
    made++;
  }
  w.slabs = slabs.length;
}

/* ---------------- the world ---------------- */

function createWorld(opt) {
  opt = opt || {};
  const w = {
    mode: opt.mode || 'free',
    seed: opt.seed == null ? (Math.random() * 0x7fffffff) | 0 : opt.seed,
    vox: new Uint8Array(SX * SY * SZ),
    dirty: new Uint8Array(CX * CY * CZ).fill(1),     /* everything needs meshing once */
    edits: [],
    players: [], fx: [], nextId: 1, time: 0,
    bullets: [], nextBullet: 1,
    items: [], nextItem: 1, heartT: 3,     /* hearts lying about, and when the next one turns up */
    bdmg: new Map(),                        /* shots a block has taken, by block index */
    started: 0, over: false, result: null,
    enemies: [], nextEnemy: 1,
    chests: [],                             /* where the buried ones are (the authority's copy); the story's carry an id and an item */
    vents: [], nextVent: 1, ventT: 0, shafts: [],
    wave: 0, waveT: WAVE_FIRST, score: 0, kills: 0,
    highs: [],                              /* the top slabs, where a portal drops you */
    log: null                               /* story only: who hit whom with what, jumps, digs, kills, chests, empty guns — see story.js */
  };
  if (opt.vox) w.vox.set(opt.vox);
  else {
    generate(w, w.seed);
    /* things in the ground: only the one who runs the world puts them there */
    const R = rng(w.seed ^ 0x5bd1e995);
    buryChests(w, CHESTS, false, R);
    buryMoles(w, MOLES, R);
  }
  return w;
}

/* ---------------- players ---------------- */

function makePlayer(w, opt) {
  const p = {
    id: opt.id, name: opt.name, color: opt.color || 'red',
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
    hw: PW / 2, h: PH,
    yaw: 0,                    /* the way the block faces, radians; 0 looks down +z */
    onGround: false, jumps: 1,
    in: { mx: 0, mz: 0, jump: false }, prevJump: false, pj: false,
    teleport: 0,
    inv: INV_START,            /* blocks in hand, to build with */
    work: WORK_MAX, workAt: 0, /* how much digging and building it has in it right now */
    seq: 0,                    /* the last dig or build the server has dealt with */
    hp: HP_MAX, lives: w.mode === 'vs' ? LIVES_VS : -1,   /* -1: as many as you like */
    downT: 0,                  /* knocked out: seconds until back; Infinity is out of the round */
    protT: PROTECT,            /* just arrived: nothing hurts yet */
    kills: 0, deaths: 0, outAt: 0, lastBy: 0, lastByT: -99,
    fireCd: 0, slamCd: 0, stun: 0, faceT: 0, pf: false, ps: false,
    bot: !!opt.bot, botT: 0,
    gun: '', ammo: 0, skin: '', score: 0,   /* out of the chests, and what the waves paid */
    grab: 0, grabCd: 0, hitCd: 0,           /* held by something; a moment's mercy after being bumped */
    home: opt.home || null     /* a dummy comes back round here, not anywhere on the map */
  };
  p.in.fire = false; p.in.ax = 0; p.in.ay = 0; p.in.az = 1;   /* the way you aim, a unit vector */
  spawnPoint(w, p);
  return p;
}
function addPlayer(w, opt) { const p = makePlayer(w, opt); w.players.push(p); return p; }
function removePlayer(w, id) { w.players = w.players.filter(p => p.id !== id); }
function getPlayer(w, id) { return w.players.find(p => p.id === id); }

/* the highest solid block in a column, or -1 */
function topAt(w, x, z) {
  for (let y = SY - 1; y >= 0; y--) if (w.vox[idx(x, y, z)] !== AIR) return y;
  return -1;
}

/* On top of whatever is highest in a column, as far from everyone as a few
   tries can manage — which spreads a round across the slabs and the floor. */
function spawnPoint(w, p) {
  let best = p.home ? nearHome(w, p.home) : null;
  /* co-op: next to somebody still standing, not as far away as can be */
  if (!best && w.mode === 'coop') {
    const mate = w.players.find(o => o !== p && !(o.downT > 0));
    if (mate) best = nearHome(w, mate);
  }
  if (!best) {
    let bestD = -1;
    for (let i = 0; i < 10; i++) {
      const x = 4 + Math.floor(Math.random() * (SX - 8)), z = 4 + Math.floor(Math.random() * (SZ - 8));
      const t = topAt(w, x, z);
      if (t < 0 || t + 3 >= SY) continue;
      let d = 1e9;
      for (const o of w.players) if (o !== p) d = Math.min(d, Math.hypot(o.x - x, o.z - z));
      if (d > bestD) { bestD = d; best = { x: x + 0.5, y: t + 1, z: z + 0.5 }; }
      if (d > 30) break;
    }
  }
  if (!best) best = { x: SX / 2, y: SURFACE + 2, z: SZ / 2 };
  p.x = best.x; p.y = best.y; p.z = best.z;
  p.vx = p.vy = p.vz = 0;
  p.teleport = (p.teleport || 0) + 1;      /* tells a predicting client to snap, not slide */
}

function nearHome(w, h) {
  for (let i = 0; i < 12; i++) {
    const x = Math.max(2, Math.min(SX - 3, Math.floor(h.x + (Math.random() * 2 - 1) * 3)));
    const z = Math.max(2, Math.min(SZ - 3, Math.floor(h.z + (Math.random() * 2 - 1) * 3)));
    const t = topAt(w, x, z);
    if (t >= 0 && t + 3 < SY) return { x: x + 0.5, y: t + 1, z: z + 0.5 };
  }
  return null;
}

/* ---------------- collision ---------------- */

const EPS = 1e-4;

/* any solid block overlapping a box — shrunk by a hair, so a box resting
   exactly on a face does not count as inside the block it rests on */
function boxSolid(w, x0, y0, z0, x1, y1, z1) {
  const ax = Math.floor(x0 + EPS), bx = Math.floor(x1 - EPS);
  const ay = Math.floor(y0 + EPS), by = Math.floor(y1 - EPS);
  const az = Math.floor(z0 + EPS), bz = Math.floor(z1 - EPS);
  for (let y = ay; y <= by; y++) for (let z = az; z <= bz; z++) for (let x = ax; x <= bx; x++)
    if (solidAt(w, x, y, z)) return true;
  return false;
}
const bodySolid = (w, b) => boxSolid(w, b.x - b.hw, b.y, b.z - b.hw, b.x + b.hw, b.y + b.h, b.z + b.hw);

/* Move along one axis; if that put the body in something, pull it back flush
   against the face it crossed. Moves are under a block a tick, so the face
   crossed is always the first one past where the body was. */
function slide(w, b, axis, d) {
  if (!d) return false;
  const was = axis === 0 ? b.x : axis === 1 ? b.y : b.z;
  if (axis === 0) b.x += d; else if (axis === 1) b.y += d; else b.z += d;
  if (!bodySolid(w, b)) return false;
  if (axis === 0) {
    const s = d > 0 ? Math.floor(b.x + b.hw - EPS) - b.hw : Math.floor(b.x - b.hw + EPS) + 1 + b.hw;
    b.x = d > 0 ? Math.max(was, s) : Math.min(was, s);
  } else if (axis === 2) {
    const s = d > 0 ? Math.floor(b.z + b.hw - EPS) - b.hw : Math.floor(b.z - b.hw + EPS) + 1 + b.hw;
    b.z = d > 0 ? Math.max(was, s) : Math.min(was, s);
  } else {
    const s = d > 0 ? Math.floor(b.y + b.h - EPS) - b.h : Math.floor(b.y + EPS) + 1;
    b.y = d > 0 ? Math.max(was, s) : Math.min(was, s);
  }
  return true;
}

/* On a world made of cubes every pebble is a wall, so a body on the ground
   that walks into a ledge one block high steps up onto it instead — as
   long as there is head room, and the ledge really is only one high. */
function climb(w, b, axis, d) {
  const y0 = b.y, a0 = axis === 0 ? b.x : b.z;
  b.y = Math.floor(b.y + EPS) + 1;
  if (bodySolid(w, b)) { b.y = y0; return false; }
  slide(w, b, axis, d);
  const a1 = axis === 0 ? b.x : b.z;
  if (Math.abs(a1 - a0) < 1e-6) { b.y = y0; return false; }
  return true;
}

/* x, then z, then y: a wall stops you sideways without stopping your fall */
function moveBody(w, b, dt) {
  /* something got built where you stand: step out of it, upward */
  for (let i = 0; i < 8 && bodySolid(w, b); i++) b.y = Math.floor(b.y + EPS) + 1;

  const ground = b.onGround;
  if (slide(w, b, 0, b.vx * dt) && !(ground && climb(w, b, 0, b.vx * dt))) b.vx = 0;
  if (slide(w, b, 2, b.vz * dt) && !(ground && climb(w, b, 2, b.vz * dt))) b.vz = 0;
  b.onGround = false;
  if (slide(w, b, 1, b.vy * dt)) {
    if (b.vy < 0) b.onGround = true;
    b.vy = 0;
  }
}

/* ---------------- movement (also run by a client to predict itself) ---------------- */

function movePlayer(w, p, dt, edges) {
  let mx = p.in.mx, mz = p.in.mz;
  const m = Math.hypot(mx, mz);
  if (m > 1) { mx /= m; mz /= m; }

  /* sharp on the ground, floaty in the air: you can still steer a jump.
     Knocked flying, you hardly steer at all until you come round. */
  /* held by the tentacles: going nowhere until they let go */
  if (p.grab > 0) { p.grab -= dt; mx = mz = 0; p.vx = p.vz = 0; }
  const stunned = p.stun > 0;
  const k = Math.min(1, (stunned ? 1.5 : p.onGround ? 18 : 5) * dt);
  p.vx += (mx * SPD - p.vx) * k;
  p.vz += (mz * SPD - p.vz) * k;
  if (m > 0.15 && !stunned && !(p.faceT > 0)) p.yaw = Math.atan2(mx, mz);
  if (stunned) p.stun -= dt;
  if (p.faceT > 0) p.faceT -= dt;

  if (edges.jump && (p.onGround || p.jumps > 0)) {
    if (w.log) w.log.push(['jump', p.id, p.onGround ? 1 : 2]);
    if (!p.onGround) p.jumps--;
    p.vy = JUMP; p.onGround = false;
  }
  p.vy = Math.max(-FALL_MAX, p.vy - G * dt);

  moveBody(w, p, dt);
  if (p.onGround) p.jumps = 1;
}

function edgesOf(p) {
  const e = { jump: p.pj || (p.in.jump && !p.prevJump) };
  p.pj = false;
  p.prevJump = p.in.jump;
  return e;
}

/* ---------------- step ---------------- */

function step(w, dt) {
  w.time += dt;
  for (const p of w.players) {
    if (p.downT > 0) {                        /* knocked out: wait, then come back somewhere else */
      p.downT -= dt;
      if (p.downT <= 0) respawn(w, p);
      continue;
    }
    if (p.bot) think(w, p, dt);
    movePlayer(w, p, dt, edgesOf(p));
    if (p.y < -16) spawnPoint(w, p);          /* cannot happen over bedrock; harmless if it does */
    p.protT -= dt; p.fireCd -= dt; p.slamCd -= dt; p.hitCd -= dt;
    if (p.grabCd > 0) p.grabCd -= dt;
    touchChests(w, p);
    if ((p.pf || p.in.fire) && p.fireCd <= 0) { shoot(w, p); p.pf = false; }
    if (p.ps) {
      if (p.slamCd <= 0) slam(w, p);
      if (p.slamCd > 0.15) p.ps = false;      /* a slam asked for well inside the wait is dropped */
    }
  }
  stepBullets(w, dt);
  stepEnemies(w, dt);
  stepVents(w, dt);
  stepShafts(w);
  stepHearts(w, dt);
  if (w.mode === 'coop' && !w.over) {
    stepWaves(w, dt);
    if (w.players.length && w.players.every(p => p.downT > 0)) finishCoop(w);
  }
  if (w.mode === 'vs' && !w.over && w.started >= 2 &&
      w.players.filter(p => p.lives !== 0).length <= 1) finish(w);
}

/* ---------------- fighting ---------------- */

/* The 2D game's fight, stood up: a pea-shooter that fires where the
   crosshair is and chips at whatever it hits, and a slam that sends
   anything in front of you flying and takes a bite out of the ground. */
const HP_MAX = 100;
const MUZZLE = 1.05;                 /* where a shot leaves you: the visor */
const FIRE_INT = 0.2;                /* five shots a second, held */
const BULLET_SPEED = 55, BULLET_LIFE = 0.75, BULLET_DMG = 10;
const SLAM_CD = 0.9, SLAM_DMG = 30, SLAM_RANGE = 2.6, SLAM_CRATER = 1.45;
const KNOCK = 15, KNOCK_UP = 9, STUN = 0.4;
const DOWN_TIME = 2.5, PROTECT = 1.5, LIVES_VS = 3;
const DOWN_COOP = 6;                 /* co-op: longer, so going down costs the team something */
const HEAL = 35, HEARTS_MAX = 3, HEART_EVERY = 9;

/* Every gun is a different way of arguing with the scenery: the scattergun
   shreds a wall, the slugger takes a bite out of it, the drill goes
   through, the ricochet comes back off it. Ammo runs out and you are back
   to the pea-shooter you started with. */
const GUNS = ['scatter', 'rapid', 'slug', 'drill', 'ricochet'];
const GUN = {
  scatter:  { name: 'SCATTERGUN', ammo: 22, cd: 0.54, pellets: 5, spread: 0.16, spd: 48, dmg: 9,  life: 0.45 },
  rapid:    { name: 'RIVETER',    ammo: 70, cd: 0.07, pellets: 1, spread: 0.035, spd: 66, dmg: 6, life: 0.7 },
  slug:     { name: 'SLUGGER',    ammo: 8,  cd: 0.95, pellets: 1, spread: 0,    spd: 46, dmg: 42, life: 1.0, crater: 1.6 },
  drill:    { name: 'DRILL BITS', ammo: 20, cd: 0.32, pellets: 1, spread: 0,    spd: 40, dmg: 14, life: 1.0, pierce: 3 },
  ricochet: { name: 'RICOCHET',   ammo: 26, cd: 0.26, pellets: 1, spread: 0.02, spd: 52, dmg: 11, life: 1.0, bounce: 3 }
};
/* Things to wear go over the block, never instead of it: you can still
   tell at a glance which colour is coming at you. */
const SKINS = ['crown', 'shades', 'stripe', 'checker', 'horns'];
const SKIN_NAME = { crown: 'A CROWN', shades: 'SHADES', stripe: 'A RACING STRIPE', checker: 'CHECKERS', horns: 'HORNS' };
/* what came out of a chest, as one number: a gun, or after the guns, a skin */
const itemName = i => i < GUNS.length ? GUN[GUNS[i]].name : SKIN_NAME[SKINS[i - GUNS.length]] || '';

const r2 = v => Math.round(v * 100) / 100;

function aimOf(p) {
  let ax = p.in.ax, ay = p.in.ay, az = p.in.az;
  const l = Math.hypot(ax, ay, az);
  if (!(l > 1e-6)) return [Math.sin(p.yaw), 0, Math.cos(p.yaw)];
  return [ax / l, ay / l, az / l];
}
/* turn to face the way you fight, and hold it a moment so walking does not swing you away */
function face(p, ax, az) {
  if (Math.hypot(ax, az) > 0.1) { p.yaw = Math.atan2(ax, az); p.faceT = 0.5; }
}

/* A fan of pellets across the aim for the scattergun, a wobble for a gun
   that fires one at a time, dead straight for the pea-shooter. */
function shoot(w, p) {
  const a = aimOf(p), g = p.gun ? GUN[p.gun] : null;
  const n = g ? g.pellets : 1, sp = g ? g.spd : BULLET_SPEED;
  let rx = a[2], rz = -a[0];
  const rl = Math.hypot(rx, rz);
  if (rl < 1e-6) { rx = 1; rz = 0; } else { rx /= rl; rz /= rl; }
  const ux = -rz * a[1], uy = rz * a[0] - rx * a[2], uz = rx * a[1];
  for (let i = 0; i < n; i++) {
    let s = 0, t = 0;
    if (g && n > 1) { s = (i / (n - 1) - 0.5) * g.spread * 2; t = (Math.random() - 0.5) * g.spread * 0.5; }
    else if (g && g.spread) { s = (Math.random() - 0.5) * g.spread * 2; t = (Math.random() - 0.5) * g.spread * 2; }
    let dx = a[0] + rx * s + ux * t, dy = a[1] + uy * t, dz = a[2] + rz * s + uz * t;
    const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    w.bullets.push({
      id: w.nextBullet++, owner: p.id, life: g ? g.life : BULLET_LIFE,
      x: p.x, y: p.y + MUZZLE, z: p.z, vx: dx * sp, vy: dy * sp, vz: dz * sp,
      g: p.gun || '', dmg: g ? g.dmg : BULLET_DMG, pierce: (g && g.pierce) || 0, bounce: (g && g.bounce) || 0
    });
  }
  /* carry the leftover of the tick over, so a fast gun fires at its own
     rate and not at whatever the 60 Hz step rounds it to */
  p.fireCd = Math.max(p.fireCd, -TICK) + (g ? g.cd : FIRE_INT);
  face(p, a[0], a[2]);
  if (g && --p.ammo <= 0) {
    p.gun = ''; p.ammo = 0; w.fx.push(['empty', p.id]);
    if (w.log) w.log.push(['empty', p.id]);     /* back to the pea-shooter, for real */
  }
}

/* where a segment first enters a body's box, or -1 */
function segBox(ox, oy, oz, dx, dy, dz, len, b, pad) {
  const lo = [b.x - b.hw - pad, b.y - pad, b.z - b.hw - pad], hi = [b.x + b.hw + pad, b.y + b.h + pad, b.z + b.hw + pad];
  const o = [ox, oy, oz], d = [dx, dy, dz];
  let t0 = 0, t1 = len;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) return -1; continue; }
    let a = (lo[i] - o[i]) / d[i], c = (hi[i] - o[i]) / d[i];
    if (a > c) { const t = a; a = c; c = t; }
    if (a > t0) t0 = a;
    if (c < t1) t1 = c;
    if (t0 > t1) return -1;
  }
  return t0;
}

/* Each tick a shot walks its stretch of line through the blocks, and checks
   it against everybody but whoever fired it, and every enemy; the nearest
   wins. Co-op has no friendly fire: your shots go through your team. */
function stepBullets(w, dt) {
  const keep = [], ff = w.mode !== 'coop';
  for (const b of w.bullets) {
    const sp = Math.hypot(b.vx, b.vy, b.vz) || 1, len = sp * dt;
    const dx = b.vx / sp, dy = b.vy / sp, dz = b.vz / sp;
    const hit = raycast(w, b.x, b.y, b.z, dx, dy, dz, len);
    let bt = hit ? hit.t : Infinity, who = null, foe = null;
    if (ff) for (const p of w.players) {
      if (p.id === b.owner || p.downT > 0) continue;
      const t = segBox(b.x, b.y, b.z, dx, dy, dz, len, p, 0.08);
      if (t >= 0 && t < bt) { bt = t; who = p; }
    }
    for (const e of w.enemies) {
      if (e.dead || e.hidden) continue;
      const t = segBox(b.x, b.y, b.z, dx, dy, dz, len, e, 0.08);
      if (t >= 0 && t < bt) { bt = t; foe = e; who = null; }
    }
    const hx = b.x + dx * bt, hy = b.y + dy * bt, hz = b.z + dz * bt;
    if (who || foe) {
      if (who) hurt(w, who, b.dmg, b.owner, hx, hy, hz, 'shot'); else hurtEnemy(w, foe, b.dmg, b.owner, hx, hy, hz);
      const t = who || foe;
      if (b.g === 'slug' && !(t.downT > 0) && !t.dead) {           /* and it shoves */
        if (who) knock(w, who, dx, dz, 9, 5, 0.3);
        else { t.vx = dx * 9; t.vz = dz * 9; t.vy = 5; t.onGround = false; t.stun = 0.4; }
      }
      continue;
    }
    if (hit) {
      if (b.g === 'slug') { carve(w, hx, hy, hz, GUN.slug.crater); w.fx.push(['boom', r2(hx), r2(hy), r2(hz), 16]); continue; }
      const m = voxAt(w, hit.x, hit.y, hit.z);
      if (b.pierce > 0 && MAT[m] && MAT[m].hp > 0) {            /* the drill: straight through */
        setVoxel(w, hit.x, hit.y, hit.z, AIR, true);
        w.fx.push(['break', hit.x, hit.y, hit.z, m]);
        b.pierce--;
        b.x = hx; b.y = hy; b.z = hz;
        b.life -= dt;
        if (b.life > 0) keep.push(b);
        continue;
      }
      damageBlock(w, hit.x, hit.y, hit.z, 1, hx, hy, hz);
      if (b.bounce > 0) {                                        /* the ricochet: off it and on */
        const vn = b.vx * hit.nx + b.vy * hit.ny + b.vz * hit.nz;
        b.vx -= 2 * vn * hit.nx; b.vy -= 2 * vn * hit.ny; b.vz -= 2 * vn * hit.nz;
        b.x = hx + hit.nx * 0.02; b.y = hy + hit.ny * 0.02; b.z = hz + hit.nz * 0.02;
        b.bounce--;
        b.life -= dt;
        if (b.life > 0) keep.push(b);
      }
      continue;
    }
    b.x += dx * len; b.y += dy * len; b.z += dz * len;
    b.life -= dt;
    if (b.life > 0) keep.push(b);
  }
  w.bullets = keep;
}

/* A shot takes a chip out of a block; enough chips and it is gone. The
   chip says where on the block it landed, so the dust flies from the face. */
function damageBlock(w, x, y, z, dmg, px, py, pz) {
  const m = voxAt(w, x, y, z);
  if (!m || !(MAT[m].hp > 0)) return false;          /* bedrock and chests shrug it off */
  const i = idx(x, y, z), d = (w.bdmg.get(i) || 0) + dmg;
  if (d >= MAT[m].hp) { setVoxel(w, x, y, z, AIR, true); w.fx.push(['break', x, y, z, m]); return true; }
  w.bdmg.set(i, d);
  w.fx.push(px == null ? ['chip', x, y, z, m] : ['chip', x, y, z, m, r2(px), r2(py), r2(pz)]);
  return false;
}

/* everything breakable within `r` of a point goes: slams, slugs, a brute
   going down, anything burrowing. Bedrock and chests stay. */
function carve(w, cx, cy, cz, r) {
  let n = 0;
  for (let y = Math.floor(cy - r); y <= Math.floor(cy + r); y++)
    for (let z = Math.floor(cz - r); z <= Math.floor(cz + r); z++)
      for (let x = Math.floor(cx - r); x <= Math.floor(cx + r); x++) {
        const m = voxAt(w, x, y, z);
        if (!m || !(MAT[m].hp > 0)) continue;
        if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy, z + 0.5 - cz) <= r && setVoxel(w, x, y, z, AIR, true)) n++;
      }
  return n;
}

function hurt(w, p, dmg, by, x, y, z, kind) {
  if (p.downT > 0) return false;
  const real = p.protT > 0 ? 0 : dmg;                 /* just back: it bounces off */
  w.fx.push(['hit', p.id, r2(x), r2(y), r2(z), by || 0, Math.ceil(real)]);
  if (w.log) w.log.push(['hit', p.id, by || 0, kind || '', Math.ceil(real)]);
  if (!real) return false;
  p.hp -= real;
  if (by && by !== p.id) { p.lastBy = by; p.lastByT = w.time; }
  if (p.hp <= 0) knockOut(w, p, kind);
  return true;
}

/* thrown: away along (dx, dz), and up; barely able to steer until you land */
function knock(w, p, dx, dz, h, up, stun) {
  const l = Math.hypot(dx, dz) || 1;
  p.vx = dx / l * h; p.vz = dz / l * h; p.vy = up; p.onGround = false; p.stun = stun;
  w.fx.push(['kb', p.id, r2(p.vx), r2(p.vy), r2(p.vz)]);
}

/* Down. Whoever hurt you last, not long ago, gets the knockout. In versus
   it costs a life, and the last one puts you out of the round. Your gun
   goes down with you; what you wear stays on. */
function knockOut(w, p, kind) {
  const killer = p.lastBy && w.time - p.lastByT < 6 ? getPlayer(w, p.lastBy) : null;
  if (killer && killer !== p) killer.kills++;
  p.deaths++;
  p.hp = 0; p.vx = p.vy = p.vz = 0; p.stun = 0; p.pf = p.ps = false; p.grab = 0;
  p.gun = ''; p.ammo = 0;
  if (p.lives > 0) p.lives--;
  if (p.lives === 0) { p.downT = Infinity; p.outAt = w.time; }
  else p.downT = w.mode === 'coop' ? DOWN_COOP : DOWN_TIME;
  w.fx.push(['ko', p.id, killer ? killer.id : 0, r2(p.x), r2(p.y + PH / 2), r2(p.z)]);
  if (w.log) w.log.push(['ko', p.id, killer ? killer.id : 0, kind || '']);
}

function respawn(w, p) {
  p.downT = 0; p.hp = HP_MAX; p.protT = PROTECT; p.stun = 0; p.grab = 0;
  p.fireCd = 0; p.slamCd = 0; p.lastBy = 0;
  spawnPoint(w, p);
  if (w.log) w.log.push(['up', p.id]);
}

/* The slam: everyone close in front of you is hurt and thrown — away from
   you and up — and the ground in front of you is cratered, deep enough to
   punch through a slab. Your own feet are left alone. In co-op it spares
   your team and is all for the enemies. */
function slam(w, p) {
  p.slamCd = SLAM_CD;
  const a = aimOf(p);
  let fx = a[0], fz = a[2];
  const fl = Math.hypot(fx, fz);
  if (fl < 0.1) { fx = Math.sin(p.yaw); fz = Math.cos(p.yaw); } else { fx /= fl; fz /= fl; }
  face(p, fx, fz);

  const inFront = q => {
    const dx = q.x - p.x, dz = q.z - p.z, dy = q.y - p.y, d = Math.hypot(dx, dz);
    if (d > SLAM_RANGE + (q.hw - PW / 2) || Math.abs(dy) > 1.8) return null;
    if (d > 0.3 && (dx * fx + dz * fz) / d < 0.35) return null;
    /* thrown mostly the way you face, a little the way they stood from you */
    let kx = fx * 0.7 + (d > 0.01 ? dx / d : fx) * 0.3, kz = fz * 0.7 + (d > 0.01 ? dz / d : fz) * 0.3;
    const kl = Math.hypot(kx, kz) || 1;
    return [kx / kl, kz / kl];
  };
  if (w.mode !== 'coop') for (const q of w.players) {
    if (q === p || q.downT > 0) continue;
    const k = inFront(q);
    if (!k) continue;
    const hit = hurt(w, q, SLAM_DMG, p.id, q.x, q.y + PH / 2, q.z, 'slam');
    if (!hit || q.downT > 0) continue;
    knock(w, q, k[0], k[1], KNOCK, KNOCK_UP, STUN);
  }
  for (const e of w.enemies) {
    if (e.dead || e.hidden) continue;
    const k = inFront(e);
    if (!k) continue;
    hurtEnemy(w, e, SLAM_DMG, p.id, e.x, e.y + e.h / 2, e.z);
    if (e.dead) continue;
    e.vx = k[0] * KNOCK; e.vz = k[1] * KNOCK; e.vy = KNOCK_UP; e.onGround = false; e.stun = 0.6; e.burrow = 0;
  }

  const cx = p.x + fx * 1.6, cz = p.z + fz * 1.6;
  carve(w, cx, p.y + 0.2, cz, SLAM_CRATER);
  w.fx.push(['slam', p.id, r2(cx), r2(p.y), r2(cz)]);
}

/* Hearts turn up on top of the ground now and then (not in co-op, where
   the waves bring them), fall if the ground under them goes, and heal
   whoever walks into one, if they need it. */
function dropHeart(w, x, y, z) { w.items.push({ id: w.nextItem++, x, y, z }); }
function heartSomewhere(w) {
  const x = 4 + Math.floor(Math.random() * (SX - 8)), z = 4 + Math.floor(Math.random() * (SZ - 8));
  const t = topAt(w, x, z);
  if (t >= 0 && t + 2 < SY) dropHeart(w, x + 0.5, t + 1, z + 0.5);
}
function stepHearts(w, dt) {
  if (w.mode !== 'coop') {
    w.heartT -= dt;
    if (w.heartT <= 0) {
      w.heartT = HEART_EVERY;
      if (w.items.length < HEARTS_MAX) heartSomewhere(w);
    }
  }
  const keep = [];
  for (const it of w.items) {
    const fx = Math.floor(it.x), fz = Math.floor(it.z);
    if (solidAt(w, fx, Math.floor(it.y), fz)) it.y = Math.floor(it.y) + 1;          /* built over: up it comes */
    const below = Math.ceil(it.y - 1e-6) - 1;
    if (below >= 0 && !solidAt(w, fx, below, fz)) it.y = Math.max(below, it.y - 8 * dt);
    let taken = false;
    for (const p of w.players) {
      if (p.downT > 0 || p.hp >= HP_MAX) continue;
      if (Math.abs(p.x - it.x) < 0.75 && Math.abs(p.z - it.z) < 0.75 && it.y > p.y - 0.6 && it.y < p.y + PH) {
        p.hp = Math.min(HP_MAX, p.hp + HEAL);
        w.fx.push(['heal', p.id, r2(it.x), r2(it.y), r2(it.z)]);
        taken = true; break;
      }
    }
    if (!taken) keep.push(it);
  }
  w.items = keep;
}

/* a practice dummy: stands about, wanders a little, hops now and then */
function think(w, p, dt) {
  p.botT -= dt;
  if (p.botT > 0) return;
  p.botT = 0.8 + Math.random() * 2;
  if (Math.random() < 0.5) { p.in.mx = 0; p.in.mz = 0; }
  else { const a = Math.random() * Math.PI * 2; p.in.mx = Math.sin(a) * 0.45; p.in.mz = Math.cos(a) * 0.45; }
  if (Math.random() < 0.2) p.pj = true;
}

/* Versus is over when one block is left standing (or none). First place
   is whoever is still in; after that, whoever lasted longest. */
function finish(w) {
  w.over = true;
  const order = w.players.slice().sort((a, b) =>
    ((a.lives === 0) - (b.lives === 0)) || (b.outAt - a.outAt) || (b.kills - a.kills));
  w.result = {
    mode: 'vs',
    players: order.map((p, i) => ({ id: p.id, name: p.name, color: p.color, kills: p.kills, score: p.score, place: i + 1 }))
  };
}

/* ---------------- what is in the ground ---------------- */

/* Buried treasure: chests sealed into the ground, so the only way to one is
   to dig it out. A chest is a block like any other, so the ground hides it
   until you have taken the dirt off it. Walk into one and it opens. */
const CHESTS = 10, CHEST_APART = 14;

/* the top of the ground in a column: the first block, coming down from
   above the hills, with ground under it too — so not a floating slab */
function groundTop(w, x, z) {
  for (let y = SURFACE + 12; y > BEDROCK; y--) {
    const m = voxAt(w, x, y, z);
    if (m !== AIR && m !== SLAB && voxAt(w, x, y - 1, z) !== AIR) return y;
  }
  return BEDROCK - 1;
}

const NATURAL = m => m === SOIL || m === DIRT || m === STONE || m === DEEP;
function sealed(w, x, y, z) {
  if (!NATURAL(voxAt(w, x, y, z))) return false;
  for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
    const m = voxAt(w, x + dx, y + dy, z + dz);
    if (m === AIR || m === CHEST) return false;
  }
  return true;
}

/* Shallow mostly, with a long tail down, and spread out so one trench does
   not turn up the lot. `record` puts them on the wire (a top-up mid-round).
   `rand` is the world's own dice when it is first made, so one seed is one
   world, chests and all. */
function buryChests(w, n, record, rand) {
  const R = rand || Math.random;
  for (let tries = 0; n > 0 && tries < 400; tries++) {
    const x = 6 + Math.floor(R() * (SX - 12)), z = 6 + Math.floor(R() * (SZ - 12));
    const g = groundTop(w, x, z);
    if (g < BEDROCK + 6) continue;
    const y = g - (2 + Math.floor(Math.pow(R(), 2.2) * (g - BEDROCK - 4)));
    if (y <= BEDROCK) continue;
    if (w.chests.some(c => Math.hypot(c.x - x, c.z - z) < CHEST_APART)) continue;
    if (!sealed(w, x, y, z)) continue;
    setVoxel(w, x, y, z, CHEST, record);
    w.chests.push({ x, y, z });
    n--;
  }
}

function touchChests(w, p) {
  const x0 = Math.floor(p.x - p.hw - 0.2), x1 = Math.floor(p.x + p.hw + 0.2);
  const z0 = Math.floor(p.z - p.hw - 0.2), z1 = Math.floor(p.z + p.hw + 0.2);
  const y0 = Math.floor(p.y - 0.2), y1 = Math.floor(p.y + p.h - 0.01);
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++)
    if (voxAt(w, x, y, z) === CHEST) openChest(w, p, x, y, z);
}

/* A gun, or something to wear, and you do not get to choose — unless the
   chest was put there with something in it: the story's own, an `item` on
   its w.chests entry (a gun or a skin, by name), which is what it gives,
   every time. The story log says which chest it was and what came out. */
function openChest(w, p, x, y, z) {
  const c = w.chests.find(o => o.x === x && o.y === y && o.z === z) || null;
  setVoxel(w, x, y, z, AIR, true);
  w.chests = w.chests.filter(o => o !== c && (o.x !== x || o.y !== y || o.z !== z));
  const gi = c && c.item ? GUNS.indexOf(c.item) : -1, si = c && c.item ? SKINS.indexOf(c.item) : -1;
  let item;
  if (gi >= 0 || (si < 0 && Math.random() < 0.55)) {
    const i = gi >= 0 ? gi : Math.floor(Math.random() * GUNS.length);
    p.gun = GUNS[i]; p.ammo = GUN[GUNS[i]].ammo; p.fireCd = 0;
    item = i;
  } else {
    /* a skin you are already wearing is no prize; one re-roll fixes that */
    let i = si;
    if (i < 0) {
      i = Math.floor(Math.random() * SKINS.length);
      if (SKINS[i] === p.skin) i = Math.floor(Math.random() * SKINS.length);
    }
    p.skin = SKINS[i];
    item = GUNS.length + i;
  }
  w.fx.push(['chest', x, y, z, p.id, item]);
  if (w.log) w.log.push(['loot', p.id, c && c.id || 0, item]);
}

/* ---------------- enemies ---------------- */

/* Grey and bone, so a coloured block is always a player. Sizes in blocks,
   speeds in blocks a second. The mole lives in the earth: long and low. */
const ENEMY = {
  walker: { hw: 0.32, h: 1.4,  hp: 45,  spd: 4.2, dmg: 8,  pts: 120 },
  brute:  { hw: 0.52, h: 2.0,  hp: 115, spd: 2.6, dmg: 15, pts: 260 },
  hopper: { hw: 0.28, h: 1.0,  hp: 35,  spd: 5.4, dmg: 7,  pts: 150 },
  flyer:  { hw: 0.38, h: 0.76, hp: 30,  spd: 3.6, dmg: 10, pts: 200, fly: true },
  mole:   { hw: 0.5,  h: 0.8,  hp: 70,  spd: 4.4, dmg: 13, pts: 240 }
};
const EKINDS = ['walker', 'brute', 'hopper', 'flyer', 'mole'];
const MOLES = 4, MOLE_APART = 24, MOLE_SENSE = 10, MOLE_BURROW = 4;
const DIG_SPD = 5;                   /* how fast anything swims through the earth */
const BORE = 0.95;                   /* the tunnel it leaves */
const STUCK_T = 4;                   /* going nowhere this long and it digs instead */

function makeEnemy(w, kind, x, y, z, hidden) {
  const T = ENEMY[kind];
  return {
    id: w.nextEnemy++, kind, x, y, z, vx: 0, vy: 0, vz: 0, hw: T.hw, h: T.h,
    yaw: Math.random() * Math.PI * 2, hp: T.hp, onGround: false,
    flash: 0, stun: 0, hopT: Math.random(), jumpCd: 0, bob: Math.random() * 6,
    burrow: 0, burrowT: 0, hunt: false, up: false, boreT: 0,
    ax: x, ay: y, az: z, stuckT: 0, hidden: !!hidden, dead: false
  };
}

/* the fraction of an enemy's box that is open air */
function bareOf(w, e) {
  let n = 0, air = 0;
  for (let y = Math.floor(e.y + EPS); y <= Math.floor(e.y + e.h - EPS); y++)
    for (let z = Math.floor(e.z - e.hw + EPS); z <= Math.floor(e.z + e.hw - EPS); z++)
      for (let x = Math.floor(e.x - e.hw + EPS); x <= Math.floor(e.x + e.hw - EPS); x++) {
        n++;
        if (!solidAt(w, x, y, z)) air++;
      }
  return n ? air / n : 1;
}

/* Asleep in the earth, well apart and deep enough that you meet them by
   digging rather than by walking past. A sleeping mole is not in the world:
   nothing hits it, nothing draws it, nothing sends it over the wire. */
function buryMoles(w, n, rand) {
  const T = ENEMY.mole, R = rand || Math.random;
  for (let tries = 0; n > 0 && tries < 200; tries++) {
    const x = 8 + R() * (SX - 16), z = 8 + R() * (SZ - 16);
    const g = groundTop(w, Math.floor(x), Math.floor(z));
    const y = BEDROCK + 3 + Math.floor(R() * Math.max(1, g - BEDROCK - 10));
    if (y + T.h > g - 6) continue;
    if (w.enemies.some(o => o.kind === 'mole' && Math.hypot(o.x - x, o.z - z) < MOLE_APART)) continue;
    const e = makeEnemy(w, 'mole', x, y, z, true);
    if (bareOf(w, e) > 0) { w.nextEnemy--; continue; }
    w.enemies.push(e);
    n--;
  }
}

/* who an enemy goes after: the nearest player standing — never one the
   story has put somewhere to wait (Gary, Tready) */
function nearestUp(w, x, y, z) {
  let best = null, bd = Infinity;
  for (const p of w.players) {
    if (p.downT > 0 || p.untargetable) continue;
    const d = Math.hypot(p.x - x, p.y - y, p.z - z);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

function hurtEnemy(w, e, dmg, by, x, y, z) {
  if (e.dead || e.hidden) return false;
  e.hp -= dmg; e.flash = 0.12;
  w.fx.push(['eh', e.id, r2(x), r2(y), r2(z), by || 0]);
  if (e.hp <= 0) killEnemy(w, e, by);
  return true;
}

function killEnemy(w, e, by) {
  if (e.dead) return;
  e.dead = true;
  const pts = ENEMY[e.kind].pts;
  w.kills++; w.score += pts;
  const p = by ? getPlayer(w, by) : null;
  if (p) { p.score += pts; p.kills++; }
  w.fx.push(['ek', e.id, EKINDS.indexOf(e.kind), r2(e.x), r2(e.y + e.h / 2), r2(e.z), by || 0, pts]);
  if (w.log) w.log.push(['ek', e.id, by || 0]);
  /* the heavy ones go off loudly enough to take the floor with them */
  if (e.kind === 'brute') { carve(w, e.x, e.y - 0.2, e.z, 1.9); w.fx.push(['boom', r2(e.x), r2(e.y + 0.3), r2(e.z), 20]); }
  if (Math.random() < 0.28) dropHeart(w, e.x, e.y + 0.5, e.z);
}

/* It notices two things: its earth being dug away, and company down here.
   Somebody walking about on the surface is somebody else's problem. */
function wakeMole(w, e) {
  let near = false;
  for (const p of w.players)
    if (!(p.downT > 0) && p.y < SURFACE - 2 && Math.hypot(p.x - e.x, p.y - e.y, p.z - e.z) < MOLE_SENSE) near = true;
  if (!near && bareOf(w, e) < 0.25) return;
  e.hidden = false; e.burrow = MOLE_BURROW; e.burrowT = 0; e.hunt = true; e.up = false;
  w.fx.push(['mole', r2(e.x), r2(e.y + e.h / 2), r2(e.z)]);
}

function stepEnemies(w, dt) {
  for (const e of w.enemies) {
    if (e.dead) continue;
    if (e.flash > 0) e.flash -= dt;
    if (e.hidden) { wakeMole(w, e); continue; }
    const tg = nearestUp(w, e.x, e.y, e.z);
    if (e.burrow > 0) burrowStep(w, e, dt, tg);
    else if (ENEMY[e.kind].fly) flyStep(w, e, dt, tg);
    else walkStep(w, e, dt, tg);
    touch(w, e);
    if (e.y < -8) { e.dead = true; if (w.log) w.log.push(['elost', e.id]); }   /* gone, but nobody beat it */
  }
  w.enemies = w.enemies.filter(e => !e.dead);
}

/* Straight at the nearest player, stepping up what can be stepped up and
   jumping what cannot. Walls three high stop them — for a while. */
function walkStep(w, e, dt, tg) {
  const T = ENEMY[e.kind];
  let dx = 0, dz = 0, dist = 0;
  if (tg) { dx = tg.x - e.x; dz = tg.z - e.z; dist = Math.hypot(dx, dz); }
  if (e.stun > 0) e.stun -= dt;
  else if (tg && dist > 0.4) {
    const k = Math.min(1, (e.onGround ? 10 : 3) * dt);
    e.vx += (dx / dist * T.spd - e.vx) * k; e.vz += (dz / dist * T.spd - e.vz) * k;
    e.yaw = Math.atan2(dx, dz);
  } else if (e.onGround) { const k = Math.min(1, 8 * dt); e.vx -= e.vx * k; e.vz -= e.vz * k; }
  if (e.kind === 'hopper' && e.onGround && e.stun <= 0) {
    e.hopT -= dt;
    if (e.hopT <= 0) { e.vy = 11; e.onGround = false; e.hopT = 0.9 + Math.random() * 0.7; }
  }
  e.vy = Math.max(-FALL_MAX, e.vy - G * dt);
  const want = Math.hypot(e.vx, e.vz) * dt, x0 = e.x, z0 = e.z;
  moveBody(w, e, dt);
  e.jumpCd -= dt;
  if (e.onGround && e.stun <= 0 && want > 0.02 && Math.hypot(e.x - x0, e.z - z0) < want * 0.3 && e.jumpCd <= 0) {
    e.vy = JUMP; e.onGround = false; e.jumpCd = 0.7;
  }
  stuck(e, dt, tg);
}

/* in the air, after you, over whatever is in the way */
function flyStep(w, e, dt, tg) {
  const T = ENEMY[e.kind];
  e.bob += dt * 3;
  if (e.stun > 0) { e.stun -= dt; e.vy -= G * 0.5 * dt; }
  else if (tg) {
    const dx = tg.x - e.x, dy = tg.y + 1 - (e.y + e.h / 2), dz = tg.z - e.z, d = Math.hypot(dx, dy, dz) || 1;
    const k = Math.min(1, dt * 2);
    e.vx += (dx / d * T.spd - e.vx) * k;
    e.vy += (dy / d * T.spd + Math.sin(e.bob) * 1.2 - e.vy) * k;
    e.vz += (dz / d * T.spd - e.vz) * k;
    e.yaw = Math.atan2(dx, dz);
  } else { const k = Math.min(1, dt * 2); e.vx -= e.vx * k; e.vy -= e.vy * k; e.vz -= e.vz * k; }
  const want = Math.hypot(e.vx, e.vz) * dt, x0 = e.x, z0 = e.z;
  moveBody(w, e, dt);
  if (want > 0.02 && Math.hypot(e.x - x0, e.z - z0) < want * 0.3) e.vy = Math.max(e.vy, 4);
  stuck(e, dt, tg);
}

/* Pacing the same few blocks with somebody to get to means walled in or
   buried — and in co-op one trapped enemy would hold the wave open for
   good. So it digs: in a world where everything digs, so do they. */
function stuck(e, dt, tg) {
  if (Math.hypot(e.x - e.ax, e.y - e.ay, e.z - e.az) > 2.5) { e.ax = e.x; e.ay = e.y; e.az = e.z; e.stuckT = 0; return; }
  if (!tg || Math.hypot(tg.x - e.x, tg.y - e.y, tg.z - e.z) < 2.5) { e.stuckT = 0; return; }
  e.stuckT += dt;
  if (e.stuckT > STUCK_T) { e.stuckT = 0; e.burrow = 3; e.burrowT = 0; e.hunt = false; e.up = false; }
}

/* Through the earth, straight at you, gravity and walls be damned, leaving
   a tunnel. A mole that has just woken breaks cover the moment it can see
   you; anything else digs until it is out, or close. Out of time and still
   underground, it heads for the surface instead of setting in the rock. */
function burrowStep(w, e, dt, tg) {
  e.burrow -= dt; e.burrowT += dt;
  let tx, ty, tz;
  if (e.up || !tg) { tx = e.x; ty = SURFACE + 2; tz = e.z; }
  else { tx = tg.x; ty = tg.y + 0.2; tz = tg.z; }
  const dx = tx - e.x, dy = ty - e.y, dz = tz - e.z, d = Math.hypot(dx, dy, dz) || 1;
  const k = Math.min(1, dt * 4);
  e.vx += (dx / d * DIG_SPD - e.vx) * k; e.vy += (dy / d * DIG_SPD - e.vy) * k; e.vz += (dz / d * DIG_SPD - e.vz) * k;
  e.x = Math.max(e.hw + 0.01, Math.min(SX - e.hw - 0.01, e.x + e.vx * dt));
  e.y = Math.max(BEDROCK, Math.min(SY - e.h - 1, e.y + e.vy * dt));
  e.z = Math.max(e.hw + 0.01, Math.min(SZ - e.hw - 0.01, e.z + e.vz * dt));
  if (Math.hypot(dx, dz) > 0.2) e.yaw = Math.atan2(dx, dz);
  e.boreT -= dt;
  if (e.boreT <= 0) { e.boreT = 0.12; carve(w, e.x, e.y + e.h / 2, e.z, BORE); }

  let done = false;
  if (e.up) done = e.y >= SURFACE - 1 || e.burrow <= 0;
  else if (tg && Math.hypot(tg.x - e.x, tg.y - e.y, tg.z - e.z) < 1.6) done = true;
  else if (e.hunt && tg && e.burrowT > 0.5) {
    const cy = e.y + e.h / 2, ex = tg.x - e.x, ey = tg.y + 0.8 - cy, ez = tg.z - e.z, l = Math.hypot(ex, ey, ez);
    done = !raycast(w, e.x, cy, e.z, ex / l, ey / l, ez / l, l);
  }
  if (!done && e.burrow <= 0) {
    if (e.y < SURFACE - 2) { e.up = true; e.burrow = 8; return; }
    done = true;
  }
  if (!done) return;
  e.burrow = 0; e.up = false; e.hunt = false;
  e.vx *= 0.3; e.vz *= 0.3; e.vy = 7; e.onGround = false;
  carve(w, e.x, e.y + e.h / 2, e.z, 1.3);
  e.ax = e.x; e.ay = e.y; e.az = e.z; e.stuckT = 0;
  w.fx.push(['pop', r2(e.x), r2(e.y + e.h / 2), r2(e.z)]);
}

/* bumping into one hurts, and shoves you off it */
function touch(w, e) {
  const T = ENEMY[e.kind];
  for (const p of w.players) {
    if (p.downT > 0 || p.hitCd > 0) continue;
    if (Math.abs(p.x - e.x) < p.hw + e.hw + 0.08 && Math.abs(p.z - e.z) < p.hw + e.hw + 0.08 &&
        p.y < e.y + e.h + 0.05 && p.y + p.h > e.y - 0.05) {
      p.hitCd = 0.8;
      if (!hurt(w, p, T.dmg, 0, p.x, p.y + PH / 2, p.z) || p.downT > 0) continue;
      knock(w, p, p.x - e.x || 0.01, p.z - e.z, 7, 6, 0.25);
    }
  }
}

/* ---------------- co-op: the waves ---------------- */

const WAVE_FIRST = 4, WAVE_BREAK = 8;   /* seconds before the first wave, and between waves: time to build */

/* Sleeping moles are scenery until something wakes them, so they do not
   hold a wave open; an awake one does, and an awake one can be killed.
   A cleared wave scores, heals, brings back whoever is down, and buries
   more for the next. */
function stepWaves(w, dt) {
  if (w.enemies.some(e => !e.hidden)) return;
  if (w.waveT < 0) {
    w.waveT = WAVE_BREAK;
    if (w.wave > 0) {
      w.score += 250;
      for (const p of w.players) { if (p.downT > 0) respawn(w, p); else p.hp = Math.min(HP_MAX, p.hp + 15); }
      buryChests(w, CHESTS - w.chests.length, true);
      buryMoles(w, MOLES - w.enemies.filter(e => e.hidden).length);
      w.fx.push(['clear', w.wave]);
    }
  }
  w.waveT -= dt;
  if (w.waveT <= 0) { spawnWave(w); w.waveT = -1; }
}

function spawnWave(w) {
  w.wave++;
  const up = w.players.filter(p => !(p.downT > 0));
  const heads = Math.max(1, w.players.length);
  const n = Math.min(3 + w.wave + (heads - 1) * 2, 8 + heads * 3);
  for (let i = 0; i < n; i++) {
    let kind = 'walker';
    const r = Math.random();
    if (w.wave >= 2 && r < 0.22) kind = 'hopper';
    else if (w.wave >= 3 && r < 0.42) kind = 'brute';
    else if (w.wave >= 4 && r < 0.60) kind = 'flyer';
    const at = spawnNear(w, up, kind);
    w.enemies.push(makeEnemy(w, kind, at.x, at.y, at.z));
    w.fx.push(['spawn', r2(at.x), r2(at.y), r2(at.z)]);
  }
  for (let i = 0; i < 1 + w.players.length; i++) heartSomewhere(w);
  w.fx.push(['wave', w.wave]);
}

/* close enough to someone to be a threat, far enough not to be a cheap shot */
function spawnNear(w, up, kind) {
  const t = up.length ? up[Math.floor(Math.random() * up.length)] : { x: SX / 2, z: SZ / 2 };
  for (let i = 0; i < 30; i++) {
    const a = Math.random() * Math.PI * 2, d = 16 + Math.random() * 10;
    const x = Math.floor(t.x + Math.sin(a) * d), z = Math.floor(t.z + Math.cos(a) * d);
    if (x < 3 || z < 3 || x >= SX - 3 || z >= SZ - 3) continue;
    const top = topAt(w, x, z);
    if (top < 0 || top + 12 >= SY) continue;
    return { x: x + 0.5, y: top + 1 + (kind === 'flyer' ? 5 + Math.random() * 5 : 0), z: z + 0.5 };
  }
  return { x: SX / 2, y: SURFACE + 3, z: SZ / 2 };
}

/* the run is over when the whole team is down at once */
function finishCoop(w) {
  w.over = true;
  const order = w.players.slice().sort((a, b) => (b.score - a.score) || (b.kills - a.kills));
  w.result = {
    mode: 'coop', wave: w.wave, score: w.score, kills: w.kills,
    players: order.map((p, i) => ({ id: p.id, name: p.name, color: p.color, kills: p.kills, score: p.score, place: i + 1 }))
  };
}

/* ---------------- what comes out of the hole ---------------- */

/* Bore a shaft all the way down to the bedrock and something may come up
   out of it. Four of them change the fight; the palm is scenery. */
const VENTS = ['lava', 'tentacle', 'portal', 'bath', 'palm'];
const VENT_LIFE = { lava: 13, tentacle: 11, portal: 18, bath: 20, palm: 26 };
const VENT_CHANCE = 0.5, VENT_MAX = 4, VENT_GAP = 2.5, VENT_APART = 12;
const VENT_RISE = 1.2;               /* it climbs out before it bites */
const LAVA_RISE = 3;                 /* seconds for lava to fill the shaft to the lip */

/* how high the lava has come up the shaft */
function lavaLevel(v) { return BEDROCK + (v.top + 0.6 - BEDROCK) * Math.min(1, v.t / LAVA_RISE); }

/* a column dug clear from the bedrock up through the ground */
function shaftOpen(w, x, z) {
  for (let y = BEDROCK; y < SURFACE - 1; y++) if (voxAt(w, x, y, z) !== AIR) return false;
  return true;
}

/* every block taken out just above the bedrock is a shaft that may have
   broken through; rolled here, never on a client */
function stepShafts(w) {
  const s = w.shafts;
  if (!s) return;                      /* a world with nothing under it (the story's) */
  for (let i = 0; i < s.length; i += 2) openVent(w, s[i], s[i + 1]);
  s.length = 0;
}

function openVent(w, x, z, kind) {
  if (!kind) {
    if (w.time < w.ventT || w.vents.length >= VENT_MAX) return null;
    if (!shaftOpen(w, x, z)) return null;
    if (w.vents.some(v => Math.hypot(v.x - x - 0.5, v.z - z - 0.5) < VENT_APART)) return null;
    w.ventT = w.time + VENT_GAP;
    if (Math.random() > VENT_CHANCE) return null;
    kind = VENTS[Math.floor(Math.random() * VENTS.length)];
  }
  /* the lip of the shaft: the ground around it */
  let top = SURFACE;
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]])
    top = Math.max(top, groundTop(w, x + dx, z + dz) + 1);
  top = Math.min(top, SURFACE + 8);
  const v = { id: w.nextVent++, kind, x: x + 0.5, z: z + 0.5, top, t: 0, life: VENT_LIFE[kind], cool: 0 };
  w.vents.push(v);
  w.fx.push(['vent', v.id, VENTS.indexOf(kind), v.x, v.z, top]);
  return v;
}

/* Lava burns whatever is in it — the block that dug the hole included, and
   the enemies too. The tentacles hurt and hold. The portal takes you up.
   The hot spring heals players and nothing else. The palm does nothing,
   on purpose. */
function stepVents(w, dt) {
  for (const v of w.vents) {
    v.t += dt; v.life -= dt;
    if (v.life <= 0) { v.dead = true; continue; }
    const near = (b, r, y0, y1) => Math.hypot(b.x - v.x, b.z - v.z) < r + b.hw && b.y < y1 && b.y + b.h > y0;
    const foes = w.enemies.filter(e => !e.dead && !e.hidden);

    /* Lava wells up the shaft — carrying whoever is down there up with it,
       burning all the way — and spills over the lip, where it burns and
       throws anything standing in it. */
    if (v.kind === 'lava') {
      const lvl = lavaLevel(v), full = v.t >= LAVA_RISE;
      const inShaft = b => near(b, 0.5, BEDROCK, lvl);
      const inPool = b => full && near(b, 2.3, v.top - 0.6, v.top + 1);
      for (const p of w.players) {
        if (p.downT > 0) continue;
        const sh = inShaft(p);
        if (sh) { p.vy = Math.max(p.vy, 12); p.onGround = false; }
        if (p.hitCd > 0 || v.t < 0.4 || !(sh || inPool(p))) continue;
        p.hitCd = 0.8;
        if (hurt(w, p, 14, 0, p.x, p.y + 0.4, p.z) && !(p.downT > 0) && !sh) knock(w, p, p.x - v.x || 0.01, p.z - v.z, 6, 13, 0.2);
      }
      for (const e of foes) if (inShaft(e) || inPool(e)) { e.hp -= 60 * dt; e.flash = 0.12; if (e.hp <= 0) killEnemy(w, e, 0); }
      continue;
    }
    if (v.kind === 'palm' || v.t < VENT_RISE) continue;

    if (v.kind === 'tentacle') {
      const inReach = b => near(b, 2.6, v.top - 3, v.top + 4.5);
      for (const p of w.players) {
        if (p.downT > 0 || p.hitCd > 0 || p.grabCd > 0 || !inReach(p)) continue;
        p.hitCd = 1;
        if (!hurt(w, p, 9, 0, p.x, p.y + 0.8, p.z) || p.downT > 0) continue;
        p.grab = 0.9; p.grabCd = 2.2;                /* a short hold, then long enough off to walk away */
        w.fx.push(['grab', p.id]);
      }
      for (const e of foes) if (inReach(e)) { e.hp -= 26 * dt; e.flash = 0.1; if (e.hp <= 0) killEnemy(w, e, 0); }

    } else if (v.kind === 'portal') {
      if (v.cool > 0) { v.cool -= dt; continue; }
      for (const p of w.players) {
        if (p.downT > 0 || !near(p, 0.9, BEDROCK, BEDROCK + 2.6)) continue;
        topOut(w, p);
        v.cool = 1.2;                                /* it needs a moment between rides */
        break;
      }

    } else if (v.kind === 'bath') {
      for (const p of w.players) {
        if (p.downT > 0 || p.hp >= HP_MAX || !near(p, 1.2, BEDROCK, BEDROCK + 1.6)) continue;
        p.hp = Math.min(HP_MAX, p.hp + 16 * dt);
        p.bathT = (p.bathT || 0) + dt;
        if (p.bathT >= 1) { p.bathT = 0; w.fx.push(['bath', p.id]); }
      }
    }
  }
  w.vents = w.vents.filter(v => !v.dead);
}

/* out of the hole and back into the sky, over one of the high slabs, falling */
function topOut(w, p) {
  const hs = w.highs && w.highs.length ? w.highs : [{ x: SX / 2, y: SURFACE + 10, z: SZ / 2, w: 4, d: 4 }];
  const s = hs[Math.floor(Math.random() * hs.length)];
  p.x = s.x + (Math.random() - 0.5) * Math.max(0, s.w - 2);
  p.z = s.z + (Math.random() - 0.5) * Math.max(0, s.d - 2);
  p.y = s.y + 7;
  p.vx = p.vy = p.vz = 0; p.jumps = 1; p.grab = 0;
  p.protT = Math.max(p.protT, 1.1);
  p.teleport++;
  w.fx.push(['top', p.id, r2(p.x), r2(p.y), r2(p.z)]);
}

/* ---------------- looking along a line ---------------- */

/* Walk a ray through the grid one block at a time (Amanatides & Woo): the
   first solid block, the face it was entered through, and how far along.
   The camera uses it to stay out of walls; building will use it to aim. */
function raycast(w, ox, oy, oz, dx, dy, dz, max) {
  let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
  const tdx = dx ? Math.abs(1 / dx) : Infinity, tdy = dy ? Math.abs(1 / dy) : Infinity, tdz = dz ? Math.abs(1 / dz) : Infinity;
  let tx = dx ? (dx > 0 ? x + 1 - ox : ox - x) * tdx : Infinity;
  let ty = dy ? (dy > 0 ? y + 1 - oy : oy - y) * tdy : Infinity;
  let tz = dz ? (dz > 0 ? z + 1 - oz : oz - z) * tdz : Infinity;
  let t = 0, nx = 0, ny = 0, nz = 0;
  while (t <= max) {
    if (voxAt(w, x, y, z) !== AIR) return { t, x, y, z, nx, ny, nz };
    if (tx < ty && tx < tz) { x += sx; t = tx; tx += tdx; nx = -sx; ny = 0; nz = 0; }
    else if (ty < tz) { y += sy; t = ty; ty += tdy; nx = 0; ny = -sy; nz = 0; }
    else { z += sz; t = tz; tz += tdz; nx = 0; ny = 0; nz = -sz; }
  }
  return null;
}

/* ---------------- digging and building ---------------- */

/* You reach five blocks from your eyes, and your eyes are where the camera
   looks from. Every dug block is one block in hand; every built block is
   one out of it. */
const REACH = 5;
const EYE = 1.35;
const INV_START = 30, INV_MAX = 999;

/* What you can build. It is all still whole blocks, so collision and the
   mesher never learn a new shape: a piece is a pattern laid down in one go,
   set out from where you stand and the way you look. One tap puts up cover,
   or a bridge, or a way up — no aiming at a phone screen. */
const PIECES = [
  { id: 'block',  label: 'BLOCK' },    /* one, where you aim */
  { id: 'wall',   label: 'WALL' },     /* three across and three high, in front of you */
  { id: 'floor',  label: 'FLOOR' },    /* three by three at your feet, out ahead: a bridge */
  { id: 'stairs', label: 'STAIRS' }    /* three wide, three steps up, away from you */
];
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];      /* +x, +z, -x, -z */

/* the way you look, snapped to the nearest of the four */
function dirOf(fx, fz) { return Math.abs(fx) >= Math.abs(fz) ? (fx >= 0 ? 0 : 2) : (fz >= 0 ? 1 : 3); }

/* where a piece starts: the first row of blocks in front of you that your
   body is not in, at the height of your feet */
function anchorOf(p, dir) {
  const f = DIRS[dir & 3];
  let ax = Math.floor(p.x), az = Math.floor(p.z);
  if (f[0] > 0) ax = Math.floor(p.x + p.hw - EPS) + 1; else if (f[0] < 0) ax = Math.floor(p.x - p.hw + EPS) - 1;
  if (f[1] > 0) az = Math.floor(p.z + p.hw - EPS) + 1; else if (f[1] < 0) az = Math.floor(p.z - p.hw + EPS) - 1;
  return [ax, Math.floor(p.y + EPS), az];
}

/* every block a piece covers, whether or not there is room for it */
function pieceCells(kind, ax, ay, az, dir) {
  if (kind === 0) return [[ax, ay, az]];
  const f = DIRS[dir & 3], rx = -f[1], rz = f[0];       /* across: the forward turned a quarter */
  const out = [];
  for (let a = -1; a <= 1; a++) for (let k = 0; k < 3; k++) {
    if (kind === 1) out.push([ax + rx * a, ay + k, az + rz * a]);
    else if (kind === 2) out.push([ax + f[0] * k + rx * a, ay - 1, az + f[1] * k + rz * a]);
    else out.push([ax + f[0] * k + rx * a, ay + k, az + f[1] * k + rz * a]);
  }
  return out;
}

/* nobody gets a block built through them */
function overlapsBody(x, y, z, bodies) {
  for (const b of bodies) {
    if (b.x + b.hw - EPS > x && b.x - b.hw + EPS < x + 1 &&
        b.y + b.h - EPS > y && b.y + EPS < y + 1 &&
        b.z + b.hw - EPS > z && b.z - b.hw + EPS < z + 1) return true;
  }
  return false;
}
function canPlace(w, x, y, z, bodies) {
  if (x < 0 || y < 0 || z < 0 || x >= SX || y >= SY || z >= SZ) return false;
  if (w.vox[idx(x, y, z)] !== AIR) return false;
  return !overlapsBody(x, y, z, bodies);
}
function canDig(w, x, y, z) {
  const m = voxAt(w, x, y, z);
  return m !== AIR && MAT[m].dig > 0;
}

/* within reach: the nearest point of the block, from your eyes */
function inReach(p, x, y, z, slack) {
  const ex = p.x, ey = p.y + EYE, ez = p.z;
  const nx = Math.max(x, Math.min(x + 1, ex)), ny = Math.max(y, Math.min(y + 1, ey)), nz = Math.max(z, Math.min(z + 1, ez));
  return Math.hypot(nx - ex, ny - ey, nz - ez) <= REACH + (slack || 0);
}
/* a piece is set out from where you stand, so it has to start next to you */
function nearFeet(p, ax, ay, az, slack) {
  slack = slack || 0;
  return Math.hypot(ax + 0.5 - p.x, az + 0.5 - p.z) <= 2.2 + slack &&
         Math.abs(ay - Math.floor(p.y + EPS)) <= 1 + slack;
}

/* The server's check that nobody digs or builds faster than the game lets
   them: a store of working time that fills at one second a second, and that
   every dig and build draws on. It holds a second and a bit, so a few
   actions that arrive bunched up after a network hiccup still go through.
   Leave `now` out (solo play, a client guessing ahead) and nothing is paced. */
const WORK_MAX = 1.25;
function pace(p, now, cost) {
  if (now == null) return true;
  p.work = Math.min(WORK_MAX, p.work + Math.max(0, now - p.workAt));
  p.workAt = now;
  if (p.work < cost) return false;
  p.work -= cost;
  return true;
}

/* Dig one block out. The client times the dig and asks once it is done;
   the server checks it is a block, in reach, and not too soon. `o` is
   { now, slack } — the server's clock, and how far it lets a player's
   position be behind what that player saw. */
function dig(w, p, x, y, z, o) {
  o = o || {};
  if (!canDig(w, x, y, z)) return false;
  if (!inReach(p, x, y, z, o.slack)) return false;
  if (!pace(p, o.now, MAT[voxAt(w, x, y, z)].dig * 0.75)) return false;
  const m = voxAt(w, x, y, z);
  setVoxel(w, x, y, z, AIR, true);
  p.inv = Math.min(INV_MAX, p.inv + 1);
  if (w.log) w.log.push(['dig', p.id, m]);
  return true;
}

/* the blocks of a piece there is room for: what building it would fill */
function plan(w, kind, ax, ay, az, dir, bodies) {
  return pieceCells(kind, ax, ay, az, dir).filter(c => canPlace(w, c[0], c[1], c[2], bodies));
}

/* Build the blocks of a piece that the builder claims. The claim is what
   the builder's own copy of the world had room for; each block in it must
   belong to the piece and be free here too. Whatever is turned down comes
   back, so the server can tell the builder what is really there. */
function build(w, p, kind, ax, ay, az, dir, claim, bodies, o) {
  o = o || {};
  const shape = pieceCells(kind, ax, ay, az, dir);
  const near = kind === 0 ? inReach(p, ax, ay, az, o.slack) : nearFeet(p, ax, ay, az, o.slack);
  const ok = near && pace(p, o.now, kind === 0 ? 0.12 : 0.25);
  const rejected = [];
  for (const c of claim) {
    const inShape = shape.some(q => q[0] === c[0] && q[1] === c[1] && q[2] === c[2]);
    if (ok && inShape && p.inv > 0 && canPlace(w, c[0], c[1], c[2], bodies)) {
      setVoxel(w, c[0], c[1], c[2], BRICK, true);
      p.inv--;
    } else rejected.push(c);
  }
  return rejected;
}

/* ---------------- the world on the wire ---------------- */

/* Runs of one material, bottom layer up, as a material byte and a varint
   count. A fresh arena is mostly long runs of air and solid earth. */
function packWorld(w) {
  let out = new Uint8Array(1 << 16), n = 0;
  const put = b => {
    if (n === out.length) { const o = new Uint8Array(out.length * 2); o.set(out); out = o; }
    out[n++] = b;
  };
  const v = w.vox;
  put(1); put(SX); put(SY); put(SZ);                  /* version, then the size it was cut for */
  let cur = v[0], run = 0;
  const emit = () => {
    put(cur);
    let r = run;
    while (r >= 0x80) { put((r & 0x7f) | 0x80); r >>>= 7; }
    put(r);
  };
  for (let i = 0; i < v.length; i++) {
    if (v[i] === cur) run++;
    else { emit(); cur = v[i]; run = 1; }
  }
  emit();
  return out.slice(0, n);
}

function unpackWorld(buf) {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (b[0] !== 1 || b[1] !== SX || b[2] !== SY || b[3] !== SZ) throw new Error('world was cut for another size');
  const vox = new Uint8Array(SX * SY * SZ);
  let i = 4, at = 0;
  while (i < b.length && at < vox.length) {
    const m = b[i++];
    let run = 0, shift = 0, c;
    do { c = b[i++]; run |= (c & 0x7f) << shift; shift += 7; } while (c & 0x80);
    vox.fill(m, at, Math.min(vox.length, at + run));
    at += run;
  }
  if (at !== vox.length) throw new Error('world ended early');
  return vox;
}

/* ---------------- snapshots ---------------- */

/* positions in hundredths of a block: whole numbers on the wire */
const c = v => Math.round(v * 100);

function encode(w) {
  return {
    t: Math.round(w.time * 1000) / 1000,
    m: w.mode,
    p: w.players.map(p => [
      p.id, c(p.x), c(p.y), c(p.z), c(p.vx), c(p.vy), c(p.vz),
      Math.round(p.yaw * 100), p.onGround ? 1 : 0, p.teleport, p.inv, p.seq,
      Math.max(0, Math.ceil(p.hp)), p.downT === Infinity ? -1 : Math.ceil(p.downT * 10),
      p.lives, p.kills, (p.protT > 0 ? 1 : 0) | (p.bot ? 2 : 0) | (p.grab > 0 ? 4 : 0),
      GUNS.indexOf(p.gun) + 1, p.ammo, SKINS.indexOf(p.skin) + 1, p.score
    ]),
    b: w.bullets.map(b => [b.id, c(b.x), c(b.y), c(b.z), c(b.vx), c(b.vy), c(b.vz), b.owner, GUNS.indexOf(b.g) + 1]),
    h: w.items.map(it => [it.id, c(it.x), c(it.y), c(it.z)]),
    /* a sleeping mole is not in the world, so it is not on the wire either */
    e: w.enemies.filter(e => !e.hidden).map(e => [
      e.id, EKINDS.indexOf(e.kind), c(e.x), c(e.y), c(e.z), Math.round(e.yaw * 100), Math.max(0, Math.ceil(e.hp)),
      (e.flash > 0 ? 1 : 0) | (e.burrow > 0 ? 2 : 0) | (e.stun > 0 ? 4 : 0)
    ]),
    v: w.vents.map(v => [v.id, VENTS.indexOf(v.kind), c(v.x), c(v.z), v.top, Math.round(v.t * 100), Math.round(v.life * 100)]),
    wv: w.wave, wt: w.waveT > 0 ? Math.ceil(w.waveT) : 0, sc: w.score,
    ed: w.edits,
    fx: w.fx,
    o: w.over ? 1 : 0
  };
}

function decode(s) {
  return {
    time: s.t, mode: s.m,
    players: s.p.map(a => ({
      id: a[0], x: a[1] / 100, y: a[2] / 100, z: a[3] / 100,
      vx: a[4] / 100, vy: a[5] / 100, vz: a[6] / 100,
      yaw: a[7] / 100, onGround: !!a[8], teleport: a[9], inv: a[10], seq: a[11],
      hp: a[12], down: a[13], lives: a[14], kills: a[15], prot: !!(a[16] & 1), bot: !!(a[16] & 2), grab: !!(a[16] & 4),
      gun: GUNS[a[17] - 1] || '', ammo: a[18] || 0, skin: SKINS[a[19] - 1] || '', score: a[20] || 0,
      hw: PW / 2, h: PH
    })),
    bullets: (s.b || []).map(a => ({ id: a[0], x: a[1] / 100, y: a[2] / 100, z: a[3] / 100, vx: a[4] / 100, vy: a[5] / 100, vz: a[6] / 100, owner: a[7], g: GUNS[a[8] - 1] || '' })),
    items: (s.h || []).map(a => ({ id: a[0], x: a[1] / 100, y: a[2] / 100, z: a[3] / 100 })),
    enemies: (s.e || []).map(a => {
      const kind = EKINDS[a[1]] || 'walker', T = ENEMY[kind];
      return { id: a[0], kind, x: a[2] / 100, y: a[3] / 100, z: a[4] / 100, yaw: a[5] / 100, hp: a[6], maxHp: T.hp,
               flash: !!(a[7] & 1), burrow: !!(a[7] & 2), stun: !!(a[7] & 4), hw: T.hw, h: T.h };
    }),
    vents: (s.v || []).map(a => ({ id: a[0], kind: VENTS[a[1]] || 'palm', x: a[2] / 100, z: a[3] / 100, top: a[4], t: a[5] / 100, life: a[6] / 100 })),
    wave: s.wv || 0, waveT: s.wt || 0, score: s.sc || 0,
    edits: s.ed || [],
    fx: s.fx || [],
    over: !!s.o
  };
}

return {
  SX, SY, SZ, CHUNK, CX, CY, CZ, SURFACE, BEDROCK,
  TICK, G, SPD, JUMP, PW, PH,
  COLORS, DUMMY, colorOf, AIR, BRICK, CHEST, MAT,
  GUNS, GUN, SKINS, SKIN_NAME, itemName, ENEMY, EKINDS, VENTS, VENT_LIFE, VENT_RISE, WAVE_BREAK, CHESTS, MOLES,
  LAVA_RISE, lavaLevel, makeEnemy, hurtEnemy, killEnemy, buryChests, buryMoles, openVent, openChest, groundTop, carve, spawnWave, knock, bareOf,
  HP_MAX, MUZZLE, FIRE_INT, BULLET_SPEED, BULLET_LIFE, SLAM_CD, SLAM_RANGE, STUN, LIVES_VS, DOWN_TIME, PROTECT,
  segBox, aimOf, shoot, slam, hurt, damageBlock,
  idx, voxAt, solidAt, setVoxel, topAt,
  REACH, EYE, INV_START, INV_MAX, PIECES, DIRS,
  dirOf, anchorOf, pieceCells, canPlace, canDig, inReach, plan, dig, build,
  createWorld, addPlayer, removePlayer, getPlayer, spawnPoint,
  movePlayer, edgesOf, moveBody, bodySolid, step, raycast,
  packWorld, unpackWorld, encode, decode
};
});
