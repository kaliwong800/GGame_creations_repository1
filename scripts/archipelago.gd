extends Node3D

const ZOMBIE_SCRIPT = preload("res://scripts/zombie.gd")
const MUTATED_ZOMBIE_SCRIPT = preload("res://scripts/mutated_zombie.gd")
const TECH_ZOMBIE_SCRIPT = preload("res://scripts/tech_zombie.gd")
const FARM := Vector3(-145, 0, -125)
const FUTURE := Vector3(145, 0, -125)
const DRAGON := Vector3(-145, 0, 135)
const MARSH := Vector3(145, 0, 135)
var barn_doors: Array[Dictionary] = []

func _ready() -> void:
	environment_setup()
	archipelago()
	city(Vector3.ZERO, 5, 11.0, 66.0, 84127)
	farm_town()
	future_city()
	crash_marsh()
	var player := CharacterBody3D.new()
	player.name = "Player"
	player.set_script(load("res://scripts/player.gd"))
	player.position = FARM + Vector3(0, 2, 0)
	add_child(player)
	_spawn_progression_zombies()

func _spawn_progression_zombies() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 20261222
	for i in range(8):
		var mutant := CharacterBody3D.new()
		mutant.name = "BridgeMutant_%02d" % i
		mutant.set_script(MUTATED_ZOMBIE_SCRIPT)
		mutant.position = Vector3(-92.0 + rng.randf_range(-13.0, 13.0), 1, -78.0 + rng.randf_range(-11.0, 11.0))
		add_child(mutant)
	for i in range(12):
		var tech := CharacterBody3D.new()
		tech.name = "TechZombie_Level15_%02d" % i
		tech.set_script(TECH_ZOMBIE_SCRIPT)
		var tech_angle := TAU * float(i) / 12.0
		var radius := rng.randf_range(25.0, 54.0)
		tech.position = Vector3(cos(tech_angle) * radius, 1, sin(tech_angle) * radius)
		add_child(tech)
	for i in range(8):
		var tech := CharacterBody3D.new()
		tech.name = "FutureTechZombie_Level15_%02d" % i
		tech.set_script(TECH_ZOMBIE_SCRIPT)
		var future_angle := TAU * float(i) / 8.0
		tech.position = FUTURE + Vector3(cos(future_angle) * 34.0, 1, sin(future_angle) * 29.0)
		add_child(tech)

func environment_setup() -> void:
	var env := WorldEnvironment.new()
	var e := Environment.new()
	e.background_mode = Environment.BG_SKY
	e.sky = Sky.new()
	e.sky.sky_material = ProceduralSkyMaterial.new()
	e.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	e.ambient_light_color = Color(0.48, 0.57, 0.68)
	e.ambient_light_energy = 0.7
	e.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	e.fog_enabled = true
	e.fog_light_color = Color(0.58, 0.59, 0.43)
	e.fog_density = 0.0018
	e.ssao_enabled = true
	e.ssao_radius = 2.1
	e.ssao_intensity = 1.15
	e.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.environment = e
	add_child(env)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-48, -32, 0)
	sun.light_energy = 1.05
	sun.shadow_enabled = true
	add_child(sun)

func archipelago() -> void:
	var water := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(650, 650)
	water.mesh = plane
	water.position.y = -5.5
	var wm := StandardMaterial3D.new()
	wm.albedo_color = Color(0.025, 0.16, 0.22)
	wm.roughness = 0.24
	wm.metallic = 0.12
	water.material_override = wm
	add_child(water)
	blob("CentralCityIsland", Vector3.ZERO, 86, 72, 1)
	blob("FarmTownIsland", FARM, 122, 94, 2)
	blob("FutureCityIsland", FUTURE, 58, 46, 3)
	blob("DragonIsland_LOCKED_UNDESIGNED", DRAGON, 55, 48, 4)
	blob("CrashMarshIsland", MARSH, 67, 52, 5)
	land_bridge(Vector3.ZERO, FARM, 68.0)
	land_bridge(Vector3.ZERO, FUTURE, 34.0)
	land_bridge(Vector3.ZERO, DRAGON, 34.0)
	land_bridge(Vector3.ZERO, MARSH, 38.0)

func land_bridge(from: Vector3, to: Vector3, width: float) -> void:
	var direction := (to - from).normalized()
	var start_point := from + direction * 68.0
	var finish_point := to - direction * 47.0
	var bridge_length := start_point.distance_to(finish_point)
	var lateral := Vector3(-direction.z, 0, direction.x)
	var segment_count := 6
	for i in range(segment_count):
		var t := (float(i) + 0.5) / float(segment_count)
		var before_t := maxf(0.0, t - 0.12)
		var after_t := minf(1.0, t + 0.12)
		var before := start_point.lerp(finish_point, before_t) + lateral * sin(before_t * TAU) * 5.0
		var after := start_point.lerp(finish_point, after_t) + lateral * sin(after_t * TAU) * 5.0
		var tangent := (after - before).normalized()
		var center := start_point.lerp(finish_point, t) + lateral * sin(t * TAU) * 5.0
		var segment_width := width * (0.96 + 0.04 * sin(t * TAU * 2.0))
		var segment_length := bridge_length / float(segment_count) + 5.0
		var body := StaticBody3D.new()
		body.name = "Organic Land Bridge %02d" % i
		body.position = center + Vector3(0, -0.35, 0)
		body.rotation.y = atan2(tangent.x, tangent.z)
		add_child(body)
		var mesh := BoxMesh.new()
		mesh.size = Vector3(segment_width, 1.2, segment_length)
		var visual := MeshInstance3D.new()
		visual.mesh = mesh
		var material := StandardMaterial3D.new()
		material.albedo_color = Color(0.30, 0.36, 0.22)
		material.roughness = 0.96
		visual.material_override = material
		body.add_child(visual)
		var collision := CollisionShape3D.new()
		var shape := BoxShape3D.new()
		shape.size = mesh.size
		collision.shape = shape
		body.add_child(collision)

func blob(label: String, center: Vector3, rx: float, rz: float, seed_value: int) -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_value * 7411
	var outline := PackedVector3Array()
	var n := 48
	for i in range(n):
		var a := TAU * float(i) / n
		var lobe := 1.0 + 0.12 * sin(a * 3.0 + seed_value) + 0.075 * sin(a * 5.0 + 1.4) + rng.randf_range(-0.025, 0.025)
		outline.append(Vector3(cos(a) * rx * lobe, 0, sin(a) * rz * lobe))
	var faces := PackedVector3Array()
	for i in range(1, n - 1):
		faces.append(Vector3.ZERO)
		faces.append(outline[i + 1])
		faces.append(outline[i])
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = faces
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	var body := StaticBody3D.new()
	body.name = label
	body.position = center
	add_child(body)
	var land := MeshInstance3D.new()
	land.mesh = mesh
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(0.28, 0.34, 0.20) if label != "CrashMarshIsland" else Color(0.16, 0.22, 0.15)
	mat.roughness = 0.96
	land.material_override = mat
	body.add_child(land)
	var collision := CollisionShape3D.new()
	var shape := ConcavePolygonShape3D.new()
	shape.set_faces(faces)
	collision.shape = shape
	body.add_child(collision)

func city(origin: Vector3, grid: int, spacing: float, radius: float, seed_value: int) -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_value
	for x in range(-grid, grid + 1):
		for z in range(-grid, grid + 1):
			var px := x * spacing + rng.randf_range(-1.8, 1.8)
			var pz := z * spacing + rng.randf_range(-1.8, 1.8)
			if Vector2(px, pz).length() > radius or Vector2(px, pz).length() < 12:
				continue
			var h := rng.randf_range(8, 34)
			if rng.randf() < 0.16:
				h = rng.randf_range(38, 58)
			building(origin + Vector3(px, h * 0.5, pz), Vector3(rng.randf_range(5, 8), h, rng.randf_range(5, 8)), rng.randf())

func building(pos: Vector3, size: Vector3, variation: float) -> void:
	var body := StaticBody3D.new()
	body.position = pos
	add_child(body)
	var mesh := BoxMesh.new()
	mesh.size = size
	var visual := MeshInstance3D.new()
	visual.mesh = mesh
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(0.12 + variation * 0.12, 0.17 + variation * 0.12, 0.22 + variation * 0.16)
	mat.metallic = 0.55
	mat.roughness = 0.32
	visual.material_override = mat
	body.add_child(visual)
	var shape := BoxShape3D.new()
	shape.size = size
	var collision := CollisionShape3D.new()
	collision.shape = shape
	body.add_child(collision)

func farm_town() -> void:
	box(FARM + Vector3(0, 0.15, 0), Vector3(68, 0.3, 7), Color(0.24, 0.23, 0.18))
	farmhouse(FARM + Vector3(-17, 0, -13))
	house(FARM + Vector3(18, 2, -18), Color(0.55, 0.48, 0.34))
	house(FARM + Vector3(28, 2, 15), Color(0.65, 0.61, 0.48))
	house(FARM + Vector3(-25, 2, 19), Color(0.48, 0.42, 0.30))
	barn(FARM + Vector3(45, 0, -36))
	barn(FARM + Vector3(-50, 0, 30))
	# Worn farm lane from the main farmhouse toward the fog line.
	box(FARM + Vector3(-17, 0.13, 18), Vector3(5.2, 0.18, 62), Color(0.31, 0.28, 0.21))
	# Existing silo, now surrounded by the new tree line rather than open empty ground.
	cylinder(FARM + Vector3(-36, 5, -30), 3.2, 10, Color(0.55, 0.56, 0.48))
	# Corn rows flank the lane all the way toward the fog.
	cornfield(FARM + Vector3(-25, 0, 18), 5, 29, -1)
	cornfield(FARM + Vector3(-9, 0, 18), 5, 29, 1)
	dense_farm_forest()
	for i in range(10):
		var angle := TAU * float(i) / 10.0
		var zombie := CharacterBody3D.new()
		zombie.name = "FarmWalker_%02d" % i
		zombie.set_script(ZOMBIE_SCRIPT)
		zombie.position = FARM + Vector3(cos(angle) * 46.0, 1, sin(angle) * 36.0)
		add_child(zombie)

func _process(delta: float) -> void:
	var player := get_tree().get_first_node_in_group("player")
	if player != null and InputMap.has_action("interact") and Input.is_action_just_pressed("interact"):
		_toggle_nearest_barn(player)
	for doors in barn_doors:
		var offset := 5.5 if doors["open"] else 1.85
		var left: StaticBody3D = doors["left"]
		var right: StaticBody3D = doors["right"]
		left.position.x = move_toward(left.position.x, -offset, delta * 6.0)
		right.position.x = move_toward(right.position.x, offset, delta * 6.0)

func _toggle_nearest_barn(player: Node3D) -> void:
	var best_index := -1
	var best_distance := 7.0
	for i in range(barn_doors.size()):
		var root: Node3D = barn_doors[i]["root"]
		var distance := player.global_position.distance_to(root.global_position)
		if distance < best_distance:
			best_distance = distance
			best_index = i
	if best_index >= 0:
		barn_doors[best_index]["open"] = not bool(barn_doors[best_index]["open"])

func barn(pos: Vector3) -> void:
	var root := Node3D.new()
	root.name = "Sliding Barn"
	root.position = pos
	add_child(root)
	var red := Color(0.39, 0.105, 0.075)
	var dark_red := Color(0.22, 0.055, 0.045)
	barn_piece(root, Vector3(0, 0.15, 0), Vector3(16, 0.3, 13), Color(0.25, 0.23, 0.18))
	barn_piece(root, Vector3(-8, 4, 0), Vector3(0.5, 8, 13), red)
	barn_piece(root, Vector3(8, 4, 0), Vector3(0.5, 8, 13), red)
	barn_piece(root, Vector3(0, 4, -6.5), Vector3(16, 8, 0.5), red)
	barn_piece(root, Vector3(0, 7.2, 6.5), Vector3(16, 1.6, 0.5), red)
	var roof_left := barn_piece(root, Vector3(-4, 8, 0), Vector3(8.5, 0.45, 14), dark_red)
	roof_left.rotation.z = 0.48
	var roof_right := barn_piece(root, Vector3(4, 8, 0), Vector3(8.5, 0.45, 14), dark_red)
	roof_right.rotation.z = -0.48
	var left_door := barn_piece(root, Vector3(-1.85, 2.8, 6.55), Vector3(3.7, 5.6, 0.32), dark_red)
	var right_door := barn_piece(root, Vector3(1.85, 2.8, 6.55), Vector3(3.7, 5.6, 0.32), dark_red)
	barn_doors.append({"root": root, "left": left_door, "right": right_door, "open": false})

func barn_piece(parent: Node3D, at: Vector3, size: Vector3, color: Color) -> StaticBody3D:
	var body := StaticBody3D.new()
	body.position = at
	parent.add_child(body)
	var mesh := BoxMesh.new()
	mesh.size = size
	var visual := MeshInstance3D.new()
	visual.mesh = mesh
	var material := StandardMaterial3D.new()
	material.albedo_color = color
	material.roughness = 0.88
	visual.material_override = material
	body.add_child(visual)
	var collision := CollisionShape3D.new()
	var shape := BoxShape3D.new()
	shape.size = size
	collision.shape = shape
	body.add_child(collision)
	return body

func farmhouse(pos: Vector3) -> void:
	var root := Node3D.new()
	root.name = "White Farmhouse"
	root.position = pos
	add_child(root)
	var white := Color(0.78, 0.77, 0.68)
	var trim := Color(0.91, 0.88, 0.76)
	barn_piece(root, Vector3(0, 0.45, 0), Vector3(18.8, 0.9, 14.8), Color(0.39, 0.38, 0.32))
	barn_piece(root, Vector3(0, 0.98, 0), Vector3(17.4, 0.22, 13.4), Color(0.39, 0.31, 0.22))
	barn_piece(root, Vector3(0, 4.5, -6.85), Vector3(18, 7.2, 0.35), white)
	barn_piece(root, Vector3(-8.85, 4.5, 0), Vector3(0.35, 7.2, 14), white)
	barn_piece(root, Vector3(8.85, 4.5, 0), Vector3(0.35, 7.2, 14), white)
	barn_piece(root, Vector3(-6.1, 4.5, 6.85), Vector3(5.8, 7.2, 0.35), white)
	barn_piece(root, Vector3(6.1, 4.5, 6.85), Vector3(5.8, 7.2, 0.35), white)
	var roof_left := barn_piece(root, Vector3(-4.35, 8.7, 0), Vector3(9.8, 0.7, 15.5), Color(0.17, 0.19, 0.18))
	roof_left.rotation.z = -0.48
	var roof_right := barn_piece(root, Vector3(4.35, 8.7, 0), Vector3(9.8, 0.7, 15.5), Color(0.17, 0.19, 0.18))
	roof_right.rotation.z = 0.48
	barn_piece(root, Vector3(0, 1.1, 8.1), Vector3(12, 0.35, 4.5), Color(0.35, 0.28, 0.19))
	for x in [-5.1, -1.7, 1.7, 5.1]:
		barn_piece(root, Vector3(x, 2.7, 9.8), Vector3(0.22, 3.2, 0.22), trim)
	var front_door := barn_piece(root, Vector3(0, 3.05, 7.12), Vector3(2.1, 4.1, 0.22), Color(0.20, 0.13, 0.08))
	front_door.rotation.y = 0.85
	barn_piece(root, Vector3(6.1, 10.2, -3.8), Vector3(1.8, 4, 1.8), Color(0.47, 0.45, 0.39))
	# Antique wall-mounted rifle: decorative, non-functional farmhouse dressing.
	barn_piece(root, Vector3(-8.48, 3.2, -1.5), Vector3(0.13, 0.16, 2.2), Color(0.27, 0.17, 0.09))
	barn_piece(root, Vector3(-8.40, 3.25, -1.5), Vector3(0.08, 0.07, 2.35), Color(0.34, 0.37, 0.35))
	# Triangular flag mounted inside the open-front cutaway room.
	var pole_mesh := CylinderMesh.new()
	pole_mesh.top_radius = 0.04
	pole_mesh.bottom_radius = 0.04
	pole_mesh.height = 2.6
	var pole := MeshInstance3D.new()
	pole.mesh = pole_mesh
	pole.position = Vector3(4.5, 4.9, -6.52)
	var pole_mat := StandardMaterial3D.new()
	pole_mat.albedo_color = Color(0.55, 0.43, 0.27)
	pole.material_override = pole_mat
	root.add_child(pole)
	var flag_mesh := ArrayMesh.new()
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = PackedVector3Array([Vector3(0, 0, 0), Vector3(1.35, 0.55, 0), Vector3(0, 1.1, 0)])
	arrays[Mesh.ARRAY_NORMAL] = PackedVector3Array([Vector3(0, 0, 1), Vector3(0, 0, 1), Vector3(0, 0, 1)])
	flag_mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	var flag := MeshInstance3D.new()
	flag.mesh = flag_mesh
	flag.position = Vector3(4.55, 4.25, -6.38)
	var flag_mat := StandardMaterial3D.new()
	flag_mat.albedo_color = Color(0.63, 0.12, 0.12)
	flag_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	flag.material_override = flag_mat
	root.add_child(flag)
	barn_piece(root, Vector3(4.2, 1.75, -1.7), Vector3(2.2, 0.18, 1.4), Color(0.28, 0.18, 0.1))
	barn_piece(root, Vector3(4.2, 2.25, -1.7), Vector3(0.85, 0.75, 0.65), Color(0.16, 0.13, 0.1))

func future_city() -> void:
	city(FUTURE, 2, 13.0, 45, 2026)
	box(FUTURE + Vector3(0, 0.2, 0), Vector3(58, 0.4, 4), Color(0.10, 0.49, 0.55))

func crash_marsh() -> void:
	for i in range(7):
		cylinder(MARSH + Vector3(-34 + i * 10.5, -0.1, 12 + sin(float(i)) * 15), 8, 0.25, Color(0.035, 0.10, 0.085))
	for i in range(18):
		cylinder(MARSH + Vector3(sin(i * 2.1) * 37, 2.2, cos(i * 1.7) * 34), 0.18, 4.4, Color(0.34, 0.39, 0.20))
	# Stylized broken fuselage and separated wings at the infection source.
	box(MARSH + Vector3(5, 1.5, -8), Vector3(4.2, 2.2, 22), Color(0.38, 0.40, 0.34))
	box(MARSH + Vector3(5, 1.7, -9), Vector3(27, 0.55, 5), Color(0.32, 0.35, 0.30))
	box(MARSH + Vector3(5, 1.7, 1), Vector3(10, 0.4, 3), Color(0.29, 0.31, 0.27))
	var rng := RandomNumberGenerator.new()
	rng.seed = 88221
	for i in range(42):
		var zombie := CharacterBody3D.new()
		zombie.name = "MarshHorde_%02d" % i
		zombie.set_script(ZOMBIE_SCRIPT)
		zombie.position = MARSH + Vector3(rng.randf_range(-43, 43), 1, rng.randf_range(-38, 38))
		add_child(zombie)

func house(pos: Vector3, color: Color) -> void:
	# More grounded farmhouse proportions, layered roof, trim, windows and a visible entrance.
	box(pos, Vector3(10, 4.4, 9), color)
	box(pos + Vector3(0, -2.0, 0), Vector3(10.5, 0.35, 9.5), Color(0.24, 0.22, 0.18))
	box_rotated(pos + Vector3(-2.35, 2.45, 0), Vector3(5.9, 0.55, 10.2), Color(0.20, 0.19, 0.16), Vector3(0, 0, -0.48))
	box_rotated(pos + Vector3(2.35, 2.45, 0), Vector3(5.9, 0.55, 10.2), Color(0.20, 0.19, 0.16), Vector3(0, 0, 0.48))
	box(pos + Vector3(0, -0.55, 4.57), Vector3(1.45, 2.9, 0.16), Color(0.19, 0.14, 0.10))
	box(pos + Vector3(-3.1, 0.25, 4.58), Vector3(1.55, 1.45, 0.13), Color(0.16, 0.23, 0.24))
	box(pos + Vector3(3.1, 0.25, 4.58), Vector3(1.55, 1.45, 0.13), Color(0.16, 0.23, 0.24))
	box(pos + Vector3(0, -2.1, 5.8), Vector3(3.8, 0.22, 2.5), Color(0.34, 0.29, 0.21))
	box(pos + Vector3(0, -0.1, -4.58), Vector3(2.2, 2.0, 0.14), Color(0.16, 0.23, 0.24))

func box(pos: Vector3, size: Vector3, color: Color) -> void:
	var mesh := BoxMesh.new()
	mesh.size = size
	var visual := MeshInstance3D.new()
	visual.mesh = mesh
	visual.position = pos
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = 0.9
	visual.material_override = mat
	add_child(visual)

func cylinder(pos: Vector3, radius: float, height: float, color: Color) -> void:
	var mesh := CylinderMesh.new()
	mesh.top_radius = radius
	mesh.bottom_radius = radius
	mesh.height = height
	var visual := MeshInstance3D.new()
	visual.mesh = mesh
	visual.position = pos
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	visual.material_override = mat
	add_child(visual)


func box_rotated(pos: Vector3, size: Vector3, color: Color, rotation: Vector3) -> void:
	var mesh := BoxMesh.new()
	mesh.size = size
	var visual := MeshInstance3D.new()
	visual.mesh = mesh
	visual.position = pos
	visual.rotation = rotation
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = 0.94
	visual.material_override = mat
	add_child(visual)

func cornfield(origin: Vector3, rows: int, plants_per_row: int, side: int) -> void:
	var stalk_mesh := CylinderMesh.new()
	stalk_mesh.top_radius = 0.045
	stalk_mesh.bottom_radius = 0.095
	stalk_mesh.height = 2.25
	var leaf_mesh := BoxMesh.new()
	leaf_mesh.size = Vector3(1.0, 0.075, 0.12)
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
	add_child(stalks)
	var leaves := MultiMeshInstance3D.new()
	leaves.multimesh = leaf_mm
	var leaf_mat := StandardMaterial3D.new()
	leaf_mat.albedo_color = Color(0.34, 0.43, 0.16)
	leaf_mat.roughness = 1.0
	leaves.material_override = leaf_mat
	add_child(leaves)

func dense_farm_forest() -> void:
	# Instanced tree layers create a thick, irregular wall of woods without hundreds of scene nodes.
	var rng := RandomNumberGenerator.new()
	rng.seed = 483920
	var trunk_mesh := CylinderMesh.new()
	trunk_mesh.top_radius = 0.22
	trunk_mesh.bottom_radius = 0.48
	trunk_mesh.height = 8.0
	var pine_mesh := CylinderMesh.new()
	pine_mesh.bottom_radius = 3.4
	pine_mesh.top_radius = 0.12
	pine_mesh.height = 8.5
	var crown_mesh := SphereMesh.new()
	crown_mesh.radius = 3.2
	crown_mesh.height = 6.2
	var shrub_mesh := SphereMesh.new()
	shrub_mesh.radius = 1.0
	shrub_mesh.height = 1.8
	var trunks := MultiMesh.new()
	trunks.transform_format = MultiMesh.TRANSFORM_3D
	trunks.mesh = trunk_mesh
	var pines := MultiMesh.new()
	pines.transform_format = MultiMesh.TRANSFORM_3D
	pines.mesh = pine_mesh
	var crowns := MultiMesh.new()
	crowns.transform_format = MultiMesh.TRANSFORM_3D
	crowns.mesh = crown_mesh
	var shrubs := MultiMesh.new()
	shrubs.transform_format = MultiMesh.TRANSFORM_3D
	shrubs.mesh = shrub_mesh
	var tree_positions: Array[Vector3] = []
	for i in range(310):
		var px := rng.randf_range(-57.0, 57.0)
		var pz := rng.randf_range(-54.0, 57.0)
		var normalized := Vector2(px / 58.0, pz / 57.0).length()
		if normalized > 1.0 or normalized < 0.43:
			continue
		# Preserve the farmhouse lane and crop rows as a narrow, readable opening.
		if absf(px + 17.0) < 5.0 and pz > -10.0 and pz < 58.0:
			continue
		if px > -29.0 and px < -6.0 and pz > -13.0 and pz < 49.0:
			continue
		var clear := false
		for building_pos in [Vector2(-17, -13), Vector2(18, -18), Vector2(28, 15), Vector2(-25, 19), Vector2(-36, -30)]:
			if Vector2(px - building_pos.x, pz - building_pos.y).length() < 7.5:
				clear = true
				break
		if clear:
			continue
		tree_positions.append(FARM + Vector3(px, 0, pz))
	trunks.instance_count = tree_positions.size()
	pines.instance_count = tree_positions.size()
	crowns.instance_count = tree_positions.size()
	for i in range(tree_positions.size()):
		var p: Vector3 = tree_positions[i]
		var scale := rng.randf_range(0.82, 1.35)
		var yaw := rng.randf_range(0.0, TAU)
		var basis := Basis.IDENTITY.rotated(Vector3.UP, yaw).scaled(Vector3(scale, scale, scale))
		trunks.set_instance_transform(i, Transform3D(basis.scaled(Vector3(0.48, 1.0, 0.48)), p + Vector3(0, 4.0 * scale, 0)))
		if i % 3 == 0:
			crowns.set_instance_transform(i, Transform3D(basis.scaled(Vector3(1.0, 1.0, 1.0)), p + Vector3(0, 8.0 * scale, 0)))
			pines.set_instance_transform(i, Transform3D(Basis.IDENTITY, Vector3(0, -1000, 0)))
		else:
			pines.set_instance_transform(i, Transform3D(basis, p + Vector3(0, 8.0 * scale, 0)))
			crowns.set_instance_transform(i, Transform3D(Basis.IDENTITY, Vector3(0, -1000, 0)))
	var trunk_node := MultiMeshInstance3D.new()
	trunk_node.multimesh = trunks
	var bark := StandardMaterial3D.new()
	bark.albedo_color = Color(0.18, 0.14, 0.095)
	bark.roughness = 1.0
	trunk_node.material_override = bark
	add_child(trunk_node)
	var pine_node := MultiMeshInstance3D.new()
	pine_node.multimesh = pines
	var pine_mat := StandardMaterial3D.new()
	pine_mat.albedo_color = Color(0.075, 0.14, 0.095)
	pine_mat.roughness = 1.0
	pine_node.material_override = pine_mat
	add_child(pine_node)
	var crown_node := MultiMeshInstance3D.new()
	crown_node.multimesh = crowns
	var crown_mat := StandardMaterial3D.new()
	crown_mat.albedo_color = Color(0.13, 0.20, 0.12)
	crown_mat.roughness = 1.0
	crown_node.material_override = crown_mat
	add_child(crown_node)
	shrubs.instance_count = 190
	for i in range(shrubs.instance_count):
		var p := tree_positions[rng.randi_range(0, tree_positions.size() - 1)]
		var sc := rng.randf_range(1.0, 2.0)
		shrubs.set_instance_transform(i, Transform3D(Basis.IDENTITY.scaled(Vector3(sc, sc, sc)), p + Vector3(rng.randf_range(-4, 4), 0.8, rng.randf_range(-4, 4))))
	var shrub_node := MultiMeshInstance3D.new()
	shrub_node.multimesh = shrubs
	var shrub_mat := StandardMaterial3D.new()
	shrub_mat.albedo_color = Color(0.16, 0.23, 0.12)
	shrub_mat.roughness = 1.0
	shrub_node.material_override = shrub_mat
	add_child(shrub_node)
	# Ground cover: irregular grass clumps with muted, natural color variation.
	var grass_mesh := SphereMesh.new()
	grass_mesh.radius = 0.42
	grass_mesh.height = 0.5
	var grass_mm := MultiMesh.new()
	grass_mm.transform_format = MultiMesh.TRANSFORM_3D
	grass_mm.mesh = grass_mesh
	grass_mm.instance_count = 460
	for i in range(grass_mm.instance_count):
		var gx := rng.randf_range(-55, 55)
		var gz := rng.randf_range(-53, 55)
		var gs := rng.randf_range(0.45, 1.4)
		grass_mm.set_instance_transform(i, Transform3D(Basis.IDENTITY.scaled(Vector3(gs, gs * 0.6, gs)), FARM + Vector3(gx, 0.12, gz)))
	var grass_node := MultiMeshInstance3D.new()
	grass_node.multimesh = grass_mm
	var grass_mat := StandardMaterial3D.new()
	grass_mat.albedo_color = Color(0.24, 0.31, 0.15)
	grass_mat.roughness = 1.0
	grass_node.material_override = grass_mat
	add_child(grass_node)
