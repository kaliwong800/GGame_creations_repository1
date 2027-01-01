# Apotheosis of the Phlegethon — Canonical Project State

## Active direction

The active project is a mobile-first Souls-type dark fantasy action RPG. The previous zombie-survival island game is retired and is not an acceptable gameplay rollback target.

## Active branch and source

- Development branch: build-26-improvements.
- Repository: kaliwong800/GGame_creations_repository1.
- Build #26 is a historical code-lineage reference only. It contains the cancelled zombie map and must not be used as a playable rollback without reapplying the current Phlegethon transition.

## Runtime state

- Godot 4.4.1.
- Main scene: scenes/world.tscn.
- Runtime generator: scripts/phlegethon_world.gd.
- Creator Studio: PlayCanvas 2.25.0 / Vite.
- Current start: Floor One — Kingdom castle room.
- Floor Two — Hell is story-locked until the Witch's curse cutscene explicitly unlocks it.
- Kingdom and Hell are separate rooms; only one floor may load at a time.
- The player must remain in Kingdom through initial load and Creator hydration.
- Enemy spawning is disabled; no zombies or other mobs are generated.

## Data isolation

- IndexedDB database: apotheosis-creator-local.
- Scene endpoint: /__apotheosis_scene.
- Asset endpoint: /__apotheosis_asset/<asset-id>.
- Scene payload format: ApotheosisCreatorScene.
- Blueprint payload format: ApotheosisBlueprintProgram.
- Local device, world-lighting, waypoint and Blueprint keys use the apotheosis_ prefix.
- This isolation prevents prior Islandfall/Gore Island scene data from automatically appearing in the new game.

## Removed / retired

- Five-island archipelago generation.
- Farm town, city districts, crash marsh, plane wreck and land bridges.
- Automatic zombie horde generation and scripts/zombie.gd.
- Standalone Islandfall preview application.
- Any automatic transition to Hell before the Witch's curse cutscene.
- Old zombie-survival design is historical only.

## Current work still required

- Audit the Kingdom room's castle geometry, materials and textures in the deployed browser build; successful export is not visual proof.
- Build the Witch's curse cutscene and an explicit one-time unlock for Floor Two — Hell.

- Run Godot headless import/startup and web export after the world transition.
- Run JavaScript syntax checks, unit tests and Vite build.
- Run browser smoke test against the embedded Godot runtime; verify first frame, visible pixels, player spawn and no legacy scene objects.
- Inspect the live deployment before reporting it ready.
- Build the witch, stitched protagonist, backward-facing head, blue-flame eyes, tutorial cutscene, rusty sword, starter armor, traversal, combat, stamina, checkpoints and progression.
- Measure actual Android performance; 60 FPS remains a target, not a verified result.

## Release rules

1. Continue only on build-26-improvements unless explicitly changing the development strategy.
2. Do not restore the retired zombie-survival map.
3. Keep enemy spawning disabled until the user requests it.
4. Run all available validation and inspect the exact failing job/log before claiming success.
5. Preserve the Phlegethon world and Creator scene as the only active game direction.

## Geometry, mesh updates and triangle-culling plan

The following work is planned as a coordinated optimization pass. It must preserve the castle's visible silhouette, materials, lighting and fine detail; visual simplification is not an acceptable substitute for efficient rendering.

1. **Mesh update audit and consolidation:** inventory procedural and repeated meshes; identify geometry rebuilt every frame or on unrelated state changes; cache immutable meshes and shared surfaces; update only dirty mesh data when geometry actually changes; batch compatible static geometry by material/room where this reduces draw calls without breaking lighting, collision, interaction or room streaming. Keep collision meshes separate from render meshes when that reduces cost.
2. **Triangle culling:** add camera-frustum and room/portal visibility checks so triangles belonging to off-screen or inactive rooms are not submitted; use back-face culling only on verified outward-wound closed surfaces; preserve double-sided treatment where thin surfaces or intentionally visible interiors require it. Add distance-based LOD and occlusion/portal culling only with visual-parity checks at normal gameplay distances.
3. **Mesh correctness:** retain and extend the existing mesh-winding audit; detect degenerate triangles, invalid indices, missing normals/tangents and unintended open seams before export. Do not blindly delete hidden faces where they can become visible through camera movement, reflections, shadows or room transitions.
4. **Measurement and regression gates:** record per-room triangle counts, visible/submitted triangle estimates, draw calls, mesh rebuild counts, memory use and frame-time on desktop and Android profiles. Add tests for room visibility isolation, mesh cache reuse, dirty-update behavior and culling correctness. Compare screenshots and material/lighting output before and after each optimization.
5. **Implementation order:** baseline and profile first; fix unnecessary mesh rebuilds and shared-resource duplication; then add conservative frustum/portal culling; then test occlusion and LOD. Keep each stage independently revertible with a savepoint and CI validation.

No triangle-culling or mesh-update performance gain is considered verified until measured in the running game on representative Android hardware as well as browser/desktop CI. The 60 FPS target remains unverified until then.
