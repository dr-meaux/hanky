/* HANKY 3D — authoritative game server.
   Serves the static game on the same port it accepts websockets on, so
   `npm start` and http://localhost:8080 is the whole setup. */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const Sim = require('../game/sim.js');

const PORT = process.env.PORT || 8080;
const ROOT = path.resolve(__dirname, '..');

const TICK_MS = 1000 / 60;
const SNAP_EVERY = 3;                 /* → 20 snapshots a second */
const MAX_PLAYERS = Sim.COLORS.length;
const MAX_ROOMS = 64;
const IDLE_ROOM_MS = 5 * 60 * 1000;
/* How far, in blocks, a player's position here may be behind where that
   player saw themselves when they dug or built: they predict ahead of us by
   about half a round trip. */
const SLACK = 2;

/* ---------------- static files ---------------- */

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.ico': 'image/x-icon', '.md': 'text/markdown; charset=utf-8',
  '.mp3': 'audio/mpeg'
};

const server = http.createServer((req, res) => {
  let rel;
  try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); }
  catch (e) { res.writeHead(400); return res.end('bad request'); }
  if (rel === '/' || rel === '') rel = '/index.html';
  if (rel === '/health') { res.writeHead(200, { 'content-type': 'text/plain' }); return res.end('ok'); }

  const file = path.join(ROOT, path.normalize(rel).replace(/^(\.\.[/\\])+/, ''));
  if (!file.startsWith(ROOT) || file.includes('node_modules')) { res.writeHead(403); return res.end('nope'); }

  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('not found'); }
    const head = {
      'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'cache-control': 'no-cache',
      'accept-ranges': 'bytes'
    };
    /* a piece of the file (the theme song is streamed so, and Safari plays
       no audio from a server that cannot): bytes=a-b, a-, or -n */
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (m && (m[1] || m[2])) {
      const size = data.length;
      const a = m[1] ? +m[1] : Math.max(0, size - +m[2]);
      const b = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
      if (a > b || a >= size) {
        res.writeHead(416, { 'content-range': 'bytes */' + size });
        return res.end();
      }
      head['content-range'] = 'bytes ' + a + '-' + b + '/' + size;
      head['content-length'] = b - a + 1;
      res.writeHead(206, head);
      return res.end(data.subarray(a, b + 1));
    }
    head['content-length'] = data.length;
    res.writeHead(200, head);
    res.end(data);
  });
});

/* ---------------- rooms ---------------- */

const rooms = new Map();
let nextId = 1;

function roomOf(code) {
  code = String(code || 'MAIN').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'MAIN';
  let r = rooms.get(code);
  if (!r) {
    if (rooms.size >= MAX_ROOMS) return null;
    r = { code, players: [], mode: 'coop', state: 'lobby', world: null, timer: null, tick: 0, touched: Date.now() };
    rooms.set(code, r);
  }
  r.touched = Date.now();
  return r;
}

function freeColor(room, want) {
  const taken = new Set(room.players.map(p => p.color));
  if (want && !taken.has(want) && Sim.COLORS.some(c => c.id === want)) return want;
  const open = Sim.COLORS.find(c => !taken.has(c.id));
  return open ? open.id : Sim.COLORS[0].id;
}

function send(p, msg) { if (p.ws.readyState === 1) p.ws.send(JSON.stringify(msg)); }

/* The arena goes out once, as a binary frame — a type byte, then the
   packed blocks — and the JSON `begin` right behind it on the same socket,
   so it always lands second. Packed fresh each time, so a latecomer gets
   the ground as it is now, dug holes and all. */
function sendBegin(room, to) {
  const w = room.world;
  const packed = Sim.packWorld(w);
  const frame = new Uint8Array(packed.length + 1);
  frame[0] = 1; frame.set(packed, 1);
  const begin = JSON.stringify({
    t: 'begin', mode: w.mode,
    players: w.players.map(q => ({ id: q.id, name: q.name, color: q.color }))
  });
  for (const p of to) {
    if (p.ws.readyState !== 1) continue;
    p.ws.send(frame);
    p.ws.send(begin);
  }
}

/* In a co-op run or a free-roam arena anyone who readies up walks straight
   in — to a run, next to the team. A versus round is closed once it
   starts: you wait for the next one. */
function dropIn(room, p) {
  if (room.mode === 'vs') {
    send(p, { t: 'wait', msg: 'A versus round is on. Stay ready and you are in the next one.' });
    return;
  }
  p.playing = true;
  Sim.addPlayer(room.world, { id: p.id, name: p.name, color: p.color });
  sendBegin(room, [p]);
  pushRoster(room);
}
function broadcast(room, msg) { const s = JSON.stringify(msg); for (const p of room.players) if (p.ws.readyState === 1) p.ws.send(s); }

function lobbyMsg(room) {
  return {
    t: 'lobby', room: room.code, mode: room.mode, state: room.state,
    players: room.players.map(p => ({ id: p.id, name: p.name, color: p.color, ready: p.ready, host: p.host, playing: p.playing }))
  };
}
function pushLobby(room) { broadcast(room, lobbyMsg(room)); }

/* who is in the fight right now — names and colors for the renderer */
function pushRoster(room) {
  if (!room.world) return;
  broadcast(room, { t: 'roster', players: room.world.players.map(p => ({ id: p.id, name: p.name, color: p.color })) });
}

/* a whole number in a range, or null — nothing from a socket is trusted */
function int(v, lo, hi) { return Number.isInteger(v) && v >= lo && v <= hi ? v : null; }
function cell(c) {
  if (!Array.isArray(c) || c.length !== 3) return null;
  const x = int(c[0], 0, Sim.SX - 1), y = int(c[1], 0, Sim.SY - 1), z = int(c[2], 0, Sim.SZ - 1);
  return x === null || y === null || z === null ? null : [x, y, z];
}
/* Tell one player what is really in some blocks, after turning down a dig
   or a build they had already shown on their own screen. */
function fix(p, w, cells) {
  if (cells.length) send(p, { t: 'fx', c: cells.map(c => [c[0], c[1], c[2], Sim.voxAt(w, c[0], c[1], c[2])]) });
}
function noteSeq(sp, s) { if (Number.isInteger(s) && s > sp.seq) sp.seq = s; }

function cleanName(s) {
  /* control characters out, everything printable stays */
  return String(s == null ? '' : s).replace(/[\u0000-\u001F\u007F-\u009F]/g, '').trim().slice(0, 12) || 'BLOCK';
}

/* ---------------- match flow ---------------- */

function startMatch(room, by) {
  if (room.state === 'playing') return;
  const roster = room.players.filter(p => p.ready || p.host);
  if (!roster.length) return;
  if (room.mode === 'vs' && roster.length < 2)
    return send(by, { t: 'err', msg: 'Versus needs two blocks. Get someone to ready up, or pick CO-OP or FREE.' });
  const w = Sim.createWorld({ mode: room.mode });
  w.started = roster.length;
  room.world = w;
  room.state = 'playing';
  room.tick = 0;
  room.acc = 0;
  room.overAt = 0;
  for (const p of room.players) {
    p.playing = roster.includes(p);
    if (p.playing) Sim.addPlayer(w, { id: p.id, name: p.name, color: p.color });
  }
  sendBegin(room, roster);
  pushLobby(room);
  room.last = Date.now();
  room.timer = setInterval(() => tick(room), TICK_MS);
}

function endMatch(room, result) {
  if (room.timer) { clearInterval(room.timer); room.timer = null; }
  room.state = 'lobby';
  room.world = null;
  /* whoever played readies up again; whoever sat this one out waiting stays ready */
  for (const p of room.players) { if (p.playing) p.ready = false; p.playing = false; }
  broadcast(room, result ? { t: 'end', result } : { t: 'end' });
  pushLobby(room);
}

/* the round is decided: a few seconds to see the last knockout land, then
   everyone back to the lobby with the standings */
const OVER_MS = 3500;

function tick(room) {
  const w = room.world;
  if (!w) return;
  const now = Date.now();
  let dt = (now - room.last) / 1000;
  room.last = now;
  dt = Math.min(dt, 0.1);

  /* fixed steps keep physics identical no matter how the timer drifts */
  room.acc = (room.acc || 0) + dt;
  let guard = 8;
  while (room.acc >= Sim.TICK && guard-- > 0) { Sim.step(w, Sim.TICK); room.acc -= Sim.TICK; }
  if (guard <= 0) room.acc = 0;

  /* blocks that changed since the last snapshot ride along with it, once */
  /* and what happened — hits, knockouts, slams — likewise, once */
  if (++room.tick % SNAP_EVERY === 0) {
    broadcast(room, { t: 's', d: Sim.encode(w) });
    w.edits.length = 0;
    w.fx.length = 0;
  }
  room.touched = now;
  if (w.over) {
    if (!room.overAt) room.overAt = now;
    else if (now - room.overAt >= OVER_MS) endMatch(room, w.result);
  }
}

function dropRoom(room) {
  if (room.timer) { clearInterval(room.timer); room.timer = null; }
  rooms.delete(room.code);
}

/* ---------------- sockets ---------------- */

const wss = new WebSocketServer({ server, maxPayload: 8 * 1024 });

wss.on('connection', ws => {
  const p = { ws, id: nextId++, name: 'BLOCK', color: 'red', ready: false, host: false, playing: false, room: null };
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });

  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (!m || typeof m.t !== 'string') return;

    if (m.t === 'join') {
      if (p.room) return;
      const room = roomOf(m.room);
      if (!room) return send(p, { t: 'err', msg: 'Too many rooms right now' });
      if (room.players.length >= MAX_PLAYERS) return send(p, { t: 'err', msg: 'That lobby is full (' + MAX_PLAYERS + ' players)', fatal: true });
      p.name = cleanName(m.name);
      p.color = freeColor(room, m.color);
      p.host = room.players.length === 0;
      p.room = room;
      room.players.push(p);
      send(p, { t: 'welcome', id: p.id, room: room.code, colors: Sim.COLORS, max: MAX_PLAYERS });
      /* latecomers drop straight into an open arena (a versus round waits) */
      if (room.state === 'playing' && room.world && room.mode !== 'vs') dropIn(room, p);
      pushLobby(room);
      return;
    }

    const room = p.room;
    if (!room) return;
    room.touched = Date.now();

    switch (m.t) {
      case 'i': {
        const w = room.world; if (!w) return;
        const sp = Sim.getPlayer(w, p.id); if (!sp) return;
        /* a move is a direction on the ground, never longer than one */
        sp.in.mx = Math.max(-1, Math.min(1, Number(m.x) || 0));
        sp.in.mz = Math.max(-1, Math.min(1, Number(m.z) || 0));
        sp.in.jump = !!(m.f & 1);
        sp.in.fire = !!(m.f & 2);
        if (m.e & 1) sp.pj = true;
        if (m.e & 2) sp.pf = true;
        if (m.e & 4) sp.ps = true;
        /* where you aim, as a direction: any length, the sim makes it one */
        if (Array.isArray(m.a) && m.a.length === 3) {
          const a = m.a.map(v => Number(v));
          if (a.every(v => Number.isFinite(v) && Math.abs(v) <= 1e4)) { sp.in.ax = a[0]; sp.in.ay = a[1]; sp.in.az = a[2]; }
        }
        return;
      }
      case 'd': {                                  /* dig one block */
        const w = room.world; if (!w) return;
        const sp = Sim.getPlayer(w, p.id); if (!sp) return;
        const c = cell([m.x, m.y, m.z]);
        noteSeq(sp, m.s);
        if (!c) return;
        if (!Sim.dig(w, sp, c[0], c[1], c[2], { now: w.time, slack: SLACK })) fix(p, w, [c]);
        return;
      }
      case 'b': {                                  /* build a piece, or a block */
        const w = room.world; if (!w) return;
        const sp = Sim.getPlayer(w, p.id); if (!sp) return;
        noteSeq(sp, m.s);
        const k = int(m.k, 0, Sim.PIECES.length - 1), r = int(m.r, 0, 3);
        const a = cell([m.x, m.y, m.z]);
        if (!Array.isArray(m.c) || m.c.length > 9) return;
        const claim = m.c.map(cell).filter(Boolean);
        if (k === null || r === null || !a) return fix(p, w, claim);
        fix(p, w, Sim.build(w, sp, k, a[0], a[1], a[2], r, claim, w.players, { now: w.time, slack: SLACK }));
        return;
      }
      case 'color': {
        if (room.state === 'playing' && p.playing) return;
        const want = String(m.color || '');
        if (!Sim.COLORS.some(c => c.id === want)) return;
        if (room.players.some(o => o !== p && o.color === want)) return;
        p.color = want; pushLobby(room); return;
      }
      case 'name': { p.name = cleanName(m.name); pushLobby(room); return; }
      case 'ready': {
        p.ready = !!m.v;
        /* readying up while the arena is open walks you straight in */
        if (p.ready && !p.playing && room.state === 'playing' && room.world) dropIn(room, p);
        pushLobby(room); return;
      }
      case 'start': { if (p.host) startMatch(room, p); return; }
      case 'mode': {
        if (!p.host || room.state === 'playing') return;
        if (m.v !== 'coop' && m.v !== 'free' && m.v !== 'vs') return;
        room.mode = m.v; pushLobby(room); return;
      }
      case 'leave': {
        if (room.world) Sim.removePlayer(room.world, p.id);
        p.playing = false; p.ready = false;
        /* the last one to walk out ends the round */
        if (room.state === 'playing' && room.world && room.world.players.length === 0) endMatch(room);
        else pushLobby(room);
        return;
      }
      case 'p': return send(p, { t: 'pong', ts: m.ts });
    }
  });

  ws.on('close', () => {
    const room = p.room;
    if (!room) return;
    room.players = room.players.filter(o => o !== p);
    if (room.world) Sim.removePlayer(room.world, p.id);
    if (p.host && room.players.length) { room.players[0].host = true; }
    if (!room.players.length) return dropRoom(room);
    /* nobody left in the fight → wrap the round up */
    if (room.state === 'playing' && room.world && room.world.players.length === 0) endMatch(room);
    else pushLobby(room);
  });
});

/* drop dead sockets and idle empty rooms */
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) { ws.terminate(); continue; }
    ws.isAlive = false;
    ws.ping();
  }
  const now = Date.now();
  for (const room of [...rooms.values()])
    if (!room.players.length && now - room.touched > IDLE_ROOM_MS) dropRoom(room);
}, 30000);

server.listen(PORT, () => {
  console.log('HANKY server on http://localhost:' + PORT);
});
