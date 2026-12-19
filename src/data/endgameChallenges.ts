import type { BuildingId, CampaignId, EnemyKind, HeroId } from '../types';
import type { EndgameChallengeId } from '../platform/wxBridge';

export interface EndgamePresetUnit {
  kind: 'building' | 'hero';
  id: BuildingId | HeroId;
  row: number;
  col: number;
  hpRatio?: number;
  rage?: number;
  stance?: 'guard' | 'assault';
}

export interface EndgamePresetEnemy {
  kind: EnemyKind;
  row: number;
  x: number;
  hpRatio?: number;
  chargeBuffSec?: number;
}

export interface EndgameChallengeDef {
  id: EndgameChallengeId;
  title: string;
  shortTitle: string;
  subtitle: string;
  cpsHookLine: string;
  baseCampaignId: CampaignId;
  startGrain: number;
  startIron: number;
  techLevel: 1 | 2 | 3;
  citadelHpRatio: number;
  enemyFortressHpRatio: number;
  startComboEnergy: number;
  presets: EndgamePresetUnit[];
  initialEnemies: EndgamePresetEnemy[];
  shareQuery: string;
}

/**
 * High-tension Video Channels CPS "Clutch Comeback" Endgame Trials (Phase 3.4).
 * Designed for 15-second dramatic "nearly lost -> wildfire/combo reverse-wipe!" clips.
 */
export const ENDGAME_CHALLENGES: readonly EndgameChallengeDef[] = [
  {
    id: 'bowang_100grain',
    title: '残局试炼 · 博望坡100粮守残城',
    shortTitle: '博望坡·100粮残城',
    subtitle: '主城仅剩 35% 血、100 粮！诸葛亮+周瑜就位，3 秒内引爆东风火海反杀夏侯惇！',
    cpsHookLine: '仅剩 35% 血与 100 粮，用【火烧赤壁】+【烈焰燎原】极限翻盘！',
    baseCampaignId: 'bowang',
    startGrain: 100,
    startIron: 65,
    techLevel: 2,
    citadelHpRatio: 0.35,
    enemyFortressHpRatio: 0.45,
    startComboEnergy: 92,
    presets: [
      { kind: 'hero', id: 'zhugeliang', row: 2, col: 2, rage: 100, stance: 'guard' },
      { kind: 'hero', id: 'zhouyu', row: 1, col: 3, rage: 100, stance: 'guard' },
      { kind: 'building', id: 'barricade', row: 1, col: 4, hpRatio: 0.42 },
      { kind: 'building', id: 'barricade', row: 2, col: 4, hpRatio: 0.38 },
      { kind: 'building', id: 'barricade', row: 3, col: 4, hpRatio: 0.45 }
    ],
    initialEnemies: [
      { kind: 'infantry', row: 1, x: 760 },
      { kind: 'infantry', row: 2, x: 730 },
      { kind: 'cavalry', row: 2, x: 820, chargeBuffSec: 2.5 },
      { kind: 'infantry', row: 3, x: 750 },
      { kind: 'archer', row: 1, x: 880 },
      { kind: 'cavalry', row: 3, x: 850, chargeBuffSec: 2.5 },
      { kind: 'boss_xiahoudun', row: 2, x: 960, hpRatio: 0.72 }
    ],
    shareQuery: 'stage=bowang&challenge=bowang_100grain&ref=share'
  },
  {
    id: 'hulao_lubu_clutch',
    title: '残局试炼 · 虎牢关丝血反杀',
    shortTitle: '虎牢关·丝血反杀',
    subtitle: '主城仅剩 18% 丝血！桃园三兄弟满怒聚齐，一键【桃园破千军】3 秒无敌绝境翻盘！',
    cpsHookLine: '主城 18% 丝血危在旦夕！桃园三英无敌护盾反斩华雄铁骑！',
    baseCampaignId: 'hulao',
    startGrain: 120,
    startIron: 80,
    techLevel: 3,
    citadelHpRatio: 0.18,
    enemyFortressHpRatio: 0.38,
    startComboEnergy: 100,
    presets: [
      { kind: 'hero', id: 'liubei', row: 2, col: 2, rage: 100, stance: 'guard' },
      { kind: 'hero', id: 'guanyu', row: 1, col: 3, rage: 100, stance: 'assault' },
      { kind: 'hero', id: 'zhangfei', row: 3, col: 3, rage: 100, stance: 'guard' },
      { kind: 'building', id: 'barricade', row: 2, col: 4, hpRatio: 0.35 }
    ],
    initialEnemies: [
      { kind: 'cavalry', row: 1, x: 720, chargeBuffSec: 3.0 },
      { kind: 'cavalry', row: 2, x: 680, chargeBuffSec: 3.0 },
      { kind: 'cavalry', row: 3, x: 740, chargeBuffSec: 3.0 },
      { kind: 'ram', row: 2, x: 810, hpRatio: 0.8 },
      { kind: 'archer', row: 1, x: 870 },
      { kind: 'boss_huaxiong', row: 2, x: 910, hpRatio: 0.68 }
    ],
    shareQuery: 'stage=hulao&challenge=hulao_lubu_clutch&ref=share'
  }
] as const;

export function getEndgameChallenge(id: EndgameChallengeId): EndgameChallengeDef {
  return ENDGAME_CHALLENGES.find((c) => c.id === id) ?? ENDGAME_CHALLENGES[0];
}
