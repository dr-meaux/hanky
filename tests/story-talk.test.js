/* T07: who is talking, and when. The presenter on its own (one exchange at
   a time, one optional waiting, its 3 s, the 8 s after, the DJ window,
   switches off, guards, waits, skip, leaving, the background, history),
   then chapter 01's exchanges as the runner asks for them, and last the
   greeting after a real respawn in the real sim. No browser. */
'use strict';
const S = require('../game/sim.js'), Story = require('../game/story.js'), Cues = require('../game/cues.js');
const { Presenter, TTL, COOLDOWN } = require('../game/presenter.js');
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const DT = 1 / 60;

function make(features) {
  const p = new Presenter({ cues: Cues, features: features || Story.FEATURES, dwell: Story.dwell });
  const ev = [];
  const run = (secs, each) => {
    for (let i = 0; i < Math.round(secs * 60); i++) {
      if (each) each();
      for (const e of p.tick(DT)) ev.push(e);
    }
  };
  const said = () => ev.concat(p.out).filter(e => e.type === 'presented').map(e => e.name);
  /* what happened: ticked out, and what play() said since the last tick */
  const of = (type, name) => ev.concat(p.out).filter(e => e.type === type && (!name || e.name === name));
  return { p, ev, run, said, of };
}
/* how long an exchange takes, by the sheet: each row's delay, and each line's reading time */
const length = ids => ids.reduce((t, id) => t + Cues.cues[id].delay / 1000 + (Cues.cues[id].kind === 'SILENCE' ? 0 : Story.dwell(Cues.cues[id].text)), 0);

/* ---------------- the presenter ---------------- */
{
  const { p, run, said, of } = make();
  ok(p.play('I1', { cooldown: 0 }) && p.playing === 'I1', 'the intro plays at once');
  run(0.05);
  ok(p.current && p.current.id === 'C01_N01' && p.current.who === 'NARRATOR', '"In the beginning, there was nothing."');
  ok(said().length === 0, 'not presented on its first frame');
  ok(p.play('G1') && p.playing === 'I1', 'G1 asked for while the intro plays: it waits, nothing is cut');
  const t1 = length(Cues.sequences.I1);
  run(t1 + 0.1);
  ok(said().join() === Cues.sequences.I1.join() && p.playing === 'G1', 'the intro in order, by its delays and reading times (' + t1.toFixed(1) + ' s); then G1');
  run(length(Cues.sequences.G1) + 0.1);
  ok(said().slice(5).join() === 'C01_N06,C01_G01,C01_N07' && !p.busy, 'the narrator introduces Gary, who answers for himself');
  ok(!p.play('I1') && of('rejected', 'I1')[0].why === 'once', 'played once in this run: asked again, it is not');
}
{
  const { p, run, of } = make();
  ok(p.rows('G_respawn').join() === 'C01_S01,C01_G03', 'a row behind a switch that is off is left out: no "It works."');
  ok(!p.play('rumble') && of('rejected', 'rumble')[0].why === 'off', 'the rumble exchange, every row behind its switch: not played at all');
  const on = make(Object.assign({}, Story.FEATURES, { extra_reactions: true }));
  ok(on.p.rows('G_respawn').join() === 'C01_S01,C01_G03,C01_G04', 'with the switch on, it is there');
  p.play('C01_N08');                                   /* an optional line, playing */
  ok(p.play('DJ') && p.optional && p.optional.name === 'DJ', 'an optional exchange while another plays: one may wait');
  ok(!p.play('C01_N11') && of('rejected', 'C01_N11')[0].why === 'busy', 'a second one may not');
  run(TTL + 0.1);
  ok(of('expired', 'DJ').length === 1 && !p.optional, 'and it waits no more than ' + TTL + ' s from its event');
}
{
  const { p, run, of } = make();
  p.play('C01_N08');
  run(length(['C01_N08']) + 0.05);
  ok(of('end', 'C01_N08').length === 1 && p.coolT > COOLDOWN - 0.2, 'an optional line over: ' + COOLDOWN + ' s before the next optional one');
  p.play('C01_N11');
  run(TTL + 0.1);
  ok(of('expired', 'C01_N11').length === 1 && !of('start', 'C01_N11').length, 'one asked for inside them waits, and goes');
  ok(p.play('M01_H15', { once: false }) && p.playing === 'M01_H15', 'what is essential is not held back by it');
  run(COOLDOWN);
  ok(p.play('C01_N13') && p.playing === 'C01_N13', 'after them, the next joke plays');
}
{
  const { p, run, of, said } = make();
  let ctx = true;
  ok(!p.play('G1', { guard: () => false }) && of('rejected', 'G1')[0].why === 'context', 'checked when asked for: not the moment, not played');
  p.play('G1', { guard: () => ctx });
  run(0.5);
  ok(p.current && p.current.id === 'C01_N06', 'G1 plays');
  ctx = false;
  run(DT * 2);
  const c = of('cancelled', 'G1')[0];
  ok(c && c.why === 'context' && c.ids.join() === 'C01_N06,C01_G01,C01_N07' && !p.current, 'checked again as it plays: the context gone, the rest of it goes at once');
  ok(said().length === 0 && !p.heard.has('C01_N06'), 'a line cut off was not heard');
}
{
  const { p, run, said, of } = make();
  let back = false;
  p.play('G_respawn', { wait: { C01_G03: () => back } });
  run(1.5);
  ok(!p.current && p.playing === 'G_respawn', 'the silence, then "Hello again." waits for him to be back');
  back = true;
  run(DT * 2);
  ok(p.current && p.current.text === 'Hello again.', 'he is back: "Hello again."');
  run(3);
  ok(said().join() === 'C01_G03', 'said');
  const q = make();
  q.p.play('G_respawn', { wait: { C01_G03: () => false }, maxWait: 2 });
  q.run(3.5);
  ok(q.of('cancelled', 'G_respawn')[0].why === 'waited' && !q.said().length, 'never back: it gives up, unsaid');
}
{
  const { p, run, of, said, ev } = make();
  p.play('DJ', { window: 6 });
  run(0.3);
  ok(p.current && p.current.text === "That's not how that works.", 'DJ: "That\'s not how that works."');
  run(Story.dwell(Cues.cues.C01_N09.text) - 0.2);
  run(0.6);
  ok(p.playing === 'DJ' && !p.current, 'a silence of 1.1 s, with nothing on screen');
  run(1.2);
  ok(p.current && p.current.text === 'Apparently it is.', '"Apparently it is."');
  const st = ev.filter(e => e.type === 'line' && e.name === 'C01_N10').length;
  ok(st === 1, 'the last line inside the 6 s');
  const late = make();
  let ready = false;
  late.p.play('DJ', { window: 6, wait: { C01_N10: () => ready } });
  late.run(7);
  ready = true;
  late.run(0.2);
  ok(late.of('cancelled', 'DJ')[0].why === 'window' && late.said().join() === 'C01_N09', 'too late for the window: the punchline goes');
  void said; void of;
}
{
  const { p, run, said } = make();
  p.play('I1', { cooldown: 0 });
  p.play('G1');
  run(0.3);
  p.play('M00_H03', { front: true });
  const lost = p.skip();
  ok(lost.join() === Cues.sequences.I1.join() && p.playing === 'M00_H03', 'SKIP INTRO: the rest of the intro goes; the recap put in front plays first');
  run(0.05);
  ok(p.current && p.current.text === 'The first upright tank. His name was Hanky.', '"The first upright tank. His name was Hanky."');
  p.nextLine();
  ok(p.playing === 'G1', 'then G1');
  run(0.1);
  const id = p.current && p.current.id;
  p.nextLine();
  ok(id === 'C01_N06' && said().join() === 'M00_H03,C01_N06', 'NEXT: the line on screen counts as read');
  p.play('M01_H15', { once: false });
  p.play('C01_N08');
  const kept = p.leave();
  ok(!p.busy && !p.optional && kept.join() === 'C01_G01,M01_H15', 'leaving the scene: nothing is said after it; the essential lines lost come back for the recap');
}
{
  const { p, run } = make();
  p.play('C01_N08');
  p.play('C01_N11');
  run(0.4);
  p.pause();
  ok(!p.busy && !p.optional, 'into the background: what is optional goes');
  p.play('M01_H15', { once: false });
  run(0.1);
  p.pause();
  ok(p.playing === 'M01_H15', 'what is essential waits for the way back');
}

/* ---------------- chapter 01: what the runner asks for ---------------- */
function trial(opt) {
  const r = new Story.Runner(opt);
  const t = make();
  const apply = fx => {
    for (const f of fx) {
      if (f.do === 'seq') t.p.play(f.name, Story.talk(r, f, t.p.rows(f.name)));
      if (f.do === 'say') t.p.play(f.cue, { once: false });
      if (f.do === 'hush') t.p.leave();
    }
  };
  const go = (secs, each) => t.run(secs, () => { apply(r.tick(DT)); if (each) each(); });
  apply(r.start());
  return Object.assign(t, { r, apply, go, send: e => apply(r.dispatch(e)) });
}
{
  const T = trial();
  ok(T.p.playing === 'I1' && T.p.queue.length === 1 && T.p.queue[0].name === 'G1', 'the start: the intro, and who Gary is after it');
  T.go(length(Cues.sequences.I1) + length(Cues.sequences.G1) + 0.3);
  ok(T.said().join() === Cues.sequences.I1.concat(Cues.sequences.G1).join(), 'both, in order, with control all along');
  T.send({ type: 'near' });
  T.send({ type: 'ko', who: 'gary', by: 'hanky', kind: 'shot' });
  T.go(1.5);
  ok(T.p.playing === 'G_respawn' && !T.p.current, 'Gary down by a real shot: quiet, waiting for him');
  T.send({ type: 'up', who: 'gary' });
  T.go(0.1);
  ok(T.p.current && T.p.current.text === 'Hello again.', 'back on his feet: "Hello again."');
  T.go(2);
  T.send({ type: 'hit', kind: 'slam', real: 30 });
  T.go(length(['C01_N08']) + 0.1);
  ok(T.said().indexOf('C01_N08') < 0 && T.of('expired', 'C01_N08').length === 1, 'the slam inside the 8 s after the greeting: the joke goes, as the rules say');
  T.go(COOLDOWN);
  T.send({ type: 'jump', n: 2 });
  T.go(6);
  ok(T.said().slice(-2).join() === 'C01_N09,C01_N10', 'a double jump later: "That\'s not how that works." … "Apparently it is."');
  T.go(COOLDOWN);
  T.send({ type: 'dig' });
  T.go(2.5);
  ok(T.said().slice(-1)[0] === 'C01_N11', 'the first dig: "Hanky is collecting the landscape."');
  T.go(COOLDOWN);
  T.send({ type: 'build', ok: true, piece: 'wall' });
  T.go(2.5);
  ok(T.said().indexOf('C01_N13') < 0, 'a wall is not stairs');
  T.send({ type: 'build', ok: true, piece: 'stairs' });
  T.go(2.5);
  ok(T.said().slice(-1)[0] === 'C01_N13', 'the first stairs: "The invention of upstairs."');
  T.send({ type: 'build', ok: true, piece: 'stairs' });
  T.go(COOLDOWN + 3);
  ok(T.said().filter(id => id === 'C01_N13').length === 1, 'and never again');
}
{
  const T = trial();
  T.go(1);
  T.send({ type: 'ko', who: 'gary', by: 'hanky', kind: 'shot' });
  T.go(DT * 3);
  ok(T.of('cancelled', 'I1').length === 0 && T.p.playing === 'I1', 'Gary shot down during the intro: the intro goes on');
  T.send({ type: 'ko', who: 'gary', by: 'hanky', kind: 'shot' });
  T.go(length(Cues.sequences.I1) + 3);
  const g1 = T.of('cancelled', 'G1')[0];
  ok(g1 && g1.why === 'context' && T.said().indexOf('C01_G01') < 0, 'after it, G1 ("before first KO") no longer fits, and is not said; his name tag says GARY by then');
  ok(T.said().indexOf('C01_G03') < 0 && T.of('expired', 'G_respawn').length === 1, '"Hello again." waited behind the intro for its 3 s, and went');
}
{
  const T = trial();
  T.p.skip();
  T.go(length(Cues.sequences.G1) - 1);
  T.send({ type: 'ko', who: 'gary', by: 'hanky', kind: 'shot' });
  T.go(0.3);
  const c = T.of('cancelled', 'G1')[0];
  ok(c && c.why === 'context', 'shot down while G1 plays: the rest of G1 goes ("before first KO")');
  ok(T.p.playing === 'G_respawn', 'and the greeting takes over');
  T.go(0.2);
  T.send({ type: 'ko', who: 'gary', by: 'hanky', kind: 'shot' });
  T.go(0.1);
  ok(T.of('cancelled', 'G_respawn').length === 1, 'down again before he was back: that greeting goes too ("cancel on newer KO")');
}
{
  const T = trial();
  T.send({ type: 'ko', who: 'gary', by: 'hanky', kind: 'slam' });
  T.send({ type: 'up', who: 'gary' });
  T.go(length(Cues.sequences.I1) + length(Cues.sequences.G1) + 1);
  ok(!T.said().includes('C01_G01') && !T.said().includes('C01_G03'), 'an early slam knockout retires the introduction and does not earn the shooting greeting');
}
{
  const T = trial();
  T.go(2);
  T.send({ type: 'ui', cmd: 'skip' });
  T.send({ type: 'ui', cmd: 'yes' });
  T.go(0.1);
  ok(T.r.step === 'PREPARE' && T.p.current && T.p.current.id === 'M01_H15', 'SKIP PRACTICE: what was being said goes; "Hanky was the first tank to stand up. Gary was the second."');
  ok(!T.p.queue.length && T.of('cancelled', 'G1').length === 1, 'and G1 is not said after it');
  T.send({ type: 'jump', n: 2 });
  T.go(3);
  ok(T.said().indexOf('C01_N09') < 0, 'practice over: no double-jump joke');
  T.send({ type: 'dig' });
  T.go(5);
  ok(T.said().indexOf('C01_N11') >= 0, 'preparing still counts as before the preparation ends: the dig line');
}
{
  /* a retry: the facts go back to the checkpoint; what was said stays said */
  const T = trial();
  T.p.skip();
  T.go(6);
  T.send({ type: 'near' });
  T.send({ type: 'ko', who: 'gary', by: 'hanky', kind: 'shot' });
  T.send({ type: 'hit', kind: 'slam', real: 30 });
  T.send({ type: 'dig' });
  T.send({ type: 'region', id: 'clearing' });
  T.send({ type: 'ui', cmd: 'ready' });
  T.send({ type: 'checkpoint', ok: true });
  T.send({ type: 'ui', cmd: 'now' });
  T.go(0.1);
  T.send({ type: 'spawned', ids: [1, 2, 3, 4] });
  T.send({ type: 'jump', n: 2 });
  T.go(3);
  ok(T.said().indexOf('C01_N09') < 0, 'in the wave: no optional lines');
  const before = T.ev.filter(e => e.type === 'start').length;
  T.send({ type: 'ko', who: 'hanky' });
  T.r.restored();
  T.p.leave();
  T.go(4);
  ok(T.ev.filter(e => e.type === 'start').length === before && T.r.cued.has('I1'), 'retry: no intro again, nothing repeated');
}
{
  /* A44: every switch off: not one row behind a switch is ever said */
  const T = trial();
  T.go(25);
  for (const e of [{ type: 'near' }, { type: 'ko', who: 'gary', by: 'hanky', kind: 'shot' }]) T.send(e);
  T.go(1); T.send({ type: 'up', who: 'gary' }); T.go(10);
  T.send({ type: 'hit', kind: 'slam', real: 30 }); T.go(10);
  T.send({ type: 'jump', n: 2 }); T.go(10);
  T.send({ type: 'dig' }); T.go(10);
  T.send({ type: 'build', ok: true, piece: 'stairs' }); T.go(10);
  const lines = T.ev.filter(e => e.type === 'line').map(e => e.name);
  ok(lines.length > 10 && lines.every(id => !Cues.cues[id].gate), 'A44, every switch off: ' + lines.length + ' lines, none behind a switch');
  ok(['C01_G04', 'C01_G05', 'C01_S03', 'C01_G06', 'C01_N12', 'C01_N14', 'C01_N15'].every(id => lines.indexOf(id) < 0), 'no "It works.", no rumble, no doors, no "Horizontal again."');
}

/* ---------------- the greeting after a real respawn, in the sim ---------------- */
{
  const L = Story.C01, H = 1, G = 2;
  const w = Story.buildC01(S);
  const h = S.addPlayer(w, { id: H, name: 'HANKY', color: 'red', home: { x: L.hanky.x, z: L.hanky.z } });
  h.x = L.hanky.x; h.z = L.hanky.z; h.y = Story.groundAt(S, w, h.x, h.z);
  const g = S.addPlayer(w, { id: G, name: 'GARY', color: 'dummy', home: { x: L.gary.x, z: L.gary.z } });
  g.x = L.gary.x; g.z = L.gary.z; g.y = Story.groundAt(S, w, g.x, g.z); g.protT = 0;
  const T = trial();
  T.p.skip();
  T.go(6);
  let wasAway = false, koT = -1, upT = -1, helloT = -1, t = 0;
  const step = () => {
    S.step(w, S.TICK);
    t += S.TICK;
    const o = Story.observe(S, w, { hanky: H, gary: G, epoch: T.r.epoch, wasAway });
    wasAway = o.away;
    for (const e of o.ev) { if (e.type === 'ko' && koT < 0) koT = t; if (e.type === 'up' && upT < 0) upT = t; }
    T.apply(T.r.batch(o.ev));
    if (helloT < 0 && T.p.current && T.p.current.id === 'C01_G03') helloT = t;
    w.fx.length = 0; w.edits.length = 0;
  };
  S.hurt(w, g, 999, H, g.x, g.y + 0.8, g.z, 'shot');
  T.go(4, step);
  ok(koT >= 0 && upT > koT && helloT >= upT && helloT - koT >= 0.65,
     'the real sim: shot down, back ' + (upT - koT).toFixed(2) + ' s later, "Hello again." when he is up (' + (helloT - koT).toFixed(2) + ' s after the knockout)');
}

/* ---------------- every line of chapter 01 is bound, or behind a switch ---------------- */
{
  /* what the runner can ask for, row by row, plus Gary's standing offer */
  const p = new Presenter({ cues: Cues, features: Story.FEATURES, dwell: Story.dwell });
  const asked = ['I1', 'G1', 'G_respawn', 'DJ', 'C01_N08', 'C01_N11', 'C01_N13', 'trial_result'];
  const bound = new Set(['C01_G02']);
  for (const n of asked) for (const id of p.rows(n)) bound.add(id);
  const spoken = Object.keys(Cues.cues).filter(id => /^C01_/.test(id) && Cues.cues[id].who !== 'HUD');
  const loose = spoken.filter(id => !bound.has(id) && !Cues.cues[id].gate);
  const gated = spoken.filter(id => Cues.cues[id].gate);
  ok(!loose.length, 'every line of chapter 01 is bound (' + (spoken.length - gated.length) + '), or behind a switch that is off (' + gated.length + ')' + (loose.length ? ': loose ' + loose.join() : ''));
  ok(gated.every(id => !bound.has(id)), 'and none behind a switch is bound to play');
}

/* ---------------- A45: a broken copy of the sheet or manifest is rejected ---------------- */
{
  const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hanky-cues-'));
  const root = path.join(__dirname, '..');
  const sheet = fs.readFileSync(path.join(root, 'docs/story/HANKY-Cues.csv'), 'utf8');
  const man = JSON.parse(fs.readFileSync(path.join(root, 'docs/story/HANKY-Cue-Manifest.json'), 'utf8'));
  const check = (s, m) => {
    fs.writeFileSync(path.join(dir, 's.csv'), s);
    fs.writeFileSync(path.join(dir, 'm.json'), JSON.stringify(m));
    const r = spawnSync(process.execPath, [path.join(root, 'tools/cues.js'), '--sheet=' + path.join(dir, 's.csv'), '--manifest=' + path.join(dir, 'm.json')], { encoding: 'utf8' });
    return { status: r.status, out: r.stdout + r.stderr };
  };
  const clone = () => JSON.parse(JSON.stringify(man));
  for (const key of ['english','id','feature_gate']) {
    const changed = clone(); changed.cues[0][key] += 'BAD';
    const result = check(sheet, changed);
    ok(result.status !== 0 && result.out.includes('manifest mismatch'), 'A45 rejects manifest-only drift in ' + key);
  }
  const recordings = path.join(dir,'recordings.csv');
  fs.writeFileSync(recordings,fs.readFileSync(path.join(root,'docs/story/HANKY-Opnamelijst.csv'),'utf8').replace('C01_N01','BAD_ID'));
  const checkRecording = spawnSync(process.execPath,[path.join(root,'tools/cues.js'),'--check','--recordings='+recordings],{encoding:'utf8'});
  ok(checkRecording.status !== 0 && checkRecording.stdout.includes('recordings mismatch'), 'A45 rejects a corrupted recording list');
  fs.unlinkSync(recordings);
  const good = check(sheet, man);
  ok(good.status === 0, 'an unchanged copy passes');
  let m = clone(); m.trigger_inventory.push(Object.assign({}, m.trigger_inventory[0]));
  ok(/lists .* twice/.test(check(sheet, m).out), 'a trigger listed twice: rejected');
  m = clone(); m.trigger_inventory = m.trigger_inventory.filter(t => t.source_trigger !== 'first_double_jump');
  ok(/C01_N09: trigger first_double_jump is not in trigger_inventory/.test(check(sheet, m).out), 'a trigger no longer listed: rejected');
  m = clone(); m.trigger_inventory.find(t => t.source_trigger === 'C01_N09_end').predecessor_cue_id = 'C01_N10';
  ok(/should be a sequence step after C01_N09/.test(check(sheet, m).out), 'a follow-up pointing at the wrong cue: rejected');
  m = clone(); m.trigger_inventory[0].owner = 'somebody';
  ok(/unknown owner/.test(check(sheet, m).out), 'an owner the package does not name: rejected');
  m = clone(); m.sequences.DJ.order = ['C01_N09', 'C01_N09', 'C01_N10'];
  ok(/names a cue twice/.test(check(sheet, m).out), 'a sequence naming a cue twice: rejected');
  ok(/duplicate id: C01_N09/.test(check(sheet.replace('C01_N10,', 'C01_N09,'), man).out), 'a duplicate cue id in the sheet: rejected');
  ok(fs.readFileSync(path.join(root, 'game/cues.js'), 'utf8').indexOf('C01_N10') > 0, 'and game/cues.js is never written from a copy');
  fs.rmSync(dir, { recursive: true, force: true });
}
