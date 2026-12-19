import type { BuildingDef, BuildingId } from '../types';

export type DifficultyMode = 'easy' | 'normal' | 'hard';
export type BuildingLevel = 1 | 2 | 3 | 4;

export interface DifficultyConfig {
  id: DifficultyMode;
  label: string;
  badge: string;
  shortLabel: string;
  desc: string;
  color: string;
  /** Multiplier applied to starting grain & iron */
  startResourceMult: number;
  /** Bonus starting battle coins granted at match start */
  startCoins: number;
  /** Initial artisan workers available at start */
  startArtisans: number;
  /** Enemy HP multiplier */
  enemyHpMult: number;
  /** Enemy ATK multiplier */
  enemyAtkMult: number;
  /** Enemy movement speed multiplier */
  enemySpeedMult: number;
  /** Enemy strategy cooldown multiplier (lower = enemy uses tactics more frequently) */
  enemyTacticCdMult: number;
  /** Extra wave preparation buffer in seconds */
  prepBonusSec: number;
  /** Upgrade grain/iron/coins cost multiplier (easy 0.85, normal 1.0, hard 1.15) */
  upgradeCostMult: number;
  /** Artisan crafting time multiplier */
  craftTimeMult: number;
  /** Passive trickle income multiplier */
  incomeMult: number;
  /** Default magnetic auto-collect state for this difficulty */
  defaultAutoCollect: boolean;
  /** Post-battle coin/spoils multiplier */
  lootMult: number;
}

export const DIFFICULTY_CONFIGS: Record<DifficultyMode, DifficultyConfig> = {
  easy: {
    id: 'easy',
    label: '🌿 休闲入门',
    badge: '轻松',
    shortLabel: '休闲',
    desc: '开局多粮+3名工匠、敌军血攻微降、施工提速，适合熟悉地形与元素连携。',
    color: '#4ade80',
    startResourceMult: 1.15,
    startCoins: 65,
    startArtisans: 3,
    enemyHpMult: 0.9,
    enemyAtkMult: 0.9,
    enemySpeedMult: 0.96,
    enemyTacticCdMult: 1.25,
    prepBonusSec: 2.5,
    upgradeCostMult: 0.85,
    craftTimeMult: 0.72,
    incomeMult: 1.12,
    defaultAutoCollect: true,
    lootMult: 1.0
  },
  normal: {
    id: 'normal',
    label: '⚔ 铁血征战',
    badge: '推荐',
    shortLabel: '铁血',
    desc: '高强度策略塔防：各关敌军施展专属兵法，后期血攻倍增，考验阵型克制与间谍博弈！',
    color: '#fbbf24',
    startResourceMult: 1.0,
    startCoins: 45,
    startArtisans: 2,
    enemyHpMult: 1.16,
    enemyAtkMult: 1.15,
    enemySpeedMult: 1.06,
    enemyTacticCdMult: 1.0,
    prepBonusSec: 0,
    upgradeCostMult: 1.0,
    craftTimeMult: 1.0,
    incomeMult: 1.0,
    defaultAutoCollect: true,
    lootMult: 1.25
  },
  hard: {
    id: 'hard',
    label: '🔥 霸王修罗',
    badge: '硬核',
    shortLabel: '修罗',
    desc: '敌军精锐狂潮(+48%血/+42%攻/+14%移速)且兵法频发，通关铜钱收益+50%！',
    color: '#f87171',
    startResourceMult: 0.88,
    startCoins: 30,
    startArtisans: 2,
    enemyHpMult: 1.48,
    enemyAtkMult: 1.42,
    enemySpeedMult: 1.14,
    enemyTacticCdMult: 0.78,
    prepBonusSec: -2.0,
    upgradeCostMult: 1.15,
    craftTimeMult: 1.15,
    incomeMult: 0.95,
    defaultAutoCollect: false,
    lootMult: 1.5
  }
};

export const DIFFICULTY_LIST: DifficultyConfig[] = [
  DIFFICULTY_CONFIGS.easy,
  DIFFICULTY_CONFIGS.normal,
  DIFFICULTY_CONFIGS.hard
];

export function isDifficultyMode(val: unknown): val is DifficultyMode {
  return val === 'easy' || val === 'normal' || val === 'hard';
}

export function getDifficultyConfig(mode: DifficultyMode): DifficultyConfig {
  return DIFFICULTY_CONFIGS[mode] ?? DIFFICULTY_CONFIGS.easy;
}

export const BUILDING_DEFS: Record<BuildingId, BuildingDef> = {
  granary: {
    id: 'granary',
    name: '屯田粮仓',
    tier: 1,
    grainCost: 50,
    ironCost: 0,
    maxHp: [280, 440, 640],
    upgradeGrain: [60, 105],
    upgradeIron: [15, 35],
    roleTag: '产粮/钱',
    desc: '屯田产粮经济核心：可4阶进阶至皇家太仓，逐级增产粮草、铜钱与自动磁吸！',
    color: '#c89b3c'
  },
  foundry: {
    id: 'foundry',
    name: '铁匠工坊',
    tier: 1,
    grainCost: 70,
    ironCost: 0,
    maxHp: [320, 490, 700],
    upgradeGrain: [75, 120],
    upgradeIron: [20, 45],
    roleTag: '产铁/神兵光环',
    desc: '冶炼铁矿并强化周边攻暴！3阶起掉落淬火神兵匣，4阶欧冶炉更添神兵掉率！',
    color: '#5c768d'
  },
  barricade: {
    id: 'barricade',
    name: '拒马鹿砦',
    tier: 1,
    grainCost: 45,
    ironCost: 10,
    maxHp: [680, 1120, 1750],
    upgradeGrain: [55, 95],
    upgradeIron: [20, 45],
    roleTag: '重盾反伤',
    desc: '高耐久前排路障，可4阶进化为金汤八卦垒：高额反伤、自愈回血与缓速敌军！',
    color: '#8b5e34'
  },
  arrow_tower: {
    id: 'arrow_tower',
    name: '连弩箭塔',
    tier: 1,
    grainCost: 80,
    ironCost: 25,
    maxHp: [340, 510, 740],
    upgradeGrain: [80, 125],
    upgradeIron: [35, 65],
    roleTag: '连弩速射',
    desc: '高频远程火力：1阶单矢→2阶双矢→3阶三连火箭→4阶诸葛神机四连雷电破甲矢！',
    color: '#a34832'
  },
  barracks: {
    id: 'barracks',
    name: '行军兵营',
    tier: 1,
    grainCost: 100,
    ironCost: 35,
    maxHp: [400, 600, 850],
    upgradeGrain: [95, 145],
    upgradeIron: [40, 75],
    roleTag: '4阶出兵反推',
    desc: '自动训练士卒反推敌营：1阶轻步兵→2阶重甲枪兵→3阶虎豹铁骑→4阶无双玄甲重骑！',
    color: '#3c6e47'
  },
  trebuchet: {
    id: 'trebuchet',
    name: '霹雳抛石车',
    tier: 2,
    grainCost: 135,
    ironCost: 55,
    maxHp: [360, 540, 780],
    upgradeGrain: [110, 165],
    upgradeIron: [55, 95],
    roleTag: 'T2攻城重炮',
    desc: '超远射程攻城重炮：2阶燃火巨石→3阶双发集束→4阶霹雳陨星震荡减速！',
    color: '#6b4423'
  }
};

export const BUILDING_LIST: BuildingDef[] = [
  BUILDING_DEFS.granary,
  BUILDING_DEFS.foundry,
  BUILDING_DEFS.barricade,
  BUILDING_DEFS.arrow_tower,
  BUILDING_DEFS.barracks,
  BUILDING_DEFS.trebuchet
];

export const MAX_BUILDING_LEVEL: BuildingLevel = 4;
export const MAX_ARTISAN_COUNT = 5;

export interface BuildingTierSpec {
  level: BuildingLevel;
  title: string;
  maxHp: number;
  /** Grain required to upgrade INTO this level (0 for Lv.1) */
  upgradeGrain: number;
  /** Iron required to upgrade INTO this level (0 for Lv.1) */
  upgradeIron: number;
  /** Coins required to upgrade INTO this level (0 for Lv.1; 0/15 for Lv.2, 35 for Lv.3, 75 for Lv.4) */
  upgradeCoins: number;
  /** Base artisan crafting duration in seconds (0 / 2.4 / 3.2 / 4.0) */
  craftTimeSec: number;
  produceTier: BuildingLevel;
  outputBadge: string;
  outputDetail: string;
  auraDetail?: string;
  accentColor: string;
  // Structured numeric specs for engine consumption
  grainYield?: number;
  ironYield?: number;
  coinsYield?: number;
  auraRadiusTiles?: number;
  auraAtkPct?: number;
  auraCritPct?: number;
  auraProdSpeedPct?: number;
  magnetRadiusTiles?: number;
  masterworkEveryN?: number;
  lootDropBonusPct?: number;
  reflectPct?: number;
  regenPerSec?: number;
  slowPct?: number;
  shots?: number;
  rangeBonusTiles?: number;
  allyKind?: 'footman' | 'elite' | 'cavalry';
  allyTier?: BuildingLevel;
}

export const BUILDING_TIERS: Record<
  BuildingId,
  [BuildingTierSpec, BuildingTierSpec, BuildingTierSpec, BuildingTierSpec]
> = {
  granary: [
    {
      level: 1,
      title: '农舍粮仓',
      maxHp: 280,
      upgradeGrain: 0,
      upgradeIron: 0,
      upgradeCoins: 0,
      craftTimeSec: 0,
      produceTier: 1,
      outputBadge: '产: 1阶小粮袋 (+30粮)',
      outputDetail: '每轮产出 30 粮草（1阶小粮袋）',
      accentColor: '#c89b3c',
      grainYield: 30
    },
    {
      level: 2,
      title: '官仓粮栈',
      maxHp: 440,
      upgradeGrain: 60,
      upgradeIron: 15,
      upgradeCoins: 15,
      craftTimeSec: 2.4,
      produceTier: 2,
      outputBadge: '产: 2阶官粮袋 (+48粮 +5钱)',
      outputDetail: '产出升级为 2阶金边官粮袋：+48 粮草、+5 钱财',
      accentColor: '#e0b34c',
      grainYield: 48,
      coinsYield: 5
    },
    {
      level: 3,
      title: '丰登大仓',
      maxHp: 640,
      upgradeGrain: 105,
      upgradeIron: 35,
      upgradeCoins: 35,
      craftTimeSec: 3.2,
      produceTier: 3,
      outputBadge: '产: 3阶丰登玉匣 (+72粮 +10钱)',
      outputDetail: '产出 3阶丰登玉匣：+72 粮草、+10 钱财',
      auraDetail: '丰登光环：周围 1 格粮仓/铁匠产速 +15%',
      accentColor: '#34d399',
      grainYield: 72,
      coinsYield: 10,
      auraRadiusTiles: 1.5,
      auraProdSpeedPct: 0.15
    },
    {
      level: 4,
      title: '皇家太仓',
      maxHp: 900,
      upgradeGrain: 165,
      upgradeIron: 65,
      upgradeCoins: 75,
      craftTimeSec: 4.0,
      produceTier: 4,
      outputBadge: '产: 4阶皇家贡粮箱 (+105粮 +18钱 +5铁)',
      outputDetail: '产出 4阶皇家贡粮箱：+105 粮草、+18 钱财、+5 铁矿',
      auraDetail: '太仓光环：自动磁吸 2 格内全部掉落物，邻近产速 +22%',
      accentColor: '#fbbf24',
      grainYield: 105,
      coinsYield: 18,
      ironYield: 5,
      auraRadiusTiles: 1.8,
      auraProdSpeedPct: 0.22,
      magnetRadiusTiles: 2.2
    }
  ],

  foundry: [
    {
      level: 1,
      title: '粗铁炉坊',
      maxHp: 320,
      upgradeGrain: 0,
      upgradeIron: 0,
      upgradeCoins: 0,
      craftTimeSec: 0,
      produceTier: 1,
      outputBadge: '产: 1阶粗铁块 (+14铁)',
      outputDetail: '每轮冶炼 14 铁矿（1阶粗铁块）',
      auraDetail: '淬刃光环：邻近 1 格友军攻击 +8%',
      accentColor: '#64748b',
      ironYield: 14,
      auraRadiusTiles: 1.5,
      auraAtkPct: 0.08
    },
    {
      level: 2,
      title: '百炼锻坊',
      maxHp: 490,
      upgradeGrain: 75,
      upgradeIron: 20,
      upgradeCoins: 15,
      craftTimeSec: 2.4,
      produceTier: 2,
      outputBadge: '产: 2阶百炼钢锭 (+24铁)',
      outputDetail: '冶炼 2阶百炼钢锭：+24 铁矿',
      auraDetail: '精锻光环：2 格内友军攻击 +15%、暴击 +8%',
      accentColor: '#60a5fa',
      ironYield: 24,
      auraRadiusTiles: 2.2,
      auraAtkPct: 0.15,
      auraCritPct: 0.08
    },
    {
      level: 3,
      title: '神工军械坊',
      maxHp: 700,
      upgradeGrain: 120,
      upgradeIron: 45,
      upgradeCoins: 35,
      craftTimeSec: 3.2,
      produceTier: 3,
      outputBadge: '产: 3阶玄铁锭 + 淬火神兵匣',
      outputDetail: '冶炼 3阶玄铁紫金锭（+38铁 +10钱），每 2 轮掉落「淬火神兵匣」全军 10 秒 +15% 攻',
      auraDetail: '神工光环：2 格内友军攻击 +24%、暴击 +12%',
      accentColor: '#c084fc',
      ironYield: 38,
      coinsYield: 10,
      auraRadiusTiles: 2.2,
      auraAtkPct: 0.24,
      auraCritPct: 0.12,
      masterworkEveryN: 2
    },
    {
      level: 4,
      title: '欧冶神匠炉',
      maxHp: 960,
      upgradeGrain: 180,
      upgradeIron: 80,
      upgradeCoins: 75,
      craftTimeSec: 4.0,
      produceTier: 4,
      outputBadge: '产: 4阶炽金陨铁 + 神兵掉率+18%',
      outputDetail: '冶炼 4阶天工炽金陨铁（+56铁 +20钱）并周期掉落淬火神兵匣',
      auraDetail: '欧冶光环：2 格内 +35% 攻/+18% 暴，战后神兵掉率 +18%',
      accentColor: '#fbbf24',
      ironYield: 56,
      coinsYield: 20,
      auraRadiusTiles: 2.4,
      auraAtkPct: 0.35,
      auraCritPct: 0.18,
      masterworkEveryN: 2,
      lootDropBonusPct: 0.18
    }
  ],

  barracks: [
    {
      level: 1,
      title: '乡勇步兵营',
      maxHp: 400,
      upgradeGrain: 0,
      upgradeIron: 0,
      upgradeCoins: 0,
      craftTimeSec: 0,
      produceTier: 1,
      outputBadge: '产: 1阶轻步兵',
      outputDetail: '自动训练 1阶汉军轻步兵沿本路反推交战',
      accentColor: '#4ade80',
      allyKind: 'footman',
      allyTier: 1
    },
    {
      level: 2,
      title: '精锐重甲营',
      maxHp: 600,
      upgradeGrain: 95,
      upgradeIron: 40,
      upgradeCoins: 15,
      craftTimeSec: 2.4,
      produceTier: 2,
      outputBadge: '产: 2阶重甲枪兵',
      outputDetail: '训练 2阶精锐重甲枪兵：更高血攻并附带破甲刺击',
      accentColor: '#38bdf8',
      allyKind: 'elite',
      allyTier: 2
    },
    {
      level: 3,
      title: '虎豹铁骑营',
      maxHp: 850,
      upgradeGrain: 145,
      upgradeIron: 75,
      upgradeCoins: 35,
      craftTimeSec: 3.2,
      produceTier: 3,
      outputBadge: '产: 3阶虎豹铁骑',
      outputDetail: '训练 3阶虎豹铁骑：四蹄疾驰高速冲锋反推敌营',
      accentColor: '#c084fc',
      allyKind: 'cavalry',
      allyTier: 3
    },
    {
      level: 4,
      title: '无双御林营',
      maxHp: 1180,
      upgradeGrain: 210,
      upgradeIron: 115,
      upgradeCoins: 75,
      craftTimeSec: 4.0,
      produceTier: 4,
      outputBadge: '产: 4阶无双玄甲重骑',
      outputDetail: '训练 4阶无双御林玄甲骑：攻击附带裂甲顺劈与炽金斩效！',
      auraDetail: '御林军威：加快整备出兵，重骑附带范围顺劈',
      accentColor: '#fbbf24',
      allyKind: 'cavalry',
      allyTier: 4
    }
  ],

  arrow_tower: [
    {
      level: 1,
      title: '木箭哨塔',
      maxHp: 340,
      upgradeGrain: 0,
      upgradeIron: 0,
      upgradeCoins: 0,
      craftTimeSec: 0,
      produceTier: 1,
      outputBadge: '火力: 1阶单矢速射',
      outputDetail: '4.2 格高频单矢射击，稳健压制敌军',
      accentColor: '#d97706',
      shots: 1,
      rangeBonusTiles: 0
    },
    {
      level: 2,
      title: '连珠双矢塔',
      maxHp: 510,
      upgradeGrain: 80,
      upgradeIron: 35,
      upgradeCoins: 15,
      craftTimeSec: 2.4,
      produceTier: 2,
      outputBadge: '火力: 2阶双矢齐发',
      outputDetail: '单轮齐射 2 支劲弩，射程 +0.2 格',
      accentColor: '#f59e0b',
      shots: 2,
      rangeBonusTiles: 0.2
    },
    {
      level: 3,
      title: '破甲火箭塔',
      maxHp: 740,
      upgradeGrain: 125,
      upgradeIron: 65,
      upgradeCoins: 35,
      craftTimeSec: 3.2,
      produceTier: 3,
      outputBadge: '火力: 3阶三连穿透火箭',
      outputDetail: '三连穿透火箭，附带【火】标记点燃荒草与引爆元素反应',
      accentColor: '#ef4444',
      shots: 3,
      rangeBonusTiles: 0.45
    },
    {
      level: 4,
      title: '诸葛神机塔',
      maxHp: 1020,
      upgradeGrain: 185,
      upgradeIron: 105,
      upgradeCoins: 75,
      craftTimeSec: 4.0,
      produceTier: 4,
      outputBadge: '火力: 4阶四连雷电破甲矢',
      outputDetail: '四连雷电破甲神机连弩！附带【雷】与【破甲】持续轰杀',
      auraDetail: '神机增程：射程 +0.8 格，连弩穿透附雷破甲',
      accentColor: '#fbbf24',
      shots: 4,
      rangeBonusTiles: 0.8
    }
  ],

  trebuchet: [
    {
      level: 1,
      title: '轻型抛石车',
      maxHp: 360,
      upgradeGrain: 0,
      upgradeIron: 0,
      upgradeCoins: 0,
      craftTimeSec: 0,
      produceTier: 1,
      outputBadge: '炮击: 1阶单发攻城巨石',
      outputDetail: '超远射程单发巨石溅射，对冲车与敌营 160% 伤害',
      accentColor: '#a16207',
      shots: 1,
      rangeBonusTiles: 0
    },
    {
      level: 2,
      title: '燃火巨石车',
      maxHp: 540,
      upgradeGrain: 110,
      upgradeIron: 55,
      upgradeCoins: 15,
      craftTimeSec: 2.4,
      produceTier: 2,
      outputBadge: '炮击: 2阶灼烧烈焰巨石',
      outputDetail: '抛射燃火巨石，范围灼烧并点燃荒草油地与附加【火】',
      accentColor: '#f97316',
      shots: 1,
      rangeBonusTiles: 0.25
    },
    {
      level: 3,
      title: '连环轰雷车',
      maxHp: 780,
      upgradeGrain: 165,
      upgradeIron: 95,
      upgradeCoins: 35,
      craftTimeSec: 3.2,
      produceTier: 3,
      outputBadge: '炮击: 3阶双发集束巨石',
      outputDetail: '每次连续抛射 2 枚燃火集束巨石，大范围覆盖轰炸',
      accentColor: '#c084fc',
      shots: 2,
      rangeBonusTiles: 0.5
    },
    {
      level: 4,
      title: '霹雳陨星炮',
      maxHp: 1080,
      upgradeGrain: 230,
      upgradeIron: 135,
      upgradeCoins: 75,
      craftTimeSec: 4.0,
      produceTier: 4,
      outputBadge: '炮击: 4阶霹雳陨星震荡',
      outputDetail: '双发霹雳陨星炮：超大震荡溅射 + 强效缓速 + 毁灭攻城！',
      auraDetail: '陨星震荡：射程 +0.8 格，爆炸区域敌军减速 35%',
      accentColor: '#fbbf24',
      shots: 2,
      rangeBonusTiles: 0.8,
      slowPct: 0.35
    }
  ],

  barricade: [
    {
      level: 1,
      title: '木栅拒马',
      maxHp: 680,
      upgradeGrain: 0,
      upgradeIron: 0,
      upgradeCoins: 0,
      craftTimeSec: 0,
      produceTier: 1,
      outputBadge: '防线: 1阶反伤 15%',
      outputDetail: '680 耐久阻挡 3 敌，反弹 15% 近战伤害',
      accentColor: '#a16207',
      reflectPct: 0.15
    },
    {
      level: 2,
      title: '铁钉壕墙',
      maxHp: 1120,
      upgradeGrain: 55,
      upgradeIron: 20,
      upgradeCoins: 0,
      craftTimeSec: 2.4,
      produceTier: 2,
      outputBadge: '防线: 2阶铁刺反伤 22%',
      outputDetail: '1120 耐久，铁刺反弹 22% 近战伤害（进阶免钱财！）',
      accentColor: '#94a3b8',
      reflectPct: 0.22
    },
    {
      level: 3,
      title: '玄铁重堡',
      maxHp: 1750,
      upgradeGrain: 95,
      upgradeIron: 45,
      upgradeCoins: 35,
      craftTimeSec: 3.2,
      produceTier: 3,
      outputBadge: '防线: 3阶反伤 30% + 自回血',
      outputDetail: '1750 耐久重堡，反弹 30% 伤害且每秒自愈 18 点耐久',
      auraDetail: '玄铁自愈：每秒自动修复 18 耐久',
      accentColor: '#c084fc',
      reflectPct: 0.3,
      regenPerSec: 18
    },
    {
      level: 4,
      title: '金汤八卦垒',
      maxHp: 2450,
      upgradeGrain: 150,
      upgradeIron: 80,
      upgradeCoins: 75,
      craftTimeSec: 4.0,
      produceTier: 4,
      outputBadge: '防线: 4阶反伤 38% + 回血缓速',
      outputDetail: '2450 耐久固若金汤，反伤 38%、每秒回血 32 并缓速近敌！',
      auraDetail: '八卦阵威：周围敌军移速 -30%，每秒自愈 32',
      accentColor: '#fbbf24',
      reflectPct: 0.38,
      regenPerSec: 32,
      auraRadiusTiles: 1.5,
      slowPct: 0.3
    }
  ]
};

export function getBuildingTierSpec(id: BuildingId, level: number): BuildingTierSpec {
  const tiers = BUILDING_TIERS[id];
  const idx = Math.max(0, Math.min(3, Math.floor(level) - 1));
  return tiers[idx];
}

export interface BuildingUpgradeCost {
  fromLevel: 1 | 2 | 3;
  toLevel: 2 | 3 | 4;
  grain: number;
  iron: number;
  coins: number;
  craftTimeSec: number;
  currentSpec: BuildingTierSpec;
  nextSpec: BuildingTierSpec;
}

/**
 * Computes scaled upgrade resources & crafting duration for the next tier (Lv.1->2->3->4).
 * Easy mode discounts costs -20% and speeds crafting -35%; Hard mode increases both +15%.
 * Returns `null` when the building is already at max level (Lv.4).
 */
export function getNextUpgradeSpec(
  id: BuildingId,
  currentLevel: number,
  difficulty: DifficultyMode = 'normal'
): BuildingUpgradeCost | null {
  const lvl = Math.floor(currentLevel);
  if (lvl < 1 || lvl >= MAX_BUILDING_LEVEL) return null;

  const cfg = getDifficultyConfig(difficulty);
  const currentSpec = getBuildingTierSpec(id, lvl);
  const nextSpec = getBuildingTierSpec(id, lvl + 1);

  const scaleCost = (base: number): number =>
    base <= 0 ? 0 : Math.max(5, Math.round((base * cfg.upgradeCostMult) / 5) * 5);

  const craftTimeSec = Math.max(
    1.0,
    Number((nextSpec.craftTimeSec * cfg.craftTimeMult).toFixed(1))
  );

  return {
    fromLevel: lvl as 1 | 2 | 3,
    toLevel: (lvl + 1) as 2 | 3 | 4,
    grain: scaleCost(nextSpec.upgradeGrain),
    iron: scaleCost(nextSpec.upgradeIron),
    coins: scaleCost(nextSpec.upgradeCoins),
    craftTimeSec,
    currentSpec,
    nextSpec
  };
}

export interface ArtisanHireCost {
  grain: number;
  coins: number;
  canHire: boolean;
  currentMax: number;
  nextCount: number;
  maxCap: number;
}

/**
 * Computes the cost to hire an additional Artisan Worker (up to MAX_ARTISAN_COUNT = 5).
 */
export function getArtisanHireCost(
  currentMax: number,
  difficulty: DifficultyMode = 'normal'
): ArtisanHireCost {
  const safeMax = Math.max(1, Math.floor(currentMax));
  const canHire = safeMax < MAX_ARTISAN_COUNT;
  const cfg = getDifficultyConfig(difficulty);

  // Escalating base cost by current artisan count (2->3: 70粮/35钱, 3->4: 110粮/60钱, 4->5: 155粮/95钱)
  const step = Math.max(0, safeMax - 2);
  const baseGrain = 70 + step * 42;
  const baseCoins = 35 + step * 28;

  const grain = Math.max(20, Math.round((baseGrain * cfg.upgradeCostMult) / 5) * 5);
  const coins = Math.max(15, Math.round((baseCoins * cfg.upgradeCostMult) / 5) * 5);

  return {
    grain,
    coins,
    canHire,
    currentMax: safeMax,
    nextCount: Math.min(MAX_ARTISAN_COUNT, safeMax + 1),
    maxCap: MAX_ARTISAN_COUNT
  };
}

export interface BuildingLocaleText {
  name: string;
  roleTag: string;
  desc: string;
  tierNames: [string, string, string, string];
}

export const BUILDING_EN_TEXT: Record<BuildingId, BuildingLocaleText> = {
  granary: {
    name: 'Field Granary',
    roleTag: 'Grain / Coins',
    desc: 'Economy core producing Grain & Coins. Evolves through 4 tiers to Imperial Granary with auto-magnet pickup!',
    tierNames: ['Village Granary', 'Prefecture Granary', 'Bountiful Depot', 'Imperial Granary']
  },
  foundry: {
    name: 'Iron Foundry',
    roleTag: 'Iron / ATK Aura',
    desc: 'Smelts Iron and buffs nearby ATK & Crit. Tier 3+ drops Tempered Weapon Crates; Tier 4 boosts Relic drop rate!',
    tierNames: ['Crude Forge', 'Tempered Smithy', 'Masterwork Armory', 'Ouye Grand Furnace']
  },
  barricade: {
    name: 'Spiked Barricade',
    roleTag: 'Tank / Thorns',
    desc: 'High-HP frontline wall evolving to Tier 4 Bagua Fortress with heavy thorns, self-regen, and enemy slow!',
    tierNames: ['Timber Cheval', 'Iron-Spiked Wall', 'Dark-Iron Bastion', 'Bagua Fortress']
  },
  arrow_tower: {
    name: 'Repeater Tower',
    roleTag: 'Rapid Volley',
    desc: 'Rapid ranged DPS: Lv.1 Single -> Lv.2 Twin -> Lv.3 Triple Fire Arrows -> Lv.4 Zhuge Quad Lightning Bolts!',
    tierNames: ['Timber Watchtower', 'Twin-Bolt Tower', 'Fire-Arrow Tower', 'Zhuge Crossbow Spire']
  },
  barracks: {
    name: 'Marching Barracks',
    roleTag: '4-Tier Troops',
    desc: 'Auto-trains counter-push troops: Lv.1 Footmen -> Lv.2 Heavy Halberdiers -> Lv.3 Tiger Cavalry -> Lv.4 Imperial Black-Armor!',
    tierNames: ['Militia Camp', 'Heavy Halberd Camp', 'Tiger Cavalry Camp', 'Imperial Guard Camp']
  },
  trebuchet: {
    name: 'Thunder Trebuchet',
    roleTag: 'T2 Siege Artil.',
    desc: 'Long-range siege artillery: Lv.2 Fire Boulders -> Lv.3 Twin Cluster -> Lv.4 Meteor Shockwave & Slow!',
    tierNames: ['Light Trebuchet', 'Blazing Trebuchet', 'Twin-Thunder Catapult', 'Meteor Siege Cannon']
  }
};

export interface DifficultyLocaleText {
  label: string;
  badge: string;
  shortLabel: string;
  desc: string;
}

export const DIFFICULTY_EN_TEXT: Record<DifficultyMode, DifficultyLocaleText> = {
  easy: {
    label: '🌿 Casual',
    badge: 'Relaxed',
    shortLabel: 'Casual',
    desc: 'Extra starting grain, 3 artisans, softer enemies, and faster builds. Ideal for learning terrain & elemental combos.'
  },
  normal: {
    label: '⚔ Iron-Blood',
    badge: 'Standard',
    shortLabel: 'Iron-Blood',
    desc: 'Full tactical challenge: enemy commanders deploy stage tactics with +25% battle spoils.'
  },
  hard: {
    label: '🔥 Overlord',
    badge: 'Hardcore',
    shortLabel: 'Overlord',
    desc: 'Relentless elite waves (+48% HP / +42% ATK / +14% Speed) & rapid tactics. +50% coin rewards!'
  }
};

export function getBuildingLocaleText(
  id: BuildingId,
  locale: 'zh-CN' | 'en-US' = 'zh-CN'
): BuildingLocaleText {
  if (locale === 'en-US') {
    return BUILDING_EN_TEXT[id];
  }
  const def = BUILDING_DEFS[id];
  const tiers = BUILDING_TIERS[id];
  return {
    name: def.name,
    roleTag: def.roleTag,
    desc: def.desc,
    tierNames: [tiers[0].title, tiers[1].title, tiers[2].title, tiers[3].title]
  };
}

export function getDifficultyLocaleText(
  mode: DifficultyMode,
  locale: 'zh-CN' | 'en-US' = 'zh-CN'
): DifficultyLocaleText {
  if (locale === 'en-US') {
    return DIFFICULTY_EN_TEXT[mode] ?? DIFFICULTY_EN_TEXT.normal;
  }
  const cfg = getDifficultyConfig(mode);
  return {
    label: cfg.label,
    badge: cfg.badge,
    shortLabel: cfg.shortLabel,
    desc: cfg.desc
  };
}
