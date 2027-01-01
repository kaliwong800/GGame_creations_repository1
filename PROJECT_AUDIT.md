# Apotheosis of the Phlegethon — Current Project Audit

## Current active state

- Floor One — Kingdom is the only permitted starting room.
- Floor Two — Hell remains story-locked until the Witch's curse cutscene explicitly unlocks it.
- The floors are separate rooms. The runtime must load only the active floor and must not overlap their geometry.
- The launcher forces `floor=kingdom`; Godot independently enforces the Kingdom story gate so stale URLs and saved state cannot bypass it.
- Automatic enemy and NPC spawning is disabled.
- The Creator map backdrop now depicts the Kingdom floor plan, including the great gate, throne area, carpet and columns.
- Creator scene synchronization uses the Apotheosis-specific payload, IndexedDB database and service-worker routes.

## Stale components removed or corrected

- Removed the unreferenced wandering NPC prototype script; no scene or runtime path used it.
- Removed the duplicate Studio-only workflow that targeted the retired `main` branch and duplicated the current preview workflow checks.
- Renamed the active Android and Pages workflows to Apotheosis-specific filenames and labels.
- Replaced the retired Hell/obsidian-ruin map backdrop with a Kingdom floor plan.
- Corrected project documentation that incorrectly described Hell as the initial spawn.
- Updated the map audit and deployment assertions to enforce the Kingdom-first layout and current workflow filenames.

## Historical material intentionally retained

- `BUILD_LOG.md` records old prototype history and must not be treated as current implementation.
- References to retired Islandfall/Gore Island storage names in the service worker exist only to delete obsolete browser caches.
- Build #26 remains historical source lineage, not a playable rollback target.
- Old project terminology in historical notes is not executable game content.

## Required verification

1. Godot headless import, parse and world startup.
2. JavaScript syntax checks, map audit, unit tests and production build.
3. Browser smoke test for Creator hydration, first frame, visible Godot pixels and floor-gate persistence.
4. Deployment of the exact audited commit to GitHub Pages.
5. Visual inspection of the live Kingdom room and texture/material application.
6. Physical Android testing for performance and touch controls; a CI pass does not establish a 60 FPS result.

## Remaining known limitations

- The Witch, curse cutscene, stitched protagonist, backward-facing head, blue-flame eyes, sword, starter armor, combat, stamina, checkpoints and actual Hell unlock sequence are not yet implemented.
- A successful build does not by itself prove AAA visual quality. The deployed castle must still be inspected in the browser and on target hardware.

## Geometry, mesh updates and triangle-culling plan

The following work is planned as a coordinated optimization pass. It must preserve the castle's visible silhouette, materials, lighting and fine detail; visual simplification is not an acceptable substitute for efficient rendering.

1. **Mesh update audit and consolidation:** inventory procedural and repeated meshes; identify geometry rebuilt every frame or on unrelated state changes; cache immutable meshes and shared surfaces; update only dirty mesh data when geometry actually changes; batch compatible static geometry by material/room where this reduces draw calls without breaking lighting, collision, interaction or room streaming. Keep collision meshes separate from render meshes when that reduces cost.
2. **Triangle culling:** add camera-frustum and room/portal visibility checks so triangles belonging to off-screen or inactive rooms are not submitted; use back-face culling only on verified outward-wound closed surfaces; preserve double-sided treatment where thin surfaces or intentionally visible interiors require it. Add distance-based LOD and occlusion/portal culling only with visual-parity checks at normal gameplay distances.
3. **Mesh correctness:** retain and extend the existing mesh-winding audit; detect degenerate triangles, invalid indices, missing normals/tangents and unintended open seams before export. Do not blindly delete hidden faces where they can become visible through camera movement, reflections, shadows or room transitions.
4. **Measurement and regression gates:** record per-room triangle counts, visible/submitted triangle estimates, draw calls, mesh rebuild counts, memory use and frame-time on desktop and Android profiles. Add tests for room visibility isolation, mesh cache reuse, dirty-update behavior and culling correctness. Compare screenshots and material/lighting output before and after each optimization.
5. **Implementation order:** baseline and profile first; fix unnecessary mesh rebuilds and shared-resource duplication; then add conservative frustum/portal culling; then test occlusion and LOD. Keep each stage independently revertible with a savepoint and CI validation.

No triangle-culling or mesh-update performance gain is considered verified until measured in the running game on representative Android hardware as well as browser/desktop CI. The 60 FPS target remains unverified until then.
