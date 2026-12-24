// Small sounds, all made by tools/sounds.mjs. Loaded after the first tap, because browsers keep quiet until then.
const NAMES = ['tap', 'step', 'place', 'coin', 'door', 'lamp', 'water', 'purr', 'bubble', 'drum', 'chime', 'pluck', 'page', 'paper', 'whoosh', 'chat', 'splash', 'sit', 'pop', 'shutter', 'slap', 'creak'];
export class Sound {
  constructor(on) { this.on = on; this.buf = {}; this.last = {}; }
  wake() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && this.on) this.ctx.resume(); return; } const AC = self.AudioContext || self.webkitAudioContext; if (!AC) return; this.ctx = new AC(); this.out = this.ctx.createGain(); this.out.gain.value = this.on ? .8 : 0; this.out.connect(this.ctx.destination);
    for (const n of NAMES) this.get(n); for (const n of ['pond', 'night']) this.loop(n); if (this.want) this.song(...this.want);
  }
  async get(n) { if (this.buf[n]) return this.buf[n]; return this.buf[n] = fetch(new URL(`../sounds/${n}.mp3`, import.meta.url)).then(r => r.arrayBuffer()).then(b => this.ctx.decodeAudioData(b)).then(b => this.buf[n] = b).catch(() => null); }
  set(on) { this.on = on; if (this.out) this.out.gain.setTargetAtTime(on ? .8 : 0, this.ctx.currentTime, .05); }
  play(n, vol = 1, rate = 1) { const b = this.buf[n]; if (!this.on || !(b instanceof AudioBuffer)) return; const now = this.ctx.currentTime; if (now - (this.last[n] || -9) < .03) return; this.last[n] = now; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(this.out); s.start(); }
  note(i) { const S = [0, 2, 4, 7, 9, 12, 14, 16, 19]; this.play('pluck', .9, 2 ** ((S[i] ?? 0) / 12)); }
  async song(file, at = 0) { this.hush(); this.want = [file, at, performance.now()]; if (!this.ctx) return; const mine = this.want, b = await this.get(file); if (this.want !== mine || !b) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; g.gain.setTargetAtTime(.55, this.ctx.currentTime, .4); s.connect(g).connect(this.out); s.start(0, (at + (performance.now() - mine[2]) / 1000) % b.duration); this.now = { s, g }; }
  /** The pond, always; crickets and a frog as it gets dark. Softer behind walls, softer still under a record. */
  async loop(n) { const b = await this.get(n); if (!b) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(this.out); s.start(0, Math.random() * b.duration); (this.air ||= {})[n] = g; }
  weather(dark, outside) { if (!this.air) return; const v = (outside ? 1 : .42) * (this.now ? .4 : 1), t = this.ctx.currentTime; this.air.pond?.gain.setTargetAtTime(.20 * v, t, .6); this.air.night?.gain.setTargetAtTime(.30 * v * dark, t, .6); }
  hush() { this.want = null; if (this.now) { const { s, g } = this.now; g.gain.setTargetAtTime(0, this.ctx.currentTime, .2); s.stop(this.ctx.currentTime + 1); this.now = null; } }
}
