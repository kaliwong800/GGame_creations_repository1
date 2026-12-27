extends Node3D

# Build #26 lineage: preserve the canonical world while refining instanced farm foliage.
# Keep all world-generation changes on the Build #26 improvement branch.

const ZOMBIE_SCRIPT = preload("res://scripts/zombie.gd")
const WORLD_SURFACE_SHADER = preload("res://shaders/world_surface.gdshader")
const FOLIAGE_SHADER = preload("res://shaders/foliage_detail.gdshader")
const WATER_SHADER = preload("res://shaders/water_surface.gdshader")
const FARM := Vector3(-240, 0, -220)
const FUTURE := Vector3(240, 0, -220)
const DRAGON := Vector3(-240, 0, 220)
const MARSH := Vector3(240, 0, 220)
const WORLD_SCALE := 3.0
var world_root: Node3D
var _creator_asset_stream_records: Array[Dictionary] = []
var _creator_asset_stream_queue: Array[Dictionary] = []
var _creator_asset_stream_player: Node3D
var _creator_asset_stream_busy := false
var _creator_asset_loaded_bytes := 0
var _creator_asset_memory_budget_bytes := 512 * 1024 * 1024
var _creator_scene_request_done := false
var _creator_scene_request_result: Array = []
var _creator_scene_fetch_callback
var _render_probe: MeshInstance3D
var _creator_masonry_material_cache: Dictionary = {}
var _creator_standard_material_cache: Dictionary = {}

func _apply_phone_performance_profile() -> void:
	if not OS.has_feature("web"):
		return
	var storage := JavaScriptBridge.get_interface("localStorage")
	if storage == null:
		return
	var raw = storage.getItem("gore_island_device_profile_v1")
	if typeof(raw) != TYPE_STRING or raw.is_empty():
		return
	var profile = JSON.parse_string(raw)
	if typeof(profile) != TYPE_DICTIONARY:
		return
	var ram_gb := float(profile.get("ramGB", 4.0))
	# Keep the display output native while scaling the 3D render workload for phone RAM.
	get_viewport().scaling_3d_scale = 0.80 if ram_gb <= 4.0 else (0.90 if ram_gb <= 6.0 else 1.0)
	get_viewport().msaa_3d = Viewport.MSAA_DISABLED
	print("[DeviceProfile] RAM=", ram_gb, " GB · 3D render scale=", get_viewport().scaling_3d_scale)


func _ready() -> void:
	_set_runtime_stage("starting")
	# Explicitly keep the root Web viewport rendering. Do not rely on inherited
	# SubViewport update defaults after the Creator renderer releases its context.
	var root_viewport := get_viewport()
	# The root viewport is a Window, not a SubViewport. Window viewports render
	# automatically; render_target_update_mode/clear_mode only exist on SubViewport.
	root_viewport.transparent_bg = false
	root_viewport.msaa_3d = Viewport.MSAA_DISABLED
	_apply_phone_performance_profile()
	# Install the player and its active camera BEFORE generating the world. The previous
	# order built thousands of procedural nodes before a camera existed, so slow phones
	# could display a black WebGL canvas for the entire generation/hydration window.
	world_root = Node3D.new()
	world_root.name = "ExpandedIslandWorld"
	world_root.scale = Vector3.ONE * WORLD_SCALE
	add_child(world_root)
	var player := CharacterBody3D.new()
	player.name = "Player"
	player.set_script(load("res://scripts/player.gd"))
	player.position = (FARM + Vector3(-17.0, 0.0, 8.0)) * WORLD_SCALE + Vector3(0, 2.0, 0)
	add_child(player)
	player.set_physics_process(false)
	if player.camera:
		player.camera.current = true
		player.camera.make_current()
		player.camera.cull_mask = 0xFFFFFFFF
		player.camera.force_update_transform()
		# Aim slightly down during the startup fallback so the first committed frame
		# contains visible world geometry instead of an empty horizon.
		player.camera_pivot.rotation.x = deg_to_rad(-12.0)
		# Temporary browser render probe: a camera-attached unshaded marker proves whether
		# the active Godot viewport is actually drawing, independent of world generation.
		_render_probe = MeshInstance3D.new()
		_render_probe.name = "GodotBrowserRenderProbe"
		var probe_mesh := BoxMesh.new()
		probe_mesh.size = Vector3(3.0, 3.0, 0.25)
		_render_probe.mesh = probe_mesh
		var probe_material := StandardMaterial3D.new()
		probe_material.albedo_color = Color(1.0, 0.0, 0.8, 1.0)
		probe_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		probe_material.no_depth_test = true
		probe_material.disable_receive_shadows = true
		_render_probe.layers = 1
		_render_probe.material_override = probe_material
		_render_probe.position = Vector3(0.0, 0.0, -6.0)
		player.camera.add_child(_render_probe)
		print("[GodotRenderProbe] camera_current=", player.camera.current, " viewport_camera=", root_viewport.get_camera_3d() == player.camera, " cull_mask=", player.camera.cull_mask, " camera_position=", player.camera.global_position)
	# A lightweight visible fallback is available even while procedural geometry builds.
	_create_startup_ground(player.global_position)
	# Record the first completed renderer frame independently from scene bootstrap.
	# process_frame only means script execution yielded; it does not prove a frame was drawn.
	if not RenderingServer.frame_post_draw.is_connected(_on_first_frame_post_draw):
		RenderingServer.frame_post_draw.connect(_on_first_frame_post_draw, CONNECT_ONE_SHOT)
	await get_tree().process_frame
	print("[GodotRuntime] FIRST_FRAME_BOOTSTRAP_YIELDED")
	environment_setup()
	_set_runtime_stage("environment_ready")
	await get_tree().process_frame
	archipelago()
	_set_runtime_stage("islands_ready")
	await get_tree().process_frame
	city(Vector3.ZERO, 7, 11.5, 82.0, 84127)
	_set_runtime_stage("central_city_ready")
	await get_tree().process_frame
	farm_town()
	_set_runtime_stage("farm_ready")
	# The authored starter biome is now present; remove the temporary startup floor
	# and restore the normal first-person horizon before the remaining islands build.
	var startup_ground := get_node_or_null("FirstPersonStartupGround")
	if startup_ground != null:
		startup_ground.queue_free()
	if player.camera_pivot:
		player.camera_pivot.rotation.x = 0.0
	await get_tree().process_frame
	future_city()
	_set_runtime_stage("future_city_ready")
	await get_tree().process_frame
	await crash_marsh()
	_set_runtime_stage("marsh_ready")
	# Publish playable-world readiness before optional browser storage/hydration work.
	# The authored biomes and active camera are already present; Creator scene fetches,
	# imported assets and user Blueprints must never hold the game behind a loading gate.
	player.set_physics_process(true)
	call_deferred("_finish_runtime_hydration", player)
	_set_runtime_stage("core_world_ready")
	if OS.has_feature("web"):
		JavaScriptBridge.eval("document.documentElement.dataset.godotWorldReady = 'true';", true)
	print("[GodotRenderProbe] CORE_WORLD_READY camera_current=", player.camera.current, " viewport_camera=", get_viewport().get_camera_3d() == player.camera, " visible_meshes=", RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_OBJECTS_IN_FRAME), " viewport_size=", get_viewport().get_visible_rect().size)
	print("[GodotRuntime] WORLD_READY")


func _finish_runtime_hydration(player: CharacterBody3D) -> void:
	# Hydrate Creator data after gameplay is available. Failures are reported in-world
	# and do not prevent the authored starter world from remaining playable.
	await apply_creator_scene()
	_set_runtime_stage("creator_scene_ready")
	if not is_instance_valid(player):
		return
	var selected_spawn = _creator_read_player_spawn()
	if selected_spawn is Vector3:
		player.position = selected_spawn + Vector3(0, 1.7, 0)
	call_deferred("_settle_player_spawn", player)
	call_deferred("_creator_start_asset_streaming", player)
	await apply_creator_blueprints()
	_set_runtime_stage("blueprints_ready")


func _on_first_frame_post_draw() -> void:
	if OS.has_feature("web"):
		JavaScriptBridge.eval("document.documentElement.dataset.godotSceneReady = 'true'; document.documentElement.dataset.godotFirstFrameDrawn = 'true';", true)
	# The probe is diagnostic only. Remove it after the first completed draw so it
	# cannot obstruct the player's view once the authored world is ready.
	if is_instance_valid(_render_probe):
		_render_probe.queue_free()
		_render_probe = null
	print("[GodotRuntime] FIRST_FRAME_DRAWN")


func _set_runtime_stage(stage: String) -> void:
	print("[GodotRuntime] STAGE=", stage)
	if OS.has_feature("web"):
		JavaScriptBridge.eval("document.documentElement.dataset.godotStage = " + JSON.stringify(stage) + ";", true)


func _create_startup_ground(spawn: Vector3) -> void:
	var ground := StaticBody3D.new()
	ground.name = "FirstPersonStartupGround"
	ground.position = Vector3(spawn.x, 0.0, spawn.z)
	var mesh := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(160.0, 160.0)
	mesh.mesh = plane
	var material := StandardMaterial3D.new()
	material.albedo_color = Color(0.19, 0.28, 0.15)
	material.roughness = 1.0
	material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mesh.material_override = material
	ground.add_child(mesh)
	var collider := CollisionShape3D.new()
	var shape := BoxShape3D.new()
	shape.size = Vector3(160.0, 0.2, 160.0)
	collider.shape = shape
	ground.add_child(collider)
	add_child(ground)

func _settle_player_spawn(player: CharacterBody3D) -> void:
	await get_tree().physics_frame
	if not is_instance_valid(player):
		return
	var spawn_was_valid := false
	var query_start := player.global_position + Vector3.UP * 180.0
	var query_end := player.global_position + Vector3.DOWN * 500.0
	var query := PhysicsRayQueryParameters3D.create(query_start, query_end)
	query.exclude = [player.get_rid()]
	var hit := get_world_3d().direct_space_state.intersect_ray(query)
	if hit.is_empty():
		# A stale Creator waypoint must never strand the player over water or outside
		# the generated starter island. Return to the authored NW farm spawn and test again.
		player.global_position = (FARM + Vector3(-17.0, 0.0, 8.0)) * WORLD_SCALE + Vector3.UP * 2.0
		query_start = player.global_position + Vector3.UP * 180.0
		query_end = player.global_position + Vector3.DOWN * 500.0
		query = PhysicsRayQueryParameters3D.create(query_start, query_end)
		query.exclude = [player.get_rid()]
		hit = get_world_3d().direct_space_state.intersect_ray(query)
	else:
		spawn_was_valid = true
	if not hit.is_empty():
		player.global_position = hit.position + Vector3.UP * 1.9
	else:
		# Keep the starter area playable even if its terrain collider is missing.
		var fallback := StaticBody3D.new()
		fallback.name = "FirstPersonStarterEmergencyGround"
		fallback.position = Vector3(player.global_position.x, 0.0, player.global_position.z)
		var floor_mesh := MeshInstance3D.new()
		var floor_box := BoxMesh.new()
		floor_box.size = Vector3(80.0, 0.5, 80.0)
		floor_mesh.mesh = floor_box
		var floor_material := StandardMaterial3D.new()
		floor_material.albedo_color = Color(0.22, 0.30, 0.17)
		floor_material.roughness = 1.0
		floor_mesh.material_override = floor_material
		fallback.add_child(floor_mesh)
		var floor_collider := CollisionShape3D.new()
		var floor_shape := BoxShape3D.new()
		floor_shape.size = floor_box.size
		floor_collider.shape = floor_shape
		fallback.add_child(floor_collider)
		add_child(fallback)
		player.global_position.y = 2.0
	if player.camera:
		player.camera.current = true
		player.camera.make_current()
	player.reset_physics_interpolation()
	print("[FirstPersonDiagnostic] ", JSON.stringify({"camera_current": player.camera != null and player.camera.current, "spawn": [player.global_position.x, player.global_position.y, player.global_position.z], "ground_hit": not hit.is_empty(), "creator_waypoint_valid": spawn_was_valid, "starter_fallback": not spawn_was_valid, "world_scale": WORLD_SCALE}))

func environment_setup() -> void:
	var env := WorldEnvironment.new()
	var e := Environment.new()
	# Keep the browser path on Godot's built-in Compatibility materials. This
	# avoids a shader-compile failure leaving every authored mesh transparent/black
	# on WebGL implementations with incomplete derivative support.
	if OS.has_feature("web"):
		e.background_mode = Environment.BG_COLOR
		e.background_color = Color(0.10, 0.18, 0.16)
	else:
		e.background_mode = Environment.BG_SKY
		e.sky = Sky.new()
		var sky_material := ProceduralSkyMaterial.new()
		sky_material.sky_top_color = Color(0.10, 0.23, 0.30)
		sky_material.sky_horizon_color = Color(0.55, 0.64, 0.58)
		sky_material.ground_bottom_color = Color(0.035, 0.075, 0.065)
		sky_material.ground_horizon_color = Color(0.25, 0.34, 0.22)
		e.sky.sky_material = sky_material
	e.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	e.ambient_light_color = Color(0.48, 0.59, 0.66)
	e.ambient_light_energy = 0.78
	e.reflected_light_source = Environment.REFLECTION_SOURCE_BG
	e.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	var lighting := _creator_read_world_lighting()
	var time_of_day := clampf(float(lighting.get("timeOfDay", 14.0)), 6.0, 20.0)
	var weather := str(lighting.get("weather", "mist"))
	var quality := str(lighting.get("quality", "balanced"))
	e.fog_enabled = weather != "clear"
	e.fog_light_color = Color(0.58, 0.59, 0.43) if weather != "storm" else Color(0.31, 0.39, 0.42)
	e.fog_density = 0.0015 if weather == "clear" else (0.0042 if weather == "storm" else 0.0024)
	e.fog_depth_begin = 52.0
	e.fog_depth_end = 145.0 if quality != "low" else 105.0
	# Keep the Compatibility renderer lean; rely on authored geometry and material detail.
	e.ssao_enabled = false
	e.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	if weather == "storm":
		e.ambient_light_color = Color(0.31, 0.40, 0.43)
		e.ambient_light_energy = 0.58
	env.environment = e
	world_root.add_child(env)
	var daylight := clampf(sin((time_of_day - 6.0) / 14.0 * PI), 0.08, 1.0)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-12.0 - daylight * 48.0, (time_of_day - 12.0) * 12.0, 0)
	sun.light_energy = (0.35 + daylight * 0.9) * (0.62 if weather == "storm" else 1.0)
	sun.shadow_enabled = quality == "high" and not OS.has_feature("web")
	if sun.shadow_enabled:
		sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
	sun.directional_shadow_max_distance = 55.0 if quality == "low" else (125.0 if quality == "high" else 90.0)
	sun.shadow_bias = 0.035
	sun.shadow_blur = 1.1
	world_root.add_child(sun)


func _creator_read_world_lighting() -> Dictionary:
	var defaults := {"timeOfDay": 14.0, "weather": "mist", "quality": "balanced"}
	if not OS.has_feature("web"):
		return defaults
	var storage := JavaScriptBridge.get_interface("localStorage")
	if storage == null:
		return defaults
	var raw = storage.getItem("gore_island_world_lighting_v1")
	if typeof(raw) != TYPE_STRING or raw.is_empty():
		return defaults
	var parsed = JSON.parse_string(raw)
	if typeof(parsed) != TYPE_DICTIONARY or int(parsed.get("version", 0)) != 1:
		return defaults
	for key in ["timeOfDay", "weather", "quality"]:
		if parsed.has(key):
			defaults[key] = parsed[key]
	return defaults


func _creator_read_player_spawn() -> Variant:
	if not OS.has_feature("web"):
		return null
	var storage := JavaScriptBridge.get_interface("localStorage")
	if storage == null:
		return null
	var raw = storage.getItem("gore_island_last_waypoint_v1")
	if typeof(raw) != TYPE_STRING or raw.is_empty():
		return null
	var parsed = JSON.parse_string(raw)
	if typeof(parsed) != TYPE_DICTIONARY:
		return null
	if not parsed.has("x") or not parsed.has("z"):
		return null
	return Vector3(float(parsed.get("x", 0.0)), float(parsed.get("y", 0.0)), float(parsed.get("z", 0.0)))

func archipelago() -> void:
	var water := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(650, 650)
	water.mesh = plane
	water.position.y = -5.5
	water.material_override = _water_material(Color(0.012, 0.075, 0.095), Color(0.035, 0.22, 0.23))
	world_root.add_child(water)
	# The shared world root scales every landmass, bridge and biome to three times its former footprint.
	blob("CentralCityIsland", Vector3.ZERO, 98.0, 98.0, 1)
	blob("FarmTownIsland", FARM, 76.0, 76.0, 2)
	blob("FutureCityIsland", FUTURE, 76.0, 76.0, 3)
	blob("DragonIsland_LOCKED_UNDESIGNED", DRAGON, 76.0, 76.0, 4)
	blob("CrashMarshIsland", MARSH, 76.0, 76.0, 5)
	# Broad natural land bridges retain shoreline overlap after the 3x world expansion.
	land_bridge(FARM, 180.0, 38.0)
	land_bridge(FUTURE, 180.0, 38.0)
	land_bridge(DRAGON, 180.0, 38.0)
	land_bridge(MARSH, 180.0, 38.0)


func land_bridge(destination: Vector3, bridge_length: float, bridge_width: float) -> void:
	var delta := destination
	var angle := atan2(delta.x, delta.z)
	var midpoint := delta * 0.5
	var body := StaticBody3D.new()
	body.name = "OrganicLandBridge"
	body.position = midpoint + Vector3(0, -0.05, 0)
	body.rotation.y = angle
	world_root.add_child(body)
	# A tapered, gently winding terrain ribbon avoids the appearance of a raised rectangular causeway.
	var segments := 16
	var top_left := PackedVector3Array()
	var top_right := PackedVector3Array()
	var lower_left := PackedVector3Array()
	var lower_right := PackedVector3Array()
	for i in range(segments + 1):
		var t := float(i) / float(segments)
		var z := -bridge_length * 0.5 + t * bridge_length
		var taper := 0.82 + 0.18 * sin(t * PI)
		var irregular := 1.0 + 0.07 * sin(t * TAU * 2.0 + angle) + 0.035 * cos(t * TAU * 5.0)
		var half_width := bridge_width * 0.5 * taper * irregular
		var crown := 0.22 + 0.34 * sin(t * PI) + 0.12 * sin(t * TAU * 1.5 + angle)
		top_left.append(Vector3(-half_width, crown, z))
		top_right.append(Vector3(half_width, crown, z))
		lower_left.append(Vector3(-half_width * 1.10, -3.8, z))
		lower_right.append(Vector3(half_width * 1.10, -3.8, z))
	var faces := PackedVector3Array()
	for i in range(segments):
		var j := i + 1
		faces.append(top_left[i]); faces.append(top_right[j]); faces.append(top_right[i])
		faces.append(top_left[i]); faces.append(top_left[j]); faces.append(top_right[j])
		faces.append(top_left[i]); faces.append(lower_left[j]); faces.append(lower_left[i])
		faces.append(top_left[i]); faces.append(top_left[j]); faces.append(lower_left[j])
		faces.append(top_right[i]); faces.append(lower_right[i]); faces.append(lower_right[j])
		faces.append(top_right[i]); faces.append(lower_right[j]); faces.append(top_right[j])
		faces.append(lower_left[i]); faces.append(lower_left[j]); faces.append(lower_right[j])
		faces.append(lower_left[i]); faces.append(lower_right[j]); faces.append(lower_right[i])
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	for vertex in faces:
		surface.add_vertex(vertex)
	surface.generate_normals()
	var terrain := MeshInstance3D.new()
	terrain.mesh = surface.commit()
	var material := _world_material(Color(0.25, 0.31, 0.19), 0.98, 0.10, 0.0)
	terrain.material_override = material
	body.add_child(terrain)
	var collision := CollisionShape3D.new()
	var shape := ConcavePolygonShape3D.new()
	shape.set_faces(faces)
	collision.shape = shape
	body.add_child(collision)

func blob(label: String, center: Vector3, rx: float, rz: float, seed_value: int) -> void:
	# Polar terrain mesh with a continuous sloped shoreline and broad, irregular lobes.
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_value * 7411
	var segments := 96
	var rings := 18
	var faces := PackedVector3Array()
	var center_vertex := Vector3(0, 0.0, 0)
	var ring_points: Array[PackedVector3Array] = []
	for ring in range(1, rings + 1):
		var points := PackedVector3Array()
		var t := float(ring) / float(rings)
		for i in range(segments):
			var angle := TAU * float(i) / float(segments)
			var lobe := 1.0 + 0.15 * sin(angle * 3.0 + float(seed_value) * 0.37) + 0.085 * sin(angle * 5.0 + 1.4) + 0.045 * cos(angle * 7.0 + float(seed_value)) + 0.026 * sin(angle * 11.0 - float(seed_value) * 0.3)
			var radius := t * lobe
			var edge_drop := pow(maxf(0.0, (t - 0.88) / 0.12), 1.25) * 2.5
			var rolling := (sin(angle * 2.0 + float(seed_value)) * 0.42 + cos(angle * 4.0 - 0.6) * 0.18 + sin(angle * 6.0 + float(seed_value) * 0.4) * 0.10) * t * 0.68
			points.append(Vector3(cos(angle) * rx * radius, rolling - edge_drop, sin(angle) * rz * radius))
		ring_points.append(points)
	for i in range(segments):
		faces.append(center_vertex)
		faces.append(ring_points[0][(i + 1) % segments])
		faces.append(ring_points[0][i])
	for ring in range(1, rings):
		var inner := ring_points[ring - 1]
		var outer := ring_points[ring]
		for i in range(segments):
			var next := (i + 1) % segments
			faces.append(inner[i])
			faces.append(outer[next])
			faces.append(outer[i])
			faces.append(inner[i])
			faces.append(inner[next])
			faces.append(outer[next])
	# Extend the terrain into a rounded, tapered cliff instead of a sharp paper-thin edge.
	var top_edge := ring_points[rings - 1]
	var cliff_edge := PackedVector3Array()
	for i in range(segments):
		var angle := TAU * float(i) / float(segments)
		var lobe := 1.0 + 0.12 * sin(angle * 3.0 + float(seed_value) * 0.37) + 0.07 * sin(angle * 5.0 + 1.4) + 0.035 * cos(angle * 7.0 + float(seed_value)) + 0.018 * sin(angle * 11.0 - float(seed_value) * 0.3)
		cliff_edge.append(Vector3(cos(angle) * rx * lobe * 1.10, -7.0, sin(angle) * rz * lobe * 1.10))
	for i in range(segments):
		var next := (i + 1) % segments
		faces.append(top_edge[i])
		faces.append(cliff_edge[next])
		faces.append(cliff_edge[i])
		faces.append(top_edge[i])
		faces.append(top_edge[next])
		faces.append(cliff_edge[next])
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	for vertex in faces:
		surface.add_vertex(vertex)
	surface.generate_normals()
	var land_mesh := surface.commit()
	var body := StaticBody3D.new()
	body.name = label
	body.position = center
	world_root.add_child(body)
	var land := MeshInstance3D.new()
	land.mesh = land_mesh
	var land_color := Color(0.28, 0.34, 0.20) if label != "CrashMarshIsland" else Color(0.16, 0.22, 0.15)
	var mat := _world_material(land_color, 0.96, 0.075, 0.0)
	land.material_override = mat
	body.add_child(land)
	var collision := CollisionShape3D.new()
	var shape := ConcavePolygonShape3D.new()
	shape.set_faces(faces)
	collision.shape = shape
	body.add_child(collision)
	# A shallow sand shelf softens the waterline between green ground and the rockier cliff skirt.
	var beach_faces := PackedVector3Array()
	for ring in range(13, 16):
		var inner := ring_points[ring]
		var outer := ring_points[ring + 1]
		for i in range(segments):
			var next := (i + 1) % segments
			var a := inner[i] + Vector3(0, 0.045, 0)
			var b := outer[next] + Vector3(0, 0.045, 0)
			var c := outer[i] + Vector3(0, 0.045, 0)
			var d := inner[next] + Vector3(0, 0.045, 0)
			beach_faces.append(a); beach_faces.append(b); beach_faces.append(c)
			beach_faces.append(a); beach_faces.append(d); beach_faces.append(b)
	var beach_surface := SurfaceTool.new()
	beach_surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	for vertex in beach_faces:
		beach_surface.add_vertex(vertex)
	beach_surface.generate_normals()
	var beach := MeshInstance3D.new()
	beach.name = "NaturalSandShore"
	beach.mesh = beach_surface.commit()
	beach.material_override = _world_material(Color(0.43, 0.38, 0.27), 0.98, 0.14, 0.0)
	body.add_child(beach)
	# Low-cost shoreline boulders break up the repeated silhouette and add natural scale.
	var rock_mesh := SphereMesh.new()
	rock_mesh.radius = 1.0
	rock_mesh.height = 1.35
	var rocks := MultiMesh.new()
	rocks.transform_format = MultiMesh.TRANSFORM_3D
	rocks.mesh = rock_mesh
	rocks.instance_count = 48
	for i in range(rocks.instance_count):
		var angle := TAU * float(i) / float(rocks.instance_count) + rng.randf_range(-0.12, 0.12)
		var lobe := 1.0 + 0.13 * sin(angle * 3.0 + float(seed_value) * 0.37) + 0.075 * sin(angle * 5.0 + 1.4)
		var scale := rng.randf_range(0.65, 1.55)
		var rock_pos := Vector3(cos(angle) * rx * lobe * 0.94, -0.15, sin(angle) * rz * lobe * 0.94)
		var rock_basis := Basis.IDENTITY.rotated(Vector3.UP, rng.randf_range(0.0, TAU)).scaled(Vector3(scale * 1.35, scale * 0.72, scale))
		rocks.set_instance_transform(i, Transform3D(rock_basis, rock_pos))
	var rock_node := MultiMeshInstance3D.new()
	rock_node.multimesh = rocks
	var rock_color := Color(0.18, 0.23, 0.19) if label != "CrashMarshIsland" else Color(0.11, 0.16, 0.13)
	var rock_mat := _world_material(rock_color, 0.98, 0.18, 0.0)
	rock_node.material_override = rock_mat
	body.add_child(rock_node)

func city(origin: Vector3, grid: int, spacing: float, radius: float, seed_value: int) -> void:
	_add_city_streets(origin, grid, spacing, radius)
	# A central civic plaza gives each district a readable landmark and pedestrian space.
	cylinder(origin + Vector3(0, 0.20, 0), 10.5, 0.24, Color(0.34, 0.36, 0.33))
	cylinder(origin + Vector3(0, 0.36, 0), 3.4, 0.10, Color(0.035, 0.19, 0.21))
	cylinder(origin + Vector3(0, 1.55, 0), 0.55, 2.3, Color(0.22, 0.29, 0.28))
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_value
	var window_chunks: Dictionary = {}
	var frame_chunks: Dictionary = {}
	var chunk_size := 42.0
	for x in range(-grid, grid + 1):
		for z in range(-grid, grid + 1):
			var px := x * spacing + rng.randf_range(-1.8, 1.8)
			var pz := z * spacing + rng.randf_range(-1.8, 1.8)
			if Vector2(px, pz).length() > radius or Vector2(px, pz).length() < 12:
				continue
			var h := rng.randf_range(10, 40)
			if rng.randf() < 0.22:
				h = rng.randf_range(46, 78)
			var dimensions := Vector3(rng.randf_range(6.0, 9.5), h, rng.randf_range(6.0, 9.5))
			building(origin + Vector3(px, h * 0.5, pz), dimensions, rng.randf())
			for floor_index in range(maxi(1, int(h / 3.8))):
				var window_y := h * 0.5 - 2.0 - float(floor_index) * 3.8
				if window_y < -h * 0.5 + 0.8:
					continue
				for side in [-1.0, 1.0]:
					for column in [-1.0, 1.0]:
						var front_pos := origin + Vector3(px + column * dimensions.x * 0.23, window_y, pz + side * (dimensions.z * 0.5 + 0.055))
						var side_pos := origin + Vector3(px + side * (dimensions.x * 0.5 + 0.055), window_y, pz + column * dimensions.z * 0.23)
						_add_window_transform(window_chunks, front_pos, Basis.IDENTITY, chunk_size)
						_add_window_transform(frame_chunks, front_pos, Basis.IDENTITY, chunk_size)
						var side_rotation := Basis.IDENTITY.rotated(Vector3.UP, PI * 0.5)
						_add_window_transform(window_chunks, side_pos, side_rotation, chunk_size)
						_add_window_transform(frame_chunks, side_pos, side_rotation, chunk_size)
	var frame_mesh := BoxMesh.new()
	frame_mesh.size = Vector3(1.48, 1.98, 0.13)
	var frame_material := _world_material(Color(0.035, 0.065, 0.072), 0.58, 0.3, 0.34)
	for key in frame_chunks:
		var frame_transforms: Array = frame_chunks[key]
		var frame_mm := MultiMesh.new()
		frame_mm.transform_format = MultiMesh.TRANSFORM_3D
		frame_mm.mesh = frame_mesh
		frame_mm.instance_count = frame_transforms.size()
		for i in range(frame_transforms.size()):
			frame_mm.set_instance_transform(i, frame_transforms[i])
		var frame_node := MultiMeshInstance3D.new()
		frame_node.name = "ChunkedWindowFrames"
		frame_node.position = Vector3((float(key.x) + 0.5) * chunk_size, 0.0, (float(key.y) + 0.5) * chunk_size)
		frame_node.multimesh = frame_mm
		frame_node.material_override = frame_material
		frame_node.visibility_range_end = 135.0
		world_root.add_child(frame_node)
	var pane_mesh := BoxMesh.new()
	pane_mesh.size = Vector3(1.15, 1.65, 0.075)
	var glass := StandardMaterial3D.new()
	glass.albedo_color = Color(0.055, 0.22, 0.26)
	glass.metallic = 0.62
	glass.roughness = 0.16
	glass.emission_enabled = true
	glass.emission = Color(0.006, 0.025, 0.032)
	for key in window_chunks:
		var transforms: Array = window_chunks[key]
		var multimesh := MultiMesh.new()
		multimesh.transform_format = MultiMesh.TRANSFORM_3D
		multimesh.mesh = pane_mesh
		multimesh.instance_count = transforms.size()
		for i in range(transforms.size()):
			multimesh.set_instance_transform(i, transforms[i])
		var pane_node := MultiMeshInstance3D.new()
		pane_node.name = "ChunkedGlassFacadeWindows"
		pane_node.position = Vector3((float(key.x) + 0.5) * chunk_size, 0.0, (float(key.y) + 0.5) * chunk_size)
		pane_node.multimesh = multimesh
		pane_node.material_override = glass
		pane_node.visibility_range_end = 135.0
		pane_node.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_DISABLED
		world_root.add_child(pane_node)

func _add_city_streets(origin: Vector3, grid: int, spacing: float, radius: float) -> void:
	var road_transforms: Array[Transform3D] = []
	var sidewalk_transforms: Array[Transform3D] = []
	var marking_transforms: Array[Transform3D] = []
	for index in range(-grid, grid):
		var offset := (float(index) + 0.5) * spacing
		if absf(offset) >= radius:
			continue
		var half_length := sqrt(maxf(0.0, radius * radius - offset * offset))
		var length := half_length * 2.0
		road_transforms.append(Transform3D(Basis.IDENTITY.scaled(Vector3(length, 0.12, 2.6)), Vector3(0, 0.18, offset)))
		road_transforms.append(Transform3D(Basis.IDENTITY.scaled(Vector3(2.6, 0.12, length)), Vector3(offset, 0.18, 0)))
		for side in [-1.0, 1.0]:
			sidewalk_transforms.append(Transform3D(Basis.IDENTITY.scaled(Vector3(length, 0.16, 0.48)), Vector3(0, 0.30, offset + side * 1.58)))
			sidewalk_transforms.append(Transform3D(Basis.IDENTITY.scaled(Vector3(0.48, 0.16, length)), Vector3(offset + side * 1.58, 0.30, 0)))
		var dash_count := maxi(1, int(length / 12.0))
		for dash in range(dash_count):
			var along := -half_length + 5.0 + float(dash) * 12.0
			if along > half_length - 2.0:
				continue
			marking_transforms.append(Transform3D(Basis.IDENTITY.scaled(Vector3(3.0, 0.025, 0.11)), Vector3(along, 0.255, offset)))
			marking_transforms.append(Transform3D(Basis.IDENTITY.scaled(Vector3(0.11, 0.025, 3.0)), Vector3(offset, 0.255, along)))
	_add_city_batch("CityAsphaltRoads", road_transforms, _world_material(Color(0.075, 0.085, 0.087), 0.96, 0.32, 0.0), origin, radius * WORLD_SCALE + 35.0)
	_add_city_batch("CityRaisedSidewalks", sidewalk_transforms, _world_material(Color(0.34, 0.35, 0.32), 0.94, 0.22, 0.0), origin, radius * WORLD_SCALE + 35.0)
	_add_city_batch("CityLaneMarkings", marking_transforms, _world_material(Color(0.72, 0.68, 0.51), 0.88, 0.12, 0.0), origin, radius * WORLD_SCALE + 35.0)

func _add_city_batch(node_name: String, transforms: Array[Transform3D], material: Material, origin: Vector3, range_end: float) -> void:
	if transforms.is_empty():
		return
	var unit_mesh := BoxMesh.new()
	unit_mesh.size = Vector3.ONE
	var multimesh := MultiMesh.new()
	multimesh.transform_format = MultiMesh.TRANSFORM_3D
	multimesh.mesh = unit_mesh
	multimesh.instance_count = transforms.size()
	for i in range(transforms.size()):
		multimesh.set_instance_transform(i, transforms[i])
	var instance := MultiMeshInstance3D.new()
	instance.name = node_name
	instance.position = origin
	instance.multimesh = multimesh
	instance.material_override = material
	instance.visibility_range_end = range_end
	instance.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	world_root.add_child(instance)

func _add_building_multimesh(parent: Node3D, node_name: String, mesh: Mesh, transforms: Array[Transform3D], material: Material, range_end: float) -> void:
	if transforms.is_empty():
		return
	var multimesh := MultiMesh.new()
	multimesh.transform_format = MultiMesh.TRANSFORM_3D
	multimesh.mesh = mesh
	multimesh.instance_count = transforms.size()
	for index in range(transforms.size()):
		multimesh.set_instance_transform(index, transforms[index])
	var instance := MultiMeshInstance3D.new()
	instance.name = node_name
	instance.multimesh = multimesh
	instance.material_override = material
	instance.visibility_range_end = range_end
	parent.add_child(instance)


func building(pos: Vector3, size: Vector3, variation: float) -> void:
	var body := StaticBody3D.new()
	body.name = "ArchitecturalBuilding"
	body.position = pos
	world_root.add_child(body)
	var palette := [
		Color(0.105, 0.16, 0.18),
		Color(0.16, 0.19, 0.20),
		Color(0.105, 0.19, 0.21),
		Color(0.21, 0.22, 0.20),
		Color(0.13, 0.17, 0.21)
	]
	var shell_color: Color = palette[int(variation * float(palette.size())) % palette.size()]
	var trim := _world_material(Color(0.045, 0.065, 0.072), 0.48, 0.30, 0.32)
	var accent := _world_material(Color(0.10, 0.48, 0.52), 0.28, 0.24, 0.42)
	var visual := MeshInstance3D.new()
	visual.name = "PrimaryBuildingMass"
	visual.mesh = _architectural_shell_mesh(size, variation)
	visual.material_override = _world_material(shell_color, 0.42, 0.34, 0.24 + variation * 0.20)
	visual.visibility_range_end = 105.0
	body.add_child(visual)
	# A broad podium and tapered crown create a stepped silhouette with rounded transitions.
	var podium := MeshInstance3D.new()
	podium.mesh = rounded_box_mesh(Vector3(size.x * 1.07, maxf(0.55, size.y * 0.075), size.z * 1.07), 0.28)
	podium.position.y = -size.y * 0.44
	podium.material_override = trim
	podium.visibility_range_end = 125.0
	body.add_child(podium)
	var roof_volume := MeshInstance3D.new()
	roof_volume.mesh = rounded_box_mesh(Vector3(size.x * 0.68, maxf(0.8, size.y * 0.10), size.z * 0.72), 0.32)
	roof_volume.position.y = size.y * 0.49
	roof_volume.material_override = trim
	roof_volume.visibility_range_end = 125.0
	body.add_child(roof_volume)
	var pier_mesh := rounded_box_mesh(Vector3(0.19, maxf(2.0, size.y * 0.82), 0.19), 0.07)
	var pier_transforms: Array[Transform3D] = []
	for sx in [-1.0, 1.0]:
		for sz in [-1.0, 1.0]:
			pier_transforms.append(Transform3D(Basis.IDENTITY, Vector3(sx * size.x * 0.43, 0.0, sz * size.z * 0.43)))
	_add_building_multimesh(body, "BuildingPiers", pier_mesh, pier_transforms, accent, 125.0)
	var roof_rail := MeshInstance3D.new()
	roof_rail.mesh = rounded_box_mesh(Vector3(size.x * 0.74, 0.16, size.z * 0.78), 0.07)
	roof_rail.position.y = size.y * 0.5 + 0.08
	roof_rail.material_override = accent
	roof_rail.visibility_range_end = 125.0
	body.add_child(roof_rail)
	var floor_band_mesh := rounded_box_mesh(Vector3(size.x * 1.025, 0.11, size.z * 1.025), 0.045)
	var floor_band_transforms: Array[Transform3D] = []
	for floor_index in range(1, maxi(1, int(size.y / 3.8))):
		floor_band_transforms.append(Transform3D(Basis.IDENTITY, Vector3(0.0, -size.y * 0.5 + float(floor_index) * 3.8, 0.0)))
	_add_building_multimesh(body, "BuildingFloorBands", floor_band_mesh, floor_band_transforms, trim, 120.0)
	if variation > 0.42 and size.y > 12.0:
		var balcony_mesh := rounded_box_mesh(Vector3(size.x * 0.58, 0.18, 1.0), 0.07)
		var balcony_transforms: Array[Transform3D] = []
		for floor_index in range(1, maxi(2, int(size.y / 7.6))):
			balcony_transforms.append(Transform3D(Basis.IDENTITY, Vector3(0.0, -size.y * 0.5 + float(floor_index) * 7.6, size.z * 0.5 + 0.46)))
		_add_building_multimesh(body, "BuildingBalconies", balcony_mesh, balcony_transforms, trim, 105.0)
	# Recessed entrance surround, dark door, canopy and approach step at street level.
	var door_frame := MeshInstance3D.new()
	door_frame.mesh = rounded_box_mesh(Vector3(1.95, 3.15, 0.20), 0.12)
	door_frame.position = Vector3(0.0, -size.y * 0.5 + 1.62, size.z * 0.5 + 0.08)
	door_frame.material_override = trim
	door_frame.visibility_range_end = 100.0
	body.add_child(door_frame)
	var door_panel := MeshInstance3D.new()
	door_panel.mesh = rounded_box_mesh(Vector3(1.48, 2.72, 0.10), 0.10)
	door_panel.position = Vector3(0.0, -size.y * 0.5 + 1.60, size.z * 0.5 + 0.19)
	door_panel.material_override = _world_material(Color(0.07, 0.12, 0.13), 0.36, 0.24, 0.42)
	door_panel.visibility_range_end = 100.0
	body.add_child(door_panel)
	var entrance_canopy := MeshInstance3D.new()
	entrance_canopy.mesh = rounded_box_mesh(Vector3(2.65, 0.22, 1.25), 0.10)
	entrance_canopy.position = Vector3(0.0, -size.y * 0.5 + 3.30, size.z * 0.5 + 0.58)
	entrance_canopy.material_override = accent
	entrance_canopy.visibility_range_end = 100.0
	body.add_child(entrance_canopy)
	var step := MeshInstance3D.new()
	step.mesh = rounded_box_mesh(Vector3(2.3, 0.22, 0.72), 0.09)
	step.position = Vector3(0.0, -size.y * 0.5 + 0.12, size.z * 0.5 + 0.43)
	step.material_override = trim
	step.visibility_range_end = 100.0
	body.add_child(step)
	var rooftop_mesh := rounded_box_mesh(Vector3(size.x * 0.22, maxf(0.55, size.y * 0.045), size.z * 0.20), 0.14)
	var rooftop_mm := MultiMesh.new()
	rooftop_mm.transform_format = MultiMesh.TRANSFORM_3D
	rooftop_mm.mesh = rooftop_mesh
	rooftop_mm.instance_count = 3
	for unit in range(3):
		var unit_scale := 0.72 + float(unit) * 0.12
		var unit_pos := Vector3((float(unit) - 1.0) * size.x * 0.25, size.y * 0.5 + maxf(0.5, size.y * 0.10), float(unit - 1) * size.z * 0.12)
		rooftop_mm.set_instance_transform(unit, Transform3D(Basis.IDENTITY.scaled(Vector3.ONE * unit_scale), unit_pos))
	var rooftop := MultiMeshInstance3D.new()
	rooftop.name = "RooftopMechanicalPlant"
	rooftop.multimesh = rooftop_mm
	rooftop.material_override = trim
	rooftop.visibility_range_end = 100.0
	body.add_child(rooftop)
	var shape := BoxShape3D.new()
	shape.size = size
	var collision := CollisionShape3D.new()
	collision.shape = shape
	body.add_child(collision)

func _add_window_transform(chunks: Dictionary, world_pos: Vector3, rotation: Basis, chunk_size: float) -> void:
	var key := Vector2i(floori(world_pos.x / chunk_size), floori(world_pos.z / chunk_size))
	if not chunks.has(key):
		chunks[key] = []
	var center := Vector3((float(key.x) + 0.5) * chunk_size, 0.0, (float(key.y) + 0.5) * chunk_size)
	chunks[key].append(Transform3D(rotation, world_pos - center))

func _world_material(color: Color, roughness: float, detail_scale: float, metallic: float) -> Material:
	if OS.has_feature("web"):
		var fallback := StandardMaterial3D.new()
		fallback.albedo_color = color
		fallback.roughness = roughness
		fallback.metallic = metallic
		fallback.cull_mode = BaseMaterial3D.CULL_DISABLED
		return fallback
	var material := ShaderMaterial.new()
	material.shader = WORLD_SURFACE_SHADER
	material.set_shader_parameter("base_color", color)
	material.set_shader_parameter("surface_roughness", roughness)
	material.set_shader_parameter("detail_scale", detail_scale)
	material.set_shader_parameter("surface_metallic", metallic)
	return material

func _foliage_material(color: Color, wind_strength: float) -> Material:
	if OS.has_feature("web"):
		var fallback := StandardMaterial3D.new()
		fallback.albedo_color = color
		fallback.roughness = 0.94
		fallback.cull_mode = BaseMaterial3D.CULL_DISABLED
		return fallback
	var material := ShaderMaterial.new()
	material.shader = FOLIAGE_SHADER
	material.set_shader_parameter("leaf_color", color)
	material.set_shader_parameter("wind_strength", wind_strength)
	return material

func _water_material(deep: Color, shallow: Color) -> Material:
	if OS.has_feature("web"):
		var fallback := StandardMaterial3D.new()
		fallback.albedo_color = shallow
		fallback.roughness = 0.18
		fallback.metallic = 0.12
		return fallback
	var material := ShaderMaterial.new()
	material.shader = WATER_SHADER
	material.set_shader_parameter("deep_color", deep)
	material.set_shader_parameter("shallow_color", shallow)
	return material

func _make_organic_canopy_mesh(seed_value: int, rings: int, segments: int) -> ArrayMesh:
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	for ring in range(rings):
		var lat0 := PI * (float(ring) / float(rings) - 0.5)
		var lat1 := PI * (float(ring + 1) / float(rings) - 0.5)
		for segment in range(segments):
			var lon0 := TAU * float(segment) / float(segments)
			var lon1 := TAU * float(segment + 1) / float(segments)
			var p00 := _canopy_vertex(lat0, lon0, seed_value)
			var p01 := _canopy_vertex(lat0, lon1, seed_value)
			var p10 := _canopy_vertex(lat1, lon0, seed_value)
			var p11 := _canopy_vertex(lat1, lon1, seed_value)
			surface.set_uv(Vector2(float(segment) / float(segments), float(ring) / float(rings)))
			surface.add_vertex(p00)
			surface.set_uv(Vector2(float(segment) / float(segments), float(ring + 1) / float(rings)))
			surface.add_vertex(p10)
			surface.set_uv(Vector2(float(segment + 1) / float(segments), float(ring + 1) / float(rings)))
			surface.add_vertex(p11)
			surface.set_uv(Vector2(float(segment) / float(segments), float(ring) / float(rings)))
			surface.add_vertex(p00)
			surface.set_uv(Vector2(float(segment + 1) / float(segments), float(ring + 1) / float(rings)))
			surface.add_vertex(p11)
			surface.set_uv(Vector2(float(segment + 1) / float(segments), float(ring) / float(rings)))
			surface.add_vertex(p01)
	surface.generate_normals()
	return surface.commit()

func _canopy_vertex(latitude: float, longitude: float, seed_value: int) -> Vector3:
	var direction := Vector3(cos(latitude) * cos(longitude), sin(latitude), cos(latitude) * sin(longitude))
	var lobes := sin(direction.x * 8.0 + float(seed_value)) * 0.055 + cos(direction.z * 9.0 - float(seed_value) * 0.7) * 0.045 + sin((direction.x + direction.y) * 13.0 + float(seed_value) * 0.3) * 0.035
	return direction * (1.0 + lobes)

func _make_grass_clump_mesh() -> ArrayMesh:
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	for blade in range(5):
		var angle := TAU * float(blade) / 5.0
		var direction := Vector3(cos(angle), 0.0, sin(angle))
		var side := Vector3(-direction.z, 0.0, direction.x) * 0.075
		var lean := direction * (0.12 + 0.035 * float(blade))
		var base := Vector3.ZERO
		var tip := direction * 0.12 + Vector3(0, 1.0 + 0.12 * float(blade % 2), 0) + lean
		var mid := direction * 0.10 + Vector3(0, 0.56, 0)
		surface.add_vertex(base - side)
		surface.add_vertex(mid - side * 0.55)
		surface.add_vertex(tip)
		surface.add_vertex(base - side)
		surface.add_vertex(tip)
		surface.add_vertex(mid + side * 0.55)
	surface.generate_normals()
	return surface.commit()

func aircraft_wreck(origin: Vector3) -> void:
	var fuselage := CylinderMesh.new()
	fuselage.top_radius = 1.55
	fuselage.bottom_radius = 1.8
	fuselage.height = 20.0
	fuselage.radial_segments = 16
	var body := StaticBody3D.new()
	body.name = "CrashedAircraftFuselage"
	body.position = origin
	body.rotation_degrees = Vector3(84.0, 8.0, -7.0)
	world_root.add_child(body)
	var shell := MeshInstance3D.new()
	shell.mesh = fuselage
	shell.material_override = _world_material(Color(0.34, 0.37, 0.33), 0.78, 0.22, 0.42)
	body.add_child(shell)
	var collision := CollisionShape3D.new()
	var capsule := CapsuleShape3D.new()
	capsule.radius = 1.55
	capsule.height = 20.0
	collision.shape = capsule
	body.add_child(collision)
	box_rotated(origin + Vector3(-8.0, 0.5, -5.0), Vector3(17.0, 0.42, 5.4), Color(0.27, 0.30, 0.27), Vector3(0.08, 0.0, -0.16))
	box_rotated(origin + Vector3(12.0, 0.35, 3.0), Vector3(12.0, 0.34, 4.0), Color(0.25, 0.28, 0.25), Vector3(-0.06, 0.0, 0.32))
	for side in [-1.0, 1.0]:
		var engine := CylinderMesh.new()
		engine.top_radius = 0.55
		engine.bottom_radius = 0.72
		engine.height = 4.0
		engine.radial_segments = 12
		var engine_node := MeshInstance3D.new()
		engine_node.mesh = engine
		engine_node.position = origin + Vector3(side * 6.2, 0.35, -5.0)
		engine_node.rotation_degrees.x = 90.0
		engine_node.material_override = _world_material(Color(0.13, 0.15, 0.14), 0.84, 0.3, 0.32)
		world_root.add_child(engine_node)

func farm_town() -> void:
	box(FARM + Vector3(0, 0.15, 0), Vector3(68, 0.3, 7), Color(0.24, 0.23, 0.18))
	large_farmhouse(FARM + Vector3(-17, 3.2, -13))
	house(FARM + Vector3(18, 2, -18), Color(0.55, 0.48, 0.34))
	house(FARM + Vector3(28, 2, 15), Color(0.65, 0.61, 0.48))
	house(FARM + Vector3(-25, 2, 19), Color(0.48, 0.42, 0.30))
	# Worn farm lane from the main farmhouse toward the fog line.
	box(FARM + Vector3(-17, 0.13, 18), Vector3(5.2, 0.18, 62), Color(0.31, 0.28, 0.21))
	# Existing silo, now surrounded by the new tree line rather than open empty ground.
	cylinder(FARM + Vector3(-36, 5, -30), 3.2, 10, Color(0.55, 0.56, 0.48), true)
	# Corn rows flank the lane all the way toward the fog.
	cornfield(FARM + Vector3(-25, 0, 18), 5, 29, -1)
	cornfield(FARM + Vector3(-9, 0, 18), 5, 29, 1)
	dense_farm_forest()

func future_city() -> void:
	city(FUTURE, 5, 11.5, 58.0, 2026)
	box(FUTURE + Vector3(0, 0.2, 0), Vector3(58, 0.4, 4), Color(0.10, 0.49, 0.55))

func crash_marsh() -> void:
	var pond_mesh := _make_organic_canopy_mesh(901, 8, 16)
	var pond_mat := _water_material(Color(0.012, 0.045, 0.04), Color(0.045, 0.13, 0.085))
	for i in range(7):
		var pond := MeshInstance3D.new()
		pond.mesh = pond_mesh
		pond.scale = Vector3(8.0 + float(i % 3), 0.025, 4.5 + float(i % 2))
		pond.position = MARSH + Vector3(-34 + i * 10.5, 0.08, 12 + sin(float(i)) * 15)
		pond.material_override = pond_mat
		world_root.add_child(pond)
	var reed_mesh := _make_grass_clump_mesh()
	var reed_mm := MultiMesh.new()
	reed_mm.transform_format = MultiMesh.TRANSFORM_3D
	reed_mm.mesh = reed_mesh
	reed_mm.instance_count = 54
	var reed_rng := RandomNumberGenerator.new()
	reed_rng.seed = 7721
	for i in range(reed_mm.instance_count):
		var reed_pos := Vector3(reed_rng.randf_range(-38, 38), 0.0, reed_rng.randf_range(-35, 35))
		var reed_scale := reed_rng.randf_range(1.4, 2.8)
		reed_mm.set_instance_transform(i, Transform3D(Basis.IDENTITY.rotated(Vector3.UP, reed_rng.randf_range(0, TAU)).scaled(Vector3.ONE * reed_scale), reed_pos))
	var reeds := MultiMeshInstance3D.new()
	reeds.multimesh = reed_mm
	reeds.material_override = _foliage_material(Color(0.34, 0.39, 0.20), 0.24)
	reeds.position = MARSH
	reeds.visibility_range_end = 95.0
	world_root.add_child(reeds)
	# Stylized broken fuselage and separated wings at the infection source.
	aircraft_wreck(MARSH + Vector3(5, 1.4, -8))
	var rng := RandomNumberGenerator.new()
	rng.seed = 88221
	# WebGL's software-rendered CI and mid-range phones cannot absorb 42 individually
	# constructed multi-mesh zombies in one frame. Start with a visible local wave;
	# desktop builds retain the full authored horde.
	var zombie_count := 12 if OS.has_feature("web") else 42
	for i in range(zombie_count):
		var zombie := CharacterBody3D.new()
		zombie.name = "MarshHorde_%02d" % i
		zombie.set_script(ZOMBIE_SCRIPT)
		zombie.position = MARSH + Vector3(rng.randf_range(-43, 43), 1, rng.randf_range(-38, 38))
		world_root.add_child(zombie)
		# Let the renderer finish small batches before adding more skeletal meshes.
		if (i + 1) % 4 == 0:
			await get_tree().process_frame
	print("[GodotRuntime] MARSH_HORDE_READY count=", zombie_count, " web=", OS.has_feature("web"))

func large_farmhouse(pos: Vector3) -> void:
	# Main white farmhouse landmark: broader footprint, deep porch, gabled roof and chimney.
	box(pos, Vector3(16.0, 6.4, 14.0), Color(0.72, 0.72, 0.64))
	detail_box(pos + Vector3(0, -3.0, 0), Vector3(16.8, 0.55, 14.8), Color(0.24, 0.23, 0.19))
	detail_box_rotated(pos + Vector3(-3.8, 3.45, 0), Vector3(9.2, 0.78, 15.8), Color(0.16, 0.16, 0.15), Vector3(0, 0, -0.42))
	detail_box_rotated(pos + Vector3(3.8, 3.45, 0), Vector3(9.2, 0.78, 15.8), Color(0.16, 0.16, 0.15), Vector3(0, 0, 0.42))
	detail_box(pos + Vector3(0, 1.95, 8.2), Vector3(9.4, 0.35, 3.6), Color(0.25, 0.23, 0.19))
	for x in [-4.0, -1.4, 1.4, 4.0]:
		detail_box(pos + Vector3(x, -0.25, 9.25), Vector3(0.22, 5.0, 0.22), Color(0.74, 0.70, 0.58))
	# Recessed front door and tall divided windows.
	detail_box(pos + Vector3(0, -0.95, 7.08), Vector3(1.7, 3.7, 0.18), Color(0.15, 0.105, 0.07))
	detail_box(pos + Vector3(0, -0.95, 7.19), Vector3(1.15, 2.9, 0.045), Color(0.25, 0.19, 0.13))
	for x in [-5.4, -3.1, 3.1, 5.4]:
		detail_box(pos + Vector3(x, 0.15, 7.12), Vector3(1.65, 2.55, 0.16), Color(0.12, 0.105, 0.08))
		detail_box(pos + Vector3(x, 0.15, 7.22), Vector3(1.35, 2.22, 0.04), Color(0.10, 0.27, 0.30))
		detail_box(pos + Vector3(x, 0.15, 7.25), Vector3(0.075, 2.28, 0.045), Color(0.75, 0.72, 0.62))
		detail_box(pos + Vector3(x, 0.15, 7.25), Vector3(1.4, 0.075, 0.045), Color(0.75, 0.72, 0.62))
	# Exposed corner framing, porch stairs and a masonry chimney.
	for x in [-7.35, 7.35]:
		detail_box(pos + Vector3(x, 0, 7.05), Vector3(0.24, 6.0, 0.2), Color(0.34, 0.27, 0.19))
		detail_box(pos + Vector3(x, 0, -7.05), Vector3(0.24, 6.0, 0.2), Color(0.34, 0.27, 0.19))
	detail_box(pos + Vector3(0, -2.75, 9.0), Vector3(3.0, 0.28, 1.0), Color(0.34, 0.29, 0.21))
	detail_box(pos + Vector3(4.8, 4.4, -3.4), Vector3(1.15, 4.4, 1.15), Color(0.30, 0.28, 0.24))
	detail_box(pos + Vector3(4.8, 6.7, -3.4), Vector3(1.45, 0.25, 1.45), Color(0.18, 0.17, 0.15))

func house(pos: Vector3, color: Color) -> void:
	# Rural house with a deep foundation, gabled roof, porch, framed glazing and timber details.
	box(pos, Vector3(10, 4.4, 9), color)
	detail_box(pos + Vector3(0, -2.0, 0), Vector3(10.7, 0.42, 9.7), Color(0.20, 0.19, 0.16))
	detail_box_rotated(pos + Vector3(-2.35, 2.45, 0), Vector3(6.15, 0.62, 10.6), Color(0.14, 0.13, 0.11), Vector3(0, 0, -0.48))
	detail_box_rotated(pos + Vector3(2.35, 2.45, 0), Vector3(6.15, 0.62, 10.6), Color(0.14, 0.13, 0.11), Vector3(0, 0, 0.48))
	detail_box(pos + Vector3(0, 1.25, 5.45), Vector3(5.4, 0.22, 2.1), Color(0.22, 0.19, 0.15))
	for x in [-2.35, 2.35]:
		detail_box(pos + Vector3(x, -0.1, 5.95), Vector3(0.18, 2.6, 0.18), Color(0.22, 0.18, 0.13))
	detail_box(pos + Vector3(0, -0.55, 4.62), Vector3(1.45, 2.9, 0.16), Color(0.16, 0.11, 0.075))
	detail_box(pos + Vector3(0, -0.48, 4.72), Vector3(0.9, 2.2, 0.035), Color(0.24, 0.18, 0.12))
	for x in [-3.1, 3.1]:
		detail_box(pos + Vector3(x, 0.25, 4.61), Vector3(1.85, 1.75, 0.16), Color(0.12, 0.105, 0.08))
		detail_box(pos + Vector3(x, 0.25, 4.72), Vector3(1.48, 1.38, 0.035), Color(0.12, 0.29, 0.32))
		detail_box(pos + Vector3(x, 0.25, 4.75), Vector3(0.07, 1.45, 0.04), Color(0.66, 0.58, 0.43))
		detail_box(pos + Vector3(x, 0.25, 4.75), Vector3(1.52, 0.07, 0.04), Color(0.66, 0.58, 0.43))
	for x in [-4.65, 4.65]:
		detail_box(pos + Vector3(x, 0.0, 4.58), Vector3(0.22, 4.15, 0.18), Color(0.29, 0.22, 0.15))
		detail_box(pos + Vector3(x, 0.0, -4.58), Vector3(0.22, 4.15, 0.18), Color(0.29, 0.22, 0.15))
	for y in [-1.35, 1.45]:
		detail_box(pos + Vector3(0, y, 4.59), Vector3(9.5, 0.13, 0.12), Color(0.38, 0.29, 0.20))
	detail_box(pos + Vector3(0, -0.1, -4.62), Vector3(2.3, 2.0, 0.16), Color(0.12, 0.26, 0.28))
	detail_box(pos + Vector3(3.0, 3.35, -2.7), Vector3(0.9, 2.5, 0.9), Color(0.27, 0.24, 0.20))
	detail_box(pos + Vector3(3.0, 4.65, -2.7), Vector3(1.2, 0.22, 1.2), Color(0.18, 0.17, 0.15))
	detail_box(pos + Vector3(0, -1.55, 5.85), Vector3(2.2, 0.22, 0.65), Color(0.31, 0.25, 0.18))
	for x in [-1.6, 1.6]:
		detail_box(pos + Vector3(x, 0.1, 5.8), Vector3(0.08, 0.8, 0.08), Color(0.28, 0.22, 0.16))

func detail_box(pos: Vector3, size: Vector3, color: Color) -> void:
	var visual := MeshInstance3D.new()
	visual.mesh = rounded_box_mesh(size, 0.16)
	visual.material_override = _world_material(color, 0.9, 0.42, 0.0)
	visual.position = pos
	world_root.add_child(visual)

func detail_box_rotated(pos: Vector3, size: Vector3, color: Color, rotation: Vector3) -> void:
	var visual := MeshInstance3D.new()
	visual.mesh = rounded_box_mesh(size, 0.16)
	visual.material_override = _world_material(color, 0.94, 0.38, 0.0)
	visual.position = pos
	visual.rotation = rotation
	world_root.add_child(visual)

func _architectural_shell_mesh(size: Vector3, variation: float) -> ArrayMesh:
	# Eight-sided footprint with a stepped, offset upper crown instead of a plain cuboid.
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	var heights := [-size.y * 0.5, -size.y * 0.42, size.y * 0.34, size.y * 0.5]
	var widths := [0.94, 1.0, 0.96, 0.76 + variation * 0.035]
	var depths := [0.94, 1.0, 0.96, 0.79 + variation * 0.03]
	var offsets := [Vector2.ZERO, Vector2.ZERO, Vector2.ZERO, Vector2(sin(variation * TAU) * size.x * 0.045, cos(variation * TAU) * size.z * 0.04)]
	var rings: Array[PackedVector3Array] = []
	for ring in range(4):
		var hx: float = size.x * 0.5 * widths[ring]
		var hz: float = size.z * 0.5 * depths[ring]
		var cut := minf(minf(hx, hz) * 0.22, 0.48)
		var ox: float = offsets[ring].x
		var oz: float = offsets[ring].y
		rings.append(PackedVector3Array([
			Vector3(-hx + cut + ox, heights[ring], -hz + oz),
			Vector3(hx - cut + ox, heights[ring], -hz + oz),
			Vector3(hx + ox, heights[ring], -hz + cut + oz),
			Vector3(hx + ox, heights[ring], hz - cut + oz),
			Vector3(hx - cut + ox, heights[ring], hz + oz),
			Vector3(-hx + cut + ox, heights[ring], hz + oz),
			Vector3(-hx + ox, heights[ring], hz - cut + oz),
			Vector3(-hx + ox, heights[ring], -hz + cut + oz)
		]))
	for ring in range(3):
		for corner in range(8):
			var next := (corner + 1) % 8
			surface.add_vertex(rings[ring][corner])
			surface.add_vertex(rings[ring + 1][corner])
			surface.add_vertex(rings[ring + 1][next])
			surface.add_vertex(rings[ring][corner])
			surface.add_vertex(rings[ring + 1][next])
			surface.add_vertex(rings[ring][next])
	var top_center := Vector3(offsets[3].x, size.y * 0.5, offsets[3].y)
	var bottom_center := Vector3.ZERO
	for corner in range(8):
		var next := (corner + 1) % 8
		surface.add_vertex(top_center)
		surface.add_vertex(rings[3][next])
		surface.add_vertex(rings[3][corner])
		surface.add_vertex(bottom_center)
		surface.add_vertex(rings[0][corner])
		surface.add_vertex(rings[0][next])
	surface.generate_normals()
	return surface.commit()

func rounded_box_mesh(size: Vector3, requested_bevel: float = 0.18) -> ArrayMesh:
	# Chamfered 8-sided profile with softened top and bottom edges.
	var half := size * 0.5
	var bevel := minf(requested_bevel, minf(size.x, minf(size.y, size.z)) * 0.22)
	bevel = maxf(0.015, bevel)
	var rings: Array[PackedVector3Array] = []
	var heights := [-half.y, -half.y + bevel, half.y - bevel, half.y]
	for ring_index in range(4):
		var inset := bevel if ring_index == 0 or ring_index == 3 else 0.0
		var hx := maxf(0.02, half.x - inset)
		var hz := maxf(0.02, half.z - inset)
		var cut := minf(bevel, minf(hx, hz) * 0.48)
		var points := PackedVector3Array([
			Vector3(-hx + cut, heights[ring_index], -hz),
			Vector3(hx - cut, heights[ring_index], -hz),
			Vector3(hx, heights[ring_index], -hz + cut),
			Vector3(hx, heights[ring_index], hz - cut),
			Vector3(hx - cut, heights[ring_index], hz),
			Vector3(-hx + cut, heights[ring_index], hz),
			Vector3(-hx, heights[ring_index], hz - cut),
			Vector3(-hx, heights[ring_index], -hz + cut)
		])
		rings.append(points)
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	for ring_index in range(3):
		for i in range(8):
			var next := (i + 1) % 8
			surface.add_vertex(rings[ring_index][i])
			surface.add_vertex(rings[ring_index + 1][i])
			surface.add_vertex(rings[ring_index + 1][next])
			surface.add_vertex(rings[ring_index][i])
			surface.add_vertex(rings[ring_index + 1][next])
			surface.add_vertex(rings[ring_index][next])
	var top_center := Vector3(0, half.y, 0)
	var bottom_center := Vector3(0, -half.y, 0)
	for i in range(8):
		var next := (i + 1) % 8
		surface.add_vertex(top_center)
		surface.add_vertex(rings[3][next])
		surface.add_vertex(rings[3][i])
		surface.add_vertex(bottom_center)
		surface.add_vertex(rings[0][i])
		surface.add_vertex(rings[0][next])
	surface.generate_normals()
	return surface.commit()

func box(pos: Vector3, size: Vector3, color: Color) -> void:
	# Solid world props must share the visual transform and have matching collision.
	var body := StaticBody3D.new()
	body.position = pos
	world_root.add_child(body)
	var visual := MeshInstance3D.new()
	visual.mesh = rounded_box_mesh(size, 0.18)
	visual.material_override = _world_material(color, 0.9, 0.42, 0.0)
	body.add_child(visual)
	var shape := BoxShape3D.new()
	shape.size = size
	var collision := CollisionShape3D.new()
	collision.shape = shape
	body.add_child(collision)

func cylinder(pos: Vector3, radius: float, height: float, color: Color, solid: bool = false) -> void:
	var mesh := CylinderMesh.new()
	mesh.top_radius = radius
	mesh.bottom_radius = radius
	mesh.height = height
	var visual := MeshInstance3D.new()
	visual.mesh = mesh
	visual.material_override = _world_material(color, 0.88, 0.28, 0.0)
	if solid:
		var body := StaticBody3D.new()
		body.position = pos
		add_child(body)
		body.add_child(visual)
		var shape := CylinderShape3D.new()
		shape.radius = radius
		shape.height = height
		var collision := CollisionShape3D.new()
		collision.shape = shape
		body.add_child(collision)
	else:
		visual.position = pos
		add_child(visual)


func box_rotated(pos: Vector3, size: Vector3, color: Color, rotation: Vector3) -> void:
	var body := StaticBody3D.new()
	body.position = pos
	body.rotation = rotation
	world_root.add_child(body)
	var visual := MeshInstance3D.new()
	visual.mesh = rounded_box_mesh(size, 0.18)
	visual.material_override = _world_material(color, 0.94, 0.38, 0.0)
	body.add_child(visual)
	var shape := BoxShape3D.new()
	shape.size = size
	var collision := CollisionShape3D.new()
	collision.shape = shape
	body.add_child(collision)

func cornfield(origin: Vector3, rows: int, plants_per_row: int, side: int) -> void:
	var stalk_mesh := CylinderMesh.new()
	stalk_mesh.top_radius = 0.045
	stalk_mesh.bottom_radius = 0.095
	stalk_mesh.height = 2.25
	var leaf_mesh := SphereMesh.new()
	leaf_mesh.radius = 0.55
	leaf_mesh.height = 0.16
	var stalk_mm := MultiMesh.new()
	stalk_mm.transform_format = MultiMesh.TRANSFORM_3D
	stalk_mm.mesh = stalk_mesh
	stalk_mm.instance_count = rows * plants_per_row
	var leaf_mm := MultiMesh.new()
	leaf_mm.transform_format = MultiMesh.TRANSFORM_3D
	leaf_mm.mesh = leaf_mesh
	leaf_mm.instance_count = rows * plants_per_row * 2
	var rng := RandomNumberGenerator.new()
	rng.seed = 7712 + side
	var leaf_index := 0
	for row in range(rows):
		for plant in range(plants_per_row):
			var x_offset := float(row) * 1.25
			var z_offset := float(plant) * 2.05 - float(plants_per_row) * 1.025
			var p := origin + Vector3(float(side) * x_offset + rng.randf_range(-0.18, 0.18), 1.15, z_offset)
			var yaw := rng.randf_range(-0.22, 0.22)
			var transform := Transform3D(Basis(Vector3(1, 0, 0), Vector3(0, 1, 0), Vector3(0, 0, 1)).rotated(Vector3.UP, yaw), p)
			stalk_mm.set_instance_transform(row * plants_per_row + plant, transform)
			for leaf in range(2):
				var angle := (float(leaf) * PI) + rng.randf_range(-0.25, 0.25)
				var leaf_basis := Basis(Vector3(1, 0, 0), Vector3(0, 1, 0), Vector3(0, 0, 1)).rotated(Vector3.UP, angle)
				leaf_basis = leaf_basis.scaled(Vector3(1.0, 1.0, 1.0))
				leaf_mm.set_instance_transform(leaf_index, Transform3D(leaf_basis, p + Vector3(0, -0.2, 0)))
				leaf_index += 1
	var stalks := MultiMeshInstance3D.new()
	stalks.multimesh = stalk_mm
	var stalk_mat := StandardMaterial3D.new()
	stalk_mat.albedo_color = Color(0.25, 0.34, 0.12)
	stalk_mat.roughness = 1.0
	stalks.material_override = stalk_mat
	world_root.add_child(stalks)
	var leaves := MultiMeshInstance3D.new()
	leaves.multimesh = leaf_mm
	var leaf_mat := StandardMaterial3D.new()
	leaf_mat.albedo_color = Color(0.34, 0.43, 0.16)
	leaf_mat.roughness = 1.0
	leaves.material_override = leaf_mat
	world_root.add_child(leaves)

func dense_farm_forest() -> void:
	# Spatial 36m cells let the renderer cull foliage batches independently.
	var rng := RandomNumberGenerator.new()
	rng.seed = 483920
	var chunk_size := 36.0
	var chunks: Dictionary = {}
	for i in range(300):
		var px := rng.randf_range(-57.0, 57.0)
		var pz := rng.randf_range(-54.0, 57.0)
		var normalized := Vector2(px / 58.0, pz / 57.0).length()
		if normalized > 1.0 or normalized < 0.43:
			continue
		if absf(px + 17.0) < 5.0 and pz > -10.0 and pz < 58.0:
			continue
		if px > -29.0 and px < -6.0 and pz > -13.0 and pz < 49.0:
			continue
		var clear := false
		for building_pos in [Vector2(-17, -13), Vector2(18, -18), Vector2(28, 15), Vector2(-25, 19), Vector2(-36, -30)]:
			if Vector2(px - building_pos.x, pz - building_pos.y).length() < 8.0:
				clear = true
				break
		if clear:
			continue
		var p := FARM + Vector3(px, 0.0, pz)
		var key := Vector2i(floori(p.x / chunk_size), floori(p.z / chunk_size))
		if not chunks.has(key):
			chunks[key] = {"trunks": [], "branches": [], "leaves": [], "far": [], "far_trunks": [], "shrubs": [], "grass": []}
		var data: Dictionary = chunks[key]
		var center := Vector3((float(key.x) + 0.5) * chunk_size, 0.0, (float(key.y) + 0.5) * chunk_size)
		var local_p := p - center
		var scale := rng.randf_range(0.82, 1.34)
		var rotation := Basis.IDENTITY.rotated(Vector3.UP, rng.randf_range(0.0, TAU))
		data["trunks"].append(Transform3D(rotation.scaled(Vector3(0.34 * scale, 5.8 * scale, 0.34 * scale)), local_p + Vector3(0, 2.9 * scale, 0)))
		for branch_index in range(3):
			var angle := TAU * float(branch_index) / 3.0 + rng.randf_range(-0.16, 0.16)
			var direction := Vector3(cos(angle) * 0.72, rng.randf_range(0.36, 0.58), sin(angle) * 0.72).normalized()
			var branch_basis := Basis(Quaternion(Vector3.UP, direction)).scaled(Vector3(0.14 * scale, rng.randf_range(1.75, 2.35) * scale, 0.14 * scale))
			var branch_offset := Vector3(cos(angle) * 0.82 * scale, rng.randf_range(3.8, 4.5) * scale, sin(angle) * 0.82 * scale)
			data["branches"].append(Transform3D(branch_basis, local_p + branch_offset))
		for clump in [
			[Vector3(-1.0, 7.1, 0.2), Vector3(1.65, 1.9, 1.45)],
			[Vector3(1.0, 7.4, -0.35), Vector3(1.75, 1.85, 1.55)],
			[Vector3(-0.3, 8.2, -0.8), Vector3(1.5, 1.65, 1.4)],
			[Vector3(0.35, 6.6, 0.85), Vector3(1.5, 1.55, 1.4)],
			[Vector3(-0.15, 7.75, 1.35), Vector3(1.55, 1.7, 1.35)]
		]:
			var leaf_offset: Vector3 = clump[0] * scale
			var leaf_scale: Vector3 = clump[1] * scale
			data["leaves"].append(Transform3D(rotation.scaled(leaf_scale), local_p + leaf_offset))
		data["far"].append(Transform3D(rotation.scaled(Vector3(2.25 * scale, 2.65 * scale, 2.2 * scale)), local_p + Vector3(0, 7.1 * scale, 0)))
		data["far_trunks"].append(Transform3D(rotation.scaled(Vector3(0.22 * scale, 5.8 * scale, 0.22 * scale)), local_p + Vector3(0, 2.9 * scale, 0)))
	# Shrubs and grass use the same chunk grid and shorter draw ranges.
	for i in range(160):
		var keys: Array = chunks.keys()
		if keys.is_empty():
			break
		var key: Vector2i = keys[rng.randi_range(0, keys.size() - 1)]
		var data: Dictionary = chunks[key]
		var sc := rng.randf_range(0.8, 1.7)
		data["shrubs"].append(Transform3D(Basis.IDENTITY.scaled(Vector3(sc * 1.2, sc, sc)), Vector3(rng.randf_range(-15, 15), 0.7, rng.randf_range(-15, 15))))
	for i in range(360):
		var gx := rng.randf_range(-55, 55)
		var gz := rng.randf_range(-53, 55)
		if Vector2(gx / 58.0, gz / 57.0).length() > 1.0:
			continue
		var p := FARM + Vector3(gx, 0.12, gz)
		var key := Vector2i(floori(p.x / chunk_size), floori(p.z / chunk_size))
		if not chunks.has(key):
			continue
		var data: Dictionary = chunks[key]
		var center := Vector3((float(key.x) + 0.5) * chunk_size, 0.0, (float(key.y) + 0.5) * chunk_size)
		var gs := rng.randf_range(0.45, 1.2)
		data["grass"].append(Transform3D(Basis.IDENTITY.rotated(Vector3.UP, rng.randf_range(0, TAU)).scaled(Vector3(gs, gs * 0.65, gs)), p - center))
	var trunk_mesh := CylinderMesh.new()
	trunk_mesh.top_radius = 0.12
	trunk_mesh.bottom_radius = 0.30
	trunk_mesh.height = 1.0
	trunk_mesh.radial_segments = 9
	var branch_mesh := CylinderMesh.new()
	branch_mesh.top_radius = 0.045
	branch_mesh.bottom_radius = 0.13
	branch_mesh.height = 1.0
	branch_mesh.radial_segments = 7
	var leaf_mesh := _make_organic_canopy_mesh(31, 16, 20)
	var far_mesh := _make_organic_canopy_mesh(101, 9, 12)
	var shrub_mesh := _make_organic_canopy_mesh(73, 8, 12)
	var grass_mesh := _make_grass_clump_mesh()
	var bark := _foliage_material(Color(0.19, 0.14, 0.09), 0.06)
	var foliage := _foliage_material(Color(0.13, 0.22, 0.105), 0.18)
	var distant_foliage := _foliage_material(Color(0.12, 0.20, 0.10), 0.08)
	var shrub_mat := _foliage_material(Color(0.15, 0.23, 0.11), 0.12)
	var grass_mat := _foliage_material(Color(0.24, 0.31, 0.15), 0.10)
	for key in chunks:
		var data: Dictionary = chunks[key]
		var center := Vector3((float(key.x) + 0.5) * chunk_size, 0.0, (float(key.y) + 0.5) * chunk_size)
		_add_foliage_multimesh("TreeTrunks", trunk_mesh, data["trunks"], bark, center, 0.0, 105.0)
		_add_foliage_multimesh("TreeBranches", branch_mesh, data["branches"], bark, center, 0.0, 105.0)
		_add_foliage_multimesh("TreeCanopy", leaf_mesh, data["leaves"], foliage, center, 0.0, 75.0)
		_add_foliage_multimesh("TreeDistantSilhouette", far_mesh, data["far"], distant_foliage, center, 75.0, 115.0)
		_add_foliage_multimesh("TreeDistantTrunks", trunk_mesh, data["far_trunks"], bark, center, 75.0, 115.0)
		_add_foliage_multimesh("Understory", shrub_mesh, data["shrubs"], shrub_mat, center, 0.0, 60.0)
		_add_foliage_multimesh("GroundCover", grass_mesh, data["grass"], grass_mat, center, 0.0, 26.0)


func _add_foliage_multimesh(node_name: String, mesh: Mesh, transforms: Array, material: Material, chunk_center: Vector3, range_begin: float, range_end: float) -> void:
	if transforms.is_empty():
		return
	var multimesh := MultiMesh.new()
	multimesh.transform_format = MultiMesh.TRANSFORM_3D
	multimesh.mesh = mesh
	multimesh.instance_count = transforms.size()
	for i in range(transforms.size()):
		multimesh.set_instance_transform(i, transforms[i])
	var instance := MultiMeshInstance3D.new()
	instance.name = node_name
	instance.position = chunk_center
	instance.multimesh = multimesh
	instance.material_override = material
	instance.visibility_range_begin = range_begin
	instance.visibility_range_end = range_end
	instance.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_DISABLED
	# Mobile/web foliage batches do not cast shadows; the sun shadow map stays for major architecture only.
	instance.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	world_root.add_child(instance)

# CI: revalidate the Build #26 world runtime alongside the editor UI pass.


func _creator_get_masonry_material(base_color: Color, roughness: float, metallic: float) -> ShaderMaterial:
	var key := "%s|%.3f|%.3f" % [base_color.to_html(false), roughness, metallic]
	var cached = _creator_masonry_material_cache.get(key)
	if cached is ShaderMaterial:
		return cached
	var material := ShaderMaterial.new()
	material.shader = WORLD_SURFACE_SHADER
	material.set_shader_parameter("base_color", base_color)
	material.set_shader_parameter("surface_roughness", roughness)
	material.set_shader_parameter("surface_metallic", metallic)
	material.set_shader_parameter("detail_scale", 0.12)
	material.set_shader_parameter("detail_strength", 0.22)
	material.set_shader_parameter("masonry_enabled", true)
	_creator_masonry_material_cache[key] = material
	return material


func _creator_get_standard_material(base_color: Color, roughness: float, metallic: float, glow: float) -> StandardMaterial3D:
	var key := "%s|%.3f|%.3f|%.3f" % [base_color.to_html(false), roughness, metallic, glow]
	var cached = _creator_standard_material_cache.get(key)
	if cached is StandardMaterial3D:
		return cached
	var material := StandardMaterial3D.new()
	material.albedo_color = base_color
	material.roughness = roughness
	material.metallic = metallic
	if glow > 0.0:
		material.emission_enabled = true
		material.emission = base_color
		material.emission_energy_multiplier = glow
	_creator_standard_material_cache[key] = material
	return material


func _creator_show_scene_sync_error(message: String) -> void:
	var layer := get_node_or_null("CreatorSceneSyncDiagnostics") as CanvasLayer
	if layer == null:
		layer = CanvasLayer.new()
		layer.name = "CreatorSceneSyncDiagnostics"
		add_child(layer)
	var label := layer.get_node_or_null("Message") as Label
	if label == null:
		label = Label.new()
		label.name = "Message"
		label.position = Vector2(16.0, 16.0)
		label.size = Vector2(720.0, 96.0)
		label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		label.add_theme_color_override("font_color", Color(1.0, 0.78, 0.68))
		label.add_theme_color_override("font_shadow_color", Color(0.0, 0.0, 0.0, 0.95))
		label.add_theme_constant_override("shadow_offset_x", 2)
		label.add_theme_constant_override("shadow_offset_y", 2)
		label.add_theme_font_size_override("font_size", 16)
		layer.add_child(label)
	label.text = "CREATOR SCENE SYNC ERROR\n" + message
	push_warning("Creator scene sync failed: %s" % message)


func _on_creator_scene_fetch_completed(args: Array) -> void:
	# JavaScriptBridge callbacks receive one Array containing the JavaScript arguments.
	if args.size() < 2:
		_creator_scene_request_result = [-1, "Browser fetch returned an incomplete response."]
	else:
		_creator_scene_request_result = [int(args[0]), str(args[1])]
	_creator_scene_request_done = true
	var window := JavaScriptBridge.get_interface("window")
	if window != null:
		window.__goreCreatorSceneFetchCallback = null
	_creator_scene_fetch_callback = null


# Apply supported Creator Studio objects to the playable Godot world.
# The browser editor and Godot runtime share this small, same-origin scene payload.
func apply_creator_scene() -> void:
	if not OS.has_feature("web"):
		return
	var scene_url = JavaScriptBridge.eval("new URL(location.pathname.slice(0, location.pathname.indexOf('/game/')) + '/__gore_scene', location.origin).href", true)
	if typeof(scene_url) != TYPE_STRING or str(scene_url).is_empty():
		_creator_show_scene_sync_error("The runtime could not resolve the Creator scene endpoint.")
		return
	_creator_scene_request_done = false
	_creator_scene_request_result.clear()
	# Use the browser's native Fetch API so the service worker can serve the IndexedDB
	# scene consistently inside the Godot iframe. Keep the callback reference alive
	# until the Promise settles; JavaScriptBridge callbacks receive one Array argument.
	_creator_scene_fetch_callback = JavaScriptBridge.create_callback(_on_creator_scene_fetch_completed)
	var window := JavaScriptBridge.get_interface("window")
	if window == null:
		_creator_scene_fetch_callback = null
		_creator_show_scene_sync_error("The browser window interface is unavailable.")
		return
	window.__goreCreatorSceneFetchCallback = _creator_scene_fetch_callback
	var fetch_script := "fetch(" + JSON.stringify(str(scene_url)) + ", {cache: 'no-store'}).then(async response => window.__goreCreatorSceneFetchCallback(response.status, await response.text())).catch(error => window.__goreCreatorSceneFetchCallback(0, String(error)));"
	JavaScriptBridge.eval(fetch_script, true)
	var deadline := Time.get_ticks_msec() + 15000
	while not _creator_scene_request_done and Time.get_ticks_msec() < deadline:
		await get_tree().process_frame
	if not _creator_scene_request_done:
		window.__goreCreatorSceneFetchCallback = null
		_creator_scene_fetch_callback = null
		_creator_show_scene_sync_error("Creator scene fetch timed out after 15 seconds; continuing with the generated starter world.")
		return
	var result := _creator_scene_request_result
	if result.size() < 2 or int(result[0]) != 200:
		var response_code := int(result[0]) if result.size() > 0 else -1
		_creator_show_scene_sync_error("Scene storage returned HTTP %d: %s. Reopen First-Person after Creator sync completes." % [response_code, str(result[1]) if result.size() > 1 else "No response body"])
		return
	var raw: String = str(result[1])
	if raw.is_empty():
		_creator_show_scene_sync_error("The saved Creator scene is empty.")
		return
	var payload = JSON.parse_string(raw)
	if typeof(payload) != TYPE_DICTIONARY or payload.get("format") != "GoreIslandCreatorScene" or int(payload.get("version", 0)) != 1:
		_creator_show_scene_sync_error("The saved Creator scene has an unsupported or invalid format.")
		return
	var entities = payload.get("entities", [])
	if typeof(entities) != TYPE_ARRAY:
		_creator_show_scene_sync_error("The saved Creator scene does not contain an entity array.")
		return
	var old_diagnostics := get_node_or_null("CreatorSceneSyncDiagnostics")
	if old_diagnostics:
		old_diagnostics.queue_free()
	var synced_root := Node3D.new()
	synced_root.name = "CreatorStudioObjects"
	# Counter-scale this child so editor coordinates remain 1:1 under the 3x world root.
	synced_root.scale = Vector3.ONE / WORLD_SCALE
	world_root.add_child(synced_root)
	var created: Dictionary = {}
	var valid: Array = []
	var creation_batch := 0
	for item in entities:
		if typeof(item) != TYPE_DICTIONARY:
			continue
		var kind := str(item.get("kind", ""))
		var node: Node3D
		if kind == "group":
			node = Node3D.new()
		elif kind == "light":
			node = OmniLight3D.new()
		elif kind in ["box", "sphere", "cylinder", "capsule", "cone", "plane"]:
			var physics: Dictionary = item.get("physicsData", {})
			var body_type := str(physics.get("bodyType", "static"))
			match body_type:
				"rigid": node = RigidBody3D.new()
				"static": node = StaticBody3D.new()
				"area": node = Area3D.new()
				_: node = Node3D.new()
			var visual := MeshInstance3D.new()
			match kind:
				"box":
					visual.mesh = BoxMesh.new()
				"sphere":
					visual.mesh = SphereMesh.new()
				"cylinder":
					visual.mesh = CylinderMesh.new()
				"capsule":
					visual.mesh = CapsuleMesh.new()
				"cone":
					var cone_mesh := CylinderMesh.new()
					cone_mesh.top_radius = 0.0
					visual.mesh = cone_mesh
				"plane": visual.mesh = PlaneMesh.new()
			var surface: Dictionary = item.get("materialData", {})
			var base_color := Color.from_string(str(item.get("color", "#91ad82")), Color(0.57, 0.68, 0.51))
			var roughness := clampf(float(surface.get("roughness", 0.72)), 0.0, 1.0)
			var metallic := clampf(float(surface.get("metallic", 0.0)), 0.0, 1.0)
			var glow := clampf(float(surface.get("emission", 0.0)), 0.0, 2.0)
			if str(surface.get("surfaceType", "")) == "masonry":
				visual.material_override = _creator_get_masonry_material(base_color, roughness, metallic)
			else:
				visual.material_override = _creator_get_standard_material(base_color, roughness, metallic, glow)
			node.add_child(visual)
			if bool(physics.get("collision", true)) and body_type != "none":
				var shape_node := CollisionShape3D.new()
				match kind:
					"box": shape_node.shape = BoxShape3D.new()
					"sphere": shape_node.shape = SphereShape3D.new()
					"cylinder": shape_node.shape = CylinderShape3D.new()
					"capsule": shape_node.shape = CapsuleShape3D.new()
					"cone": shape_node.shape = CylinderShape3D.new()
					"plane": shape_node.shape = BoxShape3D.new()
				if kind == "plane":
					# PlaneMesh defaults to 2×2; keep the physics footprint identical.
					shape_node.shape.size = Vector3(2.0, 0.1, 2.0)
				node.add_child(shape_node)
			if node is CollisionObject3D:
				node.collision_layer = int(physics.get("layer", 1))
				node.collision_mask = int(physics.get("mask", 1))
			if node is RigidBody3D:
				node.mass = maxf(0.05, float(physics.get("mass", 1.0)))
		elif kind == "terrain":
			node = _creator_build_terrain(item.get("terrainData", {}), str(item.get("name", "Terrain")))
		elif kind == "foliage":
			node = _creator_build_foliage(item.get("foliageData", {}), str(item.get("name", "Foliage")))
		elif kind == "model":
			if str(item.get("modelAssetId", "")).length() > 0:
				node = StaticBody3D.new()
				node.name = str(item.get("name", "ImportedModel")).validate_node_name() + "_Anchored"
			else:
				node = _creator_import_glb(str(item.get("modelData", "")), str(item.get("name", "ImportedModel")))
				if node == null:
					continue
		else:
			continue
		node.name = str(item.get("name", kind)).validate_node_name()
		var position_data = item.get("position", [0.0, 0.0, 0.0])
		var rotation_data = item.get("rotation", [0.0, 0.0, 0.0])
		var scale_data = item.get("scale", [1.0, 1.0, 1.0])
		if position_data is Array and position_data.size() == 3:
			node.position = Vector3(float(position_data[0]), float(position_data[1]), float(position_data[2]))
		if rotation_data is Array and rotation_data.size() == 3:
			node.rotation_degrees = Vector3(float(rotation_data[0]), float(rotation_data[1]), float(rotation_data[2]))
		if scale_data is Array and scale_data.size() == 3:
			node.scale = Vector3(float(scale_data[0]), float(scale_data[1]), float(scale_data[2]))
		node.visible = bool(item.get("visible", true))
		created[str(item.get("id", ""))] = node
		valid.append(item)
		creation_batch += 1
		if creation_batch % 48 == 0:
			await get_tree().process_frame
	var parenting_batch := 0
	for item in valid:
		var node: Node3D = created[str(item.get("id", ""))]
		var parent_id := str(item.get("parentId", ""))
		var parent: Node3D = created.get(parent_id, synced_root)
		if parent == node:
			parent = synced_root
		parent.add_child(node)
		if str(item.get("kind", "")) == "model":
			if str(item.get("modelAssetId", "")).length() > 0:
				_creator_register_streamed_glb(str(item.get("modelAssetId", "")), node, int(item.get("modelAssetSize", 0)))
			else:
				_creator_optimize_static_glb(node)
		parenting_batch += 1
		if parenting_batch % 48 == 0:
			await get_tree().process_frame


func _creator_register_streamed_glb(asset_id: String, anchored: StaticBody3D, file_bytes: int) -> void:
	if asset_id.is_empty() or asset_id.contains("/") or asset_id.contains("\\") or not is_instance_valid(anchored):
		return
	_creator_asset_stream_records.append({"asset_id": asset_id, "node": anchored, "size": max(0, file_bytes), "state": "idle", "loaded_bytes": 0, "retry_count": 0, "retry_at": 0})


func _creator_start_asset_streaming(player: Node3D) -> void:
	_creator_asset_stream_player = player
	var storage := JavaScriptBridge.get_interface("localStorage")
	if storage != null:
		var raw = storage.getItem("gore_island_device_profile_v1")
		if typeof(raw) == TYPE_STRING and not raw.is_empty():
			var profile = JSON.parse_string(raw)
			if typeof(profile) == TYPE_DICTIONARY:
				_creator_asset_memory_budget_bytes = max(128 * 1024 * 1024, int(profile.get("assetCacheBytes", 512 * 1024 * 1024)))
	var timer := Timer.new()
	timer.name = "CreatorAssetStreamTimer"
	timer.wait_time = 1.0
	timer.timeout.connect(_creator_update_asset_streaming)
	add_child(timer)
	timer.start()
	_creator_update_asset_streaming()


func _creator_asset_distance(record: Dictionary) -> float:
	var node := record.get("node") as Node3D
	if not is_instance_valid(node) or not is_instance_valid(_creator_asset_stream_player):
		return INF
	return node.global_position.distance_to(_creator_asset_stream_player.global_position)


func _creator_update_asset_streaming() -> void:
	if not is_instance_valid(_creator_asset_stream_player):
		return
	var candidates: Array[Dictionary] = []
	for index in range(_creator_asset_stream_records.size() - 1, -1, -1):
		var record: Dictionary = _creator_asset_stream_records[index]
		var node := record.get("node") as Node3D
		if not is_instance_valid(node):
			_creator_asset_loaded_bytes = max(0, _creator_asset_loaded_bytes - int(record.get("loaded_bytes", 0)))
			_creator_asset_stream_records.remove_at(index)
			continue
		var distance := _creator_asset_distance(record)
		if str(record.get("state", "")) == "loaded" and distance > 360.0:
			_creator_unload_streamed_glb(record)
		elif str(record.get("state", "")) == "idle" and distance <= 260.0:
			candidates.append(record)
		elif str(record.get("state", "")) == "failed" and distance <= 260.0 and int(record.get("retry_count", 0)) < 3 and Time.get_ticks_msec() >= int(record.get("retry_at", 0)):
			candidates.append(record)
	candidates.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return _creator_asset_distance(a) < _creator_asset_distance(b))
	for record in candidates:
		if str(record.get("state", "")) in ["idle", "failed"]:
			record["state"] = "queued"
			_creator_asset_stream_queue.append(record)
	_creator_process_asset_stream_queue()


func _creator_process_asset_stream_queue() -> void:
	if _creator_asset_stream_busy:
		return
	_creator_asset_stream_busy = true
	while not _creator_asset_stream_queue.is_empty():
		var record: Dictionary = _creator_asset_stream_queue.pop_front()
		var node := record.get("node") as StaticBody3D
		if not is_instance_valid(node) or _creator_asset_distance(record) > 260.0:
			record["state"] = "idle"
			continue
		var estimated_bytes := int(record.get("size", 0)) * 3
		if estimated_bytes <= 0:
			estimated_bytes = 128 * 1024 * 1024
		if estimated_bytes > _creator_asset_memory_budget_bytes or _creator_asset_loaded_bytes + estimated_bytes > _creator_asset_memory_budget_bytes:
			record["state"] = "idle"
			continue
		record["state"] = "loading"
		var raw_bytes := await _creator_load_stored_glb(str(record.get("asset_id", "")), node)
		if raw_bytes > 0:
			var decoded_bytes := raw_bytes * 3
			if _creator_asset_loaded_bytes + decoded_bytes <= _creator_asset_memory_budget_bytes:
				record["loaded_bytes"] = decoded_bytes
				record["state"] = "loaded"
				_creator_asset_loaded_bytes += decoded_bytes
			else:
				_creator_unload_streamed_glb(record)
		else:
			record["retry_count"] = int(record.get("retry_count", 0)) + 1
			record["retry_at"] = Time.get_ticks_msec() + 5000 * int(record["retry_count"])
			record["state"] = "failed"
			push_warning("Stored game asset %s failed to stream; retry %s of 3." % [str(record.get("asset_id", "")), int(record["retry_count"])])
	_creator_asset_stream_busy = false


func _creator_unload_streamed_glb(record: Dictionary) -> void:
	var node := record.get("node") as Node3D
	if is_instance_valid(node):
		for child in node.get_children():
			if child.name == "ImportedModel_Visual":
				child.queue_free()
	_creator_asset_loaded_bytes = max(0, _creator_asset_loaded_bytes - int(record.get("loaded_bytes", 0)))
	record["loaded_bytes"] = 0
	record["state"] = "idle"


func _creator_is_safe_asset_id(asset_id: String) -> bool:
	if asset_id.is_empty() or asset_id.length() > 128:
		return false
	for index in range(asset_id.length()):
		var code := asset_id.unicode_at(index)
		if not ((code >= 48 and code <= 57) or (code >= 65 and code <= 90) or (code >= 97 and code <= 122) or code == 45 or code == 95):
			return false
	return true


func _creator_load_stored_glb(asset_id: String, anchored: StaticBody3D) -> int:
	# Asset IDs are interpolated into a JavaScript URL expression below. Accept only
	# the same URL-safe alphabet used by the IndexedDB service-worker route.
	if not _creator_is_safe_asset_id(asset_id) or not is_instance_valid(anchored):
		return 0
	var asset_url = JavaScriptBridge.eval("new URL(location.pathname.slice(0, location.pathname.indexOf('/game/')) + '/__gore_asset/" + asset_id + "', location.origin).href", true)
	if typeof(asset_url) != TYPE_STRING:
		return 0
	var folder := "user://creator_assets"
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(folder))
	var local_path := folder + "/" + asset_id + ".glb"
	var request := HTTPRequest.new()
	request.timeout = 600.0
	request.download_file = local_path
	add_child(request)
	var request_error := request.request(asset_url)
	if request_error != OK:
		request.queue_free()
		push_warning("Stored GLB download could not start: %s" % error_string(request_error))
		return 0
	var result = await request.request_completed
	request.queue_free()
	if not is_instance_valid(anchored) or result.size() < 4 or int(result[1]) != 200:
		DirAccess.remove_absolute(ProjectSettings.globalize_path(local_path))
		push_warning("Stored GLB asset could not be downloaded to local storage.")
		return 0
	var source_file := FileAccess.open(local_path, FileAccess.READ)
	var raw_bytes := int(source_file.get_length()) if source_file != null else 0
	if source_file != null:
		source_file.close()
	if raw_bytes <= 0:
		DirAccess.remove_absolute(ProjectSettings.globalize_path(local_path))
		return 0
	var document := GLTFDocument.new()
	var state := GLTFState.new()
	var parse_error := document.append_from_file(local_path, state)
	if parse_error != OK:
		push_warning("Stored GLB import failed: %s" % error_string(parse_error))
		DirAccess.remove_absolute(ProjectSettings.globalize_path(local_path))
		return 0
	var imported := document.generate_scene(state) as Node3D
	if imported == null:
		DirAccess.remove_absolute(ProjectSettings.globalize_path(local_path))
		return 0
	imported.name = "ImportedModel_Visual"
	anchored.add_child(imported)
	# Build collision from original mesh transforms before the render meshes are merged.
	# The optimizer queues source meshes for deletion, so collision generation must run first.
	_creator_add_glb_collisions(imported)
	_creator_optimize_static_glb(imported)
	DirAccess.remove_absolute(ProjectSettings.globalize_path(local_path))
	return raw_bytes


func _creator_optimize_static_glb(root: Node3D) -> void:
	# Never merge animated, skinned, transparent, shader-driven, or LOD-ranged parts.
	# Eligible opaque static meshes are merged per exact material/primitive/shadow group.
	if not root.find_children("*", "AnimationPlayer", true, false).is_empty():
		return
	if not root.find_children("*", "AnimationTree", true, false).is_empty():
		return
	if not root.find_children("*", "Skeleton3D", true, false).is_empty():
		return
	var instances: Array[MeshInstance3D] = []
	_creator_collect_mesh_instances(root, instances)
	if instances.size() < 2:
		return
	var tools: Dictionary = {}
	var settings: Dictionary = {}
	var eligible_instances: Array[MeshInstance3D] = []
	var merged_parts := 0
	var root_inverse := root.global_transform.affine_inverse()
	for instance in instances:
		if not is_instance_valid(instance) or instance.mesh == null or not instance.visible:
			continue
		if not instance.skeleton.is_empty() or instance.get_blend_shape_count() > 0:
			continue
		if instance.material_overlay != null or instance.visibility_range_begin > 0.0 or instance.visibility_range_end > 0.0:
			continue
		var eligible := true
		for surface in range(instance.mesh.get_surface_count()):
			var surface_material := instance.get_active_material(surface)
			if surface_material != null and (not surface_material is BaseMaterial3D or surface_material.transparency != BaseMaterial3D.TRANSPARENCY_DISABLED):
				eligible = false
				break
		if not eligible:
			continue
		for surface in range(instance.mesh.get_surface_count()):
			var material := instance.get_active_material(surface)
			var primitive: int = int(instance.mesh.surface_get_primitive_type(surface))
			var shadow := int(instance.cast_shadow)
			var layer_mask := int(instance.layers)
			var material_id := material.get_instance_id() if material != null else 0
			var key := "%s:%s:%s:%s" % [material_id, primitive, shadow, layer_mask]
			if not tools.has(key):
				var surface_tool := SurfaceTool.new()
				surface_tool.begin(primitive)
				surface_tool.set_material(material)
				tools[key] = surface_tool
				settings[key] = {"shadow": shadow, "layers": layer_mask}
			var relative_transform := root_inverse * instance.global_transform
			tools[key].append_from(instance.mesh, surface, relative_transform)
			merged_parts += 1
		eligible_instances.append(instance)
	if tools.is_empty():
		return
	var combined_count := 0
	for key in tools:
		var combined_mesh: ArrayMesh = tools[key].commit() as ArrayMesh
		if combined_mesh == null or combined_mesh.get_surface_count() == 0:
			continue
		var combined := MeshInstance3D.new()
		combined.name = "Optimized_Static_Mesh_" + str(combined_count + 1)
		combined.mesh = combined_mesh
		combined.cast_shadow = int(settings[key].shadow)
		combined.layers = int(settings[key].layers)
		root.add_child(combined)
		combined_count += 1
	if combined_count > 0:
		for instance in eligible_instances:
			if is_instance_valid(instance) and instance.get_parent() != null:
				instance.queue_free()
		print("[Creator] Static GLB optimization: ", merged_parts, " surfaces -> ", combined_count, " material-preserving batches.")

func _creator_collect_mesh_instances(node: Node, output: Array[MeshInstance3D]) -> void:
	for child in node.get_children():
		if child is MeshInstance3D:
			output.append(child)
		_creator_collect_mesh_instances(child, output)


func _creator_add_glb_collisions(root: Node3D) -> void:
	# Preserve each imported mesh's local transform while giving static architecture
	# a matching trimesh collider. This fixes imported floors/walls being walk-through.
	var instances: Array[MeshInstance3D] = []
	_creator_collect_mesh_instances(root, instances)
	for instance in instances:
		if not is_instance_valid(instance) or instance.is_queued_for_deletion() or instance.mesh == null or instance.mesh.get_surface_count() == 0:
			continue
		var shape := instance.mesh.create_trimesh_shape()
		if shape == null:
			continue
		var parent := instance.get_parent()
		if parent == null:
			continue
		var body := StaticBody3D.new()
		body.name = instance.name + "_Collision"
		body.transform = instance.transform
		body.collision_layer = 1
		body.collision_mask = 1
		var collider := CollisionShape3D.new()
		collider.shape = shape
		body.add_child(collider)
		parent.add_child(body)

func _creator_build_terrain(data: Variant, node_name: String) -> Node3D:
	# Terrain is a real static physics surface, not a render-only mesh.
	var root := StaticBody3D.new()
	root.name = node_name
	if typeof(data) != TYPE_DICTIONARY:
		return root
	var segments := clampi(int(data.get("segments", 64)), 16, 256)
	var width := clampf(float(data.get("width", 128.0)), 16.0, 1024.0)
	var depth := clampf(float(data.get("depth", 128.0)), 16.0, 1024.0)
	var heights = data.get("heights", [])
	if typeof(heights) != TYPE_ARRAY or heights.size() != (segments + 1) * (segments + 1):
		return root
	var st := SurfaceTool.new()
	var collision_faces := PackedVector3Array()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for z in range(segments):
		for x in range(segments):
			var i00 := z * (segments + 1) + x
			var i10 := i00 + 1
			var i01 := i00 + segments + 1
			var i11 := i01 + 1
			var p00 := Vector3(-width * 0.5 + width * float(x) / segments, float(heights[i00]), -depth * 0.5 + depth * float(z) / segments)
			var p10 := Vector3(-width * 0.5 + width * float(x + 1) / segments, float(heights[i10]), -depth * 0.5 + depth * float(z) / segments)
			var p01 := Vector3(-width * 0.5 + width * float(x) / segments, float(heights[i01]), -depth * 0.5 + depth * float(z + 1) / segments)
			var p11 := Vector3(-width * 0.5 + width * float(x + 1) / segments, float(heights[i11]), -depth * 0.5 + depth * float(z + 1) / segments)
			for point in [p00, p01, p10, p10, p01, p11]:
				st.add_vertex(point)
				collision_faces.append(point)
	st.generate_normals()
	var visual := MeshInstance3D.new()
	visual.mesh = st.commit()
	var material := StandardMaterial3D.new()
	material.albedo_color = Color(0.22, 0.34, 0.16)
	material.roughness = 0.95
	visual.material_override = material
	root.add_child(visual)
	var collider := CollisionShape3D.new()
	var terrain_shape := ConcavePolygonShape3D.new()
	terrain_shape.set_faces(collision_faces)
	collider.shape = terrain_shape
	root.add_child(collider)
	return root


func _creator_build_foliage(data: Variant, node_name: String) -> Node3D:
	var root := Node3D.new()
	root.name = node_name
	if typeof(data) != TYPE_DICTIONARY:
		return root
	var instances = data.get("instances", [])
	if typeof(instances) != TYPE_ARRAY or instances.is_empty() or instances.size() > 12000:
		return root
	var kind := str(data.get("type", "grass"))
	var mesh: Mesh
	var material := StandardMaterial3D.new()
	match kind:
		"tree":
			var tree := SphereMesh.new()
			tree.radius = 0.8
			tree.height = 1.8
			mesh = tree
			material.albedo_color = Color(0.12, 0.29, 0.10)
		"rock":
			mesh = SphereMesh.new()
			material.albedo_color = Color(0.34, 0.36, 0.32)
		_:
			var blade := BoxMesh.new()
			blade.size = Vector3(0.08, 0.8, 0.08)
			mesh = blade
			material.albedo_color = Color(0.20, 0.39, 0.10)
	var multi := MultiMesh.new()
	multi.transform_format = MultiMesh.TRANSFORM_3D
	multi.mesh = mesh
	multi.instance_count = instances.size()
	for index in range(instances.size()):
		var point = instances[index]
		if typeof(point) != TYPE_DICTIONARY:
			continue
		var pos = point.get("position", [0.0, 0.0, 0.0])
		if typeof(pos) != TYPE_ARRAY or pos.size() != 3:
			continue
		var scale_value := clampf(float(point.get("scale", 1.0)), 0.05, 20.0)
		var rotation_value := float(point.get("rotation", 0.0))
		var basis := Basis(Vector3.UP, rotation_value).scaled(Vector3.ONE * scale_value)
		if kind == "grass":
			basis = basis.scaled(Vector3(1.0, 1.0 + scale_value, 1.0))
		multi.set_instance_transform(index, Transform3D(basis, Vector3(float(pos[0]), float(pos[1]), float(pos[2]))))
	var visual := MultiMeshInstance3D.new()
	visual.multimesh = multi
	visual.material_override = material
	root.add_child(visual)
	return root


func _creator_import_glb(data_url: String, node_name: String) -> Node3D:
	const PREFIX := "data:model/gltf-binary;base64,"
	if not data_url.begins_with(PREFIX):
		return null
	var bytes := Marshalls.base64_to_raw(data_url.trim_prefix(PREFIX))
	if bytes.is_empty():
		return null
	var document := GLTFDocument.new()
	var state := GLTFState.new()
	var error := document.append_from_buffer(bytes, "", state)
	if error != OK:
		push_warning("Creator Studio GLB import failed: %s" % error_string(error))
		return null
	var imported := document.generate_scene(state) as Node3D
	if imported == null:
		return null
	# Imported GLBs are anchored as one static assembly. The visual scene remains
	# an untouched child, so its mesh/material hierarchy and local appearance do not change.
	var anchored := StaticBody3D.new()
	anchored.name = node_name.validate_node_name() + "_Anchored"
	anchored.collision_layer = 1
	anchored.collision_mask = 1
	anchored.add_child(imported)
	imported.name = node_name.validate_node_name() + "_Visual"
	# Build collision from original mesh transforms before the render meshes are merged.
	# The optimizer queues source meshes for deletion, so collision generation must run first.
	_creator_add_glb_collisions(imported)
	_creator_optimize_static_glb(imported)
	return anchored


# Execute a compiled mobile Blueprint flow when the playable world starts.
func apply_creator_blueprints() -> void:
	if not OS.has_feature("web"):
		return
	var storage := JavaScriptBridge.get_interface("localStorage")
	if storage == null:
		return
	var raw = storage.getItem("gore_island_blueprint_program_v1")
	if typeof(raw) != TYPE_STRING or raw.is_empty():
		return
	var program = JSON.parse_string(raw)
	if typeof(program) != TYPE_DICTIONARY or program.get("format") != "GoreIslandBlueprintProgram" or int(program.get("version", 0)) != 1:
		return
	var steps = program.get("steps", [])
	if typeof(steps) != TYPE_ARRAY or steps.size() > 100:
		return
	var variables: Dictionary = {}
	for step in steps:
		if typeof(step) != TYPE_DICTIONARY:
			continue
		var data = step.get("data", {})
		if typeof(data) != TYPE_DICTIONARY:
			data = {}
		match str(step.get("type", "")):
			"set_variable":
				var variable_key := str(data.get("key", "score"))
				var variable_value: Variant = data.get("value", "1")
				match str(data.get("valueType", "number")):
					"number": variables[variable_key] = float(variable_value)
					"boolean": variables[variable_key] = str(variable_value).to_lower() in ["true", "1", "yes"]
					_: variables[variable_key] = str(variable_value)
			"increment_variable":
				var increment_key := str(data.get("key", "score"))
				variables[increment_key] = float(variables.get(increment_key, 0.0)) + float(data.get("amount", 1.0))
			"print_variable":
				var output_key := str(data.get("key", "score"))
				print("[Creator Blueprint] ", output_key, " = ", str(variables.get(output_key, "<unset>")))
			"print":
				print("[Creator Blueprint] ", str(data.get("message", "")))
			"wait":
				var seconds := clampf(float(data.get("seconds", 1.0)), 0.0, 30.0)
				if seconds > 0.0:
					await get_tree().create_timer(seconds).timeout
			"spawn_box":
				_creator_blueprint_spawn("box", data.get("position", [0.0, 1.0, 0.0]))
			"spawn_sphere":
				_creator_blueprint_spawn("sphere", data.get("position", [0.0, 1.0, 0.0]))


func _creator_blueprint_spawn(kind: String, position_data: Variant) -> void:
	if typeof(position_data) != TYPE_ARRAY or position_data.size() != 3:
		return
	var root := world_root.get_node_or_null("CreatorStudioObjects") as Node3D
	if root == null:
		root = Node3D.new()
		root.name = "CreatorStudioObjects"
		root.scale = Vector3.ONE / WORLD_SCALE
		world_root.add_child(root)
	var visual := MeshInstance3D.new()
	visual.mesh = BoxMesh.new() if kind == "box" else SphereMesh.new()
	var material := StandardMaterial3D.new()
	material.albedo_color = Color(0.48, 0.78, 0.42)
	visual.material_override = material
	visual.position = Vector3(float(position_data[0]), float(position_data[1]), float(position_data[2]))
	root.add_child(visual)
