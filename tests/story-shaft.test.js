/* The P2 shaft prototype (T05) in the real sim, without a browser: the
   shaft is what it says it is at every width, the way back up works with
   no blocks and single jumps from where Gary would wait (A39) — with the
   whole cap gone, and with only the passage open — a tunnel of your own
   into the shaft opens nothing (A21, A36), the old cap gives way as one
   however it is broken into, the opening and the reaching count in either
   order (A38), a block put back in the passage is seen at once and holds
   up the way out while one anywhere else does not (A37), and the
   checkpoint after the opening puts it all back. */
'use strict';
const S = require('../game/sim.js'), Shaft = require('../game/shaft.js');
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const H = 1;

function setup(W, opt) {
  const L = Shaft.level(W), w = Shaft.build(S, W);
  const h = S.addPlayer(w, { id: H, name: 'HANKY', color: 'red' });
  place(h, L.start.x, L.start.z, L.surface);
  h.protT = 0;
  const r = new Shaft.Runner(Object.assign({ W }, opt));
  const st = { snap: null, result: false, says: [], crumbled: 0 };
  const apply = fx => {
    for (const f of fx) {
      if (f.do === 'stock') h.inv = f.n;
      else if (f.do === 'say') st.says.push(f.cue);
      else if (f.do === 'crumble') st.crumbled += Shaft.crumble(S, w, L).length;
      else if (f.do === 'result') st.result = true;
      else if (f.do === 'checkpoint') {
        st.snap = { vox: w.vox.slice(), x: h.x, y: h.y, z: h.z, inv: h.inv };
        apply(r.dispatch({ type: 'checkpoint', ok: true }));
      } else if (f.do === 'restore') {
        if (f.snap && st.snap) { w.vox.set(st.snap.vox); place(h, st.snap.x, st.snap.z, st.snap.y); h.inv = st.snap.inv; }
        else { const w2 = Shaft.build(S, W); w.vox.set(w2.vox); place(h, L.start.x, L.start.z, L.surface); }
        w.log.length = 0;
        apply(r.restored(f.snap));
      }
    }
  };
  const step = (secs, each) => {
    for (let i = 0; i < Math.max(1, Math.round(secs * 60)); i++) {
      if (each && each() === false) break;
      S.step(w, S.TICK);
      apply(r.batch(Shaft.observe(S, w, L, { hanky: H, epoch: r.epoch })));
      apply(r.tick(S.TICK, { stock: h.inv }));
      w.fx.length = 0; w.edits.length = 0;
    }
  };
  return { L, w, h, r, st, step, apply };
}
function place(p, x, z, y) { p.x = x; p.z = z; p.y = y; p.vx = p.vy = p.vz = 0; p.teleport = (p.teleport || 0) + 1; }
const capLeft = (w, L) => Shaft.blockers(S, w, L.cap).length;

/* A steering hand: walk at the next foothold, jump when close and below it,
   steer onto it in the air. Single jumps only — no double, no blocks. */
function climber(h, targets) {
  const s = { k: 0, doubles: 0, jumps: 0 };
  s.each = () => {
    if (s.k >= targets.length) { h.in.mx = h.in.mz = 0; return false; }
    const g = targets[s.k], dx = g.x - h.x, dz = g.z - h.z, d = Math.hypot(dx, dz);
    h.in.mx = d > 0.05 ? dx / Math.max(d, 1) : 0; h.in.mz = d > 0.05 ? dz / Math.max(d, 1) : 0;
    if (h.onGround && d < 1.4 && h.y < g.stand - 0.5) { h.pj = true; s.jumps++; }
    if (h.onGround && Math.abs(h.y - g.stand) < 0.01 && d < 0.9) s.k++;
    return true;
  };
  return s;
}
const route = L => L.ledges.map(l => ({ x: l.cells[0][0] + 0.5, z: l.cells[0][1] + 0.5, stand: l.stand })).concat([L.rim]);

/* open the whole cap from the rim, with real digs in reach */
function digCap(w, h, L) {
  let n = 0;
  for (let z = L.foot.z0; z <= L.foot.z1; z++) for (let x = L.foot.x0; x <= L.foot.x1; x++)
    if (S.dig(w, h, x, L.capY, z, {})) n++;
  return n;
}

/* ---- the shaft, at every width ---- */
for (const W of Shaft.WIDTHS) {
  const { L, w, h, r, step } = setup(W);
  ok(capLeft(w, L) === W * W && Shaft.blockers(S, w, L.cap).every(([x, y, z]) => S.voxAt(w, x, y, z) === Shaft.MAT.SLAB),
     'W' + W + ': the cap is one layer of slab over the whole ' + W + '×' + W + ' opening');
  ok(!Shaft.openNow(S, w, L) && w.mode === 'story' && w.log && w.shafts === null && w.chests.length === 0 && w.enemies.length === 0,
     'W' + W + ': closed to begin with, in a quiet story world');
  step(0.2);
  ok(h.onGround && h.y === L.surface && r.step === 'OPEN' && r.view().obj === 'C05_H01' && r.view().hint === 'C05_H02' && r.view().mark === 'cap',
     'W' + W + ': Hanky up top; OPEN THE OLD ENTRANCE, Remove the ground covering the old entrance., the cap marked');
  /* the ledges: two apart, each next to the one before, with room over each */
  let fine = true;
  L.ledges.forEach((l, j) => {
    if (l.stand !== L.floor + 2 + 2 * j) fine = false;
    for (const [x, z] of l.cells) {
      if (S.voxAt(w, x, l.stand - 1, z) !== Shaft.MAT.PILLAR) fine = false;
      /* four clear over each, up to the cap: the cap goes before anyone climbs out */
      for (let y = l.stand; y < Math.min(l.stand + 4, L.capY); y++) if (S.voxAt(w, x, y, z) !== 0) fine = false;
    }
    if (j) {
      const a = L.ledges[j - 1].cells[L.ledges[j - 1].cells.length - 1], b = l.cells[0];
      if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) !== 1) fine = false;
    }
  });
  ok(fine && L.ledges[L.ledges.length - 1].stand + 2 === L.surface,
     'W' + W + ': five ledges, 30 to 38, two apart, each next to the last, with room to jump; the ground two above the top one');
  /* the passage: where the last two jumps go, one by two, and nothing in it but cap */
  const P = L.passage, l3 = L.ledges[3].cells, l4 = L.ledges[4].cells;
  const inP = ([x, z]) => x >= P.x0 && x <= P.x1 && z >= P.z0 && z <= P.z1;
  const cells = Shaft.blockers(S, w, P);
  ok(P.x1 === P.x0 && P.z1 === P.z0 + 1 && inP(l3[l3.length - 1]) && inP(l4[0]) && P.y0 === L.capY - 1 && P.y1 === L.surface + 1,
     'W' + W + ': the passage is one by two, over the end of the fourth ledge and the start of the top one, from under the cap to two over the ground');
  ok(cells.length === 2 && cells.every(([x, y, z]) => y === L.capY && S.voxAt(w, x, y, z) === Shaft.MAT.SLAB),
     'W' + W + ': and nothing is in it but two blocks of the cap');
}

/* ---- A39: back up from where Gary would wait, with nothing ---- */
for (const W of Shaft.WIDTHS) {
  const { L, w, h, step } = setup(W);
  for (let z = L.foot.z0; z <= L.foot.z1; z++) for (let x = L.foot.x0; x <= L.foot.x1; x++) S.setVoxel(w, x, L.capY, z, 0, true);
  place(h, L.anchor.x, L.anchor.z, L.floor);
  h.inv = 0; h.gun = '';
  const c = climber(h, route(L));
  let digs = 0;
  const t0 = w.time;
  step(20, () => { const go = c.each(); digs += w.log.filter(e => e[0] === 'dig').length; return go; });
  ok(c.k === route(L).length && h.y === L.surface && h.onGround,
     'W' + W + ': from the anchor to the ground up top, no blocks, the pea shooter (' + (w.time - t0).toFixed(1) + ' s, ' + c.jumps + ' jump presses)');
  ok(h.inv === 0 && digs === 0, 'W' + W + ': nothing built, nothing dug on the way');
}
/* the passage is all the climb needs — and it does need all of it */
for (const W of Shaft.WIDTHS) {
  /* the bare sim, no runner: nothing sees the cap broken, so the rest of it stays */
  const tryWith = cells => {
    const L = Shaft.level(W), w = Shaft.build(S, W);
    const h = S.addPlayer(w, { id: H, name: 'HANKY', color: 'red' });
    for (const [x, z] of cells(L)) S.setVoxel(w, x, L.capY, z, 0, true);
    place(h, L.anchor.x, L.anchor.z, L.floor);
    h.protT = 0; h.inv = 0;
    const c = climber(h, route(L));
    for (let i = 0; i < 20 * 60 && c.each() !== false; i++) { S.step(w, S.TICK); w.fx.length = 0; w.edits.length = 0; }
    return h.onGround && h.y === L.surface && Shaft.capLeft(S, w, L) === W * W - cells(L).length;
  };
  const P = L => { const p = L.passage, r = []; for (let z = p.z0; z <= p.z1; z++) for (let x = p.x0; x <= p.x1; x++) r.push([x, z]); return r; };
  ok(tryWith(P), 'W' + W + ': with only the passage open and the rest of the cap still on, the climb gets out');
  ok(!tryWith(L => P(L).slice(1)) && !tryWith(L => P(L).slice(0, 1)), 'W' + W + ': with half of it still capped, it does not');
}

/* ---- the walk-through: open from the top, down, the climb, out ---- */
{
  const W = 3, { L, w, h, r, st, step } = setup(W);
  place(h, L.foot.x0 + 1.5, L.foot.z0 - 0.6, L.surface);              /* on the north lip */
  step(0.1);
  ok(S.dig(w, h, L.foot.x0 + 1, L.capY, L.foot.z0, {}) && capLeft(w, L) === 8, 'one real dig from the lip takes a block out of the cap');
  step(1 / 60);
  ok(capLeft(w, L) === 0 && st.crumbled === 8, 'and the rest of the old cap gives way');
  step(1 / 60);
  ok(r.facts.openingEverConfirmed && !r.facts.opened && r.view().obj === 'C05_H07', 'open, not yet in: ENTER THE OLD PASSAGE');
  place(h, L.foot.x0 + 1.5, L.foot.z0 + 1.5, L.surface);            /* over the hole: in */
  step(0.6);
  ok(r.facts.opened && r.step === 'DESCEND' && r.view().obj === 'C05_H03' && st.says.indexOf('C05_D02') >= 0 && !!st.snap,
     'in: the opening is done, "Yes. That\'s the one.", a checkpoint; FOLLOW THE OLD PASSAGE');
  step(2.5, () => { h.in.mx = 0; h.in.mz = 1; return !Shaft.atBottom(L, h); });
  h.in.mz = 0;
  step(0.1);
  ok(r.facts.bottomReached && r.step === 'RETURN' && h.inv === 0, 'at the bottom: REACH THE SURFACE, and the blocks set to 0 for the climb');
  ok(r.view().obj === 'C06_H03' && r.view().hint === 'C06_H04', 'REACH THE SURFACE · Use the ledges, double jump or build a way up.');
  const c = climber(h, route(L));
  place(h, L.anchor.x, L.anchor.z, L.floor);
  step(20, c.each);
  step(0.1);
  ok(r.step === 'DONE' && st.result && r.facts.done, 'up top with the opening clear: done');
  const m = r.m.climb;
  ok(m.jumps >= 6 && m.doubles === 0 && m.built === 0 && m.digs === 0 && m.stock === 0, 'the climb, counted: ' + m.jumps + ' jumps, no double, 0 built, 0 dug, started with 0');
  ok(Shaft.summary(r).length >= 2 && /Width 3/.test(Shaft.summary(r)[0]), 'and summed up for the result');
}

/* ---- A21, A36: a tunnel of your own into the shaft, the cap still on ---- */
{
  const W = 3, { L, w, h, r, step } = setup(W);
  /* a tunnel from the ground well off to the side, down into the chamber */
  for (let i = 0; i <= 11; i++) for (let y = 39 - i; y <= 40 - i; y++) S.setVoxel(w, L.chamber.x0 + 2, y, L.chamber.z0 - 10 + i, 0, true);
  for (let z = L.chamber.z0 - 10; z <= L.chamber.z0 + 2; z++) for (let y = 28; y <= 29; y++) S.setVoxel(w, L.chamber.x0 + 2, y, z, 0, true);
  place(h, L.chamber.x0 + 2.5, L.chamber.z0 + 1.5, L.floor);
  step(0.3);
  ok(r.facts.shaftReached && !Shaft.openNow(S, w, L) && r.step === 'OPEN', 'into the chamber by a tunnel of his own: the shaft reached, the opening not');
  const v = r.view();
  ok(v.obj === 'C05_H01' && v.hint === 'C05_H02' && v.mark === 'cap' && !r.facts.opened, 'the goal stays on the marked cap: no opening claimed');
  /* A38: now open it from below, from the ledge three under it, by a block that is not in the passage */
  const top = L.ledges[3];
  place(h, top.cells[0][0] + 0.5, top.cells[0][1] + 0.5, top.stand);
  step(0.1);
  const n = S.dig(w, h, L.foot.x0 + 1, L.capY, L.foot.z0 + 1, {});
  step(2 / 60);
  ok(n && capLeft(w, L) === 0 && r.facts.opened && r.step === 'DESCEND', 'reached first, opened second, from below: one block, the cap goes, the opening is done');
  ok(r.committed.filter(s => s === 'OPEN').length === 1, 'one commit for it');
}

/* ---- A38: no fixed dig button — a slam and shots take the cap too ---- */
{
  const W = 3, { L, w, h, r, st, step } = setup(W);
  place(h, L.foot.x0 + 1.5, L.foot.z0 + 1.5, L.surface);            /* standing on the cap */
  step(0.2);
  h.in.ax = 0; h.in.ay = -0.6; h.in.az = 0.8;
  h.ps = true;
  step(0.3);
  ok(capLeft(w, L) === 0 && st.crumbled > 0 && st.crumbled < 9, 'a slam on the cap breaks some of it (' + (9 - st.crumbled) + ' of 9) and the rest gives way');
  step(1.5);
  ok(r.facts.opened && r.committed.filter(s => s === 'OPEN').length === 1, 'he goes down with it: opened, once');
}
/* the natural way: stand on it and dig under your feet */
{
  const W = 3, { L, w, h, r, st, step } = setup(W);
  place(h, L.foot.x0 + 1.5, L.foot.z0 + 1.5, L.surface);
  step(0.2);
  ok(S.dig(w, h, L.foot.x0 + 1, L.capY, L.foot.z0 + 1, {}), 'one dig under his own feet');
  step(1.5);
  ok(capLeft(w, L) === 0 && st.crumbled === 8 && r.facts.opened && Shaft.inside(L, h), 'the cap goes, he falls in with it, the opening is done');
  ok(r.committed.filter(s => s === 'OPEN').length === 1 && st.says.filter(c => c === 'C05_D02').length === 1, 'once: one commit, one "Yes. That\'s the one."');
}
/* only the old cap gives way: a block someone put in it stays */
{
  const W = 3, { L, w, step } = setup(W);
  const b = [L.foot.x0 + 2, L.capY, L.foot.z0 + 2];
  S.setVoxel(w, b[0], b[1], b[2], S.BRICK, true);
  step(1 / 60);
  ok(capLeft(w, L) === 1 && S.voxAt(w, ...b) === S.BRICK && Shaft.openNow(S, w, L), 'the slab goes, the brick stays — and, out of the passage, it is in no one\'s way');
}
{
  const W = 3, { L, w, h, step } = setup(W);
  place(h, L.foot.x0 + 1.5, L.foot.z0 - 4.5, L.surface);
  step(0.2);
  const tx = L.foot.x0 + 1.5, ty = L.capY + 0.5, tz = L.foot.z0 + 0.5;
  const before = capLeft(w, L);
  step(3, () => {
    const dx = tx - h.x, dy = ty - (h.y + S.MUZZLE), dz = tz - h.z, l = Math.hypot(dx, dy, dz);
    h.in.ax = dx / l; h.in.ay = dy / l; h.in.az = dz / l; h.in.fire = true;
    return capLeft(w, L) === before;
  });
  h.in.fire = false;
  step(1 / 60);
  ok(before === 9 && capLeft(w, L) === 0, 'shots break into the cap too, and it goes');
}

/* ---- A37: the cap put back with your own blocks ---- */
{
  const W = 3, { L, w, h, r, step } = setup(W);
  place(h, L.foot.x0 + 1.5, L.foot.z0 - 0.6, L.surface);
  step(0.1);
  digCap(w, h, L);
  place(h, L.foot.x0 + 1.5, L.foot.z0 + 1.5, L.surface);
  step(0.6);
  ok(r.facts.opened, 'opened and in');
  /* on the way down, real builds from the top ledge: one out of the way, then one in the passage */
  const top = L.ledges[4];
  place(h, top.cells[0][0] + 0.5, top.cells[0][1] + 0.5, top.stand);
  step(0.2);
  const aside = [L.foot.x0 + 2, L.capY, L.foot.z0 + 1];
  let rej = S.build(w, h, 0, aside[0], aside[1], aside[2], 0, [aside], w.players, {});
  step(1 / 60);
  ok(rej.length === 0 && S.voxAt(w, ...aside) === S.BRICK && Shaft.openNow(S, w, L), 'a block built back where the cap was, off the way out: still open');
  const cell = [L.foot.x0, L.capY, L.foot.z0 + 1];
  rej = S.build(w, h, 0, cell[0], cell[1], cell[2], 0, [cell], w.players, {});
  step(1 / 60);
  ok(rej.length === 0 && S.voxAt(w, ...cell) === S.BRICK && !Shaft.openNow(S, w, L), 'one built into the passage: not clear, at once');
  ok(r.facts.openingEverConfirmed && r.facts.opened, 'it was open once — that stays a fact, and is not the same as open now');
  /* down, then out by the rim — the climb is fine, the opening is not */
  place(h, L.anchor.x, L.anchor.z, L.floor);
  step(0.2);
  ok(r.step === 'RETURN' && r.view().obj === 'C06_H08' && r.view().mark === 'blockers', 'the way back with the opening blocked: CLEAR THE EXIT OPENING, the block marked');
  place(h, L.foot.x0 - 1.5, L.foot.z0 - 1.5, L.surface);
  step(0.3);
  ok(r.step === 'RETURN' && !r.facts.done, 'up top, but no way out claimed while the opening is blocked');
  place(h, cell[0] - 0.5, cell[2] + 0.5, L.surface);                  /* on the west lip, next to it */
  step(0.1);
  ok(S.dig(w, h, cell[0], cell[1], cell[2], {}), 'dig it out again, from the lip');
  step(0.2);
  ok(r.step === 'DONE', 'the opening clear and Hanky up top: done');
}

/* ---- the checkpoint after the opening; and a restart before it ---- */
{
  const W = 2, { L, w, h, r, st, step, apply } = setup(W);
  place(h, L.foot.x0 + 1, L.foot.z0 - 0.6, L.surface);
  step(0.1);
  digCap(w, h, L);
  place(h, L.foot.x0 + 1, L.foot.z0 + 1, L.surface);
  step(0.6);
  ok(r.step === 'DESCEND' && st.snap, 'W2: opened, checkpoint taken');
  const snapVox = st.snap.vox;
  S.setVoxel(w, L.chamber.x0, 28, L.chamber.z0, S.BRICK, true);
  S.setVoxel(w, L.foot.x0, L.capY, L.foot.z0, S.BRICK, true);
  apply(r.dispatch({ type: 'ui', cmd: 'restart' }));
  ok(r.view().modal && r.view().modal.text === 'M00_H10', 'RESTART CHECKPOINT asks first, with its warning');
  apply(r.dispatch({ type: 'ui', cmd: 'yes' }));
  ok(Buffer.compare(Buffer.from(w.vox), Buffer.from(snapVox)) === 0 && Shaft.openNow(S, w, L), 'the ground as it was after the opening: what was built since is gone');
  ok(r.step === 'DESCEND' && r.facts.opened && r.epoch === 2, 'the facts and the step from the checkpoint, a new epoch');
  const stale = r.batch([{ type: 'now', epoch: 1, open: true, inside: true, bottom: true, surface: false }]);
  ok(stale.length === 0 && r.stale === 1 && !r.facts.bottomReached, 'an event from before the restore is dropped');
}
{
  const W = 4, { L, w, h, r, apply, step } = setup(W);
  S.setVoxel(w, L.foot.x0, L.capY, L.foot.z0, 0, true);
  step(0.1);
  apply(r.dispatch({ type: 'ui', cmd: 'restart' }));
  apply(r.dispatch({ type: 'ui', cmd: 'yes' }));
  ok(r.step === 'OPEN' && !r.facts.openingEverConfirmed && capLeft(w, L) === 16 && h.y === L.surface, 'W4: a restart before any opening is the arena as authored');
}

/* ---- the story world stays quiet ---- */
{
  const { w, step } = setup(3);
  step(30);
  ok(w.enemies.length === 0 && w.vents.length === 0 && w.items.length === 0 && w.wave === 0, 'thirty seconds: no wave, no vent, no heart');
}
