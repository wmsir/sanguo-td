import { ComboDef, ComboId } from '../types';

export const COMBO_DEFS: ComboDef[] = [
  {
    id: 'taoyuan',
    name: '桃园结义',
    ultName: '桃园破千军',
    heroes: ['liubei', 'guanyu', 'zhangfei'],
    minCountForMinor: 2,
    minorDesc: '2人同场：三人生命上限+15%',
    passiveDesc: '3人齐聚：三兄弟分摊30%伤害，最大生命+25%',
    ultDesc: '3秒无敌护盾！张飞全屏震慑眩晕，关羽3路青龙横扫，刘备全军回血并召出3名精锐！',
    color: '#e8b931'
  },
  {
    id: 'chibi',
    name: '火烧赤壁',
    ultName: '东风焚赤壁',
    heroes: ['zhugeliang', 'zhouyu'],
    minCountForMinor: 2,
    minorDesc: '风+火【烈焰燎原】伤害+50%',
    passiveDesc: '诸葛亮+周瑜同场：风火反应伤害+50%，火油地块持续时间翻倍',
    ultDesc: '东风狂吹震退敌军并全体挂【风】，三艘烈焰战船贯穿战线，引爆全屏火海并轰击敌营！',
    color: '#ff6a2b'
  },
  {
    id: 'shuiyan',
    name: '水淹七军',
    ultName: '威震华夏·水淹七军',
    heroes: ['guanyu', 'guojia'],
    minCountForMinor: 2,
    minorDesc: '【潮湿】减速增强，【感电】额外+2跳',
    passiveDesc: '关羽+郭嘉同场：水系减速增至45%，感电连锁额外弹跳+2次',
    ultDesc: '江河倒灌全屏击退2格并施加【水】，紧随九天落雷引发全战场感电连锁暴击！',
    color: '#46c7ff'
  },
  {
    id: 'longdan',
    name: '龙胆奇谋',
    ultName: '锦囊七进出',
    heroes: ['zhaoyun', 'zhugeliang'],
    minCountForMinor: 2,
    minorDesc: '赵云暴击+25%且突击移速大幅提升',
    passiveDesc: '赵云+诸葛亮同场：赵云获得25%暴击率与破甲斩杀加成，诸葛亮回怒+25%',
    ultDesc: '八卦雷阵锁定全敌施加【破甲】，赵云化作三道银龙虚影横扫三路直撞敌方大营！',
    color: '#79d8ff'
  },
  {
    id: 'weiwu',
    name: '魏武奇策',
    ultName: '虎豹奔雷',
    heroes: ['caocao', 'guojia'],
    minCountForMinor: 2,
    minorDesc: '全建筑与兵营运转速度+25%',
    passiveDesc: '曹操+郭嘉同场：全部粮仓、工坊、箭塔与兵营运转速度+25%',
    ultDesc: '5路齐出虎豹重骑冲击全阵，携雷云暴击沿途敌军并重锤敌方大营！',
    color: '#c77dff'
  },
  {
    id: 'yingxiong',
    name: '英雄美人',
    ultName: '无双闭月舞',
    heroes: ['lubu', 'diaochan'],
    minCountForMinor: 2,
    minorDesc: '吕布攻击+30%并附15%吸血，貂蝉魅惑+1秒',
    passiveDesc: '吕布+貂蝉同场：吕布攻击+30%且攻击回复15%生命，貂蝉魅惑延长1秒',
    ultDesc: '漫天花雨全场魅惑2.8秒！吕布策赤兔三路烈焰画戟破阵并重创敌方大营！',
    color: '#ff6699'
  },
  {
    id: 'wuhu',
    name: '五虎上将',
    ultName: '五虎震天威',
    heroes: ['guanyu', 'zhangfei', 'zhaoyun', 'huangzhong'],
    minCountForMinor: 2,
    minCountForFull: 3,
    minorDesc: '2位五虎同场：五虎上将攻击+15%',
    passiveDesc: '3位及以上五虎同场：五虎上将攻击+20%且享22%暴击率，解锁合体技！',
    ultDesc: '五路同步金光震荡、流星箭雨与银龙突袭横扫全战场，巨力粉碎敌方大营！',
    color: '#ffbe3b'
  },
  {
    id: 'jiangdong',
    name: '江东豪杰',
    ultName: '火凤雷凰舞',
    heroes: ['zhouyu', 'sunshangxiang'],
    minCountForMinor: 2,
    minorDesc: '全队火/雷武将攻速+25%',
    passiveDesc: '周瑜+孙尚香同场：全队火属性与雷属性武将攻速提升25%',
    ultDesc: '三路炽焰火船齐发，漫天雷光乾坤圈全屏弹射引爆烈焰与雷暴！',
    color: '#ff7f45'
  }
];

export interface ComboLocaleText {
  name: string;
  ultName: string;
  minorDesc: string;
  passiveDesc: string;
  ultDesc: string;
}

export const COMBO_EN_TEXT: Record<ComboId, ComboLocaleText> = {
  taoyuan: {
    name: 'Peach Garden Oath',
    ultName: 'Peach Garden Breaker',
    minorDesc: '2 Sworn Brothers deployed: +15% Max HP for the trio',
    passiveDesc: 'All 3 Sworn Brothers deployed: Share 30% damage taken & +25% Max HP',
    ultDesc: '3s Invulnerable Shield! Zhang Fei stuns the whole battlefield, Guan Yu sweeps 3 lanes, and Liu Bei heals all & summons 3 elites!'
  },
  chibi: {
    name: 'Fire at Red Cliffs',
    ultName: 'East Wind Inferno',
    minorDesc: 'Wind + Fire [Wildfire] damage +50%',
    passiveDesc: 'Zhuge Liang + Zhou Yu: Wildfire damage +50% and ignited oil-grass duration doubled',
    ultDesc: 'Gale-force East Wind knocks back and marks all foes with [Wind], followed by 3 blazing fireboats incinerating the battlefield & Enemy Camp!'
  },
  shuiyan: {
    name: 'Flood the Seven Armies',
    ultName: 'Deluge of Fancheng',
    minorDesc: '[Wet] slow strengthened; [Electro-Chain] +2 bounces',
    passiveDesc: 'Guan Yu + Guo Jia: Water slow boosted to 45% and Electro-Chain gains +2 extra bounces',
    ultDesc: 'Torrential floodwaters knock all enemies back 2 tiles with [Wet], followed by sky lightning detonating full-field Electro-Chain crits!'
  },
  longdan: {
    name: "Dragon's Gall & Wit",
    ultName: 'Seven-In Seven-Out Gambit',
    minorDesc: 'Zhao Yun gains +25% Crit & boosted Assault speed',
    passiveDesc: 'Zhao Yun + Zhuge Liang: Zhao Yun gains +25% Crit & Armor-Break execution; Zhuge Liang gains +25% Rage',
    ultDesc: 'Eight-Trigram Thunder locks all foes with [Armor Break] while Zhao Yun dashes as 3 silver dragons across 3 lanes into the Enemy Camp!'
  },
  weiwu: {
    name: "Wei Overlord's Scheme",
    ultName: 'Tiger-Leopard Thunderbolt',
    minorDesc: 'All buildings & barracks operate +25% faster',
    passiveDesc: 'Cao Cao + Guo Jia: All Granaries, Foundries, Arrow Towers & Barracks operate +25% faster',
    ultDesc: 'Heavy Tiger-Leopard Cavalry stampede down all 5 lanes beneath thunderclouds, crushing enemies and slamming the Enemy Camp!'
  },
  yingxiong: {
    name: 'Warlord & Beauty',
    ultName: 'Peerless Moonlit Dance',
    minorDesc: 'Lu Bu ATK +30% with 15% Lifesteal; Diao Chan Charm +1s',
    passiveDesc: 'Lu Bu + Diao Chan: Lu Bu gains +30% ATK & 15% Lifesteal; Diao Chan Charm lasts +1s longer',
    ultDesc: 'Blossom storm charms all enemies for 2.8s while Lu Bu charges across 3 lanes on Red Hare with blazing halberd strikes!'
  },
  wuhu: {
    name: 'Five Tiger Generals',
    ultName: "Five Tigers' Wrath",
    minorDesc: '2 Tiger Generals deployed: Tiger Generals ATK +15%',
    passiveDesc: '3+ Tiger Generals deployed: Tiger Generals gain +20% ATK, +22% Crit & unlock the Grand Combo!',
    ultDesc: 'Golden shockwaves, meteor arrow rain, and silver dragon charges sweep all 5 lanes simultaneously, shattering the Enemy Camp!'
  },
  jiangdong: {
    name: 'Heroes of Jiangdong',
    ultName: 'Blazing Phoenix & Thunder',
    minorDesc: 'All Fire & Lightning heroes gain +25% Attack Speed',
    passiveDesc: 'Zhou Yu + Sun Shangxiang: All Fire and Lightning heroes gain +25% Attack Speed',
    ultDesc: 'Three lanes of blazing fireboats launch alongside ricocheting thunder chakrams, detonating Wildfire and Storm Vortex across the field!'
  }
};

export function getComboLocaleText(
  id: ComboId,
  locale: 'zh-CN' | 'en-US' = 'zh-CN'
): ComboLocaleText {
  if (locale === 'en-US') {
    return COMBO_EN_TEXT[id];
  }
  const def = COMBO_DEFS.find((c) => c.id === id) ?? COMBO_DEFS[0];
  return {
    name: def.name,
    ultName: def.ultName,
    minorDesc: def.minorDesc,
    passiveDesc: def.passiveDesc,
    ultDesc: def.ultDesc
  };
}
