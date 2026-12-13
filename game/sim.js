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
const colorOf = id => COLORS.find(c => c.id === id) || COLORS[0];

/* Materials. The index is the byte stored in the world; the colour is the
   face before light. Same house style as 2D: grey and earth, and nothing
   bright that could be mistaken for a player. The earth darkens with depth
   so a deep shaft reads as depth. Anything somebody built is one pale warm
   tone, so a wall that was put there never passes for the ground.
   `dig` is how long a block takes to dig out, in seconds; 0 never goes. */
const AIR = 0, SOIL = 1, DIRT = 2, STONE = 3, DEEP = 4, ROCK = 5, SLAB = 6, PILLAR = 7, BRICK = 8;
const MAT = [
  null,
  { id: 'soil',    rgb: [0x7a, 0x72, 0x64], dig: 0.2 },
  { id: 'dirt',    rgb: [0x63, 0x5c, 0x51], dig: 0.25 },
  { id: 'stone',   rgb: [0x56, 0x53, 0x4e], dig: 0.45 },
  { id: 'deep',    rgb: [0x4a, 0x48, 0x45], dig: 0.6 },
  { id: 'bedrock', rgb: [0x36, 0x36, 0x3c], dig: 0 },
  { id: 'slab',    rgb: [0x84, 0x84, 0x8a], dig: 0.5 },
  { id: 'pillar',  rgb: [0x66, 0x66, 0x6c], dig: 0.5 },
  { id: 'built',   rgb: [0xa8, 0x9a, 0x80], dig: 0.35 }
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
  const cx = (x / CHUNK) | 0, cy = (y / CHUNK) | 0, cz = (z / CHUNK) | 0;
  markDirty(w, cx, cy, cz);
  const lx = x % CHUNK, ly = y % CHUNK, lz = z % CHUNK;
  if (lx === 0) markDirty(w, cx - 1, cy, cz); else if (lx === CHUNK - 1) markDirty(w, cx + 1, cy, cz);
  if (ly === 0) markDirty(w, cx, cy - 1, cz); else if (ly === CHUNK - 1) markDirty(w, cx, cy + 1, cz);
  if (lz === 0) markDirty(w, cx, cy, cz - 1); else if (lz === CHUNK - 1) markDirty(w, cx, cy, cz + 1);
  if (record) w.edits.push([x, y, z, m]);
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
    players: [], fx: [], nextId: 1, time: 0
  };
  if (opt.vox) w.vox.set(opt.vox);
  else generate(w, w.seed);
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
    seq: 0                     /* the last dig or build the server has dealt with */
  };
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
  let best = null, bestD = -1;
  for (let i = 0; i < 10; i++) {
    const x = 4 + Math.floor(Math.random() * (SX - 8)), z = 4 + Math.floor(Math.random() * (SZ - 8));
    const t = topAt(w, x, z);
    if (t < 0 || t + 3 >= SY) continue;
    let d = 1e9;
    for (const o of w.players) if (o !== p) d = Math.min(d, Math.hypot(o.x - x, o.z - z));
    if (d > bestD) { bestD = d; best = { x: x + 0.5, y: t + 1, z: z + 0.5 }; }
    if (d > 30) break;
  }
  if (!best) best = { x: SX / 2, y: SURFACE + 2, z: SZ / 2 };
  p.x = best.x; p.y = best.y; p.z = best.z;
  p.vx = p.vy = p.vz = 0;
  p.teleport = (p.teleport || 0) + 1;      /* tells a predicting client to snap, not slide */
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

  /* sharp on the ground, floaty in the air: you can still steer a jump */
  const k = Math.min(1, (p.onGround ? 18 : 5) * dt);
  p.vx += (mx * SPD - p.vx) * k;
  p.vz += (mz * SPD - p.vz) * k;
  if (m > 0.15) p.yaw = Math.atan2(mx, mz);

  if (edges.jump && (p.onGround || p.jumps > 0)) {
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
    movePlayer(w, p, dt, edgesOf(p));
    if (p.y < -16) spawnPoint(w, p);          /* cannot happen over bedrock; harmless if it does */
  }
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
  setVoxel(w, x, y, z, AIR, true);
  p.inv = Math.min(INV_MAX, p.inv + 1);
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
      Math.round(p.yaw * 100), p.onGround ? 1 : 0, p.teleport, p.inv, p.seq
    ]),
    ed: w.edits
  };
}

function decode(s) {
  return {
    time: s.t, mode: s.m,
    players: s.p.map(a => ({
      id: a[0], x: a[1] / 100, y: a[2] / 100, z: a[3] / 100,
      vx: a[4] / 100, vy: a[5] / 100, vz: a[6] / 100,
      yaw: a[7] / 100, onGround: !!a[8], teleport: a[9], inv: a[10], seq: a[11],
      hw: PW / 2, h: PH
    })),
    edits: s.ed || []
  };
}

return {
  SX, SY, SZ, CHUNK, CX, CY, CZ, SURFACE, BEDROCK,
  TICK, G, SPD, JUMP, PW, PH,
  COLORS, colorOf, AIR, BRICK, MAT,
  idx, voxAt, solidAt, setVoxel, topAt,
  REACH, EYE, INV_START, INV_MAX, PIECES, DIRS,
  dirOf, anchorOf, pieceCells, canPlace, canDig, inReach, plan, dig, build,
  createWorld, addPlayer, removePlayer, getPlayer, spawnPoint,
  movePlayer, edgesOf, moveBody, bodySolid, step, raycast,
  packWorld, unpackWorld, encode, decode
};
});
