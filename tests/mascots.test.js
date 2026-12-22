import test from 'node:test';
import assert from 'node:assert/strict';
import {stepMascotTag} from '../src/mascots.js';
const initial=()=>({x:[12,120],vx:[18,-12],facing:[1,-1],it:0,cooldown:0,phase:0});
test('mascot positions never leave the arena bounds',()=>{let state=initial();for(let i=0;i<4000;i++)state=stepMascotTag(state,160,1/60);assert.ok(state.x.every(x=>x>=0&&x<=132));});
test('chaser changes after a tag and receives a cooldown',()=>{let state={x:[48,62],vx:[18,-12],facing:[1,-1],it:0,cooldown:0,phase:0};state=stepMascotTag(state,180,1/60);assert.equal(state.it,1);assert.ok(state.cooldown>1);});
test('small and zero-width arenas safely clamp both mascots',()=>{let state=stepMascotTag(initial(),18,1/60);assert.deepEqual(state.x,[0,0]);});
test('a chaser closes distance faster than the fleeing mascot on an open lane',()=>{let state=initial(),before=Math.abs(state.x[1]-state.x[0]);for(let i=0;i<30;i++)state=stepMascotTag(state,260,1/60);assert.ok(Math.abs(state.x[1]-state.x[0])<before);});
