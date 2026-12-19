/* HANKY — STORY in the browser: chapter 02, "THE KING OF SOMEWHERE", the
   session around c02.js, as storyplay.js is around chapter 01.

   main.js runs the world; C02.Stage carries out what the runner asks of it
   (the same code the Node tests run); this says the lines through the
   presenter, keeps the story card up to date, marks the chest, and shows
   the result. Started from the menu (CONTINUE STORY, or the chapter row),
   or from chapter 01's result; stopped by any menu. */
(function () {
'use strict';

const S = Sim, $ = id => document.getElementById(id);
const L = C02.L;
const GOLD = [0.94, 0.73, 0.16], GREY = [0.6, 0.6, 0.64], RED = '#e8172a';

let ctx = null;             /* what main.js lends: play, menu, chapter (start one), slot, touchy */
let world = null, run = null, stage = null, progress = null, pres = null;
let cancelChest = null;
function clearChest() {
  if (cancelChest) cancelChest();
  cancelChest = null;
}
let resultShown = false, resultT = 0, saveNote = '', showKeys = false, drawn = '', markT = 0;

/* ---------------- start and stop ---------------- */

function start(c) {
  ctx = c;
  world = C02.build(S, new URLSearchParams(location.search).get('ditch') === 'original');
  progress = new Story.Progress(storage());
  run = new C02.Runner({ touch: ctx.touchy, runId: Date.now() % 100000, receipts: new Set(progress.data.receipts) });
  pres = new Presenter.Presenter({ cues: Cues, features: Story.FEATURES, dwell: Story.dwell });
  stage = new C02.Stage(S, world, run, hooks, {
    oldGary: new URLSearchParams(location.search).get('gary') === 'original'
  });
  stage.setUp();
  resultShown = false; resultT = 0; saveNote = ''; showKeys = false; drawn = ''; markT = 0;
  ctx.play(world);
  Render.cam.yaw = Math.PI;               /* looking down +z: the knoll, Tready and Gary on it */
  Render.cam.pitch = 0.3;                 /* flatter than usual: they stand above Hanky, and the card is over the sky */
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
  clearChest();
  if (world) world.log = null;
  run = null; world = null; stage = null; pres = null;
  $('story').hidden = true;
  $('stModal').hidden = true;
}

function storage() { try { return localStorage; } catch (e) { return null; } }
const hanky = () => world && S.getPlayer(world, C02.HANKY);

/* what the stage cannot do on its own: say things, and show them */
const hooks = {
  say: id => pres.play(id, { once: false }),
  seq: name => pres.play(name, C02.talk(run, { name })),
  hush: () => pres.leave(),
  held: () => Input.unlock(),
  puff: (p, gold) => Render.burst(p.x, p.y + 0.8, p.z, gold ? GOLD : GREY, gold ? 22 : 12, 4, 0.15, 0.6, 2),
  restored: () => { Render.setWorld(world); pres.leave(); },
  complete: () => { saveNote = progress.complete('C02') ? '' : 'M01_H16'; resultT = 0; }
};

/* ---------------- every sim step, every frame ---------------- */

function afterStep(w) {
  if (!run || w !== world) return;
  stage.step();
  if (run.step !== 'CHEST' && cancelChest) {
    clearChest();
    stage.lookAtCamp(0);
  }
}

/* things main.js knows and the log does not: what building came to */
function note(type, data) {
  if (!run || type !== 'build') return;
  stage.apply(run.dispatch({ type: 'build', ok: !!data.ok, reason: data.reason || '', piece: data.piece || '' }));
}

function frame(dt, me, slot) {
  if (!run) return null;
  const h = hanky();
  stage.apply(run.tick(dt, { buildSlot: slot > 0, offensive: stage.offensive, quiet: !pres.busy && !pres.optional }));
  stage.offensive = false;
  stage.lookAtCamp(dt);
  for (const e of pres.tick(dt))
    if (e.type === 'presented' && e.name === 'C01_N13') progress.receipt('C01_N13');   /* said once per campaign, and now it has been */
  /* the chest, marked until it is open: rising and fading, again and again */
  const v = run.view();
  markT -= dt;
  if (v.mark === 'chest' && markT <= 0) {
    markT = 1.1;
    clearChest();
    cancelChest = Render.pop(L.chest.x + 0.5, C02.top(S, L.chest.x, L.chest.z) + 1.6, L.chest.z + 0.5, '▼', RED, 1.1, true);
  }
  /* the attack is beaten: the result once the lines are said (or skipped) */
  if (run.step === 'DONE') {
    resultT += dt;
    if (!resultShown && ((!pres.busy && !pres.optional && resultT > 1) || resultT > 60)) showResult();
  }
  draw();
  return null;              /* the story card says how many are left */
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
  const left = run.step === 'ATTACK' && v.left > 0 ? v.left + ' LEFT' : '';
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

/* CHAPTER 02 COMPLETE · FIND A SECOND WAY OUT, with the plan in one line
   (M01_H08) whatever was heard of it; then on into chapter 03 when it is
   here (CONTINUE STORY), or, when it is not, a line that says so (M01_H14)
   instead of the button */
function showResult() {
  resultShown = true;
  pres.leave();
  const m = $('stModal');
  m.dataset.k = 'result';
  $('stmTitle').textContent = Story.say('C02_H11'); $('stmTitle').hidden = false;
  const next = progress.installed('C03');
  $('stmText').textContent = Story.say('M01_H08') + (next ? '' : '  ' + Story.say('M01_H14')) + (saveNote ? '  ' + Story.say(saveNote) : '');
  $('stmText').hidden = false;
  const btns = next ? [{ id: 'next', cue: 'M00_H13', primary: true }, { id: 'menu', cue: 'M00_H14' }]
                    : [{ id: 'menu', cue: 'M00_H14', primary: true }];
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
    case 'skipTalk': pres.skip(); draw(); return;     /* the rest of this exchange goes; the result has the plan */
    case 'menu': ctx.menu(); return;
    case 'replay': ctx.chapter('C02'); return;
    case 'next': ctx.chapter('C03'); return;   /* CONTINUE STORY: offered only when chapter 03 is installed */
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

window.C02Play = {
  start, stop, afterStep, frame, note,
  get active() { return !!run; },
  /* for whoever is debugging, and for the tests */
  get debug() {
    if (!run) return null;
    const who = id => { const p = S.getPlayer(world, id); return p && { x: p.x, y: p.y, z: p.z, skin: p.skin, color: p.color, name: p.name }; };
    const h = hanky();
    return { chapter: 'C02', step: run.step, facts: run.facts, epoch: run.epoch, attempt: run.attemptId, enc: run.enc,
             confirm: run.confirm, failed: run.failed, error: run.error, view: run.view(), actors: run.actors,
             gary: who(C02.GARY), tready: who(C02.TREADY), hanky: h && { x: h.x, y: h.y, z: h.z, gun: h.gun, ammo: h.ammo, inv: h.inv },
             talk: { playing: pres.playing, line: pres.current && pres.current.id, heard: [...pres.heard], log: pres.log.slice(), cool: pres.coolT },
             lines: pres.current ? [pres.current.text] : [], result: resultShown, saved: !saveNote, snap: !!stage.snap,
             level: L, press };
  }
};
})();
