/* Chapter 06, "THE WAY OUT" (T12), in the real sim without a browser. The
   world side is C06.Stage, the same code the browser runs, and the lines go
   through the presenter as they do in c06play.js.

   What is checked: the section as authored (B open, Gary at his anchor,
   Hanky next to him with full health, chapter 05's blocks and the
   pea-shooter, nobody else) with the reset notice, "I'll head up when it's
   clear." and REACH THE EXIT PASSAGE, a checkpoint at once (A23); the way
   out from there on foot with no blocks and single jumps, fight and all
   (A39); the fight in the junction after its checkpoint, exactly its four,
   nothing said in it (C06_S01), Gary's line cut if it starts under it;
   after it "You know the way now.", REACH THE SURFACE, the hint after 15 s
   with no height gained; up top before the fight is over, or with a block
   in B: no way out, and CLEAR THE EXIT OPENING with the block marked (A25,
   A37); a brute going down by the ledges takes none of them (A24); the
   epilogue — the three of them at their anchors, the campaign complete
   once, "A little later...", E1 then E2 in order with their labels, no
   palm, no wave, nothing to do (A27); an epilogue that fails to load tried
   again, nothing counted until it stands (A26); E1 skipped: no E2;
   a knockout a retry; RESTART CHECKPOINT; RESET SECTION, with B sealed and
   the stair walled (A40); a section or a spawn that fails to load; every
   C06 line has its place; progress. */
'use strict';
const fs = require('fs'), path = require('path');
const S = require('../game/sim.js'), Story = require('../game/story.js'), Shaft = require('../game/shaft.js');
const C05 = require('../game/c05.js'), C06 = require('../game/c06.js');
const Cues = require('../game/cues.js'), P = require('../game/presenter.js');
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const L = C06.L, H = C06.HANKY, G = C06.GARY, T = C06.TREADY, MAT = C06.MAT;
const TOP = L.top;

function setup(opt) {
  opt = opt || {};
  const w = C05.build(S, { open: true });
  const features = Object.assign({}, Story.FEATURES, opt.features || {});
  const r = new C06.Runner({ features });
  const pres = new P.Presenter({ cues: Cues, features, dwell: Story.dwell });
  const st = { seqs: [], completes: 0, lines: [], who: [], at: [], held: 0, restored: 0, moved: 0, later: 0, events: [] };
  const stage = new C06.Stage(S, w, r, {
    seq: n => { st.seqs.push(n); pres.play(n, C06.talk(r, { name: n })); },
    say: c => pres.play(c, { once: false }),
    hush: () => pres.leave(),
    held: () => st.held++,
    restored: () => { st.restored++; pres.leave(); },
    moved: () => st.moved++,
    later: () => st.later++,
    complete: () => st.completes++
  });
  Object.assign(stage.faults, opt.faults || {});
  const heard = evs => {
    for (const e of evs) {
      st.events.push(e);
      if (e.type === 'line') { st.lines.push(e.name); st.who.push(Cues.cues[e.name].who); st.at.push(r.step); }
      if (e.type === 'end' || e.type === 'skipped' || e.type === 'cancelled') stage.apply(r.dispatch({ type: 'talked', name: e.name, how: e.type }));
    }
  };
  stage.apply(r.start());
  const h = stage.hanky;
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

/* A steering hand: walk at each waypoint; jump when it is higher. No
   blocks, no double jumps. */
function hand(h, pts) {
  const s = { k: 0, jumps: 0 };
  s.each = () => {
    if (s.k >= pts.length) { h.in.mx = h.in.mz = 0; return false; }
    const g = pts[s.k], dx = g.x - h.x, dz = g.z - h.z, d = Math.hypot(dx, dz);
    h.in.mx = d > 0.05 ? dx / Math.max(d, 1) : 0; h.in.mz = d > 0.05 ? dz / Math.max(d, 1) : 0;
    if (!g.walk && h.onGround && d < (g.far || 1.4) && h.y < g.stand - 0.5) { h.pj = true; s.jumps++; }
    if (h.onGround && Math.abs(h.y - g.stand) < 0.01 && d < 0.9) s.k++;
    return true;
  };
  return s;
}
/* from chapter 06's start: along the chamber, up the stair, into the junction */
const toExit = () => [{ x: 56.5, z: 98.5, stand: 31, walk: true }, { x: 64.5, z: 93.5, stand: 31, walk: true },
  { x: 64.5, z: 88.5, stand: 31, walk: true }, { x: 64.5, z: 81.5, stand: 37, walk: true }, { x: 63.5, z: 75.5, stand: 37, walk: true }];
/* from the junction floor: up the ledges, out north onto the high ground */
const ledgeRoute = () => L.ledges.map(l => ({ x: l.cells[0][0] + 0.5, z: l.cells[0][1] + 0.5, stand: l.stand }))
  .concat([{ x: L.foot.x0 + 0.5, z: L.foot.z0 - 0.5, stand: TOP }]);
const ledgeCells = () => { const c = []; for (const l of L.ledges) for (const [x, z] of l.cells) for (let y = l.stand - 1 < L.shaftLo ? L.junction.y0 : l.stand - 1; y < l.stand; y++) c.push([x, y, z]); return c; };
const lineIds = (st, seq) => st.lines.filter(id => Cues.sequences[seq].indexOf(id) >= 0);
const said = seq => Cues.sequences[seq].filter(id => Cues.cues[id].kind !== 'SILENCE');

/* into the junction, and the fight on */
function intoFight(t) {
  put(t.h, 63.5, 75.5, 37);
  return t.until(() => t.r.enc && t.r.enc.state === 'ACTIVE', 5);
}
/* the fight won */
function throughFight(t) {
  intoFight(t);
  killAll(t.w);
  return t.until(() => t.r.step === 'ASCENT' && t.r.saved && t.r.saved.label === 'ascent', 3);
}

/* ---- the section (A23) ---- */
{
  const t = setup(), { w, h, r, st } = t;
  ok(w.mode === 'story' && w.shafts === null && w.heartT === Infinity && !w.chests.length, 'a quiet story world: no chests, no moles, no hearts');
  ok(r.step === 'TO_EXIT' && r.loads === 1 && r.facts.c06Started && st.moved === 1, 'the section loads first, then the chapter starts');
  const g = S.getPlayer(w, G);
  ok(h.x === L.c06.x && h.z === L.c06.z && h.y === L.c06.stand && h.hp === S.HP_MAX && h.inv === L.stock && h.gun === '' && h.ammo === 0,
     'Hanky next to Gary in the chamber: full health, ' + L.stock + ' blocks, the pea-shooter');
  ok(g && g.untargetable && g.protT === Infinity && Math.hypot(g.x - L.anchor.x, g.z - L.anchor.z) < 0.01 && g.y === L.anchor.stand && !S.getPlayer(w, T) && w.players.length === 2,
     'Gary at his anchor in the niche, never a target; nobody else');
  ok(Shaft.capLeft(S, w, L) === 0 && Shaft.openNow(S, w, L) && ledgeCells().every(([x, y, z]) => S.voxAt(w, x, y, z) === MAT.ROCK),
     'B open as authored, the ledges in place');
  const f = r.facts;
  ok(f.garyFound && f.opened && f.godPublic && f.garyStatus === 'found' && !f.exitCleared && !f.playerExit && !f.campaignComplete,
     'what chapter 05 settled holds; nothing of this chapter done yet');
  let v = r.view();
  ok(v.obj === 'C06_H01' && v.mark === 'stair' && v.notice === Story.EXTRA.C06_RESET, 'REACH THE EXIT PASSAGE, the stair marked, and the reset notice');
  ok(/full health/.test(v.notice) && v.notice.indexOf(L.stock + ' blocks') >= 0 && /pea-shooter/.test(v.notice) && /not kept/.test(v.notice),
     'the notice says what he has (' + L.stock + ' blocks) and that what changed before is not kept');
  t.step(3);
  ok(st.lines[0] === 'C06_G01' && st.who[0] === 'GARY', 'GARY: "I\'ll head up when it\'s clear."');
  ok(r.saved && r.saved.label === 'start' && r.view().buttons.map(b => b.id).join() === 'restart,reset,controls', 'a checkpoint at once; RESTART CHECKPOINT, RESET SECTION, CONTROLS');
  t.step(C06.NOTICE);
  v = r.view();
  ok(!v.notice && v.obj === 'C06_H01', 'the notice goes after ' + C06.NOTICE + ' s; the goal stays');
  t.step(20);
  ok(r.step === 'TO_EXIT' && !w.enemies.length && S.getPlayer(w, G).x === g.x, 'nothing comes while he stands there, and Gary stays where he is: no escort, no timer');
}

/* ---- A39 with A23: the way out on foot, no blocks, single jumps ---- */
{
  const t = setup(), { w, h, r, st } = t;
  h.inv = 0;
  h.protT = Infinity;                       /* this is about the way, not the fight */
  let digs = 0, built = 0;
  const count = () => { for (const e of w.log) { if (e[0] === 'dig') digs++; if (e[0] === 'build') built++; } };
  const a = hand(h, toExit());
  t.step(15, () => { count(); return a.each(); });
  ok(a.k === toExit().length && r.step === 'FIGHT' && r.facts.exitReached, 'along the chamber, up the stair, into the junction on foot: the exit fight');
  ok(t.until(() => r.enc.state === 'ACTIVE', 4), 'it comes');
  killAll(w);
  ok(t.until(() => r.step === 'ASCENT', 1), 'beaten: the way up');
  const t0 = w.time;
  const b = hand(h, ledgeRoute());
  t.step(30, () => { count(); return b.each(); });
  ok(b.k === ledgeRoute().length && r.step !== 'ASCENT' && r.facts.playerExit,
     'A39: up the ledges and out with no blocks and the pea-shooter (' + (w.time - t0).toFixed(1) + ' s, ' + b.jumps + ' jump presses)');
  ok(h.inv === 0 && digs === 0 && built === 0 && !w.log.some(e => e[0] === 'jump' && e[1] === H && e[2] === 2), 'nothing built, nothing dug, no double jump');
  void st;
}

/* ---- the fight, and nothing said in it ---- */
{
  const t = setup(), { w, h, r, st } = t;
  t.step(0.3);
  put(h, 63.5, 75.5, 37);                   /* straight in, under Gary's line */
  t.step(1 / 60);
  ok(r.step === 'FIGHT' && st.events.some(e => e.type === 'cancelled' && e.name === 'C06_G01'), 'into the junction while Gary is still talking: his line goes');
  ok(t.until(() => r.saved && r.saved.label === 'fight', 2) && !w.enemies.length, 'the checkpoint before the fight first, nothing spawned yet');
  ok(t.until(() => r.enc.state === 'ACTIVE', 3) && w.enemies.map(e => e.kind).sort().join() === 'brute,hopper,walker,walker' && r.enc.roster.length === 4 && r.facts.exitEncounterStarted,
     'then exactly its four: two walkers, a hopper and a brute, registered');
  ok(w.enemies.every(e => e.y === L.junction.y0 && e.z < L.junction.z0 + 3), 'out of the tunnel side, on the junction floor');
  let v = r.view();
  ok(v.obj === 'C06_H02' && v.left === 4 && !v.notice, 'CLEAR THE EXIT AREA · 4 LEFT');
  h.protT = Infinity;
  t.step(6);
  ok(!st.at.some(s => s === 'FIGHT'), 'C06_S01: nothing said while they fight');
  killAll(w, [r.enc.roster[0]]); t.step(0.1);
  ok(r.view().left === 3, 'one beaten: 3 LEFT');
  killAll(w);
  t.step(2 / 60);
  ok(r.step === 'ASCENT' && r.facts.exitCleared && !r.facts.playerExit, 'all four: the exit area clear, the way up next');
  ok(t.until(() => r.saved.label === 'ascent', 2), 'a checkpoint before the climb');
  t.step(2);
  v = r.view();
  ok(st.lines.indexOf('C06_D01') >= 0 && st.who[st.lines.indexOf('C06_D01')] === 'GOD' && v.obj === 'C06_H03' && v.mark === 'exit' && !v.hint,
     'GOD: "You know the way now."; REACH THE SURFACE, the exit marked, no hint yet');
  put(h, 60.5, 70.5, 37);
  t.step(C06.UP_HELP + 0.5);
  ok(r.view().hint === 'C06_H04', C06.UP_HELP + ' s without getting higher: "Use the ledges, double jump or build a way up."');
  put(h, L.ledges[0].cells[0][0] + 0.5, L.ledges[0].cells[0][1] + 0.5, L.ledges[0].stand);
  t.step(0.3);
  ok(!r.view().hint, 'onto the first ledge: progress, the hint goes');
}

/* ---- A25: up top too early ---- */
{
  const t = setup(), { h, r } = t;
  put(h, 64.5, 67.5, TOP);
  t.step(1);
  ok(r.step === 'TO_EXIT' && !r.facts.playerExit && C05.onSurface(h), 'up top without going through the junction (put there): no way out, the exit fight not even started');
  intoFight(t);
  h.protT = Infinity;
  put(h, 64.5, 67.5, TOP);
  t.step(1);
  ok(r.step === 'FIGHT' && !r.facts.playerExit && r.view().obj === 'C06_H02', 'up top with the fight still on: no way out, CLEAR THE EXIT AREA');
}

/* ---- A37/A25: B blocked again after the fight ---- */
{
  const t = setup(), { w, h, r } = t;
  throughFight(t);
  S.setVoxel(w, 63, L.capY, 73, S.BRICK, true);
  t.step(2 / 60);
  let v = r.view();
  ok(!Shaft.openNow(S, w, L) && v.obj === 'C06_H08' && v.mark === 'blockers', 'a block put back in B: CLEAR THE EXIT OPENING, what is in the way marked');
  put(h, 64.5, 67.5, TOP);
  t.step(1);
  ok(r.step === 'ASCENT' && !r.facts.playerExit && C05.onSurface(h), 'up top all the same (put there): no way out while B is blocked');
  S.setVoxel(w, 63, L.capY, 73, 0, true);
  t.step(2 / 60);
  ok(r.step !== 'ASCENT' && r.facts.playerExit, 'taken out again, and still up top: out');
}

/* ---- A24: a brute going down by the ledges ---- */
{
  const t = setup(), { w } = t;
  const before = ledgeCells().length;
  const e = S.makeEnemy(w, 'brute', 64.5, L.ledges[2].stand, 73.5);
  w.enemies.push(e);
  S.killEnemy(w, e, H);
  const left = ledgeCells().filter(([x, y, z]) => S.voxAt(w, x, y, z) === MAT.ROCK).length;
  ok(left === before && S.voxAt(w, 64, L.junction.y0 - 1, 70) === MAT.ROCK, 'a brute going down in the shaft takes no ledge and no floor: old stone (' + before + ' blocks)');
}

/* ---- the epilogue and the ending (A27) ---- */
{
  const t = setup(), { w, h, r, st } = t;
  throughFight(t);
  t.step(3);
  put(h, 64.5, 67.5, TOP);
  t.step(2 / 60);
  ok(r.step === 'ENDING' && r.facts.playerExit && st.later === 1, 'up top, B clear, the fight over, Gary found: out, "A little later..."');
  const g = S.getPlayer(w, G), tr = S.getPlayer(w, T), A = L.epi;
  ok(h.x === A.hanky.x && h.z === A.hanky.z && g.x === A.gary.x && g.z === A.gary.z && tr && tr.x === A.tready.x && tr.z === A.tready.z && tr.skin === 'crown',
     'the three of them on the high ground by the old entrance: Hanky, Gary, Tready with the crown');
  ok(Shaft.openNow(S, w, L) && !w.enemies.length && w.players.length === 3, 'B open as authored, nothing about');
  const f = r.facts;
  ok(f.garyReturned && f.garyStatus === 'returned' && f.campaignComplete && st.completes === 1, 'Gary back and the campaign complete, saved once');
  ok(!r.view().obj && !r.view().buttons.length && !r.view().modal && !r.view().mark, 'nothing to do: no goal, no buttons');
  t.step(C06.LATER - 0.3);
  ok(!st.seqs.includes('E1'), 'a beat first');
  t.step(40, () => t.pres.busy || t.pres.optional || r.stepT < C06.LATER + 0.5);
  ok(JSON.stringify(lineIds(st, 'E1')) === JSON.stringify(said('E1')) && st.who.slice(st.lines.indexOf('C06_T01'), st.lines.indexOf('C06_T01') + 4).join() === 'TREADY,GARY,GARY,GOD',
     'E1: TREADY "Who found the way out?", GARY "I did." "Hanky helped.", GOD "Well done, Gary."');
  ok(JSON.stringify(lineIds(st, 'E2')) === JSON.stringify(said('E2')) && st.who.slice(st.lines.indexOf('C06_D03')).join() === 'GOD,GARY,GOD,GOD',
     'then E2: GOD "In the beginning, there was nothing.", GARY "There was.", GOD "Yes." "In the beginning of this particular bit..."');
  ok(st.lines.indexOf('C06_D03') > st.lines.indexOf('C06_D02'), 'E2 after E1, never over it');
  ok(!st.lines.some(id => Cues.sequences.palm.indexOf(id) >= 0) && !st.seqs.includes('palm'), 'no palm: one ending (its switch is off)');
  t.step(30);
  ok(!w.enemies.length && r.step === 'ENDING' && st.completes === 1 && w.heartT === Infinity, 'and nothing after: no wave, no new goal');
}

/* ---- A26: the epilogue does not load ---- */
{
  const t = setup({ faults: { epilogue: 1 } }), { w, h, r, st } = t;
  throughFight(t);
  put(h, 64.5, 67.5, TOP);
  t.step(2 / 60);
  ok(r.step === 'EPILOGUE' && !r.facts.campaignComplete && !r.facts.garyReturned && st.completes === 0 && r.view().modal && r.view().modal.text === 'M01_H17',
     'an anchor taken: "This scene could not load…", and nothing counted');
  t.step(3);
  ok(!st.seqs.includes('E1') && r.step === 'EPILOGUE', 'and nothing said');
  t.ui('again');
  ok(r.step === 'ENDING' && r.facts.campaignComplete && st.completes === 1 && !r.view().modal && S.getPlayer(w, T), 'RETRY: it stands; the campaign complete, once');
}

/* ---- E1 skipped: no E2 ---- */
{
  const t = setup(), { h, r, st } = t;
  throughFight(t);
  put(h, 64.5, 67.5, TOP);
  t.until(() => t.pres.playing === 'E1', 5);
  t.step(1.5);
  t.skip();
  t.step(3);
  ok(st.events.some(e => e.name === 'E1' && e.type === 'skipped') && !st.seqs.includes('E2') && !t.pres.busy && r.facts.campaignComplete,
     'SKIP DIALOGUE in E1: the rest of the ending goes; the campaign complete all the same');
}

/* ---- a knockout is a retry ---- */
{
  const t = setup(), { w, h, r, st } = t;
  intoFight(t);
  h.protT = 0;
  S.setVoxel(w, 60, 37, 70, S.BRICK, true);
  const before = r.enc.roster.slice();
  killAll(w, before.slice(1));
  t.step(1 / 60);
  S.killEnemy(w, w.enemies.find(e => e.id === before[0]), H);
  S.hurt(w, h, 999, 0, h.x, h.y, h.z, 'touch');
  t.step(1 / 60);
  ok(r.failed && r.step === 'FIGHT' && !r.facts.exitCleared && h.downT === Infinity && st.held === 1 && r.view().modal.title === 'M00_H11',
     'the last kill and a knockout in the same step: KNOCKED OUT, not cleared');
  ok(r.view().buttons.length === 0, 'no RESET SECTION or RESTART CHECKPOINT under it: RETRY or MAIN MENU');
  const ep = r.epoch;
  t.ui('retry');
  ok(r.epoch === ep + 1 && r.step === 'FIGHT' && !r.failed && h.hp === S.HP_MAX && !w.enemies.length && !S.solidAt(w, 60, 37, 70) && S.getPlayer(w, G),
     'RETRY: the checkpoint before the fight back as one: the ground, full health, Gary still in his niche');
  ok(t.until(() => r.enc.state === 'ACTIVE', 3) && r.enc.roster.every(id => before.indexOf(id) < 0), 'and the fight again, with four new ones');
  const stale = r.stale;
  t.stage.apply(r.batch([{ type: 'resolved', id: r.enc.roster[0], epoch: ep }]));
  ok(r.stale === stale + 1 && !r.enc.resolved.length, 'a kill from before the retry does not count in it');
}

/* ---- RESTART CHECKPOINT ---- */
{
  const t = setup(), { w, h, r } = t;
  throughFight(t);
  const at = { x: h.x, y: h.y, z: h.z };
  S.setVoxel(w, 63, L.capY, 73, S.BRICK, true);
  put(h, 60.5, 70.5, 37); t.step(0.2);
  t.ui('restart');
  ok(r.confirm === 'restart' && r.view().modal.text === 'M00_H10', 'RESTART CHECKPOINT asks first');
  t.ui('yes');
  t.step(2 / 60);
  ok(r.step === 'ASCENT' && Math.hypot(h.x - at.x, h.z - at.z) < 0.01 && Shaft.openNow(S, w, L) && r.facts.exitCleared && !w.enemies.length,
     'yes: back where the climb began, B clear again, the fight still over');
}

/* ---- A40: RESET SECTION, with B sealed and the stair walled ---- */
{
  const t = setup(), { w, h, r, st } = t;
  throughFight(t);
  for (let z = L.cap.z0; z <= L.cap.z1; z++) for (let x = L.cap.x0; x <= L.cap.x1; x++) S.setVoxel(w, x, L.capY, z, S.BRICK, true);
  for (let x = L.stairs.x0; x <= L.stairs.x1; x++) for (let y = L.stairs.top; y < L.stairs.top + 3; y++) S.setVoxel(w, x, y, L.stairs.z0, S.BRICK, true);
  h.inv = 0;
  t.step(2 / 60);
  ok(r.view().obj === 'C06_H08', 'B sealed over: CLEAR THE EXIT OPENING');
  t.ui('reset');
  const m = r.view().modal;
  ok(r.confirm === 'reset' && m.note === Story.EXTRA.C06_RESET_ASK && m.buttons[0].label === Story.EXTRA.C06_RESET_BTN, 'RESET SECTION asks first, and says what goes');
  t.ui('back');
  ok(!r.confirm && r.step === 'ASCENT' && S.voxAt(w, 64, L.capY, 73) === S.BRICK, 'BACK: nothing changes');
  const ep = r.epoch;
  t.ui('reset'); t.ui('yes');
  ok(r.step === 'TO_EXIT' && r.epoch > ep && r.resets === 1 && r.loads === 2 && !r.facts.exitCleared && !r.enc,
     'yes: the section again, as a new attempt; the fight to do again');
  ok(Shaft.openNow(S, w, L) && Shaft.capLeft(S, w, L) === 0 && !S.solidAt(w, 64, L.stairs.top, L.stairs.z0) && h.inv === L.stock && h.x === L.c06.x && S.getPlayer(w, G),
     'B open, the stair clear, ' + L.stock + ' blocks, Hanky by Gary again');
  ok(r.view().notice === Story.EXTRA.C06_RESET, 'and the notice again');
  t.stage.apply(r.batch([{ type: 'now', epoch: ep, open: true, surface: true, grounded: true, y: TOP }]));
  ok(r.step === 'TO_EXIT' && !r.facts.playerExit, 'what was seen before the reset counts for nothing');
  t.step(3);
  ok(st.seqs.filter(x => x === 'C06_G01').length === 1 && r.saved && r.saved.label === 'start', 'Gary\'s line is not asked for twice; the start\'s checkpoint again');
}

/* ---- the section or a spawn that fails to load ---- */
{
  const t = setup({ faults: { load: 1 } }), { w, r } = t;
  ok(r.step === 'LOAD' && r.view().modal && r.view().modal.text === 'M01_H17' && !r.view().obj, 'the section would not load: "This scene could not load…"; nothing to do yet');
  t.step(1);
  ok(!t.st.lines.length && r.step === 'LOAD', 'nothing said, nothing started');
  t.ui('again');
  ok(r.step === 'TO_EXIT' && !r.view().modal && S.getPlayer(w, G), 'RETRY: there it is');
  t.stage.faults.spawn = 1;
  intoFight(t);
  ok(r.enc.roster.length === 4 && w.enemies.length === 4 && r.enc.tries === 1, 'one of four came: cleared away and tried again, never half counted');
}

/* ---- every C06 line has its place ---- */
{
  const src = ['game/c06.js', 'game/c06play.js'].filter(f => fs.existsSync(path.join(__dirname, '..', f)))
    .map(f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n');
  const ids = Object.keys(Cues.cues).filter(id => /^C06_/.test(id));
  const palm = new Set(Cues.sequences.palm), bySeq = new Set(Cues.sequences.E1.concat(Cues.sequences.E2));
  ok(src.indexOf("'E1'") >= 0 && src.indexOf("'E2'") >= 0, 'E1 and E2 are asked for');
  const loose = ids.filter(id => !palm.has(id) && !bySeq.has(id) && src.indexOf("'" + id + "'") < 0);
  ok(!loose.length, 'all ' + (ids.length - palm.size) + ' C06 cues outside the palm coda are bound (' + bySeq.size + ' through E1 and E2)' + (loose.length ? ': missing ' + loose.join(' ') : ''));
  ok([...palm].every(id => Cues.cues[id].gate === 'palm') && !Story.FEATURES.palm && src.indexOf("'palm'") < 0, 'the palm coda: behind its switch, off, never asked for');
  ok(Cues.cues.M01_H11 && src.indexOf("'M01_H11'") >= 0, 'the recap: "Hanky and Gary made it back to the surface."');
}

/* ---- progress ---- */
{
  const mem = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
  const p = new Story.Progress(mem());
  ok(p.installed('C06') && !p.unlocked('C06'), 'chapter 06 is installed, and shut at first');
  for (const c of ['C01', 'C02', 'C03', 'C04']) p.complete(c);
  ok(!p.unlocked('C06'), 'chapters 01 to 04 done: still shut');
  p.complete('C05');
  ok(p.unlocked('C06') && p.offer().next.id === 'C06' && p.offer().open.length === 6, 'chapter 05 done: chapter 06 is next');
  ok(Story.CHAPTERS[5].id === 'C06' && Story.CHAPTERS[5].title() === 'THE WAY OUT' && Story.CHAPTERS.length === 6, 'its name in the chapter row: 06 THE WAY OUT; six chapters');
  p.complete('C06');
  ok(p.offer().next.id === 'C06' && Story.CHAPTERS.every(c => p.done(c.id)), 'all six done: the campaign');
}
