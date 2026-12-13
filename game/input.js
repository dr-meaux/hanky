/* HANKY 3D — thumbstick, look-drag, buttons, mouse, keyboard.
   Holds the current state plus "was pressed since you last looked" edges,
   so a tap is never lost between two network sends, and piles up camera
   drags until the frame comes to collect them. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Input = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

/* mx: right is +1. my: forward (away from the camera) is +1.
   dig and build are held; build also has an edge, so a quick tap builds. */
const state = { mx: 0, my: 0, jump: false, dig: false, build: false, keyYaw: 0, keyPitch: 0 };
const edge = { jump: false, build: false, slot: -1, cycle: 0 };
const lookAcc = { dx: 0, dy: 0, zoom: 0 };
const keys = new Set();
let stickX = 0, stickY = 0;

function press(key) { if (!state[key]) edge[key] = true; state[key] = true; }
function release(key) { state[key] = false; }
function takeEdges() {
  const e = { jump: edge.jump, build: edge.build, slot: edge.slot, cycle: edge.cycle };
  edge.jump = edge.build = false; edge.slot = -1; edge.cycle = 0;
  return e;
}
function takeLook() { const l = { dx: lookAcc.dx, dy: lookAcc.dy, zoom: lookAcc.zoom }; lookAcc.dx = lookAcc.dy = lookAcc.zoom = 0; return l; }

/* the stick and the keys both feed the same two axes; whichever is pushed wins */
function axes() {
  const kx = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0);
  const ky = (keys.has('w') ? 1 : 0) - (keys.has('s') ? 1 : 0);
  state.mx = kx || stickX;
  state.my = ky || stickY;
  state.keyYaw = (keys.has('arrowleft') ? 1 : 0) - (keys.has('arrowright') ? 1 : 0);
  state.keyPitch = (keys.has('arrowup') ? 1 : 0) - (keys.has('arrowdown') ? 1 : 0);
}

let held = { mouseDig: false, keyDig: false, touchDig: false, mouseBuild: false, keyBuild: false, touchBuild: false };
function sync() {
  state.dig = held.mouseDig || held.keyDig || held.touchDig;
  const b = held.mouseBuild || held.keyBuild || held.touchBuild;
  if (b && !state.build) edge.build = true;
  state.build = b;
}

function clear() {
  keys.clear(); stickX = stickY = 0; axes();
  state.jump = false; edge.jump = false;
  for (const k in held) held[k] = false;
  state.dig = state.build = false; edge.build = false;
  lookAcc.dx = lookAcc.dy = lookAcc.zoom = 0;
}

/* With a mouse the game takes the pointer, the way every block game does:
   moving the mouse looks, the left button digs, the right one builds. A
   click on the game takes it; Esc gives it back. */
const locked = () => !!document.pointerLockElement;
function lock() { try { const r = document.body.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {} }
function unlock() { if (locked()) try { document.exitPointerLock(); } catch (e) {} }

function attach() {
  const stick = document.getElementById('stick'), knob = document.getElementById('knob');
  const stickZone = document.getElementById('stickZone'), lookZone = document.getElementById('lookZone');
  const R = 52;

  /* ---- left thumb: the stick, both axes ---- */
  let stickId = null, sx = 0, sy = 0;
  const stickStart = (id, x, y) => { stickId = id; sx = x; sy = y; stick.style.left = sx + 'px'; stick.style.top = sy + 'px'; stick.classList.add('on'); };
  const stickMove = (x, y) => {
    let dx = x - sx, dy = y - sy; const d = Math.hypot(dx, dy) || 1;
    if (d > R) { dx = dx / d * R; dy = dy / d * R; }
    knob.style.left = (65 + dx) + 'px'; knob.style.top = (65 + dy) + 'px';
    stickX = Math.max(-1, Math.min(1, dx / (R * 0.7)));
    stickY = Math.max(-1, Math.min(1, -dy / (R * 0.7)));       /* screen down is backwards */
    axes();
  };
  const stickStop = () => { stickId = null; stickX = stickY = 0; axes(); knob.style.left = '50%'; knob.style.top = '50%'; stick.classList.remove('on'); };

  stickZone.addEventListener('touchstart', e => {
    e.preventDefault(); if (stickId !== null) return;
    const t = e.changedTouches[0]; stickStart(t.identifier, t.clientX, t.clientY);
  }, { passive: false });
  stickZone.addEventListener('touchmove', e => {
    e.preventDefault();
    for (const t of e.changedTouches) if (t.identifier === stickId) stickMove(t.clientX, t.clientY);
  }, { passive: false });
  const stickEnd = e => { for (const t of e.changedTouches) if (t.identifier === stickId) stickStop(); };
  stickZone.addEventListener('touchend', stickEnd); stickZone.addEventListener('touchcancel', stickEnd);

  /* ---- right thumb: drag to swing the camera round. A thumb that lands on
     DIG or BUILD keeps steering the camera as it slides, so you can hold a
     dig and sweep along a wall without lifting it ---- */
  const looks = new Map();                       /* touch id -> last x, y */
  const lookStart = t => looks.set(t.identifier, { x: t.clientX, y: t.clientY });
  const lookMove = e => {
    for (const t of e.changedTouches) {
      const l = looks.get(t.identifier); if (!l) continue;
      lookAcc.dx += t.clientX - l.x; lookAcc.dy += t.clientY - l.y; l.x = t.clientX; l.y = t.clientY;
    }
  };
  const lookEnd = e => { for (const t of e.changedTouches) looks.delete(t.identifier); };
  lookZone.addEventListener('touchstart', e => { e.preventDefault(); for (const t of e.changedTouches) lookStart(t); }, { passive: false });
  addEventListener('touchmove', lookMove, { passive: true });
  addEventListener('touchend', lookEnd); addEventListener('touchcancel', lookEnd);

  /* ---- the mouse ---- */
  let md = false, mx0 = 0, my0 = 0, moved = 0;
  const onZone = e => e.target === stickZone || e.target === lookZone;
  addEventListener('mousedown', e => {
    if (locked()) {
      if (e.button === 0) held.mouseDig = true;
      if (e.button === 2) held.mouseBuild = true;
      sync(); return;
    }
    if (!onZone(e)) return;
    if (e.button === 2) { held.mouseBuild = true; sync(); return; }
    md = true; moved = 0; mx0 = e.clientX; my0 = e.clientY;
  });
  addEventListener('mousemove', e => {
    if (locked()) { lookAcc.dx += e.movementX || 0; lookAcc.dy += e.movementY || 0; return; }
    if (!md) return;
    moved += Math.abs(e.clientX - mx0) + Math.abs(e.clientY - my0);
    lookAcc.dx += e.clientX - mx0; lookAcc.dy += e.clientY - my0; mx0 = e.clientX; my0 = e.clientY;
  });
  addEventListener('mouseup', e => {
    if (e.button === 0) { held.mouseDig = false; if (md && moved < 5 && !locked()) lock(); md = false; }
    if (e.button === 2) held.mouseBuild = false;
    sync();
  });
  document.addEventListener('pointerlockchange', () => {
    if (!locked()) { held.mouseDig = held.mouseBuild = false; sync(); }
  });
  addEventListener('contextmenu', e => { if (locked() || onZone(e)) e.preventDefault(); });
  /* the wheel picks what to build, as in every block game; Z and X zoom */
  addEventListener('wheel', e => {
    if (!locked() && !onZone(e)) return;
    if (e.deltaY) edge.cycle += Math.sign(e.deltaY);
  }, { passive: true });

  /* ---- the buttons ---- */
  const button = (id, down, up, steers) => {
    const el = document.getElementById(id);
    const on = e => {
      if (e.cancelable) e.preventDefault();
      el.classList.add('on'); down();
      if (steers && e.changedTouches) for (const t of e.changedTouches) lookStart(t);
    };
    const off = e => { if (e && e.cancelable) e.preventDefault(); el.classList.remove('on'); up(); };
    el.addEventListener('touchstart', on, { passive: false });
    el.addEventListener('touchend', off, { passive: false });
    el.addEventListener('touchcancel', off);
    el.addEventListener('mousedown', on);
    addEventListener('mouseup', () => { if (el.classList.contains('on')) off(); });
  };
  button('bJump', () => press('jump'), () => release('jump'), false);
  button('bDig', () => { held.touchDig = true; sync(); }, () => { held.touchDig = false; sync(); }, true);
  button('bBuild', () => { held.touchBuild = true; sync(); }, () => { held.touchBuild = false; sync(); }, true);

  /* ---- keyboard: WASD walks, the arrows look, space jumps, F digs, R
     builds, 1 to 4 pick a piece, Z and X zoom ---- */
  const WATCH = new Set(['w', 'a', 's', 'd', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown']);
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (WATCH.has(k)) { keys.add(k); axes(); if (k.startsWith('arrow')) e.preventDefault(); }
    if (k === ' ' && !e.repeat) { press('jump'); e.preventDefault(); }
    if (e.repeat) return;
    if (k === 'f') { held.keyDig = true; sync(); }
    if (k === 'r') { held.keyBuild = true; sync(); }
    if (k >= '1' && k <= '4') edge.slot = k.charCodeAt(0) - 49;
    if (k === 'z') lookAcc.zoom -= 1;
    if (k === 'x') lookAcc.zoom += 1;
  });
  addEventListener('keyup', e => {
    const k = e.key.toLowerCase();
    if (WATCH.has(k)) { keys.delete(k); axes(); }
    if (k === ' ') release('jump');
    if (k === 'f') { held.keyDig = false; sync(); }
    if (k === 'r') { held.keyBuild = false; sync(); }
  });
  addEventListener('blur', clear);
}

return { state, attach, takeEdges, takeLook, clear, lock, unlock, locked };
});
