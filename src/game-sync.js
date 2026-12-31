const PRIMITIVE_KINDS = new Set(['box','sphere','cylinder','capsule','cone','plane','arch','floorTiles','floorInlays','flame','group','light']);
const MAX_MODEL_DATA_CHARS = 2_500_000;

export function buildCreatorScenePayload(entities) {
  if (!Array.isArray(entities)) throw new TypeError('Creator scene entities must be an array.');
  const synced = [];
  const unsupported = new Set();
  let unsupportedCount = 0;
  for (const entity of entities) {
    if (!entity || typeof entity !== 'object') continue;
    const kind = String(entity.kind || 'unknown');
    const common = {
      id: entity.id,
      floorId: entity.floorId || 'kingdom',
      name: entity.name,
      kind,
      parentId: entity.parentId || null,
      position: entity.position,
      rotation: entity.rotation,
      scale: entity.scale,
      color: entity.color,
      materialData: entity.materialData || {roughness:.72,metallic:0,emission:0},
      materialGraph: entity.materialGraph || null,
      physicsData: entity.physicsData || {bodyType:'static',mass:1,collision:true,layer:1,mask:1},
      visible: entity.visible !== false
    };
    if (PRIMITIVE_KINDS.has(kind)) {
      synced.push(common);
      continue;
    }
    if (kind === 'terrain' && entity.terrainData && Array.isArray(entity.terrainData.heights)) {
      synced.push({...common, terrainData: entity.terrainData});
      continue;
    }
    if (kind === 'foliage' && entity.foliageData && Array.isArray(entity.foliageData.instances)) {
      synced.push({...common, foliageData: entity.foliageData});
      continue;
    }
    if (kind === 'model' && typeof entity.modelAssetId === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(entity.modelAssetId)) {
      synced.push({...common, modelAssetId: entity.modelAssetId, modelAssetSize: Math.max(0,Number(entity.modelAssetSize)||0)});
      continue;
    }
    if (kind === 'model' && typeof entity.modelData === 'string' &&
        entity.modelData.startsWith('data:model/gltf-binary;base64,') &&
        entity.modelData.length <= MAX_MODEL_DATA_CHARS) {
      synced.push({...common, modelData: entity.modelData});
      continue;
    }
    unsupportedCount += 1;
    unsupported.add(kind === 'model' ? 'model (missing or exceeds sync size limit)' : kind);
  }
  return {
    payload: {format: 'ApotheosisCreatorScene', version: 1, entities: synced},
    syncedCount: synced.length,
    unsupportedCount,
    unsupportedKinds: [...unsupported].sort()
  };
}
