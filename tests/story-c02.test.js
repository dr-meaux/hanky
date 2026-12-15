/* Chapter 02, "THE KING OF SOMEWHERE" (T09), in the real sim without a
   browser. The world side is C02.Stage, the same code the browser runs.

   What is checked: a chest can carry fixed loot and gives it every time,
   with the chest's id in the story log; the camp is what it says it is
   (the knoll, the ditch, the open back, one marked chest two down); the
   chest is dug up and opened for real and only that chest counts, once,
   with the gun really in hand (A16); special ammo runs out to the
   pea-shooter, said, and it still shoots (A16); START ATTACK once, a
   checkpoint, exactly four walkers from the far side, held a while by the
   ditch; a knockout is a retry back to preparing with the camp and the
   loadout as they stood, also in the step of the last kill; the clear sets
   the plan's facts there and then, brings Tready back crowned and asks for
   N04, K2, K3 in that order; the stairs joke only once per campaign; with
   every optional feature off nothing of 2b is shown (A44); progress opens
   chapter 02 after chapter 01. */
'use strict';
const S = require('../game/sim.js'), Story = require('../game/story.js'), C02 = require('../game/c02.js');
const Cues = require('../game/cues.js'), P = require('../game/presenter.js');
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const L = C02.L, H = C02.HANKY, G = C02.GARY, T = C02.TREADY;

function setup(opt) {
  opt = opt || {};
  const w = C02.build(S);
  const r = new C02.Runner({ receipts: opt.receipts });
  const pres = new P.Presenter({ cues: Cues, features: Story.FEATURES, dwell: Story.dwell });
  const st = { seqs: [], says: [], puffs: [], completes: 0, restored: 0, gold: 0 };
  const stage = new C02.Stage(S, w, r, {
    seq: n => { st.seqs.push(n); pres.play(n, C02.talk(r, { name: n })); },
    say: c => { st.says.push(c); pres.play(c, { once: false }); },
    hush: () => pres.leave(),
    puff: (p, gold) => { st.puffs.push(p.id); if (gold) st.gold++; },
    restored: () => { st.restored++; pres.leave(); },
    complete: () => st.completes++
  });
  const h = stage.setUp();
  h.protT = 0;
  stage.apply(r.start());
  const step = (secs, each) => {
    for (let i = 0; i < Math.max(1, Math.round(secs * 60)); i++) {
      if (each && each() === false) break;
      S.step(w, S.TICK);
      stage.step();
      stage.apply(r.tick(S.TICK, { quiet: !pres.busy && !pres.optional }));
      pres.tick(S.TICK);
      w.fx.length = 0; w.edits.length = 0;
    }
  };
  const ui = cmd => stage.apply(r.dispatch({ type: 'ui', cmd }));
  return { w, h, r, st, stage, pres, step, ui };
}
const put = (p, x, z, y) => { p.x = x; p.z = z; p.y = y; p.vx = p.vy = p.vz = 0; };

/* dig the two blocks over the chest from beside it, and step down onto it */
function openTheChest(t) {
  const { w, h, step } = t, c = L.chest;
  put(h, c.x + 0.5, c.z - 1.5, L.knoll.top); step(0.05);
  const d1 = S.dig(w, h, c.x, c.y + 2, c.z, {}), d2 = S.dig(w, h, c.x, c.y + 1, c.z, {});
  step(1.5, () => { const dz = c.z + 0.5 - h.z; h.in.mx = 0; h.in.mz = Math.abs(dz) > 0.05 ? Math.sign(dz) : 0; return !t.r.facts.chestOpened; });
  h.in.mx = h.in.mz = 0;
  return d1 && d2;
}
const aimAt = (h, e) => {
  const dx = e.x - h.x, dy = (e.y + 0.7) - (h.y + S.MUZZLE), dz = e.z - h.z, l = Math.hypot(dx, dy, dz);
  h.in.ax = dx / l; h.in.ay = dy / l; h.in.az = dz / l;
};

/* ---- the sim: a chest with something in it ---- */
{
  const w = S.createWorld({ mode: 'free', seed: 7 });
  const p = S.addPlayer(w, { id: 1, name: 'A', color: 'red' });
  w.log = [];
  const rnd = Math.random;
  let gave = [];
  try {
    for (const roll of [0, 0.3, 0.6, 0.99]) {
      Math.random = () => roll;
      S.setVoxel(w, 10, 30, 10, S.CHEST, false);
      w.chests.push({ id: 'X', x: 10, y: 30, z: 10, item: 'scatter' });
      p.gun = ''; p.ammo = 0;
      S.openChest(w, p, 10, 30, 10);
      gave.push(p.gun + ':' + p.ammo);
    }
  } finally { Math.random = rnd; }
  ok(gave.every(g => g === 'scatter:22'), 'a chest with an item gives exactly it, whatever the dice say (' + gave.join(' ') + ')');
  ok(w.log.filter(e => e[0] === 'loot').every(e => e[1] === 1 && e[2] === 'X' && e[3] === S.GUNS.indexOf('scatter')), 'the story log has who opened it, its id, and what came out');
  ok(!w.chests.some(c => c.id === 'X' || (c.x === 10 && c.y === 30 && c.z === 10)) && S.voxAt(w, 10, 30, 10) === S.AIR, 'opened: gone from the ground and from the list');
  S.setVoxel(w, 11, 30, 10, S.CHEST, false);
  w.chests.push({ id: 'Y', x: 11, y: 30, z: 10, item: 'crown' });
  S.openChest(w, p, 11, 30, 10);
  ok(p.skin === 'crown' && w.log[w.log.length - 1][3] === S.GUNS.length + S.SKINS.indexOf('crown'), 'a skin by name works too');
  /* a chest with nothing named in it is the old chest: random */
  let guns = 0, skins = 0;
  for (let i = 0; i < 200; i++) {
    S.setVoxel(w, 12, 30, 10, S.CHEST, false); w.chests.push({ x: 12, y: 30, z: 10 });
    p.gun = ''; S.openChest(w, p, 12, 30, 10);
    if (p.gun) guns++; else skins++;
  }
  ok(guns > 70 && skins > 40, 'an ordinary chest is still a roll of the dice (' + guns + ' guns, ' + skins + ' skins)');
  ok(w.log.filter(e => e[0] === 'loot' && e[2] === 0).length === 200, 'and it says so: no id');
  /* the special ammo runs out: back to the pea-shooter, in the log */
  p.gun = 'scatter'; p.ammo = 1; p.fireCd = 0; w.log.length = 0;
  S.shoot(w, p);
  ok(p.gun === '' && w.log.some(e => e[0] === 'empty' && e[1] === 1), 'the last shell: the pea-shooter, and an "empty" in the log');
  const n = w.bullets.length; p.fireCd = 0; S.shoot(w, p);
  ok(w.bullets.length === n + 1 && w.bullets[w.bullets.length - 1].g === '', 'and the pea-shooter fires');
  /* a world without a story log is not touched by any of it */
  const w2 = S.createWorld({ mode: 'coop', seed: 7 });
  const q = S.addPlayer(w2, { id: 1, name: 'B', color: 'red' });
  const c = w2.chests[0];
  S.openChest(w2, q, c.x, c.y, c.z);
  ok(w2.log === null && (q.gun || q.skin), 'WAVES: chests as they always were, no story log');
}

/* ---- the camp ---- */
{
  const { w, h, stage } = setup();
  const g = stage.gary, t = stage.tready;
  ok(w.mode === 'story' && Array.isArray(w.log) && w.shafts === null && w.heartT === Infinity, 'a story world: its own mode and log, nothing under it, no hearts from the sky');
  ok(w.chests.length === 1 && w.chests[0].id === L.chest.id && w.chests[0].item === 'scatter', 'one chest, the designated one, with the scattergun in it');
  ok(w.enemies.length === 0 && w.items.length === 0, 'no moles, no enemies, nothing lying about');
  const c = L.chest;
  ok(S.voxAt(w, c.x, c.y, c.z) === S.CHEST && S.voxAt(w, c.x, c.y + 1, c.z) === 2 && S.voxAt(w, c.x, c.y + 2, c.z) === 2 && S.voxAt(w, c.x, c.y + 3, c.z) === S.AIR,
     'the chest is two down, under loose dirt');
  let patch = 0;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (S.voxAt(w, c.x + dx, c.y + 2, c.z + dz) === 2) patch++;
  ok(patch === 9 && S.voxAt(w, c.x + 2, c.y + 2, c.z) === 1, 'a 3×3 patch of dirt on the grass marks it');
  ok(h.y === 40 && g.y === 42 && t.y === 42, 'Hanky on the open ground; Tready and Gary up on the knoll, two higher');
  ok(t.color === 'blue' && !t.skin && t.untargetable && g.untargetable && t.protT === Infinity, 'Tready is blue, no crown yet; neither can be hurt or targeted');
  ok(S.topAt(w, 64, 49) + 1 === 41 && S.topAt(w, 64, 52) + 1 === 42 && S.topAt(w, 64, 68) + 1 === 40, 'a step of one up the back of the knoll; the front drops two');
  ok(S.topAt(w, 64, 73) + 1 === 37 && S.topAt(w, 64, 71) + 1 === 40 && S.topAt(w, 64, 75) + 1 === 40, 'the ditch in front: three deep, three wide');
  ok(L.spawns.every(([x, z]) => S.topAt(w, Math.floor(x), Math.floor(z)) + 1 === 40 && z > 100), 'they start on the open ground, far side');
  let open = true;
  for (let z = 30; z <= 49; z++) for (let x = 58; x <= 70; x++) if (S.topAt(w, x, z) + 1 > 41) open = false;
  ok(open, 'behind the camp the ground is open: a way out without a wall');
  ok(Buffer.compare(Buffer.from(w.vox), Buffer.from(C02.build(S).vox)) === 0, 'the same camp every time');
}

/* ---- the chest, for real (A16) ---- */
{
  const t = setup();
  const { w, h, r, st, step } = t;
  ok(st.seqs[0] === 'K1' && r.view().obj === 'C02_H01' && r.view().mark === 'chest', 'the plan (K1) and DIG UP THE CHEST from the first frame, with the chest marked');
  ok(r.view().hint === 'C01_H14' && new C02.Runner({ touch: true }).view().hint === 'C01_H15', 'the dig hint for the hands in use');
  ok(!r.view().buttons.some(b => b.id === 'attack'), 'no START ATTACK before the chest');
  /* walk up into the camp */
  step(3, () => { h.in.mz = 1; return h.z < 55; });
  h.in.mz = 0;
  ok(r.inCamp && h.y === 42, 'walked up the back of the knoll into the camp');
  /* a wrong chest: another one, with no id, and one with another id */
  S.setVoxel(w, 70, 41, 60, S.CHEST, true); w.chests.push({ x: 70, y: 41, z: 60 });
  put(h, 70.5, 60.5, 42); step(0.2);
  ok(!r.facts.chestOpened && r.step === 'CHEST', 'any other chest is just a chest: nothing counts');
  r.dispatch({ type: 'loot', chest: 'C09_CHEST', item: 'scatter', held: true });
  ok(!r.facts.chestOpened, 'nor one with another id');
  h.gun = ''; h.ammo = 0;
  ok(openTheChest(t), 'the two blocks over it are dug, in reach');
  ok(r.facts.chestOpened && r.facts.weaponGranted && h.gun === 'scatter' && h.ammo === 22, 'stepped onto it: open, and the scattergun with 22 shells really in hand');
  ok(r.step === 'PREPARE' && r.view().obj === 'C02_H04' && r.view().hint === 'C02_H02', 'PREPARE YOUR DEFENCE; for now, SPECIAL AMMO IS LIMITED');
  ok(st.seqs.indexOf('W1') > 0, 'the narrator gets W1 (optional; it may be dropped)');
  const before = JSON.stringify(r.facts);
  r.dispatch({ type: 'loot', chest: L.chest.id, item: 'scatter', held: true });
  ok(JSON.stringify(r.facts) === before && r.step === 'PREPARE', 'the same chest twice: counted once');
  step(4);
  ok(r.view().hint === 'C02_H05', 'then: Leave yourself a way out.');
  ok(r.view().buttons.some(b => b.id === 'attack' && b.cue === 'C02_H06' && b.primary), 'START ATTACK, the primary button');
  step(12);
  ok(st.seqs.indexOf('chest_question') > 0 && t.pres.heard.has('C02_G02') && t.pres.heard.has('C02_N03'), '"Who buried that?" — "I don\'t know." once it is quiet, in the camp');
  /* the special ammo, spent: STANDARD WEAPON READY, and it still shoots */
  h.ammo = 1; h.fireCd = 0;
  step(0.3, () => { h.in.ax = 0; h.in.ay = 0; h.in.az = 1; h.in.fire = true; });
  h.in.fire = false;
  ok(h.gun === '' && r.facts.specialSpent && r.view().hint === 'C02_H03', 'the last shell: STANDARD WEAPON READY');
  const n = w.bullets.length; h.fireCd = 0;
  step(1 / 60, () => { h.in.fire = true; });
  h.in.fire = false;
  ok(w.bullets.some(b => b.owner === H && b.g === ''), 'and the pea-shooter fires');
  ok(n >= 0 && r.step === 'PREPARE', 'nothing else moves on');
}

/* ---- the attack ---- */
{
  const t = setup();
  const { w, h, r, st, stage, step, ui } = t;
  openTheChest(t);
  put(h, 64.5, 62.5, 42); step(0.1);
  S.setVoxel(w, 63, 42, 64, S.BRICK, true);              /* something built in the camp */
  const ammo0 = h.ammo;
  ui('attack'); ui('attack'); ui('attack');
  ok(w.enemies.length === 4 && r.enc.roster.length === 4 && r.step === 'ATTACK', 'START ATTACK, three times: one attack, four walkers');
  ok(!stage.gary && !stage.tready && !r.actors.gary && st.puffs.length === 2, 'Tready and Gary take cover');
  ok(r.facts.checkpoint && stage.snap && stage.snap.h.gun === 'scatter' && stage.snap.h.ammo === ammo0, 'a checkpoint, with the gun and its shells in it');
  ok(r.view().obj === 'C02_H07' && r.view().left === 4 && r.view().buttons.some(b => b.id === 'restart'), 'DEFEAT THE ATTACKERS · 4 LEFT; RESTART CHECKPOINT');
  ok(w.enemies.every(e => e.z > 100), 'all from the far side');
  /* they come; the ditch holds them a while */
  h.protT = Infinity;
  let inDitch = 0, maxIn = 0, reached = false;
  const seen = new Map();
  step(30, () => {
    for (const e of w.enemies) {
      if (e.y < 39 && e.z > 71 && e.z < 75) { seen.set(e.id, (seen.get(e.id) || 0) + 1); }
      if (e.z < 67 && e.y >= 40) reached = true;
    }
    inDitch = w.enemies.filter(e => e.y < 39 && e.z > 71 && e.z < 75).length;
    maxIn = Math.max(maxIn, inDitch);
  });
  const held = Math.max(0, ...seen.values()) / 60;
  ok(seen.size >= 3, 'they walk straight into the ditch (' + seen.size + ' of 4)');
  ok(held > 2.5, 'and it holds them a while (' + held.toFixed(1) + ' s at most)');
  ok(reached, 'but not for ever: they dig out and come on');
  ok(r.enc.state === 'ACTIVE' && !r.failed, 'no harm done to Hanky here: he cannot be hurt in this test');
  /* he goes down: a retry, back to preparing, the camp as it stood */
  h.protT = 0; h.hp = 1; h.gun = ''; h.ammo = 0;
  step(4, () => { for (const e of w.enemies) { e.x = h.x + 0.5; e.z = h.z; e.y = h.y; } return !r.failed; });
  ok(r.failed && r.view().modal.title === 'M00_H11' && h.downT === Infinity, 'knocked out: KNOCKED OUT, RETRY, held down');
  ui('retry');
  ok(st.restored === 1 && r.step === 'PREPARE' && r.epoch === 2 && r.attemptId === 2, 'RETRY: the checkpoint, a new epoch, preparing again');
  ok(h.gun === 'scatter' && h.ammo === ammo0 && h.hp === S.HP_MAX && h.downT === 0, 'the gun and its shells as they were at the checkpoint, no more');
  ok(S.voxAt(w, 63, 42, 64) === S.BRICK && S.voxAt(w, L.chest.x, L.chest.y, L.chest.z) === S.AIR && w.chests.length === 0, 'the fort still there; the chest still opened: no second helping');
  ok(w.enemies.length === 0 && r.view().buttons.some(b => b.id === 'attack') && !r.facts.readyPressed, 'nobody about; START ATTACK again');
  ok(st.seqs.filter(n => n === 'K1').length === 1, 'nothing said twice');
  /* the stale world: an event from before the retry counts for nothing */
  r.batch([{ type: 'resolved', id: 1, epoch: 1 }]);
  ok(r.stale === 1, 'an event from the old attempt is dropped');
  ui('attack');
  ok(r.step === 'ATTACK' && r.epoch === 2 && w.enemies.length === 4, 'a new checkpoint, the attack again');
  /* the last kill and a knockout in the same step: a retry */
  h.hp = 1; h.protT = 0;
  const last = w.enemies[3];
  for (const e of w.enemies.slice(0, 3)) S.hurtEnemy(w, e, 999, H, e.x, e.y, e.z);
  step(1 / 60);
  ok(r.view().left === 1, 'three down, one left');
  S.hurtEnemy(w, last, 999, H, last.x, last.y, last.z);
  S.hurt(w, h, 50, 0, h.x, h.y, h.z, '');
  stage.step();
  ok(r.failed && r.step === 'ATTACK' && !r.facts.defenceComplete, 'the last kill and a knockout in one step: a retry, not a win');
}

/* ---- the clear: the plan, there and then ---- */
{
  const t = setup();
  const { w, h, r, st, stage, step, ui, pres } = t;
  openTheChest(t);
  put(h, 64.5, 62.5, 42); step(0.1);
  ui('attack');
  step(1 / 60, () => { for (const e of w.enemies) S.hurtEnemy(w, e, 999, H, e.x, e.y, e.z); });
  ok(r.step === 'DONE' && r.facts.defenceComplete && r.facts.exitPlanKnown && r.facts.oldOpeningKnown && r.facts.chapterComplete,
     'all four beaten: exitPlanKnown and oldOpeningKnown at once, before a word is said');
  ok(st.completes === 1, 'the chapter is saved as done, once');
  const tr = stage.tready, g = stage.gary;
  ok(tr && g && tr.skin === 'crown' && st.gold === 1 && r.facts.crowned, 'Tready and Gary are back; Tready wearing a crown');
  ok(tr.untargetable && g.untargetable && Math.hypot(tr.x - L.tready.x, tr.z - L.tready.z) < 1 && tr.y === 42, 'in the camp, where they stood, out of harm');
  const order = st.seqs.slice(st.seqs.indexOf('C02_N04'));
  ok(order.join() === 'C02_N04,K2,K3', 'then: "Well done.", the government, the way out (' + order.join(' ') + ')');
  const lines = [];
  step(40, () => { const c = pres.current; if (c && lines[lines.length - 1] !== c.id) lines.push(c.id); return pres.busy || !!pres.optional; });
  ok(lines.join() === 'C02_N04,C02_T03,C02_G03,C02_T04,C02_G04,C02_T05,C02_G05,C02_T06,C02_N05,C02_T07', 'every line, in order (' + lines.join(' ') + ')');
  ok(r.view().obj === '' && r.view().buttons.length === 0, 'no goal and no buttons left: the result is the session\'s');
  /* a camp too wrecked to stand in: they are not there, and nothing pretends */
  const t2 = setup();
  openTheChest(t2);
  put(t2.h, 64.5, 62.5, 42); t2.step(0.1);
  t2.ui('attack');
  for (let z = 48; z <= 66; z++) for (let x = 52; x <= 76; x++) for (let y = 30; y <= 41; y++) S.setVoxel(t2.w, x, y, z, 0, false);
  t2.step(1 / 60, () => { for (const e of t2.w.enemies) S.hurtEnemy(t2.w, e, 999, H, e.x, e.y, e.z); });
  ok(t2.r.facts.exitPlanKnown && t2.r.facts.oldOpeningKnown && !t2.r.actors.gary && !t2.stage.gary && !t2.r.facts.crowned, 'the knoll dug away: no Tready, no Gary, no crown — the plan is known all the same');
  ok(t2.r.cued.has('K2') && !t2.pres.heard.has('C02_T03') && !t2.pres.heard.has('C02_G04'), 'and neither K2 nor K3 is said without them');
}

/* ---- the stairs joke: once per campaign ---- */
{
  const t = setup();
  t.stage.apply(t.r.dispatch({ type: 'build', ok: true, piece: 'stairs' }));
  ok(t.st.seqs.indexOf('C01_N13') >= 0, 'stairs in the camp: "The invention of upstairs."');
  const t2 = setup({ receipts: new Set(['C01_N13']) });
  t2.stage.apply(t2.r.dispatch({ type: 'build', ok: true, piece: 'stairs' }));
  ok(t2.st.seqs.indexOf('C01_N13') < 0, 'not if the campaign has already heard it');
  t.r.dispatch({ type: 'build', ok: false, reason: 'material' });
  ok(t.r.view().hint === 'M01_H05', 'out of blocks: Not enough blocks. Dig for more.');
}

/* ---- A44: every optional feature off ---- */
{
  /* rebellion (chapter 01's slam branch) is on, at the owner's request; the package's own switches stay off */
  const off = Object.keys(Cues.defaults).filter(k => k !== 'rebellion').every(k => Cues.defaults[k] === false && Story.FEATURES[k] === false);
  ok(off, 'every optional feature is off by default');
  const pres = new P.Presenter({ cues: Cues, features: Story.FEATURES, dwell: Story.dwell });
  for (const n of ['K1', 'W1', 'chest_question', 'K2', 'K3']) ok(pres.rows(n).length === Cues.sequences[n].length, n + ': nothing in it is behind a switch');
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'game', 'c02.js'), 'utf8');
  ok(!/C02_H0[89]|C02_H10|second_attack/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), 'the second attack (2b) is not built: none of C02_H08–H10 can show');
  const t = setup();
  const seen = new Set();
  openTheChest(t);
  t.ui('attack');
  t.step(1 / 60, () => { for (const e of t.w.enemies) S.hurtEnemy(t.w, e, 999, H, e.x, e.y, e.z); });
  for (const k of ['obj', 'hint']) seen.add(t.r.view()[k]);
  ok(t.r.step === 'DONE' && t.w.enemies.length === 0, 'one attack and done: no second one');
}

/* ---- every line of chapter 02 has its place (A35) ---- */
{
  const fs = require('fs'), path = require('path');
  const src = ['c02.js', 'c02play.js'].map(f => fs.readFileSync(path.join(__dirname, '..', 'game', f), 'utf8')).join('\n');
  const named = new Set(src.match(/'[A-Za-z0-9_]+'/g).map(q => q.slice(1, -1)));
  const ids = Object.keys(Cues.cues).filter(id => id.startsWith('C02_'));
  const inSeq = id => Object.keys(Cues.sequences).some(n => named.has(n) && Cues.sequences[n].indexOf(id) >= 0);
  const gated = ids.filter(id => Cues.cues[id].gate);
  const loose = ids.filter(id => !Cues.cues[id].gate && !named.has(id) && !inSeq(id));
  ok(!loose.length, 'every C02 cue not behind a switch is used by the chapter (' + (ids.length - gated.length) + ' bound, ' + gated.length + ' gated)' + (loose.length ? ': missing ' + loose.join(' ') : ''));
  ok(gated.join() === 'C02_H08,C02_H09,C02_H10' && gated.every(id => Cues.cues[id].gate === 'second_attack'), 'the gated ones are 2b\'s three, behind second_attack');
  ok(named.has('M01_H08') && named.has('M01_H14') && named.has('C01_N13'), 'and the recap, the "no more chapters" line and the once-per-campaign stairs joke');
}

/* ---- progress: chapter 02 opens after chapter 01 ---- */
{
  const mem = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };
  const s = mem();
  const p = new Story.Progress(s);
  ok(p.unlocked('C01') && !p.unlocked('C02') && p.offer().next.id === 'C01' && p.offer().open.length === 1, 'new: chapter 01 only');
  p.complete('C01');
  ok(p.unlocked('C02') && p.offer().next.id === 'C02' && p.offer().open.length === 2, 'chapter 01 done: chapter 02 is next');
  p.complete('C02');
  ok(p.offer().next.id === 'C03' && p.unlocked('C03') && p.offer().open.length === 3, 'both done: chapter 03 is next');
  ok(p.receipt('C01_N13') && new Story.Progress(s).heard('C01_N13'), 'a receipt is written and read back');
  const old = mem();
  old.setItem(Story.PROGRESS_KEY, JSON.stringify({ schemaVersion: 1, campaignRevision: 'x', completedChapterIds: ['C01'] }));
  const q = new Story.Progress(old);
  ok(q.done('C01') && !q.heard('C01_N13') && Array.isArray(q.data.receipts), 'progress saved before receipts existed still loads');
  ok(Story.CHAPTERS.map(c => c.n + ' ' + c.title()).join(' | ') === '01 THE FIRST DAY | 02 THE KING OF SOMEWHERE | 03 A HOLE NEW WORLD | 04 UPPER MANAGEMENT | 05 THE WAY IN | 06 THE WAY OUT', 'the chapters by name');
}
