// A firefly: a soft dot that always faces you.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, shadows_disabled, fog_disabled;
instance uniform float power = 0.;
void vertex() { MODELVIEW_MATRIX = VIEW_MATRIX * mat4(INV_VIEW_MATRIX[0], INV_VIEW_MATRIX[1], INV_VIEW_MATRIX[2], MODEL_MATRIX[3]); }
void fragment() { vec2 d = (UV - .5) * 2.; float q = dot(d, d) * 60.; ALBEDO = vec3(1., .72, .16) * power * max(1.7 * exp(-q * 2.2) + .14 * exp(-q * .13) - .0002, 0.) * smoothstep(1., .6, length(d)); }
