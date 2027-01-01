extends Node3D

signal build_completed

var _box_meshes: Dictionary = {}
var _cylinder_meshes: Dictionary = {}

func _ready() -> void:
	await _build_courtyard()
	build_completed.emit()


func _build_courtyard() -> void:
	var stone := _material(Color(0.34, 0.32, 0.30), 0.92, 0.03)
	var pale_stone := _material(Color(0.54, 0.49, 0.42), 0.86, 0.08)
	var dark_stone := _material(Color(0.13, 0.13, 0.14), 0.96, 0.0)
	var gold := _material(Color(0.63, 0.45, 0.19), 0.34, 0.76)
	var wood := _material(Color(0.16, 0.085, 0.045), 0.78, 0.06)
	var iron := _material(Color(0.065, 0.075, 0.085), 0.42, 0.82)
	var water := _material(Color(0.12, 0.28, 0.34), 0.2, 0.28)
	water.emission_enabled = true
	water.emission = Color(0.025, 0.10, 0.14)
	water.emission_energy_multiplier = 0.18
	var torch_glow := _material(Color(1.0, 0.28, 0.055), 0.3, 0.0)
	torch_glow.emission_enabled = true
	torch_glow.emission = Color(1.0, 0.16, 0.025)
	torch_glow.emission_energy_multiplier = 1.3

	# One active room at a time: the courtyard is a separate, open-sky scene.
	_add_box("Courtyard stone foundation", Vector3(0.0, -0.55, 25.0), Vector3(44.0, 1.0, 56.0), stone, true)
	# Fine paving joints retain the limestone floor detail without hundreds of
	# individual tile nodes or unnecessary collision shapes.
	for z in range(0, 53, 4):
		_add_box("Courtyard paving joint", Vector3(0.0, 0.015, float(z)), Vector3(42.0, 0.035, 0.055), dark_stone)
		if z % 8 == 0:
			await get_tree().process_frame
	for x in range(-20, 21, 4):
		_add_box("Courtyard paving joint", Vector3(float(x), 0.015, 25.0), Vector3(0.055, 0.035, 54.0), dark_stone)
		if x % 8 == 0:
			await get_tree().process_frame

	# North portal connects to the throne room. The center bay remains open;
	# the room streamer supplies the clickable/touchable door interaction.
	_add_box("North courtyard wall west", Vector3(-14.0, 5.0, -3.0), Vector3(16.0, 10.0, 1.2), stone, true)
	_add_box("North courtyard wall east", Vector3(14.0, 5.0, -3.0), Vector3(16.0, 10.0, 1.2), stone, true)
	for x in [-6.0, 6.0]:
		_add_box("North portal pier", Vector3(x, 5.0, -3.0), Vector3(2.0, 10.0, 2.0), pale_stone, true)
	_add_box("North portal lintel", Vector3(0.0, 10.25, -3.0), Vector3(14.0, 1.2, 2.0), pale_stone)
	_add_box("North portal upper infill", Vector3(0.0, 12.0, -3.0), Vector3(14.0, 2.0, 1.2), stone)
	_add_box("Throne room oak door", Vector3(0.0, 4.8, -2.1), Vector3(10.0, 9.4, 0.35), wood)
	for x in [-3.2, -1.6, 1.6, 3.2]:
		_add_box("Throne room door iron strap", Vector3(x, 4.8, -2.32), Vector3(0.16, 8.0, 0.12), iron)
		_add_box("Throne room door inset panel", Vector3(x, 4.8, -2.3), Vector3(1.2, 7.8, 0.12), wood)
	for x in [-0.8, 0.8]:
		_add_box("Throne room door brass pull", Vector3(x, 5.1, -2.38), Vector3(0.22, 0.9, 0.12), gold)

	# High perimeter walls and a second gate close the courtyard into a secure keep.
	_add_box("West courtyard perimeter wall", Vector3(-22.0, 5.0, 25.0), Vector3(1.2, 10.0, 56.0), stone, true)
	_add_box("East courtyard perimeter wall", Vector3(22.0, 5.0, 25.0), Vector3(1.2, 10.0, 56.0), stone, true)
	_add_box("South courtyard wall west", Vector3(-14.0, 5.0, 53.0), Vector3(16.0, 10.0, 1.2), stone, true)
	_add_box("South courtyard wall east", Vector3(14.0, 5.0, 53.0), Vector3(16.0, 10.0, 1.2), stone, true)
	for x in [-6.0, 6.0]:
		_add_box("South outer gate pier", Vector3(x, 5.0, 53.0), Vector3(2.0, 10.0, 2.0), pale_stone, true)
	_add_box("South outer gate crown", Vector3(0.0, 10.25, 53.0), Vector3(14.0, 1.2, 2.0), pale_stone)
	_add_box("South outer gate oak leaves", Vector3(0.0, 4.8, 53.25), Vector3(10.0, 9.4, 0.32), wood)
	for x in [-3.0, -1.5, 1.5, 3.0]:
		_add_box("Outer gate iron strap", Vector3(x, 4.8, 53.0), Vector3(0.16, 8.0, 0.12), iron)
	_add_box("South upper wall infill", Vector3(0.0, 12.0, 53.0), Vector3(14.0, 2.0, 1.2), stone)

	# A connected arcade frames the open court. Columns are shared-mesh instances.
	for side in [-1.0, 1.0]:
		for z in [5.0, 15.0, 25.0, 35.0, 45.0]:
			_add_cylinder("Courtyard column base", Vector3(side * 17.0, 0.55, z), 0.88, 0.9, pale_stone)
			_add_cylinder("Courtyard full-height column", Vector3(side * 17.0, 5.0, z), 0.68, 8.2, stone)
			_add_cylinder("Courtyard column capital", Vector3(side * 17.0, 9.45, z), 0.95, 0.8, pale_stone)
			await get_tree().process_frame
		_add_box("Courtyard arcade entablature", Vector3(side * 17.0, 10.0, 25.0), Vector3(1.4, 0.75, 50.0), pale_stone)
		_add_box("Courtyard upper cornice", Vector3(side * 20.5, 9.6, 25.0), Vector3(1.1, 0.45, 54.0), pale_stone)

	# A tiered fountain anchors the center of the court; all pieces are decorative.
	_add_cylinder("Fountain lower plinth", Vector3(0.0, 0.35, 25.0), 4.0, 0.7, dark_stone)
	_add_cylinder("Fountain carved basin", Vector3(0.0, 0.85, 25.0), 3.45, 0.65, pale_stone)
	_add_cylinder("Fountain water surface", Vector3(0.0, 1.2, 25.0), 2.85, 0.06, water)
	_add_cylinder("Fountain center pedestal", Vector3(0.0, 2.0, 25.0), 0.72, 1.6, gold)
	_add_cylinder("Fountain crown", Vector3(0.0, 3.2, 25.0), 1.1, 0.42, pale_stone)
	_add_cylinder("Fountain upper spire", Vector3(0.0, 4.3, 25.0), 0.24, 1.9, gold, 0.08)

	# Four corner watchtowers, stone parapets and restrained heraldic color.
	for x in [-19.5, 19.5]:
		for z in [0.0, 50.0]:
			_add_cylinder("Courtyard corner tower shaft", Vector3(x, 5.0, z), 2.2, 10.0, dark_stone)
			_add_cylinder("Courtyard tower crown", Vector3(x, 10.25, z), 2.55, 0.7, pale_stone)
			_add_box("Tower crenellation", Vector3(x, 11.0, z), Vector3(4.8, 1.1, 4.8), stone)
	for x in [-19.5, 19.5]:
		for z in [8.0, 24.0, 40.0]:
			_add_box("Courtyard torch bracket", Vector3(x * 0.93, 6.0, z), Vector3(0.7, 0.22, 0.28), gold)
			_add_cylinder("Courtyard torch cup", Vector3(x * 0.93, 6.55, z), 0.24, 0.5, iron)
			_add_cylinder("Courtyard torch flame", Vector3(x * 0.93, 7.15, z), 0.18, 0.75, torch_glow, 0.02)
	for x in [-12.0, 12.0]:
		_add_box("Royal courtyard banner", Vector3(x, 7.2, 3.0), Vector3(2.6, 5.0, 0.18), _material(Color(0.20, 0.055, 0.12), 0.9, 0.0))
		_add_box("Banner gold lower hem", Vector3(x, 4.65, 2.9), Vector3(2.5, 0.16, 0.2), gold)

	print("[KingdomCourtyard] loaded=true static_collision_shell=true fountain=true arcade_columns=10")


func _material(color: Color, roughness: float, metallic: float) -> StandardMaterial3D:
	var material := StandardMaterial3D.new()
	material.albedo_color = color
	material.roughness = roughness
	material.metallic = metallic
	return material


func _box_mesh(size: Vector3) -> BoxMesh:
	var key := str(size)
	if _box_meshes.has(key):
		return _box_meshes[key] as BoxMesh
	var mesh := BoxMesh.new()
	mesh.size = size
	_box_meshes[key] = mesh
	return mesh


func _cylinder_mesh(radius: float, height: float, top_radius: float = -1.0) -> CylinderMesh:
	var upper_radius := radius if top_radius < 0.0 else top_radius
	var key := "%s:%s:%s" % [radius, height, upper_radius]
	if _cylinder_meshes.has(key):
		return _cylinder_meshes[key] as CylinderMesh
	var mesh := CylinderMesh.new()
	mesh.top_radius = upper_radius
	mesh.bottom_radius = radius
	mesh.height = height
	mesh.radial_segments = 32
	_cylinder_meshes[key] = mesh
	return mesh


func _add_box(node_name: String, position: Vector3, size: Vector3, material: Material, solid: bool = false) -> Node3D:
	var holder: Node3D = StaticBody3D.new() if solid else Node3D.new()
	holder.name = node_name
	holder.position = position
	add_child(holder)
	var visual := MeshInstance3D.new()
	visual.mesh = _box_mesh(size)
	visual.material_override = material
	holder.add_child(visual)
	if solid:
		var collider := CollisionShape3D.new()
		var shape := BoxShape3D.new()
		shape.size = size
		collider.shape = shape
		holder.add_child(collider)
	return holder


func _add_cylinder(node_name: String, position: Vector3, radius: float, height: float, material: Material, top_radius: float = -1.0) -> MeshInstance3D:
	var visual := MeshInstance3D.new()
	visual.name = node_name
	visual.mesh = _cylinder_mesh(radius, height, top_radius)
	visual.material_override = material
	visual.position = position
	add_child(visual)
	return visual
