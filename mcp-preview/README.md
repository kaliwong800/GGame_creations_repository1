# Apotheosis of the Phlegethon — Live Preview MCP App

This is an isolated MCP Apps server and game-preview UI. It does not modify the Godot project or Creator Studio runtime.

## What it does

- Provides a real MCP endpoint at `/mcp`.
- Returns an MCP Apps UI resource with a fullscreen-capable live game viewer.
- Declares the exact GitHub Pages game origin in `_meta.ui.csp.frameDomains`.
- Reads the latest published `build-info.json` from GitHub Pages.
- Loads the immutable game export for the exact commit SHA, not a mutable cached URL.
- Polls for new successful deployments and reloads the game automatically when the deployed commit changes.
- Keeps the previous game visible if the preview service temporarily cannot retrieve newer metadata.

The existing game workflow writes `build-info.json` and publishes it only after Godot import/startup, web export, studio checks, map and geometry audits, unit tests, and browser-runtime smoke tests have succeeded. The preview therefore follows the latest successfully deployed build, not an in-progress or failed build.

## Hosting

Designed for the Vercel Hobby plan using Node.js 22.6+. No AI API key or paid model credits are used. Vercel Hobby has usage limits; this is not unlimited hosting.

Set the Vercel project root directory to `mcp-preview`. The project uses the included `vercel.json` route from `/mcp` to the Node MCP handler.

## Connect to ChatGPT

After deployment, add the MCP server URL ending in `/mcp` through ChatGPT on the web. The server URL and its exact deployment hostname must be used. Then invoke the “Get latest playable game build” tool. The native Android app may use the connected app once configured, but connection setup is performed on ChatGPT web.

## Security and embedding

Only `https://kaliwong800.github.io` is allowlisted as a nested frame. The widget does not request broad wildcard frame access. The embedded GitHub Pages response must also permit the ChatGPT widget sandbox and ChatGPT as frame ancestors; the widget CSP allowlist alone cannot override the game host's response headers.

## Validation

Run:

```sh
npm test
npm run build
```

The widget must be tested in ChatGPT itself after the MCP server is deployed and connected. A successful game workflow or a successful Vercel deployment alone does not prove that ChatGPT's nested-frame CSP accepts the preview.
