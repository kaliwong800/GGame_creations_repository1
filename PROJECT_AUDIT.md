# gore_island Creator Studio — Build 46 audit

## Product baseline
- Canonical builder source: `preview/build46-isolated`.
- This is the Build 46 creator, not the separate GoreCreations AppBuilder One project.
- Deploy only this branch at the GitHub Pages site root. Do not publish review subfolders or Build 41 as the primary builder.

## Editor systems
- PlayCanvas 2.25 viewport with WebGPU/WebGL2 startup, orbit, pinch zoom, tap selection and transform gizmos.
- Creator, World Map and First-Person inspection views.
- Hierarchy/outliner, grouping, drag-to-parent, cycle protection, transforms, duplicate/delete, undo/redo and local project save.
- GLB import, project JSON import/export and local IndexedDB/localStorage migration.
- PBR material controls for roughness and metalness.
- Persistent heightfield terrain, RAISE/LOWER sculpt brush, local-space ray/triangle hits and undoable strokes.
- Foliage painting with reusable pine prefabs.
- Reusable farmhouse, barn, silo, pine, cornfield, windmill, city tower and aircraft-wreck prefabs.
- Starter world auto-loads five organic islands and four broad terrain land connectors; farm island enlarged and populated with multiple barns and cornfields.
- Mobile outliner/properties drawers and persistent bottom toolbar.

## Visual and mascot corrections
- Restored glossy emerald/aqua Frutiger Aero styling, glass panels, reflective highlights and Y2K accents.
- Tag mascots are constrained to the header/navigation track, with a chaser, fleeing player, third strolling character and direction reversal on tag handoff.
- Mascot layer is placed above glass backgrounds but below header and navigation text; it does not intercept taps.
- Added the small waving emerald mascot in the lower-right corner.
- Service-worker cache namespace advanced to `gore-island-creator-v5`.

## Data safety
- New project namespace: `gore-island-creator`.
- Existing Build 46 and legacy Islandfall stores remain migration sources.
- Project serialization now writes `GoreIslandCreatorProject` while retaining compatibility with prior formats.

## Release gate and limitations
- Syntax checks, regression tests and production build must all pass before deployment.
- The live URL must be opened and verified before it is presented as working.
- CI success is not Android visual QA or a measured FPS result.
- First-Person remains a scene-inspection mode; full combat/survival gameplay, authoritative MMO networking, server persistence and full collision runtime are not implemented.
- The editor's procedural prefabs are functional authoring assets, not final photorealistic licensed art.
- Sustained 60+ FPS on the target Android phone still requires device profiling.

## Playable game integration
- Added a Play Game top tab with a lazy-loaded, same-origin Godot Web export inside Creator Studio.
- Added a Godot Web export preset and a unified Pages workflow that validates the editor, imports/starts Godot headlessly, exports the playable game and deploys both at one site root.
- Replaced the unsupported ConeMesh pine generator with CylinderMesh configured as a tapered cone.
- Added first-person player camera, touch look, mobile directional controls, gamepad movement, sprint/jump, knife/pistol selection, hitscan attacks, player health/respawn and zombie health/attacks.

## World and gameplay polish
- The farm starter is four times the previous footprint area, with two red barns, a cutaway white farmhouse, antique rifle/flag details, silo, windmill, corn rows and dense perimeter forest.
- Barn doors slide open when the player uses controller X, keyboard E or the on-screen USE / DOOR control near a barn.
- The first-person starter now has knife/pistol selection, attacks, player health and respawn, touch movement/look, and Bluetooth gamepad movement/jump/sprint/weapon bindings.
- Enemy tiers now include farm walkers, bridge mutants, marsh horde spawns and emissive level-15 tech zombies around the city.
- These are foundational playable systems, not a completed MMO: server-authoritative multiplayer, inventory, quests, crafting, progression save data and final AAA art remain future work.
