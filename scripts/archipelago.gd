extends Node3D

const ZOMBIE_SCRIPT = preload("res://scripts/zombie.gd")
const FARM := Vector3(-145, 0, -125)
const FUTURE := Vector3(145, 0, -125)
const DRAGON := Vector3(-145, 0, 135)
const MARSH := Vector3(145, 0, 135)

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
	env.environment = e
	add_child(env)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-48, -32, 0)
	sun.light_energy = 1.15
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
	blob("FarmTownIsland", FARM, 61, 47, 2)
	blob("FutureCityIsland", FUTURE, 58, 46, 3)
	blob("DragonIsland_LOCKED_UNDESIGNED", DRAGON, 55, 48, 4)
	blob("CrashMarshIsland", MARSH, 67, 52, 5)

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
	house(FARM + Vector3(-17, 2, -13), Color(0.66, 0.55, 0.37))
	house(FARM + Vector3(18, 2, -18), Color(0.55, 0.48, 0.34))
	house(FARM + Vector3(28, 2, 15), Color(0.65, 0.61, 0.48))
	house(FARM + Vector3(-25, 2, 19), Color(0.48, 0.42, 0.30))
	for i in range(5):
		box(FARM + Vector3(-38 + i * 7, 0.25, 34), Vector3(5.5, 0.5, 13), Color(0.39, 0.43, 0.20))
	cylinder(FARM + Vector3(-36, 5, -30), 3.2, 10, Color(0.55, 0.56, 0.48))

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
	box(pos, Vector3(10, 4, 9), color)
	box(pos + Vector3(0, 2.7, 0), Vector3(11, 1.1, 10), Color(0.25, 0.23, 0.19))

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
