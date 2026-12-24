import test from 'node:test';
import assert from 'node:assert/strict';
import {getDeviceProfile,TARGET_ASSET_MIN_BYTES,TARGET_ASSET_MAX_BYTES} from '../src/device-profile.js';

test('Galaxy A16 class phone uses a safe 4 GB RAM working profile and keeps the 8–12 GB asset target',()=>{
 const p=getDeviceProfile({deviceMemory:4,coarsePointer:true,hardwareConcurrency:8,quota:16*1024**3,usage:2*1024**3});
 assert.equal(p.tier,'phone-4gb');
 assert.equal(p.memoryWorkingSetBytes,768*1024**2);
 assert.equal(p.assetCacheBytes,192*1024**2);
 assert.equal(p.maxSingleModelBytes,128*1024**2);
 assert.equal(p.maxPixelRatio,1.25);
 assert.equal(p.antialias,false);
 assert.equal(p.targetAssetMinBytes,8*1024**3);
 assert.equal(p.targetAssetMaxBytes,12*1024**3);
 assert.equal(p.localAssetBudgetBytes,12*1024**3);
 assert.equal(p.canStore8GB,true);
 assert.equal(p.canStore12GB,true);
});
test('low-memory devices receive smaller working sets and imports',()=>{
 const p=getDeviceProfile({deviceMemory:2,coarsePointer:true});
 assert.equal(p.memoryWorkingSetBytes,384*1024**2);
 assert.equal(p.maxSingleModelBytes,32*1024**2);
 assert.equal(p.maxPixelRatio,1);
});
test('unknown mobile RAM is conservatively treated as a 4 GB phone',()=>{
 const p=getDeviceProfile({coarsePointer:true});
 assert.equal(p.ramGB,4);
 assert.equal(p.tier,'phone-4gb');
});
test('unknown storage does not promise local multi-gigabyte capacity',()=>{
 const p=getDeviceProfile({deviceMemory:4,coarsePointer:true});
 assert.equal(p.localAssetBudgetBytes,0);
 assert.equal(p.canStore8GB,false);
 assert.equal(p.canStore12GB,false);
});
test('asset package target constants remain 8 GB minimum and 12 GB maximum',()=>{
 assert.equal(TARGET_ASSET_MIN_BYTES,8*1024**3);
 assert.equal(TARGET_ASSET_MAX_BYTES,12*1024**3);
});
