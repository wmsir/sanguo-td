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
  },
  {
    id: 'changban_zhaoyun_solo',
    title: '残局试炼 · 长坂坡单骑护主',
    shortTitle: '长坂坡·单骑护主',
    subtitle: '长坂险桥告急！赵云与张飞满怒死守中路，破阵斩旗、单骑突围逆斩曹仁！',
    cpsHookLine: '28% 残城遇重盾铁骑合围！赵云【七进七出】连破曹仁八门金锁！',
    baseCampaignId: 'changban',
    startGrain: 110,
    startIron: 70,
    techLevel: 3,
    citadelHpRatio: 0.28,
    enemyFortressHpRatio: 0.42,
    startComboEnergy: 95,
    presets: [
      { kind: 'hero', id: 'zhaoyun', row: 2, col: 3, rage: 100, stance: 'assault' },
      { kind: 'hero', id: 'zhangfei', row: 2, col: 2, rage: 100, stance: 'guard' },
      { kind: 'building', id: 'arrow_tower', row: 0, col: 1, hpRatio: 0.85 },
      { kind: 'building', id: 'barricade', row: 1, col: 3, hpRatio: 0.45 },
      { kind: 'building', id: 'barricade', row: 3, col: 3, hpRatio: 0.45 }
    ],
    initialEnemies: [
      { kind: 'cavalry', row: 1, x: 740, chargeBuffSec: 2.8 },
      { kind: 'cavalry', row: 3, x: 750, chargeBuffSec: 2.8 },
      { kind: 'shield_guard', row: 2, x: 730 },
      { kind: 'shield_guard', row: 2, x: 790 },
      { kind: 'banner_bearer', row: 2, x: 850 },
      { kind: 'boss_caoren', row: 2, x: 920, hpRatio: 0.65 }
    ],
    shareQuery: 'stage=changban&challenge=changban_zhaoyun_solo&ref=share'
  },
  {
    id: 'chibi_east_wind',
    title: '残局试炼 · 赤壁借东风焚连船',
    shortTitle: '赤壁·借东风焚连船',
    subtitle: '楼船曹操压抵西岸！诸葛亮+周瑜+孙尚香联手借东风，火烧连环铁索水师！',
    cpsHookLine: '楼船压岸 30% 血危局！一键【赤壁火船】+【烈焰燎原】焚尽连船！',
    baseCampaignId: 'chibi',
    startGrain: 130,
    startIron: 90,
    techLevel: 3,
    citadelHpRatio: 0.3,
    enemyFortressHpRatio: 0.4,
    startComboEnergy: 96,
    presets: [
      { kind: 'hero', id: 'zhugeliang', row: 2, col: 1, rage: 100, stance: 'guard' },
      { kind: 'hero', id: 'zhouyu', row: 1, col: 3, rage: 100, stance: 'guard' },
      { kind: 'hero', id: 'sunshangxiang', row: 0, col: 1, rage: 95, stance: 'guard' },
      { kind: 'building', id: 'barricade', row: 2, col: 4, hpRatio: 0.42 },
      { kind: 'building', id: 'barricade', row: 3, col: 4, hpRatio: 0.42 }
    ],
    initialEnemies: [
      { kind: 'fire_sapper', row: 2, x: 760 },
      { kind: 'shield_guard', row: 3, x: 780 },
      { kind: 'banner_bearer', row: 1, x: 830 },
      { kind: 'cavalry', row: 0, x: 770, chargeBuffSec: 2.4 },
      { kind: 'archer', row: 1, x: 890 },
      { kind: 'boss_caocao_ship', row: 2, x: 980, hpRatio: 0.62 }
    ],
    shareQuery: 'stage=chibi&challenge=chibi_east_wind&ref=share'
  },
  {
    id: 'guandu_supply_raid',
    title: '残局试炼 · 官渡乌巢劫粮',
    shortTitle: '官渡·乌巢劫粮',
    subtitle: '潜行火工兵直扑粮道拒马！曹操+郭嘉冰雷控场拆弹抢粮，合体反推夏侯惇！',
    cpsHookLine: '火工兵突袭 25% 残垒！水雷拆弹赢赏金，【虎豹奔雷】反杀官渡！',
    baseCampaignId: 'guandu',
    startGrain: 115,
    startIron: 75,
    techLevel: 3,
    citadelHpRatio: 0.25,
    enemyFortressHpRatio: 0.38,
    startComboEnergy: 95,
    presets: [
      { kind: 'hero', id: 'caocao', row: 2, col: 2, rage: 100, stance: 'guard' },
      { kind: 'hero', id: 'guojia', row: 1, col: 2, rage: 100, stance: 'guard' },
      { kind: 'building', id: 'arrow_tower', row: 1, col: 1, hpRatio: 0.85 },
      { kind: 'building', id: 'barricade', row: 2, col: 4, hpRatio: 0.4 },
      { kind: 'building', id: 'barricade', row: 3, col: 4, hpRatio: 0.4 }
    ],
    initialEnemies: [
      { kind: 'fire_sapper', row: 2, x: 750 },
      { kind: 'fire_sapper', row: 3, x: 780 },
      { kind: 'shield_guard', row: 1, x: 760 },
      { kind: 'banner_bearer', row: 2, x: 850 },
      { kind: 'cavalry', row: 3, x: 820, chargeBuffSec: 2.5 },
      { kind: 'boss_xiahoudun', row: 2, x: 930, hpRatio: 0.65 }
    ],
    shareQuery: 'stage=guandu&challenge=guandu_supply_raid&ref=share'
  },
  {
    id: 'xicheng_empty_fort_clutch',
    title: '残局试炼 · 西城丝血绝境反击',
    shortTitle: '西城·丝血绝境反击',
    subtitle: '城防仅剩 14% 丝血！诸葛亮坐镇西城配关羽黄忠满怒反打，破招斩将绝地翻盘！',
    cpsHookLine: '14% 丝血空城计！水雷定军破招打断，15 秒丝血极限逆袭！',
    baseCampaignId: 'yiling',
    startGrain: 105,
    startIron: 85,
    techLevel: 3,
    citadelHpRatio: 0.14,
    enemyFortressHpRatio: 0.35,
    startComboEnergy: 100,
    presets: [
      { kind: 'hero', id: 'zhugeliang', row: 2, col: 1, rage: 100, stance: 'guard' },
      { kind: 'hero', id: 'guanyu', row: 2, col: 3, rage: 100, stance: 'assault' },
      { kind: 'hero', id: 'huangzhong', row: 1, col: 1, rage: 100, stance: 'guard' },
      { kind: 'building', id: 'barricade', row: 2, col: 4, hpRatio: 0.32 }
    ],
    initialEnemies: [
      { kind: 'shield_guard', row: 2, x: 720 },
      { kind: 'fire_sapper', row: 2, x: 770 },
      { kind: 'banner_bearer', row: 1, x: 790 },
      { kind: 'cavalry', row: 3, x: 740, chargeBuffSec: 2.8 },
      { kind: 'ram', row: 2, x: 840, hpRatio: 0.72 },
      { kind: 'boss_caocao_ship', row: 2, x: 940, hpRatio: 0.6 }
    ],
    shareQuery: 'stage=yiling&challenge=xicheng_empty_fort_clutch&ref=share'
  }
] as const;

export function getEndgameChallenge(id: EndgameChallengeId): EndgameChallengeDef {
  return ENDGAME_CHALLENGES.find((c) => c.id === id) ?? ENDGAME_CHALLENGES[0];
}
