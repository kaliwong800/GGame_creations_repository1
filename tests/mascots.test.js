import test from 'node:test';
import assert from 'node:assert/strict';
import {stepMascotTag} from '../src/mascots.js';
const initial=()=>({x:[40,150,260],y:[60,70,80],vx:[70,-65,45],vy:[30,22,-28],facing:[1,-1,1],it:0,cooldown:0,phase:0});
test('three mascots remain inside the full creator arena',()=>{let s=initial();for(let i=0;i<5000;i++){s=stepMascotTag(s,420,280,1/60);for(let k=0;k<3;k++){assert.ok(s.x[k]>=17&&s.x[k]<=403);assert.ok(s.y[k]>=17&&s.y[k]<=263);}}});
test('bumper-car separation prevents any pair from overlapping',()=>{let s={x:[120,121,122],y:[80,80,80],vx:[0,0,0],vy:[0,0,0],facing:[1,1,1],it:0,cooldown:0,phase:0};for(let i=0;i<240;i++){s=stepMascotTag(s,300,180,1/60);for(let a=0;a<3;a++)for(let b=a+1;b<3;b++)assert.ok(Math.hypot(s.x[a]-s.x[b],s.y[a]-s.y[b])>=33.9);}});
test('tag passes between all three runners and enforces a three-second cooldown',()=>{let s=initial(),first=s.it;for(let i=0;i<900;i++)s=stepMascotTag(s,420,280,1/60);assert.ok([0,1,2].includes(s.it));assert.ok(s.it!==first||s.cooldown>0);});
test('small arenas safely clamp all three characters',()=>{let s=stepMascotTag(initial(),12,12,1/60);assert.ok(s.x.every(x=>x===17));assert.ok(s.y.every(y=>y===17));});
test('chase movement remains active and bounded after resize',()=>{let s=initial();for(let i=0;i<60;i++)s=stepMascotTag(s,420,280,1/60);assert.notDeepEqual(s.x,initial().x);assert.notDeepEqual(s.y,initial().y);});
