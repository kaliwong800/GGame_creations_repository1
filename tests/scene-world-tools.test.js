import test from 'node:test';
import assert from 'node:assert/strict';
import { SceneDocument } from '../src/document.js';
import { createTerrainData, brushWeight, WorldBuilderTools } from '../src/world-builder-tools.js';

test('terrain data has a complete finite height grid and bounded resolution',()=>{
  const data=createTerrainData({width:128,depth:96,segments:32});
  assert.equal(data.heights.length,33*33);
  assert.ok(data.heights.every(value=>value===0));
  assert.equal(data.width,128);
  assert.equal(data.depth,96);
  assert.throws(()=>createTerrainData({segments:0}),{name:'RangeError'}); // default resolution is used for invalid zero.
});

test('brush falloff supports smooth, linear and sharp curves',()=>{
  assert.equal(brushWeight(0,5,'smooth'),1);
  assert.equal(brushWeight(2.5,5,'linear'),.5);
  assert.equal(brushWeight(2.5,5,'sharp'),.25);
  assert.equal(brushWeight(5,5),0);
  assert.equal(brushWeight(6,5),0);
});

test('scene document persists validated terrain and foliage entities',()=>{
  const model=new SceneDocument();
  const terrain=model.add({name:'Terrain',kind:'terrain',terrainData:createTerrainData({segments:16})});
  const foliage=model.add({name:'Grass',kind:'foliage',parentId:terrain.id,foliageData:{type:'grass',revision:0,instances:[{position:[1,0,2],scale:1,rotation:25,normal:[0,1,0]}]}});
  assert.equal(model.entities.find(item=>item.id===terrain.id).terrainData.heights.length,17*17);
  assert.equal(model.entities.find(item=>item.id===foliage.id).foliageData.instances.length,1);
  const saved=model.serialize();
  const restored=new SceneDocument();restored.replace(saved.entities);
  assert.equal(restored.entities.find(item=>item.id===foliage.id).parentId,terrain.id);
  assert.equal(restored.entities.find(item=>item.id===foliage.id).foliageData.type,'grass');
});

test('terrain transient updates commit and undo complete height grids',()=>{
  const model=new SceneDocument();
  const terrain=model.add({kind:'terrain',terrainData:createTerrainData({segments:16})});
  const before=model.entities.find(item=>item.id===terrain.id).terrainData;
  const heights=before.heights.slice();heights[0]=3;
  model.updateManyTransient([{id:terrain.id,patch:{terrainData:{...before,heights,revision:1,dirtyChunks:['0,0']}}}]);
  model.commit();
  assert.equal(model.entities.find(item=>item.id===terrain.id).terrainData.heights[0],3);
  assert.equal(model.undo(),true);
  assert.equal(model.entities.find(item=>item.id===terrain.id).terrainData.heights[0],0);
  assert.equal(model.redo(),true);
  assert.equal(model.entities.find(item=>item.id===terrain.id).terrainData.heights[0],3);
});

test('world tools enforce brush, scatter and supported grid settings',()=>{
  const model=new SceneDocument();
  const viewport={model,app:{},camera:{},canvas:{}};
  const tools=new WorldBuilderTools(viewport);
  tools.setBrush({mode:'flatten',radius:8,strength:2,falloff:'linear'});
  tools.setScatter({type:'rock',density:.25,slopeLimit:35,scaleMin:.7,scaleMax:1.3});
  tools.setGrid(.5,true);
  assert.equal(tools.brush.mode,'flatten');
  assert.equal(tools.scatter.type,'rock');
  assert.deepEqual(tools.snapPosition([1.24,1.76,7.4]),[1,2,7.5]);
  assert.throws(()=>tools.setGrid(2,true),RangeError);
  assert.throws(()=>tools.setBrush({mode:'explode'}),RangeError);
});
