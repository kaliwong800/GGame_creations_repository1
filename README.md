# GoreCreations AppBuilder One

GoreCreations AppBuilder One is a mobile-first, local-first 3D world-authoring workbench. It is the creator application; **Islandfall: Undead Shores** is the game world being authored inside it.

## Current creator capabilities
- PlayCanvas WebGPU/WebGL2 3D viewport with touch orbit, pinch zoom, selection, transform gizmos and first-person scene inspection.
- Hierarchy, nested groups, transform editing, visibility, duplicate/delete, undo/redo and local project save/import/export.
- GLB model import and reusable procedural prefab library.
- Five organic island heightfields and four broad land connections in the Islandfall starter scene.
- Terrain raise/lower sculpting and foliage painting with persistent project data and undoable strokes.
- Editable base color, roughness and metalness.
- Distinct review routes with isolated local project storage.

## Review routes
- `/review/creator-shell/` — full studio shell and creator tools.
- `/review/farm-island/` — farm starter area and asset placement.
- `/review/archipelago/` — five-island world overview.

The root deployment remains the previously released baseline while these candidate routes are reviewed. Product changes are not merged into the deployment baseline until the user approves the preview.

## Game prototype scope
The separate Godot project in `project.godot` is an early offline prototype scaffold, not a finished playable MMO. It still needs mobile input, gameplay systems, collision/streaming validation, licensed art assets, and device profiling. Do not describe the current creator or prototype as a finished MMO.

## Development
Requires Node.js 22 or newer.

```sh
npm install
npm run check
npm test
npm run build
```

## Performance and licensing
The editor uses PlayCanvas and targets mobile-compatible rasterized rendering. 60 FPS is a profiling goal, not a verified promise. The game direction favors PBR materials, selective shadows, instancing, LOD/HLOD and sector streaming; test on actual Android devices before claiming frame-rate targets.
