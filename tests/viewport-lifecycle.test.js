import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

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
  assert.match(method, /if\(!contextLost\)\{[\s\S]*material\.destroy/);
});
