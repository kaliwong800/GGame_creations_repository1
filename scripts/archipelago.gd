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
	e.ambient_light_color = Color(0.48, 0.59, 0.66)
	e.ambient_light_energy = 0.78
	e.reflected_light_source = Environment.REFLECTION_SOURCE_BG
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
	# Corner landmasses are scaled to roughly 75% of the central island footprint.
	blob("CentralCityIsland", Vector3.ZERO, 86.0, 72.0, 1)
	blob("FarmTownIsland", FARM, 64.5, 54.0, 2)
	blob("FutureCityIsland", FUTURE, 64.5, 54.0, 3)
	blob("DragonIsland_LOCKED_UNDESIGNED", DRAGON, 64.5, 54.0, 4)
	blob("CrashMarshIsland", MARSH, 64.5, 54.0, 5)
	# Broad natural land bridges overlap both shorelines to avoid narrow gaps at island joins.
	land_bridge(FARM, 72.0, 22.0)
	land_bridge(FUTURE, 72.0, 22.0)
	land_bridge(DRAGON, 72.0, 22.0)
	land_bridge(MARSH, 72.0, 22.0)


func land_bridge(destination: Vector3, bridge_length: float, bridge_width: float) -> void:
	var delta := destination
	var angle := atan2(delta.x, delta.z)
	var midpoint := delta * 0.5
	var body := StaticBody3D.new()
	body.name = "OrganicLandBridge"
	body.position = midpoint + Vector3(0, -0.05, 0)
	body.rotation.y = angle
	add_child(body)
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
	var material := StandardMaterial3D.new()
	material.albedo_color = Color(0.25, 0.31, 0.19)
	material.roughness = 0.98
	material.cull_mode = BaseMaterial3D.CULL_DISABLED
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
	var segments := 64
	var rings := 12
	var faces := PackedVector3Array()
	var center_vertex := Vector3(0, 0.0, 0)
	var ring_points: Array[PackedVector3Array] = []
	for ring in range(1, rings + 1):
		var points := PackedVector3Array()
		var t := float(ring) / float(rings)
		for i in range(segments):
			var angle := TAU * float(i) / float(segments)
			var lobe := 1.0 + 0.13 * sin(angle * 3.0 + float(seed_value) * 0.37) + 0.075 * sin(angle * 5.0 + 1.4) + 0.035 * cos(angle * 7.0 + float(seed_value))
			var radius := t * lobe
			var edge_drop := pow(maxf(0.0, (t - 0.78) / 0.22), 1.35) * 2.5
			var rolling := (sin(angle * 2.0 + float(seed_value)) * 0.48 + cos(angle * 4.0 - 0.6) * 0.22) * t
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
		var lobe := 1.0 + 0.13 * sin(angle * 3.0 + float(seed_value) * 0.37) + 0.075 * sin(angle * 5.0 + 1.4) + 0.035 * cos(angle * 7.0 + float(seed_value))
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
	add_child(body)
	var land := MeshInstance3D.new()
	land.mesh = land_mesh
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(0.28, 0.34, 0.20) if label != "CrashMarshIsland" else Color(0.16, 0.22, 0.15)
	mat.roughness = 0.96
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	land.material_override = mat
	body.add_child(land)
	var collision := CollisionShape3D.new()
	var shape := ConcavePolygonShape3D.new()
	shape.set_faces(faces)
	collision.shape = shape
	body.add_child(collision)
	# Low-cost shoreline boulders break up the repeated silhouette and add natural scale.
	var rock_mesh := SphereMesh.new()
	rock_mesh.radius = 1.0
	rock_mesh.height = 1.35
	var rocks := MultiMesh.new()
	rocks.transform_format = MultiMesh.TRANSFORM_3D
	rocks.mesh = rock_mesh
	rocks.instance_count = 28
	for i in range(rocks.instance_count):
		var angle := TAU * float(i) / float(rocks.instance_count) + rng.randf_range(-0.12, 0.12)
		var lobe := 1.0 + 0.13 * sin(angle * 3.0 + float(seed_value) * 0.37) + 0.075 * sin(angle * 5.0 + 1.4)
		var scale := rng.randf_range(0.65, 1.55)
		var rock_pos := Vector3(cos(angle) * rx * lobe * 0.94, -0.15, sin(angle) * rz * lobe * 0.94)
		var rock_basis := Basis.IDENTITY.rotated(Vector3.UP, rng.randf_range(0.0, TAU)).scaled(Vector3(scale * 1.35, scale * 0.72, scale))
		rocks.set_instance_transform(i, Transform3D(rock_basis, rock_pos))
	var rock_node := MultiMeshInstance3D.new()
	rock_node.multimesh = rocks
	var rock_mat := StandardMaterial3D.new()
	rock_mat.albedo_color = Color(0.18, 0.23, 0.19) if label != "CrashMarshIsland" else Color(0.11, 0.16, 0.13)
	rock_mat.roughness = 0.98
	rock_node.material_override = rock_mat
	body.add_child(rock_node)

func city(origin: Vector3, grid: int, spacing: float, radius: float, seed_value: int) -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_value
	var window_transforms: Array[Transform3D] = []
	for x in range(-grid, grid + 1):
		for z in range(-grid, grid + 1):
			var px := x * spacing + rng.randf_range(-1.8, 1.8)
			var pz := z * spacing + rng.randf_range(-1.8, 1.8)
			if Vector2(px, pz).length() > radius or Vector2(px, pz).length() < 12:
				continue
			var h := rng.randf_range(8, 34)
			if rng.randf() < 0.16:
				h = rng.randf_range(38, 58)
			var dimensions := Vector3(rng.randf_range(5, 8), h, rng.randf_range(5, 8))
			building(origin + Vector3(px, h * 0.5, pz), dimensions, rng.randf())
			# One shared glass-window batch keeps facade detail inexpensive on mobile.
			var floors := maxi(1, int(h / 3.8))
			for floor_index in range(floors):
				var window_y := h * 0.5 - 2.0 - float(floor_index) * 3.8
				if window_y < -h * 0.5 + 0.8:
					continue
				for side in [-1.0, 1.0]:
					for column in [-1.0, 1.0]:
						var window_pos := origin + Vector3(px + column * dimensions.x * 0.23, window_y, pz + side * (dimensions.z * 0.5 + 0.045))
						window_transforms.append(Transform3D(Basis.IDENTITY, window_pos))
	if not window_transforms.is_empty():
		var pane_mesh := BoxMesh.new()
		pane_mesh.size = Vector3(1.15, 1.65, 0.075)
		var panes := MultiMesh.new()
		panes.transform_format = MultiMesh.TRANSFORM_3D
		panes.mesh = pane_mesh
		panes.instance_count = window_transforms.size()
		for i in range(window_transforms.size()):
			panes.set_instance_transform(i, window_transforms[i])
		var pane_node := MultiMeshInstance3D.new()
		pane_node.name = "InstancedGlassFacadeWindows"
		pane_node.multimesh = panes
		var glass := StandardMaterial3D.new()
		glass.albedo_color = Color(0.12, 0.48, 0.56, 0.88)
		glass.metallic = 0.48
		glass.roughness = 0.19
		glass.emission_enabled = true
		glass.emission = Color(0.015, 0.09, 0.12)
		glass.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		pane_node.material_override = glass
		add_child(pane_node)

func building(pos: Vector3, size: Vector3, variation: float) -> void:
	var body := StaticBody3D.new()
	body.position = pos
	add_child(body)
	var visual := MeshInstance3D.new()
	visual.mesh = rounded_box_mesh(size, 0.62)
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
	# Worn farm lane from the main farmhouse toward the fog line.
	box(FARM + Vector3(-17, 0.13, 18), Vector3(5.2, 0.18, 62), Color(0.31, 0.28, 0.21))
	# Existing silo, now surrounded by the new tree line rather than open empty ground.
	cylinder(FARM + Vector3(-36, 5, -30), 3.2, 10, Color(0.55, 0.56, 0.48), true)
	# Corn rows flank the lane all the way toward the fog.
	cornfield(FARM + Vector3(-25, 0, 18), 5, 29, -1)
	cornfield(FARM + Vector3(-9, 0, 18), 5, 29, 1)
	dense_farm_forest()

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
			surface.add_vertex(rings[ring_index + 1][next])
			surface.add_vertex(rings[ring_index + 1][i])
			surface.add_vertex(rings[ring_index][i])
			surface.add_vertex(rings[ring_index][next])
			surface.add_vertex(rings[ring_index + 1][next])
	var top_center := Vector3(0, half.y, 0)
	var bottom_center := Vector3(0, -half.y, 0)
	for i in range(8):
		var next := (i + 1) % 8
		surface.add_vertex(top_center)
		surface.add_vertex(rings[3][i])
		surface.add_vertex(rings[3][next])
		surface.add_vertex(bottom_center)
		surface.add_vertex(rings[0][next])
		surface.add_vertex(rings[0][i])
	surface.generate_normals()
	return surface.commit()

func box(pos: Vector3, size: Vector3, color: Color) -> void:
	# Solid world props must share the visual transform and have matching collision.
	var body := StaticBody3D.new()
	body.position = pos
	add_child(body)
	var visual := MeshInstance3D.new()
	visual.mesh = rounded_box_mesh(size, 0.18)
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = 0.9
	visual.material_override = mat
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
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	visual.material_override = mat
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
	add_child(body)
	var visual := MeshInstance3D.new()
	visual.mesh = rounded_box_mesh(size, 0.18)
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = 0.94
	visual.material_override = mat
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
