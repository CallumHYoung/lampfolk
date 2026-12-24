// One place at a time: its walls, its furniture, and everyone in it. Knows how to walk, sit, move furniture and draw.
// It knows nothing about money or other computers: `X.on.*` tells main.js what happened.
import { Mesh, TAU, rng } from './mesh.js';
import { K, RMAT, paperPalette } from './palette.js';
import { sin, cos, PI, abs, min, max, pow, hypot, floor, round, asRGB, mixN, mixV, dot3, smooth, ease, wrap, M4 } from './maths.js';
import { HAND, HELD, DYES, shadeHex } from './people.js';
import { POT_SPOTS, gardenBase, THINGS, EXTRAS, WISH_SPOTS } from './things.js';
import { DECOR, WET } from './decor.js';
import { WALLS, WALL_H, DOOR_W, HOUSE, windowOf, hangs, bauble, roomBase, porch, doorPanel, deckBase, posts, house, housePanel, houseLamp } from './shell.js';
import { Folk } from './folk.js';

const TEACUP = HELD.findIndex(h => h[0] === 'Teacup'), BOOK = HELD.findIndex(h => h[0] === 'Book'), SPEED = 2.35;
const BULB = ['persimmon', 'butter', 'rose', 'mint', 'honey', 'lilac', 'coral', 'butter'];
export const ID = { door: 86, crane: 87, letter: 88, mat: 89, houses: 100, folk: 130, pot: 90, flash: 91 };

export class Actor {
  constructor(E, look, id) { this.f = new Folk(E, look, id); this.look = look; Object.assign(this, { x: 0, y: 0, z: 0, yaw: 0, sit: 0, on: null, arc: null, path: null, goal: null, act: '', left: 0, spin: 0, hello: 0, seen: 0 }); }
  wear(look) { this.look = look; this.dress(); }
  dress() { const h = this.act === 'tea' ? TEACUP : this.act === 'read' ? BOOK : null; this.f.wear(h === null ? this.look : { ...this.look, held: h }); }
  // a: wave, bow, jump, heart are quick; dance, tea, read, koto, drum last until something else happens
  do(a) { const was = this.act; if (a === 'jump') { this.f.vh = 3.4; return; } if (a === 'wave') { this.hello = 1.7; return; } if (a === 'bow') { this.bowing = 1.3; return; } if (a === 'reach') { this.reaching = .7; return; } this.act = a; this.left = a === 'tea' ? 45 : a === 'read' ? 60 : a === 'drum' ? 1.2 : a === 'koto' ? 4 : 1e9; if ((was === 'tea' || was === 'read' || a === 'tea' || a === 'read') && was !== a) this.dress(); }
  head() { return [this.x, this.y + this.f.hop + (this.f.lie > .5 ? .55 : this.f.g.high * (this.sit > .5 ? .82 : 1)), this.z]; }
}

export class World {
  constructor(X) {
    this.X = X; this.E = X.E; this.calm = X.calm; this.game = X.game; this.cam = X.cam; this.on = X.on; this.mesh = {}; this.things = []; this.people = []; this.me = null; this.n = 7; this.quarter = 0; this.up4 = [1, 1, 0, 0]; this.zoom = 1; this.clock = 3; this.editing = false; this.sel = null; this.drag = null; this.dooropen = 0; this.houses = []; this.fx = []; this.room = null; this.hint = null; this.flower = null; this.flashes = []; this.bloom = 0;
  }
  // ---------- shapes, made the first time they are needed
  shape(key, fn, look = { round: 1.3, fat: 1, bulge: .07 }) { if (!this.mesh[key]) { const b = new Mesh(look, RMAT); fn(b); this.mesh[key] = this.E.upload(b); } return this.mesh[key]; }
  piece(k) { return this.shape(k, THINGS[k].make, HAND); }

  // ---------- going somewhere
  enter(room, from) {
    for (const a of [...this.people]) if (a !== this.me) this.drop(a); this.people = this.me ? [this.me] : []; this.room = room; this.n = room.size; this.quarter = room.deck ? 0 : this.quarter; this.cam.yaw = PI / 4 + this.quarter * PI / 2; this.sel = this.drag = null; this.editing = false; this.fx = []; this.crane = null; this.letter = null; this.exit = {}; this.flower = null; this.focus = null; this.flashes = []; this.quiet = 0;
    this.things = []; (room.things || []).forEach((t, i) => this.fold(this.make(...t), i * .05)); this.setHouses(room.houses || []); this.dooropen = 0; this.song = null;
    if (this.me) { const a = this.me, A = this.arrival(from), [x, z] = A, w = Math.random() * 6.3, r = .2 + Math.random() * .8, p = [A[2] + cos(w) * r, A[3] + sin(w) * r * .6], [tx, tz] = this.blocked(...p) || !this.clear([A[2], A[3]], p) ? [A[2], A[3]] : p; const inside = [this.n / 2, .5], beside = String(this.room.id).startsWith('home:') && [...this.room.mine ? [] : [[.9, .95], [1.5, 1.9]], [-1.7, 1.7], [-1.2, 2.3], [.9, 2.5]].map(([a, b]) => [this.n / 2 + a + Math.random() * .4, b + Math.random() * .25]).find(q => !this.blocked(...q) && this.clear(inside, q)); // you stop to one side, so you are not standing in front of the flower or the letter
      Object.assign(a, { x, z, y: 0, sit: 0, on: null, arc: null, goal: null, path: beside ? [inside, beside] : [[tx, tz]] }); a.yaw = Math.atan2(tx - x, tz - z); if (a.act) a.do(''); a.f.fold(.25); }
  }
  // everyone comes in at a slightly different spot, so nobody lands inside anybody
  arrival(from) { const n = this.n; if (this.room.doors) { const i = this.houses.findIndex(h => h && h.id === from); if (i >= 0) { const [x, z, nx, nz] = this.houseAt(i); return [x - nx * .4, z - nz * .4, x + nx * .9, z + nz * .9]; } const g = from === 'garden' && this.things.find(t => t.info.use === 'way'); if (g) return [g.tx, g.tz, g.tx + sin(g.yaw) * 1.25, g.tz + cos(g.yaw) * 1.25]; return [n - .5, 7.2 / 9 * n, n - 2.0, 7.2 / 9 * n]; } return [n / 2, -.62, n / 2, 1.25]; }
  setHouses(list) { this.houses = list.map((h, i) => h && { ...h, open: this.houses[i]?.open || 0, lit: this.houses[i]?.lit ?? (h.on ? 1 : 0) }); }
  houseAt(i) { const per = this.room.exit ? 1 : 4, c = ((i % per) + .5) * this.n / per; return i < per ? [c, 0, 0, 1] : [0, c, 1, 0]; } // place, and which way it faces

  // ---------- furniture
  make(kind, x, z, q = 0, dye = '', pat = 0, off = 0, grow = 5, wet = '') { let id = 6; while (this.things.some(t => t.id === id)) id++; const t = { kind, id, d: THINGS[kind], info: this.game.things[kind], x, z, tx: x, tz: z, q, yaw: q * PI / 2, y: 0, vy: 0, lx: 0, lz: 0, open: 1, vo: 0, wait: 0, lit: 1, dye, pat, off: !!off, grow, wet, size: this.tall(kind, grow), swing: THINGS[kind].tips ? THINGS[kind].sway * (id % 2 ? 1 : -1) : 0, vs: 0, up: 0 }; this.things.push(t); return t; }
  tall(kind, grow) { return this.game.things[kind].use === 'water' ? .66 + .068 * grow : 1; }
  fold(t, wait = 0) { if (this.calm) return; t.open = .05; t.vo = 0; t.wait = wait; t.lit = -wait - .35; }
  save() { return this.things.map(t => [t.kind, +t.tx.toFixed(2), +t.tz.toFixed(2), t.q, t.dye, t.pat, t.off ? 1 : 0, t.grow, t.wet]); }
  // a new list for the same room. Pieces that are still there keep their place, and whoever sits on them stays sitting
  relist(list) {
    const old = this.things; this.things = []; for (const l of list) { if (!THINGS[l[0]]) continue; const t = this.make(...l); let j = old.findIndex(o => o && o.kind === l[0] && abs(o.tx - l[1]) < .02 && abs(o.tz - l[2]) < .02); if (j < 0) j = old.findIndex(o => o && o.kind === l[0] && !list.some(m => m[0] === o.kind && abs(o.tx - m[1]) < .02 && abs(o.tz - m[2]) < .02));
      if (j >= 0) { const o = old[j]; old[j] = null; for (const a of this.people) { if (a.on?.t === o) a.on.t = t; if (a.goal?.t === o) a.goal.t = t; } if (this.sel === o) this.sel = t; for (const k of ['x', 'z', 'y', 'vy', 'yaw', 'open', 'vo', 'wait', 'lit', 'swing', 'vs', 'glow', 'size', 'id', 'up', 'game', 'card', 'cards', 'line']) if (o[k] !== undefined) t[k] = o[k]; if (this.song?.t === o) this.song.t = t; } else this.fold(t); }
    for (const a of this.people) { if (a.on && !this.things.includes(a.on.t)) this.hopOff(a); if (a.goal?.t && !this.things.includes(a.goal.t)) { a.goal = null; a.path = null; } } if (this.sel && !this.things.includes(this.sel)) this.sel = null; if (this.song && !this.things.includes(this.song.t)) this.song = null;
  }
  foot(t, q = t.q) { return abs(sin(q * PI / 2)) > .7 ? [t.d.size[1] / 2, t.d.size[0] / 2] : [t.d.size[0] / 2, t.d.size[1] / 2]; }
  keepIn(t, x, z, q = t.q) { const [a, b] = this.foot(t, q), s = v => round(v * 4) / 4; return [min(this.n - a - .04, max(a + .04, s(x))), min(this.n - b - .04, max(b + .04, s(z)))]; }
  free(t, x, z, q = t.q) {
    if (t.d.flat) return true; const [a, b] = this.foot(t, q); if (!this.room.deck && z - b < 1 && abs(x - this.n / 2) < a + .78) return false; // keep the doorway clear
    return this.things.every(p => { if (p === t || p.d.flat) return true; const c = this.foot(p); return abs(x - p.tx) > a + c[0] - .16 || abs(z - p.tz) > b + c[1] - .16; });
  }
  spot(kind) { const t = { d: THINGS[kind], q: 0 }, m = this.n / 2 + .6; let best = null; for (let q = 0; q < 2; q++) for (let i = 0; i < this.n * 4; i++) for (let j = 0; j < this.n * 4; j++) { const p = this.keepIn(t, i / 4, j / 4, q), s = hypot(p[0] - m, p[1] - m) + q * .3; if ((!best || s < best[3]) && this.free(t, p[0], p[1], q)) best = [...p, q, s]; } return best; }
  /** Where a moving piece is just now: turned about its own point. */
  part(t, p, M) {
    const q = [M, M4.move(...p.at)], h = p.how, c = this.calm ? 0 : this.clock, G = t.game;
    if (h === 'swing') q.push(M4.rx(t.swing)); else if (h === 'sway' || h === 'tip' || h === 'spin') q.push(M4.rz(t.swing)); else if (h === 'pendulum') q.push(M4.rz(sin(c * PI) * .11)); else if (h === 'hour' || h === 'minute') { const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60; q.push(M4.rz(-PI * 2 * (h === 'hour' ? (d.getHours() % 12 + m / 60) / 12 : m / 60))); }
    else if (h === 'card') { const k = min(1, t.card ?? 1), e = 1 - pow(1 - k, 3); q.push(M4.move(0, (1 - e) * .62, 0)); }
    else if (h === 'sumo') { const s = p.side ? 1 : -1, on = G && G.lost === undefined, f = G?.lost === p.side ? min(1, G.fall || 0) : 0, x = s * .115 + (G?.at || 0) * .024 - s * (G?.push?.[p.side] || 0) * .05 + s * f * .36; q.push(M4.move(x, -.36 * f * f + sin(f * PI) * .16, f * .05), M4.rz(-s * 1.45 * f + (on ? sin(c * 8 + p.side * 2) * .07 : 0) + (G && G.lost === 1 - p.side ? sin(c * 9) * .12 : 0))); }
    return M4.of(...q);
  }
  /** A point on whichever piece of it you sit on. */
  carried(t, p, M) { const q = (t.d.hangs || t.d.tips) && t.d.parts[0]; return M4.at(q ? M4.of(this.part(t, q, M), M4.move(-q.at[0], -q.at[1], -q.at[2])) : M, p); }
  model(t) { const c = cos(t.yaw), s = sin(t.yaw), k = t.open * t.size, w = pow(1 / max(.35, t.open), .35) * t.size, M = [c * w, 0, -s * w, 0, t.lx, k, t.lz, 0, s * w, 0, c * w, 0, t.x, t.y, t.z, 1]; return t.d.rocks ? M4.mul(M, M4.rx(t.swing)) : t.kind === 'chimes' ? M4.mul(M, M4.rx(t.swing * .3)) : M; }

  // ---------- walking
  get g() { return this.n * 4; }
  cell(x, z) { const G = this.g; return max(0, min(G - 1, floor(x * 4))) + G * max(0, min(G - 1, floor(z * 4))); }
  at(i) { return [(i % this.g + .5) / 4, (floor(i / this.g) + .5) / 4]; }
  blocked(x, z, pad = .17) { return this.things.some(t => { if (t.d.flat || this.drag?.t === t) return false; const [a, b] = this.foot(t); return abs(x - t.tx) < a + pad && abs(z - t.tz) < b + pad; }); }
  flood(from = [this.me.x, this.me.z]) { // every cell you could walk to from where you are
    const G = this.g, ok = new Uint8Array(G * G), no = Array.from(ok, (_, i) => this.blocked(...this.at(i))), q = [this.cell(...from)]; ok[q[0]] = 1;
    while (q.length) { const c = q.pop(), x = c % G, z = floor(c / G); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = c + i + j * G; if (x + i < 0 || x + i >= G || z + j < 0 || z + j >= G || ok[n] || no[n]) continue; ok[n] = 1; q.push(n); } } return ok;
  }
  nearest(x, z, ok, from = (a, b) => hypot(a - x, b - z)) { let b = null, s = 1e9; for (let i = 0; i < this.g * this.g; i++) { if (ok && !ok[i]) continue; const p = this.at(i), d = from(...p); if (d < s && !this.blocked(...p)) { s = d; b = p; } } return b || [this.n / 2, this.n / 2]; }
  clear(a, b) { const d = hypot(b[0] - a[0], b[1] - a[1]), k = Math.ceil(d / .12); for (let i = 1; i <= k; i++) { const t = i / k; if (this.blocked(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, .15)) return false; } return true; }
  route(from, to) {
    const G = this.g, no = Array.from({ length: G * G }, (_, i) => this.blocked(...this.at(i))), s = this.cell(...from), e = this.cell(...to), came = new Int16Array(G * G).fill(-1), cost = new Float32Array(G * G).fill(1e9), open = [s]; cost[s] = 0; no[s] = false; no[e] = this.blocked(...to); if (no[e]) return null;
    while (open.length) { let k = 0; for (let i = 1; i < open.length; i++) if (cost[open[i]] < cost[open[k]]) k = i; const c = open.splice(k, 1)[0]; if (c === e) { const P = []; for (let q = came[e]; q >= 0 && q !== s; q = came[q]) P.unshift(this.at(q)); P.push(to); return this.straighten(from, P); }
      const cx = c % G, cz = (c - cx) / G; for (let dz = -1; dz < 2; dz++) for (let dx = -1; dx < 2; dx++) { const nx = cx + dx, nz = cz + dz, n = nz * G + nx; if ((!dx && !dz) || nx < 0 || nz < 0 || nx >= G || nz >= G || no[n] || (dx && dz && (no[cz * G + nx] || no[nz * G + cx]))) continue; const w = cost[c] + hypot(dx, dz); if (w < cost[n] - 1e-4) { cost[n] = w; came[n] = c; open.push(n); } } } return null;
  }
  straighten(from, P) { const o = []; let a = from; while (P.length) { let k = P.length - 1; while (k > 0 && !this.clear(a, P[k])) k--; o.push(a = P[k]); P.splice(0, k + 1); } return o; }

  // ---------- seats
  seat(t, i) { const s = t.info.seats[i], M = this.model(t), p = this.carried(t, [s[0], s[1], s[2]], M), c = cos(t.q * PI / 2), q = sin(t.q * PI / 2), fx = s[4] ?? s[0], fz = s[5] ?? this.foot(t, 0)[1] + .30; return { x: p[0], y: p[1], z: p[2], yaw: t.yaw + (s[3] || 0), front: [t.tx + fx * c + fz * q, t.tz - fx * q + fz * c], lie: t.info.use === 'nap' ? 1 : 0 }; }
  taken(t, i, but) { return this.people.some(a => a !== but && (a.on?.t === t && a.on.i === i)); }
  inside(p) { return p[0] > .12 && p[1] > .12 && p[0] < this.n - .12 && p[1] < this.n - .12; }
  stand(t) { // where to stand to use something: in front if there is room, or the nearest side that has some
    const [a, b] = this.foot(t), f = [sin(t.q * PI / 2), cos(t.q * PI / 2)], C = [[f[0], f[1]], [f[1], -f[0]], [-f[1], f[0]], [-f[0], -f[1]]].map(([x, z], i) => [t.tx + x * (a + .32), t.tz + z * (b + .32), i]);
    const me = [this.me.x, this.me.z], F = this.flood(), len = r => { let d = 0, a = me; for (const q of r) { d += hypot(q[0] - a[0], q[1] - a[1]); a = q; } return d; };
    const ok = C.filter(p => this.inside(p) && !this.blocked(p[0], p[1], .14) && F[this.cell(p[0], p[1])]).map(p => ({ r: this.route(me, [p[0], p[1]]), i: p[2] })).filter(q => q.r); if (ok.length) { ok.sort((x, y) => len(x.r) + (x.i ? 1.6 : 0) - len(y.r) - (y.i ? 1.6 : 0)); return ok[0].r; }
    const edge = (x, z) => hypot(max(0, abs(x - t.tx) - a), max(0, abs(z - t.tz) - b)), p = this.nearest(t.tx, t.tz, F, edge); return edge(...p) < 1.3 ? this.route(me, p) : null; // no side is free, so lean over from the closest spot
  }
  hop(a, on) { a.arc = { t: 0, a: [a.x, a.y, a.z, a.yaw, a.sit], on }; a.path = a.goal = null; a.on = on; }
  hopOff(a, to) { const s = a.on && this.things.includes(a.on.t) ? this.seat(a.on.t, a.on.i).front : [a.x, a.z], p = to || (this.inside(s) && !this.blocked(...s) ? s : this.nearest(...s)); a.arc = { t: 0, a: [a.x, a.y, a.z, a.yaw, a.sit], to: p }; a.on = null; a.path = a.goal = null; }

  // ---------- what a tap makes you do. `then` runs when you get there
  over(to, again) { // furniture shuts you in, or shuts that spot off: hop over it at the narrowest place, then carry on
    const a = this.me, q = this.nearest(a.x, a.z, this.flood(to)); this.hopOff(a, q); a.arc.up = max(.4, min(1.3, hypot(q[0] - a.x, q[1] - a.z) * .55)); a.next = again; return true;
  }
  go(to, then, tried) {
    const a = this.me; if (a.arc && !a.on) { a.next = () => this.go(to, then, tried); return true; } if (a.act && a.act !== 'tea') a.do('');
    if (a.on) { const f = this.seat(a.on.t, a.on.i).front; this.hopOff(a); const p = this.inside(f) && !this.blocked(...f) ? f : a.arc.to; a.next = () => this.go(to, then); a.from = p; return true; }
    let p = to; const ok = this.flood(), shut = this.blocked(...to), far = q => hypot(q[0] - to[0], q[1] - to[1]); if (shut || !ok[this.cell(...to)]) { p = this.nearest(...to, ok); if (far(p) > (shut ? 1.1 : .45)) { const q = shut ? this.nearest(...to) : to; if (!tried && far(q) < 1.1 && this.inside(q)) return this.over(q, () => this.go(to, then, true)); if (then && far(p) > 1.1) return false; } } const r = this.route([a.x, a.z], p); if (!r) return false; a.path = r; a.goal = then ? { then } : null; this.hint = then ? null : { x: p[0], z: p[1], t: 1 }; return true;
  }
  goSit(t, i) { const a = this.me; if (a.on?.t === t && a.on.i === i) return true; const s = this.seat(t, i); let f = s.front; if (!this.inside(f) || this.blocked(...f)) { f = this.nearest(...f); } if (!a.on) { const F = this.flood(), g = F[this.cell(...f)] ? f : this.nearest(s.x, s.z, F); if (hypot(g[0] - s.x, g[1] - s.z) < 2.2) f = g; } if (hypot(f[0] - s.x, f[1] - s.z) > 2.2) return false; return this.go(f, () => { if (this.things.includes(t) && !this.taken(t, i, a)) { this.hop(a, { t, i }); this.on.sit(t, i); } }); }
  goUse(t, then, tried) { const a = this.me; if (a.on) { const p = this.seat(a.on.t, a.on.i).front; if (hypot(a.x - t.tx, a.z - t.tz) < 2.1 && a.on.t !== t) { then(); return true; } this.hopOff(a); a.next = () => this.goUse(t, then); return true; } if (a.arc) { a.next = () => this.goUse(t, then, tried); return true; }
    const face = () => { a.turn = Math.atan2(t.tx - a.x, t.tz - a.z); then(); }, [q, b] = this.foot(t); if (abs(a.x - t.tx) < q + .55 && abs(a.z - t.tz) < b + .55) { a.path = null; face(); return true; } const r = this.stand(t); if (!r) { const edge = (x, z) => hypot(max(0, abs(x - t.tx) - q), max(0, abs(z - t.tz) - b)), p = this.nearest(t.tx, t.tz, null, edge); return !tried && edge(...p) < 1.3 && this.over(p, () => this.goUse(t, then, true)); } if (a.act && a.act !== 'tea') a.do(''); a.path = r; a.goal = { t, then: face }; return true; }
  goDoor(i = -1) { // through the door, all the way, and only then does the place change
    if (this.room.doors || this.room.exit) { const [x, z, nx, nz] = this.houseAt(max(0, i)); return this.go([x + nx * .45, z + nz * .45], () => { this.me.path = [[x - nx * .42, z - nz * .42]]; this.me.goal = { then: () => this.on.door(max(0, i)) }; this.me.through = true; }); }
    return this.go([this.n / 2, .42], () => { this.me.path = [[this.n / 2, -.70]]; this.me.goal = { then: () => this.on.door(-1) }; this.me.through = true; });
  }
  stop() { const a = this.me; a.path = a.goal = a.next = null; a.through = false; }

  // ---------- one person, one moment
  live(a, dt) {
    const f = a.f, clock = this.clock; a.left -= dt; if (a.act && a.left < 0) { a.do(''); if (a === this.me) this.on.act(); }
    if (a.arc) {
      const A = a.arc; const up = A.up || .28; A.t = min(1, A.t + dt / (.42 + (up - .28) * .4)); const k = A.t * A.t * (3 - 2 * A.t), s = A.on && this.things.includes(A.on.t) ? this.seat(A.on.t, A.on.i) : null, to = s ? [s.x, s.y, s.z] : [...(A.to || [a.x, a.z])]; if (!s) to.splice(1, 0, 0); a.x = mixN(A.a[0], to[0], k); a.z = mixN(A.a[2], to[2], k); a.y = mixN(A.a[1], to[1], k) + sin(k * PI) * up; a.yaw = A.a[3] + (s ? wrap(s.yaw - A.a[3]) * k : 0); a.sit = mixN(A.a[4], s && !s.lie ? 1 : 0, k); f.lie = ease(f.lie, s?.lie || 0, dt * 9); f.walk = 0;
      if (A.t >= 1) { a.arc = null; f.vo = this.calm ? 0 : -2.2; if (s) { const t = A.on.t; t.vo = this.calm ? 0 : -1.6; if (t.d.rocks || t.d.hangs) t.vs += t.d.sway ? t.d.sway * 5 : 1.1; } else a.y = 0; const n = a.next; a.next = null; n?.(); }
    } else if (a.on) { const s = this.seat(a.on.t, a.on.i); a.x = s.x; a.y = s.y; a.z = s.z; a.yaw += wrap(s.yaw - a.yaw) * (1 - Math.exp(-10 * dt)); a.sit = s.lie ? 0 : 1; f.lie = ease(f.lie, s.lie, dt * 9); f.walk = ease(f.walk, 0, dt * 9); }
    else {
      f.lie = ease(f.lie, 0, dt * 9); a.sit = ease(a.sit, a.act === 'sit' ? 1 : 0, dt * 9); a.y = a.sit * .04; let vx = 0, vz = 0;
      if (a.steer) { [vx, vz] = a.steer; const nx = a.x + vx * SPEED * dt, nz = a.z + vz * SPEED * dt, out = (x, z) => !this.inside([x, z]) || (this.blocked(x, z, .12) && !this.blocked(a.x, a.z, .12)); const mx = !out(nx, a.z), mz = !out(mx ? nx : a.x, nz); if (mx) a.x = nx; if (mz) a.z = nz; if (!mx && !mz) vx = vz = 0; }
      else if (a.path?.length) { const p = a.path[0], d = hypot(p[0] - a.x, p[1] - a.z), v = (a.speed || SPEED) * dt; if (d <= v + .01) { a.x = p[0]; a.z = p[1]; a.path.shift(); if (!a.path.length) { const g = a.goal; a.path = a.goal = null; g?.then?.(); } } else { vx = (p[0] - a.x) / d; vz = (p[1] - a.z) / d; a.x += vx * v; a.z += vz * v; } }
      else if (a.goto) { const [x, z] = a.goto, d = hypot(x - a.x, z - a.z); if (d > 3.2) { a.x = x; a.z = z; if (!this.calm) f.fold(); } else if (d > .012) { const v = min(d, max(d * 7, SPEED * .8) * dt); if (d > .05) { vx = (x - a.x) / d; vz = (z - a.z) / d; } a.x += (x - a.x) / d * v; a.z += (z - a.z) / d * v; } }
      const going = hypot(vx, vz) > .1; if (going) { a.turn = null; a.yaw += wrap(Math.atan2(vx, vz) - a.yaw) * (1 - Math.exp(-12 * dt)); } else if (a.turn !== null && a.turn !== undefined) a.yaw += wrap(a.turn - a.yaw) * (1 - Math.exp(-9 * dt)); f.walk = ease(f.walk, going ? 1 : 0, dt * 10); f.pace = 12.5;
      if (going) { const k = floor(f.ph / PI); if (k !== a.foot) { a.foot = k; this.on.step(a); } }
    }
    a.hello = max(0, a.hello - dt); a.bowing = max(0, (a.bowing || 0) - dt); a.reaching = max(0, (a.reaching || 0) - dt);
    f.wave = ease(f.wave, a.hello > 0 ? 1 : 0, dt * 8); f.bow = ease(f.bow, a.bowing > .3 ? 1 : 0, dt * 9); f.reach = ease(f.reach, a.reaching > 0 || a.act === 'koto' || a.act === 'drum' ? 1 : 0, dt * 11); f.dance = ease(f.dance, a.act === 'dance' && !f.walk > .5 ? 1 : a.act === 'dance' ? 1 - f.walk : 0, dt * 7);
    { const t = a.on?.t, d = t?.d; f.lean = !d || f.lie > .5 ? 0 : d.rocks || d.hangs ? t.swing : d.tips ? t.swing * (a.on.i ? 1 : -1) : 0; } const near = this.people.reduce((b, o) => { if (o === a) return b; const d = hypot(o.x - a.x, o.z - a.z); return d < b[0] ? [d, o] : b; }, [2.6, null])[1], rel = near ? wrap(Math.atan2(near.x - a.x, near.z - a.z) - a.yaw) : 9;
    f.look = [ease(f.look[0], abs(rel) < 1.25 && !f.lie ? max(-.6, min(.6, rel * .7)) : sin(clock * .31 + f.o * 3) * .32 * (1 - f.walk), dt * 4), ease(f.look[1], a.act === 'read' ? .24 : a.act === 'koto' ? .2 : 0, dt * 5)];
    f.x = a.x; f.y = a.y; f.z = a.z; f.yaw = a.yaw; f.sit = a.sit; f.seat = 0; f.step(dt, clock + a.f.o, this.calm);
  }
  add(look, at, extra = {}) { const used = new Set(this.people.map(a => a.f.id)); let i = 0; while (used.has(ID.folk + i * 3)) i++; const a = new Actor(this.E, look, ID.folk + i * 3); Object.assign(a, { x: at[0], z: at[1], yaw: at[2] || 0 }, extra); this.people.push(a); if (extra.seat) { a.on = extra.seat; const s = this.seat(a.on.t, a.on.i); Object.assign(a, { x: s.x, y: s.y, z: s.z, yaw: s.yaw, sit: s.lie ? 0 : 1 }); a.f.lie = s.lie; } a.f.fold(extra.wait || 0); return a; }
  drop(a) { a.bubble?.remove(); a.f.drop(); const i = this.people.indexOf(a); if (i >= 0) this.people.splice(i, 1); }

  // ---------- one moment of the whole place
  step(dt) {
    const { calm, cam } = this; this.clock += dt; if (!this.spin) cam.yaw = ease(cam.yaw, PI / 4 + this.quarter * PI / 2, dt * 7);
    const F = [sin(cam.yaw), cos(cam.yaw)]; if (this.room.deck) this.up4.fill(0); else [F[0], F[1], -F[0], -F[1]].forEach((d, i) => this.up4[i] = ease(this.up4[i], d > .06 ? 1 : 0, dt * 9));
    for (const t of this.things) {
      const held = this.drag?.t === t && this.drag.moved, px = t.x, pz = t.z; t.x = ease(t.x, t.tx, dt * 16); t.z = ease(t.z, t.tz, dt * 16); const vx = (t.x - px) / dt, vz = (t.z - pz) / dt, c = v => held ? max(-.22, min(.22, -v * .045)) : 0; t.lx = ease(t.lx, c(vx), dt * 10); t.lz = ease(t.lz, c(vz), dt * 10); t.yaw = ease(t.yaw, t.q * PI / 2, dt * 12);
      if (held) { t.y = ease(t.y, .42, dt * 12); t.vy = 0; } else if (t.y > 0 || t.vy > 0) { t.vy -= 17 * dt; t.y += t.vy * dt; if (t.y <= 0) { t.y = 0; t.vy = 0; if (!calm) t.vo = -2.8; } }
      if (t.wait > 0) t.wait -= dt; else { t.vo += ((1 - t.open) * 190 - t.vo * 14) * dt; t.open += t.vo * dt; } if (calm) t.open = 1; t.lit = min(1, t.lit + dt * 1.7); t.glow = ease(t.glow ?? 1, t.off ? 0 : 1, dt * 10); t.size = ease(t.size, this.tall(t.kind, t.grow), dt * 3);
      this.moving(t, dt); if (!t.d.rocks && !t.d.hangs && t.kind !== 'chimes') continue; const amp = t.d.sway || .10, ride = t.kind !== 'chimes' && this.people.some(a => a.on?.t === t && !a.arc); if (ride && !calm && abs(t.swing) < amp) t.vs += Math.sign(t.vs || 1) * dt * 11 * amp; t.vs += (-t.swing * (t.kind === 'chimes' ? 90 : 7.5) - t.vs * (ride ? .35 : 1.4)) * dt; t.swing += t.vs * dt; if (calm) t.swing = t.vs = 0;
    }
    for (const a of [...this.people]) this.live(a, dt);
    const by = (x, z, r) => this.people.some(a => hypot(a.x - x, a.z - z) < r && (a.path || a.goto || a.steer || a.z < .2 || a.x < .2)); this.dooropen = ease(this.dooropen, !this.room.deck && by(this.n / 2, -.1, 1.15) ? 1 : 0, dt * 7);
    this.houses.forEach((h, i) => { if (!h) return; const [x, z, nx, nz] = this.houseAt(i); h.open = ease(h.open, by(x + nx * .1, z + nz * .1, .85) ? 1 : 0, dt * 8); h.lit = ease(h.lit, h.on ? 1 : 0, dt * 4); });
    if (this.hint) { this.hint.t -= dt * 1.6; if (this.hint.t <= 0) this.hint = null; } if (this.crane) { const c = this.crane; if (c.fly !== undefined) { c.fly += dt; if (c.fly > 1.5) this.crane = null; } else c.age = (c.age || 0) + dt; } if (this.letter?.go !== undefined) { this.letter.go += dt * 2.5; if (this.letter.go > 1) this.letter = null; }
    if (this.flower?.go !== undefined && this.flower.go < 1) this.flower.go = min(1, this.flower.go + dt * 1.6); this.flashes = this.flashes.filter(f => (f.k -= dt * 1.5) > 0);
    if (this.quiet > 0) this.quiet -= dt;
  }

  /** Things that move in their own way: seesaws, windmills, paper wrestlers, the flowers coming up. */
  moving(t, dt) {
    const d = t.d, { calm, clock } = this;
    if (d.tips) { const on = [0, 1].map(i => this.people.some(a => a.on?.t === t && a.on.i === i && !a.arc)), to = on[0] && on[1] ? (calm ? 0 : d.sway * (sin(clock * 2.5) > 0 ? 1 : -1)) : on[0] ? d.sway : on[1] ? -d.sway : Math.sign(t.swing || 1) * d.sway; t.vs += ((to - t.swing) * 34 - t.vs * 6.5) * dt; t.swing += t.vs * dt; if (abs(t.swing) > d.sway) { t.swing = Math.sign(t.swing) * d.sway; if (abs(t.vs) > .6 && (on[0] || on[1])) this.on.thud(t); t.vs *= -.25; } }
    if (t.kind === 'windmill') { t.vs = ease(t.vs, calm ? 0 : .55 + .35 * sin(clock * .4 + t.id), dt * .55); t.swing = (t.swing + t.vs * dt) % (PI * 2); }
    if (t.kind === 'bed') t.up = ease(t.up, this.bloom >> t.pat & 1, dt * (calm ? 99 : 2.2)); if (t.card !== undefined) t.card += dt * 2.6;
    const G = t.game; if (G) { G.at = ease(G.at, G.pos, dt * 9); G.push = G.push.map(v => max(0, v - dt * 4)); if (G.lost !== undefined) G.fall = min(1, (G.fall || 0) + dt * 2.2); }
  }

  // ---------- the camera
  frame(ar) { const { cam, n } = this; cam.th = 33 * PI / 180; const k = this.room?.doors ? 1.03 : 1, wide = n * 1.53 * k, high = n * 1.02 + 2.75, fit = min(ar.w / wide, ar.h / high); const Z = this.focus ? max(this.zoom, 3.7) : this.zoom, mid = [ar.x + ar.w / 2, ar.y + ar.h * .515]; if (!this.settled) { this.near_ = Z; cam.mid = mid; } cam.ppu = fit * this.near_; const f = min(1, (Z - 1) * 1.6), c = n / 2, m = this.focus || this.me; this.aim = [mixN(c, m ? m.x : c, f), mixN(this.room?.deck ? 1.15 : 1.72, .8, f), mixN(c, m ? m.z : c, f)]; if (!this.settled) { cam.target = [...this.aim]; this.settled = true; } this.want = [Z, mid]; this.area = ar; }
  follow(dt) { if (this.area) { this.frame(this.area); const c = this.cam, [Z, mid] = this.want, k = dt * (this.calm ? 99 : 9); this.near_ = ease(this.near_, Z, k); c.mid = c.mid.map((v, i) => ease(v, mid[i], k)); c.target = c.target.map((v, i) => ease(v, this.aim[i], dt * 6)); } }

  // ---------- what gets drawn
  wallM(i, h) { const N = this.n; return [[0, 0, -1, 0, 0, h, 0, 0, 1, 0, 0, 0, 0, 0, N, 1], [1, 0, 0, 0, 0, h, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], [0, 0, 1, 0, 0, h, 0, 0, -1, 0, 0, 0, N, 0, 0, 1], [-1, 0, 0, 0, 0, h, 0, 0, 0, 0, -1, 0, N, 0, N, 1]][i]; }
  colours(t, S) { if (!t.dye) return S; const s = new Float32Array(S), [a, b] = t.info.dyes, c = DYES[t.dye]; s.set(asRGB(c), K[a] * 3); if (b) s.set(shadeHex(c, .22), K[b] * 3); return s; }
  palette(day) { return paperPalette(day, this.game.papers[this.room?.paper] || {}); }
  scene(sky, S) {
    const { clock, calm, n, E, room } = this, lamp = sky.lamp, draws = [], objects = [], pads = [], HF = HAND, put = (k, at, s, yaw, id) => draws.push({ mesh: this.shape('d:' + k, DECOR[k], { round: 1.3, fat: 1.06, bulge: .07 }), M: M4.of(M4.move(...at), M4.ry(yaw), M4.size(s)), S, id });
    const float_ = (a, b, i) => calm ? 0 : sin(clock * .9 + a * 2 + b * 3 + i) * .010, glow = (k, at, s, yaw, id, power, col, up) => { put(k, at, s, yaw, id); objects.push({ id, bulb: [at[0], at[1] + up * s, at[2]], R: .34 * s, glow: lamp * power * (calm ? 1 : 1 + .05 * sin(clock * 3.1 + id * 2)), col, spill: .5, rib: .07 }); };
    if (room.deck) { draws.push({ mesh: room.garden ? this.shape('garden' + n, b => gardenBase(b, n)) : this.shape('deck' + n, b => deckBase(b, n)), M: M4.id(), S, id: 1 }); if (room.posts) draws.push({ mesh: this.shape('posts' + n, b => posts(b, n)), M: M4.id(), S, id: 1 }); if (room.doors) draws.push({ mesh: this.shape('pier' + n, b => { b.box(n / 2, -.36, -.52, n + .2, .355, .98, K.trim, { r: .04 }); b.box(-.52, -.36, n / 2, .98, .355, n + .2, K.trim, { r: .04 }); }), M: M4.id(), S, id: 1 }); if (room.exit) draws.push({ mesh: this.shape('pier1' + n, b => b.box(n / 2, -.36, -.52, 2.3, .355, .98, K.trim, { r: .04 })), M: M4.id(), S, id: 1 }); this.drawHouses(draws, objects, S, lamp); }
    else {
      draws.push({ mesh: this.shape('base' + n, b => roomBase(b, n)), M: M4.id(), S, id: 1 }); for (let i = 0; i < 4; i++) if (this.up4[i] > .01) draws.push({ mesh: this.shape('wall' + i + n, b => WALLS[i](b, n)), M: this.wallM(i, this.up4[i]), S, id: 2 + i, noShadow: true });
      const u = this.up4[1], W = this.wallM(1, u), o = this.dooropen; if (u > .01) { draws.push({ mesh: this.shape('porch' + n, b => porch(b, n)), M: W, S, id: ID.door, noShadow: true }); for (const s of [-1, 1]) draws.push({ mesh: this.shape('door', b => doorPanel(b)), M: M4.of(W, M4.move(n / 2 + s * (DOOR_W / 4 + o * DOOR_W * .47), 0, .075 + (s > 0 ? .012 : 0))), S, id: ID.door, noShadow: true }); objects.push({ id: ID.door, bulb: [n / 2, 1.3, -.3], R: 1.6, glow: (.35 + lamp * .5) * (.35 + .65 * o) * u, col: '#ffd98a', spill: 1.4 * o, noSpill: o < .05 }); }
      draws.push({ mesh: this.shape('mat', b => { b.box(0, .002, 0, 1.16, .028, .56, K.a2, { r: .008, kind: 6 }); b.box(0, .012, 0, .98, .026, .40, K.cream, { r: .006, kind: 6 }); for (const s of [-1, 1]) b.at(s * .10, .040, .04, () => b.box(0, 0, 0, .035, .006, .20, K.a2, { r: .002 }), s * -.7); }), M: M4.move(n / 2, 0, .40), S, id: ID.mat });
      const H = hangs(n); [1, 2].forEach((w, k) => { if (this.up4[w] > .6) H.forEach((h, i) => { const M = M4.of(this.wallM(w, 1), M4.move(...h), M4.rz(calm ? 0 : sin(clock * .9 + i * 1.3) * .07)), id = 64 + k * 11 + i, s = new Float32Array(S), c = DYES[BULB[(i + k * 3) % 8]]; s.set(asRGB(c), K.shade * 3); draws.push({ mesh: this.shape('bauble', bauble, HF), M, S: s, id }); objects.push({ id, bulb: M4.at(M, [0, -.17, 0]), R: .13, glow: lamp * 1.15 * smooth(.6, 1, this.up4[w]), col: c, spill: .30, noSpill: i % 2 === 0, rib: .044 }); }); });
    }
    for (const t of this.things) this.drawThing(t, draws, objects, S, lamp);
    if (this.flower) this.drawPot(draws, objects, S, lamp); for (const f of this.flashes) objects.push({ id: ID.flash + f.i, bulb: f.at, R: .5, glow: f.k * f.k * 3.4, col: f.col, spill: 1.6 });
    if (this.crane) this.drawCrane(draws, objects, S, lamp); if (this.letter) { const L = this.letter, k = 1 - (L.go || 0), y = calm ? 0 : abs(sin(clock * 2.1)) * .03; draws.push({ mesh: this.shape('letter', EXTRAS.letter), M: M4.of(M4.move(L.x, y + (1 - k) * .9, L.z), M4.ry(.5), M4.size(k * 1.05)), S, id: ID.letter }); objects.push({ id: ID.letter, bulb: [L.x, .3, L.z], R: .6, glow: (.35 + .35 * sin(clock * 3)) * (.4 + lamp * .8), col: '#ffd98a', noSpill: true }); }
    if (this.hint && !calm) { const h = this.hint, s = .55 + (1 - h.t) * .7; draws.push({ mesh: this.shape('ring', b => b.lathe(0, .006, 0, [[.17, 0], [.215, 0], [.215, .012], [.17, .012]], K.a1, { r: .004, seg: 40, kind: 6 })), M: M4.of(M4.move(h.x, 0, h.z), M4.size(s, h.t, s)), S, id: 1, noShadow: true }); }
    for (const a of this.people) a.f.draw(draws, objects, clock, lamp, calm);
    // the pond
    const c = n / 2, far = n * .985 + (room.doors ? .75 : 0); for (let i = 0; i < 10; i++) { const a = i * .628 + sin(i * 7.3) * .25, r = c + 1.75 + (i * .618 % 1) * 1.5 + (abs(sin(2 * a)) * c * .32) + (room.doors && (cos(a) < -.3 || sin(a) < -.3) ? 1.1 : 0), x = c + cos(a) * r, z = c + sin(a) * r; put('lily', [x, WET + float_(x, z, i), z], .40 + (i * .37 % 1) * .24, i * 2.1, 1); if (i === 1 || i === 6) glow('lotus', [x, WET + .02, z], 1 - i * .02, i, 60 + (i > 1 ? 1 : 0), .6, '#ff8aa2', .3); }
    for (let i = 0; i < 5; i++) { const a = i * 1.257 + .5 + clock * .012, r = far + (i % 2) * .8, x = c + cos(a) * r, z = c + sin(a) * r; pads.push([x, z, .2, i]); glow('boat', [x, WET + .03 + float_(x, z, i), z], .72, a * 2, 240 + i, .9, '#ffd98a', .22); }
    const w = windowOf(n); return { draws, objects, pads, focus: [c, 1.3, c], span: n * .93, soft: .10, koi: [c, c, n * .5 + 2.2], room: { n, K: [K.floor2, K.trim, 0, 0], win: room.deck ? [0, 0, 0, 0] : [w.x, w.y, w.w / 2, w.h], win0: this.up4[0], up: this.up4 } };
  }
  drawThing(t, draws, objects, S, lamp) {
    const { clock, calm } = this, d = t.d, M = this.model(t), s = this.colours(t, S), dyes = t.info.dyes, slot = dyes[0], f = t.lit <= 0 ? 0 : t.lit >= 1 ? 1 : t.lit * (sin(t.lit * 44) > -.2 ? 1 : .3), c = this.slotCol(s, t.dye && slot !== 'a1' ? slot : d.col || slot), on = this.song?.t === t;
    draws.push({ mesh: this.piece(t.kind), M, S: s, id: t.id, breathe: d.breathes && !calm ? sin(clock * 1.7) * .016 : on && !calm ? abs(sin(clock * 4.2)) * .012 : 0 });
    if (d.parts) for (const p of d.parts) draws.push({ mesh: this.shape('part:' + (p.how === 'card' ? 'card' + (t.line === undefined ? 0 : t.line % 3) : p.mesh), EXTRAS[p.how === 'card' ? 'card' + (t.line === undefined ? 0 : t.line % 3) : p.mesh], HAND), M: this.part(t, p, M), S: s, id: t.id });
    if (t.kind === 'bed') { const F = this.flowerS(t.pat, S), k = t.up; if (k > .02) draws.push({ mesh: this.shape('bed' + t.pat, EXTRAS['bed' + t.pat], HAND), M: M4.of(M, M4.move(0, .19 * (1 - k), 0), M4.rz(calm ? 0 : sin(clock * 1.1 + t.id) * .018), M4.size(.5 + .5 * k, k, .5 + .5 * k)), S: F, id: t.id }); return objects.push({ id: t.id, bulb: M4.at(M, d.bulb), R: d.R, glow: (.10 + lamp * 1.0) * k, col: this.game.flowers[t.pat].a, spill: .8 * lamp }); }
    if (t.kind === 'stand') for (let i = 0; i < 8; i++) if ((this.room.flowers || 0) >> i & 1) { const [x, y, z] = POT_SPOTS[i]; draws.push({ mesh: this.shape('flower' + i, EXTRAS['flower' + i], HAND), M: M4.of(M, M4.move(x, y + .13, z), M4.ry(i * 1.9), M4.size(.86)), S: this.flowerS(i, S), id: t.id }); }
    if (t.info.use === 'water' && t.grow >= 5) draws.push({ mesh: this.shape('bloom' + t.kind, EXTRAS['bloom' + t.kind], HAND), M, S: s, id: t.id });
    if (t.kind === 'wishtree') (this.room.notes || []).slice(-12).forEach((q, i) => { const [x, y, z, a] = WISH_SPOTS[i], q2 = new Float32Array(s); q2.set(asRGB(DYES[['rice', 'blush', 'butter', 'mint', 'sky', 'lilac'][i % 6]]), K.cream * 3); draws.push({ mesh: this.shape('strip', EXTRAS.strip), M: M4.of(M, M4.move(x, y, z), M4.ry(a + (calm ? 0 : sin(clock * .8 + i) * .5)), M4.rx(calm ? 0 : sin(clock * 1.4 + i * 2) * .09)), S: q2, id: t.id }); });
    const sel = this.sel === t && this.editing ? .5 + .2 * sin(clock * 5) : 0, bad = this.drag?.t === t && this.drag.moved && !this.drag.ok; objects.push({ id: t.id, bulb: d.bulb && M4.at(M, d.bulb), R: d.R ?? (d.tall > 2 && d.glow > 1.2 ? .62 : .85), glow: max((lamp + (t.game && t.game.lost === undefined ? .25 : 0)) * (d.glow || 0) * f * t.glow * (calm ? 1 : 1 + .03 * sin(clock * 2.1 + t.id * 2.7)), sel, bad ? .8 : 0), tint: bad ? [2.2, .5, .4] : undefined, col: c, spill: bad || (sel && !lamp) ? 0 : 1, pat: t.pat, patSlot: K[slot], patCol: printCol(this.slotCol(s, slot)), rib: .105, patSize: .5 });
  }
  /** The colours of one kind of flower. */
  flowerS(i, S) { const f = this.game.flowers[i], s = new Float32Array(S); s.set(asRGB(f.a), K.a2 * 3); s.set(asRGB(f.b), K.chair2 * 3); s.set(asRGB(f.c), K.a1 * 3); return s; }
  drawPot(draws, objects, S, lamp) { // the flower by the door
    const F = this.flower, s = this.flowerS(F.kind, S), T = this.clock, M = M4.of(M4.move(F.x, 0, F.z), M4.size(1.12)); draws.push({ mesh: this.shape('doorpot', EXTRAS.doorpot, HAND), M, S, id: ID.pot });
    const g = F.go || 0; if (!F.picked || (g > 0 && g < 1)) draws.push({ mesh: this.shape('flower' + F.kind, EXTRAS['flower' + F.kind], HAND), M: M4.of(M, M4.move(0, .15 + g * g * 1.3, 0), M4.ry(.8 + g * 5), M4.rz(this.calm ? 0 : sin(T * 1.6) * .05), M4.size(1.06 * (1 - pow(g, 4)))), S: s, id: ID.pot });
    objects.push({ id: ID.pot, bulb: [F.x, .55, F.z], R: .42, glow: F.picked ? 0 : (F.mine ? .25 : .5 + .22 * sin(T * 2.4)) * (.35 + lamp * .8), col: this.game.flowers[F.kind].a, spill: .6 });
  }
  slotCol(S, k) { return [S[K[k] * 3], S[K[k] * 3 + 1], S[K[k] * 3 + 2]]; }
  drawCrane(draws, objects, S, lamp) {
    const c = this.crane, T = this.clock, fl = c.fly, up = fl === undefined ? (this.calm ? 0 : max(0, sin(T * 1.6)) * .10) + max(0, 1 - (c.age || 0) * 1.4) * 2.6 : fl * fl * 1.9 + fl * .5, a = fl === undefined ? T * .25 : c.yaw0 + fl * 3.4, x = c.x + (fl ? sin(a) * fl * .7 : 0), z = c.z + (fl ? cos(a) * fl * .7 : 0), flap = fl === undefined && (c.age || 0) > 1 ? sin(T * 2.4) * .16 : sin(T * 17) * .75, k = fl === undefined ? 1.55 : 1.55 * max(0, 1 - max(0, fl - 1) * 2); if (fl === undefined) c.yaw0 = a;
    const M = M4.of(M4.move(x, up, z), M4.ry(a), M4.size(k)), at = [0, .06, 0]; draws.push({ mesh: this.shape('crane', EXTRAS.cranebody), M, S, id: ID.crane }); for (const s of [-1, 1]) draws.push({ mesh: this.shape('wing' + s, s < 0 ? EXTRAS.wingL : EXTRAS.wingR), M: M4.of(M, M4.move(...at), M4.rz(s * flap), M4.move(0, -.06, 0)), S, id: ID.crane });
    objects.push({ id: ID.crane, bulb: [x, up + .2, z], R: .6, glow: .55 + .75 * lamp, tint: [1.7, 1.5, 1.05], col: '#ffe6b0', spill: .7 });
  }
  drawHouses(draws, objects, S, lamp) {
    if (this.room.garden) { const M = M4.move(this.n / 2, 0, -.34), d = THINGS.gate; draws.push({ mesh: this.piece('gate'), M, S, id: ID.houses }); return objects.push({ id: ID.houses, bulb: M4.at(M, d.bulb), R: d.R, glow: (.12 + lamp) * d.glow, col: '#ffd98a', spill: 1 }); }
    this.houses.forEach((h, i) => {
      if (!h) return; const [x, z, nx] = this.houseAt(i), M = M4.of(M4.move(x, 0, z), M4.ry(nx ? PI / 2 : 0), M4.move(0, 0, -HOUSE.deep)), s = new Float32Array(S), c = asRGB(h.color), id = ID.houses + i, day = min(1, .30 + .70 * (1 - lamp)), cc = h.empty ? mixV(c, [.55, .52, .46], .55) : c; s.set(cc, K.a2 * 3); s.set(cc.map(v => v * (.42 + .20 * day)), K.b2 * 3);
      draws.push({ mesh: this.shape('house', house), M, S: s, id }); for (const k of [-1, 1]) draws.push({ mesh: this.shape('hpanel', housePanel), M: M4.of(M, M4.move(k * (HOUSE.door / 4 + h.open * .50), .10, HOUSE.deep - .235 - (k > 0 ? .045 : 0))), S: s, id });
      objects.push({ id, bulb: M4.at(M, [0, 1.35, .35]), R: 1.1, glow: (.18 + .60 * lamp) * (.35 + .65 * h.lit) * (.7 + .6 * h.open), col: '#ffcf85', spill: .55, noSpill: h.empty });
      const L = M4.of(M, M4.move(HOUSE.w / 2 - .17, 1.72, HOUSE.deep + .16), M4.rz(this.calm ? 0 : sin(this.clock * 1.1 + i) * .06)), q = new Float32Array(S); q.set(asRGB(h.lit > .5 ? '#ffd98a' : '#b9ad93'), K.shade * 3); draws.push({ mesh: this.shape('hlamp', houseLamp, HAND), M: L, S: q, id: id + 12 }); objects.push({ id: id + 12, bulb: M4.at(L, [0, -.05, 0]), R: .2, glow: h.lit * (.25 + 1.15 * lamp), col: '#ffd98a', spill: .55, noSpill: h.lit < .1, rib: .05 });
    });
  }

  /** The moving pieces at rest, for the shop pictures. */
  still(k) { const t = { d: THINGS[k], swing: THINGS[k].tips ? THINGS[k].sway : 0 }; return (t.d.parts || []).map(p => { const m = p.how === 'card' ? 'card0' : p.mesh; return { mesh: this.shape('part:' + m, EXTRAS[m], HAND), M: this.part(t, p, M4.id()) }; }); }

  // ---------- pointing at things. main.js decides what a tap means
  hit(x, y) { const id = this.E.pick(x, y); if (this.editing && id >= ID.folk && id < 240) return { t: this.behind(x, y) }; if (id >= ID.folk && id < 240) { const who = this.people.find(a => a.f.id === ID.folk + floor((id - ID.folk) / 3) * 3); return who === this.me && !this.flower?.mine && !this.flower?.picked && this.atPot(x, y) ? { pot: true } : { who }; } if (id >= ID.houses && id < ID.houses + 24) return { house: (id - ID.houses) % 12 }; if (id === ID.door || id === ID.mat) return { house: -1 }; if (id === ID.crane) return { crane: true }; if (id === ID.letter) return { letter: true }; if (id === ID.pot) return { pot: true }; const t = this.things.find(t => t.id === id); if (t) return { t }; const p = this.E.onFloor(this.cam, x, y), by = o => o && hypot(o.x - p[0], o.z - p[1]) < .45; if (by(this.crane)) return { crane: true }; if (by(this.letter)) return { letter: true }; if (this.atPot(x, y)) return { pot: true }; const q = this.slim(x, y); if (q === this.exit) return { house: 0 }; return q ? { t: q } : { floor: p, in: this.inside(p) }; }
  /** A flower is mostly air, and your own back may be in the way of it. */
  atPot(x, y) { const F = this.flower; return F && [0, .2, .4, .6, .8].some(h => { const p = this.E.onFloor(this.cam, x, y, h); return hypot(p[0] - F.x, p[1] - F.z) < .3; }); }
  /** Tripods and poles are mostly air. A tap between the legs still means the thing. */
  slim(x, y) { for (let h = 1.6; h >= 0; h -= .08) { const p = this.E.onFloor(this.cam, x, y, h), t = this.things.find(t => t.d.thin && h <= t.d.tall && hypot(p[0] - t.x, p[1] - t.z) < t.d.thin); if (t) return t; if (this.room.garden && h > .1 && hypot(p[0] - this.n / 2, p[1] + .34) < .62) return this.exit; } }
  /** Someone is already standing where you were heading: a clear spot close by instead. */
  makeWay() {
    const a = this.me, p = a.path?.at(-1), room = q => Math.min(9, ...this.people.filter(o => o !== a).map(o => { const g = o.goto || [o.x, o.z]; return hypot(g[0] - q[0], g[1] - q[1]); })); if (!p || room(p) > .95) return;
    let best = p, s = room(p); for (let i = 0; i < 40; i++) { const w = i * 2.4, r = .45 + i * .025, q = [p[0] + cos(w) * r, p[1] + sin(w) * r]; if (!this.inside(q) || this.blocked(...q) || !this.clear(p, q)) continue; const k = min(1.1, room(q)) - r * .05; if (k > s) { s = k; best = q; } } if (best !== p) a.path = [...a.path, best];
  }
  /** While you decorate, people do not get in the way: the first piece the pointer would touch behind them. */
  behind(x, y) { for (let h = 2.4; h >= 0; h -= .05) { const p = this.E.onFloor(this.cam, x, y, h), t = this.things.find(t => { const [w, l] = this.foot(t); return h <= t.d.tall && Math.abs(p[0] - t.x) < w && Math.abs(p[1] - t.z) < l; }); if (t) return t; } }
  near(t, x, y) { const p = this.E.onFloor(this.cam, x, y, .5); let b = -1, s = 1e9; (t.info.seats || []).forEach((_, i) => { if (this.taken(t, i, this.me)) return; const q = this.seat(t, i), d = hypot(q.x - p[0], q.z - p[1]); if (d < s) { s = d; b = i; } }); return b; }
}
export const printCol = c => dot3(c, [.3, .55, .15]) > .56 ? mixV(c, [.62, .30, .22], .42) : mixV(c, [1, .95, .82], .55);
