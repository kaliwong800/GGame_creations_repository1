# Build Audit — Islandfall Creator

## Verified legacy problems
- preview/index.html is a monolithic Three.js prototype, not a general-purpose editor.
- Its prompt input uses a fixed keyword matcher and can report success without understanding a request.
- Prompt-created environment objects are not consistently included in scene persistence/export.
- Its circular map is a stylized diagram, not a position-accurate world map.
- The Godot scaffold and browser prototype are separate and not integrated.
- The former Pages workflow only uploaded preview/; it did not build or test a creator engine.

## New architecture
Build an original mobile-first editor around PlayCanvas Engine (MIT), not the hosted PlayCanvas Editor. This avoids account/plan dependencies and the hosted Editor's temporary local mode. Bundle the engine into our static build.

## Definition of done
A capability is complete only when it works against real project data, persists/reloads correctly, has automated coverage where practical and passes a verified build. A UI control that does not execute its advertised operation is not implemented.

## First source milestone
Actual PlayCanvas viewport, scene entity model, primitive/light/camera creation, hierarchy selection, transform editing, visibility, duplication/deletion, undo/redo, IndexedDB persistence, JSON import/export, touch orbit/zoom and CI tests/build. CI verification is pending until the first workflow run is inspected.

## Follow-up audit — scene hierarchy and world geography
- The original outliner was a flat list. Group entities, nested scene relationships, drag-to-parent, mobile parent selection, cycle prevention and recursive group deletion now operate on project data.
- The map labels and island positions conflicted with GAME_DESIGN.md. The map now follows NW Farm Town, NE Future City, SW reserved Dragon Island and SE Crash Marsh / outbreak origin.
- Group nodes are transform containers with no visible mesh; child entities inherit their parent transform in the PlayCanvas scene graph.
