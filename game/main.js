/* HANKY 3D — screens, lobby, and the loop that ties input, net and rendering
   together. Solo runs the simulation here; online renders the server's
   world, interpolated, with your own block predicted locally so the stick
   still feels instant — and your own digging and building too, so a block
   goes the moment your dig is done, not a round trip later. Your own shots
   fly the moment you fire; whether they hit is the server's to say. */
(function () {
'use strict';

const S = Sim;
const $ = id => document.getElementById(id);

const DELAY = 0.1;          /* render this far behind the server, for smooth interpolation */
const SEND_HZ = 30;
const LOOK = 0.0062;        /* radians of swing per pixel dragged */
const KEY_LOOK = 2.2;       /* radians a second with the arrow keys */

const overlay = $('overlay'), quitBtn = $('quit'), netInfo = $('netInfo');
const SCREENS = ['scrName', 'scrLobby', 'scrBusy', 'scrOver'];
const touchy = matchMedia('(pointer: coarse)').matches;

let phase = 'name';         /* name | busy | lobby | play | over */
let online = false;
let world = null;           /* solo: the real simulation. online: our copy of the server's */
let acc = 0, predAcc = 0;
let pendingWorld = null;    /* the arena arrives as a binary frame just before `begin` */
let snaps = [], renderTime = 0, roster = {};
let pred = null, predTele = -1;
let pendEdges = { jump: false }, sendAcc = 0;
let lobby = { players: [], mode: 'coop', state: 'lobby', room: '' };
let waitMsg = '';

/* the hotbar: FIGHT, then what BUILD puts up — block, wall, floor, stairs */
const NSLOT = 1 + S.PIECES.length;
let slot = 0, lastPiece = 1;
let digCell = '', digT = 0, buildT = 0, ghostT = 0;
let seq = 0, pending = [];  /* online: digs and builds sent and not yet answered */
let srvInv = S.INV_START, shownInv = -1;
let lastMarks = null, lastView = null, lastWave = null;

/* fighting */
const fightIn = { fire: false, fireE: false, slamE: false, aim: null };   /* what the hands want, for the next step */
let fireCd = 0, slamCd = 0;  /* online: our own guess at the server's timers, for the shots drawn at once */
let myShots = [];           /* online: our own shots, on screen the moment we fire */
let fxQueue = [];           /* online: what happened, held until the moment it happened is on screen */
let lastFxTime = -Infinity; /* one effects batch per authoritative snapshot, not per interpolated frame */
const flash = new Map();    /* who was just hit, and for how much longer they show it */
let spectate = 0, overShown = false, overT = -1;
let soloMode = 'coop';      /* alone: STORY, WAVES (co-op on your own) or FREE (dummies to practise on) */
const STORY_ON = typeof Story !== 'undefined' && Story.FEATURES.story && !/[?&]story=0/.test(location.search);
/* ?proto=shaft: STORY starts the P2 shaft prototype instead of chapter 01
   (&w=2, 3 or 4 for the shaft's width) — a test rig for the story's gate P2 */
const PROTO_SHAFT = STORY_ON && typeof Shaft !== 'undefined' && /[?&]proto=shaft\b/.test(location.search);
const PROTO_W = +((location.search.match(/[?&]w=(\d)/) || [])[1] || 3);
/* ?proto=finale: the P3 finale prototype instead (&c06=reset or live: how
   chapter 06 begins; &from=c06: start there) — a test rig for gate P3 */
const PROTO_FINALE = STORY_ON && !PROTO_SHAFT && typeof Finale !== 'undefined' && /[?&]proto=finale\b/.test(location.search);
const PROTO_OPTS = { c06: /[?&]c06=live\b/.test(location.search) ? 'live' : 'reset', from: /[?&]from=c06\b/.test(location.search) ? 'c06' : 'c05' };
const PROTO_NAME = PROTO_SHAFT ? Shaft.PROTO : PROTO_FINALE ? Finale.PROTO : null;
/* Chapter 01's branch, where Hanky slams Gary instead of shooting him
   (docs/story/HANKY-Disobedience-Plan.md), is on in STORY. ?rebellion=on
   (TEST VERSIONS) opens chapter 01 straight away, whatever is done;
   ?rebellion=off switches the branch off, for the trial as it was. */
const REBELLION_ON = STORY_ON && !PROTO_NAME && typeof Rebellion !== 'undefined' && /[?&]rebellion=on\b/.test(location.search);
if (REBELLION_ON) Story.FEATURES.rebellion = true;
if (typeof Story !== 'undefined' && (/[?&]rebellion=off\b/.test(location.search) || typeof Rebellion === 'undefined')) Story.FEATURES.rebellion = false;
/* ?chapter=c02 to c06: STORY opens that chapter whether the ones before
   it are done or not (TEST VERSIONS) */
const FORCE_CHAPTER = (() => {
  if (REBELLION_ON) return 'C01';
  const m = STORY_ON && !PROTO_NAME && location.search.match(/[?&]chapter=(c0[2-6])\b/);
  const id = m ? m[1].toUpperCase() : '';
  const here = { C02: typeof C02 !== 'undefined', C03: typeof C03 !== 'undefined', C04: typeof C04 !== 'undefined', C05: typeof C05 !== 'undefined', C06: typeof C06 !== 'undefined' };
  return here[id] ? id : '';
})();
/* &flyers=on with chapter 04 (TEST VERSIONS): the package's optional
   flyers, switched on for a playtest of them; off everywhere else */
const FLYERS_ON = FORCE_CHAPTER === 'C04' && /[?&]flyers=on\b/.test(location.search);
if (FLYERS_ON) Story.FEATURES.flyers = true;
let storyChapter = '';      /* the chapter STORY plays: picked in the chapter row, else the next one not done */
let chapterPick = '';       /* the one picked in the row, if one was */
/* whichever story session is running, if one is: they answer to the same calls */
const session = () => StoryPlay.active ? StoryPlay : typeof C02Play !== 'undefined' && C02Play.active ? C02Play :
                      typeof C03Play !== 'undefined' && C03Play.active ? C03Play :
                      typeof C04Play !== 'undefined' && C04Play.active ? C04Play :
                      typeof C05Play !== 'undefined' && C05Play.active ? C05Play :
                      typeof C06Play !== 'undefined' && C06Play.active ? C06Play :
                      PROTO_SHAFT && ShaftPlay.active ? ShaftPlay : PROTO_FINALE && FinalePlay.active ? FinalePlay : null;
const storyNote = (type, data) => { const ss = session(); if (ss) ss.note(type, data); };

/* an arena to slowly circle behind the menus; built once, never played in */
const menu = S.createWorld({ seed: 2024 });
let onMenuWorld = false;

/* ---------------- screens ---------------- */

function backdrop() {
  HankyPerf.label('menu');
  if (onMenuWorld) return;
  Render.setWorld(menu);
  Render.cam.dist = 34; Render.cam.pitch = 0.62;
  onMenuWorld = true;
}
function show(which) {
  const ss = session();
  if (ss) ss.stop();                          /* any menu ends a story session, cleanly */
  Input.unlock();
  for (const id of SCREENS) $(id).hidden = (id !== which);
  overlay.classList.remove('hide');
  document.body.classList.add('hideControls');
  quitBtn.hidden = true; $('mute').hidden = true;
  if (which !== 'scrBusy') backdrop();
  if (typeof Music !== 'undefined') Music.menus(true);   /* the theme song, on every menu */
  if (typeof Voice !== 'undefined' && Voice.auditing) Voice.auditEvent('menu-show', { screen: which,
    musicPlaying: typeof Music === 'undefined' ? null : Music.playing, musicPaused: typeof Music === 'undefined' ? null : Music.paused });
}
/* Cancel local input not yet delivered. Already simulated or sent actions
   are facts, not something a UI tap can undo. */
function clearQueuedHands() {
  const p = !online && world && world.players[0];
  if (!Input.state.act1) {
    fightIn.fire = fightIn.fireE = pendEdges.fire = false;
    if (p) { p.pf = false; p.in.fire = false; }
  }
  if (!Input.state.act2) {
    fightIn.slamE = pendEdges.slam = false;
    if (p) p.ps = false;
  }
}
/* A held button and the action queued for the next sim step must both be
   released when the story rebuilds a scene under the same player. */
function clearActions() {
  Input.clear();
  digCell = ''; digT = 0; buildT = 0;
  clearQueuedHands();
  pendEdges.jump = false;
  const p = !online && world && world.players[0];
  if (p) { p.pj = false; p.in.jump = false; }
  fightIn.aim = null;
}
function showGame() {
  if (typeof Music !== 'undefined') Music.menus(false);  /* and never over a game */
  overlay.classList.add('hide');
  document.body.classList.remove('hideControls');
  quitBtn.hidden = false; $('mute').hidden = false;
  quitBtn.textContent = online ? 'LOBBY' : 'MENU';
  clearActions();
  Render.cam.dist = 9; Render.cam.pitch = 0.42;
  ghostT = 3;
  fireCd = slamCd = 0; myShots = []; fxQueue = []; lastFxTime = -Infinity; flash.clear(); spectate = 0; overShown = false; overT = -1;
  heard.clear();
  slot = 0;
  drawHotbar();
  playHint();
}
function playHint() {
  Render.setHint(touchy ? 'HOLD SHOOT  ·  TAP SLAM  ·  PICK A PIECE UP TOP TO DIG AND BUILD'
                        : 'CLICK TO AIM  ·  LEFT SHOOTS  ·  RIGHT SLAMS  ·  Q OR WHEEL TO DIG AND BUILD', 8);
}
function busy(title, msg, back) {
  $('busyTitle').textContent = title;
  $('busyMsg').textContent = msg;
  $('bBusyBack').hidden = !back;
  phase = 'busy'; show('scrBusy');
}
function play(w) {
  HankyPerf.label(online ? 'online-'+w.mode : soloMode === 'story' ?
    (PROTO_SHAFT ? 'shaft-prototype' : PROTO_FINALE ? 'finale-prototype' : FORCE_CHAPTER || storyChapter || 'C01') : soloMode);
  world = w;
  Render.setWorld(w);
  onMenuWorld = false;
  phase = 'play';
  showGame();
}

/* ---------------- moving and looking ---------------- */

/* the stick means "away from the camera", so turn it into the world's axes */
function worldMove() {
  const b = Render.basis(), mx = Input.state.mx, my = Input.state.my;
  return { x: b.rx * mx + b.fx * my, z: b.rz * mx + b.fz * my };
}

function applyLook(dt) {
  const l = Input.takeLook();
  Render.look(-l.dx * LOOK + Input.state.keyYaw * KEY_LOOK * dt,
              l.dy * LOOK - Input.state.keyPitch * KEY_LOOK * dt,
              l.zoom);
}

/* ---------------- solo ---------------- */

function nameField() { return ($('fName').value || '').trim().slice(0, 12) || 'BLOCK'; }

/* Alone you either hold out against the waves — co-op with a team of one —
   or knock three practice dummies about, which stand near where you start
   and come back round there when you knock them over. */
function startSolo() {
  online = false;
  Net.disconnect();
  Net.store.set('bb.solo', soloMode);
  acc = 0;
  if (soloMode === 'story' && STORY_ON) {
    const sctx = {
      touchy, play, clearActions, slot: () => slot,
      menu: () => quitBtn.onclick(),
      waves: w => carryOn(w),
      chapter: id => startChapter(sctx, id),    /* CONTINUE STORY, REPLAY CHAPTER: straight into one */
      chapters: () => {                         /* REPLAY CHAPTERS: the menu, at the chapter row */
        quitBtn.onclick();
        if (!$('chapters').hidden) $('chapters').scrollIntoView({ block: 'center' });
      }
    };
    if (PROTO_SHAFT) ShaftPlay.start(sctx, PROTO_W);
    else if (PROTO_FINALE) FinalePlay.start(sctx, PROTO_OPTS);
    else startChapter(sctx, FORCE_CHAPTER || storyChapter || 'C01');
    return;
  }
  const w = S.createWorld({ mode: soloMode === 'coop' ? 'coop' : 'free' });
  const me = S.addPlayer(w, { id: 1, name: nameField(), color: 'red' });
  if (soloMode !== 'coop') for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + 0.6;
    S.addPlayer(w, { id: 2 + i, name: 'DUMMY ' + (i + 1), color: 'dummy', bot: true,
                     home: { x: me.x + Math.sin(a) * 8, z: me.z + Math.cos(a) * 8 } });
  }
  play(w);
}

/* One chapter of the story, whichever was running before stopped first;
   a chapter that is not installed here is chapter 01. */
function startChapter(sctx, id) {
  const ss = session();
  if (ss) ss.stop();
  if (id === 'C02' && typeof C02Play !== 'undefined') C02Play.start(sctx);
  else if (id === 'C03' && typeof C03Play !== 'undefined') C03Play.start(sctx);
  else if (id === 'C04' && typeof C04Play !== 'undefined') C04Play.start(sctx);
  else if (id === 'C05' && typeof C05Play !== 'undefined') C05Play.start(sctx);
  else if (id === 'C06' && typeof C06Play !== 'undefined') C06Play.start(sctx);
  else StoryPlay.start(sctx);
}

/* WAVES on your own, carried on in the world you are standing in: what the
   story hands over to when its trial is done ("continue from wave 2 in this
   arena"). Story.handOff has made it a co-op world; nothing is rebuilt and
   the camera stays put. The next wave comes after the usual break. AGAIN,
   at the end of the run, is a fresh WAVES. */
function carryOn(w) {
  soloMode = 'coop';
  if (world !== w) { play(w); return; }
  Input.clear();
  playHint();
}

function stepSolo(dt, edges) {
  const p = world.players[0], mv = worldMove();
  p.in.mx = mv.x; p.in.mz = mv.z; p.in.jump = Input.state.jump;
  if (edges.jump) p.pj = true;
  p.in.fire = fightIn.fire;
  if (fightIn.fireE) p.pf = true;
  if (fightIn.slamE) p.ps = true;
  if (fightIn.aim) { p.in.ax = fightIn.aim[0]; p.in.ay = fightIn.aim[1]; p.in.az = fightIn.aim[2]; }
  fightIn.fireE = fightIn.slamE = false;
  acc += dt;
  let guard = 8;
  while (acc >= S.TICK && guard-- > 0) {
    S.step(world, S.TICK); acc -= S.TICK;
    if (world.log) { const ss = session(); if (ss) ss.afterStep(world); }   /* the story hears each step on its own */
  }
  if (guard <= 0) acc = 0;
  world.edits.length = 0;
  for (const e of world.fx) playFx(e);
  world.fx.length = 0;
  hearShots(world.bullets, -1);
  const foes = world.enemies.filter(e => !e.dead && !e.hidden).map(e => Object.assign({}, e, {
    maxHp: S.ENEMY[e.kind].hp, flash: e.flash > 0, burrow: e.burrow > 0, stun: e.stun > 0
  }));
  const wave = world.mode === 'coop' ? { n: world.wave, left: foes.length, next: world.waveT > 0 ? Math.ceil(world.waveT) : 0, score: world.score } : null;
  /* the run is over when you go down: a moment to see it, then the score */
  if (world.over) {
    if (overT < 0) { overT = 0; Render.banner('RUN OVER', 3, 'WAVE ' + world.wave + '  \u00b7  ' + world.score + ' PTS'); Sound.play('over'); }
    overT += dt;
    if (overT > 2.8 && world.result) showResults(world.result);
  }
  return { view: { players: world.players, bullets: world.bullets, items: world.items, enemies: foes, vents: world.vents },
           me: p, bodies: world.players, foes, wave };
}

/* ---------------- online ---------------- */

function joinLobby() {
  const name = nameField(), room = ($('fRoom').value || 'MAIN').trim().toUpperCase() || 'MAIN';
  const server = $('fServer').value.trim();
  Net.store.set('bb.name', name);
  Net.store.set('bb.room', room);
  if (!server) { busy('NO SERVER', 'Enter the address of a HANKY server, or play solo.', true); return; }
  online = true;
  busy('CONNECTING', 'Reaching ' + Net.normalize(server) + '…', true);
  Net.connect(server, { name, room, color: Net.store.get('bb.color') });
}

Net.on('welcome', m => {
  lobby.room = m.room;
  phase = 'lobby'; show('scrLobby');
})
.on('lobby', m => {
  lobby = { players: m.players, mode: m.mode, state: m.state, room: m.room };
  const mine = m.players.find(p => p.id === Net.id);
  if (mine) Net.store.set('bb.color', mine.color);
  if (phase === 'lobby' || phase === 'busy') { phase = 'lobby'; show('scrLobby'); }
  drawLobby();
})
.on('world', buf => { pendingWorld = new Uint8Array(buf); })
.on('begin', m => {
  if (!pendingWorld) { busy('NO ARENA', 'The server started a round without sending the arena.', true); return; }
  let w;
  try { w = S.createWorld({ vox: S.unpackWorld(pendingWorld), mode: m.mode }); }
  catch (e) { busy('BAD ARENA', 'The arena did not arrive in one piece: ' + e.message + '.', true); return; }
  pendingWorld = null;
  roster = {};
  for (const p of m.players) roster[p.id] = p;
  snaps = []; renderTime = 0; pred = null; predTele = -1; predAcc = 0;
  seq = 0; pending = []; srvInv = S.INV_START;
  waitMsg = '';
  play(w);
})
.on('roster', m => { for (const p of m.players) roster[p.id] = p; })
.on('wait', m => { waitMsg = m.msg || ''; drawLobby(); })
.on('s', m => {
  const d = S.decode(m.d);
  /* the ground changes the moment it lands: it is what you collide against */
  if (world) for (const e of d.edits) S.setVoxel(world, e[0], e[1], e[2], e[3]);
  /* being thrown is physics, so it goes into your own block straight
     away; the rest waits until the moment it happened is on screen */
  if (d.time > lastFxTime) {
    lastFxTime = d.time;
    for (const e of d.fx) {
      if (e[0] === 'kb' && e[1] === Net.id) knock(e);
      else fxQueue.push({ t: d.time, e, actors: d });
    }
  }
  if (d.over && !overShown) {
    overShown = true;
    if (d.mode === 'coop') { Render.banner('RUN OVER', 3.5, 'WAVE ' + d.wave + '  \u00b7  ' + d.score + ' PTS'); Sound.play('over'); }
    else {
      const left = d.players.filter(p => p.lives !== 0);
      const win = left.length !== 1 ? '' : left[0].id === Net.id ? 'YOU WIN' : ((roster[left[0].id] || {}).name || '?') + ' WINS';
      Render.banner('ROUND OVER', 3.5, win);
      Sound.play(win === 'YOU WIN' ? 'win' : 'over');
    }
  }
  snaps.push(d);
  if (snaps.length > 24) snaps.shift();
  if (!renderTime) renderTime = d.time - DELAY;
  const mine = d.players.find(p => p.id === Net.id);
  if (mine) { srvInv = mine.inv; pending = pending.filter(q => q.s > mine.seq); }
  reconcile(d);
})
/* the server turned down something we had already shown: put back what is really there */
.on('fx', m => { if (world && Array.isArray(m.c)) for (const c of m.c) S.setVoxel(world, c[0], c[1], c[2], c[3]); })
.on('end', m => {
  if (phase !== 'play') return;
  if (m.result && m.result.players && m.result.players.length) return showResults(m.result);
  phase = 'lobby'; show('scrLobby'); drawLobby();
})
.on('err', m => {
  if (m.fatal) { busy('NO ROOM', m.msg, true); Net.disconnect(); }
  else { waitMsg = m.msg; drawLobby(); }
})
.on('close', () => {
  if (!online) return;
  if (phase === 'play' || phase === 'lobby' || phase === 'busy')
    busy('DISCONNECTED', 'Lost the server. Check the address and try again.', true);
})
.on('error', msg => { if (phase === 'busy' || phase === 'lobby') busy('NO CONNECTION', msg + '.', true); });

/* --- prediction: your own block moves the instant you press, on the same
       physics against the same blocks, and eases back onto what the server
       says whenever the two drift apart --- */

function initPred(sp) {
  pred = {
    id: sp.id, x: sp.x, y: sp.y, z: sp.z, vx: sp.vx, vy: sp.vy, vz: sp.vz,
    hw: S.PW / 2, h: S.PH, yaw: sp.yaw, onGround: sp.onGround, jumps: 1,
    in: { mx: 0, mz: 0, jump: false }, prevJump: false, pj: false, inv: sp.inv,
    stun: 0, faceT: 0
  };
}

/* the server threw you: go flying now, from wherever you see yourself */
function knock(e) {
  Render.shake(0.25);
  if (!pred) return;
  pred.vx = e[2]; pred.vy = e[3]; pred.vz = e[4];
  pred.onGround = false; pred.stun = S.STUN;
}

function reconcile(d) {
  const sp = d.players.find(p => p.id === Net.id);
  if (!sp) { pred = null; return; }
  if (!pred || sp.teleport !== predTele) { initPred(sp); predTele = sp.teleport; return; }
  /* the server's word is a little old by the time it lands: carry it
     forward by its own velocity before measuring how far off we are */
  const lead = Math.min(0.25, Net.ping / 2000);
  const tx = sp.x + sp.vx * lead, ty = sp.y, tz = sp.z + sp.vz * lead;
  const dx = tx - pred.x, dy = ty - pred.y, dz = tz - pred.z, err = Math.hypot(dx, dy, dz);
  if (err > 4) { pred.x = sp.x; pred.y = sp.y; pred.z = sp.z; pred.vx = sp.vx; pred.vy = sp.vy; pred.vz = sp.vz; }
  else if (err > 0.5) { pred.x += dx * 0.15; pred.y += dy * 0.15; pred.z += dz * 0.15; }
}

function predict(dt, mv, edges, held, vents) {
  if (!pred || !world) return;
  /* a tentacle has you: you go nowhere until it lets go */
  if (held) { mv = { x: 0, z: 0 }; pred.vx = pred.vz = 0; }
  pred.in.mx = mv.x; pred.in.mz = mv.z; pred.in.jump = Input.state.jump;
  if (edges.jump) pred.pj = true;
  /* fixed steps, like the server, so the two agree about every collision */
  predAcc += dt;
  let guard = 8;
  while (predAcc >= S.TICK && guard-- > 0) {
    /* lava coming up the shaft you are in carries you up with it, as it does on the server */
    for (const v of vents) {
      if (v.kind !== 'lava' || Math.hypot(pred.x - v.x, pred.z - v.z) >= 0.5 + pred.hw) continue;
      if (pred.y < S.lavaLevel(v) && pred.y + pred.h > S.BEDROCK) { pred.vy = Math.max(pred.vy, 12); pred.onGround = false; }
    }
    S.movePlayer(world, pred, S.TICK, S.edgesOf(pred));
    predAcc -= S.TICK;
  }
  if (guard <= 0) predAcc = 0;
}

const turn = (a, b, u) => {
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return a + d * u;
};
function mix(a, b, u) {
  if (a.teleport !== b.teleport) return Object.assign({}, b);   /* a respawn is not a slide */
  const o = Object.assign({}, b);
  o.x = a.x + (b.x - a.x) * u;
  o.y = a.y + (b.y - a.y) * u;
  o.z = a.z + (b.z - a.z) * u;
  o.yaw = turn(a.yaw, b.yaw, u);
  return o;
}
function blend(A, B, u) {
  if (!A) return B.slice();
  const byId = new Map(A.map(e => [e.id, e]));
  return B.map(b => { const a = byId.get(b.id); return a ? mix(a, b, u) : b; });
}

/* The others' shots, where they were at the moment on screen. A shot seen
   in only one of the two snapshots either left or stopped in between, and
   is too short-lived to be worth guessing at. */
function viewBullets(a, b, u) {
  const out = [];
  if (a === b) { for (const x of b.bullets) if (x.owner !== Net.id) out.push(x); return out; }
  const was = new Map(a.bullets.map(x => [x.id, x]));
  for (const nb of b.bullets) {
    const na = was.get(nb.id);
    if (!na || nb.owner === Net.id) continue;
    out.push({ x: na.x + (nb.x - na.x) * u, y: na.y + (nb.y - na.y) * u, z: na.z + (nb.z - na.z) * u, vx: nb.vx, vy: nb.vy, vz: nb.vz, g: nb.g });
  }
  return out;
}

/* our own shots, flown here on the same line the server flies them, and
   gone at the first thing in the way — or, for the guns that argue with
   walls, through it or back off it */
function stepShots(dt, bodies, foes) {
  const keep = [];
  for (const b of myShots) {
    const len = b.spd * dt;
    let dx = b.vx / b.spd, dy = b.vy / b.spd, dz = b.vz / b.spd;
    const hit = S.raycast(world, b.x, b.y, b.z, dx, dy, dz, len);
    if (bodies.some(q => q.id !== Net.id && !downOf(q) && S.segBox(b.x, b.y, b.z, dx, dy, dz, len, q, 0.08) >= 0)) continue;
    if (foes.some(e => !e.burrow && S.segBox(b.x, b.y, b.z, dx, dy, dz, len, e, 0.08) >= 0) && !(b.pierce > 0)) continue;
    if (hit) {
      if (b.bounce > 0) {
        b.bounce--;
        if (hit.nx) b.vx = -b.vx; if (hit.ny) b.vy = -b.vy; if (hit.nz) b.vz = -b.vz;
        b.x += dx * Math.max(0, hit.t - 0.02); b.y += dy * Math.max(0, hit.t - 0.02); b.z += dz * Math.max(0, hit.t - 0.02);
        b.life -= dt; if (b.life > 0) keep.push(b);
        continue;
      }
      if (!(b.pierce > 0)) continue;
      b.pierce--;
    }
    b.x += dx * len; b.y += dy * len; b.z += dz * len;
    b.life -= dt;
    if (b.life > 0) keep.push(b);
  }
  myShots = keep;
}

function stepOnline(dt, edges) {
  /* input goes out at a steady rate, presses carried along so taps survive */
  pendEdges.jump = pendEdges.jump || edges.jump;
  pendEdges.fire = pendEdges.fire || fightIn.fireE;
  pendEdges.slam = pendEdges.slam || fightIn.slamE;
  fightIn.fireE = fightIn.slamE = false;
  const mv = worldMove();
  sendAcc += dt;
  if (sendAcc >= 1 / SEND_HZ) {
    sendAcc = 0;
    Net.sendInput(mv, { jump: Input.state.jump, fire: fightIn.fire }, pendEdges, fightIn.aim);
    pendEdges = { jump: false, fire: false, slam: false };
  }

  /* knocked out, you stay where you fell until the server puts you back */
  const latestMe = snaps.length ? snaps[snaps.length - 1].players.find(p => p.id === Net.id) : null;
  const down = downOf(latestMe);
  if (!down) predict(dt, mv, edges, !!(latestMe && latestMe.grab), snaps.length ? snaps[snaps.length - 1].vents : []);

  if (!snaps.length) return { view: { players: [] }, me: null, bodies: [], foes: [] };

  const latest = snaps[snaps.length - 1];
  const target = latest.time - DELAY;
  renderTime += dt;
  if (Math.abs(target - renderTime) > 0.5) renderTime = target;
  else renderTime += (target - renderTime) * Math.min(1, dt * 3);

  let a = snaps[0], b = latest, u = 1;
  for (let i = 0; i < snaps.length - 1; i++) {
    if (snaps[i].time <= renderTime && snaps[i + 1].time >= renderTime) {
      a = snaps[i]; b = snaps[i + 1];
      const span = b.time - a.time;
      u = span > 0 ? (renderTime - a.time) / span : 1;
      break;
    }
  }
  if (renderTime >= latest.time) { a = latest; b = latest; u = 1; }

  const players = blend(a.players, b.players, u).map(p => {
    const info = roster[p.id] || {};
    return Object.assign({}, p, { name: info.name || '', color: info.color || 'red' });
  });
  const me = players.find(p => p.id === Net.id) || null;
  if (me && latestMe) Object.assign(me, {
    hp: latestMe.hp, down: latestMe.down, lives: latestMe.lives, kills: latestMe.kills, prot: latestMe.prot,
    gun: latestMe.gun, ammo: latestMe.ammo, skin: latestMe.skin, score: latestMe.score, grab: latestMe.grab
  });
  if (me && pred && !down) Object.assign(me, { x: pred.x, y: pred.y, z: pred.z, yaw: pred.yaw, onGround: pred.onGround });

  const foes = blend(a.enemies, b.enemies, u);
  stepShots(dt, players, foes);
  while (fxQueue.length && fxQueue[0].t <= renderTime + 0.001) {
    const f = fxQueue.shift();
    playFx(f.e, f.actors);
  }

  hearShots(b.bullets, Net.id);
  const bullets = viewBullets(a, b, u).concat(myShots);
  const wave = latest.mode === 'coop' ? { n: latest.wave, left: latest.enemies.length, next: latest.waveT, score: latest.score } : null;
  return { view: { players, bullets, items: latest.items, enemies: foes, vents: b.vents }, me: pred ? me : null, bodies: players, foes, wave };
}

/* ---------------- what happened: hits, knockouts, slams, chips ---------------- */

const downOf = p => !!p && ((p.down | 0) !== 0 || p.downT > 0);
const outOf = p => !!p && (p.down === -1 || p.downT === Infinity);
const myId = () => online ? Net.id : 1;
function who(id) {
  if (online) return roster[id] || { name: '?', color: 'red' };
  const p = world && S.getPlayer(world, id);
  return p ? { name: p.name, color: p.color } : { name: '?', color: 'red' };
}
const hexRGB = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const matRGB = m => { const c = (S.MAT[m] || S.MAT[1]).rgb; return [c[0] / 255, c[1] / 255, c[2] / 255]; };
const PINK = hexRGB('#f06a8a'), DUST = [0.48, 0.44, 0.38], GOLD = hexRGB('#f0b92a'), DIRT = hexRGB('#7c5836');
const FOE_RGB = { walker: hexRGB('#d8d1bf'), brute: hexRGB('#56565e'), hopper: hexRGB('#e6dfcc'), flyer: hexRGB('#96969d'), mole: hexRGB('#7c5836') };
const VENT_SHOUT = { lava: 'ERUPTION', tentacle: 'SOMETHING IS DOWN THERE', portal: 'A WAY UP', bath: 'HOT SPRING', palm: '???' };
const VENT_COL = { lava: '#e8510f', tentacle: '#7b3f92', portal: '#1aa6a6', bath: '#2f86c4', palm: '#2c7c2e' };
const GUN_TIP = {
  scatter: 'FIVE AT ONCE, UP CLOSE', rapid: 'HOLD IT DOWN', slug: 'TAKES A BITE OUT OF WALLS',
  drill: 'GOES THROUGH THREE BLOCKS', ricochet: 'COMES BACK OFF WALLS'
};

/* how far something happened from you, to decide whether to shout about it */
function nearMe(x, z) {
  const me = online ? pred : world && world.players[0];
  return me ? Math.hypot(me.x - x, me.z - z) : 0;
}
/* the camera feels a blast as much as it is close */
function shakeNear(x, z, amount, reach) {
  const d = nearMe(x, z);
  if (d < reach) Render.shake(amount * (1 - d / reach));
}

/* Every shot makes its gun's sound once, where it was fired: the first
   time it is seen, one sound for a whole fan of pellets. Online our own
   are heard the moment we fire instead. */
const heard = new Set();
function hearShots(bullets, skip) {
  let fresh = null;
  for (const b of bullets) {
    if (heard.has(b.id)) continue;
    heard.add(b.id);
    if (b.owner === skip) continue;
    if (!fresh) fresh = new Map();
    if (!fresh.has(b.owner)) fresh.set(b.owner, b);
  }
  if (fresh) for (const b of fresh.values()) Sound.play(b.g || 'shot', b.x, b.y, b.z);
  if (heard.size > 800) { heard.clear(); for (const b of bullets) heard.add(b.id); }
}

/* the things that came up out of the holes keep making noises while they last */
function ventNoise(vents, dt) {
  for (const v of vents) {
    if (nearMe(v.x, v.z) > 26) continue;
    const r = Math.random() / dt;
    if (v.kind === 'lava' && r < 4) Sound.play('blub', v.x, S.lavaLevel(v), v.z);
    else if (v.kind === 'tentacle' && r < 0.9) Sound.play('squelch', v.x, v.top + 1, v.z);
    else if (v.kind === 'portal' && r < 1.5) Sound.play('shimmer', v.x, v.top, v.z);
    else if (v.kind === 'bath' && r < 1.2) Sound.play('blub', v.x, v.top, v.z);
    else if (v.kind === 'palm' && r < 0.3) Sound.play('coo', v.x, v.top + 7, v.z);
  }
}

function slamFx(x, y, z) {
  Sound.play('slam', x, y, z);
  shakeNear(x, z, 0.35, 10);
  Render.ring(x, y, z, DUST, 1.45);
  Render.burst(x, y + 0.4, z, matRGB(1), 14, 7, 0.22, 0.7, 6);
}

function playFx(e, actors = world) {
  const me = myId();
  switch (e[0]) {
    case 'hit': {
      const id = e[1], x = e[2], y = e[3], z = e[4], by = e[5], real = e[6];
      if (!real) { Render.burst(x, y, z, [1, 1, 1], 3, 4, 0.08, 0.25, 1); return; }   /* just back: it bounces off */
      Render.burst(x, y, z, hexRGB(S.colorOf(who(id).color).body), 6, 5, 0.12, 0.4, 2);
      flash.set(id, 0.12);
      if (id === me) { Render.hurt(real); Sound.play('hurt'); Sound.buzz(35); Render.shake(0.08 + real / 250); }
      else {
        Sound.play('hit', x, y, z);
        if (by === me) {
          Render.marker(false);
          Render.contact(actors.players.find(p => p.id === id), false);
        }
      }
      return;
    }
    case 'ko': {
      const id = e[1], killer = e[2], x = e[3], y = e[4], z = e[5];
      Render.clearContact(id, false);
      const v = who(id), vc = S.colorOf(v.color);
      if (id === me) { Sound.play('down'); Sound.buzz(120); Render.shake(0.4); } else Sound.play('ko', x, y, z);
      Render.burst(x, y, z, hexRGB(vc.body), 26, 9, 0.24, 0.9, 4);
      Render.burst(x, y, z, hexRGB(vc.dark), 10, 7, 0.18, 0.8, 3);
      if (killer) {
        const k = who(killer);
        Render.feed([[k.name, S.colorOf(k.color).dark], ['\u00d7', '#6a6a70'], [v.name, vc.dark]]);
      } else Render.feed([[v.name, vc.dark], ['WENT DOWN', '#6a6a70']]);
      if (killer === me && id !== me) { Render.marker(true); Render.banner('KNOCKED OUT ' + v.name, 1.6); }
      return;
    }
    case 'slam':
      if (online && e[1] === me) return;             /* already shown the moment you pressed */
      slamFx(e[2], e[3], e[4]);
      return;
    case 'chip': {
      const m = e[4], x = e.length > 5 ? e[5] : e[1] + 0.5, y = e.length > 5 ? e[6] : e[2] + 0.5, z = e.length > 5 ? e[7] : e[3] + 0.5;
      Render.burst(x, y, z, matRGB(m), 4, 4, 0.1, 0.35, 1.5);
      Sound.play('chip', x, y, z);
      return;
    }
    case 'break':
      Render.burst(e[1] + 0.5, e[2] + 0.5, e[3] + 0.5, matRGB(e[4]), 12, 5, 0.2, 0.6, 2);
      Sound.play('break', e[1] + 0.5, e[2] + 0.5, e[3] + 0.5);
      return;
    case 'heal':
      Render.burst(e[2], e[3] + 0.3, e[4], PINK, 12, 3, 0.12, 0.7, 5);
      Sound.play('heal', e[2], e[3], e[4]);
      if (e[1] === me) Render.banner('+ HEALED', 0.9);
      return;

    /* --- what lives down there --- */
    case 'eh':
      Render.burst(e[2], e[3], e[4], [0.9, 0.88, 0.82], 4, 4, 0.1, 0.3, 1.5);
      Sound.play('eh', e[2], e[3], e[4]);
      if (e[5] === me) {
        Render.marker(false);
        Render.contact(actors.enemies.find(p => p.id === e[1]), true);
      }
      return;
    case 'ek': {
      Render.clearContact(e[1], true);
      const kind = S.EKINDS[e[2]] || 'walker', x = e[3], y = e[4], z = e[5], by = e[6], pts = e[7];
      Render.burst(x, y, z, FOE_RGB[kind], 22, 8, 0.22, 0.85, 4);
      Render.burst(x, y, z, [0.16, 0.16, 0.18], 8, 6, 0.16, 0.7, 3);
      Render.pop(x, y + 0.8, z, '+' + pts, by === me ? '#b8860b' : '#6a6a70', 1.1);
      Sound.play('ek', x, y, z);
      if (by === me) { Render.marker(true); Sound.play('coin'); }
      return;
    }
    case 'boom':
      Sound.play('boom', e[1], e[2], e[3]);
      shakeNear(e[1], e[3], 0.5, 18);
      Render.ring(e[1], e[2] - 0.3, e[3], DUST, 1.8);
      Render.burst(e[1], e[2], e[3], DIRT, e[4] || 16, 9, 0.24, 0.9, 6);
      return;
    case 'mole':
      Render.burst(e[1], e[2], e[3], DIRT, 10, 4, 0.18, 0.6, 3);
      Sound.play('rumble', e[1], e[2], e[3]);
      if (nearMe(e[1], e[3]) < 24) { Render.banner('SOMETHING MOVED', 1.4, 'IN THE EARTH'); }
      return;
    case 'pop':
      Render.burst(e[1], e[2], e[3], DIRT, 16, 7, 0.22, 0.8, 7);
      Sound.play('pop', e[1], e[2], e[3]);
      return;
    case 'spawn':
      Render.burst(e[1], e[2] + 0.5, e[3], [0.2, 0.2, 0.22], 10, 5, 0.18, 0.6, 5);
      Sound.play('spawn', e[1], e[2], e[3]);
      return;
    case 'wave':
      Render.banner('WAVE ' + e[1], 2.2, e[1] === 1 ? 'HERE THEY COME' : 'HOLD ON');
      Sound.play('wave');
      return;
    case 'clear':
      Render.banner('WAVE ' + e[1] + ' CLEARED', 2.4, '+250  \u00b7  BUILD UP BEFORE THE NEXT');
      Sound.play('clear');
      return;

    /* --- what comes out of the ground --- */
    case 'chest': {
      const x = e[1] + 0.5, y = e[2] + 0.5, z = e[3] + 0.5, pid = e[4], item = e[5], name = S.itemName(item);
      Render.burst(x, y, z, GOLD, 22, 7, 0.18, 0.9, 5);
      Render.pop(x, y + 1, z, name, '#b8860b', 2.4, true);
      Sound.play('chest', x, y, z);
      const gun = item < S.GUNS.length ? S.GUNS[item] : '';
      if (pid === me) Render.banner(gun ? 'GOT THE ' + name : 'YOU GOT ' + name, 2, gun ? GUN_TIP[gun] : 'IT SUITS YOU');
      const p = who(pid);
      Render.feed([[p.name, S.colorOf(p.color).dark], ['FOUND', '#6a6a70'], [name, '#b8860b']]);
      return;
    }
    case 'empty':
      if (e[1] === me) { Render.banner('EMPTY', 1.2, 'BACK TO THE PEA-SHOOTER'); Sound.play('empty'); }
      return;
    case 'vent': {
      const kind = S.VENTS[e[2]] || 'palm', x = e[3], z = e[4], top = e[5];
      Render.burst(x, top + 0.3, z, DIRT, 14, 6, 0.2, 0.8, 7);
      Render.pop(x, top + 2.2, z, VENT_SHOUT[kind], VENT_COL[kind], 3, true);
      Sound.play('vent', x, top, z);
      shakeNear(x, z, 0.3, 20);
      if (nearMe(x, z) < 34) Render.banner(VENT_SHOUT[kind], 1.8);
      return;
    }
    case 'grab':
      if (e[1] === me) { Render.banner('GRABBED', 0.9); Sound.play('grab'); Sound.buzz(60); }
      return;
    case 'top':
      Render.burst(e[2], e[3] + 0.5, e[4], hexRGB('#38e2e2'), 14, 5, 0.14, 0.8, 3);
      if (e[1] === me) { Render.banner('TOPSIDE', 1.2); Sound.play('whoosh'); } else Sound.play('whoosh', e[2], e[3], e[4]);
      return;
    case 'bath':
      if (e[1] === me) { Render.banner('+ HOT SPRING', 0.8); Sound.play('bath'); }
      return;
  }
}

/* ---------------- digging and building ---------------- */

/* blocks in hand: solo it is simply yours; online it is the server's count
   with everything it has not answered yet already taken into account */
function inHand(me) {
  if (!online) return me ? me.inv : 0;
  let n = srvInv;
  for (const q of pending) n += q.d;
  return Math.max(0, n);
}

function selectSlot(k) {
  slot = ((k % NSLOT) + NSLOT) % NSLOT;
  if (slot) { lastPiece = slot; ghostT = 2.5; }
  fightIn.fire = false;
  drawHotbar();
  if (phase === 'play') {
    Sound.play('click');
    Render.setHint(slot === 0 ? (touchy ? 'SHOOT  ·  SLAM' : 'LEFT SHOOTS  ·  RIGHT SLAMS')
      : (touchy ? 'DIG  ·  BUILD ' : 'LEFT DIGS  ·  RIGHT BUILDS ') + S.PIECES[slot - 1].label, 2);
  }
}

/* what the crosshair is on, if it is within reach of your hands */
function aimAt(me) {
  const a = Render.aim();
  const hit = S.raycast(world, a.ox, a.oy, a.oz, a.dx, a.dy, a.dz, 40);
  if (!hit || hit.t <= 0) return null;
  return S.inReach(me, hit.x, hit.y, hit.z) ? hit : null;
}

/* What BUILD would put up right now. A single block goes against the face
   you aim at; the bigger pieces are set out from where you stand, facing
   the way you look, so they need no aiming at all. */
function planFor(me, hit, bodies) {
  const kind = slot - 1;
  if (kind === 0) {
    if (!hit) return null;
    const x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz;
    if (!S.inReach(me, x, y, z) || !S.canPlace(world, x, y, z, bodies)) return null;
    return { kind: 0, a: [x, y, z], dir: 0, claim: [[x, y, z]] };
  }
  const b = Render.basis(), dir = S.dirOf(b.fx, b.fz), a = S.anchorOf(me, dir);
  const claim = S.plan(world, kind, a[0], a[1], a[2], dir, bodies);
  return claim.length ? { kind, a, dir, claim } : null;
}

/* softer ground is higher and brighter; deep stone is low */
const digPitch = m => 1.2 - (S.MAT[m] ? S.MAT[m].dig : 0.4) * 0.8;
function doDig(x, y, z) {
  Sound.play('dig', x + 0.5, y + 0.5, z + 0.5, { k: digPitch(S.voxAt(world, x, y, z)) });
  if (!online) { S.dig(world, world.players[0], x, y, z); return; }
  /* show it now; the server agrees, or sends back what is really there */
  if (!pred || !S.dig(world, pred, x, y, z)) return;
  world.edits.length = 0; world.shafts.length = 0;     /* what a shaft lets out is the server's to roll */
  const s = ++seq;
  pending.push({ s, d: 1 });
  Net.send({ t: 'd', s, x, y, z });
}

function doBuild(me, plan, bodies) {
  if (!plan) return;
  const have = inHand(me), need = plan.claim.length;
  if (have < need) {
    Render.setHint(have ? 'THAT NEEDS ' + need + ' BLOCKS — YOU HAVE ' + have : 'NO BLOCKS LEFT — DIG SOME', 2);
    Sound.play('empty');
    storyNote('build', { ok: false, reason: 'material' });
    return;
  }
  ghostT = 1;
  const a = plan.a;
  const placed = r => {
    if (r.length < plan.claim.length) { Sound.play('build', a[0] + 0.5, a[1] + 0.5, a[2] + 0.5); storyNote('build', { ok: true, piece: S.PIECES[plan.kind].id }); }
  };
  if (!online) { placed(S.build(world, world.players[0], plan.kind, a[0], a[1], a[2], plan.dir, plan.claim, bodies)); return; }
  if (!pred) return;
  pred.inv = have;
  placed(S.build(world, pred, plan.kind, a[0], a[1], a[2], plan.dir, plan.claim, bodies));
  world.edits.length = 0;
  const s = ++seq;
  pending.push({ s, d: -need });
  Net.send({ t: 'b', s, k: plan.kind, x: a[0], y: a[1], z: a[2], r: plan.dir, c: plan.claim });
}

/* Where a shot should go: from your visor to whatever the crosshair is on —
   a block, or somebody — so it lands where you aimed even though the
   camera looks over your shoulder from somewhere else. */
function aimDir(me, bodies, foes) {
  const a = Render.aim();
  let t = 80;
  const hit = S.raycast(world, a.ox, a.oy, a.oz, a.dx, a.dy, a.dz, t);
  if (hit) t = hit.t;
  for (const q of bodies) {
    if (q.id === me.id || downOf(q)) continue;
    const u = S.segBox(a.ox, a.oy, a.oz, a.dx, a.dy, a.dz, t, q, 0.08);
    if (u >= 0 && u < t) t = u;
  }
  for (const q of foes) {
    if (q.burrow) continue;
    const u = S.segBox(a.ox, a.oy, a.oz, a.dx, a.dy, a.dz, t, q, 0.08);
    if (u >= 0 && u < t) t = u;
  }
  const dx = a.ox + a.dx * t - me.x, dy = a.oy + a.dy * t - (me.y + S.MUZZLE), dz = a.oz + a.dz * t - me.z;
  const l = Math.hypot(dx, dy, dz);
  /* right up against something, the crosshair's own line is the better guess */
  if (l < 1.2 || (dx * a.dx + dy * a.dy + dz * a.dz) / l < 0.3) return [a.dx, a.dy, a.dz];
  return [dx / l, dy / l, dz / l];
}

/* turn your own block the way it fights, as the server will */
function faceLocal(aim) {
  if (!pred || Math.hypot(aim[0], aim[2]) < 0.1) return;
  pred.yaw = Math.atan2(aim[0], aim[2]); pred.faceT = 0.5;
}

/* The fighting hand: hold to shoot, tap the other to slam. Solo the
   simulation does the rest next step; online the shot is drawn now. */
function fight(dt, me, bodies, foes, edges) {
  const aim = aimDir(me, bodies, foes);
  fightIn.aim = aim;
  fightIn.fire = Input.state.act1;
  if (edges.act1) fightIn.fireE = true;
  if (edges.act2) fightIn.slamE = true;
  if (!online) return;
  fireCd -= dt; slamCd -= dt;
  if ((Input.state.act1 || edges.act1) && fireCd <= 0) {
    /* the very same shot the server will fire — pellets, wobble and all —
       fired into a scratch world so it can be drawn at once */
    const gun = me.gun && S.GUN[me.gun] ? me.gun : '';
    const scratch = { bullets: [], nextBullet: 1, fx: [] };
    S.shoot(scratch, { id: me.id, x: me.x, y: me.y, z: me.z, yaw: me.yaw, faceT: 0, fireCd: 0,
                       gun, ammo: Math.max(1, me.ammo | 0), in: { ax: aim[0], ay: aim[1], az: aim[2] } });
    for (const b of scratch.bullets)
      myShots.push({ x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, life: b.life, g: b.g,
                     spd: Math.hypot(b.vx, b.vy, b.vz) || 1, pierce: b.pierce, bounce: b.bounce });
    fireCd = Math.max(fireCd, -0.05) + (gun ? S.GUN[gun].cd : S.FIRE_INT);
    Sound.play(gun || 'shot');
    faceLocal(aim);
  }
  if (edges.act2 && slamCd <= 0.15) {
    let fx = aim[0], fz = aim[2];
    const fl = Math.hypot(fx, fz);
    if (fl < 0.1) { fx = Math.sin(me.yaw); fz = Math.cos(me.yaw); } else { fx /= fl; fz /= fl; }
    slamFx(me.x + fx * 1.6, me.y, me.z + fz * 1.6);
    slamCd = S.SLAM_CD + Math.max(0, slamCd);
    faceLocal(aim);
  }
}

/* A dig takes as long as the block is hard, and starts over if you look
   away; holding BUILD keeps building, a block at a time or a piece at a
   time. With FIGHT picked the same two hands shoot and slam. Returns what
   the renderer should mark. */
function tools(dt, me, bodies, foes, edges) {
  if (edges.slot >= 0) selectSlot(edges.slot);
  if (edges.cycle) selectSlot(slot + edges.cycle);
  for (let i = 0; i < edges.swap; i++) selectSlot(slot ? 0 : lastPiece);
  fightIn.fire = false;
  if (!me || downOf(me)) {
    digT = 0; digCell = '';
    if (outOf(me) && edges.act1) spectate++;
    return { target: null, ghost: null };
  }
  if (slot === 0) {
    digT = 0; digCell = '';
    fight(dt, me, bodies, foes, edges);
    return { target: null, ghost: null, fight: true };
  }

  const hit = aimAt(me);
  let target = null;
  if (hit && S.canDig(world, hit.x, hit.y, hit.z)) {
    target = { x: hit.x, y: hit.y, z: hit.z, p: 0 };
    if (Input.state.act1) {
      const key = hit.x + ',' + hit.y + ',' + hit.z;
      if (key !== digCell) { digCell = key; digT = 0; }
      digT += dt;
      const m = S.voxAt(world, hit.x, hit.y, hit.z), need = S.MAT[m].dig;
      target.p = Math.min(1, digT / need);
      Sound.play('scrape', hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, { k: digPitch(m) });
      if (digT >= need) { doDig(hit.x, hit.y, hit.z); digT = 0; digCell = ''; target = null; }
    } else { digT = 0; digCell = ''; }
  } else { digT = 0; digCell = ''; }

  let plan = planFor(me, hit, bodies);
  if (edges.act2) {
    buildT = 0;
    /* nowhere for it to go, and we can say why: something is in the way */
    if (!plan && (slot > 1 || hit)) storyNote('build', { ok: false, reason: 'obstructed' });
  }
  if (Input.state.act2 || edges.act2) {
    buildT -= dt;
    if (buildT <= 0) {
      doBuild(me, plan, bodies);
      buildT = slot === 1 ? 0.22 : 0.4;
      plan = planFor(me, aimAt(me), bodies);
    }
  } else buildT = 0;

  ghostT = Math.max(0, ghostT - dt);
  const ghost = plan && (ghostT > 0 || Input.state.act2) ? plan.claim : null;
  return { target, ghost };
}

/* the hotbar, and the two thumb buttons, which say what they do right now */
function drawHotbar() {
  const slots = document.querySelectorAll('#hotbar .slot');
  slots.forEach((el, i) => el.classList.toggle('sel', i === slot));
  $('btns').classList.toggle('fight', slot === 0);
  $('bAct1').textContent = slot === 0 ? 'SHOOT' : 'DIG';
  $('bAct2').textContent = slot === 0 ? 'SLAM' : 'BUILD';
}
function drawInv(n) {
  if (n === shownInv) return;
  shownInv = n;
  $('invN').textContent = n;
}

/* ---------------- lobby UI ---------------- */

function drawLobby() {
  $('lRoom').textContent = lobby.room || '';
  const me = lobby.players.find(p => p.id === Net.id);
  const host = !!(me && me.host);

  const ul = $('lPlayers');
  ul.innerHTML = '';
  for (const p of lobby.players) {
    const li = document.createElement('li');
    if (p.id === Net.id) li.className = 'you';
    const chip = document.createElement('span');
    chip.className = 'chip'; chip.style.background = S.colorOf(p.color).body;
    const nm = document.createElement('span');
    nm.className = 'nm'; nm.textContent = p.name + (p.id === Net.id ? ' (you)' : '');
    const st = document.createElement('span');
    st.className = 'st' + (p.ready || p.host ? ' rdy' : '');
    st.textContent = p.playing ? 'IN GAME' : p.host ? 'HOST' : p.ready ? 'READY' : 'WAITING';
    li.append(chip, nm, st);
    ul.append(li);
  }
  if (!lobby.players.length) ul.innerHTML = '<li>waiting for players…</li>';

  const sw = $('lColors');
  sw.innerHTML = '';
  for (const c of S.COLORS) {
    const taken = lobby.players.find(p => p.color === c.id);
    const b = document.createElement('button');
    b.style.background = c.body;
    b.title = c.label;
    b.disabled = !!(taken && taken.id !== Net.id);
    if (taken && taken.id === Net.id) b.className = 'sel';
    b.onclick = () => Net.send({ t: 'color', color: c.id });
    sw.append(b);
  }

  /* the host picks the game; everyone sees which */
  const pickable = host && lobby.state !== 'playing';
  $('bCoop').classList.toggle('sel', lobby.mode === 'coop');
  $('bFree').classList.toggle('sel', lobby.mode === 'free');
  $('bVs').classList.toggle('sel', lobby.mode === 'vs');
  $('bCoop').disabled = $('bFree').disabled = $('bVs').disabled = !pickable;
  $('lMode').textContent = lobby.mode === 'vs'
    ? 'Three lives each. Last block standing wins. Two or more.'
    : lobby.mode === 'coop'
    ? 'Hold out against the waves together. Dig for chests; bore down to the bedrock and see what comes up.'
    : 'Dig, build and brawl. Knocked out, you are back in a moment.';

  $('bReady').classList.toggle('on', !!(me && me.ready));
  $('bReady').textContent = me && me.ready ? 'READY ✓' : 'READY';
  const startable = host && lobby.state !== 'playing';
  $('bStart').disabled = !startable;
  $('bStart').textContent = lobby.state === 'playing' ? 'IN PROGRESS' : 'START';

  $('lobbyNote').textContent = waitMsg ? waitMsg
    : lobby.state === 'playing' && lobby.mode === 'vs' ? 'A versus round is on. Ready up to be in the next one.'
    : lobby.state === 'playing' && lobby.mode === 'coop' ? 'A run is on — ready up to jump in next to your team.'
    : lobby.state === 'playing' ? 'The arena is open — ready up to walk straight in.'
    : host ? 'You are the host. Everyone who is ready comes in when you start.'
    : 'Ready up. The host opens the arena.';
}

/* the end of a versus round: who lasted, and who knocked out the most;
   the end of a run: how far the team got, and who scored what */
function showResults(r) {
  const coop = r.mode === 'coop', mine = myId();
  const ol = $('oList');
  ol.innerHTML = '';
  for (const p of r.players) {
    const li = document.createElement('li');
    if (p.id === mine) li.className = 'you';
    const pl = document.createElement('span');
    pl.className = 'pl'; pl.textContent = p.place;
    const chip = document.createElement('span');
    chip.className = 'chip'; chip.style.background = S.colorOf(p.color).body;
    const nm = document.createElement('span');
    nm.className = 'nm'; nm.textContent = p.name + (p.id === mine && online ? ' (you)' : '');
    const st = document.createElement('span');
    st.className = 'st'; st.textContent = coop ? (p.score || 0) + ' PTS \u00b7 ' + p.kills + ' DOWN' : 'KO ' + p.kills;
    li.append(pl, chip, nm, st);
    ol.append(li);
  }
  $('oTitle').textContent = coop ? 'RUN OVER' : 'ROUND OVER';
  if (coop) $('oWin').textContent = 'WAVE ' + r.wave + '  \u00b7  ' + r.score + ' PTS  \u00b7  ' + r.kills + ' DOWN';
  else {
    const win = r.players[0];
    $('oWin').textContent = win ? (win.id === mine ? 'YOU WIN' : win.name + ' WINS') : 'NOBODY WINS';
  }
  $('bOverBack').textContent = online ? 'LOBBY' : 'AGAIN';
  $('bOverMenu').hidden = online;
  phase = 'over'; show('scrOver');
}

/* ---------------- loop ---------------- */

/* Knocked out: how long until you are back. Out of the round: whose
   shoulder to watch over instead, and a tap moves on to the next. */
function watching(frame) {
  const me = frame.me;
  if (!downOf(me) || session()) return null;      /* the story has its own knocked-out card */
  if (!outOf(me)) {
    const secs = online ? Math.ceil(me.down / 10) : Math.ceil(me.downT);
    return { status: 'KNOCKED OUT', sub: 'BACK IN ' + Math.max(1, secs) };
  }
  const alive = frame.view.players.filter(p => p.id !== me.id && !downOf(p));
  if (!alive.length) return { status: 'OUT OF THE ROUND', sub: '' };
  const f = alive[spectate % alive.length];
  return { status: 'OUT OF THE ROUND', sub: 'WATCHING ' + (f.name || '') + (alive.length > 1 ? (touchy ? '  ·  SHOOT FOR NEXT' : '  ·  CLICK FOR NEXT') : ''), focus: f };
}

let last = performance.now();
function loop(now) {
  const profiling = HankyPerf.active, frameStart = profiling ? performance.now() : 0;
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const edges = Input.takeEdges();

  let frame = null, marks = { target: null, ghost: null }, view = null;
  if (phase === 'play') {
    applyLook(dt);
    /* a jump makes a sound only if there was a jump to be had */
    const jb = online ? pred : world && world.players[0];
    if (edges.jump && jb && !(jb.downT > 0) && (jb.onGround || jb.jumps > 0)) Sound.play('jump', null, 0, 0, { double: !jb.onGround });
    frame = online ? stepOnline(dt, edges) : stepSolo(dt, edges);
    marks = lastMarks = tools(dt, frame.me, frame.bodies, frame.foes || [], edges);
    const ss = session();
    if (ss) frame.wave = ss.frame(dt, frame.me, slot);
    drawInv(inHand(frame.me));
    for (const [id, t] of flash) { if (t - dt <= 0) flash.delete(id); else flash.set(id, t - dt); }
    view = watching(frame);
    lastView = frame.view; lastWave = frame.wave;
    /* the ears go where the eyes are */
    const ear = (view && view.focus) || frame.me;
    if (ear) Sound.listen(ear.x, ear.y + 1, ear.z, Render.cam.yaw);
    if (frame.me && !downOf(frame.me) && frame.me.hp > 0 && frame.me.hp <= 30) Sound.play('heart');
    ventNoise(frame.view.vents || [], dt);
  } else {
    Input.takeLook();
    Render.look(dt * 0.06, 0, 0);            /* a slow turn round the arena behind the menus */
  }

  const me = frame ? frame.me : null, up = !!me && !downOf(me);
  Render.frame(frame ? frame.view : { players: [] }, {
    dt, me, focus: view && view.focus,
    target: marks.target, ghost: marks.ghost, cross: up, fight: !!marks.fight,
    slamCd: marks.fight ? Math.max(0, online ? slamCd : me.slamCd) / S.SLAM_CD : 0,
    bullets: frame && frame.view.bullets, items: frame && frame.view.items, flash,
    status: view && view.status, statusSub: view && view.sub,
    wave: frame && frame.wave
  });

  if (phase === 'play' && online) {
    netInfo.hidden = false;
    netInfo.textContent = lobby.room + ' · ' + Net.ping + 'ms';
  } else {
    netInfo.hidden = true;
    if (online) Net.heartbeat();
  }
  if (profiling) HankyPerf.frame(now,performance.now()-frameStart,Render.quality,Render.stats,edges,innerWidth,innerHeight,Render.cameraClipped);
  requestAnimationFrame(loop);
}

/* ---------------- wiring ---------------- */

let renderReady = false;
try { renderReady = Render.init($('gl'), $('hud'), S, Mesh); }
catch (e) { console.warn('HANKY WebGL startup:', e); }
if (!renderReady) {
  busy('NO 3D', 'The arena needs WebGL. Try a WebGL-enabled browser or turn on graphics acceleration, then retry.', true);
  $('bBusyBack').textContent = 'RETRY 3D';
  $('bBusyBack').onclick = () => location.reload();
} else {
  Input.attach();
  document.addEventListener('visibilitychange', () => HankyPerf.visibility());
  $('perfStart').onclick = () => {
    HankyPerf.start({build:'5.3-audition-candidate',device:$('perfDevice').value.trim() || 'unlabelled',
      startState:$('perfWarm').value,trial:$('perfTrial').value,quality:Render.quality.mode});
    $('perfStart').disabled = true; $('perfSave').disabled = false;
    $('perfStatus').textContent = 'Recording. Play your route, then return to MENU to save.';
  };
  $('perfSave').onclick = () => {
    const report = HankyPerf.finish(Render.resources());
    if (!report) return;
    if (typeof Blob !== 'undefined' && typeof URL !== 'undefined' && URL.createObjectURL) {
      const url = URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
      const link = document.createElement('a');
      link.href = url; link.download = 'HANKY-5.2-perf-'+Date.now()+'.json';
      document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url),1000);
      $('perfStatus').textContent = 'Log prepared for download. You can record another trial.';
    } else {
      console.log(report);
      $('perfStatus').textContent = 'Download unavailable. Log written to the developer console.';
    }
    $('perfStart').disabled = false;
  };
  /* The audition is opt-in. The condition is fixed until the menu log is
     saved; no gameplay, music timing, caption text or progress is gated. */
  const trialFields = ['voiceCondition','voiceTrial','voiceOutput'];
  /* Keyboard navigation inside this menu panel must not move or fire a tank. */
  $('voicePanel').addEventListener('keydown', e => e.stopPropagation());
  $('voiceArm').onclick = () => {
    Voice.beginTrial($('voiceCondition').value, {
      trial: $('voiceTrial').value.trim().slice(0,40) || 'unlabelled',
      output: $('voiceOutput').value,
      browser: navigator.userAgent, viewport: [innerWidth,innerHeight], dpr: devicePixelRatio,
      sound: Sound.on, music: typeof Music === 'undefined' ? null : Music.on,
      chosenGraphics: Render.quality.mode
    });
    for (const id of trialFields) $(id).disabled = true;
    $('voiceArm').disabled = true; $('voiceSave').disabled = false;
    $('voiceStatus').textContent = 'Armed. Choose STORY, press PLAY, then return to MENU to save.';
  };
  $('voiceSave').onclick = () => {
    const report = Voice.finishTrial();
    if (!report) return;
    if (typeof Blob !== 'undefined' && typeof URL !== 'undefined' && URL.createObjectURL) {
      const url = URL.createObjectURL(new Blob([JSON.stringify(report,null,2)], {type:'application/json'}));
      const link = document.createElement('a');
      link.href = url; link.download = 'HANKY-5.3-audition-'+report.condition+'-'+Date.now()+'.json';
      document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url),1000);
      $('voiceStatus').textContent = 'Log prepared for download. Ordinary voice restored; arm another trial to compare.';
    } else {
      console.log(report);
      $('voiceStatus').textContent = 'Download unavailable. Log written to the developer console.';
    }
    for (const id of trialFields) $(id).disabled = false;
    $('voiceArm').disabled = false;
  };
  let landscape = innerWidth > innerHeight;
  addEventListener('resize', () => {
    Render.resize();
    const next = innerWidth > innerHeight;
    if (next !== landscape) {
      landscape = next;
      if (touchy) { clearActions(); Render.setHint('', 0); }
    }
  });

  $('fName').value = Net.store.get('bb.name') || '';
  $('fRoom').value = Net.store.get('bb.room') || 'MAIN';
  $('fServer').value = Net.defaultUrl();
  $('fServer').placeholder = 'ws://localhost:8080';

  /* pointerdown, not click: a click would leave the slot focused, and the
     next press of space would pick it again instead of jumping */
  document.querySelectorAll('#hotbar .slot').forEach((el, i) => {
    el.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation();
      if (e.pointerType === 'touch' && i !== slot) { Input.releaseTouchHands(); clearQueuedHands(); }
      selectSlot(i);
    });
  });

  $('bJoin').onclick = joinLobby;
  $('bSolo').onclick = startSolo;
  $('fName').addEventListener('keydown', e => { if (e.key === 'Enter') joinLobby(); });
  $('fRoom').addEventListener('keydown', e => { if (e.key === 'Enter') joinLobby(); });
  $('fServer').addEventListener('keydown', e => { if (e.key === 'Enter') joinLobby(); });

  $('bReady').onclick = () => {
    const me = lobby.players.find(p => p.id === Net.id);
    Net.send({ t: 'ready', v: !(me && me.ready) });
  };
  $('bStart').onclick = () => Net.send({ t: 'start' });
  $('bLeave').onclick = () => { Net.disconnect(); online = false; phase = 'name'; show('scrName'); };
  $('bCoop').onclick = () => Net.send({ t: 'mode', v: 'coop' });
  $('bFree').onclick = () => Net.send({ t: 'mode', v: 'free' });
  $('bVs').onclick = () => Net.send({ t: 'mode', v: 'vs' });
  $('bOverBack').onclick = () => {
    if (!online) { startSolo(); return; }
    phase = 'lobby'; show('scrLobby'); drawLobby();
  };
  $('bOverMenu').onclick = () => { phase = 'name'; show('scrName'); drawSoloMode(); };

  /* sound on or off: on the first screen, the pill beside MENU, or M */
  const drawSound = () => {
    $('bSound').textContent = 'SOUND: ' + (Sound.on ? 'ON' : 'OFF');
    $('mute').classList.toggle('off', !Sound.on);
  };
  const toggleSound = () => {
    Sound.toggle(); drawSound(); if (Sound.on) Sound.play('click');
    if (typeof Music !== 'undefined') Music.update();
    if (typeof Voice !== 'undefined' && Voice.auditing) Voice.auditEvent('sound-toggle', { on: Sound.on });
  };
  $('bSound').onclick = toggleSound;
  $('mute').onclick = toggleSound;
  addEventListener('keydown', e => { if (e.target.tagName !== 'INPUT' && !e.repeat && e.key.toLowerCase() === 'm') toggleSound(); });
  drawSound();

  /* the theme song on the menus, on or off by itself (SOUND off silences it too) */
  const drawMusic = () => { $('bMusic').textContent = 'MUSIC: ' + (typeof Music !== 'undefined' && Music.on ? 'ON' : 'OFF'); };
  $('bMusic').onclick = () => { if (typeof Music !== 'undefined') Music.toggle(); drawMusic(); };
  $('bMusic').hidden = typeof Music === 'undefined';
  drawMusic();

  /* how hard to push the graphics: AUTO finds its own level */
  const QMODES = ['auto', 'high', 'low'];
  let qmode = QMODES.indexOf(Net.store.get('bb.quality')) >= 0 ? Net.store.get('bb.quality') : 'auto';
  const drawQuality = () => { $('bQuality').textContent = 'GRAPHICS: ' + qmode.toUpperCase(); };
  $('bQuality').onclick = () => {
    qmode = QMODES[(QMODES.indexOf(qmode) + 1) % QMODES.length];
    Net.store.set('bb.quality', qmode);
    Render.setQuality(qmode);
    drawQuality();
  };
  Render.setQuality(qmode);
  drawQuality();

  /* a tick for every button in the menus */
  overlay.addEventListener('pointerdown', e => { if (e.target.closest('button')) Sound.play('click'); });

  /* alone: the waves, or the dummies */
  const drawSoloMode = () => {
    $('bSoloStory').classList.toggle('sel', soloMode === 'story');
    $('bSoloCoop').classList.toggle('sel', soloMode === 'coop');
    $('bSoloFree').classList.toggle('sel', soloMode === 'free');
    /* The story's chapters: the ones open to play, as a row once there is
       more than one, the next not done picked unless another is. A chapter
       already done is one to replay; a later one not done yet is the story
       going on. */
    let prog = null;
    if (soloMode === 'story' && !PROTO_NAME) {
      try { prog = new Story.Progress(localStorage); } catch (e) { prog = new Story.Progress(null); }
      const offer = prog.offer();
      storyChapter = FORCE_CHAPTER || (offer.open.some(c => c.id === chapterPick) ? chapterPick : offer.next.id);
      const row = FORCE_CHAPTER || offer.open.length < 2 ? [] : offer.open;
      $('chapters').innerHTML = row.map(c => '<button data-ch="' + c.id + '"' + (c.id === storyChapter ? ' class="sel"' : '') + '>' +
        c.n + ' \u00b7 ' + c.title() + '</button>').join('');
      for (const b of $('chapters').querySelectorAll('button')) b.onclick = () => { chapterPick = b.dataset.ch; drawSoloMode(); };
      $('chapters').hidden = !row.length;
      $('chapters').classList.toggle('many', row.length > 3);   /* on a phone, two to a line */
      $('chapters').classList.toggle('lots', row.length > 4);   /* and anywhere once there are five */
    } else $('chapters').hidden = true;
    const ch = prog && Story.CHAPTERS.find(c => c.id === storyChapter);
    $('soloNote').textContent = soloMode === 'story'
      ? (PROTO_NAME ? PROTO_NAME.note : ch && ch.id !== 'C01' ? ch.n + ' \u00b7 ' + ch.title() : Story.say('M00_H02') + ' \u00b7 ' + Story.say('M00_H03'))
      : soloMode === 'coop'
      ? 'Waves of them, and you on your own. Dig for chests; bore to the bedrock and see what comes up.'
      : 'No waves: three dummies to practise on, and the whole world to dig.';
    $('bSolo').textContent = !prog || !ch ? 'PLAY'
      : prog.done(ch.id) ? Story.say('M00_H15') : ch.id !== 'C01' ? Story.say('M00_H13') : 'PLAY';
  };
  const saved = Net.store.get('bb.solo');
  const firstPlay = saved === null && !location.search;
  soloMode = saved === 'free' ? 'free'
           : STORY_ON && (saved === 'story' || firstPlay) ? 'story' : 'coop';
  $('bSoloStory').hidden = !STORY_ON;
  if (STORY_ON) $('bSoloStory').textContent = PROTO_NAME ? PROTO_NAME.name : Story.say('M00_H01');
  $('bSoloStory').onclick = () => { soloMode = 'story'; Net.store.set('bb.solo', soloMode); drawSoloMode(); };
  $('bSoloCoop').onclick = () => { soloMode = 'coop'; Net.store.set('bb.solo', soloMode); drawSoloMode(); };
  $('bSoloFree').onclick = () => { soloMode = 'free'; Net.store.set('bb.solo', soloMode); drawSoloMode(); };
  drawSoloMode();

  /* TEST VERSIONS: the story's prototypes, for a playtest without typing an
     address (an installed app has none to type into). Each one is this page
     with its flag, so picking one reloads the game with STORY set to it;
     STORY goes back to the chapters as played; CHAPTER 02 to 06 open that
     chapter without the ones before it done, and CHAPTER 04 FLYERS opens
     chapter 04 with its optional flyers on. Open by itself while a test is
     loaded. */
  const TEST_NOW = PROTO_SHAFT ? 'proto=shaft'
                 : PROTO_FINALE ? 'proto=finale' + (PROTO_OPTS.from === 'c06' ? '&from=c06' : PROTO_OPTS.c06 === 'live' ? '&c06=live' : '')
                 : REBELLION_ON ? 'rebellion=on'
                 : FORCE_CHAPTER ? 'chapter=' + FORCE_CHAPTER.toLowerCase() + (FLYERS_ON ? '&flyers=on' : '')
                 : '';
  $('bTests').hidden = !STORY_ON;
  $('tests').hidden = !STORY_ON || !TEST_NOW;
  $('bTests').onclick = () => { $('tests').hidden = !$('tests').hidden; };
  for (const b of document.querySelectorAll('#tests button')) {
    b.classList.toggle('sel', b.dataset.test === TEST_NOW);
    b.onclick = () => {
      soloMode = 'story'; Net.store.set('bb.solo', soloMode);
      if (b.dataset.test === TEST_NOW) { drawSoloMode(); return; }
      const q = new URLSearchParams(location.search);
      for (const k of ['proto', 'w', 'c06', 'from', 'chapter', 'flyers', 'rebellion']) q.delete(k);
      for (const [k, v] of new URLSearchParams(b.dataset.test)) q.set(k, v);
      const s = q.toString();
      location.href = location.pathname + (s ? '?' + s : '') + location.hash;
    };
  }
  $('bBusyBack').onclick = () => { Net.disconnect(); online = false; phase = 'name'; show('scrName'); };
  quitBtn.onclick = () => {
    if (online) { Net.send({ t: 'leave' }); phase = 'lobby'; show('scrLobby'); drawLobby(); }
    else { phase = 'name'; show('scrName'); drawSoloMode(); }
  };
  /* the first Esc only gives the mouse back; the next one leaves */
  let unlockedAt = 0;
  document.addEventListener('pointerlockchange', () => { if (!Input.locked()) unlockedAt = performance.now(); });
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || phase !== 'play') return;
    if (Input.locked() || performance.now() - unlockedAt < 300) return;
    quitBtn.onclick();
  });

  show('scrName');
  requestAnimationFrame(loop);
}

/* A read-only window into the running game, for whoever is chasing a bug
   with the console open. Nothing in the game reads it. */
window.HANKY = {
  get world() { return world; }, get pred() { return pred; }, get phase() { return phase; },
  get snaps() { return snaps.length; }, get pending() { return pending.length; },
  get slot() { return slot; }, get marks() { return lastMarks; }, get shots() { return myShots.length; },
  get fight() { return fightIn; }, get view() { return lastView; }, get solo() { return soloMode; }, get wave() { return lastWave; },
  get story() { return StoryPlay.debug || (typeof C02Play !== 'undefined' && C02Play.debug) || (typeof C03Play !== 'undefined' && C03Play.debug) || (typeof C04Play !== 'undefined' && C04Play.debug) || (typeof C05Play !== 'undefined' && C05Play.debug) || (typeof C06Play !== 'undefined' && C06Play.debug) || (PROTO_SHAFT && ShaftPlay.debug) || (PROTO_FINALE && FinalePlay.debug) || null; }, Sound, Render, perf:HankyPerf
};

/* Which build is actually cached, so a stale copy is visible rather than
   mysterious: an old name here means the page is running old code. */
if (typeof caches !== 'undefined' && caches.keys) {
  caches.keys()
    .then(keys => {
      const mine = keys.filter(k => k.indexOf('hanky-') === 0);
      if (mine.length) $('buildTag').textContent = 'build ' + mine.sort().join(' + ').replace(/hanky-/g, '');
    })
    .catch(() => {});
}

if ('serviceWorker' in navigator)
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
})();
