// The folding desk. You drag a corner to the dot and the sheet really folds, along the line half way between the two.
import { foldSheets } from './rules.js';
const SQUARE = [[-.8, .8], [.8, .8], [.8, -.8], [-.8, -.8]], DIAMOND = [[0, 1], [1, 0], [0, -1], [-1, 0]];

export function foldGame(canvas, model, colors, { calm, done, sound }) {
  const g = canvas.getContext('2d'); let sheets = [{ p: model.diamond ? DIAMOND : SQUARE, back: false }], at = 0, hand = null, back = null, t = 0, end = 0, live = true, W = 0, H = 0, k = 1;
  const px = p => [W / 2 + p[0] * k, H / 2 - p[1] * k], un = (x, y) => [(x - W / 2) / k, (H / 2 - y) / k], step = () => model.steps[at], pos = e => { const r = canvas.getBoundingClientRect(); return un((e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height); };
  const trace = p => { g.beginPath(); p.forEach((q, i) => { const [x, y] = px(q); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); }, poly = (p, fill) => { trace(p); g.fillStyle = fill; g.fill(); };
  const sheet = s => { g.save(); g.shadowColor = '#0004'; g.shadowBlur = k * .05; g.shadowOffsetY = k * .02; poly(s.p, s.back ? colors.back : colors.front); g.restore(); g.save(); g.clip(); // washi threads
    g.strokeStyle = s.back ? '#7a523818' : '#ffffff26'; g.lineWidth = 1.2; for (let i = 0; i < 26; i++) { const a = i * 2.4, x = W / 2 + Math.cos(a * 1.7) * k * .8, y = H / 2 + Math.sin(a * 2.3) * k * .8; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * k * .16, y + Math.sin(a) * k * .16, x + Math.cos(a + .7) * k * .3, y + Math.sin(a + .7) * k * .3); g.stroke(); } g.restore(); trace(s.p); g.strokeStyle = '#0003'; g.lineWidth = 1; g.stroke(); };
  const apply = s => { const r = foldSheets(sheets, s); sheets = [...r.stay, ...r.move.map(({ p, back }) => ({ p, back }))]; };
  function draw(dt) {
    const r = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); W = canvas.width = Math.round(r.width * d); H = canvas.height = Math.round(r.height * d); k = Math.min(W, H) * .42; t += dt; const s = step();
    if (back) { back.t = Math.min(1, back.t + dt * 5); hand = [0, 1].map(i => back.a[i] + (back.b[i] - back.a[i]) * back.t); if (back.t >= 1) { const ok = back.ok; back = hand = null; if (ok) { apply(s); at++; sound('paper'); if (at >= model.steps.length) { end = .001; done(); } } } }
    let show = sheets, line = null; if (s && hand && Math.hypot(hand[0] - s[0], hand[1] - s[1]) > .02) { const f = foldSheets(sheets, [s[0], s[1], ...hand]); show = [...f.stay, ...f.move]; line = f.line; }
    if (end) { end += dt; const b = calm ? 0 : Math.abs(Math.sin(end * 6)) * Math.exp(-end * 1.8) * .16, q = calm ? 0 : Math.sin(end * 12) * Math.exp(-end * 2.6) * .10; g.setTransform(1 + q, 0, 0, 1 - q, -W / 2 * q, H / 2 * q - b * k); }
    show.forEach(sheet); if (line) { const { ux, uy, c } = line, o = [ux * c, uy * c]; g.save(); g.setLineDash([k * .03, k * .03]); g.strokeStyle = '#0003'; g.lineWidth = k * .008; g.beginPath(); g.moveTo(...px([o[0] - uy * 2, o[1] + ux * 2])); g.lineTo(...px([o[0] + uy * 2, o[1] - ux * 2])); g.restore(); }
    if (end) { g.fillStyle = colors.ink; for (const [x, y, r] of model.marks) { const q = px([x, y]); g.beginPath(); g.arc(...q, r * k, 0, 7); g.fill(); } g.setTransform(1, 0, 0, 1, 0, 0); return; }
    if (!s) return; const A = px(hand || [s[0], s[1]]), B = px([s[2], s[3]]), pulse = calm ? 0 : .5 + .5 * Math.sin(t * 4), m = [(A[0] + B[0]) / 2 - (B[1] - A[1]) * .18, (A[1] + B[1]) / 2 + (B[0] - A[0]) * .18];
    if (!hand) { g.save(); g.setLineDash([k * .001, k * .055]); g.lineCap = 'round'; g.strokeStyle = colors.on; g.lineWidth = k * .022; g.beginPath(); g.moveTo(...A); g.quadraticCurveTo(...m, ...B); g.stroke(); g.restore(); }
    g.beginPath(); g.arc(...B, k * (.052 + .012 * pulse), 0, 7); g.strokeStyle = colors.on; g.lineWidth = k * .018; g.stroke(); g.beginPath(); g.arc(...A, k * .062, 0, 7); g.fillStyle = colors.on; g.fill(); g.beginPath(); g.arc(...A, k * .026, 0, 7); g.fillStyle = colors.onink; g.fill();
  }
  canvas.onpointerdown = e => { const s = step(), p = pos(e); if (!s || back || Math.hypot(p[0] - s[0], p[1] - s[1]) > .34) return; canvas.setPointerCapture(e.pointerId); hand = p; e.preventDefault(); };
  canvas.onpointermove = e => { if (hand && !back) hand = pos(e); };
  canvas.onpointerup = canvas.onpointercancel = () => { if (!hand || back) return; const s = step(), ok = Math.hypot(hand[0] - s[2], hand[1] - s[3]) < .24; back = { a: [...hand], b: ok ? [s[2], s[3]] : [s[0], s[1]], t: 0, ok }; };
  const auto = () => { const s = step(); if (s && !back) back = { a: [s[0], s[1]], b: [s[2], s[3]], t: calm ? 1 : -.4, ok: true }; }; // Enter folds one step, for anyone who cannot drag
  canvas.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); auto(); } }; if (back) back.t = 0;
  let last = 0; const loop = n => { if (!live) return; requestAnimationFrame(loop); draw(Math.min(.05, last ? (n - last) / 1000 : .016)); last = n; }; requestAnimationFrame(loop);
  return { stop() { live = false; }, auto, get left() { return model.steps.length - at; } };
}
