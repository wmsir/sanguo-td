import { CampaignDef, MapTheme, TerrainType } from '../types';

function makeGrid(overrides: Array<[number, number, TerrainType]>): TerrainType[][] {
  const grid: TerrainType[][] = Array.from({ length: 5 }, () =>
    Array.from({ length: 15 }, () => 'plain' as TerrainType)
  );
  for (const [r, c, t] of overrides) {
    if (grid[r] && grid[r][c]) {
      grid[r][c] = t;
    }
  }
  return grid;
}

export const CAMPAIGNS: CampaignDef[] = [
  {
    id: 'hulao',
    index: 1,
    name: '第一关 · 虎牢关前哨',
    subtitle: '初试锋芒：开阔平原驰骋冲锋，建粮仓与兵营反推敌营',
    difficulty: '入门',
    mapTheme: 'loess_pass',
    startGrain: 240,
    startIron: 100,
    enemyFortressHp: 1400,
    availableHeroes: ['liubei', 'guanyu', 'zhangfei', 'sunshangxiang'],
    terrainPreset: makeGrid([
      [1, 2, 'highland'],
      [3, 2, 'highland'],
      [2, 5, 'grass_oil'],
      [2, 6, 'grass_oil'],
      [1, 7, 'grass_oil'],
      [3, 7, 'grass_oil'],
      [0, 8, 'highland'],
      [4, 8, 'highland'],
      [2, 11, 'grass_oil'],
      [1, 12, 'grass_oil'],
      [2, 12, 'grass_oil'],
      [3, 12, 'grass_oil']
    ]),
    waves: [
      {
        name: '第 1 波：西凉前锋试探',
        spawns: [
          { delay: 2, row: 2, kind: 'infantry', count: 3, spacing: 2.2 },
          { delay: 9, row: 1, kind: 'infantry', count: 3, spacing: 2.0 },
          { delay: 14, row: 3, kind: 'archer', count: 2, spacing: 2.5 }
        ]
      },
      {
        name: '第 2 波：铁骑突袭',
        spawns: [
          { delay: 1.5, row: 0, kind: 'infantry', count: 3, spacing: 1.8 },
          { delay: 5, row: 4, kind: 'infantry', count: 3, spacing: 1.8 },
          { delay: 10, row: 2, kind: 'cavalry', count: 2, spacing: 3.0 },
          { delay: 16, row: 1, kind: 'archer', count: 3, spacing: 2.2 },
          { delay: 18, row: 3, kind: 'cavalry', count: 2, spacing: 3.2 }
        ]
      },
      {
        name: '第 3 波：华雄督战',
        bossAnnouncement: '敌将【华雄】率冲车压境！切【固守】抗线或集火斩杀！',
        spawns: [
          { delay: 1.5, row: 1, kind: 'infantry', count: 4, spacing: 1.6 },
          { delay: 4, row: 3, kind: 'archer', count: 3, spacing: 2.0 },
          { delay: 9, row: 2, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 12, row: 0, kind: 'cavalry', count: 2, spacing: 2.6 },
          { delay: 14, row: 2, kind: 'boss_huaxiong', count: 1, spacing: 1.0 },
          { delay: 17, row: 4, kind: 'infantry', count: 4, spacing: 1.7 }
        ]
      }
    ]
  },
  {
    id: 'bowang',
    index: 2,
    name: '第二关 · 博望坡火攻',
    subtitle: '崇山险谷：山峰卡口架设弓箭抛石，诸葛亮【风】配周瑜【火】引燃火油阵！',
    difficulty: '标准',
    mapTheme: 'mountain_valley',
    startGrain: 250,
    startIron: 110,
    enemyFortressHp: 2000,
    availableHeroes: ['liubei', 'guanyu', 'zhangfei', 'sunshangxiang', 'zhugeliang', 'zhouyu', 'huangzhong'],
    terrainPreset: makeGrid([
      [1, 1, 'highland'],
      [3, 1, 'highland'],
      [0, 4, 'mountain'],
      [4, 4, 'mountain'],
      [1, 4, 'grass_oil'],
      [1, 5, 'grass_oil'],
      [2, 4, 'grass_oil'],
      [2, 5, 'grass_oil'],
      [2, 6, 'grass_oil'],
      [3, 4, 'grass_oil'],
      [3, 5, 'grass_oil'],
      [0, 7, 'highland'],
      [4, 7, 'highland'],
      [1, 8, 'mountain'],
      [3, 8, 'mountain'],
      [1, 9, 'grass_oil'],
      [1, 10, 'grass_oil'],
      [2, 9, 'grass_oil'],
      [2, 10, 'grass_oil'],
      [2, 11, 'grass_oil'],
      [3, 9, 'grass_oil'],
      [3, 10, 'grass_oil'],
      [2, 12, 'grass_oil'],
      [0, 12, 'mountain'],
      [4, 12, 'mountain']
    ]),
    waves: [
      {
        name: '第 1 波：夏侯先遣营',
        spawns: [
          { delay: 2, row: 1, kind: 'infantry', count: 4, spacing: 1.8 },
          { delay: 6, row: 3, kind: 'infantry', count: 4, spacing: 1.8 },
          { delay: 11, row: 2, kind: 'archer', count: 3, spacing: 2.0 },
          { delay: 16, row: 0, kind: 'cavalry', count: 2, spacing: 2.8 }
        ]
      },
      {
        name: '第 2 波：曹军火油埋伏阵',
        spawns: [
          { delay: 1.5, row: 2, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 3, row: 1, kind: 'cavalry', count: 3, spacing: 2.2 },
          { delay: 7, row: 3, kind: 'cavalry', count: 3, spacing: 2.2 },
          { delay: 12, row: 4, kind: 'archer', count: 4, spacing: 1.8 },
          { delay: 15, row: 0, kind: 'infantry', count: 5, spacing: 1.4 }
        ]
      },
      {
        name: '第 3 波：独眼夏侯惇',
        bossAnnouncement: '敌将【夏侯惇】杀入博望坡！请用风火连携灼烧破阵！',
        spawns: [
          { delay: 1.5, row: 0, kind: 'infantry', count: 4, spacing: 1.5 },
          { delay: 3, row: 4, kind: 'archer', count: 4, spacing: 1.7 },
          { delay: 8, row: 1, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 11, row: 3, kind: 'cavalry', count: 3, spacing: 2.2 },
          { delay: 14, row: 2, kind: 'boss_xiahoudun', count: 1, spacing: 1.0 },
          { delay: 18, row: 2, kind: 'infantry', count: 4, spacing: 1.5 }
        ]
      }
    ]
  },
  {
    id: 'changban',
    index: 3,
    name: '第三关 · 长坂坡突围',
    subtitle: '长江水寨：敌骑涉水速度骤降65%！水雷感电与岸边精锐击溃曹仁！',
    difficulty: '挑战',
    mapTheme: 'yangtze_river',
    startGrain: 270,
    startIron: 125,
    enemyFortressHp: 2600,
    availableHeroes: [
      'liubei',
      'guanyu',
      'zhangfei',
      'sunshangxiang',
      'zhugeliang',
      'zhouyu',
      'zhaoyun',
      'huangzhong',
      'diaochan',
      'caocao'
    ],
    terrainPreset: makeGrid([
      [0, 1, 'highland'],
      [2, 2, 'highland'],
      [4, 1, 'highland'],
      [0, 4, 'water'],
      [1, 4, 'water'],
      [2, 4, 'water'],
      [3, 4, 'water'],
      [4, 4, 'water'],
      [1, 6, 'grass_oil'],
      [3, 6, 'grass_oil'],
      [2, 7, 'highland'],
      [0, 9, 'water'],
      [1, 9, 'water'],
      [3, 9, 'water'],
      [4, 9, 'water'],
      [2, 10, 'water'],
      [0, 11, 'highland'],
      [4, 11, 'highland'],
      [1, 12, 'grass_oil'],
      [2, 12, 'grass_oil'],
      [3, 12, 'grass_oil']
    ]),
    waves: [
      {
        name: '第 1 波：虎豹前锋抢滩',
        spawns: [
          { delay: 2, row: 1, kind: 'cavalry', count: 3, spacing: 2.2 },
          { delay: 5, row: 3, kind: 'infantry', count: 5, spacing: 1.5 },
          { delay: 10, row: 2, kind: 'archer', count: 4, spacing: 1.8 },
          { delay: 15, row: 4, kind: 'cavalry', count: 2, spacing: 2.4 }
        ]
      },
      {
        name: '第 2 波：重装冲车强攻',
        spawns: [
          { delay: 1.5, row: 1, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 3, row: 3, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 6, row: 0, kind: 'cavalry', count: 3, spacing: 2.0 },
          { delay: 9, row: 2, kind: 'infantry', count: 6, spacing: 1.3 },
          { delay: 13, row: 4, kind: 'archer', count: 4, spacing: 1.6 }
        ]
      },
      {
        name: '第 3 波：曹仁八门金锁',
        bossAnnouncement: '大将【曹仁】领铁骑冲车压境！利用水雷感电与破甲斩将破之！',
        spawns: [
          { delay: 1.5, row: 0, kind: 'cavalry', count: 3, spacing: 1.9 },
          { delay: 3, row: 4, kind: 'cavalry', count: 3, spacing: 1.9 },
          { delay: 7, row: 2, kind: 'ram', count: 2, spacing: 4.5 },
          { delay: 10, row: 1, kind: 'archer', count: 4, spacing: 1.6 },
          { delay: 13, row: 2, kind: 'boss_caoren', count: 1, spacing: 1.0 },
          { delay: 17, row: 3, kind: 'infantry', count: 5, spacing: 1.3 }
        ]
      }
    ]
  },
  {
    id: 'chibi',
    index: 4,
    name: '第四关 · 赤壁总攻',
    subtitle: '长江天险：水雷增伤30%、周瑜火船顺水突进，合体大招焚毁曹军水师！',
    difficulty: '史诗',
    mapTheme: 'yangtze_river',
    startGrain: 300,
    startIron: 140,
    enemyFortressHp: 3400,
    availableHeroes: [
      'liubei',
      'guanyu',
      'zhangfei',
      'sunshangxiang',
      'zhugeliang',
      'zhouyu',
      'zhaoyun',
      'huangzhong',
      'diaochan',
      'caocao',
      'guojia',
      'lubu'
    ],
    terrainPreset: makeGrid([
      // West Bank Han/Wu Land Defense & Oil-Grass Shoreline (cols 0..5)
      [0, 1, 'highland'],
      [2, 1, 'highland'],
      [4, 1, 'highland'],
      [0, 4, 'grass_oil'],
      [1, 4, 'grass_oil'],
      [2, 4, 'grass_oil'],
      [3, 4, 'grass_oil'],
      [4, 4, 'grass_oil'],
      [0, 5, 'highland'],
      [1, 5, 'grass_oil'],
      [2, 5, 'grass_oil'],
      [3, 5, 'grass_oil'],
      [4, 5, 'highland'],
      // Continuous Navigable Yangtze Main Channel (Rows 1, 2, 3 cols 6..14 -> Cao Cao Battleship sails from east!)
      [1, 6, 'water'], [1, 7, 'water'], [1, 8, 'water'], [1, 9, 'water'], [1, 10, 'water'], [1, 11, 'water'], [1, 12, 'water'], [1, 13, 'water'], [1, 14, 'water'],
      [2, 6, 'water'], [2, 7, 'water'], [2, 8, 'water'], [2, 9, 'water'], [2, 10, 'water'], [2, 11, 'water'], [2, 12, 'water'], [2, 13, 'water'], [2, 14, 'water'],
      [3, 6, 'water'], [3, 7, 'water'], [3, 8, 'water'], [3, 9, 'water'], [3, 10, 'water'], [3, 11, 'water'], [3, 12, 'water'], [3, 13, 'water'], [3, 14, 'water'],
      // North/South Bank Flanks (Rows 0 & 4)
      [0, 8, 'highland'],
      [4, 8, 'highland'],
      [0, 11, 'grass_oil'],
      [4, 11, 'grass_oil']
    ]),
    waves: [
      {
        name: '第 1 波：连环水寨前哨',
        spawns: [
          { delay: 2, row: 0, kind: 'infantry', count: 4, spacing: 1.5 },
          { delay: 4, row: 2, kind: 'archer', count: 4, spacing: 1.6 },
          { delay: 8, row: 4, kind: 'cavalry', count: 3, spacing: 2.0 },
          { delay: 13, row: 1, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 15, row: 3, kind: 'infantry', count: 5, spacing: 1.3 }
        ]
      },
      {
        name: '第 2 波：青州锐士全线压上',
        spawns: [
          { delay: 1.5, row: 1, kind: 'cavalry', count: 4, spacing: 1.8 },
          { delay: 3, row: 3, kind: 'cavalry', count: 4, spacing: 1.8 },
          { delay: 7, row: 2, kind: 'ram', count: 2, spacing: 4.0 },
          { delay: 10, row: 0, kind: 'archer', count: 4, spacing: 1.5 },
          { delay: 12, row: 4, kind: 'archer', count: 4, spacing: 1.5 },
          { delay: 15, row: 2, kind: 'infantry', count: 6, spacing: 1.2 }
        ]
      },
      {
        name: '第 3 波：横槊赋诗·楼船大都督',
        bossAnnouncement: '最终统帅【楼船曹操】亲临赤壁！合体技全开，焚毁敌营！',
        spawns: [
          { delay: 1.5, row: 0, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 2.5, row: 4, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 5, row: 1, kind: 'cavalry', count: 4, spacing: 1.7 },
          { delay: 7, row: 3, kind: 'cavalry', count: 4, spacing: 1.7 },
          { delay: 11, row: 2, kind: 'boss_caocao_ship', count: 1, spacing: 1.0 },
          { delay: 14, row: 1, kind: 'archer', count: 4, spacing: 1.6 },
          { delay: 16, row: 3, kind: 'infantry', count: 6, spacing: 1.2 }
        ]
      }
    ]
  },
  {
    id: 'sandbox',
    index: 5,
    name: '演武场 · 群雄会战',
    subtitle: '全科技全名将畅玩：340粮160铁开局，山河齐备自由试验合体技！',
    difficulty: '自由演武',
    mapTheme: 'frontier_bastion',
    startGrain: 340,
    startIron: 160,
    enemyFortressHp: 3000,
    availableHeroes: [
      'liubei',
      'guanyu',
      'zhangfei',
      'sunshangxiang',
      'zhugeliang',
      'zhouyu',
      'zhaoyun',
      'huangzhong',
      'diaochan',
      'caocao',
      'guojia',
      'lubu'
    ],
    unlockAllTech: true,
    terrainPreset: makeGrid([
      [0, 1, 'highland'],
      [2, 1, 'highland'],
      [4, 1, 'highland'],
      [1, 3, 'water'],
      [2, 3, 'water'],
      [3, 3, 'water'],
      [1, 5, 'grass_oil'],
      [2, 5, 'grass_oil'],
      [3, 5, 'grass_oil'],
      [2, 6, 'grass_oil'],
      [0, 7, 'highland'],
      [4, 7, 'highland'],
      [2, 8, 'grass_oil'],
      [1, 9, 'grass_oil'],
      [2, 9, 'grass_oil'],
      [3, 9, 'grass_oil'],
      [1, 11, 'water'],
      [2, 11, 'water'],
      [3, 11, 'water'],
      [0, 13, 'highland'],
      [2, 13, 'highland'],
      [4, 13, 'highland']
    ]),
    waves: [
      {
        name: '第 1 波：群雄试阵',
        spawns: [
          { delay: 2, row: 1, kind: 'infantry', count: 4, spacing: 1.5 },
          { delay: 4, row: 3, kind: 'cavalry', count: 3, spacing: 2.0 },
          { delay: 9, row: 2, kind: 'archer', count: 4, spacing: 1.7 }
        ]
      },
      {
        name: '第 2 波：铁甲合围',
        spawns: [
          { delay: 1.5, row: 0, kind: 'cavalry', count: 3, spacing: 1.8 },
          { delay: 4, row: 2, kind: 'ram', count: 2, spacing: 4.0 },
          { delay: 8, row: 4, kind: 'archer', count: 4, spacing: 1.5 },
          { delay: 12, row: 1, kind: 'infantry', count: 5, spacing: 1.3 }
        ]
      },
      {
        name: '第 3 波：双雄并出',
        bossAnnouncement: '演武终局！【夏侯惇】与【曹仁】率大军同时压境！',
        spawns: [
          { delay: 2, row: 1, kind: 'boss_xiahoudun', count: 1, spacing: 1.0 },
          { delay: 5, row: 3, kind: 'boss_caoren', count: 1, spacing: 1.0 },
          { delay: 8, row: 2, kind: 'ram', count: 2, spacing: 3.5 },
          { delay: 12, row: 0, kind: 'cavalry', count: 4, spacing: 1.8 },
          { delay: 14, row: 4, kind: 'archer', count: 4, spacing: 1.5 }
        ]
      }
    ]
  },
  {
    id: 'endless',
    index: 6,
    name: '无尽烽火 · 极限守关',
    subtitle: '无限波次极限挑战！全12名将解锁，每波献策、每3波Boss压境，冲击最高波次纪录！',
    difficulty: '无尽极限',
    mapTheme: 'frontier_bastion',
    startGrain: 300,
    startIron: 140,
    enemyFortressHp: 4500,
    isEndless: true,
    availableHeroes: [
      'liubei',
      'guanyu',
      'zhangfei',
      'sunshangxiang',
      'zhugeliang',
      'zhouyu',
      'zhaoyun',
      'huangzhong',
      'diaochan',
      'caocao',
      'guojia',
      'lubu'
    ],
    terrainPreset: makeGrid([
      [0, 1, 'highland'],
      [2, 1, 'highland'],
      [4, 1, 'highland'],
      [1, 3, 'water'],
      [2, 3, 'water'],
      [3, 3, 'water'],
      [0, 5, 'grass_oil'],
      [1, 5, 'grass_oil'],
      [2, 5, 'grass_oil'],
      [3, 5, 'grass_oil'],
      [4, 5, 'grass_oil'],
      [2, 6, 'grass_oil'],
      [0, 7, 'highland'],
      [4, 7, 'highland'],
      [1, 9, 'water'],
      [2, 9, 'water'],
      [3, 9, 'water'],
      [1, 11, 'grass_oil'],
      [2, 11, 'grass_oil'],
      [3, 11, 'grass_oil'],
      [0, 12, 'highland'],
      [4, 12, 'highland']
    ]),
    waves: [
      {
        name: '无尽第 1 波：先遣斥候',
        spawns: [
          { delay: 1.8, row: 2, kind: 'infantry', count: 4, spacing: 1.6 },
          { delay: 5.5, row: 1, kind: 'archer', count: 3, spacing: 1.8 },
          { delay: 9.5, row: 3, kind: 'cavalry', count: 2, spacing: 2.2 }
        ]
      }
    ]
  }
];

export const ALL_HERO_IDS: CampaignDef['availableHeroes'] = [
  'liubei',
  'guanyu',
  'zhangfei',
  'sunshangxiang',
  'zhugeliang',
  'zhouyu',
  'zhaoyun',
  'huangzhong',
  'diaochan',
  'caocao',
  'guojia',
  'lubu'
];

export const DEVELOPMENT_TERRAIN: TerrainType[][] = makeGrid([
  [0, 3, 'highland'],
  [4, 3, 'highland'],
  [0, 6, 'mountain'],
  [4, 6, 'mountain'],
  [1, 7, 'water'],
  [2, 7, 'water'],
  [3, 7, 'water'],
  [0, 9, 'grass_oil'],
  [1, 9, 'grass_oil'],
  [2, 9, 'grass_oil'],
  [3, 9, 'grass_oil'],
  [4, 9, 'grass_oil'],
  [0, 11, 'mountain'],
  [4, 11, 'mountain'],
  [2, 12, 'grass_oil']
]);

export interface MapThemeDef {
  id: MapTheme;
  name: string;
  shortName: string;
  icon: string;
  desc: string;
  terrainPreset: TerrainType[][];
}

export const MAP_THEME_DEFS: Record<MapTheme, MapThemeDef> = {
  loess_pass: {
    id: 'loess_pass',
    name: '中原关隘 · 平原驰骋',
    shortName: '中原关隘',
    icon: '🐎',
    desc: '开阔黄土平原配少量高台，骑兵与冲锋名将移速+25%、冲锋伤害+20%！',
    terrainPreset: makeGrid([
      [1, 2, 'highland'],
      [3, 2, 'highland'],
      [2, 6, 'grass_oil'],
      [1, 7, 'grass_oil'],
      [3, 7, 'grass_oil'],
      [0, 8, 'highland'],
      [4, 8, 'highland'],
      [2, 11, 'grass_oil'],
      [1, 12, 'grass_oil'],
      [3, 12, 'grass_oil']
    ])
  },
  mountain_valley: {
    id: 'mountain_valley',
    name: '博望险谷 · 崇山火攻',
    shortName: '博望险谷',
    icon: '⛰',
    desc: '险峰卡口阻挡敌军绕行，远程名将/箭塔/抛石登峰+2格射程/+20%伤，密林火攻+35%伤！',
    terrainPreset: makeGrid([
      [1, 1, 'highland'],
      [3, 1, 'highland'],
      [0, 4, 'mountain'],
      [4, 4, 'mountain'],
      [1, 5, 'grass_oil'],
      [2, 5, 'grass_oil'],
      [3, 5, 'grass_oil'],
      [1, 8, 'mountain'],
      [3, 8, 'mountain'],
      [2, 8, 'grass_oil'],
      [1, 10, 'grass_oil'],
      [2, 10, 'grass_oil'],
      [3, 10, 'grass_oil'],
      [0, 12, 'mountain'],
      [4, 12, 'mountain']
    ])
  },
  yangtze_river: {
    id: 'yangtze_river',
    name: '赤壁江河 · 水师天险',
    shortName: '赤壁江河',
    icon: '🌊',
    desc: '贯通长江主航道：楼船与火船仅限水域航行，无水改陆战，楼船抵岸锚泊炮击并派兵登陆！',
    terrainPreset: makeGrid([
      [0, 1, 'highland'],
      [2, 1, 'highland'],
      [4, 1, 'highland'],
      [0, 4, 'grass_oil'],
      [1, 4, 'grass_oil'],
      [2, 4, 'grass_oil'],
      [3, 4, 'grass_oil'],
      [4, 4, 'grass_oil'],
      [0, 5, 'highland'],
      [1, 5, 'grass_oil'],
      [2, 5, 'grass_oil'],
      [3, 5, 'grass_oil'],
      [4, 5, 'highland'],
      [1, 6, 'water'], [1, 7, 'water'], [1, 8, 'water'], [1, 9, 'water'], [1, 10, 'water'], [1, 11, 'water'], [1, 12, 'water'], [1, 13, 'water'], [1, 14, 'water'],
      [2, 6, 'water'], [2, 7, 'water'], [2, 8, 'water'], [2, 9, 'water'], [2, 10, 'water'], [2, 11, 'water'], [2, 12, 'water'], [2, 13, 'water'], [2, 14, 'water'],
      [3, 6, 'water'], [3, 7, 'water'], [3, 8, 'water'], [3, 9, 'water'], [3, 10, 'water'], [3, 11, 'water'], [3, 12, 'water'], [3, 13, 'water'], [3, 14, 'water'],
      [0, 8, 'highland'],
      [4, 8, 'highland'],
      [0, 11, 'grass_oil'],
      [4, 11, 'grass_oil']
    ])
  },
  frontier_bastion: {
    id: 'frontier_bastion',
    name: '河山拓荒 · 依山傍水',
    shortName: '河山拓荒',
    icon: '🏯',
    desc: '崇山、江河、油草与沃土兼备的全能大战场，适合从0拓荒与综合兵种博弈！',
    terrainPreset: DEVELOPMENT_TERRAIN
  }
};

export const MAP_THEME_LIST: MapThemeDef[] = [
  MAP_THEME_DEFS.frontier_bastion,
  MAP_THEME_DEFS.loess_pass,
  MAP_THEME_DEFS.mountain_valley,
  MAP_THEME_DEFS.yangtze_river
];

export const TERRAIN_META: Record<
  TerrainType,
  { name: string; icon: string; badge: string; rules: string[] }
> = {
  plain: {
    name: '开阔平原',
    icon: '🐎',
    badge: '骑兵天国',
    rules: ['骑兵 / 突击赵云 / 突击吕布：移速 +25%、冲锋伤害 +20%', '所有建筑与名将均可自由部署']
  },
  mountain: {
    name: '崇山险峰',
    icon: '⛰',
    badge: '远程制高点 · 阻断敌行',
    rules: [
      '仅限远程名将 / 连弩箭塔 / 霹雳抛石车驻守（射程 +2.0格、伤害 +20%、免疫近战攻击）',
      '近战名将与常规地面建筑不可部署；敌军无法直线穿越，被迫绕道形成卡口！'
    ]
  },
  water: {
    name: '江水浅滩',
    icon: '🌊',
    badge: '克制骑兵 · 水雷增伤',
    rules: [
      '🌊 真实水域规则：楼船与东吴火船仅能在水域航行；无水陆地自动切换陆战统帅/烈焰火轮，楼船抵岸自动锚泊炮击并派兵登陆！',
      '骑兵 / 突击赵云 / 吕布涉水：移速 -65%、攻速 -45%、攻击 -40%（骑将不可直接部署于水中）',
      '重装冲车移速 -45%；水/雷系攻击伤害 +30%；火船顺水速度 +25%、撞岸立刻爆燃！'
    ]
  },
  grass_oil: {
    name: '密林油草',
    icon: '🔥',
    badge: '火攻暴燃',
    rules: ['火系攻击伤害 +35% 并引燃持续火海（风吹可向邻格扩散）', '骑兵穿越密林移速 -20%']
  },
  highland: {
    name: '石砌高台',
    icon: '▲',
    badge: '射程高地',
    rules: ['远程名将 / 箭塔 / 抛石车：射程 +1.8格、伤害 +20%', '近战守将占据高台获得 15% 减伤']
  }
};

export const TRIAL_CAMPAIGN: CampaignDef = {
  id: 'trial',
  index: 7,
  name: '神兵无双试炼 · 群雄 Boss 速通',
  subtitle: '全12名将满阶速战！连续迎战四大名将 Boss，神兵掉率翻倍、海量铜钱精铁！',
  difficulty: '神兵试炼',
  mapTheme: 'frontier_bastion',
  startGrain: 420,
  startIron: 220,
  enemyFortressHp: 3800,
  unlockAllTech: true,
  availableHeroes: ALL_HERO_IDS,
  terrainPreset: makeGrid([
    [0, 1, 'highland'],
    [2, 1, 'highland'],
    [4, 1, 'highland'],
    [1, 4, 'water'],
    [2, 4, 'water'],
    [3, 4, 'water'],
    [1, 6, 'grass_oil'],
    [2, 6, 'grass_oil'],
    [3, 6, 'grass_oil'],
    [0, 8, 'highland'],
    [4, 8, 'highland'],
    [1, 10, 'grass_oil'],
    [2, 10, 'grass_oil'],
    [3, 10, 'grass_oil'],
    [2, 12, 'water']
  ]),
  waves: [
    {
      name: '试炼第 1 阵：猛将先锋 · 华雄',
      bossAnnouncement: '神兵试炼开启！【华雄】率重骑精锐首阵来袭！',
      spawns: [
        { delay: 1.5, row: 1, kind: 'cavalry', count: 3, spacing: 1.8 },
        { delay: 3.0, row: 3, kind: 'archer', count: 4, spacing: 1.5 },
        { delay: 6.0, row: 2, kind: 'boss_huaxiong', count: 1, spacing: 1.0 },
        { delay: 9.0, row: 0, kind: 'infantry', count: 4, spacing: 1.3 },
        { delay: 10.5, row: 4, kind: 'cavalry', count: 3, spacing: 1.8 }
      ]
    },
    {
      name: '试炼第 2 阵：魏武双壁 · 夏侯惇 & 曹仁',
      bossAnnouncement: '双将压境！【夏侯惇】与【曹仁】携冲车齐出，引爆合体大招！',
      spawns: [
        { delay: 1.5, row: 1, kind: 'boss_xiahoudun', count: 1, spacing: 1.0 },
        { delay: 4.0, row: 3, kind: 'boss_caoren', count: 1, spacing: 1.0 },
        { delay: 6.5, row: 2, kind: 'ram', count: 2, spacing: 3.2 },
        { delay: 9.5, row: 0, kind: 'cavalry', count: 4, spacing: 1.6 },
        { delay: 11.0, row: 4, kind: 'archer', count: 4, spacing: 1.4 }
      ]
    },
    {
      name: '试炼终阵：赤壁霸主 · 楼船曹操',
      bossAnnouncement: '终极试炼！【楼船曹操】亲临督战，斩杀必赢高阶神兵宝藏！',
      spawns: [
        { delay: 1.5, row: 0, kind: 'ram', count: 1, spacing: 1.0 },
        { delay: 2.5, row: 4, kind: 'ram', count: 1, spacing: 1.0 },
        { delay: 5.0, row: 2, kind: 'boss_caocao_ship', count: 1, spacing: 1.0 },
        { delay: 8.0, row: 1, kind: 'boss_huaxiong', count: 1, spacing: 1.0 },
        { delay: 10.0, row: 3, kind: 'cavalry', count: 5, spacing: 1.5 },
        { delay: 13.0, row: 2, kind: 'archer', count: 5, spacing: 1.3 }
      ]
    }
  ]
};
