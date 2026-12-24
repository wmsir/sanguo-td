#!/usr/bin/env node
/**
 * Sanguo Frontline TD v3.8.0 — Studio Automated Regression Test Suite
 *
 * Zero external dependencies beyond Node built-ins + Vite's installed esbuild.
 * Runs headless verification of Save v1->v2 migration, 24 Steam achievements & VDF parity,
 * bilingual i18n, all 5 game modes (incl. 4 Historical Sieges x 2 roles), Development Mode
 * espionage/formations/quick-commands/barracks toggle, land/water ship physics invariants,
 * accessibility guards, Steam Store PNG dimensions, zero forbidden legacy terms,
 * procedural 2D sea-bound 16x28 epic historical continents, watertight rivers & destructible bridges,
 * limited flying Sky War Kites & anti-air counterplay, 12/12 hero right-to-left facing,
 * unified Hero+Soldier RTS army controls across ALL modes, PC 0.82/1.00 full-cover zoom floor,
 * Territory Granary Cap, Capture-the-Sovereign, asymmetric 3-faction Mandates & Diplomacy,
 * 24-track per-stage arcade action BGM, Custom Player Sovereign Lord Name persistence/P2P sync,
 * v3.7.0 Opening Victory Charter, >=10:00 Victory Gate, Inter-Faction Dependencies, Elimination Defeat,
 * Dynamic World Events, and v3.8.0 Boss-Gate 20% Lock, Star-Boss Alignment, Soft-Lock Funnel,
 * Smart Continue Recommendation, Post-Chibi Reco & First-Hour Deployment Freeze.
 */

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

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
    export * from './src/engine/audio.ts';
    export * from './src/engine/rivalAi.ts';
    export * from './src/engine/storage.ts';
    export { isPeerStateSync, isClientCommand, sanitizePeerLordName } from './src/engine/pvpProtocol.ts';
    export * from './src/i18n/index.ts';
    export * from './src/platform/canvasPolyfill.ts';
    export * from './src/platform/steamBridge.ts';
    export * from './src/platform/wxAdManager.ts';
    export * from './src/platform/wxBridge.ts';
    export * from './src/data/endgameChallenges.ts';
    export * from './src/data/stratagems.ts';
    export * from './src/data/heroes.ts';
    export * from './src/data/buildings.ts';
    export * from './src/data/equipment.ts';
    export * from './src/data/combos.ts';
    export * from './src/data/heroVoices.ts';
    export * from './src/i18n/dataLocale.ts';
    export * from './src/net/runtimeConfig.ts';
    export * from './src/render/weatherFx.ts';
    export * from './src/render/placementPreview.ts';
    export * from './src/engine/systems/bossMechanics.ts';
    export * from './src/engine/systems/settlement.ts';
    export * from './src/engine/systems/waveSpawner.ts';
    export * from './src/engine/systems/projectilePool.ts';
    export * from './src/hud/viewModel.ts';
    export { VfxPool } from './src/engine/particles.ts';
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

function readJpegDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  assert.ok(buf.length >= 12, `JPEG too small: ${filePath}`);
  assert.ok(buf[0] === 0xff && buf[1] === 0xd8, `Invalid JPEG SOI signature in ${filePath}`);
  let offset = 2;
  const sofMarkers = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb]);
  while (offset < buf.length - 1) {
    while (offset < buf.length && buf[offset] === 0xff) offset++;
    if (offset >= buf.length) break;
    const marker = buf[offset++];
    if (marker === 0xd9 || marker === 0xda) break;
    if ((marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) continue;
    if (offset + 2 > buf.length) break;
    const segLen = buf.readUInt16BE(offset);
    if (sofMarkers.has(marker)) {
      assert.ok(offset + 7 <= buf.length, `Truncated SOF segment in ${filePath}`);
      return {
        height: buf.readUInt16BE(offset + 3),
        width: buf.readUInt16BE(offset + 5),
        bytes: buf.length
      };
    }
    if (segLen < 2) break;
    offset += segLen;
  }
  assert.fail(`Missing JPEG SOF marker in ${filePath}`);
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
  assertFiniteEntityList(engine.artisans, `${label}.artisans`);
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

  console.log('\n=== Sanguo Frontline TD v4.0.0 — Studio Automated Regression Suite ===\n');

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

      // 4b. Development (True 2D 16x28 Epic Sea-Bound Continent RTS)
      engine.startDevelopmentMode('ai', 'normal', { mapTheme: 'frontier_bastion' });
      assert.equal(engine.gameMode, 'development');
      assert.equal(engine.isRts2DMap(), true);
      assert.equal(engine.gridRows, 16, `Expected 2D RTS gridRows === 16, got ${engine.gridRows}`);
      assert.equal(engine.gridCols, 28, `Expected 2D RTS gridCols === 28, got ${engine.gridCols}`);
      assert.equal(engine.worldHeight, 1660, `Expected 2D RTS worldHeight === 1660, got ${engine.worldHeight}`);
      assert.equal(engine.worldWidth, 3368, `Expected 2D RTS worldWidth === 3368, got ${engine.worldWidth}`);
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

      return '12 headless simulations (Defense, Dev 2D 16x28, PvP, Trial, 4x2 Sieges) x 30 frames clean';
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

      // True 2D 16x28 sea-bound continent war fog active: own citadel visible (2), enemy citadel hidden (0)
      assert.equal(engine.isRts2DMap(), true);
      assert.equal(engine.gridRows, 16);
      assert.equal(engine.gridCols, 28);
      assert.equal(engine.worldHeight, 1660);
      assert.equal(engine.worldWidth, 3368);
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

      // v3.5 Barracks prerequisite: construct Tier-1 Barracks first to unlock scouts, hounds & training toggle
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
    // 9. Procedural 2D Sea-Bound Irregular Continents (12x20) & 2D Pathfinding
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
        assert.equal(engine.gridRows, 16, `${arch}: expected gridRows === 16`);
        assert.equal(engine.gridCols, 28, `${arch}: expected gridCols === 28`);
        assert.equal(engine.worldHeight, 1660, `${arch}: expected worldHeight === 1660`);
        assert.equal(engine.worldWidth, 3368, `${arch}: expected worldWidth === 3368`);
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
          voidCount >= 165 && voidCount <= 235,
          `${arch}: expected 165..235 carved void cells for 16x28 sea-bound continent, got ${voidCount}`
        );
        assert.ok(
          playerCampBuildable >= 18,
          `${arch}: player camp buildable=${playerCampBuildable} < 18`
        );
        assert.ok(
          rivalCampBuildable >= 18,
          `${arch}: rival camp buildable=${rivalCampBuildable} < 18`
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

      // Build Barracks first (v3.5 prerequisite) then dispatch scout to discover enemyCitadelPos & verify focus-attack order
      assert.ok(spawnSlots.length >= 3, 'Need open build-zone slot for barracks before scout dispatch');
      engine.selection = { kind: 'building', id: 'barracks' };
      assert.equal(engine.placeOnTile(spawnSlots[2].r, spawnSlots[2].c), true, 'Failed to place barracks before scout');
      engine.selectAllFieldArmy();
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

      // Build Barracks first (v3.5 prerequisite), then dispatch scout to discover enemy citadel -> raid cards unlock immediately
      let s11BarracksSpot = null;
      for (let r = 0; r < engine.gridRows && !s11BarracksSpot; r++) {
        for (let c = 0; c < engine.gridCols && !s11BarracksSpot; c++) {
          if (r === engine.playerCitadelPos.row && c === engine.playerCitadelPos.col) continue;
          const tile = engine.tiles[r]?.[c];
          if (
            tile &&
            tile.playable !== false &&
            tile.terrain === 'plain' &&
            tile.occupantKind === 'none' &&
            engine.isInPlayerBuildZone(r, c)
          ) {
            s11BarracksSpot = { r, c };
          }
        }
      }
      assert.ok(s11BarracksSpot, 'Suite 11b: missing open build-zone plain tile for barracks');
      engine.selection = { kind: 'building', id: 'barracks' };
      assert.equal(engine.placeOnTile(s11BarracksSpot.r, s11BarracksSpot.c), true, 'Suite 11b: failed to place barracks');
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

    // ------------------------------------------------------------------
    // 12. v3.4.0 Sea-Bound Maps, Barracks->Engineers, Class Selection & Directional Facing
    // ------------------------------------------------------------------
    await runCheck('12. v3.4.0 Sea-Bound Maps, Barracks->Engineers, Class Selection & Directional Facing', () => {
      const findOpenBuildPlainCells = (count = 4) => {
        const out = [];
        for (let r = 0; r < engine.gridRows && out.length < count; r++) {
          for (let c = 0; c < engine.gridCols && out.length < count; c++) {
            if (r === engine.playerCitadelPos.row && c === engine.playerCitadelPos.col) continue;
            const tile = engine.tiles[r]?.[c];
            if (
              tile &&
              tile.playable !== false &&
              tile.terrain === 'plain' &&
              tile.occupantKind === 'none' &&
              engine.isInPlayerBuildZone(r, c)
            ) {
              out.push({ r, c });
            }
          }
        }
        return out;
      };

      const checkBfsReachability = () => {
        const rows = engine.gridRows;
        const cols = engine.gridCols;
        const visited = Array.from({ length: rows }, () => new Array(cols).fill(false));
        const p = engine.playerCitadelPos;
        assert.ok(engine.tiles[p.row]?.[p.col]?.playable !== false, 'playerCitadelPos must be playable');
        const queue = [[p.row, p.col]];
        visited[p.row][p.col] = true;
        const dirs = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1]
        ];
        let head = 0;
        while (head < queue.length) {
          const [r, c] = queue[head++];
          for (const [dr, dc] of dirs) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || visited[nr][nc]) continue;
            const t = engine.tiles[nr]?.[nc];
            if (!t || t.playable === false) continue;
            visited[nr][nc] = true;
            queue.push([nr, nc]);
          }
        }
        return visited;
      };

      const assertAllUnitsOffVoid = (ctxLabel) => {
        const checkList = [
          ['hero', engine.heroes],
          ['ally', engine.allies],
          ['enemy', engine.enemies],
          ['spy', engine.spies],
          ['artisan', engine.artisans],
          ['hound', engine.guardHounds],
          ['rivalHero', engine.rivalHeroes]
        ];
        for (const [kind, list] of checkList) {
          for (const u of list) {
            if (typeof u.hp === 'number' && u.hp <= 0) continue;
            if (u.isFlying) continue;
            const cell = engine.worldToCell(u.x, u.y);
            if (!cell) continue;
            const tile = engine.tiles[cell.row]?.[cell.col];
            assert.ok(
              tile && tile.playable !== false && tile.voidKind !== 'deep_sea',
              `${ctxLabel}: ${kind}#${u.uid} stepped onto non-playable/deep_sea tile (${cell.row},${cell.col}, voidKind=${tile?.voidKind})`
            );
          }
        }
      };

      // 12a. All 6 archetypes + random seed: 12x20 sea-bound coastline, deep_sea counts,
      //      perimeter >= 65% void, >= 14 buildable camp tiles per base, 100% 2D BFS reachability,
      //      and 0 units/scouts/engineers ever stepping onto deep_sea or void tiles.
      const coastalArchetypes = new Set(['guandu_bend', 'hanzhong_basin', 'chibi_shoals', 'yiling_forests']);
      const mapCases = [
        { arch: 'jiange_gorge', seed: 0x3401 },
        { arch: 'guandu_bend', seed: 0x3402 },
        { arch: 'qishan_ridge', seed: 0x3403 },
        { arch: 'hanzhong_basin', seed: 0x3404 },
        { arch: 'chibi_shoals', seed: 0x3405 },
        { arch: 'yiling_forests', seed: 0x3406 },
        { arch: 'random', seed: 0x9b4d }
      ];

      let totalDeepSeaVerified = 0;
      for (const mc of mapCases) {
        engine.startDevelopmentMode('ai', 'normal', {
          devMapArchetype: mc.arch,
          devMapSeed: mc.seed
        });
        engine.systemPaused = false;
        engine.paused = false;

        const dm = engine.activeDevMap;
        assert.ok(dm !== null, `${mc.arch}: activeDevMap missing`);
        assert.equal(engine.gridRows, 16, `${mc.arch}: gridRows must be 16`);
        assert.equal(engine.gridCols, 28, `${mc.arch}: gridCols must be 28`);
        assert.equal(engine.worldHeight, 1660, `${mc.arch}: worldHeight must be 1660`);
        assert.equal(engine.worldWidth, 3368, `${mc.arch}: worldWidth must be 3368`);

        let deepSeaCount = 0;
        let playerCampBuildable = 0;
        let rivalCampBuildable = 0;
        let topVoid = 0;
        let bottomVoid = 0;
        let leftVoid = 0;
        let rightVoid = 0;

        for (let r = 0; r < engine.gridRows; r++) {
          for (let c = 0; c < engine.gridCols; c++) {
            const tile = engine.tiles[r][c];
            if (tile.playable === false) {
              if (tile.voidKind === 'deep_sea') deepSeaCount++;
              if (r === 0) topVoid++;
              if (r === engine.gridRows - 1) bottomVoid++;
              if (c === 0) leftVoid++;
              if (c === engine.gridCols - 1) rightVoid++;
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
          }
        }

        const minSea = coastalArchetypes.has(dm.archetype) ? 50 : 36;
        assert.ok(
          deepSeaCount >= minSea,
          `${mc.arch}(${dm.archetype}): deep_sea=${deepSeaCount} < ${minSea}`
        );
        totalDeepSeaVerified += deepSeaCount;

        assert.ok(topVoid / engine.gridCols >= 0.65, `${mc.arch}: top edge void ${topVoid}/${engine.gridCols} < 65%`);
        assert.ok(
          bottomVoid / engine.gridCols >= 0.65,
          `${mc.arch}: bottom edge void ${bottomVoid}/${engine.gridCols} < 65%`
        );
        assert.ok(leftVoid / engine.gridRows >= 0.65, `${mc.arch}: left edge void ${leftVoid}/${engine.gridRows} < 65%`);
        assert.ok(
          rightVoid / engine.gridRows >= 0.65,
          `${mc.arch}: right edge void ${rightVoid}/${engine.gridRows} < 65%`
        );
        assert.ok(playerCampBuildable >= 14, `${mc.arch}: player camp buildable=${playerCampBuildable} < 14`);
        assert.ok(rivalCampBuildable >= 14, `${mc.arch}: rival camp buildable=${rivalCampBuildable} < 14`);

        // 100% 2D BFS reachability from player citadel to enemy citadel and all outposts
        const reachable = checkBfsReachability();
        assert.equal(
          reachable[engine.enemyCitadelPos.row][engine.enemyCitadelPos.col],
          true,
          `${mc.arch}: enemyCitadelPos unreachable via 2D BFS`
        );
        for (const op of dm.outpostCells) {
          assert.equal(
            reachable[op.row][op.col],
            true,
            `${mc.arch}: outpost (${op.row},${op.col}) unreachable via 2D BFS`
          );
        }

        // Live 60-frame simulation with scouts, engineer walking to upgrade, heroes, allies, enemies -> 0 void/deep_sea steps
        engine.grain = 4000;
        engine.iron = 2000;
        engine.techLevel = 2;
        const spots = findOpenBuildPlainCells(3);
        assert.ok(spots.length >= 2, `${mc.arch}: expected >= 2 open camp cells`);
        engine.selection = { kind: 'building', id: 'arrow_tower' };
        assert.equal(engine.placeOnTile(spots[0].r, spots[0].c), true);
        const tower = engine.buildings.find((b) => b.defId === 'arrow_tower');
        engine.selection = { kind: 'building', id: 'barracks' };
        assert.equal(engine.placeOnTile(spots[1].r, spots[1].c), true);
        assert.ok(tower && engine.upgradeBuilding(tower.uid), `${mc.arch}: engineer upgrade should start after barracks`);

        engine.deployScout('scout_cavalry', engine.enemyCitadelPos.row);
        engine.deployScout('scout_infantry', dm.outpostCells[0].row);
        engine.spawnAllyUnit('cavalry', engine.playerCitadelPos.row, engine.playerCitadelPos.x, 1, engine.playerCitadelPos.y);
        engine.spawnEnemy('cavalry', engine.enemyCitadelPos.row);
        const opPt = engine.cellCenter(dm.outpostCells[0].row, dm.outpostCells[0].col);
        engine.selectAllFieldArmy();
        engine.issueArmyMoveOrder(opPt.x, opPt.y, 'attack_move');

        for (let f = 0; f < 60; f++) {
          engine.update(0.05);
          assertAllUnitsOffVoid(`${mc.arch}:frame${f}`);
        }
      }

      // 12b. Barracks -> Engineer Soldier Prerequisite & Classic Defense Backward Compatibility
      // Find a deterministic seed where player spawns on the East half (col >= 12, x > 1400) so we prove
      // Engineer spawns right beside Barracks and NOT at legacy fixed x = 162.
      let eastSeed = 1;
      for (let s = 1; s <= 64; s++) {
        const probe = mod.generateDevBattleMap('guandu_bend', (s * 2657 + 17) & 0xffff);
        if (probe.playerSpawn.col >= 12) {
          eastSeed = (s * 2657 + 17) & 0xffff;
          break;
        }
      }
      engine.startDevelopmentMode('ai', 'normal', {
        devMapArchetype: 'guandu_bend',
        devMapSeed: eastSeed
      });
      engine.systemPaused = false;
      engine.paused = false;
      engine.grain = 5000;
      engine.iron = 2500;
      engine.techLevel = 2;

      assert.equal(engine.isBarracksRequiredForEngineers(), true);
      assert.equal(engine.hasPlayerBarracks(), false);
      assert.equal(engine.getPlayerBarracks().length, 0);
      assert.equal(engine.artisans.length, 0, 'Dev Mode must start with 0 engineers before Barracks');
      assert.equal(engine.maxArtisans, 0, 'Dev Mode must start with maxArtisans === 0 before Barracks');
      const hireBefore = engine.getArtisanHireInfo();
      assert.equal(hireBefore.requiresBarracks, true);
      assert.equal(hireBefore.canHire, false);
      assert.equal(hireBefore.affordable, false);
      assert.equal(engine.hireArtisan(), false, 'hireArtisan must be blocked before Barracks');

      const buildSpots = findOpenBuildPlainCells(4);
      assert.ok(buildSpots.length >= 4, 'Expected >= 4 open build-zone cells for Barracks prerequisite test');

      // Place non-barracks tower & granary before barracks -> upgrade & autoUpgrade must be blocked
      engine.selection = { kind: 'building', id: 'arrow_tower' };
      assert.equal(engine.placeOnTile(buildSpots[0].r, buildSpots[0].c), true);
      const preTower = engine.buildings.find((b) => b.defId === 'arrow_tower');
      assert.ok(preTower);
      const chkBefore = engine.canUpgradeBuilding(preTower.uid);
      assert.equal(chkBefore.ok, false, 'canUpgradeBuilding must refuse before Barracks');
      assert.equal(chkBefore.needsArtisan, true);
      assert.equal(engine.upgradeBuilding(preTower.uid), false, 'upgradeBuilding must return false before Barracks');
      assert.equal(engine.autoUpgradeBestBuilding(), false, 'autoUpgradeBestBuilding must return false before Barracks');

      // Build first Barracks -> spawns 1st Engineer near Barracks (NOT x = 162) and unlocks upgrades & hiring
      engine.selection = { kind: 'building', id: 'barracks' };
      assert.equal(engine.placeOnTile(buildSpots[1].r, buildSpots[1].c), true);
      const firstBarracks = engine.getPlayerBarracks()[0];
      assert.ok(firstBarracks, 'First barracks must be registered in getPlayerBarracks()');
      assert.equal(engine.hasPlayerBarracks(), true);
      assert.equal(engine.artisans.length, 1, 'First barracks must auto-spawn 1st free Engineer Soldier');
      assert.equal(engine.maxArtisans, 1);

      const firstEng = engine.artisans[0];
      const distFromBarracks = Math.hypot(firstEng.x - firstBarracks.x, firstEng.y - firstBarracks.y);
      assert.ok(
        distFromBarracks <= 90,
        `Engineer must spawn near Barracks (dist=${distFromBarracks.toFixed(1)}px > 90px)`
      );
      if (firstBarracks.x > 600) {
        assert.ok(
          firstEng.x > 500,
          `Engineer spawned at x=${firstEng.x} instead of near East Barracks x=${firstBarracks.x} (legacy x=162 regression!)`
        );
      }
      assertAllUnitsOffVoid('barracks:firstEngineer');

      const hireAfter = engine.getArtisanHireInfo();
      assert.equal(hireAfter.requiresBarracks, false);
      assert.equal(hireAfter.canHire, true);
      assert.equal(engine.canUpgradeBuilding(preTower.uid).ok, true, 'Upgrade must unlock once Barracks is built');
      assert.equal(engine.upgradeBuilding(preTower.uid), true, 'upgradeBuilding must succeed once Barracks is built');
      assert.equal(engine.hireArtisan(), true, 'hireArtisan must succeed once Barracks is built');
      assert.equal(engine.artisans.length, 2, 'Hiring 2nd engineer must increment artisans.length to 2');
      assert.equal(engine.maxArtisans, 2);
      assertAllUnitsOffVoid('barracks:hiredEngineer');

      // Build a 2nd upgradeable facility, then sell/destroy the sole Barracks -> upgrades & hiring blocked again
      engine.selection = { kind: 'building', id: 'granary' };
      assert.equal(engine.placeOnTile(buildSpots[2].r, buildSpots[2].c), true);
      const preGranary = engine.buildings.find((b) => b.defId === 'granary');
      assert.ok(preGranary);

      assert.equal(engine.sellBuilding(firstBarracks.uid), true, 'sellBuilding(last barracks) failed');
      assert.equal(engine.hasPlayerBarracks(), false);
      assert.equal(engine.getArtisanHireInfo().requiresBarracks, true);
      assert.equal(engine.hireArtisan(), false, 'hireArtisan must lock again after last Barracks is destroyed/sold');
      assert.equal(
        engine.canUpgradeBuilding(preGranary.uid).ok,
        false,
        'canUpgradeBuilding must lock again after last Barracks is removed'
      );
      assert.equal(
        engine.upgradeBuilding(preGranary.uid),
        false,
        'upgradeBuilding must return false while no Barracks stands'
      );
      assert.equal(
        engine.autoUpgradeBestBuilding(),
        false,
        'autoUpgradeBestBuilding must return false while no Barracks stands'
      );

      // Rebuild Barracks -> upgrades & hiring immediately resume
      engine.selection = { kind: 'building', id: 'barracks' };
      assert.equal(engine.placeOnTile(buildSpots[3].r, buildSpots[3].c), true);
      assert.equal(engine.hasPlayerBarracks(), true);
      assert.equal(engine.getArtisanHireInfo().requiresBarracks, false);
      assert.equal(engine.canUpgradeBuilding(preGranary.uid).ok, true);
      assert.equal(engine.upgradeBuilding(preGranary.uid), true, 'Upgrade must resume after rebuilding Barracks');

      // Classic Defense Mode backward compatibility: starts with artisans & upgrades work without Barracks
      const hulaoCamp = mod.CAMPAIGNS.find((c) => c.id === 'hulao');
      assert.ok(hulaoCamp);
      engine.startCampaign(hulaoCamp, false);
      engine.grain = 3000;
      engine.iron = 1500;
      engine.techLevel = 2;
      assert.equal(engine.isBarracksRequiredForEngineers(), false);
      assert.equal(engine.hasPlayerBarracks(), false);
      assert.ok(engine.artisans.length >= 1, 'Classic Defense Mode must still start with >= 1 artisan');
      assert.equal(engine.getArtisanHireInfo().requiresBarracks, false);
      let classicSpot = null;
      for (let r = 0; r < 5 && !classicSpot; r++) {
        for (let c = 1; c <= 5 && !classicSpot; c++) {
          const t = engine.tiles[r]?.[c];
          if (t && t.terrain === 'plain' && t.occupantKind === 'none') classicSpot = { r, c };
        }
      }
      assert.ok(classicSpot);
      engine.selection = { kind: 'building', id: 'arrow_tower' };
      assert.equal(engine.placeOnTile(classicSpot.r, classicSpot.c), true);
      const classicTower = engine.buildings.find((b) => b.defId === 'arrow_tower');
      assert.ok(classicTower);
      assert.equal(
        engine.canUpgradeBuilding(classicTower.uid).ok,
        true,
        'Classic Defense Mode must allow upgrades without Barracks'
      );
      assert.equal(engine.upgradeBuilding(classicTower.uid), true);

      // 12c. Per-Class Army Selection (selectArmyByClass & selectAllFieldArmy & getArmyClassCounts)
      engine.startDevelopmentMode('ai', 'normal', {
        devMapArchetype: 'hanzhong_basin',
        devMapSeed: 0x5150
      });
      engine.systemPaused = false;
      engine.paused = false;
      engine.grain = 5000;
      engine.iron = 2500;
      engine.techLevel = 3;
      engine.heroes = [];
      engine.allies = [];
      engine.enemies = [];

      const heroSpots = findOpenBuildPlainCells(4);
      assert.ok(heroSpots.length >= 3, 'Need >= 3 open plain cells for class selection test');
      engine.selection = { kind: 'hero', id: 'zhaoyun' }; // cavalry
      assert.equal(engine.placeOnTile(heroSpots[0].r, heroSpots[0].c), true);
      engine.selection = { kind: 'hero', id: 'guanyu' }; // infantry
      assert.equal(engine.placeOnTile(heroSpots[1].r, heroSpots[1].c), true);
      engine.selection = { kind: 'hero', id: 'zhugeliang' }; // ranged
      assert.equal(engine.placeOnTile(heroSpots[2].r, heroSpots[2].c), true);

      const hCav = engine.heroes.find((h) => h.defId === 'zhaoyun');
      const hInf = engine.heroes.find((h) => h.defId === 'guanyu');
      const hRng = engine.heroes.find((h) => h.defId === 'zhugeliang');
      assert.ok(hCav && hInf && hRng);

      const pPos = engine.playerCitadelPos;
      engine.spawnAllyUnit('cavalry', pPos.row, pPos.x, 1, pPos.y);
      engine.spawnAllyUnit('cavalry', pPos.row, pPos.x, 1, pPos.y);
      engine.spawnAllyUnit('footman', pPos.row, pPos.x, 1, pPos.y);
      engine.spawnAllyUnit('footman', pPos.row, pPos.x, 1, pPos.y);
      engine.spawnAllyUnit('elite', pPos.row, pPos.x, 1, pPos.y);

      const cavAllyUids = new Set(engine.allies.filter((a) => a.kind === 'cavalry').map((a) => a.uid));
      const infAllyUids = new Set(engine.allies.filter((a) => a.kind !== 'cavalry').map((a) => a.uid));
      assert.equal(cavAllyUids.size, 2);
      assert.equal(infAllyUids.size, 3);

      const counts = engine.getArmyClassCounts();
      assert.deepEqual(
        counts,
        { total: 8, cavalry: 3, infantry: 4, ranged: 1, flying: 0, heroes: 3 },
        'getArmyClassCounts mismatch'
      );

      const sameSet = (a, b) => a.size === b.size && Array.from(a).every((v) => b.has(v));

      assert.equal(engine.selectArmyByClass('cavalry'), 3);
      assert.ok(sameSet(engine.selectedHeroUids, new Set([hCav.uid])), 'cavalry hero set mismatch');
      assert.ok(sameSet(engine.selectedAllyUids, cavAllyUids), 'cavalry ally set mismatch');

      assert.equal(engine.selectArmyByClass('infantry'), 4);
      assert.ok(sameSet(engine.selectedHeroUids, new Set([hInf.uid])), 'infantry hero set mismatch');
      assert.ok(sameSet(engine.selectedAllyUids, infAllyUids), 'infantry ally set mismatch');

      assert.equal(engine.selectArmyByClass('ranged'), 1);
      assert.ok(sameSet(engine.selectedHeroUids, new Set([hRng.uid])), 'ranged hero set mismatch');
      assert.equal(engine.selectedAllyUids.size, 0, 'ranged must select 0 melee/cav allies');

      assert.equal(engine.selectArmyByClass('heroes'), 3);
      assert.ok(
        sameSet(engine.selectedHeroUids, new Set([hCav.uid, hInf.uid, hRng.uid])),
        'heroes-only selection mismatch'
      );
      assert.equal(engine.selectedAllyUids.size, 0, 'heroes-only must select 0 soldiers');

      assert.equal(engine.selectAllFieldArmy(), 8);
      assert.equal(engine.selectedHeroUids.size, 3);
      assert.equal(engine.selectedAllyUids.size, 5);

      // 12d. Directional Facing (facing === 1 marching East, facing === -1 marching West)
      // Locate an open horizontal playable corridor (>= 5 contiguous dry playable tiles)
      let corridor = null;
      for (let r = 1; r < engine.gridRows - 1 && !corridor; r++) {
        let runStart = -1;
        for (let c = 1; c < engine.gridCols - 1; c++) {
          const t = engine.tiles[r][c];
          const openDry =
            t && t.playable !== false && t.terrain !== 'water' && t.terrain !== 'mountain' && t.occupantKind === 'none';
          if (openDry) {
            if (runStart < 0) runStart = c;
            if (c - runStart + 1 >= 5) {
              corridor = { row: r, westCol: runStart, eastCol: c };
              break;
            }
          } else {
            runStart = -1;
          }
        }
      }
      assert.ok(corridor, 'Expected >= 5-tile horizontal playable corridor for directional facing test');
      const westPt = engine.cellCenter(corridor.row, corridor.westCol);
      const eastPt = engine.cellCenter(corridor.row, corridor.eastCol);

      // Clear distractors so units march cleanly straight East then straight West
      engine.enemies = [];
      engine.rivalHeroes = [];
      engine.rivalBuildings = [];
      engine.guardHounds = [];
      engine.spies = [];
      engine.allies = [];
      engine.heroes = [hCav];
      hCav.x = westPt.x;
      hCav.y = westPt.y;
      hCav.row = corridor.row;
      hCav.col = corridor.westCol;
      hCav.homeRow = corridor.row;
      hCav.homeCol = corridor.westCol;
      hCav.facing = -1;

      engine.spawnAllyUnit('cavalry', corridor.row, westPt.x, 1, westPt.y);
      const marchAlly = engine.allies[0];
      assert.ok(marchAlly);
      marchAlly.facing = -1;

      // March East (dx > 0 -> facing === 1)
      engine.selectAllFieldArmy();
      engine.issueArmyMoveOrder(eastPt.x, eastPt.y, 'move');
      let heroEastObserved = false;
      let allyEastObserved = false;
      for (let f = 0; f < 30; f++) {
        const hx0 = hCav.x;
        const ax0 = marchAlly.x;
        engine.update(0.05);
        if (hCav.x - hx0 > 0.5) {
          assert.equal(hCav.facing, 1, `Hero marching East (dx=${(hCav.x - hx0).toFixed(2)}) must have facing === 1`);
          heroEastObserved = true;
        }
        if (marchAlly.x - ax0 > 0.5) {
          assert.equal(
            marchAlly.facing,
            1,
            `Ally marching East (dx=${(marchAlly.x - ax0).toFixed(2)}) must have facing === 1`
          );
          allyEastObserved = true;
        }
      }
      assert.ok(heroEastObserved && hCav.x > westPt.x + 40 && hCav.facing === 1, 'Hero East march facing failed');
      assert.ok(allyEastObserved && marchAlly.x > westPt.x + 40 && marchAlly.facing === 1, 'Ally East march facing failed');

      // March West (dx < 0 -> facing === -1)
      const hMidX = hCav.x;
      const aMidX = marchAlly.x;
      engine.selectAllFieldArmy();
      engine.issueArmyMoveOrder(westPt.x, westPt.y, 'move');
      let heroWestObserved = false;
      let allyWestObserved = false;
      for (let f = 0; f < 30; f++) {
        const hx0 = hCav.x;
        const ax0 = marchAlly.x;
        engine.update(0.05);
        if (hx0 - hCav.x > 0.5) {
          assert.equal(hCav.facing, -1, `Hero marching West (dx=${(hCav.x - hx0).toFixed(2)}) must have facing === -1`);
          heroWestObserved = true;
        }
        if (ax0 - marchAlly.x > 0.5) {
          assert.equal(
            marchAlly.facing,
            -1,
            `Ally marching West (dx=${(marchAlly.x - ax0).toFixed(2)}) must have facing === -1`
          );
          allyWestObserved = true;
        }
      }
      assert.ok(heroWestObserved && hCav.x < hMidX - 40 && hCav.facing === -1, 'Hero West march facing failed');
      assert.ok(allyWestObserved && marchAlly.x < aMidX - 40 && marchAlly.facing === -1, 'Ally West march facing failed');

      // Enemy directional facing: East (dx > 0 -> facing === 1) and West (dx < 0 -> facing === -1)
      engine.heroes = [];
      engine.allies = [];
      engine.buildings = [];
      engine.rivalBaseUnderAttackTimer = 0;
      engine.aiDiscoveredPlayerBase = false;
      engine.spawnEnemy('cavalry', corridor.row);
      const marchEnemy = engine.enemies[0];
      assert.ok(marchEnemy);
      marchEnemy.aiRole = 'garrison';
      marchEnemy.x = westPt.x;
      marchEnemy.y = westPt.y;
      marchEnemy.row = corridor.row;
      marchEnemy.patrolTargetX = eastPt.x;
      marchEnemy.patrolTargetY = eastPt.y;
      marchEnemy.facing = -1;

      let enemyEastObserved = false;
      for (let f = 0; f < 24; f++) {
        const ex0 = marchEnemy.x;
        engine.update(0.05);
        if (marchEnemy.x - ex0 > 0.5) {
          assert.equal(
            marchEnemy.facing,
            1,
            `Enemy marching East (dx=${(marchEnemy.x - ex0).toFixed(2)}) must have facing === 1`
          );
          enemyEastObserved = true;
        }
      }
      assert.ok(enemyEastObserved && marchEnemy.x > westPt.x + 30 && marchEnemy.facing === 1, 'Enemy East march facing failed');

      // Place enemy at east end of the 5-tile corridor so it has a full ~416px West runway
      marchEnemy.x = eastPt.x;
      marchEnemy.y = eastPt.y;
      marchEnemy.row = corridor.row;
      marchEnemy.patrolTargetX = westPt.x;
      marchEnemy.patrolTargetY = westPt.y;
      marchEnemy.facing = 1;
      const eStartWestX = marchEnemy.x;
      let enemyWestObserved = false;
      for (let f = 0; f < 20; f++) {
        const ex0 = marchEnemy.x;
        engine.update(0.05);
        if (ex0 - marchEnemy.x > 0.5) {
          assert.equal(
            marchEnemy.facing,
            -1,
            `Enemy marching West (dx=${(marchEnemy.x - ex0).toFixed(2)}) must have facing === -1`
          );
          enemyWestObserved = true;
        }
      }
      assert.ok(
        enemyWestObserved && marchEnemy.x < eStartWestX - 30 && marchEnemy.facing === -1,
        `Enemy West march facing failed (observed=${enemyWestObserved}, dx=${(marchEnemy.x - eStartWestX).toFixed(1)}, facing=${marchEnemy.facing})`
      );

      return `7 sea-bound 16x28 maps (${totalDeepSeaVerified} deep_sea, >=65% edges, 100% BFS, 0 void steps), Barracks->Engineer lifecycle + classic compat, 5 class selections & E/W directional facing verified`;
    });

    // ------------------------------------------------------------------
    // 13. v3.5.0 Zero-Moonwalk, PC Zoom Floor, All-Mode RTS, Barracks->Scout/Hound,
    //     Territory Granary Cap, Capture-the-Sovereign, Counter-Recon & 24-Track BGM
    // ------------------------------------------------------------------
    await runCheck(
      '13. v3.5.0 Zero-Moonwalk, Zoom Floor, All-Mode RTS, Granary Cap, Sovereign Capture, Counter-Recon & 24-Track BGM',
      () => {
        const findOpenBuildPlainCells = (count = 6) => {
          const out = [];
          for (let r = 0; r < engine.gridRows && out.length < count; r++) {
            for (let c = 0; c < engine.gridCols && out.length < count; c++) {
              if (r === engine.playerCitadelPos.row && c === engine.playerCitadelPos.col) continue;
              const tile = engine.tiles[r]?.[c];
              if (
                tile &&
                tile.playable !== false &&
                tile.terrain === 'plain' &&
                tile.occupantKind === 'none' &&
                engine.isInPlayerBuildZone(r, c)
              ) {
                out.push({ r, c });
              }
            }
          }
          return out;
        };

        // 13a. Zero-Moonwalk Facing Under Dense Crowd & Knockback + Classic 5-Row All-Mode RTS
        engine.startDevelopmentMode('ai', 'normal', {
          devMapArchetype: 'hanzhong_basin',
          devMapSeed: 0x3501
        });
        engine.systemPaused = false;
        engine.paused = false;
        engine.enemies = [];
        engine.rivalHeroes = [];
        engine.rivalBuildings = [];
        engine.guardHounds = [];
        engine.spies = [];
        engine.heroes = [];
        engine.allies = [];

        let corridor = null;
        for (let r = 1; r < engine.gridRows - 1 && !corridor; r++) {
          let runStart = -1;
          for (let c = 1; c < engine.gridCols - 1; c++) {
            const t = engine.tiles[r][c];
            const openDry =
              t &&
              t.playable !== false &&
              t.terrain !== 'water' &&
              t.terrain !== 'mountain' &&
              t.occupantKind === 'none';
            if (openDry) {
              if (runStart < 0) runStart = c;
              if (c - runStart + 1 >= 5) {
                corridor = { row: r, westCol: runStart, eastCol: c };
                break;
              }
            } else {
              runStart = -1;
            }
          }
        }
        assert.ok(corridor, '13a: expected >= 5-tile horizontal playable corridor');
        const westPt = engine.cellCenter(corridor.row, corridor.westCol);
        const eastPt = engine.cellCenter(corridor.row, corridor.eastCol);

        // Spawn dense 12-soldier pack tightly stacked at westPt -> march East (ZERO moonwalk flips!)
        for (let k = 0; k < 12; k++) {
          const kind = k % 2 === 0 ? 'footman' : 'cavalry';
          engine.spawnAllyUnit(kind, corridor.row, westPt.x + (k % 3) * 2, 1, westPt.y + ((k % 4) - 1.5) * 2);
        }
        for (const a of engine.allies) a.facing = -1;
        engine.selectAllFieldArmy();
        engine.issueArmyMoveOrder(eastPt.x, eastPt.y, 'move');
        for (let f = 0; f < 18; f++) {
          engine.update(0.05);
          if (f >= 2) {
            for (const a of engine.allies) {
              if (a.hp > 0) {
                assert.equal(a.facing, 1, `13a East dense crowd frame ${f}: ally#${a.uid} moonwalked facing=${a.facing}`);
              }
            }
          }
        }
        assert.ok(
          engine.allies.every((a) => a.x > westPt.x + 25 && a.facing === 1),
          '13a: all 12 densely packed soldiers must march East facing +1'
        );

        // Stack all 12 at eastPt -> march West (ZERO moonwalk flips!)
        for (let k = 0; k < engine.allies.length; k++) {
          const a = engine.allies[k];
          a.x = eastPt.x - (k % 3) * 2;
          a.y = eastPt.y + ((k % 4) - 1.5) * 2;
          a.facing = 1;
        }
        engine.selectAllFieldArmy();
        engine.issueArmyMoveOrder(westPt.x, westPt.y, 'move');
        for (let f = 0; f < 18; f++) {
          engine.update(0.05);
          if (f >= 2) {
            for (const a of engine.allies) {
              if (a.hp > 0) {
                assert.equal(a.facing, -1, `13a West dense crowd frame ${f}: ally#${a.uid} moonwalked facing=${a.facing}`);
              }
            }
          }
        }
        assert.ok(
          engine.allies.every((a) => a.x < eastPt.x - 25 && a.facing === -1),
          '13a: all 12 densely packed soldiers must march West facing -1'
        );

        // Knockback immunity: ally engaging enemy on its right stays facing === 1 even after being knocked left
        engine.allies = [];
        engine.enemies = [];
        engine.spawnAllyUnit('footman', corridor.row, westPt.x + 120, 1, westPt.y);
        engine.spawnEnemy('infantry', corridor.row);
        const kbAlly = engine.allies[0];
        const kbEnemy = engine.enemies[0];
        kbAlly.facing = 1;
        kbEnemy.x = kbAlly.x + 28;
        kbEnemy.y = kbAlly.y;
        kbEnemy.row = corridor.row;
        kbAlly.x -= 14; // simulated knockback push opposite to facing
        engine.update(0.05);
        assert.equal(kbAlly.facing, 1, '13a: knockback push while fighting target on right must not flip facing to -1');

        // Classic 5-row Defense Mode All-Mode Mouse+Keyboard RTS + E/W facing obedience
        const hulaoCamp = mod.CAMPAIGNS.find((c) => c.id === 'hulao');
        assert.ok(hulaoCamp);
        engine.startCampaign(hulaoCamp, false);
        engine.systemPaused = false;
        engine.paused = false;
        engine.grain = 5000;
        engine.iron = 2500;
        engine.techLevel = 3;
        engine.enemies = [];
        engine.allies = [];
        engine.heroes = [];

        const classicSlots = [];
        for (let c = engine.gridCols - 2; c >= 2 && classicSlots.length < 2; c--) {
          const t = engine.tiles[2]?.[c];
          if (t && t.terrain === 'plain' && t.occupantKind === 'none' && engine.isInPlayerBuildZone(2, c)) {
            classicSlots.push({ r: 2, c });
          }
        }
        assert.equal(classicSlots.length, 2, '13a: need 2 legal mid-lane plain tiles on hulao');
        engine.selection = { kind: 'hero', id: 'guanyu' };
        assert.equal(engine.placeOnTile(classicSlots[0].r, classicSlots[0].c), true, 'Failed to place guanyu on hulao');
        engine.selection = { kind: 'hero', id: 'zhangfei' };
        assert.equal(engine.placeOnTile(classicSlots[1].r, classicSlots[1].c), true, 'Failed to place zhangfei on hulao');
        const midY = engine.cellCenter(2, classicSlots[0].c).y;
        const startX = engine.cellCenter(2, classicSlots[0].c).x;
        engine.spawnAllyUnit('cavalry', 2, startX, 1, midY);
        engine.spawnAllyUnit('footman', 2, startX + 24, 1, midY);

        assert.equal(engine.isRts2DMap(), false);
        assert.equal(engine.selectAllFieldArmy(), 4, 'Classic Defense selectAllFieldArmy must grab heroes + soldiers');
        assert.equal(engine.selectArmyByClass('cavalry'), 1, 'Classic Defense selectArmyByClass(cavalry) failed');
        assert.equal(engine.selectArmyByClass('heroes'), 2, 'Classic Defense selectArmyByClass(heroes) failed');
        assert.equal(engine.selectAllFieldArmy(), 4);
        assert.equal(engine.saveCustomSquad(1), 4, 'Classic Defense saveCustomSquad(1) failed');
        engine.clearSquadSelection();
        assert.equal(engine.recallCustomSquad(1), 4, 'Classic Defense recallCustomSquad(1) failed');

        // Classic Westward Defend-Base / Attack-Move -> units move West & face -1
        const classicBeforeWest = engine.heroes.map((h) => h.x);
        assert.ok(engine.commandSelectedArmyDefendBase() >= 4, 'Classic Defense commandSelectedArmyDefendBase failed');
        for (let f = 0; f < 28; f++) engine.update(0.05);
        assert.ok(
          engine.heroes.every((h, idx) => h.x < classicBeforeWest[idx] - 25 && h.facing === -1),
          'Classic Defense heroes must march West facing -1 on Shift+D defend_base'
        );
        assert.ok(
          engine.allies.every((a) => a.x < startX - 25 && a.facing === -1),
          'Classic Defense soldiers must march West facing -1 on Shift+D defend_base'
        );

        // Hold (G) & Stance Toggle (V) & Per-Class Quick Order (T)
        assert.ok(engine.commandSelectedArmyHold() >= 4);
        assert.ok(engine.heroes.every((h) => h.cmdMode === 'hold'));
        const toggledStance = engine.cycleSelectedArmyStance();
        assert.ok(
          toggledStance === 'guard' || toggledStance === 'assault',
          `Classic Defense cycleSelectedArmyStance() returned ${toggledStance}`
        );
        engine.triggerTroopQuickOrder('cavalry');

        // Classic Eastward Assault (K) -> never fog-blocked in non-fog classic mode; units march East & face +1
        const classicBeforeEast = engine.heroes.map((h) => h.x);
        const allyBeforeEast = engine.allies.map((a) => a.x);
        assert.ok(engine.commandSelectedArmyAssaultEnemy() >= 4, 'Classic Defense K assault must work without fog discovery');
        for (let f = 0; f < 28; f++) engine.update(0.05);
        assert.ok(
          engine.heroes.some((h, idx) => h.x > classicBeforeEast[idx] + 25 && h.facing === 1),
          'Classic Defense heroes must advance East facing +1 on K assault'
        );
        assert.ok(
          engine.allies.some((a, idx) => a.x > allyBeforeEast[idx] + 25 && a.facing === 1),
          'Classic Defense soldiers must advance East facing +1 on K assault'
        );

        // 13b. PC Camera Full-Cover Min-Zoom Floor (0.82 in 2D RTS, 1.00 in Classic 5-row, max 1.45)
        assert.equal(engine.getMinCameraZoom(), 1.0, 'Classic 5-row min zoom floor must be 1.00');
        engine.setCameraZoom(0.2, 640, 280, true);
        assert.ok(engine.cameraZoom >= 1.0 && engine.targetZoom >= 1.0, 'Classic setCameraZoom(0.2) breached 1.00 floor');
        engine.zoomCameraBy(0.25);
        assert.ok(engine.targetZoom >= 1.0, 'Classic zoomCameraBy(0.25) breached 1.00 floor');
        engine.toggleCameraOverview();
        assert.ok(engine.targetZoom >= 1.0, 'Classic toggleCameraOverview() breached 1.00 floor');

        engine.startDevelopmentMode('ai', 'normal', { devMapArchetype: 'guandu_bend', devMapSeed: 0x3502 });
        assert.equal(engine.getMinCameraZoom(), 0.82, '2D RTS min zoom floor must be 0.82');
        engine.setCameraZoom(0.2, 640, 280, true);
        assert.ok(engine.cameraZoom >= 0.82 && engine.targetZoom >= 0.82, '2D RTS setCameraZoom(0.2) breached 0.82 floor');
        engine.zoomCameraBy(0.25);
        assert.ok(engine.targetZoom >= 0.82, '2D RTS zoomCameraBy(0.25) breached 0.82 floor');
        engine.toggleCameraOverview();
        assert.ok(engine.targetZoom >= 0.82, '2D RTS toggleCameraOverview() breached 0.82 floor');
        engine.setCameraZoom(3.5, 640, 280, true);
        assert.ok(engine.cameraZoom <= 1.45 + 1e-6 && engine.targetZoom <= 1.45 + 1e-6, 'Camera max zoom must clamp at 1.45');

        // 13c. Barracks Prerequisite for Scouts (C), Spies (I) & Guard Hounds (B)
        engine.systemPaused = false;
        engine.paused = false;
        engine.grain = 5000;
        engine.iron = 2500;
        engine.techLevel = 3;
        assert.equal(engine.hasPlayerBarracks(), false);
        assert.equal(engine.getCounterReconSnapshot().playerHounds, 0, 'Dev Mode must start with 0 player Guard Hounds');
        assert.equal(engine.canDeployScout('scout_cavalry').ok, false);
        assert.equal(engine.canDeployScout('scout_cavalry').requiresBarracks, true);
        assert.equal(engine.deployScout('scout_cavalry'), false);
        assert.equal(engine.canDeployScout('scout_infantry').ok, false);
        assert.equal(engine.canDeployScout('scout_infantry').requiresBarracks, true);
        assert.equal(engine.deployScout('scout_infantry'), false);
        assert.equal(engine.canDeployPlayerHound().ok, false);
        assert.equal(engine.canDeployPlayerHound().requiresBarracks, true);
        assert.equal(engine.deployPlayerHound(), false);

        const campSpots = findOpenBuildPlainCells(6);
        assert.ok(campSpots.length >= 5, '13c/d: expected >= 5 open plain cells in player build zone');
        engine.selection = { kind: 'building', id: 'barracks' };
        assert.equal(engine.placeOnTile(campSpots[0].r, campSpots[0].c), true);
        const brks = engine.getPlayerBarracks()[0];
        assert.ok(brks);

        assert.equal(engine.canDeployScout('scout_cavalry').ok, true);
        assert.equal(engine.canDeployScout('scout_infantry').ok, true);
        assert.equal(engine.canDeployPlayerHound().ok, true);
        assert.equal(engine.deployScout('scout_cavalry'), true);
        assert.equal(engine.deployScout('scout_infantry'), true);
        assert.equal(engine.deployPlayerHound(), true);

        const cavSc = engine.spies.find((s) => s.faction === 'player' && s.kind === 'scout_cavalry');
        const infSc = engine.spies.find((s) => s.faction === 'player' && s.kind === 'scout_infantry');
        const pHound = engine.guardHounds.find((h) => (h.side ?? h.faction) === 'player');
        assert.ok(cavSc && infSc && pHound, 'All 3 recon/counter-recon units must spawn after Barracks');
        assert.ok(Math.hypot(cavSc.x - brks.x, cavSc.y - brks.y) <= 130, 'Cavalry scout must spawn near Barracks');
        assert.ok(Math.hypot(infSc.x - brks.x, infSc.y - brks.y) <= 130, 'Stealth spy must spawn near Barracks');
        assert.ok(Math.hypot(pHound.x - brks.x, pHound.y - brks.y) <= 130, 'Guard hound must spawn near Barracks');

        // Selling sole Barracks immediately re-locks Scout/Spy/Hound deployment
        assert.equal(engine.sellBuilding(brks.uid), true);
        engine.scoutCavCooldown = 0;
        engine.spyCooldown = 0;
        engine.houndCooldown = 0;
        assert.equal(engine.canDeployScout('scout_cavalry').requiresBarracks, true);
        assert.equal(engine.canDeployScout('scout_infantry').requiresBarracks, true);
        assert.equal(engine.canDeployPlayerHound().requiresBarracks, true);
        assert.equal(engine.deployScout('scout_cavalry'), false);
        assert.equal(engine.deployScout('scout_infantry'), false);
        assert.equal(engine.deployPlayerHound(), false);

        // 13d. Territory-Based Granary Cap (3 base -> capture 1 territory outpost -> 4 max!)
        assert.ok(
          engine.outposts.length >= 5 && engine.outposts.length <= 6,
          `Expected 5..6 territory outposts on 16x28 map, got ${engine.outposts.length}`
        );
        const capInit = engine.getGranaryCapInfo();
        assert.equal(capInit.baseCap, 3);
        assert.equal(capInit.maxCap, 3);
        assert.equal(capInit.current, 0);
        assert.equal(capInit.canBuildMore, true);

        const granarySpots = findOpenBuildPlainCells(5);
        assert.ok(granarySpots.length >= 4, 'Need >= 4 open build-zone cells for Granary Cap test');
        for (let g = 0; g < 3; g++) {
          engine.selection = { kind: 'building', id: 'granary' };
          assert.equal(engine.placeOnTile(granarySpots[g].r, granarySpots[g].c), true, `Granary #${g + 1} failed`);
        }
        const capFull = engine.getGranaryCapInfo();
        assert.equal(capFull.current, 3);
        assert.equal(capFull.maxCap, 3);
        assert.equal(capFull.canBuildMore, false);
        assert.equal(engine.canPlaceBuilding('granary').ok, false, '4th granary must be blocked at base cap 3');
        engine.selection = { kind: 'building', id: 'granary' };
        assert.equal(engine.placeOnTile(granarySpots[3].r, granarySpots[3].c), false, 'placeOnTile must refuse 4th granary');

        // Capture neutral outpost #0 using a player hero -> raises Granary Cap from 3 to 4!
        const targetOp = engine.outposts[0];
        engine.enemies = [];
        engine.selection = { kind: 'hero', id: 'guanyu' };
        assert.equal(engine.placeOnTile(granarySpots[4].r, granarySpots[4].c), true);
        const capHero = engine.heroes.find((h) => h.defId === 'guanyu');
        assert.ok(capHero);
        capHero.cmdMode = 'hold';
        for (let step = 0; step < 60 && targetOp.owner !== 'player'; step++) {
          capHero.x = targetOp.x;
          capHero.y = targetOp.y;
          engine.update(0.15);
        }
        assert.equal(targetOp.owner, 'player', 'Player hero holding outpost must capture territory');
        const capExpanded = engine.getGranaryCapInfo();
        assert.equal(capExpanded.capturedTerritories, 1);
        assert.equal(capExpanded.territoryBonus, 1);
        assert.equal(capExpanded.maxCap, 4);
        assert.equal(capExpanded.canBuildMore, true);
        engine.selection = { kind: 'building', id: 'granary' };
        assert.equal(engine.placeOnTile(granarySpots[3].r, granarySpots[3].c), true, '4th granary must succeed after capturing 1 territory');
        assert.equal(engine.getGranaryCapInfo().current, 4);
        assert.equal(mod.computeAiGranaryCap(1, 99), 4, 'Symmetric AI granary cap must never exceed 3 + captured');

        // 13e. Capture-the-Sovereign Objective (Citadel 0 HP exposes Sovereign; capture triggers Victory / Defeat)
        engine.startDevelopmentMode('ai', 'normal', { devMapArchetype: 'chibi_shoals', devMapSeed: 0x3505 });
        engine.systemPaused = false;
        engine.paused = false;
        engine.grain = 5000;
        engine.iron = 2500;
        engine.techLevel = 3;

        assert.ok(engine.playerSovereign && engine.enemySovereign, 'Both Sovereigns must exist in 2D RTS');
        assert.equal(engine.playerSovereign.maxHp, 1800);
        assert.equal(engine.enemySovereign.maxHp, 1800);
        assert.equal(engine.playerSovereign.status, 'guarded');
        assert.equal(engine.enemySovereign.status, 'guarded');

        // Enemy Citadel hitting 0 HP exposes Enemy Sovereign in 'vulnerable' WITHOUT premature victory
        engine.enemyFortressHp = 0;
        engine.update(0.05);
        assert.equal(engine.outcome, 'playing', 'Citadel 0 HP must NOT prematurely end match before Sovereign capture');
        assert.equal(engine.enemySovereign.status, 'vulnerable', 'Enemy Sovereign must become vulnerable when Citadel HP === 0');

        // Place 2 player heroes within capture radius of Enemy Sovereign:
        // v3.7.0 Pre-600s breach awards Early Breach Bounty (`破阵重赏`) & retreats Sovereign to 45% HP!
        engine.enemies = [];
        engine.rivalHeroes = [];
        engine.rivalBuildings = [];
        const sovHeroSpots = findOpenBuildPlainCells(2);
        engine.selection = { kind: 'hero', id: 'zhaoyun' };
        assert.equal(engine.placeOnTile(sovHeroSpots[0].r, sovHeroSpots[0].c), true);
        engine.selection = { kind: 'hero', id: 'guanyu' };
        assert.equal(engine.placeOnTile(sovHeroSpots[1].r, sovHeroSpots[1].c), true);
        const preBreachGrain = engine.grain;
        const preBreachIron = engine.iron;
        const preBreachCoins = engine.coins;
        let sawCapturing = false;
        let sawEarlyBreach = false;
        for (let step = 0; step < 65 && !sawEarlyBreach; step++) {
          for (const h of engine.heroes) {
            h.x = engine.enemySovereign.x + 28;
            h.y = engine.enemySovereign.y;
            h.hp = h.maxHp;
            h.cmdMode = 'hold';
          }
          engine.update(0.1);
          if (engine.enemySovereign.status === 'capturing' && engine.enemySovereign.captureProgress > 0) {
            sawCapturing = true;
          }
          if (sawCapturing && engine.enemySovereign.status === 'guarded' && engine.enemySovereign.captureProgress === 0) {
            sawEarlyBreach = true;
          }
        }
        assert.equal(sawCapturing, true, 'Enemy Sovereign must transition through capturing status');
        assert.equal(sawEarlyBreach, true, 'Pre-600s Enemy Sovereign capture must trigger Early Breach Bounty retreat');
        assert.equal(engine.outcome, 'playing', 'Pre-600s breach must NOT prematurely win match');
        assert.equal(engine.enemySovereign.hp, Math.round(engine.enemySovereign.maxHp * 0.45));
        assert.ok(engine.grain >= preBreachGrain + 200, 'Pre-600s breach must grant +200 Grain bounty');
        assert.ok(engine.iron >= preBreachIron + 80, 'Pre-600s breach must grant +80 Iron bounty');
        assert.ok(engine.coins >= preBreachCoins + 150, 'Pre-600s breach must grant +150 Coins bounty');

        // Post-600s (`devMatchElapsedSec >= 600`): capturing Enemy Sovereign triggers immediate Victory!
        // Keep 1 distant enemy unit alive so Total Enemy Elimination does not preempt the Sovereign capture loop.
        engine.spawnEnemy('infantry', engine.playerCitadelPos.row, engine.playerCitadelPos.x, engine.playerCitadelPos.y, 'guard');
        engine.enemies[engine.enemies.length - 1].hp = 9999;
        engine.enemies[engine.enemies.length - 1].maxHp = 9999;
        engine.devMatchElapsedSec = mod.MIN_DEV_VICTORY_SEC + 5;
        engine.enemyFortressHp = 0;
        engine.update(0.05);
        assert.ok(
          engine.enemySovereign.status === 'vulnerable' || engine.enemySovereign.status === 'capturing',
          `Post-600s Enemy Sovereign must reopen to vulnerable/capturing (got ${engine.enemySovereign.status})`
        );
        for (let step = 0; step < 65 && engine.outcome === 'playing'; step++) {
          for (const h of engine.heroes) {
            h.x = engine.enemySovereign.x + 28;
            h.y = engine.enemySovereign.y;
            h.hp = h.maxHp;
            h.cmdMode = 'hold';
          }
          if (engine.enemies[0]) {
            engine.enemies[0].x = engine.playerCitadelPos.x;
            engine.enemies[0].y = engine.playerCitadelPos.y;
            engine.enemies[0].hp = 9999;
          }
          engine.update(0.1);
        }
        assert.equal(engine.enemySovereign.status, 'captured', 'Post-600s Enemy Sovereign must reach captured');
        assert.equal(engine.outcome, 'won', 'Post-600s capturing Enemy Sovereign must immediately trigger Victory');

        // Symmetric Player Sovereign capture -> immediate Defeat (with 1 surviving building so not Total Annihilation)!
        engine.startDevelopmentMode('ai', 'normal', { devMapArchetype: 'jiange_gorge', devMapSeed: 0x3506 });
        engine.systemPaused = false;
        engine.paused = false;
        engine.grain = 2000;
        engine.iron = 1000;
        engine.heroes = [];
        engine.allies = [];
        engine.buildings = [];
        engine.enemies = [];
        const survSlot = findOpenBuildPlainCells(1)[0];
        assert.ok(survSlot, 'Need open plain cell for surviving building during Sovereign capture test');
        engine.selection = { kind: 'building', id: 'granary' };
        assert.equal(engine.placeOnTile(survSlot.r, survSlot.c), true);
        engine.ownHp = 0;
        engine.update(0.05);
        assert.equal(engine.outcome, 'playing', 'Player Citadel 0 HP with surviving camp must expose Player Sovereign without premature defeat');
        assert.equal(engine.playerSovereign.status, 'vulnerable');

        engine.spawnEnemy('infantry', engine.playerCitadelPos.row);
        engine.spawnEnemy('infantry', engine.playerCitadelPos.row);
        for (let step = 0; step < 80 && engine.outcome === 'playing'; step++) {
          for (const e of engine.enemies) {
            e.x = engine.playerSovereign.x + 28;
            e.y = engine.playerSovereign.y;
            e.hp = e.maxHp;
            e.aiRole = 'assault';
          }
          engine.update(0.1);
        }
        assert.equal(engine.playerSovereign.status, 'captured', 'Player Sovereign must reach captured');
        assert.equal(engine.outcome, 'lost', 'Capturing Player Sovereign must immediately trigger Defeat');

        // 13f. Symmetric Recon <-> Counter-Recon (Lv.2 Watchtower 220px reveal, Player Hound +60 coin bounty, Enemy Hound intercept)
        engine.startDevelopmentMode('ai', 'normal', { devMapArchetype: 'yiling_forests', devMapSeed: 0x3507 });
        engine.systemPaused = false;
        engine.paused = false;
        engine.grain = 5000;
        engine.iron = 2500;
        engine.techLevel = 3;
        const crSpots = findOpenBuildPlainCells(3);
        engine.selection = { kind: 'building', id: 'barracks' };
        assert.equal(engine.placeOnTile(crSpots[0].r, crSpots[0].c), true);
        engine.selection = { kind: 'building', id: 'arrow_tower' };
        assert.equal(engine.placeOnTile(crSpots[1].r, crSpots[1].c), true);
        const watchtower = engine.buildings.find((b) => b.defId === 'arrow_tower');
        assert.ok(watchtower);
        watchtower.level = 2;
        assert.equal(engine.deployPlayerHound(), true);

        const crSnap0 = engine.getCounterReconSnapshot();
        assert.ok(crSnap0.playerHounds >= 1, 'Expected >= 1 player hound in CounterReconSnapshot');
        assert.ok(crSnap0.enemyHounds >= 1, 'Expected >= 1 enemy hound in CounterReconSnapshot');
        assert.equal(crSnap0.watchtowerCount, 1, 'Expected watchtowerCount === 1 for Lv.2 arrow_tower');

        // Lv.2 Watchtower 220px auto-reveal of stealth enemy spy
        const stealthSpy = {
          uid: 995501,
          kind: 'scout_infantry',
          faction: 'enemy',
          row: watchtower.row,
          x: watchtower.x + 120,
          y: watchtower.y,
          targetX: watchtower.x,
          targetY: watchtower.y,
          hp: 120,
          maxHp: 120,
          speed: 110,
          visionTiles: 2.5,
          stealth: true,
          detectionProgress: 0,
          infiltrated: false,
          lifeTimer: 30,
          phase: 0,
          facing: -1
        };
        engine.spies.push(stealthSpy);
        engine.update(0.05);
        assert.equal(stealthSpy.stealth, false, 'Lv.2 arrow_tower must immediately reveal stealth enemy spy within 220px');
        assert.equal(stealthSpy.detectionProgress, 1);

        // Player Guard Hound captures enemy spy -> playerInterceptKills++ & +60 coins bounty!
        const playerHound = engine.guardHounds.find((h) => (h.side ?? h.faction) === 'player');
        assert.ok(playerHound);
        const coinsBeforeBounty = engine.coins;
        stealthSpy.x = playerHound.x + 14;
        stealthSpy.y = playerHound.y;
        engine.update(0.05);
        assert.ok(
          engine.getCounterReconSnapshot().playerInterceptKills >= 1,
          'Player Guard Hound must increment playerInterceptKills on spy capture'
        );
        assert.ok(
          engine.coins >= coinsBeforeBounty + 60,
          `Expected >= +60 coin bounty on scout intercept (before=${coinsBeforeBounty}, after=${engine.coins})`
        );

        // Symmetric Enemy Guard Hound captures unescorted player spy -> enemyInterceptKills++!
        const enemyHound = engine.guardHounds.find((h) => (h.side ?? h.faction) === 'enemy');
        assert.ok(enemyHound, 'Expected enemy counter-recon Guard Hound');
        const midOp = engine.outposts[0];
        enemyHound.x = midOp.x;
        enemyHound.y = midOp.y;
        enemyHound.row = midOp.row;
        const lonePlayerSpy = {
          uid: 995502,
          kind: 'scout_infantry',
          faction: 'player',
          row: midOp.row,
          x: midOp.x + 14,
          y: midOp.y,
          targetX: engine.enemyCitadelPos.x,
          targetY: engine.enemyCitadelPos.y,
          hp: 120,
          maxHp: 120,
          speed: 110,
          visionTiles: 3.0,
          stealth: true,
          detectionProgress: 0,
          infiltrated: false,
          lifeTimer: 30,
          phase: 0,
          facing: 1
        };
        engine.spies.push(lonePlayerSpy);
        for (let f = 0; f < 5 && engine.getCounterReconSnapshot().enemyInterceptKills < 1; f++) {
          engine.update(0.05);
        }
        assert.ok(
          engine.getCounterReconSnapshot().enemyInterceptKills >= 1,
          'Enemy Guard Hound must symmetrically intercept lone player spy and increment enemyInterceptKills'
        );

        // 13g. 24-Track Per-Stage Contra-Style BGM Distinctness
        assert.equal(mod.BGM_THEME_LIST.length, 24, `Expected 24 BGM tracks, got ${mod.BGM_THEME_LIST.length}`);
        for (const theme of mod.BGM_THEME_LIST) {
          const label = mod.BGM_THEME_LABELS[theme];
          assert.ok(typeof label === 'string' && label.trim().length > 0, `Missing BGM label for ${theme}`);
          for (const fp of FORBIDDEN_PATTERNS) {
            assert.ok(!fp.regex.test(label), `Forbidden term in BGM label[${theme}]`);
          }
        }
        const resolvedStageTracks = [
          mod.resolveStageBgmTheme({ mode: 'title' }),
          mod.resolveStageBgmTheme({ mode: 'trial' }),
          mod.resolveStageBgmTheme({ mode: 'pvp' }),
          ...['hulao', 'bowang', 'changban', 'chibi', 'sandbox', 'endless'].map((campaignId) =>
            mod.resolveStageBgmTheme({ mode: 'defense', campaignId })
          ),
          ...['hefei_215', 'chencang_228', 'fancheng_219', 'xicheng_228'].map((siegeId) =>
            mod.resolveStageBgmTheme({ mode: 'siege', siegeId })
          ),
          ...mod.CONCRETE_DEV_MAP_ARCHETYPES.map((devArchetype) =>
            mod.resolveStageBgmTheme({ mode: 'development', devArchetype })
          )
        ];
        assert.equal(
          new Set(resolvedStageTracks).size,
          resolvedStageTracks.length,
          `Every stage/siege/dev-map must map to a distinct BGM track (got ${new Set(resolvedStageTracks).size}/${resolvedStageTracks.length})`
        );

        return `dense-crowd 0-moonwalk + classic 5-row RTS, 0.82/1.00 zoom floor, Barracks->Scout/Hound gate, 3->4 Granary Cap, Sovereign Win/Loss, Watchtower/Hound counter-recon & 24-track (${resolvedStageTracks.length} unique stages) BGM verified`;
      }
    );

    // ------------------------------------------------------------------
    // 14. v3.6.0 Epic 16x28 Bridges, Flying Sky-Kites, 12/12 Hero R->L Facing,
    //     Asymmetric Mandates & 3-Faction Diplomacy
    // ------------------------------------------------------------------
    await runCheck(
      '14. v3.6.0 16x28 Destructible Bridges, Flying Sky-Kites, 12/12 Hero R->L Facing, Mandates & Diplomacy',
      () => {
        const findOpenBuildPlainCells = (count = 5) => {
          const out = [];
          for (let r = 0; r < engine.gridRows && out.length < count; r++) {
            for (let c = 0; c < engine.gridCols && out.length < count; c++) {
              if (r === engine.playerCitadelPos.row && c === engine.playerCitadelPos.col) continue;
              const tile = engine.tiles[r]?.[c];
              if (
                tile &&
                tile.playable !== false &&
                tile.terrain === 'plain' &&
                tile.occupantKind === 'none' &&
                engine.isInPlayerBuildZone(r, c)
              ) {
                out.push({ r, c });
              }
            }
          }
          return out;
        };

        const isGroundReachable = (startPos, goalPos) => {
          const rows = engine.gridRows;
          const cols = engine.gridCols;
          const vis = Array.from({ length: rows }, () => new Array(cols).fill(false));
          const q = [[startPos.row, startPos.col]];
          vis[startPos.row][startPos.col] = true;
          for (let qi = 0; qi < q.length; qi++) {
            const [r, c] = q[qi];
            if (r === goalPos.row && c === goalPos.col) return true;
            for (const [dr, dc] of [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1]
            ]) {
              const nr = r + dr;
              const nc = c + dc;
              if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || vis[nr][nc]) continue;
              const tile = engine.tiles[nr]?.[nc];
              if (!tile || tile.playable === false || tile.terrain === 'mountain') continue;
              const br = engine.getBridgeAtCell(nr, nc);
              if (br && br.state !== 'intact' && br.state !== 'damaged') continue;
              vis[nr][nc] = true;
              q.push([nr, nc]);
            }
          }
          return false;
        };

        // 14a. Epic 16x28 Continent + Destructible & Engineer-Repairable Bridges
        engine.startDevelopmentMode('ai', 'normal', {
          devMapArchetype: 'chibi_shoals',
          devMapSeed: 0x3601
        });
        engine.systemPaused = false;
        engine.paused = false;
        engine.grain = 6000;
        engine.iron = 3000;
        engine.techLevel = 3;

        assert.equal(engine.gridRows, 16);
        assert.equal(engine.gridCols, 28);
        assert.equal(engine.worldHeight, 1660);
        assert.equal(engine.worldWidth, 3368);
        assert.ok(engine.bridges.length >= 3 && engine.bridges.length <= 4, `Expected 3..4 bridges, got ${engine.bridges.length}`);
        assert.ok(engine.outposts.length >= 5 && engine.outposts.length <= 6, `Expected 5..6 outposts, got ${engine.outposts.length}`);
        assert.equal(
          isGroundReachable(engine.playerCitadelPos, engine.enemyCitadelPos),
          true,
          '14a: enemyCitadelPos must be ground-reachable with bridges intact'
        );

        const br0 = engine.bridges[0];
        assert.equal(br0.hp, 900);
        assert.equal(br0.state, 'intact');
        assert.equal(engine.getBridgeAtCell(br0.row, br0.col)?.id, br0.id);
        assert.equal(engine.getBridgeAtWorld(br0.x, br0.y)?.id, br0.id);

        // Place a ground soldier directly on br0 before destroying it -> must safely evacuate to riverbank!
        engine.allies = [];
        engine.enemies = [];
        engine.spawnAllyUnit('footman', br0.row, br0.x, 1, br0.y);
        const evacSoldier = engine.allies[0];
        assert.ok(evacSoldier);

        assert.equal(engine.damageBridge(br0.id, 400, 'player'), true);
        assert.equal(br0.state, 'damaged', 'Bridge below 65% HP must transition to damaged');

        // Destroy ALL bridges -> br0 destroyed, soldier safely evacuated, ground BFS across river SEVERED!
        for (const br of engine.bridges) {
          engine.damageBridge(br.id, 1200, 'player');
          assert.equal(br.state, 'destroyed', `Bridge ${br.id} must be destroyed at 0 HP`);
          assert.equal(br.hp, 0);
        }
        const evacCell = engine.worldToCell(evacSoldier.x, evacSoldier.y);
        assert.ok(evacCell, 'Evacuated soldier must remain inside world bounds');
        assert.ok(
          !(evacCell.row === br0.row && evacCell.col === br0.col),
          'Soldier standing on collapsed bridge must be evacuated off the destroyed deck'
        );
        assert.ok(
          engine.tiles[evacCell.row]?.[evacCell.col]?.playable !== false,
          'Evacuated soldier must land on a passable riverbank tile'
        );
        assert.equal(
          isGroundReachable(engine.playerCitadelPos, engine.enemyCitadelPos),
          false,
          '14a: destroying ALL bridges must sever ground BFS across the river'
        );

        // Build Barracks (spawns 1st Engineer) & orderRepairBridge(br0.id) -> Engineer walks to bank & restores bridge!
        const bSpots = findOpenBuildPlainCells(4);
        assert.ok(bSpots.length >= 3, '14a/b: need >= 3 open camp cells');
        engine.selection = { kind: 'building', id: 'barracks' };
        assert.equal(engine.placeOnTile(bSpots[0].r, bSpots[0].c), true);

        const grainPreRep = engine.grain;
        const ironPreRep = engine.iron;
        assert.equal(engine.orderRepairBridge(br0.id), true, 'orderRepairBridge must succeed with idle Engineer');
        assert.equal(engine.grain, grainPreRep - mod.BRIDGE_REPAIR_GRAIN);
        assert.equal(engine.iron, ironPreRep - mod.BRIDGE_REPAIR_IRON);

        // Move the dispatched Engineer near the bridge bank so headless repair completes rapidly
        const repEng = engine.artisans.find((a) => a.uid === br0.repairingArtisanUid);
        assert.ok(repEng, 'Engineer must be assigned to repairingArtisanUid');
        let sawRepairing = false;
        for (let step = 0; step < 260 && br0.state !== 'intact'; step++) {
          engine.update(0.15);
          if (br0.state === 'repairing') sawRepairing = true;
        }
        assert.equal(sawRepairing, true, 'Bridge must pass through repairing state');
        assert.equal(br0.state, 'intact', 'Engineer must restore destroyed bridge to intact');
        assert.equal(br0.hp, br0.maxHp);
        assert.equal(
          isGroundReachable(engine.playerCitadelPos, engine.enemyCitadelPos),
          true,
          '14a: repairing br0 must restore ground BFS reachability across the river'
        );

        // 14b. Ancient Flying War Kites (天工火鸢): Barracks+Foundry gate, Cap 3, Alt+5, Over-Water Flight & Anti-Air
        engine.startDevelopmentMode('ai', 'normal', {
          devMapArchetype: 'guandu_bend',
          devMapSeed: 0x3602
        });
        engine.systemPaused = false;
        engine.paused = false;
        engine.grain = 6000;
        engine.iron = 3000;
        engine.techLevel = 3;
        engine.enemies = [];
        engine.rivalHeroes = [];
        engine.rivalBuildings = [];
        engine.allies = [];

        const fCap0 = engine.getFlyingCapInfo();
        assert.equal(fCap0.unlocked, false);
        assert.equal(fCap0.requiresBarracks, true);
        assert.equal(fCap0.requiresFoundry, true);
        assert.equal(engine.recruitSkyKite(), false, 'sky_kite must be blocked before Barracks + Foundry');

        const kiteSpots = findOpenBuildPlainCells(5);
        assert.ok(kiteSpots.length >= 4);
        engine.selection = { kind: 'building', id: 'barracks' };
        assert.equal(engine.placeOnTile(kiteSpots[0].r, kiteSpots[0].c), true);
        assert.equal(engine.getFlyingCapInfo().requiresBarracks, false);
        assert.equal(engine.getFlyingCapInfo().requiresFoundry, true);
        assert.equal(engine.recruitSkyKite(), false, 'sky_kite must stay blocked until Iron Foundry is also built');

        engine.selection = { kind: 'building', id: 'foundry' };
        assert.equal(engine.placeOnTile(kiteSpots[1].r, kiteSpots[1].c), true);
        assert.equal(engine.hasPlayerFoundry(), true);
        assert.equal(engine.getFlyingCapInfo().unlocked, true);

        // Recruit 3 Sky War Kites -> 4th must be hard-blocked at cap 3!
        assert.equal(engine.recruitSkyKite(), true, 'Sky Kite #1 failed');
        assert.equal(engine.recruitSkyKite(), true, 'Sky Kite #2 failed');
        assert.equal(engine.recruitSkyKite(), true, 'Sky Kite #3 failed');
        assert.equal(engine.getFlyingCapInfo().current, 3);
        assert.equal(engine.getFlyingCapInfo().maxCap, 3);
        assert.equal(engine.recruitSkyKite(), false, '4th Sky Kite must be refused at hard cap 3');

        // Alt+5 selectArmyByClass('flying') & getArmyClassCounts().flying
        assert.equal(engine.selectArmyByClass('flying'), 3, "selectArmyByClass('flying') must select all 3 sky_kites");
        assert.equal(engine.getArmyClassCounts().flying, 3);
        const kites = engine.allies.filter((a) => a.kind === 'sky_kite');
        assert.equal(kites.length, 3);
        assert.ok(kites.every((k) => k.isFlying === true && k.altitude === 52));

        // Destroy ALL bridges -> Sky Kite flies straight over destroyed bridge & deep_water river!
        for (const br of engine.bridges) engine.damageBridge(br.id, 1200, 'player');
        const hBridge = engine.bridges.find((b) => b.orientation === 'h') ?? engine.bridges[0];
        const flyer = kites[0];
        flyer.x = hBridge.x - 130;
        flyer.y = hBridge.y;
        engine.selectArmyByClass('flying');
        engine.issueArmyMoveOrder(hBridge.x + 160, hBridge.y, 'move');
        for (let f = 0; f < 45; f++) engine.update(0.05);
        assert.ok(
          flyer.x > hBridge.x + 30,
          `Sky Kite must fly unobstructed over destroyed bridge & deep_water (x=${flyer.x.toFixed(1)}, bridgeX=${hBridge.x})`
        );

        // Anti-Air Counterplay: Ground melee CANNOT damage sky_kite; arrow_tower & ranged hero DO shoot down enemy_sky_kite!
        engine.allies = [flyer];
        engine.enemies = [];
        flyer.hp = flyer.maxHp;
        flyer.cmdMode = 'hold';
        flyer.x = engine.playerCitadelPos.x;
        flyer.y = engine.playerCitadelPos.y;
        engine.spawnEnemy('infantry', engine.playerCitadelPos.row, flyer.x + 12, flyer.y, 'assault');
        engine.spawnEnemy('infantry', engine.playerCitadelPos.row, flyer.x - 12, flyer.y, 'assault');
        for (let f = 0; f < 25; f++) engine.update(0.05);
        assert.equal(flyer.hp, flyer.maxHp, 'Ground melee enemies must NOT damage flying sky_kite');

        // Player arrow_tower + ranged hero huangzhong shoot down enemy_sky_kite!
        engine.allies = [];
        engine.enemies = [];
        engine.selection = { kind: 'building', id: 'arrow_tower' };
        assert.equal(engine.placeOnTile(kiteSpots[2].r, kiteSpots[2].c), true);
        engine.selection = { kind: 'hero', id: 'huangzhong' };
        assert.equal(engine.placeOnTile(kiteSpots[3].r, kiteSpots[3].c), true);
        const aaTower = engine.buildings.find((b) => b.defId === 'arrow_tower');
        assert.ok(aaTower);
        engine.spawnEnemy('enemy_sky_kite', aaTower.row, aaTower.x + 95, aaTower.y, 'assault');
        const enemyKite = engine.enemies.find((e) => e.kind === 'enemy_sky_kite');
        assert.ok(enemyKite && enemyKite.isFlying === true, 'enemy_sky_kite must spawn with isFlying === true');
        const enemyKiteInitHp = enemyKite.hp;
        for (let f = 0; f < 50 && enemyKite.hp > 0; f++) {
          enemyKite.x = aaTower.x + 95;
          enemyKite.y = aaTower.y;
          engine.update(0.05);
        }
        assert.ok(
          enemyKite.hp < enemyKiteInitHp,
          `Anti-air arrow_tower & ranged hero must damage enemy_sky_kite (hp=${enemyKite.hp}/${enemyKiteInitHp})`
        );

        // 14c. 12/12 Hero Right-to-Left Attack Facing + East-Spawn Default Facing (-1)
        let eastSeed = 1;
        for (let s = 1; s <= 64; s++) {
          const probe = mod.generateDevBattleMap('jiange_gorge', (s * 3571 + 29) & 0xffff);
          if (probe.playerSpawn.col >= 20) {
            eastSeed = (s * 3571 + 29) & 0xffff;
            break;
          }
        }
        engine.startDevelopmentMode('ai', 'normal', {
          devMapArchetype: 'jiange_gorge',
          devMapSeed: eastSeed
        });
        assert.ok(engine.playerCitadelPos.col >= 20, '14c: expected East-half player spawn');
        engine.systemPaused = false;
        engine.paused = false;
        engine.techLevel = 3;

        const allHeroIds = [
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
        const eastSlot = findOpenBuildPlainCells(1)[0];
        assert.ok(eastSlot, '14c: need open East-half camp plain cell');

        for (const hid of allHeroIds) {
          engine.heroes = [];
          engine.enemies = [];
          engine.allies = [];
          engine.grain = 10000;
          engine.iron = 5000;
          engine.tiles[eastSlot.r][eastSlot.c].occupantKind = 'none';
          engine.tiles[eastSlot.r][eastSlot.c].occupantId = null;
          engine.selection = { kind: 'hero', id: hid };
          assert.equal(engine.placeOnTile(eastSlot.r, eastSlot.c), true, `14c: failed to place hero ${hid}`);
          const h = engine.heroes[0];
          assert.equal(h.facing, -1, `14c: East-spawn hero ${hid} must default to facing === -1`);

          // Force facing +1, spawn target strictly to the LEFT -> attack tick must flip facing to -1!
          h.facing = 1;
          h.attackTimer = 0;
          engine.spawnEnemy('infantry', eastSlot.r, h.x - 46, h.y, 'assault');
          const dummy = engine.enemies[0];
          dummy.hp = 8000;
          dummy.maxHp = 8000;
          for (let f = 0; f < 10; f++) {
            dummy.x = h.x - 46;
            dummy.y = h.y;
            engine.update(0.05);
          }
          assert.equal(
            h.facing,
            -1,
            `14c: hero ${hid} attacking enemy on its LEFT must have facing === -1 (got ${h.facing})`
          );
        }

        // 14d. 3 Distinct Asymmetric Mandates (天命任务) & 3-Faction Diplomacy (合纵连横)
        for (let s = 1; s <= 6; s++) {
          engine.setPreferredMandate('random');
          engine.startDevelopmentMode('ai', 'normal', {
            devMapArchetype: 'hanzhong_basin',
            devMapSeed: (0x4100 + s * 313) & 0xffff
          });
          const list = engine.getFactionMandates();
          assert.equal(list.length, 3, 'Expected 3 factions (player, wei, wu)');
          assert.equal(
            new Set(list.map((m) => m.mandate)).size,
            3,
            `Seed ${s}: player/wei/wu must receive 3 DISTINCT mandates`
          );
        }

        // Explicit Peacekeeper mandate + Gift + Truce + Alliance + Player Mandate Victory
        engine.setPreferredMandate('peacekeeper');
        engine.startDevelopmentMode('ai', 'normal', {
          devMapArchetype: 'yiling_forests',
          devMapSeed: 0x3608
        });
        engine.systemPaused = false;
        engine.paused = false;
        engine.grain = 3000;
        engine.coins = 500;
        const pMandate = engine.getPlayerMandate();
        assert.ok(pMandate && pMandate.mandate === 'peacekeeper');
        assert.notEqual(engine.factionMandates.wei.mandate, 'peacekeeper');
        assert.notEqual(engine.factionMandates.wu.mandate, 'peacekeeper');

        const wuGw0 = engine.factionMandates.wu.goodwill;
        assert.equal(engine.sendDiplomaticGift('wu'), true, 'sendDiplomaticGift(wu) failed');
        assert.equal(engine.factionMandates.wu.goodwill, Math.min(100, wuGw0 + mod.DIPLOMACY_CONFIG.giftGoodwill));

        assert.equal(engine.proposeTruce('wei'), true, 'proposeTruce(wei) failed');
        assert.equal(engine.factionMandates.wei.relation, 'truce');
        assert.equal(engine.isWeiHostile(), false, 'Active truce must halt Wei hostility');
        for (let f = 0; f < 20; f++) engine.update(0.05);
        assert.ok(
          engine.factionMandates.player.peaceSeconds > 0.5,
          `Peacekeeper peaceSeconds must increment during truce (got ${engine.factionMandates.player.peaceSeconds})`
        );

        // Raise Wu goodwill >= 60 & forge Alliance
        while (engine.factionMandates.wu.goodwill < mod.DIPLOMACY_CONFIG.allianceMinGoodwill) {
          assert.equal(engine.sendDiplomaticGift('wu'), true);
        }
        assert.equal(engine.proposeAlliance('wu'), true, 'proposeAlliance(wu) must succeed at goodwill >= 60');
        assert.equal(engine.factionMandates.wu.relation, 'allied');

        // Completing Player Mandate after 10:00 (v3.7.0 targets: 600s peace, 5 strongholds, 100 pop) triggers Victory
        assert.equal(mod.MANDATE_DEFS.conqueror.targetValue, 5, 'v3.7.0 Conqueror target must be 5 strongholds');
        engine.factionMandates.player.peaceSeconds = 600;
        engine.devMatchElapsedSec = mod.MIN_DEV_VICTORY_SEC + 5;
        engine.update(0.05);
        assert.equal(engine.factionMandates.player.completed, true);
        assert.equal(engine.outcome, 'won', 'Completing Player Mandate after 10:00 must trigger Victory');

        // Allied Coalition Victory (Allied Wu completes mandate after 10:00 -> Player wins!)
        engine.setPreferredMandate('sovereign_hunt');
        engine.startDevelopmentMode('ai', 'normal', {
          devMapArchetype: 'qishan_ridge',
          devMapSeed: 0x3609
        });
        engine.systemPaused = false;
        engine.paused = false;
        engine.grain = 3000;
        engine.factionMandates.wu.goodwill = 70;
        assert.equal(engine.proposeAlliance('wu'), true);
        engine.factionMandates.wu.mandate = 'prosperity';
        engine.factionMandates.wu.population = 100;
        engine.devMatchElapsedSec = mod.MIN_DEV_VICTORY_SEC + 5;
        engine.update(0.05);
        assert.equal(engine.factionMandates.wu.completed, true);
        assert.equal(engine.outcome, 'won', 'Allied Wu completing its Mandate after 10:00 must trigger Allied Coalition Victory');

        // Un-Allied Rival Mandate completion after 10:00 -> Defeat!
        engine.setPreferredMandate('sovereign_hunt');
        engine.startDevelopmentMode('ai', 'normal', {
          devMapArchetype: 'qishan_ridge',
          devMapSeed: 0x360a
        });
        engine.systemPaused = false;
        engine.paused = false;
        assert.notEqual(engine.factionMandates.wu.relation, 'allied');
        engine.factionMandates.wu.mandate = 'prosperity';
        engine.factionMandates.wu.population = 100;
        engine.devMatchElapsedSec = mod.MIN_DEV_VICTORY_SEC + 5;
        engine.update(0.05);
        assert.equal(engine.factionMandates.wu.completed, true);
        assert.equal(engine.outcome, 'lost', 'Un-allied rival completing its Mandate first after 10:00 must trigger Defeat');

        // Restore default mandate preference
        engine.setPreferredMandate('random');

        return '16x28 bridges (destroy/evacuate/sever/repair), Sky-Kites (tech/3-cap/Alt+5/flight/anti-air), 12/12 Hero R->L facing, 3 distinct mandates & diplomacy Win/Coalition/Defeat verified';
      }
    );

    // ------------------------------------------------------------------
    // 15. v3.6.1 Custom Player Sovereign Name, Sanitization, Persistence & P2P Sync
    // ------------------------------------------------------------------
    await runCheck(
      '15. v3.6.1 Custom Player Sovereign Name, Sanitization, Persistence & P2P Sync',
      () => {
        // Ensure clean starting state (no saved custom lord name, zh-CN locale)
        mod.setLocale('zh-CN');
        mod.saveStore.setPlayerLordName('');
        assert.equal(mod.saveStore.getPlayerLordName(), '');

        const engine = new mod.GameEngine();
        engine.setFallbackAccountLordName('');

        // 15a. Default neutral Lord Name (ZH & EN, strictly NOT hardcoded historical ruler)
        engine.startDevelopmentMode('ai', 'normal', {
          devMapArchetype: 'hanzhong_basin',
          devMapSeed: 0x3610
        });
        assert.equal(engine.getPlayerLordName(), mod.DEFAULT_PLAYER_LORD_NAME_ZH);
        assert.equal(engine.getPlayerLordName(), '无双主公');
        assert.ok(engine.playerSovereign, '15a: playerSovereign must exist in 2D RTS');
        assert.equal(engine.playerSovereign.name, '无双主公');
        assert.notEqual(engine.playerSovereign.name, '刘备', '15a: default sovereign must NOT be hardcoded 刘备');
        assert.equal(engine.factionMandates.player.nameZh, '无双主公（我方）');

        // English default ('Warlord')
        mod.setLocale('en-US');
        assert.equal(engine.getPlayerLordName(), mod.DEFAULT_PLAYER_LORD_NAME_EN);
        assert.equal(engine.getPlayerLordName(), 'Warlord');
        engine.startDevelopmentMode('ai', 'normal', {
          devMapArchetype: 'hanzhong_basin',
          devMapSeed: 0x3610
        });
        assert.equal(engine.playerSovereign.name, 'Warlord');
        assert.equal(engine.factionMandates.player.nameEn, 'Warlord (You)');
        assert.equal(mod.t('lordName.defaultName'), 'Warlord');
        assert.ok(mod.t('lordName.savedToast', { name: 'Warlord' }).includes('Warlord'));

        // Switch back to zh-CN
        mod.setLocale('zh-CN');
        engine.startDevelopmentMode('ai', 'normal', {
          devMapArchetype: 'hanzhong_basin',
          devMapSeed: 0x3610
        });
        assert.equal(engine.playerSovereign.name, '无双主公');
        assert.equal(mod.t('lordName.defaultName'), '无双主公');
        assert.ok(mod.t('lordName.savedToast', { name: '逍遥侯' }).includes('逍遥侯'));

        // 15b. Fallback account nickname takes effect when no custom name is saved
        engine.setFallbackAccountLordName('星海将军');
        assert.equal(engine.getPlayerLordName(), '星海将军');
        assert.equal(engine.playerSovereign.name, '星海将军');
        assert.equal(engine.factionMandates.player.nameZh, '星海将军（我方）');

        // Fallback sanitization strips HTML tags cleanly
        engine.setFallbackAccountLordName('  <b>星海将军</b>  ');
        assert.equal(engine.getPlayerLordName(), '星海将军');

        // 15c. Custom name HTML sanitization, live Sovereign/Mandate update, persistence & fallback override
        const sanitized = engine.setPlayerLordName('<b>逍遥侯</b>');
        assert.equal(sanitized, '逍遥侯');
        assert.equal(engine.getPlayerLordName(), '逍遥侯');
        assert.equal(engine.playerLordName, '逍遥侯');
        assert.equal(engine.playerSovereign.name, '逍遥侯');
        assert.equal(engine.factionMandates.player.nameZh, '逍遥侯（我方）');
        assert.equal(engine.factionMandates.player.nameEn, '逍遥侯 (You)');
        assert.equal(mod.saveStore.getPlayerLordName(), '逍遥侯');
        assert.equal(mod.saveStore.data.playerLordName, '逍遥侯');

        // Custom name strictly overrides account fallback
        engine.setFallbackAccountLordName('另一昵称');
        assert.equal(engine.getPlayerLordName(), '逍遥侯');
        assert.equal(engine.playerSovereign.name, '逍遥侯');

        // JSON backup export/import round-trip preserves playerLordName
        const exportedJson = mod.exportSaveJsonFileContent();
        mod.saveStore.setPlayerLordName('');
        assert.equal(mod.saveStore.getPlayerLordName(), '');
        const importRes = mod.importSaveJsonFileContent(exportedJson);
        assert.equal(importRes.ok, true, '15c: save JSON round-trip must succeed');
        assert.equal(mod.saveStore.getPlayerLordName(), '逍遥侯', '15c: playerLordName must survive JSON round-trip');

        // 20-char name clamps strictly to <= 12 Unicode code points
        const raw20 = '一二三四五六七八九十甲乙丙丁戊己庚辛壬癸';
        assert.equal(Array.from(raw20).length, 20);
        const clamped = engine.setPlayerLordName(raw20, { silent: true });
        assert.equal(Array.from(clamped).length, mod.MAX_PLAYER_LORD_NAME_LEN);
        assert.equal(clamped, '一二三四五六七八九十甲乙');
        assert.equal(engine.playerSovereign.name, clamped);
        assert.equal(mod.saveStore.getPlayerLordName(), clamped);

        // Clearing custom name falls back cleanly to account nickname -> default
        assert.equal(engine.setPlayerLordName('   ', { silent: true }), '另一昵称');
        assert.equal(mod.saveStore.getPlayerLordName(), '');
        assert.equal(engine.playerSovereign.name, '另一昵称');
        engine.setFallbackAccountLordName('');
        assert.equal(engine.getPlayerLordName(), '无双主公');
        assert.equal(engine.playerSovereign.name, '无双主公');

        // 15d. P2P Sync: getLocalPeerState().lordName -> receiveRemoteState() -> remote enemySovereign.name
        engine.setPlayerLordName('逍遥侯', { silent: true });
        engine.startDevelopmentMode('p2p_host', 'normal', {
          devMapArchetype: 'hanzhong_basin',
          devMapSeed: 0x3611
        });
        let pushedSync = null;
        engine.onSyncPvpState = (pkt) => {
          pushedSync = pkt;
        };
        const updatedHostName = engine.setPlayerLordName('沧海霸主', { silent: true });
        assert.equal(updatedHostName, '沧海霸主');
        assert.ok(pushedSync, '15d: setPlayerLordName in online PvP must push onSyncPvpState');
        assert.equal(pushedSync.lordName, '沧海霸主');
        assert.equal(mod.isPeerStateSync(pushedSync), true);

        const hostSync = engine.getLocalPeerState();
        assert.equal(hostSync.lordName, '沧海霸主');
        assert.equal(mod.isPeerStateSync(hostSync), true);

        const guestEngine = new mod.GameEngine();
        guestEngine.startDevelopmentMode('p2p_guest', 'normal', {
          devMapArchetype: 'hanzhong_basin',
          devMapSeed: 0x3611
        });
        assert.ok(guestEngine.enemySovereign, '15d: guest enemySovereign must exist');
        assert.notEqual(guestEngine.enemySovereign.name, '沧海霸主');

        guestEngine.receiveRemoteState(hostSync);
        assert.equal(
          guestEngine.enemySovereign.name,
          '沧海霸主',
          '15d: receiveRemoteState must update remote enemySovereign.name'
        );
        assert.equal(guestEngine.factionMandates.wei.nameZh, '沧海霸主（敌方）');
        assert.equal(guestEngine.factionMandates.wei.nameEn, '沧海霸主 (Rival)');

        // Dirty incoming P2P lordName is sanitized defensively
        guestEngine.receiveRemoteState({
          ...hostSync,
          lordName: '<b>铁血都督</b>'
        });
        assert.equal(guestEngine.enemySovereign.name, '铁血都督');
        assert.equal(mod.sanitizePeerLordName('<i>南蛮王</i>'), '南蛮王');

        // ClientCommand 'ready' packet lordName validation
        assert.equal(
          mod.isClientCommand({ type: 'ready', playerName: '沧海霸主', lordName: '沧海霸主' }),
          true
        );
        assert.equal(
          mod.isClientCommand({ type: 'ready', lordName: 12345 }),
          false
        );

        // Clean up global save/locale state
        mod.setLocale('zh-CN');
        engine.setFallbackAccountLordName('');
        mod.saveStore.setPlayerLordName('');

        return 'default neutral name (无双主公/Warlord != 刘备), account fallback, HTML sanitization, 12-char clamp, saveStore JSON round-trip & P2P enemySovereign sync verified';
      }
    );

    // ------------------------------------------------------------------
    // 16. v3.7.0 Opening Charter, 10-Min Victory Gate, Inter-Faction
    //     Dependencies, Elimination Defeat & 5 Dynamic World Events
    // ------------------------------------------------------------------
    await runCheck(
      '16. v3.7.0 Opening Charter, 10-Min Victory Gate, Inter-Faction Dependencies, Elimination Defeat & World Events',
      () => {
        const eng = new mod.GameEngine();

        // 16a. Opening Victory Charter & 3-Phase Progression
        eng.setPreferredMandate('peacekeeper');
        eng.startDevelopmentMode('ai', 'normal', {
          devMapArchetype: 'hanzhong_basin',
          devMapSeed: 0x3701
        });
        eng.systemPaused = false;
        eng.paused = false;
        assert.equal(eng.openingCharterPending, true, '16a: openingCharterPending must be true on Dev launch');
        assert.equal(eng.devMatchElapsedSec, 0);
        assert.equal(eng.devPhaseIndex, 1);
        assert.equal(eng.devVictoryUnlockedAnnounced, false);

        const briefing = eng.getDevVictoryBriefing();
        assert.equal(briefing.minVictorySec, 600);
        assert.equal(briefing.victoryUnlocked, false);
        assert.equal(briefing.remainingLockSec, 600);
        assert.equal(briefing.phaseIndex, 1);
        assert.equal(briefing.phaseNameZh, '前期·拓荒筑营');
        assert.equal(briefing.dependencies.length, 3, '16a: expected 3 live inter-faction dependency links');
        assert.ok(briefing.defeatRulesZh.length >= 3, '16a: defeatRulesZh must list >= 3 rules');
        assert.ok(briefing.defeatRulesEn.length >= 3, '16a: defeatRulesEn must list >= 3 rules');
        assert.equal(briefing.playerMandate.mandate, 'peacekeeper');
        assert.equal(briefing.playerMandate.requiresAlliance, true);

        eng.dismissOpeningCharter();
        assert.equal(eng.openingCharterPending, false, '16a: dismissOpeningCharter must clear pending flag');

        // Phase transitions (210s -> Phase 2, 420s -> Phase 3, 600s -> Unlocked)
        eng.devMatchElapsedSec = 211;
        eng.update(0.05);
        assert.equal(eng.devPhaseIndex, 2);
        eng.devMatchElapsedSec = 421;
        eng.update(0.05);
        assert.equal(eng.devPhaseIndex, 3);
        eng.devMatchElapsedSec = 601;
        eng.update(0.05);
        assert.equal(eng.devVictoryUnlockedAnnounced, true);
        assert.equal(eng.getDevVictoryBriefing().victoryUnlocked, true);
        assert.equal(eng.getDevVictoryBriefing().remainingLockSec, 0);

        // 16b. Strict >= 600s Victory Gate (Mandate 100% holds before 600s, finalizes at >= 600s)
        eng.setPreferredMandate('conqueror');
        eng.startDevelopmentMode('ai', 'normal', {
          devMapArchetype: 'guandu_bend',
          devMapSeed: 0x3702
        });
        eng.dismissOpeningCharter();
        eng.systemPaused = false;
        eng.paused = false;
        assert.equal(eng.factionMandates.player.targetValue, 5);
        assert.ok(eng.outposts.length >= 5, '16b: 16x28 map must have >= 5 strongholds for Conqueror mandate');
        for (let i = 0; i < 5; i++) {
          eng.outposts[i].owner = 'player';
          eng.outposts[i].progress = 100;
        }
        eng.devMatchElapsedSec = 180;
        eng.update(0.05);
        assert.equal(eng.factionMandates.player.completed, true, '16b: 5 strongholds must satisfy Mandate metric');
        assert.equal(eng.outcome, 'playing', '16b: Mandate 100% BEFORE 600s must hold without premature Victory');

        eng.devMatchElapsedSec = 602;
        eng.update(0.05);
        assert.equal(eng.outcome, 'won', '16b: Holding Mandate 100% past 600s must immediately finalize Victory');

        // Early Sovereign Breach before 600s awards +200g/+80i/+150c & retreats to 45% HP
        eng.setPreferredMandate('sovereign_hunt');
        eng.startDevelopmentMode('ai', 'normal', {
          devMapArchetype: 'chibi_shoals',
          devMapSeed: 0x3703
        });
        eng.dismissOpeningCharter();
        eng.systemPaused = false;
        eng.paused = false;
        eng.grain = 2000;
        eng.iron = 1000;
        eng.coins = 300;
        eng.techLevel = 3;
        eng.enemies = [];
        eng.rivalHeroes = [];
        eng.rivalBuildings = [];
        eng.enemyFortressHp = 0;
        eng.devMatchElapsedSec = 240;
        eng.update(0.05);
        assert.equal(eng.enemySovereign.status, 'vulnerable');
        let placedHeroes = 0;
        for (let r = 0; r < eng.gridRows && placedHeroes < 2; r++) {
          for (let c = 0; c < eng.gridCols && placedHeroes < 2; c++) {
            if (r === eng.playerCitadelPos.row && c === eng.playerCitadelPos.col) continue;
            const tile = eng.tiles[r][c];
            if (
              tile &&
              tile.playable !== false &&
              tile.terrain === 'plain' &&
              tile.occupantKind === 'none' &&
              eng.isInPlayerBuildZone(r, c)
            ) {
              eng.selection = { kind: 'hero', id: placedHeroes === 0 ? 'zhaoyun' : 'guanyu' };
              if (eng.placeOnTile(r, c)) placedHeroes++;
            }
          }
        }
        assert.equal(placedHeroes, 2, '16b: failed to place 2 heroes for Sovereign breach test');
        const g0 = eng.grain;
        const i0 = eng.iron;
        const c0 = eng.coins;
        for (let step = 0; step < 65 && eng.enemySovereign.status !== 'guarded'; step++) {
          for (const h of eng.heroes) {
            h.x = eng.enemySovereign.x + 24;
            h.y = eng.enemySovereign.y;
            h.hp = h.maxHp;
            h.cmdMode = 'hold';
          }
          eng.update(0.1);
        }
        assert.equal(eng.outcome, 'playing', '16b: Early Sovereign breach before 600s must keep match playing');
        assert.equal(eng.enemySovereign.status, 'guarded');
        assert.equal(eng.enemySovereign.hp, Math.round(eng.enemySovereign.maxHp * 0.45));
        assert.ok(eng.grain >= g0 + 200 && eng.iron >= i0 + 80 && eng.coins >= c0 + 150);

        // Post-600s recapture immediately wins (keep 1 distant enemy alive so Sovereign capture wins rather than total wipeout)
        eng.spawnEnemy('infantry', eng.playerCitadelPos.row, eng.playerCitadelPos.x, eng.playerCitadelPos.y, 'guard');
        eng.enemies[eng.enemies.length - 1].hp = 9999;
        eng.enemies[eng.enemies.length - 1].maxHp = 9999;
        eng.devMatchElapsedSec = 605;
        eng.enemyFortressHp = 0;
        eng.update(0.05);
        for (let step = 0; step < 65 && eng.outcome === 'playing'; step++) {
          for (const h of eng.heroes) {
            h.x = eng.enemySovereign.x + 24;
            h.y = eng.enemySovereign.y;
            h.hp = h.maxHp;
            h.cmdMode = 'hold';
          }
          if (eng.enemies[0]) {
            eng.enemies[0].x = eng.playerCitadelPos.x;
            eng.enemies[0].y = eng.playerCitadelPos.y;
            eng.enemies[0].hp = 9999;
          }
          eng.update(0.1);
        }
        assert.equal(eng.enemySovereign.status, 'captured');
        assert.equal(eng.outcome, 'won');

        // 16c. Inter-Faction Dependencies: peacekeeper requires allianceSatisfied;
        //      prosperity requires tradeBonusActive; trade_synergy +25% grain & +pop; coalition_buffer -15% dmg
        eng.setPreferredMandate('peacekeeper');
        eng.startDevelopmentMode('ai', 'normal', {
          devMapArchetype: 'hanzhong_basin',
          devMapSeed: 0x3704
        });
        eng.dismissOpeningCharter();
        eng.systemPaused = false;
        eng.paused = false;
        eng.factionMandates.wei.relation = 'neutral';
        eng.factionMandates.wu.relation = 'neutral';
        eng.factionMandates.player.peaceSeconds = 610;
        eng.devMatchElapsedSec = 605;
        eng.update(0.05);
        assert.equal(eng.factionMandates.player.allianceSatisfied, false);
        assert.equal(eng.factionMandates.player.completed, false, '16c: Peacekeeper must NOT complete without truce/alliance');
        assert.equal(eng.outcome, 'playing');

        eng.factionMandates.wu.goodwill = 80;
        assert.equal(eng.proposeAlliance('wu'), true);
        eng.update(0.05);
        assert.equal(eng.factionMandates.player.allianceSatisfied, true);
        assert.equal(eng.factionMandates.player.completed, true);
        assert.equal(eng.outcome, 'won');

        // Prosperity + Trade Synergy (+25% grain, +1 pop/15s) + Coalition Buffer (-15% dmg)
        eng.setPreferredMandate('prosperity');
        eng.startDevelopmentMode('ai', 'normal', {
          devMapArchetype: 'hanzhong_basin',
          devMapSeed: 0x3705
        });
        eng.dismissOpeningCharter();
        eng.systemPaused = false;
        eng.paused = false;
        eng.enemies = [];
        eng.rivalHeroes = [];
        eng.rivalBuildings = [];
        eng.grain = 1000;
        eng.coins = 500;
        eng.update(0.05);
        assert.equal(eng.factionMandates.player.tradeBonusActive, false);

        // Baseline neutral passive grain over 4.0s & neutral damageAllyUnit(-100)
        const grainStartNeutral = eng.grain;
        for (let f = 0; f < 80; f++) eng.update(0.05);
        const grainDeltaNeutral = eng.grain - grainStartNeutral;
        assert.ok(grainDeltaNeutral > 0, '16c: passive grain income must be positive');

        const sp = eng.getPlayerBarracksSpawnPoint();
        eng.spawnAllyUnit('infantry', sp.row, sp.x, 1, sp.y);
        const testAlly = eng.allies[eng.allies.length - 1];
        testAlly.holdingLine = false;
        testAlly.hp = 500;
        testAlly.maxHp = 500;
        eng.damageAllyUnit(testAlly, 100);
        const dmgNeutral = 500 - testAlly.hp;
        assert.equal(dmgNeutral, 100, '16c: neutral ally without coalition buffer takes 100% damage');

        // Forge Alliance with Wu -> activates BOTH trade_synergy and coalition_buffer!
        eng.factionMandates.wu.goodwill = 80;
        assert.equal(eng.proposeAlliance('wu'), true);
        eng.update(0.05);
        assert.equal(eng.factionMandates.player.tradeBonusActive, true);
        const activeDeps = eng.getFactionDependencies();
        assert.equal(activeDeps.find((d) => d.kind === 'trade_synergy')?.active, true);
        assert.equal(activeDeps.find((d) => d.kind === 'coalition_buffer')?.active, true);

        // Verify +25% grain income boost over 4.0s (avoids 1-grain floor quantization jitter)
        const grainStartAllied = eng.grain;
        for (let f = 0; f < 80; f++) eng.update(0.05);
        const grainDeltaAllied = eng.grain - grainStartAllied;
        assert.ok(
          grainDeltaAllied >= grainDeltaNeutral * 1.18,
          `16c: trade_synergy must boost grain income by +25% (neutral=${grainDeltaNeutral.toFixed(2)}, allied=${grainDeltaAllied.toFixed(2)})`
        );

        // Verify coalition_buffer -15% damage reduction
        testAlly.holdingLine = false;
        testAlly.hp = 500;
        eng.damageAllyUnit(testAlly, 100);
        const dmgCoalition = 500 - testAlly.hp;
        assert.equal(dmgCoalition, 85, '16c: active coalition_buffer must cut incoming damage by 15% (100 -> 85)');

        // Verify trade_synergy +1 population every 15s
        const popBeforeTrade = eng.factionMandates.player.population;
        for (let f = 0; f < 160; f++) {
          eng.enemies = [];
          eng.update(0.1);
        }
        assert.ok(
          eng.factionMandates.player.population >= popBeforeTrade + 1,
          `16c: active trade_synergy must grant +1 bonus pop after 15s (before=${popBeforeTrade}, after=${eng.factionMandates.player.population})`
        );

        // Verify Prosperity requires tradeBonusActive even when population >= 100 & time >= 600s
        assert.equal(eng.declareWarOnFaction('wu'), true);
        eng.factionMandates.wei.relation = 'war';
        eng.eventPopBonus = 100;
        eng.devMatchElapsedSec = 605;
        eng.update(0.05);
        assert.ok(eng.factionMandates.player.population >= 100);
        assert.equal(eng.factionMandates.player.tradeBonusActive, false);
        assert.equal(eng.factionMandates.player.completed, false, '16c: Prosperity must NOT complete when trade_synergy is broken');
        assert.equal(eng.outcome, 'playing');

        eng.coins = 500;
        assert.equal(eng.proposeTruce('wu'), true);
        eng.update(0.05);
        assert.equal(eng.factionMandates.player.tradeBonusActive, true);
        assert.equal(eng.factionMandates.player.completed, true);
        assert.equal(eng.outcome, 'won');

        // 16d. Immediate Total Annihilation Elimination Defeat (triggers BEFORE 600s!)
        eng.setPreferredMandate('conqueror');
        eng.startDevelopmentMode('ai', 'normal', {
          devMapArchetype: 'jiange_gorge',
          devMapSeed: 0x3706
        });
        eng.dismissOpeningCharter();
        eng.systemPaused = false;
        eng.paused = false;
        eng.devMatchElapsedSec = 45; // strictly < 600s!
        eng.buildings = [];
        eng.heroes = [];
        eng.allies = [];
        eng.ownHp = 0;
        eng.update(0.05);
        assert.equal(eng.factionMandates.player.eliminated, true, '16d: Total Annihilation must set player.eliminated = true');
        assert.equal(eng.outcome, 'lost', '16d: Total Annihilation must trigger immediate Defeat even before 600s');

        // 16e. All 5 Dynamic World Events x 2 Choices (10/10 trigger & resolve cleanly!)
        eng.setPreferredMandate('random');
        eng.startDevelopmentMode('ai', 'normal', {
          devMapArchetype: 'chibi_shoals',
          devMapSeed: 0x3707
        });
        eng.dismissOpeningCharter();
        eng.systemPaused = false;
        eng.paused = false;
        let resolvedChoices = 0;
        for (const evId of mod.ALL_WORLD_EVENT_IDS) {
          const def = mod.WORLD_EVENT_DEFS[evId];
          assert.equal(def.options.length, 2, `16e: ${evId} must define 2 options`);
          for (const opt of def.options) {
            eng.grain = 600;
            eng.iron = 300;
            eng.coins = 300;
            eng.factionMandates.wu.goodwill = 20;
            eng.factionMandates.wei.goodwill = 10;
            if (evId === 'supply_convoy' && opt.id === 'airdrop_convoy') {
              eng.crates = [];
            }
            if (evId === 'river_flood' && opt.id === 'fortify_bridges' && eng.bridges[0]) {
              eng.bridges[0].hp = 300;
              eng.bridges[0].state = 'damaged';
            }
            const preCrates = eng.crates.length;
            const preBridgeHp = eng.bridges[0] ? eng.bridges[0].hp : 0;

            const active = eng.triggerWorldEvent(evId);
            assert.ok(active && active.id === evId, `16e: triggerWorldEvent(${evId}) failed`);
            assert.equal(eng.getActiveWorldEvent()?.id, evId);
            assert.equal(eng.resolveWorldEventChoice('nonexistent_option_xyz'), false);
            assert.equal(eng.resolveWorldEventChoice(opt.id), true, `16e: resolveWorldEventChoice(${evId}/${opt.id}) failed`);
            assert.equal(eng.getActiveWorldEvent(), null, '16e: activeWorldEvent must clear after resolution');

            // Verify tangible effect per choice
            if (evId === 'bumper_harvest' && opt.id === 'hoard_grain') {
              assert.ok(eng.grain >= 720 && eng.worldEventBuffTimers.harvestSec >= 30);
            } else if (evId === 'bumper_harvest' && opt.id === 'gift_wu') {
              assert.ok(eng.factionMandates.wu.goodwill >= 48 && eng.coins >= 360);
            } else if (evId === 'east_wind' && opt.id === 'sky_surge') {
              assert.ok(eng.worldEventBuffTimers.eastWindSec >= 35);
            } else if (evId === 'east_wind' && opt.id === 'clear_fog') {
              assert.ok(eng.worldEventFogTimer >= 18);
            } else if (evId === 'supply_convoy' && opt.id === 'airdrop_convoy') {
              assert.ok(eng.crates.length >= preCrates + 3);
            } else if (evId === 'supply_convoy' && opt.id === 'levy_treasury') {
              assert.ok(eng.grain >= 695 && eng.iron >= 375 && eng.coins >= 380);
            } else if (evId === 'diplomatic_envoy' && opt.id === 'iron_for_grain') {
              assert.ok(eng.iron <= 255 && eng.grain >= 780);
            } else if (evId === 'diplomatic_envoy' && opt.id === 'diplomacy_discount') {
              assert.ok(eng.worldEventBuffTimers.allianceDiscountSec >= 60);
            } else if (evId === 'river_flood' && opt.id === 'fortify_bridges') {
              assert.ok(eng.worldEventBuffTimers.floodSec >= 30);
              if (eng.bridges[0]) assert.ok(eng.bridges[0].hp > preBridgeHp);
            } else if (evId === 'river_flood' && opt.id === 'storm_raid') {
              assert.ok(eng.worldEventBuffTimers.floodSec >= 22);
            }
            resolvedChoices++;
          }
        }
        assert.equal(resolvedChoices, 10, '16e: all 5 world events x 2 choices must resolve');
        eng.setPreferredMandate('random');

        return 'Opening Charter (3 phases/3 deps/3 defeat rules), >=600s Victory Gate (hold + early breach bounty + post-600s win), inter-faction dependencies (+25% grain, +pop, -15% dmg, alliance/trade gates), <600s Total Annihilation Defeat & 5x2 World Events verified';
      }
    );

    // ------------------------------------------------------------------
    // 17. v3.8.0 Boss-Gate 20% Lock, Star-Boss Alignment, Soft-Lock Funnel,
    //     Smart Continue, Post-Chibi Reco & Deployment Freeze
    // ------------------------------------------------------------------
    await runCheck(
      '17. v3.8.0 Boss-Gate 20% Lock, Star-Boss Alignment, Soft-Lock Funnel, Smart Continue, Post-Chibi Reco & Deployment Freeze',
      () => {
        const eng = new mod.GameEngine();
        mod.setLocale('zh-CN');
        mod.saveStore.resetAll();
        mod.saveStore.markTutorialDone();

        // 17a. Boss-Gate 20% Fortress Lock (Hulao 330 HP & Bowang 490 HP) + Slay Boss unlocks cleanly
        eng.startCampaign('hulao', false);
        eng.systemPaused = false;
        eng.paused = false;
        assert.equal(eng.isEnemyFortressBossLocked(), true, '17a: Hulao must start Boss-gated at 20%');
        assert.equal(eng.getEnemyFortressBossLockName(), '华雄');
        assert.equal(eng.getNextMainStoryCampaignId(), 'bowang');
        assert.equal(eng.enemyFortressMaxHp, 1650);

        eng.damageEnemyFortress(9999);
        assert.equal(eng.enemyFortressHp, 330, '17a: Hulao enemy fortress must clamp strictly at 20% (330 HP) before Boss dies');
        assert.equal(eng.outcome, 'playing');
        eng.damageEnemyFortress(9999);
        assert.equal(eng.enemyFortressHp, 330, '17a: Repeated fortress hits while Boss alive must stay locked at 330 HP');

        eng.spawnEnemy('boss_huaxiong', 2);
        assert.equal(eng.stageBossSpawned, true);
        const hulaoBoss = eng.enemies.find((e) => e.isBoss);
        assert.ok(hulaoBoss, '17a: Hua Xiong boss instance must spawn');
        eng.damageEnemy(hulaoBoss, 999999, true, '斩杀', '#ffd166');
        assert.equal(eng.stageBossSlain, true, '17a: Slaying Hua Xiong must set stageBossSlain = true');
        assert.equal(eng.isEnemyFortressBossLocked(), false, '17a: Slaying Hua Xiong must break 20% lock');

        eng.damageEnemyFortress(9999);
        assert.equal(eng.enemyFortressHp, 0);
        assert.equal(eng.outcome, 'won');
        const hulaoBd = eng.getStarBreakdown();
        assert.equal(hulaoBd.stars, 3, '17a: Hulao >=80% HP + Boss slain must award 3★');
        assert.equal(hulaoBd.tacticalSiegeWin, false);

        // Bowang 20% lock (2450 * 0.20 = 490 HP)
        eng.startCampaign('bowang', false);
        eng.systemPaused = false;
        eng.paused = false;
        assert.equal(eng.isEnemyFortressBossLocked(), true, '17a: Bowang must start Boss-gated at 20%');
        assert.equal(eng.getEnemyFortressBossLockName(), '夏侯惇');
        assert.equal(eng.getNextMainStoryCampaignId(), 'changban');
        assert.equal(eng.enemyFortressMaxHp, 2450);

        eng.damageEnemyFortress(9999);
        assert.equal(eng.enemyFortressHp, 490, '17a: Bowang enemy fortress must clamp strictly at 20% (490 HP)');
        assert.equal(eng.outcome, 'playing');

        eng.spawnEnemy('boss_xiahoudun', 2);
        const bowangBoss = eng.enemies.find((e) => e.isBoss);
        assert.ok(bowangBoss);
        eng.damageEnemy(bowangBoss, 999999, true, '斩杀', '#ffd166');
        assert.equal(eng.stageBossSlain, true);
        assert.equal(eng.isEnemyFortressBossLocked(), false);

        eng.damageEnemyFortress(9999);
        assert.equal(eng.enemyFortressHp, 0);
        assert.equal(eng.outcome, 'won');
        assert.equal(eng.getStarBreakdown().stars, 3);

        // 17b. Changban & Chibi allow tactical early fortress rush (capped strictly at 2★ even at 100% HP);
        //      slaying Boss + >=80% HP awards 3★!
        eng.startCampaign('changban', false);
        eng.systemPaused = false;
        eng.paused = false;
        assert.equal(eng.isEnemyFortressBossLocked(), false, '17b: Changban allows early tactical fortress siege');
        assert.equal(eng.getNextMainStoryCampaignId(), 'chibi');
        eng.ownHp = eng.ownMaxHp;
        eng.damageEnemyFortress(9999);
        assert.equal(eng.outcome, 'won');
        assert.equal(eng.tacticalSiegeWin, true, '17b: Early Changban rush without Boss kill must mark tacticalSiegeWin');
        assert.equal(eng.stageBossSlain, false);
        const changbanRushBd = eng.getStarBreakdown();
        assert.equal(changbanRushBd.citadelOk80, true);
        assert.equal(changbanRushBd.hasStageBoss, true);
        assert.equal(changbanRushBd.stars, 2, '17b: Changban tactical siege rush at 100% HP must cap strictly at 2★');
        assert.ok(changbanRushBd.capReasonZh && changbanRushBd.capReasonEn);
        assert.equal(eng.lastStars, 2);

        // Chibi tactical rush -> capped at 2★
        eng.startCampaign('chibi', false);
        eng.systemPaused = false;
        eng.paused = false;
        assert.equal(eng.isEnemyFortressBossLocked(), false);
        assert.equal(eng.getNextMainStoryCampaignId(), null);
        eng.ownHp = eng.ownMaxHp;
        eng.damageEnemyFortress(9999);
        assert.equal(eng.outcome, 'won');
        assert.equal(eng.tacticalSiegeWin, true);
        assert.equal(eng.getStarBreakdown().stars, 2, '17b: Chibi tactical siege rush at 100% HP must cap strictly at 2★');
        assert.equal(eng.lastStars, 2);

        // Chibi Boss slain + >=80% HP -> full 3★!
        eng.startCampaign('chibi', false);
        eng.systemPaused = false;
        eng.paused = false;
        eng.ownHp = eng.ownMaxHp;
        eng.spawnEnemy('boss_caocao_ship', 2);
        const chibiBoss = eng.enemies.find((e) => e.isBoss);
        assert.ok(chibiBoss);
        eng.damageEnemy(chibiBoss, 999999, true, '斩杀', '#ffd166');
        assert.equal(eng.stageBossSlain, true);
        eng.damageEnemyFortress(9999);
        assert.equal(eng.outcome, 'won');
        assert.equal(eng.tacticalSiegeWin, false);
        assert.equal(eng.getStarBreakdown().stars, 3, '17b: Chibi Boss slain + 100% HP must earn full 3★');
        assert.equal(eng.lastStars, 3);

        // 17c. Legacy-Compatible Soft-Lock Unlocks, Smart Continue Priority Chain & 1-Time Post-Chibi Reco
        mod.saveStore.resetAll();
        assert.equal(mod.isCampaignUnlocked('hulao'), true);
        assert.equal(mod.isCampaignUnlocked('sandbox'), true);
        assert.equal(mod.isCampaignUnlocked('bowang'), false);
        assert.equal(mod.isCampaignUnlocked('changban'), false);
        assert.equal(mod.isCampaignUnlocked('chibi'), false);
        assert.equal(mod.isCampaignUnlocked('endless'), false);
        assert.equal(mod.isTrialUnlocked(), false);
        assert.equal(mod.shouldShowPostCampaignReco(), false);

        const reco0 = mod.getRecommendedContinueTarget();
        assert.equal(reco0.reason, 'next_main');
        assert.equal(reco0.campaignId, 'hulao');

        // Clear Hulao 2★ -> unlocks Bowang, Endless, Trial; recommends Bowang + replayLast='hulao'
        mod.saveStore.setLastCampaign('hulao');
        mod.saveStore.recordCampaignVictory('hulao', 2, 115, 45, 7, 2);
        assert.equal(mod.isCampaignUnlocked('bowang'), true);
        assert.equal(mod.isCampaignUnlocked('changban'), false);
        assert.equal(mod.isCampaignUnlocked('chibi'), false);
        assert.equal(mod.isCampaignUnlocked('endless'), true);
        assert.equal(mod.isTrialUnlocked(), true);
        assert.equal(mod.saveStore.data.recommendedCampaignId, 'bowang');
        const reco1 = mod.getRecommendedContinueTarget();
        assert.equal(reco1.reason, 'next_main');
        assert.equal(reco1.campaignId, 'bowang');
        assert.equal(reco1.replayLastCampaignId, 'hulao');

        // Clear Bowang 3★, Changban 3★, Chibi 3★ -> 1-time Post-Chibi Reco + fill_stars on Hulao
        mod.saveStore.recordCampaignVictory('bowang', 3, 140, 62, 9, 3);
        mod.saveStore.recordCampaignVictory('changban', 3, 175, 88, 12, 4);
        mod.saveStore.recordCampaignVictory('chibi', 3, 210, 120, 15, 5);
        assert.equal(mod.shouldShowPostCampaignReco(), true, '17c: Post-Chibi recommendation must fire once');
        mod.markPostCampaignRecoShown();
        assert.equal(mod.shouldShowPostCampaignReco(), false, '17c: Post-Chibi recommendation must not repeat after mark');

        const recoFill = mod.getRecommendedContinueTarget();
        assert.equal(recoFill.reason, 'fill_stars');
        assert.equal(recoFill.campaignId, 'hulao');

        // Upgrade Hulao to 3★ (12/12★) -> record_endless; Wave >= 10 -> record_trial
        mod.saveStore.recordCampaignVictory('hulao', 3, 95, 52, 10, 3);
        const recoEnd = mod.getRecommendedContinueTarget();
        assert.equal(recoEnd.reason, 'record_endless');
        assert.equal(recoEnd.mode, 'endless');

        mod.saveStore.recordEndlessWave(10);
        const recoTrial = mod.getRecommendedContinueTarget();
        assert.equal(recoTrial.reason, 'record_trial');
        assert.equal(recoTrial.mode, 'trial');

        // Legacy save safety: player with ONLY Chibi/Endless/Trial records stays unlocked
        mod.saveStore.resetAll();
        mod.saveStore.data.records.chibi = { stars: 1, bestTimeSec: 190, bestReactions: 6, clears: 1 };
        mod.saveStore.data.bestEndlessWave = 4;
        mod.saveStore.data.bestTrialTimeSec = 160;
        assert.equal(mod.isCampaignUnlocked('bowang'), true);
        assert.equal(mod.isCampaignUnlocked('changban'), true);
        assert.equal(mod.isCampaignUnlocked('chibi'), true);
        assert.equal(mod.isCampaignUnlocked('endless'), true);
        assert.equal(mod.isTrialUnlocked(), true);

        // 17d. First-Battle Hulao Deployment Freeze & Difficulty-Decoupled Tutorial across ALL 3 Difficulties
        for (const diff of ['easy', 'normal', 'hard']) {
          mod.saveStore.resetAll();
          mod.saveStore.setDifficulty(diff);
          eng.setDifficulty(diff);
          eng.startCampaign('hulao', false);
          eng.systemPaused = false;
          eng.paused = false;

          assert.equal(eng.deploymentHoldActive, true, `17d (${diff}): fresh Hulao must activate deploymentHoldActive`);
          assert.equal(eng.tutorialStep, 0, `17d (${diff}): tutorial must start at step 0 on ALL difficulties`);
          assert.equal(eng.canCallWaveEarly().ok, false, `17d (${diff}): wave early call must be blocked while frozen`);

          // Advance 4.0s (past wave 1 first spawn delay of 2.0s) -> 0 enemies spawned!
          for (let step = 0; step < 40; step++) {
            eng.update(0.1);
          }
          assert.equal(eng.enemies.length, 0, `17d (${diff}): zero enemies may spawn while deploymentHoldActive`);
          assert.equal(eng.waveElapsed, 0, `17d (${diff}): waveElapsed must remain 0 while frozen`);

          if (diff === 'hard') {
            assert.equal(eng.releaseDeploymentHold(), true, '17d (hard): releaseDeploymentHold must release freeze');
            assert.equal(eng.releaseDeploymentHold(), false, '17d (hard): second release call must be idempotent false');
            assert.equal(eng.deploymentHoldActive, false);
          } else {
            // Placing first building releases deployment hold automatically!
            eng.grain = 500;
            eng.selection = { kind: 'building', id: 'granary' };
            let placed = false;
            for (let r = 0; r < eng.gridRows && !placed; r++) {
              for (let c = 0; c < 4 && !placed; c++) {
                if (eng.tiles[r][c].terrain === 'plain' && eng.tiles[r][c].occupantKind === 'none') {
                  placed = eng.placeOnTile(r, c);
                }
              }
            }
            assert.equal(placed, true, `17d (${diff}): must place opening granary`);
            assert.equal(eng.deploymentHoldActive, false, `17d (${diff}): placing first building must release freeze`);
          }

          // After release, wave spawns promptly (trimmed <= 1.2s)
          for (let step = 0; step < 18; step++) {
            eng.update(0.1);
          }
          assert.ok(eng.enemies.length >= 1, `17d (${diff}): enemies must spawn promptly after hold release`);
        }

        // Same-loadout next stage preserves Armory gear & difficulty cleanly
        mod.saveStore.resetAll();
        mod.saveStore.markTutorialDone();
        mod.saveStore.autoEquipAll(['liubei']);
        const equippedBefore = JSON.stringify(mod.saveStore.data.equippedGear);
        eng.setDifficulty('hard');
        eng.startCampaign('hulao', false);
        const nextStage = eng.getNextMainStoryCampaignId();
        assert.equal(nextStage, 'bowang');
        eng.startCampaign(nextStage, false);
        assert.equal(eng.campaign.id, 'bowang');
        assert.equal(eng.difficulty, 'hard');
        assert.equal(JSON.stringify(mod.saveStore.data.equippedGear), equippedBefore);

        // Clean up global save/locale state
        mod.saveStore.resetAll();
        mod.setLocale('zh-CN');

        return 'Hulao/Bowang 20% Boss-Gate lock (330/490 HP), Changban/Chibi 2★ rush cap vs 3★ Boss-slay, legacy-safe unlocks + smart Continue + 1-time post-Chibi reco & 3-difficulty Deployment Freeze verified';
      }
    );

    // ------------------------------------------------------------------
    // Suite 18: Playability, Counterplay, Bug-Fix Polyfill & Perf Audit
    // ------------------------------------------------------------------
    await runCheck(
      '18. Cavalry Intercept, Streak Momentum, roundRect Polyfill, VfxPool Reuse & Perf Budget',
      async () => {
        // 18a. Canvas roundRect polyfill for older WeChat/Safari/Android WebViews
        const ops = [];
        const fakeCtx = {
          moveTo: (x, y) => ops.push(['M', x, y]),
          lineTo: (x, y) => ops.push(['L', x, y]),
          quadraticCurveTo: (cx, cy, x, y) => ops.push(['Q', cx, cy, x, y]),
          closePath: () => ops.push(['Z'])
        };
        mod.ensureRoundRectPolyfill(fakeCtx);
        assert.equal(typeof fakeCtx.roundRect, 'function', '18a: roundRect must be installed when absent');
        fakeCtx.roundRect(10, 20, 100, 40, 8);
        fakeCtx.roundRect(10, 20, 100, 40, [6, 4, 6, 4]);
        assert.ok(ops.length >= 16, '18a: polyfill must emit path commands');

        // 18b. VfxPool object pooling, lowPower cap & zero-leak recycling
        const pool = new mod.VfxPool();
        pool.setLowPowerMode(true);
        for (let i = 0; i < 40; i++) {
          pool.burst(200, 200, '#ffd166', 15, 120, 4);
          pool.addText(200, 180, `-50`, '#fff', 12);
          pool.addWave(200, 200, 80, '#ff7722', 0.35);
        }
        assert.ok(pool.particles.length <= 190, `18b: lowPower particles cap <=190 (got ${pool.particles.length})`);
        assert.ok(pool.texts.length <= 48, `18b: lowPower texts cap <=48 (got ${pool.texts.length})`);
        assert.ok(pool.waves.length <= 24, `18b: lowPower waves cap <=24 (got ${pool.waves.length})`);
        for (let step = 0; step < 35; step++) pool.update(0.05);
        const stats = pool.getPoolStats();
        assert.equal(stats.activeParticles, 0, '18b: all particles should expire cleanly');
        assert.ok(stats.pooledParticles >= 100, `18b: expired particles recycled into free-list (${stats.pooledParticles})`);
        assert.ok(stats.pooledTexts >= 20, `18b: expired texts recycled into free-list (${stats.pooledTexts})`);

        // 18c. Cavalry Charge Intercept Counterplay (Barricade & Guarding Hero)
        mod.saveStore.resetAll();
        mod.saveStore.markTutorialDone();
        const eng = new mod.GameEngine('hulao');
        eng.startCampaign('hulao', false);
        eng.systemPaused = false;
        eng.paused = false;
        eng.grain = 900;
        eng.iron = 500;
        eng.selection = { kind: 'building', id: 'barricade' };
        assert.equal(eng.placeOnTile(2, 2), true, '18c: must place barricade on row 2 col 2');
        const bar = eng.buildings.find((b) => b.defId === 'barricade');
        assert.ok(bar, '18c: barricade instance must exist');

        const cav = {
          uid: 99001,
          kind: 'cavalry',
          name: '西凉铁骑',
          isBoss: false,
          row: 2,
          x: bar.x + 24,
          y: bar.y,
          hp: 320,
          maxHp: 320,
          atk: 26,
          speed: 92,
          rangePx: 42,
          attackTimer: 0.01,
          attackInterval: 0.9,
          statuses: { fire: 0, water: 0, wind: 0, lightning: 0, armorBreak: 0, charm: 0 },
          stunTimer: 0,
          hitFlash: 0,
          grainReward: 18,
          ironReward: 6,
          fortressDmg: 45,
          blockedByUid: null,
          bossSkillTimer: 0,
          chargeBuffTimer: 3.0
        };
        eng.enemies.push(cav);
        const grainBefore = eng.grain;
        const comboBefore = eng.comboEnergy;
        eng.update(0.05);
        assert.equal(cav.chargeBroken, true, '18c: barricade must break cavalry charge');
        assert.equal(cav.chargeBuffTimer, 0, '18c: cavalry chargeBuffTimer must be cleared on intercept');
        assert.ok(cav.stunTimer >= 1.2, `18c: intercepted cavalry must be stunned (${cav.stunTimer})`);
        assert.ok(cav.statuses.armorBreak >= 4.0, `18c: intercepted cavalry must be armor-broken (${cav.statuses.armorBreak})`);
        assert.ok(eng.grain >= grainBefore + 8, '18c: intercept must award +8 grain bounty');
        assert.ok(eng.comboEnergy >= comboBefore + 6, '18c: intercept must award +6 combo energy');

        // 18d. Elemental Reaction Streak Momentum Tiers (3 / 5 / 8)
        assert.equal(eng.getStreakDamageMult(), 1.0);
        eng.selection = { kind: 'hero', id: 'guanyu' };
        eng.placeOnTile(1, 2);
        const gy = eng.heroes.find((h) => h.defId === 'guanyu');
        assert.ok(gy, '18d: Guan Yu placed');
        gy.rage = 10;
        const gBeforeStreak = eng.grain;
        // Trigger 8 consecutive reactions via internal bumpStreak
        for (let s = 1; s <= 8; s++) {
          eng.bumpStreak(1);
          if (s === 3) assert.equal(eng.getStreakDamageMult(), 1.15);
          if (s === 5) assert.equal(eng.getStreakDamageMult(), 1.3);
          if (s === 8) assert.equal(eng.getStreakDamageMult(), 1.45);
        }
        assert.ok(eng.grain >= gBeforeStreak + 28, '18d: streak 5 & 8 must grant cumulative grain bonus (+10 +18)');
        assert.ok(gy.rage >= 30, `18d: streak 5 & 8 must grant hero rage surge (+8 +12, got ${gy.rage})`);

        // 18e. terrainCacheVersion O(1) stability + Orb/Crate swipe sweep
        const vBefore = eng.terrainCacheVersion;
        for (let k = 0; k < 20; k++) eng.update(0.05);
        assert.equal(eng.terrainCacheVersion, vBefore, '18e: terrainCacheVersion must stay constant during normal ticks');
        eng.orbs.push({
          uid: 99100,
          kind: 'grain',
          x: 420,
          y: 260,
          targetX: 420,
          targetY: 260,
          value: 25,
          life: 10,
          flying: false,
          collected: false
        });
        const swept = eng.sweepOrbsAndCratesNear(430, 265, 76);
        assert.equal(swept, 1, '18e: sweepOrbsAndCratesNear must collect orb within touch radius');

        // 18f. Heavy Combat Performance Budget (150 frames + 450 particle bursts)
        eng.startCampaign('bowang', false);
        eng.systemPaused = false;
        eng.paused = false;
        eng.grain = 4000;
        eng.iron = 2000;
        eng.techLevel = 3;
        const placePairs = [
          ['building', 'arrow_tower', 0, 2],
          ['building', 'arrow_tower', 4, 2],
          ['building', 'barricade', 1, 3],
          ['building', 'barricade', 2, 3],
          ['building', 'trebuchet', 2, 1],
          ['building', 'barracks', 3, 2],
          ['hero', 'zhugeliang', 1, 2],
          ['hero', 'zhouyu', 2, 2],
          ['hero', 'zhangfei', 3, 3],
          ['hero', 'guanyu', 0, 3]
        ];
        for (const [kind, id, r, c] of placePairs) {
          eng.selection = { kind, id };
          eng.placeOnTile(r, c);
        }
        eng.selection = null;
        for (let idx = 0; idx < 24; idx++) {
          eng.enemies.push({
            uid: 99500 + idx,
            kind: idx % 3 === 0 ? 'cavalry' : idx % 3 === 1 ? 'archer' : 'infantry',
            name: '精锐敌兵',
            isBoss: false,
            row: idx % 5,
            x: 1050 + (idx % 6) * 70,
            y: 120 + (idx % 5) * 88,
            hp: 400,
            maxHp: 400,
            atk: 20,
            speed: 55,
            rangePx: idx % 3 === 1 ? 190 : 38,
            attackTimer: 0.2,
            attackInterval: 1.0,
            statuses: { fire: 0, water: 0, wind: 0, lightning: 0, armorBreak: 0, charm: 0 },
            stunTimer: 0,
            hitFlash: 0,
            grainReward: 12,
            ironReward: 4,
            fortressDmg: 30,
            blockedByUid: null,
            bossSkillTimer: 0
          });
        }
        const perfStart = Date.now();
        for (let frame = 0; frame < 150; frame++) {
          if (frame % 5 === 0) eng.vfx.rockBurst(700, 280, 10, 140, true, false);
          eng.update(0.033);
        }
        const perfElapsedMs = Date.now() - perfStart;
        assert.ok(perfElapsedMs < 600, `18f: 150 heavy combat frames took ${perfElapsedMs}ms (budget < 600ms)`);

        mod.saveStore.resetAll();
        return `roundRect polyfill, VfxPool reuse (${stats.pooledParticles} recycled), Cavalry Intercept, Streak 1.15x/1.30x/1.45x, terrainCacheVersion O(1), orb swipe & 150-frame heavy combat (${perfElapsedMs}ms) verified`;
      }
    );

    // ------------------------------------------------------------------
    // Suite 19: WeChat Pure-IAA Ads, CPS Launch Routing, 5s Pacing & Endgame Challenges
    // ------------------------------------------------------------------
    await runCheck(
      '19. WeChat Phase 2-3: Pure-IAA 5 Placements, Interstitial/Banner Restraint, CPS Routing, 5s Hook & Endgame',
      async () => {
        // 19a. Zero IAP & Privacy Compliance Manifest
        assert.equal(mod.WX_PRIVACY_COMPLIANCE_MANIFEST.monetizationModel, 'pure_iaa_only');
        assert.equal(mod.WX_PRIVACY_COMPLIANCE_MANIFEST.usesVirtualPaymentOrIAP, false);
        assert.equal(mod.WX_PRIVACY_COMPLIANCE_MANIFEST.sensitiveApisCalled.getPhoneNumber, false);
        assert.equal(mod.WX_PRIVACY_COMPLIANCE_MANIFEST.sensitiveApisCalled.getLocation, false);
        assert.equal(mod.WX_PRIVACY_COMPLIANCE_MANIFEST.sensitiveApisCalled.writePhotosAlbum, false);
        assert.ok(mod.AD_UNIT_IDS.REWARDED_VIDEO.includes('PLACEHOLDER'), '19a: must use placeholder ad unit ID');

        // 19b. Rewarded Video Mock Mode: pause -> reward -> resume, single-flight anti-spam & failure fallback
        mod.wxAdManager.resetForTests();
        mod.wxAdManager.configureMock({ durationMs: 25, simulateLoadFailure: false });
        let pauseCalls = 0;
        let resumeCalls = 0;
        let toastMsgs = [];
        mod.wxAdManager.setHooks({
          onAdPauseGame: () => pauseCalls++,
          onAdResumeGame: () => resumeCalls++,
          onAdToast: (m) => toastMsgs.push(m)
        });

        // Fire two concurrent taps -> second MUST be blocked by single-flight lock!
        const p1 = mod.wxAdManager.showRewardedVideo('SPEED_3X');
        const p2 = mod.wxAdManager.showRewardedVideo('SPEED_3X');
        const [r1, r2] = await Promise.all([p1, p2]);
        assert.equal(r1.completed, true, '19b: first rewarded video must complete');
        assert.equal(r2.completed, false, '19b: concurrent duplicate tap must be rejected');
        assert.equal(r2.error, 'ad_in_progress');
        assert.equal(pauseCalls, 1);
        assert.equal(resumeCalls, 1);

        // Simulated load failure degrades gracefully without freezing
        mod.wxAdManager.configureMock({ durationMs: 10, simulateLoadFailure: true });
        const failRes = await mod.wxAdManager.showRewardedVideo('REVIVE');
        assert.equal(failRes.completed, false);
        assert.equal(failRes.error, 'load_failed');
        assert.equal(mod.wxAdManager.isRewardedBusy(), false, '19b: busy flag must clear after failure');
        assert.ok(toastMsgs.length >= 1, '19b: friendly fallback toast must be emitted');
        mod.wxAdManager.configureMock({ durationMs: 0, simulateLoadFailure: false });

        // 19c. Restrained Banner (never during battle) & Interstitial (skip first 2 matches, >= 90s cooldown)
        mod.wxAdManager.setBannerScene('title');
        assert.equal(mod.wxAdManager.getBannerState().visible, true);
        mod.wxAdManager.setBannerScene('battle');
        assert.equal(mod.wxAdManager.getBannerState().visible, false, '19c: banner MUST hide during battle');
        mod.wxAdManager.setBannerScene('result');
        assert.equal(mod.wxAdManager.getBannerState().visible, true);

        const t0 = 1_000_000;
        assert.equal(mod.wxAdManager.recordMatchCompletedAndMaybeShowInterstitial(t0).reason, 'novice_grace');
        assert.equal(mod.wxAdManager.recordMatchCompletedAndMaybeShowInterstitial(t0 + 1000).reason, 'novice_grace');
        const m3 = mod.wxAdManager.recordMatchCompletedAndMaybeShowInterstitial(t0 + 2000);
        assert.equal(m3.shown, true, '19c: 3rd match allows restrained interstitial');
        const m4Soon = mod.wxAdManager.recordMatchCompletedAndMaybeShowInterstitial(t0 + 30_000);
        assert.equal(m4Soon.shown, false, '19c: interstitial within 90s cooldown must be suppressed');
        assert.equal(m4Soon.reason, 'cooldown');
        const m5After90s = mod.wxAdManager.recordMatchCompletedAndMaybeShowInterstitial(t0 + 95_000);
        assert.equal(m5After90s.shown, true, '19c: interstitial allowed again after >= 90s');

        // 19d. All 5 IAA GameEngine Reward Hooks (REVIVE / SPEED_3X / REFRESH_HERO / FREE_ULTIMATE / DOUBLE_REWARD)
        mod.saveStore.resetAll();
        mod.saveStore.markTutorialDone();
        const eng = new mod.GameEngine('hulao');
        eng.startCampaign('hulao', false);
        eng.systemPaused = false;
        eng.paused = false;

        // SPEED_3X
        assert.equal(eng.speed3xUnlockedThisMatch, false);
        assert.equal(eng.applyIaaSpeed3xUnlock(), true);
        assert.equal(eng.speed3xUnlockedThisMatch, true);
        assert.equal(eng.timeScale, 3);

        // REFRESH_HERO
        eng.heroCooldowns.guanyu = 15;
        const gBeforeRef = eng.grain;
        const iBeforeRef = eng.iron;
        assert.equal(eng.applyIaaSupplyRefresh(), true);
        assert.equal(eng.grain, gBeforeRef + 120);
        assert.equal(eng.iron, iBeforeRef + 50);
        assert.equal(eng.heroCooldowns.guanyu, 0);

        // FREE_ULTIMATE
        eng.comboEnergy = 10;
        eng.applyIaaFreeUltimate();
        assert.equal(eng.comboEnergy, 100, '19d: FREE_ULTIMATE fills combo energy to 100%');

        // REVIVE (max 1 per match)
        eng.ownHp = 0;
        eng.outcome = 'lost';
        assert.equal(eng.canOfferRevive(), true);
        assert.equal(eng.applyIaaRevive(), true);
        assert.equal(eng.outcome, 'playing', '19d: REVIVE must restore lost match to playing');
        assert.ok(eng.ownHp >= Math.round(eng.ownMaxHp * 0.5), '19d: REVIVE must restore >= 50% Citadel HP');
        assert.equal(eng.canOfferRevive(), false, '19d: REVIVE limited to 1x per match');
        assert.equal(eng.applyIaaRevive(), false);

        // DOUBLE_REWARD (max 1 per settled match)
        eng.lastBattleLoot = {
          won: true,
          mode: 'defense',
          coinsEarned: 50,
          baseCoins: 50,
          sweptBonusCoins: 0,
          duplicateBonusCoins: 0,
          refinedIronEarned: 12,
          sweptOrbs: 0,
          sweptCrates: 0,
          droppedGear: null,
          droppedGearDuplicate: false,
          totalCoinsAfter: 50,
          totalRefinedIronAfter: 12
        };
        const dbl1 = eng.applyIaaDoubleReward();
        assert.equal(dbl1.ok, true);
        assert.equal(dbl1.bonusCoins, 50);
        assert.equal(dbl1.bonusIron, 12);
        const dbl2 = eng.applyIaaDoubleReward();
        assert.equal(dbl2.ok, false, '19d: DOUBLE_REWARD cannot be claimed twice');

        // 19e. CPS Launch & Return-Flow Query Parsing + Share Report Card
        const cpsRoute = mod.parseWxLaunchOptions({
          scene: 1177,
          query: { stage: 'bowang', challenge: 'low_hp', creator: 'kol_sanguo88' }
        });
        assert.equal(cpsRoute.stage, 'bowang');
        assert.equal(cpsRoute.challenge, 'bowang_100grain');
        assert.equal(cpsRoute.channel, 'video_channels_cps');
        assert.equal(cpsRoute.creatorId, 'kol_sanguo88');
        assert.equal(cpsRoute.isReturnFlow, true);

        const shareCard = mod.wxBridge.buildBattleReportShare({
          stageId: 'bowang',
          stageShortName: '博望坡火攻',
          citadelHpPct: 18,
          won: true,
          stars: 3,
          challengeId: 'bowang_100grain'
        });
        assert.ok(shareCard.title.includes('18%'), '19e: clutch share title includes remaining HP%');
        assert.ok(shareCard.query.includes('stage=bowang') && shareCard.query.includes('challenge=bowang_100grain'));

        // 19f. Phase 3.2 First-2-Stage <= 5s Opening Combat Hook + Phase 3.4 Endgame Challenges
        for (const stId of ['hulao', 'bowang']) {
          mod.saveStore.resetAll();
          mod.saveStore.markTutorialDone();
          eng.setDifficulty('normal');
          eng.startCampaign(stId, false);
          eng.systemPaused = false;
          eng.paused = false;
          for (let step = 0; step < 50; step++) eng.update(0.1); // 5.0s elapsed
          assert.ok(eng.enemies.length >= 1, `19f (${stId}): first wave enemy must spawn within 5.0s`);
        }

        for (const eg of mod.ENDGAME_CHALLENGES) {
          eng.startEndgameChallenge(eg.id, false);
          assert.equal(eng.activeEndgameChallengeId, eg.id);
          assert.ok(eng.heroes.length >= 2, `19f (${eg.id}): clutch heroes pre-deployed`);
          assert.ok(eng.enemies.length >= 5, `19f (${eg.id}): immediate pressure wave spawned`);
          assert.ok(eng.ownHp < eng.ownMaxHp * 0.5, `19f (${eg.id}): low-HP clutch tension`);
          assert.ok(eng.comboEnergy >= 90, `19f (${eg.id}): combo ultimate nearly/fully charged for 15s hook`);
        }

        mod.wxAdManager.resetForTests();
        mod.wxBridge.resetForTests();
        mod.saveStore.resetAll();
        return '5 IAA placements + single-flight + failure fallback + Banner/Interstitial restraint + CPS query parser + 5s hook + 2 Endgame Challenges + Share cards verified';
      }
    );

    // ------------------------------------------------------------------
    // Suite 20: Phase 4 Systems Extraction, ProjectilePool Reuse, HUD ViewModel & WeChat Subpackages
    // ------------------------------------------------------------------
    await runCheck(
      '20. Phase 4: ProjectilePool Reuse, Shared HUD ViewModel, Extracted Systems & WeChat Subpackages',
      async () => {
        // 20a. ProjectilePool recycling + zero stale hitIds & optional field reset
        const pool = new mod.ProjectilePool(64);
        const first = pool.spawn({
          uid: 1001,
          fromEnemy: false,
          kind: 'chakram',
          row: 2,
          x: 200,
          y: 260,
          vx: 500,
          vy: 0,
          targetX: 900,
          bouncesLeft: 3,
          dmg: 80,
          splashRadius: 30,
          pierce: 2,
          applyStatus: 'lightning',
          extraStatus: 'wind',
          sourceHeroUid: 42,
          siegeMult: 1.2,
          life: 1.5,
          color: '#ffe066'
        });
        first.hitIds.add(555);
        first.hitIds.add(777);
        assert.equal(pool.active.length, 1);
        pool.releaseAt(0);
        assert.equal(pool.active.length, 0);
        assert.equal(pool.getStats().pooled, 1);

        const reused = pool.spawn({
          uid: 1002,
          fromEnemy: true,
          kind: 'arrow',
          row: 1,
          x: 800,
          y: 180,
          vx: -400,
          vy: 0,
          dmg: 25,
          splashRadius: 0,
          pierce: 1,
          siegeMult: 1,
          life: 1.0,
          color: '#ff6666'
        });
        assert.equal(reused, first, '20a: ProjectilePool must reuse the recycled instance');
        assert.equal(reused.hitIds.size, 0, '20a: reused projectile must have cleared hitIds');
        assert.equal(reused.applyStatus, undefined, '20a: optional applyStatus must reset');
        assert.equal(reused.extraStatus, undefined, '20a: optional extraStatus must reset');
        assert.equal(reused.bouncesLeft, undefined, '20a: optional bouncesLeft must reset');
        assert.equal(reused.targetX, undefined, '20a: optional targetX must reset');
        assert.equal(reused.sourceHeroUid, undefined, '20a: optional sourceHeroUid must reset');
        assert.equal(pool.getStats().reusedCount, 1);

        // Verify GameEngine getter/setter preserves pool invariant even when cleared via `engine.projectiles = []`
        mod.saveStore.resetAll();
        mod.saveStore.markTutorialDone();
        const eng = new mod.GameEngine('bowang');
        eng.startCampaign('bowang', false);
        eng.systemPaused = false;
        eng.paused = false;
        eng.spawnProjectile({
          uid: 90001,
          fromEnemy: false,
          kind: 'arrow',
          row: 0,
          x: 300,
          y: 150,
          vx: 420,
          vy: 0,
          dmg: 30,
          splashRadius: 0,
          pierce: 1,
          siegeMult: 1,
          life: 1.2,
          color: '#ffd166'
        });
        assert.equal(eng.projectiles.length, 1);
        eng.projectiles = [];
        assert.equal(eng.projectiles.length, 0);
        assert.ok(eng.projectilePool.getStats().pooled >= 1, '20a: clearing engine.projectiles recycles into pool');

        // 20b. Shared HUD ViewModel (`buildBattleHudSnapshot`)
        eng.grain = 345.9;
        eng.iron = 128.4;
        eng.reactionStreak = 5;
        eng.comboEnergy = 100;
        eng.techLevel = 3;
        eng.selection = { kind: 'hero', id: 'zhugeliang' };
        eng.placeOnTile(1, 2);
        eng.selection = { kind: 'hero', id: 'zhouyu' };
        eng.placeOnTile(2, 2);
        eng.selection = null;
        if (eng.heroes[0]) eng.heroes[0].rage = 100;
        eng.enemies.push({
          uid: 88101,
          kind: 'boss_xiahoudun',
          name: '独眼夏侯惇',
          isBoss: true,
          row: 2,
          x: 1120,
          y: 280,
          hp: 900,
          maxHp: 1800,
          atk: 45,
          speed: 35,
          rangePx: 45,
          attackTimer: 0.5,
          attackInterval: 1.2,
          statuses: { fire: 0, water: 0, wind: 0, lightning: 0, armorBreak: 0, charm: 0 },
          stunTimer: 0,
          hitFlash: 0,
          grainReward: 80,
          ironReward: 30,
          fortressDmg: 200,
          blockedByUid: null,
          bossSkillTimer: 5
        });

        const snap = mod.buildBattleHudSnapshot(eng);
        assert.equal(snap.grain, Math.floor(eng.grain));
        assert.equal(snap.iron, Math.floor(eng.iron));
        assert.equal(snap.streakDamageBonusPct, 30, '20b: streak 5 -> +30% elemental bonus');
        assert.equal(snap.readyComboId, 'chibi', '20b: Zhuge Liang + Zhou Yu at 100% energy unlocks Chibi combo');
        assert.ok(snap.synergyHint && snap.synergyHint.full, '20b: synergy hint detects full active combo');
        assert.ok(snap.readyHeroUlt && snap.readyHeroUlt.uid === eng.heroes[0].uid, '20b: ready hero ult detected');
        assert.ok(snap.activeBoss && snap.activeBoss.name === '独眼夏侯惇' && Math.abs(snap.activeBoss.hpRatio - 0.5) < 0.01);

        // 20c. Extracted systems parity (settlement.ts + waveSpawner.ts)
        const bowangDef = mod.CAMPAIGNS.find((c) => c.id === 'bowang');
        const starsWithBoss = mod.computeCampaignStarBreakdown({
          ownHp: 1000,
          ownMaxHp: 1000,
          pvpMode: 'campaign',
          gameMode: 'defense',
          campaign: bowangDef,
          stageBossSlain: true,
          tacticalSiegeWin: false,
          stageCombosTriggered: 1,
          stageElementalReactions: 4
        });
        assert.equal(starsWithBoss.stars, 3);
        const starsRushCap = mod.computeCampaignStarBreakdown({
          ownHp: 1000,
          ownMaxHp: 1000,
          pvpMode: 'campaign',
          gameMode: 'defense',
          campaign: bowangDef,
          stageBossSlain: false,
          tacticalSiegeWin: true,
          stageCombosTriggered: 0,
          stageElementalReactions: 0
        });
        assert.equal(starsRushCap.stars, 2);

        const endlessW6 = mod.generateEndlessWaveDef(6, 5);
        assert.ok(Boolean(endlessW6.bossAnnouncement), '20c: endless wave 6 must include Boss announcement');
        const previewW6 = mod.buildNextWavePreview(6, endlessW6, true);
        assert.equal(previewW6.hasBoss, true);

        const hookShift = mod.computeWaveDelayShift({
          campaignId: 'hulao',
          waveIdx: 0,
          gameMode: 'defense',
          pvpMode: 'campaign',
          difficulty: 'normal'
        });
        assert.ok(hookShift <= 3.2, `20c: Hulao wave 0 shift (${hookShift}s) must preserve <=5s hook`);

        // 20d. WeChat game.json subpackages manifest check
        const wxGameJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'wx', 'game.json'), 'utf8'));
        assert.equal(wxGameJson.deviceOrientation, 'portrait');
        const subNames = (wxGameJson.subpackages || []).map((s) => s.name);
        assert.ok(subNames.includes('pkg_voices'), '20d: wx/game.json must declare pkg_voices subpackage');
        assert.ok(subNames.includes('pkg_extra_modes'), '20d: wx/game.json must declare pkg_extra_modes subpackage');

        mod.saveStore.resetAll();
        return 'ProjectilePool reuse/zero-stale-hitIds + buildBattleHudSnapshot + settlement/waveSpawner parity + wx/game.json dual subpackages verified';
      }
    );

    // ------------------------------------------------------------------
    // Suite 21: Fun & Controls — Boss Telegraph Interrupt, Kill Spree, Smart Ult & Chain Build
    // ------------------------------------------------------------------
    await runCheck(
      '21. Fun & Controls: Boss Charge Interrupt, Multi-Kill Spree, Smart Ult & Shift-Chain Build',
      async () => {
        mod.saveStore.resetAll();
        mod.saveStore.markTutorialDone();
        const eng = new mod.GameEngine('bowang');
        eng.startCampaign('bowang', false);
        eng.systemPaused = false;
        eng.paused = false;
        eng.grain = 900;
        eng.iron = 400;
        eng.coins = 300;
        eng.techLevel = 3;

        // 21a. Boss Telegraph Charge -> ViewModel Detection -> Smart Ult Hero Counter-Interrupt!
        eng.selection = { kind: 'hero', id: 'zhangfei' };
        eng.placeOnTile(2, 5);
        eng.selection = null;
        const zf = eng.heroes.find((h) => h.defId === 'zhangfei');
        assert.ok(zf, '21a: Zhang Fei placed');
        zf.rage = 100;

        const huaxiong = {
          uid: 97001,
          kind: 'boss_huaxiong',
          name: '猛将华雄',
          isBoss: true,
          row: 2,
          x: zf.x + 120,
          y: zf.y,
          hp: 2000,
          maxHp: 2000,
          atk: 45,
          speed: 32,
          rangePx: 45,
          attackTimer: 1.0,
          attackInterval: 1.4,
          statuses: { fire: 0, water: 0, wind: 0, lightning: 0, armorBreak: 0, charm: 0 },
          stunTimer: 0,
          hitFlash: 0,
          grainReward: 80,
          ironReward: 30,
          fortressDmg: 200,
          blockedByUid: null,
          bossSkillTimer: 0.04
        };
        eng.enemies.push(huaxiong);
        eng.update(0.1);
        assert.ok((huaxiong.bossChargeTimer ?? 0) > 2.0, '21a: Boss must enter telegraphed charge');
        assert.equal(huaxiong.bossChargeSkillName, '温酒破阵斩');

        const snapCharging = mod.buildBattleHudSnapshot(eng);
        assert.equal(snapCharging.activeBoss?.chargingSkillName, '温酒破阵斩');

        const grainBefore = eng.grain;
        const comboBefore = eng.comboEnergy;
        const smartRes = eng.castSmartUltimate();
        assert.equal(smartRes.cast, true, '21a: castSmartUltimate triggers ready Zhang Fei ult');
        assert.equal(smartRes.kind, 'hero');
        assert.equal(huaxiong.bossChargeTimer, 0, '21a: Boss charge must be interrupted');
        assert.equal(eng.bossInterruptsCount, 1);
        assert.ok(huaxiong.stunTimer >= 1.5, '21a: interrupted Boss must be stunned');
        assert.ok(huaxiong.statuses.armorBreak >= 5.0, '21a: interrupted Boss must receive armorBreak');
        assert.ok(eng.grain >= grainBefore + 40, '21a: Boss interrupt awards +40 grain');
        assert.ok(eng.comboEnergy >= comboBefore + 18, '21a: Boss interrupt awards +18% combo energy');

        // Verify Commander Artillery also counter-interrupts a charging Boss
        const xhd = {
          uid: 97002,
          kind: 'boss_xiahoudun',
          name: '独眼夏侯惇',
          isBoss: true,
          row: 1,
          x: 920,
          y: 220,
          hp: 2200,
          maxHp: 2200,
          atk: 45,
          speed: 32,
          rangePx: 45,
          attackTimer: 1.0,
          attackInterval: 1.4,
          statuses: { fire: 0, water: 0, wind: 0, lightning: 0, armorBreak: 0, charm: 0 },
          stunTimer: 0,
          hitFlash: 0,
          grainReward: 80,
          ironReward: 30,
          fortressDmg: 200,
          blockedByUid: null,
          bossSkillTimer: 0.02
        };
        eng.enemies.push(xhd);
        // Step past the 55ms interrupt hitstop so Xiahou Dun begins charging his signature skill
        eng.update(0.06);
        eng.update(0.06);
        assert.equal(xhd.bossChargeSkillName, '刚烈拔矢冲');
        eng.commanderCooldowns.artillery = 0;
        eng.armCommanderSkill('artillery');
        eng.castCommanderSkillAt(xhd.x, xhd.y);
        assert.equal(xhd.bossChargeTimer, 0, '21a: Artillery must interrupt charging Boss');
        assert.equal(eng.bossInterruptsCount, 2);

        // 21b. 5-Kill & 10-Kill Spree Rewards + Decay
        eng.enemies = [];
        eng.killSpreeCount = 0;
        eng.killSpreeTimer = 0;
        const gSpreeBefore = eng.grain;
        for (let k = 0; k < 10; k++) {
          eng.enemies.push({
            uid: 97100 + k,
            kind: 'infantry',
            name: '敌卒',
            isBoss: false,
            row: 2,
            x: 680 + (k % 3) * 14,
            y: 280 + Math.floor(k / 3) * 10,
            hp: 10,
            maxHp: 100,
            atk: 10,
            speed: 30,
            rangePx: 30,
            attackTimer: 1,
            attackInterval: 1,
            statuses: { fire: 0, water: 0, wind: 0, lightning: 0, armorBreak: 0, charm: 0 },
            stunTimer: 0,
            hitFlash: 0,
            grainReward: 5,
            ironReward: 0,
            fortressDmg: 20,
            blockedByUid: null,
            bossSkillTimer: 0
          });
        }
        eng.commanderCooldowns.artillery = 0;
        eng.armCommanderSkill('artillery');
        eng.castCommanderSkillAt(690, 290);
        assert.equal(eng.killSpreeCount, 10, '21b: 10 rapid kills must register killSpreeCount=10');
        assert.ok(eng.grain >= gSpreeBefore + 50 + 20 + 45, '21b: 5-kill (+20) & 10-kill (+45) spree bonuses awarded');
        for (let step = 0; step < 36; step++) eng.update(0.1);
        assert.equal(eng.killSpreeCount, 0, '21b: kill spree decays cleanly after 3.2s idle');

        // 21c. Smart Ultimate prioritizes full Combo Ultimate over individual Hero Ult
        eng.selection = { kind: 'hero', id: 'zhugeliang' };
        eng.placeOnTile(0, 2);
        eng.selection = { kind: 'hero', id: 'zhouyu' };
        eng.placeOnTile(1, 2);
        eng.selection = null;
        zf.rage = 100;
        eng.comboEnergy = 100;
        const comboSmart = eng.castSmartUltimate();
        assert.equal(comboSmart.cast, true);
        assert.equal(comboSmart.kind, 'combo', '21c: Smart Ult must prioritize ready Combo Ultimate first');

        // 21d. Shared ViewModel `bestUpgradeHint` + Continuous Shift-Click Building Placement
        eng.grain = 500;
        eng.iron = 200;
        eng.selection = { kind: 'building', id: 'granary' };
        const cellPos = eng.cellCenter(4, 1);
        assert.equal(eng.handleCanvasClick(cellPos.x, cellPos.y, true), true);
        assert.ok(
          eng.selection?.kind === 'building' && eng.selection.id === 'granary',
          '21d: keepSelection=true preserves building tool for rapid Shift+Click chain-building'
        );
        eng.selection = null;
        const snapUpg = mod.buildBattleHudSnapshot(eng);
        assert.ok(snapUpg.bestUpgradeHint !== null, '21d: viewModel exposes bestUpgradeHint for 1-tap upgrade');
        assert.equal(eng.autoUpgradeBestBuilding(), true);

        mod.saveStore.resetAll();
        return 'Boss telegraph/interrupt (Ult + Artillery) + 5/10-kill spree rewards + Smart Ult priority + Shift-chain build & bestUpgradeHint verified';
      }
    );

    // ------------------------------------------------------------------
    // Suite 22: v4.0.0 Chapters 5-6 (Guandu & Yiling), 3 Specialist Enemies & 6 Endgame Challenges
    // ------------------------------------------------------------------
    await runCheck(
      '22. v4.0.0 Chapters 5-6 (Guandu & Yiling), 3 Specialist Enemies & 6 Viral Endgame Challenges',
      async () => {
        // 22a. Chapters 5-6 definitions, unlock chain (chibi -> guandu -> yiling) & headless simulation
        const guandu = mod.CAMPAIGNS.find((c) => c.id === 'guandu');
        const yiling = mod.CAMPAIGNS.find((c) => c.id === 'yiling');
        assert.ok(guandu && guandu.index === 5, '22a: guandu must exist at index 5');
        assert.ok(yiling && yiling.index === 6, '22a: yiling must exist at index 6');
        assert.equal(guandu.mapTheme, 'loess_pass');
        assert.equal(yiling.mapTheme, 'mountain_valley');
        assert.equal(guandu.victoryRule, 'slay_boss_or_siege');
        assert.equal(yiling.victoryRule, 'slay_boss_or_siege');
        assert.equal(guandu.waves.length, 4);
        assert.equal(yiling.waves.length, 4);
        assert.deepEqual([...mod.EXTENDED_STORY_CAMPAIGN_IDS], ['guandu', 'yiling']);
        assert.deepEqual([...mod.ALL_STORY_CAMPAIGN_IDS], [
          'hulao',
          'bowang',
          'changban',
          'chibi',
          'guandu',
          'yiling'
        ]);

        // Verify both chapters feature all 3 specialist enemy kinds
        for (const ch of [guandu, yiling]) {
          const kinds = new Set(ch.waves.flatMap((w) => w.spawns.map((s) => s.kind)));
          for (const specKind of ['banner_bearer', 'shield_guard', 'fire_sapper']) {
            assert.ok(kinds.has(specKind), `22a: ${ch.id} must spawn specialist enemy ${specKind}`);
          }
        }

        // Verify unlock chain: chibi -> guandu -> yiling
        mod.saveStore.resetAll();
        mod.saveStore.markTutorialDone();
        assert.equal(mod.isCampaignUnlocked('guandu'), false, '22a: guandu locked on fresh save');
        assert.equal(mod.isCampaignUnlocked('yiling'), false, '22a: yiling locked on fresh save');
        mod.saveStore.recordCampaignVictory('hulao', 3, 90, 60, 5, 1);
        mod.saveStore.recordCampaignVictory('bowang', 3, 100, 70, 6, 1);
        mod.saveStore.recordCampaignVictory('changban', 3, 110, 80, 7, 1);
        assert.equal(mod.isCampaignUnlocked('guandu'), false, '22a: guandu stays locked before chibi clear');
        assert.equal(mod.isCampaignUnlocked('yiling'), false, '22a: yiling stays locked before guandu clear');
        mod.saveStore.recordCampaignVictory('chibi', 2, 130, 95, 8, 2);
        assert.equal(mod.isCampaignUnlocked('guandu'), true, '22a: chibi clear unlocks guandu');
        assert.equal(mod.isCampaignUnlocked('yiling'), false, '22a: yiling stays locked until guandu clear');
        mod.saveStore.recordCampaignVictory('guandu', 2, 140, 110, 10, 2);
        assert.equal(mod.isCampaignUnlocked('yiling'), true, '22a: guandu clear unlocks yiling');

        // Headless simulation of Chapters 5 & 6
        const eng = new mod.GameEngine('guandu');
        for (const ch of [guandu, yiling]) {
          eng.startCampaign(ch, false);
          assert.equal(eng.gameMode, 'defense');
          assert.equal(eng.campaign.id, ch.id);
          stepAndAssertHealthy(eng, `chapter:${ch.id}`, 30, 0.05);
        }

        // Helper for clean specialist enemy test instances
        const makeTestEnemy = (uid, kind, row, x, y, overrides = {}) => ({
          uid,
          kind,
          name: kind,
          isBoss: false,
          row,
          x,
          y,
          hp: 600,
          maxHp: 600,
          atk: 25,
          speed: 40,
          rangePx: 38,
          attackTimer: 0.9,
          attackInterval: 1.0,
          statuses: { fire: 0, water: 0, wind: 0, lightning: 0, armorBreak: 0, charm: 0 },
          stunTimer: 0,
          hitFlash: 0,
          grainReward: 20,
          ironReward: 8,
          fortressDmg: 80,
          blockedByUid: null,
          bossSkillTimer: 0,
          ...overrides
        });

        // 22b-1. Specialist Enemy: banner_bearer aura (+18% speed & +20% atk within 170px; disabled when stunned)
        eng.startCampaign(guandu, false);
        eng.systemPaused = false;
        eng.paused = false;
        eng.pendingSpawns = [];
        eng.enemies = [];
        eng.heroes = [];
        eng.buildings = [];
        eng.allies = [];
        const lane2Pos = eng.cellCenter(2, 8);
        const runner = makeTestEnemy(98001, 'infantry', 2, lane2Pos.x, lane2Pos.y, {
          speed: 50,
          atk: 30
        });
        eng.enemies.push(runner);
        const xBeforeBase = runner.x;
        eng.update(0.1);
        const dxBase = xBeforeBase - runner.x;
        assert.equal(Boolean(runner.bannerBuffed), false, '22b: infantry alone has no banner buff');
        assert.ok(dxBase > 1, '22b: infantry advances cleanly without banner bearer');

        runner.x = lane2Pos.x;
        const bearer = makeTestEnemy(98002, 'banner_bearer', 2, lane2Pos.x + 90, lane2Pos.y, {
          speed: 33
        });
        eng.enemies.push(bearer);
        const xBeforeBuff = runner.x;
        eng.update(0.1);
        const dxBuffed = xBeforeBuff - runner.x;
        assert.equal(runner.bannerBuffed, true, '22b: banner_bearer within 170px must apply bannerBuffed');
        assert.ok(
          dxBuffed > dxBase * 1.12,
          `22b: banner_bearer aura must boost speed +18% (base=${dxBase.toFixed(2)}, buffed=${dxBuffed.toFixed(2)})`
        );

        // Verify +20% atk boost on barricade melee hit
        eng.grain = 600;
        eng.iron = 300;
        eng.selection = { kind: 'building', id: 'barricade' };
        assert.equal(eng.placeOnTile(2, 4), true);
        eng.selection = null;
        const barAtk = eng.buildings[0];
        eng.enemies = [];
        const hitterBase = makeTestEnemy(98003, 'infantry', 2, barAtk.x + 28, barAtk.y, {
          atk: 50,
          attackTimer: 0.01,
          attackInterval: 5.0
        });
        eng.enemies.push(hitterBase);
        const hp0 = barAtk.hp;
        eng.update(0.05);
        const meleeDmgBase = hp0 - barAtk.hp;
        assert.ok(meleeDmgBase > 0, '22b: baseline melee hit dealt damage');

        barAtk.hp = barAtk.maxHp;
        eng.enemies = [];
        const hitterBuffed = makeTestEnemy(98004, 'infantry', 2, barAtk.x + 28, barAtk.y, {
          atk: 50,
          attackTimer: 0.01,
          attackInterval: 5.0
        });
        const atkBearer = makeTestEnemy(98005, 'banner_bearer', 2, barAtk.x + 110, barAtk.y, {
          speed: 0
        });
        eng.enemies.push(hitterBuffed, atkBearer);
        const hp1 = barAtk.hp;
        eng.update(0.05);
        const meleeDmgBuffed = hp1 - barAtk.hp;
        assert.ok(
          meleeDmgBuffed >= Math.round(meleeDmgBase * 1.15),
          `22b: banner_bearer must boost atk +20% (base=${meleeDmgBase}, buffed=${meleeDmgBuffed})`
        );

        // Stunning banner_bearer disables aura
        atkBearer.stunTimer = 2.0;
        eng.update(0.05);
        assert.equal(Boolean(hitterBuffed.bannerBuffed), false, '22b: stunned banner_bearer must not grant aura');

        // 22b-2. Specialist Enemy: shield_guard (-55% physical arrow resist vs armorBreak / elemental bypass)
        eng.enemies = [];
        eng.buildings = [];
        eng.projectiles = [];
        // Ensure target cells are plain terrain so terrain multipliers are 1.0x
        const sgCell = eng.cellCenter(0, 7);
        eng.tiles[0][7].terrain = 'plain';
        eng.tiles[1][7].terrain = 'plain';
        eng.tiles[2][7].terrain = 'plain';
        const sgPhys = makeTestEnemy(98010, 'shield_guard', 0, sgCell.x, eng.cellCenter(0, 7).y, {
          hp: 1000,
          maxHp: 1000,
          speed: 0
        });
        const sgBreak = makeTestEnemy(98011, 'shield_guard', 1, sgCell.x, eng.cellCenter(1, 7).y, {
          hp: 1000,
          maxHp: 1000,
          speed: 0,
          statuses: { fire: 0, water: 0, wind: 0, lightning: 0, armorBreak: 5.0, charm: 0 }
        });
        const sgElem = makeTestEnemy(98012, 'shield_guard', 2, sgCell.x, eng.cellCenter(2, 7).y, {
          hp: 1000,
          maxHp: 1000,
          speed: 0
        });
        eng.enemies.push(sgPhys, sgBreak, sgElem);
        eng.spawnProjectile({
          uid: 98101,
          fromEnemy: false,
          kind: 'arrow',
          row: 0,
          x: sgPhys.x - 10,
          y: sgPhys.y,
          vx: 500,
          vy: 0,
          dmg: 100,
          splashRadius: 0,
          pierce: 1,
          siegeMult: 1,
          life: 0.5,
          color: '#ffd166'
        });
        eng.spawnProjectile({
          uid: 98102,
          fromEnemy: false,
          kind: 'arrow',
          row: 1,
          x: sgBreak.x - 10,
          y: sgBreak.y,
          vx: 500,
          vy: 0,
          dmg: 100,
          splashRadius: 0,
          pierce: 1,
          siegeMult: 1,
          life: 0.5,
          color: '#ffd166'
        });
        eng.spawnProjectile({
          uid: 98103,
          fromEnemy: false,
          kind: 'fire_arrow',
          row: 2,
          x: sgElem.x - 10,
          y: sgElem.y,
          vx: 500,
          vy: 0,
          dmg: 100,
          splashRadius: 0,
          pierce: 1,
          applyStatus: 'fire',
          siegeMult: 1,
          life: 0.5,
          color: '#ff6d3b'
        });
        eng.update(0.05);
        const dmgPhys = 1000 - sgPhys.hp;
        const dmgBreak = 1000 - sgBreak.hp;
        const dmgElem = 1000 - sgElem.hp;
        assert.ok(
          dmgPhys > 0 && dmgPhys <= 50,
          `22b: shield_guard must resist physical arrows by 55% (got dmg=${dmgPhys})`
        );
        assert.ok(
          dmgBreak >= 120 && dmgBreak > dmgPhys * 2,
          `22b: armorBreak must bypass shield_guard resist (got dmg=${dmgBreak} vs phys=${dmgPhys})`
        );
        assert.ok(
          dmgElem >= 95 && dmgElem > dmgPhys * 1.8,
          `22b: elemental hit must bypass shield_guard resist (got dmg=${dmgElem} vs phys=${dmgPhys})`
        );

        // 22b-3. Specialist Enemy: fire_sapper detonation (+ oil ignition) vs water/stun defuse (+25 grain)
        eng.enemies = [];
        eng.buildings = [];
        eng.projectiles = [];
        eng.tiles[2][5].terrain = 'plain';
        eng.tiles[2][6].terrain = 'grass_oil';
        eng.tiles[2][6].burningTimer = 0;
        eng.grain = 600;
        eng.iron = 300;
        eng.selection = { kind: 'building', id: 'barricade' };
        assert.equal(eng.placeOnTile(2, 5), true);
        eng.selection = null;
        const sapTarget = eng.buildings[0];
        const sapHp0 = sapTarget.hp;
        const sapperBoom = makeTestEnemy(98020, 'fire_sapper', 2, sapTarget.x + 26, sapTarget.y, {
          hp: 145,
          maxHp: 145,
          atk: 20,
          attackTimer: 0.01
        });
        eng.enemies.push(sapperBoom);
        eng.update(0.05);
        assert.ok(
          sapHp0 - sapTarget.hp >= 95,
          `22b: fire_sapper detonation must deal heavy AoE damage to barricade (lost=${sapHp0 - sapTarget.hp})`
        );
        assert.ok(
          eng.tiles[2][6].burningTimer > 0,
          '22b: fire_sapper detonation must ignite adjacent grass_oil tile'
        );

        // Water defuse awards +25 grain & prevents detonation on death
        sapTarget.hp = sapTarget.maxHp;
        eng.enemies = [];
        const sapperWater = makeTestEnemy(98021, 'fire_sapper', 2, sapTarget.x + 40, sapTarget.y, {
          hp: 100,
          maxHp: 100,
          statuses: { fire: 0, water: 3.0, wind: 0, lightning: 0, armorBreak: 0, charm: 0 }
        });
        eng.enemies.push(sapperWater);
        const grainBeforeWaterDefuse = eng.grain;
        eng.update(0.05);
        assert.ok(
          eng.grain >= grainBeforeWaterDefuse + 25,
          '22b: water-doused fire_sapper must defuse and award +25 grain'
        );
        const barHpBeforeDefusedDeath = sapTarget.hp;
        sapperWater.hp = 1;
        eng.spawnProjectile({
          uid: 98109,
          fromEnemy: false,
          kind: 'arrow',
          row: 2,
          x: sapperWater.x - 8,
          y: sapperWater.y,
          vx: 450,
          vy: 0,
          dmg: 30,
          splashRadius: 0,
          pierce: 1,
          siegeMult: 1,
          life: 0.4,
          color: '#ffd166'
        });
        eng.update(0.05);
        assert.equal(
          sapTarget.hp,
          barHpBeforeDefusedDeath,
          '22b: defused fire_sapper must NOT detonate upon death next to barricade'
        );

        // Stun defuse awards +25 grain
        eng.enemies = [];
        const sapperStun = makeTestEnemy(98022, 'fire_sapper', 1, 740, eng.cellCenter(1, 8).y, {
          hp: 145,
          maxHp: 145,
          stunTimer: 1.5
        });
        eng.enemies.push(sapperStun);
        const grainBeforeStunDefuse = eng.grain;
        eng.update(0.05);
        assert.ok(
          eng.grain >= grainBeforeStunDefuse + 25,
          '22b: stunned fire_sapper must defuse and award +25 grain'
        );

        // 22c. ALL 6 Viral Endgame Challenges
        assert.equal(mod.ENDGAME_CHALLENGES.length, 6, '22c: expected exactly 6 viral endgame challenges');
        const expectedEgIds = [
          'bowang_100grain',
          'hulao_lubu_clutch',
          'changban_zhaoyun_solo',
          'chibi_east_wind',
          'guandu_supply_raid',
          'xicheng_empty_fort_clutch'
        ];
        for (const egId of expectedEgIds) {
          const eg = mod.ENDGAME_CHALLENGES.find((x) => x.id === egId);
          assert.ok(eg, `22c: missing endgame challenge ${egId}`);
          eng.startEndgameChallenge(eg.id, false);
          assert.equal(eng.activeEndgameChallengeId, eg.id);
          assert.ok(eng.heroes.length >= 2, `22c (${eg.id}): >=2 pre-deployed heroes`);
          assert.ok(eng.enemies.length >= 5, `22c (${eg.id}): >=5 pressure enemies`);
          assert.ok(eng.ownHp < eng.ownMaxHp * 0.5, `22c (${eg.id}): low-HP clutch tension`);
          assert.ok(eng.comboEnergy >= 90, `22c (${eg.id}): combo energy >=90%`);
          stepAndAssertHealthy(eng, `endgame:${eg.id}`, 20, 0.05);
        }

        mod.saveStore.resetAll();
        return 'Chapters 5-6 (chibi->guandu->yiling + headless sim), 3 specialist enemies (banner/shield/sapper) & 6/6 viral endgame challenges verified';
      }
    );

    // ------------------------------------------------------------------
    // Suite 23: v4.0.0 6 Mechanical Stratagems, 1x Free Reroll, 3s Build Undo & Non-IAP Daily Supply
    // ------------------------------------------------------------------
    await runCheck(
      '23. v4.0.0 6 Mechanical Stratagems, 1x Free Reroll, 3s Build Undo & Non-IAP Daily Supply',
      async () => {
        mod.saveStore.resetAll();
        mod.saveStore.markTutorialDone();
        assert.equal(mod.STRATAGEM_POOL.length, 18, '23a: STRATAGEM_POOL must contain 18 stratagems');
        const newStratIds = [
          'arrow_wind_infuse',
          'barricade_thorns_blast',
          'hero_swap_shockwave',
          'ambush_vanguard',
          'boss_hunter_bounty',
          'elemental_chain_amp'
        ];
        for (const sid of newStratIds) {
          assert.ok(
            mod.STRATAGEM_POOL.some((s) => s.id === sid),
            `23a: missing v4.0.0 stratagem ${sid}`
          );
        }

        const eng = new mod.GameEngine('bowang');
        const makeDummyEnemy = (uid, row, x, y, overrides = {}) => ({
          uid,
          kind: 'infantry',
          name: '敌卒',
          isBoss: false,
          row,
          x,
          y,
          hp: 1200,
          maxHp: 1200,
          atk: 24,
          speed: 0,
          rangePx: 40,
          attackTimer: 1.0,
          attackInterval: 1.2,
          statuses: { fire: 0, water: 0, wind: 0, lightning: 0, armorBreak: 0, charm: 0 },
          stunTimer: 0,
          hitFlash: 0,
          grainReward: 15,
          ironReward: 5,
          fortressDmg: 40,
          blockedByUid: null,
          bossSkillTimer: 0,
          ...overrides
        });

        // 23a-1. arrow_wind_infuse: Arrow Tower applies 'wind' on every 2nd shot
        eng.startCampaign('bowang', false);
        eng.systemPaused = false;
        eng.paused = false;
        eng.pendingSpawns = [];
        eng.enemies = [];
        eng.grain = 800;
        eng.iron = 400;
        eng.pickedStratagems.add('arrow_wind_infuse');
        eng.tiles[2][2].terrain = 'plain';
        eng.selection = { kind: 'building', id: 'arrow_tower' };
        assert.equal(eng.placeOnTile(2, 2), true);
        eng.selection = null;
        const tower = eng.buildings[0];
        const targetPos = eng.cellCenter(2, 5);
        const windDummy = makeDummyEnemy(98201, 2, targetPos.x, targetPos.y);
        eng.enemies.push(windDummy);
        // Fire shot 1
        eng.projectiles = [];
        tower.actionTimer = 0.01;
        eng.update(0.05);
        assert.equal(eng.projectiles.length, 1, '23a-1: arrow tower shot 1 spawned');
        assert.equal(eng.projectiles[0].applyStatus, undefined, '23a-1: shot 1 must not be wind-infused');
        // Fire shot 2
        eng.projectiles = [];
        tower.actionTimer = 0.01;
        eng.update(0.05);
        assert.equal(eng.projectiles.length, 1, '23a-1: arrow tower shot 2 spawned');
        assert.equal(eng.projectiles[0].applyStatus, 'wind', '23a-1: shot 2 must apply wind status');

        // 23a-2. barricade_thorns_blast: AoE shockwave + stun under attack and on break
        eng.buildings = [];
        eng.enemies = [];
        eng.projectiles = [];
        eng.pickedStratagems.add('barricade_thorns_blast');
        eng.tiles[2][4].terrain = 'plain';
        eng.selection = { kind: 'building', id: 'barricade' };
        assert.equal(eng.placeOnTile(2, 4), true);
        eng.selection = null;
        const thornsBar = eng.buildings[0];
        const attacker = makeDummyEnemy(98202, 2, thornsBar.x + 28, thornsBar.y, {
          hp: 800,
          maxHp: 800,
          atk: 25,
          attackTimer: 0.01
        });
        eng.enemies.push(attacker);
        eng.update(0.05);
        assert.ok(attacker.stunTimer >= 1.0, '23a-2: barricade_thorns_blast must stun attacker under attack');
        assert.ok(attacker.hp < 760, '23a-2: barricade_thorns_blast must deal shockwave damage');
        // Test on-break blast
        const bystander = makeDummyEnemy(98203, 2, thornsBar.x + 70, thornsBar.y, { hp: 800, maxHp: 800 });
        eng.enemies.push(bystander);
        thornsBar.hp = 0;
        eng.update(0.05);
        assert.ok(bystander.stunTimer >= 1.0, '23a-2: barricade break must emit shockwave + stun');
        assert.ok(bystander.hp < 800, '23a-2: barricade break shockwave must damage nearby enemies');

        // 23a-3. hero_swap_shockwave: -65% reposition CD (1.75s) + AoE knockback & armorBreak
        eng.enemies = [];
        eng.heroes = [];
        eng.buildings = [];
        eng.pickedStratagems.add('hero_swap_shockwave');
        eng.tiles[2][3].terrain = 'plain';
        eng.tiles[2][5].terrain = 'plain';
        eng.selection = { kind: 'hero', id: 'zhangfei' };
        assert.equal(eng.placeOnTile(2, 3), true);
        eng.selection = null;
        const zf = eng.heroes[0];
        const dstPos = eng.cellCenter(2, 5);
        const swapVictim = makeDummyEnemy(98204, 2, dstPos.x + 40, dstPos.y, { hp: 900, maxHp: 900 });
        eng.enemies.push(swapVictim);
        const victimX0 = swapVictim.x;
        assert.equal(eng.startRepositionHero(zf.uid), true);
        assert.equal(eng.executeReposition(2, 5), true);
        assert.ok(
          eng.heroMoveCooldowns[zf.uid] <= 1.8 && eng.heroMoveCooldowns[zf.uid] >= 1.7,
          `23a-3: reposition CD must drop by 65% to ~1.75s (got ${eng.heroMoveCooldowns[zf.uid]})`
        );
        assert.ok(swapVictim.x > victimX0, '23a-3: landing shockwave must knock back nearby enemy');
        assert.ok(swapVictim.statuses.armorBreak >= 4.5, '23a-3: landing shockwave must apply armorBreak');
        assert.ok(swapVictim.hp < 900, '23a-3: landing shockwave must damage nearby enemy');

        // 23a-4. ambush_vanguard: wave start spawns 2 elite vanguard allies on enemy lanes
        eng.allies = [];
        eng.awaitingStratagem = true;
        eng.pickStratagem('ambush_vanguard');
        assert.ok(
          eng.allies.length >= 2 && eng.allies.filter((a) => a.kind === 'elite').length >= 2,
          `23a-4: ambush_vanguard must spawn 2 elite vanguard allies on wave start (got ${eng.allies.length})`
        );

        // 23a-5. boss_hunter_bounty: +25% Boss dmg & doubled Boss interrupt rewards
        eng.startCampaign('bowang', false);
        eng.systemPaused = false;
        eng.paused = false;
        eng.pendingSpawns = [];
        eng.enemies = [];
        eng.heroes = [];
        eng.buildings = [];
        eng.tiles[2][7].terrain = 'plain';
        const bPos = eng.cellCenter(2, 7);
        const bossNoBounty = makeDummyEnemy(98210, 2, bPos.x, bPos.y, {
          kind: 'boss_huaxiong',
          name: '猛将华雄',
          isBoss: true,
          hp: 2000,
          maxHp: 2000,
          bossSkillTimer: 99
        });
        eng.enemies.push(bossNoBounty);
        eng.spawnProjectile({
          uid: 98211,
          fromEnemy: false,
          kind: 'arrow',
          row: 2,
          x: bPos.x - 10,
          y: bPos.y,
          vx: 500,
          vy: 0,
          dmg: 100,
          splashRadius: 0,
          pierce: 1,
          siegeMult: 1,
          life: 0.4,
          color: '#ffd166'
        });
        eng.update(0.05);
        const bossDmgBase = 2000 - bossNoBounty.hp;

        eng.pickedStratagems.add('boss_hunter_bounty');
        bossNoBounty.hp = 2000;
        eng.spawnProjectile({
          uid: 98212,
          fromEnemy: false,
          kind: 'arrow',
          row: 2,
          x: bPos.x - 10,
          y: bPos.y,
          vx: 500,
          vy: 0,
          dmg: 100,
          splashRadius: 0,
          pierce: 1,
          siegeMult: 1,
          life: 0.4,
          color: '#ffd166'
        });
        eng.update(0.05);
        const bossDmgBounty = 2000 - bossNoBounty.hp;
        assert.ok(
          bossDmgBounty >= Math.round(bossDmgBase * 1.22),
          `23a-5: boss_hunter_bounty must boost Boss dmg +25% (base=${bossDmgBase}, bounty=${bossDmgBounty})`
        );

        // Verify doubled interrupt rewards (+80 grain & +36% combo energy)
        bossNoBounty.bossSkillTimer = 0.01;
        eng.update(0.05);
        assert.ok((bossNoBounty.bossChargeTimer ?? 0) > 1.5, '23a-5: Boss entered charge telegraph');
        eng.comboEnergy = 10;
        const grainPreInt = eng.grain;
        eng.commanderCooldowns.artillery = 0;
        eng.armCommanderSkill('artillery');
        eng.castCommanderSkillAt(bossNoBounty.x, bossNoBounty.y);
        assert.equal(bossNoBounty.bossChargeTimer, 0, '23a-5: Boss interrupted');
        assert.ok(
          eng.grain >= grainPreInt + 80,
          `23a-5: boss_hunter_bounty must double interrupt grain (+80, got +${eng.grain - grainPreInt})`
        );
        assert.ok(
          eng.comboEnergy >= 10 + 36,
          `23a-5: boss_hunter_bounty must double interrupt combo energy (+36%, got ${eng.comboEnergy})`
        );

        // 23a-6. elemental_chain_amp: bonus AoE splash + extra +6% combo energy on reaction
        const runReactionTrial = (withAmp) => {
          const e2 = new mod.GameEngine('bowang');
          e2.startCampaign('bowang', false);
          e2.systemPaused = false;
          e2.paused = false;
          e2.pendingSpawns = [];
          e2.enemies = [];
          e2.heroes = [];
          e2.buildings = [];
          if (withAmp) e2.pickedStratagems.add('elemental_chain_amp');
          e2.comboEnergy = 10;
          e2.tiles[2][7].terrain = 'plain';
          const p0 = e2.cellCenter(2, 7);
          const primary = makeDummyEnemy(98220, 2, p0.x, p0.y, {
            hp: 1500,
            maxHp: 1500,
            statuses: { fire: 0, water: 0, wind: 5.0, lightning: 0, armorBreak: 0, charm: 0 }
          });
          const nearby = makeDummyEnemy(98221, 2, p0.x + 85, p0.y, { hp: 1500, maxHp: 1500 });
          e2.enemies.push(primary, nearby);
          e2.spawnProjectile({
            uid: 98222,
            fromEnemy: false,
            kind: 'fire_arrow',
            row: 2,
            x: primary.x - 10,
            y: primary.y,
            vx: 500,
            vy: 0,
            dmg: 40,
            splashRadius: 0,
            pierce: 1,
            applyStatus: 'fire',
            siegeMult: 1,
            life: 0.4,
            color: '#ff6d3b'
          });
          e2.update(0.05);
          return { comboEnergy: e2.comboEnergy, nearbyLostHp: 1500 - nearby.hp };
        };
        const reactBase = runReactionTrial(false);
        const reactAmp = runReactionTrial(true);
        assert.ok(
          reactAmp.comboEnergy >= reactBase.comboEnergy + 5.5,
          `23a-6: elemental_chain_amp must grant extra +6% combo energy (base=${reactBase.comboEnergy}, amp=${reactAmp.comboEnergy})`
        );
        assert.ok(
          reactAmp.nearbyLostHp > reactBase.nearbyLostHp + 40,
          `23a-6: elemental_chain_amp must trigger bonus AoE splash (base=${reactBase.nearbyLostHp}, amp=${reactAmp.nearbyLostHp})`
        );

        // 23b. 1x Free Stratagem Reroll (natural wave clear -> canReroll -> reroll -> 2nd blocked)
        eng.startCampaign('bowang', false);
        eng.systemPaused = false;
        eng.paused = false;
        eng.deploymentHoldActive = false;
        eng.pendingSpawns = [];
        eng.enemies = [];
        for (let step = 0; step < 15; step++) eng.update(0.1);
        assert.equal(eng.awaitingStratagem, true, '23b: clearing wave 0 opens stratagem picker');
        assert.equal(eng.canRerollStratagems(), true, '23b: 1 free reroll available');
        assert.equal(mod.buildBattleHudSnapshot(eng).canRerollStratagems, true);
        const firstChoiceIds = eng.stratagemChoices.map((s) => s.id);
        assert.equal(firstChoiceIds.length, 3);
        assert.equal(eng.rerollStratagems(), true, '23b: first reroll succeeds');
        const secondChoiceIds = eng.stratagemChoices.map((s) => s.id);
        assert.equal(secondChoiceIds.length, 3);
        assert.ok(
          secondChoiceIds.every((id) => !firstChoiceIds.includes(id)),
          '23b: rerolled choices must be 3 fresh stratagems'
        );
        assert.equal(eng.canRerollStratagems(), false, '23b: canRerollStratagems becomes false after 1st use');
        assert.equal(mod.buildBattleHudSnapshot(eng).canRerollStratagems, false);
        assert.equal(eng.rerollStratagems(), false, '23b: second reroll attempt must be blocked');

        // 23c. 3-Second Free Build Undo (100% refund + tile freed + expiry after >3s)
        eng.startCampaign('hulao', false);
        eng.systemPaused = false;
        eng.paused = false;
        eng.pendingSpawns = [];
        eng.enemies = [];
        eng.grain = 500;
        eng.iron = 200;
        eng.tiles[2][3].terrain = 'plain';
        eng.tiles[2][4].terrain = 'plain';
        eng.selection = { kind: 'building', id: 'arrow_tower' };
        assert.equal(eng.placeOnTile(2, 3), true);
        eng.selection = null;
        const atDef = mod.BUILDING_DEFS.arrow_tower;
        assert.equal(eng.grain, 500 - atDef.grainCost);
        assert.equal(eng.iron, 200 - atDef.ironCost);
        const undoInfo = eng.getUndoBuildInfo();
        assert.ok(undoInfo && undoInfo.kind === 'building' && undoInfo.remainingSec > 2.9, '23c: undo window active');
        assert.ok(mod.buildBattleHudSnapshot(eng).undoBuildInfo !== null, '23c: viewModel exposes undoBuildInfo');
        assert.equal(eng.tiles[2][3].occupantKind, 'building');
        assert.equal(eng.undoLastBuild(), true, '23c: undoLastBuild succeeds within 3s');
        assert.equal(eng.grain, 500, '23c: 100% grain refunded');
        assert.equal(eng.iron, 200, '23c: 100% iron refunded');
        assert.equal(eng.tiles[2][3].occupantKind, 'none', '23c: tile occupant freed');
        assert.equal(eng.tiles[2][3].occupantId, null);
        assert.equal(eng.buildings.length, 0, '23c: building removed cleanly');
        assert.equal(eng.getUndoBuildInfo(), null, '23c: undo cleared after use');

        // Hero undo + expiry after >3.0s (keep a pending spawn far out so wave stays active past 3.0s)
        eng.pendingSpawns = [{ triggerTime: 99, row: 2, kind: 'infantry' }];
        eng.selection = { kind: 'hero', id: 'guanyu' };
        assert.equal(eng.placeOnTile(2, 4), true);
        eng.selection = null;
        assert.equal(eng.getUndoBuildInfo()?.kind, 'hero');
        for (let step = 0; step < 32; step++) eng.update(0.1);
        assert.equal(eng.getUndoBuildInfo(), null, '23c: undo window must expire after >3.0s');
        assert.equal(eng.undoLastBuild(), false, '23c: undoLastBuild blocked after expiry');

        // 23d. Non-IAP Daily Supply (once per day, normal vs IAA 2x doubled, zero IAP)
        mod.saveStore.resetAll();
        assert.equal(mod.WX_PRIVACY_COMPLIANCE_MANIFEST.usesVirtualPaymentOrIAP, false, '23d: zero IAP invariant');
        assert.equal(mod.canClaimDailySupply('2026-12-20'), true);
        const coinsDay0 = mod.saveStore.data.treasury.coins;
        const ironDay0 = mod.saveStore.data.treasury.refinedIron;
        const claim1 = mod.claimDailySupply(false, '2026-12-20');
        assert.equal(claim1.claimed, true);
        assert.equal(claim1.doubled, false);
        assert.ok(claim1.coinsGranted > 0 && claim1.refinedIronGranted > 0);
        assert.equal(mod.saveStore.data.treasury.coins, coinsDay0 + claim1.coinsGranted);
        assert.equal(mod.saveStore.data.treasury.refinedIron, ironDay0 + claim1.refinedIronGranted);
        assert.equal(mod.canClaimDailySupply('2026-12-20'), false, '23d: already claimed today');
        const claimDup = mod.claimDailySupply(true, '2026-12-20');
        assert.equal(claimDup.claimed, false, '23d: second claim same day must be rejected');
        assert.equal(claimDup.coinsGranted, 0);

        // Next calendar day allows IAA 2x doubled claim
        assert.equal(mod.canClaimDailySupply('2026-12-21'), true);
        const claim2 = mod.claimDailySupply(true, '2026-12-21');
        assert.equal(claim2.claimed, true);
        assert.equal(claim2.doubled, true);
        assert.equal(claim2.coinsGranted, claim1.coinsGranted * 2);
        assert.equal(claim2.refinedIronGranted, claim1.refinedIronGranted * 2);
        assert.equal(mod.canClaimDailySupply('2026-12-21'), false);

        mod.saveStore.resetAll();
        return '6/6 mechanical stratagems + 1x free reroll + 3s free build undo (refund/free/expiry) + non-IAP daily supply verified';
      }
    );

    // ------------------------------------------------------------------
    // Suite 24: v4.0.0 Full Bilingual Localization, Audio Compressor/SFX/Voices & Runtime P2P Config
    // ------------------------------------------------------------------
    await runCheck(
      '24. v4.0.0 Bilingual Data Localization, Audio Compressor + Multi-Line Voices & Runtime P2P Config',
      async () => {
        const HAS_CJK = /[\u4e00-\u9fff]/;
        const assertCleanEn = (val, label) => {
          assert.ok(typeof val === 'string' && val.trim().length > 0, `24a: empty en-US ${label}`);
          assert.ok(!HAS_CJK.test(val), `24a: CJK leaked in en-US ${label}: "${val}"`);
        };
        const assertIntactZh = (val, label) => {
          assert.ok(typeof val === 'string' && val.trim().length > 0, `24a: empty zh-CN ${label}`);
          assert.ok(HAS_CJK.test(val), `24a: missing Chinese text in zh-CN ${label}: "${val}"`);
        };

        // 24a. Full dataLocale.ts coverage across 12 heroes, 6 buildings, 9 campaigns, 12 gears, 18 stratagems, 8 combos, 6 endgames
        const heroIds = Object.keys(mod.HERO_DEFS);
        assert.equal(heroIds.length, 12, '24a: expected 12 heroes');
        for (const id of heroIds) {
          const en = mod.getHeroText(id, 'en-US');
          const zh = mod.getHeroText(id, 'zh-CN');
          for (const k of ['name', 'title', 'guardDesc', 'assaultDesc', 'skillName', 'skillDesc']) {
            assertCleanEn(en[k], `hero.${id}.${k}`);
            assertIntactZh(zh[k], `hero.${id}.${k}`);
          }
          assert.equal(zh.name, mod.HERO_DEFS[id].name);
        }

        const buildingIds = Object.keys(mod.BUILDING_DEFS);
        assert.equal(buildingIds.length, 6, '24a: expected 6 buildings');
        for (const id of buildingIds) {
          const en = mod.getBuildingText(id, 'en-US');
          const zh = mod.getBuildingText(id, 'zh-CN');
          for (const k of ['name', 'roleTag', 'desc']) {
            assertCleanEn(en[k], `building.${id}.${k}`);
            assertIntactZh(zh[k], `building.${id}.${k}`);
          }
          assert.equal(en.tierNames.length, 4);
          assert.equal(zh.tierNames.length, 4);
          for (let ti = 0; ti < 4; ti++) {
            assertCleanEn(en.tierNames[ti], `building.${id}.tierNames[${ti}]`);
            assertIntactZh(zh.tierNames[ti], `building.${id}.tierNames[${ti}]`);
          }
        }

        const campaignIds = [
          'hulao',
          'bowang',
          'changban',
          'chibi',
          'guandu',
          'yiling',
          'sandbox',
          'endless',
          'trial'
        ];
        assert.equal(campaignIds.length, 9);
        for (const id of campaignIds) {
          const en = mod.getCampaignText(id, 'en-US');
          const zh = mod.getCampaignText(id, 'zh-CN');
          for (const k of [
            'name',
            'subtitle',
            'difficulty',
            'strategyName',
            'strategyDesc',
            'counterTip',
            'victoryRuleLabel',
            'threeStarHint'
          ]) {
            assertCleanEn(en[k], `campaign.${id}.${k}`);
            assertIntactZh(zh[k], `campaign.${id}.${k}`);
          }
        }

        const gearIds = Object.keys(mod.GEAR_DEFS);
        assert.equal(gearIds.length, 12, '24a: expected 12 gears');
        for (const id of gearIds) {
          const en = mod.getGearText(id, 'en-US');
          const zh = mod.getGearText(id, 'zh-CN');
          assertCleanEn(en.name, `gear.${id}.name`);
          assertCleanEn(en.desc, `gear.${id}.desc`);
          if (en.specialDesc) assertCleanEn(en.specialDesc, `gear.${id}.specialDesc`);
          assertIntactZh(zh.name, `gear.${id}.name`);
          assertIntactZh(zh.desc, `gear.${id}.desc`);
        }

        assert.equal(mod.STRATAGEM_POOL.length, 18, '24a: expected 18 stratagems');
        for (const s of mod.STRATAGEM_POOL) {
          const en = mod.getStratagemText(s.id, 'en-US');
          const zh = mod.getStratagemText(s.id, 'zh-CN');
          for (const k of ['name', 'tag', 'desc']) {
            assertCleanEn(en[k], `stratagem.${s.id}.${k}`);
            assertIntactZh(zh[k], `stratagem.${s.id}.${k}`);
          }
        }

        assert.equal(mod.COMBO_DEFS.length, 8, '24a: expected 8 combos');
        for (const c of mod.COMBO_DEFS) {
          const en = mod.getComboText(c.id, 'en-US');
          const zh = mod.getComboText(c.id, 'zh-CN');
          for (const k of ['name', 'ultName', 'minorDesc', 'passiveDesc', 'ultDesc']) {
            assertCleanEn(en[k], `combo.${c.id}.${k}`);
            assertIntactZh(zh[k], `combo.${c.id}.${k}`);
          }
        }

        assert.equal(mod.ENDGAME_CHALLENGES.length, 6, '24a: expected 6 endgames');
        for (const eg of mod.ENDGAME_CHALLENGES) {
          const en = mod.getEndgameText(eg.id, 'en-US');
          const zh = mod.getEndgameText(eg.id, 'zh-CN');
          for (const k of ['title', 'shortTitle', 'hookLine']) {
            assertCleanEn(en[k], `endgame.${eg.id}.${k}`);
            assertIntactZh(zh[k], `endgame.${eg.id}.${k}`);
          }
        }

        // Verify localizeRuntimeText O(1) passthrough in zh-CN & rich English translation in en-US
        const runtimeSamples = [
          { src: '烈焰燎原', expectSub: 'Wildfire' },
          { src: '感电连锁', expectSub: 'Electro-Chain' },
          { src: '滚烫蒸汽', expectSub: 'Scalding Steam' },
          { src: '雷暴聚怪', expectSub: 'Storm Vortex' },
          { src: '破招打断', expectSub: 'Counter-Interrupt' },
          { src: '五连斩', expectSub: '5-Kill Spree' },
          { src: '十连无双', expectSub: '10-Kill Rampage' },
          { src: '+40粮 +20铁 +50铜钱', expectSub: '40G' }
        ];
        mod.setLocale('zh-CN');
        for (const item of runtimeSamples) {
          assert.strictEqual(
            mod.localizeRuntimeText(item.src),
            item.src,
            `24a: zh-CN localizeRuntimeText must be strict O(1) passthrough for "${item.src}"`
          );
        }
        mod.setLocale('en-US');
        for (const item of runtimeSamples) {
          const tr = mod.localizeRuntimeText(item.src);
          assertCleanEn(tr, `runtime("${item.src}")`);
          assert.ok(
            tr.includes(item.expectSub),
            `24a: expected "${item.src}" -> "${tr}" to contain "${item.expectSub}"`
          );
        }
        mod.setLocale('zh-CN');

        // 24b. Audio Master DynamicsCompressorNode + playBossInterrupt / playUndoRefund + HERO_VOICES.altLines
        const prevAudioCtx = globalThis.window.AudioContext;
        const connections = [];
        let compressorsCreated = 0;
        let oscillatorsStarted = 0;
        let buffersStarted = 0;
        const makeParam = (init = 0) => ({
          value: init,
          setValueAtTime: () => {},
          linearRampToValueAtTime: () => {},
          exponentialRampToValueAtTime: () => {},
          setTargetAtTime: () => {},
          cancelScheduledValues: () => {}
        });
        const makeNode = (kind) => ({
          _kind: kind,
          gain: makeParam(1),
          threshold: makeParam(-10),
          knee: makeParam(12),
          ratio: makeParam(4),
          attack: makeParam(0.003),
          release: makeParam(0.12),
          frequency: makeParam(440),
          Q: makeParam(1),
          type: 'sine',
          buffer: null,
          connect(dest) {
            connections.push([kind, dest?._kind ?? 'unknown']);
            return dest;
          },
          disconnect() {},
          start() {
            if (kind === 'osc') oscillatorsStarted++;
            if (kind === 'bufsrc') buffersStarted++;
          },
          stop() {}
        });

        class MockWebAudioContext {
          constructor() {
            this.state = 'running';
            this.currentTime = 1.0;
            this.sampleRate = 44100;
            this.destination = { _kind: 'destination' };
          }
          resume() {
            return Promise.resolve();
          }
          createGain() {
            return makeNode('gain');
          }
          createDynamicsCompressor() {
            compressorsCreated++;
            return makeNode(compressorsCreated === 1 ? 'masterCompressor' : 'bgmCompressor');
          }
          createBiquadFilter() {
            return makeNode('biquad');
          }
          createOscillator() {
            return makeNode('osc');
          }
          createBufferSource() {
            return makeNode('bufsrc');
          }
          createBuffer(_ch, len) {
            return { getChannelData: () => new Float32Array(len) };
          }
        }

        try {
          globalThis.window.AudioContext = MockWebAudioContext;
          mod.sound.unlock();
          assert.equal(mod.sound.hasMasterCompressor(), true, '24b: master DynamicsCompressorNode must be active');
          assert.ok(compressorsCreated >= 1, '24b: createDynamicsCompressor called');
          assert.ok(
            connections.some(([a, b]) => a === 'gain' && b === 'masterCompressor') &&
              connections.some(([a, b]) => a === 'masterCompressor' && b === 'destination'),
            '24b: masterGain must route through masterCompressor -> destination'
          );

          mod.sound.applyAudioSettings({ sfxMuted: false, volume: 0.8, sfxVolume: 0.9 }, false);
          const osc0 = oscillatorsStarted;
          const buf0 = buffersStarted;
          mod.sound.playBossInterrupt();
          assert.ok(oscillatorsStarted > osc0 && buffersStarted > buf0, '24b: playBossInterrupt emits gong + chord');
          const osc1 = oscillatorsStarted;
          mod.sound.playUndoRefund();
          assert.ok(oscillatorsStarted > osc1, '24b: playUndoRefund emits refund chime');
        } finally {
          if (prevAudioCtx === undefined) delete globalThis.window.AudioContext;
          else globalThis.window.AudioContext = prevAudioCtx;
        }

        // Verify all 12 heroes have >=2 altLines & playHeroVoice rotates lines without mutating HERO_VOICES
        for (const hid of heroIds) {
          const hv = mod.HERO_VOICES[hid];
          assert.ok(hv, `24b: missing HERO_VOICES[${hid}]`);
          assert.ok(
            Array.isArray(hv.altLines) && hv.altLines.length >= 2,
            `24b: HERO_VOICES[${hid}].altLines must have >=2 battle lines`
          );
          const uniq = new Set([hv.line, ...hv.altLines]);
          assert.equal(uniq.size, 1 + hv.altLines.length, `24b: duplicate voice lines on ${hid}`);
        }
        const origGyLine = mod.HERO_VOICES.guanyu.line;
        mod.sound.playHeroVoice('zhangfei'); // clear any prior guanyu debounce from earlier suites
        const gyLinesSeen = [];
        for (let tIdx = 0; tIdx < 3; tIdx++) {
          const ev = mod.sound.playHeroVoice('guanyu');
          assert.ok(ev && ev.line, '24b: playHeroVoice returns voice event');
          gyLinesSeen.push(ev.line);
          mod.sound.playHeroVoice('liubei'); // alternate hero to bypass 2s same-hero debounce
        }
        assert.equal(new Set(gyLinesSeen).size, 3, '24b: repeated hero voice triggers must rotate across 3 lines');
        assert.equal(mod.HERO_VOICES.guanyu.line, origGyLine, '24b: HERO_VOICES definition must not be mutated');

        // 24c. runtimeConfig.ts P2P config parsing
        const prevFetch = globalThis.fetch;
        try {
          const diskConfigJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'config.json'), 'utf8'));
          globalThis.fetch = async () => ({ ok: true, json: async () => diskConfigJson });
          await mod.loadRuntimeConfig();
          assert.equal(
            mod.getRuntimeP2pConfig(),
            undefined,
            '24c: empty default public/config.json p2p must normalize to undefined (zero extra requests)'
          );

          const customConfig = {
            ...diskConfigJson,
            p2p: {
              peerServer: { host: 'signal.sanguo.cn', port: 9000, path: '/peer', secure: true },
              iceServers: [
                { urls: 'stun:stun.qq.com:3478' },
                { urls: ['turns:turn.sanguo.cn:5349', 'invalid://dropme'], username: 'sg', credential: 'pw' },
                { urls: 'http://not-ice-url.example' }
              ]
            }
          };
          globalThis.fetch = async () => ({ ok: true, json: async () => customConfig });
          await mod.loadRuntimeConfig();
          const parsedP2p = mod.getRuntimeP2pConfig();
          assert.ok(parsedP2p, '24c: custom P2P config parsed');
          assert.equal(parsedP2p.peerServer?.host, 'signal.sanguo.cn');
          assert.equal(parsedP2p.peerServer?.port, 9000);
          assert.equal(parsedP2p.peerServer?.path, '/peer');
          assert.equal(parsedP2p.peerServer?.secure, true);
          assert.equal(parsedP2p.iceServers?.length, 2, '24c: invalid ICE URLs must be filtered out');
          assert.equal(parsedP2p.iceServers[0].urls, 'stun:stun.qq.com:3478');
          assert.deepEqual(parsedP2p.iceServers[1].urls, ['turns:turn.sanguo.cn:5349']);
          assert.equal(parsedP2p.iceServers[1].username, 'sg');
          // Verify defensive cloning
          parsedP2p.peerServer.host = 'mutated';
          assert.equal(mod.getRuntimeP2pConfig()?.peerServer?.host, 'signal.sanguo.cn');

          // Restore default empty runtime config
          globalThis.fetch = async () => ({ ok: true, json: async () => diskConfigJson });
          await mod.loadRuntimeConfig();
        } finally {
          globalThis.fetch = prevFetch;
        }

        return 'Full bilingual dataLocale (12H/6B/9C/12G/18S/8Combo/6EG + O(1) runtime), Audio master compressor + 36 rotated voice lines & runtimeConfig P2P parsing verified';
      }
    );

    // ------------------------------------------------------------------
    // Suite 25: v4.0.0 2x Overwhelming Clock, bossMechanics, Zero-GC Compact, WeatherFx & WX Share/OpenData
    // ------------------------------------------------------------------
    await runCheck(
      '25. v4.0.0 Overwhelming 2x Dev Clock, bossMechanics, Zero-GC Compact, WeatherFx & WX Share/OpenData',
      async () => {
        // 25a. 2D RTS Overwhelming Advantage 2x clock acceleration (strictly preserving >=600s Victory Gate!)
        assert.equal(mod.computeDevClockRate(2, 4, 2), 1.0, '25a: 50% outposts stays 1.0x');
        assert.equal(mod.computeDevClockRate(3, 4, 1), 1.0, '25a: <2 Sovereign breaches stays 1.0x');
        assert.equal(mod.computeDevClockRate(3, 4, 2), 2.0, '25a: >=75% outposts & >=2 breaches -> 2.0x');
        assert.equal(mod.computeDevClockRate(4, 4, 3), 2.0);
        assert.equal(mod.computeDevClockRate(0, 0, 5), 1.0, '25a: zero outposts safe guard');

        const devEng = new mod.GameEngine('hulao');
        devEng.startDevelopmentMode('ai', 'normal', { mapTheme: 'frontier_bastion' });
        devEng.systemPaused = false;
        devEng.paused = false;
        devEng.devMatchElapsedSec = 100;
        devEng.enemySovereignBreachCount = 0;
        for (const op of devEng.outposts) op.owner = 'neutral';
        const tBeforeBase = devEng.devMatchElapsedSec;
        devEng.update(0.1);
        const dtBase = devEng.devMatchElapsedSec - tBeforeBase;
        assert.ok(Math.abs(dtBase - 0.1) < 0.015, `25a: normal dev clock should advance 1.0x (got ${dtBase})`);

        for (const op of devEng.outposts) op.owner = 'player';
        devEng.enemySovereignBreachCount = 2;
        const tBeforeAccel = devEng.devMatchElapsedSec;
        devEng.update(0.1);
        const dtAccel = devEng.devMatchElapsedSec - tBeforeAccel;
        assert.ok(
          Math.abs(dtAccel - 0.2) < 0.015,
          `25a: overwhelming advantage must accelerate dev clock to 2.0x (got ${dtAccel})`
        );

        // Strictly preserve >= 600s Victory Gate even under 2.0x acceleration
        devEng.devMatchElapsedSec = 550;
        devEng.update(0.1);
        assert.equal(
          devEng.outcome,
          'playing',
          '25a: >=600s Victory Gate must remain locked even under 2.0x overwhelming acceleration'
        );

        // Smarter AI threatened bridge helper sanity check
        const brThreat = mod.evaluateThreatenedBridge(
          [
            { id: 'br_north', x: 1000, y: 300, hp: 900, maxHp: 900, state: 'intact' },
            { id: 'br_mid', x: 1200, y: 800, hp: 520, maxHp: 900, state: 'damaged' }
          ],
          [{ x: 1180, y: 810 }],
          { x: 2600, y: 800 }
        );
        assert.equal(brThreat?.id, 'br_mid', '25a: evaluateThreatenedBridge picks assaulted damaged bridge');

        // 25b. bossMechanics.ts extracted specs
        for (const bk of ['boss_huaxiong', 'boss_xiahoudun', 'boss_caoren', 'boss_caocao_ship']) {
          assert.ok(mod.BOSS_SIGNATURE_SPECS[bk], `25b: missing BOSS_SIGNATURE_SPECS[${bk}]`);
          const spec = mod.getBossChargeSkillSpec(bk);
          assert.ok(spec.name && spec.chargeSec >= 2.0 && spec.radius >= 130);
        }
        assert.equal(mod.getBossChargeSkillSpec('infantry').name, mod.DEFAULT_BOSS_SIGNATURE_SPEC.name);
        const rStd = mod.computeBossInterruptRewards(2000, false);
        const rBounty = mod.computeBossInterruptRewards(2000, true);
        assert.equal(rStd.grainReward, 40);
        assert.equal(rStd.comboEnergyReward, 18);
        assert.equal(rBounty.grainReward, 80);
        assert.equal(rBounty.comboEnergyReward, 36);
        assert.ok(rStd.counterDmg >= 60 && rStd.counterDmg <= 260);

        // 25c. Zero-GC compactDeadInPlace (array references stay identical across frames)
        const gcEng = new mod.GameEngine('hulao');
        gcEng.startCampaign('hulao', false);
        gcEng.systemPaused = false;
        gcEng.paused = false;
        gcEng.pendingSpawns = [];
        const enemiesRef = gcEng.enemies;
        const alliesRef = gcEng.allies;
        gcEng.enemies.push(
          {
            uid: 98301,
            kind: 'infantry',
            name: '敌卒A',
            isBoss: false,
            row: 2,
            x: 800,
            y: 260,
            hp: 0,
            maxHp: 100,
            atk: 10,
            speed: 30,
            rangePx: 30,
            attackTimer: 1,
            attackInterval: 1,
            statuses: { fire: 0, water: 0, wind: 0, lightning: 0, armorBreak: 0, charm: 0 },
            stunTimer: 0,
            hitFlash: 0,
            grainReward: 5,
            ironReward: 0,
            fortressDmg: 20,
            blockedByUid: null,
            bossSkillTimer: 0
          },
          {
            uid: 98302,
            kind: 'infantry',
            name: '敌卒B',
            isBoss: false,
            row: 2,
            x: 820,
            y: 260,
            hp: 100,
            maxHp: 100,
            atk: 10,
            speed: 30,
            rangePx: 30,
            attackTimer: 1,
            attackInterval: 1,
            statuses: { fire: 0, water: 0, wind: 0, lightning: 0, armorBreak: 0, charm: 0 },
            stunTimer: 0,
            hitFlash: 0,
            grainReward: 5,
            ironReward: 0,
            fortressDmg: 20,
            blockedByUid: null,
            bossSkillTimer: 0
          }
        );
        gcEng.allies.push(
          {
            uid: 98303,
            kind: 'footman',
            row: 1,
            x: 350,
            y: 180,
            hp: 0,
            maxHp: 100,
            atk: 15,
            speed: 45,
            attackTimer: 0.5,
            hitFlash: 0
          },
          {
            uid: 98304,
            kind: 'footman',
            row: 1,
            x: 380,
            y: 180,
            hp: 100,
            maxHp: 100,
            atk: 15,
            speed: 45,
            attackTimer: 0.5,
            hitFlash: 0
          }
        );
        gcEng.update(0.05);
        assert.strictEqual(gcEng.enemies, enemiesRef, '25c: enemies array must be compacted in-place (zero allocation)');
        assert.strictEqual(gcEng.allies, alliesRef, '25c: allies array must be compacted in-place (zero allocation)');
        assert.equal(gcEng.enemies.length, 1);
        assert.equal(gcEng.enemies[0].uid, 98302);
        assert.equal(gcEng.allies.length, 1);
        assert.equal(gcEng.allies[0].uid, 98304);

        // 25d. weatherFx.ts lowPower rendering safety across all 4 biomes
        const createWeatherMockCtx = () => {
          const stats = { save: 0, restore: 0, drawOps: 0 };
          const ctx = {
            fillStyle: '',
            strokeStyle: '',
            lineWidth: 1,
            lineCap: 'butt',
            globalAlpha: 1,
            globalCompositeOperation: 'source-over',
            save: () => { stats.save++; },
            restore: () => { stats.restore++; },
            beginPath: () => {},
            moveTo: () => {},
            lineTo: () => {},
            quadraticCurveTo: () => {},
            arc: () => { stats.drawOps++; },
            ellipse: () => { stats.drawOps++; },
            fill: () => { stats.drawOps++; },
            stroke: () => { stats.drawOps++; }
          };
          return { ctx, stats };
        };

        for (const theme of ['yangtze_river', 'mountain_valley', 'loess_pass', 'frontier_bastion']) {
          const hi = createWeatherMockCtx();
          mod.drawBiomeWeather(hi.ctx, theme, 1280, 720, 4.2, false, 120, 40);
          assert.equal(hi.stats.save, hi.stats.restore, `25d (${theme}): save/restore balanced`);
          assert.ok(hi.stats.drawOps > 0, `25d (${theme}): normal drawOps > 0`);

          const lo = createWeatherMockCtx();
          mod.drawBiomeWeather(lo.ctx, theme, 1280, 720, 4.2, true, 120, 40);
          assert.equal(lo.stats.save, lo.stats.restore, `25d (${theme} lowPower): save/restore balanced`);
          assert.ok(
            lo.stats.drawOps > 0 && lo.stats.drawOps < hi.stats.drawOps,
            `25d (${theme}): lowPower must strictly reduce drawOps (${lo.stats.drawOps} < ${hi.stats.drawOps})`
          );
        }
        const zeroCtx = createWeatherMockCtx();
        mod.drawBiomeWeather(zeroCtx.ctx, 'yangtze_river', 0, 0, 1.0, false);
        assert.equal(zeroCtx.stats.drawOps, 0, '25d: zero viewport exits cleanly');

        // 25e. dist-wx/assets/share_cover.jpg 500x400 + wx/openDataContext/index.js integrity
        const shareCoverPath = path.join(ROOT, 'dist-wx', 'assets', 'share_cover.jpg');
        if (!fs.existsSync(shareCoverPath)) {
          execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'build-wx.mjs')], {
            cwd: ROOT,
            stdio: 'pipe'
          });
        }
        assert.ok(fs.existsSync(shareCoverPath), '25e: dist-wx/assets/share_cover.jpg must exist');
        const coverDims = readJpegDimensions(shareCoverPath);
        assert.equal(coverDims.width, 500, `25e: share_cover.jpg width must be 500 (got ${coverDims.width})`);
        assert.equal(coverDims.height, 400, `25e: share_cover.jpg height must be 400 (got ${coverDims.height})`);
        assert.ok(
          coverDims.bytes > 4000 && coverDims.bytes < 45 * 1024,
          `25e: share_cover.jpg size (${coverDims.bytes}B) must be between 4KB and 45KB`
        );
        assert.equal(mod.WX_SHARE_COVER_PATH, 'assets/share_cover.jpg');
        const repShare = mod.wxBridge.buildBattleReportShare({
          stageId: 'guandu',
          stageShortName: '官渡粮道',
          citadelHpPct: 86,
          won: true,
          stars: 3
        });
        assert.equal(repShare.imageUrl, 'assets/share_cover.jpg');

        // Verify wx/openDataContext/index.js hygiene + sandboxed zero-DOM Canvas 2D execution
        const openDataPath = path.join(ROOT, 'wx', 'openDataContext', 'index.js');
        assert.ok(fs.existsSync(openDataPath), '25e: wx/openDataContext/index.js must exist');
        const openDataSrc = fs.readFileSync(openDataPath, 'utf8');
        assert.ok(!/\bdocument\./.test(openDataSrc), '25e: openDataContext must contain ZERO document. calls');
        assert.ok(!/\bwindow\.localStorage\b/.test(openDataSrc), '25e: openDataContext must contain ZERO localStorage');
        assert.ok(!/\bpeerjs\b/i.test(openDataSrc), '25e: openDataContext must contain ZERO peerjs');
        for (const fp of FORBIDDEN_PATTERNS) {
          assert.ok(!fp.regex.test(openDataSrc), `25e: openDataContext matched forbidden ${fp.label}`);
        }

        let onMessageHandler = null;
        let openDataDrawTexts = [];
        const mockSharedCanvas = {
          width: 560,
          height: 640,
          getContext: () => ({
            clearRect: () => {},
            createLinearGradient: () => ({ addColorStop: () => {} }),
            beginPath: () => {},
            moveTo: () => {},
            lineTo: () => {},
            quadraticCurveTo: () => {},
            closePath: () => {},
            arc: () => {},
            fill: () => {},
            stroke: () => {},
            save: () => {},
            restore: () => {},
            clip: () => {},
            drawImage: () => {},
            fillText: (txt) => { openDataDrawTexts.push(String(txt)); }
          })
        };
        const openDataSandbox = {
          console,
          Math,
          Date,
          JSON,
          Number,
          String,
          Array,
          Object,
          isFinite,
          wx: {
            getSharedCanvas: () => mockSharedCanvas,
            onMessage: (cb) => { onMessageHandler = cb; },
            getFriendCloudStorage: ({ success }) => {
              success?.({
                data: [
                  {
                    nickname: '常山赵云',
                    avatarUrl: '',
                    KVDataList: [{ key: 'sanguo_endless_wave', value: JSON.stringify({ wxgame: { score: 18 } }) }]
                  },
                  {
                    nickname: '江东周瑜',
                    avatarUrl: '',
                    KVDataList: [{ key: 'sanguo_endless_wave', value: JSON.stringify({ wxgame: { score: 12 } }) }]
                  }
                ]
              });
            }
          }
        };
        vm.runInNewContext(openDataSrc, openDataSandbox, { filename: 'openDataContext/index.js' });
        assert.equal(typeof onMessageHandler, 'function', '25e: openDataContext registers wx.onMessage');
        onMessageHandler({ type: 'UPDATE_SCORE_HINT', endlessWave: 15, trialBestSec: 96 });
        onMessageHandler({ type: 'RENDER_FRIEND_RANK', mode: 'endless', width: 560, height: 640, maxRows: 5 });
        assert.ok(
          openDataDrawTexts.some((t) => t.includes('常山赵云')) &&
            openDataDrawTexts.some((t) => t.includes('18')),
          '25e: openDataContext renders friend rankings onto sharedCanvas cleanly'
        );
        onMessageHandler({ type: 'CLEAR_RANK' });

        mod.saveStore.resetAll();
        return `2.0x overwhelming clock (600s gate intact) + bossMechanics + zero-GC compact + 4-biome weatherFx lowPower + share_cover.jpg (${coverDims.width}x${coverDims.height}, ${(coverDims.bytes / 1024).toFixed(1)}KB) + openDataContext verified`;
      }
    );

    // 26. v4.1.0 Ch5-6 BGM, 6-Chapter Story Chain, Endgame Clear Persistence, Bilingual Tutorial & Specialist Telegraphs
    await runCheck(
      '26. v4.1.0 Ch5-6 BGM, 6-Stage Progression, Persistent Endgame Clears & Specialist Telegraphs',
      () => {
        mod.saveStore.resetAll();

        // 26a. Dedicated Contra-style BGM tracks for Chapters 5 & 6 (`guandu` & `yiling`)
        assert.equal(
          mod.resolveStageBgmTheme({ mode: 'defense', campaignId: 'guandu' }),
          'dev_guandu',
          '26a: Chapter 5 (guandu) must resolve to dev_guandu BGM'
        );
        assert.equal(
          mod.resolveStageBgmTheme({ mode: 'defense', campaignId: 'yiling' }),
          'dev_yiling',
          '26a: Chapter 6 (yiling) must resolve to dev_yiling BGM'
        );

        // 26b. Full 6-chapter progression chain `getNextStoryCampaignId()` (`hulao -> ... -> chibi -> guandu -> yiling -> null`)
        const eng = new mod.GameEngine();
        const chainPairs = [
          ['hulao', 'bowang'],
          ['bowang', 'changban'],
          ['changban', 'chibi'],
          ['chibi', 'guandu'],
          ['guandu', 'yiling'],
          ['yiling', null]
        ];
        for (const [cur, expectedNext] of chainPairs) {
          eng.startCampaign(cur, false);
          assert.equal(
            eng.getNextStoryCampaignId(),
            expectedNext,
            `26b: getNextStoryCampaignId(${cur}) must be ${expectedNext}`
          );
        }

        // 26c. Persistent Endgame Challenge Clear tracking + JSON round-trip + `getNextEndgameChallengeId()`
        assert.equal(mod.saveStore.getEndgameClearedCount(), 0, '26c: fresh save has 0 endgame clears');
        const r1 = mod.saveStore.recordEndgameClear('bowang_100grain', 38);
        assert.equal(r1.isNewBest, true, '26c: first clear is new best');
        assert.equal(r1.record.bestHpPct, 38);
        const r2 = mod.saveStore.recordEndgameClear('bowang_100grain', 24);
        assert.equal(r2.isNewBest, false, '26c: lower HP% does not regress bestHpPct');
        assert.equal(r2.record.bestHpPct, 38);
        assert.equal(r2.record.clears, 2);
        const r3 = mod.saveStore.recordEndgameClear('bowang_100grain', 52);
        assert.equal(r3.isNewBest, true, '26c: higher HP% ratchets bestHpPct');
        assert.equal(r3.record.bestHpPct, 52);
        assert.equal(mod.saveStore.getEndgameClearedCount(), 1);

        // Export -> reset -> import JSON round-trip preserves `endgameClears`
        const exportedJson = mod.exportSaveJsonFileContent();
        mod.saveStore.resetAll();
        assert.equal(mod.saveStore.getEndgameClearedCount(), 0);
        const imp = mod.importSaveJsonFileContent(exportedJson);
        assert.equal(imp.ok, true, '26c: JSON import succeeded');
        assert.equal(mod.saveStore.getEndgameClear('bowang_100grain')?.bestHpPct, 52, '26c: endgameClears survived JSON export/import');

        eng.startEndgameChallenge('bowang_100grain', false);
        assert.equal(
          eng.getNextEndgameChallengeId(),
          'hulao_lubu_clutch',
          '26c: next uncleared endgame challenge advances cleanly'
        );

        // 26d. Bilingual tutorial hints (`zh-CN` vs `en-US`)
        mod.setLocale('en-US');
        eng.startCampaign('hulao', false);
        eng.tutorialStep = 0;
        const enHint = eng.getTutorialHint();
        assert.ok(enHint && enHint.badge.includes('Drill 1/4') && /Granary/.test(enHint.text), '26d: en-US tutorial hint localized');
        mod.setLocale('zh-CN');

        // 26e. Specialist Enemy Ground Auras, Overhead Overlays & Dynamic-Radius Boss Charge Telegraph Canvas smoke
        const drawStats = { save: 0, restore: 0, ellipse: 0, arc: 0, fillText: 0, stroke: 0 };
        const mockCtx = {
          save: () => drawStats.save++,
          restore: () => drawStats.restore++,
          beginPath: () => {},
          closePath: () => {},
          moveTo: () => {},
          lineTo: () => {},
          ellipse: () => drawStats.ellipse++,
          arc: () => drawStats.arc++,
          roundRect: () => {},
          fill: () => {},
          stroke: () => drawStats.stroke++,
          setLineDash: () => {},
          fillText: () => drawStats.fillText++,
          measureText: (s) => ({ width: String(s).length * 7 }),
          fillStyle: '',
          strokeStyle: '',
          lineWidth: 1,
          lineDashOffset: 0,
          globalAlpha: 1,
          font: '',
          textAlign: 'left',
          textBaseline: 'alphabetic'
        };
        const specSample = [
          { x: 640, y: 240, hp: 200, kind: 'banner_bearer', stunTimer: 0, statuses: { armorBreak: 0, water: 0 } },
          { x: 580, y: 240, hp: 320, kind: 'shield_guard', stunTimer: 0, facing: -1, bannerBuffed: true, statuses: { armorBreak: 0, water: 0 } },
          { x: 540, y: 280, hp: 140, kind: 'fire_sapper', stunTimer: 0, sapperDefused: false, statuses: { armorBreak: 0, water: 0 } },
          { x: 500, y: 280, hp: 140, kind: 'fire_sapper', stunTimer: 0, sapperDefused: true, statuses: { armorBreak: 0, water: 2 } }
        ];
        mod.drawSpecialistEnemyGroundAuras(mockCtx, specSample, 2.5);
        mod.drawSpecialistEnemyOverlays(mockCtx, specSample, 2.5);
        mod.drawBossChargeTelegraph(
          mockCtx,
          { x: 700, y: 260, kind: 'boss_caocao_ship', bossChargeTimer: 1.2, bossChargeMax: 2.4, bossChargeSkillName: '横槊铁索炮' },
          2.5
        );
        assert.equal(drawStats.save, drawStats.restore, '26e: canvas save/restore balanced');
        assert.ok(drawStats.ellipse >= 6 && drawStats.arc >= 2 && drawStats.fillText >= 3, '26e: specialist & boss telegraphs drew cleanly');

        mod.saveStore.resetAll();
        return 'Ch5-6 BGM (dev_guandu/dev_yiling) + 6-stage chain + persistent endgameClears JSON round-trip + bilingual tutorial + specialist/boss telegraphs verified';
      }
    );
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
