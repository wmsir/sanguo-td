import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'dist-wx');
const subpackagesOutDir = path.join(outDir, 'subpackages');
const wxTemplateDir = path.join(rootDir, 'wx');
const publicAssetsDir = path.join(rootDir, 'public', 'assets');

const MAX_MAIN_PKG_BYTES = 4 * 1024 * 1024; // 4.0 MB WeChat MiniGame main-package hard limit
const SAFE_MAIN_PKG_BYTES = Math.round(3.2 * 1024 * 1024); // 3.2 MB recommended safety margin
const MAX_TOTAL_PKG_BYTES = 30 * 1024 * 1024; // 30.0 MB WeChat MiniGame total-package hard limit

/**
 * Core 5-lane defense main-package asset whitelist (mirrors CORE_WX_ASSET_KEYS in src/render/assets.ts).
 * High-bitrate voices go to `subpackages/pkg_voices`; extra RTS/Siege textures go to `subpackages/pkg_extra_modes`.
 */
const CORE_WX_ASSETS = [
  // 3 Core Story Maps (Hulao / Changban / Bowang / Chibi)
  { rel: 'map/battlefield_base.jpg', maxDim: 1280, quality: 76, group: 'map' },
  { rel: 'map/mountain_valley.jpg', maxDim: 1280, quality: 76, group: 'map' },
  { rel: 'map/yangtze_river.jpg', maxDim: 1280, quality: 76, group: 'map' },
  // 4 Core Terrain Tiles
  { rel: 'terrain/water.webp', maxDim: 256, quality: 78, group: 'terrain' },
  { rel: 'terrain/oilgrass.webp', maxDim: 256, quality: 78, group: 'terrain' },
  { rel: 'terrain/highland.png', maxDim: 256, quality: 80, group: 'terrain' },
  { rel: 'terrain/mountain.png', maxDim: 256, quality: 80, group: 'terrain' },
  // 6 Defense Buildings
  { rel: 'buildings/granary.png', maxDim: 256, quality: 82, group: 'buildings' },
  { rel: 'buildings/foundry.png', maxDim: 256, quality: 82, group: 'buildings' },
  { rel: 'buildings/barricade.png', maxDim: 256, quality: 82, group: 'buildings' },
  { rel: 'buildings/arrow_tower.png', maxDim: 256, quality: 82, group: 'buildings' },
  { rel: 'buildings/barracks.png', maxDim: 256, quality: 82, group: 'buildings' },
  { rel: 'buildings/trebuchet.png', maxDim: 256, quality: 82, group: 'buildings' },
  // 12 Three Kingdoms Heroes
  { rel: 'heroes/liubei.png', maxDim: 256, quality: 82, group: 'heroes' },
  { rel: 'heroes/guanyu.png', maxDim: 256, quality: 82, group: 'heroes' },
  { rel: 'heroes/zhangfei.png', maxDim: 256, quality: 82, group: 'heroes' },
  { rel: 'heroes/zhugeliang.png', maxDim: 256, quality: 82, group: 'heroes' },
  { rel: 'heroes/zhouyu.png', maxDim: 256, quality: 82, group: 'heroes' },
  { rel: 'heroes/zhaoyun.png', maxDim: 256, quality: 82, group: 'heroes' },
  { rel: 'heroes/caocao.png', maxDim: 256, quality: 82, group: 'heroes' },
  { rel: 'heroes/guojia.png', maxDim: 256, quality: 82, group: 'heroes' },
  { rel: 'heroes/lubu.png', maxDim: 256, quality: 82, group: 'heroes' },
  { rel: 'heroes/diaochan.png', maxDim: 256, quality: 82, group: 'heroes' },
  { rel: 'heroes/huangzhong.png', maxDim: 256, quality: 82, group: 'heroes' },
  { rel: 'heroes/sunshangxiang.png', maxDim: 256, quality: 82, group: 'heroes' },
  // 7 Core Units
  { rel: 'units/ally_footman.png', maxDim: 224, quality: 82, group: 'units' },
  { rel: 'units/ally_elite.png', maxDim: 224, quality: 82, group: 'units' },
  { rel: 'units/ally_cavalry.png', maxDim: 256, quality: 82, group: 'units' },
  { rel: 'units/enemy_infantry.png', maxDim: 224, quality: 82, group: 'units' },
  { rel: 'units/enemy_archer.png', maxDim: 224, quality: 82, group: 'units' },
  { rel: 'units/enemy_cavalry.png', maxDim: 256, quality: 82, group: 'units' },
  { rel: 'units/enemy_ram.png', maxDim: 256, quality: 82, group: 'units' },
  // 4 Story Bosses
  { rel: 'bosses/boss_huaxiong.png', maxDim: 320, quality: 82, group: 'bosses' },
  { rel: 'bosses/boss_xiahoudun.png', maxDim: 320, quality: 82, group: 'bosses' },
  { rel: 'bosses/boss_caoren.png', maxDim: 320, quality: 82, group: 'bosses' },
  { rel: 'bosses/boss_caocao_ship.png', maxDim: 320, quality: 82, group: 'bosses' }
];

/**
 * Extra 2D RTS & Historical Siege textures placed in `subpackages/pkg_extra_modes` (excluded from 4 MB main package).
 */
const EXTRA_MODES_ASSETS = [
  { rel: 'map/frontier_bastion.jpg', maxDim: 1280, quality: 76 },
  { rel: 'terrain/mountain_range.jpg', maxDim: 512, quality: 76 },
  { rel: 'terrain/ravine_forest.jpg', maxDim: 512, quality: 76 }
];

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function walkFiles(dir, skipDirName = null) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skipDirName && entry.isDirectory() && entry.name === skipDirName) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, skipDirName));
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}

async function optimizeImageTo(srcPath, dstPath, maxDim, quality) {
  fs.mkdirSync(path.dirname(dstPath), { recursive: true });
  const rawSize = fs.statSync(srcPath).size;
  const ext = path.extname(srcPath).toLowerCase();
  const img = sharp(srcPath).resize({
    width: maxDim,
    height: maxDim,
    fit: 'inside',
    withoutEnlargement: true
  });

  let buf;
  if (ext === '.jpg' || ext === '.jpeg') {
    buf = await img.jpeg({ quality, mozjpeg: true }).toBuffer();
  } else if (ext === '.webp') {
    buf = await img.webp({ quality, effort: 5 }).toBuffer();
  } else {
    buf = await img
      .png({ palette: true, quality, compressionLevel: 9, effort: 8 })
      .toBuffer();
  }

  if (buf.length < rawSize) {
    fs.writeFileSync(dstPath, buf);
  } else {
    fs.copyFileSync(srcPath, dstPath);
  }
  return { rawSize, finalSize: fs.statSync(dstPath).size };
}

async function optimizeAndCopyCoreAssets() {
  const groupBytes = new Map();
  let rawTotal = 0;
  let outTotal = 0;

  for (const item of CORE_WX_ASSETS) {
    const srcPath = path.join(publicAssetsDir, item.rel);
    const dstPath = path.join(outDir, 'assets', item.rel);
    if (!fs.existsSync(srcPath)) {
      throw new Error(`[build:wx] Missing core asset: ${srcPath}`);
    }
    const { rawSize, finalSize } = await optimizeImageTo(srcPath, dstPath, item.maxDim, item.quality);
    rawTotal += rawSize;
    outTotal += finalSize;
    groupBytes.set(item.group, (groupBytes.get(item.group) ?? 0) + finalSize);
  }

  return { rawTotal, outTotal, groupBytes };
}

async function buildSubpackages() {
  // 1. Subpackage: pkg_voices (12 Three Kingdoms Hero Voices loaded asynchronously via wx.loadSubpackage)
  const voicesPkgDir = path.join(subpackagesOutDir, 'pkg_voices');
  const voicesSrcDir = path.join(publicAssetsDir, 'voices');
  const voicesDstDir = path.join(voicesPkgDir, 'assets', 'voices');
  fs.mkdirSync(voicesDstDir, { recursive: true });

  const voiceFiles = fs.existsSync(voicesSrcDir)
    ? fs.readdirSync(voicesSrcDir).filter((f) => f.endsWith('.mp3')).sort()
    : [];
  let voicesBytes = 0;
  for (const file of voiceFiles) {
    const src = path.join(voicesSrcDir, file);
    const dst = path.join(voicesDstDir, file);
    fs.copyFileSync(src, dst);
    voicesBytes += fs.statSync(dst).size;
  }

  const voicesEntryJs = [
    '// WeChat MiniGame Subpackage: pkg_voices (12 Three Kingdoms Hero Voice Lines)',
    `const VOICE_FILES = ${JSON.stringify(voiceFiles.map((f) => `subpackages/pkg_voices/assets/voices/${f}`))};`,
    'if (typeof globalThis !== "undefined") {',
    '  globalThis.__SANGUO_WX_PKG_VOICES_READY__ = true;',
    '}',
    'module.exports = { name: "pkg_voices", ready: true, voiceFiles: VOICE_FILES };',
    ''
  ].join('\n');
  fs.writeFileSync(path.join(voicesPkgDir, 'game.js'), voicesEntryJs, 'utf8');
  voicesBytes += fs.statSync(path.join(voicesPkgDir, 'game.js')).size;

  // 2. Subpackage: pkg_extra_modes (2D RTS Development & Historical Siege textures & manifest)
  const extraPkgDir = path.join(subpackagesOutDir, 'pkg_extra_modes');
  fs.mkdirSync(extraPkgDir, { recursive: true });

  let extraRawTotal = 0;
  let extraOutTotal = 0;
  const copiedExtraRel = [];
  for (const item of EXTRA_MODES_ASSETS) {
    const srcPath = path.join(publicAssetsDir, item.rel);
    if (!fs.existsSync(srcPath)) continue;
    const dstPath = path.join(extraPkgDir, 'assets', item.rel);
    const { rawSize, finalSize } = await optimizeImageTo(srcPath, dstPath, item.maxDim, item.quality);
    extraRawTotal += rawSize;
    extraOutTotal += finalSize;
    copiedExtraRel.push(`subpackages/pkg_extra_modes/assets/${item.rel}`);
  }

  const extraEntryJs = [
    '// WeChat MiniGame Subpackage: pkg_extra_modes (2D RTS & Historical Siege assets)',
    `const EXTRA_MODE_ASSETS = ${JSON.stringify(copiedExtraRel)};`,
    'if (typeof globalThis !== "undefined") {',
    '  globalThis.__SANGUO_WX_PKG_EXTRA_MODES_READY__ = true;',
    '}',
    'module.exports = { name: "pkg_extra_modes", ready: true, modes: ["development", "siege"], assets: EXTRA_MODE_ASSETS };',
    ''
  ].join('\n');
  fs.writeFileSync(path.join(extraPkgDir, 'game.js'), extraEntryJs, 'utf8');
  extraOutTotal += fs.statSync(path.join(extraPkgDir, 'game.js')).size;

  return {
    voicesCount: voiceFiles.length,
    voicesBytes,
    extraCount: copiedExtraRel.length,
    extraRawTotal,
    extraOutTotal
  };
}

function auditBundleResiduals() {
  const jsFiles = [
    path.join(outDir, 'bundle.js'),
    path.join(outDir, 'game.js'),
    path.join(subpackagesOutDir, 'pkg_voices', 'game.js'),
    path.join(subpackagesOutDir, 'pkg_extra_modes', 'game.js')
  ];
  const forbiddenPatterns = [
    { name: 'peerjs', regex: /\bpeerjs\b/i },
    { name: 'document.', regex: /\bdocument\./ },
    { name: 'window.localStorage', regex: /\bwindow\.localStorage\b/ },
    { name: 'RTCPeerConnection', regex: /\bRTCPeerConnection\b/ },
    { name: 'IAP payment API', regex: /\b(requestMidasPayment|requestPayment)\b/ }
  ];

  const violations = [];
  for (const file of jsFiles) {
    if (!fs.existsSync(file)) {
      violations.push(`Missing output file: ${path.relative(outDir, file)}`);
      continue;
    }
    const content = fs.readFileSync(file, 'utf8');
    for (const rule of forbiddenPatterns) {
      const match = content.match(rule.regex);
      if (match) {
        const idx = match.index ?? 0;
        const snippet = content
          .slice(Math.max(0, idx - 32), Math.min(content.length, idx + 48))
          .replace(/\s+/g, ' ');
        violations.push(`${path.relative(outDir, file)} matched forbidden "${rule.name}": ...${snippet}...`);
      }
    }
  }

  if (violations.length > 0) {
    throw new Error(`[build:wx] Residual audit FAILED:\n  - ${violations.join('\n  - ')}`);
  }
}

async function main() {
  console.log('\n[build:wx] 1/5 Building WeChat MiniGame bundle via Vite...');
  const viteBin = path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');
  execFileSync(process.execPath, [viteBin, 'build', '--config', path.join(rootDir, 'vite.config.wx.ts')], {
    cwd: rootDir,
    stdio: 'inherit'
  });

  console.log('\n[build:wx] 2/5 Copying WeChat project templates (game.json, project.config.json, game.js)...');
  for (const fname of ['game.json', 'project.config.json', 'game.js']) {
    const src = path.join(wxTemplateDir, fname);
    const dst = path.join(outDir, fname);
    if (!fs.existsSync(src)) {
      throw new Error(`[build:wx] Missing template file: ${src}`);
    }
    fs.copyFileSync(src, dst);
  }

  console.log(`[build:wx] 3/5 Optimizing & copying ${CORE_WX_ASSETS.length} core 5-lane assets into dist-wx/assets/...`);
  const assetStats = await optimizeAndCopyCoreAssets();

  console.log('[build:wx] 4/5 Packaging WeChat subpackages (pkg_voices + pkg_extra_modes)...');
  const subStats = await buildSubpackages();

  console.log('[build:wx] 5/5 Running residual & main/total-package size audit...');
  auditBundleResiduals();

  const mainFiles = walkFiles(outDir, 'subpackages');
  let mainBytes = 0;
  let jsBytes = 0;
  let cfgBytes = 0;
  for (const f of mainFiles) {
    const size = fs.statSync(f).size;
    mainBytes += size;
    const ext = path.extname(f).toLowerCase();
    if (ext === '.js') jsBytes += size;
    else if (ext === '.json') cfgBytes += size;
  }

  const subFiles = walkFiles(subpackagesOutDir);
  let subTotalBytes = 0;
  for (const f of subFiles) {
    subTotalBytes += fs.statSync(f).size;
  }
  const totalBytes = mainBytes + subTotalBytes;

  console.log('\n=== WeChat MiniGame (dist-wx/) Build & Size Report ===');
  console.log(`  JS Bundle (bundle.js + game.js): ${formatBytes(jsBytes)}`);
  console.log(`  Config (game.json + project.config.json): ${formatBytes(cfgBytes)}`);
  console.log(
    `  Core Assets (${CORE_WX_ASSETS.length} files): ${formatBytes(assetStats.outTotal)} (compressed from ${formatBytes(assetStats.rawTotal)})`
  );
  for (const [grp, bytes] of assetStats.groupBytes.entries()) {
    console.log(`    - ${grp}: ${formatBytes(bytes)}`);
  }
  console.log(`  Subpackage [pkg_voices] (${subStats.voicesCount} MP3 + game.js): ${formatBytes(subStats.voicesBytes)}`);
  console.log(
    `  Subpackage [pkg_extra_modes] (${subStats.extraCount} maps/terrain + game.js): ${formatBytes(subStats.extraOutTotal)} (compressed from ${formatBytes(subStats.extraRawTotal)})`
  );
  console.log(`  Main Package Size (excl. subpackages): ${formatBytes(mainBytes)} / 4.00 MB limit`);
  console.log(`  Total Package Size (incl. subpackages): ${formatBytes(totalBytes)} / 30.00 MB limit`);
  console.log('  Forbidden Residuals Audit: 0 peerjs | 0 document. | 0 window.localStorage | 0 RTCPeerConnection | 0 IAP');

  if (mainBytes > MAX_MAIN_PKG_BYTES) {
    throw new Error(
      `[build:wx] Main package size ${formatBytes(mainBytes)} exceeds WeChat 4.00 MB hard limit!`
    );
  }
  if (totalBytes > MAX_TOTAL_PKG_BYTES) {
    throw new Error(
      `[build:wx] Total package size ${formatBytes(totalBytes)} exceeds WeChat 30.00 MB hard limit!`
    );
  }
  if (mainBytes <= SAFE_MAIN_PKG_BYTES) {
    console.log(`  [PASS] Comfortably under 3.20 MB safety target (${formatBytes(SAFE_MAIN_PKG_BYTES - mainBytes)} headroom).`);
  } else {
    console.log('  [WARN] Under 4.00 MB hard limit, but above 3.20 MB recommended safety margin.');
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
