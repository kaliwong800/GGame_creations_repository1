# GoreCreations deployment audit

Build 46 is the sole product baseline. The deployment workflow publishes only `preview/build46-isolated` at the GitHub Pages site root. Build 41 and all other builds are retired. Keep `main` only for Pages workflow and release-state documentation.

The product source is not merged into `main` without user approval. CI must pass syntax checks, automated tests and the production build before publishing. CI success does not establish visual verification on the user's Android device.
