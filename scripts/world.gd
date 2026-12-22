extends Node3D

const PLAYER_SCRIPT = preload("res://scripts/player.gd")
const ZOMBIE_SCRIPT = preload("res://scripts/zombie.gd")

func _ready() -> void:
	_build_environment()
	_build_island()
	_build_city()
	_spawn_player()
	_spawn_zombies()

func _build_environment() -> void:
	var env := WorldEnvironment.new()
	var e := Environment.new()
	e.background_mode = Environment.BG_SKY
	e.sky = Sky.new()
	e.sky.sky_material = ProceduralSkyMaterial.new()
	e.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	e.ambient_light_color = Color(0.48, 0.57, 0.68)
	e.ambient_light_energy = 0.7
	e.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.environment = e
	add_child(env)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-48, -32, 0)
	sun.light_energy = 1.15
	sun.shadow_enabled = true
	add_child(sun)

func _build_island() -> void:
	var island := StaticBody3D.new()
	island.name = "StarterIsland"
	add_child(island)
	var mesh := CylinderMesh.new()
	mesh.top_radius = 58.0
	mesh.bottom_radius = 66.0
	mesh.height = 7.0
	mesh.radial_segments = 48
	var ground := MeshInstance3D.new()
	ground.mesh = mesh
	ground.position.y = -3.5
	var material := StandardMaterial3D.new()
	material.albedo_color = Color(0.20, 0.29, 0.19)
	material.roughness = 0.96
	ground.material_override = material
	island.add_child(ground)
	var shape := CylinderShape3D.new()
	shape.radius = 62.0
	shape.height = 7.0
	var collision := CollisionShape3D.new()
	collision.shape = shape
	collision.position.y = -3.5
	island.add_child(collision)
	var water := MeshInstance3D.new()
	var water_mesh := PlaneMesh.new()
	water_mesh.size = Vector2(600, 600)
	water.mesh = water_mesh
	water.position.y = -7.1
	var water_mat := StandardMaterial3D.new()
	water_mat.albedo_color = Color(0.025, 0.16, 0.22)
	water_mat.roughness = 0.24
	water_mat.metallic = 0.12
	water.material_override = water_mat
	add_child(water)

func _build_city() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 84127
	for x in range(-4, 5):
		for z in range(-4, 5):
			var px := float(x) * 11.0 + rng.randf_range(-1.8, 1.8)
			var pz := float(z) * 11.0 + rng.randf_range(-1.8, 1.8)
			if Vector2(px, pz).length() > 49.0 or Vector2(px, pz).length() < 10.0:
				continue
			var h := rng.randf_range(8.0, 34.0)
			if rng.randf() < 0.16:
				h = rng.randf_range(38.0, 58.0)
			_add_building(Vector3(px, h * 0.5, pz), Vector3(rng.randf_range(5.0, 8.0), h, rng.randf_range(5.0, 8.0)), rng.randf())

func _add_building(pos: Vector3, dimensions: Vector3, variation: float) -> void:
	var body := StaticBody3D.new()
	body.position = pos
	add_child(body)
	var box := BoxMesh.new()
	box.size = dimensions
	var building := MeshInstance3D.new()
	building.mesh = box
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(0.12 + variation * 0.12, 0.17 + variation * 0.12, 0.22 + variation * 0.16)
	mat.metallic = 0.55
	mat.roughness = 0.32
	building.material_override = mat
	body.add_child(building)
	var shape := BoxShape3D.new()
	shape.size = dimensions
	var collision := CollisionShape3D.new()
	collision.shape = shape
	body.add_child(collision)
	# Repeated facade bands provide a readable futuristic skyline without expensive geometry.
	for level in range(1, int(dimensions.y / 4.0)):
		var band := MeshInstance3D.new()
		var band_mesh := BoxMesh.new()
		band_mesh.size = Vector3(dimensions.x * 1.015, 0.12, dimensions.z * 1.015)
		band.mesh = band_mesh
		band.position.y = -dimensions.y * 0.5 + float(level) * 4.0
		var band_mat := StandardMaterial3D.new()
		band_mat.albedo_color = Color(0.08, 0.55, 0.62)
		band_mat.emission_enabled = true
		band_mat.emission = Color(0.025, 0.18, 0.22)
		band.material_override = band_mat
		body.add_child(band)

func _spawn_player() -> void:
	var player := CharacterBody3D.new()
	player.name = "Player"
	player.set_script(PLAYER_SCRIPT)
	player.position = Vector3(0, 2, 5)
	add_child(player)

func _spawn_zombies() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 991
	for i in range(12):
		var zombie := CharacterBody3D.new()
		zombie.name = "Zombie_%02d" % i
		zombie.set_script(ZOMBIE_SCRIPT)
		zombie.position = Vector3(rng.randf_range(-38, 38), 1, rng.randf_range(-38, 38))
		if Vector2(zombie.position.x, zombie.position.z).length() > 48:
			zombie.position = Vector3(18, 1, -18)
		add_child(zombie)
