// Every piece of furniture, made in code. The two games share these shapes: run `npm run bake` after changing one.
//   size   floor space [across, deep]     tall   height, for the shop pictures
//   bulb   where the light sits inside    glow   how strong it is      R  how far it reaches through the paper
//   col    the colour slot its light picks up
// The front of a piece faces +z. Names, prices, seats and what a piece does are in data/game.json.
import { rng, TAU } from './mesh.js';
import { K } from './palette.js';
import { sin, cos, abs, min, max, sqrt, pow, PI } from './maths.js';
import { MORE, GROWN } from './more.js';
export { POT_SPOTS, BED_SPOTS, gardenBase } from './more.js';

export const legs = (b, w, d, h, slot, r = .05) => { for (const x of [-1, 1]) for (const z of [-1, 1]) b.lathe(x * w, 0, z * d, [[0, 0], [r * b.S.fat * .72, 0], [r * b.S.fat, h], [0, h]], slot, { r: .012, seg: 16 }); };
export const books = (b, x, y, z, w, seed) => {
  const R = rng(seed); let p = x; const S = [K.b1, K.b2, K.b3, K.b4, K.cream, K.a1];
  while (p < x + w - .06) { const t = .07 + R() * .07, h = .34 + R() * .2; b.box(p + t / 2, y, z + R() * .03, t * .94, h, .3, S[R() * S.length | 0], { r: .014, rz: R() > .86 ? -.12 : 0 }); p += t; }
};

export const THINGS = {
  rug: { size: [3.7, 3.7], tall: .1, flat: true, make(b) {
    b.lathe(0, 0, 0, [[0, 0], [1.86, 0], [1.86, .045], [0, .045]], K.rug, { r: .015, seg: 72 });
    b.lathe(0, .02, 0, [[0, 0], [1.5, 0], [1.5, .045], [0, .045]], K.rug2, { r: .012, seg: 72 });
    b.lathe(0, .04, 0, [[0, 0], [1.02, 0], [1.02, .045], [0, .045]], K.rug3, { r: .012, seg: 64 });
    for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; b.lathe(Math.cos(a) * 1.68, .035, Math.sin(a) * 1.68, [[0, 0], [.07, 0], [.07, .03], [0, .03]], K.rug2, { r: .01, seg: 14 }); }
  } },
  sofa: { size: [3.1, 1.45], tall: 1.35, bulb: [0, .62, .05], glow: 1, col: 'sofa', make(b) {
    legs(b, 1.3, .5, .2, K.wood, .07);
    b.box(0, .17, .02, 2.95, .32, 1.3, K.sofa, { r: .11 });
    b.box(0, .3, -.5, 2.95, .98, .34, K.sofa, { r: .16, bulge: .4, rx: -.07 });
    for (const s of [-1, 1]) { b.box(s * 1.34, .2, .04, .34, .72, 1.34, K.sofa, { r: .16, bulge: .3 }); b.box(s * .59, .47, .13, 1.15, .25, 1.02, K.cushion, { r: .1, bulge: .9 }); b.box(s * .59, .68, -.24, 1.1, .56, .25, K.cushion, { r: .11, bulge: .8, rx: -.16 }); }
    b.box(-.9, .7, .08, .52, .5, .19, K.a1, { r: .09, bulge: 1, rx: -.3, ry: .35, rz: .1 });
    b.box(.95, .7, .06, .46, .46, .18, K.a2, { r: .09, bulge: 1, rx: -.32, ry: -.3, rz: -.16 });
    // a throw over one arm
    b.sheet(8, 22, (s, t) => { const a = (t - .5) * 2.1, x = 1.34 + Math.max(-.205, Math.min(.205, a * .32)), y = .945 - Math.max(0, Math.abs(a) - .62) * .62; return [x + Math.sign(a) * (Math.abs(a) > .62 ? .008 : 0), y, .08 + s * .62 + Math.sin(t * 9) * .012]; }, (s, t) => [s * .62, t * 1.2], K.rug3, { edge: (s, t) => Math.max(Math.pow(Math.abs(s * 2 - 1), 8), Math.pow(Math.abs(t * 2 - 1), 12)) * .6 });
  } },
  table: { size: [1.5, 1.5], tall: .75, bulb: [0, .22, 0], glow: .75, col: 'wood2', make(b) {
    b.lathe(0, 0, 0, [[0, 0], [.4, 0], [.3, .12], [.24, .34], [0, .34]], K.wood, { r: .05 });
    b.lathe(0, .32, 0, [[0, 0], [.62, 0], [.7, .05], [.7, .12], [0, .12]], K.wood2, { r: .04, seg: 56 });
    b.lathe(.26, .44, .2, [[0, 0], [.1, 0], [.13, .05], [.13, .2], [.105, .2], [.1, .16], [0, .16]], K.a2, { r: .014, seg: 26 });
    b.tube([0, .25, .5, .75, 1].map(t => [.26 + .12 + Math.sin(t * Math.PI) * .09, .49 + t * .12, .2]), .018 * b.S.fat, K.a2);
    b.box(-.2, .44, .02, .52, .06, .38, K.b2, { r: .014, ry: .4 }); b.box(-.18, .5, .02, .44, .055, .33, K.b1, { r: .014, ry: .15 });
    b.lathe(.12, .44, -.34, [[0, 0], [.09, 0], [.13, .08], [.07, .22], [.085, .27], [0, .27]], K.cream, { r: .02, seg: 24 });
    for (let i = 0; i < 5; i++) { const a = i * 2.4, r = .06 + i * .012; b.tube([[.12, .68, -.34], [.12 + Math.cos(a) * r * .5, .82, -.34 + Math.sin(a) * r * .5], [.12 + Math.cos(a) * r * 1.6, .95 + (i % 2) * .08, -.34 + Math.sin(a) * r * 1.6]], .009 * b.S.fat, K.leaf); b.ball(.12 + Math.cos(a) * r * 1.6, .97 + (i % 2) * .08, -.34 + Math.sin(a) * r * 1.6, .055, .05, .055, i % 2 ? K.a1 : K.chair); }
  } },
  chair: { size: [1.4, 1.35], tall: 1.35, bulb: [0, .6, .05], glow: 1, col: 'chair', make(b) {
    legs(b, .44, .42, .24, K.wood, .06);
    b.box(0, .2, .02, 1.22, .3, 1.14, K.chair, { r: .12 });
    b.box(0, .32, -.42, 1.22, 1.02, .32, K.chair, { r: .17, bulge: .5, rx: -.12 });
    for (const s of [-1, 1]) b.box(s * .54, .24, .04, .27, .64, 1.08, K.chair, { r: .13, bulge: .3 });
    b.box(0, .46, .12, .84, .25, .9, K.chair2, { r: .11, bulge: 1 });
    b.box(0, .7, -.14, .5, .46, .18, K.cushion, { r: .09, bulge: 1, rx: -.28, rz: .1 });
  } },
  shelf: { size: [1.9, .62], tall: 2.75, bulb: [0, 1.3, .1], glow: .55, col: 'wood', make(b) {
    const W = 1.8, D = .5, H = 2.55;
    for (const s of [-1, 1]) b.box(s * (W / 2 - .045), .06, 0, .09, H, D, K.wood, { r: .03 });
    b.box(0, .06, -D / 2 + .02, W - .06, H, .04, K.wood2, { r: .01 });
    [0.1, .72, 1.34, 1.94, 2.54].forEach(y => b.box(0, y, 0, W + (y > 2.5 ? .06 : -.08), .075, D + (y > 2.5 ? .05 : -.02), K.wood, { r: .028 }));
    legs(b, W / 2 - .1, D / 2 - .08, .1, K.wood, .05);
    books(b, -.8, .795, -.02, 1.05, 5); books(b, -.2, 1.415, -.02, 1.0, 11); books(b, -.8, 2.015, -.02, .72, 23); books(b, .1, .175, -.02, .7, 41);
    b.box(-.45, .175, 0, .62, .4, .36, K.a1, { r: .05 }); b.lathe(-.45, .3, .185, [[0, 0], [.05, 0], [.05, .03], [0, .03]], K.cream, { r: .01, seg: 14 });
    b.lathe(.55, .795, 0, [[0, 0], [.1, 0], [.17, .13], [.08, .32], [.1, .38], [0, .38]], K.a2, { r: .03, seg: 26 });
    b.lathe(-.55, 1.415, 0, [[0, 0], [.13, 0], [.15, .2], [0, .2]], K.pot, { r: .03, seg: 24 });
    for (let i = 0; i < 7; i++) b.at(-.55, 1.6, 0, () => b.leaf(.34, .055, .26, i % 2 ? K.leaf : K.leaf2), i * .9, -.7);
    b.lathe(.35, 2.015, 0, [[0, 0], [.09, 0], [.09, .04], [.03, .1], [.03, .2], [0, .2]], K.metal, { r: .012, seg: 20 }); b.ball(.35, 2.33, 0, .15, .15, .15, K.b4);
    b.box(-.5, 2.615, 0, .5, .2, .34, K.b3, { r: .04 }); b.box(-.46, 2.815, 0, .4, .15, .3, K.cream, { r: .035, ry: .12 });
    for (let i = 0; i < 9; i++) b.at(.55, 2.78, .02, () => b.leaf(.5 + (i % 3) * .14, .08, .62, i % 2 ? K.leaf2 : K.leaf), i * .7 + .2, -.35);
    b.lathe(.55, 2.615, .02, [[0, 0], [.13, 0], [.17, .18], [0, .18]], K.pot, { r: .03, seg: 24 });
  } },
  sideboard: { size: [2.3, .75], tall: 1.75, bulb: [.72, 1.42, .02], glow: 1.15, col: 'shade', make(b) {
    legs(b, .9, .2, .26, K.wood, .055);
    b.box(0, .24, 0, 2.15, .66, .62, K.wood2, { r: .06 });
    for (const s of [-1, 0, 1]) { b.box(s * .69, .31, .3, .64, .52, .05, s ? K.wood : K.cream, { r: .035 }); b.ball(s * .69 + (s || 1) * -.22, .57, .345, .035, .035, .03, K.metal); }
    b.box(-.55, .9, .02, .78, .15, .54, K.a2, { r: .035 });                                      // record player
    b.lathe(-.62, 1.05, .02, [[0, 0], [.235, 0], [.235, .018], [0, .018]], K.dark, { r: .006, seg: 40 }); b.lathe(-.62, 1.062, .02, [[0, 0], [.08, 0], [.08, .012], [0, .012]], K.a1, { r: .004, seg: 24 });
    b.tube([[-.27, 1.07, -.14], [-.27, 1.12, -.12], [-.33, 1.115, .06], [-.45, 1.09, .13]], .014 * b.S.fat, K.cream); b.lathe(-.27, 1.05, -.15, [[0, 0], [.045, 0], [.045, .05], [0, .05]], K.metal, { r: .01, seg: 14 });
    b.lathe(.72, .9, .02, [[0, 0], [.17, 0], [.13, .05], [.055, .12], [.05, .4], [0, .4]], K.cream, { r: .03, seg: 28 });   // mushroom lamp
    b.lathe(.72, 1.22, .02, [[0, .02], [.3, 0], [.33, .06], [.27, .22], [.13, .33], [0, .35]], K.shade, { r: .06, seg: 40 });
    b.lathe(.16, .9, .06, [[0, 0], [.09, 0], [.12, .12], [0, .12]], K.pot, { r: .02, seg: 22 }); b.ball(.16, 1.12, .06, .1, .13, .1, K.leaf); b.ball(.22, 1.22, .08, .05, .05, .05, K.chair);
  } },
  lamp: { size: [.8, .8], tall: 2.75, bulb: [0, 2.3, 0], glow: 1.5, col: 'shade', make(b) {
    b.lathe(0, 0, 0, [[0, 0], [.27, 0], [.25, .05], [.06, .1], [0, .1]], K.metal, { r: .02 });
    b.tube([[0, .08, 0], [0, 1, 0], [0, 2.05, 0]], .027 * b.S.fat, K.metal);
    b.lathe(0, 1.92, 0, [[0, .06], [.4, 0], [.42, .03], [.3, .66], [.27, .7], [0, .68]], K.shade, { r: .035, seg: 44 });
    b.ball(0, 2.66, 0, .04, .04, .04, K.metal);
  } },
  plant: { size: [1, 1], tall: 2.5, bulb: [0, .4, 0], glow: .85, col: 'pot', make(b) {
    b.lathe(0, 0, 0, [[0, 0], [.24, 0], [.38, .34], [.4, .56], [.35, .58], [.33, .5], [0, .5]], K.pot, { r: .035 });
    b.lathe(0, .16, 0, [[0, 0], [.318, 0], [.352, .08], [0, .08]], K.a1, { r: .012 });
    const R = rng(9);
    for (let i = 0; i < 15; i++) {
      const a = i * 2.399 + .4, h = .95 + i / 15 * 1.25, out = .22 + (1 - i / 15) * .32 + R() * .06, tip = [Math.cos(a) * out, h, Math.sin(a) * out];
      b.tube([[Math.cos(a) * .04, .48, Math.sin(a) * .04], [Math.cos(a) * out * .35, .5 + (h - .5) * .6, Math.sin(a) * out * .35], tip], .017 * b.S.fat, K.leaf2);
      b.at(tip[0], tip[1], tip[2], () => b.leaf(.62 + R() * .16, .21 + R() * .04, .42, i % 3 ? K.leaf : K.leaf2), Math.PI / 2 - a, -.25 + R() * .2);
    }
  } },
  pouf: { size: [1.1, 1.1], tall: .6, bulb: [0, .3, 0], glow: 1, col: 'pouf', make(b) {
    b.lathe(0, 0, 0, [[0, .02], [.38, .0], [.5, .12], [.53, .28], [.47, .44], [.3, .52], [0, .53]], K.pouf, { r: .09, seg: 48 });
    b.lathe(0, .235, 0, [[.5, 0], [.548, .0], [.548, .05], [.5, .05]], K.cream, { r: .02, seg: 48 }); b.lathe(0, .515, 0, [[0, 0], [.07, 0], [.05, .035], [0, .04]], K.cream, { r: .012, seg: 18 });
  } },
  cat: { size: [.9, .9], tall: .75, bulb: [0, .3, .1], glow: .8, col: 'cat', breathes: true, make(b) {
    b.ball(0, .235, -.06, .3, .245, .4, K.cat); b.ball(.0, .33, -.16, .235, .165, .26, K.cat2);
    b.ball(0, .2, .2, .23, .2, .2, K.cat);
    for (const s of [-1, 1]) { b.ball(s * .115, .06, .33, .08, .06, .13, K.cream); b.ball(s * .225, .13, -.18, .12, .13, .2, K.cat); }
    b.ball(0, .43, .3, .225, .19, .185, K.cat); b.ball(.1, .52, .28, .12, .1, .12, K.cat2); b.ball(0, .375, .445, .085, .058, .055, K.cream);
    for (const s of [-1, 1]) { b.at(s * .13, .55, .27, () => b.lathe(0, 0, 0, [[0, 0], [.075, 0], [.018, .15], [0, .155]], s > 0 ? K.cat2 : K.cat, { r: .016, seg: 14 }), 0, .05, -s * .24);
      b.tube([-1, -.6, -.2, .2, .6, 1].map(t => { const x = s * .1 + t * .046, y = .462 - (1 - t * t) * .026; return [x, y, .306 + .185 * Math.sqrt(1 - (x / .225) ** 2 - ((y - .43) / .19) ** 2)]; }), .0095 * Math.max(1.25, b.S.fat), K.dark); }
    b.ball(0, .405, .497, .02, .015, .014, K.a2);
    b.tube(Array.from({ length: 13 }, (_, i) => { const t = i / 12, a = -1.7 + t * 2.75; return [Math.cos(a) * (.37 + t * .02), .07, -.06 + Math.sin(a) * .44]; }), .062, K.cat, { taper: .25 });
  } },

  // ---------- new pieces
  futon: { size: [1.7, 2.5], tall: .75, bulb: [0, .3, .2], glow: 1, col: 'a2', make(b) {
    b.box(0, .02, 0, 1.66, .12, 2.46, K.wood, { r: .03 }); b.box(0, .13, 0, 1.5, .2, 2.3, K.cream, { r: .08, bulge: .4 });
    b.box(0, .27, .32, 1.58, .2, 1.66, K.a2, { r: .1, bulge: .9 }); b.box(0, .36, -.42, 1.56, .13, .34, K.cream, { r: .06, bulge: .5 });
    b.box(0, .3, -.86, .86, .24, .42, K.cushion, { r: .11, bulge: 1 }); b.box(0, .10, -1.2, 1.66, .62, .1, K.wood, { r: .04 });
  } },
  screen: { size: [2.5, .7], tall: 2.0, bulb: [0, 1.0, -.1], glow: .9, R: 1.05, col: 'b2', make(b) {
    for (let i = 0; i < 4; i++) b.at(-.90 + i * .60, .04, 0, () => { b.box(0, .02, 0, .56, 1.86, .035, K.b2, { r: .008 }); for (const s of [-1, 1]) b.box(s * .285, 0, 0, .04, 1.92, .06, K.trim, { r: .012 }); for (const y of [0, .62, 1.88]) b.box(0, y, 0, .57, .04, .06, K.trim, { r: .012 }); }, (i % 2 ? 1 : -1) * .42);
  } },
  column: { size: [.8, .8], tall: 2.6, bulb: [0, 1.15, 0], glow: 1.35, R: 1.15, col: 'cream', make(b) {
    b.lathe(0, 0, 0, [[0, 0], [.27, 0], [.27, .05], [0, .05]], K.metal, { r: .015 }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; b.tube([[Math.cos(a) * .2, .04, Math.sin(a) * .2], [Math.cos(a) * .16, .26, Math.sin(a) * .16]], .015, K.metal); }
    const w = t => [.225 + .05 * Math.sin(t * 9.4) * (1 - t * .4) + .02 * Math.sin(t * 23), .24 + t * 2.3]; b.rev(0, 0, 0, w, K.shade, { n: 60, seg: 36 }); b.lathe(0, 2.53, 0, [[0, 0], [w(1)[0] + .01, 0], [w(1)[0], .03], [0, .03]], K.metal, { r: .008, seg: 34 });
  } },
  moonlamp: { size: [1.2, 1.2], tall: 1.5, bulb: [0, .80, 0], glow: 1.5, R: .72, col: 'cream', make(b) {
    b.lathe(0, 0, 0, [[0, 0], [.34, 0], [.30, .07], [.12, .12], [0, .12]], K.wood, { r: .025 }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .5; b.tube([[Math.cos(a) * .1, .08, Math.sin(a) * .1], [Math.cos(a) * .3, .22, Math.sin(a) * .3], [Math.cos(a) * .42, .42, Math.sin(a) * .42]], .026, K.wood); }
    b.rev(0, .80, 0, t => { const a = (t - .5) * Math.PI; return [Math.max(.004, Math.cos(a) * .56), Math.sin(a) * .56]; }, K.cream, { n: 34, seg: 60 });
    for (const [a, y, r] of [[.5, .15, .10], [1.3, -.18, .13], [2.2, .22, .09], [3.1, -.05, .12], [4.1, .2, .10], [5.0, -.15, .11], [5.7, .30, .07], [2.7, -.3, .08]]) { const c = Math.sqrt(1 - (y / .56) ** 2), n = [Math.sin(a) * c, y / .56, Math.cos(a) * c]; b.at(n[0] * .553, .80 + n[1] * .553, n[2] * .553, () => b.lathe(0, 0, 0, [[0, 0], [r, .003], [r * .82, .016], [0, .006]], K.b3, { r: .01, seg: 22 }), a, Math.PI / 2 - Math.asin(y / .56)); }
  } },
  tea: { size: [1.7, 1.1], tall: .75, bulb: [-.3, .52, .05], glow: .8, R: .34, col: 'pot', make(b) {
    b.box(0, .26, 0, 1.6, .09, 1.0, K.wood2, { r: .035 }); for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(x * .66, 0, z * .38, .12, .28, .12, K.wood, { r: .025 });
    b.box(0, .35, 0, .5, .012, 1.02, K.a2, { r: .004 });
    b.lathe(-.3, .36, .05, [[0, 0], [.12, 0], [.19, .08], [.17, .19], [.08, .24], [0, .24]], K.pot, { r: .03, seg: 32 }); b.ball(-.3, .62, .05, .032, .028, .032, K.wood); b.tube([[-.13, .46, .05], [-.05, .50, .05], [-.01, .58, .05]], .028, K.pot, { taper: .35 }); b.tube([[-.42, .57, .05], [-.40, .72, .05], [-.30, .77, .05], [-.20, .72, .05], [-.18, .57, .05]], .014, K.wood);
    for (const [x, z] of [[.28, .22], [.46, -.14]]) { b.lathe(x, .36, z, [[0, 0], [.045, 0], [.075, .04], [.08, .10], [.065, .10], [.055, .04], [0, .035]], K.cream, { r: .008, seg: 22 }); b.lathe(x, .425, z, [[0, 0], [.066, 0], [0, .003]], K.leaf2, { r: .003, seg: 18, kind: 6 }); }
    b.lathe(.02, .36, -.28, [[0, 0], [.14, 0], [.16, .03], [0, .03]], K.b2, { r: .01, seg: 26 }); for (let i = 0; i < 3; i++) b.ball(.02 + Math.cos(i * 2.1) * .06, .42, -.28 + Math.sin(i * 2.1) * .06, .045, .04, .045, [K.chair2, K.cream, K.leaf][i]);
  } },
  zabuton: { size: [1.0, 1.0], tall: .3, bulb: [0, .1, 0], glow: .75, col: 'b2', make(b) { b.box(0, .01, 0, .92, .17, .92, K.b2, { r: .085, bulge: 1 }); b.ball(0, .235, 0, .035, .02, .035, K.a1); for (const x of [-1, 1]) for (const z of [-1, 1]) b.at(x * .43, .09, z * .43, () => b.leaf(.15, .035, .02, K.a1), Math.atan2(x, z)); } },
  parasol: { size: [1.6, 1.6], tall: 2.3, bulb: [0, 1.62, 0], glow: 1.3, R: .95, col: 'a2', make(b) {
    b.lathe(0, 0, 0, [[0, 0], [.27, 0], [.24, .08], [.05, .13], [0, .13]], K.metal, { r: .02 }); b.tube([[0, .1, 0], [0, 1.1, 0], [0, 2.12, 0]], .024, K.wood);
    b.sheet(112, 10, (a, t) => { const g = a * TAU, k = .5 + .5 * Math.cos(g * 14), r = .03 + t * .86; return [Math.sin(g) * r, 2.10 - Math.pow(t, 1.5) * .46 - (1 - k) * .022 * t, Math.cos(g) * r]; }, (a, t) => [a * 4, t * .9], K.a2, { edge: (a, t) => Math.max(Math.pow(t, 16), Math.pow(.5 + .5 * Math.cos(a * TAU * 14), 14) * .5) * .7 });
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; b.tube([[0, 1.55, 0], [Math.sin(a) * .42, 1.88, Math.cos(a) * .42]], .007, K.wood); } b.lathe(0, 2.06, 0, [[0, 0], [.08, 0], [.03, .1], [0, .11]], K.trim, { r: .01, seg: 20 });
  } },
  bonsai: { size: [1.1, .9], tall: 1.35, bulb: [0, .85, 0], glow: .55, R: .5, col: 'leaf', make(b) {
    b.box(0, 0, 0, .98, .34, .62, K.wood, { r: .03 }); b.box(0, .34, 0, .72, .16, .44, K.pot, { r: .04 }); b.box(0, .48, 0, .64, .04, .36, K.leaf2, { r: .015, kind: 6 });
    b.tube([[-.06, .5, 0], [-.14, .66, .02], [.02, .80, 0], [.10, .96, -.02], [.02, 1.1, 0]], .045, K.wood, { taper: .5 }); b.tube([[.0, .79, 0], [-.18, .86, .06], [-.28, .92, .06]], .025, K.wood, { taper: .5 }); b.tube([[.08, .93, 0], [.22, .96, .04], [.30, 1.0, .04]], .022, K.wood, { taper: .5 });
    const R = rng(3); for (const [x, y, z, r] of [[-.30, .95, .06, .19], [.32, 1.03, .04, .17], [.02, 1.18, 0, .23]]) for (let i = 0; i < 12; i++) { const a = i * 2.4, k = Math.sqrt(i / 12); b.at(x + Math.cos(a) * r * k * .5, y + R() * .05, z + Math.sin(a) * r * k * .5, () => b.leaf(.17, .065, .03, i % 3 ? K.leaf : K.leaf2), Math.PI / 2 - a, -.5 + k * .5); }
  } },
  foxlamp: { size: [.95, 1.1], tall: 1.05, bulb: [0, .40, 0], glow: 1.3, R: .46, col: 'pouf', make(b) {
    b.rev(0, 0, -.06, t => [[.20, .27, .29, .25, .18, .13][Math.min(5, Math.floor(t * 5))] * (1 - (t * 5 % 1)) + [.20, .27, .29, .25, .18, .13][Math.min(5, Math.floor(t * 5) + 1)] * (t * 5 % 1), .01 + t * .56], K.pouf, { n: 25, seg: 40 }); b.ball(0, .30, .13, .16, .20, .10, K.cream);
    b.ball(0, .68, .02, .235, .19, .20, K.pouf); b.at(0, .635, .15, () => b.lathe(0, 0, 0, [[0, 0], [.105, 0], [.03, .15], [0, .165]], K.cream, { r: .02, seg: 22 }), 0, Math.PI / 2); b.ball(0, .640, .315, .026, .022, .022, K.dark);
    for (const s of [-1, 1]) { b.at(s * .135, .80, .0, () => { b.lathe(0, 0, 0, [[0, 0], [.085, 0], [.02, .17], [0, .19]], K.pouf, { r: .015, seg: 18 }); b.at(0, .02, .045, () => b.lathe(0, 0, 0, [[0, 0], [.045, 0], [.01, .10], [0, .11]], K.a2, { r: .008, seg: 14 }), 0, -.25); }, 0, 0, -s * .22); b.tube([-1, -.5, 0, .5, 1].map(t => { const x = s * .11 + t * .04, y = .70 - (1 - t * t) * .026; return [x, y, .02 + .206 * Math.sqrt(1 - (x / .235) ** 2 - ((y - .68) / .19) ** 2)]; }), .010, K.dark); b.ball(s * .1, .05, .19, .065, .05, .09, K.cream); }
    b.tube([[.16, .10, -.20], [.32, .12, -.08], [.38, .15, .10], [.34, .17, .24]], .095, K.pouf, { taper: .3 }); b.ball(.335, .175, .26, .068, .068, .085, K.cream);
  } },
  fishbowl: { size: [.9, .9], tall: 1.15, bulb: [0, .78, 0], glow: 1.0, R: .34, col: 'curtain', make(b) {
    b.lathe(0, 0, 0, [[0, 0], [.27, 0], [.22, .06], [.17, .40], [.25, .46], [.25, .50], [0, .50]], K.wood, { r: .025 }); b.rev(0, .50, 0, t => { const a = -1.25 + t * 2.25; return [Math.cos(a) * .33, .31 + Math.sin(a) * .32]; }, K.curtain, { n: 22, seg: 44 }); b.lathe(0, 1.06, 0, [[.15, 0], [.21, .002], [.21, .035], [.15, .037]], K.cream, { r: .01, seg: 34 });
    for (const [a, y, s] of [[.5, .82, 1], [-.75, .70, -1], [2.4, .8, 1]]) b.at(Math.sin(a) * .318, y, Math.cos(a) * .318, () => { b.ball(0, 0, 0, .068, .042, .022, K.sofa); b.at(-s * .055, 0, 0, () => b.leaf(.08, .038, 0, K.sofa), -s * Math.PI / 2); b.ball(s * .038, .012, .018, .009, .009, .006, K.dark); }, a);
  } },

  // ---------- seats
  stool: { size: [.8, .8], tall: .6, bulb: [0, .24, 0], glow: .9, col: 'b1', make(b) {
    b.lathe(0, 0, 0, [[0, 0], [.31, 0], [.31, .04], [0, .04]], K.wood, { r: .012, seg: 32 });
    b.sheet(112, 7, (a, t) => { const g = a * TAU, k = .5 + .5 * cos(g * 14), r = .30 - .045 * sin(PI * t) + .035 * k; return [sin(g) * r, .04 + t * .36, cos(g) * r]; }, (a, t) => [a * 1.9, t * .36], K.b1, { edge: a => pow(.5 + .5 * cos(a * TAU * 14), 10) * .7 });
    b.lathe(0, .39, 0, [[0, 0], [.33, 0], [.36, .05], [.30, .12], [0, .14]], K.cream, { r: .035, seg: 40 }); b.ball(0, .535, 0, .03, .016, .03, K.a2);
  } },
  bench: { size: [2.1, .75], tall: .65, bulb: [0, .42, 0], glow: .7, R: 1.1, col: 'b3', make(b) {
    b.box(0, .30, 0, 2.0, .085, .60, K.wood2, { r: .03 }); for (const s of [-1, 1]) { b.box(s * .78, 0, 0, .09, .31, .50, K.wood, { r: .025 }); b.box(s * .78, .10, 0, .05, .06, .40, K.wood, { r: .015 }); } b.box(0, .13, 0, 1.52, .055, .05, K.wood, { r: .015 });
    for (const s of [-1, 1]) { b.box(s * .47, .385, 0, .84, .13, .54, K.b3, { r: .06, bulge: .8 }); b.ball(s * .47, .535, 0, .026, .014, .026, K.a2); }
  } },
  rocker: { size: [1.2, 1.5], tall: 1.5, bulb: [0, .85, -.2], glow: .9, R: .8, col: 'b4', rocks: true, make(b) {
    const arc = Array.from({ length: 15 }, (_, i) => { const a = (i / 14 - .5) * 1.25; return [sin(a) * 1.15, 1.15 - cos(a) * 1.15 + .035]; });
    for (const s of [-1, 1]) { b.tube(arc.map(p => [s * .42, p[1], p[0]]), .032, K.wood); b.tube([[s * .42, .07, .32], [s * .42, .40, .34], [s * .43, .70, .36]], .028, K.wood); b.tube([[s * .42, .07, -.30], [s * .42, .5, -.36], [s * .41, 1.0, -.50], [s * .40, 1.36, -.60]], .030, K.wood); b.box(s * .44, .69, -.03, .085, .045, .80, K.wood2, { r: .018 }); }
    b.box(0, .36, 0, .86, .07, .78, K.wood2, { r: .025 }); b.box(0, .425, .02, .74, .13, .68, K.cushion, { r: .06, bulge: .9 });
    b.at(0, .52, -.40, () => { b.box(0, 0, 0, .76, .80, .05, K.b4, { r: .02, bulge: .4 }); for (const y of [-.02, .80]) b.box(0, y, 0, .86, .06, .07, K.wood, { r: .02 }); b.box(0, .10, .055, .50, .36, .12, K.cream, { r: .055, bulge: 1 }); }, 0, -.24);
  } },
  kotatsu: { size: [2.7, 2.7], tall: .8, bulb: [0, .22, 0], glow: 1.05, R: .95, col: 'a2', make(b) {
    const sq = g => pow(pow(abs(cos(g)), 5) + pow(abs(sin(g)), 5), -.2);
    b.rev(0, 0, 0, (t, a) => { const k = sq(a), fold = cos(a * 20) * .020 * (1 - t), r = (1.02 - .38 * pow(t, .55)); return [r * k * (1 + fold), .035 + t * .40 + pow(max(0, k - 1), 2) * .2 * (1 - t)]; }, K.a2, { n: 12, seg: 132, edge: (t, a) => max(0, cos(a * 20)) * (1 - t) * .4 });
    b.rev(0, 0, 0, (t, a) => { const k = sq(a), r = 1.035 - t * .055; return [r * k * (1 + cos(a * 20) * .020 * (1 - t * .1)), .030 + t * .065]; }, K.b3, { n: 2, seg: 132 });
    b.box(0, .435, 0, 1.30, .085, 1.30, K.wood2, { r: .035 });
    b.lathe(.12, .52, -.08, [[0, 0], [.12, 0], [.22, .09], [.20, .10], [0, .05]], K.b2, { r: .012, seg: 32 }); for (let i = 0; i < 5; i++) { const a = i * 1.6; b.ball(.12 + cos(a) * (i < 4 ? .085 : 0), i < 4 ? .60 : .68, -.08 + sin(a) * (i < 4 ? .085 : 0), .062, .055, .062, K.cat2); } b.at(.12, .73, -.08, () => b.leaf(.09, .03, .01, K.leaf), .6, -.3);
    b.lathe(-.36, .52, .24, [[0, 0], [.05, 0], [.075, .11], [.065, .11], [0, .07]], K.cream, { r: .008, seg: 22 });
    for (let i = 0; i < 4; i++) b.at(sin(i * PI / 2) * 1.09, .01, cos(i * PI / 2) * 1.09, () => b.box(0, 0, 0, .50, .10, .42, K.b2, { r: .045, bulge: .8 }), i * PI / 2);
  } },
  tub: { size: [1.8, 1.8], tall: .95, bulb: [0, .55, 0], glow: .75, R: .8, col: 'curtain', make(b) {
    b.sheet(120, 6, (a, t) => { const g = a * TAU, k = pow(abs(cos(g * 10)), .35), r = .74 + t * .08 + k * .016; return [sin(g) * r, .03 + t * .68, cos(g) * r]; }, (a, t) => [t * .7, a * 5], K.wood2, { edge: a => -pow(1 - abs(cos(a * TAU * 10)), 6) });
    b.lathe(0, 0, 0, [[0, 0], [.72, 0], [.74, .06], [0, .06]], K.wood, { r: .02, seg: 56 }); b.lathe(0, .67, 0, [[.72, 0], [.86, .0], [.86, .065], [.72, .065]], K.wood, { r: .02, seg: 60 });
    for (const y of [.16, .48]) b.lathe(0, y, 0, [[.74, 0], [.795 + y * .08, 0], [.795 + y * .08, .055], [.74, .055]], K.metal, { r: .010, seg: 60 });
    b.lathe(0, .50, 0, [[0, 0], [.77, 0], [.77, .055], [0, .055]], K.curtain, { r: .008, seg: 56, kind: 6 });
    for (const [x, z, r] of [[-.42, .30, .11], [-.50, .14, .075], [.40, -.42, .10], [.52, -.28, .07], [.30, -.52, .06]]) b.ball(x, .57, z, r, r * .75, r, K.cream);
    b.at(.42, .60, .34, () => { b.ball(0, 0, 0, .085, .06, .11, K.pouf); b.ball(0, .085, .06, .05, .05, .05, K.pouf); b.ball(0, .075, .115, .022, .010, .024, K.a2); b.at(0, .02, -.09, () => b.leaf(.07, .03, -.05, K.pouf), PI, -.4); }, -.7);
    b.sheet(6, 18, (s, t) => { const a = (t - .5) * 2, o = .79 + (abs(a) < .22 ? a * .35 : Math.sign(a) * .085), y = .745 - max(0, abs(a) - .22) * .40; return [-o * cos((s - .5) * .42 + .5), y, -o * sin((s - .5) * .42 + .5)]; }, (s, t) => [s * .3, t * .9], K.b1, { edge: (s, t) => pow(abs(t * 2 - 1), 10) * .6 });
  } },

  // ---------- lights
  tealight: { size: [.6, .6], tall: .75, bulb: [0, .30, 0], glow: 1.05, R: .40, col: 'shade', make(b) {
    b.box(0, 0, 0, .44, .06, .44, K.wood, { r: .018 }); b.box(0, .07, 0, .33, .40, .33, K.shade, { r: .03, bulge: .35 }); for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(x * .17, .05, z * .17, .035, .44, .035, K.wood, { r: .010 });
    b.box(0, .48, 0, .44, .045, .44, K.wood, { r: .016 }); b.tube(Array.from({ length: 11 }, (_, i) => { const a = i / 10 * PI; return [cos(a) * .13, .52 + sin(a) * .15, 0]; }), .013, K.metal);
  } },

  // ---------- tables and things to read
  books: { size: [.75, .75], tall: .7, bulb: [0, .3, 0], glow: .5, col: 'b1', make(b) {
    [[.56, .09, .42, K.b2, .1], [.52, .075, .40, K.a1, -.22], [.48, .10, .38, K.b4, .32], [.46, .07, .35, K.b1, -.05]].reduce((y, [w, h, d, c, r]) => { b.at(0, y, 0, () => { b.box(0, 0, 0, w, h, d, c, { r: .014 }); b.box(.012, .014, .010, w - .02, h - .028, d - .006, K.cream, { r: .006 }); }, r); return y + h; }, 0);
    b.at(.0, .345, .02, () => { for (const s of [-1, 1]) { b.at(s * .012, 0, 0, () => { b.box(s * .115, 0, 0, .23, .016, .30, K.a2, { r: .005 }); b.box(s * .105, .015, 0, .205, .022, .275, K.cream, { r: .008, bulge: .2 }); for (let i = 0; i < 4; i++) b.box(s * .105, .036, -.085 + i * .052, .14 - (i === 3 ? .05 : 0), .004, .010, K.dark, { r: .002 }); }, 0, 0, s * .15); } }, .35);
  } },
  desk: { size: [1.6, .95], tall: .95, bulb: [-.54, .66, -.16], glow: 1.1, R: .30, col: 'shade', make(b) {
    b.box(0, .34, 0, 1.52, .075, .84, K.wood2, { r: .03 }); for (const s of [-1, 1]) { b.box(s * .66, 0, 0, .075, .35, .70, K.wood, { r: .022 }); } b.box(0, .20, -.30, 1.28, .15, .045, K.wood, { r: .018 }); b.box(.34, .22, .20, .52, .13, .36, K.wood, { r: .02 }); b.ball(.34, .285, .39, .024, .024, .020, K.metal);
    b.lathe(-.54, .415, -.16, [[0, 0], [.10, 0], [.08, .03], [.022, .05], [.022, .17], [0, .17]], K.metal, { r: .010, seg: 22 }); b.lathe(-.54, .56, -.16, [[0, .02], [.155, 0], [.165, .03], [.09, .20], [0, .21]], K.shade, { r: .025, seg: 32 });
    b.at(.02, .418, .06, () => { b.box(0, 0, 0, .40, .006, .40, K.a2, { r: .002, kind: 6 }); b.at(0, .008, 0, () => b.sheet(6, 6, (s, t) => { const x = (s - .5) * .37, z = (t - .5) * .37, k = max(0, x + z - .10); return [x - k * .55, k * .75, z - k * .55]; }, (s, t) => [s * .37, t * .37], K.cream)); }, .12);
    [[K.b2, .3], [K.b3, -.12], [K.chair, .18], [K.leaf, 0]].forEach(([c, r], i) => b.at(.50, .416 + i * .013, -.18, () => b.box(0, 0, 0, .24, .012, .24, c, { r: .003, kind: 6 }), r));
    b.at(.47, .425, .22, () => paperCrane(b, .62, K.b1, K.cream), -.8); b.at(-.30, .425, .28, () => paperCrane(b, .42, K.pouf, K.cream), .9);
  } },

  // ---------- living things
  vase: { size: [.65, .65], tall: 1.6, bulb: [0, .22, 0], glow: .8, R: .36, col: 'b2', make(b) {
    b.lathe(0, 0, 0, [[0, 0], [.13, 0], [.21, .13], [.20, .28], [.09, .44], [.12, .52], [.09, .52], [0, .40]], K.b2, { r: .03, seg: 40 }); b.lathe(0, .19, 0, [[.17, 0], [.216, .004], [.214, .035], [.17, .04]], K.a1, { r: .008, seg: 40 });
    const R = rng(21); for (const [a, h, o] of [[.4, 1.50, .30], [2.5, 1.22, .34], [4.4, 1.02, .30]]) { const P = [[0, .42, 0], [sin(a) * o * .22, .42 + (h - .42) * .4, cos(a) * o * .22], [sin(a) * o * .42, .42 + (h - .42) * .72, cos(a) * o * .5], [sin(a) * o, h, cos(a) * o]]; b.tube(P, .015, K.wood, { taper: .5 });
      for (let i = 0; i < 8; i++) { const t = .30 + i / 8 * .72, k = min(2.99, t * 3), q = Math.floor(k), f = k - q, c = [0, 1, 2].map(j => P[q][j] + (P[q + 1][j] - P[q][j]) * f), g = i * 2.4 + a; b.at(c[0] + sin(g) * .035, c[1], c[2] + cos(g) * .035, () => { if (i % 4 === 3) b.leaf(.12, .04, .02, K.leaf); else { for (let p = 0; p < 5; p++) b.at(0, 0, 0, () => b.leaf(.066, .030, -.014, i % 3 ? K.chair2 : K.cream), p / 5 * TAU, -.35); b.ball(0, .012, 0, .015, .013, .015, K.a1); } }, g, .55 + R() * .4); } }
  } },
  wishtree: { size: [1.2, 1.2], tall: 2.9, bulb: [0, .28, 0], glow: .85, R: .46, col: 'b3', make(b) {
    b.lathe(0, 0, 0, [[0, 0], [.27, 0], [.36, .20], [.36, .40], [.31, .42], [.29, .36], [0, .36]], K.b3, { r: .03, seg: 44 }); b.lathe(0, .22, 0, [[.30, 0], [.372, .004], [.370, .045], [.30, .05]], K.a2, { r: .010, seg: 44 });
    const R = rng(5); BAMBOO.forEach(([a, h, o], n) => { const P = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [sin(a) * (.05 + o * t * t), .34 + (h - .34) * t, cos(a) * (.05 + o * t * t)]; }); b.tube(P, .034 - n * .004, K.leaf2, { taper: .55 }); for (let i = 1; i < 8; i++) b.at(P[i][0], P[i][1] - .012, P[i][2], () => b.lathe(0, 0, 0, [[0, 0], [.040 - n * .004 - i * .002, 0], [.040 - n * .004 - i * .002, .024], [0, .024]], K.leaf, { r: .005, seg: 14 }));
      for (let i = 3; i < 9; i++) for (let k = 0; k < 3; k++) { const g = i * 2.1 + k * 2.09 + n; b.at(P[i][0], P[i][1], P[i][2], () => { b.leaf(.34 + R() * .14, .048, .16 + R() * .08, k % 2 ? K.leaf : K.leaf2); b.at(0, 0, 0, () => b.leaf(.26, .040, .10, K.leaf), .55, .1); }, g, -.15 + R() * .5); } });
  } },

  // ---------- things to play
  chimes: { size: [1.2, .55], tall: 1.85, bulb: [0, 1.05, 0], glow: .55, R: .7, col: 'b2', make(b) {
    for (const s of [-1, 1]) { b.box(s * .50, 0, 0, .08, 1.62, .08, K.wood, { r: .022 }); b.box(s * .50, 0, 0, .13, .07, .46, K.wood, { r: .022 }); } b.tube([[-.68, 1.60, 0], [-.35, 1.655, 0], [0, 1.67, 0], [.35, 1.655, 0], [.68, 1.60, 0]], .045, K.wood);
    [K.a2, K.b3, K.b2, K.chair, K.leaf].forEach((c, i) => { const x = -.34 + i * .17, l = .30 + (4 - i) * .095; b.tube([[x, 1.64, 0], [x, 1.44, 0]], .005, K.dark); b.lathe(x, 1.44 - l, 0, [[.030, 0], [.043, .004], [.043, l - .01], [.0, l]], c, { r: .008, seg: 18, kind: 1 }); b.tube([[x, 1.44 - l, 0], [x, 1.36 - l, 0]], .004, K.dark); b.at(x, 1.36 - l, 0, () => b.box(0, -.13, 0, .062, .13, .006, K.cream, { r: .002 }), i * .5 - 1); });
  } },
  drum: { size: [1.35, 1.15], tall: 1.45, bulb: [0, .82, 0], glow: .95, R: .62, col: 'a2', make(b) {
    b.at(0, .82, -.42, () => { b.lathe(0, 0, 0, [[0, 0], [.42, 0], [.505, .20], [.535, .42], [.505, .64], [.42, .84], [0, .84]], K.a2, { r: .02, seg: 60 }); for (const y of [.035, .765]) b.lathe(0, y, 0, [[.40, 0], [.475, .0], [.475, .045], [.40, .045]], K.metal, { r: .010, seg: 56 }); b.lathe(0, .835, 0, [[0, 0], [.43, 0], [.43, .035], [0, .04]], K.cream, { r: .012, seg: 56 });
      for (let i = 0; i < 3; i++) b.at(0, .876, 0, () => { b.lathe(0, 0, -.115, [[0, 0], [.070, 0], [.070, .008], [0, .008]], K.dark, { r: .003, seg: 24 }); b.tube([[-.05, .004, -.115], [-.115, .004, -.06], [-.145, .004, .02]], .022, K.dark, { taper: .85 }); }, i / 3 * TAU);
      for (let i = 0; i < 18; i++) for (const y of [.105, .74]) { const a = i / 18 * TAU; b.ball(sin(a) * .468, y, cos(a) * .468, .018, .018, .018, K.a1); } }, 0, PI / 2);
    for (const s of [-1, 1]) for (const z of [-.24, .24]) b.tube([[s * .56, .03, z], [s * .40, .40, z], [s * .30, .52, z]], .042, K.wood); for (const s of [-1, 1]) b.box(s * .56, 0, 0, .11, .08, .78, K.wood, { r: .025 }); b.box(0, .20, 0, .92, .07, .07, K.wood, { r: .02 });
    for (const s of [-1, 1]) b.tube([[s * .50, .10, .38], [s * .42, .55, .47]], .021, K.wood2);
  } },
  koto: { size: [2.6, .9], tall: .65, bulb: [0, .38, 0], glow: .85, R: 1.2, col: 'pot', make(b) {
    for (const s of [-1, 1]) { b.box(s * .90, 0, 0, .10, .27, .56, K.wood, { r: .025 }); b.box(s * .90, 0, 0, .20, .05, .62, K.wood, { r: .018 }); }
    b.sheet(20, 36, (s, t) => { const x = (t - .5) * 2.4, a = (s - .5) * 1.5, end = 1 - pow(abs(t * 2 - 1), 14) * .25; return [x, .33 + cos(a) * .115 * end - .02, sin(a) / sin(.75) * .27 * end]; }, (s, t) => [t * 2.4, s * .6], K.wood2, { edge: (s, t) => max(pow(abs(s * 2 - 1), 10), pow(abs(t * 2 - 1), 24)) * .7 });
    b.box(0, .255, 0, 2.36, .12, .52, K.wood, { r: .03 }); for (const s of [-1, 1]) b.box(s * 1.13, .30, 0, .10, .135, .50, K.a2, { r: .03 });
    for (let i = 0; i < 9; i++) { const z = (i - 4) * .052, y = .455 - z * z * .9, bx = -.55 + i * .105; b.tube([[-1.09, y, z], [bx, y + .055, z], [1.09, y, z]], .0045, K.cream); b.at(bx, y - .012, z, () => b.lathe(0, 0, 0, [[0, 0], [.026, 0], [.007, .058], [0, .062]], K.b3, { r: .004, seg: 10 })); }
    b.box(-.3, .262, .268, .62, .09, .012, K.pot, { r: .004, kind: 6 }); b.box(.55, .262, .268, .62, .09, .012, K.pot, { r: .004, kind: 6 });
  } },

  // ---------- in public places, not for sale
  board: { size: [1.7, .5], tall: 2.3, bulb: [0, 1.2, .1], glow: .7, R: 1, col: 'cream', make(b) {
    for (const s of [-1, 1]) b.box(s * .72, 0, 0, .10, 1.95, .10, K.wood, { r: .025 }); b.box(0, .72, 0, 1.40, 1.02, .07, K.wood2, { r: .02 }); b.box(0, 1.72, 0, 1.44, .07, .10, K.wood, { r: .02 });
    b.at(0, 1.92, 0, () => { for (const s of [-1, 1]) b.at(0, 0, 0, () => b.box(0, 0, .19, 1.90, .05, .42, K.a2, { r: .018 }), s > 0 ? 0 : PI, .42); b.box(0, .05, 0, 1.96, .08, .10, K.wood, { r: .025 }); });
    [[-.44, 1.28, .34, .36, K.cream, .06], [-.02, 1.33, .30, .30, K.b3, -.05], [.40, 1.24, .32, .40, K.cream, .03], [-.40, .82, .30, .34, K.chair2, -.07], [.02, .80, .36, .42, K.cream, .04], [.45, .80, .26, .32, K.pot, -.04]].forEach(([x, y, w, h, c, r]) => b.at(x, y, .04, () => { b.box(0, 0, 0, w, h, .012, c, { r: .003, kind: 6 }); for (let i = 0; i < 3; i++) b.box(-.02, h * (.70 - i * .2), .010, w * (.62 - i * .1), .018, .006, K.dark, { r: .002 }); b.ball(0, h - .04, .018, .020, .020, .012, K.a2); }, 0, 0, r));
  } },
  torii: { size: [2.6, .5], tall: 3.0, bulb: [0, 1.4, -.1], glow: .3, R: 1.3, col: 'a2', make(b) {
    for (const s of [-1, 1]) { b.lathe(s * .88, 0, 0, [[0, 0], [.17, 0], [.16, .16], [.095, .18], [.088, 2.55], [0, 2.55]], K.a2, { r: .02, seg: 28, kind: 1 }); b.lathe(s * .88, 0, 0, [[0, 0], [.175, 0], [.168, .15], [0, .16]], K.dark, { r: .02, seg: 28 }); }
    b.box(0, 1.98, 0, 2.10, .13, .11, K.a2, { r: .03, kind: 6 }); b.box(0, 2.10, .0, .20, .36, .09, K.b3, { r: .02 });
    b.sheet(40, 6, (s, t) => { const x = (s - .5) * 2.62, g = t * TAU, up = pow(abs(s - .5) * 2, 2.6) * .16; return [x, 2.52 + up + sin(g) * .085, cos(g) * .10]; }, (s, t) => [s * 2.6, t * .6], K.a2); b.sheet(40, 6, (s, t) => { const x = (s - .5) * 2.76, g = t * TAU, up = pow(abs(s - .5) * 2, 2.6) * .17; return [x, 2.635 + up + sin(g) * .055, cos(g) * .14]; }, (s, t) => [s * 2.7, t * .6], K.dark);
    b.tube(Array.from({ length: 21 }, (_, i) => { const t = i / 20; return [(t - .5) * 1.62, 1.90 - sin(t * PI) * .16, .09]; }), .030, K.wood2); for (const x of [-.42, 0, .42]) b.at(x, 1.90 - sin((x / 1.62 + .5) * PI) * .16 - .03, .10, () => { for (const [q, w] of [[0, 0], [.03, -.13], [-.005, -.25]]) b.box(q, w - .13, 0, .085, .14, .008, K.cream, { r: .002, kind: 6 }); });
  } },
};

// a folded crane, standing on whatever is under it
export function paperCrane(b, k, slot, slot2) {
  b.at(0, 0, 0, () => { b.m = b.m.map((v, i) => i < 9 ? v * k : v);
    b.sheet(4, 8, (u, t) => [(u - .5) * .13 * sin(PI * t), .03 + abs(u - .5) * .10 * sin(PI * t), (t - .5) * .30], (u, t) => [u * .1, t * .3], slot);
    craneWings(b, slot); b.tube([[0, .05, .12], [0, .17, .20], [0, .25, .225]], .015, slot, { taper: .5 }); b.tube([[0, .25, .225], [0, .225, .30]], .012, slot2, { taper: .8 }); b.tube([[0, .05, -.12], [0, .20, -.30]], .017, slot, { taper: .85 }); });
}
const craneWings = (b, slot, sides = [-1, 1]) => { for (const s of sides) b.sheet(6, 8, (u, t) => [s * t * .32, .06 + t * .16 - pow(t, 3) * .05, (u - .5) * .19 * (1 - t * .92) - t * .03], (u, t) => [u * .19, t * .32], slot, { edge: (u, t) => pow(abs(u * 2 - 1), 8) * .5 }); };
const BAMBOO = [[.5, 2.75, .34], [2.7, 2.35, .42], [4.7, 2.0, .44]];

// Extra shapes a piece can grow: blossoms after five waterings, and paper wishes on the wish tree.
export const EXTRAS = {
  bloomplant(b) { const R = rng(9); for (let i = 0; i < 15; i++) { const a = i * 2.399 + .4, h = .95 + i / 15 * 1.25, o = .22 + (1 - i / 15) * .32 + R() * .06; R(); R(); R(); if (i % 3 !== 1) continue; b.at(cos(a) * o * .8, h + .10, sin(a) * o * .8, () => flower(b, 1.7, K.chair2, K.a1), a, .3); } },
  bloombonsai(b) { const R = rng(3); for (const [x, y, z, r] of [[-.30, 1.0, .06, .19], [.32, 1.08, .04, .17], [.02, 1.24, 0, .23]]) for (let i = 0; i < 6; i++) { const a = i * 2.4 + 1, k = sqrt((i + .5) / 6); b.at(x + cos(a) * r * k, y + R() * .03, z + sin(a) * r * k, () => flower(b, .85, i % 2 ? K.chair2 : K.chair, K.a1), a, .35 * k); } },
  strip(b) { b.tube([[0, 0, 0], [0, -.07, 0]], .003, K.dark); b.box(0, -.33, 0, .085, .26, .006, K.cream, { r: .002, kind: 6 }); for (let i = 0; i < 3; i++) b.box(.012 * (i - 1), -.30, .004, .008, .17 - i * .03, .003, K.dark, { r: .001 }); },
  cranebody(b) { paperCraneBody(b); }, wingL(b) { craneWings(b, K.cream, [-1]); }, wingR(b) { craneWings(b, K.cream, [1]); },
  letter(b) { b.at(0, .02, 0, () => { b.box(0, 0, 0, .46, .022, .32, K.cream, { r: .008, bulge: .1 }); b.sheet(8, 5, (s, t) => { const x = (s - .5) * .44 * (1 - t * .98); return [x, .026 + sin(t * PI) * .02, -.15 + t * .19]; }, (s, t) => [s * .4, t * .2], K.chair2); b.lathe(0, .026, .045, [[0, 0], [.036, 0], [.032, .016], [0, .018]], K.a2, { r: .006, seg: 20 }); }); },
};
const paperCraneBody = b => { b.sheet(4, 8, (u, t) => [(u - .5) * .13 * sin(PI * t), .03 + abs(u - .5) * .10 * sin(PI * t), (t - .5) * .30], (u, t) => [u * .1, t * .3], K.cream); b.tube([[0, .05, .12], [0, .17, .20], [0, .25, .225]], .015, K.cream, { taper: .5 }); b.tube([[0, .25, .225], [0, .225, .30]], .012, K.a2, { taper: .8 }); b.tube([[0, .05, -.12], [0, .20, -.30]], .017, K.cream, { taper: .85 }); };
const flower = (b, k, slot, mid) => { for (let p = 0; p < 5; p++) b.at(0, 0, 0, () => b.leaf(.075 * k, .034 * k, -.012, slot), p / 5 * TAU, -.35); b.ball(0, .014 * k, 0, .020 * k, .016 * k, .020 * k, mid); };
// where wishes hang: twelve places on the bamboo
export const WISH_SPOTS = Array.from({ length: 12 }, (_, i) => { const [a, h, o] = BAMBOO[i % 3], t = .52 + ((i * .37) % 1) * .42, g = i * 2.1; return [sin(a) * (.05 + o * t * t) + sin(g) * .17, .34 + (h - .34) * t - .03, cos(a) * (.05 + o * t * t) + cos(g) * .17, g]; });
Object.assign(THINGS, MORE); Object.assign(EXTRAS, GROWN);
