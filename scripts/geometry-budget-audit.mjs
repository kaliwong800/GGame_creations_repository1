import { buildKingdomOpeningScene } from '../src/kingdom-opening.js';
import { SceneDocument } from '../src/document.js';

const scene = new SceneDocument();
scene.replace(buildKingdomOpeningScene());

// Custom floor meshes retain visible top/side surfaces while dropping hidden box faces.
const triangleBudget = {
  box: 12,
  plane: 2,
  cylinder: 64,
  sphere: 384,
  flame: 96,
  arch: 384,
  floorTiles: 900,
  floorInlays: 396
};
const totals = new Map();
const trianglesByKind = new Map();
const repeatedNames = new Map();
let estimatedTriangles = 0;
let thinBoxCount = 0;
let thinBoxTriangles = 0;
let unknownKinds = 0;

for (const entity of scene.entities) {
  const count = triangleBudget[entity.kind];
  if (count === undefined) {
    unknownKinds++;
    continue;
  }
  const key = entity.kind + ' · ' + (entity.materialData?.surfaceType || 'default');
  totals.set(key, (totals.get(key) || 0) + 1);
  trianglesByKind.set(entity.kind, (trianglesByKind.get(entity.kind) || 0) + count);
  repeatedNames.set(entity.name, (repeatedNames.get(entity.name) || 0) + 1);
  estimatedTriangles += count;
  if (entity.kind === 'box' && Math.min(...entity.scale) <= 0.08) {
    thinBoxCount++;
    thinBoxTriangles += count;
  }
}

const flameEntities = scene.entities.filter(entity => entity.kind === 'flame');
const sphereEntities = scene.entities.filter(entity => entity.kind === 'sphere');
const unanchored = scene.entities.filter(entity => !entity.static);
const invalidBodyTypes = scene.entities.filter(entity => !['none', 'static'].includes(entity.physicsData?.bodyType));
const staticBodies = scene.entities.filter(entity => entity.physicsData?.bodyType === 'static');
const renderOnly = scene.entities.filter(entity => entity.physicsData?.bodyType === 'none');
const collisionEnabled = scene.entities.filter(entity => entity.physicsData?.collision !== false);
const invalidCollisionBodies = collisionEnabled.filter(entity => entity.physicsData?.bodyType !== 'static');
console.log('KINGDOM STATIC GEOMETRY AUDIT');
console.log('ENTITIES ' + scene.entities.length);
console.log('SHARED FLAME INSTANCES ' + flameEntities.length);
console.log('SPHERE PRIMITIVES LEFT ' + sphereEntities.length);
console.log('STATIC / ANCHORED ' + (scene.entities.length - unanchored.length));
console.log('UNANCHORED ' + unanchored.length);
console.log('GODOT STATIC BODIES ' + staticBodies.length);
console.log('RENDER-ONLY NODES (NO PHYSICS BODY) ' + renderOnly.length);
console.log('COLLISION SHAPES ENABLED ' + collisionEnabled.length);
console.log('ESTIMATED SOURCE TRIANGLES ' + estimatedTriangles.toLocaleString());
console.log('TRIANGLE BUDGET 15,000');
console.log('UNKNOWN PRIMITIVE KINDS ' + unknownKinds);
console.log('THIN BOXES (MIN AXIS <= 0.08) ' + thinBoxCount);
console.log('THIN BOX SOURCE TRIANGLES ' + thinBoxTriangles);
for (const [kind, count] of [...totals].sort((a, b) => b[1] - a[1])) {
  console.log(kind + ': ' + count);
}
for (const [kind, count] of [...trianglesByKind].sort((a, b) => b[1] - a[1])) {
  console.log('TRIANGLES ' + kind + ': ' + count.toLocaleString());
}
console.log('MOST REPEATED ITEMS');
for (const [name, count] of [...repeatedNames].sort((a, b) => b[1] - a[1]).slice(0, 20)) {
  console.log(name + ': ' + count);
}

if (invalidBodyTypes.length) {
  console.error('FAIL: fixed Kingdom scene objects must use either static or no physics body.');
  process.exitCode = 1;
}
if (invalidCollisionBodies.length) {
  console.error('FAIL: collision-enabled Kingdom objects must use static Godot bodies.');
  process.exitCode = 1;
}
if (collisionEnabled.length > 120) {
  console.error('FAIL: decorative collision shapes were not sufficiently culled.');
  process.exitCode = 1;
}
if (unanchored.length) {
  console.error('FAIL: every fixed Kingdom scene object must be anchored/static.');
  process.exitCode = 1;
}
if (!scene.entities.some(entity => entity.kind === 'arch')) {
  console.error('FAIL: the doorway arch is missing from the Kingdom scene.');
  process.exitCode = 1;
}
if (flameEntities.length !== 28 || sphereEntities.length !== 0) {
  console.error('FAIL: all 28 repeated fire effects must use the shared tapered flame mesh.');
  process.exitCode = 1;
}
if (estimatedTriangles > 15000) {
  console.error('FAIL: Kingdom source geometry exceeded the 15,000 triangle budget.');
  process.exitCode = 1;
}
if (unknownKinds) {
  console.error('FAIL: add a triangle estimate for each new primitive kind.');
  process.exitCode = 1;
}
if (process.exitCode) process.exit(process.exitCode);
console.log('STATIC GEOMETRY AUDIT PASS');
