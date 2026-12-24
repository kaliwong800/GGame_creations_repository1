import test from 'node:test';
import assert from 'node:assert/strict';
import {getStorageCapacity,MAX_MODEL_BYTES,TARGET_ASSET_BUDGET_BYTES} from '../src/store.js';

test('reports actual browser quota and remaining space without claiming unavailable capacity',()=>{
 const value=getStorageCapacity({usage:3*1024**3,quota:10*1024**3});
 assert.equal(value.available,7*1024**3);
 assert.equal(value.assetAvailable,6.5*1024**3);
 assert.equal(value.baselineMet,false);
 assert.equal(value.targetMet,false);
 assert.equal(value.reported,true);
});
test('only reports the 12 GB target as supported when browser quota reaches it',()=>{
 const value=getStorageCapacity({usage:2*1024**3,quota:14.5*1024**3});
 assert.equal(value.baselineMet,true);
 assert.equal(value.targetMet,true);
 assert.equal(value.available,12.5*1024**3);
 assert.equal(value.assetAvailable,12*1024**3);
});
test('defines a phone-safe 128 MB single-model ceiling and 12 GB total asset budget',()=>{
 assert.equal(MAX_MODEL_BYTES,128*1024**2);
 assert.equal(TARGET_ASSET_BUDGET_BYTES,12*1024**3);
});
test('unknown storage quota is never represented as available capacity',()=>{
 const value=getStorageCapacity({});
 assert.equal(value.reported,false);
 assert.equal(value.available,0);
 assert.equal(value.targetMet,false);
});
