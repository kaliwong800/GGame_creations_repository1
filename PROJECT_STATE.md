# GoreCreations AppBuilder One — project state

## Product identity
- Creator application: **GoreCreations AppBuilder One**.
- Authored game/world: **Islandfall: Undead Shores**.
- Review source branch: `preview/gorecreations-appbuilder-one`.
- The current published root is retained as the comparison baseline. Review routes are separate and use isolated storage namespaces.

## Working creator systems
- PlayCanvas WebGPU/WebGL2 viewport, touch orbit, pinch zoom, selection, transform gizmos and first-person scene inspection.
- Nested hierarchy, parenting validation, transform editing, visibility, duplicate/delete, undo/redo, JSON import/export and local persistence.
- GLB import and reusable prefab library.
- Five organic heightfield islands, four broad land connections, farm buildings, corn rows, silo, windmill, forest, central/future city towers and crash-marsh wreckage.
- Terrain RAISE/LOWER sculpting and FOLIAGE brush placement with one undoable stroke per drag.
- Editable material color, roughness and metalness.
- Mobile full-width viewport with collapsible outliner and properties drawers.
- Separate preview-route local storage to prevent one review from overwriting another.

## Verified limits
- The Godot project is an early offline prototype, not a finished playable MMO.
- The browser First-Person tab is scene inspection, not collision-complete gameplay.
- World Map is still a designed overview and is not yet generated from editable terrain.
- Automated checks and a successful build do not prove Android rendering, touch ergonomics or FPS. Physical-device QA remains outstanding.

## Next priorities
1. Asset browser, reusable prefab editing and GLB/material workflows.
2. Runtime play mode with collision, camera controls and mobile input.
3. Connect the editable terrain data to the world map and Godot export pipeline.
