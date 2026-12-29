import test from 'node:test';
import assert from 'node:assert/strict';
import {stepMascotTag} from '../src/mascots.js';
const initial=()=>({x:[12,120],vx:[18,15],facing:[1,1],it:0,cooldown:0,phase:0});
test('mascot positions never leave the arena bounds',()=>{let state=initial();for(let i=0;i<4000;i++)state=stepMascotTag(state,160,1/60);assert.ok(state.x.every(x=>x>=0&&x<=132));});
test('chaser changes after a tag and receives a cooldown',()=>{let state={x:[48,62],vx:[18,-12],facing:[1,-1],it:0,cooldown:0,phase:0};state=stepMascotTag(state,180,1/60);assert.equal(state.it,1);assert.equal(state.cooldown,3);});
test('small and zero-width arenas safely clamp both mascots',()=>{let state=stepMascotTag(initial(),18,1/60);assert.deepEqual(state.x,[0,0]);});
test('a chaser closes distance faster than the fleeing mascot on an open lane',()=>{let state=initial(),before=Math.abs(state.x[1]-state.x[0]);for(let i=0;i<30;i++)state=stepMascotTag(state,260,1/60);assert.ok(state.x[1]>120,'the runner must move away from the chaser in the same direction');assert.ok(Math.abs(state.x[1]-state.x[0])<before,'the faster chaser must steadily close the gap');});

test('three-second tag cooldown prevents an immediate second tag',()=>{
 let state={x:[48,62],vx:[0,0],facing:[1,-1],it:0,cooldown:0,phase:0};
 state=stepMascotTag(state,240,1/60);
 assert.equal(state.it,1);
 assert.equal(state.cooldown,3);
 const tagged=state.it;
 state=stepMascotTag(state,240,1/60);
 assert.equal(state.it,tagged);
 assert.ok(state.cooldown>2.9);
});
test('mascots have a full-width chase lane and retain motion after a viewport resize',()=>{
 let state={x:[14,320],vx:[18,-12],facing:[1,-1],it:0,cooldown:0,phase:0};
 for(let i=0;i<60;i++)state=stepMascotTag(state,420,1/60);
 assert.ok(state.x[0]>=0&&state.x[1]<=392);
 assert.notDeepEqual(state.x,[14,320]);
});
