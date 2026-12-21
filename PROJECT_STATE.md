# Islandfall Project State

Latest verified creator source: 59e6a68a5955d2827abd33c3cbdc17ba948c7c1e (Actions run #28 succeeded).

## Product direction
Build an original mobile-first professional 3D game creation environment. ChatGPT conversation is the primary build interface: user prompts here, assistant changes real source/project data and provides verified live creator/build links. No Codex dependency, paid AI API, fake in-editor AI endpoint, or claim of Unreal feature parity before implementation.

## Requirements and architecture
- Android-first touch UI; no paid tiers, metered services, surprise billing, external editor servers, cloud project storage or runtime CDN.
- Locally bundled PlayCanvas engine, WebGPU/WebGL2; GitHub Pages hosts static app files, service worker caches assets, IndexedDB/localStorage stores project data.
- Maintain actual scene edits, persistence, import/export, automated tests and successful CI before calling features complete.
- Preserve Islandfall world design and separate early Godot scaffold.

## Implemented and CI-verified
- Live 3D viewport, primitive actor creation, world outliner, numeric transforms, color and visibility.
- Object picking, per-object materials, duplicate/delete, undo/redo.
- Local save/load, JSON import/export.
- Mobile-responsive professional editor layout, translate/rotate/scale axis handles and selected-object feedback.
- Run #28 passed all syntax, data-model, bundle and deployment steps.
- No real Android device QA or measured performance claims yet.

## Current audit: top priorities
1. Scene authoring depth: parent/child hierarchy, groups, multi-select, terrain sculpting, foliage and material tools.
2. Content pipeline: GLB/glTF import, reusable prefabs, asset browser, mesh/material editing.
3. Actual game production: play-in-editor runtime, physics/collision, animation, audio, visual scripting, build/export and Islandfall world systems.

## Current improvement
Add native two-finger pinch zoom to the live viewport while preserving one-finger orbit and tap-to-select. This specifically closes a mobile interaction gap; verify build before marking complete.

## Roadmap
- Scene graph and multi-selection.
- Terrain/foliage/material authoring.
- GLB asset import and prefabs.
- Physics, animation, audio and visual scripting.
- Play mode, game settings, export and runtime test harness.
- Islandfall terrain/world partition, buildings, zombies, minimap and mobile profiling.
- Full offline cache validation and save/recovery hardening.

## Legacy
- preview/index.html is the old Three.js prototype, not the creator.
- project.godot and scripts/ remain a separate early Godot scaffold.
- Historical run #25 only deployed the old preview.
