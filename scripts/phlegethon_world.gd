extends Node3D

# Active Godot world generator for Apotheosis of the Phlegethon.
# Legacy filename retained only to preserve the existing project resource path.

const WORLD_SURFACE_SHADER = preload("res://shaders/world_surface.gdshader")
const FOLIAGE_SHADER = preload("res://shaders/foliage_detail.gdshader")
const WATER_SHADER = preload("res://shaders/water_surface.gdshader")
const WORLD_SCALE := 3.0
const KINGDOM_SPAWN := Vector3(0.0, 0.0, 8.0)
const ACTIVE_FLOOR_ID := "kingdom"
var active_floor_id := ACTIVE_FLOOR_ID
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
var _creator_masonry_material_cache: Dictionary = {}
var _creator_standard_material_cache: Dictionary = {}
var _creator_flame_mesh_cache: ArrayMesh
var _creator_shared_primitive_mesh_cache: Dictionary = {}
var _creator_shared_collision_shape_cache: Dictionary = {}

func _apply_phone_performance_profile() -> void:
	if not OS.has_feature("web"):
		return
	var storage := JavaScriptBridge.get_interface("localStorage")
	if storage == null:
		return
	var raw = storage.getItem("apotheosis_device_profile_v1")
	if typeof(raw) != TYPE_STRING or raw.is_empty():
		return
	var profile = JSON.parse_string(raw)
	if typeof(profile) != TYPE_DICTIONARY:
		return
	var ram_gb := float(profile.get("ramGB", 4.0))
	var working_set_bytes: int = int(profile.get("memoryWorkingSetBytes", 768 * 1024 * 1024))
	# Keep streamed GLB decode, imported meshes and textures inside a fraction of
	# the phone's active working set; the full offline asset library stays on disk.
	_creator_asset_memory_budget_bytes = clampi(int(working_set_bytes * 0.35), 128 * 1024 * 1024, 768 * 1024 * 1024)
	# Keep the display output native while scaling the 3D render workload for phone RAM.
	get_viewport().scaling_3d_scale = 0.80 if ram_gb <= 4.0 else (0.90 if ram_gb <= 6.0 else 1.0)
	get_viewport().msaa_3d = Viewport.MSAA_DISABLED
	print("[DeviceProfile] RAM=", ram_gb, " GB · 3D render scale=", get_viewport().scaling_3d_scale)


func _process(_delta: float) -> void:
	# Floor One is an invariant for this build, not a startup preference. Reject
	# delayed floor mutations and remove any Hell starter subtree if one appears.
	if active_floor_id != ACTIVE_FLOOR_ID:
		push_error("[WorldStreaming] Rejected runtime floor mutation: %s" % active_floor_id)
		active_floor_id = ACTIVE_FLOOR_ID
	if is_instance_valid(world_root):
		var forbidden := world_root.get_node_or_null("PhlegethonStarterGeometry")
		if forbidden != null:
			push_error("[WorldStreaming] Removed forbidden Hell geometry from Floor One.")
			forbidden.queue_free()
		var lava_light := world_root.get_node_or_null("LavaBounceLight")
		if lava_light != null:
			lava_light.queue_free()


func _ready() -> void:
	# Godot Web can retain a valid WebGL context while its scene render loop is paused.
	# Re-enable the RenderingServer loop before building the world or activating cameras.
	RenderingServer.render_loop_enabled = true
	print("[GodotRenderProbe] RENDER_LOOP_ENABLED=", RenderingServer.render_loop_enabled)
	_set_runtime_stage("starting")
	var root_viewport := get_viewport()
	root_viewport.transparent_bg = false
	root_viewport.msaa_3d = Viewport.MSAA_DISABLED
	_apply_phone_performance_profile()
	# Story gate: Floor Two is not reachable in this build. The player must remain
	# in Floor One until the Witch's curse cutscene is implemented and explicitly
	# unlocks the Hell transition. Ignore stale URLs, saved state and legacy links.
	active_floor_id = ACTIVE_FLOOR_ID
	if OS.has_feature("web"):
		JavaScriptBridge.eval("document.documentElement.dataset.godotActiveFloor = 'kingdom'; document.documentElement.dataset.godotOtherFloorLoaded = 'false'; document.documentElement.dataset.godotFloorGate = 'witch-curse-locked';", true)
	print("[WorldStreaming] active_floor=", active_floor_id, " other_floor_loaded=false")
	# Clean Souls-type prologue: no legacy archipelago, city, farm, marsh, wreck or mobs.
	world_root = Node3D.new()
	world_root.name = "KingdomWorldRoot"
	world_root.scale = Vector3.ONE * WORLD_SCALE
	add_child(world_root)
	var player := CharacterBody3D.new()
	player.name = "Player"
	player.set_script(load("res://scripts/player.gd"))
	player.position = KINGDOM_SPAWN + Vector3.UP * 2.0
	add_child(player)
	player.set_physics_process(false)
	if player.camera:
		player.camera.current = true
		player.camera.make_current()
		player.camera.cull_mask = 0xFFFFFFFF
		player.camera.force_update_transform()
		player.camera_pivot.rotation.x = deg_to_rad(6.0)
		# No debug geometry is attached to the gameplay camera. The world itself
		# must provide the visible frame; a camera-facing probe hid the castle view.
		print("[GodotRenderProbe] camera_current=", player.camera.current, " viewport_camera=", root_viewport.get_camera_3d() == player.camera)
	_create_startup_ground(player.global_position)
	await get_tree().process_frame
	_set_runtime_stage("environment_ready")
	_kingdom_environment_setup()
	await get_tree().process_frame
	_build_kingdom_fallback()
	if OS.has_feature("web"):
		var floor_geometry := "PhlegethonStarterGeometry" if active_floor_id == "hell" else "KingdomStarterGeometry"
		JavaScriptBridge.eval("document.documentElement.dataset.godotFloorGeometry = " + JSON.stringify(floor_geometry) + ";", true)
	_activate_runtime_camera(player)
	# The readiness signal must represent the completed Kingdom scene, not the
	# earlier placeholder frame containing only the temporary startup ground.
	if not RenderingServer.frame_pre_draw.is_connected(_on_first_frame_pre_draw):
		RenderingServer.frame_pre_draw.connect(_on_first_frame_pre_draw)
	if not RenderingServer.frame_post_draw.is_connected(_on_first_frame_post_draw):
		RenderingServer.frame_post_draw.connect(_on_first_frame_post_draw, CONNECT_ONE_SHOT)
	_set_runtime_stage("kingdom_floor_ready")
	var startup_ground := get_node_or_null("FirstPersonStartupGround")
	if startup_ground != null:
		startup_ground.queue_free()
	if player.camera_pivot:
		player.camera_pivot.rotation.x = deg_to_rad(6.0)
	await get_tree().process_frame
	player.set_physics_process(true)
	call_deferred("_finish_runtime_hydration", player)
	_set_runtime_stage("core_world_ready")
	# Browser readiness is published only by _on_first_frame_post_draw after
	# the actual Kingdom frame has reached the renderer. Never release the
	# browser smoke test or story gate on a pre-render scene-tree state.
	print("[GodotRenderProbe] CORE_WORLD_READY camera_current=", player.camera.current, " viewport_camera=", get_viewport().get_camera_3d() == player.camera, " viewport_size=", get_viewport().get_visible_rect().size)
	print("[GodotRenderProbe] WORLD_CAMERA position=", player.camera.global_position, " forward=", -player.camera.global_transform.basis.z, " player=", player.global_position, " world_scale=", world_root.scale)
	print("[GodotRuntime] WORLD_READY")


func _kingdom_environment_setup() -> void:
	# Daylight diagnostic exterior: open roof/wall gaps show a bright sky, and
	# directional shadows make any remaining leaks readable from inside the hall.
	var env := WorldEnvironment.new()
	var e := Environment.new()
	e.background_mode = Environment.BG_SKY
	e.sky = Sky.new()
	var daylight_sky := ProceduralSkyMaterial.new()
	daylight_sky.sky_top_color = Color(0.20, 0.42, 0.68)
	daylight_sky.sky_horizon_color = Color(0.72, 0.80, 0.86)
	daylight_sky.ground_bottom_color = Color(0.16, 0.19, 0.22)
	daylight_sky.ground_horizon_color = Color(0.55, 0.61, 0.65)
	daylight_sky.energy_multiplier = 1.0
	e.sky.sky_material = daylight_sky
	e.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	e.ambient_light_energy = 0.9
	e.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	e.glow_enabled = true
	e.glow_intensity = 0.22
	e.glow_bloom = 0.05
	e.ssao_enabled = false
	env.environment = e
	world_root.add_child(env)
	var key_light := DirectionalLight3D.new()
	key_light.rotation_degrees = Vector3(-48.0, -28.0, 0.0)
	key_light.light_color = Color(1.0, 0.91, 0.78)
	key_light.light_energy = 1.65
	key_light.shadow_enabled = true
	key_light.directional_shadow_max_distance = 60.0
	world_root.add_child(key_light)
	var window_fill := OmniLight3D.new()
	window_fill.position = Vector3(0.0, 18.0, -4.0)
	window_fill.light_color = Color(0.68, 0.78, 1.0)
	window_fill.light_energy = 2.1
	window_fill.omni_range = 58.0
	window_fill.shadow_enabled = false
	world_root.add_child(window_fill)


func _build_kingdom_fallback() -> void:
	# Complete playable throne-room fallback. The room exists even when browser
	# storage is unavailable; a valid Creator scene replaces it atomically later.
	var room := Node3D.new()
	room.name = "KingdomStarterGeometry"
	# The world root is scaled for the Hell prologue. Counter-scale Kingdom to
	# keep its fallback coordinates identical to the Creator-authored room.
	room.scale = Vector3.ONE / WORLD_SCALE
	world_root.add_child(room)
	var stone := _creator_get_masonry_material(Color(0.34, 0.32, 0.31), 0.9, 0.04)
	var pale_stone := _creator_get_masonry_material(Color(0.52, 0.48, 0.43), 0.86, 0.06)
	var floor_stone := _creator_get_masonry_material(Color(0.38, 0.35, 0.32), 0.94, 0.02)
	var gold := _creator_get_standard_material(Color(0.68, 0.46, 0.17), 0.34, 0.76, 0.0)
	var crimson := _creator_get_standard_material(Color(0.25, 0.025, 0.045), 0.88, 0.0, 0.0)
	var royal_purple := _creator_get_standard_material(Color(0.20, 0.075, 0.38), 0.88, 0.0, 0.0)
	var wood := _creator_get_standard_material(Color(0.19, 0.105, 0.065), 0.72, 0.05, 0.0)
	var iron := _creator_get_standard_material(Color(0.075, 0.08, 0.09), 0.4, 0.78, 0.0)
	var glow := _creator_get_standard_material(Color(1.0, 0.22, 0.035), 0.3, 0.0, 1.25)
	var add_box := func(parent: Node3D, node_name: String, pos: Vector3, size: Vector3, material: Material, solid: bool = false) -> void:
		var holder: Node3D = StaticBody3D.new() if solid else Node3D.new()
		holder.name = node_name
		holder.position = pos
		parent.add_child(holder)
		var visual := MeshInstance3D.new()
		var shape_mesh := _creator_cached_box_mesh(size)
		visual.mesh = shape_mesh
		visual.material_override = material
		holder.add_child(visual)
		if solid:
			var collider := CollisionShape3D.new()
			collider.shape = _creator_cached_box_shape(size)
			holder.add_child(collider)
	# Foundation, inset limestone tile grid, and a walkable collision surface.
	add_box.call(room, "Kingdom foundation", Vector3(0.0, -0.65, 9.5), Vector3(40.0, 1.0, 72.0), stone, true)
	for x in range(-18, 19, 4):
		for z in range(-24, 45, 4):
			add_box.call(room, "Cut limestone floor tile", Vector3(float(x), -0.08, float(z)), Vector3(3.9, 0.18, 3.9), floor_stone)
	# Individual ashlar wall blocks, heavy plinths and upper carved courses.
	for x in range(-18, 19, 6):
		add_box.call(room, "North ashlar wall block", Vector3(float(x), 4.0, -25.0), Vector3(5.8, 8.0, 1.25), stone, true)
		# Keep the central south bay clear so the entrance is a real opening.
		add_box.call(room, "North upper wall infill", Vector3(float(x), 10.6, -25.0), Vector3(5.8, 5.2, 1.25), stone, true)
		if abs(x) >= 6:
			add_box.call(room, "South ashlar wall block", Vector3(float(x), 4.0, 43.0), Vector3(5.8, 8.0, 1.25), stone, true)
			add_box.call(room, "South upper wall infill", Vector3(float(x), 10.6, 43.0), Vector3(5.8, 5.2, 1.25), stone, true)
	for z in range(-24, 43, 6):
		for x_side in [-17.0, 17.0]:
			add_box.call(room, "Ashlar side wall block", Vector3(x_side, 4.0, float(z)), Vector3(1.25, 8.0, 5.8), stone, true)
			add_box.call(room, "Upper side wall infill", Vector3(x_side, 10.6, float(z)), Vector3(1.25, 5.2, 5.8), stone, true)
	for y in [0.7, 8.2, 11.8]:
		for side in [-1.0, 1.0]:
			add_box.call(room, "Carved wall string course", Vector3(0.0, y, (-24.15 if side < 0.0 else 42.15)), Vector3(37.0, 0.34, 0.7), pale_stone)
			add_box.call(room, "Carved side string course", Vector3(side * 16.4, y, 9.5), Vector3(0.7, 0.34, 69.0), pale_stone)
	# Vaulted ceiling ribs and dark inset vault.
	for x in [-16.0, -8.0, 0.0, 8.0, 16.0]:
		add_box.call(room, "Vaulted ceiling rib", Vector3(x, 12.7, 9.5), Vector3(0.55, 0.55, 69.0), pale_stone)
	add_box.call(room, "Vault ceiling", Vector3(0.0, 13.3, 9.5), Vector3(42.0, 0.65, 68.0), stone)
	# Entrance portal, oak double doors, iron straps and brass handles.
	for x in [-5.2, 5.2]:
		add_box.call(room, "Great doorway pier", Vector3(x, 5.0, 42.1), Vector3(2.2, 10.0, 2.1), pale_stone, true)
	add_box.call(room, "Portal crown", Vector3(0.0, 11.1, 42.1), Vector3(10.8, 1.35, 2.1), pale_stone)
	# Filled half-oval masonry infill, matching the Creator's wall-flush doorway panel.
	var doorway_arch := MeshInstance3D.new()
	doorway_arch.name = "Half-oval doorway masonry arch"
	doorway_arch.mesh = _creator_arch_mesh()
	doorway_arch.material_override = stone
	doorway_arch.position = Vector3(0.0, 9.9625, 42.1)
	doorway_arch.scale = Vector3(8.4, 0.925, 2.1)
	room.add_child(doorway_arch)
	_creator_report_doorway_arch(doorway_arch, doorway_arch)
	add_box.call(room, "Oak double door", Vector3(0.0, 4.8, 42.75), Vector3(8.4, 9.4, 0.42), wood)
	for x in [-3.1, -1.55, 1.55, 3.1]:
		add_box.call(room, "Raised oak door panel", Vector3(x, 4.8, 42.48), Vector3(1.2, 7.8, 0.16), wood)
		add_box.call(room, "Forged door strap", Vector3(x, 4.8, 42.35), Vector3(0.16, 8.0, 0.12), iron)
	for x in [-0.8, 0.8]:
		add_box.call(room, "Gold door handle", Vector3(x, 5.2, 42.1), Vector3(0.22, 0.9, 0.18), gold)
	# Long royal carpet, gold edge binding and a raised five-step throne dais.
	add_box.call(room, "Royal crimson runner", Vector3(0.0, 0.13, 11.0), Vector3(7.2, 0.08, 56.0), crimson)
	for x in [-3.35, 3.35]:
		add_box.call(room, "Carpet gold border", Vector3(x, 0.19, 11.0), Vector3(0.12, 0.06, 56.0), gold)
	for i in range(5):
		var step_z := -8.0 - float(i) * 2.0
		var step_y := 0.4 + float(i) * 0.52
		var step_width := 20.0 - float(i) * 2.2
		add_box.call(room, "Throne dais step", Vector3(0.0, step_y, step_z), Vector3(step_width, 0.75, 2.2), pale_stone, true)
		add_box.call(room, "Dais gold nosing", Vector3(0.0, step_y + 0.39, step_z + 1.02), Vector3(step_width, 0.08, 0.16), gold)
	add_box.call(room, "Throne platform", Vector3(0.0, 2.65, -20.0), Vector3(16.0, 0.8, 9.0), stone, true)
	add_box.call(room, "Throne platform carpet", Vector3(0.0, 3.1, -20.0), Vector3(13.0, 0.08, 7.0), crimson)
	# Carved, gilded throne with velvet seat and tall upholstered back.
	add_box.call(room, "Royal throne seat", Vector3(0.0, 4.1, -21.0), Vector3(5.8, 0.65, 4.0), gold)
	add_box.call(room, "Throne velvet cushion", Vector3(0.0, 4.52, -21.0), Vector3(4.9, 0.38, 3.2), crimson)
	add_box.call(room, "Throne high carved back", Vector3(0.0, 7.1, -22.5), Vector3(5.8, 6.1, 0.75), gold)
	add_box.call(room, "Throne crimson velvet backrest", Vector3(0.0, 7.15, -22.05), Vector3(4.55, 5.05, 0.18), crimson)
	add_box.call(room, "Throne crown crest", Vector3(0.0, 10.4, -22.5), Vector3(3.3, 0.8, 0.8), gold)
	for x in [-2.9, 2.9]:
		add_box.call(room, "Throne carved arm", Vector3(x, 4.95, -21.0), Vector3(0.65, 1.3, 3.8), gold)
		add_box.call(room, "Royal heraldic banner", Vector3(x * 4.8, 8.0, -23.4), Vector3(2.2, 6.0, 0.18), royal_purple)
	# Fluted columns, capitals and bases frame the throne.
	for x in [-13.0, 13.0]:
		for z in [-17.0, -8.0, 1.0, 10.0, 19.0, 28.0, 37.0]:
			var column := StaticBody3D.new()
			column.name = "Fluted royal pillar"
			column.position = Vector3(x, 5.0, z)
			room.add_child(column)
			for part in [{"y": -4.0, "r": 0.78, "h": 0.8, "mat": stone}, {"y": 0.0, "r": 0.72, "h": 7.2, "mat": stone}, {"y": 4.0, "r": 0.78, "h": 0.8, "mat": pale_stone}]:
				var shaft := MeshInstance3D.new()
				shaft.mesh = _creator_cached_cylinder_mesh(float(part.r), float(part.r), float(part.h), 16)
				shaft.position.y = float(part.y)
				shaft.material_override = part.mat
				column.add_child(shaft)
			var pillar_collision := CollisionShape3D.new()
			pillar_collision.shape = _creator_cached_cylinder_shape(0.72, 8.0)
			column.add_child(pillar_collision)
	# Gothic side windows, mullions, sconces and suspended chandeliers.
	for side in [-1.0, 1.0]:
		for z in [-14.0, -2.0, 10.0]:
			add_box.call(room, "Gothic window dark reveal", Vector3(side * 16.1, 7.0, z), Vector3(0.42, 7.0, 4.2), iron)
			add_box.call(room, "Gothic window glass", Vector3(side * 15.82, 7.0, z), Vector3(0.12, 5.9, 3.1), _creator_get_standard_material(Color(0.17, 0.23, 0.31), 0.2, 0.28, 0.0))
			for offset in [-1.2, 0.0, 1.2]:
				add_box.call(room, "Window stone mullion", Vector3(side * 15.7, 7.0, z + offset), Vector3(0.18, 6.0, 0.16), pale_stone)
	for side in [-1.0, 1.0]:
		for z in [-20.0, -8.0, 5.0, 18.0]:
			add_box.call(room, "Wall sconce bracket", Vector3(side * 15.5, 5.8, z), Vector3(0.55, 0.18, 0.25), gold)
			var flame := MeshInstance3D.new()
			flame.mesh = _creator_flame_mesh()
			flame.scale = Vector3(0.56, 0.7, 0.56)
			flame.position = Vector3(side * 13.7, 7.0, z)
			flame.material_override = glow
			room.add_child(flame)
	for x in [-8.0, 0.0, 8.0]:
		add_box.call(room, "Chandelier gilded stem", Vector3(x, 11.3, 2.0), Vector3(0.22, 2.2, 0.22), gold)
		for arm in range(6):
			var angle := TAU * float(arm) / 6.0
			var candle := MeshInstance3D.new()
			candle.mesh = _creator_cached_cylinder_mesh(0.08, 0.08, 0.9, 12)
			candle.position = Vector3(x + cos(angle) * 1.35, 11.0, 2.0 + sin(angle) * 1.35)
			candle.material_override = gold
			room.add_child(candle)
			var flame := MeshInstance3D.new()
			flame.mesh = _creator_flame_mesh()
			flame.scale = Vector3(0.24, 0.3, 0.24)
			flame.position = candle.position + Vector3.UP * 0.55
			flame.material_override = glow
			room.add_child(flame)
	print("[KingdomWorld] fallback=full_textured_throne_room pillars=14 hell_floor_loaded=false")


func _build_phlegethon_prologue() -> void:
	# Keep fallback geometry in one replaceable subtree. Once the synchronized Creator
	# prologue arrives, that authored scene replaces this fallback instead of overlapping it.
	var scene_root := world_root
	var geometry_root := Node3D.new()
	geometry_root.name = "PhlegethonStarterGeometry"
	scene_root.add_child(geometry_root)
	world_root = geometry_root
	# Obsidian causeway and broken demon masonry above an endless lava basin.
	var lava := MeshInstance3D.new()
	var lava_mesh := _creator_cached_plane_mesh(Vector2(900.0, 900.0))
	lava.mesh = lava_mesh
	lava.position = Vector3(0.0, -12.0, 0.0)
	var lava_material := StandardMaterial3D.new()
	lava_material.albedo_color = Color(0.42, 0.045, 0.009)
	lava_material.emission_enabled = true
	lava_material.emission = Color(1.0, 0.11, 0.012)
	lava_material.emission_energy_multiplier = 1.7
	lava_material.roughness = 0.34
	lava.material_override = lava_material
	world_root.add_child(lava)
	box(Vector3(0.0, -4.0, 0.0), Vector3(112.0, 8.0, 112.0), Color(0.045, 0.043, 0.052))
	box(Vector3(0.0, 0.18, 0.0), Vector3(74.0, 0.42, 72.0), Color(0.13, 0.11, 0.14))
	# Black-tourmaline-like volcanic spire behind the starting ruins.
	var spire := MeshInstance3D.new()
	spire.mesh = _creator_cached_cylinder_mesh(1.4, 25.0, 92.0, 64)
	spire.position = Vector3(0.0, 44.0, -43.0)
	spire.rotation.z = deg_to_rad(3.5)
	var spire_material := StandardMaterial3D.new()
	spire_material.albedo_color = Color(0.075, 0.064, 0.082)
	spire_material.roughness = 0.94
	spire_material.metallic = 0.12
	spire.material_override = spire_material
	world_root.add_child(spire)
	for i in range(7):
		var angle := TAU * float(i) / 7.0
		var pillar := MeshInstance3D.new()
		var pillar_height := 8.0 + float(i % 3) * 2.4
		pillar.mesh = _creator_cached_cylinder_mesh(0.65, 1.35, pillar_height, 64)
		pillar.position = Vector3(cos(angle) * 30.0, pillar_height * 0.5, sin(angle) * 27.0)
		pillar.rotation.z = sin(angle) * 0.08
		pillar.material_override = spire_material
		world_root.add_child(pillar)
		if i % 2 == 0:
			box(Vector3(cos(angle) * 30.0, 6.0, sin(angle) * 27.0), Vector3(8.0, 1.1, 1.4), Color(0.12, 0.095, 0.12))
	box(Vector3(-20.0, 3.0, -15.0), Vector3(2.2, 6.0, 18.0), Color(0.10, 0.075, 0.10))
	box(Vector3(-11.0, 5.8, -15.0), Vector3(18.0, 1.8, 2.2), Color(0.045, 0.038, 0.048))
	box(Vector3(19.0, 2.0, -10.0), Vector3(2.0, 4.0, 15.0), Color(0.045, 0.038, 0.048))
	for i in range(12):
		var angle := TAU * float(i) / 12.0
		var tooth := MeshInstance3D.new()
		var tooth_bottom_radius := 2.1 + float(i % 3) * 0.45
		var tooth_height := 5.0 + float(i % 4) * 2.0
		tooth.mesh = _creator_cached_cylinder_mesh(0.05, tooth_bottom_radius, tooth_height, 64)
		tooth.position = Vector3(cos(angle) * 48.0, tooth_height * 0.5 - 1.0, sin(angle) * 48.0)
		tooth.material_override = spire_material
		world_root.add_child(tooth)
	for i in range(5):
		box(Vector3(-27.0 + float(i) * 13.0, 0.42, 29.0), Vector3(5.5, 0.08, 0.22), Color(0.65, 0.035, 0.004))
	world_root = scene_root
	print("[ApotheosisFloorTwo] floor=hell starter=ObsidianDemonRuins legacy_island_map=false hostile_npcs=0")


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
	_activate_runtime_camera(player)
	call_deferred("_settle_player_spawn", player)
	call_deferred("_creator_start_asset_streaming", player)
	await apply_creator_blueprints()
	_set_runtime_stage("blueprints_ready")


func _activate_runtime_camera(player: CharacterBody3D) -> void:
	if not is_instance_valid(player) or player.camera == null or not player.camera.is_inside_tree():
		push_error("[GodotRuntime] Cannot activate the Phlegethon gameplay camera.")
		return
	var active_viewport: Viewport = player.camera.get_viewport()
	if active_viewport == null:
		push_error("[GodotRuntime] Gameplay camera has no active viewport.")
		return
	player.camera.cull_mask = 0xFFFFFFFF
	player.camera.near = 0.05
	player.camera.far = 1200.0
	player.camera.current = true
	player.camera.make_current()
	player.camera.force_update_transform()
	print("[GodotRuntime] CAMERA_ACTIVE current=", player.camera.current, " viewport_camera=", active_viewport.get_camera_3d() == player.camera, " viewport=", active_viewport.get_visible_rect().size)


func _on_first_frame_pre_draw() -> void:
	print("[GodotRenderProbe] FIRST_FRAME_PRE_DRAW viewport=", get_viewport().get_visible_rect().size, " render_loop=", RenderingServer.render_loop_enabled)


func _on_first_frame_post_draw() -> void:
	var frame_objects := RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_OBJECTS_IN_FRAME)
	print("[GodotFrameProbe] FIRST_FRAME_POST_DRAW objects_in_frame=", frame_objects, " camera=", get_viewport().get_camera_3d())
	if OS.has_feature("web"):
		JavaScriptBridge.eval("document.documentElement.dataset.godotSceneReady = 'true'; document.documentElement.dataset.godotFirstFrameDrawn = 'true'; document.documentElement.dataset.godotWorldReady = 'true'; document.documentElement.dataset.godotFrameObjects = '" + str(frame_objects) + "';", true)
		var pixel_probe_script := "requestAnimationFrame(() => { const c=document.querySelector('canvas'); const g=c?.getContext('webgl2')||c?.getContext('webgl'); if(!c||!g)return; const p=new Uint8Array(4); g.readPixels(Math.floor(c.width/2),Math.floor(c.height/2),1,1,g.RGBA,g.UNSIGNED_BYTE,p); document.documentElement.dataset.godotPixelCenter=Array.from(p).join(','); document.documentElement.dataset.godotPixelGlError=String(g.getError()); });"
		JavaScriptBridge.eval(pixel_probe_script, true)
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
	var plane := _creator_cached_plane_mesh(Vector2(160.0, 160.0))
	mesh.mesh = plane
	var material := StandardMaterial3D.new()
	material.albedo_color = Color(0.045, 0.043, 0.052)
	material.roughness = 1.0
	material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mesh.material_override = material
	ground.add_child(mesh)
	var collider := CollisionShape3D.new()
	collider.shape = _creator_cached_box_shape(Vector3(160.0, 0.2, 160.0))
	ground.add_child(collider)
	add_child(ground)

func _settle_player_spawn(player: CharacterBody3D) -> void:
	await get_tree().physics_frame
	if not is_instance_valid(player):
		return
	var hit := _raycast_kingdom_walkable_floor(player)
	var used_saved_spawn := false
	if hit.is_empty():
		# A saved waypoint may be stale, on a roof, or over an editor-only test
		# surface. Retry at the canonical Kingdom entry point before creating ground.
		player.global_position = KINGDOM_SPAWN + Vector3.UP * 2.0
		hit = _raycast_kingdom_walkable_floor(player)
	if not hit.is_empty():
		# The player capsule is bottom-anchored: its CollisionShape starts at the
		# CharacterBody origin. Adding capsule height here would float the player
		# 1.9 m above the floor and can place them on top of overhead geometry.
		player.global_position = hit.position + Vector3.UP * 0.08
		used_saved_spawn = player.global_position.distance_to(KINGDOM_SPAWN) > 2.0
	else:
		# Last-resort ground is placed exactly beneath the canonical spawn.
		var fallback := StaticBody3D.new()
		fallback.name = "FirstPersonStarterEmergencyGround"
		fallback.position = Vector3(KINGDOM_SPAWN.x, -0.1, KINGDOM_SPAWN.z)
		var floor_mesh := MeshInstance3D.new()
		var floor_box := _creator_cached_box_mesh(Vector3(80.0, 0.2, 80.0))
		floor_mesh.mesh = floor_box
		var floor_material := StandardMaterial3D.new()
		floor_material.albedo_color = Color(0.045, 0.043, 0.052)
		floor_material.roughness = 1.0
		floor_mesh.material_override = floor_material
		fallback.add_child(floor_mesh)
		var floor_collider := CollisionShape3D.new()
		var floor_shape := BoxShape3D.new()
		floor_shape.size = floor_box.size
		floor_collider.shape = floor_shape
		fallback.add_child(floor_collider)
		add_child(fallback)
		player.global_position = KINGDOM_SPAWN + Vector3.UP * 0.08
	if player.camera:
		player.camera.current = true
		player.camera.make_current()
	player.reset_physics_interpolation()
	print("[FirstPersonDiagnostic] ", JSON.stringify({"camera_current": player.camera != null and player.camera.current, "spawn": [player.global_position.x, player.global_position.y, player.global_position.z], "ground_hit": not hit.is_empty(), "saved_waypoint_used": used_saved_spawn, "floor_only_raycast": true, "capsule_bottom_offset": 0.08, "world_scale": WORLD_SCALE}))


func _raycast_kingdom_walkable_floor(player: CharacterBody3D) -> Dictionary:
	# Creator architecture may contain colliders for walls, balconies and roofs.
	# Ignore elevated/vertical hits until the ray reaches a true walkable floor.
	var excluded: Array[RID] = [player.get_rid()]
	for attempt in range(96):
		var query := PhysicsRayQueryParameters3D.create(
			player.global_position + Vector3.UP * 180.0,
			player.global_position + Vector3.DOWN * 500.0
		)
		query.exclude = excluded
		query.collision_mask = 1
		var hit := get_world_3d().direct_space_state.intersect_ray(query)
		if hit.is_empty():
			return {}
		var hit_position: Vector3 = hit.position
		var hit_normal: Vector3 = hit.normal
		if hit_position.y >= -1.5 and hit_position.y <= 1.25 and hit_normal.y >= 0.65:
			return hit
		var collider = hit.get("collider")
		if collider is CollisionObject3D:
			excluded.append(collider.get_rid())
		else:
			return {}
		if attempt == 95:
			push_warning("[FirstPersonDiagnostic] Floor raycast exhausted elevated/invalid colliders.")
	return {}


func environment_setup() -> void:
	var env := WorldEnvironment.new()
	var e := Environment.new()
	e.background_mode = Environment.BG_SKY
	e.sky = Sky.new()
	var sky_material := ProceduralSkyMaterial.new()
	sky_material.sky_top_color = Color(0.012, 0.008, 0.018)
	sky_material.sky_horizon_color = Color(0.25, 0.045, 0.018)
	sky_material.ground_bottom_color = Color(0.008, 0.006, 0.012)
	sky_material.ground_horizon_color = Color(0.12, 0.025, 0.018)
	e.sky.sky_material = sky_material
	e.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	e.ambient_light_color = Color(0.42, 0.17, 0.095)
	e.ambient_light_energy = 0.62
	e.reflected_light_source = Environment.REFLECTION_SOURCE_BG
	e.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	e.fog_enabled = true
	e.fog_light_color = Color(0.24, 0.055, 0.022)
	e.fog_density = 0.0035
	e.fog_depth_begin = 48.0
	e.fog_depth_end = 165.0
	e.ssao_enabled = false
	env.environment = e
	world_root.add_child(env)
	var ember_light := DirectionalLight3D.new()
	ember_light.rotation_degrees = Vector3(-28.0, -32.0, 0.0)
	ember_light.light_color = Color(1.0, 0.31, 0.12)
	ember_light.light_energy = 1.05
	ember_light.shadow_enabled = not OS.has_feature("web")
	ember_light.directional_shadow_max_distance = 75.0
	world_root.add_child(ember_light)
	var lava_fill := OmniLight3D.new()
	lava_fill.name = "LavaBounceLight"
	lava_fill.position = Vector3(0.0, -8.0, 0.0)
	lava_fill.light_color = Color(1.0, 0.11, 0.018)
	lava_fill.light_energy = 3.0
	lava_fill.omni_range = 95.0
	lava_fill.shadow_enabled = false
	world_root.add_child(lava_fill)


func _creator_read_world_lighting() -> Dictionary:
	var defaults := {"timeOfDay": 14.0, "weather": "mist", "quality": "balanced"}
	if not OS.has_feature("web"):
		return defaults
	var storage := JavaScriptBridge.get_interface("localStorage")
	if storage == null:
		return defaults
	var raw = storage.getItem("apotheosis_world_lighting_v1")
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
	var raw = storage.getItem("apotheosis_last_waypoint_v1")
	if typeof(raw) != TYPE_STRING or raw.is_empty():
		return null
	var parsed = JSON.parse_string(raw)
	if typeof(parsed) != TYPE_DICTIONARY:
		return null
	if not parsed.has("x") or not parsed.has("z"):
		return null
	if str(parsed.get("floorId", "")) != active_floor_id:
		return null
	var waypoint := Vector3(float(parsed.get("x", 0.0)), float(parsed.get("y", 0.0)), float(parsed.get("z", 0.0)))
	# Old Creator waypoints can be valid physics hits on an editor test floor while
	# still being outside the actual Kingdom room. Never let those saves move the
	# player outside the authored opening or point the camera into empty terrain.
	if absf(waypoint.x) > 10.0 or waypoint.z < -6.0 or waypoint.z > 18.0 or waypoint.y < -1.5 or waypoint.y > 1.25:
		push_warning("[FirstPersonDiagnostic] Ignored out-of-room saved waypoint: %s" % waypoint)
		return null
	return waypoint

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

func _creator_cached_box_mesh(size: Vector3) -> BoxMesh:
	var key := "box:" + str(size.x) + ":" + str(size.y) + ":" + str(size.z)
	if _creator_shared_primitive_mesh_cache.has(key):
		return _creator_shared_primitive_mesh_cache[key] as BoxMesh
	var mesh := BoxMesh.new()
	mesh.size = size
	_creator_shared_primitive_mesh_cache[key] = mesh
	return mesh


func _creator_cached_cylinder_mesh(top_radius: float, bottom_radius: float, height: float, radial_segments: int = 64) -> CylinderMesh:
	var key := "cylinder:" + str(top_radius) + ":" + str(bottom_radius) + ":" + str(height) + ":" + str(radial_segments)
	if _creator_shared_primitive_mesh_cache.has(key):
		return _creator_shared_primitive_mesh_cache[key] as CylinderMesh
	var mesh := CylinderMesh.new()
	mesh.top_radius = top_radius
	mesh.bottom_radius = bottom_radius
	mesh.height = height
	mesh.radial_segments = radial_segments
	_creator_shared_primitive_mesh_cache[key] = mesh
	return mesh


func _creator_cached_sphere_mesh(radius: float = 0.5, height: float = 1.0, radial_segments: int = 16, rings: int = 8) -> SphereMesh:
	var key := "sphere:" + str(radius) + ":" + str(height) + ":" + str(radial_segments) + ":" + str(rings)
	if _creator_shared_primitive_mesh_cache.has(key):
		return _creator_shared_primitive_mesh_cache[key] as SphereMesh
	var mesh := SphereMesh.new()
	mesh.radius = radius
	mesh.height = height
	mesh.radial_segments = radial_segments
	mesh.rings = rings
	_creator_shared_primitive_mesh_cache[key] = mesh
	return mesh


func _creator_cached_capsule_mesh() -> CapsuleMesh:
	var key := "capsule:default"
	if _creator_shared_primitive_mesh_cache.has(key):
		return _creator_shared_primitive_mesh_cache[key] as CapsuleMesh
	var mesh := CapsuleMesh.new()
	_creator_shared_primitive_mesh_cache[key] = mesh
	return mesh


func _creator_cached_plane_mesh(size: Vector2 = Vector2(2.0, 2.0)) -> PlaneMesh:
	var key := "plane:" + str(size.x) + ":" + str(size.y)
	if _creator_shared_primitive_mesh_cache.has(key):
		return _creator_shared_primitive_mesh_cache[key] as PlaneMesh
	var mesh := PlaneMesh.new()
	mesh.size = size
	_creator_shared_primitive_mesh_cache[key] = mesh
	return mesh


func _creator_cached_box_shape(size: Vector3) -> BoxShape3D:
	var key := "box-shape:" + str(size.x) + ":" + str(size.y) + ":" + str(size.z)
	if _creator_shared_collision_shape_cache.has(key):
		return _creator_shared_collision_shape_cache[key] as BoxShape3D
	var shape := BoxShape3D.new()
	shape.size = size
	_creator_shared_collision_shape_cache[key] = shape
	return shape


func _creator_cached_cylinder_shape(radius: float, height: float) -> CylinderShape3D:
	var key := "cylinder-shape:" + str(radius) + ":" + str(height)
	if _creator_shared_collision_shape_cache.has(key):
		return _creator_shared_collision_shape_cache[key] as CylinderShape3D
	var shape := CylinderShape3D.new()
	shape.radius = radius
	shape.height = height
	_creator_shared_collision_shape_cache[key] = shape
	return shape


func _creator_cached_sphere_shape(radius: float = 0.5) -> SphereShape3D:
	var key := "sphere-shape:" + str(radius)
	if _creator_shared_collision_shape_cache.has(key):
		return _creator_shared_collision_shape_cache[key] as SphereShape3D
	var shape := SphereShape3D.new()
	shape.radius = radius
	_creator_shared_collision_shape_cache[key] = shape
	return shape


func _creator_cached_capsule_shape(radius: float = 0.5, height: float = 2.0) -> CapsuleShape3D:
	var key := "capsule-shape:" + str(radius) + ":" + str(height)
	if _creator_shared_collision_shape_cache.has(key):
		return _creator_shared_collision_shape_cache[key] as CapsuleShape3D
	var shape := CapsuleShape3D.new()
	shape.radius = radius
	shape.height = height
	_creator_shared_collision_shape_cache[key] = shape
	return shape


func rounded_box_mesh(size: Vector3, requested_bevel: float = 0.18) -> ArrayMesh:
	var cache_key := "rounded-box:" + str(size.x) + ":" + str(size.y) + ":" + str(size.z) + ":" + str(requested_bevel)
	if _creator_shared_primitive_mesh_cache.has(cache_key):
		return _creator_shared_primitive_mesh_cache[cache_key] as ArrayMesh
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
	var mesh := surface.commit()
	_creator_shared_primitive_mesh_cache[cache_key] = mesh
	return mesh

func box(pos: Vector3, size: Vector3, color: Color) -> void:
	# Solid world props must share the visual transform and have matching collision.
	var body := StaticBody3D.new()
	body.position = pos
	world_root.add_child(body)
	var visual := MeshInstance3D.new()
	visual.mesh = rounded_box_mesh(size, 0.18)
	visual.material_override = _world_material(color, 0.9, 0.42, 0.0)
	body.add_child(visual)
	var collision := CollisionShape3D.new()
	collision.shape = _creator_cached_box_shape(size)
	body.add_child(collision)

func cylinder(pos: Vector3, radius: float, height: float, color: Color, solid: bool = false) -> void:
	var mesh := _creator_cached_cylinder_mesh(radius, radius, height, 64)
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


func _creator_flame_ring_point(angle: float, y: float, radius: float, center_x: float = 0.0, center_z: float = 0.0) -> Vector3:
	return Vector3(center_x + cos(angle) * radius, y, center_z + sin(angle) * radius)


func _creator_flame_mesh() -> ArrayMesh:
	if _creator_flame_mesh_cache != null:
		return _creator_flame_mesh_cache
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	var segments := 16
	var tip := Vector3(0.2, 0.5, 0.04)
	var base_center := Vector3(0.0, -0.5, 0.0)
	for i in range(segments):
		var angle0 := TAU * float(i) / float(segments)
		var angle1 := TAU * float(i + 1) / float(segments)
		var b0 := _creator_flame_ring_point(angle0, -0.5, 0.28)
		var b1 := _creator_flame_ring_point(angle1, -0.5, 0.28)
		var m0 := _creator_flame_ring_point(angle0, -0.05, 0.48)
		var m1 := _creator_flame_ring_point(angle1, -0.05, 0.48)
		var t0 := _creator_flame_ring_point(angle0, 0.32, 0.22, 0.1, 0.02)
		var t1 := _creator_flame_ring_point(angle1, 0.32, 0.22, 0.1, 0.02)
		# Closed base, two tapered ring bands, and a leaning pointed crown.
		surface.add_vertex(base_center); surface.add_vertex(b0); surface.add_vertex(b1)
		surface.add_vertex(b0); surface.add_vertex(m0); surface.add_vertex(b1)
		surface.add_vertex(b1); surface.add_vertex(m0); surface.add_vertex(m1)
		surface.add_vertex(m0); surface.add_vertex(t0); surface.add_vertex(m1)
		surface.add_vertex(m1); surface.add_vertex(t0); surface.add_vertex(t1)
		surface.add_vertex(t0); surface.add_vertex(tip); surface.add_vertex(t1)
	surface.generate_normals()
	_creator_flame_mesh_cache = surface.commit()
	return _creator_flame_mesh_cache


func _creator_arch_mesh() -> ArrayMesh:
	# Solid half-oval infill. Its flat spring line meets the gate header;
	# its curved crown rises flush into the upper wall/ceiling.
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	var segments := 48
	for i in range(segments):
		var x0 := -0.5 + float(i) / float(segments)
		var x1 := -0.5 + float(i + 1) / float(segments)
		var y0 := -0.5 + sqrt(maxf(0.0, 1.0 - pow(x0 * 2.0, 2.0)))
		var y1 := -0.5 + sqrt(maxf(0.0, 1.0 - pow(x1 * 2.0, 2.0)))
		var a := Vector3(x0, -0.5, 0.5)
		var b := Vector3(x1, -0.5, 0.5)
		var c := Vector3(x0, y0, 0.5)
		var d := Vector3(x1, y1, 0.5)
		# Front face (+Z).
		surface.add_vertex(a); surface.add_vertex(b); surface.add_vertex(c)
		surface.add_vertex(b); surface.add_vertex(d); surface.add_vertex(c)
		var ab := Vector3(x0, -0.5, -0.5)
		var bb := Vector3(x1, -0.5, -0.5)
		var cb := Vector3(x0, y0, -0.5)
		var db := Vector3(x1, y1, -0.5)
		# Back face (-Z), curved crown cap, and flat underside cap.
		surface.add_vertex(ab); surface.add_vertex(cb); surface.add_vertex(bb)
		surface.add_vertex(bb); surface.add_vertex(cb); surface.add_vertex(db)
		surface.add_vertex(c); surface.add_vertex(d); surface.add_vertex(cb)
		surface.add_vertex(d); surface.add_vertex(db); surface.add_vertex(cb)
		surface.add_vertex(a); surface.add_vertex(ab); surface.add_vertex(b)
		surface.add_vertex(b); surface.add_vertex(ab); surface.add_vertex(bb)
	surface.generate_normals()
	return surface.commit()

func _creator_report_doorway_arch(arch: MeshInstance3D, transform_node: Node3D = null) -> void:
	if arch == null or arch.mesh == null or not OS.has_feature("web"):
		return
	var doorway_view := bool(JavaScriptBridge.eval("new URLSearchParams(window.location.search).get('doorway_view') === '1'"))
	if not doorway_view:
		return
	var source_node: Node3D = transform_node if transform_node != null else arch
	var bounds := arch.get_aabb()
	var local_position := source_node.position
	var local_scale := source_node.scale
	var debug_data := {
		"surface_count": arch.mesh.get_surface_count(),
		"aabb_size": [bounds.size.x, bounds.size.y, bounds.size.z],
		"position": [local_position.x, local_position.y, local_position.z],
		"scale": [local_scale.x, local_scale.y, local_scale.z],
		"visible": arch.visible
	}
	JavaScriptBridge.eval("window.__doorwayArchDebug = " + JSON.stringify(debug_data))

func _creator_floor_add_quad(surface: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, d: Vector3) -> void:
	surface.add_vertex(a); surface.add_vertex(b); surface.add_vertex(c)
	surface.add_vertex(c); surface.add_vertex(b); surface.add_vertex(d)


func _creator_floor_tiles_mesh(light_variant: bool) -> ArrayMesh:
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	for x in range(-19, 20, 4):
		for z in range(-24, 45, 4):
			var is_light: bool = ((int((x + 19) / 4) + int((z + 24) / 4)) % 2) == 0
			if is_light != light_variant:
				continue
			var x0 := float(x) - 1.96
			var x1 := float(x) + 1.96
			var z0 := float(z) - 1.96
			var z1 := float(z) + 1.96
			var top := -0.01
			var bottom := -0.2
			# Top and four shallow sides. The foundation replaces the hidden bottom.
			_creator_floor_add_quad(surface, Vector3(x0, top, z0), Vector3(x0, top, z1), Vector3(x1, top, z0), Vector3(x1, top, z1))
			_creator_floor_add_quad(surface, Vector3(x0, bottom, z0), Vector3(x0, top, z0), Vector3(x1, bottom, z0), Vector3(x1, top, z0))
			_creator_floor_add_quad(surface, Vector3(x0, bottom, z1), Vector3(x1, bottom, z1), Vector3(x0, top, z1), Vector3(x1, top, z1))
			_creator_floor_add_quad(surface, Vector3(x0, bottom, z0), Vector3(x0, bottom, z1), Vector3(x0, top, z0), Vector3(x0, top, z1))
			_creator_floor_add_quad(surface, Vector3(x1, bottom, z0), Vector3(x1, top, z0), Vector3(x1, bottom, z1), Vector3(x1, top, z1))
	surface.generate_normals()
	return surface.commit()


func _creator_floor_inlays_mesh() -> ArrayMesh:
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	for x in range(-19, 20, 4):
		for z in range(-24, 45, 4):
			if abs(x) >= 18 or abs(z) >= 23:
				continue
			var y := 0.0075
			_creator_floor_add_quad(surface, Vector3(float(x) - 1.89, y, float(z) - 0.0175), Vector3(float(x) - 1.89, y, float(z) + 0.0175), Vector3(float(x) + 1.89, y, float(z) - 0.0175), Vector3(float(x) + 1.89, y, float(z) + 0.0175))
			_creator_floor_add_quad(surface, Vector3(float(x) - 0.0175, y, float(z) - 1.89), Vector3(float(x) - 0.0175, y, float(z) + 1.89), Vector3(float(x) + 0.0175, y, float(z) - 1.89), Vector3(float(x) + 0.0175, y, float(z) + 1.89))
	surface.generate_normals()
	return surface.commit()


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
		window.__apotheosisCreatorSceneFetchCallback = null
	_creator_scene_fetch_callback = null


# Apply supported Creator Studio objects to the playable Godot world.
# The browser editor and Godot runtime share this small, same-origin scene payload.
func apply_creator_scene() -> void:
	if not OS.has_feature("web"):
		return
	var scene_url = JavaScriptBridge.eval("new URL(location.pathname.slice(0, location.pathname.indexOf('/game/')) + '/__apotheosis_scene', location.origin).href", true)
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
	window.__apotheosisCreatorSceneFetchCallback = _creator_scene_fetch_callback
	var fetch_script := "fetch(" + JSON.stringify(str(scene_url)) + ", {cache: 'no-store'}).then(async response => window.__apotheosisCreatorSceneFetchCallback(response.status, await response.text())).catch(error => window.__apotheosisCreatorSceneFetchCallback(0, String(error)));"
	JavaScriptBridge.eval(fetch_script, true)
	var deadline := Time.get_ticks_msec() + 15000
	while not _creator_scene_request_done and Time.get_ticks_msec() < deadline:
		await get_tree().process_frame
	if not _creator_scene_request_done:
		window.__apotheosisCreatorSceneFetchCallback = null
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
	if typeof(payload) != TYPE_DICTIONARY or payload.get("format") != "ApotheosisCreatorScene" or int(payload.get("version", 0)) != 1:
		_creator_show_scene_sync_error("The saved Creator scene has an unsupported or invalid format.")
		return
	var entities = payload.get("entities", [])
	if typeof(entities) != TYPE_ARRAY:
		_creator_show_scene_sync_error("The saved Creator scene does not contain an entity array.")
		return
	# The synchronized Creator scene is authoritative. Remove the generated fallback
	# before attaching it so the same ruin meshes are never drawn twice or stacked.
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
		if str(item.get("floorId", "kingdom")) != active_floor_id:
			continue
		var kind := str(item.get("kind", ""))
		var node: Node3D
		if kind == "group":
			node = Node3D.new()
		elif kind == "light":
			node = OmniLight3D.new()
		elif kind in ["box", "sphere", "cylinder", "capsule", "cone", "plane", "arch", "floorTiles", "floorInlays", "flame"]:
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
					visual.mesh = _creator_cached_box_mesh(Vector3.ONE)
				"sphere":
					visual.mesh = _creator_cached_sphere_mesh(0.5, 1.0, 16, 10)
				"cylinder":
					visual.mesh = _creator_cached_cylinder_mesh(0.5, 0.5, 2.0, 16)
				"capsule":
					visual.mesh = _creator_cached_capsule_mesh()
				"cone":
					visual.mesh = _creator_cached_cylinder_mesh(0.0, 0.5, 2.0, 16)
				"plane": visual.mesh = _creator_cached_plane_mesh()
				"arch": visual.mesh = _creator_arch_mesh()
				"flame": visual.mesh = _creator_flame_mesh()
				"floorTiles": visual.mesh = _creator_floor_tiles_mesh(str(item.get("color", "#77716a")).to_lower() == "#77716a")
				"floorInlays": visual.mesh = _creator_floor_inlays_mesh()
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
			if bool(physics.get("collision", true)) and body_type != "none" and kind != "arch":
				var shape_node := CollisionShape3D.new()
				match kind:
					"box": shape_node.shape = _creator_cached_box_shape(Vector3.ONE)
					"sphere": shape_node.shape = _creator_cached_sphere_shape()
					"cylinder": shape_node.shape = _creator_cached_cylinder_shape(0.5, 2.0)
					"capsule": shape_node.shape = _creator_cached_capsule_shape()
					"cone": shape_node.shape = _creator_cached_cylinder_shape(0.5, 2.0)
					"plane": shape_node.shape = _creator_cached_box_shape(Vector3(2.0, 0.1, 2.0))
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
		if kind == "arch" and node.get_child_count() > 0:
			var arch_visual := node.get_child(0) as MeshInstance3D
			if arch_visual != null:
				_creator_report_doorway_arch(arch_visual, node)
		created[str(item.get("id", ""))] = node
		valid.append(item)
		creation_batch += 1
		if creation_batch % 48 == 0:
			await get_tree().process_frame
	if valid.is_empty():
		synced_root.queue_free()
		_creator_show_scene_sync_error("Creator scene contains no supported objects; retaining the generated Phlegethon starter world.")
		return
	# Only replace fallback geometry after at least one supported authored object
	# has been created. An empty or incompatible save must never blank the level.
	var starter_geometry := world_root.get_node_or_null("PhlegethonStarterGeometry")
	if starter_geometry == null:
		starter_geometry = world_root.get_node_or_null("KingdomStarterGeometry")
	# Kingdom is a designed, authored starter environment, not an empty editor canvas.
	# Keep its castle intact when Creator data is present; Creator objects are additive
	# until a complete replacement scene format is introduced and validated. Hell may
	# still replace its temporary fallback when its later story floor is unlocked.
	if starter_geometry != null and active_floor_id == "hell":
		starter_geometry.free()
	print("[GodotRuntime] CREATOR_SCENE_HYDRATED entities=", valid.size(), " kingdom_castle_preserved=", active_floor_id == "kingdom")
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
		var raw = storage.getItem("apotheosis_device_profile_v1")
		if typeof(raw) == TYPE_STRING and not raw.is_empty():
			var profile = JSON.parse_string(raw)
			if typeof(profile) == TYPE_DICTIONARY:
				var working_set_bytes: int = int(profile.get("memoryWorkingSetBytes", 768 * 1024 * 1024))
				_creator_asset_memory_budget_bytes = clampi(int(working_set_bytes * 0.35), 128 * 1024 * 1024, 768 * 1024 * 1024)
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
		elif str(record.get("state", "")) == "waiting_budget" and distance <= 260.0:
			var estimated_bytes: int = maxi(128 * 1024 * 1024, int(record.get("size", 0)) * 3)
			if estimated_bytes <= _creator_asset_memory_budget_bytes and _creator_asset_loaded_bytes + estimated_bytes <= _creator_asset_memory_budget_bytes:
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
		if estimated_bytes > _creator_asset_memory_budget_bytes:
			record["state"] = "oversized"
			push_warning("Stored game asset %s exceeds this device's active memory budget and remains safely on disk." % str(record.get("asset_id", "")))
			continue
		if _creator_asset_loaded_bytes + estimated_bytes > _creator_asset_memory_budget_bytes:
			record["state"] = "waiting_budget"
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
	var asset_url = JavaScriptBridge.eval("new URL(location.pathname.slice(0, location.pathname.indexOf('/game/')) + '/__apotheosis_asset/" + asset_id + "', location.origin).href", true)
	if typeof(asset_url) != TYPE_STRING:
		return 0
	var folder := "user://creator_assets"
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(folder))
	var local_path := folder + "/" + asset_id + ".glb"
	var request := HTTPRequest.new()
	request.timeout = 90.0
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
	var requested_segments := clampi(int(data.get("segments", 64)), 16, 256)
	var width := clampf(float(data.get("width", 128.0)), 16.0, 1024.0)
	var depth := clampf(float(data.get("depth", 128.0)), 16.0, 1024.0)
	var heights = data.get("heights", [])
	if typeof(heights) != TYPE_ARRAY or heights.size() != (requested_segments + 1) * (requested_segments + 1):
		return root
	# Avoid 256² mobile terrain grids (131k triangles plus duplicate collision vertices).
	# Keep the original footprint and sample the authored heightfield down to a GPU-safe grid.
	var max_segments := 128 if OS.has_feature("web") else 192
	var segments := mini(requested_segments, max_segments)
	if segments < requested_segments:
		var source_heights = heights
		var reduced_heights: Array = []
		for z in range(segments + 1):
			var source_z := roundi(float(z) * requested_segments / segments)
			for x in range(segments + 1):
				var source_x := roundi(float(x) * requested_segments / segments)
				reduced_heights.append(source_heights[source_z * (requested_segments + 1) + source_x])
		heights = reduced_heights
		print("[Creator] Terrain resolution capped: ", requested_segments, " -> ", segments, " segments.")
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
	var mobile_cap := 3600 if OS.has_feature("web") else 9000
	var instance_stride := maxi(1, ceili(float(instances.size()) / mobile_cap))
	var visible_instance_count := ceili(float(instances.size()) / instance_stride)
	if instance_stride > 1:
		print("[Creator] Foliage density reduced for runtime budget: ", instances.size(), " -> ", visible_instance_count, " instances.")
	var kind := str(data.get("type", "grass"))
	var mesh: Mesh
	var material := StandardMaterial3D.new()
	match kind:
		"tree":
			mesh = _creator_cached_sphere_mesh(0.8, 1.8, 16, 8)
			material.albedo_color = Color(0.12, 0.29, 0.10)
		"rock":
			mesh = _creator_cached_sphere_mesh(0.5, 1.0, 16, 8)
			material.albedo_color = Color(0.34, 0.36, 0.32)
		_:
			mesh = _creator_cached_box_mesh(Vector3(0.08, 0.8, 0.08))
			material.albedo_color = Color(0.20, 0.39, 0.10)
	var multi := MultiMesh.new()
	multi.transform_format = MultiMesh.TRANSFORM_3D
	multi.mesh = mesh
	multi.instance_count = visible_instance_count
	for index in range(visible_instance_count):
		var point = instances[index * instance_stride]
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
	var raw = storage.getItem("apotheosis_blueprint_program_v1")
	if typeof(raw) != TYPE_STRING or raw.is_empty():
		return
	var program = JSON.parse_string(raw)
	if typeof(program) != TYPE_DICTIONARY or program.get("format") != "ApotheosisBlueprintProgram" or int(program.get("version", 0)) != 1:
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
	visual.mesh = _creator_cached_box_mesh(Vector3.ONE) if kind == "box" else _creator_cached_sphere_mesh()
	var material := StandardMaterial3D.new()
	material.albedo_color = Color(0.48, 0.78, 0.42)
	visual.material_override = material
	visual.position = Vector3(float(position_data[0]), float(position_data[1]), float(position_data[2]))
	root.add_child(visual)
