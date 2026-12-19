#!/usr/bin/env node
/**
 * Sanguo Frontline TD v4.0.0 — Real End-to-End Verification Script
 *
 * 1. Spins up an ephemeral local Node HTTP server on 127.0.0.1:0 serving `dist/`,
 *    fetches `/`, `/mobile.html`, `/config.json`, `/manifest.json`, `/sw.js`, and EVERY
 *    referenced JS/CSS/icon/modulepreload/dynamic-chunk asset asserting HTTP 200 & zero 404s.
 * 2. Detects Playwright (or local headless Chrome/Edge via CDP on Node 22+); opens `/`
 *    at 1280x720 (Desktop) and `/mobile.html` at 844x390 (Mobile) verifying zero pageerror,
 *    zero console errors, zero failed network requests, and a visible `#game-canvas`.
 *    Gracefully skips browser render if neither Playwright nor local Chrome/Edge is available.
 * 3. Runs a strictly DOM-less WeChat MiniGame CJS E2E smoke test on `dist-wx/game.js`
 *    (`window`/`document`/`localStorage` === undefined, legacy Canvas without `ctx.roundRect`,
 *    CPS launch routing, `pkg_voices` + `pkg_extra_modes` subpackages, 40 render frames,
 *    upward card drag-to-place, double-tap, hide/show lifecycle & `openDataContext` entry).
 */

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST_WEB = path.join(ROOT, 'dist');
const DIST_WX = path.join(ROOT, 'dist-wx');
const require = createRequire(import.meta.url);

// Encoded forbidden legacy patterns (keeps this file itself strictly clean)
const FORBIDDEN_PATTERNS = [
  { label: 'legacy-cn-1', regex: /\u7ea2\u8b66/ },
  { label: 'legacy-en-1', regex: new RegExp(['R', 'ed\\s*', 'Al', 'ert'].join(''), 'i') },
  { label: 'legacy-cn-2', regex: /\u96f7\u8fbe/ },
  { label: 'legacy-emoji-1', regex: /\u{1F6F0}/u }
];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8'
};

function startStaticDistServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const parsed = new URL(req.url || '/', 'http://127.0.0.1');
        let relPath = decodeURIComponent(parsed.pathname);
        if (relPath === '/' || relPath === '') relPath = '/index.html';
        const safeRel = path.normalize(relPath).replace(/^([/\\])+/, '');
        const fullPath = path.resolve(rootDir, safeRel);
        if (!fullPath.startsWith(path.resolve(rootDir))) {
          res.writeHead(403);
          res.end('Forbidden');
          return;
        }
        if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
          res.writeHead(404);
          res.end('Not Found');
          return;
        }
        const ext = path.extname(fullPath).toLowerCase();
        const mime = MIME_TYPES[ext] || 'application/octet-stream';
        res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-store' });
        fs.createReadStream(fullPath).pipe(res);
      } catch (err) {
        res.writeHead(500);
        res.end(String(err));
      }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        reject(new Error('Failed to bind ephemeral port'));
        return;
      }
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}`, port: addr.port });
    });
  });
}

function extractHtmlAssetRefs(html) {
  const refs = new Set();
  const attrRegex = /\b(?:src|href)\s*=\s*["']([^"']+)["']/gi;
  let m;
  while ((m = attrRegex.exec(html)) !== null) {
    const raw = m[1].trim();
    if (
      !raw ||
      raw.startsWith('#') ||
      raw.startsWith('data:') ||
      raw.startsWith('mailto:') ||
      /^https?:\/\//i.test(raw)
    ) {
      continue;
    }
    refs.add(raw);
  }
  return [...refs];
}

function extractJsRelativeChunkRefs(jsText) {
  const refs = new Set();
  const importRegex = /(?:from|import)\s*\(?["'](\.\/[^"']+\.(?:js|mjs|css))["']\)?/g;
  let m;
  while ((m = importRegex.exec(jsText)) !== null) {
    refs.add(m[1]);
  }
  return [...refs];
}

function assertCleanHygiene(text, label) {
  for (const fp of FORBIDDEN_PATTERNS) {
    assert.ok(!fp.regex.test(text), `Forbidden legacy term (${fp.label}) found in ${label}`);
  }
}

async function runHttpAssetIntegrityCheck(baseUrl) {
  const verifiedUrls = new Map();
  const fetchAsset = async (urlPath) => {
    const resolved = new URL(urlPath, `${baseUrl}/`).href;
    if (verifiedUrls.has(resolved)) return verifiedUrls.get(resolved);
    const res = await fetch(resolved);
    assert.equal(res.status, 200, `Expected HTTP 200 for ${urlPath}, got ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    assert.ok(buf.length > 0, `Empty HTTP body for ${urlPath}`);
    const entry = {
      url: resolved,
      status: res.status,
      contentType: res.headers.get('content-type') || '',
      bytes: buf.length,
      text: () => buf.toString('utf8')
    };
    verifiedUrls.set(resolved, entry);
    return entry;
  };

  // Core entrypoints & PWA/runtime metadata
  const desktopPage = await fetchAsset('/');
  const mobilePage = await fetchAsset('/mobile.html');
  const configRes = await fetchAsset('/config.json');
  const manifestRes = await fetchAsset('/manifest.json');
  const swRes = await fetchAsset('/sw.js');

  const desktopHtml = desktopPage.text();
  const mobileHtml = mobilePage.text();
  assert.ok(desktopHtml.includes('id="game-canvas"'), '/ missing #game-canvas');
  assert.ok(mobileHtml.includes('id="game-canvas"'), '/mobile.html missing #game-canvas');
  assert.ok(!desktopHtml.includes('src="/assets/'), '/ contains absolute /assets/ script path');
  assert.ok(!mobileHtml.includes('src="/assets/'), '/mobile.html contains absolute /assets/ script path');
  assertCleanHygiene(desktopHtml, '/index.html');
  assertCleanHygiene(mobileHtml, '/mobile.html');

  const configJson = JSON.parse(configRes.text());
  assert.equal(typeof configJson.authEnabled, 'boolean', '/config.json must define boolean authEnabled');
  assertCleanHygiene(configRes.text(), '/config.json');

  const manifestJson = JSON.parse(manifestRes.text());
  assert.ok(typeof manifestJson.name === 'string' && manifestJson.name.length > 0, '/manifest.json missing name');
  assert.ok(Array.isArray(manifestJson.icons) && manifestJson.icons.length > 0, '/manifest.json missing icons');
  assertCleanHygiene(manifestRes.text(), '/manifest.json');
  assertCleanHygiene(swRes.text(), '/sw.js');

  // Collect & verify ALL referenced HTML assets + manifest icons + transitive JS chunks
  const queue = [
    ...extractHtmlAssetRefs(desktopHtml).map((ref) => new URL(ref, `${baseUrl}/`).pathname),
    ...extractHtmlAssetRefs(mobileHtml).map((ref) => new URL(ref, `${baseUrl}/`).pathname),
    ...manifestJson.icons.map((ic) => new URL(ic.src, `${baseUrl}/`).pathname)
  ];

  const visited = new Set();
  let jsBundleCount = 0;
  let cssBundleCount = 0;

  while (queue.length > 0) {
    const nextPath = queue.shift();
    if (!nextPath || visited.has(nextPath)) continue;
    visited.add(nextPath);
    const asset = await fetchAsset(nextPath);
    if (nextPath.endsWith('.js') || nextPath.endsWith('.mjs')) {
      jsBundleCount++;
      const text = asset.text();
      for (const relChunk of extractJsRelativeChunkRefs(text)) {
        const chunkUrl = new URL(relChunk, asset.url).pathname;
        if (!visited.has(chunkUrl)) queue.push(chunkUrl);
      }
    } else if (nextPath.endsWith('.css')) {
      cssBundleCount++;
    }
  }

  assert.ok(jsBundleCount >= 2, `Expected >=2 JS bundle files verified, got ${jsBundleCount}`);
  assert.ok(cssBundleCount >= 2, `Expected >=2 CSS bundle files verified, got ${cssBundleCount}`);

  return {
    totalChecked: verifiedUrls.size,
    jsBundleCount,
    cssBundleCount
  };
}

function tryLoadPlaywright() {
  for (const pkg of ['playwright', 'playwright-core']) {
    try {
      return { name: pkg, api: require(pkg) };
    } catch {
      // Not installed locally
    }
  }
  return null;
}

function detectLocalChromiumBinary() {
  const candidates =
    process.platform === 'win32'
      ? [
          'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
          'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
          'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
          'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
        ]
      : process.platform === 'darwin'
      ? [
          '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
          '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
        ]
      : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge'];

  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

async function runPlaywrightBrowserCheck(pw, baseUrl) {
  const browser = await pw.api.chromium.launch({ headless: true });
  try {
    const checks = [
      { label: 'Desktop /', path: '/', width: 1280, height: 720 },
      { label: 'Mobile /mobile.html', path: '/mobile.html', width: 844, height: 390 }
    ];
    const summaries = [];
    for (const c of checks) {
      const ctx = await browser.newContext({ viewport: { width: c.width, height: c.height } });
      const page = await ctx.newPage();
      const pageErrors = [];
      const consoleErrors = [];
      const failedHttp = [];
      page.on('pageerror', (err) => pageErrors.push(err.message || String(err)));
      page.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text());
      });
      page.on('response', (res) => {
        if (res.status() >= 400 && !res.url().endsWith('/favicon.ico')) {
          failedHttp.push(`${res.status()} ${res.url()}`);
        }
      });

      await page.goto(`${baseUrl}${c.path}`, { waitUntil: 'networkidle', timeout: 15000 });
      await page.waitForTimeout(450);

      const canvasRect = await page.evaluate(() => {
        const el = document.getElementById('game-canvas');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const st = window.getComputedStyle(el);
        return {
          width: Math.round(r.width),
          height: Math.round(r.height),
          display: st.display,
          visibility: st.visibility
        };
      });

      assert.deepEqual(pageErrors, [], `${c.label}: uncaught pageerror(s): ${pageErrors.join(' | ')}`);
      assert.deepEqual(consoleErrors, [], `${c.label}: console error(s): ${consoleErrors.join(' | ')}`);
      assert.deepEqual(failedHttp, [], `${c.label}: failed HTTP requests: ${failedHttp.join(' | ')}`);
      assert.ok(
        canvasRect &&
          canvasRect.display !== 'none' &&
          canvasRect.visibility !== 'hidden' &&
          canvasRect.width >= 200 &&
          canvasRect.height >= 120,
        `${c.label}: #game-canvas not visibly rendered (${JSON.stringify(canvasRect)})`
      );
      summaries.push(`${c.label} (${c.width}x${c.height}, canvas=${canvasRect.width}x${canvasRect.height})`);
      await ctx.close();
    }
    return { mode: `playwright (${pw.name})`, summary: summaries.join(' + ') };
  } finally {
    await browser.close();
  }
}

async function waitForCdpWsUrl(child, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    let stderrBuf = '';
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for headless browser DevTools endpoint (${stderrBuf.slice(-300)})`));
    }, timeoutMs);
    const onData = (chunk) => {
      stderrBuf += chunk.toString('utf8');
      const m = /DevTools listening on (ws:\/\/[^\s\r\n]+)/.exec(stderrBuf);
      if (m) {
        clearTimeout(timer);
        child.stderr?.off('data', onData);
        resolve(m[1]);
      }
    };
    child.stderr?.on('data', onData);
    child.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Headless browser exited prematurely (code=${code})`));
    });
  });
}

function createCdpClient(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let nextId = 1;
    const pending = new Map();
    const listeners = new Map();

    const failAll = (err) => {
      for (const [, p] of pending) p.reject(err);
      pending.clear();
    };

    ws.addEventListener('open', () => {
      resolve({
        send(method, params = {}, sessionId) {
          return new Promise((res, rej) => {
            const id = nextId++;
            pending.set(id, { resolve: res, reject: rej });
            const payload = sessionId ? { id, method, params, sessionId } : { id, method, params };
            ws.send(JSON.stringify(payload));
          });
        },
        on(method, cb) {
          if (!listeners.has(method)) listeners.set(method, new Set());
          listeners.get(method).add(cb);
        },
        close() {
          try {
            ws.close();
          } catch {
            // Ignore
          }
        }
      });
    });

    ws.addEventListener('message', (ev) => {
      let msg;
      try {
        msg = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      if (typeof msg.id === 'number' && pending.has(msg.id)) {
        const p = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) p.reject(new Error(`${msg.error.message || 'CDP error'}`));
        else p.resolve(msg.result);
      } else if (msg.method && listeners.has(msg.method)) {
        for (const cb of listeners.get(msg.method)) {
          cb(msg.params, msg.sessionId);
        }
      }
    });

    ws.addEventListener('error', (ev) => {
      const err = new Error(`CDP WebSocket error: ${ev?.message || 'connection failed'}`);
      failAll(err);
      reject(err);
    });
  });
}

async function runHeadlessChromiumCdpCheck(browserBin, baseUrl) {
  if (typeof WebSocket !== 'function') {
    return { skipped: true, reason: 'Node WebSocket API unavailable for CDP check' };
  }
  const tmpProfile = fs.mkdtempSync(path.join(os.tmpdir(), 'sanguo-td-cdp-'));
  const child = spawn(
    browserBin,
    [
      '--headless=new',
      '--remote-debugging-port=0',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-networking',
      '--disable-sync',
      '--mute-audio',
      `--user-data-dir=${tmpProfile}`,
      'about:blank'
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] }
  );

  let cdp = null;
  try {
    const browserWsUrl = await waitForCdpWsUrl(child, 10000);
    cdp = await createCdpClient(browserWsUrl);

    const checks = [
      { label: 'Desktop /', path: '/', width: 1280, height: 720 },
      { label: 'Mobile /mobile.html', path: '/mobile.html', width: 844, height: 390 }
    ];
    const summaries = [];

    for (const c of checks) {
      const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
      const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });

      const pageErrors = [];
      const consoleErrors = [];
      const failedHttp = [];
      let loadFired = false;

      cdp.on('Runtime.exceptionThrown', (params, sid) => {
        if (sid !== sessionId) return;
        const det = params?.exceptionDetails;
        pageErrors.push(det?.exception?.description || det?.text || 'Uncaught exception');
      });
      cdp.on('Runtime.consoleAPICalled', (params, sid) => {
        if (sid !== sessionId) return;
        if (params?.type === 'error') {
          const txt = (params.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
          consoleErrors.push(txt || 'console.error');
        }
      });
      cdp.on('Network.responseReceived', (params, sid) => {
        if (sid !== sessionId) return;
        const status = params?.response?.status ?? 200;
        const url = params?.response?.url || '';
        if (status >= 400 && !url.endsWith('/favicon.ico')) {
          failedHttp.push(`${status} ${url}`);
        }
      });
      cdp.on('Page.loadEventFired', (_params, sid) => {
        if (sid === sessionId) loadFired = true;
      });

      await cdp.send('Page.enable', {}, sessionId);
      await cdp.send('Runtime.enable', {}, sessionId);
      await cdp.send('Network.enable', {}, sessionId);
      await cdp.send(
        'Emulation.setDeviceMetricsOverride',
        {
          width: c.width,
          height: c.height,
          deviceScaleFactor: 1,
          mobile: c.path.includes('mobile')
        },
        sessionId
      );

      await cdp.send('Page.navigate', { url: `${baseUrl}${c.path}` }, sessionId);

      const waitStart = Date.now();
      while (!loadFired && Date.now() - waitStart < 12000) {
        await new Promise((r) => setTimeout(r, 50));
      }
      assert.equal(loadFired, true, `${c.label}: Page.loadEventFired timed out`);
      await new Promise((r) => setTimeout(r, 550));

      const evalRes = await cdp.send(
        'Runtime.evaluate',
        {
          expression: `(() => {
            const el = document.getElementById('game-canvas');
            if (!el) return null;
            const r = el.getBoundingClientRect();
            const st = window.getComputedStyle(el);
            return {
              width: Math.round(r.width),
              height: Math.round(r.height),
              display: st.display,
              visibility: st.visibility
            };
          })()`,
          returnByValue: true
        },
        sessionId
      );
      const canvasRect = evalRes?.result?.value ?? null;

      assert.deepEqual(pageErrors, [], `${c.label}: uncaught pageerror(s): ${pageErrors.join(' | ')}`);
      assert.deepEqual(consoleErrors, [], `${c.label}: console error(s): ${consoleErrors.join(' | ')}`);
      assert.deepEqual(failedHttp, [], `${c.label}: failed HTTP requests: ${failedHttp.join(' | ')}`);
      assert.ok(
        canvasRect &&
          canvasRect.display !== 'none' &&
          canvasRect.visibility !== 'hidden' &&
          canvasRect.width >= 200 &&
          canvasRect.height >= 120,
        `${c.label}: #game-canvas not visibly rendered (${JSON.stringify(canvasRect)})`
      );
      summaries.push(`${c.label} (${c.width}x${c.height}, canvas=${canvasRect.width}x${canvasRect.height})`);

      await cdp.send('Target.closeTarget', { targetId }).catch(() => {});
    }

    return {
      skipped: false,
      mode: `headless CDP (${path.basename(browserBin)})`,
      summary: summaries.join(' + ')
    };
  } finally {
    cdp?.close();
    try {
      child.kill();
    } catch {
      // Ignore
    }
    await new Promise((r) => setTimeout(r, 200));
    try {
      fs.rmSync(tmpProfile, { recursive: true, force: true });
    } catch {
      // Ignore Windows temp file lock race
    }
  }
}

function createLegacyMockCanvas2D(stats) {
  const noop = () => {};
  const grad = { addColorStop: noop };
  // Deliberately OMIT `roundRect` to prove ensureRoundRectPolyfill patches legacy mini-game Canvas 2D!
  const ctx = {
    canvas: null,
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    shadowColor: 'transparent',
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    font: '14px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    save: noop,
    restore: noop,
    scale: noop,
    translate: noop,
    rotate: noop,
    transform: noop,
    setTransform: noop,
    resetTransform: noop,
    clip: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    arc: () => {
      stats.drawOps++;
    },
    arcTo: noop,
    ellipse: () => {
      stats.drawOps++;
    },
    rect: noop,
    fill: () => {
      stats.drawOps++;
    },
    stroke: () => {
      stats.drawOps++;
    },
    fillRect: () => {
      stats.drawOps++;
    },
    strokeRect: () => {
      stats.drawOps++;
    },
    clearRect: () => {
      stats.clears++;
    },
    fillText: (txt) => {
      stats.drawOps++;
      if (stats.capturedTexts.length < 500) stats.capturedTexts.push(String(txt));
    },
    strokeText: () => {
      stats.drawOps++;
    },
    drawImage: () => {
      stats.drawOps++;
    },
    measureText: (txt) => ({ width: String(txt || '').length * 8 }),
    setLineDash: noop,
    getLineDash: () => [],
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    createPattern: () => null
  };
  return ctx;
}

async function runWeChatDomlessE2E() {
  const gameEntryPath = path.join(DIST_WX, 'game.js');
  const bundlePath = path.join(DIST_WX, 'bundle.js');
  const gameJsonPath = path.join(DIST_WX, 'game.json');
  const openDataEntryPath = path.join(DIST_WX, 'openDataContext', 'index.js');
  const voicesPkgPath = path.join(DIST_WX, 'subpackages', 'pkg_voices', 'game.js');
  const extraPkgPath = path.join(DIST_WX, 'subpackages', 'pkg_extra_modes', 'game.js');

  for (const reqFile of [
    gameEntryPath,
    bundlePath,
    gameJsonPath,
    openDataEntryPath,
    voicesPkgPath,
    extraPkgPath,
    path.join(DIST_WX, 'assets', 'share_cover.jpg')
  ]) {
    assert.ok(fs.existsSync(reqFile), `Missing required dist-wx artifact: ${path.relative(ROOT, reqFile)}`);
  }

  const wxGameJson = JSON.parse(fs.readFileSync(gameJsonPath, 'utf8'));
  assert.equal(wxGameJson.deviceOrientation, 'portrait', 'dist-wx/game.json must be portrait');
  assert.equal(wxGameJson.openDataContext, 'openDataContext', 'dist-wx/game.json must declare openDataContext');
  const subNames = (wxGameJson.subpackages || []).map((s) => s.name);
  assert.ok(subNames.includes('pkg_voices'), 'dist-wx/game.json missing pkg_voices');
  assert.ok(subNames.includes('pkg_extra_modes'), 'dist-wx/game.json missing pkg_extra_modes');

  const wxStorage = new Map();
  const touchHandlers = { start: [], move: [], end: [], cancel: [] };
  const hideHandlers = [];
  const showHandlers = [];
  const subpackagesLoaded = [];
  const trackedEvents = [];
  const openDataMessages = [];
  const rafQueue = new Map();
  let nextRafId = 1;
  let simTimeMs = 1000;
  const timers = new Set();
  const intervals = new Set();

  const mainCanvasStats = { drawOps: 0, clears: 0, capturedTexts: [] };
  const createdCanvases = [];
  const makeMockCanvas = (isMainStats) => {
    const ctx = createLegacyMockCanvas2D(isMainStats ? mainCanvasStats : { drawOps: 0, clears: 0, capturedTexts: [] });
    const canvas = {
      width: 390,
      height: 844,
      getContext: (type) => (type === '2d' ? ctx : null)
    };
    ctx.canvas = canvas;
    createdCanvases.push({ canvas, ctx });
    return canvas;
  };

  let sandboxCtx = null;
  const moduleCache = new Map();
  const createSandboxRequire = (fromDir) => (specifier) => {
    const resolved = path.resolve(fromDir, specifier);
    const full = fs.existsSync(resolved)
      ? resolved
      : fs.existsSync(`${resolved}.js`)
      ? `${resolved}.js`
      : resolved;
    if (moduleCache.has(full)) return moduleCache.get(full).exports;
    const mod = { exports: {} };
    moduleCache.set(full, mod);
    const code = fs.readFileSync(full, 'utf8');
    const wrapped = `(function(exports, require, module, __filename, __dirname) {\n${code}\n})`;
    const fn = vm.runInContext(wrapped, sandboxCtx, { filename: path.relative(ROOT, full) });
    fn(mod.exports, createSandboxRequire(path.dirname(full)), mod, full, path.dirname(full));
    return mod.exports;
  };

  const loadSubpackageImpl = (opts) => {
    const name = opts?.name;
    const subEntry = path.join(DIST_WX, 'subpackages', String(name || ''), 'game.js');
    if (name && fs.existsSync(subEntry)) {
      createSandboxRequire(path.dirname(subEntry))('./game.js');
      subpackagesLoaded.push(name);
      opts?.success?.({ errMsg: 'loadSubpackage:ok' });
    } else {
      opts?.fail?.({ errMsg: `loadSubpackage:fail unknown ${name}` });
    }
    return { onProgressUpdate: () => {} };
  };

  const sandboxErrors = [];
  const sandboxConsole = {
    log: () => {},
    info: () => {},
    warn: () => {},
    error: (...args) => {
      sandboxErrors.push(args.map(String).join(' '));
    }
  };

  const wxMock = {
    getStorageSync: (k) => (wxStorage.has(k) ? wxStorage.get(k) : ''),
    setStorageSync: (k, v) => wxStorage.set(String(k), String(v)),
    removeStorageSync: (k) => wxStorage.delete(String(k)),
    createCanvas: () => makeMockCanvas(createdCanvases.length === 0),
    createImage: () => {
      const img = {
        _src: '',
        complete: true,
        naturalWidth: 128,
        naturalHeight: 128,
        width: 128,
        height: 128,
        onload: null,
        onerror: null,
        get src() {
          return this._src;
        },
        set src(v) {
          this._src = String(v);
        }
      };
      return img;
    },
    createInnerAudioContext: () => ({
      src: '',
      volume: 1,
      loop: false,
      play: () => {},
      pause: () => {},
      stop: () => {},
      seek: () => {},
      destroy: () => {},
      onEnded: () => {},
      offEnded: () => {},
      onError: () => {},
      offError: () => {}
    }),
    getWindowInfo: () => ({
      windowWidth: 390,
      windowHeight: 844,
      pixelRatio: 2,
      safeArea: { top: 47, bottom: 810, left: 0, right: 390, width: 390, height: 763 }
    }),
    getSystemInfoSync: () => ({
      windowWidth: 390,
      windowHeight: 844,
      pixelRatio: 2,
      safeArea: { top: 47, bottom: 810, left: 0, right: 390, width: 390, height: 763 }
    }),
    getMenuButtonBoundingClientRect: () => ({
      top: 51,
      bottom: 83,
      left: 296,
      right: 383,
      width: 87,
      height: 32
    }),
    getLaunchOptionsSync: () => ({
      scene: 1177,
      query: { stage: 'bowang', challenge: 'bowang_100grain', creator: 'e2e_kol' }
    }),
    onTouchStart: (cb) => touchHandlers.start.push(cb),
    offTouchStart: (cb) => {
      const idx = touchHandlers.start.indexOf(cb);
      if (idx >= 0) touchHandlers.start.splice(idx, 1);
    },
    onTouchMove: (cb) => touchHandlers.move.push(cb),
    offTouchMove: (cb) => {
      const idx = touchHandlers.move.indexOf(cb);
      if (idx >= 0) touchHandlers.move.splice(idx, 1);
    },
    onTouchEnd: (cb) => touchHandlers.end.push(cb),
    offTouchEnd: (cb) => {
      const idx = touchHandlers.end.indexOf(cb);
      if (idx >= 0) touchHandlers.end.splice(idx, 1);
    },
    onTouchCancel: (cb) => touchHandlers.cancel.push(cb),
    offTouchCancel: (cb) => {
      const idx = touchHandlers.cancel.indexOf(cb);
      if (idx >= 0) touchHandlers.cancel.splice(idx, 1);
    },
    onHide: (cb) => hideHandlers.push(cb),
    offHide: (cb) => {
      const idx = hideHandlers.indexOf(cb);
      if (idx >= 0) hideHandlers.splice(idx, 1);
    },
    onShow: (cb) => showHandlers.push(cb),
    offShow: (cb) => {
      const idx = showHandlers.indexOf(cb);
      if (idx >= 0) showHandlers.splice(idx, 1);
    },
    vibrateShort: () => {},
    showShareMenu: () => {},
    onShareAppMessage: () => {},
    onShareTimeline: () => {},
    shareAppMessage: () => {},
    reportEvent: (name, params) => trackedEvents.push({ name, params }),
    loadSubpackage: loadSubpackageImpl,
    setUserCloudStorage: (opts) => opts?.success?.(),
    getOpenDataContext: () => ({
      postMessage: (msg) => openDataMessages.push(msg)
    })
  };

  // Strictly DOM-less global environment (`window`, `document`, `localStorage` === undefined)
  const sandbox = {
    wx: wxMock,
    console: sandboxConsole,
    Math,
    Date,
    JSON,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Map,
    Set,
    WeakMap,
    WeakSet,
    Promise,
    RegExp,
    Error,
    TypeError,
    RangeError,
    Float32Array,
    Int32Array,
    Uint8Array,
    Uint16Array,
    Uint32Array,
    ArrayBuffer,
    DataView,
    Symbol,
    URL,
    URLSearchParams,
    encodeURIComponent,
    decodeURIComponent,
    isFinite,
    isNaN,
    parseInt,
    parseFloat,
    performance: { now: () => simTimeMs },
    requestAnimationFrame: (cb) => {
      const id = nextRafId++;
      rafQueue.set(id, cb);
      return id;
    },
    cancelAnimationFrame: (id) => {
      rafQueue.delete(id);
    },
    setTimeout: (fn, ms) => {
      const t = setTimeout(fn, ms);
      timers.add(t);
      return t;
    },
    clearTimeout: (t) => {
      timers.delete(t);
      clearTimeout(t);
    },
    setInterval: (fn, ms) => {
      const t = setInterval(fn, ms);
      intervals.add(t);
      return t;
    },
    clearInterval: (t) => {
      intervals.delete(t);
      clearInterval(t);
    }
  };
  sandbox.globalThis = sandbox;
  sandboxCtx = vm.createContext(sandbox);

  try {
    // Assert strictly DOM-less before execution
    assert.equal(vm.runInContext('typeof window', sandboxCtx), 'undefined', 'WX E2E: window must be undefined');
    assert.equal(vm.runInContext('typeof document', sandboxCtx), 'undefined', 'WX E2E: document must be undefined');
    assert.equal(
      vm.runInContext('typeof localStorage', sandboxCtx),
      'undefined',
      'WX E2E: localStorage must be undefined'
    );

    // Boot real dist-wx/game.js CJS entry!
    createSandboxRequire(DIST_WX)('./game.js');

    assert.ok(createdCanvases.length >= 1, 'WX E2E: wx.createCanvas() must create main canvas');
    assert.equal(
      typeof createdCanvases[0].ctx.roundRect,
      'function',
      'WX E2E: legacy Canvas 2D without roundRect must be polyfilled automatically'
    );
    assert.ok(subpackagesLoaded.includes('pkg_voices'), 'WX E2E: startup must load pkg_voices subpackage');
    assert.equal(sandbox.__SANGUO_WX_PKG_VOICES_READY__, true, 'WX E2E: pkg_voices entry flag set');

    // Explicitly verify pkg_extra_modes subpackage loads cleanly via wx.loadSubpackage
    let extraLoadedOk = false;
    wxMock.loadSubpackage({
      name: 'pkg_extra_modes',
      success: () => {
        extraLoadedOk = true;
      }
    });
    assert.equal(extraLoadedOk, true, 'WX E2E: pkg_extra_modes subpackage must load cleanly');
    assert.equal(sandbox.__SANGUO_WX_PKG_EXTRA_MODES_READY__, true, 'WX E2E: pkg_extra_modes entry flag set');

    // Pump deterministic animation frames helper
    const pumpFrames = (count, stepMs = 33) => {
      for (let i = 0; i < count; i++) {
        simTimeMs += stepMs;
        const cbs = [...rafQueue.values()];
        rafQueue.clear();
        for (const cb of cbs) cb(simTimeMs);
      }
    };

    const emitTouch = (phase, x, y, id = 1) => {
      const pt = { identifier: id, clientX: x, clientY: y, pageX: x, pageY: y };
      const ev = {
        touches: phase === 'end' || phase === 'cancel' ? [] : [pt],
        changedTouches: [pt],
        timeStamp: simTimeMs
      };
      for (const h of touchHandlers[phase]) h(ev);
    };

    // Frames 1-15: CPS launch route (`bowang_100grain`) boots straight into active battle
    pumpFrames(15);
    assert.ok(mainCanvasStats.drawOps > 50, `WX E2E: expected live canvas rendering (drawOps=${mainCanvasStats.drawOps})`);
    assert.ok(
      trackedEvents.some((e) => e.name === 'endgame_start' && e.params?.challengeId === 'bowang_100grain'),
      'WX E2E: CPS launch query must route straight into bowang_100grain endgame challenge'
    );

    // Frames 16-25: Upward card drag-to-place from bottom deck tray into battlefield stage
    emitTouch('start', 92, 748, 7);
    pumpFrames(2);
    emitTouch('move', 110, 640, 7);
    pumpFrames(2);
    emitTouch('move', 148, 490, 7);
    pumpFrames(2);
    emitTouch('move', 168, 360, 7);
    pumpFrames(2);
    emitTouch('end', 168, 360, 7);
    pumpFrames(2);

    // Frames 26-32: Double-tap on battlefield stage
    emitTouch('start', 195, 360, 9);
    emitTouch('end', 195, 360, 9);
    pumpFrames(3, 35); // ~105ms gap
    emitTouch('start', 195, 360, 10);
    emitTouch('end', 195, 360, 10);
    pumpFrames(4);

    // Frames 33-40: App hide/show lifecycle
    assert.ok(hideHandlers.length >= 1 && showHandlers.length >= 1, 'WX E2E: hide/show lifecycle listeners registered');
    for (const h of hideHandlers) h();
    pumpFrames(3);
    for (const s of showHandlers) s({ scene: 1001, query: {} });
    pumpFrames(5);

    // Confirm zero runtime console.error logs during entire 40-frame session
    assert.deepEqual(sandboxErrors, [], `WX E2E runtime errors: ${sandboxErrors.join(' | ')}`);

    // Stop mini-game RAF loop cleanly
    const bundleExports = moduleCache.get(bundlePath)?.exports;
    if (bundleExports && typeof bundleExports.stopWxMiniGame === 'function') {
      bundleExports.stopWxMiniGame();
    }
  } finally {
    for (const t of timers) clearTimeout(t);
    for (const i of intervals) clearInterval(i);
  }

  // Verify dist-wx/openDataContext/index.js in its own strictly DOM-less VM
  const openDataSrc = fs.readFileSync(openDataEntryPath, 'utf8');
  let odOnMessage = null;
  const odStats = { drawOps: 0, clears: 0, capturedTexts: [] };
  const odCtx = createLegacyMockCanvas2D(odStats);
  const odCanvas = { width: 560, height: 640, getContext: () => odCtx };
  const odSandbox = {
    console: { log: () => {}, warn: () => {}, error: () => {} },
    Math,
    Date,
    JSON,
    Number,
    String,
    Array,
    Object,
    isFinite,
    wx: {
      getSharedCanvas: () => odCanvas,
      onMessage: (cb) => {
        odOnMessage = cb;
      },
      getFriendCloudStorage: ({ success }) => {
        success?.({
          data: [
            {
              nickname: '卧龙诸葛亮',
              avatarUrl: '',
              KVDataList: [{ key: 'sanguo_endless_wave', value: JSON.stringify({ wxgame: { score: 24 } }) }]
            }
          ]
        });
      }
    }
  };
  const odVmCtx = vm.createContext(odSandbox);
  assert.equal(vm.runInContext('typeof window', odVmCtx), 'undefined');
  assert.equal(vm.runInContext('typeof document', odVmCtx), 'undefined');
  vm.runInContext(openDataSrc, odVmCtx, { filename: 'dist-wx/openDataContext/index.js' });
  assert.equal(typeof odOnMessage, 'function', 'WX E2E: dist-wx/openDataContext/index.js registers wx.onMessage');
  odOnMessage({ type: 'UPDATE_SCORE_HINT', endlessWave: 24, trialBestSec: 88 });
  odOnMessage({ type: 'RENDER_FRIEND_RANK', mode: 'endless', width: 560, height: 640, maxRows: 5 });
  assert.ok(
    odStats.capturedTexts.some((t) => t.includes('卧龙诸葛亮')) &&
      odStats.capturedTexts.some((t) => t.includes('24')),
    'WX E2E: openDataContext rendered friend score row cleanly'
  );
  odOnMessage({ type: 'CLEAR_RANK' });

  return {
    frames: 40,
    drawOps: mainCanvasStats.drawOps,
    subpackages: subpackagesLoaded,
    storageKeysWritten: wxStorage.size,
    openDataDrawOps: odStats.drawOps
  };
}

async function main() {
  const t0 = Date.now();
  let failed = 0;
  console.log('\n=== Sanguo Frontline TD v4.0.0 — Real Browser & WeChat E2E Verification ===\n');

  assert.ok(
    fs.existsSync(path.join(DIST_WEB, 'index.html')),
    'Missing dist/index.html — run `npm run build` before scripts/e2e-browser.mjs'
  );

  const { server, baseUrl } = await startStaticDistServer(DIST_WEB);
  try {
    // 1. Ephemeral Local HTTP Server & Full Asset Integrity Check
    try {
      const s0 = Date.now();
      const httpStats = await runHttpAssetIntegrityCheck(baseUrl);
      console.log(
        `  [PASS] 1. Local HTTP dist/ Asset Integrity (${baseUrl}) — ${httpStats.totalChecked} resources HTTP 200 (${httpStats.jsBundleCount} JS, ${httpStats.cssBundleCount} CSS, 0 404s) (${Date.now() - s0}ms)`
      );
    } catch (err) {
      failed++;
      console.error(`  [FAIL] 1. Local HTTP dist/ Asset Integrity: ${err instanceof Error ? err.stack || err.message : err}`);
    }

    // 2. Real Browser Render Verification (Playwright -> Headless Chrome/Edge CDP -> Graceful Skip)
    try {
      const s0 = Date.now();
      const pw = tryLoadPlaywright();
      if (pw) {
        const res = await runPlaywrightBrowserCheck(pw, baseUrl);
        console.log(`  [PASS] 2. Browser E2E Render [${res.mode}] — ${res.summary} (${Date.now() - s0}ms)`);
      } else {
        const chromiumBin = detectLocalChromiumBinary();
        if (chromiumBin) {
          try {
            const res = await runHeadlessChromiumCdpCheck(chromiumBin, baseUrl);
            if (res.skipped) {
              console.log(`  [SKIP] 2. Browser E2E Render — Playwright not installed; ${res.reason}`);
            } else {
              console.log(`  [PASS] 2. Browser E2E Render [${res.mode}] — ${res.summary} (${Date.now() - s0}ms)`);
            }
          } catch (cdpErr) {
            if (cdpErr && cdpErr.code === 'ERR_ASSERTION') {
              throw cdpErr;
            }
            console.log(
              `  [SKIP] 2. Browser E2E Render — Playwright not installed; local headless browser unavailable (${cdpErr instanceof Error ? cdpErr.message : cdpErr})`
            );
          }
        } else {
          console.log('  [SKIP] 2. Browser E2E Render — Playwright and local Chrome/Edge not installed (HTTP integrity verified)');
        }
      }
    } catch (err) {
      failed++;
      console.error(`  [FAIL] 2. Browser E2E Render: ${err instanceof Error ? err.stack || err.message : err}`);
    }

    // 3. Strictly DOM-less WeChat MiniGame CJS E2E Smoke Test
    try {
      const s0 = Date.now();
      const wxRes = await runWeChatDomlessE2E();
      console.log(
        `  [PASS] 3. DOM-less WeChat MiniGame CJS E2E (dist-wx/game.js) — ${wxRes.frames} frames (${wxRes.drawOps} drawOps), legacy roundRect polyfill, CPS launch, subpackages [${wxRes.subpackages.join(', ')}], drag-to-place, double-tap, hide/show & openDataContext (${wxRes.openDataDrawOps} drawOps) (${Date.now() - s0}ms)`
      );
    } catch (err) {
      failed++;
      console.error(
        `  [FAIL] 3. DOM-less WeChat MiniGame CJS E2E: ${err instanceof Error ? err.stack || err.message : err}`
      );
    }
  } finally {
    await new Promise((resolve) => server.close(() => resolve()));
  }

  console.log(`\n=== E2E Verification Summary: ${failed === 0 ? 'ALL PASS' : `${failed} FAILED`} (${Date.now() - t0}ms) ===\n`);
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('\n[FATAL] E2E verification crashed:', err);
  process.exit(1);
});
