// Small pictures for the buttons: one light inside, no scene.
shader_type spatial;
render_mode cull_disabled, unshaded, shadows_disabled, fog_disabled;
uniform sampler2D paints : filter_nearest, repeat_disable;
instance uniform vec4 body = vec4(.8, .105, 1, 0);
instance uniform vec4 prints = vec4(0, -1, 0, -1);
instance uniform vec4 print_col = vec4(1, 1, 1, 1);
instance uniform vec4 tint = vec4(1.6, 1.4, 1.1, 0);
varying flat vec4 kind_of;
varying flat vec3 colour;
varying float edge;
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
#include "prints.gdshaderinc"
void vertex() { vec4 c = CUSTOM0; kind_of = floor(c * 255. + .5); colour = texelFetch(paints, ivec2(int(kind_of.y), int(body.w + .5)), 0).rgb; edge = c.x * 2. - 1.; }
void fragment() {
	int s = int(kind_of.y + .5), k = int(kind_of.w + .5); vec3 n = normalize(NORMAL), b = colour; bool pap = k == 1 || k == 6 || k == 8; float px = 2. / (abs(PROJECTION_MATRIX[1][1]) * VIEWPORT_SIZE.y);
	if (pap && s == int(prints.y + .5) && prints.x > .5) b = mix(b, print_col.rgb, print_at(int(prints.x + .5), UV * body.z, px * body.z) * .92); b = pow(b, vec3(2.2));
	float nv = abs(n.z), lift = n.y * sign(n.z); vec3 c = b * (.42 + .26 * lift); if (pap || k == 5) c = b * tint.rgb * (.36 + .52 * nv + .12 * lift); if (k == 7) c = b * .9;
	if (k == 1) c *= 1. - .20 * line(fract(UV.y / .105) * .105 - .0525, .006, px); c *= 1. - .25 * max(edge, 0.); ALBEDO = 1. - exp(-c * 1.75);
}
