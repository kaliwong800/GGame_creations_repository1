shader_type spatial;
render_mode cull_disabled, diffuse_burley, specular_schlick_ggx;

uniform vec4 leaf_color : source_color = vec4(0.13, 0.22, 0.105, 1.0);
uniform float wind_strength : hint_range(0.0, 0.5) = 0.15;
varying vec3 world_position;

float hash3(vec3 p) {
	p = fract(p * 0.3183099 + vec3(0.13, 0.27, 0.41));
	p *= 17.0;
	return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
void vertex() {
	world_position = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	float height_mask = clamp(UV.y, 0.0, 1.0);
	VERTEX.x += sin(TIME * 0.8 + world_position.z * 0.13) * wind_strength * height_mask;
	VERTEX.z += cos(TIME * 0.65 + world_position.x * 0.11) * wind_strength * 0.45 * height_mask;
}
void fragment() {
	float variation = hash3(floor(world_position * 3.8));
	float mottling = hash3(floor(world_position * 15.0));
	float tint = 0.78 + variation * 0.28 + mottling * 0.08;
	ALBEDO = leaf_color.rgb * tint;
	ROUGHNESS = 0.94;
}
