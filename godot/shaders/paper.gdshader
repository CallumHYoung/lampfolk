// Everything made of paper, wood or straw. By day the sun comes through the sheets and tints its own shadow.
// By night they are lit from inside. There are no light nodes: a lamp is a bulb position on the thing itself.
shader_type spatial;
render_mode cull_disabled, specular_disabled, shadows_disabled, fog_disabled;
#include "common.gdshaderinc"
#include "prints.gdshaderinc"

uniform sampler2D paints : filter_nearest, repeat_disable; // 32 colours a row, one row for each thing
uniform bool walled = true;
uniform vec4 win = vec4(3.35, 1.62, 1.05, 1.72); // the window: middle, sill, half width, height
uniform vec4 walls_up = vec4(1, 1, 0, 0);
uniform float tiles = 7.;
uniform vec3 sky_hi = vec3(.5);
uniform vec3 sky_lo = vec3(.8);
instance uniform vec4 bulb = vec4(0, -99, 0, 0); // where the light inside is, and how bright
instance uniform vec4 body = vec4(.8, .105, 1, 0); // how far its light reaches, rib spacing, print size, row in `paints`
instance uniform vec4 prints = vec4(0, -1, 0, -1); // print and the slot it goes on, twice
instance uniform vec4 print_col = vec4(1, 1, 1, 1); // colour, and which thing this is
instance uniform vec4 tint = vec4(1.75, 1.42, 1, 0); // the colour of the flame, and breathing

const int FLOOR2 = 1, TRIM = 4;
varying flat vec4 kind_of; // colour slot, part, what it is made of
varying flat vec3 colour;
varying vec3 at;
varying vec3 up;
varying vec2 edge_h;

void vertex() {
	vec4 c = CUSTOM0; kind_of = vec4(floor(c.y * 255. + .5), floor(c.z * 255. + .5), floor(c.w * 255. + .5), 0.);
	colour = texelFetch(paints, ivec2(int(kind_of.x), int(body.w + .5)), 0).rgb;
	edge_h = vec2(c.x * 2. - 1., VERTEX.y); VERTEX.y *= 1. + tint.w;
	at = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz; up = mat3(MODEL_MATRIX) * NORMAL;
}

float strands(vec2 u, float s) {
	float a = n2(u * vec2(4., 21.) + s), b = n2(vec2(u.x * .8 + u.y * .6, u.y * .8 - u.x * .6) * vec2(19., 3.5) + s * 3.);
	return smoothstep(.030, .0, abs(a - .5)) * .42 * smoothstep(.35, .7, n2(u * 5. + s)) + smoothstep(.026, .0, abs(b - .46)) * .36 * smoothstep(.4, .7, n2(u * 4. - s));
}
// bamboo moving outside the screens, soft because the paper scatters it
float leaf_at(vec2 p, float a, float len, float w) { p = mat2(vec2(cos(a), sin(a)), vec2(-sin(a), cos(a))) * p; float t = clamp(p.x / len, 0., 1.); return p.x < 0. || p.x > len ? 0. : smoothstep(.022, -.022, abs(p.y) - w * sin(3.1416 * pow(t, .65))); }
float bamboo(vec2 u) {
	float s = 0.; u.x += (sin(now * .55 + u.y * .7) * .05 + sin(now * 1.3 + u.x) * .012) * u.y * .35;
	for (int i = 0; i < 4; i++) {
		float f = float(i), x = .85 + f * 1.80 + h1(f + 3.) * .7, wd = .030 + .012 * h1(f + 8.), y = u.y * .95 + h1(f), sx = x + (u.y - 1.5) * (.05 + .06 * (h1(f + 5.) - .5));
		s = max(s, smoothstep(wd + .022, wd - .022, abs(u.x - sx)) * (.62 - .45 * smoothstep(.46, .49, abs(fract(y) - .5))));
		for (int k = 0; k < 4; k++) {
			float jy = float(k) + 1. - h1(f) * 1.05; vec2 q = u - vec2(x + (jy - 1.5) * .05, jy / .95 + .02); if (abs(q.x) > 1.1 || abs(q.y) > 1.) continue; // a fan of leaves at each joint
			float side = mod(f + float(k), 2.) * 2. - 1., sw = sin(now * .8 + f * 2. + float(k)) * .07;
			for (int m = 0; m < 4; m++) { float g = float(m), h = h1(f * 7. + float(k) * 3. + g); vec2 b = vec2(side * (.10 + .15 * g), .10 + .02 * g); s = max(s, leaf_at(q - b, (side > 0. ? -.35 - h * .95 : 3.49 + h * .95) + sw, .42 + .22 * h, .050 + .02 * h) * (.42 + .16 * h)); }
		}
	}
	return s;
}
// paper hills and sky through the window
vec3 view_out(vec2 u, float px) {
	float y = (u.y - win.y) / win.w; vec3 c = mix(lin(sky_lo), lin(sky_hi), smoothstep(.1, 1., y)); vec2 q = u - vec2(win.x + .42, win.y + 1.2); float r = length(q);
	c += mix(vec3(1.0, .72, .38) * day, vec3(1.5, 1.42, 1.15), moon) * smoothstep(.25, .235, r) * (.82 + .25 * n2(u * 9.) * moon); c += vec3(.35, .38, .36) * exp(-r * 3.2) * mix(.5, 1., moon);
	vec2 s = u * 11.; c += step(.93, h2(floor(s))) * smoothstep(.16, .04, length(fract(s) - .5)) * .8 * moon; float cl = 0.;
	for (int i = 0; i < 3; i++) { vec2 p = u - vec2(win.x - 1. + mod(float(i) * .9 + now * .02, 2.6), win.y + .98 + .24 * float(i % 2)); cl = max(cl, aa(.10 - length(p * vec2(.62, 1.)), px)); cl = max(cl, aa(.075 - length((p - vec2(.15, -.02)) * vec2(.7, 1.)), px)); }
	c = mix(c, vec3(1.) * mix(.10, 1.05, day), cl * .8 * (1. - moon * .7));
	float a = .46 + .10 * sin(u.x * 2.1 + 1.), b = .30 + .12 * sin(u.x * 3.1); vec3 g1 = mix(vec3(.03, .10, .11), vec3(.36, .62, .50) * (.5 + .6 * day), max(day, .12)), g2 = mix(vec3(.015, .06, .06), vec3(.17, .45, .27) * (.5 + .6 * day), max(day, .08));
	c = mix(c, g1, aa(a - (u.y - win.y), px)); return mix(c, g2, aa(b - (u.y - win.y), px));
}
// moonlight on the floor, through the window
float beam(vec3 w, vec3 n) {
	if (!walled || walls_up.x < .02 || sun_dir.x > -.2) return 0.; float t = (w.x - .05) / -sun_dir.x; if (t < .2) return 0.; vec3 h = w + sun_dir * t; float x = tiles - h.z - win.x, y = h.y - win.y, b = .012 + t * .02;
	return smoothstep(win.z + b, win.z - b, abs(x)) * smoothstep(-b, b, y) * smoothstep(win.w + b, win.w - b, y) * smoothstep(.03 - b * .4, .03 + b, abs(x)) * smoothstep(.03 - b * .4, .03 + b, abs(y - win.w * .58)) * max(dot(n, sun_dir), 0.) * walls_up.x * smoothstep(.2, .45, -sun_dir.x);
}
// inside the room the sun arrives through paper screens, or straight in through the window
float indoors(vec3 w) {
	if (!walled || w.y < -.04) return 1.; float s = 1.; vec3 L = sun_dir;
	for (int i = 0; i < 4; i++) {
		if (walls_up[i] < .02) continue; float a = i == 0 ? w.x : i == 1 ? w.z : i == 2 ? tiles - w.x : tiles - w.z, v = i == 0 ? -L.x : i == 1 ? -L.z : i == 2 ? L.x : L.z; if (v < .06 || a < -.02) continue;
		vec3 h = w + L * (a / v); float k = smoothstep(.05, -.05, h.y - 3.95 * walls_up[i]) * step(-.2, h.x) * step(h.x, tiles + .2) * step(-.2, h.z) * step(h.z, tiles + .2);
		if (i == 0) { vec2 q = vec2(tiles - h.z - win.x, h.y - win.y); float b = .015 + a * .012, o = smoothstep(win.z + b, win.z - b, abs(q.x)) * smoothstep(-b, b, q.y) * smoothstep(win.w + b, win.w - b, q.y) * (1. - smoothstep(.035 + b * .5, .035 - b * .3, abs(q.x))) * (1. - smoothstep(.035 + b * .5, .035 - b * .3, abs(q.y - win.w * .58))); s *= mix(1., mix(.36, 2.05, o), k); }
		else s *= mix(1., .44, k);
	}
	return s;
}

void fragment() {
	int slot = int(kind_of.x + .5), kind = int(kind_of.z + .5), row = int(body.w + .5), id = int(print_col.w + .5);
	float part = kind_of.y; vec3 cD = INV_VIEW_MATRIX[2].xyz, soft_part = vec3(0.), c = vec3(0.), n = normalize(up); ROUGHNESS = 1.; SPECULAR = 0.; METALLIC = 0.;
	vec2 sx = vec2(dFdx(VERTEX.x), dFdy(VERTEX.y)), gu = vec2(dFdx(UV.x), dFdy(UV.x)) / sx, gv = vec2(dFdx(UV.y), dFdy(UV.y)) / sx, d = vec2(-gu.y, gu.x) / max(length(gu), 1e-5); // which way the sheet runs on the screen, worked out before any branch
	if (dot(d, gv) < 0.) d = -d;
	if (CAMERA_VISIBLE_LAYERS == 2u) { // the sun is looking: write down how near this is and what colour it lets through
		vec3 q = floor(colour * 31. + .5); bool thin = kind == 1 || kind == 5 || kind == 6 || kind == 8;
		ALBEDO = vec3(0.); EMISSION = vec3(.5 + dot(at - sun_focus, sun_dir) / 28., (q.x * 32. + q.y) / 1024., (q.z * 2. + (thin ? 1. : 0.)) / 64.);
	} else {
		if (dot(n, cD) < -.12) n = -n;
		NORMAL = normalize((VIEW_MATRIX * vec4(n, 0.)).xyz); vec3 flat_n = n; float px = 2. / (abs(PROJECTION_MATRIX[1][1]) * VIEWPORT_SIZE.y); vec2 uv = UV;
		vec3 b = lin(colour), L = sun_dir; vec3 l = sunlight(at, n, sun_soft, FRAGCOORD.xy) * indoors(at);
		float fib = strands(uv, part), mot = n2(uv * 9. + part) * .6 + n2(uv * 31. + part) * .4; bool ob = id > 5; vec3 sp = spill(at, n, ob ? id : -1) * .62; float bm = beam(at, n);
		vec3 hemi = mix(down_col, up_col, n.y * .5 + .5); float I = ob ? bulb.w : 0.;
		if (kind == 3) { // straw mats
			vec2 t = uv, k = floor(vec2(t.x / 2., t.y)); if (mod(k.y, 2.) > .5) t.x += 1.; float mx = fract(t.x / 2.) * 2., my = fract(t.y), m = min(min(mx, 2. - mx), min(my, 1. - my)), rush = .80 + .28 * n2(vec2(t.x * 5., t.y * 70.)) + .10 * sin(t.x * 42.);
			float bd = smoothstep(.045 + px, .045 - px, m); b = mix(b * rush, lin(texelFetch(paints, ivec2(FLOOR2, row), 0).rgb) * (.8 + .4 * step(.5, fract((mx + my) * 9.))), bd) * (1. - .4 * line(m, .004, px));
			soft_part = b * (hemi + sp); c = b * sun_col * max(dot(n, L), 0.) * l + b * bm * vec3(.24, .38, .50) * moon;
		} else if (kind == 2) { // paper screens
			vec3 f = normalize(vec3(cD.x, 0, cD.z)), wd = lin(texelFetch(paints, ivec2(TRIM, row), 0).rgb); bool face = abs(n.y) < .5 && dot(n, f) > .3 && uv.y < 3.88 && uv.x > -.01 && uv.x < tiles + .01;
			vec3 wood_soft = wd * (hemi + sp), wood = wd * sun_col * max(dot(n, L), 0.) * l;
			if (face) {
				float gx = abs(fract(uv.x / .5 + .5) - .5) * .5, gy = abs(fract((uv.y - .2) / .62 + .5) - .5) * .62, big = abs(fract(uv.x / 1.75 + .5) - .5) * 1.75, bar = max(max(line(gx, .011, px), line(gy, .011, px)), line(big, .045, px));
				float sun = .62 + .55 * max(-dot(n, L), 0.), bs = bamboo(uv) * mix(.66, .35, moon); vec3 pp = b * (.86 + .22 * fib + .16 * mot) * (1. - .22 * line(gx - .02, .02, px) - .16 * line(gy - .02, .02, px));
				soft_part = mix(pp * (mix(down_col, up_col, .5) * .62 + sp * 1.15 + back_col * sun * (1. - bs) * .45), wood_soft * .9, bar); c = mix(pp * (back_col * sun * (1. - bs) * .55 + vec3(0., .002, .003)), wood * .9, bar);
			} else { soft_part = wood_soft * 1.1; c = wood * 1.1; }
		}
		else if (kind == 4) c = view_out(uv, px);
		else if (kind == 9) c = b * (.35 + 1.15 * day + I * 1.5) * (.62 + .5 * smoothstep(0., 2.3, edge_h.y)); // the light on the other side of a door
		else {
			bool pap = kind == 1 || kind == 6 || kind == 8;
			if (ob && pap) { int k = slot == int(prints.y + .5) ? int(prints.x + .5) : slot == int(prints.w + .5) ? int(prints.z + .5) : 0; if (k > 0) b = mix(b, lin(print_col.rgb), print_at(k, uv * body.z, px * body.z) * .92); }
			if (pap || kind == 5) {
				float rib = 0., crease = smoothstep(.25, .95, edge_h.x);
				if (kind != 6 && kind != 5 && abs(n.y) < .80) { // folds between the ribs
					vec3 Tv = normalize(INV_VIEW_MATRIX[0].xyz * d.x + INV_VIEW_MATRIX[1].xyz * d.y - cD * (dot(n, INV_VIEW_MATRIX[0].xyz) * d.x + dot(n, INV_VIEW_MATRIX[1].xyz) * d.y) / max(dot(n, cD), .12));
					float pit = body.y, v = fract(uv.y / pit) - .5, w = max(.0055, px * .5); rib = smoothstep(w + px, w, (.5 - abs(v)) * pit); n = normalize(n + Tv * v * .62);
				}
				n = normalize(n + .10 * (vec3(n3(at * 9.), n3(at * 9. + 5.), n3(at * 9. + 9.)) - .5)); hemi = mix(down_col, up_col, n.y * .5 + .5);
				vec3 pb = b * (.93 + .10 * fib + .07 * mot); float nl = dot(flat_n, L), nv = max(dot(flat_n, cD), 0.), lg = clamp(l.g, 0., 1.);
				vec3 thru = pow(pb, vec3(1.32)) * 1.12 * sun_col * (.16 + .50 * smoothstep(-.1, -1., nl) + .34 * smoothstep(-.55, .25, nl) * smoothstep(.55, -.05, nl)) * mix(.62, 1., lg) * (1. - .30 * rib) * (kind == 5 ? .9 : 1.); // sun coming through the sheet
				soft_part = pb * (hemi + sp) + thru * .60; c = pb * sun_col * max(dot(n, L), 0.) * l + thru * .40;
				if (kind == 1 || kind == 8) { float k = mix(1., .84, day); soft_part *= k; c = c * k + pow(pb, vec3(1.18)) * sun_col * vec3(1.05, .92, .74) * (.68 * pow(nv, 1.6) * (1. - .55 * rib) * (.55 + .45 * smoothstep(-.6, .7, -dot(flat_n, INV_VIEW_MATRIX[0].xyz) + .4 * flat_n.y)) * clamp(l.g * .6 + .4, 0., 1.2)); }
				float dark = (1. - .26 * rib) * (1. - .10 * crease); soft_part *= dark; c *= dark;
				vec3 e = at - bulb.xyz; float q = dot(e, e) / (body.x * body.x), gl = I * (.10 + 1.55 * exp(-q * 1.9)) * (.26 + .86 * nv * nv) * (.86 + .22 * fib + .16 * mot);
				if (kind == 5) { float vein = line(fract(uv.x / .07) * .07 - .035, .004, px); c += pb * vec3(.8, 1., .55) * I * (.20 + .35 * exp(-q)) * (1. - .3 * vein); c *= 1. - .16 * vein; soft_part *= 1. - .16 * vein; }
				else { if (kind == 8) gl *= 1.25; gl *= (1. - .45 * rib) * (1. - .42 * crease) * 1.62 / (.62 + 1.05 * dot(pb, vec3(.3, .55, .15))); vec3 dk = pow(pb, vec3(1.75)); c += mix(dk, pb, clamp(gl * .62, 0., 1.)) * gl * tint.rgb + tint.rgb * (pb * .12 + vec3(.055, .045, .028)) * gl * gl; }
			} else if (kind == 7) { soft_part = b * mix(down_col, up_col, .6) * .7; c = b * sun_col * .154 + b * I * .10; } // ink
			else {
				b *= (.86 + .28 * n2(uv * vec2(34., 3.) + part)) * 1.05; soft_part = b * (hemi + sp); c = b * sun_col * max(dot(n, L), 0.) * l;
				if (ob) { vec3 e = at - bulb.xyz; c += b * tint.rgb * I * .16 * exp(-dot(e, e) / (body.x * body.x)); } else if (kind == 0) c += b * back_col * .12;
			}
			c += b * bm * vec3(.24, .38, .50) * moon;
		}
		ALBEDO = soft_part; EMISSION = c; // the environment's plain white light and SSAO only touch the soft part
	}
}
