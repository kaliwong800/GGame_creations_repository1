shader_type spatial;
render_mode cull_disabled, diffuse_burley, specular_schlick_ggx;

uniform vec4 base_color : source_color = vec4(0.25, 0.31, 0.19, 1.0);
uniform float surface_roughness : hint_range(0.0, 1.0) = 0.9;
uniform float surface_metallic : hint_range(0.0, 1.0) = 0.0;
uniform float detail_scale : hint_range(0.01, 2.0) = 0.12;
uniform float detail_strength : hint_range(0.0, 0.5) = 0.16;
varying vec3 world_position;

float hash3(vec3 p) {
	p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
	p *= 17.0;
	return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise3(vec3 p) {
	vec3 i = floor(p);
	vec3 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x),
		mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
		mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
		mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
void vertex() {
	world_position = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}
void fragment() {
	float broad = noise3(world_position * detail_scale);
	float medium = noise3(world_position * detail_scale * 4.7);
	float fine = noise3(world_position * detail_scale * 21.0);
	float weathering = (broad * 0.48 + medium * 0.34 + fine * 0.18 - 0.5) * detail_strength;
	float fleck = smoothstep(0.76, 0.94, fine) * 0.075;
	ALBEDO = base_color.rgb * (1.0 + weathering + fleck);
	ROUGHNESS = clamp(surface_roughness + (fine - 0.5) * 0.12, 0.05, 1.0);
	METALLIC = surface_metallic;
}
