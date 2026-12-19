import {
  BUILDING_DEFS,
  BUILDING_EN_TEXT,
  BUILDING_TIERS,
  BuildingLocaleText,
  DIFFICULTY_EN_TEXT,
  DifficultyLocaleText,
  DifficultyMode,
  getDifficultyConfig
} from '../data/buildings';
import { CAMPAIGNS, MAP_THEME_DEFS, TERRAIN_META, TRIAL_CAMPAIGN } from '../data/campaigns';
import { COMBO_DEFS, COMBO_EN_TEXT, ComboLocaleText } from '../data/combos';
import { ENDGAME_CHALLENGES } from '../data/endgameChallenges';
import {
  GEAR_DEFS,
  GEAR_EN_TEXT,
  GEAR_RARITY_LABELS_EN,
  GEAR_RARITY_META,
  GEAR_SLOT_LABELS,
  GEAR_SLOT_LABELS_EN,
  GearDef,
  GearId,
  GearLocaleText,
  GearRarity,
  GearSlot,
  formatGearStats,
  getGearLocaleText
} from '../data/equipment';
import { HERO_DEFS, HERO_EN_TEXT, HeroLocaleText } from '../data/heroes';
import { STRATAGEM_POOL } from '../data/stratagems';
import type { EndgameChallengeId } from '../platform/wxBridge';
import type {
  BuildingId,
  CampaignId,
  ComboId,
  EnemyKind,
  HeroId,
  MapTheme,
  TerrainType
} from '../types';
import { Locale, getLocale } from './index';

export type {
  BuildingLocaleText,
  ComboLocaleText,
  DifficultyLocaleText,
  GearLocaleText,
  HeroLocaleText
};

export interface CampaignLocaleText {
  name: string;
  subtitle: string;
  difficulty: string;
  strategyName: string;
  strategyDesc: string;
  counterTip: string;
  victoryRuleLabel: string;
  threeStarHint: string;
}

export interface StratagemLocaleText {
  name: string;
  tag: string;
  desc: string;
}

export interface EndgameLocaleText {
  title: string;
  shortTitle: string;
  hookLine: string;
  subtitle?: string;
}

export interface TerrainLocaleText {
  name: string;
  badge: string;
  rules: string[];
}

export interface MapThemeLocaleText {
  name: string;
  shortName: string;
  desc: string;
}

// ---------------------------------------------------------------------------
// 1. Heroes (12 Three Kingdoms Heroes)
// ---------------------------------------------------------------------------

export function getHeroText(id: HeroId, locale: Locale = getLocale()): HeroLocaleText {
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

// ---------------------------------------------------------------------------
// 2. Buildings (6 Core Structures + 4-Tier Names)
// ---------------------------------------------------------------------------

export function getBuildingText(id: BuildingId, locale: Locale = getLocale()): BuildingLocaleText {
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

export function getDifficultyText(
  mode: DifficultyMode,
  locale: Locale = getLocale()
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

// ---------------------------------------------------------------------------
// 3. Campaigns (6 Story Chapters + Sandbox + Endless + Trial)
// ---------------------------------------------------------------------------

const CAMPAIGN_EN_TEXT: Record<CampaignId, CampaignLocaleText> = {
  hulao: {
    name: 'Ch.1 · Hulao Pass Outpost',
    subtitle: 'Open plains built for cavalry charges — watch for Xiliang horsemen flanking your weakest lane!',
    difficulty: '1-Star · Opening',
    strategyName: '🐎 Xiliang Cavalry Flank',
    strategyDesc: 'Enemy scouts probe your weakest lane every 13s; frontline cavalry switch lanes with a speed surge!',
    counterTip: 'Counter: Anchor every lane with a Barricade or Hero; Hold with Zhang Fei or Guan Yu to halt cavalry.',
    victoryRuleLabel: '🛡 Hold & Slay: Defeat Hua Xiong and repel all waves',
    threeStarHint: '★★★ Rule: Citadel ≥80% HP & Slay Hua Xiong'
  },
  bowang: {
    name: 'Ch.2 · Ambush at Bowang Slope',
    subtitle: 'Narrow mountain defile: Wei shields and fire volleys scorch barricades — ignite Wind + Fire combos!',
    difficulty: '2-Star · Tactical',
    strategyName: '🛡 Shield Wall & Fire Volley',
    strategyDesc: 'Every 14s Wei troops raise Shield Wall (-35% physical DMG) and rain fire arrows on frontline structures!',
    counterTip: 'Counter: Pair Zhuge Liang [Wind] + Zhou Yu [Fire] to ignite oil-grass — elemental damage bypasses shields!',
    victoryRuleLabel: '🛡 Hold & Slay: Defeat Xiahou Dun and hold the line',
    threeStarHint: '★★★ Rule: Citadel ≥80% HP & Slay Xiahou Dun'
  },
  changban: {
    name: 'Ch.3 · Breakout at Changban',
    subtitle: 'Riverbank clash: Cao Ren locks down lanes with Eight-Gates armor while Tiger Cavalry raid your flanks!',
    difficulty: '3-Star · Perilous',
    strategyName: '⛓ Eight-Gates Pincer',
    strategyDesc: 'Every 15s activates Eight-Gates Lock (-45% heavy armor DMG) while Tiger Cavalry ambush Lanes 1 & 5!',
    counterTip: 'Counter: Shatter armor with Water+Lightning Electro-Chain and Guan Yu/Zhao Yun; guard flanks from highlands!',
    victoryRuleLabel: '⚔ Slay Boss or Rush Enemy Camp (Rush capped at ★★)',
    threeStarHint: '★★★ Rule: Citadel ≥80% HP & Slay Cao Ren (Camp Rush max ★★)'
  },
  chibi: {
    name: 'Ch.4 · Grand Assault at Red Cliffs',
    subtitle: 'Epic Yangtze showdown: Cao Cao chains his fleet with naval cannons — unleash Red Cliffs infernos!',
    difficulty: '4-Star · Epic',
    strategyName: '⚓ Chained Fleet Barrage',
    strategyDesc: 'Every 14s raises Iron-Chain Fleet (water CC shield) and fires 3 naval cannon salvos at your defenses!',
    counterTip: 'Counter: Zhou Yu + Zhuge Liang [Fire at Red Cliffs] and Electro-Chain deal +50% chain-break bursts!',
    victoryRuleLabel: '⚔ Slay Boss or Rush Enemy Camp (Rush capped at ★★)',
    threeStarHint: '★★★ Rule: Citadel ≥80% HP & Defeat Cao Cao (Camp Rush max ★★)'
  },
  guandu: {
    name: 'Ch.5 · Guandu Supply Lines',
    subtitle: 'Wuchao logistics duel: Banner Bearers, Tower-Shield Guards & Fire Sappers storm the Yellow River pass!',
    difficulty: '4-Star · Veteran',
    strategyName: '🔥 Logistics Siege & Specialist Push',
    strategyDesc: 'Elite Banner Bearers rally armored flanks while Stealth Fire Sappers rush your Barricades and granaries!',
    counterTip: 'Counter: Snipe Banner Bearers first, break Shield Guards with elements, and douse Fire Sappers with Water/Stun!',
    victoryRuleLabel: '⚔ Slay Boss or Rush Enemy Camp (Rush capped at ★★)',
    threeStarHint: '★★★ Rule: Citadel ≥80% HP & Slay Stage Boss (Camp Rush max ★★)'
  },
  yiling: {
    name: 'Ch.6 · Yiling Connected Camps',
    subtitle: 'Dense forest valleys lined with oil-grass — master Wildfire control and stop the combined Warlord push!',
    difficulty: '5-Star · Master',
    strategyName: '🔥 Seven-Hundred-Li Campfire Siege',
    strategyDesc: 'Relentless mixed legions with specialist squads surge through forested ravines under intense fire pressure!',
    counterTip: 'Counter: Seize mountain ridges for ranged dominance, interrupt Boss charges, and chain Grand Combos!',
    victoryRuleLabel: '⚔ Slay Boss or Rush Enemy Camp (Rush capped at ★★)',
    threeStarHint: '★★★ Rule: Citadel ≥80% HP & Slay Stage Boss (Camp Rush max ★★)'
  },
  sandbox: {
    name: 'Skirmish Arena · Warlords Drill',
    subtitle: 'Adaptive AI reads your troop composition in real time — test all 12 Heroes at full tech freely!',
    difficulty: 'Skirmish · Adaptive',
    strategyName: '🧠 Adaptive Tactician',
    strategyDesc: 'Analyzes your roster every 15s: counters ranged spam with armored rams, or melee lines with crossbows & flankers!',
    counterTip: 'Counter: Balance frontline tanks, ranged DPS, and elemental pairs rather than stacking a single unit type.',
    victoryRuleLabel: '🧠 Skirmish Drill: Test builds and defeat the twin bosses',
    threeStarHint: '★★★ Rule: Citadel ≥80% HP & Defeat Twin Bosses'
  },
  endless: {
    name: 'Endless Watch · Limitless Survival',
    subtitle: 'Escalating infinite waves! Enemy tactics rotate every 3 waves with empowered Warlord Bosses!',
    difficulty: 'Endless · Overlord',
    strategyName: '🔥 Rotating Warlord Tactics',
    strategyDesc: 'Cycles Cavalry Flank -> Shield Volley -> Eight-Gates -> Fleet Barrage -> Adaptive AI every 3 waves!',
    counterTip: 'Counter: Upgrade buildings to Tier 4 for stacked auras and rotate Combo Ultimates with field healing.',
    victoryRuleLabel: '🔥 Endless Survival: Push your highest wave record',
    threeStarHint: 'Tactics rotate every 3 waves with empowered Bosses!'
  },
  trial: {
    name: 'Warlord Trial · Boss Gauntlet',
    subtitle: 'All 12 Heroes unlocked at max tech! Defeat 4 empowered Warlord Bosses back-to-back for 2x Relic drops!',
    difficulty: 'Trial · High Risk',
    strategyName: '⚔ Four-Warlord Gauntlet',
    strategyDesc: 'Four legendary Bosses unleash consecutive berserk charges and heavy shields — burst them down fast!',
    counterTip: 'Counter: Click the Boss to focus-fire, interrupt telegraphed charges, and unleash chained Combo Ultimates!',
    victoryRuleLabel: '🔥 Boss Gauntlet: Slay all 4 empowered Warlord Bosses',
    threeStarHint: 'Speedrun all 4 Bosses for fastest clear time & 2x relic drop!'
  }
};

const CAMPAIGN_ZH_FALLBACK: Record<CampaignId, CampaignLocaleText> = {
  hulao: {
    name: '第一关 · 虎牢关前哨',
    subtitle: '初试锋芒：开阔平原驰骋冲锋，防范西凉铁骑侦测薄弱战线变阵包抄！',
    difficulty: '一星 · 初战',
    strategyName: '🐎 西凉铁骑奔袭',
    strategyDesc: '敌军斥候每 13s 侦测我方防守最薄弱战线，前线骑兵自动切线包抄并获得冲锋加速！',
    counterTip: '对策：每路至少设拒马或名将守口，用张飞/关羽固守断骑兵冲锋。',
    victoryRuleLabel: '🛡 守到斩将：斩杀【华雄】并击退全部来敌',
    threeStarHint: '★★★ 条件：我城≥80% 且 斩杀华雄'
  },
  bowang: {
    name: '第二关 · 博望坡火攻',
    subtitle: '崇山险谷：曹军结盾掩护并齐射火箭烧毁拒马，速用风火连携破盾反烧！',
    difficulty: '二星 · 进阶',
    strategyName: '🛡 盾箭火雨压制',
    strategyDesc: '曹军每 14s 结成「铁壁盾阵」(减免35%物理伤) 并齐射火箭灼烧我方前排建筑！',
    counterTip: '对策：诸葛亮【风】+ 周瑜【火】引爆密林火海，元素伤害无视铁壁物理减伤！',
    victoryRuleLabel: '🛡 守到斩将：斩杀【夏侯惇】并守住阵线',
    threeStarHint: '★★★ 条件：我城≥80% 且 斩杀夏侯惇'
  },
  changban: {
    name: '第三关 · 长坂坡突围',
    subtitle: '江岸激战：曹仁【八门金锁】高额减伤并派双翼虎豹骑抄袭后排，极度考验破甲与机动调度！',
    difficulty: '三星 · 险峻',
    strategyName: '⛓ 八门金锁·双翼钳击',
    strategyDesc: '每 15s 激活「八门金锁」(重装减伤45%)，同时在 1/5 路奇袭虎豹精骑直插我方后排！',
    counterTip: '对策：利用水雷感电与关羽/赵云破甲击碎金锁，高台远程与机动名将联防两翼！',
    victoryRuleLabel: '⚔ 斩将或速推敌营（速推最高★★）',
    threeStarHint: '★★★ 条件：我城≥80% 且 斩杀曹仁（速推敌营最高★★）'
  },
  chibi: {
    name: '第四关 · 赤壁总攻',
    subtitle: '终极史诗决战：曹军连环水师铁索护航+舰炮轰击我方防线，唯有合体火攻水雷方能破敌！',
    difficulty: '四星 · 史诗',
    strategyName: '⚓ 连环水师·舰炮齐射',
    strategyDesc: '每 14s 启动「铁索连舟」(水域免控护盾) 并齐射 3 发舰炮轰击我方建筑与前排！',
    counterTip: '对策：周瑜+诸葛亮【赤壁火船】与水雷感电对连环水师造成 +50% 破链爆发！',
    victoryRuleLabel: '⚔ 斩将或速推敌营（速推最高★★）',
    threeStarHint: '★★★ 条件：我城≥80% 且 击破曹操（速推敌营最高★★）'
  },
  guandu: {
    name: '第五关 · 官渡粮道',
    subtitle: '乌巢鏖战：战旗号令兵、重盾反箭兵与潜行火工兵齐出，固守粮道反破曹营！',
    difficulty: '四星 · 劲敌',
    strategyName: '🔥 官渡奇袭·特战压阵',
    strategyDesc: '敌军精锐特战编队协同冲阵，重盾抗箭、战旗增幅、火工兵直扑防线拒马！',
    counterTip: '对策：优先点杀战旗号令兵，用元素破重盾，用水系或眩晕拆解火工兵！',
    victoryRuleLabel: '⚔ 斩将或速推敌营（速推最高★★）',
    threeStarHint: '★★★ 条件：我城≥80% 且 斩杀本关主将（速推敌营最高★★）'
  },
  yiling: {
    name: '第六关 · 夷陵连营',
    subtitle: '七百里密林险谷：火攻油草纵横交错，特战军团全线施压，借势纵火破敌连营！',
    difficulty: '五星 · 绝境',
    strategyName: '🔥 夷陵连营·烈焰合围',
    strategyDesc: '高山险谷配大面积油草火阵，全特战精锐与统帅 Boss 连番猛攻！',
    counterTip: '对策：抢占山峰高台远程压制，及时破招打断 Boss 蓄力并引爆连环合体技！',
    victoryRuleLabel: '⚔ 斩将或速推敌营（速推最高★★）',
    threeStarHint: '★★★ 条件：我城≥80% 且 斩杀本关主将（速推敌营最高★★）'
  },
  sandbox: {
    name: '演武场 · 群雄会战',
    subtitle: '智将演武：敌军会实时洞察我方兵种比例并动态反制，自由检验最强阵容！',
    difficulty: '演武 · 智斗',
    strategyName: '🧠 智将动态反制',
    strategyDesc: '敌军每 15s 分析我方阵型：远程多则出重盾冲车，近战多则齐射连弩与绕后轻骑！',
    counterTip: '对策：均衡搭配前排盾将、远程输出与元素反应，勿单一兵种堆砌。',
    victoryRuleLabel: '🧠 演武试阵：自由配将并击溃双雄压阵',
    threeStarHint: '★★★ 条件：我城≥80% 且 击破演武双雄'
  },
  endless: {
    name: '无尽烽火 · 极限守关',
    subtitle: '无限波次阶梯狂飙！每3波切换敌军兵法并降临强化Boss，挑战人类极限！',
    difficulty: '无尽 · 修罗',
    strategyName: '🔥 兵法轮转·越战越勇',
    strategyDesc: '每 3 波轮换西凉奔袭→盾箭火雨→八门金锁→连环舰炮→智将反制，且敌军呈指数成长！',
    counterTip: '对策：尽早升4阶建筑叠加光环，灵活利用合体技与军医保持全员满状态。',
    victoryRuleLabel: '🔥 无尽守关：坚守最高波次刷新个人纪录',
    threeStarHint: '每 3 波轮换兵法并降临强化 Boss，突破最高波次！'
  },
  trial: {
    name: '神兵无双试炼 · 群雄 Boss 速通',
    subtitle: '全12名将满阶速战！连续迎战四大强化名将 Boss，神兵掉率翻倍、海量铜钱精铁！',
    difficulty: '试炼 · 高危',
    strategyName: '⚔ 群雄破阵连击',
    strategyDesc: '四大名将 Boss 轮番开启狂暴破阵与重甲护盾，需高频集火与连携爆发速通！',
    counterTip: '对策：点击敌方 Boss 锁定全军集火，攒满合体技一波斩杀！',
    victoryRuleLabel: '🔥 四连斩将：全军满阶速斩四大名将 Boss',
    threeStarHint: '速通四大 Boss 刷新最快通关时间，神兵掉率翻倍！'
  }
};

export function getCampaignText(
  id: CampaignId | string,
  locale: Locale = getLocale()
): CampaignLocaleText {
  const live = id === 'trial' ? TRIAL_CAMPAIGN : CAMPAIGNS.find((c) => c.id === id);
  const key = id as CampaignId;

  if (locale === 'en-US') {
    const en = CAMPAIGN_EN_TEXT[key];
    if (en) {
      return {
        ...en,
        victoryRuleLabel: live?.victoryRuleLabelEn || en.victoryRuleLabel,
        threeStarHint: live?.threeStarHintEn || en.threeStarHint
      };
    }
    if (live) {
      return {
        name: localizeRuntimeText(live.name),
        subtitle: localizeRuntimeText(live.subtitle),
        difficulty: localizeRuntimeText(live.difficulty),
        strategyName: localizeRuntimeText(live.strategyName ?? ''),
        strategyDesc: localizeRuntimeText(live.strategyDesc ?? ''),
        counterTip: localizeRuntimeText(live.counterTip ?? ''),
        victoryRuleLabel: live.victoryRuleLabelEn ?? localizeRuntimeText(live.victoryRuleLabelZh ?? ''),
        threeStarHint: live.threeStarHintEn ?? localizeRuntimeText(live.threeStarHintZh ?? '')
      };
    }
    return CAMPAIGN_EN_TEXT.hulao;
  }

  if (live) {
    const fb = CAMPAIGN_ZH_FALLBACK[key];
    return {
      name: live.name,
      subtitle: live.subtitle,
      difficulty: live.difficulty,
      strategyName: live.strategyName ?? fb?.strategyName ?? '',
      strategyDesc: live.strategyDesc ?? fb?.strategyDesc ?? '',
      counterTip: live.counterTip ?? fb?.counterTip ?? '',
      victoryRuleLabel: live.victoryRuleLabelZh ?? fb?.victoryRuleLabel ?? '',
      threeStarHint: live.threeStarHintZh ?? fb?.threeStarHint ?? ''
    };
  }
  return CAMPAIGN_ZH_FALLBACK[key] ?? CAMPAIGN_ZH_FALLBACK.hulao;
}

// ---------------------------------------------------------------------------
// 4. Legendary Gears (12 Three Kingdoms Relics)
// ---------------------------------------------------------------------------

export function getGearText(id: GearId, locale: Locale = getLocale()): GearLocaleText {
  if (locale === 'en-US') {
    return GEAR_EN_TEXT[id];
  }
  return getGearLocaleText(id, 'zh-CN');
}

export function getGearSlotLabel(slot: GearSlot, locale: Locale = getLocale()): string {
  return locale === 'en-US' ? GEAR_SLOT_LABELS_EN[slot] : GEAR_SLOT_LABELS[slot];
}

export function getGearRarityLabel(rarity: GearRarity, locale: Locale = getLocale()): string {
  return locale === 'en-US' ? GEAR_RARITY_LABELS_EN[rarity] : GEAR_RARITY_META[rarity].label;
}

export function formatLocalizedGearStats(def: GearDef, locale: Locale = getLocale()): string[] {
  return formatGearStats(def, locale);
}

// ---------------------------------------------------------------------------
// 5. Roguelike Stratagems (18 Total: 12 Core + 6 v4.0.0 Build-Defining)
// ---------------------------------------------------------------------------

const STRATAGEM_EN_TEXT: Record<string, StratagemLocaleText> = {
  wildfire_amp: {
    name: 'Chain Wildfire',
    tag: 'Elemental',
    desc: 'Wind + Fire [Wildfire] blast damage and explosion radius +40%.'
  },
  electro_bounce: {
    name: 'Sky-Split Lightning',
    tag: 'Elemental',
    desc: 'Water + Lightning [Electro-Chain] gains +2 bounces and +0.5s stun duration.'
  },
  steam_pierce: {
    name: 'Boiling Armor-Break',
    tag: 'Elemental',
    desc: 'Water + Fire [Scalding Steam] damage +45%; [Armor Break] adds +15% extra damage taken.'
  },
  double_barracks: {
    name: 'Swift Conscription',
    tag: 'Barracks',
    desc: 'All Marching Barracks train troops 30% faster; allied soldiers gain +20% ATK & DEF.'
  },
  grain_harvest: {
    name: 'Bumper Harvest',
    tag: 'Economy',
    desc: 'Instantly gain +110 Grain & +45 Iron; Granaries and Foundries produce +35% more.'
  },
  combo_charge: {
    name: 'United Resolve',
    tag: 'Combo Ult',
    desc: 'Combo Energy charges +40% faster, and all Grand Combo Ultimates deal +25% damage.'
  },
  assault_execute: {
    name: 'Vanguard Execution',
    tag: 'Assault',
    desc: 'Heroes in [Assault] stance gain +25% ATK and +30% critical strike damage.'
  },
  fortress_repair: {
    name: 'Fortify & Rebuild',
    tag: 'Citadel',
    desc: 'Instantly restore +350 Citadel HP and 50% HP to all buildings; all building Max HP +20%.'
  },
  tower_rapid: {
    name: 'Rapid Artillery',
    tag: 'Towers',
    desc: 'Repeater Towers and Thunder Trebuchets gain +25% attack speed and +15% damage.'
  },
  hero_rage: {
    name: 'Blazing Morale',
    tag: 'Hero Ult',
    desc: 'All heroes regenerate +4 Rage/sec; individual Hero Ultimate damage and healing +25%.'
  },
  outpost_mastery: {
    name: 'Beacon Dominance',
    tag: 'Outposts',
    desc: 'Midfield Beacon capture speed +60%; captured Beacons grant +50% bonus Grain & Iron.'
  },
  commander_haste: {
    name: 'Iron Discipline',
    tag: 'Commander',
    desc: '[Artillery Volley] and [Reinforce Vanguard] cooldowns -30%; damage & healing +30%.'
  },
  // 6 new v4.0.0 mechanical build-defining stratagems
  arrow_wind_infuse: {
    name: 'Gale-Tipped Volley',
    tag: 'Tower Tech',
    desc: 'Repeater Towers inflict [Wind] on every 2nd shot, enabling effortless Wildfire & Storm Vortex chains!'
  },
  barricade_thorns_blast: {
    name: 'Caltrop Shockwave',
    tag: 'Fortification',
    desc: 'Spiked Barricades emit an AoE stun shockwave every 6s under attack or upon breaking!'
  },
  hero_swap_shockwave: {
    name: 'Tactical Ambush Swap',
    tag: 'Mobility',
    desc: 'Hero reposition cooldown -65%; landing triggers an AoE knockback and inflicts [Armor Break]!'
  },
  ambush_vanguard: {
    name: 'Hidden Vanguard',
    tag: 'Reinforce',
    desc: 'Every wave start spawns 2 elite vanguard allies directly onto enemy lanes to disrupt formations!'
  },
  boss_hunter_bounty: {
    name: 'Warlord Bounty',
    tag: 'Boss Slayer',
    desc: '+25% damage against Bosses, and Boss Counter-Interrupt grain & Combo Energy rewards are doubled!'
  },
  elemental_chain_amp: {
    name: 'Five-Element Cascade',
    tag: 'Elemental',
    desc: 'Every elemental reaction unleashes bonus AoE splash damage and grants +6% extra Combo Energy!'
  }
};

const STRATAGEM_ZH_FALLBACK: Record<string, StratagemLocaleText> = {
  arrow_wind_infuse: {
    name: '风矢穿云',
    tag: '箭塔技改',
    desc: '连弩箭塔每第 2 次射击附带【风】标记，轻松联动火雷引爆元素反应！'
  },
  barricade_thorns_blast: {
    name: '铁蒺爆雷',
    tag: '城防技改',
    desc: '拒马鹿砦被击破或受击每 6 秒触发一次范围震荡冲击波并眩晕周围敌军！'
  },
  hero_swap_shockwave: {
    name: '奇兵换位',
    tag: '机动战术',
    desc: '武将换位冷却缩短 65%，落地瞬间触发范围击退并施加【破甲】！'
  },
  ambush_vanguard: {
    name: '伏兵奇袭',
    tag: '奇兵增援',
    desc: '每波开战时自动在敌路召出 2 名精锐伏兵前锋迎敌破阵！'
  },
  boss_hunter_bounty: {
    name: '擒贼赏金',
    tag: '斩将专精',
    desc: '对 Boss 伤害 +25%，且【破招打断】赏赐的粮草与战意翻倍！'
  },
  elemental_chain_amp: {
    name: '五行连环',
    tag: '元素爆发',
    desc: '每次触发五行元素反应追加范围溅射伤害，并额外回复 +6% 合体战意！'
  }
};

export function getStratagemText(id: string, locale: Locale = getLocale()): StratagemLocaleText {
  const live = STRATAGEM_POOL.find((s) => s.id === id);
  if (locale === 'en-US') {
    const en = STRATAGEM_EN_TEXT[id];
    if (en) return en;
    if (live) {
      return {
        name: localizeRuntimeText(live.name),
        tag: localizeRuntimeText(live.tag),
        desc: localizeRuntimeText(live.desc)
      };
    }
    return { name: id, tag: 'Tactic', desc: '' };
  }
  if (live) {
    return { name: live.name, tag: live.tag, desc: live.desc };
  }
  return STRATAGEM_ZH_FALLBACK[id] ?? { name: id, tag: '谋略', desc: '' };
}

// ---------------------------------------------------------------------------
// 6. Combo Ultimates (8 Hero Bond Combos)
// ---------------------------------------------------------------------------

export function getComboText(id: ComboId, locale: Locale = getLocale()): ComboLocaleText {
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

// ---------------------------------------------------------------------------
// 7. Endgame Challenges (6 Clutch Comeback Scenarios)
// ---------------------------------------------------------------------------

const ENDGAME_EN_TEXT: Record<EndgameChallengeId, EndgameLocaleText> = {
  bowang_100grain: {
    title: 'Clutch Trial · Bowang 100-Grain Stand',
    shortTitle: 'Bowang · 100-Grain Stand',
    hookLine: 'Only 35% Citadel HP & 100 Grain left — detonate [Fire at Red Cliffs] + [Wildfire] to turn the tide!',
    subtitle: 'Citadel at 35% HP with 100 Grain! Zhuge Liang & Zhou Yu are ready — ignite East Wind Wildfire to crush Xiahou Dun!'
  },
  hulao_lubu_clutch: {
    title: 'Clutch Trial · Hulao Razor-Edge Reversal',
    shortTitle: 'Hulao · Razor Reversal',
    hookLine: 'Citadel clinging to 18% HP! Unleash [Peach Garden Breaker] 3s invulnerability to slay Hua Xiong!',
    subtitle: '18% Citadel HP left! All three Peach Garden brothers are at full Rage — cast their invincible combo to shatter the cavalry!'
  },
  changban_zhaoyun_solo: {
    title: 'Clutch Trial · Changban Lone Rider',
    shortTitle: 'Changban · Lone Rider',
    hookLine: 'Surrounded at Changban Bridge! Trigger Zhao Yun [Seven-In, Seven-Out] + Electro-Chain to break the encirclement!',
    subtitle: 'Cao Ren pincers the riverbank! Lead Zhao Yun and Zhuge Liang in a razor-thin solo breakout!'
  },
  chibi_east_wind: {
    title: 'Clutch Trial · Red Cliffs East Wind',
    shortTitle: 'Red Cliffs · East Wind',
    hookLine: 'Cao Cao chained fleet at the gates! Borrow the East Wind and incinerate every warship in 15 seconds!',
    subtitle: 'Battleship Cao Cao closes on the shore! Unleash East Wind Inferno and watch the entire river erupt in flames!'
  },
  guandu_supply_raid: {
    title: 'Clutch Trial · Wuchao Grain Raid',
    shortTitle: 'Guandu · Wuchao Raid',
    hookLine: 'Cut off by elite Banner & Shield troops! Break their supply push and burn Wuchao in a sudden counter-strike!',
    subtitle: 'Low supplies against specialist vanguard waves — interrupt the Boss charge and counter-push to victory!'
  },
  xicheng_empty_fort_clutch: {
    title: 'Clutch Trial · Xicheng Empty Fort',
    shortTitle: 'Xicheng · Empty Fort',
    hookLine: 'One sliver of Citadel HP left! Hold the Empty Fort with Zhuge Liang elemental mastery for an impossible comeback!',
    subtitle: 'Against overwhelming odds at Xicheng Gate, chain Storm Vortex and Wildfire with split-second precision!'
  }
};

const ENDGAME_ZH_FALLBACK: Record<EndgameChallengeId, EndgameLocaleText> = {
  bowang_100grain: {
    title: '残局试炼 · 博望坡100粮守残城',
    shortTitle: '博望坡·100粮残城',
    hookLine: '仅剩 35% 血与 100 粮，用【火烧赤壁】+【烈焰燎原】极限翻盘！',
    subtitle: '主城仅剩 35% 血、100 粮！诸葛亮+周瑜就位，3 秒内引爆东风火海反杀夏侯惇！'
  },
  hulao_lubu_clutch: {
    title: '残局试炼 · 虎牢关丝血反杀',
    shortTitle: '虎牢关·丝血反杀',
    hookLine: '主城 18% 丝血危在旦夕！桃园三英无敌护盾反斩华雄铁骑！',
    subtitle: '主城仅剩 18% 丝血！桃园三兄弟满怒聚齐，一键【桃园破千军】3 秒无敌绝境翻盘！'
  },
  changban_zhaoyun_solo: {
    title: '残局试炼 · 长坂坡单骑护主',
    shortTitle: '长坂坡·单骑护主',
    hookLine: '重围困顿长坂桥！赵云【七进七出】配龙胆奇谋绝境突围！',
    subtitle: '曹仁虎豹骑双翼合围！以赵云与诸葛亮瞬间破阵斩将！'
  },
  chibi_east_wind: {
    title: '残局试炼 · 赤壁借东风焚连船',
    shortTitle: '赤壁·借东风焚连船',
    hookLine: '楼船曹操压岸在即！一键借东风引爆烈焰火海焚毁铁索连舟！',
    subtitle: '赤壁决胜 15 秒！周瑜+诸葛亮合体火船瞬间反推江面！'
  },
  guandu_supply_raid: {
    title: '残局试炼 · 官渡乌巢劫粮',
    shortTitle: '官渡·乌巢劫粮',
    hookLine: '粮道告急！精锐特战强攻之下破招斩将、奇袭劫粮大翻盘！',
    subtitle: '特战军团直逼大营，精准拆解火工兵与重盾反杀破敌！'
  },
  xicheng_empty_fort_clutch: {
    title: '残局试炼 · 西城丝血绝境反击',
    shortTitle: '西城·丝血绝境反击',
    hookLine: '城防危如累卵！诸葛亮空城奇谋引爆风雷火海绝境翻盘！',
    subtitle: '残血孤城独抗狂潮，妙用雷暴聚怪与烈焰燎原极限守城！'
  }
};

export function getEndgameText(
  id: EndgameChallengeId | string,
  locale: Locale = getLocale()
): EndgameLocaleText {
  const live = ENDGAME_CHALLENGES.find((c) => c.id === id);
  const key = id as EndgameChallengeId;
  if (locale === 'en-US') {
    const en = ENDGAME_EN_TEXT[key];
    if (en) return en;
    if (live) {
      return {
        title: localizeRuntimeText(live.title),
        shortTitle: localizeRuntimeText(live.shortTitle),
        hookLine: localizeRuntimeText(live.cpsHookLine),
        subtitle: localizeRuntimeText(live.subtitle)
      };
    }
    return ENDGAME_EN_TEXT.bowang_100grain;
  }
  if (live) {
    return {
      title: live.title,
      shortTitle: live.shortTitle,
      hookLine: live.cpsHookLine,
      subtitle: live.subtitle
    };
  }
  return ENDGAME_ZH_FALLBACK[key] ?? ENDGAME_ZH_FALLBACK.bowang_100grain;
}

// ---------------------------------------------------------------------------
// 8. Enemy Kinds, Terrains & Map Themes Helpers
// ---------------------------------------------------------------------------

const ENEMY_KIND_LABELS: Record<EnemyKind, { zh: string; en: string }> = {
  infantry: { zh: '敌军步卒', en: 'Enemy Footman' },
  archer: { zh: '敌军弓手', en: 'Enemy Archer' },
  cavalry: { zh: '西凉铁骑', en: 'Xiliang Cavalry' },
  ram: { zh: '重装冲车', en: 'Siege Ram' },
  banner_bearer: { zh: '战旗号令兵', en: 'War Banner Bearer' },
  shield_guard: { zh: '重盾反箭兵', en: 'Tower-Shield Guard' },
  fire_sapper: { zh: '潜行火工兵', en: 'Stealth Fire Sapper' },
  enemy_sky_kite: { zh: '魏军火鸢', en: 'Wei Sky War Kite' },
  boss_huaxiong: { zh: '猛将华雄', en: 'Warlord Hua Xiong' },
  boss_xiahoudun: { zh: '独眼夏侯惇', en: 'One-Eyed Xiahou Dun' },
  boss_caoren: { zh: '八门曹仁', en: 'Eight-Gates Cao Ren' },
  boss_caocao_ship: { zh: '楼船曹操', en: 'Battleship Cao Cao' }
};

export function getEnemyKindLabel(kind: EnemyKind, locale: Locale = getLocale()): string {
  const entry = ENEMY_KIND_LABELS[kind];
  if (!entry) return kind;
  return locale === 'en-US' ? entry.en : entry.zh;
}

const TERRAIN_EN_TEXT: Record<TerrainType, TerrainLocaleText> = {
  plain: {
    name: 'Open Plains',
    badge: 'Cavalry Domain',
    rules: [
      'Cavalry / Assault Zhao Yun / Assault Lu Bu: Move Speed +25%, Charge DMG +20%',
      'All buildings and heroes can deploy freely'
    ]
  },
  mountain: {
    name: 'Mountain Peak',
    badge: 'Ranged Highground · Blocks Path',
    rules: [
      'Ranged heroes, Repeater Towers & Trebuchets only (+2.0 tile range, +20% DMG, immune to melee)',
      'Blocks enemy movement to create natural chokepoints'
    ]
  },
  water: {
    name: 'River Shallows',
    badge: 'Counters Cavalry · Water/Lightning Boost',
    rules: [
      'Warships & Fireboats sail on water channels; battleships anchor at shore to bombard & disembark troops',
      'Cavalry wading in water: Speed -65%, ASPD -45%, ATK -40%; Siege Rams Speed -45%',
      'Water & Lightning attacks deal +30% DMG; Fireboats gain +25% speed'
    ]
  },
  grass_oil: {
    name: 'Oil-Grass Thicket',
    badge: 'Explosive Fire Zone',
    rules: [
      'Fire attacks deal +35% DMG and ignite persistent flames (Wind spreads fire to adjacent oil-grass)',
      'Cavalry crossing thickets suffer -20% Move Speed'
    ]
  },
  highland: {
    name: 'Stone Highland',
    badge: 'Range Advantage',
    rules: [
      'Ranged heroes, Arrow Towers & Trebuchets: Range +1.8 tiles, DMG +20%',
      'Melee defenders on highland gain 15% damage reduction'
    ]
  }
};

export function getTerrainText(
  terrain: TerrainType,
  locale: Locale = getLocale()
): TerrainLocaleText {
  if (locale === 'en-US') {
    return TERRAIN_EN_TEXT[terrain];
  }
  const meta = TERRAIN_META[terrain];
  return { name: meta.name, badge: meta.badge, rules: meta.rules };
}

const MAP_THEME_EN_TEXT: Record<MapTheme, MapThemeLocaleText> = {
  loess_pass: {
    name: 'Central Plains · Cavalry Pass',
    shortName: 'Central Pass',
    desc: 'Broad loess plains with flank highlands — Cavalry & charging heroes gain +25% speed and +20% charge DMG!'
  },
  mountain_valley: {
    name: 'Bowang Valley · Mountain Fire',
    shortName: 'Bowang Valley',
    desc: 'Steep peaks funnel enemies into oil-grass kill zones; ranged units on peaks gain +2 range & +20% DMG!'
  },
  yangtze_river: {
    name: 'Red Cliffs · Yangtze Waterway',
    shortName: 'Red Cliffs River',
    desc: 'Navigable Yangtze channel for Battleships & Fireboats; Water & Lightning combos surge +30% in damage!'
  },
  frontier_bastion: {
    name: 'Frontier Bastion · All-Terrain',
    shortName: 'Frontier Bastion',
    desc: 'Balanced mountains, river fords, oil-grass & highlands ideal for grand combined-arms warfare!'
  }
};

export function getMapThemeText(
  theme: MapTheme,
  locale: Locale = getLocale()
): MapThemeLocaleText {
  if (locale === 'en-US') {
    return MAP_THEME_EN_TEXT[theme];
  }
  const def = MAP_THEME_DEFS[theme];
  return { name: def.name, shortName: def.shortName, desc: def.desc };
}

// ---------------------------------------------------------------------------
// 9. Fast Runtime Combat Text Translator (O(1) passthrough in zh-CN!)
// ---------------------------------------------------------------------------

const CJK_REGEX = /[\u4e00-\u9fff]/;

const EXACT_RUNTIME_MAP: Record<string, string> = {
  // Elemental reactions (floating texts & combat logs)
  '烈焰燎原!': 'Wildfire!',
  '烈焰燎原！': 'Wildfire!',
  '烈焰燎原': 'Wildfire',
  '感电连锁!': 'Electro-Chain!',
  '感电连锁！': 'Electro-Chain!',
  '感电连锁': 'Electro-Chain',
  '滚烫蒸汽·破甲!': 'Scalding Steam · Armor Break!',
  '滚烫蒸汽·破甲！': 'Scalding Steam · Armor Break!',
  '滚烫蒸汽': 'Scalding Steam',
  '雷暴聚怪!': 'Storm Vortex!',
  '雷暴聚怪！': 'Storm Vortex!',
  '雷暴聚怪': 'Storm Vortex',
  '🔥 触发【烈焰燎原】引燃火海！': '🔥 Triggered [Wildfire] — Inferno Ignited!',
  '⚡ 触发【感电连锁】跨路麻痹！': '⚡ Triggered [Electro-Chain] — Cross-Lane Stun!',
  '💨 触发【滚烫蒸汽】破甲真伤！': '💨 Triggered [Scalding Steam] — Armor Break True DMG!',
  '🌪 触发【雷暴聚怪】震退敌阵！': '🌪 Triggered [Storm Vortex] — Knockback Shock!',

  // Boss interrupts & crits
  '破招打断': 'Counter-Interrupt',
  '元素破招': 'Elemental Interrupt',
  '炮火破招': 'Artillery Interrupt',
  '大招破招': 'Ultimate Interrupt',
  '合体破招': 'Combo Interrupt',
  '🔥 破链暴击!': '🔥 Chain-Break Crit!',
  '龙胆暴击!': 'Dragon Crit!',
  '五虎暴击!': 'Five Tigers Crit!',
  '神兵暴击!': 'Relic Crit!',
  '天下无双!': 'Peerless Might!',
  '倾国魅惑!': 'Bewitching Charm!',
  '无双闭月舞!': 'Peerless Moonlit Dance!',

  // Kill streaks & reaction streaks
  '⚔ 五连斩! +20粮 +8%战意': '⚔ 5-Kill Spree! +20G +8% Combo',
  '🔥 十连无双! +45粮 +15%战意': '🔥 10-Kill Rampage! +45G +15% Combo',
  '👑 十五连破阵无双! +75粮 +22%战意': '👑 15-Kill Unstoppable! +75G +22% Combo',
  '👑 十五连斩无双清场！赏赐 +75 粮草 / +22% 合体战意！':
    '👑 15-Kill Rampage Clear! Bounty +75 Grain / +22% Combo Energy!',
  '⚡ 三连奇谋 · 元素伤+15%!': '⚡ 3-Chain Tactician · Elem DMG +15%!',
  '🔥 五连破阵 · 元素+30% 全将增怒!': '🔥 5-Chain Breaker · Elem +30% & Team Rage!',

  // Common battle callouts & banners
  '布阵完毕': 'Formation Ready',
  '开始布阵': 'Deploy Forces',
  '准备开战': 'Prepare for Battle',
  '立即开战': 'Start Battle',
  '绝境逢生 · 城防复苏！': 'Last Stand · Citadel Restored!',
  '🔥 神兵无双试炼开启！': '🔥 Warlord Boss Trial Begins!',
  '🦅 天工火鸢升空!': '🦅 Sky War Kite Airborne!',
  '👷 +1 工程士兵!': '👷 +1 Engineer!',
  '💥 阻断修桥!': '💥 Bridge Repair Disrupted!',
  '🐕 营哨军犬巡逻护营！': '🐕 Guard Hound Patrolling Camp!',
  '🐕 汪！军犬嗅破伪装!': '🐕 Guard Hound Exposed Spy!',
  '🐕 军犬狂吠追击!': '🐕 Guard Hound Pursuing!',
  '👁 发现敌军斥候!': '👁 Enemy Scout Spotted!',
  '🔥 烽火箭塔显形!': '🔥 Watchtower Revealed Spy!',
  '⚠ 发现敌营细作!': '⚠ Enemy Spy Detected!',
  '⚔ 全军突击！向敌营压进！': '⚔ All-Out Charge! Advance on Enemy Camp!',
  '🛡 全军固守！稳筑铁壁防线！': '🛡 Hold the Line! Fortify Defense!',
  '🌟 合体战意已满 100%！部署名将即可释放无双大招！':
    '🌟 Combo Energy 100%! Deploy bonded heroes to unleash a Grand Combo!',
  '⚡ 合体战意与名将怒气尚未攒满，继续交锋蓄力！':
    '⚡ Combo Energy & Hero Rage not yet full — keep fighting to charge!',
  '⚡ 已解锁本局 3 倍速畅爽推关！': '⚡ 3x Battle Speed unlocked for this match!',
  '💰 急调军饷到位：+120粮 / +50铁，全体名将整备清零！':
    '💰 Emergency Supply arrived: +120G / +50I & all hero cooldowns reset!',
  '🌱 开垦沃土 +45粮/+15铁/+12钱': '🌱 Reclaimed Fertile Land +45G/+15I/+12C',
  '锚泊炮击!': 'Anchored Bombardment!',
  '水师登陆!': 'Naval Landing!'
};

const RUNTIME_PHRASE_MAP: Record<string, string> = {
  // Elemental reactions & kill streaks (longest first automatically via regex builder)
  '十五连斩无双清场': '15-Kill Rampage Clear',
  '十五连破阵无双': '15-Kill Unstoppable',
  '十连无双': '10-Kill Rampage',
  '五连斩': '5-Kill Spree',
  '烈焰燎原': 'Wildfire',
  '感电连锁': 'Electro-Chain',
  '滚烫蒸汽': 'Scalding Steam',
  '雷暴聚怪': 'Storm Vortex',
  '破招打断': 'Counter-Interrupt',
  '元素破招': 'Elemental Interrupt',
  '炮火破招': 'Artillery Interrupt',
  '大招破招': 'Ultimate Interrupt',
  '合体破招': 'Combo Interrupt',
  '破链暴击': 'Chain-Break Crit',
  '龙胆暴击': 'Dragon Crit',
  '五虎暴击': 'Five Tigers Crit',
  '神兵暴击': 'Relic Crit',
  '无双连携': 'Peerless Chain',

  // Bosses & Boss signature skills
  '楼船曹操': 'Battleship Cao Cao',
  '猛将华雄': 'Warlord Hua Xiong',
  '独眼夏侯惇': 'One-Eyed Xiahou Dun',
  '八门曹仁': 'Eight-Gates Cao Ren',
  '温酒破阵斩': 'Warm-Wine Cleave',
  '刚烈拔矢冲': 'Furious Arrow Charge',
  '八门金锁阵': 'Eight-Gates Lock',
  '八门金锁': 'Eight-Gates Lock',
  '横槊铁索炮': 'Chained Fleet Barrage',
  '猛将破阵吼': 'Warlord Breaker Roar',
  '华雄': 'Hua Xiong',
  '夏侯惇': 'Xiahou Dun',
  '曹仁': 'Cao Ren',

  // Specialist & regular enemies
  '战旗号令兵': 'War Banner Bearer',
  '重盾反箭兵': 'Tower-Shield Guard',
  '潜行火工兵': 'Stealth Fire Sapper',
  '魏军火鸢': 'Wei War Kite',
  '天工火鸢': 'Sky War Kite',
  '西凉铁骑': 'Xiliang Cavalry',
  '虎豹铁骑': 'Tiger-Leopard Cavalry',
  '虎豹精骑': 'Tiger-Leopard Cavalry',
  '虎豹骑': 'Tiger Cavalry',
  '重装冲车': 'Siege Ram',
  '青州锐士': 'Qingzhou Vanguard',
  '营哨军犬': 'Guard Hound',
  '轻骑斥候': 'Cavalry Scout',
  '密探步兵': 'Stealth Spy',
  '疑兵草人': 'Straw Decoy',

  // All 12 Heroes
  '诸葛亮': 'Zhuge Liang',
  '孙尚香': 'Sun Shangxiang',
  '刘备': 'Liu Bei',
  '关羽': 'Guan Yu',
  '张飞': 'Zhang Fei',
  '周瑜': 'Zhou Yu',
  '赵云': 'Zhao Yun',
  '曹操': 'Cao Cao',
  '郭嘉': 'Guo Jia',
  '吕布': 'Lu Bu',
  '貂蝉': 'Diao Chan',
  '黄忠': 'Huang Zhong',

  // All 8 Combos & Ultimate names
  '威震华夏·水淹七军': 'Deluge of Fancheng',
  '桃园破千军': 'Peach Garden Breaker',
  '东风焚赤壁': 'East Wind Inferno',
  '锦囊七进出': 'Seven-In Seven-Out Gambit',
  '虎豹奔雷': 'Tiger-Leopard Thunderbolt',
  '无双闭月舞': 'Peerless Moonlit Dance',
  '五虎震天威': "Five Tigers' Wrath",
  '火凤雷凰舞': 'Blazing Phoenix & Thunder',
  '桃园结义': 'Peach Garden Oath',
  '火烧赤壁': 'Fire at Red Cliffs',
  '水淹七军': 'Flood the Seven Armies',
  '龙胆奇谋': "Dragon's Gall & Wit",
  '魏武奇策': "Wei Overlord's Scheme",
  '英雄美人': 'Warlord & Beauty',
  '五虎上将': 'Five Tiger Generals',
  '江东豪杰': 'Heroes of Jiangdong',

  // All 6 Buildings
  '屯田粮仓': 'Field Granary',
  '铁匠工坊': 'Iron Foundry',
  '拒马鹿砦': 'Spiked Barricade',
  '连弩箭塔': 'Repeater Tower',
  '行军兵营': 'Marching Barracks',
  '霹雳抛石车': 'Thunder Trebuchet',

  // Chapters & Stages
  '虎牢关前哨': 'Hulao Pass Outpost',
  '博望坡火攻': 'Ambush at Bowang',
  '长坂坡突围': 'Breakout at Changban',
  '赤壁总攻': 'Grand Assault at Red Cliffs',
  '官渡粮道': 'Guandu Supply Lines',
  '夷陵连营': 'Yiling Connected Camps',
  '神兵无双试炼': 'Warlord Trial',
  '无尽烽火': 'Endless Watch',
  '演武场': 'Skirmish Arena',
  '虎牢关': 'Hulao Pass',
  '博望坡': 'Bowang Slope',
  '长坂坡': 'Changban',
  '赤壁': 'Red Cliffs',
  '官渡': 'Guandu',
  '夷陵': 'Yiling',
  '合肥逍遥津': 'Hefei Xiaoyao Ford',
  '陈仓铁壁': 'Chencang Bastion',
  '樊城水淹': 'Fancheng Flood',
  '西城空城': 'Xicheng Empty Fort',

  // Formations & Stances & Core Battle Terms
  '鱼鳞固守阵': 'Fish Scale Defense',
  '锋矢突击阵': 'Arrowhead Assault',
  '鹤翼包抄阵': 'Crane Wing Flank',
  '聚兵决战阵': 'Iron Square Rally',
  '全军突击': 'All-Out Charge',
  '全军固守': 'Hold the Line',
  '原地固守': 'Hold Position',
  '回防主城': 'Defend Citadel',
  '布阵完毕': 'Formation Ready',
  '开始布阵': 'Deploy Forces',
  '准备布阵': 'Deploy Forces',
  '绝境逢生': 'Last Stand Revival',
  '城防复苏': 'Citadel Restored',
  '敌营锁血': 'Enemy Camp Locked',
  '敌方大营': 'Enemy Camp',
  '敌军大营': 'Enemy Camp',
  '我方主城': 'Allied Citadel',
  '敌方主公': 'Enemy Sovereign',
  '我军主公': 'Allied Sovereign',
  '工程士兵': 'Engineer',
  '合体战意': 'Combo Energy',
  '合体大招': 'Grand Combo',
  '神兵掉率': 'Relic Drop Rate',
  '炮火齐射': 'Artillery Volley',
  '急援先锋': 'Reinforce Vanguard',
  '成功击破': 'Shattered',
  '成功拦截': 'Intercepted',
  '眩晕破甲': 'Stun & Armor Break',
  '正在蓄力': 'is charging',
  '蓄力绝技': 'Charged Ultimate',
  '蓄力': 'Charge',
  '打断': 'Interrupted',
  '破招': 'Counter-Interrupt',
  '破甲': 'Armor Break',
  '眩晕': 'Stun',
  '魅惑': 'Charm',
  '潮湿': 'Wet',
  '灼烧': 'Burn',
  '护盾': 'Shield',
  '反伤': 'Thorns',
  '暴击': 'Crit',
  '固守': 'Hold',
  '突击': 'Assault',
  '敌营': 'Enemy Camp',
  '主城': 'Citadel',
  '城防': 'Citadel',
  '神兵': 'Relic',
  '名将': 'Hero',
  '工匠': 'Artisan',
  '斥候': 'Scout',
  '细作': 'Spy',
  '粮草不足': 'Not enough Grain',
  '铁矿不足': 'Not enough Iron',
  '钱财不足': 'Not enough Coins',
  '粮草': 'Grain',
  '铁矿': 'Iron',
  '精铁': 'Refined Iron',
  '铜钱': 'Coins',
  '钱财': 'Coins',
  '战意': 'Combo',
  '怒气': 'Rage',
  '耐久': 'HP',
  '冷却': 'CD',
  '赏赐': 'Bounty',
  '并赏': '& Bounty',
  '全军': 'All Forces',
  '敌军': 'Enemies',
  '友军': 'Allies',
  '建筑': 'Buildings',
  '升级': 'Upgrade',
  '升阶': 'Upgrade',
  '建造': 'Build',
  '修复': 'Repair',
  '回血': 'Heal',
  '恢复': 'Restored',
  '撤退': 'Retreat',
  '集火': 'Focus-Fire',
  '督战': 'Commands',
  '压境': 'Advances',
  '来袭': 'Incoming',
  '斩杀': 'Slay',
  '阵亡': 'Fallen',
  '已撤销': 'Undid',
  '返还': 'Refunded',
  '全额': 'Full'
};

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const PHRASE_REGEX = new RegExp(
  Object.keys(RUNTIME_PHRASE_MAP)
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp)
    .join('|'),
  'g'
);

const STRUCTURAL_RULES: ReadonlyArray<[RegExp, string]> = [
  [/无尽第\s*(\d+)\s*波[：:]\s*/g, 'Endless Wave $1: '],
  [/试炼第\s*(\d+)\s*阵[：:]\s*/g, 'Trial Round $1: '],
  [/第\s*(\d+)\s*波[：:]\s*/g, 'Wave $1: '],
  [/第\s*(\d+)\s*波/g, 'Wave $1'],
  [/第\s*(\d+)\s*关\s*[·・]\s*/g, 'Ch.$1 · '],
  [/第\s*(\d+)\s*路/g, 'Lane $1'],
  [/第\s*(\d+)\s*列/g, 'Col $1'],
  [/第\s*(\d+)\s*编队/g, 'Squad $1'],
  [/阶段\s*(\d+)/g, 'Phase $1'],
  [/破招\s*-(\d+)/g, 'Interrupt -$1'],
  [/破甲\s*-(\d+)/g, 'Armor Break -$1'],
  [/暴击!?\s*-(\d+)/g, 'CRIT -$1'],
  [/合体技\s*[·・]\s*/g, 'Combo Ult · '],
  [/无双连携\s*×(\d+)/g, 'Peerless Chain ×$1'],
  [/([+-]?\d+)\s*粮草/g, '$1 Grain'],
  [/([+-]?\d+)\s*粮/g, '$1G'],
  [/([+-]?\d+)\s*铁矿/g, '$1 Iron'],
  [/([+-]?\d+)\s*精铁/g, '$1 Refined Iron'],
  [/([+-]?\d+)\s*铁/g, '$1I'],
  [/([+-]?\d+)\s*(?:铜钱|钱财|钱)/g, '$1C'],
  [/([+-]?\d+%?)\s*合体战意/g, '$1 Combo'],
  [/([+-]?\d+%?)\s*战意/g, '$1 Combo'],
  [/([+-]?\d+(?:\.\d+)?)\s*秒/g, '$1s'],
  [/(\d+)\s*名将/g, '$1 Heroes'],
  [/(\d+)\s*单位/g, '$1 Units'],
  [/(\d+)\s*精兵/g, '$1 Troops']
];

/**
 * Fast runtime translator for dynamic combat banners, toasts, and floating callouts.
 * - O(1) immediate passthrough when locale is `zh-CN` (or input contains no CJK characters).
 * - Uses exact lookup for hot 60fps floating callouts, followed by structural regex & single-pass phrase dictionary.
 */
export function localizeRuntimeText(text: string): string {
  if (!text || getLocale() !== 'en-US') return text;
  if (!CJK_REGEX.test(text)) return text;

  const exact = EXACT_RUNTIME_MAP[text];
  if (exact) return exact;

  let out = text;
  for (let i = 0; i < STRUCTURAL_RULES.length; i++) {
    const [pattern, replacement] = STRUCTURAL_RULES[i];
    out = out.replace(pattern, replacement);
  }

  out = out.replace(PHRASE_REGEX, (match) => {
    const rep = RUNTIME_PHRASE_MAP[match];
    return rep ? ` ${rep} ` : match;
  });

  // Normalize remaining standalone resource shorthands & CJK punctuation cleanly
  out = out
    .replace(/([/+])粮\b/g, '$1Grain')
    .replace(/([/+])铁\b/g, '$1Iron')
    .replace(/([/+])钱\b/g, '$1Coins')
    .replace(/【/g, ' [')
    .replace(/】/g, '] ')
    .replace(/「/g, ' "')
    .replace(/」/g, '" ')
    .replace(/（/g, ' (')
    .replace(/）/g, ') ')
    .replace(/：/g, ': ')
    .replace(/，/g, ', ')
    .replace(/！/g, '! ')
    .replace(/。/g, '. ')
    .replace(/、/g, ', ')
    .replace(/\s+([,.:;!?)\]])/g, '$1')
    .replace(/([(\[])\s+/g, '$1')
    .replace(/\s*\/\s*/g, '/')
    .replace(/([!?;,])([A-Za-z0-9\[])/g, '$1 $2')
    .replace(/:([A-Za-z\[])/g, ': $1')
    .replace(/\.([A-Za-z\[])/g, '. $1')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return out;
}

export { GEAR_DEFS };
