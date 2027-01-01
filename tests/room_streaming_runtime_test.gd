extends SceneTree

const WORLD_SCENE := preload("res://scenes/world.tscn")
const STARTUP_TIMEOUT_MS := 30000
const TRANSITION_TIMEOUT_MS := 15000

func _initialize() -> void:
	call_deferred("_run_room_streaming_test")


func _run_room_streaming_test() -> void:
	var world := WORLD_SCENE.instantiate() as Node3D
	root.add_child(world)
	var streamer := world.get_node_or_null("KingdomRoomStreaming")
	var player := world.get_node_or_null("Player") as CharacterBody3D
	var startup_deadline := Time.get_ticks_msec() + STARTUP_TIMEOUT_MS
	while Time.get_ticks_msec() < startup_deadline:
		if streamer != null and player != null and streamer.get("_active_room") != null:
			break
		await process_frame
	if streamer == null or player == null or streamer.get("_active_room") == null:
		_fail("World or initial throne room did not become ready.")
		return

	player.set_physics_process(false)
	var world_root := world.get("world_root") as Node3D
	var throne_room := streamer.get("_active_room") as Node3D
	if world_root == null or throne_room == null or not throne_room.visible:
		_fail("Initial throne room is not the sole visible room.")
		return

	_place_player_at_door(player, streamer)
	await process_frame
	if not bool(streamer.get("_near_door")):
		_fail("Throne-room doorway proximity was not detected.")
		return
	streamer.call("_request_transition")
	if not await _wait_for_room(streamer, "courtyard"):
		_fail("Throne-room to courtyard transition timed out.")
		return
	await process_frame
	await process_frame
	var courtyard := streamer.get("_active_room") as Node3D
	if courtyard == null or not courtyard.visible or is_instance_valid(throne_room):
		_fail("Courtyard did not replace and unload the throne room.")
		return
	if _visible_room_count(world_root) != 1:
		_fail("More than one room is visible after entering the courtyard.")
		return

	var courtyard_player_position := player.global_position
	_place_player_at_door(player, streamer)
	await process_frame
	if not bool(streamer.get("_near_door")):
		_fail("Courtyard return-door proximity was not detected.")
		return
	streamer.call("_request_transition")
	if not await _wait_for_room(streamer, "throne_room"):
		_fail("Courtyard to throne-room transition timed out.")
		return
	await process_frame
	await process_frame
	var restored_throne := streamer.get("_active_room") as Node3D
	if restored_throne == null or not restored_throne.visible or is_instance_valid(courtyard):
		_fail("Throne room did not replace and unload the courtyard.")
		return
	if _visible_room_count(world_root) != 1:
		_fail("More than one room is visible after returning to the throne room.")
		return
	if player.global_position.distance_to(courtyard_player_position) < 0.1:
		_fail("Room-state restoration did not return the player to the saved throne-room position.")
		return

	print("ROOM STREAMING RUNTIME PASS: both doorway transitions completed; previous rooms freed; one room visible; player state restored.")
	quit(0)


func _place_player_at_door(player: CharacterBody3D, streamer: Node) -> void:
	var door := streamer.get("_door_body") as StaticBody3D
	if door == null:
		_fail("Active room has no interaction door.")
		return
	player.global_position = door.global_position + Vector3(0.0, -4.72, 3.0)
	player.velocity = Vector3.ZERO
	player.reset_physics_interpolation()


func _wait_for_room(streamer: Node, room_id: String) -> bool:
	var deadline := Time.get_ticks_msec() + TRANSITION_TIMEOUT_MS
	while Time.get_ticks_msec() < deadline:
		if str(streamer.get("_active_room_id")) == room_id and not bool(streamer.get("_transitioning")):
			return true
		await process_frame
	return false


func _visible_room_count(world_root: Node3D) -> int:
	var count := 0
	for child in world_root.get_children():
		if child is Node3D and child.name in ["KingdomStarterGeometry", "KingdomCourtyardRoom"] and child.visible:
			count += 1
	return count


func _fail(message: String) -> void:
	push_error("ROOM STREAMING RUNTIME FAIL: " + message)
	quit(1)
