# GoreCreations review deployment state

- AppBuilder One review source: `preview/gorecreations-appbuilder-one`.
- Build 46 remains preserved as the starting-point source branch; AppBuilder One is a separate review evolution.
- Build 41 and retired numbered builds are not published in this deployment.
- The Pages workflow builds/tests AppBuilder One and publishes three isolated routes: `/review-archipelago/`, `/review-farm-island/`, and `/review-creator-shell/`.
- Each review route uses a separate local project namespace. The source branch is not merged into `main`.
- Review gate: successful syntax checks, automated tests, production bundle and Pages deployment; visual and FPS verification on Android remains outstanding.

- Deployment workflow cache configuration corrected: this app has no committed package-lock.json, so CI now installs without a nonexistent cache key.

- Review CI rerun after correcting the two regression assertions found in the first test pass.

- Review routing now detects the final path segment so GitHub Pages repository prefixes do not disable the three distinct camera previews or their separate local storage.


- Visual-only Aero restoration queued: deep emerald refractive water-glass background, black Y2K stars/streaks, glossy bubble controls, and mobile-visible mascot tag animation. No editor, scene, storage, terrain, or game-builder logic changed. Regression test added for the visual layer.


## Game-world geometry update (2026-12-22)
- Updated the Godot archipelago source: each of the four corner islands now uses 75% of the central island's horizontal footprint.
- Replaced flat polygon island tops with layered, gently rolling terrain, lobed shorelines, tapered coastal cliffs and instanced shoreline rocks.
- Replaced box visuals for city buildings, farm structures and crash-site props with chamfered geometry; crop leaves now use soft foliage meshes.
- Kept the GoreCreations overlay and its visual stylesheet untouched in this game-world pass.
- Added a Godot 4.4 headless import/startup workflow; awaiting its first result before claiming engine validation.
