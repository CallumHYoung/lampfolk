// What the paper and the water both need: noise, the sun's own view of the room, and light from the lamps.
uniform vec3 sun_dir = vec3(-.5, .8, -.3);
uniform vec3 sun_col = vec3(1.);
uniform vec3 up_col = vec3(.5);
uniform vec3 down_col = vec3(.3);
uniform vec3 back_col = vec3(1.);
uniform float day = 1.;
uniform float moon = 0.;
uniform float now = 0.;
// The room seen from the sun (scripts/sun_view.gd). Red is how near it is, green and blue are its colour, packed.
uniform sampler2D sun_map : filter_nearest, repeat_disable;
uniform vec3 sun_focus;
uniform float sun_span = 6.5;
uniform float sun_soft = .1;
uniform int lamp_n = 0;
uniform vec4 lamp_pos[40]; // where, how bright
uniform vec4 lamp_col[40]; // colour, whose

float h1(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float h3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float n3(vec3 p) {
	vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
	return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
vec3 lin(vec3 c) { return pow(max(c, vec3(0.)), vec3(2.2)); }

// how much sun gets here, and what colour the paper in the way made it
vec3 sunlight(vec3 w, vec3 n, float soft, vec2 px) {
	vec3 x = normalize(cross(vec3(0, 1, 0), sun_dir)), y = cross(sun_dir, x), p = w + n * .035 - sun_focus, sum = vec3(0.);
	vec2 c = vec2(dot(p, x), -dot(p, y)) / sun_span * .5 + .5; float z = .5 + dot(p, sun_dir) / 28. + .0021, r0 = fract(52.9829189 * fract(dot(px, vec2(.06711056, .00583715)))) * 6.283;
	for (int i = 0; i < 20; i++) {
		float r = sqrt((float(i) + .5) / 20.) * soft / sun_span * .5, t = float(i) * 2.39996 + r0; vec2 u = c + vec2(cos(t), sin(t)) * r;
		if (u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) { sum += 1.; continue; }
		vec3 m = textureLod(sun_map, u, 0.).rgb; if (m.r < z) { sum += 1.; continue; }
		int g = int(m.g * 1024. + .5), b = int(m.b * 64. + .5); if ((b & 1) == 1) sum += pow(vec3(float(g >> 5), float(g & 31), float(b >> 1)) / 31., vec3(1.9)) * .80;
	}
	return sum / 20.;
}
// light from every lamp except the one we are looking at
vec3 spill(vec3 w, vec3 n, int self) {
	vec3 s = vec3(0.);
	for (int j = 0; j < lamp_n; j++) {
		if (int(lamp_col[j].w + .5) == self) continue;
		vec3 d = lamp_pos[j].xyz - w; float q = dot(d, d); if (q > 26.) continue;
		s += lamp_col[j].rgb * lamp_pos[j].w * clamp(dot(n, d) / sqrt(q + 1e-4) * .68 + .32, 0., 1.) / (.38 + q * 1.25) * smoothstep(26., 4., q);
	}
	return s;
}
