/* HANKY — the P3 finale prototype in the browser: the session around
   finale.js, as shaftplay.js is around shaft.js.

   Started from the menu's STORY button when the page is opened with
   ?proto=finale (&c06=reset or live for how chapter 06 begins, &from=c06 to
   start there). main.js runs the world; Finale.Stage carries out what the
   runner asks on it; this says the lines, keeps the story card up to date,
   marks what is wanted in the world, and shows the result with the
   numbers gate P3 is judged on. It saves no progress: it is a test rig. */
(function () {
'use strict';

const S = Sim, $ = id => document.getElementById(id);
const L = Finale.level();

let ctx = null;             /* what main.js lends: play, menu, slot, touchy */
let opts = { c06: 'reset', from: 'c05' };
let world = null, run = null, stage = null;
let lines = [], lineT = 0;
let resultShown = false, exploring = false, showKeys = false, drawn = '', markT = 0, noted = false;

/* ---------------- start and stop ---------------- */

function start(c, o) {
  ctx = c;
  opts = { c06: o && o.c06 === 'live' ? 'live' : 'reset', from: o && o.from === 'c06' ? 'c06' : 'c05' };
  world = Finale.build(S);
  const h = S.addPlayer(world, { id: Finale.HANKY, name: 'HANKY', color: 'red' });
  h.x = L.start.x; h.z = L.start.z; h.y = L.start.stand; h.yaw = 0;
  h.inv = Story.C01.stock; h.hp = S.HP_MAX; h.gun = ''; h.ammo = 0;
  run = new Finale.Runner({ c06: opts.c06, from: opts.from, touch: ctx.touchy });
  stage = new Finale.Stage(S, world, L, run, hooks);
  lines = []; lineT = 0; resultShown = false; exploring = false; showKeys = false; drawn = ''; markT = 0; noted = false;
  ctx.play(world);
  Render.cam.yaw = Math.PI;               /* looking down +z, at the plateau */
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
  run = null; world = null; stage = null; lines = [];
  $('story').hidden = true;
  $('stModal').hidden = true;
}

const hanky = () => world && S.getPlayer(world, Finale.HANKY);

/* ---------------- what is said ---------------- */

function line(who, text, t) { lines.push({ who, text, t }); }
function say(id) {
  const c = Story.cue(id);
  if (c) line(c.who === 'HUD' ? '' : c.who, c.text, Story.dwell(c.text));
}
/* A sequence from the cue sheet, as the package times it: each line after
   its own delay, a silence as a pause of its own length, nothing that a
   feature switch has off (the palm). */
function seq(name) {
  for (const id of Cues.sequences[name] || []) {
    const c = Cues.cues[id];
    if (!c || (c.gate && !Story.FEATURES[c.gate])) continue;
    if (c.delay) line('', '', c.delay / 1000);
    if (c.kind !== 'SILENCE') say(id);
  }
}

/* what the stage tells the session about */
const hooks = {
  say,
  seq,
  banner: id => Render.banner(Story.say(id), 3.5),
  shake: () => Render.shake(0.25),
  down: () => Input.unlock(),
  /* the world was put back or loaded under the camera */
  moved: () => {
    Render.setWorld(world);
    if (run && run.step === 'EPILOGUE') Render.cam.yaw = Math.PI / 2;        /* along the three of them, west */
    else if (run && (run.step === 'LOAD06' || run.step === 'TO_EXIT')) Render.cam.yaw = -Math.PI / 2;   /* east, to the stair */
    lines = []; lineT = 0;
  },
  chapter: mode => {
    /* said once where nothing else said it: the break's card already did */
    if (mode === 'live') line('', Finale.PROTO.live, 4.5);
    else if (opts.from === 'c06' && !noted) line('', Finale.PROTO.reset, 6);
    noted = true;
  },
  gary: g => Render.burst(g.x, g.y + 0.8, g.z, [0.6, 0.6, 0.64], 12, 4, 0.14, 0.5, 2),
  /* "A little later...": a card, a beat, then E1 and E2 */
  ending: () => {
    lines = []; lineT = 0;
    Render.banner(Story.say('C06_S02').replace(/^\[|\]$/g, ''), 2.6);
    line('', '', 2.6);
    seq('E1');
    seq('E2');
  },
  result: () => {
    Render.banner(Story.say('C06_H05'), 3.5);
    showResult();
  }
};

/* ---------------- every sim step ---------------- */

function afterStep(w) {
  if (!run || w !== world) return;
  stage.step();
}

function note(type, data) {
  if (run && type === 'build') stage.apply(run.dispatch({ type: 'build', ok: !!data.ok }));
}

/* ---------------- every frame ---------------- */

function frame(dt) {
  if (!run) return null;
  const h = hanky();
  stage.apply(run.tick(dt));
  if (lines.length) {
    lineT += dt;
    if (lineT >= lines[0].t) { lines.shift(); lineT = 0; }
  }
  /* the lines are what the reunion and the ending wait for, and nothing else */
  if (!lines.length && (run.step === 'REUNION' || run.step === 'ENDING') && !run.confirm) stage.apply(run.dispatch({ type: 'ui', cmd: 'next' }));
  /* Gary and Tready look at Hanky */
  for (const id of [Finale.GARY, Finale.TREADY]) {
    const p = S.getPlayer(world, id);
    if (p && h) p.yaw = Math.atan2(h.x - p.x, h.z - p.z);
  }
  /* the mark: over B, over what is in the way, or over Gary — rising and
     fading, again and again */
  const v = run.view();
  markT -= dt;
  if (v.mark && markT <= 0) {
    markT = 1.1;
    const red = '#e8172a';
    if (v.mark === 'cap' && Shaft.capLeft(S, world, L))
      Render.pop(L.foot.x0 + L.W / 2, L.capY + (run.step === 'ROUTE' ? 3.2 : 2.4), L.foot.z0 + L.W / 2, '▼', red, 1.1, true);
    else if (v.mark === 'gary') {
      const g = S.getPlayer(world, Finale.GARY);
      if (g) Render.pop(g.x, g.y + 2.6, g.z, '▼', red, 1.1, true);
    } else if (v.mark === 'blockers' || v.mark === 'cap')
      for (const [x, y, z] of Shaft.blockers(S, world, L.passage, 3)) Render.pop(x + 0.5, y + 1.8, z + 0.5, '▼', red, 1.1, true);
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
  if (exploring) { v.obj = ''; v.hint = ''; v.buttons = [{ id: 'menu', cue: 'M00_H14' }]; v.modal = null; }
  const tag = Finale.PROTO.name + ' · ' + Finale.PROTO.mode.replace('{mode}', run.m.c06 ? run.m.c06.mode.toUpperCase() : opts.from === 'c06' ? 'RESET' : opts.c06.toUpperCase());
  const obj = v.obj ? Story.say(v.obj, v.objArgs) : '', hint = v.hint ? Story.say(v.hint) : '';
  const left = v.left > 0 ? v.left + ' LEFT' : '';
  let who = '', text = '';
  if (lines.length && lines[0].text) { who = lines[0].who; text = lines[0].text; }
  const html = (obj ? '<div class="obj">' + esc(obj) + '</div>' : '') +
    '<div class="left">' + esc(left ? left + ' · ' + tag : tag) + '</div>' +
    (hint ? '<div class="hint">' + esc(hint) + '</div>' : '') +
    (text ? '<div class="say">' + (who ? '<b>' + esc(who) + '</b> ' : '') + esc(text) + '</div>' : '') +
    (v.buttons.length ? '<div class="btns">' + v.buttons.map(btn).join('') + '</div>' : '') +
    (showKeys ? controls() : '');
  if (html !== drawn) { $('story').innerHTML = html; drawn = html; }
  $('story').hidden = false;

  if (resultShown) return;
  const m = v.modal, mk = m ? JSON.stringify(m) : '';
  if (mk !== $('stModal').dataset.k) {
    $('stModal').dataset.k = mk;
    if (m) {
      $('stmTitle').textContent = m.title ? Story.say(m.title) : ''; $('stmTitle').hidden = !m.title;
      const body = [m.text ? Story.say(m.text) : '', m.note || ''].filter(Boolean);
      $('stmText').innerHTML = body.map(esc).join('<br><br>'); $('stmText').hidden = !body.length;
      $('stmBtns').innerHTML = m.buttons.map(btn).join('');
      $('stModal').hidden = false;
      Input.unlock();
    } else $('stModal').hidden = true;
  }
}

function controls() {
  const ids = ctx.touchy ? ['C01_H03', 'C01_H06', 'C01_H09', 'C01_H12', 'C01_H15', 'C01_H18']
                         : ['C01_H02', 'C01_H05', 'C01_H08', 'C01_H11', 'C01_H14', 'C01_H17'];
  return '<div class="keys">' + ids.map(id => esc(Story.say(id))).join('<br>') + '</div>';
}

/* The campaign's own result — CAMPAIGN COMPLETE, the recap, KEEP EXPLORING
   (the quiet epilogue world is safe to walk about in), MAIN MENU; REPLAY
   CHAPTERS is not offered, as there is nothing to replay yet — then the
   numbers, and the rig's own ways round again. */
function showResult() {
  resultShown = true;
  const m = $('stModal');
  m.dataset.k = 'result';
  $('stmTitle').textContent = Story.say('C06_H05'); $('stmTitle').hidden = false;
  $('stmText').innerHTML = esc(Story.say('M01_H11')) + '<br><br><small>' + Finale.summary(run).map(esc).join('<br>') + '</small>';
  $('stmText').hidden = false;
  const other = opts.c06 === 'live' ? 'reset' : 'live';
  const btns = [{ id: 'explore', cue: 'C06_H06', primary: true }, { id: 'menu', cue: 'M00_H14' },
                { id: 'again', label: Finale.PROTO.again }, { id: 'mode', label: Finale.PROTO.mode.replace('{mode}', other.toUpperCase()) },
                { id: 'fromc06', label: Finale.PROTO.fromC06 }];
  $('stmBtns').innerHTML = btns.map(btn).join('');
  m.hidden = false;
  Input.unlock();
}

/* ---------------- pressing things ---------------- */

function press(id) {
  if (!run) return;
  switch (id) {
    case 'controls': showKeys = !showKeys; draw(); return;
    case 'menu': ctx.menu(); return;
    case 'explore': exploring = true; $('stModal').hidden = true; draw(); return;
    case 'again': start(ctx, opts); return;
    case 'mode': start(ctx, { c06: opts.c06 === 'live' ? 'reset' : 'live', from: 'c05' }); return;
    case 'fromc06': start(ctx, { c06: 'reset', from: 'c06' }); return;
    case 'next': lines = []; lineT = 0; break;           /* SKIP DIALOGUE */
  }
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
addEventListener('keydown', e => {
  if (!run || e.repeat || e.target.tagName === 'INPUT') return;
  if (e.key === 'Enter') { e.preventDefault(); primary(); }
});

window.FinalePlay = {
  start, stop, afterStep, frame, note,
  get active() { return !!run; },
  /* for whoever is debugging, and for the tests */
  get debug() {
    if (!run) return null;
    const who = id => { const p = S.getPlayer(world, id); return p && { x: p.x, y: p.y, z: p.z, skin: p.skin, color: p.color }; };
    return { proto: 'finale', opts, step: run.step, facts: run.facts, now: run.now, epoch: run.epoch, mode: run.mode,
             enc: run.enc, m: run.m, view: run.view(), confirm: run.confirm, failed: run.failed, error: run.error,
             saved: run.saved && run.saved.label, lines: lines.map(l => l.text), result: resultShown, exploring,
             gary: who(Finale.GARY), tready: who(Finale.TREADY), enemies: world.enemies.map(e => e.kind),
             level: L, stage, press };
  }
};
})();
