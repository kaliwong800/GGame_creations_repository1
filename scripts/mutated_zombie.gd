extends CharacterBody3D

@export var move_speed := 2.25
@export var max_health := 135
var health := 135
var gravity := 18.0
var target: Node3D
var attack_cooldown := 0.0

func _ready() -> void:
 health = max_health
 var mesh := CapsuleMesh.new()
 mesh.radius = 0.46
 mesh.height = 1.9
 var visual := MeshInstance3D.new()
 visual.mesh = mesh
 visual.position.y = 0.95
 var material := StandardMaterial3D.new()
 material.albedo_color = Color(0.35, 0.29, 0.16)
 material.roughness = 0.98
 visual.material_override = material
 add_child(visual)
 var collider := CollisionShape3D.new()
 var shape := CapsuleShape3D.new()
 shape.radius = 0.46
 shape.height = 1.9
 collider.shape = shape
 collider.position.y = 0.95
 add_child(collider)
 target = get_tree().get_first_node_in_group("player")

func take_damage(amount: int) -> void:
 health = maxi(0, health - amount)
 if health <= 0:
  queue_free()

func _physics_process(delta: float) -> void:
 attack_cooldown = maxf(0.0, attack_cooldown - delta)
 if target == null:
  target = get_tree().get_first_node_in_group("player")
 if not is_on_floor():
  velocity.y -= gravity * delta
 if target != null:
  var offset := target.global_position - global_position
  offset.y = 0
  if offset.length() > 1.8:
   var direction := offset.normalized()
   velocity.x = direction.x * move_speed
   velocity.z = direction.z * move_speed
   look_at(global_position + direction, Vector3.UP)
  else:
   velocity.x = move_toward(velocity.x, 0.0, 6.5 * delta)
   velocity.z = move_toward(velocity.z, 0.0, 6.5 * delta)
   if attack_cooldown <= 0.0 and target.has_method("take_damage"):
    target.take_damage(11)
    attack_cooldown = 1.1
 move_and_slide()
