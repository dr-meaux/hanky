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
   act1 and act2 are the two hands: with FIGHT picked they shoot and slam,
   with a building piece picked they dig and build. Both are held, and both
   have an edge, so a quick tap is never lost. */
const state = { mx: 0, my: 0, jump: false, act1: false, act2: false, keyYaw: 0, keyPitch: 0 };
const edge = { jump: false, act1: false, act2: false, slot: -1, cycle: 0, swap: 0 };
const lookAcc = { dx: 0, dy: 0, zoom: 0 };
const keys = new Set();
let stickX = 0, stickY = 0;
let resetGestures = () => {};
let resetTouchHands = () => {};

function press(key) { if (!state[key]) edge[key] = true; state[key] = true; }
function release(key) { state[key] = false; }
function takeEdges() {
  const e = { jump: edge.jump, act1: edge.act1, act2: edge.act2, slot: edge.slot, cycle: edge.cycle, swap: edge.swap };
  edge.jump = edge.act1 = edge.act2 = false; edge.swap = 0; edge.slot = -1; edge.cycle = 0;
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

let held = { mouse1: false, key1: false, touch1: false, mouse2: false, key2: false, touch2: false };
function sync() {
  const a = held.mouse1 || held.key1 || held.touch1, b = held.mouse2 || held.key2 || held.touch2;
  if (a && !state.act1) edge.act1 = true;
  if (b && !state.act2) edge.act2 = true;
  state.act1 = a; state.act2 = b;
}

function clear() {
  keys.clear(); stickX = stickY = 0; axes();
  state.jump = false; edge.jump = false;
  for (const k in held) held[k] = false;
  state.act1 = state.act2 = false; edge.act1 = edge.act2 = false;
  lookAcc.dx = lookAcc.dy = lookAcc.zoom = 0;
  edge.slot = -1; edge.cycle = edge.swap = 0;
  resetGestures();                            /* release captured touch IDs too */
}

/* A slot tap must not reinterpret a still-held thumb as the other tool.
   Keep the aim drag alive until the finger lifts. Keyboard/mouse stays as is. */
function releaseTouchHands() {
  resetTouchHands();
  if (!state.act1) edge.act1 = false;
  if (!state.act2) edge.act2 = false;
}

/* With a mouse the game takes the pointer, the way every block game does:
   moving the mouse looks, the left button is the first hand (shoot, or
   dig), the right one the second (slam, or build). A click on the game
   takes it; Esc gives it back. */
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
     either action button keeps steering the camera as it slides, so you can
     hold fire, or a dig, and sweep the crosshair without lifting it ---- */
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
      if (e.button === 0) held.mouse1 = true;
      if (e.button === 2) held.mouse2 = true;
      sync(); return;
    }
    if (!onZone(e)) return;
    if (e.button === 2) { held.mouse2 = true; sync(); return; }
    md = true; moved = 0; mx0 = e.clientX; my0 = e.clientY;
  });
  addEventListener('mousemove', e => {
    if (locked()) { lookAcc.dx += e.movementX || 0; lookAcc.dy += e.movementY || 0; return; }
    if (!md) return;
    moved += Math.abs(e.clientX - mx0) + Math.abs(e.clientY - my0);
    lookAcc.dx += e.clientX - mx0; lookAcc.dy += e.clientY - my0; mx0 = e.clientX; my0 = e.clientY;
  });
  addEventListener('mouseup', e => {
    if (e.button === 0) { held.mouse1 = false; if (md && moved < 5 && !locked()) lock(); md = false; }
    if (e.button === 2) held.mouse2 = false;
    sync();
  });
  document.addEventListener('pointerlockchange', () => {
    if (!locked()) { held.mouse1 = held.mouse2 = false; sync(); }
  });
  addEventListener('contextmenu', e => { if (locked() || onZone(e)) e.preventDefault(); });
  /* the wheel goes along the hotbar, as in every block game; Z and X zoom */
  addEventListener('wheel', e => {
    if (!locked() && !onZone(e)) return;
    if (e.deltaY) edge.cycle += Math.sign(e.deltaY);
  }, { passive: true });

  /* ---- the buttons ---- */
  const button = (id, down, up, steers) => {
    const el = document.getElementById(id);
    const touches = new Set();
    let mouse = false;
    const syncButton = () => {
      const active = mouse || touches.size > 0;
      el.classList.toggle('on', active);
      if (active) down(); else up();
    };
    el.addEventListener('touchstart', e => {
      if (e.cancelable) e.preventDefault();
      for (const t of e.changedTouches) {
        touches.add(t.identifier);
        if (steers) lookStart(t);
      }
      syncButton();
    }, { passive: false });
    const off = e => {
      if (e.cancelable) e.preventDefault();
      for (const t of e.changedTouches) touches.delete(t.identifier);
      syncButton();
    };
    el.addEventListener('touchend', off, { passive: false });
    el.addEventListener('touchcancel', off);
    el.addEventListener('mousedown', e => { if (e.cancelable) e.preventDefault(); mouse = true; syncButton(); });
    addEventListener('mouseup', () => { if (mouse) { mouse = false; syncButton(); } });
    return all => {
      touches.clear();
      if (all) mouse = false;
      syncButton();
    };
  };
  const resetJump = button('bJump', () => press('jump'), () => release('jump'), false);
  const reset1 = button('bAct1', () => { held.touch1 = true; sync(); }, () => { held.touch1 = false; sync(); }, true);
  const reset2 = button('bAct2', () => { held.touch2 = true; sync(); }, () => { held.touch2 = false; sync(); }, true);
  resetTouchHands = () => { reset1(false); reset2(false); };

  /* ---- keyboard: WASD walks, the arrows look, space jumps, F and R are
     the two hands, 1 to 5 pick from the hotbar, Q swaps between fighting
     and the last thing you built with, Z and X zoom ---- */
  const WATCH = new Set(['w', 'a', 's', 'd', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown']);
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (WATCH.has(k)) { keys.add(k); axes(); if (k.startsWith('arrow')) e.preventDefault(); }
    if (k === ' ' && !e.repeat) { press('jump'); e.preventDefault(); }
    if (e.repeat) return;
    if (k === 'f') { held.key1 = true; sync(); }
    if (k === 'r') { held.key2 = true; sync(); }
    if (k >= '1' && k <= '5') edge.slot = k.charCodeAt(0) - 49;
    if (k === 'q') edge.swap++;
    if (k === 'z') lookAcc.zoom -= 1;
    if (k === 'x') lookAcc.zoom += 1;
  });
  addEventListener('keyup', e => {
    const k = e.key.toLowerCase();
    if (WATCH.has(k)) { keys.delete(k); axes(); }
    if (k === ' ') release('jump');
    if (k === 'f') { held.key1 = false; sync(); }
    if (k === 'r') { held.key2 = false; sync(); }
  });
  resetGestures = () => {
    stickStop();
    looks.clear();
    md = false;
    resetJump(true); reset1(true); reset2(true);
  };
  addEventListener('blur', clear);
  /* Rotating halfway through a drag can strand its identifier on mobile.
     A new orientation requires a new gesture, never an inherited shot. */
  addEventListener('orientationchange', clear);
  const orientation = matchMedia('(orientation: landscape)');
  if (orientation.addEventListener) orientation.addEventListener('change', clear);
  else if (orientation.addListener) orientation.addListener(clear);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });
}

return { state, attach, takeEdges, takeLook, clear, releaseTouchHands, lock, unlock, locked };
});
