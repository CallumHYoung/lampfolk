// What opens on top of the room for the bigger toys: paper sumo, the telescope, the camera, the guest book, your flowers.
// The rules (how hard a push is, tonight's moon, who signed) live in rules.js. This file only shows them.
import { SUMO, sumoPush, moonAt, moonName, pickOf, count, KINDS } from './rules.js';
import { EXTRAS } from './things.js';
import { HAND, DYES } from './people.js';
import { PI, sin, cos, abs, min, max, M4 } from './maths.js';
import { $, esc } from './ui.js';

const css = n => getComputedStyle(document.body).getPropertyValue(n).trim(), fit = c => { const d = min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (c.width !== (w * d | 0)) { c.width = w * d; c.height = h * d; } const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); return [x, w, h]; };

// ---------- paper sumo. `send(v)` tells the room: 0 start, 1-5 a push from you, 11-15 one from a practice partner, 90 and 91 who won
export function sumoCard(ui, t, { side, other, send }) {
  const el = $('#card'); el.innerHTML = '<div class="top"><h2>Paper sumo</h2><button class="line" data-act="hide">Close</button></div><canvas class="ring"></canvas><p class="note"></p><button class="fill wide">Start</button>'; el.hidden = false; ui.lift();
  const cv = el.querySelector('.ring'), note = el.querySelector('.note'), go = el.querySelector('.wide'); let hit = -1, theirs = -1, word = '', wordT = 0, was = 0;
  const now = () => performance.now() / 1000, live = () => t.game && t.game.lost === undefined, phase = () => (now() - t.game.t0 - SUMO.wait) / SUMO.beat;
  const press = () => { if (!live()) { hit = theirs = -1; return send(0); } const p = phase(), k = Math.round(p); if (k < 0 || k === hit) return; hit = k; const v = sumoPush((p - k) * SUMO.beat); word = ['', 'Early or late', 'Close', 'Good', 'Great', 'Perfect'][v]; if (v === 1 && p < k) word = 'Early'; else if (v === 1) word = 'Late'; wordT = .8; send(v); };
  go.onpointerdown = e => { e.preventDefault(); press(); }; go.onclick = e => { if (e.detail === 0) press(); }; ui.push = press;
  ui.tick = dt => {
    const G = t.game, on = live(), alone = !other(); wordT -= dt;
    if (on) { const p = phase(), k = Math.floor(p + .12); if (alone && k >= 0 && k > theirs) { theirs = k; send(11 + [0, 1, 1, 2, 2, 2, 3, 3][Math.random() * 8 | 0]); } if ((side === 0 || alone) && (abs(G.pos) >= SUMO.edge || now() - G.t0 > SUMO.long)) send(G.pos >= 0 ? 90 : 91); }
    const say = on ? (wordT > 0 ? word : phase() < -.4 ? 'Ready' : 'Push when the ring meets the line') : G ? (G.lost === side ? 'Out of the ring. Bow, and go again.' : 'You win.') : alone ? 'Nobody across from you yet, so a practice partner will do.' : `You and ${other()}.`, b = on ? 'Push' : G ? 'Again' : 'Start'; if (note.textContent !== say) note.textContent = say; if (go.textContent !== b) go.textContent = b;
    const [x, w, h] = fit(cv), y = h / 2, ink = css('--pink'), hot = css('--on'), P = G ? G.at * (side ? -1 : 1) : 0, cx = 62, W = w - 150, left = 126;
    x.lineCap = 'round'; x.strokeStyle = css('--edge'); x.lineWidth = 12; x.beginPath(); x.moveTo(left, y); x.lineTo(left + W, y); x.stroke(); const m = left + W / 2 + P / SUMO.edge * W / 2; x.strokeStyle = hot; x.beginPath(); x.moveTo(left, y); x.lineTo(max(left + 1, min(left + W, m)), y); x.stroke(); x.fillStyle = ink; x.beginPath(); x.arc(max(left, min(left + W, m)), y, 13, 0, 7); x.fill(); x.fillStyle = css('--panel'); x.fillRect(max(left, min(left + W, m)) - 1.5, y - 7, 3, 14);
    const R = 24; x.lineWidth = 5; x.strokeStyle = ink; x.beginPath(); x.arc(cx, y, R, 0, 7); x.stroke(); if (on) { const p = phase(), f = p - Math.floor(p), r = R + (1 - f) * 34, near = max(0, 1 - abs(p - Math.round(p)) * SUMO.beat / .15); x.globalAlpha = p < -1 ? .2 : .35 + .65 * f; x.strokeStyle = hot; x.lineWidth = 5; x.beginPath(); x.arc(cx, y, r, 0, 7); x.stroke(); x.globalAlpha = .25 + .75 * near; x.fillStyle = hot; x.beginPath(); x.arc(cx, y, 9 + near * 7, 0, 7); x.fill(); x.globalAlpha = 1; }
  };
}

// ---------- the telescope: tonight's real moon, and one of our own constellations
export function telescope(ui, game, day, calm) {
  const p = moonAt(Date.now()), C = game.sky[pickOf('sky', day, game.sky.length)], b = ui.box(`<h2>${moonName(p)}</h2><canvas class="sky" aria-label="The night sky with the moon and ${esc(C.name)}"></canvas><p class="tale"><b>${esc(C.name)}.</b> ${esc(C.tale)}</p><div class="does"><button class="fill" data-act="close">Close</button></div>`), cv = b.querySelector('.sky'); let T = calm ? 9 : 0;
  ui.tick = dt => {
    T += dt; const [x, w, h] = fit(cv), c = [w / 2, h / 2], R = min(w, h) / 2 - 2; x.save(); x.beginPath(); x.arc(...c, R, 0, 7); x.clip(); const g = x.createRadialGradient(c[0], c[1] * 1.3, 10, ...c, R); g.addColorStop(0, '#2d5c78'); g.addColorStop(.6, '#173a55'); g.addColorStop(1, '#0a1c30'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { const a = i * 2.39996, r = R * Math.sqrt((i + .5) / 90), k = .35 + .35 * sin((calm ? 0 : T) * (1 + i % 5 * .4) + i); x.fillStyle = `rgba(255,240,210,${k})`; x.fillRect(c[0] + cos(a) * r, c[1] + sin(a) * r, i % 7 ? 1.4 : 2.2, i % 7 ? 1.4 : 2.2); }
    const at = s => [c[0] - R * .16 + s[0] * R * .62, c[1] + R * .16 - s[1] * R * .62]; x.lineCap = 'round'; x.lineWidth = 2; x.strokeStyle = '#ffd98a'; x.globalAlpha = .65; C.lines.forEach(([i, j], n) => { const k = max(0, min(1, T * 2.2 - .5 - n * .55)); if (!k) return; const A = at(C.stars[i]), B = at(C.stars[j]); x.beginPath(); x.moveTo(...A); x.lineTo(A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k); x.stroke(); }); x.globalAlpha = 1;
    C.stars.forEach((s, i) => { const q = at(s), r = 4.2 + (i % 3) + (calm ? 0 : sin(T * 2 + i) * .6); x.fillStyle = '#fff3d6'; x.beginPath(); for (let k = 0; k < 8; k++) { const a = k * PI / 4 - PI / 2, d = k % 2 ? r * .42 : r * 1.5; x.lineTo(q[0] + cos(a) * d, q[1] + sin(a) * d); } x.fill(); });
    // the moon: a dark disc, then the lit part between its rim and the line of shadow
    const mx = c[0] + R * .56, my = c[1] - R * .54, r = R * .20, grow = p < .5, e = cos(p * PI * 2); x.fillStyle = '#284a60'; x.beginPath(); x.arc(mx, my, r, 0, 7); x.fill(); x.shadowColor = '#ffe9b8'; x.shadowBlur = 22 * (1 - e) / 2; x.fillStyle = '#fff0cc'; x.beginPath(); const N = 40, s = grow ? 1 : -1; for (let i = 0; i <= N; i++) { const a = -PI / 2 + i / N * PI; x.lineTo(mx + s * cos(a) * r, my + sin(a) * r); } for (let i = N; i >= 0; i--) { const a = -PI / 2 + i / N * PI; x.lineTo(mx + s * cos(a) * r * e, my + sin(a) * r); } x.fill(); x.shadowBlur = 0; x.restore(); x.strokeStyle = '#c9974a'; x.lineWidth = 5; x.beginPath(); x.arc(...c, R - 1, 0, 7); x.stroke();
  };
}

// ---------- a photograph of the room, straight from the picture on the screen, on a white card
export function develop(view, world, title, when) {
  const d = view.width / innerWidth, A = world.area, [mx, my] = world.cam.mid, w = min(A.w, A.h * 1.34, innerWidth - 8), h = min(w * .75, innerHeight - 8), W = 1280, H = Math.round(W * h / w), m = 46, c = document.createElement('canvas'); c.width = W + m * 2; c.height = H + m + 132; const x = c.getContext('2d'); x.fillStyle = '#fffaf0'; x.fillRect(0, 0, c.width, c.height);
  const sx = max(0, min(innerWidth - w, mx - w / 2)), sy = max(0, min(innerHeight - h, my - h / 2)); x.imageSmoothingQuality = 'high'; x.drawImage(view, sx * d, sy * d, w * d, h * d, m, m, W, H); x.fillStyle = '#2a1c1c'; x.textBaseline = 'middle'; x.font = '46px "Zen Antique Soft", Georgia, serif'; x.fillText(title, m + 6, m + H + 68, W - 330); x.font = '500 27px Figtree, sans-serif'; x.textAlign = 'right'; x.fillStyle = '#7a5a48'; x.fillText(when, m + W - 6, m + H + 70); return c;
}
export function photoCard(ui, c, title) { const b = ui.box('<h2>Got it</h2><div class="photo"></div><div class="does"><button class="line" data-act="close">Close</button><button class="fill save">Save picture</button></div>'); b.querySelector('.photo').append(c); b.classList.add('big'); b.querySelector('.save').onclick = () => c.toBlob(f => { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = `Lampfolk ${title.replace(/[^\p{L}\p{N} ’'-]/gu, '')}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); }); }

// ---------- the guest book. can: 'sign', 'done' (today), 'out' (nobody home to hand it to you), or 'mine'
export function guestBook(ui, rows, can, today) {
  const ago = d => { const n = Math.round((new Date(today + 'T12:00') - new Date(d + 'T12:00')) / 864e5); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : n < 60 ? `${n} days ago` : new Date(d + 'T12:00').toLocaleDateString(undefined, { month: 'long', year: 'numeric' }); };
  ui.box(`<h2>Guest book</h2><div class="guests"></div>${can === 'out' ? '<p class="note">They are out. You can sign it when they are home.</p>' : can === 'mine' && rows.length ? '<p class="note">Everyone who signed, newest first.</p>' : ''}<div class="does"><button class="line" data-act="close">Close</button>${can === 'sign' ? '<button class="fill" data-act="sign">Sign it</button>' : can === 'done' ? '<button class="fill" disabled>Signed today</button>' : ''}</div>`, b => { const g = b.querySelector('.guests'); if (!rows.length) g.textContent = can === 'mine' ? 'Nobody has signed yet. Ask somebody round.' : 'The first page is empty.'; for (const [name, color, n, day] of rows) { const p = document.createElement('p'), i = document.createElement('i'), s = document.createElement('b'), q = document.createElement('small'); i.style.background = color; s.textContent = name; q.textContent = `${n === 1 ? 'Once' : n === 2 ? 'Twice' : `${n} times`}, last ${ago(day)}`; p.append(i, s, q); g.append(p); } });
}

// ---------- flowers you have found, as eight little pictures. The ones you have not are only shapes
export function blooms(ui, el, mask) {
  const { game, E, world } = ui.app; el.innerHTML = game.flowers.map((f, i) => `<figure class="${mask >> i & 1 ? '' : 'no'}"><canvas width="168" height="168"></canvas><figcaption>${f.name}</figcaption></figure>`).join('');
  el.querySelectorAll('canvas').forEach((c, i) => ui.queue.push(() => { if (!c.isConnected) return; const has = mask >> i & 1, S = world.flowerS(i, ui.day); if (!has) for (let k = 0; k < S.length; k += 3) S.set([.56, .53, .46], k); E.thumb(c, [{ mesh: world.shape('flower' + i, EXTRAS['flower' + i], HAND), M: M4.id() }], S, { yaw: .5, th: .62, target: [i === 3 ? .07 : 0, i === 3 ? .30 : .36, 0], half: i === 3 ? .23 : .19, tint: has ? [1.35, 1.25, 1.1] : [.9, .9, .9] }); }));
}
export function flowerBox(ui, mask, whose) { const n = count(mask); ui.box(`<h2>${whose ? `${esc(whose)}’s flowers` : 'Your flowers'}</h2><div class="blooms"></div><p class="note">${whose ? `${n} of ${KINDS} found.` : n === KINDS ? 'All eight. Every bed in the Paper Garden opens when you walk in.' : `${n} of ${KINDS} found. There is one by the door of every room you visit, and it changes each day.`}</p><div class="does"><button class="fill" data-act="close">Close</button></div>`, b => blooms(ui, b.querySelector('.blooms'), mask)); }
