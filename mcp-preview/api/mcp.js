import { readFile } from "node:fs/promises";
import {
  registerAppResource,
  registerAppTool,
  RESOURCE_MIME_TYPE
} from "@modelcontextprotocol/ext-apps/server";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";
import { parseBuildInfo, GAME_ORIGIN, GAME_REPOSITORY_PATH } from "../lib/build-manifest.js";

const RESOURCE_URI = "ui://apotheosis/live-game-preview.html";
const BUILD_INFO_URL = `${GAME_ORIGIN}${GAME_REPOSITORY_PATH}/build-info.json`;
const widgetHtmlPromise = readFile(new URL("../public/widget.html", import.meta.url), "utf8");

let cachedBuild = null;
let cachedAt = 0;
const CACHE_MS = 10_000;

async function getLatestBuild() {
  if (cachedBuild && Date.now() - cachedAt < CACHE_MS) return cachedBuild;

  try {
    const response = await fetch(BUILD_INFO_URL, {
      headers: { accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) throw new Error(`Build metadata returned HTTP ${response.status}.`);

    const raw = await response.json();
    const build = parseBuildInfo(raw);
    cachedBuild = { ...build, checkedAt: new Date().toISOString() };
    cachedAt = Date.now();
    return cachedBuild;
  } catch (error) {
    return {
      status: "unavailable",
      message: error instanceof Error ? error.message : "Could not read the latest deployed build.",
      checkedAt: new Date().toISOString()
    };
  }
}

function createPreviewServer() {
  const server = new McpServer({
    name: "apotheosis-live-game-preview",
    version: "1.0.0"
  });

  registerAppResource(
    server,
    "apotheosis-live-game-preview",
    RESOURCE_URI,
    {},
    async () => ({
      contents: [{
        uri: RESOURCE_URI,
        mimeType: RESOURCE_MIME_TYPE,
        text: await widgetHtmlPromise,
        _meta: {
          ui: {
            prefersBorder: false,
            csp: {
              frameDomains: [GAME_ORIGIN]
            }
          },
          "openai/ui": {
            availableDisplayModes: ["inline", "fullscreen"],
            preferredDisplayMode: "fullscreen"
          }
        }
      }]
    })
  );

  registerAppTool(
    server,
    "get_latest_apotheosis_build",
    {
      title: "Get latest playable game build",
      description: "Returns the newest successfully published Apotheosis of the Phlegethon build, its commit-specific playable URL, and its completed validation pipeline. Use this to refresh the in-chat game preview after every build.",
      inputSchema: { refresh: z.boolean().optional() },
      outputSchema: {
        status: z.string(),
        commit: z.string().optional(),
        shortCommit: z.string().optional(),
        runId: z.string().optional(),
        runNumber: z.number().optional(),
        gameUrl: z.string().optional(),
        studioUrl: z.string().optional(),
        workflowUrl: z.string().optional(),
        validation: z.string().optional(),
        validationMeaning: z.string().optional(),
        checkedAt: z.string(),
        message: z.string().optional()
      },
      _meta: {
        ui: { resourceUri: RESOURCE_URI }
      }
    },
    async () => {
      const build = await getLatestBuild();
      return {
        content: [{
          type: "text",
          text: build.status === "ready"
            ? `Latest validated game build #${build.runNumber} (${build.shortCommit}) is ready in the preview.`
            : `The latest published build could not be checked: ${build.message}`
        }],
        structuredContent: build,
        isError: build.status !== "ready"
      };
    }
  );

  return server;
}

export const config = { api: { bodyParser: false } };

export default async function handler(req, res) {
  const requestUrl = new URL(req.url ?? "/", `https://${req.headers.host ?? "localhost"}`);

  if (requestUrl.pathname === "/" && req.method === "GET") {
    res.statusCode = 200;
    res.setHeader("content-type", "text/plain; charset=utf-8");
    res.end("Apotheosis of the Phlegethon live-preview MCP server");
    return;
  }

  if (requestUrl.pathname !== "/api/mcp" && requestUrl.pathname !== "/mcp") {
    res.statusCode = 404;
    res.end("Not Found");
    return;
  }

  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-Id");
  res.setHeader("Access-Control-Expose-Headers", "Mcp-Session-Id");

  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (!["GET", "POST", "DELETE"].includes(req.method ?? "")) {
    res.statusCode = 405;
    res.setHeader("Allow", "GET, POST, DELETE, OPTIONS");
    res.end("Method Not Allowed");
    return;
  }

  const server = createPreviewServer();
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true
  });

  res.on("close", () => {
    void transport.close();
    void server.close();
  });

  try {
    await server.connect(transport);
    await transport.handleRequest(req, res);
  } catch (error) {
    console.error("MCP request failed:", error);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.end("MCP request failed.");
    }
  }
}
