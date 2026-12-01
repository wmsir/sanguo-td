import { CampaignDef, TerrainType } from '../types';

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
    subtitle: '初试锋芒：桃园三英守关，建粮仓与兵营反推敌营',
    difficulty: '入门',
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
    subtitle: '风助火势：诸葛亮【风】配周瑜【火】，引燃荒草火油阵！',
    difficulty: '标准',
    startGrain: 250,
    startIron: 110,
    enemyFortressHp: 2000,
    availableHeroes: ['liubei', 'guanyu', 'zhangfei', 'sunshangxiang', 'zhugeliang', 'zhouyu', 'huangzhong'],
    terrainPreset: makeGrid([
      [1, 1, 'highland'],
      [3, 1, 'highland'],
      [1, 4, 'grass_oil'],
      [1, 5, 'grass_oil'],
      [2, 4, 'grass_oil'],
      [2, 5, 'grass_oil'],
      [2, 6, 'grass_oil'],
      [3, 4, 'grass_oil'],
      [3, 5, 'grass_oil'],
      [0, 7, 'highland'],
      [4, 7, 'highland'],
      [1, 9, 'grass_oil'],
      [1, 10, 'grass_oil'],
      [2, 9, 'grass_oil'],
      [2, 10, 'grass_oil'],
      [2, 11, 'grass_oil'],
      [3, 9, 'grass_oil'],
      [3, 10, 'grass_oil'],
      [2, 12, 'grass_oil'],
      [0, 12, 'highland'],
      [4, 12, 'highland']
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
    subtitle: '银龙七进：浅滩减速挂【水】，赵云突击斩破曹仁铁阵！',
    difficulty: '挑战',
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
    subtitle: '全员集结：江水连环船阵，五大合体技决战曹军水师！',
    difficulty: '史诗',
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
      [1, 6, 'grass_oil'],
      [2, 6, 'grass_oil'],
      [3, 6, 'grass_oil'],
      [0, 8, 'highland'],
      [2, 8, 'highland'],
      [4, 8, 'highland'],
      [0, 10, 'water'],
      [1, 10, 'water'],
      [2, 10, 'water'],
      [3, 10, 'water'],
      [4, 10, 'water'],
      [1, 12, 'grass_oil'],
      [2, 12, 'grass_oil'],
      [3, 12, 'grass_oil'],
      [2, 13, 'grass_oil']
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
    subtitle: '全科技全名将畅玩：320粮150铁开局，自由试验五大合体技！',
    difficulty: '自由演武',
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
