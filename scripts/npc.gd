extends CharacterBody3D

@export var walk_speed := 1.15
var gravity := 18.0
var destination := Vector3.ZERO
var wait_time := 0.0
var rng := RandomNumberGenerator.new()

func _ready() -> void:
	rng.randomize()
	var capsule := CapsuleMesh.new()
	capsule.radius = 0.32
	capsule.height = 1.65
	var visual := MeshInstance3D.new()
	visual.mesh = capsule
	visual.position.y = 0.82
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(0.76, 0.83, 0.80)
	mat.roughness = 0.78
	visual.material_override = mat
	add_child(visual)
	var collider := CollisionShape3D.new()
	var shape := CapsuleShape3D.new()
	shape.radius = 0.32
	shape.height = 1.65
	collider.shape = shape
	collider.position.y = 0.82
	add_child(collider)
	_pick_destination()

func _physics_process(delta: float) -> void:
	if not is_on_floor():
		velocity.y -= gravity * delta
	if wait_time > 0.0:
		wait_time -= delta
		velocity.x = move_toward(velocity.x, 0.0, walk_speed * delta * 2.0)
		velocity.z = move_toward(velocity.z, 0.0, walk_speed * delta * 2.0)
	else:
		var offset := destination - global_position
		offset.y = 0.0
		if offset.length() < 1.2:
			wait_time = rng.randf_range(1.5, 4.5)
			_pick_destination()
		else:
			var direction := offset.normalized()
			velocity.x = direction.x * walk_speed
			velocity.z = direction.z * walk_speed
			look_at(global_position + direction, Vector3.UP)
	move_and_slide()

func _pick_destination() -> void:
	destination = global_position + Vector3(rng.randf_range(-5.0, 5.0), 0, rng.randf_range(-5.0, 5.0))
