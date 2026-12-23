import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCreatorScenePayload } from '../src/game-sync.js';

test('creator scene sync preserves supported primitives, transforms and hierarchy', () => {
  const result = buildCreatorScenePayload([
    {id:'ground',name:'Ground',kind:'plane',parentId:null,position:[0,0,0],rotation:[0,0,0],scale:[12,1,12],color:'#344d3d',visible:true},
    {id:'wall',name:'Wall',kind:'box',parentId:'ground',position:[1,2,3],rotation:[0,45,0],scale:[2,3,1],color:'#ffffff',visible:false}
  ]);
  assert.equal(result.syncedCount, 2);
  assert.equal(result.unsupportedCount, 0);
  assert.equal(result.payload.format, 'GoreIslandCreatorScene');
  assert.equal(result.payload.entities[1].parentId, 'ground');
  assert.deepEqual(result.payload.entities[1].position, [1,2,3]);
  assert.equal(result.payload.entities[1].visible, false);
});

test('creator scene sync explicitly reports terrain, foliage and imported models not yet supported by Godot sync', () => {
  const result = buildCreatorScenePayload([
    {id:'t',kind:'terrain'}, {id:'f',kind:'foliage'}, {id:'m',kind:'model'}, {id:'b',kind:'box'}
  ]);
  assert.equal(result.syncedCount, 1);
  assert.equal(result.unsupportedCount, 3);
  assert.deepEqual(result.unsupportedKinds, ['foliage','model','terrain']);
  assert.equal(result.payload.entities[0].id, 'b');
});

test('creator scene sync rejects non-array input', () => {
  assert.throws(() => buildCreatorScenePayload(null), TypeError);
});
