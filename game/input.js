/* HANKY 3D — thumbstick, look-drag, buttons, keyboard.
   Holds the current state plus "was pressed since you last looked" edges,
   so a tap is never lost between two network sends, and piles up camera
   drags until the frame comes to collect them. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Input = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

/* mx: right is +1. my: forward (away from the camera) is +1. */
const state = { mx: 0, my: 0, jump: false, keyYaw: 0, keyPitch: 0 };
const edge = { jump: false };
const lookAcc = { dx: 0, dy: 0, zoom: 0 };
const keys = new Set();
let stickX = 0, stickY = 0;

function press(key) { if (!state[key]) edge[key] = true; state[key] = true; }
function release(key) { state[key] = false; }
function takeEdges() { const e = { jump: edge.jump }; edge.jump = false; return e; }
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

function clear() {
  keys.clear(); stickX = stickY = 0; axes();
  state.jump = false; edge.jump = false;
  lookAcc.dx = lookAcc.dy = lookAcc.zoom = 0;
}

function attach() {
  const stick = document.getElementById('stick'), knob = document.getElementById('knob');
  const stickZone = document.getElementById('stickZone'), lookZone = document.getElementById('lookZone');
  const R = 52;

  /* ---- left thumb: the stick, both axes now ---- */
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

  /* ---- right thumb: drag to swing the camera round ---- */
  let lookId = null, lx = 0, ly = 0;
  lookZone.addEventListener('touchstart', e => {
    e.preventDefault(); if (lookId !== null) return;
    const t = e.changedTouches[0]; lookId = t.identifier; lx = t.clientX; ly = t.clientY;
  }, { passive: false });
  lookZone.addEventListener('touchmove', e => {
    e.preventDefault();
    for (const t of e.changedTouches) if (t.identifier === lookId) {
      lookAcc.dx += t.clientX - lx; lookAcc.dy += t.clientY - ly; lx = t.clientX; ly = t.clientY;
    }
  }, { passive: false });
  const lookEnd = e => { for (const t of e.changedTouches) if (t.identifier === lookId) lookId = null; };
  lookZone.addEventListener('touchend', lookEnd); lookZone.addEventListener('touchcancel', lookEnd);

  /* ---- a mouse drags the camera from anywhere; the keys do the walking ---- */
  let md = false, mx0 = 0, my0 = 0;
  const startDrag = e => { if (e.button > 2) return; md = true; mx0 = e.clientX; my0 = e.clientY; };
  stickZone.addEventListener('mousedown', startDrag);
  lookZone.addEventListener('mousedown', startDrag);
  addEventListener('mousemove', e => {
    if (!md) return;
    lookAcc.dx += e.clientX - mx0; lookAcc.dy += e.clientY - my0; mx0 = e.clientX; my0 = e.clientY;
  });
  addEventListener('mouseup', () => { md = false; });
  addEventListener('contextmenu', e => { if (e.target === stickZone || e.target === lookZone) e.preventDefault(); });
  addEventListener('wheel', e => {
    if (e.target !== stickZone && e.target !== lookZone) return;
    lookAcc.zoom += Math.sign(e.deltaY);
  }, { passive: true });

  /* ---- the jump button ---- */
  const jumpBtn = document.getElementById('bJump');
  const on = e => { if (e.cancelable) e.preventDefault(); jumpBtn.classList.add('on'); press('jump'); };
  const off = e => { if (e && e.cancelable) e.preventDefault(); jumpBtn.classList.remove('on'); release('jump'); };
  jumpBtn.addEventListener('touchstart', on, { passive: false });
  jumpBtn.addEventListener('touchend', off, { passive: false });
  jumpBtn.addEventListener('touchcancel', off);
  jumpBtn.addEventListener('mousedown', on);
  addEventListener('mouseup', off);

  /* ---- keyboard: WASD walks, the arrows look, space jumps ---- */
  const WATCH = new Set(['w', 'a', 's', 'd', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown']);
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (WATCH.has(k)) { keys.add(k); axes(); if (k.startsWith('arrow')) e.preventDefault(); }
    if (k === ' ' && !e.repeat) { press('jump'); e.preventDefault(); }
  });
  addEventListener('keyup', e => {
    const k = e.key.toLowerCase();
    if (WATCH.has(k)) { keys.delete(k); axes(); }
    if (k === ' ') release('jump');
  });
  addEventListener('blur', clear);
}

return { state, attach, takeEdges, takeLook, clear };
});
