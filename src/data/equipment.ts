import type { HeroId } from '../types';

export type GearSlot = 'weapon' | 'armor' | 'relic';
export type GearRarity = 'rare' | 'epic' | 'legendary';

export type GearSpecial =
  | 'dilu_shield'
  | 'taiping_proc'
  | 'qixing_chain'
  | 'phoenix_reflect'
  | 'chitu_trample'
  | 'rende_heal'
  | 'qinglong_wide';

export type GearId =
  | 'qinglong_dao'
  | 'fangtian_ji'
  | 'qixing_blade'
  | 'bazhen_fan'
  | 'liangyin_armor'
  | 'rende_robe'
  | 'phoenix_armor'
  | 'biyue_dress'
  | 'chitu_seal'
  | 'dilu_steed'
  | 'sunzi_scroll'
  | 'taiping_scroll';

export interface GearDef {
  id: GearId;
  name: string;
  slot: GearSlot;
  rarity: GearRarity;
  icon: string;
  auraColor: string;
  desc: string;
  lore: string;
  /** Percentage ATK bonus (e.g. 0.25 = +25%) */
  atkPct: number;
  /** Flat max HP bonus */
  hpFlat: number;
  /** Extra enemy block count */
  blockBonus: number;
  /** Additive crit chance bonus (e.g. 0.15 = +15%) */
  critBonus: number;
  /** Attack speed percentage bonus (e.g. 0.15 = +15%) */
  speedPct: number;
  /** Rage generation percentage bonus (e.g. 0.20 = +20%) */
  ragePct: number;
  /** Elemental reaction damage bonus (e.g. 0.25 = +25%) */
  reactionPct: number;
  /** Lifesteal percentage on hero attacks (e.g. 0.12 = 12%) */
  lifestealPct: number;
  /** Team combo energy charge bonus (e.g. 0.20 = +20%) */
  comboChargePct: number;
  special?: GearSpecial;
  /** Lore-matched heroes given priority during smart auto-equip */
  preferredHeroes?: HeroId[];
}

export interface HeroGearVisual {
  rarity: GearRarity;
  auraColor: string;
  count: number;
}

export interface HeroGearBonuses {
  atkPct: number;
  hpFlat: number;
  blockBonus: number;
  critBonus: number;
  speedPct: number;
  ragePct: number;
  reactionPct: number;
  lifestealPct: number;
  comboChargePct: number;
  specials: Set<GearSpecial>;
  equippedIds: GearId[];
  equippedDefs: GearDef[];
  /** Highest-rarity cosmetic aura matching drawHeroSprite's optional gearVisual param */
  visual?: HeroGearVisual;
}

export const FORGE_COST_COINS = 180;
export const DUPLICATE_REFUND_COINS = 90;

export const STARTER_GEAR_IDS: readonly GearId[] = ['qixing_blade', 'liangyin_armor'];

export const GEAR_SLOT_LABELS: Record<GearSlot, string> = {
  weapon: '神兵',
  armor: '甲胄',
  relic: '坐骑·宝物'
};

export const GEAR_RARITY_META: Record<
  GearRarity,
  { label: string; rank: number; color: string; borderColor: string }
> = {
  rare: { label: '精良', rank: 1, color: '#58b4ff', borderColor: '#3b82f6' },
  epic: { label: '史诗', rank: 2, color: '#c084fc', borderColor: '#a855f7' },
  legendary: { label: '神品', rank: 3, color: '#fbbf24', borderColor: '#f59e0b' }
};

export const GEAR_DEFS: Record<GearId, GearDef> = {
  // === 4 Weapons (神兵) ===
  qinglong_dao: {
    id: 'qinglong_dao',
    name: '青龙偃月刀·极',
    slot: 'weapon',
    rarity: 'legendary',
    icon: '🐉',
    auraColor: '#22c55e',
    desc: '攻击+28%、生命+90、暴击+14%。【青龙阔斩】近战横扫范围扩大，威震华夏！',
    lore: '冷艳锯重八十二斤，霜刃饮霜雪，一刀劈开千军阵。',
    atkPct: 0.28,
    hpFlat: 90,
    blockBonus: 0,
    critBonus: 0.14,
    speedPct: 0.06,
    ragePct: 0.1,
    reactionPct: 0,
    lifestealPct: 0,
    comboChargePct: 0,
    special: 'qinglong_wide',
    preferredHeroes: ['guanyu', 'zhangfei', 'zhaoyun']
  },
  fangtian_ji: {
    id: 'fangtian_ji',
    name: '方天画戟·无双',
    slot: 'weapon',
    rarity: 'legendary',
    icon: '🔱',
    auraColor: '#ff4d4f',
    desc: '攻击+34%、暴击+22%、攻速+10%、吸血+12%。无双猛将的终极破阵利器！',
    lore: '画杆方天戟，戟尖寒芒吞日月，虎牢关前独战群雄。',
    atkPct: 0.34,
    hpFlat: 60,
    blockBonus: 0,
    critBonus: 0.22,
    speedPct: 0.1,
    ragePct: 0.08,
    reactionPct: 0,
    lifestealPct: 0.12,
    comboChargePct: 0,
    preferredHeroes: ['lubu', 'zhaoyun', 'guanyu', 'huangzhong']
  },
  qixing_blade: {
    id: 'qixing_blade',
    name: '七星宝刀',
    slot: 'weapon',
    rarity: 'rare',
    icon: '🗡️',
    auraColor: '#38bdf8',
    desc: '攻击+16%、暴击+15%、攻速+12%。【七星雷链】攻击破甲目标引落雷弧弹射！',
    lore: '王司徒家传七宝嵌刃，寒光凛冽，曹孟德曾持之刺董。',
    atkPct: 0.16,
    hpFlat: 0,
    blockBonus: 0,
    critBonus: 0.15,
    speedPct: 0.12,
    ragePct: 0,
    reactionPct: 0.08,
    lifestealPct: 0,
    comboChargePct: 0,
    special: 'qixing_chain',
    preferredHeroes: ['caocao', 'sunshangxiang', 'huangzhong', 'zhaoyun']
  },
  bazhen_fan: {
    id: 'bazhen_fan',
    name: '羽扇·八阵天机',
    slot: 'weapon',
    rarity: 'epic',
    icon: '🪶',
    auraColor: '#60a5fa',
    desc: '攻击+18%、元素反应+28%、怒气+22%、合体充能+18%。奇谋军师核心法器！',
    lore: '白羽摇动风云变，石阵八门藏天机，谈笑间强虏灰飞烟灭。',
    atkPct: 0.18,
    hpFlat: 0,
    blockBonus: 0,
    critBonus: 0.06,
    speedPct: 0.08,
    ragePct: 0.22,
    reactionPct: 0.28,
    lifestealPct: 0,
    comboChargePct: 0.18,
    preferredHeroes: ['zhugeliang', 'zhouyu', 'guojia', 'diaochan']
  },

  // === 4 Armors (甲胄) ===
  liangyin_armor: {
    id: 'liangyin_armor',
    name: '亮银龙胆甲',
    slot: 'armor',
    rarity: 'rare',
    icon: '🛡️',
    auraColor: '#93c5fd',
    desc: '生命+180、阻挡数+1、攻击+8%、攻速+8%。稳固前线抗压的常山精铠！',
    lore: '百炼银鳞叠甲，长坂坡七进七出而衣甲不染尘。',
    atkPct: 0.08,
    hpFlat: 180,
    blockBonus: 1,
    critBonus: 0,
    speedPct: 0.08,
    ragePct: 0.06,
    reactionPct: 0,
    lifestealPct: 0,
    comboChargePct: 0,
    preferredHeroes: ['zhaoyun', 'zhangfei', 'guanyu', 'lubu']
  },
  rende_robe: {
    id: 'rende_robe',
    name: '仁德玉龙袍',
    slot: 'armor',
    rarity: 'epic',
    icon: '👘',
    auraColor: '#34d399',
    desc: '生命+220、怒气+18%、合体充能+20%。【仁德泽被】周期回复周围友军与城防耐久！',
    lore: '翠锦绣玉龙，宽厚纳贤士，所至之处军心大振。',
    atkPct: 0.06,
    hpFlat: 220,
    blockBonus: 0,
    critBonus: 0,
    speedPct: 0,
    ragePct: 0.18,
    reactionPct: 0,
    lifestealPct: 0,
    comboChargePct: 0.2,
    special: 'rende_heal',
    preferredHeroes: ['liubei', 'caocao', 'diaochan']
  },
  phoenix_armor: {
    id: 'phoenix_armor',
    name: '凤凰鎏金铠',
    slot: 'armor',
    rarity: 'legendary',
    icon: '🔥',
    auraColor: '#f59e0b',
    desc: '生命+280、阻挡数+1、攻击+12%、吸血+8%。【凤炎反灼】受击反伤周围敌军并挂【火】！',
    lore: '赤金锻羽纹，浴火不摧，列阵如炽凰临世。',
    atkPct: 0.12,
    hpFlat: 280,
    blockBonus: 1,
    critBonus: 0.06,
    speedPct: 0,
    ragePct: 0.12,
    reactionPct: 0.12,
    lifestealPct: 0.08,
    comboChargePct: 0,
    special: 'phoenix_reflect',
    preferredHeroes: ['zhouyu', 'lubu', 'zhangfei', 'guanyu']
  },
  biyue_dress: {
    id: 'biyue_dress',
    name: '闭月霓裳羽衣',
    slot: 'armor',
    rarity: 'epic',
    icon: '🌸',
    auraColor: '#f472b6',
    desc: '生命+150、攻速+18%、怒气+26%、元素反应+18%。轻盈灵动，高频连招！',
    lore: '霞绡织霓裳，翩若惊鸿，流风回雪间令敌阵失神。',
    atkPct: 0.08,
    hpFlat: 150,
    blockBonus: 0,
    critBonus: 0.08,
    speedPct: 0.18,
    ragePct: 0.26,
    reactionPct: 0.18,
    lifestealPct: 0,
    comboChargePct: 0.12,
    preferredHeroes: ['diaochan', 'sunshangxiang', 'zhugeliang', 'guojia']
  },

  // === 4 Mounts / Relics (坐骑·宝物) ===
  chitu_seal: {
    id: 'chitu_seal',
    name: '赤兔神驹印',
    slot: 'relic',
    rarity: 'legendary',
    icon: '🐎',
    auraColor: '#fb7185',
    desc: '攻击+22%、攻速+22%、暴击+12%。【赤兔烈踏】突击冲锋践踏附加烈焰灼烧！',
    lore: '浑身上下火炭般赤，日行千里，渡水登山如履平地。',
    atkPct: 0.22,
    hpFlat: 80,
    blockBonus: 0,
    critBonus: 0.12,
    speedPct: 0.22,
    ragePct: 0.12,
    reactionPct: 0,
    lifestealPct: 0,
    comboChargePct: 0,
    special: 'chitu_trample',
    preferredHeroes: ['lubu', 'guanyu', 'zhaoyun']
  },
  dilu_steed: {
    id: 'dilu_steed',
    name: '的卢跃檀溪',
    slot: 'relic',
    rarity: 'epic',
    icon: '🐴',
    auraColor: '#38bdf8',
    desc: '生命+160、攻速+14%、怒气+15%。【跃溪护主】濒危触发无敌护盾并回复生命！',
    lore: '一跃三丈过檀溪，危难之际显奇骏，护主绝处逢生。',
    atkPct: 0.08,
    hpFlat: 160,
    blockBonus: 0,
    critBonus: 0,
    speedPct: 0.14,
    ragePct: 0.15,
    reactionPct: 0,
    lifestealPct: 0,
    comboChargePct: 0.1,
    special: 'dilu_shield',
    preferredHeroes: ['liubei', 'zhaoyun', 'huangzhong', 'caocao']
  },
  sunzi_scroll: {
    id: 'sunzi_scroll',
    name: '孙子兵法·残卷',
    slot: 'relic',
    rarity: 'rare',
    icon: '📜',
    auraColor: '#fbbf24',
    desc: '攻击+12%、暴击+8%、怒气+18%、合体充能+22%。运筹帷幄，加速全军合体大招！',
    lore: '兵者诡道也，善战者致人而不致于人，百战皆出奇谋。',
    atkPct: 0.12,
    hpFlat: 40,
    blockBonus: 0,
    critBonus: 0.08,
    speedPct: 0.06,
    ragePct: 0.18,
    reactionPct: 0.1,
    lifestealPct: 0,
    comboChargePct: 0.22,
    preferredHeroes: ['caocao', 'zhugeliang', 'zhouyu', 'huangzhong', 'liubei']
  },
  taiping_scroll: {
    id: 'taiping_scroll',
    name: '太平要术·风雷卷',
    slot: 'relic',
    rarity: 'epic',
    icon: '⚡',
    auraColor: '#a855f7',
    desc: '攻击+14%、元素反应+30%、合体充能+18%。【风雷天象】攻击有几率额外触发风/雷印记！',
    lore: '南华仙授三卷天书，呼风唤雷，引动天地五行连携。',
    atkPct: 0.14,
    hpFlat: 0,
    blockBonus: 0,
    critBonus: 0.06,
    speedPct: 0.08,
    ragePct: 0.14,
    reactionPct: 0.3,
    lifestealPct: 0,
    comboChargePct: 0.18,
    special: 'taiping_proc',
    preferredHeroes: ['zhugeliang', 'guojia', 'sunshangxiang', 'zhangfei', 'zhouyu']
  }
};

export const GEAR_LIST: GearDef[] = Object.values(GEAR_DEFS);

export function isGearId(val: unknown): val is GearId {
  return typeof val === 'string' && Object.prototype.hasOwnProperty.call(GEAR_DEFS, val);
}

export function getGearDef(id: string | undefined | null): GearDef | null {
  if (!id || !isGearId(id)) return null;
  return GEAR_DEFS[id];
}

/**
 * Formats a relic's numeric stat bonuses into concise Chinese pills for Armory & Loot UI.
 */
export function formatGearStats(def: GearDef): string[] {
  const pills: string[] = [];
  if (def.atkPct > 0) pills.push(`攻击 +${Math.round(def.atkPct * 100)}%`);
  if (def.hpFlat > 0) pills.push(`生命 +${def.hpFlat}`);
  if (def.blockBonus > 0) pills.push(`阻挡 +${def.blockBonus}`);
  if (def.critBonus > 0) pills.push(`暴击 +${Math.round(def.critBonus * 100)}%`);
  if (def.speedPct > 0) pills.push(`攻速 +${Math.round(def.speedPct * 100)}%`);
  if (def.ragePct > 0) pills.push(`怒气 +${Math.round(def.ragePct * 100)}%`);
  if (def.reactionPct > 0) pills.push(`反应 +${Math.round(def.reactionPct * 100)}%`);
  if (def.lifestealPct > 0) pills.push(`吸血 +${Math.round(def.lifestealPct * 100)}%`);
  if (def.comboChargePct > 0) pills.push(`战意 +${Math.round(def.comboChargePct * 100)}%`);
  return pills;
}

/**
 * Computes combined combat bonuses & highest-tier cosmetic aura for a hero's equipped slots.
 */
export function computeHeroGearBonuses(
  equipped?: Partial<Record<GearSlot, string>> | null
): HeroGearBonuses {
  const bonuses: HeroGearBonuses = {
    atkPct: 0,
    hpFlat: 0,
    blockBonus: 0,
    critBonus: 0,
    speedPct: 0,
    ragePct: 0,
    reactionPct: 0,
    lifestealPct: 0,
    comboChargePct: 0,
    specials: new Set<GearSpecial>(),
    equippedIds: [],
    equippedDefs: [],
    visual: undefined
  };

  if (!equipped) return bonuses;

  const slots: GearSlot[] = ['weapon', 'armor', 'relic'];
  let bestDef: GearDef | null = null;

  for (const slot of slots) {
    const id = equipped[slot];
    const def = getGearDef(id);
    if (!def || def.slot !== slot) continue;

    bonuses.atkPct += def.atkPct;
    bonuses.hpFlat += def.hpFlat;
    bonuses.blockBonus += def.blockBonus;
    bonuses.critBonus += def.critBonus;
    bonuses.speedPct += def.speedPct;
    bonuses.ragePct += def.ragePct;
    bonuses.reactionPct += def.reactionPct;
    bonuses.lifestealPct += def.lifestealPct;
    bonuses.comboChargePct += def.comboChargePct;
    if (def.special) bonuses.specials.add(def.special);
    bonuses.equippedIds.push(def.id);
    bonuses.equippedDefs.push(def);

    if (
      !bestDef ||
      GEAR_RARITY_META[def.rarity].rank > GEAR_RARITY_META[bestDef.rarity].rank
    ) {
      bestDef = def;
    }
  }

  if (bestDef) {
    bonuses.visual = {
      rarity: bestDef.rarity,
      auraColor: bestDef.auraColor,
      count: bonuses.equippedDefs.length
    };
  }

  return bonuses;
}

/**
 * Convenience helper to score how well a relic fits a given hero (used by auto-equip).
 */
export function scoreGearForHero(def: GearDef, heroId: HeroId): number {
  const rarityScore = GEAR_RARITY_META[def.rarity].rank * 35;
  const statScore =
    def.atkPct * 90 +
    def.hpFlat * 0.12 +
    def.blockBonus * 22 +
    def.critBonus * 70 +
    def.speedPct * 65 +
    def.ragePct * 45 +
    def.reactionPct * 45 +
    def.lifestealPct * 80 +
    def.comboChargePct * 40 +
    (def.special ? 18 : 0);

  let affinity = 0;
  if (def.preferredHeroes) {
    const idx = def.preferredHeroes.indexOf(heroId);
    if (idx === 0) affinity = 48;
    else if (idx === 1) affinity = 30;
    else if (idx >= 2) affinity = 16;
  }
  return rarityScore + statScore + affinity;
}

function pickWeightedGear(pool: GearDef[], tier: number): GearDef {
  const weights = pool.map((g) => {
    if (tier >= 3) {
      return g.rarity === 'legendary' ? 42 : g.rarity === 'epic' ? 43 : 15;
    }
    if (tier >= 2) {
      return g.rarity === 'legendary' ? 24 : g.rarity === 'epic' ? 48 : 28;
    }
    return g.rarity === 'legendary' ? 12 : g.rarity === 'epic' ? 38 : 50;
  });

  const total = weights.reduce((acc, w) => acc + w, 0);
  let r = Math.random() * total;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

/**
 * Rolls a post-battle Divine Relic drop.
 * Prioritizes unowned relics first; if all 12 are already owned, returns a duplicate
 * so the caller can convert it into bonus treasury coins.
 */
export function rollBattleLootGear(ownedIds: string[], difficultyTier: number): GearDef | null {
  const tier = Math.max(0, Math.floor(difficultyTier));
  const dropChance = tier >= 3 ? 1.0 : tier === 2 ? 0.88 : tier === 1 ? 0.65 : 0.35;
  if (Math.random() > dropChance) return null;

  const ownedSet = new Set(ownedIds);
  const unowned = GEAR_LIST.filter((g) => !ownedSet.has(g.id));
  if (unowned.length > 0) {
    return pickWeightedGear(unowned, Math.max(1, tier));
  }
  return pickWeightedGear(GEAR_LIST, Math.max(2, tier));
}

/**
 * Rolls a Forged Relic in the Armory (`180` coins).
 * Strongly favors unowned relics (88% chance when unowned relics remain).
 */
export function rollForgeGear(ownedIds: string[]): { gear: GearDef; duplicate: boolean } {
  const ownedSet = new Set(ownedIds);
  const unowned = GEAR_LIST.filter((g) => !ownedSet.has(g.id));
  if (unowned.length > 0 && Math.random() < 0.88) {
    return { gear: pickWeightedGear(unowned, 2), duplicate: false };
  }
  const gear = pickWeightedGear(GEAR_LIST, 2);
  return { gear, duplicate: ownedSet.has(gear.id) };
}
