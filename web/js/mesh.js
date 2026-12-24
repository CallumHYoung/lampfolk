// Shapes made in code. Every surface carries what a style shader needs:
// position, normal, uv (u = across the thread, v = along it), edge (+1 on a rounded corner, -1 in a crease),
// colour slot, part number, kind (what it is made of).
// kinds: 0 solid (wood, metal), 1 ribbed lantern paper, 2 wall, 3 floor, 4 window, 5 leaf, 6 plain paper, 7 ink, 8 lamp shade
export const FLOATS = 12;
export const TAU = Math.PI * 2;

export function rng(seed) { let s = seed >>> 0; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 >>> 0) / 4294967296); }
export const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

export class Mesh {
  // shape: {round, fat, bulge} - the style's own hand on every form
  constructor(shape, mats = []) { this.S = shape; this.mats = mats; this.v = []; this.i = []; this.part = Mesh.next; this.m = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]; }
  newPart() { this.part = Mesh.next = (Mesh.next % 1900) + 1; }

  // run fn with everything it draws moved and turned
  at(x, y, z, fn, ry = 0, rx = 0, rz = 0) {
    const keep = this.m, c = Math.cos, s = Math.sin;
    const Y = [c(ry), 0, s(ry), 0, 1, 0, -s(ry), 0, c(ry)], X = [1, 0, 0, 0, c(rx), -s(rx), 0, s(rx), c(rx)], Z = [c(rz), -s(rz), 0, s(rz), c(rz), 0, 0, 0, 1];
    const mul = (a, b) => { const o = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]); return o; };
    const r = mul(mul(Y, X), Z), K = keep.slice(0, 9), t = [x, y, z];
    const T = [0, 1, 2].map(i => K[i * 3] * t[0] + K[i * 3 + 1] * t[1] + K[i * 3 + 2] * t[2] + keep[9 + i]);
    this.m = [...mul(K, r), ...T];
    fn(); this.m = keep;
  }
  vert(p, n, u, v, e, slot, kind) {
    const m = this.m, f = (a, w) => [m[0] * a[0] + m[1] * a[1] + m[2] * a[2] + w * m[9], m[3] * a[0] + m[4] * a[1] + m[5] * a[2] + w * m[10], m[6] * a[0] + m[7] * a[1] + m[8] * a[2] + w * m[11]];
    const P = f(p, 1), N = f(n, 0);
    this.v.push(P[0], P[1], P[2], N[0], N[1], N[2], u, v, e, slot, this.part, kind || this.mats[slot] || 0);
    return this.v.length / FLOATS - 1;
  }
  grid(nu, nv, f, slot, kind = 0) {
    const base = this.v.length / FLOATS;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i, j); this.vert(q[0], q[1], q[2], q[3], q[4], slot, kind); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; this.i.push(a, b, c, b, d, c); }
  }

  // rounded box, x/z centred, y = its underside. o: {r, bulge, kind, rx, ry, rz}
  box(x, y, z, w, h, d, slot, o = {}) {
    if (o.ry || o.rx || o.rz) { const { rx, ry, rz, ...rest } = o; return this.at(x, y, z, () => this.box(0, 0, 0, w, h, d, slot, rest), ry || 0, rx || 0, rz || 0); }
    const H = [w / 2, h / 2, d / 2], C = [x, y + h / 2, z];
    const r = Math.max(.006, Math.min((o.r ?? .05) * this.S.round, Math.min(...H) * .96)), B = (o.bulge ?? 0) * this.S.bulge, k = 3;
    const line = hh => { const a = [], inn = hh - r, mid = B ? 8 : 1; for (let i = 0; i <= k; i++) a.push(-inn - r * Math.tan(Math.PI / 4 * (1 - i / k))); for (let i = 1; i < mid; i++) a.push(-inn + 2 * inn * i / mid); for (let i = 0; i <= k; i++) a.push(inn + r * Math.tan(Math.PI / 4 * i / k)); return a; };
    for (let ax = 0; ax < 3; ax++) for (const sg of [-1, 1]) {
      const A = ax === 0 ? 2 : 0, V = ax === 1 ? 2 : 1, la = line(H[A]), lv = line(H[V]);
      this.newPart();
      this.grid(la.length - 1, lv.length - 1, (i, j) => {
        const p = [0, 0, 0]; p[ax] = sg * H[ax]; p[A] = la[i]; p[V] = lv[j];
        const inn = p.map((q, t) => Math.max(-(H[t] - r), Math.min(H[t] - r, q)));
        const n = norm(sub(p, inn)), pos = inn.map((q, t) => q + n[t] * r);
        const e = Math.min(1, (1 - Math.max(...n.map(Math.abs))) / .29);
        const a = la[i] / H[A], b = lv[j] / H[V];
        let nn = n;
        if (B) { pos[ax] += sg * B * (1 - a * a) * (1 - b * b); const g = [0, 0, 0]; g[ax] = n[ax]; g[A] = n[A] + 2 * B * a / H[A] * (1 - b * b); g[V] = n[V] + 2 * B * b / H[V] * (1 - a * a); nn = norm(g); }
        return [pos.map((q, t) => q + C[t]), nn, la[i] + C[A], lv[j] + C[V], e];
      }, slot, o.kind ?? 0);
    }
  }

  // spin a profile [[r,y],...] (from the bottom middle, out, up, and back in). Corners are rounded by rad.
  lathe(x, y, z, prof, slot, o = {}) {
    const rad = (o.r ?? .03) * this.S.round, seg = o.seg ?? 40, pts = [];
    const dir = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, l]; };
    for (let i = 0; i < prof.length; i++) {
      const p = prof[i], a = i ? dir(prof[i - 1], p) : null, b = i < prof.length - 1 ? dir(p, prof[i + 1]) : null;
      if (!a) { pts.push([p[0], p[1], b[1], -b[0], 0]); continue; }
      if (!b) { pts.push([p[0], p[1], a[1], -a[0], 0]); continue; }
      const q = Math.min(rad, a[2] * .48, b[2] * .48), s = [p[0] - a[0] * q, p[1] - a[1] * q], t = [p[0] + b[0] * q, p[1] + b[1] * q], turn = a[0] * b[1] - a[1] * b[0], N = 5;
      for (let k = 0; k <= N; k++) {
        const f = k / N, g = 1 - f, n = [a[1] * g + b[1] * f, -(a[0] * g + b[0] * f)], l = Math.hypot(...n) || 1;
        pts.push([s[0] * g * g + 2 * p[0] * f * g + t[0] * f * f, s[1] * g * g + 2 * p[1] * f * g + t[1] * f * f, n[0] / l, n[1] / l, Math.sin(Math.PI * f) * Math.min(1, Math.abs(turn) * 1.2) * Math.sign(turn)]);
      }
    }
    let len = 0; pts.forEach((p, i) => { if (i) len += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); p[5] = len; });
    const Rm = Math.max(...pts.map(p => p[0])), flat = p => Math.abs(p[3]) > .72;
    let i = 0;
    while (i < pts.length - 1) {
      const f = flat(pts[i + 1]); let j = i + 1; while (j < pts.length - 1 && flat(pts[j + 1]) === f) j++;
      const run = pts.slice(i, j + 1); this.newPart();
      this.grid(seg, run.length - 1, (a, b) => {
        const p = run[b], t = a / seg * TAU, c = Math.cos(t), s = Math.sin(t), pos = [x + p[0] * c, y + p[1], z + p[0] * s];
        return [pos, norm([p[2] * c, p[3], p[2] * s]), f ? pos[0] : a / seg * TAU * Rm, f ? pos[2] : p[5] + y, p[4]];
      }, slot, o.kind ?? 0);
      i = j;
    }
  }
  ball(x, y, z, rx, ry, rz, slot, o = {}) { // poles along z, so threads run nose to tail
    this.newPart(); const R = Math.max(rx, ry, rz), nu = R < .035 ? 12 : R < .11 ? 18 : 28, nv = R < .035 ? 8 : R < .11 ? 12 : 18;
    this.grid(nu, nv, (i, j) => {
      const a = i / nu * TAU, b = (j / nv - .5) * Math.PI, c = Math.cos(b), q = [Math.cos(a) * c, Math.sin(a) * c, Math.sin(b)];
      return [[x + q[0] * rx, y + q[1] * ry, z + q[2] * rz], norm([q[0] / rx, q[1] / ry, q[2] / rz]), a * R, b * R, o.e ?? 0];
    }, slot, o.kind ?? 0);
  }
  tube(path, r, slot, o = {}) {
    this.newPart(); const seg = 10, P = path.slice(), rings = [];
    const T = P.map((p, i) => norm(sub(P[Math.min(i + 1, P.length - 1)], P[Math.max(i - 1, 0)])));
    let nx = norm(cross(T[0], Math.abs(T[0][1]) > .9 ? [1, 0, 0] : [0, 1, 0])), len = 0;
    const ring = (p, t, rr, push, l) => rings.push([p.map((q, k) => q + t[k] * push), t, nx, rr, l, push]);
    for (const [k, i] of [[-1, 0], [-.7, 0]]) ring(P[i], T[i], r * Math.sqrt(Math.max(0, 1 - k * k)), k * r, 0);
    P.forEach((p, i) => { if (i) { len += Math.hypot(...sub(p, P[i - 1])); nx = norm(cross(cross(T[i], nx), T[i])); } ring(p, T[i], o.taper ? r * (1 - o.taper * i / (P.length - 1)) : r, 0, len); });
    const e = P.length - 1, re = o.taper ? r * (1 - o.taper) : r;
    for (const k of [.7, 1]) ring(P[e], T[e], re * Math.sqrt(1 - k * k), k * re, len);
    this.grid(seg, rings.length - 1, (i, j) => {
      const [p, t, n, rr, l, push] = rings[j], b = cross(t, n), a = i / seg * TAU, c = Math.cos(a), s = Math.sin(a), out = [0, 1, 2].map(k => n[k] * c + b[k] * s);
      return [p.map((q, k) => q + out[k] * rr), norm(out.map((q, k) => q * Math.max(rr / r, .05) + t[k] * push / r)), a * r, l, .12];
    }, slot, o.kind ?? 0);
  }
  // any surface from a function of (0..1, 0..1); lit on both sides
  sheet(nu, nv, pos, uv, slot, o = {}) {
    this.newPart(); const h = 1e-3;
    this.grid(nu, nv, (i, j) => {
      const a = i / nu, b = j / nv, p = pos(a, b), A = Math.min(a, 1 - h), B = Math.min(b, 1 - h);
      const n = norm(cross(sub(pos(A, B + h), pos(A, B)), sub(pos(A + h, B), pos(A, B)))), t = uv(a, b);
      return [p, n, t[0], t[1], o.edge ? o.edge(a, b) : 0];
    }, slot, o.kind ?? 0);
  }
  // spin a free-form outline: f(t, angle) -> [radius, height]; angle 0 faces +z
  rev(x, y, z, f, slot, o = {}) {
    const seg = o.seg ?? 44, n = o.n ?? 22, L = [0]; let Rm = 0;
    for (let i = 0; i <= n; i++) { const p = f(i / n, 0); Rm = Math.max(Rm, p[0]); if (i) { const q = f((i - 1) / n, 0); L.push(L[i - 1] + Math.hypot(p[0] - q[0], p[1] - q[1])); } }
    const R = o.R ?? Rm, len = t => { const k = Math.min(n - 1, Math.floor(t * n)); return L[k] + (L[k + 1] - L[k]) * (t * n - k); };
    this.sheet(seg, n, (a, t) => { const g = a * TAU, p = f(t, g); return [x + Math.sin(g) * p[0], y + p[1], z + Math.cos(g) * p[0]]; }, (a, t) => [a * TAU * R, len(t)], slot, { kind: o.kind, edge: o.edge && ((a, t) => o.edge(t, a * TAU)) });
  }
  leaf(len, w, bend, slot) {
    const W = t => w * Math.pow(Math.sin(Math.PI * Math.pow(Math.min(.999, t * .96 + .02), .8)), .75);
    const small = len < .1; this.sheet(small ? 4 : 8, small ? 5 : 12, (s, t) => { const q = s * 2 - 1; return [q * W(t), Math.abs(q) * W(t) * .3 - bend * t * t + t * bend * .35, t * len]; },
      (s, t) => { const q = Math.abs(s * 2 - 1); return [t * len - q * w * .8, (s * 2 - 1) * W(t)]; }, slot, { kind: this.mats.length ? 0 : 5, edge: s => Math.pow(Math.abs(s * 2 - 1), 5) * .8 });
  }
}
Mesh.next = 1;
