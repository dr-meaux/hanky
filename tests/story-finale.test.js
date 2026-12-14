/* The P3 finale prototype (T06) in the real sim, without a browser. The
   world side of it (spawning, checkpoints, loading a section, the
   epilogue) is Finale.Stage, the same code the browser runs.

   What is checked: the level is what it says it is; both ways up to B work;
   B opens as in P2 and a tunnel of your own opens nothing (A21, A36); the
   C05 fight is exactly its four and Gary is there only after it, found only
   when Hanky is next to him then (A22); a knockout is a retry, also in the
   step of the last kill; chapter 06 starts from its own section with B open
   and the chapter's loadout, said (A23), or from the live world with
   nothing topped up; the way out works from Gary's anchor with no blocks
   (A39); the brute's crater leaves the way out alone (A24); no way out
   before the exit fight is clear or while B is blocked (A25, A37); a
   sealed passage after the fight can be dug out, restarted or reset (A40);
   a failed epilogue is retried and counts nothing (A26); one ending (A27);
   Gary and Tready are never targets. */
'use strict';
const S = require('../game/sim.js'), Finale = require('../game/finale.js'), Shaft = require('../game/shaft.js');
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const H = Finale.HANKY, G = Finale.GARY, T = Finale.TREADY, MAT = Finale.MAT;
const L = Finale.level();

function setup(opt) {
  const w = Finale.build(S);
  const h = S.addPlayer(w, { id: H, name: 'HANKY', color: 'red' });
  place(h, L.start.x, L.start.z, L.start.stand);
  h.inv = 30; h.protT = 0;
  const r = new Finale.Runner(opt);
  const st = { says: [], seqs: [], banners: [], chapters: [], endings: 0, results: 0, moved: 0, shown: 0 };
  const stage = new Finale.Stage(S, w, L, r, {
    say: c => st.says.push(c), seq: n => st.seqs.push(n), banner: c => st.banners.push(c), moved: () => st.moved++,
    chapter: m => st.chapters.push(m), ending: () => st.endings++, result: () => st.results++, gary: () => st.shown++
  });
  stage.apply(r.start());
  const step = (secs, each) => {
    for (let i = 0; i < Math.max(1, Math.round(secs * 60)); i++) {
      if (each && each() === false) break;
      S.step(w, S.TICK);
      stage.step();
      stage.apply(r.tick(S.TICK));
      w.fx.length = 0; w.edits.length = 0;
    }
  };
  const until = (cond, secs) => { let t = 0; step(secs || 10, () => { t++; return !cond(); }); return cond(); };
  const ui = cmd => stage.apply(r.dispatch({ type: 'ui', cmd }));
  return { w, h, r, st, stage, step, until, ui };
}
function place(p, x, z, y) { p.x = x; p.z = z; p.y = y; p.vx = p.vy = p.vz = 0; p.teleport = (p.teleport || 0) + 1; }

/* A steering hand: walk at each waypoint; jump when it is higher, and
   (only if allowed) jump again at the top of the first. No blocks. */
function hand(h, pts, dbl) {
  const s = { k: 0, jumps: 0, doubles: 0 };
  s.each = () => {
    if (s.k >= pts.length) { h.in.mx = h.in.mz = 0; return false; }
    const g = pts[s.k], dx = g.x - h.x, dz = g.z - h.z, d = Math.hypot(dx, dz);
    h.in.mx = d > 0.05 ? dx / Math.max(d, 1) : 0; h.in.mz = d > 0.05 ? dz / Math.max(d, 1) : 0;
    if (!g.walk && h.onGround && d < (g.far || 1.4) && h.y < g.stand - 0.5) { h.pj = true; s.jumps++; }
    else if (dbl && !g.walk && !h.onGround && h.vy < 1 && h.jumps > 0 && h.y < g.stand - 0.2) { h.pj = true; s.doubles++; }
    if (h.onGround && Math.abs(h.y - g.stand) < 0.01 && d < 0.9) s.k++;
    return true;
  };
  return s;
}
const ledgeRoute = () => L.ledges.map(l => ({ x: l.cells[0][0] + 0.5, z: l.cells[0][1] + 0.5, stand: l.stand })).concat([L.rim]);
/* from Gary's anchor, along the old chamber, up the stair, across the junction, up the ledges, out */
const wayOut = () => [{ x: 56.5, z: 89.5, stand: 26, walk: true }, { x: 64.5, z: 84.5, stand: 26, walk: true },
  { x: 64.5, z: 79.5, stand: 26, walk: true }, { x: 64.5, z: 72.5, stand: 32, walk: true }, { x: 63.5, z: 66.5, stand: 32, walk: true }].concat(ledgeRoute());
const killAll = (w, ids) => { for (const e of w.enemies) if (!ids || ids.indexOf(e.id) >= 0) S.killEnemy(w, e, H); };
const ledgeCells = () => { const c = []; for (const l of L.ledges) for (const [x, z] of l.cells) for (let y = l.stand - 1 < L.shaftLo ? L.floor : l.stand - 1; y < l.stand; y++) c.push([x, y, z]); return c; };
const allRock = (w, cells) => cells.every(([x, y, z]) => S.voxAt(w, x, y, z) === MAT.ROCK);

/* the finale from the top, quickly: B opened from the cap, down, the C05 fight cleared, Gary found */
function throughC05(c) {
  const { w, h, r, step, until } = c;
  place(h, 64.5, 64.5, L.plat);
  step(0.2);
  S.dig(w, h, 64, L.capY, 64, {});
  until(() => r.step === 'DESCEND' && r.saved && r.saved.label === 'opened', 4);
  place(h, 64.5, 81.5, L.deepFloor);
  until(() => r.enc && r.enc.state === 'ACTIVE', 5);
  killAll(w);
  until(() => r.step === 'FIND' && r.facts.garyShown, 2);
  const g = S.getPlayer(w, G);
  place(h, g.x + 1.5, g.z, g.y);
  until(() => r.step === 'REUNION', 2);
}

/* ---------------- the level ---------------- */
{
  const w = Finale.build(S);
  ok(w.mode === 'story' && w.log && w.shafts === null && w.heartT === Infinity && w.chests.length === 0 && w.enemies.length === 0,
     'a quiet story world: no chests, no moles, no hearts, no shafts');
  ok(S.topAt(w, 40, 40) + 1 === L.ground && S.topAt(w, 70, 70) + 1 === L.plat && S.topAt(w, 61, 49) + 1 === 43 && S.topAt(w, 55, 50) + 1 === 42,
     'the ground at 40, the plateau with B at 44; in front of it a step three up and a stair two up');
  ok(Shaft.capLeft(S, w, L) === 9 && Shaft.blockers(S, w, L.passage).length === 2 && !Shaft.openNow(S, w, L),
     'B: a 3×3 cap of slab, and the way out (1×2, as in P2) closed by two of it');
  let air = true;
  for (let y = L.junction.y0; y <= L.junction.y1; y++) for (const [x, z] of [[56, 56], [72, 72], [56, 72], [60, 68]]) if (S.voxAt(w, x, y, z)) air = false;
  ok(air && S.voxAt(w, 60, L.floor - 1, 68) === MAT.ROCK && S.voxAt(w, 60, L.deepFloor - 1, 85) === MAT.ROCK && S.voxAt(w, 50, L.deepFloor - 1, 89) === MAT.ROCK,
     'the junction five high, the old chamber and the niche: on floors of old stone');
  let stair = true;
  for (let z = L.stairs.z0; z <= L.stairs.z1; z++) {
    const s = L.stairs.top - (z - L.stairs.z0);
    if (S.voxAt(w, 64, s - 1, z) !== MAT.ROCK || S.voxAt(w, 64, s, z) !== 0 || S.voxAt(w, 64, s + 2, z) !== 0) stair = false;
  }
  ok(stair && L.stairs.top === L.floor - 1 && L.stairs.top - (L.stairs.z1 - L.stairs.z0) === L.deepFloor, 'the stair: one block a step, from the junction down to the chamber');
  ok(allRock(w, ledgeCells()) && L.ledges.map(l => l.stand).join() === '34,36,38,40,42' && L.ledges[4].stand + 2 === L.plat,
     'the ledges up the shaft, 34 to 42, two apart, old stone; the two lowest are posts from the junction floor');
  const rooms = Object.keys(L.spawns).every(k => L.spawns[k].every(([x, y, z]) => Finale.roomAt(S, w, x, y, z, 2)));
  ok(rooms && Finale.roomAt(S, w, L.anchor.x, L.anchor.stand, L.anchor.z) && Finale.roomAt(S, w, L.c06.x, L.c06.stand, L.c06.z),
     'every spawn spot, Gary\'s anchor and chapter 06\'s start have room');
}

/* ---------------- the way up to B ---------------- */
{
  const { h, r, st, step } = setup();
  step(0.2);
  ok(r.step === 'ROUTE' && r.view().obj === 'C04_H02' && r.view().hint === 'C04_H03' && r.view().mark === 'cap',
     'on the ground: REACH THE OLD ENTRANCE, "Space · Press again in the air", B marked');
  const s = hand(h, [{ x: 61.5, z: 49.5, stand: 43, far: 2.2 }, { x: 61.5, z: 54.5, stand: 44, walk: true }, { x: 63.5, z: 60.5, stand: 44, walk: true }], true);
  step(15, s.each);
  step(0.1);
  ok(s.k === 3 && s.doubles >= 1 && h.y === L.plat, 'one double jump onto the step, a step up onto the plateau (' + s.jumps + ' jump, ' + s.doubles + ' double presses)');
  ok(r.step === 'OPEN' && r.facts.platformReached && st.says.join() === 'C04_D05,C04_D06,C05_D01',
     'at B: "There was an opening here." "I should have looked underneath." "Try underneath that."');
  ok(r.view().obj === 'C05_H01' && r.view().hint === 'C05_H02' && r.view().mark === 'cap', 'OPEN THE OLD ENTRANCE, the cap marked');
}
{
  const { h, r, step } = setup({ touch: true });
  ok(r.view().hint === 'C04_H04', 'on a phone the hint is "Tap JUMP again in the air."');
  const s = hand(h, [{ x: 55.5, z: 49.5, stand: 42 }, { x: 55.5, z: 52.5, stand: 44 }, { x: 62.5, z: 60.5, stand: 44, walk: true }], false);
  step(15, s.each);
  step(0.1);
  ok(s.k === 3 && s.doubles === 0 && r.step === 'OPEN', 'or the other way: two single jumps up the stair, and no double');
}

/* ---------------- A21/A36: a tunnel of your own, the cap still on ---------------- */
{
  const { w, h, r, step } = setup();
  for (let i = 0; i <= 8; i++) for (let y = 39 - i; y <= 40 - i; y++) S.setVoxel(w, 50, y, 64 - 8 + i, 0, true);
  for (let x = 50; x <= 56; x++) for (let y = 32; y <= 33; y++) S.setVoxel(w, x, y, 64, 0, true);
  place(h, 58.5, 64.5, L.floor);
  step(0.3);
  ok(r.facts.shaftReached && !r.facts.opened && r.step === 'OPEN' && r.view().obj === 'C05_H01' && r.view().mark === 'cap',
     'into the junction by a tunnel of his own: reached, not opened; the goal stays on the marked cap');
  place(h, 63.5, 63.5, L.ledges[4].stand);           /* up the ledges to the top one, then dig the cap from below */
  step(0.1);
  S.dig(w, h, 64, L.capY, 65, {});
  step(3 / 60);
  ok(r.facts.opened && r.step === 'DESCEND' && Shaft.capLeft(S, w, L) === 0, 'reached first, opened second: one block, the cap goes, B is open');
}

/* ---------------- C05: the fight, Gary, the reunion ---------------- */
{
  const c = setup(), { w, h, r, st, step, until, ui } = c;
  place(h, 64.5, 64.5, L.plat);
  step(0.2);
  ok(S.dig(w, h, 64, L.capY, 64, {}), 'standing on the cap, one dig under his feet');
  ok(until(() => r.step === 'DESCEND' && r.saved && r.saved.label === 'opened', 4),
     'the cap goes, he falls in: B open, "Yes. That\'s the one.", a checkpoint once he lands');
  ok(r.view().obj === 'C05_H03' && st.says.indexOf('C05_D02') >= 0, 'FOLLOW THE OLD PASSAGE');
  /* down the stair on foot */
  const s = hand(h, [{ x: 64.5, z: 70.5, stand: 32, walk: true }, { x: 64.5, z: 81.5, stand: 26, walk: true }]);
  step(8, s.each);
  ok(s.k === 2 && r.step === 'FIGHT05' && r.facts.chamberReached, 'across the junction and down the stair on foot: in the old chamber, CLEAR THE AREA');
  ok(r.saved.label === 'c05' && w.enemies.length === 0, 'the pre-fight checkpoint first, nothing spawned yet');
  ok(until(() => r.enc.state === 'ACTIVE', 3) && w.enemies.map(e => e.kind).sort().join() === 'hopper,walker,walker,walker' && r.enc.roster.length === 4,
     'then exactly its four: three walkers and a hopper, registered');
  ok(r.view().obj === 'C05_H04' && r.view().left === 4, 'CLEAR THE AREA · 4 LEFT');
  /* A22: at Gary's anchor with the fight on: nobody there, nothing found */
  place(h, L.anchor.x, L.anchor.z, L.anchor.stand);
  step(0.5);
  ok(!S.getPlayer(w, G) && r.step === 'FIGHT05' && !r.facts.garyFound, 'A22: at Gary\'s anchor while they are alive: no Gary, no reunion');
  place(h, 66.5, 82.5, L.deepFloor);
  step(0.2);
  killAll(w);
  step(2 / 60);
  ok(r.step === 'FIND' && r.facts.c05Cleared && r.facts.garyShown && st.shown === 1, 'the four beaten: Gary is put at his anchor, now that it is safe');
  const g = S.getPlayer(w, G);
  ok(g && g.untargetable && g.protT === Infinity && Math.hypot(g.x - L.anchor.x, g.z - L.anchor.z) < 0.01 && r.view().obj === 'C05_H05' && r.view().mark === 'gary',
     'FIND GARY, and Gary marked: never hurt, never a target');
  step(1);
  ok(r.step === 'FIND' && !r.facts.garyFound, 'A22: having been there before counts for nothing: found only when Hanky is next to him now');
  place(h, g.x + 2, g.z, g.y);
  step(2 / 60);
  ok(r.step === 'REUNION' && r.facts.garyFound && st.seqs.join() === 'reunion' && r.committed.filter(x => x === 'FOUND').length === 1,
     'next to him: found, once, and the reunion plays');
  ui('next');
  const v = r.view();
  ok(r.step === 'BREAK' && v.modal && v.modal.title === 'C05_H06' && v.modal.text === 'M01_H10' && v.modal.note === Finale.PROTO.reset,
     'the chapter ends: GARY FOUND · RETURN TO THE SURFACE, the recap, and the reset said out loud');
  /* A23: chapter 06 from its own section */
  h.hp = 37; h.inv = 3; h.gun = 'scatter'; h.ammo = 4;
  S.setVoxel(w, 60, L.deepFloor, 85, S.BRICK, true);
  ui('continue');
  ok(r.step === 'TO_EXIT' && st.chapters.join() === 'reset' && h.hp === S.HP_MAX && h.inv === 30 && h.gun === '' && h.ammo === 0,
     'A23: chapter 06 starts from its section: 100 health, 30 blocks, the pea shooter');
  ok(Buffer.compare(Buffer.from(w.vox), Buffer.from(Finale.voxels(S, { open: true }))) === 0 && Shaft.openNow(S, w, L),
     'A23: the ground as authored, B open, what was built in chapter 05 gone');
  const g2 = S.getPlayer(w, G);
  ok(g2 && Math.hypot(g2.x - L.anchor.x, g2.z - L.anchor.z) < 0.01 && Math.hypot(h.x - L.c06.x, h.z - L.c06.z) < 0.01 && st.says.indexOf('C06_G01') >= 0,
     'Gary waits at his anchor: "I\'ll head up when it\'s clear."');
  ok(r.facts.opened && r.facts.garyFound && !r.facts.exitCleared && r.view().obj === 'C06_H01', 'the facts carried: B opened, Gary found; REACH THE EXIT PASSAGE');
  step(0.2);
  ok(r.saved && r.saved.label === 'c06start', 'and a checkpoint at the section\'s start');
}

/* ---------------- a knockout is a retry ---------------- */
{
  const c = setup(), { w, h, r, step, until, ui } = c;
  place(h, 64.5, 64.5, L.plat); step(0.2); S.dig(w, h, 64, L.capY, 64, {});
  until(() => r.saved && r.saved.label === 'opened', 4);
  place(h, 64.5, 81.5, L.deepFloor);
  until(() => r.enc && r.enc.state === 'ACTIVE', 5);
  const before = r.enc.roster.slice(), at = { x: r.saved && h.x, z: h.z };
  /* the last kill and the knockout in one step */
  for (const e of w.enemies.slice(1)) S.killEnemy(w, e, H);
  step(1 / 60);
  S.killEnemy(w, w.enemies[0], H);
  S.hurt(w, h, 999, 0, h.x, h.y, h.z, 'touch');
  step(1 / 60);
  ok(r.failed && r.step === 'FIGHT05' && !r.facts.c05Cleared && h.downT === Infinity && r.view().modal.title === 'M00_H11',
     'the last kill and a knockout in the same step: KNOCKED OUT, not cleared');
  const ep = r.epoch;
  ui('retry');
  ok(r.epoch === ep + 1 && r.step === 'FIGHT05' && !r.failed && h.hp === S.HP_MAX && !(h.downT > 0) && w.enemies.length === 0 && !S.getPlayer(w, G),
     'RETRY: the pre-fight checkpoint, full health, nobody about');
  ok(until(() => r.enc.state === 'ACTIVE', 3) && r.enc.roster.every(id => before.indexOf(id) < 0) && r.m.ko.c05 === 1,
     'and the fight again, with four new ones');
  const stale = r.batch([{ type: 'resolved', id: r.enc.roster[0], epoch: ep }]);
  ok(stale.length === 0 && r.enc.resolved.length === 0, 'a kill from before the retry does not count in it');
  void at;
}

/* ---------------- C06: the exit fight, the way out ---------------- */
{
  const c = setup(), { w, h, r, st, step, until, ui } = c;
  throughC05(c);
  ui('next'); ui('continue');
  step(0.2);
  /* A25: up top before the exit fight: no way out */
  place(h, 70.5, 60.5, L.plat);
  step(0.3);
  ok(r.step === 'TO_EXIT' && !r.facts.playerExit, 'A25: up top before the exit fight: nothing');
  place(h, 64.5, 70.5, L.floor);
  step(0.1);
  ok(r.step === 'FIGHT06' && r.facts.exitReached && r.view().obj === 'C06_H02', 'into the junction: CLEAR THE EXIT AREA');
  ok(until(() => r.enc.state === 'ACTIVE', 3) && r.saved.label === 'c06' && w.enemies.map(e => e.kind).sort().join() === 'brute,hopper,walker,walker',
     'a checkpoint, then exactly its four: two walkers, a hopper, a brute');
  place(h, 70.5, 60.5, L.plat);
  step(0.3);
  ok(r.step === 'FIGHT06' && !r.facts.playerExit, 'A25: out on top with them alive: nothing');
  place(h, 60.5, 68.5, L.floor);
  /* A24: the brute goes down against the posts, on the junction floor */
  const brute = w.enemies.find(e => e.kind === 'brute');
  brute.x = 64.5; brute.z = 62.4; brute.y = L.floor; brute.vx = brute.vz = 0;
  S.killEnemy(w, brute, H);
  ok(allRock(w, ledgeCells()) && S.voxAt(w, 64, L.floor - 1, 62) === MAT.ROCK && S.voxAt(w, 63, L.floor - 1, 61) === MAT.ROCK,
     'A24: the brute\'s crater at the posts takes neither the posts, the ledges nor the floor');
  killAll(w);
  step(2 / 60);
  ok(r.step === 'ASCENT' && r.facts.exitCleared && st.says.indexOf('C06_D01') >= 0 && r.view().obj === 'C06_H03' && r.view().hint === 'C06_H04',
     'cleared: REACH THE SURFACE, "Use the ledges…", "You know the way now."');
  step(0.2);
  ok(r.saved.label === 'ascent', 'a checkpoint before the climb');
  /* A37/A40: the passage sealed after the fight */
  const cell = [L.passage.x0, L.capY, L.passage.z0 + 1];
  S.setVoxel(w, cell[0], cell[1], cell[2], S.BRICK, true);
  step(1 / 60);
  ok(r.view().obj === 'C06_H08' && r.view().mark === 'blockers', 'A40: a block in the passage: CLEAR THE EXIT OPENING takes over, the block marked');
  place(h, cell[0] - 0.5, cell[2] + 0.5, L.plat);
  step(0.3);
  ok(r.step === 'ASCENT' && !r.facts.playerExit, 'A25: up top with B blocked: nothing');
  ok(S.dig(w, h, cell[0], cell[1], cell[2], {}), 'dig it out from the lip');
  step(2 / 60);
  ok(r.step === 'ENDING' && r.facts.playerExit && r.facts.garyReturned && r.facts.campaignComplete && st.endings === 1,
     'up top, B clear now, the fight over, Gary found: the way out, then the epilogue, ready: CAMPAIGN COMPLETE');
  const g = S.getPlayer(w, G), t = S.getPlayer(w, T);
  ok(g && t && t.skin === 'crown' && t.color === 'blue' && t.untargetable && Math.hypot(g.x - L.epi.gary.x, g.z - L.epi.gary.z) < 0.01 &&
     Math.hypot(h.x - L.epi.hanky.x, h.z - L.epi.hanky.z) < 0.01 && w.enemies.length === 0,
     'the epilogue: Hanky, Gary and Tready (blue, with the crown) on the plateau, nobody else');
  ok(r.view().buttons.length === 1 && r.view().buttons[0].cue === 'M01_H01', 'SKIP DIALOGUE, and nothing else to press');
  ui('next');
  ok(r.step === 'RESULT' && st.results === 1, 'the result');
  step(20);
  ok(st.results === 1 && st.endings === 1 && r.committed.filter(x => x === 'CAMPAIGN').length === 1 && w.enemies.length === 0 && w.items.length === 0,
     'A27: one ending, recorded once; twenty seconds on, no wave, nothing else');
}

/* ---------------- A39/A23: out from Gary's anchor with no blocks ---------------- */
{
  const c = setup({ from: 'c06' }), { w, h, r, step, until } = c;
  ok(r.step === 'TO_EXIT' && r.facts.opened && r.facts.garyFound && h.inv === 30 && Shaft.openNow(S, w, L) && S.getPlayer(w, G),
     'chapter 06 on its own: its section, B open, Gary waiting');
  place(h, 64.5, 70.5, L.floor);
  until(() => r.enc && r.enc.state === 'ACTIVE', 5);
  killAll(w);
  step(2 / 60);
  ok(r.step === 'ASCENT', 'the exit fight cleared');
  place(h, L.anchor.x + 1.5, L.anchor.z, L.anchor.stand);
  h.inv = 0; h.gun = '';
  const s = hand(h, wayOut());
  let digs = 0, built = r.m.built;
  const t0 = w.time;
  step(40, () => { digs += w.log.filter(e => e[0] === 'dig').length; return s.each(); });
  step(0.1);
  ok(s.k === wayOut().length && r.facts.playerExit && r.step === 'ENDING',
     'A39: from Gary\'s anchor to the top, no blocks, the pea shooter, single jumps (' + (w.time - t0).toFixed(1) + ' s, ' + s.jumps + ' jump presses)');
  ok(h.inv === 0 && digs === 0 && r.m.built === built && s.doubles === 0, 'nothing built, nothing dug, no double jump on the way');
}

/* ---------------- A24: the route after the brute, climbed ---------------- */
{
  const c = setup({ from: 'c06' }), { w, h, r, step, until } = c;
  place(h, 64.5, 70.5, L.floor);
  until(() => r.enc && r.enc.state === 'ACTIVE', 5);
  /* the brute goes down in the shaft itself, on the second ledge */
  const brute = w.enemies.find(e => e.kind === 'brute');
  brute.x = 65.5; brute.z = 64.0; brute.y = L.ledges[1].stand;
  S.killEnemy(w, brute, H);
  killAll(w);
  step(2 / 60);
  place(h, 63.5, 66.5, L.floor);
  h.inv = 0;
  const s = hand(h, ledgeRoute());
  step(20, s.each);
  step(0.1);
  ok(allRock(w, ledgeCells()) && s.k === ledgeRoute().length && r.step === 'ENDING',
     'A24: a brute down on a ledge in the shaft: the ledges stand, and the climb out still works with nothing');
}

/* ---------------- A40: a sealed passage, restarted or reset ---------------- */
{
  const c = setup({ from: 'c06' }), { w, h, r, step, until, ui } = c;
  place(h, 64.5, 70.5, L.floor);
  until(() => r.enc && r.enc.state === 'ACTIVE', 5);
  killAll(w);
  step(0.3);
  ok(r.saved.label === 'ascent', 'the exit fight over, the checkpoint before the climb');
  for (let z = L.passage.z0; z <= L.passage.z1; z++) for (let y = L.passage.y0; y <= L.passage.y1; y++) S.setVoxel(w, L.passage.x0, y, z, S.BRICK, true);
  step(1 / 60);
  ok(!Shaft.openNow(S, w, L) && r.view().obj === 'C06_H08' && r.view().buttons.some(b => b.id === 'restart') && r.view().buttons.some(b => b.id === 'reset'),
     'A40: the passage bricked up: CLEAR THE EXIT OPENING, with RESTART CHECKPOINT and RESET SECTION on offer');
  ui('restart');
  ok(r.view().modal.text === 'M00_H10', 'RESTART CHECKPOINT asks first');
  ui('yes');
  ok(Shaft.openNow(S, w, L) && r.step === 'ASCENT' && r.facts.exitCleared, 'restarted: B as it was after the fight, still clear of them');
  for (let y = L.passage.y0; y <= L.passage.y1; y++) S.setVoxel(w, L.passage.x0, y, L.passage.z0, S.BRICK, true);
  step(1 / 60);
  ui('reset');
  ok(r.view().modal.note === Finale.PROTO.resetAsk, 'RESET SECTION asks first, and says what is lost');
  const ep = r.epoch;
  ui('yes');
  ok(Shaft.openNow(S, w, L) && r.step === 'TO_EXIT' && !r.facts.exitCleared && r.epoch === ep + 1 && r.m.resets === 1 && h.inv === 30,
     'reset: the section as authored, B open, the exit fight to come again');
}

/* ---------------- A26: the epilogue fails to load ---------------- */
{
  const c = setup({ from: 'c06' }), { w, h, r, st, stage, step, until, ui } = c;
  place(h, 64.5, 70.5, L.floor);
  until(() => r.enc && r.enc.state === 'ACTIVE', 5);
  killAll(w);
  step(0.2);
  stage.faults.epilogue = 1;
  place(h, 70.5, 60.5, L.plat);
  step(0.1);
  const v = r.view();
  ok(r.step === 'EPILOGUE' && r.error === 'M01_H17' && !r.facts.garyReturned && !r.facts.campaignComplete && st.endings === 0 &&
     v.modal && v.modal.text === 'M01_H17' && v.modal.buttons[0].id === 'epiRetry',
     'A26: an anchor blocked: "This scene could not load…", RETRY; nothing returned, nothing complete');
  ui('epiRetry');
  ok(r.step === 'ENDING' && r.facts.campaignComplete && st.endings === 1 && r.committed.filter(x => x === 'CAMPAIGN').length === 1,
     'RETRY loads it again, the anchors hold: complete, once');
}

/* ---------------- live: the same world, nothing topped up ---------------- */
{
  const c = setup({ c06: 'live' }), { w, h, r, st, step, ui } = c;
  throughC05(c);
  S.setVoxel(w, 60, L.deepFloor, 85, S.BRICK, true);
  h.hp = 41; h.inv = 7;
  const vox = w.vox.slice(), at = [h.x, h.y, h.z];
  ui('next');
  ok(r.step === 'TO_EXIT' && st.chapters.join() === 'live' && st.banners.join() === 'C05_H06' && st.says.indexOf('M01_H10') >= 0,
     'live: no break, the banner and the recap, and chapter 06 carries straight on');
  ok(Buffer.compare(Buffer.from(w.vox), Buffer.from(vox)) === 0 && h.hp === 41 && h.inv === 7 && h.x === at[0] && h.z === at[2] && S.getPlayer(w, G),
     'the world as it was, what was built still there; Hanky where he stood, 41 health, 7 blocks: nothing topped up');
  step(0.2);
  ok(r.saved.label === 'c06start' && r.m.c06.mode === 'live' && r.m.c06.hp === 41, 'a checkpoint of the live world; the start counted for the result');
}

/* ---------------- Gary and Tready are never targets ---------------- */
{
  const w = Finale.build(S, { open: true });
  const h = S.addPlayer(w, { id: H, name: 'HANKY', color: 'red' });
  place(h, 70.5, 85.5, L.deepFloor); h.protT = 0;
  const g = S.addPlayer(w, { id: G, name: 'GARY', color: 'dummy' });
  place(g, 58.5, 85.5, L.deepFloor); g.untargetable = true; g.protT = Infinity;
  const e = S.makeEnemy(w, 'walker', 60.5, L.deepFloor, 85.5);
  w.enemies.push(e);
  const d0 = Math.hypot(e.x - h.x, e.z - h.z);
  for (let i = 0; i < 60; i++) S.step(w, S.TICK);
  ok(Math.hypot(e.x - h.x, e.z - h.z) < d0 - 3 && g.hp === S.HP_MAX, 'a walker two blocks from Gary and ten from Hanky goes for Hanky');
}

/* ---------------- quiet ---------------- */
{
  const { w, step } = setup();
  step(30);
  ok(w.enemies.length === 0 && w.items.length === 0 && w.vents.length === 0 && w.wave === 0, 'thirty seconds on the ground: no wave, no vent, no heart');
}
