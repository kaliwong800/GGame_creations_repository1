# GoreCreations release state

- Sole creator baseline: `preview/build46-isolated` (Build 46).
- Build 41 is retired and is not included in the published site.
- The Pages workflow checks out Build 46, tests and builds it, then publishes it at the site root.
- The only remaining branches are `main` (deployment infrastructure) and `preview/build46-isolated` (product source).
- Build 46 uses a dedicated local project store with migration from prior Build 46 and legacy shared stores.
- Build 46 UI identity is GoreCreations; Islandfall remains the game/world name.
