import test from 'node:test';
import assert from 'node:assert/strict';
import {getDeviceProfile,TARGET_ASSET_MAX_BYTES} from '../src/device-profile.js';
import {getTextureTargetSize} from '../src/texture-budget.js';

test('Galaxy A16 class phone uses a safe 4 GB RAM working profile and uses 12 GB as the projected maximum',()=>{
 const p=getDeviceProfile({deviceMemory:4,coarsePointer:true,hardwareConcurrency:8,quota:16*1024**3,usage:2*1024**3});
 assert.equal(p.tier,'phone-4gb');
 assert.equal(p.memoryWorkingSetBytes,768*1024**2);
 assert.equal(p.assetCacheBytes,512*1024**2);
 assert.equal(p.maxSingleModelBytes,128*1024**2);
 assert.equal(p.maxPixelRatio,1.25);
 assert.equal(p.textureMaxSize,1024);
 assert.equal(p.antialias,false);
 assert.equal(p.targetAssetMaxBytes,12*1024**3);
 assert.equal(p.localAssetBudgetBytes,12*1024**3);
});
test('low-memory devices receive smaller working sets and imports',()=>{
 const p=getDeviceProfile({deviceMemory:2,coarsePointer:true});
 assert.equal(p.memoryWorkingSetBytes,384*1024**2);
 assert.equal(p.maxSingleModelBytes,32*1024**2);
 assert.equal(p.maxPixelRatio,1);
 assert.equal(p.textureMaxSize,512);
});
test('unknown mobile RAM is conservatively treated as a 4 GB phone',()=>{
 const p=getDeviceProfile({coarsePointer:true});
 assert.equal(p.ramGB,4);
 assert.equal(p.tier,'phone-4gb');
});
test('unknown storage does not promise local multi-gigabyte capacity',()=>{
 const p=getDeviceProfile({deviceMemory:4,coarsePointer:true});
 assert.equal(p.localAssetBudgetBytes,0);
 assert.equal(p.canStore12GB,false);
});
test('asset package has a 12 GB projected maximum and no minimum threshold',()=>{
 assert.equal(TARGET_ASSET_MAX_BYTES,12*1024**3);
 const p=getDeviceProfile({deviceMemory:4,coarsePointer:true,quota:2*1024**3,usage:256*1024**2});
 assert.equal(p.localAssetBudgetBytes,2*1024**3-256*1024**2-512*1024**2);
});

test('imported textures are proportionally downscaled to the device texture cap',()=>{
 assert.deepEqual(getTextureTargetSize(4096,2048,1024),{width:1024,height:512});
 assert.deepEqual(getTextureTargetSize(512,512,1024),{width:512,height:512});
 assert.equal(getTextureTargetSize(0,1024,1024),null);
});
