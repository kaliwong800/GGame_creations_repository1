# Islandfall Project State

Last verified source baseline before creator work: c7312c4ded5a0a5aa1e47f8f2a5573e61f10147e.

## Non-negotiable requirements
- Build a real, usable 3D game creator, not a static demo or mock UI.
- Mobile-first: the user works from an Android phone; editor layout and controls must work by touch.
- No paid plans, metered AI services, external editor servers, cloud project storage, or runtime CDN dependencies.
- Creator runs locally in the browser after its static app shell is loaded; scene data is stored on-device and can be exported/imported.
- Assistant changes must modify real project/scene source data. Never report a change as successful unless applied and verified.
- Keep the Islandfall game specification intact. Creator and game runtime must not be confused as the same deliverable.
- Verify every GitHub Actions run and its steps before continuing dependent changes.

## Architecture decision
Do not use the hosted PlayCanvas Editor as the product. Its MIT-licensed frontend has a local mode, but upstream documentation says local mode resets when the last tab closes and lacks saved projects, publishing and version control. Hosted Editor persistence and asset workflows depend on PlayCanvas services/plans. Build our own mobile-first editor using only the MIT-licensed PlayCanvas Engine. Bundle it into our static app; do not load it from a CDN or call a remote editor service.

## Current implementation status
- The old preview/index.html is a legacy Three.js prototype, not the finished creator.
- project.godot and scripts/ are a separate early Godot game scaffold. Preserve them; do not claim integration.
- New root app is Islandfall Creator. Initial source milestone: PlayCanvas viewport, entity document model, primitive/light/camera creation, hierarchy selection, transform editing, visibility, duplicate/delete, undo/redo, IndexedDB with localStorage fallback, JSON import/export and touch orbit/zoom.
- This is a functioning first creator milestone, not a claim that advanced editor systems are finished. Unimplemented features must be listed honestly, never simulated.
- Build workflow installs pinned packages, syntax-checks source, runs Node tests, builds a bundled dist and publishes that build. Engine is bundled locally.

## Required next milestones
1. Verify this commit's CI build/test/deploy and inspect every job step. Fix failures before adding features.
2. Add object picking, transform gizmos, parent/child hierarchy and multi-select.
3. Add terrain authoring, material inspector, asset import (glTF/GLB), collision/physics authoring and animation.
4. Add visual scripting/behavior graph, game-mode launch and proper game runtime export.
5. Add world streaming and Islandfall-specific island, terrain, building, foliage and zombie systems.
6. Add local asset library, autosave recovery, persistent project history and offline regression tests.
7. Profile on actual Android hardware; do not claim 60–100 FPS until measured.

## Runtime/network policy
- Runtime engine and app code must be bundled into dist; no external script/style CDN.
- No app backend, account, AI API key, remote database or paid service is required for core editing.
- Static hosting serves initial app files only. Once cached, editor and local project data work offline subject to browser storage limits.
- GitHub Actions is build automation, not a runtime dependency. Use standard free runners only.

## Verification ledger
- Historical run #25 succeeded but only uploaded legacy preview; it was not a creator build.
- The new creator build has not yet been verified. Record exact commit, Actions URL, job conclusion and step results after the first run.