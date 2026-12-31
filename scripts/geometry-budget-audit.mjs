import { buildKingdomOpeningScene } from '../src/kingdom-opening.js';
import { SceneDocument } from '../src/document.js';

const scene = new SceneDocument();
scene.replace(buildKingdomOpeningScene());

const triangleBudget = {
  box: 12,
  plane: 2,
  cylinder: 64,
  sphere: 384,
  arch: 388
};
const totals = new Map();
let estimatedTriangles = 0;
let unknownKinds = 0;

for (const entity of scene.entities) {
  const count = triangleBudget[entity.kind];
  if (count === undefined) {
    unknownKinds++;
    continue;
  }
  const key = entity.kind + ' · ' + (entity.materialData?.surfaceType || 'default');
  totals.set(key, (totals.get(key) || 0) + 1);
  estimatedTriangles += count;
}

const unanchored = scene.entities.filter(entity => !entity.static);
console.log('KINGDOM STATIC GEOMETRY AUDIT');
console.log('ENTITIES ' + scene.entities.length);
console.log('STATIC / ANCHORED ' + (scene.entities.length - unanchored.length));
console.log('UNANCHORED ' + unanchored.length);
console.log('ESTIMATED SOURCE TRIANGLES ' + estimatedTriangles.toLocaleString());
console.log('UNKNOWN PRIMITIVE KINDS ' + unknownKinds);
for (const [kind, count] of [...totals].sort((a, b) => b[1] - a[1])) {
  console.log(kind + ': ' + count);
}

if (unanchored.length) {
  console.error('FAIL: every fixed Kingdom scene object must be anchored/static.');
  process.exitCode = 1;
}
if (!scene.entities.some(entity => entity.kind === 'arch')) {
  console.error('FAIL: the doorway arch is missing from the Kingdom scene.');
  process.exitCode = 1;
}
if (unknownKinds) {
  console.error('FAIL: add a triangle estimate for each new primitive kind.');
  process.exitCode = 1;
}
if (process.exitCode) process.exit(process.exitCode);
console.log('STATIC GEOMETRY AUDIT PASS');
