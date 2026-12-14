const S = require('../game/sim.js');
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const flat = () => {
  const w = S.createWorld({ seed: 1 });
  /* clear everything above the floor so the tests are about the rules */
  for (let y = 40; y < S.SY; y++) for (let z = 0; z < S.SZ; z++) for (let x = 0; x < S.SX; x++) w.vox[S.idx(x, y, z)] = 0;
  for (let z = 0; z < S.SZ; z++) for (let x = 0; x < S.SX; x++) w.vox[S.idx(x, 39, z)] = 1;
  return w;
};
let w = flat();
const p = S.addPlayer(w, { id: 1, name: 'A' });
p.x = 60.5; p.y = 40; p.z = 60.5; p.onGround = true;
ok(p.inv === S.INV_START, 'start with ' + S.INV_START + ' blocks');

/* dig */
ok(S.dig(w, p, 60, 39, 61), 'dig the soil in front of your feet');
ok(S.voxAt(w, 60, 39, 61) === 0 && p.inv === S.INV_START + 1, 'it is air, and one more block in hand');
ok(w.edits.length === 1 && w.edits[0].join() === '60,39,61,0', 'the dig is on the wire');
ok(!S.dig(w, p, 60, 39, 61), 'cannot dig air');
ok(!S.dig(w, p, 60, 1, 60), 'cannot dig bedrock (and it is out of reach anyway)');
p.y = 3; ok(!S.dig(w, p, 60, 1, 60), 'bedrock does not dig even standing on it'); p.y = 40;
ok(!S.dig(w, p, 70, 39, 60), 'ten blocks away is out of reach');
ok(S.dig(w, p, 63, 39, 60), 'three away is in reach');
ok(!S.dig(w, p, 66, 39, 60) && S.dig(w, p, 66, 39, 60, { slack: 2 }), 'six away: only with the server\'s slack');

/* pacing */
w = flat(); const q = S.addPlayer(w, { id: 2, name: 'B' }); q.x = 60.5; q.y = 40; q.z = 60.5;
let n = 0; for (let i = 0; i < 10; i++) if (S.dig(w, q, 60 + (i % 3) - 1, 39, 61 + Math.floor(i / 3) % 2, { now: 10 })) n++;
ok(n >= 3 && n <= 9, 'ten instant soil digs at one moment: only ' + n + ' go through');
w = flat(); const q2 = S.addPlayer(w, { id: 7, name: 'G' }); q2.x = 60.5; q2.y = 40; q2.z = 60.5;
let m = 0; for (let i = 0; i < 20; i++) { const x = 58 + (i % 5), z = 58 + Math.floor(i / 5); if (S.dig(w, q2, x, 39, z, { now: 20 + i * 0.2 })) m++; }
ok(m === 20, 'soil dug at its own pace (0.2 s) all goes through: ' + m + '/20');

/* pieces */
const cells = (k, d) => S.pieceCells(k, 10, 40, 10, d).map(c => c.join(',')).sort();
ok(S.pieceCells(1, 10, 40, 10, 0).length === 9 && S.pieceCells(1, 10, 40, 10, 0).every(c => c[0] === 10), 'a wall facing +x is one slab of x');
ok(S.pieceCells(1, 10, 40, 10, 1).every(c => c[2] === 10) && new Set(S.pieceCells(1, 10, 40, 10, 1).map(c => c[1])).size === 3, 'a wall facing +z stands three high across x');
ok(S.pieceCells(2, 10, 40, 10, 0).every(c => c[1] === 39), 'a floor lies at the level under your feet');
const st = S.pieceCells(3, 10, 40, 10, 2);
ok(st.every(c => c[1] - 40 === 10 - c[0]), 'stairs facing -x rise one for every block away');

/* anchor: the first row in front that you are not in */
const r = { x: 10.5, y: 40, z: 10.5, hw: 0.35 };
ok(S.anchorOf(r, 0).join() === '11,40,10', 'standing mid-block, +x starts one over');
r.x = 10.9; ok(S.anchorOf(r, 0).join() === '12,40,10', 'leaning into the next block, it starts past it');
r.x = 10.9; ok(S.anchorOf(r, 2).join() === '9,40,10', 'and behind you it is the row behind your back edge');

/* building */
w = flat(); const b = S.addPlayer(w, { id: 3, name: 'C' }); b.x = 60.5; b.y = 40; b.z = 60.5; b.onGround = true;
const dir = 0, a = S.anchorOf(b, dir);
let claim = S.plan(w, 1, a[0], a[1], a[2], dir, w.players);
ok(claim.length === 9, 'a wall in open ground claims all nine');
let rej = S.build(w, b, 1, a[0], a[1], a[2], dir, claim, w.players);
ok(rej.length === 0 && b.inv === S.INV_START - 9, 'built, nine blocks spent');
ok(S.voxAt(w, 61, 42, 61) === S.BRICK && S.voxAt(w, 61, 40, 59) === S.BRICK, 'the wall is there, three high and three across');
ok(S.plan(w, 1, a[0], a[1], a[2], dir, w.players).length === 0, 'nothing left to claim where it stands');
/* a floor on flat ground has nothing to fill */
ok(S.plan(w, 2, a[0], a[1], a[2], 2, w.players).length === 0, 'a floor over solid ground costs nothing and does nothing');
/* bridge over a hole */
for (let x = 56; x < 60; x++) for (let z = 59; z < 62; z++) for (let y = 30; y < 40; y++) S.setVoxel(w, x, y, z, 0);
const a2 = S.anchorOf(b, 2);
claim = S.plan(w, 2, a2[0], a2[1], a2[2], 2, w.players);
ok(claim.length === 9 && claim.every(c => c[1] === 39), 'a floor over a hole is a nine-block bridge at foot level');
/* stairs */
const a3 = S.anchorOf(b, 1);
claim = S.plan(w, 3, a3[0], a3[1], a3[2], 1, w.players);
rej = S.build(w, b, 3, a3[0], a3[1], a3[2], 1, claim, w.players);
ok(rej.length === 0 && S.voxAt(w, 60, 40, 61) === S.BRICK && S.voxAt(w, 60, 42, 63) === S.BRICK, 'stairs: a step at your feet ahead, the top two higher');
/* walk up the stairs you built */
b.in.mz = 1; for (let i = 0; i < 22; i++) S.step(w, S.TICK); b.in.mz = 0;
for (let i = 0; i < 30; i++) S.step(w, S.TICK);
ok(b.y >= 43 - 1e-6, 'you can walk up stairs you built (feet at ' + b.y.toFixed(2) + ')');

/* bodies */
w = flat(); const c1 = S.addPlayer(w, { id: 4, name: 'D' }); c1.x = 60.5; c1.y = 40; c1.z = 60.5;
const c2 = S.addPlayer(w, { id: 5, name: 'E' }); c2.x = 61.5; c2.y = 40; c2.z = 60.5;
ok(!S.canPlace(w, 61, 40, 60, w.players) && !S.canPlace(w, 61, 41, 60, w.players), 'no block inside another player');
ok(S.canPlace(w, 61, 42, 60, w.players), 'over their head is fine');
ok(S.canPlace(w, 62, 40, 60, w.players), 'beside them is fine');
c2.x = 61.95; ok(!S.canPlace(w, 62, 40, 60, w.players), 'their edge poking into a block is enough to stop it');
ok(!S.canPlace(w, 60, 39, 60, w.players), 'not into the ground');
ok(!S.canPlace(w, 60, S.SY, 60, []) && !S.canPlace(w, -1, 40, 60, []), 'not outside the world');

/* the server's checks: claims outside the piece, too far, no blocks */
w = flat(); const d = S.addPlayer(w, { id: 6, name: 'F' }); d.x = 60.5; d.y = 40; d.z = 60.5;
rej = S.build(w, d, 1, 61, 40, 60, 0, [[61, 40, 60], [80, 40, 80]], w.players, { now: 5 });
ok(rej.length === 1 && rej[0].join() === '80,40,80' && S.voxAt(w, 80, 40, 80) === 0, 'a claimed block outside the piece is turned down');
rej = S.build(w, d, 1, 70, 40, 60, 0, [[70, 40, 60]], w.players, { now: 6, slack: 2 });
ok(rej.length === 1, 'a piece set out far from you is turned down');
rej = S.build(w, d, 0, 61, 45, 60, 0, [[61, 45, 60]], w.players, { now: 7, slack: 2 });
ok(rej.length === 0, 'a single block within reach of the eyes goes in');
rej = S.build(w, d, 0, 61, 52, 60, 0, [[61, 52, 60]], w.players, { now: 8, slack: 2 });
ok(rej.length === 1, 'eleven up is out of reach even with slack');
d.inv = 2;
const pl = S.plan(w, 1, 61, 40, 61, 0, w.players); console.log('   (plan has ' + pl.length + ')');
rej = S.build(w, d, 1, 61, 40, 61, 0, pl, w.players, { now: 9 });
ok(d.inv === 0 && rej.length === pl.length - 2, 'out of blocks partway: two go in, the rest are turned down (' + rej.length + ')');

/* wire */
const e = S.decode(JSON.parse(JSON.stringify(S.encode(w))));
ok(e.players[0].inv === d.inv && e.players[0].seq === 0, 'inventory and last action ride in the snapshot');
