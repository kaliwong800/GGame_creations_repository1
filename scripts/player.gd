extends CharacterBody3D

class TouchHud extends Control:
	var move_vector := Vector2.ZERO
	var sprint_active := false
	var jump_active := false
	var map_position := Vector2.ZERO
	var map_yaw := 0.0

	func _draw() -> void:
		var size := get_viewport_rect().size
		var move_center := Vector2(size.x * 0.17, size.y * 0.78)
		draw_circle(move_center, 66.0, Color(0.025, 0.075, 0.065, 0.52))
		draw_arc(move_center, 66.0, 0.0, TAU, 48, Color(0.45, 0.78, 0.64, 0.7), 3.0)
		draw_circle(move_center + move_vector * 39.0, 26.0, Color(0.35, 0.78, 0.62, 0.78))
		var sprint_center := Vector2(size.x * 0.77, size.y * 0.82)
		var jump_center := Vector2(size.x * 0.91, size.y * 0.82)
		draw_circle(sprint_center, 40.0, Color(0.08, 0.16, 0.14, 0.68 if sprint_active else 0.48))
		draw_arc(sprint_center, 40.0, 0.0, TAU, 40, Color(0.45, 0.78, 0.64, 0.8), 2.5)
		draw_circle(jump_center, 40.0, Color(0.08, 0.16, 0.14, 0.78 if jump_active else 0.48))
		draw_arc(jump_center, 40.0, 0.0, TAU, 40, Color(0.45, 0.78, 0.64, 0.8), 2.5)
		var font := ThemeDB.fallback_font
		if font:
			draw_string(font, sprint_center + Vector2(-25, 5), "RUN", HORIZONTAL_ALIGNMENT_CENTER, 50, 15, Color.WHITE)
			draw_string(font, jump_center + Vector2(-28, 5), "JUMP", HORIZONTAL_ALIGNMENT_CENTER, 56, 15, Color.WHITE)
			draw_string(font, Vector2(size.x * 0.58, size.y * 0.58), "DRAG TO LOOK", HORIZONTAL_ALIGNMENT_CENTER, size.x * 0.34, 13, Color(1, 1, 1, 0.55))
			# Persistent top-right archipelago minimap, with the player marker updated in world space.
			var map_center := Vector2(size.x - 82.0, 86.0)
			draw_circle(map_center, 66.0, Color(0.015, 0.075, 0.065, 0.82))
			draw_circle(map_center, 62.0, Color(0.08, 0.24, 0.18, 0.92))
			draw_circle(map_center, 62.0, Color(0.38, 0.78, 0.62, 0.75), false, 2.0)
			var island_color := Color(0.43, 0.64, 0.40, 0.96)
			draw_circle(map_center, 15.0, Color(0.30, 0.66, 0.56, 1.0))
			draw_circle(map_center + Vector2(-40, -30), 12.0, island_color)
			draw_circle(map_center + Vector2(40, -30), 12.0, Color(0.30, 0.63, 0.58, 1.0))
			draw_circle(map_center + Vector2(-40, 30), 12.0, Color(0.36, 0.49, 0.34, 1.0))
			draw_circle(map_center + Vector2(40, 30), 13.0, Color(0.38, 0.48, 0.31, 1.0))
			var player_offset := Vector2(map_position.x, map_position.y) * 0.055
			player_offset = player_offset.limit_length(54.0)
			var marker := map_center + player_offset
			var forward := Vector2(sin(map_yaw), -cos(map_yaw))
			var side := Vector2(-forward.y, forward.x)
			var arrow := PackedVector2Array([marker + forward * 8.0, marker - forward * 5.0 + side * 4.0, marker - forward * 5.0 - side * 4.0])
			draw_colored_polygon(arrow, Color(1.0, 0.92, 0.62, 1.0))
			draw_circle(marker, 3.0, Color(1.0, 1.0, 1.0, 1.0))
			draw_string(font, map_center + Vector2(-13, 4), "CITY", HORIZONTAL_ALIGNMENT_CENTER, 26, 8, Color(0.03, 0.15, 0.11, 1.0))
			draw_string(font, map_center + Vector2(-57, -59), "N", HORIZONTAL_ALIGNMENT_CENTER, 12, 10, Color(0.9, 1.0, 0.92, 1.0))
			draw_string(font, Vector2(18, 28), "WASD MOVE  ·  MOUSE LOOK  ·  SHIFT RUN  ·  SPACE JUMP", HORIZONTAL_ALIGNMENT_LEFT, size.x * 0.68, 11, Color(1, 1, 1, 0.72))

@export var move_speed := 6.0
@export var sprint_speed := 9.0
@export var look_sensitivity := 0.0022
@export var jump_velocity := 6.5
var gravity := 18.0
var camera_pivot: Node3D
var camera: Camera3D
var jump_was_down := false
var gamepad_jump_was_down := false
var touch_move := Vector2.ZERO
var touch_sprint := false
var touch_jump_requested := false
var joystick_touch_id := -1
var look_touch_id := -1
var sprint_touch_id := -1
var jump_touch_id := -1
var last_look_pos := Vector2.ZERO
var touch_hud: TouchHud

func _ready() -> void:
	add_to_group("player")
	var capsule := CapsuleMesh.new()
	capsule.radius = 0.42
	capsule.height = 1.9
	var visual := MeshInstance3D.new()
	visual.mesh = capsule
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
	camera_pivot.name = "FirstPersonCameraPivot"
	camera_pivot.position = Vector3(0, 1.62, 0)
	add_child(camera_pivot)
	camera = Camera3D.new()
	camera.name = "FirstPersonCamera"
	camera.position = Vector3.ZERO
	camera.rotation = Vector3.ZERO
	camera.current = true
	camera.fov = 82.0
	camera.near = 0.08
	camera.far = 1100.0
	camera_pivot.add_child(camera)
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	if OS.has_feature("web") or OS.has_feature("mobile"):
		var touch_layer := CanvasLayer.new()
		touch_layer.name = "MobileTouchControls"
		add_child(touch_layer)
		touch_hud = TouchHud.new()
		touch_hud.name = "TouchHud"
		touch_hud.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		touch_hud.mouse_filter = Control.MOUSE_FILTER_IGNORE
		touch_layer.add_child(touch_hud)

func _input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		var screen_size := get_viewport().get_visible_rect().size
		if event.pressed:
			if event.position.x < screen_size.x * 0.45 and event.position.y > screen_size.y * 0.52 and joystick_touch_id == -1:
				joystick_touch_id = event.index
				_update_touch_move(event.position, screen_size)
			elif event.position.x > screen_size.x * 0.86 and event.position.y > screen_size.y * 0.70 and jump_touch_id == -1:
				jump_touch_id = event.index
				touch_jump_requested = true
				if touch_hud:
					touch_hud.jump_active = true
					touch_hud.queue_redraw()
			elif event.position.x > screen_size.x * 0.68 and event.position.y > screen_size.y * 0.70 and sprint_touch_id == -1:
				sprint_touch_id = event.index
				touch_sprint = true
				if touch_hud:
					touch_hud.sprint_active = true
					touch_hud.queue_redraw()
			elif event.position.x > screen_size.x * 0.48 and look_touch_id == -1:
				look_touch_id = event.index
				last_look_pos = event.position
		else:
			if event.index == joystick_touch_id:
				joystick_touch_id = -1
				touch_move = Vector2.ZERO
				if touch_hud:
					touch_hud.move_vector = Vector2.ZERO
					touch_hud.queue_redraw()
			elif event.index == look_touch_id:
				look_touch_id = -1
			elif event.index == sprint_touch_id:
				sprint_touch_id = -1
				touch_sprint = false
				if touch_hud:
					touch_hud.sprint_active = false
					touch_hud.queue_redraw()
			elif event.index == jump_touch_id:
				jump_touch_id = -1
				if touch_hud:
					touch_hud.jump_active = false
					touch_hud.queue_redraw()
	elif event is InputEventScreenDrag:
		var screen_size := get_viewport().get_visible_rect().size
		if event.index == joystick_touch_id:
			_update_touch_move(event.position, screen_size)
		elif event.index == look_touch_id:
			rotate_y(-event.relative.x * look_sensitivity)
			camera_pivot.rotation.x = clampf(camera_pivot.rotation.x - event.relative.y * look_sensitivity, deg_to_rad(-82.0), deg_to_rad(82.0))

func _update_touch_move(position: Vector2, screen_size: Vector2) -> void:
	var center := Vector2(screen_size.x * 0.17, screen_size.y * 0.78)
	touch_move = ((position - center) / 66.0).limit_length(1.0)
	if touch_hud:
		touch_hud.move_vector = touch_move
		touch_hud.queue_redraw()

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		rotate_y(-event.relative.x * look_sensitivity)
		camera_pivot.rotation.x = clampf(camera_pivot.rotation.x - event.relative.y * look_sensitivity, deg_to_rad(-82.0), deg_to_rad(82.0))
	elif event is InputEventKey and event.pressed and not event.echo and event.keycode == KEY_ESCAPE:
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	elif event is InputEventMouseButton and event.pressed and Input.mouse_mode == Input.MOUSE_MODE_VISIBLE:
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

func _apply_stick_deadzone(value: Vector2, deadzone: float = 0.18) -> Vector2:
	var strength := value.length()
	if strength <= deadzone:
		return Vector2.ZERO
	return value.normalized() * minf(1.0, (strength - deadzone) / (1.0 - deadzone))

func _physics_process(delta: float) -> void:
	if touch_hud:
		touch_hud.map_position = Vector2(global_position.x, global_position.z)
		touch_hud.map_yaw = rotation.y
		touch_hud.queue_redraw()
	var gamepad_move := Vector2.ZERO
	var gamepad_look := Vector2.ZERO
	var gamepad_sprint := false
	var gamepad_jump_down := false
	var connected_pads := Input.get_connected_joypads()
	if not connected_pads.is_empty():
		var pad_id: int = connected_pads[0]
		gamepad_move = _apply_stick_deadzone(Vector2(Input.get_joy_axis(pad_id, JOY_AXIS_LEFT_X), Input.get_joy_axis(pad_id, JOY_AXIS_LEFT_Y)))
		gamepad_look = _apply_stick_deadzone(Vector2(Input.get_joy_axis(pad_id, JOY_AXIS_RIGHT_X), Input.get_joy_axis(pad_id, JOY_AXIS_RIGHT_Y)))
		gamepad_sprint = Input.is_joy_button_pressed(pad_id, JOY_BUTTON_LEFT_SHOULDER) or Input.is_joy_button_pressed(pad_id, JOY_BUTTON_LEFT_STICK)
		gamepad_jump_down = Input.is_joy_button_pressed(pad_id, JOY_BUTTON_A)
		if gamepad_look != Vector2.ZERO:
			rotate_y(-gamepad_look.x * 2.4 * delta)
			camera_pivot.rotation.x = clampf(camera_pivot.rotation.x - gamepad_look.y * 2.0 * delta, deg_to_rad(-82.0), deg_to_rad(82.0))
	var x_input := float(Input.is_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT)) - float(Input.is_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT)) + touch_move.x + gamepad_move.x
	var z_input := float(Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN)) - float(Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_UP)) + touch_move.y + gamepad_move.y
	var input_dir := Vector2(x_input, z_input).normalized()
	var direction := (global_transform.basis * Vector3(input_dir.x, 0.0, input_dir.y)).normalized()
	var current_speed := sprint_speed if Input.is_key_pressed(KEY_SHIFT) or touch_sprint or gamepad_sprint else move_speed
	velocity.x = direction.x * current_speed
	velocity.z = direction.z * current_speed
	if not is_on_floor():
		velocity.y -= gravity * delta
	elif velocity.y < 0.0:
		velocity.y = 0.0
	var jump_down := Input.is_key_pressed(KEY_SPACE)
	if jump_down and not jump_was_down and is_on_floor():
		velocity.y = jump_velocity
	jump_was_down = jump_down
	if gamepad_jump_down and not gamepad_jump_was_down and is_on_floor():
		velocity.y = jump_velocity
	gamepad_jump_was_down = gamepad_jump_down
	if touch_jump_requested and is_on_floor():
		velocity.y = jump_velocity
	touch_jump_requested = false
	move_and_slide()
