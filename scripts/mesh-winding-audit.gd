extends SceneTree

func _initialize() -> void:
	var generator_script = load("res://scripts/phlegethon_world.gd")
	if generator_script == null:
		push_error("MESH WINDING AUDIT FAIL: Phlegethon world script could not load")
		quit(1)
		return
	var generator = generator_script.new()
	var checks := {
		"rounded_box_mesh": generator.rounded_box_mesh(Vector3(2.0, 2.0, 2.0), 0.2),
		"architectural_shell_mesh": generator._architectural_shell_mesh(Vector3(4.0, 8.0, 3.0), 0.25)
	}
	for mesh_name in checks:
		if not _has_outward_winding(checks[mesh_name]):
			push_error("MESH WINDING AUDIT FAIL: %s contains inward-facing or degenerate triangles" % mesh_name)
			checks.clear()
			generator.free()
			quit(1)
			return
	checks.clear()
	generator.free()
	print("MESH WINDING AUDIT PASS: rounded boxes and architectural shells face outward")
	quit(0)


func _has_outward_winding(mesh: ArrayMesh) -> bool:
	if mesh == null or mesh.get_surface_count() != 1:
		return false
	var arrays := mesh.surface_get_arrays(0)
	var vertices: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
	if vertices.is_empty() or vertices.size() % 3 != 0:
		return false
	var signed_volume := 0.0
	for index in range(0, vertices.size(), 3):
		var a := vertices[index]
		var b := vertices[index + 1]
		var c := vertices[index + 2]
		var face_normal := (b - a).cross(c - a)
		if face_normal.length_squared() < 0.000001:
			return false
		signed_volume += a.dot(b.cross(c)) / 6.0
	# For a closed triangle mesh, positive signed volume means outward-facing winding.
	return signed_volume > 0.000001
