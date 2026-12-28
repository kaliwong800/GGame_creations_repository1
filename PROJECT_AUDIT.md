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
