// One lampfolk: takes a look (just numbers), builds only the parts it names, hangs them on the shared skeleton and moves it.
import { Mesh, FLOATS } from './mesh.js';
import { mixN, mixV, sin, cos, abs, min, max, pow, PI, M4 } from './maths.js';
import { C, PMAT, HAND, HEADS, EYES, MOUTHS, CHEEKS, HAIR, TOPS, UNDER, hatLift, OUTFITS, HANDY, SLEEVES, SHOES, NECKS, BACKS, HELD, DYES, GLOWS, lookColours } from './people.js';

export const NEEDS = { head: 'head eyes top', hair: 'head top', top: 'head top', eyes: 'eyes', mouth: 'head', cheeks: 'head', outfit: 'body leg', sleeves: 'armL armR', shoes: 'leg', neck: 'body', back: 'body sideL sideR tail', held: 'held spin', tall: 'leg' };
export function folkParts(d, only) {
  const H = HEADS[d.head][1](), O = OUTFITS[d.outfit][1](), B = BACKS[d.back][1], X = HELD[d.held][1], s = H.s;
  const mk = fn => { if (!fn) return null; const b = new Mesh(HAND, PMAT); fn(b); return b.i.length ? b : null; }, ey = H.face + .022 * s;
  let lift = null;
  const make = {
    head: () => mk(b => { H.draw(b); H.extra?.(b, H); MOUTHS[d.mouth][1](b, H, H.face - .078 * s, s * 1.12); for (const q of [-1, 1]) CHEEKS[d.cheeks][1](b, H, q, q * .188 * s, H.face - .056 * s, s * 1.08); if (!H.noHair) HAIR[d.hair][1](b, H, d.top > 0 && TOPS[d.top][0] !== 'Flower crown' && !/ears|Antlers/.test(TOPS[d.top][0])); lift = hatLift(d.top, H, b.v); }),
    eyes: () => mk(b => { for (const q of [-1, 1]) EYES[d.eyes][1](b, H, q, q * .108 * s, ey, s * 1.12); }),
    top: () => mk(b => { if (lift === null) make.head(); const up = UNDER[TOPS[d.top][0]] ? lift : H.noHair ? 0 : HAIR[d.hair][0] === 'Curls' ? .045 : HAIR[d.hair][0] === 'Tufts' ? .02 : 0; b.at(0, up, 0, () => TOPS[d.top][1](b, H)); }),
    body: () => mk(b => { b.lathe(0, O.T - .07, 0, [[0, 0], [.075, 0], [.075, .10], [0, .10]], C.skin2, { r: .01, seg: 22 }); O.draw(b); NECKS[d.neck][1](b, O); if (B.fixed) b.at(0, .30, -O.R(.24) - .01, () => B.fixed(b)); }),
    armL: () => mk(b => SLEEVES[d.sleeves][1](b)), armR: () => mk(b => SLEEVES[d.sleeves][1](b)),
    leg: () => mk(b => SHOES[d.shoes][1](b, d.tall, O.trousers)),
    sideL: () => B.side && mk(b => B.side(b, -1)), sideR: () => B.side && mk(b => B.side(b, 1)), tail: () => B.tail && mk(b => B.tail(b)),
    held: () => mk(X.draw), spin: () => mk(X.spinner),
  };
  const jobs = Object.keys(make).filter(k => !only || only.has(k));
  // hang the arms just wide enough to clear whatever is worn
  let splay = 1.05; const [x0, y0] = O.sh; for (let a = .10; a < 1.05; a += .03) if ([.10, .20, .285].every(q => x0 + sin(a) * q > O.R(y0 - cos(a) * q) + (q > .25 ? .045 : .004))) { splay = a; break; }
  return { make, jobs, H, O, B, X, ey, splay, high: d.tall + O.T + H.top * d.big };
}
export class Folk {
  constructor(E, d, id, only) { Object.assign(this, { E, id, only, x: 0, y: 0, z: 0, yaw: 0, ph: 0, walk: 0, sit: 0, wave: 0, look: [0, 0], lie: 0, dance: 0, bow: 0, reach: 0, lean: 0, open: 1, vo: 0, lit: 1, seat: 0, hop: 0, vh: 0, o: id * 1.7, blink: 1 }); this.wear(d); }
  wear(d) {
    let only = this.only; if (!only && this.d) { only = new Set(); for (const k in NEEDS) if (d[k] !== this.d[k]) NEEDS[k].split(' ').forEach(x => only.add(x)); }   // rebuild just what changed
    this.d = { ...d }; this.g = folkParts(d, only); this.mesh ||= {}; this.tops ||= {}; for (const k of this.g.jobs) this.put(k); this.S = lookColours(d); return this;
  }
  /** How far a hat, or tall hair, stands above the top of the head. */
  get hat() { const { d, g } = this; return this.lie > .5 ? 0 : max(0, this.tops.head || 0, this.tops.top || 0) * d.big; }
  measure(k, b, g = this.g) { if (k !== 'head' && k !== 'top') return; let y = -9; if (b) for (let i = 1; i < b.v.length; i += FLOATS) y = max(y, b.v[i]); this.tops[k] = y - g.H.top; }
  put(k) { const b = this.g.make[k](); this.measure(k, b); if (this.mesh[k]) this.E.free(this.mesh[k]); delete this.mesh[k]; if (b) this.mesh[k] = this.E.upload(b); }
  *change(d) { // a whole new person, one part per frame, so a crowd never stutters
    const g = folkParts(d), mesh = {}; for (const k of g.jobs) { const b = g.make[k](); this.measure(k, b, g); if (b) mesh[k] = this.E.upload(b); yield; }
    this.drop(); this.d = { ...d }; this.g = g; this.mesh = mesh; this.S = lookColours(d);
  }
  drop() { for (const k in this.mesh) this.E.free(this.mesh[k]); this.mesh = {}; }
  fold(wait = 0) { this.open = .06; this.vo = 0; this.lit = -wait - .25; this.wait = wait; }   // flat, like a lantern in a drawer
  step(dt, t, calm) {
    if (calm) { this.open = 1; this.lit = 1; this.wait = 0; }
    if (this.wait > 0) this.wait -= dt; else { this.vo += ((1 - this.open) * 210 - this.vo * 13) * dt; this.open += this.vo * dt; }
    this.lit = min(1, this.lit + dt * 1.6); if (this.hop > 0 || this.vh > 0) { this.vh -= 13 * dt; this.hop += this.vh * dt; if (this.hop <= 0) { this.hop = 0; this.vh = 0; this.vo = -2.4; } }
    const b = (t + this.o * 3.1) % (3.1 + (this.id % 5) * .5); this.blink = calm ? 1 : min(b < .16 ? max(.08, abs(b - .08) / .08) : 1, 1 - this.lie * .92); this.ph += dt * (this.pace ?? 7.5) * this.walk;
  }
  // -> what to draw, and what the shader should know about each glowing piece
  draw(out, objs, t, power, calm) {
    const { d, g, mesh: m, walk: w, sit, lie, dance: dn } = this, { move, ry, rx, rz, size, of, at } = M4, T = calm ? 0 : t + this.o, sw = sin(this.ph), L = d.tall, q = this.open, thin = pow(1 / max(.35, q), .35);
    const beat = T * 6.2, root = of(move(this.x, this.y + this.hop, this.z), ry(this.yaw + sin(T * 1.55) * .7 * dn), rx(-PI / 2 * lie + this.lean), size(thin, q, thin)), hip = mixN(L, this.seat + .045, sit) + abs(cos(this.ph)) * .030 * w + sin(T * 1.7) * .005 - (.5 + .5 * sin(beat * 2)) * .035 * dn;
    const body = of(root, move(0, hip, 0), rz(sw * .055 * w + sin(T * .9) * .012 + sin(beat) * .13 * dn), rx(.07 * w + this.bow * .8)), wide = size(d.wide, 1, d.wide);
    const add = (k, M, id, o) => { if (m[k]) out.push({ mesh: m[k], M, S: this.S, id, ...o }); }, hi = this.id, bi = hi + 1, xi = hi + 2;
    add('body', of(body, wide), bi);
    const head = of(body, move(0, g.O.T - .012, 0), rz(-sw * .045 * w + sin(T * .7) * .030), ry(this.look[0]), rx(this.look[1] - .02 + sin(T * 1.7 - .6) * .012), size(d.big));
    add('head', head, hi); add('eyes', of(head, move(0, g.ey, 0), size(1, this.blink, 1), move(0, -g.ey, 0)), hi, { noShadow: true }); add('top', of(head, move(0, g.H.top * .8, 0), rz(-sw * .05 * w + sin(T * 1.1 + 1) * .018 - this.vo * .01), move(0, -g.H.top * .8, 0)), hi);
    for (const s of [-1, 1]) add('leg', of(root, move(s * .088 * d.wide, hip, sit * .10), rx(-s * sw * .62 * w - sit * (1.42 + sin(T * 1.3 + s) * .06)), rz(s * sit * .10)), bi);
    const [sx, sy] = g.O.sh, X = g.X, hold = d.held ? 1 : 0;
    for (const s of [-1, 1]) {
      const up = hold && (s > 0 || X.both) ? X.lift + sin(T * 1.7) * .02 : 0, wv = s < 0 && !X.both ? this.wave : 0, out_ = up ? (X.both ? -.42 : .72) : 0;
      const A = of(body, move(s * sx * d.wide, sy, 0), ry(s * out_), rz(s * (mixN(mixN(up ? .14 : g.splay * (d.wide * .6 + .4), 1.75 + .75 * sin(beat + s * 1.57), up ? 0 : dn), 2.35 + sin(T * 9) * .26, wv) + sin(T * 1.7) * .015)), rx(-up * (1 - .08 * abs(sw) * w) - wv * .25 - this.reach * (1.25 + sin(T * 15 + s) * .22) + (up ? 0 : s * sw * .60 * w - sit * .55)));
      add(s < 0 ? 'armL' : 'armR', A, bi);
      if (s > 0 && m.held) { const p = at(A, [0, HANDY, .012]), h = of(move(...(X.both ? at(of(A), [0, HANDY, 0]) : p)), ry(this.yaw + (X.both ? 0 : .10)), rz(-.06 - sw * .05 * w + sin(T * 1.1) * .02), size(thin, q, thin)); add('held', h, xi); if (m.spin) add('spin', of(h, move(...X.spin), rz(-T * 2.6 - this.ph)), xi); this.hand = h; }
    }
    const by = .30, bz = -g.O.R(.24) * d.wide - .01; if (m.sideL) for (const s of [-1, 1]) add(s < 0 ? 'sideL' : 'sideR', of(body, move(s * .03, by, bz), ry(s * (.42 + .16 * sin(T * 2.6) + .3 * w * sin(this.ph * 2)))), bi);
    if (m.tail) { const pole = BACKS[d.back][0] === 'Koi banner', y = pole ? by : .06; add('tail', pole ? of(body, move(.12, y, bz - .10), ry(.5 + sin(T * 1.2) * .35), move(-.12, 0, .10)) : of(body, move(0, y, -g.O.R(.06) * d.wide + .02), ry(sin(T * 1.5) * .28 + sw * .35 * w), rx(sin(T * 1.1) * .06)), bi); }
    const f = this.lit <= 0 ? 0 : this.lit >= 1 ? 1 : this.lit * (sin(this.lit * 44) > -.2 ? 1 : .3), gl = power * f * (calm ? 1 : 1 + .03 * sin(T * 2.3) * sin(T * 3.7)), tint = GLOWS[d.glow][1], h = DYES[d.cHead], o = DYES[d.cOutfit];
    objs.push({ id: hi, bulb: at(head, [0, g.H.h * .36, .03]), R: .40 * d.big, glow: gl * 1.42, tint, noSpill: true, pat: d.pat2, patSlot: C.skin, patCol: mixV(h, DYES[d.cPrint], .32), rib: .098 });
    objs.push({ id: bi, bulb: at(body, [0, .15, .02]), R: .36, glow: gl * .92, tint, spill: .62 * (this.shine || 1), col: mixV(h, o, .5), pat: d.pat, patSlot: C.outfit, patCol: DYES[d.cPrint], rib: .062 });
    if (m.held) objs.push({ id: xi, bulb: X.bulb ? at(this.hand, X.bulb) : at(this.hand, [0, .2, 0]), R: X.glow ? .16 : .5, glow: gl * (X.glow ? 1.25 : .45), tint, spill: X.glow ? .45 : 0, noSpill: !X.glow, col: '#ffd27a', pat: 0, rib: .05 });
  }
}
