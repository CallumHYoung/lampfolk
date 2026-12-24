// Meeting other people. Two ways in, and the game does not care which one someone used:
//   Omnia      browsers talk straight to each other, no server
//   a village  a small relay (tools/serve.mjs), which is also how the Godot game joins
// Everyone is known by `pid`, so somebody who can be reached both ways still counts once.
const STATE_MS = 100;

export class Net {
  constructor(pid) { this.pid = pid; this.people = new Map(); this.links = []; this.state = { p: pid }; this.fns = {}; this.seen = new Set(); this.name = 'Someone'; this.color = '#ffd05c'; }
  on(type, fn) { (this.fns[type] ||= []).push(fn); }
  emit(type, ...a) { for (const f of this.fns[type] || []) try { f(...a); } catch (e) { console.error('[lampfolk]', e); } }
  get online() { return this.links.some(l => l.up); }

  /** Tell everyone how you are. Sent at most ten times a second. */
  set(patch) { Object.assign(this.state, patch); this.timer ??= setTimeout(() => { this.timer = null; for (const l of this.links) l.state(this.state); }, STATE_MS); }
  /** Send something to one person by pid, or to everybody. */
  send(data, pid) {
    data = { ...data, n: Math.random().toString(36).slice(2, 10) };
    if (pid) { const p = this.people.get(pid); for (const l of this.links) if (p?.via.has(l)) return l.send(data, p.via.get(l)); return; }
    for (const l of this.links) l.send(data);
  }
  setName(name, color) { this.name = name; this.color = color; for (const l of this.links) l.hello?.(); }

  meet(link, id, name, color, state) {
    if (!state || typeof state.p !== 'string' || !/^[a-z0-9]{8,24}$/.test(state.p) || state.p === this.pid) return;
    let p = this.people.get(state.p); const fresh = !p; if (fresh) this.people.set(state.p, p = { pid: state.p, via: new Map() });
    p.via.set(link, id); p.name = String(name || 'Someone').slice(0, 24); p.color = color; p.state = state; this.emit(fresh ? 'join' : 'change', p);
  }
  part(link, id) { for (const p of this.people.values()) if (p.via.get(link) === id) { p.via.delete(link); if (!p.via.size) { this.people.delete(p.pid); this.emit('leave', p); } return; } }
  hear(link, id, data) {
    if (!data || typeof data !== 'object' || typeof data.t !== 'string') return; for (const p of this.people.values()) if (p.via.get(link) === id) {
      if (typeof data.n === 'string') { if (this.seen.has(data.n)) return; this.seen.add(data.n); if (this.seen.size > 400) this.seen.delete(this.seen.values().next().value); }
      return this.emit('message', p, data); }
  }

  // ---------- through Omnia
  addOmnia(omnia) {
    const link = { up: omnia.status === 'online', state: s => omnia.set(s), send: (d, id) => omnia.send(d, id) }; this.links.push(link);
    const see = p => this.meet(link, p.id, p.name, p.color, p.state);
    omnia.on('join', see); omnia.on('change', see); omnia.on('leave', p => p && this.part(link, p.id)); omnia.on('message', m => this.hear(link, m.from.id, m.data)); omnia.on('status', s => { link.up = s === 'online'; this.emit('status'); });
    for (const p of omnia.here.values()) see(p); omnia.set(this.state);
  }
  // ---------- through a village
  addVillage(url, quiet = false) {
    let ws, wait = 1000, ever = false; const link = { up: false, url, state: s => push({ t: 'state', state: s }), send: (data, id) => push({ t: 'to', id, data }), hello: () => push({ t: 'hello', name: this.name, color: this.color, state: this.state }), close: () => { link.done = true; ws?.close(); } };
    const push = m => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); }; this.links.push(link);
    const open = () => {
      if (link.done) return; try { ws = new WebSocket(url); } catch { return; }
      ws.onopen = () => { link.up = ever = true; wait = 1000; link.hello(); this.emit('status'); };
      ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.t === 'peer') this.meet(link, m.id, m.name, m.color, m.state); else if (m.t === 'gone') this.part(link, m.id); else if (m.t === 'from') this.hear(link, m.id, m.data); };
      ws.onclose = () => { link.up = false; for (const p of [...this.people.values()]) if (p.via.has(link)) this.part(link, p.via.get(link)); this.emit('status'); if (quiet && !ever) { this.links.splice(this.links.indexOf(link), 1); return; } setTimeout(open, wait = Math.min(wait * 1.7, 20000)); };
    }; open(); return link;
  }
}
