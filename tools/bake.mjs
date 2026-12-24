// npm run bake: writes everything the Godot game needs out of the web game, so both always have the same shapes, colours and prices.
//   godot/data/shapes.bin   every shape, squeezed one by one
//   godot/data/bake.json    where each shape is in that file, and the numbers that go with it
//   godot/data/checks.json  what the web rules answer, for godot/tests/check.gd to compare against
import { writeFileSync, copyFileSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { zstdCompressSync, constants } from 'node:zlib';
import { createHash } from 'node:crypto';
import { Mesh, rng } from '../web/js/mesh.js';
import { K, SLOTS, RMAT, SKY, NIGHT, DAY, paperPalette, skyAt } from '../web/js/palette.js';
import * as P from '../web/js/people.js';
import { THINGS, EXTRAS, WISH_SPOTS, POT_SPOTS, gardenBase } from '../web/js/things.js';
import { DECOR } from '../web/js/decor.js';
import * as S from '../web/js/shell.js';
import { folkParts } from '../web/js/folk.js';
import * as R from '../web/js/rules.js';

const root = new URL('../', import.meta.url), at = p => new URL(p, root), game = JSON.parse(readFileSync(at('web/data/game.json'), 'utf8')); for (const d of ['godot/data', 'godot/sounds']) mkdirSync(at(d), { recursive: true });
const blobs = [], shapes = {}, seen = new Map(); let offset = 0, raw = 0;
const snap = (v, k) => Math.round(v * k) / k, r5 = v => +v.toFixed(5);
function put(name, fn, look = P.HAND, mats = P.PMAT) {
  const b = new Mesh(look, mats); Mesh.next = 1; b.newPart(); fn(b); const n = b.v.length / 12; if (!b.i.length) return 0;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), ex = new Uint8Array(n * 4), lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9];
  for (let i = 0; i < n; i++) { const v = b.v.slice(i * 12, i * 12 + 12); for (let k = 0; k < 3; k++) { pos[i * 3 + k] = snap(v[k], 16384); nor[i * 3 + k] = snap(v[3 + k], 512); lo[k] = Math.min(lo[k], v[k]); hi[k] = Math.max(hi[k], v[k]); } uv[i * 2] = snap(v[6], 4096); uv[i * 2 + 1] = snap(v[7], 4096); ex.set([Math.round((Math.max(-1, Math.min(1, v[8])) * .5 + .5) * 255), v[9], v[10] % 251, v[11]], i * 4); }
  const all = Buffer.concat([pos, nor, uv, ex, new Uint32Array(b.i)].map(a => Buffer.from(a.buffer))), key = createHash('sha1').update(all).digest('hex'), box = [...lo, ...hi].map(r5);
  if (!seen.has(key)) { const z = zstdCompressSync(all, { params: { [constants.ZSTD_c_compressionLevel]: 19 } }); seen.set(key, [offset, z.length, all.length, n, b.i.length]); blobs.push(z); offset += z.length; raw += all.length; }
  shapes[name] = [...seen.get(key), ...box]; return b;
}

// ---------- people. A head's mouth, cheeks, eyes, hair and hat all follow the head they sit on
const base = P.randomLook(1), heads = P.HEADS.map(([name, make], h) => {
  const H = make(), s = H.s, face = { ...base, head: h }; put(`head:${h}`, b => { H.draw(b); H.extra?.(b, H); });
  P.MOUTHS.forEach((m, i) => put(`mouth:${h}:${i}`, b => m[1](b, H, H.face - .078 * s, s * 1.12))); P.CHEEKS.forEach((c, i) => put(`cheeks:${h}:${i}`, b => { for (const q of [-1, 1]) c[1](b, H, q, q * .188 * s, H.face - .056 * s, s * 1.08); })); P.EYES.forEach((e, i) => put(`eyes:${h}:${i}`, b => { for (const q of [-1, 1]) e[1](b, H, q, q * .108 * s, H.face + .022 * s, s * 1.12); }));
  if (!H.noHair) P.HAIR.forEach((a, i) => { for (const under of [0, 1]) put(`hair:${h}:${i}:${under}`, b => a[1](b, H, !!under)); }); P.TOPS.forEach((t, i) => put(`top:${h}:${i}`, b => t[1](b, H)));
  // how far each wide hat has to be lifted over each haircut
  const lift = {}; P.TOPS.forEach(([t], i) => { if (P.UNDER[t]) lift[i] = P.HAIR.map((_, a) => { const b = new Mesh(P.HAND, P.PMAT); H.draw(b); H.extra?.(b, H); if (!H.noHair) P.HAIR[a][1](b, H, true); return r5(P.hatLift(i, H, b.v)); }); });
  return { h: r5(H.h), face: r5(H.face), s: r5(s), top: r5(H.top), nohair: !!H.noHair, lift };
});
const outfits = P.OUTFITS.map(([, make], i) => { const O = make(); put(`body:${i}`, b => { b.lathe(0, O.T - .07, 0, [[0, 0], [.075, 0], [.075, .10], [0, .10]], P.C.skin2, { r: .01, seg: 22 }); O.draw(b); }); P.NECKS.forEach((n, k) => put(`neck:${i}:${k}`, b => n[1](b, O))); const g = folkParts({ ...base, outfit: i }, new Set()); return { T: r5(O.T), sh: O.sh.map(r5), back: r5(O.R(.24)), low: r5(O.R(.06)), trousers: !!O.trousers, splay: r5(g.splay) }; });
P.SLEEVES.forEach((s, i) => put(`arm:${i}`, b => s[1](b))); P.SHOES.forEach((s, i) => { for (const t of [0, 1]) [.15, .36].forEach((tall, k) => { const b = put(`leg:${i}:${t}:${k}`, b => s[1](b, tall, !!t)); if (k && shapes[`leg:${i}:${t}:0`][3] !== shapes[`leg:${i}:${t}:1`][3]) throw new Error('A leg changed shape with height: ' + i); }); });
P.BACKS.forEach(([, B], i) => { if (B.fixed) put(`fixed:${i}`, B.fixed); if (B.side) { put(`sideL:${i}`, b => B.side(b, -1)); put(`sideR:${i}`, b => B.side(b, 1)); } if (B.tail) put(`tail:${i}`, B.tail); });
P.HELD.forEach(([, X], i) => { if (X.draw) put(`held:${i}`, X.draw); if (X.spinner) put(`spin:${i}`, X.spinner); });

// ---------- things and places
const RL = { round: 1.3, fat: 1, bulge: .07 }, DL = { round: 1.3, fat: 1.06, bulge: .07 }, thing = (n, f) => put('thing:' + n, f, P.HAND, RMAT), w = (n, f, l = RL) => put('w:' + n, f, l, RMAT), things = {};
for (const [k, d] of Object.entries(THINGS)) { thing(k, d.make); things[k] = { size: d.size, tall: d.tall, glow: d.glow || 0, bulb: d.bulb || null, R: d.R ?? (d.tall > 2 && d.glow > 1.2 ? .62 : .85), col: d.col || '', flat: !!d.flat, rocks: !!d.rocks, breathes: !!d.breathes, hangs: !!d.hangs, tips: !!d.tips, sway: d.sway || .1, thin: d.thin || 0, parts: (d.parts || []).map(p => ({ mesh: p.mesh, at: p.at, how: p.how, side: p.side || 0 })) }; }
for (const [k, f] of Object.entries(EXTRAS)) thing(k, f); for (const [k, f] of Object.entries(DECOR)) w('d:' + k, f, DL);
for (const n of [7, 9]) {
  w('base' + n, b => S.roomBase(b, n)); S.WALLS.forEach((f, i) => w(`wall${i}:${n}`, b => f(b, n))); w('porch' + n, b => S.porch(b, n)); w('deck' + n, b => S.deckBase(b, n)); w('posts' + n, b => S.posts(b, n));
  w('pier' + n, b => { b.box(n / 2, -.36, -.52, n + .2, .355, .98, K.trim, { r: .04 }); b.box(-.52, -.36, n / 2, .98, .355, n + .2, K.trim, { r: .04 }); }); w('step' + n, b => b.box(n / 2, -.36, -.52, 2.3, .355, .98, K.trim, { r: .04 }));
}
w('garden9', b => gardenBase(b, 9));
w('door', b => S.doorPanel(b)); w('bauble', S.bauble, P.HAND); w('house', S.house); w('hpanel', S.housePanel); w('hlamp', S.houseLamp, P.HAND);
w('mat', b => { b.box(0, .002, 0, 1.16, .028, .56, K.a2, { r: .008, kind: 6 }); b.box(0, .012, 0, .98, .026, .40, K.cream, { r: .006, kind: 6 }); for (const s of [-1, 1]) b.at(s * .10, .040, .04, () => b.box(0, 0, 0, .035, .006, .20, K.a2, { r: .002 }), s * -.7); });
w('ring', b => b.lathe(0, .006, 0, [[.17, 0], [.215, 0], [.215, .012], [.17, .012]], K.a1, { r: .004, seg: 40, kind: 6 }));

writeFileSync(at('godot/data/shapes.bin'), Buffer.concat(blobs));
writeFileSync(at('godot/data/bake.json'), JSON.stringify({ note: 'Written by tools/bake.mjs. Change the web game and run `npm run bake`, not this file.',
  shapes, slots: SLOTS, folkSlots: P.PS_, night: NIGHT, day: DAY, sky: SKY, dyes: P.DYES, sets: P.SETS, glows: P.GLOWS, prints: P.PRINTS, parts: P.PARTS, colours: P.COLOURS, sizes: P.SIZES,
  heads, outfits, held: P.HELD.map(([, X]) => ({ lift: X.lift || 0, glow: X.glow || 0, bulb: X.bulb || null, spin: X.spin || null, both: !!X.both })), handy: P.HANDY, things, wishSpots: WISH_SPOTS.map(v => v.map(r5)), potSpots: POT_SPOTS, hangs: { 7: S.hangs(7).map(v => v.map(r5)), 9: S.hangs(9).map(v => v.map(r5)) }, windows: { 7: S.windowOf(7), 9: S.windowOf(9) }, house: S.HOUSE, door: { w: S.DOOR_W, h: S.DOOR_H, wall: S.WALL_H } }));
copyFileSync(at('web/data/game.json'), at('godot/data/game.json')); for (const f of readdirSync(at('web/sounds'))) if (!/^(song|pond|night)/.test(f)) copyFileSync(at('web/sounds/' + f), at('godot/sounds/' + f));

// ---------- answers for the Godot tests
const r = rng(5), looks = [1, 7, 4242, 987654321].map(s => P.randomLook(s)); let sheets = [{ p: [[-.8, .8], [.8, .8], [.8, -.8], [-.8, -.8]], back: false }];
const area = s => s.map(({ p, back }) => [p.length, back, r5(Math.abs(p.reduce((a, q, i) => { const n = p[(i + 1) % p.length]; return a + q[0] * n[1] - n[0] * q[1]; }, 0) / 2))]), folds = game.folds.map(f => { let s = [{ p: f.diamond ? [[0, 1], [1, 0], [0, -1], [-1, 0]] : [[-.8, .8], [.8, .8], [.8, -.8], [-.8, -.8]], back: false }]; for (const st of f.steps) { const q = R.foldSheets(s, st); s = [...q.stay, ...q.move.map(({ p, back }) => ({ p, back }))]; } return area(s); });
writeFileSync(at('godot/data/checks.json'), JSON.stringify({ rng: Array.from({ length: 8 }, r), hash: ['', 'a', 'wish2026-12-24', 'crane123456', 'lampfolk'].map(s => [s, R.hash(s)]), cranes: [0, 1766600000000, 1766600240000, 1800000000000].map(t => [t, R.craneAt(t, game.origami.craneMinutes, 6)]), light: [0, 4.9, 6, 7.5, 9, 12, 16, 18.2, 20, 23.5].map(h => [h, r5(R.lightAt(h))]),
  looks: looks.map(d => ({ seed: d.seed, name: d.name, pack: R.packLook(d, P.DYE), lift: r5(P.UNDER[P.TOPS[d.top][0]] ? heads[d.head].lift[d.top][d.hair] : 0) })), folds, words: [['  a\u0000b \u200b c  ', 9], ['héllo wörld', 5], ['<b>x</b>', 80]].map(([a, n]) => [a, n, R.words(a, n)]), palette: [...paperPalette(.45, game.papers.moss)].map(r5), sky: { t: 1.6, sun: skyAt(1.6).sun.map(r5), expo: r5(skyAt(1.6).expo) },
  flowers: ['abcdefgh', 'zz9zz9zz9', 'k2'].flatMap(p => ['2026-12-24', '2027-01-01'].map(d => [p, d, R.flowerAt(p, d)])), grown: ['2026-12-24', '2026-12-25', '2027-03-09'].map(d => [d, R.grown(d), R.bloom(d, [3, 'x', 1024 + 16])]), moon: [0, 947182440000, 1766600000000, 1798070400000].map(t => [t, r5(R.moonAt(t)), R.moonName(R.moonAt(t))]),
  time: [[0, 0], [11, 58], [12, 30], [23, 41], [7, 15], [15, 45], [0, 34], [12, 3], [18, 27]].map(([h, m]) => [h, m, R.timeWords(h, m)]), sumo: [0, .044, .06, -.1, .2, .4].map(v => [v, R.sumoPush(v)]), book: (() => { const a = R.signBook([], 'Ada', '#111111', '2026-12-24'), b = R.signBook(a, 'Bo', '#222222', '2026-12-24'); return [b, R.signBook(b, 'Ada', '#333333', '2026-12-24'), R.signBook(b, 'Ada', '#333333', '2026-12-25')]; })(),
  room: [{ id: 'home:abcdefgh12', name: 'x'.repeat(99), size: 8, paper: '__proto__', things: [['chair', 99, -4, 1, 'nope', 44, 1, 9, 'x'], ['nope', 1, 1], ['plant', 2, 2, 0, 'mint', 1, 0, 3, '2026-01-02']], notes: [['a', 'b'], 3, ['c', '']], flowers: 777, book: [['Ada', '#123456', 3.4, '2026-12-24'], ['', '#123456', 1, ''], ['Bo', 'red', -5, 'x'], 7] }].map(q => [q, R.cleanRoom(q, game, P.DYE)]) }));
console.log(`${Object.keys(shapes).length} shapes (${blobs.length} different), ${(raw / 1e6).toFixed(1)} MB squeezed to ${(offset / 1e6).toFixed(1)} MB`);
