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
const SHARE_COVER_WIDTH = 500;
const SHARE_COVER_HEIGHT = 400;
const MAX_SHARE_COVER_BYTES = 45 * 1024; // 45 KB target ceiling for fast WeChat share card loading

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

async function generateShareCover() {
  const srcBg = path.join(publicAssetsDir, 'map', 'yangtze_river.jpg');
  const dstCover = path.join(outDir, 'assets', 'share_cover.jpg');
  if (!fs.existsSync(srcBg)) {
    throw new Error(`[build:wx] Missing share cover backdrop: ${srcBg}`);
  }
  fs.mkdirSync(path.dirname(dstCover), { recursive: true });

  const overlaySvg = Buffer.from(
    `<svg width="${SHARE_COVER_WIDTH}" height="${SHARE_COVER_HEIGHT}" viewBox="0 0 ${SHARE_COVER_WIDTH} ${SHARE_COVER_HEIGHT}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="lacquerVignette" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#140908" stop-opacity="0.88"/>
      <stop offset="28%" stop-color="#1c0d0b" stop-opacity="0.34"/>
      <stop offset="58%" stop-color="#1a0b09" stop-opacity="0.46"/>
      <stop offset="100%" stop-color="#0d0504" stop-opacity="0.94"/>
    </linearGradient>
    <linearGradient id="goldInk" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#fff4c4"/>
      <stop offset="52%" stop-color="#f2c45a"/>
      <stop offset="100%" stop-color="#c28326"/>
    </linearGradient>
    <linearGradient id="pillBg" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#5c1612" stop-opacity="0.92"/>
      <stop offset="50%" stop-color="#7f1d1d" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#5c1612" stop-opacity="0.92"/>
    </linearGradient>
    <linearGradient id="goldRule" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#c89b3c" stop-opacity="0"/>
      <stop offset="50%" stop-color="#f5d073" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#c89b3c" stop-opacity="0"/>
    </linearGradient>
  </defs>

  <rect width="${SHARE_COVER_WIDTH}" height="${SHARE_COVER_HEIGHT}" fill="url(#lacquerVignette)"/>

  <!-- Antique double lacquer-gold frame -->
  <rect x="12" y="12" width="476" height="376" rx="10" fill="none" stroke="#d4a656" stroke-opacity="0.72" stroke-width="2"/>
  <rect x="18" y="18" width="464" height="364" rx="7" fill="none" stroke="#f6d88b" stroke-opacity="0.28" stroke-width="1"/>

  <!-- Top-left crimson wax seal -->
  <rect x="28" y="28" width="54" height="28" rx="5" fill="#8b1d18" stroke="#f0c869" stroke-width="1.4"/>
  <text x="55" y="47" text-anchor="middle" font-family="Microsoft YaHei, KaiTi, SimHei, sans-serif" font-size="14" font-weight="700" fill="#fff2cc">三国</text>

  <!-- Top-right 5-lane elemental badge -->
  <rect x="352" y="28" width="120" height="28" rx="14" fill="#180b09" fill-opacity="0.76" stroke="#d4a656" stroke-opacity="0.65" stroke-width="1"/>
  <text x="412" y="47" text-anchor="middle" font-family="Microsoft YaHei, SimHei, sans-serif" font-size="12.5" font-weight="600" fill="#f7dca0">五路阵防 · 策略</text>

  <!-- Center-bottom calligraphic title composition -->
  <rect x="36" y="220" width="428" height="2" fill="url(#goldRule)"/>

  <text x="250" y="274" text-anchor="middle" font-family="STKaiti, KaiTi, Microsoft YaHei, SimHei, serif" font-size="40" font-weight="900" fill="#120605" stroke="#120605" stroke-width="7" stroke-linejoin="round" letter-spacing="2">烽火三国：阵防奇谋</text>
  <text x="250" y="274" text-anchor="middle" font-family="STKaiti, KaiTi, Microsoft YaHei, SimHei, serif" font-size="40" font-weight="900" fill="url(#goldInk)" letter-spacing="2">烽火三国：阵防奇谋</text>

  <!-- Subtitle pill completing full banner tagline -->
  <rect x="96" y="298" width="308" height="38" rx="19" fill="url(#pillBg)" stroke="#f0c869" stroke-width="1.4"/>
  <text x="250" y="323" text-anchor="middle" font-family="Microsoft YaHei, KaiTi, SimHei, sans-serif" font-size="19" font-weight="700" fill="#fff3d1" letter-spacing="3">· 五行合体破千军 ·</text>

  <text x="250" y="365" text-anchor="middle" font-family="Microsoft YaHei, SimHei, sans-serif" font-size="12.5" fill="#e6cfa0" fill-opacity="0.92" letter-spacing="1.5">十二名将 · 风火水雷连携 · 竖屏即开即战</text>
</svg>`,
    'utf8'
  );

  const composed = sharp(srcBg)
    .resize({
      width: SHARE_COVER_WIDTH,
      height: SHARE_COVER_HEIGHT,
      fit: 'cover',
      position: 'centre'
    })
    .modulate({ saturation: 1.08, brightness: 0.92 })
    .composite([{ input: overlaySvg, top: 0, left: 0 }]);

  let finalBuf = null;
  let usedQuality = 78;
  for (const q of [78, 72, 66, 60, 54]) {
    const candidate = await composed
      .clone()
      .jpeg({ quality: q, mozjpeg: true, progressive: true })
      .toBuffer();
    finalBuf = candidate;
    usedQuality = q;
    if (candidate.length < MAX_SHARE_COVER_BYTES) break;
  }

  fs.writeFileSync(dstCover, finalBuf);
  const meta = await sharp(finalBuf).metadata();
  if (meta.width !== SHARE_COVER_WIDTH || meta.height !== SHARE_COVER_HEIGHT) {
    throw new Error(
      `[build:wx] share_cover.jpg dimensions ${meta.width}x${meta.height} !== ${SHARE_COVER_WIDTH}x${SHARE_COVER_HEIGHT}`
    );
  }
  if (finalBuf.length >= MAX_SHARE_COVER_BYTES) {
    throw new Error(
      `[build:wx] share_cover.jpg size ${formatBytes(finalBuf.length)} exceeds 45 KB target limit!`
    );
  }
  return {
    width: meta.width,
    height: meta.height,
    bytes: finalBuf.length,
    quality: usedQuality
  };
}

function copyOpenDataContext() {
  const srcFile = path.join(wxTemplateDir, 'openDataContext', 'index.js');
  const dstFile = path.join(outDir, 'openDataContext', 'index.js');
  if (!fs.existsSync(srcFile)) {
    return { copied: false, bytes: 0 };
  }
  fs.mkdirSync(path.dirname(dstFile), { recursive: true });
  fs.copyFileSync(srcFile, dstFile);
  return { copied: true, bytes: fs.statSync(dstFile).size };
}

function auditBundleResiduals() {
  const jsFiles = [
    path.join(outDir, 'bundle.js'),
    path.join(outDir, 'game.js'),
    path.join(subpackagesOutDir, 'pkg_voices', 'game.js'),
    path.join(subpackagesOutDir, 'pkg_extra_modes', 'game.js')
  ];
  const openDataJs = path.join(outDir, 'openDataContext', 'index.js');
  if (fs.existsSync(openDataJs)) {
    jsFiles.push(openDataJs);
  }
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

  console.log('\n[build:wx] 2/5 Copying WeChat project templates (game.json, project.config.json, game.js, openDataContext)...');
  for (const fname of ['game.json', 'project.config.json', 'game.js']) {
    const src = path.join(wxTemplateDir, fname);
    const dst = path.join(outDir, fname);
    if (!fs.existsSync(src)) {
      throw new Error(`[build:wx] Missing template file: ${src}`);
    }
    fs.copyFileSync(src, dst);
  }
  const openDataStats = copyOpenDataContext();

  console.log(`[build:wx] 3/5 Optimizing & copying ${CORE_WX_ASSETS.length} core 5-lane assets + 5:4 share cover into dist-wx/assets/...`);
  const assetStats = await optimizeAndCopyCoreAssets();
  const shareCoverStats = await generateShareCover();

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
  console.log(`  JS Bundle (bundle.js + game.js${openDataStats.copied ? ' + openDataContext' : ''}): ${formatBytes(jsBytes)}`);
  if (openDataStats.copied) {
    console.log(`  OpenDataContext (openDataContext/index.js): ${formatBytes(openDataStats.bytes)}`);
  }
  console.log(`  Config (game.json + project.config.json): ${formatBytes(cfgBytes)}`);
  console.log(
    `  Share Cover (assets/share_cover.jpg): ${shareCoverStats.width}x${shareCoverStats.height}, ${formatBytes(shareCoverStats.bytes)} (q=${shareCoverStats.quality}, < 45.0 KB limit)`
  );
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
