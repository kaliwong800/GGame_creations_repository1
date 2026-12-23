const SUPPORTED_GAME_KINDS = new Set(['box','sphere','cylinder','capsule','cone','plane','group','light']);

export function buildCreatorScenePayload(entities) {
  if (!Array.isArray(entities)) throw new TypeError('Creator scene entities must be an array.');
  const synced = [];
  const unsupported = new Set();
  for (const entity of entities) {
    if (!entity || typeof entity !== 'object') continue;
    if (!SUPPORTED_GAME_KINDS.has(entity.kind)) {
      unsupported.add(String(entity.kind || 'unknown'));
      continue;
    }
    synced.push({
      id: entity.id,
      name: entity.name,
      kind: entity.kind,
      parentId: entity.parentId || null,
      position: entity.position,
      rotation: entity.rotation,
      scale: entity.scale,
      color: entity.color,
      visible: entity.visible !== false
    });
  }
  return {
    payload: { format: 'GoreIslandCreatorScene', version: 1, entities: synced },
    syncedCount: synced.length,
    unsupportedCount: entities.filter(entity => entity && typeof entity === 'object' && !SUPPORTED_GAME_KINDS.has(entity.kind)).length,
    unsupportedKinds: [...unsupported].sort()
  };
}
