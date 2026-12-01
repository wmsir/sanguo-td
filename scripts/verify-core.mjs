import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');

function assert(cond, msg) {
  if (!cond) {
    console.error(`❌ VERIFY FAILED: ${msg}`);
    process.exit(1);
  }
}

console.log('1/3 Running TypeScript typecheck & Vite production build...');
execSync('npm run build', { stdio: 'inherit', cwd: ROOT });

console.log('2/3 Checking required production assets & PWA files in dist/...');
const requiredFiles = [
  'index.html',
  'manifest.json',
  'sw.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-1024.png',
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

for (const rel of requiredFiles) {
  const full = path.join(DIST, rel);
  assert(fs.existsSync(full), `Missing dist file: ${rel}`);
  const stat = fs.statSync(full);
  assert(stat.size > 100, `Dist file unexpectedly tiny/empty: ${rel} (${stat.size} bytes)`);
}

console.log('3/3 Checking dist/index.html relative asset paths, v1.2 HUD hooks & manifest JSON...');
const html = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
assert(html.includes('./manifest.json'), 'index.html missing relative ./manifest.json');
assert(!html.includes('href="/assets/'), 'index.html contains non-relative /assets/ CSS link');
assert(!html.includes('src="/assets/'), 'index.html contains non-relative /assets/ JS link');
assert(html.includes('minimap-canvas'), 'index.html missing top radar minimap-canvas');
assert(html.includes('modal-multiplayer'), 'index.html missing multiplayer lobby modal');
assert(html.includes('tab-raids'), 'index.html missing PvP send-raid dock tab');
assert(html.includes('rival-bar'), 'index.html missing PvP rival status bar');
assert(html.includes('btn-cmd-artillery'), 'index.html missing Commander Artillery skill button');
assert(html.includes('btn-cmd-reinforce'), 'index.html missing Commander Reinforce skill button');
assert(html.includes('btn-early-wave'), 'index.html missing Early Wave Call button');
assert(html.includes('streak-badge'), 'index.html missing Reaction Streak badge');
assert(html.includes('btn-title-endless'), 'index.html missing Endless Survival entry button');

const manifest = JSON.parse(fs.readFileSync(path.join(DIST, 'manifest.json'), 'utf8'));
assert(manifest.orientation === 'landscape', 'manifest orientation must be landscape');
assert(Array.isArray(manifest.icons) && manifest.icons.length >= 2, 'manifest icons incomplete');

console.log(`✅ ALL CHECKS PASSED (${requiredFiles.length} production files verified)!`);
