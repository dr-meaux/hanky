/* Chapter 04, "UPPER MANAGEMENT" (T11), in the real sim without a
   browser. The world side is C04.Stage, the same code the browser runs, and
   the presenter's events reach the runner as they do in c04play.js.

   What is checked: the ground is what it says it is (the shelf three up,
   the walk round to it, two floating platforms with a block of air before
   each, the terraces a step at a time, the top six over the shelf, B a
   square of old slab in it between four stubs, nothing buried, nobody
   about); the goal and the ▼ over B from the first frame, and what the
   reveal tells known from the start; R1 said in order with its labels,
   GOD shown first with C04_D01 and nothing optional from him before it;
   skipped at each of its lines, cut off by walking away, or never played,
   the recap at once and the label public, the goal still there (A19, A43);
   the way up done for real: a single jump does not make the shelf and a
   double jump does, the platforms a jump each, the walk round and the
   terraces with no jump and no blocks at all, STAIRS from ten blocks; the
   hints (none during the reveal; the double jump after 8 s with no
   progress, C04_H05 after 15, a jump that comes back down being no
   progress); B reached only when
   Hanky stands at it now, then GOD's two lines, once; "Upstairs." on the
   first platform, only after the reveal and only if its setup was really
   heard, and never with "Oh. That works too."; with the
   switches off no flyer, no H06/H07, nothing gated said (A44); with flyers
   on, two of them on the wide platform after a checkpoint, never in the
   air, beaten before B counts, a knockout a retry from the checkpoint with
   stale events ignored, and none at all when the top is reached another
   way first (A20); every C04 line has its place; progress opens chapter 04
   after chapter 03. */
'use strict';
const fs = require('fs'), path = require('path');
const S = require('../game/sim.js'), Story = require('../game/story.js'), C04 = require('../game/c04.js');
const Cues = require('../game/cues.js'), P = require('../game/presenter.js');
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const L = C04.L, H = C04.HANKY, T = C04.TREADY;
const R1 = Cues.sequences.R1;
const SLAB = 6, PILLAR = 7;            /* sim.js's numbers for old slab and worn stone */

function setup(opt) {
  opt = opt || {};
  const w = C04.build(S);
  const features = Object.assign({}, Story.FEATURES, opt.features || {});
  const r = new C04.Runner({ touch: !!opt.touch, features, receipts: new Set(opt.receipts || []) });
  const pres = new P.Presenter({ cues: Cues, features, dwell: (text, id) => Story.dwell(text, id) * (opt.dwellScale || 1) });
  if (opt.preplayed) pres.played.add('R1');
  const st = { seqs: [], completes: 0, lines: [], early: [], held: 0, restored: 0, events: [], spawns: 0 };
  /* the presenter's events, as c04play.js passes them on */
  const heard = evs => {
    for (const e of evs) {
      st.events.push(Object.assign({ t: r.t }, e));
      if (e.type === 'line') {
        st.lines.push(e.name);
        if (Cues.cues[e.name].who === 'GOD' && e.name !== 'C04_D01' && !r.facts.godPublic) st.early.push(e.name);
      }
      if (e.type === 'presented' && e.name === 'C04_D01') stage.apply(r.dispatch({ type: 'talk', what: 'presented', id: e.name }));
      else if (e.name === 'R1' && ['end', 'skipped', 'cancelled', 'rejected'].indexOf(e.type) >= 0) stage.apply(r.dispatch({ type: 'talk', what: e.type, name: e.name }));
    }
  };
  const stage = new C04.Stage(S, w, r, {
    seq: n => { st.seqs.push(n); pres.play(n, C04.talk(r, { name: n })); },
    say: c => pres.play(c, { once: false }),
    hush: () => pres.leave(),
    held: () => st.held++,
    restored: () => st.restored++,
    complete: () => st.completes++
  });
  const h = stage.setUp();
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
  const skip = () => { pres.skip(); heard(pres.tick(0)); };
  return { w, h, r, st, stage, pres, step, heard, skip };
}
const put = (p, x, z, y) => { p.x = x; p.z = z; p.y = y; p.vx = p.vy = p.vz = 0; };

/* Run to (x, z). jumpAt(h): one jump the first time it is true; dbl: the
   air jump 0.3 s after it; stuck: jump when no nearer for 0.3 s. Every
   jump press is counted. */
function mover(t) {
  const { h, step } = t;
  let jumps = 0, doubles = 0;
  const to = (x, z, o) => {
    o = o || {};
    let best = 1e9, still = 0, jt = -1, i = 0;
    const got = !step(o.secs || 20, () => {
      i++;
      const dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz);
      if (d < 0.3) return false;
      const speed = o.speed || 1;
      h.in.mx = speed * dx / d; h.in.mz = speed * dz / d;
      if (d < best - 0.05) { best = d; still = 0; } else still++;
      if (jt < 0 && ((o.jumpAt && o.jumpAt(h)) || (o.stuck && still > 18 && h.onGround))) { h.pj = true; jumps++; jt = i; }
      if (o.dbl && jt >= 0 && i === jt + 18) { h.pj = true; jumps++; doubles++; }
    });
    h.in.mx = h.in.mz = 0;
    step(0.3);
    return got;
  };
  return { to, get jumps() { return jumps; }, get doubles() { return doubles; } };
}
const until = (t, f, secs) => !t.step(secs || 30, () => !f());

/* ---- the ground ---- */
{
  const w = C04.build(S);
  const stand = (x, z) => S.topAt(w, x, z) + 1;
  const col = (b, f) => { for (let z = b.z0; z <= b.z1; z++) for (let x = b.x0; x <= b.x1; x++) if (!f(x, z)) return false; return true; };
  ok(stand(64, 45) === 40 && stand(64, 49) === 40 && stand(40, 40) === 40, 'the base: open ground at 40');
  ok(col(L.shelf, (x, z) => stand(x, z) === 43), 'the shelf: three up all along it, ' + (L.shelf.x1 - L.shelf.x0 + 1) + ' wide');
  ok([40, 41, 42].every(y => S.solidAt(w, 64, y, 50)) && !S.solidAt(w, 64, 43, 50), 'its face, three high');
  const slope = [];
  for (let x = 86; x >= 78; x--) slope.push(stand(x, 53));
  ok(slope.every((s, i) => i === 0 || s - slope[i - 1] <= 1) && slope[0] === 40 && slope[slope.length - 1] === 43, 'the walk round: up one at a time from the ground to the shelf (' + slope.join(' ') + ')');
  const [f1, f2] = L.platforms;
  ok(col(f1, (x, z) => S.voxAt(w, x, 44, z) === SLAB && [40, 41, 42, 43].every(y => !S.solidAt(w, x, y, z))), 'platform one: slab at 45, nothing under it');
  ok(col(f2, (x, z) => S.voxAt(w, x, 46, z) === SLAB && [40, 41, 42, 43, 44, 45].every(y => !S.solidAt(w, x, y, z))), 'platform two (the wide one, ' + (f2.x1 - f2.x0 + 1) + '×' + (f2.z1 - f2.z0 + 1) + '): slab at 47, nothing under it');
  const gapAir = (x0, x1, z0, z1) => { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) for (let y = 40; y < 52; y++) if (S.solidAt(w, x, y, z)) return false; return true; };
  ok(gapAir(50, 50, 50, 56) && gapAir(43, 49, 57, 57) && gapAir(51, 51, 58, 65), 'a block of air before each: shelf to one, one to two, two to the top');
  ok(stand(51, 53) - stand(49, 53) === -2 && stand(46, 58) - stand(46, 56) === 2 && stand(52, 60) - stand(50, 60) === 2, 'two up each time');
  const ter = [];
  for (let z = 57; z <= 69; z++) ter.push(stand(78, z));
  ok(ter.every((s, i) => i === 0 || Math.abs(s - ter[i - 1]) <= 1) && ter.indexOf(49) >= 0, 'the terraces: a step at a time from the shelf to the top (' + ter.join(' ') + ')');
  ok(col(L.top, (x, z) => stand(x, z) === 49 || L.stubs.some(([a, b]) => a === x && b === z)), 'the top: at 49, six over the shelf');
  ok(col(L.cap, (x, z) => S.voxAt(w, x, 48, z) === SLAB && S.solidAt(w, x, 47, z) && !S.solidAt(w, x, 49, z)), 'B: a 3×3 of old slab, flush, solid under it here');
  ok(L.stubs.every(([x, z]) => S.voxAt(w, x, 49, z) === PILLAR && S.voxAt(w, x, 50, z) === PILLAR && S.voxAt(w, x, 51, z) === SLAB && !S.solidAt(w, x, 52, z)), 'four stubs at its corners, two old-stone blocks and a pale cap');
  // A tank-height ray from each main approach must see the cap profile.
  const sight = (eye) => L.stubs.filter(([x,z]) => {
    const d = [x+0.5-eye[0], L.top.stand+2.5-eye[1], z+0.5-eye[2]], len = Math.hypot(...d);
    const hit = S.raycast(w, ...eye, ...d.map(n=>n/len), len+0.1);
    return hit && hit.x===x && hit.z===z && hit.y===L.top.stand+2;
  }).length;
  ok(sight([46.5,48.2,61.5])>=2 && sight([78.5,50.2,68.5])>=2,
     'the capped landmark is in direct tank-height sight from the wide platform and upper terrace');
  ok(L.marks.b[1]>L.top.stand+3 && !S.solidAt(w,64,Math.floor(L.marks.b[1]),73),
     'the original entrance marker is just over the new cap profile, in air');
  ok(!w.chests.length && !w.enemies.length && !w.shafts && !(w.vents && w.vents.length) && w.players.length === 0, 'nothing buried, nobody about, no vents');
}

/* ---- the start: the goal and B marked, the reveal known ---- */
{
  const t = setup();
  const v = t.r.view();
  ok(v.obj === 'C04_H02' && v.mark === 'b', 'from the first frame: REACH THE OLD ENTRANCE, and the ▼ over B');
  ok(t.r.facts.routeKnown && t.r.facts.surfaceMadeKnown && t.r.facts.godIdentityKnown && !t.r.facts.godPublic, 'what R1 tells is known before a word of it; shown, not yet');
  ok(t.r.at.base && t.r.at.ground && t.st.seqs[0] === 'R1' && t.pres.busy, 'Hanky at the base with Tready; R1 asked for');
  const tr = t.stage.tready;
  ok(tr && tr.untargetable && tr.protT === Infinity && Math.abs(tr.y - 40) < 0.01, 'Tready at the base, nobody\'s target');
  ok(t.r.facts.garySeparated && t.r.facts.garyStatus === 'separated' && !t.stage.S.getPlayer(t.w, C04.GARY), 'Gary is still away (chapter 03\'s ending)');
}

/* ---- R1 in full ---- */
{
  const t = setup();
  let pubAt = -1, i = 0;
  t.step(40, () => { i++; if (t.r.facts.godPublic && pubAt < 0) pubAt = t.st.lines.length; if (!t.pres.busy && i > 30) return false; });
  ok(JSON.stringify(t.st.lines) === JSON.stringify(R1), 'R1 in order: ' + t.st.lines.length + ' lines');
  const who = t.st.lines.map(id => Cues.cues[id].who);
  ok(who.slice(0, 7).every(w => w === 'TREADY' || w === 'NARRATOR') && who[7] === 'GOD' && who[9] === 'GOD', 'NARRATOR until "You\'re GOD?"; GOD from "Yes." (' + who.join(' ') + ')');
  ok(pubAt === R1.indexOf('C04_D01') + 1, 'the label public when "Yes." has been shown, not before (after line ' + pubAt + ')');
  ok(t.r.view().hint !== 'C04_H01' && !t.r.recapped, 'heard in full: no recap needed');
  ok(t.r.view().obj === 'C04_H02' && !t.st.early.length, 'the goal still up; nothing from GOD early');
}

/* ---- skipped at each line (A19, A43) ---- */
{
  const res = [];
  for (let k = 0; k < R1.length; k++) {
    const t = setup();
    t.step(30, () => t.st.lines.length <= k);
    const pubBefore = t.r.facts.godPublic, skipAt = t.r.t;
    t.skip();
    const v = t.r.view();
    t.step(3);
    console.log('INFO skip ' + (k+1) + '/' + R1.length + ': ' + R1[k] +
      ', t=' + skipAt.toFixed(2) + 's, public before=' + pubBefore +
      ', public after=' + t.r.facts.godPublic + ', recap=' + v.hint);
    res.push(pubBefore === (k > R1.indexOf('C04_D01')) && t.r.facts.godPublic && v.hint === 'C04_H01' && v.obj === 'C04_H02' && v.mark === 'b' &&
             t.st.lines.length === k + 1 && !t.st.early.length);
  }
  ok(res.every(Boolean), 'skip at each of the ' + R1.length + ' lines: at once the recap, the label public, the goal and ▼ still there, nothing more said (' + res.map(b => b ? 'ok' : 'X').join(' ') + ')');
}

/* ---- cut off by walking away; never played at all ---- */
{
  const t = setup();
  t.step(30, () => t.st.lines.length < 3);
  put(t.h, 64.5, 53.5, 43);                 /* up on the shelf: away from the base */
  t.step(0.2);
  const cut = t.st.events.find(e => e.name === 'R1' && e.type === 'cancelled');
  ok(cut && t.r.facts.godPublic && t.r.view().hint === 'C04_H01', 'walk off the base mid-reveal: R1 is cut off, the recap at once, the label public');
  t.step(6);
  ok(t.st.lines.length === 3 && !t.st.early.length, 'and nothing more of it is said');

  const u = setup({ preplayed: true });
  u.step(0.1);
  ok(u.st.events.some(e => e.name === 'R1' && e.type === 'rejected') && u.r.facts.godPublic && u.r.view().hint === 'C04_H01', 'R1 cannot be played: the recap and the label all the same');
}

/* ---- GOD on the way up: "Upstairs." on the first floating platform,
   only after the reveal and only if its setup was heard; "Oh. That works
   too." behind its switch; never both ---- */
{
  const said = t => t.st.lines.filter(id => id === 'C04_D03' || id === 'C04_D04');
  const go = (t, dbl) => {
    if (dbl) t.stage.apply(t.r.dispatch({ type: 'jump', n: 2 }));
    put(t.h, 64.5, 53.5, 43); t.step(0.5);
    put(t.h, 46.5, 53.5, 45); t.step(3);
  };
  const t = setup({ receipts: ['C01_N13'] });
  t.step(40, () => t.pres.busy);
  go(t, true);
  ok(t.r.facts.platformReached && JSON.stringify(said(t)) === '["C04_D04"]' && !t.st.early.length, 'up with a double jump, onto platform one, "The invention of upstairs." heard in this campaign: "Upstairs."');
  const n = setup({ receipts: ['C01_N13'] });
  n.step(30, () => n.st.lines.length < 2);
  put(n.h, 46.5, 53.5, 45); n.step(3);
  ok(n.r.facts.godPublic && !said(n).length, 'on a platform while the reveal is still being said: cut off, the recap, and no "Upstairs."');
  put(n.h, 46.5, 61.5, 47); n.step(1); put(n.h, 46.5, 53.5, 45); n.step(3);
  ok(!said(n).length, 'nor later: it is for the first platform only');
  const u = setup();
  u.skip(); go(u, true);
  ok(!said(u).length, 'never heard the setup: no callback');
  const x = setup({ receipts: ['C01_N13'], features: { extra_reactions: true } });
  x.skip(); go(x, false);
  ok(JSON.stringify(said(x)) === '["C04_D03"]', 'extra_reactions on, up without a double jump: "Oh. That works too.", and then no "Upstairs."');
  const y = setup({ receipts: ['C01_N13'], features: { extra_reactions: true } });
  y.skip(); go(y, true);
  ok(JSON.stringify(said(y)) === '["C04_D04"]', 'extra_reactions on, up with the double jump: only "Upstairs."');
  const z = setup({ receipts: ['C01_N13'] });
  z.skip(); go(z, false);
  ok(JSON.stringify(said(z)) === '["C04_D04"]', 'extra_reactions off, up without a double jump: "Upstairs." all the same');
}

/* ---- the way up, for real: the platforms ---- */
{
  const t = setup(), m = mover(t);
  t.step(40, () => t.pres.busy);             /* the reveal heard in full, at the base */
  ok(m.to(64.5, 49.5, { secs: 3 }) && t.r.at.ground, 'to the foot of the shelf');
  let top = 0;
  t.h.pj = true;
  t.step(1.2, () => { t.h.in.mx = 0; t.h.in.mz = 1; top = Math.max(top, t.h.y); });
  t.h.in.mz = 0; t.step(0.3);
  ok(!t.r.at.up && top < 43 && t.h.y < 41, 'one jump does not make it (up to ' + top.toFixed(2) + ')');
  ok(m.to(64.5, 52.5, { secs: 4, jumpAt: h => h.onGround, dbl: true }) && t.r.at.up && Math.abs(t.h.y - 43) < 0.01, 'a double jump does: up on the shelf');
  ok(t.r.facts.doubleJumpSeen && t.r.facts.climbed && t.r.view().hint === '', 'the double jump seen; up, the jump hint gone');
  ok(m.to(55.5, 53.5) && m.to(46.5, 53.5, { jumpAt: h => h.x < 51.5 }) && t.r.at.platforms && Math.abs(t.h.y - 45) < 0.01, 'a running jump onto platform one');
  ok(m.to(46.5, 56.3) && m.to(46.5, 61.5, { jumpAt: h => h.z > 56.5 }) && t.r.at.wide, 'and one onto the wide one');
  ok(m.to(50.3, 61.5) && m.to(55.5, 61.5, { jumpAt: h => h.x > 50.5 }) && t.r.at.top && t.r.step === 'ROUTE', 'and one up to the top: not at B yet, so not done');
  ok(t.r.facts.route === 'platforms' && !t.w.enemies.length, 'by the platforms; with flyers off, nothing came');
  ok(m.to(64.5, 71) && t.r.at.b && t.r.step === 'DONE' && t.st.completes === 1, 'at B: done, once');
  ok(t.r.facts.bReached && t.r.facts.chapterComplete && t.r.facts.godPublic, 'B reached, the chapter complete, GOD public');
  ok(m.jumps === 5 && m.doubles === 1, 'after the failed one, five jump presses: the double, three singles (' + m.jumps + ')');
  t.step(12, () => t.pres.busy);
  const resp = t.st.lines.filter(id => /^C04_D0[56]$/.test(id));
  ok(JSON.stringify(resp) === '["C04_D05","C04_D06"]', 'then GOD: "There was an opening here." "I should have looked underneath."');
  m.to(64.5, 66); m.to(64.5, 71);
  t.step(3);
  ok(t.st.completes === 1 && t.st.lines.filter(id => id === 'C04_D05').length === 1, 'back to B again: nothing more');
  const v = t.r.view();
  ok(v.obj === '' && v.mark === '' && !v.buttons.length && !v.modal, 'done: the card clears for the result');
}

/* ---- the walk round, the terraces: no jump, no blocks ---- */
{
  const t = setup(), m = mover(t);
  t.h.inv = 0;
  t.step(0.1);
  for (const [x, z] of [[84.5, 42.5], [84.5, 53.5], [77.5, 53.5], [78.5, 58.5], [78.5, 68.5], [72.5, 68.5], [64.5, 71]]) m.to(x, z);
  ok(t.r.step === 'DONE' && t.r.facts.route === 'terraces' && m.jumps === 0 && t.h.inv === 0, 'round by the slope and up the terraces to B: no jump, no block (' + m.jumps + ' jumps)');
  ok(!t.r.facts.doubleJumpSeen && t.r.facts.climbed, 'climbed, without a double jump');
  ok(!t.st.lines.includes('C04_D03'), '"Oh. That works too." is extra_reactions, off: not said');
}

/* ---- 4.2 trial: immediate sprint and a slow-reader/low-stick route ---- */
{
  const t=setup(), m=mover(t);
  // No wait for R1, no pose injection. Depart from the actual spawn.
  ok(m.to(64.5,49.5,{secs:4}) && m.to(64.5,52.5,{secs:4,jumpAt:h=>h.onGround,dbl:true}) && !t.r.at.base &&
     t.st.events.some(e=>e.name==='R1'&&e.type==='cancelled') && t.r.facts.godPublic &&
     t.r.view().hint==='C04_H01', 'immediate sprint: leaving the base cancels R1, shows the honest recap, and does not stop movement');
  const cancel=t.st.events.find(e=>e.name==='R1'&&e.type==='cancelled'), firstGod=t.st.events.find(e=>e.type==='line'&&Cues.cues[e.name]?.who==='GOD');
  ok(!firstGod && !t.st.early.length && t.r.view().mark==='b', 'sprint cancellation: no GOD speaker flash before the intentional recap, B still marked');
  ok(m.to(55.5,53.5) && m.to(46.5,53.5,{jumpAt:h=>h.x<51.5}) &&
     m.to(46.5,56.3) && m.to(46.5,61.5,{jumpAt:h=>h.z>56.5}) &&
     m.to(50.3,61.5) && m.to(55.5,61.5,{jumpAt:h=>h.x>50.5}) &&
     m.to(64.5,71) && t.r.step==='DONE' && t.st.completes===1,
     'immediate sprint: fast platform route completes without waiting for dialogue or any flyers');
  ok(m.jumps===5 && t.r.facts.route==='platforms' && !t.w.enemies.length && t.r.facts.garySeparated,
     'fast route: five jump presses, Gary remains separated, optional encounter off');
  console.log('INFO sprint: cancellation at '+(cancel ? cancel.t.toFixed(2) : 'not observed')+'s; physical B reached at '+t.r.t.toFixed(2)+'s, scripted inputs, no camera timing');
  t.skip(); t.step(1);
  ok(t.r.facts.chapterComplete && t.r.facts.godPublic && !t.st.early.length, 'skip the entrance lines too: same final facts');
}
{
  // Deliberately lengthen only the test presenter's reading time; this is
  // a stress test of ordering, not a production dwell or device claim.
  const t=setup({touch:true,dwellScale:1.75}), m=mover(t);
  t.h.inv=0;
  let earlyRecap=false;
  t.step(60,()=>{ if(t.pres.playing==='R1' && t.r.view().hint==='C04_H01')earlyRecap=true;return t.pres.busy; });
  const first=t.st.events.find(e=>e.type==='line'&&Cues.cues[e.name]?.who==='GOD');
  const shown=t.st.events.find(e=>e.type==='presented'&&e.name==='C04_D01');
  ok(t.st.lines.join()===R1.join() && first?.name==='C04_D01' && shown && !earlyRecap &&
     t.r.facts.godPublic && !t.r.recapped && !t.st.early.length,
     'slow-reader stress: all ten R1 cues in order, first GOD label at Yes, no premature recap');
  const start=t.r.t;
  let walk=true;
  for(const [x,z] of [[84.5,42.5],[84.5,53.5],[77.5,53.5],[78.5,58.5],[78.5,68.5],[72.5,68.5],[64.5,71]])
    walk=m.to(x,z,{speed:0.55,secs:30})&&walk;
  ok(walk && t.r.step==='DONE' && t.r.facts.route==='terraces' && m.jumps===0 && t.h.inv===0 && !t.w.enemies.length,
     'low-stick route: no precision jumping, building stock or mandatory enemies required');
  console.log('INFO slower read: first GOD line at '+(first ? first.t.toFixed(2) : 'not observed')+'s, delivered at '+(shown ? shown.t.toFixed(2) : 'not observed')+'s; walking at 55% input took '+(t.r.t-start).toFixed(2)+' simulated s, not a human/touch/camera result');
}
{
  const t=setup();
  const recap=Cues.cues.C04_H01.text;
  ok(recap.includes('GOD made the surface.') && recap.includes("He doesn't know who made the rest.") && recap.includes('old entrance is higher up.'),
     'recap preserves the identity, the limit of his creation and the still-unknown origin, plus the route');
  ok(C04.RECAP>=Story.dwell(recap), 'the longer recap has at least its normal reading-time budget without freezing movement');
  t.skip();
  t.step(C04.RECAP-0.25);
  ok(t.r.view().hint==='C04_H01', 'after skip the whole recap is still available almost to the end of its budget');
  t.step(0.5);
  ok(t.r.view().hint!=='C04_H01' && t.r.view().obj==='C04_H02', 'then the recap yields to the usual climb hint while the objective stays');
  ok(!t.w.enemies.length && t.r.facts.garySeparated,'skip cannot invent Gary reunion or combat');
}

/* ---- STAIRS from ten blocks ---- */
{
  const t = setup(), m = mover(t);
  t.skip();
  m.to(64.5, 46.5);
  t.h.yaw = 0;
  const a = S.anchorOf(t.h, 1), cells = S.plan(t.w, 3, a[0], a[1], a[2], 1, t.w.players);
  const rej = S.build(t.w, t.h, 3, a[0], a[1], a[2], 1, cells, t.w.players, { now: 100 });
  t.stage.apply(t.r.dispatch({ type: 'build', ok: !rej.length, piece: 'stairs' }));
  ok(cells.length === 9 && !rej.length && t.h.inv === L.stock - 9, 'STAIRS in front of the shelf: nine blocks, from ' + L.stock);
  ok(m.to(64.5, 52.5) && t.r.at.up && m.jumps === 0 && !t.r.facts.doubleJumpSeen, 'walked up them onto the shelf, no jump');
}

/* ---- the hints ---- */
{
  const t = setup(), u = setup({ touch: true });
  const hints = new Set();
  until(t, () => { hints.add(t.r.view().hint); return t.r.facts.godPublic; });
  ok(hints.size === 1 && hints.has('') && t.r.stuckT < 0.1, 'no hint while the reveal is said, up to GOD\'s "Yes."');
  t.step(C04.JUMP_HINT - 0.5);
  ok(t.r.view().hint === '', (C04.JUMP_HINT - 0.5) + ' s after it, still on the ground: still none');
  t.step(1);
  ok(t.r.view().hint === 'C04_H03', C04.JUMP_HINT + ' s with no progress: "Space · Press again in the air"');
  until(u, () => u.r.facts.godPublic); u.step(C04.JUMP_HINT + 0.5);
  ok(u.r.view().hint === 'C04_H04', 'on a phone: "Tap JUMP again in the air."');
  let jumps = 0;
  t.step(C04.STUCK - C04.JUMP_HINT, () => { if (t.h.onGround && t.r.stuckT % 1 < S.TICK) { t.h.pj = true; jumps++; } });
  ok(jumps >= 5 && t.r.view().hint === 'C04_H05', 'single jumps that come back down are no progress: at ' + C04.STUCK + ' s, "Try STAIRS or FLOOR, or find another route." (' + jumps + ' jumps)');
  put(t.h, 64.5, 53.5, 43); t.step(0.3);
  ok(t.r.view().hint === '' && t.r.stuckT === 0, 'up: no hint');
  put(t.h, 64.5, 46.5, 40); t.step(1);
  ok(t.r.view().hint === '' && t.r.stuckT > 0.5, 'back down: the count starts again');
  const s = setup();
  s.step(0.1);
  s.stage.apply(s.r.dispatch({ type: 'build', ok: false, reason: 'material' }));
  ok(s.r.view().hint === 'M01_H05', 'a build note stands in for the hint: "Not enough blocks. Dig for more."');
  s.skip();
  ok(s.r.view().hint === 'C04_H01', 'the recap replaces it');
  s.stage.apply(s.r.dispatch({ type: 'build', ok: false, reason: 'obstructed' }));
  ok(s.r.view().hint === 'C04_H01', 'and a note does not replace the recap');
}

/* ---- A44: every optional switch off ---- */
{
  const t = setup(), m = mover(t);
  ok(Object.keys(Cues.defaults).filter(k => k !== 'rebellion').every(k => !Story.FEATURES[k]), 'the package\'s switches are all off (chapter 01\'s slam branch aside)');
  let enemies = 0, obj = new Set();
  const watch = () => { enemies = Math.max(enemies, t.w.enemies.length); obj.add(t.r.view().obj); };
  t.step(2, watch);
  put(t.h, 46.5, 61.5, 47.2); t.step(1, watch);
  ok(t.r.at.wide && !t.w.enemies.length && t.r.enc.state === 'IDLE', 'standing on the wide platform: no flyers');
  put(t.h, 64.5, 71.5, 49); t.step(14, watch);
  const gated = t.st.lines.filter(id => Cues.cues[id].gate);
  ok(t.r.step === 'DONE' && !enemies && !obj.has('C04_H06') && !obj.has('C04_H07') && !gated.length, 'the chapter done with nothing spawned, no H06/H07, nothing gated said');
}

/* ---- A20: flyers on ---- */
{
  const F = { flyers: true };
  /* (a) the wide platform, after a checkpoint; beaten before B counts */
  const t = setup({ features: F });
  t.skip();
  put(t.h, 46.5, 61.5, 49.5);                 /* over it, falling */
  t.step(1 / 60);
  ok(!t.h.onGround && t.r.enc.state === 'IDLE' && !t.w.enemies.length, 'in the air over the wide platform: nothing yet');
  t.step(1, () => t.r.enc.state === 'IDLE');
  t.step(0.1);
  const fl = t.w.enemies.filter(e => e.kind === 'flyer');
  ok(t.r.at.wide && t.r.enc.state === 'ACTIVE' && fl.length === 2 && t.stage.snap && t.r.facts.flyersStarted, 'feet down on it: a checkpoint, then two flyers');
  ok(t.r.view().obj === 'C04_H06' && t.r.view().left === 2 && !t.r.view().mark, 'CLEAR THE PLATFORM, 2 left, no ▼ meanwhile');
  put(t.h, 64.5, 71.5, 49); t.step(0.3);
  ok(t.r.at.b && t.r.step === 'ROUTE' && !t.st.completes, 'at B with them still about: not done');
  S.killEnemy(t.w, fl[0], H); t.step(0.1);
  ok(t.r.view().left === 1, 'one beaten: 1 left');
  S.killEnemy(t.w, fl[1], H); t.step(0.1);
  ok(t.r.enc.state === 'CLEARED' && t.r.facts.flyersCleared && t.r.step === 'DONE' && t.st.completes === 1, 'both beaten, standing at B: done');

  /* (b) cleared before B: REACH THE OLD ENTRANCE again (C04_H07) */
  const c = setup({ features: F });
  c.skip();
  put(c.h, 46.5, 61.5, 47.2); c.step(0.5);
  for (const e of c.w.enemies.slice()) S.killEnemy(c.w, e, H);
  c.step(0.1);
  ok(c.r.enc.state === 'CLEARED' && c.r.view().obj === 'C04_H07' && c.r.view().mark === 'b', 'beaten on the platform: C04_H07, and the ▼ again');

  /* (c) knocked out: a retry from the checkpoint */
  const k = setup({ features: F });
  k.skip();
  put(k.h, 46.5, 61.5, 47.2); k.step(0.5);
  const first = k.w.enemies.map(e => e.id);
  k.h.inv = 3; k.h.protT = 0;
  S.setVoxel(k.w, 45, 47, 63, S.BRICK, true);
  S.hurt(k.w, k.h, 999, 0, k.h.x, k.h.y, k.h.z, 'flyer'); k.step(0.1);
  ok(k.r.failed && k.r.view().modal && k.r.view().modal.title === 'M00_H11' && k.st.held === 1 && k.h.downT === Infinity, 'knocked out: KNOCKED OUT, RETRY, held down');
  const ep = k.r.epoch;
  k.stage.apply(k.r.dispatch({ type: 'ui', cmd: 'retry' }));
  ok(k.st.restored === 1 && k.r.epoch === ep + 1 && !k.r.failed && !k.r.facts.flyersStarted && !S.solidAt(k.w, 45, 47, 63) && k.h.inv === 10 && k.h.hp === S.HP_MAX,
     'RETRY: the checkpoint back as one (the ground, the blocks, health), a new epoch');
  k.step(0.5);
  const again = k.w.enemies.map(e => e.id);
  ok(k.r.enc.state === 'ACTIVE' && again.length === 2 && again.every(id => first.indexOf(id) < 0), 'standing there again: two new flyers');
  const stale = k.r.stale;
  k.stage.apply(k.r.batch([{ type: 'resolved', id: again[0], epoch: ep }]));
  ok(k.r.stale === stale + 1 && k.r.enc.resolved.length === 0, 'an event from before the retry is ignored');

  /* (d) the top reached another way first: they never come */
  const b = setup({ features: F }), m = mover(b);
  b.skip();
  for (const [x, z] of [[84.5, 42.5], [84.5, 53.5], [77.5, 53.5], [78.5, 58.5], [78.5, 68.5], [72.5, 68.5]]) m.to(x, z);
  ok(b.r.at.top && b.r.enc.state === 'BYPASSED' && b.r.facts.flyersBypassed, 'up by the terraces first: bypassed');
  put(b.h, 46.5, 61.5, 47.2); b.step(1);
  ok(b.r.at.wide && !b.w.enemies.length, 'then onto the wide platform: no late flyers');
  put(b.h, 64.5, 71.5, 49); b.step(0.3);
  ok(b.r.step === 'DONE' && b.st.completes === 1, 'and B is done as usual');
}

/* ---- every C04 line has its place ---- */
{
  const src = ['game/c04.js', 'game/c04play.js'].map(f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n');
  const ids = Object.keys(Cues.cues).filter(id => /^C04_/.test(id));
  const bySeq = new Set();
  for (const name of ['R1', 'responsibility']) { ok(src.indexOf("'" + name + "'") >= 0, 'sequence ' + name + ' is asked for'); for (const id of Cues.sequences[name]) bySeq.add(id); }
  const loose = ids.filter(id => !bySeq.has(id) && src.indexOf("'" + id + "'") < 0);
  ok(!loose.length, 'all ' + ids.length + ' C04 cues are bound (' + bySeq.size + ' through sequences)' + (loose.length ? ': missing ' + loose.join(' ') : ''));
  const gated = ids.filter(id => Cues.cues[id].gate);
  ok(JSON.stringify(gated) === '["C04_D03","C04_H06","C04_H07"]', 'gated: ' + gated.join(' '));
}

/* ---- progress ---- */
{
  const mem = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
  const p = new Story.Progress(mem());
  ok(p.installed('C04') && !p.unlocked('C04'), 'chapter 04 is installed, and shut at first');
  for (const c of ['C01', 'C02']) p.complete(c);
  ok(!p.unlocked('C04') && p.offer().next.id === 'C03', 'chapters 01 and 02 done: still shut');
  p.complete('C03');
  ok(p.unlocked('C04') && p.offer().next.id === 'C04' && p.offer().open.length === 4, 'chapter 03 done: chapter 04 is next');
  p.complete('C04');
  ok(p.unlocked('C05') && p.offer().next.id === 'C05' && p.offer().open.length === 5, 'chapter 04 done: chapter 05 is next');
  ok(Story.CHAPTERS[3].id === 'C04' && Story.CHAPTERS[3].title() === 'UPPER MANAGEMENT', 'its name in the chapter row: 04 UPPER MANAGEMENT');
}
