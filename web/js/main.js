// The game itself: your save, your origami, going places, using things, and telling everyone else about it.
import { makeEngine } from './engine.js';
import { SKY, skyAt } from './palette.js';
import { asRGB, sin, cos, PI, min, max, pow, hypot, floor, smooth, ease } from './maths.js';
import { PARTS, SIZES, DYE, DYES, randomLook } from './people.js';
import { hash, dayOf, pickOf, craneAt, lightAt, LIGHTS, Purse, words, cleanRoom, packLook, unpackLook } from './rules.js';
import { World } from './world.js';
import { Net } from './net.js';
import { Sound } from './sound.js';
import { UI, $ } from './ui.js';
import { foldGame } from './fold.js';

const game = await fetch(new URL('../data/game.json', import.meta.url)).then(r => r.json());
const canvas = $('#view'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, query = new URLSearchParams(location.search), KEY = 'lampfolk' + (query.get('save') || '');
const E = makeEngine(canvas); if (!E) { document.body.classList.add('nogl'); throw new Error('WebGL 2 is not available'); }

// ---------- your save, kept in this browser
const letters = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), v => 'abcdefghijkmnpqrstuvwxyz23456789'[v & 31]).join('');
const raw = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })(), arrived = query.get('portal') === 'true', fresh = !raw.pid;
const save = { pid: raw.pid || letters(14), look: raw.look || randomLook(floor(Math.random() * 1e9)), name: raw.name || '', chest: raw.chest || [], papers: raw.papers || ['rice'], friends: raw.friends || {}, sound: raw.sound !== false, tips: raw.tips || 0, purse: new Purse(game.origami, raw.purse) };
save.name ||= save.look.name; const HOME = 'home:' + save.pid;
save.home = cleanRoom({ ...raw.home, id: HOME }, game, DYE); if (!raw.home) Object.assign(save.home, { name: `${save.name}’s room`, things: game.starter.things.map(t => [t[0], t[1], t[2], t[3], '', 0, 0, 0, '']) });
let writing = 0; const keep = () => { writing ||= setTimeout(() => { writing = 0; write(); }, 300); }, write = () => { try { localStorage.setItem(KEY, JSON.stringify({ ...save, purse: save.purse.save() })); } catch {} }; addEventListener('pagehide', write);

const cam = { yaw: PI / 4, th: .576, target: [3.5, 1.7, 3.5], mid: [0, 0], ppu: 60 }, sound = new Sound(save.sound), net = new Net(save.pid); document.body.classList.toggle('quiet', !save.sound);
let today = dayOf(), omnia = null, roomId = '', busy = false, tm = 1, sky = skyAt(1), S, once = 0, notes = 0, folding = 0; const past = [], cache = new Map(Object.entries(save.friends).filter(([, f]) => f.room).map(([p, f]) => ['home:' + p, cleanRoom(f.room, game, DYE)])), actors = new Map(), waiting = new Map();
const color = () => DYES[save.look.cHead], wishOf = () => game.wishes[pickOf('wish', today, game.wishes.length)], byPid = id => net.people.get(id.slice(5));

const world = new World({ E, cam, calm, game, on: {
  sit(t, i) { sound.play('sit'); const u = t.info.use; if (u === 'nap') did('nap'); if (u === 'bathe') { sound.play('splash'); did('bathe'); for (let k = 0; k < 6; k++) setTimeout(() => ui.bit([t.x + (Math.random() - .5), .9, t.z + (Math.random() - .5)], '○', { color: '#fff8', life: 2.4 }), k * 200); } tell(); },
  act() { tell(); }, step(a) { if (a === world.me || Math.random() < .5) sound.play('step', a === world.me ? .5 : .2, .9 + Math.random() * .25); },
  door(i) { if (world.room.doors) { const h = world.houses[i]; h && !h.empty ? app.goto(h.id) : world.go([world.n / 2, world.n / 2]); } else app.goto('lobby'); },
} });

// ---------- telling everyone how you are
const tell = () => { const a = world.me; if (!a || busy) return; const seat = a.on ? `${world.things.indexOf(a.on.t)}:${a.on.i}` : ''; net.set({ r: roomId, x: +a.x.toFixed(2), z: +a.z.toFixed(2), y: +a.yaw.toFixed(2), s: seat, a: a.act, k: once, m: a.last || '', l: packLook(save.look, DYE), o: { n: save.home.name, c: color(), s: save.home.shut } }); };
const shout = (t, data = {}) => net.send({ t, r: roomId, ...data });
let sharing = 0; const share = () => { clearTimeout(sharing); sharing = setTimeout(() => net.send({ t: 'room', room: homeNow() }), 350); };
const homeNow = () => ({ ...save.home, id: HOME, who: save.name, color: color() });
const storeHome = () => { save.home.things = world.save(); keep(); share(); };

// ---------- earning
function did(id) { if (wishOf().id === id && save.purse.earn('wish')) { earned('Wish done.'); } }
function earned(why) { const p = world.me.head(); ui.bit([p[0], p[1] + .3, p[2]], '', { big: true, life: 2.2 }); sound.play('coin'); const c = $('#count'); c.classList.remove('up'); void c.offsetWidth; c.classList.add('up'); if (why) ui.toast(why + ' You got 1 origami.'); keep(); purse(); }
const purse = () => { $('#count b').textContent = save.purse.n; $('#count').setAttribute('aria-label', `${save.purse.n} origami. See today`); if (ui.open === 'today') ui.paint(); };
function morning() { today = dayOf(); if (!save.purse.roll(today)) return; keep(); purse(); if (roomId === HOME) letterbox(); }
const letterbox = () => { world.letter = roomId === HOME && save.purse.left('letter') ? { x: world.n / 2 + .98, z: .52 } : null; };

// ---------- places
function placeData(id) {
  if (id === HOME) return { ...homeNow(), mine: true, guest: hash(save.pid + today + 'guest') }; if (game.rooms[id]) return { id, ...game.rooms[id] }; return cache.get(id) || null;
}
function doors() {
  const H = [{ id: HOME, name: save.home.name, note: 'Yours', color: color(), on: true }], count = id => peersIn(id).length; for (const k of ['tea', 'hall', 'moon']) { const r = game.rooms[k], n = count(k); H.push({ id: k, name: r.name, note: n ? `${n} here` : '', color: r.color, on: true }); }
  const P = [...net.people.values()].filter(p => p.state.o && !p.state.o.s).slice(0, 4).map(p => ({ id: 'home:' + p.pid, name: words(p.state.o.n, 32) || p.name, note: 'Home', color: goodColor(p.state.o.c), on: true })), known = Object.entries(save.friends).filter(([pid, f]) => f.room && !net.people.has(pid)).sort((a, b) => b[1].seen - a[1].seen).map(([pid, f]) => ({ id: 'home:' + pid, name: words(f.room.name, 32), note: 'Away', color: goodColor(f.color), on: false }));
  while (H.length < 8) H.push([...P, ...known][H.length - 4] || { empty: true, name: 'Waiting for a friend', note: '', color: '#b9ad93', on: false }); return [0, 4, 1, 5, 2, 6, 3, 7].map(i => H[i]);
}
const goodColor = c => /^#[0-9a-f]{6}$/i.test(c) ? c : '#ffd05c', peersIn = id => [...net.people.values()].filter(p => p.state.r === id);
const wipe = on => { document.body.classList.toggle('shut', on); return new Promise(r => setTimeout(r, calm ? 0 : 380)); };
async function enter(id, from = roomId) {
  if (busy) return; let r = placeData(id), p = id.startsWith('home:') ? byPid(id) : null; if (p?.state.o?.s) return ui.toast(`${p.name} is not having visitors today.`);
  busy = true; ui.show(null); ui.hideCard(); ui.wheel(false); world.stop(); sound.play('door'); const shut = wipe(true);
  if (p) { const got = new Promise(res => { waiting.set(id, res); setTimeout(res, 2500); }); net.send({ t: 'ask' }, p.pid); await got; waiting.delete(id); r = cache.get(id) || r; } await shut;
  if (!r) { busy = false; wipe(false); return ui.toast('Nobody answered the door. Try again in a moment.'); }
  if (id.startsWith('home:') && id !== HOME) remember(id, r); place(id, r, from); busy = false; await new Promise(r => setTimeout(r, 90)); wipe(false); tell();
}
function place(id, r, from) {
  for (const a of actors.values()) a.tag = null; actors.clear(); sound.hush(); world.hushed = false; roomId = id; past.length = 0; if (r.doors) r = { ...r, houses: doors() }; else if (r.exit) r = { ...r, houses: [{ id: 'lobby', name: 'The Landing', color: game.rooms.lobby.color, on: true }] }; world.enter(r, from); world.people.forEach(a => a.bubble?.remove()); letterbox(); world.zoom = innerWidth < 700 && r.size > 7 ? 1.45 : 1; world.settled = false; layout();
  $('h1').textContent = r.name; for (const n of r.folk || []) { const look = { ...randomLook(n.seed), held: 0 }, t = n.seat && world.things.find(t => t.kind === n.seat[0]); const a = world.add(look, n.at || [1, 1, 0], { npc: n, name: n.name, seat: t ? { t, i: n.seat[1] } : null, wait: .3 }); a.face = a.yaw; }
  if (r.guest) { const seats = world.things.flatMap(t => (t.info.seats || []).map((_, i) => ({ t, i }))).filter(s => s.t.info.use !== 'nap' && s.t.info.use !== 'bathe'); if (seats.length) { const look = randomLook(r.guest % 1e9); world.add(look, [0, 0, 0], { npc: { lines: game.guest, guest: true }, name: look.name, seat: seats[r.guest % seats.length], wait: .5 }); } }
  for (const p of peersIn(id)) meet(p, true); world.makeWay(); asked = performance.now(); tm = timeNow(); refresh(); if (id !== HOME && save.tips < 2) { save.tips = 2; keep(); }
}
let asked = 0; const remember = (id, r) => { const pid = id.slice(5); save.friends[pid] = { name: r.who, color: r.color, room: r, seen: Date.now() }; const old = Object.entries(save.friends).sort((a, b) => b[1].seen - a[1].seen).slice(12); for (const [k] of old) delete save.friends[k]; keep(); };
const timeNow = () => { if (query.has('t')) return +query.get('t'); const l = world.room?.light || 'real', d = new Date(); return l === 'real' ? lightAt(d.getHours() + d.getMinutes() / 60) : LIGHTS[l]; };
const refresh = () => { const n = actors.size, all = net.people.size; $('#line').textContent = n ? `${n + 1} of you here` : all ? `Just you. ${all} online` : 'Just you here'; if (world.room?.doors) world.setHouses(doors()); if (ui.open === 'rooms') ui.paint(); };

// ---------- other people
const lookOf = p => unpackLook(p.state.l, PARTS, DYE, SIZES) || randomLook(hash(p.pid) % 1e6);
function meet(p, already) { const s = p.state, x = +s.x || 1, z = +s.z || 1, a = world.add(lookOf(p), [x, z, +s.y || 0], { pid: p.pid, name: p.name, goto: [x, z], turn: +s.y || 0, k: s.k, l: s.l }); actors.set(p.pid, a); seen(p, a); if (!already) { sound.play('chat', .5); const all = [save.pid, ...actors.keys()].filter(q => q !== p.pid).sort(); if (all[0] === save.pid) net.send({ t: 'live', r: roomId, off: world.things.map(t => t.off ? 1 : 0), song: world.song ? [world.things.indexOf(world.song.t), world.song.n, Math.round(performance.now() - world.song.at)] : null }, p.pid); } }
function seen(p, a) {
  const s = p.state; a.name = p.name; if (Number.isFinite(s.x) && Number.isFinite(s.z)) a.goto = [max(-1, min(world.n + 1, s.x)), max(-1, min(world.n + 1, s.z))]; if (Number.isFinite(s.y)) a.turn = s.y; if (s.l !== a.l) { a.l = s.l; a.wear(lookOf(p)); a.f.vo = calm ? 0 : -3; }
  const [ti, si] = String(s.s || '').split(':').map(Number), t = s.s ? world.things[ti] : null; if (t?.info.seats?.[si]) { if (a.on?.t !== t || a.on.i !== si) world.hop(a, { t, i: si }); } else if (a.on) world.hopOff(a, a.goto);
  const act = ['tea', 'read', 'dance', 'koto', 'sit', 'drum'].includes(s.a) ? s.a : ''; if (act !== a.act) a.do(act); if (s.k !== a.k) { a.k = s.k; if (['wave', 'bow', 'jump', 'heart', 'reach'].includes(s.m)) quick(a, s.m); }
}
const part = pid => { const a = actors.get(pid); if (!a) return; actors.delete(pid); a.bubble?.remove(); world.drop(a); };
const watch = p => { const here = p.state.r === roomId && !busy, a = actors.get(p.pid); if (here && !a) { meet(p); refresh(); } else if (!here && a && !busy) { part(p.pid); refresh(); } else if (a) seen(p, a); };
net.on('join', p => { watch(p); refresh(); if (p.state.r !== roomId) ui.log(p.name, 'is online.'); const f = save.friends[p.pid]; if (f) net.send({ t: 'ask' }, p.pid); }); net.on('change', p => { const k = p.state.r + JSON.stringify(p.state.o); watch(p); if (k !== p.was) { p.was = k; refresh(); } }); net.on('leave', p => { part(p.pid); refresh(); }); net.on('status', () => { tell(); refresh(); });
net.on('message', (p, d) => {
  const a = actors.get(p.pid), here = d.r === roomId && a;
  if (d.t === 'say' && here) { const t = words(d.text, 120); if (t) { ui.bubble(a, t); ui.log(p.name, t); sound.play('chat', .6); } }
  else if (d.t === 'ask') { if (!save.home.shut) net.send({ t: 'room', room: homeNow() }, p.pid); }
  else if (d.t === 'room') { const r = cleanRoom(d.room, game, DYE); if (!r || r.id !== 'home:' + p.pid) return; if (Number.isInteger(d.room.guest)) r.guest = d.room.guest >>> 0; const old = cache.get(r.id); cache.set(r.id, r); if (save.friends[p.pid]) remember(r.id, r); waiting.get(r.id)?.(); if (roomId === r.id && !busy) { if (r.size !== world.n) enter(r.id, 'lobby'); else { world.room = { ...world.room, ...r }; world.relist(r.things); $('h1').textContent = r.name; } } if (!old) refresh(); }
  else if (d.t === 'use' && typeof d.i === 'number') { const home = d.r === HOME && roomId !== HOME; if (home) return elsewhere(d); if (here && world.things[d.i]) effect(world.things[d.i], d.v, a, p); }
  else if (d.t === 'note' && typeof d.text === 'string') { const n = [words(p.name, 24), words(d.text, 80)]; if (!n[1]) return; if (d.r === HOME) { save.home.notes = [...save.home.notes, n].slice(-12); keep(); share(); if (roomId === HOME) world.room.notes = save.home.notes; else ui.log(p.name, 'left a wish in your room.'); } else if (here) world.room.notes = [...(world.room.notes || []), n].slice(-12); }
  else if (d.t === 'live' && here && performance.now() - asked < 6000) { asked = 0; if (Array.isArray(d.off)) world.things.forEach((t, i) => { if (t.info.use === 'light' && d.off[i] !== undefined) t.off = !!d.off[i]; }); const s = d.song; if (Array.isArray(s) && world.things[s[0]]?.info.use === 'music' && game.songs[s[1]]) song(world.things[s[0]], s[1], (+s[2] || 0) / 1000); }
  else if (d.t === 'gift') { const ok = save.purse.earn('receive'); net.send({ t: ok ? 'thanks' : 'full' }, p.pid); if (ok) { earned(`${p.name} gave you a paper crane.`); if (a) a.do('bow'); } }
  else if (d.t === 'thanks') ui.toast(`${p.name} kept your crane. Kind of you.`); else if (d.t === 'full') { save.purse.ungive(); keep(); ui.toast(`${p.name} has been given all they can hold today. You still have one to give.`); }
  else if (d.t === 'pose' && here && d.to === save.pid && d.m === 'wave') { world.me.turn = Math.atan2(a.x - world.me.x, a.z - world.me.z); ui.toast(`${p.name} waved at you.`); }
});
// somebody touched a thing in your room while you were out
function elsewhere(d) { const t = save.home.things[d.i]; if (!t) return; const u = game.things[t[0]].use; if (u === 'light') t[6] = d.v ? 1 : 0; else if (u === 'water' && t[8] !== today) { t[8] = today; t[7] = min(5, t[7] + 1); } else return; keep(); share(); }

// ---------- using things. First the walk, then the effect, then everyone else is told
function use(t, x, y) {
  const u = t.info.use, w = world, cannot = () => ui.toast('You cannot get to that. Something is in the way.');
  if (t.info.seats) { if (w.me.on?.t === t) { const i = w.near(t, x, y); if (i >= 0 && i !== w.me.on.i && t.info.seats.length > 1) return w.goSit(t, i) || cannot(); if (u === 'rock') t.vs += 1.4; else if (u === 'bathe') { sound.play('splash', .5); } else w.hopOff(w.me); return; } const i = w.near(t, x, y); if (i < 0) return ui.toast('Every seat is taken.'); return w.goSit(t, i) || cannot(); }
  if (u === 'dance') { if (w.me.act === 'dance') { w.me.do(''); return tell(); } const p = E.onFloor(cam, x, y); return w.go(p, () => { w.me.do('dance'); did('dance'); tell(); }) || cannot(); }
  const near = () => {
    if (['tea', 'light', 'water', 'feed', 'pet', 'ring', 'smell', 'music', 'drum'].includes(u)) { let v = 0; if (u === 'light') v = t.off ? 0 : 1; if (u === 'music') v = (w.song?.t === t ? w.song.n + 1 : 0); if (u === 'water' && w.room.mine && t.wet === today) return ui.toast(t.grow >= 5 ? 'In full flower. It has had its water today.' : 'It has had its water today. Come back tomorrow.'); quick(w.me, u === 'drum' ? 'drum' : 'reach'); once++; w.me.last = 'reach'; effect(t, v, w.me); shout('use', { i: w.things.indexOf(t), v }); }
    else if (u === 'read') { const s = game.stories[floor(Math.random() * game.stories.length)]; w.me.do('read'); sound.play('page'); ui.tale(s[0], s[1], '', () => { w.me.do(''); tell(); }); did('read'); }
    else if (u === 'fold') fold(t); else if (u === 'dress') ui.show('look'); else if (u === 'rooms') ui.show('rooms'); else if (u === 'travel') { ui.show('rooms'); setTimeout(() => $('#panel [data-world]')?.scrollIntoView({ block: 'center' }), 60); }
    else if (u === 'wish') { const mine = !w.room.mine; ui.wishes(w.room.notes || [], true); }
    else if (u === 'koto') { w.me.do('koto'); notes = 0; ui.playKoto(i => { effect(t, i, w.me); shout('use', { i: w.things.indexOf(t), v: i }); w.me.do('koto'); if (++notes === 5) did('koto'); tell(); }); }
    tell();
  };
  w.goUse(t, near) || cannot();
}
function effect(t, v, a, from) { // what everybody in the room sees and hears
  const u = t.info.use, top = [t.x, t.y + t.d.tall * t.size * .9, t.z], mine = a === world.me, loud = mine ? 1 : .7, bits = (s, n, o = {}) => { for (let i = 0; i < n; i++) setTimeout(() => ui.bit([top[0] + (Math.random() - .5) * .5, top[1], top[2] + (Math.random() - .5) * .5], s, o), i * 160); };
  if (!calm && u !== 'light') t.vo += 1.4;
  if (u === 'light') { t.off = !!v; t.lit = 1; sound.play('lamp', loud, v ? .8 : 1); if (world.room.mine) storeHome(); }
  else if (u === 'tea') { sound.play('water', .6 * loud, 1.25); bits('~', 3, { color: '#fff' }); if (mine) { a.do('tea'); did('tea'); } }
  else if (u === 'water') { sound.play('water', loud); if (world.room.mine || (from && world.room.id === 'home:' + from.pid)) { if (t.wet !== today) { t.wet = today; const was = t.grow; t.grow = min(5, t.grow + 1); if (was < 5 && t.grow === 5) { bits('✿', 6, { color: '#ff8aa2' }); if (mine) ui.toast('It flowered.'); } else if (mine && t.grow < 5) ui.toast(`Watered. ${5 - t.grow} more ${5 - t.grow === 1 ? 'day' : 'days'} until it flowers.`); if (world.room.mine) storeHome(); } } else if (world.room.mine !== true && world.room.id.startsWith('home:') && t.wet !== today) { t.wet = today; t.grow = min(5, t.grow + 1); } bits('•', 4, { color: '#7cc3e6' }); if (mine) did('water'); }
  else if (u === 'feed') { sound.play('bubble', loud); bits('○', 4, { color: '#7cc3e6' }); if (mine) did('feed'); }
  else if (u === 'pet') { sound.play('purr', loud); bits('♥', 3, { color: '#f9665a' }); if (mine) did('pet'); }
  else if (u === 'ring') { sound.play('chime', loud, .9 + Math.random() * .25); t.vs += 7; bits('♪', 3); if (mine) did('ring'); }
  else if (u === 'smell') { bits('✿', 4, { color: '#ff8aa2' }); sound.play('page', .4 * loud); if (mine) did('smell'); }
  else if (u === 'drum') { sound.play('drum', loud, .95 + Math.random() * .1); t.vo = calm ? 0 : -3; bits('!', 1); if (mine) did('drum'); }
  else if (u === 'koto') { if (Number.isInteger(v) && v >= 0 && v < 9) { sound.note(v); bits('♪', 1, { color: ['#c8431f', '#f3a338', '#2e968f', '#a34f74'][v % 4] }); } }
  else if (u === 'music') { if (v >= game.songs.length || v < 0 || !Number.isInteger(v)) { world.song = null; sound.hush(); sound.play('lamp', .6, .7); if (mine) ui.toast('Record off.'); } else { song(t, v, 0); if (mine) { ui.toast(game.songs[v].name); did('music'); } } }
}
function song(t, n, at) { world.song = { t, n, at: performance.now() - at * 1000, tick: 0 }; sound.song(game.songs[n].file, at); }
/** Scraps of paper jump out from under a thing as it lands. */
function puff(t) { if (calm) return; const [a, b] = world.foot(t), c = DYES[t.dye] || '#fff3dc'; for (let i = 0; i < 12; i++) { const w = i / 12 * PI * 2 + Math.random() * .4, x = cos(w), z = sin(w); ui.scrap([t.tx + x * a, .06, t.tz + z * b], [x, z], [c, '#fff3dc', '#f9665a', '#ffd36b'][i % 4]); } }
function quick(a, m) { if (m === 'heart') { const p = a.head(); for (let i = 0; i < 3; i++) setTimeout(() => { const q = a.head(); ui.bit([q[0], q[1] + .1, q[2]], '♥', { color: '#f9665a' }); }, i * 180); } else a.do(m); if (m === 'jump') sound.play('tap', .5, .8); }
function fold(t) {
  const model = game.folds[(pickOf('fold', today, game.folds.length) + folding) % game.folds.length], prize = save.purse.left('fold'), night = document.body.classList.contains('night'); world.me.do('read'); world.me.do('sit'); folding++;
  const b = ui.box(`<h2>${prize ? 'Today’s sheet' : 'Folding for fun'}</h2><canvas id="sheet" tabindex="0" aria-label="A sheet of paper. Drag the marked corner to the ring. Press Enter to fold it for you."></canvas><p class="note" style="margin-top:10px">Drag the corner to the ring.</p><div class="does"><button class="line" data-act="close">Put it down</button></div>`, null, () => { world.me.do(''); tell(); });
  const pale = h => asRGB(h).reduce((a, v, i) => a + v * [.21, .72, .07][i], 0) > .8, L = save.look, dye = [L.cOutfit, L.cPrint, L.cTrim, L.cHead].map(k => DYES[k]).find(h => !pale(h)) || '#f9665a'; ui.fold = foldGame(b.querySelector('#sheet'), model, { front: dye, back: '#fff6e4', ink: '#2a1c1c', on: night ? '#ff7f3f' : '#c8431f', onink: '#fff8ea' }, { calm, sound: n => sound.play(n), done() { b.querySelector('h2').textContent = `A ${model.name.toLowerCase()}!`; const n = b.querySelector('.note'); if (save.purse.earn('fold')) { n.innerHTML = '<span class="prize"><svg class="crane"><use href="#crane"/></svg> 1 origami</span>'; earned(); } else n.textContent = 'Lovely. Your next paid sheet comes tomorrow.'; b.querySelector('.does').innerHTML = '<button class="fill" data-act="close">Done</button>'; } }); b.querySelector('#sheet').focus();
}

// ---------- what the panels can ask for
const app = {
  game, save, world, E, cam, sound, net, get mine() { return roomId === HOME; }, get wish() { return wishOf(); }, get canUndo() { return past.length > 0; },
  toast: (t, ms) => ui.toast(t, ms), goto: id => id === roomId ? ui.show(null) : enter(id), layout: () => layout(), netLine: () => net.online ? 'Nobody else is here yet. Send a friend the link to this page.' : 'Not connected right now. You can still play by yourself.',
  say(t) { t = words(t, 120); if (!t) return; ui.bubble(world.me, t); ui.log(save.name, t); shout('say', { text: t }); sound.play('chat', .5, 1.15); world.people.forEach(a => { if (a.npc && hypot(a.x - world.me.x, a.z - world.me.z) < 2.4) setTimeout(() => talk(a), 900); }); },
  move(m) { const a = world.me; sound.wake(); if (m === 'dance' || m === 'sit') { if (!a.on && !a.path) a.do(a.act === m ? '' : m); } else { quick(a, m); once++; a.last = m; } tell(); },
  act(k, v) { const p = net.people.get(v), a = actors.get(v); if (k === 'note') { const i = $('#box input'), t = words(i?.value || '', 80); if (!t) return i?.focus(); world.room.notes = [...(world.room.notes || []), [save.name, t]].slice(-12); if (world.room.mine) { save.home.notes = world.room.notes; keep(); share(); } else shout('note', { text: t }); did('wish'); sound.play('paper'); $('#box').close(); } else if (!p) return; else if (k === 'wave') { world.me.turn = a ? Math.atan2(a.x - world.me.x, a.z - world.me.z) : world.me.turn; app.move('wave'); shout('pose', { m: 'wave', to: v }); } else if (k === 'visit') enter('home:' + v); else if (k === 'gift') { if (save.purse.earn('give')) { keep(); net.send({ t: 'gift' }, v); app.move('bow'); sound.play('whoosh', .5); if (a) ui.bit(a.head(), '', { big: true }); purse(); } } },
  // you
  wear(look, pop = true) { save.look = look; const a = world.me; a.wear(look); if (pop && !calm) a.f.vo = -3; keep(); tell(); }, shuffle(locks) { const l = randomLook(floor(Math.random() * 1e9), save.look, locks); app.wear(l); if (!calm) world.me.f.fold(); if (save.auto) { save.name = l.name; } sound.play('paper'); },
  rename(n) { n = words(n, 20); if (!n) return ui.paint(); const old = save.name; save.name = n; if (save.home.name === `${old}’s room`) { app.setHome({ name: `${n}’s room` }); } hello(); keep(); }, doneLook() { hello(); share(); if (save.tips < 1) { save.tips = 1; keep(); if (roomId === HOME) setTimeout(() => ui.toast('Tap the floor to walk. There is a letter for you by the door.', 7000), 500); } },
  // your room
  editing(on) { world.editing = on; world.sel = null; world.drag = null; if (on && world.me.on) world.hopOff(world.me); }, undo() { const s = past.pop(); if (!s) return; world.relist(s[0]); save.chest = s[1]; storeHome(); sound.play('place', .5); },
  mark() { past.push([world.save(), save.chest.map(c => [...c])]); if (past.length > 40) past.shift(); },
  put(kind, c = []) { if (world.things.length >= game.sizes.limit[world.n]) { ui.toast('The room is full. Put something away first.'); return null; } const p = world.spot(kind); if (!p) { ui.toast('There is no floor left for that. Put something away first.'); return null; } const t = world.make(kind, p[0], p[1], p[2], c[0] || '', c[1] || 0, 0, c[2] ?? 0, c[3] || ''); world.fold(t); world.sel = t; sound.play('paper'); setTimeout(() => { sound.play('place'); puff(t); }, 260); return t; },
  buy(k) { const d = game.things[k]; if (save.purse.n < d.price) return false; if (!app.put(k)) { save.purse.spend(d.price); save.chest.push([k, '', 0, 0, '']); ui.toast(`${d.name} is waiting in your chest.`); } else save.purse.spend(d.price); past.length = 0; storeHome(); keep(); purse(); const t = world.sel; if (t) ui.toast(`${d.name} is yours. Drag it where you want it.`); return true; },
  takeOut(i) { const c = save.chest[i]; if (!c) return; app.mark(); if (app.put(c[0], [c[1], c[2], c[3], c[4]])) { save.chest.splice(i, 1); storeHome(); } else past.pop(); },
  putAway() { const t = world.sel; app.mark(); world.people.forEach(a => { if (a.on?.t === t) { if (a.npc) world.drop(a); else world.hopOff(a); } }); if (world.song?.t === t) { world.song = null; sound.hush(); } save.chest.push([t.kind, t.dye, t.pat, t.grow, t.wet]); world.things.splice(world.things.indexOf(t), 1); world.sel = null; storeHome(); sound.play('paper'); },
  turn() { const t = world.sel, q = (t.q + 1) % 4, p = world.keepIn(t, t.tx, t.tz, q); if (!world.free(t, ...p, q)) { t.vo = 2; return ui.toast('There is no room to turn it here.'); } app.mark(); if (q === 0) t.yaw -= PI * 2; t.q = q; [t.tx, t.tz] = p; t.vy = calm ? 0 : 2.3; storeHome(); sound.play('place', .7); },
  change(v) { app.mark(); Object.assign(world.sel, v); if (!('off' in v) && !calm) world.sel.vo = -2; storeHome(); sound.play('off' in v ? 'lamp' : 'tap', .6); },
  setHome(v) { if ('name' in v) v.name = words(v.name, 32) || save.home.name; Object.assign(save.home, v); if (roomId === HOME) { Object.assign(world.room, v); $('h1').textContent = save.home.name; } keep(); share(); tell(); },
  paper(k) { const p = game.papers[k]; if (!save.papers.includes(k)) { if (!save.purse.spend(p.price)) return ui.toast(`${p.name} costs ${p.price} origami. You have ${save.purse.n}.`); save.papers.push(k); purse(); } app.setHome({ paper: k }); sound.play('paper'); },
  bigger() { if (!save.purse.spend(game.origami.biggerRoom)) return; save.home.things = world.save().map(t => { t = [...t]; t[1] += 1; t[2] += t[2] < 1.4 ? 0 : 1; return t; }); save.home.size = 9; keep(); purse(); share(); enter(HOME, 'lobby').then(() => ui.toast('More room.')); },
  places() { const row = (id, name, color, note) => ({ id, name, color, note, n: peersIn(id).length, here: roomId === id }); return { open: [row(HOME, save.home.name, color(), 'Your room'), ...['lobby', 'tea', 'hall', 'moon'].map(k => row(k, game.rooms[k].name, game.rooms[k].color, ''))], people: [...net.people.values()].map(p => ({ ...row('home:' + p.pid, p.name, goodColor(p.state.o?.c), `${words(p.state.o?.n, 32) || 'Their room'}. They are ${p.state.r === roomId ? 'here with you' : 'in ' + (game.rooms[p.state.r]?.name || (p.state.r === 'home:' + p.pid ? 'their room' : p.state.r === HOME ? 'your room' : 'a friend’s room'))}`), shut: p.state.o?.s })), known: Object.entries(save.friends).filter(([pid, f]) => f.room && !net.people.has(pid)).map(([pid, f]) => row('home:' + pid, words(f.room.name, 32), goodColor(f.color), `${words(f.name, 24)} is away`)), worlds: omnia?.worlds || [] }; },
  travel(id) { const w = omnia?.worlds.find(w => w.id === id); if (w) { sound.play('whoosh'); write(); omnia.travel(w); } },
};
const ui = new UI(app); const hello = () => { net.setName(save.name, color()); omnia?.setMe({ name: save.name }); /* their Omnia colour stays theirs */ tell(); };

// ---------- talking to the people who live here
function talk(a) { const n = a.npc, L = n.lines; if (!n.heard) { n.heard = 1 + floor(Math.random() * L.length); if (n.name === 'Postie' && save.purse.left('wish')) return speak(a, `Today’s wish: ${wishOf().text.toLowerCase()}. Try ${wishOf().where}.`); } speak(a, L[n.heard++ % L.length]); }
function speak(a, t) { ui.bubble(a, t); a.hello = 1.4; if (!a.on) a.turn = Math.atan2(world.me.x - a.x, world.me.z - a.z); sound.play('chat', .5, .85); }

// ---------- hands
const layout = () => { E.resize(); const wide = innerWidth > 860, open = !$('#panel').hidden, top = $('header').getBoundingClientRect().bottom, p = open && $('#panel').getBoundingClientRect(), bar = $('#say').getBoundingClientRect(), nav = $('#nav').getBoundingClientRect(); world.frame(wide ? { x: 0, y: 34, w: p ? p.left : innerWidth, h: innerHeight - 60 } : { x: 0, y: top - 8, w: innerWidth, h: (p ? p.top : bar.height ? bar.top : nav.top) - top + 8 }); };
addEventListener('resize', () => layout()); let down = null, pinch = 0; const fingers = new Map();
function tap(x, y) {
  const h = world.hit(x, y); ui.wheel(false); if (world.editing) { const t = h.t || null; world.sel = world.sel === t ? null : t; if (t && !calm) t.vo = 2.2; sound.play('tap', .4); return ui.paint(); } if (busy || world.me.through) return; sound.play('tap', .25);
  if (!h.who) ui.hideCard(); if (h.who === world.me) return app.move('jump'); if (h.who?.npc) { const a = h.who; world.me.turn = world.me.on ? null : Math.atan2(a.x - world.me.x, a.z - world.me.z); return talk(a); } if (h.who) return ui.person({ pid: h.who.pid, name: h.who.name, shut: net.people.get(h.who.pid)?.state.o?.s });
  if (h.house !== undefined) { const e = world.houses[h.house]; if (e?.empty) return ui.toast('Nobody lives here yet. When someone comes online, their room opens here.'); return world.goDoor(h.house) || ui.toast('You cannot get to the door. Something is in the way.'); }
  if (h.crane) { const c = world.crane; if (c.fly !== undefined) return; return world.go([c.x, c.z], () => { if (world.crane !== c || c.fly !== undefined) return; if (save.purse.catch(c.slot)) { c.fly = 0; sound.play('whoosh'); world.me.do('reach'); once++; world.me.last = 'reach'; tell(); earned(save.purse.left('crane') ? 'Caught it.' : 'Caught it. That was the last one for today.'); } }); }
  if (h.letter) { const L = world.letter; return world.go([L.x - .1, L.z + .62], () => { if (world.letter !== L || L.go !== undefined || !save.purse.earn('letter')) return; world.me.turn = PI; world.me.do('reach'); L.go = 0; sound.play('page'); ui.tale('A letter for you', game.letters[pickOf('letter', today, game.letters.length)], '1 origami', () => earned()); keep(); }); }
  if (h.t) return use(h.t, x, y); if (h.floor) { const p = h.floor.map(v => max(.3, min(world.n - .3, v))); if (hypot(p[0] - h.floor[0], p[1] - h.floor[1]) < 1.4) { world.go(p); } }
}
canvas.addEventListener('pointerdown', e => { sound.wake(); fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = hypot(a[0] - b[0], a[1] - b[1]) / world.zoom; down = null; return; } canvas.setPointerCapture(e.pointerId); down = { x: e.clientX, y: e.clientY, yaw: cam.yaw, moved: false }; if (world.editing) { const { t } = world.hit(e.clientX, e.clientY); if (t) { const p = E.onFloor(cam, e.clientX, e.clientY); world.drag = { t, dx: t.tx - p[0], dz: t.tz - p[1], from: [t.tx, t.tz], moved: false, ok: true }; } } });
canvas.addEventListener('pointermove', e => {
  if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 2 && pinch) { const [a, b] = [...fingers.values()]; world.zoom = max(1, min(3, hypot(a[0] - b[0], a[1] - b[1]) / pinch)); return; } hover = e.pointerType === 'mouse' && !down ? [e.clientX, e.clientY] : null; if (!down) return; if (hypot(e.clientX - down.x, e.clientY - down.y) > 6) down.moved = true; if (!down.moved) return; const g = world.drag;
  if (g) { if (!g.moved) { g.moved = true; app.mark(); } const p = E.onFloor(cam, e.clientX, e.clientY), q = world.keepIn(g.t, p[0] + g.dx, p[1] + g.dz); g.ok = world.free(g.t, ...q); [g.t.tx, g.t.tz] = q; canvas.style.cursor = g.ok ? 'grabbing' : 'not-allowed'; } else if (!world.room.deck) { world.spin = true; cam.yaw = down.yaw - (e.clientX - down.x) * .0075; canvas.style.cursor = 'grabbing'; }
});
const up = e => { fingers.delete(e.pointerId); if (fingers.size < 2) pinch = 0; const d = down, g = world.drag; down = null; world.drag = null; canvas.style.cursor = ''; if (!d) return; if (g?.moved) { if (!g.ok) { [g.t.tx, g.t.tz] = g.from; past.pop(); ui.toast('That spot is taken.', 1600); } else if (g.from[0] !== g.t.tx || g.from[1] !== g.t.tz) { storeHome(); setTimeout(() => { sound.play('place'); puff(g.t); }, 120); world.sel = g.t; } else past.pop(); return ui.paint(); } if (world.spin) { world.quarter = Math.round((cam.yaw - PI / 4) / (PI / 2)); world.spin = false; return; } if (!d.moved && e.type === 'pointerup') tap(e.clientX, e.clientY); };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', () => hover = null); canvas.addEventListener('wheel', e => { e.preventDefault(); world.zoom = max(1, min(3, world.zoom * Math.exp(-e.deltaY * .0012))); }, { passive: false });
let hover = null, hoverT = 0; function pointAt() { const el = $('#tip'); if (!hover || world.drag || busy) { el.hidden = true; return; } const h = world.hit(...hover), t = h.t; let s = ''; if (world.editing) s = t ? t.info.name : ''; else if (h.who && h.who !== world.me) s = h.who.npc ? 'Talk' : ''; else if (t) { const u = t.info.use; s = u === 'light' ? (t.off ? 'Light' : 'Put out') : u === 'music' && world.song?.t === t ? 'Next record' : world.me.on?.t === t && t.info.seats.length < 2 && u !== 'rock' && u !== 'bathe' ? 'Get up' : game.uses[u].verb; } else if (h.house !== undefined) s = h.house < 0 ? 'Go out' : world.houses[h.house]?.empty ? '' : 'Go in'; else if (h.crane) s = 'Catch'; else if (h.letter) s = 'Open'; canvas.style.cursor = s || h.who ? 'pointer' : h.in ? '' : 'default'; el.hidden = !s; if (s) { el.textContent = s; el.style.transform = `translate(${hover[0]}px,${hover[1]}px)`; } }
const keys = new Set(), WALK = { w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] };
addEventListener('keydown', e => {
  const k = e.key.toLowerCase(); if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.target.matches('input')) { if (k === 'escape') e.target.blur(); return; } if ($('#box').open) return;
  if (k === 'escape') { if (!$('#card').hidden) ui.hideCard(); else if (world.sel) { world.sel = null; ui.paint(); } else if (ui.open) ui.show(null); } else if (k === 'enter' && e.target === canvas || k === 't') { e.preventDefault(); $('#text').focus(); } else if (k === 'q' || k === 'e') { if (!world.room.deck) world.quarter += k === 'q' ? -1 : 1; } else if (ui.koto && k >= '1' && k <= '9') ui.koto(+k - 1);
  else if (k === ' ' && (e.target === canvas || e.target === document.body)) { e.preventDefault(); if (e.repeat) return; const a = world.me; if (a.on) return world.hopOff(a); let b = null, s = 1.7; for (const t of world.things) { const [q, w] = world.foot(t), d = hypot(max(0, Math.abs(a.x - t.tx) - q), max(0, Math.abs(a.z - t.tz) - w)) + (t.d.flat ? .6 : 0); if (d < s) { s = d; b = t; } } if (!world.room.deck && hypot(a.x - world.n / 2, a.z) < 1.1) return world.goDoor(); if (b) use(b, ...E.toScreen(cam, [a.x, .5, a.z])); }
  else if (WALK[k] && !world.editing) { e.preventDefault(); keys.add(k); }
}); addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
function steer() { const a = world.me; let x = 0, y = 0; for (const k of keys) { x += WALK[k][0]; y += WALK[k][1]; } if ((!x && !y) || busy || a.arc || a.through) { a.steer = null; return; } if (a.on) return world.hopOff(a); if (a.act && a.act !== 'tea') a.do(''); a.path = a.goal = null; const l = hypot(x, y), s = sin(cam.yaw), c = cos(cam.yaw); x /= l; y /= l; a.steer = [c * x + s * y, -s * x + c * y]; if (!world.room.deck && a.z < .5 && Math.abs(a.x - world.n / 2) < .5 && a.steer[1] < -.5) world.goDoor(); }
$('#mute').onclick = () => { sound.wake(); save.sound = !save.sound; sound.set(save.sound); if (save.sound) sound.wake(); document.body.classList.toggle('quiet', !save.sound); $('#mute').setAttribute('aria-pressed', false); keep(); };

// ---------- the loop
function fireflies(sc) { const f = new Float32Array(56), on = smooth(.55, 1, sky.lamp), d = canvas.width / innerWidth, n = world.n; if (on && !calm) for (let i = 0; i < 14; i++) { const a = i * 2.4, w = world.clock * (.10 + (i % 4) * .03), r = n * .78 * (.55 + .45 * ((i * .37) % 1)) + sin(w * 1.3 + i) * .5, p = [n / 2 + cos(a + w) * r, .5 + ((i * .61) % 1) * 3.4 + sin(w * 3 + a) * .25, n / 2 + sin(a + w) * r], q = E.toScreen(cam, p); f.set([q[0] * d, canvas.height - q[1] * d, max(1.6, cam.ppu * .016) * d, on * pow(.5 + .5 * sin(world.clock * (.8 + (i % 3) * .25) + i * 1.9), 2.5)], i * 4); } return f; }
let last = 0, slow = 0, count = 0, second = 0, sent = '';
function moment(dt) {
  steer(); world.step(dt); const a = world.me, k = [a.x.toFixed(1), a.z.toFixed(1), a.yaw.toFixed(1), a.on?.i, a.act].join(); if (k !== sent) { sent = k; tell(); } for (const [pid, b] of actors) { const p = net.people.get(pid); if (p && b.arc === null && b.on && !p.state.s) world.hopOff(b, b.goto); }
  second += dt; if (second > 1) { second = 0; morning(); if (roomId === 'lobby') { const P = game.rooms.lobby.cranes, c = craneAt(Date.now(), game.origami.craneMinutes, P.length); if (world.crane && world.crane.slot !== c.slot && world.crane.fly === undefined) world.crane.fly = 0; if (!world.crane && save.purse.left('crane') && !save.purse.slots.includes(c.slot)) world.crane = { x: P[c.place][0], z: P[c.place][1], slot: c.slot }; }
    if (world.song) { const s = world.song, t = s.t; ui.bit([t.x, t.d.tall * .8, t.z], '♪', { color: ['#c8431f', '#2e968f', '#a34f74'][s.tick++ % 3], sx: .3 }); } for (const p of world.people) if (p.on && p.f.lie > .8) ui.bit([p.x, 1.0, p.z], 'z', { life: 2.2, sx: .25, color: 'var(--ink)' }); else if (p.on?.t.info.use === 'bathe') ui.bit([p.x + Math.random() * .6 - .3, .8, p.z], '~', { life: 2, color: '#fff' }); }
}
function loop(now) {
  requestAnimationFrame(loop); if (document.hidden) { last = 0; return; } const raw = last ? (now - last) / 1000 : .016; last = now; if (!world.me) return; for (let left = min(raw, .1); left > 1e-4; left -= .017) moment(min(left, .017)); world.follow(min(raw, .1));
  tm = calm ? timeNow() : ease(tm, timeNow(), raw * 1.5); sky = skyAt(tm); S = world.palette(sky.day); document.body.classList.toggle('night', tm > 1.55); if ((hoverT += raw) > .1) { hoverT = 0; pointAt(); sound.weather(max(0, min(1, (tm - 1.5) / .7)), !!world.room.deck); }
  const sc = world.scene(sky, S); sc.fly = fireflies(sc); sc.cam = cam; sc.S = S; E.render(sc, sky, calm ? 0 : world.clock); ui.frame(min(raw, .1)); count++; slow = slow * .95 + raw * .05; if (count > 90 && slow > .03 && E.quality > .5) { E.quality *= .8; count = 0; slow = .016; layout(); }
}

// ---------- begin
save.purse.roll(today); { const { Actor } = await import('./world.js'); world.me = new Actor(E, save.look, 130); world.people = [world.me]; } save.auto = fresh; purse(); place(arrived ? 'lobby' : HOME, placeData(arrived ? 'lobby' : HOME), 'gate'); tell(); keep(); requestAnimationFrame(loop);
if (fresh && !arrived) { ui.show('look'); ui.toast('This is you. Change anything you like, then press Done.', 6000); } else if (fresh) setTimeout(() => ui.toast('Welcome to the Landing. Every door is somebody’s room. The first one is yours.', 7000), 900);
net.name = save.name; net.color = color(); if (!query.has('solo')) {
  const v = query.get('village') || game.village || (['localhost', '127.0.0.1'].includes(location.hostname) ? `ws://${location.host}/village` : ''); if (v) net.addVillage(v, !query.get('village') && !game.village);
  if (query.get('omnia') !== 'off') import(query.get('omnia') || 'https://callumhyoung.github.io/omnia/kit/omnia.js').then(k => k.join()).then(o => { omnia = o; if (o.arrived && o.me.name) { save.name = o.me.name; if (fresh) app.setHome({ name: `${save.name}’s room` }); } else if (fresh && o.known && save.name === save.look.name) { save.name = o.me.name; app.setHome({ name: `${save.name}’s room` }); if (ui.open === 'look') ui.paint(); } net.addOmnia(o); hello(); keep(); refresh(); }).catch(() => refresh());
}
if (['localhost', '127.0.0.1'].includes(location.hostname)) self.lampfolk = { app, world, net, ui, enter, tap, get room() { return roomId; }, get busy() { return busy; } };
