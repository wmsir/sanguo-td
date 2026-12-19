import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DIST_WEB = path.join(ROOT, 'dist');
const DIST_DESKTOP = path.join(ROOT, 'dist-desktop');
const DIST_MOBILE = path.join(ROOT, 'dist-mobile');

function assert(cond, msg) {
  if (!cond) {
    console.error(`❌ VERIFY FAILED: ${msg}`);
    process.exit(1);
  }
}

console.log('1/5 Running TypeScript typecheck & all 3 Vite build targets (web, desktop, mobile)...');
execSync('npm run build', { stdio: 'inherit', cwd: ROOT });
execSync('node scripts/build-target.mjs desktop', { stdio: 'inherit', cwd: ROOT });
execSync('node scripts/build-target.mjs mobile', { stdio: 'inherit', cwd: ROOT });

console.log('2/5 Checking required production assets (incl. v2.1 biome maps & v2.2 12 hero voices) in unified dist/...');
const HERO_IDS = [
  'liubei',
  'guanyu',
  'zhangfei',
  'zhugeliang',
  'zhouyu',
  'zhaoyun',
  'caocao',
  'guojia',
  'lubu',
  'diaochan',
  'huangzhong',
  'sunshangxiang'
];

const requiredBiomeAndTerrainAssets = [
  'assets/map/battlefield_base.jpg',
  'assets/map/mountain_valley.jpg',
  'assets/map/yangtze_river.jpg',
  'assets/map/frontier_bastion.jpg',
  'assets/terrain/water.webp',
  'assets/terrain/oilgrass.webp',
  'assets/terrain/highland.png',
  'assets/terrain/mountain.png',
  'assets/terrain/mountain_range.jpg',
  'assets/terrain/ravine_forest.jpg'
];

const requiredHeroVoiceAssets = HERO_IDS.map((id) => `assets/voices/${id}.mp3`);

function assertValidMp3(fullPath, label) {
  assert(fs.existsSync(fullPath), `Missing voice MP3: ${label}`);
  const stat = fs.statSync(fullPath);
  assert(stat.size > 5000, `Voice MP3 unexpectedly small: ${label} (${stat.size} bytes)`);
  const head = fs.readFileSync(fullPath).subarray(0, 3);
  const isId3 = head[0] === 0x49 && head[1] === 0x44 && head[2] === 0x33;
  const isMpegSync = head[0] === 0xff && (head[1] & 0xe0) === 0xe0;
  assert(isId3 || isMpegSync, `Invalid MP3 header in ${label} (${head.toString('hex')})`);
}

const requiredSharedAssets = [
  'manifest.json',
  'sw.js',
  'config.json',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-1024.png',
  'icons/icon.ico',
  ...requiredBiomeAndTerrainAssets,
  ...requiredHeroVoiceAssets,
  ...['granary', 'foundry', 'barricade', 'arrow_tower', 'barracks', 'trebuchet'].flatMap((id) => [
    `assets/buildings/${id}.png`,
    `assets/portraits/bld_${id}.png`
  ]),
  ...HERO_IDS.flatMap((id) => [`assets/heroes/${id}.png`, `assets/portraits/${id}.png`]),
  ...['ally_footman', 'ally_elite', 'ally_cavalry', 'enemy_infantry', 'enemy_archer', 'enemy_cavalry', 'enemy_ram'].map(
    (id) => `assets/units/${id}.png`
  ),
  ...['boss_huaxiong', 'boss_xiahoudun', 'boss_caoren', 'boss_caocao_ship'].map((id) => `assets/bosses/${id}.png`)
];

const requiredWebFiles = ['index.html', 'mobile.html', ...requiredSharedAssets];
for (const rel of requiredWebFiles) {
  const full = path.join(DIST_WEB, rel);
  assert(fs.existsSync(full), `Missing dist/ file: ${rel}`);
  const stat = fs.statSync(full);
  assert(stat.size > 100, `dist/ file unexpectedly tiny/empty: ${rel} (${stat.size} bytes)`);
}
for (const rel of requiredHeroVoiceAssets) {
  assertValidMp3(path.join(DIST_WEB, rel), `dist/${rel}`);
}

console.log('3/5 Checking dist/index.html (Desktop) & dist/mobile.html (Mobile) v2.1 hooks & relative paths...');
const webDesktopHtml = fs.readFileSync(path.join(DIST_WEB, 'index.html'), 'utf8');
const webMobileHtml = fs.readFileSync(path.join(DIST_WEB, 'mobile.html'), 'utf8');

const sharedV21Hooks = [
  'game-canvas',
  'modal-multiplayer',
  'modal-armory',
  'modal-pause',
  'modal-account',
  'btn-title-account',
  'voice-subtitle',
  'btn-quick-heal',
  'btn-title-audio',
  'btn-armory-forge',
  'btn-title-dev',
  'btn-title-trial',
  'btn-title-siege',
  'siege-showcase-bar',
  'btn-siege-pvc',
  'btn-siege-pvp',
  'btn-siege-def',
  'btn-siege-atk',
  'btn-siege-launch',
  'mp-var-siege',
  'mp-siege-bar',
  'btn-siege-tactic',
  'btn-siege-fortify',
  'siege-suspicion-pill',
  'stage-top-bar',
  'stage-canvas-frame',
  'boss-hud-bar',
  'bhb-name',
  'bhb-anchor',
  'bhb-fill',
  'bhb-hp',
  'bhb-statuses',
  'dev-era-badge',
  'result-loot',
  'result-mvp',
  'result-record-badge',
  'btn-early-wave',
  'btn-dev-reclaim',
  'pvp-raid-bar',
  'hud-coins',
  'hud-artisans',
  'tutorial-bar',
  'tut-dots',
  'title-diff-desc'
];

for (const [label, html] of [
  ['dist/index.html', webDesktopHtml],
  ['dist/mobile.html', webMobileHtml]
]) {
  assert(html.includes('./manifest.json'), `${label} missing relative ./manifest.json`);
  assert(!html.includes('href="/assets/'), `${label} contains non-relative /assets/ CSS link`);
  assert(!html.includes('src="/assets/'), `${label} contains non-relative /assets/ JS link`);
  for (const hook of sharedV21Hooks) {
    assert(html.includes(hook), `${label} missing required hook: ${hook}`);
  }
}

const desktopOnlyHooks = [
  'pc-sidebar',
  'dps-overlay',
  'squad-bar',
  'pc-tooltip',
  'battle-log',
  'minimap-canvas',
  'tab-raids',
  'rival-bar',
  'btn-cmd-artillery',
  'btn-cmd-reinforce',
  'btn-title-endless',
  'dev-era-banner',
  'mp-map-selector',
  'hud-artisan-hire',
  'btn-autocollect',
  'insp-tier-compare',
  'title-difficulty-bar',
  'mp-difficulty-bar',
  'trial-timer-pill',
  'raid-lane-btns',
  'raid-emote-btns',
  'siege-banner',
  'modal-achievements',
  'achievement-toast',
  'modal-credits',
  'fatal-error-overlay',
  'fps-hud',
  'dev-map-picker',
  'dev-map-pill',
  'btn-pause-reroll-map',
  'btn-result-reroll-map',
  'btn-sq-amove',
  'btn-sq-defend',
  'btn-troop-select-all',
  'btn-troop-defend-base',
  'recon-status-pill',
  'raid-fog-lock-banner',
  'troop-class-select-panel',
  'sovereign-status-row',
  'settings-now-playing',
  'modal-diplomacy',
  'btn-open-diplomacy',
  'btn-recruit-sky-kite',
  'input-lord-name-title',
  'input-lord-name-settings',
  'modal-mandate-briefing',
  'world-event-bar',
  'modal-trial-briefing',
  'deploy-hold-bar',
  'result-star-breakdown',
  'mobile.html'
];
for (const hook of desktopOnlyHooks) {
  assert(webDesktopHtml.includes(hook), `dist/index.html missing Desktop hook: ${hook}`);
}

const mobileOnlyHooks = [
  'mobile-app',
  'btn-auto-follow',
  'thumb-cluster',
  'minimap-canvas',
  'dev-era-bar',
  'title-map-strip',
  'mp-map-strip',
  'btn-hire-artisan',
  'btn-auto-collect',
  'insp-tier-box',
  'title-diff-strip',
  'mp-diff-strip',
  'next-wave-brief',
  'btn-quick-upgrade',
  'raid-emote-strip',
  'siege-bar',
  'index.html'
];
for (const hook of mobileOnlyHooks) {
  assert(webMobileHtml.includes(hook), `dist/mobile.html missing Mobile hook: ${hook}`);
}
assert(webDesktopHtml !== webMobileHtml, 'dist/index.html and dist/mobile.html must be distinct editions');

console.log('4/5 Verifying isolated dist-desktop/ (Tauri) & dist-mobile/ (Capacitor) outputs & v2.2 assets...');
const desktopIndex = path.join(DIST_DESKTOP, 'index.html');
assert(fs.existsSync(desktopIndex), 'Missing dist-desktop/index.html');
assert(!fs.existsSync(path.join(DIST_DESKTOP, 'mobile.html')), 'dist-desktop/ should not contain mobile.html');
const desktopHtml = fs.readFileSync(desktopIndex, 'utf8');
assert(!desktopHtml.includes('src="/assets/'), 'dist-desktop/index.html contains non-relative /assets/ JS link');
assert(!desktopHtml.includes('href="/assets/'), 'dist-desktop/index.html contains non-relative /assets/ CSS link');
for (const hook of [
  ...sharedV21Hooks,
  'pc-sidebar',
  'dev-era-banner',
  'mp-map-selector',
  'hud-artisan-hire',
  'btn-autocollect',
  'insp-tier-compare',
  'title-difficulty-bar',
  'trial-timer-pill',
  'raid-lane-btns',
  'raid-emote-btns',
  'siege-banner'
]) {
  assert(desktopHtml.includes(hook), `dist-desktop/index.html missing hook: ${hook}`);
}
for (const rel of requiredBiomeAndTerrainAssets) {
  const full = path.join(DIST_DESKTOP, rel);
  assert(fs.existsSync(full) && fs.statSync(full).size > 100, `dist-desktop/ missing or tiny asset: ${rel}`);
}
for (const rel of requiredHeroVoiceAssets) {
  assertValidMp3(path.join(DIST_DESKTOP, rel), `dist-desktop/${rel}`);
}

const mobileIndex = path.join(DIST_MOBILE, 'index.html');
assert(fs.existsSync(mobileIndex), 'Missing promoted dist-mobile/index.html');
assert(!fs.existsSync(path.join(DIST_MOBILE, 'mobile.html')), 'dist-mobile/mobile.html should be promoted to index.html');
const mobileHtml = fs.readFileSync(mobileIndex, 'utf8');
assert(!mobileHtml.includes('src="/assets/'), 'dist-mobile/index.html contains non-relative /assets/ JS link');
assert(!mobileHtml.includes('href="/assets/'), 'dist-mobile/index.html contains non-relative /assets/ CSS link');
assert(mobileHtml !== desktopHtml, 'dist-mobile/index.html must differ from dist-desktop/index.html');
for (const hook of [
  ...sharedV21Hooks,
  'btn-auto-follow',
  'dev-era-bar',
  'title-map-strip',
  'mp-map-strip',
  'btn-hire-artisan',
  'btn-auto-collect',
  'insp-tier-box',
  'title-diff-strip',
  'next-wave-brief',
  'btn-quick-upgrade',
  'raid-emote-strip',
  'siege-bar'
]) {
  assert(mobileHtml.includes(hook), `dist-mobile/index.html missing hook: ${hook}`);
}
for (const rel of requiredBiomeAndTerrainAssets) {
  const full = path.join(DIST_MOBILE, rel);
  assert(fs.existsSync(full) && fs.statSync(full).size > 100, `dist-mobile/ missing or tiny asset: ${rel}`);
}
for (const rel of requiredHeroVoiceAssets) {
  assertValidMp3(path.join(DIST_MOBILE, rel), `dist-mobile/${rel}`);
}
assert(fs.existsSync(path.join(DIST_MOBILE, 'manifest.json')), 'dist-mobile/ missing manifest.json');

console.log('5/5 Validating PWA manifest, runtime config.json, Capacitor config, and Tauri v2 desktop config & icons...');
const manifest = JSON.parse(fs.readFileSync(path.join(DIST_WEB, 'manifest.json'), 'utf8'));
assert(manifest.orientation === 'landscape', 'manifest orientation must be landscape');
assert(Array.isArray(manifest.icons) && manifest.icons.length >= 2, 'manifest icons incomplete');

for (const [label, dir] of [
  ['dist/config.json', DIST_WEB],
  ['dist-desktop/config.json', DIST_DESKTOP],
  ['dist-mobile/config.json', DIST_MOBILE]
]) {
  const cfgPath = path.join(dir, 'config.json');
  assert(fs.existsSync(cfgPath), `Missing runtime hot-toggle config: ${label}`);
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  assert(typeof cfg.authEnabled === 'boolean', `${label} missing boolean authEnabled`);
  assert(cfg.provider === 'fwpt-oneid', `${label} provider must be "fwpt-oneid"`);
  assert(cfg.clientId === 'sanguo-td', `${label} clientId must be "sanguo-td"`);
  assert(typeof cfg.authBaseUrl === 'string' && cfg.authBaseUrl.startsWith('https://'), `${label} invalid authBaseUrl`);
}

const swText = fs.readFileSync(path.join(DIST_WEB, 'sw.js'), 'utf8');
assert(swText.includes('/config.json'), 'dist/sw.js must bypass caching for runtime /config.json');
assert(
  swText.includes("cache: 'no-store'") && swText.includes("mode === 'navigate'"),
  'dist/sw.js must enforce strict no-store Network-First on HTML navigations to prevent stale cache traps'
);
const pkgVersion = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
assert(
  swText.includes(`sanguo-td-v${pkgVersion}`),
  `dist/sw.js CACHE_NAME must match v${pkgVersion}`
);
assert(fs.existsSync(path.join(ROOT, 'docs/FWPT_AUTH_SETUP.md')), 'Missing docs/FWPT_AUTH_SETUP.md');

const capConf = JSON.parse(fs.readFileSync(path.join(ROOT, 'capacitor.config.json'), 'utf8'));
assert(capConf.webDir === 'dist-mobile', `capacitor.config.json webDir must be "dist-mobile" (got "${capConf.webDir}")`);

const tauriDir = path.join(ROOT, 'src-tauri');
const tauriConf = JSON.parse(fs.readFileSync(path.join(tauriDir, 'tauri.conf.json'), 'utf8'));
assert(tauriConf.productName === 'SanguoTD', 'tauri.conf.json productName must be ASCII "SanguoTD"');
assert(tauriConf.build?.frontendDist === '../dist-desktop', 'tauri.conf.json frontendDist must be "../dist-desktop"');
assert(
  tauriConf.build?.beforeBuildCommand === 'npm run build:desktop',
  'tauri.conf.json beforeBuildCommand must be "npm run build:desktop"'
);
assert(Array.isArray(tauriConf.bundle?.icon) && tauriConf.bundle.icon.length >= 4, 'tauri.conf.json bundle.icon incomplete');

for (const relIcon of tauriConf.bundle.icon) {
  const iconPath = path.join(tauriDir, relIcon);
  assert(fs.existsSync(iconPath), `Missing Tauri icon: src-tauri/${relIcon}`);
  const buf = fs.readFileSync(iconPath);
  if (relIcon.endsWith('.png')) {
    assert(buf.subarray(0, 8).toString('hex') === '89504e470d0a1a0a', `Invalid PNG magic in ${relIcon}`);
  } else if (relIcon.endsWith('.ico')) {
    assert(buf.readUInt16LE(0) === 0 && buf.readUInt16LE(2) === 1 && buf.readUInt16LE(4) >= 1, `Invalid ICO header in ${relIcon}`);
  } else if (relIcon.endsWith('.icns')) {
    assert(buf.subarray(0, 4).toString('ascii') === 'icns' && buf.readUInt32BE(4) === buf.length, `Invalid ICNS header in ${relIcon}`);
  }
}

const capDefaultPath = path.join(tauriDir, 'capabilities/default.json');
assert(fs.existsSync(capDefaultPath), 'Missing src-tauri/capabilities/default.json');
const capDefault = JSON.parse(fs.readFileSync(capDefaultPath, 'utf8'));
assert(
  Array.isArray(capDefault.permissions) &&
    capDefault.permissions.includes('core:window:allow-close') &&
    capDefault.permissions.includes('core:app:allow-exit'),
  'src-tauri/capabilities/default.json missing window close / app exit permissions'
);

// v3.0.0 Steam store assets (6 official PNG dimensions) + achievements_schema.vdf + dist forbidden-term audit
const steamAchVdf = path.join(ROOT, 'steam/achievements_schema.vdf');
assert(fs.existsSync(steamAchVdf) && fs.statSync(steamAchVdf).size > 200, 'Missing steam/achievements_schema.vdf');

const requiredSteamPngs = [
  ['steam/store-assets/header_capsule_920x430.png', 920, 430],
  ['steam/store-assets/main_capsule_1232x706.png', 1232, 706],
  ['steam/store-assets/small_capsule_462x174.png', 462, 174],
  ['steam/store-assets/library_capsule_600x900.png', 600, 900],
  ['steam/store-assets/library_hero_3840x1240.png', 3840, 1240],
  ['steam/store-assets/library_logo_1280x720.png', 1280, 720]
];
for (const [relPng, expW, expH] of requiredSteamPngs) {
  const fullPng = path.join(ROOT, relPng);
  assert(fs.existsSync(fullPng), `Missing Steam store asset: ${relPng}`);
  const buf = fs.readFileSync(fullPng);
  assert(buf.length >= 24 && buf.subarray(0, 8).toString('hex') === '89504e470d0a1a0a', `Invalid PNG magic in ${relPng}`);
  const w = buf.readUInt32BE(16);
  const h = buf.readUInt32BE(20);
  assert(w === expW && h === expH, `Steam asset ${relPng} dimensions ${w}x${h} !== expected ${expW}x${expH}`);
}

const forbiddenRe = new RegExp('\\u7ea2\\u8b66|\\u7ea2\\u8272\\u8b66\\u6212|red[\\s_-]?alert|\\u96f7\\u8fbe', 'gi');
function scanDistTextFiles(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      scanDistTextFiles(p);
    } else if (/\.(html|js|css|json)$/i.test(ent.name)) {
      const txt = fs.readFileSync(p, 'utf8');
      const m = txt.match(forbiddenRe);
      assert(!m, `Forbidden legacy term found in ${path.relative(ROOT, p)}: ${m ? m[0] : ''}`);
    }
  }
}
scanDistTextFiles(DIST_WEB);

console.log(
  `✅ ALL CHECKS PASSED (${requiredWebFiles.length} dist/ files incl. config.json & 12 hero voices + dist-desktop/ + dist-mobile/ + 6 Steam store PNGs & VDF + zero forbidden terms + Tauri v2 & Capacitor configs verified)!`
);
