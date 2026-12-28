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
