# GoreCreations AppBuilder One — engineering audit

## Correct identity and release policy
The creator is GoreCreations AppBuilder One. Islandfall: Undead Shores is the authored game, not the application name. Review builds are isolated from the published baseline; no product integration occurs before user approval.

## Defects found and addressed
- Starter project previously opened as only a flat ground plane and cube. It now initializes with a five-island organic heightfield archipelago and an authored farm/city/marsh starter layout.
- Terrain backdrop and editable world geometry were conflated. Starter islands and broad land connectors now exist as persistent terrain entities.
- Prefabs were missing. Added reusable farmhouse, barn, silo, pine, cornfield, windmill, aero tower and aircraft-wreck assemblies.
- Foliage painting was missing. Added a terrain ray-hit brush that places persistent pine prefabs and groups one drag into one undo step.
- Material editing was limited to base color. Added validated roughness and metalness values to scene data and inspector controls.
- Mobile layout previously compressed the outliner into a narrow side column. It now gives the viewport the full workspace and opens outliner/properties as responsive drawers.
- Preview routes previously shared local project storage. Each review route now uses a separate IndexedDB namespace.
- Product and project format naming was still Islandfall Creator. Export format is now GoreCreations AppBuilder One v2, with legacy v1 import compatibility.

## Remaining risks / incomplete work
- World Map is still a schematic overview, not generated from edited terrain.
- First-Person is an inspection camera, not a collision-complete play mode.
- GLB import is limited to a single file and needs a browsable asset library.
- The Godot game prototype still needs mobile controls, collision/physics QA, streaming, survival systems, networking, and Android profiling.
- CI tests and build success do not substitute for real-device visual QA.
