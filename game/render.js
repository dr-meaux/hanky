/* HANKY 3D — everything that draws.
   Raw WebGL1, no library. The whole arena is a few thousand flat-shaded
   triangles, which is the cheapest thing a GPU can be asked to draw, so a
   phone has room to spare. A 2D canvas laid over the top carries the text. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Render = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

let S = null, M = null;                    /* Sim and Mesh, handed in at init */
let cvs = null, gl = null, hud = null, hx = null;
let W = 0, H = 0, DPR = 1;
let prog = null, L = {};
let cubeBuf = null, quadBuf = null;
let world = null;
const chunks = new Map();                  /* chunk index -> { buf, verts, x0, y0, z0 } */

/* the arena's sky, and the fog that fades the far side into it */
const SKY = [0xcf / 255, 0xcf / 255, 0xd1 / 255];
const FOG_NEAR = 48, FOG_FAR = 175;

/* Third-person orbit: you swing the camera, the camera never swings you.
   `dist` is how far it would like to be; a wall in the way pulls it in. */
const cam = { yaw: 0.7, pitch: 0.42, dist: 9, tx: 0, ty: 0, tz: 0, ex: 0, ey: 0, ez: 0, ready: false };
const PITCH_MIN = -0.25, PITCH_MAX = 1.35, DIST_MIN = 3.5, DIST_MAX = 18;
/* Over the right shoulder, so the crosshair in the middle of the screen
   lands on the world and not on the back of your own block. Looking down
   it slides back behind your head, so you can dig straight down. */
const SHOULDER = 0.8;

const stats = { chunks: 0, drawn: 0, verts: 0, meshed: 0, meshMs: 0 };

/* ---------------- matrices (column-major, as GL wants them) ---------------- */

const VP = new Float32Array(16), PROJ = new Float32Array(16), VIEW = new Float32Array(16);
const MODEL = new Float32Array(16), IDENT = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

function perspective(o, fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
  o.fill(0);
  o[0] = f / aspect; o[5] = f; o[10] = (far + near) * nf; o[11] = -1; o[14] = 2 * far * near * nf;
}

function lookAt(o, ex, ey, ez, tx, ty, tz) {
  let fx = tx - ex, fy = ty - ey, fz = tz - ez;
  let l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l;
  let rx = -fz, rz = fx;                         /* f × up, with up = +y */
  l = Math.hypot(rx, rz) || 1; rx /= l; rz /= l;
  const ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
  o[0] = rx; o[1] = ux; o[2] = -fx; o[3] = 0;
  o[4] = 0;  o[5] = uy; o[6] = -fy; o[7] = 0;
  o[8] = rz; o[9] = uz; o[10] = -fz; o[11] = 0;
  o[12] = -(rx * ex + rz * ez); o[13] = -(ux * ex + uy * ey + uz * ez); o[14] = fx * ex + fy * ey + fz * ez; o[15] = 1;
}

function mul(o, a, b) {
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
}

/* A box standing on (x, y, z), turned to `yaw`, `sx`×`sy`×`sz` big, with its
   own base-centre `ox, oy, oz` along from there in the turned frame — which
   is how a visor sits on the front of a block that is facing somewhere. */
function boxModel(o, x, y, z, yaw, sx, sy, sz, ox, oy, oz) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  o[0] = c * sx;  o[1] = 0;  o[2] = -s * sx; o[3] = 0;
  o[4] = 0;       o[5] = sy; o[6] = 0;       o[7] = 0;
  o[8] = s * sz;  o[9] = 0;  o[10] = c * sz; o[11] = 0;
  o[12] = x + (c * ox + s * oz) - 0.5 * (o[0] + o[8]);
  o[13] = y + oy;
  o[14] = z + (-s * ox + c * oz) - 0.5 * (o[2] + o[10]);
  o[15] = 1;
}

/* ---------------- GL setup ---------------- */

const VS = `
attribute vec4 aPos;
attribute vec3 aCol;
uniform mat4 uVP;
uniform mat4 uModel;
uniform vec3 uTint;
uniform vec3 uEye;
uniform vec2 uFog;
varying vec3 vCol;
varying float vFog;
/* -1, 0 or +1 from two bits of the mesher's outward byte */
float side(float b) { return b - 3.0 * step(1.5, b); }
void main() {
  vec4 wp = uModel * vec4(aPos.xyz, 1.0);
  float o = aPos.w;
  vec3 out3 = vec3(side(mod(o, 4.0)), side(mod(floor(o / 4.0), 4.0)), side(floor(o / 16.0)));
  /* a hair of overlap between neighbouring quads, a touch more far away */
  wp.xyz += out3 * (0.002 + 0.0004 * distance(wp.xyz, uEye));
  gl_Position = uVP * wp;
  vCol = aCol * uTint;
  vFog = clamp((distance(wp.xyz, uEye) - uFog.x) / (uFog.y - uFog.x), 0.0, 1.0);
}`;

const FS = `
precision mediump float;
uniform vec3 uFogCol;
uniform float uAlpha;
varying vec3 vCol;
varying float vFog;
void main() { gl_FragColor = vec4(mix(vCol, uFogCol, vFog), uAlpha); }`;

function shader(type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src); gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
  return sh;
}

/* the same eight-byte vertex as the mesher writes, built by hand: a unit
   cube with the light already in it, and a flat square for shadows */
function unitCube() {
  const out = [], SH = M.SHADE;
  const quad = (c0, c1, c2, c3, shade, flip) => {
    const v = Math.round(255 * shade), push = c => out.push(c[0], c[1], c[2], 0, v, v, v, 255);
    if (!flip) { push(c0); push(c1); push(c2); push(c0); push(c2); push(c3); }
    else { push(c0); push(c2); push(c1); push(c0); push(c3); push(c2); }
  };
  for (let d = 0; d < 3; d++) {
    const u = (d + 1) % 3, v = (d + 2) % 3;
    for (const pos of [1, 0]) {
      const o = [0, 0, 0]; o[d] = pos;
      const a = o.slice(), b = o.slice(), cc = o.slice(), e = o.slice();
      b[u] = 1; cc[u] = 1; cc[v] = 1; e[v] = 1;
      quad(a, b, cc, e, SH[d * 2 + (pos ? 0 : 1)], !pos);
    }
  }
  return new Uint8Array(out);
}
function unitQuad() {
  const out = [], push = (x, z) => out.push(x, 0, z, 0, 0, 0, 0, 255);
  push(0, 0); push(0, 1); push(1, 1); push(0, 0); push(1, 1); push(1, 0);
  return new Uint8Array(out);
}

function setupGL() {
  prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  L = {
    aPos: gl.getAttribLocation(prog, 'aPos'), aCol: gl.getAttribLocation(prog, 'aCol'),
    uVP: gl.getUniformLocation(prog, 'uVP'), uModel: gl.getUniformLocation(prog, 'uModel'),
    uTint: gl.getUniformLocation(prog, 'uTint'), uEye: gl.getUniformLocation(prog, 'uEye'),
    uFog: gl.getUniformLocation(prog, 'uFog'), uFogCol: gl.getUniformLocation(prog, 'uFogCol'),
    uAlpha: gl.getUniformLocation(prog, 'uAlpha')
  };
  gl.enableVertexAttribArray(L.aPos);
  gl.enableVertexAttribArray(L.aCol);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(SKY[0], SKY[1], SKY[2], 1);
  gl.uniform3fv(L.uFogCol, SKY);
  gl.uniform2f(L.uFog, FOG_NEAR, FOG_FAR);

  cubeBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, cubeBuf);
  gl.bufferData(gl.ARRAY_BUFFER, unitCube(), gl.STATIC_DRAW);
  quadBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.bufferData(gl.ARRAY_BUFFER, unitQuad(), gl.STATIC_DRAW);
}

function bindVerts(buf) {
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.vertexAttribPointer(L.aPos, 4, gl.UNSIGNED_BYTE, false, M.STRIDE, 0);
  gl.vertexAttribPointer(L.aCol, 3, gl.UNSIGNED_BYTE, true, M.STRIDE, 4);
}

function init(glCanvas, hudCanvas, Sim, Mesh) {
  S = Sim; M = Mesh;
  cvs = glCanvas; hud = hudCanvas;
  gl = cvs.getContext('webgl', { antialias: true, alpha: false, powerPreference: 'high-performance' }) ||
       cvs.getContext('experimental-webgl', { antialias: true, alpha: false });
  if (!gl) return false;
  hx = hud.getContext('2d');
  setupGL();
  /* phones do take a GL context away now and then; get it back and rebuild */
  cvs.addEventListener('webglcontextlost', e => e.preventDefault());
  cvs.addEventListener('webglcontextrestored', () => {
    setupGL();
    chunks.clear();
    if (world) world.dirty.fill(1);
  });
  resize();
  return true;
}

function resize() {
  DPR = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  cvs.width = Math.round(W * DPR); cvs.height = Math.round(H * DPR);
  hud.width = cvs.width; hud.height = cvs.height;
  if (gl) gl.viewport(0, 0, cvs.width, cvs.height);
  if (hx) hx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

/* ---------------- the world's meshes ---------------- */

function setWorld(w) {
  for (const c of chunks.values()) if (gl) gl.deleteBuffer(c.buf);
  chunks.clear();
  world = w;
  world.dirty.fill(1);
  cam.ready = false;
  remesh(Infinity);                       /* the whole arena once: a few tens of milliseconds */
}

function upload(i) {
  const cx = i % S.CX, cz = ((i / S.CX) | 0) % S.CZ, cy = (i / (S.CX * S.CZ)) | 0;
  const m = M.build(S, world.vox, cx, cy, cz);
  let c = chunks.get(i);
  if (!m) { if (c) { gl.deleteBuffer(c.buf); chunks.delete(i); } return; }
  if (!c) {
    c = { buf: gl.createBuffer(), verts: 0, x0: cx * S.CHUNK, y0: cy * S.CHUNK, z0: cz * S.CHUNK };
    chunks.set(i, c);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, c.buf);
  gl.bufferData(gl.ARRAY_BUFFER, m.bytes, gl.STATIC_DRAW);
  c.verts = m.verts;
}

/* Rebuild what changed, a few chunks a frame: each is about a tenth of a
   millisecond, so even a big blast never costs a dropped frame. */
function remesh(budget) {
  if (!world) return;
  const t0 = performance.now(), d = world.dirty;
  let n = 0;
  for (let i = 0; i < d.length && n < budget; i++) if (d[i]) { d[i] = 0; upload(i); n++; }
  if (n) { stats.meshed = n; stats.meshMs = performance.now() - t0; }
}

/* ---------------- the camera ---------------- */

/* the way the camera faces, flattened onto the ground, and its right hand:
   what a stick push means in the world */
function basis() {
  return { fx: -Math.sin(cam.yaw), fz: -Math.cos(cam.yaw), rx: Math.cos(cam.yaw), rz: -Math.sin(cam.yaw) };
}

function look(dYaw, dPitch, dZoom) {
  cam.yaw += dYaw;
  cam.pitch = Math.max(PITCH_MIN, Math.min(PITCH_MAX, cam.pitch + dPitch));
  if (dZoom) cam.dist = Math.max(DIST_MIN, Math.min(DIST_MAX, cam.dist * Math.pow(1.12, dZoom)));
}

function placeCamera(focus, dt, shoulder) {
  const hx = focus.x, hy = focus.y + S.EYE, hz = focus.z;
  const b = basis();
  let off = shoulder ? SHOULDER * Math.max(0, Math.min(1, (1.1 - cam.pitch) / 0.5)) : 0;
  if (off && world) {
    const hit = S.raycast(world, hx, hy, hz, b.rx, 0, b.rz, off + 0.35);
    if (hit) off = Math.max(0, hit.t - 0.35);
  }
  const tx = hx + b.rx * off, ty = hy, tz = hz + b.rz * off;
  const k = cam.ready ? Math.min(1, dt * 14) : 1;
  cam.tx += (tx - cam.tx) * k; cam.ty += (ty - cam.ty) * k; cam.tz += (tz - cam.tz) * k;

  /* where it wants to be, then pulled in front of whatever is in the way —
     otherwise digging down puts the camera inside the rock you dug through */
  const cp = Math.cos(cam.pitch);
  const dx = Math.sin(cam.yaw) * cp, dy = Math.sin(cam.pitch), dz = Math.cos(cam.yaw) * cp;
  let d = cam.dist;
  if (world) {
    const hit = S.raycast(world, cam.tx, cam.ty, cam.tz, dx, dy, dz, d);
    if (hit) d = Math.max(0.6, hit.t - 0.3);
  }
  const ex = cam.tx + dx * d, ey = cam.ty + dy * d, ez = cam.tz + dz * d;
  /* pulling in is instant, so a wall never shows; easing back out is gentle */
  const back = Math.hypot(ex - cam.tx, ey - cam.ty, ez - cam.tz) > Math.hypot(cam.ex - cam.tx, cam.ey - cam.ty, cam.ez - cam.tz);
  const ke = !cam.ready ? 1 : back ? Math.min(1, dt * 6) : 1;
  cam.ex += (ex - cam.ex) * ke; cam.ey += (ey - cam.ey) * ke; cam.ez += (ez - cam.ez) * ke;
  cam.ready = true;
}

/* The line through the crosshair, out into the world. It starts at the
   point the camera looks at — just over your shoulder, never inside a
   wall — not at the camera, which can be tucked right up against one. */
function aim() {
  const dx = cam.tx - cam.ex, dy = cam.ty - cam.ey, dz = cam.tz - cam.ez;
  const l = Math.hypot(dx, dy, dz) || 1;
  return { ox: cam.tx, oy: cam.ty, oz: cam.tz, dx: dx / l, dy: dy / l, dz: dz / l };
}

/* ---------------- what is on screen ---------------- */

const planes = new Float32Array(24);
function extractPlanes() {
  const m = VP;
  const rows = [[m[0], m[4], m[8], m[12]], [m[1], m[5], m[9], m[13]], [m[2], m[6], m[10], m[14]], [m[3], m[7], m[11], m[15]]];
  const set = (i, s, r) => {
    const a = rows[3][0] + s * rows[r][0], b = rows[3][1] + s * rows[r][1], c = rows[3][2] + s * rows[r][2], d = rows[3][3] + s * rows[r][3];
    planes[i * 4] = a; planes[i * 4 + 1] = b; planes[i * 4 + 2] = c; planes[i * 4 + 3] = d;
  };
  set(0, 1, 0); set(1, -1, 0); set(2, 1, 1); set(3, -1, 1); set(4, 1, 2); set(5, -1, 2);
}
/* a chunk is off screen only if it is wholly behind one of the six sides */
function visible(x0, y0, z0, x1, y1, z1) {
  for (let i = 0; i < 6; i++) {
    const a = planes[i * 4], b = planes[i * 4 + 1], c = planes[i * 4 + 2], d = planes[i * 4 + 3];
    if (a * (a > 0 ? x1 : x0) + b * (b > 0 ? y1 : y0) + c * (c > 0 ? z1 : z0) + d < 0) return false;
  }
  return true;
}

function project(x, y, z) {
  const m = VP;
  const cx = m[0] * x + m[4] * y + m[8] * z + m[12];
  const cy = m[1] * x + m[5] * y + m[9] * z + m[13];
  const cw = m[3] * x + m[7] * y + m[11] * z + m[15];
  if (cw <= 0.05) return null;
  return { x: (cx / cw * 0.5 + 0.5) * W, y: (0.5 - cy / cw * 0.5) * H, d: cw };
}

const hexRGB = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const rgbCache = new Map();
const rgbOf = h => { let v = rgbCache.get(h); if (!v) { v = hexRGB(h); rgbCache.set(h, v); } return v; };

/* a step up a ledge moves you a whole block in one tick; ease that out so
   the block glides up rather than pops — falls and jumps are left alone */
const ease = new Map();
function smoothY(p, dt) {
  let e = ease.get(p.id);
  if (!e) { e = { raw: p.y, off: 0 }; ease.set(p.id, e); }
  const jump = p.y - e.raw;
  if (jump > 0.45 && jump < 1.2 && p.onGround) e.off -= jump;
  else if (Math.abs(jump) > 3) e.off = 0;      /* a teleport is not a step */
  e.raw = p.y;
  e.off *= Math.max(0, 1 - dt * 16);
  if (e.off > -0.001) e.off = 0;
  return p.y + e.off;
}

/* ---------------- bits that fly ---------------- */

/* Chips of stone, sparks, dust: little cubes thrown out of a point, that
   fall, tumble a bit and shrink away. Capped, so a big fight costs the same
   as a small one. */
const parts = [];
const PARTS_MAX = 360;
function burst(x, y, z, rgb, n, speed, size, life, up) {
  for (let i = 0; i < n; i++) {
    if (parts.length >= PARTS_MAX) parts.shift();
    const a = Math.random() * Math.PI * 2, e = Math.random() * 2 - 1, r = Math.sqrt(1 - e * e);
    const v = speed * (0.35 + Math.random() * 0.65);
    const l = life * (0.6 + Math.random() * 0.6);
    parts.push({
      x, y, z, vx: Math.cos(a) * r * v, vy: e * v + (up || 0), vz: Math.sin(a) * r * v,
      s: size * (0.6 + Math.random() * 0.6), t: l, max: l, yaw: Math.random() * 6, rgb
    });
  }
}
/* a flat ring of dust running out along the ground, for a slam */
function ring(x, y, z, rgb, radius) {
  const n = 22;
  for (let i = 0; i < n; i++) {
    if (parts.length >= PARTS_MAX) parts.shift();
    const a = i / n * Math.PI * 2 + Math.random() * 0.2, v = radius * 3.2 * (0.8 + Math.random() * 0.4);
    parts.push({ x, y: y + 0.15, z, vx: Math.cos(a) * v, vy: 2 + Math.random() * 2, vz: Math.sin(a) * v,
                 s: 0.22 + Math.random() * 0.12, t: 0.45, max: 0.45, yaw: a, rgb });
  }
}
function stepParts(dt) {
  let j = 0;
  for (let i = 0; i < parts.length; i++) {
    const q = parts[i];
    q.t -= dt;
    if (q.t <= 0) continue;
    q.vy -= 22 * dt;
    q.vx *= 1 - Math.min(1, dt * 2.5); q.vz *= 1 - Math.min(1, dt * 2.5);
    q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
    /* settle on the ground rather than sink through it */
    if (world && S.solidAt(world, Math.floor(q.x), Math.floor(q.y), Math.floor(q.z))) {
      q.y = Math.floor(q.y) + 1; q.vy = 0; q.vx *= 0.5; q.vz *= 0.5;
    }
    q.yaw += dt * 4;
    parts[j++] = q;
  }
  parts.length = j;
}

/* the heads-up bits that come and go: who knocked out whom, a tick on the
   crosshair when a shot lands, red at the edges when one lands on you */
let hint = '', hintT = 0;
function setHint(text, secs) { hint = text; hintT = secs; }
const feedList = [];
function feed(parts, secs) {
  feedList.push({ parts, t: secs || 4.5 });
  if (feedList.length > 4) feedList.shift();
}
let markT = 0, markKo = false, hurtT = 0, bannerText = '', bannerT = 0, bannerSub = '';
function marker(ko) { markT = ko ? 0.35 : 0.16; markKo = !!ko; }
function hurt(amount) { hurtT = Math.min(0.6, hurtT + 0.12 + amount / 100); }
function banner(text, secs, sub) { bannerText = text; bannerT = secs; bannerSub = sub || ''; }

const isDown = p => (p.down | 0) !== 0 || p.downT > 0;
const isProt = p => p.prot || p.protT > 0;

/* ---------------- drawing ---------------- */

let clock = 0;

function frame(v, o) {
  const dt = o.dt, me = o.me;
  if (!gl || !world) return;
  remesh(6);
  clock += dt;
  stepParts(dt);

  /* everyone's height once a frame; only your own block needs the step eased */
  const ys = new Map();
  for (const p of v.players) ys.set(p.id, me && p.id === me.id ? smoothY(p, dt) : p.y);

  /* out of a round, you watch someone who is still in it */
  const focus = o.focus || me || v.players[0];
  if (focus) placeCamera({ x: focus.x, y: ys.get(focus.id), z: focus.z }, dt, !!me && !o.focus && !isDown(me));
  else placeCamera({ x: S.SX / 2, y: S.SURFACE + 0.5, z: S.SZ / 2 }, dt, false);

  /* 62 degrees tall suits a landscape screen; held upright that leaves a
     slot of a view, so there it widens until about 58 degrees fit across */
  const aspect = W / Math.max(1, H);
  const fovy = Math.min(95 * Math.PI / 180, Math.max(62 * Math.PI / 180, 2 * Math.atan(Math.tan(29 * Math.PI / 180) / aspect)));
  perspective(PROJ, fovy, aspect, 0.08, 260);
  lookAt(VIEW, cam.ex, cam.ey, cam.ez, cam.tx, cam.ty, cam.tz);
  mul(VP, PROJ, VIEW);
  extractPlanes();

  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix4fv(L.uVP, false, VP);
  gl.uniform3f(L.uEye, cam.ex, cam.ey, cam.ez);
  gl.uniform1f(L.uAlpha, 1);

  /* the ground, everything that is not off screen */
  gl.uniformMatrix4fv(L.uModel, false, IDENT);
  gl.uniform3f(L.uTint, 1, 1, 1);
  let drawn = 0, verts = 0;
  const C = S.CHUNK;
  for (const c of chunks.values()) {
    if (!visible(c.x0, c.y0, c.z0, c.x0 + C, c.y0 + C, c.z0 + C)) continue;
    bindVerts(c.buf);
    gl.drawArrays(gl.TRIANGLES, 0, c.verts);
    drawn++; verts += c.verts;
  }
  stats.chunks = chunks.size; stats.drawn = drawn; stats.verts = verts;

  /* the blocks: a body in your colour and a visor on the front, like 2D.
     Knocked out, you are not there; just back, you blink; hit, you flash. */
  bindVerts(cubeBuf);
  for (const p of v.players) {
    if (isDown(p)) continue;
    if (isProt(p) && (clock * 10 | 0) % 2) continue;
    const y = ys.get(p.id);
    const fl = o.flash && o.flash.get(p.id) > 0;
    const col = rgbOf(fl ? S.colorOf(p.color).hurt : S.colorOf(p.color).body);
    boxModel(MODEL, p.x, y, p.z, p.yaw, S.PW, S.PH, S.PW, 0, 0, 0);
    gl.uniformMatrix4fv(L.uModel, false, MODEL);
    gl.uniform3f(L.uTint, col[0], col[1], col[2]);
    gl.drawArrays(gl.TRIANGLES, 0, 36);
    boxModel(MODEL, p.x, y, p.z, p.yaw, S.PW * 0.78, S.PH * 0.15, 0.08, 0, S.PH * 0.68, S.PW / 2 + 0.03);
    gl.uniformMatrix4fv(L.uModel, false, MODEL);
    gl.uniform3f(L.uTint, 0.08, 0.08, 0.09);
    gl.drawArrays(gl.TRIANGLES, 0, 36);
  }

  /* shots: a dark pellet with a short tail fading behind it */
  if (o.bullets) {
    for (const b of o.bullets) {
      const sp = Math.hypot(b.vx, b.vy, b.vz) || 1, ux = b.vx / sp, uy = b.vy / sp, uz = b.vz / sp;
      for (let k = 0; k < 3; k++) {
        const s = 0.17 - k * 0.04, back = k * 0.22;
        boxModel(MODEL, b.x - ux * back, b.y - uy * back - s / 2, b.z - uz * back, 0, s, s, s, 0, 0, 0);
        gl.uniformMatrix4fv(L.uModel, false, MODEL);
        const g = 0.08 + k * 0.22;
        gl.uniform3f(L.uTint, g, g, g + 0.01);
        gl.drawArrays(gl.TRIANGLES, 0, 36);
      }
    }
  }

  /* hearts lying about: pink, turning, bobbing, hard to miss */
  if (o.items) {
    for (const it of o.items) {
      const bob = 0.18 + Math.sin(clock * 3 + it.id) * 0.12;
      boxModel(MODEL, it.x, it.y + bob, it.z, clock * 1.6 + it.id, 0.46, 0.46, 0.46, 0, 0, 0);
      gl.uniformMatrix4fv(L.uModel, false, MODEL);
      gl.uniform3f(L.uTint, 0xf0 / 255, 0x6a / 255, 0x8a / 255);
      gl.drawArrays(gl.TRIANGLES, 0, 36);
      boxModel(MODEL, it.x, it.y + bob + 0.12, it.z, clock * 1.6 + it.id, 0.2, 0.22, 0.48, 0, 0, 0);
      gl.uniformMatrix4fv(L.uModel, false, MODEL);
      gl.uniform3f(L.uTint, 1, 1, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 36);
    }
  }

  /* chips, sparks and dust, shrinking as they go */
  for (const q of parts) {
    const s = q.s * Math.min(1, q.t / q.max * 1.6);
    boxModel(MODEL, q.x, q.y - s / 2, q.z, q.yaw, s, s, s, 0, 0, 0);
    gl.uniformMatrix4fv(L.uModel, false, MODEL);
    gl.uniform3f(L.uTint, q.rgb[0], q.rgb[1], q.rgb[2]);
    gl.drawArrays(gl.TRIANGLES, 0, 36);
  }

  /* a soft square on whatever is underneath each block: without it you
     cannot tell in 3D where you are going to land */
  gl.enable(gl.BLEND);
  gl.depthMask(false);
  bindVerts(quadBuf);
  gl.uniform3f(L.uTint, 0, 0, 0);
  for (const p of v.players) {
    if (isDown(p)) continue;
    const hit = S.raycast(world, p.x, p.y + 0.05, p.z, 0, -1, 0, 40);
    if (!hit) continue;
    const gy = hit.y + 1, h = Math.max(0, p.y - gy), s = 0.95 * Math.max(0.35, 1 - h / 12);
    boxModel(MODEL, p.x, gy + 0.02, p.z, 0, s, 1, s, 0, 0, 0);
    gl.uniformMatrix4fv(L.uModel, false, MODEL);
    gl.uniform1f(L.uAlpha, 0.3 * Math.max(0.25, 1 - h / 14));
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  /* what a build would put up: the blocks in the built colour, see-through */
  if (o.ghost && o.ghost.length) {
    bindVerts(cubeBuf);
    const bc = S.MAT[S.BRICK].rgb;
    gl.uniform3f(L.uTint, bc[0] / 255, bc[1] / 255, bc[2] / 255);
    gl.uniform1f(L.uAlpha, 0.42);
    for (const c of o.ghost) {
      boxModel(MODEL, c[0] + 0.5, c[1] + 0.02, c[2] + 0.5, 0, 0.96, 0.96, 0.96, 0, 0, 0);
      gl.uniformMatrix4fv(L.uModel, false, MODEL);
      gl.drawArrays(gl.TRIANGLES, 0, 36);
    }
  }

  /* the block under the crosshair, darker the further a dig has got */
  if (o.target) {
    const t = o.target;
    bindVerts(cubeBuf);
    gl.uniform3f(L.uTint, 0.05, 0.05, 0.06);
    gl.uniform1f(L.uAlpha, 0.13 + 0.5 * (t.p || 0));
    boxModel(MODEL, t.x + 0.5, t.y - 0.012, t.z + 0.5, 0, 1.024, 1.024, 1.024, 0, 0, 0);
    gl.uniformMatrix4fv(L.uModel, false, MODEL);
    gl.drawArrays(gl.TRIANGLES, 0, 36);
  }

  gl.depthMask(true);
  gl.disable(gl.BLEND);
  gl.uniform1f(L.uAlpha, 1);

  drawHud(v, o, ys, dt);
}

const FONT = '"Courier New",monospace';
function shadowText(t, x, y, col) {
  hx.fillStyle = 'rgba(255,255,255,.6)'; hx.fillText(t, x + 1, y + 1);
  hx.fillStyle = col || '#141416'; hx.fillText(t, x, y);
}

function drawHud(v, o, ys, dt) {
  hx.clearRect(0, 0, W, H);
  const me = o.me, safeTop = o.safeTop || 0;

  /* red at the edges: a flash when you are hit, a slow pulse when you are low */
  hurtT = Math.max(0, hurtT - dt);
  const low = me && !isDown(me) && me.hp > 0 && me.hp <= 30 ? 0.18 + 0.1 * Math.sin(clock * 6) : 0;
  const red = Math.max(low, hurtT * 0.9);
  if (red > 0.01) {
    const g = hx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    g.addColorStop(0, 'rgba(232,23,42,0)');
    g.addColorStop(1, 'rgba(232,23,42,' + Math.min(0.45, red).toFixed(3) + ')');
    hx.fillStyle = g; hx.fillRect(0, 0, W, H);
  }

  /* everyone else: a name, and a bar once they are hurt */
  hx.textAlign = 'center';
  hx.font = 'bold 11px ' + FONT;
  for (const p of v.players) {
    if (me && p.id === me.id) continue;              /* you know who you are */
    if (isDown(p)) continue;
    const s = project(p.x, (ys.get(p.id) || p.y) + S.PH + 0.45, p.z);
    if (!s || s.d > 70) continue;
    shadowText(p.name || '', s.x, s.y);
    if (p.hp != null && p.hp < S.HP_MAX && s.d < 45) {
      const bw = 34, bx = s.x - bw / 2, by = s.y + 4;
      hx.fillStyle = 'rgba(20,20,22,.55)'; hx.fillRect(bx - 1, by - 1, bw + 2, 6);
      hx.fillStyle = S.colorOf(p.color).body; hx.fillRect(bx, by, bw * Math.max(0, p.hp) / S.HP_MAX, 4);
    }
  }

  /* the crosshair: a ring that fills as a dig goes in, a tick when a shot lands */
  if (o.cross) {
    const cx = W / 2, cy = H / 2;
    hx.lineCap = 'round';
    hx.strokeStyle = 'rgba(255,255,255,.75)'; hx.lineWidth = 4;
    hx.beginPath(); hx.moveTo(cx - 7, cy); hx.lineTo(cx + 7, cy); hx.moveTo(cx, cy - 7); hx.lineTo(cx, cy + 7); hx.stroke();
    hx.strokeStyle = o.target || o.fight ? '#141416' : 'rgba(20,20,22,.45)'; hx.lineWidth = 2;
    hx.beginPath(); hx.moveTo(cx - 6, cy); hx.lineTo(cx + 6, cy); hx.moveTo(cx, cy - 6); hx.lineTo(cx, cy + 6); hx.stroke();
    const p = o.target && o.target.p;
    if (p > 0) {
      hx.strokeStyle = '#141416'; hx.lineWidth = 3;
      hx.beginPath(); hx.arc(cx, cy, 13, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2); hx.stroke();
    }
    if (o.fight && o.slamCd > 0) {
      /* the slam coming back round, under the crosshair */
      hx.strokeStyle = 'rgba(20,20,22,.4)'; hx.lineWidth = 3;
      hx.beginPath(); hx.arc(cx, cy, 16, Math.PI * 0.25, Math.PI * 0.25 + Math.PI * 0.5 * (1 - o.slamCd)); hx.stroke();
    }
  }
  if (markT > 0) {
    markT -= dt;
    const cx = W / 2, cy = H / 2, r0 = 9, r1 = markKo ? 19 : 15;
    hx.strokeStyle = markKo ? '#e8172a' : '#141416'; hx.lineWidth = markKo ? 3 : 2.5;
    hx.beginPath();
    for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      hx.moveTo(cx + sx * r0 * 0.7, cy + sy * r0 * 0.7); hx.lineTo(cx + sx * r1 * 0.7, cy + sy * r1 * 0.7);
    }
    hx.stroke();
  }

  /* your own health, lives and knockouts, top left */
  if (me && me.hp != null) {
    const x = 14, y = 12 + safeTop, bw = Math.min(150, W * 0.3);
    hx.fillStyle = 'rgba(255,255,255,.55)'; hx.fillRect(x, y, bw + 6, 16);
    hx.strokeStyle = '#141416'; hx.lineWidth = 2; hx.strokeRect(x, y, bw + 6, 16);
    const f = Math.max(0, me.hp) / S.HP_MAX;
    hx.fillStyle = f > 0.3 ? '#3ddc4a' : '#e8172a';
    hx.fillRect(x + 3, y + 3, bw * f, 10);
    hx.textAlign = 'left'; hx.font = 'bold 10px ' + FONT;
    hx.fillStyle = '#141416';
    hx.fillText(Math.max(0, Math.ceil(me.hp)) + '', x + 6, y + 12);
    let line = 'KO ' + (me.kills || 0);
    if (me.lives > 0) line = '\u25A0'.repeat(me.lives) + '\u25A1'.repeat(Math.max(0, S.LIVES_VS - me.lives)) + '   ' + line;
    hx.font = 'bold 11px ' + FONT;
    shadowText(line, x + 1, y + 30);
  }

  /* who knocked out whom, top right, fading */
  hx.textAlign = 'right';
  hx.font = 'bold 11px ' + FONT;
  let fy = 22 + safeTop;
  for (let i = 0; i < feedList.length; i++) {
    const e = feedList[i];
    e.t -= dt;
    hx.globalAlpha = Math.max(0, Math.min(1, e.t));
    /* parts are [text, colour] pairs, written right to left */
    let x = W - 14;
    for (let k = e.parts.length - 1; k >= 0; k--) {
      const [t, col] = e.parts[k];
      shadowText(t, x, fy, col);
      x -= hx.measureText(t).width + 4;
    }
    fy += 16;
  }
  hx.globalAlpha = 1;
  while (feedList.length && feedList[0].t <= 0) feedList.shift();

  /* the big words in the middle: knocked out, round over, who won */
  hx.textAlign = 'center';
  if (bannerT > 0) {
    bannerT -= dt;
    hx.globalAlpha = Math.min(1, bannerT * 2);
    hx.font = 'bold 22px ' + FONT;
    shadowText(bannerText, W / 2, H * 0.3);
    if (bannerSub) { hx.font = 'bold 12px ' + FONT; shadowText(bannerSub, W / 2, H * 0.3 + 22, '#45454a'); }
    hx.globalAlpha = 1;
  }
  if (o.status) {
    hx.font = 'bold 16px ' + FONT;
    shadowText(o.status, W / 2, H * 0.42);
    if (o.statusSub) { hx.font = 'bold 11px ' + FONT; shadowText(o.statusSub, W / 2, H * 0.42 + 20, '#45454a'); }
  }

  if (hintT > 0) {
    hintT -= dt;
    hx.globalAlpha = Math.min(1, hintT);
    /* above the hotbar; on a narrow phone above the buttons instead, and
       shrunk to fit */
    let size = 12;
    hx.font = 'bold 12px ' + FONT;
    const tw = hx.measureText(hint).width;
    if (tw > W - 24) { size = Math.max(8, Math.floor(12 * (W - 24) / tw)); hx.font = 'bold ' + size + 'px ' + FONT; }
    hx.fillStyle = 'rgba(20,20,22,.6)';
    hx.fillText(hint, W / 2, W < 600 ? H - 240 : H - 86);
    hx.globalAlpha = 1;
  }
  if (o.label) {
    hx.textAlign = 'left';
    hx.font = 'bold 14px ' + FONT;
    hx.fillStyle = '#141416';
    hx.fillText(o.label, 16, 26);
  }
}

return {
  init, resize, setWorld, frame, look, basis, aim, setHint, cam, stats,
  burst, ring, feed, marker, hurt, banner,
  get width() { return W; }, get height() { return H; }
};
});
