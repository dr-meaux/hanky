/* The chapter's runner on its own: facts only from confirmed events, early
   actions counted, skip without fake facts, READY and START NOW once, the
   encounter's roster and spawn ack, a knockout in the same step as the
   last kill being a retry, stale epochs dropped, and progress that
   survives broken storage. No sim, no browser: events in, effects out. */
'use strict';
const fs = require('fs'), path = require('path');
const Story = require('../game/story.js'), Cues = require('../game/cues.js');
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const has = (fx, d) => fx.some(f => f.do === d);
const count = (fx, d) => fx.filter(f => f.do === d).length;

function toPrepare(r) {
  r.start();
  r.dispatch({ type: 'near' });
  r.dispatch({ type: 'ko', who: 'gary', by: 'hanky', kind: 'shot' });
  r.dispatch({ type: 'hit', kind: 'slam', real: 30 });
  r.dispatch({ type: 'dig' });
  r.dispatch({ type: 'region', id: 'clearing' });
  return r;
}
function toWave(r) {
  toPrepare(r);
  r.dispatch({ type: 'ui', cmd: 'ready' });
  r.dispatch({ type: 'checkpoint', ok: true });
  r.dispatch({ type: 'ui', cmd: 'now' });
  const fx = r.tick(0.016);
  r.dispatch({ type: 'spawned', ids: [11, 12, 13, 14] });
  return fx;
}

/* ---- the practice ---- */
{
  const r = new Story.Runner();
  r.start();
  ok(r.step === 'MEET' && r.view().offer === 'C01_G02', 'start: MEET, and Gary offers "Try it on me." at once');
  ok(r.start().length === 0 && r.started, 'start twice: nothing the second time');
  r.dispatch({ type: 'near' });
  ok(r.facts.metGary && r.step === 'SHOOT', 'walking up to Gary meets him; next: knock him out');
  r.dispatch({ type: 'hit', kind: 'shot', real: 10 });
  ok(r.step === 'SHOOT' && !r.facts.shotKoGary, 'a shot that hits is not yet a knockout');
  r.dispatch({ type: 'ko', who: 'gary', by: 'hanky', kind: 'slam' });
  ok(!r.facts.shotKoGary && r.step === 'SHOOT', 'a knockout by a slam is not the shot knockout the step asks for');
  r.dispatch({ type: 'ko', who: 'gary', by: '', kind: 'shot' });
  ok(!r.facts.shotKoGary, 'a knockout by somebody else does not count');
  r.dispatch({ type: 'ko', who: 'gary', by: 'hanky', kind: 'shot' });
  ok(r.facts.shotKoGary && r.step === 'SLAM', "Hanky's shot knocks him out: next, the slam");
  ok(r.view().offer === '', 'the offer has been taken up: it goes');
  r.dispatch({ type: 'hit', kind: 'slam', real: 0 });
  ok(r.step === 'SLAM', 'a slam that bounces off (Gary just back) does not count');
  r.dispatch({ type: 'hit', kind: 'slam', real: 30 });
  ok(r.facts.slamHitGary && r.step === 'TERRAIN', 'a real slam hit: next, the terrain');
  ok(r.view().obj === 'C01_H10' && r.view().hint === 'C01_H11', 'terrain: REACH THE OPEN GROUND, with the jump hint');
  r.dispatch({ type: 'jump', n: 1 });
  ok(r.view().hint === 'C01_H11', 'one ordinary jump does not take the double-jump hint away');
  r.dispatch({ type: 'jump', n: 2 });
  ok(r.facts.doubleJumpSeen && r.view().hint === '', 'a double jump does');
  r.dispatch({ type: 'dig' });
  ok(r.step === 'TERRAIN' && r.view().obj === 'C01_H10', 'digging first is kept; the open ground is still wanted');
  r.dispatch({ type: 'region', id: 'clearing' });
  ok(r.step === 'PREPARE' && r.view().obj === 'C01_H16', 'both done, in either order: PREPARE YOUR DEFENCE');
  ok(r.view().buttons.some(b => b.id === 'ready' && b.primary), 'READY is offered, as the main button');
  ok(!r.view().buttons.some(b => b.id === 'skip'), 'SKIP PRACTICE is gone once the practice is');
}

/* ---- early actions count ---- */
{
  const r = new Story.Runner();
  r.start();
  r.dispatch({ type: 'hit', kind: 'slam', real: 30 });
  ok(r.facts.metGary && r.facts.slamHitGary && r.step === 'SHOOT', 'a slam before anything: Gary is met, the slam is kept, the shot is still wanted');
  r.dispatch({ type: 'region', id: 'clearing' });
  r.dispatch({ type: 'dig' });
  r.dispatch({ type: 'ko', who: 'gary', by: 'hanky', kind: 'shot' });
  ok(r.step === 'PREPARE', 'with the slam, the ground and the dig done early, the shot knockout goes straight to PREPARE');
  ok(r.committed.join() === 'MEET,SHOOT,SLAM,TERRAIN', 'every step committed once, in order');
}

/* ---- D01: Gary's offer, and the intro giving way ---- */
{
  const r = new Story.Runner();
  r.start();
  ok(r.view().offer === 'C01_G02', "D01: the offer is there from the start, beside the intro");
  let fx = r.dispatch({ type: 'hit', kind: 'shot', real: 0 });
  ok(r.view().offer === 'C01_G02' && !has(fx, 'shortIntro'), 'D01: a hit that bounces off takes nothing up');
  fx = r.dispatch({ type: 'hit', kind: 'shot', real: 10 });
  ok(r.view().offer === '' && count(fx, 'shortIntro') === 1, 'D01: the first real hit takes the offer up, and the intro gives way to its recap');
  ok(r.step === 'SHOOT' && !r.facts.shotKoGary, 'D01: one hit is still not the knockout the step asks for');
  fx = r.dispatch({ type: 'hit', kind: 'shot', real: 10 });
  ok(!has(fx, 'shortIntro'), 'D01: only once');
  const s = new Story.Runner();
  s.start();
  fx = s.dispatch({ type: 'hit', kind: 'slam', real: 30 });
  ok(s.view().offer === '' && has(fx, 'shortIntro') && fx.some(f => f.do === 'seq' && f.name === 'C01_N08'), 'D01: a real slam does the same, and its own line still comes');
  const u = new Story.Runner();
  u.start();
  u.dispatch({ type: 'near' });
  ok(u.step === 'SHOOT' && u.view().offer === 'C01_G02', 'D01: walking up to him keeps the offer up: he has not been hit');
}

/* ---- skip ---- */
{
  const r = new Story.Runner();
  r.start();
  r.dispatch({ type: 'ui', cmd: 'skip' });
  ok(r.confirm === 'skip' && r.view().modal && r.view().modal.text === 'M01_H12', 'SKIP PRACTICE asks first');
  r.dispatch({ type: 'ui', cmd: 'back' });
  ok(!r.confirm && r.step === 'MEET', 'BACK leaves it be');
  r.dispatch({ type: 'ui', cmd: 'skip' });
  const fx = r.dispatch({ type: 'ui', cmd: 'yes' });
  ok(r.step === 'PREPARE' && r.facts.skipped, 'confirmed: straight to PREPARE');
  ok(!r.facts.metGary && !r.facts.shotKoGary && !r.facts.slamHitGary && !r.facts.digCollected, 'no practice facts are made up');
  ok(fx.findIndex(f => f.do === 'hush') === 0 && fx.some(f => f.do === 'say' && f.cue === 'M01_H15'), 'what was being said is dropped; who Gary is, said once anyway');
  ok(r.view().offer === '', 'and Gary no longer offers');
  r.dispatch({ type: 'ko', who: 'gary', by: 'hanky', kind: 'shot' });
  ok(!r.facts.shotKoGary, 'practice events after the practice change nothing');
}

/* ---- READY, the checkpoint, the countdown ---- */
{
  const r = toPrepare(new Story.Runner());
  let fx = r.dispatch({ type: 'ui', cmd: 'ready' });
  ok(has(fx, 'removeGary') && has(fx, 'heal') && has(fx, 'checkpoint'), 'READY: Gary away, Hanky mended, checkpoint asked for');
  ok(r.dispatch({ type: 'ui', cmd: 'ready' }).length === 0, 'READY again: nothing (once only)');
  ok(r.step === 'PREPARE', 'no countdown before the checkpoint holds');
  r.dispatch({ type: 'checkpoint', ok: true });
  ok(r.step === 'COUNTDOWN' && r.countdown === 10, 'checkpoint taken: ten seconds');
  ok(r.view().obj === 'C01_H23' && r.view().objArgs.seconds === 10, 'WAVE 1 IN 10');
  r.tick(3.2);
  ok(r.view().objArgs.seconds === 7, 'and it counts down');
  r.dispatch({ type: 'ui', cmd: 'now' });
  fx = r.tick(0.016);
  ok(count(fx, 'spawn') === 1 && fx[0].roster.length === 4 && fx[0].roster.every(e => e.kind === 'walker'), 'START NOW: exactly four walkers asked for');
  r.dispatch({ type: 'ui', cmd: 'now' });
  ok(count(r.tick(0.016), 'spawn') === 0, 'START NOW again, and more time: no second spawn');
}
{
  const r = toPrepare(new Story.Runner());
  r.dispatch({ type: 'ui', cmd: 'ready' });
  r.dispatch({ type: 'checkpoint', ok: false });
  ok(r.step === 'PREPARE' && !r.facts.readyPressed && r.view().hint === 'M01_H17', 'a checkpoint that fails: no wave, back to preparing, and it says so');
  const fx = r.dispatch({ type: 'ui', cmd: 'ready' });
  ok(has(fx, 'checkpoint'), 'READY can be pressed again');
}

/* ---- the encounter ---- */
{
  const r = toPrepare(new Story.Runner());
  r.dispatch({ type: 'ui', cmd: 'ready' });
  r.dispatch({ type: 'checkpoint', ok: true });
  r.dispatch({ type: 'ui', cmd: 'now' });
  r.tick(0.016);
  r.dispatch({ type: 'resolved', id: 12 });
  let fx = r.dispatch({ type: 'spawned', ids: [11, 12, 13] });
  ok(has(fx, 'despawn') && has(fx, 'spawn') && r.enc.state === 'SPAWNING', 'three of four came: cleared away and tried again');
  /* The real sim allocates new ids on retry of a partial spawn. Only
     an early resolution for the newly accepted batch may count. */
  r.dispatch({ type: 'resolved', id: 22 });
  fx = r.dispatch({ type: 'spawned', ids: [21, 22, 23, 24] });
  ok(r.enc.state === 'ACTIVE' && r.step === 'WAVE_1' && r.view().obj === 'C01_H25', 'all four: SURVIVE WAVE 1');
  ok(r.enc.resolved.join() === '22', 'an early kill in the accepted batch is kept; the abandoned batch is not');
  r.dispatch({ type: 'resolved', id: 99 });
  r.dispatch({ type: 'resolved', id: 22 });
  ok(r.enc.resolved.length === 1, 'kills of strangers, and the same kill twice, are ignored');
  r.dispatch({ type: 'lost', id: 23 });
  ok(r.enc.lost && r.view().hint === 'M01_H13' && r.step === 'WAVE_1', 'one of them gone without a kill: not counted, and "Restart checkpoint" is suggested');
}
{
  const r = new Story.Runner();
  toWave(r);
  r.dispatch({ type: 'resolved', id: 11 }); r.dispatch({ type: 'resolved', id: 12 }); r.dispatch({ type: 'resolved', id: 13 });
  ok(r.step === 'WAVE_1', 'three of four: still on');
  const fx = r.dispatch({ type: 'resolved', id: 14 });
  ok(r.step === 'RESULT' && count(fx, 'result') === 1 && r.facts.chapterComplete, 'the fourth: chapter complete, once');
  ok(r.dispatch({ type: 'resolved', id: 14 }).length === 0 && r.dispatch({ type: 'ko', who: 'hanky' }).length === 0, 'nothing after the result changes it');
}

/* ---- a knockout and the last kill in one step: retry ---- */
{
  const r = new Story.Runner();
  toWave(r);
  for (const id of [11, 12, 13]) r.dispatch({ type: 'resolved', id });
  const ep = r.epoch;
  const fx = r.batch([{ type: 'resolved', id: 14, epoch: ep }, { type: 'ko', who: 'hanky', epoch: ep }]);
  ok(!has(fx, 'result') && r.failed && r.step === 'WAVE_1', 'last kill then knockout in one step: no result');
  const r2 = new Story.Runner();
  toWave(r2);
  for (const id of [11, 12, 13]) r2.dispatch({ type: 'resolved', id });
  const fx2 = r2.batch([{ type: 'ko', who: 'hanky', epoch: r2.epoch }, { type: 'resolved', id: 14, epoch: r2.epoch }]);
  ok(!has(fx2, 'result') && r2.failed, 'the other way round too');
  ok(has(fx2, 'holdDown'), 'Hanky stays down until RETRY');
  const v = r.view();
  ok(v.modal && v.modal.title === 'M00_H11' && v.modal.buttons[0].id === 'retry', 'KNOCKED OUT, with RETRY');
  const back = r.dispatch({ type: 'ui', cmd: 'retry' });
  ok(has(back, 'restore'), 'RETRY puts the checkpoint back');
  r.restored();
  ok(r.epoch === ep + 1 && r.attemptId === 2 && r.step === 'COUNTDOWN' && !r.failed && r.enc.state === 'IDLE', 'a new attempt: new epoch, countdown again');
  ok(r.facts.readyPressed && r.facts.checkpoint && !r.facts.chapterComplete, 'facts as they were at the checkpoint');
  const stale = r.stale;
  r.batch([{ type: 'resolved', id: 14, epoch: ep }, { type: 'ko', who: 'hanky', epoch: ep }]);
  ok(r.stale === stale + 2 && !r.failed, 'events from the old attempt are dropped');
}

/* Rework restores the pre-fight checkpoint and lets READY replace it. */
{
  const r = new Story.Runner();
  toWave(r);
  ok(!has(r.dispatch({ type: 'ui', cmd: 'rework' }), 'restore'), 'no rework during a live wave');
  r.dispatch({ type: 'ko', who: 'hanky' });
  const action = r.dispatch({ type: 'ui', cmd: 'rework' });
  ok(action.some(f => f.do === 'restore' && f.prepare), 'rework asks for the pre-fight fort');
  r.restored(true);
  r.tick(30);
  ok(r.step === 'PREPARE' && !r.facts.readyPressed && !r.facts.checkpoint && !r.facts.chapterComplete &&
    r.enc.state === 'IDLE', 'preparation is untimed and clears the failed attempt');
  r.dispatch({ type: 'build', ok: true });
  const built = r.facts.built;
  ok(has(r.dispatch({ type: 'ui', cmd: 'ready' }), 'checkpoint'), 'READY saves the revised fort');
  r.dispatch({ type: 'checkpoint', ok: true });
  r.restored();
  ok(r.step === 'COUNTDOWN' && r.facts.built === built, 'quick retry uses the new checkpoint');
}

/* ---- restart checkpoint on purpose ---- */
{
  const r = new Story.Runner();
  toWave(r);
  ok(r.view().buttons.some(b => b.id === 'restart'), 'RESTART CHECKPOINT is offered during the wave');
  r.dispatch({ type: 'ui', cmd: 'restart' });
  ok(r.view().modal && r.view().modal.text === 'M00_H10', 'it says what it resets, first');
  const fx = r.dispatch({ type: 'ui', cmd: 'yes' });
  ok(has(fx, 'restore'), 'and then puts the checkpoint back');
  const r2 = toPrepare(new Story.Runner());
  r2.dispatch({ type: 'ui', cmd: 'restart' });
  ok(!r2.confirm, 'not before there is a checkpoint');
}

/* ---- hints ---- */
{
  const d = new Story.Runner(), t = new Story.Runner({ touch: true });
  d.start(); t.start();
  ok(d.view().hint === 'C01_H02' && t.view().hint === 'C01_H03', 'MEET: desktop and touch controls each get their own line');
  d.dispatch({ type: 'near' }); t.dispatch({ type: 'near' });
  ok(d.view().hint === 'C01_H05' && t.view().hint === 'C01_H06', 'SHOOT: the right hint for the hands');
  d.tick(6.1, { buildSlot: true }); t.tick(6.1, { buildSlot: true });
  ok(d.view().hint === 'M01_H03' && t.view().hint === 'M01_H04', 'six seconds with a build piece in hand: how to pick FIGHT');
  d.tick(0.1, { buildSlot: false });
  ok(d.view().hint === 'C01_H05', 'FIGHT picked: back to the step hint');
  d.tick(15.2, {});
  ok(d.view().hint === 'M01_H02', 'fifteen seconds without progress: "Need help?"');
  d.dispatch({ type: 'ko', who: 'gary', by: 'hanky', kind: 'shot' });
  ok(d.view().hint === 'C01_H08', 'progress resets it');
  const p = toPrepare(new Story.Runner());
  p.dispatch({ type: 'build', ok: false, reason: 'material' });
  ok(p.view().hint === 'M01_H05', 'not enough blocks: says so');
  p.tick(3);
  p.dispatch({ type: 'build', ok: false, reason: 'obstructed' });
  ok(p.view().hint === 'M01_H06', 'something in the way: says so');
  p.tick(9);
  ok(p.view().hint === 'C01_H22', 'nothing built after a while: "You can fight without building."');
  p.dispatch({ type: 'build', ok: true });
  ok(p.view().hint === 'C01_H17', 'once something is built, that hint goes');
  const w = new Story.Runner();
  toWave(w);
  w.tick(6.1, { buildSlot: true });
  ok(w.view().hint === 'C01_H26', 'in the wave with a build piece in hand: "Select FIGHT to shoot or slam."');
  w.tick(0.1, { buildSlot: true, offensive: true });
  ok(w.view().hint !== 'C01_H26', 'a hit on something clears it');
}

/* ---- Gary out of reach ---- */
{
  const r = new Story.Runner();
  r.start();
  ok(!r.view().buttons.some(b => b.id === 'reset'), 'no RESET PRACTICE TARGET while Gary is where he should be');
  r.dispatch({ type: 'garyAway', v: true });
  ok(r.view().buttons.some(b => b.id === 'reset'), 'knocked out of reach: RESET PRACTICE TARGET');
  ok(has(r.dispatch({ type: 'ui', cmd: 'reset' }), 'resetGary'), 'and it puts him back');
}

/* ---- stale epochs ---- */
{
  const r = new Story.Runner();
  r.start();
  r.batch([{ type: 'near', epoch: 0 }]);
  ok(!r.facts.metGary && r.stale === 1, 'an event from another epoch is dropped');
}

/* ---- words ---- */
{
  ok(Story.dwell('Try it on me.') === 1.6, 'a short line stays up the minimum 1.6 s');
  ok(Math.abs(Story.dwell('Hanky was the first tank to stand up. Gary was the second.') - (12 / 2.8 + 0.25)) < 1e-9, 'a long one, words / 2.8 plus a beat per stop');
  ok(Story.say('C01_H23', { seconds: 7 }) === 'WAVE 1 IN 7', 'placeholders filled');
  ok(Story.say('NOPE_H01') === '[NOPE_H01]', 'a missing cue shows as a bug, not as silence');
  const src = ['story.js', 'storyplay.js', 'main.js'].map(f => fs.readFileSync(path.join(__dirname, '..', 'game', f), 'utf8')).join('\n');
  const used = Array.from(new Set(src.match(/\b(?:C0[1-6]|M0[01])_[A-Z]+\d+\b/g)));
  const missing = used.filter(id => !Cues.cues[id]);
  ok(used.length > 40 && !missing.length, 'every cue id the code uses is in the sheet (' + used.length + ' used)' + (missing.length ? ': missing ' + missing.join(', ') : ''));
  const gated = used.filter(id => Cues.cues[id] && Cues.cues[id].gate);
  ok(!gated.length, 'no cue behind a switched-off feature is used' + (gated.length ? ': ' + gated.join(', ') : ''));
  ok(Object.keys(Story.FEATURES).filter(k => k !== 'story' && k !== 'rebellion').every(k => Story.FEATURES[k] === false), 'every optional feature is off, but the slam branch, on at the owner\'s request');
}

/* ---- progress ---- */
function mem(init) {
  const m = new Map(Object.entries(init || {}));
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m };
}
{
  const s = mem({ 'bb.name': 'ZED' });
  const p = new Story.Progress(s);
  ok(!p.done('C01') && p.data.schemaVersion === 1, 'fresh: nothing done');
  ok(p.complete('C01') && p.done('C01'), 'completing C01 is written');
  ok(p.complete('C01') && p.data.completedChapterIds.length === 1, 'completing it twice keeps one entry');
  ok(new Story.Progress(s).done('C01'), 'and read back');
  ok(s.getItem('bb.name') === 'ZED', 'other saves are left alone');
  const saved = JSON.parse(s.getItem(Story.PROGRESS_KEY));
  ok(saved.schemaVersion === 1 && saved.campaignRevision === Cues.revision && Array.isArray(saved.completedChapterIds), 'stored as schemaVersion, campaignRevision, completedChapterIds');
  ok(!new Story.Progress(mem({ [Story.PROGRESS_KEY]: '{oops' })).done('C01'), 'corrupt: starts blank, no crash');
  ok(!new Story.Progress(mem({ [Story.PROGRESS_KEY]: '{"schemaVersion":9,"completedChapterIds":["C01"]}' })).done('C01'), 'an unknown schema: starts blank');
  const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  const b = new Story.Progress(broken);
  ok(!b.complete('C01') && b.done('C01'), 'storage refused: not written, but kept for the session (and the game says so)');
  ok(!new Story.Progress(null).complete('C01'), 'no storage at all: same');
  ok(b.installed('C01') && b.installed('C02') && b.installed('C03') && b.installed('C04') && b.installed('C05') && b.installed('C06') && !b.installed('C07'), 'chapters 01 to 06 are installed, and no other');
}
