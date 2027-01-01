# Blender source and GLB delivery workflow

This repository currently consumes binary glTF 2.0 (.glb) assets. Keep the editable Blender source (.blend) as the authoring master and export a separate GLB for the Creator Studio and Godot runtime. Do not overwrite the source file with an export.

## Authoring baseline

- Use Blender 4.5 LTS or a later version whose bundled glTF 2.0 exporter is verified against both runtimes.
- Set scene units to Metric and author at 1 Blender unit = 1 metre.
- Apply object rotation and scale before final export; keep the asset root at a documented origin/pivot.
- Use Principled BSDF materials with metallic/roughness values. Keep image textures embedded in the GLB; use PNG for lossless maps and JPEG only where lossy color compression is acceptable.
- Normal maps must use tangent-space data with the image set to Non-Color and the normal-map node connected to the Principled BSDF normal input.
- Keep collision proxies in a separate, clearly named collection. They are authoring metadata/proxies, not a substitute for the visible high-detail render mesh.
- Keep each independently streamed room or prop set as its own asset. Do not combine the Kingdom courtyard and throne room into one always-loaded model.

## Export

Use Blender's built-in glTF 2.0 exporter and choose glTF Binary (.glb) so geometry, materials, and textures travel together.

Recommended settings:
- Format: glTF Binary (.glb)
- Include: selected objects or the intended asset collection only
- Transform: +Y Up
- Materials: Export
- Images: PNG unless a measured size trade-off justifies JPEG
- Animation mode: Actions for character clip libraries; stash/push each intended action to an NLA track before export
- Export only the intended collection and its nested collections; exclude cameras, lights, staging helpers, and unrelated room geometry unless they are part of the asset

The exporter triangulates non-triangle faces for delivery. Inspect the exported triangle count rather than assuming Blender's displayed polygon count is the runtime count.

## Import and verification

Creator Studio accepts GLB files through its persistent local asset store. Before saving, the importer validates:
- GLB magic, version 2, and exact declared file length
- chunk boundaries/alignment and first JSON chunk
- JSON metadata structure
- one embedded binary buffer, with no external buffer URI
- no external image URI; textures must be embedded
- mesh primitive metadata and optional animation/skin/material/texture arrays

After import, verify:
1. dimensions and pivot against the source scene;
2. face orientation and normals, including back-face-sensitive thin surfaces;
3. PBR material and texture parity in both PlayCanvas and Godot;
4. animation clip names, rig hierarchy, skin bindings, and rest pose;
5. collision proxies separately from render geometry;
6. texture dimensions against the detected device profile;
7. triangle count, mesh/material splits, draw calls, memory cost, and room-streaming boundaries.

Do not lower visible mesh detail to meet a budget. Prefer merging compatible static geometry, instancing repeated parts, culling non-visible chunks, and separating room assets so only the active room is resident.

## Known limitation

A Blender executable/editor integration and a verified .blend source asset are not currently part of the connected project workflow. This document defines the handoff contract; it does not claim that a Blender model or render has been produced. The current importer is GLB-only and rejects external sidecar dependencies.
