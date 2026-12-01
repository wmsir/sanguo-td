import { BuildingDef, BuildingId } from '../types';

export const BUILDING_DEFS: Record<BuildingId, BuildingDef> = {
  granary: {
    id: 'granary',
    name: '屯田粮仓',
    tier: 1,
    grainCost: 50,
    ironCost: 0,
    maxHp: [280, 420, 600],
    upgradeGrain: [60, 100],
    upgradeIron: [15, 35],
    roleTag: '产粮',
    desc: '红警矿场式经济核心：每7秒产出粮草包（点击拾取+20%收益），升级大幅增产。',
    color: '#c89b3c'
  },
  foundry: {
    id: 'foundry',
    name: '铁匠工坊',
    tier: 1,
    grainCost: 70,
    ironCost: 0,
    maxHp: [320, 480, 680],
    upgradeGrain: [75, 115],
    upgradeIron: [20, 45],
    roleTag: '产铁/光环',
    desc: '每8秒冶炼铁矿。升至2级后可强化相邻友方塔与武将攻击力+15%！',
    color: '#5c768d'
  },
  barricade: {
    id: 'barricade',
    name: '拒马鹿砦',
    tier: 1,
    grainCost: 45,
    ironCost: 10,
    maxHp: [680, 1120, 1720],
    upgradeGrain: [55, 90],
    upgradeIron: [20, 40],
    roleTag: '重盾反伤',
    desc: '高耐久前排路障，可阻挡3名敌军并反弹18%近战伤害，适合保护后排脆皮。',
    color: '#8b5e34'
  },
  arrow_tower: {
    id: 'arrow_tower',
    name: '连弩箭塔',
    tier: 1,
    grainCost: 80,
    ironCost: 25,
    maxHp: [340, 500, 720],
    upgradeGrain: [80, 125],
    upgradeIron: [35, 65],
    roleTag: '速射',
    desc: '高频远程火力（射程4.2格）。2级双矢齐发，3级射出穿透火箭（每3箭附带【火】）！',
    color: '#a34832'
  },
  barracks: {
    id: 'barracks',
    name: '行军兵营',
    tier: 1,
    grainCost: 100,
    ironCost: 35,
    maxHp: [400, 580, 820],
    upgradeGrain: [95, 145],
    upgradeIron: [45, 80],
    roleTag: '出兵反推',
    desc: '红警经典兵营！自动训练士卒向右反推并拆毁敌营：1级步兵→2级精锐→3级重装铁骑！',
    color: '#3c6e47'
  },
  trebuchet: {
    id: 'trebuchet',
    name: '霹雳抛石车',
    tier: 2,
    grainCost: 135,
    ironCost: 55,
    maxHp: [360, 520, 740],
    upgradeGrain: [110, 165],
    upgradeIron: [55, 95],
    roleTag: 'T2攻城重炮',
    desc: '需主营T2解锁。超远射程范围砸伤，对冲车与敌方大营造成160%毁灭性攻城伤害！',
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
