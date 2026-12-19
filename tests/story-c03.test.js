/* Chapter 03, "A HOLE NEW WORLD" (T10), in the real sim without a
   browser. The world side is C03.Stage, the same code the browser runs.

   What is checked: the ground is what it says it is (passage A open to the
   sky, a fall of earth at its foot, the chamber, the old chest one block
   down between its stubs, the cave beyond with its slot of sky and ramp,
   Gary's passage; nothing else buried); the whole way is walked for real —
   down A without a jump, four blocks dug through the fall, the chest dug
   to and stepped on, the drill really in hand, west into the cave, up the
   ramp without a jump or a dig, back to the head of A; the three
   exploration facts in any order, the way back asked for only after all
   three and a return before that changing nothing (A17, A42); the reveal
   set on the return, O1 then Gary's departure, "a little later" after
   them, then Gary gone, walkers in A standing still and Tready's O2, in
   that order; every line skipped still gives the same facts and the same
   recap (A18); with the optional switches off no mole, no spring, nothing
   said about them (A44); only the designated chest counts, once; every
   C03 line has its place; progress opens chapter 03 after chapter 02. */
'use strict';
const S = require('../game/sim.js'), Story = require('../game/story.js'), C03 = require('../game/c03.js');
const Cues = require('../game/cues.js'), P = require('../game/presenter.js');
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const L = C03.L, H = C03.HANKY, G = C03.GARY, T = C03.TREADY;

function setup(opt) {
  opt = opt || {};
  const w = C03.build(S);
  const r = new C03.Runner({});
  const pres = new P.Presenter({ cues: Cues, features: opt.features || Story.FEATURES, dwell: Story.dwell });
  const st = { seqs: [], banners: [], laters: 0, completes: 0, lines: [] };
  const stage = new C03.Stage(S, w, r, {
    seq: n => { st.seqs.push(n); pres.play(n, C03.talk(r, { name: n })); },
    say: c => pres.play(c, { once: false }),
    hush: () => pres.leave(),
    banner: c => st.banners.push(c),
    later: () => st.laters++,
    complete: () => st.completes++
  });
  const h = stage.setUp();
  stage.apply(r.start());
  const step = (secs, each) => {
    for (let i = 0; i < Math.max(1, Math.round(secs * 60)); i++) {
      if (each && each() === false) return false;
      S.step(w, S.TICK);
      stage.step();
      stage.apply(r.tick(S.TICK, { quiet: opt.loud ? false : !pres.busy && !pres.optional }));
      for (const e of pres.tick(S.TICK)) if (e.type === 'line') st.lines.push(e.name);
      w.fx.length = 0; w.edits.length = 0;
    }
    return true;
  };
  return { w, h, r, st, stage, pres, step };
}
const put = (p, x, z, y) => { p.x = x; p.z = z; p.y = y; p.vx = p.vy = p.vz = 0; };

/* Walk to (x, z) with the stick alone. A jump is pressed only when asked
   (jumps: true); the count of jumps is kept either way. */
function walker(t) {
  const { h, step } = t;
  let jumps = 0;
  const to = (x, z, secs, o) => {
    o = o || {};
    let best = 1e9, still = 0;
    const got = !step(secs || 20, () => {
      const dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz);
      if (d < 0.3) return false;
      h.in.mx = dx / d; h.in.mz = dz / d;
      if (d < best - 0.05) { best = d; still = 0; }
      else if (++still > 40 && o.jumps) { h.pj = true; jumps++; still = 0; }
    });
    h.in.mx = h.in.mz = 0;
    step(0.25);
    return got;
  };
  return { to, get jumps() { return jumps; } };
}
const dig = (t, x, y, z) => S.dig(t.w, t.h, x, y, z, {});
const lineIds = st => st.lines.slice();

/* ---- the ground ---- */
{
  const { w, h, r, stage } = setup();
  const v = (x, y, z) => S.voxAt(w, x, y, z);
  ok(w.mode === 'story' && Array.isArray(w.log) && w.shafts === null && w.heartT === Infinity, 'a story world: its own mode and log, nothing under it, no hearts from the sky');
  ok(w.chests.length === 1 && w.chests[0].id === 'C03_CHEST' && w.chests[0].item === 'drill' && w.enemies.length === 0,
     'one chest in the ground, the designated one, with the drill in it; no moles, no other chest');
  let a = true;
  for (let z = L.cutting.z0; z <= L.cutting.z1; z++) {
    const f = C03.cutFloor(z);
    for (let x = L.cutting.x0; x <= L.cutting.x1; x++) if (S.topAt(w, x, z) !== f - 1) a = false;
    if (z > L.cutting.z0 && C03.cutFloor(z - 1) - f > 1) a = false;
  }
  ok(a && C03.cutFloor(L.cutting.z0) === 39 && C03.cutFloor(L.cutting.z1) === 31, 'passage A: open to the sky, a step of one at a time, from the ground down to nine under it');
  const M = L.mouth;
  let fall = true;
  for (let z = M.z0; z <= M.z1; z++) for (let x = M.x0; x <= M.x1; x++) {
    for (let y = M.y0; y <= M.fall; y++) if (v(x, y, z) !== 2) fall = false;
    if (v(x, M.y1, z) !== 0) fall = false;
  }
  ok(fall, 'at its foot the fall: loose earth to the height of a tank, a gap at the top to see through');
  const R = L.chamber;
  ok(v(64, R.y0, 80) === 0 && v(64, R.y1, 80) === 0 && v(64, R.y1 + 1, 80) !== 0 && v(64, R.y0 - 1, 80) !== 0, 'the chamber: six high, roofed');
  const c = L.chest;
  ok(v(c.x, c.y, c.z) === S.CHEST && v(c.x, c.y + 1, c.z) === 2 && v(c.x, c.y + 2, c.z) === 0, 'the old chest, one block of loose earth over it, in the chamber floor');
  ok(L.stubs.every(([x, z]) => v(x, R.y0, z) === 7 && v(x, R.y0 + 1, z) === 7 && v(x, R.y0 + 2, z) === 0), 'two worn stubs of something made, either side of it');
  const V = L.cave;
  ok(v(40, V.y0, 84) === 0 && v(40, V.y1 + 1, 84) !== 0, 'the cave beyond: roofed');
  let ramp = true, sky = 0;
  for (let z = L.ramp.z0; z <= L.ramp.z1; z++) {
    const f = C03.rampTop(z);
    for (let x = L.ramp.x0; x <= L.ramp.x1; x++) if (!v(x, f - 1, z) || v(x, f, z) || v(x, f + 1, z)) ramp = false;
    if (z > L.ramp.z0 && f - C03.rampTop(z - 1) > 1) ramp = false;
    if (f + 2 > V.y1) { if (S.topAt(w, 35, z) === f - 1) sky++; else ramp = false; }    /* no head room under the roof: sky */
  }
  ok(ramp && sky > 0 && C03.rampTop(L.ramp.z0) === 39 && S.topAt(w, 35, L.ramp.z0 - 1) === 39, 'the ramp: up one every two, through a slot of sky, onto the ground');
  ok(v(L.east.x0 + 2, 31, 82) === 0 && v(L.east.x1, 31 - Math.floor((L.east.x1 - 78) / 2), 82) === 0, 'and the dark passage on, and down, the other way: Gary\'s');
  const w2 = C03.build(S);
  ok(w2.vox.every((m, i) => m === w.vox[i]), 'the same ground every time');
  const g = stage.gary, t = stage.tready;
  ok(g && t && g.untargetable && t.untargetable && g.protT === Infinity && Math.hypot(g.x - L.camp.x, g.z - L.camp.z) < L.camp.r &&
     Math.hypot(t.x - L.camp.x, t.z - L.camp.z) < L.camp.r, 'Gary and Tready at the head of A, nobody\'s target');
  ok(h.inv === L.stock && !h.gun && r.step === 'EXPLORE' && r.view().obj === 'C03_H01', 'Hanky at the start: EXPLORE BELOW THE SURFACE');
}

/* ---- the whole way, walked ---- */
{
  const t = setup();
  const { w, h, r, st, pres, step } = t;
  const go = walker(t);
  step(0.2);
  ok(st.seqs[0] === 'C03_G01' && pres.playing === 'C03_G01', 'GARY: "You found the box. I\'ll find the way out."');
  ok(go.to(64.5, 70.4, 30), 'down passage A on foot');
  ok(go.jumps === 0 && h.y === 31 && r.at.cutting, 'no jump needed: nine under the ground, at the fall');
  ok(r.view().hint === 'C01_H14' && r.view().mark === 'mouth', 'the dig hint, and the ▼ over the fall');
  ok(!go.to(64.5, 75.5, 2) && h.z < L.mouth.z0, 'the fall stops a tank');
  const dug = [[31, 71], [32, 71], [31, 72], [32, 72]].map(([y, z]) => dig(t, 64, y, z));
  ok(dug.every(Boolean), 'four blocks dug through it');
  ok(go.to(64.5, 75.5) && r.facts.lowerReached && r.at.lower, 'through, into the chamber');
  ok(st.seqs.includes('C03_N01'), 'NARRATOR: "An excellent view of the inside of the ground." (asked for)');
  const v1 = r.view();
  ok(v1.obj === 'C03_H02' && v1.mark === 'chest' && v1.hint === 'C01_H14', 'OPEN THE BURIED CHEST, marked, with the dig hint');
  ok(go.to(64.5, 84.5), 'across to it');
  ok(dig(t, L.chest.x, L.chest.y + 1, L.chest.z), 'the earth over it dug');
  go.to(64.5, 86.5, 3);
  step(0.3);
  ok(r.facts.oldChestOpened && r.facts.rewardGranted && h.gun === 'drill' && h.ammo === 20, 'stepped in: open, and DRILL BITS in hand, 20');
  const v2 = r.view();
  ok(v2.obj === 'C03_H03' && v2.hint === 'C02_H02' && v2.mark === 'next', 'EXPLORE THE LOWER AREA · SPECIAL AMMO IS LIMITED, the way on marked');
  ok(r.step === 'EXPLORE', 'two of three: not yet the way back');
  ok(go.to(64.5, 82.5, 10, { jumps: true }) && h.y === L.chamber.y0, 'a jump out of the hole it leaves, two deep');
  go.to(55, 80.5);
  ok(go.to(44, 80.5) && r.facts.nextReached && r.at.next, 'west and up, into the cave beyond');
  ok(r.step === 'RETURN' && r.facts.explored && r.view().obj === 'C03_H06' && r.view().mark === '', 'all three: RETURN TO THE SURFACE, no camp arrow through the roof');
  const j0 = go.jumps;
  go.to(35.5, 88.5);
  ok(go.to(35.5, 72.5, 30) && h.y >= L.ground && r.at.surface && go.jumps === j0, 'up the ramp, through the slot and out onto the ground: no jump, no dig');
  ok(r.step === 'RETURN' && r.view().obj === 'C03_H10' && r.view().mark === 'camp', 'up: RETURN TO GARY, Gary marked; not back with them yet');
  go.to(50, 41, 30);
  st.lines.length = 0;
  ok(go.to(62, 38, 30) && r.at.camp, 'back at the head of A');
  ok(r.facts.returned && r.facts.olderWorldRevealed && r.facts.garyStatus === 'investigating' && !r.facts.garySeparated,
     'back with Gary: the chest is the narrator\'s now, set there and then; Gary is off to look');
  ok(st.seqs.slice(-2).join() === 'O1,departure', 'O1, then Gary\'s departure, asked for in that order');
  ok(r.step === 'REVEAL' && !!t.stage.gary, 'Gary still there while they talk');
  step(40, () => r.step !== 'DONE');
  const said = lineIds(st);
  ok(said.slice(0, 5).join() === 'C03_G02,C03_N04,C03_G03,C03_N05,C03_G04', 'in order: "Was that box there before us?" "Yes. I remember it." "Before the world?" "Before the surface." "I\'ll check the passage beyond that chamber. Meet you back here." (' + said.join(' ') + ')');
  ok(r.step === 'DONE' && st.banners.join() === 'C03_S01' && st.laters === 1, 'then, the talk over: "A little later..."');
  ok(!t.stage.gary && t.stage.tready && r.actors.tready && !r.actors.gary, 'Gary is gone; Tready is at the head of A');
  const things = w.enemies.filter(e => e.kind === 'walker');
  ok(things.length === 3 && things.every(e => e.x >= L.cutting.x0 && e.x < L.cutting.x1 + 1 && e.z >= L.cutting.z0 && e.z < L.cutting.z1 + 1),
     'three walkers in passage A: the danger, there to be seen');
  ok(r.facts.garySeparated && r.facts.garyStatus === 'separated' && r.facts.chapterComplete && st.completes === 1, 'Gary separated, the chapter complete, once');
  ok(h.untargetable && h.protT === Infinity && Math.hypot(h.x - L.hanky.x, h.z - L.hanky.z) < 0.1, 'Hanky at the head of A, and for the scene nobody\'s target');
  const at0 = things.map(e => [e.x, e.z]);
  step(10);
  ok(w.enemies.length === 3 && w.enemies.every((e, i) => Math.hypot(e.x - at0[i][0], e.z - at0[i][1]) < 0.2) && h.hp === S.HP_MAX,
     'ten seconds on: they stand where they are, and nobody is hurt');
  ok(st.seqs[st.seqs.length - 1] === 'O2', 'O2 asked for');
  step(30, () => pres.busy);
  const all = lineIds(st);
  ok(all.slice(5).join() === 'C03_T01,C03_N06,C03_T02,C03_N07', 'Tready\'s scene in order: "Gary went down there." "Has he come back?" "No. Those things are in the way." … "We can try the old opening higher up." (' + all.slice(5).join(' ') + ')');
  const v3 = r.view();
  ok(v3.obj === 'C03_H07' && v3.hint === 'M01_H09', 'Gary can\'t get back… Reach the old entrance higher up · the narrator says this chest was here before the surface');
}

/* ---- A17 / A42: any order; back too soon changes nothing ---- */
{
  const t = setup();
  const { w, h, r, step } = t;
  const go = walker(t);
  /* the cave first, from the ground: down the slot of sky */
  put(h, 35.5, 72.5, 40); step(0.2);
  ok(go.to(35.5, 84.5, 20) && r.facts.nextReached && !r.facts.lowerReached && !r.facts.oldChestOpened, 'the cave first, down the ramp from the ground');
  ok(r.view().obj === 'C03_H09' && r.view().mark === 'caveDoor', 'cave first: REACH THE OLD CHAMBER, via the real passage');
  /* back up and to the camp: too soon */
  go.to(35.5, 72.5, 20); go.to(50, 41, 30); go.to(62, 38, 30);
  ok(r.at.camp && r.step === 'EXPLORE' && !r.facts.returned && !r.facts.olderWorldRevealed && r.view().obj === 'C03_H09' && r.view().mark === 'mouth',
     'back at the head of A with one of three: go to the missing chamber (no stale RETURN)');
  /* the chest before the chamber: dug to from beside it, under the chamber floor */
  S.setVoxel(w, 64, 29, 87, 0, false); S.setVoxel(w, 64, 30, 87, 0, false);
  put(h, 64.5, 87.5, 29);
  step(0.3);
  ok(r.facts.oldChestOpened && !r.facts.lowerReached && !r.at.lower, 'the chest opened from beside it, under the floor, before the chamber was ever entered');
  ok(r.view().obj === 'C03_H09' && r.view().mark === 'chamber' && r.step === 'EXPLORE', 'REACH THE OLD CHAMBER: still one to go, no RETURN');
  put(h, 64.5, 80.5, 31); step(0.3);
  ok(r.facts.lowerReached && r.step === 'RETURN' && r.view().obj === 'C03_H06', 'the chamber last: now RETURN TO THE SURFACE, and nothing to dig again');
  /* the same, as bare events, in every order */
  const perms = [['lower', 'chest', 'next'], ['lower', 'next', 'chest'], ['chest', 'lower', 'next'], ['chest', 'next', 'lower'], ['next', 'lower', 'chest'], ['next', 'chest', 'lower']];
  let all = true;
  for (const order of perms) {
    const q = new C03.Runner({});
    q.start();
    for (const k of order) {
      q.dispatch({ type: 'place', id: 'camp', v: true }); q.dispatch({ type: 'place', id: 'camp', v: false });    /* back too soon */
      if (q.step !== 'EXPLORE' || q.facts.returned) all = false;
      if (k === 'chest') q.dispatch({ type: 'loot', chest: 'C03_CHEST', item: 'drill', held: true });
      else { q.dispatch({ type: 'place', id: k, v: true }); q.dispatch({ type: 'place', id: k, v: false }); }
    }
    if (q.step !== 'RETURN') all = false;
    q.dispatch({ type: 'place', id: 'camp', v: true });
    if (q.step !== 'REVEAL' || !q.facts.olderWorldRevealed) all = false;
  }
  ok(all, 'every order of the three: RETURN only after the last, REVEAL only on coming back after it');
}

/* ---- Story 4.1: same physics, both ways, one recognisable profile ---- */
{
  const { w } = setup();
  const v = (x, y, z) => S.voxAt(w, x, y, z);
  for (const [i, f] of L.frames.entries())
    ok(f.posts.length === 2 && f.posts.every(([x, z]) => v(x, f.y, z) === 7 && v(x, f.y + 1, z) === 7 && v(x, f.y + 2, z) === 6),
       'paired old-stone profile ' + i + ': two pillar blocks and a slab cap');
  ok([78,79,80,81,82].every(z=>v(53,34,z)===6) &&
     [34,35,36,37].every(x=>v(x,35,83)===6), 'the pale cap bands repeat across the doorway lintel and the existing step');
  const W = L.west, P = L.ramp;
  ok(L.frames[0].posts.every(([x, z]) => x === W.x1 && (z < W.z0 || z > W.z1)) &&
     L.frames[1].posts.every(([x, z]) => (x === P.x0 || x === P.x1) && z >= P.z0 && z <= P.z1 && L.frames[1].y + 3 <= C03.rampTop(z)),
     'frames are in existing wall and ramp-edge blocks, never fill any passage air');
  // From a tank-height eye in the actual level, the near jamb of each frame is visible.
  function hit(from, to) {
    const d = to.map((n, i) => n - from[i]), len = Math.hypot(...d);
    return S.raycast(w, ...from, ...d.map(n => n / len), len + 0.1);
  }
  for (const [i, eye] of [[0, [62.5, 32.2, 80.5]], [1, [44.5, 34.2, 80.5]]]) {
    const f = L.frames[i];
    const visible = f.posts.filter(([x,z]) => {
      const h = hit(eye, [x+0.5, f.y+1.5, z+0.5]);
      return h && h.x === x && h.z === z && h.y === f.y+1;
    });
    ok(visible.length >= 1, 'frame ' + i + ' has a direct tank-height sightline from the approach (' + visible.length + ' posts)');
  }
}
{
  // Cave-first, on the real terrain with movement, without any pose teleport.
  // Sim has no sound renderer; skip every exchange as soon as possible.
  const t = setup(), { w, h, r, step, pres, st } = t, go = walker(t);
  const started = r.t;
  ok(go.to(35.5, 39.5, 30) && go.to(35.5, 73.5, 30), 'cave-first: walk on the actual surface to the roof slot');
  ok(go.to(35.5, 88.5, 30) && r.facts.nextReached && !r.facts.lowerReached, 'cave-first: descend the real ramp without a jump');
  ok(r.view().obj === 'C03_H09' && r.view().mark === 'caveDoor', 'cave-first: the missing chamber and passage are explicitly indicated');
  ok(go.to(42, 88.5) && go.to(44, 80.5) && go.to(56, 80.5) && r.facts.lowerReached, 'walk from cave through west doorway past the new stones, reaching the chamber');
  ok(r.view().obj === 'C03_H02' && r.view().mark === 'chest', 'after entering the old chamber the remaining marked chest is the goal');
  ok(go.to(64.5, 80.5) && go.to(64.5, 84.5) && dig(t, L.chest.x, L.chest.y+1, L.chest.z), 'chest-first reward is unmodified: excavate its loose earth once');
  go.to(64.5, 86.5, 3); step(0.3);
  ok(r.step === 'RETURN' && r.facts.rewardGranted && h.gun === 'drill' && h.ammo === 20, 'reverse route: all three facts credited, real drill held');
  ok(go.to(64.5, 82.5, 12, {jumps:true}), 'leave the two-deep chest hole');
  // Fire every actual drill bit into the chamber floor. Neither the route
  // nor completion is gated on holding the special gun.
  for(let i=0;i<20;i++) { h.in.ax=0;h.in.ay=1;h.in.az=0;S.shoot(w,h);step(0.36); }
  ok(r.facts.specialSpent && !h.gun && h.ammo === 0, 'all 20 drill bits spent; return still active');
  ok(go.to(55, 80.5) && go.to(44,80.5) && go.to(42,88.5) && go.to(35.5,88.5) &&
     go.to(35.5,72.5,30) && r.at.surface, 'return to daylight on the original ramp after spending drill bits');
  ok(r.view().mark === 'camp' && r.view().obj === 'C03_H10', 'surface now has a specific return-to-Gary goal');
  ok(go.to(50,41,30) && go.to(62,38,30), 'return to Gary on real ground');
  step(10,()=>{pres.skip();});
  ok(r.step === 'DONE' && r.facts.garySeparated && r.facts.olderWorldRevealed && st.completes === 1 &&
     r.view().obj === 'C03_H07' && r.view().hint === 'M01_H09', 'skip every remaining line: Gary separated, clear recap, next opening');
  console.log('INFO reverse authored route: ' + (r.t-started).toFixed(1) + ' simulated seconds including skip wait; scripted waypoints, not a human navigation time');
}
{
  // Direct shaft dug from the surface; the chamber is not locked behind A.
  const t = setup(), { w,h,r,step,pres } = t, go=walker(t);
  ok(go.to(76.5,35.5) && go.to(76.5,86.5,30) && go.to(64.5,86.5),
     'direct tunnel: reach the ground above the marked chest without entering A');
  const x=L.chest.x,z=L.chest.z;
  let dug=0;
  while (h.y>L.chamber.y0+0.2 && dug<12) {
    const y=Math.floor(h.y-0.1);
    if(!dig(t,x,y,z))break;
    dug++;step(0.65);
  }
  ok(dug>0 && r.facts.lowerReached && !r.facts.oldChestOpened && h.y<=L.chamber.y0+0.2,
     'direct tunnel: dig into the roof and fall into the actual chamber ('+dug+' blocks)');
  ok(dig(t,x,L.chest.y+1,z),'direct tunnel: excavate loose earth over chest only once');
  step(0.8);
  ok(r.facts.oldChestOpened && r.facts.rewardGranted && h.gun==='drill' && r.view().obj==='C03_H03',
     'direct tunnel: real chest credited without entering A');
  ok(go.to(64.5,82.5,12,{jumps:true}) && go.to(55,80.5) && go.to(44,80.5) && r.step==='RETURN',
     'direct tunnel: missing cave is reachable and only then return becomes active');
  ok(go.to(35.5,88.5) && go.to(35.5,72.5,30) && r.at.surface &&
     go.to(50,41,30) && go.to(62,38,30),'direct tunnel: same physical path to Gary after the discovery');
  step(10,()=>pres.skip());
  ok(r.facts.chapterComplete && r.facts.garySeparated, 'direct tunnel: separation is still reached with dialogue skipped');
}

{
  // The missing optional chamber comment must not become a hidden gate.
  const t = setup(); const q=t.r;
  const seq=t.stage.hooks.seq;
  t.stage.hooks.seq=n=>{if(n!=='C03_N01')seq(n);};
  t.stage.apply(q.dispatch({type:'place',id:'next',v:true}));
  t.stage.apply(q.dispatch({type:'place',id:'lower',v:true}));
  t.stage.apply(q.dispatch({type:'loot',chest:L.chest.id,item:'drill',held:true}));
  put(t.h,62,38,40);
  t.step(10,()=>t.pres.skip());
  ok(q.facts.garySeparated && !t.st.seqs.includes('C03_N01') && q.step==='DONE', 'optional chamber line absent: still completes with the same separation');
}

/* ---- only the designated chest counts, once ---- */
{
  const q = new C03.Runner({});
  q.start();
  q.dispatch({ type: 'loot', chest: 0, item: 'rapid', held: true });
  ok(!q.facts.oldChestOpened, 'another chest: just a chest');
  q.dispatch({ type: 'loot', chest: 'C03_CHEST', item: 'drill', held: true });
  q.dispatch({ type: 'loot', chest: 'C03_CHEST', item: 'drill', held: true });
  ok(q.facts.oldChestOpened && q.facts.rewardGranted && q.committed.length === 0, 'the old chest: once');
  const b = new C03.Runner({});
  b.dispatch({ type: 'loot', chest: 'C03_CHEST', item: 'crown', held: false });
  b.dispatch({ type: 'place', id: 'lower', v: true }); b.dispatch({ type: 'place', id: 'next', v: true });
  b.dispatch({ type: 'place', id: 'camp', v: true });
  ok(b.error === 'M01_H17' && !b.facts.rewardGranted && !b.facts.returned && b.step === 'RETURN', 'it gave something else: the scene says it is broken, and nothing is revealed');
  /* the drill runs out */
  const t = setup();
  const { h, r, step } = t;
  r.dispatch({ type: 'loot', chest: 'C03_CHEST', item: 'drill', held: true });
  h.gun = 'drill'; h.ammo = 1; h.fireCd = 0; h.in.ax = 0; h.in.ay = -1; h.in.az = 0.01;
  S.shoot(t.w, h);
  step(0.05);
  ok(r.facts.specialSpent && r.view().hint === 'C02_H03' && h.gun === '', 'the last drill bit: STANDARD WEAPON READY');
}

/* ---- A18: every line skipped ---- */
{
  const t = setup();
  const { w, h, r, st, pres, step } = t;
  for (const [k] of [['lower'], ['next']]) r.dispatch({ type: 'place', id: k, v: true });
  r.dispatch({ type: 'loot', chest: 'C03_CHEST', item: 'drill', held: true });
  put(h, 62, 38, 40);
  step(5, () => { pres.skip(); });
  ok(r.step === 'DONE' && r.facts.olderWorldRevealed && r.facts.garySeparated && r.facts.chapterComplete && st.completes === 1,
     'everything skipped: the same facts, set once');
  ok(st.lines.every(id => ['C03_G01', 'C03_G02', 'C03_G04', 'C03_T01'].includes(id)), 'at most the first line of each exchange said (' + st.lines.join(' ') + ')');
  ok(r.view().obj === 'C03_H07' && r.view().hint === 'M01_H09' && w.enemies.length === 3 && !t.stage.gary,
     'the recap still says it all: Gary cannot get back, the old entrance is the way, the chest was before the surface; A full of them, shown');
  ok(!w.players.some(p => p.id === G) && !w.enemies.some(e => e.vx || e.vz), 'no fake real-time: Gary is simply not there, and nothing marches about');
  /* and it never waits on talk that does not end */
  const u = setup({ loud: true });
  for (const k of ['lower', 'next']) u.r.dispatch({ type: 'place', id: k, v: true });
  u.r.dispatch({ type: 'loot', chest: 'C03_CHEST', item: 'drill', held: true });
  put(u.h, 62, 38, 40);
  u.step(C03.REVEAL_MAX - 2);
  ok(u.r.step === 'REVEAL', 'talk going on: "a little later" waits for it…');
  u.step(4);
  ok(u.r.step === 'DONE' && u.r.facts.chapterComplete, '…but no longer than ' + C03.REVEAL_MAX + ' s');
}

/* ---- A44: every optional switch off ---- */
{
  const t = setup();
  const { w, r, st, pres, step } = t;
  const off = Object.keys(Cues.defaults).filter(k => k !== 'rebellion').every(k => Cues.defaults[k] === false) && !Story.FEATURES.mole && !Story.FEATURES.hot_spring;
  ok(off, 'the package\'s switches, mole and hot spring among them, are all off');
  for (const k of ['lower', 'next']) r.dispatch({ type: 'place', id: k, v: true });
  r.dispatch({ type: 'loot', chest: 'C03_CHEST', item: 'drill', held: true });
  const before = w.enemies.length;
  put(t.h, 62, 38, 40);
  step(60, () => !(r.step === 'DONE' && !pres.busy));
  const gated = ['C03_N02', 'C03_H04', 'C03_H05', 'C03_N03'];
  ok(before === 0 && !(w.vents || []).length, 'no mole and no hot spring, before or after');
  ok(!gated.some(id => st.lines.includes(id) || pres.heard.has(id)) && !gated.some(id => st.seqs.includes(id)), 'nothing said, asked for or waited on about them');
  ok(r.facts.chapterComplete, 'and the chapter completes without them');
}

/* ---- every line of chapter 03 has its place (A35) ---- */
{
  const fs = require('fs'), path = require('path');
  const src = ['c03.js', 'c03play.js'].map(f => fs.readFileSync(path.join(__dirname, '..', 'game', f), 'utf8')).join('\n');
  const named = new Set(src.match(/'[A-Za-z0-9_]+'/g).map(q => q.slice(1, -1)));
  const ids = Object.keys(Cues.cues).filter(id => id.startsWith('C03_'));
  const inSeq = id => Object.keys(Cues.sequences).some(n => named.has(n) && Cues.sequences[n].indexOf(id) >= 0);
  const gated = ids.filter(id => Cues.cues[id].gate);
  const loose = ids.filter(id => !Cues.cues[id].gate && !named.has(id) && !inSeq(id));
  ok(!loose.length, 'every C03 cue not behind a switch is used by the chapter (' + (ids.length - gated.length) + ' bound, ' + gated.length + ' gated)' + (loose.length ? ': missing ' + loose.join(' ') : ''));
  ok(gated.join() === 'C03_N02,C03_H04,C03_H05,C03_N03' && gated.every(id => ['mole', 'hot_spring'].includes(Cues.cues[id].gate)), 'the gated ones are the mole\'s three and the spring\'s one');
  ok(named.has('M01_H09') && named.has('M01_H14') && named.has('C03_S01'), 'and the recap, the "no more chapters" line, and "A little later..." as a card');
}

/* ---- progress: chapter 03 opens after chapter 02 ---- */
{
  const mem = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };
  const p = new Story.Progress(mem());
  p.complete('C01');
  ok(!p.unlocked('C03') && p.offer().next.id === 'C02', 'chapter 01 done: chapter 03 still shut');
  p.complete('C02');
  ok(p.unlocked('C03') && p.offer().next.id === 'C03', 'chapter 02 done: chapter 03 is next');
  p.complete('C03');
  ok(p.offer().next.id === 'C04' && p.offer().open.length === 4 && p.installed('C04'), 'all three done: chapter 04 is next');
}
