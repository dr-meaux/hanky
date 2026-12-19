/* HANKY — STORY in the browser: the session around story.js.

   main.js runs the world as it always does; this is told after every sim
   step what happened (the world's story log), turns that into the runner's
   events, carries out what the runner asks (spawn exactly these walkers,
   take a checkpoint, put it back), and keeps the story card on screen up
   to date. Start it, and stop it, and the rest of the game never knows it
   was there: the story's world has the only story log, and a normal world
   is made fresh by the normal menu. */
(function () {
'use strict';

const S = Sim, $ = id => document.getElementById(id);
const L = Story.C01;
const HANKY_ID = 1, GARY_ID = 2;

let ctx = null;             /* what main.js lends: play, menu, waves (carry on in this world), slot */
let world = null, run = null, progress = null;
let gary = null;            /* the practice partner, while he is in the arena */
let beforeChallenge = null;  /* scores before the optional wave, for NORMAL TUTORIAL */
let snap = null;            /* the pre-wave checkpoint */
let pres = null;            /* who is talking, and when: presenter.js */
let resultShown = false, resultT = 0, saveNote = '';
let wasAway = false, lookYaw = 0, moved = false, offensive = false;
let anchor = null;          /* where Gary was put in a scene of the branch; null: the yard */
let scene = '', seen = {};  /* that scene, and what it has noticed since it was built (Rebellion.watch) */
let showKeys = false;
let drawn = '';             /* what the card shows, so it is only rebuilt when it changes */

/* ---------------- start and stop ---------------- */

function vAudit(type, detail) { if (typeof Voice !== 'undefined' && Voice.auditing) Voice.auditEvent(type, detail); }
function musicState() { return typeof Music === 'undefined' ? null : { on: Music.on, playing: Music.playing, paused: Music.paused, time: Music.time }; }

function start(c) {
  ctx = c;
  vAudit('chapter-start', { chapter: 'C01', musicBefore: musicState() });
  if (typeof Music !== 'undefined') Music.enterStory();
  vAudit('music-handoff', { musicAfter: musicState() });
  world = Story.buildC01(S);
  const h = S.addPlayer(world, { id: HANKY_ID, name: 'HANKY', color: 'red', home: { x: L.hanky.x, z: L.hanky.z } });
  place(h, L.hanky.x, L.hanky.z);
  h.yaw = 0;
  h.inv = L.stock;
  gary = addGary(L.gary.x, L.gary.z, Story.say('M01_H18'));
  run = new Story.Runner({ touch: ctx.touchy, runId: Date.now() % 100000, rebellion: !!Story.FEATURES.rebellion });
  progress = new Story.Progress(storage());
  /* new for every run of the chapter: its history goes with it, so a whole
     replay hears everything again and a retry does not */
  pres = new Presenter.Presenter({ cues: Cues, features: Story.FEATURES, dwell: lineTime });
  if (typeof Voice !== 'undefined') Voice.preload();
  beforeChallenge = null; snap = null; resultShown = false; resultT = 0; saveNote = '';
  wasAway = false; moved = false; offensive = false; showKeys = false; drawn = ''; anchor = null; scene = ''; seen = {};
  ctx.play(world);
  /* looking down +z, with the crosshair on Gary: holding fire from the
     first frame hits him (the usual opening pitch had it on the floor) */
  Render.cam.yaw = Math.PI;
  Render.pointAt(h, gary.x, gary.y + 0.8, gary.z);
  lookYaw = Render.cam.yaw;
  Render.setHint('', 0);
  $('story').hidden = false;
  apply(run.start());
  draw();
  return world;
}

function stop() {
  if (!run) return;
  if (typeof Voice !== 'undefined') { Voice.auditCaption(null, null); Voice.reset('session-exit'); }
  vAudit('chapter-exit', { step: run.step, epoch: run.epoch, stage: run.reb.stage });
  if (world) world.log = null;
  run = null; world = null; gary = null; snap = null; pres = null;
  $('story').hidden = true;
  const modal = $('stModal');
  modal.hidden = true;
  if (modal.dataset.result === 'c01') {
    delete modal.dataset.result;
    for (const attr of ['role', 'aria-modal', 'aria-labelledby', 'aria-describedby', 'tabindex']) modal.removeAttribute(attr);
  }
}

/* a line's time on screen: long enough to read, and, if it has a
   recording (voice.js), long enough to hear */
function lineTime(text, id) {
  return Math.max(Story.dwell(text), typeof Voice !== 'undefined' ? Voice.length(id) : 0);
}

function storage() { try { return localStorage; } catch (e) { return null; } }

/* stand somebody on the ground at (x, z) */
function place(p, x, z) {
  p.x = x; p.z = z; p.y = Story.groundAt(S, world, x, z);
  p.vx = p.vy = p.vz = 0;
  p.teleport = (p.teleport || 0) + 1;
}

function addGary(x, z, name) {
  const g = S.addPlayer(world, { id: GARY_ID, name, color: 'dummy', home: { x, z } });
  place(g, x, z);
  g.protT = 0;              /* he can be shot at once: no waiting before the first shot */
  return g;
}

const hanky = () => world && S.getPlayer(world, HANKY_ID);

/* ---------------- every sim step ---------------- */

/* The world's story log, one step's worth, as the runner's events (see
   Story.observe), handed to the runner as one batch. */
function afterStep(w) {
  if (!run || w !== world) return;
  const o = Story.observe(S, w, { hanky: HANKY_ID, gary: gary ? GARY_ID : 0, epoch: run.epoch, wasAway, anchor });
  /* in a scene of the branch, Gary comes back exactly where the scene put
     him, not on top of whatever is near it (a cage's roof) */
  if (anchor && gary && !(gary.downT > 0) && o.ev.some(e => e.type === 'up')) Rebellion.put(S, w, gary, anchor);
  /* and whether Hanky is out of it yet, and how */
  if (scene) { const e = Rebellion.watch(scene, w, hanky(), seen); if (e) o.ev.push(Object.assign(e, { epoch: run.epoch })); }
  /* the first knockout takes the "practice partner" off his name, before
     the knockout's banner reads it */
  if (o.garyKo && gary) gary.name = 'GARY';
  if (o.offensive) offensive = true;
  wasAway = o.away;
  if (o.ev.length) apply(run.batch(o.ev));
}

/* things main.js knows and the log does not: what building came to */
function note(type, data) {
  if (!run) return;
  if (type === 'build') apply(run.dispatch({ type: 'build', ok: !!data.ok, piece: data.piece, reason: data.reason || '' }));
}

/* ---------------- what the runner asks for ---------------- */

function apply(effects) {
  for (const f of effects) {
    const h = hanky();
    switch (f.do) {
      case 'say':                             /* one line, a recap: said again if asked again */
        pres.play(f.cue, { once: false });
        break;
      case 'seq':                             /* an exchange from the sheet, with the runner's guards */
        /* now: an answer to what Hanky just did, so whatever else was being
           said gives way to it at once */
        if (pres.play(f.name, Story.talk(run, f, pres.rows(f.name))) && f.now && pres.playing && pres.playing !== f.name) pres.skip();
        break;
      case 'hush':                            /* the scene changed: nothing waiting is said after it */
        pres.leave();
        break;
      case 'shortIntro':                      /* the practice has begun: the intro gives way */
        shortenIntro('first-real-hit');
        break;
      case 'holdDown':
        if (h) h.downT = Infinity;            /* down until RETRY: the sim must not bring him back on its own */
        Input.unlock();
        break;
      case 'removeGary':
        if (gary) {
          Render.burst(gary.x, gary.y + 0.8, gary.z, [0.6, 0.6, 0.64], 14, 4, 0.16, 0.6, 2);
          S.removePlayer(world, GARY_ID);
          gary = null;
        }
        break;
      case 'heal':
        if (h) h.hp = S.HP_MAX;
        break;
      case 'checkpoint': {
        let ok = false;
        try {
          snap = {
            vox: world.vox.slice(), items: world.items.map(i => Object.assign({}, i)),
            scores: scores(h),
            camera: { yaw: Render.cam.yaw, pitch: Render.cam.pitch, dist: Render.cam.dist },
            h: { x: h.x, y: h.y, z: h.z, yaw: h.yaw, inv: h.inv, gun: h.gun, ammo: h.ammo }
          };
          ok = snap.vox.length === world.vox.length;
        } catch (e) { snap = null; }
        apply(run.dispatch({ type: 'checkpoint', ok }));
        break;
      }
      case 'spawn': {
        const ids = Story.spawnRoster(S, world, f.roster);
        apply(run.dispatch({ type: 'spawned', ids }));
        break;
      }
      case 'despawn':
        world.enemies = world.enemies.filter(e => f.ids.indexOf(e.id) < 0);
        break;
      case 'restore':
        restore(f.prepare);
        break;
      case 'stage':                           /* the branch: a scene built in place */
        loadStage(f.stage, f.hush !== false, f.keep);
        break;
      case 'resetGary':
        if (gary) {
          if (anchor) Rebellion.put(S, world, gary, anchor);   /* where the scene put him, not where the yard did */
          else place(gary, L.gary.x, L.gary.z);
          gary.hp = S.HP_MAX; gary.downT = 0; gary.stun = 0; gary.protT = 0;
          Render.burst(gary.x, gary.y + 0.8, gary.z, [0.6, 0.6, 0.64], 10, 4, 0.14, 0.5, 2);
          wasAway = false;
          apply(run.dispatch({ type: 'garyAway', v: false }));
        }
        break;
      case 'result':
        result();
        break;
    }
  }
}

/* One of the branch's scenes, built in place (rebellion.js): the same
   world and renderer, nothing from the scene before carried into it,
   everybody where the scene says, whole and still, and the camera on Gary.
   If it cannot be built, the yard is put back (or kept, if nothing was
   touched) and the runner is told, so the practice goes on. */
function scores(h) {
  return { world: { kills: world.kills, score: world.score }, player: { kills: h.kills, score: h.score, deaths: h.deaths } };
}

function restoreScores(h, saved) {
  Object.assign(world, saved.world);
  Object.assign(h, saved.player);
}

function loadStage(stage, hush, keep) {
  vAudit('scene-change', { stage, hush: !!hush, keep: keep || null, previousStage: run.reb.stage });
  if (hush) pres.leave(keep);               /* nothing waiting is said over the new scene, but the line it came with */
  const profile = typeof HankyPerf !== 'undefined' && HankyPerf.active;
  const start = profile ? performance.now() : 0;
  if (profile) HankyPerf.label('C01/'+stage);
  const { st, ok } = Rebellion.load(S, world, stage, { hanky: hanky(), gary }, run.detour);
  if (st) {
    ctx.clearActions();
    Render.setWorld(world);                 /* one remesh, the camera snapped, not swept */
    if (profile) HankyPerf.event('scene-replacement', {durationMs:performance.now()-start,stage:st.stage,ok});
    const h = hanky();
    Render.cam.yaw = (st.hanky.yaw || 0) + Math.PI;
    const preparation = st.stage === 'adv' || stage === 'normalPrep';
    if (preparation) {
      snap = null;
      if (st.stage === 'adv') beforeChallenge = scores(h);
      else if (beforeChallenge) restoreScores(h, beforeChallenge);
      h.gun = ''; h.ammo = 0;
      Render.pointAt(h, h.x, h.y + 1, h.z + 32);
    } else if (gary) Render.pointAt(h, st.gary.x, st.gary.y + 0.8, st.gary.z);
    lookYaw = Render.cam.yaw;
    Render.burst(h.x, h.y + 0.8, h.z, [0.85, 0.85, 0.9], 16, 5, 0.16, 0.6, 2);
    anchor = preparation || st.stage === 'normal' ? null : st.anchor;
    scene = anchor ? st.stage : ''; seen = {};
    wasAway = false;
  }
  apply(run.staged(stage, ok));
}

/* The rest of the intro goes, and what it was for is said in one line: on
   SKIP INTRO, and once Hanky really hits Gary. The history is there for
   whoever stands and listens, never in the way of whoever plays. */
function shortenIntro(reason) {
  vAudit('intro-action', { reason: reason || 'unknown', introActive: pres.playing === 'I1' });
  if (pres.playing !== 'I1') return;
  pres.play('M00_H03', { front: true });
  pres.skip();
}

/* The checkpoint, put back as one piece: the ground as it was (your fort
   included), Hanky where he stood with what he had, nobody else about. A
   new epoch, so nothing from the attempt before can count in this one. */
function restore(prepare) {
  if (!snap) return;
  vAudit('checkpoint-restore', { epoch: run.epoch });
  if (typeof HankyPerf !== 'undefined' && HankyPerf.active) HankyPerf.label('C01/checkpoint-restore');
  world.vox.set(snap.vox);
  world.bdmg.clear();
  world.edits.length = 0;
  world.enemies = []; world.bullets = []; world.fx.length = 0; world.log.length = 0;
  world.items = snap.items.map(i => Object.assign({}, i));
  const h = hanky();
  Rebellion.put(S, world, h, snap.h);
  Object.assign(h, snap.h);
  restoreScores(h, snap.scores);
  h.hp = S.HP_MAX; h.downT = 0; h.protT = S.PROTECT;
  ctx.clearActions();
  Render.setWorld(world);
  Object.assign(Render.cam, snap.camera);
  run.restored(prepare);
  pres.leave();                             /* a new attempt: nothing from the last one is said in it */
}

/* The wave is over and Hanky is standing: the chapter is done, once. Gary
   comes back on open ground near where he is wanted (or the lines play
   without him), and the result waits for the lines or for a press. */
function result() {
  saveNote = progress.complete('C01') ? '' : 'M01_H16';
  const h = hanky();
  let spot = null;
  for (let i = 0; i < 16 && !spot; i++) {
    const x = Math.floor(L.garyAfter.x + (i ? (i % 5) - 2 : 0)), z = Math.floor(L.garyAfter.z + (i ? ((i / 5) | 0) - 1 : 0));
    if (S.topAt(world, x, z) + 1 === L.clearing.top && !S.solidAt(world, x, L.clearing.top, z) && !S.solidAt(world, x, L.clearing.top + 1, z))
      spot = [x + 0.5, z + 0.5];
  }
  if (!spot && h) spot = [h.x + 2, h.z];
  if (spot) {
    gary = addGary(spot[0], spot[1], 'GARY');
    gary.protT = Infinity;                /* not a target any more */
  }
  Render.banner(Story.say(run.advanced ? 'RB_H07' : 'C01_H27'), 3.5);
  /* a second of quiet, Gary's question, the answer; without Gary there is
     no question, and so no answer either */
  pres.leave();
  const name = run.advanced ? 'advanced_result' : 'trial_result';
  const o = Story.talk(run, { name }, pres.rows(name));
  o.wait[run.advanced ? 'RB_G01' : 'C01_G07'] = () => !!gary;
  o.maxWait = 0;
  pres.play(name, o);
  resultT = 0;
}

/* ---------------- every frame ---------------- */

const TALKED = ['end', 'skipped', 'cancelled', 'dropped', 'expired', 'rejected'];

function frame(dt, me, slot) {
  if (!run) return null;
  if (typeof HankyPerf !== 'undefined' && HankyPerf.active) HankyPerf.label('C01/'+(run.reb.stage||'yard')+'/'+run.step);
  const h = hanky();
  const wasMoved = moved;
  if (h && Math.hypot(h.vx, h.vz) > 0.5) moved = true;
  if (Math.abs(Render.cam.yaw - lookYaw) > 0.4) moved = true;
  if (!wasMoved && moved) vAudit('first-movement-or-look', { introActive: pres.playing === 'I1' });
  apply(run.tick(dt, { buildSlot: slot > 0, offensive, moved }));
  offensive = false;
  if (gary && h && !(gary.downT > 0) && !(gary.stun > 0)) gary.yaw = Math.atan2(h.x - gary.x, h.z - gary.z);

  for (const e of pres.tick(dt)) {
    vAudit('presenter', { event: e.type, name: e.name, why: e.why || null, ids: e.ids || null });
    if (e.type === 'line' && typeof Voice !== 'undefined') Voice.line(e.name);   /* a recorded line is heard with its caption */
    if (e.type === 'presented' && e.name === 'C01_N13') progress.receipt('C01_N13');   /* once per campaign: chapter 02 will not say it again */
    /* an exchange is over, said or not: the branch waits for its lines */
    if (TALKED.indexOf(e.type) >= 0 && run) apply(run.dispatch({ type: 'talked', name: e.name }));
  }
  if (run.step === 'RESULT') {
    resultT += dt;
    if (!resultShown && (!pres.busy || resultT > (run.advanced ? 16 : 8))) showResult();
  }
  draw();
  return null;              /* the story card says how many are left; the wave card would sit under it */
}

/* ---------------- the card ---------------- */

function btn(b) {
  const label = b.label || Story.say(b.cue);
  const key = b.primary && !ctx.touchy ? '<i>ENTER</i>' : '';
  return '<button data-id="' + b.id + '"' + (b.primary ? ' class="pri"' : '') + '>' + key + esc(label) + '</button>';
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function draw() {
  if (!run) return;
  const v = run.view();
  if (run.step === 'MEET' && moved && (v.hint === 'C01_H02' || v.hint === 'C01_H03')) v.hint = '';
  /* the intro can be skipped, never the practice under it: control is there from the first frame */
  if (pres.playing === 'I1') v.buttons.unshift({ id: 'skipIntro', cue: 'M00_H04', primary: true });
  const obj = v.obj ? Story.say(v.obj, v.objArgs) : '';
  const left = run.step === 'WAVE_1' && v.left > 0 ? v.left + ' LEFT' : '';   /* as the wave card says it */
  const hint = v.hint ? Story.say(v.hint) : '';
  /* the line being said, if one is */
  let who = '', text = '';
  const cur = pres.current;
  if (typeof Voice !== 'undefined') Voice.sync(cur);
  if (cur) { who = cur.who === 'HUD' ? '' : cur.who; text = cur.text; }
  if (saveNote && run.step === 'RESULT' && !text) text = Story.say(saveNote);
  /* and Gary's offer in a line of its own, beside the narrator, not after
     him: while Gary is up, and not while Gary himself is talking */
  const offer = v.offer && gary && !(gary.downT > 0) && !(cur && cur.who === 'GARY') ? Story.cue(v.offer) : null;
  const keys = showKeys ? controls() : '';
  const html = (obj ? '<div class="obj">' + esc(obj) + '</div>' : '') +
    (left ? '<div class="left">' + esc(left) + '</div>' : '') +
    (hint ? '<div class="hint">' + esc(hint) + '</div>' : '') +
    (text ? '<div class="say">' + (who ? '<b>' + esc(who) + '</b> ' : '') + esc(text) + '</div>' : '') +
    (offer ? '<div class="say offer"><b>' + esc(offer.who) + '</b> ' + esc(offer.text) + '</div>' : '') +
    (v.buttons.length ? '<div class="btns">' + v.buttons.map(btn).join('') + '</div>' : '') + keys;
  if (html !== drawn) { $('story').innerHTML = html; drawn = html; }
  $('story').hidden = !html;
  if (typeof Voice !== 'undefined') Voice.auditCaption(cur, offer ? { id: v.offer, who: offer.who, text: offer.text } : null);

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

/* the controls, from the cue sheet, for the hands this device has */
function controls() {
  const ids = ctx.touchy ? ['C01_H03', 'C01_H06', 'C01_H09', 'C01_H12', 'C01_H15', 'C01_H18', 'M01_H04']
                         : ['C01_H02', 'C01_H05', 'C01_H08', 'C01_H11', 'C01_H14', 'C01_H17', 'M01_H03'];
  return '<div class="keys">' + ids.map(id => esc(Story.say(id))).join('<br>') + '</div>';
}

function showResult() {
  resultShown = true;
  const m = $('stModal');
  m.dataset.k = 'result';
  m.dataset.result = 'c01';
  $('stmTitle').textContent = Story.say(run.advanced ? 'RB_H07' : 'C01_H27'); $('stmTitle').hidden = false;
  $('stmText').textContent = saveNote ? Story.say(saveNote) : '';
  $('stmText').hidden = !saveNote;
  /* Describe both destinations before the choice. Even an untouched arena
     carries on in WAVES; neither the fort nor a new round is assumed. */
  const choice = (id, cue, detail) => '<button data-id="' + id + '">' +
    esc(Story.say(cue)) + '<span class="result-detail">' + esc(Story.say(detail)) + '</span></button>';
  const next = progress.installed('C02');
  $('stmBtns').innerHTML = (next ? choice('next', 'M00_H13', 'C01_H30') : '') +
    choice('waves', 'C01_H28', 'C01_H29') + btn({ id: 'menu', cue: 'M00_H14' });
  m.setAttribute('role', 'dialog');
  m.setAttribute('aria-modal', 'true');
  m.setAttribute('aria-labelledby', 'stmTitle');
  if (saveNote) m.setAttribute('aria-describedby', 'stmText');
  m.setAttribute('tabindex', '-1');
  m.hidden = false;
  Input.unlock();
  /* Focus the question, not an answer: Enter cannot choose for the player. */
  m.focus();
}

/* ---------------- pressing things ---------------- */

function press(id) {
  if (!run) return;
  switch (id) {
    case 'controls': showKeys = !showKeys; draw(); return;
    case 'skipIntro':
      shortenIntro('deliberate-skip');
      draw();
      return;
    case 'menu': ctx.menu(); return;
    case 'waves': {
      if (!resultShown || run.step !== 'RESULT') return;
      /* the same world carries on as WAVES from wave 2: Gary goes as he did
         at READY, the story steps out, and the ground stays as it is */
      const c = ctx, w = world;
      apply([{ do: 'removeGary' }]);
      stop();
      Story.handOff(S, w, 2, HANKY_ID);
      c.waves(w);
      return;
    }
    case 'next':
      if (resultShown && run.step === 'RESULT' && progress.installed('C02')) ctx.chapter('C02');
      return;
  }
  if (run.step === 'RESULT' && !resultShown) { showResult(); return; }
  apply(run.dispatch({ type: 'ui', cmd: id }));
  draw();
}

function primary() {
  const el = !$('stModal').hidden ? $('stModal').querySelector('button.pri') : $('story').querySelector('button.pri');
  if (el) press(el.dataset.id);
  else if (run && run.step === 'RESULT' && !resultShown) showResult();
}

/* pointerdown, as the hotbar does: no focus left behind for space to press again */
function onButton(e) {
  if (!run || resultShown) return;
  const b = e.target.closest('button[data-id]');
  if (!b) return;
  /* A next-chapter action starts the new session synchronously. Its
     listener is on this same element: the same press must not reach it. */
  e.preventDefault(); e.stopImmediatePropagation();
  press(b.dataset.id);
}
$('story').addEventListener('pointerdown', onButton);
/* into the background: the jokes go, nothing is said late on the way back */
document.addEventListener('visibilitychange', () => {
  if (pres) vAudit('visibility', { hidden: document.hidden });
  if (document.hidden && pres) { pres.pause(); if (typeof Voice !== 'undefined') Voice.reset('background'); }
});
$('stModal').addEventListener('pointerdown', onButton);
$('stModal').addEventListener('click', e => {
  if (!run || !resultShown) return;
  const b = e.target.closest('button[data-id]');
  if (!b) return;
  e.stopPropagation();
  press(b.dataset.id);
});
$('stModal').addEventListener('keydown', e => {
  if (!run || !resultShown) return;
  /* Keep focus inside the question and let native buttons activate. The
     game's global Enter and jump shortcuts must not consume these keys. */
  if (e.key === 'Escape') return;
  e.stopPropagation();
  if (e.key !== 'Tab') return;
  const buttons = $('stmBtns').querySelectorAll('button');
  const first = buttons[0], last = buttons[buttons.length - 1];
  if (!first) return;
  const active = document.activeElement;
  if (!Array.from(buttons).includes(active) || (e.shiftKey ? active === first : active === last)) {
    e.preventDefault();
    (e.shiftKey ? last : first).focus();
  }
});

addEventListener('keydown', e => {
  if (!run || e.repeat || e.target.tagName === 'INPUT') return;
  if (e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); primary(); }
});

window.StoryPlay = {
  start, stop, afterStep, frame, note,
  get active() { return !!run; },
  /* for whoever is debugging, and for the tests */
  get debug() {
    return run && { step: run.step, facts: run.facts, epoch: run.epoch, attempt: run.attemptId, enc: run.enc,
                    confirm: run.confirm, failed: run.failed, error: run.error, view: run.view(),
                    gary: gary && { x: gary.x, y: gary.y, z: gary.z, name: gary.name, downT: gary.downT },
                    talk: { playing: pres.playing, line: pres.current && pres.current.id, heard: [...pres.heard], log: pres.log.slice() },
                    lines: pres.current ? [pres.current.text] : [], result: resultShown, saved: !saveNote, press, snap: !!snap,
                    reb: Object.assign({ detour: run.detour, anchor }, run.reb) };
  }
};
})();
