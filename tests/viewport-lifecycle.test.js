import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { WorldBuilderTools } from '../src/world-builder-tools.js';
import { PerformanceOptimizer } from '../src/performance-optimizer.js';

test('Creator teardown detects device context loss before GPU disposal', async () => {
  const source = await readFile(new URL('../src/viewport.js', import.meta.url), 'utf8');
  const start = source.indexOf('releaseGraphicsContext(){');
  const end = source.indexOf('\n destroy(){', start);
  assert.notEqual(start, -1, 'releaseGraphicsContext must exist');
  assert.ok(end > start, 'releaseGraphicsContext must have a bounded implementation');
  const method = source.slice(start, end);
  assert.match(method, /device\?\.contextLost/);
  assert.match(method, /device\?\._destroyed/);
  assert.match(method, /gl\.isContextLost\(\)/);
  const guard = method.indexOf('if(contextLost){');
  const healthyDestroy = method.indexOf('app.destroy()');
  assert.ok(guard >= 0 && healthyDestroy > guard, 'AppBase destruction must only occur after the lost-context branch is excluded');
  const lostBranch = method.slice(guard, method.indexOf('}else if(app)', guard));
  assert.doesNotMatch(lostBranch, /app\.destroy\(\)|\.destroy\(\)/, 'lost contexts must not issue GPU deletion calls');
  assert.match(method, /app\?\.stop\?\.\(\)/);
  assert.match(method, /worldBuilderTools\?\.dispose\(\{releaseGpuResources:false\}\)/);
  assert.match(method, /performanceOptimizer\?\.dispose\(\{releaseGpuResources:false\}\)/);
  assert.doesNotMatch(method, /materialCache\.values\(\)[\s\S]*?\.destroy/);
  assert.match(method, /_graphicsReleaseInProgress/);
  assert.match(method, /_graphicsReleased/);
});

function counter() {
  let calls = 0;
  return { destroy() { calls += 1; }, get calls() { return calls; } };
}

test('world tool disposal defers GPU resource destruction to AppBase during device teardown', () => {
  const tools = Object.create(WorldBuilderTools.prototype);
  const terrainNode = counter(), terrainMesh = counter(), terrainMaterial = counter();
  const foliageNode = counter(), foliageBuffer = counter(), foliageMesh = counter(), foliageMaterial = counter();
  tools.terrainRecords = new Map([['terrain', { chunks: new Map([['0,0', {
    node: terrainNode, mesh: terrainMesh, meshInstances: [{ material: terrainMaterial }]
  }]]) }]]);
  tools.foliageRecords = new Map([['foliage', { chunks: new Map([['0,0', {
    node: foliageNode, sets: { high: { vb: foliageBuffer, meshes: [{ mesh: foliageMesh, material: foliageMaterial }] } }
  }]]) }]]);

  tools.dispose({ releaseGpuResources: false });

  for (const resource of [terrainNode, terrainMesh, terrainMaterial, foliageNode, foliageBuffer, foliageMesh, foliageMaterial]) {
    assert.equal(resource.calls, 0, 'AppBase must remain the sole GPU-resource teardown owner');
  }
  assert.equal(tools.terrainRecords.size, 0);
  assert.equal(tools.foliageRecords.size, 0);
});

test('performance optimizer disposal defers proxy mesh and material destruction to AppBase', () => {
  const optimizer = Object.create(PerformanceOptimizer.prototype);
  const medium = counter(), low = counter(), material = counter(), overlay = { removed: 0, remove() { this.removed += 1; } };
  optimizer.overlay = overlay;
  optimizer.propLods = new Map([['prop', { medium, low, material }]]);
  optimizer.staticGroup = null;
  optimizer.staticMembers = new Map();
  optimizer.rootChunks = new Map();
  optimizer.rootBoundsCache = new Map();
  optimizer.app = { batcher: null };

  optimizer.dispose({ releaseGpuResources: false });

  assert.equal(overlay.removed, 1);
  assert.equal(medium.calls, 0);
  assert.equal(low.calls, 0);
  assert.equal(material.calls, 0);
  assert.equal(optimizer.propLods.size, 0);
});


test('GLB texture loading applies the active device texture-size cap', async () => {
  const source = await readFile(new URL('../src/viewport.js', import.meta.url), 'utf8');
  assert.match(source, /limitImportedTextures\(containerResource\)/);
  assert.match(source, /getTextureTargetSize\(sourceWidth,sourceHeight,maxSize\)/);
  assert.match(source, /texture\.setSource\(canvas\)/);
  assert.match(source, /limitImportedTextures\(asset\.resource\)/);
});


test('static mesh batches use a wider world-space bound than culling chunks', async () => {
  const source = await readFile(new URL('../src/performance-optimizer.js', import.meta.url), 'utf8');
  assert.match(source, /batchSize=256/);
  assert.match(source, /addGroup\('World Builder Static Props',false,this\.batchSize\)/);
  assert.match(source, /this\.chunkSize=chunkSize;this\.batchSize=batchSize/);
});


test('unchanged prop LOD sources reuse cached bounds and render components', () => {
  const optimizer = Object.create(PerformanceOptimizer.prototype);
  const node = { id: 'prop-node' };
  const data = { id: 'prop', kind: 'box', lodEligible: true, visible: true, color: '#888888', position: [1, 2, 3], rotation: [0, 0, 0], scale: [1, 1, 1] };
  const bounds = { id: 'cached-bounds' };
  const components = [{ id: 'cached-render' }];
  const entry = { node, data: { ...data }, bounds, renderComponents: components, sourceSignature: optimizer.lodSourceSignature(data) };
  optimizer.model = { entities: [data] };
  optimizer.viewport = { nodes: new Map([['prop', node]]) };
  optimizer.propLods = new Map([['prop', entry]]);
  optimizer.boundsForNode = () => { throw new Error('unchanged LOD bounds must not be rebuilt'); };
  optimizer.getRenderComponents = () => { throw new Error('unchanged render components must be reused'); };

  optimizer.syncPropLods();

  assert.equal(entry.bounds, bounds);
  assert.equal(entry.renderComponents, components);
  assert.equal(entry.data, data);
});

test('changed prop LOD transforms refresh cached bounds and render components', () => {
  const optimizer = Object.create(PerformanceOptimizer.prototype);
  const node = { id: 'prop-node' };
  const data = { id: 'prop', kind: 'box', lodEligible: true, visible: true, color: '#888888', position: [1, 2, 3], rotation: [0, 0, 0], scale: [1, 1, 1] };
  const oldBounds = { id: 'old-bounds' }, nextBounds = { id: 'next-bounds' }, nextComponents = [{ id: 'new-render' }];
  const entry = { node, data: { ...data }, bounds: oldBounds, renderComponents: [], sourceSignature: 'stale-signature' };
  optimizer.model = { entities: [data] };
  optimizer.viewport = { nodes: new Map([['prop', node]]) };
  optimizer.propLods = new Map([['prop', entry]]);
  optimizer.boundsForNode = () => nextBounds;
  optimizer.getRenderComponents = () => nextComponents;

  optimizer.syncPropLods();

  assert.equal(entry.bounds, nextBounds);
  assert.equal(entry.renderComponents, nextComponents);
  assert.equal(entry.sourceSignature, optimizer.lodSourceSignature(data));
});


test('unchanged foliage chunk data preserves dynamic instance buffers', () => {
  const tools = Object.create(WorldBuilderTools.prototype);
  const point = { position: [1, 2, 3], rotation: 45, scale: 1.2, normal: [0, 1, 0] };
  const first = tools.foliageChunkSignature([point]);
  const unchanged = tools.foliageChunkSignature([{ ...point, position: [...point.position], normal: [...point.normal] }]);
  const changed = tools.foliageChunkSignature([{ ...point, position: [1, 2.5, 3] }]);
  assert.equal(unchanged, first);
  assert.notEqual(changed, first);
});

test('foliage sync checks chunk signatures before rewriting instance buffers', async () => {
  const source = await readFile(new URL('../src/world-builder-tools.js', import.meta.url), 'utf8');
  assert.match(source, /const signature=this\.foliageChunkSignature\(points\);\s*if\(chunk\.signature===signature\)continue;/);
  assert.match(source, /set\.vb\.setData\(matrices\)/);
});

test('root chunk bounds reuse cached aggregation until mesh AABBs or node identity change', () => {
  const optimizer = Object.create(PerformanceOptimizer.prototype);
  const makeAabb = (x) => ({ center: { x, y: 2, z: 3 }, halfExtents: { x: 1, y: 1, z: 1 } });
  const mesh = { aabb: makeAabb(1) };
  const node = { id: 'root-node' };
  optimizer.rootBoundsCache = new Map();
  optimizer.collectMeshInstances = () => [mesh];
  const first = optimizer.cachedRootBounds('root', node);
  const unchanged = optimizer.cachedRootBounds('root', node);
  assert.equal(unchanged, first, 'unchanged mesh bounds must reuse the aggregated BoundingBox');
  mesh.aabb = makeAabb(8);
  const changedBounds = optimizer.cachedRootBounds('root', node);
  assert.notEqual(changedBounds, first, 'changed mesh AABBs must invalidate cached bounds');
  assert.equal(changedBounds.center.x, 8);
  const replacementNode = { id: 'replacement-node' };
  const replacementBounds = optimizer.cachedRootBounds('root', replacementNode);
  assert.notEqual(replacementBounds, changedBounds, 'replaced nodes must invalidate cached bounds');
});


test('terrain sync skips unchanged revisions and updates only dirty chunks', () => {
  const tools = Object.create(WorldBuilderTools.prototype);
  const previousData = { revision: 4, segments: 64, width: 128, depth: 128, chunkCells: 16 };
  const nextData = { ...previousData, revision: 5, dirtyChunks: ['1,0'] };
  const chunks = new Map([['0,0', { cx: 0, cz: 0 }], ['1,0', { cx: 1, cz: 0 }], ['0,1', { cx: 0, cz: 1 }]]);
  const record = { data: previousData, revision: 4, color: '#536d42', chunks };
  tools.terrainRecords = new Map([['terrain', record]]);
  const updated = [];
  tools.updateTerrainChunk = (_record, chunk) => updated.push(chunk.cx + ',' + chunk.cz);

  tools.syncTerrain({ id: 'terrain', color: '#536d42', terrainData: { ...previousData, dirtyChunks: [] } });
  assert.deepEqual(updated, [], 'unchanged terrain revision must not rebuild any chunk');

  tools.syncTerrain({ id: 'terrain', color: '#536d42', terrainData: nextData });
  assert.deepEqual(updated, ['1,0'], 'a dirty-chunk revision must update only the listed chunk');
  assert.equal(record.revision, 5);
  assert.equal(record.data, nextData);
});

test('terrain sync falls back to all chunks when dirty chunk metadata is missing', () => {
  const tools = Object.create(WorldBuilderTools.prototype);
  const previousData = { revision: 2, segments: 64, width: 128, depth: 128, chunkCells: 16 };
  const nextData = { ...previousData, revision: 3 };
  const chunks = new Map([['0,0', { cx: 0, cz: 0 }], ['1,0', { cx: 1, cz: 0 }], ['0,1', { cx: 0, cz: 1 }]]);
  const record = { data: previousData, revision: 2, color: '#536d42', chunks };
  tools.terrainRecords = new Map([['terrain', record]]);
  const updated = [];
  tools.updateTerrainChunk = (_record, chunk) => updated.push(chunk.cx + ',' + chunk.cz);

  tools.syncTerrain({ id: 'terrain', color: '#536d42', terrainData: nextData });

  assert.deepEqual(updated.sort(), ['0,0', '0,1', '1,0'], 'missing dirty metadata must conservatively refresh all chunks');
});
