import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../src/world-builder-tools.js',import.meta.url),'utf8');
const optimizer=readFileSync(new URL('../src/performance-optimizer.js',import.meta.url),'utf8');
test('foliage builds only authored high-detail mesh buffers',()=>{
 assert.match(source,/const high=this\.makeInstancedSet\(node,points,origin,record\.data\.type,'high'\)/);
 assert.doesNotMatch(source,/makeInstancedSet\(node,points,origin,record\.data\.type,'medium'\)/);
 assert.doesNotMatch(source,/makeInstancedSet\(node,points,origin,record\.data\.type,'low'\)/);
 assert.match(source,/mi\.visible=lod==='high'/);
});
test('runtime foliage LOD switching cannot replace full-detail foliage',()=>{
 assert.match(optimizer,/updateFoliageLod\(\)\s*\{\s*\/\/ Quality lock: foliage keeps its authored high-detail meshes at every distance/);
 assert.match(optimizer,/updatePropLods\(\)\s*\{\s*\/\/ Authored render components remain enabled at every distance/);
});

test('Creator rendering uses the device native pixel ratio without tier downscaling',()=>{
 const viewport=readFileSync(new URL('../src/viewport.js',import.meta.url),'utf8');
 const optimizer=readFileSync(new URL('../src/performance-optimizer.js',import.meta.url),'utf8');
 assert.match(viewport,/device\.maxPixelRatio=globalThis\.devicePixelRatio\|\|1/);
 assert.match(viewport,/graphicsDevice\.maxPixelRatio=globalThis\.devicePixelRatio\|\|1/);
 assert.match(optimizer,/device\.maxPixelRatio=window\.devicePixelRatio\|\|1/);
});
