/* HANKY — STORY in the browser: chapter 06, "THE WAY OUT", the session
   around c06.js, as c05play.js is around chapter 05.

   main.js runs the world; C06.Stage carries out what the runner asks of it
   (the same code the Node tests run); this says the lines through the
   presenter, keeps the story card up to date (the reset notice on it at
   first), marks what is wanted in the world (the stair, the way out, what
   is in its way), shows "A little later..." and then the campaign's
   result: CAMPAIGN COMPLETE · STILL STANDING with the recap, KEEP EXPLORING
   (the quiet epilogue world, nothing in it to fight), REPLAY CHAPTERS (the
   chapter row in the menu, when there is one) and MAIN MENU. Started from
   the menu (CONTINUE STORY, or the chapter row), or from chapter 05's
   result; stopped by any menu. */
(function () {
'use strict';

const S = Sim, $ = id => document.getElementById(id);
const L = C06.L;
const RED = '#e8172a';

let ctx = null;             /* what main.js lends: play, menu, chapter (start one), chapters (the row), touchy */
let world = null, run = null, stage = null, progress = null, pres = null;
let resultShown = false, resultT = 0, saveNote = '', showKeys = false, drawn = '', markT = 0, exploring = false, live = false;

/* ---------------- start and stop ---------------- */

function start(c) {
  ctx = c;
  world = C05.build(S, { open: true });
  progress = new Story.Progress(storage());
  run = new C06.Runner({ touch: ctx.touchy, runId: Date.now() % 100000, features: Story.FEATURES });
  pres = new Presenter.Presenter({ cues: Cues, features: Story.FEATURES, dwell: Story.dwell });
  stage = new C06.Stage(S, world, run, hooks);
  resultShown = false; resultT = 0; saveNote = ''; showKeys = false; drawn = ''; markT = 0; exploring = false; live = false;
  Render.setHint('', 0);
  Render.banner('', 0);
  $('stModal').hidden = true; $('stModal').dataset.k = '';
  $('story').hidden = false;
  stage.apply(run.start());               /* the section: Hanky, Gary, B open */
  ctx.play(world);
  live = true;
  look();
  draw();
  return world;
}

function stop() {
  if (!run) return;
  if (world) world.log = null;
  run = null; world = null; stage = null; pres = null; live = false;
  $('story').hidden = true;
  $('stModal').hidden = true;
}

function storage() { try { return localStorage; } catch (e) { return null; } }
const hanky = () => world && S.getPlayer(world, C06.HANKY);

/* the camera after the world was loaded under it: at Gary in the niche to
   start with; along the three of them in the epilogue — west, both times */
function look() {
  Render.cam.yaw = Math.PI / 2;
  Render.cam.pitch = run && run.step === 'EPILOGUE' ? 0.22 : 0.3;
}

/* what the stage cannot do on its own: say things, and show them */
const hooks = {
  say: id => pres.play(id, { once: false }),
  seq: name => pres.play(name, C06.talk(run, { name })),
  hush: () => pres.leave(),
  held: () => Input.unlock(),
  restored: () => { Render.setWorld(world); pres.leave(); },
  moved: () => { if (live) { Render.setWorld(world); look(); } },
  /* the cue sheet's "[A little later...]", without its brackets */
  later: () => Render.banner(Story.say('C06_S02').replace(/^\[|\]$/g, ''), 2.6),
  complete: () => { saveNote = progress.complete('C06') ? '' : 'M01_H16'; resultT = 0; }
};

/* ---------------- every sim step, every frame ---------------- */

function afterStep(w) {
  if (!run || w !== world) return;
  stage.step();
}

/* things main.js knows and the log does not: what building came to */
function note(type, data) {
  if (!run || type !== 'build') return;
  stage.apply(run.dispatch({ type: 'build', ok: !!data.ok, reason: data.reason || '', piece: data.piece || '' }));
}

function frame(dt) {
  if (!run) return null;
  const h = hanky();
  stage.apply(run.tick(dt));
  /* Gary and Tready look at Hanky */
  for (const id of [C06.GARY, C06.TREADY]) {
    const p = S.getPlayer(world, id);
    if (p && h) p.yaw = Math.atan2(h.x - p.x, h.z - p.z);
  }
  /* the presenter: what it is done with goes to the runner (E2 follows E1
     only when E1 was said to its end) */
  for (const e of pres.tick(dt))
    if (run && (e.type === 'end' || e.type === 'skipped' || e.type === 'cancelled')) stage.apply(run.dispatch({ type: 'talked', name: e.name, how: e.type }));
  if (!run) return null;
  /* the mark: the head of the stair, B, or what is in B's way — rising and
     fading, again and again */
  const v = run.view();
  markT -= dt;
  if (v.mark && markT <= 0) {
    markT = 1.1;
    const blockers = v.mark === 'blockers' || (v.mark === 'exit' && !Shaft.openNow(S, world, L));
    if (blockers) for (const [x, y, z] of Shaft.blockers(S, world, L.passage, 3)) Render.pop(x + 0.5, y + 1.8, z + 0.5, '▼', RED, 1.1, true);
    else if (v.mark === 'exit') Render.pop(L.marks.cap[0], L.marks.cap[1], L.marks.cap[2], '▼', RED, 1.1, true);
    else if (L.marks[v.mark]) Render.pop(L.marks[v.mark][0], L.marks[v.mark][1], L.marks[v.mark][2], '▼', RED, 1.1, true);
  }
  /* the campaign's result, once the ending is said (or skipped) */
  if (run.step === 'ENDING' && run.stepT > C06.LATER + 0.3) {
    resultT += dt;
    if (!resultShown && ((!pres.busy && !pres.optional && resultT > 1) || resultT > 60)) showResult();
  }
  draw();
  return null;
}

/* ---------------- the card ---------------- */

const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
function btn(b) {
  const label = b.label || Story.say(b.cue);
  const key = b.primary && !ctx.touchy ? '<i>ENTER</i>' : '';
  return '<button data-id="' + b.id + '"' + (b.primary ? ' class="pri"' : '') + '>' + key + esc(label) + '</button>';
}

function draw() {
  if (!run) return;
  const v = run.view();
  if (exploring) { v.obj = ''; v.hint = ''; v.notice = ''; v.buttons = [{ id: 'menu', cue: 'M00_H14' }]; v.modal = null; }
  /* SKIP DIALOGUE while somebody is talking: ENTER for it when nothing else wants ENTER */
  if (pres.playing && !exploring) v.buttons.unshift({ id: 'skipTalk', cue: 'M01_H01', primary: !v.buttons.some(b => b.primary) });
  const obj = v.obj ? Story.say(v.obj) : '';
  const left = v.obj === 'C06_H02' && v.left > 0 ? v.left + ' LEFT' : '';
  const hint = v.hint ? Story.say(v.hint) : '';
  let who = '', text = '';
  const cur = pres.current;
  if (cur) { who = cur.who === 'HUD' ? '' : cur.who; text = cur.text; }
  if (saveNote && run.step === 'ENDING' && !text) text = Story.say(saveNote);
  const keys = showKeys ? controls() : '';
  const html = (obj ? '<div class="obj">' + esc(obj) + '</div>' : '') +
    (left ? '<div class="left">' + esc(left) + '</div>' : '') +
    (hint ? '<div class="hint">' + esc(hint) + '</div>' : '') +
    (v.notice ? '<div class="hint note">' + esc(v.notice) + '</div>' : '') +
    (text ? '<div class="say">' + (who ? '<b>' + esc(who) + '</b> ' : '') + esc(text) + '</div>' : '') +
    (v.buttons.length ? '<div class="btns">' + v.buttons.map(btn).join('') + '</div>' : '') + keys;
  if (html !== drawn) { $('story').innerHTML = html; drawn = html; }
  $('story').hidden = !html;

  /* KNOCKED OUT, a question, or a scene that would not load */
  const m = v.modal;
  const mk = m ? JSON.stringify(m) : '';
  if (mk !== $('stModal').dataset.k && !resultShown) {
    $('stModal').dataset.k = mk;
    if (m) {
      $('stmTitle').textContent = m.title ? Story.say(m.title) : '';
      $('stmTitle').hidden = !m.title;
      $('stmText').textContent = m.text ? Story.say(m.text) : m.note || '';
      $('stmText').hidden = !m.text && !m.note;
      $('stmBtns').innerHTML = m.buttons.map(btn).join('');
      $('stModal').hidden = false;
      Input.unlock();
    } else $('stModal').hidden = true;
  }
}

function controls() {
  const ids = ctx.touchy ? ['C01_H03', 'C01_H06', 'C01_H09', 'C01_H12', 'C01_H15', 'C01_H18', 'M01_H04']
                         : ['C01_H02', 'C01_H05', 'C01_H08', 'C01_H11', 'C01_H14', 'C01_H17', 'M01_H03'];
  return '<div class="keys">' + ids.map(id => esc(Story.say(id))).join('<br>') + '</div>';
}

/* CAMPAIGN COMPLETE · STILL STANDING, with what the campaign came to
   (M01_H11) whatever was heard of the ending. KEEP EXPLORING: the
   epilogue's world is quiet and stays so. REPLAY CHAPTERS only when the
   menu has a chapter row to go back to. MAIN MENU always. */
function showResult() {
  resultShown = true;
  pres.leave();
  const m = $('stModal');
  m.dataset.k = 'result';
  $('stmTitle').textContent = Story.say('C06_H05'); $('stmTitle').hidden = false;
  $('stmText').textContent = Story.say('M01_H11') + (saveNote ? '  ' + Story.say(saveNote) : '');
  $('stmText').hidden = false;
  const btns = [{ id: 'explore', cue: 'C06_H06', primary: true }];
  if (ctx.chapters && progress.offer().open.length > 1) btns.push({ id: 'chapters', cue: 'C06_H07' });
  btns.push({ id: 'menu', cue: 'M00_H14' });
  $('stmBtns').innerHTML = btns.map(btn).join('');
  m.hidden = false;
  Input.unlock();
  draw();
}

/* ---------------- pressing things ---------------- */

function press(id) {
  if (!run) return;
  switch (id) {
    case 'controls': showKeys = !showKeys; draw(); return;
    case 'skipTalk': pres.skip(); frame(0); return;
    case 'menu': ctx.menu(); return;
    case 'chapters': ctx.chapters(); return;
    case 'explore': exploring = true; $('stModal').hidden = true; $('stModal').dataset.k = 'explore'; draw(); return;
  }
  if (run.step === 'ENDING' && !resultShown) return;
  stage.apply(run.dispatch({ type: 'ui', cmd: id }));
  draw();
}

function primary() {
  const el = !$('stModal').hidden ? $('stModal').querySelector('button.pri') : $('story').querySelector('button.pri');
  if (el) press(el.dataset.id);
}

function onButton(e) {
  if (!run) return;
  const b = e.target.closest('button[data-id]');
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  press(b.dataset.id);
}
$('story').addEventListener('pointerdown', onButton);
$('stModal').addEventListener('pointerdown', onButton);
document.addEventListener('visibilitychange', () => { if (document.hidden && pres) pres.pause(); });
addEventListener('keydown', e => {
  if (!run || e.repeat || e.target.tagName === 'INPUT') return;
  if (e.key === 'Enter') { e.preventDefault(); primary(); }
});

window.C06Play = {
  start, stop, afterStep, frame, note,
  get active() { return !!run; },
  /* for whoever is debugging, and for the tests */
  get debug() {
    if (!run) return null;
    const who = id => { const p = S.getPlayer(world, id); return p && { x: p.x, y: p.y, z: p.z, yaw: p.yaw, name: p.name }; };
    const h = hanky();
    return { chapter: 'C06', step: run.step, facts: run.facts, now: run.now, epoch: run.epoch, error: run.error, view: run.view(),
             enc: run.enc, failed: run.failed, confirm: run.confirm, checkpoint: run.saved && run.saved.label, resets: run.resets,
             gary: who(C06.GARY), tready: who(C06.TREADY),
             hanky: h && { x: h.x, y: h.y, z: h.z, gun: h.gun, ammo: h.ammo, inv: h.inv, hp: h.hp, onGround: !!h.onGround },
             things: world.enemies.map(e => ({ id: e.id, kind: e.kind, x: e.x, y: e.y, z: e.z })),
             talk: { playing: pres.playing, line: pres.current && pres.current.id, who: pres.current && pres.current.who,
                     heard: [...pres.heard], log: pres.log.slice() },
             lines: pres.current ? [pres.current.text] : [], result: resultShown, exploring, saved: !saveNote,
             level: L, stage, press };
  }
};
})();
