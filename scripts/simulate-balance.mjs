#!/usr/bin/env node
/**
 * Sanguo Frontline TD v4.0.0 — Offline Balance & Economy Telemetry Simulator
 *
 * Zero external dependencies beyond Node built-ins + Vite's installed esbuild.
 * Benchmarks:
 *   1. 12 Hero DPS / grain-cost & weighted-resource efficiency table
 *   2. 6 Building Lv.1 -> Lv.4 upgrade cost & ROI table
 *   3. Automated headless GameEngine defense simulation across hulao, bowang, changban, chibi
 *      on Easy / Normal / Hard reporting wave clear feasibility & resource curve.
 *
 * Usage:
 *   node scripts/simulate-balance.mjs
 *   node scripts/simulate-balance.mjs --json
 */

import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const require = createRequire(import.meta.url);

const JSON_MODE = process.argv.includes('--json');
const SIM_CAMPAIGNS = ['hulao', 'bowang', 'changban', 'chibi', 'guandu', 'yiling'];
const SIM_DIFFICULTIES = ['easy', 'normal', 'hard'];
const MAX_SIM_SEC = 420;
const DT = 0.1;

function installHeadlessEnvironment() {
  const storageMap = new Map();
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
      this.muted = true;
      this.preload = 'none';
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

  const docMock = {
    documentElement: {
      lang: 'zh-CN',
      dataset: {},
      style: {},
      classList: { add: noop, remove: noop, toggle: noop, contains: () => false }
    },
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
    navigator: { userAgent: 'SanguoTD-BalanceSim/4.0.0', language: 'zh-CN' },
    devicePixelRatio: 1,
    innerWidth: 1440,
    innerHeight: 820,
    Audio: MockAudio,
    CustomEvent: MockCustomEvent,
    addEventListener: noop,
    removeEventListener: noop,
    dispatchEvent: () => true,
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
}

function buildSimBundle() {
  const esbuild = require('esbuild');
  const tmpFile = path.join(os.tmpdir(), `sanguo-td-balance-sim-${process.pid}-${Date.now()}.mjs`);

  const entrySource = `
    export { HERO_DEFS, HERO_LIST } from './src/data/heroes.ts';
    export {
      BUILDING_DEFS,
      BUILDING_LIST,
      BUILDING_TIERS,
      DIFFICULTY_CONFIGS,
      getBuildingTierSpec,
      getNextUpgradeSpec
    } from './src/data/buildings.ts';
    export { CAMPAIGNS } from './src/data/campaigns.ts';
    export { ENDGAME_CHALLENGES } from './src/data/endgameChallenges.ts';
    export { saveStore } from './src/engine/storage.ts';
    export { GameEngine } from './src/engine/game.ts';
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

function padRight(str, len) {
  const s = String(str);
  // Count CJK wide characters as width 2 for clean terminal column alignment
  let visual = 0;
  for (const ch of s) {
    visual += ch.charCodeAt(0) > 0x2e7f ? 2 : 1;
  }
  return s + ' '.repeat(Math.max(0, len - visual));
}

function padLeft(str, len) {
  const s = String(str);
  let visual = 0;
  for (const ch of s) {
    visual += ch.charCodeAt(0) > 0x2e7f ? 2 : 1;
  }
  return ' '.repeat(Math.max(0, len - visual)) + s;
}

function computeHeroBenchmarks(HERO_LIST) {
  const rows = HERO_LIST.map((h) => {
    const dps = h.atk / h.attackInterval;
    const weightedCost = h.grainCost + h.ironCost * 1.5;
    const dpsPer100Grain = (dps / h.grainCost) * 100;
    const dpsPer100Weighted = (dps / weightedCost) * 100;
    const hpPer100Grain = (h.maxHp / h.grainCost) * 100;
    return {
      id: h.id,
      name: h.name,
      tier: h.tier,
      faction: h.faction,
      element: h.element,
      grainCost: h.grainCost,
      ironCost: h.ironCost,
      weightedCost: Number(weightedCost.toFixed(1)),
      atk: h.atk,
      interval: h.attackInterval,
      maxHp: h.maxHp,
      range: h.rangeTiles,
      block: h.blockCount,
      dps: Number(dps.toFixed(2)),
      dpsPer100Grain: Number(dpsPer100Grain.toFixed(2)),
      dpsPer100Weighted: Number(dpsPer100Weighted.toFixed(2)),
      hpPer100Grain: Number(hpPer100Grain.toFixed(1))
    };
  });

  rows.sort((a, b) => b.dpsPer100Grain - a.dpsPer100Grain);
  return rows;
}

function computeBuildingBenchmarks(BUILDING_LIST, BUILDING_TIERS, getNextUpgradeSpec) {
  const ECON_CYCLE_SEC = 9.5;
  return BUILDING_LIST.map((b) => {
    const tiers = BUILDING_TIERS[b.id];
    const up2 = getNextUpgradeSpec(b.id, 1, 'normal');
    const up3 = getNextUpgradeSpec(b.id, 2, 'normal');
    const up4 = getNextUpgradeSpec(b.id, 3, 'normal');

    const totalGrain = b.grainCost + (up2?.grain ?? 0) + (up3?.grain ?? 0) + (up4?.grain ?? 0);
    const totalIron = b.ironCost + (up2?.iron ?? 0) + (up3?.iron ?? 0) + (up4?.iron ?? 0);
    const totalCoins = (up2?.coins ?? 0) + (up3?.coins ?? 0) + (up4?.coins ?? 0);
    // Weighted economy value: 1 Grain = 1, 1 Iron = 1.5, 1 Coin = 1.2
    const lv1Weighted = b.grainCost + b.ironCost * 1.5;
    const lv4TotalWeighted = totalGrain + totalIron * 1.5 + totalCoins * 1.2;

    const lv1Hp = tiers[0].maxHp;
    const lv4Hp = tiers[3].maxHp;
    const hpGainMult = Number((lv4Hp / lv1Hp).toFixed(2));

    let roiSummary = '';
    let lv1OutputValue = 0;
    let lv4OutputValue = 0;

    if (b.id === 'granary') {
      lv1OutputValue = tiers[0].grainYield ?? 30;
      lv4OutputValue =
        (tiers[3].grainYield ?? 105) +
        (tiers[3].ironYield ?? 0) * 1.5 +
        (tiers[3].coinsYield ?? 0) * 1.2;
      const lv1PaybackSec = Number(((lv1Weighted / lv1OutputValue) * ECON_CYCLE_SEC).toFixed(1));
      const lv4PaybackSec = Number(
        ((lv4TotalWeighted / lv4OutputValue) * ECON_CYCLE_SEC).toFixed(1)
      );
      roiSummary = `Lv1回本 ${lv1PaybackSec}s -> Lv4回本 ${lv4PaybackSec}s (+${(lv4OutputValue / lv1OutputValue).toFixed(1)}x产值)`;
    } else if (b.id === 'foundry') {
      lv1OutputValue = (tiers[0].ironYield ?? 14) * 1.5;
      lv4OutputValue = (tiers[3].ironYield ?? 56) * 1.5 + (tiers[3].coinsYield ?? 0) * 1.2;
      const lv1PaybackSec = Number(((lv1Weighted / lv1OutputValue) * ECON_CYCLE_SEC).toFixed(1));
      const lv4PaybackSec = Number(
        ((lv4TotalWeighted / lv4OutputValue) * ECON_CYCLE_SEC).toFixed(1)
      );
      roiSummary = `Lv1回本 ${lv1PaybackSec}s -> Lv4回本 ${lv4PaybackSec}s (+35%攻/+18%暴光环)`;
    } else if (b.id === 'barricade') {
      const lv1HpPer100 = (lv1Hp / lv1Weighted) * 100;
      const lv4HpPer100 = (lv4Hp / lv4TotalWeighted) * 100;
      roiSummary = `HP/百资 ${lv1HpPer100.toFixed(0)}->${lv4HpPer100.toFixed(0)} | 反伤15%->38% + 32/s自愈`;
    } else if (b.id === 'arrow_tower') {
      const shotGain = (tiers[3].shots ?? 4) / (tiers[0].shots ?? 1);
      const lv4FireRoi = (shotGain / (lv4TotalWeighted / lv1Weighted)).toFixed(2);
      roiSummary = `1->4连射(${shotGain.toFixed(1)}x火力) | 满阶火力性价比 ${lv4FireRoi}x + 雷破甲`;
    } else if (b.id === 'barracks') {
      const tierPowerGain = 3.2; // footman Lv1 -> heavy armored cavalry Lv4
      const roi = (tierPowerGain / (lv4TotalWeighted / lv1Weighted)).toFixed(2);
      roiSummary = `轻步兵->4阶玄甲重骑 | 综合战力性价比 ${roi}x + 范围顺劈`;
    } else {
      const shotGain = (tiers[3].shots ?? 2) / (tiers[0].shots ?? 1);
      const siegeRoi = ((shotGain * 1.65) / (lv4TotalWeighted / lv1Weighted)).toFixed(2);
      roiSummary = `单发->双发陨星震荡(35%缓速) | 攻城性价比 ${siegeRoi}x`;
    }

    return {
      id: b.id,
      name: b.name,
      tier: b.tier,
      buildCost: { grain: b.grainCost, iron: b.ironCost },
      steps: {
        lv2: { grain: up2?.grain ?? 0, iron: up2?.iron ?? 0, coins: up2?.coins ?? 0 },
        lv3: { grain: up3?.grain ?? 0, iron: up3?.iron ?? 0, coins: up3?.coins ?? 0 },
        lv4: { grain: up4?.grain ?? 0, iron: up4?.iron ?? 0, coins: up4?.coins ?? 0 }
      },
      totalCostToLv4: {
        grain: totalGrain,
        iron: totalIron,
        coins: totalCoins,
        weighted: Number(lv4TotalWeighted.toFixed(1))
      },
      hpProgression: `${lv1Hp} -> ${lv4Hp} (${hpGainMult}x)`,
      roiSummary
    };
  });
}

function isTileBuildable(eng, r, c) {
  const tile = eng.tiles[r]?.[c];
  if (!tile) return false;
  if (tile.occupantKind !== 'none') return false;
  if (tile.playable === false) return false;
  if (tile.terrain === 'mountain' || tile.terrain === 'water') return false;
  return true;
}

function tryPlaceBuilding(eng, id, preferredCells) {
  for (const [r, c] of preferredCells) {
    if (!isTileBuildable(eng, r, c)) continue;
    eng.selection = { kind: 'building', id };
    if (eng.placeOnTile(r, c, false)) {
      eng.selection = null;
      return true;
    }
  }
  eng.selection = null;
  return false;
}

function tryDeployHero(eng, heroId, preferredCells) {
  if (eng.heroes.some((h) => h.defId === heroId)) return false;
  for (const [r, c] of preferredCells) {
    if (!isTileBuildable(eng, r, c)) continue;
    eng.selection = { kind: 'hero', id: heroId };
    if (eng.placeOnTile(r, c, false)) {
      eng.selection = null;
      return true;
    }
  }
  eng.selection = null;
  return false;
}

function rankThreatRows(eng) {
  const scores = [0, 0, 0, 0, 0];
  for (const e of eng.enemies) {
    if (e.hp <= 0) continue;
    const r = Math.max(0, Math.min(4, e.row));
    const urgency = e.isBoss ? 8 : e.kind === 'ram' ? 5 : e.kind === 'cavalry' ? 3 : 1.5;
    scores[r] += urgency * (1 + Math.max(0, 1200 - e.x) / 600);
  }
  // Prefer middle lanes slightly on tie
  const order = [2, 1, 3, 0, 4];
  order.sort((a, b) => scores[b] - scores[a]);
  return { order, scores };
}

function runAutomatedDefenseBotStep(eng, camp, HERO_DEFS) {
  // 1. Auto-select first stratagem choice immediately when wave rewards pop
  if (Array.isArray(eng.stratagemChoices) && eng.stratagemChoices.length > 0) {
    eng.pickStratagem(eng.stratagemChoices[0].id);
  }

  // 2. Sweep any uncollected supply crates or resource orbs
  for (const crate of eng.crates) {
    if (!crate.collected) {
      eng.sweepOrbsAndCratesNear(crate.x, crate.y, 120);
    }
  }
  if (!eng.autoCollect) {
    for (const orb of eng.orbs) {
      if (!orb.flying && !orb.collected) {
        eng.sweepOrbsAndCratesNear(orb.x, orb.y, 140);
      }
    }
  }

  // 3. Trigger Hero Skills & Combo Ultimates whenever enemies are on screen
  const hasLiveEnemies = eng.enemies.some((e) => e.hp > 0);
  if (hasLiveEnemies) {
    for (const h of eng.heroes) {
      if (h.hp > 0 && h.rage >= 100) {
        eng.triggerHeroSkill(h.uid);
      }
    }
    if (eng.comboEnergy >= 100 && Array.isArray(eng.activeCombos)) {
      for (const combo of eng.activeCombos) {
        if (combo.fullActive) {
          if (eng.triggerComboUltimate(combo.def.id)) break;
        }
      }
    }
  }

  // 4. Heal endangered heroes & repair front barricades
  for (const h of eng.heroes) {
    if (h.hp > 0 && h.hp < h.maxHp * 0.42 && eng.grain >= 40) {
      eng.healHero(h.uid);
    }
  }
  for (const b of eng.buildings) {
    if (b.defId === 'barricade' && b.hp > 0 && b.hp < b.maxHp * 0.4 && eng.grain >= 35) {
      eng.repairBuilding(b.uid);
    }
  }

  const { order: hotRows, scores: rowScores } = rankThreatRows(eng);
  const granaries = eng.buildings.filter((b) => b.defId === 'granary');
  const foundries = eng.buildings.filter((b) => b.defId === 'foundry');
  const arrowTowers = eng.buildings.filter((b) => b.defId === 'arrow_tower');
  const barricades = eng.buildings.filter((b) => b.defId === 'barricade');
  const trebuchets = eng.buildings.filter((b) => b.defId === 'trebuchet');

  // 5. Opening economy foundation (2 granaries + 1 foundry early)
  if (granaries.length < 2 && eng.grain >= 50) {
    tryPlaceBuilding(eng, 'granary', [
      [0, 0],
      [4, 0],
      [1, 0],
      [3, 0],
      [2, 0]
    ]);
  }
  if (foundries.length < 1 && granaries.length >= 1 && eng.grain >= 70) {
    tryPlaceBuilding(eng, 'foundry', [
      [2, 0],
      [1, 1],
      [3, 1],
      [0, 1],
      [4, 1]
    ]);
  }

  // 6. Upgrade tech to T2 / T3 once baseline defenses are online
  if (eng.techLevel === 1 && (eng.heroes.length >= 2 || arrowTowers.length >= 2) && eng.grain >= 135 && eng.iron >= 50) {
    eng.upgradeTech();
  } else if (eng.techLevel === 2 && eng.heroes.length >= 3 && eng.grain >= 220 && eng.iron >= 110) {
    eng.upgradeTech();
  }

  // 7. Deploy available heroes prioritized by tactical synergy & tier availability
  const meleeIds = new Set(['zhangfei', 'guanyu', 'liubei', 'zhaoyun', 'lubu']);
  const available = Array.isArray(camp.availableHeroes) ? camp.availableHeroes : [];
  for (const heroId of available) {
    const def = HERO_DEFS[heroId];
    if (!def || def.tier > eng.techLevel) continue;
    if (eng.heroes.some((h) => h.defId === heroId)) continue;
    if (eng.grain < def.grainCost || eng.iron < def.ironCost) continue;

    const isMelee = meleeIds.has(heroId);
    const cols = isMelee ? [5, 4, 6, 3] : [2, 3, 1, 4];
    const candidates = [];
    // Prefer highland tiles for ranged heroes
    if (!isMelee) {
      for (const r of hotRows) {
        for (let c = 1; c <= 4; c++) {
          if (eng.tiles[r]?.[c]?.terrain === 'highland') {
            candidates.push([r, c]);
          }
        }
      }
    }
    for (const r of hotRows) {
      for (const c of cols) {
        candidates.push([r, c]);
      }
    }
    if (tryDeployHero(eng, heroId, candidates)) break;
  }

  // 8. Place barricades in most threatened rows without a blocker
  for (const r of hotRows) {
    if (rowScores[r] <= 0 && barricades.length >= 2) continue;
    const hasLaneTank =
      eng.buildings.some((b) => b.defId === 'barricade' && b.row === r) ||
      eng.heroes.some((h) => h.row === r && meleeIds.has(h.defId));
    if (!hasLaneTank && eng.grain >= 45 && eng.iron >= 10) {
      if (
        tryPlaceBuilding(eng, 'barricade', [
          [r, 6],
          [r, 5],
          [r, 7],
          [r, 4]
        ])
      ) {
        break;
      }
    }
  }

  // 9. Build arrow towers on threatened lanes / highlands
  if (arrowTowers.length < 5 && eng.grain >= 80 && eng.iron >= 25) {
    const towerCells = [];
    for (const r of hotRows) {
      for (let c = 1; c <= 4; c++) {
        if (eng.tiles[r]?.[c]?.terrain === 'highland') towerCells.push([r, c]);
      }
    }
    for (const r of hotRows) {
      towerCells.push([r, 3], [r, 2], [r, 4]);
    }
    tryPlaceBuilding(eng, 'arrow_tower', towerCells);
  }

  // 10. Expand 3rd granary & trebuchet when economy allows
  if (granaries.length < 3 && eng.grain >= 110) {
    tryPlaceBuilding(eng, 'granary', [
      [1, 0],
      [3, 0],
      [0, 1],
      [4, 1]
    ]);
  }
  if (eng.techLevel >= 2 && trebuchets.length < 2 && eng.grain >= 135 && eng.iron >= 55) {
    tryPlaceBuilding(eng, 'trebuchet', [
      [2, 1],
      [1, 1],
      [3, 1],
      [2, 2]
    ]);
  }

  // 11. Upgrade high-ROI structures (arrow_tower > granary > trebuchet > barricade)
  const upgradePriority = ['arrow_tower', 'granary', 'trebuchet', 'foundry', 'barricade'];
  for (const kind of upgradePriority) {
    const target = eng.buildings
      .filter((b) => b.defId === kind && b.level < 4 && !b.upgrading)
      .sort((a, b) => a.level - b.level)[0];
    if (target && eng.upgradeBuilding(target.uid)) {
      break;
    }
  }
}

function simulateCampaignRun(mod, campaignId, difficulty) {
  const { GameEngine, CAMPAIGNS, HERO_DEFS, saveStore } = mod;
  const camp = CAMPAIGNS.find((c) => c.id === campaignId);
  if (!camp) {
    throw new Error(`Campaign not found: ${campaignId}`);
  }

  // Deterministic math helper isn't needed to override global Math.random permanently;
  // use a simple seeded LCG during each run for 100% reproducible telemetry!
  const origRandom = Math.random;
  let seed = 0x51a9c0de;
  for (const ch of `${campaignId}:${difficulty}`) {
    seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) >>> 0;
  }
  Math.random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  try {
    saveStore.resetAll();
    saveStore.markTutorialDone();

    const eng = new GameEngine();
    eng.setDifficulty(difficulty);
    eng.startCampaign(camp, false);
    eng.deploymentHoldActive = false;
    eng.systemPaused = false;
    eng.paused = false;
    eng.autoCollect = true;

    const startGrain = Math.round(eng.grain);
    const startIron = Math.round(eng.iron);
    let peakGrain = startGrain;
    let minGrain = startGrain;
    let peakIron = startIron;
    const curveSamples = [];

    let elapsed = 0;
    let botAccum = 0;
    let sampleAccum = 0;
    const maxSteps = Math.ceil(MAX_SIM_SEC / DT);

    for (let step = 0; step < maxSteps; step++) {
      if (botAccum <= 0) {
        runAutomatedDefenseBotStep(eng, camp, HERO_DEFS);
        botAccum = 0.5;
      }
      eng.update(DT);
      elapsed += DT;
      botAccum -= DT;
      sampleAccum += DT;

      if (eng.grain > peakGrain) peakGrain = Math.round(eng.grain);
      if (eng.grain < minGrain) minGrain = Math.round(eng.grain);
      if (eng.iron > peakIron) peakIron = Math.round(eng.iron);

      if (sampleAccum >= 30) {
        sampleAccum = 0;
        curveSamples.push({
          t: Math.round(elapsed),
          g: Math.round(eng.grain),
          i: Math.round(eng.iron),
          w: eng.currentWaveIdx + 1
        });
      }

      if (eng.outcome !== 'playing') {
        break;
      }
    }

    const hpPct = eng.ownMaxHp > 0 ? Math.max(0, Math.round((eng.ownHp / eng.ownMaxHp) * 100)) : 0;
    const endGrain = Math.round(eng.grain);
    const endIron = Math.round(eng.iron);
    const midSample =
      curveSamples.length > 0
        ? curveSamples[Math.floor(curveSamples.length / 2)]
        : { t: Math.round(elapsed / 2), g: endGrain, i: endIron, w: eng.currentWaveIdx + 1 };

    const totalWaves = camp.waves.length;
    const wavesReached = Math.min(totalWaves, eng.currentWaveIdx + 1);
    const won = eng.outcome === 'won';
    const stars = won ? eng.lastStars || (hpPct >= 80 ? 3 : hpPct >= 45 ? 2 : 1) : 0;

    return {
      campaignId,
      campaignName: camp.name,
      difficulty,
      outcome: eng.outcome === 'playing' ? 'timeout' : won ? 'victory' : 'defeat',
      feasible: won,
      wavesReached,
      totalWaves,
      clearTimeSec: Number(elapsed.toFixed(1)),
      citadelHpPct: hpPct,
      stars,
      kills: eng.totalKills ?? 0,
      reactions: eng.totalReactions ?? 0,
      heroesDeployed: eng.heroes.length,
      buildingsBuilt: eng.buildings.length,
      resourceCurve: {
        start: { grain: startGrain, iron: startIron },
        mid: { sec: midSample.t, grain: midSample.g, iron: midSample.i },
        end: { grain: endGrain, iron: endIron },
        peakGrain,
        minGrain,
        peakIron
      }
    };
  } finally {
    Math.random = origRandom;
  }
}

function simulateEndgameChallenge(mod, egDef) {
  const origRandom = Math.random;
  let seed = 0x51a9c0de;
  for (const ch of `endgame:${egDef.id}`) {
    seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) >>> 0;
  }
  Math.random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  try {
    mod.saveStore.resetAll();
    const eng = new mod.GameEngine();
    eng.setDifficulty('normal');
    eng.startEndgameChallenge(egDef.id, false);
    eng.systemPaused = false;
    eng.paused = false;

    const maxSim = 90;
    let t = 0;
    let ultsCast = 0;
    let skillsCast = 0;

    while (t < maxSim && eng.outcome === 'playing') {
      // Immediately fire Smart Ult whenever Combo or any Hero is ready (classic 15s comeback move!)
      const ultRes = eng.castSmartUltimate();
      if (ultRes.cast) ultsCast++;

      // Cast Commander Artillery on densest enemy cluster when ready
      if (eng.commanderCooldowns.artillery <= 0.05 && eng.enemies.length > 0) {
        const target = eng.enemies.reduce((best, e) => (!best || e.x < best.x ? e : best), null);
        if (target && eng.armCommanderSkill('artillery')) {
          eng.castCommanderSkillAt(target.x, target.y);
          skillsCast++;
        }
      }
      if (eng.commanderCooldowns.reinforce <= 0.05 && eng.enemies.length > 0) {
        const target = eng.enemies.reduce((best, e) => (!best || e.x < best.x ? e : best), null);
        if (target && eng.armCommanderSkill('reinforce')) {
          eng.castCommanderSkillAt(Math.max(260, target.x - 120), target.y);
          skillsCast++;
        }
      }

      // Spend earned grain on arrow tower / barricade / hero if affordable
      if (Math.floor(t * 10) % 20 === 0 && eng.grain >= 80 && eng.iron >= 25) {
        for (const r of [2, 1, 3, 0, 4]) {
          let placed = false;
          for (const c of [1, 2, 3]) {
            const tile = eng.tiles[r]?.[c];
            if (!tile || tile.playable === false || tile.terrain === 'water') continue;
            const occupied = eng.buildings.some((b) => b.row === r && b.col === c);
            if (!occupied) {
              eng.selection = { kind: 'building', id: 'arrow_tower' };
              if (eng.placeOnTile(r, c, false)) {
                placed = true;
                break;
              }
            }
          }
          if (placed) break;
        }
        eng.selection = null;
      }

      eng.update(DT);
      t += DT;
    }

    return {
      id: egDef.id,
      shortTitle: egDef.shortTitle,
      outcome: eng.outcome === 'won' ? 'victory' : eng.outcome === 'lost' ? 'defeat' : 'timeout',
      feasible: eng.outcome === 'won',
      clearTimeSec: Number(t.toFixed(1)),
      citadelHpPct: Math.round((Math.max(0, eng.ownHp) / Math.max(1, eng.ownMaxHp)) * 100),
      ultsCast,
      skillsCast,
      kills: eng.totalKills
    };
  } finally {
    Math.random = origRandom;
  }
}

async function main() {
  installHeadlessEnvironment();
  const bundlePath = buildSimBundle();
  try {
    const mod = await import(pathToFileURL(bundlePath).href);
    const heroTable = computeHeroBenchmarks(mod.HERO_LIST);
    const buildingTable = computeBuildingBenchmarks(
      mod.BUILDING_LIST,
      mod.BUILDING_TIERS,
      mod.getNextUpgradeSpec
    );

    const simResults = [];
    for (const campId of SIM_CAMPAIGNS) {
      for (const diff of SIM_DIFFICULTIES) {
        simResults.push(simulateCampaignRun(mod, campId, diff));
      }
    }

    const endgameResults = [];
    for (const eg of mod.ENDGAME_CHALLENGES) {
      endgameResults.push(simulateEndgameChallenge(mod, eg));
    }

    if (JSON_MODE) {
      console.log(
        JSON.stringify(
          {
            generatedAt: new Date().toISOString(),
            heroes: heroTable,
            buildings: buildingTable,
            simulations: simResults,
            endgames: endgameResults
          },
          null,
          2
        )
      );
      return;
    }

    console.log('\n==========================================================================================');
    console.log('  烽火三国：阵防奇谋 v4.0.0 — 离线数值平衡与经济遥测报告 (Offline Balance Telemetry)');
    console.log('==========================================================================================\n');

    // 1. 12 Hero DPS / Grain-Cost Efficiency Table
    console.log('1) 12 名将 DPS / 粮草性价比排行榜 (按 DPS/100粮 降序)');
    console.log(
      [
        padRight('名将', 8),
        padRight('阶', 4),
        padRight('元素', 10),
        padLeft('粮/铁', 9),
        padLeft('攻/间', 11),
        padLeft('基础DPS', 9),
        padLeft('DPS/百粮', 10),
        padLeft('DPS/百资', 10),
        padLeft('血/百粮', 9),
        padLeft('射程/阻', 8)
      ].join(' | ')
    );
    console.log('-'.repeat(110));
    for (const h of heroTable) {
      console.log(
        [
          padRight(h.name, 8),
          padRight(`T${h.tier}`, 4),
          padRight(h.element, 10),
          padLeft(`${h.grainCost}/${h.ironCost}`, 9),
          padLeft(`${h.atk}/${h.interval.toFixed(2)}s`, 11),
          padLeft(h.dps.toFixed(1), 9),
          padLeft(h.dpsPer100Grain.toFixed(1), 10),
          padLeft(h.dpsPer100Weighted.toFixed(1), 10),
          padLeft(h.hpPer100Grain.toFixed(0), 9),
          padLeft(`${h.range}/${h.block}`, 8)
        ].join(' | ')
      );
    }
    const avgDpsPer100Grain =
      heroTable.reduce((s, h) => s + h.dpsPer100Grain, 0) / heroTable.length;
    console.log(
      `   >> 均值 DPS/百粮 = ${avgDpsPer100Grain.toFixed(2)} | 最高 = ${heroTable[0].name} (${heroTable[0].dpsPer100Grain}) | 最低(辅助) = ${heroTable[heroTable.length - 1].name} (${heroTable[heroTable.length - 1].dpsPer100Grain})\n`
    );

    // 2. 6 Building Lv.1 -> Lv.4 Upgrade Cost & ROI Table
    console.log('2) 6 建筑 Lv.1 -> Lv.4 进阶成本与 ROI 收益表 (铁血标准难度基准; 休闲-15%, 修罗+15%)');
    console.log(
      [
        padRight('建筑', 12),
        padLeft('建造成本', 10),
        padLeft('满阶累计(粮/铁/钱)', 19),
        padLeft('血量成长', 18),
        padRight('核心 ROI / 回本周期', 44)
      ].join(' | ')
    );
    console.log('-'.repeat(115));
    for (const b of buildingTable) {
      console.log(
        [
          padRight(b.name, 12),
          padLeft(`${b.buildCost.grain}粮/${b.buildCost.iron}铁`, 10),
          padLeft(
            `${b.totalCostToLv4.grain}/${b.totalCostToLv4.iron}/${b.totalCostToLv4.coins}`,
            19
          ),
          padLeft(b.hpProgression, 18),
          padRight(b.roiSummary, 44)
        ].join(' | ')
      );
    }
    console.log('');

    // 3. Automated Defense Simulation Across ALL 6 Story Chapters x 3 Difficulties
    console.log('3) 自动化阵防实战仿真 (全6主线关: 虎牢/博望/长坂/赤壁/官渡/夷陵 × 休闲/铁血/修罗)');
    console.log(
      [
        padRight('关卡', 10),
        padRight('难度', 8),
        padRight('结果', 9),
        padLeft('波次', 6),
        padLeft('耗时', 7),
        padLeft('城血', 6),
        padLeft('击杀/反应', 10),
        padRight('资源曲线 粮(初->中->终|峰) / 铁(初->终)', 42)
      ].join(' | ')
    );
    console.log('-'.repeat(116));
    let wins = 0;
    for (const r of simResults) {
      if (r.feasible) wins++;
      const statusBadge =
        r.outcome === 'victory'
          ? `PASS ${'★'.repeat(r.stars)}`
          : r.outcome === 'defeat'
            ? 'DEFEAT'
            : 'TIMEOUT';
      const curve = `${r.resourceCurve.start.grain}->${r.resourceCurve.mid.grain}->${r.resourceCurve.end.grain} (pk:${r.resourceCurve.peakGrain}) | 铁 ${r.resourceCurve.start.iron}->${r.resourceCurve.end.iron}`;
      console.log(
        [
          padRight(r.campaignId, 10),
          padRight(r.difficulty, 8),
          padRight(statusBadge, 9),
          padLeft(`${r.wavesReached}/${r.totalWaves}`, 6),
          padLeft(`${r.clearTimeSec}s`, 7),
          padLeft(`${r.citadelHpPct}%`, 6),
          padLeft(`${r.kills}/${r.reactions}`, 10),
          padRight(curve, 42)
        ].join(' | ')
      );
    }

    let egWins = 0;
    console.log('\n4) 六大爆款残局试炼自动破局验证 (15秒极限逆袭)');
    console.log(
      [
        padRight('残局ID', 26),
        padRight('结果', 8),
        padLeft('耗时', 7),
        padLeft('余城血', 7),
        padLeft('大招/统帅', 10),
        padLeft('击杀', 6)
      ].join(' | ')
    );
    console.log('-'.repeat(80));
    for (const r of endgameResults) {
      if (r.feasible) egWins++;
      console.log(
        [
          padRight(r.id, 26),
          padRight(r.feasible ? 'PASS ✓' : r.outcome.toUpperCase(), 8),
          padLeft(`${r.clearTimeSec}s`, 7),
          padLeft(`${r.citadelHpPct}%`, 7),
          padLeft(`${r.ultsCast}/${r.skillsCast}`, 10),
          padLeft(`${r.kills}`, 6)
        ].join(' | ')
      );
    }

    console.log(
      `\n=== 总结: 6主线关通关率 ${wins}/${simResults.length} (${Math.round((wins / simResults.length) * 100)}%) | 残局破局率 ${egWins}/${endgameResults.length} (${Math.round((egWins / endgameResults.length) * 100)}%) ===\n`
    );
  } finally {
    try {
      fs.unlinkSync(bundlePath);
    } catch {
      // ignore temp cleanup failure
    }
  }
}

main().catch((err) => {
  console.error('[simulate-balance] Failed:', err);
  process.exit(1);
});
