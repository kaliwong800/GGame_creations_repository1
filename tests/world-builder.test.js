import test from "node:test";
import assert from "node:assert/strict";
import { brushWeight, createTerrainData } from "../src/world-builder-tools.js";

test("terrain brush weight is zero at and outside the radius",()=>{
 assert.equal(brushWeight(10,10),0);
 assert.equal(brushWeight(11,10),0);
 assert.equal(brushWeight(0,0),0);
});
test("terrain brush supports linear, sharp and smooth falloff",()=>{
 assert.equal(brushWeight(0,10,"linear"),1);
 assert.equal(brushWeight(5,10,"linear"),.5);
 assert.equal(brushWeight(5,10,"sharp"),.25);
 assert.equal(brushWeight(5,10,"smooth"),.5);
});
test("terrain data creates a bounded editable heightfield",()=>{
 const terrain=createTerrainData({width:32,depth:64,segments:16});
 assert.equal(terrain.width,32);
 assert.equal(terrain.depth,64);
 assert.equal(terrain.segments,16);
 assert.equal(terrain.heights.length,289);
 assert.equal(terrain.revision,0);
});
test("terrain dimensions are clamped to supported mobile-safe bounds",()=>{
 const terrain=createTerrainData({width:4096,depth:-5,segments:512});
 assert.equal(terrain.width,1024);
 assert.equal(terrain.depth,16);
 assert.equal(terrain.segments,256);
 assert.equal(terrain.heights.length,66049);
});
