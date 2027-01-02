extends CharacterBody3D

class TouchHud extends Control:
	var move_vector := Vector2.ZERO
	var move_origin := Vector2.ZERO
	var sprint_active := false
	var jump_active := false
	var dodge_active := false

	func _draw() -> void:
		var size := get_viewport().get_visible_rect().size
		var move_center := move_origin if move_origin != Vector2.ZERO else Vector2(size.x * 0.17, size.y * 0.78)
		draw_circle(move_center, 66.0, Color(0.025, 0.075, 0.065, 0.52))
		draw_arc(move_center, 66.0, 0.0, TAU, 48, Color(0.43, 0.39, 0.20, 0.7), 3.0)
		draw_circle(move_center + move_vector * 39.0, 26.0, Color(0.38, 0.42, 0.19, 0.78))
		var sprint_center := Vector2(size.x * 0.77, size.y * 0.82)
		var jump_center := Vector2(size.x * 0.91, size.y * 0.82)
		draw_circle(sprint_center, 40.0, Color(0.08, 0.16, 0.14, 0.68 if sprint_active else 0.48))
		draw_arc(sprint_center, 40.0, 0.0, TAU, 40, Color(0.43, 0.39, 0.20, 0.8), 2.5)
		draw_circle(jump_center, 40.0, Color(0.08, 0.16, 0.14, 0.78 if jump_active else 0.48))
		draw_arc(jump_center, 40.0, 0.0, TAU, 40, Color(0.43, 0.39, 0.20, 0.8), 2.5)
		var dodge_center := Vector2(size.x * 0.58, size.y * 0.92)
		draw_circle(dodge_center, 34.0, Color(0.08, 0.16, 0.14, 0.78 if dodge_active else 0.48))
		draw_arc(dodge_center, 34.0, 0.0, TAU, 40, Color(0.43, 0.39, 0.20, 0.8), 2.5)
		var font := ThemeDB.fallback_font
		if font:
			draw_string(font, sprint_center + Vector2(-25, 5), "RUN", HORIZONTAL_ALIGNMENT_CENTER, 50, 15, Color.WHITE)
			draw_string(font, jump_center + Vector2(-28, 5), "JUMP", HORIZONTAL_ALIGNMENT_CENTER, 56, 15, Color.WHITE)
			draw_string(font, dodge_center + Vector2(-24, 5), "DODGE", HORIZONTAL_ALIGNMENT_CENTER, 48, 13, Color.WHITE)
			draw_string(font, Vector2(size.x * 0.58, size.y * 0.58), "DRAG TO LOOK", HORIZONTAL_ALIGNMENT_CENTER, size.x * 0.34, 13, Color(1, 1, 1, 0.55))

@export var move_speed := 6.0
@export var sprint_speed := 9.0
@export var look_sensitivity := 0.0017
@export var jump_velocity := 6.5
@export var max_step_height := 0.58
@export var max_stamina := 100.0
@export var stamina_regen_rate := 24.0
@export var stamina_regen_delay := 0.65
@export var sprint_stamina_cost := 18.0
@export var dodge_stamina_cost := 28.0
@export var dodge_speed := 11.5
@export var dodge_duration := 0.28
@export var dodge_cooldown := 0.55
signal stamina_changed(current: float, maximum: float)
var stamina := 100.0
var stamina_regen_delay_left := 0.0
var dodge_time_left := 0.0
var dodge_cooldown_left := 0.0
var dodge_direction := Vector3.ZERO
var dodge_requested := false
var touch_dodge_requested := false
var gamepad_dodge_was_down := false
var dodge_touch_id := -1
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
var pending_touch_look := Vector2.ZERO
var smoothed_touch_look := Vector2.ZERO
var joystick_origin := Vector2.ZERO
var touch_hud: TouchHud
var minimap_publish_elapsed := 0.0

func _ready() -> void:
	add_to_group("player")
	stamina = clampf(max_stamina, 0.0, max_stamina)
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
	camera.near = 0.1
	camera.far = 1000.0
	camera_pivot.add_child(camera)
	floor_max_angle = deg_to_rad(48.0)
	floor_snap_length = 0.65
	floor_constant_speed = true
	floor_stop_on_slope = true
	safe_margin = 0.04
	# CI can request a doorway-facing capture without changing the normal spawn camera.
	if OS.has_feature("web") and bool(JavaScriptBridge.eval("new URLSearchParams(window.location.search).get('doorway_view') === '1'")):
		rotation.y = PI
	# The camera is created dynamically after the player enters the scene tree;
	# explicitly activate it now so the Web export never starts without an active viewport camera.
	camera.make_current()
	var touch_enabled := OS.has_feature("mobile")
	if OS.has_feature("web"):
		touch_enabled = bool(JavaScriptBridge.eval("navigator.maxTouchPoints > 0"))
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	if touch_enabled:
		var touch_layer := CanvasLayer.new()
		touch_layer.name = "MobileTouchControls"
		add_child(touch_layer)
		touch_hud = TouchHud.new()
		touch_hud.name = "TouchHud"
		touch_hud.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		touch_hud.move_origin = Vector2(get_viewport().get_visible_rect().size.x * 0.17, get_viewport().get_visible_rect().size.y * 0.78)
		touch_hud.mouse_filter = Control.MOUSE_FILTER_IGNORE
		touch_layer.add_child(touch_hud)
		_refresh_touch_hud_layout()

func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_SIZE_CHANGED and touch_hud:
		_refresh_touch_hud_layout()
	elif what == NOTIFICATION_APPLICATION_FOCUS_OUT:
		_clear_touch_input()
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE


func _clear_touch_input() -> void:
	joystick_touch_id = -1
	look_touch_id = -1
	sprint_touch_id = -1
	jump_touch_id = -1
	dodge_touch_id = -1
	joystick_origin = Vector2.ZERO
	dodge_requested = false
	jump_was_down = false
	gamepad_jump_was_down = false
	gamepad_dodge_was_down = false
	touch_move = Vector2.ZERO
	touch_sprint = false
	touch_jump_requested = false
	touch_dodge_requested = false
	pending_touch_look = Vector2.ZERO
	smoothed_touch_look = Vector2.ZERO
	if touch_hud:
		touch_hud.move_vector = Vector2.ZERO
		touch_hud.move_origin = Vector2(get_viewport().get_visible_rect().size.x * 0.17, get_viewport().get_visible_rect().size.y * 0.78)
		touch_hud.sprint_active = false
		touch_hud.jump_active = false
		touch_hud.dodge_active = false
		touch_hud.queue_redraw()

func _refresh_touch_hud_layout() -> void:
	if not touch_hud:
		return
	var screen_size := get_viewport().get_visible_rect().size
	touch_hud.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	if joystick_touch_id == -1:
		touch_hud.move_origin = Vector2(screen_size.x * 0.17, screen_size.y * 0.78)
	touch_hud.queue_redraw()

func _input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		var screen_size := get_viewport().get_visible_rect().size
		if event.pressed:
			# Left half is movement-only; it can never capture a camera-look finger.
			if event.position.x < screen_size.x * 0.50 and event.position.y > screen_size.y * 0.48 and joystick_touch_id == -1:
				joystick_touch_id = event.index
				joystick_origin = event.position
				if touch_hud:
					touch_hud.move_origin = joystick_origin
				_update_touch_move(event.position, screen_size)
			elif event.position.x > screen_size.x * 0.50 and event.position.x <= screen_size.x * 0.66 and event.position.y > screen_size.y * 0.70 and dodge_touch_id == -1:
				dodge_touch_id = event.index
				touch_dodge_requested = true
				if touch_hud:
					touch_hud.dodge_active = true
					touch_hud.queue_redraw()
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
			elif event.position.x >= screen_size.x * 0.50 and event.position.y < screen_size.y * 0.70 and look_touch_id == -1:
				# Only the upper-right touch zone controls camera look.
				look_touch_id = event.index
				last_look_pos = event.position
		else:
			if event.index == joystick_touch_id:
				joystick_touch_id = -1
				joystick_origin = Vector2.ZERO
				touch_move = Vector2.ZERO
				if touch_hud:
					touch_hud.move_vector = Vector2.ZERO
					touch_hud.move_origin = Vector2(get_viewport().get_visible_rect().size.x * 0.17, get_viewport().get_visible_rect().size.y * 0.78)
					touch_hud.queue_redraw()
			elif event.index == look_touch_id:
				look_touch_id = -1
				pending_touch_look = Vector2.ZERO
				smoothed_touch_look = Vector2.ZERO
			elif event.index == sprint_touch_id:
				sprint_touch_id = -1
				touch_sprint = false
				if touch_hud:
					touch_hud.sprint_active = false
					touch_hud.queue_redraw()
			elif event.index == dodge_touch_id:
				dodge_touch_id = -1
				if touch_hud:
					touch_hud.dodge_active = false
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
			pending_touch_look += event.relative.limit_length(42.0)

func _update_touch_move(position: Vector2, screen_size: Vector2) -> void:
	var center := joystick_origin if joystick_origin != Vector2.ZERO else Vector2(screen_size.x * 0.17, screen_size.y * 0.78)
	touch_move = _apply_stick_deadzone((position - center) / 66.0, 0.12).limit_length(1.0)
	if touch_hud:
		touch_hud.move_vector = touch_move
		touch_hud.queue_redraw()

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		rotate_y(-event.relative.x * look_sensitivity)
		camera_pivot.rotation.x = clampf(camera_pivot.rotation.x - event.relative.y * look_sensitivity, deg_to_rad(-82.0), deg_to_rad(82.0))
	elif event is InputEventKey and event.pressed and not event.echo and event.keycode == KEY_CTRL:
		dodge_requested = true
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
	var gamepad_move := Vector2.ZERO
	var gamepad_look := Vector2.ZERO
	var gamepad_sprint := false
	var gamepad_jump_down := false
	var gamepad_dodge_down := false
	var connected_pads := Input.get_connected_joypads()
	if not connected_pads.is_empty():
		var pad_id: int = connected_pads[0]
		gamepad_move = _apply_stick_deadzone(Vector2(Input.get_joy_axis(pad_id, JOY_AXIS_LEFT_X), Input.get_joy_axis(pad_id, JOY_AXIS_LEFT_Y)))
		gamepad_look = _apply_stick_deadzone(Vector2(Input.get_joy_axis(pad_id, JOY_AXIS_RIGHT_X), Input.get_joy_axis(pad_id, JOY_AXIS_RIGHT_Y)))
		gamepad_sprint = Input.is_joy_button_pressed(pad_id, JOY_BUTTON_LEFT_SHOULDER) or Input.is_joy_button_pressed(pad_id, JOY_BUTTON_LEFT_STICK)
		gamepad_jump_down = Input.is_joy_button_pressed(pad_id, JOY_BUTTON_A)
		gamepad_dodge_down = Input.is_joy_button_pressed(pad_id, JOY_BUTTON_B)
		if gamepad_look != Vector2.ZERO:
			rotate_y(-gamepad_look.x * 2.4 * delta)
			camera_pivot.rotation.x = clampf(camera_pivot.rotation.x - gamepad_look.y * 2.0 * delta, deg_to_rad(-82.0), deg_to_rad(82.0))
	var look_alpha := clampf(delta * 20.0, 0.0, 1.0)
	smoothed_touch_look = smoothed_touch_look.lerp(pending_touch_look, look_alpha)
	pending_touch_look = Vector2.ZERO
	if look_touch_id != -1 and smoothed_touch_look.length_squared() > 0.01:
		rotate_y(-smoothed_touch_look.x * look_sensitivity)
		camera_pivot.rotation.x = clampf(camera_pivot.rotation.x - smoothed_touch_look.y * look_sensitivity, deg_to_rad(-82.0), deg_to_rad(82.0))
	var x_input := float(Input.is_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT)) - float(Input.is_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT)) + touch_move.x + gamepad_move.x
	var z_input := float(Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN)) - float(Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_UP)) + touch_move.y + gamepad_move.y
	var input_dir := Vector2(x_input, z_input).normalized()
	var direction := (global_transform.basis * Vector3(input_dir.x, 0.0, input_dir.y)).normalized()
	if gamepad_dodge_down and not gamepad_dodge_was_down:
		dodge_requested = true
	gamepad_dodge_was_down = gamepad_dodge_down
	if touch_dodge_requested:
		dodge_requested = true
		touch_dodge_requested = false
	dodge_cooldown_left = maxf(0.0, dodge_cooldown_left - delta)
	if dodge_requested:
		_begin_dodge(direction)
		dodge_requested = false
	if dodge_time_left > 0.0:
		dodge_time_left = maxf(0.0, dodge_time_left - delta)
		var dodge_progress := 1.0 - (dodge_time_left / maxf(0.05, dodge_duration))
		var dodge_speed_scale := lerpf(1.0, 0.65, dodge_progress)
		velocity.x = dodge_direction.x * dodge_speed * dodge_speed_scale
		velocity.z = dodge_direction.z * dodge_speed * dodge_speed_scale
	else:
		var sprint_requested := Input.is_key_pressed(KEY_SHIFT) or touch_sprint or gamepad_sprint
		var sprinting := sprint_requested and stamina > 0.01 and input_dir.length_squared() > 0.001
		var current_speed := sprint_speed if sprinting else move_speed
		velocity.x = direction.x * current_speed
		velocity.z = direction.z * current_speed
		if sprinting:
			_spend_stamina(sprint_stamina_cost * delta)
		else:
			_recover_stamina(delta)
	if not is_on_floor():
		velocity.y -= gravity * delta
	elif velocity.y < 0.0:
		velocity.y = 0.0
	var jump_down := Input.is_key_pressed(KEY_SPACE)
	if jump_down and not jump_was_down and is_on_floor() and dodge_time_left <= 0.0:
		velocity.y = jump_velocity
	jump_was_down = jump_down
	if gamepad_jump_down and not gamepad_jump_was_down and is_on_floor() and dodge_time_left <= 0.0:
		velocity.y = jump_velocity
	gamepad_jump_was_down = gamepad_jump_down
	if touch_jump_requested and is_on_floor() and dodge_time_left <= 0.0:
		velocity.y = jump_velocity
	touch_jump_requested = false
	if dodge_time_left <= 0.0:
		_try_step_up(Vector3(velocity.x, 0.0, velocity.z) * delta)
	move_and_slide()
	# Publish the live player position for the Creator-side first-person minimap.
	minimap_publish_elapsed += delta
	if OS.has_feature("web") and minimap_publish_elapsed >= 0.20:
		minimap_publish_elapsed = 0.0
		var storage := JavaScriptBridge.get_interface("localStorage")
		if storage != null:
			storage.setItem("apotheosis_player_position_v1", JSON.stringify({"x": global_position.x, "y": global_position.y, "z": global_position.z}))


func _set_stamina(value: float) -> void:
	var next_stamina := clampf(value, 0.0, max_stamina)
	if is_equal_approx(stamina, next_stamina):
		return
	stamina = next_stamina
	stamina_changed.emit(stamina, max_stamina)


func _spend_stamina(amount: float) -> void:
	_set_stamina(stamina - maxf(0.0, amount))
	stamina_regen_delay_left = maxf(0.0, stamina_regen_delay)


func _recover_stamina(delta: float) -> void:
	if stamina_regen_delay_left > 0.0:
		stamina_regen_delay_left = maxf(0.0, stamina_regen_delay_left - delta)
		return
	_set_stamina(stamina + maxf(0.0, stamina_regen_rate) * delta)


func _begin_dodge(desired_direction: Vector3) -> void:
	if not is_on_floor() or dodge_time_left > 0.0 or dodge_cooldown_left > 0.0:
		return
	if stamina < maxf(0.0, dodge_stamina_cost):
		return
	var horizontal_direction := Vector3(desired_direction.x, 0.0, desired_direction.z)
	if horizontal_direction.length_squared() < 0.0001:
		horizontal_direction = -global_transform.basis.z
	dodge_direction = horizontal_direction.normalized()
	dodge_time_left = maxf(0.05, dodge_duration)
	dodge_cooldown_left = maxf(0.0, dodge_cooldown)
	_spend_stamina(dodge_stamina_cost)


func _try_step_up(horizontal_motion: Vector3) -> void:
	# Step assist handles carpet edges and ordinary stair risers without climbing walls.
	if not is_on_floor() or horizontal_motion.length_squared() < 0.0001:
		return
	var step_height := clampf(max_step_height, 0.1, 0.62)
	var raised_transform := global_transform
	raised_transform.origin += Vector3.UP * step_height
	if test_move(raised_transform, horizontal_motion):
		return
	var landing_transform := raised_transform
	landing_transform.origin += horizontal_motion
	var down_hit := KinematicCollision3D.new()
	if not test_move(landing_transform, Vector3.DOWN * (step_height + 0.14), down_hit):
		return
	if down_hit.get_normal().dot(Vector3.UP) < cos(floor_max_angle):
		return
	global_position.y += step_height
