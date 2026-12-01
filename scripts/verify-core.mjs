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

console.log('2/5 Checking required production assets & PWA files in unified dist/...');
const requiredSharedAssets = [
  'manifest.json',
  'sw.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-1024.png',
  'icons/icon.ico',
  'assets/map/battlefield_base.jpg',
  'assets/terrain/water.webp',
  'assets/terrain/oilgrass.webp',
  'assets/terrain/highland.png',
  ...['granary', 'foundry', 'barricade', 'arrow_tower', 'barracks', 'trebuchet'].flatMap((id) => [
    `assets/buildings/${id}.png`,
    `assets/portraits/bld_${id}.png`
  ]),
  ...[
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
  ].flatMap((id) => [`assets/heroes/${id}.png`, `assets/portraits/${id}.png`]),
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

console.log('3/5 Checking dist/index.html (Desktop) & dist/mobile.html (Mobile) hooks & relative paths...');
const webDesktopHtml = fs.readFileSync(path.join(DIST_WEB, 'index.html'), 'utf8');
const webMobileHtml = fs.readFileSync(path.join(DIST_WEB, 'mobile.html'), 'utf8');

for (const [label, html] of [
  ['dist/index.html', webDesktopHtml],
  ['dist/mobile.html', webMobileHtml]
]) {
  assert(html.includes('./manifest.json'), `${label} missing relative ./manifest.json`);
  assert(!html.includes('href="/assets/'), `${label} contains non-relative /assets/ CSS link`);
  assert(!html.includes('src="/assets/'), `${label} contains non-relative /assets/ JS link`);
  assert(html.includes('game-canvas'), `${label} missing game-canvas`);
  assert(html.includes('modal-multiplayer'), `${label} missing multiplayer lobby modal`);
}

assert(webDesktopHtml.includes('pc-sidebar'), 'dist/index.html missing PC Red-Alert #pc-sidebar');
assert(webDesktopHtml.includes('dps-overlay'), 'dist/index.html missing PC #dps-overlay');
assert(webDesktopHtml.includes('squad-bar'), 'dist/index.html missing PC #squad-bar');
assert(webDesktopHtml.includes('pc-tooltip'), 'dist/index.html missing PC #pc-tooltip');
assert(webDesktopHtml.includes('battle-log'), 'dist/index.html missing PC #battle-log');
assert(webDesktopHtml.includes('minimap-canvas'), 'dist/index.html missing radar minimap-canvas');
assert(webDesktopHtml.includes('tab-raids'), 'dist/index.html missing PvP send-raid dock tab');
assert(webDesktopHtml.includes('rival-bar'), 'dist/index.html missing PvP rival status bar');
assert(webDesktopHtml.includes('btn-cmd-artillery'), 'dist/index.html missing Commander Artillery skill button');
assert(webDesktopHtml.includes('btn-cmd-reinforce'), 'dist/index.html missing Commander Reinforce skill button');
assert(webDesktopHtml.includes('btn-early-wave'), 'dist/index.html missing Early Wave Call button');
assert(webDesktopHtml.includes('btn-title-endless'), 'dist/index.html missing Endless Survival entry button');
assert(webDesktopHtml.includes('mobile.html'), 'dist/index.html missing edition switch link to mobile.html');

assert(webMobileHtml.includes('mobile-app'), 'dist/mobile.html missing .mobile-app shell');
assert(webMobileHtml.includes('btn-auto-follow'), 'dist/mobile.html missing Mobile #btn-auto-follow toggle');
assert(webMobileHtml.includes('thumb-cluster'), 'dist/mobile.html missing Mobile #thumb-cluster');
assert(webMobileHtml.includes('minimap-canvas'), 'dist/mobile.html missing Mobile mini-radar canvas');
assert(webMobileHtml.includes('index.html'), 'dist/mobile.html missing edition switch link to index.html');
assert(webDesktopHtml !== webMobileHtml, 'dist/index.html and dist/mobile.html must be distinct editions');

console.log('4/5 Verifying isolated dist-desktop/ (Tauri) & dist-mobile/ (Capacitor) outputs...');
const desktopIndex = path.join(DIST_DESKTOP, 'index.html');
assert(fs.existsSync(desktopIndex), 'Missing dist-desktop/index.html');
assert(!fs.existsSync(path.join(DIST_DESKTOP, 'mobile.html')), 'dist-desktop/ should not contain mobile.html');
const desktopHtml = fs.readFileSync(desktopIndex, 'utf8');
assert(desktopHtml.includes('game-canvas'), 'dist-desktop/index.html missing game-canvas');
assert(desktopHtml.includes('pc-sidebar'), 'dist-desktop/index.html missing PC #pc-sidebar');
assert(!desktopHtml.includes('src="/assets/'), 'dist-desktop/index.html contains non-relative /assets/ JS link');
assert(!desktopHtml.includes('href="/assets/'), 'dist-desktop/index.html contains non-relative /assets/ CSS link');
assert(
  fs.existsSync(path.join(DIST_DESKTOP, 'assets/map/battlefield_base.jpg')),
  'dist-desktop/ missing battlefield_base.jpg'
);

const mobileIndex = path.join(DIST_MOBILE, 'index.html');
assert(fs.existsSync(mobileIndex), 'Missing promoted dist-mobile/index.html');
assert(!fs.existsSync(path.join(DIST_MOBILE, 'mobile.html')), 'dist-mobile/mobile.html should be promoted to index.html');
const mobileHtml = fs.readFileSync(mobileIndex, 'utf8');
assert(mobileHtml.includes('game-canvas'), 'dist-mobile/index.html missing game-canvas');
assert(mobileHtml.includes('btn-auto-follow'), 'dist-mobile/index.html missing Mobile #btn-auto-follow');
assert(!mobileHtml.includes('src="/assets/'), 'dist-mobile/index.html contains non-relative /assets/ JS link');
assert(!mobileHtml.includes('href="/assets/'), 'dist-mobile/index.html contains non-relative /assets/ CSS link');
assert(mobileHtml !== desktopHtml, 'dist-mobile/index.html must differ from dist-desktop/index.html');
assert(
  fs.existsSync(path.join(DIST_MOBILE, 'assets/map/battlefield_base.jpg')),
  'dist-mobile/ missing battlefield_base.jpg'
);
assert(fs.existsSync(path.join(DIST_MOBILE, 'manifest.json')), 'dist-mobile/ missing manifest.json');

console.log('5/5 Validating PWA manifest, Capacitor config, and Tauri v2 desktop config & icons...');
const manifest = JSON.parse(fs.readFileSync(path.join(DIST_WEB, 'manifest.json'), 'utf8'));
assert(manifest.orientation === 'landscape', 'manifest orientation must be landscape');
assert(Array.isArray(manifest.icons) && manifest.icons.length >= 2, 'manifest icons incomplete');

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

console.log(
  `✅ ALL CHECKS PASSED (${requiredWebFiles.length} dist/ files + dist-desktop/ + dist-mobile/ + Tauri v2 & Capacitor configs verified)!`
);
