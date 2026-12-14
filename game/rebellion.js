/* HANKY — STORY, chapter 01's branch: the scenes the narrator builds.

   docs/story/HANKY-Disobedience-Plan.md. Hanky slams Gary instead of
   shooting him, and the narrator changes the scene to make the shot the
   only thing left to do. The runner (story.js) decides when; this builds
   each scene, in place, in the world that is already playing:

   - build(S, w, stage)   the yard's blocks afresh, with the stage's own on
                          top; everything loose cleared away (shots, bits,
                          the story log, damage to blocks). Returns where
                          everybody goes, or null for a stage it does not
                          know. Nothing is allocated per frame, and only one
                          world's blocks exist at a time.
   - put(S, w, p, spot)   stand somebody exactly there: an explicit x, y, z,
                          never "on top of the column" (a cage has a roof,
                          a pad has air under it). False when the body would
                          be inside a block.

   Each scene is the yard's own: same blocks, same light, nothing new to
   draw. Like story.js, no DOM and no timers: Node runs it too. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./story.js'));
  else root.Rebellion = factory(root.Story);
})(typeof self !== 'undefined' ? self : this, function (Story) {
'use strict';

const L = Story.C01;

/* Where everybody goes in each scene: Hanky (and the way he faces), Gary,
   and the blocks Hanky has to build with. 'normal' is the yard as the
   chapter starts it. A scene Hanky can get out of says where "in" is
   (inside: x and z from-to, and the height that is over the top), and
   which blocks are its own (shell), for watch() below. */
const BUILT = 8, SLAB = 6;              /* the sim's 'built' (5 shots) and 'slab' (4) */
const Y = L.yard.top;                   /* the yard floor: everybody stands at 37 */

/* The cage (D03): Hanky where the chapter put him, in a box of built
   blocks seven across inside and six high, open at the top. Six is more
   than a double jump climbs (measured: tests/story-rebellion.test.js).
   Facing Gary, a slit one block high, too low for the tank (1.6) to get
   through and at the height of his gun, so the shot through it is the
   easy way. Gary stands on a slab one block up, eleven ahead, seven and
   a half past the cage's inside: no slam reaches him from in there, and
   a shot aimed anywhere at him goes through the slit, not into the cage.
   Ways out: shoot or slam the cage (a slam under the slit opens it two
   high), build up and over. */
const CX = Math.floor(L.hanky.x), CZ = Math.floor(L.hanky.z);
const CAGE = {
  inside: { x0: CX - 3, x1: CX + 4, z0: CZ - 3, z1: CZ + 4, top: Y + 6 },     /* cells 61-67, 38-44 */
  shell: { x0: CX - 4, x1: CX + 5, y0: Y, y1: Y + 6, z0: CZ - 4, z1: CZ + 5 },
  slit: { x0: CX - 2, x1: CX + 3, y: Y + 1, z: CZ + 4 },                     /* 62-66, row 38, the front */
  pad: { x0: CX - 1, x1: CX + 2, z0: Math.floor(L.gary.z) - 1, z1: Math.floor(L.gary.z) + 2 }
};

const STAGES = {
  normal: {
    hanky: { x: L.hanky.x, y: Y, z: L.hanky.z, yaw: 0 },
    gary: { x: L.gary.x, y: Y, z: L.gary.z },
    stock: L.stock,
    blocks() {}
  },
  cage: {
    hanky: { x: L.hanky.x, y: Y, z: L.hanky.z, yaw: 0 },
    gary: { x: L.gary.x, y: Y + 1, z: L.gary.z },
    stock: L.stock,
    inside: CAGE.inside,
    shell: CAGE.shell,
    blocks(S, vox) {
      const B = CAGE.shell, T = CAGE.slit, P = CAGE.pad;
      for (let y = B.y0; y < B.y1; y++) for (let z = B.z0; z < B.z1; z++) for (let x = B.x0; x < B.x1; x++) {
        const wall = x === B.x0 || x === B.x1 - 1 || z === B.z0 || z === B.z1 - 1;
        const slit = z === T.z && y === T.y && x >= T.x0 && x < T.x1;
        if (wall && !slit) vox[S.idx(x, y, z)] = BUILT;
      }
      for (let z = P.z0; z < P.z1; z++) for (let x = P.x0; x < P.x1; x++) vox[S.idx(x, Y, z)] = SLAB;
    }
  }
};

/* The scene's blocks, in place: the yard afresh, then the stage's own. */
function build(S, w, stage) {
  const st = STAGES[stage];
  if (!st) return null;
  w.vox.set(Story.c01Vox(S));
  st.blocks(S, w.vox);
  if (w.dirty) w.dirty.fill(1);
  w.bdmg.clear();
  w.edits.length = 0;
  w.bullets = []; w.enemies = []; w.items = [];
  w.fx.length = 0;
  if (w.log) w.log.length = 0;
  return { stage, hanky: st.hanky, gary: st.gary, stock: st.stock, anchor: st.gary };
}

/* Stand somebody at an explicit spot, still, whole, and ready: nothing
   carried over from the scene before (speed, stun, cooldowns, a held slam). */
function put(S, w, p, spot) {
  p.x = spot.x; p.y = spot.y; p.z = spot.z;
  p.vx = p.vy = p.vz = 0;
  p.stun = 0; p.grab = 0; p.grabCd = 0; p.hitCd = 0;
  p.fireCd = 0; p.slamCd = 0; p.pf = false; p.ps = false;
  if (spot.yaw !== undefined) p.yaw = spot.yaw;
  p.onGround = false;
  p.teleport = (p.teleport || 0) + 1;
  return !S.bodySolid(w, p);
}

/* A scene, built and peopled: Hanky and Gary where it says, whole, Gary
   still down if he was (he comes back at the scene's spot). If it cannot be
   done, the yard instead, so there is always a scene to play in: unless the
   stage was not known and the yard is still up (detour false), in which case
   nothing was touched and nothing is rebuilt. { st, ok }: st is what now
   stands (null: nothing changed), ok whether it is the scene asked for. */
function load(S, w, stage, who, detour) {
  let st = null, threw = false;
  try { st = build(S, w, stage); } catch (e) { threw = true; }
  const ok = !!st && people(S, w, st, who);
  if (!ok && (threw || st || detour)) {
    st = build(S, w, 'normal');
    people(S, w, st, who);
  }
  return { st, ok };
}

function people(S, w, st, who) {
  const h = who.hanky, g = who.gary;
  let ok = put(S, w, h, st.hanky);
  h.hp = S.HP_MAX; h.downT = 0; h.protT = S.PROTECT; h.inv = st.stock;
  h.home = { x: st.hanky.x, z: st.hanky.z };
  if (g) {
    const down = g.downT > 0;
    ok = put(S, w, g, st.gary) && ok;
    g.home = { x: st.gary.x, z: st.gary.z };
    if (!down) { g.hp = S.HP_MAX; g.protT = 0; }      /* he can be shot at once, as at the start */
  }
  return ok;
}

/* What a scene notices as it is played, every step: for the cage, the
   moment Hanky is out of it, and whether one of his shots broke a piece of
   it first (the sim says 'break' only for a block a shot finishes). mem is
   the session's, new with every build. An event for the runner, or null. */
function watch(stage, w, h, mem) {
  const st = STAGES[stage];
  if (!st || !st.inside) return null;
  const B = st.shell;
  if (B) for (const e of w.fx)
    if (e[0] === 'break' && e[1] >= B.x0 && e[1] < B.x1 && e[2] >= B.y0 && e[2] < B.y1 && e[3] >= B.z0 && e[3] < B.z1) mem.shot = true;
  if (mem.out || !h || h.downT > 0) return null;
  const I = st.inside;
  if (h.x > I.x0 && h.x < I.x1 && h.z > I.z0 && h.z < I.z1 && h.y < I.top) return null;
  mem.out = true;
  return { type: 'escaped', how: mem.shot ? 'shot' : '' };
}

return { STAGES, CAGE, build, put, load, watch };
});
