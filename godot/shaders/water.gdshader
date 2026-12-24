// The pond: one flat sheet under everything, with rings, reflections of the paper, and koi.
shader_type spatial;
render_mode cull_disabled, unshaded, shadows_disabled, fog_disabled, depth_draw_never;
#include "common.gdshaderinc"
#include "prints.gdshaderinc"

uniform sampler2D screen : hint_screen_texture, filter_linear, repeat_disable;
uniform sampler2D depths : hint_depth_texture, filter_nearest, repeat_disable;
uniform vec3 deep = vec3(.2, .6, .6);
uniform vec3 sky_col = vec3(.7, .9, .9);
uniform float tiles = 7.;
uniform vec3 koi = vec3(3.5, 3.5, 5.7);
uniform vec4 floats[5]; // the drifting lights: where, how big, phase
uniform vec3 aim; // what the camera looks at, and where that is on the screen
uniform vec2 aim_at = vec2(.5);
varying vec3 at;
void vertex() { at = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz; }

float slab(vec3 g) { vec2 d = abs(g.xz - tiles * .5) - tiles * .5 - .2; return length(max(d, vec2(0.))) + min(max(d.x, d.y), 0.); }

// a rope: something else straight above it and straight below it. It would only leave speckles in the water
bool thin(vec2 v, float z, vec2 by, mat4 back) { bool out_ = true; for (float s = -1.; s < 2.; s += 2.) { vec4 h = back * vec4((v + by * s) * 2. - 1., textureLod(depths, v + by * s, 0.).r, 1.); out_ = out_ && abs(h.z / h.w - z) > .12; } return out_; }

void fragment() {
	vec3 cD = INV_VIEW_MATRIX[2].xyz, cR = INV_VIEW_MATRIX[0].xyz, w = at; float px = 2. / (abs(PROJECTION_MATRIX[1][1]) * VIEWPORT_SIZE.y), t = now; vec2 u = w.xz; vec3 l = sunlight(w, vec3(0, 1, 0), sun_soft * 2.2, FRAGCOORD.xy);
	vec2 rp = vec2(n2(u * 1.3 + t * .13) - .5, n2(u * 1.3 + vec2(7., -t * .11)) - .5) + .45 * vec2(n2(u * 3.3 - t * .2) - .5, n2(u * 3.3 + vec2(3., t * .23)) - .5);
	float s0 = slab(w), near = s0, ring = sin(s0 * 9. - t * 1.1 + rp.x * 4.) * exp(-max(s0, 0.) * .6);
	for (int i = 0; i < 5; i++) { vec4 p = floats[i]; float s = length(u - p.xy) - p.z; near = min(near, s); ring += sin(s * 13. - t * 1.6 + p.w + rp.x * 3.) * exp(-max(s, 0.) * 3.4) * .7; }
	float far = smoothstep(-6., 7., dot(w - aim, -normalize(vec3(cD.x, 0, cD.z)))); // far water shows more sky
	vec3 dp = lin(deep), sk = lin(sky_col), k = mix(dp * (.86 + .35 * (rp.x + .5)), sk, clamp(.03 + far * .30 + rp.y * .20 + ring * .07, 0., .9));
	k *= mix(vec3(1.), .55 + .45 * l, .75 * max(day, .25)); // coloured shadows on the water
	for (int i = 0; i < 5; i++) { // paper koi
		float f = float(i), a = t * (.10 + .02 * f) + f * 1.9; vec2 c = koi.xy + vec2(cos(a) * (koi.z + f * .55), sin(a + f) * (koi.z + f * .4)), e = normalize(vec2(-sin(a) * (koi.z + f * .55), cos(a + f) * (koi.z + f * .4))), q = u - c;
		q = vec2(dot(q, e), dot(q, vec2(-e.y, e.x))); if (abs(q.x) > .9 || abs(q.y) > .5) continue;
		q.y += sin(q.x * 5. + t * 4. + f) * .045 * (.6 - q.x); float x = clamp((q.x + .42) / .84, 0., 1.), bd = .115 * sin(3.1416 * pow(x, .62)) - abs(q.y) - .006, tail = q.x < -.34 && q.x > -.62 ? (.02 + .42 * (-.34 - q.x)) - abs(q.y) - .004 : -1., fin = .10 - length((abs(q.y) > .06 ? vec2(q.x - .12, abs(q.y) - .13) : vec2(9.)) * vec2(.8, 1.6)), m = max(max(aa(bd, px), aa(tail, px) * .8), aa(fin, px) * .7);
		vec3 kc = mix(vec3(1., .93, .80), lin(vec3(1., .42, .18)), smoothstep(.48, .54, n2(q * vec2(6., 7.) + f * 9.))); k *= 1. - .22 * smoothstep(.1, -.12, length((q - vec2(.05, .12)) * vec2(.45, 1.)) - .12);
		k = mix(k, kc * mix(vec3(.75, .55, .34) * 1.3, vec3(.95), day), m * .72); k += kc * vec3(1., .6, .3) * .10 * (1. - day) * max(exp(-dot(q, q) * 9.) - .1, 0.);
	}
	if (near < 3.2 && near > -.2) { // walk along the reflected ray until it meets something on the screen
		vec3 r = reflect(-cD, normalize(vec3(rp.x * .20 + ring * .02, 1, rp.y * .20))), o = w + vec3(0, .01, 0); float j = .25 * float((int(FRAGCOORD.x) & 1) + 2 * (int(FRAGCOORD.y) & 1));
		for (int i = 1; i < 44; i++) {
			vec4 q = PROJECTION_MATRIX * (VIEW_MATRIX * vec4(o + r * ((float(i) - j) * .052), 1.)); vec2 v = q.xy / q.w * .5 + .5; if (v.x < 0. || v.y < 0. || v.x > 1. || v.y > 1.) break;
			float z = textureLod(depths, v, 0.).r; if (z <= 0.) continue; vec4 h = INV_PROJECTION_MATRIX * vec4(v * 2. - 1., z, 1.); vec3 g = (INV_VIEW_MATRIX * vec4(h.xyz / h.w, 1.)).xyz; if (g.y < -.27) continue;
			float d = dot(g - (o + r * ((float(i) - j) * .052)), cD); if (d > 0. && d < .256 && !thin(v, h.z / h.w, vec2(0, .055 / px / VIEWPORT_SIZE.y), INV_PROJECTION_MATRIX)) { k = mix(k, textureLod(screen, v, 0.).rgb, smoothstep(44., 13., float(i)) * .52 * smoothstep(3.2, .6, near)); break; }
		}
	}
	k += spill(w, normalize(vec3(rp.x * .5, 1, rp.y * .5)), -1) * .10 * (.6 + 1.2 * max(ring + rp.x, 0.));
	vec2 ax = vec2(dot(u, cR.xz), dot(u, normalize(cD.xz))); float gz = n2(ax * vec2(2.6, 11.) + vec2(t * .22, 0.)) * n2(ax * vec2(4.3, 17.) - vec2(t * .31, t * .1)); k += sun_col * vec3(1., .95, .85) * smoothstep(.63, .77, gz + .10 * n2(u * .35 + t * .03) + ring * .03) * .20 * l.g * (.15 + .85 * day); // glints
	k += (sk * .5 + .05) * max(ring, 0.) * .30; k *= 1. - .45 * smoothstep(.14, -.05, near); vec2 v = (SCREEN_UV - aim_at) * vec2(VIEWPORT_SIZE.x / VIEWPORT_SIZE.y, 1.);
	ALBEDO = k * (1.05 - .42 * dot(v, v));
}
