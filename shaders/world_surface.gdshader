shader_type spatial;
render_mode cull_disabled, diffuse_burley, specular_schlick_ggx;

uniform vec4 base_color : source_color = vec4(0.25, 0.31, 0.19, 1.0);
uniform float surface_roughness : hint_range(0.0, 1.0) = 0.9;
uniform float surface_metallic : hint_range(0.0, 1.0) = 0.0;
uniform float detail_scale : hint_range(0.01, 2.0) = 0.12;
uniform float detail_strength : hint_range(0.0, 0.5) = 0.16;
uniform bool masonry_enabled = false;
uniform vec2 masonry_scale = vec2(3.2, 1.35);
uniform float mortar_width : hint_range(0.01, 0.15) = 0.045;
varying vec3 world_position;
varying vec3 world_normal;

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
	world_normal = normalize(MODEL_NORMAL_MATRIX * NORMAL);
}
void fragment() {
	float broad = noise3(world_position * detail_scale);
	float medium = noise3(world_position * detail_scale * 4.7);
	float fine = noise3(world_position * detail_scale * 21.0);
	float relief = broad * 0.48 + medium * 0.34 + fine * 0.18;
	float weathering = (relief - 0.5) * detail_strength;
	float fleck = smoothstep(0.76, 0.94, fine) * 0.075;
	// Derivative-based world-space bump detail avoids UV stretching on resized walls.
	vec3 dpdx = dFdx(world_position);
	vec3 dpdy = dFdy(world_position);
	vec3 tangent_x = cross(dpdy, world_normal);
	vec3 tangent_y = cross(world_normal, dpdx);
	float denominator = max(abs(dot(dpdx, tangent_x)), 0.0001);
	vec3 height_gradient = (tangent_x * dFdx(relief) + tangent_y * dFdy(relief)) / denominator;
	vec3 perturbed_world_normal = normalize(world_normal - height_gradient * detail_strength * 0.12);
	NORMAL = normalize(mat3(VIEW_MATRIX) * perturbed_world_normal);
	vec3 surface_color = base_color.rgb * (1.0 + weathering + fleck);
	if (masonry_enabled) {
		vec3 weights = pow(abs(normalize(world_normal)), vec3(4.0));
		weights /= max(dot(weights, vec3(1.0)), 0.0001);
		vec2 uv_x = world_position.zy / masonry_scale;
		vec2 uv_y = world_position.xz / masonry_scale;
		vec2 uv_z = world_position.xy / masonry_scale;
		vec2 uv = uv_x * weights.x + uv_y * weights.y + uv_z * weights.z;
		uv.x += mod(floor(uv.y), 2.0) * 0.5;
		vec2 cell = fract(uv);
		float seam = 1.0 - smoothstep(mortar_width, mortar_width * 1.8, min(min(cell.x, 1.0 - cell.x), min(cell.y, 1.0 - cell.y)));
		float block_noise = noise3(vec3(floor(uv), 7.0));
		float chip_noise = noise3(world_position * 2.7);
		float block_tone = 0.78 + block_noise * 0.30 + (chip_noise - 0.5) * 0.10;
		surface_color *= block_tone * (1.0 - seam * 0.68);
	}
	ALBEDO = surface_color;
	ROUGHNESS = clamp(surface_roughness + (fine - 0.5) * 0.12, 0.05, 1.0);
	METALLIC = surface_metallic;
}
