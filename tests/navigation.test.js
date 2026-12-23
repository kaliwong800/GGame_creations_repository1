import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const map=readFileSync(new URL('../src/MapRenderer.js',import.meta.url),'utf8');

test('all four top-level tabs have matching view panels',()=>{
  for(const view of ['creator','map','inspect','play']){
    assert.match(html,new RegExp('data-view="'+view+'"'),view+' navigation tab is missing');
    assert.match(html,new RegExp('id="'+({creator:'creatorView',map:'mapView',inspect:'inspectView',play:'playView'}[view])+'"'),view+' view panel is missing');
  }
});

test('Creator and World Map retain the shared editable scene',()=>{
  assert.match(html,/id="viewport"/);
  assert.match(html,/id="mapViewportHost"/);
  assert.match(main,/viewportManager\?\.show\(view\)/);
  assert.match(main,/mapRenderer\?\.setActive\(!document\.hidden&&view==='map'\)/);
});

test('First-Person and Play Game share one persistent Godot runtime',()=>{
  assert.equal((html.match(/id="playableIslandFrame"/g)||[]).length,1);
  assert.match(html,/id="inspectGameHost"/);
  assert.match(html,/id="playGameHost"/);
  assert.match(main,/host\.append\(frame\)/);
  assert.doesNotMatch(main,/frame\.src='about:blank'/);
});

test('First-Person minimap opens the full World Map',()=>{
  assert.match(html,/id="inspectMiniMap"/);
  assert.match(html,/id="inspectMiniMapButton"/);
  assert.match(main,/inspectMiniMapButton.*switchView\('map'\)/);
  assert.match(map,/drawMiniMap\(\)/);
});

test('Play Game has a return path to Creator Studio and stays hidden when inactive',()=>{
  assert.match(html,/id="playBack"/);
  assert.match(readFileSync(new URL('../src/style.css',import.meta.url),'utf8'),/\.play-view\[hidden\]\{display:none!important\}/);
  assert.match(main,/playBack.*switchView\('creator'\)/);
});
