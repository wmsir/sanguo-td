import type { HeroId, MapTheme, TerrainType, WaveDef } from '../types';

export type SiegeScenarioId = 'hefei_215' | 'chencang_228' | 'fancheng_219' | 'xicheng_228';
export type SiegeRole = 'defender' | 'attacker';
export type SiegeTacticKind =
  | 'xiaoyao_charge'
  | 'chencang_boulders'
  | 'fancheng_dike'
  | 'xicheng_guqin';
export type SiegeBgmTheme =
  | 'loess_pass'
  | 'mountain_valley'
  | 'yangtze_river'
  | 'frontier_bastion'
  | 'boss_trial';

export interface SiegeTacticDef {
  kind: SiegeTacticKind;
  name: string;
  icon: string;
  cooldownSec: number;
  desc: string;
}

export interface SiegeAttackerTacticDef {
  name: string;
  icon: string;
  cooldownSec: number;
  desc: string;
}

export interface SiegeScenarioDef {
  id: SiegeScenarioId;
  yearLabel: string;
  name: string;
  shortName: string;
  /** 2-char city plaque inscribed above the citadel gate */
  cityBadge: string;
  defenderCommander: string;
  attackerCommander: string;
  historicalSummary: string;
  quote: string;
  mapTheme: MapTheme;
  bgmTheme: SiegeBgmTheme;
  /** Strictly 5 rows x 15 cols matching the Three Kingdoms battlefield grid */
  terrainPreset: TerrainType[][];
  surviveDurationSec: number;
  citadelHp: number;
  enemyFortressHp: number;
  startGrain: number;
  startIron: number;
  recommendedHeroes: HeroId[];
  tactic: SiegeTacticDef;
  attackerTactic: SiegeAttackerTacticDef;
  specialRuleBadge: string;
  hasSuspicionWin?: boolean;
  reliefAtSecLeft?: number;
  waves: WaveDef[];
}

function makeSiegeGrid(overrides: Array<[number, number, TerrainType]>): TerrainType[][] {
  const grid: TerrainType[][] = Array.from({ length: 5 }, () =>
    Array.from({ length: 15 }, () => 'plain' as TerrainType)
  );
  for (const [r, c, t] of overrides) {
    if (grid[r] && grid[r][c] !== undefined) {
      grid[r][c] = t;
    }
  }
  return grid;
}

function waterChannel(rows: number[], colStart: number, colEnd: number): Array<[number, number, TerrainType]> {
  const out: Array<[number, number, TerrainType]> = [];
  for (const r of rows) {
    for (let c = colStart; c <= colEnd; c++) {
      out.push([r, c, 'water']);
    }
  }
  return out;
}

export const SIEGE_SCENARIOS: Record<SiegeScenarioId, SiegeScenarioDef> = {
  hefei_215: {
    id: 'hefei_215',
    yearLabel: '建安二十年 · 公元215年',
    name: '合肥逍遥津守城战',
    shortName: '合肥逍遥津',
    cityBadge: '合肥',
    defenderCommander: '张辽 · 乐进 · 李典',
    attackerCommander: '孙权 · 甘宁 · 凌统',
    historicalSummary:
      '孙权亲率十万东吴大军进逼合肥，张辽募敢死八百人拂晓破阵冲营，于逍遥津北岸直撼吴主麾盖，一战威震江东！',
    quote: '“威震逍遥津，八百破十万！”',
    mapTheme: 'frontier_bastion',
    bgmTheme: 'frontier_bastion',
    terrainPreset: makeSiegeGrid([
      // Hefei west shore battlements & ambush oil-grass
      [1, 1, 'highland'],
      [3, 1, 'highland'],
      [2, 4, 'grass_oil'],
      [1, 5, 'grass_oil'],
      [3, 5, 'grass_oil'],
      // Flank bluffs & oil-grass along land approaches (Rows 0 & 4)
      [0, 8, 'highland'],
      [4, 8, 'highland'],
      [0, 11, 'grass_oil'],
      [4, 11, 'grass_oil'],
      // Continuous Xiaoyao Jin ferry channel (Row 2 cols 7..14 + eastern ferry mouth cols 11..14)
      ...waterChannel([2], 7, 14),
      ...waterChannel([1, 3], 11, 14)
    ]),
    surviveDurationSec: 180,
    citadelHp: 1250,
    enemyFortressHp: 2100,
    startGrain: 300,
    startIron: 130,
    recommendedHeroes: ['zhaoyun', 'caocao', 'guojia', 'lubu'],
    tactic: {
      kind: 'xiaoyao_charge',
      name: '八百破十万',
      icon: '⚡',
      cooldownSec: 35,
      desc: '城门洞开！冲出6名虎豹精骑突袭破阵眩晕敌军，并缩减守城倒计时 -10秒！'
    },
    attackerTactic: {
      name: '全军总攻号令',
      icon: '🔥',
      cooldownSec: 30,
      desc: '东吴水陆并进！全军攻移速+35%持续6秒，立即增援冲锋铁骑并压低敌城 -120耐久！'
    },
    specialRuleBadge: '⚡ 主动突袭可缩减守城倒计时 -10秒',
    waves: [
      {
        name: '第 1 波：甘宁百骑试探',
        spawns: [
          { delay: 2, row: 2, kind: 'infantry', count: 4, spacing: 1.8 },
          { delay: 6, row: 1, kind: 'cavalry', count: 2, spacing: 2.5 },
          { delay: 11, row: 3, kind: 'archer', count: 3, spacing: 2.0 }
        ]
      },
      {
        name: '第 2 波：逍遥津两翼包抄',
        spawns: [
          { delay: 1.5, row: 0, kind: 'infantry', count: 4, spacing: 1.6 },
          { delay: 4, row: 4, kind: 'infantry', count: 4, spacing: 1.6 },
          { delay: 9, row: 2, kind: 'cavalry', count: 3, spacing: 2.2 },
          { delay: 14, row: 1, kind: 'archer', count: 3, spacing: 1.9 },
          { delay: 17, row: 3, kind: 'cavalry', count: 2, spacing: 2.4 }
        ]
      },
      {
        name: '第 3 波：凌统精锐突击',
        spawns: [
          { delay: 1.5, row: 2, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 4, row: 1, kind: 'cavalry', count: 3, spacing: 2.1 },
          { delay: 8, row: 3, kind: 'cavalry', count: 3, spacing: 2.1 },
          { delay: 13, row: 0, kind: 'archer', count: 4, spacing: 1.7 },
          { delay: 16, row: 4, kind: 'infantry', count: 5, spacing: 1.4 }
        ]
      },
      {
        name: '第 4 波：吴军先锋破阵',
        bossAnnouncement: '东吴猛将率冲车铁骑猛攻合肥北门！速以【八百破十万】反制！',
        spawns: [
          { delay: 1.5, row: 1, kind: 'infantry', count: 4, spacing: 1.5 },
          { delay: 4, row: 3, kind: 'archer', count: 4, spacing: 1.7 },
          { delay: 8, row: 2, kind: 'boss_xiahoudun', count: 1, spacing: 1.0 },
          { delay: 11, row: 0, kind: 'cavalry', count: 3, spacing: 2.2 },
          { delay: 14, row: 4, kind: 'ram', count: 1, spacing: 1.0 }
        ]
      },
      {
        name: '第 5 波：孙权亲临总攻',
        bossAnnouncement: '东吴水师楼船顺逍遥津水道抵岸，两翼铁骑夹击！死守合肥即获大捷！',
        spawns: [
          { delay: 1.5, row: 0, kind: 'cavalry', count: 3, spacing: 1.9 },
          { delay: 4.5, row: 4, kind: 'cavalry', count: 3, spacing: 1.9 },
          { delay: 6, row: 1, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 8, row: 3, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 11, row: 2, kind: 'boss_caocao_ship', count: 1, spacing: 1.0 },
          { delay: 14, row: 0, kind: 'archer', count: 4, spacing: 1.6 },
          { delay: 16, row: 4, kind: 'archer', count: 4, spacing: 1.6 }
        ]
      }
    ]
  },

  chencang_228: {
    id: 'chencang_228',
    yearLabel: '太和二年 · 公元228年',
    name: '陈仓二十日铁壁战',
    shortName: '陈仓铁壁',
    cityBadge: '陈仓',
    defenderCommander: '郝昭',
    attackerCommander: '诸葛亮',
    historicalSummary:
      '诸葛亮二出祁山携云梯冲车围攻陈仓，郝昭仅以千余守卒筑重墙、射火箭、掷磨石，血战二十余昼夜寸土不失！',
    quote: '“城虽小，吾身在则陈仓不可破！”',
    mapTheme: 'mountain_valley',
    bgmTheme: 'mountain_valley',
    terrainPreset: makeSiegeGrid([
      [1, 1, 'highland'],
      [2, 1, 'highland'],
      [3, 1, 'highland'],
      [0, 4, 'mountain'],
      [4, 4, 'mountain'],
      [0, 5, 'mountain'],
      [4, 5, 'mountain'],
      [1, 6, 'grass_oil'],
      [2, 6, 'grass_oil'],
      [3, 6, 'grass_oil'],
      [2, 7, 'grass_oil'],
      [0, 10, 'mountain'],
      [4, 10, 'mountain'],
      [1, 11, 'highland'],
      [3, 11, 'highland']
    ]),
    surviveDurationSec: 190,
    citadelHp: 1550,
    enemyFortressHp: 2400,
    startGrain: 320,
    startIron: 150,
    recommendedHeroes: ['huangzhong', 'zhouyu', 'zhangfei', 'guanyu'],
    tactic: {
      kind: 'chencang_boulders',
      name: '火箭滚石',
      icon: '🔥',
      cooldownSec: 32,
      desc: '城头火箭滚石覆盖前5格！对攻城冲车造成300%重创并抢修城墙 +18%！'
    },
    attackerTactic: {
      name: '全军总攻号令',
      icon: '🔥',
      cooldownSec: 30,
      desc: '云梯井阑齐进！全军攻移速+35%持续6秒，立即增援精骑并强攻城防 -120耐久！'
    },
    specialRuleBadge: '🏰 铁壁城防 1550HP · 高密度冲车与远程强弩',
    waves: [
      {
        name: '第 1 波：蜀军云梯先登',
        spawns: [
          { delay: 2, row: 1, kind: 'infantry', count: 4, spacing: 1.7 },
          { delay: 5, row: 3, kind: 'archer', count: 4, spacing: 1.9 },
          { delay: 11, row: 2, kind: 'ram', count: 1, spacing: 1.0 }
        ]
      },
      {
        name: '第 2 波：诸葛连弩掩护冲车',
        spawns: [
          { delay: 1.5, row: 2, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 4, row: 1, kind: 'archer', count: 4, spacing: 1.7 },
          { delay: 8, row: 3, kind: 'archer', count: 4, spacing: 1.7 },
          { delay: 13, row: 2, kind: 'infantry', count: 5, spacing: 1.5 },
          { delay: 17, row: 1, kind: 'ram', count: 1, spacing: 1.0 }
        ]
      },
      {
        name: '第 3 波：井阑重炮压城',
        spawns: [
          { delay: 1.5, row: 1, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 3.5, row: 3, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 7, row: 2, kind: 'archer', count: 5, spacing: 1.5 },
          { delay: 12, row: 1, kind: 'cavalry', count: 3, spacing: 2.2 },
          { delay: 16, row: 3, kind: 'infantry', count: 5, spacing: 1.4 }
        ]
      },
      {
        name: '第 4 波：铁甲攻城督战',
        bossAnnouncement: '攻城重将率双冲车直撞陈仓！用【火箭滚石】烧毁冲车并抢修城垣！',
        spawns: [
          { delay: 1.5, row: 2, kind: 'ram', count: 2, spacing: 3.0 },
          { delay: 5, row: 1, kind: 'archer', count: 4, spacing: 1.6 },
          { delay: 8, row: 3, kind: 'archer', count: 4, spacing: 1.6 },
          { delay: 11, row: 2, kind: 'boss_huaxiong', count: 1, spacing: 1.0 },
          { delay: 15, row: 1, kind: 'infantry', count: 4, spacing: 1.5 }
        ]
      },
      {
        name: '第 5 波：二十昼夜决死总攻',
        bossAnnouncement: '敌军倾尽云梯冲车总攻！顶住最后冲锋，陈仓固若金汤！',
        spawns: [
          { delay: 1.5, row: 1, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 3, row: 2, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 4.5, row: 3, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 9, row: 1, kind: 'archer', count: 5, spacing: 1.5 },
          { delay: 11, row: 2, kind: 'boss_caoren', count: 1, spacing: 1.0 },
          { delay: 15, row: 3, kind: 'cavalry', count: 3, spacing: 2.0 }
        ]
      }
    ]
  },

  fancheng_219: {
    id: 'fancheng_219',
    yearLabel: '建安二十四年 · 公元219年',
    name: '樊城水淹死守战',
    shortName: '樊城水淹',
    cityBadge: '樊城',
    defenderCommander: '曹仁 · 满宠',
    attackerCommander: '关羽',
    historicalSummary:
      '汉水暴涨水淹七军，关羽乘巨舟四面猛攻樊城。曹仁满宠沉白马誓守孤城，终熬至徐晃精骑星夜驰援解围！',
    quote: '“沉白马以誓三军，死守待徐晃援至！”',
    mapTheme: 'yangtze_river',
    bgmTheme: 'yangtze_river',
    terrainPreset: makeSiegeGrid([
      // Fancheng west shore dikes & shoreline fire traps (cols 0..5 dry land)
      [0, 1, 'highland'],
      [4, 1, 'highland'],
      [2, 2, 'highland'],
      [1, 5, 'grass_oil'],
      [3, 5, 'grass_oil'],
      // Continuous navigable Han River floodway from eastern naval camp (col 14) to Fancheng shore (col 6)
      ...waterChannel([1, 2, 3], 6, 14),
      // Flooded outer flank shoals & eastern embankment oil-grass
      ...waterChannel([0, 4], 8, 10),
      [0, 12, 'grass_oil'],
      [4, 12, 'grass_oil']
    ]),
    surviveDurationSec: 200,
    citadelHp: 1350,
    enemyFortressHp: 2600,
    startGrain: 310,
    startIron: 140,
    recommendedHeroes: ['guojia', 'zhugeliang', 'sunshangxiang', 'caocao'],
    tactic: {
      kind: 'fancheng_dike',
      name: '沉马固堤',
      icon: '🛡',
      cooldownSec: 34,
      desc: '立盟死守！5秒城防减伤60%、全将回血30%，并卷起退潮巨浪击退全场敌军！'
    },
    attackerTactic: {
      name: '全军总攻号令',
      icon: '🔥',
      cooldownSec: 30,
      desc: '荆州水师合围！全军攻移速+35%持续6秒，增援猛士冲阵并轰击樊城 -120耐久！'
    },
    specialRuleBadge: '🐎 最后45秒触发【徐晃大军驰援解围】',
    reliefAtSecLeft: 45,
    waves: [
      {
        name: '第 1 波：荆州水师前锋',
        spawns: [
          { delay: 2, row: 1, kind: 'infantry', count: 4, spacing: 1.8 },
          { delay: 6, row: 3, kind: 'infantry', count: 4, spacing: 1.8 },
          { delay: 11, row: 2, kind: 'archer', count: 3, spacing: 2.0 }
        ]
      },
      {
        name: '第 2 波：秋雨暴涨乘舟压城',
        spawns: [
          { delay: 1.5, row: 0, kind: 'archer', count: 4, spacing: 1.7 },
          { delay: 4, row: 4, kind: 'archer', count: 4, spacing: 1.7 },
          { delay: 9, row: 2, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 13, row: 1, kind: 'infantry', count: 5, spacing: 1.5 },
          { delay: 17, row: 3, kind: 'cavalry', count: 2, spacing: 2.4 }
        ]
      },
      {
        name: '第 3 波：四面合围攻堤',
        spawns: [
          { delay: 1.5, row: 2, kind: 'infantry', count: 5, spacing: 1.4 },
          { delay: 5, row: 1, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 8, row: 3, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 12, row: 0, kind: 'archer', count: 4, spacing: 1.7 },
          { delay: 16, row: 4, kind: 'archer', count: 4, spacing: 1.7 }
        ]
      },
      {
        name: '第 4 波：汉水楼船猛攻',
        bossAnnouncement: '荆州巨舰趁水势逼近樊城！施放【沉马固堤】稳住城墙等待徐晃援军！',
        spawns: [
          { delay: 1.5, row: 1, kind: 'infantry', count: 5, spacing: 1.4 },
          { delay: 4, row: 3, kind: 'archer', count: 4, spacing: 1.7 },
          { delay: 9, row: 2, kind: 'boss_caocao_ship', count: 1, spacing: 1.0 },
          { delay: 13, row: 0, kind: 'cavalry', count: 2, spacing: 2.5 },
          { delay: 16, row: 4, kind: 'ram', count: 1, spacing: 1.0 }
        ]
      },
      {
        name: '第 5 波：樊城生死总决战',
        bossAnnouncement: '徐晃援军将至！顶住最后猛攻，一举解樊城之围！',
        spawns: [
          { delay: 1.5, row: 0, kind: 'infantry', count: 5, spacing: 1.4 },
          { delay: 3, row: 4, kind: 'infantry', count: 5, spacing: 1.4 },
          { delay: 7, row: 2, kind: 'ram', count: 2, spacing: 3.2 },
          { delay: 11, row: 2, kind: 'boss_caoren', count: 1, spacing: 1.0 },
          { delay: 15, row: 1, kind: 'archer', count: 4, spacing: 1.6 },
          { delay: 17, row: 3, kind: 'archer', count: 4, spacing: 1.6 }
        ]
      }
    ]
  },

  xicheng_228: {
    id: 'xicheng_228',
    yearLabel: '建兴六年 · 公元228年',
    name: '西城空城奇计',
    shortName: '西城空城',
    cityBadge: '西城',
    defenderCommander: '诸葛亮',
    attackerCommander: '司马懿',
    historicalSummary:
      '司马懿引十五万魏军直逼西城，城内仅余老弱二千五百。诸葛亮敞门洒扫焚香操琴，令仲达疑窦丛生不战而退！',
    quote: '“抚琴退仲达，一曲胜十万雄兵！”',
    mapTheme: 'loess_pass',
    bgmTheme: 'loess_pass',
    terrainPreset: makeSiegeGrid([
      [1, 1, 'highland'],
      [3, 1, 'highland'],
      [1, 4, 'grass_oil'],
      [2, 4, 'grass_oil'],
      [3, 4, 'grass_oil'],
      [0, 6, 'grass_oil'],
      [2, 6, 'grass_oil'],
      [4, 6, 'grass_oil'],
      [1, 7, 'grass_oil'],
      [3, 7, 'grass_oil'],
      [2, 9, 'highland'],
      [1, 11, 'grass_oil'],
      [2, 11, 'grass_oil'],
      [3, 11, 'grass_oil']
    ]),
    surviveDurationSec: 170,
    citadelHp: 980,
    enemyFortressHp: 2000,
    startGrain: 280,
    startIron: 120,
    recommendedHeroes: ['zhugeliang', 'diaochan', 'zhouyu', 'zhaoyun'],
    tactic: {
      kind: 'xicheng_guqin',
      name: '城楼抚琴',
      icon: '🎵',
      cooldownSec: 28,
      desc: '焚香操琴慑敌胆！全图敌军减速55%并震退2格，司马懿疑虑度 +22、全将回怒 +35！'
    },
    attackerTactic: {
      name: '全军总攻号令',
      icon: '🔥',
      cooldownSec: 30,
      desc: '识破空城全军猛进！全军攻移速+35%持续6秒，增援铁骑并重创西城 -120耐久！'
    },
    specialRuleBadge: '🎵 疑虑度满100直接空城退敌大捷',
    hasSuspicionWin: true,
    waves: [
      {
        name: '第 1 波：魏军哨骑探城',
        spawns: [
          { delay: 2, row: 2, kind: 'cavalry', count: 2, spacing: 2.5 },
          { delay: 7, row: 1, kind: 'infantry', count: 4, spacing: 1.8 },
          { delay: 12, row: 3, kind: 'archer', count: 3, spacing: 2.0 }
        ]
      },
      {
        name: '第 2 波：仲达疑兵试探',
        spawns: [
          { delay: 1.5, row: 0, kind: 'cavalry', count: 2, spacing: 2.4 },
          { delay: 5, row: 4, kind: 'cavalry', count: 2, spacing: 2.4 },
          { delay: 9, row: 2, kind: 'infantry', count: 5, spacing: 1.5 },
          { delay: 14, row: 1, kind: 'archer', count: 3, spacing: 1.9 },
          { delay: 17, row: 3, kind: 'archer', count: 3, spacing: 1.9 }
        ]
      },
      {
        name: '第 3 波：精骑直扑城门',
        spawns: [
          { delay: 1.5, row: 2, kind: 'cavalry', count: 3, spacing: 2.0 },
          { delay: 5, row: 1, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 9, row: 3, kind: 'infantry', count: 5, spacing: 1.5 },
          { delay: 13, row: 0, kind: 'archer', count: 4, spacing: 1.7 },
          { delay: 16, row: 4, kind: 'cavalry', count: 2, spacing: 2.3 }
        ]
      },
      {
        name: '第 4 波：魏军前锋强袭',
        bossAnnouncement: '魏军猛将逼近西城！快弹【城楼抚琴】拉高疑虑度震退仲达！',
        spawns: [
          { delay: 1.5, row: 1, kind: 'cavalry', count: 3, spacing: 2.0 },
          { delay: 4, row: 3, kind: 'cavalry', count: 3, spacing: 2.0 },
          { delay: 8, row: 2, kind: 'boss_xiahoudun', count: 1, spacing: 1.0 },
          { delay: 12, row: 0, kind: 'infantry', count: 4, spacing: 1.6 },
          { delay: 15, row: 4, kind: 'archer', count: 4, spacing: 1.7 }
        ]
      },
      {
        name: '第 5 波：十五万大军压境',
        bossAnnouncement: '司马懿大军压城！满100疑虑度或守至倒计时归零，空城奇计即告成功！',
        spawns: [
          { delay: 1.5, row: 2, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 4, row: 1, kind: 'cavalry', count: 3, spacing: 2.0 },
          { delay: 6, row: 3, kind: 'cavalry', count: 3, spacing: 2.0 },
          { delay: 10, row: 2, kind: 'boss_caoren', count: 1, spacing: 1.0 },
          { delay: 14, row: 0, kind: 'archer', count: 4, spacing: 1.7 },
          { delay: 16, row: 4, kind: 'infantry', count: 5, spacing: 1.5 }
        ]
      }
    ]
  }
};

export const SIEGE_SCENARIO_LIST: SiegeScenarioDef[] = [
  SIEGE_SCENARIOS.hefei_215,
  SIEGE_SCENARIOS.chencang_228,
  SIEGE_SCENARIOS.fancheng_219,
  SIEGE_SCENARIOS.xicheng_228
];

export function isSiegeScenarioId(v: unknown): v is SiegeScenarioId {
  return (
    v === 'hefei_215' ||
    v === 'chencang_228' ||
    v === 'fancheng_219' ||
    v === 'xicheng_228'
  );
}

export function isSiegeRole(v: unknown): v is SiegeRole {
  return v === 'defender' || v === 'attacker';
}

export function getSiegeScenario(id: SiegeScenarioId | string): SiegeScenarioDef {
  if (isSiegeScenarioId(id)) {
    return SIEGE_SCENARIOS[id];
  }
  return SIEGE_SCENARIOS.hefei_215;
}
