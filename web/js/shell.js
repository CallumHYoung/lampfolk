// The places themselves: walled rooms with a sliding door, and open decks with a row of little door houses.
import { rng, TAU } from './mesh.js';
import { K } from './palette.js';
import { books } from './things.js';
import { sin, cos, abs, min, max, pow, PI } from './maths.js';

export const WALL_H = 3.9, THICK = .2, DOOR_W = 1.42, DOOR_H = 2.42;
export const windowOf = n => ({ x: n / 2 - .15, w: 2.1, y: 1.62, h: 1.72 }); // on wall 0, in its own coordinates

const cap = (b, n, h) => b.box(n / 2, h, -THICK / 2, n + THICK * 2, .09, THICK + .05, K.trim, { r: .025 });
const frame = (b, x, y, w, h, inner) => { b.box(x, y, .035, w, h, .07, K.wood, { r: .02 }); b.box(x, y + .055, .06, w - .11, h - .11, .05, K.cream, { r: .008 }); inner(); };
const disc = (b, x, y, z, r, slot, d = .03) => b.at(x, y, z, () => b.lathe(0, 0, 0, [[0, 0], [r, 0], [r, d], [0, d]], slot, { r: .008, seg: 36 }), 0, PI / 2);
const slab = (b, n, h) => { b.box(n / 2, 0, -THICK / 2, n + THICK * 2, h, THICK, K.wall, { r: .02, kind: 2 }); b.box(n / 2, 0, .035, n, .2, .07, K.trim, { r: .02 }); };

// strings of little lanterns across two of the walls
const dips = n => max(2, Math.round(n / 3.5));
export const hangs = n => Array.from({ length: Math.round(n * 1.15) }, (_, i) => { const t = (i + .5) / Math.round(n * 1.15); return [.25 + t * (n - .5), 3.58 - .30 * abs(sin(t * dips(n) * PI)), .24]; });
const string = (b, n) => b.tube(Array.from({ length: 41 }, (_, i) => { const t = i / 40; return [.25 + t * (n - .5), 3.66 - .30 * abs(sin(t * dips(n) * PI)), .24]; }), .009, K.metal);
export const bauble = b => { b.rev(0, -.17, 0, t => { const a = (t - .5) * 2.5; return [cos(a) * .115, .02 + (t - .5) * .22]; }, K.shade, { n: 12, seg: 26 }); for (const y of [-.285, -.055]) b.lathe(0, y, 0, [[0, 0], [.045, 0], [.045, .02], [0, .02]], K.metal, { r: .004, seg: 16 }); };

// wall i of a room n tiles wide, drawn flat: x along the wall, z out into the room
export const WALLS = [
  (b, n) => { // the window
    const { x, w, y, h } = windowOf(n); slab(b, n, WALL_H); cap(b, n, WALL_H);
    b.box(x, y, .0, w, h, .06, K.pane, { r: .01, kind: 4 });
    for (const s of [-1, 1]) b.box(x + s * (w / 2 + .03), y - .07, .05, .11, h + .16, .14, K.trim, { r: .025 });
    b.box(x, y + h, .05, w + .17, .11, .14, K.trim, { r: .025 }); b.box(x, y - .1, .1, w + .34, .1, .26, K.trim, { r: .03 });
    b.box(x, y, .04, .06, h, .07, K.trim, { r: .015 }); b.box(x, y + h * .58, .04, w, .06, .07, K.trim, { r: .015 });
    b.tube([[x - w / 2 - .5, y + h + .22, .16], [x, y + h + .22, .16], [x + w / 2 + .5, y + h + .22, .16]], .03, K.wood); for (const s of [-1, 1]) b.ball(x + s * (w / 2 + .53), y + h + .22, .16, .06, .06, .06, K.wood);
    for (const s of [-1, 1]) b.sheet(48, 14, (u, t) => { const pinch = 1 - .42 * Math.exp(-pow((t - .62) / .16, 2)), cw = .62 * pinch; return [x + s * (w / 2 + .38 - u * cw), y + h + .2 - t * (h + .62), .17 + sin(u * 34) * .038 * (.5 + t * .6)]; }, (u, t) => [u * .8, t * 2.3], K.curtain);
    b.lathe(x - .6, y, .13, [[0, 0], [.075, 0], [.1, .13], [0, .13]], K.a1, { r: .015, seg: 20 }); for (let i = 0; i < 6; i++) b.at(x - .6, y + .12, .13, () => b.leaf(.26, .04, .12, i % 2 ? K.leaf : K.leaf2), i * 1.05, -.9);
  },
  (b, n) => { // the door, with a small porch behind it
    const h = WALL_H + .004, side = (n - DOOR_W) / 2 + THICK, c = n / 2;
    for (const s of [-1, 1]) { b.box(c + s * (DOOR_W + side) / 2, 0, -THICK / 2, side, h, THICK, K.wall, { r: .02, kind: 2 }); b.box(c + s * (DOOR_W / 2 + (n - DOOR_W) / 4), 0, .035, (n - DOOR_W) / 2, .2, .07, K.trim, { r: .02 }); }
    b.box(c, DOOR_H, -THICK / 2, DOOR_W + .04, h - DOOR_H, THICK, K.wall, { r: .02, kind: 2 }); cap(b, n, h);
    for (const s of [-1, 1]) b.box(c + s * (DOOR_W / 2 + .05), 0, .02, .12, DOOR_H + .06, .30, K.trim, { r: .025 }); b.box(c, DOOR_H, .03, DOOR_W * 2 + .30, .13, .24, K.trim, { r: .025 }); b.box(c, -.05, -.02, DOOR_W, .062, .34, K.wood, { r: .012 });
    string(b, n);
    disc(b, c, 2.98, .0, .29, K.wood, .06); disc(b, c, 2.98, .05, .235, K.cream, .03); b.box(c, 2.97, .09, .025, .165, .02, K.dark, { r: .005, rz: -.5 }); b.box(c, 2.97, .095, .03, .11, .02, K.a2, { r: .005, rz: 1.1 });
    const e = n - 1.95; // pictures over the far end
    frame(b, e, 2.05, .82, 1.05, () => { disc(b, e + .08, 2.72, .08, .17, K.a2); b.box(e, 2.13, .09, .66, .3, .03, K.b2, { r: .01 }); b.box(e - .15, 2.38, .095, .34, .2, .03, K.b1, { r: .01 }); });
    frame(b, e + .97, 2.45, .62, .62, () => { disc(b, e + .97, 2.76, .08, .2, K.b1); disc(b, e + .97, 2.76, .1, .1, K.a1); });
    frame(b, e + .97, 1.86, .62, .46, () => { b.box(e + .88, 1.94, .085, .2, .26, .03, K.leaf, { r: .01 }); b.box(e + 1.10, 1.94, .085, .16, .17, .03, K.a1, { r: .01 }); });
  },
  (b, n) => { // a painted scroll between two fans
    slab(b, n, WALL_H); cap(b, n, WALL_H); string(b, n); const c = n / 2;
    b.box(c, .95, .03, 1.02, 2.10, .03, K.b2, { r: .01, kind: 6 }); b.box(c, 1.22, .045, .80, 1.55, .02, K.cream, { r: .006, kind: 6 }); for (const y of [.92, 3.03]) b.tube([[c - .60, y, .06], [c + .60, y, .06]], .035, K.wood);
    disc(b, c + .14, 2.42, .055, .19, K.a2, .012); for (const [x, w, h, s] of [[-.12, .56, .46, K.b2], [.14, .50, .30, K.leaf2]]) b.sheet(14, 4, (u, t) => [c + x + (u - .5) * w * (1 - t * .9), 1.28 + t * h, .068], (u, t) => [u * w, t * h], s);
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) b.at(c + s * 1.85, 1.95, .04 + i * .003, () => b.sheet(3, 5, (u, t) => [(u - .5) * .17 * (.25 + t), .12 + t * .55, 0], (u, t) => [u * .17, t * .5], i % 2 ? K.a1 : K.sofa), 0, 0, (i - 4) * -.21);
  },
  (b, n) => { // a long shelf
    slab(b, n, WALL_H + .004); cap(b, n, WALL_H + .004); const c = n / 2;
    b.box(c, 2.15, .16, 2.6, .07, .32, K.wood, { r: .02 }); books(b, c - 1.1, 2.22, .16, 1.1, 77); b.lathe(c + .7, 2.22, .16, [[0, 0], [.1, 0], [.15, .14], [.08, .34], [0, .34]], K.a1, { r: .03, seg: 24 }); b.lathe(c + 1.1, 2.22, .16, [[0, 0], [.08, 0], [.1, .2], [0, .2]], K.sofa, { r: .02, seg: 24 });
  },
];
export const porch = (b, n) => {
  const c = n / 2;
  b.box(c, -.05, -.62, DOOR_W + .1, .05, .96, K.wood2, { r: .01 }); b.box(c, 0, -1.08, DOOR_W + .1, DOOR_H + .1, .05, K.shade, { r: .01, kind: 9 }); for (const s of [-1, 1]) b.box(c + s * (DOOR_W / 2 + .06), 0, -.62, .05, DOOR_H + .1, .92, K.shade, { r: .01, kind: 9 });
};
export const roomBase = (b, n) => { b.box(n / 2, -.36, n / 2, n + THICK * 2, .33, n + THICK * 2, K.trim, { r: .06 }); b.box(n / 2, -.05, n / 2, n, .05, n, K.floor, { r: .006, kind: 3 }); };
// one half of a sliding paper door, closed over the opening. s = which half
export const doorPanel = (b, s = 0) => { const w = DOOR_W / 2 + .03, h = DOOR_H - .02; b.box(0, .02, 0, w - .05, h - .04, .022, K.cream, { r: .004, kind: 6 }); for (const x of [-1, 1]) b.box(x * (w / 2 - .03), 0, 0, .06, h, .045, K.wood, { r: .012 }); for (const y of [0, .62, h - .06]) b.box(0, y, 0, w, .06, .045, K.wood, { r: .012 }); for (const y of [1.06, 1.50, 1.94]) b.box(0, y, 0, w - .06, .018, .032, K.wood, { r: .005 }); b.box(0, .62, 0, .018, h - .66, .032, K.wood, { r: .005 }); b.box(0, .06, .002, w - .10, .55, .026, K.wood2, { r: .008 }); };

// ---------- outside
export const deckBase = (b, n) => {
  b.box(n / 2, -.36, n / 2, n + .2, .27, n + .2, K.wood, { r: .05 }); const R = rng(31), rows = Math.round(n / .47), w = n / rows;
  for (let i = 0; i < rows; i++) { const cut = n * (.28 + R() * .44), z = (i + .5) * w; b.box(cut / 2, -.085, z, cut - .014, .085, w - .022, K.wood2, { r: .012 }); b.box((cut + n) / 2, -.085, z, n - cut - .014, .085, w - .022, K.wood2, { r: .012 }); }
  for (const s of [0, 1]) { b.box(n / 2, -.10, s * n + (s ? .05 : -.05), n + .30, .15, .14, K.trim, { r: .03 }); b.box(s * n + (s ? .05 : -.05), -.10, n / 2, .14, .15, n + .30, K.trim, { r: .03 }); }
};
export const posts = (b, n) => { // short posts and a rope along the two near edges
  const P = []; for (let i = 0; i <= 6; i++) P.push([n + .03, i / 6 * n]); for (let i = 5; i >= 0; i--) P.push([i / 6 * n, n + .03]);
  for (const [x, z] of P) { b.lathe(x, -.05, z, [[0, 0], [.055, 0], [.05, .42], [0, .44]], K.trim, { r: .015, seg: 16 }); b.lathe(x, .31, z, [[.03, 0], [.062, 0], [.062, .03], [.03, .03]], K.a2, { r: .006, seg: 16 }); }
  for (let i = 0; i < P.length - 1; i++) { if (i === 1 || i === 2) continue; const [a, c] = [P[i], P[i + 1]]; b.tube(Array.from({ length: 9 }, (_, k) => { const t = k / 8; return [a[0] + (c[0] - a[0]) * t, .31 - sin(t * PI) * .13, a[1] + (c[1] - a[1]) * t]; }), .016, K.cream); }
};
export const HOUSE = { w: 1.98, deep: .82, door: 1.12, high: 2.05 };
// a little house that is mostly a door. Its cloth and roof take the colour of the room behind it (a2, b2)
export const house = b => {
  const { w, deep: d, door, high } = HOUSE, side = (w - door) / 2;
  b.box(0, 0, d / 2, w, .10, d, K.trim, { r: .03 }); b.box(0, .10, .10, w - .12, 2.45, .08, K.wood, { r: .02 });
  for (const s of [-1, 1]) { b.box(s * (door / 2 + side / 2 - .03), .10, d - .20, side - .06, 2.42, .10, K.wood2, { r: .02 }); b.box(s * (w / 2 - .08), .10, d / 2 - .04, .07, 2.42, d - .22, K.wood2, { r: .02 }); for (const x of [door / 2 + .03, w / 2 - .06]) b.box(s * x, .08, d - .15, .10, 2.52, .13, K.trim, { r: .025 }); b.box(s * (door / 2 + side / 2 - .01), .95, d - .14, side - .10, .05, .05, K.trim, { r: .012 }); b.box(s * (door / 2 + side / 2 - .01), 1.05, d - .155, side - .16, .85, .03, K.cream, { r: .006, kind: 6 }); }
  b.box(0, high + .10, d - .15, w - .06, .13, .14, K.trim, { r: .025 }); b.box(0, high + .22, d - .20, w - .14, .36, .08, K.wood2, { r: .02 });
  b.box(0, .10, .17, door + .3, high + .1, .03, K.shade, { r: .01, kind: 9 });
  // roof: two curved sheets of ribbed paper with a ridge
  for (const s of [1, -1]) b.sheet(40, 12, (u, t) => { const x = (u - .5) * (w + .36), lift = pow(abs(u - .5) * 2, 3) * .10 * t; return [x, 3.10 - pow(t, .82) * .58 + lift, d / 2 - .06 + s * t * (s > 0 ? .74 : .52)]; }, (u, t) => [u * 2.2, t * .9], K.b2, { kind: 1, edge: (u, t) => max(pow(t, 14), pow(abs(u * 2 - 1), 16)) * .8 });
  b.tube([[-w / 2 - .20, 3.19, d / 2 - .06], [-w / 4, 3.12, d / 2 - .06], [w / 4, 3.12, d / 2 - .06], [w / 2 + .20, 3.19, d / 2 - .06]], .062, K.trim); for (const s of [-1, 1]) b.ball(s * (w / 2 + .22), 3.20, d / 2 - .06, .075, .075, .075, K.a1);
  // cloth over the door, cut in three
  for (let i = -1; i <= 1; i++) b.sheet(8, 10, (u, t) => { const x = i * .365 + (u - .5) * .350; return [x, high + .08 - t * (.62 + (i ? 0 : .07)), d - .06 + sin(u * PI) * .035 * t + t * .02]; }, (u, t) => [u * .35 + i * .37, t * .62], K.a2, { edge: (u, t) => pow(abs(u * 2 - 1), 10) * .4 });
  b.tube([[-door / 2 - .10, high + .10, d - .05], [door / 2 + .10, high + .10, d - .05]], .020, K.wood);
  for (const s of [-1, 1]) b.box(s * (door / 2 - .02 + (s > 0 ? 0 : 0)), .10, d - .34, .07, high, .05, K.wood, { r: .012 });
  b.box(0, 2.46, d - .08, .98, .30, .06, K.wood, { r: .02 }); b.box(0, 2.49, d - .06, .90, .24, .04, K.cream, { r: .008 }); b.box(0, 0, d + .10, door + .10, .055, .26, K.wood2, { r: .02 });
};
export const housePanel = b => { const w = HOUSE.door / 2 + .03, h = HOUSE.high; b.box(0, .02, 0, w - .04, h - .04, .02, K.cream, { r: .004, kind: 6 }); for (const x of [-1, 1]) b.box(x * (w / 2 - .025), 0, 0, .05, h, .04, K.trim, { r: .010 }); for (const y of [0, .55, h - .05]) b.box(0, y, 0, w, .05, .04, K.trim, { r: .010 }); for (const y of [.95, 1.35, 1.75]) b.box(0, y, 0, w - .05, .016, .028, K.trim, { r: .004 }); b.box(0, .55, 0, .016, h - .58, .028, K.trim, { r: .004 }); };
export const houseLamp = b => { b.tube([[0, .30, -.12], [0, .30, 0], [0, .17, 0]], .014, K.metal); b.rev(0, -.05, 0, t => { const a = (t - .5) * 2.5; return [cos(a) * .15, (t - .5) * .34]; }, K.shade, { n: 14, seg: 30 }); for (const y of [-.235, .115]) b.lathe(0, y, 0, [[0, 0], [.065, 0], [.065, .028], [0, .028]], K.metal, { r: .005, seg: 18 }); b.ball(0, -.27, 0, .018, .05, .018, K.a2); };
