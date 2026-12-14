/* D02: chapter 01's branch, where Hanky slams Gary instead of shooting him
   (docs/story/HANKY-Disobedience-Plan.md). The runner's part on its own
   (R01–R08, R18, R25 of the plan): one warning, one scene per slam, the
   shot always wins, nothing old counts, every scene has a way back, and
   with the switch off nothing of it exists. Then the scene loader
   (rebellion.js) on the real world, and the warning and the swap from real
   slams in the real sim. No browser. */
'use strict';
const S = require('../game/sim.js'), Story = require('../game/story.js'), Cues = require('../game/cues.js');
const Rebellion = require('../game/rebellion.js');
const fs = require('fs'), path = require('path');
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const DT = 1 / 60, L = Story.C01, REB = Story.REB, H = 1, G = 2;

/* A runner, and a stand-in for the session: it says each exchange is over
   at once (said), and builds whatever scene it is asked for (build). */
function mk(on, opt) {
  opt = opt || {};
  const r = new Story.Runner({ rebellion: on !== false });
  const log = { seq: [], stage: [], fx: [] };
  const take = out => {
    for (const f of out) {
      log.fx.push(f);
      if (f.do === 'seq') log.seq.push(f.name);
      if (f.do === 'stage') {
        log.stage.push(f.stage);
        const built = opt.build ? opt.build(f.stage) : true;
        take(r.staged(f.stage, built));
      }
    }
    return out;
  };
  const ev = (type, x) => take(r.batch([Object.assign({ type, epoch: r.epoch }, x || {})]));
  const batch = list => take(r.batch(list.map(e => Object.assign({ epoch: r.epoch }, e))));
  const tick = secs => { for (let i = 0; i < Math.round(secs * 60); i++) take(r.tick(DT, {})); };
  const slam = () => ev('hit', { kind: 'slam', real: 30 });
  const shot = () => ev('hit', { kind: 'shot', real: 10 });
  const shotKo = () => batch([{ type: 'hit', kind: 'shot', real: 10 }, { type: 'ko', who: 'gary', by: 'hanky', kind: 'shot' }]);
  const talked = name => ev('talked', { name });
  const ui = cmd => ev('ui', { cmd });
  take(r.start());
  return { r, log, ev, batch, tick, slam, shot, shotKo, talked, ui, take };
}
const count = (a, x) => a.filter(y => y === x).length;
const ids = v => v.buttons.map(b => b.id).join();

/* the branch into a scene: two slams, the line said, the swap */
function into(t, stage) {
  t.slam(); t.slam(); t.talked('RB_N02'); t.tick(1);
  for (const s of REB.SCENES) {
    if (t.r.reb.stage === stage) break;
    t.slam(); t.tick(1);
  }
  return t.r.reb.stage === stage;
}

/* ---------------- R01: the shot first ---------------- */
{
  const t = mk();
  t.ev('near');
  for (let i = 0; i < 9; i++) t.shot();
  t.shotKo();
  ok(t.r.facts.shotKoGary && t.r.step === 'SLAM', 'R01 the shot knockout first: the shot step done, on to the slam');
  t.slam();
  ok(t.log.seq.indexOf('C01_N08') >= 0 && !t.log.seq.some(n => /^RB_/.test(n)), 'R01 then the slam: "Personal space.", as ever; nothing of the branch');
  t.slam(); t.slam(); t.tick(4);
  ok(t.r.reb.stage === 'none' && !t.log.stage.length && t.r.step === 'TERRAIN', 'R01 more slams after the shot: no warning, no scene, the practice goes on');
}

/* ---------------- R02: one slam, then the shot ---------------- */
{
  const t = mk();
  t.slam();
  ok(t.r.reb.stage === 'warned' && count(t.log.seq, 'RB_N01') === 1, 'R02 one real slam before the shot: the warning, "Shoot, Hanky. Not hit."');
  ok(t.log.seq.indexOf('C01_N08') < 0, 'R02 and not "Personal space." over it');
  const front = t.log.fx.find(f => f.name === 'RB_N01');
  ok(front.front && front.now, 'R02 the warning answers the slam at once (front, now)');
  ok(t.r.step === 'MEET' || t.r.step === 'SHOOT', 'R02 still the ordinary practice: ' + t.r.step);
  ok(ids(t.r.view()).indexOf('skip') >= 0 && ids(t.r.view()).indexOf('returnPractice') < 0, 'R02 the ordinary buttons, no way "back": nothing has changed yet');
  for (let i = 0; i < 9; i++) t.shot();
  t.shotKo();
  t.tick(4);
  ok(t.r.facts.shotKoGary && !t.log.stage.length, 'R02 then the shot knockout: the shot step done, no scene ever');
  ok(t.log.seq.indexOf('RB_N13') < 0, 'R02 no "Finally." either: there was nothing to be finally about');
  ok(t.r.step === 'TERRAIN' && t.r.facts.slamHitGary, 'R02 the slam was real, so the slam step is done too: on to the terrain');
  t.slam(); t.tick(4);
  ok(!t.log.stage.length && count(t.log.seq, 'RB_N02') === 0, 'R02 a slam after the shot: never the branch');
}

/* ---------------- R03: what does not count ---------------- */
{
  const t = mk();
  t.ev('hit', { kind: 'slam', real: 0 });              /* landed while he was protected */
  t.ev('hit', { kind: 'shot', real: 10 });
  t.ev('near');
  t.tick(2);
  ok(t.r.reb.stage === 'none' && !t.log.seq.some(n => /^RB_/.test(n)), 'R03 a slam for nothing, a shot, coming close: no warning');
  /* the real log, as the sim writes it: hits by somebody else, on somebody else */
  const w = Story.buildC01(S);
  w.log.push(['hit', G, 3, 'slam', 30], ['hit', 3, H, 'slam', 30], ['hit', G, H, 'slam', 0], ['hit', G, 0, 'slam', 30]);
  const o = Story.observe(S, w, { hanky: H, gary: G, epoch: 1 });
  const hits = o.ev.filter(e => e.type === 'hit');
  ok(hits.length === 1 && hits[0].real === 0, 'R03 the observer passes on only Hanky\'s hits on Gary (the one for nothing among them)');
  t.batch(o.ev);
  ok(t.r.reb.stage === 'none', 'R03 somebody else\'s slam, a slam on somebody else, the world\'s: no count');
}

/* ---------------- R04: two real slams, one scene ---------------- */
{
  const t = mk();
  t.slam();
  t.tick(1);
  t.slam();
  ok(count(t.log.seq, 'RB_N02') === 1 && t.r.reb.pending && t.r.reb.pending.to === 'cage', 'R04 the second slam: "Right. I can fix this.", the cage asked for');
  ok(!t.log.stage.length, 'R04 not at once: the line first');
  t.tick(0.5);
  ok(!t.log.stage.length, 'R04 nothing before ' + REB.SWAP_MIN + ' s, said or not');
  t.talked('RB_N02');
  t.tick(0.4);
  ok(t.log.stage.join() === 'cage', 'R04 the line said and ' + REB.SWAP_MIN + ' s gone: one scene, the cage');
  ok(t.r.reb.stage === 'cage' && t.r.detour && t.r.reb.swaps === 1, 'R04 the cage stands');
  const v = t.r.view();
  ok(ids(v).indexOf('returnPractice') >= 0 && ids(v).indexOf('resetStage') >= 0 && ids(v).indexOf('skip') < 0, 'R04 in a scene: RETURN TO PRACTICE and RESET STAGE, no SKIP');
  ok(v.obj === 'C01_H04' || v.obj === 'C01_H01', 'R04 the goal is still the ordinary one (' + v.obj + ')');
  /* not said at all: it goes anyway, at the longest wait */
  const u = mk();
  u.slam(); u.slam();
  u.tick(REB.SWAP_MAX - 0.1);
  ok(!u.log.stage.length, 'R04 the line never said: still waiting at ' + (REB.SWAP_MAX - 0.1).toFixed(1) + ' s');
  u.tick(0.2);
  ok(u.log.stage.join() === 'cage', 'R04 and the scene goes at ' + REB.SWAP_MAX + ' s anyway: nothing waits for ever');
}

/* ---------------- R05: one attack, one count ---------------- */
{
  const t = mk();
  t.batch([{ type: 'hit', kind: 'slam', real: 30 }, { type: 'hit', kind: 'slam', real: 30 }]);
  ok(t.r.reb.stage === 'warned' && !t.r.reb.pending, 'R05 two slam hits in one batch: one count, the warning only');
  t.slam();
  t.slam(); t.slam();
  t.talked('RB_N02'); t.tick(3);
  ok(t.log.stage.join() === 'cage', 'R05 more slams while the scene is on its way: still one scene');
  ok(count(t.log.seq, 'RB_N01') === 1 && count(t.log.seq, 'RB_N02') === 1, 'R05 each line once');
  t.slam(); t.slam(); t.tick(3);
  ok(t.log.stage.join() === 'cage,wall', 'R05 in the cage, two slams before the swap: one step on, to the wall');
  const k = mk();
  k.slam();
  for (let i = 0; i < 9; i++) k.shot();
  k.batch([{ type: 'ko', who: 'gary', by: 'hanky', kind: 'shot' }, { type: 'ko', who: 'gary', by: 'hanky', kind: 'shot' }]);
  ok(count(k.log.seq, 'G_respawn') === 1 && !k.log.stage.length, 'R05 the knockout twice in a batch: one greeting, no scene');
}

/* ---------------- R06: the shot wins ---------------- */
{
  const t = mk();
  t.slam();
  for (let i = 0; i < 9; i++) t.shot();
  t.batch([{ type: 'hit', kind: 'slam', real: 30 }, { type: 'hit', kind: 'shot', real: 10 }, { type: 'ko', who: 'gary', by: 'hanky', kind: 'shot' }]);
  t.tick(4);
  ok(t.r.facts.shotKoGary && !t.log.stage.length && count(t.log.seq, 'RB_N02') === 0, 'R06 the second slam and the shot knockout in one batch: the shot wins, no scene');
  const u = mk();
  ok(into(u, 'cage'), 'R06 (into the cage)');
  u.batch([{ type: 'hit', kind: 'slam', real: 30 }, { type: 'ko', who: 'gary', by: 'hanky', kind: 'shot' }]);
  u.talked('RB_N13'); u.tick(3);
  ok(u.log.stage.join() === 'cage,normal', 'R06 in the cage, a slam and the shot knockout in one batch: back to the yard, never the wall');
}

/* ---------------- R07: nothing old counts ---------------- */
{
  const t = mk();
  t.slam(); t.slam();
  const old = t.r.epoch;
  t.talked('RB_N02'); t.tick(1);
  ok(t.r.epoch === old + 1, 'R07 the scene stands: a new epoch (' + old + ' → ' + t.r.epoch + ')');
  const stale = t.r.stale;
  t.take(t.r.batch([{ type: 'hit', kind: 'slam', real: 30, epoch: old }, { type: 'ko', who: 'gary', by: 'hanky', kind: 'shot', epoch: old }]));
  t.tick(3);
  ok(t.r.stale === stale + 2 && t.r.reb.stage === 'cage' && !t.r.facts.shotKoGary, 'R07 a slam and a knockout from the yard, arriving late: dropped, the cage stays');
  t.ui('resetStage');
  ok(t.log.stage.join() === 'cage,cage' && t.r.epoch === old + 2, 'R07 RESET STAGE: the cage again, a new epoch again');
  ok(t.r.reb.stage === 'cage' && t.r.reb.swaps === 2, 'R07 the same scene, built twice');
  t.take(t.r.batch([{ type: 'hit', kind: 'slam', real: 30, epoch: old + 1 }]));
  t.tick(3);
  ok(t.r.reb.stage === 'cage' && t.log.stage.length === 2, 'R07 a slam from before the reset: dropped');
  /* Hanky down while a scene is on its way: it is called off */
  const k = mk();
  k.slam(); k.slam();
  k.ev('ko', { who: 'hanky' });
  k.talked('RB_N02'); k.tick(4);
  ok(!k.log.stage.length && k.r.reb.stage === 'warned' && !k.r.reb.pending, 'R07 Hanky knocked out before the swap: no scene; the next slam can ask again');
  k.slam(); k.tick(4);
  ok(k.log.stage.join() === 'cage', 'R07 and it does');
}

/* ---------------- R08: the shot in every scene ---------------- */
for (const stage of REB.SCENES) {
  const t = mk();
  ok(into(t, stage), 'R08 into the ' + stage);
  const before = JSON.stringify(t.r.facts);
  for (let i = 0; i < 9; i++) t.shot();
  t.shotKo();
  ok(count(t.log.seq, 'RB_N13') === 1 && count(t.log.seq, 'G_respawn') === 1, 'R08 ' + stage + ': the shot knockout, "Finally.", then the greeting');
  const fx = t.log.fx.find(f => f.name === 'RB_N13');
  ok(fx.front && fx.now, 'R08 ' + stage + ': "Finally." at once');
  t.tick(2);
  ok(t.log.stage[t.log.stage.length - 1] === stage, 'R08 ' + stage + ': the yard waits for "Finally." to be said');
  t.talked('RB_N13'); t.tick(0.2);
  const last = t.log.fx.filter(f => f.do === 'stage').pop();
  ok(last.stage === 'normal' && last.hush === false, 'R08 ' + stage + ': then the yard, and what was waiting (the greeting) is still said');
  ok(t.r.reb.stage === 'done' && t.r.reb.disabled && t.r.reb.outcome === 'shot' && !t.r.detour, 'R08 ' + stage + ': the branch is over for this run');
  const f = t.r.facts, was = JSON.parse(before);
  ok(f.shotKoGary && f.slamHitGary && !f.reachedClearing && !f.digCollected && f.jumpSeen === was.jumpSeen, 'R08 ' + stage + ': only what was done: the shot, the slam; not the open ground, not a dig');
  ok(t.r.step === 'TERRAIN' && ids(t.r.view()).indexOf('skip') >= 0, 'R08 ' + stage + ': the practice goes on at what is left (the terrain), SKIP back');
  t.slam(); t.slam(); t.tick(4);
  ok(t.log.stage[t.log.stage.length - 1] === 'normal' && !t.r.detour, 'R08 ' + stage + ': slams after it: nothing');
}

/* ---------------- R18: the way back, from every scene ---------------- */
for (const stage of REB.SCENES) {
  const t = mk();
  ok(into(t, stage), 'R18 into the ' + stage);
  const facts = JSON.stringify(t.r.facts);
  t.ui('skip');
  ok(!t.r.confirm, 'R18 ' + stage + ': SKIP is not on offer in a scene');
  t.ui('returnPractice');
  const last = t.log.fx.filter(f => f.do === 'stage').pop();
  ok(last.stage === 'normal' && last.hush === true, 'R18 ' + stage + ': RETURN TO PRACTICE: the yard, at once, nothing said over it');
  ok(t.r.reb.stage === 'done' && t.r.reb.outcome === 'returned' && !t.r.detour, 'R18 ' + stage + ': the branch is over for this run');
  ok(JSON.stringify(t.r.facts) === facts && !t.r.facts.shotKoGary, 'R18 ' + stage + ': the facts as they were: nothing given for going back');
  ok(t.r.step === 'SHOOT' && t.r.view().obj === 'C01_H04', 'R18 ' + stage + ': the ordinary instructions: SHOOT GARY');
  const n = t.log.stage.length;
  t.slam(); t.slam(); t.slam(); t.tick(4);
  ok(t.log.stage.length === n && !t.r.detour, 'R18 ' + stage + ': slams after it: no loop back into the branch');
  t.ui('skip'); t.ui('yes');
  ok(t.r.step === 'PREPARE', 'R18 ' + stage + ': SKIP PRACTICE works again in the yard');
}
{
  /* a scene asked for and not yet standing: SKIP PRACTICE calls it off */
  const t = mk();
  t.slam(); t.slam();
  t.ui('skip'); t.ui('yes');
  t.talked('RB_N02'); t.tick(4);
  ok(t.r.step === 'PREPARE' && !t.log.stage.length && t.r.reb.disabled, 'R18 SKIP PRACTICE between the slam and the swap: no scene, the practice skipped');
  /* RESET STAGE and RETURN while a swap is under way: one at a time */
  const u = mk();
  ok(into(u, 'cage'), 'R18 (into the cage)');
  u.slam();
  u.ui('resetStage');
  ok(u.log.stage.join() === 'cage', 'R18 RESET STAGE while the wall is on its way: ignored');
  u.tick(1);
  ok(u.log.stage.join() === 'cage,wall', 'R18 the wall comes');
  /* the scene cannot be built: the yard, and a word to say so */
  const k = mk(true, { build: s => s === 'normal' });
  k.slam(); k.slam(); k.talked('RB_N02'); k.tick(1);
  ok(k.log.stage.join() === 'cage' && k.r.reb.stage === 'done' && k.r.reb.outcome === 'error' && !k.r.detour, 'R18 a scene that cannot be built: the branch over, the practice as it was');
  ok(k.r.view().hint === 'RB_H14' && k.r.step === 'SHOOT', 'R18 and the card says so: "That scene could not be built. Back to the practice."');
  k.tick(5);
  ok(k.r.view().hint !== 'RB_H14', 'R18 for a few seconds');
}

/* ---------------- R25: switched off ---------------- */
{
  ok(Story.FEATURES.rebellion === false, 'R25 the switch is off unless asked for');
  const t = mk(false);
  t.slam();
  ok(t.log.seq.indexOf('C01_N08') >= 0, 'R25 off: a slam first is "Personal space.", as it always was');
  t.slam(); t.slam(); t.tick(5);
  ok(!t.log.stage.length && !t.log.seq.some(n => /^RB_/.test(n)) && t.r.reb.stage === 'none', 'R25 off: slam after slam, nothing of the branch');
  ok(ids(t.r.view()).indexOf('skip') >= 0 && ids(t.r.view()).indexOf('returnPractice') < 0, 'R25 off: the ordinary buttons');
  t.ui('returnPractice'); t.ui('resetStage');
  ok(!t.log.stage.length, 'R25 off: the branch\'s buttons do nothing if pressed anyway');
  /* the sheet: every line of the branch behind the switch */
  const rb = Object.keys(Cues.cues).filter(id => /^RB_/.test(id));
  ok(rb.length >= 6 && rb.every(id => Cues.cues[id].gate === 'rebellion'), 'R25 every RB_ row of the sheet is behind "rebellion" (' + rb.length + ')');
  const src = fs.readFileSync(path.join(__dirname, '..', 'game', 'story.js'), 'utf8');
  const used = [...new Set(src.match(/RB_[A-Z]\d+/g))];
  ok(used.every(id => Cues.cues[id]), 'R25 every RB_ cue the runner names is on the sheet: ' + used.join(' '));
  const { Presenter } = require('../game/presenter.js');
  const p = new Presenter({ cues: Cues, features: Story.FEATURES, dwell: Story.dwell });
  ok(!p.play('RB_N01') && p.out.some(e => e.type === 'rejected' && e.why === 'off'), 'R25 off: the presenter will not say them either');
}

/* ---------------- the scene loader, on the real world ---------------- */
function world() {
  const w = Story.buildC01(S);
  const h = S.addPlayer(w, { id: H, name: 'HANKY', color: 'red', home: { x: L.hanky.x, z: L.hanky.z } });
  const g = S.addPlayer(w, { id: G, name: 'GARY', color: 'dummy', home: { x: L.gary.x, z: L.gary.z } });
  Rebellion.put(S, w, h, Rebellion.STAGES.normal.hanky); h.inv = L.stock;
  Rebellion.put(S, w, g, Rebellion.STAGES.normal.gary); g.protT = 0;
  return { w, h, g };
}
{
  const { w, h, g } = world();
  const yard = w.vox.slice();
  ok(h.y === 37 && g.y === 37 && !S.bodySolid(w, h) && !S.bodySolid(w, g), 'the yard as a scene: both on the floor, in clear air');
  /* make a mess: dig, shoot blocks, move everybody, spend blocks */
  S.dig(w, h, 64, 36, 43, {});
  S.damageBlock(w, 60, 36, 45, 1);
  w.bullets.push({ id: 99 }); w.fx.push(['x']); w.log.push(['hit', G, H, 'slam', 30]);
  h.x += 5; h.vx = 3; h.inv = 2; h.hp = 40; h.stun = 0.5; h.ps = true; h.slamCd = 0.5;
  g.x -= 6; g.hp = 10;
  const r = Rebellion.load(S, w, 'normal', { hanky: h, gary: g }, true);
  ok(r.ok && r.st.stage === 'normal', 'the yard, put back');
  ok(Buffer.compare(Buffer.from(w.vox), Buffer.from(yard)) === 0, 'block for block as the chapter built it');
  ok(w.bdmg.size === 0 && !w.bullets.length && !w.fx.length && !w.log.length && !w.enemies.length && !w.items.length, 'nothing loose left: no shots, no bits, no damage, no story log');
  ok(h.x === L.hanky.x && h.z === L.hanky.z && h.y === 37 && h.vx === 0 && h.inv === L.stock && h.hp === S.HP_MAX, 'Hanky where he started, still, whole, ' + L.stock + ' blocks');
  ok(!h.stun && !h.ps && !h.slamCd, 'nothing carried over: no stun, no slam held, no wait');
  ok(g.x === L.gary.x && g.z === L.gary.z && g.hp === S.HP_MAX && g.protT === 0, 'Gary where he started, whole, ready to be shot');
  ok(w.dirty.every(d => d === 1), 'every chunk to be meshed again');
  /* a scene that is not known: nothing touched */
  S.dig(w, h, 64, 36, 43, {});
  const dug = w.vox.slice(), hx = h.x;
  const u = Rebellion.load(S, w, 'nowhere', { hanky: h, gary: g }, false);
  ok(!u.ok && !u.st && Buffer.compare(Buffer.from(w.vox), Buffer.from(dug)) === 0 && h.x === hx, 'a scene not known, from the yard: refused, not a block touched');
  const k = Rebellion.load(S, w, 'nowhere', { hanky: h, gary: g }, true);
  ok(!k.ok && k.st && k.st.stage === 'normal' && Buffer.compare(Buffer.from(w.vox), Buffer.from(yard)) === 0, 'a scene not known, from another scene: the yard instead');
  /* a scene that breaks while building, or puts somebody in a block */
  Rebellion.STAGES.broken = { hanky: Rebellion.STAGES.normal.hanky, gary: Rebellion.STAGES.normal.gary, stock: 30, blocks() { throw new Error('no'); } };
  Rebellion.STAGES.buried = { hanky: { x: 64.5, y: 30, z: 41.5 }, gary: Rebellion.STAGES.normal.gary, stock: 30, blocks() {} };
  const b = Rebellion.load(S, w, 'broken', { hanky: h, gary: g }, false);
  ok(!b.ok && b.st.stage === 'normal' && Buffer.compare(Buffer.from(w.vox), Buffer.from(yard)) === 0, 'a scene that throws halfway: the yard, whole');
  const d = Rebellion.load(S, w, 'buried', { hanky: h, gary: g }, false);
  ok(!d.ok && d.st.stage === 'normal' && h.y === 37 && !S.bodySolid(w, h), 'a scene that would stand Hanky in the rock: the yard, and Hanky on its floor');
  /* Gary down when the scene changes: still down, and back at the new spot */
  g.downT = 1; g.hp = 0;
  Rebellion.STAGES.moved = { hanky: Rebellion.STAGES.normal.hanky, gary: { x: 60.5, y: 37, z: 50.5 }, stock: 45, blocks() {} };
  const m = Rebellion.load(S, w, 'moved', { hanky: h, gary: g }, false);
  ok(m.ok && g.downT === 1 && g.hp === 0 && g.home.x === 60.5 && g.home.z === 50.5, 'Gary knocked out as the scene changes: left down, to come back at its spot');
  ok(h.inv === 45, 'Hanky gets the scene\'s blocks');
  delete Rebellion.STAGES.broken; delete Rebellion.STAGES.buried; delete Rebellion.STAGES.moved;
}

/* ---------------- the warning and the swap, from real slams ---------------- */
{
  const { w, h, g } = world();
  const r = new Story.Runner({ rebellion: true });
  r.start();
  const said = [], stages = [];
  let wasAway = false;
  const step = (secs, each) => {
    for (let i = 0; i < Math.round(secs * 60); i++) {
      if (each) each();
      S.step(w, S.TICK);
      const o = Story.observe(S, w, { hanky: H, gary: G, epoch: r.epoch, wasAway });
      wasAway = o.away;
      const out = r.batch(o.ev).concat(r.tick(S.TICK, {}));
      for (const f of out) {
        if (f.do === 'seq') { said.push(f.name); r.dispatch({ type: 'talked', name: f.name }); }
        if (f.do === 'stage') {
          stages.push(f.stage);
          const l = Rebellion.load(S, w, f.stage, { hanky: h, gary: g }, r.detour);
          r.staged(f.stage, l.ok);
        }
      }
      w.fx.length = 0; w.edits.length = 0;
    }
  };
  const slamAt = () => {
    h.x = g.x; h.z = g.z - 1.6; h.y = g.y; h.vx = h.vz = 0;
    const dx = g.x - h.x, dz = g.z - h.z, l = Math.hypot(dx, dz);
    h.in.ax = dx / l; h.in.ay = 0; h.in.az = dz / l;
    h.ps = true;
  };
  step(0.5);
  slamAt(); step(0.3);
  ok(r.reb.stage === 'warned' && said.indexOf('RB_N01') >= 0 && g.hp === S.HP_MAX - 30, 'the real sim: one slam lands (Gary at ' + g.hp + '), the warning');
  step(1.2);
  slamAt(); step(0.1);
  ok(said.indexOf('RB_N02') >= 0 && r.reb.pending, 'a second real slam, past the cooldown: "Right. I can fix this."');
  const before = w.vox.slice(), hx = h.x, hz = h.z;
  step(1.2);
  ok(stages.join() === 'cage', 'the swap is asked for once (' + stages.join() + ')');
  /* there is no cage yet (D03): the yard stays as it is, and the practice goes on */
  ok(r.reb.stage === 'done' && r.reb.outcome === 'error' && r.view().hint === 'RB_H14', 'no cage built yet: "That scene could not be built." and the practice');
  ok(Buffer.compare(Buffer.from(w.vox), Buffer.from(before)) === 0 && Math.hypot(h.x - hx, h.z - hz) < 0.01, 'nothing in the yard touched: no half-built scene, Hanky where he stood');
  ok(r.facts.slamHitGary && !r.facts.shotKoGary && r.step === 'SHOOT', 'what was done stays done (the slam); the shot is still to do');
  let ko = -1;
  step(4, () => { const dx = g.x - h.x, dy = g.y + 0.8 - (h.y + S.MUZZLE), dz = g.z - h.z, l = Math.hypot(dx, dy, dz); h.in.ax = dx / l; h.in.ay = dy / l; h.in.az = dz / l; h.in.fire = true; if (ko < 0 && r.facts.shotKoGary) ko = w.time; });
  ok(r.facts.shotKoGary && r.step === 'TERRAIN', 'and shooting him still works: knocked out, on to the terrain');
}
