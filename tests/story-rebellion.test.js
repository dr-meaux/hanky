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
    t.slam();
    if (t.r.reb.pending.line) t.talked(t.r.reb.pending.line);
    t.tick(1);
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
  ok(!t.log.stage.length, 'R04 not in the same instant: the slam lands first');
  t.tick(REB.SWAP_MIN - 0.1);
  ok(!t.log.stage.length, 'R04 nothing before ' + REB.SWAP_MIN + ' s');
  t.tick(0.2);
  ok(t.log.stage.join() === 'cage', 'R04 ' + REB.SWAP_MIN + ' s after the slam, the line still being said: one scene, the cage');
  ok(t.r.reb.stage === 'cage' && t.r.detour && t.r.reb.swaps === 1, 'R04 the cage stands');
  const swap = t.log.fx.find(f => f.do === 'stage');
  ok(swap.keep === 'RB_N02' && swap.hush && t.r.reb.parting === 'RB_N02' && t.r.cueOk('RB_N02'),
     'R04 "Right. I can fix this." goes on over the cage; nothing else from before it does');
  ok(count(t.log.seq, 'RB_N03') === 1 && t.log.fx.find(f => f.name === 'RB_N03').front && !t.log.fx.find(f => f.name === 'RB_N03').now,
     'R04 and the cage\'s own line waits its turn behind it');
  t.talked('RB_N02');
  ok(!t.r.reb.parting, 'R04 once said, it is over');
  const v = t.r.view();
  ok(ids(v).indexOf('returnPractice') >= 0 && ids(v).indexOf('resetStage') >= 0 && ids(v).indexOf('skip') < 0, 'R04 in a scene: RETURN TO PRACTICE and RESET STAGE, no SKIP');
  ok(v.obj === 'RB_H16', 'R04 the narrator explicitly asks for a shot (' + v.obj + ')');
  /* the line already over by the swap (skipped, or never shown): the same time */
  const u = mk();
  u.slam(); u.slam(); u.talked('RB_N02');
  u.tick(REB.SWAP_MIN - 0.1);
  ok(!u.log.stage.length, 'R04 a line said quickly does not hurry the scene');
  u.tick(0.2);
  ok(u.log.stage.join() === 'cage' && !u.r.reb.parting, 'R04 and nothing waits for it either: the cage at ' + REB.SWAP_MIN + ' s');
  /* RETURN TO PRACTICE straight after the swap: the line goes with the scene */
  const v2 = mk();
  v2.slam(); v2.slam(); v2.tick(1);
  v2.ui('returnPractice');
  ok(!v2.r.reb.parting && !v2.r.cueOk('RB_N02'), 'R04 RETURN TO PRACTICE calls the line off');
}

/* Story 2.2: an entrance is only relevant while the obstacle is still
   in front of Hanky. Exercise the real presenter, including the case where
   the line was queued behind a parting line, not merely requested. */
{
  const { Presenter } = require('../game/presenter.js');
  const presenter = () => new Presenter({ cues: Cues, features: Story.FEATURES, dwell: Story.dwell });
  for (const stage of REB.SCENES) {
    const name = REB.ENTER[stage];
    const t = mk(); into(t, stage);
    const p = presenter();
    p.play('C01_N08');
    ok(p.play(name, Story.talk(t.r, { name, front: true }, p.rows(name))), '2.2 ' + stage + ': entrance waits behind the current line');
    t.ev('escaped', { how: stage === 'wall' ? 'under' : '' });
    p.skip(); p.tick(1);
    ok(!p.played.has(name) && p.log.some(e => e.name === name && e.type === 'cancelled'), '2.2 ' + stage + ': fast escape cancels queued entrance');
    const u = mk(); into(u, stage);
    const q = presenter();
    q.play(name, Story.talk(u.r, { name }, q.rows(name))); q.tick(0.5);
    ok(q.current && q.current.id === name, '2.2 ' + stage + ': slow route shows the entrance normally');
    u.ev('escaped', { how: '' }); q.tick(DT);
    ok(!q.current && q.log.some(e => e.name === name && e.type === 'cancelled'), '2.2 ' + stage + ': escape stops active entrance on next presenter tick');
    u.ui('resetStage');
    ok(!u.r.reb.escaped && !u.r.reb.wallRoute && !q.current, '2.2 ' + stage + ': reset clears scene-local crossing, not presentation history');
  }
  const t = mk(); t.slam(); t.slam();
  const p = presenter(); p.play('RB_N02', Story.talk(t.r, { name: 'RB_N02' }, p.rows('RB_N02'))); p.tick(0.5);
  t.ev('ko', { who: 'hanky' }); p.tick(DT);
  ok(!p.current && !t.r.cueOk('RB_N02') && !t.r.reb.pending, '2.2 cancelled cage swap stops its parting line');
  const u = mk(); into(u, 'cage');
  u.ev('escaped', { how: '' }); u.slam();
  ok(!u.r.cueOk('RB_N04') && !u.r.cueOk('RB_N05') && !u.r.cueOk('RB_N03'), '2.2 a real next refusal silences old cage commentary before the wall swap');
  const g = mk(); into(g, 'gap'); g.ev('gapFall');
  ok(!g.r.reb.escaped && g.r.cueOk('RB_N09') && !g.log.seq.includes('RB_N10'), '2.2 falling is not an escape and never earns the arrival line');
  g.ev('build', { ok: false, piece: 'floor' });
  ok(g.r.cueOk('RB_N09'), '2.2 a failed build alone does not invalidate the gap description');
  g.ev('build', { ok: true, piece: 'floor' });
  ok(!g.r.cueOk('RB_N09') && !g.r.reb.escaped && !g.r.reb.pending && !g.log.seq.includes('RB_N10'), '2.2 a placed floor silences the empty-gap description, but earns no arrival');
  g.ev('escaped', { how: '' });
  ok(g.r.reb.escaped && g.log.seq.includes('RB_N10'), '2.2 actual arrival still earns its own response after building');
  const epoch = g.r.epoch; g.ui('resetStage');
  g.take(g.r.batch([{ type: 'escaped', how: '', epoch }]));
  ok(!g.r.reb.gapBuilt && !g.r.reb.escaped && g.r.stale === 1, '2.2 reset clears construction and crossing context; old crossing cannot revive it');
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

/* R09: the route changes the punchline. Any real slam asks for the gap. */
{
  const t = mk();
  into(t, 'wall');
  t.ev('escaped', { how: 'under' });
  ok(!t.r.reb.pending && !t.log.seq.includes('RB_N07'), 'under the wall alone: no advance or line yet');
  t.slam(); t.slam();
  ok(t.r.reb.pending.to === 'gap' && count(t.log.seq, 'RB_N07') === 1 && t.r.cueOk('RB_N07'), 'slam after tunneling: one line, one advance');
  t.tick(REB.SWAP_MIN + 0.1);
  ok(t.r.reb.stage === 'gap' && t.r.cueOk('RB_N07') && t.r.reb.parting === 'RB_N07',
     'the gap ' + REB.SWAP_MIN + ' s after the slam, and the punchline is said on over it, whole');
  ok(t.r.cueOk('RB_N09') && t.log.fx.find(f => f.name === 'RB_N09').front, 'the gap\'s own line follows it');
  t.ui('resetStage');
  ok(t.r.reb.stage === 'gap' && !t.r.reb.parting && !t.r.cueOk('RB_N07'), 'RESET STAGE in the gap calls the punchline off: the rebuilt scene starts quiet');
  const u = mk();
  into(u, 'wall');
  u.slam();
  ok(u.log.seq.includes('RB_N08') && !u.log.seq.includes('RB_N07') && u.r.reb.pending.to === 'gap', 'R09 even without crossing evidence the slam moves on');
  u.shotKo(); u.talked('RB_N13'); u.tick(1);
  ok(u.r.reb.outcome === 'shot' && !u.r.cueOk('RB_N08') && u.log.stage.join() === 'cage,wall,normal', 'R06 a shot KO before the swap takes priority over the escape');
}

{
  const t = mk(true);
  into(t, 'gap');
  t.slam();
  t.tick(REB.SWAP_MIN - 0.1);
  ok(t.r.reb.stage === 'gap' && t.r.cueOk('gap_reply'), 'the slam at the gap: "Fine." first');
  t.tick(0.2);
  ok(t.r.advanced && t.r.step === 'PREPARE' && t.r.cueOk('gap_reply'), 'the clearing ' + REB.SWAP_MIN + ' s after it, both lines said on over it');
  t.talked('gap_reply');
  ok(!t.r.cueOk('gap_reply'), 'and over once said: nothing strands the player at the gap');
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
  ok(Story.FEATURES.rebellion === true, 'R25 the switch is on in STORY (?rebellion=off turns it off)');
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
  const p = new Presenter({ cues: Cues, features: Object.assign({}, Story.FEATURES, { rebellion: false }), dwell: Story.dwell });
  ok(!p.play('RB_N01') && p.out.some(e => e.type === 'rejected' && e.why === 'off'), 'R25 off: the presenter will not say them either');

  /* a scene change keeps the line it came with, and only that */
  const q = new Presenter({ cues: Cues, features: Story.FEATURES, dwell: Story.dwell });
  q.play('C01_N08', { pri: 'P1' }); q.play('RB_N02', { front: true });
  q.tick(0.1); q.out.length = 0;
  q.skip();                                   /* the slam's line skips what was being said ("now") */
  q.tick(0.5);
  ok(q.current && q.current.id === 'RB_N02', 'the parting line is on screen');
  q.out.length = 0;
  q.leave('RB_N02');
  ok(q.current && q.current.id === 'RB_N02' && !q.out.some(e => e.name === 'RB_N02'), 'leave(keep): the parting line goes on into the new scene');
  q.play('RB_N03', { front: true });
  q.tick(Story.dwell(Cues.cues.RB_N02.text));
  ok(q.heard.has('RB_N02'), 'and is said whole');
  q.tick(1);
  ok(q.current && q.current.id === 'RB_N03', 'then the new scene\'s own line');
  q.leave();
  ok(!q.current, 'leave() with nothing kept still clears everything');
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
  h.pj = h.prevJump = h.in.jump = h.in.fire = true; h.in.mz = 1;
  g.x -= 6; g.hp = 10;
  const r = Rebellion.load(S, w, 'normal', { hanky: h, gary: g }, true);
  ok(r.ok && r.st.stage === 'normal', 'the yard, put back');
  ok(Buffer.compare(Buffer.from(w.vox), Buffer.from(yard)) === 0, 'block for block as the chapter built it');
  ok(w.bdmg.size === 0 && !w.bullets.length && !w.fx.length && !w.log.length && !w.enemies.length && !w.items.length, 'nothing loose left: no shots, no bits, no damage, no story log');
  ok(h.x === L.hanky.x && h.z === L.hanky.z && h.y === 37 && h.vx === 0 && h.inv === L.stock && h.hp === S.HP_MAX, 'Hanky where he started, still, whole, ' + L.stock + ' blocks');
  ok(!h.stun && !h.ps && !h.slamCd, 'nothing carried over: no stun, no slam held, no wait');
  ok(!h.pj && !h.prevJump && !h.in.jump && !h.in.fire && !h.in.mz, 'no held movement, queued jump or fire on the new stage');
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

/* ---------------- the real sim, played as the session plays it ---------------- */

/* storyplay.js in Node: the world's log to the runner every step, Gary put
   back on the scene's spot when he is up, the scene watched for Hanky
   getting out, every line said at once, every scene built in place */
function play() {
  const { w, h, g } = world();
  const r = new Story.Runner({ rebellion: true });
  r.start();
  const T = { w, h, g, r, said: [], stages: [], anchor: null, scene: '', seen: {}, wasAway: false };
  T.step = (secs, each) => {
    for (let i = 0; i < Math.round(secs * 60); i++) {
      if (each) each(i);
      S.step(w, S.TICK);
      const o = Story.observe(S, w, { hanky: H, gary: G, epoch: r.epoch, wasAway: T.wasAway, anchor: T.anchor });
      T.wasAway = o.away;
      if (T.anchor && !(g.downT > 0) && o.ev.some(e => e.type === 'up')) Rebellion.put(S, w, g, T.anchor);
      if (T.scene) { const e = Rebellion.watch(T.scene, w, h, T.seen); if (e) o.ev.push(Object.assign(e, { epoch: r.epoch })); }
      T.take(r.batch(o.ev).concat(r.tick(S.TICK, {})));
      w.fx.length = 0; w.edits.length = 0;
    }
  };
  T.take = out => {
    for (const f of out) {
      if (f.do === 'seq') { T.said.push(f.name); T.take(r.dispatch({ type: 'talked', name: f.name })); }
      if (f.do === 'stage') {
        T.stages.push(f.stage);
        const l = Rebellion.load(S, w, f.stage, { hanky: h, gary: g }, r.detour);
        if (l.st) { T.anchor = l.st.stage === 'normal' ? null : l.st.anchor; T.scene = l.st.stage === 'normal' ? '' : l.st.stage; T.seen = {}; T.wasAway = false; }
        T.take(r.staged(f.stage, l.ok));
      }
    }
  };
  T.ui = cmd => T.take(r.dispatch({ type: 'ui', cmd }));
  /* stand next to Gary, facing him, and slam */
  T.slamGary = () => {
    h.x = g.x; h.z = g.z - 1.6; h.y = g.y - (T.scene === 'cage' ? 1 : 0); h.vx = h.vz = 0;
    h.in.ax = 0; h.in.ay = 0; h.in.az = 1;
    h.ps = true;
  };
  T.aim = (x, y, z) => { const dx = x - h.x, dy = y - (h.y + S.MUZZLE), dz = z - h.z, l = Math.hypot(dx, dy, dz); h.in.ax = dx / l; h.in.ay = dy / l; h.in.az = dz / l; };
  /* the two slams that bring the cage */
  T.cage = () => {
    T.step(0.5);
    T.slamGary(); T.step(1.2);
    T.slamGary(); T.step(1.4);
    return r.reb.stage === 'cage';
  };
  T.wall = () => {
    T.cage();
    T.slamGary(); T.step(1.2);
    return r.reb.stage === 'wall';
  };
  return T;
}
const C = Rebellion.CAGE;
const inCage = (x, z) => x > C.inside.x0 && x < C.inside.x1 && z > C.inside.z0 && z < C.inside.z1;

/* 2.2: real sim, not just synthetic runner events. The first swing from
   spawn misses; one later contact followed by a shot KO is normal practice.
   The contact fixture repositions Hanky next to Gary, as play() documents. */
{
  const T = play(), { h, g, r } = T;
  T.step(0.5);
  T.aim(g.x, g.y + 0.8, g.z); h.ps = true; T.step(1.3);
  ok(g.hp === S.HP_MAX && !r.facts.slamHitGary && r.reb.stage === 'none', '2.2 real miss at spawn leaves Gary and refusal count alone');
  T.slamGary(); T.step(0.3);
  ok(r.reb.stage === 'warned' && r.facts.slamHitGary && !r.reb.pending, '2.2 first real contact only warns after the miss');
  T.step(5, () => { T.aim(g.x, g.y + 0.8, g.z); h.in.fire = !r.facts.shotKoGary; });
  ok(r.facts.shotKoGary && r.step === 'TERRAIN' && !T.stages.length && !T.said.includes('RB_N02') && !T.said.includes('RB_N13'), '2.2 real shot KO after one slam continues normal practice, never the cage');
}

/* ---- into the cage, from real slams ---- */
{
  const T = play(), { w, h, g, r } = T;
  T.step(0.5);
  T.slamGary(); T.step(0.3);
  ok(r.reb.stage === 'warned' && T.said.indexOf('RB_N01') >= 0 && g.hp === S.HP_MAX - 30, 'the real sim: one slam lands (Gary at ' + g.hp + '), the warning');
  T.step(0.9);
  T.slamGary(); T.step(0.1);
  ok(T.said.indexOf('RB_N02') >= 0 && r.reb.pending, 'a second real slam, past the cooldown: "Right. I can fix this."');
  T.step(1.2);
  ok(T.stages.join() === 'cage' && r.reb.stage === 'cage' && r.detour, 'the swap, once: the cage stands');
  ok(T.said.indexOf('RB_N03') >= 0, 'NARRATOR "There. I\'ve made it simpler."');
  ok(r.view().obj === 'RB_H16' && r.step === 'SHOOT', 'the cage asks for a shot');
  /* R14: where everybody is, in clear air */
  ok(h.x === L.hanky.x && h.y === 37 && h.z === L.hanky.z && inCage(h.x, h.z) && !S.bodySolid(w, h), 'R14 Hanky on his mark, inside the cage, in clear air');
  ok(g.x === L.gary.x && g.y === 38 && g.z === L.gary.z && !S.bodySolid(w, g) && S.solidAt(w, 64, 37, 52), 'R14 Gary on his slab, one up, in clear air, standing on it');
  ok(g.hp === S.HP_MAX && h.hp === S.HP_MAX && h.inv === L.stock, 'R14 both whole; ' + L.stock + ' blocks, as in the yard');
  ok(h.home.x === L.hanky.x && g.home.x === L.gary.x && g.home.z === L.gary.z && T.anchor.y === 38, 'R14 homes and the reset spot are the scene\'s');
  /* the cage itself */
  let walls = 0, bad = 0, roof = 0;
  const B = C.shell;
  for (let y = B.y0; y < B.y1; y++) for (let z = B.z0; z < B.z1; z++) for (let x = B.x0; x < B.x1; x++) {
    const edge = x === B.x0 || x === B.x1 - 1 || z === B.z0 || z === B.z1 - 1, m = S.voxAt(w, x, y, z);
    if (edge && m) { walls++; if (m !== 8) bad++; }
    if (!edge && m) bad++;
  }
  for (let z = B.z0; z < B.z1; z++) for (let x = B.x0; x < B.x1; x++) if (S.voxAt(w, x, B.y1, z)) roof++;
  ok(walls === 4 * 8 * 6 - 5 && !bad && !roof, 'a cage of ' + walls + ' built blocks, seven across inside, six high, open on top, empty inside');
  let slit = 0;
  for (let x = C.slit.x0; x < C.slit.x1; x++) if (!S.voxAt(w, x, C.slit.y, C.slit.z) && S.voxAt(w, x, C.slit.y - 1, C.slit.z) && S.voxAt(w, x, C.slit.y + 1, C.slit.z)) slit++;
  ok(slit === 5, 'R11 the slit: five wide, one high, facing Gary, with wall under it and over it');
  /* R13: what the cage is made of */
  ok(S.MAT[8].hp === 5 && S.MAT[8].dig > 0 && S.MAT[6].hp === 4, 'R13 built blocks: five shots each, diggable; Gary\'s slab four (the sim\'s own numbers)');
  /* R12: nothing reaches Gary from inside but a shot */
  let near = 99;
  for (let x = C.inside.x0 + 0.35; x <= C.inside.x1 - 0.35; x += 0.05) for (let z = C.inside.z0 + 0.35; z <= C.inside.z1 - 0.35; z += 0.05) near = Math.min(near, Math.hypot(g.x - x, g.z - z));
  ok(near > S.SLAM_RANGE + 4, 'R12 the closest Hanky can stand to Gary inside is ' + near.toFixed(2) + ' blocks: no slam reaches (' + S.SLAM_RANGE + ')');
  h.x = 64.5; h.z = C.inside.z1 - 0.36; h.in.ax = 0; h.in.ay = 0; h.in.az = 1; h.ps = true;
  const hp0 = g.hp;
  T.step(0.2);
  ok(g.hp === hp0 && r.reb.stage === 'cage', 'R12 a slam at the front wall toward him: Gary untouched, still the cage');
}

/* ---- R11: through the slit, and not through it ---- */
{
  const T = play(), { w, h, g, r } = T;
  ok(T.cage(), '(into the cage)');
  /* the shot, aimed anywhere at Gary, from his mark and from most of the cage */
  const spots = [[64.5, 41.5], [62.5, 39.5], [66.5, 43.5], [67.5, 38.5], [63.5, 44.5]];
  let clean = 0, tries = 0;
  for (const [x, z] of spots) for (const off of [0.15, 0.5, 0.8, 1.2, 1.5]) {
    const U = play(); U.cage();
    U.h.x = x; U.h.z = z; U.h.vx = U.h.vz = 0;
    const hp0 = U.g.hp;
    U.step(0.5, () => { U.aim(U.g.x, U.g.y + off, U.g.z); U.h.in.fire = true; });
    tries++;
    if (U.g.hp < hp0 && U.w.bdmg.size === 0 && U.r.reb.stage === 'cage') clean++;
  }
  ok(clean === tries, 'R11 shots from ' + spots.length + ' spots in the cage, at five heights on Gary: every one hits him, no block of the cage is touched (' + clean + '/' + tries + ')');
  /* the tank does not go through it */
  let far = 0;
  T.step(4, i => { h.in.mx = 0; h.in.mz = 1; if (i % 30 === 0) h.pj = true; far = Math.max(far, h.z); });
  h.in.mz = 0;
  ok(far < C.inside.z1 && inCage(h.x, h.z), 'R11 driving and jumping at the slit for 4 s: still inside (got to z ' + far.toFixed(2) + ', the wall is at ' + C.inside.z1 + ')');
  /* and no double jump goes over the top */
  h.x = 64.5; h.z = 41.5; h.vx = h.vz = 0; T.step(0.3);
  let top = 0;
  T.step(2, i => { if (i === 0) h.pj = true; if (i === 18) h.pj = true; top = Math.max(top, h.y); });
  ok(top - 37 < 6 && inCage(h.x, h.z), 'a double jump rises ' + (top - 37).toFixed(2) + ' blocks; the walls are 6');
  /* the easy way: hold fire on him from the mark */
  h.x = L.hanky.x; h.z = L.hanky.z; h.vx = h.vz = 0; T.step(0.2);
  T.step(4, () => { if (!(g.downT > 0)) { T.aim(g.x, g.y + 0.8, g.z); h.in.fire = true; } else h.in.fire = false; });
  h.in.fire = false;
  ok(r.facts.shotKoGary && T.said.indexOf('RB_N13') >= 0, 'shooting through the slit knocks him out: "Finally."');
  ok(T.stages.join() === 'cage,normal' && r.reb.stage === 'done' && r.reb.outcome === 'shot' && !T.anchor, 'then the yard');
  ok(Buffer.compare(Buffer.from(w.vox), Buffer.from(Story.c01Vox(S))) === 0, 'no cage left in it');
  ok(r.step === 'TERRAIN' && r.facts.slamHitGary, 'the shot and the slam done: on to the terrain');
}

/* ---- out of the cage: a slam under the slit ---- */
{
  const T = play(), { w, h, g, r } = T;
  ok(T.cage(), '(into the cage)');
  h.x = 64.5; h.z = C.inside.z1 - 0.4; h.vx = h.vz = 0; T.step(0.1);
  h.in.ax = 0; h.in.ay = 0; h.in.az = 1; h.ps = true;
  T.step(0.3);
  let hole = 0;
  for (let x = C.slit.x0; x < C.slit.x1; x++) if (!S.voxAt(w, x, C.slit.y - 1, C.slit.z)) hole++;
  ok(hole >= 2, 'a slam at the wall under the slit opens it to the floor (' + hole + ' wide, two high with the slit)');
  ok(!T.said.some(n => n === 'RB_N04' || n === 'RB_N05'), 'nothing said while he is still in');
  T.step(1.5, () => { h.in.mx = 0; h.in.mz = 1; });
  h.in.mz = 0;
  ok(!inCage(h.x, h.z) && T.said.indexOf('RB_N04') >= 0 && T.said.indexOf('RB_N05') < 0, 'he drives out: "That wasn\'t the idea." (no shot broke it)');
  T.step(1);
  ok(T.stages.join() === 'cage' && r.reb.stage === 'cage', 'getting out moves nothing on: only a slam on Gary does');
  T.slamGary(); T.step(0.2);
  ok(r.reb.pending && r.reb.pending.to === 'wall', 'out, he slams Gary on his slab: the wall is asked for');
  T.step(1.5);
  ok(T.stages.join() === 'cage,wall' && r.reb.stage === 'wall' && count(T.said, 'RB_N06') === 1, 'the wall takes the place of the cage, one line on entry');
  ok(!S.voxAt(w, 60, 38, 41) && h.x === L.hanky.x && h.z === L.hanky.z && g.x === L.gary.x && g.y === 38, 'no cage left, both tanks back on their marks');
  ok(!r.facts.shotKoGary && r.step === 'SHOOT', 'KNOCK OUT GARY, still to do');
}

/* ---- out of the cage: shoot it ---- */
{
  const T = play(), { w, h, r } = T;
  ok(T.cage(), '(into the cage)');
  T.step(2, () => { T.aim(64.5, 37.5, 45.5); h.in.fire = true; });
  h.in.fire = false;
  ok(!S.voxAt(w, 64, 37, 45), 'five shots break the block under the slit');
  T.step(1.5, () => { h.in.mx = 0; h.in.mz = 1; });
  h.in.mz = 0;
  ok(!inCage(h.x, h.z) && T.said.indexOf('RB_N05') >= 0 && T.said.indexOf('RB_N04') < 0, 'out through it: "That was not the part you were supposed to shoot."');
}

/* ---- out of the cage: build over it ---- */
{
  const T = play(), { w, h, r } = T;
  ok(T.cage(), '(into the cage)');
  const a = S.anchorOf(h, 1);
  const rej = S.build(w, h, 3, a[0], a[1], a[2], 1, S.plan(w, 3, a[0], a[1], a[2], 1, w.players), w.players, {});
  ok(!rej.length && h.inv === L.stock - 9, 'STAIRS in the cage: nine blocks');
  T.step(5, i => {
    h.in.mx = 0; h.in.mz = 1;
    if (h.onGround && i % 20 === 0) h.pj = true;
    else if (!h.onGround && Math.abs(h.vy) < 0.5 && h.y > 39.5) h.pj = true;
  });
  h.in.mz = 0;
  ok(!inCage(h.x, h.z) && T.said.indexOf('RB_N04') >= 0, 'up the stairs and a double jump over the wall: out, "That wasn\'t the idea."');
  T.slamGary(); T.step(0.2);
  ok(r.reb.pending && r.reb.pending.to === 'wall', 'and the slam on Gary moves it on, the same as any other way out');
}

/* ---- RESET STAGE, and Gary coming back to his slab ---- */
{
  const T = play(), { w, h, g, r } = T;
  ok(T.cage(), '(into the cage)');
  h.x = 64.5; h.z = C.inside.z1 - 0.4; h.vx = h.vz = 0; T.step(0.1);
  h.in.ax = 0; h.in.ay = 0; h.in.az = 1; h.ps = true; T.step(0.3);
  T.step(1.5, () => { h.in.mx = 0; h.in.mz = 1; });
  h.in.mz = 0; h.inv = 4;
  ok(!inCage(h.x, h.z) && T.said.indexOf('RB_N04') >= 0, '(out, by a slam)');
  T.ui('resetStage');
  let walls = 0;
  const B = C.shell;
  for (let y = B.y0; y < B.y1; y++) for (let z = B.z0; z < B.z1; z++) for (let x = B.x0; x < B.x1; x++) if (S.voxAt(w, x, y, z) === 8) walls++;
  ok(walls === 187 && inCage(h.x, h.z) && h.x === L.hanky.x && h.inv === L.stock && r.reb.stage === 'cage', 'RESET STAGE: the cage whole again, Hanky in it on his mark, his blocks back');
  ok(T.said.filter(n => n === 'RB_N03').length === 1, 'nothing said again for a reset');
  T.step(0.6, () => { h.in.mx = 0; h.in.mz = 1; });
  ok(inCage(h.x, h.z), 'and it holds him again');
  /* Gary down by something else: he comes back on his slab, not beside it */
  S.hurt(w, g, 500, 0, g.x, g.y, g.z, 'test');
  ok(g.downT > 0, '(Gary knocked out, not by Hanky)');
  T.step(S.DOWN_TIME + 0.3);
  ok(!(g.downT > 0) && g.x === L.gary.x && g.y === 38 && g.z === L.gary.z && r.reb.stage === 'cage', 'R14 back on his feet exactly on his slab');
}

/* A block Hanky put in the cage, or in its slit, isn't the cage. */
{
  const { w, h } = world(), mem = {};
  w.fx.push(['break', 64, 37, 43, 8], ['break', 64, 38, 45, 8]);
  Rebellion.watch('cage', w, h, mem);
  h.z = 46;
  ok(Rebellion.watch('cage', w, h, mem).how === '', 'breaking a build inside the cage or in the slit does not earn the shot reaction');
}

/* ---- D04: the wall, the way through and the way over ---- */
{
  const { w, h } = world(), mem = {};
  const at = (z, y) => { h.z = z; h.y = y; return Rebellion.watch('wall', w, h, mem); };
  ok(!at(45.5, 35) && !at(44, 35) && !at(45.5, 43) && at(46.5, 43).how === '',
     'backing out of a tunnel and going over the top earns the alternate line');
  ok(!at(45.5, 35) && !at(46.5, 35), 'returning through the wall cannot change the first crossing');
}

{
  const T = play(), { w, h, g, r } = T;
  ok(T.wall(), 'D04 slam Gary after the cage: the wall stands');
  const W = Rebellion.WALL, B = W.shell;
  let rock = 0, gaps = 0;
  for (let z = B.z0; z < B.z1; z++) for (let x = B.x0; x < B.x1; x++) {
    if (x > B.x0 && x < B.x1 - 1 && z > B.z0 && z < B.z1 - 1) continue;
    for (let y = B.y0; y < B.y1; y++) {
      if (S.voxAt(w, x, y, z) === 5) rock++;
      else if (z === 45 && y === 38 && x >= 62 && x <= 66 && !S.voxAt(w, x, y, z)) gaps++;
    }
  }
  ok(rock === (2 * 18 + 2 * 10) * 6 - 5 && gaps === 5, 'R11 six-high rock all the way around with the same five-wide slit');
  ok(!S.bodySolid(w, h) && !S.bodySolid(w, g) && h.y === 37 && g.y === 38 && T.anchor.y === 38 && h.inv === 30, 'R14 clear starts, the slab and full stock');
  ok(r.view().obj === 'RB_H16' && r.view().hint === 'C01_H05', 'D04 shooting is still the opening instruction');
  r.tick(7, { buildSlot: true });
  ok(r.view().hint === 'C01_H05', 'selecting a tool at the wall keeps the shooting instruction');
  r.tick(9, {});
  ok(r.view().hint === 'C01_H05' && r.view().obj === 'RB_H16', 'waiting at the wall leaves the way out undisclosed');
  T.step(1.6, () => { T.aim(64.5, 37.5, 45.5); h.in.fire = true; });
  h.in.fire = false;
  ok(h.fireCd > 0 && S.voxAt(w, 64, 37, 45) === 5 && !w.bdmg.size && g.hp === S.HP_MAX, 'R13 repeated shots leave the rock untouched');
  ok(!S.dig(w, h, 64, 37, 45) && h.inv === L.stock, 'R13 DIG cannot collect rock within reach');
  T.step(0.35, () => { h.in.mz = 1; });
  h.in.mz = 0; h.ps = true; T.step(0.3);
  ok(h.slamCd > 0 && S.voxAt(w, 64, 37, 45) === 5 && g.hp === S.HP_MAX && !r.reb.pending, 'R12/R13 slamming the rock cannot break it or reach Gary');
  T.ui('resetStage');
  T.step(4, () => { T.aim(g.x, g.y + 0.8, g.z); h.in.fire = !(g.downT > 0); });
  h.in.fire = false;
  ok(r.reb.outcome === 'shot' && r.step === 'TERRAIN' && !r.facts.digCollected && T.said.includes('RB_N13'), 'R08 fire through the wall slit: Finally, back to ordinary practice');
  ok(!T.said.includes('RB_N07') && !T.said.includes('RB_N08') && !T.anchor && !S.voxAt(w, 64, 37, 45), 'no escape line or wall left behind');
}

/* From the wall spawn, only movement, DIG, jump and SLAM. */
{
  const T = play(), { w, h, g, r } = T;
  T.wall();
  const fresh = w.vox.slice();
  const drive = secs => { h.in.mz = 1; T.step(secs); h.in.mz = 0; T.step(0.2); };
  drive(1);
  ok(h.y === 35 && h.z > 44 && h.z < 45 && h.onGround, 'R15 the trench catches Hanky at the dirt ridge');
  ok(S.canDig(w, 64, 35, 45) && S.dig(w, h, 64, 35, 45), 'R15 a reachable dirt block under the rock');
  drive(1);
  ok(h.z > 48 && h.y === 35 && !S.bodySolid(w, h) && r.reb.wallRoute === 'under', 'R15 drove under and out the other side');
  ok(h.inv === L.stock + 1 && r.facts.digCollected && !r.facts.reachedClearing, 'one more block, only the real dig counts');
  T.step(16);
  ok(!r.reb.pending && !T.said.includes('RB_N07') && r.view().hint === 'C01_H05', 'on the far side: no more hint and no escape line until the slam');
  const epoch = r.epoch;
  T.ui('resetStage');
  ok(r.epoch === epoch + 1 && !r.reb.wallRoute && !T.seen.out && count(T.said, 'RB_N06') === 1, 'reset clears the crossing and does not repeat the wall line');
  ok(!Buffer.compare(fresh, w.vox) && h.inv === L.stock && h.y === 37 && g.y === 38 && r.facts.digCollected, 'reset restores terrain and stock while keeping real practice facts');
  drive(1); S.dig(w, h, 64, 35, 45); drive(1);
  h.pj = true; drive(0.6); T.step(0.3);
  ok(h.onGround && h.y >= 37 && h.z >= g.z - S.SLAM_RANGE && h.z < g.z && !S.bodySolid(w, h), 'R15 one jump out of the trench, beside Gary');
  T.aim(g.x, g.y + 0.8, g.z); h.ps = true; T.step(0.15);
  ok(g.hp < S.HP_MAX && count(T.said, 'RB_N07') === 1 && !T.said.includes('RB_N08'), 'tunnel then real slam: the ground line, just once');
  T.step(1);
  ok(T.stages.join() === 'cage,wall,wall,gap' && T.said.includes('RB_N09') && r.reb.stage === 'gap', 'tunnel then slam brings up the gap');
  ok(r.step === 'SHOOT' && r.facts.digCollected && !r.facts.shotKoGary, 'real practice facts survive the wall-to-gap transition');
  const pad = Rebellion.GAP;
  const freshGap = w.vox.slice();
  drive(1.9);
  ok(h.onGround && h.y < pad.top - 2 && r.view().hint === 'RB_H11' && !T.said.includes('RB_N10'), 'a fall lands on playable ground and explains reset');
  T.ui('resetStage'); T.step(0.1);
  ok(h.inv === 63 && h.y === pad.top && g.y === pad.top && !Buffer.compare(freshGap, w.vox) && r.view().hint !== 'RB_H11', 'reset restores the pads and removes the recovery hint');
  r.tick(16, {});
  ok(r.view().obj === 'RB_H16' && r.view().hint === 'C01_H05', 'waiting on the pad reveals only the shooting order');
  r.tick(7, { buildSlot: true });
  ok(r.view().hint === 'C01_H05' && !T.said.includes('RB_N10'), 'a selected tool earns no advice or reaction');
  T.take(r.dispatch({ type: 'build', ok: false, reason: 'material' }));
  ok(r.view().hint === 'RB_H11', 'insufficient stock: show how to recover');
  for (let z = pad.near[1]; z < pad.far[0]; z += 3) {
    h.in.mz = 1;
    T.step(1, () => { if (h.z >= z - 1.1) h.in.mz = 0; });
    const a = S.anchorOf(h, 1);
    const claim = S.plan(w, 2, ...a, 1, w.players);
    ok(h.onGround && h.y === pad.top && a[2] === z && claim.length === 9, 'a legal three-wide FLOOR from the preceding surface at ' + z);
    S.build(w, h, 2, ...a, 1, claim, w.players, {});
  }
  drive(0.80);
  ok(h.inv === 18 && h.onGround && h.z >= pad.far[0] && count(T.said, 'RB_N10') === 1 && !r.reb.pending, 'five FLOORs cross the gap with two spare pieces; arrival alone does not advance');
  r.tick(16, {});
  ok(r.view().hint === 'C01_H05', 'on the far pad the narrator still wants the shot');
  T.aim(g.x, g.y + 0.8, g.z); h.ps = true; T.step(1.2);
  ok(r.advanced && T.said.includes('gap_reply') && r.view().obj === 'RB_H01', 'a real slam earns the advanced encounter');
  ok(!Buffer.compare(w.vox, Story.c01Vox(S)) && h.inv === 45 && r.step === 'PREPARE' && !r.facts.shotKoGary && !r.facts.chapterComplete, 'clearing ready without awarding the shot or chapter');
}

{
  const T = play(), { w, h, g, r } = T;
  T.wall();
  const a = S.anchorOf(h, 1);
  const rej = S.build(w, h, 3, ...a, 1, S.plan(w, 3, ...a, 1, w.players), w.players, {});
  ok(!rej.length && h.inv === L.stock - 9, 'R09 the stairs fit between Hanky and the wall');
  let top = h.y;
  T.step(3, i => {
    h.in.mz = h.z < 49.6 ? 1 : 0;
    if (h.onGround && h.y >= 40 && h.z < 45) h.pj = true;
    if (!h.onGround && Math.abs(h.vy) < 0.5 && h.y > 41 && h.z < 45) h.pj = true;
    top = Math.max(top, h.y);
  });
  ok(top > 43 && h.z > 46 && r.reb.wallRoute === 'other' && !r.facts.digCollected, 'R09 stairs and double jump clear the rock without digging');
  ok(!r.facts.reachedClearing, 'standing on top of the wall is not reaching the clearing');
  T.aim(g.x, g.y + 0.8, g.z); h.ps = true; T.step(0.2);
  ok(g.hp < S.HP_MAX && count(T.said, 'RB_N08') === 1 && !T.said.includes('RB_N07'), 'over and slam: the alternate line only');
  T.step(1);
  ok(r.reb.stage === 'gap' && !r.facts.shotKoGary, 'either wall route reaches the gap');
  T.step(4, () => { T.aim(g.x, g.y + 0.8, g.z); h.in.fire = !(g.downT > 0); });
  ok(r.reb.outcome === 'shot' && r.step === 'TERRAIN' && !T.said.includes('gap_reply'), 'shoot across the gap from spawn to continue ordinary practice');
}

/* Launch at full speed from the last supported position. Sweep the timing
   of the second jump, including late jumps made below the deck. */
{
  const { w, h } = world(), pad = Rebellion.GAP;
  const st = Rebellion.build(S, w, 'gap');
  let farthest = 0;
  for (let second = 1; second < 90; second++) {
    Rebellion.put(S, w, h, st.hanky);
    const start = pad.near[1] + h.hw - 0.001;
    h.z = start; h.in.mz = 1; h.vz = S.SPD; h.onGround = true; h.jumps = 1;
    for (let frame = 0; frame < 150; frame++) {
      S.movePlayer(w, h, S.TICK, { jump: frame === 0 || frame === second });
      if (h.onGround) break;
      if (h.y >= pad.top) farthest = Math.max(farthest, h.z + h.hw - pad.near[1]);
    }
  }
  ok(farthest > 9 && farthest < pad.far[0] - pad.near[1], 'full-speed double jump reaches at most ' + farthest.toFixed(1) + ' blocks beyond the near pad including body overlap; the gap is 15');
}

/* Advanced attempts use the ordinary scheduler with their own roster.
   A failed attempt can never satisfy the next one's victory condition. */
{
  const t = mk(true), r = t.r;
  into(t, 'gap');
  t.slam(); t.talked('gap_reply'); t.tick(1);
  const start = () => {
    t.ui('now'); t.tick(0.1);
    const spawn = t.log.fx.filter(f => f.do === 'spawn').pop();
    return spawn.roster;
  };
  t.ui('ready'); t.ui('ready');
  ok(count(t.log.fx.map(f => f.do), 'checkpoint') === 1, 'one checkpoint for repeated advanced READY');
  t.ev('checkpoint', { ok: true });
  const roster = start();
  ok(roster.map(e => e.kind).sort().join() === 'brute,flyer,hopper,hopper,walker,walker,walker,walker,walker', 'the complete authored mix');
  t.ev('spawned', { ids: [8, 8, 9] });
  ok(t.log.fx.some(f => f.do === 'despawn') && r.enc.state === 'SPAWNING', 'an incomplete advanced roster is removed before retry');
  const ids = roster.map((_, i) => 100 + i);
  t.ev('spawned', { ids });
  t.ev('resolved', { id: 8 });
  t.ev('lost', { id: ids[8] });
  ids.slice(0, 8).forEach(id => t.ev('resolved', { id }));
  ok(!r.facts.chapterComplete && r.view().left === 1 && r.enc.lost, 'a lost enemy and an unrelated kill never clear the wave');
  t.batch([{ type: 'resolved', id: ids[8] }, { type: 'ko', who: 'hanky' }]);
  ok(r.failed && !r.facts.chapterComplete && r.view().modal.buttons.map(b => b.id).join() === 'retry,rework,normalTutorial,menu', 'knockout wins over simultaneous last kill');
  const old = r.epoch;
  r.restored();
  t.take(r.batch([{ type: 'resolved', id: ids[8], epoch: old }]));
  ok(r.advanced && r.epoch > old && r.enc.resolved.length === 0 && !r.facts.shotKoGary, 'retry keeps the challenge and rejects old events');
  start(); t.ev('spawned', { ids });
  ids.forEach(id => t.ev('resolved', { id }));
  t.ev('resolved', { id: ids[8] });
  ok(r.facts.chapterComplete && r.reb.outcome === 'won' && count(t.log.fx.map(f => f.do), 'result') === 1, 'all nine resolved alive commit one result');

  const { w, h } = world();
  h.x = roster[0].x; h.z = roster[0].z;
  const spawned = Story.spawnRoster(S, w, roster);
  ok(spawned.length === 9 && new Set(spawned).size === 9 && w.enemies.every(e => !S.bodySolid(w, e) && Math.hypot(e.x - h.x, e.z - h.z) >= 3), 'all arrivals fit, even with Hanky on an authored spawn');
  const flyer = w.enemies.find(e => e.kind === 'flyer');
  ok(flyer.y === Story.groundAt(S, w, flyer.x, flyer.z) + 5, 'the flyer starts airborne');
}

/* 2.3 injected encounter races: a lost actor is irrecoverable for this
   attempt, a repeated spawn receipt cannot remove active actors and an
   abandoned partial spawn's resolutions never carry into the retry. */
{
  const t = mk(true), r = t.r;
  into(t, 'gap'); t.slam(); t.talked('gap_reply'); t.tick(1);
  function start() { t.ui('ready'); t.ev('checkpoint', { ok: true }); t.ui('now'); t.tick(0.1); }
  start();
  const ids = Array.from({length: 9}, (_, i) => 500+i);
  t.ev('spawned', { ids });
  const before = t.log.fx.length;
  t.ev('spawned', { ids: ids.concat(999) });
  ok(t.log.fx.slice(before).filter(f => f.do === 'despawn').every(f => f.ids.every(id => !ids.includes(id))) &&
    t.log.fx.slice(before).some(f => f.do === 'despawn' && f.ids.includes(999)), '2.3 duplicate spawn receipt cannot despawn registered enemies');
  t.ev('lost', { id: ids[8] });
  ids.forEach(id => t.ev('resolved', {id}));
  ok(!r.facts.chapterComplete && r.enc.lost && r.view().left === 1 && r.step === 'WAVE_1', '2.3 late resolution of a lost actor cannot clear or show zero remaining');
  t.ui('restart'); t.ui('yes'); r.restored(); t.ui('now'); t.tick(0.1);
  t.ev('resolved', { id: ids[0] }); t.ev('spawned', { ids: ids.slice(0, 3) });
  t.ev('spawned', { ids });
  ok(r.enc.state === 'ACTIVE' && r.enc.resolved.length === 0, '2.3 rejected partial spawn cannot lend an early resolution to the complete roster');
  const epoch = r.epoch;
  t.ui('restart'); t.ui('yes'); r.restored(); t.ui('now'); t.tick(0.1);
  t.ev('lost', { id: ids[8] }); t.ev('resolved', { id: ids[8] }); t.ev('spawned', { ids });
  ids.slice(0,8).forEach(id => t.ev('resolved', { id }));
  ok(r.epoch > epoch && r.enc.lost && !r.facts.chapterComplete && r.view().left === 1, '2.3 loss during registration is not a kill or false clear');
  t.ui('restart'); t.ui('yes'); r.restored(); t.ui('now'); t.tick(0.1);
  t.ev('spawned', { ids: [] }); t.ev('spawned', { ids: ids.slice(0,1) });
  ok(r.enc.state === 'FAILED' && !r.facts.chapterComplete && ids.every(id=>!r.enc.resolved.includes(id)) && r.view().buttons.some(b=>b.id==='normalTutorial'), '2.3 bounded failed spawn has no result and a normal exit');
}
