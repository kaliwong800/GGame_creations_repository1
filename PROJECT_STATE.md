# GoreCreations AppBuilder One — review state

- Product source branch: `preview/gorecreations-appbuilder-one`.
- Build 46 is preserved as the starting-point source branch; this review branch is a separate evolution and is not merged into the original.
- Build 41 and other retired numbered builds are not published as review targets.
- Three independent review routes are published: archipelago overview, farm-island close-up, and creator-shell overview. Each route has isolated local project storage.
- Existing features retained: PlayCanvas editor, transform gizmos, hierarchy/reparenting, undo/redo, GLB import, project export/import, PBR roughness/metalness, sculptable terrain, foliage paint, reusable prefabs, world map, first-person inspection, and responsive mobile drawers.
- Starter world includes five organic islands, four broad land connectors, farm/city/future-city/marsh districts, and a reserved lower-left island.
- Starter-world prop density has been reduced to a mobile-conscious target under 240 renderable actors; this is a design budget, not a measured FPS guarantee.
- Cache namespace is `gorecreations-appbuilder-one-v4`.
- Review-only: do not merge product source into `main` until the user approves the live previews.
- Known limitations: schematic map, no full collision/gameplay runtime, no MMO backend, no real-device Android visual/FPS validation.
