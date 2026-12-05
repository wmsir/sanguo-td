#!/usr/bin/env node
/**
 * Sanguo Frontline TD v3.3.0 — Studio Automated Regression Test Suite
 *
 * Zero external dependencies beyond Node built-ins + Vite's installed esbuild.
 * Runs headless verification of Save v1->v2 migration, 24 Steam achievements & VDF parity,
 * bilingual i18n, all 5 game modes (incl. 4 Historical Sieges x 2 roles), Development Mode
 * espionage/formations/quick-commands/barracks toggle, land/water ship physics invariants,
 * accessibility guards, Steam Store PNG dimensions, zero forbidden legacy terms,
 * procedural 2D non-rectangular 10x16..18 historical war maps, random unknown spawn quadrants,
 * unified Hero+Soldier RTS army controls, and symmetric Human & AI fog-of-war scout discovery.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const require = createRequire(import.meta.url);

// Encoded forbidden legacy patterns (keeps this test file itself strictly clean)
const FORBIDDEN_PATTERNS = [
  { label: 'legacy-cn-1', regex: /\u7ea2\u8b66/ },
  { label: 'legacy-en-1', regex: new RegExp(['R', 'ed\\s*', 'Al', 'ert'].join(''), 'i') },
  { label: 'legacy-cn-2', regex: /\u96f7\u8fbe/ },
  { label: 'legacy-emoji-1', regex: /\u{1F6F0}/u }
];

const EXPECTED_STEAM_PNGS = [
  { file: 'steam/store-assets/header_capsule_920x430.png', width: 920, height: 430 },
  { file: 'steam/store-assets/main_capsule_1232x706.png', width: 1232, height: 706 },
  { file: 'steam/store-assets/small_capsule_462x174.png', width: 462, height: 174 },
  { file: 'steam/store-assets/library_capsule_600x900.png', width: 600, height: 900 },
  { file: 'steam/store-assets/library_hero_3840x1240.png', width: 3840, height: 1240 },
  { file: 'steam/store-assets/library_logo_1280x720.png', width: 1280, height: 720 }
];

// Deterministic v1 legacy save seeded into localStorage BEFORE engine bundle imports storage.ts
const LEGACY_V1_SAVE = {
  version: 1,
  tutorialDone: true,
  difficulty: 'hard',
  autoCollect: false,
  lastCampaignId: 'chibi',
  bestEndlessWave: 12,
  bestTrialTimeSec: 138,
  records: {
    hulao: { stars: 3, bestTimeSec: 92, bestReactions: 9, clears: 2 },
    bowang: { stars: 3, bestTimeSec: 112, bestReactions: 13, clears: 1 },
    changban: { stars: 3, bestTimeSec: 124, bestReactions: 15, clears: 1 },
    chibi: { stars: 3, bestTimeSec: 148, bestReactions: 17, clears: 1 }
  },
  totals: { wins: 6, kills: 640, reactions: 118, combos: 12 },
  audio: { sfxMuted: true, bgmMuted: false, volume: 0.65 },
  treasury: { coins: 980, refinedIron: 88 },
  ownedGear: [
    'qinglong_dao',
    'fangtian_ji',
    'qixing_blade',
    'bazhen_fan',
    'liangyin_armor',
    'rende_robe',
    'phoenix_armor',
    'biyue_dress'
  ],
  equippedGear: {
    guanyu: { weapon: 'qinglong_dao' }
  },
  devWins: 2,
  trialBestScore: 4250,
  siegeRecords: {
    hefei_215: { defenderBestStars: 3, attackerBestStars: 2, defenderClears: 1, attackerClears: 1 },
    xicheng_228: { defenderBestStars: 3, attackerBestStars: 0, defenderClears: 1, attackerClears: 0 }
  }
};

function installHeadlessDom() {
  const storageMap = new Map();
  storageMap.set('sanguo_frontline_td_save_v1', JSON.stringify(LEGACY_V1_SAVE));

  const dispatchedEvents = [];
  const noop = () => {};

  const localStorageMock = {
    getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => storageMap.set(String(k), String(v)),
    removeItem: (k) => storageMap.delete(String(k)),
    clear: () => storageMap.clear(),
    get length() {
      return storageMap.size;
    },
    key: (i) => Array.from(storageMap.keys())[i] ?? null
  };

  class MockAudio {
    constructor(src = '') {
      this.src = src;
      this.volume = 1;
      this.currentTime = 0;
      this.paused = true;
      this.muted = false;
      this.preload = 'auto';
    }
    play() {
      this.paused = false;
      return Promise.resolve();
    }
    pause() {
      this.paused = true;
    }
    addEventListener() {}
    removeEventListener() {}
  }

  class MockCustomEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.detail = init.detail;
    }
  }

  const docEl = {
    lang: 'zh-CN',
    dataset: {},
    style: {},
    classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
    requestFullscreen: async () => {}
  };

  const docMock = {
    documentElement: docEl,
    fullscreenElement: null,
    exitFullscreen: async () => {},
    querySelectorAll: () => [],
    querySelector: () => null,
    getElementById: () => null,
    createTextNode: (v) => ({ nodeType: 3, nodeValue: v }),
    createElement: () => ({
      style: {},
      classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
      getContext: () => null,
      addEventListener: noop,
      removeEventListener: noop,
      setAttribute: noop
    }),
    addEventListener: noop,
    removeEventListener: noop
  };

  const winMock = {
    localStorage: localStorageMock,
    document: docMock,
    location: { href: 'http://localhost/', pathname: '/', search: '', hash: '' },
    navigator: { userAgent: 'SanguoTD-Headless-Test/3.0.0', language: 'zh-CN' },
    devicePixelRatio: 1,
    innerWidth: 1440,
    innerHeight: 820,
    Audio: MockAudio,
    CustomEvent: MockCustomEvent,
    addEventListener: noop,
    removeEventListener: noop,
    dispatchEvent: (ev) => {
      dispatchedEvents.push(ev);
      return true;
    },
    requestAnimationFrame: (cb) => setTimeout(() => cb(Date.now()), 16),
    cancelAnimationFrame: (id) => clearTimeout(id),
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval
  };

  globalThis.window = winMock;
  globalThis.document = docMock;
  globalThis.localStorage = localStorageMock;
  globalThis.Audio = MockAudio;
  globalThis.CustomEvent = MockCustomEvent;
  if (typeof globalThis.navigator === 'undefined') {
    globalThis.navigator = winMock.navigator;
  }

  return { storageMap, dispatchedEvents };
}

function buildEngineBundle() {
  const esbuild = require('esbuild');
  const tmpFile = path.join(
    os.tmpdir(),
    `sanguo-td-regression-${process.pid}-${Date.now()}.mjs`
  );

  const entrySource = `
    export * from './src/data/achievements.ts';
    export * from './src/data/campaigns.ts';
    export * from './src/data/devMapGenerator.ts';
    export * from './src/data/siegeScenarios.ts';
    export * from './src/engine/storage.ts';
    export * from './src/i18n/index.ts';
    export * from './src/platform/steamBridge.ts';
    export { GameEngine, FORMATION_PRESETS } from './src/engine/game.ts';
  `;

  esbuild.buildSync({
    stdin: {
      contents: entrySource,
      resolveDir: ROOT,
      loader: 'ts'
    },
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    mainFields: ['module', 'main'],
    target: 'es2022',
    outfile: tmpFile,
    logLevel: 'silent'
  });

  return tmpFile;
}

function readPngDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  assert.ok(buf.length >= 24, `PNG too small: ${filePath}`);
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < sig.length; i++) {
    assert.equal(buf[i], sig[i], `Invalid PNG signature in ${filePath}`);
  }
  const chunkType = buf.subarray(12, 16).toString('ascii');
  assert.equal(chunkType, 'IHDR', `Missing IHDR chunk in ${filePath}`);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    bytes: buf.length
  };
}

function assertFiniteEntityList(list, label) {
  for (const item of list) {
    if (typeof item.x === 'number') {
      assert.ok(Number.isFinite(item.x), `${label} has non-finite x: ${item.x}`);
    }
    if (typeof item.y === 'number') {
      assert.ok(Number.isFinite(item.y), `${label} has non-finite y: ${item.y}`);
    }
    if (typeof item.hp === 'number') {
      assert.ok(Number.isFinite(item.hp), `${label} has non-finite hp: ${item.hp}`);
    }
  }
}

function stepAndAssertHealthy(engine, label, frames = 30, dt = 0.05) {
  engine.systemPaused = false;
  engine.paused = false;
  const startElapsed = engine.elapsedTotal ?? 0;
  for (let i = 0; i < frames; i++) {
    engine.update(dt);
  }
  assert.ok(
    engine.elapsedTotal > startElapsed,
    `${label}: simulation did not advance (elapsedTotal stayed ${engine.elapsedTotal})`
  );
  assert.ok(Number.isFinite(engine.grain), `${label}: non-finite grain`);
  assert.ok(Number.isFinite(engine.iron), `${label}: non-finite iron`);
  assert.ok(Number.isFinite(engine.ownHp), `${label}: non-finite ownHp`);
  assert.ok(Number.isFinite(engine.enemyFortressHp), `${label}: non-finite enemyFortressHp`);
  assertFiniteEntityList(engine.heroes, `${label}.heroes`);
  assertFiniteEntityList(engine.enemies, `${label}.enemies`);
  assertFiniteEntityList(engine.allies, `${label}.allies`);
  assertFiniteEntityList(engine.buildings, `${label}.buildings`);
  assertFiniteEntityList(engine.projectiles, `${label}.projectiles`);
  assertFiniteEntityList(engine.spies, `${label}.spies`);
  assertFiniteEntityList(engine.guardHounds, `${label}.guardHounds`);
}

function collectTextFiles(dirPath, out = []) {
  if (!fs.existsSync(dirPath)) return out;
  const textExts = new Set([
    '.ts',
    '.tsx',
    '.js',
    '.mjs',
    '.cjs',
    '.json',
    '.html',
    '.css',
    '.md',
    '.vdf',
    '.txt',
    '.example',
    '.yml',
    '.yaml',
    '.rs',
    '.toml'
  ]);
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'target') {
      continue;
    }
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      collectTextFiles(full, out);
    } else if (textExts.has(path.extname(entry.name).toLowerCase())) {
      out.push(full);
    }
  }
  return out;
}

async function main() {
  const suiteStart = Date.now();
  const { dispatchedEvents } = installHeadlessDom();
  const tmpBundle = buildEngineBundle();

  const results = [];
  let failed = 0;

  async function runCheck(name, fn) {
    const t0 = Date.now();
    try {
      const detail = await fn();
      const ms = Date.now() - t0;
      results.push({ name, ok: true, ms, detail: detail ?? '' });
      console.log(`  [PASS] ${name}${detail ? ` — ${detail}` : ''} (${ms}ms)`);
    } catch (err) {
      failed++;
      const ms = Date.now() - t0;
      results.push({ name, ok: false, ms, error: err });
      console.error(`  [FAIL] ${name} (${ms}ms)`);
      console.error(`         ${err instanceof Error ? err.stack || err.message : String(err)}`);
    }
  }

  console.log('\n=== Sanguo Frontline TD v3.3.0 — Studio Automated Regression Suite ===\n');

  try {
    const mod = await import(pathToFileURL(tmpBundle).href);

    // ------------------------------------------------------------------
    // 1. Save v1 -> v2 Migration & Integrity
    // ------------------------------------------------------------------
    await runCheck('1. Save v1 -> v2 Migration & Integrity', () => {
      const d = mod.saveStore.data;
      assert.equal(d.version, 2, 'Expected auto-migrated SaveData.version === 2');
      assert.equal(d.tutorialDone, true);
      assert.equal(d.difficulty, 'hard');
      assert.equal(d.treasury.coins, 980);
      assert.equal(d.treasury.refinedIron, 88);
      assert.equal(d.records.hulao?.stars, 3);
      assert.equal(d.records.chibi?.stars, 3);
      assert.equal(d.ownedGear.length, 8);
      assert.equal(d.equippedGear.guanyu?.weapon, 'qinglong_dao');
      assert.equal(d.siegeRecords.hefei_215?.defenderBestStars, 3);
      assert.equal(d.siegeRecords.xicheng_228?.defenderClears, 1);

      // 4-channel audio migration preserved legacy values + hydrated new channels
      assert.equal(d.audio.sfxMuted, true);
      assert.equal(d.audio.bgmMuted, false);
      assert.equal(d.audio.volume, 0.65);
      assert.equal(d.audio.voiceMuted, false);
      assert.equal(d.audio.bgmVolume, 0.72);
      assert.equal(d.audio.sfxVolume, 0.85);
      assert.equal(d.audio.voiceVolume, 0.95);

      // Display & Career defaults hydrated
      assert.equal(d.display.language, 'zh-CN');
      assert.equal(d.display.quality, 'high');
      assert.equal(d.display.screenShake, true);
      assert.equal(d.display.damageNumbers, true);
      assert.equal(typeof d.career.totalPlaySec, 'number');
      assert.equal(typeof d.achievements, 'object');

      // SGTD1 backup code roundtrip
      const backupCode = mod.saveStore.exportBackupCode();
      assert.ok(backupCode.startsWith('SGTD1:'), 'Expected SGTD1: backup prefix');
      const jsonExport = mod.exportSaveJsonFileContent();

      // Tampered checksum rejection
      const tampered = jsonExport.replace('"coins": 980', '"coins": 981');
      assert.notEqual(tampered, jsonExport, 'Tamper test setup should modify payload');
      const tamperRes = mod.importSaveJsonFileContent(tampered);
      assert.equal(tamperRes.ok, false, 'Tampered JSON checksum must be rejected');

      // Reset & restore via SGTD1 backup code
      mod.resetActiveProfileSave();
      assert.equal(mod.saveStore.data.treasury.coins, 200);
      const codeRestore = mod.saveStore.importBackupCode(backupCode);
      assert.equal(codeRestore.ok, true);
      assert.equal(mod.saveStore.data.treasury.coins, 980);

      // Reset & restore via checksummed .json export
      mod.resetActiveProfileSave();
      const jsonRestore = mod.importSaveJsonFileContent(jsonExport);
      assert.equal(jsonRestore.ok, true);
      assert.equal(jsonRestore.importedStars, 20);
      assert.equal(mod.saveStore.data.ownedGear.length, 8);

      // Direct raw v1 JSON import also migrates losslessly
      mod.resetActiveProfileSave();
      const rawV1Res = mod.importSaveJsonFileContent(JSON.stringify(LEGACY_V1_SAVE));
      assert.equal(rawV1Res.ok, true);
      assert.equal(mod.saveStore.data.version, 2);
      assert.equal(mod.saveStore.data.treasury.coins, 980);

      return 'v1->v2 lossless + SGTD1 + JSON checksum & tamper guard verified';
    });

    // ------------------------------------------------------------------
    // 2. 24 Steam Achievements & VDF Parity
    // ------------------------------------------------------------------
    await runCheck('2. 24 Steam Achievements & VDF Parity', () => {
      assert.equal(mod.ACHIEVEMENT_DEFS.length, 24, 'Expected exactly 24 achievements');
      const idSet = new Set();
      const apiSet = new Set();
      const vdfContent = fs.readFileSync(
        path.join(ROOT, 'steam/achievements_schema.vdf'),
        'utf8'
      );

      for (const def of mod.ACHIEVEMENT_DEFS) {
        assert.ok(!idSet.has(def.id), `Duplicate achievement ID: ${def.id}`);
        assert.ok(!apiSet.has(def.steamApiName), `Duplicate steamApiName: ${def.steamApiName}`);
        assert.match(def.steamApiName, /^ACH_[A-Z0-9_]+$/);
        assert.ok(
          vdfContent.includes(`"${def.steamApiName}"`),
          `Missing ${def.steamApiName} in steam/achievements_schema.vdf`
        );
        idSet.add(def.id);
        apiSet.add(def.steamApiName);
      }

      // Idempotency test
      mod.resetActiveProfileSave();
      const first = mod.unlockAchievement('first_victory');
      assert.ok(first && first.steamApiName === 'ACH_FIRST_VICTORY');
      const repeat = mod.unlockAchievement('first_victory');
      assert.equal(repeat, null, 'unlockAchievement must return null on duplicate unlock');
      assert.ok(
        dispatchedEvents.some((e) => e.detail?.steamApiName === 'ACH_FIRST_VICTORY'),
        'Expected steamBridge achievement DOM event'
      );

      // Save-derived evaluation test (import legacy v1 progress -> unlocks cumulative achievements)
      mod.importSaveJsonFileContent(JSON.stringify(LEGACY_V1_SAVE));
      const progAfterImport = mod.getAchievementProgress();
      for (const expectedId of [
        'first_victory',
        'hulao_clear',
        'chibi_clear',
        'three_stars_all',
        'elemental_spark',
        'elemental_master',
        'combo_debut',
        'combo_virtuoso',
        'slayer_500',
        'dev_first_win',
        'siege_hefei',
        'siege_empty_fort',
        'endless_wave_10',
        'trial_clear',
        'trial_speedrun',
        'armory_collector'
      ]) {
        assert.ok(
          progAfterImport.unlockedIds.includes(expectedId),
          `Expected evaluated achievement ${expectedId} to be unlocked`
        );
      }

      // Career stat driven achievements
      const careerUnlocked = mod.recordCareerStat({
        flawlessWins: 1,
        formationsUsed: 1,
        verifiedIntels: 1,
        spiesCaptured: 1,
        rallyBannersPlaced: 1,
        hardWins: 1
      });
      assert.equal(careerUnlocked.length, 6, 'Expected 6 career-stat achievements unlocked');
      const finalProg = mod.getAchievementProgress();
      assert.equal(finalProg.totalCount, 24);
      assert.equal(finalProg.totalPoints, mod.TOTAL_ACHIEVEMENT_POINTS);
      assert.ok(finalProg.unlockedCount >= 22);

      return `24/24 VDF parity, ${mod.TOTAL_ACHIEVEMENT_POINTS} pts, idempotency & triggers verified`;
    });

    // ------------------------------------------------------------------
    // 3. Bilingual i18n Parity
    // ------------------------------------------------------------------
    await runCheck('3. Bilingual i18n Parity (zh-CN / en-US)', () => {
      const zh = mod.I18N_DICTIONARY['zh-CN'];
      const en = mod.I18N_DICTIONARY['en-US'];
      const zhKeys = Object.keys(zh);
      const enKeys = Object.keys(en);
      assert.ok(zhKeys.length >= 80, `Expected rich dictionary, got ${zhKeys.length} keys`);
      assert.equal(zhKeys.length, enKeys.length, 'zh-CN and en-US key counts differ');

      for (const k of zhKeys) {
        assert.ok(typeof zh[k] === 'string' && zh[k].trim().length > 0, `Empty zh-CN key: ${k}`);
        assert.ok(typeof en[k] === 'string' && en[k].trim().length > 0, `Missing/empty en-US key: ${k}`);
        for (const fp of FORBIDDEN_PATTERNS) {
          assert.ok(!fp.regex.test(zh[k]), `Forbidden term (${fp.label}) in zh-CN[${k}]`);
          assert.ok(!fp.regex.test(en[k]), `Forbidden term (${fp.label}) in en-US[${k}]`);
        }
      }

      mod.setLocale('en-US');
      assert.equal(mod.getLocale(), 'en-US');
      assert.equal(mod.t('app.title'), 'Sanguo Frontline TD');
      assert.equal(
        mod.t('ach.progress', { unlocked: 12, total: 24, pct: 50 }),
        'Unlocked 12 / 24 (50%)'
      );

      mod.setLocale('zh-CN');
      assert.equal(mod.getLocale(), 'zh-CN');
      assert.ok(mod.t('app.title').includes('烽火三国'));
      assert.ok(mod.t('ach.progress', { unlocked: 12, total: 24, pct: 50 }).includes('12 / 24'));

      return `${zhKeys.length} bilingual keys parity + interpolation + clean hygiene verified`;
    });

    // ------------------------------------------------------------------
    // 4. All 5 Game Modes Headless Engine Simulation
    // ------------------------------------------------------------------
    const engine = new mod.GameEngine('hulao');

    await runCheck('4. All 5 Game Modes Headless Simulation (incl. 4 Sieges x 2 Roles)', () => {
      // 4a. Defense (Hulao)
      const hulaoCamp = mod.CAMPAIGNS.find((c) => c.id === 'hulao');
      assert.ok(hulaoCamp, 'Missing hulao campaign');
      engine.startCampaign(hulaoCamp, false);
      assert.equal(engine.gameMode, 'defense');
      stepAndAssertHealthy(engine, 'defense:hulao', 30, 0.05);

      // 4b. Development (True 2D 10x16..18 Non-Rectangular Continent RTS)
      engine.startDevelopmentMode('ai', 'normal', { mapTheme: 'frontier_bastion' });
      assert.equal(engine.gameMode, 'development');
      assert.equal(engine.isRts2DMap(), true);
      assert.equal(engine.gridRows, 10, `Expected 2D RTS gridRows === 10, got ${engine.gridRows}`);
      assert.ok(
        engine.gridCols >= 16 && engine.gridCols <= 18,
        `Expected 2D RTS gridCols in 16..18, got ${engine.gridCols}`
      );
      assert.equal(engine.worldHeight, 1060, `Expected 2D RTS worldHeight === 1060, got ${engine.worldHeight}`);
      assert.equal(engine.isDualBaseMode(), true);
      stepAndAssertHealthy(engine, 'development:rts2d', 30, 0.05);

      // 4c. 1v1 PvP vs AI
      engine.startPvpMatch('pvp_ai', { difficulty: 'normal', mapTheme: 'loess_pass' });
      assert.equal(engine.gameMode, 'pvp');
      stepAndAssertHealthy(engine, 'pvp:ai', 30, 0.05);

      // 4d. Trial Mode
      engine.startTrialMode('frontier_bastion');
      assert.equal(engine.gameMode, 'trial');
      stepAndAssertHealthy(engine, 'trial', 30, 0.05);

      // 4e. Historical Siege — all 4 scenarios x both roles (8 runs)
      const scenarios = ['hefei_215', 'chencang_228', 'fancheng_219', 'xicheng_228'];
      const roles = ['defender', 'attacker'];
      for (const scId of scenarios) {
        for (const role of roles) {
          engine.startSiegeMode(scId, { rival: 'ai', role, difficulty: 'normal' });
          assert.equal(engine.gameMode, 'siege');
          assert.equal(engine.siegeScenarioId, scId);
          assert.equal(engine.siegeRole, role);
          stepAndAssertHealthy(engine, `siege:${scId}:${role}`, 30, 0.05);
        }
      }

      return '12 headless simulations (Defense, Dev 2D 10x16-18, PvP, Trial, 4x2 Sieges) x 30 frames clean';
    });

    // ------------------------------------------------------------------
    // 5. Development Mode Espionage, Formations, Quick Commands & Barracks Toggle
    // ------------------------------------------------------------------
    await runCheck('5. Dev Mode Espionage, Formations, Quick Commands & Barracks Toggle', () => {
      engine.startDevelopmentMode('ai', 'normal', { mapTheme: 'frontier_bastion' });
      engine.systemPaused = false;
      engine.paused = false;
      engine.grain = 3000;
      engine.iron = 1500;
      engine.techLevel = 1;

      // True 2D 10x16..18 continent war fog active: own citadel visible (2), enemy citadel hidden (0)
      assert.equal(engine.isRts2DMap(), true);
      assert.equal(engine.gridRows, 10);
      assert.ok(
        engine.gridCols >= 16 && engine.gridCols <= 18,
        `Expected 2D RTS gridCols in 16..18, got ${engine.gridCols}`
      );
      assert.equal(engine.worldHeight, 1060);
      assert.equal(engine.isFogActive(), true);
      assert.equal(engine.enemyBaseDiscovered, false, 'Enemy base must start undiscovered in 2D RTS');
      assert.equal(
        engine.getFogAtCell(engine.playerCitadelPos.row, engine.playerCitadelPos.col),
        2,
        'Own citadel must be live-visible'
      );
      assert.equal(
        engine.getFogAtCell(engine.enemyCitadelPos.row, engine.enemyCitadelPos.col),
        0,
        'Hidden enemy citadel must start under unexplored fog (0)'
      );
      // Verify dynamic RTS build zone: open near playerCitadelPos, rejected at enemyCitadelPos
      assert.equal(
        engine.isInPlayerBuildZone(engine.enemyCitadelPos.row, engine.enemyCitadelPos.col),
        false,
        'isInPlayerBuildZone must reject enemy citadel anchor'
      );

      // Seeded enemy guard hounds & rival decoys
      assert.ok(
        engine.guardHounds.some((h) => h.faction === 'enemy'),
        'Expected enemy guard hounds seeded in Development Mode'
      );
      assert.ok(
        engine.rivalDecoys.length >= 1,
        'Expected rival decoy fortifications seeded in Development Mode'
      );

      // Dual scouts: scout_cavalry & scout_infantry
      assert.equal(engine.deployScout('scout_cavalry', 1), true, 'deployScout(scout_cavalry) failed');
      assert.equal(engine.deployScout('scout_infantry', 3), true, 'deployScout(scout_infantry) failed');
      const cavScout = engine.spies.find((s) => s.kind === 'scout_cavalry');
      const infScout = engine.spies.find((s) => s.kind === 'scout_infantry');
      assert.ok(cavScout && infScout, 'Both scout_cavalry and scout_infantry must exist');
      assert.ok(cavScout.speed > infScout.speed, 'Cavalry scout should move faster than stealth spy');

      // Player guard hound deployment
      assert.equal(engine.deployPlayerHound(2), true, 'deployPlayerHound failed');
      assert.ok(
        engine.guardHounds.some((h) => h.faction === 'player'),
        'Expected player guard hound on field'
      );

      // All 4 ancient formations
      const formationIds = ['yulin_guard', 'fengshi_charge', 'heyi_flank', 'juzhong_rally'];
      for (const fid of formationIds) {
        engine.applyFormationPreset(fid);
        assert.equal(engine.activeFormation, fid);
      }

      // Custom hotkey conflict-free auto-swap
      const origCavKey = engine.troopConfigs.cavalry.hotkey;
      const origInfKey = engine.troopConfigs.infantry.hotkey;
      assert.notEqual(origCavKey, origInfKey);
      engine.updateTroopClassConfig('cavalry', { hotkey: origInfKey });
      assert.equal(engine.troopConfigs.cavalry.hotkey, origInfKey);
      assert.equal(engine.troopConfigs.infantry.hotkey, origCavKey);

      // Rally war banner placement (pick a guaranteed playable mid-field cell on the generated map)
      const rallyTarget =
        engine.activeDevMap?.outpostCells?.[0] ?? { row: 2, col: Math.floor(engine.gridCols / 2) };
      engine.armRallyPlacement('cavalry');
      assert.equal(engine.placeRallyAtCell(rallyTarget.row, rallyTarget.col), true);
      assert.equal(engine.troopStates.cavalry.rallyActive, true);
      assert.equal(engine.troopStates.cavalry.rallyRow, rallyTarget.row);
      assert.equal(engine.troopStates.cavalry.rallyCol, rallyTarget.col);

      // Tier-1 Barracks training preference toggle ('cavalry') spawns cavalry at Tier 1
      let buildCell = null;
      for (let r = 0; r < engine.gridRows && !buildCell; r++) {
        for (let c = 0; c < engine.gridCols && !buildCell; c++) {
          if (r === engine.playerCitadelPos.row && c === engine.playerCitadelPos.col) continue;
          const tile = engine.tiles[r]?.[c];
          if (
            tile &&
            tile.playable !== false &&
            tile.terrain === 'plain' &&
            tile.occupantKind === 'none' &&
            engine.isInPlayerBuildZone(r, c)
          ) {
            buildCell = { r, c };
          }
        }
      }
      assert.ok(buildCell, 'Could not find open build-zone plain tile near playerCitadelPos for barracks');
      engine.selection = { kind: 'building', id: 'barracks' };
      assert.equal(engine.placeOnTile(buildCell.r, buildCell.c), true, 'Failed to place Tier-1 barracks');
      const barracks = engine.buildings.find(
        (b) => b.defId === 'barracks' && b.row === buildCell.r && b.col === buildCell.c
      );
      assert.ok(barracks && barracks.level === 1, 'Expected Tier-1 barracks instance');
      assert.equal(engine.setBarracksTrainPref(barracks.uid, 'cavalry'), true);
      assert.equal(barracks.trainPref, 'cavalry');

      // Tick until the Tier-1 barracks completes a cavalry training cycle
      engine.allies = [];
      let spawnedCav = false;
      for (let step = 0; step < 80; step++) {
        engine.update(0.2);
        if (engine.allies.some((a) => a.kind === 'cavalry')) {
          spawnedCav = true;
          break;
        }
      }
      assert.equal(spawnedCav, true, 'Tier-1 barracks set to cavalry pref must spawn cavalry ally');

      return 'fog, dual scouts, hounds, decoys, 4 formations, hotkey swap, rally, Lv.1 cavalry toggle OK';
    });

    // ------------------------------------------------------------------
    // 6. Water/Land Ship Physics Invariant
    // ------------------------------------------------------------------
    await runCheck('6. Water/Land Ship Physics Invariant', () => {
      // 6a. Pure land campaign (hulao) -> Cao Cao spawns strictly as land variant
      const hulaoCamp = mod.CAMPAIGNS.find((c) => c.id === 'hulao');
      engine.startCampaign(hulaoCamp, false);
      engine.spawnEnemy('boss_caocao_ship', 2);
      const landCaocao = engine.enemies.find((e) => e.kind === 'boss_caocao_ship');
      assert.ok(landCaocao, 'Cao Cao did not spawn on hulao');
      assert.equal(landCaocao.isLandVariant, true, 'Cao Cao on pure land map must be land variant');
      assert.equal(landCaocao.anchoredAtShore, undefined);

      // 6b. Pure land Historical Siege (chencang_228) -> Cao Cao also strictly land variant
      engine.startSiegeMode('chencang_228', { rival: 'ai', role: 'defender', difficulty: 'normal' });
      engine.spawnEnemy('boss_caocao_ship', 2);
      const chencangCaocao = engine.enemies.find((e) => e.kind === 'boss_caocao_ship');
      assert.ok(chencangCaocao && chencangCaocao.isLandVariant === true, 'Chencang Cao Cao must be land variant');

      // 6c. Zhou Yu on dry land (bowang — pure land map with zhouyu available) fires flame_wave, never fireboat
      const bowangCamp = mod.CAMPAIGNS.find((c) => c.id === 'bowang');
      assert.ok(bowangCamp, 'Missing bowang campaign');
      engine.startCampaign(bowangCamp, false);
      engine.grain = 3000;
      engine.iron = 1500;
      engine.techLevel = 3;
      let dryCell = null;
      for (let r = 0; r < 5 && !dryCell; r++) {
        for (let c = 1; c <= 5 && !dryCell; c++) {
          const tile = engine.tiles[r]?.[c];
          if (tile && tile.terrain === 'plain' && tile.occupantKind === 'none') {
            dryCell = { r, c };
          }
        }
      }
      assert.ok(dryCell, 'Missing dry cell on bowang');
      engine.selection = { kind: 'hero', id: 'zhouyu' };
      assert.equal(engine.placeOnTile(dryCell.r, dryCell.c), true, 'Failed to deploy Zhou Yu on dry land');
      const zhouyu = engine.heroes.find((h) => h.defId === 'zhouyu');
      assert.ok(zhouyu);
      zhouyu.rage = 100;
      engine.spawnEnemy('infantry', dryCell.r);
      engine.projectiles = [];
      engine.triggerHeroSkill(zhouyu.uid);
      assert.ok(
        engine.projectiles.some((p) => p.kind === 'flame_wave'),
        'Zhou Yu on dry land must launch flame_wave'
      );
      assert.ok(
        !engine.projectiles.some((p) => p.kind === 'fireboat'),
        'Zhou Yu must never launch fireboat on dry land'
      );

      // 6d. River map (chibi) -> Cao Cao warship spawns on water and anchors at shoreline edge
      const chibiCamp = mod.CAMPAIGNS.find((c) => c.id === 'chibi');
      assert.ok(chibiCamp, 'Missing chibi campaign');
      engine.startCampaign(chibiCamp, false);
      let waterRow = -1;
      let westWaterCol = -1;
      for (let r = 0; r < 5; r++) {
        const cIdx = engine.tiles[r].findIndex((t) => t.terrain === 'water');
        if (cIdx >= 0) {
          waterRow = r;
          westWaterCol = cIdx;
          break;
        }
      }
      assert.ok(waterRow >= 0 && westWaterCol >= 0, 'Chibi campaign must have a river water row');
      engine.enemies = [];
      engine.spawnEnemy('boss_caocao_ship', waterRow);
      const riverShip = engine.enemies.find((e) => e.kind === 'boss_caocao_ship');
      assert.ok(riverShip, 'River Cao Cao ship did not spawn on chibi');
      assert.equal(riverShip.isLandVariant, false, 'Chibi Cao Cao must be waterborne warship');
      assert.equal(riverShip.anchoredAtShore, false);

      // Position ship inside the western river channel (still on water) and sail to shoreline
      engine.systemPaused = false;
      engine.paused = false;
      const shoreX = engine.worldXOfCol ? engine.worldXOfCol(westWaterCol) : 148 + westWaterCol * 104 + 52;
      riverShip.x = shoreX + 80;
      let anchored = false;
      for (let i = 0; i < 400; i++) {
        engine.update(0.05);
        if (riverShip.anchoredAtShore) {
          anchored = true;
          break;
        }
      }
      assert.equal(anchored, true, 'Chibi Cao Cao warship must anchor at shoreline (anchoredAtShore === true)');
      assert.ok(riverShip.x >= shoreX - 52, 'Anchored warship must remain on the river side of the shoreline');

      return 'land Cao Cao + dry-land Zhou Yu flame_wave + Chibi river shoreline anchoring verified';
    });

    // ------------------------------------------------------------------
    // 7. Accessibility Guards & Steam Store Assets Dimensions
    // ------------------------------------------------------------------
    await runCheck('7. Accessibility Guards & 6 Steam Store PNG Dimensions', () => {
      engine.applyDisplaySettings({ screenShake: false, damageNumbers: false });
      engine.vfx.shakeTimer = 0;
      engine.vfx.shakeIntensity = 0;
      engine.vfx.triggerShake(12, 0.5);
      assert.equal(engine.vfx.shakeTimer, 0, 'screenShake:false must suppress shakeTimer');
      assert.equal(engine.vfx.shakeIntensity, 0, 'screenShake:false must suppress shakeIntensity');

      engine.vfx.texts = [];
      engine.vfx.addText(200, 200, '-145', '#fff', 14);
      engine.vfx.addText(200, 200, '暴击! 320!', '#ff0', 16);
      assert.equal(engine.vfx.texts.length, 0, 'damageNumbers:false must suppress numeric damage popups');
      engine.vfx.addText(200, 200, '破甲!', '#ffb347', 14);
      assert.equal(engine.vfx.texts.length, 1, 'damageNumbers:false must preserve tactical alerts');

      // Restore defaults & verify re-enabled
      engine.applyDisplaySettings({ screenShake: true, damageNumbers: true });
      engine.vfx.triggerShake(8, 0.3);
      assert.ok(engine.vfx.shakeTimer > 0, 'screenShake:true must allow camera shake');
      engine.vfx.addText(200, 200, '-99', '#fff', 14);
      assert.equal(engine.vfx.texts.length, 2, 'damageNumbers:true must display numeric damage');

      // Verify all 6 official Valve Steamworks PNG assets via raw IHDR header check
      for (const spec of EXPECTED_STEAM_PNGS) {
        const full = path.join(ROOT, spec.file);
        assert.ok(fs.existsSync(full), `Missing Steam store asset: ${spec.file}`);
        const dim = readPngDimensions(full);
        assert.equal(
          dim.width,
          spec.width,
          `${spec.file} width mismatch: expected ${spec.width}, got ${dim.width}`
        );
        assert.equal(
          dim.height,
          spec.height,
          `${spec.file} height mismatch: expected ${spec.height}, got ${dim.height}`
        );
      }

      return 'screenShake/damageNumbers guards + 6/6 Steam PNG exact IHDR dimensions verified';
    });

    // ------------------------------------------------------------------
    // 8. Zero Forbidden Terms Audit
    // ------------------------------------------------------------------
    await runCheck('8. Zero Forbidden Legacy Terms Audit', () => {
      const scanFiles = [
        ...collectTextFiles(path.join(ROOT, 'src')),
        ...collectTextFiles(path.join(ROOT, 'steam')),
        path.join(ROOT, 'index.html'),
        path.join(ROOT, 'mobile.html'),
        path.join(ROOT, 'README.md'),
        path.join(ROOT, 'DESIGN.md'),
        path.join(ROOT, 'docs', 'STEAM_RELEASE_CHECKLIST.md'),
        path.join(ROOT, 'src-tauri', 'tauri.conf.json'),
        path.join(ROOT, '.github', 'workflows', 'release.yml')
      ].filter((p) => fs.existsSync(p));

      const uniqueFiles = Array.from(new Set(scanFiles));
      const violations = [];

      for (const filePath of uniqueFiles) {
        const rel = path.relative(ROOT, filePath);
        const content = fs.readFileSync(filePath, 'utf8');
        const lines = content.split(/\r?\n/);
        for (let i = 0; i < lines.length; i++) {
          for (const fp of FORBIDDEN_PATTERNS) {
            if (fp.regex.test(lines[i])) {
              violations.push(`${rel}:${i + 1} (${fp.label})`);
            }
          }
        }
      }

      assert.equal(
        violations.length,
        0,
        `Found ${violations.length} forbidden term match(es):\n  ${violations.slice(0, 15).join('\n  ')}`
      );

      return `Scanned ${uniqueFiles.length} files — 0 forbidden term matches`;
    });

    // ------------------------------------------------------------------
    // 9. Procedural 2D Non-Rectangular Continent Maps (10x16..18) & 2D Pathfinding
    // ------------------------------------------------------------------
    await runCheck('9. Procedural 2D Non-Rectangular War Maps & 2D Pathfinding', () => {
      const archetypes = [
        'jiange_gorge',
        'guandu_bend',
        'qishan_ridge',
        'hanzhong_basin',
        'chibi_shoals',
        'yiling_forests'
      ];

      let totalVoidCellsChecked = 0;

      for (let idx = 0; idx < archetypes.length; idx++) {
        const arch = archetypes[idx];
        const seed = (0x2468 + idx * 0x1357) >>> 0;
        engine.startDevelopmentMode('ai', 'normal', {
          devMapArchetype: arch,
          devMapSeed: seed
        });
        engine.systemPaused = false;
        engine.paused = false;

        const dm = engine.activeDevMap;
        assert.ok(dm !== null, `${arch}: activeDevMap must be populated`);
        assert.equal(dm.archetype, arch, `${arch}: archetype mismatch`);
        assert.equal(engine.isRts2DMap(), true, `${arch}: isRts2DMap must be true`);
        assert.equal(engine.gridRows, 10, `${arch}: expected gridRows === 10`);
        assert.equal(engine.worldHeight, 1060, `${arch}: expected worldHeight === 1060`);
        assert.ok(
          engine.gridCols >= 16 && engine.gridCols <= 18,
          `${arch}: gridCols=${engine.gridCols} out of 16..18`
        );
        assert.equal(engine.enemyBaseDiscovered, false, `${arch}: enemy base must start undiscovered`);
        assert.equal(
          engine.getFogAtCell(engine.enemyCitadelPos.row, engine.enemyCitadelPos.col),
          0,
          `${arch}: enemy citadel cell must start in unexplored fog (0)`
        );
        assert.ok(dm.roads.length >= 2, `${arch}: expected >= 2 military roads`);
        assert.ok(dm.landmarks.length >= 3, `${arch}: expected >= 3 landmarks`);
        assert.ok(dm.wastelandPlots.length >= 6, `${arch}: expected >= 6 wasteland plots`);
        assert.ok(dm.neutralCrates.length >= 3, `${arch}: expected >= 3 neutral crates`);
        assert.ok(engine.outposts.length >= 3, `${arch}: expected >= 3 outposts`);

        // Count carved void cells, verify camp buildable zones around BOTH citadels, locate void cell
        let voidCount = 0;
        let playerCampBuildable = 0;
        let rivalCampBuildable = 0;
        let sampleVoid = null;
        for (let r = 0; r < engine.gridRows; r++) {
          for (let c = 0; c < engine.gridCols; c++) {
            const tile = engine.tiles[r]?.[c];
            assert.ok(tile, `${arch}: missing tile (${r},${c})`);
            if (tile.playable === false) {
              voidCount++;
              if (!sampleVoid) sampleVoid = { r, c };
            } else {
              const buildable =
                tile.terrain === 'plain' || tile.terrain === 'highland' || tile.terrain === 'grass_oil';
              if (buildable) {
                if (Math.hypot(r - engine.playerCitadelPos.row, c - engine.playerCitadelPos.col) <= 3.5) {
                  playerCampBuildable++;
                }
                if (Math.hypot(r - engine.enemyCitadelPos.row, c - engine.enemyCitadelPos.col) <= 3.5) {
                  rivalCampBuildable++;
                }
              }
            }
            if (tile.wasteland) {
              assert.ok(
                tile.playable !== false,
                `${arch}: wasteland tile (${r},${c}) placed on void cell`
              );
            }
          }
        }
        assert.ok(
          voidCount >= 28,
          `${arch}: expected >= 28 carved void cells for 2D non-rectangular continent, got ${voidCount}`
        );
        assert.ok(
          playerCampBuildable >= 16,
          `${arch}: player camp buildable=${playerCampBuildable} < 16`
        );
        assert.ok(
          rivalCampBuildable >= 16,
          `${arch}: rival camp buildable=${rivalCampBuildable} < 16`
        );
        totalVoidCellsChecked += voidCount;
        assert.ok(sampleVoid, `${arch}: missing sample void cell`);

        // Build-zone checks: allowed near playerCitadelPos, rejected on void & enemy camp
        assert.equal(engine.isInPlayerBuildZone(sampleVoid.r, sampleVoid.c), false);
        assert.equal(
          engine.isInPlayerBuildZone(engine.enemyCitadelPos.row, engine.enemyCitadelPos.col),
          false
        );

        // Every rival building, rival hero, guard hound, decoy & outpost must sit on playable tiles
        for (const rb of engine.rivalBuildings) {
          assert.ok(
            engine.tiles[rb.row]?.[rb.col]?.playable !== false,
            `${arch}: rival building on void tile (${rb.row},${rb.col})`
          );
        }
        for (const rh of engine.rivalHeroes) {
          assert.ok(
            engine.tiles[rh.row]?.[rh.col]?.playable !== false,
            `${arch}: rival hero on void tile (${rh.row},${rh.col})`
          );
        }
        for (const dc of engine.rivalDecoys) {
          assert.ok(
            engine.tiles[dc.row]?.[dc.col]?.playable !== false,
            `${arch}: rival decoy on void tile (${dc.row},${dc.col})`
          );
        }
        for (const op of engine.outposts) {
          assert.ok(
            engine.tiles[op.row]?.[op.col]?.playable !== false,
            `${arch}: outpost on void tile (${op.row},${op.col})`
          );
        }
        for (const gh of engine.guardHounds) {
          const cell = engine.worldToCell(gh.x, gh.y);
          if (cell) {
            assert.ok(
              engine.tiles[cell.row]?.[cell.col]?.playable !== false,
              `${arch}: guard hound on void tile (${cell.row},${cell.col})`
            );
          }
        }

        // Placement & rally strictly rejected on playable === false tiles
        engine.grain = 3000;
        engine.iron = 1500;
        engine.selection = { kind: 'building', id: 'arrow_tower' };
        assert.equal(
          engine.canPlaceSelectionOnTile(sampleVoid.r, sampleVoid.c),
          false,
          `${arch}: canPlaceSelectionOnTile must reject void tile`
        );
        assert.equal(
          engine.placeOnTile(sampleVoid.r, sampleVoid.c),
          false,
          `${arch}: placeOnTile must reject void tile`
        );
        engine.armRallyPlacement('cavalry');
        assert.equal(
          engine.placeRallyAtCell(sampleVoid.r, sampleVoid.c),
          false,
          `${arch}: placeRallyAtCell must reject void tile`
        );
        engine.rallyPlacementClass = null;

        // Spawn allies at playerCitadelPos + enemies at enemyCitadelPos and tick 60 frames
        engine.allies = [];
        engine.enemies = [];
        const pPos = engine.playerCitadelPos;
        const ePos = engine.enemyCitadelPos;
        engine.spawnAllyUnit('footman', pPos.row, pPos.x, 1, pPos.y);
        engine.spawnAllyUnit('cavalry', pPos.row, pPos.x, 1, pPos.y);
        engine.spawnEnemy('infantry', ePos.row);
        engine.spawnEnemy('cavalry', ePos.row);

        // Give allies an explicit attack-move order toward mid-map outpost so they march across 2D terrain
        const midOp = dm.outpostCells[0];
        const midWorld = engine.cellCenter(midOp.row, midOp.col);
        engine.selectAllFieldArmy();
        engine.issueArmyMoveOrder(midWorld.x, midWorld.y, 'attack_move');

        const initialAllyPos = new Map(engine.allies.map((a) => [a.uid, { x: a.x, y: a.y }]));
        const initialEnemyPos = new Map(engine.enemies.map((e) => [e.uid, { x: e.x, y: e.y }]));

        for (let frame = 0; frame < 60; frame++) {
          engine.update(0.05);
          for (const a of engine.allies) {
            if (a.hp <= 0) continue;
            const c = engine.worldToCell(a.x, a.y);
            if (c) {
              assert.ok(
                engine.tiles[c.row]?.[c.col]?.playable !== false,
                `${arch} frame ${frame}: ally entered void tile (${c.row},${c.col})`
              );
            }
          }
          for (const e of engine.enemies) {
            if (e.hp <= 0) continue;
            const c = engine.worldToCell(e.x, e.y);
            if (c) {
              assert.ok(
                engine.tiles[c.row]?.[c.col]?.playable !== false,
                `${arch} frame ${frame}: enemy entered void tile (${c.row},${c.col})`
              );
            }
          }
        }
        stepAndAssertHealthy(engine, `devMap:${arch}`, 1, 0.05);

        const allyMoved = engine.allies.some((a) => {
          const p0 = initialAllyPos.get(a.uid);
          return p0 && Math.hypot(a.x - p0.x, a.y - p0.y) > 20;
        });
        const enemyMoved = engine.enemies.some((e) => {
          const p0 = initialEnemyPos.get(e.uid);
          return p0 && Math.hypot(e.x - p0.x, e.y - p0.y) > 20;
        });
        assert.equal(allyMoved, true, `${arch}: allies failed to advance cleanly in 2D`);
        assert.equal(enemyMoved, true, `${arch}: enemies failed to advance cleanly in 2D`);
      }

      // Deterministic P2P seed equality: identical (archetype, seed) -> identical 2D map
      engine.startDevelopmentMode('ai', 'normal', {
        devMapArchetype: 'guandu_bend',
        devMapSeed: 0xa7f3
      });
      const snapA = {
        gridRows: engine.gridRows,
        gridCols: engine.gridCols,
        seedCode: engine.activeDevMap?.seedCode,
        playerSpawn: engine.activeDevMap?.playerSpawn,
        rivalSpawn: engine.activeDevMap?.rivalSpawn,
        playableMask: engine.activeDevMap?.playableMask,
        terrains: engine.activeDevMap?.terrains,
        bridges: engine.activeDevMap?.bridges
      };
      engine.startDevelopmentMode('ai', 'normal', {
        devMapArchetype: 'guandu_bend',
        devMapSeed: 0xa7f3
      });
      const snapB = {
        gridRows: engine.gridRows,
        gridCols: engine.gridCols,
        seedCode: engine.activeDevMap?.seedCode,
        playerSpawn: engine.activeDevMap?.playerSpawn,
        rivalSpawn: engine.activeDevMap?.rivalSpawn,
        playableMask: engine.activeDevMap?.playableMask,
        terrains: engine.activeDevMap?.terrains,
        bridges: engine.activeDevMap?.bridges
      };
      assert.deepEqual(snapA, snapB, 'Deterministic P2P seed must generate identical 2D continents');

      return `6/6 2D archetypes (${totalVoidCellsChecked} void cells), 60-frame 0-void-clip pathfinding & P2P determinism verified`;
    });

    // ------------------------------------------------------------------
    // 10. 2D Random Spawn Quadrants, Anti-Leak Fog Discovery & Unified Army RTS Commands
    // ------------------------------------------------------------------
    await runCheck('10. 2D Spawn Quadrants, Anti-Leak Fog & Unified Hero+Soldier RTS Controls', () => {
      // 10a. Multiple random seeds roll varied starting corners across the 6 quadrants
      const seenCorners = new Set();
      for (let i = 1; i <= 24; i++) {
        const m = mod.generateDevBattleMap('random', (i * 10937 + 31) & 0xffff);
        seenCorners.add(m.playerSpawn.corner);
      }
      assert.ok(
        seenCorners.size >= 4,
        `Expected >= 4 distinct spawn corners across random seeds, got ${Array.from(seenCorners).join(',')}`
      );

      // Guest perspective spawn swap parity
      const hostMap = mod.generateDevBattleMap('guandu_bend', 0xa7f3);
      const guestMap = mod.swapDevMapSpawnsForGuest(hostMap);
      assert.equal(guestMap.playerSpawn.corner, hostMap.rivalSpawn.corner);
      assert.equal(guestMap.rivalSpawn.corner, hostMap.playerSpawn.corner);
      assert.ok(guestMap.wastelandPlots.length >= 6);

      // 10b. Anti-Leak Fog & Live Enemy Base Discovery
      engine.startDevelopmentMode('ai', 'normal', {
        devMapArchetype: 'jiange_gorge',
        devMapSeed: 0xa7f3
      });
      engine.systemPaused = false;
      engine.paused = false;
      engine.grain = 3000;
      engine.iron = 1500;
      engine.techLevel = 3;

      assert.equal(engine.enemyBaseDiscovered, false);
      assert.equal(
        engine.getFogAtCell(engine.enemyCitadelPos.row, engine.enemyCitadelPos.col),
        0,
        'Enemy citadel must start completely fogged (0)'
      );
      const camBeforeX = engine.targetCameraX;
      const camBeforeY = engine.targetCameraY;
      engine.jumpToEnemyBase(true);
      assert.equal(engine.targetCameraX, camBeforeX, 'jumpToEnemyBase must NOT leak enemy X before discovery');
      assert.equal(engine.targetCameraY, camBeforeY, 'jumpToEnemyBase must NOT leak enemy Y before discovery');

      // 10c. Unified Hero + Soldier Selection, Control Groups & Full 2D RTS Orders
      const spawnSlots = [];
      for (let r = 0; r < engine.gridRows && spawnSlots.length < 3; r++) {
        for (let c = 0; c < engine.gridCols && spawnSlots.length < 3; c++) {
          if (r === engine.playerCitadelPos.row && c === engine.playerCitadelPos.col) continue;
          const tile = engine.tiles[r]?.[c];
          if (
            tile &&
            tile.playable !== false &&
            tile.terrain === 'plain' &&
            tile.occupantKind === 'none' &&
            engine.isInPlayerBuildZone(r, c)
          ) {
            spawnSlots.push({ r, c });
          }
        }
      }
      assert.ok(spawnSlots.length >= 2, 'Need >= 2 build-zone cells near playerCitadelPos to place heroes');

      engine.selection = { kind: 'hero', id: 'guanyu' };
      assert.equal(engine.placeOnTile(spawnSlots[0].r, spawnSlots[0].c), true, 'Failed to deploy Guan Yu');
      engine.selection = { kind: 'hero', id: 'zhaoyun' };
      assert.equal(engine.placeOnTile(spawnSlots[1].r, spawnSlots[1].c), true, 'Failed to deploy Zhao Yun');

      engine.allies = [];
      engine.spawnAllyUnit('footman', engine.playerCitadelPos.row, engine.playerCitadelPos.x, 1, engine.playerCitadelPos.y);
      engine.spawnAllyUnit('cavalry', engine.playerCitadelPos.row, engine.playerCitadelPos.x, 1, engine.playerCitadelPos.y);

      // Select all mixed army + marquee box select
      const selCount = engine.selectAllFieldArmy();
      assert.ok(selCount >= 4, `Expected >= 4 selected mixed units, got ${selCount}`);
      assert.ok(engine.selectedHeroUids.size >= 2, 'Expected >= 2 heroes selected');
      assert.ok(engine.selectedAllyUids.size >= 2, 'Expected >= 2 soldiers selected');

      engine.clearSquadSelection();
      assert.equal(engine.getTotalSelectedArmyCount().total, 0);
      engine.selectHeroesInWorldRect(0, 0, engine.worldWidth, engine.worldHeight);
      assert.ok(engine.selectedHeroUids.size >= 2 && engine.selectedAllyUids.size >= 2, 'Box select must grab both heroes & soldiers');

      // Store & recall mixed control group 1
      assert.ok(engine.assignSquadGroup(1) >= 4);
      engine.clearSquadSelection();
      assert.equal(engine.getTotalSelectedArmyCount().total, 0);
      assert.ok(engine.recallSquadGroup(1) >= 4);
      assert.ok(engine.selectedHeroUids.size >= 2 && engine.selectedAllyUids.size >= 2);

      // Issue 2D attack-move order toward mid-map outpost & step 60 frames
      const midOp = engine.activeDevMap.outpostCells[0];
      const midPt = engine.cellCenter(midOp.row, midOp.col);
      const hStartDist = new Map(
        engine.getSelectedHeroes().map((h) => [h.uid, Math.hypot(h.x - midPt.x, h.y - midPt.y)])
      );
      const aStartDist = new Map(
        engine.getSelectedAllies().map((a) => [a.uid, Math.hypot(a.x - midPt.x, a.y - midPt.y)])
      );

      assert.ok(engine.issueArmyMoveOrder(midPt.x, midPt.y, 'attack_move') >= 4);
      for (let f = 0; f < 60; f++) {
        engine.update(0.05);
        for (const h of engine.heroes) {
          if (h.hp <= 0) continue;
          const cell = engine.worldToCell(h.x, h.y);
          if (cell) assert.ok(engine.tiles[cell.row]?.[cell.col]?.playable !== false, 'Hero entered void tile');
        }
        for (const a of engine.allies) {
          if (a.hp <= 0) continue;
          const cell = engine.worldToCell(a.x, a.y);
          if (cell) assert.ok(engine.tiles[cell.row]?.[cell.col]?.playable !== false, 'Ally entered void tile');
        }
      }
      stepAndAssertHealthy(engine, 'rts2d:attackMove', 1, 0.05);

      assert.ok(
        engine.getSelectedHeroes().some((h) => Math.hypot(h.x - midPt.x, h.y - midPt.y) < (hStartDist.get(h.uid) ?? 0) - 20),
        'Selected heroes must advance toward 2D attack-move target'
      );
      assert.ok(
        engine.getSelectedAllies().some((a) => Math.hypot(a.x - midPt.x, a.y - midPt.y) < (aStartDist.get(a.uid) ?? 0) - 20),
        'Selected soldiers must advance toward 2D attack-move target'
      );

      // Hold position order
      assert.ok(engine.commandSelectedArmyHold() >= 4);
      for (const h of engine.getSelectedHeroes()) assert.equal(h.cmdMode, 'hold');
      for (const a of engine.getSelectedAllies()) {
        assert.equal(a.cmdMode, 'hold');
        if (a.kind === 'footman' || a.kind === 'elite') {
          assert.equal(a.holdingLine, true, 'Infantry on hold order must set holdingLine === true');
        }
      }

      // Defend base order -> army steers smoothly back toward playerCitadelPos
      const home = engine.playerCitadelPos;
      const beforeDefendDist = engine
        .getSelectedAllies()
        .map((a) => [a.uid, Math.hypot(a.x - home.x, a.y - home.y)]);
      assert.ok(engine.commandArmyDefendBase() >= 4);
      for (const h of engine.getSelectedHeroes()) assert.equal(h.cmdMode, 'defend_base');
      for (const a of engine.getSelectedAllies()) assert.equal(a.cmdMode, 'defend_base');
      for (let f = 0; f < 35; f++) engine.update(0.05);
      assert.ok(
        beforeDefendDist.some(([uid, d0]) => {
          const unit = engine.allies.find((a) => a.uid === uid);
          return unit && Math.hypot(unit.x - home.x, unit.y - home.y) < d0 - 10;
        }),
        'Defend-base order must steer army back toward playerCitadelPos'
      );

      // Discover enemy base by sending a scout onto enemyCitadelPos & verify focus-attack order
      assert.equal(engine.deployScout('scout_cavalry', engine.enemyCitadelPos.row), true);
      const scout = engine.spies.find((s) => s.kind === 'scout_cavalry');
      assert.ok(scout);
      scout.x = engine.enemyCitadelPos.x;
      scout.y = engine.enemyCitadelPos.y;
      scout.row = engine.enemyCitadelPos.row;
      engine.update(0.25);
      assert.equal(engine.enemyBaseDiscovered, true, 'Scout reaching enemyCitadelPos must flip enemyBaseDiscovered === true');

      const focusRes = engine.issueArmyTargetOrder(engine.enemyCitadelPos.x, engine.enemyCitadelPos.y);
      assert.equal(focusRes.kind, 'attack', 'Clicking discovered enemy citadel must issue attack order');
      assert.ok(focusRes.count >= 4);
      assert.ok(
        engine.getSelectedHeroes().every((h) => h.cmdTargetKind === 'enemy_citadel') &&
          engine.getSelectedAllies().every((a) => a.cmdTargetKind === 'enemy_citadel'),
        'Selected mixed army must target enemy_citadel'
      );

      // 10d. Classic 5-Row Modes Regression (Defense, PvP, Trial, Siege strictly unchanged)
      const hulao = mod.CAMPAIGNS.find((c) => c.id === 'hulao');
      engine.startCampaign(hulao, false);
      assert.equal(engine.gridRows, 5);
      assert.equal(engine.worldHeight, 560);
      assert.equal(engine.isRts2DMap(), false);

      engine.startPvpMatch('pvp_ai', { difficulty: 'normal' });
      assert.equal(engine.gridRows, 5);
      assert.equal(engine.worldHeight, 560);
      assert.equal(engine.isRts2DMap(), false);

      engine.startTrialMode('frontier_bastion');
      assert.equal(engine.gridRows, 5);
      assert.equal(engine.worldHeight, 560);
      assert.equal(engine.isRts2DMap(), false);

      engine.startSiegeMode('hefei_215', { rival: 'ai', role: 'defender' });
      assert.equal(engine.gridRows, 5);
      assert.equal(engine.worldHeight, 560);
      assert.equal(engine.isRts2DMap(), false);

      return `${seenCorners.size} spawn corners, anti-leak fog discovery, mixed Hero+Soldier RTS orders & 5-row classic regression verified`;
    });

    // ------------------------------------------------------------------
    // 11. Symmetric Human & AI Fog Discovery, Zero-20s-Rush & Scout Counter-Play
    // ------------------------------------------------------------------
    await runCheck('11. Symmetric Human & AI Fog Discovery, Zero-20s-Rush & Scout Counter-Play', () => {
      // 11a. Zero Premature 20s AI Rush across 3 distinct 2D continents (25s = 500 ticks)
      const rushCheckArchetypes = ['jiange_gorge', 'guandu_bend', 'hanzhong_basin'];
      for (let i = 0; i < rushCheckArchetypes.length; i++) {
        const arch = rushCheckArchetypes[i];
        engine.startDevelopmentMode('ai', 'hard', {
          devMapArchetype: arch,
          devMapSeed: (0x3310 + i * 0x1111) >>> 0
        });
        engine.systemPaused = false;
        engine.paused = false;

        for (let f = 0; f < 500; f++) {
          engine.update(0.05);
        }

        assert.equal(
          engine.aiDiscoveredPlayerBase,
          false,
          `${arch}: AI must not discover player base within first 25s`
        );
        assert.equal(
          engine.ownHp,
          engine.ownMaxHp,
          `${arch}: Player citadel must take 0 damage during first 25s opening dev`
        );
        const nearEnemy = engine.enemies.find(
          (e) =>
            e.hp > 0 &&
            Math.hypot(e.x - engine.playerCitadelPos.x, e.y - engine.playerCitadelPos.y) < 500
        );
        assert.equal(
          nearEnemy,
          undefined,
          `${arch}: Expected ZERO enemies within 500px of playerCitadelPos in first 25s`
        );
        assert.equal(
          engine.getMutualReconStatus().playerBaseStatus,
          'hidden',
          `${arch}: playerBaseStatus must remain 'hidden' during first 25s`
        );
      }

      // 11b. Symmetric Human Discovery Gate on Raid Cards
      engine.startDevelopmentMode('ai', 'normal', {
        devMapArchetype: 'jiange_gorge',
        devMapSeed: 0xa7f3
      });
      engine.systemPaused = false;
      engine.paused = false;
      engine.grain = 2500;
      engine.iron = 1200;
      engine.techLevel = 3;
      engine.developmentEra = 3;

      assert.equal(engine.enemyBaseDiscovered, false);
      assert.equal(
        engine.canSendRaid('raid_infantry').ok,
        false,
        'canSendRaid must be blocked while enemyBaseDiscovered === false'
      );
      assert.equal(
        engine.sendRaid('raid_infantry', 0),
        false,
        'sendRaid must return false while enemyBaseDiscovered === false'
      );

      // Scout discovers enemy citadel -> raid cards unlock immediately
      assert.equal(engine.deployScout('scout_cavalry', engine.enemyCitadelPos.row), true);
      const pScout = engine.spies.find((s) => s.faction === 'player');
      assert.ok(pScout);
      pScout.x = engine.enemyCitadelPos.x;
      pScout.y = engine.enemyCitadelPos.y;
      pScout.row = engine.enemyCitadelPos.row;
      engine.update(0.25);
      assert.equal(engine.enemyBaseDiscovered, true);
      assert.equal(
        engine.canSendRaid('raid_infantry').ok,
        true,
        'canSendRaid must unlock once enemyBaseDiscovered === true and Era >= 2'
      );

      // 11c. Scout Interception Counter-Play (< 2.4s) vs Real 2.4s Discovery & 12s Muster
      engine.startDevelopmentMode('ai', 'normal', {
        devMapArchetype: 'guandu_bend',
        devMapSeed: 0x7777
      });
      engine.systemPaused = false;
      engine.paused = false;
      // Advance cleanly past t = 28s opening grace (keeping player concealed)
      engine.elapsedTotal = 30.0;
      engine.spies = [];
      engine.enemies = [];
      const pPos = engine.playerCitadelPos;
      const ePos = engine.enemyCitadelPos;

      // Seed 4 AI garrison defenders around enemyCitadelPos to verify post-muster assault transition
      for (let k = 0; k < 4; k++) {
        engine.spawnEnemy('infantry', ePos.row);
      }
      for (const e of engine.enemies) {
        e.aiRole = 'garrison';
      }

      // First enemy recon scout arrives near playerCitadelPos, but player intercepts it at 1.2s (< 2.4s)
      const interceptedScout = {
        uid: 990001,
        kind: 'scout_cavalry',
        faction: 'enemy',
        row: pPos.row,
        x: pPos.x + 140,
        y: pPos.y,
        targetX: pPos.x + 140,
        targetY: pPos.y,
        hp: 150,
        maxHp: 150,
        speed: 148,
        visionTiles: 4.2,
        stealth: false,
        detectionProgress: 0,
        infiltrated: false,
        lifeTimer: 40,
        phase: 0,
        reportTimer: 0,
        spottedAlerted: false
      };
      engine.spies.push(interceptedScout);

      for (let f = 0; f < 24; f++) {
        interceptedScout.x = pPos.x + 140;
        interceptedScout.y = pPos.y;
        engine.update(0.05);
      }
      assert.ok(
        interceptedScout.reportTimer > 0.5 && interceptedScout.reportTimer < 2.4,
        `Expected partial reportTimer at 1.2s, got ${interceptedScout.reportTimer}`
      );
      assert.equal(engine.aiDiscoveredPlayerBase, false, 'Must stay concealed at 1.2s');
      assert.equal(
        engine.getMutualReconStatus().playerBaseStatus,
        'scout_spotted',
        'Visible probing enemy scout must surface scout_spotted status'
      );

      // Player intercepts & kills scout before 2.4s -> base remains completely hidden!
      interceptedScout.hp = 0;
      for (let f = 0; f < 5; f++) engine.update(0.05);
      assert.equal(
        engine.aiDiscoveredPlayerBase,
        false,
        'Killing enemy scout before 2.4s must preserve player base concealment'
      );

      // Second unintercepted enemy recon scout survives >= 2.5s near playerCitadelPos -> triggers discovery + 12s muster
      const reportingScout = {
        uid: 990002,
        kind: 'scout_cavalry',
        faction: 'enemy',
        row: pPos.row,
        x: pPos.x + 140,
        y: pPos.y,
        targetX: pPos.x + 140,
        targetY: pPos.y,
        hp: 150,
        maxHp: 150,
        speed: 148,
        visionTiles: 4.2,
        stealth: false,
        detectionProgress: 0,
        infiltrated: false,
        lifeTimer: 40,
        phase: 0,
        reportTimer: 0,
        spottedAlerted: false
      };
      engine.spies.push(reportingScout);

      for (let f = 0; f < 56; f++) {
        reportingScout.x = pPos.x + 140;
        reportingScout.y = pPos.y;
        engine.update(0.05);
        if (engine.aiDiscoveredPlayerBase) break;
      }
      assert.equal(
        engine.aiDiscoveredPlayerBase,
        true,
        'Unintercepted scout surviving >= 2.4s near playerCitadelPos must trigger discovery'
      );
      assert.ok(
        engine.aiMusterCountdownSec > 9 && engine.aiMusterCountdownSec <= 12.1,
        `Expected ~12s muster countdown right after discovery, got ${engine.aiMusterCountdownSec}`
      );
      assert.equal(engine.getMutualReconStatus().playerBaseStatus, 'discovered');

      // Advance 13s (260 ticks) -> muster completes (0s) and AI forces switch to aiRole === 'assault'
      for (let f = 0; f < 260; f++) {
        engine.update(0.05);
      }
      assert.equal(engine.aiMusterCountdownSec, 0, 'Muster countdown must reach 0 after 13s');
      assert.ok(
        engine.enemies.some((e) => e.hp > 0 && e.aiRole === 'assault'),
        'AI standing garrison troops must switch to aiRole === assault after muster completes'
      );

      return '3-map 25s zero-rush, human raid discovery lock, 1.2s scout intercept & 2.4s->12s muster->assault verified';
    });
  } finally {
    try {
      fs.rmSync(tmpBundle, { force: true });
    } catch {
      // Ignore temp cleanup errors
    }
  }

  const totalMs = Date.now() - suiteStart;
  const passed = results.filter((r) => r.ok).length;
  console.log(`\n=== Regression Summary: ${passed}/${results.length} PASS (${totalMs}ms) ===\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('\n[FATAL] Regression suite crashed:', err);
  process.exit(1);
});
