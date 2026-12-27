const GB=1024**3,MB=1024**2;
export const TARGET_ASSET_MAX_BYTES=12*GB;
export function getDeviceProfile(input={}) {
 const nav=globalThis.navigator||{};
 const coarsePointer=input.coarsePointer??globalThis.matchMedia?.('(pointer:coarse)')?.matches??false;
 const reported=Number(input.deviceMemory??nav.deviceMemory);
 const ramGB=Number.isFinite(reported)&&reported>0?reported:(coarsePointer?4:8);
 const threads=Math.max(1,Number(input.hardwareConcurrency??nav.hardwareConcurrency)||4);
 const mobile=Boolean(coarsePointer||input.mobile);
 let tier,memoryWorkingSetBytes,assetCacheBytes,maxSingleModelBytes,maxPixelRatio,maxFoliageInstances,chunkSize,antialias;
 if(ramGB<=2){tier='low-memory';memoryWorkingSetBytes=384*MB;assetCacheBytes=192*MB;maxSingleModelBytes=32*MB;maxPixelRatio=1;maxFoliageInstances=1200;chunkSize=48;antialias=false;}
 else if(ramGB<=4){tier='phone-4gb';memoryWorkingSetBytes=768*MB;assetCacheBytes=512*MB;maxSingleModelBytes=128*MB;maxPixelRatio=1.25;maxFoliageInstances=2400;chunkSize=48;antialias=false;}
 else if(ramGB<=6){tier='phone-6gb';memoryWorkingSetBytes=1024*MB;assetCacheBytes=768*MB;maxSingleModelBytes=256*MB;maxPixelRatio=1.35;maxFoliageInstances=3600;chunkSize=56;antialias=false;}
 else if(ramGB<=8){tier='balanced';memoryWorkingSetBytes=1536*MB;assetCacheBytes=1*GB;maxSingleModelBytes=512*MB;maxPixelRatio=1.5;maxFoliageInstances=6000;chunkSize=64;antialias=!mobile;}
 else{tier='high-memory';memoryWorkingSetBytes=2*GB;assetCacheBytes=1536*MB;maxSingleModelBytes=1024*MB;maxPixelRatio=1.75;maxFoliageInstances=9000;chunkSize=72;antialias=!mobile;}
 const quota=Math.max(0,Number(input.quota)||0),usage=Math.max(0,Number(input.usage)||0);
 const storageAvailable=Math.max(0,quota-usage),storageReserve=512*MB;
 const localAssetBudgetBytes=quota>0?Math.min(TARGET_ASSET_MAX_BYTES,Math.max(0,storageAvailable-storageReserve)):0;
 return {tier,ramGB,threads,mobile,memoryWorkingSetBytes,assetCacheBytes,maxSingleModelBytes,maxPixelRatio,maxFoliageInstances,chunkSize,antialias,textureMaxSize:ramGB<=2?512:ramGB<=6?1024:ramGB<=8?2048:4096,targetAssetMaxBytes:TARGET_ASSET_MAX_BYTES,storageAvailable,storageReserve,localAssetBudgetBytes,canStore12GB:localAssetBudgetBytes>=TARGET_ASSET_MAX_BYTES};
}
