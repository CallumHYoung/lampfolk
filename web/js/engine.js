// Draws one scene: { cam, draws, objects, pads, room, focus, span }.
import { SH } from './shaders.js';
import { FLOATS, norm, cross, sub } from './mesh.js';
import { asRGB, dot3, lin1, M4 } from './maths.js';

export function makeEngine(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return null;
  gl.getExtension('OES_texture_float_linear');
  const compile = (vs, fs, name) => {
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error(name, gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error(name, gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = { l: gl.getUniformLocation(p, a.name), t: a.type }; }
    return { p, u };
  };
  const set = (P, vals) => { let unit = 0; for (const k in vals) { const q = P.u[k], v = vals[k]; if (!q) continue; const l = q.l;
    switch (q.t) { case gl.FLOAT: gl.uniform1f(l, v); break; case gl.FLOAT_VEC2: gl.uniform2fv(l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(l, v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(l, false, v); break; case gl.INT: case gl.BOOL: gl.uniform1i(l, v); break; case gl.INT_VEC4: gl.uniform4iv(l, v); break; case gl.INT_VEC2: gl.uniform2iv(l, v); break;
      default: gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(l, unit++); } } };
  const tex = (w, h, i, f, t, filt) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, f, t, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filt], [gl.TEXTURE_MAG_FILTER, filt], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return x; };
  const target = (cols, depth) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); cols.forEach((c, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, c, 0)); if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); gl.drawBuffers(cols.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return f; };
  const PG = compile(SH.gvs, SH.gfs, 'geometry'), PS = compile(SH.gvs, SH.sfs, 'shadow'), PL = compile(SH.quad, SH.light, 'light'), PB = compile(SH.quad, SH.blur, 'blur'), PP = compile(SH.quad, SH.paper, 'paper'), PW = compile(SH.quad, SH.glow, 'glow'), PF = compile(SH.quad, SH.final, 'final');
  const SM = 2048, smap = tex(SM, SM, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  const scol = tex(SM, SM, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR), fShadow = target([scol], smap), empty = gl.createVertexArray();
  const OW = 256, OH = 9, od = tex(OW, OH, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST), odata = new Float32Array(OW * OH * 4);
  let T = {}, W = 1, H = 1, rs = 1, dpr = 1;

  const E = { quality: 1, get rs() { return rs; }, get W() { return W; }, get H() { return H; } };
  E.upload = b => { const vao = gl.createVertexArray(), bufs = [gl.createBuffer(), gl.createBuffer()]; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, bufs[0]); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b.v), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufs[1]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(b.i), gl.STATIC_DRAW); [[3, 0], [3, 3], [2, 6], [4, 8]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, FLOATS * 4, o * 4); }); gl.bindVertexArray(null); return { vao, bufs, n: b.i.length }; };
  E.free = m => { gl.deleteVertexArray(m.vao); m.bufs.forEach(b => gl.deleteBuffer(b)); };
  E.resize = () => {
    W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    rs = Math.max(1, Math.min(dpr * 2, Math.sqrt(4.8e6 / (W * H)))) * E.quality; const w = Math.round(W * rs), h = Math.round(H * rs); rs = w / W;
    for (const k in T) if (T[k] instanceof WebGLTexture) gl.deleteTexture(T[k]); else if (T[k] instanceof WebGLFramebuffer) gl.deleteFramebuffer(T[k]);
    const lw = w >> 1, lh = h >> 1, bw = w >> 2, bh = h >> 2, N_ = gl.NEAREST, HF = gl.HALF_FLOAT, A = gl.RGBA;
    T = { w, h, lw, lh, bw, bh, g0: tex(w, h, gl.RGBA8, A, gl.UNSIGNED_BYTE, N_), g1: tex(w, h, gl.RGBA16F, A, HF, N_), g2: tex(w, h, gl.RGBA32F, A, gl.FLOAT, N_), g3: tex(w, h, gl.RGBA16F, A, HF, N_), gd: tex(w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, N_), l0: tex(lw, lh, gl.RGBA16F, A, HF, N_), l1: tex(lw, lh, gl.RGBA16F, A, HF, gl.LINEAR), c: tex(w, h, gl.RGBA8, A, gl.UNSIGNED_BYTE, gl.LINEAR), b0: tex(bw, bh, gl.RGBA16F, A, HF, gl.LINEAR), b1: tex(bw, bh, gl.RGBA16F, A, HF, gl.LINEAR) };
    T.fg = target([T.g0, T.g1, T.g2, T.g3], T.gd); T.fl0 = target([T.l0]); T.fl1 = target([T.l1]); T.fc = target([T.c]); T.fb0 = target([T.b0]); T.fb1 = target([T.b1]);
  };
  E.axes = cam => { const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw), ct = Math.cos(cam.th), st = Math.sin(cam.th); return { R: [c, 0, -s], U: [-s * st, ct, -c * st], D: [s * ct, st, c * ct], F: [s, 0, c] }; };
  E.sun = (cam, d) => { const C = E.axes(cam); return norm([0, 1, 2].map(i => C.R[i] * d[0] + C.F[i] * d[2] + (i === 1 ? d[1] : 0))); };
  E.pick = (x, y) => { if (!T.fg) return 0; gl.bindFramebuffer(gl.FRAMEBUFFER, T.fg); gl.readBuffer(gl.COLOR_ATTACHMENT1); const b = new Float32Array(4); gl.readPixels(Math.round(x * rs), Math.round((H - y) * rs), 1, 1, gl.RGBA, gl.FLOAT, b); return Math.round(b[3]); };
  E.onFloor = (cam, x, y, h = 0) => { const C = E.axes(cam), a = (x - cam.mid[0]) / cam.ppu, b = (cam.mid[1] - y) / cam.ppu, p = [0, 1, 2].map(i => cam.target[i] + C.R[i] * a + C.U[i] * b), s = (h - p[1]) / C.D[1]; return [p[0] + C.D[0] * s, p[2] + C.D[2] * s]; };
  E.toScreen = (cam, p) => { const C = E.axes(cam), q = sub(p, cam.target); return [cam.mid[0] + dot3(q, C.R) * cam.ppu, cam.mid[1] - dot3(q, C.U) * cam.ppu]; };
  const quad = (f, w, h, P, u) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); gl.useProgram(P.p); set(P, u); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const drawAll = (P, sc, shadow) => { let last = null; for (const d of sc.draws) { if (shadow && d.noShadow) continue; if (d.S !== last) { gl.uniform3fv(P.u.S.l, d.S); last = d.S; } gl.uniformMatrix4fv(P.u.M.l, false, d.M); if (P.u.id) gl.uniform1f(P.u.id.l, d.id); gl.uniform1f(P.u.breathe.l, d.breathe || 0); gl.bindVertexArray(d.mesh.vao); gl.drawElements(gl.TRIANGLES, d.mesh.n, gl.UNSIGNED_INT, 0); } };

  E.render = (sc, sky, time) => {
    const cam = sc.cam, C = E.axes(cam), L = E.sun(cam, sky.dir), x = norm(cross([0, 1, 0], L)), y = cross(L, x), e = sc.span, d = 14, c = sc.focus;
    const LM = [x[0] / e, y[0] / e, -L[0] / d, 0, x[1] / e, y[1] / e, -L[1] / d, 0, x[2] / e, y[2] / e, -L[2] / d, 0, -dot3(x, c) / e, -dot3(y, c) / e, dot3(L, c) / d, 1];
    const cu = { cT: cam.target, cR: C.R, cU: C.U, cD: C.D, cS: [2 * cam.ppu / W, 2 * cam.ppu / H], cO: [cam.mid[0] / W * 2 - 1, 1 - cam.mid[1] / H * 2], res: [T.w, T.h] };
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fShadow); gl.viewport(0, 0, SM, SM); gl.clearBufferfv(gl.COLOR, 0, [1, 1, 1, 1]); gl.clearBufferfv(gl.DEPTH, 0, [1]); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); gl.useProgram(PS.p); set(PS, { LM, shadow: 1, ...cu }); drawAll(PS, sc, true); gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.fg); gl.viewport(0, 0, T.w, T.h); for (let i = 0; i < 4; i++) gl.clearBufferfv(gl.COLOR, i, [0, 0, 0, 0]); gl.clearBufferfv(gl.DEPTH, 0, [1]); gl.useProgram(PG.p); set(PG, { shadow: 0, ...cu }); drawAll(PG, sc); gl.disable(gl.DEPTH_TEST);
    // what the shader needs to know about each object
    odata.fill(0); const put = (i, r, v) => odata.set(v, (r * OW + i) * 4); const lights = [];
    for (const o of sc.objects) { const g = o.glow || 0, tint = o.tint || [1.75, 1.42, 1.0]; put(o.id, 1, [...(o.bulb || [0, -99, 0]), g]); put(o.id, 2, [o.patSize || 1, 0, 0, o.R || .8]); put(o.id, 3, [o.pat || 0, o.patSlot ?? -1, o.pat2 || 0, o.pat2Slot ?? -1]); put(o.id, 4, [...asRGB(o.patCol || '#ffffff'), o.rib || .105]); put(o.id, 5, [...tint, 0]);
      if (g > .004 && !o.noSpill) { const k = lin1(o.col || '#ffd98a'); lights.push([o, g * (o.spill ?? 1), k.map((v, i) => v * tint[i] * [.57, .61, .68][i])]); } }
    lights.slice(0, 40).forEach(([o, g, k], i) => { put(i, 6, [...o.bulb, g]); put(i, 7, [...k, o.id]); }); (sc.pads || []).forEach((p, i) => put(i, 8, p));
    gl.bindTexture(gl.TEXTURE_2D, od); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, OW, OH, gl.RGBA, gl.FLOAT, odata);
    const upp = W / (cam.ppu * T.w);
    quad(T.fl0, T.lw, T.lh, PL, { ...cu, g1: T.g1, gd: T.gd, sc: scol, sm: smap, LM, soft: (sc.soft || .085) / sc.span, upp, lres: [T.lw, T.lh] });
    quad(T.fl1, T.lw, T.lh, PB, { t: T.l0, gd: T.gd, res: [T.w, T.h], lres: [T.lw, T.lh] });
    quad(T.fc, T.w, T.h, PP, { ...cu, g0: T.g0, g1: T.g1, g2: T.g2, g3: T.g3, gd: T.gd, lt: T.l1, od, S: sc.S, L, sunC: sky.sun, upC: sky.up, downC: sky.down, backC: sky.back, deep: sky.deep, skyC: sky.sky, hi: sky.hi, lo: sky.lo, upp, time, moon: sky.moon, dayK: sky.day, expo: sky.expo, mid: [cam.mid[0] * rs, (H - cam.mid[1]) * rs], nL: Math.min(40, lights.length), nP: (sc.pads || []).length, room: sc.room?.win ? 1 : 0, up4: sc.room?.up || [0, 0, 0, 0], RN: sc.room?.n || 7, koi: sc.koi || [sc.focus[0], sc.focus[2], 5.7], win0: sc.room?.win0 || 0, win: sc.room?.win || [0, 0, 1, 1], K: sc.room?.K || [0, 0, 0, 0] });
    quad(T.fb0, T.bw, T.bh, PW, { t: T.c, first: 1, d: [0, 0] }); for (const k of [1, 2.4]) { quad(T.fb1, T.bw, T.bh, PW, { t: T.b0, first: 0, d: [k, 0] }); quad(T.fb0, T.bw, T.bh, PW, { t: T.b1, first: 0, d: [0, k] }); }
    quad(null, canvas.width, canvas.height, PF, { t: T.c, b: T.b0, out_: [canvas.width, canvas.height], glow: sky.glow, fly: sc.fly || new Float32Array(56) });
  };
  // ---------- pictures for buttons, drawn off screen and copied into a 2D canvas
  let PT, tf, tr, tq = 0, buf;
  E.thumb = (to, draws, S, v) => {
    const q = to.width; PT ||= compile(SH.thumbV, SH.thumbF, 'thumb');
    if (tq !== q) { tq = q; buf = new Uint8Array(q * q * 4); const rb = (f, n) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, q, q); return r; }; tf = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, tf); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb(gl.RGBA8, 4)); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb(gl.DEPTH_COMPONENT24, 4)); tr = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, tr); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb(gl.RGBA8, 0)); }
    const C = E.axes(v); gl.bindFramebuffer(gl.FRAMEBUFFER, tf); gl.viewport(0, 0, q, q); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); gl.clearBufferfv(gl.DEPTH, 0, [1]); gl.enable(gl.DEPTH_TEST); gl.useProgram(PT.p);
    set(PT, { cT: v.target, cR: C.R, cU: C.U, cD: C.D, zoom: 1 / v.half, upp: 2 * v.half / q, S, patC: asRGB(v.patCol || '#ffffff'), pt: [v.pat || 0, v.patSlot ?? -1], tint: v.tint || [1.6, 1.4, 1.1], ps: v.patSize || 1 });
    for (const d of draws) { gl.uniformMatrix4fv(PT.u.M.l, false, d.M); if (d.pat) gl.uniform2iv(PT.u.pt.l, d.pat[0]), gl.uniform3fv(PT.u.patC.l, asRGB(d.pat[1])); gl.bindVertexArray(d.mesh.vao); gl.drawElements(gl.TRIANGLES, d.mesh.n, gl.UNSIGNED_INT, 0); }
    gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, tf); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, tr); gl.blitFramebuffer(0, 0, q, q, 0, 0, q, q, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, tr); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(0, 0, q, q, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    const im = new ImageData(q, q); for (let y = 0; y < q; y++) for (let x = 0; x < q; x++) { const i = (y * q + x) * 4, j = ((q - 1 - y) * q + x) * 4, a = buf[j + 3]; im.data[i] = a ? buf[j] * 255 / a : 0; im.data[i + 1] = a ? buf[j + 1] * 255 / a : 0; im.data[i + 2] = a ? buf[j + 2] * 255 / a : 0; im.data[i + 3] = a; }
    to.getContext('2d').putImageData(im, 0, 0);
  };
  return E;
}
