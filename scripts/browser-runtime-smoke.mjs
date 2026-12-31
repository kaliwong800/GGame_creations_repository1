import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const root = path.resolve('site');
const mime = {
  '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm',
  '.pck': 'application/octet-stream', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json'
};
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const target = path.resolve(root, '.' + pathname);
  if (!target.startsWith(root + path.sep) && target !== root) {
    res.writeHead(403).end();
    return;
  }
  fs.stat(target, (err, stat) => {
    const file = err ? path.join(target, 'index.html') : stat.isDirectory() ? path.join(target, 'index.html') : target;
    fs.readFile(file, (readErr, data) => {
      if (readErr) { res.writeHead(404).end('Not found'); return; }
      res.writeHead(200, {
        'content-type': mime[path.extname(file)] || 'application/octet-stream',
        'cache-control': 'no-store',
        'cross-origin-opener-policy': 'same-origin',
        'cross-origin-embedder-policy': 'require-corp'
      }).end(data);
    });
  });
});

const errors = [];
const debugDir = path.resolve('browser-runtime-debug');
fs.mkdirSync(debugDir, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  args: ['--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader']
});
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function inspectCanvas(page, base64) {
  return page.evaluate(async encoded => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + encoded;
    await image.decode();
    const sample = document.createElement('canvas');
    sample.width = image.naturalWidth;
    sample.height = image.naturalHeight;
    const context = sample.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0);
    const colors = new Set();
    let minLuma = 255;
    let maxLuma = 0;
    let coloredSamples = 0;
    for (let y = 0.1; y <= 0.9; y += 0.1) {
      for (let x = 0.1; x <= 0.9; x += 0.1) {
        const pixel = context.getImageData(Math.floor(sample.width * x), Math.floor(sample.height * y), 1, 1).data;
        if (pixel[3] > 0) {
          colors.add(pixel.slice(0, 3).join(','));
          const luma = Math.round(pixel[0] * 0.2126 + pixel[1] * 0.7152 + pixel[2] * 0.0722);
          minLuma = Math.min(minLuma, luma);
          maxLuma = Math.max(maxLuma, luma);
          if (Math.max(pixel[0], pixel[1], pixel[2]) - Math.min(pixel[0], pixel[1], pixel[2]) > 8) coloredSamples++;
        }
      }
    }
    return {
      distinctScenePixels: colors.size,
      lumaRange: maxLuma - minLuma,
      coloredSamples,
      screenshot: [sample.width, sample.height]
    };
  }, base64);
}

try {
  await new Promise(resolve => server.listen(4173, '127.0.0.1', resolve));
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', error => errors.push('page: ' + error.message + '\n' + (error.stack || 'stack unavailable')));
  page.on('console', message => {
    if (message.type() === 'error') errors.push('console: ' + message.text());
  });
  page.on('requestfailed', request => {
    const failure = request.failure()?.errorText || 'unknown';
    // A deliberate iframe navigation cancels outstanding requests from the old
    // document. Chromium reports that normal cancellation as ERR_ABORTED; it is
    // not a failed asset request. Keep all other Godot network failures fatal.
    if (request.url().includes('/game/') && failure !== 'net::ERR_ABORTED') {
      errors.push('request: ' + request.url() + ' · ' + failure);
    }
  });

  const appUrl = 'http://localhost:4173/?capture=1';
  await page.goto(appUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  const secureOrigin = await page.evaluate(() => ({ secure: window.isSecureContext, isolated: window.crossOriginIsolated, origin: location.origin }));
  if (!secureOrigin.secure) throw new Error('Godot browser smoke test requires a secure top-level context: ' + JSON.stringify(secureOrigin));
  await page.locator('[data-view="creator"]').click();
  await page.locator('#viewport').waitFor({ state: 'visible' });
  if (!(await page.locator('#addTerrain').isVisible())) throw new Error('Creator building tools are not visible');
  try {
    await page.waitForFunction(() => {
      const state = document.querySelector('#saveState')?.textContent || '';
      const scene = document.querySelector('#sceneStatus')?.textContent || '';
      const capture = window.__apotheosisCapture;
      const viewport = capture?.viewport;
      const model = capture?.model;
      const synced = viewport && viewport.nodes?.size > 0
        && viewport.syncRevision === viewport.syncedRevision
        && !viewport.syncPromise && !viewport.syncError;
      return state.includes('CREATOR BOOT FAILED')
        || (!!viewport?.app && Array.isArray(model?.entities) && model.entities.length > 0
          && synced && /LIVE SCENE|KINGDOM|PHLEGETHON/i.test(scene));
    }, null, { timeout: 60000 });
  } catch (error) {
    const creatorBootDiagnostic = await page.evaluate(() => ({
      saveState: document.querySelector('#saveState')?.textContent || null,
      sceneStatus: document.querySelector('#sceneStatus')?.textContent || null,
      captureHook: !!window.__apotheosisCapture,
      engineStatus: document.querySelector('#engineStatus')?.textContent || null,
      documentReadyState: document.readyState,
      viewportApp: !!window.__apotheosisCapture?.viewport?.app,
      entityCount: window.__apotheosisCapture?.model?.entities?.length ?? null,
      syncedNodes: window.__apotheosisCapture?.viewport?.nodes?.size ?? null,
      syncRevision: window.__apotheosisCapture?.viewport?.syncRevision ?? null,
      syncedRevision: window.__apotheosisCapture?.viewport?.syncedRevision ?? null,
      syncError: window.__apotheosisCapture?.viewport?.syncError?.message || null,
      syncPending: !!window.__apotheosisCapture?.viewport?.syncPromise,
      database: indexedDB.databases ? null : 'enumeration unavailable'
    }));
    throw new Error('Creator boot status timed out: ' + JSON.stringify({ ...creatorBootDiagnostic, pageErrors: errors.slice(-12) }) + ' · ' + error.message);
  }
  const bootState = await page.locator('#saveState').textContent();
  if (bootState?.includes('CREATOR BOOT FAILED')) throw new Error('Creator startup failed before First-Person test: ' + bootState + ' · ' + await page.locator('#sceneStatus').textContent().catch(() => ''));
  // Verify the normal Creator camera actually paints the authored scene before moving
  // the camera to the distant overhead diagnostic position below.
  await delay(900);
  const creatorFrame = await page.locator('#viewport').screenshot({ animations: 'disabled', timeout: 30000 });
  const creatorVisual = await inspectCanvas(page, creatorFrame.toString('base64'));
  if (creatorVisual.distinctScenePixels < 8 || creatorVisual.coloredSamples < 8 || creatorVisual.lumaRange < 18) {
    throw new Error('Creator viewport is blank or near-uniform at its normal camera: ' + JSON.stringify(creatorVisual));
  }
  console.log('CREATOR VISIBLE FRAME PASS', JSON.stringify(creatorVisual));

  await page.addStyleTag({ content: `
    .topbar,.main-menu,.bottom-bar,.left-panel,.inspector,.viewport-toolbar,.viewport-modebar,.viewport-overlay,.mini-map-button,#transformGizmo { display:none!important; }
    .workspace { height:100%!important; grid-template-columns:minmax(0,1fr)!important; grid-template-rows:minmax(0,1fr)!important; padding:0!important; gap:0!important; }
    .viewport-wrap { grid-column:1!important; grid-row:1!important; border:0!important; border-radius:0!important; }
  ` });
  await page.evaluate(() => {
    const viewport = window.__apotheosisCapture?.viewport;
    if (!viewport) throw new Error('Creator capture hook did not initialize');
    viewport.yaw = 0;
    viewport.pitch = -82;
    viewport.distance = 1200;
    viewport.target.set(0, 0, 0);
    viewport.camera.camera.farClip = 3000;
    viewport.updateCamera();
  });
  await delay(1800);
  await page.screenshot({ path: path.join(debugDir, 'phlegethon-overhead.png'), fullPage: true, timeout: 60000 });
  console.log('PHLEGETHON OVERHEAD SCREENSHOT CAPTURED');

  const creatorBudget = await page.locator('#worldPerformanceOverlay').textContent();
  const drawCalls = Number(creatorBudget?.match(/DRAW CALLS\s+([\d,]+)/)?.[1]?.replaceAll(',', '') || 0);
  const triangles = Number(creatorBudget?.match(/TRIANGLES ~([\d,]+)/)?.[1]?.replaceAll(',', '') || 0);
  if (!drawCalls || drawCalls > 150 || triangles > 250000) {
    throw new Error('Creator render budget exceeded: ' + JSON.stringify({ drawCalls, triangles, creatorBudget }));
  }
  console.log('CREATOR MOBILE RENDER BUDGET PASS', JSON.stringify({ drawCalls, triangles }));

  const lifecyclePage = await browser.newPage();
  const lifecycleErrors = [];
  lifecyclePage.on('pageerror', error => lifecycleErrors.push(error.message));
  lifecyclePage.on('console', message => { if (message.type() === 'error') lifecycleErrors.push(message.text()); });
  await lifecyclePage.goto(appUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await lifecyclePage.locator('[data-view="creator"]').evaluate(button => button.click());
  await lifecyclePage.locator('#viewport').waitFor({ state: 'visible', timeout: 30000 });
  await lifecyclePage.waitForFunction(() => !!window.__apotheosisCapture?.viewport?.app, null, { timeout: 30000 });
  const contextLossProbe = await lifecyclePage.evaluate(async () => {
    const viewport = window.__apotheosisCapture.viewport;
    const canvas = viewport.canvas;
    const gl = canvas.getContext('webgl2');
    const extension = gl?.getExtension('WEBGL_lose_context');
    if (!extension) throw new Error('WebGL context-loss extension is unavailable');
    const lost = new Promise((resolve, reject) => {
      canvas.addEventListener('webglcontextlost', resolve, { once: true });
      setTimeout(() => reject(new Error('WebGL context-loss event did not fire')), 5000);
    });
    extension.loseContext();
    await lost;
    const lostState = gl.isContextLost();
    viewport.releaseGraphicsContext();
    window.dispatchEvent(new Event('pagehide'));
    return { lost: lostState, released: viewport.app === null && viewport._graphicsReleased === true };
  });
  if (!contextLossProbe.lost || !contextLossProbe.released) {
    throw new Error('WebGL lost-context viewport teardown did not complete: ' + JSON.stringify(contextLossProbe));
  }
  const teardownErrors = lifecycleErrors.filter(item => /deleteBuffer|INVALID_OPERATION|null is not an object|destroy.*buffer/i.test(item));
  if (teardownErrors.length) throw new Error('WebGL lost-context teardown emitted errors: ' + JSON.stringify(teardownErrors));
  await lifecyclePage.close();
  console.log('WEBGL CONTEXT LOSS / PAGEHIDE TEARDOWN PASS', JSON.stringify(contextLossProbe));

  const assetStreamProbe = await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await Promise.race([
        new Promise(resolve => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true })),
        new Promise(resolve => setTimeout(resolve, 4000))
      ]);
    }
    if (!navigator.serviceWorker.controller) throw new Error('Asset service worker does not control the builder page');
    const id = 'runtime-probe-asset';
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('apotheosis-creator-local', 3);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise((resolve, reject) => {
      const tx = db.transaction(['assets', 'assetBlobs'], 'readwrite');
      tx.objectStore('assets').put({ id, name: 'runtime-probe.glb', type: 'model/gltf-binary', size: 8 }, id);
      tx.objectStore('assetBlobs').put(new Blob([new Uint8Array([71, 76, 84, 70, 2, 0, 0, 0])], { type: 'model/gltf-binary' }), id);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    const response = await fetch('./__apotheosis_asset/' + id, { cache: 'no-store' });
    const bytes = [...new Uint8Array(await response.arrayBuffer())];
    await new Promise((resolve, reject) => {
      const tx = db.transaction(['assets', 'assetBlobs'], 'readwrite');
      tx.objectStore('assets').delete(id);
      tx.objectStore('assetBlobs').delete(id);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    if (!response.ok || bytes.join(',') !== '71,76,84,70,2,0,0,0') throw new Error('Binary asset service-worker stream failed: ' + response.status);
    return { status: response.status, bytes: bytes.length };
  });
  console.log('BINARY ASSET STREAM PASS', JSON.stringify(assetStreamProbe));

  const largeSceneProbe = await page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('apotheosis-creator-local', 3);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const scene = JSON.stringify({ format: 'ApotheosisCreatorScene', version: 1, padding: 'x'.repeat(4 * 1024 * 1024 + 128) });
    await new Promise((resolve, reject) => {
      const tx = db.transaction('projects', 'readwrite');
      tx.objectStore('projects').put(scene, 'gameScene');
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    const response = await fetch('./__apotheosis_scene', { cache: 'no-store' });
    const body = await response.text();
    await new Promise((resolve, reject) => {
      const tx = db.transaction('projects', 'readwrite');
      tx.objectStore('projects').delete('gameScene');
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    if (!response.ok || body.length !== scene.length || body.length <= 4 * 1024 * 1024) {
      throw new Error('Large scene storage route failed: ' + response.status + ' · ' + body.length);
    }
    return { status: response.status, bytes: body.length };
  });
  console.log('LARGE SCENE STORAGE PASS', JSON.stringify(largeSceneProbe));

  // The navigation chrome is intentionally hidden for this visual runtime test.
  // Dispatch the actual tab's click handler rather than asking Playwright to click a hidden control.
  await page.locator('[data-view="inspect"]').evaluate(button => button.click());
  await page.waitForFunction(() => document.querySelector('#playableIslandFrame')?.getAttribute('src')?.length > 0, null, { timeout: 60000 });
  const frame = page.frameLocator('#playableIslandFrame');
  const canvas = frame.locator('canvas');
  await canvas.waitFor({ state: 'visible', timeout: 60000 });
  const expectedBuild = await page.evaluate(async () => (await (await fetch('./build-info.json', { cache: 'no-store' })).json()).commit);
  await page.waitForFunction(commit => {
    const iframe = document.querySelector('#playableIslandFrame');
    return !!iframe?.src && iframe.src.includes('/game/builds/' + commit + '/index.html');
  }, expectedBuild, { timeout: 10000 });
  await page.waitForFunction(() => {
    const iframe = document.querySelector('#playableIslandFrame');
    const gameCanvas = iframe?.contentDocument?.querySelector('canvas');
    const gl = gameCanvas?.getContext('webgl2');
    return !!gameCanvas && gameCanvas.width >= 2 && gameCanvas.height >= 2 && !!gl && !gl.isContextLost();
  }, null, { timeout: 60000 });
  // Do not confuse the early fallback frame with a playable world. Wait until Godot
  // has generated every authored biome, hydrated Creator data and enabled the player.
  try {
    await page.waitForFunction(() => {
      const iframe = document.querySelector('#playableIslandFrame');
      return iframe?.contentDocument?.documentElement?.dataset?.godotWorldReady === 'true';
    }, null, { timeout: 120000, polling: 250 });
  } catch (error) {
    const runtimeState = await page.evaluate(() => {
      const iframe = document.querySelector('#playableIslandFrame');
      const doc = iframe?.contentDocument;
      const canvas = doc?.querySelector('canvas');
      const gl = canvas?.getContext('webgl2') || canvas?.getContext('webgl');
      return {
        stage: doc?.documentElement?.dataset?.godotStage || 'no-stage-marker',
        sceneReady: doc?.documentElement?.dataset?.godotSceneReady === 'true',
        worldReady: doc?.documentElement?.dataset?.godotWorldReady === 'true',
        frameState: iframe?.dataset.runtimeState || 'unknown',
        canvas: canvas ? [canvas.width, canvas.height] : null,
        contextLost: gl?.isContextLost?.() ?? null,
        title: doc?.title || null,
        bodyText: doc?.body?.innerText?.slice(0, 500) || null
      };
    });
    const frameBounds = await page.locator('#playableIslandFrame').boundingBox();
    if (frameBounds?.width > 1 && frameBounds?.height > 1) {
      await page.screenshot({ path: path.join(debugDir, 'world-startup-timeout.png'), clip: frameBounds, timeout: 30000 }).catch(() => {});
    }
    throw new Error('Godot world startup timed out; last runtime stage: ' + JSON.stringify(runtimeState) + ' · ' + error.message);
  }

  const kingdomRoute = await page.evaluate(() => {
    const frame = document.querySelector('#playableIslandFrame');
    const doc = frame?.contentDocument;
    return { requested: new URL(frame.src).searchParams.get('floor'),
      active: doc?.documentElement?.dataset?.godotActiveFloor || null,
      geometry: doc?.documentElement?.dataset?.godotFloorGeometry || null,
      otherFloorLoaded: doc?.documentElement?.dataset?.godotOtherFloorLoaded || null };
  });
  if (kingdomRoute.requested !== 'kingdom' || kingdomRoute.active !== 'kingdom' ||
      kingdomRoute.geometry !== 'KingdomStarterGeometry' || kingdomRoute.otherFloorLoaded !== 'false') {
    throw new Error('Playable Kingdom route did not boot the isolated Kingdom room: ' + JSON.stringify(kingdomRoute));
  }
  console.log('PLAYABLE KINGDOM FLOOR ROUTE PASS', JSON.stringify(kingdomRoute));

  // A stale/deep-linked Hell URL must not bypass the story gate. Hold the
  // runtime open after asynchronous Creator hydration to catch late floor swaps.
  await page.waitForTimeout(6000);
  const kingdomStable = await page.evaluate(() => {
    const doc = document.querySelector('#playableIslandFrame')?.contentDocument;
    return { active: doc?.documentElement?.dataset?.godotActiveFloor || null,
      geometry: doc?.documentElement?.dataset?.godotFloorGeometry || null,
      gate: doc?.documentElement?.dataset?.godotFloorGate || null,
      otherFloorLoaded: doc?.documentElement?.dataset?.godotOtherFloorLoaded || null,
      stage: doc?.documentElement?.dataset?.godotStage || null };
  });
  if (kingdomStable.active !== 'kingdom' || kingdomStable.geometry !== 'KingdomStarterGeometry' ||
      kingdomStable.gate !== 'witch-curse-locked' || kingdomStable.otherFloorLoaded !== 'false') {
    throw new Error('Kingdom did not remain active after runtime hydration: ' + JSON.stringify(kingdomStable));
  }
  console.log('KINGDOM STORY-GATE PERSISTENCE PASS', JSON.stringify(kingdomStable));

  // Reuse the already-running Godot iframe for the direct-Hell URL probe.
  // Opening a second WebGL runtime on a second page can exhaust or throttle
  // SwiftShader contexts and makes this test measure GPU contention instead
  // of the story gate. Keep the real versioned export path and change only
  // the requested floor query.
  const kingdomRuntimeUrl = await page.locator('#playableIslandFrame').getAttribute('src');
  if (!kingdomRuntimeUrl) throw new Error('Kingdom runtime URL is missing before story-gate probe');
  const doorwayRuntimeUrl = new URL(kingdomRuntimeUrl, 'http://localhost:4173');
  doorwayRuntimeUrl.searchParams.set('doorway_view', '1');
  const hellRuntimeUrl = new URL(kingdomRuntimeUrl, 'http://localhost:4173');
  hellRuntimeUrl.searchParams.set('floor', 'hell');
  const iframeHandle = page.locator('#playableIslandFrame');
  const navigateIframeAndWaitForLoad = async url => {
    await iframeHandle.evaluate((frame, nextUrl) => {
      frame.dataset.probeNavigation = 'pending';
      frame.addEventListener('load', () => { frame.dataset.probeNavigation = 'loaded'; }, { once: true });
      frame.src = nextUrl;
    }, url);
    await page.waitForFunction(() => {
      const frame = document.querySelector('#playableIslandFrame');
      return frame?.dataset.probeNavigation === 'loaded';
    }, null, { timeout: 120000, polling: 100 });
  };
  let blockedRoute;
  try {
    await navigateIframeAndWaitForLoad(hellRuntimeUrl.href);
    await page.waitForFunction(() => {
      const frame = document.querySelector('#playableIslandFrame');
      const doc = frame?.contentDocument;
      const root = doc?.documentElement?.dataset;
      return frame?.dataset.probeNavigation === 'loaded' &&
        doc?.readyState === 'complete' &&
        root?.godotFloorGate === 'witch-curse-locked' &&
        root?.godotActiveFloor === 'kingdom' &&
        root?.godotFloorGeometry === 'KingdomStarterGeometry' &&
        root?.godotOtherFloorLoaded === 'false' &&
        root?.godotWorldReady === 'true';
    }, null, { timeout: 120000, polling: 250 });
    blockedRoute = await page.evaluate(() => {
      const frame = document.querySelector('#playableIslandFrame');
      const doc = frame?.contentDocument;
      return {
        requested: new URL(frame.src).searchParams.get('floor'),
        documentReadyState: doc?.readyState || null,
        active: doc?.documentElement?.dataset?.godotActiveFloor || null,
        geometry: doc?.documentElement?.dataset?.godotFloorGeometry || null,
        gate: doc?.documentElement?.dataset?.godotFloorGate || null,
        worldReady: doc?.documentElement?.dataset?.godotWorldReady || null,
        otherFloorLoaded: doc?.documentElement?.dataset?.godotOtherFloorLoaded || null
      };
    });
    if (blockedRoute.requested !== 'hell' || blockedRoute.active !== 'kingdom' ||
        blockedRoute.geometry !== 'KingdomStarterGeometry' || blockedRoute.gate !== 'witch-curse-locked' ||
        blockedRoute.worldReady !== 'true' || blockedRoute.otherFloorLoaded !== 'false') {
      throw new Error('A direct Hell URL bypassed the Witch-curse story gate: ' + JSON.stringify(blockedRoute));
    }
    console.log('HELL STORY-GATE BLOCK PASS', JSON.stringify(blockedRoute));
  } catch (error) {
    const state = await page.evaluate(() => {
      const frame = document.querySelector('#playableIslandFrame');
      const doc = frame?.contentDocument;
      return {
        iframeUrl: frame?.src || null,
        navigation: frame?.dataset.probeNavigation || null,
        readyState: doc?.readyState || null,
        title: doc?.title || null,
        body: doc?.body?.innerText?.slice(0, 240) || null,
        markers: { ...((doc?.documentElement?.dataset) || {}) }
      };
    }).catch(() => ({ diagnostic: 'parent page context unavailable' }));
    throw new Error('Direct-Hell story-gate probe did not finish loading the actual Godot document: ' +
      JSON.stringify({ state, blockedRoute: blockedRoute || null, cause: error.message }));
  } finally {
    // Restore only after the probe has completed or its failure state has been
    // captured. Wait for the restored document's load event before continuing.
    await navigateIframeAndWaitForLoad(doorwayRuntimeUrl.href);
    await page.waitForFunction(() => {
      const doc = document.querySelector('#playableIslandFrame')?.contentDocument;
      return doc?.readyState === 'complete' &&
        doc?.documentElement?.dataset?.godotWorldReady === 'true' &&
        doc?.documentElement?.dataset?.godotActiveFloor === 'kingdom';
    }, null, { timeout: 120000, polling: 250 });
    console.log('DOORWAY-FACING KINGDOM CAMERA READY');
    const doorwayArchDebug = await iframeHandle.evaluate(frame => frame.contentWindow?.__doorwayArchDebug ?? null);
    console.log('DOORWAY ARCH DEBUG ' + JSON.stringify(doorwayArchDebug));
    if (!doorwayArchDebug || doorwayArchDebug.surface_count < 1 || doorwayArchDebug.visible !== true) {
      throw new Error('Doorway arch mesh was not created and visible in the Godot runtime.');
    }
    const archPosition = doorwayArchDebug.position || [];
    const archScale = doorwayArchDebug.scale || [];
    if (Math.abs(archPosition[1] - 9.9625) > 0.01 || Math.abs(archPosition[2] - 42.1) > 0.01 ||
        Math.abs(archScale[0] - 8.4) > 0.01 || Math.abs(archScale[1] - 0.925) > 0.01 || Math.abs(archScale[2] - 2.1) > 0.01) {
      throw new Error('Doorway arch is not aligned between the door top and header underside: ' + JSON.stringify(doorwayArchDebug));
    }
  }

  // WebGL defaults to preserveDrawingBuffer=false. Page screenshots can therefore
  // capture a cleared compositor surface even while the live GPU framebuffer is valid.
  // Read the actual framebuffer and build a diagnostic PNG from those pixels instead.
  const deadline = Date.now() + 45000;
  let pixels = null;
  while (Date.now() < deadline) {
    const capture = await page.evaluate(() => {
      const iframe = document.querySelector('#playableIslandFrame');
      const canvas = iframe?.contentDocument?.querySelector('canvas');
      const gl = canvas?.getContext('webgl2') || canvas?.getContext('webgl');
      if (!canvas || !gl || gl.isContextLost()) return null;
      const width = canvas.width, height = canvas.height;
      const rgba = new Uint8Array(width * height * 4);
      gl.finish();
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
      const colors = new Set();
      let minLuma = 255, maxLuma = 0, coloredSamples = 0;
      let upperSceneSamples = 0, upperSceneHits = 0;
      const backgroundOffset = (Math.floor(height * 0.88) * width + Math.floor(width * 0.5)) * 4;
      const background = [rgba[backgroundOffset], rgba[backgroundOffset + 1], rgba[backgroundOffset + 2]];
      for (let y = 0.1; y <= 0.9; y += 0.1) {
        for (let x = 0.1; x <= 0.9; x += 0.1) {
          const offset = (Math.floor((1-y) * (height-1)) * width + Math.floor(x * (width-1))) * 4;
          const r=rgba[offset],g=rgba[offset+1],b=rgba[offset+2],a=rgba[offset+3];
          if (a > 0) {
            colors.add(r+','+g+','+b);
            const luma=Math.round(r*0.2126+g*0.7152+b*0.0722);
            minLuma=Math.min(minLuma,luma);maxLuma=Math.max(maxLuma,luma);
            if(Math.max(r,g,b)-Math.min(r,g,b)>18)coloredSamples++;
          }
        }
      }
      // A clear sky plus a textured floor is not a valid castle render. Require
      // substantial non-background geometry in the upper half of the camera view.
      for (let y = 0.12; y <= 0.52; y += 0.04) {
        for (let x = 0.08; x <= 0.92; x += 0.04) {
          const offset = (Math.floor((1-y) * (height-1)) * width + Math.floor(x * (width-1))) * 4;
          const delta = Math.abs(rgba[offset]-background[0]) + Math.abs(rgba[offset+1]-background[1]) + Math.abs(rgba[offset+2]-background[2]);
          upperSceneSamples++;
          if (rgba[offset+3] > 0 && delta > 42) upperSceneHits++;
        }
      }
      const upperSceneCoverage = upperSceneSamples ? upperSceneHits / upperSceneSamples : 0;
      const imageCanvas=document.createElement('canvas');
      imageCanvas.width=width;imageCanvas.height=height;
      const context=imageCanvas.getContext('2d');
      const imageData=context.createImageData(width,height);
      for(let y=0;y<height;y++){
        const source=(height-1-y)*width*4;
        imageData.data.set(rgba.subarray(source,source+width*4),y*width*4);
      }
      context.putImageData(imageData,0,0);
      return {
        distinctScenePixels:colors.size,
        lumaRange:maxLuma-minLuma,
        coloredSamples,
        upperSceneCoverage,
        screenshot:[width,height],
        framebufferCenter:Array.from(rgba.subarray((Math.floor(height/2)*width+Math.floor(width/2))*4,(Math.floor(height/2)*width+Math.floor(width/2))*4+4)).join(','),
        glError:gl.getError(),
        png:imageCanvas.toDataURL('image/png')
      };
    });
    if(capture){
      const {png,...stats}=capture;
      pixels=stats;
      if(png?.startsWith('data:image/png;base64,')){
        const shotBytes=Buffer.from(png.slice('data:image/png;base64,'.length),'base64');
        fs.writeFileSync(path.join(debugDir,'embedded-latest.png'),shotBytes);
        fs.writeFileSync(path.join(debugDir,'doorway-arch.png'),shotBytes);
      }
      if(pixels.distinctScenePixels>=8&&pixels.lumaRange>=12&&pixels.coloredSamples>=3&&pixels.upperSceneCoverage>=0.22)break;
    }
    await delay(500);
  }
  if (!pixels || pixels.distinctScenePixels < 8 || pixels.lumaRange < 12 || pixels.coloredSamples < 3 || pixels.upperSceneCoverage < 0.22) {
    const diagnostic = await page.evaluate(() => {
      const iframe = document.querySelector('#playableIslandFrame');
      const gameCanvas = iframe?.contentDocument?.querySelector('canvas');
      const gl = gameCanvas?.getContext('webgl2') || gameCanvas?.getContext('webgl');
      const frameStyle = iframe ? getComputedStyle(iframe) : null;
      const host = document.querySelector('#inspectGameHost');
      const stage = document.querySelector('.inspect-stage');
      const ancestorStyles = [];
      for (let node = iframe; node && ancestorStyles.length < 7; node = node.parentElement) {
        const style = getComputedStyle(node), rect = node.getBoundingClientRect();
        ancestorStyles.push({tag:node.tagName,id:node.id,className:typeof node.className==='string'?node.className:'',
          display:style.display,visibility:style.visibility,opacity:style.opacity,zIndex:style.zIndex,
          position:style.position,transform:style.transform,filter:style.filter,contain:style.contain,
          isolation:style.isolation,rect:[rect.x,rect.y,rect.width,rect.height]});
      }
      let framebufferCenterNow = 'unavailable';
      if (gl && gameCanvas) {
        const pixel = new Uint8Array(4);
        gl.readPixels(Math.floor(gameCanvas.width/2),Math.floor(gameCanvas.height/2),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
        framebufferCenterNow = Array.from(pixel).join(',');
      }
      return {
        frameStyle: frameStyle ? {display:frameStyle.display,visibility:frameStyle.visibility,opacity:frameStyle.opacity,
          zIndex:frameStyle.zIndex,position:frameStyle.position,transform:frameStyle.transform,filter:frameStyle.filter} : null,
        hostStyle: host ? (()=>{const s=getComputedStyle(host),r=host.getBoundingClientRect();return {display:s.display,visibility:s.visibility,opacity:s.opacity,zIndex:s.zIndex,position:s.position,rect:[r.x,r.y,r.width,r.height]};})() : null,
        stageStyle: stage ? (()=>{const s=getComputedStyle(stage),r=stage.getBoundingClientRect();return {display:s.display,visibility:s.visibility,opacity:s.opacity,zIndex:s.zIndex,position:s.position,rect:[r.x,r.y,r.width,r.height]};})() : null,
        ancestorStyles,
        framebufferCenterNow,
        contextAttributes: gl?.getContextAttributes?.() || null,
        secureContext: iframe?.contentWindow?.isSecureContext ?? null,
        crossOriginIsolated: iframe?.contentWindow?.crossOriginIsolated ?? null,
        parentSecureContext: window.isSecureContext,
        frameState: iframe?.dataset.runtimeState || 'unknown',
        godotSceneReady: iframe?.contentDocument?.documentElement?.dataset?.godotSceneReady === 'true',
        godotFirstFrameDrawn: iframe?.contentDocument?.documentElement?.dataset?.godotFirstFrameDrawn === 'true',
        godotFrameObjects: iframe?.contentDocument?.documentElement?.dataset?.godotFrameObjects || 'not-reported',
        godotPixelCenter: iframe?.contentDocument?.documentElement?.dataset?.godotPixelCenter || 'not-reported',
        godotPixelGlError: iframe?.contentDocument?.documentElement?.dataset?.godotPixelGlError || 'not-reported',
        godotWorldReady: iframe?.contentDocument?.documentElement?.dataset?.godotWorldReady === 'true',
        canvas: gameCanvas ? [gameCanvas.width, gameCanvas.height] : null,
        css: gameCanvas ? [gameCanvas.getBoundingClientRect().width, gameCanvas.getBoundingClientRect().height] : null,
        contextLost: gl?.isContextLost?.() ?? null,
        drawingBuffer: gl ? [gl.drawingBufferWidth, gl.drawingBufferHeight] : null,
        renderer: gl?.getParameter(gl.RENDERER) || null,
        version: gl?.getParameter(gl.VERSION) || null,
        title: iframe?.contentDocument?.title || null,
        bodyText: iframe?.contentDocument?.body?.innerText?.slice(0, 500) || null,
        scripts: [...(iframe?.contentDocument?.scripts || [])].map(script => script.src || 'inline'),
        documentVisibility: iframe?.contentDocument?.visibilityState || null,
        canvasStyle: gameCanvas ? (() => { const s=getComputedStyle(gameCanvas); return {display:s.display,visibility:s.visibility,opacity:s.opacity,zIndex:s.zIndex,position:s.position,transform:s.transform}; })() : null,
        canvasParentStyle: gameCanvas?.parentElement ? (() => { const s=getComputedStyle(gameCanvas.parentElement); return {tag:gameCanvas.parentElement.tagName,id:gameCanvas.parentElement.id,display:s.display,visibility:s.visibility,opacity:s.opacity,zIndex:s.zIndex,position:s.position,overflow:s.overflow}; })() : null,
        bodyStyle: iframe?.contentDocument?.body ? (() => { const s=getComputedStyle(iframe.contentDocument.body); return {display:s.display,visibility:s.visibility,opacity:s.opacity,background:s.backgroundColor}; })() : null,
        glError: gl?.getError?.() ?? null,
        viewportAttributes: [...(iframe?.contentDocument?.querySelectorAll('[id]') || [])].slice(0,20).map(node=>({tag:node.tagName,id:node.id,hidden:node.hidden}))
      };
    });
    const embeddedFailure = { ...pixels, ...diagnostic };
    console.error('EMBEDDED GODOT PIXEL DIAGNOSTIC', JSON.stringify(embeddedFailure));

    // Run the decisive standalone-export-in-iframe comparison before optional probes.
    const standaloneUrl = 'http://localhost:4173/game/builds/' + expectedBuild + '/index.html';
    await lifecyclePage.close().catch(() => {});
    await page.close().catch(() => {});
    const bareFramePage = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const bareErrors = [];
    bareFramePage.on('pageerror', error => bareErrors.push('page: ' + error.message));
    bareFramePage.on('console', message => {
      if (message.type() === 'error' || /Godot|FirstPerson|ERROR|WARNING/i.test(message.text())) bareErrors.push(message.type() + ': ' + message.text());
    });
    bareFramePage.on('requestfailed', request => {
      if (request.url().includes('/game/')) bareErrors.push('request: ' + request.url() + ' · ' + request.failure()?.errorText);
    });
    let barePixels = null;
    let bareDiagnostic = null;
    try {
      // Godot Web requires a secure top-level browsing context. A setContent() page
      // starts at about:blank, which makes its child iframe an insecure context even
      // when the iframe URL points at loopback. Navigate the parent to localhost first.
      await bareFramePage.goto('http://localhost:4173/?bare-host=1', { waitUntil: 'domcontentloaded', timeout: 15000 });
      await bareFramePage.evaluate(url => {
        document.documentElement.style.cssText = 'margin:0;width:100%;height:100%;overflow:hidden';
        document.body.style.cssText = 'margin:0;width:100%;height:100%;overflow:hidden;background:#081b17';
        const frame = document.createElement('iframe');
        frame.id = 'bareGodot';
        frame.title = 'Bare Godot comparison';
        frame.allow = 'autoplay; fullscreen; gamepad; pointer-lock';
        frame.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;border:0;display:block';
        frame.src = url;
        document.body.append(frame);
      }, standaloneUrl);
      const bareFrame = bareFramePage.locator('#bareGodot');
      await bareFrame.waitFor({ state: 'visible', timeout: 15000 });
      await bareFrame.contentFrame().locator('canvas').waitFor({ state: 'visible', timeout: 60000 });
      await delay(10000);
      bareDiagnostic = await bareFrame.contentFrame().locator('canvas').evaluate(c => {
        const gl=c.getContext('webgl2')||c.getContext('webgl');
        return {title:document.title,secureContext:isSecureContext,visibility:document.visibilityState,origin:location.origin,
          canvas:[c.width,c.height],css:[c.getBoundingClientRect().width,c.getBoundingClientRect().height],
          contextLost:gl?.isContextLost?.()??null,drawingBuffer:gl?[gl.drawingBufferWidth,gl.drawingBufferHeight]:null,
          renderer:gl?.getParameter(gl.RENDERER)||null,version:gl?.getParameter(gl.VERSION)||null};
      }).catch(error=>({error:error.message}));
      // Capture the child browsing context itself; parent-page screenshots can
      // include the Creator canvas and produce a false-positive visual pass.
      const bareShot = await bareFrame.contentFrame().locator('body').screenshot({
        timeout: 60000, animations: 'disabled', caret: 'hide'
      });
      fs.writeFileSync(path.join(debugDir, 'bare-iframe.png'), bareShot);
      barePixels = await inspectCanvas(bareFramePage, bareShot.toString('base64'));
      bareDiagnostic.errors = bareErrors;
    } catch(error) {
      bareDiagnostic = {error:error.message};
    } finally {
      await bareFramePage.close().catch(() => {});
    }
    const standaloneVisible = !!barePixels && barePixels.distinctScenePixels >= 8 &&
      barePixels.lumaRange >= 12 && barePixels.coloredSamples >= 3;
    throw new Error('Godot scene did not produce visible world pixels. ' + JSON.stringify({
      embedded: embeddedFailure,
      bareIframe: { ...barePixels, ...bareDiagnostic, standaloneVisible },
      browserErrors: errors
    }));
  }

  const diag = await page.evaluate(() => {
    const iframe = document.querySelector('#playableIslandFrame');
    const gameCanvas = iframe.contentDocument.querySelector('canvas');
    const gl = gameCanvas.getContext('webgl2');
    return {
      canvas: [gameCanvas.width, gameCanvas.height],
      css: [gameCanvas.getBoundingClientRect().width, gameCanvas.getBoundingClientRect().height],
      renderer: gl.getParameter(gl.RENDERER),
      version: gl.getParameter(gl.VERSION)
    };
  });
  console.log('BROWSER RUNTIME PASS', JSON.stringify({ ...diag, ...pixels }));
  if (errors.length) throw new Error('Browser JavaScript/console/network errors: ' + JSON.stringify(errors));
} catch (error) {
  console.error('BROWSER RUNTIME FAIL', error.stack || error);
  if (errors.length) console.error('BROWSER RUNTIME DIAGNOSTICS', JSON.stringify(errors));
  process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
