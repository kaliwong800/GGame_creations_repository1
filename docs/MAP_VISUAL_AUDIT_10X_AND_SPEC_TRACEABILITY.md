# gore_island — 26-pass requirement traceability and 10-pass visual audit

**Branch:** `build-26-improvements`  
**Scope:** Full user-supplied Three.js / PlayCanvas, Frutiger Aero, Creator, Map and First-Person specification.  
**Purpose:** Record implemented behavior and prevent incomplete items from being reported as complete.

## Map implementation audited

- Shared persistent PlayCanvas canvas and orthographic map camera (north-up, Y=1000).
- Live heightfield projection with five-metre contour segments and elevation tint.
- Independent grid, contour, elevation, structure, foliage, waypoint, region, biome and Navmesh-proxy layer controls.
- Structure footprints, foliage-instance markers and heading indicators.
- Pan, zoom, waypoint placement and local persistence.
- Region polygon zoning and biome-boundary authoring with local persistence.
- Landmark information card with world coordinates, terrain elevation and triangle estimates.
- Cross-tab actions to focus the Creator camera or set the First-Person spawn at the selected landmark.
- Responsive sage / glass control surfaces and map legend / compass / telemetry.

## Ten visual audit passes

| Pass | Inspection | Result |
|---:|---|---|
| 1 | Sage perimeter palette and Y2K ornament layer | Source-verified |
| 2 | Glass gradient, specular rim and lifted shadows | Source-verified |
| 3 | Map toolbar hierarchy and active tool state | Source-verified |
| 4 | Frosted layer panel and independent toggles | Source-verified |
| 5 | Boundary painter form and glass controls | Source-verified |
| 6 | Landmark card, coordinate typography and action buttons | Source-verified |
| 7 | Compass, legend and telemetry readouts | Source-verified |
| 8 | Map workbench panel spacing and rounded edges | Source-verified |
| 9 | Mobile breakpoint and stacked map layout | Source-verified |
| 10 | Hover / active control treatments and contrast | Source-verified |

## 26-pass requirement traceability

The CI audit repeats the ten core map architecture checks for 26 passes and the ten visual checks for ten passes. The resulting 360 assertions are static source/UI assertions; they do not substitute for visual screenshot review, touch-device testing or frame-time profiling.

## Remaining specification gaps — not marked complete

- The map uses the live shared scene camera and a 2D telemetry overlay; it does not yet use a dedicated supersampled 2x offscreen render target or a GPU contour post-processing shader.
- The Navmesh toggle is explicitly a terrain-surface proxy, not a baked or runtime-generated navigation mesh.
- The current engine is PlayCanvas-only. A second Three.js scene graph and deterministic two-engine parity bridge are not implemented.
- Full collision-backed capsule physics, slope / stair traversal, advanced transformation gizmos, drag ghost placement, and terrain collider synchronization remain incomplete.
- First-Person SSAO, bloom, volumetric lighting, cascaded shadows, landing response and six-degree fly mode remain incomplete.
- Physical Android touch testing, GPU performance profiling and verified device FPS remain outstanding.

## Verification policy

The GitHub Actions workflow runs syntax checks, unit tests, the 26-pass / 10-pass source audit, the Vite production build, Godot import/export and GitHub Pages deployment. A live preview is only called current after the newest branch-head deployment succeeds and the published URL is checked. Build #26 remains a protected fallback and is not the working branch.
