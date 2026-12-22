# gore_island Creator Studio — Build 46 state

- **Canonical source:** `preview/build46-isolated`.
- **Primary product:** the Build 46 mobile-first game creator.
- **Not the target:** the separate `preview/gorecreations-appbuilder-one` branch; it remains separate and is not the live product.

## Current editor features
- PlayCanvas 2.25 WebGPU/WebGL2 scene viewport.
- Creator, World Map and First-Person inspection views.
- Hierarchy, transforms, grouping, parent validation, GLB import, undo/redo, local save and JSON import/export.
- PBR roughness/metalness editing.
- Persistent terrain sculpting and foliage painting.
- Reusable prefab shelf and five-island starter world with four land connectors.
- Enlarged farm island with farmhouse, multiple barns, silo, cornfields, windmill and surrounding pine placement.
- Mobile editing drawers and persistent bottom toolbar.
- Frutiger Aero aqua/emerald visual styling.
- Three tag characters with visible chase/flee handoffs, plus a small waving green corner mascot.

## Persistence and cache
- New storage namespace: `gore-island-creator`.
- Legacy Build 46 and Islandfall stores are retained as migration sources.
- Serialized project format: `GoreIslandCreatorProject`, with older format compatibility.
- Service-worker cache: `gore-island-creator-v5`.

## Verification status
- Source changes are committed to the Build 46 branch.
- Automated deployment is not yet confirmed; no live preview link should be treated as verified until a successful workflow and direct URL check are available.
- Android rendering, touch ergonomics and sustained FPS remain unmeasured.

## Remaining work
1. Complete syntax, regression and production-build verification; restore a successful root deployment.
2. Inspect the live builder on Android and correct any visual/interaction defects.
3. Continue toward a real playable zombie-survival runtime, including collision, combat, survival systems and networking.

## Embedded playable game
- Build 46 now includes a Play Game top tab alongside Creator, World Map and First-Person.
- The iframe points to the Godot Web export at `./game/index.html`; the unified Pages workflow builds and publishes that export beside the editor.
- First-person player, mobile touch controls, Bluetooth gamepad bindings, sprint/jump, knife/pistol selection, basic attacks, health/respawn and zombie damage are integrated.
- Godot's unsupported `ConeMesh` usage was replaced by a tapered `CylinderMesh`.
- Deployment remains unverified until the unified Pages workflow completes and the public site is opened successfully.

- Created protected rollback branch `backup/build46-pre-game-integration` at the pre-game-integration Build 46 source commit.
- Added two functional sliding barn structures; controller X or the on-screen USE / DOOR control opens the nearest doors.
- Expanded the creator's farm island to 264×224 units (four times the previous footprint area) while retaining the mobile renderable-actor budget test.

## World and gameplay polish
- The farm starter is four times the previous footprint area, with two red barns, a cutaway white farmhouse, antique rifle/flag details, silo, windmill, corn rows and dense perimeter forest.
- Barn doors slide open when the player uses controller X, keyboard E or the on-screen USE / DOOR control near a barn.
- The first-person starter now has knife/pistol selection, attacks, player health and respawn, touch movement/look, and Bluetooth gamepad movement/jump/sprint/weapon bindings.
- Enemy tiers now include farm walkers, bridge mutants, marsh horde spawns and emissive level-15 tech zombies around the city.
- These are foundational playable systems, not a completed MMO: server-authoritative multiplayer, inventory, quests, crafting, progression save data and final AAA art remain future work.
