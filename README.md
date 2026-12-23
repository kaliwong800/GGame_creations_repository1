# gore_island

Mobile-first 3D Creator Studio and a playable Godot 4.4.1 zombie-survival island prototype.


## Live preview

The GitHub Pages project URL is **https://kaliwong800.github.io/GGame_creations_repository1/**. The `gore-island-web.yml` workflow is the single Pages publisher; the duplicate `pages.yml` publisher was removed to prevent competing artifacts from replacing the current site.

## Protected baseline and active work

- **Build #26** (`a1bde5abaae433509aa097be63e96b0424fc8c95`) is a protected fallback only.
- Active development continues on `build-26-improvements`. Do not replace it with Build #26 unless later work breaks the project.
- Preserve the farm, marsh, city, island connections, fog, foliage instancing and performance-oriented LOD while extending the creator.

## Current architecture

- **Creator:** Live PlayCanvas 3D scene editor with hierarchy, transform controls, terrain/foliage tools, local project save/import, undo/redo and mobile drawers.
- **World Map:** Live north-up orthographic view of the same Creator scene, with pan/zoom, terrain/elevation layers, structures, foliage, water, waypoints, region/biome authoring and landmark actions.
- **First-Person:** Playable Godot island runtime with mobile touch controls and controller support, plus a corner island overview that opens the full World Map.
- **Mobile navigation:** Creator, World Map and First-Person are the three primary views. Outliner and Inspector remain their existing mobile drawers; the First-Person runtime is loaded once and kept in its dedicated host.
- **Playable world:** Godot 4.4.1 web export with five connected island regions, farm town, cities, crash marsh, mobile first-person controls and a fogged outdoor environment.
- **Scene sync:** Creator Studio writes a versioned same-origin localStorage scene payload. Godot imports supported primitives, terrain heightfields, instanced foliage and compact GLB data. Unsupported or oversized content is reported rather than silently claimed as synchronized.
- **Mobile Blueprints:** Touch-first node graph supports On Start, Spawn Cube, Spawn Sphere, Print and Wait; compiled flows execute in the Godot runtime at game startup. Sequential variable nodes support typed values, numeric increments and variable output.
- **World lighting:** Creator Studio saves time-of-day, clear/mist/storm haze and low/balanced/high quality presets. The Godot world reads these settings at startup and adjusts sun angle/energy, fog and shadow distance.
- **Material Lab:** Selected mesh entities expose base color, roughness, metallic response and emission controls. Values persist through project import/export, update the editor material and synchronize to Godot StandardMaterial3D surfaces.
- **Physics components:** Primitive entities expose body type (none/static/rigid/area), mass, collision enablement, layer and mask. Godot creates matching physics bodies and primitive collision shapes for synchronized objects.

## Engine requirements and status

| Requirement | Implemented | Remaining |
|---|---|---|
| Mobile Blueprints | Sequential event/action graph, editable values, compile checks and Godot runtime execution | Branching, variables, functions, visual wires, debug stepping and richer events |
| Lumen-Lite PBR / lighting | Time-of-day, weather haze and performance quality presets; filmic tonemapping and authored materials | Full PBR preset editor, reflection probes, richer atmosphere controls and live in-game preview |
| Material & Shader Graph | Visual shader graph with base-color, roughness, metallic and emission input nodes connected to Surface Output; graph persists and compiles evaluated PBR values into the Godot material runtime | Texture/sampler nodes, custom shader expressions, graph branching and live in-game shader preview |
| ECS & Physics | Primitive component inspector, static/rigid/area bodies, mass, collision toggles, layers/masks and Godot collision-shape creation | Forces, interaction/event components, terrain/foliage collision and richer ECS composition |
| Asset & Content Browser | Search/filter shelf, primitives, terrain, foliage scatter, lighting and GLB import | Thumbnails, collections, prefabs, metadata and drag/drop placement |
| One-Click Android APK Pipeline | ARM64 Android export preset and manual GitHub Actions debug-APK workflow with temporary development signing and 7-day artifact upload | Release signing, install/device QA, performance profiling and store packaging |

## Verification boundaries

- GitHub Actions performs JavaScript checks/tests, Vite production build, Godot import/startup and web export before publishing.
- A successful workflow run confirms its automated build/export/deploy steps only; it does not prove Android-device frame rate, touch/controller feel, visual quality or MMO networking.
- The Android workflow is manually dispatched and produces a development-signed ARM64 APK artifact; its temporary debug key is not suitable for Play Store release signing.
- Verify the current published preview after each deployment. Do not present an old deployment URL as the latest build when the current deployment is not confirmed.
- The exact original 30-point wording has not been recovered; do not invent a numbered list or claim all 30 items are complete.

## Shared Creator / Map / First-Person viewport overhaul

- Creator and World Map reparent one persistent PlayCanvas canvas and one `AppBase`; First-Person hosts the single persistent Godot Web runtime. The two engine surfaces are intentionally distinct: Creator/Map edit and inspect the authored scene, while the Godot tabs run the playable island.
- `EngineBridge.js` publishes serializable `scene:mutated` snapshots; `ViewportManager.js` owns canvas placement and resize observation; `MapRenderer.js` overlays live entity telemetry on an orthographic camera rendering the same scene; `UIComponents.js` adds low-cost animated Y2K ornaments; `aero-theme.css` defines the sage / glass UI skin.
- Inertial map panning, interpolated orthographic zoom, bounded map movement, waypoint placement and a First-Person overview minimap are wired to the shared map renderer. The Godot player provides gravity, jump, acceleration, sprint and touch/controller movement. Production collision/step solving, slope handling, navmesh, terrain contour post-processing, true physics capsule, advanced transform gizmos, SSAO/bloom and full editor command coverage remain outstanding; this is not yet the complete AAA specification.
- Engine remains PlayCanvas-only at this stage. Three.js is not installed or used; a redundant second renderer is intentionally avoided while a shared scene is established.

- Frutiger Aero cascade is applied after legacy studio rules so glass surfaces, buttons, panels and the sage hardware bezel take precedence. Map waypoints persist locally and the latest waypoint becomes the next First-Person spawn point.


## Live Map / Cartography overhaul

The Map tab now has a visible cartography workbench over the same persistent PlayCanvas scene: orthographic north-up camera at Y=1000, 5 m terrain-height contour lines, heightfield elevation tinting, structure footprints, cyan water tinting, foliage instance blips, directional entity markers, persistent waypoint pins, region polygons and biome boundaries. Its independent layer controls include grid, contours, elevation, structures, foliage, waypoint, region, biome and a clearly labelled **Navmesh proxy** (not a generated navigation mesh). Map landmark cards report world coordinates, terrain elevation and mesh triangle estimates, with actions to focus the Creator camera or spawn the First-Person controller at the landmark. Waypoints, region zones and biome polygons persist in local storage.

The CI pipeline runs `npm run audit:map`, which performs 39 distinct source/UI checks across map behavior, runtime integration, deployment wiring and visual styling. Each check runs once; this is a source audit, not screenshot-based or physical-device QA. A genuine navigation mesh, dedicated 2x render target, GPU contour post-process, full collision/step controller, advanced Creator transform tools and First-Person SSAO/bloom/volumetric effects remain outstanding. The renderer is currently PlayCanvas-only; a parallel Three.js scene graph has not been introduced, to avoid pretending that two separate renderers are already synchronized.
