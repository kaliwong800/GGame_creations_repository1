import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('Build 46 editor environment includes sky, ground texture and distant scenery', () => {
 const viewport = read('../src/viewport.js');
 for (const marker of ['this.createEditorEnvironment(device)', 'skyCanvas', 'skyGradient', 'groundCanvas', 'Distant Island Ridge', 'Distant Tree']) {
  assert.ok(viewport.includes(marker), `missing environment feature: ${marker}`);
 }
 assert.match(viewport, /Distant Island Ridge[\s\S]*?setLocalPosition\(Math\.cos\(angle\)\*radius,-7\+/);
});

test('GoreCreations is the creator identity while Islandfall remains the world label', () => {
 const html = read('../index.html');
 const manifest = read('../public/manifest.webmanifest');
 assert.match(html, /<title>GoreCreations Studio<\/title>/);
 assert.match(html, /<strong>GORECREATIONS<\/strong>/);
 assert.match(html, /ISLANDFALL \/ WORLD 01/);
 assert.match(manifest, /GoreCreations Studio/);
});

test('mascot script classes match animated SVG and CSS hooks', () => {
 const main = read('../src/main.js');
 const css = read('../src/style.css');
 for (const name of ['is-it', 'is-running', 'is-resting', 'tag-flash']) assert.ok(main.includes(name));
 assert.ok(css.includes('.aero-mascot .aero-arm'));
 assert.ok(css.includes('.aero-mascot .aero-leg'));
 assert.ok(css.includes('var(--facing'));
 assert.ok(css.includes('@keyframes tag-pop'));
 assert.match(css, /prefers-reduced-motion:reduce[^}]*\.aero-arm[^}]*\.aero-leg/);
});

test('terrain authoring controls connect to persistent sculpted mesh data', () => {
 const html = read('../index.html');
 const main = read('../src/main.js');
 const viewport = read('../src/viewport.js');
 const documentModel = read('../src/document.js');
 assert.match(html, /data-create="terrain"/);
 assert.match(html, /data-mode="sculpt"/);
 assert.match(html, /data-mode="lower"/);
 assert.match(html, /terrainBrushRadius/);
 assert.match(main, /viewport\.sculptRadius=Number/);
 assert.match(documentModel, /sculptTerrain\(id,x,z/);
 assert.match(viewport, /new pc\.Mesh\(this\.app\.graphicsDevice\)/);
 assert.match(viewport, /pc\.calculateNormals\(positions,indices\)/);
 assert.match(viewport, /rayTriangleDistance/);
 assert.match(viewport, /screenRay\(x,y\)[\s\S]*?this\.canvas\.width\/width/);
});

test('mobile undo and redo controls remain in the persistent bottom toolbar',()=>{const html=read('../index.html');assert.match(html,/<div class="project-tools">[\s\S]*?id="undo"[\s\S]*?id="redo"[\s\S]*?id="exportProject"/);});

test('service worker invalidates cached pre-terrain editor assets',()=>{const worker=read('../public/sw.js');assert.match(worker,/gorecreations-shell-v4/);});

test('Build 46 tag mascots layer over glass but remain behind header text',()=>{
 const html=read('../index.html'),css=read('../src/style.css');
 assert.match(html,/<footer[\\s\\S]*?<div id="aeroMascotLayer" class="aero-mascot-layer" aria-hidden="true"><\\/div><\\/div>/);
 assert.match(css,/\.aero-mascot-layer\\{position:absolute;inset:0;z-index:3/);
 assert.match(css,/\.topbar>\*,\.main-menu>\*\\{position:relative;z-index:4/);
});
test('Build 46 tag players chase, flee and reverse on handoff instead of running in a loop',()=>{
 const main=read('../src/main.js');
 assert.match(main,/const forwardGap=\(\)=>/);
 assert.match(main,/tagger=runner;runner=oldTagger;direction\*=-1/);
 assert.match(main,/classList\.toggle\('is-chasing',i===tagger\)[\s\S]*?classList\.toggle\('is-fleeing',i===runner\)/);
 assert.match(main,/Math\.sin\(now\/1500\+i\*2\)>.35\?6:0/);
});
