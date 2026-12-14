const S = require('../game/sim.js');
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const flat = (mode) => {
  const w = S.createWorld({ seed: 1, mode });
  for (let y = 40; y < S.SY; y++) for (let z = 0; z < S.SZ; z++) for (let x = 0; x < S.SX; x++) w.vox[S.idx(x, y, z)] = 0;
  for (let z = 0; z < S.SZ; z++) for (let x = 0; x < S.SX; x++) w.vox[S.idx(x, 39, z)] = 1;
  w.heartT = 1e9;
  return w;
};
const put = (p, x, z) => { p.x = x; p.y = 40; p.z = z; p.vx = p.vy = p.vz = 0; p.onGround = true; p.protT = 0; };
const run = (w, secs) => { for (let i = 0; i < Math.round(secs / S.TICK); i++) S.step(w, S.TICK); };
const aim = (p, x, y, z) => { const dx = x - p.x, dy = y - (p.y + S.MUZZLE), dz = z - p.z, l = Math.hypot(dx, dy, dz); p.in.ax = dx / l; p.in.ay = dy / l; p.in.az = dz / l; };

/* shooting someone */
let w = flat('free');
let a = S.addPlayer(w, { id: 1, name: 'A' }), b = S.addPlayer(w, { id: 2, name: 'B' });
put(a, 60.5, 60.5); put(b, 70.5, 60.5);
ok(a.hp === 100 && a.lives === -1 && b.lives === -1, 'free mode: 100 health, lives without end');
aim(a, b.x, b.y + 0.8, b.z);
a.pf = true; run(w, 0.4);
ok(b.hp === 90, 'one shot from ten blocks hits for 10 (' + b.hp + ')');
ok(w.fx.some(f => f[0] === 'hit' && f[1] === 2 && f[5] === 1 && f[6] === 10), 'the hit is on the wire: who, where, by whom, how much');
w.fx.length = 0;
a.in.fire = true; run(w, 1.0); a.in.fire = false; run(w, 0.4);
ok(b.hp === 40, 'held for a second: five more shots land (' + b.hp + ')');
ok(a.hp === 100, 'nobody shoots themselves');
ok(Math.abs(a.yaw - Math.PI / 2) < 0.01, 'the shooter turns to face the shot');

/* down and back */
a.in.fire = true; run(w, 1.0); a.in.fire = false;
ok(b.downT > 0 && b.hp === 0, 'ten hits and B is down');
ok(a.kills === 1 && b.deaths === 1, 'A gets the knockout');
ok(w.fx.some(f => f[0] === 'ko' && f[1] === 2 && f[2] === 1), 'the knockout is on the wire');
const tele = b.teleport;
a.pf = true; run(w, 0.3);
ok(b.hp === 0, 'a down player cannot be hurt');
run(w, S.DOWN_TIME);
ok(b.downT === 0 && b.hp === 100 && b.teleport === tele + 1, 'back after ' + S.DOWN_TIME + ' s, healed, somewhere new');
ok(b.protT > 0, 'and safe for a moment');
aim(a, b.x, b.y + 0.8, b.z); a.pf = true; run(w, 0.2);
const firstBack = b.hp;
ok(firstBack === 100 || Math.hypot(a.x - b.x, a.z - b.z) > 40, 'a shot in that moment does nothing (' + firstBack + ')');

/* shooting blocks */
w = flat('free'); a = S.addPlayer(w, { id: 1, name: 'A' }); put(a, 60.5, 60.5);
S.setVoxel(w, 65, 40, 60, S.BRICK); S.setVoxel(w, 65, 41, 60, S.BRICK);
aim(a, 65.5, 40.5, 60.5);
let shots = 0;
while (S.voxAt(w, 65, 40, 60) !== 0 && shots < 20) { a.pf = true; run(w, 0.25); shots++; }
ok(shots === 5, 'a built block stands five shots (' + shots + ')');
ok(w.edits.some(e => e.join() === '65,40,60,0'), 'and its going is on the wire');
S.setVoxel(w, 62, 40, 60, 0);
w.edits.length = 0;
aim(a, 60.5, 38.5, 63.5);
for (let i = 0; i < 6; i++) { a.pf = true; run(w, 0.25); }
ok(w.edits.length >= 2, 'shooting the ground digs it out, two shots a soil block (' + w.edits.length + ' blocks)');
aim(a, 60.5, 0.5, 60.5); a.y = 3;
for (let x = 55; x < 66; x++) for (let z = 55; z < 66; z++) for (let y = 2; y < 40; y++) S.setVoxel(w, x, y, z, 0);
a.y = 2; a.onGround = true;
const before = S.voxAt(w, 60, 1, 60);
for (let i = 0; i < 10; i++) { a.pf = true; run(w, 0.25); a.y = 2; }
ok(S.voxAt(w, 60, 1, 60) === before && before === 5, 'bedrock takes any number of shots');

/* bullets stop at walls */
w = flat('free'); a = S.addPlayer(w, { id: 1, name: 'A' }); b = S.addPlayer(w, { id: 2, name: 'B' });
put(a, 60.5, 60.5); put(b, 70.5, 60.5);
for (let y = 40; y < 43; y++) for (let z = 58; z < 63; z++) S.setVoxel(w, 65, y, z, S.DIRT || 2);
aim(a, b.x, b.y + 0.8, b.z);
a.pf = true; run(w, 0.4);
ok(b.hp === 100, 'a wall in between takes the shot');
ok(w.bullets.length === 0, 'and the shot is gone');
/* range */
w = flat('free'); a = S.addPlayer(w, { id: 1, name: 'A' }); b = S.addPlayer(w, { id: 2, name: 'B' });
put(a, 10.5, 60.5); put(b, 60.5, 60.5);
aim(a, b.x, b.y + 0.8, b.z); a.pf = true; run(w, 1.2);
ok(b.hp === 100 && w.bullets.length === 0, 'fifty blocks is out of range (shots fly ' + (S.BULLET_SPEED * S.BULLET_LIFE).toFixed(0) + ')');

/* slam */
w = flat('free'); a = S.addPlayer(w, { id: 1, name: 'A' }); b = S.addPlayer(w, { id: 2, name: 'B' });
const c = S.addPlayer(w, { id: 3, name: 'C' });
put(a, 60.5, 60.5); put(b, 62.3, 60.5); put(c, 58.7, 60.5);
a.in.ax = 1; a.in.ay = 0; a.in.az = 0;
a.ps = true; run(w, S.TICK);
ok(b.hp === 70 && c.hp === 100, 'the slam hurts who is in front (30), not who is behind');
ok(b.vx > 10 && b.vy > 5 && b.stun > 0, 'and throws them: away and up (vx ' + b.vx.toFixed(1) + ', vy ' + b.vy.toFixed(1) + ')');
ok(w.fx.some(f => f[0] === 'kb' && f[1] === 2), 'the throw is on the wire, so a predicting client can follow it');
const x0 = b.x; run(w, 0.6);
ok(b.x - x0 > 4, 'B flies ' + (b.x - x0).toFixed(1) + ' blocks');
ok(S.voxAt(w, 62, 39, 60) === 0 && S.voxAt(w, 60, 39, 60) !== 0, 'a crater in front of A, the ground under A untouched');
ok(a.slamCd > 0, 'the slam has a wait');
a.ps = true; run(w, 0.1);
ok(a.ps === false, 'a slam asked for deep in the wait is dropped');
put(b, 62.3, 60.5); b.hp = 100;
run(w, 0.9); a.ps = true; run(w, S.TICK);
ok(b.hp === 70, 'after the wait it slams again');

/* knockout by slam credits the slammer */
b.hp = 20; put(b, 62.3, 60.5); a.slamCd = 0; a.ps = true; run(w, S.TICK);
ok(b.downT > 0 && a.kills === 1, 'a slam can knock out, and counts');

/* versus */
w = flat('vs'); a = S.addPlayer(w, { id: 1, name: 'A' }); b = S.addPlayer(w, { id: 2, name: 'B' });
const d = S.addPlayer(w, { id: 3, name: 'D' }); w.started = 3;
ok(a.lives === S.LIVES_VS, 'versus: ' + S.LIVES_VS + ' lives');
for (let i = 0; i < 3; i++) { put(b, 60.5, 60.5); S.hurt(w, b, 200, 1, b.x, b.y, b.z); run(w, S.DOWN_TIME + 0.1); }
ok(b.lives === 0 && b.downT === Infinity, 'three knockouts and B is out for the round');
ok(!w.over, 'two left standing: not over yet');
for (let i = 0; i < 3; i++) { put(d, 60.5, 60.5); S.hurt(w, d, 200, 0, d.x, d.y, d.z); run(w, S.DOWN_TIME + 0.1); }
ok(w.over && w.result && w.result.players[0].id === 1, 'one left: over, and A wins');
ok(w.result.players[1].id === 3 && w.result.players[2].id === 2, 'then whoever lasted longest');
ok(a.kills === 3 && d.kills === 0, 'kills: 3 for A (who took B), none for a fall with nobody to blame');

/* hearts */
w = flat('free'); a = S.addPlayer(w, { id: 1, name: 'A' }); put(a, 60.5, 60.5); a.hp = 40;
w.items.push({ id: 1, x: 62.5, y: 40, z: 60.5 });
a.in.mx = 1; run(w, 0.5); a.in.mx = 0;
ok(a.hp === 75 && w.items.length === 0, 'walking into a heart heals 35');
w.items.push({ id: 2, x: 70.5, y: 45, z: 60.5 });
run(w, 1.5);
ok(w.items[0].y === 40, 'a heart in the air falls to the ground (' + w.items[0].y + ')');
S.setVoxel(w, 70, 40, 60, S.BRICK); run(w, S.TICK);
ok(w.items[0].y === 41, 'built over, it sits on top (' + w.items[0].y + ')');
w.heartT = 0; run(w, S.TICK);
ok(w.items.length === 2, 'hearts turn up on their own');

/* dummies */
w = flat('free'); const dm = S.addPlayer(w, { id: 9, name: 'DUMMY', color: 'dummy', bot: true });
run(w, 5);
ok(dm.bot && S.colorOf('dummy').id === 'dummy', 'a dummy is grey and runs itself');

/* wire */
w = flat('vs'); a = S.addPlayer(w, { id: 1, name: 'A' }); b = S.addPlayer(w, { id: 2, name: 'B', bot: true });
put(a, 60.5, 60.5); put(b, 64.5, 60.5); b.protT = 1;
aim(a, b.x, b.y + 0.8, b.z); a.pf = true; run(w, S.TICK);
w.items.push({ id: 4, x: 1.5, y: 40, z: 2.5 });
S.hurt(w, a, 30, 2, a.x, a.y, a.z);
const e = S.decode(JSON.parse(JSON.stringify(S.encode(w))));
const ea = e.players[0], eb = e.players[1];
ok(ea.hp === 70 && ea.lives === 3 && ea.down === 0 && eb.prot && eb.bot, 'health, lives, down, protected and dummy ride in the snapshot');
ok(e.bullets.length === 1 && e.bullets[0].owner === 1 && Math.abs(e.bullets[0].vx - 55) < 0.5, 'shots in flight ride along');
ok(e.items.length === 1 && e.items[0].x === 1.5, 'and hearts');
ok(e.fx.some(f => f[0] === 'hit'), 'and what happened since the last one');
S.hurt(w, a, 200, 2, a.x, a.y, a.z); a.lives = 0; a.downT = Infinity;
ok(S.decode(S.encode(w)).players[0].down === -1, 'out of the round reads as -1');
