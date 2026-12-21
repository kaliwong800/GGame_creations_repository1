# Islandfall Project State

Latest verified creator source before current work: 164c5a2a0425325262e299faaf90ebdac080e8b5 (Actions run #27 succeeded).

## Product direction
Build an original, mobile-first 3D game creation environment inspired by professional engines such as Unreal Engine. The user must be able to describe changes in ChatGPT; the assistant edits the real repository/project and returns the live creator and verified build links. Do not require Codex, a paid AI API, or a fake in-editor AI endpoint.
Aim for broad professional-engine capabilities over successive verified milestones. Do not claim feature parity with Unreal Engine or a completed capability that is not implemented.

## Non-negotiable requirements
- Real editor/runtime, not a static mockup.
- Android/mobile touch-first UI.
- No paid plans, metered AI services, surprise billing, external editor servers, cloud project storage or runtime CDN dependencies.
- Project data persists locally and supports import/export.
- ChatGPT-driven changes must modify actual source or scene data and be verified.
- Preserve Islandfall design requirements and separate Godot scaffold.
- Verify every GitHub Actions run and all steps before continuing dependent work.

## Architecture
Original editor using locally bundled MIT PlayCanvas Engine; do not depend on hosted PlayCanvas Editor/backend. Static hosting serves the app shell; service worker caches app assets; scene persistence uses IndexedDB with localStorage fallback. GitHub Pages is hosting, not the editor's project database or build backend.

## Implemented before current work
- WebGPU/WebGL2 engine startup and real-time 3D viewport.
- Primitive actor creation, world outliner, numeric transforms, colors, visibility.
- Object picking, per-object material isolation, duplicate/delete, undo/redo.
- Local save/load and JSON import/export.
- Touch orbit and wheel zoom.
- Run #26 and #27 passed syntax, data-model tests, bundle and Pages deployment.
- No Android device-level performance validation yet.

## Current milestone in progress
- Professional-editor layout with scene/workspace mode strip.
- Interactive translate/rotate/scale axis gizmos in the live viewport.
- Selected actor visual feedback.
This milestone is complete only after CI passes; browser/device runtime still requires separate smoke testing.

## Roadmap
1. Transform gizmos, visual selection feedback and editor layout (current).
2. Real parent/child hierarchy, grouping, multi-select and actor folders.
3. Terrain sculpting/painting, foliage placement, material instances and asset browser.
4. glTF/GLB import, mesh/material editing and reusable prefabs.
5. Physics bodies, collision shapes, animation timelines, audio and visual scripting.
6. Play-in-editor, camera/game settings, packaging/export and automated runtime tests.
7. Islandfall tools: island terrain, world partition/streaming, foliage, buildings, zombie AI, minimap and world authoring.
8. Autosave recovery, full offline cache validation, mobile profiling and performance budgets.

## Verification rules
A feature counts only when it changes real project data, persists across save/reload where applicable, has tests where practical and passes a verified build. Do not confuse a successful deploy with Android QA or Unreal parity.

## Legacy files
- preview/index.html is the old Three.js prototype, not the creator.
- project.godot and scripts/ remain a separate early Godot scaffold; don't silently discard or claim integration.
- Historical run #25 only deployed the old preview.
