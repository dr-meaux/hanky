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
   chapter starts it. */
const STAGES = {
  normal: {
    hanky: { x: L.hanky.x, y: L.yard.top, z: L.hanky.z, yaw: 0 },
    gary: { x: L.gary.x, y: L.yard.top, z: L.gary.z },
    stock: L.stock,
    blocks() {}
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

return { STAGES, build, put, load };
});
