// The last step: lantern glow over everything, and a grain too fine to see that stops the dusk from banding.
shader_type canvas_item;
render_mode unshaded;
uniform sampler2D screen : hint_screen_texture, repeat_disable, filter_linear_mipmap;
uniform float glow = .1;
void fragment() {
	vec3 c = textureLod(screen, SCREEN_UV, 0.).rgb, g = vec3(0.); vec2 px = SCREEN_PIXEL_SIZE;
	for (int l = 3; l < 7; l++) { float s = exp2(float(l)) * .6; vec3 q = vec3(0.); for (int i = 0; i < 4; i++) q += pow(textureLod(screen, SCREEN_UV + vec2(float(i & 1) - .5, float(i >> 1) - .5) * px * s, float(l)).rgb, vec3(3.2)); g += q * .25 * (l == 3 ? .30 : l == 4 ? .32 : l == 5 ? .26 : .20); }
	COLOR = vec4(1. - (1. - c) * exp(-g * glow) + (fract(sin(dot(FRAGCOORD.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255., 1.);
}
