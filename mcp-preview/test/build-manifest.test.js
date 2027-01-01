import test from "node:test";
import assert from "node:assert/strict";
import { parseBuildInfo, GAME_ORIGIN, GAME_REPOSITORY_PATH } from "../lib/build-manifest.js";

const commit = "178034c9e16a0bc8e1bcce2e6616d9f4641f768c";

test("build metadata resolves to the immutable game export for that commit", () => {
  const build = parseBuildInfo({commit, run_id:"53083338216", run_number:"192"});
  assert.equal(build.status, "ready");
  assert.equal(build.shortCommit, commit.slice(0, 8));
  assert.equal(build.runNumber, 192);
  assert.equal(build.validation, "passed");
  assert.equal(
    build.gameUrl,
    `${GAME_ORIGIN}${GAME_REPOSITORY_PATH}/game/builds/${commit}/index.html?build=${commit}`
  );
});

test("rejects missing or malformed build identifiers", () => {
  assert.throws(() => parseBuildInfo(null), /not an object/);
  assert.throws(() => parseBuildInfo({commit:"bad",run_id:"123456",run_number:1}), /commit SHA/);
  assert.throws(() => parseBuildInfo({commit,run_id:"bad",run_number:1}), /run ID/);
  assert.throws(() => parseBuildInfo({commit,run_id:"123456",run_number:0}), /build number/);
});
