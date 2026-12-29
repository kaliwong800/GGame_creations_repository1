import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const world = readFileSync(new URL('../scripts/phlegethon_world.gd', import.meta.url), 'utf8');
const optimizer = readFileSync(new URL('../src/performance-optimizer.js', import.meta.url), 'utf8');

test('Kingdom fallback batches static visuals without deleting collision bodies', () => {
  const buildStart = world.indexOf('func _build_kingdom_fallback()');
  const buildEnd = world.indexOf('\nfunc _build_phlegethon_prologue()', buildStart);
  assert.ok(buildStart >= 0 && buildEnd > buildStart, 'Kingdom fallback generator must exist');
  const build = world.slice(buildStart, buildEnd);
  assert.match(build, /_creator_optimize_static_glb\(room\)/,
    'the completed single-building room must be statically batched');
  assert.match(build, /static_visual_batches=enabled/,
    'runtime diagnostics must identify the optimized room path');
  assert.match(build, /StaticBody3D\.new\(\)/,
    'solid architectural pieces must retain static collision bodies');
  assert.match(build, /CollisionShape3D\.new\(\)/,
    'the room must retain its collision shapes');
  assert.match(build, /cylinder_mesh\.radial_segments = 32/,
    'pillar cylinders must use the reduced, still-smooth tessellation');
  assert.match(build, /candle_mesh\.radial_segments = 24/,
    'small chandelier candles must use a proportionate tessellation');
});

test('static mesh batching remains material-aware and excludes animated or transparent meshes', () => {
  const start = world.indexOf('func _creator_optimize_static_glb(');
  const end = world.indexOf('\nfunc ', start + 5);
  const optimizer = world.slice(start, end);
  assert.match(optimizer, /AnimationPlayer/);
  assert.match(optimizer, /AnimationTree/);
  assert.match(optimizer, /Skeleton3D/);
  assert.match(optimizer, /TRANSPARENCY_DISABLED/);
  assert.match(optimizer, /get_active_material/);
  assert.match(optimizer, /append_from\(instance\.mesh, surface, relative_transform\)/);
  assert.match(optimizer, /instance\.queue_free\(\)/,
    'only merged visual instances are removed; parent collision bodies remain');
});

test('runtime optimizer avoids redundant per-frame visibility and LOD writes', () => {
  assert.match(optimizer, /if\(item\.node\.enabled!==enabled\)item\.node\.enabled=enabled/,
    'root chunk visibility must only be assigned when it changes');
  assert.match(optimizer, /if\(chunk\.node\.enabled!==show\)chunk\.node\.enabled=show/,
    'terrain and foliage chunk visibility must only be assigned when it changes');
  assert.match(optimizer, /if\(chunk\.currentLod!==level\)/,
    'foliage mesh visibility must only be rewritten when crossing an LOD band');
});


test('phone profile preserves native 3D render resolution instead of trading visual quality for frame rate', () => {
  const profileStart = world.indexOf('func _apply_phone_performance_profile()');
  const profileEnd = world.indexOf('\\nfunc ', profileStart + 5);
  const profile = world.slice(profileStart, profileEnd);
  assert.match(profile, /scaling_3d_scale = 1\\.0/,
    'mobile performance settings must not reduce the room render resolution');
  assert.doesNotMatch(profile, /scaling_3d_scale = 0\\.(?:8|9)/,
    'phone RAM tiers must not silently lower visual resolution');
});
