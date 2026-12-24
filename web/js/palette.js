// Every colour in the game: the sky at four times of day, and the 32 named slots furniture is painted with.
// The day, as four paintings. Everything the paper shader needs is blended between them.
export const SKY = [
  { name: 'Morning', sun: [1.55, 1.12, .72], dir: [-.95, .62, -.30], up: [.52, .55, .60], down: [.42, .34, .26], back: [1.65, 1.22, .84], deep: '#6fb0a6', sky: '#ffe3c2', hi: '#8fd0e0', lo: '#ffdcae', lamp: 0, glow: .10, expo: 1.32, moon: 0, day: 1 },
  { name: 'Day', sun: [1.98, 1.78, 1.42], dir: [-.62, .95, -.42], up: [.44, .52, .60], down: [.36, .32, .26], back: [1.75, 1.62, 1.38], deep: '#2d9d98', sky: '#bdeee4', hi: '#6fc3e2', lo: '#d9f2ee', lamp: 0, glow: .10, expo: 1.28, moon: 0, day: 1 },
  { name: 'Sunset', sun: [1.55, .66, .34], dir: [-.98, .50, -.22], up: [.32, .25, .36], down: [.27, .14, .14], back: [1.25, .50, .24], deep: '#3f4a78', sky: '#ff9a86', hi: '#8a6f9e', lo: '#ffb27a', lamp: .62, glow: .55, expo: 1.32, moon: 0, day: .45 },
  { name: 'Night', sun: [.10, .17, .22], dir: [-.55, 1.0, -.45], up: [.045, .085, .10], down: [.022, .045, .05], back: [.014, .034, .040], deep: '#0c3036', sky: '#17505a', hi: '#04121f', lo: '#1b4450', lamp: 1, glow: .95, expo: 1.75, moon: 1, day: 0 },
];
export const hexRGB = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
export const asRGB = c => typeof c === 'string' ? hexRGB(c) : c;
export const mixN = (a, b, k) => a + (b - a) * k;
export const mixV = (a, b, k) => { a = asRGB(a); b = asRGB(b); return a.map((v, i) => mixN(v, b[i], k)); };
export function skyAt(t) { // 0 morning, 1 day, 2 sunset, 3 night
  t = Math.max(0, Math.min(2.9999, t)); const i = Math.floor(t), f = t - i, k = f * f * (3 - 2 * f), A = SKY[i], B = SKY[i + 1], o = {};
  for (const n in A) if (n !== 'name') o[n] = typeof A[n] === 'number' ? mixN(A[n], B[n], k) : mixV(A[n], B[n], k);
  return o;
}

export const SLOTS = ['floor', 'floor2', 'wall', 'wall2', 'trim', 'wood', 'wood2', 'sofa', 'cushion', 'a1', 'a2', 'chair', 'chair2', 'rug', 'rug2', 'rug3', 'pot', 'leaf', 'leaf2', 'metal', 'shade', 'b1', 'b2', 'b3', 'b4', 'cat', 'cat2', 'cream', 'dark', 'pane', 'pouf', 'curtain'];
export const K = Object.fromEntries(SLOTS.map((s, i) => [s, i]));
export const RMAT = SLOTS.map(s => ({ floor: 3, wall: 2, pane: 4, sofa: 1, cushion: 1, chair: 1, chair2: 1, pouf: 1, pot: 1,  shade: 8, leaf: 5, leaf2: 5, floor2: 0, wall2: 0, trim: 0, wood: 0, wood2: 0, metal: 0, dark: 0 }[s] ?? 6));
export const NIGHT = { floor: '#a39a5c', floor2: '#1f3a36', wall: '#4f7d78', wall2: '#3f6a66', trim: '#4a352b', wood: '#5a3a2b', wood2: '#e9b877', sofa: '#ff7a3d', cushion: '#ff9a55', a1: '#ffc94f', a2: '#ff5d5d', chair: '#ff6f8c', chair2: '#ff96a6', rug: '#5f8f86', rug2: '#c9d9a8', rug3: '#7fb59a', pot: '#6fd6b8', leaf: '#8fdc7a', leaf2: '#5fbf7a', metal: '#3c2a25', shade: '#ffd98a', b1: '#d9694b', b2: '#3f8f86', b3: '#e0a94a', b4: '#a4576b', cat: '#ffe9c4', cat2: '#ffb469', cream: '#fff0d0', dark: '#2a1c1c', pane: '#1d4650', pouf: '#ffc23f', curtain: '#8fb8a8' };
export const DAY = { ...NIGHT, floor: '#cdc27a', floor2: '#3b6e62', wall: '#f6ead0', wall2: '#e8d8b8', trim: '#7a5238', wood: '#8a5a3c', wood2: '#efc48a', leaf: '#8fd06c', leaf2: '#55a869', metal: '#5c463c', curtain: '#a9d3c0', rug: '#7fb3a4', dark: '#3b2a2a' };
export const paletteAt = (day, over = {}) => { const S = new Float32Array(96); SLOTS.forEach((s, i) => S.set(over[s] ? asRGB(over[s]) : mixV(NIGHT[s], DAY[s], day), i * 3)); return S; };
// a room's own paper: by night every colour sinks toward blue the same way the plain rice paper does
const DUSK = Object.fromEntries(['wall', 'floor', 'floor2', 'trim'].map(k => [k, hexRGB(NIGHT[k]).map((v, i) => v / hexRGB(DAY[k])[i])]));
export const paperPalette = (day, paper) => paletteAt(day, Object.fromEntries(Object.keys(DUSK).map(k => { const c = hexRGB(paper[k] || DAY[k]); return [k, mixV(c.map((v, i) => Math.min(1, v * DUSK[k][i])), c, day)]; })));
