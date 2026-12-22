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


## 2026-12-21 follow-up audit
- Found a syntax error in the create-actor position array; the prior hierarchy commit failed at the syntax-check step and was not published.
- Found scene sync assumed parent nodes appeared before children in imported project arrays; changed to a two-pass create/reparent process.
- Found gizmo pointer movement generated an undo snapshot for every move event; changed to transient updates with one committed history entry.
- Added transform-preserving reparenting through PlayCanvas world matrices. Non-uniform scale combined with rotated ancestors can still introduce shear; keep parent groups at uniform scale for predictable transforms.
- Added duplicate entity ID rejection and safe patch validation.
- CI now checks all authored JS modules and test files; Pages deployments no longer cancel each other mid-flight.
- A passing CI build confirms syntax, model tests and bundling. It does not prove Android runtime QA, actual FPS, or a production game build.

- Found and fixed a stale-shell issue: the previous service worker served the cached editor HTML before checking the network. The cache version is bumped, install fetches a fresh shell, and navigations now use network-first with an offline fallback.\n\n## 2026-12-21 visual-direction audit\n- User clarified Frutiger Aero references: vivid lime/black/white early-2000s graphic collage energy, glossy reflective lime-green interiors, rounded organic surfaces, chrome-like highlights and blue/cyan aqua glass.\n- Reworked editor chrome (top bar, navigation, side panels, viewport toolbar, buttons, inspector fields and footer) toward high-contrast Y2K glossy styling. Kept the central 3D viewport dark and legible to preserve scene visibility.\n- Remaining visual QA: compare on Android at narrow widths; tune contrast and touch target sizes based on actual device feedback.\n


## 2026-12-21 corrected Frutiger Aero visual audit
- Rejected the previous acid-yellow/industrial-metal interpretation as inconsistent with the user's references.
- Target is dark emerald/forest-green glossy polymer, clean translucent aqua glass, bright mint/cyan highlights, rounded organic controls, smooth specular reflections and a polished early-2000s consumer-tech finish.
- Avoid yellow/acid-lime dominant surfaces, exposed-steel/industrial textures, harsh black-metal gradients and grungy collage as the primary UI material language.
- Keep the central scene viewport visually neutral and unobstructed; apply the plastic/aqua treatment to chrome, side panels, controls, dividers and borders.


## 2026-12-22 Build 46 recovery audit
- Found the Build 46 Pages workflow checked out a pinned historical SHA instead of the protected Build 46 branch. Changes to the branch therefore could not reliably reach its live preview. The corrected workflow must build from `preview/build46-isolated`.
- Found Build 46's map-close control returned to First-Person instead of Creator; corrected without removing the existing views.
- Found the editor viewport explicitly cleared to a single dark-green color and had no authored sky, horizon, or environmental backdrop. Added a procedural sky with cloud/sun gradients, distant island ridges, a textured ground grid and low-poly tree silhouettes. These are editor-only and are not inserted into the user's project hierarchy or exports.
- Found Build 41 and Build 46 shared the same IndexedDB database/key on the same GitHub Pages origin. Added separate Build 46 storage with one-time migration from the legacy shared slot so existing local project data is retained.
- Fixed mascot tag-flash timeout to target the actor that was tagged, not whichever actor happens to be tagger later.
- Required verification: syntax checks, model tests, Vite build and a live preview inspection before merging Build 46 app changes into main.
