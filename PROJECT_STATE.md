# Islandfall Project State

Last verified creator source commit: a5da3e818c34148bb51094116d9a203c1f6f4851. CI run #26 passed all steps, including 4 model tests, production bundle and Pages deployment.

## Non-negotiable requirements
- Build a real, usable 3D game creator, not a static demo or mock UI.
- Mobile-first Android interface with touch controls.
- No paid plans, metered AI services, external editor servers, cloud project storage or runtime CDN dependencies.
- Project data stays on-device and supports export/import.
- Assistant changes must modify actual project/scene data. Never report success unless applied and verified.
- Preserve the Islandfall game specification and the separate Godot scaffold.
- Verify every GitHub Actions run and every step before continuing dependent work.

## Architecture
Build an original mobile-first editor using the MIT-licensed PlayCanvas Engine only. Do not depend on the hosted PlayCanvas Editor, its cloud backend, account, plans or asset services. Bundle engine and app code locally. Static hosting serves the initial app; the service worker caches files for offline use. Scene persistence is local IndexedDB with localStorage fallback.

## Implemented and verified at commit a5da3e8
- PlayCanvas WebGPU/WebGL2 engine bootstrapping.
- Responsive mobile-first editor interface.
- Create primitive meshes, lights and camera entities.
- Scene hierarchy, selection, transforms, color and visibility.
- Duplicate/delete, undo/redo.
- IndexedDB project persistence, JSON import/export.
- Touch orbit and wheel zoom.
- CI syntax check, four scene-model tests, production bundling and Pages deployment.

## Next required milestones
1. Object picking and visible transform gizmos; per-object materials and selection feedback.
2. Parent/child hierarchy, grouping and multi-select.
3. Terrain authoring, material library, glTF/GLB import and asset management.
4. Physics/collision, animation, audio and visual scripting.
5. Game mode, runtime packaging/export and test harness.
6. Islandfall-specific island/world authoring, streaming, foliage, buildings, zombie AI and map tools.
7. Persisted autosave recovery and robust offline tests.
8. Real Android profiling; never claim 60–100 FPS without measured device data.

## Verification rules
A capability is done only when it modifies actual project data, survives save/reload, has tests where practical and passes a verified build. UI controls that do not perform their advertised operation are not implemented. Do not treat a successful Pages deployment as proof of all editor functionality.

## Legacy files
- preview/index.html remains an old Three.js prototype and is not the creator.
- project.godot and scripts/ remain a separate early Godot game scaffold; do not silently discard or claim integration.
- The historical Actions run #25 was only a preview upload. Run #26 is the first real creator build.
