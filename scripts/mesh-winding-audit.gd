extends SceneTree

func _initialize() -> void:
	var generator_script = load("res://scripts/phlegethon_world.gd")
	if generator_script == null:
		push_error("MESH WINDING AUDIT FAIL: Phlegethon world script could not load")
		quit(1)
		return
	var generator = generator_script.new()
	var courtyard_script = load("res://scripts/kingdom_courtyard.gd")
	if courtyard_script == null:
		push_error("MESH CACHE AUDIT FAIL: courtyard generator could not load")
		generator.free()
		quit(1)
		return
	var courtyard = courtyard_script.new()
	var courtyard_cylinder = courtyard._cylinder_mesh(0.68, 8.2)
	var courtyard_cylinder_reused = courtyard._cylinder_mesh(0.68, 8.2)
	if courtyard_cylinder == null or courtyard_cylinder.radial_segments < 32 or courtyard_cylinder != courtyard_cylinder_reused:
		push_error("MESH CACHE AUDIT FAIL: courtyard cylinder quality or shared-mesh reuse regressed")
		courtyard.free()
		generator.free()
		quit(1)
		return
	var cached_cylinder = generator._creator_cached_cylinder_mesh(0.68, 0.68, 8.2, 64)
	var cached_cylinder_reused = generator._creator_cached_cylinder_mesh(0.68, 0.68, 8.2, 64)
	var castle_column = generator._creator_cached_cylinder_mesh(0.72, 0.72, 7.2, 32)
	var creator_cylinder = generator._creator_cached_cylinder_mesh(0.5, 0.5, 2.0, 32)
	var creator_cone = generator._creator_cached_cylinder_mesh(0.0, 0.5, 2.0, 32)
	var chandelier_candle = generator._creator_cached_cylinder_mesh(0.08, 0.08, 0.9, 24)
	if castle_column.radial_segments < 32 or creator_cylinder.radial_segments < 32 or creator_cone.radial_segments < 32 or chandelier_candle.radial_segments < 24:
		push_error("MESH QUALITY AUDIT FAIL: visible castle or Creator cylinders fell below their quality targets")
		courtyard.free()
		generator.free()
		quit(1)
		return
	if cached_cylinder != cached_cylinder_reused:
		push_error("MESH CACHE AUDIT FAIL: world primitive mesh was rebuilt instead of reused")
		courtyard.free()
		generator.free()
		quit(1)
		return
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
	courtyard.free()
	generator.free()
	print("MESH WINDING AUDIT PASS: rounded boxes and architectural shells face outward")
	print("MESH CACHE AUDIT PASS: courtyard cylinders retain 32 segments and shared primitive meshes are reused")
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
