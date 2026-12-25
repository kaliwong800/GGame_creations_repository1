import test from 'node:test';
import assert from 'node:assert/strict';
import { EngineViewport } from '../src/viewport.js';
import { readFile } from 'node:fs/promises';

function makeViewport() {
  const canvas = { parentElement: { querySelector: () => null } };
  const model = { subscribe() {} };
  return new EngineViewport(canvas, model);
}

test('restoration keeps the old context marked lost until teardown finishes', async () => {
  const source = await readFile(new URL('../src/viewport.js', import.meta.url), 'utf8');
  const lostHandler = source.slice(source.indexOf("this.canvas.addEventListener('webglcontextlost'"), source.indexOf("this.contextRecoveryBound=true"));
  assert.ok(lostHandler.indexOf('this.releaseGraphicsContext()') < lostHandler.indexOf('this.contextLost=false'), 'release must run before clearing the lost-context flag');
});

test('restored WebGL handles do not trigger destruction of resources from the lost context', () => {
  const viewport = makeViewport();
  let stopped = 0, destroyed = 0, gpuDisposed = 0, pointerReleased = 0, overlayRemoved = 0;
  viewport.contextLost = true;
  viewport.app = {
    graphicsDevice: { contextLost: false, _destroyed: false, gl: { isContextLost: () => false } },
    stop() { stopped++; },
    destroy() { destroyed++; }
  };
  viewport.worldBuilderTools = { pointerUp() { pointerReleased++; }, dispose() { gpuDisposed++; } };
  viewport.performanceOptimizer = { overlay: { remove() { overlayRemoved++; } }, dispose() { gpuDisposed++; } };
  viewport.releaseGraphicsContext();
  assert.equal(stopped, 1);
  assert.equal(destroyed, 0, 'old AppBase must not destroy resources after its context has been restored');
  assert.equal(gpuDisposed, 0, 'custom GPU resources from the lost context must not be deleted');
  assert.equal(pointerReleased, 1);
  assert.equal(overlayRemoved, 1);
  assert.equal(viewport.app, null);
  assert.equal(viewport.contextLost, true, 'caller clears this only after release returns');
});

test('healthy Creator teardown still disposes resources normally', () => {
  const viewport = makeViewport();
  let destroyed = 0, gpuDisposed = 0;
  viewport.app = {
    graphicsDevice: { contextLost: false, _destroyed: false, gl: { isContextLost: () => false } },
    stop() {},
    destroy() { destroyed++; }
  };
  viewport.worldBuilderTools = { pointerUp() {}, dispose() { gpuDisposed++; } };
  viewport.performanceOptimizer = { overlay: { remove() {} }, dispose() { gpuDisposed++; } };
  viewport.releaseGraphicsContext();
  assert.equal(destroyed, 1);
  assert.equal(gpuDisposed, 2);
});
