extends Node

const COURTYARD_SCENE_PATH := "res://scenes/kingdom_courtyard.tscn"
const WORLD_SCALE := 3.0
const DOOR_COLLISION_LAYER := 2

var _world: Node
var _world_root: Node3D
var _player: CharacterBody3D
var _active_room: Node3D
var _active_room_id := "throne_room"
var _courtyard_scene: PackedScene
var _door_body: StaticBody3D
var _prompt_button: Button
var _near_door := false
var _transitioning := false
var _gamepad_interact_was_down := false
var _room_states: Dictionary = {}

func _ready() -> void:
	# World._ready() is asynchronous. Godot's parent ready signal can fire
	# before its awaited startup work has finished, so wait for the actual
	# generated room and player instead of treating that signal as completion.
	_world = get_parent()
	var startup_deadline := Time.get_ticks_msec() + 30000
	while Time.get_ticks_msec() < startup_deadline:
		_world_root = _world.get("world_root") as Node3D
		_player = _world.get_node_or_null("Player") as CharacterBody3D
		if _world_root != null and _player != null:
			_active_room = _world_root.get_node_or_null("KingdomStarterGeometry") as Node3D
			if _active_room != null:
				break
		await get_tree().process_frame
	if _world_root == null or _player == null or _active_room == null:
		push_error("[WorldStreaming] Timed out waiting for the generated throne room and player.")
		set_process(false)
		return
	_create_interaction_prompt()
	_bind_room_door()
	print("[WorldStreaming] room=throne_room courtyard_loaded=false only_one_room_rendered=true")


func _process(_delta: float) -> void:
	if _transitioning or not is_instance_valid(_player) or not is_instance_valid(_door_body):
		_near_door = false
		if is_instance_valid(_prompt_button):
			_prompt_button.visible = false
		return
	var interaction_point := _door_body.global_position + Vector3.DOWN * 3.6
	_near_door = _player.global_position.distance_to(interaction_point) <= 6.8
	_prompt_button.visible = _near_door
	if _near_door:
		_prompt_button.text = "E / X / TAP  ·  " + ("ENTER THRONE ROOM" if _active_room_id == "courtyard" else "ENTER COURTYARD")

	var gamepad_down := false
	for pad_id in Input.get_connected_joypads():
		if Input.is_joy_button_pressed(pad_id, JOY_BUTTON_X):
			gamepad_down = true
			break
	if _near_door and gamepad_down and not _gamepad_interact_was_down:
		_request_transition()
	_gamepad_interact_was_down = gamepad_down


func _unhandled_input(event: InputEvent) -> void:
	if not _near_door or _transitioning:
		return
	if event is InputEventKey and event.pressed and not event.echo and event.keycode == KEY_E:
		_request_transition()
	elif event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		_try_click_door(event.position)
	elif event is InputEventScreenTouch and event.pressed:
		_try_click_door(event.position)


func _create_interaction_prompt() -> void:
	var layer := CanvasLayer.new()
	layer.name = "RoomDoorPromptLayer"
	add_child(layer)
	_prompt_button = Button.new()
	_prompt_button.name = "RoomDoorPrompt"
	_prompt_button.anchor_left = 0.5
	_prompt_button.anchor_right = 0.5
	_prompt_button.anchor_top = 1.0
	_prompt_button.anchor_bottom = 1.0
	_prompt_button.offset_left = -150.0
	_prompt_button.offset_right = 150.0
	_prompt_button.offset_top = -104.0
	_prompt_button.offset_bottom = -48.0
	_prompt_button.custom_minimum_size = Vector2(300.0, 56.0)
	_prompt_button.text = "E / X / TAP  ·  ENTER COURTYARD"
	_prompt_button.visible = false
	_prompt_button.focus_mode = Control.FOCUS_ALL
	_prompt_button.add_theme_color_override("font_color", Color(0.91, 0.96, 0.90))
	var normal := StyleBoxFlat.new()
	normal.bg_color = Color(0.025, 0.075, 0.052, 0.96)
	normal.border_color = Color(0.42, 0.62, 0.44, 0.95)
	normal.set_border_width_all(2)
	normal.set_corner_radius_all(9)
	normal.content_margin_left = 12.0
	normal.content_margin_right = 12.0
	normal.content_margin_top = 8.0
	normal.content_margin_bottom = 8.0
	_prompt_button.add_theme_stylebox_override("normal", normal)
	_prompt_button.add_theme_stylebox_override("hover", normal)
	_prompt_button.add_theme_stylebox_override("pressed", normal)
	_prompt_button.pressed.connect(_request_transition)
	layer.add_child(_prompt_button)


func _bind_room_door() -> void:
	if is_instance_valid(_door_body):
		var previous_door_parent := _door_body.get_parent()
		if previous_door_parent != null:
			previous_door_parent.remove_child(_door_body)
		_door_body.queue_free()
	_door_body = StaticBody3D.new()
	_door_body.name = "RoomDoorInteraction"
	_door_body.collision_layer = DOOR_COLLISION_LAYER
	_door_body.collision_mask = 0
	_door_body.input_ray_pickable = true
	if _active_room_id == "courtyard":
		_door_body.position = Vector3(0.0, 4.8, -2.1)
	else:
		_door_body.position = Vector3(0.0, 4.8, 42.75)
	var shape := CollisionShape3D.new()
	var door_shape := BoxShape3D.new()
	door_shape.size = Vector3(8.6, 9.4, 0.8)
	shape.shape = door_shape
	_door_body.add_child(shape)
	_active_room.add_child(_door_body)


func _try_click_door(screen_position: Vector2) -> void:
	var camera := _player.get("camera") as Camera3D
	if camera == null:
		return
	var ray_origin := camera.project_ray_origin(screen_position)
	var ray_end := ray_origin + camera.project_ray_normal(screen_position) * 10.0
	var query := PhysicsRayQueryParameters3D.create(ray_origin, ray_end, DOOR_COLLISION_LAYER, [_player.get_rid()])
	var hit := camera.get_world_3d().direct_space_state.intersect_ray(query)
	if hit.get("collider") == _door_body:
		_request_transition()


func _request_transition() -> void:
	if _transitioning or not _near_door:
		return
	var target_room := "courtyard" if _active_room_id == "throne_room" else "throne_room"
	call_deferred("_transition_to", target_room)


func _load_courtyard_scene() -> PackedScene:
	if _courtyard_scene != null:
		return _courtyard_scene
	var request_error := ResourceLoader.load_threaded_request(COURTYARD_SCENE_PATH)
	if request_error != OK:
		push_error("[WorldStreaming] Courtyard background-load request failed: %s" % error_string(request_error))
		return null
	var load_status := ResourceLoader.load_threaded_get_status(COURTYARD_SCENE_PATH)
	while load_status == ResourceLoader.THREAD_LOAD_IN_PROGRESS:
		await get_tree().process_frame
		load_status = ResourceLoader.load_threaded_get_status(COURTYARD_SCENE_PATH)
	if load_status != ResourceLoader.THREAD_LOAD_LOADED:
		push_error("[WorldStreaming] Courtyard scene failed to load (status %s)." % load_status)
		return null
	_courtyard_scene = ResourceLoader.load_threaded_get(COURTYARD_SCENE_PATH) as PackedScene
	if _courtyard_scene == null:
		push_error("[WorldStreaming] Courtyard resource is not a PackedScene.")
	return _courtyard_scene


func _transition_to(target_room_id: String) -> void:
	if _transitioning or target_room_id == _active_room_id:
		return
	_transitioning = true
	_prompt_button.disabled = true
	_prompt_button.text = "LOADING ROOM…"
	_near_door = false
	_room_states[_active_room_id] = {
		"position": _player.global_position,
		"rotation": _player.global_rotation,
		"camera_pitch": _player.camera_pivot.rotation.x if _player.camera_pivot != null else 0.0
	}

	var next_room: Node3D
	if target_room_id == "courtyard":
		var packed_scene: PackedScene = await _load_courtyard_scene()
		if packed_scene == null:
			_finish_failed_transition()
			return
		next_room = packed_scene.instantiate() as Node3D
		if next_room == null:
			_finish_failed_transition()
			return
		next_room.name = "KingdomCourtyardRoom"
		next_room.position = Vector3(0.0, 0.0, 15.25)
		next_room.scale = Vector3.ONE / WORLD_SCALE
		next_room.visible = false
		_world_root.add_child(next_room)
		# Node.ready fires before an async _ready() coroutine has finished.
		# Wait for the courtyard's explicit completion signal before exposing it.
		var courtyard_build_completed: Signal = next_room.get("build_completed")
		if not courtyard_build_completed.is_null():
			await courtyard_build_completed
		else:
			push_error("[WorldStreaming] Courtyard scene has no build_completed signal.")
			_finish_failed_transition()
			return
	else:
		# Rebuild the throne room from its existing canonical generator. The
		# courtyard remains hidden only after the replacement is ready.
		_world.call("_build_kingdom_fallback")
		next_room = _world_root.get_node_or_null("KingdomStarterGeometry") as Node3D
		if next_room == null:
			_finish_failed_transition()
			return
		next_room.visible = false

	await get_tree().process_frame
	var previous_room := _active_room
	previous_room.visible = false
	next_room.visible = true
	_active_room = next_room
	_active_room_id = target_room_id
	_set_creator_objects_visible(target_room_id == "throne_room")
	_bind_room_door()

	var saved_state: Dictionary = _room_states.get(target_room_id, {})
	if saved_state.has("position") and saved_state["position"] is Vector3:
		_player.global_position = saved_state["position"]
		_player.global_rotation = saved_state.get("rotation", Vector3.ZERO)
		if _player.camera_pivot != null:
			_player.camera_pivot.rotation.x = float(saved_state.get("camera_pitch", 0.0))
	elif target_room_id == "courtyard":
		_player.global_position = _active_room.to_global(Vector3(0.0, 0.08, 4.5))
		_player.global_rotation = Vector3(0.0, PI, 0.0)
	else:
		_player.global_position = Vector3(0.0, 0.08, 39.5)
		_player.global_rotation = Vector3.ZERO
	_player.velocity = Vector3.ZERO
	_player.reset_physics_interpolation()
	var camera := _player.get("camera") as Camera3D
	if camera != null:
		camera.make_current()
		camera.force_update_transform()
	previous_room.queue_free()
	await get_tree().process_frame
	_transitioning = false
	_prompt_button.disabled = false
	_prompt_button.visible = false
	print("[WorldStreaming] room=", _active_room_id, " previous_room_unloaded=true only_one_room_visible=true")


func _set_creator_objects_visible(visible_in_throne_room: bool) -> void:
	var creator_objects := _world_root.get_node_or_null("CreatorStudioObjects") as Node3D
	if creator_objects != null:
		creator_objects.visible = visible_in_throne_room


func _finish_failed_transition() -> void:
	_transitioning = false
	_prompt_button.disabled = false
	_prompt_button.visible = _near_door
	_prompt_button.text = "ROOM LOAD FAILED  ·  TRY AGAIN"
