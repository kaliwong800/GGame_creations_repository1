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
  const gpuDispose = method.indexOf('this.worldBuilderTools?.dispose()');
  assert.ok(guard >= 0 && gpuDispose > guard, 'GPU resources must only be disposed in the healthy-context branch');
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
  optimizer.app = { batcher: null };

  optimizer.dispose({ releaseGpuResources: false });

  assert.equal(overlay.removed, 1);
  assert.equal(medium.calls, 0);
  assert.equal(low.calls, 0);
  assert.equal(material.calls, 0);
  assert.equal(optimizer.propLods.size, 0);
});
