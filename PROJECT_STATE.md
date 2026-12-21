# Islandfall — Project State
Last updated: 2026-12-21 (UTC)
Repository: https://github.com/kaliwong800/GGame_creations_repository1
Default branch: main

## Source-of-truth rules
- Read this file and inspect the current deployed source before making changes.
- Never reuse an old preview URL as proof of the newest build.
- A GitHub Actions run must be linked in every update when one exists.
- Only call a preview current after checking the latest commit, successful deployment run, and live page content.
- Keep work mobile-first and compatible with Android browsers.
- No Floot. Avoid paid tiers, surprise billing, or paid assets/services.

## Current implementation (verified in repository source)
- Browser preview is a custom Three.js editor/player prototype in `preview/index.html`; it is not a PlayCanvas editor.
- Three.js module import is pinned to 0.188.0.
- Service worker cache key is `islandfall-creator-v2`; page navigations use network-first with no-store and cached fallback for offline use.
- Top navigation labels are `ISLANDFALL WORLD EDITOR` and `WORLD MAP`.
- Creator panel starts closed so the first-person view is visible.
- The circular minimap opens the full map; a close control returns to the player view.
- Touch movement/look controls, a basic player scene, and an editor workbench exist.

## Latest known code change
- Commit: `75e35d52d03c4ec2c5bcc8df10f75515b4b362a5`
- Message: Align Islandfall editor and map tabs; start in first-person player view.
- Changed: `preview/index.html`
- Important: this commit currently has no associated GitHub Actions run according to the workflow-runs lookup. Do not treat it as deployed.

## Deployment workflow diagnosis
- Workflow file: `.github/workflows/pages.yml`
- Name: Publish mobile game preview
- Triggers: push to main/master only when `preview/**` or the workflow file changes; also workflow_dispatch.
- Deploy job uploads the `preview` directory to GitHub Pages.
- The previous known successful run is #21, run ID `50812146045`, for commit `d6c171c37e512e57f862c21a457fbf04568f564f`.
- Run #21 URL: https://github.com/kaliwong800/GGame_creations_repository1/actions/runs/50812146045
- The latest editor commit is on default branch main, modifies preview/index.html, but no workflow run was returned for it. Investigate workflow event delivery / connector commit token behavior. Do not assume Pages updated.
- Previous preview deployment URL has not been independently verified; do not share it as current until checked.

## User's current requested UI changes
- Dedicated top tab for Islandfall World Editor.
- Separate map tab; map opens automatically when selected.
- Full-screen GTA-style circular map; map should rotate with player facing direction.
- Map can be closed to return to first-person view.
- Touchscreen-first controls and compact interface.

## Game direction / world requirements
- First-person mobile zombie-survival island MMO prototype.
- Main futuristic city island, four corner/outer regions connected organically by land bridges.
- NW starter farm/suburban island: much larger than original, farmhouse, barns, cornfields, dense claustrophobic woods, fog.
- SW marsh/swamp: crashed aircraft infection origin and high zombie density.
- City contains advanced/tech zombies at higher progression; normal and intermediate zombies elsewhere.
- Visual target is realistic, atmospheric, performant on phones; do not promise 60+ FPS until measured on target hardware.
- Starter weapons: knife and pistol; mobile and Bluetooth-controller support desired.

## Next work order
1. Resolve why the latest main-branch preview commit did not trigger GitHub Actions.
2. Verify Pages deployment and the live preview against the latest commit before sharing a link.
3. Finish/validate the rotating map behavior and mobile tab switching on touch.
4. Continue the editor and starter farm island only after checking current source and deployment state.
