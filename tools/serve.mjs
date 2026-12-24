// Serves the web game, and runs a village: a relay that lets the browser and the Godot game meet.
//   node tools/serve.mjs [port]        PORT and HOST also work, for running it on a server
// The relay only passes messages on. It keeps nothing, and it never looks inside a message.
import http from 'node:http';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../web', import.meta.url)), PORT = Number(process.argv[2] || process.env.PORT) || 5192, HOST = process.env.HOST || '127.0.0.1';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.md': 'text/plain' };
const MAX_MESSAGE = 64 * 1024, MAX_PEOPLE = 60, PER_SECOND = 60;

const server = http.createServer(async (req, res) => {
  const send = (code, type, body) => res.writeHead(code, { 'content-type': type + (/^(text|application)/.test(type) ? '; charset=utf-8' : ''), 'access-control-allow-origin': '*', 'cache-control': 'no-store' }).end(body);
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (path.endsWith('/')) path += 'index.html';
    const file = normalize(join(ROOT, path)); if (!file.startsWith(ROOT.endsWith(sep) ? ROOT : ROOT + sep)) return send(403, 'text/plain', 'No');
    send(200, TYPES[extname(file)] || 'application/octet-stream', await readFile(file));
  } catch (e) { send(e.code === 'ENOENT' || e.code === 'EISDIR' ? 404 : 500, 'text/plain', 'Not found'); }
});

// ---------- the village
const people = new Map(); let next = 1;
const frame = text => { const b = Buffer.from(text), n = b.length, h = n < 126 ? Buffer.from([129, n]) : n < 65536 ? Buffer.from([129, 126, n >> 8, n & 255]) : (() => { const q = Buffer.alloc(10); q[0] = 129; q[1] = 127; q.writeUInt32BE(n, 6); return q; })(); return Buffer.concat([h, b]); };
const tell = (p, m) => { if (!p.sock.destroyed && p.sock.writableLength < 1e6) p.sock.write(typeof m === 'string' ? frame(m) : frame(JSON.stringify(m))); };
const others = (p, m) => { const f = JSON.stringify(m); for (const q of people.values()) if (q !== p && q.card) tell(q, f); };

function hear(p, m) {
  const now = Date.now(); if (now - p.tick > 1000) { p.tick = now; p.count = 0; } if (++p.count > PER_SECOND) return;
  if (m.t === 'hello') { const first = !p.card; p.card = { name: String(m.name ?? '').slice(0, 24), color: String(m.color ?? '').slice(0, 7), state: m.state ?? {} }; if (first) for (const q of people.values()) if (q !== p && q.card) tell(p, { t: 'peer', id: q.id, ...q.card }); others(p, { t: 'peer', id: p.id, ...p.card }); }
  else if (!p.card) return;
  else if (m.t === 'state') { p.card.state = m.state ?? {}; others(p, { t: 'peer', id: p.id, ...p.card }); }
  else if (m.t === 'to') { const f = { t: 'from', id: p.id, data: m.data }; if (m.id === undefined || m.id === null) others(p, f); else { const q = people.get(m.id); if (q) tell(q, f); } }
}
server.on('upgrade', (req, sock) => {
  const key = req.headers['sec-websocket-key']; if (!key || !req.url.startsWith('/village') || people.size >= MAX_PEOPLE) return sock.destroy();
  sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')}\r\n\r\n`); sock.setNoDelay(true);
  const p = { id: next++, sock, tick: 0, count: 0 }; people.set(p.id, p); let buf = Buffer.alloc(0), parts = [], alive = true;
  const bye = () => { if (!people.delete(p.id)) return; clearInterval(beat); if (p.card) others(p, { t: 'gone', id: p.id }); sock.destroy(); };
  const beat = setInterval(() => { if (!alive) return bye(); alive = false; sock.write(Buffer.from([137, 0])); }, 20000);
  sock.on('error', bye); sock.on('close', bye); sock.on('end', bye);
  sock.on('data', d => {
    alive = true; buf = Buffer.concat([buf, d]);
    while (buf.length >= 2) {
      const fin = buf[0] & 128, op = buf[0] & 15, masked = buf[1] & 128; let n = buf[1] & 127, at = 2; if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); at = 4; } else if (n === 127) { if (buf.length < 10) return; n = Number(buf.readBigUInt64BE(2)); at = 10; }
      if (!masked || n > MAX_MESSAGE) return bye(); if (buf.length < at + 4 + n) return;
      const mask = buf.subarray(at, at + 4), body = Buffer.from(buf.subarray(at + 4, at + 4 + n)); for (let i = 0; i < n; i++) body[i] ^= mask[i & 3]; buf = buf.subarray(at + 4 + n);
      if (op === 8) return bye(); if (op === 9) { sock.write(Buffer.concat([Buffer.from([138, Math.min(125, n)]), body.subarray(0, 125)])); continue; } if (op === 10) continue;
      parts.push(body); if (parts.reduce((a, b) => a + b.length, 0) > MAX_MESSAGE) return bye(); if (!fin) continue;
      let m; try { m = JSON.parse(Buffer.concat(parts).toString()); } catch { m = null; } parts = []; if (m && typeof m === 'object') hear(p, m);
    }
  });
});
server.listen(PORT, HOST, () => console.log(`Lampfolk is running at http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}/  (village at ws://${HOST}:${PORT}/village)`));
