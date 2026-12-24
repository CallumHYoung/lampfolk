#[compute]
#version 450
// Bright paper should bloom toward white, not clip: 1 - exp(-light). Runs before the glow (scripts/expose.gd).
layout(local_size_x = 8, local_size_y = 8, local_size_z = 1) in;
layout(rgba16f, set = 0, binding = 0) uniform image2D colour;
layout(push_constant, std430) uniform Push { ivec2 size; float expo; float pad; } push;
void main() {
	ivec2 p = ivec2(gl_GlobalInvocationID.xy); if (any(greaterThanEqual(p, push.size))) return;
	vec4 c = imageLoad(colour, p); imageStore(colour, p, vec4(1. - exp(-max(c.rgb, vec3(0.)) * push.expo), c.a));
}
