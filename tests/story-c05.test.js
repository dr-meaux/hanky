/* Chapter 05, "THE WAY IN" (T12), in the real sim without a browser. The
   world side is C05.Stage, the same code the browser runs, and the lines go
   through the presenter as they do in c05play.js.

   What is checked: the ground is chapter 04's with the old passage dug
   under B and nothing else changed (the shaft, five ledges of old stone two
   apart, the junction, the stair, the chamber, the niche); the start by B
   with "Try underneath that." and OPEN THE OLD ENTRANCE, the cap marked,
   the hint about the covering only after 15 s; B opened from the top (one
   block, the rest of the old slab goes, in and open, "Yes. That's the
   one.", a checkpoint once he lands); open first and not in yet: ENTER THE
   OLD PASSAGE; in by a tunnel of his own with the cap on: not open, and
   open once the cap is dug from below (A21, A36, A38); the way down on
   foot; the fight in the chamber after its checkpoint, exactly its four;
   Gary not there while they live, put at his anchor after, found only when
   Hanky is next to him now (A22); the reunion in order with its labels;
   the chapter saved once; a knockout a retry with stale events ignored,
   also in the step of the last kill; RESTART CHECKPOINT; a spawn or Gary
   that fails to load tried again, never half counted; "Yes. That's the
   one." not said once the fight is on; the way out from Gary's anchor with
   no blocks (A39, for chapter 06); every C05 line has its place; progress. */
'use strict';
const fs = require('fs'), path = require('path');
const S = require('../game/sim.js'), Story = require('../game/story.js'), Shaft = require('../game/shaft.js');
const C04 = require('../game/c04.js'), C05 = require('../game/c05.js');
const Cues = require('../game/cues.js'), P = require('../game/presenter.js');
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const L = C05.L, H = C05.HANKY, G = C05.GARY, MAT = C05.MAT;
const TOP = L.top;

function setup(opt) {
  opt = opt || {};
  const w = C05.build(S);
  const features = Object.assign({}, Story.FEATURES, opt.features || {});
  const r = new C05.Runner({ touch: !!opt.touch, features });
  const pres = new P.Presenter({ cues: Cues, features, dwell: Story.dwell });
  const st = { seqs: [], completes: 0, lines: [], who: [], held: 0, restored: 0, shown: 0, shownAt: [], shakes: 0, hushes: 0, events: [] };
  const heard = evs => {
    for (const e of evs) {
      st.events.push(Object.assign({ t: r.t }, e));
      if (e.type === 'line') { st.lines.push(e.name); st.who.push(Cues.cues[e.name].who); }
    }
  };
  const stage = new C05.Stage(S, w, r, {
    seq: n => { st.seqs.push(n); pres.play(n, C05.talk(r, { name: n })); },
    say: c => pres.play(c, { once: false }),
    hush: () => { st.hushes++; pres.leave(); },
    shake: () => st.shakes++,
    held: () => st.held++,
    restored: () => { st.restored++; pres.leave(); },
    gary: () => { st.shown++; st.shownAt.push(r.t); },
    complete: () => st.completes++
  });
  const h = stage.setUp();
  h.protT = 0;
  stage.apply(r.start());
  const step = (secs, each) => {
    for (let i = 0; i < Math.max(1, Math.round(secs * 60)); i++) {
      if (each && each() === false) return false;
      S.step(w, S.TICK);
      stage.step();
      stage.apply(r.tick(S.TICK));
      heard(pres.tick(S.TICK));
      w.fx.length = 0; w.edits.length = 0;
    }
    return true;
  };
  const until = (f, secs) => !step(secs || 10, () => !f());
  const ui = cmd => stage.apply(r.dispatch({ type: 'ui', cmd }));
  const skip = () => { pres.skip(); heard(pres.tick(0)); };
  return { w, h, r, st, stage, pres, step, until, ui, skip, heard };
}
const put = (p, x, z, y) => { p.x = x; p.z = z; p.y = y; p.vx = p.vy = p.vz = 0; p.teleport = (p.teleport || 0) + 1; };
const killAll = (w, ids) => { for (const e of w.enemies.slice()) if (!ids || ids.indexOf(e.id) >= 0) S.killEnemy(w, e, H); };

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
const ledgeRoute = () => L.ledges.map(l => ({ x: l.cells[0][0] + 0.5, z: l.cells[0][1] + 0.5, stand: l.stand }))
  .concat([{ x: L.foot.x0 + 0.5, z: L.foot.z0 - 0.5, stand: TOP }]);
/* from Gary's anchor: along the chamber, up the stair, across the junction, up the ledges, out */
const wayOut = () => [{ x: 56.5, z: 98.5, stand: 31, walk: true }, { x: 64.5, z: 93.5, stand: 31, walk: true },
  { x: 64.5, z: 88.5, stand: 31, walk: true }, { x: 64.5, z: 81.5, stand: 37, walk: true }, { x: 63.5, z: 75.5, stand: 37, walk: true }].concat(ledgeRoute());
const ledgeCells = () => { const c = []; for (const l of L.ledges) for (const [x, z] of l.cells) for (let y = l.stand - 1 < L.shaftLo ? L.junction.y0 : l.stand - 1; y < l.stand; y++) c.push([x, y, z]); return c; };

/* B opened from the top, quickly: standing on the cap, one dig */
function openFromTop(t) {
  put(t.h, 64.5, 73.5, TOP);
  t.step(0.2);
  S.dig(t.w, t.h, 64, L.capY, 73, {});
  return t.until(() => t.r.step === 'DESCEND' && t.r.saved && t.r.saved.label === 'opened', 4);
}
/* the fight started and won, quickly */
function throughFight(t) {
  put(t.h, 64.5, 92.5, 31);
  t.until(() => t.r.enc && t.r.enc.state === 'ACTIVE', 5);
  killAll(t.w);
  return t.until(() => t.r.step === 'FIND' && t.r.facts.garyShown, 2);
}

/* ---- the ground ---- */
{
  const w = C05.build(S);
  ok(w.mode === 'story' && w.log && w.shafts === null && w.heartT === Infinity && !w.chests.length && !w.enemies.length && !w.players.length,
     'a quiet story world: no chests, no moles, no hearts, nobody');
  const a = C04.voxels(S), b = C05.voxels(S);
  const carved = (x, y, z) => {
    const inb = (bx, d) => x >= bx.x0 && x <= bx.x1 && z >= bx.z0 && z <= bx.z1 && y >= bx.y0 - d && y <= bx.y1;
    return [L.junction, L.tunnel, L.deep, L.niche].some(bx => inb(bx, 1)) || (x >= L.stairs.x0 && x <= L.stairs.x1 && z >= L.stairs.z0 && z <= L.stairs.z1) ||
      (x >= L.foot.x0 && x <= L.foot.x1 && z >= L.foot.z0 && z <= L.foot.z1 && y >= L.junction.y0 && y < L.capY);
  };
  let diff = 0, stray = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { diff++; const x = i % S.SX, z = Math.floor(i / S.SX) % S.SZ, y = Math.floor(i / (S.SX * S.SZ)); if (!carved(x, y, z)) stray++; }
  ok(diff > 1000 && stray === 0, 'chapter 04\'s ground exactly, with the old passage dug under B and nothing else changed (' + diff + ' blocks)');
  ok(Shaft.capLeft(S, w, L) === 9 && Shaft.blockers(S, w, L.passage).length === 2 && !Shaft.openNow(S, w, L) &&
     C04.L.stubs.every(([x, z]) => S.voxAt(w, x, TOP, z) === MAT.PILLAR),
     'B as chapter 04 left it: the 3×3 of old slab between its stubs; the way out (1×2) closed by two of it');
  let shaft = true;
  for (let y = L.shaftLo; y < L.capY; y++) for (let z = L.foot.z0; z <= L.foot.z1; z++) for (let x = L.foot.x0; x <= L.foot.x1; x++)
    if (S.voxAt(w, x, y, z) && S.voxAt(w, x, y, z) !== MAT.ROCK) shaft = false;
  ok(shaft && S.voxAt(w, 64, L.capY - 1, 73) === 0, 'under the cap, the shaft: air, but for its ledges');
  ok(ledgeCells().every(([x, y, z]) => S.voxAt(w, x, y, z) === MAT.ROCK) && L.ledges.map(l => l.stand).join() === '39,41,43,45,47' && L.ledges[4].stand + 2 === TOP,
     'the ledges, 39 to 47, two apart, old stone; the two lowest are posts from the junction floor; the top two under the top');
  let air = true;
  for (let y = L.junction.y0; y <= L.junction.y1; y++) for (const [x, z] of [[56, 65], [72, 81], [56, 81], [60, 70]]) if (S.voxAt(w, x, y, z)) air = false;
  ok(air && S.voxAt(w, 60, L.junction.y0 - 1, 70) === MAT.ROCK && S.voxAt(w, 64, L.deep.y0 - 1, 95) === MAT.ROCK && S.voxAt(w, 50, L.niche.y0 - 1, 98) === MAT.ROCK,
     'the junction five high, the chamber and the niche: on floors of old stone');
  let stair = true;
  for (let z = L.stairs.z0; z <= L.stairs.z1; z++) {
    const s = L.stairs.top - (z - L.stairs.z0);
    if (S.voxAt(w, 64, s - 1, z) !== MAT.ROCK || S.voxAt(w, 64, s, z) !== 0 || S.voxAt(w, 64, s + 2, z) !== 0) stair = false;
  }
  ok(stair && L.stairs.top === L.junction.y0 - 1 && L.stairs.top - (L.stairs.z1 - L.stairs.z0) === L.deep.y0, 'the stair: a block a step, from the junction down to the chamber');
  ok(S.solidAt(w, 64, L.deep.y1 + 1, 95) && S.solidAt(w, 64, 39, 95) && S.topAt(w, 64, 95) + 1 === L.ground, 'the chamber has a roof: the ground over it is whole');
  const rooms = ['c05', 'c06'].every(k => L.spawns[k].every(([x, y, z]) => C05.roomAt(S, w, x, y, z, 2)));
  ok(rooms && C05.roomAt(S, w, L.anchor.x, L.anchor.stand, L.anchor.z) && C05.roomAt(S, w, L.c06.x, L.c06.stand, L.c06.z) &&
     ['hanky', 'gary', 'tready'].every(k => C05.roomAt(S, w, L.epi[k].x, L.epi[k].stand, L.epi[k].z)),
     'every spawn spot, Gary\'s anchor, chapter 06\'s start and the epilogue\'s spots have room');
  const o = C05.build(S, { open: true });
  ok(Shaft.capLeft(S, o, L) === 0 && Shaft.openNow(S, o, L), 'built open (for chapter 06): no cap, the way out clear');
}

/* ---- the start ---- */
{
  const t = setup();
  t.step(0.1);
  const h = t.h, v = t.r.view();
  ok(t.r.step === 'OPEN' && h.y === TOP && Math.abs(h.z - 67.5) < 0.01 && h.inv === L.stock && h.gun === '' && t.w.players.length === 1,
     'Hanky on the high ground, B ahead, as chapter 04 left him: ' + L.stock + ' blocks, the pea shooter, nobody else');
  ok(v.obj === 'C05_H01' && v.mark === 'cap' && v.hint === '', 'OPEN THE OLD ENTRANCE, the cap marked, no hint yet');
  t.step(3);
  ok(t.st.lines[0] === 'C05_D01' && t.st.who[0] === 'GOD', 'GOD: "Try underneath that."');
  t.step(C05.OPEN_HELP - 3);
  ok(t.r.view().hint === 'C05_H02', C05.OPEN_HELP + ' s with B still covered: "Remove the ground covering the old entrance."');
  ok(t.r.view().buttons.map(b => b.id).join() === 'controls', 'no checkpoint yet: CONTROLS only');
}

/* ---- B opened from the top ---- */
{
  const t = setup();
  put(t.h, 64.5, 73.5, TOP);
  t.step(0.2);
  ok(S.dig(t.w, t.h, 64, L.capY, 73, {}), 'standing on the cap, one dig under his feet');
  t.step(1 / 60);
  ok(Shaft.capLeft(S, t.w, L) === 0 && t.st.shakes === 1, 'the rest of the old slab gives way at once');
  ok(t.until(() => t.r.step === 'DESCEND', 3) && t.r.facts.opened && t.r.facts.shaftReached, 'he falls in: in, and the way out clear: B open');
  ok(t.until(() => t.r.saved && t.r.saved.label === 'opened', 3) && t.h.onGround, 'a checkpoint once he lands');
  t.step(2.5);
  ok(t.st.lines.indexOf('C05_D02') >= 0 && t.r.view().obj === 'C05_H03' && t.r.view().mark === 'stair', '"Yes. That\'s the one."; FOLLOW THE OLD PASSAGE, the stair marked');
  ok(t.r.view().buttons.map(b => b.id).join() === 'restart,controls', 'RESTART CHECKPOINT from here');
}

/* ---- open first, not in yet: ENTER THE OLD PASSAGE ---- */
{
  const t = setup();
  put(t.h, 64.5, 70.5, TOP);
  t.step(0.2);
  S.dig(t.w, t.h, 64, L.capY, 72, {});
  t.step(0.2);
  ok(Shaft.openNow(S, t.w, L) && !t.r.facts.shaftReached && t.r.step === 'OPEN' && t.r.view().obj === 'C05_H07' && !t.r.view().mark,
     'the cap dug from beside it, Hanky still up top: open, not in: ENTER THE OLD PASSAGE');
  put(t.h, 64.5, 73.5, TOP);
  ok(t.until(() => t.r.step === 'DESCEND', 3) && t.r.facts.opened, 'in he goes: B open');
}

/* ---- A21/A36/A38: a tunnel of his own, the cap still on ---- */
{
  const t = setup();
  /* a way in from the ground west of the high ground, under it into the junction */
  for (let x = 46; x <= 56; x++) for (let y = 37; y <= 38; y++) S.setVoxel(t.w, x, y, 70, 0, true);
  for (let i = 0; i <= 2; i++) for (let y = 37 + i; y <= 39 + i; y++) S.setVoxel(t.w, 45 - i, y, 70, 0, true);
  put(t.h, 58.5, 70.5, 37);
  t.step(0.3);
  ok(t.r.facts.shaftReached && !t.r.facts.opened && t.r.step === 'OPEN' && t.r.view().obj === 'C05_H01' && t.r.view().mark === 'cap',
     'A36: into the junction by a tunnel of his own: reached, not opened; the goal stays on the marked cap');
  put(t.h, 63.5, 92.5, 31);
  t.step(1);
  ok(t.r.step === 'OPEN' && !t.w.enemies.length && !t.r.facts.chamberReached, 'A21: on down to the chamber with B shut: no fight, no Gary, still OPEN THE OLD ENTRANCE');
  put(t.h, 63.5, 72.5, L.ledges[4].stand);
  t.step(0.1);
  S.dig(t.w, t.h, 64, L.capY, 74, {});
  t.step(3 / 60);
  ok(t.r.facts.opened && t.r.step === 'DESCEND' && Shaft.capLeft(S, t.w, L) === 0, 'A38: reached first, opened second: one block from the top ledge, the cap goes, B is open');
}

/* ---- A37 for the opening: a block put back in the way ---- */
{
  const t = setup();
  put(t.h, 64.5, 70.5, TOP); t.step(0.2);
  S.dig(t.w, t.h, 64, L.capY, 72, {}); t.step(0.2);
  S.setVoxel(t.w, 63, L.capY, 73, S.BRICK, true);
  put(t.h, 65.5, 73.5, TOP); t.step(1.5);
  ok(t.r.facts.shaftReached && !Shaft.openNow(S, t.w, L) && t.r.step === 'OPEN' && t.r.view().obj === 'C05_H01',
     'the cap gone but a block of his own in the way, and in: not open — the check is of the way out now, not of the old slab');
  S.setVoxel(t.w, 63, L.capY, 73, 0, true); t.step(2 / 60);
  ok(t.r.facts.opened && t.r.step === 'DESCEND', 'taken out again: open');
}

/* ---- down on foot, the fight, Gary ---- */
{
  const t = setup(), { w, h, r, st } = t;
  openFromTop(t);
  const s = hand(h, [{ x: 64.5, z: 78.5, stand: 37, walk: true }, { x: 64.5, z: 90.5, stand: 31, walk: true }]);
  t.step(10, s.each);
  ok(s.k === 2 && r.step === 'FIGHT' && r.facts.chamberReached, 'across the junction and down the stair on foot: into the old chamber');
  ok(r.saved.label === 'fight' && !w.enemies.length, 'the checkpoint before the fight first, nothing spawned yet');
  ok(t.until(() => r.enc.state === 'ACTIVE', 3) && w.enemies.map(e => e.kind).sort().join() === 'hopper,walker,walker,walker' && r.enc.roster.length === 4 && r.facts.encounterStarted,
     'then exactly its four: three walkers and a hopper, registered');
  ok(r.view().obj === 'C05_H04' && r.view().left === 4, 'CLEAR THE AREA · 4 LEFT');
  ok(st.lines.indexOf('C05_D02') >= 0, '"Yes. That\'s the one." on the way down');
  put(h, L.anchor.x, L.anchor.z, L.anchor.stand);
  t.step(0.5);
  ok(!S.getPlayer(w, G) && r.step === 'FIGHT' && !r.facts.garyFound, 'A22: at Gary\'s anchor while they are alive: no Gary, nothing found');
  put(h, 66.5, 91.5, 31);
  t.step(0.2);
  killAll(w, [r.enc.roster[0]]); t.step(0.1);
  ok(r.view().left === 3, 'one beaten: 3 LEFT');
  killAll(w);
  t.step(2 / 60);
  ok(r.step === 'FIND' && r.facts.encounterCleared && r.facts.garyShown && st.shown === 1, 'the four beaten: Gary is put at the niche mouth, now that it is safe');
  const g = S.getPlayer(w, G);
  ok(g && g.untargetable && g.protT === Infinity && g.name === 'GARY' && Math.hypot(g.x - L.reunion.x, g.z - L.reunion.z) < 0.01 &&
     r.view().obj === 'C05_H05' && r.view().mark === 'gary', 'FIND GARY, at the niche mouth and marked: never hurt, never a target');
  t.step(1);
  ok(r.step === 'FIND' && !r.facts.garyFound, 'A22: having been there before counts for nothing');
  const meet = hand(h, [{ x: 64.5, z: 98.5, stand: 31, walk: true },
    { x: g.x + 1.6, z: g.z, stand: g.y, walk: true }]);
  t.step(12, meet.each);
  ok(meet.k === 2, 'careful safe approach: actually walk across the chamber into the niche');
  ok(r.step === 'DONE' && r.facts.garyFound && r.facts.chapterComplete && r.facts.garyStatus === 'found' && st.completes === 1 && st.seqs.indexOf('reunion') >= 0,
     'next to him now: found, the chapter complete and saved, the reunion asked for');
  const v = r.view();
  ok(!v.obj && !v.mark && !v.buttons.length && !v.modal, 'the card clears for them');
  t.step(25, () => t.pres.busy);
  const reunion = st.lines.filter(id => Cues.sequences.reunion.indexOf(id) >= 0);
  ok(JSON.stringify(reunion) === JSON.stringify(Cues.sequences.reunion.filter(id => Cues.cues[id].kind !== 'SILENCE')),
     'the reunion in order: "Hello again." … "That\'s the passage I covered." … "Shall we go up, then?"');
  ok(st.who.slice(st.lines.indexOf('C05_G01')).join() === 'GARY,GARY,GARY,GOD,GARY', 'Gary\'s lines as GARY, the narrator\'s as GOD');
  put(h, 60.5, 92.5, 31); t.step(1); put(h, g.x + 2, g.z, g.y); t.step(1);
  ok(st.completes === 1 && st.seqs.filter(n => n === 'reunion').length === 1, 'back next to him: nothing more');
}

/* ---- Story 4.3: sightline + quiet space, without changing the route ---- */
{
  const w=C05.build(S);
  const a=L.anchor, b=L.reunion;
  const eyePoints=[[64.5,32.2,90.5],[66.5,32.2,91.5],[57.5,32.2,102.5],[64.5,32.2,103.5],[71.5,32.2,102.5],[56.5,32.2,98.5]];
  const clear=(q,spot)=>{
    const d=[spot.x-q[0],spot.stand+1.2-q[1],spot.z-q[2]],len=Math.hypot(...d);
    return !S.raycast(w,...q,...d.map(v=>v/len),len);
  };
  const old=eyePoints.filter(q=>clear(q,a)).length, now=eyePoints.filter(q=>clear(q,b)).length;
  ok(old===3 && now===6, 'tank-eye sightlines to Gary: canonical anchor '+old+'/6, reunion mouth '+now+'/6 sampled chamber positions');
  ok(C05.roomAt(S,w,b.x,b.stand,b.z) && C05.garySpot(S,w).x===a.x,
     'C05 preferred spot has real room; default canonical anchor for C06 unchanged');
  const h={x:51.5,y:31,z:98.5};
  const g={x:b.x,y:b.stand,z:b.z};
  ok(C05.canMeet(S,w,h,g), 'near and visible meets Gary without any particular camera direction');
  S.setVoxel(w,52,31,98,S.BRICK,true);
  S.setVoxel(w,52,32,98,S.BRICK,true);
  ok(C05.near(h,g) && !C05.canMeet(S,w,h,g), 'distance alone cannot meet Gary through a player-built wall');
  // Force the mouth/nearby spots to be unusable, verify a safe authored
  // fallback at the original far end is still available.
  for(let x=50;x<=56;x++) for(let z=95;z<=101;z++) if(x>=49 && x<=74)
    S.setVoxel(w,x,31,z,S.BRICK,true);
  const fallback=C05.garySpot(S,w,b)||C05.garySpot(S,w);
  ok(fallback && fallback.x<50 && C05.roomAt(S,w,fallback.x,fallback.y,fallback.z),
     'edited mouth: fallback searches the original niche instead of spawning into blocks');
}
{
  // Walk the authored way from actual spawn, dig the cap, descend, and
  // run to the niche before the fight is cleared. Combat outcomes are
  // staged with real sim kill events to isolate reunion presentation.
  const t=setup(), {w,h,r,st,pres,stage}=t;
  h.protT=Infinity; // test control: no survival claim in this path.
  const start=hand(h,[{x:64.5,z:73.5,stand:TOP,walk:true}]);
  t.step(8,start.each); t.step(.2);
  ok(start.k===1 && S.dig(w,h,64,L.capY,73,{}), 'careful descent: walk from spawn to B and really dig one block');
  ok(t.until(()=>r.step==='DESCEND'&&r.saved?.label==='opened',5) && r.facts.opened,
     'careful descent: the cap gives way and the opening and physical reach both count');
  // A real walking approach may land on the first shaft ledge. Cross
  // to the centre to descend; don't walk through the shaft's solid walls.
  const centre=hand(h,[{x:64.5,z:73.5,stand:37,walk:true}]);
  t.step(10,centre.each);t.step(.1);
  console.log('INFO careful shaft descent:',JSON.stringify({x:h.x,y:h.y,z:h.z,centre:centre.k,step:r.step}));
  const down=hand(h,[{x:64.5,z:78.5,stand:37,walk:true},{x:64.5,z:90.5,stand:31,walk:true}]);
  t.step(12,down.each);
  ok(down.k===2&&t.until(()=>r.enc?.state==='ACTIVE',4), 'careful descent: the actual junction and stairs lead to the normal four-enemy fight');
  const race=hand(h,[{x:64.5,z:98.5,stand:31,walk:true},{x:51.5,z:98.5,stand:31,walk:true}]);
  t.step(12,race.each);t.step(.15);
  ok(race.k===2 && r.enc.state==='ACTIVE' && !stage.gary && !r.facts.garyFound,
     'race to the niche using real movement while enemies live: no Gary and no reunion');
  // Put an otherwise stale refusal and optional presentation in flight.
  stage.apply(r.dispatch({type:'build',ok:false,reason:'material'}));
  pres.play('C05_D02',{once:false}); // test fault injection without a guard
  const clearAt=r.t;
  killAll(w);
  ok(t.until(()=>r.step==='DONE',2) && r.facts.garyFound && stage.gary && st.shown===1 && st.completes===1,
     'last kill in the niche: safe, visible current reunion occurs exactly once');
  ok(!r.view().hint && !r.view().modal && !r.view().obj && pres.playing==='reunion' && !pres.current,
     'last combat/old warning is cleared; only the quiet reunion remains');
  // The quiet beat must not gate input; move by a small amount and return.
  const x=h.x;
  h.in.mx=0.4;t.step(.15);h.in.mx=0;t.step(.05);
  ok(h.x>x+0.05 && r.step==='DONE' && !pres.current,'movement live during the quiet beat, no forced camera/control lock in runner');
  ok(t.until(()=>pres.current?.id==='C05_G01',2), 'Hello again arrives after the initial silence');
  const greeting=st.events.find(e=>e.type==='line'&&e.name==='C05_G01');
  ok(greeting && greeting.t-clearAt>=1.20 && greeting.t-clearAt<1.6 && !st.events.some(e=>e.type==='line'&&e.name==='C05_D02'&&e.t>=clearAt),
     'fast approach: greeting follows the last kill by enough time for the 1.1s score pop to fade');
  console.log('INFO fast clear to greeting: '+(greeting ? (greeting.t-clearAt).toFixed(2) : 'not observed')+'s simulated; pre-clear movement real; kills/protection staged');
  t.skip();
  ok(r.facts.garyFound&&r.facts.chapterComplete&&!pres.busy&&st.completes===1&&Cues.cues.M01_H10.text.includes('Clear the way back'),
     'skip at the greeting with no Chapter 1 receipt: same return goal, no false practice memory');
}
{
  // Build a barrier before approaching the safe and visible Gary.
  const t=setup();openFromTop(t);throughFight(t);
  const {w,h,r,stage}=t,g=stage.gary;
  put(h,g.x-2,g.z,g.y);
  S.setVoxel(w,Math.floor(g.x-1),31,Math.floor(g.z),S.BRICK,true);
  S.setVoxel(w,Math.floor(g.x-1),32,Math.floor(g.z),S.BRICK,true);
  t.step(.3);
  ok(C05.near(h,g) && !r.now.nearGary && r.step==='FIND' && r.view().obj==='C05_H05',
     'after clear, a player-built wall still blocks the actual reunion; honest FIND GARY stays');
  ok(S.dig(w,h,Math.floor(g.x-1),31,Math.floor(g.z),{}) &&
     S.dig(w,h,Math.floor(g.x-1),32,Math.floor(g.z),{}),'player repairs their own obstruction by digging');
  ok(t.until(()=>r.step==='DONE',2)&&r.facts.garyFound,'opening sightline while actually nearby recovers reunion');
}
{
  // A restart prompt must not cover an automatic greeting or trick the
  // run into awarding completion as the player is restoring.
  const trial=()=>{
    const t=setup();openFromTop(t);
    put(t.h,64.5,92.5,31);
    t.until(()=>t.r.enc?.state==='ACTIVE',4);
    put(t.h,L.reunion.x-2,L.reunion.z,L.reunion.stand);t.step(.1);
    t.ui('restart');killAll(t.w);t.step(.3);
    return t;
  };
  const a=trial();
  ok(a.r.step==='FIND'&&a.r.confirm==='restart'&&a.r.facts.garyShown&&!a.r.facts.garyFound&&a.r.view().modal&&!a.pres.busy,
     'last kill with restart confirmation open: wait for the player, no greeting behind a modal');
  a.ui('back');a.step(.1);
  ok(a.r.step==='DONE'&&a.st.completes===1&&!a.r.view().modal&&a.pres.playing==='reunion',
     'BACK: the same current safe encounter resumes, the reunion once');
  const b=trial(), ep=b.r.epoch;
  b.ui('yes');b.step(.1);
  ok(b.r.epoch===ep+1&&b.r.step==='FIGHT'&&!b.stage.gary&&!b.r.facts.garyFound&&b.st.completes===0&&!b.st.seqs.includes('reunion'),
     'YES: checkpoint restoration wins the batch, no stale completion or greeting');
  ok(b.until(()=>b.r.enc?.state==='ACTIVE',4),'retry: fresh roster, no stale reveal');
  killAll(b.w);b.until(()=>b.r.step==='FIND'&&b.r.facts.garyShown,2);
  const g=b.stage.gary;put(b.h,g.x+2,g.z,g.y);b.step(.1);b.skip();
  ok(b.r.step==='DONE'&&b.st.completes===1&&b.st.seqs.filter(n=>n==='reunion').length===1&&!b.pres.busy,
     'retry then skip the initial quiet beat: one true reunion and no fake heard line');
}

/* ---- the reunion skipped ---- */
{
  const t = setup();
  openFromTop(t); throughFight(t);
  const g = S.getPlayer(t.w, G);
  put(t.h, g.x + 2, g.z, g.y);
  t.step(1.5);
  t.skip();
  ok(t.r.step === 'DONE' && !t.pres.busy && t.st.events.some(e => e.name === 'reunion' && e.type === 'skipped') && t.r.facts.garyFound,
     'SKIP DIALOGUE: the rest goes; Gary found all the same');
}

/* ---- "Yes. That's the one." is not for the middle of the fight ---- */
{
  const t = setup();
  put(t.h, 64.5, 73.5, TOP); t.step(0.2);
  S.dig(t.w, t.h, 64, L.capY, 73, {});
  t.until(() => t.r.step === 'DESCEND', 3);
  put(t.h, 64.5, 92.5, 31);
  t.step(3);
  ok(t.r.step === 'FIGHT' && t.st.lines.indexOf('C05_D02') < 0, 'down in the chamber before it was said: not said');
}

/* ---- a knockout is a retry ---- */
{
  const t = setup(), { w, h, r, st } = t;
  openFromTop(t);
  put(h, 64.5, 92.5, 31);
  t.until(() => r.enc && r.enc.state === 'ACTIVE', 5);
  const inv = h.inv;
  h.inv = 2;
  S.setVoxel(w, 60, 31, 95, S.BRICK, true);
  const before = r.enc.roster.slice();
  killAll(w, before.slice(1));
  t.step(1 / 60);
  S.killEnemy(w, w.enemies.find(e => e.id === before[0]), H);
  S.hurt(w, h, 999, 0, h.x, h.y, h.z, 'touch');
  t.step(1 / 60);
  ok(r.failed && r.step === 'FIGHT' && !r.facts.encounterCleared && h.downT === Infinity && st.held === 1 && r.view().modal.title === 'M00_H11',
     'the last kill and a knockout in the same step: KNOCKED OUT, not cleared');
  const ep = r.epoch;
  t.ui('retry');
  ok(r.epoch === ep + 1 && r.step === 'FIGHT' && !r.failed && h.hp === S.HP_MAX && !(h.downT > 0) && !w.enemies.length && !S.getPlayer(w, G) &&
     h.inv === inv && !S.solidAt(w, 60, 31, 95) && st.restored === 1,
     'RETRY: the checkpoint before the fight back as one: the ground, the blocks, full health, nobody about');
  ok(t.until(() => r.enc.state === 'ACTIVE', 3) && r.enc.roster.every(id => before.indexOf(id) < 0), 'and the fight again, with four new ones');
  const stale = r.stale;
  t.stage.apply(r.batch([{ type: 'resolved', id: r.enc.roster[0], epoch: ep }]));
  ok(r.stale === stale + 1 && !r.enc.resolved.length, 'a kill from before the retry does not count in it');
}

/* ---- RESTART CHECKPOINT ---- */
{
  const t = setup(), { w, h, r } = t;
  openFromTop(t);
  const at = { x: h.x, y: h.y, z: h.z };
  put(h, 60.5, 70.5, 37); t.step(0.2);
  S.setVoxel(w, 58, 37, 70, S.BRICK, true);
  t.ui('restart');
  ok(r.confirm === 'restart' && r.view().modal.text === 'M00_H10', 'RESTART CHECKPOINT asks first: "This restores the checkpoint…"');
  t.ui('back');
  ok(!r.confirm && !r.view().modal && S.solidAt(w, 58, 37, 70), 'BACK: nothing changes');
  t.ui('restart'); t.ui('yes');
  ok(r.step === 'DESCEND' && Math.hypot(h.x - at.x, h.z - at.z) < 0.01 && !S.solidAt(w, 58, 37, 70) && r.facts.opened, 'yes: back where he landed, B open, his block gone');
}

/* ---- a spawn or Gary that fails to load ---- */
{
  const t = setup(), { w, r, stage } = t;
  openFromTop(t);
  stage.faults.spawn = 1;
  put(t.h, 64.5, 92.5, 31);
  t.until(() => r.enc && r.enc.state === 'ACTIVE', 5);
  ok(r.enc.roster.length === 4 && w.enemies.length === 4 && r.enc.tries === 1, 'one of four came: cleared away and tried again, never half counted');
  stage.faults.gary = 1;
  killAll(w);
  t.step(2 / 60);
  ok(r.step === 'FIND' && !r.facts.garyShown && !S.getPlayer(w, G) && r.view().modal && r.view().modal.text === 'M01_H17',
     'Gary could not be put down: "This scene could not load. Retry or return to the menu."');
  t.ui('again');
  ok(r.facts.garyShown && S.getPlayer(w, G) && !r.view().modal, 'RETRY: Gary is there');
}

/* ---- A39: out from Gary's anchor with no blocks (chapter 06's way) ---- */
{
  const t = setup(), { w, h } = t;
  for (let z = L.cap.z0; z <= L.cap.z1; z++) for (let x = L.cap.x0; x <= L.cap.x1; x++) S.setVoxel(w, x, L.capY, z, 0, true);
  put(h, L.anchor.x + 1.5, L.anchor.z, L.anchor.stand);
  h.inv = 0;
  const s = hand(h, wayOut());
  let digs = 0;
  const t0 = w.time;
  t.step(40, () => { digs += w.log.filter(e => e[0] === 'dig').length; return s.each(); });
  t.step(0.1);
  ok(s.k === wayOut().length && h.y === TOP && C05.onSurface(h), 'A39: from Gary\'s anchor to the top, no blocks, the pea shooter, single jumps (' + (w.time - t0).toFixed(1) + ' s, ' + s.jumps + ' jump presses)');
  ok(h.inv === 0 && digs === 0 && s.doubles === 0, 'nothing built, nothing dug, no double jump');
}

/* ---- where Hanky is ---- */
{
  const w = C05.build(S, { open: true });
  const p = (x, y, z, g) => ({ x, y, z, onGround: g !== false });
  ok(!C05.inside(p(64.5, TOP, 67.5)) && C05.onSurface(p(64.5, TOP, 67.5)) && C05.onSurface(p(40.5, 40, 40.5)), 'on the high ground, or on the ground outside: up top');
  ok(C05.inside(p(64.5, 45, 73.5, false)) && C05.inside(p(60.5, 37, 70.5)) && C05.inside(p(64.5, 34, 85.5)) && C05.inside(p(64.5, 31, 95.5)) && C05.inside(p(50.5, 31, 98.5)),
     'in the shaft, the junction, on the stair, in the chamber, in the niche: inside');
  ok(!C05.onSurface(p(60.5, 40, 70.5)) && !C05.onSurface(p(63.5, 47, 72.5)), 'standing high in the junction, or on the top ledge: not up top');
  ok(C05.inDeep(p(64.5, 31, 95.5)) && !C05.inDeep(p(64.5, 31, 88.2)) && C05.inJunction(p(60.5, 37, 70.5)) && C05.inJunction(p(63.5, 47, 72.5)) && !C05.inJunction(p(64.5, 31, 95.5)),
     'the chamber starts a step past the stair\'s foot; the junction includes the shaft over it');
  void w;
}

/* ---- every C05 line has its place ---- */
{
  const src = ['game/c05.js', 'game/c05play.js'].filter(f => fs.existsSync(path.join(__dirname, '..', f)))
    .map(f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n');
  const ids = Object.keys(Cues.cues).filter(id => /^C05_/.test(id));
  const bySeq = new Set(Cues.sequences.reunion);
  ok(src.indexOf("'reunion'") >= 0, 'the reunion is asked for');
  const loose = ids.filter(id => !bySeq.has(id) && src.indexOf("'" + id + "'") < 0);
  ok(!loose.length, 'all ' + ids.length + ' C05 cues are bound (' + bySeq.size + ' through the reunion)' + (loose.length ? ': missing ' + loose.join(' ') : ''));
  ok(!ids.some(id => Cues.cues[id].gate), 'none of them behind a switch');
}

/* ---- progress ---- */
{
  const mem = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
  const p = new Story.Progress(mem());
  ok(p.installed('C05') && !p.unlocked('C05'), 'chapter 05 is installed, and shut at first');
  for (const c of ['C01', 'C02', 'C03']) p.complete(c);
  ok(!p.unlocked('C05') && p.offer().next.id === 'C04', 'chapters 01 to 03 done: still shut');
  p.complete('C04');
  ok(p.unlocked('C05') && p.offer().next.id === 'C05' && p.offer().open.length === 5, 'chapter 04 done: chapter 05 is next');
  ok(Story.CHAPTERS[4].id === 'C05' && Story.CHAPTERS[4].title() === 'THE WAY IN', 'its name in the chapter row: 05 THE WAY IN');
}
