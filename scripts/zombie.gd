extends CharacterBody3D

@export var move_speed := 1.8
var gravity := 18.0
var target: Node3D
var attack_cooldown := 0.0

func _ready() -> void:
	# A layered humanoid silhouette replaces the single capsule placeholder.
	var clothing := StandardMaterial3D.new()
	clothing.albedo_color = Color(0.16, 0.20, 0.15)
	clothing.roughness = 0.96
	var torn_cloth := StandardMaterial3D.new()
	torn_cloth.albedo_color = Color(0.23, 0.25, 0.17)
	torn_cloth.roughness = 1.0
	var skin := StandardMaterial3D.new()
	skin.albedo_color = Color(0.34, 0.39, 0.27)
	skin.roughness = 0.92
	var dark := StandardMaterial3D.new()
	dark.albedo_color = Color(0.045, 0.055, 0.04)
	var torso := CapsuleMesh.new()
	torso.radius = 0.34
	torso.height = 0.98
	_add_part(torso, Vector3(0, 1.12, 0), clothing)
	var chest := SphereMesh.new()
	chest.radius = 0.38
	chest.height = 0.56
	_add_part(chest, Vector3(0, 1.48, 0), torn_cloth, Vector3(1.0, 0.82, 0.78))
	var head := SphereMesh.new()
	head.radius = 0.23
	head.height = 0.56
	_add_part(head, Vector3(0, 1.88, -0.015), skin, Vector3(0.92, 1.08, 0.92))
	var jaw := SphereMesh.new()
	jaw.radius = 0.16
	jaw.height = 0.20
	_add_part(jaw, Vector3(0, 1.75, 0.11), dark, Vector3(1.0, 0.7, 0.7))
	var limb := CapsuleMesh.new()
	limb.radius = 0.12
	limb.height = 0.72
	_add_part(limb, Vector3(-0.43, 1.12, 0.02), torn_cloth, Vector3(1.0, 1.0, 1.0), Vector3(0, 0, -0.48))
	_add_part(limb, Vector3(0.43, 1.18, 0.02), clothing, Vector3(1.0, 1.0, 1.0), Vector3(0, 0, 0.36))
	var leg := CapsuleMesh.new()
	leg.radius = 0.14
	leg.height = 0.78
	_add_part(leg, Vector3(-0.18, 0.42, 0), dark)
	_add_part(leg, Vector3(0.18, 0.42, 0), dark)
	var eye := SphereMesh.new()
	eye.radius = 0.035
	eye.height = 0.05
	_add_part(eye, Vector3(-0.085, 1.92, 0.19), dark)
	_add_part(eye, Vector3(0.085, 1.92, 0.19), dark)
	var collider := CollisionShape3D.new()
	var shape := CapsuleShape3D.new()
	shape.radius = 0.36
	shape.height = 1.95
	collider.shape = shape
	collider.position.y = 0.98
	add_child(collider)
	visual_range_setup()
	target = get_tree().get_first_node_in_group("player")

func _add_part(mesh: Mesh, local_position: Vector3, material: Material, part_scale: Vector3 = Vector3.ONE, part_rotation: Vector3 = Vector3.ZERO) -> void:
	var part := MeshInstance3D.new()
	part.mesh = mesh
	part.position = local_position
	part.scale = part_scale
	part.rotation = part_rotation
	part.material_override = material
	part.visibility_range_end = 110.0
	add_child(part)

func visual_range_setup() -> void:
	for child in get_children():
		if child is MeshInstance3D:
			child.visibility_range_end = 110.0

func _physics_process(delta: float) -> void:
	if target == null:
		target = get_tree().get_first_node_in_group("player")
	if not is_on_floor():
		velocity.y -= gravity * delta
	if target != null:
		var offset := target.global_position - global_position
		offset.y = 0
		if offset.length_squared() > 3600.0:
			velocity.x = move_toward(velocity.x, 0.0, 8.0 * delta)
			velocity.z = move_toward(velocity.z, 0.0, 8.0 * delta)
			move_and_slide()
			return
		if offset.length() > 1.7:
			var direction := offset.normalized()
			velocity.x = direction.x * move_speed
			velocity.z = direction.z * move_speed
			look_at(global_position + direction, Vector3.UP)
		else:
			velocity.x = move_toward(velocity.x, 0.0, 6.0 * delta)
			velocity.z = move_toward(velocity.z, 0.0, 6.0 * delta)
	move_and_slide()
