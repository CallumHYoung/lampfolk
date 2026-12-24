// The pond around everything: rafts, lily pads, lotus flowers and little drifting lights.
import { TAU } from './mesh.js';
import { K } from './palette.js';
import { sin, cos, pow } from './maths.js';

export const WET = -.355, LOW = .20; // how deep a raft sits
export const DECOR = {
  raft: b => { b.lathe(0, -.36, 0, [[0, 0], [.90, 0], [.97, .30], [0, .30]], K.trim, { r: .03, seg: 80 }); b.lathe(0, -.075, 0, [[0, 0], [1.02, 0], [1.02, .055], [0, .055]], K.wood, { r: .025, seg: 80 }); b.lathe(0, -.03, 0, [[0, 0], [.93, 0], [.93, .03], [0, .03]], K.floor, { r: .006, seg: 80, kind: 3 }); },
  lily: b => { b.sheet(48, 8, (a, t) => { const g = .22 + a * (TAU - .44), r = t * (1 + .02 * sin(g * 9)); return [sin(g) * r, .02 + pow(t, 6) * .045 - .02 * (1 - t), cos(g) * r]; }, (a, t) => [a * 1.6, t], K.leaf2, { edge: (a, t) => pow(t, 12) * .7 }); },
  lotus: b => { for (let k = 0; k < 3; k++) for (let i = 0; i < 8; i++) b.at(0, .03 + k * .02, 0, () => b.leaf(.34 - k * .06, .085, .09, k === 1 ? K.chair2 : K.chair), (i + k * .5) / 8 * TAU, -.35 - k * .42); b.ball(0, .12, 0, .06, .05, .06, K.a1); },
  boat: b => { b.box(0, -.02, 0, .46, .06, .46, K.wood, { r: .02 }); b.box(0, .04, 0, .34, .36, .34, K.shade, { r: .03, bulge: .3 }); for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(x * .17, .04, z * .17, .03, .38, .03, K.trim, { r: .008 }); for (const s of [-1, 1]) { b.box(0, .39, s * .17, .37, .03, .03, K.trim, { r: .008 }); b.box(s * .17, .39, 0, .03, .03, .37, K.trim, { r: .008 }); } },
};
