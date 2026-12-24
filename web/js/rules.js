// The rules, with no drawing and no browser in them. The Godot game has a twin of this file (scripts/rules.gd);
// `npm run bake` writes down what these functions answer, and the Godot tests check the twin gives the same answers.

// a number from some words, the same on every machine
export const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i) & 255; h = Math.imul(h, 16777619) >>> 0; } h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; return (h ^ (h >>> 13)) >>> 0; };
export const dayOf = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const pickOf = (what, day, n) => hash(what + day) % n; // today's wish, letter, fold
// a crane is on the Landing all the time, but in a new place every few minutes
export const craneAt = (ms, minutes, places) => { const slot = Math.floor(ms / (minutes * 60000)); return { slot, place: hash('crane' + slot) % places }; };
// what time of day to paint, from the clock on the wall: 0 morning, 1 day, 2 sunset, 3 night
export const LIGHTS = { morning: 0, day: 1, sunset: 2, night: 3 };
export const lightAt = h => { const P = [[0, 3], [5, 3], [7, 0], [9, .35], [11, 1], [15.5, 1], [18, 2], [19, 2.1], [21, 3], [24, 3]]; for (let i = 0; i < P.length - 1; i++) { const [a, x] = P[i], [b, y] = P[i + 1]; if (h <= b) { if (x === 3 && y === 0) return h < 6 ? 3 : 0; return x + (y - x) * (h - a) / (b - a); } } return 3; };

// your origami, and what you have already been given today
export class Purse {
  constructor(rules, saved = {}) { this.rules = rules; this.n = Number.isInteger(saved.n) && saved.n >= 0 ? saved.n : rules.start; this.day = saved.day || ''; this.got = { ...saved.got }; this.slots = [...(saved.slots || [])]; }
  save() { return { n: this.n, day: this.day, got: this.got, slots: this.slots }; }
  roll(day) { if (day === this.day) return false; this.day = day; this.got = {}; this.slots = []; return true; }
  left(what) { return Math.max(0, (this.rules.daily[what] || 0) - (this.got[what] || 0)); }
  earn(what) { if (!this.left(what)) return false; this.got[what] = (this.got[what] || 0) + 1; if (what !== 'give') this.n++; return true; }
  ungive() { this.got.give = Math.max(0, (this.got.give || 0) - 1); }
  catch(slot) { if (this.slots.includes(slot) || !this.earn('crane')) return false; this.slots.push(slot); return true; }
  spend(price) { if (price > this.n) return false; this.n -= price; return true; }
}

// ---------- flowers. Eight kinds. Every home grows one a day by its door, and visitors may pick it
export const KINDS = 8, ALL = 255;
export const flowerAt = (pid, day) => pickOf('flower' + pid, day, KINDS);
/** The two kinds the gardeners grow themselves today. */
export const grown = day => { const a = pickOf('bed', day, KINDS); return [a, (a + 1 + pickOf('bed2', day, KINDS - 1)) % KINDS]; };
/** Which beds are open: what the gardeners grew, and whatever anybody here has ever found. One bit for each kind. */
export const bloom = (day, masks) => masks.reduce((a, m) => a | (Number.isInteger(m) ? m & ALL : 0), grown(day).reduce((a, k) => a | 1 << k, 0));
export const count = mask => { let n = 0; for (let i = 0; i < KINDS; i++) n += mask >> i & 1; return n; };
export class Posy { // the flowers you have found, and whose doors you have been to today
  constructor(saved = {}) { this.mask = Number.isInteger(saved?.mask) ? saved.mask & ALL : 0; this.day = saved?.day || ''; this.from = [...(saved?.from || [])]; }
  save() { return { mask: this.mask, day: this.day, from: this.from }; }
  roll(day) { if (day === this.day) return false; this.day = day; this.from = []; return true; }
  picked(pid) { return this.from.includes(pid); }
  has(kind) { return (this.mask >> kind & 1) === 1; }
  /** 0 when you have been here today, 1 for a flower you know, 2 for one you have never had. */
  pick(pid, kind) { if (this.picked(pid)) return 0; this.from.push(pid); const fresh = !this.has(kind); this.mask |= 1 << kind; return fresh ? 2 : 1; }
}
// ---------- the guest book: [name, colour, how many visits, the last day], newest first
export function signBook(book, name, color, day) { const old = book.find(q => q[0] === name); if (old && old[3] === day) return null; return [[name, color, (old ? old[2] : 0) + 1, day], ...book.filter(q => q !== old)].slice(0, 24); }
// ---------- the moon tonight: 0 new, .5 full, and back round to 1
export const moonAt = ms => { const m = (ms - 947182440000) / 2551442877; return m - Math.floor(m); };
export const moonName = p => ['New moon', 'Thin new moon', 'Half moon, growing', 'Nearly full moon', 'Full moon', 'Moon just past full', 'Half moon, shrinking', 'Thin old moon'][Math.floor(p * 8 + .5) % 8];
// ---------- the time, the way somebody would say it
export function timeWords(h, m) {
  const N = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'], M = ['', 'five', 'ten', 'a quarter', 'twenty', 'twenty-five', 'half']; let q = Math.floor((m + 2.5) / 5); if (q === 12) { q = 0; h = (h + 1) % 24; }
  const to = q > 6, name = i => i === 0 ? 'midnight' : i === 12 ? 'noon' : N[i % 12], hour = to ? name((h + 1) % 24) : N[h % 12]; return q === 0 ? (h % 12 ? `${N[h % 12]} o’clock` : name(h)) : `${M[to ? 12 - q : q]} ${to ? 'to' : 'past'} ${hour}`;
}
// ---------- paper sumo. A ring closes on a line once a beat, and the closer your tap the harder the push
export const SUMO = { beat: .95, edge: 12, wait: 1.6, long: 45 };
export const sumoPush = off => { const e = Math.abs(off); return e < .045 ? 5 : e < .09 ? 4 : e < .15 ? 3 : e < .24 ? 2 : 1; }; // off: seconds from the beat

// Anything that arrives from someone else's game goes through here first.
const num = (v, a, b, d) => typeof v === 'number' && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d;
export const words = (v, n) => typeof v === 'string' ? [...v.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, n).join('') : '';
export function cleanThing(t, game, dyes, n) {
  if (!Array.isArray(t) || !Object.hasOwn(game.things, t[0])) return null;
  return [t[0], num(t[1], 0, n, n / 2), num(t[2], 0, n, n / 2), num(t[3], -64, 64, 0), dyes.includes(t[4]) ? t[4] : '', Math.round(num(t[5], 0, 8, 0)), t[6] ? 1 : 0, Math.round(num(t[7], 0, 5, 0)), /^\d{4}-\d\d-\d\d$/.test(t[8]) ? t[8] : ''];
}
export function cleanRoom(r, game, dyes) {
  if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !/^home:[a-z0-9]{8,24}$/.test(r.id)) return null;
  const size = r.size === 9 ? 9 : 7;
  return { id: r.id, name: words(r.name, 32) || 'A room', who: words(r.who, 24) || 'Someone', size, paper: Object.hasOwn(game.papers, r.paper) ? r.paper : 'rice', light: Object.hasOwn(LIGHTS, r.light) ? r.light : 'real', shut: r.shut === true, color: /^#[0-9a-f]{6}$/i.test(r.color) ? r.color : '#ffd05c',
    things: (Array.isArray(r.things) ? r.things : []).slice(0, game.sizes.limit[size]).map(t => cleanThing(t, game, dyes, size)).filter(Boolean),
    notes: (Array.isArray(r.notes) ? r.notes : []).slice(-12).map(q => Array.isArray(q) ? [words(q[0], 24), words(q[1], 80)] : null).filter(q => q && q[1]), flowers: Number.isInteger(r.flowers) ? r.flowers & ALL : 0,
    book: (Array.isArray(r.book) ? r.book : []).slice(0, 24).map(q => Array.isArray(q) ? [words(q[0], 24), /^#[0-9a-f]{6}$/i.test(q[1]) ? q[1] : '#ffd05c', Math.round(num(q[2], 1, 9999, 1)), /^\d{4}-\d\d-\d\d$/.test(q[3]) ? q[3] : ''] : null).filter(q => q && q[0]) };
}
// A look travels as one short line of numbers. Parts are numbered, so new parts always go at the end of their list.
export const LOOK = ['head', 'hair', 'top', 'eyes', 'mouth', 'cheeks', 'outfit', 'sleeves', 'shoes', 'neck', 'back', 'held', 'pat', 'pat2', 'glow'], LOOK_DYES = ['cHead', 'cHair', 'cOutfit', 'cPrint', 'cTrim'], LOOK_SIZES = ['tall', 'wide', 'big'];
export const packLook = (d, dyes) => [...LOOK.map(k => d[k]), ...LOOK_DYES.map(k => dyes.indexOf(d[k])), ...LOOK_SIZES.map(k => Math.round(d[k] * 1000))].join('.');
export function unpackLook(s, parts, dyes, sizes) {
  const v = typeof s === 'string' && s.length < 140 ? s.split('.').map(Number) : []; if (v.length !== 23 || v.some(n => !Number.isInteger(n))) return null;
  const d = {}; LOOK.forEach((k, i) => d[k] = Math.max(0, Math.min(parts[k][1].length - 1, v[i]))); LOOK_DYES.forEach((k, i) => d[k] = dyes[Math.max(0, Math.min(dyes.length - 1, v[15 + i]))]); LOOK_SIZES.forEach((k, i) => d[k] = Math.max(sizes[k][1], Math.min(sizes[k][2], v[20 + i] / 1000)));
  if (parts.head[1][d.head] === 'Star') d.hair = 0; return d;
}
// folding paper: turn over everything on A's side of the line half way between A and B
export function foldSheets(sheets, [ax, ay, bx, by]) {
  const nx = bx - ax, ny = by - ay, l = Math.hypot(nx, ny), ux = nx / l, uy = ny / l, c = ((ax + bx) * ux + (ay + by) * uy) / 2, side = p => p[0] * ux + p[1] * uy - c;
  const cut = (P, s) => { const o = []; P.forEach((p, i) => { const q = P[(i + 1) % P.length], a = side(p) * s, b = side(q) * s; if (a >= -1e-9) o.push(p); if ((a > 1e-9 && b < -1e-9) || (a < -1e-9 && b > 1e-9)) { const t = a / (a - b); o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }); return o.length > 2 ? o : null; };
  const stay = [], move = []; for (const { p, back } of sheets) { const a = cut(p, 1), b = cut(p, -1); if (a) stay.push({ p: a, back }); if (b) move.unshift({ p: b.map(q => { const d = side(q) * 2; return [q[0] - ux * d, q[1] - uy * d]; }), back: !back, flat: b }); }
  return { stay, move, line: { ux, uy, c } };
}
