/* HANKY — the P2 shaft prototype in the browser: the session around
   shaft.js, as storyplay.js is around story.js.

   Started from the menu's STORY button when the page is opened with
   ?proto=shaft (and &w=2, 3 or 4 for the shaft's width). main.js runs the
   world; this reads each sim step, carries out what the runner asks
   (checkpoint, restore, no blocks for the climb), keeps the story card up
   to date, marks the cap, and measures how close the camera has to come
   while Hanky is down the shaft. It saves no progress: it is a test rig. */
(function () {
'use strict';

const S = Sim, $ = id => document.getElementById(id);
const HANKY_ID = 1;

let ctx = null;             /* what main.js lends: play, menu, slot, touchy */
let W = 3, L = null, world = null, run = null;
let snap = null;            /* the world as it was just after the opening */
let lines = [], lineT = 0;
let resultShown = false, showKeys = false, drawn = '', markT = 0;

/* ---------------- start and stop ---------------- */

function start(c, width) {
  ctx = c;
  L = Shaft.level(width);
  W = L.W;
  world = Shaft.build(S, W);
  const h = S.addPlayer(world, { id: HANKY_ID, name: 'HANKY', color: 'red' });
  home(h);
  run = new Shaft.Runner({ W, touch: ctx.touchy });
  snap = null; lines = []; lineT = 0; resultShown = false; showKeys = false; drawn = ''; markT = 0;
  ctx.play(world);
  Render.cam.yaw = Math.PI;               /* looking down +z, at the cap */
  Render.setHint('', 0);
  Render.banner('', 0);                   /* AGAIN mid-banner: SHAFT TEST DONE goes with the result */
  $('stModal').hidden = true; $('stModal').dataset.k = '';
  $('story').hidden = false;
  say('C05_D01');                         /* "Try underneath that." */
  draw();
  return world;
}

function stop() {
  if (!run) return;
  if (world) world.log = null;
  run = null; world = null; snap = null; lines = [];
  $('story').hidden = true;
  $('stModal').hidden = true;
}

const hanky = () => world && S.getPlayer(world, HANKY_ID);

/* Hanky where the test starts: on the ground, the cap ahead, the usual stock */
function home(h) {
  h.x = L.start.x; h.z = L.start.z; h.y = L.surface;
  h.vx = h.vy = h.vz = 0; h.yaw = 0;
  h.inv = Story.C01.stock; h.hp = S.HP_MAX; h.downT = 0; h.gun = ''; h.ammo = 0;
  h.teleport = (h.teleport || 0) + 1;
}

function say(id) {
  const c = Story.cue(id);
  if (c) lines.push({ who: c.who === 'HUD' ? '' : c.who, text: c.text, t: Story.dwell(c.text) });
}

/* ---------------- every sim step ---------------- */

function afterStep(w) {
  if (!run || w !== world) return;
  apply(run.batch(Shaft.observe(S, w, L, { hanky: HANKY_ID, epoch: run.epoch })));
}

function note(type, data) {
  if (run && type === 'build') apply(run.dispatch({ type: 'build', ok: !!data.ok }));
}

/* ---------------- what the runner asks for ---------------- */

function apply(effects) {
  for (const f of effects) {
    const h = hanky();
    switch (f.do) {
      case 'say': say(f.cue); break;
      case 'crumble':                     /* the old cap gives way: its dust and sound go out with the step's own */
        if (Shaft.crumble(S, world, L).length) Render.shake(0.25);
        break;
      case 'stock':
        if (h) h.inv = f.n;
        lines.push({ who: '', text: Shaft.PROTO.zero, t: 3 });
        break;
      case 'checkpoint': {
        let ok = false;
        try {
          snap = { vox: world.vox.slice(), items: world.items.map(i => Object.assign({}, i)),
                   h: { x: h.x, y: h.y, z: h.z, yaw: h.yaw, inv: h.inv } };
          ok = snap.vox.length === world.vox.length;
        } catch (e) { snap = null; }
        apply(run.dispatch({ type: 'checkpoint', ok }));
        break;
      }
      case 'restore': restore(f.snap); break;
      case 'result': result(); break;
    }
  }
}

/* back to the checkpoint after the opening, or (before it) to the arena as
   authored: one piece, a new epoch, nothing from before counting after */
function restore(fromSnap) {
  const h = hanky();
  world.bdmg.clear(); world.edits.length = 0;
  world.enemies = []; world.bullets = []; world.fx.length = 0; world.log.length = 0;
  if (fromSnap && snap) {
    world.vox.set(snap.vox);
    world.items = snap.items.map(i => Object.assign({}, i));
    h.x = snap.h.x; h.y = snap.h.y; h.z = snap.h.z; h.yaw = snap.h.yaw; h.inv = snap.h.inv;
    h.vx = h.vy = h.vz = 0; h.hp = S.HP_MAX; h.downT = 0; h.teleport = (h.teleport || 0) + 1;
  } else {
    world.vox.set(Shaft.build(S, W).vox);
    world.items = [];
    snap = null;
    home(h);
  }
  h.protT = S.PROTECT; h.stun = 0; h.grab = 0; h.fireCd = h.slamCd = 0; h.pf = h.ps = false;
  Render.setWorld(world);
  lines = [];
  apply(run.restored(fromSnap));
}

function result() {
  Render.banner(Shaft.PROTO.done, 3);
  showResult();
}

/* ---------------- every frame ---------------- */

function frame(dt, me, slot) {
  if (!run) return null;
  const h = hanky(), c = Render.cam;
  const cam = c.ready ? Math.hypot(c.ex - c.tx, c.ey - c.ty, c.ez - c.tz) : null;
  apply(run.tick(dt, { cam, inside: Shaft.inside(L, h), stock: h ? h.inv : null }));
  if (lines.length) {
    lineT += dt;
    if (lineT >= lines[0].t) { lines.shift(); lineT = 0; }
  }
  /* the mark: over the cap while there is one, over what is in the way
     once there is not — rising and fading, again and again */
  const v = run.view();
  markT -= dt;
  if (v.mark && markT <= 0) {
    markT = 1.1;
    if (v.mark === 'cap' && Shaft.capLeft(S, world, L)) Render.pop(L.foot.x0 + W / 2, L.capY + 2.4, L.foot.z0 + W / 2, '▼', '#e8172a', 1.1, true);
    else {
      const b = Shaft.blockers(S, world, L.passage, 3);
      for (const [x, y, z] of b) Render.pop(x + 0.5, y + 1.8, z + 0.5, '▼', '#e8172a', 1.1, true);
    }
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
  const tag = Shaft.PROTO.name + ' · ' + Shaft.PROTO.width.replace('{w}', W);
  const obj = v.obj ? Story.say(v.obj) : '', hint = v.hint ? Story.say(v.hint) : '';
  let who = '', text = '';
  if (lines.length && lines[0].text) { who = lines[0].who; text = lines[0].text; }
  const html = (obj ? '<div class="obj">' + esc(obj) + '</div>' : '') +
    '<div class="left">' + esc(tag) + '</div>' +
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
      $('stmTitle').textContent = ''; $('stmTitle').hidden = true;
      $('stmText').textContent = Story.say(m.text); $('stmText').hidden = false;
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

/* the numbers, and where to go next: the same width again, another, or out */
function showResult() {
  resultShown = true;
  const m = $('stModal');
  m.dataset.k = 'result';
  $('stmTitle').textContent = Shaft.PROTO.done; $('stmTitle').hidden = false;
  $('stmText').innerHTML = Shaft.summary(run).map(esc).join('<br>');
  $('stmText').hidden = false;
  const btns = [{ id: 'again', label: Shaft.PROTO.again, primary: true }];
  for (const n of Shaft.WIDTHS) if (n !== W) btns.push({ id: 'w' + n, label: Shaft.PROTO.width.replace('{w}', n) });
  btns.push({ id: 'menu', cue: 'M00_H14' });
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
    case 'again': start(ctx, W); return;
    case 'w2': case 'w3': case 'w4': start(ctx, +id.slice(1)); return;
  }
  apply(run.dispatch({ type: 'ui', cmd: id }));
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

window.ShaftPlay = {
  start, stop, afterStep, frame, note,
  get active() { return !!run; },
  get debug() {
    return run && { proto: 'shaft', W, step: run.step, facts: run.facts, now: run.now, epoch: run.epoch, m: run.m,
                    view: run.view(), confirm: run.confirm, lines: lines.map(l => l.text), result: resultShown,
                    snap: !!snap, level: L, press };
  }
};
})();
