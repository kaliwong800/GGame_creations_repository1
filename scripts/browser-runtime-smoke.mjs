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
    if (request.url().includes('/game/')) errors.push('request: ' + request.url() + ' · ' + request.failure()?.errorText);
  });

  const appUrl = 'http://127.0.0.1:4173/?capture=1';
  await page.goto(appUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.locator('[data-view="creator"]').click();
  await page.locator('#viewport').waitFor({ state: 'visible' });
  if (!(await page.locator('#addTerrain').isVisible())) throw new Error('Creator building tools are not visible');
  await page.waitForFunction(() => {
    const state = document.querySelector('#saveState')?.textContent || '';
    return /ROYAL CASTLE SCENE LOADED|ROYAL CASTLE OPENING SCENE BUILT|LOCAL PROJECT LOADED|NEW LOCAL PROJECT|CREATOR BOOT FAILED/.test(state);
  }, null, { timeout: 60000 });
  const bootState = await page.locator('#saveState').textContent();
  if (bootState?.includes('CREATOR BOOT FAILED')) throw new Error('Creator startup failed before First-Person test: ' + bootState + ' · ' + await page.locator('#sceneStatus').textContent().catch(() => ''));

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
  await page.screenshot({ path: path.join(debugDir, 'castle-overhead.png'), fullPage: true, timeout: 60000 });
  console.log('CASTLE OVERHEAD SCREENSHOT CAPTURED');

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
      const request = indexedDB.open('islandfall-creator-local', 3);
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
    const response = await fetch('./__gore_asset/' + id, { cache: 'no-store' });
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
      const request = indexedDB.open('islandfall-creator-local', 3);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const scene = JSON.stringify({ format: 'GoreIslandCreatorScene', version: 1, padding: 'x'.repeat(4 * 1024 * 1024 + 128) });
    await new Promise((resolve, reject) => {
      const tx = db.transaction('projects', 'readwrite');
      tx.objectStore('projects').put(scene, 'gameScene');
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    const response = await fetch('./__gore_scene', { cache: 'no-store' });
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

  // A WebGL context only proves that the browser allocated graphics resources.
  // Keep sampling the composited canvas until the game scene itself is visibly rendered.
  const deadline = Date.now() + 45000;
  let pixels = null;
  while (Date.now() < deadline) {
    // Capture through the page compositor, not the WebGL canvas element itself.
    // Godot's WebGL context may not preserve its drawing buffer for element-level screenshots.
    const iframeElement = page.locator('#playableIslandFrame');
    const bounds = await iframeElement.boundingBox();
    if (!bounds || bounds.width < 2 || bounds.height < 2) throw new Error('Godot iframe has no composited bounds');
    // Capture the iframe element itself. A canvas bounding box from a nested FrameLocator
    // can be translated incorrectly into the parent viewport and accidentally include the
    // Creator HUD/minimap, producing a false positive while the game canvas is black.
    const screenshot = await page.screenshot({ clip: bounds, timeout: 60000 });
    fs.writeFileSync(path.join(debugDir, 'embedded-latest.png'), screenshot);
    pixels = await inspectCanvas(page, screenshot.toString('base64'));
    if (pixels.distinctScenePixels >= 8 && pixels.lumaRange >= 12 && pixels.coloredSamples >= 3) break;
    await delay(500);
  }
  if (!pixels || pixels.distinctScenePixels < 8 || pixels.lumaRange < 12 || pixels.coloredSamples < 3) {
    const diagnostic = await page.evaluate(() => {
      const iframe = document.querySelector('#playableIslandFrame');
      const gameCanvas = iframe?.contentDocument?.querySelector('canvas');
      const gl = gameCanvas?.getContext('webgl2');
      return {
        frameState: iframe?.dataset.runtimeState || 'unknown',
        canvas: gameCanvas ? [gameCanvas.width, gameCanvas.height] : null,
        css: gameCanvas ? [gameCanvas.getBoundingClientRect().width, gameCanvas.getBoundingClientRect().height] : null,
        renderer: gl?.getParameter(gl.RENDERER) || null,
        version: gl?.getParameter(gl.VERSION) || null,
        title: iframe?.contentDocument?.title || null,
        bodyText: iframe?.contentDocument?.body?.innerText?.slice(0, 500) || null,
        scripts: [...(iframe?.contentDocument?.scripts || [])].map(script => script.src || 'inline')
      };
    });
    const embeddedFailure = { ...pixels, ...diagnostic };
    console.error('EMBEDDED GODOT PIXEL DIAGNOSTIC', JSON.stringify(embeddedFailure));
    const cssFixProbe = await page.evaluate(async () => {
      const style = document.createElement('style');
      style.textContent = `
        .inspect-view, .inspect-stage, .game-frame-host { transform:none!important; filter:none!important; clip-path:none!important; contain:none!important; perspective:none!important; }
        .inspect-stage, .game-frame-host { overflow:visible!important; border-radius:0!important; }
        #playableIslandFrame { position:absolute!important; inset:0!important; width:100%!important; height:100%!important; display:block!important; opacity:1!important; visibility:visible!important; transform:none!important; filter:none!important; mix-blend-mode:normal!important; }
      `;
      document.head.append(style);
      await new Promise(resolve => setTimeout(resolve, 1500));
      const frame = document.querySelector('#playableIslandFrame');
      const rect = frame?.getBoundingClientRect();
      return { rect: rect ? [rect.width, rect.height] : null, style: frame ? {
        display:getComputedStyle(frame).display, visibility:getComputedStyle(frame).visibility,
        opacity:getComputedStyle(frame).opacity, transform:getComputedStyle(frame).transform
      } : null };
    });
    const cssProbeBounds = await page.locator('#playableIslandFrame').boundingBox();
    let cssProbePixels = null;
    if (cssProbeBounds && cssProbeBounds.width > 2 && cssProbeBounds.height > 2) {
      const cssProbeShot = await page.screenshot({ clip: cssProbeBounds, timeout: 60000 });
      fs.writeFileSync(path.join(debugDir, 'embedded-css-probe.png'), cssProbeShot);
      cssProbePixels = await inspectCanvas(page, cssProbeShot.toString('base64'));
    }
    // Compare the exact same export outside Creator Studio to isolate iframe issues.
    await page.locator('#playableIslandFrame').evaluate(frame => frame.remove());
    await page.goto('http://127.0.0.1:4173/game/builds/' + expectedBuild + '/index.html', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => !!document.querySelector('canvas'), null, { timeout: 60000 }).catch(() => null);
    await delay(8000);
    const standaloneBounds = await page.locator('canvas').first().boundingBox().catch(() => null);
    let standalonePixels = null;
    if (standaloneBounds && standaloneBounds.width > 2 && standaloneBounds.height > 2) {
      const standaloneShot = await page.screenshot({ clip: standaloneBounds, timeout: 60000 });
      fs.writeFileSync(path.join(debugDir, 'standalone.png'), standaloneShot);
      standalonePixels = await inspectCanvas(page, standaloneShot.toString('base64'));
    } else {
      fs.writeFileSync(path.join(debugDir, 'standalone-page.png'), await page.screenshot({ fullPage: true, timeout: 60000 }));
      fs.writeFileSync(path.join(debugDir, 'standalone-page.html'), await page.content());
    }
    const standaloneDiagnostic = await page.evaluate(() => {
      const c = document.querySelector('canvas');
      const gl = c?.getContext('webgl2');
      return { title: document.title, url: location.href, bodyText: document.body?.innerText?.slice(0, 1000) || null,
        scripts: [...document.scripts].map(script => script.src || 'inline'),
        canvas: c ? [c.width, c.height] : null,
        css: c ? [c.getBoundingClientRect().width, c.getBoundingClientRect().height] : null,
        renderer: gl?.getParameter(gl.RENDERER) || null, version: gl?.getParameter(gl.VERSION) || null };
    });

    // Release the Creator and lifecycle WebGL contexts before the isolated iframe probe.
    // Chromium/SwiftShader has a small concurrent-context budget in CI; retaining both pages
    // can starve a third Godot context and make an unrelated navigation time out.
    await lifecyclePage.close().catch(() => {});
    await page.close().catch(() => {});
    const bareFramePage = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const standaloneUrl = 'http://127.0.0.1:4173/game/builds/' + expectedBuild + '/index.html';
    // Navigate directly to the known-good Godot document to establish a trustworthy localhost
    // origin, then replace its document with the iframe harness. Avoid requesting the Studio root:
    // it boots another PlayCanvas/WebGL context and is not needed for this isolated test.
    await bareFramePage.goto(standaloneUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await bareFramePage.setContent('<!doctype html><html><body style="margin:0;background:#081b17"><iframe id="bareGodot" allow="autoplay; fullscreen; gamepad; pointer-lock" style="width:100vw;height:100vh;border:0" src="' + standaloneUrl + '"></iframe></body></html>', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await delay(12000);
    const bareFrame = bareFramePage.locator('#bareGodot');
    const bareBounds = await bareFrame.boundingBox();
    let barePixels = null;
    if (bareBounds) {
      const bareShot = await bareFramePage.screenshot({ clip: bareBounds, timeout: 60000 });
      fs.writeFileSync(path.join(debugDir, 'bare-iframe.png'), bareShot);
      barePixels = await inspectCanvas(bareFramePage, bareShot.toString('base64'));
    }
    const bareFrameContent = bareFrame.contentFrame();
    const bareDiagnostic = await bareFrameContent.locator('canvas').evaluate(c => {
      const gl=c.getContext('webgl2');
      return {title:document.title,secureContext:isSecureContext,origin:location.origin,canvas:[c.width,c.height],css:[c.getBoundingClientRect().width,c.getBoundingClientRect().height],
        renderer:gl?.getParameter(gl.RENDERER)||null,version:gl?.getParameter(gl.VERSION)||null};
    }).catch(error=>({error:error.message}));
    await bareFramePage.close();
    throw new Error('Godot scene did not produce visible world pixels. ' + JSON.stringify({
      embedded: embeddedFailure, cssFixProbe, cssProbePixels, standalone: { ...standalonePixels, ...standaloneDiagnostic }, bareIframe: { ...barePixels, ...bareDiagnostic }, browserErrors: errors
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
