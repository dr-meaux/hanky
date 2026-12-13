/* HANKY 3D — screens, lobby, and the loop that ties input, net and rendering
   together. Solo runs the simulation here; online renders the server's
   world, interpolated, with your own block predicted locally so the stick
   still feels instant — and your own digging and building too, so a block
   goes the moment your dig is done, not a round trip later. */
(function () {
'use strict';

const S = Sim;
const $ = id => document.getElementById(id);

const DELAY = 0.1;          /* render this far behind the server, for smooth interpolation */
const SEND_HZ = 30;
const LOOK = 0.0062;        /* radians of swing per pixel dragged */
const KEY_LOOK = 2.2;       /* radians a second with the arrow keys */

const overlay = $('overlay'), quitBtn = $('quit'), netInfo = $('netInfo');
const SCREENS = ['scrName', 'scrLobby', 'scrBusy'];
const touchy = matchMedia('(pointer: coarse)').matches;

let phase = 'name';         /* name | busy | lobby | play */
let online = false;
let world = null;           /* solo: the real simulation. online: our copy of the server's */
let acc = 0, predAcc = 0;
let pendingWorld = null;    /* the arena arrives as a binary frame just before `begin` */
let snaps = [], renderTime = 0, roster = {};
let pred = null, predTele = -1;
let pendEdges = { jump: false }, sendAcc = 0;
let lobby = { players: [], mode: 'free', state: 'lobby', room: '' };
let waitMsg = '';

/* digging and building */
let slot = 0;               /* which piece BUILD puts up: block, wall, floor, stairs */
let digCell = '', digT = 0, buildT = 0, ghostT = 0;
let seq = 0, pending = [];  /* online: digs and builds sent and not yet answered */
let srvInv = S.INV_START, shownInv = -1;
let lastMarks = null;

/* an arena to slowly circle behind the menus; built once, never played in */
const menu = S.createWorld({ seed: 2024 });
let onMenuWorld = false;

/* ---------------- screens ---------------- */

function backdrop() {
  if (onMenuWorld) return;
  Render.setWorld(menu);
  Render.cam.dist = 34; Render.cam.pitch = 0.62;
  onMenuWorld = true;
}
function show(which) {
  Input.unlock();
  for (const id of SCREENS) $(id).hidden = (id !== which);
  overlay.classList.remove('hide');
  document.body.classList.add('hideControls');
  quitBtn.hidden = true;
  if (which !== 'scrBusy') backdrop();
}
function showGame() {
  overlay.classList.add('hide');
  document.body.classList.remove('hideControls');
  quitBtn.hidden = false;
  quitBtn.textContent = online ? 'LOBBY' : 'MENU';
  Input.clear();
  Render.cam.dist = 9; Render.cam.pitch = 0.42;
  digCell = ''; digT = 0; buildT = 0; ghostT = 3;
  drawHotbar();
  Render.setHint(touchy ? 'HOLD DIG  ·  TAP BUILD  ·  PICK A PIECE UP TOP'
                        : 'CLICK TO AIM  ·  LEFT DIGS  ·  RIGHT BUILDS  ·  WHEEL PICKS A PIECE', 8);
}
function busy(title, msg, back) {
  $('busyTitle').textContent = title;
  $('busyMsg').textContent = msg;
  $('bBusyBack').hidden = !back;
  phase = 'busy'; show('scrBusy');
}
function play(w) {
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

function startSolo() {
  online = false;
  Net.disconnect();
  const w = S.createWorld({});
  S.addPlayer(w, { id: 1, name: nameField(), color: 'red' });
  acc = 0;
  play(w);
}

function stepSolo(dt, edges) {
  const p = world.players[0], mv = worldMove();
  p.in.mx = mv.x; p.in.mz = mv.z; p.in.jump = Input.state.jump;
  if (edges.jump) p.pj = true;
  acc += dt;
  let guard = 8;
  while (acc >= S.TICK && guard-- > 0) { S.step(world, S.TICK); acc -= S.TICK; }
  if (guard <= 0) acc = 0;
  world.edits.length = 0;
  return { view: { players: world.players }, me: p, bodies: world.players };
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
  snaps.push(d);
  if (snaps.length > 24) snaps.shift();
  if (!renderTime) renderTime = d.time - DELAY;
  const mine = d.players.find(p => p.id === Net.id);
  if (mine) { srvInv = mine.inv; pending = pending.filter(q => q.s > mine.seq); }
  reconcile(d);
})
/* the server turned down something we had already shown: put back what is really there */
.on('fx', m => { if (world && Array.isArray(m.c)) for (const c of m.c) S.setVoxel(world, c[0], c[1], c[2], c[3]); })
.on('end', () => { if (phase !== 'play') return; phase = 'lobby'; show('scrLobby'); drawLobby(); })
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
    in: { mx: 0, mz: 0, jump: false }, prevJump: false, pj: false, inv: sp.inv
  };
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

function predict(dt, mv, edges) {
  if (!pred || !world) return;
  pred.in.mx = mv.x; pred.in.mz = mv.z; pred.in.jump = Input.state.jump;
  if (edges.jump) pred.pj = true;
  /* fixed steps, like the server, so the two agree about every collision */
  predAcc += dt;
  let guard = 8;
  while (predAcc >= S.TICK && guard-- > 0) { S.movePlayer(world, pred, S.TICK, S.edgesOf(pred)); predAcc -= S.TICK; }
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

function stepOnline(dt, edges) {
  /* input goes out at a steady rate, presses carried along so taps survive */
  pendEdges.jump = pendEdges.jump || edges.jump;
  const mv = worldMove();
  sendAcc += dt;
  if (sendAcc >= 1 / SEND_HZ) {
    sendAcc = 0;
    Net.sendInput(mv, Input.state, pendEdges);
    pendEdges = { jump: false };
  }

  predict(dt, mv, edges);

  if (!snaps.length) return { view: { players: [] }, me: null, bodies: [] };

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
  if (me && pred) Object.assign(me, { x: pred.x, y: pred.y, z: pred.z, yaw: pred.yaw, onGround: pred.onGround });
  return { view: { players }, me: pred ? me : null, bodies: players };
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
  slot = ((k % S.PIECES.length) + S.PIECES.length) % S.PIECES.length;
  ghostT = 2.5;
  drawHotbar();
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
  if (slot === 0) {
    if (!hit) return null;
    const x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz;
    if (!S.inReach(me, x, y, z) || !S.canPlace(world, x, y, z, bodies)) return null;
    return { kind: 0, a: [x, y, z], dir: 0, claim: [[x, y, z]] };
  }
  const b = Render.basis(), dir = S.dirOf(b.fx, b.fz), a = S.anchorOf(me, dir);
  const claim = S.plan(world, slot, a[0], a[1], a[2], dir, bodies);
  return claim.length ? { kind: slot, a, dir, claim } : null;
}

function doDig(x, y, z) {
  if (!online) { S.dig(world, world.players[0], x, y, z); return; }
  /* show it now; the server agrees, or sends back what is really there */
  if (!pred || !S.dig(world, pred, x, y, z)) return;
  world.edits.length = 0;
  const s = ++seq;
  pending.push({ s, d: 1 });
  Net.send({ t: 'd', s, x, y, z });
}

function doBuild(me, plan, bodies) {
  if (!plan) return;
  const have = inHand(me), need = plan.claim.length;
  if (have < need) {
    Render.setHint(have ? 'THAT NEEDS ' + need + ' BLOCKS — YOU HAVE ' + have : 'NO BLOCKS LEFT — DIG SOME', 2);
    return;
  }
  ghostT = 1;
  const a = plan.a;
  if (!online) { S.build(world, world.players[0], plan.kind, a[0], a[1], a[2], plan.dir, plan.claim, bodies); return; }
  if (!pred) return;
  pred.inv = have;
  S.build(world, pred, plan.kind, a[0], a[1], a[2], plan.dir, plan.claim, bodies);
  world.edits.length = 0;
  const s = ++seq;
  pending.push({ s, d: -need });
  Net.send({ t: 'b', s, k: plan.kind, x: a[0], y: a[1], z: a[2], r: plan.dir, c: plan.claim });
}

/* A dig takes as long as the block is hard, and starts over if you look
   away; holding BUILD keeps building, a block at a time or a piece at a
   time. Returns what the renderer should mark. */
function tools(dt, me, bodies, edges) {
  if (edges.slot >= 0) selectSlot(edges.slot);
  if (edges.cycle) selectSlot(slot + edges.cycle);
  if (!me) { digT = 0; digCell = ''; return { target: null, ghost: null }; }

  const hit = aimAt(me);
  let target = null;
  if (hit && S.canDig(world, hit.x, hit.y, hit.z)) {
    target = { x: hit.x, y: hit.y, z: hit.z, p: 0 };
    if (Input.state.dig) {
      const key = hit.x + ',' + hit.y + ',' + hit.z;
      if (key !== digCell) { digCell = key; digT = 0; }
      digT += dt;
      const need = S.MAT[S.voxAt(world, hit.x, hit.y, hit.z)].dig;
      target.p = Math.min(1, digT / need);
      if (digT >= need) { doDig(hit.x, hit.y, hit.z); digT = 0; digCell = ''; target = null; }
    } else { digT = 0; digCell = ''; }
  } else { digT = 0; digCell = ''; }

  let plan = planFor(me, hit, bodies);
  if (edges.build) buildT = 0;
  if (Input.state.build || edges.build) {
    buildT -= dt;
    if (buildT <= 0) {
      doBuild(me, plan, bodies);
      buildT = slot === 0 ? 0.22 : 0.4;
      plan = planFor(me, aimAt(me), bodies);
    }
  } else buildT = 0;

  ghostT = Math.max(0, ghostT - dt);
  const ghost = plan && (ghostT > 0 || Input.state.build) ? plan.claim : null;
  return { target, ghost };
}

function drawHotbar() {
  const slots = document.querySelectorAll('#hotbar .slot');
  slots.forEach((el, i) => el.classList.toggle('sel', i === slot));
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

  $('bReady').classList.toggle('on', !!(me && me.ready));
  $('bReady').textContent = me && me.ready ? 'READY ✓' : 'READY';
  const startable = host && lobby.state !== 'playing';
  $('bStart').disabled = !startable;
  $('bStart').textContent = lobby.state === 'playing' ? 'IN PROGRESS' : 'START';

  $('lobbyNote').textContent = waitMsg ? waitMsg
    : lobby.state === 'playing' ? 'The arena is open — ready up to walk straight in.'
    : host ? 'You are the host. Everyone who is ready comes in when you start.'
    : 'Ready up. The host opens the arena.';
}

/* ---------------- loop ---------------- */

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const edges = Input.takeEdges();

  let frame = null, marks = { target: null, ghost: null };
  if (phase === 'play') {
    applyLook(dt);
    frame = online ? stepOnline(dt, edges) : stepSolo(dt, edges);
    marks = lastMarks = tools(dt, frame.me, frame.bodies, edges);
    drawInv(inHand(frame.me));
  } else {
    Input.takeLook();
    Render.look(dt * 0.06, 0, 0);            /* a slow turn round the arena behind the menus */
  }

  Render.frame(frame ? frame.view : { players: [] }, {
    dt, me: frame ? frame.me : null,
    target: marks.target, ghost: marks.ghost, cross: !!(frame && frame.me)
  });

  if (phase === 'play' && online) {
    netInfo.hidden = false;
    netInfo.textContent = lobby.room + ' · ' + Net.ping + 'ms';
  } else {
    netInfo.hidden = true;
    if (online) Net.heartbeat();
  }
  requestAnimationFrame(loop);
}

/* ---------------- wiring ---------------- */

if (!Render.init($('gl'), $('hud'), S, Mesh)) {
  busy('NO 3D', 'This browser could not start WebGL, which the arena needs.', false);
} else {
  Input.attach();
  addEventListener('resize', () => Render.resize());

  $('fName').value = Net.store.get('bb.name') || '';
  $('fRoom').value = Net.store.get('bb.room') || 'MAIN';
  $('fServer').value = Net.defaultUrl();
  $('fServer').placeholder = 'ws://localhost:8080';

  /* pointerdown, not click: a click would leave the slot focused, and the
     next press of space would pick it again instead of jumping */
  document.querySelectorAll('#hotbar .slot').forEach((el, i) => {
    el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); selectSlot(i); });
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
  $('bBusyBack').onclick = () => { Net.disconnect(); online = false; phase = 'name'; show('scrName'); };
  quitBtn.onclick = () => {
    if (online) { Net.send({ t: 'leave' }); phase = 'lobby'; show('scrLobby'); drawLobby(); }
    else { phase = 'name'; show('scrName'); }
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
  get slot() { return slot; }, get marks() { return lastMarks; }, Render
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
