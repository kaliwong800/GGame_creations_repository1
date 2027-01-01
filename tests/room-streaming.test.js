import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const worldScene = read('../scenes/world.tscn');
const streamer = read('../scripts/kingdom_room_streamer.gd');
const courtyardScene = read('../scenes/kingdom_courtyard.tscn');
const courtyard = read('../scripts/kingdom_courtyard.gd');
const world = read('../scripts/phlegethon_world.gd');

test('the Godot world scene attaches the independent Kingdom room streamer', () => {
  assert.match(worldScene, /KingdomRoomStreaming/);
  assert.match(worldScene, /kingdom_room_streamer\.gd/);
  assert.match(streamer, /startup_deadline/);
  assert.match(streamer, /KingdomStarterGeometry/);
  assert.match(streamer, /await get_tree\(\)\.process_frame/);
  assert.doesNotMatch(streamer, /await get_parent\(\)\.ready/);
});

test('the courtyard is a separate PackedScene and is background-loaded before activation', () => {
  assert.match(streamer, /kingdom_courtyard\.tscn/);
  assert.match(streamer, /load_threaded_request/);
  assert.match(streamer, /courtyard_build_completed/);
  assert.match(streamer, /await courtyard_build_completed/);
  assert.doesNotMatch(streamer, /await next_room\.ready/);
  assert.match(courtyard, /signal build_completed/);
  assert.match(courtyard, /build_completed\.emit\(\)/);
  assert.match(streamer, /previous_room\.queue_free\(\)/);
  assert.match(streamer, /THREAD_LOAD_LOADED/);
  assert.match(courtyardScene, /kingdom_courtyard\.gd/);
});

test('room handoff hides the previous room before freeing it and preserves room state', () => {
  assert.match(streamer, /previous_room\.visible = false/);
  assert.match(streamer, /next_room\.visible = true/);
  assert.match(streamer, /previous_room\.queue_free\(\)/);
  assert.match(streamer, /_room_states\[_active_room_id\]/);
  assert.match(streamer, /camera_pitch/);
});

test('the doorway supports mouse, touch, keyboard, gamepad and an on-screen prompt', () => {
  assert.match(streamer, /InputEventMouseButton/);
  assert.match(streamer, /InputEventScreenTouch/);
  assert.match(streamer, /KEY_E/);
  assert.match(streamer, /JOY_BUTTON_X/);
  assert.match(streamer, /_prompt_button\.pressed\.connect/);
  assert.match(streamer, /collision_layer = DOOR_COLLISION_LAYER/);
  assert.match(streamer, /PhysicsRayQueryParameters3D/);
  assert.match(streamer, /var previous_door_parent := _door_body\.get_parent\(\)/);
  assert.match(streamer, /previous_door_parent\.remove_child\(_door_body\)/);
});

test('courtyard geometry has a collidable floor and perimeter, with a detailed open-sky layout', () => {
  assert.match(courtyard, /await _build_courtyard\(\)/);
  assert.match(courtyard, /build_completed\.emit\(\)/);
  assert.match(courtyard, /await get_tree\(\)\.process_frame/);
  assert.match(courtyard, /Courtyard stone foundation/);
  assert.match(courtyard, /West courtyard perimeter wall/);
  assert.match(courtyard, /East courtyard perimeter wall/);
  assert.match(courtyard, /Courtyard full-height column/);
  assert.match(courtyard, /Fountain water surface/);
  assert.match(courtyard, /solid: bool = false/);
  assert.match(courtyard, /StaticBody3D\.new\(\)/);
});

test('room streaming does not bypass the separate Kingdom-to-Hell story gate', () => {
  assert.match(world, /ACTIVE_FLOOR_ID := "kingdom"/);
  assert.match(world, /active_floor_id = ACTIVE_FLOOR_ID/);
  assert.match(world, /other_floor_loaded=false/);
});
