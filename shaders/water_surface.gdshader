shader_type spatial;
render_mode diffuse_burley, specular_schlick_ggx;

uniform vec4 deep_color : source_color = vec4(0.012, 0.075, 0.095, 1.0);
uniform vec4 shallow_color : source_color = vec4(0.035, 0.22, 0.23, 1.0);
varying vec3 world_position;

float hash2(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float noise2(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
		mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y);
}
void vertex() {
	world_position = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	VERTEX.y += sin(VERTEX.x * 0.16 + TIME * 0.65) * 0.035;
	VERTEX.y += cos(VERTEX.z * 0.13 + TIME * 0.48) * 0.028;
}
void fragment() {
	float wave = noise2(world_position.xz * 0.16 + vec2(TIME * 0.025, -TIME * 0.018));
	float ripple = noise2(world_position.xz * 0.72 - vec2(TIME * 0.09, TIME * 0.06));
	float fresnel = pow(1.0 - clamp(dot(normalize(NORMAL), normalize(VIEW)), 0.0, 1.0), 2.2);
	vec3 water = mix(deep_color.rgb, shallow_color.rgb, clamp(wave * 0.65 + ripple * 0.25, 0.0, 1.0));
	ALBEDO = water + vec3(0.025, 0.055, 0.055) * fresnel;
	ROUGHNESS = mix(0.22, 0.11, fresnel);
	METALLIC = 0.16;
}
