extends CharacterBody3D

@export var move_speed := 6.0
@export var sprint_speed := 9.0
@export var look_sensitivity := 0.003
var gravity := 18.0
var camera_pivot: Node3D
var camera: Camera3D
var weapon_mode := "knife"
var knife_model: Node3D
var pistol_model: Node3D
var hud_label: Label
var health := 100
var attack_cooldown := 0.0
var look_touch_id := -1
var respawn_position := Vector3.ZERO
var map_sync_timer := 0.0

func _ready() -> void:
 _ensure_input_actions()
 add_to_group("player")
 respawn_position = global_position
 var capsule := CapsuleMesh.new()
 capsule.radius = 0.42
 capsule.height = 1.9
 var visual := MeshInstance3D.new()
 visual.mesh = capsule
 var mat := StandardMaterial3D.new()
 mat.albedo_color = Color(0.20, 0.34, 0.40)
 mat.roughness = 0.72
 visual.material_override = mat
 visual.position.y = 0.95
 visual.visible = false
 add_child(visual)
 var collider := CollisionShape3D.new()
 var shape := CapsuleShape3D.new()
 shape.radius = 0.42
 shape.height = 1.9
 collider.shape = shape
 collider.position.y = 0.95
 add_child(collider)
 camera_pivot = Node3D.new()
 camera_pivot.position.y = 1.58
 add_child(camera_pivot)
 camera = Camera3D.new()
 camera.position = Vector3(0, 0, 0)
 camera.rotation = Vector3.ZERO
 camera.current = true
 camera_pivot.add_child(camera)
 _build_weapon_models()
 _build_hud()
 set_weapon("knife")
 Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

func _ensure_input_actions() -> void:
 var keys := {"move_forward": KEY_W, "move_back": KEY_S, "move_left": KEY_A, "move_right": KEY_D, "jump": KEY_SPACE, "sprint": KEY_SHIFT, "weapon_knife": KEY_1, "weapon_pistol": KEY_2, "interact": KEY_E}
 for action in keys:
  if not InputMap.has_action(action):
   InputMap.add_action(action, 0.2)
  var key_event := InputEventKey.new()
  key_event.physical_keycode = keys[action]
  InputMap.action_add_event(action, key_event)
 for action in ["move_forward", "move_back", "move_left", "move_right", "jump", "sprint", "attack", "interact"]:
  if not InputMap.has_action(action):
   InputMap.add_action(action, 0.2)
 var axes := [
  ["move_forward", JOY_AXIS_LEFT_Y, -1.0],
  ["move_back", JOY_AXIS_LEFT_Y, 1.0],
  ["move_left", JOY_AXIS_LEFT_X, -1.0],
  ["move_right", JOY_AXIS_LEFT_X, 1.0]
 ]
 for binding in axes:
  var motion := InputEventJoypadMotion.new()
  motion.axis = binding[1]
  motion.axis_value = binding[2]
  InputMap.action_add_event(binding[0], motion)
 var jump_button := InputEventJoypadButton.new()
 jump_button.button_index = JOY_BUTTON_A
 InputMap.action_add_event("jump", jump_button)
 var sprint_button := InputEventJoypadButton.new()
 sprint_button.button_index = JOY_BUTTON_LEFT_STICK
 InputMap.action_add_event("sprint", sprint_button)
 var knife_button := InputEventJoypadButton.new()
 knife_button.button_index = JOY_BUTTON_LEFT_SHOULDER
 InputMap.action_add_event("weapon_knife", knife_button)
 var pistol_button := InputEventJoypadButton.new()
 pistol_button.button_index = JOY_BUTTON_RIGHT_SHOULDER
 InputMap.action_add_event("weapon_pistol", pistol_button)
 var attack_button := InputEventJoypadButton.new()
 attack_button.button_index = JOY_BUTTON_B
 InputMap.action_add_event("attack", attack_button)
 var interact_button := InputEventJoypadButton.new()
 interact_button.button_index = JOY_BUTTON_X
 InputMap.action_add_event("interact", interact_button)
 var fire_mouse := InputEventMouseButton.new()
 fire_mouse.button_index = MOUSE_BUTTON_LEFT
 InputMap.action_add_event("attack", fire_mouse)

func _build_weapon_models() -> void:
 knife_model = Node3D.new()
 camera.add_child(knife_model)
 knife_model.position = Vector3(0.34, -0.28, -0.54)
 var blade := MeshInstance3D.new()
 var blade_mesh := BoxMesh.new()
 blade_mesh.size = Vector3(0.045, 0.018, 0.36)
 blade.mesh = blade_mesh
 blade.position = Vector3(0.0, 0.01, -0.19)
 var steel := StandardMaterial3D.new()
 steel.albedo_color = Color(0.68, 0.76, 0.76)
 steel.metallic = 0.82
 steel.roughness = 0.24
 blade.material_override = steel
 knife_model.add_child(blade)
 var grip := MeshInstance3D.new()
 var grip_mesh := BoxMesh.new()
 grip_mesh.size = Vector3(0.06, 0.045, 0.17)
 grip.mesh = grip_mesh
 grip.position = Vector3(0.0, -0.005, 0.075)
 var dark := StandardMaterial3D.new()
 dark.albedo_color = Color(0.075, 0.11, 0.10)
 dark.roughness = 0.84
 grip.material_override = dark
 knife_model.add_child(grip)
 pistol_model = Node3D.new()
 camera.add_child(pistol_model)
 pistol_model.position = Vector3(0.34, -0.30, -0.58)
 var slide := MeshInstance3D.new()
 var slide_mesh := BoxMesh.new()
 slide_mesh.size = Vector3(0.09, 0.09, 0.29)
 slide.mesh = slide_mesh
 slide.position = Vector3(0, 0.035, -0.08)
 slide.material_override = steel
 pistol_model.add_child(slide)
 var barrel := MeshInstance3D.new()
 var barrel_mesh := CylinderMesh.new()
 barrel_mesh.top_radius = 0.025
 barrel_mesh.bottom_radius = 0.025
 barrel_mesh.height = 0.22
 barrel.mesh = barrel_mesh
 barrel.rotation.x = PI / 2.0
 barrel.position = Vector3(0, 0.035, -0.29)
 barrel.material_override = steel
 pistol_model.add_child(barrel)
 var handle := MeshInstance3D.new()
 var handle_mesh := BoxMesh.new()
 handle_mesh.size = Vector3(0.075, 0.16, 0.095)
 handle.mesh = handle_mesh
 handle.position = Vector3(0, -0.085, 0.015)
 handle.material_override = dark
 pistol_model.add_child(handle)

func _style_button(button: Button) -> void:
 button.custom_minimum_size = Vector2(58, 48)
 button.focus_mode = Control.FOCUS_NONE
 button.add_theme_font_size_override("font_size", 13)
 var normal := StyleBoxFlat.new()
 normal.bg_color = Color(0.025, 0.17, 0.14, 0.86)
 normal.border_color = Color(0.48, 0.94, 0.78, 0.9)
 normal.set_border_width_all(1)
 normal.set_corner_radius_all(12)
 normal.shadow_color = Color(0, 0, 0, 0.3)
 normal.shadow_size = 5
 button.add_theme_stylebox_override("normal", normal)
 var pressed := normal.duplicate() as StyleBoxFlat
 pressed.bg_color = Color(0.12, 0.42, 0.28, 0.95)
 button.add_theme_stylebox_override("pressed", pressed)

func _make_hold_button(parent: Control, label: String, action: String) -> Button:
 var button := Button.new()
 button.text = label
 _style_button(button)
 button.button_down.connect(func(): Input.action_press(action))
 button.button_up.connect(func(): Input.action_release(action))
 parent.add_child(button)
 return button

func _build_hud() -> void:
 var layer := CanvasLayer.new()
 layer.layer = 10
 add_child(layer)
 var root := Control.new()
 root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
 root.mouse_filter = Control.MOUSE_FILTER_PASS
 layer.add_child(root)
 hud_label = Label.new()
 hud_label.position = Vector2(18, 16)
 hud_label.add_theme_font_size_override("font_size", 16)
 hud_label.add_theme_color_override("font_color", Color(0.84, 1.0, 0.91))
 hud_label.text = "HEALTH 100  ·  KNIFE"
 root.add_child(hud_label)
 var pad := GridContainer.new()
 pad.columns = 3
 pad.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_LEFT)
 pad.position = Vector2(14, -166)
 pad.size = Vector2(194, 154)
 root.add_child(pad)
 for label in ["", "W", "", "A", "S", "D"]:
  if label == "":
   var spacer := Control.new()
   spacer.custom_minimum_size = Vector2(58, 48)
   pad.add_child(spacer)
  else:
   _make_hold_button(pad, label, {"W":"move_forward", "A":"move_left", "S":"move_back", "D":"move_right"}[label])
 var actions := VBoxContainer.new()
 actions.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_RIGHT)
 actions.position = Vector2(-196, -220)
 actions.size = Vector2(180, 208)
 actions.add_theme_constant_override("separation", 7)
 root.add_child(actions)
 var weapons := HBoxContainer.new()
 weapons.add_theme_constant_override("separation", 6)
 actions.add_child(weapons)
 var knife_button := Button.new()
 knife_button.text = "KNIFE"
 _style_button(knife_button)
 knife_button.pressed.connect(func(): set_weapon("knife"))
 weapons.add_child(knife_button)
 var pistol_button := Button.new()
 pistol_button.text = "PISTOL"
 _style_button(pistol_button)
 pistol_button.pressed.connect(func(): set_weapon("pistol"))
 weapons.add_child(pistol_button)
 var attack_button := Button.new()
 attack_button.text = "ATTACK"
 _style_button(attack_button)
 attack_button.custom_minimum_size = Vector2(122, 52)
 attack_button.pressed.connect(attack)
 actions.add_child(attack_button)
 _make_hold_button(actions, "JUMP", "jump")
 _make_hold_button(actions, "SPRINT", "sprint")
 _make_hold_button(actions, "USE / DOOR", "interact")

func set_weapon(mode: String) -> void:
 weapon_mode = mode
 if is_instance_valid(knife_model):
  knife_model.visible = mode == "knife"
 if is_instance_valid(pistol_model):
  pistol_model.visible = mode == "pistol"
 if is_instance_valid(hud_label):
  hud_label.text = "HEALTH %d  ·  %s" % [health, mode.to_upper()]

func attack() -> void:
 if attack_cooldown > 0.0 or not is_instance_valid(camera):
  return
 attack_cooldown = 0.42 if weapon_mode == "pistol" else 0.62
 var reach := 70.0 if weapon_mode == "pistol" else 2.6
 var origin := camera.global_position
 var target_point := origin - camera.global_transform.basis.z * reach
 var query := PhysicsRayQueryParameters3D.create(origin, target_point)
 query.exclude = [get_rid()]
 var result := get_world_3d().direct_space_state.intersect_ray(query)
 if not result.is_empty():
  var victim: Object = result.get("collider")
  if victim != null and victim.has_method("take_damage"):
   victim.take_damage(42 if weapon_mode == "pistol" else 35)

func take_damage(amount: int) -> void:
 if health <= 0:
  return
 health = maxi(0, health - amount)
 if is_instance_valid(hud_label):
  hud_label.text = "HEALTH %d  ·  %s" % [health, weapon_mode.to_upper()]
 if health <= 0:
  await get_tree().create_timer(1.0).timeout
  if not is_inside_tree():
   return
  health = 100
  velocity = Vector3.ZERO
  global_position = respawn_position
  if is_instance_valid(hud_label):
   hud_label.text = "HEALTH 100  ·  RESPAWNED"

func _unhandled_input(event: InputEvent) -> void:
 if event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
  _look(event.relative)
 elif event is InputEventMouseButton and event.pressed:
  if event.button_index == MOUSE_BUTTON_LEFT:
   Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
 elif event is InputEventKey and event.pressed and event.keycode == KEY_ESCAPE:
  Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
 elif event is InputEventScreenTouch:
  if event.pressed and event.position.x > get_viewport().get_visible_rect().size.x * 0.34:
   look_touch_id = event.index
  elif not event.pressed and event.index == look_touch_id:
   look_touch_id = -1
 elif event is InputEventScreenDrag and event.index == look_touch_id:
  _look(event.relative)

func _look(relative: Vector2) -> void:
 rotate_y(-relative.x * look_sensitivity)
 camera_pivot.rotate_x(-relative.y * look_sensitivity)
 camera_pivot.rotation.x = clamp(camera_pivot.rotation.x, -1.15, 1.05)

func _process(delta: float) -> void:
 map_sync_timer += delta
 if map_sync_timer >= 0.12:
  map_sync_timer = 0.0
  if OS.has_feature("web"):
   var message := "window.parent.postMessage({type:'gore_island_player',x:%f,z:%f,yaw:%f},'*');" % [global_position.x, global_position.z, rotation.y]
   JavaScriptBridge.eval(message)

func _physics_process(delta: float) -> void:
 attack_cooldown = maxf(0.0, attack_cooldown - delta)
 if Input.is_action_just_pressed("weapon_knife"):
  set_weapon("knife")
 if Input.is_action_just_pressed("weapon_pistol"):
  set_weapon("pistol")
 if Input.is_action_just_pressed("attack"):
  attack()
 var input_dir := Input.get_vector("move_left", "move_right", "move_forward", "move_back")
 var direction := (transform.basis * Vector3(input_dir.x, 0, input_dir.y)).normalized()
 var speed := sprint_speed if Input.is_action_pressed("sprint") else move_speed
 velocity.x = direction.x * speed
 velocity.z = direction.z * speed
 if not is_on_floor():
  velocity.y -= gravity * delta
 else:
  velocity.y = 0.0
 if Input.is_action_just_pressed("jump") and is_on_floor():
  velocity.y = 7.0
 move_and_slide()
