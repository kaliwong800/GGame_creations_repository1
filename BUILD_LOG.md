# Build Log — gore_island

## Canonical baseline
- **Build #26**
- Commit: `a1bde5abaae433509aa097be63e96b0424fc8c95`
- Web export: [Actions run #51069720416](https://github.com/kaliwong800/GGame_creations_repository1/actions/runs/51069720416) — success.
- Godot validation: [Actions run #51069720793](https://github.com/kaliwong800/GGame_creations_repository1/actions/runs/51069720793) — success.
- This is the sole canonical starting point for future gore_island work. Later builds are historical and must not replace this baseline.

## Build #26 improvement branch
- Branch: `build-26-improvements`, created directly from the canonical Build #26 commit.
- Added bounded two-character tag simulation, mascot SVGs and styling in the Creator Studio.
- Added automated tests for mascot boundaries, tag handoff, small arenas and chase behaviour.
- Increased farm woodland density, branch variation, canopy layering, canopy mesh resolution, shrubs and ground cover.
- Updated CI to test/build the Creator Studio and Godot game, then publish both in one Pages artifact.
- Status: implementation written; CI and deployment still require successful verification.
