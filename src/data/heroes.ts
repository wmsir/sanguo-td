import { HeroDef, HeroId } from '../types';

export const HERO_DEFS: Record<HeroId, HeroDef> = {
  liubei: {
    id: 'liubei',
    name: '刘备',
    title: '仁德先主',
    faction: 'shu',
    tier: 1,
    grainCost: 90,
    ironCost: 30,
    element: 'support',
    maxHp: 560,
    atk: 26,
    attackInterval: 1.0,
    rangeTiles: 1.6,
    blockCount: 2,
    color: '#2e8b57',
    accentColor: '#f5c542',
    guardDesc: '【固守】每1.5秒治疗九宫格内友军与建筑，自身减伤40%。',
    assaultDesc: '【突击】鼓舞九宫格友军攻速+25%，双股剑主动斩击近敌。',
    skillName: '仁德号令',
    skillDesc: '恢复九宫格内友军与城防大量耐久，并召出2名蜀汉精锐步兵助战！'
  },
  guanyu: {
    id: 'guanyu',
    name: '关羽',
    title: '武圣青龙',
    faction: 'shu',
    tier: 1,
    grainCost: 110,
    ironCost: 45,
    element: 'water',
    maxHp: 640,
    atk: 54,
    attackInterval: 1.05,
    rangeTiles: 1.6,
    blockCount: 2,
    color: '#1e6b3b',
    accentColor: '#e8b931',
    guardDesc: '【固守】青龙偃月刀横扫2格内敌军，高稳防线可阻挡2名敌兵。',
    assaultDesc: '【突击】沿战线主动前压斩将，命中【破甲】敌军必触发高额暴击！',
    skillName: '青龙斩浪',
    skillDesc: '挥出3格水属性青龙刀气，造成范围重创并附加【潮湿】与【破甲】！'
  },
  zhangfei: {
    id: 'zhangfei',
    name: '张飞',
    title: '燕人铁壁',
    faction: 'shu',
    tier: 1,
    grainCost: 100,
    ironCost: 40,
    element: 'lightning',
    maxHp: 780,
    atk: 42,
    attackInterval: 0.95,
    rangeTiles: 1.3,
    blockCount: 3,
    color: '#2d2d38',
    accentColor: '#d9534f',
    guardDesc: '【固守】丈八蛇矛死守防线，同时阻挡3名敌军且减伤45%。',
    assaultDesc: '【突击】猛刺前方并震出雷霆气劲，附加【感电预兆(雷)】。',
    skillName: '当阳怒喝',
    skillDesc: '三路震天怒吼！击退敌军、眩晕1.8秒并施加【雷】元素引爆感电！'
  },
  zhugeliang: {
    id: 'zhugeliang',
    name: '诸葛亮',
    title: '卧龙奇谋',
    faction: 'shu',
    tier: 2,
    grainCost: 130,
    ironCost: 65,
    element: 'wind',
    maxHp: 390,
    atk: 44,
    attackInterval: 1.15,
    rangeTiles: 5.5,
    blockCount: 1,
    color: '#2c5d8a',
    accentColor: '#88e0ff',
    guardDesc: '【固守】羽扇轻摇卷出寒风，远程穿透敌阵并施加【风】标记。',
    assaultDesc: '【突击】召唤落雷精准轰击目标，施加【雷】标记触发风雷/水雷反应。',
    skillName: '七星借东风',
    skillDesc: '全屏东风席卷2.5秒！击退全军并给全体敌人挂【风】，瞬间引爆火海！'
  },
  zhouyu: {
    id: 'zhouyu',
    name: '周瑜',
    title: '江东大都督',
    faction: 'wu',
    tier: 2,
    grainCost: 125,
    ironCost: 60,
    element: 'fire',
    maxHp: 420,
    atk: 48,
    attackInterval: 1.05,
    rangeTiles: 5.2,
    blockCount: 1,
    color: '#9e2622',
    accentColor: '#ff9b3d',
    guardDesc: '【固守】抛射炽焰火弹，命中引发小范围爆燃并施加【火】标记。',
    assaultDesc: '【突击】极速连发火箭齐射，攻速+35%，压制远距敌军与敌营。',
    skillName: '业火焚舟',
    skillDesc: '召唤烈焰战船贯穿整条战线！沿途灼烧全体敌军并重创敌方大营！'
  },
  zhaoyun: {
    id: 'zhaoyun',
    name: '赵云',
    title: '常胜银龙',
    faction: 'shu',
    tier: 2,
    grainCost: 130,
    ironCost: 70,
    element: 'physical',
    maxHp: 580,
    atk: 58,
    attackInterval: 0.78,
    rangeTiles: 1.5,
    blockCount: 2,
    color: '#d8e4f0',
    accentColor: '#48b8ff',
    guardDesc: '【固守】银枪疾刺免疫眩晕，稳守当前格。',
    assaultDesc: '【突击】策马突进整条战线直捣敌营，血量低于28%时自动轻功回撤护身！',
    skillName: '七进七出',
    skillDesc: '无敌化银龙往返贯通整条战线，多段暴击并施加【破甲】！'
  },
  caocao: {
    id: 'caocao',
    name: '曹操',
    title: '魏武霸主',
    faction: 'wei',
    tier: 3,
    grainCost: 145,
    ironCost: 80,
    element: 'support',
    maxHp: 620,
    atk: 46,
    attackInterval: 0.95,
    rangeTiles: 3.8,
    blockCount: 2,
    color: '#463366',
    accentColor: '#ffd452',
    guardDesc: '【固守】魏武督造光环！使相邻粮仓/工坊/兵营效率+45%，并挥剑波御敌。',
    assaultDesc: '【突击】倚天剑气连斩，每3次攻击召唤1名青州锐士加入反推！',
    skillName: '挟天子令诸侯',
    skillDesc: '全军进入6秒狂热（攻速+40%、移速+30%），并从三路派兵强攻敌营！'
  },
  guojia: {
    id: 'guojia',
    name: '郭嘉',
    title: '天妒鬼才',
    faction: 'wei',
    tier: 3,
    grainCost: 135,
    ironCost: 75,
    element: 'water',
    maxHp: 370,
    atk: 46,
    attackInterval: 1.0,
    rangeTiles: 5.5,
    blockCount: 1,
    color: '#2c4c5e',
    accentColor: '#7cf5e6',
    guardDesc: '【固守】玄冰奇策光环：全元素反应伤害+35%，普攻附带【水】减速。',
    assaultDesc: '【突击】同时向本路及相邻两路发射寒雷奇弹，交替施加【水】与【雷】！',
    skillName: '天妒遗计',
    skillDesc: '大范围寒潮冻结挂【水】后立刻降下天雷，必定引爆多段【感电连锁】！'
  },
  lubu: {
    id: 'lubu',
    name: '吕布',
    title: '飞将无双',
    faction: 'qun',
    tier: 3,
    grainCost: 165,
    ironCost: 95,
    element: 'fire',
    maxHp: 820,
    atk: 74,
    attackInterval: 0.92,
    rangeTiles: 2.0,
    blockCount: 3,
    color: '#9e1925',
    accentColor: '#ff5238',
    guardDesc: '【固守】免疫眩晕，阻挡3敌，方天画戟2格猩红横扫！',
    assaultDesc: '【突击】策赤兔马奔腾冲锋！挥戟横扫附【火】并对【破甲】敌军造成无双斩杀！',
    skillName: '天下无双',
    skillDesc: '方天画戟裂地三路重击！施加【火】与【破甲】并引发巨额猩红爆破！'
  },
  diaochan: {
    id: 'diaochan',
    name: '貂蝉',
    title: '闭月倾城',
    faction: 'qun',
    tier: 2,
    grainCost: 115,
    ironCost: 55,
    element: 'wind',
    maxHp: 410,
    atk: 38,
    attackInterval: 1.05,
    rangeTiles: 5.0,
    blockCount: 1,
    color: '#c9437f',
    accentColor: '#ff9ad0',
    guardDesc: '【固守】轻舞飞花施加【魅惑】（减速75%、攻击-60%、易伤+25%）与【风】！',
    assaultDesc: '【突击】抛射穿透绸带攻击敌阵，并为九宫格友方名将提供 +35% 怒气恢复光环！',
    skillName: '倾国离间计',
    skillDesc: '三路落英魅惑敌军2.8秒并挂【风】，同时为全场友军恢复大量耐久！'
  },
  huangzhong: {
    id: 'huangzhong',
    name: '黄忠',
    title: '百步穿杨',
    faction: 'shu',
    tier: 2,
    grainCost: 120,
    ironCost: 55,
    element: 'fire',
    maxHp: 460,
    atk: 64,
    attackInterval: 1.25,
    rangeTiles: 8.5,
    blockCount: 1,
    color: '#b87a24',
    accentColor: '#ffd452',
    guardDesc: '【固守】8.5格超远狙杀！优先锁定Boss与冲车，精准暴击并施加【破甲】！',
    assaultDesc: '【突击】连发三支炽焰火箭扇形覆盖前方战线并施加【火】！',
    skillName: '定军斩将',
    skillDesc: '跨越15格全图锁定最高血量强敌，射出流星金箭造成巨额真实暴击+【火】+【破甲】！'
  },
  sunshangxiang: {
    id: 'sunshangxiang',
    name: '孙尚香',
    title: '弓腰枭姬',
    faction: 'wu',
    tier: 1,
    grainCost: 95,
    ironCost: 35,
    element: 'lightning',
    maxHp: 450,
    atk: 42,
    attackInterval: 0.92,
    rangeTiles: 4.5,
    blockCount: 1,
    color: '#c43448',
    accentColor: '#ffba49',
    guardDesc: '【固守】掷出流金乾坤圈在至多3名敌军间弹射，施加【雷】元素标记！',
    assaultDesc: '【突击】攻速+35%双发疾射乾坤圈，高频压制敌军并快速充能！',
    skillName: '枭姬连环舞',
    skillDesc: '三路齐发5枚雷光乾坤圈在敌阵间连环弹跳，瞬间引爆感电与风暴！'
  }
};

export const HERO_LIST: HeroDef[] = Object.values(HERO_DEFS);

export interface HeroLocaleText {
  name: string;
  title: string;
  guardDesc: string;
  assaultDesc: string;
  skillName: string;
  skillDesc: string;
}

export const HERO_EN_TEXT: Record<HeroId, HeroLocaleText> = {
  liubei: {
    name: 'Liu Bei',
    title: 'Benevolent Sovereign',
    guardDesc: '[Hold] Heals allied units & buildings in a 3x3 area every 1.5s; takes 40% less damage.',
    assaultDesc: '[Assault] Boosts allies in a 3x3 area by +25% attack speed and slashes nearby foes with twin swords.',
    skillName: 'Benevolent Decree',
    skillDesc: 'Greatly restores HP to allies & fortifications in a 3x3 area and summons 2 Shu Elite Footmen!'
  },
  guanyu: {
    name: 'Guan Yu',
    title: 'Azure Dragon Saint',
    guardDesc: '[Hold] Sweeps foes within 2 tiles with the Crescent Blade; blocks up to 2 enemies steadily.',
    assaultDesc: '[Assault] Advances down the lane to duel foes; guaranteed heavy crit against [Armor Break] enemies!',
    skillName: 'Azure Dragon Wave',
    skillDesc: 'Unleashes a 3-tile Water blade wave dealing heavy AoE damage and applying [Wet] & [Armor Break]!'
  },
  zhangfei: {
    name: 'Zhang Fei',
    title: 'Iron Wall of Yan',
    guardDesc: '[Hold] Anchors the frontline with his Serpent Spear, blocking 3 enemies with 45% damage reduction.',
    assaultDesc: '[Assault] Thrusts forward with crackling thunder shockwaves, applying [Lightning].',
    skillName: 'Roar of Dangyang',
    skillDesc: 'Three-lane thunderous roar! Knocks enemies back, stuns for 1.8s, and inflicts [Lightning] to detonate Electro-Chain!'
  },
  zhugeliang: {
    name: 'Zhuge Liang',
    title: 'Sleeping Dragon',
    guardDesc: '[Hold] Waves his feather fan to launch piercing cold gusts that inflict [Wind] across enemy ranks.',
    assaultDesc: '[Assault] Calls down precision lightning bolts inflicting [Lightning] to trigger Wind/Water reactions.',
    skillName: 'Borrow the East Wind',
    skillDesc: 'Sweeps the entire battlefield with a 2.5s East Wind! Knocks back all foes, applies [Wind], and ignites infernos!'
  },
  zhouyu: {
    name: 'Zhou Yu',
    title: 'Grand Viceroy of Wu',
    guardDesc: '[Hold] Hurls blazing fire orbs that burst in a small radius and apply [Fire].',
    assaultDesc: '[Assault] Rapid-fires fire arrow volleys (+35% attack speed) to suppress distant enemies and the Enemy Camp.',
    skillName: 'Hellfire Fleet',
    skillDesc: 'Summons blazing fireboats roaring down the entire lane, scorching all foes and slamming the Enemy Camp!'
  },
  zhaoyun: {
    name: 'Zhao Yun',
    title: 'Unbeaten Silver Dragon',
    guardDesc: '[Hold] Rapid silver spear thrusts with stun immunity, holding his tile steadfastly.',
    assaultDesc: '[Assault] Charges down the lane straight at the Enemy Camp; leaps back safely when below 28% HP!',
    skillName: 'Seven-In, Seven-Out',
    skillDesc: 'Turns into an invulnerable silver dragon surging back and forth down the lane, landing multi-crits & [Armor Break]!'
  },
  caocao: {
    name: 'Cao Cao',
    title: 'Overlord of Wei',
    guardDesc: '[Hold] Wei Logistics Aura: adjacent Granaries, Foundries & Barracks run +45% faster while sword waves repel foes.',
    assaultDesc: '[Assault] Slashes with Heaven-Reliant sword waves; every 3rd attack summons 1 Qingzhou Vanguard!',
    skillName: 'Command the Realm',
    skillDesc: 'Frenzies all allies for 6s (+40% attack speed, +30% move speed) and dispatches troops across 3 lanes!'
  },
  guojia: {
    name: 'Guo Jia',
    title: 'Peerless Strategist',
    guardDesc: '[Hold] Frost Gambit Aura: boosts all elemental reaction damage by +35%; basic attacks apply [Water] slow.',
    assaultDesc: '[Assault] Fires frost-thunder orbs across his lane and both adjacent lanes, alternating [Water] and [Lightning]!',
    skillName: 'Final Stratagem',
    skillDesc: 'Freezes a wide zone with [Water] then calls down sky lightning, guaranteeing chained [Electro-Chain] blasts!'
  },
  lubu: {
    name: 'Lu Bu',
    title: 'Flying General',
    guardDesc: '[Hold] Immune to stun, blocks 3 enemies, and carves crimson 2-tile arcs with the Sky Piercer Halberd!',
    assaultDesc: '[Assault] Rides Red Hare into the fray! Cleaves with [Fire] and executes [Armor Break] enemies!',
    skillName: 'Peerless Under Heaven',
    skillDesc: 'Shatters 3 lanes with a devastating halberd slam! Applies [Fire] & [Armor Break] in a massive crimson blast!'
  },
  diaochan: {
    name: 'Diao Chan',
    title: 'Moon-Eclipsing Beauty',
    guardDesc: '[Hold] Dancing petals inflict [Charm] (-75% speed, -60% ATK, +25% damage taken) and [Wind]!',
    assaultDesc: '[Assault] Casts piercing silk ribbons while granting +35% Rage recovery to allied heroes in a 3x3 area!',
    skillName: 'Alluring Stratagem',
    skillDesc: 'Three-lane petal storm charms enemies for 2.8s with [Wind] while restoring substantial HP to all allies!'
  },
  huangzhong: {
    name: 'Huang Zhong',
    title: 'Unerring Marksman',
    guardDesc: '[Hold] Extreme 8.5-tile sniper range! Prioritizes Bosses & Siege Rams with precision crits and [Armor Break]!',
    assaultDesc: '[Assault] Fires a 3-arrow fan of blazing fire shafts across the frontline, applying [Fire]!',
    skillName: 'Mount Dingjun Shot',
    skillDesc: 'Locks onto the highest-HP enemy anywhere across 15 tiles, firing a golden meteor arrow for massive true crit + [Fire] + [Armor Break]!'
  },
  sunshangxiang: {
    name: 'Sun Shangxiang',
    title: 'Bow-Waist Warrioress',
    guardDesc: '[Hold] Hurls gilded chakrams that ricochet among up to 3 enemies, applying [Lightning]!',
    assaultDesc: '[Assault] +35% attack speed twin-chakram volleys to suppress foes and build Rage rapidly!',
    skillName: 'Tempest Chakram Dance',
    skillDesc: 'Launches 5 thunder chakrams across 3 lanes that bounce wildly through enemy ranks, detonating Electro-Chain & Storm Vortex!'
  }
};

export function getHeroLocaleText(id: HeroId, locale: 'zh-CN' | 'en-US' = 'zh-CN'): HeroLocaleText {
  if (locale === 'en-US') {
    return HERO_EN_TEXT[id];
  }
  const def = HERO_DEFS[id];
  return {
    name: def.name,
    title: def.title,
    guardDesc: def.guardDesc,
    assaultDesc: def.assaultDesc,
    skillName: def.skillName,
    skillDesc: def.skillDesc
  };
}
