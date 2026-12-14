/* HANKY — STORY in the browser: chapter 04, "UPPER MANAGEMENT", the
   session around c04.js, as c03play.js is around chapter 03.

   main.js runs the world; C04.Stage carries out what the runner asks of it
   (the same code the Node tests run); this says the lines through the
   presenter and tells the runner what became of the reveal, keeps the
   story card up to date, marks B, and shows the result. Started from the
   menu (CONTINUE STORY, or the chapter row), or from chapter 03's result;
   stopped by any menu. */
(function () {
'use strict';

const S = Sim, $ = id => document.getElementById(id);
const L = C04.L;
const RED = '#e8172a';

let ctx = null;             /* what main.js lends: play, menu, chapter (start one), slot, touchy */
let world = null, run = null, stage = null, progress = null, pres = null;
let resultShown = false, resultT = 0, saveNote = '', showKeys = false, drawn = '', markT = 0;

/* ---------------- start and stop ---------------- */

function start(c) {
  ctx = c;
  world = C04.build(S);
  progress = new Story.Progress(storage());
  run = new C04.Runner({ touch: ctx.touchy, runId: Date.now() % 100000, features: Story.FEATURES, receipts: new Set(progress.data.receipts) });
  pres = new Presenter.Presenter({ cues: Cues, features: Story.FEATURES, dwell: Story.dwell });
  stage = new C04.Stage(S, world, run, hooks);
  stage.setUp();
  resultShown = false; resultT = 0; saveNote = ''; showKeys = false; drawn = ''; markT = 0;
  ctx.play(world);
  Render.cam.yaw = Math.PI;               /* looking north: Tready, the shelf, and the high ground over it */
  Render.cam.pitch = 0.05;                /* level: the ▼ over B shows under the card, over the high ground */
  Render.setHint('', 0);
  Render.banner('', 0);
  $('stModal').hidden = true; $('stModal').dataset.k = '';
  $('story').hidden = false;
  stage.apply(run.start());
  draw();
  return world;
}

function stop() {
  if (!run) return;
  if (world) world.log = null;
  run = null; world = null; stage = null; pres = null;
  $('story').hidden = true;
  $('stModal').hidden = true;
}

function storage() { try { return localStorage; } catch (e) { return null; } }
const hanky = () => world && S.getPlayer(world, C04.HANKY);

/* what the stage cannot do on its own: say things, and show them */
const hooks = {
  say: id => pres.play(id, { once: false }),
  seq: name => pres.play(name, C04.talk(run, { name })),
  hush: () => pres.leave(),
  held: () => Input.unlock(),
  restored: () => { Render.setWorld(world); pres.leave(); },
  complete: () => { saveNote = progress.complete('C04') ? '' : 'M01_H16'; resultT = 0; }
};

/* what became of the reveal, as the presenter tells it: the line that
   names GOD shown, or the exchange over, skipped, cut off or never begun */
function heard(events) {
  for (const e of events) {
    if (e.type === 'presented' && e.name === 'C04_D01') stage.apply(run.dispatch({ type: 'talk', what: 'presented', id: e.name }));
    else if (e.name === 'R1' && (e.type === 'end' || e.type === 'skipped' || e.type === 'cancelled' || e.type === 'rejected'))
      stage.apply(run.dispatch({ type: 'talk', what: e.type, name: e.name }));
  }
}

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

function frame(dt, me, slot) {
  if (!run) return null;
  const h = hanky();
  stage.apply(run.tick(dt));
  /* Tready looks at Hanky */
  const t = S.getPlayer(world, C04.TREADY);
  if (t && h) t.yaw = Math.atan2(h.x - t.x, h.z - t.z);
  heard(pres.tick(dt));
  /* B, marked from the first frame: rising and fading, again and again */
  const v = run.view();
  markT -= dt;
  if (v.mark && markT <= 0) {
    markT = 1.1;
    const at = L.marks[v.mark];
    if (at) Render.pop(at[0], at[1], at[2], '▼', RED, 1.1, true);
  }
  /* at B: the result once GOD's lines are said (or skipped) */
  if (run.step === 'DONE') {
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
  /* SKIP DIALOGUE while somebody is talking: ENTER for it when nothing else wants ENTER */
  if (pres.playing) v.buttons.unshift({ id: 'skipTalk', cue: 'M01_H01', primary: !v.buttons.some(b => b.primary) });
  const obj = v.obj ? Story.say(v.obj) : '';
  const left = v.obj === 'C04_H06' && v.left > 0 ? v.left + ' LEFT' : '';
  const hint = v.hint ? Story.say(v.hint) : '';
  let who = '', text = '';
  const cur = pres.current;
  if (cur) { who = cur.who === 'HUD' ? '' : cur.who; text = cur.text; }
  if (saveNote && run.step === 'DONE' && !text) text = Story.say(saveNote);
  const keys = showKeys ? controls() : '';
  const html = (obj ? '<div class="obj">' + esc(obj) + '</div>' : '') +
    (left ? '<div class="left">' + esc(left) + '</div>' : '') +
    (hint ? '<div class="hint">' + esc(hint) + '</div>' : '') +
    (text ? '<div class="say">' + (who ? '<b>' + esc(who) + '</b> ' : '') + esc(text) + '</div>' : '') +
    (v.buttons.length ? '<div class="btns">' + v.buttons.map(btn).join('') + '</div>' : '') + keys;
  if (html !== drawn) { $('story').innerHTML = html; drawn = html; }
  $('story').hidden = !html;

  /* KNOCKED OUT, if the flyers came and won */
  const m = v.modal;
  const mk = m ? JSON.stringify(m) : '';
  if (mk !== $('stModal').dataset.k && !resultShown) {
    $('stModal').dataset.k = mk;
    if (m) {
      $('stmTitle').textContent = m.title ? Story.say(m.title) : '';
      $('stmTitle').hidden = !m.title;
      $('stmText').textContent = m.text ? Story.say(m.text) : '';
      $('stmText').hidden = !m.text;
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

/* CHAPTER 04 COMPLETE · THE OLD ENTRANCE, with what it came to whatever
   was heard of it (C04_H01); then chapter 05 if it is here, or "More
   chapters are not available yet." (M01_H14). */
function showResult() {
  resultShown = true;
  pres.leave();
  const m = $('stModal');
  m.dataset.k = 'result';
  $('stmTitle').textContent = Story.say('C04_H08'); $('stmTitle').hidden = false;
  const next = progress.installed('C05');
  $('stmText').textContent = Story.say('C04_H01') + (next ? '' : '  ' + Story.say('M01_H14')) + (saveNote ? '  ' + Story.say(saveNote) : '');
  $('stmText').hidden = false;
  const btns = next ? [{ id: 'next', cue: 'M00_H13', primary: true }, { id: 'menu', cue: 'M00_H14' }] : [{ id: 'menu', cue: 'M00_H14', primary: true }];
  btns.push({ id: 'replay', cue: 'M00_H15' });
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
    case 'skipTalk': pres.skip(); heard(pres.tick(0)); draw(); return;   /* the rest of this exchange goes; the recap comes at once */
    case 'menu': ctx.menu(); return;
    case 'replay': ctx.chapter('C04'); return;
    case 'next': ctx.chapter('C05'); return;   /* CONTINUE STORY: offered only when chapter 05 is installed */
  }
  if (run.step === 'DONE' && !resultShown) { showResult(); return; }
  stage.apply(run.dispatch({ type: 'ui', cmd: id }));
  draw();
}

function primary() {
  const el = !$('stModal').hidden ? $('stModal').querySelector('button.pri') : $('story').querySelector('button.pri');
  if (el) press(el.dataset.id);
  else if (run && run.step === 'DONE' && !resultShown) showResult();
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

window.C04Play = {
  start, stop, afterStep, frame, note,
  get active() { return !!run; },
  /* for whoever is debugging, and for the tests */
  get debug() {
    if (!run) return null;
    const who = id => { const p = S.getPlayer(world, id); return p && { x: p.x, y: p.y, z: p.z, yaw: p.yaw, name: p.name }; };
    const h = hanky();
    return { chapter: 'C04', step: run.step, facts: run.facts, at: run.at, epoch: run.epoch, error: run.error, view: run.view(), actors: run.actors,
             enc: run.enc, failed: run.failed, stuck: run.stuckT, features: run.features,
             tready: who(C04.TREADY),
             hanky: h && { x: h.x, y: h.y, z: h.z, gun: h.gun, ammo: h.ammo, inv: h.inv, hp: h.hp, onGround: !!h.onGround },
             things: world.enemies.map(e => ({ id: e.id, kind: e.kind, x: e.x, y: e.y, z: e.z })),
             talk: { playing: pres.playing, line: pres.current && pres.current.id, who: pres.current && pres.current.who,
                     heard: [...pres.heard], log: pres.log.slice(), cool: pres.coolT },
             lines: pres.current ? [pres.current.text] : [], result: resultShown, saved: !saveNote,
             level: L, press };
  }
};
})();
