/* HANKY 3D — websocket client. JSON over a plain WebSocket for everything
   small; the world itself arrives once as a binary frame, because a
   million and a half blocks is no job for text. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Net = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

let ws = null, handlers = {}, myId = null, ping = 0, lastPing = 0;

function on(type, fn) { (handlers[type] || (handlers[type] = [])).push(fn); return Net; }
function emit(type, data) { for (const fn of (handlers[type] || [])) fn(data); }

/* localStorage throws in some privacy modes — never let it break the game */
function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

/* Where the server lives: ?server=… wins, then a remembered address, then
   this page's own origin when it is not a static host like GitHub Pages. */
function defaultUrl() {
  const q = new URLSearchParams(location.search).get('server');
  if (q) return normalize(q);
  const saved = get('bb.server');
  if (saved) return saved;
  if (location.protocol.startsWith('http') && !/github\.io$/i.test(location.hostname))
    return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host;
  return '';
}
function normalize(u) {
  u = (u || '').trim().replace(/\/+$/, '');
  if (!u) return '';
  if (/^wss?:\/\//i.test(u)) return u;
  if (/^https:\/\//i.test(u)) return 'wss://' + u.slice(8);
  if (/^http:\/\//i.test(u)) return 'ws://' + u.slice(7);
  return (location.protocol === 'https:' ? 'wss://' : 'ws://') + u;
}

function connect(url, join) {
  disconnect();
  url = normalize(url);
  if (!url) { emit('error', 'No server address'); return; }
  set('bb.server', url);
  try { ws = new WebSocket(url); }
  catch (err) { emit('error', 'Bad server address'); return; }
  ws.binaryType = 'arraybuffer';

  ws.onopen = () => { send({ t: 'join', name: join.name, room: join.room, color: join.color }); emit('open'); };
  ws.onmessage = ev => {
    /* a binary frame is a type byte and a payload; type 1 is the world */
    if (ev.data instanceof ArrayBuffer) {
      const b = new Uint8Array(ev.data);
      if (b[0] === 1) emit('world', b.subarray(1));
      return;
    }
    let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
    if (m.t === 'welcome') myId = m.id;
    if (m.t === 'pong') { ping = Math.round(performance.now() - m.ts); return; }
    emit(m.t, m);
  };
  ws.onclose = () => { ws = null; emit('close'); };
  ws.onerror = () => emit('error', 'Could not reach the server');
}
function disconnect() { if (ws) { ws.onclose = null; try { ws.close(); } catch (e) {} ws = null; } }
function connected() { return !!ws && ws.readyState === 1; }
function send(o) { if (connected()) ws.send(JSON.stringify(o)); }

/* The move goes out already turned into the world's own axes, and the aim
   as a direction from your visor to whatever the crosshair is on — the
   camera is yours alone, so the server never needs to know where it is.
   Held buttons and fresh presses go as two small bitfields:
   1 jump, 2 fire, and (presses only) 4 slam. */
function sendInput(move, held, edges, aim) {
  if (!connected()) return;
  send({
    t: 'i',
    x: Math.round(move.x * 100) / 100,
    z: Math.round(move.z * 100) / 100,
    a: aim ? [Math.round(aim[0] * 1000), Math.round(aim[1] * 1000), Math.round(aim[2] * 1000)] : undefined,
    f: (held.jump ? 1 : 0) | (held.fire ? 2 : 0),
    e: (edges.jump ? 1 : 0) | (edges.fire ? 2 : 0) | (edges.slam ? 4 : 0)
  });
  const now = performance.now();
  if (now - lastPing > 2000) { lastPing = now; send({ t: 'p', ts: now }); }
}

/* between rounds nothing else is sent — keep the socket warm so proxies
   (Render's included) do not drop an idle lobby */
function heartbeat() {
  if (!connected()) return;
  const now = performance.now();
  if (now - lastPing > 15000) { lastPing = now; send({ t: 'p', ts: now }); }
}

const Net = {
  on, connect, disconnect, connected, send, sendInput, heartbeat, defaultUrl, normalize,
  store: { get, set },
  get id() { return myId; },
  get ping() { return ping; }
};
return Net;
});
