/* The trial in the real sim, without a browser: the authored arena is what
   the trial says it is, Hanky's real shots and slams on the real Gary move
   the runner on, the ledge can be jumped, the walkers come, a checkpoint
   comes back whole, and nothing random happens in a story world — while a
   normal world has no story log at all. */
'use strict';
const S = require('../game/sim.js'), Story = require('../game/story.js');
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const L = Story.C01, H = 1, G = 2;

function setup() {
  const w = Story.buildC01(S);
  const h = S.addPlayer(w, { id: H, name: 'HANKY', color: 'red', home: { x: L.hanky.x, z: L.hanky.z } });
  h.x = L.hanky.x; h.z = L.hanky.z; h.y = Story.groundAt(S, w, h.x, h.z); h.inv = L.stock;
  const g = S.addPlayer(w, { id: G, name: 'GARY', color: 'dummy', home: { x: L.gary.x, z: L.gary.z } });
  g.x = L.gary.x; g.z = L.gary.z; g.y = Story.groundAt(S, w, g.x, g.z); g.protT = 0;
  const r = new Story.Runner();
  r.start();
  const st = { wasAway: false, gary: G };
  const step = (secs, each) => {
    for (let i = 0; i < Math.round(secs * 60); i++) {
      if (each) each();
      S.step(w, S.TICK);
      const o = Story.observe(S, w, { hanky: H, gary: st.gary, epoch: r.epoch, wasAway: st.wasAway });
      st.wasAway = o.away;
      r.batch(o.ev);
      w.fx.length = 0; w.edits.length = 0;
    }
  };
  return { w, h, g, r, step, st };
}
const aimAt = (h, t) => {
  const dx = t.x - h.x, dy = (t.y + 0.8) - (h.y + S.MUZZLE), dz = t.z - h.z, l = Math.hypot(dx, dy, dz);
  h.in.ax = dx / l; h.in.ay = dy / l; h.in.az = dz / l;
};

/* ---- the arena ---- */
{
  const { w, h, g } = setup();
  ok(w.mode === 'story' && Array.isArray(w.log) && w.shafts === null, 'a story world: its own mode, a story log, nothing under it');
  ok(w.chests.length === 0 && w.enemies.length === 0 && w.items.length === 0, 'no chests, no moles, no hearts');
  ok(h.y === 37 && g.y === 37, 'Hanky and Gary stand on the yard floor, three under the open ground (Y40)');
  ok(Math.abs(Math.hypot(g.x - h.x, g.z - h.z) - 11) < 1e-9, 'Gary is eleven blocks ahead');
  const sight = S.raycast(w, h.x, h.y + S.MUZZLE, h.z, 0, 0, 1, 11);
  ok(!sight, 'nothing between them');
  ok(S.topAt(w, 64, 59) + 1 - 37 === 2 && S.topAt(w, 64, 62) + 1 === 40, 'the ledge is two up from the yard, the open ground one more');
  ok(L.spawns.every(([x, z]) => S.topAt(w, Math.floor(x), Math.floor(z)) + 1 === 40), 'the walkers start on the open ground');
  const w2 = Story.buildC01(S);
  ok(Buffer.compare(Buffer.from(w.vox), Buffer.from(w2.vox)) === 0, 'the same arena every time');
}

/* ---- shoot, slam, dig, jump: the practice, for real ---- */
{
  const { w, h, g, r, step } = setup();
  let firstKo = -1;
  step(4, () => { aimAt(h, g); h.in.fire = true; if (firstKo < 0 && r.facts.shotKoGary) firstKo = w.time; });
  h.in.fire = false;
  ok(r.facts.metGary, 'shots that land on Gary meet him');
  ok(r.facts.shotKoGary && r.step === 'SLAM', 'ten shots knock him out: the shot step is done (' + firstKo.toFixed(2) + ' s)');
  ok(firstKo > 1.6 && firstKo < 2.6, 'about two seconds of holding fire, at five shots a second');
  step(2.6);
  ok(!(g.downT > 0) && Math.hypot(g.x - L.gary.x, g.z - L.gary.z) <= 4.3, 'he comes back near where he stood');
  step(1.6);
  /* walk up to him and slam */
  h.x = g.x; h.z = g.z - 1.6; h.y = g.y; h.vx = h.vz = 0;
  aimAt(h, g);
  h.ps = true;
  step(0.2);
  ok(r.facts.slamHitGary && r.step === 'TERRAIN', 'a slam that lands moves on to the terrain');
  ok(!r.facts.digCollected, 'nothing dug yet');
  h.x = 64.5; h.z = 45.5; h.y = 37; h.vx = h.vz = 0; step(0.1);
  ok(S.dig(w, h, 64, 36, 46, {}) === true, 'dig a block of the yard floor in reach');
  step(1 / 60);
  ok(r.facts.digCollected && r.step === 'TERRAIN', 'the dig is credited; the open ground still wanted');
  /* the ledge: run at it and jump once */
  h.x = 64.5; h.z = 55.6; h.y = 37; h.vx = h.vz = 0; h.yaw = 0; step(0.2);
  let jumped = false;
  step(2, () => { h.in.mx = 0; h.in.mz = 1; if (!jumped && h.z > 56.6) { h.pj = true; jumped = true; } });
  h.in.mz = 0;
  ok(r.facts.jumpSeen && !r.facts.doubleJumpSeen, 'one jump');
  ok(h.y >= 40 && r.facts.reachedClearing, 'onto the ledge and a step up: the open ground, at y ' + h.y.toFixed(2));
  ok(r.step === 'PREPARE', 'practice done: PREPARE');
}

/* ---- a double jump clears a yard wall ---- */
{
  const { w, h, r, step } = setup();
  h.x = 73.5; h.z = 45.5; h.vx = h.vz = 0; step(0.2);
  let n = 0;
  step(1.6, () => {
    h.in.mx = 1; h.in.mz = 0;
    if (n === 0 && h.onGround) { h.pj = true; n = 1; }
    else if (n === 1 && h.vy < 2) { h.pj = true; n = 2; }
  });
  ok(r.facts.doubleJumpSeen && h.y >= 40 && r.facts.reachedClearing, 'a double jump up the three-high side wall reaches the open ground too');
}

/* ---- Gary knocked out of reach ---- */
{
  const { w, g, r, step } = setup();
  for (let y = 34; y <= 36; y++) S.setVoxel(w, 64, y, 52, 0, true);      /* a pit under him */
  step(0.6);
  ok(r.garyAway && r.view().buttons.some(b => b.id === 'reset'), 'Gary down a hole: RESET PRACTICE TARGET offered');
  for (let y = 34; y <= 36; y++) S.setVoxel(w, 64, y, 52, 1, true);
  g.y = 37; step(0.05);
  ok(!r.garyAway, 'back where he was: the offer goes');
}

/* ---- the wave, a checkpoint, a retry ---- */
{
  const { w, h, g, r, step, st } = setup();
  r.dispatch({ type: 'ui', cmd: 'skip' }); r.dispatch({ type: 'ui', cmd: 'yes' });
  h.x = 64.5; h.z = 66.5; h.y = 40; h.vx = h.vz = 0; step(0.1);
  const fx = r.dispatch({ type: 'ui', cmd: 'ready' });
  ok(fx.map(f => f.do).join() === 'removeGary,heal,checkpoint', 'READY');
  S.removePlayer(w, G); st.gary = 0;
  S.setVoxel(w, 63, 40, 68, S.BRICK, true);                              /* something built */
  const fort = S.voxAt(w, 63, 40, 68);
  const snap = { vox: w.vox.slice(), inv: h.inv, x: h.x, y: h.y, z: h.z };
  r.dispatch({ type: 'checkpoint', ok: true });
  r.dispatch({ type: 'ui', cmd: 'now' });
  const sp = r.tick(0.016).find(f => f.do === 'spawn');
  const ids = [];
  for (let i = 0; i < sp.n; i++) {
    const [x, z] = L.spawns[i];
    const e = S.makeEnemy(w, sp.kind, x, Story.groundAt(S, w, x, z), z);
    w.enemies.push(e); ids.push(e.id);
  }
  r.dispatch({ type: 'spawned', ids });
  ok(r.step === 'WAVE_1' && r.enc.roster.length === 4, 'four walkers, registered');
  const d0 = Math.min(...w.enemies.map(e => Math.hypot(e.x - h.x, e.z - h.z)));
  step(4);
  const d1 = Math.min(...w.enemies.map(e => Math.hypot(e.x - h.x, e.z - h.z)));
  ok(d1 < d0 - 8, 'they come across the open ground at Hanky (' + d0.toFixed(1) + ' → ' + d1.toFixed(1) + ')');
  ok(w.wave === 0 && w.enemies.length === 4, 'no other wave, no other enemy');
  /* he goes down: knocked out, held down, retry */
  h.hp = 1; h.protT = 0;
  step(6, () => { for (const e of w.enemies) { e.x = h.x + 0.5; e.z = h.z; e.y = h.y; } });
  ok(r.failed && r.view().modal.title === 'M00_H11', 'knocked out in the wave: KNOCKED OUT, RETRY');
  /* the session holds him down (as storyplay does) and puts the checkpoint back */
  const back = r.dispatch({ type: 'ui', cmd: 'retry' });
  ok(back.some(f => f.do === 'restore'), 'RETRY asks for the checkpoint');
  w.vox.set(snap.vox); w.enemies = []; w.bullets = []; w.log.length = 0;
  h.x = snap.x; h.y = snap.y; h.z = snap.z; h.inv = snap.inv; h.hp = S.HP_MAX; h.downT = 0; h.protT = S.PROTECT;
  r.restored();
  ok(S.voxAt(w, 63, 40, 68) === fort && fort === S.BRICK, 'the fort built before READY is still there');
  ok(r.step === 'COUNTDOWN' && r.epoch === 2, 'countdown again, new epoch');
  r.dispatch({ type: 'ui', cmd: 'now' });
  r.tick(0.016);
  const ids2 = [];
  for (let i = 0; i < 4; i++) {
    const [x, z] = L.spawns[i];
    const e = S.makeEnemy(w, 'walker', x, 40, z);
    w.enemies.push(e); ids2.push(e.id);
  }
  r.dispatch({ type: 'spawned', ids: ids2 });
  /* Hanky beats them for real: the sim's own kill */
  step(1 / 60, () => { for (const e of w.enemies) S.hurtEnemy(w, e, 999, H, e.x, e.y, e.z); });
  ok(r.step === 'RESULT' && r.facts.chapterComplete, 'all four beaten: the chapter is done');

  /* CONTINUE SURVIVING: the same world carries on as WAVES from wave 2.
     Gary is back for the result scene, untouchable, as storyplay has him;
     the hand-off sends him off itself. */
  const back2 = S.addPlayer(w, { id: G, name: 'GARY', color: 'dummy', home: { x: L.garyAfter.x, z: L.garyAfter.z } });
  back2.protT = Infinity;
  h.inv = 17;
  const score0 = w.score, vox0 = w.vox, t0 = w.time;
  Story.handOff(S, w, 2, H);
  ok(w.mode === 'coop' && w.log === null && w.vox === vox0, 'CONTINUE SURVIVING: the same world, co-op now, no story log');
  ok(w.players.length === 1 && w.players[0] === h && h.home === null, 'Hanky alone in it: Gary has gone');
  S.step(w, S.TICK);
  ok(w.fx.some(f => f[0] === 'clear' && f[1] === 1) && w.score === score0 + 250, 'wave 1 counts as cleared: its bonus, then the break');
  ok(w.chests.length > 0 && w.enemies.some(e => e.hidden && e.kind === 'mole'), 'chests and moles are buried, as in WAVES (' + w.chests.length + ' chests)');
  ok(S.voxAt(w, 63, 40, 68) === S.BRICK && h.inv === 17, 'the fort is still there, and Hanky keeps what he had');
  h.protT = Infinity;                       /* he only has to stand here */
  let spawned = 0, waves = 0;
  for (let i = 0; i < 60 * 10 && w.wave < 2; i++) {
    w.fx.length = 0; w.edits.length = 0;
    S.step(w, S.TICK);
    spawned = w.fx.filter(f => f[0] === 'spawn').length;
  }
  const brk = w.time - t0;
  ok(w.wave === 2 && spawned === 5 && Math.abs(brk - 8) < 0.1, 'after the usual break: wave 2, five of them for one (' + brk.toFixed(2) + ' s)');
  for (let i = 0; i < 60 * 3; i++) {
    w.fx.length = 0; w.edits.length = 0;
    S.step(w, S.TICK);
    waves += w.fx.filter(f => f[0] === 'wave').length;
  }
  ok(w.wave === 2 && waves === 0 && w.enemies.some(e => !e.hidden), 'one scheduler: no other wave while this one is on');
  /* and a shaft to the bedrock can let something out again */
  for (let y = 39; y >= S.BEDROCK; y--) S.setVoxel(w, 48, y, 88, 0, true);
  const rnd = Math.random;
  Math.random = () => 0;
  try { S.step(w, S.TICK); } finally { Math.random = rnd; }
  ok(w.vents.length === 1, 'a shaft to the bedrock opens a vent again');
}

/* ---- a story world stays quiet ---- */
{
  const { w, h, r, step } = setup();
  for (let y = 36; y >= S.BEDROCK; y--) S.setVoxel(w, 60, y, 40, 0, true);
  step(30);
  ok(w.enemies.length === 0 && w.vents.length === 0 && w.items.length === 0 && w.wave === 0, 'thirty seconds and a shaft to the bedrock: no wave, no vent, no heart');
}

/* ---- and a normal one has no story in it ---- */
{
  for (const mode of ['coop', 'free', 'vs']) {
    const w = S.createWorld({ mode, seed: 5 });
    S.addPlayer(w, { id: 1, name: 'A', color: 'red' });
    S.addPlayer(w, { id: 2, name: 'B', color: 'blue', bot: mode === 'free' });
    for (let i = 0; i < 600; i++) S.step(w, S.TICK);
    ok(w.log === null, mode + ': no story log, and ten seconds run as before');
  }
}
