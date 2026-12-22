# Islandfall Project State

Latest verified creator build before this update: b897ab24d98de9e1d844c77f3488eec79d04f75d (Actions run #29 passed). Subsequent hierarchy work failed syntax validation and was not deployed; corrected in the next commit.

## Implemented
- True nested scene hierarchy with Group entities, drag-to-parent, mobile parent selector, collapse/expand, cycle prevention, recursive group deletion, and world-transform preservation when reparenting; relationships persist in project JSON and undo/redo.
- Scene synchronization now creates all entities before parenting, so valid child-before-parent imports render correctly.
- Gizmo drags are recorded as one undo step instead of filling the undo stack on every pointer movement.
- Corrected Islandfall map orientation: NW Farm Town, NE Future City, SW reserved Dragon Island, SE Crash Marsh / outbreak origin.
- PlayCanvas WebGPU/WebGL2 3D editor, primitive actor creation, outliner, transform inspector, viewport picking, gizmos, undo/redo and local project save/import/export.
- Android viewport orbit, tap selection, wheel and two-finger pinch zoom.
- Service worker now invalidates the previous shell cache and fetches the latest editor page network-first, with offline fallback.
- Frutiger Aero/Y2K UI direction updated to match the user's references: acid-lime and black graphic contrast, reflective glossy chrome-like bars, rounded beveled buttons, translucent aqua accents and high-contrast side panels; central viewport remains visually dominant. Earlier green-glass styling has been superseded.
- Creator / World Map / First-Person tabs; top-right map shortcut and clickable circular rotating minimap.
- Full world-map overview with rotating compass and labeled island zones.
- First-person inspection reuses the live editor scene, with touch movement pad, drag-to-look and keyboard movement; Close Map opens this inspection view.

## Important scope limits
- World map is a designed layout preview based on Islandfall's intended geography; it is not yet generated from editable terrain.
- First-person mode is a scene-inspection camera, not a packaged playable game. The current scene content is whatever actors exist in the creator.
- No real Android device QA or FPS measurements claimed.

## Top three audit priorities
1. Real world authoring: terrain sculpting, foliage placement and material tools.
2. Content pipeline: GLB/glTF import, reusable prefabs, asset browser, mesh/material editing.
3. Actual game systems: play-in-editor runtime, physics/collision, animation, audio, visual scripting, build/export and Islandfall world systems.

## Latest audit corrections
- Fixed a JavaScript syntax error in the primitive-creation helper that blocked the hierarchy update from building.
- Added duplicate-ID and patch validation, plus tests for transient edits and hierarchy cycle protection.
- Expanded CI syntax checks to every authored JavaScript module and test file.
- Disabled cancellation of an in-progress Pages deployment so overlapping pushes cannot cancel the active release.

## Architecture
- Locally bundled PlayCanvas engine; static GitHub Pages hosting; IndexedDB/localStorage project data; service-worker cache.
- No hosted editor backend, paid AI endpoint, or fake in-editor AI connection.
- Preserve separate early Godot scaffold and legacy Three.js preview; neither is the main creator.
\n- Local GLB import (50 MB cap), PlayCanvas ContainerHandler loading, model scene nodes, recursive imported-mesh selection and model payload persistence in project JSON.\n

## Corrected visual target (2026-12-21)
Dark emerald polished plastic with glossy mint/aqua highlights, translucent glass depth, rounded clean organic surfaces and bright-but-controlled reflections. No acid-yellow dominant surfaces or steel/industrial appearance. The uploaded three Frutiger Aero references are the visual guide.


## Build 46 protected recovery state — 2026-12-22
- Build 41 remains the root/original preview; Build 46 remains the only active creator baseline.
- Build 46's source is maintained on `preview/build46-isolated`; Pages must check out that branch, not a pinned stale commit.
- The editor-only environment adds a procedural sky, soft cloud and sun gradients, distant island ridges, a textured ground grid and tree silhouettes without polluting scene entities or project exports.
- Build 41 and Build 46 now use separate IndexedDB/localStorage namespaces. Build 46 migrates the existing legacy project once before saving independently.
- Map Close returns to Creator. Existing Creator, World Map, First-Person, outliner, inspector, transforms, undo/redo, GLB import and project import/export are retained.
- No app changes are merged to main until the Build 46 live preview is reviewed.
