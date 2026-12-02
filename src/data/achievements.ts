export type AchievementCategory =
  | 'campaign'
  | 'tactics'
  | 'development'
  | 'siege'
  | 'mastery';

export type AchievementRarity = 'bronze' | 'silver' | 'gold' | 'legendary';

export interface AchievementDef {
  id: string;
  steamApiName: string;
  category: AchievementCategory;
  rarity: AchievementRarity;
  points: number;
  icon: string;
  nameZh: string;
  nameEn: string;
  descZh: string;
  descEn: string;
  secret?: boolean;
  targetValue?: number;
}

/**
 * 24 commercial Steam-ready achievements covering Campaign, Tactics & Combat,
 * Development / Formations / Espionage, Historical Siege, and Mastery / Armory.
 * All icons strictly use BMP / classic Unicode (< U+1FA00) for zero-tofu cross-OS rendering.
 */
export const ACHIEVEMENT_DEFS: readonly AchievementDef[] = [
  // === Campaign (5) ===
  {
    id: 'first_victory',
    steamApiName: 'ACH_FIRST_VICTORY',
    category: 'campaign',
    rarity: 'bronze',
    points: 10,
    icon: '🏆',
    nameZh: '初战告捷',
    nameEn: 'First Victory',
    descZh: '在任意模式中赢得首场战役胜利。',
    descEn: 'Win your first battle in any game mode.'
  },
  {
    id: 'hulao_clear',
    steamApiName: 'ACH_HULAO_CLEAR',
    category: 'campaign',
    rarity: 'bronze',
    points: 15,
    icon: '⚔',
    nameZh: '虎牢破阵',
    nameEn: 'Gate of Hulao',
    descZh: '通关第一关「虎牢关前哨」，击退西凉铁骑与华雄。',
    descEn: 'Clear Stage 1: Hulao Pass Outpost and defeat Hua Xiong.'
  },
  {
    id: 'chibi_clear',
    steamApiName: 'ACH_CHIBI_CLEAR',
    category: 'campaign',
    rarity: 'silver',
    points: 25,
    icon: '🔥',
    nameZh: '火烧赤壁',
    nameEn: 'Inferno at Red Cliffs',
    descZh: '通关第四关「赤壁总攻」，大破曹军连环战船。',
    descEn: 'Clear Stage 4: Grand Assault at Red Cliffs and shatter the northern fleet.'
  },
  {
    id: 'three_stars_all',
    steamApiName: 'ACH_THREE_STARS_ALL',
    category: 'campaign',
    rarity: 'gold',
    points: 50,
    icon: '★',
    nameZh: '三国全盛',
    nameEn: 'Three-Star Tactician',
    descZh: '四大主线战役（虎牢、博望、长坂、赤壁）全部达成三星评价。',
    descEn: 'Earn 3 stars on all four main campaign stages.'
  },
  {
    id: 'flawless_citadel',
    steamApiName: 'ACH_FLAWLESS_CITADEL',
    category: 'campaign',
    rarity: 'gold',
    points: 40,
    icon: '🏰',
    nameZh: '固若金汤',
    nameEn: 'Unbroken Citadel',
    descZh: '主城耐久保持 100% 毫发无损赢得一场胜利。',
    descEn: 'Win a battle with 100% Citadel HP remaining.'
  },

  // === Tactics & Combat (5) ===
  {
    id: 'elemental_spark',
    steamApiName: 'ACH_ELEMENTAL_SPARK',
    category: 'tactics',
    rarity: 'bronze',
    points: 15,
    icon: '⚡',
    nameZh: '五行初鸣',
    nameEn: 'Elemental Spark',
    descZh: '累计触发 10 次五行元素联动反应。',
    descEn: 'Trigger 10 cumulative elemental reactions.',
    targetValue: 10
  },
  {
    id: 'elemental_master',
    steamApiName: 'ACH_ELEMENTAL_MASTER',
    category: 'tactics',
    rarity: 'gold',
    points: 40,
    icon: '🌟',
    nameZh: '天地奇谋',
    nameEn: 'Master of Elements',
    descZh: '累计触发 100 次五行元素联动反应。',
    descEn: 'Trigger 100 cumulative elemental reactions.',
    targetValue: 100
  },
  {
    id: 'combo_debut',
    steamApiName: 'ACH_COMBO_DEBUT',
    category: 'tactics',
    rarity: 'bronze',
    points: 15,
    icon: '💥',
    nameZh: '义结金兰',
    nameEn: 'First Grand Combo',
    descZh: '在战场上首次施放武将羁绊合体技。',
    descEn: 'Unleash your first Hero Bond Grand Combo in battle.'
  },
  {
    id: 'combo_virtuoso',
    steamApiName: 'ACH_COMBO_VIRTUOSO',
    category: 'tactics',
    rarity: 'silver',
    points: 30,
    icon: '🎯',
    nameZh: '绝代双骄',
    nameEn: 'Combo Virtuoso',
    descZh: '累计施放 10 次武将羁绊合体技。',
    descEn: 'Unleash 10 cumulative Hero Bond Grand Combos.',
    targetValue: 10
  },
  {
    id: 'slayer_500',
    steamApiName: 'ACH_SLAYER_500',
    category: 'tactics',
    rarity: 'silver',
    points: 35,
    icon: '🗡',
    nameZh: '万人敌',
    nameEn: 'Five Hundred Slain',
    descZh: '累计歼灭 500 名敌军将士。',
    descEn: 'Defeat 500 enemy troops across all battles.',
    targetValue: 500
  },

  // === Development, Formations & Espionage (5) ===
  {
    id: 'dev_first_win',
    steamApiName: 'ACH_DEV_FIRST_WIN',
    category: 'development',
    rarity: 'silver',
    points: 25,
    icon: '🚩',
    nameZh: '屯田兴邦',
    nameEn: 'Rising Warlord',
    descZh: '在「发展争霸」双基地沙盘模式中攻陷敌营赢得胜利。',
    descEn: 'Conquer the rival citadel in Dual-Base Development Mode.'
  },
  {
    id: 'crane_flank',
    steamApiName: 'ACH_CRANE_FLANK',
    category: 'development',
    rarity: 'bronze',
    points: 15,
    icon: '🦅',
    nameZh: '鹤翼奇阵',
    nameEn: 'Crane Wing Formation',
    descZh: '在发展争霸模式中切换并运用三国古阵法指挥三军。',
    descEn: 'Deploy a Three Kingdoms ancient formation in Development Mode.'
  },
  {
    id: 'master_scout',
    steamApiName: 'ACH_MASTER_SCOUT',
    category: 'development',
    rarity: 'silver',
    points: 25,
    icon: '👁',
    nameZh: '知彼知己',
    nameEn: 'Master Scout',
    descZh: '派出斥候细作深入迷雾敌营并传回核实军情。',
    descEn: 'Infiltrate enemy territory with scouts and retrieve verified intelligence.'
  },
  {
    id: 'counter_spy',
    steamApiName: 'ACH_COUNTER_SPY',
    category: 'development',
    rarity: 'silver',
    points: 25,
    icon: '🐕',
    nameZh: '瓮中捉鳖',
    nameEn: 'Counter-Intelligence',
    descZh: '军犬哨所识破并擒获潜入我方阵地的敌方细作。',
    descEn: 'Catch an infiltrating enemy spy using your guard hounds.'
  },
  {
    id: 'mixed_arms',
    steamApiName: 'ACH_MIXED_ARMS',
    category: 'development',
    rarity: 'bronze',
    points: 15,
    icon: '📯',
    nameZh: '三军用命',
    nameEn: 'Combined Arms',
    descZh: '下达兵种快捷军令或竖立集结战旗协同调兵遣将。',
    descEn: 'Issue a custom troop quick command or place a rally war banner.'
  },

  // === Historical Siege (4) ===
  {
    id: 'siege_hefei',
    steamApiName: 'ACH_SIEGE_HEFEI',
    category: 'siege',
    rarity: 'silver',
    points: 30,
    icon: '🐎',
    nameZh: '威震逍遥津',
    nameEn: 'Terror of Xiaoyao Ford',
    descZh: '在历史名城攻防「合肥之战」中夺取胜利。',
    descEn: 'Win the Historical Siege of Hefei (215 AD).'
  },
  {
    id: 'siege_chencang',
    steamApiName: 'ACH_SIEGE_CHENCANG',
    category: 'siege',
    rarity: 'silver',
    points: 30,
    icon: '🏯',
    nameZh: '陈仓铁壁',
    nameEn: 'Iron Wall of Chencang',
    descZh: '在历史名城攻防「陈仓保卫战」中夺取胜利。',
    descEn: 'Win the Historical Siege of Chencang (228 AD).'
  },
  {
    id: 'siege_fancheng',
    steamApiName: 'ACH_SIEGE_FANCHENG',
    category: 'siege',
    rarity: 'silver',
    points: 30,
    icon: '🌊',
    nameZh: '水淹七军',
    nameEn: 'Flood of Fancheng',
    descZh: '在历史名城攻防「樊城水战」中夺取胜利。',
    descEn: 'Win the Historical Siege of Fancheng (219 AD).'
  },
  {
    id: 'siege_empty_fort',
    steamApiName: 'ACH_SIEGE_EMPTY_FORT',
    category: 'siege',
    rarity: 'gold',
    points: 45,
    icon: '🎵',
    nameZh: '空城退敌',
    nameEn: 'Empty Fort Stratagem',
    descZh: '在「西城空城计」中令司马懿疑心满额退兵或成功通关西城。',
    descEn: 'Drive Sima Yi to retreat at 100% suspicion or clear the Xicheng siege.',
    secret: true
  },

  // === Mastery & Armory (5) ===
  {
    id: 'endless_wave_10',
    steamApiName: 'ACH_ENDLESS_WAVE_10',
    category: 'mastery',
    rarity: 'gold',
    points: 40,
    icon: '♾',
    nameZh: '烽火不息',
    nameEn: 'Endless Watch',
    descZh: '在无尽烽火模式中坚守至第 10 波及以上。',
    descEn: 'Survive to Wave 10 or beyond in Endless Watch mode.',
    targetValue: 10
  },
  {
    id: 'trial_clear',
    steamApiName: 'ACH_TRIAL_CLEAR',
    category: 'mastery',
    rarity: 'silver',
    points: 30,
    icon: '🎖',
    nameZh: '无双登顶',
    nameEn: 'Trial Champion',
    descZh: '通关神兵无双试炼，击败连战群雄首领。',
    descEn: 'Complete the Warlord Boss Trial.'
  },
  {
    id: 'trial_speedrun',
    steamApiName: 'ACH_TRIAL_SPEEDRUN',
    category: 'mastery',
    rarity: 'legendary',
    points: 60,
    icon: '⏱',
    nameZh: '兵贵神速',
    nameEn: 'Lightning Conquest',
    descZh: '在 150 秒内速通神兵无双试炼。',
    descEn: 'Clear the Warlord Boss Trial in under 150 seconds.',
    targetValue: 150
  },
  {
    id: 'armory_collector',
    steamApiName: 'ACH_ARMORY_COLLECTOR',
    category: 'mastery',
    rarity: 'gold',
    points: 45,
    icon: '💎',
    nameZh: '神兵谱',
    nameEn: 'Armory Collector',
    descZh: '在神兵宝库中收藏至少 8 件三国神兵秘宝。',
    descEn: 'Collect at least 8 Divine Relics in the Armory.',
    targetValue: 8
  },
  {
    id: 'overlord_conqueror',
    steamApiName: 'ACH_OVERLORD_CONQUEROR',
    category: 'mastery',
    rarity: 'legendary',
    points: 60,
    icon: '👑',
    nameZh: '霸主天下',
    nameEn: 'Overlord Conqueror',
    descZh: '在「霸主」最高难度下赢得任意一场战役胜利。',
    descEn: 'Win any battle on Overlord (Hard) difficulty.'
  }
] as const;

export const ACHIEVEMENT_MAP: Record<string, AchievementDef> = Object.fromEntries(
  ACHIEVEMENT_DEFS.map((def) => [def.id, def])
);

export const TOTAL_ACHIEVEMENT_POINTS: number = ACHIEVEMENT_DEFS.reduce(
  (sum, def) => sum + def.points,
  0
);

export function getAchievementDef(id: string): AchievementDef | undefined {
  return ACHIEVEMENT_MAP[id];
}

export function getAchievementsByCategory(category: AchievementCategory): AchievementDef[] {
  return ACHIEVEMENT_DEFS.filter((def) => def.category === category);
}
