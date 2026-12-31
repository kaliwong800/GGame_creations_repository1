import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = process.cwd();
const versionPath = resolve(root, 'src/build-version.json');
const version = JSON.parse(await readFile(versionPath, 'utf8'));
if (!/^\\d+\\.\\d+\\.\\d+$/.test(version.appVersion) || !/^kingdom-throne-room-floor-one-v\\d+$/.test(version.sceneRevision)) {
  throw new Error('Invalid canonical appVersion or sceneRevision in src/build-version.json');
}
const packagePath = resolve(root, 'package.json');
const manifestPath = resolve(root, 'public/manifest.webmanifest');
const workerPath = resolve(root, 'public/sw.js');
const publicVersionPath = resolve(root, 'public/build-version.json');
const pkg = JSON.parse(await readFile(packagePath, 'utf8'));
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
let worker = await readFile(workerPath, 'utf8');
pkg.version = version.appVersion;
manifest.app_version = version.appVersion;
manifest.scene_revision = version.sceneRevision;
worker = worker.replace(/const CACHE='[^']+';/, `const CACHE='apotheosis-studio-${version.appVersion}-${version.sceneRevision}';`);
if (!worker.includes(`const CACHE='apotheosis-studio-${version.appVersion}-${version.sceneRevision}';`)) throw new Error('Could not synchronize service-worker cache identity');
const outputs = [
  [packagePath, JSON.stringify(pkg, null, 2) + '\\n'],
  [manifestPath, JSON.stringify(manifest) + '\\n'],
  [workerPath, worker],
  [publicVersionPath, JSON.stringify(version) + '\\n']
];
const checkOnly = process.argv.includes('--check');
for (const [path, content] of outputs) {
  if (checkOnly) {
    const current = await readFile(path, 'utf8').catch(() => '');
    if (current !== content) throw new Error(`Version drift: ${path} is stale. Run npm run version:sync.`);
  } else await writeFile(path, content);
}
if (checkOnly) {
  const main = await readFile(resolve(root, 'src/main.js'), 'utf8');
  if (!main.includes("from './build-version.json'") || main.includes('kingdom-throne-room-floor-one-v')) throw new Error('main.js must import the canonical scene revision and must not hardcode a revision');
  console.log(`VERSION CONSISTENCY PASS · app ${version.appVersion} · scene ${version.sceneRevision}`);
} else console.log(`Synchronized package, manifest, service-worker cache, and public version file to ${version.appVersion} / ${version.sceneRevision}`);
