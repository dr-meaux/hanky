/* Phase 4 rules: waves, enemies, burrowing, moles, chests, guns, vents. */
const S = require('../game/sim.js');
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const run = (w, secs) => { for (let i = 0; i < Math.round(secs * 60); i++) S.step(w, S.TICK); };
const fx = (w, k) => w.fx.filter(e => e[0] === k);

/* a flat test world: ground to SURFACE everywhere, nothing in it */
function flat(mode) {
  const w = S.createWorld({ seed: 11, mode });
  w.vox.fill(0);
  for (let y = 0; y < S.SURFACE; y++) for (let z = 0; z < S.SZ; z++) for (let x = 0; x < S.SX; x++)
    w.vox[S.idx(x, y, z)] = y < S.BEDROCK ? 5 : y >= S.SURFACE - 1 ? 1 : y >= S.SURFACE - 4 ? 2 : 3;
  w.chests = []; w.enemies = []; w.items = [];
  w.highs = [{ x: 64, y: 55, z: 64, w: 6, d: 6 }];
  return w;
}
const put = (b, x, y, z) => { b.x = x; b.y = y; b.z = z; b.vx = b.vy = b.vz = 0; b.onGround = false; };
const enemy = (w, kind, x, y, z) => { const e = S.makeEnemy(w, kind, x, y, z); w.enemies.push(e); return e; };
const shootAt = (w, p, t) => {
  const dx = t.x - p.x, dy = t.y + t.h / 2 - (p.y + S.MUZZLE), dz = t.z - p.z, l = Math.hypot(dx, dy, dz);
  p.in.ax = dx / l; p.in.ay = dy / l; p.in.az = dz / l;
};

/* ---- the world as made ---- */
{
  const w = S.createWorld({ seed: 3, mode: 'coop' });
  let cv = 0; for (const v of w.vox) if (v === S.CHEST) cv++;
  ok(w.chests.length === S.CHESTS && cv === S.CHESTS, 'ten chests are buried (' + cv + ')');
  const sealedAll = w.chests.every(c => [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]].every(d => S.voxAt(w, c.x + d[0], c.y + d[1], c.z + d[2]) !== 0));
  ok(sealedAll, 'every chest is sealed in the ground, so nothing shows it');
  let apart = true;
  for (const a of w.chests) for (const b of w.chests) if (a !== b && Math.hypot(a.x - b.x, a.z - b.z) < 14) apart = false;
  ok(apart, 'and they are spread out');
  const moles = w.enemies.filter(e => e.kind === 'mole' && e.hidden);
  ok(moles.length === S.MOLES, 'four moles asleep in the earth');
  ok(moles.every(m => S.bareOf(w, m) === 0 && m.y + m.h <= S.groundTop(w, Math.floor(m.x), Math.floor(m.z)) - 5), 'each wholly underground, well down');
  const d = S.decode(JSON.parse(JSON.stringify(S.encode(w))));
  ok(d.enemies.length === 0, 'a sleeping mole is not on the wire');
}

/* ---- waves ---- */
{
  const w = flat('coop');
  const p = S.addPlayer(w, { id: 1, name: 'A' }); put(p, 64.5, S.SURFACE, 64.5);
  run(w, 3.5);
  ok(w.wave === 0 && w.enemies.length === 0, 'a few seconds to get ready before the first wave');
  w.fx.length = 0;
  run(w, 0.6);
  ok(w.wave === 1 && fx(w, 'wave').length === 1, 'wave 1 arrives');
  ok(w.enemies.length === 4, 'four of them for one player (' + w.enemies.length + ')');
  const ds = w.enemies.map(e => Math.hypot(e.x - p.x, e.z - p.z));
  ok(ds.every(d => d >= 15 && d <= 27), 'spawned at a distance, 16 to 26 blocks (' + ds.map(d => d.toFixed(0)).join(',') + ')');
  ok(w.items.length === 2, 'and two hearts with it');
  const before = ds.reduce((a, b) => a + b) / ds.length;
  p.protT = 99;                                   /* not testing damage yet */
  run(w, 2.5);
  const after = w.enemies.map(e => Math.hypot(e.x - p.x, e.z - p.z)).reduce((a, b) => a + b) / w.enemies.length;
  ok(after < before - 6, 'they come for you (' + before.toFixed(1) + ' → ' + after.toFixed(1) + ' blocks)');
  const enc = S.decode(JSON.parse(JSON.stringify(S.encode(w))));
  ok(enc.enemies.length === w.enemies.length && enc.wave === 1 && enc.enemies[0].hw > 0, 'enemies and the wave ride in the snapshot');

  /* clear it: the break, the bonus, a revive, then wave 2 */
  const q = S.addPlayer(w, { id: 2, name: 'B' }); put(q, 66.5, S.SURFACE, 64.5);
  q.protT = 0; S.hurt(w, q, 500, 0, q.x, q.y, q.z);
  ok(q.downT > 5, 'co-op: a knockout keeps you down longer (' + q.downT + ')');
  const sc = w.score;
  for (const e of w.enemies.slice()) S.killEnemy(w, e, 1);
  w.fx.length = 0;
  run(w, 0.1);
  ok(fx(w, 'clear').length === 1 && w.score === sc + 4 * 120 + 250, 'four kills and a cleared wave: 4 × 120 + 250 (' + (w.score - sc) + ')');
  ok(q.downT === 0 && q.hp === 100, 'and brings back whoever was down');
  ok(w.waveT > 7, 'then a break to build in (' + w.waveT.toFixed(1) + ' s)');
  run(w, 8.1);
  const awake = w.enemies.filter(e => !e.hidden).length, asleep = w.enemies.length - awake;
  ok(w.wave === 2 && awake === 7, 'wave 2: seven for two players (' + awake + ')');
  ok(asleep === S.MOLES, 'and the moles were topped up in the break (' + asleep + ')');
}

/* ---- enemies hurt, and are hurt ---- */
{
  const w = flat('coop');
  w.waveT = 999;
  const p = S.addPlayer(w, { id: 1, name: 'A' }); put(p, 60.5, S.SURFACE, 60.5); p.protT = 0;
  const e = enemy(w, 'walker', 61.2, S.SURFACE, 60.5);
  run(w, 1 / 60);
  ok(p.hp === 92 && fx(w, 'kb').some(k => k[1] === 1), 'a walker bumping into you takes 8 and shoves you');
  const hp1 = p.hp;
  run(w, 0.3);
  ok(p.hp === hp1, 'and not again for a moment');
  w.enemies = [];
  /* shoot one down */
  const t = enemy(w, 'walker', 66.5, S.SURFACE, 60.5);
  t.stun = 99;
  p.in.fire = true; w.fx.length = 0;
  for (let i = 0; i < 120 && !t.dead; i++) { shootAt(w, p, t); S.step(w, S.TICK); }
  p.in.fire = false;
  const ek = fx(w, 'ek');
  ok(t.dead && ek.length === 1 && ek[0][7] === 120 && ek[0][6] === 1, 'five shots drop a walker, worth 120, credited to you');
  ok(p.score === 120 && p.kills === 1 && w.kills === 1, 'your score and kills go up');
  ok(fx(w, 'eh').length >= 4, 'each hit is reported');
  /* slam */
  const b = enemy(w, 'brute', p.x + 1.5, S.SURFACE, p.z);
  p.in.ax = 1; p.in.ay = 0; p.in.az = 0; p.ps = true; p.slamCd = 0;
  run(w, 1 / 60);
  ok(b.hp === 85 && b.vy > 0 && b.vx > 5, 'a slam takes 30 off a brute and throws it');
  /* a brute going down takes the floor with it */
  w.edits.length = 0;
  put(b, p.x + 9.5, S.SURFACE, p.z);   /* away from the slam's own crater */
  S.killEnemy(w, b, 1);
  ok(w.edits.length > 6, 'a brute going down craters the ground (' + w.edits.length + ' blocks)');
}

/* ---- friendly fire: off in co-op, on in free ---- */
for (const mode of ['coop', 'free']) {
  const w = flat(mode); w.waveT = 999;
  const a = S.addPlayer(w, { id: 1, name: 'A' }), b = S.addPlayer(w, { id: 2, name: 'B' });
  put(a, 60.5, S.SURFACE, 60.5); put(b, 64.5, S.SURFACE, 60.5); a.protT = b.protT = 0;
  shootAt(w, a, b); a.pf = true;
  run(w, 0.3);
  a.ps = true; put(b, 61.8, S.SURFACE, 60.5); a.in.ax = 1; a.in.ay = 0; a.in.az = 0;
  run(w, 1 / 60);
  ok(mode === 'coop' ? b.hp === 100 : b.hp < 100, mode + ': shots and slams ' + (mode === 'coop' ? 'pass your team by' : 'hurt each other') + ' (' + b.hp + ')');
}

/* ---- the run ends when everyone is down ---- */
{
  const w = flat('coop'); w.waveT = 999;
  const a = S.addPlayer(w, { id: 1, name: 'A' }), b = S.addPlayer(w, { id: 2, name: 'B' });
  ok(Math.hypot(b.x - a.x, b.z - a.z) < 6, 'co-op: you start next to your team (' + Math.hypot(b.x - a.x, b.z - a.z).toFixed(1) + ' away)');
  put(a, 60.5, S.SURFACE, 60.5);
  a.protT = b.protT = 0;
  S.hurt(w, a, 500, 0, 0, 0, 0);
  run(w, 0.1);
  ok(!w.over, 'one down: carry on');
  S.hurt(w, b, 500, 0, 0, 0, 0);
  run(w, 0.05);
  ok(w.over && w.result.mode === 'coop' && w.result.players.length === 2, 'both down: the run is over, with a result');
  const w2 = flat('coop'); w2.waveT = 999;
  const c = S.addPlayer(w2, { id: 1, name: 'A' }), d = S.addPlayer(w2, { id: 2, name: 'B' });
  put(c, 30.5, S.SURFACE, 30.5); put(d, 90.5, S.SURFACE, 90.5); d.protT = 0;
  S.hurt(w2, d, 500, 0, 0, 0, 0);
  run(w2, 6.2);
  ok(d.downT === 0 && Math.hypot(d.x - c.x, d.z - c.z) < 6, 'a teammate comes back next to whoever is still up (' + Math.hypot(d.x - c.x, d.z - c.z).toFixed(1) + ' away)');
}

/* ---- walled in, buried: they dig ---- */
{
  const w = flat('coop'); w.waveT = 999;
  const p = S.addPlayer(w, { id: 1, name: 'A' }); put(p, 70.5, S.SURFACE, 60.5); p.protT = 999;
  /* a wall three high and wide, between */
  for (let y = S.SURFACE; y < S.SURFACE + 3; y++) for (let z = 50; z <= 70; z++) S.setVoxel(w, 66, y, z, 8);
  const e = enemy(w, 'walker', 62.5, S.SURFACE, 60.5);
  run(w, 3);
  ok(e.x < 66 && e.burrow === 0, 'a wall three high stops a walker');
  let dug = false;
  for (let i = 0; i < 60 * 8 && e.x < 67; i++) { S.step(w, S.TICK); if (e.burrow > 0) dug = true; }
  ok(dug && e.x > 66.5, 'for a while: then it digs through (x ' + e.x.toFixed(1) + ')');

  const w2 = flat('coop'); w2.waveT = 999;
  const q = S.addPlayer(w2, { id: 1, name: 'A' }); put(q, 40.5, S.SURFACE, 40.5); q.protT = 999;
  /* a pit eight deep */
  for (let y = S.SURFACE - 8; y < S.SURFACE; y++) for (let z = 49; z <= 51; z++) for (let x = 49; x <= 51; x++) S.setVoxel(w2, x, y, z, 0);
  const f = enemy(w2, 'walker', 50.5, S.SURFACE - 8, 50.5);
  let out = false;
  for (let i = 0; i < 60 * 14 && !out; i++) { S.step(w2, S.TICK); if (f.y >= S.SURFACE - 0.01 && f.burrow === 0) out = true; }
  ok(out, 'a walker down a pit deeper than a jump claws its way out');

  /* hopper hops, flyer flies */
  const w3 = flat('coop'); w3.waveT = 999;
  const r = S.addPlayer(w3, { id: 1, name: 'A' }); put(r, 40.5, S.SURFACE, 40.5); r.protT = 999;
  const h = enemy(w3, 'hopper', 52.5, S.SURFACE, 40.5), fl = enemy(w3, 'flyer', 52.5, S.SURFACE + 8, 46.5);
  let top = 0;
  for (let i = 0; i < 60 * 2; i++) { S.step(w3, S.TICK); top = Math.max(top, h.y - S.SURFACE); }
  ok(top > 1, 'a hopper hops (' + top.toFixed(1) + ' up)');
  ok(Math.hypot(fl.x - r.x, fl.z - r.z) < 9 && fl.y > S.SURFACE + 0.5, 'a flyer comes at you through the air');
}

/* ---- moles ---- */
{
  const w = flat('free');
  const p = S.addPlayer(w, { id: 1, name: 'A' }); put(p, 40.5, S.SURFACE, 40.5); p.protT = 999;
  const m = S.makeEnemy(w, 'mole', 40.5, S.SURFACE - 14, 46.5, true); w.enemies.push(m);
  run(w, 1);
  ok(m.hidden, 'a sleeping mole ignores somebody up on the surface');
  /* dig down towards it */
  for (let y = S.SURFACE - 1; y >= S.SURFACE - 9; y--) S.setVoxel(w, 40, y, 40, 0);
  put(p, 40.5, S.SURFACE - 9, 40.5);
  w.fx.length = 0; w.edits.length = 0;
  run(w, 0.1);
  ok(!m.hidden && fx(w, 'mole').length === 1, 'come down into the earth near it and it wakes');
  let broke = false;
  for (let i = 0; i < 60 * 6 && !broke; i++) { S.step(w, S.TICK); if (m.burrow === 0 && !m.hidden) broke = true; }
  ok(broke && Math.hypot(m.x - p.x, m.y - p.y, m.z - p.z) < 4, 'it comes through the earth at you and breaks cover (' + Math.hypot(m.x - p.x, m.y - p.y, m.z - p.z).toFixed(1) + ' away)');
  ok(w.edits.length > 10, 'leaving a tunnel (' + w.edits.length + ' blocks)');

  const w2 = flat('free');
  const m2 = S.makeEnemy(w2, 'mole', 80.5, S.SURFACE - 12, 80.5, true); w2.enemies.push(m2);
  S.addPlayer(w2, { id: 1, name: 'A' });
  S.carve(w2, 80.5, S.SURFACE - 11.6, 80.5, 0.9);
  run(w2, 0.05);
  ok(!m2.hidden, 'dig out its earth and it wakes too');
}

/* ---- chests and guns ---- */
{
  const w = flat('free');
  const p = S.addPlayer(w, { id: 1, name: 'A' }); put(p, 50.5, S.SURFACE, 50.5);
  S.setVoxel(w, 51, S.SURFACE - 1, 50, S.CHEST); w.chests.push({ x: 51, y: S.SURFACE - 1, z: 50 });
  const orig = Math.random; Math.random = () => 0.1;          /* a gun: the scattergun */
  w.fx.length = 0;
  run(w, 1 / 60);
  Math.random = orig;
  ok(S.voxAt(w, 51, S.SURFACE - 1, 50) === 0 && fx(w, 'chest').length === 1, 'standing on a chest opens it');
  ok(p.gun === 'scatter' && p.ammo === 22, 'a SCATTERGUN with 22 shots');
  p.in.ax = 1; p.in.ay = 0; p.in.az = 0; p.pf = true;
  run(w, 1 / 60);
  ok(w.bullets.length === 5 && p.ammo === 21, 'five pellets a shot, one ammo');
  const dirs = w.bullets.map(b => Math.atan2(b.vz, b.vx));
  ok(Math.max(...dirs) - Math.min(...dirs) > 0.2, 'in a fan');
  p.ammo = 1; p.fireCd = 0; p.pf = true; w.fx.length = 0;
  run(w, 1 / 60);
  ok(p.gun === '' && fx(w, 'empty').length === 1, 'run it dry and you are back to the pea-shooter');

  /* a skin stays through a knockout, a gun does not */
  S.setVoxel(w, 50, S.SURFACE, 51, S.CHEST);
  Math.random = () => 0.9;                     /* a skin */
  run(w, 1 / 60);
  Math.random = orig;
  ok(p.skin === 'horns', 'something to wear (' + p.skin + ')');
  p.gun = 'rapid'; p.ammo = 50; p.protT = 0;
  S.hurt(w, p, 500, 0, 0, 0, 0);
  ok(p.gun === '' && p.skin === 'horns', 'knocked out: the gun goes, the horns stay');
  const d = S.decode(JSON.parse(JSON.stringify(S.encode(w))));
  ok(d.players[0].skin === 'horns', 'what you wear is on the wire');

  /* the guns against the scenery */
  const g = flat('free');
  const q = S.addPlayer(g, { id: 1, name: 'A' }); put(q, 30.5, S.SURFACE, 30.5);
  for (let y = S.SURFACE; y < S.SURFACE + 4; y++) for (let z = 25; z <= 36; z++) for (let x = 34; x <= 40; x++) S.setVoxel(g, x, y, z, 3);
  q.in.ax = 1; q.in.ay = 0; q.in.az = 0;
  q.gun = 'drill'; q.ammo = 5; q.pf = true; g.edits.length = 0;
  run(g, 0.5);
  ok(g.edits.length === 3 && g.edits.every(e => e[1] === S.SURFACE + 1), 'DRILL BITS go through three blocks in a row (' + g.edits.length + ')');
  q.gun = 'slug'; q.ammo = 5; q.fireCd = 0; q.pf = true; q.in.az = 0.25; g.edits.length = 0;
  run(g, 0.4);
  ok(g.edits.length > 6, 'the SLUGGER takes a bite out of it (' + g.edits.length + ' blocks)');
  q.gun = 'ricochet'; q.ammo = 5; q.fireCd = 0; q.pf = true; q.in.ax = 1; q.in.ay = 0; q.in.az = 0;
  put(q, 30.5, S.SURFACE, 27.5);
  run(g, 1 / 60);
  const rb = g.bullets[g.bullets.length - 1];
  let flipped = false;
  for (let i = 0; i < 40 && rb.life > 0; i++) { S.step(g, S.TICK); if (rb.vx < 0) flipped = true; }
  ok(flipped, 'a RICOCHET comes back off the wall');
  q.gun = 'rapid'; q.ammo = 70; q.fireCd = 0; q.in.fire = true;
  run(g, 1);
  q.in.fire = false;
  ok(q.ammo <= 57 && q.ammo >= 54, 'the RIVETER fires fourteen a second (' + (70 - q.ammo) + ' in one)');
}

/* ---- what comes out of the hole ---- */
{
  const w = flat('free');
  const p = S.addPlayer(w, { id: 1, name: 'A' }); put(p, 20.5, S.SURFACE, 20.5); p.protT = 0;
  /* bore a shaft: the last block above the bedrock opens it */
  for (let y = S.SURFACE - 1; y > S.BEDROCK; y--) S.setVoxel(w, 30, y, 30, 0, true);
  const orig = Math.random; Math.random = () => 0.01;
  S.setVoxel(w, 30, S.BEDROCK, 30, 0, true);
  w.fx.length = 0;
  run(w, 1 / 60);
  Math.random = orig;
  ok(w.vents.length === 1 && w.vents[0].kind === 'lava' && fx(w, 'vent').length === 1, 'a shaft dug to the bedrock opens something (lava, this time)');
  ok(Math.abs(w.vents[0].x - 30.5) < 0.01 && w.vents[0].top === S.SURFACE, 'in the shaft, with its lip at the ground');
  const d = S.decode(JSON.parse(JSON.stringify(S.encode(w))));
  ok(d.vents.length === 1 && d.vents[0].kind === 'lava', 'and it is on the wire');

  /* lava: wells up the shaft and carries the digger up and out, burning */
  put(p, 30.5, S.BEDROCK, 30.5);
  run(w, 0.3);
  ok(p.hp === 100, 'a moment before it bites');
  let topY = 0;
  for (let i = 0; i < 60 * 5; i++) { S.step(w, S.TICK); topY = Math.max(topY, p.y); }
  ok(topY >= S.SURFACE - 0.5, 'it carries you up the shaft to the lip (feet got to ' + topY.toFixed(1) + ')');
  ok(p.hp < 100 && p.hp > 0, 'burning on the way, but you live (' + p.hp + ')');
  const e = enemy(w, 'walker', 32, S.SURFACE, 30.5); e.stun = 99;
  run(w, 1.2);
  ok(e.dead, 'it burns enemies standing at the lip too');
  run(w, 13);
  ok(w.vents.length === 0, 'and it dies down');

  /* tentacles hold you */
  const w2 = flat('free');
  const q = S.addPlayer(w2, { id: 1, name: 'A' }); put(q, 31.5, S.SURFACE, 30.5); q.protT = 0;
  S.openVent(w2, 30, 30, 'tentacle');
  run(w2, 1.3);
  ok(q.hp < 100 && q.grab > 0, 'tentacles hurt and grab');
  q.in.mx = 1; const x0 = q.x;
  run(w2, 0.4);
  ok(Math.abs(q.x - x0) < 0.05, 'held: going nowhere');
  run(w2, 0.8);
  ok(q.x > x0 + 1, 'then it lets go and you walk off');

  /* portal: up and out */
  const shaft = (w, x, z) => { for (let y = S.SURFACE - 1; y >= S.BEDROCK; y--) S.setVoxel(w, x, y, z, 0); };
  const w3 = flat('free');
  const r = S.addPlayer(w3, { id: 1, name: 'A' });
  shaft(w3, 30, 30);
  S.openVent(w3, 30, 30, 'portal');
  run(w3, 1.3);
  put(r, 30.5, S.BEDROCK, 30.5);
  const tele = r.teleport;
  run(w3, 1 / 60);
  ok(r.teleport === tele + 1 && r.y > 55, 'the portal puts you over a high slab (y ' + r.y.toFixed(0) + ')');

  /* bath: heals players only */
  const w4 = flat('free');
  const s = S.addPlayer(w4, { id: 1, name: 'A' }); s.hp = 40;
  shaft(w4, 30, 30);
  S.openVent(w4, 30, 30, 'bath');
  run(w4, 1.3);
  put(s, 30.5, S.BEDROCK, 30.5);
  run(w4, 2);
  ok(s.hp > 60 && s.hp < 80, 'the hot spring heals (' + s.hp.toFixed(0) + ')');

  /* palm: nothing at all */
  const w5 = flat('free');
  const u = S.addPlayer(w5, { id: 1, name: 'A' }); put(u, 30.5, S.SURFACE, 30.5); u.protT = 0;
  S.openVent(w5, 30, 30, 'palm');
  run(w5, 3);
  ok(u.hp === 100 && w5.vents.length === 1, 'the palm does nothing, on purpose');

  /* no second vent right next to the first, nor before the gap */
  const w6 = flat('free'); S.addPlayer(w6, { id: 1, name: 'A' });
  Math.random = () => 0.01;
  for (const [x, z] of [[30, 30], [33, 30], [60, 60]]) {
    for (let y = S.SURFACE - 1; y >= S.BEDROCK; y--) S.setVoxel(w6, x, y, z, 0, true);
    S.step(w6, S.TICK);
  }
  Math.random = orig;
  ok(w6.vents.length === 1, 'never two close together, nor two at once (' + w6.vents.length + ')');
}

/* ---- hearts ---- */
{
  const w = flat('coop'); w.waveT = 999;
  S.addPlayer(w, { id: 1, name: 'A' });
  run(w, 20);
  ok(w.items.length === 0, 'co-op: no hearts out of nowhere — the waves bring them');
}
