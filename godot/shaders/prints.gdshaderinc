// Printed washi: which print, and where on the sheet -> how much of the second colour.
float line(float d, float w, float px) { return smoothstep(w + px * .9, w - px * .9, abs(d)); }
float aa(float d, float px) { return smoothstep(-px, px, d); }
float print_at(int k, vec2 u, float px) {
	if (k == 1) { // waves
		vec2 q = u / vec2(.17, .075); float best = 0.;
		for (int i = 2; i >= 0; i--) { float r = floor(q.y) + float(i) - 1.; vec2 c = vec2((floor(q.x - .5 * mod(r, 2.)) + .5 + .5 * mod(r, 2.)) * .17, r * .075); float d = length(u - c); if (d < .086) best = line(d - .076, .006, px) + line(d - .052, .006, px) + line(d - .028, .006, px); }
		return min(best, 1.);
	}
	if (k == 2) { // hemp leaf
		float s = .19, a = 0.; vec2 q = u / s;
		for (int i = 0; i < 3; i++) { float t = float(i) * 1.0472; vec2 d = vec2(cos(t), sin(t)); float x = dot(q, d) / .866; a = max(a, line((fract(x + .5) - .5) * s * .866, .0045, px)); float t2 = t + .5236; vec2 e = vec2(cos(t2), sin(t2)); a = max(a, line((fract(dot(q, e) * 2. + .5) - .5) * s * .5, .003, px) * .8); }
		return a;
	}
	if (k == 3) { vec2 q = u / .115; q.x += .5 * mod(floor(q.y), 2.); return aa(.030 - length(fract(q) - .5) * .115, px); }
	if (k == 4) { vec2 q = floor(u / .105); return mod(q.x + q.y, 2.); }
	if (k == 5) return aa(.026 - abs(fract(u.x / .115) - .5) * .115, px);
	if (k == 6) { vec2 q = u / vec2(.13, .17); float s = abs(fract(q.x) - .5); return aa(.042 - abs(fract(q.y - s * .9 + .5 * mod(floor(q.x), 2.)) - .5) * .17, px); }
	if (k == 7) { vec2 q = u / .21; q.x += .5 * mod(floor(q.y), 2.); vec2 f = (fract(q) - .5) * .21; float a = atan(f.y, f.x) + h2(floor(q)) * 3., r = length(f); return aa(.040 + .022 * cos(a * 5.) - r, px) * (1. - aa(.013 - r, px)); }
	if (k == 8) { vec2 q = u / .13; q.x += .5 * mod(floor(q.y), 2.); vec2 f = abs(fract(q) - .5) * .13; return aa(.032 - max(f.x + f.y * 2.6, f.y + f.x * 2.6) * .72, px); }
	return 0.;
}
