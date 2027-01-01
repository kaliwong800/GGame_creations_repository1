export const GAME_ORIGIN = "https://kaliwong800.github.io";
export const GAME_REPOSITORY_PATH = "/GGame_creations_repository1";

export function parseBuildInfo(value) {
  if (!value || typeof value !== "object") {
    throw new TypeError("Build metadata is not an object.");
  }

  const commit = String(value.commit ?? "");
  const runId = String(value.run_id ?? "");
  const runNumber = Number(value.run_number);

  if (!/^[a-f0-9]{40}$/i.test(commit)) {
    throw new TypeError("Build metadata contains an invalid commit SHA.");
  }
  if (!/^\d{6,}$/.test(runId)) {
    throw new TypeError("Build metadata contains an invalid workflow run ID.");
  }
  if (!Number.isSafeInteger(runNumber) || runNumber < 1) {
    throw new TypeError("Build metadata contains an invalid build number.");
  }

  return {
    status: "ready",
    commit,
    shortCommit: commit.slice(0, 8),
    runId,
    runNumber,
    gameUrl: `${GAME_ORIGIN}${GAME_REPOSITORY_PATH}/game/builds/${commit}/index.html?build=${commit}`,
    studioUrl: `${GAME_ORIGIN}${GAME_REPOSITORY_PATH}/`,
    workflowUrl: `https://github.com/kaliwong800/GGame_creations_repository1/actions/runs/${runId}`,
    validation: "passed",
    validationMeaning: "Published by the game workflow only after Godot, export, studio, geometry, map, unit, and browser-runtime checks pass."
  };
}
