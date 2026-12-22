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
