import { CampaignDef, CampaignId, MapTheme, TerrainType } from '../types';

export const MAIN_STORY_CAMPAIGN_IDS: readonly CampaignId[] = [
  'hulao',
  'bowang',
  'changban',
  'chibi'
] as const;

export const EXTENDED_STORY_CAMPAIGN_IDS: readonly CampaignId[] = [
  'guandu',
  'yiling'
] as const;

export const ALL_STORY_CAMPAIGN_IDS: readonly CampaignId[] = [
  'hulao',
  'bowang',
  'changban',
  'chibi',
  'guandu',
  'yiling'
] as const;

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
    subtitle: '初试锋芒：开阔平原驰骋冲锋，防范西凉铁骑侦测薄弱战线变阵包抄！',
    difficulty: '一星 · 初战',
    mapTheme: 'loess_pass',
    startGrain: 230,
    startIron: 95,
    enemyFortressHp: 1650,
    stageHpMult: 1.05,
    stageAtkMult: 1.04,
    stageSpeedMult: 1.0,
    enemyStrategy: 'flank_cavalry',
    strategyName: '🐎 西凉铁骑奔袭',
    strategyDesc: '敌军斥候每 13s 侦测我方防守最薄弱战线，前线骑兵自动切线包抄并获得冲锋加速！',
    counterTip: '对策：每路至少设拒马或名将守口，用张飞/关羽固守断骑兵冲锋。',
    victoryRule: 'slay_boss',
    bossGateFortressFloorRatio: 0.2,
    stageBossNameZh: '华雄',
    stageBossNameEn: 'Hua Xiong',
    victoryRuleLabelZh: '🛡 守到斩将：斩杀【华雄】并击退全部来敌',
    victoryRuleLabelEn: '🛡 Hold & Slay: Defeat Hua Xiong and repel all waves',
    threeStarHintZh: '★★★ 条件：我城≥80% 且 斩杀华雄',
    threeStarHintEn: '★★★ Rule: Citadel ≥80% HP & Slay Hua Xiong',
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
          { delay: 0.8, row: 2, kind: 'infantry', count: 3, spacing: 2.0 },
          { delay: 7.5, row: 1, kind: 'infantry', count: 3, spacing: 1.9 },
          { delay: 12.5, row: 3, kind: 'archer', count: 2, spacing: 2.3 }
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
    subtitle: '崇山险谷：曹军结盾掩护并齐射火箭烧毁拒马，速用风火连携破盾反烧！',
    difficulty: '二星 · 进阶',
    mapTheme: 'mountain_valley',
    startGrain: 245,
    startIron: 105,
    enemyFortressHp: 2450,
    stageHpMult: 1.32,
    stageAtkMult: 1.26,
    stageSpeedMult: 1.05,
    enemyStrategy: 'shield_volley',
    strategyName: '🛡 盾箭火雨压制',
    strategyDesc: '曹军每 14s 结成「铁壁盾阵」(减免35%物理伤) 并齐射火箭灼烧我方前排建筑！',
    counterTip: '对策：诸葛亮【风】+ 周瑜【火】引爆密林火海，元素伤害无视铁壁物理减伤！',
    victoryRule: 'slay_boss',
    bossGateFortressFloorRatio: 0.2,
    stageBossNameZh: '夏侯惇',
    stageBossNameEn: 'Xiahou Dun',
    victoryRuleLabelZh: '🛡 守到斩将：斩杀【夏侯惇】并守住阵线',
    victoryRuleLabelEn: '🛡 Hold & Slay: Defeat Xiahou Dun and hold the line',
    threeStarHintZh: '★★★ 条件：我城≥80% 且 斩杀夏侯惇',
    threeStarHintEn: '★★★ Rule: Citadel ≥80% HP & Slay Xiahou Dun',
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
          { delay: 0.8, row: 1, kind: 'infantry', count: 4, spacing: 1.7 },
          { delay: 5.0, row: 3, kind: 'infantry', count: 4, spacing: 1.7 },
          { delay: 9.5, row: 2, kind: 'archer', count: 3, spacing: 1.9 },
          { delay: 14.5, row: 0, kind: 'cavalry', count: 2, spacing: 2.6 }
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
        name: '第 3 波：山道铁甲强推',
        spawns: [
          { delay: 1.5, row: 1, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 2.5, row: 3, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 5.5, row: 2, kind: 'cavalry', count: 4, spacing: 1.8 },
          { delay: 8.5, row: 0, kind: 'archer', count: 4, spacing: 1.6 },
          { delay: 11, row: 4, kind: 'archer', count: 4, spacing: 1.6 },
          { delay: 14, row: 2, kind: 'infantry', count: 6, spacing: 1.2 }
        ]
      },
      {
        name: '第 4 波：独眼夏侯惇督阵',
        bossAnnouncement: '敌将【夏侯惇】结盾杀入博望坡！请用风火连携灼烧破盾斩将！',
        spawns: [
          { delay: 1.2, row: 0, kind: 'infantry', count: 5, spacing: 1.3 },
          { delay: 2.5, row: 4, kind: 'archer', count: 5, spacing: 1.5 },
          { delay: 7, row: 1, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 9, row: 3, kind: 'cavalry', count: 4, spacing: 1.9 },
          { delay: 12, row: 2, kind: 'boss_xiahoudun', count: 1, spacing: 1.0 },
          { delay: 16, row: 2, kind: 'infantry', count: 5, spacing: 1.3 },
          { delay: 19, row: 1, kind: 'archer', count: 4, spacing: 1.5 }
        ]
      }
    ]
  },
  {
    id: 'changban',
    index: 3,
    name: '第三关 · 长坂坡突围',
    subtitle: '江岸激战：曹仁【八门金锁】高额减伤并派双翼虎豹骑抄袭后排，极度考验破甲与机动调度！',
    difficulty: '三星 · 险峻',
    mapTheme: 'yangtze_river',
    startGrain: 265,
    startIron: 120,
    enemyFortressHp: 3200,
    stageHpMult: 1.6,
    stageAtkMult: 1.48,
    stageSpeedMult: 1.1,
    enemyStrategy: 'pincer_armor',
    strategyName: '⛓ 八门金锁·双翼钳击',
    strategyDesc: '每 15s 激活「八门金锁」(重装减伤45%)，同时在 1/5 路奇袭虎豹精骑直插我方后排！',
    counterTip: '对策：利用水雷感电与关羽/赵云破甲击碎金锁，高台远程与机动名将联防两翼！',
    victoryRule: 'slay_boss_or_siege',
    bossGateFortressFloorRatio: 0,
    stageBossNameZh: '曹仁',
    stageBossNameEn: 'Cao Ren',
    victoryRuleLabelZh: '⚔ 斩将或速推敌营（速推最高★★）',
    victoryRuleLabelEn: '⚔ Slay Boss or Rush Enemy Camp (Rush capped at ★★)',
    threeStarHintZh: '★★★ 条件：我城≥80% 且 斩杀曹仁（速推敌营最高★★）',
    threeStarHintEn: '★★★ Rule: Citadel ≥80% HP & Slay Cao Ren (Camp Rush max ★★)',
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
          { delay: 5.5, row: 2, kind: 'shield_guard', count: 2, spacing: 2.2 },
          { delay: 6, row: 0, kind: 'cavalry', count: 3, spacing: 2.0 },
          { delay: 9, row: 2, kind: 'infantry', count: 6, spacing: 1.3 },
          { delay: 13, row: 4, kind: 'archer', count: 4, spacing: 1.6 }
        ]
      },
      {
        name: '第 3 波：虎豹双翼合围',
        spawns: [
          { delay: 1.2, row: 0, kind: 'cavalry', count: 4, spacing: 1.6 },
          { delay: 2.2, row: 4, kind: 'cavalry', count: 4, spacing: 1.6 },
          { delay: 4.5, row: 2, kind: 'banner_bearer', count: 1, spacing: 1.0 },
          { delay: 5.5, row: 2, kind: 'ram', count: 2, spacing: 3.6 },
          { delay: 7.5, row: 1, kind: 'shield_guard', count: 2, spacing: 2.0 },
          { delay: 8.5, row: 1, kind: 'archer', count: 5, spacing: 1.4 },
          { delay: 11.5, row: 3, kind: 'infantry', count: 6, spacing: 1.2 }
        ]
      },
      {
        name: '第 4 波：曹仁八门金锁总攻',
        bossAnnouncement: '大将【曹仁】携重盾战旗与铁骑总攻长坂坡！水雷破甲合体斩将！',
        spawns: [
          { delay: 1.2, row: 0, kind: 'cavalry', count: 4, spacing: 1.6 },
          { delay: 2.4, row: 4, kind: 'cavalry', count: 4, spacing: 1.6 },
          { delay: 5.0, row: 2, kind: 'shield_guard', count: 2, spacing: 2.0 },
          { delay: 6, row: 1, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 7.5, row: 3, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 9.0, row: 2, kind: 'banner_bearer', count: 1, spacing: 1.0 },
          { delay: 10, row: 2, kind: 'boss_caoren', count: 1, spacing: 1.0 },
          { delay: 13.5, row: 1, kind: 'archer', count: 5, spacing: 1.4 },
          { delay: 16, row: 3, kind: 'infantry', count: 6, spacing: 1.1 }
        ]
      }
    ]
  },
  {
    id: 'chibi',
    index: 4,
    name: '第四关 · 赤壁总攻',
    subtitle: '终极史诗决战：曹军连环水师铁索护航+舰炮轰击我方防线，唯有合体火攻水雷方能破敌！',
    difficulty: '四星 · 史诗',
    mapTheme: 'yangtze_river',
    startGrain: 295,
    startIron: 135,
    enemyFortressHp: 4400,
    stageHpMult: 1.92,
    stageAtkMult: 1.72,
    stageSpeedMult: 1.14,
    enemyStrategy: 'naval_barrage',
    strategyName: '⚓ 连环水师·舰炮齐射',
    strategyDesc: '每 14s 启动「铁索连舟」(水域免控护盾) 并齐射 3 发舰炮轰击我方建筑与前排！',
    counterTip: '对策：周瑜+诸葛亮【赤壁火船】与水雷感电对连环水师造成 +50% 破链爆发！',
    victoryRule: 'slay_boss_or_siege',
    bossGateFortressFloorRatio: 0,
    stageBossNameZh: '曹操',
    stageBossNameEn: 'Cao Cao',
    victoryRuleLabelZh: '⚔ 斩将或速推敌营（速推最高★★）',
    victoryRuleLabelEn: '⚔ Slay Boss or Rush Enemy Camp (Rush capped at ★★)',
    threeStarHintZh: '★★★ 条件：我城≥80% 且 击破曹操（速推敌营最高★★）',
    threeStarHintEn: '★★★ Rule: Citadel ≥80% HP & Defeat Cao Cao (Camp Rush max ★★)',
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
        name: '第 3 波：南岸先登与夏侯副将',
        bossAnnouncement: '曹军先登副将【夏侯惇】率水陆并进强攻赤壁！',
        spawns: [
          { delay: 1.2, row: 0, kind: 'cavalry', count: 4, spacing: 1.6 },
          { delay: 2.5, row: 4, kind: 'cavalry', count: 4, spacing: 1.6 },
          { delay: 5.0, row: 0, kind: 'fire_sapper', count: 2, spacing: 2.6 },
          { delay: 6, row: 2, kind: 'ram', count: 2, spacing: 3.4 },
          { delay: 8.0, row: 1, kind: 'shield_guard', count: 2, spacing: 2.0 },
          { delay: 9.5, row: 1, kind: 'boss_xiahoudun', count: 1, spacing: 1.0 },
          { delay: 12.5, row: 3, kind: 'archer', count: 5, spacing: 1.4 }
        ]
      },
      {
        name: '第 4 波：铁索连舟重装压境',
        spawns: [
          { delay: 1.0, row: 0, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 2.0, row: 4, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 3.5, row: 2, kind: 'banner_bearer', count: 1, spacing: 1.0 },
          { delay: 4.5, row: 1, kind: 'cavalry', count: 5, spacing: 1.5 },
          { delay: 6.5, row: 3, kind: 'cavalry', count: 5, spacing: 1.5 },
          { delay: 8.0, row: 4, kind: 'fire_sapper', count: 2, spacing: 2.4 },
          { delay: 9.5, row: 2, kind: 'archer', count: 6, spacing: 1.3 },
          { delay: 13, row: 2, kind: 'infantry', count: 7, spacing: 1.0 }
        ]
      },
      {
        name: '第 5 波：横槊赋诗·楼船大都督总决战',
        bossAnnouncement: '终极统帅【楼船曹操】携曹仁护卫亲临赤壁！合体火攻全开，焚毁敌营！',
        spawns: [
          { delay: 1.2, row: 0, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 2.2, row: 4, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 4.0, row: 0, kind: 'shield_guard', count: 2, spacing: 2.0 },
          { delay: 4.5, row: 1, kind: 'cavalry', count: 5, spacing: 1.5 },
          { delay: 6.5, row: 3, kind: 'cavalry', count: 5, spacing: 1.5 },
          { delay: 8.5, row: 4, kind: 'banner_bearer', count: 1, spacing: 1.0 },
          { delay: 9.5, row: 2, kind: 'boss_caocao_ship', count: 1, spacing: 1.0 },
          { delay: 13.5, row: 0, kind: 'boss_caoren', count: 1, spacing: 1.0 },
          { delay: 16, row: 1, kind: 'archer', count: 5, spacing: 1.4 },
          { delay: 18, row: 3, kind: 'infantry', count: 7, spacing: 1.1 }
        ]
      }
    ]
  },
  {
    id: 'guandu',
    index: 5,
    name: '第五关 · 官渡粮道',
    subtitle: '官渡奇袭：黄土官道战旗蔽日、重盾反箭推进，且防潜行火工兵爆破粮道拒马！',
    difficulty: '五星 · 官渡',
    mapTheme: 'loess_pass',
    startGrain: 315,
    startIron: 150,
    enemyFortressHp: 5000,
    stageHpMult: 2.06,
    stageAtkMult: 1.8,
    stageSpeedMult: 1.15,
    enemyStrategy: 'pincer_armor',
    strategyName: '🚩 官渡战旗·盾火齐进',
    strategyDesc: '战旗号令兵鼓舞邻近敌军提速增攻，重盾反箭兵格挡正前箭雨，火工兵潜行爆破前排拒马！',
    counterTip: '对策：水系或眩晕可拆除火工兵火桶赢 +25 粮，元素/破甲/近战克制重盾兵，优先集火斩旗！',
    victoryRule: 'slay_boss_or_siege',
    bossGateFortressFloorRatio: 0,
    stageBossNameZh: '曹仁 / 夏侯惇',
    stageBossNameEn: 'Cao Ren & Xiahou Dun',
    victoryRuleLabelZh: '⚔ 斩将或速推敌营（速推最高★★）',
    victoryRuleLabelEn: '⚔ Slay Boss or Rush Enemy Camp (Rush capped at ★★)',
    threeStarHintZh: '★★★ 条件：我城≥80% 且 斩杀官渡主将（速推敌营最高★★）',
    threeStarHintEn: '★★★ Rule: Citadel ≥80% HP & Slay Guandu Boss (Camp Rush max ★★)',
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
      [1, 1, 'highland'],
      [3, 1, 'highland'],
      [0, 5, 'highland'],
      [4, 5, 'highland'],
      [1, 5, 'grass_oil'],
      [2, 5, 'grass_oil'],
      [3, 5, 'grass_oil'],
      [2, 6, 'grass_oil'],
      [1, 8, 'highland'],
      [3, 8, 'highland'],
      [1, 10, 'grass_oil'],
      [2, 10, 'grass_oil'],
      [3, 10, 'grass_oil'],
      [0, 11, 'highland'],
      [4, 11, 'highland'],
      [2, 12, 'grass_oil']
    ]),
    waves: [
      {
        name: '第 1 波：乌巢前锋护粮队',
        spawns: [
          { delay: 1.4, row: 2, kind: 'shield_guard', count: 2, spacing: 2.2 },
          { delay: 3.5, row: 1, kind: 'infantry', count: 5, spacing: 1.4 },
          { delay: 6.5, row: 2, kind: 'banner_bearer', count: 1, spacing: 1.0 },
          { delay: 9.0, row: 3, kind: 'archer', count: 4, spacing: 1.6 },
          { delay: 12.5, row: 0, kind: 'cavalry', count: 3, spacing: 2.0 }
        ]
      },
      {
        name: '第 2 波：潜行火工破垒袭',
        spawns: [
          { delay: 1.5, row: 1, kind: 'fire_sapper', count: 2, spacing: 2.8 },
          { delay: 3.5, row: 3, kind: 'fire_sapper', count: 2, spacing: 2.8 },
          { delay: 6.0, row: 2, kind: 'shield_guard', count: 3, spacing: 1.9 },
          { delay: 8.5, row: 2, kind: 'banner_bearer', count: 1, spacing: 1.0 },
          { delay: 10.5, row: 0, kind: 'cavalry', count: 4, spacing: 1.7 },
          { delay: 13.5, row: 4, kind: 'archer', count: 5, spacing: 1.5 }
        ]
      },
      {
        name: '第 3 波：铁壁双翼合围阵',
        bossAnnouncement: '曹军先登【夏侯惇】率重盾战旗与冲车强攻官渡粮道！',
        spawns: [
          { delay: 1.2, row: 1, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 2.4, row: 3, kind: 'ram', count: 1, spacing: 1.0 },
          { delay: 4.2, row: 2, kind: 'shield_guard', count: 3, spacing: 1.8 },
          { delay: 5.5, row: 1, kind: 'banner_bearer', count: 1, spacing: 1.0 },
          { delay: 7.0, row: 0, kind: 'fire_sapper', count: 2, spacing: 2.4 },
          { delay: 8.8, row: 2, kind: 'boss_xiahoudun', count: 1, spacing: 1.0 },
          { delay: 11.5, row: 4, kind: 'cavalry', count: 4, spacing: 1.6 },
          { delay: 14.0, row: 3, kind: 'archer', count: 5, spacing: 1.4 }
        ]
      },
      {
        name: '第 4 波：官渡大决战·曹仁督粮',
        bossAnnouncement: '终极镇将【曹仁】携双战旗、重盾精锐与火工死士压境官渡！',
        spawns: [
          { delay: 1.0, row: 0, kind: 'cavalry', count: 4, spacing: 1.5 },
          { delay: 2.0, row: 4, kind: 'cavalry', count: 4, spacing: 1.5 },
          { delay: 3.8, row: 1, kind: 'shield_guard', count: 3, spacing: 1.7 },
          { delay: 4.8, row: 3, kind: 'shield_guard', count: 3, spacing: 1.7 },
          { delay: 6.2, row: 2, kind: 'banner_bearer', count: 2, spacing: 4.2 },
          { delay: 7.5, row: 1, kind: 'fire_sapper', count: 3, spacing: 2.2 },
          { delay: 9.5, row: 2, kind: 'boss_caoren', count: 1, spacing: 1.0 },
          { delay: 12.5, row: 3, kind: 'ram', count: 2, spacing: 3.2 },
          { delay: 15.0, row: 2, kind: 'archer', count: 6, spacing: 1.2 }
        ]
      }
    ]
  },
  {
    id: 'yiling',
    index: 6,
    name: '第六关 · 夷陵连营',
    subtitle: '火烧连营七百里：崇山险谷密林油草纵横，战旗重盾与火工兵猛扑连营，迎战魏武霸主！',
    difficulty: '六星 · 炼狱',
    mapTheme: 'mountain_valley',
    startGrain: 335,
    startIron: 165,
    enemyFortressHp: 5600,
    stageHpMult: 2.22,
    stageAtkMult: 1.92,
    stageSpeedMult: 1.17,
    enemyStrategy: 'shield_volley',
    strategyName: '🔥 夷陵火袭·山谷铁壁',
    strategyDesc: '敌军借山谷隘口结盾推进并遣火工兵引燃密林油草，战旗督战掩护终极霸主亲征压境！',
    counterTip: '对策：高台与险峰架设远程箭塔抛石，以水雷截灭潜行火工兵，破招打断主将绝技！',
    victoryRule: 'slay_boss_or_siege',
    bossGateFortressFloorRatio: 0,
    stageBossNameZh: '魏武曹操',
    stageBossNameEn: 'Warlord Cao Cao',
    victoryRuleLabelZh: '⚔ 斩将或速推敌营（速推最高★★）',
    victoryRuleLabelEn: '⚔ Slay Boss or Rush Enemy Camp (Rush capped at ★★)',
    threeStarHintZh: '★★★ 条件：我城≥80% 且 击破魏武曹操（速推敌营最高★★）',
    threeStarHintEn: '★★★ Rule: Citadel ≥80% HP & Defeat Warlord Cao Cao (Camp Rush max ★★)',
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
      [1, 1, 'highland'],
      [2, 1, 'highland'],
      [3, 1, 'highland'],
      [0, 4, 'mountain'],
      [4, 4, 'mountain'],
      [1, 5, 'grass_oil'],
      [2, 5, 'grass_oil'],
      [3, 5, 'grass_oil'],
      [1, 6, 'grass_oil'],
      [2, 6, 'grass_oil'],
      [3, 6, 'grass_oil'],
      [0, 7, 'highland'],
      [4, 7, 'highland'],
      [1, 8, 'mountain'],
      [3, 8, 'mountain'],
      [2, 8, 'water'],
      [2, 9, 'water'],
      [1, 10, 'grass_oil'],
      [2, 10, 'grass_oil'],
      [3, 10, 'grass_oil'],
      [0, 11, 'mountain'],
      [4, 11, 'mountain'],
      [1, 12, 'grass_oil'],
      [2, 12, 'grass_oil'],
      [3, 12, 'grass_oil']
    ]),
    waves: [
      {
        name: '第 1 波：连营哨探火袭',
        spawns: [
          { delay: 1.4, row: 1, kind: 'fire_sapper', count: 2, spacing: 2.5 },
          { delay: 3.0, row: 2, kind: 'shield_guard', count: 2, spacing: 2.0 },
          { delay: 5.5, row: 3, kind: 'infantry', count: 5, spacing: 1.3 },
          { delay: 8.0, row: 2, kind: 'banner_bearer', count: 1, spacing: 1.0 },
          { delay: 10.5, row: 0, kind: 'archer', count: 4, spacing: 1.5 },
          { delay: 13.0, row: 4, kind: 'cavalry', count: 3, spacing: 1.9 }
        ]
      },
      {
        name: '第 2 波：山谷重盾强突',
        spawns: [
          { delay: 1.2, row: 2, kind: 'ram', count: 2, spacing: 3.6 },
          { delay: 2.8, row: 1, kind: 'shield_guard', count: 3, spacing: 1.8 },
          { delay: 4.2, row: 3, kind: 'shield_guard', count: 3, spacing: 1.8 },
          { delay: 6.5, row: 2, kind: 'banner_bearer', count: 1, spacing: 1.0 },
          { delay: 8.5, row: 1, kind: 'fire_sapper', count: 3, spacing: 2.2 },
          { delay: 11.5, row: 3, kind: 'archer', count: 5, spacing: 1.4 }
        ]
      },
      {
        name: '第 3 波：双雄合围火烧连营',
        bossAnnouncement: '【夏侯惇】携重装火工与战旗营杀入夷陵山谷！',
        spawns: [
          { delay: 1.2, row: 0, kind: 'cavalry', count: 4, spacing: 1.5 },
          { delay: 2.2, row: 4, kind: 'cavalry', count: 4, spacing: 1.5 },
          { delay: 4.0, row: 2, kind: 'fire_sapper', count: 3, spacing: 2.1 },
          { delay: 5.5, row: 1, kind: 'banner_bearer', count: 1, spacing: 1.0 },
          { delay: 7.0, row: 3, kind: 'shield_guard', count: 3, spacing: 1.7 },
          { delay: 8.8, row: 2, kind: 'boss_xiahoudun', count: 1, spacing: 1.0 },
          { delay: 12.0, row: 1, kind: 'ram', count: 2, spacing: 3.0 },
          { delay: 14.5, row: 3, kind: 'archer', count: 6, spacing: 1.3 }
        ]
      },
      {
        name: '第 4 波：七百里连营·魏武亲征终决战',
        bossAnnouncement: '终极霸主【魏武曹操】亲率曹仁、双战旗与潜行火工总攻夷陵！',
        spawns: [
          { delay: 1.0, row: 1, kind: 'shield_guard', count: 3, spacing: 1.6 },
          { delay: 2.0, row: 3, kind: 'shield_guard', count: 3, spacing: 1.6 },
          { delay: 3.8, row: 2, kind: 'banner_bearer', count: 2, spacing: 4.5 },
          { delay: 5.0, row: 0, kind: 'fire_sapper', count: 3, spacing: 2.1 },
          { delay: 6.2, row: 4, kind: 'fire_sapper', count: 3, spacing: 2.1 },
          { delay: 8.5, row: 2, kind: 'boss_caocao_ship', count: 1, spacing: 1.0 },
          { delay: 12.0, row: 1, kind: 'boss_caoren', count: 1, spacing: 1.0 },
          { delay: 14.5, row: 3, kind: 'ram', count: 2, spacing: 3.2 },
          { delay: 17.0, row: 2, kind: 'cavalry', count: 5, spacing: 1.4 }
        ]
      }
    ]
  },
  {
    id: 'sandbox',
    index: 7,
    name: '演武场 · 群雄会战',
    subtitle: '智将演武：敌军会实时洞察我方兵种比例并动态反制，自由检验最强阵容！',
    difficulty: '演武 · 智斗',
    mapTheme: 'frontier_bastion',
    startGrain: 340,
    startIron: 160,
    enemyFortressHp: 3600,
    stageHpMult: 1.38,
    stageAtkMult: 1.32,
    stageSpeedMult: 1.06,
    enemyStrategy: 'adaptive_counter',
    strategyName: '🧠 智将动态反制',
    strategyDesc: '敌军每 15s 分析我方阵型：远程多则出重盾冲车，近战多则齐射连弩与绕后轻骑！',
    counterTip: '对策：均衡搭配前排盾将、远程输出与元素反应，勿单一兵种堆砌。',
    victoryRule: 'sandbox',
    bossGateFortressFloorRatio: 0,
    stageBossNameZh: '夏侯惇 / 曹仁',
    stageBossNameEn: 'Xiahou Dun & Cao Ren',
    victoryRuleLabelZh: '🧠 演武试阵：自由配将并击溃双雄压阵',
    victoryRuleLabelEn: '🧠 Skirmish Drill: Test builds and defeat the twin bosses',
    threeStarHintZh: '★★★ 条件：我城≥80% 且 击破演武双雄',
    threeStarHintEn: '★★★ Rule: Citadel ≥80% HP & Defeat Twin Bosses',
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
    index: 8,
    name: '无尽烽火 · 极限守关',
    subtitle: '无限波次阶梯狂飙！每3波切换敌军兵法并降临强化Boss，挑战人类极限！',
    difficulty: '无尽 · 修罗',
    mapTheme: 'frontier_bastion',
    startGrain: 300,
    startIron: 140,
    enemyFortressHp: 5600,
    stageHpMult: 1.28,
    stageAtkMult: 1.24,
    stageSpeedMult: 1.08,
    enemyStrategy: 'adaptive_counter',
    strategyName: '🔥 兵法轮转·越战越勇',
    strategyDesc: '每 3 波轮换西凉奔袭→盾箭火雨→八门金锁→连环舰炮→智将反制，且敌军呈指数成长！',
    counterTip: '对策：尽早升4阶建筑叠加光环，灵活利用合体技与军医保持全员满状态。',
    victoryRule: 'endless',
    bossGateFortressFloorRatio: 0,
    victoryRuleLabelZh: '🔥 无尽守关：坚守最高波次刷新个人纪录',
    victoryRuleLabelEn: '🔥 Endless Survival: Push your highest wave record',
    threeStarHintZh: '每 3 波轮换兵法并降临强化 Boss，突破最高波次！',
    threeStarHintEn: 'Tactics rotate every 3 waves with empowered Bosses!',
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

export const DEV_DUAL_BASE_COLS = 26;

/**
 * Generates a symmetrical 5 x 26 Three Kingdoms Dual-Base Theater of War terrain grid
 * for Development Conquest Mode:
 * - Cols 0..8: Player Home Base (buildable plains + highland anchors)
 * - Cols 9..16: Contested Strategic Midfield (biome rivers / mountains / oil-grass + outposts)
 * - Cols 17..25: Rival (AI or P2P) Home Base (symmetrical buildable base under Fog of War!)
 */
export function buildDevelopmentTerrain26(theme: MapTheme): TerrainType[][] {
  const cols = DEV_DUAL_BASE_COLS;
  const grid: TerrainType[][] = Array.from({ length: 5 }, () =>
    Array.from({ length: cols }, () => 'plain' as TerrainType)
  );
  const set = (r: number, c: number, t: TerrainType) => {
    if (grid[r] && grid[r][c] !== undefined) grid[r][c] = t;
  };
  const setSym = (r: number, c: number, t: TerrainType) => {
    set(r, c, t);
    set(r, cols - 1 - c, t);
  };

  if (theme === 'yangtze_river') {
    // West & East shore defense highlands + oil grass
    setSym(0, 2, 'highland');
    setSym(4, 2, 'highland');
    setSym(1, 6, 'grass_oil');
    setSym(2, 6, 'grass_oil');
    setSym(3, 6, 'grass_oil');
    setSym(0, 7, 'highland');
    setSym(4, 7, 'highland');
    // Broad navigable Yangtze midfield channel (Rows 1..3, Cols 9..16)
    for (let c = 9; c <= 16; c++) {
      set(1, c, 'water');
      set(2, c, 'water');
      set(3, c, 'water');
    }
    set(0, 11, 'grass_oil');
    set(0, 14, 'grass_oil');
    set(4, 11, 'grass_oil');
    set(4, 14, 'grass_oil');
    set(0, 12, 'highland');
    set(4, 13, 'highland');
  } else if (theme === 'mountain_valley') {
    setSym(1, 2, 'highland');
    setSym(3, 2, 'highland');
    setSym(0, 6, 'mountain');
    setSym(4, 6, 'mountain');
    setSym(1, 8, 'grass_oil');
    setSym(2, 8, 'grass_oil');
    setSym(3, 8, 'grass_oil');
    // Midfield mountain canyon chokepoints & oil grass ambush zone
    set(1, 10, 'mountain');
    set(3, 10, 'mountain');
    set(1, 15, 'mountain');
    set(3, 15, 'mountain');
    for (let c = 11; c <= 14; c++) {
      set(1, c, 'grass_oil');
      set(2, c, 'grass_oil');
      set(3, c, 'grass_oil');
    }
    set(0, 12, 'highland');
    set(4, 13, 'highland');
  } else if (theme === 'loess_pass') {
    // Open cavalry highway with flank highlands & central oil patches
    setSym(1, 2, 'highland');
    setSym(3, 2, 'highland');
    setSym(0, 7, 'highland');
    setSym(4, 7, 'highland');
    set(2, 11, 'grass_oil');
    set(1, 12, 'grass_oil');
    set(2, 12, 'grass_oil');
    set(3, 12, 'grass_oil');
    set(2, 13, 'grass_oil');
    set(1, 13, 'grass_oil');
    set(3, 13, 'grass_oil');
    set(2, 14, 'grass_oil');
    set(0, 12, 'highland');
    set(4, 13, 'highland');
  } else {
    // frontier_bastion: balanced mountains, central river ford, oil grass & highlands
    setSym(0, 3, 'highland');
    setSym(4, 3, 'highland');
    setSym(0, 7, 'mountain');
    setSym(4, 7, 'mountain');
    set(1, 11, 'water');
    set(2, 11, 'water');
    set(3, 11, 'water');
    set(1, 14, 'water');
    set(2, 14, 'water');
    set(3, 14, 'water');
    set(0, 12, 'grass_oil');
    set(2, 12, 'grass_oil');
    set(4, 12, 'grass_oil');
    set(0, 13, 'grass_oil');
    set(2, 13, 'grass_oil');
    set(4, 13, 'grass_oil');
  }

  return grid;
}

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
  index: 9,
  name: '神兵无双试炼 · 群雄 Boss 速通',
  subtitle: '全12名将满阶速战！连续迎战四大强化名将 Boss，神兵掉率翻倍、海量铜钱精铁！',
  difficulty: '试炼 · 高危',
  mapTheme: 'frontier_bastion',
  startGrain: 420,
  startIron: 220,
  enemyFortressHp: 4600,
  stageHpMult: 1.55,
  stageAtkMult: 1.45,
  stageSpeedMult: 1.1,
  enemyStrategy: 'siege_breach',
  strategyName: '⚔ 群雄破阵连击',
  strategyDesc: '四大名将 Boss 轮番开启狂暴破阵与重甲护盾，需高频集火与连携爆发速通！',
  counterTip: '对策：点击敌方 Boss 锁定全军集火，攒满合体技一波斩杀！',
  victoryRule: 'slay_boss',
  bossGateFortressFloorRatio: 0.2,
  stageBossNameZh: '楼船曹操',
  stageBossNameEn: 'Battleship Cao Cao',
  victoryRuleLabelZh: '🔥 四连斩将：全军满阶速斩四大名将 Boss',
  victoryRuleLabelEn: '🔥 Boss Gauntlet: Slay all 4 empowered Warlord Bosses',
  threeStarHintZh: '速通四大 Boss 刷新最快通关时间，神兵掉率翻倍！',
  threeStarHintEn: 'Speedrun all 4 Bosses for fastest clear time & 2x relic drop!',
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
