import { ACHIEVEMENT_MAP } from '../data/achievements';
import {
  ArtisanHireCost,
  BUILDING_DEFS,
  BuildingTierSpec,
  BuildingUpgradeCost,
  DifficultyMode,
  getArtisanHireCost,
  getBuildingTierSpec,
  getDifficultyConfig,
  getNextUpgradeSpec,
  MAX_ARTISAN_COUNT,
  MAX_BUILDING_LEVEL
} from '../data/buildings';
import {
  ALL_HERO_IDS,
  CAMPAIGNS,
  MAIN_STORY_CAMPAIGN_IDS,
  MAP_THEME_DEFS,
  TRIAL_CAMPAIGN
} from '../data/campaigns';
import {
  generateDevBattleMap,
  isDevMapArchetypeId,
  isTilePassableForGround,
  randomDevMapSeed,
  swapDevMapSpawnsForGuest
} from '../data/devMapGenerator';
import { COMBO_DEFS } from '../data/combos';
import { ENDGAME_CHALLENGES, getEndgameChallenge } from '../data/endgameChallenges';
import { HERO_DEFS } from '../data/heroes';
import type { EndgameChallengeId } from '../platform/wxBridge';
import {
  getSiegeScenario,
  isSiegeRole,
  isSiegeScenarioId,
  SiegeRole,
  SiegeScenarioId,
  SiegeTacticKind
} from '../data/siegeScenarios';
import { STRATAGEM_POOL } from '../data/stratagems';
import { platformEnv } from '../platform/env';
import {
  AchievementDef,
  ActiveStrategyInfo,
  ActiveWorldEvent,
  AllyUnit,
  ArmySelectClassId,
  ArtisanWorker,
  BattleLogEntry,
  BridgeInstance,
  BuildingId,
  BuildingInstance,
  BuildingTier,
  CampaignDef,
  CampaignId,
  CampaignStarBreakdown,
  CavalryOrder,
  ComboDef,
  ComboId,
  CommanderSkillId,
  ConcreteDevMapArchetype,
  CounterReconSnapshot,
  DevGeneratedMap,
  DevMapArchetypeId,
  DevVictoryBriefing,
  DiplomaticFactionId,
  DisplaySettings,
  EarlyWaveStatus,
  EmoteBannerState,
  EnemyAiRole,
  EnemyInstance,
  EnemyKind,
  EnemyStrategyId,
  FactionDependencyLink,
  FactionMandateState,
  FlyingCapInfo,
  FogLevel,
  FormationPresetId,
  GameMode,
  GrainOrb,
  GranaryCapInfo,
  GuardHoundUnit,
  HeroHealInfo,
  HeroId,
  HeroInstance,
  InfantryOrder,
  InspectSelection,
  MandatePickerOption,
  MapTheme,
  MarchWaypointEffect,
  MutualReconStatus,
  MvpHeroSummary,
  NextWavePreview,
  PlacementSelection,
  PlayerBaseReconStatus,
  Projectile,
  RadarPing,
  RangedOrder,
  ReactionKind,
  RivalBaseBuildingSnap,
  RivalBaseHeroSnap,
  RivalBaseSnapshot,
  RivalBuildingInstance,
  RivalDecoyInstance,
  RivalHeroInstance,
  SiegeHudInfo,
  SovereignStatus,
  SovereignUnit,
  SpawnCornerId,
  SpyIntelReport,
  SpyKind,
  SpyUnit,
  StatusEffect,
  StrategicOutpost,
  StratagemDef,
  SupplyCrate,
  TileState,
  TroopClassId,
  TroopClassQuickConfig,
  TroopClassRuntimeState,
  TroopClassSummary,
  TroopOrder,
  TroopQuickActionKind,
  TutorialHint,
  UndoBuildInfo,
  VoidTerrainKind,
  WaveDef,
  WorldEventId
} from '../types';
import { getLocale, t } from '../i18n';
import { sound } from './audio';
import {
  AI_WOUNDED_HERO_HP_RATIO,
  ALL_WORLD_EVENT_IDS,
  assignDistinctMandates,
  BASE_GRANARY_CAP,
  BRIDGE_DEFAULT_HP,
  BRIDGE_REPAIR_GRAIN,
  BRIDGE_REPAIR_IRON,
  buildDevVictoryBriefing,
  buildFactionDependencies,
  computeAiGranaryCap,
  computeDevClockRate,
  computeFactionPopCap,
  computeFactionPopulation,
  computeFlyingCapInfo,
  computeGranaryCapInfo,
  createActiveWorldEvent,
  DIPLOMACY_CONFIG,
  evaluateThreatenedBridge,
  getDevPhaseInfo,
  isMandatePickerOption,
  isWorldEventId,
  MANDATE_DEFS,
  MAX_FLYING_UNITS_PER_SIDE,
  MAX_SYMMETRIC_GUARD_HOUNDS,
  MIN_DEV_VICTORY_SEC,
  RivalGrandStrategyAI,
  SKY_KITE_GRAIN,
  SKY_KITE_IRON
} from './rivalAi';
import { applyElementalStatus, ReactionContext } from './elements';
import { VfxPool } from './particles';
import {
  canAffordRaid,
  ClientCommand,
  CommanderStrikeKind,
  createCommanderStrikeCommand,
  createDefaultRivalState,
  createDiplomacyActionCommand,
  createEmoteCommand,
  createMandateSyncCommand,
  createSendRaidCommand,
  createSiegeShockwaveCommand,
  DevelopmentEra,
  EmoteId,
  getPvpAmbientWave,
  isMapTheme,
  isOnlinePvpMode,
  isPvpEmoteId,
  isPvpMode,
  PeerStateSync,
  PVP_ARENA_CONFIG,
  PVP_EMOTES,
  PVP_EMOTE_MAP,
  PvpAiCommander,
  PvpEmoteId,
  PvpMode,
  RAID_DEFS,
  RaidUnitId,
  sanitizePeerLordName
} from './pvpProtocol';
import {
  BattleLootSummary,
  DEFAULT_PLAYER_LORD_NAME_EN,
  DEFAULT_PLAYER_LORD_NAME_ZH,
  evaluateSaveAchievements,
  getDisplaySettings,
  recordCareerStat,
  sanitizePlayerLordName,
  saveDisplaySettings,
  saveStore,
  unlockAchievement
} from './storage';
import {
  computeCampaignStarBreakdown,
  computeFoundryDropBonusPct,
  computeSettlementDifficultyTier,
  computeTrialScore,
  sweepBattlefieldSpoils
} from './systems/settlement';
import {
  buildNextWavePreview,
  buildWavePendingSpawns,
  computeWaveDelayShift,
  generateEndlessWaveDef
} from './systems/waveSpawner';
import { ProjectilePool, ProjectileSpawnSpec } from './systems/projectilePool';
import {
  computeBossInterruptRewards,
  getBossChargeSkillSpec
} from './systems/bossMechanics';

const RANGED_HERO_IDS = new Set<HeroId>([
  'zhugeliang',
  'zhouyu',
  'guojia',
  'diaochan',
  'huangzhong',
  'sunshangxiang'
]);
const CAVALRY_HERO_IDS = new Set<HeroId>(['zhaoyun', 'lubu']);
const RANGED_BUILDING_IDS = new Set<BuildingId>(['arrow_tower', 'trebuchet']);

export const VIEW_W = 1280;
export const VIEW_H = 560;
export const WORLD_W = 2080;
export const STAGE_W = VIEW_W;
export const STAGE_H = VIEW_H;
export const ROWS = 5;
export const COLS = 15;
export const GRID_X = 228;
export const GRID_Y = 30;
export const CELL_W = 104;
export const CELL_H = 100;
export const ENEMY_FORTRESS_X = GRID_X + COLS * CELL_W + 26; // 1814
export const ENEMY_SPAWN_X = GRID_X + COLS * CELL_W + 48; // 1836
export const PLAYER_CITADEL_X = 208;

// ==================== v2.9 Per-Unit-Class Quick Commands, Custom Hotkeys & Battle Formations ====================
export const TROOP_SAFE_HOTKEYS = ['T', 'Y', 'O', 'L', 'F4', 'F5', 'F6'] as const;

export const TROOP_CLASS_META: Record<
  TroopClassId,
  { label: string; shortLabel: string; icon: string; color: string; orders: TroopOrder[] }
> = {
  cavalry: {
    label: '铁骑军',
    shortLabel: '骑兵',
    icon: '🐎',
    color: '#ff8a4c',
    orders: ['rally', 'flank', 'charge', 'retreat']
  },
  infantry: {
    label: '重步营',
    shortLabel: '步兵',
    icon: '🛡',
    color: '#4ee09c',
    orders: ['hold', 'rally', 'advance', 'retreat']
  },
  ranged: {
    label: '弓弩炮',
    shortLabel: '远程',
    icon: '🏹',
    color: '#58d6ff',
    orders: ['snipe_boss', 'volley', 'protect_flank']
  }
};

export const TROOP_ORDER_META: Record<
  TroopOrder,
  { label: string; shortLabel: string; icon: string; desc: string }
> = {
  rally: {
    label: '集结待命',
    shortLabel: '集结',
    icon: '🚩',
    desc: '向集结旗聚拢成阵，原地整补回血并阻击近敌'
  },
  flank: {
    label: '侧翼绕袭',
    shortLabel: '绕袭',
    icon: '🦅',
    desc: '绕行敌军薄弱翼侧（自动避水），移速+22%，首击+18%突袭伤害'
  },
  charge: {
    label: '铁骑冲锋',
    shortLabel: '冲锋',
    icon: '⚡',
    desc: '全速压向敌营，移速+18%，对敌方建筑与主城伤害+15%'
  },
  retreat: {
    label: '回防本营',
    shortLabel: '回防',
    icon: '↩',
    desc: '高速回撤至我方粮仓主营一线护卫，阻截袭营敌兵'
  },
  hold: {
    label: '列阵固守',
    shortLabel: '固守',
    icon: '🛡',
    desc: '推进至集结阵线止步固守，承伤-28%且每秒回血+4'
  },
  advance: {
    label: '推进强攻',
    shortLabel: '推进',
    icon: '⚔',
    desc: '整营压境强攻敌阵，攻击力+12%'
  },
  snipe_boss: {
    label: '点杀斩将',
    shortLabel: '斩将',
    icon: '🎯',
    desc: '优先集火 Boss、冲车与敌将，对其伤害+15%'
  },
  volley: {
    label: '齐射压制',
    shortLabel: '齐射',
    icon: '🔥',
    desc: '远程名将、箭塔与抛石车全速齐射，攻击速度+18%'
  },
  protect_flank: {
    label: '护翼阻敌',
    shortLabel: '护翼',
    icon: '🌊',
    desc: '优先拦截最靠近我方城墙的敌军，并施加短暂减速牵制'
  }
};

export interface TroopQuickActionOption {
  kind: TroopQuickActionKind;
  label: string;
  shortLabel: string;
  desc: string;
}

export const TROOP_QUICK_ACTION_OPTIONS: Record<TroopClassId, TroopQuickActionOption[]> = {
  cavalry: [
    {
      kind: 'toggle_charge_rally',
      label: '冲锋 / 集结切换',
      shortLabel: '冲/集',
      desc: '一键在【铁骑冲锋】与【集结待命】之间往返切换'
    },
    {
      kind: 'flank_weak_lane',
      label: '侧翼绕袭弱路',
      shortLabel: '绕弱路',
      desc: '立即令铁骑绕行敌方最薄弱战线并发动首击突袭'
    },
    {
      kind: 'rally_at_flag',
      label: '驰援集结旗',
      shortLabel: '赴旗',
      desc: '召集全部骑兵迅速靠拢至骑兵集结旗整补'
    },
    {
      kind: 'retreat_defend',
      label: '急撤回防本营',
      shortLabel: '回防',
      desc: '全速回撤至西营护卫粮仓与主城'
    },
    {
      kind: 'select_and_focus',
      label: '选中并聚焦骑将',
      shortLabel: '选骑将',
      desc: '一键选中己方骑战名将并将视角移至前锋位置'
    },
    {
      kind: 'cast_class_skills',
      label: '齐放骑将大招',
      shortLabel: '骑大招',
      desc: '立即释放所有已满怒骑战名将的专属必杀技'
    }
  ],
  infantry: [
    {
      kind: 'toggle_hold_advance',
      label: '固守 / 推进切换',
      shortLabel: '守/推',
      desc: '一键在【列阵固守】与【推进强攻】之间往返切换'
    },
    {
      kind: 'rally_at_flag',
      label: '聚兵至集结旗',
      shortLabel: '赴旗',
      desc: '调动全图步兵向步兵集结旗合拢组成方阵'
    },
    {
      kind: 'retreat_defend',
      label: '回撤护卫粮仓',
      shortLabel: '护营',
      desc: '步兵回撤至第 3 列防线严防敌军偷袭经济区'
    },
    {
      kind: 'select_and_focus',
      label: '选中并聚焦步将',
      shortLabel: '选步将',
      desc: '一键选中己方步战统帅并将视角移至阵线核心'
    },
    {
      kind: 'cast_class_skills',
      label: '齐放步将大招',
      shortLabel: '步大招',
      desc: '立即释放所有已满怒步战名将的专属必杀技'
    }
  ],
  ranged: [
    {
      kind: 'toggle_snipe_volley',
      label: '斩将 / 齐射切换',
      shortLabel: '斩/射',
      desc: '一键在【点杀斩将】与【齐射压制】之间切换火力策略'
    },
    {
      kind: 'protect_flank',
      label: '护翼阻截近敌',
      shortLabel: '护翼',
      desc: '令远程火力优先减速并点杀最逼近我城之敌'
    },
    {
      kind: 'select_and_focus',
      label: '选中并聚焦远程将',
      shortLabel: '选远将',
      desc: '一键选中己方谋士与弓将并将视角移至火力阵地'
    },
    {
      kind: 'cast_class_skills',
      label: '齐放远程名将大招',
      shortLabel: '远大招',
      desc: '立即释放所有已满怒远程名将与谋士大招'
    },
    {
      kind: 'rally_at_flag',
      label: '聚焦远程防线',
      shortLabel: '看防线',
      desc: '将视角移至远程防线旗位并高亮当前火力战线'
    }
  ]
};

export interface FormationPresetDef {
  id: FormationPresetId;
  name: string;
  icon: string;
  desc: string;
  orders: {
    cavalry: CavalryOrder;
    infantry: InfantryOrder;
    ranged: RangedOrder;
  };
  rallyCols: Record<TroopClassId, number>;
  rallyRows: Record<TroopClassId, number>;
}

export const FORMATION_PRESETS: Record<FormationPresetId, FormationPresetDef> = {
  yulin_guard: {
    id: 'yulin_guard',
    name: '鱼鳞固守阵',
    icon: '🛡',
    desc: '重步固守中线减伤、铁骑居中待机、弓炮点杀敌将',
    orders: { infantry: 'hold', cavalry: 'rally', ranged: 'snipe_boss' },
    rallyCols: { infantry: 7, cavalry: 5, ranged: 4 },
    rallyRows: { infantry: 2, cavalry: 2, ranged: 2 }
  },
  fengshi_charge: {
    id: 'fengshi_charge',
    name: '锋矢突击阵',
    icon: '🐎',
    desc: '步骑双锋全力强攻敌营、弓炮齐射火力压制',
    orders: { infantry: 'advance', cavalry: 'charge', ranged: 'volley' },
    rallyCols: { infantry: 10, cavalry: 10, ranged: 5 },
    rallyRows: { infantry: 2, cavalry: 2, ranged: 2 }
  },
  heyi_flank: {
    id: 'heyi_flank',
    name: '鹤翼包抄阵',
    icon: '🦅',
    desc: '重步稳住中路、铁骑侧翼绕袭敌营弱路、远程护翼减速',
    orders: { infantry: 'hold', cavalry: 'flank', ranged: 'protect_flank' },
    rallyCols: { infantry: 7, cavalry: 9, ranged: 4 },
    rallyRows: { infantry: 2, cavalry: 0, ranged: 2 }
  },
  juzhong_rally: {
    id: 'juzhong_rally',
    name: '聚兵决战阵',
    icon: '🔥',
    desc: '步骑全军于前线集结回血积蓄兵力，弓炮点杀开路',
    orders: { infantry: 'rally', cavalry: 'rally', ranged: 'snipe_boss' },
    rallyCols: { infantry: 7, cavalry: 6, ranged: 4 },
    rallyRows: { infantry: 2, cavalry: 2, ranged: 2 }
  }
};

export const FORMATION_PRESET_LIST: FormationPresetDef[] = [
  FORMATION_PRESETS.yulin_guard,
  FORMATION_PRESETS.fengshi_charge,
  FORMATION_PRESETS.heyi_flank,
  FORMATION_PRESETS.juzhong_rally
];

const TROOP_CFG_STORAGE_KEY = 'sanguo_td_troop_quick_cfg_v1';

function createDefaultTroopConfigs(): Record<TroopClassId, TroopClassQuickConfig> {
  return {
    cavalry: {
      classId: 'cavalry',
      hotkey: 'T',
      quickAction: 'toggle_charge_rally',
      defaultOrder: 'rally',
      autoAvoidWater: true
    },
    infantry: {
      classId: 'infantry',
      hotkey: 'Y',
      quickAction: 'toggle_hold_advance',
      defaultOrder: 'hold'
    },
    ranged: {
      classId: 'ranged',
      hotkey: 'O',
      quickAction: 'toggle_snipe_volley',
      defaultOrder: 'snipe_boss'
    }
  };
}

function loadPersistedTroopConfigs(): Record<TroopClassId, TroopClassQuickConfig> {
  const defaults = createDefaultTroopConfigs();
  try {
    const raw = platformEnv.storage.getItem(TROOP_CFG_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<Record<TroopClassId, Partial<TroopClassQuickConfig>>>;
    for (const cls of ['cavalry', 'infantry', 'ranged'] as TroopClassId[]) {
      const p = parsed?.[cls];
      if (!p || typeof p !== 'object') continue;
      if (typeof p.hotkey === 'string' && p.hotkey.trim().length > 0) {
        const up = p.hotkey.trim().toUpperCase();
        if ((TROOP_SAFE_HOTKEYS as readonly string[]).includes(up)) {
          defaults[cls].hotkey = up;
        }
      }
      if (
        typeof p.quickAction === 'string' &&
        TROOP_QUICK_ACTION_OPTIONS[cls].some((o) => o.kind === p.quickAction)
      ) {
        defaults[cls].quickAction = p.quickAction;
      }
      if (
        typeof p.defaultOrder === 'string' &&
        TROOP_CLASS_META[cls].orders.includes(p.defaultOrder as TroopOrder)
      ) {
        defaults[cls].defaultOrder = p.defaultOrder as TroopOrder;
      }
      if (cls === 'cavalry' && typeof p.autoAvoidWater === 'boolean') {
        defaults[cls].autoAvoidWater = p.autoAvoidWater;
      }
    }
  } catch {
    // Ignore storage read errors in restricted environments
  }
  return defaults;
}

function persistTroopConfigs(cfgs: Record<TroopClassId, TroopClassQuickConfig>): void {
  try {
    platformEnv.storage.setItem(TROOP_CFG_STORAGE_KEY, JSON.stringify(cfgs));
  } catch {
    // Ignore storage quota / privacy errors
  }
}

function getHeroTroopClass(heroId: HeroId): TroopClassId {
  if (CAVALRY_HERO_IDS.has(heroId)) return 'cavalry';
  if (RANGED_HERO_IDS.has(heroId)) return 'ranged';
  return 'infantry';
}

export interface BuildingUpgradeInfo {
  building: BuildingInstance;
  currentSpec: BuildingTierSpec;
  nextSpec: BuildingTierSpec | null;
  cost: BuildingUpgradeCost | null;
  requiredTech: 1 | 2 | 3;
  isUpgrading: boolean;
  progress: number;
  canUpgrade: boolean;
  reason?: string;
  needsArtisan: boolean;
}

interface PendingSpawn {
  triggerTime: number;
  row: number;
  kind: EnemyKind;
  aiRole?: EnemyAiRole;
}

export class GameEngine {
  campaign: CampaignDef = CAMPAIGNS[0];
  tiles: TileState[][] = [];
  /** Monotonic terrain signature counter bumped only when tiles/bridges/wastelands mutate (O(1) render cache key) */
  terrainCacheVersion = 1;

  grain = 240;
  iron = 100;
  techLevel: 1 | 2 | 3 = 1;
  ownHp = 1000;
  ownMaxHp = 1000;
  enemyFortressHp = 1400;
  enemyFortressMaxHp = 1400;

  comboEnergy = 0;
  timeScale: 1 | 2 | 3 = 1;
  paused = false;
  systemPaused = true; // Paused during title screen or system modals (Campaigns/Codex/Settings)
  outcome: 'playing' | 'won' | 'lost' = 'playing';
  lastStars: 0 | 1 | 2 | 3 = 0;
  awaitingStratagem = false;
  stratagemChoices: StratagemDef[] = [];
  pickedStratagems = new Set<string>();
  stratagemRerollUsedThisWave = false;
  private lastPlacedUndo: UndoBuildInfo | null = null;
  private barricadeBlastCooldowns = new Map<number, number>();
  private sapperDefusedUids = new Set<number>();
  private sapperDetonatedUids = new Set<number>();
  private activeBannerBearers: Array<{ x: number; y: number; uid: number }> = [];
  private bannerAuraPulseAccum = 0;
  private lastReactionPos: { x: number; y: number } | null = null;
  private inElementalChainAmpSplash = false;
  private aiBridgeReinforceCooldown = 0;
  private devOverwhelmingAccelAnnounced = false;

  currentWaveIdx = 0;
  waveElapsed = 0;
  waveClearDelay = 0;
  pendingSpawns: PendingSpawn[] = [];
  totalKills = 0;
  totalReactions = 0;
  totalCombosUsed = 0;

  // v3.8.0 Stage Boss-Gate, Star Breakdown & First-Hour Deployment Freeze Gate
  stageBossSpawned = false;
  stageBossSlain = false;
  tacticalSiegeWin = false;
  stageCombosTriggered = 0;
  stageElementalReactions = 0;
  deploymentHoldActive = false;
  private bossGateLockToastShown = false;

  // WeChat Pure-IAA & Viral Endgame Challenge Runtime State (zero IAP)
  activeEndgameChallengeId: EndgameChallengeId | null = null;
  reviveUsedThisMatch = false;
  speed3xUnlockedThisMatch = false;
  doubleRewardClaimedThisMatch = false;
  private reviveInvulnTimer = 0;
  bossInterruptsCount = 0;
  killSpreeCount = 0;
  killSpreeTimer = 0;
  private killSpreeHighestTier = 0;

  buildings: BuildingInstance[] = [];
  heroes: HeroInstance[] = [];
  allies: AllyUnit[] = [];
  enemies: EnemyInstance[] = [];
  readonly projectilePool = new ProjectilePool();
  orbs: GrainOrb[] = [];
  vfx = new VfxPool();

  get projectiles(): Projectile[] {
    return this.projectilePool.active;
  }

  set projectiles(list: Projectile[]) {
    this.projectilePool.clear();
    if (list && list.length > 0) {
      for (const p of list) {
        this.projectilePool.active.push(p);
      }
    }
  }

  spawnProjectile(spec: ProjectileSpawnSpec): Projectile {
    return this.projectilePool.spawn(spec);
  }

  heroCooldowns: Partial<Record<HeroId, number>> = {};
  arrowShotCounter = new Map<number, number>();
  caocaoAttackCounter = 0;
  frenzyTimer = 0; // Cao Cao ult army frenzy
  taoyuanInvulnTimer = 0;

  selection: PlacementSelection = null;
  inspect: InspectSelection = null;
  hoverCell: { row: number; col: number } | null = null;
  hoverWorldPos: { x: number; y: number } | null = null;
  toastText = '';
  toastTimer = 0;

  // v1.2 Tactical Gameplay Systems: Hero Reposition, Commander Skills, Outposts, Crates, Streak, Endless
  repositionHeroUid: number | null = null;
  heroMoveCooldowns: Record<number, number> = {};
  activeCommanderSkill: CommanderSkillId | null = null;
  commanderCooldowns: Record<CommanderSkillId, number> = { artillery: 0, reinforce: 0 };
  readonly commanderMaxCd: Record<CommanderSkillId, number> = { artillery: 25, reinforce: 30 };
  outposts: StrategicOutpost[] = [];
  crates: SupplyCrate[] = [];
  reactionStreak = 0;
  reactionStreakTimer = 0;
  endlessWaveNum = 1;

  private crateSpawnTimer = 24;
  private crateKillAccum = 0;
  private endlessWaveDef: WaveDef | null = null;

  // Scrollable & comfortable full-cover 2D battlefield camera state (82%/100% floor .. 145% close-up)
  gridRows: number = ROWS; // 5 for classic modes, 12 for v3.4 2D RTS sea-bound continent Development Mode
  gridCols: number = COLS; // 15 for classic modes, 20 for v3.4 2D RTS sea-bound continent Development Mode
  cameraX = 0;
  targetCameraX = 0;
  cameraY = 0;
  targetCameraY = 0;
  cameraZoom = 1;
  targetZoom = 1;
  readonly maxZoom = 1.45;

  get minZoom(): number {
    return this.getMinCameraZoom();
  }

  getMinCameraZoom(): number {
    const coverZoom = Math.max(
      VIEW_W / Math.max(1, this.worldWidth),
      STAGE_H / Math.max(1, this.worldHeight)
    );
    if (this.isRts2DMap()) {
      return Math.max(0.82, coverZoom);
    }
    return Math.max(1.0, coverZoom);
  }

  getCameraMinZoom(): number {
    return this.getMinCameraZoom();
  }

  // v3.2 Dynamic 2D RTS Base Anchors & Fog Discovery
  playerCitadelPos: { row: number; col: number; x: number; y: number } = {
    row: 2,
    col: 0,
    x: PLAYER_CITADEL_X,
    y: STAGE_H / 2
  };
  enemyCitadelPos: { row: number; col: number; x: number; y: number } = {
    row: 2,
    col: COLS - 1,
    x: ENEMY_FORTRESS_X,
    y: STAGE_H / 2
  };
  enemyBaseDiscovered = true;

  // v3.3 Symmetric AI Fog-of-War Scout Discovery & Muster State (2D RTS Development Mode)
  aiDiscoveredPlayerBase = false;
  aiMusterCountdownSec = 0;
  aiReconScoutTimer = 28.0;
  aiNextSearchCornerIdx = 0;
  enemyScoutSpottedTimer = 0;

  // v3.5.0 Grand Strategy: Capture-the-Sovereign, Territory Granary Cap & Symmetric Counter-Recon
  playerSovereign: SovereignUnit | null = null;
  enemySovereign: SovereignUnit | null = null;
  private rivalGrandAi = new RivalGrandStrategyAI();
  private playerInterceptKills = 0;
  private enemyInterceptKills = 0;
  private activeCounterReconAlert = '';
  private activeCounterReconAlertTimer = 0;
  private lastPlayerSovereignAlarmSec = -20;
  private enemyHoundDeployTimer = 24.0;
  private enemySovereignRescueActive = false;
  private enemyCitadelBreachAnnounced = false;
  private playerCitadelBreachAnnounced = false;

  // v3.6.0 / v3.6.1 / v3.7.0 Grand Strategy: Custom Lord Name, Bridges, Sky-Kites, 10-Min Charter, Dependencies, Elimination & World Events
  private fallbackAccountLordName = '';
  playerLordName: string = this.resolveEffectivePlayerLordName();
  bridges: BridgeInstance[] = [];
  selectedMandateOption: MandatePickerOption = 'random';
  factionMandates: Record<DiplomaticFactionId, FactionMandateState> = this.createInitialFactionMandates('random', 1);
  devMatchElapsedSec = 0;
  openingCharterPending = false;
  devPhaseIndex: 1 | 2 | 3 = 1;
  devVictoryUnlockedAnnounced = false;
  factionDependencies: FactionDependencyLink[] = [];
  activeWorldEvent: ActiveWorldEvent | null = null;
  worldEventBuffTimers = {
    harvestSec: 0,
    eastWindSec: 0,
    floodSec: 0,
    allianceDiscountSec: 0
  };
  private unitBridgeTargets = new Map<number, string>();
  private artisanRepairBridges = new Map<number, { bridgeId: string; bankX: number; bankY: number }>();
  private wuTributeTimer = 38.0;
  private wuPopCarry = 0;
  private mandateSyncTimer = 0;
  private lastAntiAirSfxSec = -10;
  private tradePopBonus = 0;
  private tradePopCarry = 0;
  private eventPopBonus = 0;
  private prevTradeSynergyActive = false;
  private enemySovereignBreachCount = 0;
  private earlyHoldVictoryAnnounced = false;
  private envoyWarnedFactions = new Set<DiplomaticFactionId>();
  private worldEventCooldownSec = 85.0;
  private usedWorldEventIds = new Set<WorldEventId>();
  private worldEventFogTimer = 0;
  private floodDefenseBuffSec = 0;
  private stormRaidBuffSec = 0;

  get worldWidth(): number {
    return this.isRts2DMap()
      ? GRID_X + this.gridCols * CELL_W + 228
      : GRID_X + this.gridCols * CELL_W + 292;
  }

  get worldW(): number {
    return this.worldWidth;
  }

  get worldHeight(): number {
    return GRID_Y + this.gridRows * CELL_H + 30;
  }

  get enemyFortressX(): number {
    return this.isRts2DMap()
      ? this.enemyCitadelPos.x
      : GRID_X + this.gridCols * CELL_W + 26;
  }

  get enemySpawnX(): number {
    return this.isRts2DMap()
      ? this.enemyCitadelPos.x
      : GRID_X + this.gridCols * CELL_W + 48;
  }

  get maxCameraX(): number {
    return this.getMaxCameraX();
  }

  get maxCameraY(): number {
    return Math.max(0, this.worldHeight - STAGE_H / Math.max(this.minZoom, this.cameraZoom));
  }

  // v2.8 Stage Enemy Tactics, Dual-Base Conquest, War Fog, Scouts vs Hounds/Decoys & Map Pings
  enemyStrategyTimer = 11.0;
  activeStrategyAlert = '';
  activeStrategyAlertTimer = 0;
  activeStrategyLane = -1;

  rivalBuildings: RivalBuildingInstance[] = [];
  rivalHeroes: RivalHeroInstance[] = [];
  rivalDecoys: RivalDecoyInstance[] = [];
  guardHounds: GuardHoundUnit[] = [];
  scoutedRivalBuildings: RivalBaseBuildingSnap[] = [];
  scoutedRivalHeroes: RivalBaseHeroSnap[] = [];
  fogGrid: FogLevel[][] = [];
  spies: SpyUnit[] = [];
  spyCooldown = 0;
  readonly spyMaxCooldown = 13;
  scoutCavCooldown = 0;
  readonly scoutCavMaxCooldown = 10;
  houndCooldown = 0;
  readonly houndMaxCooldown = 16;
  spyRevealTimer = 0;
  spyIntel: SpyIntelReport | null = null;
  radarPings: RadarPing[] = [];
  private nextPingId = 1;
  private rivalGrain = 135;
  private rivalIron = 35;
  private rivalBuildTimer = 3.5;
  private rivalHeroTimer = 16.0;
  private rivalSpyDispatchTimer = 28.0;
  private fogUpdateAccum = 0;
  private lastCitadelAlertSec = -10;

  // v2.9 Development Mode Per-Class Quick Commands, Custom Hotkeys & Battle Formations
  troopConfigs: Record<TroopClassId, TroopClassQuickConfig> = loadPersistedTroopConfigs();
  troopStates: Record<TroopClassId, TroopClassRuntimeState> = this.createInitialTroopStates(false);
  activeFormation: FormationPresetId | null = null;
  rallyPlacementClass: TroopClassId | null = null;

  // PC Desktop & Mobile Unified RTS Box Selection, Squad Control Groups, Waypoints & War Chronicle
  selectedHeroUids = new Set<number>();
  selectedAllyUids = new Set<number>();
  squadGroups: Record<1 | 2 | 3, number[]> = { 1: [], 2: [], 3: [] };
  squadAllyGroups: Record<1 | 2 | 3, number[]> = { 1: [], 2: [], 3: [] };
  attackMoveArmed = false;
  marchWaypoints: MarchWaypointEffect[] = [];
  private nextWaypointId = 1;
  private flowFieldCache = new Map<string, number[][]>();
  private rivalBaseUnderAttackTimer = 0;
  marqueeRect: { startX: number; startY: number; curX: number; curY: number } | null = null;
  reactionCounts: Record<ReactionKind, number> = { wildfire: 0, electro: 0, steam: 0, vortex: 0 };
  battleLog: BattleLogEntry[] = [];
  private nextLogId = 1;
  private lastReactionLogSec = -10;
  private activeHeroSourceUid: number | undefined = undefined;

  // v2.1 Four-Mode System, Distinct River/Mountain Maps, Development Mode & Auto-Loot
  gameMode: GameMode = 'defense';
  selectedMapTheme: MapTheme = 'loess_pass';
  /** v3.1 Procedural Non-Rectangular Historical War Map (active only in Development Mode) */
  activeDevMap: DevGeneratedMap | null = null;
  selectedDevMapArchetype: DevMapArchetypeId = 'random';
  selectedDevMapSeed: number | null = null;
  private terrainDistToEast: number[][] = [];
  private terrainDistToWest: number[][] = [];
  developmentEra: DevelopmentEra = 1;
  reclaimedCount = 0;
  readonly reclaimTarget = 3;
  bossesKilled = 0;
  lastBattleLoot: BattleLootSummary | null = null;
  private chituTrampleTimers = new Map<number, number>();
  private waterBogTextTimers = new Map<number, number>();

  // v2.2 4-Tier Facility Progression, Artisans, Difficulty, Magnet Auto-Collect & Hero Medical System
  difficulty: DifficultyMode = saveStore.getDifficulty();
  coins = 80;
  artisans: ArtisanWorker[] = [];
  maxArtisans = 3;
  autoCollect: boolean = saveStore.getAutoCollect();
  masterworkBuffTimer = 0;
  tutorialStep: 0 | 1 | 2 | 3 | null = null;
  heroRecoveryTimers = new Map<HeroId, number>();
  private heroHealTextTimers = new Map<number, number>();
  private coopTextTimers = new Map<number, number>();

  // 1v1 PvP & Online Multiplayer state
  pvpMode: PvpMode = 'campaign';
  pvpDifficulty: 'normal' | 'hard' = 'normal';
  rivalState: PeerStateSync = createDefaultRivalState();
  raidCooldowns: Partial<Record<RaidUnitId, number>> = {};
  raidIncomeGrain = 0;
  raidIncomeIron = 0;
  raidsSent = 0;
  pvpWaveNumber = 1;
  pvpPingMs = 0;
  pvpOutcomeReason = '';
  activeEmotePopup: { from: 'self' | 'rival'; text: string; color: string; timer: number } | null = null;

  // v2.3 Commercialization & Tactical UX Systems
  isNewRecord = false;
  trialElapsedSec = 0;
  readonly trialBossesTotal = 4;
  focusEnemyUid: number | null = null;
  focusTimer = 0;
  pvpRaidLane = -1; // -1 = random, 0..4 = exact lane 1..5
  localCommanderName: string | null = null;
  activeEmoteBanner: EmoteBannerState | null = null;
  private heroBattleStats = new Map<HeroId, { damageDealt: number; kills: number }>();
  private pendingAiEmote: { emoteId: PvpEmoteId; timer: number } | null = null;

  // v2.5 Historical Siege Mode (PvC + Asymmetric PvP, Defender & Attacker)
  siegeScenarioId: SiegeScenarioId = 'hefei_215';
  siegeRole: SiegeRole = 'defender';
  siegeTimeRemaining = 0;
  siegeDurationTotal = 180;
  siegeTacticCooldown = 0;
  siegeTacticMaxCooldown = 35;
  siegeTacticVfx: {
    kind: SiegeTacticKind | 'siege_assault_order';
    timer: number;
    duration: number;
  } | null = null;
  siegeFortifyLevel = 0;
  siegeSuspicion = 0;
  siegeReliefTriggered = false;
  private siegeDikeBuffTimer = 0;
  private siegeGuqinSlowTimer = 0;
  private siegeAssaultBuffTimer = 0;
  private siegeWaveIdx = 0;
  private siegeNextWaveTimer = 0;

  private pvpAi: PvpAiCommander | null = null;
  private pvpAmbientTimer = 6.0;
  private pvpSyncAccum = 0;
  private pvpFortressShockAccum = 0;
  private raidSeq = 1;

  private nextUid = 1;
  private elapsedTotal = 0;
  private trickleGrainAccum = 0;
  private trickleIronAccum = 0;

  // v3.0 Commercial Gold Master: Display/Accessibility, Hit-Stop & Steam Achievements
  displaySettings: DisplaySettings = getDisplaySettings();
  hitStopTimer = 0;
  achievementToastQueue: AchievementDef[] = [];
  private playTimeFlushAccum = 0;

  onModalStateChange?: () => void;
  onActionEvent?: (evt: 'build' | 'hero' | 'stance' | 'combo' | 'tech') => void;
  onSendPvpCommand?: (cmd: ClientCommand) => void;
  onSyncPvpState?: (state: PeerStateSync) => void;
  onExitToTitle?: () => void;
  onDisconnectMultiplayer?: () => void;
  onAchievementUnlocked?: (def: AchievementDef) => void;

  constructor(campaignId?: string) {
    this.installVfxAccessibilityGuards();
    saveStore.subscribe(() => {
      this.displaySettings = getDisplaySettings();
    });
    const camp = CAMPAIGNS.find((c) => c.id === campaignId) ?? CAMPAIGNS[0];
    this.startCampaign(camp, false);
  }

  private installVfxAccessibilityGuards(): void {
    const rawTriggerShake = this.vfx.triggerShake.bind(this.vfx);
    const rawAddText = this.vfx.addText.bind(this.vfx);
    const rawBurst = this.vfx.burst.bind(this.vfx);
    const rawRockBurst = this.vfx.rockBurst.bind(this.vfx);
    const rawAddDecal = this.vfx.addDecal.bind(this.vfx);

    this.vfx.triggerShake = (intensity: number, duration = 0.25) => {
      if (!this.displaySettings.screenShake) {
        this.vfx.shakeTimer = 0;
        this.vfx.shakeIntensity = 0;
        return;
      }
      rawTriggerShake(intensity, duration);
    };

    const dmgNumberPattern = /^(?:暴击!?\s*)?[+-]?\d+(?:!|★)?$/;
    this.vfx.addText = (x: number, y: number, text: string, color = '#fff', size = 14) => {
      if (!this.displaySettings.damageNumbers && dmgNumberPattern.test(text.trim())) {
        return;
      }
      rawAddText(x, y, text, color, size);
    };

    this.vfx.burst = (
      x: number,
      y: number,
      color: string,
      count = 10,
      speed = 110,
      size = 4,
      gravity = 120
    ) => {
      const scaled = Math.max(1, Math.round(count * this.getParticleBudgetScale()));
      rawBurst(x, y, color, scaled, speed, size, gravity);
    };

    this.vfx.rockBurst = (
      x: number,
      y: number,
      count = 12,
      speed = 145,
      isFire = false,
      isMeteor = false
    ) => {
      const scaled = Math.max(3, Math.round(count * this.getParticleBudgetScale()));
      rawRockBurst(x, y, scaled, speed, isFire, isMeteor);
    };

    this.vfx.addDecal = (x: number, y: number, radius = 34, kind = 'crater', duration = 8.0) => {
      const maxDecals =
        this.displaySettings.quality === 'medium'
          ? 8
          : this.displaySettings.quality === 'high'
          ? 16
          : 24;
      while (this.vfx.decals.length >= maxDecals) {
        this.vfx.decals.shift();
      }
      rawAddDecal(x, y, radius, kind, duration);
    };
  }

  applyDisplaySettings(patch: Partial<DisplaySettings>): DisplaySettings {
    const next = saveDisplaySettings(patch);
    this.displaySettings = next;
    if (!next.screenShake) {
      this.vfx.shakeTimer = 0;
      this.vfx.shakeIntensity = 0;
      this.hitStopTimer = 0;
    }
    const maxDecals = next.quality === 'medium' ? 8 : next.quality === 'high' ? 16 : 24;
    if (this.vfx.decals.length > maxDecals) {
      this.vfx.decals.splice(0, this.vfx.decals.length - maxDecals);
    }
    return next;
  }

  getParticleBudgetScale(): number {
    if (this.displaySettings.quality === 'medium') return 0.42;
    if (this.displaySettings.quality === 'high') return 0.72;
    return 1.0;
  }

  triggerHitStop(durationSec: number): void {
    if (!this.displaySettings.screenShake || isOnlinePvpMode(this.pvpMode)) return;
    const clamped = Math.max(0.05, Math.min(0.09, durationSec));
    this.hitStopTimer = Math.max(this.hitStopTimer, clamped);
  }

  consumeAchievementToast(): AchievementDef | null {
    return this.achievementToastQueue.shift() ?? null;
  }

  checkArmoryAchievements(): AchievementDef[] {
    const unlocked = evaluateSaveAchievements();
    this.emitAchievements(unlocked);
    return unlocked;
  }

  private emitAchievements(defs: Array<AchievementDef | null | undefined>): void {
    let played = false;
    for (const def of defs) {
      if (!def) continue;
      if (!this.achievementToastQueue.some((q) => q.id === def.id)) {
        this.achievementToastQueue.push(def);
      }
      this.onAchievementUnlocked?.(def);
      if (!played) {
        sound.playAchievementUnlock();
        played = true;
      }
    }
  }

  private unlockAchievementId(id: string): void {
    const def = unlockAchievement(id);
    if (def) {
      this.emitAchievements([def]);
    }
  }

  private emitNewlyUnlockedSince(beforeIds: Set<string>): void {
    const freshly: AchievementDef[] = [];
    for (const id of Object.keys(saveStore.data.achievements)) {
      if (!beforeIds.has(id) && ACHIEVEMENT_MAP[id]) {
        freshly.push(ACHIEVEMENT_MAP[id]);
      }
    }
    if (freshly.length > 0) {
      this.emitAchievements(freshly);
    }
  }

  private flushPlayTime(force = false): void {
    if (!force && this.playTimeFlushAccum < 10) return;
    const whole = Math.floor(this.playTimeFlushAccum);
    if (whole <= 0) return;
    this.playTimeFlushAccum -= whole;
    this.emitAchievements(recordCareerStat({ totalPlaySec: whole }));
  }

  getElapsedSec(): number {
    return this.elapsedTotal;
  }

  getVisibleWorldW(zoom = this.cameraZoom): number {
    return VIEW_W / Math.max(this.minZoom, zoom);
  }

  getVisibleWorldH(zoom = this.cameraZoom): number {
    return STAGE_H / Math.max(this.minZoom, zoom);
  }

  getMaxCameraX(zoom = this.cameraZoom): number {
    return Math.max(0, this.worldW - VIEW_W / Math.max(this.minZoom, zoom));
  }

  getOverviewZoom(): number {
    const minZ = this.getMinCameraZoom();
    const zX = (VIEW_W - 28) / Math.max(1, this.worldW);
    const zY = (STAGE_H - 20) / Math.max(1, this.worldHeight);
    return Math.max(minZ, Math.min(1.0, Math.min(zX, zY)));
  }

  isOverviewZoom(): boolean {
    return this.targetZoom <= this.getOverviewZoom() + 0.05;
  }

  toggleOverviewZoom(): void {
    if (this.isOverviewZoom()) {
      this.setZoomAt(1.0, VIEW_W / 2, STAGE_H / 2, false);
      if (this.isRts2DMap()) {
        const focus = this.getFrontlineWorldPos();
        this.centerCameraOnWorldPos(focus.x, focus.y, false);
      } else {
        this.centerCameraOnWorldX(this.getFrontlineWorldX(), false);
      }
    } else {
      const ov = this.getOverviewZoom();
      this.setZoomAt(ov, VIEW_W / 2, STAGE_H / 2, false);
      if (this.isRts2DMap()) {
        const focus = this.getFrontlineWorldPos();
        this.centerCameraOnWorldPos(focus.x, focus.y, false);
      } else {
        this.centerCameraOnWorldX(this.getFrontlineWorldX(), false);
      }
    }
  }

  toggleCameraOverview(): void {
    this.toggleOverviewZoom();
  }

  zoomBy(factor: number, stageX = VIEW_W / 2, stageY = STAGE_H / 2, instant = false): void {
    this.setZoomAt(this.targetZoom * factor, stageX, stageY, instant);
  }

  zoomCameraBy(factor: number, stageX = VIEW_W / 2, stageY = STAGE_H / 2, instant = false): void {
    this.zoomBy(factor, stageX, stageY, instant);
  }

  setCameraZoom(newZoom: number, stageX = VIEW_W / 2, stageY = STAGE_H / 2, instant = false): void {
    this.setZoomAt(newZoom, stageX, stageY, instant);
  }

  private clampCameraValues(x: number, y: number, zoom: number): { x: number; y: number; zoom: number } {
    const z = Math.max(this.minZoom, Math.min(this.maxZoom, zoom));
    const visW = VIEW_W / z;
    const visH = STAGE_H / z;
    let cx: number;
    if (visW >= this.worldW) {
      // Smoothly center the entire battlefield when zoomed out to grand sandtable view
      cx = (this.worldW - visW) / 2;
    } else {
      const maxX = Math.max(0, this.worldW - visW);
      cx = Math.max(0, Math.min(maxX, x));
    }
    const worldH = this.worldHeight;
    let cy: number;
    if (visH >= worldH) {
      cy = (worldH - visH) / 2;
    } else {
      const maxY = Math.max(0, worldH - visH);
      cy = Math.max(0, Math.min(maxY, y));
    }
    return { x: cx, y: cy, zoom: z };
  }

  setCameraX(x: number, instant = false): void {
    const c = this.clampCameraValues(x, this.targetCameraY, this.targetZoom);
    this.targetCameraX = c.x;
    this.targetCameraY = c.y;
    if (instant) {
      this.cameraX = c.x;
      this.cameraY = c.y;
    }
  }

  panCamera(dx: number, instant = false, dy = 0): void {
    const c = this.clampCameraValues(this.targetCameraX + dx, this.targetCameraY + dy, this.targetZoom);
    this.targetCameraX = c.x;
    this.targetCameraY = c.y;
    if (instant) {
      this.cameraX = c.x;
      this.cameraY = c.y;
    }
  }

  centerCameraOnWorldX(worldX: number, instant = false): void {
    const visW = VIEW_W / this.targetZoom;
    this.setCameraX(worldX - visW / 2, instant);
  }

  centerCameraOnWorldPos(worldX: number, worldY: number, instant = false): void {
    const visW = VIEW_W / this.targetZoom;
    const visH = STAGE_H / this.targetZoom;
    const c = this.clampCameraValues(worldX - visW / 2, worldY - visH / 2, this.targetZoom);
    this.targetCameraX = c.x;
    this.targetCameraY = c.y;
    if (instant) {
      this.cameraX = c.x;
      this.cameraY = c.y;
    }
  }

  jumpToHomeBase(instant = false): void {
    if (this.isRts2DMap()) {
      this.centerCameraOnWorldPos(this.playerCitadelPos.x, this.playerCitadelPos.y, instant);
      return;
    }
    this.centerCameraOnWorldPos(GRID_X + 2.5 * CELL_W, STAGE_H / 2, instant);
  }

  jumpToEnemyBase(instant = false): void {
    if (this.isRts2DMap()) {
      if (!this.enemyBaseDiscovered) {
        this.showToast('🧭 敌军大营方位尚未探明，请派斥候或大军探索迷雾！', 2.6);
        sound.playClick();
        return;
      }
      this.centerCameraOnWorldPos(this.enemyCitadelPos.x, this.enemyCitadelPos.y, instant);
      return;
    }
    const focusX = this.isDualBaseMode()
      ? GRID_X + Math.max(12, this.gridCols - 4.5) * CELL_W
      : this.enemyFortressX - 180;
    this.centerCameraOnWorldPos(focusX, STAGE_H / 2, instant);
  }

  setZoomAt(newZoom: number, stageX = VIEW_W / 2, stageY = STAGE_H / 2, instant = false): void {
    const clampedZ = Math.max(this.minZoom, Math.min(this.maxZoom, newZoom));
    const anchorWx = stageX / this.targetZoom + this.targetCameraX;
    const anchorWy = stageY / this.targetZoom + this.targetCameraY;
    const nextX = anchorWx - stageX / clampedZ;
    const nextY = anchorWy - stageY / clampedZ;
    const c = this.clampCameraValues(nextX, nextY, clampedZ);
    this.targetZoom = c.zoom;
    this.targetCameraX = c.x;
    this.targetCameraY = c.y;
    if (instant) {
      this.cameraZoom = c.zoom;
      this.cameraX = c.x;
      this.cameraY = c.y;
    }
  }

  resetZoom(instant = false): void {
    this.setZoomAt(1.0, VIEW_W / 2, STAGE_H / 2, instant);
  }

  /**
   * Shared helper for Mobile & PC swipe/drag collection:
   * Sweeps all Supply Crates and Resource Orbs within `radius` of `(worldX, worldY)`.
   */
  sweepCollectAt(worldX: number, worldY: number, radius = 75): boolean {
    let collectedAny = false;
    for (const crate of this.crates) {
      if (!crate.collected && Math.hypot(crate.x - worldX, crate.y - worldY) <= Math.max(44, radius)) {
        this.collectCrate(crate);
        collectedAny = true;
      }
    }

    let orbCount = 0;
    for (const orb of this.orbs) {
      if (!orb.flying && !orb.collected && Math.hypot(orb.x - worldX, orb.y - worldY) <= radius) {
        this.collectOrb(orb, true);
        orbCount++;
        collectedAny = true;
      }
    }
    if (orbCount > 0) {
      this.haptic(10);
    }
    return collectedAny;
  }

  // ==================== v2.2 Difficulty, Coins, Magnet Auto-Collect, Artisans & Onboarding ====================

  setDifficulty(mode: DifficultyMode): void {
    this.difficulty = mode;
    saveStore.setDifficulty(mode);
    const cfg = getDifficultyConfig(mode);
    this.autoCollect = cfg.defaultAutoCollect;
    saveStore.setAutoCollect(this.autoCollect);
  }

  toggleAutoCollect(): boolean {
    this.autoCollect = !this.autoCollect;
    saveStore.setAutoCollect(this.autoCollect);
    this.showToast(
      this.autoCollect
        ? '🧲 磁吸自动拾取已开启（掉落物将自动飞入军库）'
        : '🧲 自动拾取已关闭（手动点击/扫过拾取享 +20% 收益加成）',
      2.4
    );
    sound.playClick();
    return this.autoCollect;
  }

  getAvailableCoins(): number {
    return Math.floor(this.coins) + saveStore.getTreasury().coins;
  }

  private spendCoins(cost: number): boolean {
    const clean = Math.max(0, Math.floor(cost));
    if (clean <= 0) return true;
    if (this.getAvailableCoins() < clean) return false;
    const fromMatch = Math.min(Math.floor(this.coins), clean);
    this.coins -= fromMatch;
    const rem = clean - fromMatch;
    if (rem > 0) {
      return saveStore.spendTreasuryCoins(rem);
    }
    return true;
  }

  // ==================== v3.4 Barracks Prerequisite for Engineer Soldiers ====================

  getPlayerBarracks(): BuildingInstance[] {
    return this.buildings.filter((b) => b.defId === 'barracks' && b.hp > 0);
  }

  hasPlayerBarracks(): boolean {
    return this.getPlayerBarracks().length > 0;
  }

  hasPlayerFoundry(): boolean {
    return this.buildings.some((b) => b.defId === 'foundry' && b.hp > 0);
  }

  getFlyingCapInfo(): FlyingCapInfo {
    const current = this.allies.filter((a) => a.hp > 0 && (a.kind === 'sky_kite' || a.isFlying)).length;
    return computeFlyingCapInfo(current, this.hasPlayerBarracks(), this.hasPlayerFoundry());
  }

  recruitSkyKite(): boolean {
    if (this.outcome !== 'playing') return false;
    const info = this.getFlyingCapInfo();
    if (!info.unlocked) {
      this.showToast('⛺ 需先建造【行军兵营】与【铁匠工坊】，方可打造【天工火鸢】！', 3.0);
      return false;
    }
    if (info.current >= info.maxCap) {
      this.showToast(`🦅 天工火鸢已达数量上限 (${info.current}/${info.maxCap})！`, 2.6);
      return false;
    }
    if (this.grain < info.grainCost) {
      this.showToast(`🌾 粮草不足！打造【天工火鸢】需 ${info.grainCost} 粮草`, 2.4);
      return false;
    }
    if (this.iron < info.ironCost) {
      this.showToast(`⚒ 铁矿不足！打造【天工火鸢】需 ${info.ironCost} 铁矿`, 2.4);
      return false;
    }
    this.grain -= info.grainCost;
    this.iron -= info.ironCost;

    const foundry = this.buildings.find((b) => b.defId === 'foundry' && b.hp > 0);
    const barracks = this.getPlayerBarracks()[0];
    const anchor = foundry ?? barracks ?? this.playerCitadelPos;
    const spawnX = Math.max(GRID_X + 24, Math.min(this.worldW - 24, anchor.x + (Math.random() - 0.5) * 28));
    const spawnY = Math.max(GRID_Y + 24, Math.min(this.worldHeight - 24, anchor.y + (Math.random() - 0.5) * 28));
    const spawnRow = Math.max(0, Math.min(this.gridRows - 1, Math.floor((spawnY - GRID_Y) / CELL_H)));
    const initFacing: 1 | -1 = this.isRts2DMap() ? this.getPlayerDefaultFacingAtX(spawnX) : 1;

    const kite: AllyUnit & { facing?: 1 | -1 } = {
      uid: this.nextUid++,
      kind: 'sky_kite',
      tier: Math.max(2, this.techLevel) as BuildingTier,
      row: spawnRow,
      x: spawnX,
      y: spawnY,
      hp: 290,
      maxHp: 290,
      atk: 46,
      speed: 128,
      attackTimer: 0,
      attackInterval: 1.25,
      hitFlash: 0,
      color: '#ff9f43',
      attackAnim: 0,
      armorPierce: 0.2,
      cleaveRadius: 54,
      holdingLine: false,
      cmdMode: this.isRts2DMap() ? 'auto' : undefined,
      isFlying: true,
      altitude: 52,
      facing: initFacing
    };
    this.allies.push(kite);
    this.vfx.addWave(spawnX, spawnY, 72, '#ff9f43', 0.36);
    this.vfx.burst(spawnX, spawnY, '#ffd166', 14, 110, 3.6);
    this.vfx.addText(spawnX, spawnY - 36, '🦅 天工火鸢升空!', '#ffe066', 14);
    sound.playSkyKiteLaunch();
    const nextCount = info.current + 1;
    this.showToast(
      `🦅 【天工火鸢】起飞入列 (${nextCount}/${info.maxCap})！可飞越江河绝壁轰炸桥梁与敌营（注意敌方箭塔与弓手防空）！`,
      3.2
    );
    this.logEvent('dev', `🦅 打造起飞【天工火鸢】(${nextCount}/${info.maxCap}，-${info.grainCost}粮/-${info.ironCost}铁)！`);
    return true;
  }

  private playAntiAirSfxThrottled(): void {
    if (this.elapsedTotal - this.lastAntiAirSfxSec >= 0.45) {
      this.lastAntiAirSfxSec = this.elapsedTotal;
      sound.playAntiAirVolley();
    }
  }

  isBarracksRequiredForEngineers(): boolean {
    return this.isRts2DMap();
  }

  private getDefaultFacingAtX(x: number): 1 | -1 {
    if (this.isRts2DMap()) {
      const midX = GRID_X + (this.gridCols * CELL_W) / 2;
      return midX >= x ? 1 : -1;
    }
    return 1;
  }

  /**
   * Authoritative default facing for PLAYER units/heroes at world X:
   * - In 2D RTS: faces discovered Enemy Sovereign/Citadel; while enemy base is hidden,
   *   East-spawn players (`playerCitadelPos.x > midX`) always orient LEFT (-1) toward incoming threats
   *   and West-spawn players orient RIGHT (+1), never staring off into the coastal sea!
   * - In Classic 5-row modes: defaults East (+1).
   */
  private getPlayerDefaultFacingAtX(x: number): 1 | -1 {
    if (!this.isRts2DMap()) return 1;
    if (this.enemyBaseDiscovered) {
      const refX =
        this.enemySovereign && this.enemySovereign.status !== 'captured'
          ? this.enemySovereign.x
          : this.enemyCitadelPos.x;
      return refX >= x ? 1 : -1;
    }
    const midX = GRID_X + (this.gridCols * CELL_W) / 2;
    if (this.playerCitadelPos.x > midX + 20) return -1;
    if (this.playerCitadelPos.x < midX - 20) return 1;
    return midX >= x ? 1 : -1;
  }

  /**
   * Authoritative default facing for ENEMY / RIVAL units/heroes at world X:
   * - In 2D RTS: faces discovered Player Citadel/Sovereign; while hidden, faces away from
   *   enemy's own spawn hemisphere toward the contested continent interior.
   * - In Classic 5-row modes: defaults West (-1).
   */
  private getEnemyDefaultFacingAtX(x: number): 1 | -1 {
    if (!this.isRts2DMap()) return -1;
    if (this.aiDiscoveredPlayerBase) {
      const refX =
        this.playerSovereign && this.playerSovereign.status !== 'captured'
          ? this.playerSovereign.x
          : this.playerCitadelPos.x;
      return refX >= x ? 1 : -1;
    }
    const midX = GRID_X + (this.gridCols * CELL_W) / 2;
    if (this.enemyCitadelPos.x > midX + 20) return -1;
    if (this.enemyCitadelPos.x < midX - 20) return 1;
    return midX >= x ? 1 : -1;
  }

  /**
   * Rule (a): Active combat target always takes priority for horizontal facing,
   * with a 4px horizontal deadzone so near-vertical duels never flicker left/right.
   */
  private faceCombatTarget(unit: { x: number; facing?: 1 | -1 }, targetX: number): void {
    const dx = targetX - unit.x;
    if (Math.abs(dx) > 4) {
      unit.facing = dx >= 0 ? 1 : -1;
    } else if (unit.facing === undefined) {
      unit.facing = dx >= 0 ? 1 : -1;
    }
  }

  /**
   * Rule (b): Intentional navigation velocity facing (computed BEFORE corner-slide /
   * knockback / micro-wobble) with 0.28px horizontal deadzone and macro-goal tie-break
   * during vertical corridor traversal so units never moonwalk backwards around corners.
   */
  private faceNavigationIntent(
    unit: { x: number; facing?: 1 | -1 },
    intentDx: number,
    intentDy: number,
    macroTargetX: number,
    dt = 1 / 60
  ): void {
    const macroDx = macroTargetX - unit.x;
    const scale60 = dt > 0.0001 ? Math.min(4, Math.max(0.25, 1 / (60 * dt))) : 1;
    const refDx = intentDx * scale60;
    const refDy = intentDy * scale60;
    if (Math.abs(refDx) > 0.28) {
      if (
        Math.abs(refDy) > Math.abs(refDx) * 1.35 &&
        Math.abs(macroDx) > 18 &&
        Math.sign(refDx) !== Math.sign(macroDx)
      ) {
        unit.facing = macroDx >= 0 ? 1 : -1;
      } else {
        unit.facing = refDx >= 0 ? 1 : -1;
      }
      return;
    }
    if (Math.abs(refDy) > 0.2 && Math.abs(macroDx) > 18) {
      unit.facing = macroDx >= 0 ? 1 : -1;
    } else if (unit.facing === undefined) {
      unit.facing =
        Math.abs(macroDx) > 4 ? (macroDx >= 0 ? 1 : -1) : this.getDefaultFacingAtX(unit.x);
    }
  }

  private refreshArtisanHomeAnchors(): void {
    for (let i = 0; i < this.artisans.length; i++) {
      const a = this.artisans[i];
      const home = this.getArtisanHomePos(i);
      a.homeX = home.x;
      a.homeY = home.y;
      if (a.state === 'idle' && Math.hypot(a.x - home.x, a.y - home.y) > 8) {
        a.state = 'returning';
      }
    }
  }

  private getArtisanHomePos(idx: number): { x: number; y: number } {
    if (this.isRts2DMap()) {
      const barracksList = this.getPlayerBarracks();
      const anchor =
        barracksList.length > 0
          ? barracksList[idx % barracksList.length]
          : this.playerCitadelPos;
      const midX = GRID_X + (this.gridCols * CELL_W) / 2;
      const midY = GRID_Y + (this.gridRows * CELL_H) / 2;
      const baseAng = Math.atan2(midY - anchor.y, midX - anchor.x);
      const ang = baseAng + (idx % 2 === 0 ? 1 : -1) * Math.ceil(idx / 2) * 0.58;
      const safe = this.clampPointToPassableWorld(
        anchor.x + Math.cos(ang) * 34,
        anchor.y + Math.sin(ang) * 30
      );
      return { x: safe.x, y: safe.y };
    }
    const colOff = (idx % 2) * 24;
    const baseY = GRID_Y + 78 + idx * 82;
    return {
      x: 162 + colOff,
      y: Math.max(GRID_Y + 56, Math.min(GRID_Y + this.gridRows * CELL_H - 56, baseY))
    };
  }

  private initArtisans(count: number): void {
    if (this.isBarracksRequiredForEngineers()) {
      this.maxArtisans = 0;
      this.artisans = [];
      return;
    }
    this.maxArtisans = Math.max(1, Math.min(MAX_ARTISAN_COUNT, Math.floor(count)));
    this.artisans = [];
    for (let i = 0; i < this.maxArtisans; i++) {
      const home = this.getArtisanHomePos(i);
      this.artisans.push({
        uid: this.nextUid++,
        x: home.x,
        y: home.y,
        homeX: home.x,
        homeY: home.y,
        state: 'idle',
        targetBuildingUid: null,
        facing: this.getDefaultFacingAtX(home.x),
        phase: i * 1.15,
        hammerTimer: 0
      });
    }
  }

  getIdleArtisanCount(): number {
    let n = 0;
    for (const a of this.artisans) {
      if (a.state === 'idle' || a.state === 'returning') n++;
    }
    return n;
  }

  getBusyArtisanCount(): number {
    return Math.max(0, this.artisans.length - this.getIdleArtisanCount());
  }

  getArtisanHireInfo(): ArtisanHireCost & { affordable: boolean; requiresBarracks: boolean } {
    const requiresBarracks = this.isBarracksRequiredForEngineers() && !this.hasPlayerBarracks();
    const info = getArtisanHireCost(Math.max(1, this.maxArtisans), this.difficulty);
    const canHire = !requiresBarracks && this.maxArtisans < MAX_ARTISAN_COUNT;
    const affordable =
      canHire && this.grain >= info.grain && this.getAvailableCoins() >= info.coins;
    return {
      ...info,
      currentMax: this.maxArtisans,
      nextCount: Math.min(MAX_ARTISAN_COUNT, this.maxArtisans + 1),
      canHire,
      affordable,
      requiresBarracks
    };
  }

  hireArtisan(): boolean {
    if (this.isBarracksRequiredForEngineers() && !this.hasPlayerBarracks()) {
      this.showToast('⛺ 请先建造【行军兵营】，方可训练招募工程士兵！', 2.8);
      return false;
    }
    const info = this.getArtisanHireInfo();
    if (!info.canHire) {
      this.showToast(`👷 工匠已满编 (${MAX_ARTISAN_COUNT}/${MAX_ARTISAN_COUNT})！`, 2.0);
      return false;
    }
    if (this.grain < info.grain) {
      this.showToast(`粮草不足！招募第 ${info.nextCount} 名工匠需 ${info.grain} 粮草`, 2.2);
      return false;
    }
    if (this.getAvailableCoins() < info.coins) {
      this.showToast(`钱财不足！招募第 ${info.nextCount} 名工匠需 ${info.coins} 钱财`, 2.2);
      return false;
    }
    this.grain -= info.grain;
    this.spendCoins(info.coins);
    const unitName = this.isBarracksRequiredForEngineers() ? '工程士兵' : '工匠';
    this.spawnAdditionalArtisan(`👷 新${unitName}入列 (${info.nextCount}/${MAX_ARTISAN_COUNT})！`);
    this.showToast(
      `👷 成功招募第 ${this.maxArtisans} 名${unitName}！可同时施工进阶多座设施！`,
      2.6
    );
    this.logEvent('dev', `👷 招募第 ${this.maxArtisans} 名${unitName} (-${info.grain}粮/-${info.coins}钱)！`);
    return true;
  }

  private spawnAdditionalArtisan(label?: string, anchorOverride?: { x: number; y: number }): boolean {
    if (this.maxArtisans >= MAX_ARTISAN_COUNT) return false;
    const idx = this.artisans.length;
    this.maxArtisans = Math.min(MAX_ARTISAN_COUNT, Math.max(this.maxArtisans + 1, idx + 1));
    let home = this.getArtisanHomePos(idx);
    if (anchorOverride && this.isRts2DMap()) {
      const midX = GRID_X + (this.gridCols * CELL_W) / 2;
      const midY = GRID_Y + (this.gridRows * CELL_H) / 2;
      const ang = Math.atan2(midY - anchorOverride.y, midX - anchorOverride.x);
      const safe = this.clampPointToPassableWorld(
        anchorOverride.x + Math.cos(ang) * 34,
        anchorOverride.y + Math.sin(ang) * 30
      );
      home = { x: safe.x, y: safe.y };
    }
    this.artisans.push({
      uid: this.nextUid++,
      x: home.x,
      y: home.y,
      homeX: home.x,
      homeY: home.y,
      state: 'idle',
      targetBuildingUid: null,
      facing: this.getDefaultFacingAtX(home.x),
      phase: idx * 1.15,
      hammerTimer: 0
    });
    this.vfx.addWave(home.x, home.y, 68, '#ffd166', 0.36);
    this.vfx.burst(home.x, home.y, '#ffe066', 12, 95, 3.6);
    this.vfx.addText(home.x + 26, home.y - 24, label ?? '👷 +1 工程士兵!', '#ffe066', 14);
    sound.playUpgrade();
    return true;
  }

  getRequiredTechForBuildingLevel(targetLevel: 2 | 3 | 4): 1 | 2 | 3 {
    if (targetLevel <= 2) return 1;
    if (targetLevel === 3) return 2;
    return 3;
  }

  canUpgradeBuilding(uid: number): {
    ok: boolean;
    reason?: string;
    needsArtisan?: boolean;
    requiredTech?: 1 | 2 | 3;
    cost?: BuildingUpgradeCost;
  } {
    const b = this.buildings.find((x) => x.uid === uid);
    if (!b) return { ok: false, reason: '建筑不存在' };
    if (b.level >= MAX_BUILDING_LEVEL) return { ok: false, reason: '已达最高 4 阶' };
    if (b.upgradeTargetLevel) {
      const pct = Math.round((b.upgradeProgress ?? 0) * 100);
      return { ok: false, reason: `工匠施工中 ${pct}%` };
    }
    const cost = getNextUpgradeSpec(b.defId, b.level, this.difficulty);
    if (!cost) return { ok: false, reason: '已满阶' };
    const reqTech = this.getRequiredTechForBuildingLevel(cost.toLevel);
    if (this.isBarracksRequiredForEngineers() && (!this.hasPlayerBarracks() || this.artisans.length === 0)) {
      return {
        ok: false,
        reason: '⛺ 缺少行军兵营与工程士兵！请先建造【行军兵营】以解锁设施升阶！',
        needsArtisan: true,
        requiredTech: reqTech,
        cost
      };
    }
    if (this.techLevel < reqTech) {
      return { ok: false, reason: `需先将主营升至 T${reqTech}`, requiredTech: reqTech, cost };
    }
    if (this.grain < cost.grain) {
      return { ok: false, reason: `粮草不足 (需 ${cost.grain})`, requiredTech: reqTech, cost };
    }
    if (this.iron < cost.iron) {
      return { ok: false, reason: `铁矿不足 (需 ${cost.iron})`, requiredTech: reqTech, cost };
    }
    if (this.getAvailableCoins() < cost.coins) {
      return { ok: false, reason: `钱财不足 (需 ${cost.coins})`, requiredTech: reqTech, cost };
    }
    if (this.getIdleArtisanCount() <= 0) {
      return {
        ok: false,
        reason: '工匠忙碌中，点击【+雇工】或稍候',
        needsArtisan: true,
        requiredTech: reqTech,
        cost
      };
    }
    return { ok: true, requiredTech: reqTech, cost };
  }

  getBuildingUpgradeInfo(uid: number): BuildingUpgradeInfo | null {
    const b = this.buildings.find((x) => x.uid === uid);
    if (!b) return null;
    const currentSpec = getBuildingTierSpec(b.defId, b.level);
    const cost = getNextUpgradeSpec(b.defId, b.level, this.difficulty);
    const chk = this.canUpgradeBuilding(uid);
    return {
      building: b,
      currentSpec,
      nextSpec: cost?.nextSpec ?? null,
      cost,
      requiredTech: chk.requiredTech ?? (cost ? this.getRequiredTechForBuildingLevel(cost.toLevel) : 3),
      isUpgrading: Boolean(b.upgradeTargetLevel),
      progress: b.upgradeProgress ?? 0,
      canUpgrade: chk.ok,
      reason: chk.reason,
      needsArtisan: Boolean(chk.needsArtisan)
    };
  }

  getBestAutoUpgradeCandidate(): { building: BuildingInstance; info: BuildingUpgradeInfo } | null {
    if (this.outcome !== 'playing' || this.buildings.length === 0) return null;
    const roleWeight: Record<BuildingId, number> = {
      granary: this.elapsedTotal < 90 ? 36 : 20,
      foundry: 32,
      arrow_tower: 28,
      barracks: 25,
      trebuchet: 24,
      barricade: 16
    };
    let best: { building: BuildingInstance; info: BuildingUpgradeInfo; score: number } | null = null;
    for (const b of this.buildings) {
      const info = this.getBuildingUpgradeInfo(b.uid);
      if (!info || !info.canUpgrade || !info.cost) continue;
      const tierPriority = (5 - b.level) * 26;
      const totalCost = info.cost.grain + info.cost.iron * 1.5 + info.cost.coins * 1.25;
      const score = tierPriority + (roleWeight[b.defId] ?? 18) - totalCost * 0.035;
      if (!best || score > best.score) {
        best = { building: b, info, score };
      }
    }
    return best ? { building: best.building, info: best.info } : null;
  }

  autoUpgradeBestBuilding(): boolean {
    if (this.isBarracksRequiredForEngineers() && (!this.hasPlayerBarracks() || this.artisans.length === 0)) {
      this.showToast('⛺ 缺少行军兵营与工程士兵！请先建造【行军兵营】以解锁设施升阶！', 2.8);
      return false;
    }
    const cand = this.getBestAutoUpgradeCandidate();
    if (!cand) {
      this.showToast('当前暂无立即可升阶建筑（请检查粮/铁/钱或空闲工匠）', 2.2);
      return false;
    }
    this.inspect = { kind: 'building', uid: cand.building.uid };
    this.selection = null;
    const ok = this.upgradeBuilding(cand.building.uid);
    if (ok) {
      const visW = this.getVisibleWorldW();
      if (cand.building.x < this.cameraX + 70 || cand.building.x > this.cameraX + visW - 70) {
        this.centerCameraOnWorldX(cand.building.x);
      }
      this.vfx.addText(
        cand.building.x,
        cand.building.y - 44,
        `⬆ 快捷升阶 → Lv.${cand.building.level + 1}`,
        '#7ef2a6',
        14
      );
    }
    return ok;
  }

  skipTutorial(): void {
    this.tutorialStep = null;
    saveStore.markTutorialDone();
    if (this.deploymentHoldActive) {
      this.releaseDeploymentHold();
    }
    sound.playClick();
  }

  private resetStageProgressLoopState(): void {
    this.stageBossSpawned = false;
    this.stageBossSlain = false;
    this.tacticalSiegeWin = false;
    this.stageCombosTriggered = 0;
    this.stageElementalReactions = 0;
    this.deploymentHoldActive = false;
    this.bossGateLockToastShown = false;
    this.activeEndgameChallengeId = null;
    this.reviveUsedThisMatch = false;
    this.speed3xUnlockedThisMatch = false;
    this.doubleRewardClaimedThisMatch = false;
    this.reviveInvulnTimer = 0;
    this.bossInterruptsCount = 0;
    this.killSpreeCount = 0;
    this.killSpreeTimer = 0;
    this.killSpreeHighestTier = 0;
    this.trickleGrainAccum = 0;
    this.trickleIronAccum = 0;
    this.stratagemRerollUsedThisWave = false;
    this.lastPlacedUndo = null;
    this.barricadeBlastCooldowns.clear();
    this.sapperDefusedUids.clear();
    this.sapperDetonatedUids.clear();
    this.activeBannerBearers.length = 0;
    this.bannerAuraPulseAccum = 0;
    this.lastReactionPos = null;
    this.inElementalChainAmpSplash = false;
    this.aiBridgeReinforceCooldown = 0;
    this.devOverwhelmingAccelAnnounced = false;
  }

  /**
   * 1-Tap Smart Ultimate: unleashes a ready Combo Ultimate first, otherwise triggers the
   * highest-priority ready Hero Ultimate (prioritizing heroes closest to a charging Boss).
   */
  castSmartUltimate(): { cast: boolean; kind?: 'combo' | 'hero'; label?: string } {
    if (this.outcome !== 'playing' || this.awaitingStratagem) {
      return { cast: false };
    }
    if (this.comboEnergy >= 100) {
      for (const c of COMBO_DEFS) {
        if (this.isComboFullActive(c.id)) {
          if (this.triggerComboUltimate(c.id)) {
            return { cast: true, kind: 'combo', label: c.ultName };
          }
        }
      }
    }
    const readyHeroes = this.heroes.filter((h) => h.hp > 0 && h.rage >= 100);
    if (readyHeroes.length > 0) {
      const chargingBoss =
        this.enemies.find((e) => e.isBoss && e.hp > 0 && (e.bossChargeTimer ?? 0) > 0) ??
        this.getActiveBoss();
      let chosen = readyHeroes[0];
      if (chargingBoss) {
        let bestDist = Infinity;
        for (const h of readyHeroes) {
          const d = Math.hypot(h.x - chargingBoss.x, h.y - chargingBoss.y);
          if (d < bestDist) {
            bestDist = d;
            chosen = h;
          }
        }
      } else {
        for (const h of readyHeroes) {
          if (h.atk > chosen.atk) chosen = h;
        }
      }
      if (this.triggerHeroSkill(chosen.uid)) {
        return { cast: true, kind: 'hero', label: HERO_DEFS[chosen.defId].skillName };
      }
    }
    this.showToast(
      getLocale() === 'en-US'
        ? '⚡ Combo Energy & Hero Rage still charging — keep fighting!'
        : '⚡ 合体战意与名将怒气尚未攒满，继续交锋蓄力！',
      1.8
    );
    return { cast: false };
  }

  /**
   * Tactical Counterplay: Interrupting a telegraphed Boss charge with Stun, ArmorBreak, Charm,
   * Artillery, Hero Ult, or Combo Ult cancels the Boss nuke and awards burst damage + grain + combo energy!
   */
  tryInterruptChargingBoss(enemy: EnemyInstance, sourceLabel = '破招打断'): boolean {
    if (!enemy.isBoss || enemy.hp <= 0 || !(enemy.bossChargeTimer && enemy.bossChargeTimer > 0)) {
      return false;
    }
    const canceledSkill = enemy.bossChargeSkillName ?? '蓄力绝技';
    const rewards = computeBossInterruptRewards(enemy.maxHp, this.hasStratagem('boss_hunter_bounty'));
    enemy.bossChargeTimer = 0;
    enemy.bossChargeMax = 0;
    enemy.bossChargeSkillName = undefined;
    enemy.bossSkillTimer = 9.0;
    enemy.stunTimer = Math.max(enemy.stunTimer, rewards.stunSec);
    enemy.statuses.armorBreak = Math.max(enemy.statuses.armorBreak, rewards.armorBreakSec);

    this.bossInterruptsCount++;
    const counterDmg = rewards.counterDmg;
    this.grain += rewards.grainReward;
    this.gainComboEnergy(rewards.comboEnergyReward);
    this.bumpStreak(2);
    this.triggerHitStop(0.055);
    this.vfx.triggerShake(5.5, 0.24);
    this.vfx.addWave(enemy.x, enemy.y, 132, '#fde047', 0.45);
    this.vfx.burst(enemy.x, enemy.y, '#fef08a', 22, 160, 4.5);
    this.vfx.addText(
      enemy.x,
      enemy.y - 48,
      `💥 ${sourceLabel}！+${rewards.grainReward}粮 +${rewards.comboEnergyReward}%战意`,
      '#fde047',
      17
    );
    const sfxExt = sound as typeof sound & { playBossInterrupt?: () => void };
    if (typeof sfxExt.playBossInterrupt === 'function') sfxExt.playBossInterrupt();
    else sound.playCombo();
    this.haptic(26);
    this.showToast(
      `💥 ${sourceLabel}！成功击破【${enemy.name}】蓄力【${canceledSkill}】，眩晕破甲并赏 +${rewards.grainReward}粮/+${rewards.comboEnergyReward}%战意！`,
      3.0
    );
    this.logEvent(
      'boss',
      `💥 ${sourceLabel}！打断【${enemy.name}】蓄力【${canceledSkill}】，破甲 5.5s 并赏 +${rewards.grainReward}粮/+${rewards.comboEnergyReward}%战意！`
    );
    this.damageEnemy(enemy, counterDmg, true, `破招 -${counterDmg}`, '#fde047');
    return true;
  }

  private executeBossSignatureSkill(e: EnemyInstance): void {
    const spec = getBossChargeSkillSpec(e.kind);
    e.bossChargeTimer = 0;
    e.bossChargeMax = 0;
    e.bossChargeSkillName = undefined;
    e.bossSkillTimer = 8.0;

    this.vfx.addWave(e.x, e.y, spec.radius, spec.color, 0.48);
    this.vfx.burst(e.x, e.y, spec.color, 18, 145, 4.4);
    this.vfx.triggerShake(5.2, 0.26);
    this.vfx.addText(e.x, e.y - 40, `⚠ ${e.name} · ${spec.name}!`, spec.color, 16);
    sound.playExplosion();

    for (const h of this.heroes) {
      if (h.hp > 0 && Math.hypot(h.x - e.x, h.y - e.y) <= spec.radius) {
        this.damageHero(h, spec.heroDmg);
      }
    }
    for (const b of this.buildings) {
      if (b.hp > 0 && Math.hypot(b.x - e.x, b.y - e.y) <= spec.radius) {
        b.hp -= spec.bldDmg;
        b.hitFlash = 0.16;
      }
    }
    if (spec.shieldSec) {
      e.shieldTimer = Math.max(e.shieldTimer ?? 0, spec.shieldSec);
    }
    if (spec.fortifyRadius) {
      for (const allyE of this.enemies) {
        if (allyE.hp > 0 && Math.hypot(allyE.x - e.x, allyE.y - e.y) <= spec.fortifyRadius) {
          allyE.shieldTimer = Math.max(allyE.shieldTimer ?? 0, 4.0);
        }
      }
    }
  }

  private recordKillSpree(enemy: EnemyInstance): void {
    this.killSpreeCount++;
    this.killSpreeTimer = 3.2;
    if (this.killSpreeCount >= 15 && this.killSpreeHighestTier < 15) {
      this.killSpreeHighestTier = 15;
      this.grain += 75;
      this.gainComboEnergy(22);
      this.vfx.triggerFlash('#fde047', 0.22);
      this.vfx.addText(enemy.x, enemy.y - 52, '👑 十五连破阵无双! +75粮 +22%战意', '#fde047', 18);
      sound.playCombo();
      this.showToast('👑 十五连斩无双清场！赏赐 +75 粮草 / +22% 合体战意！', 2.4);
    } else if (this.killSpreeCount >= 10 && this.killSpreeHighestTier < 10) {
      this.killSpreeHighestTier = 10;
      this.grain += 45;
      this.gainComboEnergy(15);
      this.vfx.addWave(enemy.x, enemy.y, 105, '#fb923c', 0.36);
      this.vfx.addText(enemy.x, enemy.y - 46, '🔥 十连无双! +45粮 +15%战意', '#fb923c', 17);
      sound.playCombo();
    } else if (this.killSpreeCount >= 5 && this.killSpreeHighestTier < 5) {
      this.killSpreeHighestTier = 5;
      this.grain += 20;
      this.gainComboEnergy(8);
      this.vfx.addText(enemy.x, enemy.y - 40, '⚔ 五连斩! +20粮 +8%战意', '#fde68a', 15);
      sound.playGrain();
    }
  }

  // ==================== Pure-IAA Rewarded Video & Endgame Challenge Hooks ====================

  canOfferRevive(): boolean {
    if (this.reviveUsedThisMatch) return false;
    if (this.outcome === 'lost') return true;
    return this.outcome === 'playing' && this.ownHp > 0 && this.ownHp / Math.max(1, this.ownMaxHp) <= 0.25;
  }

  /**
   * Pure-IAA REVIVE reward (max 1 per match):
   * Restores 50% Citadel HP, knocks back & stuns advancing enemies, and resumes battle if just defeated.
   */
  applyIaaRevive(): boolean {
    if (this.reviveUsedThisMatch) return false;
    this.reviveUsedThisMatch = true;
    const healAmt = Math.round(this.ownMaxHp * 0.5);
    this.ownHp = Math.min(this.ownMaxHp, Math.max(0, this.ownHp) + healAmt);
    this.reviveInvulnTimer = 2.8;
    if (this.outcome === 'lost') {
      this.outcome = 'playing';
      this.lastBattleLoot = null;
      this.doubleRewardClaimedThisMatch = false;
    }
    this.paused = false;
    this.systemPaused = false;

    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      e.x = Math.min(this.enemyFortressX - 24, e.x + (e.isBoss ? 120 : 260));
      e.stunTimer = Math.max(e.stunTimer, e.isBoss ? 1.1 : 1.8);
      e.chargeBuffTimer = 0;
    }
    this.vfx.triggerFlash('#ffd166', 0.35);
    this.vfx.triggerShake(7.5, 0.36);
    this.vfx.addWave(PLAYER_CITADEL_X + 60, STAGE_H * 0.5, 340, '#ffd166', 0.55);
    this.vfx.burst(PLAYER_CITADEL_X + 80, STAGE_H * 0.5, '#ffe066', 24, 180, 4.8);
    this.vfx.showBanner('绝境逢生 · 城防复苏！', `城防恢复 +${healAmt} 耐久并震退前方敌军！`, '#ffd166', 2.2);
    sound.playCombo();
    this.showToast(`🔥 绝境复活生效！城防恢复 +${healAmt} 并震退敌军！`, 2.8);
    this.onModalStateChange?.();
    return true;
  }

  /** Pure-IAA SPEED_3X reward: unlocks 3x turbo battle speed for the remainder of the current match. */
  applyIaaSpeed3xUnlock(): boolean {
    this.speed3xUnlockedThisMatch = true;
    this.timeScale = 3;
    this.showToast('⚡ 已解锁本局 3 倍速畅爽推关！', 2.4);
    sound.playFocusLock();
    return true;
  }

  /** Pure-IAA REFRESH_HERO reward: grants emergency supply (+120 Grain / +50 Iron) & resets hero cooldowns. */
  applyIaaSupplyRefresh(): boolean {
    this.grain += 120;
    this.iron += 50;
    for (const key in this.heroCooldowns) {
      this.heroCooldowns[key as HeroId] = 0;
    }
    this.heroRecoveryTimers.clear();
    this.vfx.addWave(this.getFrontlineWorldX(), STAGE_H * 0.5, 160, '#4ade80', 0.42);
    this.vfx.burst(this.getFrontlineWorldX(), STAGE_H * 0.5, '#fde047', 16, 120, 4);
    this.showToast('💰 急调军饷到位：+120粮 / +50铁，全体名将整备清零！', 2.8);
    sound.playGrain();
    sound.playCoin();
    return true;
  }

  /** Pure-IAA FREE_ULTIMATE reward: charges comboEnergy & all live heroes to 100% and triggers ready combo! */
  applyIaaFreeUltimate(): boolean {
    this.comboEnergy = 100;
    for (const h of this.heroes) {
      if (h.hp > 0) h.rage = 100;
    }
    for (const c of COMBO_DEFS) {
      if (this.isComboFullActive(c.id)) {
        return this.triggerComboUltimate(c.id);
      }
    }
    const lead = this.heroes.find((h) => h.hp > 0);
    if (lead) {
      this.triggerHeroSkill(lead.uid);
    } else {
      this.showToast('🌟 合体战意已满 100%！部署名将即可释放无双大招！', 2.6);
      sound.playCombo();
    }
    return true;
  }

  /** Pure-IAA DOUBLE_REWARD reward (max 1 per settled match): doubles coins & refined iron into treasury. */
  applyIaaDoubleReward(): { ok: boolean; bonusCoins: number; bonusIron: number } {
    if (this.doubleRewardClaimedThisMatch || !this.lastBattleLoot) {
      return { ok: false, bonusCoins: 0, bonusIron: 0 };
    }
    this.doubleRewardClaimedThisMatch = true;
    const bonusCoins = Math.max(15, this.lastBattleLoot.coinsEarned);
    const bonusIron = Math.max(5, this.lastBattleLoot.refinedIronEarned);
    saveStore.data.treasury.coins += bonusCoins;
    saveStore.data.treasury.refinedIron += bonusIron;
    saveStore.save();
    this.lastBattleLoot = {
      ...this.lastBattleLoot,
      coinsEarned: this.lastBattleLoot.coinsEarned + bonusCoins,
      refinedIronEarned: this.lastBattleLoot.refinedIronEarned + bonusIron,
      totalCoinsAfter: saveStore.data.treasury.coins,
      totalRefinedIronAfter: saveStore.data.treasury.refinedIron
    };
    sound.playCoin();
    this.showToast(`🎁 双倍结算领取成功：额外 +${bonusCoins} 铜钱 / +${bonusIron} 精铁！`, 2.8);
    return { ok: true, bonusCoins, bonusIron };
  }

  /**
   * Launches a preset Video Channels CPS "Clutch Comeback" Endgame Challenge (Phase 3.4).
   */
  startEndgameChallenge(challengeId: EndgameChallengeId, playIntroSound = true): void {
    const def = getEndgameChallenge(challengeId);
    this.startCampaign(def.baseCampaignId, playIntroSound);
    this.activeEndgameChallengeId = def.id;
    this.deploymentHoldActive = false;
    this.tutorialStep = null;

    this.techLevel = def.techLevel;
    this.grain = 9999;
    this.iron = 9999;

    // Place clutch board presets cleanly
    for (const preset of def.presets) {
      this.selection =
        preset.kind === 'building'
          ? { kind: 'building', id: preset.id as BuildingId }
          : { kind: 'hero', id: preset.id as HeroId };
      this.placeOnTile(preset.row, preset.col, false);
      if (preset.kind === 'building') {
        const b = this.buildings[this.buildings.length - 1];
        if (b && preset.hpRatio !== undefined) {
          b.hp = Math.max(20, Math.round(b.maxHp * preset.hpRatio));
        }
      } else {
        const h = this.heroes[this.heroes.length - 1];
        if (h) {
          if (preset.rage !== undefined) h.rage = preset.rage;
          if (preset.stance) h.stance = preset.stance;
        }
      }
    }
    this.selection = null;
    this.lastPlacedUndo = null;
    this.grain = def.startGrain;
    this.iron = def.startIron;
    this.ownHp = Math.max(50, Math.round(this.ownMaxHp * def.citadelHpRatio));
    this.enemyFortressHp = Math.max(
      Math.ceil(this.enemyFortressMaxHp * 0.25),
      Math.round(this.enemyFortressMaxHp * def.enemyFortressHpRatio)
    );
    this.comboEnergy = def.startComboEnergy;

    // Spawn immediate pressure wave so action erupts within 1 second!
    this.currentWaveIdx = Math.max(0, this.campaign.waves.length - 1);
    this.pendingSpawns = [];
    this.enemies = [];
    for (const pe of def.initialEnemies) {
      this.spawnEnemy(pe.kind, pe.row);
      const spawned = this.enemies[this.enemies.length - 1];
      if (spawned) {
        spawned.x = pe.x;
        if (pe.hpRatio !== undefined) {
          spawned.hp = Math.max(40, Math.round(spawned.maxHp * pe.hpRatio));
        }
        if (pe.chargeBuffSec) {
          spawned.chargeBuffTimer = pe.chargeBuffSec;
        }
      }
    }

    this.vfx.showBanner(def.shortTitle, def.cpsHookLine, '#fbbf24', 2.4);
    this.showToast(def.subtitle, 3.4);
  }

  isEnemyFortressBossLocked(): boolean {
    if (this.pvpMode !== 'campaign') return false;
    if (this.gameMode !== 'defense' && this.gameMode !== 'trial') return false;
    const floorRatio = this.campaign.bossGateFortressFloorRatio ?? 0;
    return floorRatio > 0 && !this.stageBossSlain;
  }

  getEnemyFortressBossLockName(): string {
    if (getLocale() === 'en-US') {
      return this.campaign.stageBossNameEn ?? 'Stage Boss';
    }
    return this.campaign.stageBossNameZh ?? '本关主将';
  }

  getStarBreakdown(): CampaignStarBreakdown {
    return computeCampaignStarBreakdown({
      ownHp: this.ownHp,
      ownMaxHp: this.ownMaxHp,
      pvpMode: this.pvpMode,
      gameMode: this.gameMode,
      campaign: this.campaign,
      stageBossSlain: this.stageBossSlain,
      tacticalSiegeWin: this.tacticalSiegeWin,
      stageCombosTriggered: this.stageCombosTriggered,
      stageElementalReactions: this.stageElementalReactions
    });
  }

  releaseDeploymentHold(): boolean {
    if (!this.deploymentHoldActive) return false;
    this.deploymentHoldActive = false;
    if (this.pendingSpawns.length > 0) {
      const firstTrigger = this.pendingSpawns[0].triggerTime;
      const targetFirst = this.waveElapsed + 1.1;
      if (firstTrigger > targetFirst) {
        const shift = firstTrigger - targetFirst;
        for (const sp of this.pendingSpawns) {
          sp.triggerTime = Math.max(this.waveElapsed + 0.1, sp.triggerTime - shift);
        }
      }
    }
    sound.playFormationHorn();
    const msg = t('deployHold.started');
    this.showToast(msg, 2.8);
    this.logEvent('info', msg);
    this.onModalStateChange?.();
    return true;
  }

  getNextMainStoryCampaignId(): CampaignId | null {
    if (this.gameMode !== 'defense' || isPvpMode(this.pvpMode)) return null;
    if (this.campaign.id === 'guandu') return 'yiling';
    if (this.campaign.id === 'yiling') return null;
    const idx = MAIN_STORY_CAMPAIGN_IDS.indexOf(this.campaign.id as CampaignId);
    if (idx < 0 || idx + 1 >= MAIN_STORY_CAMPAIGN_IDS.length) {
      return null;
    }
    return MAIN_STORY_CAMPAIGN_IDS[idx + 1];
  }

  /**
   * Full 6-chapter Story progression chain (`hulao -> bowang -> changban -> chibi -> guandu -> yiling`).
   * Preserves `getNextMainStoryCampaignId()` 4-stage legacy contract while enabling seamless Chibi -> Guandu -> Yiling flow!
   */
  getNextStoryCampaignId(): CampaignId | null {
    if (this.gameMode !== 'defense' || isPvpMode(this.pvpMode)) return null;
    const chain: readonly CampaignId[] = ['hulao', 'bowang', 'changban', 'chibi', 'guandu', 'yiling'];
    const idx = chain.indexOf(this.campaign.id as CampaignId);
    if (idx < 0 || idx + 1 >= chain.length) return null;
    return chain[idx + 1];
  }

  /**
   * Returns the next viral Endgame Challenge ID (prioritizing the next uncleared puzzle, else wrapping sequentially).
   */
  getNextEndgameChallengeId(): EndgameChallengeId | null {
    if (!this.activeEndgameChallengeId) return null;
    const idx = ENDGAME_CHALLENGES.findIndex((c) => c.id === this.activeEndgameChallengeId);
    if (idx < 0) return ENDGAME_CHALLENGES[0]?.id ?? null;
    for (let step = 1; step < ENDGAME_CHALLENGES.length; step++) {
      const cand = ENDGAME_CHALLENGES[(idx + step) % ENDGAME_CHALLENGES.length];
      if (!saveStore.getEndgameClear(cand.id)) {
        return cand.id;
      }
    }
    return ENDGAME_CHALLENGES[(idx + 1) % ENDGAME_CHALLENGES.length]?.id ?? null;
  }

  getTutorialHint(): TutorialHint | null {
    if (this.tutorialStep === null || this.outcome !== 'playing') return null;
    const en = getLocale() === 'en-US';
    if (this.tutorialStep === 0) {
      return {
        step: 0,
        total: 4,
        badge: en ? 'Drill 1/4' : '新手军务 1/4',
        text: en
          ? 'Select [Granary] and build on the glowing tile to generate Grain & Coins!'
          : '选【屯田粮仓】建在发光推荐格，自动收粮赚钱财！',
        highlightCell: { row: 2, col: 1 }
      };
    }
    if (this.tutorialStep === 1) {
      const targetBld = this.buildings[0];
      return {
        step: 1,
        total: 4,
        badge: en ? 'Drill 2/4' : '新手军务 2/4',
        text: en
          ? 'Click your Granary -> tap [⬆ Dispatch Artisan Upgrade] to evolve it to Lv.2!'
          : '点刚建好的建筑 → 点【⬆ 派遣工匠进阶】升 Lv.2 体验外观与产出进化！',
        highlightBuildingUid: targetBld?.uid
      };
    }
    if (this.tutorialStep === 2) {
      return {
        step: 2,
        total: 4,
        badge: en ? 'Drill 3/4' : '新手军务 3/4',
        text: en
          ? 'Switch to [Heroes] to deploy a Three Kingdoms General, or build a [Barracks]!'
          : '切【三国名将】部署 1 位名将，或造 1 座【行军兵营】派兵反推！'
      };
    }
    return {
      step: 3,
      total: 4,
      badge: en ? 'Drill 4/4' : '新手军务 4/4',
      text: en
        ? 'Trigger [🔥 Artillery / 🥁 Reinforce] or upgrade another building to claim your bonus!'
        : '点【🔥炮火 / 🥁急援】释放统帅令，或再进阶任意建筑领新手大礼！'
    };
  }

  private advanceTutorial(trigger: 'build' | 'upgrade' | 'hero' | 'barracks' | 'skill' | 'combo'): void {
    if (this.tutorialStep === null) return;
    if (this.tutorialStep === 0 && trigger === 'build') {
      this.tutorialStep = 1;
      return;
    }
    if (this.tutorialStep === 1 && trigger === 'upgrade') {
      this.tutorialStep = 2;
      return;
    }
    if (this.tutorialStep === 2 && (trigger === 'hero' || trigger === 'barracks')) {
      this.tutorialStep = 3;
      return;
    }
    if (this.tutorialStep === 3 && (trigger === 'skill' || trigger === 'combo' || trigger === 'upgrade')) {
      this.tutorialStep = null;
      saveStore.markTutorialDone();
      this.coins += 120;
      const gotArtisan = this.spawnAdditionalArtisan('🎉 新手军务奖 +1工匠!');
      this.vfx.triggerFlash('#6df29c', 0.24);
      this.vfx.showBanner(
        '🎉 新手军务达成！',
        gotArtisan
          ? '赏赐 +120 钱财 与 +1 名工匠，尽情进阶 4 阶神工设施！'
          : '赏赐 +120 钱财，尽情进阶 4 阶神工设施！',
        '#6df29c',
        2.6
      );
      this.showToast(
        gotArtisan
          ? '🎉 新手军务完成！获得 +120 钱财 +1 名工匠！'
          : '🎉 新手军务完成！获得 +120 钱财！',
        3.2
      );
      this.logEvent('dev', '🎉 完成新手军务，获得 +120 钱财' + (gotArtisan ? '与 +1 工匠！' : '！'));
      sound.playVictory();
    }
  }

  /**
   * Shared helper for Smart Frontline Auto-Follow Camera:
   * Returns the world X coordinate of the active clash / leading frontline enemy.
   */
  getFrontlineWorldPos(): { x: number; y: number } {
    if (this.isRts2DMap()) {
      const selH = this.getSelectedHeroes();
      const selA = this.getSelectedAllies();
      const selCount = selH.length + selA.length;
      if (selCount > 0) {
        let sx = 0;
        let sy = 0;
        for (const h of selH) {
          sx += h.x;
          sy += h.y;
        }
        for (const a of selA) {
          sx += a.x;
          sy += a.y;
        }
        return { x: sx / selCount, y: sy / selCount };
      }
      // Otherwise nearest visible enemy threatening our citadel, else our citadel!
      let closestThreat: EnemyInstance | null = null;
      let bestDist = Infinity;
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        if (this.isFogActive() && this.getFogAtWorld(e.x, e.y) < 2) continue;
        const d = Math.hypot(e.x - this.playerCitadelPos.x, e.y - this.playerCitadelPos.y);
        if (d < bestDist) {
          bestDist = d;
          closestThreat = e;
        }
      }
      if (closestThreat) return { x: closestThreat.x, y: closestThreat.y };
      return { x: this.playerCitadelPos.x, y: this.playerCitadelPos.y };
    }
    return { x: this.getFrontlineWorldX(), y: STAGE_H / 2 };
  }

  getFrontlineWorldX(): number {
    if (this.isRts2DMap()) {
      return this.getFrontlineWorldPos().x;
    }
    let leftmostEnemyX = Infinity;
    for (const e of this.enemies) {
      if (e.hp > 0 && e.x < leftmostEnemyX) {
        leftmostEnemyX = e.x;
      }
    }
    if (Number.isFinite(leftmostEnemyX)) {
      return Math.max(VIEW_W / 2, Math.min(this.worldW - VIEW_W / 2, leftmostEnemyX - 60));
    }
    let rightmostPushX = -Infinity;
    for (const h of this.heroes) {
      if (h.stance === 'assault' && h.x > rightmostPushX) rightmostPushX = h.x;
    }
    for (const a of this.allies) {
      if (a.hp > 0 && a.x > rightmostPushX) rightmostPushX = a.x;
    }
    if (Number.isFinite(rightmostPushX)) {
      return Math.max(VIEW_W / 2, Math.min(this.worldW - VIEW_W / 2, rightmostPushX + 90));
    }
    return VIEW_W / 2;
  }

  logEvent(kind: BattleLogEntry['kind'], text: string): void {
    const total = Math.max(0, Math.floor(this.elapsedTotal));
    const mm = String(Math.floor(total / 60)).padStart(2, '0');
    const ss = String(total % 60).padStart(2, '0');
    this.battleLog.push({
      id: this.nextLogId++,
      timeStr: `${mm}:${ss}`,
      text,
      kind
    });
    if (this.battleLog.length > 40) {
      this.battleLog.shift();
    }
  }

  selectHeroesInWorldRect(x1: number, y1: number, x2: number, y2: number): number {
    const minX = Math.min(x1, x2) - 26;
    const maxX = Math.max(x1, x2) + 26;
    const minY = Math.min(y1, y2) - 26;
    const maxY = Math.max(y1, y2) + 26;
    this.selectedHeroUids.clear();
    this.selectedAllyUids.clear();
    for (const h of this.heroes) {
      if (h.hp > 0 && h.x >= minX && h.x <= maxX && h.y >= minY && h.y <= maxY) {
        this.selectedHeroUids.add(h.uid);
      }
    }
    for (const a of this.allies) {
      if (a.hp > 0 && a.x >= minX && a.x <= maxX && a.y >= minY && a.y <= maxY) {
        this.selectedAllyUids.add(a.uid);
      }
    }
    const total = this.selectedHeroUids.size + this.selectedAllyUids.size;
    if (this.selectedHeroUids.size === 1 && this.selectedAllyUids.size === 0) {
      const onlyUid = Array.from(this.selectedHeroUids)[0];
      this.inspect = { kind: 'hero', uid: onlyUid };
    } else if (total > 0) {
      this.inspect = null;
      sound.playClick();
    }
    return total;
  }

  selectUnitsInWorldRect(x1: number, y1: number, x2: number, y2: number): number {
    return this.selectHeroesInWorldRect(x1, y1, x2, y2);
  }

  getSelectedHeroes(): HeroInstance[] {
    if (this.selectedHeroUids.size === 0) return [];
    const alive: HeroInstance[] = [];
    for (const h of this.heroes) {
      if (h.hp > 0 && this.selectedHeroUids.has(h.uid)) {
        alive.push(h);
      }
    }
    return alive;
  }

  getSelectedAllies(): AllyUnit[] {
    if (this.selectedAllyUids.size === 0) return [];
    const alive: AllyUnit[] = [];
    for (const a of this.allies) {
      if (a.hp > 0 && this.selectedAllyUids.has(a.uid)) {
        alive.push(a);
      }
    }
    return alive;
  }

  getTotalSelectedArmyCount(): { heroes: number; allies: number; total: number } {
    const heroes = this.getSelectedHeroes().length;
    const allies = this.getSelectedAllies().length;
    return { heroes, allies, total: heroes + allies };
  }

  getAllyAtWorld(worldX: number, worldY: number): AllyUnit | null {
    let best: AllyUnit | null = null;
    let bestDist = 28;
    for (const a of this.allies) {
      if (a.hp <= 0) continue;
      const d = Math.hypot(a.x - worldX, a.y - worldY);
      if (d <= bestDist) {
        bestDist = d;
        best = a;
      }
    }
    return best;
  }

  selectSingleAlly(uid: number, selectSimilar = false): number {
    const target = this.allies.find((a) => a.uid === uid && a.hp > 0);
    if (!target) return 0;
    this.selectedHeroUids.clear();
    this.selectedAllyUids.clear();
    this.inspect = null;
    this.selection = null;
    this.selectedAllyUids.add(target.uid);
    if (selectSimilar) {
      for (const a of this.allies) {
        if (
          a.hp > 0 &&
          a.kind === target.kind &&
          Math.hypot(a.x - target.x, a.y - target.y) <= 450
        ) {
          this.selectedAllyUids.add(a.uid);
        }
      }
    }
    sound.playClick();
    return this.selectedAllyUids.size;
  }

  getArmyClassCounts(): {
    total: number;
    cavalry: number;
    infantry: number;
    ranged: number;
    flying: number;
    heroes: number;
  } {
    let cavalry = 0;
    let infantry = 0;
    let ranged = 0;
    let flying = 0;
    let heroes = 0;
    for (const h of this.heroes) {
      if (h.hp <= 0) continue;
      heroes++;
      const cls = getHeroTroopClass(h.defId);
      if (cls === 'cavalry') cavalry++;
      else if (cls === 'ranged') ranged++;
      else infantry++;
    }
    for (const a of this.allies) {
      if (a.hp <= 0) continue;
      if (a.kind === 'sky_kite' || a.isFlying) flying++;
      else if (a.kind === 'cavalry') cavalry++;
      else infantry++;
    }
    return {
      total: cavalry + infantry + ranged + flying,
      cavalry,
      infantry,
      ranged,
      flying,
      heroes
    };
  }

  selectArmyByClass(cls: ArmySelectClassId, opts?: { focusCamera?: boolean }): number {
    this.selectedHeroUids.clear();
    this.selectedAllyUids.clear();
    this.selection = null;
    this.rallyPlacementClass = null;
    this.repositionHeroUid = null;
    if (this.inspect?.kind === 'building' || this.inspect?.kind === 'bridge') {
      this.inspect = null;
    }

    const matchedHeroes: HeroInstance[] = [];
    const matchedAllies: AllyUnit[] = [];

    if (cls !== 'flying') {
      for (const h of this.heroes) {
        if (h.hp <= 0) continue;
        if (cls === 'heroes' || getHeroTroopClass(h.defId) === cls) {
          matchedHeroes.push(h);
          this.selectedHeroUids.add(h.uid);
        }
      }
    }
    if (cls === 'cavalry' || cls === 'infantry' || cls === 'flying') {
      for (const a of this.allies) {
        if (a.hp <= 0) continue;
        const isFly = Boolean(a.kind === 'sky_kite' || a.isFlying);
        if (
          (cls === 'flying' && isFly) ||
          (cls === 'cavalry' && !isFly && a.kind === 'cavalry') ||
          (cls === 'infantry' && !isFly && (a.kind === 'footman' || a.kind === 'elite'))
        ) {
          matchedAllies.push(a);
          this.selectedAllyUids.add(a.uid);
        }
      }
    }

    const total = matchedHeroes.length + matchedAllies.length;
    if (matchedHeroes.length === 1 && matchedAllies.length === 0) {
      this.inspect = { kind: 'hero', uid: matchedHeroes[0].uid };
    } else {
      this.inspect = null;
    }

    if (total === 0) {
      const emptyMsg =
        cls === 'flying'
          ? '🦅 当前暂无在场【天工火鸢】，请先建造【行军兵营】与【铁匠工坊】后招募！'
          : cls === 'cavalry'
          ? '🐎 当前暂无在场骑兵系单位，请建造【行军兵营】训练骑兵或派遣赵云/吕布！'
          : cls === 'infantry'
          ? '🛡 当前暂无在场步兵系单位，请建造【行军兵营】或派遣近战名将！'
          : cls === 'ranged'
          ? '🏹 当前暂无在场弓弩谋士名将，请先派遣远程名将登场！'
          : '🎖 当前暂无已部署名将，请先派遣名将登场！';
      this.showToast(emptyMsg, 2.2);
      sound.playClick();
      return 0;
    }

    const okMsg =
      cls === 'flying'
        ? `🦅 已全选【天工火鸢】共 ${total} 架！跨河飞越绝壁轰炸 · 右键指定目标或桥梁`
        : cls === 'cavalry'
        ? `🐎 已全选【骑兵系】共 ${total} 骑！右键进攻 · G固守 · Shift+D回防 · K攻敌`
        : cls === 'infantry'
        ? `🛡 已全选【步兵系】共 ${total} 员！右键进攻 · G固守 · Shift+D回防 · K攻敌`
        : cls === 'ranged'
        ? `🏹 已全选【弓弩谋士】共 ${total} 员！右键进攻 · G固守 · Shift+D回防 · K攻敌`
        : `🎖 已全选【全部名将】共 ${total} 将！右键进攻 · G固守 · Shift+D回防 · K攻敌`;
    this.showToast(okMsg, 2.5);
    sound.playFormationHorn();

    if (opts?.focusCamera) {
      let sumX = 0;
      let sumY = 0;
      for (const h of matchedHeroes) {
        sumX += h.x;
        sumY += h.y;
      }
      for (const a of matchedAllies) {
        sumX += a.x;
        sumY += a.y;
      }
      if (this.isRts2DMap()) {
        this.centerCameraOnWorldPos(sumX / total, sumY / total, false);
      } else {
        this.centerCameraOnWorldX(sumX / total, false);
      }
    }
    return total;
  }

  selectAllFieldArmy(): number {
    this.selectedHeroUids.clear();
    this.selectedAllyUids.clear();
    this.selection = null;
    this.rallyPlacementClass = null;
    this.repositionHeroUid = null;
    for (const h of this.heroes) {
      if (h.hp > 0) this.selectedHeroUids.add(h.uid);
    }
    for (const a of this.allies) {
      if (a.hp > 0) this.selectedAllyUids.add(a.uid);
    }
    const hCount = this.selectedHeroUids.size;
    const aCount = this.selectedAllyUids.size;
    const total = hCount + aCount;
    if (hCount === 1 && aCount === 0) {
      this.inspect = { kind: 'hero', uid: Array.from(this.selectedHeroUids)[0] };
    } else {
      this.inspect = null;
    }
    if (total > 0) {
      this.showToast(`⚔ 已全选战场大军（${hCount}名将 + ${aCount}精兵）！`, 2.2);
      sound.playFormationHorn();
    } else {
      this.showToast('当前战场暂无出战兵马，请先派遣名将或修建兵营！', 2.0);
      sound.playClick();
    }
    return total;
  }

  clearSquadSelection(): void {
    this.selectedHeroUids.clear();
    this.selectedAllyUids.clear();
  }

  setSelectedHeroesStance(stance: 'guard' | 'assault'): number {
    const squad = this.getSelectedHeroes();
    if (squad.length < 2) {
      return this.setAllHeroesStance(stance);
    }
    let changed = 0;
    for (const h of squad) {
      if (h.stance !== stance) {
        h.stance = stance;
        changed++;
        this.vfx.burst(h.x, h.y, stance === 'guard' ? '#6cc4ff' : '#ff6b6b', 6, 65, 2.8);
      }
    }
    if (changed > 0) {
      const label = stance === 'assault' ? '【突击】' : '【固守】';
      this.showToast(`🎖 已命选中编队 (${squad.length}将) 切换${label}！`, 2.0);
      sound.playDrum();
      this.onActionEvent?.('stance');
    }
    return changed;
  }

  triggerSelectedHeroesSkills(): number {
    const squad = this.getSelectedHeroes();
    let fired = 0;
    for (const h of squad) {
      if (h.rage >= 100 && this.triggerHeroSkill(h.uid)) {
        fired++;
      }
    }
    if (fired === 0 && squad.length > 0) {
      this.showToast('选中编队暂无满怒名将！', 1.6);
    }
    return fired;
  }

  assignSquadGroup(slot: 1 | 2 | 3): number {
    let heroIds = this.getSelectedHeroes().map((h) => h.uid);
    const allyIds = this.getSelectedAllies().map((a) => a.uid);
    if (heroIds.length === 0 && allyIds.length === 0 && this.inspect?.kind === 'hero') {
      heroIds = [this.inspect.uid];
    }
    const total = heroIds.length + allyIds.length;
    if (total === 0) {
      this.showToast(`请先框选或点选兵马，再按 Shift+F${slot} / Ctrl+${slot} 编队！`, 2.2);
      return 0;
    }
    this.squadGroups[slot] = heroIds;
    this.squadAllyGroups[slot] = allyIds;
    const desc =
      allyIds.length > 0
        ? `${heroIds.length}将 + ${allyIds.length}兵`
        : `${heroIds.length}名将`;
    this.showToast(`🎖 已编入【第${slot}编队】(${desc}) — 按 F${slot} 快速调度！`, 2.2);
    sound.playClick();
    return total;
  }

  recallSquadGroup(slot: 1 | 2 | 3): number {
    const aliveHeroIds = this.squadGroups[slot].filter((uid) =>
      this.heroes.some((h) => h.uid === uid && h.hp > 0)
    );
    const aliveAllyIds = this.squadAllyGroups[slot].filter((uid) =>
      this.allies.some((a) => a.uid === uid && a.hp > 0)
    );
    this.squadGroups[slot] = aliveHeroIds;
    this.squadAllyGroups[slot] = aliveAllyIds;
    const total = aliveHeroIds.length + aliveAllyIds.length;
    if (total === 0) {
      this.showToast(`【第${slot}编队】暂无在场兵马，请先框选后编队！`, 1.8);
      return 0;
    }
    this.selectedHeroUids = new Set(aliveHeroIds);
    this.selectedAllyUids = new Set(aliveAllyIds);
    this.inspect =
      aliveHeroIds.length === 1 && aliveAllyIds.length === 0
        ? { kind: 'hero', uid: aliveHeroIds[0] }
        : null;
    let sumX = 0;
    let sumY = 0;
    for (const uid of aliveHeroIds) {
      const h = this.heroes.find((x) => x.uid === uid);
      if (h) {
        sumX += h.x;
        sumY += h.y;
      }
    }
    for (const uid of aliveAllyIds) {
      const a = this.allies.find((x) => x.uid === uid);
      if (a) {
        sumX += a.x;
        sumY += a.y;
      }
    }
    if (this.isRts2DMap()) {
      this.centerCameraOnWorldPos(sumX / total, sumY / total);
    } else {
      this.centerCameraOnWorldX(sumX / total);
    }
    sound.playClick();
    return total;
  }

  saveCustomSquad(slot: 1 | 2 | 3): number {
    return this.assignSquadGroup(slot);
  }

  recallCustomSquad(slot: 1 | 2 | 3): number {
    return this.recallSquadGroup(slot);
  }

  cycleSelectedArmyStance(): 'guard' | 'assault' | null {
    const { heroes, allies } = this.gatherCommandArmy(true);
    const total = heroes.length + allies.length;
    if (total === 0) {
      this.showToast('⚔ 当前暂无可切换姿态的兵马！', 1.8);
      return null;
    }
    let guardCount = 0;
    for (const h of heroes) {
      if (h.stance === 'guard' || h.cmdMode === 'hold') guardCount++;
    }
    for (const a of allies) {
      if (a.holdingLine || a.cmdMode === 'hold') guardCount++;
    }
    const nextStance: 'guard' | 'assault' = guardCount > total / 2 ? 'assault' : 'guard';
    for (const h of heroes) {
      h.stance = nextStance;
      if (nextStance === 'guard') {
        h.cmdMode = 'hold';
        h.cmdTargetX = h.x;
        h.cmdTargetY = h.y;
        h.cmdTargetUid = null;
        h.cmdTargetKind = null;
      } else {
        h.cmdMode = 'auto';
        h.cmdTargetUid = null;
        h.cmdTargetKind = null;
      }
      this.vfx.burst(h.x, h.y, nextStance === 'guard' ? '#6cc4ff' : '#ff6b6b', 6, 65, 2.8);
    }
    for (const a of allies) {
      if (nextStance === 'guard') {
        a.cmdMode = 'hold';
        a.cmdTargetX = a.x;
        a.cmdTargetY = a.y;
        a.cmdTargetUid = null;
        a.cmdTargetKind = null;
        a.holdingLine = true;
      } else {
        a.cmdMode = 'auto';
        a.cmdTargetUid = null;
        a.cmdTargetKind = null;
        a.holdingLine = false;
      }
    }
    this.showToast(
      nextStance === 'assault'
        ? `⚔ 已命编队 (${total}单位) 切换【突击进攻】！`
        : `🛡 已命编队 (${total}单位) 切换【固守列阵】！`,
      2.2
    );
    sound.playDrum();
    this.onActionEvent?.('stance');
    return nextStance;
  }

  armAttackMove(): void {
    if (this.outcome !== 'playing') return;
    this.selection = null;
    this.repositionHeroUid = null;
    this.activeCommanderSkill = null;
    this.rallyPlacementClass = null;
    this.attackMoveArmed = true;
    this.showToast('⚔ 请点击战场或沙盘目标位置，命大军进军强攻（右键取消）！', 2.6);
    sound.playClick();
  }

  addMarchWaypoint(x: number, y: number, kind: MarchWaypointEffect['kind'], maxAge = 1.45): void {
    this.marchWaypoints.push({
      id: this.nextWaypointId++,
      x: Math.max(GRID_X + 12, Math.min(this.worldW - 12, x)),
      y: Math.max(GRID_Y + 12, Math.min(this.worldHeight - 12, y)),
      kind,
      age: 0,
      maxAge
    });
    if (this.marchWaypoints.length > 14) {
      this.marchWaypoints.shift();
    }
  }

  private updateMarchWaypoints(rawDt: number): void {
    for (let i = this.marchWaypoints.length - 1; i >= 0; i--) {
      this.marchWaypoints[i].age += rawDt;
      if (this.marchWaypoints[i].age >= this.marchWaypoints[i].maxAge) {
        this.marchWaypoints.splice(i, 1);
      }
    }
  }

  private computeFormationOffset(index: number, total: number): { dx: number; dy: number } {
    if (total <= 1 || index === 0) return { dx: 0, dy: 0 };
    let ring = 1;
    let remaining = index - 1;
    while (true) {
      const slots = ring * 6;
      if (remaining < slots) {
        const ang = (remaining / slots) * Math.PI * 2 + ring * 0.35;
        const rad = ring * 30;
        return { dx: Math.cos(ang) * rad, dy: Math.sin(ang) * rad };
      }
      remaining -= slots;
      ring++;
    }
  }

  private clampPointToPassableWorld(x: number, y: number): { x: number; y: number; row: number; col: number } {
    const rawCol = Math.floor((x - GRID_X) / CELL_W);
    const rawRow = Math.floor((y - GRID_Y) / CELL_H);
    const col = Math.max(0, Math.min(this.gridCols - 1, rawCol));
    const row = Math.max(0, Math.min(this.gridRows - 1, rawRow));
    if (this.isCellPassableForGround(row, col)) {
      return {
        x: Math.max(GRID_X + 18, Math.min(GRID_X + this.gridCols * CELL_W - 18, x)),
        y: Math.max(GRID_Y + 18, Math.min(GRID_Y + this.gridRows * CELL_H - 18, y)),
        row,
        col
      };
    }
    const safe = this.findNearestPassableCell(row, col, 0, this.gridCols - 1);
    const center = this.cellCenter(safe.row, safe.col);
    return { x: center.x, y: center.y, row: safe.row, col: safe.col };
  }

  private gatherCommandArmy(autoSelectAllIfEmpty: boolean): { heroes: HeroInstance[]; allies: AllyUnit[] } {
    let heroes = this.getSelectedHeroes();
    let allies = this.getSelectedAllies();
    if (heroes.length === 0 && allies.length === 0 && autoSelectAllIfEmpty) {
      this.selectedHeroUids.clear();
      this.selectedAllyUids.clear();
      for (const h of this.heroes) {
        if (h.hp > 0) this.selectedHeroUids.add(h.uid);
      }
      for (const a of this.allies) {
        if (a.hp > 0) this.selectedAllyUids.add(a.uid);
      }
      heroes = this.getSelectedHeroes();
      allies = this.getSelectedAllies();
    }
    return { heroes, allies };
  }

  findUnexploredExploreCell(fromX = this.playerCitadelPos.x, fromY = this.playerCitadelPos.y): {
    row: number;
    col: number;
    x: number;
    y: number;
  } {
    let bestNeutralCell: { row: number; col: number } | null = null;
    let bestNeutralScore = -Infinity;
    let bestAnyCell: { row: number; col: number } | null = null;
    let bestAnyScore = -Infinity;
    const hideEnemyCitadel = this.isRts2DMap() && !this.enemyBaseDiscovered;
    const enemyAvoidRadius = 2.8 * CELL_W;

    for (let r = 0; r < this.gridRows; r++) {
      for (let c = 0; c < this.gridCols; c++) {
        if (!this.isCellPassableForGround(r, c)) continue;
        const fog = this.getFogAtCell(r, c);
        if (fog !== 0) continue;
        const pos = this.cellCenter(r, c);
        const dist = Math.hypot(pos.x - fromX, pos.y - fromY);
        // Prefer deep unexplored neutral corners / mid-map quadrants with deterministic tie-break
        const score = dist + ((r * 7 + c * 13) % 11) * 8;
        if (score > bestAnyScore) {
          bestAnyScore = score;
          bestAnyCell = { row: r, col: c };
        }
        if (
          !hideEnemyCitadel ||
          Math.hypot(pos.x - this.enemyCitadelPos.x, pos.y - this.enemyCitadelPos.y) > enemyAvoidRadius
        ) {
          if (score > bestNeutralScore) {
            bestNeutralScore = score;
            bestNeutralCell = { row: r, col: c };
          }
        }
      }
    }
    const chosen = bestNeutralCell ?? bestAnyCell;
    if (chosen) {
      const p = this.cellCenter(chosen.row, chosen.col);
      return { row: chosen.row, col: chosen.col, x: p.x, y: p.y };
    }
    // All cells explored -> default to enemyCitadelPos or map center
    const fallback = this.enemyBaseDiscovered
      ? this.enemyCitadelPos
      : this.findNearestPassableCell(Math.floor(this.gridRows / 2), Math.floor(this.gridCols / 2));
    const fp = this.cellCenter(fallback.row, fallback.col);
    return { row: fallback.row, col: fallback.col, x: fp.x, y: fp.y };
  }

  issueArmyMoveOrder(
    worldX: number,
    worldY: number,
    mode: 'attack_move' | 'move' = 'attack_move'
  ): number {
    this.attackMoveArmed = false;
    const { heroes, allies } = this.gatherCommandArmy(mode === 'attack_move');
    const total = heroes.length + allies.length;
    if (total === 0) {
      this.showToast('⚔ 当前暂无可调遣兵马，请先派遣名将或修建兵营！', 2.0);
      return 0;
    }

    const basePt = this.clampPointToPassableWorld(worldX, worldY);
    const clampedFlyX = Math.max(GRID_X + 18, Math.min(this.worldW - 18, worldX));
    const clampedFlyY = Math.max(GRID_Y + 18, Math.min(this.worldHeight - 18, worldY));
    let idx = 0;
    for (const h of heroes) {
      const off = this.computeFormationOffset(idx++, total);
      const slot = this.clampPointToPassableWorld(basePt.x + off.dx, basePt.y + off.dy);
      this.unitBridgeTargets.delete(h.uid);
      h.cmdMode = mode;
      h.cmdTargetX = slot.x;
      h.cmdTargetY = slot.y;
      h.cmdTargetUid = null;
      h.cmdTargetKind = null;
      h.stance = 'assault';
    }
    for (const a of allies) {
      const off = this.computeFormationOffset(idx++, total);
      const isFly = Boolean(a.isFlying || a.kind === 'sky_kite');
      const slot = isFly
        ? {
            x: Math.max(GRID_X + 18, Math.min(this.worldW - 18, clampedFlyX + off.dx)),
            y: Math.max(GRID_Y + 18, Math.min(this.worldHeight - 18, clampedFlyY + off.dy))
          }
        : this.clampPointToPassableWorld(basePt.x + off.dx, basePt.y + off.dy);
      this.unitBridgeTargets.delete(a.uid);
      a.cmdMode = mode;
      a.cmdTargetX = slot.x;
      a.cmdTargetY = slot.y;
      a.cmdTargetUid = null;
      a.cmdTargetKind = null;
      a.holdingLine = false;
    }

    this.addMarchWaypoint(basePt.x, basePt.y, mode === 'attack_move' ? 'attack' : 'move');
    this.vfx.addClickRipple(
      basePt.x,
      basePt.y,
      mode === 'attack_move' ? '#ff7b54' : '#58f0b8',
      52,
      0.38
    );
    sound.playFormationHorn();
    return total;
  }

  issueArmyTargetOrder(
    worldX: number,
    worldY: number
  ): { kind: 'attack' | 'move' | 'none'; count: number } {
    this.attackMoveArmed = false;
    const fogActive = this.isFogActive();

    let targetKind: 'enemy' | 'rival_building' | 'rival_hero' | 'enemy_citadel' | null = null;
    let targetUid: number | null = null;
    let targetX = worldX;
    let targetY = worldY;

    // 1. Living visible enemy unit
    let bestEnemyDist = 38;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (fogActive && this.getFogAtWorld(e.x, e.y) < 2) continue;
      const rad = e.isBoss ? 48 : 38;
      const d = Math.hypot(e.x - worldX, e.y - worldY);
      if (d <= rad && d <= bestEnemyDist + (e.isBoss ? 10 : 0)) {
        bestEnemyDist = d;
        targetKind = 'enemy';
        targetUid = e.uid;
        targetX = e.x;
        targetY = e.y;
      }
    }

    // 2. Visible rival hero
    if (!targetKind && this.isDualBaseMode()) {
      for (const rh of this.rivalHeroes) {
        if (rh.hp <= 0) continue;
        if (fogActive && this.getFogAtCell(rh.row, rh.col) < 2) continue;
        if (Math.hypot(rh.x - worldX, rh.y - worldY) <= 42) {
          targetKind = 'rival_hero';
          targetUid = rh.uid;
          targetX = rh.x;
          targetY = rh.y;
          break;
        }
      }
    }

    // 3. Visible rival building
    if (!targetKind && this.isDualBaseMode()) {
      for (const rb of this.rivalBuildings) {
        if (rb.hp <= 0) continue;
        if (fogActive && this.getFogAtCell(rb.row, rb.col) < 1) continue;
        if (Math.hypot(rb.x - worldX, rb.y - worldY) <= 48) {
          targetKind = 'rival_building';
          targetUid = rb.uid;
          targetX = rb.x;
          targetY = rb.y;
          break;
        }
      }
    }

    // 4. Visible Enemy Sovereign or Discovered Enemy Citadel
    if (
      !targetKind &&
      this.isRts2DMap() &&
      this.enemySovereign &&
      this.enemySovereign.status !== 'captured' &&
      (this.enemyBaseDiscovered || this.getFogAtWorld(this.enemySovereign.x, this.enemySovereign.y) >= 2) &&
      Math.hypot(this.enemySovereign.x - worldX, this.enemySovereign.y - worldY) <= 58
    ) {
      targetKind = 'enemy_citadel';
      targetUid = null;
      targetX = this.enemySovereign.x;
      targetY = this.enemySovereign.y;
    }

    if (
      !targetKind &&
      (!this.isRts2DMap() || this.enemyBaseDiscovered) &&
      Math.hypot(this.enemyCitadelPos.x - worldX, this.enemyCitadelPos.y - worldY) <= 68
    ) {
      targetKind = 'enemy_citadel';
      targetUid = null;
      targetX = this.enemyCitadelPos.x;
      targetY = this.enemyCitadelPos.y;
    }

    // 5. v3.6 Right-clicking a visible intact/damaged bridge focuses army to destroy it!
    if (!targetKind && this.isRts2DMap() && this.bridges.length > 0) {
      const clickedBr = this.getBridgeAtWorld(worldX, worldY, 44);
      if (
        clickedBr &&
        (clickedBr.state === 'intact' ||
          clickedBr.state === 'damaged' ||
          (clickedBr.state === 'repairing' && clickedBr.repairingSide === 'enemy')) &&
        (!fogActive || this.getFogAtCell(clickedBr.row, clickedBr.col) >= 1)
      ) {
        const count = this.commandSelectedArmyAttackBridge(clickedBr.id);
        return { kind: count > 0 ? 'attack' : 'none', count };
      }
    }

    if (!targetKind) {
      const moved = this.issueArmyMoveOrder(worldX, worldY, 'attack_move');
      return { kind: moved > 0 ? 'move' : 'none', count: moved };
    }

    const { heroes, allies } = this.gatherCommandArmy(true);
    const total = heroes.length + allies.length;
    if (total === 0) {
      this.showToast('⚔ 当前暂无可调遣兵马！', 1.8);
      return { kind: 'none', count: 0 };
    }

    for (const h of heroes) {
      this.unitBridgeTargets.delete(h.uid);
      h.cmdMode = 'attack_target';
      h.cmdTargetX = targetX;
      h.cmdTargetY = targetY;
      h.cmdTargetUid = targetUid;
      h.cmdTargetKind = targetKind;
      h.stance = 'assault';
    }
    for (const a of allies) {
      this.unitBridgeTargets.delete(a.uid);
      a.cmdMode = 'attack_target';
      a.cmdTargetX = targetX;
      a.cmdTargetY = targetY;
      a.cmdTargetUid = targetUid;
      a.cmdTargetKind = targetKind;
      a.holdingLine = false;
    }

    this.addMarchWaypoint(targetX, targetY, 'attack');
    this.vfx.addClickRipple(targetX, targetY, '#ff4d6d', 58, 0.4);
    sound.playFormationHorn();
    return { kind: 'attack', count: total };
  }

  commandSelectedArmyAttackMove(
    worldX: number,
    worldY: number,
    mode: 'attack_move' | 'move' = 'attack_move'
  ): number {
    return this.issueArmyMoveOrder(worldX, worldY, mode);
  }

  commandSelectedArmyFocusTarget(
    worldX: number,
    worldY: number
  ): { kind: 'attack' | 'move' | 'none'; count: number } {
    return this.issueArmyTargetOrder(worldX, worldY);
  }

  commandSelectedArmyHold(): number {
    this.attackMoveArmed = false;
    const { heroes, allies } = this.gatherCommandArmy(true);
    const total = heroes.length + allies.length;
    if (total === 0) {
      this.showToast('当前战场暂无可固守的兵马，请先派遣名将或修建兵营！', 2.0);
      return 0;
    }
    let sx = 0;
    let sy = 0;
    for (const h of heroes) {
      this.unitBridgeTargets.delete(h.uid);
      h.cmdMode = 'hold';
      h.cmdTargetX = h.x;
      h.cmdTargetY = h.y;
      h.cmdTargetUid = null;
      h.cmdTargetKind = null;
      h.stance = 'guard';
      if (this.isRts2DMap()) {
        const c = this.worldToCell(h.x, h.y);
        if (c) {
          h.homeRow = c.row;
          h.homeCol = c.col;
        }
      }
      sx += h.x;
      sy += h.y;
    }
    for (const a of allies) {
      this.unitBridgeTargets.delete(a.uid);
      a.cmdMode = 'hold';
      a.cmdTargetX = a.x;
      a.cmdTargetY = a.y;
      a.cmdTargetUid = null;
      a.cmdTargetKind = null;
      a.holdingLine = true;
      sx += a.x;
      sy += a.y;
    }
    const cx = sx / total;
    const cy = sy / total;
    this.addMarchWaypoint(cx, cy, 'hold');
    this.vfx.addWave(cx, cy, 72, '#ffd166', 0.36);
    this.showToast(`🛡 已命选中编队 (${total}单位) 原地固守列阵（减伤25%）！`, 2.2);
    sound.playDrum();
    return total;
  }

  commandSelectedArmyDefendBase(): number {
    return this.commandArmyDefendBase();
  }

  commandArmyDefendBase(): number {
    this.attackMoveArmed = false;
    const { heroes, allies } = this.gatherCommandArmy(true);
    const total = heroes.length + allies.length;
    if (total === 0) {
      this.showToast('当前暂无可回援主城的兵马！', 1.8);
      return 0;
    }
    const home = this.isRts2DMap()
      ? this.playerSovereign && this.playerSovereign.status !== 'captured'
        ? { x: this.playerSovereign.x, y: this.playerSovereign.y }
        : this.playerCitadelPos
      : { x: GRID_X + 2.2 * CELL_W, y: STAGE_H / 2 };
    let idx = 0;
    for (const h of heroes) {
      this.unitBridgeTargets.delete(h.uid);
      const off = this.computeFormationOffset(idx++, total);
      const slot = this.clampPointToPassableWorld(home.x + off.dx, home.y + off.dy);
      h.cmdMode = 'defend_base';
      h.cmdTargetX = slot.x;
      h.cmdTargetY = slot.y;
      h.cmdTargetUid = null;
      h.cmdTargetKind = null;
      h.stance = 'assault';
    }
    for (const a of allies) {
      this.unitBridgeTargets.delete(a.uid);
      const off = this.computeFormationOffset(idx++, total);
      const slot = this.clampPointToPassableWorld(home.x + off.dx, home.y + off.dy);
      a.cmdMode = 'defend_base';
      a.cmdTargetX = slot.x;
      a.cmdTargetY = slot.y;
      a.cmdTargetUid = null;
      a.cmdTargetKind = null;
      a.holdingLine = false;
    }
    this.addMarchWaypoint(home.x, home.y, 'defend');
    this.vfx.addWave(home.x, home.y, 92, '#4ee09c', 0.42);
    this.showToast(
      this.isRts2DMap() && this.playerSovereign
        ? `🏯 大军火速回防护驾主公【${this.getPlayerLordName()}】（${total}单位）！`
        : `🏯 大军紧急回援主城（${total}单位）护卫大本营！`,
      2.4
    );
    sound.playFormationHorn();
    return total;
  }

  commandSelectedArmyAssaultEnemy(): number {
    return this.commandArmyAssaultEnemyBase();
  }

  commandArmyAssaultEnemyBase(): number {
    this.attackMoveArmed = false;
    const { heroes, allies } = this.gatherCommandArmy(true);
    const total = heroes.length + allies.length;
    if (total === 0) {
      this.showToast('当前暂无可出击兵马，请先派遣名将或修建兵营！', 2.0);
      return 0;
    }
    if (!this.isRts2DMap() || this.enemyBaseDiscovered) {
      const tgt =
        this.isRts2DMap() && this.enemySovereign && this.enemySovereign.status !== 'captured'
          ? { x: this.enemySovereign.x, y: this.enemySovereign.y }
          : this.isRts2DMap()
          ? this.enemyCitadelPos
          : { x: this.enemyFortressX - 24, y: STAGE_H / 2 };
      let idx = 0;
      for (const h of heroes) {
        this.unitBridgeTargets.delete(h.uid);
        const off = this.computeFormationOffset(idx++, total);
        const slot = this.clampPointToPassableWorld(tgt.x + off.dx * 0.7, tgt.y + off.dy * 0.7);
        h.cmdMode = 'attack_target';
        h.cmdTargetX = slot.x;
        h.cmdTargetY = slot.y;
        h.cmdTargetUid = null;
        h.cmdTargetKind = 'enemy_citadel';
        h.stance = 'assault';
      }
      for (const a of allies) {
        this.unitBridgeTargets.delete(a.uid);
        const off = this.computeFormationOffset(idx++, total);
        const slot = this.clampPointToPassableWorld(tgt.x + off.dx * 0.7, tgt.y + off.dy * 0.7);
        a.cmdMode = 'attack_target';
        a.cmdTargetX = slot.x;
        a.cmdTargetY = slot.y;
        a.cmdTargetUid = null;
        a.cmdTargetKind = 'enemy_citadel';
        a.holdingLine = false;
      }
      this.addMarchWaypoint(tgt.x, tgt.y, 'attack');
      this.vfx.addWave(tgt.x, tgt.y, 96, '#ff595e', 0.44);
      this.showToast(
        this.isRts2DMap() && this.enemySovereign
          ? `⚔ 全军挥师直捣敌营，生擒敌方主公（${total}单位）！`
          : `⚔ 全军挥师直捣敌军阵线（${total}单位）！`,
        2.5
      );
      sound.playFormationHorn();
      return total;
    }

    // Enemy base still hidden in unexplored fog: launch sweeping recon-in-force toward furthest unexplored quadrant!
    const explorePt = this.findUnexploredExploreCell();
    let idx = 0;
    for (const h of heroes) {
      this.unitBridgeTargets.delete(h.uid);
      const off = this.computeFormationOffset(idx++, total);
      const slot = this.clampPointToPassableWorld(explorePt.x + off.dx, explorePt.y + off.dy);
      h.cmdMode = 'attack_move';
      h.cmdTargetX = slot.x;
      h.cmdTargetY = slot.y;
      h.cmdTargetUid = null;
      h.cmdTargetKind = null;
      h.stance = 'assault';
    }
    for (const a of allies) {
      this.unitBridgeTargets.delete(a.uid);
      const off = this.computeFormationOffset(idx++, total);
      const slot = this.clampPointToPassableWorld(explorePt.x + off.dx, explorePt.y + off.dy);
      a.cmdMode = 'attack_move';
      a.cmdTargetX = slot.x;
      a.cmdTargetY = slot.y;
      a.cmdTargetUid = null;
      a.cmdTargetKind = null;
      a.holdingLine = false;
    }
    this.addMarchWaypoint(explorePt.x, explorePt.y, 'attack');
    this.vfx.addWave(explorePt.x, explorePt.y, 88, '#ffd166', 0.4);
    this.showToast('🧭 尚未探明敌营，率军向未知迷雾推进侦察！', 2.8);
    sound.playFormationHorn();
    return total;
  }

  getHoverEntityAt(
    worldX: number,
    worldY: number
  ):
    | { kind: 'hero'; hero: HeroInstance }
    | { kind: 'enemy'; enemy: EnemyInstance }
    | { kind: 'building'; building: BuildingInstance }
    | { kind: 'outpost'; outpost: StrategicOutpost }
    | null {
    for (const h of this.heroes) {
      if (Math.hypot(h.x - worldX, h.y - worldY) <= 34) {
        return { kind: 'hero', hero: h };
      }
    }
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (this.isFogActive() && this.getFogAtWorld(e.x, e.y) < 2) continue;
      if (Math.hypot(e.x - worldX, e.y - worldY) <= (e.isBoss ? 44 : 28)) {
        return { kind: 'enemy', enemy: e };
      }
    }
    for (const b of this.buildings) {
      if (Math.hypot(b.x - worldX, b.y - worldY) <= 34) {
        return { kind: 'building', building: b };
      }
    }
    for (const op of this.outposts) {
      if (Math.hypot(op.x - worldX, op.y - worldY) <= 40) {
        return { kind: 'outpost', outpost: op };
      }
    }
    return null;
  }

  getHoverInteractHint(
    worldX: number,
    worldY: number
  ): {
    cursor: 'default' | 'pointer' | 'crosshair' | 'not-allowed';
    kind: 'none' | 'place_ok' | 'place_bad' | 'skill' | 'reposition' | 'crate' | 'wasteland' | 'hero' | 'building' | 'enemy';
    x?: number;
    y?: number;
    label?: string;
    color?: string;
  } {
    if (this.activeCommanderSkill) {
      return { cursor: 'crosshair', kind: 'skill' };
    }
    if (this.attackMoveArmed) {
      return {
        cursor: 'crosshair',
        kind: 'skill',
        x: worldX,
        y: worldY,
        label: '⚔ 点击下达进军强攻指令 · 右键取消',
        color: '#ff6b6b'
      };
    }
    const cell = this.worldToCell(worldX, worldY);
    if (this.rallyPlacementClass !== null) {
      const meta = TROOP_CLASS_META[this.rallyPlacementClass];
      if (cell) {
        const tile = this.tiles[cell.row]?.[cell.col];
        const pos = this.cellCenter(cell.row, cell.col);
        if (tile && tile.playable === false) {
          const voidHint = this.getVoidTerrainHint(tile.voidKind);
          return {
            cursor: 'not-allowed',
            kind: 'place_bad',
            x: pos.x,
            y: pos.y,
            label: voidHint.label,
            color: voidHint.color
          };
        }
        if (tile && tile.terrain === 'mountain') {
          return {
            cursor: 'not-allowed',
            kind: 'place_bad',
            x: pos.x,
            y: pos.y,
            label: '⛰ 险峰峭壁不可设集结旗',
            color: '#cbd5e1'
          };
        }
        return {
          cursor: 'crosshair',
          kind: 'reposition',
          x: pos.x,
          y: pos.y,
          label: `🚩 点击设定【${meta.shortLabel}】集结阵位 (第${cell.row + 1}路·第${cell.col + 1}列) · 右键取消`,
          color: meta.color
        };
      }
      return {
        cursor: 'not-allowed',
        kind: 'reposition',
        label: `🚩 请点击战场格设定【${meta.shortLabel}】集结阵位 · 右键取消`,
        color: meta.color
      };
    }
    if (this.repositionHeroUid !== null) {
      if (cell) {
        const tile = this.tiles[cell.row]?.[cell.col];
        if (tile && tile.playable === false) {
          const pos = this.cellCenter(cell.row, cell.col);
          const voidHint = this.getVoidTerrainHint(tile.voidKind);
          return {
            cursor: 'not-allowed',
            kind: 'place_bad',
            x: pos.x,
            y: pos.y,
            label: voidHint.label,
            color: voidHint.color
          };
        }
      }
      return { cursor: 'crosshair', kind: 'reposition' };
    }
    if (this.selection) {
      if (cell) {
        const tile = this.tiles[cell.row]?.[cell.col];
        if (tile && tile.playable === false) {
          const pos = this.cellCenter(cell.row, cell.col);
          const voidHint = this.getVoidTerrainHint(tile.voidKind);
          return {
            cursor: 'not-allowed',
            kind: 'place_bad',
            x: pos.x,
            y: pos.y,
            label: voidHint.label,
            color: voidHint.color
          };
        }
      }
      const ok = cell ? this.canPlaceSelectionOnTile(cell.row, cell.col) : false;
      if (!ok && cell && this.isRts2DMap() && !this.isInPlayerBuildZone(cell.row, cell.col)) {
        const pos = this.cellCenter(cell.row, cell.col);
        return {
          cursor: 'not-allowed',
          kind: 'place_bad',
          x: pos.x,
          y: pos.y,
          label: '🏰 超出本营建设范围（需在主城或己方烽火台周边建造）',
          color: '#ff8a75'
        };
      }
      return { cursor: ok ? 'crosshair' : 'not-allowed', kind: ok ? 'place_ok' : 'place_bad' };
    }
    for (const cr of this.crates) {
      if (!cr.collected && Math.hypot(cr.x - worldX, cr.y - worldY) <= 44) {
        return { cursor: 'pointer', kind: 'crate', x: cr.x, y: cr.y, label: '📦 点击拾取军需', color: '#ffe066' };
      }
    }
    const ent = this.getHoverEntityAt(worldX, worldY);
    if (ent) {
      if (ent.kind === 'hero') {
        const ready = ent.hero.rage >= 100;
        return {
          cursor: 'pointer',
          kind: 'hero',
          x: ent.hero.x,
          y: ent.hero.y,
          label: ready ? '⚡ 双击放大招' : undefined,
          color: ready ? '#ffd166' : '#58f0ff'
        };
      }
      if (ent.kind === 'building') {
        const up = this.getBuildingUpgradeInfo(ent.building.uid);
        return {
          cursor: 'pointer',
          kind: 'building',
          x: ent.building.x,
          y: ent.building.y,
          label: up?.canUpgrade ? `⬆ 双击升Lv.${up.nextSpec?.level}` : undefined,
          color: up?.canUpgrade ? '#7ef2a6' : '#ffd166'
        };
      }
      if (ent.kind === 'enemy') {
        return {
          cursor: 'crosshair',
          kind: 'enemy',
          x: ent.enemy.x,
          y: ent.enemy.y,
          label: ent.enemy.isBoss ? '🎯 点击全军集火' : undefined,
          color: '#ff6b6b'
        };
      }
    }
    if (cell) {
      const tile = this.tiles[cell.row]?.[cell.col];
      if (tile && tile.playable === false) {
        const pos = this.cellCenter(cell.row, cell.col);
        const voidHint = this.getVoidTerrainHint(tile.voidKind);
        return {
          cursor: 'not-allowed',
          kind: 'none',
          x: pos.x,
          y: pos.y,
          label: voidHint.label,
          color: voidHint.color
        };
      }
      if (tile?.wasteland && tile.occupantKind === 'none') {
        const pos = this.cellCenter(cell.row, cell.col);
        return {
          cursor: 'pointer',
          kind: 'wasteland',
          x: pos.x,
          y: pos.y,
          label: '🌱 点击开垦 +45粮/+15铁',
          color: '#7ef2a6'
        };
      }
      if (tile?.hasBridge) {
        const pos = this.cellCenter(cell.row, cell.col);
        return {
          cursor: 'default',
          kind: 'none',
          x: pos.x,
          y: pos.y,
          label: '🌉 古渡桥道（全军可畅行）',
          color: '#ffd166'
        };
      }
    }
    return { cursor: 'default', kind: 'none' };
  }

  getOutpostIncome(): { grainPerSec: number; ironPerSec: number; capturedCount: number } {
    const mult = this.hasStratagem('outpost_mastery') ? 1.5 : 1;
    let capturedCount = 0;
    for (const op of this.outposts) {
      if (op.owner === 'player') capturedCount++;
    }
    return {
      grainPerSec: capturedCount * 4.0 * mult,
      ironPerSec: capturedCount * 1.5 * mult,
      capturedCount
    };
  }

  getIncomeRates(): { grainPerSec: number; ironPerSec: number } {
    const econStratMult = this.hasStratagem('grain_harvest') ? 1.35 : 1;
    const diffCfg = getDifficultyConfig(this.difficulty);
    const outpostInc = this.getOutpostIncome();
    let grainPerSec = 7.0 * diffCfg.incomeMult + this.raidIncomeGrain + outpostInc.grainPerSec;
    let ironPerSec = 2.2 * diffCfg.incomeMult + this.raidIncomeIron + outpostInc.ironPerSec;
    for (const b of this.buildings) {
      const spd = this.getBuildingSpeedMult(b);
      const spec = getBuildingTierSpec(b.defId, b.level);
      if (b.defId === 'granary') {
        grainPerSec += ((spec.grainYield ?? 30) * econStratMult * spd) / 7.0;
        if (spec.ironYield) {
          ironPerSec += (spec.ironYield * econStratMult * spd) / 7.0;
        }
      } else if (b.defId === 'foundry') {
        ironPerSec += ((spec.ironYield ?? 14) * econStratMult * spd) / 8.0;
      }
    }
    return {
      grainPerSec: Math.round(grainPerSec * 10) / 10,
      ironPerSec: Math.round(ironPerSec * 10) / 10
    };
  }

  cycleTimeScale(): 1 | 2 | 3 {
    if (isOnlinePvpMode(this.pvpMode)) {
      this.timeScale = 1;
      this.showToast('在线联机保持 1x 实时同步！', 1.8);
      return 1;
    }
    this.timeScale = this.timeScale === 1 ? 2 : this.timeScale === 2 ? 3 : 1;
    return this.timeScale;
  }

  cancelTargeting(): void {
    this.selection = null;
    this.repositionHeroUid = null;
    this.activeCommanderSkill = null;
    this.rallyPlacementClass = null;
    this.attackMoveArmed = false;
  }

  /** Momentum damage multiplier earned from chaining elemental reactions (`reactionStreak`) */
  getStreakDamageMult(): number {
    if (this.reactionStreak >= 8) return 1.45;
    if (this.reactionStreak >= 5) return 1.3;
    if (this.reactionStreak >= 3) return 1.15;
    return 1.0;
  }

  private bumpStreak(amount = 1): void {
    const prev = this.reactionStreak;
    this.reactionStreak += amount;
    this.reactionStreakTimer = 5.5;
    const cur = this.reactionStreak;
    if (this.outcome !== 'playing') return;

    // Reward high elemental combo streaks with tangible tactical momentum!
    const fxX = this.getFrontlineWorldX();
    const fxY = GRID_Y + CELL_H * 1.4;
    if (prev < 3 && cur >= 3) {
      this.gainComboEnergy(4);
      this.vfx.addText(fxX, fxY, '⚡ 三连奇谋 · 元素伤+15%!', '#7ae8ff', 17);
      this.vfx.triggerShake(2.4, 0.16);
    } else if (prev < 5 && cur >= 5) {
      this.grain += 10;
      for (const h of this.heroes) {
        if (h.hp > 0) h.rage = Math.min(100, h.rage + 8);
      }
      this.vfx.addWave(fxX, fxY + 24, 96, '#ff9f43', 0.36);
      this.vfx.addText(fxX, fxY, '🔥 五连破阵 · 元素+30% 全将增怒!', '#ffb347', 18);
      this.vfx.triggerShake(3.6, 0.22);
      sound.playFocusLock();
    } else if ((prev < 8 && cur >= 8) || (cur > 8 && Math.floor(prev / 4) < Math.floor(cur / 4))) {
      this.grain += 18;
      this.iron += 8;
      this.gainComboEnergy(10);
      for (const h of this.heroes) {
        if (h.hp > 0) h.rage = Math.min(100, h.rage + 12);
      }
      this.vfx.addWave(fxX, fxY + 24, 130, '#ffd166', 0.44);
      this.vfx.burst(fxX, fxY + 24, '#ffd166', 18, 140, 4.2);
      this.vfx.addText(fxX, fxY, `🌟 无双连携 ×${cur} · 元素+45% +18粮!`, '#ffe066', 19);
      this.vfx.triggerShake(4.8, 0.26);
      sound.playCombo();
    }
  }

  private initOutposts(): void {
    if (this.activeDevMap && this.activeDevMap.outpostCells.length > 0) {
      this.outposts = this.activeDevMap.outpostCells.map((oc, idx) => {
        const pos = this.cellCenter(oc.row, oc.col);
        return {
          id: idx + 1,
          label: oc.label,
          row: oc.row,
          col: oc.col,
          x: pos.x,
          y: pos.y,
          progress: 0,
          owner: 'neutral'
        };
      });
      return;
    }
    if (this.gridCols >= 20) {
      const c1 = Math.max(6, Math.round(this.gridCols * 0.38));
      const c2 = Math.max(c1 + 2, Math.round(this.gridCols * 0.48));
      const c3 = Math.min(this.gridCols - 7, Math.round(this.gridCols * 0.58));
      const p1 = this.cellCenter(1, c1);
      const p2 = this.cellCenter(2, c2);
      const p3 = this.cellCenter(3, c3);
      this.outposts = [
        { id: 1, label: '西翼矿脉据点', row: 1, col: c1, x: p1.x, y: p1.y, progress: 0, owner: 'neutral' },
        { id: 2, label: '中枢烽火要塞', row: 2, col: c2, x: p2.x, y: p2.y, progress: 0, owner: 'neutral' },
        { id: 3, label: '东翼前哨据点', row: 3, col: c3, x: p3.x, y: p3.y, progress: 0, owner: 'neutral' }
      ];
      return;
    }
    const p1 = this.cellCenter(1, 7);
    const p2 = this.cellCenter(3, 8);
    this.outposts = [
      { id: 1, label: '北烽火据点', row: 1, col: 7, x: p1.x, y: p1.y, progress: 0, owner: 'neutral' },
      { id: 2, label: '南烽火据点', row: 3, col: 8, x: p2.x, y: p2.y, progress: 0, owner: 'neutral' }
    ];
  }

  private resetTacticalAndDualBaseState(cols: number, rows = ROWS): void {
    this.gridCols = cols;
    this.gridRows = rows;
    this.enemyStrategyTimer = 11.5;
    this.activeStrategyAlert = '';
    this.activeStrategyAlertTimer = 0;
    this.activeStrategyLane = -1;
    this.rivalBuildings = [];
    this.rivalHeroes = [];
    this.rivalDecoys = [];
    this.guardHounds = [];
    this.scoutedRivalBuildings = [];
    this.scoutedRivalHeroes = [];
    this.spies = [];
    this.spyCooldown = 0;
    this.scoutCavCooldown = 0;
    this.houndCooldown = 0;
    this.spyRevealTimer = 0;
    this.spyIntel = null;
    this.radarPings = [];
    this.rivalGrain = 135;
    this.rivalIron = 35;
    this.rivalBuildTimer = 3.5;
    this.rivalHeroTimer = 16.0;
    this.rivalSpyDispatchTimer = 28.0;
    this.rivalBaseUnderAttackTimer = 0;
    this.fogUpdateAccum = 0;
    this.lastCitadelAlertSec = -10;
    this.selectedAllyUids.clear();
    this.squadAllyGroups = { 1: [], 2: [], 3: [] };
    this.attackMoveArmed = false;
    this.marchWaypoints = [];
    this.flowFieldCache.clear();
    const isRts2D = rows > ROWS;
    const isDual = isRts2D || cols >= 20;
    this.enemyBaseDiscovered = !isRts2D;
    this.aiDiscoveredPlayerBase = false;
    this.aiMusterCountdownSec = 0;
    this.aiReconScoutTimer = 28.0;
    this.aiNextSearchCornerIdx = 0;
    this.enemyScoutSpottedTimer = 0;
    this.playerSovereign = null;
    this.enemySovereign = null;
    this.rivalGrandAi.reset();
    this.playerInterceptKills = 0;
    this.enemyInterceptKills = 0;
    this.activeCounterReconAlert = '';
    this.activeCounterReconAlertTimer = 0;
    this.lastPlayerSovereignAlarmSec = -20;
    this.enemyHoundDeployTimer = 24.0;
    this.enemySovereignRescueActive = false;
    this.enemyCitadelBreachAnnounced = false;
    this.playerCitadelBreachAnnounced = false;
    this.bridges = [];
    this.unitBridgeTargets.clear();
    this.artisanRepairBridges.clear();
    this.wuTributeTimer = 38.0;
    this.wuPopCarry = 0;
    this.mandateSyncTimer = 0;
    this.lastAntiAirSfxSec = -10;
    this.resetV370GrandStrategyState();
    this.factionMandates = this.createInitialFactionMandates(this.selectedMandateOption, 1);
    this.factionDependencies = buildFactionDependencies(this.factionMandates);
    if (isRts2D) {
      // True 2D RTS continent: starts 100% unexplored (0); recomputeFogOfWar unveils playerSpawn radius!
      this.fogGrid = Array.from({ length: rows }, () =>
        Array.from({ length: cols }, () => 0 as FogLevel)
      );
    } else {
      this.playerCitadelPos = { row: 2, col: 0, x: PLAYER_CITADEL_X, y: STAGE_H / 2 };
      this.enemyCitadelPos = {
        row: 2,
        col: Math.max(0, cols - 1),
        x: GRID_X + cols * CELL_W + 26,
        y: STAGE_H / 2
      };
      const fogStartCol = isDual ? Math.max(8, Math.floor(cols * 0.38)) : cols;
      this.fogGrid = Array.from({ length: rows }, () =>
        Array.from({ length: cols }, (_, c) => (isDual && c >= fogStartCol ? 0 : 2) as FogLevel)
      );
    }
    this.troopStates = this.createInitialTroopStates(isDual);
    this.activeFormation = isDual ? this.detectMatchingFormation() : null;
    this.rallyPlacementClass = null;
  }

  // ==================== v2.9 Per-Class Quick Commands, Custom Hotkeys & Battle Formations ====================

  private createInitialTroopStates(rallyActive: boolean): Record<TroopClassId, TroopClassRuntimeState> {
    const cfgs = this.troopConfigs ?? loadPersistedTroopConfigs();
    return {
      cavalry: {
        classId: 'cavalry',
        order: cfgs.cavalry.defaultOrder,
        rallyRow: 2,
        rallyCol: 5,
        rallyActive,
        pulseTimer: 0,
        lastExecutedNote: ''
      },
      infantry: {
        classId: 'infantry',
        order: cfgs.infantry.defaultOrder,
        rallyRow: 2,
        rallyCol: 7,
        rallyActive,
        pulseTimer: 0,
        lastExecutedNote: ''
      },
      ranged: {
        classId: 'ranged',
        order: cfgs.ranged.defaultOrder,
        rallyRow: 2,
        rallyCol: 4,
        rallyActive,
        pulseTimer: 0,
        lastExecutedNote: ''
      }
    };
  }

  private detectMatchingFormation(): FormationPresetId | null {
    for (const preset of FORMATION_PRESET_LIST) {
      if (
        this.troopStates.cavalry.order === preset.orders.cavalry &&
        this.troopStates.infantry.order === preset.orders.infantry &&
        this.troopStates.ranged.order === preset.orders.ranged
      ) {
        return preset.id;
      }
    }
    return null;
  }

  resolveBestFlankRow(): number {
    if (
      this.spyIntel &&
      this.spyIntel.reliability === 'verified' &&
      this.spyIntel.expiresAtSec > this.elapsedTotal &&
      this.spyIntel.weakestRow >= 0 &&
      this.spyIntel.weakestRow < this.gridRows
    ) {
      const intelRow = this.spyIntel.weakestRow;
      const checkCol = this.isRts2DMap() ? this.playerCitadelPos.col : 0;
      if (isTilePassableForGround(this.tiles[intelRow]?.[checkCol])) {
        return intelRow;
      }
    }
    const midRow = Math.floor(this.gridRows / 2);
    const baseCheckCol = this.isRts2DMap() ? this.playerCitadelPos.col : 0;
    const scoreFlankRow = (r: number): number => {
      let score = 0;
      // Prefer outer flank lanes when passable
      if (r === midRow) score += 6;
      else if (Math.abs(r - midRow) <= 1) score += 2;
      if (!isTilePassableForGround(this.tiles[r]?.[baseCheckCol])) score += 20;
      const maxCol = Math.max(5, this.gridCols - 3);
      for (let c = 4; c <= maxCol; c++) {
        const t = this.tiles[r]?.[c];
        if (!t) continue;
        if (t.playable === false) score += 5;
        else if (t.terrain === 'mountain') score += 4;
        else if (t.terrain === 'water' && !t.hasBridge) score += 3;
      }
      for (const rb of this.rivalBuildings) {
        if (rb.hp > 0 && rb.row === r) score += 2;
      }
      for (const rh of this.rivalHeroes) {
        if (rh.hp > 0 && rh.row === r) score += 4;
      }
      return score;
    };
    let bestRow = 0;
    let bestScore = Infinity;
    const candidateRows =
      this.gridRows === ROWS
        ? [0, 4, 1, 3, 2]
        : Array.from({ length: this.gridRows }, (_, r) => r);
    for (const r of candidateRows) {
      const sc = scoreFlankRow(r);
      if (sc < bestScore) {
        bestScore = sc;
        bestRow = r;
      }
    }
    return bestRow;
  }

  getTroopClassSummaries(): TroopClassSummary[] {
    const classes: TroopClassId[] = ['cavalry', 'infantry', 'ranged'];
    return classes.map((cls) => {
      const meta = TROOP_CLASS_META[cls];
      const cfg = this.troopConfigs[cls];
      const st = this.troopStates[cls];
      const ordMeta = TROOP_ORDER_META[st.order];
      const actOpt = TROOP_QUICK_ACTION_OPTIONS[cls].find((o) => o.kind === cfg.quickAction);

      const allyCount =
        cls === 'cavalry'
          ? this.allies.filter((a) => a.hp > 0 && a.kind === 'cavalry').length
          : cls === 'infantry'
          ? this.allies.filter((a) => a.hp > 0 && a.kind !== 'cavalry').length
          : this.buildings.filter(
              (b) => b.hp > 0 && (b.defId === 'arrow_tower' || b.defId === 'trebuchet')
            ).length;

      let heroCount = 0;
      let readySkills = 0;
      for (const h of this.heroes) {
        if (h.hp <= 0) continue;
        if (getHeroTroopClass(h.defId) === cls) {
          heroCount++;
          if (h.rage >= 100) readySkills++;
        }
      }

      return {
        classId: cls,
        label: meta.label,
        icon: meta.icon,
        order: st.order,
        orderLabel: ordMeta.shortLabel,
        hotkey: cfg.hotkey,
        quickAction: cfg.quickAction,
        quickActionLabel: actOpt?.shortLabel ?? ordMeta.shortLabel,
        allyCount,
        heroCount,
        readySkills,
        rallyRow: st.rallyRow,
        rallyCol: st.rallyCol,
        rallyActive: st.rallyActive
      };
    });
  }

  getTroopClassConfig(classId: TroopClassId): TroopClassQuickConfig {
    return { ...this.troopConfigs[classId] };
  }

  updateTroopClassConfig(
    classId: TroopClassId,
    patch: Partial<Omit<TroopClassQuickConfig, 'classId'>>
  ): void {
    const target = this.troopConfigs[classId];
    if (!target) return;

    if (typeof patch.hotkey === 'string') {
      const nextKey = patch.hotkey.trim().toUpperCase();
      if ((TROOP_SAFE_HOTKEYS as readonly string[]).includes(nextKey) && nextKey !== target.hotkey) {
        for (const otherCls of ['cavalry', 'infantry', 'ranged'] as TroopClassId[]) {
          if (otherCls !== classId && this.troopConfigs[otherCls].hotkey === nextKey) {
            this.troopConfigs[otherCls].hotkey = target.hotkey;
            break;
          }
        }
        target.hotkey = nextKey;
      }
    }

    if (
      patch.quickAction &&
      TROOP_QUICK_ACTION_OPTIONS[classId].some((o) => o.kind === patch.quickAction)
    ) {
      target.quickAction = patch.quickAction;
    }

    if (
      patch.defaultOrder &&
      TROOP_CLASS_META[classId].orders.includes(patch.defaultOrder)
    ) {
      target.defaultOrder = patch.defaultOrder;
    }

    if (classId === 'cavalry' && typeof patch.autoAvoidWater === 'boolean') {
      target.autoAvoidWater = patch.autoAvoidWater;
    }

    persistTroopConfigs(this.troopConfigs);
    this.unlockAchievementId('mixed_arms');
  }

  resetTroopClassConfigs(): void {
    this.troopConfigs = createDefaultTroopConfigs();
    persistTroopConfigs(this.troopConfigs);
    this.showToast('🔄 已恢复各兵种默认快捷键与快捷指令！', 2.2);
    sound.playClick();
  }

  setTroopOrder(classId: TroopClassId, order: TroopOrder, silent = false): void {
    this.setTroopClassOrder(classId, order, silent);
  }

  applyTroopOrder(classId: TroopClassId, order: TroopOrder, silent = false): void {
    this.setTroopClassOrder(classId, order, silent);
  }

  triggerTroopQuickOrder(classId: TroopClassId): string {
    return this.executeTroopQuickAction(classId);
  }

  setTroopClassOrder(classId: TroopClassId, order: TroopOrder, silent = false): void {
    const meta = TROOP_CLASS_META[classId];
    if (!meta.orders.includes(order)) return;

    const st = this.troopStates[classId];
    st.order = order;
    st.rallyActive = true;
    st.pulseTimer = 1.2;
    const ordMeta = TROOP_ORDER_META[order];
    st.lastExecutedNote = ordMeta.label;

    if (classId === 'cavalry') {
      if (order === 'flank') {
        st.rallyRow = this.resolveBestFlankRow();
        st.rallyActive = true;
        for (const a of this.allies) {
          if (a.hp > 0 && a.kind === 'cavalry') {
            a.flankBurstReady = true;
            a.targetRow = st.rallyRow;
          }
        }
      } else if (order === 'rally') {
        st.rallyActive = true;
      }
      for (const a of this.allies) {
        if (a.hp > 0 && a.kind === 'cavalry') {
          a.cmdMode = 'auto';
          a.cmdTargetX = undefined;
          a.cmdTargetY = undefined;
          a.cmdTargetUid = undefined;
          a.cmdTargetKind = undefined;
        }
      }
      const nextStance = order === 'charge' || order === 'flank' ? 'assault' : 'guard';
      for (const h of this.heroes) {
        if (h.hp > 0 && getHeroTroopClass(h.defId) === 'cavalry') {
          h.stance = nextStance;
          h.cmdMode = 'auto';
          h.cmdTargetUid = undefined;
          h.cmdTargetKind = undefined;
        }
      }
    } else if (classId === 'infantry') {
      if (order === 'hold' || order === 'rally') {
        st.rallyActive = true;
      }
      for (const a of this.allies) {
        if (a.hp > 0 && a.kind !== 'cavalry') {
          a.cmdMode = 'auto';
          a.cmdTargetX = undefined;
          a.cmdTargetY = undefined;
          a.cmdTargetUid = undefined;
          a.cmdTargetKind = undefined;
        }
      }
      const nextStance = order === 'advance' ? 'assault' : 'guard';
      for (const h of this.heroes) {
        if (h.hp > 0 && getHeroTroopClass(h.defId) === 'infantry') {
          h.stance = nextStance;
          h.cmdMode = 'auto';
          h.cmdTargetUid = undefined;
          h.cmdTargetKind = undefined;
        }
      }
    } else if (classId === 'ranged') {
      const nextStance = order === 'volley' ? 'assault' : 'guard';
      for (const h of this.heroes) {
        if (h.hp > 0 && getHeroTroopClass(h.defId) === 'ranged') {
          h.stance = nextStance;
          h.cmdMode = 'auto';
          h.cmdTargetUid = undefined;
          h.cmdTargetKind = undefined;
        }
      }
    }

    this.activeFormation = this.detectMatchingFormation();

    // Emit crisp visual command ripples on matching troops & rally point
    const rallyPos = this.cellCenter(st.rallyRow, st.rallyCol);
    this.vfx.addWave(rallyPos.x, rallyPos.y, 64, meta.color, 0.42);
    for (const h of this.heroes) {
      if (h.hp > 0 && getHeroTroopClass(h.defId) === classId) {
        this.vfx.addWave(h.x, h.y, 52, meta.color, 0.36);
      }
    }
    let allyWaves = 0;
    for (const a of this.allies) {
      if (a.hp <= 0 || allyWaves >= 6) continue;
      const match = classId === 'cavalry' ? a.kind === 'cavalry' : classId === 'infantry' ? a.kind !== 'cavalry' : false;
      if (match) {
        this.vfx.addWave(a.x, a.y, 38, meta.color, 0.3);
        allyWaves++;
      }
    }

    if (!silent) {
      const note = `${meta.icon} ${meta.label} → 【${ordMeta.icon} ${ordMeta.label}】`;
      this.showToast(note, 2.2);
      this.logEvent('info', note);
      sound.playFormationHorn();
    }
  }

  executeTroopQuickAction(classId: TroopClassId): string {
    if (this.outcome !== 'playing') return '';
    const cfg = this.troopConfigs[classId];
    const st = this.troopStates[classId];
    const meta = TROOP_CLASS_META[classId];
    let feedback = '';

    switch (cfg.quickAction) {
      case 'toggle_charge_rally': {
        const next: CavalryOrder = st.order === 'charge' ? 'rally' : 'charge';
        this.setTroopClassOrder('cavalry', next);
        feedback = `${meta.icon} ${meta.label}切换为【${TROOP_ORDER_META[next].label}】`;
        break;
      }
      case 'flank_weak_lane': {
        this.setTroopClassOrder('cavalry', 'flank');
        feedback = `🦅 铁骑军侧翼绕袭第 ${this.troopStates.cavalry.rallyRow + 1} 路！`;
        break;
      }
      case 'toggle_hold_advance': {
        const next: InfantryOrder = st.order === 'advance' ? 'hold' : 'advance';
        this.setTroopClassOrder('infantry', next);
        feedback = `${meta.icon} ${meta.label}切换为【${TROOP_ORDER_META[next].label}】`;
        break;
      }
      case 'rally_at_flag': {
        if (classId === 'ranged') {
          st.rallyActive = true;
          st.pulseTimer = 1.4;
          const pos = this.cellCenter(st.rallyRow, st.rallyCol);
          this.centerCameraOnWorldPos(pos.x, pos.y, false);
          this.vfx.addWave(pos.x, pos.y, 76, meta.color, 0.45);
          sound.playFlagPlant();
          feedback = `🏹 视角聚焦弓弩防线（第 ${st.rallyRow + 1} 路）`;
          this.showToast(feedback, 1.8);
        } else {
          this.setTroopClassOrder(classId, 'rally');
          feedback = `${meta.icon} ${meta.label}急驰集结旗（第 ${st.rallyRow + 1} 路·第 ${st.rallyCol + 1} 列）`;
        }
        break;
      }
      case 'retreat_defend': {
        const next: TroopOrder = classId === 'ranged' ? 'protect_flank' : 'retreat';
        this.setTroopClassOrder(classId, next);
        feedback = `${meta.icon} ${meta.label}执行【${TROOP_ORDER_META[next].label}】`;
        break;
      }
      case 'toggle_snipe_volley': {
        const next: RangedOrder = st.order === 'volley' ? 'snipe_boss' : 'volley';
        this.setTroopClassOrder('ranged', next);
        feedback = `${meta.icon} ${meta.label}切换为【${TROOP_ORDER_META[next].label}】`;
        break;
      }
      case 'protect_flank': {
        this.setTroopClassOrder('ranged', 'protect_flank');
        feedback = `🌊 弓弩炮转入【护翼阻敌】优先拦截近城敌军`;
        break;
      }
      case 'select_and_focus': {
        const matchedHeroes = this.heroes.filter((h) => h.hp > 0 && getHeroTroopClass(h.defId) === classId);
        this.selectedHeroUids.clear();
        for (const h of matchedHeroes) {
          this.selectedHeroUids.add(h.uid);
        }
        st.pulseTimer = 1.2;
        if (matchedHeroes.length > 0) {
          const lead = matchedHeroes[0];
          this.inspect = { kind: 'hero', uid: lead.uid };
          this.centerCameraOnWorldPos(lead.x, lead.y, false);
          this.vfx.addWave(lead.x, lead.y, 64, meta.color, 0.42);
          feedback = `${meta.icon} 已选中 ${matchedHeroes.length} 位${meta.shortLabel}名将并聚焦视角`;
        } else {
          const leadAlly =
            classId === 'cavalry'
              ? this.allies.find((a) => a.hp > 0 && a.kind === 'cavalry')
              : classId === 'infantry'
              ? this.allies.find((a) => a.hp > 0 && a.kind !== 'cavalry')
              : undefined;
          const leadBld =
            classId === 'ranged'
              ? this.buildings.find((b) => b.hp > 0 && (b.defId === 'arrow_tower' || b.defId === 'trebuchet'))
              : undefined;
          const focusPos = leadAlly
            ? { x: leadAlly.x, y: leadAlly.y }
            : leadBld
            ? { x: leadBld.x, y: leadBld.y }
            : this.cellCenter(st.rallyRow, st.rallyCol);
          this.centerCameraOnWorldPos(focusPos.x, focusPos.y, false);
          this.vfx.addWave(focusPos.x, focusPos.y, 64, meta.color, 0.42);
          feedback = `${meta.icon} 视角移至${meta.label}阵位`;
        }
        this.showToast(feedback, 1.9);
        sound.playClick();
        break;
      }
      case 'cast_class_skills': {
        let castCount = 0;
        for (const h of this.heroes) {
          if (h.hp > 0 && getHeroTroopClass(h.defId) === classId && h.rage >= 100) {
            if (this.triggerHeroSkill(h.uid)) {
              castCount++;
            }
          }
        }
        st.pulseTimer = 1.2;
        if (castCount > 0) {
          feedback = `${meta.icon} 齐放 ${castCount} 记${meta.shortLabel}名将大招！`;
          this.showToast(feedback, 2.2);
          this.logEvent('info', feedback);
        } else {
          feedback = `${meta.icon} 当前暂无满怒${meta.shortLabel}名将`;
          this.showToast(feedback, 1.7);
          sound.playClick();
        }
        break;
      }
    }

    st.lastExecutedNote = feedback;
    return feedback;
  }

  executeTroopHotkey(keyUpper: string): boolean {
    if (this.outcome !== 'playing') return false;
    const norm = keyUpper.trim().toUpperCase();
    if (!norm) return false;
    for (const cls of ['cavalry', 'infantry', 'ranged'] as TroopClassId[]) {
      if (this.troopConfigs[cls].hotkey.toUpperCase() === norm) {
        this.executeTroopQuickAction(cls);
        return true;
      }
    }
    return false;
  }

  applyFormationPreset(presetId: FormationPresetId): void {
    if (this.outcome !== 'playing') return;
    const preset = FORMATION_PRESETS[presetId];
    if (!preset) return;

    const classes: TroopClassId[] = ['cavalry', 'infantry', 'ranged'];
    if (this.isRts2DMap()) {
      const midR = Math.floor(this.gridRows / 2);
      const midC = Math.floor(this.gridCols / 2);
      const dirR = Math.sign(midR - this.playerCitadelPos.row) || 1;
      const dirC = Math.sign(midC - this.playerCitadelPos.col) || 1;
      const forwardDist: Record<TroopClassId, number> =
        presetId === 'fengshi_charge'
          ? { infantry: 4, cavalry: 5, ranged: 2 }
          : presetId === 'heyi_flank'
          ? { infantry: 3, cavalry: 5, ranged: 2 }
          : { infantry: 3, cavalry: 3, ranged: 2 };
      for (const cls of classes) {
        const st = this.troopStates[cls];
        const d = forwardDist[cls];
        const rawR = Math.max(0, Math.min(this.gridRows - 1, this.playerCitadelPos.row + dirR * Math.round(d * 0.6)));
        const rawC = Math.max(0, Math.min(this.gridCols - 1, this.playerCitadelPos.col + dirC * d));
        const safe = this.findNearestPassableCell(rawR, rawC, 0, this.gridCols - 1);
        st.rallyRow = safe.row;
        st.rallyCol = safe.col;
        st.rallyActive = true;
        st.pulseTimer = 1.4;
      }
      // Reset manual unit overrides so the formation sweeps smoothly across the field
      for (const a of this.allies) {
        a.cmdMode = 'auto';
      }
    } else {
      const maxRallyCol = Math.max(4, this.getPlayerBuildMaxCol());
      const colScale = this.gridCols / 26;
      for (const cls of classes) {
        const st = this.troopStates[cls];
        const scaledCol = Math.max(
          1,
          Math.min(maxRallyCol, Math.round(preset.rallyCols[cls] * colScale))
        );
        const rawRow =
          presetId === 'heyi_flank' && cls === 'cavalry'
            ? this.resolveBestFlankRow()
            : Math.max(0, Math.min(this.gridRows - 1, preset.rallyRows[cls]));
        const safeCell = this.findNearestPassableCell(rawRow, scaledCol, 1, maxRallyCol);
        st.rallyCol = safeCell.col;
        st.rallyRow = safeCell.row;
        st.rallyActive = true;
        st.pulseTimer = 1.4;
      }
      for (const a of this.allies) {
        a.cmdMode = 'auto';
      }
    }

    this.setTroopClassOrder('infantry', preset.orders.infantry, true);
    this.setTroopClassOrder('cavalry', preset.orders.cavalry, true);
    this.setTroopClassOrder('ranged', preset.orders.ranged, true);
    this.activeFormation = presetId;

    const msg = `${preset.icon} 全军变阵【${preset.name}】：${preset.desc}`;
    this.showToast(msg, 2.8);
    this.logEvent('info', msg);
    sound.playFormationHorn();
    this.emitAchievements(recordCareerStat({ formationsUsed: 1 }));
    this.unlockAchievementId('crane_flank');
  }

  cycleFormationPreset(): FormationPresetId {
    const order: FormationPresetId[] = [
      'yulin_guard',
      'fengshi_charge',
      'heyi_flank',
      'juzhong_rally'
    ];
    const idx = this.activeFormation ? order.indexOf(this.activeFormation) : -1;
    const next = order[(idx + 1) % order.length];
    this.applyFormationPreset(next);
    return next;
  }

  armRallyPlacement(classId: TroopClassId): void {
    if (this.outcome !== 'playing') return;
    this.selection = null;
    this.repositionHeroUid = null;
    this.activeCommanderSkill = null;
    this.rallyPlacementClass = classId;
    const meta = TROOP_CLASS_META[classId];
    this.showToast(`🚩 请点击战场格设定【${meta.label}】集结阵位（右键取消）！`, 2.8);
    sound.playClick();
  }

  placeRallyAtCell(row: number, col: number): boolean {
    const cls = this.rallyPlacementClass;
    if (!cls) return false;
    if (row < 0 || row >= this.gridRows || col < 0 || col >= this.gridCols) return false;
    const tile = this.tiles[row]?.[col];
    if (!tile) return false;
    if (tile.playable === false) {
      this.showToast(this.getVoidTerrainHint(tile.voidKind).label, 2.2);
      return false;
    }
    if (tile.terrain === 'mountain') {
      this.showToast('⛰ 险峰峭壁不可设集结旗，请选择可通行战场格！', 2.2);
      return false;
    }

    const st = this.troopStates[cls];
    const meta = TROOP_CLASS_META[cls];
    st.rallyRow = row;
    st.rallyCol = col;
    st.rallyActive = true;
    st.pulseTimer = 1.5;
    this.rallyPlacementClass = null;

    if (cls === 'cavalry' || cls === 'infantry') {
      this.setTroopClassOrder(cls, 'rally', true);
      if (this.isRts2DMap()) {
        for (const a of this.allies) {
          if ((cls === 'cavalry' && a.kind === 'cavalry') || (cls === 'infantry' && a.kind !== 'cavalry')) {
            a.cmdMode = 'auto';
          }
        }
      }
    } else {
      st.lastExecutedNote = `第${row + 1}路·第${col + 1}列防线`;
    }

    const pos = this.cellCenter(row, col);
    this.vfx.addClickRipple(pos.x, pos.y, meta.color, 54);
    this.vfx.addWave(pos.x, pos.y, 78, meta.color, 0.48);
    this.vfx.addText(pos.x, pos.y - 28, `🚩 ${meta.shortLabel}集结阵位!`, meta.color, 15);
    sound.playFlagPlant();
    const note = `🚩 已设立【${meta.label}】集结阵位于第 ${row + 1} 路·第 ${col + 1} 列！`;
    this.showToast(note, 2.3);
    this.logEvent('info', note);
    this.emitAchievements(recordCareerStat({ rallyBannersPlaced: 1 }));
    this.unlockAchievementId('mixed_arms');
    return true;
  }

  setBarracksTrainPref(buildingUid: number, pref: 'auto' | 'infantry' | 'cavalry'): boolean {
    const b = this.buildings.find((x) => x.uid === buildingUid && x.defId === 'barracks');
    if (!b) return false;
    b.trainPref = pref;
    const label =
      pref === 'cavalry' ? '🐎 专练轻骑' : pref === 'infantry' ? '🛡 专练步卒' : '⚙ 自动进阶';
    this.vfx.addText(b.x, b.y - 28, label, '#ffe08a', 13);
    this.showToast(`兵营已切换为【${label}】训练队列！`, 2.0);
    sound.playClick();
    this.unlockAchievementId('mixed_arms');
    return true;
  }

  private resetV370GrandStrategyState(): void {
    this.devMatchElapsedSec = 0;
    this.openingCharterPending = false;
    this.devPhaseIndex = 1;
    this.devVictoryUnlockedAnnounced = false;
    this.factionDependencies = [];
    this.activeWorldEvent = null;
    this.worldEventBuffTimers = {
      harvestSec: 0,
      eastWindSec: 0,
      floodSec: 0,
      allianceDiscountSec: 0
    };
    this.tradePopBonus = 0;
    this.tradePopCarry = 0;
    this.eventPopBonus = 0;
    this.prevTradeSynergyActive = false;
    this.enemySovereignBreachCount = 0;
    this.earlyHoldVictoryAnnounced = false;
    this.envoyWarnedFactions.clear();
    this.worldEventCooldownSec = 85.0;
    this.usedWorldEventIds.clear();
    this.worldEventFogTimer = 0;
    this.floodDefenseBuffSec = 0;
    this.stormRaidBuffSec = 0;
    this.aiBridgeReinforceCooldown = 0;
    this.devOverwhelmingAccelAnnounced = false;
  }

  private isCoalitionBufferActive(): boolean {
    return this.factionDependencies.some((d) => d.kind === 'coalition_buffer' && d.active);
  }

  private damageAllyUnit(a: AllyUnit, rawDmg: number): void {
    let mult = a.holdingLine ? 0.72 : 1;
    if (this.isRts2DMap() && this.isCoalitionBufferActive()) {
      mult *= 0.85;
    }
    const finalDmg = Math.max(1, Math.round(rawDmg * mult));
    a.hp -= finalDmg;
    a.hitFlash = 0.14;
  }

  private findRangedOrderEnemy(
    x: number,
    y: number,
    maxRange: number,
    order: RangedOrder,
    allowFlying = true
  ): EnemyInstance | null {
    if (order === 'snipe_boss') {
      return this.findPrioritySniperTarget(x, y, maxRange, allowFlying);
    }
    if (order === 'protect_flank') {
      let closestToBase: EnemyInstance | null = null;
      let minMetric = Infinity;
      const rts2d = this.isRts2DMap();
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        if (!allowFlying && (e.isFlying || e.kind === 'enemy_sky_kite')) continue;
        if (Math.hypot(e.x - x, e.y - y) <= maxRange) {
          const metric = rts2d
            ? Math.hypot(e.x - this.playerCitadelPos.x, e.y - this.playerCitadelPos.y)
            : e.x;
          if (metric < minMetric) {
            minMetric = metric;
            closestToBase = e;
          }
        }
      }
      return closestToBase;
    }
    return this.findNearestEnemy(x, y, maxRange, this.gridRows, allowFlying);
  }

  // ==================== v2.7–v3.2 2D RTS War Maps, Fog of War, 2D Pathfinding & Map Info ====================

  isDualBaseMode(): boolean {
    return this.gameMode === 'development' && (this.activeDevMap !== null || this.gridCols >= 16);
  }

  isRts2DMap(): boolean {
    return Boolean(this.activeDevMap && this.isDualBaseMode());
  }

  isInPlayerBuildZone(row: number, col: number): boolean {
    if (row < 0 || row >= this.gridRows || col < 0 || col >= this.gridCols) return false;
    const tile = this.tiles[row]?.[col];
    if (!tile || tile.playable === false) return false;
    if (!this.isRts2DMap()) {
      return col <= this.getPlayerBuildMaxCol();
    }
    // Never build directly on top of either citadel anchor tile
    if (row === this.playerCitadelPos.row && col === this.playerCitadelPos.col) return false;
    if (row === this.enemyCitadelPos.row && col === this.enemyCitadelPos.col) return false;
    // Within 5.0 tiles of player citadel OR 3.4 tiles of any player building / player-owned outpost
    if (Math.hypot(row - this.playerCitadelPos.row, col - this.playerCitadelPos.col) <= 5.0) {
      return true;
    }
    for (const b of this.buildings) {
      if (b.hp > 0 && Math.hypot(row - b.row, col - b.col) <= 3.4) {
        return true;
      }
    }
    for (const op of this.outposts) {
      if (op.owner === 'player' && Math.hypot(row - op.row, col - op.col) <= 3.4) {
        return true;
      }
    }
    return false;
  }

  getPlayerBuildMaxCol(): number {
    if (!this.isDualBaseMode()) return this.gridCols - 1;
    if (this.isRts2DMap()) return this.gridCols - 1;
    return Math.min(this.gridCols - 8, Math.floor(this.gridCols * 0.62));
  }

  getRivalCampStartCol(): number {
    if (!this.isDualBaseMode()) return Math.max(0, this.gridCols - 5);
    if (this.isRts2DMap()) return 0;
    return Math.max(this.getPlayerBuildMaxCol() + 2, this.gridCols - 6);
  }

  getHomeVisionMaxCol(): number {
    if (!this.isDualBaseMode()) return this.gridCols - 1;
    if (this.isRts2DMap()) return -1;
    return Math.max(6, Math.min(8, Math.floor(this.gridCols * 0.34)));
  }

  setDevMapSelection(archetype: DevMapArchetypeId, seed: number | null = null): void {
    this.selectedDevMapArchetype = isDevMapArchetypeId(archetype) ? archetype : 'random';
    this.selectedDevMapSeed =
      seed !== null && Number.isFinite(seed) ? (Math.floor(seed) >>> 0) : null;
  }

  getActiveDevMapInfo(): {
    archetype: ConcreteDevMapArchetype;
    seed: number;
    seedCode: string;
    nameZh: string;
    nameEn: string;
    subtitleZh: string;
    subtitleEn: string;
    gridRows: number;
    gridCols: number;
    playerCorner: SpawnCornerId;
    playerCornerZh: string;
    playerCornerEn: string;
    enemyBaseDiscovered: boolean;
    rivalCornerZh: string | null;
    rivalCornerEn: string | null;
  } | null {
    const m = this.activeDevMap;
    if (!m) return null;
    return {
      archetype: m.archetype,
      seed: m.seed,
      seedCode: m.seedCode,
      nameZh: m.nameZh,
      nameEn: m.nameEn,
      subtitleZh: m.subtitleZh,
      subtitleEn: m.subtitleEn,
      gridRows: m.gridRows,
      gridCols: m.gridCols,
      playerCorner: m.playerSpawn.corner,
      playerCornerZh: m.playerSpawn.labelZh,
      playerCornerEn: m.playerSpawn.labelEn,
      enemyBaseDiscovered: this.enemyBaseDiscovered,
      rivalCornerZh: this.enemyBaseDiscovered ? m.rivalSpawn.labelZh : null,
      rivalCornerEn: this.enemyBaseDiscovered ? m.rivalSpawn.labelEn : null
    };
  }

  getVoidTerrainHint(voidKind?: VoidTerrainKind | null): { label: string; color: string } {
    if (voidKind === 'deep_sea') {
      return { label: t('hud.voidDeepSea'), color: '#38bdf8' };
    }
    if (voidKind === 'deep_water') {
      return { label: '🌊 深水江湾（不可建造）', color: '#7dd3fc' };
    }
    if (voidKind === 'ravine') {
      return { label: '🌲 密林深涧（天然屏障）', color: '#86efac' };
    }
    return { label: '⛰ 险峻绝壁（不可通行/建造）', color: '#cbd5e1' };
  }

  isUnbridgedWaterTile(tile: TileState | undefined): boolean {
    if (!tile || tile.terrain !== 'water') return false;
    const bridge = this.getBridgeAtCell(tile.row, tile.col);
    if (bridge) {
      return bridge.state === 'destroyed' || bridge.state === 'repairing';
    }
    return !tile.hasBridge;
  }

  isCellPassableForGround(row: number, col: number): boolean {
    if (row < 0 || row >= this.gridRows) return false;
    const safeC = col < 0 ? 0 : col >= this.gridCols ? this.gridCols - 1 : col;
    const tile = this.tiles[row]?.[safeC];
    if (!tile) return false;
    const bridge = this.getBridgeAtCell(row, safeC);
    if (bridge) {
      return bridge.state === 'intact' || bridge.state === 'damaged';
    }
    return isTilePassableForGround(tile);
  }

  // ==================== v3.6.0 Destructible & Engineer-Repairable Bridges & Flying Motion ====================

  getBridgeAtCell(row: number, col: number): BridgeInstance | null {
    for (const br of this.bridges) {
      if (br.row === row && br.col === col) return br;
    }
    return null;
  }

  getBridgeAtWorld(worldX: number, worldY: number, hitRadius = 46): BridgeInstance | null {
    let best: BridgeInstance | null = null;
    let bestDist = hitRadius;
    for (const br of this.bridges) {
      const d = Math.hypot(br.x - worldX, br.y - worldY);
      if (d <= bestDist) {
        bestDist = d;
        best = br;
      }
    }
    return best;
  }

  private findBridgeBankCell(
    bridge: BridgeInstance,
    fromX: number,
    fromY: number
  ): { row: number; col: number; x: number; y: number } {
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1]
    ];
    let best: { row: number; col: number; x: number; y: number } | null = null;
    let bestDist = Infinity;
    const fromCell = this.worldToCell(fromX, fromY);
    const fromField = fromCell ? this.compute2DFlowField(fromCell.row, fromCell.col) : null;

    for (const [dr, dc] of dirs) {
      const nr = bridge.row + dr;
      const nc = bridge.col + dc;
      if (!this.isCellPassableForGround(nr, nc)) continue;
      if (nr === bridge.row && nc === bridge.col) continue;
      const pt = this.cellCenter(nr, nc);
      const reachable = fromField ? Number.isFinite(fromField[nr]?.[nc] ?? Infinity) : true;
      const d = Math.hypot(pt.x - fromX, pt.y - fromY) + (reachable ? 0 : 12000);
      if (d < bestDist) {
        bestDist = d;
        best = { row: nr, col: nc, x: pt.x, y: pt.y };
      }
    }
    if (best) return best;
    // Fallback: search wider ring around bridge
    for (let rad = 2; rad <= 4; rad++) {
      for (let dr = -rad; dr <= rad; dr++) {
        for (let dc = -rad; dc <= rad; dc++) {
          const nr = bridge.row + dr;
          const nc = bridge.col + dc;
          if (!this.isCellPassableForGround(nr, nc)) continue;
          const pt = this.cellCenter(nr, nc);
          const d = Math.hypot(pt.x - fromX, pt.y - fromY);
          if (d < bestDist) {
            bestDist = d;
            best = { row: nr, col: nc, x: pt.x, y: pt.y };
          }
        }
      }
      if (best) return best;
    }
    const safe = this.findNearestPassableCell(bridge.row, bridge.col);
    const sp = this.cellCenter(safe.row, safe.col);
    return { row: safe.row, col: safe.col, x: sp.x, y: sp.y };
  }

  private evacuateGroundUnitsFromBridge(bridge: BridgeInstance): void {
    const isOnBridge = (x: number, y: number): boolean => {
      const c = this.worldToCell(x, y);
      if (c && c.row === bridge.row && c.col === bridge.col) return true;
      return Math.hypot(x - bridge.x, y - bridge.y) <= CELL_W * 0.46;
    };
    const relocate = (u: { x: number; y: number; row?: number; col?: number }, anchorX: number, anchorY: number) => {
      const bank = this.findBridgeBankCell(bridge, anchorX, anchorY);
      u.x = bank.x + (Math.random() - 0.5) * 14;
      u.y = bank.y + (Math.random() - 0.5) * 14;
      if (u.row !== undefined) u.row = bank.row;
      if (u.col !== undefined) u.col = bank.col;
    };

    for (const h of this.heroes) {
      if (h.hp > 0 && isOnBridge(h.x, h.y)) {
        relocate(h, this.playerCitadelPos.x, this.playerCitadelPos.y);
      }
    }
    for (const a of this.allies) {
      if (a.hp > 0 && !a.isFlying && a.kind !== 'sky_kite' && isOnBridge(a.x, a.y)) {
        relocate(a, this.playerCitadelPos.x, this.playerCitadelPos.y);
      }
    }
    for (const e of this.enemies) {
      if (e.hp > 0 && !e.isFlying && e.kind !== 'enemy_sky_kite' && isOnBridge(e.x, e.y)) {
        relocate(e, this.enemyCitadelPos.x, this.enemyCitadelPos.y);
      }
    }
    for (const art of this.artisans) {
      if (isOnBridge(art.x, art.y)) {
        relocate(art, art.homeX, art.homeY);
      }
    }
    for (const sp of this.spies) {
      if (sp.hp > 0 && isOnBridge(sp.x, sp.y)) {
        const home = sp.faction === 'player' ? this.playerCitadelPos : this.enemyCitadelPos;
        relocate(sp, home.x, home.y);
      }
    }
    for (const hd of this.guardHounds) {
      if (hd.hp > 0 && isOnBridge(hd.x, hd.y)) {
        relocate(hd, hd.homeX, hd.homeY);
      }
    }
  }

  damageBridge(
    bridgeId: string,
    rawDmg: number,
    attackerSide: 'player' | 'enemy' = 'player'
  ): boolean {
    const br = this.bridges.find((b) => b.id === bridgeId);
    if (!br || rawDmg <= 0) return false;
    if (br.state === 'destroyed') return false;

    const dmgMult = attackerSide === 'enemy' && this.floodDefenseBuffSec > 0 ? 0.8 : 1;
    const dmg = Math.max(1, Math.round(rawDmg * dmgMult));
    br.hitFlash = 0.2;

    if (br.state === 'repairing') {
      // Opposing attacks disrupt ongoing bridge repair!
      if (br.repairingSide && br.repairingSide !== attackerSide) {
        br.repairProgress = Math.max(0, br.repairProgress - Math.min(0.45, dmg / Math.max(250, br.maxHp)));
        this.vfx.burst(br.x, br.y, '#ff6b6b', 6, 76, 3.0);
        this.vfx.addText(br.x, br.y - 26, '💥 阻断修桥!', '#ff6b6b', 13);
        if (br.repairProgress <= 0.01) {
          if (br.repairingArtisanUid !== null) {
            const art = this.artisans.find((a) => a.uid === br.repairingArtisanUid);
            if (art) art.state = 'returning';
            this.artisanRepairBridges.delete(br.repairingArtisanUid);
          }
          br.state = 'destroyed';
          br.repairProgress = 0;
          br.repairingArtisanUid = null;
          br.repairingSide = null;
          this.showToast(`💥 【${br.nameZh}】抢修工程被击溃中断！`, 2.6);
        }
        return true;
      }
      return false;
    }

    br.hp = Math.max(0, br.hp - dmg);
    this.vfx.burst(br.x, br.y, '#ff9f43', 6, 72, 3.0);
    this.vfx.addText(br.x, br.y - 24, `🌉 -${dmg}`, '#ffb347', 13);

    if (br.hp <= 0) {
      br.hp = 0;
      br.state = 'destroyed';
      br.repairProgress = 0;
      br.repairingArtisanUid = null;
      br.repairingSide = null;
      br.collapseFxTimer = 1.6;
      const tile = this.tiles[br.row]?.[br.col];
      if (tile) {
        tile.hasBridge = false;
        this.terrainCacheVersion++;
      }
      // Clear ground pathfinding caches immediately so land armies cannot cross!
      this.rebuildTerrainFlowFields();
      this.evacuateGroundUnitsFromBridge(br);
      for (const [uid, bid] of this.unitBridgeTargets.entries()) {
        if (bid === br.id) this.unitBridgeTargets.delete(uid);
      }
      this.vfx.addWave(br.x, br.y, 128, '#ff7722', 0.55);
      this.vfx.rockBurst(br.x, br.y, 18, 175, true, false);
      this.vfx.triggerShake(6.5, 0.34);
      sound.playBridgeCollapse();
      const msg = `💥 【${br.nameZh}】已被摧毁！河道断绝，陆军无法通行，需派遣工程兵修复！`;
      this.showToast(msg, 3.8);
      this.logEvent('dev', msg);
      this.addRadarPing(br.x, br.y, '#ff595e', `断桥 · ${br.nameZh}`, 5.5);
    } else if (br.hp < br.maxHp * 0.65 && br.state === 'intact') {
      br.state = 'damaged';
    }
    return true;
  }

  commandSelectedArmyAttackBridge(bridgeId: string): number {
    const br = this.bridges.find((b) => b.id === bridgeId);
    if (!br) return 0;
    if (
      br.state === 'destroyed' ||
      (br.state === 'repairing' && br.repairingSide === 'player')
    ) {
      this.showToast(`🌉 【${br.nameZh}】当前不可攻击！`, 2.0);
      return 0;
    }
    this.attackMoveArmed = false;
    const { heroes, allies } = this.gatherCommandArmy(true);
    const total = heroes.length + allies.length;
    if (total === 0) {
      this.showToast('⚔ 当前暂无可调遣兵马！', 1.8);
      return 0;
    }

    for (const h of heroes) {
      const bank = this.findBridgeBankCell(br, h.x, h.y);
      this.unitBridgeTargets.set(h.uid, br.id);
      h.cmdMode = 'attack_target';
      h.cmdTargetX = bank.x;
      h.cmdTargetY = bank.y;
      h.cmdTargetUid = null;
      h.cmdTargetKind = null;
      h.stance = 'assault';
    }
    for (const a of allies) {
      const isFly = Boolean(a.isFlying || a.kind === 'sky_kite');
      const bank = isFly ? { x: br.x, y: br.y } : this.findBridgeBankCell(br, a.x, a.y);
      this.unitBridgeTargets.set(a.uid, br.id);
      a.cmdMode = 'attack_target';
      a.cmdTargetX = bank.x;
      a.cmdTargetY = bank.y;
      a.cmdTargetUid = null;
      a.cmdTargetKind = null;
      a.holdingLine = false;
    }
    this.addMarchWaypoint(br.x, br.y, 'attack');
    this.vfx.addClickRipple(br.x, br.y, '#ff7722', 58, 0.42);
    this.showToast(`🔥 已命 ${total} 单位集火摧毁【${br.nameZh}】！断桥可阻截敌军陆路行军！`, 2.6);
    sound.playFormationHorn();
    return total;
  }

  orderRepairBridge(bridgeId: string): boolean {
    if (this.outcome !== 'playing') return false;
    const br = this.bridges.find((b) => b.id === bridgeId);
    if (!br) return false;
    if (br.state === 'intact' && br.hp >= br.maxHp) {
      this.showToast(`🌉 【${br.nameZh}】完好无损，无需修复！`, 2.2);
      return false;
    }
    if (br.state === 'repairing' && br.repairingSide === 'player') {
      this.showToast(`🔨 【${br.nameZh}】已有工程士兵正在抢修中 (${Math.round(br.repairProgress * 100)}%)！`, 2.2);
      return false;
    }
    if (!this.hasPlayerBarracks() || this.artisans.length === 0) {
      this.showToast('⛺ 请先建造【行军兵营】并配备工程士兵，方可派遣修桥！', 2.8);
      return false;
    }
    const worker = this.artisans.find(
      (a) => (a.state === 'idle' || a.state === 'returning') && !this.artisanRepairBridges.has(a.uid)
    );
    if (!worker) {
      this.showToast('👷 当前工程士兵忙碌中，请稍候或招募更多工程士兵！', 2.4);
      return false;
    }
    if (this.grain < BRIDGE_REPAIR_GRAIN) {
      this.showToast(`🌾 粮草不足！修复【${br.nameZh}】需 ${BRIDGE_REPAIR_GRAIN} 粮草`, 2.4);
      return false;
    }
    if (this.iron < BRIDGE_REPAIR_IRON) {
      this.showToast(`⚒ 铁矿不足！修复【${br.nameZh}】需 ${BRIDGE_REPAIR_IRON} 铁矿`, 2.4);
      return false;
    }

    this.grain -= BRIDGE_REPAIR_GRAIN;
    this.iron -= BRIDGE_REPAIR_IRON;
    const bank = this.findBridgeBankCell(br, worker.x, worker.y);
    worker.state = 'walking_to';
    worker.targetBuildingUid = null;
    this.artisanRepairBridges.set(worker.uid, {
      bridgeId: br.id,
      bankX: bank.x,
      bankY: bank.y
    });
    br.repairingArtisanUid = worker.uid;
    sound.playClick();
    this.vfx.addClickRipple(br.x, br.y, '#64df85', 52, 0.42);
    const msg = `🔨 已派遣工程士兵前往修复【${br.nameZh}】(-${BRIDGE_REPAIR_GRAIN}粮/-${BRIDGE_REPAIR_IRON}铁)！`;
    this.showToast(msg, 2.8);
    this.logEvent('dev', msg);
    return true;
  }

  private completeBridgeRepair(br: BridgeInstance, side: 'player' | 'enemy'): void {
    br.state = 'intact';
    br.hp = br.maxHp;
    br.repairProgress = 0;
    br.repairingArtisanUid = null;
    br.repairingSide = null;
    br.collapseFxTimer = 0;
    const tile = this.tiles[br.row]?.[br.col];
    if (tile) {
      tile.hasBridge = true;
      this.terrainCacheVersion++;
    }
    this.rebuildTerrainFlowFields();
    this.vfx.addWave(br.x, br.y, 96, side === 'player' ? '#64df85' : '#ff9f43', 0.45);
    this.vfx.burst(br.x, br.y, '#ffe066', 16, 115, 3.6);
    sound.playBridgeRepaired();
    const msg =
      side === 'player'
        ? `🔨 【${br.nameZh}】修复通车！我军陆路大军现可自由渡河！`
        : `🔨 敌军工程兵已抢修贯通【${br.nameZh}】！`;
    this.showToast(msg, 3.2);
    this.logEvent('dev', msg);
  }

  private updateBridges(dt: number): void {
    if (!this.isRts2DMap() || this.bridges.length === 0) return;
    for (const br of this.bridges) {
      if (br.hitFlash > 0) br.hitFlash = Math.max(0, br.hitFlash - dt);
      if (br.collapseFxTimer > 0) br.collapseFxTimer = Math.max(0, br.collapseFxTimer - dt);
      if (br.state === 'repairing' && br.repairingSide === 'enemy') {
        br.repairProgress = Math.min(1, br.repairProgress + dt / 9.0);
        br.hp = Math.min(br.maxHp, Math.round(br.maxHp * Math.max(0.08, br.repairProgress)));
        if (br.repairProgress >= 1) {
          this.completeBridgeRepair(br, 'enemy');
        }
      }
    }
  }

  /**
   * Direct 2D aerial flight step: ignores deep_water, destroyed bridges, cliffs, ravines & mountains,
   * clamped only to continent world bounds, preserving zero-moonwalk facing via `faceNavigationIntent`.
   */
  private stepFlyingUnitToward(
    unit: { x: number; y: number; row: number; facing?: 1 | -1 },
    destX: number,
    destY: number,
    speed: number,
    dt: number,
    arriveDist = 14
  ): boolean {
    const safeDestX = Math.max(GRID_X + 18, Math.min(this.worldW - 18, destX));
    const safeDestY = Math.max(GRID_Y + 18, Math.min(this.worldHeight - 18, destY));
    const dx = safeDestX - unit.x;
    const dy = safeDestY - unit.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= arriveDist) {
      unit.row = Math.max(0, Math.min(this.gridRows - 1, Math.floor((unit.y - GRID_Y) / CELL_H)));
      return true;
    }
    const step = Math.min(dist, speed * dt);
    const intentDx = (dx / dist) * step;
    const intentDy = (dy / dist) * step;
    unit.x = Math.max(GRID_X + 18, Math.min(this.worldW - 18, unit.x + intentDx));
    unit.y = Math.max(GRID_Y + 18, Math.min(this.worldHeight - 18, unit.y + intentDy));
    unit.row = Math.max(0, Math.min(this.gridRows - 1, Math.floor((unit.y - GRID_Y) / CELL_H)));
    this.faceNavigationIntent(unit, intentDx, intentDy, safeDestX, dt);
    return Math.hypot(safeDestX - unit.x, safeDestY - unit.y) <= arriveDist;
  }

  findNearestPassableCell(
    targetRow: number,
    targetCol: number,
    minCol = 0,
    maxCol = this.gridCols - 1
  ): { row: number; col: number } {
    const loC = Math.max(0, Math.min(this.gridCols - 1, minCol));
    const hiC = Math.max(loC, Math.min(this.gridCols - 1, maxCol));
    const clampedR = Math.max(0, Math.min(this.gridRows - 1, Math.round(targetRow)));
    const clampedC = Math.max(loC, Math.min(hiC, Math.round(targetCol)));
    if (this.isCellPassableForGround(clampedR, clampedC)) {
      return { row: clampedR, col: clampedC };
    }
    let best = { row: clampedR, col: clampedC };
    let bestDist = Infinity;
    for (let r = 0; r < this.gridRows; r++) {
      for (let c = loC; c <= hiC; c++) {
        if (!this.isCellPassableForGround(r, c)) continue;
        const d = Math.hypot(r - clampedR, c - clampedC);
        if (d < bestDist) {
          bestDist = d;
          best = { row: r, col: c };
        }
      }
    }
    return best;
  }

  /**
   * Cached 2D Dijkstra flow-field (`[gridRows][gridCols]`, ~170 cells -> <0.05ms).
   * Guides allies, heroes, enemies, scouts & hounds around carved cliffs, deep water bays,
   * ravines & mountains from ANY quadrant to ANY target cell with ZERO stuck units.
   */
  compute2DFlowField(targetRow: number, targetCol: number): number[][] {
    const safe = this.findNearestPassableCell(targetRow, targetCol, 0, this.gridCols - 1);
    const key = `${safe.row},${safe.col}`;
    const cached = this.flowFieldCache.get(key);
    if (cached) return cached;

    const rows = this.gridRows;
    const cols = this.gridCols;
    const total = rows * cols;
    const dist = new Float64Array(total);
    dist.fill(Infinity);
    const visited = new Uint8Array(total);
    const idx = (r: number, c: number) => r * cols + c;
    dist[idx(safe.row, safe.col)] = 0;

    const dirs: ReadonlyArray<[number, number, number]> = [
      [0, 1, 1.0],
      [0, -1, 1.0],
      [1, 0, 1.0],
      [-1, 0, 1.0]
    ];

    for (let iter = 0; iter < total; iter++) {
      let bestU = -1;
      let bestD = Infinity;
      for (let i = 0; i < total; i++) {
        if (!visited[i] && dist[i] < bestD) {
          bestD = dist[i];
          bestU = i;
        }
      }
      if (bestU === -1) break;
      visited[bestU] = 1;

      const r = Math.floor(bestU / cols);
      const c = bestU % cols;
      const curTile = this.tiles[r]?.[c];
      const enterPenalty =
        (curTile && curTile.terrain === 'water' && !curTile.hasBridge ? 0.28 : 0) +
        (this.activeDevMap && curTile && !curTile.hasRoad ? 0.06 : 0);

      for (const [dr, dc, stepCost] of dirs) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
        if (!this.isCellPassableForGround(nr, nc)) continue;
        const v = idx(nr, nc);
        if (visited[v]) continue;
        const nd = bestD + stepCost + enterPenalty;
        if (nd < dist[v]) {
          dist[v] = nd;
        }
      }
    }

    const field = Array.from({ length: rows }, (_, r) =>
      Array.from({ length: cols }, (_, c) => dist[idx(r, c)])
    );
    if (this.flowFieldCache.size >= 18) {
      const oldest = this.flowFieldCache.keys().next().value;
      if (oldest) this.flowFieldCache.delete(oldest);
    }
    this.flowFieldCache.set(key, field);
    return field;
  }

  /**
   * Moves any ground unit smoothly across the 2D continent toward `(targetX, targetY)`
   * using the cached 2D Dijkstra flow-field with strict anti-corner-clipping so NO unit
   * EVER clips into carved void tiles or gets stuck between any two quadrants.
   */
  private stepUnitAlong2DPath(
    unit: { x: number; y: number; row: number; facing?: 1 | -1 },
    targetX: number,
    targetY: number,
    speed: number,
    dt: number,
    stopDist = 10
  ): boolean {
    const dxGoal = targetX - unit.x;
    const dyGoal = targetY - unit.y;
    const distGoal = Math.hypot(dxGoal, dyGoal);
    if (distGoal <= stopDist) return true;

    const step = Math.min(distGoal, speed * dt);
    const curCol = Math.max(0, Math.min(this.gridCols - 1, Math.floor((unit.x - GRID_X) / CELL_W)));
    const curRow = Math.max(0, Math.min(this.gridRows - 1, Math.floor((unit.y - GRID_Y) / CELL_H)));

    // Escape immediately if somehow pushed onto an impassable cell (knockback-immune facing: keep macro orientation!)
    if (!this.isCellPassableForGround(curRow, curCol)) {
      const esc = this.findNearestPassableCell(curRow, curCol, 0, this.gridCols - 1);
      const ep = this.cellCenter(esc.row, esc.col);
      const edx = ep.x - unit.x;
      const edy = ep.y - unit.y;
      const ed = Math.hypot(edx, edy);
      if (ed > 1) {
        const es = Math.min(ed, Math.max(speed, 95) * dt);
        unit.x += (edx / ed) * es;
        unit.y += (edy / ed) * es;
      }
      if (Math.abs(dxGoal) > 18) {
        unit.facing = dxGoal >= 0 ? 1 : -1;
      }
      unit.row = Math.max(0, Math.min(this.gridRows - 1, Math.floor((unit.y - GRID_Y) / CELL_H)));
      return false;
    }

    // Fast straight-line glide when target is close & line-of-sight stays strictly on passable tiles (avoid stepping into blazing grass_oil)
    const curTileNow = this.tiles[curRow]?.[curCol];
    const curBurning = Boolean(curTileNow && curTileNow.terrain === 'grass_oil' && curTileNow.burningTimer > 0);
    if (distGoal <= CELL_W * 1.45) {
      const ux = dxGoal / distGoal;
      const uy = dyGoal / distGoal;
      const midX = unit.x + ux * Math.min(distGoal, Math.max(24, step + 10));
      const midY = unit.y + uy * Math.min(distGoal, Math.max(24, step + 10));
      const midC = this.worldToCell(midX, midY);
      const nextX = unit.x + ux * step;
      const nextY = unit.y + uy * step;
      const nextC = this.worldToCell(nextX, nextY);
      const nextTile = nextC ? this.tiles[nextC.row]?.[nextC.col] : undefined;
      const avoidsFreshFire =
        curBurning || !nextTile || nextTile.terrain !== 'grass_oil' || nextTile.burningTimer <= 0;
      if (
        avoidsFreshFire &&
        (!midC || this.isCellPassableForGround(midC.row, midC.col)) &&
        (!nextC || this.isCellPassableForGround(nextC.row, nextC.col))
      ) {
        unit.x = Math.max(GRID_X + 14, Math.min(GRID_X + this.gridCols * CELL_W - 14, nextX));
        unit.y = Math.max(GRID_Y + 14, Math.min(GRID_Y + this.gridRows * CELL_H - 14, nextY));
        unit.row = Math.max(0, Math.min(this.gridRows - 1, Math.floor((unit.y - GRID_Y) / CELL_H)));
        this.faceNavigationIntent(unit, ux * step, uy * step, targetX, dt);
        return distGoal - step <= stopDist;
      }
    }

    const goalCol = Math.max(0, Math.min(this.gridCols - 1, Math.floor((targetX - GRID_X) / CELL_W)));
    const goalRow = Math.max(0, Math.min(this.gridRows - 1, Math.floor((targetY - GRID_Y) / CELL_H)));
    const field = this.compute2DFlowField(goalRow, goalCol);
    const curD = field[curRow]?.[curCol] ?? Infinity;

    // Pick lowest-cost reachable 8-neighbor (diagonals strictly require both cardinal shoulders passable!)
    let bestR = curRow;
    let bestC = curCol;
    let bestScore = curD;
    const offsets: ReadonlyArray<[number, number]> = [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1]
    ];
    for (const [dr, dc] of offsets) {
      const nr = curRow + dr;
      const nc = curCol + dc;
      if (nr < 0 || nr >= this.gridRows || nc < 0 || nc >= this.gridCols) continue;
      if (!this.isCellPassableForGround(nr, nc)) continue;
      if (dr !== 0 && dc !== 0) {
        if (
          !this.isCellPassableForGround(curRow + dr, curCol) ||
          !this.isCellPassableForGround(curRow, curCol + dc)
        ) {
          continue;
        }
      }
      const nd = field[nr]?.[nc] ?? Infinity;
      if (!Number.isFinite(nd)) continue;
      // Slight diagonal natural-curve reward when descending strictly toward goal, plus penalty for blazing grass_oil tiles
      const diagReward = dr !== 0 && dc !== 0 && nd < curD - 0.5 ? -0.18 : 0;
      const nTile = this.tiles[nr]?.[nc];
      const firePenalty =
        nTile && nTile.terrain === 'grass_oil' && nTile.burningTimer > 0 && !(nr === goalRow && nc === goalCol)
          ? 3.2
          : 0;
      const score = nd + diagReward + firePenalty;
      if (score < bestScore - 0.001) {
        bestScore = score;
        bestR = nr;
        bestC = nc;
      }
    }

    let wayX = targetX;
    let wayY = targetY;
    if (bestR !== curRow || bestC !== curCol) {
      const ncPos = this.cellCenter(bestR, bestC);
      wayX = ncPos.x;
      wayY = ncPos.y;
    } else if (curRow !== goalRow || curCol !== goalCol) {
      const curCenter = this.cellCenter(curRow, curCol);
      wayX = curCenter.x;
      wayY = curCenter.y;
    }

    const wdx = wayX - unit.x;
    const wdy = wayY - unit.y;
    const wdist = Math.hypot(wdx, wdy);
    if (wdist > 0.5) {
      const wstep = Math.min(wdist, step);
      const intentDx = (wdx / wdist) * wstep;
      const intentDy = (wdy / wdist) * wstep;
      const candX = Math.max(
        GRID_X + 14,
        Math.min(GRID_X + this.gridCols * CELL_W - 14, unit.x + intentDx)
      );
      const candY = Math.max(
        GRID_Y + 14,
        Math.min(GRID_Y + this.gridRows * CELL_H - 14, unit.y + intentDy)
      );
      const candC = this.worldToCell(candX, candY);
      if (!candC || this.isCellPassableForGround(candC.row, candC.col)) {
        unit.x = candX;
        unit.y = candY;
      } else {
        // Fallback: slide purely toward current cell center first before rounding the corner
        const cc = this.cellCenter(curRow, curCol);
        const cdx = cc.x - unit.x;
        const cdy = cc.y - unit.y;
        const cd = Math.hypot(cdx, cdy);
        if (cd > 1) {
          unit.x += (cdx / cd) * Math.min(cd, wstep);
          unit.y += (cdy / cd) * Math.min(cd, wstep);
        }
      }
      // Compute facing strictly from intentional path step (NEVER from corner-slide or same-column tile-center pull!)
      const isSameColVerticalStep = bestC === curCol && curCol !== goalCol;
      this.faceNavigationIntent(unit, isSameColVerticalStep ? 0 : intentDx, intentDy, targetX, dt);
    }
    unit.row = Math.max(0, Math.min(this.gridRows - 1, Math.floor((unit.y - GRID_Y) / CELL_H)));
    return Math.hypot(targetX - unit.x, targetY - unit.y) <= stopDist;
  }

  private rebuildTerrainFlowFields(): void {
    this.flowFieldCache.clear();
    const rows = this.gridRows;
    const cols = this.gridCols;
    const total = rows * cols;
    const computeField = (goalCol: number): number[][] => {
      const dist = new Float64Array(total);
      dist.fill(Infinity);
      const visited = new Uint8Array(total);
      const idx = (r: number, c: number) => r * cols + c;

      for (let r = 0; r < rows; r++) {
        if (this.isCellPassableForGround(r, goalCol)) {
          dist[idx(r, goalCol)] = 0;
        }
      }

      const dirs: ReadonlyArray<[number, number, number]> = [
        [0, 1, 1.0],
        [0, -1, 1.0],
        [1, 0, 1.08],
        [-1, 0, 1.08]
      ];

      for (let iter = 0; iter < total; iter++) {
        let bestU = -1;
        let bestD = Infinity;
        for (let i = 0; i < total; i++) {
          if (!visited[i] && dist[i] < bestD) {
            bestD = dist[i];
            bestU = i;
          }
        }
        if (bestU === -1) break;
        visited[bestU] = 1;

        const r = Math.floor(bestU / cols);
        const c = bestU % cols;
        const curTile = this.tiles[r]?.[c];
        const enterPenalty =
          (curTile && curTile.terrain === 'water' && !curTile.hasBridge ? 0.24 : 0) +
          (this.activeDevMap && curTile && !curTile.hasRoad ? 0.05 : 0);

        for (const [dr, dc, stepCost] of dirs) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
          if (!this.isCellPassableForGround(nr, nc)) continue;
          const v = idx(nr, nc);
          if (visited[v]) continue;
          const nd = bestD + stepCost + enterPenalty;
          if (nd < dist[v]) {
            dist[v] = nd;
          }
        }
      }

      return Array.from({ length: rows }, (_, r) =>
        Array.from({ length: cols }, (_, c) => dist[idx(r, c)])
      );
    };

    this.terrainDistToEast = computeField(Math.max(0, cols - 1));
    this.terrainDistToWest = computeField(0);
    if (this.isRts2DMap()) {
      // Pre-warm primary base flow fields for instant O(1) lookup on frame 1!
      this.compute2DFlowField(this.playerCitadelPos.row, this.playerCitadelPos.col);
      this.compute2DFlowField(this.enemyCitadelPos.row, this.enemyCitadelPos.col);
    }
  }

  /**
   * Smart terrain-following lane selector for non-rectangular historical war maps.
   * Ensures allies, enemies, bosses, spies, hounds, and melee heroes smoothly curve
   * around sheer cliffs, deep water bays, ravines, and mountains with ZERO stuck units.
   */
  findPassableSteerRow(
    currentRow: number,
    currentCol: number,
    dirX: 1 | -1,
    preferredRow?: number
  ): number {
    const row = Math.max(0, Math.min(this.gridRows - 1, Math.floor(currentRow)));
    const col = Math.max(0, Math.min(this.gridCols - 1, Math.floor(currentCol)));
    const nextCol = col + dirX;
    const look2Col = col + dirX * 2;
    const field = dirX === 1 ? this.terrainDistToEast : this.terrainDistToWest;

    const distAt = (r: number, c: number): number => {
      if (r < 0 || r >= this.gridRows) return Infinity;
      if (c < 0) return this.isCellPassableForGround(r, 0) ? 0 : Infinity;
      if (c >= this.gridCols) return this.isCellPassableForGround(r, this.gridCols - 1) ? 0 : Infinity;
      const v = field[r]?.[c];
      if (v !== undefined) return v;
      return this.isCellPassableForGround(r, c)
        ? dirX === 1
          ? this.gridCols - 1 - c
          : c
        : Infinity;
    };

    const vertClear = (fromR: number, toR: number, c: number): boolean => {
      if (fromR === toR) return this.isCellPassableForGround(toR, c);
      const step = toR > fromR ? 1 : -1;
      for (let r = fromR + step; ; r += step) {
        if (!this.isCellPassableForGround(r, c)) return false;
        if (r === toR) break;
      }
      return true;
    };

    const curPassable = this.isCellPassableForGround(row, col);
    if (!curPassable) {
      let bestR = row;
      let bestScore = Infinity;
      for (let r = 0; r < this.gridRows; r++) {
        if (!this.isCellPassableForGround(r, col) && !this.isCellPassableForGround(r, nextCol)) {
          continue;
        }
        const d = Math.abs(r - row) * 2.0 + Math.min(distAt(r, col), distAt(r, nextCol)) * 0.25;
        if (d < bestScore) {
          bestScore = d;
          bestR = r;
        }
      }
      return bestR;
    }

    const nextPassable = this.isCellPassableForGround(row, nextCol);
    const nextDist = distAt(row, nextCol);

    if (nextPassable && Number.isFinite(nextDist)) {
      // Honor desired flanking row smoothly when the step does not walk into a dead-end
      if (preferredRow !== undefined && preferredRow !== row) {
        const stepR = row + Math.sign(preferredRow - row);
        if (
          this.isCellPassableForGround(stepR, col) &&
          this.isCellPassableForGround(stepR, nextCol) &&
          distAt(stepR, nextCol) <= nextDist + 1.4
        ) {
          return stepR;
        }
      }

      // Early 2-column corner lookahead so units curve organically around cliffs/massifs
      const look2Blocked =
        look2Col >= 0 &&
        look2Col < this.gridCols &&
        (!this.isCellPassableForGround(row, look2Col) || !Number.isFinite(distAt(row, look2Col)));
      if (look2Blocked) {
        let earlyRow = row;
        let earlyScore = Infinity;
        for (let r = 0; r < this.gridRows; r++) {
          if (r === row) continue;
          if (!vertClear(row, r, col) || !this.isCellPassableForGround(r, nextCol)) continue;
          const d2 = distAt(r, nextCol);
          if (!Number.isFinite(d2)) continue;
          const sc =
            d2 +
            Math.abs(r - row) * 0.55 +
            (preferredRow !== undefined ? Math.abs(r - preferredRow) * 0.25 : 0);
          if (sc < earlyScore) {
            earlyScore = sc;
            earlyRow = r;
          }
        }
        if (earlyRow !== row) return earlyRow;
      }

      // Smart fire avoidance: steer around blazing grass_oil tile ahead when a cool neighboring lane is open
      const nextTileAhead = this.tiles[row]?.[nextCol];
      if (nextTileAhead && nextTileAhead.terrain === 'grass_oil' && nextTileAhead.burningTimer > 0) {
        for (const altR of [row - 1, row + 1]) {
          if (altR < 0 || altR >= this.gridRows) continue;
          if (!this.isCellPassableForGround(altR, col) || !this.isCellPassableForGround(altR, nextCol)) continue;
          const altNextTile = this.tiles[altR]?.[nextCol];
          if (altNextTile && altNextTile.terrain === 'grass_oil' && altNextTile.burningTimer > 0) continue;
          if (distAt(altR, nextCol) <= nextDist + 1.8) {
            return altR;
          }
        }
      }

      return row;
    }

    // Immediate nextCol is blocked or dead-end: choose lowest-cost vertically reachable opening!
    let bestRow = -1;
    let bestScore = Infinity;
    for (let r = 0; r < this.gridRows; r++) {
      if (!vertClear(row, r, col) || !this.isCellPassableForGround(r, nextCol)) continue;
      const d = distAt(r, nextCol);
      if (!Number.isFinite(d)) continue;
      const prefBias = preferredRow !== undefined ? Math.abs(r - preferredRow) * 0.25 : 0;
      const sc = d + Math.abs(r - row) * 0.45 + prefBias + Math.abs(r - 2) * 0.04;
      if (sc < bestScore) {
        bestScore = sc;
        bestRow = r;
      }
    }
    if (bestRow >= 0) return bestRow;

    // Deep concave pocket fallback: step toward adjacent row with smaller flow-field distance
    let fallbackRow = row;
    let fallbackDist = distAt(row, col);
    for (const r of [row - 1, row + 1]) {
      if (r < 0 || r >= this.gridRows) continue;
      if (!this.isCellPassableForGround(r, col)) continue;
      const d = distAt(r, col);
      if (d < fallbackDist) {
        fallbackDist = d;
        fallbackRow = r;
      }
    }
    return fallbackRow;
  }

  /**
   * Advances a ground unit along `dirX` (+1 east, -1 west) while smoothly gliding
   * vertically around carved cliffs, deep water bays, ravines, and mountain peaks.
   */
  private steerAroundImpassable(
    unit: { x: number; y: number; row: number; facing?: 1 | -1 },
    stepX: number,
    dirX: 1 | -1,
    steerSpeed: number,
    dt: number,
    preferredRow?: number,
    yJitter = 0
  ): void {
    const rawCol = Math.floor((unit.x - GRID_X) / CELL_W);
    const curCol = Math.max(0, Math.min(this.gridCols - 1, rawCol));
    const curRow = Math.max(0, Math.min(this.gridRows - 1, Math.floor((unit.y - GRID_Y) / CELL_H)));

    const targetRow = this.findPassableSteerRow(curRow, curCol, dirX, preferredRow);
    const targetY = Math.max(
      GRID_Y + 18,
      Math.min(GRID_Y + this.gridRows * CELL_H - 18, GRID_Y + targetRow * CELL_H + CELL_H / 2 + yJitter)
    );
    const dy = targetY - unit.y;
    const clampedSteerSpd = Math.max(88, Math.min(135, steerSpeed));

    if (Math.abs(dy) > 2.5) {
      const nextY = unit.y + Math.sign(dy) * Math.min(Math.abs(dy), clampedSteerSpd * dt);
      const nextRow = Math.max(0, Math.min(this.gridRows - 1, Math.floor((nextY - GRID_Y) / CELL_H)));
      if (
        !this.isCellPassableForGround(curRow, curCol) ||
        this.isCellPassableForGround(nextRow, curCol) ||
        rawCol < 0 ||
        rawCol >= this.gridCols
      ) {
        unit.y = nextY;
      }
    }
    unit.y = Math.max(GRID_Y + 16, Math.min(GRID_Y + this.gridRows * CELL_H - 16, unit.y));
    const newRow = Math.max(0, Math.min(this.gridRows - 1, Math.floor((unit.y - GRID_Y) / CELL_H)));
    unit.row = newRow;

    // Probe slightly ahead horizontally before committing X motion so unit never clips into cliff/void
    const probeX = unit.x + dirX * Math.max(24, stepX + 12);
    const probeCol = Math.floor((probeX - GRID_X) / CELL_W);
    const aheadPassable =
      probeCol < 0 ||
      probeCol >= this.gridCols ||
      this.isCellPassableForGround(newRow, probeCol);

    if (aheadPassable) {
      const turnBrake = targetRow !== newRow ? 0.68 : 1.0;
      unit.x += dirX * stepX * turnBrake;
    } else if (!this.isCellPassableForGround(newRow, curCol)) {
      // Escaping an impassable tile after knockback: step toward passable column if available
      const backCol = curCol - dirX;
      if (this.isCellPassableForGround(newRow, backCol)) {
        unit.x -= dirX * stepX * 0.9;
      } else {
        unit.x += dirX * stepX * 0.35;
      }
    } else if (targetRow === newRow) {
      // Rare concave U-pocket escape: flow field says back out 1 cell horizontally first
      const field = dirX === 1 ? this.terrainDistToEast : this.terrainDistToWest;
      const backCol = curCol - dirX;
      const curD = field[newRow]?.[curCol] ?? Infinity;
      const backD = field[newRow]?.[backCol] ?? Infinity;
      if (backCol >= 0 && backCol < this.gridCols && backD < curD) {
        unit.x -= dirX * stepX * 0.85;
      }
    }
    // Intentional lane advance direction (NEVER flip backwards during knockback / U-pocket escape!)
    unit.facing = dirX;
  }

  /**
   * Moves a unit toward an arbitrary world target `(tx, ty)` while smoothly steering
   * around impassable carved void tiles & mountains.
   */
  private steerUnitTowardPoint(
    unit: { x: number; y: number; row: number; facing?: 1 | -1 },
    tx: number,
    ty: number,
    speed: number,
    dt: number,
    stopDist = 8
  ): boolean {
    if (this.isRts2DMap()) {
      return this.stepUnitAlong2DPath(unit, tx, ty, speed, dt, stopDist);
    }
    const dx = tx - unit.x;
    const dy = ty - unit.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= stopDist) return true;

    const step = Math.min(dist, speed * dt);
    const intentDx = (dx / dist) * step;
    const intentDy = (dy / dist) * step;
    const candX = unit.x + intentDx;
    const candY = Math.max(
      GRID_Y + 16,
      Math.min(GRID_Y + this.gridRows * CELL_H - 16, unit.y + intentDy)
    );
    const candCell = this.worldToCell(candX, candY);
    const probeX = unit.x + (dx / dist) * Math.max(22, step + 10);
    const probeY = Math.max(
      GRID_Y + 16,
      Math.min(GRID_Y + this.gridRows * CELL_H - 16, unit.y + (dy / dist) * Math.max(22, step + 10))
    );
    const probeCell = this.worldToCell(probeX, probeY);

    const directOk =
      (!candCell || this.isCellPassableForGround(candCell.row, candCell.col)) &&
      (!probeCell || this.isCellPassableForGround(probeCell.row, probeCell.col));

    if (directOk) {
      unit.x = candX;
      unit.y = candY;
      this.faceNavigationIntent(unit, intentDx, intentDy, tx, dt);
      unit.row = Math.max(0, Math.min(this.gridRows - 1, Math.floor((unit.y - GRID_Y) / CELL_H)));
      return false;
    }

    const dirX: 1 | -1 = Math.abs(dx) > 4 ? (dx >= 0 ? 1 : -1) : unit.facing ?? (dx >= 0 ? 1 : -1);
    const prefRow = Math.max(0, Math.min(this.gridRows - 1, Math.floor((ty - GRID_Y) / CELL_H)));
    this.steerAroundImpassable(unit, step, dirX, Math.max(96, speed * 1.05), dt, prefRow);
    return false;
  }

  isFogActive(): boolean {
    return this.isDualBaseMode();
  }

  getFogAtCell(row: number, col: number): FogLevel {
    if (!this.isFogActive()) return 2;
    return this.fogGrid[row]?.[col] ?? 0;
  }

  getFogAtWorld(x: number, y: number): FogLevel {
    if (!this.isFogActive()) return 2;
    if (this.isRts2DMap()) {
      const cell = this.worldToCell(x, y);
      if (cell) return this.getFogAtCell(cell.row, cell.col);
      const r = Math.max(0, Math.min(this.gridRows - 1, Math.floor((y - GRID_Y) / CELL_H)));
      const c = Math.max(0, Math.min(this.gridCols - 1, Math.floor((x - GRID_X) / CELL_W)));
      return this.getFogAtCell(r, c);
    }
    if (x < GRID_X + (this.getHomeVisionMaxCol() + 1) * CELL_W) return 2;
    if (this.spyRevealTimer > 0) return 2;
    const cell = this.worldToCell(x, y);
    if (cell) return this.getFogAtCell(cell.row, cell.col);
    if (x >= this.enemyFortressX - 40) {
      return this.getFogAtCell(Math.max(0, Math.min(this.gridRows - 1, Math.floor((y - GRID_Y) / CELL_H))), this.gridCols - 1);
    }
    return 0;
  }

  addRadarPing(x: number, y: number, color: string, label: string, maxAge = 4.2): void {
    this.radarPings.push({
      id: this.nextPingId++,
      x: Math.max(20, Math.min(this.worldW - 20, x)),
      y: Math.max(20, Math.min(this.worldHeight - 20, y)),
      color,
      label,
      age: 0,
      maxAge
    });
    if (this.radarPings.length > 10) {
      this.radarPings.shift();
    }
  }

  getLatestRadarAlert(): RadarPing | null {
    for (let i = this.radarPings.length - 1; i >= 0; i--) {
      const p = this.radarPings[i];
      if (p.age < p.maxAge) return p;
    }
    return null;
  }

  private updateRadarPings(rawDt: number): void {
    for (let i = this.radarPings.length - 1; i >= 0; i--) {
      this.radarPings[i].age += rawDt;
      if (this.radarPings[i].age >= this.radarPings[i].maxAge) {
        this.radarPings.splice(i, 1);
      }
    }
  }

  private getEffectiveStrategyId(): EnemyStrategyId {
    if (this.gameMode === 'development') return 'dual_base_rival';
    if (this.gameMode === 'siege') return 'siege_breach';
    if (this.campaign.isEndless) {
      const cycle: EnemyStrategyId[] = [
        'flank_cavalry',
        'shield_volley',
        'pincer_armor',
        'naval_barrage',
        'adaptive_counter'
      ];
      return cycle[Math.floor((Math.max(1, this.endlessWaveNum) - 1) / 3) % cycle.length];
    }
    return this.campaign.enemyStrategy ?? 'flank_cavalry';
  }

  getActiveStrategy(): ActiveStrategyInfo {
    const id = this.getEffectiveStrategyId();
    const diffCfg = getDifficultyConfig(this.difficulty);
    const meta: Record<EnemyStrategyId, { name: string; desc: string; counterTip: string }> = {
      flank_cavalry: {
        name: '🐎 西凉铁骑奔袭',
        desc: '敌军侦测最薄弱战线，前线骑兵自动切线包抄并冲锋加速！',
        counterTip: '每路设拒马或名将守口，固守抗线断骑兵冲锋。'
      },
      shield_volley: {
        name: '🛡 盾箭火雨压制',
        desc: '敌步卒结成铁壁盾阵(物理减伤38%)并齐射火箭灼烧我方前排！',
        counterTip: '风火元素伤害无视盾阵，优先风火连携反烧！'
      },
      pincer_armor: {
        name: '⛓ 八门金锁·双翼钳击',
        desc: '重装激活金锁护盾，同时上下两翼空降虎豹骑偷袭后排！',
        counterTip: '水雷感电与破甲速破金锁，边路高台严防偷袭！'
      },
      naval_barrage: {
        name: '⚓ 连环水师·舰炮齐射',
        desc: '水路铁索免控护盾 + 远程舰炮轰击我方建筑与前排！',
        counterTip: '周瑜/诸葛亮火攻与雷电对连环水师 +45% 破链伤害！'
      },
      adaptive_counter: {
        name: '🧠 智将动态反制',
        desc: '洞察我方阵型比例：远程多则出重盾冲车，近战多则齐射连弩！',
        counterTip: '均衡搭配近战盾将、远程输出与元素反应破阵。'
      },
      siege_breach: {
        name: '⚔ 破城强袭合围',
        desc: '攻城重甲周期开启狂暴与护盾强推城防！',
        counterTip: '点击敌方 Boss 锁定全军集火并善用专属秘计！'
      },
      dual_base_rival: {
        name: '🏰 诸侯双营争霸',
        desc: '东侧敌营独立建城并布有军犬与疑兵假营，迷雾掩护虚实难辨！',
        counterTip: '派【🐎 轻骑斥候】快马探图避军犬，派【🗡 密探步兵】识破疑兵并窃粮瘫痪敌塔！'
      }
    };
    const m = meta[id];
    const stageMult =
      (this.campaign.stageHpMult ?? 1) *
      diffCfg.enemyHpMult *
      (this.campaign.isEndless ? 1 + (this.endlessWaveNum - 1) * 0.2 : 1);
    return {
      id,
      name: this.campaign.strategyName && !this.campaign.isEndless ? this.campaign.strategyName : m.name,
      desc: this.campaign.strategyDesc && !this.campaign.isEndless ? this.campaign.strategyDesc : m.desc,
      counterTip: this.campaign.counterTip && !this.campaign.isEndless ? this.campaign.counterTip : m.counterTip,
      cooldownSec: Math.max(0, Math.ceil(this.enemyStrategyTimer)),
      activeAlertText: this.activeStrategyAlertTimer > 0 ? this.activeStrategyAlert : '',
      activeAlertTimer: this.activeStrategyAlertTimer,
      difficultyLabel: diffCfg.shortLabel,
      stagePowerMult: Number(stageMult.toFixed(2))
    };
  }

  private findPlayerWeakestLane(): number {
    let bestRow = 2;
    let bestScore = Infinity;
    for (let r = 0; r < ROWS; r++) {
      let score = 0;
      for (const h of this.heroes) {
        if (h.homeRow === r || h.row === r) score += 3.5;
      }
      for (const b of this.buildings) {
        if (b.row === r) {
          score += b.defId === 'barricade' ? 2.5 : b.defId === 'arrow_tower' || b.defId === 'trebuchet' ? 2.0 : 0.7;
        }
      }
      for (const a of this.allies) {
        if (a.row === r) score += 0.6;
      }
      if (score < bestScore) {
        bestScore = score;
        bestRow = r;
      }
    }
    return bestRow;
  }

  private updateEnemyStrategy(dt: number): void {
    if (this.activeStrategyAlertTimer > 0) {
      this.activeStrategyAlertTimer = Math.max(0, this.activeStrategyAlertTimer - dt);
      if (this.activeStrategyAlertTimer <= 0) {
        this.activeStrategyAlert = '';
        this.activeStrategyLane = -1;
      }
    }
    if (this.gameMode === 'development') return;
    if (this.enemies.length === 0) return;

    const diffCfg = getDifficultyConfig(this.difficulty);
    this.enemyStrategyTimer -= dt;
    if (this.enemyStrategyTimer > 0) return;

    const strategy = this.getEffectiveStrategyId();
    const baseCd =
      strategy === 'flank_cavalry'
        ? 13.0
        : strategy === 'shield_volley'
        ? 14.0
        : strategy === 'pincer_armor'
        ? 15.0
        : strategy === 'naval_barrage'
        ? 14.0
        : 15.0;
    this.enemyStrategyTimer = Math.max(7.5, baseCd * diffCfg.enemyTacticCdMult);

    switch (strategy) {
      case 'flank_cavalry': {
        const weakRow = this.findPlayerWeakestLane();
        let shifted = 0;
        for (const e of this.enemies) {
          if (e.hp <= 0 || e.isBoss) continue;
          if (e.x > GRID_X + 4 * CELL_W && (e.kind === 'cavalry' || e.kind === 'infantry')) {
            e.flankTargetRow = weakRow;
            e.chargeBuffTimer = Math.max(e.chargeBuffTimer ?? 0, 3.8);
            this.vfx.burst(e.x, e.y, '#ffb347', 6, 75, 3);
            shifted++;
            if (shifted >= 3) break;
          }
        }
        if (shifted === 0 && this.enemies.length < 38) {
          this.spawnEnemy('cavalry', weakRow);
        }
        const laneY = GRID_Y + weakRow * CELL_H + CELL_H / 2;
        this.activeStrategyLane = weakRow;
        this.activeStrategyAlert = `🐎 西凉铁骑变阵！集中奔袭第 ${weakRow + 1} 路薄弱防线！`;
        this.activeStrategyAlertTimer = 4.2;
        this.addRadarPing(GRID_X + 8 * CELL_W, laneY, '#ffb347', `第${weakRow + 1}路骑兵包抄`);
        this.showToast(this.activeStrategyAlert, 2.8);
        this.logEvent('tactic', this.activeStrategyAlert);
        sound.playDrum();
        break;
      }
      case 'shield_volley': {
        for (const e of this.enemies) {
          if (e.hp > 0 && (e.kind === 'infantry' || e.kind === 'ram' || e.isBoss)) {
            e.shieldTimer = Math.max(e.shieldTimer ?? 0, 4.5);
          }
        }
        // Volley of 3 flaming arrows onto frontmost player buildings/heroes
        const targets: Array<{ x: number; y: number; row: number }> = [];
        const sortedB = [...this.buildings].sort((a, b) => b.x - a.x);
        for (const b of sortedB.slice(0, 3)) {
          targets.push({ x: b.x, y: b.y, row: b.row });
        }
        if (targets.length === 0) {
          for (const h of this.heroes.slice(0, 2)) targets.push({ x: h.x, y: h.y, row: h.row });
        }
        const dmg = Math.round(32 * (this.campaign.stageAtkMult ?? 1) * diffCfg.enemyAtkMult);
        for (const t of targets) {
          this.vfx.addWave(t.x, t.y, 58, '#ff7733', 0.4);
          this.vfx.burst(t.x, t.y, '#ff944d', 12, 95, 3.6);
          for (const b of this.buildings) {
            if (Math.hypot(b.x - t.x, b.y - t.y) <= 56) {
              b.hp -= dmg;
              b.hitFlash = 0.2;
            }
          }
          for (const h of this.heroes) {
            if (Math.hypot(h.x - t.x, h.y - t.y) <= 56) {
              this.damageHero(h, Math.round(dmg * 0.75));
            }
          }
        }
        this.activeStrategyAlert = '🛡 博望盾箭齐射！敌前排物理减伤，速用风火元素破盾！';
        this.activeStrategyAlertTimer = 4.4;
        this.addRadarPing(targets[0]?.x ?? GRID_X + 4 * CELL_W, targets[0]?.y ?? STAGE_H / 2, '#ff7733', '博望火箭齐射');
        this.showToast(this.activeStrategyAlert, 2.8);
        this.logEvent('tactic', this.activeStrategyAlert);
        sound.playFire();
        break;
      }
      case 'pincer_armor': {
        for (const e of this.enemies) {
          if (e.hp > 0 && (e.kind === 'ram' || e.kind === 'infantry' || e.isBoss)) {
            e.shieldTimer = Math.max(e.shieldTimer ?? 0, 5.0);
          }
        }
        if (this.enemies.length < 40) {
          this.spawnEnemy('cavalry', 0);
          this.spawnEnemy('cavalry', ROWS - 1);
          const newest = this.enemies.slice(-2);
          for (const cav of newest) {
            cav.chargeBuffTimer = 4.0;
          }
        }
        this.activeStrategyAlert = '⛓ 八门金锁合围！重甲获护盾，1/5 路虎豹骑双翼抄后！';
        this.activeStrategyAlertTimer = 4.5;
        this.addRadarPing(this.enemyFortressX - 180, GRID_Y + 45, '#ffd166', '北翼虎豹偷袭');
        this.addRadarPing(this.enemyFortressX - 180, GRID_Y + 4 * CELL_H + 45, '#ffd166', '南翼虎豹偷袭');
        this.showToast(this.activeStrategyAlert, 3.0);
        this.logEvent('tactic', this.activeStrategyAlert);
        sound.playDrum();
        break;
      }
      case 'naval_barrage': {
        for (const e of this.enemies) {
          if (e.hp <= 0) continue;
          const ec = this.worldToCell(e.x, e.y);
          if (e.kind === 'boss_caocao_ship' || (ec && this.tiles[ec.row]?.[ec.col]?.terrain === 'water')) {
            e.shieldTimer = Math.max(e.shieldTimer ?? 0, 4.5);
            e.stunImmuneTimer = Math.max(e.stunImmuneTimer ?? 0, 4.5);
          }
        }
        const shellDmg = Math.round(42 * (this.campaign.stageAtkMult ?? 1) * diffCfg.enemyAtkMult);
        for (let k = 0; k < 3; k++) {
          const r = (k * 2) % ROWS;
          const col = 1 + Math.floor(Math.random() * 5);
          const pos = this.cellCenter(r, col);
          this.vfx.addWave(pos.x, pos.y, 72, '#ff6d2e', 0.45);
          this.vfx.burst(pos.x, pos.y, '#ff944d', 14, 110, 4.0);
          for (const b of this.buildings) {
            if (Math.hypot(b.x - pos.x, b.y - pos.y) <= 72) {
              b.hp -= shellDmg;
              b.hitFlash = 0.2;
            }
          }
          for (const h of this.heroes) {
            if (Math.hypot(h.x - pos.x, h.y - pos.y) <= 72) {
              this.damageHero(h, Math.round(shellDmg * 0.72));
            }
          }
        }
        this.vfx.triggerShake(5, 0.25);
        this.activeStrategyAlert = '⚓ 赤壁铁索舰炮齐射！火攻/雷电可触发+45%破链暴击！';
        this.activeStrategyAlertTimer = 4.6;
        this.addRadarPing(GRID_X + 3 * CELL_W, STAGE_H / 2, '#ff595e', '水师舰炮轰炸');
        this.showToast(this.activeStrategyAlert, 3.0);
        this.logEvent('tactic', this.activeStrategyAlert);
        sound.playExplosion();
        break;
      }
      case 'adaptive_counter': {
        let rangedCount = 0;
        let meleeCount = 0;
        for (const h of this.heroes) {
          if (RANGED_HERO_IDS.has(h.defId)) rangedCount++;
          else meleeCount++;
        }
        for (const b of this.buildings) {
          if (RANGED_BUILDING_IDS.has(b.defId)) rangedCount++;
          else if (b.defId === 'barricade' || b.defId === 'barracks') meleeCount++;
        }
        const weakRow = this.findPlayerWeakestLane();
        if (rangedCount >= meleeCount) {
          if (this.enemies.length < 40) {
            this.spawnEnemy('ram', weakRow);
            const ram = this.enemies[this.enemies.length - 1];
            if (ram) ram.shieldTimer = 6.0;
          }
          this.activeStrategyAlert = `🧠 敌将反制我方远程阵！第 ${weakRow + 1} 路派出重盾冲车强突！`;
        } else {
          if (this.enemies.length < 40) {
            this.spawnEnemy('archer', weakRow);
            this.spawnEnemy('archer', (weakRow + 2) % ROWS);
            this.spawnEnemy('cavalry', (weakRow + 1) % ROWS);
          }
          this.activeStrategyAlert = `🧠 敌将反制我方近战阵！远程连弩齐射配轻骑绕袭！`;
        }
        this.activeStrategyAlertTimer = 4.4;
        this.addRadarPing(this.enemyFortressX - 160, GRID_Y + weakRow * CELL_H + CELL_H / 2, '#c77dff', '敌将动态反制');
        this.showToast(this.activeStrategyAlert, 2.8);
        this.logEvent('tactic', this.activeStrategyAlert);
        sound.playDrum();
        break;
      }
      case 'siege_breach': {
        for (const e of this.enemies) {
          if (e.hp > 0 && (e.isBoss || e.kind === 'ram')) {
            e.shieldTimer = Math.max(e.shieldTimer ?? 0, 4.0);
            e.chargeBuffTimer = Math.max(e.chargeBuffTimer ?? 0, 4.0);
          }
        }
        this.activeStrategyAlert = '⚔ 敌军破城号角！重甲与敌将狂暴冲锋！';
        this.activeStrategyAlertTimer = 3.8;
        this.addRadarPing(this.getFrontlineWorldX(), STAGE_H / 2, '#ff6b6b', '敌军破城狂暴');
        this.logEvent('tactic', this.activeStrategyAlert);
        sound.playDrum();
        break;
      }
    }
  }

  // ==================== Dual Rival Base Simulation (Adaptive East Territory) ====================

  private findRivalPlayableCell(
    preferredCols: number[],
    preferredRows?: number[],
    allowMountain = false
  ): { row: number; col: number } | null {
    const isCellFreeForRival = (r: number, c: number): boolean => {
      if (r < 0 || r >= this.gridRows || c < 0 || c >= this.gridCols) return false;
      if (r === this.enemyCitadelPos.row && c === this.enemyCitadelPos.col) return false;
      if (r === this.playerCitadelPos.row && c === this.playerCitadelPos.col) return false;
      const tile = this.tiles[r]?.[c];
      if (!tile || tile.playable === false) return false;
      if (tile.terrain === 'water') return false;
      if (!allowMountain && tile.terrain === 'mountain') return false;
      if (tile.occupantKind !== 'none') return false;
      if (this.rivalBuildings.some((b) => b.row === r && b.col === c)) return false;
      if (this.rivalHeroes.some((h) => h.row === r && h.col === c)) return false;
      if (this.rivalDecoys.some((d) => d.row === r && d.col === c)) return false;
      return true;
    };

    if (this.isRts2DMap()) {
      // Cluster rival structures organically around enemyCitadelPos in ANY corner/quadrant!
      const er = this.enemyCitadelPos.row;
      const ec = this.enemyCitadelPos.col;
      const pr = this.playerCitadelPos.row;
      const pc = this.playerCitadelPos.col;
      const cands: Array<{ row: number; col: number; score: number }> = [];
      for (let r = 0; r < this.gridRows; r++) {
        for (let c = 0; c < this.gridCols; c++) {
          const dHome = Math.hypot(r - er, c - ec);
          if (dHome < 1.1 || dHome > 4.6) continue;
          if (!isCellFreeForRival(r, c)) continue;
          const dPlayer = Math.hypot(r - pr, c - pc);
          if (dPlayer < 4.5) continue;
          cands.push({ row: r, col: c, score: dHome + Math.random() * 0.45 });
        }
      }
      cands.sort((a, b) => a.score - b.score);
      if (cands.length > 0) return { row: cands[0].row, col: cands[0].col };
      return null;
    }

    const minC = this.getRivalCampStartCol();
    const maxC = this.gridCols - 1;
    const baseRows =
      preferredRows && preferredRows.length > 0
        ? preferredRows
        : this.activeDevMap?.rivalCampRows?.length
        ? this.activeDevMap.rivalCampRows
        : [2, 1, 3, 0, 4];
    const allRows: number[] = [];
    for (const r of [...baseRows, 2, 1, 3, 0, 4]) {
      if (r >= 0 && r < this.gridRows && !allRows.includes(r)) allRows.push(r);
    }

    const validCols: number[] = [];
    for (const c of preferredCols) {
      if (c >= minC && c <= maxC && !validCols.includes(c)) validCols.push(c);
    }
    for (let c = maxC; c >= minC; c--) {
      if (!validCols.includes(c)) validCols.push(c);
    }

    for (const c of validCols) {
      for (const r of allRows) {
        if (isCellFreeForRival(r, c)) {
          return { row: r, col: c };
        }
      }
    }
    return null;
  }

  private seedRivalStarterBase(aiDifficulty: 'normal' | 'hard'): void {
    this.rivalBuildings = [];
    this.rivalHeroes = [];
    this.rivalDecoys = [];
    this.guardHounds = [];
    this.rivalGrain = aiDifficulty === 'hard' ? 190 : 140;
    this.rivalIron = aiDifficulty === 'hard' ? 65 : 40;
    this.rivalBuildTimer = aiDifficulty === 'hard' ? 2.5 : 4.2;
    this.rivalHeroTimer = aiDifficulty === 'hard' ? 12.0 : 18.0;
    this.rivalSpyDispatchTimer = aiDifficulty === 'hard' ? 24.0 : 32.0;

    const maxC = this.gridCols - 1;
    const minC = this.getRivalCampStartCol();
    const campRows = this.activeDevMap?.rivalCampRows?.length
      ? this.activeDevMap.rivalCampRows
      : [1, 2, 3, 0, 4];
    const upperRows = [1, 0, 2, 3, 4].filter((r) => campRows.includes(r)).concat([1, 2, 3, 0, 4]);
    const lowerRows = [3, 4, 2, 1, 0].filter((r) => campRows.includes(r)).concat([3, 2, 1, 4, 0]);
    const midRows = [2, 1, 3, 0, 4].filter((r) => campRows.includes(r)).concat([2, 1, 3, 0, 4]);

    const placeSmart = (
      defId: BuildingId,
      cols: number[],
      rows: number[],
      allowMountain = false
    ) => {
      const cell = this.findRivalPlayableCell(cols, rows, allowMountain);
      if (cell) {
        this.placeRivalBuilding(defId, cell.row, cell.col, 1);
      }
    };

    placeSmart('granary', [maxC - 1, maxC, maxC - 2], upperRows);
    placeSmart('foundry', [maxC - 1, maxC, maxC - 2], lowerRows);
    placeSmart('barracks', [maxC - 3, maxC - 2, maxC - 4], midRows);
    placeSmart('arrow_tower', [minC + 1, minC + 2, maxC - 4], upperRows, true);
    placeSmart('barricade', [minC, minC + 1, maxC - 5], midRows);
    if (aiDifficulty === 'hard') {
      const heroCell = this.findRivalPlayableCell([maxC - 4, maxC - 3, maxC - 5], midRows);
      if (heroCell) {
        this.spawnRivalHero('caocao', heroCell.row, heroCell.col);
      }
    }

    // Seed Rival Counter-Intelligence Patrol Hounds (反间巡逻军犬) near enemyCitadelPos / enemySovereign
    // In 2D RTS mode, AI starts with 1 baseline hound beside its starter Barracks and deploys up to 2..3 after opening phase!
    if (this.isRts2DMap()) {
      const er = this.enemyCitadelPos.row;
      const ec = this.enemyCitadelPos.col;
      const h1 = this.findNearestPassableCell(Math.min(this.gridRows - 1, er + 1), Math.max(0, ec - 1));
      this.spawnGuardHound('enemy', h1.row, h1.col);
    } else {
      const hound1 = this.findNearestPassableCell(upperRows[0] ?? 1, Math.max(minC, maxC - 4), minC, maxC);
      const hound2 = this.findNearestPassableCell(lowerRows[0] ?? 3, Math.max(minC, maxC - 5), minC, maxC);
      this.spawnGuardHound('enemy', hound1.row, hound1.col);
      this.spawnGuardHound('enemy', hound2.row, hound2.col);
      if (aiDifficulty === 'hard') {
        const hound3 = this.findNearestPassableCell(midRows[0] ?? 2, Math.max(minC, maxC - 3), minC, maxC);
        this.spawnGuardHound('enemy', hound3.row, hound3.col);
      }
    }

    // Seed Rival Decoy Scarecrow Fortifications (疑兵假营) on verified playable cells near enemy camp
    const decoy1 = this.findRivalPlayableCell([minC, minC + 1, maxC - 5], lowerRows);
    if (decoy1) this.seedRivalDecoy('arrow_tower', decoy1.row, decoy1.col);
    const decoy2 = this.findRivalPlayableCell([minC + 1, minC, maxC - 4], [0, 4, 1, 3, 2]);
    if (decoy2) this.seedRivalDecoy('barracks', decoy2.row, decoy2.col);
  }

  private spawnGuardHound(faction: 'player' | 'enemy', row: number, col: number): GuardHoundUnit {
    const isEnemy = faction === 'enemy';
    const minC = this.isRts2DMap() ? 0 : isEnemy ? this.getRivalCampStartCol() : 1;
    const maxC = this.isRts2DMap()
      ? this.gridCols - 1
      : isEnemy
      ? Math.max(minC, this.gridCols - 2)
      : Math.min(7, this.getHomeVisionMaxCol());
    const safeCell = this.findNearestPassableCell(row, col, minC, maxC);
    const r = safeCell.row;
    const c = safeCell.col;
    const pos = this.cellCenter(r, c);
    let spanMinC = c;
    const maxSpan = this.isRts2DMap() ? 3 : 8;
    while (spanMinC > minC && c - spanMinC < maxSpan && this.isCellPassableForGround(r, spanMinC - 1)) {
      spanMinC--;
    }
    let spanMaxC = c;
    while (spanMaxC < maxC && spanMaxC - c < maxSpan && this.isCellPassableForGround(r, spanMaxC + 1)) {
      spanMaxC++;
    }
    const anchor = isEnemy
      ? this.enemySovereign && this.enemySovereign.status !== 'captured'
        ? { x: this.enemySovereign.x, y: this.enemySovereign.y }
        : this.enemyCitadelPos
      : this.playerSovereign && this.playerSovereign.status !== 'captured'
      ? { x: this.playerSovereign.x, y: this.playerSovereign.y }
      : this.playerCitadelPos;
    const hound: GuardHoundUnit = {
      uid: this.nextUid++,
      faction,
      side: faction,
      row: r,
      x: pos.x,
      y: pos.y,
      homeX: this.isRts2DMap() ? anchor.x : pos.x,
      homeY: this.isRts2DMap() ? anchor.y : pos.y,
      patrolMinX: GRID_X + spanMinC * CELL_W + 24,
      patrolMaxX: GRID_X + spanMaxC * CELL_W + CELL_W - 24,
      hp: 140,
      maxHp: 140,
      speed: 176,
      detectRadius: this.isRts2DMap() ? 240 : 172,
      barkTimer: 0,
      chasingSpyUid: null,
      facing: this.isRts2DMap()
        ? isEnemy
          ? this.getEnemyDefaultFacingAtX(pos.x)
          : this.getPlayerDefaultFacingAtX(pos.x)
        : isEnemy
        ? -1
        : 1,
      phase: Math.random() * Math.PI * 2
    };
    this.guardHounds.push(hound);
    return hound;
  }

  private seedRivalDecoy(disguiseAs: 'arrow_tower' | 'barracks' | 'granary', row: number, col: number): void {
    if (this.rivalBuildings.some((b) => b.row === row && b.col === col)) return;
    if (this.rivalDecoys.some((d) => d.row === row && d.col === col)) return;
    const tile = this.tiles[row]?.[col];
    if (!tile || tile.playable === false || tile.terrain === 'water' || tile.terrain === 'mountain') return;
    if (tile.occupantKind !== 'none') return;
    const pos = this.cellCenter(row, col);
    this.rivalDecoys.push({
      uid: this.nextUid++,
      disguiseAs,
      row,
      col,
      x: pos.x,
      y: pos.y,
      exposed: false,
      lifeFlash: 0
    });
  }

  private exposeRivalDecoy(decoy: RivalDecoyInstance, reason = '识破敌方疑兵草人！'): void {
    if (decoy.exposed) return;
    decoy.exposed = true;
    decoy.lifeFlash = 0.65;
    this.vfx.burst(decoy.x, decoy.y, '#e8c474', 14, 115, 3.8);
    this.vfx.addWave(decoy.x, decoy.y, 68, '#ffd166', 0.36);
    this.vfx.addText(decoy.x, decoy.y - 30, `🎭 ${reason}`, '#ffe066', 14);
    this.logEvent('spy', `🎭 第 ${decoy.row + 1} 路发现敌营疑兵草人假阵（伪装为${BUILDING_DEFS[decoy.disguiseAs].name}）！`);
    sound.playAmbushTrap();
  }

  private placeRivalBuilding(defId: BuildingId, row: number, col: number, level: BuildingTier = 1): RivalBuildingInstance | null {
    const minC = this.getRivalCampStartCol();
    if (row < 0 || row >= this.gridRows || col < minC || col >= this.gridCols) return null;
    if (this.isRts2DMap()) {
      if (row === this.enemyCitadelPos.row && col === this.enemyCitadelPos.col) return null;
      if (row === this.playerCitadelPos.row && col === this.playerCitadelPos.col) return null;
    }
    if (this.rivalBuildings.some((b) => b.row === row && b.col === col)) return null;
    if (this.rivalHeroes.some((h) => h.row === row && h.col === col)) return null;
    const tile = this.tiles[row]?.[col];
    if (!tile || tile.playable === false || tile.occupantKind !== 'none') return null;
    if (tile.terrain === 'water') return null;
    if (tile.terrain === 'mountain' && !RANGED_BUILDING_IDS.has(defId)) return null;
    const spec = getBuildingTierSpec(defId, level);
    const diffMult = this.pvpDifficulty === 'hard' ? 1.2 : 1.0;
    const maxHp = Math.round(spec.maxHp * 1.15 * diffMult);
    const pos = this.cellCenter(row, col);
    const rb: RivalBuildingInstance = {
      uid: this.nextUid++,
      defId,
      row,
      col,
      x: pos.x,
      y: pos.y,
      level,
      hp: maxHp,
      maxHp,
      actionTimer: defId === 'barracks' ? 5.5 : defId === 'arrow_tower' || defId === 'trebuchet' ? 0.6 : 7.0,
      hitFlash: 0,
      disabledTimer: 0,
      attackAnim: 0
    };
    this.rivalBuildings.push(rb);
    return rb;
  }

  private spawnRivalHero(defId: HeroId, row: number, col: number): RivalHeroInstance | null {
    const minC = this.getRivalCampStartCol();
    if (row < 0 || row >= this.gridRows || col < minC || col >= this.gridCols) return null;
    if (this.isRts2DMap()) {
      if (row === this.enemyCitadelPos.row && col === this.enemyCitadelPos.col) return null;
      if (row === this.playerCitadelPos.row && col === this.playerCitadelPos.col) return null;
    }
    if (this.rivalHeroes.some((h) => h.defId === defId)) return null;
    if (this.rivalBuildings.some((b) => b.row === row && b.col === col)) return null;
    const tile = this.tiles[row]?.[col];
    if (!tile || tile.playable === false || tile.terrain === 'water') return null;
    if (tile.terrain === 'mountain' && !RANGED_HERO_IDS.has(defId)) return null;
    const def = HERO_DEFS[defId];
    const diffMult = this.pvpDifficulty === 'hard' ? 1.22 : 1.0;
    const pos = this.cellCenter(row, col);
    const rh: RivalHeroInstance = {
      uid: this.nextUid++,
      defId,
      name: def.name,
      row,
      col,
      x: pos.x,
      y: pos.y,
      hp: Math.round(def.maxHp * 1.15 * diffMult),
      maxHp: Math.round(def.maxHp * 1.15 * diffMult),
      atk: Math.round(def.atk * 0.9 * diffMult),
      rangePx: Math.max(135, def.rangeTiles * CELL_W),
      attackTimer: 0.4,
      attackInterval: def.attackInterval * 1.1,
      hitFlash: 0,
      disabledTimer: 0,
      attackAnim: 0
    };
    (rh as RivalHeroInstance & { facing?: 1 | -1 }).facing = this.isRts2DMap()
      ? this.getEnemyDefaultFacingAtX(pos.x)
      : -1;
    this.rivalHeroes.push(rh);
    return rh;
  }

  buildLocalBaseSnapshot(): RivalBaseSnapshot {
    return {
      buildings: this.buildings.slice(0, 24).map((b) => ({
        defId: b.defId,
        row: b.row,
        col: b.col,
        level: b.level,
        hp: Math.max(0, Math.round(b.hp)),
        maxHp: Math.round(b.maxHp)
      })),
      heroes: this.heroes.slice(0, 8).map((h) => ({
        defId: h.defId,
        row: h.homeRow,
        col: h.homeCol,
        hp: Math.max(0, Math.round(h.hp)),
        maxHp: Math.round(h.maxHp)
      }))
    };
  }

  private syncRivalBaseFromSnapshot(snap?: RivalBaseSnapshot): void {
    if (!snap || !this.isDualBaseMode() || this.pvpMode === 'pvp_ai') return;
    const minC = this.getRivalCampStartCol();
    const maxC = this.gridCols - 1;
    const is2D = this.isRts2DMap();
    const nextB: RivalBuildingInstance[] = [];
    for (const sb of snap.buildings) {
      // In P2P 2D RTS, Guest & Host share the exact same 2D world coordinates (spawns already swapped!), so coordinates sync directly!
      const rawRow = Math.max(0, Math.min(this.gridRows - 1, sb.row));
      const rawCol = is2D
        ? Math.max(0, Math.min(maxC, sb.col))
        : Math.max(minC, Math.min(maxC, this.gridCols - 1 - sb.col));
      const safe = this.findNearestPassableCell(rawRow, rawCol, is2D ? 0 : minC, maxC);
      const existing = this.rivalBuildings.find((b) => b.row === safe.row && b.col === safe.col && b.defId === sb.defId);
      const pos = this.cellCenter(safe.row, safe.col);
      nextB.push({
        uid: existing?.uid ?? this.nextUid++,
        defId: sb.defId,
        row: safe.row,
        col: safe.col,
        x: pos.x,
        y: pos.y,
        level: sb.level,
        hp: sb.hp,
        maxHp: sb.maxHp,
        actionTimer: existing?.actionTimer ?? 1.0,
        hitFlash: existing?.hitFlash ?? 0,
        disabledTimer: existing?.disabledTimer ?? 0,
        attackAnim: existing?.attackAnim ?? 0
      });
    }
    this.rivalBuildings = nextB;

    const nextH: RivalHeroInstance[] = [];
    for (const sh of snap.heroes) {
      const rawRow = Math.max(0, Math.min(this.gridRows - 1, sh.row));
      const rawCol = is2D
        ? Math.max(0, Math.min(maxC, sh.col))
        : Math.max(minC, Math.min(maxC, this.gridCols - 1 - sh.col));
      const safe = this.findNearestPassableCell(rawRow, rawCol, is2D ? 0 : minC, maxC);
      const existing = this.rivalHeroes.find((h) => h.defId === sh.defId);
      const def = HERO_DEFS[sh.defId];
      if (!def) continue;
      const pos = this.cellCenter(safe.row, safe.col);
      const syncedHero: RivalHeroInstance & { facing?: 1 | -1 } = {
        uid: existing?.uid ?? this.nextUid++,
        defId: sh.defId,
        name: def.name,
        row: safe.row,
        col: safe.col,
        x: pos.x,
        y: pos.y,
        hp: sh.hp,
        maxHp: sh.maxHp,
        atk: Math.round(def.atk * 0.85),
        rangePx: Math.max(135, def.rangeTiles * CELL_W),
        attackTimer: existing?.attackTimer ?? 0.6,
        attackInterval: def.attackInterval * 1.15,
        hitFlash: existing?.hitFlash ?? 0,
        disabledTimer: existing?.disabledTimer ?? 0,
        attackAnim: existing?.attackAnim ?? 0,
        facing:
          (existing as (RivalHeroInstance & { facing?: 1 | -1 }) | undefined)?.facing ??
          (is2D ? this.getEnemyDefaultFacingAtX(pos.x) : -1)
      };
      nextH.push(syncedHero);
    }
    this.rivalHeroes = nextH;
  }

  private damageRivalBuilding(rb: RivalBuildingInstance, rawDmg: number, sourceHeroUid?: number): void {
    if (rb.hp <= 0) return;
    if (this.isRts2DMap()) this.rivalBaseUnderAttackTimer = 10.0;
    const dmg = Math.max(1, Math.round(rawDmg));
    rb.hp -= dmg;
    rb.hitFlash = 0.16;
    if (sourceHeroUid !== undefined) {
      const h = this.heroes.find((x) => x.uid === sourceHeroUid);
      if (h) this.recordHeroDamage(h, dmg);
    }
    this.vfx.addText(rb.x, rb.y - 24, `-${dmg}`, '#ff9b54', 12);
    if (rb.hp <= 0) {
      const def = BUILDING_DEFS[rb.defId];
      const isEcon = rb.defId === 'granary' || rb.defId === 'foundry';
      const plunderG = isEcon ? 80 : 45;
      const plunderI = isEcon ? 35 : 20;
      const plunderC = isEcon ? 28 : 16;
      this.grain += plunderG;
      this.iron += plunderI;
      this.coins += plunderC;
      this.vfx.addWave(rb.x, rb.y, 92, '#ff8833', 0.42);
      this.vfx.burst(rb.x, rb.y, '#ffd166', 18, 130, 4.4);
      this.vfx.addText(rb.x, rb.y - 36, `💥 摧毁敌方${def.name}! +${plunderG}粮/+${plunderI}铁`, '#ffe066', 14);
      this.showToast(`💥 攻毁敌方基地【${def.name}】！掠夺 +${plunderG}粮/+${plunderI}铁/+${plunderC}钱！`, 2.8);
      this.logEvent('dev', `💥 攻毁敌营【${def.name} Lv.${rb.level}】，重创敌方基地！`);
      this.addRadarPing(rb.x, rb.y, '#64f29b', `摧毁敌${def.name}`);
      sound.playExplosion();
      // Deal morale shockwave damage to rival fortress
      this.damageEnemyFortress(isEcon ? 140 : 105, sourceHeroUid);
      this.rivalBuildings = this.rivalBuildings.filter((x) => x.uid !== rb.uid);
      this.scoutedRivalBuildings = this.scoutedRivalBuildings.filter((x) => !(x.row === rb.row && x.col === rb.col));
    }
  }

  private damageRivalHero(rh: RivalHeroInstance, rawDmg: number, sourceHeroUid?: number): void {
    if (rh.hp <= 0) return;
    if (this.isRts2DMap()) {
      this.rivalBaseUnderAttackTimer = 10.0;
    }
    const dmg = Math.max(1, Math.round(rawDmg));
    rh.hp -= dmg;
    rh.hitFlash = 0.16;
    if (sourceHeroUid !== undefined) {
      const h = this.heroes.find((x) => x.uid === sourceHeroUid);
      if (h) this.recordHeroDamage(h, dmg);
    }
    this.vfx.addText(rh.x, rh.y - 26, `-${dmg}`, '#ff78a8', 13);
    if (rh.hp <= 0) {
      this.grain += 95;
      this.iron += 45;
      this.coins += 35;
      this.totalKills++;
      this.vfx.addWave(rh.x, rh.y, 105, '#ff4d6d', 0.44);
      this.vfx.burst(rh.x, rh.y, '#ffd166', 22, 145, 4.6);
      this.vfx.addText(rh.x, rh.y - 38, `🏆 斩杀敌营守将【${rh.name}】!`, '#ffd166', 15);
      this.showToast(`🏆 斩杀敌方基地守将【${rh.name}】！掠夺 +95粮/+45铁/+35钱！`, 2.8);
      this.logEvent('boss', `🏆 斩杀敌方基地守将【${rh.name}】！`);
      this.addRadarPing(rh.x, rh.y, '#ffd166', `斩杀敌将${rh.name}`);
      sound.playExplosion();
      this.damageEnemyFortress(160, sourceHeroUid);
      this.rivalHeroes = this.rivalHeroes.filter((x) => x.uid !== rh.uid);
      this.scoutedRivalHeroes = this.scoutedRivalHeroes.filter((x) => x.defId !== rh.defId);
    }
  }

  private updateRivalBase(dt: number): void {
    if (!this.isDualBaseMode()) return;
    if (this.rivalBaseUnderAttackTimer > 0) {
      this.rivalBaseUnderAttackTimer = Math.max(0, this.rivalBaseUnderAttackTimer - dt);
    }

    const isAi = this.pvpMode === 'pvp_ai';
    const hardMult = this.pvpDifficulty === 'hard' ? 1.28 : 1.0;

    // 1. Rival AI Economy, Grand Strategy Directive & Organic Base Expansion
    if (isAi) {
      let granaryCount = 0;
      let granaryTierSum = 0;
      let foundryCount = 0;
      for (const rb of this.rivalBuildings) {
        if (rb.defId === 'granary') granaryCount++;
        if (rb.disabledTimer > 0) continue;
        if (rb.defId === 'granary') granaryTierSum += rb.level;
        if (rb.defId === 'foundry') foundryCount += rb.level;
      }

      const rts2d = this.isRts2DMap();
      const aiCapturedTerritories = this.outposts.filter((op) => op.owner === 'enemy').length;
      const playerCapturedTerritories = this.outposts.filter((op) => op.owner === 'player').length;
      const aiGranaryCap = rts2d ? computeAiGranaryCap(aiCapturedTerritories) : 3;
      const enemyHoundCount = this.guardHounds.filter(
        (h) => (h.side ?? h.faction) === 'enemy' && h.hp > 0
      ).length;
      const enemySovAnchor = this.enemySovereign ?? this.enemyCitadelPos;
      const playerSpiesNearBase = this.spies.filter(
        (sp) =>
          sp.faction === 'player' &&
          sp.hp > 0 &&
          !sp.infiltrated &&
          Math.hypot(sp.x - enemySovAnchor.x, sp.y - enemySovAnchor.y) <= 480
      ).length;

      let tempoMult = 1.0;
      const enemySkyKiteCount = this.enemies.filter(
        (e) => e.hp > 0 && (e.kind === 'enemy_sky_kite' || e.isFlying)
      ).length;
      const destroyedBridgeCount = this.bridges.filter((br) => br.state === 'destroyed').length;
      const hasEnemyFoundry = this.rivalBuildings.some((rb) => rb.defId === 'foundry' && rb.hp > 0);
      const hasEnemyBarracks = this.rivalBuildings.some((rb) => rb.defId === 'barracks' && rb.hp > 0);

      if (rts2d) {
        const aiDirective = this.rivalGrandAi.tick(dt, {
          elapsedSec: this.elapsedTotal,
          difficulty: this.pvpDifficulty === 'hard' ? 'hard' : this.difficulty,
          techLevel: this.rivalState.techLevel,
          developmentEra: this.rivalState.developmentEra,
          rivalGrain: this.rivalGrain,
          rivalIron: this.rivalIron,
          rivalCitadelHpRatio: this.enemyFortressHp / Math.max(1, this.enemyFortressMaxHp),
          aiDiscoveredPlayerBase: this.aiDiscoveredPlayerBase,
          aiMusterCountdownSec: this.aiMusterCountdownSec,
          enemySovereignHpRatio: this.enemySovereign
            ? this.enemySovereign.hp / Math.max(1, this.enemySovereign.maxHp)
            : 1,
          enemySovereignCapturing: Boolean(
            this.enemySovereign &&
              (this.enemySovereign.status === 'capturing' ||
                this.enemySovereign.status === 'vulnerable' ||
                this.enemySovereign.underAttackTimer > 0)
          ),
          aiCapturedTerritories,
          playerCapturedTerritories,
          enemyGranaryCount: granaryCount,
          enemyGranaryCap: aiGranaryCap,
          enemyHoundCount,
          playerSpiesNearBase,
          totalTerritories: this.outposts.length,
          enemySkyKiteCount,
          destroyedBridgeCount,
          hasEnemyFoundry,
          hasEnemyBarracks
        });
        tempoMult = aiDirective.economyTempoMult;
        this.enemySovereignRescueActive = aiDirective.rescueSovereignActive;

        // v3.6 Symmetric AI Strategic Bridge Repair (~9s so player can disrupt!)
        if (
          aiDirective.triggerBridgeRepair &&
          this.rivalGrain >= BRIDGE_REPAIR_GRAIN &&
          this.rivalIron >= BRIDGE_REPAIR_IRON
        ) {
          let bestBr: BridgeInstance | null = null;
          let bestD = Infinity;
          for (const br of this.bridges) {
            if (br.state !== 'destroyed') continue;
            const d = Math.hypot(br.x - this.enemyCitadelPos.x, br.y - this.enemyCitadelPos.y);
            if (d < bestD) {
              bestD = d;
              bestBr = br;
            }
          }
          if (bestBr) {
            this.rivalGrain -= BRIDGE_REPAIR_GRAIN;
            this.rivalIron -= BRIDGE_REPAIR_IRON;
            bestBr.state = 'repairing';
            bestBr.repairingSide = 'enemy';
            bestBr.repairProgress = 0;
            bestBr.repairingArtisanUid = null;
            if (!this.isFogActive() || this.getFogAtCell(bestBr.row, bestBr.col) >= 2) {
              this.showToast(`🔨 敌军工程兵正抢修【${bestBr.nameZh}】，可发兵或火鸢阻断！`, 3.0);
            }
            this.logEvent('dev', `🔨 敌军启动抢修断桥【${bestBr.nameZh}】！`);
          }
        }

        // v4.0 Smarter AI: Reinforce threatened strategic bridges under player pressure!
        if (this.aiBridgeReinforceCooldown > 0) {
          this.aiBridgeReinforceCooldown = Math.max(0, this.aiBridgeReinforceCooldown - dt);
        }
        if (
          !aiDirective.rescueSovereignActive &&
          this.isWeiHostile() &&
          this.bridges.length > 0 &&
          this.aiBridgeReinforceCooldown <= 0
        ) {
          const playerThreatPts: Array<{ x: number; y: number }> = [];
          for (const h of this.heroes) {
            if (h.hp > 0) playerThreatPts.push(h);
          }
          for (const a of this.allies) {
            if (a.hp > 0) playerThreatPts.push(a);
          }
          const threatenedBr = evaluateThreatenedBridge(
            this.bridges,
            playerThreatPts,
            this.enemyCitadelPos
          );
          if (threatenedBr) {
            this.aiBridgeReinforceCooldown = 12.0;
            let redirected = 0;
            for (const e of this.enemies) {
              if (
                e.hp > 0 &&
                !e.isFlying &&
                e.kind !== 'enemy_sky_kite' &&
                (e.aiRole === 'patrol' || e.aiRole === 'garrison') &&
                Math.hypot(e.x - threatenedBr.x, e.y - threatenedBr.y) <= 680
              ) {
                e.aiRole = 'patrol';
                e.patrolTargetX = threatenedBr.x;
                e.patrolTargetY = threatenedBr.y;
                redirected++;
                if (redirected >= 3) break;
              }
            }
            if (redirected < 2 && this.rivalGrain >= 55 && this.enemies.length < 48) {
              this.rivalGrain -= 55;
              const anchor =
                this.rivalBuildings.find((rb) => rb.defId === 'barracks' && rb.hp > 0) ??
                this.enemyCitadelPos;
              this.spawnEnemy('cavalry', anchor.row, anchor.x, anchor.y, 'patrol');
              const guard = this.enemies[this.enemies.length - 1];
              if (guard) {
                guard.patrolTargetX = threatenedBr.x;
                guard.patrolTargetY = threatenedBr.y;
              }
            }
          }
        }

        // v3.6 Symmetric Enemy Sky War Kite (`魏军火鸢`, max 3, requires Barracks + Foundry)
        if (
          aiDirective.triggerSkyKiteSpawn &&
          this.isWeiHostile() &&
          enemySkyKiteCount < MAX_FLYING_UNITS_PER_SIDE &&
          this.rivalGrain >= SKY_KITE_GRAIN &&
          this.rivalIron >= SKY_KITE_IRON
        ) {
          const rFoundry = this.rivalBuildings.find((rb) => rb.defId === 'foundry' && rb.hp > 0);
          const rBarracks = this.rivalBuildings.find((rb) => rb.defId === 'barracks' && rb.hp > 0);
          const anchor = rFoundry ?? rBarracks ?? this.enemyCitadelPos;
          this.rivalGrain -= SKY_KITE_GRAIN;
          this.rivalIron -= SKY_KITE_IRON;
          this.spawnEnemy('enemy_sky_kite', anchor.row, anchor.x, anchor.y, 'assault');
          sound.playSkyKiteLaunch();
          this.showToast('🦅 警报！敌营起飞【魏军火鸢】，速以弓箭塔与弓弩名将防空拦截！', 3.2);
          this.logEvent('boss', '🦅 敌军起飞【魏军火鸢】跨河来袭！');
        }

        // Symmetric Sovereign Rescue (`回师护驾`): recall nearby army & deploy immediate royal guards!
        if (aiDirective.rescueSovereignActive && this.enemySovereign && this.enemySovereign.status !== 'captured') {
          this.rivalBaseUnderAttackTimer = Math.max(this.rivalBaseUnderAttackTimer, 8.0);
          if (aiDirective.emitRescueAlert) {
            this.showToast(aiDirective.alertNoteZh, 3.2);
            this.logEvent('boss', aiDirective.alertNoteZh);
          }
          if (aiDirective.triggerRescueSpawn && this.enemies.length < 48) {
            const sovCell = this.worldToCell(this.enemySovereign.x, this.enemySovereign.y);
            const rRow = sovCell?.row ?? this.enemyCitadelPos.row;
            const guardPt1 = this.clampPointToPassableWorld(
              this.enemySovereign.x + 42,
              this.enemySovereign.y - 34
            );
            const guardPt2 = this.clampPointToPassableWorld(
              this.enemySovereign.x - 42,
              this.enemySovereign.y + 34
            );
            this.spawnEnemy('cavalry', rRow, guardPt1.x, guardPt1.y, 'garrison');
            this.spawnEnemy('infantry', rRow, guardPt2.x, guardPt2.y, 'garrison');
            this.vfx.addWave(this.enemySovereign.x, this.enemySovereign.y, 110, '#ff595e', 0.48);
          }
        }

        // Symmetric Enemy Counter-Recon Guard Hounds (`side: 'enemy'`, up to 2..3 after opening phase!)
        if (this.enemyHoundDeployTimer > 0) {
          this.enemyHoundDeployTimer = Math.max(0, this.enemyHoundDeployTimer - dt);
        }
        const enemyTargetHounds =
          playerSpiesNearBase > 0
            ? MAX_SYMMETRIC_GUARD_HOUNDS
            : this.pvpDifficulty === 'hard'
            ? MAX_SYMMETRIC_GUARD_HOUNDS
            : 2;
        const aiHasBarracks = this.rivalBuildings.some((rb) => rb.defId === 'barracks' && rb.hp > 0);
        if (
          aiHasBarracks &&
          enemyHoundCount < enemyTargetHounds &&
          this.enemyHoundDeployTimer <= 0 &&
          (aiDirective.shouldDeployGuardHound || this.elapsedTotal >= 24)
        ) {
          const rBarracks = this.rivalBuildings.find((rb) => rb.defId === 'barracks' && rb.hp > 0);
          const spawnR = rBarracks ? rBarracks.row : this.enemyCitadelPos.row;
          const spawnC = rBarracks ? rBarracks.col : this.enemyCitadelPos.col;
          const spawnedHound = this.spawnGuardHound('enemy', spawnR, spawnC);
          if (this.enemySovereign && this.enemySovereign.status !== 'captured') {
            spawnedHound.homeX = this.enemySovereign.x;
            spawnedHound.homeY = this.enemySovereign.y;
          }
          this.enemyHoundDeployTimer = this.pvpDifficulty === 'hard' ? 16.0 : 22.0;
        }
      } else {
        this.enemySovereignRescueActive = false;
      }

      this.rivalGrain += (6.5 + granaryTierSum * 4.5) * hardMult * tempoMult * dt;
      this.rivalIron += (2.4 + foundryCount * 2.4) * hardMult * tempoMult * dt;

      this.rivalBuildTimer -= dt;
      if (this.rivalBuildTimer <= 0) {
        this.rivalBuildTimer = (this.pvpDifficulty === 'hard' ? 6.5 : 8.8) / Math.max(0.85, tempoMult);
        this.aiStepBuildRivalBase();
      }

      this.rivalHeroTimer -= dt;
      if (this.rivalHeroTimer <= 0) {
        this.rivalHeroTimer = this.pvpDifficulty === 'hard' ? 24.0 : 32.0;
        const cap = this.rivalState.techLevel >= 3 ? 4 : this.rivalState.techLevel >= 2 ? 3 : 2;
        if (this.rivalHeroes.length < cap && this.rivalGrain >= 140 && this.rivalIron >= 50) {
          const heroPool: HeroId[] = ['caocao', 'guojia', 'lubu', 'huangzhong', 'zhouyu', 'zhangfei'];
          const pick = heroPool.find((id) => !this.rivalHeroes.some((h) => h.defId === id));
          if (pick) {
            const maxC = this.gridCols - 1;
            const minC = this.getRivalCampStartCol();
            const prefCols = RANGED_HERO_IDS.has(pick)
              ? [maxC - 3, maxC - 4, maxC - 2, minC + 1]
              : [minC, minC + 1, maxC - 4, maxC - 3];
            const campRows = this.activeDevMap?.rivalCampRows?.length
              ? this.activeDevMap.rivalCampRows
              : [2, 1, 3, 0, 4];
            const cell = this.findRivalPlayableCell(prefCols, campRows, RANGED_HERO_IDS.has(pick));
            if (cell) {
              this.rivalGrain -= 140;
              this.rivalIron -= 50;
              this.spawnRivalHero(pick, cell.row, cell.col);
            }
          }
        }
      }
    }

    // 2. Active Rival Buildings (Barracks physically spawn troops; Towers/Trebuchets shoot player attackers & exposed spies!)
    for (const rb of this.rivalBuildings) {
      if (rb.hitFlash > 0) rb.hitFlash = Math.max(0, rb.hitFlash - dt);
      if (rb.attackAnim && rb.attackAnim > 0) rb.attackAnim = Math.max(0, rb.attackAnim - dt);
      if (rb.disabledTimer > 0) {
        rb.disabledTimer = Math.max(0, rb.disabledTimer - dt);
        continue;
      }

      rb.actionTimer -= dt;
      if (rb.actionTimer > 0) continue;

      if (rb.defId === 'barracks' && isAi) {
        rb.actionTimer = Math.max(7.2, 12.0 - rb.level * 1.1) / hardMult;
        const weiPeace = this.isRts2DMap() && !this.isWeiHostile();
        const enemyCap =
          this.isRts2DMap() && (weiPeace || !this.aiDiscoveredPlayerBase || this.aiMusterCountdownSec > 0) ? 14 : 44;
        if (this.enemies.length < enemyCap) {
          const kind: EnemyKind =
            rb.level >= 3 ? 'cavalry' : rb.level >= 2 ? (Math.random() < 0.45 ? 'archer' : 'infantry') : 'infantry';
          const spawnX = this.isRts2DMap() ? rb.x : rb.x - 24;
          this.spawnEnemy(kind, rb.row, spawnX, this.isRts2DMap() ? rb.y : undefined, weiPeace ? 'garrison' : undefined);
        }
      } else if (rb.defId === 'arrow_tower' || rb.defId === 'trebuchet') {
        if (this.isRts2DMap() && !this.isWeiHostile()) {
          rb.actionTimer = 0.5;
          continue;
        }
        const rangePx = rb.defId === 'trebuchet' ? 540 : 390;
        const canHitAir = rb.defId === 'arrow_tower';
        const target = this.findRivalDefenseTarget(rb.x, rb.y, rangePx, canHitAir);
        if (!target) {
          rb.actionTimer = 0.28;
          continue;
        }
        const hittingAir = target.kind === 'ally' && Boolean(target.ally.isFlying || target.ally.kind === 'sky_kite');
        if (hittingAir) {
          this.playAntiAirSfxThrottled();
        }
        rb.actionTimer = rb.defId === 'trebuchet' ? 2.4 : 1.05;
        rb.attackAnim = 0.35;
        const ang = Math.atan2(target.y - rb.y, target.x - rb.x);
        const spd = rb.defId === 'trebuchet' ? 320 : 480;
        const baseDmg = (rb.defId === 'trebuchet' ? 42 : 20) * (hittingAir ? 1.25 : 1);
        const dmg = Math.round(baseDmg * (1 + (rb.level - 1) * 0.25) * hardMult);
        const isTreb = rb.defId === 'trebuchet';
        this.spawnProjectile({
          uid: this.nextUid++,
          fromEnemy: true,
          kind: isTreb ? 'boulder' : 'arrow',
          row: target.row,
          x: rb.x - 12,
          y: rb.y - 12,
          startX: isTreb ? rb.x - 12 : undefined,
          startY: isTreb ? rb.y - 12 : undefined,
          targetX: isTreb ? target.x : undefined,
          targetY: isTreb ? target.y : undefined,
          arcHeight: isTreb ? 82 : undefined,
          boulderTier: isTreb ? rb.level : undefined,
          applyStatus: isTreb && rb.level >= 2 ? 'fire' : undefined,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          dmg,
          splashRadius: isTreb ? 58 : 0,
          pierce: 1,
          siegeMult: 1,
          life: isTreb ? 2.4 : 1.5,
          color: isTreb ? '#8b7e70' : '#ff5d6c'
        });
      } else {
        rb.actionTimer = 2.0;
      }
    }

    // 3. Active Rival Heroes defending East Base
    for (const rh of this.rivalHeroes) {
      if (rh.hitFlash > 0) rh.hitFlash = Math.max(0, rh.hitFlash - dt);
      if (rh.attackAnim && rh.attackAnim > 0) rh.attackAnim = Math.max(0, rh.attackAnim - dt);
      if (rh.disabledTimer > 0) {
        rh.disabledTimer = Math.max(0, rh.disabledTimer - dt);
        continue;
      }
      if (this.isRts2DMap() && !this.isWeiHostile()) {
        continue;
      }
      rh.attackTimer = Math.max(0, rh.attackTimer - dt);
      const isRangedRivalHero = rh.rangePx > 170;
      const target = this.findRivalDefenseTarget(rh.x, rh.y, rh.rangePx, isRangedRivalHero);
      if (!target) {
        if (rh.attackTimer <= 0) rh.attackTimer = 0.25;
        continue;
      }
      const rhFace = rh as RivalHeroInstance & { facing?: 1 | -1 };
      this.faceCombatTarget(rhFace, target.x);
      if (rh.attackTimer > 0) continue;
      rh.attackTimer = rh.attackInterval;
      rh.attackAnim = 0.38;
      const rFacing: 1 | -1 = rhFace.facing ?? -1;
      if (isRangedRivalHero) {
        if (target.kind === 'ally' && (target.ally.isFlying || target.ally.kind === 'sky_kite')) {
          this.playAntiAirSfxThrottled();
        }
        const ang = Math.atan2(target.y - rh.y, target.x - rh.x);
        this.spawnProjectile({
          uid: this.nextUid++,
          fromEnemy: true,
          kind: 'arrow',
          row: target.row,
          x: rh.x + rFacing * 12,
          y: rh.y - 8,
          vx: Math.cos(ang) * 490,
          vy: Math.sin(ang) * 490,
          dmg: rh.atk,
          splashRadius: 0,
          pierce: 1,
          siegeMult: 1,
          life: 1.4,
          color: '#ff4d94'
        });
      } else {
        if (target.kind === 'hero') this.damageHero(target.hero, rh.atk);
        else if (target.kind === 'ally') {
          this.damageAllyUnit(target.ally, rh.atk);
        } else if (target.kind === 'spy') {
          target.spy.hp -= rh.atk;
        }
        const slashAng = Math.atan2(target.y - rh.y, target.x - rh.x);
        this.vfx.addSlash(target.x - rFacing * 10, target.y, 44, slashAng, '#ff4d6d', 0.22);
      }
    }
  }

  private aiStepBuildRivalBase(): void {
    // Upgrade existing building first if rich & under max level
    const maxTier: BuildingTier = this.rivalState.techLevel >= 3 ? 4 : this.rivalState.techLevel >= 2 ? 3 : 2;
    if (this.rivalBuildings.length >= 6 && this.rivalGrain >= 110 && this.rivalIron >= 40) {
      const up = this.rivalBuildings.find((b) => b.level < maxTier);
      if (up) {
        this.rivalGrain -= 95;
        this.rivalIron -= 35;
        up.level = (up.level + 1) as BuildingTier;
        const spec = getBuildingTierSpec(up.defId, up.level);
        up.maxHp = Math.round(spec.maxHp * 1.15);
        up.hp = Math.min(up.maxHp, up.hp + Math.round(up.maxHp * 0.45));
        return;
      }
    }

    const aiCapturedTerritories = this.outposts.filter((op) => op.owner === 'enemy').length;
    const aiGranaryCap = this.isRts2DMap() ? computeAiGranaryCap(aiCapturedTerritories) : 3;
    if (this.rivalBuildings.length >= 16 + aiCapturedTerritories * 2) return;

    const countOf = (id: BuildingId) => this.rivalBuildings.filter((b) => b.defId === id).length;
    const maxC = this.gridCols - 1;
    const minC = this.getRivalCampStartCol();
    const plan: Array<{ id: BuildingId; cols: number[]; grain: number; iron: number }> = [];
    if (countOf('granary') < aiGranaryCap) plan.push({ id: 'granary', cols: [maxC - 1, maxC, maxC - 2], grain: 50, iron: 0 });
    if (countOf('foundry') < 2) plan.push({ id: 'foundry', cols: [maxC - 1, maxC - 2, maxC], grain: 70, iron: 0 });
    if (countOf('barracks') < 3) plan.push({ id: 'barracks', cols: [maxC - 3, maxC - 2, maxC - 4], grain: 95, iron: 30 });
    if (countOf('arrow_tower') < 4) plan.push({ id: 'arrow_tower', cols: [minC + 1, minC + 2, minC], grain: 80, iron: 25 });
    if (countOf('barricade') < 3) plan.push({ id: 'barricade', cols: [minC, minC + 1], grain: 45, iron: 10 });
    if (this.rivalState.techLevel >= 2 && countOf('trebuchet') < 2) {
      plan.push({ id: 'trebuchet', cols: [maxC - 3, maxC - 4, maxC - 2], grain: 130, iron: 50 });
    }

    for (const item of plan) {
      if (this.rivalGrain < item.grain || this.rivalIron < item.iron) continue;
      // Pick playable row with least rival coverage
      const rowsOrder = [0, 1, 2, 3, 4].sort((a, b) => {
        const ca = this.rivalBuildings.filter((x) => x.row === a).length;
        const cb = this.rivalBuildings.filter((x) => x.row === b).length;
        return ca - cb;
      });
      const cell = this.findRivalPlayableCell(item.cols, rowsOrder, RANGED_BUILDING_IDS.has(item.id));
      if (cell) {
        const placed = this.placeRivalBuilding(item.id, cell.row, cell.col, 1);
        if (placed) {
          this.rivalGrain -= item.grain;
          this.rivalIron -= item.iron;
          return;
        }
      }
    }
  }

  private findRivalDefenseTarget(
    x: number,
    y: number,
    rangePx: number,
    allowFlying = true
  ):
    | { kind: 'hero'; hero: HeroInstance; x: number; y: number; row: number }
    | { kind: 'ally'; ally: AllyUnit; x: number; y: number; row: number }
    | { kind: 'spy'; spy: SpyUnit; x: number; y: number; row: number }
    | null {
    let bestDist = rangePx;
    let best:
      | { kind: 'hero'; hero: HeroInstance; x: number; y: number; row: number }
      | { kind: 'ally'; ally: AllyUnit; x: number; y: number; row: number }
      | { kind: 'spy'; spy: SpyUnit; x: number; y: number; row: number }
      | null = null;
    for (const a of this.allies) {
      if (a.hp <= 0) continue;
      if (!allowFlying && (a.isFlying || a.kind === 'sky_kite')) continue;
      const d = Math.hypot(a.x - x, a.y - y);
      if (d <= bestDist) {
        bestDist = d;
        best = { kind: 'ally', ally: a, x: a.x, y: a.y, row: a.row };
      }
    }
    for (const h of this.heroes) {
      if (h.hp <= 0) continue;
      const d = Math.hypot(h.x - x, h.y - y);
      if (d <= bestDist) {
        bestDist = d;
        best = { kind: 'hero', hero: h, x: h.x, y: h.y, row: h.row };
      }
    }
    for (const sp of this.spies) {
      if (sp.faction !== 'player' || sp.hp <= 0 || sp.stealth) continue;
      const d = Math.hypot(sp.x - x, sp.y - y);
      if (d <= bestDist) {
        bestDist = d;
        best = { kind: 'spy', spy: sp, x: sp.x, y: sp.y, row: sp.row };
      }
    }
    return best;
  }

  // ==================== War Fog, Dual Scouts (Cavalry / Infantry), Granary Cap & Counter-Recon ====================

  private getPlayerBarracksSpawnPoint(): { x: number; y: number; row: number; col: number } {
    const barracks = this.getPlayerBarracks()[0];
    if (barracks) {
      const midX = GRID_X + (this.gridCols * CELL_W) / 2;
      const midY = GRID_Y + (this.gridRows * CELL_H) / 2;
      const ang = Math.atan2(midY - barracks.y, midX - barracks.x);
      return this.clampPointToPassableWorld(
        barracks.x + Math.cos(ang) * 34,
        barracks.y + Math.sin(ang) * 34
      );
    }
    return this.clampPointToPassableWorld(this.playerCitadelPos.x, this.playerCitadelPos.y);
  }

  getGranaryCapInfo(): GranaryCapInfo {
    const current = this.buildings.filter((b) => b.defId === 'granary' && b.hp > 0).length;
    const total = this.outposts.length;
    const captured = this.outposts.filter((op) => op.owner === 'player').length;
    if (!this.isRts2DMap()) {
      return computeGranaryCapInfo(current, captured, total, 99);
    }
    return computeGranaryCapInfo(current, captured, total, BASE_GRANARY_CAP);
  }

  getCounterReconSnapshot(): CounterReconSnapshot {
    let playerHounds = 0;
    let enemyHounds = 0;
    for (const h of this.guardHounds) {
      if (h.hp <= 0) continue;
      if ((h.side ?? h.faction) === 'player') playerHounds++;
      else enemyHounds++;
    }
    let watchtowerCount = 0;
    for (const b of this.buildings) {
      if (b.hp > 0 && b.defId === 'arrow_tower' && b.level >= 2) {
        watchtowerCount++;
      }
    }
    return {
      playerHounds,
      enemyHounds,
      watchtowerCount,
      playerInterceptKills: this.playerInterceptKills,
      enemyInterceptKills: this.enemyInterceptKills,
      activeThreatAlert: this.activeCounterReconAlertTimer > 0 ? this.activeCounterReconAlert : ''
    };
  }

  canDeployScout(
    kind: SpyKind = 'scout_infantry'
  ): { ok: boolean; reason?: string; grainCost: number; ironCost: number; cooldown: number; requiresBarracks?: boolean } {
    const isCav = kind === 'scout_cavalry';
    const grainCost = isCav ? 40 : 50;
    const ironCost = isCav ? 10 : 20;
    const cd = isCav ? this.scoutCavCooldown : this.spyCooldown;
    if (!this.isDualBaseMode()) {
      return { ok: false, reason: '仅限发展争霸双营模式', grainCost, ironCost, cooldown: 0 };
    }
    if (this.isRts2DMap() && !this.hasPlayerBarracks()) {
      return {
        ok: false,
        reason: '需先建造【行军兵营】',
        grainCost,
        ironCost,
        cooldown: 0,
        requiresBarracks: true
      };
    }
    if (cd > 0.05) {
      return {
        ok: false,
        reason: `${isCav ? '斥候备马中' : '密探整备中'} (${Math.ceil(cd)}s)`,
        grainCost,
        ironCost,
        cooldown: cd
      };
    }
    if (this.grain < grainCost || this.iron < ironCost) {
      return { ok: false, reason: `需 ${grainCost}粮/${ironCost}铁`, grainCost, ironCost, cooldown: 0 };
    }
    return { ok: true, grainCost, ironCost, cooldown: 0 };
  }

  canDeploySpy(): { ok: boolean; reason?: string; grainCost: number; ironCost: number; cooldown: number; requiresBarracks?: boolean } {
    return this.canDeployScout('scout_infantry');
  }

  canDeployPlayerHound(): {
    ok: boolean;
    reason?: string;
    grainCost: number;
    ironCost: number;
    cooldown: number;
    activeCount: number;
    maxCount: number;
    requiresBarracks?: boolean;
  } {
    const grainCost = 35;
    const ironCost = 10;
    const maxCount = this.isRts2DMap() ? MAX_SYMMETRIC_GUARD_HOUNDS : 2;
    const activeCount = this.guardHounds.filter((h) => (h.side ?? h.faction) === 'player' && h.hp > 0).length;
    if (!this.isDualBaseMode()) {
      return { ok: false, reason: '仅限发展争霸模式', grainCost, ironCost, cooldown: 0, activeCount, maxCount };
    }
    if (this.isRts2DMap() && !this.hasPlayerBarracks()) {
      return {
        ok: false,
        reason: '需先建造【行军兵营】',
        grainCost,
        ironCost,
        cooldown: 0,
        activeCount,
        maxCount,
        requiresBarracks: true
      };
    }
    if (activeCount >= maxCount) {
      return { ok: false, reason: `营哨军犬已满 (${activeCount}/${maxCount})`, grainCost, ironCost, cooldown: 0, activeCount, maxCount };
    }
    if (this.houndCooldown > 0.05) {
      return { ok: false, reason: `军犬整备 (${Math.ceil(this.houndCooldown)}s)`, grainCost, ironCost, cooldown: this.houndCooldown, activeCount, maxCount };
    }
    if (this.grain < grainCost || this.iron < ironCost) {
      return { ok: false, reason: `需 ${grainCost}粮/${ironCost}铁`, grainCost, ironCost, cooldown: 0, activeCount, maxCount };
    }
    return { ok: true, grainCost, ironCost, cooldown: 0, activeCount, maxCount };
  }

  deployPlayerHound(preferredRow?: number): boolean {
    if (this.isRts2DMap() && !this.hasPlayerBarracks()) {
      this.showToast('⛺ 请先建造【行军兵营】，方可招募派遣轻骑斥候/密探/营哨军犬！', 3.0);
      sound.playClick();
      return false;
    }
    const chk = this.canDeployPlayerHound();
    if (!chk.ok) {
      this.showToast(`🐕 无法部署军犬：${chk.reason}`, 2.2);
      return false;
    }
    this.grain -= chk.grainCost;
    this.iron -= chk.ironCost;
    this.houndCooldown = this.houndMaxCooldown;

    let hound: GuardHoundUnit;
    if (this.isRts2DMap()) {
      const bSpawn = this.getPlayerBarracksSpawnPoint();
      hound = this.spawnGuardHound('player', bSpawn.row, bSpawn.col);
      hound.x = bSpawn.x;
      hound.y = bSpawn.y;
      hound.row = bSpawn.row;
      if (this.playerSovereign && this.playerSovereign.status !== 'captured') {
        hound.homeX = this.playerSovereign.x;
        hound.homeY = this.playerSovereign.y;
      }
    } else {
      const existingRows = new Set(this.guardHounds.filter((h) => (h.side ?? h.faction) === 'player').map((h) => h.row));
      const campRows = this.activeDevMap?.playerCampRows?.length
        ? this.activeDevMap.playerCampRows
        : [1, 3, 2, 0, 4];
      let row =
        preferredRow !== undefined &&
        preferredRow >= 0 &&
        preferredRow < this.gridRows &&
        this.isCellPassableForGround(preferredRow, 1)
          ? preferredRow
          : -1;
      if (row < 0) {
        row =
          [1, 3, 2, 0, 4].find((r) => campRows.includes(r) && !existingRows.has(r)) ??
          campRows[0] ??
          2;
      }
      hound = this.spawnGuardHound('player', row, 4);
    }
    this.vfx.addWave(hound.x, hound.y, 58, '#ffd166', 0.36);
    this.vfx.addClickRipple(hound.x, hound.y, '#ffd166', 50, 0.38);
    this.vfx.addText(hound.x, hound.y - 24, `🐕 营哨军犬巡逻护营！`, '#ffe066', 14);
    this.showToast(`🐕 已从兵营派出巡逻军犬护卫主公与营地！可嗅探减速(-45%)并擒杀敌方斥候密探！`, 3.0);
    this.logEvent('spy', `🐕 兵营部署我方营哨军犬巡逻护驾，严防敌方斥候密探渗透！`);
    sound.playCounterReconBark();
    return true;
  }

  deployScout(kind: SpyKind, preferredRow?: number): boolean {
    if (this.isRts2DMap() && !this.hasPlayerBarracks()) {
      this.showToast('⛺ 请先建造【行军兵营】，方可招募派遣轻骑斥候/密探/营哨军犬！', 3.0);
      sound.playClick();
      return false;
    }
    const chk = this.canDeployScout(kind);
    const isCav = kind === 'scout_cavalry';
    if (!chk.ok) {
      this.showToast(`${isCav ? '🐎' : '🗡'} 无法派出${isCav ? '轻骑斥候' : '密探步兵'}：${chk.reason}`, 2.2);
      return false;
    }
    this.grain -= chk.grainCost;
    this.iron -= chk.ironCost;
    if (isCav) this.scoutCavCooldown = this.scoutCavMaxCooldown;
    else this.spyCooldown = this.spyMaxCooldown;

    let row = 2;
    let startX = PLAYER_CITADEL_X + 26;
    let startY = GRID_Y + 2 * CELL_H + CELL_H / 2;
    let targetPos = { x: GRID_X + (this.gridCols - 4) * CELL_W, y: startY };

    if (this.isRts2DMap()) {
      const bSpawn = this.getPlayerBarracksSpawnPoint();
      row = bSpawn.row;
      startX = bSpawn.x;
      startY = bSpawn.y;
      if (this.enemyBaseDiscovered) {
        targetPos = { x: this.enemyCitadelPos.x, y: this.enemyCitadelPos.y };
      } else {
        const exp = this.findUnexploredExploreCell(startX, startY);
        targetPos = { x: exp.x, y: exp.y };
      }
    } else {
      // Choose least-scouted passable lane when preferredRow not specified
      const playerRows = this.activeDevMap?.playerCampRows?.length
        ? this.activeDevMap.playerCampRows
        : [0, 1, 2, 3, 4];
      const rivalMinCol = this.getRivalCampStartCol();
      row =
        preferredRow !== undefined && preferredRow >= 0 && preferredRow < this.gridRows
          ? preferredRow
          : -1;
      if (row < 0) {
        let bestRow = playerRows[0] ?? 2;
        let minVis = Infinity;
        for (const r of playerRows) {
          let vis = 0;
          for (let c = rivalMinCol; c < this.gridCols; c++) {
            vis += this.fogGrid[r]?.[c] ?? 0;
          }
          if (vis < minVis) {
            minVis = vis;
            bestRow = r;
          }
        }
        row = bestRow;
      } else if (!this.isCellPassableForGround(row, 0)) {
        row = playerRows.reduce(
          (best, r) => (Math.abs(r - row) < Math.abs(best - row) ? r : best),
          playerRows[0] ?? 2
        );
      }
      startY = GRID_Y + row * CELL_H + CELL_H / 2;
      const rawTargetCol = Math.min(
        this.gridCols - 2,
        isCav ? Math.max(rivalMinCol, this.gridCols - 5) : Math.max(rivalMinCol + 1, this.gridCols - 3)
      );
      const targetCell = this.findNearestPassableCell(row, rawTargetCol, rivalMinCol, this.gridCols - 1);
      targetPos = this.cellCenter(targetCell.row, targetCell.col);
    }

    const deployedSpy: SpyUnit & { facing?: 1 | -1 } = {
      uid: this.nextUid++,
      kind,
      faction: 'player',
      row,
      x: startX,
      y: startY,
      targetX: targetPos.x,
      targetY: targetPos.y,
      hp: isCav ? 205 : 140,
      maxHp: isCav ? 205 : 140,
      speed: isCav ? 220 : 132,
      visionTiles: isCav ? 4.6 : 3.2,
      stealth: !isCav,
      detectionProgress: 0,
      infiltrated: false,
      deceived: false,
      lifeTimer: this.isRts2DMap() ? (isCav ? 36 : 46) : isCav ? 22 : 30,
      phase: 0,
      facing: targetPos.x >= startX ? 1 : -1
    };
    this.spies.push(deployedSpy);
    const tint = isCav ? '#ffd166' : '#38f2d8';
    this.vfx.addWave(startX, startY, 62, tint, 0.35);
    this.vfx.addClickRipple(startX, startY, tint, 54, 0.38);
    this.vfx.addText(
      startX + 18,
      startY - 24,
      isCav ? `🐎 轻骑斥候出击探图!` : `🗡 密探步兵潜行搜敌!`,
      isCav ? '#ffe066' : '#5df7e0',
      14
    );
    this.showToast(
      isCav
        ? `🐎 已派出轻骑斥候驰骋迷雾探图！移速快视野广，搜寻敌军大营与野外补给！`
        : `🗡 已派出隐身密探潜行搜敌！能识破敌营疑兵并窃粮破坏，切忌撞上敌营巡逻军犬！`,
      3.2
    );
    this.logEvent(
      'spy',
      isCav ? `🐎 派出轻骑斥候出营探索未知迷雾战区！` : `🗡 派出隐身密探步兵出营搜寻敌军大营！`
    );
    this.addRadarPing(startX, startY, tint, isCav ? `轻骑斥候出动` : `密探潜行出击`, 3.0);
    if (isCav) sound.playScoutGallop();
    else sound.playClick();
    return true;
  }

  deploySpy(preferredRow?: number): boolean {
    return this.deployScout('scout_infantry', preferredRow);
  }

  private updateGuardHounds(dt: number): void {
    if (this.houndCooldown > 0) this.houndCooldown = Math.max(0, this.houndCooldown - dt);
    if (!this.isDualBaseMode()) return;

    // Clean dead hounds
    this.guardHounds = this.guardHounds.filter((h) => h.hp > 0);

    for (const h of this.guardHounds) {
      h.phase += dt * 11;
      if (h.barkTimer > 0) h.barkTimer = Math.max(0, h.barkTimer - dt);

      const hSide = h.side ?? h.faction;
      h.side = hSide;
      const oppFaction = hSide === 'enemy' ? 'player' : 'enemy';
      // Search for opposing spies/scouts within 240px sniff radius (symmetric in 2D RTS!)
      let targetSpy: SpyUnit | null = null;
      const baseDetectRad = this.isRts2DMap() ? Math.max(h.detectRadius, 240) : h.detectRadius;
      let bestDist = baseDetectRad * (h.chasingSpyUid ? 1.55 : 1.0);
      for (const sp of this.spies) {
        if (sp.faction !== oppFaction || sp.hp <= 0 || sp.infiltrated) continue;
        const d = Math.hypot(sp.x - h.x, sp.y - h.y);
        if (d <= bestDist) {
          bestDist = d;
          targetSpy = sp;
        }
      }

      if (targetSpy) {
        if (h.chasingSpyUid !== targetSpy.uid) {
          h.chasingSpyUid = targetSpy.uid;
          h.barkTimer = 1.6;
          if (targetSpy.stealth) {
            targetSpy.stealth = false;
            targetSpy.detectionProgress = 1;
            this.vfx.addText(h.x, h.y - 26, '🐕 汪！军犬嗅破伪装!', '#ff7b54', 13);
            this.addRadarPing(
              h.x,
              h.y,
              '#ff7b54',
              hSide === 'enemy' ? '敌犬发现我方密探' : '我犬发现敌军细作',
              3.5
            );
          } else {
            this.vfx.addText(h.x, h.y - 24, '🐕 军犬狂吠追击!', '#ffb347', 12);
          }
          if (hSide === 'player') {
            sound.playCounterReconBark();
          } else if (!this.isFogActive() || this.getFogAtWorld(h.x, h.y) >= 2) {
            sound.playCounterReconBark();
          }
        }
        const dx = targetSpy.x - h.x;
        const dy = targetSpy.y - h.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 4) {
          if (this.isRts2DMap()) {
            this.stepUnitAlong2DPath(h, targetSpy.x, targetSpy.y, h.speed * 1.15, dt, 4);
          } else {
            this.steerUnitTowardPoint(h, targetSpy.x, targetSpy.y, h.speed * 1.15, dt, 4);
          }
        }
        if (dist <= 44) {
          this.faceCombatTarget(h, targetSpy.x);
        }

        // Capture / Bite on close contact!
        if (dist <= 30) {
          if (targetSpy.kind === 'scout_infantry') {
            // Guard hound immediately captures stealth footman spy!
            targetSpy.hp = 0;
            h.chasingSpyUid = null;
            this.vfx.burst(targetSpy.x, targetSpy.y, '#ff595e', 16, 120, 3.8);
            this.vfx.addWave(targetSpy.x, targetSpy.y, 70, '#ff595e', 0.4);
            sound.playAmbushTrap();
            if (targetSpy.faction === 'player') {
              this.rivalGrain += 35;
              this.enemyInterceptKills++;
              this.activeCounterReconAlert = '⚠ 我方斥候遭敌营军犬反侦察拦截！';
              this.activeCounterReconAlertTimer = 6.0;
              this.vfx.addText(targetSpy.x, targetSpy.y - 32, '⛓ 密探遭敌犬反侦察拦截!', '#ff595e', 15);
              this.showToast('⚠ 我方斥候遭敌营军犬反侦察拦截！建议派大军护卫清犬后再探！', 3.4);
              this.logEvent('spy', `⚠ 我方第 ${targetSpy.row + 1} 路密探步兵遭敌营军犬反侦察拦截！`);
              this.addRadarPing(targetSpy.x, targetSpy.y, '#ff4757', '密探遭敌犬拦截', 4.8);
            } else {
              this.grain += 65;
              this.iron += 25;
              this.coins += 60;
              this.playerInterceptKills++;
              this.activeCounterReconAlert = '🐕 我方军犬截杀敌探！赏金 +60 钱财！';
              this.activeCounterReconAlertTimer = 6.0;
              this.vfx.addText(targetSpy.x, targetSpy.y - 32, '🐕 截杀敌探! +60钱/+65粮', '#7ef2a6', 15);
              this.showToast('🐕 我方营哨军犬成功截杀敌军细作！赏金 +60钱 / +65粮 / +25铁！', 3.0);
              this.logEvent('spy', `🐕 我方军犬截杀敌军细作，赏金 +60钱 / +65粮 / +25铁！`);
              this.addRadarPing(targetSpy.x, targetSpy.y, '#64f29b', '军犬截杀敌探', 4.2);
              sound.playCounterReconBark();
              this.emitAchievements(recordCareerStat({ spiesCaptured: 1 }));
              this.unlockAchievementId('counter_spy');
            }
          } else {
            // Scout cavalry takes a bite wound (both sides can intercept unescorted scouts!)
            const biteDmg = 52 * dt * 2.2;
            if (targetSpy.faction === 'enemy') {
              this.damageEnemySpy(targetSpy, biteDmg);
            } else {
              targetSpy.hp -= biteDmg;
              if (targetSpy.hp <= 0) {
                targetSpy.hp = 0;
                h.chasingSpyUid = null;
                this.enemyInterceptKills++;
                this.activeCounterReconAlert = '⚠ 我方斥候遭敌营军犬反侦察拦截！';
                this.activeCounterReconAlertTimer = 6.0;
                this.vfx.burst(targetSpy.x, targetSpy.y, '#ff595e', 14, 110, 3.4);
                this.vfx.addText(targetSpy.x, targetSpy.y - 30, '🐕 我方斥候遭敌犬拦截!', '#ff595e', 14);
                this.showToast('⚠ 我方斥候遭敌营军犬反侦察拦截！', 3.2);
                this.logEvent('spy', '⚠ 我方轻骑斥候遭敌营军犬反侦察拦截折损！');
                this.addRadarPing(targetSpy.x, targetSpy.y, '#ff4757', '斥候遭敌犬拦截', 4.4);
                sound.playCounterReconBark();
              }
            }
            if (h.barkTimer <= 0) {
              h.barkTimer = 1.2;
              this.vfx.addText(targetSpy.x, targetSpy.y - 24, '🐕 追咬轻骑(-45%速)!', '#ffb347', 12);
              sound.playCounterReconBark();
            }
          }
        }
      } else {
        // Calm base / Sovereign patrol loop strictly staying on passable terrain!
        h.chasingSpyUid = null;
        const patrolSpeed = h.speed * 0.42;
        if (this.isRts2DMap()) {
          // 2D RTS perimeter patrol orbit around Sovereign / citadel anchor
          const sovAnchor =
            hSide === 'enemy'
              ? this.enemySovereign && this.enemySovereign.status !== 'captured'
                ? this.enemySovereign
                : this.enemyCitadelPos
              : this.playerSovereign && this.playerSovereign.status !== 'captured'
              ? this.playerSovereign
              : this.playerCitadelPos;
          h.homeX = sovAnchor.x;
          h.homeY = sovAnchor.y;
          const orbitAng = h.phase * 0.08 + (h.uid % 5) * 1.25;
          const ox = h.homeX + Math.cos(orbitAng) * 155;
          const oy = h.homeY + Math.sin(orbitAng) * 145;
          const safePt = this.clampPointToPassableWorld(ox, oy);
          this.stepUnitAlong2DPath(h, safePt.x, safePt.y, patrolSpeed, dt, 10);
        } else {
          const nextX = h.x + h.facing * patrolSpeed * dt;
          const probeCell = this.worldToCell(nextX + h.facing * 22, h.y);
          if (probeCell && !this.isCellPassableForGround(probeCell.row, probeCell.col)) {
            h.facing = h.facing === 1 ? -1 : 1;
          } else {
            h.x = nextX;
          }
          if (h.x <= h.patrolMinX) {
            h.x = h.patrolMinX;
            h.facing = 1;
          } else if (h.x >= h.patrolMaxX) {
            h.x = h.patrolMaxX;
            h.facing = -1;
          }
          // Gently return toward home lane Y without stepping onto void tiles
          const dy = h.homeY - h.y;
          if (Math.abs(dy) > 3) {
            const candY = h.y + Math.sign(dy) * Math.min(Math.abs(dy), patrolSpeed * dt);
            const candCell = this.worldToCell(h.x, candY);
            if (!candCell || this.isCellPassableForGround(candCell.row, candCell.col)) {
              h.y = candY;
            }
          }
          h.row = Math.max(0, Math.min(this.gridRows - 1, Math.floor((h.y - GRID_Y) / CELL_H)));
        }
      }
    }
  }

  // ==================== v3.3 Symmetric AI Fog-of-War Scout Discovery & Muster ====================

  getMutualReconStatus(): MutualReconStatus {
    const fogActive = this.isFogActive();
    let activeEnemyScoutsVisible = 0;
    for (const sp of this.spies) {
      if (sp.faction !== 'enemy' || sp.hp <= 0 || sp.stealth) continue;
      if (!fogActive || this.getFogAtWorld(sp.x, sp.y) >= 2) {
        activeEnemyScoutsVisible++;
      }
    }
    const playerBaseStatus: PlayerBaseReconStatus = this.aiDiscoveredPlayerBase
      ? 'discovered'
      : this.enemyScoutSpottedTimer > 0 || activeEnemyScoutsVisible > 0
      ? 'scout_spotted'
      : 'hidden';
    const enemyCornerZh = this.enemyBaseDiscovered
      ? this.activeDevMap?.rivalSpawn.labelZh ?? '东岸敌营'
      : '未知方位';
    const enemyCornerEn = this.enemyBaseDiscovered
      ? this.activeDevMap?.rivalSpawn.labelEn ?? 'East Camp'
      : 'Unknown';
    return {
      enemyBaseDiscovered: this.enemyBaseDiscovered,
      enemyCornerZh,
      enemyCornerEn,
      playerBaseStatus,
      aiDiscoveredPlayerBase: this.aiDiscoveredPlayerBase,
      aiMusterCountdownSec: this.aiMusterCountdownSec,
      activeEnemyScoutsVisible,
      graceRemainingSec: this.isRts2DMap() ? Math.max(0, 28 - this.elapsedTotal) : 0
    };
  }

  triggerAiDiscoveredPlayerBase(): void {
    if (!this.isRts2DMap() || this.aiDiscoveredPlayerBase) return;
    this.aiDiscoveredPlayerBase = true;
    this.aiMusterCountdownSec = 12.0;
    this.pvpAi?.setPlayerBaseDiscovered(false);
    sound.playFormationHorn();
    const msg = '🔔 敌军斥候已探明我营方位！敌方大军正在集结（12秒后来犯）！';
    this.showToast(msg, 4.2);
    this.logEvent('spy', msg);
    this.addRadarPing(
      this.playerCitadelPos.x,
      this.playerCitadelPos.y,
      '#ff4757',
      '敌斥候已探明我营!',
      6.5
    );
    this.vfx.addWave(this.playerCitadelPos.x, this.playerCitadelPos.y, 135, '#ff4757', 0.55);
    this.vfx.addText(
      this.playerCitadelPos.x,
      this.playerCitadelPos.y - 44,
      '🔔 我营位置已暴露！敌军集结中(12s)',
      '#ff6b6b',
      15
    );
  }

  private completeAiMusterAssault(): void {
    if (!this.isRts2DMap()) return;
    const standing = this.enemies
      .filter((e) => e.hp > 0 && (e.aiRole === 'garrison' || e.aiRole === 'patrol'))
      .sort(
        (a, b) =>
          Math.hypot(a.x - this.enemyCitadelPos.x, a.y - this.enemyCitadelPos.y) -
          Math.hypot(b.x - this.enemyCitadelPos.x, b.y - this.enemyCitadelPos.y)
      );
    // Leave up to 2 closest camp guards as 'garrison'; march the rest as 'assault'!
    for (let i = 0; i < standing.length; i++) {
      standing[i].aiRole = i < 2 ? 'garrison' : 'assault';
    }
    this.pvpAi?.setPlayerBaseDiscovered(true);
    sound.playFormationHorn();
    const msg = '⚔ 敌方集结完毕，大军正朝我营进发！';
    this.showToast(msg, 3.6);
    this.logEvent('pvp', msg);
    if (this.enemyBaseDiscovered) {
      this.addRadarPing(this.enemyCitadelPos.x, this.enemyCitadelPos.y, '#ff4757', '敌军全线进犯!', 5.5);
    } else {
      this.addRadarPing(this.playerCitadelPos.x, this.playerCitadelPos.y, '#ff4757', '敌军进犯预警!', 5.0);
    }
  }

  private pickAiPatrolOutpostPoint(): { x: number; y: number } {
    const enemyCands = this.outposts
      .map((op) => ({
        op,
        dEnemy: Math.hypot(op.x - this.enemyCitadelPos.x, op.y - this.enemyCitadelPos.y),
        dPlayer: Math.hypot(op.x - this.playerCitadelPos.x, op.y - this.playerCitadelPos.y)
      }))
      .filter((item) => item.dEnemy <= item.dPlayer + 80 && item.dPlayer >= 560)
      .sort((a, b) => a.dEnemy - b.dEnemy);
    if (enemyCands.length > 0) {
      const picked = enemyCands[this.enemies.length % Math.min(2, enemyCands.length)].op;
      return this.clampPointToPassableWorld(picked.x, picked.y);
    }
    const midX = GRID_X + (this.gridCols * CELL_W) / 2;
    const midY = GRID_Y + (this.gridRows * CELL_H) / 2;
    const ang = Math.atan2(midY - this.enemyCitadelPos.y, midX - this.enemyCitadelPos.x);
    return this.clampPointToPassableWorld(
      this.enemyCitadelPos.x + Math.cos(ang) * 260,
      this.enemyCitadelPos.y + Math.sin(ang) * 260
    );
  }

  private getAiReconSearchWaypoints(): Array<{ x: number; y: number }> {
    const points: Array<{ x: number; y: number }> = [];
    const ex = this.enemyCitadelPos.x;
    const ey = this.enemyCitadelPos.y;
    const midR = Math.floor(this.gridRows / 2);
    const midC = Math.floor(this.gridCols / 2);
    const midPt = this.clampPointToPassableWorld(
      GRID_X + midC * CELL_W + CELL_W / 2,
      GRID_Y + midR * CELL_H + CELL_H / 2
    );

    // 1. Mid-map outposts & central crossroads first (ordered organically from center outward)
    const sortedOutposts = [...this.outposts].sort(
      (a, b) => Math.hypot(a.x - midPt.x, a.y - midPt.y) - Math.hypot(b.x - midPt.x, b.y - midPt.y)
    );
    for (const op of sortedOutposts) {
      if (Math.hypot(op.x - ex, op.y - ey) > 220) {
        points.push(this.clampPointToPassableWorld(op.x, op.y));
      }
    }
    if (points.length === 0) {
      points.push(midPt);
    }

    // 2. Map corners & edge anchors blind to playerCitadelPos, sorted from adjacent flanks to opposite corner
    const inlandR = Math.min(2, Math.max(1, this.gridRows - 2));
    const inlandC = Math.min(3, Math.max(1, this.gridCols - 2));
    const rawAnchors = [
      { row: inlandR, col: inlandC },
      { row: inlandR, col: Math.max(1, this.gridCols - 1 - inlandC) },
      { row: Math.max(1, this.gridRows - 1 - inlandR), col: inlandC },
      { row: Math.max(1, this.gridRows - 1 - inlandR), col: Math.max(1, this.gridCols - 1 - inlandC) },
      { row: midR, col: inlandC },
      { row: midR, col: Math.max(1, this.gridCols - 1 - inlandC) }
    ]
      .map((cell) => {
        const safe = this.findNearestPassableCell(cell.row, cell.col);
        const pos = this.cellCenter(safe.row, safe.col);
        return { x: pos.x, y: pos.y, dEnemy: Math.hypot(pos.x - ex, pos.y - ey) };
      })
      .filter((pt) => pt.dEnemy > 360)
      .sort((a, b) => a.dEnemy - b.dEnemy);

    for (const a of rawAnchors) {
      if (!points.some((p) => Math.hypot(p.x - a.x, p.y - a.y) < 160)) {
        points.push({ x: a.x, y: a.y });
      }
    }
    return points;
  }

  private dispatchAiReconScout(): void {
    const waypoints = this.getAiReconSearchWaypoints();
    if (waypoints.length === 0) return;
    const searchIdx = this.aiNextSearchCornerIdx % waypoints.length;
    this.aiNextSearchCornerIdx++;
    const wp = waypoints[searchIdx];
    const startPt = this.clampPointToPassableWorld(this.enemyCitadelPos.x, this.enemyCitadelPos.y);
    const reconScout: SpyUnit & { facing?: 1 | -1 } = {
      uid: this.nextUid++,
      kind: 'scout_cavalry',
      faction: 'enemy',
      row: startPt.row,
      x: startPt.x,
      y: startPt.y,
      targetX: wp.x,
      targetY: wp.y,
      hp: 150,
      maxHp: 150,
      speed: 148,
      visionTiles: 3.4,
      stealth: false,
      detectionProgress: 1,
      infiltrated: false,
      deceived: false,
      lifeTimer: 75,
      phase: 0,
      scoutSearchIdx: searchIdx,
      reportTimer: 0,
      spottedAlerted: false,
      facing: wp.x >= startPt.x ? 1 : -1
    };
    this.spies.push(reconScout);
  }

  private damageEnemySpy(sp: SpyUnit, rawDmg: number): void {
    if (sp.faction !== 'enemy' || sp.hp <= 0) return;
    sp.hp -= Math.max(0, rawDmg);
    if (sp.hp <= 0) {
      sp.hp = 0;
      this.onEnemySpyIntercepted(sp);
    }
  }

  private onEnemySpyIntercepted(sp: SpyUnit): void {
    if (sp.infiltrated) return;
    sp.infiltrated = true;
    this.grain += 45;
    this.iron += 20;
    this.coins += 60;
    this.playerInterceptKills++;
    this.activeCounterReconAlert = '🐕 成功截杀敌探！赏金 +60 钱财！';
    this.activeCounterReconAlertTimer = 6.0;
    this.vfx.burst(sp.x, sp.y, '#64f29b', 16, 120, 3.8);
    this.vfx.addWave(sp.x, sp.y, 76, '#64f29b', 0.42);
    const floatText = !this.aiDiscoveredPlayerBase
      ? '🛡 截杀敌斥候! +60钱 · 我营仍隐蔽'
      : '🛡 截杀敌斥候! +60钱/+45粮';
    this.vfx.addText(sp.x, sp.y - 30, floatText, '#7ef2a6', 14);
    this.showToast(
      !this.aiDiscoveredPlayerBase
        ? '🛡 成功截杀敌军侦察斥候！我营方位依然隐蔽，赏金 +60钱 / +45粮 / +20铁！'
        : '🛡 成功截杀敌军斥候！赏金 +60钱 / +45粮 / +20铁！',
      3.0
    );
    this.logEvent(
      'spy',
      !this.aiDiscoveredPlayerBase
        ? '🛡 截杀敌军侦察斥候（+60钱/+45粮/+20铁），成功保住我营隐蔽！'
        : '🛡 截杀敌军斥候，缴获 +60钱 / +45粮 / +20铁！'
    );
    this.addRadarPing(sp.x, sp.y, '#64f29b', '截杀敌探 +60钱', 3.8);
    sound.playAmbushTrap();
    this.emitAchievements(recordCareerStat({ spiesCaptured: 1 }));
    this.unlockAchievementId('counter_spy');
  }

  private updateSpies(dt: number): void {
    if (this.spyCooldown > 0) this.spyCooldown = Math.max(0, this.spyCooldown - dt);
    if (this.scoutCavCooldown > 0) this.scoutCavCooldown = Math.max(0, this.scoutCavCooldown - dt);
    if (this.spyRevealTimer > 0) this.spyRevealTimer = Math.max(0, this.spyRevealTimer - dt);
    if (!this.isDualBaseMode()) return;

    // Fade flash on exposed decoys
    for (const d of this.rivalDecoys) {
      if (d.lifeFlash > 0) d.lifeFlash = Math.max(0, d.lifeFlash - dt);
    }

    const rts2d = this.isRts2DMap();

    // v3.3 Symmetric 2D RTS: Real Physical Enemy Recon Scouts (t >= 28s, every 24s, max 2 active)
    if (rts2d && this.pvpMode === 'pvp_ai' && !this.aiDiscoveredPlayerBase) {
      if (this.rivalBaseUnderAttackTimer > 0 && this.elapsedTotal >= 28) {
        this.aiReconScoutTimer = Math.min(this.aiReconScoutTimer, 4.0);
      }
      this.aiReconScoutTimer = Math.max(0, this.aiReconScoutTimer - dt);
      const activeReconScouts = this.spies.filter(
        (s) => s.faction === 'enemy' && s.kind === 'scout_cavalry' && s.hp > 0 && !s.infiltrated
      ).length;
      if (this.elapsedTotal >= 28 && this.aiReconScoutTimer <= 0 && activeReconScouts < 2) {
        this.dispatchAiReconScout();
        this.aiReconScoutTimer = 24.0;
      }
    }

    // Rival AI periodically dispatches an enemy stealth spy to raid player granaries
    // (In 2D RTS Development Mode, strictly gated until AI has discovered player base & finished mustering!)
    const canSendStealthSpy =
      this.pvpMode === 'pvp_ai' &&
      this.elapsedTotal > 26 &&
      (!rts2d || (this.aiDiscoveredPlayerBase && this.aiMusterCountdownSec <= 0));
    if (canSendStealthSpy) {
      this.rivalSpyDispatchTimer -= dt;
      if (this.rivalSpyDispatchTimer <= 0) {
        this.rivalSpyDispatchTimer = this.pvpDifficulty === 'hard' ? 28.0 : 38.0;
        const targetB =
          this.buildings.find((b) => b.defId === 'granary' || b.defId === 'foundry') ?? this.buildings[0];
        let row = 2;
        let startX = this.enemyFortressX - 30;
        let startY = GRID_Y + 2 * CELL_H + CELL_H / 2;
        let targetX = targetB ? targetB.x : PLAYER_CITADEL_X + 60;
        let targetY = targetB ? targetB.y : startY;
        if (rts2d) {
          row = this.enemyCitadelPos.row;
          startX = this.enemyCitadelPos.x;
          startY = this.enemyCitadelPos.y;
          targetX = targetB ? targetB.x : this.playerCitadelPos.x;
          targetY = targetB ? targetB.y : this.playerCitadelPos.y;
        } else {
          const rivalRows = this.activeDevMap?.rivalCampRows?.length
            ? this.activeDevMap.rivalCampRows
            : [0, 1, 2, 3, 4];
          const desiredRow = targetB ? targetB.row : rivalRows[Math.floor(Math.random() * rivalRows.length)] ?? 2;
          row = rivalRows.includes(desiredRow)
            ? desiredRow
            : rivalRows.reduce(
                (best, r) => (Math.abs(r - desiredRow) < Math.abs(best - desiredRow) ? r : best),
                rivalRows[0] ?? 2
              );
          startY = GRID_Y + row * CELL_H + CELL_H / 2;
          targetY = targetB ? targetB.y : startY;
        }
        const stealthSpy: SpyUnit & { facing?: 1 | -1 } = {
          uid: this.nextUid++,
          kind: 'scout_infantry',
          faction: 'enemy',
          row,
          x: startX,
          y: startY,
          targetX,
          targetY,
          hp: 115,
          maxHp: 115,
          speed: 112,
          visionTiles: 2.5,
          stealth: true,
          detectionProgress: 0,
          infiltrated: false,
          lifeTimer: rts2d ? 48 : 32,
          phase: 0,
          facing: targetX >= startX ? 1 : -1
        };
        this.spies.push(stealthSpy);
      }
    }

    if (this.spies.length === 0) return;
    const aiWaypoints = rts2d ? this.getAiReconSearchWaypoints() : [];

    for (let i = this.spies.length - 1; i >= 0; i--) {
      const sp = this.spies[i];
      sp.lifeTimer -= dt;
      sp.phase += dt * (sp.kind === 'scout_cavalry' ? 13 : 9);

      if (sp.hp <= 0 || sp.lifeTimer <= 0) {
        if (sp.hp <= 0 && sp.faction === 'player' && sp.lifeTimer > 0) {
          this.vfx.burst(sp.x, sp.y, sp.kind === 'scout_cavalry' ? '#ffd166' : '#38f2d8', 12, 95, 3.2);
          if (sp.kind === 'scout_cavalry') {
            this.vfx.addText(sp.x, sp.y - 22, '🐎 轻骑斥候折损（沿途地形已绘入舆图）', '#ff9b54', 13);
            this.logEvent('spy', `⚠ 第 ${sp.row + 1} 路轻骑斥候遭敌拦截折损，已探明区域留存沙盘！`);
          }
        }
        this.spies.splice(i, 1);
        continue;
      }

      // Advance toward target strictly along passable terrain (2D Dijkstra in RTS mode!)
      const spCell = this.worldToCell(sp.x, sp.y);
      const spTile = spCell ? this.tiles[spCell.row]?.[spCell.col] : undefined;
      const waterPenalty =
        sp.kind === 'scout_cavalry' && this.isUnbridgedWaterTile(spTile) ? 0.65 : 1.0;
      // Symmetric Counter-Recon: opposing Guard Hounds within 240px sniff & slow scouts/spies by -45%!
      const oppHoundSide = sp.faction === 'player' ? 'enemy' : 'player';
      const houndSlowed = this.guardHounds.some(
        (hd) =>
          hd.hp > 0 &&
          (hd.side ?? hd.faction) === oppHoundSide &&
          (hd.chasingSpyUid === sp.uid || Math.hypot(hd.x - sp.x, hd.y - sp.y) <= 240)
      );
      const spyMoveFactor = waterPenalty * (houndSlowed ? 0.55 : 1.0);

      const is2DEnemyRecon = rts2d && sp.faction === 'enemy' && sp.kind === 'scout_cavalry';

      if (rts2d) {
        if (sp.faction === 'player') {
          // If player scout gets close to enemy base OR enemy base is discovered, lock onto enemyCitadelPos!
          const distToEnemyBase = Math.hypot(
            this.enemyCitadelPos.x - sp.x,
            this.enemyCitadelPos.y - sp.y
          );
          if (this.enemyBaseDiscovered || distToEnemyBase <= 4.5 * CELL_W) {
            sp.targetX = this.enemyCitadelPos.x;
            sp.targetY = this.enemyCitadelPos.y;
          } else if (Math.hypot(sp.targetX - sp.x, sp.targetY - sp.y) <= 52) {
            // Reached an unexplored quadrant without finding enemy camp -> keep sweeping next unexplored zone!
            const nextZone = this.findUnexploredExploreCell(sp.x, sp.y);
            sp.targetX = nextZone.x;
            sp.targetY = nextZone.y;
          }
          this.stepUnitAlong2DPath(sp, sp.targetX, sp.targetY, sp.speed * spyMoveFactor, dt, 10);
        } else if (is2DEnemyRecon) {
          const nearPlayerCitadel =
            Math.hypot(this.playerCitadelPos.x - sp.x, this.playerCitadelPos.y - sp.y) <= 360;
          const nearPlayerBuilding =
            !nearPlayerCitadel &&
            this.buildings.some((b) => b.hp > 0 && Math.hypot(b.x - sp.x, b.y - sp.y) <= 360);

          if (this.aiDiscoveredPlayerBase || sp.infiltrated) {
            // Already reported -> gallop home toward enemyCitadelPos
            sp.targetX = this.enemyCitadelPos.x;
            sp.targetY = this.enemyCitadelPos.y;
            this.stepUnitAlong2DPath(sp, sp.targetX, sp.targetY, sp.speed * spyMoveFactor, dt, 14);
          } else if ((nearPlayerCitadel || nearPlayerBuilding) && this.elapsedTotal >= 28) {
            // Cautiously hold/circle within observation perimeter while transmitting player base coords (2.4s)
            const anchor = nearPlayerCitadel
              ? this.playerCitadelPos
              : this.buildings.find((b) => b.hp > 0 && Math.hypot(b.x - sp.x, b.y - sp.y) <= 360) ??
                this.playerCitadelPos;
            const orbitAng = Math.atan2(sp.y - anchor.y, sp.x - anchor.x) + dt * 0.55;
            const obsDist = Math.min(270, Math.max(180, Math.hypot(sp.x - anchor.x, sp.y - anchor.y)));
            const obsPt = this.clampPointToPassableWorld(
              anchor.x + Math.cos(orbitAng) * obsDist,
              anchor.y + Math.sin(orbitAng) * obsDist
            );
            if (this.stepUnitAlong2DPath(sp, obsPt.x, obsPt.y, sp.speed * 0.45 * spyMoveFactor, dt, 12)) {
              this.faceCombatTarget(sp as SpyUnit & { facing?: 1 | -1 }, anchor.x);
            }
          } else {
            // Systematically sweep candidate quadrants / outposts across the 2D continent
            if (aiWaypoints.length > 0 && Math.hypot(sp.targetX - sp.x, sp.targetY - sp.y) <= 58) {
              const nextIdx = ((sp.scoutSearchIdx ?? 0) + 1) % aiWaypoints.length;
              sp.scoutSearchIdx = nextIdx;
              sp.targetX = aiWaypoints[nextIdx].x;
              sp.targetY = aiWaypoints[nextIdx].y;
            }
            this.stepUnitAlong2DPath(sp, sp.targetX, sp.targetY, sp.speed * spyMoveFactor, dt, 10);
          }
        } else {
          this.stepUnitAlong2DPath(sp, sp.targetX, sp.targetY, sp.speed * spyMoveFactor, dt, 10);
        }
      } else {
        const spyDir: 1 | -1 = sp.faction === 'player' ? 1 : -1;
        const targetRow = Math.max(0, Math.min(this.gridRows - 1, Math.floor((sp.targetY - GRID_Y) / CELL_H)));
        const dx = sp.targetX - sp.x;
        const dist = Math.hypot(dx, sp.targetY - sp.y);
        if (dist > 6) {
          const stepX = sp.speed * spyMoveFactor * dt;
          if (Math.abs(dx) > 48) {
            this.steerAroundImpassable(
              sp,
              stepX,
              spyDir,
              Math.max(105, Math.min(135, sp.speed * 0.88)),
              dt,
              targetRow
            );
          } else {
            this.steerUnitTowardPoint(sp, sp.targetX, sp.targetY, sp.speed * spyMoveFactor, dt, 6);
          }
        }
        sp.row = Math.max(0, Math.min(this.gridRows - 1, Math.floor((sp.y - GRID_Y) / CELL_H)));
      }

      // ==================== 2D RTS Enemy Recon Scout Spotting & Discovery Report ====================
      if (is2DEnemyRecon) {
        if (!sp.stealth && this.getFogAtWorld(sp.x, sp.y) >= 2) {
          this.enemyScoutSpottedTimer = Math.max(this.enemyScoutSpottedTimer, 4.0);
          if (!sp.spottedAlerted) {
            sp.spottedAlerted = true;
            this.addRadarPing(sp.x, sp.y, '#ffb347', '发现敌军斥候!', 5.0);
            this.vfx.addWave(sp.x, sp.y, 76, '#ffb347', 0.42);
            this.vfx.addText(sp.x, sp.y - 28, '👁 发现敌军斥候!', '#ffd166', 14);
            this.showToast('👁 发现敌军侦察斥候！速派军犬或守军拦截，防暴露我营！', 3.6);
            this.logEvent('spy', '👁 边境发现敌军侦察斥候！速派军犬或守军拦截，防暴露我营！');
            sound.playFocusLock();
          }
        }

        if (!this.aiDiscoveredPlayerBase && !sp.infiltrated && sp.hp > 0 && this.elapsedTotal >= 28) {
          const nearPlayerBase =
            Math.hypot(this.playerCitadelPos.x - sp.x, this.playerCitadelPos.y - sp.y) <= 360 ||
            this.buildings.some((b) => b.hp > 0 && Math.hypot(b.x - sp.x, b.y - sp.y) <= 360);
          if (nearPlayerBase) {
            sp.reportTimer = (sp.reportTimer ?? 0) + dt;
            if (sp.reportTimer >= 2.4 - 1e-6) {
              sp.infiltrated = true;
              sp.targetX = this.enemyCitadelPos.x;
              sp.targetY = this.enemyCitadelPos.y;
              sp.lifeTimer = Math.min(sp.lifeTimer, 8.0);
              this.triggerAiDiscoveredPlayerBase();
            }
          } else if (sp.reportTimer && sp.reportTimer > 0) {
            sp.reportTimer = Math.max(0, sp.reportTimer - dt * 0.5);
          }
        } else if (sp.infiltrated && Math.hypot(this.enemyCitadelPos.x - sp.x, this.enemyCitadelPos.y - sp.y) <= 64) {
          this.spies.splice(i, 1);
        }
        continue;
      }

      // ==================== Enemy Stealth Spy sneaking into Player Base ====================
      if (sp.faction === 'enemy') {
        // Lv.2+ Arrow Tower Watchtowers auto-reveal stealth enemy spies within 220px immediately!
        if (sp.stealth) {
          const watchtowerRevealed = this.buildings.some(
            (b) =>
              b.hp > 0 &&
              b.defId === 'arrow_tower' &&
              b.level >= 2 &&
              Math.hypot(b.x - sp.x, b.y - sp.y) <= 220
          );
          if (watchtowerRevealed) {
            sp.stealth = false;
            sp.detectionProgress = 1;
            this.activeCounterReconAlert = '🔥 烽火箭塔显形！潜行敌探已暴露！';
            this.activeCounterReconAlertTimer = 5.5;
            this.vfx.addWave(sp.x, sp.y, 76, '#ff9f43', 0.4);
            this.vfx.addText(sp.x, sp.y - 26, '🔥 烽火箭塔显形!', '#ffbe55', 14);
            this.showToast('🔥 烽火箭塔显形！潜行敌探已被 Lv.2+ 箭塔识破暴露！', 2.8);
            this.logEvent('spy', '🔥 Lv.2+ 烽火箭塔识破潜行敌探！');
            this.addRadarPing(sp.x, sp.y, '#ff9f43', '箭塔识破敌探!', 4.2);
            sound.playFocusLock();
          }
        }
        let detected = false;
        for (const b of this.buildings) {
          if ((b.defId === 'arrow_tower' || b.defId === 'trebuchet') && Math.hypot(b.x - sp.x, b.y - sp.y) <= 135) {
            detected = true;
            break;
          }
        }
        if (!detected) {
          for (const h of this.heroes) {
            if (Math.hypot(h.x - sp.x, h.y - sp.y) <= 145) {
              detected = true;
              break;
            }
          }
        }
        if (detected) {
          sp.detectionProgress = Math.min(1, sp.detectionProgress + dt * 0.55);
          if (sp.detectionProgress >= 1 && sp.stealth) {
            sp.stealth = false;
            this.vfx.addText(sp.x, sp.y - 24, '⚠ 发现敌营细作!', '#ff6b6b', 13);
            this.addRadarPing(sp.x, sp.y, '#ff595e', '我营发现敌方细作!', 4.0);
          }
        }
        // Exposed enemy spy takes fire from player heroes/towers (classic passive DPS; 2D RTS uses live unit/tower attacks)
        if (!sp.stealth && !rts2d) {
          for (const h of this.heroes) {
            if (Math.hypot(h.x - sp.x, h.y - sp.y) <= 210) {
              sp.hp -= 55 * dt;
            }
          }
          for (const b of this.buildings) {
            if (b.defId === 'arrow_tower' && Math.hypot(b.x - sp.x, b.y - sp.y) <= 280) {
              sp.hp -= 45 * dt;
            }
          }
        }
        const reachedPlayerTarget = rts2d
          ? Math.hypot(sp.targetX - sp.x, sp.targetY - sp.y) <= 44 ||
            Math.hypot(this.playerCitadelPos.x - sp.x, this.playerCitadelPos.y - sp.y) <= 68
          : sp.x <= sp.targetX + 26 || sp.x <= PLAYER_CITADEL_X + 75;
        if (reachedPlayerTarget) {
          const stolenG = Math.min(this.grain, 70);
          const stolenI = Math.min(this.iron, 25);
          this.grain -= stolenG;
          this.iron -= stolenI;
          this.rivalGrain += stolenG;
          this.vfx.addWave(sp.x, sp.y, 95, '#ff595e', 0.42);
          this.vfx.addText(sp.x, sp.y - 30, `⚠ 敌细作窃粮 -${stolenG}粮/-${stolenI}铁!`, '#ff595e', 14);
          this.showToast(`⚠ 敌方细作潜入我营窃走 ${stolenG}粮/${stolenI}铁！建议部署【🐕 营哨军犬】严防渗透！`, 3.4);
          this.logEvent('spy', `⚠ 敌方细作渗透得手，窃走我方 ${stolenG} 粮草与 ${stolenI} 铁矿！`);
          this.addRadarPing(sp.x, sp.y, '#ff4757', '我营遭敌细作窃粮', 4.5);
          sound.playAmbushTrap();
          this.spies.splice(i, 1);
        }
        continue;
      }

      // ==================== Player Scout Cavalry / Infiltrator Footman ====================
      const isCav = sp.kind === 'scout_cavalry';

      // Infiltrator Footman unmasks nearby Rival Decoys; Cavalry gets deceived by unexposed decoys!
      for (const decoy of this.rivalDecoys) {
        if (decoy.exposed) continue;
        const d = Math.hypot(decoy.x - sp.x, decoy.y - sp.y);
        if (!isCav && d <= 155) {
          this.exposeRivalDecoy(decoy, '密探识破敌军疑兵草人！');
        } else if (isCav && d <= 200) {
          sp.deceived = true;
        }
      }

      // Anti-stealth detection by nearby rival Arrow Towers & Rival Heroes (for stealth footmen)
      if (sp.stealth) {
        let detectedByTower = false;
        for (const rb of this.rivalBuildings) {
          if (rb.disabledTimer > 0) continue;
          if ((rb.defId === 'arrow_tower' || rb.defId === 'trebuchet') && Math.hypot(rb.x - sp.x, rb.y - sp.y) <= 155) {
            detectedByTower = true;
            break;
          }
        }
        if (!detectedByTower) {
          for (const rh of this.rivalHeroes) {
            if (rh.disabledTimer <= 0 && Math.hypot(rh.x - sp.x, rh.y - sp.y) <= 165) {
              detectedByTower = true;
              break;
            }
          }
        }
        if (detectedByTower) {
          sp.detectionProgress = Math.min(1, sp.detectionProgress + dt * 0.48);
          if (sp.detectionProgress >= 1 && sp.stealth) {
            sp.stealth = false;
            this.vfx.addText(sp.x, sp.y - 26, '👁 哨塔警戒暴露!', '#ff9b54', 13);
          }
        } else {
          sp.detectionProgress = Math.max(0, sp.detectionProgress - dt * 0.25);
        }
      }

      // Check reconnaissance / infiltration completion!
      const nearRivalBuilding = this.rivalBuildings.find((rb) => Math.hypot(rb.x - sp.x, rb.y - sp.y) <= 72);
      const nearEnemyCitadel2D =
        this.isRts2DMap() &&
        Math.hypot(this.enemyCitadelPos.x - sp.x, this.enemyCitadelPos.y - sp.y) <= 105;
      const depthCol = Math.max(
        this.getRivalCampStartCol() + (isCav ? 0.2 : 1.0),
        this.gridCols - (isCav ? 5.6 : 4.2)
      );
      const reachedDepthX = GRID_X + depthCol * CELL_W;
      const reachedEnemyCamp = this.isRts2DMap()
        ? Boolean(nearRivalBuilding || nearEnemyCitadel2D)
        : Boolean(nearRivalBuilding || sp.x >= reachedDepthX);
      if (!sp.infiltrated && reachedEnemyCamp) {
        sp.infiltrated = true;
        this.spyRevealTimer = isCav ? 16.0 : 24.0;

        let reliability: SpyIntelReport['reliability'] = isCav ? 'uncertain' : 'verified';
        let sabotageText = isCav
          ? '🐎 轻骑斥候快马掠阵，点亮敌营视野 16 秒！'
          : '🗡 密探步兵核实敌营真伪，点亮全图视野 24 秒！';
        let outcomeNote = '';

        const hasUnexposedDecoys = this.rivalDecoys.some((d) => !d.exposed);
        if (isCav) {
          if (hasUnexposedDecoys || sp.deceived) {
            outcomeNote = '⚠ 轻骑疾掠未能抵近核实，敌营疑似藏有「疑兵草人」干扰判断！建议派【🗡 密探步兵】复核。';
          } else {
            reliability = 'verified';
            outcomeNote = '✅ 敌营疑兵已除，轻骑传回准确布防图。';
          }
        } else {
          // Footman spy: expose all decoys within 280px, check counter-intel forged-intel ambush (~22% when rival hound/tower guards the lane)
          for (const decoy of this.rivalDecoys) {
            if (!decoy.exposed && Math.hypot(decoy.x - sp.x, decoy.y - sp.y) <= 290) {
              this.exposeRivalDecoy(decoy, '密探揭穿疑兵假营！');
            }
          }
          const nearEnemyHound = this.guardHounds.some(
            (h) => h.faction === 'enemy' && h.hp > 0 && Math.hypot(h.x - sp.x, h.y - sp.y) <= 230
          );
          const triggeredCounterIntel = nearEnemyHound && Math.random() < 0.28;

          if (triggeredCounterIntel) {
            reliability = 'forged';
            sabotageText = '🎭 敌军设下反间诱饵！密探虽惊险脱身，但带回的薄弱战线情报恐已被敌篡改！';
            outcomeNote = '⚠ 警告：敌营军犬与反间暗哨联动放风，建议再派斥候复核或小心佯攻陷阱！';
            sound.playAmbushTrap();
          } else if (nearRivalBuilding && (nearRivalBuilding.defId === 'granary' || nearRivalBuilding.defId === 'foundry')) {
            this.grain += 90;
            this.iron += 35;
            this.coins += 25;
            this.rivalGrain = Math.max(0, this.rivalGrain - 90);
            this.rivalIron = Math.max(0, this.rivalIron - 35);
            sabotageText = '💰 密探潜入粮仓/工坊窃取 +90粮/+35铁/+25钱，并核实敌营真伪 24s！';
            outcomeNote = '✅ 密探近距核实：已辨明真假建筑并顺手窃得敌军粮饷。';
            sound.playCombo();
          } else {
            let disabled = 0;
            for (const rb of this.rivalBuildings) {
              if (Math.hypot(rb.x - sp.x, rb.y - sp.y) <= 270) {
                rb.disabledTimer = Math.max(rb.disabledTimer, 7.5);
                disabled++;
              }
            }
            if (disabled > 0) {
              sabotageText = `⚡ 密探破坏军械！${disabled} 座敌防瘫痪 7.5s，并点亮敌营 24s！`;
              outcomeNote = '✅ 密探核实真伪并成功破坏敌方军械防线。';
            } else {
              outcomeNote = '✅ 密探已成功核实东侧敌营真实布防。';
            }
            sound.playCombo();
          }
        }

        this.recomputeFogOfWar();
        this.buildSpyIntelReport(sp.kind, reliability, sabotageText, outcomeNote);
        if (reliability === 'verified') {
          this.emitAchievements(recordCareerStat({ verifiedIntels: 1 }));
          this.unlockAchievementId('master_scout');
        }
        const fxCol = reliability === 'forged' ? '#ff9b54' : isCav ? '#ffd166' : '#38f2d8';
        this.vfx.addWave(sp.x, sp.y, 185, fxCol, 0.55);
        this.vfx.burst(sp.x, sp.y, fxCol, 20, 140, 4.2);
        this.vfx.addText(
          sp.x,
          sp.y - 34,
          reliability === 'forged'
            ? '🎭 遭遇反间放风 · 情报存疑!'
            : isCav
            ? '🐎 轻骑传回敌情!'
            : '🗡 密探核实敌营布防!',
          fxCol,
          16
        );
        this.showToast(sabotageText, 3.8);
        this.logEvent('spy', `${sabotageText} ${outcomeNote}`);
        this.addRadarPing(
          this.isRts2DMap() ? this.enemyCitadelPos.x : GRID_X + Math.max(12, this.gridCols - 4.5) * CELL_W,
          this.isRts2DMap() ? this.enemyCitadelPos.y : sp.y,
          fxCol,
          reliability === 'forged' ? '疑似反间假情报' : '军情密报：点击看敌营',
          6.5
        );
        if (isCav) sound.playScoutGallop();
        this.spies.splice(i, 1);
      }
    }
  }

  private buildSpyIntelReport(
    sourceKind: SpyKind,
    reliability: SpyIntelReport['reliability'],
    sabotageText: string,
    outcomeNote: string
  ): void {
    let granaries = 0;
    let foundries = 0;
    let barracks = 0;
    let towers = 0;
    let barricades = 0;
    const lanePower = Array.from({ length: this.gridRows }, () => 0);

    for (const rb of this.rivalBuildings) {
      if (rb.defId === 'granary') granaries++;
      else if (rb.defId === 'foundry') foundries++;
      else if (rb.defId === 'barracks') {
        barracks++;
        if (rb.row >= 0 && rb.row < lanePower.length) lanePower[rb.row] += 1.5;
      } else if (rb.defId === 'arrow_tower' || rb.defId === 'trebuchet') {
        towers++;
        if (rb.row >= 0 && rb.row < lanePower.length) lanePower[rb.row] += 2.6 + rb.level * 0.4;
      } else if (rb.defId === 'barricade') {
        barricades++;
        if (rb.row >= 0 && rb.row < lanePower.length) lanePower[rb.row] += 1.8;
      }
    }
    for (const rh of this.rivalHeroes) {
      if (rh.row >= 0 && rh.row < lanePower.length) lanePower[rh.row] += 3.5;
    }

    // If Scout Cavalry was fooled by unexposed Rival Decoys, decoys inflate perceived enemy defenses!
    if (sourceKind === 'scout_cavalry') {
      for (const decoy of this.rivalDecoys) {
        if (decoy.exposed) continue;
        if (decoy.disguiseAs === 'arrow_tower') {
          towers++;
          if (decoy.row >= 0 && decoy.row < lanePower.length) lanePower[decoy.row] += 3.2;
        } else if (decoy.disguiseAs === 'barracks') {
          barracks++;
          if (decoy.row >= 0 && decoy.row < lanePower.length) lanePower[decoy.row] += 2.2;
        } else if (decoy.disguiseAs === 'granary') {
          granaries++;
        }
      }
    }

    let weakestRow = 0;
    let strongestRow = 0;
    for (let r = 1; r < this.gridRows; r++) {
      if (lanePower[r] < lanePower[weakestRow]) weakestRow = r;
      if (lanePower[r] > lanePower[strongestRow]) strongestRow = r;
    }

    // Counter-intelligence Forged Report deliberately swaps weakestRow to strongestRow to lure player!
    if (reliability === 'forged') {
      const realWeak = weakestRow;
      weakestRow = strongestRow;
      strongestRow = realWeak;
    }

    const decoyCount = this.rivalDecoys.filter((d) => d.exposed).length;
    const houndCount = this.guardHounds.filter((h) => h.faction === 'enemy' && h.hp > 0).length;

    this.spyIntel = {
      updatedAtSec: this.elapsedTotal,
      expiresAtSec: this.elapsedTotal + this.spyRevealTimer,
      sourceKind,
      reliability,
      rivalEra: this.rivalState.developmentEra ?? 1,
      rivalTech: this.rivalState.techLevel,
      rivalCitadelHp: Math.round(this.enemyFortressHp),
      rivalCitadelMaxHp: Math.round(this.enemyFortressMaxHp),
      granaries,
      foundries,
      barracks,
      towers,
      barricades,
      decoyCount,
      houndCount,
      heroes: this.rivalHeroes.map((h) => ({ defId: h.defId, name: h.name, row: h.row })),
      weakestRow,
      strongestRow,
      sabotageText,
      outcomeNote,
      scoutedCount: (this.spyIntel?.scoutedCount ?? 0) + 1,
      enemyBaseDiscovered: this.enemyBaseDiscovered,
      enemyCornerZh: this.enemyBaseDiscovered ? this.activeDevMap?.rivalSpawn.labelZh : undefined,
      enemyCornerEn: this.enemyBaseDiscovered ? this.activeDevMap?.rivalSpawn.labelEn : undefined
    };
  }

  private updateFogOfWar(dt: number): void {
    if (!this.isFogActive()) return;
    this.fogUpdateAccum += dt;
    if (this.fogUpdateAccum < 0.12) return;
    this.fogUpdateAccum = 0;
    this.recomputeFogOfWar();
  }

  private recomputeFogOfWar(): void {
    if (!this.isFogActive()) return;
    const is2D = this.isRts2DMap();
    const homeVisMaxCol = this.getHomeVisionMaxCol();
    // Downgrade live visible (2) -> remembered snapshot (1)
    for (let r = 0; r < this.gridRows; r++) {
      const row = this.fogGrid[r];
      if (!row) continue;
      for (let c = 0; c < this.gridCols; c++) {
        if (row[c] === 2) row[c] = 1;
        // Classic linear dual-base mode keeps left home strip always visible
        if (!is2D && c <= homeVisMaxCol) row[c] = 2;
      }
    }

    const revealCircle = (wx: number, wy: number, radiusTiles: number) => {
      const radPx = radiusTiles * CELL_W;
      const minC = Math.max(0, Math.floor((wx - radPx - GRID_X) / CELL_W));
      const maxC = Math.min(this.gridCols - 1, Math.ceil((wx + radPx - GRID_X) / CELL_W));
      const minR = Math.max(0, Math.floor((wy - radPx - GRID_Y) / CELL_H));
      const maxR = Math.min(this.gridRows - 1, Math.ceil((wy + radPx - GRID_Y) / CELL_H));
      for (let r = minR; r <= maxR; r++) {
        const cy = GRID_Y + r * CELL_H + CELL_H / 2;
        for (let c = minC; c <= maxC; c++) {
          const cx = GRID_X + c * CELL_W + CELL_W / 2;
          if (Math.hypot(cx - wx, cy - wy) <= radPx) {
            this.fogGrid[r][c] = 2;
          }
        }
      }
    };

    if (is2D) {
      revealCircle(this.playerCitadelPos.x, this.playerCitadelPos.y, 4.5);
      if (this.playerSovereign && this.playerSovereign.status !== 'captured') {
        revealCircle(this.playerSovereign.x, this.playerSovereign.y, 3.8);
      }
    }
    for (const b of this.buildings) revealCircle(b.x, b.y, 3.4);
    for (const h of this.heroes) revealCircle(h.x, h.y, 3.8);
    for (const a of this.allies) revealCircle(a.x, a.y, a.isFlying || a.kind === 'sky_kite' ? 3.4 : 3.0);
    for (const sp of this.spies) {
      if (sp.faction === 'player') revealCircle(sp.x, sp.y, sp.visionTiles);
    }
    for (const hd of this.guardHounds) {
      if ((hd.side ?? hd.faction) === 'player' && hd.hp > 0) revealCircle(hd.x, hd.y, 3.2);
    }
    for (const op of this.outposts) {
      if (op.owner === 'player') revealCircle(op.x, op.y, 3.6);
    }

    // Active full-base spy intel window or East Wind full-map recon reveals battlefield!
    if (this.worldEventFogTimer > 0) {
      for (let r = 0; r < this.gridRows; r++) {
        const row = this.fogGrid[r];
        if (!row) continue;
        for (let c = 0; c < this.gridCols; c++) {
          row[c] = 2;
        }
      }
    } else if (this.spyRevealTimer > 0) {
      if (is2D) {
        revealCircle(this.enemyCitadelPos.x, this.enemyCitadelPos.y, 5.5);
      } else {
        const revealStartCol = Math.max(0, this.getRivalCampStartCol() - 2);
        for (let r = 0; r < this.gridRows; r++) {
          for (let c = revealStartCol; c < this.gridCols; c++) {
            this.fogGrid[r][c] = 2;
          }
        }
      }
    }

    // True 2D RTS Discovery Trigger: first sight of enemyCitadelPos unveils enemy base!
    if (
      is2D &&
      !this.enemyBaseDiscovered &&
      this.activeDevMap &&
      (this.fogGrid[this.enemyCitadelPos.row]?.[this.enemyCitadelPos.col] ?? 0) >= 1
    ) {
      this.enemyBaseDiscovered = true;
      const cornerZh = this.activeDevMap.rivalSpawn.labelZh;
      const msg = `🚩 已探明敌军大营位于【${cornerZh}】！`;
      sound.playFormationHorn();
      this.showToast(msg, 3.8);
      this.logEvent('spy', msg);
      this.addRadarPing(
        this.enemyCitadelPos.x,
        this.enemyCitadelPos.y,
        '#ffd166',
        `发现敌营 · ${cornerZh}`,
        7.0
      );
      this.vfx.addWave(this.enemyCitadelPos.x, this.enemyCitadelPos.y, 130, '#ffd166', 0.55);
      this.vfx.addText(
        this.enemyCitadelPos.x,
        this.enemyCitadelPos.y - 44,
        `🚩 发现敌营【${cornerZh}】!`,
        '#ffe066',
        16
      );
    }

    // Update remembered scouted ghost snapshots for any visible rival cells
    for (const rb of this.rivalBuildings) {
      if (this.getFogAtCell(rb.row, rb.col) === 2) {
        const idx = this.scoutedRivalBuildings.findIndex((s) => s.row === rb.row && s.col === rb.col);
        const snap: RivalBaseBuildingSnap = {
          defId: rb.defId,
          row: rb.row,
          col: rb.col,
          level: rb.level,
          hp: Math.round(rb.hp),
          maxHp: Math.round(rb.maxHp)
        };
        if (idx >= 0) this.scoutedRivalBuildings[idx] = snap;
        else this.scoutedRivalBuildings.push(snap);
      }
    }
    // Clear ghost if visible cell is now empty
    this.scoutedRivalBuildings = this.scoutedRivalBuildings.filter((s) => {
      if (this.getFogAtCell(s.row, s.col) < 2) return true;
      return this.rivalBuildings.some((rb) => rb.row === s.row && rb.col === s.col);
    });

    for (const rh of this.rivalHeroes) {
      if (this.getFogAtCell(rh.row, rh.col) === 2) {
        const idx = this.scoutedRivalHeroes.findIndex((s) => s.defId === rh.defId);
        const snap: RivalBaseHeroSnap = {
          defId: rh.defId,
          row: rh.row,
          col: rh.col,
          hp: Math.round(rh.hp),
          maxHp: Math.round(rh.maxHp)
        };
        if (idx >= 0) this.scoutedRivalHeroes[idx] = snap;
        else this.scoutedRivalHeroes.push(snap);
      }
    }
    this.scoutedRivalHeroes = this.scoutedRivalHeroes.filter((s) => {
      if (this.getFogAtCell(s.row, s.col) < 2) return true;
      return this.rivalHeroes.some((rh) => rh.defId === s.defId);
    });
  }

  getIncomingLaneWarnings(): number[] {
    const warnWindow = this.difficulty === 'easy' ? 4.4 : 2.6;
    const rows = new Set<number>();
    for (const sp of this.pendingSpawns) {
      const rem = sp.triggerTime - this.waveElapsed;
      if (rem >= 0 && rem <= warnWindow && sp.row >= 0 && sp.row < this.gridRows) {
        rows.add(sp.row);
      }
      if (rem > warnWindow) break;
    }
    return Array.from(rows);
  }

  getRemainingWaveEnemies(): number {
    return this.pendingSpawns.length + this.enemies.length;
  }

  private haptic(ms: number): void {
    platformEnv.vibrateShort(ms);
  }

  setAllHeroesStance(stance: 'guard' | 'assault'): number {
    let changed = 0;
    for (const h of this.heroes) {
      if (h.stance !== stance) {
        h.stance = stance;
        if (this.isRts2DMap()) {
          h.cmdMode = stance === 'guard' ? 'hold' : 'auto';
          h.cmdTargetUid = undefined;
          h.cmdTargetKind = undefined;
        }
        changed++;
        this.vfx.burst(h.x, h.y, stance === 'guard' ? '#6cc4ff' : '#ff6b6b', 6, 65, 2.8);
      }
    }
    if (changed > 0) {
      const msg = stance === 'assault' ? '⚔ 全军突击！向敌营压进！' : '🛡 全军固守！稳筑铁壁防线！';
      this.showToast(msg, 2.0);
      sound.playDrum();
      this.haptic(18);
      this.onActionEvent?.('stance');
    } else if (this.heroes.length === 0) {
      this.showToast('场上暂无名将，请先派遣三国名将！');
    } else {
      this.showToast(stance === 'assault' ? '全军已处于【突击】姿态' : '全军已处于【固守】姿态');
    }
    return changed;
  }

  toggleHeroStanceAtPoint(x: number, y: number): boolean {
    for (const h of this.heroes) {
      if (Math.hypot(h.x - x, h.y - y) <= 42) {
        this.inspect = { kind: 'hero', uid: h.uid };
        this.selection = null;
        return this.toggleHeroStance(h.uid);
      }
    }
    return false;
  }

  setMapTheme(theme: MapTheme): void {
    this.selectedMapTheme = theme;
  }

  isEnemyFortressShielded(): boolean {
    return this.gameMode === 'development' && this.developmentEra < 3;
  }

  getDevelopmentEraInfo(): {
    era: DevelopmentEra;
    title: string;
    goalText: string;
    canAdvance: boolean;
  } {
    if (this.developmentEra === 1) {
      const canAdv = this.reclaimedCount >= this.reclaimTarget && this.techLevel >= 2;
      return {
        era: 1,
        title: '发展阶段 1/3 · 拓荒开垦',
        goalText: `已开垦荒地 ${this.reclaimedCount}/${this.reclaimTarget} · 主营 T${this.techLevel}/T2`,
        canAdvance: canAdv
      };
    }
    if (this.developmentEra === 2) {
      const readyForce = this.heroes.length >= 2 || this.buildings.length >= 5;
      const canAdv = this.techLevel >= 3 && readyForce;
      return {
        era: 2,
        title: '发展阶段 2/3 · 招兵买马',
        goalText: `主营 T${this.techLevel}/T3 · 名将 ${this.heroes.length}/2 或建筑 ${this.buildings.length}/5`,
        canAdvance: canAdv
      };
    }
    return {
      era: 3,
      title: '发展阶段 3/3 · 攻城略地',
      goalText: '敌营铁盾已解除！全线总攻 + 派兵奇袭摧毁敌营！',
      canAdvance: false
    };
  }

  canAdvanceDevelopmentEra(): boolean {
    if (this.gameMode !== 'development' || this.outcome !== 'playing') return false;
    return this.getDevelopmentEraInfo().canAdvance;
  }

  advanceDevelopmentEra(): boolean {
    if (!this.canAdvanceDevelopmentEra()) return false;
    if (this.developmentEra === 1) {
      this.developmentEra = 2;
      this.grain += 95;
      this.iron += 45;
      this.coins += 40;
      const gotArt = this.spawnAdditionalArtisan('👷 阶段2赏赐 +1工匠!');
      this.vfx.triggerFlash('#6df29c', 0.25);
      this.vfx.showBanner(
        '🌾 晋升阶段 2 · 招兵买马！',
        `解锁中线烽火据点与奇袭对抗，赏赐 +95粮/+45铁/+40钱${gotArt ? '/+1工匠' : ''}！`,
        '#6df29c',
        2.5
      );
      this.showToast(`🌾 晋升【阶段 2：招兵买马】！赏赐军资与${gotArt ? '+1工匠' : '+40钱财'}！`, 3.0);
      this.logEvent('dev', `🌾 达成拓荒里程碑！晋升【阶段2 · 招兵买马】(+95粮/+45铁/+40钱${gotArt ? '/+1工匠' : ''})！`);
      sound.playCombo();
      if (this.pvpMode === 'pvp_ai' && this.pvpAi) {
        const aiReact = this.pvpAi.reactToPlayerAction('era_up');
        if (aiReact) this.scheduleAiEmote(aiReact, 1.2);
      }
      this.onModalStateChange?.();
      return true;
    }
    if (this.developmentEra === 2) {
      this.developmentEra = 3;
      this.grain += 140;
      this.iron += 65;
      this.coins += 65;
      const gotArt = this.spawnAdditionalArtisan('👷 阶段3赏赐 +1工匠!');
      this.gainComboEnergy(35);
      this.vfx.triggerFlash('#ffd166', 0.32);
      this.vfx.showBanner(
        '⚔ 晋升阶段 3 · 攻城略地！',
        `敌营铁盾解除！全线总攻 + 奇袭决战，赏赐 +140粮/+65铁/+65钱${gotArt ? '/+1工匠' : ''}！`,
        '#ffd166',
        2.8
      );
      this.showToast('⚔ 晋升【阶段 3：攻城略地】！敌营护盾已破，吹响总攻号角！', 3.2);
      this.logEvent('dev', `⚔ 晋升【阶段3 · 攻城略地】！敌营护盾已破${gotArt ? '并增派+1工匠' : ''}！`);
      sound.playCombo();
      sound.playDrum();
      if (this.pvpMode === 'pvp_ai' && this.pvpAi) {
        const aiReact = this.pvpAi.reactToPlayerAction('era_up');
        if (aiReact) this.scheduleAiEmote(aiReact, 1.2);
      }
      this.onModalStateChange?.();
      return true;
    }
    return false;
  }

  private checkDevelopmentEraAutoAdvance(): void {
    if (this.gameMode === 'development' && this.canAdvanceDevelopmentEra()) {
      this.advanceDevelopmentEra();
    }
  }

  getRemainingWastelandCount(): number {
    let count = 0;
    for (const row of this.tiles) {
      for (const tile of row) {
        if (tile.wasteland && tile.occupantKind === 'none') {
          count++;
        }
      }
    }
    return count;
  }

  reclaimNextWasteland(): boolean {
    let target: TileState | null = null;
    let bestScore = Infinity;
    for (const row of this.tiles) {
      for (const tile of row) {
        if (tile.playable === false || !tile.wasteland || tile.occupantKind !== 'none') continue;
        const score = tile.col * 10 + Math.abs(tile.row - 2);
        if (score < bestScore) {
          bestScore = score;
          target = tile;
        }
      }
    }
    if (!target) {
      this.showToast('附近所有荒地均已开垦完毕！', 1.8);
      return false;
    }
    const ok = this.reclaimWasteland(target.row, target.col);
    if (ok) {
      const pos = this.cellCenter(target.row, target.col);
      const visW = this.getVisibleWorldW();
      if (pos.x < this.cameraX + 70 || pos.x > this.cameraX + visW - 70) {
        this.centerCameraOnWorldX(pos.x);
      }
    }
    return ok;
  }

  reclaimNearestWasteland(): boolean {
    return this.reclaimNextWasteland();
  }

  reclaimWasteland(row: number, col: number): boolean {
    const tile = this.tiles[row]?.[col];
    if (!tile || tile.playable === false || !tile.wasteland) return false;
    tile.wasteland = false;
    tile.fertile = true;
    this.terrainCacheVersion++;
    this.reclaimedCount++;
    this.grain += 45;
    this.iron += 15;
    this.coins += 12;
    const pos = this.cellCenter(row, col);
    this.vfx.addWave(pos.x, pos.y, 70, '#7ef2a6', 0.35);
    this.vfx.addClickRipple(pos.x, pos.y, '#7ef2a6', 58, 0.42);
    this.vfx.burst(pos.x, pos.y, '#ffe066', 14, 105, 3.8);
    this.vfx.addText(pos.x, pos.y - 24, '🌱 开垦沃土 +45粮/+15铁/+12钱', '#9effc8', 14);
    this.showToast(`🌱 成功开垦沃土良田（${this.reclaimedCount}/${this.reclaimTarget}）！粮仓/工坊建于此处产速 +35%！`, 2.5);
    this.logEvent('dev', `🌱 开垦第 ${row + 1} 路沃土良田 (+45粮/+15铁/+12钱)！`);
    sound.playGrain();
    sound.playBuild();
    this.checkDevelopmentEraAutoAdvance();
    return true;
  }

  private seedDevelopmentWastelands(): void {
    if (this.activeDevMap && this.activeDevMap.wastelandPlots.length > 0) {
      for (const plot of this.activeDevMap.wastelandPlots) {
        const t = this.tiles[plot.row]?.[plot.col];
        if (
          t &&
          t.playable !== false &&
          t.occupantKind === 'none' &&
          t.terrain !== 'water' &&
          t.terrain !== 'mountain'
        ) {
          t.wasteland = true;
        }
      }
      this.terrainCacheVersion++;
      return;
    }
    const preferred: Array<[number, number]> = [
      [1, 0],
      [3, 0],
      [0, 1],
      [2, 1],
      [4, 1],
      [1, 2],
      [3, 2],
      [2, 4],
      [1, 5],
      [3, 5]
    ];
    let placed = 0;
    for (const [r, c] of preferred) {
      if (placed >= 8) break;
      const t = this.tiles[r]?.[c];
      if (t && t.playable !== false && t.terrain === 'plain' && t.occupantKind === 'none') {
        t.wasteland = true;
        placed++;
      }
    }
    if (placed > 0) this.terrainCacheVersion++;
  }

  refreshDeployedHeroGear(): void {
    for (const h of this.heroes) {
      this.applyGearStatsToHero(h, false);
    }
    this.recheckHeroMaxHpBonuses();
  }

  private applyGearStatsToHero(h: HeroInstance, healToNewMax: boolean): void {
    const gear = saveStore.getHeroBonuses(h.defId);
    h.gearBonusBlock = gear.blockBonus;
    h.gearCritBonus = gear.critBonus;
    h.gearSpeedPct = gear.speedPct;
    h.gearRagePct = gear.ragePct;
    h.gearReactionPct = gear.reactionPct;
    h.gearLifestealPct = gear.lifestealPct;
    h.gearComboChargePct = gear.comboChargePct;
    h.gearSpecials = Array.from(gear.specials);
    h.gearVisual = gear.visual;
    this.recalcHeroTileAtk(h);
    const baseMax = HERO_DEFS[h.defId].maxHp + gear.hpFlat;
    const tyFull = this.isComboFullActive('taoyuan');
    const tyMinor = this.isComboPassiveActive('taoyuan');
    let mult = 1;
    if ((h.defId === 'liubei' || h.defId === 'guanyu' || h.defId === 'zhangfei') && tyMinor) {
      mult = tyFull ? 1.25 : 1.15;
    }
    const targetMax = Math.round(baseMax * mult);
    const diff = targetMax - h.maxHp;
    h.maxHp = targetMax;
    if (healToNewMax) {
      h.hp = targetMax;
    } else if (diff > 0) {
      h.hp = Math.min(h.maxHp, h.hp + diff);
    } else {
      h.hp = Math.min(h.maxHp, h.hp);
    }
  }

  startCampaign(campOrId: CampaignDef | CampaignId, playIntroSound = true): void {
    const camp: CampaignDef =
      typeof campOrId === 'string'
        ? campOrId === 'trial'
          ? TRIAL_CAMPAIGN
          : (CAMPAIGNS.find((c) => c.id === campOrId) ?? CAMPAIGNS[0])
        : campOrId;
    this.gameMode = 'defense';
    this.resetStageProgressLoopState();
    this.selectedMapTheme = camp.mapTheme;
    this.activeDevMap = null;
    this.developmentEra = 1;
    this.reclaimedCount = 0;
    this.bossesKilled = 0;
    this.lastBattleLoot = null;
    this.chituTrampleTimers.clear();
    this.waterBogTextTimers.clear();

    this.pvpMode = 'campaign';
    this.pvpAi = null;
    this.raidCooldowns = {};
    this.raidIncomeGrain = 0;
    this.raidIncomeIron = 0;
    this.raidsSent = 0;
    this.pvpWaveNumber = 1;
    this.pvpFortressShockAccum = 0;
    this.pvpOutcomeReason = '';
    this.activeEmotePopup = null;
    this.activeEmoteBanner = null;
    this.pendingAiEmote = null;
    this.pvpRaidLane = -1;
    this.isNewRecord = false;
    this.trialElapsedSec = 0;
    this.focusEnemyUid = null;
    this.focusTimer = 0;
    this.heroBattleStats.clear();
    this.resetSiegeState();
    this.resetTacticalAndDualBaseState(COLS);
    this.rivalState = createDefaultRivalState();

    this.campaign = camp;
    saveStore.setLastCampaign(camp.id);
    if (playIntroSound) {
      saveStore.setLastMode('defense');
    }
    const diffCfg = getDifficultyConfig(this.difficulty);
    this.grain = Math.round(camp.startGrain * diffCfg.startResourceMult);
    this.iron = Math.round(camp.startIron * diffCfg.startResourceMult);
    this.coins = diffCfg.startCoins;
    this.masterworkBuffTimer = 0;
    this.techLevel = camp.unlockAllTech ? 3 : 1;
    this.ownMaxHp = camp.unlockAllTech ? 1300 : 1000;
    this.ownHp = this.ownMaxHp;
    this.enemyFortressMaxHp = camp.enemyFortressHp;
    this.enemyFortressHp = camp.enemyFortressHp;
    this.initArtisans(diffCfg.startArtisans);
    const freshFirstBattle = camp.id === 'hulao' && !saveStore.isTutorialDone();
    this.tutorialStep = freshFirstBattle ? 0 : null;
    this.deploymentHoldActive = freshFirstBattle;

    this.comboEnergy = camp.unlockAllTech ? 65 : 20;
    this.outcome = 'playing';
    this.lastStars = 0;
    this.paused = false;
    this.awaitingStratagem = false;
    this.stratagemChoices = [];
    this.pickedStratagems.clear();
    sound.setBossIntensity(false);

    this.currentWaveIdx = 0;
    this.waveElapsed = 0;
    this.waveClearDelay = 0;
    this.pendingSpawns = [];
    this.totalKills = 0;
    this.totalReactions = 0;
    this.totalCombosUsed = 0;

    this.buildings = [];
    this.heroes = [];
    this.allies = [];
    this.enemies = [];
    this.projectilePool.clear();
    this.orbs = [];
    this.vfx.clear();
    this.heroCooldowns = {};
    this.heroRecoveryTimers.clear();
    this.heroHealTextTimers.clear();
    this.coopTextTimers.clear();
    this.arrowShotCounter.clear();
    this.caocaoAttackCounter = 0;
    this.frenzyTimer = 0;
    this.taoyuanInvulnTimer = 0;
    this.selection = null;
    this.inspect = null;
    this.repositionHeroUid = null;
    this.heroMoveCooldowns = {};
    this.activeCommanderSkill = null;
    this.commanderCooldowns = { artillery: 0, reinforce: 0 };
    this.crates = [];
    this.crateSpawnTimer = 22;
    this.crateKillAccum = 0;
    this.reactionStreak = 0;
    this.reactionStreakTimer = 0;
    this.endlessWaveNum = 1;
    this.endlessWaveDef = null;
    this.cameraX = 0;
    this.targetCameraX = 0;
    this.cameraY = 0;
    this.targetCameraY = 0;
    this.cameraZoom = 1;
    this.targetZoom = 1;
    this.selectedHeroUids.clear();
    this.squadGroups = { 1: [], 2: [], 3: [] };
    this.marqueeRect = null;
    this.reactionCounts = { wildfire: 0, electro: 0, steam: 0, vortex: 0 };
    this.battleLog = [];
    this.lastReactionLogSec = -10;
    this.elapsedTotal = 0;

    this.tiles = Array.from({ length: ROWS }, (_, r) =>
      Array.from({ length: COLS }, (_, c) => ({
        row: r,
        col: c,
        terrain: camp.terrainPreset[r]?.[c] ?? 'plain',
        burningTimer: 0,
        burnTickAccum: 0,
        occupantKind: 'none',
        occupantId: null
      }))
    );
    this.terrainCacheVersion++;

    this.rebuildTerrainFlowFields();
    this.initOutposts();
    this.setupWave(0);
    this.logEvent('info', `⚔ ${camp.name} 开战，开始部署阵线！`);
    this.showToast(`${camp.name} — 开始布阵！`);
    if (playIntroSound) {
      sound.setStageBgm({
        mode: camp.isEndless ? 'endless' : 'defense',
        campaignId: camp.id,
        mapTheme: camp.mapTheme
      });
      sound.setDangerOverdrive(false);
      sound.playDrum();
    } else {
      sound.setBgmTheme('title');
      sound.setDangerOverdrive(false);
    }
    this.onModalStateChange?.();
  }

  exitToTitle(): void {
    this.flushPlayTime(true);
    this.resetStageProgressLoopState();
    this.hitStopTimer = 0;
    this.onDisconnectMultiplayer?.();
    this.outcome = 'playing';
    this.pvpOutcomeReason = '';
    this.paused = false;
    this.systemPaused = true;
    this.awaitingStratagem = false;
    this.stratagemChoices = [];
    this.pendingSpawns = [];
    this.enemies = [];
    this.projectilePool.clear();
    this.allies = [];
    this.orbs = [];
    this.crates = [];
    this.vfx.clear();
    this.selection = null;
    this.inspect = null;
    this.repositionHeroUid = null;
    this.activeCommanderSkill = null;
    this.rallyPlacementClass = null;
    this.selectedHeroUids.clear();
    this.selectedAllyUids.clear();
    this.marchWaypoints = [];
    this.attackMoveArmed = false;
    this.flowFieldCache.clear();
    this.rivalBaseUnderAttackTimer = 0;
    this.marqueeRect = null;
    this.toastTimer = 0;
    this.activeEmotePopup = null;
    this.activeEmoteBanner = null;
    this.pendingAiEmote = null;
    this.focusEnemyUid = null;
    this.focusTimer = 0;
    this.siegeTacticVfx = null;
    this.rivalBuildings = [];
    this.rivalHeroes = [];
    this.rivalDecoys = [];
    this.guardHounds = [];
    this.scoutedRivalBuildings = [];
    this.scoutedRivalHeroes = [];
    this.spies = [];
    this.spyIntel = null;
    this.spyRevealTimer = 0;
    this.radarPings = [];
    this.activeStrategyAlert = '';
    this.activeStrategyAlertTimer = 0;
    this.activeDevMap = null;
    this.gridRows = ROWS;
    this.playerCitadelPos = { row: 2, col: 0, x: PLAYER_CITADEL_X, y: STAGE_H / 2 };
    this.enemyCitadelPos = { row: 2, col: this.gridCols - 1, x: this.enemyFortressX, y: STAGE_H / 2 };
    this.enemyBaseDiscovered = true;
    this.aiDiscoveredPlayerBase = false;
    this.aiMusterCountdownSec = 0;
    this.aiReconScoutTimer = 28.0;
    this.aiNextSearchCornerIdx = 0;
    this.enemyScoutSpottedTimer = 0;
    this.playerSovereign = null;
    this.enemySovereign = null;
    this.rivalGrandAi.reset();
    this.playerInterceptKills = 0;
    this.enemyInterceptKills = 0;
    this.activeCounterReconAlert = '';
    this.activeCounterReconAlertTimer = 0;
    this.lastPlayerSovereignAlarmSec = -20;
    this.enemyHoundDeployTimer = 24.0;
    this.enemySovereignRescueActive = false;
    this.enemyCitadelBreachAnnounced = false;
    this.playerCitadelBreachAnnounced = false;
    this.bridges = [];
    this.unitBridgeTargets.clear();
    this.artisanRepairBridges.clear();
    this.wuTributeTimer = 38.0;
    this.wuPopCarry = 0;
    this.mandateSyncTimer = 0;
    this.lastAntiAirSfxSec = -10;
    this.resetV370GrandStrategyState();
    this.factionMandates = this.createInitialFactionMandates(this.selectedMandateOption, 1);
    this.factionDependencies = buildFactionDependencies(this.factionMandates);
    sound.stopHeroVoice();
    sound.setBossIntensity(false);
    sound.setDangerOverdrive(false);
    sound.setBgmTheme('title');
    this.onExitToTitle?.();
    this.onModalStateChange?.();
  }

  restartCurrentMatch(): void {
    if (this.activeEndgameChallengeId) {
      this.startEndgameChallenge(this.activeEndgameChallengeId, true);
      return;
    }
    if (this.gameMode === 'trial') {
      this.startTrialMode(this.selectedMapTheme);
      return;
    }
    if (this.gameMode === 'siege') {
      const rival =
        this.pvpMode === 'pvp_host'
          ? 'p2p_host'
          : this.pvpMode === 'pvp_guest'
          ? 'p2p_guest'
          : 'ai';
      this.startSiegeMode(this.siegeScenarioId, {
        rival,
        role: this.siegeRole,
        difficulty: this.pvpDifficulty,
        rivalName: this.rivalState.commanderName
      });
      return;
    }
    if (this.gameMode === 'development') {
      const rival =
        this.pvpMode === 'pvp_host'
          ? 'p2p_host'
          : this.pvpMode === 'pvp_guest'
          ? 'p2p_guest'
          : 'ai';
      this.startDevelopmentMode(rival, this.pvpDifficulty, {
        rivalName: this.rivalState.commanderName,
        devMapArchetype: this.selectedDevMapArchetype,
        ...(this.selectedDevMapSeed !== null ? { devMapSeed: this.selectedDevMapSeed } : {})
      });
      return;
    }
    if (this.gameMode === 'pvp' || isPvpMode(this.pvpMode)) {
      const mode = this.pvpMode === 'campaign' ? 'pvp_ai' : this.pvpMode;
      this.startPvpMatch(mode, {
        difficulty: this.pvpDifficulty,
        rivalName: this.rivalState.commanderName,
        mapTheme: this.selectedMapTheme
      });
      return;
    }
    this.startCampaign(this.campaign, true);
  }

  startTrialMode(mapTheme?: MapTheme): void {
    const theme = mapTheme ?? this.selectedMapTheme ?? 'frontier_bastion';
    const themeDef = MAP_THEME_DEFS[theme] ?? MAP_THEME_DEFS.frontier_bastion;
    const trialCamp: CampaignDef = {
      ...TRIAL_CAMPAIGN,
      mapTheme: theme,
      terrainPreset: themeDef.terrainPreset
    };
    this.startCampaign(trialCamp, true);
    this.gameMode = 'trial';
    saveStore.setLastMode('trial');
    this.selectedMapTheme = theme;
    sound.setStageBgm({ mode: 'trial', campaignId: 'trial', mapTheme: theme });
    sound.setDangerOverdrive(false);
    this.vfx.showBanner(
      '🔥 神兵无双试炼开启！',
      `${themeDef.name} · 连续斩杀四大 Boss，赢取双倍神兵掉率与丰厚铜钱！`,
      '#ff9c54',
      2.6
    );
    this.logEvent('boss', `🔥 进入【神兵无双试炼 · ${themeDef.shortName}】，四大名将 Boss 即将连番压境！`);
    this.onModalStateChange?.();
  }

  startDevelopmentMode(
    rival: 'ai' | 'p2p_host' | 'p2p_guest',
    aiDifficulty: 'normal' | 'hard' = 'normal',
    opts?: {
      rivalName?: string;
      mapTheme?: MapTheme;
      devMapArchetype?: DevMapArchetypeId;
      devMapSeed?: number;
    }
  ): void {
    const mode: 'pvp_ai' | 'pvp_host' | 'pvp_guest' =
      rival === 'ai' ? 'pvp_ai' : rival === 'p2p_host' ? 'pvp_host' : 'pvp_guest';

    const requestedArch: DevMapArchetypeId =
      opts?.devMapArchetype && isDevMapArchetypeId(opts.devMapArchetype)
        ? opts.devMapArchetype
        : this.selectedDevMapArchetype;
    if (rival !== 'p2p_guest' && opts?.devMapArchetype && isDevMapArchetypeId(opts.devMapArchetype)) {
      this.selectedDevMapArchetype = opts.devMapArchetype;
    }

    const chosenSeed: number =
      opts?.devMapSeed !== undefined && Number.isFinite(opts.devMapSeed)
        ? (Math.floor(opts.devMapSeed) >>> 0)
        : this.selectedDevMapSeed !== null
        ? (Math.floor(this.selectedDevMapSeed) >>> 0)
        : randomDevMapSeed();

    const rawGenMap = generateDevBattleMap(requestedArch, chosenSeed);
    const genMap = rival === 'p2p_guest' ? swapDevMapSpawnsForGuest(rawGenMap) : rawGenMap;
    const theme = genMap.mapTheme;
    this.selectedMapTheme = theme;

    this.startPvpMatch(mode, {
      difficulty: aiDifficulty,
      rivalName: opts?.rivalName,
      mapTheme: theme,
      isDevelopment: true
    });

    this.activeDevMap = genMap;
    this.gameMode = 'development';
    saveStore.setLastMode('development');
    this.developmentEra = 1;
    this.reclaimedCount = 0;
    this.resetTacticalAndDualBaseState(genMap.gridCols, genMap.gridRows);

    const pAnchor = this.cellCenter(genMap.playerSpawn.row, genMap.playerSpawn.col);
    const eAnchor = this.cellCenter(genMap.rivalSpawn.row, genMap.rivalSpawn.col);
    this.playerCitadelPos = {
      row: genMap.playerSpawn.row,
      col: genMap.playerSpawn.col,
      x: pAnchor.x,
      y: pAnchor.y
    };
    this.enemyCitadelPos = {
      row: genMap.rivalSpawn.row,
      col: genMap.rivalSpawn.col,
      x: eAnchor.x,
      y: eAnchor.y
    };
    this.enemyBaseDiscovered = false;
    this.aiDiscoveredPlayerBase = false;
    this.aiMusterCountdownSec = 0;
    this.aiReconScoutTimer = 28.0;
    this.aiNextSearchCornerIdx = 0;
    this.enemyScoutSpottedTimer = 0;
    this.playerSovereign = null;
    this.enemySovereign = null;
    this.rivalGrandAi.reset();
    this.playerInterceptKills = 0;
    this.enemyInterceptKills = 0;
    this.activeCounterReconAlert = '';
    this.activeCounterReconAlertTimer = 0;
    this.lastPlayerSovereignAlarmSec = -20;
    this.enemyHoundDeployTimer = 24.0;
    this.enemySovereignRescueActive = false;
    this.enemyCitadelBreachAnnounced = false;
    this.playerCitadelBreachAnnounced = false;

    const roadKeys = new Set<string>();
    for (const seg of genMap.roads) {
      for (const pt of seg.points) {
        roadKeys.add(`${pt.row},${pt.col}`);
      }
    }
    const bridgeKeys = new Set<string>();
    for (const br of genMap.bridges) {
      bridgeKeys.add(`${br.row},${br.col}`);
    }

    this.tiles = Array.from({ length: genMap.gridRows }, (_, r) =>
      Array.from({ length: genMap.gridCols }, (_, c) => ({
        row: r,
        col: c,
        terrain: genMap.terrains[r]?.[c] ?? 'plain',
        burningTimer: 0,
        burnTickAccum: 0,
        occupantKind: 'none',
        occupantId: null,
        playable: genMap.playableMask[r]?.[c] ?? true,
        voidKind: genMap.voidKinds[r]?.[c] ?? null,
        hasRoad: roadKeys.has(`${r},${c}`),
        hasBridge: bridgeKeys.has(`${r},${c}`)
      }))
    );
    this.terrainCacheVersion++;

    // v3.6.0 Initialize destructible & engineer-repairable strategic bridges from devMap.bridges
    this.bridges = genMap.bridges.map((bp) => {
      const pos = this.cellCenter(bp.row, bp.col);
      const maxHp = bp.maxHp > 0 ? bp.maxHp : BRIDGE_DEFAULT_HP;
      return {
        ...bp,
        maxHp,
        x: pos.x,
        y: pos.y,
        hp: maxHp,
        state: 'intact',
        repairProgress: 0,
        repairingArtisanUid: null,
        repairingSide: null,
        hitFlash: 0,
        collapseFxTimer: 0
      };
    });
    this.unitBridgeTargets.clear();
    this.artisanRepairBridges.clear();

    // v3.6.0 / v3.7.0 Assign 3 DISTINCT Asymmetric Imperial Mandates (天命任务), Dependencies & Opening Charter!
    this.resetV370GrandStrategyState();
    this.factionMandates = this.createInitialFactionMandates(this.selectedMandateOption, genMap.seed);
    this.factionDependencies = buildFactionDependencies(this.factionMandates);
    this.openingCharterPending = true;
    this.devPhaseIndex = 1;
    this.devVictoryUnlockedAnnounced = false;
    this.wuTributeTimer = 38.0;
    this.wuPopCarry = 0;
    this.mandateSyncTimer = 0;

    this.rebuildTerrainFlowFields();
    this.initOutposts();

    // Place initial troop rally banners organically near playerCitadelPos toward continent interior
    const midR = Math.floor(genMap.gridRows / 2);
    const midC = Math.floor(genMap.gridCols / 2);
    const dirR = Math.sign(midR - genMap.playerSpawn.row) || 1;
    const dirC = Math.sign(midC - genMap.playerSpawn.col) || 1;
    const rallyOffsets: Record<TroopClassId, [number, number]> = {
      ranged: [dirR * 1, dirC * 2],
      cavalry: [dirR * 2, dirC * 2],
      infantry: [dirR * 2, dirC * 3]
    };
    for (const cls of ['cavalry', 'infantry', 'ranged'] as TroopClassId[]) {
      const st = this.troopStates[cls];
      const [dr, dc] = rallyOffsets[cls];
      const safe = this.findNearestPassableCell(
        genMap.playerSpawn.row + dr,
        genMap.playerSpawn.col + dc,
        0,
        genMap.gridCols - 1
      );
      st.rallyRow = safe.row;
      st.rallyCol = safe.col;
    }

    // Spawn wild neutral exploration supply caches across unexplored corners & valleys
    this.crates = [];
    for (const nc of genMap.neutralCrates) {
      const cp = this.cellCenter(nc.row, nc.col);
      this.crates.push({
        uid: this.nextUid++,
        x: cp.x,
        y: cp.y,
        targetY: cp.y,
        age: 0,
        maxAge: 600,
        kind: nc.kind,
        collected: false
      });
    }

    const devDiff = getDifficultyConfig(this.difficulty);
    this.grain = Math.round(135 * devDiff.startResourceMult);
    this.iron = Math.round(28 * devDiff.startResourceMult);
    this.coins = devDiff.startCoins;
    this.techLevel = 1;
    this.comboEnergy = 10;
    this.tutorialStep = null;
    this.initArtisans(devDiff.startArtisans);
    this.campaign = {
      ...this.campaign,
      id: `dev_${mode}_${genMap.archetype}`,
      name:
        mode === 'pvp_ai'
          ? `发展争霸 · ${genMap.nameZh}`
          : `联机发展 · ${genMap.nameZh}`,
      subtitle: `${genMap.subtitleZh}（落位【${genMap.playerSpawn.labelZh}】· 战图 #${genMap.seedCode}）`,
      mapTheme: theme,
      availableHeroes: ALL_HERO_IDS,
      terrainPreset: genMap.terrains,
      enemyStrategy: 'dual_base_rival',
      strategyName: '🏰 2D 大陆诸侯争霸',
      strategyDesc: '敌营藏于未知迷雾方位！自由框选统领名将与士兵探索地图、抢占要隘并摧毁敌军大营！',
      counterTip: '对策：框选或全选兵将，右键进军强攻探索迷雾；占领中场据点即可就近扩建兵营箭塔！'
    };

    // Place guaranteed playable wasteland plots near playerSpawn & keep opening 0..28s strictly peaceful!
    this.seedDevelopmentWastelands();
    this.initSovereigns();
    this.pendingSpawns = [];
    this.pvpAmbientTimer = 24.0;

    if (mode === 'pvp_ai') {
      this.pvpAi = new PvpAiCommander({
        difficulty: aiDifficulty,
        commanderName: opts?.rivalName ?? (aiDifficulty === 'hard' ? '霸主曹操 · 诸侯AI' : '魏武都督 · 诸侯AI'),
        rows: genMap.gridRows,
        citadelMaxHp: PVP_ARENA_CONFIG.citadelMaxHp,
        enemyFortressMaxHp: PVP_ARENA_CONFIG.enemyFortressMaxHp,
        modeVariant: 'development',
        mapTheme: theme,
        devMapArchetype: genMap.archetype,
        devMapSeed: genMap.seed
      });
      this.pvpAi.setPlayerBaseDiscovered(false);
      this.rivalState = this.pvpAi.getState();
      this.seedRivalStarterBase(aiDifficulty);
    } else {
      this.rivalState = {
        ...createDefaultRivalState(
          opts?.rivalName ?? (mode === 'pvp_host' ? '在线领主 (客)' : '房主领主 (主)'),
          'development',
          theme
        ),
        devMapArchetype: genMap.archetype,
        devMapSeed: genMap.seed
      };
    }

    // Center camera directly on player's randomly rolled starting citadel & unveil local fog only!
    this.jumpToHomeBase(true);
    this.recomputeFogOfWar();
    sound.setStageBgm({
      mode: 'development',
      mapTheme: theme,
      devArchetype: genMap.archetype
    });
    sound.setDangerOverdrive(false);

    this.vfx.showBanner(
      `🗺 ${genMap.nameZh} · #${genMap.seedCode}`,
      `我军落位【${genMap.playerSpawn.labelZh}】· 敌军大营藏于未知迷雾！框选兵将探索大陆决胜！`,
      '#6df29c',
      3.6
    );
    this.showToast(
      `🏰 已展开2D古战大陆【${genMap.nameZh} #${genMap.seedCode}】！我营位于【${genMap.playerSpawn.labelZh}】，敌营方位未知，速派斥候或大军探雾！`,
      4.0
    );
    this.logEvent(
      'dev',
      `🗺 2D诸侯争霸【${genMap.nameZh} #${genMap.seedCode} · ${genMap.gridRows}×${genMap.gridCols}】开局，我营落位【${genMap.playerSpawn.labelZh}】！`
    );
    this.onModalStateChange?.();
    if (isOnlinePvpMode(mode)) {
      if (mode === 'pvp_host') {
        this.onSendPvpCommand?.({
          type: 'ready',
          playerName: this.localCommanderName || this.getPlayerLordName(),
          lordName: this.getPlayerLordName(),
          modeVariant: 'development',
          mapTheme: genMap.mapTheme,
          devMapArchetype: genMap.archetype,
          devMapSeed: genMap.seed,
          sentAt: Date.now()
        });
      }
      this.onSyncPvpState?.(this.getLocalPeerState());
    }
  }

  private resetSiegeState(): void {
    this.siegeTimeRemaining = 0;
    this.siegeDurationTotal = 180;
    this.siegeTacticCooldown = 0;
    this.siegeTacticMaxCooldown = 35;
    this.siegeTacticVfx = null;
    this.siegeFortifyLevel = 0;
    this.siegeSuspicion = 0;
    this.siegeReliefTriggered = false;
    this.siegeDikeBuffTimer = 0;
    this.siegeGuqinSlowTimer = 0;
    this.siegeAssaultBuffTimer = 0;
    this.siegeWaveIdx = 0;
    this.siegeNextWaveTimer = 0;
  }

  startSiegeMode(
    scenarioId: SiegeScenarioId,
    opts: {
      rival: 'ai' | 'p2p_host' | 'p2p_guest';
      role: SiegeRole;
      difficulty?: 'normal' | 'hard';
      rivalName?: string;
    }
  ): void {
    const sc = getSiegeScenario(scenarioId);
    const role: SiegeRole = opts.role === 'attacker' ? 'attacker' : 'defender';
    const mode: 'pvp_ai' | 'pvp_host' | 'pvp_guest' =
      opts.rival === 'ai' ? 'pvp_ai' : opts.rival === 'p2p_host' ? 'pvp_host' : 'pvp_guest';
    const aiDiff = opts.difficulty ?? 'normal';

    this.startPvpMatch(mode, {
      difficulty: aiDiff,
      rivalName: opts.rivalName,
      mapTheme: sc.mapTheme
    });

    this.gameMode = 'siege';
    saveStore.setLastMode('siege');
    this.selectedMapTheme = sc.mapTheme;
    this.siegeScenarioId = sc.id;
    this.siegeRole = role;
    this.siegeDurationTotal = sc.surviveDurationSec;
    this.siegeTimeRemaining = sc.surviveDurationSec;
    this.siegeFortifyLevel = 0;
    this.siegeSuspicion = 0;
    this.siegeReliefTriggered = false;
    this.siegeDikeBuffTimer = 0;
    this.siegeGuqinSlowTimer = 0;
    this.siegeAssaultBuffTimer = 0;
    this.siegeTacticVfx = null;
    this.siegeTacticMaxCooldown =
      role === 'defender' ? sc.tactic.cooldownSec : sc.attackerTactic.cooldownSec;
    this.siegeTacticCooldown = 5;

    // Apply exact 5x15 historical terrain preset
    this.tiles = Array.from({ length: ROWS }, (_, r) =>
      Array.from({ length: COLS }, (_, c) => ({
        row: r,
        col: c,
        terrain: sc.terrainPreset[r]?.[c] ?? 'plain',
        burningTimer: 0,
        burnTickAccum: 0,
        occupantKind: 'none',
        occupantId: null
      }))
    );
    this.terrainCacheVersion++;
    this.initOutposts();

    const diffCfg = getDifficultyConfig(this.difficulty);
    if (role === 'defender') {
      this.ownMaxHp = sc.citadelHp;
      this.ownHp = sc.citadelHp;
      this.enemyFortressMaxHp = sc.enemyFortressHp;
      this.enemyFortressHp = sc.enemyFortressHp;
      this.grain = Math.round(sc.startGrain * diffCfg.startResourceMult);
      this.iron = Math.round(sc.startIron * diffCfg.startResourceMult);
      this.techLevel = 1;
      this.comboEnergy = 30;
    } else {
      // Attacker launches from left siege camp to breach the reinforced historical city on the right!
      this.ownMaxHp = Math.round(sc.enemyFortressHp * 0.72);
      this.ownHp = this.ownMaxHp;
      this.enemyFortressMaxHp = Math.round(sc.citadelHp * 1.35);
      this.enemyFortressHp = this.enemyFortressMaxHp;
      this.grain = Math.round((sc.startGrain + 140) * diffCfg.startResourceMult);
      this.iron = Math.round((sc.startIron + 60) * diffCfg.startResourceMult);
      this.techLevel = 2;
      this.comboEnergy = 45;
    }

    this.campaign = {
      ...this.campaign,
      id: `siege_${sc.id}`,
      name: `${sc.shortName} · ${role === 'defender' ? '守城' : '攻城'}`,
      subtitle: `${sc.yearLabel} · ${sc.quote}`,
      mapTheme: sc.mapTheme,
      terrainPreset: sc.terrainPreset,
      waves: sc.waves,
      availableHeroes: ALL_HERO_IDS
    };

    // Historical siege wave cadence (replaces generic PvP opening wave)
    this.pendingSpawns = [];
    this.siegeWaveIdx = 0;
    this.queueSiegeScenarioWave(0);
    this.siegeNextWaveTimer = 30;
    this.pvpAmbientTimer = 26;

    const aiRole: SiegeRole = role === 'defender' ? 'attacker' : 'defender';
    const defaultRivalName =
      aiRole === 'attacker' ? `${sc.attackerCommander} · 攻城` : `${sc.defenderCommander} · 守城`;
    const hostRole: SiegeRole =
      mode === 'pvp_host' ? role : role === 'defender' ? 'attacker' : 'defender';

    if (mode === 'pvp_ai') {
      this.pvpAi = new PvpAiCommander({
        difficulty: aiDiff,
        commanderName: opts.rivalName ?? defaultRivalName,
        rows: ROWS,
        citadelMaxHp: role === 'attacker' ? this.enemyFortressMaxHp : sc.enemyFortressHp,
        enemyFortressMaxHp: this.ownMaxHp,
        modeVariant: 'siege',
        mapTheme: sc.mapTheme,
        siegeScenarioId: sc.id,
        siegeAiRole: aiRole
      });
      this.rivalState = this.pvpAi.getState();
    } else {
      this.rivalState = createDefaultRivalState(
        opts.rivalName ?? defaultRivalName,
        'siege',
        sc.mapTheme,
        { siegeScenarioId: sc.id, siegeHostRole: hostRole }
      );
    }

    sound.setStageBgm({
      mode: 'siege',
      siegeId: sc.id,
      siegeRole: role,
      mapTheme: sc.mapTheme
    });
    sound.setDangerOverdrive(false);
    sound.playDrum();
    const roleBanner =
      role === 'defender'
        ? `坚守【${sc.cityBadge}】${sc.surviveDurationSec}秒 · 秘计【${sc.tactic.name}】[V]`
        : `限时 ${sc.surviveDurationSec}秒 攻破【${sc.cityBadge}】城防 · 选路派奇袭强攻！`;
    this.vfx.showBanner(`🏯 ${sc.name}`, roleBanner, '#ffd166', 3.0);
    this.showToast(`🏯 ${sc.yearLabel} · ${sc.quote}`, 3.2);
    this.logEvent(
      'info',
      `🏯 【${sc.name}】开战（${role === 'defender' ? '守城方' : '攻城方'}）· ${sc.specialRuleBadge}`
    );
    this.onModalStateChange?.();
    if (isOnlinePvpMode(mode)) {
      this.onSyncPvpState?.(this.getLocalPeerState());
    }
  }

  private queueSiegeScenarioWave(waveIdx: number): void {
    const sc = getSiegeScenario(this.siegeScenarioId);
    const wave = sc.waves[waveIdx];
    if (!wave) return;
    const baseShift = waveIdx === 0 ? 3.5 : 1.5;
    for (const sp of wave.spawns) {
      // Attacker faces lighter garrison counter-sorties so assaulting the city feels brisk & fun
      const count =
        this.siegeRole === 'attacker'
          ? Math.max(1, Math.ceil(sp.count * 0.65))
          : sp.count;
      for (let i = 0; i < count; i++) {
        this.pendingSpawns.push({
          triggerTime: this.waveElapsed + baseShift + sp.delay * 0.55 + i * sp.spacing,
          row: sp.row,
          kind: sp.kind
        });
      }
    }
    this.pendingSpawns.sort((a, b) => a.triggerTime - b.triggerTime);
    if (wave.bossAnnouncement && waveIdx > 0) {
      this.vfx.showBanner(wave.name, wave.bossAnnouncement, '#ff6b6b', 2.2);
      this.logEvent('boss', `🚩 ${wave.bossAnnouncement}`);
      sound.playDrum();
    }
  }

  getSiegeWallArmorMult(): number {
    if (this.gameMode !== 'siege' || this.siegeRole !== 'defender') return 1;
    const fortifyMults = [1.0, 0.88, 0.78, 0.68];
    const base = fortifyMults[Math.max(0, Math.min(3, this.siegeFortifyLevel))] ?? 1.0;
    return this.siegeDikeBuffTimer > 0 ? base * 0.4 : base;
  }

  getSiegeHudInfo(): SiegeHudInfo {
    const sc = getSiegeScenario(this.siegeScenarioId);
    const isDef = this.siegeRole === 'defender';
    const fortifyGrainTable = [80, 120, 160];
    const fortifyIronTable = [30, 50, 75];
    const nextLvl = this.siegeFortifyLevel;
    const fortifyGrain = nextLvl < 3 ? fortifyGrainTable[nextLvl] : 0;
    const fortifyIron = nextLvl < 3 ? fortifyIronTable[nextLvl] : 0;
    const hasIdleArtisan = this.artisans.some((a) => a.state === 'idle' || a.state === 'returning');
    const canFortify =
      this.gameMode === 'siege' &&
      this.outcome === 'playing' &&
      isDef &&
      nextLvl < 3 &&
      this.grain >= fortifyGrain &&
      this.iron >= fortifyIron &&
      hasIdleArtisan;

    return {
      active: this.gameMode === 'siege',
      scenario: sc,
      role: this.siegeRole,
      timeRemaining: this.siegeTimeRemaining,
      durationTotal: this.siegeDurationTotal,
      tacticName: isDef ? sc.tactic.name : sc.attackerTactic.name,
      tacticIcon: isDef ? sc.tactic.icon : sc.attackerTactic.icon,
      tacticCooldown: this.siegeTacticCooldown,
      tacticReady:
        this.gameMode === 'siege' && this.outcome === 'playing' && this.siegeTacticCooldown <= 0.05,
      fortifyLevel: this.siegeFortifyLevel,
      canFortify,
      fortifyGrain,
      fortifyIron,
      suspicion: Math.round(this.siegeSuspicion),
      hasSuspicionWin: Boolean(sc.hasSuspicionWin && isDef),
      reliefTriggered: this.siegeReliefTriggered
    };
  }

  castSiegeTactic(): boolean {
    if (this.gameMode !== 'siege' || this.outcome !== 'playing') return false;
    if (this.siegeTacticCooldown > 0.05) {
      this.showToast(`⏳ 秘计蓄力中，还需 ${Math.ceil(this.siegeTacticCooldown)} 秒！`, 1.8);
      return false;
    }

    const sc = getSiegeScenario(this.siegeScenarioId);
    this.siegeTacticCooldown = this.siegeTacticMaxCooldown;

    if (this.siegeRole === 'attacker') {
      this.siegeAssaultBuffTimer = 6.0;
      this.siegeTacticVfx = { kind: 'siege_assault_order', timer: 2.2, duration: 2.2 };
      for (const r of [1, 2, 3]) {
        this.spawnAllyUnit('cavalry', r, PLAYER_CITADEL_X + 34, 3);
      }
      this.damageEnemyFortress(120);
      this.vfx.triggerShake(5.5, 0.28);
      this.vfx.triggerFlash('#ff8844', 0.22);
      this.vfx.showBanner(
        `🔥 ${sc.attackerTactic.name}！`,
        '全军移速/攻速 +35%（6秒）· 铁骑三路冲锋 · 震损敌城 -120 耐久！',
        '#ff9c54',
        2.4
      );
      this.showToast(`🔥 吹响【${sc.attackerTactic.name}】！全军疾攻破城！`, 2.6);
      this.logEvent('pvp', `🔥 释放攻城秘计【${sc.attackerTactic.name}】！`);
      sound.sfxHorn();
      sound.playDrum();
      if (this.pvpMode === 'pvp_ai' && this.pvpAi) {
        const react = this.pvpAi.reactToPlayerAction('raid_received');
        if (react) this.scheduleAiEmote(react, 1.1);
      }
      return true;
    }

    // Defender historical signature tactics
    switch (sc.tactic.kind) {
      case 'xiaoyao_charge': {
        this.siegeTacticVfx = { kind: 'xiaoyao_charge', timer: 2.0, duration: 2.0 };
        for (const r of [0, 1, 2, 2, 3, 4]) {
          this.spawnAllyUnit('cavalry', r, PLAYER_CITADEL_X + 34, 4);
        }
        for (const e of this.enemies) {
          if (e.hp > 0) {
            e.stunTimer = Math.max(e.stunTimer, 2.2);
            if (e.x <= PLAYER_CITADEL_X + 820) {
              this.damageEnemy(e, 95, true, '逍遥奇袭!', '#ffd166');
            }
          }
        }
        this.siegeTimeRemaining = Math.max(1, this.siegeTimeRemaining - 10);
        this.vfx.triggerShake(6, 0.28);
        this.vfx.triggerFlash('#ffd166', 0.24);
        this.vfx.showBanner(
          '⚡ 八百破十万！',
          '张辽募死士 6 骑突阵眩晕敌军，重挫敌胆 · 守城倒计时 -10 秒！',
          '#ffd166',
          2.5
        );
        this.showToast('⚡ 【八百破十万】出击！6 支精骑冲阵并缩减守城倒计时 -10s！', 2.8);
        this.logEvent('combo', '⚡ 释放史实秘计【八百破十万】：6精骑突阵 + 守城倒计时 -10s！');
        sound.sfxHorn();
        sound.playCombo();
        break;
      }
      case 'chencang_boulders': {
        this.siegeTacticVfx = { kind: 'chencang_boulders', timer: 2.2, duration: 2.2 };
        const zoneMaxX = GRID_X + 5.5 * CELL_W;
        for (const e of this.enemies) {
          if (e.hp > 0 && e.x <= zoneMaxX) {
            const dmg = e.kind === 'ram' ? 555 : 185;
            this.damageEnemy(
              e,
              dmg,
              true,
              e.kind === 'ram' ? '火焚冲车!' : '礌石重击!',
              '#ff8844',
              undefined,
              'fire'
            );
            this.applyStatus(e, 'fire', 4.5);
          }
        }
        const repair = Math.round(this.ownMaxHp * 0.18);
        this.ownHp = Math.min(this.ownMaxHp, this.ownHp + repair);
        this.vfx.triggerShake(6.5, 0.3);
        this.vfx.triggerFlash('#ff7b29', 0.25);
        this.vfx.showBanner(
          '🔥 火箭滚石！',
          `城头火箭礌石齐下（冲车 300% 重创），兼抢修陈仓城墙 +${repair} 耐久！`,
          '#ff9c54',
          2.5
        );
        this.showToast(`🔥 【火箭滚石】焚毁攻城器械并抢修城防 +${repair} 耐久！`, 2.8);
        this.logEvent('combo', `🔥 释放史实秘计【火箭滚石】：前5格火石齐发 + 城墙修复 +${repair}！`);
        sound.playExplosion();
        sound.sfxWallFortify();
        break;
      }
      case 'fancheng_dike': {
        this.siegeTacticVfx = { kind: 'fancheng_dike', timer: 2.2, duration: 2.2 };
        this.siegeDikeBuffTimer = 5.0;
        for (const h of this.heroes) {
          if (h.hp > 0) h.hp = Math.min(h.maxHp, h.hp + Math.round(h.maxHp * 0.3));
        }
        for (const b of this.buildings) {
          if (b.hp > 0) b.hp = Math.min(b.maxHp, b.hp + Math.round(b.maxHp * 0.3));
        }
        for (const e of this.enemies) {
          if (e.hp > 0) {
            e.x = Math.min(this.enemyFortressX - 18, e.x + 165);
            this.applyStatus(e, 'water', 4.5);
            this.damageEnemy(e, 85, true, '退潮震退!', '#6bd6ff', undefined, 'water');
          }
        }
        this.vfx.triggerShake(5, 0.24);
        this.vfx.triggerFlash('#6bd6ff', 0.22);
        this.vfx.showBanner(
          '🛡 沉马固堤！',
          '5秒城防减伤 60% · 全将/城防回血 30% · 汉水退潮击退敌军！',
          '#7ef2a6',
          2.5
        );
        this.showToast('🛡 【沉马固堤】生效！5秒城防坚不可摧并回血 30%！', 2.8);
        this.logEvent('combo', '🛡 释放史实秘计【沉马固堤】：5s城防-60%伤 + 全军回血30% + 击退敌军！');
        sound.playCombo();
        sound.sfxHeal();
        break;
      }
      case 'xicheng_guqin': {
        this.siegeTacticVfx = { kind: 'xicheng_guqin', timer: 2.6, duration: 2.6 };
        this.siegeGuqinSlowTimer = 5.5;
        this.siegeSuspicion = Math.min(100, this.siegeSuspicion + 22);
        for (const e of this.enemies) {
          if (e.hp > 0) {
            e.x = Math.min(this.enemyFortressX - 18, e.x + 2 * CELL_W);
            e.stunTimer = Math.max(e.stunTimer, 1.0);
          }
        }
        for (const h of this.heroes) {
          if (h.hp > 0) h.rage = Math.min(100, h.rage + 35);
        }
        this.vfx.triggerFlash('#ffe08a', 0.2);
        this.vfx.showBanner(
          '🎵 城楼抚琴 · 空城疑阵！',
          `敌军闻琴心疑倒退 2 格减速 55% · 司马懿疑虑度 ${Math.round(this.siegeSuspicion)}/100 · 全将 +35 怒！`,
          '#ffe08a',
          2.6
        );
        this.showToast(`🎵 【城楼抚琴】琴音退敌！司马懿疑虑度升至 ${Math.round(this.siegeSuspicion)}%！`, 2.8);
        this.logEvent('combo', `🎵 释放史实秘计【城楼抚琴】：敌军倒退2格减速55%，疑虑度 ${Math.round(this.siegeSuspicion)}%！`);
        sound.sfxGuqin();
        if (this.siegeSuspicion >= 100) {
          this.winGame('琴音慑敌！司马懿疑有重兵伏击，鸣金退兵，西城大捷！');
        }
        break;
      }
    }

    if (this.pvpMode === 'pvp_ai' && this.pvpAi && this.outcome === 'playing') {
      const react = this.pvpAi.reactToPlayerAction('raid_received');
      if (react) this.scheduleAiEmote(react, 1.1);
    }
    return true;
  }

  fortifySiegeWall(): boolean {
    if (this.gameMode !== 'siege' || this.siegeRole !== 'defender' || this.outcome !== 'playing') {
      return false;
    }
    if (this.siegeFortifyLevel >= 3) {
      this.showToast('城防加固已达最高等级（Lv.3 铜墙铁壁）！', 2.0);
      return false;
    }
    const info = this.getSiegeHudInfo();
    if (this.grain < info.fortifyGrain || this.iron < info.fortifyIron) {
      this.showToast(`固城需 ${info.fortifyGrain} 粮草 / ${info.fortifyIron} 铁矿！`, 2.2);
      return false;
    }
    const art = this.artisans.find((a) => a.state === 'idle' || a.state === 'returning');
    if (!art) {
      this.showToast('👷 当前无空闲工匠赴城墙加固！', 2.2);
      return false;
    }

    this.grain -= info.fortifyGrain;
    this.iron -= info.fortifyIron;
    this.siegeFortifyLevel = Math.min(3, this.siegeFortifyLevel + 1);
    const healAmt = Math.round(this.ownMaxHp * 0.18);
    this.ownHp = Math.min(this.ownMaxHp, this.ownHp + healAmt);
    // Visually march the idle artisan near the citadel wall to reinforce
    art.x = PLAYER_CITADEL_X - 10;
    art.y = STAGE_H / 2 + (Math.random() - 0.5) * 90;
    art.state = 'returning';

    const armorPcts = [0, 12, 22, 32];
    const pct = armorPcts[this.siegeFortifyLevel] ?? 32;
    this.vfx.addWave(PLAYER_CITADEL_X + 8, STAGE_H / 2, 115, '#ffd166', 0.45);
    this.vfx.burst(PLAYER_CITADEL_X + 8, STAGE_H / 2, '#ffe08a', 18, 120, 4);
    this.vfx.addText(
      PLAYER_CITADEL_X + 46,
      STAGE_H / 2 - 42,
      `🔨 固城 Lv.${this.siegeFortifyLevel} (+${healAmt}血 / 减伤${pct}%)`,
      '#ffe08a',
      15
    );
    this.showToast(`🔨 工匠加固城墙至 Lv.${this.siegeFortifyLevel}！修复 +${healAmt} 耐久，永久减伤 +${pct}%！`, 2.8);
    this.logEvent('info', `🔨 固城成功（Lv.${this.siegeFortifyLevel}）：城防回血 +${healAmt}，永久护甲减伤 ${pct}%！`);
    sound.sfxWallFortify();
    return true;
  }

  startPvpMatch(
    mode: 'pvp_ai' | 'pvp_host' | 'pvp_guest',
    opts?: {
      difficulty?: 'normal' | 'hard';
      rivalName?: string;
      mapTheme?: MapTheme;
      isDevelopment?: boolean;
    }
  ): void {
    const theme = opts?.mapTheme ?? this.selectedMapTheme ?? 'frontier_bastion';
    this.selectedMapTheme = theme;
    const themeDef = MAP_THEME_DEFS[theme] ?? MAP_THEME_DEFS.frontier_bastion;
    const arenaBase = CAMPAIGNS.find((c) => c.id === 'sandbox') ?? CAMPAIGNS[CAMPAIGNS.length - 1];
    this.gameMode = opts?.isDevelopment ? 'development' : 'pvp';
    this.resetStageProgressLoopState();
    if (!opts?.isDevelopment) {
      this.activeDevMap = null;
    }
    saveStore.setLastMode(this.gameMode);
    this.developmentEra = 1;
    this.reclaimedCount = 0;
    this.bossesKilled = 0;
    this.lastBattleLoot = null;
    this.chituTrampleTimers.clear();
    this.waterBogTextTimers.clear();

    this.campaign = {
      ...arenaBase,
      id: mode,
      name:
        mode === 'pvp_ai'
          ? `1v1 对决 · ${themeDef.shortName}`
          : `1v1 联机 · ${themeDef.shortName}`,
      subtitle: '派兵奇袭压制对手并叠加经济，摧毁敌营或击溃对手主城即胜！',
      mapTheme: theme,
      terrainPreset: themeDef.terrainPreset,
      unlockAllTech: false,
      startGrain: PVP_ARENA_CONFIG.startGrain,
      startIron: PVP_ARENA_CONFIG.startIron,
      enemyFortressHp: PVP_ARENA_CONFIG.enemyFortressMaxHp
    };

    this.pvpMode = mode;
    this.pvpDifficulty = opts?.difficulty ?? 'normal';
    const pvpDiff = getDifficultyConfig(this.difficulty);
    this.grain = Math.round(PVP_ARENA_CONFIG.startGrain * (mode === 'pvp_ai' ? pvpDiff.startResourceMult : 1));
    this.iron = Math.round(PVP_ARENA_CONFIG.startIron * (mode === 'pvp_ai' ? pvpDiff.startResourceMult : 1));
    this.coins = pvpDiff.startCoins;
    this.masterworkBuffTimer = 0;
    this.tutorialStep = null;
    this.techLevel = 1;
    this.ownMaxHp = PVP_ARENA_CONFIG.citadelMaxHp;
    this.ownHp = this.ownMaxHp;
    this.enemyFortressMaxHp = PVP_ARENA_CONFIG.enemyFortressMaxHp;
    this.enemyFortressHp = this.enemyFortressMaxHp;
    this.initArtisans(mode === 'pvp_ai' ? pvpDiff.startArtisans : 2);

    this.comboEnergy = 30;
    this.timeScale = 1;
    this.outcome = 'playing';
    this.lastStars = 0;
    this.paused = false;
    this.awaitingStratagem = false;
    this.stratagemChoices = [];
    this.pickedStratagems.clear();
    sound.setBossIntensity(false);

    this.currentWaveIdx = 0;
    this.waveElapsed = 0;
    this.waveClearDelay = 0;
    this.pendingSpawns = [];
    this.totalKills = 0;
    this.totalReactions = 0;
    this.totalCombosUsed = 0;

    this.raidCooldowns = {};
    this.raidIncomeGrain = 0;
    this.raidIncomeIron = 0;
    this.raidsSent = 0;
    this.pvpWaveNumber = 1;
    this.pvpAmbientTimer = PVP_ARENA_CONFIG.ambientWaveIntervalSec;
    this.pvpSyncAccum = 0;
    this.pvpFortressShockAccum = 0;
    this.pvpOutcomeReason = '';
    this.activeEmotePopup = null;
    this.activeEmoteBanner = null;
    this.pendingAiEmote = null;
    this.pvpRaidLane = -1;
    this.isNewRecord = false;
    this.trialElapsedSec = 0;
    this.focusEnemyUid = null;
    this.focusTimer = 0;
    this.heroBattleStats.clear();
    this.resetSiegeState();
    this.resetTacticalAndDualBaseState(COLS);
    this.raidSeq = 1;

    this.buildings = [];
    this.heroes = [];
    this.allies = [];
    this.enemies = [];
    this.projectilePool.clear();
    this.orbs = [];
    this.vfx.clear();
    this.heroCooldowns = {};
    this.heroRecoveryTimers.clear();
    this.heroHealTextTimers.clear();
    this.coopTextTimers.clear();
    this.arrowShotCounter.clear();
    this.caocaoAttackCounter = 0;
    this.frenzyTimer = 0;
    this.taoyuanInvulnTimer = 0;
    this.selection = null;
    this.inspect = null;
    this.repositionHeroUid = null;
    this.heroMoveCooldowns = {};
    this.activeCommanderSkill = null;
    this.commanderCooldowns = { artillery: 0, reinforce: 0 };
    this.crates = [];
    this.crateSpawnTimer = 24;
    this.crateKillAccum = 0;
    this.reactionStreak = 0;
    this.reactionStreakTimer = 0;
    this.cameraX = 0;
    this.targetCameraX = 0;
    this.cameraY = 0;
    this.targetCameraY = 0;
    this.cameraZoom = 1;
    this.targetZoom = 1;
    this.selectedHeroUids.clear();
    this.squadGroups = { 1: [], 2: [], 3: [] };
    this.marqueeRect = null;
    this.reactionCounts = { wildfire: 0, electro: 0, steam: 0, vortex: 0 };
    this.battleLog = [];
    this.lastReactionLogSec = -10;
    this.elapsedTotal = 0;

    this.tiles = Array.from({ length: ROWS }, (_, r) =>
      Array.from({ length: COLS }, (_, c) => ({
        row: r,
        col: c,
        terrain: this.campaign.terrainPreset[r]?.[c] ?? 'plain',
        burningTimer: 0,
        burnTickAccum: 0,
        occupantKind: 'none',
        occupantId: null
      }))
    );
    this.terrainCacheVersion++;
    this.rebuildTerrainFlowFields();
    this.initOutposts();
    this.logEvent('pvp', mode === 'pvp_ai' ? '⚔ 1v1 群雄人机对决开始！' : '🌐 1v1 WebRTC 联机对战开始！');

    if (mode === 'pvp_ai') {
      this.pvpAi = new PvpAiCommander({
        difficulty: this.pvpDifficulty,
        commanderName: opts?.rivalName,
        rows: ROWS,
        citadelMaxHp: PVP_ARENA_CONFIG.citadelMaxHp,
        enemyFortressMaxHp: PVP_ARENA_CONFIG.enemyFortressMaxHp,
        modeVariant: opts?.isDevelopment ? 'development' : 'skirmish',
        mapTheme: theme
      });
      this.rivalState = this.pvpAi.getState();
    } else {
      this.pvpAi = null;
      this.rivalState = createDefaultRivalState(
        opts?.rivalName ?? (mode === 'pvp_host' ? '在线对手 (客)' : '在线对手 (主)'),
        opts?.isDevelopment ? 'development' : 'skirmish',
        theme
      );
    }

    // Queue opening ambient wave skirmish so battle starts lively
    if (!opts?.isDevelopment) {
      this.queuePvpAmbientWave(1, 3.0);

      const title = mode === 'pvp_ai' ? '1v1 人机对决开始' : '1v1 在线对战开始';
      const sub = '切换【⚔ 派兵奇袭】突袭对手并叠加经济，率先破城即胜！';
      this.vfx.showBanner(title, sub, '#ffd166', 2.4);
      this.showToast(`${title} — 准备布阵与派兵奇袭！`, 2.8);
      sound.setStageBgm({
        mode: 'pvp',
        mapTheme: theme
      });
      sound.setDangerOverdrive(false);
      sound.playDrum();
      this.onModalStateChange?.();
      if (isOnlinePvpMode(mode)) {
        this.onSyncPvpState?.(this.getLocalPeerState());
      }
    } else {
      sound.setStageBgm({
        mode: 'development',
        mapTheme: theme,
        devArchetype: this.activeDevMap?.archetype
      });
      sound.setDangerOverdrive(false);
      sound.playDrum();
    }
  }

  private queuePvpAmbientWave(waveNumber: number, initialDelay = 0.8): void {
    const entries = getPvpAmbientWave(waveNumber, ROWS);
    for (const entry of entries) {
      const scaledRow =
        this.gridRows > ROWS
          ? Math.min(this.gridRows - 1, Math.floor((entry.row / ROWS) * this.gridRows))
          : entry.row;
      for (let i = 0; i < entry.count; i++) {
        this.pendingSpawns.push({
          triggerTime: this.waveElapsed + initialDelay + i * entry.spacingSec,
          row: scaledRow,
          kind: entry.kind
        });
      }
    }
    this.pendingSpawns.sort((a, b) => a.triggerTime - b.triggerTime);
  }

  getLocalPeerState(): PeerStateSync {
    const score =
      this.totalKills * 22 +
      this.raidsSent * 65 +
      this.heroes.length * 80 +
      this.buildings.length * 30 +
      (this.techLevel - 1) * 160;
    return {
      citadelHp: Math.max(0, Math.round(this.ownHp)),
      citadelMaxHp: this.ownMaxHp,
      enemyFortressHp: Math.max(0, Math.round(this.enemyFortressHp)),
      enemyFortressMaxHp: this.enemyFortressMaxHp,
      wave: this.pvpWaveNumber,
      score,
      kills: this.totalKills,
      heroCount: this.heroes.length,
      buildingCount: this.buildings.length,
      techLevel: this.techLevel,
      raidIncomeGrain: Number(this.raidIncomeGrain.toFixed(1)),
      raidsSent: this.raidsSent,
      activeEnemies: this.enemies.length,
      outcome: this.outcome,
      elapsedSec: Number(this.elapsedTotal.toFixed(1)),
      commanderName:
        this.localCommanderName ||
        this.getPlayerLordName() ||
        (this.pvpMode === 'pvp_host' ? '房主统帅' : this.pvpMode === 'pvp_guest' ? '挑战统帅' : '汉军统帅'),
      lordName: this.getPlayerLordName(),
      modeVariant:
        this.gameMode === 'siege'
          ? 'siege'
          : this.gameMode === 'development'
          ? 'development'
          : 'skirmish',
      developmentEra: this.developmentEra,
      mapTheme: this.selectedMapTheme,
      maxBuildingTier: this.buildings.reduce((m, b) => Math.max(m, b.level), 1),
      ...(this.gameMode === 'development' && this.activeDevMap
        ? {
            devMapArchetype: this.activeDevMap.archetype,
            devMapSeed: this.activeDevMap.seed,
            playerSpawnCorner: this.activeDevMap.playerSpawn.corner,
            aiDiscoveredPlayerBase: this.aiDiscoveredPlayerBase && this.aiMusterCountdownSec <= 0,
            mandate: this.factionMandates.player.mandate,
            mandateProgress: Number(this.factionMandates.player.progress.toFixed(3)),
            population: this.factionMandates.player.population,
            diplomacyRelation: this.factionMandates.wei.relation
          }
        : {}),
      ...(this.isDualBaseMode() ? { baseSnapshot: this.buildLocalBaseSnapshot() } : {}),
      ...(this.gameMode === 'siege'
        ? {
            siegeScenarioId: this.siegeScenarioId,
            siegeHostRole:
              this.pvpMode === 'pvp_host'
                ? this.siegeRole
                : this.siegeRole === 'defender'
                ? 'attacker'
                : 'defender'
          }
        : {})
    };
  }

  canSendRaid(raidId: RaidUnitId): { ok: boolean; reason?: string } {
    if (!isPvpMode(this.pvpMode)) return { ok: false, reason: '仅限对战模式' };
    if (this.isRts2DMap() && !this.enemyBaseDiscovered) {
      return { ok: false, reason: '🧭 尚未探明敌营方位，请先派斥候或大军探索迷雾！' };
    }
    if (this.gameMode === 'development' && this.developmentEra < 2) {
      return { ok: false, reason: '需发展至阶段2' };
    }
    return canAffordRaid(raidId, this.grain, this.iron, this.techLevel, this.raidCooldowns[raidId] ?? 0);
  }

  setLocalCommanderName(name: string | null): void {
    const cleaned = typeof name === 'string' ? name.trim().slice(0, 16) : '';
    this.localCommanderName = cleaned.length > 0 ? cleaned : null;
  }

  // ==================== v3.6.1 Custom Player Sovereign Lord Name (`主公名号`) ====================

  private resolveDefaultPlayerLordName(): string {
    return getLocale() === 'en-US' ? DEFAULT_PLAYER_LORD_NAME_EN : DEFAULT_PLAYER_LORD_NAME_ZH;
  }

  private resolveEffectivePlayerLordName(): string {
    const saved = sanitizePlayerLordName(saveStore.getPlayerLordName());
    if (saved) return saved;
    if (this.fallbackAccountLordName) return this.fallbackAccountLordName;
    return this.resolveDefaultPlayerLordName();
  }

  private syncPlayerLordNameToActiveMatch(): void {
    this.playerLordName = this.resolveEffectivePlayerLordName();
    if (this.playerSovereign) {
      this.playerSovereign.name = this.playerLordName;
    }
    if (this.factionMandates?.player) {
      this.factionMandates.player.nameZh = `${this.playerLordName}（我方）`;
      this.factionMandates.player.nameEn = `${this.playerLordName} (You)`;
    }
  }

  private applyRemoteLordName(rawName: unknown): void {
    const remoteLord = sanitizePeerLordName(rawName);
    if (!remoteLord) return;
    if (this.enemySovereign) {
      this.enemySovereign.name = remoteLord;
    }
    if (this.factionMandates?.wei && isOnlinePvpMode(this.pvpMode)) {
      this.factionMandates.wei.nameZh = `${remoteLord}（敌方）`;
      this.factionMandates.wei.nameEn = `${remoteLord} (Rival)`;
    }
  }

  getPlayerLordName(): string {
    this.playerLordName = this.resolveEffectivePlayerLordName();
    return this.playerLordName;
  }

  setPlayerLordName(raw: string, opts?: { silent?: boolean }): string {
    saveStore.setPlayerLordName(raw);
    this.syncPlayerLordNameToActiveMatch();
    if (!opts?.silent) {
      this.showToast(t('lordName.savedToast', { name: this.playerLordName }), 2.6);
    }
    this.onModalStateChange?.();
    if (isOnlinePvpMode(this.pvpMode)) {
      this.onSyncPvpState?.(this.getLocalPeerState());
    }
    return this.playerLordName;
  }

  setFallbackAccountLordName(raw: string): void {
    this.fallbackAccountLordName = sanitizePlayerLordName(raw);
    if (!sanitizePlayerLordName(saveStore.getPlayerLordName())) {
      this.syncPlayerLordNameToActiveMatch();
      this.onModalStateChange?.();
    }
  }

  setPvpRaidLane(row: number): void {
    const normalized = row >= 0 && row < this.gridRows ? Math.floor(row) : -1;
    this.pvpRaidLane = normalized;
    sound.playClick();
  }

  private scheduleAiEmote(emoteId: PvpEmoteId, delaySec = 1.2): void {
    this.pendingAiEmote = { emoteId, timer: Math.max(0.2, delaySec) };
  }

  sendRaid(raidId: RaidUnitId, row?: number): boolean {
    if (!isPvpMode(this.pvpMode) || this.outcome !== 'playing') return false;
    const check = this.canSendRaid(raidId);
    if (!check.ok) {
      this.showToast(check.reason ?? '暂时无法派兵奇袭');
      return false;
    }

    const def = RAID_DEFS[raidId];
    this.grain -= def.grainCost;
    this.iron -= def.ironCost;
    this.raidIncomeGrain += def.incomeGrainBonus;
    this.raidIncomeIron += def.incomeIronBonus;
    this.raidsSent++;
    this.raidCooldowns[raidId] = def.cooldownSec;
    this.gainComboEnergy(6);

    const chosenRow = row !== undefined ? row : this.pvpRaidLane;
    const targetRow =
      chosenRow >= 0 && chosenRow < this.gridRows ? chosenRow : Math.floor(Math.random() * this.gridRows);
    const cmd = createSendRaidCommand(raidId, targetRow, this.raidSeq++);

    if (this.pvpMode === 'pvp_ai' && this.pvpAi) {
      const reply = this.pvpAi.receivePlayerCommand(cmd);
      this.rivalState = this.pvpAi.getState();
      if (reply) {
        if (reply.type === 'emote' && isPvpEmoteId(reply.emoteId)) {
          this.scheduleAiEmote(reply.emoteId, 1.1);
        } else {
          this.receiveRemoteCommand(reply);
        }
      } else {
        const aiReact = this.pvpAi.reactToPlayerAction('raid_received');
        if (aiReact) this.scheduleAiEmote(aiReact, 1.2);
      }
      if (this.pvpAi.isDefeated()) {
        this.winGame('奇袭大军攻破对手主城！');
      }
    } else if (isOnlinePvpMode(this.pvpMode)) {
      this.onSendPvpCommand?.(cmd);
      this.onSyncPvpState?.(this.getLocalPeerState());
    }

    if (raidId === 'raid_boss' || raidId === 'raid_caoren') {
      sound.playCombo();
      this.vfx.triggerShake(5, 0.25);
    } else {
      sound.playDrum();
    }
    this.haptic(16);
    const laneTxt = chosenRow >= 0 ? `第${targetRow + 1}路` : '随机战线';
    this.showToast(
      `⚔ ${laneTxt}派兵奇袭【${def.name}】！永久产粮 +${def.incomeGrainBonus}/s，产铁 +${def.incomeIronBonus}/s`,
      2.6
    );
    this.logEvent('pvp', `⚔ 向对手${laneTxt}派出奇袭【${def.name}】！产粮 +${def.incomeGrainBonus}/s`);
    return true;
  }

  sendRaidUnit(raidId: RaidUnitId, row?: number): boolean {
    return this.sendRaid(raidId, row);
  }

  sendPvpEmote(emoteId: PvpEmoteId): boolean {
    return this.sendEmote(emoteId);
  }

  sendEmote(emoteId: EmoteId): boolean {
    if (!isPvpMode(this.pvpMode)) return false;
    const pvpDef = isPvpEmoteId(emoteId) ? PVP_EMOTES[emoteId] : null;
    const def = pvpDef ?? PVP_EMOTE_MAP[emoteId];
    if (!def) return false;
    const cmd = createEmoteCommand(emoteId);
    const icon = pvpDef?.icon ?? '🚩';
    this.activeEmotePopup = { from: 'self', text: def.text, color: def.color, timer: 3.0 };
    this.activeEmoteBanner = {
      from: 'self',
      senderName: this.localCommanderName || '我军主帅',
      icon,
      text: def.text,
      color: def.color,
      timer: 3.4,
      maxTimer: 3.4
    };
    sound.playClick();

    if (this.pvpMode === 'pvp_ai' && this.pvpAi) {
      const aiReact = this.pvpAi.reactToPlayerAction('emote');
      if (aiReact) {
        this.scheduleAiEmote(aiReact, 1.2);
      } else {
        const reply = this.pvpAi.receivePlayerCommand(cmd);
        if (reply && reply.type === 'emote') {
          if (isPvpEmoteId(reply.emoteId)) {
            this.scheduleAiEmote(reply.emoteId, 1.2);
          } else {
            this.scheduleAiEmote('challenge', 1.2);
          }
        }
      }
    } else if (isOnlinePvpMode(this.pvpMode)) {
      this.onSendPvpCommand?.(cmd);
    }
    return true;
  }

  receiveRemoteCommand(cmd: ClientCommand): void {
    if (!isPvpMode(this.pvpMode)) return;

    switch (cmd.type) {
      case 'send_raid': {
        const def = RAID_DEFS[cmd.raidId];
        if (!def) return;
        const lane =
          cmd.row >= 0 && cmd.row < this.gridRows ? cmd.row : Math.floor(Math.random() * this.gridRows);
        for (let i = 0; i < def.count; i++) {
          this.pendingSpawns.push({
            triggerTime: this.waveElapsed + 0.35 + i * def.spacingSec,
            row: lane,
            kind: def.enemyKind,
            aiRole: this.isRts2DMap() ? 'raider' : undefined
          });
        }
        this.pendingSpawns.sort((a, b) => a.triggerTime - b.triggerTime);
        sound.playDrum();
        this.vfx.triggerShake(cmd.raidId === 'raid_boss' ? 6 : 3.5, 0.22);
        this.showToast(`⚠ 对手奇袭！第${lane + 1}路【${def.name}】来袭！`, 2.8);
        this.logEvent('pvp', `⚠ 对手在第 ${lane + 1} 路空降奇袭【${def.name}】！`);
        if (cmd.raidId === 'raid_boss') {
          this.vfx.showBanner('敌将奇袭压阵', `对手派出了【${def.name}】直冲第${lane + 1}路！`, '#ff595e', 2.2);
        }
        break;
      }
      case 'siege_shockwave': {
        if (this.outcome !== 'playing') return;
        const dmg = Math.max(1, Math.round(cmd.damage * this.getSiegeWallArmorMult()));
        this.ownHp = Math.max(0, this.ownHp - dmg);
        this.vfx.triggerShake(cmd.commanderStrike ? 7 : 5.5, 0.3);
        this.vfx.addText(
          this.isRts2DMap() ? this.playerCitadelPos.x : PLAYER_CITADEL_X + 36,
          this.isRts2DMap() ? this.playerCitadelPos.y - 40 : STAGE_H / 2 - 40,
          `${cmd.label ?? '敌方攻城震荡'} -${dmg}!`,
          cmd.commanderStrike?.color ?? '#ff6b6b',
          15
        );
        if (cmd.commanderStrike) {
          this.vfx.showBanner(
            `⚠ 对手施放 · ${cmd.commanderStrike.title}`,
            `震荡波重创我方主城 -${dmg} 耐久！`,
            cmd.commanderStrike.color ?? '#ff6b6b',
            1.8
          );
        }
        sound.playExplosion();
        if (cmd.counterRaidId) {
          const cDef = RAID_DEFS[cmd.counterRaidId];
          if (cDef) {
            this.pendingSpawns.push({
              triggerTime: this.waveElapsed + 0.5,
              row: cmd.row ?? Math.floor(this.gridRows / 2),
              kind: cDef.enemyKind
            });
            this.pendingSpawns.sort((a, b) => a.triggerTime - b.triggerTime);
          }
        }
        if (this.ownHp <= 0) {
          if (this.isRts2DMap() && this.playerSovereign && this.playerSovereign.status !== 'captured') {
            this.exposePlayerSovereignOnCitadelBreach();
          } else {
            this.loseGame('主城在对手攻势下失守！');
          }
        }
        break;
      }
      case 'emote': {
        const pvpDef = isPvpEmoteId(cmd.emoteId) ? PVP_EMOTES[cmd.emoteId] : null;
        const def = pvpDef ?? PVP_EMOTE_MAP[cmd.emoteId];
        const text = cmd.text || def?.text || '⚔ 放马过来！';
        const color = def?.color ?? '#ffd166';
        this.activeEmotePopup = {
          from: 'rival',
          text,
          color,
          timer: 3.4
        };
        this.activeEmoteBanner = {
          from: 'rival',
          senderName: this.rivalState.commanderName || '敌方统帅',
          icon: pvpDef?.icon ?? '🚩',
          text,
          color,
          timer: 3.6,
          maxTimer: 3.6
        };
        sound.playClick();
        break;
      }
      case 'surrender': {
        if (this.outcome === 'playing') {
          this.winGame('对手已鸣金认输，我军大胜！');
        }
        break;
      }
      case 'rematch': {
        if (this.pvpMode === 'pvp_host' || this.pvpMode === 'pvp_guest') {
          if (this.gameMode === 'siege') {
            this.startSiegeMode(this.siegeScenarioId, {
              rival: this.pvpMode === 'pvp_host' ? 'p2p_host' : 'p2p_guest',
              role: this.siegeRole,
              difficulty: this.pvpDifficulty,
              rivalName: this.rivalState.commanderName
            });
          } else if (this.gameMode === 'development') {
            this.startDevelopmentMode(this.pvpMode === 'pvp_host' ? 'p2p_host' : 'p2p_guest', 'normal', {
              rivalName: this.rivalState.commanderName,
              devMapArchetype: this.selectedDevMapArchetype,
              ...(this.selectedDevMapSeed !== null ? { devMapSeed: this.selectedDevMapSeed } : {})
            });
          } else {
            this.startPvpMatch(this.pvpMode, {
              rivalName: this.rivalState.commanderName,
              mapTheme: this.selectedMapTheme
            });
          }
        }
        break;
      }
      case 'ready': {
        if (cmd.playerName) {
          this.rivalState = { ...this.rivalState, commanderName: cmd.playerName };
        }
        if (cmd.lordName) {
          const cleanPeerLord = sanitizePeerLordName(cmd.lordName);
          if (cleanPeerLord) {
            this.rivalState = { ...this.rivalState, lordName: cleanPeerLord };
            this.applyRemoteLordName(cleanPeerLord);
          }
        }
        // Guest adopts Host's selected mapTheme and modeVariant seamlessly on handshake!
        if (this.pvpMode === 'pvp_guest') {
          const hostTheme = isMapTheme(cmd.mapTheme) ? cmd.mapTheme : undefined;
          if (cmd.modeVariant === 'siege') {
            const scId: SiegeScenarioId = isSiegeScenarioId(cmd.siegeScenarioId)
              ? cmd.siegeScenarioId
              : 'hefei_215';
            const hostRole: SiegeRole = isSiegeRole(cmd.siegeHostRole)
              ? cmd.siegeHostRole
              : 'defender';
            const guestRole: SiegeRole = hostRole === 'defender' ? 'attacker' : 'defender';
            if (
              this.gameMode !== 'siege' ||
              this.siegeScenarioId !== scId ||
              this.siegeRole !== guestRole
            ) {
              this.startSiegeMode(scId, {
                rival: 'p2p_guest',
                role: guestRole,
                rivalName: cmd.playerName ?? this.rivalState.commanderName
              });
            }
            break;
          }
          const wantDev = cmd.modeVariant === 'development';
          const hostDevArch = isDevMapArchetypeId(cmd.devMapArchetype)
            ? cmd.devMapArchetype
            : undefined;
          const hostDevSeed =
            typeof cmd.devMapSeed === 'number' && Number.isFinite(cmd.devMapSeed)
              ? (Math.floor(cmd.devMapSeed) >>> 0)
              : undefined;
          const devMapMismatch =
            wantDev &&
            ((hostDevSeed !== undefined && this.activeDevMap?.seed !== hostDevSeed) ||
              (hostDevArch !== undefined &&
                hostDevArch !== 'random' &&
                this.activeDevMap?.archetype !== hostDevArch));
          const needsReload =
            devMapMismatch ||
            (!wantDev && hostTheme && hostTheme !== this.selectedMapTheme) ||
            (wantDev && this.gameMode !== 'development') ||
            this.gameMode === 'siege';
          if (needsReload) {
            if (wantDev) {
              this.startDevelopmentMode('p2p_guest', 'normal', {
                rivalName: cmd.playerName ?? this.rivalState.commanderName,
                mapTheme: hostTheme ?? this.selectedMapTheme,
                ...(hostDevArch ? { devMapArchetype: hostDevArch } : {}),
                ...(hostDevSeed !== undefined ? { devMapSeed: hostDevSeed } : {})
              });
            } else {
              this.startPvpMatch('pvp_guest', {
                rivalName: cmd.playerName ?? this.rivalState.commanderName,
                mapTheme: hostTheme ?? this.selectedMapTheme
              });
            }
          }
        }
        break;
      }
      case 'heartbeat':
        break;
      case 'diplomacy_action': {
        if (!this.isRts2DMap()) break;
        const wei = this.factionMandates.wei;
        if (cmd.action === 'gift') {
          const amt = Math.max(10, Math.round(cmd.grainAmount ?? DIPLOMACY_CONFIG.giftGrain));
          this.grain += amt;
          wei.goodwill = Math.min(100, wei.goodwill + DIPLOMACY_CONFIG.giftGoodwill);
          sound.playGrain();
          this.showToast(`🎁 联机对手赠粮示好 (+${amt} 粮草)，双方好感升至 ${wei.goodwill}！`, 3.0);
          this.logEvent('pvp', `🎁 联机对手向我方赠粮 +${amt} 担！`);
        } else if (cmd.action === 'truce') {
          wei.relation = 'truce';
          wei.truceTimer = DIPLOMACY_CONFIG.truceDurationSec;
          wei.goodwill = Math.min(100, wei.goodwill + 12);
          sound.playFormationHorn();
          this.showToast(`🕊 联机对手缔结停战盟约 (${DIPLOMACY_CONFIG.truceDurationSec}秒)！`, 3.2);
          this.logEvent('pvp', '🕊 联机双方达成临时停战盟约！');
        } else if (cmd.action === 'ally') {
          wei.relation = 'allied';
          wei.truceTimer = 0;
          wei.goodwill = Math.max(wei.goodwill, 80);
          sound.playAllianceForged();
          this.showToast('🤝 联机对手与我方正式合纵结盟，共襄【盟约共赢】！', 3.4);
          this.logEvent('pvp', '🤝 联机双方正式合纵结盟！');
        } else if (cmd.action === 'war') {
          wei.relation = 'war';
          wei.truceTimer = 0;
          wei.goodwill = Math.max(0, wei.goodwill - 35);
          sound.playDrum();
          this.showToast('⚔ 联机对手解除盟约向我方宣战！', 3.0);
          this.logEvent('pvp', '⚔ 联机对手正式向我方宣战！');
        }
        break;
      }
      case 'mandate_sync': {
        if (!this.isRts2DMap()) break;
        const wei = this.factionMandates.wei;
        wei.mandate = cmd.mandate;
        wei.currentValue = cmd.currentValue;
        wei.targetValue = Math.max(1, cmd.targetValue);
        wei.progress = Math.max(0, Math.min(1, cmd.progress));
        if (typeof cmd.population === 'number' && Number.isFinite(cmd.population)) {
          wei.population = Math.max(0, Math.round(cmd.population));
        }
        wei.completed = Boolean(cmd.completed || wei.progress >= 1);
        if (wei.completed && this.outcome === 'playing' && this.devMatchElapsedSec >= MIN_DEV_VICTORY_SEC) {
          const mDef = MANDATE_DEFS[wei.mandate];
          if (wei.relation === 'allied') {
            sound.playAllianceForged();
            this.winGame(`🤝 盟约共赢 · 联机盟友率先完成【${mDef.nameZh}】，共享盛世大捷！`);
          } else {
            sound.playSovereignCaptured(false);
            this.loseGame(`📜 诸侯率先完成天命 · 对手达成【${mDef.nameZh}】，争霸失利！`);
          }
        }
        break;
      }
    }
  }

  receiveRemoteState(sync: PeerStateSync): void {
    if (!isPvpMode(this.pvpMode)) return;
    this.rivalState = sync;
    if (sync.lordName) {
      this.applyRemoteLordName(sync.lordName);
    }
    if (this.isRts2DMap() && sync.mandate) {
      const wei = this.factionMandates.wei;
      wei.mandate = sync.mandate;
      wei.targetValue = MANDATE_DEFS[sync.mandate].targetValue;
      if (typeof sync.mandateProgress === 'number' && Number.isFinite(sync.mandateProgress)) {
        wei.progress = Math.max(0, Math.min(1, sync.mandateProgress));
        wei.currentValue = Number((wei.progress * wei.targetValue).toFixed(1));
      }
      if (typeof sync.population === 'number' && Number.isFinite(sync.population)) {
        wei.population = Math.max(0, Math.round(sync.population));
      }
    }
    // Safety fallback: if Guest missed Host's initial ready seed packet, synchronize identical war map on early state sync
    if (
      this.pvpMode === 'pvp_guest' &&
      sync.modeVariant === 'development' &&
      typeof sync.devMapSeed === 'number' &&
      Number.isFinite(sync.devMapSeed) &&
      this.elapsedTotal < 5 &&
      (this.gameMode !== 'development' || this.activeDevMap?.seed !== (Math.floor(sync.devMapSeed) >>> 0))
    ) {
      const hostArch = isDevMapArchetypeId(sync.devMapArchetype) ? sync.devMapArchetype : undefined;
      this.startDevelopmentMode('p2p_guest', 'normal', {
        rivalName: sync.commanderName || this.rivalState.commanderName,
        mapTheme: isMapTheme(sync.mapTheme) ? sync.mapTheme : this.selectedMapTheme,
        ...(hostArch ? { devMapArchetype: hostArch } : {}),
        devMapSeed: Math.floor(sync.devMapSeed) >>> 0
      });
      this.rivalState = sync;
    }
    if (sync.baseSnapshot && this.isDualBaseMode()) {
      this.syncRivalBaseFromSnapshot(sync.baseSnapshot);
    }
    if (isOnlinePvpMode(this.pvpMode) && this.outcome === 'playing') {
      if (sync.outcome === 'lost' || sync.citadelHp <= 0) {
        this.winGame('对手主城已攻破，我军赢得 1v1 联机胜利！');
      } else if (sync.outcome === 'won') {
        this.loseGame('对手率先攻破防线赢得本局！');
      }
    }
  }

  private emitPvpSiegeShockwave(
    damage: number,
    source: 'fortress_hit' | 'combo_ult' | 'raid_pressure' | 'commander_strike',
    label?: string,
    commanderStrike?: { kind: CommanderStrikeKind; title: string; normX?: number; row?: number; color?: string }
  ): void {
    if (!isPvpMode(this.pvpMode) || this.outcome !== 'playing' || damage <= 0) return;
    const cmd =
      source === 'commander_strike' && commanderStrike
        ? createCommanderStrikeCommand(damage, commanderStrike, { label })
        : createSiegeShockwaveCommand(damage, source, { label, commanderStrike });
    if (this.pvpMode === 'pvp_ai' && this.pvpAi) {
      const reply = this.pvpAi.receivePlayerCommand(cmd);
      this.rivalState = this.pvpAi.getState();
      if (reply) this.receiveRemoteCommand(reply);
      if (this.pvpAi.isDefeated()) {
        this.winGame('雷霆攻势震碎对手主城！');
      }
    } else if (isOnlinePvpMode(this.pvpMode)) {
      this.onSendPvpCommand?.(cmd);
    }
  }

  cellCenter(row: number, col: number): { x: number; y: number } {
    return {
      x: GRID_X + col * CELL_W + CELL_W / 2,
      y: GRID_Y + row * CELL_H + CELL_H / 2
    };
  }

  worldToCell(x: number, y: number): { row: number; col: number } | null {
    const col = Math.floor((x - GRID_X) / CELL_W);
    const row = Math.floor((y - GRID_Y) / CELL_H);
    if (row < 0 || row >= this.gridRows || col < 0 || col >= this.gridCols) return null;
    return { row, col };
  }

  showToast(msg: string, duration = 2.6): void {
    this.toastText = msg;
    this.toastTimer = duration;
  }

  private generateEndlessWave(waveNum: number): WaveDef {
    const base = generateEndlessWaveDef(waveNum, ROWS);
    if (waveNum >= 3) {
      const spawns = [...base.spawns];
      spawns.push({
        delay: 5.2,
        row: (waveNum + 1) % ROWS,
        kind: 'shield_guard',
        count: Math.min(4, 1 + Math.floor(waveNum / 3)),
        spacing: 2.0
      });
      spawns.push({
        delay: 7.4,
        row: (waveNum + 2) % ROWS,
        kind: 'banner_bearer',
        count: waveNum >= 8 ? 2 : 1,
        spacing: 4.5
      });
      if (waveNum >= 4) {
        spawns.push({
          delay: 9.2,
          row: (waveNum + 4) % ROWS,
          kind: 'fire_sapper',
          count: Math.min(4, 1 + Math.floor((waveNum - 2) / 3)),
          spacing: 2.4
        });
      }
      return { ...base, spawns };
    }
    return base;
  }

  private setupWave(idx: number): void {
    this.currentWaveIdx = idx;
    this.waveElapsed = 0;
    this.pendingSpawns = [];
    let wave: WaveDef | undefined;
    if (this.campaign.isEndless) {
      this.endlessWaveNum = idx + 1;
      wave = idx === 0 ? this.campaign.waves[0] : this.generateEndlessWave(this.endlessWaveNum);
      this.endlessWaveDef = wave;
      if (this.endlessWaveNum >= 10) {
        saveStore.recordEndlessWave(this.endlessWaveNum);
        this.unlockAchievementId('endless_wave_10');
      }
    } else {
      wave = this.campaign.waves[idx];
    }
    if (!wave) return;

    const waveDelayShift = computeWaveDelayShift({
      campaignId: this.campaign.id,
      waveIdx: idx,
      gameMode: this.gameMode,
      pvpMode: this.pvpMode,
      difficulty: this.difficulty
    });
    this.pendingSpawns = buildWavePendingSpawns(wave, waveDelayShift);

    if (wave.bossAnnouncement) {
      this.vfx.showBanner('强敌来袭', wave.bossAnnouncement, '#ff595e', 2.4);
      this.logEvent('boss', `⚠ ${wave.bossAnnouncement}`);
      sound.playDrum();
    } else if (idx > 0) {
      this.vfx.showBanner(wave.name, '整备阵线，迎战敌军！', '#ffd166', 1.6);
      this.logEvent('info', `🚩 ${wave.name} 来袭！`);
      sound.playDrum();
    }

    // Stratagem: `ambush_vanguard` (伏兵奇袭) — spawn 2 elite vanguard allies on active enemy lanes every wave start!
    if (this.hasStratagem('ambush_vanguard') && !this.isRts2DMap() && !isPvpMode(this.pvpMode)) {
      const lanePool: number[] = [];
      for (const sp of wave.spawns) {
        const r = sp.row >= 0 && sp.row < this.gridRows ? sp.row : 2;
        if (!lanePool.includes(r)) lanePool.push(r);
      }
      if (lanePool.length === 0) lanePool.push(1, 3);
      else if (lanePool.length === 1) lanePool.push((lanePool[0] + 2) % this.gridRows);
      const ambushX = Math.min(this.enemyFortressX - 180, GRID_X + Math.min(this.gridCols - 4, 9) * CELL_W);
      for (let v = 0; v < 2; v++) {
        const r = lanePool[v % lanePool.length];
        this.spawnAllyUnit('elite', r, ambushX + (v === 0 ? -10 : 12), 3);
        const y = GRID_Y + r * CELL_H + CELL_H / 2;
        this.vfx.addWave(ambushX, y, 64, '#7bed9f', 0.36);
        this.vfx.burst(ambushX, y, '#7bed9f', 10, 95, 3.6);
      }
      this.vfx.addText(ambushX, GRID_Y + lanePool[0] * CELL_H, '⚔ 伏兵奇袭! 先登×2', '#7bed9f', 15);
      this.logEvent('tactic', '⚔ 奇谋【伏兵奇袭】触发：2 名精锐先登死士突入敌阵牵制！');
    }
  }

  canCallWaveEarly(): EarlyWaveStatus {
    if (
      isPvpMode(this.pvpMode) ||
      this.outcome !== 'playing' ||
      this.awaitingStratagem ||
      this.deploymentHoldActive
    ) {
      return { ok: false, remainingSec: 0, bonusGrain: 0, bonusCoins: 0, mode: 'none' };
    }
    // Case 1: Wave preparation window before first enemy spawns
    if (this.pendingSpawns.length > 0 && this.enemies.length === 0) {
      const rem = this.pendingSpawns[0].triggerTime - this.waveElapsed;
      if (rem > 1.5) {
        const bonusGrain = Math.round(Math.max(15, Math.min(45, 15 + rem * 3.0)));
        const bonusCoins = Math.round(Math.max(10, Math.min(25, 10 + rem * 1.5)));
        return { ok: true, remainingSec: rem, bonusGrain, bonusCoins, mode: 'prep' };
      }
    }
    // Case 2: End-of-wave early call (<= 2 stragglers left and a next wave exists)
    const hasNext = Boolean(this.campaign.isEndless) || this.currentWaveIdx < this.campaign.waves.length - 1;
    if (hasNext && this.pendingSpawns.length === 0 && this.enemies.length <= 2) {
      return {
        ok: true,
        remainingSec: Math.max(0, 1.2 - this.waveClearDelay),
        bonusGrain: 40,
        bonusCoins: 20,
        mode: 'next_wave'
      };
    }
    return { ok: false, remainingSec: 0, bonusGrain: 0, bonusCoins: 0, mode: 'none' };
  }

  callNextWaveEarly(): boolean {
    const st = this.canCallWaveEarly();
    if (!st.ok) return false;
    this.grain += st.bonusGrain;
    this.coins += st.bonusCoins;
    sound.sfxHorn();
    this.vfx.addText(
      this.cameraX + this.getVisibleWorldW() / 2,
      114,
      `⚡ 提前迎战！赏 +${st.bonusGrain}粮 +${st.bonusCoins}钱`,
      '#ffe066',
      16
    );
    this.showToast(
      `⚡ 提前迎战！战鼓号角齐鸣，获得风险赏赐 +${st.bonusGrain} 粮草 / +${st.bonusCoins} 钱财`,
      2.6
    );
    this.logEvent('info', `⚡ 提前迎战！赏赐 +${st.bonusGrain} 粮草 / +${st.bonusCoins} 钱财！`);
    if (st.mode === 'prep' && this.pendingSpawns.length > 0) {
      const shift = Math.max(0, this.pendingSpawns[0].triggerTime - this.waveElapsed - 0.12);
      for (const sp of this.pendingSpawns) {
        sp.triggerTime = Math.max(this.waveElapsed + 0.08, sp.triggerTime - shift);
      }
      return true;
    }
    this.waveClearDelay = 0;
    if (this.campaign.isEndless && saveStore.recordEndlessWave(this.endlessWaveNum)) {
      this.isNewRecord = true;
    }
    this.openStratagemPicker();
    return true;
  }

  callWaveEarly(): boolean {
    return this.callNextWaveEarly();
  }

  getNextWavePreview(): NextWavePreview | null {
    if (isPvpMode(this.pvpMode) || this.outcome !== 'playing') return null;

    let waveNum = 1;
    let wave: WaveDef | undefined;
    if (this.pendingSpawns.length > 0 && this.enemies.length === 0) {
      // Currently in prep before current wave spawns -> preview incoming wave
      waveNum = this.campaign.isEndless ? this.endlessWaveNum : this.currentWaveIdx + 1;
      wave = this.campaign.isEndless
        ? (this.endlessWaveDef ?? this.campaign.waves[0])
        : this.campaign.waves[this.currentWaveIdx];
    } else if (this.campaign.isEndless) {
      waveNum = this.endlessWaveNum + 1;
      wave = this.generateEndlessWave(waveNum);
    } else if (this.currentWaveIdx + 1 < this.campaign.waves.length) {
      waveNum = this.currentWaveIdx + 2;
      wave = this.campaign.waves[this.currentWaveIdx + 1];
    }
    if (!wave) return null;

    let banners = 0;
    let shields = 0;
    let sappers = 0;
    const classicSpawns = wave.spawns.filter((sp) => {
      if (sp.kind === 'banner_bearer') {
        banners += sp.count;
        return false;
      }
      if (sp.kind === 'shield_guard') {
        shields += sp.count;
        return false;
      }
      if (sp.kind === 'fire_sapper') {
        sappers += sp.count;
        return false;
      }
      return true;
    });
    const basePreview = buildNextWavePreview(
      waveNum,
      { ...wave, spawns: classicSpawns },
      this.findNavigableWaterRow(2) !== null
    );
    const extraParts: string[] = [];
    if (shields > 0) extraParts.push(`🛡重盾×${shields}`);
    if (banners > 0) extraParts.push(`🚩战旗×${banners}`);
    if (sappers > 0) extraParts.push(`💣火工×${sappers}`);
    if (extraParts.length > 0) {
      const baseSummary = basePreview.summary === '侦察兵团' ? '' : basePreview.summary;
      basePreview.summary = baseSummary
        ? `${baseSummary} · ${extraParts.join(' · ')}`
        : extraParts.join(' · ');
      if (!basePreview.hasBoss) {
        if (sappers > 0) {
          basePreview.tip = '潜行火工兵来袭！用水系或眩晕拆弹可防爆破并额外赢 +25 粮！';
        } else if (shields > 0) {
          basePreview.tip = '重盾反箭兵抵御箭雨！请用元素反应、破甲或近战侧击破盾！';
        } else if (banners > 0) {
          basePreview.tip = '战旗号令兵鼓舞全军提速增攻，优先集火斩旗！';
        }
      }
    }
    return basePreview;
  }

  setFocusEnemy(uid: number | null): void {
    if (uid === null) {
      this.focusEnemyUid = null;
      this.focusTimer = 0;
      return;
    }
    if (this.focusEnemyUid === uid) {
      this.focusEnemyUid = null;
      this.focusTimer = 0;
      sound.playClick();
      this.showToast('🎯 已取消全军集火标靶', 1.6);
      return;
    }
    const target = this.enemies.find((e) => e.uid === uid && e.hp > 0);
    if (!target) {
      this.focusEnemyUid = null;
      this.focusTimer = 0;
      return;
    }
    this.focusEnemyUid = target.uid;
    this.focusTimer = 10.0;
    sound.sfxFocusLock();
    this.vfx.addWave(target.x, target.y, target.isBoss ? 58 : 40, '#ff4d4d', 0.36);
    this.vfx.addClickRipple(target.x, target.y, '#ff595e', target.isBoss ? 64 : 44, 0.42);
    this.vfx.addText(target.x, target.y - 34, '🎯 全军集火！', '#ffe07a', 14);
    this.showToast(`🎯 全军优先集火【${target.name}】（10秒，再点取消）`, 2.2);
    this.logEvent('info', `🎯 下达集火令：全军优先锁敌【${target.name}】！`);
  }

  getMajorityHeroStance(): 'guard' | 'assault' {
    if (this.heroes.length === 0) return 'guard';
    let assaultCnt = 0;
    for (const h of this.heroes) {
      if (h.stance === 'assault') assaultCnt++;
    }
    return assaultCnt > this.heroes.length / 2 ? 'assault' : 'guard';
  }

  getActiveBoss(): EnemyInstance | null {
    let best: EnemyInstance | null = null;
    for (const e of this.enemies) {
      if (!e.isBoss || e.hp <= 0) continue;
      if (this.focusEnemyUid !== null && e.uid === this.focusEnemyUid) {
        return e;
      }
      if (!best || e.maxHp > best.maxHp || (e.maxHp === best.maxHp && e.hp > best.hp)) {
        best = e;
      }
    }
    return best;
  }

  private recordHeroDamage(hero: HeroInstance, amt: number): void {
    if (amt <= 0) return;
    hero.damageDealt += amt;
    const prev = this.heroBattleStats.get(hero.defId) ?? { damageDealt: 0, kills: 0 };
    prev.damageDealt += amt;
    this.heroBattleStats.set(hero.defId, prev);
  }

  private recordHeroKill(hero: HeroInstance): void {
    hero.kills++;
    const prev = this.heroBattleStats.get(hero.defId) ?? { damageDealt: 0, kills: 0 };
    prev.kills += 1;
    this.heroBattleStats.set(hero.defId, prev);
  }

  getMvpHero(): MvpHeroSummary | null {
    let bestId: HeroId | null = null;
    let bestDmg = -1;
    let bestKills = -1;

    for (const [defId, st] of this.heroBattleStats.entries()) {
      if (st.damageDealt > bestDmg || (st.damageDealt === bestDmg && st.kills > bestKills)) {
        bestId = defId;
        bestDmg = st.damageDealt;
        bestKills = st.kills;
      }
    }
    // Fallback if heroes were deployed without dealing recorded damage yet
    if (bestId === null && this.heroes.length > 0) {
      for (const h of this.heroes) {
        if (h.damageDealt > bestDmg || (h.damageDealt === bestDmg && h.kills > bestKills)) {
          bestId = h.defId;
          bestDmg = h.damageDealt;
          bestKills = h.kills;
        }
      }
    }
    if (!bestId) return null;
    const def = HERO_DEFS[bestId];
    return {
      defId: bestId,
      name: def.name,
      title: def.title,
      damageDealt: Math.max(0, Math.round(bestDmg)),
      kills: Math.max(0, bestKills)
    };
  }

  hasStratagem(id: string): boolean {
    return this.pickedStratagems.has(id);
  }

  getActiveCombos(): Array<{ def: ComboDef; activeCount: number; fullReady: boolean }> {
    const onField = new Set(this.heroes.map((h) => h.defId));
    return COMBO_DEFS.map((def) => {
      const activeCount = def.heroes.filter((id) => onField.has(id)).length;
      const reqFull = def.minCountForFull ?? def.heroes.length;
      const fullReady = activeCount >= reqFull;
      return { def, activeCount, fullReady };
    });
  }

  isComboPassiveActive(id: ComboId): boolean {
    const c = this.getActiveCombos().find((x) => x.def.id === id);
    return Boolean(c && c.activeCount >= c.def.minCountForMinor);
  }

  isComboFullActive(id: ComboId): boolean {
    const c = this.getActiveCombos().find((x) => x.def.id === id);
    return Boolean(c && c.fullReady);
  }

  getTechUpgradeCost(): { next: 2 | 3; grain: number; iron: number } | null {
    if (this.techLevel === 1) return { next: 2, grain: 120, iron: 60 };
    if (this.techLevel === 2) return { next: 3, grain: 220, iron: 120 };
    return null;
  }

  upgradeTech(): boolean {
    const cost = this.getTechUpgradeCost();
    if (!cost) return false;
    if (this.grain < cost.grain || this.iron < cost.iron) {
      this.showToast('资源不足，无法升级主营科技！');
      return false;
    }
    this.grain -= cost.grain;
    this.iron -= cost.iron;
    this.techLevel = cost.next;
    this.ownMaxHp += 300;
    this.ownHp = Math.min(this.ownMaxHp, this.ownHp + 300);
    sound.playCombo();
    this.vfx.showBanner(`主营升至 T${this.techLevel}`, '解锁高阶建筑与名将，主城耐久+300！', '#ffd166', 1.8);
    this.onActionEvent?.('tech');
    this.checkDevelopmentEraAutoAdvance();
    return true;
  }

  // ==================== v2.2 Hero Military Medic Healing & Recovery System ====================

  getHeroRecoveryRemaining(heroId: HeroId): number {
    return Math.max(0, this.heroRecoveryTimers.get(heroId) ?? 0);
  }

  getMostWoundedHero(): HeroInstance | null {
    let worst: HeroInstance | null = null;
    let worstRatio = 0.4501;
    for (const h of this.heroes) {
      if (h.hp <= 0) continue;
      const ratio = h.hp / Math.max(1, h.maxHp);
      if (ratio <= 0.45 && ratio < worstRatio) {
        worstRatio = ratio;
        worst = h;
      }
    }
    return worst;
  }

  getHeroHealInfo(uid: number): HeroHealInfo | null {
    const h = this.heroes.find((x) => x.uid === uid && x.hp > 0);
    if (!h) return null;
    const grainCost = this.difficulty === 'easy' ? 20 : 30;
    const coinsCost = this.difficulty === 'easy' ? 5 : 10;
    const healAmount = Math.round(h.maxHp * 0.55);
    const needsHeal = h.hp < h.maxHp * 0.96;
    const isCritical = h.hp <= h.maxHp * 0.45;
    const isHealing = (h.healingTimer ?? 0) > 0.05;
    const inMedicalCamp = Boolean(h.inMedicalCamp);
    const cooldown = Math.max(0, h.healCooldown ?? 0);

    let canHeal = false;
    let reason: string | undefined;
    if (!needsHeal) {
      reason = '血量充足';
    } else if (isHealing) {
      reason = '军医救治中';
    } else if (cooldown > 0.05) {
      reason = `冷却 ${Math.ceil(cooldown)}s`;
    } else if (this.grain < grainCost) {
      reason = `粮草不足 (${grainCost})`;
    } else if (this.getAvailableCoins() < coinsCost) {
      reason = `钱财不足 (${coinsCost})`;
    } else {
      canHeal = true;
    }

    return {
      canHeal,
      needsHeal,
      isCritical,
      isHealing,
      inMedicalCamp,
      cooldown,
      grainCost,
      coinsCost,
      healAmount,
      reason
    };
  }

  healHero(uid: number): boolean {
    const info = this.getHeroHealInfo(uid);
    if (!info) return false;
    if (!info.canHeal) {
      if (info.reason) this.showToast(`💊 ${info.reason}`, 2.0);
      return false;
    }
    const h = this.heroes.find((x) => x.uid === uid && x.hp > 0);
    if (!h) return false;

    this.grain -= info.grainCost;
    this.spendCoins(info.coinsCost);
    h.healingTimer = 2.6;
    h.healCooldown = 8.0;
    h.woundedWarned = false;
    // Instant 10% stabilization pulse + remaining 45% smoothed over 2.6s (total 55% MaxHP)
    const instantHeal = Math.round(h.maxHp * 0.1);
    h.hp = Math.min(h.maxHp, h.hp + instantHeal);
    this.heroHealTextTimers.set(h.uid, 0.85);

    const def = HERO_DEFS[h.defId];
    this.vfx.addWave(h.x, h.y, 76, '#4ee09c', 0.42);
    this.vfx.burst(h.x, h.y, '#86efac', 14, 100, 3.6);
    this.vfx.addText(h.x, h.y - 36, `💊 军医急救 +${instantHeal}`, '#86efac', 15);
    this.showToast(`💊 已派军医急治【${def.name}】，2.6秒内恢复 ${info.healAmount} 生命！`, 2.4);
    this.logEvent('info', `💊 军医急治【${def.name}】(-${info.grainCost}粮/-${info.coinsCost}钱)！`);
    sound.sfxHeal();
    this.haptic(14);
    return true;
  }

  canPlaceHero(id: HeroId): { ok: boolean; reason?: string } {
    const def = HERO_DEFS[id];
    if (!this.campaign.availableHeroes.includes(id)) {
      return { ok: false, reason: '本关未解锁' };
    }
    if (this.techLevel < def.tier) {
      return { ok: false, reason: `需主营T${def.tier}` };
    }
    if (this.heroes.some((h) => h.defId === id)) {
      return { ok: false, reason: '场上已存在(唯一)' };
    }
    const rec = this.getHeroRecoveryRemaining(id);
    if (rec > 0.05) {
      return { ok: false, reason: `🏥 休养 ${Math.ceil(rec)}s` };
    }
    const cd = this.heroCooldowns[id] ?? 0;
    if (cd > 0.05) {
      return { ok: false, reason: `整备中 ${Math.ceil(cd)}s` };
    }
    if (this.grain < def.grainCost || this.iron < def.ironCost) {
      return { ok: false, reason: '资源不足' };
    }
    return { ok: true };
  }

  canPlaceBuilding(id: BuildingId): { ok: boolean; reason?: string } {
    const def = BUILDING_DEFS[id];
    if (this.techLevel < def.tier) {
      return { ok: false, reason: `需主营T${def.tier}` };
    }
    if (id === 'granary' && this.isRts2DMap()) {
      const capInfo = this.getGranaryCapInfo();
      if (!capInfo.canBuildMore) {
        return {
          ok: false,
          reason: `🌾 本土粮仓已达上限 (${capInfo.current}/${capInfo.maxCap})！率军占领野外或敌方领地据点后，每占领 1 处领地 +1 粮仓上限！`
        };
      }
    }
    if (this.grain < def.grainCost || this.iron < def.ironCost) {
      return { ok: false, reason: '资源不足' };
    }
    return { ok: true };
  }

  canPlaceSelectionOnTile(row: number, col: number): boolean {
    const tile = this.tiles[row]?.[col];
    if (!tile || !this.selection) return false;
    if (tile.playable === false) return false;
    if (this.isRts2DMap()) {
      if (this.selection.kind === 'hero') {
        if (tile.occupantKind === 'building') return false;
      } else if (tile.occupantKind !== 'none') {
        return false;
      }
      if (!this.isInPlayerBuildZone(row, col)) return false;
      if (this.rivalBuildings.some((rb) => rb.hp > 0 && rb.row === row && rb.col === col)) return false;
    } else {
      if (tile.occupantKind !== 'none') return false;
      if (this.isDualBaseMode() && col > this.getPlayerBuildMaxCol()) return false;
    }
    if (tile.terrain === 'mountain') {
      return (
        (this.selection.kind === 'building' && RANGED_BUILDING_IDS.has(this.selection.id)) ||
        (this.selection.kind === 'hero' && RANGED_HERO_IDS.has(this.selection.id))
      );
    }
    if (
      tile.terrain === 'water' &&
      !tile.hasBridge &&
      this.selection.kind === 'hero' &&
      CAVALRY_HERO_IDS.has(this.selection.id)
    ) {
      return false;
    }
    return true;
  }

  placeOnTile(row: number, col: number, keepSelection = false): boolean {
    if (this.rallyPlacementClass !== null) {
      return this.placeRallyAtCell(row, col);
    }
    const tile = this.tiles[row]?.[col];
    if (!tile || !this.selection) return false;
    if (tile.playable === false) {
      this.showToast(this.getVoidTerrainHint(tile.voidKind).label, 2.3);
      return false;
    }
    if (this.isRts2DMap()) {
      if (this.selection.kind === 'hero') {
        if (tile.occupantKind === 'building') {
          this.showToast('该格子已有城防建筑！');
          return false;
        }
      } else if (tile.occupantKind !== 'none') {
        this.showToast('该格子已有单位或建筑！');
        return false;
      }
      if (!this.isInPlayerBuildZone(row, col)) {
        this.showToast('🚫 请在主城周围、己方建筑或已占领据点附近建造/部署！', 2.6);
        return false;
      }
      if (this.rivalBuildings.some((rb) => rb.hp > 0 && rb.row === row && rb.col === col)) {
        this.showToast('该格位被敌方设施占据！', 2.2);
        return false;
      }
    } else {
      if (tile.occupantKind !== 'none') {
        this.showToast('该格子已有单位或建筑！');
        return false;
      }
      if (this.isDualBaseMode() && col > this.getPlayerBuildMaxCol()) {
        this.showToast('🚫 东侧为敌方基地领地，不可直接建造！可派【🐎 斥候/🗡 密探】侦察或率兵强攻！', 2.6);
        return false;
      }
    }

    // Terrain deployment restrictions (Mountain cliff ledges & unbridged Water vs Cavalry Heroes)
    if (tile.terrain === 'mountain') {
      const allowed =
        (this.selection.kind === 'building' && RANGED_BUILDING_IDS.has(this.selection.id)) ||
        (this.selection.kind === 'hero' && RANGED_HERO_IDS.has(this.selection.id));
      if (!allowed) {
        this.showToast('⛰ 险峰山地仅限远程名将/箭塔/抛石车驻守！', 2.4);
        return false;
      }
    }
    if (
      tile.terrain === 'water' &&
      !tile.hasBridge &&
      this.selection.kind === 'hero' &&
      CAVALRY_HERO_IDS.has(this.selection.id)
    ) {
      this.showToast('🌊 骑将无法直接部署在河流中，请在岸边或古渡桥道布阵！', 2.4);
      return false;
    }

    // Auto-reclaim wasteland plot seamlessly if building/deploying directly onto it
    if (tile.wasteland) {
      this.reclaimWasteland(row, col);
    }

    const pos = this.cellCenter(row, col);

    if (this.selection.kind === 'building') {
      const def = BUILDING_DEFS[this.selection.id];
      const check = this.canPlaceBuilding(def.id);
      if (!check.ok) {
        this.showToast(check.reason ?? '无法建造', def.id === 'granary' && this.isRts2DMap() ? 3.5 : 2.2);
        return false;
      }
      this.grain -= def.grainCost;
      this.iron -= def.ironCost;
      const tier1 = getBuildingTierSpec(def.id, 1);
      const hpBonus = this.hasStratagem('fortress_repair') ? 1.2 : 1;
      const maxHp = Math.round(tier1.maxHp * hpBonus);
      const b: BuildingInstance = {
        uid: this.nextUid++,
        defId: def.id,
        row,
        col,
        x: pos.x,
        y: pos.y,
        level: 1,
        hp: maxHp,
        maxHp,
        actionTimer: def.id === 'granary' ? 4.5 : def.id === 'foundry' ? 5.0 : def.id === 'barracks' ? 2.5 : 0.4,
        hitFlash: 0,
        totalSpentGrain: def.grainCost,
        totalSpentIron: def.ironCost,
        attackAnim: 0,
        upgradeProgress: 0,
        assignedArtisanUid: null,
        foundryCycleCount: 0
      };
      this.buildings.push(b);
      tile.occupantKind = 'building';
      tile.occupantId = b.uid;
      this.inspect = { kind: 'building', uid: b.uid };
      this.lastPlacedUndo = {
        kind: 'building',
        uid: b.uid,
        label: def.name,
        grainRefund: def.grainCost,
        ironRefund: def.ironCost,
        remainingSec: 3.0
      };
      this.vfx.burst(pos.x, pos.y, def.color, 10, 75, 4);
      this.vfx.addClickRipple(pos.x, pos.y, '#7ef2a6', 54, 0.42);
      sound.playBuild();
      if (!keepSelection || !this.canPlaceBuilding(def.id).ok) {
        this.selection = null;
      }
      this.advanceTutorial('build');
      if (this.deploymentHoldActive) {
        this.releaseDeploymentHold();
      }
      if (def.id === 'barracks') {
        this.advanceTutorial('barracks');
        if (this.isBarracksRequiredForEngineers()) {
          if (this.artisans.length === 0) {
            this.spawnAdditionalArtisan('🔨 首位工程士兵出营！', { x: b.x, y: b.y });
            const msg = '🔨 行军兵营落成！首位【工程士兵】已整装出营，可对全图设施进行升阶与抢修！';
            this.showToast(msg, 3.4);
            this.logEvent('dev', msg);
          } else {
            this.refreshArtisanHomeAnchors();
          }
        }
      }
      this.onActionEvent?.('build');
      this.checkDevelopmentEraAutoAdvance();
      return true;
    } else {
      const def = HERO_DEFS[this.selection.id];
      const check = this.canPlaceHero(def.id);
      if (!check.ok) {
        this.showToast(check.reason ?? '无法派遣');
        return false;
      }
      this.grain -= def.grainCost;
      this.iron -= def.ironCost;
      const initHeroFacing: 1 | -1 = this.getPlayerDefaultFacingAtX(pos.x);
      const h: HeroInstance = {
        uid: this.nextUid++,
        defId: def.id,
        row,
        col,
        homeRow: row,
        homeCol: col,
        x: pos.x,
        y: pos.y,
        hp: def.maxHp,
        maxHp: def.maxHp,
        atk: def.atk,
        rage: 35,
        stance: 'guard',
        autoSkill: false,
        attackTimer: 0,
        healTimer: 1.2,
        skillAnimTimer: 0,
        invulnTimer: 0.5,
        dashTimer: 0,
        hitFlash: 0,
        totalSpentGrain: def.grainCost,
        totalSpentIron: def.ironCost,
        facing: initHeroFacing,
        damageDealt: 0,
        kills: 0,
        deployTime: this.elapsedTotal,
        attackAnim: 0,
        inCombat: false,
        healingTimer: 0,
        healCooldown: 0,
        inMedicalCamp: col === 0,
        autoMedicCooldown: 0,
        woundedWarned: false
      };
      this.applyGearStatsToHero(h, true);
      this.heroes.push(h);
      if (!this.isRts2DMap()) {
        tile.occupantKind = 'hero';
        tile.occupantId = h.uid;
      }
      this.inspect = { kind: 'hero', uid: h.uid };
      this.lastPlacedUndo = {
        kind: 'hero',
        uid: h.uid,
        label: def.name,
        grainRefund: def.grainCost,
        ironRefund: def.ironCost,
        remainingSec: 3.0
      };
      this.selectedHeroUids = new Set([h.uid]);
      this.selectedAllyUids.clear();
      this.vfx.burst(pos.x, pos.y, def.accentColor, 14, 95, 4.5);
      this.vfx.addText(pos.x, pos.y - 34, `${def.name} 登场！`, def.accentColor, 15);
      this.logEvent('info', `🎖 名将【${def.name}】镇守第 ${row + 1} 路！`);
      sound.playBuild();
      sound.playHeroVoice(def.id);
      this.selection = null;
      this.recheckHeroMaxHpBonuses();
      this.advanceTutorial('hero');
      this.onActionEvent?.('hero');
      this.checkDevelopmentEraAutoAdvance();
      return true;
    }
  }

  /**
   * 3-Second Free Build Undo info for HUD banner/button (auto-clears if expired or unit died).
   */
  getUndoBuildInfo(): UndoBuildInfo | null {
    const info = this.lastPlacedUndo;
    if (!info || info.remainingSec <= 0 || this.outcome !== 'playing') {
      if (info && (info.remainingSec <= 0 || this.outcome !== 'playing')) {
        this.lastPlacedUndo = null;
      }
      return null;
    }
    if (info.kind === 'building') {
      const b = this.buildings.find((x) => x.uid === info.uid && x.hp > 0);
      if (!b) {
        this.lastPlacedUndo = null;
        return null;
      }
    } else {
      const h = this.heroes.find((x) => x.uid === info.uid && x.hp > 0);
      if (!h) {
        this.lastPlacedUndo = null;
        return null;
      }
    }
    return { ...info };
  }

  /**
   * Refunds 100% of grain & iron cost and frees the tile for the most recently placed building/hero
   * within the 3.0s grace window. Returns false if expired, dead, or unavailable.
   */
  undoLastBuild(): boolean {
    const info = this.getUndoBuildInfo();
    if (!info) return false;
    let fxX = 0;
    let fxY = 0;
    if (info.kind === 'building') {
      const idx = this.buildings.findIndex((b) => b.uid === info.uid && b.hp > 0);
      if (idx < 0) {
        this.lastPlacedUndo = null;
        return false;
      }
      const b = this.buildings[idx];
      fxX = b.x;
      fxY = b.y;
      this.releaseBuildingArtisan(b);
      const tile = this.tiles[b.row]?.[b.col];
      if (tile && tile.occupantKind === 'building' && tile.occupantId === b.uid) {
        tile.occupantKind = 'none';
        tile.occupantId = null;
      }
      this.buildings.splice(idx, 1);
      if (this.inspect?.kind === 'building' && this.inspect.uid === b.uid) {
        this.inspect = null;
      }
      if (b.defId === 'barracks' && this.isBarracksRequiredForEngineers()) {
        this.refreshArtisanHomeAnchors();
      }
    } else {
      const idx = this.heroes.findIndex((h) => h.uid === info.uid && h.hp > 0);
      if (idx < 0) {
        this.lastPlacedUndo = null;
        return false;
      }
      const h = this.heroes[idx];
      fxX = h.x;
      fxY = h.y;
      const tile = this.tiles[h.homeRow]?.[h.homeCol];
      if (tile && tile.occupantKind === 'hero' && tile.occupantId === h.uid) {
        tile.occupantKind = 'none';
        tile.occupantId = null;
      }
      this.heroes.splice(idx, 1);
      this.selectedHeroUids.delete(h.uid);
      if (this.inspect?.kind === 'hero' && this.inspect.uid === h.uid) {
        this.inspect = null;
      }
      if (this.repositionHeroUid === h.uid) {
        this.repositionHeroUid = null;
      }
      this.recheckHeroMaxHpBonuses();
    }

    this.grain += info.grainRefund;
    this.iron += info.ironRefund;
    this.lastPlacedUndo = null;
    this.vfx.burst(fxX, fxY, '#7ef2a6', 10, 80, 3.6);
    this.vfx.addWave(fxX, fxY, 54, '#7ef2a6', 0.32);
    const refundLabel = `↩ 撤回【${info.label}】 +${info.grainRefund}粮${info.ironRefund > 0 ? ` +${info.ironRefund}铁` : ''}`;
    this.vfx.addText(fxX, fxY - 26, refundLabel, '#7ef2a6', 14);
    this.showToast(`↩ 3秒无损撤回成功：退还 ${info.grainRefund} 粮草${info.ironRefund > 0 ? ` / ${info.ironRefund} 铁矿` : ''}！`, 2.2);
    const sfxExt = sound as typeof sound & { playUndoRefund?: () => void };
    if (typeof sfxExt.playUndoRefund === 'function') sfxExt.playUndoRefund();
    else sound.playCoin();
    this.onModalStateChange?.();
    return true;
  }

  private recheckHeroMaxHpBonuses(): void {
    const tyFull = this.isComboFullActive('taoyuan');
    const tyMinor = this.isComboPassiveActive('taoyuan');
    for (const h of this.heroes) {
      const gear = saveStore.getHeroBonuses(h.defId);
      const base = HERO_DEFS[h.defId].maxHp + gear.hpFlat;
      let mult = 1;
      if ((h.defId === 'liubei' || h.defId === 'guanyu' || h.defId === 'zhangfei') && tyMinor) {
        mult = tyFull ? 1.25 : 1.15;
      }
      const targetMax = Math.round(base * mult);
      if (targetMax !== h.maxHp) {
        const diff = targetMax - h.maxHp;
        h.maxHp = targetMax;
        if (diff > 0) h.hp = Math.min(h.maxHp, h.hp + diff);
        else h.hp = Math.min(h.maxHp, h.hp);
      }
    }
  }

  private recalcHeroTileAtk(h: HeroInstance): void {
    const def = HERO_DEFS[h.defId];
    const gear = saveStore.getHeroBonuses(h.defId);
    const tile = this.tiles[h.homeRow]?.[h.homeCol];
    const elevatedBonus =
      (tile?.terrain === 'highland' || tile?.terrain === 'mountain') && RANGED_HERO_IDS.has(h.defId)
        ? 1.2
        : tile?.terrain === 'highland'
        ? 1.15
        : 1;
    h.atk = Math.round(def.atk * (1 + gear.atkPct) * elevatedBonus);
  }

  startRepositionHero(uid: number): boolean {
    const h = this.heroes.find((x) => x.uid === uid);
    if (!h) return false;
    const cd = this.heroMoveCooldowns[uid] ?? 0;
    if (cd > 0.05) {
      this.showToast(`移形换位冷却中 (${Math.ceil(cd)}s)`);
      return false;
    }
    this.selection = null;
    this.activeCommanderSkill = null;
    this.repositionHeroUid = this.repositionHeroUid === uid ? null : uid;
    if (this.repositionHeroUid !== null) {
      this.showToast(`📍 为【${HERO_DEFS[h.defId].name}】选择新空地移动，或点击友方名将互换位置！`, 3.0);
    }
    sound.playClick();
    return true;
  }

  executeReposition(row: number, col: number): boolean {
    if (this.repositionHeroUid === null) return false;
    const h = this.heroes.find((x) => x.uid === this.repositionHeroUid);
    if (!h) {
      this.repositionHeroUid = null;
      return false;
    }
    const targetTile = this.tiles[row]?.[col];
    if (!targetTile) return false;
    if (targetTile.playable === false) {
      this.showToast(this.getVoidTerrainHint(targetTile.voidKind).label, 2.2);
      return false;
    }
    if (this.isRts2DMap()) {
      if (!this.isInPlayerBuildZone(row, col)) {
        this.showToast('🚫 请在己方营地或已占领据点势力范围内移驻！', 2.2);
        return false;
      }
    } else if (this.isDualBaseMode() && col > this.getPlayerBuildMaxCol()) {
      this.showToast('🚫 东侧为敌方基地领地，不可直接移驻！', 2.2);
      return false;
    }
    if (row === h.homeRow && col === h.homeCol) {
      this.repositionHeroUid = null;
      sound.playClick();
      return true;
    }
    if (targetTile.occupantKind === 'building') {
      this.showToast('目标格位有城防建筑，请选择空地或友方名将！');
      return false;
    }
    if (targetTile.terrain === 'mountain' && !RANGED_HERO_IDS.has(h.defId)) {
      this.showToast('⛰ 险峰山地仅限远程名将驻守！', 2.2);
      return false;
    }
    if (targetTile.terrain === 'water' && !targetTile.hasBridge && CAVALRY_HERO_IDS.has(h.defId)) {
      this.showToast('🌊 骑将无法移驻河流中！', 2.2);
      return false;
    }

    const oldTile = this.tiles[h.homeRow]?.[h.homeCol];
    const dstPos = this.cellCenter(row, col);

    if (targetTile.occupantKind === 'none') {
      if (oldTile) {
        oldTile.occupantKind = 'none';
        oldTile.occupantId = null;
      }
      this.vfx.burst(h.x, h.y, '#5ceeff', 10, 85, 3.5);
      h.homeRow = row;
      h.homeCol = col;
      h.row = row;
      h.col = col;
      h.x = dstPos.x;
      h.y = dstPos.y;
      h.facing = this.getPlayerDefaultFacingAtX(dstPos.x);
      targetTile.occupantKind = 'hero';
      targetTile.occupantId = h.uid;
      this.recalcHeroTileAtk(h);
      this.vfx.addWave(dstPos.x, dstPos.y, 58, '#5ceeff', 0.32);
      this.vfx.burst(dstPos.x, dstPos.y, '#8ef5ff', 12, 95, 3.5);
      this.vfx.addText(dstPos.x, dstPos.y - 30, '移形换位!', '#7cf5ff', 14);
      const swapShock = this.hasStratagem('hero_swap_shockwave');
      this.heroMoveCooldowns[h.uid] = swapShock ? 1.75 : 5.0;
      if (swapShock) {
        this.triggerHeroSwapShockwave(h, dstPos.x, dstPos.y);
      }
      this.repositionHeroUid = null;
      sound.playBuild();
      this.haptic(14);
      return true;
    }

    if (targetTile.occupantKind === 'hero' && targetTile.occupantId !== null) {
      const other = this.heroes.find((x) => x.uid === targetTile.occupantId);
      if (!other || other.uid === h.uid) {
        this.repositionHeroUid = null;
        return false;
      }
      const oldRow = h.homeRow;
      const oldCol = h.homeCol;
      const oldPos = this.cellCenter(oldRow, oldCol);

      h.homeRow = row;
      h.homeCol = col;
      h.row = row;
      h.col = col;
      h.x = dstPos.x;
      h.y = dstPos.y;
      h.facing = this.getPlayerDefaultFacingAtX(dstPos.x);

      other.homeRow = oldRow;
      other.homeCol = oldCol;
      other.row = oldRow;
      other.col = oldCol;
      other.x = oldPos.x;
      other.y = oldPos.y;
      other.facing = this.getPlayerDefaultFacingAtX(oldPos.x);

      targetTile.occupantKind = 'hero';
      targetTile.occupantId = h.uid;
      if (oldTile) {
        oldTile.occupantKind = 'hero';
        oldTile.occupantId = other.uid;
      }
      this.recalcHeroTileAtk(h);
      this.recalcHeroTileAtk(other);

      this.vfx.addWave(dstPos.x, dstPos.y, 55, '#5ceeff', 0.32);
      this.vfx.addWave(oldPos.x, oldPos.y, 55, '#ffd166', 0.32);
      this.vfx.addText(dstPos.x, dstPos.y - 30, '互换阵位!', '#7cf5ff', 14);
      const swapShock = this.hasStratagem('hero_swap_shockwave');
      this.heroMoveCooldowns[h.uid] = swapShock ? 1.75 : 5.0;
      if (swapShock) {
        this.triggerHeroSwapShockwave(h, dstPos.x, dstPos.y);
      }
      this.repositionHeroUid = null;
      sound.playBuild();
      this.haptic(16);
      return true;
    }

    return false;
  }

  private triggerHeroSwapShockwave(hero: HeroInstance, cx: number, cy: number): void {
    const radius = 145;
    const dmg = 65 + Math.round(hero.atk * 0.65);
    this.vfx.addWave(cx, cy, radius, '#5ceeff', 0.42);
    this.vfx.burst(cx, cy, '#9ef7ff', 16, 140, 4.0);
    this.vfx.addText(cx, cy - 42, '⚡ 奇兵震退·破甲!', '#7cf5ff', 15);
    this.vfx.triggerShake(3.4, 0.18);
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const dx = e.x - cx;
      const dy = e.y - cy;
      const d = Math.hypot(dx, dy);
      if (d <= radius) {
        if (!e.isBoss && !e.anchoredAtShore) {
          if (this.isRts2DMap()) {
            const nx = d > 1 ? dx / d : 1;
            const ny = d > 1 ? dy / d : 0;
            const pushed = this.clampPointToPassableWorld(e.x + nx * 56, e.y + ny * 56);
            e.x = pushed.x;
            e.y = pushed.y;
            e.row = pushed.row;
          } else {
            e.x = Math.min(this.enemyFortressX - 10, e.x + 58);
          }
        }
        e.statuses.armorBreak = Math.max(e.statuses.armorBreak, 5.0);
        this.tryInterruptChargingBoss(e, '奇兵破招');
        this.damageEnemy(e, dmg, true, '奇兵震击', '#7cf5ff', hero.uid, 'wind', true);
      }
    }
  }

  armCommanderSkill(skill: CommanderSkillId): boolean {
    if (this.outcome !== 'playing') return false;
    if (this.activeCommanderSkill === skill) {
      this.activeCommanderSkill = null;
      sound.playClick();
      return true;
    }
    const cd = this.commanderCooldowns[skill] ?? 0;
    if (cd > 0.05) {
      this.showToast(
        `${skill === 'artillery' ? '炮火齐射' : '急援先锋'} 冷却中 (${Math.ceil(cd)}s)`
      );
      return false;
    }
    this.selection = null;
    this.repositionHeroUid = null;
    this.activeCommanderSkill = skill;
    this.showToast(
      skill === 'artillery'
        ? '🔥 请点击战场任意位置召唤【炮火齐射】3×3轰炸！'
        : '🥁 请点击任意战线位置召唤【急援先锋】精锐与治疗！',
      3.0
    );
    sound.playClick();
    return true;
  }

  castCommanderSkillAt(worldX: number, worldY: number): boolean {
    const skill = this.activeCommanderSkill;
    if (!skill || this.outcome !== 'playing') return false;
    const x = Math.max(
      GRID_X + 10,
      Math.min(this.isRts2DMap() ? this.worldW - 20 : this.enemyFortressX + 26, worldX)
    );
    const y = Math.max(GRID_Y + 20, Math.min(GRID_Y + this.gridRows * CELL_H - 20, worldY));
    const cdMult = this.hasStratagem('commander_haste') ? 0.7 : 1;
    const powMult = this.hasStratagem('commander_haste') ? 1.3 : 1;

    if (skill === 'artillery') {
      this.commanderCooldowns.artillery = this.commanderMaxCd.artillery * cdMult;
      this.activeCommanderSkill = null;
      this.vfx.triggerShake(8, 0.4);
      this.vfx.triggerFlash('#ff7b3b', 0.2);
      sound.playExplosion();
      sound.playFire();
      this.haptic(28);
      this.bumpStreak(1);

      const radius = 165;
      const dmg = Math.round(190 * powMult);
      this.vfx.addWave(x, y, radius, '#ff6d2e', 0.48);
      this.vfx.addDecal(x, y + 6, 56, 'scorch', 9.0);
      this.vfx.addClickRipple(x, y, '#ff6d2e', 70, 0.4);
      for (let k = 0; k < 6; k++) {
        const ox = x + (Math.cos((k / 6) * Math.PI * 2) * 58);
        const oy = y + (Math.sin((k / 6) * Math.PI * 2) * 44);
        this.vfx.burst(ox, oy, k % 2 === 0 ? '#ff7b29' : '#ffd166', 14, 150, 4.5);
        this.vfx.addWave(ox, oy, 54, '#ff9f43', 0.32);
      }
      this.vfx.addText(x, y - 42, '🔥 统帅令 · 炮火齐射!', '#ff9b42', 17);

      // Damage enemies & apply fire (and interrupt any charging Boss inside blast!)
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        if (Math.hypot(e.x - x, e.y - y) <= radius) {
          if (e.isBoss && (e.bossChargeTimer ?? 0) > 0) {
            this.tryInterruptChargingBoss(e, '炮火破招');
          }
          const ramBonus = e.kind === 'ram' ? 1.6 : 1;
          this.damageEnemy(e, dmg * ramBonus, false, undefined, '#ff944d');
          this.applyStatus(e, 'fire', 5.5);
        }
      }
      // Ignite grass_oil tiles in 3x3 around target
      const cell = this.worldToCell(x, y);
      if (cell) {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const t = this.tiles[cell.row + dr]?.[cell.col + dc];
            if (t && t.terrain === 'grass_oil') {
              t.burningTimer = Math.max(t.burningTimer, 8.5);
            }
          }
        }
      }
      // Siege hit on Enemy Fortress & Rival Base structures if targeted near east base
      if (this.isDualBaseMode()) {
        for (const rb of [...this.rivalBuildings]) {
          if (Math.hypot(rb.x - x, rb.y - y) <= radius) {
            this.damageRivalBuilding(rb, Math.round(dmg * 1.15));
          }
        }
        for (const rh of [...this.rivalHeroes]) {
          if (Math.hypot(rh.x - x, rh.y - y) <= radius) {
            this.damageRivalHero(rh, dmg);
          }
        }
      }
      if (this.isRts2DMap() && this.bridges.length > 0) {
        for (const br of this.bridges) {
          if (Math.hypot(br.x - x, br.y - y) <= radius + 24) {
            this.damageBridge(br.id, Math.round(dmg * 1.4), 'player');
          }
        }
      }
      const hitEnemyCitadel = this.isRts2DMap()
        ? this.enemyBaseDiscovered &&
          Math.hypot(this.enemyCitadelPos.x - x, this.enemyCitadelPos.y - y) <= radius + 24
        : x >= this.enemyFortressX - 155;
      if (hitEnemyCitadel) {
        this.damageEnemyFortress(Math.round(220 * powMult));
      }
      if (isPvpMode(this.pvpMode)) {
        this.emitPvpSiegeShockwave(
          PVP_ARENA_CONFIG.commanderArtilleryShockwaveDmg,
          'commander_strike',
          '炮火齐射',
          {
            kind: 'artillery',
            title: '统帅·炮火齐射',
            normX: Math.min(1, Math.max(0, x / this.worldW)),
            row: cell?.row ?? 2,
            color: '#ff6d2e'
          }
        );
      }
      this.advanceTutorial('skill');
      return true;
    }

    if (skill === 'reinforce') {
      this.commanderCooldowns.reinforce = this.commanderMaxCd.reinforce * cdMult;
      this.activeCommanderSkill = null;
      const safe = this.clampPointToPassableWorld(x, y);
      const row = safe.row;
      const spawnX = safe.x;
      const spawnY = safe.y;
      this.spawnAllyUnit('elite', row, spawnX - 10, 2, spawnY);
      this.spawnAllyUnit('elite', row, spawnX + 18, 2, spawnY);
      this.healArea(spawnX, spawnY, 165, Math.round(165 * powMult));
      this.vfx.addWave(spawnX, spawnY, 155, '#5ce69a', 0.44);
      this.vfx.burst(spawnX, spawnY, '#ffd166', 16, 120, 4);
      this.vfx.addText(spawnX, spawnY - 32, '🥁 急援先锋 · 精锐增援!', '#7ef2a6', 16);
      sound.playDrum();
      sound.playGrain();
      this.haptic(22);
      this.advanceTutorial('skill');
      return true;
    }

    return false;
  }

  private spawnSupplyCrate(worldX?: number, worldY?: number): void {
    const cap = this.isRts2DMap() ? 6 : 2;
    if (this.crates.length >= cap) return;
    let row = Math.floor(Math.random() * this.gridRows);
    let col = this.isDualBaseMode()
      ? Math.max(2, Math.floor(this.gridCols * 0.25)) +
        Math.floor(Math.random() * Math.max(4, Math.floor(this.gridCols * 0.5)))
      : 5 + Math.floor(Math.random() * 6);
    if (worldX === undefined && worldY === undefined) {
      const minC = this.isRts2DMap()
        ? 2
        : this.isDualBaseMode()
        ? Math.max(6, Math.floor(this.gridCols * 0.34))
        : 5;
      const maxC = this.isRts2DMap()
        ? Math.max(3, this.gridCols - 3)
        : this.isDualBaseMode()
        ? Math.min(this.gridCols - 7, Math.floor(this.gridCols * 0.66))
        : 10;
      const validCells: Array<{ row: number; col: number }> = [];
      for (let r = 0; r < this.gridRows; r++) {
        for (let c = minC; c <= maxC; c++) {
          const t = this.tiles[r]?.[c];
          if (t && t.playable !== false && t.terrain !== 'mountain' && (t.terrain !== 'water' || t.hasBridge)) {
            validCells.push({ row: r, col: c });
          }
        }
      }
      if (validCells.length > 0) {
        const picked = validCells[Math.floor(Math.random() * validCells.length)];
        row = picked.row;
        col = picked.col;
      }
    }
    const center = this.cellCenter(row, col);
    const x =
      worldX !== undefined
        ? Math.max(GRID_X + 40, Math.min(this.worldW - 40, worldX))
        : center.x;
    const targetY =
      worldY !== undefined
        ? Math.max(GRID_Y + 30, Math.min(GRID_Y + this.gridRows * CELL_H - 30, worldY))
        : center.y;
    const kind: 'resources' | 'combo' = Math.random() < 0.65 ? 'resources' : 'combo';
    this.crates.push({
      uid: this.nextUid++,
      x,
      y: Math.max(GRID_Y, targetY - 56),
      targetY,
      age: 0,
      maxAge: 18,
      kind,
      collected: false
    });
    this.showToast('📦 中线空投【军需宝箱】！点击拾取粮铁或合体战意！', 2.4);
  }

  private collectCrate(crate: SupplyCrate): void {
    if (crate.collected) return;
    crate.collected = true;
    sound.playCombo();
    this.haptic(18);
    this.vfx.addWave(crate.x, crate.y, 75, '#ffd166', 0.35);
    this.vfx.burst(crate.x, crate.y, '#ffe066', 18, 130, 4);
    if (crate.kind === 'resources') {
      this.grain += 65;
      this.iron += 25;
      this.vfx.addText(crate.x, crate.y - 24, '📦 军需补给 +65粮 / +25铁!', '#ffe066', 15);
    } else {
      this.gainComboEnergy(22);
      this.vfx.addText(crate.x, crate.y - 24, '📦 战意鼓舞 +22% 合体战意!', '#ff9f43', 15);
    }
  }

  /**
   * Sweeps nearby Supply Crates and Grain/Iron Orbs along a touch drag path (used by portrait/mobile touch sweep).
   * Returns total number of items collected.
   */
  sweepOrbsAndCratesNear(worldX: number, worldY: number, radius = 76): number {
    const rSq = radius * radius;
    let count = 0;
    for (const crate of this.crates) {
      if (crate.collected) continue;
      const dx = crate.x - worldX;
      const dy = crate.y - worldY;
      if (dx * dx + dy * dy <= rSq) {
        this.collectCrate(crate);
        count++;
      }
    }
    for (const orb of this.orbs) {
      if (orb.flying || orb.collected) continue;
      const dx = orb.x - worldX;
      const dy = orb.y - worldY;
      if (dx * dx + dy * dy <= rSq) {
        this.collectOrb(orb, true);
        count++;
      }
    }
    if (count > 0) this.haptic(8);
    return count;
  }

  handleCanvasClick(x: number, y: number, keepSelection = false): boolean {
    // 0. Check Supply Crates first (high-priority juicy mid-map pickup!)
    for (const crate of this.crates) {
      if (!crate.collected && Math.hypot(crate.x - x, crate.y - y) <= 44) {
        this.collectCrate(crate);
        return true;
      }
    }

    // 1. Check Resource Orbs (sweeps nearby orbs within 105px for juicy multi-collect with +20% manual bonus!)
    let sweptAny = false;
    for (const orb of this.orbs) {
      if (!orb.flying && !orb.collected && Math.hypot(orb.x - x, orb.y - y) <= 34) {
        sweptAny = true;
        break;
      }
    }
    if (sweptAny) {
      for (const orb of this.orbs) {
        if (!orb.flying && !orb.collected && Math.hypot(orb.x - x, orb.y - y) <= 105) {
          this.collectOrb(orb, true);
        }
      }
      this.haptic(10);
      return true;
    }

    // 1b. Active Commander Tactical Skill click-to-aim!
    if (this.activeCommanderSkill) {
      return this.castCommanderSkillAt(x, y);
    }

    // 1b2. Active RTS Attack-Move click-to-order!
    if (this.attackMoveArmed) {
      const res = this.issueArmyTargetOrder(x, y);
      return res.kind !== 'none';
    }

    // 1c. Intuitive 1-click on a wounded hero's overhead `➕ 需医治` badge triggers instant military medic heal!
    if (!this.selection && this.repositionHeroUid === null) {
      for (const h of this.heroes) {
        if (
          h.hp > 0 &&
          h.hp <= h.maxHp * 0.45 &&
          Math.abs(x - h.x) <= 42 &&
          y >= h.y - 98 &&
          y <= h.y - 40
        ) {
          this.inspect = { kind: 'hero', uid: h.uid };
          this.selectedHeroUids = new Set([h.uid]);
          this.healHero(h.uid);
          return true;
        }
      }
    }

    const cell = this.worldToCell(x, y);
    if (!cell) {
      if (!this.selection && this.repositionHeroUid === null && !this.activeCommanderSkill) {
        for (const e of this.enemies) {
          if (e.hp > 0 && Math.hypot(e.x - x, e.y - y) <= (e.isBoss ? 50 : 34)) {
            this.setFocusEnemy(e.uid);
            return true;
          }
        }
      }
      this.selection = null;
      this.repositionHeroUid = null;
      return false;
    }

    // 1c. Active Rally Banner Placement click!
    if (this.rallyPlacementClass !== null) {
      return this.placeRallyAtCell(cell.row, cell.col);
    }

    // 1d. Active Hero Reposition / Swap click!
    if (this.repositionHeroUid !== null) {
      return this.executeReposition(cell.row, cell.col);
    }

    // 2. If placement tool is selected, try to place on empty cell
    if (this.selection) {
      const tile = this.tiles[cell.row][cell.col];
      if (tile.occupantKind === 'none') {
        return this.placeOnTile(cell.row, cell.col, keepSelection);
      }
    }

    // 2b. Click on an unreclaimed Development Mode wasteland plot -> Reclaim immediately!
    const clickedTile = this.tiles[cell.row]?.[cell.col];
    if (clickedTile?.wasteland && clickedTile.occupantKind === 'none') {
      return this.reclaimWasteland(cell.row, cell.col);
    }

    // 3. Otherwise inspect existing hero, select soldier (in 2D RTS), toggle enemy focus target, or inspect building
    for (const h of this.heroes) {
      if (Math.hypot(h.x - x, h.y - y) <= 34) {
        this.inspect = { kind: 'hero', uid: h.uid };
        this.selectedHeroUids = new Set([h.uid]);
        this.selectedAllyUids.clear();
        this.selection = null;
        sound.playClick();
        sound.playHeroVoice(h.defId);
        return true;
      }
    }

    // 3a. In 2D RTS Development Mode, clicking a friendly soldier selects it cleanly!
    if (this.isRts2DMap() && !this.selection && this.repositionHeroUid === null && !this.activeCommanderSkill) {
      const clickedAlly = this.getAllyAtWorld(x, y);
      if (clickedAlly) {
        this.selectSingleAlly(clickedAlly.uid, false);
        return true;
      }
    }

    // 3b. Click on any live enemy (no placement/reposition/skill active) -> Toggle 🎯 Full-Army Focus Target!
    if (!this.selection && this.repositionHeroUid === null && !this.activeCommanderSkill) {
      let closestEnemy: EnemyInstance | null = null;
      let closestDist = Infinity;
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        if (this.isFogActive() && this.getFogAtWorld(e.x, e.y) < 2) continue;
        const hitR = e.isBoss ? 48 : 34;
        const d = Math.hypot(e.x - x, e.y - y);
        if (d <= hitR && d < closestDist) {
          closestDist = d;
          closestEnemy = e;
        }
      }
      if (closestEnemy) {
        this.setFocusEnemy(closestEnemy.uid);
        return true;
      }
    }

    // 3c. In 2D RTS Development Mode, clicking a visible bridge selects it for inspection (Repair / Destroy)!
    if (this.isRts2DMap() && !this.selection && this.repositionHeroUid === null && !this.activeCommanderSkill) {
      const clickedBridge = this.getBridgeAtWorld(x, y, 42);
      if (
        clickedBridge &&
        (!this.isFogActive() || this.getFogAtCell(clickedBridge.row, clickedBridge.col) >= 1)
      ) {
        this.inspect = { kind: 'bridge', id: clickedBridge.id };
        this.selectedHeroUids.clear();
        this.selectedAllyUids.clear();
        sound.playClick();
        return true;
      }
    }

    const tile = this.tiles[cell.row][cell.col];
    if (tile.occupantKind === 'building' && tile.occupantId !== null) {
      this.inspect = { kind: 'building', uid: tile.occupantId };
      this.selectedHeroUids.clear();
      this.selectedAllyUids.clear();
      this.selection = null;
      sound.playClick();
      return true;
    }
    if (tile.occupantKind === 'hero' && tile.occupantId !== null) {
      this.inspect = { kind: 'hero', uid: tile.occupantId };
      this.selectedHeroUids = new Set([tile.occupantId]);
      this.selectedAllyUids.clear();
      this.selection = null;
      sound.playClick();
      const clickedHero = this.heroes.find((h) => h.uid === tile.occupantId);
      if (clickedHero) sound.playHeroVoice(clickedHero.defId);
      return true;
    }

    this.inspect = null;
    this.selectedHeroUids.clear();
    this.selectedAllyUids.clear();
    return false;
  }

  upgradeBuilding(uid: number): boolean {
    const check = this.canUpgradeBuilding(uid);
    if (!check.ok || !check.cost) {
      if (check.reason) {
        const hasBadge = check.reason.startsWith('⛺') || check.reason.startsWith('👷');
        this.showToast(check.needsArtisan && !hasBadge ? `👷 ${check.reason}` : check.reason, 2.6);
      }
      return false;
    }
    const b = this.buildings.find((x) => x.uid === uid);
    if (!b) return false;

    const cost = check.cost;
    // Pick nearest assignable artisan ('idle' or 'returning')
    let chosen: ArtisanWorker | null = null;
    let bestDist = Infinity;
    for (const a of this.artisans) {
      if (a.state === 'idle' || a.state === 'returning') {
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < bestDist) {
          bestDist = d;
          chosen = a;
        }
      }
    }
    if (!chosen) {
      this.showToast('👷 工匠忙碌中，点击【+雇工】或稍候！', 2.4);
      return false;
    }

    this.grain -= cost.grain;
    this.iron -= cost.iron;
    this.spendCoins(cost.coins);
    b.totalSpentGrain += cost.grain;
    b.totalSpentIron += cost.iron;

    chosen.state = 'walking_to';
    chosen.targetBuildingUid = b.uid;
    b.assignedArtisanUid = chosen.uid;
    b.upgradeTargetLevel = cost.toLevel;
    b.upgradeDuration = cost.craftTimeSec;
    b.upgradeProgress = 0.01;

    this.vfx.burst(b.x, b.y, '#ffd166', 8, 70, 3);
    this.vfx.addText(
      b.x,
      b.y - 30,
      `👷 工匠赴工 → Lv.${cost.toLevel} ${cost.nextSpec.title}`,
      '#ffe08a',
      13
    );
    sound.playBuild();
    this.advanceTutorial('upgrade');
    return true;
  }

  private completeBuildingUpgrade(b: BuildingInstance): void {
    const nextLv = b.upgradeTargetLevel;
    if (!nextLv) return;
    b.level = nextLv;
    b.upgradeProgress = 0;
    b.upgradeDuration = undefined;
    b.upgradeTargetLevel = undefined;
    b.assignedArtisanUid = null;

    const spec = getBuildingTierSpec(b.defId, b.level);
    const hpBonus = this.hasStratagem('fortress_repair') ? 1.2 : 1;
    const newMax = Math.round(spec.maxHp * hpBonus);
    const delta = newMax - b.maxHp;
    b.maxHp = newMax;
    b.hp = Math.min(b.maxHp, b.hp + Math.max(100, delta));

    this.vfx.addWave(b.x, b.y, 92, spec.accentColor, 0.45);
    this.vfx.burst(b.x, b.y, '#ffd166', 18, 125, 4.2);
    this.vfx.addText(b.x, b.y - 34, `✨ 进阶 Lv.${b.level} · ${spec.title}！`, '#ffe066', 15);
    this.logEvent('dev', `🔨 设施进阶【Lv.${b.level} ${spec.title}】(${spec.outputBadge})！`);
    sound.playUpgrade();
    this.haptic(16);
  }

  private releaseBuildingArtisan(b: BuildingInstance): void {
    if (b.assignedArtisanUid == null) return;
    const art = this.artisans.find((a) => a.uid === b.assignedArtisanUid);
    if (art && art.targetBuildingUid === b.uid) {
      art.targetBuildingUid = null;
      art.state = 'returning';
    }
    b.assignedArtisanUid = null;
    b.upgradeProgress = 0;
    b.upgradeTargetLevel = undefined;
  }

  repairBuilding(uid: number): boolean {
    const b = this.buildings.find((x) => x.uid === uid);
    if (!b || b.hp >= b.maxHp) return false;
    const missing = b.maxHp - b.hp;
    const cost = Math.max(10, Math.round(missing * 0.08));
    if (this.grain < cost) {
      this.showToast(`修理需要 ${cost} 粮草！`);
      return false;
    }
    this.grain -= cost;
    b.hp = b.maxHp;
    this.vfx.burst(b.x, b.y, '#64df85', 8, 70, 3.5);
    this.vfx.addText(b.x, b.y - 28, '已修缮', '#64df85', 14);
    sound.playBuild();
    return true;
  }

  sellBuilding(uid: number): boolean {
    const idx = this.buildings.findIndex((x) => x.uid === uid);
    if (idx === -1) return false;
    const b = this.buildings[idx];
    this.releaseBuildingArtisan(b);
    const refundG = Math.round(b.totalSpentGrain * 0.7);
    const refundI = Math.round(b.totalSpentIron * 0.7);
    this.grain += refundG;
    this.iron += refundI;
    const tile = this.tiles[b.row]?.[b.col];
    if (tile) {
      tile.occupantKind = 'none';
      tile.occupantId = null;
    }
    this.buildings.splice(idx, 1);
    if (this.inspect?.kind === 'building' && this.inspect.uid === uid) {
      this.inspect = null;
    }
    this.vfx.addText(b.x, b.y - 24, `变卖 +${refundG}粮/+${refundI}铁`, '#ffd166', 13);
    sound.playGrain();
    if (b.defId === 'barracks' && this.isBarracksRequiredForEngineers()) {
      this.refreshArtisanHomeAnchors();
      if (!this.hasPlayerBarracks()) {
        const msg = '⚠ 行军兵营全毁！工程兵升阶与斥候/密探/军犬招募已暂停，重建兵营后恢复！';
        this.showToast(msg, 3.2);
        this.logEvent('dev', msg);
      }
    }
    return true;
  }

  toggleHeroStance(uid: number): boolean {
    const h = this.heroes.find((x) => x.uid === uid);
    if (!h) return false;
    h.stance = h.stance === 'guard' ? 'assault' : 'guard';
    const label = h.stance === 'guard' ? '【固守】' : '【突击】';
    this.vfx.addText(h.x, h.y - 34, label, h.stance === 'guard' ? '#6cc4ff' : '#ff6b6b', 14);
    this.vfx.burst(h.x, h.y, h.stance === 'guard' ? '#6cc4ff' : '#ff6b6b', 8, 70, 3);
    sound.playClick();
    this.haptic(12);
    this.onActionEvent?.('stance');
    return true;
  }

  toggleHeroAutoSkill(uid: number): boolean {
    const h = this.heroes.find((x) => x.uid === uid);
    if (!h) return false;
    h.autoSkill = !h.autoSkill;
    sound.playClick();
    return true;
  }

  retreatHero(uid: number): boolean {
    const idx = this.heroes.findIndex((x) => x.uid === uid);
    if (idx === -1) return false;
    const h = this.heroes[idx];
    const def = HERO_DEFS[h.defId];
    const refG = Math.round(h.totalSpentGrain * 0.5);
    const refI = Math.round(h.totalSpentIron * 0.5);
    this.grain += refG;
    this.iron += refI;
    this.heroCooldowns[h.defId] = 8;
    const tile = this.tiles[h.homeRow]?.[h.homeCol];
    if (tile) {
      tile.occupantKind = 'none';
      tile.occupantId = null;
    }
    this.heroes.splice(idx, 1);
    if (this.inspect?.kind === 'hero' && this.inspect.uid === uid) {
      this.inspect = null;
    }
    this.vfx.addText(h.x, h.y - 28, `${def.name}撤退 +${refG}粮/+${refI}铁`, '#ffd166', 13);
    sound.playClick();
    this.recheckHeroMaxHpBonuses();
    return true;
  }

  triggerHeroSkill(uid: number): boolean {
    const h = this.heroes.find((x) => x.uid === uid);
    if (!h || h.rage < 100) return false;
    h.rage = 0;
    h.skillAnimTimer = 0.6;
    const def = HERO_DEFS[h.defId];
    const skillMult = this.hasStratagem('hero_rage') ? 1.25 : 1;
    this.gainComboEnergy(14);
    this.bumpStreak(1);
    this.vfx.addText(h.x, h.y - 42, `${def.name}·${def.skillName}!`, def.accentColor, 16);
    this.vfx.addWave(h.x, h.y, 120, def.accentColor, 0.4);
    this.logEvent('combat', `⚡ 名将【${def.name}】施放绝技「${def.skillName}」！`);

    const prevSource = this.activeHeroSourceUid;
    const prevProjLen = this.projectiles.length;
    this.activeHeroSourceUid = h.uid;
    // Rule (a): Immediately face the hero's nearest visible combat threat before casting ANY active skill!
    const skillThreat =
      this.findNearestEnemy(h.x, h.y, 760, this.gridRows) ??
      (this.isDualBaseMode()
        ? this.rivalHeroes.find((rh) => rh.hp > 0 && Math.hypot(rh.x - h.x, rh.y - h.y) <= 640) ??
          this.rivalBuildings.find((rb) => rb.hp > 0 && Math.hypot(rb.x - h.x, rb.y - h.y) <= 640) ??
          (this.isRts2DMap() &&
          this.enemySovereign &&
          this.enemySovereign.status !== 'captured' &&
          (this.enemyBaseDiscovered || this.getFogAtWorld(this.enemySovereign.x, this.enemySovereign.y) >= 2)
            ? this.enemySovereign
            : this.isRts2DMap() && this.enemyBaseDiscovered
            ? this.enemyCitadelPos
            : null)
        : null);
    if (skillThreat) {
      this.faceCombatTarget(h, skillThreat.x);
    }
    try {
    switch (h.defId) {
      case 'liubei': {
        sound.playGrain();
        this.healArea(h.x, h.y, 155, Math.round(240 * skillMult));
        this.spawnAllyUnit('elite', h.row, h.x + h.facing * 25, undefined, this.isRts2DMap() ? h.y - 16 : undefined);
        this.spawnAllyUnit(
          'elite',
          Math.min(this.gridRows - 1, h.row + 1),
          h.x + h.facing * 15,
          undefined,
          this.isRts2DMap() ? h.y + 18 : undefined
        );
        break;
      }
      case 'guanyu': {
        sound.playWater();
        this.vfx.triggerShake(4, 0.2);
        const gTarget = this.findNearestEnemy(h.x, h.y, 480, this.gridRows);
        if (gTarget) {
          this.faceCombatTarget(h, gTarget.x);
        } else if (this.isRts2DMap() && this.enemyBaseDiscovered) {
          this.faceCombatTarget(h, this.enemyCitadelPos.x);
        }
        const gAng = gTarget
          ? Math.atan2(gTarget.y - h.y, gTarget.x - h.x)
          : this.isRts2DMap() && this.enemyBaseDiscovered
          ? Math.atan2(this.enemyCitadelPos.y - h.y, this.enemyCitadelPos.x - h.x)
          : h.facing < 0
          ? Math.PI
          : 0;
        this.spawnProjectile({
          uid: this.nextUid++,
          fromEnemy: false,
          kind: 'water_wave',
          row: h.row,
          x: h.x + Math.cos(gAng) * 18,
          y: h.y + Math.sin(gAng) * 14,
          vx: Math.cos(gAng) * 380,
          vy: Math.sin(gAng) * 380,
          dmg: Math.round(170 * skillMult),
          splashRadius: 65,
          pierce: 99,
          applyStatus: 'water',
          siegeMult: 1.15,
          life: 1.0,
          color: '#3ec9ff'
        });
        // Also apply armorBreak along 3 tiles ahead in cone
        for (const e of this.enemies) {
          const hitCone = this.isRts2DMap()
            ? Math.hypot(e.x - h.x, e.y - h.y) <= 320
            : Math.abs(e.row - h.row) <= 1 && e.x >= h.x - 30 && e.x <= h.x + 330;
          if (hitCone) {
            e.statuses.armorBreak = Math.max(e.statuses.armorBreak, 6);
          }
        }
        break;
      }
      case 'zhangfei': {
        sound.playDrum();
        this.vfx.triggerShake(7, 0.3);
        for (const e of this.enemies) {
          const inRoar = this.isRts2DMap()
            ? Math.hypot(e.x - h.x, e.y - h.y) <= 320
            : Math.abs(e.row - h.row) <= 1 && e.x >= h.x - 60 && e.x <= h.x + 360;
          if (inRoar) {
            if (this.isRts2DMap()) {
              const pushD = e.isBoss ? 28 : 72;
              const ang = Math.atan2(e.y - h.y, e.x - h.x);
              const nx = e.x + Math.cos(ang) * pushD;
              const ny = e.y + Math.sin(ang) * pushD;
              const nc = this.worldToCell(nx, ny);
              if (nc && this.isCellPassableForGround(nc.row, nc.col)) {
                e.x = nx;
                e.y = ny;
                e.row = nc.row;
              }
            } else {
              e.x = Math.min(this.enemyFortressX - 8, e.x + (e.isBoss ? 36 : 90));
            }
            e.stunTimer = Math.max(e.stunTimer, 1.8);
            this.damageEnemy(e, Math.round(115 * skillMult), true);
            this.applyStatus(e, 'lightning', 6);
          }
        }
        break;
      }
      case 'zhugeliang': {
        sound.playWater();
        this.vfx.showBanner('七星借东风', '东风席卷全阵，引爆风系连携！', '#88e0ff', 1.4);
        this.vfx.triggerShake(4, 0.25);
        for (const e of this.enemies) {
          if (this.isRts2DMap()) {
            const pushD = e.isBoss ? 28 : 68;
            const ang = Math.atan2(e.y - this.playerCitadelPos.y, e.x - this.playerCitadelPos.x);
            const nx = e.x + Math.cos(ang) * pushD;
            const ny = e.y + Math.sin(ang) * pushD;
            const nc = this.worldToCell(nx, ny);
            if (nc && this.isCellPassableForGround(nc.row, nc.col)) {
              e.x = nx;
              e.y = ny;
              e.row = nc.row;
            }
          } else {
            e.x = Math.min(this.enemyFortressX - 8, e.x + (e.isBoss ? 35 : 85));
          }
          this.damageEnemy(e, Math.round(90 * skillMult), true);
          this.applyStatus(e, 'wind', 6.5);
        }
        break;
      }
      case 'zhouyu': {
        sound.playFire();
        this.vfx.triggerShake(5, 0.25);
        const zTarget = this.findNearestEnemy(h.x, h.y, 760, this.gridRows);
        if (zTarget) {
          this.faceCombatTarget(h, zTarget.x);
        } else if (this.isRts2DMap() && this.enemyBaseDiscovered) {
          this.faceCombatTarget(h, this.enemyCitadelPos.x);
        }
        const targetRow = zTarget ? zTarget.row : h.row;
        const zAng = zTarget
          ? Math.atan2(zTarget.y - h.y, zTarget.x - h.x)
          : this.isRts2DMap() && this.enemyBaseDiscovered
          ? Math.atan2(this.enemyCitadelPos.y - h.y, this.enemyCitadelPos.x - h.x)
          : h.facing < 0
          ? Math.PI
          : 0;
        const waterStartX = !this.isRts2DMap() && h.facing > 0 ? this.findWaterLaunchX(h.row, h.x + 20) : null;
        const useBoat = waterStartX !== null;
        this.spawnProjectile({
          uid: this.nextUid++,
          fromEnemy: false,
          kind: useBoat ? 'fireboat' : 'flame_wave',
          row: useBoat ? h.row : targetRow,
          x: useBoat ? waterStartX : h.x + Math.cos(zAng) * 20,
          y: h.y + (useBoat ? 0 : Math.sin(zAng) * 14),
          vx: Math.cos(useBoat ? 0 : zAng) * 360,
          vy: Math.sin(useBoat ? 0 : zAng) * 360,
          dmg: Math.round(190 * skillMult),
          splashRadius: 72,
          pierce: 99,
          applyStatus: 'fire',
          sourceHeroUid: h.uid,
          siegeMult: 1.5,
          life: 5.2,
          color: '#ff6622'
        });
        break;
      }
      case 'zhaoyun': {
        sound.playSlash();
        h.invulnTimer = 2.0;
        h.dashTimer = 1.4;
        this.vfx.triggerShake(5, 0.22);
        for (const e of this.enemies) {
          const hitDash = this.isRts2DMap()
            ? Math.hypot(e.x - h.x, e.y - h.y) <= 300
            : e.row === h.row && e.x >= h.x - 40;
          if (hitDash) {
            e.statuses.armorBreak = Math.max(e.statuses.armorBreak, 6);
            this.damageEnemy(e, Math.round(230 * skillMult), true, '七进七出!', '#79d8ff');
          }
        }
        if (!this.isRts2DMap() || this.enemyBaseDiscovered) {
          this.damageEnemyFortress(Math.round(110 * skillMult));
        }
        break;
      }
      case 'caocao': {
        sound.playCombo();
        this.frenzyTimer = 6.0;
        this.vfx.showBanner('挟天子令诸侯', '全军狂热6秒，三路精兵齐出！', '#ffd452', 1.5);
        const rows = [Math.max(0, h.row - 1), h.row, Math.min(this.gridRows - 1, h.row + 1)];
        rows.forEach((r, idx) => {
          this.spawnAllyUnit(
            'elite',
            r,
            h.x + h.facing * 25,
            undefined,
            this.isRts2DMap() ? h.y + (idx - 1) * 24 : undefined
          );
        });
        break;
      }
      case 'guojia': {
        sound.playLightning();
        this.vfx.triggerShake(5, 0.25);
        const gjTarget = this.findNearestEnemy(h.x, h.y, 520, this.gridRows);
        if (gjTarget) {
          this.faceCombatTarget(h, gjTarget.x);
        }
        const cx = gjTarget
          ? gjTarget.x
          : this.isRts2DMap()
          ? h.x + h.facing * 180
          : Math.max(GRID_X + 60, Math.min(this.enemyFortressX - 110, h.x + h.facing * 260));
        const cy = gjTarget ? gjTarget.y : h.y;
        this.vfx.addWave(cx, cy, 190, '#7cf5e6', 0.45);
        for (const e of this.enemies) {
          if (Math.hypot(e.x - cx, e.y - cy) <= 210) {
            this.damageEnemy(e, Math.round(125 * skillMult), true);
            this.applyStatus(e, 'water', 6);
            this.applyStatus(e, 'lightning', 6);
          }
        }
        break;
      }
      case 'lubu': {
        sound.playExplosion();
        sound.playFire();
        this.vfx.triggerShake(8, 0.35);
        const waveX = h.x + h.facing * (this.isRts2DMap() ? 45 : 90);
        this.vfx.addWave(waveX, h.y, 210, '#ff4238', 0.48);
        this.vfx.addSlash(h.x + h.facing * 45, h.y - 6, 95, h.facing < 0 ? Math.PI : 0, '#ff5238', 0.3);
        const yingxiong = this.isComboPassiveActive('yingxiong');
        let totalDealt = 0;
        for (const e of this.enemies) {
          const hitLb = this.isRts2DMap()
            ? Math.hypot(e.x - h.x, e.y - h.y) <= 340
            : Math.abs(e.row - h.row) <= 1 && e.x >= h.x - 55 && e.x <= h.x + 390;
          if (hitLb) {
            const dmg = Math.round(265 * skillMult * (yingxiong ? 1.3 : 1));
            e.statuses.armorBreak = Math.max(e.statuses.armorBreak, 6.5);
            this.damageEnemy(e, dmg, true, '天下无双!', '#ff5238');
            this.applyStatus(e, 'fire', 6.5);
            totalDealt += dmg;
          }
        }
        if (yingxiong && totalDealt > 0) {
          h.hp = Math.min(h.maxHp, h.hp + Math.round(totalDealt * 0.12));
        }
        const nearFort = this.isRts2DMap()
          ? this.enemyBaseDiscovered &&
            Math.hypot(this.enemyCitadelPos.x - h.x, this.enemyCitadelPos.y - h.y) <= 360
          : this.enemyFortressX - h.x <= 360;
        if (nearFort) {
          this.damageEnemyFortress(Math.round(180 * skillMult));
        }
        break;
      }
      case 'diaochan': {
        sound.playWater();
        const charmDur = (this.isComboPassiveActive('yingxiong') ? 3.8 : 2.8);
        this.vfx.addWave(h.x + h.facing * 90, h.y, 240, '#ff85c0', 0.5);
        this.vfx.burst(h.x + h.facing * 80, h.y, '#ffb3d9', 22, 130, 4);
        this.healArea(
          this.worldW / 2,
          this.worldHeight / 2,
          Math.max(this.worldW, this.worldHeight),
          Math.round(170 * skillMult)
        );
        for (const e of this.enemies) {
          const hitDc = this.isRts2DMap()
            ? Math.hypot(e.x - h.x, e.y - h.y) <= 380
            : Math.abs(e.row - h.row) <= 1 && e.x >= h.x - 120;
          if (hitDc) {
            this.damageEnemy(e, Math.round(95 * skillMult), true, '倾国魅惑!', '#ff9ad0');
            this.applyStatus(e, 'charm', charmDur);
            this.applyStatus(e, 'wind', 6.0);
          }
        }
        break;
      }
      case 'huangzhong': {
        sound.playArrow();
        sound.playFire();
        this.vfx.triggerShake(5, 0.25);
        // Lock onto highest-HP visible enemy ANYWHERE across the war map!
        let sniperTarget: EnemyInstance | null = null;
        for (const e of this.enemies) {
          if (e.hp > 0 && (!this.isFogActive() || this.getFogAtWorld(e.x, e.y) >= 1)) {
            if (!sniperTarget || e.hp > sniperTarget.hp) {
              sniperTarget = e;
            }
          }
        }
        const tx = sniperTarget
          ? sniperTarget.x
          : this.isRts2DMap()
          ? this.enemyBaseDiscovered
            ? this.enemyCitadelPos.x
            : h.x + h.facing * 360
          : this.enemyFortressX + 18;
        const ty = sniperTarget
          ? sniperTarget.y
          : this.isRts2DMap() && this.enemyBaseDiscovered
          ? this.enemyCitadelPos.y
          : h.y;
        this.faceCombatTarget(h, tx);
        const ang = Math.atan2(ty - h.y, tx - h.x);
        this.spawnProjectile({
          uid: this.nextUid++,
          fromEnemy: false,
          kind: 'meteor_arrow',
          row: sniperTarget ? sniperTarget.row : h.row,
          x: h.x + Math.cos(ang) * 20,
          y: h.y - 12 + Math.sin(ang) * 14,
          vx: Math.cos(ang) * 760,
          vy: Math.sin(ang) * 760,
          dmg: Math.round(380 * skillMult),
          splashRadius: 95,
          pierce: 1,
          applyStatus: 'fire',
          extraStatus: 'armorBreak',
          siegeMult: 1.5,
          life: 3.2,
          color: '#ffd452'
        });
        break;
      }
      case 'sunshangxiang': {
        sound.playLightning();
        const lanes = [Math.max(0, h.row - 1), h.row, Math.min(this.gridRows - 1, h.row + 1)];
        const ssxTarget = this.findNearestEnemy(h.x, h.y, 620, this.gridRows);
        if (ssxTarget) {
          this.faceCombatTarget(h, ssxTarget.x);
        } else if (this.isRts2DMap() && this.enemyBaseDiscovered) {
          this.faceCombatTarget(h, this.enemyCitadelPos.x);
        }
        const baseAng = ssxTarget
          ? Math.atan2(ssxTarget.y - h.y, ssxTarget.x - h.x)
          : this.isRts2DMap() && this.enemyBaseDiscovered
          ? Math.atan2(this.enemyCitadelPos.y - h.y, this.enemyCitadelPos.x - h.x)
          : h.facing < 0
          ? Math.PI
          : 0;
        for (let k = 0; k < 5; k++) {
          const r = lanes[k % lanes.length];
          const ly = GRID_Y + r * CELL_H + CELL_H / 2 + (k - 2) * 8;
          const a = baseAng + (k - 2) * 0.14;
          this.spawnProjectile({
            uid: this.nextUid++,
            fromEnemy: false,
            kind: 'chakram',
            row: r,
            x: h.x + Math.cos(a) * 16,
            y: h.y - 6 + Math.sin(a) * 12,
            vx: this.isRts2DMap() || ssxTarget ? Math.cos(a) * 520 : h.facing * 500,
            vy: this.isRts2DMap() || ssxTarget ? Math.sin(a) * 520 : (ly - h.y) * 1.1,
            dmg: Math.round(105 * skillMult),
            splashRadius: 0,
            pierce: 1,
            bouncesLeft: 3,
            applyStatus: 'lightning',
            siegeMult: 1.0,
            life: 2.8,
            color: '#ffd166'
          });
        }
        break;
      }
    }
    } finally {
      for (let i = prevProjLen; i < this.projectiles.length; i++) {
        if (!this.projectiles[i].fromEnemy && this.projectiles[i].sourceHeroUid === undefined) {
          this.projectiles[i].sourceHeroUid = h.uid;
        }
      }
      this.activeHeroSourceUid = prevSource;
    }
    // Hero Ultimates within range (or global tactical ults) counter-interrupt a charging Boss!
    const isGlobalUlt = h.defId === 'zhugeliang' || h.defId === 'liubei' || h.defId === 'caocao' || h.defId === 'huangzhong';
    for (const e of this.enemies) {
      if (
        e.isBoss &&
        e.hp > 0 &&
        (e.bossChargeTimer ?? 0) > 0 &&
        (isGlobalUlt || Math.hypot(e.x - h.x, e.y - h.y) <= 380)
      ) {
        this.tryInterruptChargingBoss(e, `${HERO_DEFS[h.defId].name}绝技破招`);
      }
    }
    return true;
  }

  triggerComboUltimate(comboId: ComboId): boolean {
    if (this.comboEnergy < 100) {
      this.showToast('合体战意尚未攒满 100%！');
      return false;
    }
    if (!this.isComboFullActive(comboId)) {
      this.showToast('组合武将未全部上阵！');
      return false;
    }

    this.comboEnergy = 0;
    this.totalCombosUsed++;
    this.stageCombosTriggered++;
    this.triggerHitStop(0.075);
    this.unlockAchievementId('combo_debut');
    if (saveStore.data.totals.combos + this.totalCombosUsed >= 10) {
      this.unlockAchievementId('combo_virtuoso');
    }
    sound.playCombo();
    this.haptic(35);
    this.vfx.triggerShake(9, 0.45);
    const techBonus = this.techLevel === 3 ? 1.25 : 1;
    const stratBonus = this.hasStratagem('combo_charge') ? 1.25 : 1;
    const mult = techBonus * stratBonus;

    const def = COMBO_DEFS.find((c) => c.id === comboId)!;
    // Orient participating combo heroes toward their nearest combat target before combo VFX!
    for (const ch of this.heroes) {
      if (ch.hp > 0 && def.heroes.includes(ch.defId)) {
        const ct = this.findNearestEnemy(ch.x, ch.y, 760, this.gridRows);
        if (ct) {
          this.faceCombatTarget(ch, ct.x);
        } else {
          ch.facing = this.getPlayerDefaultFacingAtX(ch.x);
        }
      }
    }
    this.vfx.triggerFlash(def.color, 0.32);
    this.vfx.showBanner(`合体技 · ${def.ultName}`, def.ultDesc, def.color, 2.3);
    const leadVoiceHero = this.heroes.find((h) => h.hp > 0 && def.heroes.includes(h.defId));
    if (leadVoiceHero) {
      sound.playHeroVoice(leadVoiceHero.defId);
    }
    this.logEvent('combo', `🌟 释放合体技【${def.name} · ${def.ultName}】！`);
    this.bumpStreak(2);
    // Any full-screen Combo Ultimate counter-interrupts charging Bosses!
    for (const e of this.enemies) {
      if (e.isBoss && e.hp > 0 && (e.bossChargeTimer ?? 0) > 0) {
        this.tryInterruptChargingBoss(e, '合体破招');
      }
    }
    this.advanceTutorial('combo');
    this.onActionEvent?.('combo');
    if (isPvpMode(this.pvpMode)) {
      const strikeKind: CommanderStrikeKind =
        comboId === 'yingxiong'
          ? 'combo_yingxiong'
          : comboId === 'wuhu'
          ? 'combo_wuhu'
          : comboId === 'jiangdong'
          ? 'combo_jiangdong'
          : 'combo_generic';
      this.emitPvpSiegeShockwave(PVP_ARENA_CONFIG.comboShockwaveDmg, 'combo_ult', def.ultName, {
        kind: strikeKind,
        title: `合体技·${def.ultName}`,
        color: def.color
      });
    }

    switch (comboId) {
      case 'taoyuan': {
        this.taoyuanInvulnTimer = 3.2;
        this.healArea(
          this.worldW / 2,
          this.worldHeight / 2,
          Math.max(this.worldW, this.worldHeight),
          Math.round(300 * mult)
        );
        for (const e of this.enemies) {
          e.stunTimer = Math.max(e.stunTimer, 2.2);
          if (!this.isRts2DMap()) {
            e.x = Math.min(this.enemyFortressX - 8, e.x + 55);
          }
          this.damageEnemy(e, Math.round(240 * mult), true, '桃园破千军!', '#ffd166');
        }
        if (this.isRts2DMap()) {
          for (let k = -1; k <= 1; k++) {
            const spawnR = Math.max(0, Math.min(this.gridRows - 1, this.playerCitadelPos.row + k));
            this.spawnAllyUnit(
              'elite',
              spawnR,
              this.playerCitadelPos.x + k * 24,
              undefined,
              this.playerCitadelPos.y + k * 24
            );
          }
        } else {
          for (const r of [1, 2, 3]) {
            this.spawnAllyUnit('elite', r, GRID_X + 180);
          }
        }
        break;
      }
      case 'chibi': {
        for (const e of this.enemies) {
          e.x = Math.min(this.enemyFortressX - 8, e.x + (e.isBoss ? 40 : 80));
          this.applyStatus(e, 'wind', 7);
        }
        for (const r of [1, 2, 3]) {
          const cy = GRID_Y + r * CELL_H + CELL_H / 2;
          const waterStartX = this.findRowWaterEntryX(r);
          const useBoat = waterStartX !== null;
          if (useBoat && waterStartX > GRID_X + CELL_W * 1.5) {
            // West bank dry-land fire wave sweeps ashore and fades cleanly at the shoreline
            const shoreDist = Math.max(80, waterStartX - (GRID_X + 40));
            this.spawnProjectile({
              uid: this.nextUid++,
              fromEnemy: false,
              kind: 'flame_wave',
              row: r,
              x: GRID_X + 40,
              y: cy,
              vx: 410,
              vy: 0,
              dmg: Math.round(220 * mult),
              splashRadius: 76,
              pierce: 99,
              applyStatus: 'fire',
              siegeMult: 1.3,
              life: Math.max(0.35, shoreDist / 410),
              color: '#ff6622'
            });
          }
          this.spawnProjectile({
            uid: this.nextUid++,
            fromEnemy: false,
            kind: useBoat ? 'fireboat' : 'flame_wave',
            row: r,
            x: useBoat ? waterStartX : GRID_X + 40,
            y: cy,
            vx: 410,
            vy: 0,
            dmg: Math.round(260 * mult),
            splashRadius: 85,
            pierce: 99,
            applyStatus: 'fire',
            siegeMult: 1.6,
            life: 4.5,
            color: '#ff551a'
          });
        }
        break;
      }
      case 'shuiyan': {
        for (const e of this.enemies) {
          e.x = Math.min(this.enemyFortressX - 8, e.x + (e.isBoss ? 65 : 160));
          this.damageEnemy(e, Math.round(160 * mult), true);
          this.applyStatus(e, 'water', 7);
        }
        // Delayed chain lightning effect immediately on top targets
        for (const e of this.enemies.slice(0, 6)) {
          this.applyStatus(e, 'lightning', 5);
        }
        break;
      }
      case 'longdan': {
        for (const e of this.enemies) {
          e.statuses.armorBreak = Math.max(e.statuses.armorBreak, 8);
          if (e.row >= 1 && e.row <= 3) {
            this.damageEnemy(e, Math.round(280 * mult), true, '龙胆破阵!', '#79d8ff');
          }
        }
        for (const r of [1, 2, 3]) {
          const cy = GRID_Y + r * CELL_H + CELL_H / 2;
          this.vfx.addLightning(GRID_X + 80, cy, this.enemyFortressX, cy, '#9ce8ff');
          this.vfx.burst(this.enemyFortressX - 10, cy, '#9ce8ff', 14, 150, 4);
        }
        this.damageEnemyFortress(Math.round(320 * mult));
        break;
      }
      case 'weiwu': {
        if (this.isRts2DMap()) {
          for (let k = -2; k <= 2; k++) {
            const sr = Math.max(0, Math.min(this.gridRows - 1, this.playerCitadelPos.row + k));
            const sx = this.playerCitadelPos.x + (k % 2) * 28;
            const sy = this.playerCitadelPos.y + k * 24;
            this.spawnAllyUnit('cavalry', sr, sx, undefined, sy);
          }
          this.vfx.addWave(this.playerCitadelPos.x, this.playerCitadelPos.y, 160, '#c77dff', 0.5);
        } else {
          for (let r = 0; r < ROWS; r++) {
            this.spawnAllyUnit('cavalry', r, GRID_X + 70);
            const cy = GRID_Y + r * CELL_H + CELL_H / 2;
            this.vfx.addWave(GRID_X + 520, cy, 110, '#c77dff', 0.5);
            this.vfx.addWave(GRID_X + 1080, cy, 110, '#c77dff', 0.5);
          }
        }
        for (const e of this.enemies) {
          this.damageEnemy(e, Math.round(210 * mult), true, '虎豹奔雷!', '#c77dff');
          this.applyStatus(e, 'lightning', 5);
        }
        if (!this.isRts2DMap() || this.enemyBaseDiscovered) {
          this.damageEnemyFortress(Math.round(220 * mult));
        }
        break;
      }
      case 'yingxiong': {
        // Full-field petal charm + 3-lane Red Hare fiery halberd charge + Fortress hit!
        this.healArea(
          this.worldW / 2,
          this.worldHeight / 2,
          Math.max(this.worldW, this.worldHeight),
          Math.round(200 * mult)
        );
        for (const r of [1, 2, 3]) {
          const cy = GRID_Y + r * CELL_H + CELL_H / 2;
          this.vfx.addWave(GRID_X + 620, cy, 150, '#ff6699', 0.52);
          this.vfx.addWave(GRID_X + 1220, cy, 150, '#ff4d38', 0.52);
          this.vfx.addSlash(GRID_X + 920, cy, 120, 0, '#ff5238', 0.35);
          this.vfx.burst(GRID_X + 860, cy, '#ff9ad0', 18, 160, 4);
        }
        for (const e of this.enemies) {
          this.applyStatus(e, 'charm', 3.0);
          e.statuses.armorBreak = Math.max(e.statuses.armorBreak, 7.5);
          this.damageEnemy(e, Math.round(275 * mult), true, '无双闭月舞!', '#ff6699');
          this.applyStatus(e, 'fire', 6.5);
        }
        if (!this.isRts2DMap() || this.enemyBaseDiscovered) {
          this.damageEnemyFortress(Math.round(290 * mult));
        }
        break;
      }
      case 'wuhu': {
        // Synchronized shockwave + golden arrow rain + silver dragon sweeps + fortress smash!
        for (let r = 0; r < this.gridRows; r++) {
          const cy = GRID_Y + r * CELL_H + CELL_H / 2;
          this.vfx.addLightning(GRID_X + 100, cy, this.enemyFortressX, cy, '#ffd452');
          this.vfx.addWave(GRID_X + 760, cy, 130, '#ffbe3b', 0.5);
          this.vfx.burst(this.enemyFortressX - 18, cy, '#ffd452', 12, 150, 4);
        }
        for (const e of this.enemies) {
          e.statuses.armorBreak = Math.max(e.statuses.armorBreak, 8.0);
          if (!this.isRts2DMap()) {
            e.x = Math.min(this.enemyFortressX - 8, e.x + (e.isBoss ? 40 : 95));
          }
          this.damageEnemy(e, Math.round(265 * mult), true, '五虎震天威!', '#ffbe3b');
          this.applyStatus(e, 'fire', 5.0);
        }
        if (!this.isRts2DMap() || this.enemyBaseDiscovered) {
          this.damageEnemyFortress(Math.round(350 * mult));
        }
        break;
      }
      case 'jiangdong': {
        // 3-lane fireboats (water) / blazing fire-wheels (land) + 5 bouncing sky-lightning chakrams!
        for (const r of [1, 2, 3]) {
          const cy = GRID_Y + r * CELL_H + CELL_H / 2;
          const waterStartX = this.findRowWaterEntryX(r);
          const useBoat = waterStartX !== null;
          if (useBoat && waterStartX > GRID_X + CELL_W * 1.5) {
            const shoreDist = Math.max(80, waterStartX - (GRID_X + 40));
            this.spawnProjectile({
              uid: this.nextUid++,
              fromEnemy: false,
              kind: 'flame_wave',
              row: r,
              x: GRID_X + 40,
              y: cy,
              vx: 430,
              vy: 0,
              dmg: Math.round(195 * mult),
              splashRadius: 72,
              pierce: 99,
              applyStatus: 'fire',
              siegeMult: 1.25,
              life: Math.max(0.35, shoreDist / 430),
              color: '#ff6d2e'
            });
          }
          this.spawnProjectile({
            uid: this.nextUid++,
            fromEnemy: false,
            kind: useBoat ? 'fireboat' : 'flame_wave',
            row: r,
            x: useBoat ? waterStartX : GRID_X + 40,
            y: cy,
            vx: 430,
            vy: 0,
            dmg: Math.round(230 * mult),
            splashRadius: 82,
            pierce: 99,
            applyStatus: 'fire',
            siegeMult: 1.5,
            life: 4.5,
            color: '#ff6d2e'
          });
        }
        for (let r = 0; r < this.gridRows; r++) {
          const cy = GRID_Y + r * CELL_H + CELL_H / 2;
          this.spawnProjectile({
            uid: this.nextUid++,
            fromEnemy: false,
            kind: 'chakram',
            row: r,
            x: this.isRts2DMap() ? this.playerCitadelPos.x : GRID_X + 120,
            y: this.isRts2DMap() ? this.playerCitadelPos.y : cy,
            vx: 560,
            vy: 0,
            dmg: Math.round(170 * mult),
            splashRadius: 0,
            pierce: 1,
            bouncesLeft: 4,
            applyStatus: 'lightning',
            siegeMult: 1.2,
            life: 3.4,
            color: '#ffe066'
          });
        }
        this.damageEnemyFortress(Math.round(240 * mult));
        break;
      }
    }
    return true;
  }

  pickStratagem(id: string): void {
    if (!this.awaitingStratagem) return;
    this.pickedStratagems.add(id);
    this.awaitingStratagem = false;
    this.stratagemChoices = [];

    if (id === 'grain_harvest') {
      this.grain += 110;
      this.iron += 45;
    } else if (id === 'fortress_repair') {
      this.ownMaxHp += 200;
      this.ownHp = Math.min(this.ownMaxHp, this.ownHp + 350);
      for (const b of this.buildings) {
        b.maxHp = Math.round(b.maxHp * 1.2);
        b.hp = Math.min(b.maxHp, b.hp + Math.round(b.maxHp * 0.5));
      }
    }

    const s = STRATAGEM_POOL.find((x) => x.id === id);
    this.coins += 20;
    if (s) {
      this.showToast(`已采纳奇谋【${s.name}】！波次清剿赏赐 +20 钱财！`);
    }
    sound.playCombo();
    this.setupWave(this.currentWaveIdx + 1);
    this.onModalStateChange?.();
  }

  private gainComboEnergy(amount: number): void {
    let gearMult = 1;
    for (const h of this.heroes) {
      if (h.gearComboChargePct) gearMult = Math.max(gearMult, 1 + h.gearComboChargePct);
    }
    const mult = (this.hasStratagem('combo_charge') ? 1.4 : 1) * gearMult;
    this.comboEnergy = Math.min(100, this.comboEnergy + amount * mult);
  }

  private healArea(cx: number, cy: number, radius: number, amount: number): void {
    for (const h of this.heroes) {
      if (Math.hypot(h.x - cx, h.y - cy) <= radius) {
        h.hp = Math.min(h.maxHp, h.hp + amount);
        this.vfx.addText(h.x, h.y - 24, `+${amount}`, '#64df85', 13);
      }
    }
    for (const b of this.buildings) {
      if (Math.hypot(b.x - cx, b.y - cy) <= radius) {
        b.hp = Math.min(b.maxHp, b.hp + amount);
      }
    }
    for (const a of this.allies) {
      if (Math.hypot(a.x - cx, a.y - cy) <= radius) {
        a.hp = Math.min(a.maxHp, a.hp + amount);
      }
    }
  }

  private createReactionContext(): ReactionContext {
    const guojiaOnField = this.heroes.some((h) => h.defId === 'guojia');
    let gearReactPct = 0;
    for (const h of this.heroes) {
      if (h.gearReactionPct && h.gearReactionPct > gearReactPct) {
        gearReactPct = h.gearReactionPct;
      }
    }
    return {
      enemies: this.enemies,
      tiles: this.tiles,
      vfx: this.vfx,
      reactionDamageMult: (guojiaOnField ? 1.35 : 1) * (1 + gearReactPct) * this.getStreakDamageMult(),
      wildfireBonusMult:
        (this.isComboPassiveActive('chibi') ? 1.5 : 1) * (this.hasStratagem('wildfire_amp') ? 1.4 : 1),
      electroExtraBounces: this.hasStratagem('electro_bounce') ? 2 : 0,
      electroExtraStun: this.hasStratagem('electro_bounce') ? 0.5 : 0,
      steamBonusMult: this.hasStratagem('steam_pierce') ? 1.45 : 1,
      chibiBonusActive: this.isComboPassiveActive('chibi'),
      shuiyanBonusActive: this.isComboPassiveActive('shuiyan'),
      onDamageEnemy: (e, dmg, ignoreArmor, label, color) =>
        this.damageEnemy(e, dmg, ignoreArmor, label, color),
      onGainComboEnergy: (amt) => {
        this.totalReactions++;
        this.stageElementalReactions++;
        const cumReactions = saveStore.data.totals.reactions + this.totalReactions;
        if (this.totalReactions >= 10 || cumReactions >= 10) {
          this.unlockAchievementId('elemental_spark');
        }
        if (cumReactions >= 100) {
          this.unlockAchievementId('elemental_master');
        }
        this.bumpStreak(1);
        this.gainComboEnergy(amt);
      },
      onReactionTriggered: (kind) => {
        this.reactionCounts[kind]++;
        if (this.elapsedTotal - this.lastReactionLogSec >= 1.6) {
          this.lastReactionLogSec = this.elapsedTotal;
          const names: Record<ReactionKind, string> = {
            wildfire: '🔥 触发【烈焰燎原】引燃火海！',
            electro: '⚡ 触发【感电连锁】跨路麻痹！',
            steam: '💨 触发【滚烫蒸汽】破甲真伤！',
            vortex: '🌪 触发【雷暴聚怪】震退敌阵！'
          };
          this.logEvent('reaction', names[kind]);
        }
        // Stratagem: `elemental_chain_amp` (五行连环) -> bonus AoE splash + extra +6% combo energy!
        if (
          this.hasStratagem('elemental_chain_amp') &&
          !this.inElementalChainAmpSplash &&
          this.lastReactionPos
        ) {
          this.inElementalChainAmpSplash = true;
          try {
            const rx = this.lastReactionPos.x;
            const ry = this.lastReactionPos.y;
            const splashRad = 130;
            this.gainComboEnergy(6);
            this.vfx.addWave(rx, ry, splashRad, '#c77dff', 0.34);
            this.vfx.burst(rx, ry, '#d8b4fe', 10, 115, 3.6);
            for (const oe of this.enemies) {
              if (oe.hp > 0 && Math.hypot(oe.x - rx, oe.y - ry) <= splashRad) {
                this.damageEnemy(oe, 58, true, '五行连环!', '#c77dff');
              }
            }
          } finally {
            this.inElementalChainAmpSplash = false;
          }
        }
      },
      onIgniteTile: (r, c, dur) => {
        const t = this.tiles[r]?.[c];
        if (t && t.terrain === 'grass_oil') {
          t.burningTimer = Math.max(t.burningTimer, dur);
        }
      },
      worldToCell: (x, y) => this.worldToCell(x, y),
      maxKnockbackX: this.enemyFortressX - 10
    };
  }

  private applyStatus(enemy: EnemyInstance, status: StatusEffect, dur = 5.5): void {
    this.lastReactionPos = { x: enemy.x, y: enemy.y };
    applyElementalStatus(enemy, status, this.createReactionContext(), dur);
    if (enemy.kind === 'fire_sapper') {
      this.tryDefuseFireSapper(enemy);
    }
    if (
      enemy.isBoss &&
      enemy.hp > 0 &&
      (enemy.bossChargeTimer ?? 0) > 0 &&
      (enemy.stunTimer > 0 || enemy.statuses.armorBreak > 0 || enemy.statuses.charm > 0)
    ) {
      this.tryInterruptChargingBoss(enemy, '元素破招');
    }
  }

  private tryDefuseFireSapper(enemy: EnemyInstance): boolean {
    if (
      enemy.kind !== 'fire_sapper' ||
      this.sapperDefusedUids.has(enemy.uid) ||
      this.sapperDetonatedUids.has(enemy.uid)
    ) {
      return false;
    }
    if (enemy.stunTimer > 0 || enemy.statuses.water > 0) {
      this.sapperDefusedUids.add(enemy.uid);
    enemy.sapperDefused = true;
      this.grain += 25;
      this.vfx.addWave(enemy.x, enemy.y, 58, '#63e6ff', 0.34);
      this.vfx.burst(enemy.x, enemy.y, '#7ce8ff', 10, 90, 3.2);
      this.vfx.addText(enemy.x, enemy.y - 34, '💧 拆弹成功! +25粮', '#63e6ff', 14);
      sound.playWater();
      this.logEvent('combat', '💧 水攻/眩晕成功拆除【潜行火工兵】火药桶，奖赏 +25 粮草！');
      return true;
    }
    return false;
  }

  private detonateFireSapper(enemy: EnemyInstance): void {
    if (this.sapperDetonatedUids.has(enemy.uid) || this.sapperDefusedUids.has(enemy.uid)) {
      return;
    }
    if (enemy.stunTimer > 0 || enemy.statuses.water > 0) {
      this.tryDefuseFireSapper(enemy);
      return;
    }
    this.sapperDetonatedUids.add(enemy.uid);
    const radius = 115;
    const bldDmg = Math.max(95, Math.round(enemy.atk * 5.2));
    const unitDmg = Math.max(45, Math.round(enemy.atk * 2.4));
    this.vfx.addWave(enemy.x, enemy.y, radius, '#ff6d2e', 0.42);
    this.vfx.burst(enemy.x, enemy.y, '#ff8c3b', 20, 155, 4.4);
    this.vfx.addDecal(enemy.x, enemy.y + 6, 42, 'scorch', 8.0);
    this.vfx.triggerShake(4.8, 0.24);
    this.vfx.addText(enemy.x, enemy.y - 36, '💥 火桶爆破!', '#ff6d2e', 16);
    sound.playExplosion();

    for (const b of this.buildings) {
      if (b.hp > 0 && Math.hypot(b.x - enemy.x, b.y - enemy.y) <= radius) {
        b.hp -= bldDmg;
        b.hitFlash = 0.2;
      }
    }
    for (const h of this.heroes) {
      if (h.hp > 0 && Math.hypot(h.x - enemy.x, h.y - enemy.y) <= radius) {
        this.damageHero(h, unitDmg, enemy);
      }
    }
    for (const a of this.allies) {
      if (a.hp > 0 && Math.hypot(a.x - enemy.x, a.y - enemy.y) <= radius) {
        this.damageAllyUnit(a, unitDmg);
      }
    }
    for (let tr = 0; tr < this.gridRows; tr++) {
      for (let tc = 0; tc < this.gridCols; tc++) {
        const t = this.tiles[tr]?.[tc];
        if (t && t.terrain === 'grass_oil') {
          const pos = this.cellCenter(tr, tc);
          if (Math.hypot(pos.x - enemy.x, pos.y - enemy.y) <= radius + 28) {
            t.burningTimer = Math.max(t.burningTimer, 7.5);
          }
        }
      }
    }
    this.logEvent('combat', '💥 【潜行火工兵】引爆火药桶重创我方工事并引燃周围油草！');
  }

  private damageEnemy(
    enemy: EnemyInstance,
    rawDmg: number,
    ignoreArmor = false,
    label?: string,
    color = '#fff',
    sourceHeroUid?: number,
    elementTag?: 'fire' | 'fireboat' | 'water' | 'lightning' | 'wind' | 'physical',
    isMeleeFlank = false
  ): void {
    if (enemy.hp <= 0) return;
    let dmg = rawDmg;

    // Stratagem: `boss_hunter_bounty` (擒贼赏金) -> +25% damage vs Bosses!
    if (enemy.isBoss && this.hasStratagem('boss_hunter_bounty')) {
      dmg *= 1.25;
    }

    // Terrain x Weapon elemental combat modifiers
    const eCell = this.worldToCell(enemy.x, enemy.y);
    const eTerrain = eCell ? this.tiles[eCell.row]?.[eCell.col]?.terrain : 'plain';
    if (elementTag) {
      if (eTerrain === 'water') {
        if (elementTag === 'water' || elementTag === 'lightning') {
          dmg *= 1.3;
        } else if (elementTag === 'fireboat') {
          dmg *= 1.25;
        } else if (elementTag === 'fire') {
          dmg *= 0.75;
        }
      } else if (eTerrain === 'grass_oil' && (elementTag === 'fire' || elementTag === 'fireboat')) {
        dmg *= 1.35;
      }
    }

    if (enemy.statuses.armorBreak > 0 && !ignoreArmor) {
      const breakMult = this.hasStratagem('steam_pierce') ? 1.5 : 1.35;
      dmg *= breakMult;
    }
    if (enemy.statuses.charm > 0) {
      dmg *= 1.25;
    }
    // Specialist Enemy: `shield_guard` (重盾反箭兵) takes 55% reduced physical/arrow damage
    // unless armorBreak > 0, elemental hit (fire/water/lightning/wind), or behind/melee flank!
    if (enemy.kind === 'shield_guard' && !ignoreArmor && enemy.statuses.armorBreak <= 0) {
      const isElementalHit =
        elementTag === 'fire' ||
        elementTag === 'fireboat' ||
        elementTag === 'water' ||
        elementTag === 'lightning' ||
        elementTag === 'wind';
      let flankBypass = isMeleeFlank;
      if (!flankBypass) {
        const effHeroUid = sourceHeroUid ?? this.activeHeroSourceUid;
        if (effHeroUid !== undefined) {
          const srcH = this.heroes.find((x) => x.uid === effHeroUid);
          if (srcH) {
            const eFacing = (enemy as EnemyInstance & { facing?: 1 | -1 }).facing ?? -1;
            const behindEnemy = (srcH.x - enemy.x) * eFacing < -10;
            if (!RANGED_HERO_IDS.has(srcH.defId) || behindEnemy) {
              flankBypass = true;
            }
          }
        }
      }
      if (!isElementalHit && !flankBypass) {
        dmg *= 0.45;
        if (!label && color === '#fff') {
          color = '#cbd5e1';
        }
        const eAny = enemy as EnemyInstance & { _lastBlockFloatAt?: number };
        if (this.elapsedTotal - (eAny._lastBlockFloatAt ?? -99) > 1.35) {
          eAny._lastBlockFloatAt = this.elapsedTotal;
          this.vfx.addText(
            enemy.x - 4,
            enemy.y - 36,
            getLocale() === 'en-US' ? '🛡 Blocked' : '🛡 重盾格挡',
            '#cbd5e1',
            10
          );
        }
      }
    }
    // Stage Strategy Shield Counterplay: physical resisted by enemy shield, elemental/armorBreak shatters it!
    if (enemy.shieldTimer && enemy.shieldTimer > 0 && !ignoreArmor) {
      const isCounterElem =
        elementTag === 'fire' ||
        elementTag === 'fireboat' ||
        elementTag === 'lightning' ||
        elementTag === 'wind' ||
        enemy.statuses.armorBreak > 0;
      if (isCounterElem) {
        if (this.getEffectiveStrategyId() === 'naval_barrage' && (elementTag === 'fire' || elementTag === 'fireboat' || elementTag === 'lightning')) {
          dmg *= 1.45;
          label = label ?? '🔥 破链暴击!';
          color = '#ffb347';
        }
      } else {
        dmg *= 0.62;
      }
    }
    const finalDmg = Math.max(1, Math.round(dmg));
    const applied = Math.min(enemy.hp, finalDmg);
    enemy.hp -= finalDmg;
    enemy.hitFlash = 0.14;
    const effectiveHeroUid = sourceHeroUid ?? this.activeHeroSourceUid;
    if (effectiveHeroUid !== undefined) {
      const srcHero = this.heroes.find((x) => x.uid === effectiveHeroUid);
      if (srcHero) {
        this.recordHeroDamage(srcHero, applied);
        if (srcHero.gearLifestealPct && srcHero.gearLifestealPct > 0 && srcHero.hp > 0) {
          const heal = Math.max(1, Math.round(applied * srcHero.gearLifestealPct));
          srcHero.hp = Math.min(srcHero.maxHp, srcHero.hp + heal);
        }
        // Seven-Star Blade special: hitting armorBreak enemy chains lightning!
        if (
          enemy.statuses.armorBreak > 0 &&
          !ignoreArmor &&
          srcHero.gearSpecials?.includes('qixing_chain') &&
          Math.random() < 0.35
        ) {
          let jumped = 0;
          for (const other of this.enemies) {
            if (other.uid !== enemy.uid && other.hp > 0 && Math.hypot(other.x - enemy.x, other.y - enemy.y) <= 170) {
              this.vfx.addLightning(enemy.x, enemy.y - 10, other.x, other.y - 10, '#78e8ff');
              const chainApplied = Math.min(other.hp, 52);
              other.hp -= 52;
              other.hitFlash = 0.12;
              this.recordHeroDamage(srcHero, chainApplied);
              this.vfx.addText(other.x, other.y - 24, '七星雷链 -52', '#78e8ff', 13);
              if (other.hp <= 0) this.onEnemyKilled(other, srcHero.uid);
              jumped++;
              if (jumped >= 2) break;
            }
          }
        }
      }
    }
    const isArmorBrokenHit = enemy.statuses.armorBreak > 0 && !ignoreArmor;
    const isBigHit = Boolean(label) || finalDmg >= 120 || isArmorBrokenHit;
    const popupSize = label ? 16 : isBigHit ? 14 : 12;
    const popupColor = label ? color : isArmorBrokenHit && color === '#fff' ? '#ffe066' : color;
    this.vfx.addText(
      enemy.x,
      enemy.y - 22,
      label ?? (isArmorBrokenHit ? `破甲 -${finalDmg}` : `-${finalDmg}`),
      popupColor,
      popupSize
    );

    if (enemy.hp <= 0) {
      this.onEnemyKilled(enemy, effectiveHeroUid);
    }
  }

  private onEnemyKilled(enemy: EnemyInstance, sourceHeroUid?: number): void {
    this.totalKills++;
    this.recordKillSpree(enemy);
    if (saveStore.data.totals.kills + this.totalKills >= 500) {
      this.unlockAchievementId('slayer_500');
    }
    if (this.focusEnemyUid === enemy.uid) {
      this.focusEnemyUid = null;
      this.focusTimer = 0;
    }
    // Specialist Enemy: `fire_sapper` dies next to a building -> detonate unless stunned/water-doused!
    if (enemy.kind === 'fire_sapper') {
      if (enemy.stunTimer > 0 || enemy.statuses.water > 0 || this.sapperDefusedUids.has(enemy.uid)) {
        this.tryDefuseFireSapper(enemy);
      } else if (this.buildings.some((b) => b.hp > 0 && Math.hypot(b.x - enemy.x, b.y - enemy.y) <= 95)) {
        this.detonateFireSapper(enemy);
      }
    }
    let wasBossLocked = false;
    if (enemy.isBoss) {
      wasBossLocked = this.isEnemyFortressBossLocked();
      this.bossesKilled++;
      this.stageBossSlain = true;
      this.triggerHitStop(0.085);
    }
    if (sourceHeroUid !== undefined) {
      const srcHero = this.heroes.find((x) => x.uid === sourceHeroUid);
      if (srcHero) this.recordHeroKill(srcHero);
    }
    this.grain += enemy.grainReward;
    this.iron += enemy.ironReward;
    const coinDrop = enemy.isBoss ? 40 : enemy.kind === 'ram' ? 8 : enemy.kind === 'cavalry' ? 5 : 3;
    this.coins += coinDrop;
    this.gainComboEnergy(enemy.isBoss ? 25 : 4);
    this.vfx.burst(enemy.x, enemy.y, enemy.isBoss ? '#ffd166' : '#ff6b6b', enemy.isBoss ? 26 : 10, 130, 4);
    if (!enemy.isBoss && (enemy.kind === 'cavalry' || enemy.kind === 'ram')) {
      this.vfx.triggerShake(1.8, 0.11);
    }
    if (enemy.isBoss) {
      sound.playExplosion();
      this.vfx.triggerShake(8.5, 0.42);
      this.vfx.addWave(enemy.x, enemy.y, 165, '#ffd166', 0.52);
      this.vfx.addText(
        enemy.x,
        enemy.y - 36,
        `击破 ${enemy.name}！+${enemy.grainReward}粮/+${enemy.ironReward}铁/+${coinDrop}钱`,
        '#ffd166',
        16
      );
      this.logEvent('boss', `🏆 击破强敌【${enemy.name}】！获得 +${coinDrop} 钱财并掉落军需宝箱！`);
      this.spawnSupplyCrate(enemy.x, enemy.y);
      if (wasBossLocked) {
        const bossName = this.getEnemyFortressBossLockName();
        const unlockedMsg = t('campaign.bossGateBroken', { boss: bossName });
        this.showToast(unlockedMsg, 3.2);
        this.vfx.showBanner(
          `💥 主将【${bossName}】已伏诛！`,
          '敌营 20% 铁壁锁血瓦解，全军乘胜破营！',
          '#ffd166',
          2.6
        );
        this.logEvent('boss', `💥 主将【${bossName}】已伏诛！敌营 20% 铁壁锁血瓦解！`);
        this.vfx.triggerFlash('#ffd166', 0.22);
      }

      // Endless Mode Every-3-Wave Boss Milestone Treasure Chest!
      if (this.campaign.isEndless) {
        this.grain += 120;
        this.iron += 40;
        this.coins += 50;
        for (const h of this.heroes) {
          if (h.hp > 0) h.hp = Math.min(h.maxHp, h.hp + Math.round(h.maxHp * 0.3));
        }
        for (const a of this.allies) {
          if (a.hp > 0) a.hp = Math.min(a.maxHp, a.hp + Math.round(a.maxHp * 0.3));
        }
        for (const b of this.buildings) {
          if (b.hp > 0) b.hp = Math.min(b.maxHp, b.hp + Math.round(b.maxHp * 0.3));
        }
        const gotArtisan = this.spawnAdditionalArtisan('👷 无尽里程碑 +1工匠!');
        let bonusTag = '+1工匠';
        if (!gotArtisan) {
          this.coins += 50;
          bonusTag = '双倍钱财(+100钱)';
        }
        if (saveStore.recordEndlessWave(this.endlessWaveNum)) {
          this.isNewRecord = true;
        }
        this.vfx.triggerFlash('#ffd166', 0.25);
        this.vfx.showBanner(
          `🏆 无尽第 ${this.endlessWaveNum} 波里程碑宝箱！`,
          `+120粮 +40铁 +50钱 · 全军回血30% · ${bonusTag}`,
          '#ffd166',
          2.8
        );
        this.logEvent(
          'boss',
          `🏆 无尽里程碑！击破第 ${this.endlessWaveNum} 波 Boss 赏赐 +120粮/+40铁、全军回血30%及${bonusTag}！`
        );
        sound.playCombo();
      }
    } else {
      this.crateKillAccum++;
      if (this.crateKillAccum >= 14) {
        this.crateKillAccum = 0;
        this.spawnSupplyCrate(enemy.x, enemy.y);
      }
    }
  }

  private damageEnemyFortress(rawDmg: number, sourceHeroUid?: number): void {
    if (this.outcome !== 'playing') return;
    const shielded = this.isEnemyFortressShielded();
    const bossLocked = this.isEnemyFortressBossLocked();
    const floorRatio = bossLocked ? (this.campaign.bossGateFortressFloorRatio ?? 0.2) : 0;
    const floorHp = bossLocked ? Math.ceil(this.enemyFortressMaxHp * floorRatio) : 0;
    const dmg = Math.max(1, Math.round(rawDmg * (shielded ? 0.2 : 1)));
    const prevHp = this.enemyFortressHp;
    this.enemyFortressHp = Math.max(floorHp, this.enemyFortressHp - dmg);
    const actualDmg = Math.max(0, prevHp - this.enemyFortressHp);
    const effectiveHeroUid = sourceHeroUid ?? this.activeHeroSourceUid;
    if (effectiveHeroUid !== undefined && actualDmg > 0) {
      const srcHero = this.heroes.find((x) => x.uid === effectiveHeroUid);
      if (srcHero) this.recordHeroDamage(srcHero, actualDmg);
    }
    if (this.isRts2DMap()) {
      this.rivalBaseUnderAttackTimer = 10.0;
    }
    const fxX = this.isRts2DMap() ? this.enemyCitadelPos.x : this.enemyFortressX + 26;
    const fxY = this.isRts2DMap() ? this.enemyCitadelPos.y : STAGE_H / 2;
    const clampedAtBossFloor = bossLocked && this.enemyFortressHp <= floorHp;
    if (clampedAtBossFloor && prevHp <= floorHp) {
      this.vfx.addText(
        fxX + (Math.random() - 0.5) * 20,
        fxY - 40 + (Math.random() - 0.5) * 40,
        '🛡 锁血20%',
        '#ffd166',
        14
      );
      this.vfx.burst(fxX, fxY + (Math.random() - 0.5) * 60, '#ffd166', 5, 70, 3.2);
    } else {
      this.vfx.addText(
        fxX + (Math.random() - 0.5) * 20,
        fxY - 40 + (Math.random() - 0.5) * 40,
        shielded ? `🛡 护盾 -${dmg}` : `-${dmg}`,
        shielded ? '#90d5ff' : '#ff944d',
        14
      );
      this.vfx.burst(
        fxX,
        fxY + (Math.random() - 0.5) * 60,
        shielded ? '#6bd6ff' : '#ff8833',
        6,
        80,
        3.5
      );
    }
    if (clampedAtBossFloor && !this.bossGateLockToastShown) {
      this.bossGateLockToastShown = true;
      const bossName = this.getEnemyFortressBossLockName();
      const lockMsg = t('campaign.bossGateLock', { boss: bossName });
      this.vfx.addWave(fxX, fxY, 136, '#ffd166', 0.5);
      this.vfx.burst(fxX, fxY, '#ffe066', 18, 135, 4.2);
      this.vfx.triggerShake(5.5, 0.3);
      sound.playWallFortify();
      this.showToast(lockMsg, 3.4);
      this.logEvent('boss', lockMsg);
    }
    if (isPvpMode(this.pvpMode) && !shielded) {
      this.pvpFortressShockAccum += dmg * PVP_ARENA_CONFIG.fortressHitShockwaveRatio;
      if (this.pvpFortressShockAccum >= 22) {
        const shock = Math.floor(this.pvpFortressShockAccum);
        this.pvpFortressShockAccum -= shock;
        this.emitPvpSiegeShockwave(shock, 'fortress_hit', '反推震荡');
      }
    }
    if (this.enemyFortressHp <= 0) {
      if (this.campaign.isEndless) {
        // Endless survival plunder reward + enemy rebuilds a tougher bastion!
        this.grain += 350;
        this.iron += 150;
        this.ownHp = Math.min(this.ownMaxHp, this.ownHp + 250);
        this.enemyFortressMaxHp += 1500;
        this.enemyFortressHp = this.enemyFortressMaxHp;
        sound.playCombo();
        this.vfx.triggerFlash('#ffd166', 0.25);
        this.vfx.showBanner('攻陷敌军前哨！', '缴获军资 +350粮/+150铁、主城+250，敌军增援新大营！', '#ffd166', 2.2);
      } else if (this.isRts2DMap() && this.enemySovereign && this.enemySovereign.status !== 'captured') {
        this.exposeEnemySovereignOnCitadelBreach();
      } else if (
        this.pvpMode === 'campaign' &&
        this.campaign.victoryRule === 'slay_boss_or_siege' &&
        !this.stageBossSlain
      ) {
        this.tacticalSiegeWin = true;
        this.winGame('⚔ 速推敌营 · 战术险胜！最高两星，斩将可补三星');
      } else {
        this.winGame(isPvpMode(this.pvpMode) ? '率先攻破敌方大营，赢得 1v1 胜利！' : '敌方大营已被攻破！');
      }
    }
  }

  // ==================== v3.5.0 Capture-the-Sovereign Grand Strategy Core ====================

  private computeSovereignPavilionPos(citadelPos: { x: number; y: number }): { x: number; y: number } {
    const midX = GRID_X + (this.gridCols * CELL_W) / 2;
    const midY = GRID_Y + (this.gridRows * CELL_H) / 2;
    const ang = Math.atan2(midY - citadelPos.y, midX - citadelPos.x);
    const pt = this.clampPointToPassableWorld(
      citadelPos.x + Math.cos(ang) * 54,
      citadelPos.y + Math.sin(ang) * 54
    );
    return { x: pt.x, y: pt.y };
  }

  private initSovereigns(): void {
    if (!this.isRts2DMap()) {
      this.playerSovereign = null;
      this.enemySovereign = null;
      return;
    }
    const pPos = this.computeSovereignPavilionPos(this.playerCitadelPos);
    const ePos = this.computeSovereignPavilionPos(this.enemyCitadelPos);
    const playerName = this.getPlayerLordName();
    const isEn = getLocale() === 'en-US';
    const remotePeerLord = isOnlinePvpMode(this.pvpMode)
      ? sanitizePeerLordName(this.rivalState?.lordName) ||
        sanitizePeerLordName(this.rivalState?.commanderName)
      : '';
    const enemyName = remotePeerLord || (isEn ? 'Enemy Lord' : '敌方主公');
    this.playerSovereign = {
      uid: this.nextUid++,
      side: 'player',
      name: playerName,
      x: pPos.x,
      y: pPos.y,
      homeX: pPos.x,
      homeY: pPos.y,
      hp: 1800,
      maxHp: 1800,
      facing: this.getPlayerDefaultFacingAtX(pPos.x),
      status: 'guarded',
      captureProgress: 0,
      captorsCount: 0,
      underAttackTimer: 0,
      hitFlash: 0,
      attackTimer: 0
    };
    this.enemySovereign = {
      uid: this.nextUid++,
      side: 'enemy',
      name: enemyName,
      x: ePos.x,
      y: ePos.y,
      homeX: ePos.x,
      homeY: ePos.y,
      hp: 1800,
      maxHp: 1800,
      facing: this.getEnemyDefaultFacingAtX(ePos.x),
      status: 'guarded',
      captureProgress: 0,
      captorsCount: 0,
      underAttackTimer: 0,
      hitFlash: 0,
      attackTimer: 0
    };
    this.syncPlayerLordNameToActiveMatch();
    if (remotePeerLord) {
      this.applyRemoteLordName(remotePeerLord);
    }
  }

  private triggerPlayerSovereignAlarm(msg: string): void {
    if (this.elapsedTotal - this.lastPlayerSovereignAlarmSec < 4.5) return;
    this.lastPlayerSovereignAlarmSec = this.elapsedTotal;
    sound.playSovereignAlarm();
    sound.setDangerOverdrive(true);
    this.showToast(msg, 3.6);
    this.logEvent('boss', msg);
    if (this.playerSovereign) {
      this.addRadarPing(
        this.playerSovereign.x,
        this.playerSovereign.y,
        '#ff4757',
        `主公【${this.getPlayerLordName()}】遇险 · 按Shift+D护驾!`,
        5.5
      );
    }
  }

  private exposeEnemySovereignOnCitadelBreach(): void {
    if (!this.enemySovereign || this.enemySovereign.status === 'captured') return;
    if (this.enemySovereign.status === 'guarded') {
      this.enemySovereign.status = 'vulnerable';
    }
    this.enemySovereign.underAttackTimer = Math.max(this.enemySovereign.underAttackTimer, 4.0);
    if (!this.enemyCitadelBreachAnnounced) {
      this.enemyCitadelBreachAnnounced = true;
      sound.playFormationHorn();
      this.vfx.triggerShake(7, 0.34);
      this.vfx.addWave(this.enemySovereign.x, this.enemySovereign.y, 135, '#ffd166', 0.55);
      this.vfx.showBanner(
        '⚔ 敌城告破 · 敌主公受困待擒！',
        '火速令兵将逼近敌方主公（145px内）生擒决胜！',
        '#ffd166',
        3.4
      );
      this.showToast('⚔ 敌军主城已破！敌方主公陷入【受困待擒】，速遣大军生擒敌主公！', 3.8);
      this.logEvent('boss', '⚔ 敌军主城告破！敌方主公暴露受困，速派兵将生擒决胜！');
      this.addRadarPing(this.enemySovereign.x, this.enemySovereign.y, '#ffd166', '生擒敌方主公!', 6.0);
    }
  }

  private exposePlayerSovereignOnCitadelBreach(): void {
    if (!this.playerSovereign || this.playerSovereign.status === 'captured') return;
    if (this.playerSovereign.status === 'guarded') {
      this.playerSovereign.status = 'vulnerable';
    }
    this.playerSovereign.underAttackTimer = Math.max(this.playerSovereign.underAttackTimer, 4.0);
    if (!this.playerCitadelBreachAnnounced) {
      this.playerCitadelBreachAnnounced = true;
      const lordName = this.getPlayerLordName();
      this.triggerPlayerSovereignAlarm(`🚨 我方主城告破！主公【${lordName}】陷入【受困待擒】，全军按 Shift+D 火速回援护驾！`);
      this.vfx.triggerShake(7, 0.34);
      this.vfx.addWave(this.playerSovereign.x, this.playerSovereign.y, 135, '#ff4757', 0.55);
      this.vfx.showBanner(
        `🚨 主城告破 · 主公【${lordName}】受困！`,
        `主公【${lordName}】已失去护城屏障！全军速按 Shift+D 回援护驾，绝不可令主公被俘！`,
        '#ff595e',
        3.6
      );
    }
  }

  private damagePlayerCitadel2D(wallDmg: number): void {
    this.ownHp = Math.max(0, this.ownHp - wallDmg);
    if (this.isRts2DMap() && this.playerSovereign && this.playerSovereign.status !== 'captured') {
      if (this.ownHp <= 0) {
        this.exposePlayerSovereignOnCitadelBreach();
      }
      return;
    }
    if (this.ownHp <= 0) {
      this.loseGame();
    }
  }

  private damageSovereign(
    sov: SovereignUnit,
    rawDmg: number,
    attackerX?: number,
    sourceHeroUid?: number
  ): void {
    if (this.outcome !== 'playing' || sov.status === 'captured') return;
    const isPlayer = sov.side === 'player';
    const citadelRatio = isPlayer
      ? this.ownHp / Math.max(1, this.ownMaxHp)
      : this.enemyFortressHp / Math.max(1, this.enemyFortressMaxHp);
    const hasGuardAura = sov.status === 'guarded' && citadelRatio > 0.35 && sov.hp > sov.maxHp * 0.25;
    const guardMult = !isPlayer && this.enemySovereignBreachCount > 0 ? 0.85 : 0.65;
    const dmg = Math.max(1, Math.round(rawDmg * (hasGuardAura ? guardMult : 1.0)));

    sov.hp = Math.max(0, sov.hp - dmg);
    sov.hitFlash = 0.16;
    sov.underAttackTimer = Math.max(sov.underAttackTimer, 3.2);
    if (attackerX !== undefined) {
      this.faceCombatTarget(sov, attackerX);
    }
    if (!isPlayer) {
      const effectiveHeroUid = sourceHeroUid ?? this.activeHeroSourceUid;
      if (effectiveHeroUid !== undefined) {
        const srcHero = this.heroes.find((x) => x.uid === effectiveHeroUid);
        if (srcHero) this.recordHeroDamage(srcHero, dmg);
      }
      this.rivalBaseUnderAttackTimer = Math.max(this.rivalBaseUnderAttackTimer, 12.0);
      this.vfx.addText(
        sov.x + (Math.random() - 0.5) * 18,
        sov.y - 44,
        hasGuardAura ? `🛡 护驾 -${dmg}` : `⚔ 主公 -${dmg}`,
        hasGuardAura ? '#ffd166' : '#ff8c42',
        14
      );
      this.vfx.burst(sov.x, sov.y - 12, '#ffd166', 5, 72, 3.0);
    } else {
      const lordName = this.getPlayerLordName();
      this.triggerPlayerSovereignAlarm(`🚨 主公【${lordName}】遇险！全军按 Shift+D 火速回援护驾！`);
      this.vfx.addText(
        sov.x + (Math.random() - 0.5) * 18,
        sov.y - 44,
        hasGuardAura ? `🛡 护驾 -${dmg}` : `🚨 主公 -${dmg}`,
        '#ff595e',
        14
      );
      this.vfx.burst(sov.x, sov.y - 12, '#ff595e', 5, 72, 3.0);
    }

    if ((citadelRatio <= 0 || sov.hp <= sov.maxHp * 0.25) && sov.status === 'guarded') {
      const vulnStatus: SovereignStatus = 'vulnerable';
      sov.status = vulnStatus;
      if (!isPlayer) {
        this.showToast(`👑 【${sov.name}】护卫溃散陷入【受困待擒】！进逼 145px 内即可生擒决胜！`, 3.4);
        this.logEvent('boss', `👑 【${sov.name}】陷入【受困待擒】，速派大军生擒！`);
      } else {
        this.triggerPlayerSovereignAlarm(`🚨 主公【${this.getPlayerLordName()}】血危受困！全军按 Shift+D 火速回援护驾！`);
      }
    }

    if (sov.hp <= 0) {
      this.completeSovereignCapture(sov);
    }
  }

  private completeSovereignCapture(sov: SovereignUnit): void {
    if (this.outcome !== 'playing' || sov.status === 'captured') return;
    const lordName = this.getPlayerLordName();

    // v3.7.0 >= 10:00 Victory Gate: defeating/capturing Enemy Sovereign before 600s awards Early Breach Bounty (`破阵重赏`)!
    if (sov.side === 'enemy' && this.isRts2DMap() && this.devMatchElapsedSec < MIN_DEV_VICTORY_SEC) {
      this.enemySovereignBreachCount++;
      sov.hp = Math.max(1, Math.round(sov.maxHp * 0.45));
      sov.status = 'guarded';
      sov.captureProgress = 0;
      sov.captorsCount = 0;
      sov.underAttackTimer = 2.0;
      const bountyGrain = 200;
      const bountyIron = 80;
      const bountyCoins = 150;
      this.grain += bountyGrain;
      this.iron += bountyIron;
      this.coins += bountyCoins;
      sound.playCombo();
      this.vfx.addWave(sov.x, sov.y, 165, '#ffd166', 0.55);
      this.vfx.burst(sov.x, sov.y, '#ffe066', 24, 155, 4.2);
      const msg = t('mandate.earlyBreachBounty', {
        grain: String(bountyGrain),
        iron: String(bountyIron),
        coins: String(bountyCoins)
      });
      this.vfx.showBanner('💥 破阵重赏 · 敌主公退守内帐！', msg, '#ffd166', 3.4);
      this.showToast(msg, 4.0);
      this.logEvent('boss', msg);
      return;
    }

    const doneStatus: SovereignStatus = 'captured';
    sov.status = doneStatus;
    sov.captureProgress = 1;
    sov.hp = 0;
    sound.setDangerOverdrive(false);
    if (sov.side === 'enemy') {
      this.factionMandates.wei.eliminated = true;
      if (this.factionMandates.player.mandate === 'sovereign_hunt') {
        this.factionMandates.player.currentValue = 1;
        this.factionMandates.player.progress = 1;
        this.factionMandates.player.completed = true;
      }
      this.vfx.addWave(sov.x, sov.y, 185, '#ffd166', 0.65);
      this.vfx.burst(sov.x, sov.y, '#ffe066', 32, 175, 4.8);
      sound.playSovereignCaptured(true);
      const winMsg = `🏆 主公【${lordName}】活捉【${sov.name}】 · 擒贼擒王大捷！`;
      this.logEvent('boss', winMsg);
      this.winGame(winMsg);
    } else {
      this.factionMandates.player.eliminated = true;
      if (this.factionMandates.wei.mandate === 'sovereign_hunt') {
        this.factionMandates.wei.currentValue = 1;
        this.factionMandates.wei.progress = 1;
        this.factionMandates.wei.completed = true;
      }
      this.vfx.addWave(sov.x, sov.y, 185, '#ff4757', 0.65);
      this.vfx.burst(sov.x, sov.y, '#ff595e', 32, 175, 4.8);
      sound.playEliminationHorn();
      sound.playSovereignCaptured(false);
      const loseMsg = `💀 主公【${lordName}】被俘 · 军心溃散败北！`;
      this.logEvent('boss', loseMsg);
      this.loseGame(loseMsg);
    }
  }

  private updateSovereigns(dt: number): void {
    if (!this.isRts2DMap() || this.outcome !== 'playing') return;
    const list: SovereignUnit[] = [];
    if (this.playerSovereign) list.push(this.playerSovereign);
    if (this.enemySovereign) list.push(this.enemySovereign);

    for (const sov of list) {
      if (this.outcome !== 'playing') return;
      if (sov.status === 'captured') continue;

      if (sov.hitFlash > 0) sov.hitFlash = Math.max(0, sov.hitFlash - dt);
      if (sov.underAttackTimer > 0) sov.underAttackTimer = Math.max(0, sov.underAttackTimer - dt);
      if (sov.attackTimer > 0) sov.attackTimer = Math.max(0, sov.attackTimer - dt);

      const isPlayer = sov.side === 'player';
      const citadelRatio = isPlayer
        ? this.ownHp / Math.max(1, this.ownMaxHp)
        : this.enemyFortressHp / Math.max(1, this.enemyFortressMaxHp);
      const shouldBeVulnerable = citadelRatio <= 0 || sov.hp <= sov.maxHp * 0.25;

      if (shouldBeVulnerable && sov.status === 'guarded') {
        sov.status = 'vulnerable';
      } else if (!shouldBeVulnerable && sov.status === 'vulnerable' && sov.captureProgress <= 0.001) {
        sov.status = 'guarded';
      }

      // Sovereign self-defense against nearby raiders (while guarded or vulnerable & not pinned)
      if (sov.hp > 0 && sov.status !== 'capturing') {
        if (isPlayer) {
          let threat: EnemyInstance | null = null;
          let bestD = 175;
          for (const e of this.enemies) {
            if (e.hp <= 0 || e.isFlying || e.kind === 'enemy_sky_kite') continue;
            const d = Math.hypot(e.x - sov.x, e.y - sov.y);
            if (d <= bestD) {
              bestD = d;
              threat = e;
            }
          }
          if (threat) {
            this.faceCombatTarget(sov, threat.x);
            if (sov.attackTimer <= 0) {
              sov.attackTimer = sov.status === 'guarded' ? 1.15 : 1.5;
              const dmg = sov.status === 'guarded' ? 54 : 36;
              this.damageEnemy(threat, dmg, false, undefined, '#ffe066');
              const ang = Math.atan2(threat.y - sov.y, threat.x - sov.x);
              this.vfx.addSlash(sov.x + Math.cos(ang) * 26, sov.y + Math.sin(ang) * 18, 48, ang, '#ffe066', 0.24);
            }
          } else if (sov.status === 'guarded' && sov.underAttackTimer <= 0 && sov.hp < sov.maxHp) {
            sov.hp = Math.min(sov.maxHp, sov.hp + 8 * dt);
          }
        } else {
          let threatHero: HeroInstance | null = null;
          let threatAlly: AllyUnit | null = null;
          let bestD = 175;
          for (const h of this.heroes) {
            if (h.hp <= 0) continue;
            const d = Math.hypot(h.x - sov.x, h.y - sov.y);
            if (d <= bestD) {
              bestD = d;
              threatHero = h;
              threatAlly = null;
            }
          }
          for (const a of this.allies) {
            if (a.hp <= 0 || a.isFlying || a.kind === 'sky_kite') continue;
            const d = Math.hypot(a.x - sov.x, a.y - sov.y);
            if (d <= bestD) {
              bestD = d;
              threatHero = null;
              threatAlly = a;
            }
          }
          if (threatHero || threatAlly) {
            const tx = threatHero ? threatHero.x : threatAlly!.x;
            const ty = threatHero ? threatHero.y : threatAlly!.y;
            this.faceCombatTarget(sov, tx);
            if (sov.attackTimer <= 0) {
              sov.attackTimer = sov.status === 'guarded' ? 1.15 : 1.5;
              const dmg = sov.status === 'guarded' ? 50 : 34;
              if (threatHero) this.damageHero(threatHero, dmg);
              else if (threatAlly) this.damageAllyUnit(threatAlly, dmg);
              const ang = Math.atan2(ty - sov.y, tx - sov.x);
              this.vfx.addSlash(sov.x + Math.cos(ang) * 26, sov.y + Math.sin(ang) * 18, 48, ang, '#ff595e', 0.24);
            }
          } else if (sov.status === 'guarded' && sov.underAttackTimer <= 0 && sov.hp < sov.maxHp) {
            sov.hp = Math.min(sov.maxHp, sov.hp + 8 * dt);
          }
        }
      }

      // Active Sovereign Capture Zone (<= 145px) when vulnerable / capturing
      if (sov.status === 'vulnerable' || sov.status === 'capturing') {
        const capRadius = 145;
        let captorCount = 0;
        let captorWeight = 0;
        let defenderCount = 0;
        let closestCaptorX: number | null = null;
        let closestCaptorD = Infinity;

        if (!isPlayer) {
          for (const h of this.heroes) {
            if (h.hp <= 0) continue;
            const d = Math.hypot(h.x - sov.x, h.y - sov.y);
            if (d <= capRadius) {
              captorCount++;
              captorWeight += 1.5;
              if (d < closestCaptorD) {
                closestCaptorD = d;
                closestCaptorX = h.x;
              }
            }
          }
          for (const a of this.allies) {
            if (a.hp <= 0) continue;
            const d = Math.hypot(a.x - sov.x, a.y - sov.y);
            if (d <= capRadius) {
              captorCount++;
              captorWeight += 1.0;
              if (d < closestCaptorD) {
                closestCaptorD = d;
                closestCaptorX = a.x;
              }
            }
          }
          for (const e of this.enemies) {
            if (e.hp > 0 && Math.hypot(e.x - sov.x, e.y - sov.y) <= capRadius) defenderCount++;
          }
          for (const rh of this.rivalHeroes) {
            if (rh.hp > 0 && Math.hypot(rh.x - sov.x, rh.y - sov.y) <= capRadius) defenderCount++;
          }
        } else {
          for (const e of this.enemies) {
            if (e.hp <= 0) continue;
            const d = Math.hypot(e.x - sov.x, e.y - sov.y);
            if (d <= capRadius) {
              captorCount++;
              captorWeight += e.isBoss ? 2.0 : 1.0;
              if (d < closestCaptorD) {
                closestCaptorD = d;
                closestCaptorX = e.x;
              }
            }
          }
          for (const h of this.heroes) {
            if (h.hp > 0 && Math.hypot(h.x - sov.x, h.y - sov.y) <= capRadius) defenderCount++;
          }
          for (const a of this.allies) {
            if (a.hp > 0 && Math.hypot(a.x - sov.x, a.y - sov.y) <= capRadius) defenderCount++;
          }
        }

        sov.captorsCount = captorCount;
        if (captorCount > 0) {
          sov.status = 'capturing';
          sov.underAttackTimer = Math.max(sov.underAttackTimer, 1.8);
          if (closestCaptorX !== null) {
            this.faceCombatTarget(sov, closestCaptorX);
          }
          const speedFactor =
            Math.min(1.55, 0.85 + Math.min(4, captorWeight) * 0.17) *
            (defenderCount > 0 ? 0.65 : 1.0);
          sov.captureProgress = Math.min(1, sov.captureProgress + 0.28 * speedFactor * dt);
          if (isPlayer) {
            this.triggerPlayerSovereignAlarm(`🚨 敌军正在活捉主公【${this.getPlayerLordName()}】！全军按 Shift+D 火速回援护驾！`);
          }
          if (sov.captureProgress >= 1) {
            this.completeSovereignCapture(sov);
            return;
          }
        } else {
          sov.captureProgress = Math.max(0, sov.captureProgress - 0.14 * dt);
          if (sov.status === 'capturing') {
            sov.status = shouldBeVulnerable || sov.captureProgress > 0.001 ? 'vulnerable' : 'guarded';
          }
        }
      } else {
        sov.captorsCount = 0;
        if (sov.captureProgress > 0) {
          sov.captureProgress = Math.max(0, sov.captureProgress - 0.14 * dt);
        }
      }
    }
  }

  // ==================== v3.6.0 Asymmetric Mandates (`天命任务`) & 3-Faction Diplomacy (`合纵连横`) ====================

  private createInitialFactionMandates(
    playerChoice: MandatePickerOption,
    seed: number
  ): Record<DiplomaticFactionId, FactionMandateState> {
    const assigned = assignDistinctMandates(playerChoice, seed);
    const basePop = computeFactionPopulation({});
    const baseCap = computeFactionPopCap(0, 0);
    const lordName = this.getPlayerLordName();
    const pDef = MANDATE_DEFS[assigned.player];
    const wDef = MANDATE_DEFS[assigned.wei];
    const uDef = MANDATE_DEFS[assigned.wu];
    return {
      player: {
        factionId: 'player',
        nameZh: `${lordName}（我方）`,
        nameEn: `${lordName} (You)`,
        color: '#4ea8de',
        mandate: assigned.player,
        currentValue: 0,
        targetValue: pDef.targetValue,
        progress: 0,
        completed: false,
        population: basePop,
        popCap: baseCap,
        strongholds: 0,
        peaceSeconds: 0,
        relation: 'allied',
        goodwill: 100,
        truceTimer: 0,
        dependencyHintZh: pDef.dependencyHintZh,
        dependencyHintEn: pDef.dependencyHintEn,
        tradeBonusActive: false,
        eliminated: false,
        requiresAlliance: pDef.requiresAlliance,
        allianceSatisfied: false
      },
      wei: {
        factionId: 'wei',
        nameZh: '曹魏（北疆强敌）',
        nameEn: 'Cao Wei (Rival)',
        color: '#ff595e',
        mandate: assigned.wei,
        currentValue: 0,
        targetValue: wDef.targetValue,
        progress: 0,
        completed: false,
        population: basePop,
        popCap: baseCap,
        strongholds: 0,
        peaceSeconds: 0,
        relation: 'war',
        goodwill: 10,
        truceTimer: 0,
        dependencyHintZh: wDef.dependencyHintZh,
        dependencyHintEn: wDef.dependencyHintEn,
        tradeBonusActive: false,
        eliminated: false,
        requiresAlliance: wDef.requiresAlliance,
        allianceSatisfied: false
      },
      wu: {
        factionId: 'wu',
        nameZh: '孙吴（江东诸侯）',
        nameEn: 'Sun Wu (East)',
        color: '#52b788',
        mandate: assigned.wu,
        currentValue: 0,
        targetValue: uDef.targetValue,
        progress: 0,
        completed: false,
        population: 12,
        popCap: computeFactionPopCap(1, 2),
        strongholds: 1,
        peaceSeconds: 0,
        relation: 'neutral',
        goodwill: 32,
        truceTimer: 0,
        dependencyHintZh: uDef.dependencyHintZh,
        dependencyHintEn: uDef.dependencyHintEn,
        tradeBonusActive: false,
        eliminated: false,
        requiresAlliance: uDef.requiresAlliance,
        allianceSatisfied: false
      }
    };
  }

  setPreferredMandate(opt: MandatePickerOption): void {
    this.selectedMandateOption = isMandatePickerOption(opt) ? opt : 'random';
    sound.playClick();
    this.onModalStateChange?.();
  }

  private formatMandateSnapshot(f: FactionMandateState): FactionMandateState {
    const def = MANDATE_DEFS[f.mandate];
    const dynamicPlayerNames =
      f.factionId === 'player'
        ? (() => {
            const lord = this.getPlayerLordName();
            return { nameZh: `${lord}（我方）`, nameEn: `${lord} (You)` };
          })()
        : null;
    return {
      ...f,
      ...(dynamicPlayerNames ?? {}),
      dependencyHintZh: f.dependencyHintZh ?? def.dependencyHintZh,
      dependencyHintEn: f.dependencyHintEn ?? def.dependencyHintEn,
      requiresAlliance: f.requiresAlliance ?? def.requiresAlliance,
      tradeBonusActive: Boolean(f.tradeBonusActive),
      allianceSatisfied: Boolean(f.allianceSatisfied),
      eliminated: Boolean(f.eliminated),
      currentValue: Math.floor(f.currentValue),
      population: Math.floor(f.population),
      popCap: Math.floor(f.popCap),
      strongholds: Math.floor(f.strongholds),
      peaceSeconds: Math.floor(f.peaceSeconds),
      goodwill: Math.round(f.goodwill),
      truceTimer: Math.ceil(Math.max(0, f.truceTimer))
    };
  }

  getFactionMandates(): FactionMandateState[] {
    return [
      this.formatMandateSnapshot(this.factionMandates.player),
      this.formatMandateSnapshot(this.factionMandates.wei),
      this.formatMandateSnapshot(this.factionMandates.wu)
    ];
  }

  getPlayerMandate(): FactionMandateState | null {
    return this.isRts2DMap() ? this.formatMandateSnapshot(this.factionMandates.player) : null;
  }

  getFactionDependencies(): FactionDependencyLink[] {
    if (this.isRts2DMap() && this.factionDependencies.length === 0) {
      this.factionDependencies = buildFactionDependencies(this.factionMandates);
    }
    return this.factionDependencies.map((d) => ({ ...d }));
  }

  getDevVictoryBriefing(): DevVictoryBriefing {
    this.factionDependencies = buildFactionDependencies(this.factionMandates);
    const snapRecord: Record<DiplomaticFactionId, FactionMandateState> = {
      player: this.formatMandateSnapshot(this.factionMandates.player),
      wei: this.formatMandateSnapshot(this.factionMandates.wei),
      wu: this.formatMandateSnapshot(this.factionMandates.wu)
    };
    return buildDevVictoryBriefing(this.devMatchElapsedSec, snapRecord, MIN_DEV_VICTORY_SEC);
  }

  dismissOpeningCharter(): void {
    if (!this.openingCharterPending) return;
    this.openingCharterPending = false;
    sound.playImperialDecree();
    this.onModalStateChange?.();
  }

  isWeiHostile(): boolean {
    if (!this.isRts2DMap()) return true;
    return this.factionMandates.wei.relation === 'war';
  }

  private calmWeiHostileForces(): void {
    this.pendingSpawns = [];
    for (const e of this.enemies) {
      if (e.hp > 0 && (e.aiRole === 'assault' || e.aiRole === 'raider')) {
        e.aiRole = 'garrison';
      }
    }
  }

  sendDiplomaticGift(factionId: 'wei' | 'wu'): boolean {
    if (!this.isRts2DMap() || this.outcome !== 'playing') return false;
    const f = this.factionMandates[factionId];
    if (!f) return false;
    const discountActive = this.worldEventBuffTimers.allianceDiscountSec > 0;
    const grainCost = discountActive ? Math.round(DIPLOMACY_CONFIG.giftGrain * 0.5) : DIPLOMACY_CONFIG.giftGrain;
    if (this.grain < grainCost) {
      this.showToast(`🌾 粮草不足！向【${f.nameZh}】赠粮示好需 ${grainCost} 粮草`, 2.4);
      return false;
    }
    this.grain -= grainCost;
    f.goodwill = Math.min(100, f.goodwill + DIPLOMACY_CONFIG.giftGoodwill);
    sound.playGrain();
    const msg = `🎁 已向【${f.nameZh}】赠粮 ${grainCost} 担，好感度 +${DIPLOMACY_CONFIG.giftGoodwill}（当前 ${f.goodwill}）！`;
    this.showToast(msg, 2.8);
    this.logEvent('dev', msg);
    if (factionId === 'wei' && isOnlinePvpMode(this.pvpMode)) {
      this.onSendPvpCommand?.(
        createDiplomacyActionCommand('gift', {
          targetFaction: 'wei',
          grainAmount: grainCost
        })
      );
    }
    return true;
  }

  proposeTruce(factionId: 'wei' | 'wu'): boolean {
    if (!this.isRts2DMap() || this.outcome !== 'playing') return false;
    const f = this.factionMandates[factionId];
    if (!f) return false;
    if (f.relation === 'allied') {
      this.showToast(`🤝 与【${f.nameZh}】已结同盟，无需停战！`, 2.2);
      return false;
    }
    const discountActive = this.worldEventBuffTimers.allianceDiscountSec > 0;
    const coinsCost = discountActive ? Math.round(DIPLOMACY_CONFIG.truceCoins * 0.5) : DIPLOMACY_CONFIG.truceCoins;
    if (this.getAvailableCoins() < coinsCost) {
      this.showToast(`💰 钱财不足！与【${f.nameZh}】缔结停战需 ${coinsCost} 钱财`, 2.4);
      return false;
    }
    this.spendCoins(coinsCost);
    f.relation = 'truce';
    f.truceTimer = DIPLOMACY_CONFIG.truceDurationSec;
    f.goodwill = Math.min(100, f.goodwill + 12);
    if (factionId === 'wei') {
      this.calmWeiHostileForces();
    }
    sound.playFormationHorn();
    const msg = `🕊 已与【${f.nameZh}】签订 ${DIPLOMACY_CONFIG.truceDurationSec} 秒停战盟约！双方止戈休兵，计入【太平盛世】与互市增益！`;
    this.showToast(msg, 3.2);
    this.logEvent('dev', msg);
    if (factionId === 'wei' && isOnlinePvpMode(this.pvpMode)) {
      this.onSendPvpCommand?.(
        createDiplomacyActionCommand('truce', {
          targetFaction: 'wei',
          coinsAmount: coinsCost
        })
      );
    }
    return true;
  }

  proposeAlliance(factionId: 'wei' | 'wu'): boolean {
    if (!this.isRts2DMap() || this.outcome !== 'playing') return false;
    const f = this.factionMandates[factionId];
    if (!f) return false;
    if (f.relation === 'allied') {
      this.showToast(`🤝 已与【${f.nameZh}】缔结同盟！`, 2.2);
      return false;
    }
    const minGoodwill =
      this.worldEventBuffTimers.allianceDiscountSec > 0 ? 45 : DIPLOMACY_CONFIG.allianceMinGoodwill;
    if (f.goodwill < minGoodwill) {
      this.showToast(
        `🤝 好感度不足！与【${f.nameZh}】合纵结盟需好感 >= ${minGoodwill}（当前 ${f.goodwill}），请先赠粮示好或停战！`,
        3.0
      );
      return false;
    }
    f.relation = 'allied';
    f.truceTimer = 0;
    f.goodwill = Math.max(f.goodwill, 80);
    if (factionId === 'wei') {
      this.calmWeiHostileForces();
    } else if (factionId === 'wu') {
      this.wuTributeTimer = Math.min(this.wuTributeTimer, 12.0);
    }
    this.factionDependencies = buildFactionDependencies(this.factionMandates);
    sound.playAllianceForged();
    const benefit =
      factionId === 'wu'
        ? '孙吴将定期驰援 +55 粮草与 2 队轻骑，激活合纵联防 (+15% 防御) 与商路互市！'
        : '曹魏全面止戈休战，开启【盟约共赢】与商路互市！';
    this.vfx.showBanner(`🤝 合纵结盟 · ${f.nameZh}`, benefit, '#64df85', 3.0);
    const msg = `🤝 已与【${f.nameZh}】正式合纵结盟！${benefit}`;
    this.showToast(msg, 3.6);
    this.logEvent('boss', msg);
    if (factionId === 'wei' && isOnlinePvpMode(this.pvpMode)) {
      this.onSendPvpCommand?.(createDiplomacyActionCommand('ally', { targetFaction: 'wei' }));
    }
    return true;
  }

  declareWarOnFaction(factionId: 'wei' | 'wu'): boolean {
    if (!this.isRts2DMap() || this.outcome !== 'playing') return false;
    const f = this.factionMandates[factionId];
    if (!f) return false;
    if (f.relation === 'war') {
      this.showToast(`⚔ 已与【${f.nameZh}】处于交战状态！`, 2.0);
      return false;
    }
    f.relation = 'war';
    f.truceTimer = 0;
    f.goodwill = Math.max(0, f.goodwill - 35);
    this.factionDependencies = buildFactionDependencies(this.factionMandates);
    sound.playDrum();
    const msg = `⚔ 已向【${f.nameZh}】正式宣战！止戈盟约解除，全面开战！`;
    this.showToast(msg, 2.8);
    this.logEvent('dev', msg);
    if (factionId === 'wei' && isOnlinePvpMode(this.pvpMode)) {
      this.onSendPvpCommand?.(createDiplomacyActionCommand('war', { targetFaction: 'wei' }));
    }
    return true;
  }

  // ==================== v3.7.0 Full Elimination Defeat (`势力灭亡判定`) ====================

  checkEliminationDefeat(): boolean {
    if (!this.isRts2DMap() || this.outcome !== 'playing') return false;
    const livingBuildings = this.buildings.filter((b) => b.hp > 0).length;
    const livingHeroes = this.heroes.filter((h) => h.hp > 0).length;
    const livingAllies = this.allies.filter((a) => a.hp > 0).length;
    const sovereignCaptured = Boolean(this.playerSovereign && this.playerSovereign.status === 'captured');
    const totalAnnihilation =
      this.ownHp <= 0 && livingBuildings === 0 && livingHeroes === 0 && livingAllies === 0;

    if (sovereignCaptured || totalAnnihilation) {
      this.factionMandates.player.eliminated = true;
      sound.playEliminationHorn();
      const msg = sovereignCaptured
        ? `💀 主公【${this.getPlayerLordName()}】被俘 · 军心溃散败北！`
        : '💀 城毁营亡 · 势力彻底覆灭，争霸败北！';
      this.logEvent('boss', msg);
      this.loseGame(msg);
      return true;
    }

    // Track total enemy elimination once 10:00 victory lock has lifted!
    const livingRivalBuildings = this.rivalBuildings.filter((rb) => rb.hp > 0).length;
    const livingRivalHeroes = this.rivalHeroes.filter((rh) => rh.hp > 0).length;
    const livingEnemies = this.enemies.filter((e) => e.hp > 0).length;
    if (
      this.devMatchElapsedSec >= MIN_DEV_VICTORY_SEC &&
      this.enemyFortressHp <= 0 &&
      livingRivalBuildings === 0 &&
      livingRivalHeroes === 0 &&
      livingEnemies === 0
    ) {
      this.factionMandates.wei.eliminated = true;
      sound.playSovereignCaptured(true);
      const winMsg = `🏆 扫平北疆 · 敌方势力彻底覆灭，主公【${this.getPlayerLordName()}】一统中原！`;
      this.logEvent('boss', winMsg);
      this.winGame(winMsg);
      return false;
    }

    return false;
  }

  // ==================== v3.7.0 Dynamic Three Kingdoms World Events (`九州风云事件`) ====================

  getActiveWorldEvent(): ActiveWorldEvent | null {
    if (!this.activeWorldEvent) return null;
    return {
      ...this.activeWorldEvent,
      options: this.activeWorldEvent.options.map((o) => ({ ...o }))
    };
  }

  triggerWorldEvent(id?: WorldEventId): ActiveWorldEvent | null {
    if (!this.isRts2DMap() || this.outcome !== 'playing') return null;
    let chosenId: WorldEventId;
    if (id && isWorldEventId(id)) {
      chosenId = id;
    } else {
      let pool = ALL_WORLD_EVENT_IDS.filter((evId) => !this.usedWorldEventIds.has(evId));
      if (pool.length === 0) {
        this.usedWorldEventIds.clear();
        pool = [...ALL_WORLD_EVENT_IDS];
      }
      chosenId = pool[Math.floor(Math.random() * pool.length)];
    }
    this.usedWorldEventIds.add(chosenId);
    this.activeWorldEvent = createActiveWorldEvent(chosenId);
    sound.playWorldEventChime();
    this.vfx.showBanner(
      t('worldEvent.banner', { title: this.activeWorldEvent.titleZh }),
      this.activeWorldEvent.descZh,
      '#ffd166',
      3.4
    );
    this.logEvent('dev', `⚡ 九州风云事件【${this.activeWorldEvent.titleZh}】：${this.activeWorldEvent.descZh}`);
    this.onModalStateChange?.();
    return this.getActiveWorldEvent();
  }

  resolveWorldEventChoice(optionId: string): boolean {
    if (!this.activeWorldEvent || this.activeWorldEvent.resolved || this.outcome !== 'playing') {
      return false;
    }
    const ev = this.activeWorldEvent;
    const aliasMap: Record<string, string> = {
      stockpile: 'hoard_grain',
      share_wu: 'gift_wu',
      air_strike: 'sky_surge',
      wind_recon: 'clear_fog',
      seize_crate: 'airdrop_convoy',
      escort_trade: 'levy_treasury',
      coalition_discount: 'diplomacy_discount',
      raid_flood: 'storm_raid'
    };
    const canonicalId = aliasMap[optionId] ?? optionId;
    const chosen = ev.options.find((o) => o.id === canonicalId);
    if (!chosen) return false;

    if (ev.id === 'bumper_harvest') {
      if (canonicalId === 'hoard_grain') {
        this.grain += 120;
        this.worldEventBuffTimers.harvestSec = Math.max(this.worldEventBuffTimers.harvestSec, 30);
      } else {
        this.factionMandates.wu.goodwill = Math.min(100, this.factionMandates.wu.goodwill + 28);
        this.eventPopBonus += 4;
        this.coins += 60;
      }
    } else if (ev.id === 'east_wind') {
      if (canonicalId === 'sky_surge') {
        this.worldEventBuffTimers.eastWindSec = Math.max(this.worldEventBuffTimers.eastWindSec, 35);
      } else {
        this.worldEventFogTimer = Math.max(this.worldEventFogTimer, 18);
        this.recomputeFogOfWar();
      }
    } else if (ev.id === 'supply_convoy') {
      if (canonicalId === 'airdrop_convoy') {
        const anchors = this.bridges.length > 0 ? this.bridges : this.outposts;
        for (let i = 0; i < 3; i++) {
          const anchor = anchors[i % Math.max(1, anchors.length)];
          if (anchor) {
            const safe = this.clampPointToPassableWorld(anchor.x + (i - 1) * 42, anchor.y);
            this.spawnSupplyCrate(safe.x, safe.y);
          } else {
            this.spawnSupplyCrate();
          }
        }
        this.grain += 60;
      } else {
        this.grain += 95;
        this.iron += 75;
        this.coins += 80;
        this.factionMandates.wu.goodwill = Math.min(100, this.factionMandates.wu.goodwill + 12);
      }
    } else if (ev.id === 'diplomatic_envoy') {
      if (canonicalId === 'iron_for_grain') {
        if (this.iron >= 45) {
          this.iron -= 45;
          this.grain += 180;
          this.coins += 60;
        } else {
          this.grain += 90;
        }
        this.factionMandates.wu.goodwill = Math.min(100, this.factionMandates.wu.goodwill + 18);
      } else {
        this.factionMandates.wu.goodwill = Math.min(100, this.factionMandates.wu.goodwill + 18);
        this.factionMandates.wei.goodwill = Math.min(100, this.factionMandates.wei.goodwill + 18);
        this.worldEventBuffTimers.allianceDiscountSec = Math.max(
          this.worldEventBuffTimers.allianceDiscountSec,
          60
        );
      }
    } else if (ev.id === 'river_flood') {
      if (canonicalId === 'fortify_bridges') {
        for (const br of this.bridges) {
          if (br.state === 'intact' || br.state === 'damaged') {
            br.hp = Math.min(br.maxHp, br.hp + 450);
            if (br.hp >= br.maxHp * 0.65) br.state = 'intact';
          }
        }
        this.worldEventBuffTimers.floodSec = Math.max(this.worldEventBuffTimers.floodSec, 30);
        this.floodDefenseBuffSec = Math.max(this.floodDefenseBuffSec, 30);
        this.spawnSupplyCrate();
      } else {
        this.worldEventBuffTimers.floodSec = Math.max(this.worldEventBuffTimers.floodSec, 22);
        this.stormRaidBuffSec = Math.max(this.stormRaidBuffSec, 22);
        // Storm flood damages the bridge closest to enemy camp
        let enemyBridge: BridgeInstance | null = null;
        let bestD = Infinity;
        for (const br of this.bridges) {
          if (br.state !== 'intact' && br.state !== 'damaged') continue;
          const d = Math.hypot(br.x - this.enemyCitadelPos.x, br.y - this.enemyCitadelPos.y);
          if (d < bestD) {
            bestD = d;
            enemyBridge = br;
          }
        }
        if (enemyBridge) {
          this.damageBridge(enemyBridge.id, 220, 'player');
        }
      }
    }

    ev.resolved = true;
    ev.chosenOptionId = canonicalId;
    this.activeWorldEvent = null;
    sound.playCombo();
    const toastMsg = t('worldEvent.chosenToast', { event: ev.titleZh, option: chosen.labelZh });
    this.showToast(toastMsg, 3.2);
    this.logEvent('dev', toastMsg);
    this.onModalStateChange?.();
    return true;
  }

  private updateWorldEvents(dt: number): void {
    if (!this.isRts2DMap() || this.outcome !== 'playing') return;

    if (this.worldEventBuffTimers.harvestSec > 0) {
      this.worldEventBuffTimers.harvestSec = Math.max(0, this.worldEventBuffTimers.harvestSec - dt);
    }
    if (this.worldEventBuffTimers.eastWindSec > 0) {
      this.worldEventBuffTimers.eastWindSec = Math.max(0, this.worldEventBuffTimers.eastWindSec - dt);
    }
    if (this.worldEventBuffTimers.floodSec > 0) {
      this.worldEventBuffTimers.floodSec = Math.max(0, this.worldEventBuffTimers.floodSec - dt);
    }
    if (this.worldEventBuffTimers.allianceDiscountSec > 0) {
      this.worldEventBuffTimers.allianceDiscountSec = Math.max(
        0,
        this.worldEventBuffTimers.allianceDiscountSec - dt
      );
    }
    if (this.worldEventFogTimer > 0) {
      this.worldEventFogTimer = Math.max(0, this.worldEventFogTimer - dt);
    }
    if (this.floodDefenseBuffSec > 0) {
      this.floodDefenseBuffSec = Math.max(0, this.floodDefenseBuffSec - dt);
    }
    if (this.stormRaidBuffSec > 0) {
      this.stormRaidBuffSec = Math.max(0, this.stormRaidBuffSec - dt);
    }

    if (this.activeWorldEvent && !this.activeWorldEvent.resolved) {
      this.activeWorldEvent.remainingSec = Math.max(0, this.activeWorldEvent.remainingSec - dt);
      if (this.activeWorldEvent.remainingSec <= 0) {
        const expMsg = t('worldEvent.expiredToast', { event: this.activeWorldEvent.titleZh });
        this.activeWorldEvent = null;
        this.showToast(expMsg, 2.4);
        this.onModalStateChange?.();
      }
      return;
    }

    if (!this.openingCharterPending) {
      this.worldEventCooldownSec -= dt;
      if (this.worldEventCooldownSec <= 0) {
        this.worldEventCooldownSec = 105.0;
        this.triggerWorldEvent();
      }
    }
  }

  private updateMandatesAndDiplomacy(dt: number): void {
    if (!this.isRts2DMap() || this.outcome !== 'playing') return;

    // 0. Advance Development Mode Grand-Strategy Clock, Phases (210s / 420s) & 10:00 (600s) Victory Unlock!
    // v4.0 Overwhelming Advantage Acceleration: advances 2.0x ONLY when player holds >=75% outposts AND >=2 Sovereign breaches!
    let earlyOutpostCount = 0;
    for (const op of this.outposts) {
      if (op.owner === 'player') earlyOutpostCount++;
    }
    const clockRate = computeDevClockRate(
      earlyOutpostCount,
      this.outposts.length,
      this.enemySovereignBreachCount
    );
    if (clockRate > 1 && !this.devOverwhelmingAccelAnnounced && this.devMatchElapsedSec < MIN_DEV_VICTORY_SEC) {
      this.devOverwhelmingAccelAnnounced = true;
      const accelMsg = '⚡ 胜局已定！占领 ≥75% 要隘且两破敌主公御阵，霸业大限倒计时加速 2.0x！';
      this.vfx.showBanner('⚡ 霸业压制 · 2.0x 加速', accelMsg, '#ffd166', 3.0);
      this.showToast(accelMsg, 3.6);
      this.logEvent('dev', accelMsg);
    }
    this.devMatchElapsedSec += dt * clockRate;
    const phase = getDevPhaseInfo(this.devMatchElapsedSec);
    if (phase.phaseIndex > this.devPhaseIndex) {
      this.devPhaseIndex = phase.phaseIndex;
      sound.playImperialDecree();
      const phaseTitle = t('mandate.phaseLabel', {
        phase: String(phase.phaseIndex),
        name: phase.phaseNameZh
      });
      this.vfx.showBanner(`📜 ${phaseTitle}`, phase.descZh, '#ffd166', 3.4);
      this.showToast(`📜 ${phaseTitle} — ${phase.descZh}`, 3.8);
      this.logEvent('dev', `📜 进入【${phaseTitle}】！`);
    }
    if (!this.devVictoryUnlockedAnnounced && this.devMatchElapsedSec >= MIN_DEV_VICTORY_SEC) {
      this.devVictoryUnlockedAnnounced = true;
      sound.playImperialDecree();
      const unlockMsg = '🔥 十年霸业大限已至！天命登基与生擒敌主公全面解锁！';
      this.vfx.showBanner('🏆 霸业大限解封 · 决胜中原！', unlockMsg, '#ffd166', 3.8);
      this.showToast(unlockMsg, 4.2);
      this.logEvent('boss', unlockMsg);
    }

    const p = this.factionMandates.player;
    const wei = this.factionMandates.wei;
    const wu = this.factionMandates.wu;

    // 1. Decay active Truce timers
    for (const fid of ['wei', 'wu'] as const) {
      const f = this.factionMandates[fid];
      if (f.relation === 'truce' && f.truceTimer > 0) {
        f.truceTimer = Math.max(0, f.truceTimer - dt);
        if (f.truceTimer <= 0) {
          f.relation = fid === 'wei' ? 'war' : 'neutral';
          const msg =
            fid === 'wei'
              ? '⏳ 与【曹魏】的停战期已满，敌军重新恢复战备！'
              : '⏳ 与【孙吴】的停战期已满，江东恢复中立观望！';
          this.showToast(msg, 2.8);
          this.logEvent('dev', msg);
        }
      }
    }

    // 1b. Recompute Live Inter-Faction Dependencies & Trade Synergy Population Bonus (+1 pop / 15s)
    this.factionDependencies = buildFactionDependencies(this.factionMandates);
    const tradeDep = this.factionDependencies.find((d) => d.kind === 'trade_synergy');
    const tradeBonusActive = Boolean(tradeDep?.active);
    if (this.prevTradeSynergyActive && !tradeBonusActive) {
      const brokenMsg = '⚠ 商路中断！和平或同盟关系破裂，+25% 粮钱互市与人口增长红利暂停！';
      this.showToast(brokenMsg, 3.2);
      this.logEvent('dev', brokenMsg);
    }
    this.prevTradeSynergyActive = tradeBonusActive;
    if (tradeBonusActive && this.tradePopBonus < 35) {
      this.tradePopCarry += dt / 15.0;
      if (this.tradePopCarry >= 1) {
        const gain = Math.floor(this.tradePopCarry);
        this.tradePopCarry -= gain;
        this.tradePopBonus = Math.min(35, this.tradePopBonus + gain);
      }
    }
    const playerAllianceSatisfied =
      wei.relation === 'allied' ||
      wei.relation === 'truce' ||
      wu.relation === 'allied' ||
      wu.relation === 'truce';

    // 2. Allied Sun Wu periodic grain tribute (+55粮) & friendly cavalry reinforcements (~38s)
    if (wu.relation === 'allied') {
      this.wuTributeTimer -= dt;
      if (this.wuTributeTimer <= 0) {
        this.wuTributeTimer = 38.0;
        this.grain += 55;
        const sp = this.getPlayerBarracksSpawnPoint();
        this.spawnAllyUnit('cavalry', sp.row, sp.x - 14, 3, sp.y - 10);
        this.spawnAllyUnit('cavalry', sp.row, sp.x + 14, 3, sp.y + 10);
        this.vfx.addWave(sp.x, sp.y, 92, '#52b788', 0.45);
        this.vfx.addText(sp.x, sp.y - 34, '🤝 孙吴援军 (+55粮 · 2轻骑)!', '#64df85', 14);
        sound.playGrain();
        const msg = '🤝 盟友【孙吴】送来军粮 +55 并驰援 2 队江东轻骑！';
        this.showToast(msg, 3.0);
        this.logEvent('dev', msg);
      }
    }

    // 3. Recompute live Player metrics
    let pGranaries = 0;
    let pGranaryLvl = 0;
    let pBarracks = 0;
    let pFoundries = 0;
    for (const b of this.buildings) {
      if (b.hp <= 0) continue;
      if (b.defId === 'granary') {
        pGranaries++;
        pGranaryLvl += b.level;
      } else if (b.defId === 'barracks') {
        pBarracks++;
      } else if (b.defId === 'foundry') {
        pFoundries++;
      }
    }
    const pStrongholds = this.outposts.filter((op) => op.owner === 'player').length;
    const pSkyKites = this.allies.filter((a) => a.hp > 0 && (a.isFlying || a.kind === 'sky_kite')).length;
    const pGroundAllies = this.allies.filter((a) => a.hp > 0 && !a.isFlying && a.kind !== 'sky_kite').length;
    const pHeroes = this.heroes.filter((h) => h.hp > 0).length;

    p.strongholds = pStrongholds;
    p.population =
      computeFactionPopulation({
        granaries: pGranaries,
        granaryLevelSum: pGranaryLvl,
        barracks: pBarracks,
        foundries: pFoundries,
        strongholds: pStrongholds,
        heroes: pHeroes,
        allies: pGroundAllies,
        artisans: this.artisans.length,
        skyKites: pSkyKites
      }) +
      this.tradePopBonus +
      this.eventPopBonus;
    p.popCap = computeFactionPopCap(pStrongholds, pGranaries);
    p.tradeBonusActive = tradeBonusActive;
    p.allianceSatisfied = playerAllianceSatisfied;
    p.requiresAlliance = MANDATE_DEFS[p.mandate].requiresAlliance;
    p.dependencyHintZh = MANDATE_DEFS[p.mandate].dependencyHintZh;
    p.dependencyHintEn = MANDATE_DEFS[p.mandate].dependencyHintEn;

    const playerAtPeace = wei.relation !== 'war' && wu.relation !== 'war';
    if (playerAtPeace) {
      p.peaceSeconds += dt;
    }
    p.targetValue = MANDATE_DEFS[p.mandate].targetValue;
    p.currentValue =
      p.mandate === 'peacekeeper'
        ? Math.floor(p.peaceSeconds)
        : p.mandate === 'conqueror'
        ? p.strongholds
        : p.mandate === 'prosperity'
        ? Math.floor(p.population)
        : this.enemySovereign?.status === 'captured'
        ? 1
        : 0;
    const pRawMetric = p.mandate === 'peacekeeper' ? p.peaceSeconds : p.currentValue;
    p.progress = Math.max(0, Math.min(1, pRawMetric / Math.max(1, p.targetValue)));
    const pDepOk =
      p.mandate === 'peacekeeper'
        ? playerAllianceSatisfied
        : p.mandate === 'prosperity'
        ? tradeBonusActive
        : true;
    p.completed = pRawMetric >= p.targetValue && pDepOk;

    // 4. Recompute live Cao Wei metrics (local AI mode; online P2P also synced via mandate_sync)
    if (!isOnlinePvpMode(this.pvpMode)) {
      let wGranaries = 0;
      let wGranaryLvl = 0;
      let wBarracks = 0;
      let wFoundries = 0;
      for (const rb of this.rivalBuildings) {
        if (rb.hp <= 0) continue;
        if (rb.defId === 'granary') {
          wGranaries++;
          wGranaryLvl += rb.level;
        } else if (rb.defId === 'barracks') {
          wBarracks++;
        } else if (rb.defId === 'foundry') {
          wFoundries++;
        }
      }
      const wStrongholds = this.outposts.filter((op) => op.owner === 'enemy').length;
      const wSkyKites = this.enemies.filter((e) => e.hp > 0 && (e.isFlying || e.kind === 'enemy_sky_kite')).length;
      const wGroundEnemies = this.enemies.filter((e) => e.hp > 0 && !e.isFlying && e.kind !== 'enemy_sky_kite').length;
      const wHeroes = this.rivalHeroes.filter((rh) => rh.hp > 0).length;

      wei.strongholds = wStrongholds;
      wei.population = computeFactionPopulation({
        granaries: wGranaries,
        granaryLevelSum: wGranaryLvl,
        barracks: wBarracks,
        foundries: wFoundries,
        strongholds: wStrongholds,
        heroes: wHeroes,
        allies: Math.min(12, wGroundEnemies),
        artisans: wBarracks > 0 ? 1 : 0,
        skyKites: wSkyKites
      });
      wei.popCap = computeFactionPopCap(wStrongholds, wGranaries);
      wei.tradeBonusActive = wei.relation === 'allied' || wei.relation === 'truce';
      wei.allianceSatisfied = wei.tradeBonusActive;
      wei.requiresAlliance = MANDATE_DEFS[wei.mandate].requiresAlliance;
      if (wei.relation === 'truce' || wei.relation === 'allied') {
        wei.peaceSeconds += dt;
      }
      wei.targetValue = MANDATE_DEFS[wei.mandate].targetValue;
      wei.currentValue =
        wei.mandate === 'peacekeeper'
          ? Math.floor(wei.peaceSeconds)
          : wei.mandate === 'conqueror'
          ? wei.strongholds
          : wei.mandate === 'prosperity'
          ? Math.floor(wei.population)
          : this.playerSovereign?.status === 'captured'
          ? 1
          : 0;
      const wRawMetric = wei.mandate === 'peacekeeper' ? wei.peaceSeconds : wei.currentValue;
      wei.progress = Math.max(0, Math.min(1, wRawMetric / Math.max(1, wei.targetValue)));
      wei.completed = wRawMetric >= wei.targetValue;
    }

    // 5. Organic 3rd-Faction East Sun Wu progression calibrated for 10–15 min grand strategy arc
    const wuWarPenalty = wu.relation === 'war' ? 0.45 : 1.0;
    const wuPopRate = (wu.relation === 'allied' ? 0.14 : 0.105) * wuWarPenalty;
    const wuPopLimit = wu.mandate === 'prosperity' ? 100 : 88;
    this.wuPopCarry += wuPopRate * dt;
    if (this.wuPopCarry >= 1) {
      const whole = Math.floor(this.wuPopCarry);
      this.wuPopCarry -= whole;
      wu.population = Math.min(wuPopLimit, Math.floor(wu.population) + whole);
    } else {
      wu.population = Math.floor(wu.population);
    }
    const wuMilestoneSec = this.devMatchElapsedSec * wuWarPenalty;
    wu.strongholds = Math.min(5, 1 + Math.floor(wuMilestoneSec / 185));
    wu.popCap = computeFactionPopCap(wu.strongholds, 3);
    wu.tradeBonusActive = wu.relation === 'allied' || wu.relation === 'truce';
    wu.allianceSatisfied = wu.tradeBonusActive;
    wu.requiresAlliance = MANDATE_DEFS[wu.mandate].requiresAlliance;
    if (wu.relation !== 'war') {
      wu.peaceSeconds += (wu.relation === 'allied' ? 0.92 : 0.72) * dt;
    }
    wu.targetValue = MANDATE_DEFS[wu.mandate].targetValue;
    wu.currentValue =
      wu.mandate === 'peacekeeper'
        ? Math.floor(wu.peaceSeconds)
        : wu.mandate === 'conqueror'
        ? wu.strongholds
        : wu.mandate === 'prosperity'
        ? Math.floor(wu.population)
        : wu.relation === 'allied' && this.enemySovereign?.status === 'captured'
        ? 1
        : 0;
    const wuRawMetric = wu.mandate === 'peacekeeper' ? wu.peaceSeconds : wu.currentValue;
    wu.progress = Math.max(0, Math.min(1, wuRawMetric / Math.max(1, wu.targetValue)));
    wu.completed = wuRawMetric >= wu.targetValue;

    // 5b. Balance-of-Power Envoy Alert when an un-allied rival crosses 70% Mandate progress!
    for (const rival of [wei, wu]) {
      if (
        !this.envoyWarnedFactions.has(rival.factionId) &&
        rival.relation !== 'allied' &&
        rival.progress >= 0.7
      ) {
        this.envoyWarnedFactions.add(rival.factionId);
        sound.playWorldEventChime();
        const pct = Math.round(rival.progress * 100);
        const envoyMsg = `📜 诸侯急报！【${rival.nameZh}】天命进度已达 ${pct}%，速合纵结盟或发兵遏制！`;
        this.showToast(envoyMsg, 3.8);
        this.logEvent('boss', envoyMsg);
      }
    }

    // 6. Periodic P2P Mandate Sync in Online PvP
    if (isOnlinePvpMode(this.pvpMode)) {
      this.mandateSyncTimer += dt;
      if (this.mandateSyncTimer >= 2.5 || p.completed) {
        this.mandateSyncTimer = 0;
        this.onSendPvpCommand?.(
          createMandateSyncCommand(p.mandate, p.currentValue, p.targetValue, {
            population: p.population,
            relation: wei.relation,
            completed: p.completed
          })
        );
      }
    }

    // 7. Evaluate Asymmetric Mandate & Allied Coalition Win / Loss (Strictly Gated by >= 10:00 MIN_DEV_VICTORY_SEC!)
    const victoryUnlocked = this.devMatchElapsedSec >= MIN_DEV_VICTORY_SEC;
    if (!victoryUnlocked) {
      if (p.completed && !this.earlyHoldVictoryAnnounced) {
        this.earlyHoldVictoryAnnounced = true;
        const holdMsg = '⏳ 条件已达！稳守优势至 10:00 霸业大限即可登基称霸！';
        this.showToast(holdMsg, 3.8);
        this.logEvent('dev', holdMsg);
      }
      return;
    }

    if (p.completed) {
      const mDef = MANDATE_DEFS[p.mandate];
      sound.playSovereignCaptured(true);
      this.logEvent('boss', `🏆 天命功成 · 完成【${mDef.nameZh}】天命大捷！`);
      this.winGame(`🏆 天命功成 · 率先完成【${mDef.nameZh}】天命，天下归心大捷！`);
      return;
    }

    for (const ally of [wu, wei]) {
      if (ally.relation === 'allied' && ally.completed) {
        const mDef = MANDATE_DEFS[ally.mandate];
        sound.playAllianceForged();
        this.logEvent('boss', `🤝 盟约共赢 · 盟友【${ally.nameZh}】完成【${mDef.nameZh}】，共享盛世大捷！`);
        this.winGame(`🤝 盟约共赢 · 与【${ally.nameZh}】合纵共襄【${mDef.nameZh}】大业，同登大捷！`);
        return;
      }
    }

    for (const rival of [wei, wu]) {
      if (rival.relation !== 'allied' && rival.completed) {
        const mDef = MANDATE_DEFS[rival.mandate];
        sound.playSovereignCaptured(false);
        this.logEvent('boss', `📜 诸侯【${rival.nameZh}】率先完成【${mDef.nameZh}】天命，争霸失利！`);
        this.loseGame(`📜 诸侯率先完成天命 · 【${rival.nameZh}】达成【${mDef.nameZh}】，争霸失利！`);
        return;
      }
    }
  }

  private settleBattleLoot(won: boolean): void {
    // Auto-sweep all uncollected battlefield orbs & supply crates into settlement bonus!
    const swept = sweepBattlefieldSpoils(this.orbs, this.crates);
    this.grain += swept.grainDelta;
    this.iron += swept.ironDelta;
    this.coins += swept.coinsDelta;
    this.orbs = [];
    this.crates = [];

    const foundryDropBonusPct = computeFoundryDropBonusPct(this.buildings);
    const difficultyTier = computeSettlementDifficultyTier({
      gameMode: this.gameMode,
      won,
      isEndless: Boolean(this.campaign.isEndless),
      endlessWaveNum: this.endlessWaveNum,
      developmentEra: this.developmentEra,
      pvpDifficulty: this.pvpDifficulty,
      campaignIndex: this.campaign.index
    });

    this.lastBattleLoot = saveStore.claimBattleSpoils({
      won,
      mode: this.gameMode,
      leftoverGrain: Math.floor(this.grain),
      leftoverCoins: Math.floor(this.coins),
      leftoverOrbsCount: swept.sweptOrbs,
      leftoverCratesCount: swept.sweptCrates,
      kills: this.totalKills,
      bossesKilled: this.bossesKilled,
      reactions: this.totalReactions,
      difficultyTier,
      foundryDropBonusPct,
      difficulty: this.difficulty
    });
    this.coins = 0;

    if (this.gameMode === 'development' && won) {
      saveStore.recordDevWin();
    } else if (this.gameMode === 'trial') {
      const trialScore = computeTrialScore({
        totalKills: this.totalKills,
        bossesKilled: this.bossesKilled,
        totalReactions: this.totalReactions,
        won,
        elapsedTotal: this.elapsedTotal
      });
      saveStore.recordTrialScore(trialScore);
    }
  }

  private winGame(reason: string): void {
    if (this.outcome !== 'playing') return;
    this.outcome = 'won';
    this.pvpOutcomeReason = reason;
    this.hitStopTimer = 0;
    this.flushPlayTime(true);

    const beforeAchIds = new Set(Object.keys(saveStore.data.achievements));
    const starBreakdown = this.getStarBreakdown();
    const stars: 1 | 2 | 3 = starBreakdown.stars;
    this.lastStars = stars;
    this.settleBattleLoot(true);
    if (this.gameMode === 'trial') {
      if (saveStore.recordTrialClear(this.trialElapsedSec)) {
        this.isNewRecord = true;
      }
      unlockAchievement('trial_clear');
      if (this.trialElapsedSec <= 150) {
        unlockAchievement('trial_speedrun');
      }
    } else if (this.gameMode === 'siege') {
      saveStore.recordSiegeWin(this.siegeScenarioId, this.siegeRole, stars);
      if (this.siegeScenarioId === 'hefei_215') unlockAchievement('siege_hefei');
      else if (this.siegeScenarioId === 'chencang_228') unlockAchievement('siege_chencang');
      else if (this.siegeScenarioId === 'fancheng_219') unlockAchievement('siege_fancheng');
      else if (this.siegeScenarioId === 'xicheng_228') unlockAchievement('siege_empty_fort');
      if (isOnlinePvpMode(this.pvpMode)) {
        this.onSyncPvpState?.(this.getLocalPeerState());
      }
    } else if (!isPvpMode(this.pvpMode) && this.gameMode === 'defense') {
      if (this.activeEndgameChallengeId) {
        const hpPct = Math.max(1, Math.round((this.ownHp / Math.max(1, this.ownMaxHp)) * 100));
        const egRes = saveStore.recordEndgameClear(this.activeEndgameChallengeId, hpPct);
        if (egRes.isNewBest) {
          this.isNewRecord = true;
        }
      }
      saveStore.recordVictory(
        this.campaign.id,
        stars,
        this.elapsedTotal,
        this.totalKills,
        this.totalReactions,
        this.totalCombosUsed
      );
      if (this.campaign.id === 'hulao') unlockAchievement('hulao_clear');
      else if (this.campaign.id === 'chibi') unlockAchievement('chibi_clear');
    } else if (isOnlinePvpMode(this.pvpMode)) {
      this.onSyncPvpState?.(this.getLocalPeerState());
    }

    unlockAchievement('first_victory');
    if (this.gameMode === 'development') {
      unlockAchievement('dev_first_win');
    }
    if (this.ownHp >= this.ownMaxHp) {
      recordCareerStat({ flawlessWins: 1 });
      unlockAchievement('flawless_citadel');
    }
    if (this.difficulty === 'hard') {
      unlockAchievement('overlord_conqueror');
    }
    evaluateSaveAchievements();
    this.emitNewlyUnlockedSince(beforeAchIds);

    sound.setBossIntensity(false);
    sound.setDangerOverdrive(false);
    this.vfx.triggerFlash('#ffd166', 0.35);
    this.vfx.showBanner('大获全胜', reason, '#ffd166', 3.0);
    sound.playVictory();
    const mvp = this.getMvpHero();
    if (mvp && (typeof window !== 'undefined' || platformEnv.isWeChatMiniGame)) {
      setTimeout(() => {
        if (this.outcome === 'won') {
          sound.playHeroVoice(mvp.defId);
        }
      }, 680);
    }
    this.onModalStateChange?.();
  }

  private loseGame(reason = '整顿军备，择阵再战！'): void {
    if (this.outcome !== 'playing') return;
    this.outcome = 'lost';
    this.pvpOutcomeReason = reason;
    this.hitStopTimer = 0;
    this.flushPlayTime(true);

    const beforeAchIds = new Set(Object.keys(saveStore.data.achievements));
    this.lastStars = 0;
    this.settleBattleLoot(false);
    if (this.campaign.isEndless) {
      if (saveStore.recordEndlessWave(this.endlessWaveNum)) {
        this.isNewRecord = true;
      }
      if (this.endlessWaveNum >= 10) {
        unlockAchievement('endless_wave_10');
      }
    }
    if (!isPvpMode(this.pvpMode)) {
      saveStore.recordDefeatStats(this.totalKills, this.totalReactions, this.totalCombosUsed);
    } else if (isOnlinePvpMode(this.pvpMode)) {
      this.onSyncPvpState?.(this.getLocalPeerState());
    }
    evaluateSaveAchievements();
    this.emitNewlyUnlockedSince(beforeAchIds);

    sound.setBossIntensity(false);
    sound.setDangerOverdrive(false);
    this.vfx.showBanner(
      this.campaign.isEndless ? `无尽止步 第${this.endlessWaveNum}波` : '主城失守',
      reason,
      '#ff595e',
      3.0
    );
    sound.playDefeat();
    this.onModalStateChange?.();
  }

  private spawnAllyUnit(
    kind: 'footman' | 'elite' | 'cavalry',
    row: number,
    x: number,
    tier?: BuildingTier,
    overrideY?: number
  ): void {
    const safeR = Math.max(0, Math.min(this.gridRows - 1, Math.floor(row)));
    const cy = overrideY ?? GRID_Y + safeR * CELL_H + CELL_H / 2;
    const stratMult = this.hasStratagem('double_barracks') ? 1.2 : 1;
    const resolvedTier: BuildingTier =
      tier ?? (kind === 'cavalry' ? 3 : kind === 'elite' ? 2 : 1);
    const cfg =
      kind === 'cavalry'
        ? resolvedTier >= 4
          ? { hp: 460, atk: 52, speed: 104, interval: 0.78, color: '#ffd166', armorPierce: 0.3, cleaveRadius: 76 }
          : resolvedTier === 3
          ? { hp: 330, atk: 36, speed: 96, interval: 0.84, color: '#a84cff', armorPierce: 0.15, cleaveRadius: 0 }
          : resolvedTier === 2
          ? { hp: 255, atk: 27, speed: 94, interval: 0.85, color: '#b26bff', armorPierce: 0.12, cleaveRadius: 0 }
          : { hp: 175, atk: 19, speed: 90, interval: 0.88, color: '#c084fc', armorPierce: 0.08, cleaveRadius: 0 }
        : resolvedTier >= 4
        ? { hp: 440, atk: 44, speed: 68, interval: 0.82, color: '#4ee09c', armorPierce: 0.25, cleaveRadius: 58 }
        : resolvedTier === 3
        ? { hp: 325, atk: 34, speed: 66, interval: 0.85, color: '#3bc47d', armorPierce: 0.22, cleaveRadius: 0 }
        : kind === 'elite' || resolvedTier === 2
        ? { hp: 245, atk: 26, speed: 64, interval: 0.88, color: '#3bc47d', armorPierce: 0.2, cleaveRadius: 0 }
        : { hp: 155, atk: 17, speed: 55, interval: 0.94, color: '#5fa8d3', armorPierce: 0, cleaveRadius: 0 };

    const cavFlankReady =
      kind === 'cavalry' && this.isDualBaseMode() && this.troopStates.cavalry.order === 'flank';

    const clampedPt = this.isRts2DMap()
      ? this.clampPointToPassableWorld(x, cy + (Math.random() - 0.5) * 14)
      : { x, y: cy + (Math.random() - 0.5) * 14, row: safeR };

    const initAllyFacing: 1 | -1 = this.isRts2DMap()
      ? (() => {
          if (this.enemyBaseDiscovered) {
            return this.enemyCitadelPos.x >= clampedPt.x ? 1 : -1;
          }
          const st = kind === 'cavalry' ? this.troopStates.cavalry : this.troopStates.infantry;
          if (st.rallyActive) {
            const rp = this.cellCenter(st.rallyRow, st.rallyCol);
            if (Math.abs(rp.x - clampedPt.x) > 8) return rp.x >= clampedPt.x ? 1 : -1;
          }
          return this.getPlayerDefaultFacingAtX(clampedPt.x);
        })()
      : 1;

    const spawnedAlly: AllyUnit & { facing?: 1 | -1 } = {
      uid: this.nextUid++,
      kind,
      tier: resolvedTier,
      row: clampedPt.row,
      x: clampedPt.x,
      y: clampedPt.y,
      hp: Math.round(cfg.hp * stratMult),
      maxHp: Math.round(cfg.hp * stratMult),
      atk: Math.round(cfg.atk * stratMult),
      speed: cfg.speed,
      attackTimer: 0,
      attackInterval: cfg.interval,
      hitFlash: 0,
      color: cfg.color,
      attackAnim: 0,
      armorPierce: cfg.armorPierce,
      cleaveRadius: cfg.cleaveRadius,
      flankBurstReady: cavFlankReady ? true : undefined,
      holdingLine: false,
      targetRow: cavFlankReady ? this.troopStates.cavalry.rallyRow : undefined,
      cmdMode: this.isRts2DMap() ? 'auto' : undefined,
      facing: initAllyFacing
    };
    this.allies.push(spawnedAlly);
  }

  isWaterAtWorld(row: number, x: number): boolean {
    const r = Math.max(0, Math.min(this.gridRows - 1, Math.floor(row)));
    if (x >= GRID_X + this.gridCols * CELL_W) {
      return this.tiles[r]?.[this.gridCols - 1]?.terrain === 'water';
    }
    if (x < GRID_X) return false;
    const col = Math.floor((x - GRID_X) / CELL_W);
    return this.tiles[r]?.[col]?.terrain === 'water';
  }

  findNavigableWaterRow(preferredRow: number): number | null {
    const hasEastWaterway = (r: number): boolean => {
      if (this.tiles[r]?.[this.gridCols - 1]?.terrain !== 'water') return false;
      let waterCnt = 0;
      for (let c = Math.max(0, this.gridCols - 5); c < this.gridCols; c++) {
        if (this.tiles[r]?.[c]?.terrain === 'water') waterCnt++;
      }
      return waterCnt >= 2;
    };
    const pref = Math.max(0, Math.min(this.gridRows - 1, Math.floor(preferredRow)));
    if (hasEastWaterway(pref)) return pref;
    const order = Array.from({ length: this.gridRows }, (_, i) => i).sort(
      (a, b) => Math.abs(a - pref) - Math.abs(b - pref)
    );
    for (const r of order) {
      if (hasEastWaterway(r)) return r;
    }
    return null;
  }

  private findWaterLaunchX(row: number, x: number): number | null {
    const r = Math.max(0, Math.min(this.gridRows - 1, Math.floor(row)));
    if (this.isWaterAtWorld(r, x)) return x;
    const probeOffsets = [CELL_W * 0.5, CELL_W * 1.0, CELL_W * 1.5];
    for (const off of probeOffsets) {
      const px = x + off;
      if (this.isWaterAtWorld(r, px)) {
        const col = Math.max(0, Math.min(this.gridCols - 1, Math.floor((px - GRID_X) / CELL_W)));
        return Math.max(x, GRID_X + col * CELL_W + 10);
      }
    }
    return null;
  }

  hasWaterAhead(row: number, x: number): boolean {
    return this.findWaterLaunchX(row, x) !== null;
  }

  private findRowWaterEntryX(row: number): number | null {
    const r = Math.max(0, Math.min(this.gridRows - 1, Math.floor(row)));
    for (let c = 0; c < this.gridCols - 1; c++) {
      if (this.tiles[r]?.[c]?.terrain === 'water' && this.tiles[r]?.[c + 1]?.terrain === 'water') {
        return GRID_X + c * CELL_W + 16;
      }
    }
    return null;
  }

  private spawnDisembarkUnit(kind: 'infantry' | 'archer', row: number, x: number, y: number): void {
    const r = Math.max(0, Math.min(this.gridRows - 1, Math.floor(row)));
    const waveScale = this.campaign.isEndless
      ? 1 + (this.endlessWaveNum - 1) * 0.14
      : 1 + this.currentWaveIdx * 0.16;
    const diffCfg = getDifficultyConfig(this.difficulty);
    const isArc = kind === 'archer';
    const hp = Math.max(10, Math.round((isArc ? 125 : 175) * waveScale * (this.campaign.stageHpMult ?? 1) * diffCfg.enemyHpMult));
    const atk = Math.max(4, Math.round((isArc ? 15 : 18) * (1 + this.currentWaveIdx * 0.1) * (this.campaign.stageAtkMult ?? 1) * diffCfg.enemyAtkMult));
    this.enemies.push({
      uid: this.nextUid++,
      kind,
      name: isArc ? '登岸连弩手' : '登岸曹军锐卒',
      isBoss: false,
      row: r,
      x: Math.max(GRID_X + 20, Math.min(this.enemyFortressX - 20, x)),
      y: Math.max(GRID_Y + 18, Math.min(GRID_Y + this.gridRows * CELL_H - 18, y)),
      hp,
      maxHp: hp,
      atk,
      speed: isArc ? 30 : 34,
      rangePx: isArc ? 230 : 36,
      attackTimer: 0.4,
      attackInterval: isArc ? 1.45 : 1.05,
      statuses: { wind: 0, fire: 0, water: 2.5, lightning: 0, armorBreak: 0, charm: 0 },
      stunTimer: 0,
      hitFlash: 0,
      grainReward: isArc ? 10 : 12,
      ironReward: isArc ? 4 : 4,
      fortressDmg: isArc ? 55 : 65,
      blockedByUid: null,
      bossSkillTimer: 6,
      attackAnim: 0,
      facing: -1
    } as EnemyInstance & { facing?: 1 | -1 });
  }

  private spawnEnemy(
    kind: EnemyKind,
    row: number,
    overrideX?: number,
    overrideY?: number,
    overrideAiRole?: EnemyAiRole
  ): void {
    let r = row >= 0 && row < this.gridRows ? row : Math.floor(Math.random() * this.gridRows);
    let isLandVariant = false;
    let nameOverride: string | null = null;
    let rangeOverride: number | null = null;
    let speedOverride: number | null = null;

    if (kind === 'boss_caocao_ship') {
      const waterRow = this.isRts2DMap() ? null : this.findNavigableWaterRow(r);
      if (waterRow === null) {
        // Pure land map -> Land Warlord variant (ZERO wooden ship on dry ground!)
        isLandVariant = true;
        nameOverride = '魏武曹操·亲征';
        rangeOverride = 145;
        speedOverride = 24;
      } else {
        // Navigable river channel -> spawn strictly in the water lane!
        r = waterRow;
      }
    }

    let spawnX = overrideX ?? this.enemySpawnX;
    let spawnY = overrideY ?? GRID_Y + r * CELL_H + CELL_H / 2;

    if (this.isRts2DMap()) {
      if (kind === 'enemy_sky_kite') {
        const rawX = overrideX ?? this.enemyCitadelPos.x + (Math.random() - 0.5) * 34;
        const rawY = overrideY ?? this.enemyCitadelPos.y + (Math.random() - 0.5) * 34;
        spawnX = Math.max(GRID_X + 24, Math.min(this.worldW - 24, rawX));
        spawnY = Math.max(GRID_Y + 24, Math.min(this.worldHeight - 24, rawY));
        r = Math.max(0, Math.min(this.gridRows - 1, Math.floor((spawnY - GRID_Y) / CELL_H)));
      } else if (overrideX === undefined && overrideY === undefined) {
        const jitX = (Math.random() - 0.5) * 34;
        const jitY = (Math.random() - 0.5) * 34;
        const safe = this.clampPointToPassableWorld(
          this.enemyCitadelPos.x + jitX,
          this.enemyCitadelPos.y + jitY
        );
        spawnX = safe.x;
        spawnY = safe.y;
        r = safe.row;
      } else {
        const safe = this.clampPointToPassableWorld(spawnX, spawnY);
        spawnX = safe.x;
        spawnY = safe.y;
        r = safe.row;
      }
    } else if (
      overrideX === undefined &&
      this.activeDevMap &&
      (kind !== 'boss_caocao_ship' || isLandVariant)
    ) {
      const campRows = this.activeDevMap.rivalCampRows;
      if (campRows.length > 0 && !campRows.includes(r)) {
        r = campRows.reduce(
          (best, cand) => (Math.abs(cand - r) < Math.abs(best - r) ? cand : best),
          campRows[0]
        );
      }
      spawnY = GRID_Y + r * CELL_H + CELL_H / 2;
    }

    const waveScale = this.campaign.isEndless
      ? 1 + (this.endlessWaveNum - 1) * 0.22 + Math.floor((this.endlessWaveNum - 1) / 3) * 0.16
      : 1 + this.currentWaveIdx * 0.2;
    const waveAtkScale = this.campaign.isEndless
      ? 1 + (this.endlessWaveNum - 1) * 0.16 + Math.floor((this.endlessWaveNum - 1) / 3) * 0.12
      : 1 + this.currentWaveIdx * 0.14;

    const specs: Record<
      EnemyKind,
      { name: string; isBoss: boolean; hp: number; atk: number; speed: number; range: number; interval: number; grain: number; iron: number; fortDmg: number }
    > = {
      infantry: { name: '曹军步卒', isBoss: false, hp: 185, atk: 19, speed: 35, range: 36, interval: 1.02, grain: 14, iron: 5, fortDmg: 80 },
      archer: { name: '连弩弓手', isBoss: false, hp: 135, atk: 16, speed: 31, range: 230, interval: 1.4, grain: 16, iron: 7, fortDmg: 70 },
      cavalry: { name: '虎豹轻骑', isBoss: false, hp: 268, atk: 28, speed: 66, range: 40, interval: 0.92, grain: 22, iron: 9, fortDmg: 115 },
      ram: { name: '重装冲车', isBoss: false, hp: 680, atk: 48, speed: 21, range: 44, interval: 1.45, grain: 35, iron: 16, fortDmg: 195 },
      banner_bearer: { name: '战旗号令兵', isBoss: false, hp: 235, atk: 14, speed: 33, range: 38, interval: 1.25, grain: 24, iron: 10, fortDmg: 85 },
      shield_guard: { name: '重盾反箭兵', isBoss: false, hp: 360, atk: 24, speed: 27, range: 38, interval: 1.18, grain: 26, iron: 12, fortDmg: 105 },
      fire_sapper: { name: '潜行火工兵', isBoss: false, hp: 145, atk: 20, speed: 58, range: 40, interval: 0.95, grain: 22, iron: 8, fortDmg: 150 },
      boss_huaxiong: { name: '猛将华雄', isBoss: true, hp: 1600, atk: 52, speed: 26, range: 48, interval: 1.1, grain: 120, iron: 55, fortDmg: 340 },
      boss_xiahoudun: { name: '独眼夏侯惇', isBoss: true, hp: 2050, atk: 58, speed: 28, range: 52, interval: 1.08, grain: 140, iron: 65, fortDmg: 380 },
      boss_caoren: { name: '八门曹仁', isBoss: true, hp: 2650, atk: 62, speed: 24, range: 52, interval: 1.12, grain: 160, iron: 80, fortDmg: 430 },
      boss_caocao_ship: { name: '楼船曹操', isBoss: true, hp: 3550, atk: 70, speed: 22, range: 175, interval: 1.2, grain: 220, iron: 100, fortDmg: 540 },
      enemy_sky_kite: { name: '魏军火鸢', isBoss: false, hp: 260, atk: 32, speed: 82, range: 210, interval: 1.35, grain: 38, iron: 18, fortDmg: 145 }
    };

    const sp = specs[kind];
    const diffCfg = getDifficultyConfig(this.difficulty);
    const stageHpMult = this.campaign.stageHpMult ?? 1.0;
    const stageAtkMult = this.campaign.stageAtkMult ?? 1.0;
    const stageSpdMult = this.campaign.stageSpeedMult ?? 1.0;
    const bossScale = this.campaign.isEndless
      ? 1 + Math.max(0, this.endlessWaveNum - 3) * 0.16
      : 1 + this.currentWaveIdx * 0.08;
    const hp = Math.max(
      10,
      Math.round(sp.hp * (sp.isBoss ? bossScale : waveScale) * stageHpMult * diffCfg.enemyHpMult)
    );
    const atk = Math.max(
      4,
      Math.round(sp.atk * (sp.isBoss ? bossScale : waveAtkScale) * stageAtkMult * diffCfg.enemyAtkMult)
    );
    const finalSpeed = Math.round((speedOverride ?? sp.speed) * stageSpdMult * diffCfg.enemySpeedMult);

    let aiRole: EnemyAiRole | undefined = undefined;
    let patrolTargetX: number | undefined = undefined;
    let patrolTargetY: number | undefined = undefined;
    if (this.isRts2DMap()) {
      const aiAssaultReady = this.aiDiscoveredPlayerBase && this.aiMusterCountdownSec <= 0;
      if (overrideAiRole) {
        aiRole = overrideAiRole;
      } else if (!aiAssaultReady) {
        const garrisonCount = this.enemies.filter((x) => x.hp > 0 && x.aiRole === 'garrison').length;
        const patrolCount = this.enemies.filter((x) => x.hp > 0 && x.aiRole === 'patrol').length;
        aiRole = garrisonCount < 2 || garrisonCount <= patrolCount ? 'garrison' : 'patrol';
      } else {
        aiRole = 'assault';
      }

      if (aiRole === 'garrison') {
        const slotIdx = this.enemies.length;
        const ang = (slotIdx * 2.15 + 0.6) % (Math.PI * 2);
        const rad = 165 + (slotIdx % 3) * 45;
        const pt = this.clampPointToPassableWorld(
          this.enemyCitadelPos.x + Math.cos(ang) * rad,
          this.enemyCitadelPos.y + Math.sin(ang) * rad
        );
        patrolTargetX = pt.x;
        patrolTargetY = pt.y;
      } else if (aiRole === 'patrol') {
        const pt = this.pickAiPatrolOutpostPoint();
        patrolTargetX = pt.x;
        patrolTargetY = pt.y;
      }
    }

    const initEnemyFacing: 1 | -1 = this.isRts2DMap()
      ? patrolTargetX !== undefined && Math.abs(patrolTargetX - spawnX) > 4
        ? patrolTargetX >= spawnX
          ? 1
          : -1
        : aiRole === 'assault' || aiRole === 'raider'
        ? this.playerCitadelPos.x >= spawnX
          ? 1
          : -1
        : this.getEnemyDefaultFacingAtX(spawnX)
      : -1;

    const spawnedEnemy: EnemyInstance & { facing?: 1 | -1 } = {
      uid: this.nextUid++,
      kind,
      name: nameOverride ?? sp.name,
      isBoss: sp.isBoss,
      row: r,
      x: spawnX,
      y: this.isRts2DMap() ? spawnY : spawnY + (sp.isBoss ? 0 : (Math.random() - 0.5) * 10),
      hp,
      maxHp: hp,
      atk,
      speed: finalSpeed,
      rangePx: rangeOverride ?? sp.range,
      attackTimer: 0.4,
      attackInterval: sp.interval,
      statuses: { wind: 0, fire: 0, water: 0, lightning: 0, armorBreak: 0, charm: 0 },
      stunTimer: 0,
      hitFlash: 0,
      grainReward: sp.grain,
      ironReward: sp.iron,
      fortressDmg: sp.fortDmg,
      blockedByUid: null,
      bossSkillTimer: 5.5,
      attackAnim: 0,
      isLandVariant: kind === 'boss_caocao_ship' ? isLandVariant : undefined,
      anchoredAtShore: kind === 'boss_caocao_ship' && !isLandVariant ? false : undefined,
      disembarkTimer: kind === 'boss_caocao_ship' && !isLandVariant ? 4.2 : undefined,
      shieldTimer: 0,
      flankTargetRow: null,
      chargeBuffTimer: 0,
      stunImmuneTimer: 0,
      aiRole,
      patrolTargetX,
      patrolTargetY,
      isFlying: kind === 'enemy_sky_kite' ? true : undefined,
      altitude: kind === 'enemy_sky_kite' ? 52 : undefined,
      facing: initEnemyFacing
    };
    this.enemies.push(spawnedEnemy);
    if (spawnedEnemy.isBoss) {
      this.stageBossSpawned = true;
    }
  }

  update(rawDt: number): void {
    // Smooth camera pan & zoom lerp works even while paused for tactical battlefield inspection!
    const camAlpha = 1 - Math.exp(-14 * rawDt);
    if (Math.abs(this.targetZoom - this.cameraZoom) < 0.0015) {
      this.cameraZoom = this.targetZoom;
    } else {
      this.cameraZoom += (this.targetZoom - this.cameraZoom) * camAlpha;
    }
    if (Math.abs(this.targetCameraX - this.cameraX) < 0.35) {
      this.cameraX = this.targetCameraX;
    } else {
      this.cameraX += (this.targetCameraX - this.cameraX) * camAlpha;
    }
    if (Math.abs(this.targetCameraY - this.cameraY) < 0.35) {
      this.cameraY = this.targetCameraY;
    } else {
      this.cameraY += (this.targetCameraY - this.cameraY) * camAlpha;
    }

    if (this.toastTimer > 0) {
      this.toastTimer = Math.max(0, this.toastTimer - rawDt);
    }
    if (this.activeEmotePopup) {
      this.activeEmotePopup.timer -= rawDt;
      if (this.activeEmotePopup.timer <= 0) {
        this.activeEmotePopup = null;
      }
    }
    if (this.activeEmoteBanner) {
      this.activeEmoteBanner.timer -= rawDt;
      if (this.activeEmoteBanner.timer <= 0) {
        this.activeEmoteBanner = null;
      }
    }
    if (this.siegeTacticVfx) {
      this.siegeTacticVfx.timer -= rawDt;
      if (this.siegeTacticVfx.timer <= 0) {
        this.siegeTacticVfx = null;
      }
    }
    if (this.pendingAiEmote && this.outcome === 'playing' && !this.paused && !this.systemPaused) {
      this.pendingAiEmote.timer -= rawDt;
      if (this.pendingAiEmote.timer <= 0) {
        const replyId = this.pendingAiEmote.emoteId;
        this.pendingAiEmote = null;
        this.receiveRemoteCommand(createEmoteCommand(replyId));
      }
    }
    this.updateRadarPings(rawDt);
    this.updateMarchWaypoints(rawDt);
    for (const cls of ['cavalry', 'infantry', 'ranged'] as TroopClassId[]) {
      if (this.troopStates[cls].pulseTimer > 0) {
        this.troopStates[cls].pulseTimer = Math.max(0, this.troopStates[cls].pulseTimer - rawDt);
      }
    }
    this.vfx.update(rawDt);

    const onlineLive = isOnlinePvpMode(this.pvpMode);
    if (
      (!onlineLive && (this.paused || this.systemPaused)) ||
      this.awaitingStratagem ||
      this.outcome !== 'playing'
    ) {
      return;
    }

    // Track active battle playtime for Career Stats (flushed every 10s + on match end/exit)
    this.playTimeFlushAccum += rawDt;
    if (this.playTimeFlushAccum >= 10) {
      this.flushPlayTime(false);
    }

    // Cinematic micro-freeze Hit-Stop (Boss kill, Grand Combo, Lv.4 Meteor direct hit)
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - rawDt);
      return;
    }

    const dt = rawDt * (onlineLive ? 1 : this.timeScale);
    this.elapsedTotal += dt;
    if (!this.deploymentHoldActive) {
      this.waveElapsed += dt;
    }
    if (this.gameMode === 'trial') {
      this.trialElapsedSec += dt;
    }
    if (this.siegeTacticCooldown > 0) {
      this.siegeTacticCooldown = Math.max(0, this.siegeTacticCooldown - dt);
    }
    if (this.siegeDikeBuffTimer > 0) {
      this.siegeDikeBuffTimer = Math.max(0, this.siegeDikeBuffTimer - dt);
    }
    if (this.siegeGuqinSlowTimer > 0) {
      this.siegeGuqinSlowTimer = Math.max(0, this.siegeGuqinSlowTimer - dt);
    }
    if (this.siegeAssaultBuffTimer > 0) {
      this.siegeAssaultBuffTimer = Math.max(0, this.siegeAssaultBuffTimer - dt);
    }
    if (this.gameMode === 'siege') {
      const sc = getSiegeScenario(this.siegeScenarioId);
      this.siegeTimeRemaining = Math.max(0, this.siegeTimeRemaining - dt);

      // Fancheng Relief: Xu Huang cavalry charges out with 45s remaining!
      if (
        this.siegeRole === 'defender' &&
        !this.siegeReliefTriggered &&
        sc.reliefAtSecLeft &&
        this.siegeTimeRemaining <= sc.reliefAtSecLeft
      ) {
        this.siegeReliefTriggered = true;
        for (let r = 0; r < ROWS; r++) {
          this.spawnAllyUnit('cavalry', r, PLAYER_CITADEL_X + 28, 4);
        }
        this.vfx.triggerFlash('#ffd166', 0.25);
        this.vfx.showBanner(
          '🐎 徐晃大军驰援解围！',
          `五路无双铁骑冲阵破围，坚守最后 ${Math.ceil(this.siegeTimeRemaining)} 秒即获守城大捷！`,
          '#ffd166',
          2.8
        );
        this.showToast('🐎 徐晃大军驰援樊城！五路精骑全线反攻！', 3.0);
        this.logEvent('boss', '🐎 【徐晃驰援】五路无双铁骑出城解围！');
        sound.sfxHorn();
        sound.playCombo();
      }

      // Xicheng Empty Fort Strategy: steady calm defense builds Sima Yi suspicion!
      if (this.siegeRole === 'defender' && sc.hasSuspicionWin && this.ownHp >= this.ownMaxHp * 0.72) {
        this.siegeSuspicion = Math.min(100, this.siegeSuspicion + 0.55 * dt);
        if (this.siegeSuspicion >= 100) {
          this.winGame('空城退敌！司马懿疑虑丛生撤军北返，西城大捷！');
          return;
        }
      }

      // Advance historical siege scenario waves smoothly
      this.siegeNextWaveTimer -= dt;
      if (this.siegeNextWaveTimer <= 0 && this.siegeWaveIdx + 1 < sc.waves.length) {
        this.siegeWaveIdx++;
        this.pvpWaveNumber = this.siegeWaveIdx + 1;
        this.queueSiegeScenarioWave(this.siegeWaveIdx);
        this.siegeNextWaveTimer = 34;
      }

      // Siege countdown reached 0: Defender wins by holding out, Attacker loses!
      if (this.siegeTimeRemaining <= 0) {
        if (this.siegeRole === 'defender') {
          this.winGame(`坚守【${sc.name}】期满！敌军粮尽退兵，守城大捷！`);
        } else {
          this.loseGame(`时限届满未能攻破【${sc.cityBadge}】城防，守军坚守成功！`);
        }
        return;
      }
    }
    if (this.focusEnemyUid !== null) {
      this.focusTimer = Math.max(0, this.focusTimer - dt);
      const stillAlive = this.enemies.some((e) => e.uid === this.focusEnemyUid && e.hp > 0);
      if (!stillAlive || this.focusTimer <= 0) {
        this.focusEnemyUid = null;
        this.focusTimer = 0;
      }
    }

    if (this.frenzyTimer > 0) this.frenzyTimer = Math.max(0, this.frenzyTimer - dt);
    if (this.taoyuanInvulnTimer > 0) this.taoyuanInvulnTimer = Math.max(0, this.taoyuanInvulnTimer - dt);
    if (this.reviveInvulnTimer > 0) this.reviveInvulnTimer = Math.max(0, this.reviveInvulnTimer - dt);
    if (this.masterworkBuffTimer > 0) this.masterworkBuffTimer = Math.max(0, this.masterworkBuffTimer - dt);
    if (this.reactionStreakTimer > 0) {
      this.reactionStreakTimer = Math.max(0, this.reactionStreakTimer - rawDt);
      if (this.reactionStreakTimer === 0) {
        this.reactionStreak = 0;
      }
    }
    if (this.killSpreeTimer > 0) {
      this.killSpreeTimer = Math.max(0, this.killSpreeTimer - rawDt);
      if (this.killSpreeTimer === 0) {
        this.killSpreeCount = 0;
        this.killSpreeHighestTier = 0;
      }
    }

    // Passive resource trickle (including Difficulty mult, Trade Synergy +25%, Bumper Harvest +50%, PvP Send-Raid + Outpost!)
    const diffIncomeMult = getDifficultyConfig(this.difficulty).incomeMult;
    const outpostInc = this.getOutpostIncome();
    const tradeGrainMult = this.isRts2DMap() && this.factionMandates.player.tradeBonusActive ? 1.25 : 1.0;
    const harvestGrainMult = this.worldEventBuffTimers.harvestSec > 0 ? 1.5 : 1.0;
    this.trickleGrainAccum +=
      (7.0 * diffIncomeMult + this.raidIncomeGrain + outpostInc.grainPerSec) *
      tradeGrainMult *
      harvestGrainMult *
      dt;
    if (this.trickleGrainAccum >= 1) {
      const add = Math.floor(this.trickleGrainAccum);
      this.grain += add;
      this.trickleGrainAccum -= add;
    }
    this.trickleIronAccum += (2.2 * diffIncomeMult + this.raidIncomeIron + outpostInc.ironPerSec) * dt;
    if (this.trickleIronAccum >= 1) {
      const add = Math.floor(this.trickleIronAccum);
      this.iron += add;
      this.trickleIronAccum -= add;
    }

    // Cooldowns for heroes, recovery timers, reposition, commander skills & PvP raids (zero per-frame array allocations)
    for (const key in this.heroCooldowns) {
      const hk = key as HeroId;
      const v = this.heroCooldowns[hk] ?? 0;
      if (v > 0) {
        this.heroCooldowns[hk] = Math.max(0, v - dt);
      }
    }
    if (this.heroRecoveryTimers.size > 0) {
      for (const [hid, rem] of this.heroRecoveryTimers.entries()) {
        const next = rem - dt;
        if (next <= 0) {
          this.heroRecoveryTimers.delete(hid);
        } else {
          this.heroRecoveryTimers.set(hid, next);
        }
      }
    }
    for (const uidStr in this.heroMoveCooldowns) {
      const uid = Number(uidStr);
      const v = this.heroMoveCooldowns[uid] ?? 0;
      if (v > 0) {
        this.heroMoveCooldowns[uid] = Math.max(0, v - dt);
      }
    }
    if (this.commanderCooldowns.artillery > 0) {
      this.commanderCooldowns.artillery = Math.max(0, this.commanderCooldowns.artillery - dt);
    }
    if (this.commanderCooldowns.reinforce > 0) {
      this.commanderCooldowns.reinforce = Math.max(0, this.commanderCooldowns.reinforce - dt);
    }
    if (this.lastPlacedUndo) {
      this.lastPlacedUndo.remainingSec = Math.max(0, this.lastPlacedUndo.remainingSec - dt);
      if (this.lastPlacedUndo.remainingSec <= 0) {
        this.lastPlacedUndo = null;
      } else if (
        this.lastPlacedUndo.kind === 'building'
          ? !this.buildings.some((b) => b.uid === this.lastPlacedUndo!.uid && b.hp > 0)
          : !this.heroes.some((h) => h.uid === this.lastPlacedUndo!.uid && h.hp > 0)
      ) {
        this.lastPlacedUndo = null;
      }
    }
    for (const key in this.raidCooldowns) {
      const rk = key as RaidUnitId;
      const v = this.raidCooldowns[rk] ?? 0;
      if (v > 0) {
        this.raidCooldowns[rk] = Math.max(0, v - dt);
      }
    }

    if (this.enemyScoutSpottedTimer > 0) {
      this.enemyScoutSpottedTimer = Math.max(0, this.enemyScoutSpottedTimer - dt);
    }
    if (this.activeCounterReconAlertTimer > 0) {
      this.activeCounterReconAlertTimer = Math.max(0, this.activeCounterReconAlertTimer - dt);
      if (this.activeCounterReconAlertTimer <= 0) {
        this.activeCounterReconAlert = '';
      }
    }
    if (this.isRts2DMap() && this.aiMusterCountdownSec > 0) {
      this.aiMusterCountdownSec = Math.max(0, this.aiMusterCountdownSec - dt);
      if (this.aiMusterCountdownSec <= 0) {
        this.completeAiMusterAssault();
      }
    }

    // PvP ambient skirmish waves, AI Rival Commander tick & online P2P state sync
    if (isPvpMode(this.pvpMode)) {
      const rts2d = this.isRts2DMap();
      const weiHostile = !rts2d || this.isWeiHostile();
      const aiAssaultReady = !rts2d || (weiHostile && this.aiDiscoveredPlayerBase && this.aiMusterCountdownSec <= 0);
      const suppressRtsAmbient = rts2d && (!aiAssaultReady || this.elapsedTotal < 48);

      if (this.gameMode !== 'siege' && !suppressRtsAmbient) {
        this.pvpAmbientTimer -= dt;
        if (this.pvpAmbientTimer <= 0) {
          this.pvpWaveNumber++;
          if (this.gameMode === 'development' && this.developmentEra === 1) {
            // Era 1 keeps pressure light (scout bandits only!) so players can reclaim & develop cleanly
            this.pvpAmbientTimer = 18.0;
            const r1 = Math.floor(Math.random() * this.gridRows);
            const r2 = (r1 + 2) % this.gridRows;
            this.pendingSpawns.push(
              { triggerTime: this.waveElapsed + 0.6, row: r1, kind: 'infantry' },
              { triggerTime: this.waveElapsed + 2.4, row: r1, kind: 'infantry' },
              { triggerTime: this.waveElapsed + 4.0, row: r2, kind: 'archer' }
            );
            this.pendingSpawns.sort((a, b) => a.triggerTime - b.triggerTime);
          } else {
            this.pvpAmbientTimer = PVP_ARENA_CONFIG.ambientWaveIntervalSec;
            this.queuePvpAmbientWave(this.pvpWaveNumber, 0.6);
          }
        }
      }

      if (this.pvpMode === 'pvp_ai' && this.pvpAi) {
        if (rts2d) {
          this.pvpAi.setPlayerBaseDiscovered(aiAssaultReady);
        }
        const tick = this.pvpAi.update(dt, this.getLocalPeerState());
        this.rivalState = tick.state;
        for (const cmd of tick.commands) {
          if (rts2d && !weiHostile && (cmd.type === 'send_raid' || cmd.type === 'siege_shockwave')) {
            continue;
          }
          this.receiveRemoteCommand(cmd);
        }
        if (this.pvpAi.isDefeated() && this.outcome === 'playing') {
          if (this.isRts2DMap() && this.enemySovereign && this.enemySovereign.status !== 'captured') {
            this.enemyFortressHp = 0;
            this.exposeEnemySovereignOnCitadelBreach();
          } else {
            this.winGame('成功击溃敌方统帅主城！');
          }
        }
      } else if (onlineLive) {
        this.pvpSyncAccum += rawDt;
        if (this.pvpSyncAccum >= PVP_ARENA_CONFIG.stateSyncIntervalSec) {
          this.pvpSyncAccum = 0;
          this.onSyncPvpState?.(this.getLocalPeerState());
        }
      }
    }

    // Wave spawning (paused cleanly while pre-battle deployment freeze gate is active)
    if (!this.deploymentHoldActive) {
      while (this.pendingSpawns.length > 0 && this.waveElapsed >= this.pendingSpawns[0].triggerTime) {
        const sp = this.pendingSpawns.shift()!;
        this.spawnEnemy(sp.kind, sp.row, undefined, undefined, sp.aiRole);
      }
    }

    this.updateTiles(dt);
    this.updateBridges(dt);
    this.updateOutposts(dt);
    this.updateCrates(dt);
    this.updateOrbs(dt);
    this.updateArtisans(dt);
    this.updateBuildings(dt);
    this.updateHeroes(dt);
    this.updateAllies(dt);
    this.updateEnemies(dt);
    this.updateEnemyStrategy(dt);
    this.updateSpies(dt);
    this.updateGuardHounds(dt);
    this.updateRivalBase(dt);
    this.updateSovereigns(dt);
    this.updateWorldEvents(dt);
    this.updateMandatesAndDiplomacy(dt);
    this.updateFogOfWar(dt);
    this.updateProjectiles(dt);

    // Zero-GC in-place cleanup of dead entities (and prune dead allies from selectedAllyUids)
    this.compactDeadInPlace(this.enemies);
    if (this.selectedAllyUids.size > 0) {
      for (const a of this.allies) {
        if (a.hp <= 0) this.selectedAllyUids.delete(a.uid);
      }
    }
    this.compactDeadInPlace(this.allies);
    this.checkEliminationDefeat();
    const bossActive = this.enemies.some((e) => e.isBoss);
    const sovereignDanger = Boolean(
      this.isRts2DMap() &&
        ((this.playerSovereign &&
          (this.playerSovereign.underAttackTimer > 0 ||
            this.playerSovereign.status === 'vulnerable' ||
            this.playerSovereign.status === 'capturing')) ||
          (this.enemySovereign && this.enemySovereign.status === 'capturing'))
    );
    sound.setBossIntensity(bossActive);
    sound.setDangerOverdrive(bossActive || sovereignDanger);

    // Check campaign / endless wave completion (PvP continues until Citadel or Fortress falls)
    if (
      !isPvpMode(this.pvpMode) &&
      !this.deploymentHoldActive &&
      this.pendingSpawns.length === 0 &&
      this.enemies.length === 0 &&
      this.outcome === 'playing'
    ) {
      this.waveClearDelay += dt;
      if (this.waveClearDelay >= 1.2) {
        this.waveClearDelay = 0;
        if (this.campaign.isEndless) {
          if (saveStore.recordEndlessWave(this.endlessWaveNum)) {
            this.isNewRecord = true;
          }
          this.openStratagemPicker();
        } else if (this.currentWaveIdx < this.campaign.waves.length - 1) {
          this.openStratagemPicker();
        } else {
          this.enemyFortressHp = 0;
          this.winGame('全歼敌军主力，敌方大营溃降！');
        }
      }
    } else {
      this.waveClearDelay = 0;
    }
  }

  getCurrentWaveLabel(): string {
    if (this.campaign.isEndless) {
      return this.endlessWaveDef?.name ?? `无尽第 ${this.endlessWaveNum} 波`;
    }
    return this.campaign.waves[this.currentWaveIdx]?.name ?? '';
  }

  private updateOutposts(dt: number): void {
    const rts2d = this.isRts2DMap();
    const capSpeed = rts2d
      ? this.hasStratagem('outpost_mastery')
        ? 30
        : 22.5
      : this.hasStratagem('outpost_mastery')
      ? 26
      : 16;
    const radius = rts2d ? 125 : 155;
    for (const op of this.outposts) {
      let friendlyPower = 0;
      let enemyPower = 0;
      for (const h of this.heroes) {
        if (h.hp > 0 && Math.hypot(h.x - op.x, h.y - op.y) <= radius) friendlyPower += 2;
      }
      for (const a of this.allies) {
        if (a.hp > 0 && Math.hypot(a.x - op.x, a.y - op.y) <= radius) friendlyPower += 1;
      }
      for (const b of this.buildings) {
        if (b.hp > 0 && Math.hypot(b.x - op.x, b.y - op.y) <= radius) friendlyPower += 0.6;
      }
      for (const e of this.enemies) {
        if (e.hp > 0 && Math.hypot(e.x - op.x, e.y - op.y) <= radius) {
          enemyPower += e.isBoss ? 3 : 1;
        }
      }
      for (const rh of this.rivalHeroes) {
        if (rh.hp > 0 && Math.hypot(rh.x - op.x, rh.y - op.y) <= radius) enemyPower += 2;
      }
      for (const rb of this.rivalBuildings) {
        if (rb.hp > 0 && Math.hypot(rb.x - op.x, rb.y - op.y) <= radius) enemyPower += 0.6;
      }
      const net = friendlyPower - enemyPower;
      if (Math.abs(net) > 0.1) {
        const prevOwner = op.owner;
        const delta = Math.sign(net) * Math.min(2.2, Math.abs(net)) * capSpeed * dt;
        op.progress = Math.max(-100, Math.min(100, op.progress + delta));
        if (op.progress >= 100 && prevOwner !== 'player') {
          op.owner = 'player';
          this.vfx.addWave(op.x, op.y, 95, '#4ee09c', 0.42);
          this.vfx.burst(op.x, op.y, '#ffd166', 16, 110, 4);
          if (rts2d) {
            const cap = this.getGranaryCapInfo();
            this.vfx.addText(op.x, op.y - 34, `🚩 占领${op.label}！+1粮仓上限`, '#7ef2a6', 14);
            this.showToast(
              `🚩 占领领地【${op.label}】！粮仓上限提升至 ${cap.maxCap} 座（基础${cap.baseCap}+领地+${cap.territoryBonus}），并解锁周边扩建权限！`,
              3.4
            );
            this.logEvent(
              'outpost',
              `🚩 占领领地【${op.label}】！粮仓上限 +1（现 ${cap.current}/${cap.maxCap}），+4粮/+1.5铁/s！`
            );
            this.addRadarPing(op.x, op.y, '#4ee09c', `占领${op.label} · +1粮仓`, 4.5);
            sound.playTerritoryCaptured();
          } else {
            this.vfx.addText(op.x, op.y - 34, `⚑ 占领${op.label}！+4粮/+1.5铁/s`, '#7ef2a6', 14);
            this.showToast(`⚑ 已占领【${op.label}】！持续提供 +4 粮/s 与 +1.5 铁/s！`, 2.6);
            this.logEvent('outpost', `⚑ 成功占领【${op.label}】(+4粮/+1.5铁/s)！`);
            sound.playCombo();
          }
        } else if (op.progress <= -100 && prevOwner !== 'enemy') {
          op.owner = 'enemy';
          this.vfx.addWave(op.x, op.y, 90, '#ff595e', 0.4);
          this.vfx.addText(op.x, op.y - 32, `🚩 敌占${op.label}!`, '#ff6b6b', 13);
          if (rts2d) {
            const cap = this.getGranaryCapInfo();
            this.showToast(
              `⚠ 敌军夺占领地【${op.label}】！敌营粮仓上限 +1${prevOwner === 'player' ? `，我方粮仓上限回落至 ${cap.maxCap} 座` : ''}！`,
              3.0
            );
            this.logEvent('outpost', `⚠ 敌军夺占领地【${op.label}】，敌营粮仓上限 +1！`);
            this.addRadarPing(op.x, op.y, '#ff595e', `敌占${op.label}`, 4.5);
            sound.playTerritoryCaptured();
          } else {
            this.logEvent('outpost', `⚠ 敌军夺占【${op.label}】！`);
          }
        } else if (prevOwner === 'player' && op.progress <= 20) {
          op.owner = 'neutral';
          if (rts2d) {
            const cap = this.getGranaryCapInfo();
            this.showToast(`⚠ 【${op.label}】陷入争夺，粮仓上限回落至 ${cap.maxCap} 座！`, 2.6);
          } else {
            this.showToast(`⚠ 【${op.label}】陷入争夺，失去资源加成！`, 2.2);
          }
          this.logEvent('outpost', `⚠ 【${op.label}】陷入敌我争夺！`);
        } else if (prevOwner === 'enemy' && op.progress >= -20) {
          op.owner = 'neutral';
        }
      }
    }
  }

  private updateCrates(dt: number): void {
    this.crateSpawnTimer -= dt;
    if (this.crateSpawnTimer <= 0) {
      this.crateSpawnTimer = 28;
      this.spawnSupplyCrate();
    }
    const is2D = this.isRts2DMap();
    for (let i = this.crates.length - 1; i >= 0; i--) {
      const c = this.crates[i];
      if (c.collected) {
        this.crates.splice(i, 1);
        continue;
      }
      c.age += dt;
      if (c.y < c.targetY) {
        c.y = Math.min(c.targetY, c.y + 88 * dt);
      }
      // Exploration pickup: any friendly hero, soldier, or scout walking within 56px collects wild crates!
      let pickedByUnit = false;
      for (const h of this.heroes) {
        if (h.hp > 0 && Math.hypot(h.x - c.x, h.y - c.y) <= 56) {
          pickedByUnit = true;
          break;
        }
      }
      if (!pickedByUnit) {
        for (const a of this.allies) {
          if (a.hp > 0 && Math.hypot(a.x - c.x, a.y - c.y) <= 56) {
            pickedByUnit = true;
            break;
          }
        }
      }
      if (!pickedByUnit) {
        for (const sp of this.spies) {
          if (sp.faction === 'player' && sp.hp > 0 && Math.hypot(sp.x - c.x, sp.y - c.y) <= 56) {
            pickedByUnit = true;
            break;
          }
        }
      }
      if (pickedByUnit) {
        this.collectCrate(c);
        this.crates.splice(i, 1);
        continue;
      }
      // Magnet auto-collect supply crates near Lv.4 Royal Granary or visible crates when autoCollect is ON
      const visibleInFog = !is2D || this.getFogAtWorld(c.x, c.y) >= 2;
      const nearMagnetGranary = this.isWithinGranaryMagnet(c.x, c.y);
      if ((nearMagnetGranary && c.age >= 0.7) || (this.autoCollect && visibleInFog && !is2D && c.age >= 2.2)) {
        this.collectCrate(c);
        this.crates.splice(i, 1);
        continue;
      }
      if (c.age >= c.maxAge) {
        this.crates.splice(i, 1);
      }
    }
  }

  private compactDeadInPlace<T extends { hp: number }>(arr: T[]): void {
    let write = 0;
    for (let read = 0; read < arr.length; read++) {
      const item = arr[read];
      if (item.hp > 0) {
        if (write !== read) arr[write] = item;
        write++;
      }
    }
    arr.length = write;
  }

  private openStratagemPicker(): void {
    const avail = STRATAGEM_POOL.filter((s) => !this.pickedStratagems.has(s.id));
    const pool = avail.length >= 3 ? [...avail] : [...STRATAGEM_POOL];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    this.stratagemChoices = pool.slice(0, 3);
    this.stratagemRerollUsedThisWave = false;
    this.awaitingStratagem = true;
    this.onModalStateChange?.();
  }

  canRerollStratagems(): boolean {
    return (
      this.awaitingStratagem &&
      !this.stratagemRerollUsedThisWave &&
      STRATAGEM_POOL.length > this.stratagemChoices.length
    );
  }

  rerollStratagems(): boolean {
    if (!this.canRerollStratagems()) return false;
    const shownIds = new Set(this.stratagemChoices.map((s) => s.id));
    const freshUnpicked = STRATAGEM_POOL.filter(
      (s) => !this.pickedStratagems.has(s.id) && !shownIds.has(s.id)
    );
    const pool =
      freshUnpicked.length >= 3
        ? [...freshUnpicked]
        : STRATAGEM_POOL.filter((s) => !shownIds.has(s.id));
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    if (pool.length < 3) {
      for (const s of STRATAGEM_POOL) {
        if (!pool.some((x) => x.id === s.id)) pool.push(s);
        if (pool.length >= 3) break;
      }
    }
    this.stratagemChoices = pool.slice(0, 3);
    this.stratagemRerollUsedThisWave = true;
    sound.playClick();
    this.showToast('🎲 已使用本波免费重抽，换取 3 项全新奇谋！', 2.2);
    this.onModalStateChange?.();
    return true;
  }

  private updateTiles(dt: number): void {
    for (let r = 0; r < this.gridRows; r++) {
      for (let c = 0; c < this.gridCols; c++) {
        const tile = this.tiles[r]?.[c];
        if (!tile) continue;
        if (tile.burningTimer > 0) {
          tile.burningTimer = Math.max(0, tile.burningTimer - dt);
          tile.burnTickAccum += dt;
          if (tile.burnTickAccum >= 0.5) {
            tile.burnTickAccum = 0;
            const center = this.cellCenter(r, c);
            this.vfx.burst(center.x, center.y, '#ff6d29', 3, 45, 3, -30);
            for (const e of this.enemies) {
              const ec = this.worldToCell(e.x, e.y);
              if (ec && ec.row === r && ec.col === c) {
                this.damageEnemy(e, 18, true, undefined, '#ff7733');
                this.applyStatus(e, 'fire', 4);
              }
            }
          }
        }
      }
    }
  }

  private isWithinGranaryMagnet(x: number, y: number): boolean {
    for (const b of this.buildings) {
      if (b.defId === 'granary') {
        const spec = getBuildingTierSpec('granary', b.level);
        if (spec.magnetRadiusTiles && Math.hypot(b.x - x, b.y - y) <= spec.magnetRadiusTiles * CELL_W) {
          return true;
        }
      }
    }
    return false;
  }

  private collectOrb(orb: GrainOrb, manualBonus: boolean): void {
    if (orb.flying || orb.collected) return;
    orb.flying = true;
    const mult = manualBonus ? 1.2 : 1.0;
    const kind = orb.kind ?? 'grain';

    if (kind === 'masterwork') {
      this.masterworkBuffTimer = Math.max(this.masterworkBuffTimer, 10.0);
      this.iron += 18;
      this.coins += 15;
      this.vfx.addWave(orb.x, orb.y, 88, '#ffd166', 0.42);
      this.vfx.burst(orb.x, orb.y, '#ff944d', 14, 110, 3.8);
      this.vfx.addText(orb.x, orb.y - 16, '🔥 淬火神兵！全军+15%攻 (10s) +15钱', '#ffd166', 14);
      sound.playUpgrade();
      return;
    }

    if (kind === 'iron') {
      const iAmt = Math.round(orb.amount * mult);
      const cAmt = orb.coinsAmount ? Math.round(orb.coinsAmount * mult) : 0;
      this.iron += iAmt;
      if (cAmt > 0) this.coins += cAmt;
      this.vfx.burst(orb.x, orb.y, '#90d5ff', 6, 60, 2.8);
      this.vfx.addText(
        orb.x,
        orb.y - 12,
        `+${iAmt}铁${cAmt > 0 ? ` +${cAmt}钱` : ''}`,
        '#98dcff',
        manualBonus ? 13 : 12
      );
      if (cAmt > 0) sound.playCoin();
      else sound.playGrain();
      return;
    }

    const gAmt = Math.round(orb.amount * mult);
    const cAmt = orb.coinsAmount ? Math.round(orb.coinsAmount * mult) : 0;
    const iAmt = orb.ironAmount ? Math.round(orb.ironAmount * mult) : 0;
    this.grain += gAmt;
    if (cAmt > 0) this.coins += cAmt;
    if (iAmt > 0) this.iron += iAmt;
    this.vfx.burst(orb.x, orb.y, '#ffe066', 6, 60, 2.8);
    this.vfx.addText(
      orb.x,
      orb.y - 12,
      `+${gAmt}粮${cAmt > 0 ? ` +${cAmt}钱` : ''}${iAmt > 0 ? ` +${iAmt}铁` : ''}`,
      '#ffe066',
      manualBonus ? 13 : 12
    );
    if (cAmt > 0) sound.playCoin();
    else sound.playGrain();
  }

  private updateArtisans(dt: number): void {
    const rts2d = this.isRts2DMap();
    for (const a of this.artisans) {
      a.phase += dt * 7.5;
      if (a.state === 'idle') {
        a.x = a.homeX;
        a.y = a.homeY;
        continue;
      }
      if (a.state === 'walking_to') {
        const bridgeJob = this.artisanRepairBridges.get(a.uid);
        if (bridgeJob) {
          const br = this.bridges.find((x) => x.id === bridgeJob.bridgeId);
          if (!br || (br.state === 'intact' && br.hp >= br.maxHp)) {
            this.artisanRepairBridges.delete(a.uid);
            a.state = 'returning';
            continue;
          }
          const safeGoal = this.clampPointToPassableWorld(bridgeJob.bankX, bridgeJob.bankY);
          const mover = {
            x: a.x,
            y: a.y,
            row: Math.max(0, Math.min(this.gridRows - 1, Math.floor((a.y - GRID_Y) / CELL_H))),
            facing: a.facing
          };
          const arrived = this.stepUnitAlong2DPath(mover, safeGoal.x, safeGoal.y, 225, dt, 12);
          a.x = mover.x;
          a.y = mover.y;
          a.facing = mover.facing;
          if (arrived) {
            a.state = 'working';
            this.faceCombatTarget(a, br.x);
            if (br.repairingSide === 'enemy') {
              br.repairProgress = 0;
            }
            br.state = 'repairing';
            br.repairingSide = 'player';
            br.repairingArtisanUid = a.uid;
            a.hammerTimer = 0.08;
          }
          continue;
        }
        const b = this.buildings.find((x) => x.uid === a.targetBuildingUid && x.hp > 0);
        if (!b || !b.upgradeTargetLevel) {
          a.targetBuildingUid = null;
          a.state = 'returning';
          continue;
        }
        const tx = b.x - 30;
        const ty = b.y + 14;
        if (rts2d) {
          const safeGoal = this.clampPointToPassableWorld(tx, ty);
          const mover = {
            x: a.x,
            y: a.y,
            row: Math.max(0, Math.min(this.gridRows - 1, Math.floor((a.y - GRID_Y) / CELL_H))),
            facing: a.facing
          };
          const arrived = this.stepUnitAlong2DPath(mover, safeGoal.x, safeGoal.y, 225, dt, 10);
          a.x = mover.x;
          a.y = mover.y;
          a.facing = mover.facing;
          if (arrived) {
            a.state = 'working';
            this.faceCombatTarget(a, b.x);
            a.hammerTimer = 0.08;
          }
        } else {
          const dx = tx - a.x;
          const dy = ty - a.y;
          const dist = Math.hypot(dx, dy);
          if (dist <= 6) {
            a.x = tx;
            a.y = ty;
            a.state = 'working';
            this.faceCombatTarget(a, b.x);
            a.hammerTimer = 0.08;
          } else {
            const step = Math.min(dist, 225 * dt);
            const intentDx = (dx / dist) * step;
            const intentDy = (dy / dist) * step;
            a.x += intentDx;
            a.y += intentDy;
            this.faceNavigationIntent(a, intentDx, intentDy, tx, dt);
          }
        }
        continue;
      }
      if (a.state === 'working') {
        const bridgeJob = this.artisanRepairBridges.get(a.uid);
        if (bridgeJob) {
          const br = this.bridges.find((x) => x.id === bridgeJob.bridgeId);
          if (!br || (br.state === 'intact' && br.hp >= br.maxHp) || br.repairingSide !== 'player') {
            this.artisanRepairBridges.delete(a.uid);
            a.state = 'returning';
            continue;
          }
          this.faceCombatTarget(a, br.x);
          br.repairProgress = Math.min(1, br.repairProgress + dt / 6.0);
          br.hp = Math.min(br.maxHp, Math.round(br.maxHp * Math.max(0.1, br.repairProgress)));
          a.hammerTimer -= dt;
          if (a.hammerTimer <= 0) {
            a.hammerTimer = 0.48;
            sound.playHammer();
            this.vfx.burst(br.x, br.y - 6, '#ffe066', 4, 65, 2.5);
          }
          if (br.repairProgress >= 1) {
            this.completeBridgeRepair(br, 'player');
            this.artisanRepairBridges.delete(a.uid);
            a.state = 'returning';
          }
          continue;
        }
        const b = this.buildings.find((x) => x.uid === a.targetBuildingUid && x.hp > 0);
        if (!b || !b.upgradeTargetLevel) {
          a.targetBuildingUid = null;
          a.state = 'returning';
          continue;
        }
        this.faceCombatTarget(a, b.x);
        const dur = Math.max(0.8, b.upgradeDuration ?? 2.4);
        b.upgradeProgress = Math.min(1, (b.upgradeProgress ?? 0) + dt / dur);
        a.hammerTimer -= dt;
        if (a.hammerTimer <= 0) {
          a.hammerTimer = 0.48;
          sound.playHammer();
          this.vfx.burst(b.x - 10, b.y - 6, '#ffe066', 4, 65, 2.5);
        }
        if (b.upgradeProgress >= 1) {
          this.completeBuildingUpgrade(b);
          a.targetBuildingUid = null;
          a.state = 'returning';
        }
        continue;
      }
      if (a.state === 'returning') {
        if (rts2d) {
          const mover = {
            x: a.x,
            y: a.y,
            row: Math.max(0, Math.min(this.gridRows - 1, Math.floor((a.y - GRID_Y) / CELL_H))),
            facing: a.facing
          };
          const arrived = this.stepUnitAlong2DPath(mover, a.homeX, a.homeY, 195, dt, 8);
          a.x = mover.x;
          a.y = mover.y;
          a.facing = mover.facing;
          if (arrived) {
            a.x = a.homeX;
            a.y = a.homeY;
            a.state = 'idle';
            a.facing = this.getDefaultFacingAtX(a.homeX);
          }
        } else {
          const dx = a.homeX - a.x;
          const dy = a.homeY - a.y;
          const dist = Math.hypot(dx, dy);
          if (dist <= 5) {
            a.x = a.homeX;
            a.y = a.homeY;
            a.state = 'idle';
            a.facing = 1;
          } else {
            const step = Math.min(dist, 195 * dt);
            const intentDx = (dx / dist) * step;
            const intentDy = (dy / dist) * step;
            a.x += intentDx;
            a.y += intentDy;
            this.faceNavigationIntent(a, intentDx, intentDy, a.homeX, dt);
          }
        }
      }
    }
  }

  private updateOrbs(dt: number): void {
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const orb = this.orbs[i];
      if (orb.collected) {
        this.orbs.splice(i, 1);
        continue;
      }
      if (orb.flying) {
        // Smooth glide toward visible top-left resource counter in current viewport (respecting zoom)
        const hudOffX = orb.kind === 'iron' ? 168 : orb.kind === 'masterwork' ? 245 : 86;
        const tx = this.cameraX + hudOffX / Math.max(0.5, this.cameraZoom);
        const ty = this.cameraY + 14 / Math.max(0.5, this.cameraZoom);
        const dx = tx - orb.x;
        const dy = ty - orb.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 22) {
          orb.collected = true;
          this.orbs.splice(i, 1);
        } else {
          const spd = Math.max(480, dist * 5.4);
          orb.x += (dx / dist) * spd * dt;
          orb.y += (dy / dist) * spd * dt;
        }
        continue;
      }
      orb.age += dt;
      if (orb.y < orb.targetY) {
        orb.y = Math.min(orb.targetY, orb.y + 42 * dt);
      }
      const magnetized = this.autoCollect || this.isWithinGranaryMagnet(orb.x, orb.y);
      const collectAtAge = magnetized ? 0.55 : 3.2;
      if (orb.age >= collectAtAge) {
        this.collectOrb(orb, false);
      }
    }
  }

  private getBuildingSpeedMult(b: BuildingInstance): number {
    let mult = 1;
    if (this.isComboPassiveActive('weiwu')) mult *= 1.25;
    if (this.frenzyTimer > 0) mult *= 1.35;
    // Development Mode Fertile Farmland (+35% production for Granary & Foundry!)
    const bTile = this.tiles[b.row]?.[b.col];
    if (bTile?.fertile && (b.defId === 'granary' || b.defId === 'foundry')) {
      mult *= 1.35;
    }
    // Lv.3 / Lv.4 Granary production speed aura for adjacent Granaries & Foundries!
    if (b.defId === 'granary' || b.defId === 'foundry') {
      let bestAura = 0;
      for (const g of this.buildings) {
        if (g.uid !== b.uid && g.defId === 'granary') {
          const spec = getBuildingTierSpec('granary', g.level);
          if (spec.auraProdSpeedPct && spec.auraRadiusTiles) {
            if (Math.hypot(g.row - b.row, g.col - b.col) <= spec.auraRadiusTiles) {
              bestAura = Math.max(bestAura, spec.auraProdSpeedPct);
            }
          }
        }
      }
      if (bestAura > 0) mult *= 1 + bestAura;
    }
    // Cao Cao Guard aura: adjacent economy/barracks +45% speed
    for (const h of this.heroes) {
      if (h.defId === 'caocao' && h.stance === 'guard') {
        if (Math.abs(h.row - b.row) <= 1 && Math.abs(h.col - b.col) <= 1) {
          mult *= 1.45;
          break;
        }
      }
    }
    return mult;
  }

  private getAdjacentFoundryBuff(row: number, col: number): { atkMult: number; critBonus: number } {
    let bestAtk = 0;
    let bestCrit = 0;
    for (const f of this.buildings) {
      if (f.defId === 'foundry') {
        const spec = getBuildingTierSpec('foundry', f.level);
        const rad = spec.auraRadiusTiles ?? 1.5;
        if (Math.hypot(f.row - row, f.col - col) <= rad) {
          if (spec.auraAtkPct) bestAtk = Math.max(bestAtk, spec.auraAtkPct);
          if (spec.auraCritPct) bestCrit = Math.max(bestCrit, spec.auraCritPct);
        }
      }
    }
    const masterworkMult = this.masterworkBuffTimer > 0 ? 1.15 : 1;
    return { atkMult: (1 + bestAtk) * masterworkMult, critBonus: bestCrit };
  }

  private getLiubeiSpeedMult(x: number, y: number): number {
    for (const h of this.heroes) {
      if (h.defId === 'liubei' && h.stance === 'assault') {
        if (Math.hypot(h.x - x, h.y - y) <= 155) return 1.25;
      }
    }
    return 1;
  }

  private updateBuildings(dt: number): void {
    const econStratMult = this.hasStratagem('grain_harvest') ? 1.35 : 1;
    const towerStratSpd = this.hasStratagem('tower_rapid') ? 1.25 : 1;
    const towerStratDmg = this.hasStratagem('tower_rapid') ? 1.15 : 1;
    const barracksStratSpd = this.hasStratagem('double_barracks') ? 1.4 : 1;
    const techAtkMult = this.techLevel === 3 ? 1.15 : 1;

    if (this.barricadeBlastCooldowns.size > 0) {
      for (const [bUid, rem] of this.barricadeBlastCooldowns.entries()) {
        const next = rem - dt;
        if (next <= 0) this.barricadeBlastCooldowns.delete(bUid);
        else this.barricadeBlastCooldowns.set(bUid, next);
      }
    }

    for (let i = this.buildings.length - 1; i >= 0; i--) {
      const b = this.buildings[i];
      if (b.hp <= 0) {
        if (b.defId === 'barricade' && this.hasStratagem('barricade_thorns_blast')) {
          this.triggerBarricadeThornsBlast(b, true);
        }
        this.barricadeBlastCooldowns.delete(b.uid);
        this.releaseBuildingArtisan(b);
        const tile = this.tiles[b.row]?.[b.col];
        if (tile) {
          tile.occupantKind = 'none';
          tile.occupantId = null;
        }
        if (this.inspect?.kind === 'building' && this.inspect.uid === b.uid) this.inspect = null;
        this.vfx.burst(b.x, b.y, '#999', 12, 85, 4);
        sound.playExplosion();
        this.buildings.splice(i, 1);
        if (b.defId === 'barracks' && this.isBarracksRequiredForEngineers()) {
          this.refreshArtisanHomeAnchors();
          if (!this.hasPlayerBarracks()) {
            const msg = '⚠ 行军兵营全毁！工程兵升阶与斥候/密探/军犬招募已暂停，重建兵营后恢复！';
            this.showToast(msg, 3.4);
            this.logEvent('dev', msg);
          }
        }
        continue;
      }

      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
      if (b.attackAnim && b.attackAnim > 0) b.attackAnim = Math.max(0, b.attackAnim - dt);

      const spec = getBuildingTierSpec(b.defId, b.level);
      // Lv.3 & Lv.4 Barricade continuous self-regeneration
      if (b.defId === 'barricade' && spec.regenPerSec && b.hp < b.maxHp) {
        b.hp = Math.min(b.maxHp, b.hp + spec.regenPerSec * dt);
      }

      const tile = this.tiles[b.row]?.[b.col];
      const isMountain = tile?.terrain === 'mountain';
      const isHighland = tile?.terrain === 'highland';
      const highlandRange = isMountain ? 2.0 * CELL_W : isHighland ? 1.8 * CELL_W : 0;
      const highlandDmg = isMountain || isHighland ? 1.2 : 1;
      const foundryBuff = this.getAdjacentFoundryBuff(b.row, b.col);
      const foundryAtk = foundryBuff.atkMult;
      const speedMult = this.getBuildingSpeedMult(b);

      b.actionTimer -= dt * speedMult;
      if (b.actionTimer > 0) continue;

      switch (b.defId) {
        case 'granary': {
          b.actionTimer = 7.0;
          const tradeYieldMult = this.isRts2DMap() && this.factionMandates.player.tradeBonusActive ? 1.25 : 1.0;
          const harvestYieldMult = this.worldEventBuffTimers.harvestSec > 0 ? 1.5 : 1.0;
          const amt = Math.round((spec.grainYield ?? 30) * econStratMult * tradeYieldMult * harvestYieldMult);
          const coinsAmt = Math.round((spec.coinsYield ?? 0) * tradeYieldMult);
          this.orbs.push({
            uid: this.nextUid++,
            kind: 'grain',
            tier: b.level,
            x: b.x + (Math.random() - 0.5) * 26,
            y: b.y - 26,
            targetY: b.y + 8,
            amount: amt,
            coinsAmount: coinsAmt,
            ironAmount: spec.ironYield ?? 0,
            age: 0,
            collected: false
          });
          break;
        }
        case 'foundry': {
          b.actionTimer = 8.0;
          const amt = Math.round((spec.ironYield ?? 14) * econStratMult);
          this.orbs.push({
            uid: this.nextUid++,
            kind: 'iron',
            tier: b.level,
            x: b.x + (Math.random() - 0.5) * 24,
            y: b.y - 26,
            targetY: b.y + 10,
            amount: amt,
            coinsAmount: spec.coinsYield ?? 0,
            age: 0,
            collected: false
          });
          if (spec.masterworkEveryN) {
            b.foundryCycleCount = (b.foundryCycleCount ?? 0) + 1;
            if (b.foundryCycleCount % spec.masterworkEveryN === 0) {
              this.orbs.push({
                uid: this.nextUid++,
                kind: 'masterwork',
                tier: b.level,
                x: b.x + (Math.random() > 0.5 ? 24 : -24),
                y: b.y - 30,
                targetY: b.y + 6,
                amount: 18,
                coinsAmount: 15,
                age: 0,
                collected: false
              });
            }
          }
          break;
        }
        case 'barracks': {
          const baseTrainSec = b.level >= 4 ? 7.8 : 9.0;
          b.actionTimer = baseTrainSec / barracksStratSpd;
          const kind: 'footman' | 'elite' | 'cavalry' =
            b.trainPref === 'cavalry'
              ? 'cavalry'
              : b.trainPref === 'infantry'
              ? b.level >= 2
                ? 'elite'
                : 'footman'
              : spec.allyKind ?? (b.level === 1 ? 'footman' : b.level === 2 ? 'elite' : 'cavalry');
          const dirX = this.isRts2DMap()
            ? Math.sign(this.worldW * 0.5 - b.x) || 1
            : 1;
          this.spawnAllyUnit(kind, b.row, b.x + dirX * 26, spec.allyTier ?? b.level, this.isRts2DMap() ? b.y : undefined);
          break;
        }
        case 'arrow_tower': {
          const rangePx = (4.2 + (spec.rangeBonusTiles ?? 0)) * CELL_W + highlandRange;
          const dual = this.isDualBaseMode();
          const rangedOrder = dual ? (this.troopStates.ranged.order as RangedOrder) : null;
          const target = rangedOrder
            ? this.findRangedOrderEnemy(b.x, b.y, rangePx, rangedOrder)
            : this.findNearestEnemy(b.x, b.y, rangePx, this.gridRows);
          const rivalHeroTarget =
            dual && (!target || (rangedOrder === 'snipe_boss' && !target.isBoss && target.kind !== 'ram'))
              ? this.rivalHeroes.find((rh) => rh.hp > 0 && Math.hypot(rh.x - b.x, rh.y - b.y) <= rangePx)
              : undefined;
          const useRivalHero = Boolean(rivalHeroTarget && (!target || rangedOrder === 'snipe_boss'));
          const spyTarget =
            !target && !useRivalHero && dual
              ? this.spies.find(
                  (sp) =>
                    sp.faction === 'enemy' &&
                    sp.hp > 0 &&
                    !sp.stealth &&
                    (!this.isFogActive() || this.getFogAtWorld(sp.x, sp.y) >= 2) &&
                    Math.hypot(sp.x - b.x, sp.y - b.y) <= rangePx
                )
              : undefined;
          const aimX = useRivalHero ? rivalHeroTarget!.x : target ? target.x : spyTarget?.x ?? 0;
          const aimY = useRivalHero ? rivalHeroTarget!.y : target ? target.y : spyTarget?.y ?? 0;
          if (!target && !useRivalHero && !spyTarget) {
            b.actionTimer = 0.2;
            break;
          }
          const liubeiSpd = this.getLiubeiSpeedMult(b.x, b.y);
          const volleyMult = rangedOrder === 'volley' ? 1.18 : 1;
          b.actionTimer = 0.85 / (towerStratSpd * liubeiSpd * volleyMult);
          const count = (this.arrowShotCounter.get(b.uid) ?? 0) + 1;
          this.arrowShotCounter.set(b.uid, count);

          const baseDmg = [24, 22, 26, 30][b.level - 1];
          const isCrit = foundryBuff.critBonus > 0 && Math.random() < foundryBuff.critBonus;
          const snipeBonus =
            rangedOrder === 'snipe_boss' && (useRivalHero || target?.isBoss) ? 1.15 : 1;
          const hittingAir = Boolean(!useRivalHero && target && (target.isFlying || target.kind === 'enemy_sky_kite'));
          const antiAirBonus = hittingAir ? 1.25 : 1;
          const dmg = Math.round(
            baseDmg * highlandDmg * foundryAtk * towerStratDmg * techAtkMult * snipeBonus * antiAirBonus * (isCrit ? 1.45 : 1)
          );
          if (hittingAir) {
            this.playAntiAirSfxThrottled();
          }
          if (rangedOrder === 'protect_flank' && target) {
            target.statuses.water = Math.max(target.statuses.water, 0.85);
          }
          const shots = spec.shots ?? 1;
          const isLv4Lightning = b.level >= 4;
          const isLv3Fire = b.level === 3 && (count % 2 === 0 || shots >= 3);
          const windInfused = this.hasStratagem('arrow_wind_infuse') && count % 2 === 0;

          for (let s = 0; s < shots; s++) {
            const spread = shots === 1 ? 0 : (s - (shots - 1) / 2) * 0.07;
            const ang = Math.atan2(aimY - b.y, aimX - b.x) + spread;
            const fireThis = isLv3Fire && (s === Math.floor(shots / 2) || count % 2 === 0);
            const primaryStatus: StatusEffect | undefined = isLv4Lightning
              ? 'lightning'
              : fireThis
              ? 'fire'
              : windInfused
              ? 'wind'
              : undefined;
            const secondaryStatus: StatusEffect | undefined = isLv4Lightning
              ? windInfused
                ? 'wind'
                : 'armorBreak'
              : fireThis && windInfused
              ? 'wind'
              : undefined;
            this.spawnProjectile({
              uid: this.nextUid++,
              fromEnemy: false,
              kind: isLv4Lightning ? 'sniper_arrow' : fireThis ? 'fire_arrow' : 'arrow',
              row: b.row,
              x: b.x + 12,
              y: b.y - 12,
              vx: Math.cos(ang) * (isLv4Lightning ? 620 : 520),
              vy: Math.sin(ang) * (isLv4Lightning ? 620 : 520),
              dmg,
              splashRadius: 0,
              pierce: isLv4Lightning || fireThis ? 2 : 1,
              applyStatus: primaryStatus,
              extraStatus: secondaryStatus,
              siegeMult: isLv4Lightning ? 1.25 : 1,
              life: 1.5,
              color: isLv4Lightning ? '#7ce8ff' : fireThis ? '#ff7034' : windInfused ? '#6be5c2' : '#f2d388'
            });
          }
          b.attackAnim = 0.35;
          if (isLv4Lightning && count % 2 === 0) sound.playLightning();
          else sound.playArrow();
          break;
        }
        case 'trebuchet': {
          const rangePx = (6.5 + (spec.rangeBonusTiles ?? 0)) * CELL_W + highlandRange;
          const dual = this.isDualBaseMode();
          const rangedOrder = dual ? (this.troopStates.ranged.order as RangedOrder) : null;
          const target = rangedOrder
            ? this.findRangedOrderEnemy(b.x, b.y, rangePx, rangedOrder, false)
            : this.findNearestEnemy(b.x, b.y, rangePx, this.gridRows, false);
          const rivalHeroTarget =
            dual && (!target || (rangedOrder === 'snipe_boss' && !target.isBoss && target.kind !== 'ram'))
              ? this.rivalHeroes.find((rh) => rh.hp > 0 && Math.hypot(rh.x - b.x, rh.y - b.y) <= rangePx)
              : undefined;
          const useRivalHero = Boolean(rivalHeroTarget && (!target || rangedOrder === 'snipe_boss'));
          const rivalTarget =
            !target && !useRivalHero && dual
              ? this.rivalBuildings.find((rb) => rb.hp > 0 && Math.hypot(rb.x - b.x, rb.y - b.y) <= rangePx)
              : undefined;
          const canHitFort = this.isRts2DMap()
            ? this.enemyBaseDiscovered &&
              Math.hypot(this.enemyCitadelPos.x - b.x, this.enemyCitadelPos.y - b.y) <= rangePx
            : this.enemyFortressX - b.x <= rangePx;
          if (!target && !useRivalHero && !rivalTarget && !canHitFort) {
            b.actionTimer = 0.3;
            break;
          }
          const liubeiSpd = this.getLiubeiSpeedMult(b.x, b.y);
          const volleyMult = rangedOrder === 'volley' ? 1.18 : 1;
          b.actionTimer = 2.6 / (towerStratSpd * liubeiSpd * volleyMult);
          b.attackAnim = 0.55;
          const baseTx = useRivalHero
            ? rivalHeroTarget!.x
            : target
            ? target.x
            : rivalTarget
            ? rivalTarget.x
            : this.isRts2DMap()
            ? this.enemyCitadelPos.x
            : this.enemyFortressX + 20;
          const baseTy = useRivalHero
            ? rivalHeroTarget!.y
            : target
            ? target.y
            : rivalTarget
            ? rivalTarget.y
            : this.isRts2DMap()
            ? this.enemyCitadelPos.y
            : b.y;
          const baseDmg = [68, 94, 112, 145][b.level - 1];
          const snipeBonus =
            rangedOrder === 'snipe_boss' && (useRivalHero || target?.isBoss) ? 1.15 : 1;
          const dmg = Math.round(
            baseDmg * highlandDmg * foundryAtk * towerStratDmg * techAtkMult * snipeBonus
          );
          if (rangedOrder === 'protect_flank' && target) {
            target.statuses.water = Math.max(target.statuses.water, 0.85);
          }
          const shots = spec.shots ?? 1;
          const isFire = b.level >= 2;
          const isMeteor = b.level >= 4;

          for (let s = 0; s < shots; s++) {
            const offset = shots === 1 ? 0 : s === 0 ? -26 : 30;
            const tx = this.isRts2DMap()
              ? Math.max(GRID_X + 20, Math.min(this.worldW - 20, baseTx + offset))
              : Math.min(this.enemyFortressX + 20, Math.max(b.x + 120, baseTx + offset));
            const ty = Math.max(
              GRID_Y + 20,
              Math.min(this.worldHeight - 20, baseTy + (shots > 1 ? (s === 0 ? -14 : 14) : 0))
            );
            const ang = Math.atan2(ty - b.y, tx - b.x);
            this.spawnProjectile({
              uid: this.nextUid++,
              fromEnemy: false,
              kind: 'boulder',
              row: b.row,
              x: b.x + 8,
              y: b.y - 16,
              startX: b.x + 8,
              startY: b.y - 16,
              vx: Math.cos(ang) * (isMeteor ? 360 : 330),
              vy: Math.sin(ang) * (isMeteor ? 360 : 330),
              targetX: tx,
              targetY: ty,
              arcHeight: isMeteor ? 108 : 92,
              dmg,
              splashRadius: isMeteor ? 104 : isFire ? 82 : 72,
              pierce: 1,
              applyStatus: isFire ? 'fire' : undefined,
              extraStatus: isMeteor ? 'water' : undefined,
              siegeMult: isMeteor ? 2.0 : 1.6,
              boulderTier: b.level,
              life: 3.4,
              color: isMeteor ? '#ff9d3b' : isFire ? '#ff6d2e' : '#8b8276'
            });
          }
          sound.playBoulderThrow();
          break;
        }
        case 'barricade': {
          b.actionTimer = 1.0;
          break;
        }
      }
    }
  }

  private updateHeroes(dt: number): void {
    const rageRegenBase = this.hasStratagem('hero_rage') ? 6.5 : 2.5;
    const assaultStratDmg = this.hasStratagem('assault_execute') ? 1.25 : 1;
    const techAtkMult = this.techLevel === 3 ? 1.15 : 1;

    for (let i = this.heroes.length - 1; i >= 0; i--) {
      const h = this.heroes[i];
      const def = HERO_DEFS[h.defId];

      if (h.hp <= 0) {
        const tile = this.tiles[h.homeRow]?.[h.homeCol];
        if (tile && tile.occupantId === h.uid) {
          tile.occupantKind = 'none';
          tile.occupantId = null;
        }
        this.heroRecoveryTimers.set(h.defId, 16);
        this.heroCooldowns[h.defId] = 16;
        this.heroHealTextTimers.delete(h.uid);
        if (this.inspect?.kind === 'hero' && this.inspect.uid === h.uid) this.inspect = null;
        this.selectedHeroUids.delete(h.uid);
        this.vfx.burst(h.x, h.y, '#ff595e', 16, 100, 4);
        this.vfx.addText(h.x, h.y - 30, `🏥 ${def.name} 重伤休养 (16s)`, '#ff8585', 14);
        this.showToast(`🏥 【${def.name}】重伤回营休养（16秒后可重新出战）`, 2.8);
        this.logEvent('combat', `🏥 名将【${def.name}】重伤回营休养 16 秒！`);
        this.heroes.splice(i, 1);
        this.recheckHeroMaxHpBonuses();
        continue;
      }

      if (h.hitFlash > 0) h.hitFlash = Math.max(0, h.hitFlash - dt);
      if (h.invulnTimer > 0) h.invulnTimer = Math.max(0, h.invulnTimer - dt);
      if (h.skillAnimTimer > 0) h.skillAnimTimer = Math.max(0, h.skillAnimTimer - dt);
      if (h.dashTimer > 0) h.dashTimer = Math.max(0, h.dashTimer - dt);
      if (h.attackAnim && h.attackAnim > 0) h.attackAnim = Math.max(0, h.attackAnim - dt);
      if (h.healCooldown && h.healCooldown > 0) h.healCooldown = Math.max(0, h.healCooldown - dt);
      if (h.autoMedicCooldown && h.autoMedicCooldown > 0) {
        h.autoMedicCooldown = Math.max(0, h.autoMedicCooldown - dt);
      }

      // Active Military Medic Healing over 2.6s (+45% remaining MaxHP + floating green +HP)
      if (h.healingTimer && h.healingTimer > 0) {
        h.healingTimer = Math.max(0, h.healingTimer - dt);
        const healPerSec = (h.maxHp * 0.45) / 2.6;
        h.hp = Math.min(h.maxHp, h.hp + healPerSec * dt);
        const txtCd = (this.heroHealTextTimers.get(h.uid) ?? 0) - dt;
        if (txtCd <= 0) {
          this.heroHealTextTimers.set(h.uid, 0.9);
          this.vfx.addText(h.x, h.y - 30, `+${Math.round(healPerSec)} ✚`, '#64f29b', 13);
          this.vfx.burst(h.x, h.y - 8, '#64f29b', 4, 48, 2.6, -24);
        } else {
          this.heroHealTextTimers.set(h.uid, txtCd);
        }
      }

      // City Wall / Home Citadel Medical Camp passive recovery (+8% MaxHP/sec free!)
      const isInMedicalCamp = this.isRts2DMap()
        ? Math.hypot(h.x - this.playerCitadelPos.x, h.y - this.playerCitadelPos.y) <= 1.75 * CELL_W &&
          h.hp < h.maxHp * 0.995
        : h.col === 0 && h.hp < h.maxHp * 0.995;
      h.inMedicalCamp = isInMedicalCamp;
      if (isInMedicalCamp) {
        const campHealPerSec = h.maxHp * 0.08;
        h.hp = Math.min(h.maxHp, h.hp + campHealPerSec * dt);
        if (!(h.healingTimer && h.healingTimer > 0)) {
          const txtCd = (this.heroHealTextTimers.get(h.uid) ?? 0) - dt;
          if (txtCd <= 0) {
            this.heroHealTextTimers.set(h.uid, 1.15);
            this.vfx.addText(h.x, h.y - 30, `🏥 +${Math.round(campHealPerSec)}`, '#7ef2a6', 12);
          } else {
            this.heroHealTextTimers.set(h.uid, txtCd);
          }
        }
      }
      if (h.woundedWarned && h.hp >= h.maxHp * 0.65) {
        h.woundedWarned = false;
      }

      let rageMult = (h.defId === 'zhugeliang' && this.isComboPassiveActive('longdan') ? 1.25 : 1) * (1 + (h.gearRagePct ?? 0));
      // Diao Chan Assault rage aura: +35% rage regen to nearby heroes!
      for (const dc of this.heroes) {
        if (dc.defId === 'diaochan' && dc.stance === 'assault' && Math.hypot(dc.x - h.x, dc.y - h.y) <= 170) {
          rageMult *= 1.35;
          break;
        }
      }
      h.rage = Math.min(100, h.rage + rageRegenBase * rageMult * dt);
      if (h.autoSkill && h.rage >= 100) {
        this.triggerHeroSkill(h.uid);
      }

      // Current terrain under moving hero (Bridge grants full plain speed to Cavalry!)
      const hCellNow = this.worldToCell(h.x, h.y);
      const hTileNow = hCellNow ? this.tiles[hCellNow.row]?.[hCellNow.col] : undefined;
      const hTerrainNow = hTileNow?.hasBridge ? 'plain' : hTileNow?.terrain ?? 'plain';
      const isCavHero = CAVALRY_HERO_IDS.has(h.defId) && h.stance === 'assault';
      let cavMoveMult = 1;
      let cavAtkSpdMult = 1;
      let cavDmgMult = 1;
      if (isCavHero) {
        if (hTerrainNow === 'water') {
          cavMoveMult = 0.35;
          cavAtkSpdMult = 0.55;
          cavDmgMult = 0.6;
          const lastBog = this.waterBogTextTimers.get(h.uid) ?? -10;
          if (this.elapsedTotal - lastBog >= 3.2) {
            this.waterBogTextTimers.set(h.uid, this.elapsedTotal);
            this.vfx.addText(h.x, h.y - 38, '🐎 涉水受阻!', '#7ad8ff', 12);
          }
        } else if (hTerrainNow === 'plain') {
          cavMoveMult = 1.25;
          cavDmgMult = 1.2;
        } else if (hTerrainNow === 'grass_oil') {
          cavMoveMult = 0.8;
        }
      }

      // Red Hare Trample relic special: fiery hooves scorch nearby enemies in Assault stance
      if (h.stance === 'assault' && h.gearSpecials?.includes('chitu_trample')) {
        const nextTrample = (this.chituTrampleTimers.get(h.uid) ?? 0) - dt;
        if (nextTrample <= 0) {
          this.chituTrampleTimers.set(h.uid, 1.15);
          let scorched = false;
          for (const e of this.enemies) {
            if (e.hp > 0 && Math.hypot(e.x - h.x, e.y - h.y) <= 82) {
              this.damageEnemy(e, 32, false, '赤兔踏焰', '#ff7b29', h.uid, 'fire');
              this.applyStatus(e, 'fire', 4.0);
              scorched = true;
            }
          }
          if (scorched) {
            this.vfx.burst(h.x, h.y + 10, '#ff6d2e', 8, 85, 3);
          }
        } else {
          this.chituTrampleTimers.set(h.uid, nextTrample);
        }
      }

      // Movement logic: full 2D RTS movement in 10x16..18 Development Mode, classic lane advance otherwise
      const homePos = this.cellCenter(h.homeRow, h.homeCol);
      const isMeleeAdvancer =
        h.defId === 'guanyu' ||
        h.defId === 'zhangfei' ||
        h.defId === 'zhaoyun' ||
        h.defId === 'liubei' ||
        h.defId === 'lubu';
      const isRangedHero = RANGED_HERO_IDS.has(h.defId);
      const stanceTile = this.isRts2DMap() ? hTileNow : this.tiles[h.homeRow]?.[h.homeCol];
      const highlandRange =
        stanceTile?.terrain === 'mountain' && isRangedHero
          ? 2.0 * CELL_W
          : stanceTile?.terrain === 'highland' && isRangedHero
          ? 1.8 * CELL_W
          : stanceTile?.terrain === 'highland'
          ? 1.2 * CELL_W
          : 0;
      const rawRangePx = def.rangeTiles * CELL_W;
      const rangePx =
        (def.rangeTiles <= 1.8 ? Math.max(rawRangePx, CELL_H * 1.42) : rawRangePx) + highlandRange;

      if (this.isRts2DMap()) {
        const mode = h.cmdMode ?? 'auto';
        const baseSpd =
          h.defId === 'zhaoyun'
            ? 128
            : h.defId === 'lubu'
            ? 122
            : CAVALRY_HERO_IDS.has(h.defId)
            ? 112
            : isRangedHero
            ? 84
            : 88;
        let moveSpd = baseSpd * cavMoveMult;
        if (h.defId === 'zhaoyun' && this.isComboPassiveActive('longdan')) moveSpd *= 1.3;
        if (this.frenzyTimer > 0) moveSpd *= 1.3;

        const desiredEngageDist = isRangedHero ? Math.max(88, rangePx * 0.85) : 44;

        const findClosestVisibleThreat = (
          originX: number,
          originY: number,
          maxDist: number
        ): { x: number; y: number } | null => {
          let best: { x: number; y: number } | null = null;
          let bestD = maxDist;
          for (const e of this.enemies) {
            if (e.hp <= 0) continue;
            if (!isRangedHero && (e.isFlying || e.kind === 'enemy_sky_kite')) continue;
            if (this.isFogActive() && this.getFogAtWorld(e.x, e.y) < 1) continue;
            const d = Math.hypot(e.x - originX, e.y - originY);
            if (d < bestD) {
              bestD = d;
              best = e;
            }
          }
          for (const rh of this.rivalHeroes) {
            if (rh.hp <= 0) continue;
            if (this.isFogActive() && this.getFogAtCell(rh.row, rh.col) < 1) continue;
            const d = Math.hypot(rh.x - originX, rh.y - originY);
            if (d < bestD) {
              bestD = d;
              best = rh;
            }
          }
          for (const rb of this.rivalBuildings) {
            if (rb.hp <= 0) continue;
            if (this.isFogActive() && this.getFogAtCell(rb.row, rb.col) < 1) continue;
            const d = Math.hypot(rb.x - originX, rb.y - originY);
            if (d < bestD) {
              bestD = d;
              best = rb;
            }
          }
          for (const sp of this.spies) {
            if (sp.faction !== 'enemy' || sp.hp <= 0 || sp.stealth) continue;
            if (this.isFogActive() && this.getFogAtWorld(sp.x, sp.y) < 2) continue;
            const d = Math.hypot(sp.x - originX, sp.y - originY);
            if (d < bestD) {
              bestD = d;
              best = sp;
            }
          }
          if (
            this.enemySovereign &&
            this.enemySovereign.status !== 'captured' &&
            (this.enemyBaseDiscovered || this.getFogAtWorld(this.enemySovereign.x, this.enemySovereign.y) >= 2)
          ) {
            const d = Math.hypot(this.enemySovereign.x - originX, this.enemySovereign.y - originY);
            if (d < bestD) {
              bestD = d;
              best = this.enemySovereign;
            }
          }
          if (this.enemyBaseDiscovered && this.enemyFortressHp > 0) {
            const d = Math.hypot(this.enemyCitadelPos.x - originX, this.enemyCitadelPos.y - originY);
            if (d < bestD) {
              bestD = d;
              best = this.enemyCitadelPos;
            }
          }
          return best;
        };

        if (mode === 'hold') {
          if (!h.inCombat && h.hp < h.maxHp) {
            h.hp = Math.min(h.maxHp, h.hp + 6 * dt);
          }
        } else if (mode === 'move') {
          const tx = h.cmdTargetX ?? h.x;
          const ty = h.cmdTargetY ?? h.y;
          if (this.stepUnitAlong2DPath(h, tx, ty, moveSpd, dt, 10)) {
            h.cmdMode = 'hold';
            h.stance = 'guard';
            h.homeRow = h.row;
            h.homeCol = h.col;
          }
        } else if (mode === 'attack_target') {
          let tgt: { x: number; y: number } | null = null;
          const focusBridgeId = this.unitBridgeTargets.get(h.uid);
          if (focusBridgeId) {
            const br = this.bridges.find(
              (b) =>
                b.id === focusBridgeId &&
                (b.state === 'intact' ||
                  b.state === 'damaged' ||
                  (b.state === 'repairing' && b.repairingSide === 'enemy'))
            );
            if (br) {
              tgt = isRangedHero ? { x: br.x, y: br.y } : this.findBridgeBankCell(br, h.x, h.y);
            } else {
              this.unitBridgeTargets.delete(h.uid);
            }
          }
          if (!tgt && h.cmdTargetKind === 'enemy' && h.cmdTargetUid !== undefined) {
            const foundE = this.enemies.find((e) => e.uid === h.cmdTargetUid && e.hp > 0);
            tgt = foundE && (isRangedHero || (!foundE.isFlying && foundE.kind !== 'enemy_sky_kite')) ? foundE : null;
          } else if (!tgt && h.cmdTargetKind === 'rival_hero' && h.cmdTargetUid !== undefined) {
            tgt = this.rivalHeroes.find((rh) => rh.uid === h.cmdTargetUid && rh.hp > 0) ?? null;
          } else if (!tgt && h.cmdTargetKind === 'rival_building' && h.cmdTargetUid !== undefined) {
            tgt = this.rivalBuildings.find((rb) => rb.uid === h.cmdTargetUid && rb.hp > 0) ?? null;
          } else if (!tgt && h.cmdTargetKind === 'enemy_citadel') {
            if (
              this.enemySovereign &&
              this.enemySovereign.status !== 'captured' &&
              (this.enemyFortressHp <= 0 || this.enemySovereign.status !== 'guarded')
            ) {
              tgt = this.enemySovereign;
            } else if (this.enemyFortressHp > 0) {
              tgt = this.enemyCitadelPos;
            } else if (this.enemySovereign && this.enemySovereign.status !== 'captured') {
              tgt = this.enemySovereign;
            }
          }
          if (!tgt) {
            h.cmdMode = 'attack_move';
            h.cmdTargetUid = undefined;
            h.cmdTargetKind = undefined;
          } else {
            h.cmdTargetX = tgt.x;
            h.cmdTargetY = tgt.y;
            const bridgeEngageDist = focusBridgeId ? Math.max(desiredEngageDist, 54) : desiredEngageDist;
            if (Math.hypot(tgt.x - h.x, tgt.y - h.y) > bridgeEngageDist) {
              this.stepUnitAlong2DPath(h, tgt.x, tgt.y, moveSpd, dt, bridgeEngageDist);
            } else {
              this.faceCombatTarget(h, tgt.x);
            }
          }
        } else if (mode === 'defend_base') {
          const defCenter =
            this.playerSovereign && this.playerSovereign.status !== 'captured'
              ? { x: this.playerSovereign.x, y: this.playerSovereign.y }
              : this.playerCitadelPos;
          let invader: { x: number; y: number } | null = null;
          let bestInvD = 440;
          for (const e of this.enemies) {
            if (e.hp <= 0) continue;
            const dBase = Math.hypot(e.x - defCenter.x, e.y - defCenter.y);
            if (dBase < bestInvD) {
              bestInvD = dBase;
              invader = e;
            }
          }
          for (const sp of this.spies) {
            if (sp.faction !== 'enemy' || sp.hp <= 0 || sp.stealth) continue;
            if (this.isFogActive() && this.getFogAtWorld(sp.x, sp.y) < 2) continue;
            const dBase = Math.hypot(sp.x - defCenter.x, sp.y - defCenter.y);
            if (dBase < bestInvD) {
              bestInvD = dBase;
              invader = sp;
            }
          }
          if (invader) {
            if (Math.hypot(invader.x - h.x, invader.y - h.y) > desiredEngageDist) {
              this.stepUnitAlong2DPath(h, invader.x, invader.y, moveSpd, dt, desiredEngageDist);
            } else {
              this.faceCombatTarget(h, invader.x);
            }
          } else {
            const gx = h.cmdTargetX ?? defCenter.x;
            const gy = h.cmdTargetY ?? defCenter.y;
            if (this.stepUnitAlong2DPath(h, gx, gy, moveSpd, dt, 14)) {
              h.homeRow = h.row;
              h.homeCol = h.col;
              if (!h.inCombat && (h.attackAnim ?? 0) <= 0) {
                h.facing = this.getPlayerDefaultFacingAtX(h.x);
              }
              if (!h.inCombat && h.hp < h.maxHp) {
                h.hp = Math.min(h.maxHp, h.hp + 6 * dt);
              }
            }
          }
        } else if (mode === 'attack_move') {
          const engageRadius = isRangedHero ? rangePx * 0.95 : 195;
          const nearby = findClosestVisibleThreat(h.x, h.y, engageRadius);
          if (nearby) {
            if (!isRangedHero && Math.hypot(nearby.x - h.x, nearby.y - h.y) > 42) {
              this.stepUnitAlong2DPath(h, nearby.x, nearby.y, moveSpd, dt, 42);
            } else {
              this.faceCombatTarget(h, nearby.x);
            }
          } else {
            const tx = h.cmdTargetX ?? h.x;
            const ty = h.cmdTargetY ?? h.y;
            if (this.stepUnitAlong2DPath(h, tx, ty, moveSpd, dt, 14)) {
              h.cmdMode = 'hold';
              h.homeRow = h.row;
              h.homeCol = h.col;
            }
          }
        } else {
          // 'auto' mode in 2D RTS
          if (h.stance === 'guard' || (h.defId === 'zhaoyun' && h.hp < h.maxHp * 0.28)) {
            const dist = Math.hypot(homePos.x - h.x, homePos.y - h.y);
            if (dist > 6) {
              this.stepUnitAlong2DPath(h, homePos.x, homePos.y, Math.max(moveSpd, 130), dt, 6);
            } else if (!h.inCombat && (h.attackAnim ?? 0) <= 0) {
              h.facing = this.getPlayerDefaultFacingAtX(h.x);
            }
            if (h.stance === 'guard' && h.hp < h.maxHp) {
              h.hp = Math.min(h.maxHp, h.hp + 6 * dt);
            }
          } else if (isMeleeAdvancer) {
            const localThreat = findClosestVisibleThreat(h.x, h.y, 320);
            let goal = localThreat;
            if (!goal) {
              if (this.enemyBaseDiscovered) {
                goal =
                  this.enemySovereign &&
                  this.enemySovereign.status !== 'captured' &&
                  (this.enemyFortressHp <= 0 || this.enemySovereign.status !== 'guarded')
                    ? this.enemySovereign
                    : this.enemyCitadelPos;
              } else {
                let bestOp: { x: number; y: number } | null = null;
                let bestOpD = Infinity;
                for (const op of this.outposts) {
                  if (op.owner === 'player') continue;
                  const d = Math.hypot(op.x - h.x, op.y - h.y);
                  if (d < bestOpD) {
                    bestOpD = d;
                    bestOp = op;
                  }
                }
                if (bestOp) {
                  goal = bestOp;
                } else {
                  const exp = this.findUnexploredExploreCell();
                  goal = this.cellCenter(exp.row, exp.col);
                }
              }
            }
            if (goal) {
              if (Math.hypot(goal.x - h.x, goal.y - h.y) > 42) {
                this.stepUnitAlong2DPath(h, goal.x, goal.y, moveSpd, dt, 42);
              } else if (localThreat || this.enemyBaseDiscovered) {
                this.faceCombatTarget(h, goal.x);
              }
            }
          }
        }
      } else if (h.cmdMode && h.cmdMode !== 'auto') {
        // v3.5.0 All-Mode Unified Mouse & Keyboard RTS Command Execution in Classic 5-row modes!
        const cBaseSpd =
          h.defId === 'zhaoyun'
            ? 145
            : h.defId === 'lubu'
            ? 136
            : CAVALRY_HERO_IDS.has(h.defId)
            ? 120
            : isRangedHero
            ? 92
            : 96;
        let cSpd = cBaseSpd * cavMoveMult;
        if (h.defId === 'zhaoyun' && this.isComboPassiveActive('longdan')) cSpd *= 1.3;
        if (this.frenzyTimer > 0) cSpd *= 1.3;
        const cEngageDist = isRangedHero ? Math.max(96, rangePx * 0.85) : 44;

        if (h.cmdMode === 'hold') {
          const hx = h.cmdTargetX ?? h.x;
          const hy = h.cmdTargetY ?? h.y;
          if (Math.hypot(hx - h.x, hy - h.y) > 10) {
            this.steerUnitTowardPoint(h, hx, hy, cSpd, dt, 10);
          } else {
            if (!h.inCombat && (h.attackAnim ?? 0) <= 0) h.facing = 1;
            if (!h.inCombat && h.hp < h.maxHp) {
              h.hp = Math.min(h.maxHp, h.hp + 6 * dt);
            }
          }
        } else if (h.cmdMode === 'move') {
          const tx = h.cmdTargetX ?? h.x;
          const ty = h.cmdTargetY ?? h.y;
          if (this.steerUnitTowardPoint(h, tx, ty, cSpd, dt, 10)) {
            h.cmdMode = 'hold';
            h.cmdTargetX = h.x;
            h.cmdTargetY = h.y;
            h.stance = 'guard';
          }
        } else if (h.cmdMode === 'attack_target') {
          let tgt: { x: number; y: number } | null = null;
          if (h.cmdTargetKind === 'enemy' && h.cmdTargetUid !== undefined) {
            tgt = this.enemies.find((e) => e.uid === h.cmdTargetUid && e.hp > 0) ?? null;
          } else if (h.cmdTargetKind === 'rival_hero' && h.cmdTargetUid !== undefined) {
            tgt = this.rivalHeroes.find((rh) => rh.uid === h.cmdTargetUid && rh.hp > 0) ?? null;
          } else if (h.cmdTargetKind === 'rival_building' && h.cmdTargetUid !== undefined) {
            tgt = this.rivalBuildings.find((rb) => rb.uid === h.cmdTargetUid && rb.hp > 0) ?? null;
          } else if (h.cmdTargetKind === 'enemy_citadel' && this.enemyFortressHp > 0) {
            tgt = { x: this.enemyFortressX - 24, y: h.y };
          }
          if (!tgt) {
            h.cmdMode = 'attack_move';
            h.cmdTargetUid = undefined;
            h.cmdTargetKind = undefined;
          } else {
            h.cmdTargetX = tgt.x;
            h.cmdTargetY = tgt.y;
            if (Math.hypot(tgt.x - h.x, tgt.y - h.y) > cEngageDist) {
              this.steerUnitTowardPoint(h, tgt.x, tgt.y, cSpd, dt, cEngageDist);
            } else {
              this.faceCombatTarget(h, tgt.x);
            }
          }
        } else if (h.cmdMode === 'defend_base') {
          const defX = GRID_X + 2.2 * CELL_W;
          const defY = STAGE_H / 2;
          let invader: EnemyInstance | null = null;
          let bestInvD = 420;
          for (const e of this.enemies) {
            if (e.hp <= 0) continue;
            const dBase = Math.hypot(e.x - defX, e.y - defY);
            if (dBase < bestInvD) {
              bestInvD = dBase;
              invader = e;
            }
          }
          if (invader) {
            if (Math.hypot(invader.x - h.x, invader.y - h.y) > cEngageDist) {
              this.steerUnitTowardPoint(h, invader.x, invader.y, cSpd, dt, cEngageDist);
            } else {
              this.faceCombatTarget(h, invader.x);
            }
          } else {
            const gx = h.cmdTargetX ?? defX;
            const gy = h.cmdTargetY ?? defY;
            if (this.steerUnitTowardPoint(h, gx, gy, cSpd, dt, 14)) {
              h.facing = 1;
              if (!h.inCombat && h.hp < h.maxHp) {
                h.hp = Math.min(h.maxHp, h.hp + 6 * dt);
              }
            }
          }
        } else if (h.cmdMode === 'attack_move') {
          const engageRadius = isRangedHero ? rangePx * 0.95 : 195;
          const nearby = this.findNearestEnemy(h.x, h.y, engageRadius, this.gridRows, isRangedHero);
          if (nearby) {
            if (!isRangedHero && Math.hypot(nearby.x - h.x, nearby.y - h.y) > 42) {
              this.steerUnitTowardPoint(h, nearby.x, nearby.y, cSpd, dt, 42);
            } else {
              this.faceCombatTarget(h, nearby.x);
            }
          } else {
            const tx = h.cmdTargetX ?? h.x;
            const ty = h.cmdTargetY ?? h.y;
            if (this.steerUnitTowardPoint(h, tx, ty, cSpd, dt, 14)) {
              h.cmdMode = 'hold';
              h.cmdTargetX = h.x;
              h.cmdTargetY = h.y;
            }
          }
        }
      } else if (h.stance === 'guard' || (h.defId === 'zhaoyun' && h.hp < h.maxHp * 0.28)) {
        // Return smoothly to home tile while steering around carved cliffs & water bays
        const dist = Math.hypot(homePos.x - h.x, homePos.y - h.y);
        if (dist > 4) {
          const spd = h.defId === 'zhaoyun' || h.defId === 'lubu' ? 210 : 120;
          this.steerUnitTowardPoint(h, homePos.x, homePos.y, spd, dt, 4);
        } else {
          h.facing = 1;
        }
        // Guard passive regeneration slight tick
        if (h.stance === 'guard' && h.hp < h.maxHp) {
          h.hp = Math.min(h.maxHp, h.hp + 6 * dt);
        }
      } else if (isMeleeAdvancer) {
        let chaseEnemy = this.findNearestEnemyInLane(h.row, h.x - 20, false);
        if (!chaseEnemy) {
          // Cross-lane assist: if own lane is clear, move diagonally toward nearby adjacent-lane enemy!
          let bestAssist: EnemyInstance | null = null;
          let bestDist = 2.4 * CELL_W;
          for (const e of this.enemies) {
            if (e.hp > 0 && !e.isFlying && e.kind !== 'enemy_sky_kite' && Math.abs(e.row - h.row) <= 1 && e.x >= h.x - 90) {
              const d = Math.hypot(e.x - h.x, e.y - h.y);
              if (d < bestDist) {
                bestDist = d;
                bestAssist = e;
              }
            }
          }
          chaseEnemy = bestAssist;
        }
        const rivalAdvanceTarget =
          !chaseEnemy && this.isDualBaseMode()
            ? this.rivalHeroes.find((rh) => rh.hp > 0 && Math.abs(rh.row - h.row) <= 1) ??
              this.rivalBuildings.find((rb) => rb.hp > 0 && rb.row === h.row)
            : undefined;
        const targetX = chaseEnemy
          ? Math.max(homePos.x - 24, chaseEnemy.x - 42)
          : rivalAdvanceTarget
          ? Math.max(homePos.x - 24, rivalAdvanceTarget.x - 44)
          : this.enemyFortressX - 24;
        const targetY = chaseEnemy ? chaseEnemy.y : rivalAdvanceTarget ? rivalAdvanceTarget.y : homePos.y;
        const dx = targetX - h.x;
        const dy = targetY - h.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 6) {
          let moveSpd = (h.defId === 'zhaoyun' ? 115 : h.defId === 'lubu' ? 110 : 68) * cavMoveMult;
          if (h.defId === 'zhaoyun' && this.isComboPassiveActive('longdan')) moveSpd *= 1.3;
          if (this.frenzyTimer > 0) moveSpd *= 1.3;
          if (!chaseEnemy && !rivalAdvanceTarget && dx > 36) {
            this.steerAroundImpassable(h, moveSpd * dt, 1, Math.max(96, moveSpd * 1.1), dt, h.homeRow);
            h.x = Math.min(this.enemyFortressX - 20, h.x);
          } else {
            this.steerUnitTowardPoint(h, targetX, targetY, moveSpd, dt, 6);
          }
        }
        // Keep facing the active chase target even when spacing slightly back to melee standoff (chaseEnemy.x - 42)
        if (chaseEnemy) {
          this.faceCombatTarget(h, chaseEnemy.x);
        } else if (rivalAdvanceTarget) {
          this.faceCombatTarget(h, rivalAdvanceTarget.x);
        }
      }

      // Update current cell row/col tracking visually (keep homeRow/homeCol reserved in classic modes)
      const curCell = this.worldToCell(h.x, h.y);
      if (curCell) {
        h.row = curCell.row;
        h.col = curCell.col;
      }

      // Liu Bei Guard healing aura (plus Rende Robe relic extra heal pulse for any wearer!)
      if ((h.defId === 'liubei' && h.stance === 'guard') || h.gearSpecials?.includes('rende_heal')) {
        h.healTimer -= dt;
        if (h.healTimer <= 0) {
          h.healTimer = h.defId === 'liubei' && h.stance === 'guard' ? 1.5 : 2.6;
          const amt =
            (h.defId === 'liubei' && h.stance === 'guard' ? 38 : 0) +
            (h.gearSpecials?.includes('rende_heal') ? 32 : 0);
          if (amt > 0) this.healArea(h.x, h.y, 155, amt);
        }
      }

      // Pure Move order disengages cleanly without stopping to attack until reaching destination (all modes!)
      if (h.cmdMode === 'move') {
        h.inCombat = false;
        h.currentTargetUid = null;
        continue;
      }

      // Combat attacks
      const foundryBuff = this.isRts2DMap()
        ? this.getAdjacentFoundryBuff(h.row, h.col)
        : this.getAdjacentFoundryBuff(h.homeRow, h.homeCol);
      const foundryAtk = foundryBuff.atkMult;
      const foundryCritMult =
        foundryBuff.critBonus > 0 && Math.random() < foundryBuff.critBonus ? 1.4 : 1;
      const liubeiSpd = this.getLiubeiSpeedMult(h.x, h.y);
      let atkSpeedMult =
        liubeiSpd *
        (this.frenzyTimer > 0 ? 1.4 : 1) *
        (1 + (h.gearSpeedPct ?? 0)) *
        cavAtkSpdMult;
      if (h.defId === 'zhouyu' && h.stance === 'assault') atkSpeedMult *= 1.35;
      if (h.defId === 'sunshangxiang' && h.stance === 'assault') atkSpeedMult *= 1.35;
      if (
        this.isComboPassiveActive('jiangdong') &&
        (def.element === 'fire' || def.element === 'lightning')
      ) {
        atkSpeedMult *= 1.25;
      }
      const dualRangedOrder =
        (this.isDualBaseMode() || this.troopStates.ranged.rallyActive) && RANGED_HERO_IDS.has(h.defId)
          ? (this.troopStates.ranged.order as RangedOrder)
          : null;
      if (dualRangedOrder === 'volley') {
        atkSpeedMult *= 1.18;
      }

      if (h.attackTimer > 0) {
        const siegeHeroBoost = this.siegeAssaultBuffTimer > 0 ? 1.35 : 1;
        h.attackTimer = Math.max(0, h.attackTimer - dt * atkSpeedMult * siegeHeroBoost);
      }

      // Full 2D circular target acquisition (respect explicit RTS attack_target first in ALL modes!)
      let forcedEnemy: EnemyInstance | null = null;
      let forcedRivalHero: RivalHeroInstance | undefined = undefined;
      let forcedRivalBld: RivalBuildingInstance | undefined = undefined;
      let forcedBridge: BridgeInstance | undefined = undefined;
      const focusBridgeIdCombat = this.unitBridgeTargets.get(h.uid);
      if (focusBridgeIdCombat) {
        const br = this.bridges.find(
          (b) =>
            b.id === focusBridgeIdCombat &&
            (b.state === 'intact' ||
              b.state === 'damaged' ||
              (b.state === 'repairing' && b.repairingSide === 'enemy'))
        );
        if (br && Math.hypot(br.x - h.x, br.y - h.y) <= Math.max(rangePx, 108)) {
          forcedBridge = br;
        } else if (!br) {
          this.unitBridgeTargets.delete(h.uid);
        }
      }
      if (!forcedBridge && h.cmdMode === 'attack_target' && h.cmdTargetUid !== undefined) {
        if (h.cmdTargetKind === 'enemy') {
          const fe = this.enemies.find((e) => e.uid === h.cmdTargetUid && e.hp > 0);
          if (
            fe &&
            (isRangedHero || (!fe.isFlying && fe.kind !== 'enemy_sky_kite')) &&
            Math.hypot(fe.x - h.x, fe.y - h.y) <= rangePx
          ) {
            forcedEnemy = fe;
          }
        } else if (h.cmdTargetKind === 'rival_hero') {
          const frh = this.rivalHeroes.find((rh) => rh.uid === h.cmdTargetUid && rh.hp > 0);
          if (frh && Math.hypot(frh.x - h.x, frh.y - h.y) <= rangePx) forcedRivalHero = frh;
        } else if (h.cmdTargetKind === 'rival_building') {
          const frb = this.rivalBuildings.find((rb) => rb.uid === h.cmdTargetUid && rb.hp > 0);
          if (frb && Math.hypot(frb.x - h.x, frb.y - h.y) <= rangePx) forcedRivalBld = frb;
        }
      }

      const canHitEnemySovereign = Boolean(
        this.isRts2DMap() &&
          this.enemySovereign &&
          this.enemySovereign.status !== 'captured' &&
          (this.enemyBaseDiscovered ||
            this.getFogAtWorld(this.enemySovereign.x, this.enemySovereign.y) >= 2) &&
          Math.hypot(this.enemySovereign.x - h.x, this.enemySovereign.y - h.y) <= Math.max(rangePx, 86)
      );
      const canHitFort = this.isRts2DMap()
        ? this.enemyFortressHp > 0 &&
          (this.enemyBaseDiscovered ||
            this.getFogAtCell(this.enemyCitadelPos.row, this.enemyCitadelPos.col) >= 1) &&
          Math.hypot(this.enemyCitadelPos.x - h.x, this.enemyCitadelPos.y - h.y) <= Math.max(rangePx, 80)
        : (h.stance === 'assault' || def.rangeTiles >= 4.5) &&
          this.enemyFortressX - h.x <= Math.max(rangePx, 54);
      const focusEnemyCitadel =
        h.cmdMode === 'attack_target' && h.cmdTargetKind === 'enemy_citadel' && (canHitFort || canHitEnemySovereign);

      const rawTarget = focusEnemyCitadel || forcedBridge
        ? null
        : forcedEnemy ??
          (dualRangedOrder
            ? this.findRangedOrderEnemy(h.x, h.y, rangePx, dualRangedOrder, isRangedHero)
            : h.defId === 'huangzhong' && h.stance === 'guard'
            ? this.findPrioritySniperTarget(h.x, h.y, rangePx, true)
            : this.findNearestEnemy(h.x, h.y, rangePx, this.gridRows, isRangedHero));
      const rivalHeroInRange = focusEnemyCitadel || forcedBridge
        ? undefined
        : forcedRivalHero ??
          (this.isDualBaseMode() &&
          !forcedEnemy &&
          (!rawTarget || (dualRangedOrder === 'snipe_boss' && !rawTarget.isBoss && rawTarget.kind !== 'ram'))
            ? this.rivalHeroes.find((rh) => rh.hp > 0 && Math.hypot(rh.x - h.x, rh.y - h.y) <= rangePx)
            : undefined);
      const target =
        focusEnemyCitadel || forcedBridge || forcedRivalHero || forcedRivalBld
          ? null
          : dualRangedOrder === 'snipe_boss' &&
            rivalHeroInRange &&
            (!rawTarget || (!rawTarget.isBoss && rawTarget.kind !== 'ram'))
          ? null
          : rawTarget;
      const rivalBuildInRange = focusEnemyCitadel || forcedBridge
        ? undefined
        : forcedRivalBld ??
          (!target && !rivalHeroInRange && this.isDualBaseMode()
            ? this.rivalBuildings.find((rb) => rb.hp > 0 && Math.hypot(rb.x - h.x, rb.y - h.y) <= rangePx)
            : undefined);
      const enemySpyInRange =
        !focusEnemyCitadel && !forcedBridge && !target && !rivalHeroInRange && !rivalBuildInRange && this.isDualBaseMode()
          ? this.spies.find(
              (sp) =>
                sp.faction === 'enemy' &&
                sp.hp > 0 &&
                !sp.stealth &&
                (!this.isFogActive() || this.getFogAtWorld(sp.x, sp.y) >= 2) &&
                Math.hypot(sp.x - h.x, sp.y - h.y) <= rangePx
            )
          : undefined;
      const hitEnemySovNow =
        canHitEnemySovereign &&
        !forcedBridge &&
        !target &&
        !rivalHeroInRange &&
        !rivalBuildInRange &&
        !enemySpyInRange &&
        (focusEnemyCitadel || !canHitFort || this.enemyFortressHp <= 0 || this.enemySovereign?.status !== 'guarded');

      if (!forcedBridge && !target && !rivalHeroInRange && !rivalBuildInRange && !enemySpyInRange && !hitEnemySovNow && !canHitFort) {
        // Strict idle poise when no enemy in range: hold attackTimer at 0 (no 0.18s reset jitter!)
        h.inCombat = false;
        h.currentTargetUid = null;
        h.attackTimer = 0;
        // Only snap East once settled at classic home post in auto mode & not mid-attackAnim!
        if (
          !this.isRts2DMap() &&
          (!h.cmdMode || h.cmdMode === 'auto') &&
          (h.attackAnim ?? 0) <= 0 &&
          Math.hypot(homePos.x - h.x, homePos.y - h.y) <= 8
        ) {
          h.facing = 1;
        }
        continue;
      }

      h.inCombat = true;
      h.currentTargetUid = target ? target.uid : null;
      if (forcedBridge) {
        this.faceCombatTarget(h, forcedBridge.x);
      } else if (target) {
        this.faceCombatTarget(h, target.x);
      } else if (rivalHeroInRange) {
        this.faceCombatTarget(h, rivalHeroInRange.x);
      } else if (rivalBuildInRange) {
        this.faceCombatTarget(h, rivalBuildInRange.x);
      } else if (enemySpyInRange) {
        this.faceCombatTarget(h, enemySpyInRange.x);
      } else if (hitEnemySovNow && this.enemySovereign) {
        this.faceCombatTarget(h, this.enemySovereign.x);
      } else if (this.isRts2DMap()) {
        this.faceCombatTarget(h, this.enemyCitadelPos.x);
      } else {
        h.facing = 1;
      }
      if (h.attackTimer > 0) continue;

      if (forcedBridge) {
        h.attackTimer = def.attackInterval;
        h.attackAnim = 0.4;
        h.rage = Math.min(100, h.rage + 10 * (1 + (h.gearRagePct ?? 0)));
        const hitDmg = Math.round(
          h.atk * foundryAtk * foundryCritMult * 1.25 * (h.stance === 'assault' ? 1.2 : 1)
        );
        this.damageBridge(forcedBridge.id, hitDmg, 'player');
        const sAng = Math.atan2(forcedBridge.y - h.y, forcedBridge.x - h.x);
        this.vfx.addSlash(forcedBridge.x, forcedBridge.y, 48, sAng, def.accentColor, 0.24);
        continue;
      }

      if (target && isRangedHero && (target.isFlying || target.kind === 'enemy_sky_kite')) {
        this.playAntiAirSfxThrottled();
      }

      if (!target && (rivalHeroInRange || rivalBuildInRange || enemySpyInRange || hitEnemySovNow)) {
        h.attackTimer = def.attackInterval;
        h.attackAnim = 0.4;
        h.rage = Math.min(100, h.rage + 10 * (1 + (h.gearRagePct ?? 0)));
        const snipeRivalBonus = dualRangedOrder === 'snipe_boss' && rivalHeroInRange ? 1.15 : 1;
        const hitDmg = Math.round(
          h.atk * foundryAtk * foundryCritMult * snipeRivalBonus * (h.stance === 'assault' ? 1.2 : 1)
        );
        if (rivalHeroInRange) {
          this.damageRivalHero(rivalHeroInRange, hitDmg, h.uid);
          const sAng = Math.atan2(rivalHeroInRange.y - h.y, rivalHeroInRange.x - h.x);
          this.vfx.addSlash(rivalHeroInRange.x, rivalHeroInRange.y, 46, sAng, def.accentColor, 0.24);
        } else if (rivalBuildInRange) {
          this.damageRivalBuilding(rivalBuildInRange, Math.round(hitDmg * 1.15), h.uid);
          const sAng = Math.atan2(rivalBuildInRange.y - h.y, rivalBuildInRange.x - h.x);
          this.vfx.addSlash(rivalBuildInRange.x, rivalBuildInRange.y, 46, sAng, def.accentColor, 0.24);
        } else if (enemySpyInRange) {
          this.damageEnemySpy(enemySpyInRange, hitDmg);
          const sAng = Math.atan2(enemySpyInRange.y - h.y, enemySpyInRange.x - h.x);
          this.vfx.addSlash(enemySpyInRange.x, enemySpyInRange.y, 42, sAng, def.accentColor, 0.22);
        } else if (hitEnemySovNow && this.enemySovereign) {
          this.damageSovereign(this.enemySovereign, hitDmg, h.x, h.uid);
          const sAng = Math.atan2(this.enemySovereign.y - h.y, this.enemySovereign.x - h.x);
          this.vfx.addSlash(this.enemySovereign.x, this.enemySovereign.y, 48, sAng, def.accentColor, 0.24);
        }
        continue;
      }

      h.attackTimer = def.attackInterval;
      h.attackAnim = 0.4;
      h.rage = Math.min(100, h.rage + 12 * (1 + (h.gearRagePct ?? 0)));
      let comboAtkMult = 1;
      if (h.defId === 'lubu' && this.isComboPassiveActive('yingxiong')) {
        comboAtkMult *= 1.3;
      }
      if (
        (h.defId === 'guanyu' || h.defId === 'zhangfei' || h.defId === 'zhaoyun' || h.defId === 'huangzhong') &&
        this.isComboPassiveActive('wuhu')
      ) {
        comboAtkMult *= this.isComboFullActive('wuhu') ? 1.2 : 1.15;
      }

      // Co-op Focus Fire Bonus (⚔ 合力输出): 2 heroes x1.15, 3+ heroes x1.25!
      let coopMult = 1;
      if (target) {
        let coopCount = 0;
        for (const other of this.heroes) {
          if (other.hp > 0 && other.inCombat && other.currentTargetUid === target.uid) {
            coopCount++;
          }
        }
        if (coopCount >= 3) {
          coopMult = 1.25;
        } else if (coopCount === 2) {
          coopMult = 1.15;
        }
        if (coopCount >= 2) {
          const lastCoop = this.coopTextTimers.get(target.uid) ?? -10;
          if (this.elapsedTotal - lastCoop >= 1.8) {
            this.coopTextTimers.set(target.uid, this.elapsedTotal);
            this.vfx.addText(
              target.x,
              target.y - 38,
              coopCount >= 3 ? `⚔ ${coopCount}将合围!` : '⚔ 合力!',
              '#ffe08a',
              13
            );
          }
        }
      }

      const snipeBossHeroMult =
        dualRangedOrder === 'snipe_boss' && target?.isBoss ? 1.15 : 1;
      if (dualRangedOrder === 'protect_flank' && target) {
        target.statuses.water = Math.max(target.statuses.water, 0.85);
      }

      const baseDmg =
        h.atk *
        foundryAtk *
        foundryCritMult *
        techAtkMult *
        comboAtkMult *
        coopMult *
        cavDmgMult *
        snipeBossHeroMult *
        (h.stance === 'assault' ? assaultStratDmg : 1);

      this.executeHeroAttack(h, target, baseDmg, canHitFort);
    }
  }

  private executeHeroAttack(
    h: HeroInstance,
    target: EnemyInstance | null,
    baseDmg: number,
    canHitFort: boolean
  ): void {
    const prevSource = this.activeHeroSourceUid;
    const prevProjLen = this.projectiles.length;
    this.activeHeroSourceUid = h.uid;
    try {
      this.executeHeroAttackInner(h, target, baseDmg, canHitFort);
    } finally {
      for (let i = prevProjLen; i < this.projectiles.length; i++) {
        if (!this.projectiles[i].fromEnemy && this.projectiles[i].sourceHeroUid === undefined) {
          this.projectiles[i].sourceHeroUid = h.uid;
        }
      }
      this.activeHeroSourceUid = prevSource;
    }
  }

  private executeHeroAttackInner(
    h: HeroInstance,
    target: EnemyInstance | null,
    baseDmg: number,
    canHitFort: boolean
  ): void {
    const isAssault = h.stance === 'assault';
    const tx = target ? target.x : this.isRts2DMap() ? this.enemyCitadelPos.x : this.enemyFortressX + 18;
    const ty = target ? target.y : this.isRts2DMap() ? this.enemyCitadelPos.y : h.y;
    this.faceCombatTarget(h, tx);

    const dealMelee = (enemy: EnemyInstance, dmg: number, status?: StatusEffect) => {
      let mult = 1;
      let critLabel: string | undefined;
      if (isAssault && enemy.statuses.armorBreak > 0) {
        mult *= this.hasStratagem('assault_execute') ? 1.75 : 1.45;
        critLabel = '斩将破阵!';
      }
      if (h.defId === 'zhaoyun' && this.isComboPassiveActive('longdan') && Math.random() < 0.25) {
        mult *= 1.5;
        critLabel = '龙胆暴击!';
      }
      if (
        (h.defId === 'guanyu' || h.defId === 'zhangfei' || h.defId === 'zhaoyun') &&
        this.isComboFullActive('wuhu') &&
        Math.random() < 0.22
      ) {
        mult *= 1.5;
        critLabel = '五虎暴击!';
      }
      if (h.gearCritBonus && h.gearCritBonus > 0 && Math.random() < h.gearCritBonus) {
        mult *= 1.5;
        critLabel = critLabel ?? '神兵暴击!';
      }
      const elemTag =
        status === 'fire' || status === 'water' || status === 'lightning' || status === 'wind'
          ? status
          : 'physical';
      const finalAmt = dmg * mult;
      this.damageEnemy(enemy, finalAmt, false, critLabel, critLabel ? '#ff595e' : '#fff', h.uid, elemTag, true);
      if (status) this.applyStatus(enemy, status, 5.5);
      // Taiping Scroll special: 24% bonus wind/lightning strike!
      if (h.gearSpecials?.includes('taiping_proc') && enemy.hp > 0 && Math.random() < 0.24) {
        const procElem: 'wind' | 'lightning' = Math.random() < 0.5 ? 'lightning' : 'wind';
        this.vfx.addLightning(enemy.x, enemy.y - 95, enemy.x, enemy.y, procElem === 'lightning' ? '#9e8cff' : '#88f0ff');
        this.damageEnemy(enemy, 45, false, '太平风雷!', '#a8e4ff', h.uid, procElem);
        this.applyStatus(enemy, procElem, 5.0);
      }
      return finalAmt;
    };

    const aimAng = Math.atan2(ty - h.y, tx - h.x);
    const slashX = h.x + Math.cos(aimAng) * 28;
    const slashY = h.y + Math.sin(aimAng) * 24 - 4;

    switch (h.defId) {
      case 'liubei': {
        sound.playSlash();
        this.vfx.addSlash(slashX, slashY, 34, aimAng, '#a8f0c6', 0.2);
        if (target) dealMelee(target, baseDmg * (isAssault ? 1.2 : 0.85));
        else if (canHitFort) this.damageEnemyFortress(baseDmg);
        break;
      }
      case 'guanyu': {
        sound.playSlash();
        const wide = h.gearSpecials?.includes('qinglong_wide');
        const gx = target ? (h.x + tx) * 0.5 : h.x + h.facing * 28;
        const gy = target ? (h.y + ty) * 0.5 : h.y;
        this.vfx.addSlash(gx, gy - 6, wide ? 68 : 54, aimAng, '#58dbff', 0.24);
        this.vfx.addWave(gx, gy, wide ? 88 : 68, '#3ec9ff', 0.22);
        const cleaveRad = wide ? 155 : 112;
        const hits = this.enemies.filter(
          (e) =>
            e.hp > 0 &&
            (Math.hypot(e.x - tx, e.y - ty) <= cleaveRad || Math.hypot(e.x - gx, e.y - gy) <= cleaveRad)
        );
        if (hits.length > 0) {
          for (const e of hits.slice(0, wide ? 5 : 3)) {
            dealMelee(e, baseDmg, 'water');
          }
        } else if (canHitFort) {
          this.damageEnemyFortress(baseDmg * 1.1);
        }
        break;
      }
      case 'zhangfei': {
        sound.playSlash();
        this.vfx.addSlash(slashX, slashY, 42, aimAng, isAssault ? '#98e2ff' : '#ff9988', 0.2);
        if (target) {
          dealMelee(target, baseDmg, isAssault ? 'lightning' : undefined);
          if (isAssault) {
            this.vfx.burst(target.x, target.y, '#70ebff', 6, 75, 3);
          }
        } else if (canHitFort) {
          this.damageEnemyFortress(baseDmg);
        }
        break;
      }
      case 'zhaoyun': {
        sound.playSlash();
        this.vfx.addSlash(slashX, slashY, 46, aimAng, '#c8f0ff', 0.18);
        if (target) {
          dealMelee(target, baseDmg * (isAssault ? 1.15 : 1), isAssault ? 'armorBreak' : undefined);
          this.vfx.burst(target.x, target.y, '#a8e4ff', 6, 85, 3);
        } else if (canHitFort) {
          this.damageEnemyFortress(baseDmg * 1.15);
        }
        break;
      }
      case 'zhugeliang': {
        const ang = Math.atan2(ty - h.y, tx - h.x);
        if (!isAssault) {
          sound.playWater();
          this.spawnProjectile({
            uid: this.nextUid++,
            fromEnemy: false,
            kind: 'wind_blade',
            row: h.row,
            x: h.x + h.facing * 14,
            y: h.y - 8,
            vx: Math.cos(ang) * 430,
            vy: Math.sin(ang) * 430,
            dmg: baseDmg,
            splashRadius: 0,
            pierce: 3,
            applyStatus: 'wind',
            siegeMult: 0.9,
            life: 1.5,
            color: '#88e0ff'
          });
        } else {
          sound.playLightning();
          if (target) {
            this.vfx.addLightning(target.x, target.y - 120, target.x, target.y, '#a48bff');
            this.damageEnemy(target, baseDmg * 1.15, false);
            this.applyStatus(target, 'lightning', 5.5);
          } else if (canHitFort) {
            this.vfx.addLightning(tx, ty - 110, tx, ty, '#a48bff');
            this.damageEnemyFortress(baseDmg);
          }
        }
        break;
      }
      case 'zhouyu': {
        const ang = Math.atan2(ty - h.y, tx - h.x);
        sound.playArrow();
        this.spawnProjectile({
          uid: this.nextUid++,
          fromEnemy: false,
          kind: 'fire_arrow',
          row: h.row,
          x: h.x + h.facing * 14,
          y: h.y - 10,
          vx: Math.cos(ang) * 480,
          vy: Math.sin(ang) * 480,
          dmg: baseDmg * (isAssault ? 0.92 : 1.05),
          splashRadius: isAssault ? 0 : 48,
          pierce: 1,
          applyStatus: 'fire',
          siegeMult: 1.2,
          life: 1.5,
          color: '#ff8236'
        });
        break;
      }
      case 'caocao': {
        sound.playSlash();
        const ang = Math.atan2(ty - h.y, tx - h.x);
        this.spawnProjectile({
          uid: this.nextUid++,
          fromEnemy: false,
          kind: 'sword_beam',
          row: h.row,
          x: h.x + h.facing * 16,
          y: h.y - 8,
          vx: Math.cos(ang) * 460,
          vy: Math.sin(ang) * 460,
          dmg: baseDmg,
          splashRadius: 0,
          pierce: 2,
          siegeMult: 1.15,
          life: 1.3,
          color: '#ffd452'
        });
        if (isAssault) {
          this.caocaoAttackCounter++;
          if (this.caocaoAttackCounter % 3 === 0) {
            this.spawnAllyUnit('footman', h.row, h.x + h.facing * 24, undefined, this.isRts2DMap() ? h.y : undefined);
          }
        }
        break;
      }
      case 'guojia': {
        sound.playWater();
        const spreads = isAssault ? [-0.22, 0, 0.22] : [0];
        spreads.forEach((sp, idx) => {
          const a = aimAng + sp;
          const status = isAssault && idx % 2 === 1 ? 'lightning' : 'water';
          this.spawnProjectile({
            uid: this.nextUid++,
            fromEnemy: false,
            kind: status === 'lightning' ? 'lightning_orb' : 'frost_bolt',
            row: target ? target.row : h.row,
            x: h.x + h.facing * 14,
            y: h.y - 8,
            vx: Math.cos(a) * 435,
            vy: Math.sin(a) * 435,
            dmg: baseDmg * (isAssault ? 0.78 : 1.05),
            splashRadius: 34,
            pierce: 1,
            applyStatus: status,
            siegeMult: 1.0,
            life: 1.7,
            color: status === 'lightning' ? '#b388ff' : '#7cf5e6'
          });
        });
        break;
      }
      case 'lubu': {
        sound.playSlash();
        if (isAssault) sound.playFire();
        const lx = target ? (h.x + tx) * 0.52 : h.x + h.facing * 38;
        const ly = target ? (h.y + ty) * 0.52 : h.y;
        this.vfx.addSlash(lx, ly - 6, 72, aimAng, isAssault ? '#ff5238' : '#e63946', 0.25);
        this.vfx.addWave(lx, ly, 82, '#ff4d38', 0.24);
        const hits = this.enemies.filter(
          (e) =>
            e.hp > 0 &&
            (Math.hypot(e.x - tx, e.y - ty) <= 135 || Math.hypot(e.x - lx, e.y - ly) <= 125)
        );
        const yingxiong = this.isComboPassiveActive('yingxiong');
        let totalDealt = 0;
        if (hits.length > 0) {
          for (const e of hits.slice(0, 4)) {
            totalDealt += dealMelee(e, baseDmg * (isAssault ? 1.15 : 1.0), isAssault ? 'fire' : undefined);
          }
          if (yingxiong && totalDealt > 0) {
            h.hp = Math.min(h.maxHp, h.hp + Math.round(totalDealt * 0.15));
          }
        } else if (canHitFort) {
          this.damageEnemyFortress(baseDmg * 1.25);
        }
        break;
      }
      case 'diaochan': {
        sound.playWater();
        const ang = Math.atan2(ty - h.y, tx - h.x);
        const charmDur = this.isComboPassiveActive('yingxiong') ? 3.5 : 2.5;
        if (!isAssault) {
          this.spawnProjectile({
            uid: this.nextUid++,
            fromEnemy: false,
            kind: 'petal_ribbon',
            row: h.row,
            x: h.x + h.facing * 14,
            y: h.y - 8,
            vx: Math.cos(ang) * 430,
            vy: Math.sin(ang) * 430,
            dmg: baseDmg * 0.9,
            splashRadius: 44,
            pierce: 1,
            applyStatus: 'charm',
            extraStatus: 'wind',
            siegeMult: 0.85,
            life: 1.8,
            color: '#ff9ad0'
          });
          if (target) {
            target.statuses.charm = Math.max(target.statuses.charm, charmDur);
          }
        } else {
          this.spawnProjectile({
            uid: this.nextUid++,
            fromEnemy: false,
            kind: 'petal_ribbon',
            row: h.row,
            x: h.x + h.facing * 14,
            y: h.y - 8,
            vx: Math.cos(ang) * 470,
            vy: Math.sin(ang) * 470,
            dmg: baseDmg * 1.15,
            splashRadius: 0,
            pierce: 3,
            applyStatus: 'wind',
            extraStatus: 'charm',
            siegeMult: 1.0,
            life: 1.9,
            color: '#ff70b8'
          });
        }
        break;
      }
      case 'huangzhong': {
        sound.playArrow();
        const ang = Math.atan2(ty - h.y, tx - h.x);
        const wuhuCrit = this.isComboFullActive('wuhu') && Math.random() < 0.25 ? 1.5 : 1;
        if (!isAssault) {
          // Guard: ultra-long 8.5-tile precision armorBreak sniper shot!
          const sniperCrit = (target && (target.isBoss || target.kind === 'ram') ? 1.4 : 1.15) * wuhuCrit;
          this.spawnProjectile({
            uid: this.nextUid++,
            fromEnemy: false,
            kind: 'sniper_arrow',
            row: target ? target.row : h.row,
            x: h.x + h.facing * 18,
            y: h.y - 10,
            vx: Math.cos(ang) * 740,
            vy: Math.sin(ang) * 740,
            dmg: baseDmg * sniperCrit,
            splashRadius: 0,
            pierce: 1,
            applyStatus: 'armorBreak',
            siegeMult: 1.25,
            life: 2.2,
            color: '#ffd452'
          });
        } else {
          // Assault: 3-arrow flaming volley applying fire!
          for (const spread of [-0.14, 0, 0.14]) {
            const a = ang + spread;
            this.spawnProjectile({
              uid: this.nextUid++,
              fromEnemy: false,
              kind: 'fire_arrow',
              row: h.row,
              x: h.x + h.facing * 16,
              y: h.y - 10,
              vx: Math.cos(a) * 560,
              vy: Math.sin(a) * 560,
              dmg: baseDmg * 0.62 * wuhuCrit,
              splashRadius: 0,
              pierce: 1,
              applyStatus: 'fire',
              siegeMult: 1.0,
              life: 2.0,
              color: '#ff8a3d'
            });
          }
        }
        break;
      }
      case 'sunshangxiang': {
        sound.playArrow();
        const ang = Math.atan2(ty - h.y, tx - h.x);
        if (!isAssault) {
          this.spawnProjectile({
            uid: this.nextUid++,
            fromEnemy: false,
            kind: 'chakram',
            row: h.row,
            x: h.x + h.facing * 14,
            y: h.y - 8,
            vx: Math.cos(ang) * 520,
            vy: Math.sin(ang) * 520,
            dmg: baseDmg * 0.95,
            splashRadius: 0,
            pierce: 1,
            bouncesLeft: 2,
            applyStatus: 'lightning',
            siegeMult: 1.0,
            life: 2.2,
            color: '#ffd166'
          });
        } else {
          for (const offset of [-0.07, 0.07]) {
            const a = ang + offset;
            this.spawnProjectile({
              uid: this.nextUid++,
              fromEnemy: false,
              kind: 'chakram',
              row: h.row,
              x: h.x + h.facing * 14,
              y: h.y - 8,
              vx: Math.cos(a) * 540,
              vy: Math.sin(a) * 540,
              dmg: baseDmg * 0.68,
              splashRadius: 0,
              pierce: 1,
              bouncesLeft: 1,
              applyStatus: 'lightning',
              siegeMult: 1.0,
              life: 1.9,
              color: '#ffe066'
            });
          }
        }
        break;
      }
    }
  }

  private updateAllies(dt: number): void {
    const dual = this.isDualBaseMode();
    const rts2d = this.isRts2DMap();
    const cavSt = this.troopStates.cavalry;
    const infSt = this.troopStates.infantry;
    const cavOrder = dual || cavSt.rallyActive ? (cavSt.order as CavalryOrder) : null;
    const infOrder = dual || infSt.rallyActive ? (infSt.order as InfantryOrder) : null;

    for (const a of this.allies) {
      const aFace = a as AllyUnit & { facing?: 1 | -1 };
      if (a.hitFlash > 0) a.hitFlash = Math.max(0, a.hitFlash - dt);
      if (a.attackAnim && a.attackAnim > 0) a.attackAnim = Math.max(0, a.attackAnim - dt);
      a.holdingLine = false;

      const aCell = this.worldToCell(a.x, a.y);
      const aTile = aCell ? this.tiles[aCell.row]?.[aCell.col] : undefined;
      const aTerrain = aTile?.hasBridge ? 'plain' : aTile?.terrain ?? 'plain';
      let cavSpdMult = 1;
      let cavAtkSpdMult = 1;
      let cavDmgMult = 1;
      if (a.kind === 'cavalry') {
        if (aTerrain === 'water') {
          cavSpdMult = 0.35;
          cavAtkSpdMult = 0.55;
          cavDmgMult = 0.6;
        } else if (aTerrain === 'plain') {
          cavSpdMult = 1.25;
          cavDmgMult = 1.2;
        } else if (aTerrain === 'grass_oil') {
          cavSpdMult = 0.8;
        }
      }

      // v3.5 All-Mode Per-Class Formation Modifiers
      let orderSpdMult = 1;
      let orderAtkMult = 1;
      let orderSiegeMult = 1;
      let interceptRange = 0;
      const obeyClassOrder = dual || (a.kind === 'cavalry' ? cavSt.rallyActive : infSt.rallyActive);

      if (obeyClassOrder) {
        if (a.kind === 'cavalry') {
          if (cavOrder === 'flank') {
            orderSpdMult = 1.22;
          } else if (cavOrder === 'charge') {
            orderSpdMult = 1.18;
            orderSiegeMult = 1.15;
          } else if (cavOrder === 'rally') {
            interceptRange = 95;
          } else if (cavOrder === 'retreat') {
            orderSpdMult = 1.25;
            interceptRange = 95;
          }
        } else {
          if (infOrder === 'hold') {
            a.holdingLine = true;
            interceptRange = 75;
          } else if (infOrder === 'rally') {
            interceptRange = 75;
          } else if (infOrder === 'advance') {
            orderAtkMult = 1.12;
          } else if (infOrder === 'retreat') {
            orderSpdMult = 1.2;
            interceptRange = 85;
          }
        }
      }
      if (a.cmdMode === 'hold') {
        a.holdingLine = true;
      }

      if (a.attackTimer > 0) {
        const assaultAtkMult = this.siegeAssaultBuffTimer > 0 ? 1.35 : 1;
        a.attackTimer = Math.max(
          0,
          a.attackTimer - dt * (this.frenzyTimer > 0 ? 1.35 : 1) * assaultAtkMult * cavAtkSpdMult
        );
      }

      // v3.6.0 Aerial Flying War Kite (`天工火鸢`) Branch: direct flight ignoring rivers/destroyed bridges/cliffs + 1.6x incendiary bombs vs bridges & buildings!
      if (a.isFlying || a.kind === 'sky_kite') {
        const bombRange = 170;
        const skipAirCombat = a.cmdMode === 'move';
        const eastWindMult = this.worldEventBuffTimers.eastWindSec > 0 ? 1.4 : 1;
        const stormAllyMult = this.stormRaidBuffSec > 0 ? 1.2 : 1;
        const mwMult = (this.masterworkBuffTimer > 0 ? 1.15 : 1) * eastWindMult;
        const airSpd =
          a.speed *
          (this.frenzyTimer > 0 ? 1.25 : 1) *
          (this.siegeAssaultBuffTimer > 0 ? 1.2 : 1) *
          eastWindMult *
          stormAllyMult;

        let airBridgeTarget: BridgeInstance | null = null;
        const focusBridgeId = this.unitBridgeTargets.get(a.uid);
        if (focusBridgeId) {
          const br = this.bridges.find(
            (b) =>
              b.id === focusBridgeId &&
              (b.state === 'intact' ||
                b.state === 'damaged' ||
                (b.state === 'repairing' && b.repairingSide === 'enemy'))
          );
          if (br) airBridgeTarget = br;
          else this.unitBridgeTargets.delete(a.uid);
        }

        let airCombatFired = false;
        if (!skipAirCombat) {
          // 1. Focused bridge bombing (1.6x damage!)
          if (airBridgeTarget && Math.hypot(airBridgeTarget.x - a.x, airBridgeTarget.y - a.y) <= bombRange) {
            this.faceCombatTarget(aFace, airBridgeTarget.x);
            airCombatFired = true;
            if (a.attackTimer <= 0) {
              a.attackTimer = a.attackInterval;
              a.attackAnim = 0.42;
              const bombDmg = Math.round(a.atk * mwMult * 1.6);
              this.damageBridge(airBridgeTarget.id, bombDmg, 'player');
              this.vfx.addWave(airBridgeTarget.x, airBridgeTarget.y, 68, '#ff7722', 0.34);
              this.vfx.burst(airBridgeTarget.x, airBridgeTarget.y, '#ff9f43', 10, 95, 3.4);
              sound.playBoulderImpact(true);
            }
          }
          // 2. Enemy unit (ground or air) within bombRange
          if (!airCombatFired) {
            let bestAirE: EnemyInstance | null = null;
            let bestAirD = bombRange;
            if (a.cmdMode === 'attack_target' && a.cmdTargetKind === 'enemy' && a.cmdTargetUid !== undefined) {
              const fe = this.enemies.find((e) => e.uid === a.cmdTargetUid && e.hp > 0);
              if (fe && Math.hypot(fe.x - a.x, fe.y - a.y) <= bombRange) bestAirE = fe;
            }
            if (!bestAirE) {
              for (const e of this.enemies) {
                if (e.hp <= 0) continue;
                if (this.isFogActive() && this.getFogAtWorld(e.x, e.y) < 1) continue;
                const d = Math.hypot(e.x - a.x, e.y - a.y);
                if (d <= bestAirD) {
                  bestAirD = d;
                  bestAirE = e;
                }
              }
            }
            if (bestAirE) {
              this.faceCombatTarget(aFace, bestAirE.x);
              airCombatFired = true;
              if (a.attackTimer <= 0) {
                a.attackTimer = a.attackInterval;
                a.attackAnim = 0.42;
                const bombDmg = Math.round(a.atk * mwMult);
                const splashR = a.cleaveRadius ?? 54;
                this.vfx.addWave(bestAirE.x, bestAirE.y, splashR, '#ff7722', 0.3);
                this.vfx.burst(bestAirE.x, bestAirE.y, '#ff9f43', 8, 85, 3.0);
                for (const sub of this.enemies) {
                  if (sub.hp > 0 && Math.hypot(sub.x - bestAirE.x, sub.y - bestAirE.y) <= splashR) {
                    this.damageEnemy(
                      sub,
                      sub.uid === bestAirE.uid ? bombDmg : Math.round(bombDmg * 0.68),
                      false,
                      sub.uid === bestAirE.uid ? '🔥 火鸢投弹!' : undefined,
                      '#ff9f43',
                      undefined,
                      'fire'
                    );
                    this.applyStatus(sub, 'fire', 3.5);
                  }
                }
              }
            }
          }
          // 3. Rival hero / building / enemy sovereign / enemy citadel (1.6x bomb damage vs buildings & citadel!)
          if (!airCombatFired && this.isDualBaseMode()) {
            const rb = this.rivalBuildings.find(
              (b) => b.hp > 0 && Math.hypot(b.x - a.x, b.y - a.y) <= bombRange
            );
            const rh = !rb
              ? this.rivalHeroes.find((h) => h.hp > 0 && Math.hypot(h.x - a.x, h.y - a.y) <= bombRange)
              : undefined;
            const hitSov =
              !rb &&
              !rh &&
              rts2d &&
              this.enemySovereign &&
              this.enemySovereign.status !== 'captured' &&
              (this.enemyBaseDiscovered || this.getFogAtWorld(this.enemySovereign.x, this.enemySovereign.y) >= 2) &&
              Math.hypot(this.enemySovereign.x - a.x, this.enemySovereign.y - a.y) <= bombRange;
            const hitFort =
              !rb &&
              !rh &&
              !hitSov &&
              this.enemyFortressHp > 0 &&
              (!rts2d || this.enemyBaseDiscovered || this.getFogAtCell(this.enemyCitadelPos.row, this.enemyCitadelPos.col) >= 1) &&
              (rts2d
                ? Math.hypot(this.enemyCitadelPos.x - a.x, this.enemyCitadelPos.y - a.y) <= bombRange
                : a.x >= this.enemyFortressX - bombRange);
            if (rb || rh || hitSov || hitFort) {
              const tx = rb ? rb.x : rh ? rh.x : hitSov ? this.enemySovereign!.x : this.enemyCitadelPos.x;
              const ty = rb ? rb.y : rh ? rh.y : hitSov ? this.enemySovereign!.y : this.enemyCitadelPos.y;
              this.faceCombatTarget(aFace, tx);
              airCombatFired = true;
              if (a.attackTimer <= 0) {
                a.attackTimer = a.attackInterval;
                a.attackAnim = 0.42;
                this.vfx.addWave(tx, ty, 64, '#ff7722', 0.32);
                this.vfx.burst(tx, ty, '#ff9f43', 10, 95, 3.2);
                if (rb) {
                  this.damageRivalBuilding(rb, Math.round(a.atk * mwMult * 1.6));
                } else if (rh) {
                  this.damageRivalHero(rh, Math.round(a.atk * mwMult));
                } else if (hitSov && this.enemySovereign) {
                  this.damageSovereign(this.enemySovereign, Math.round(a.atk * mwMult), a.x);
                } else if (hitFort) {
                  this.damageEnemyFortress(Math.round(a.atk * mwMult * 1.6));
                }
              }
            }
          }
        }

        // Direct 2D aerial navigation (completely bypasses rivers, cliffs, ravines & destroyed bridges!)
        if (!airCombatFired) {
          const mode = a.cmdMode ?? 'auto';
          if (mode === 'move') {
            if (this.stepFlyingUnitToward(aFace, a.cmdTargetX ?? a.x, a.cmdTargetY ?? a.y, airSpd, dt, 14)) {
              a.cmdMode = 'hold';
            }
          } else if (mode === 'hold') {
            a.holdingLine = true;
            if (a.hp < a.maxHp) a.hp = Math.min(a.maxHp, a.hp + 3 * dt);
          } else if (mode === 'attack_target') {
            let tgt: { x: number; y: number } | null = airBridgeTarget;
            if (!tgt && a.cmdTargetKind === 'enemy' && a.cmdTargetUid !== undefined) {
              tgt = this.enemies.find((e) => e.uid === a.cmdTargetUid && e.hp > 0) ?? null;
            } else if (!tgt && a.cmdTargetKind === 'rival_hero' && a.cmdTargetUid !== undefined) {
              tgt = this.rivalHeroes.find((rh) => rh.uid === a.cmdTargetUid && rh.hp > 0) ?? null;
            } else if (!tgt && a.cmdTargetKind === 'rival_building' && a.cmdTargetUid !== undefined) {
              tgt = this.rivalBuildings.find((rb) => rb.uid === a.cmdTargetUid && rb.hp > 0) ?? null;
            } else if (!tgt && a.cmdTargetKind === 'enemy_citadel') {
              tgt =
                this.enemySovereign && this.enemySovereign.status !== 'captured' && this.enemyFortressHp <= 0
                  ? this.enemySovereign
                  : this.enemyCitadelPos;
            }
            if (!tgt) {
              a.cmdMode = 'attack_move';
              a.cmdTargetUid = undefined;
              a.cmdTargetKind = undefined;
            } else {
              a.cmdTargetX = tgt.x;
              a.cmdTargetY = tgt.y;
              this.stepFlyingUnitToward(aFace, tgt.x, tgt.y, airSpd, dt, bombRange * 0.72);
            }
          } else if (mode === 'defend_base') {
            const defCenter =
              this.playerSovereign && this.playerSovereign.status !== 'captured'
                ? this.playerSovereign
                : this.playerCitadelPos;
            let inv: { x: number; y: number } | null = null;
            let bestInv = 480;
            for (const e of this.enemies) {
              if (e.hp <= 0) continue;
              const d = Math.hypot(e.x - defCenter.x, e.y - defCenter.y);
              if (d < bestInv) {
                bestInv = d;
                inv = e;
              }
            }
            const dest = inv ?? { x: a.cmdTargetX ?? defCenter.x, y: a.cmdTargetY ?? defCenter.y };
            this.stepFlyingUnitToward(aFace, dest.x, dest.y, airSpd, dt, inv ? bombRange * 0.75 : 22);
          } else if (mode === 'attack_move') {
            if (this.stepFlyingUnitToward(aFace, a.cmdTargetX ?? a.x, a.cmdTargetY ?? a.y, airSpd, dt, 18)) {
              a.cmdMode = 'hold';
            }
          } else {
            // 'auto': fly straight toward discovered enemy base or patrol perimeter
            const dest =
              rts2d && this.enemyBaseDiscovered
                ? this.enemyFortressHp > 0
                  ? this.enemyCitadelPos
                  : this.enemySovereign && this.enemySovereign.status !== 'captured'
                  ? this.enemySovereign
                  : this.enemyCitadelPos
                : rts2d
                ? {
                    x: this.playerCitadelPos.x + Math.cos(this.elapsedTotal * 0.55 + a.uid) * 185,
                    y: this.playerCitadelPos.y + Math.sin(this.elapsedTotal * 0.55 + a.uid) * 145
                  }
                : { x: this.enemyFortressX - 90, y: a.y };
            this.stepFlyingUnitToward(aFace, dest.x, dest.y, airSpd, dt, rts2d ? 24 : 40);
          }
        }
        continue;
      }

      const skipCombat = a.cmdMode === 'move';
      const canHitEnemySovAlly = Boolean(
        rts2d &&
          !skipCombat &&
          this.enemySovereign &&
          this.enemySovereign.status !== 'captured' &&
          (this.enemyBaseDiscovered ||
            this.getFogAtWorld(this.enemySovereign.x, this.enemySovereign.y) >= 2) &&
          Math.hypot(this.enemySovereign.x - a.x, this.enemySovereign.y - a.y) <= 74
      );
      const canSiegeFort2D =
        rts2d &&
        !skipCombat &&
        this.enemyFortressHp > 0 &&
        (this.enemyBaseDiscovered ||
          this.getFogAtCell(this.enemyCitadelPos.row, this.enemyCitadelPos.col) >= 1) &&
        Math.hypot(this.enemyCitadelPos.x - a.x, this.enemyCitadelPos.y - a.y) <= 82;
      const focusEnemyCitadelAlly =
        (canSiegeFort2D || canHitEnemySovAlly) &&
        a.cmdMode === 'attack_target' &&
        a.cmdTargetKind === 'enemy_citadel';

      let target: EnemyInstance | undefined = undefined;
      let rivalHeroTarget: RivalHeroInstance | undefined = undefined;
      let rivalBuildTarget: RivalBuildingInstance | undefined = undefined;
      let enemySpyTarget: SpyUnit | undefined = undefined;
      let bridgeTarget: BridgeInstance | undefined = undefined;

      if (!skipCombat && rts2d) {
        const focusBrId = this.unitBridgeTargets.get(a.uid);
        if (focusBrId) {
          const br = this.bridges.find(
            (b) =>
              b.id === focusBrId &&
              (b.state === 'intact' ||
                b.state === 'damaged' ||
                (b.state === 'repairing' && b.repairingSide === 'enemy'))
          );
          if (br && Math.hypot(br.x - a.x, br.y - a.y) <= 92) {
            bridgeTarget = br;
          } else if (!br) {
            this.unitBridgeTargets.delete(a.uid);
          }
        }
      }

      if (!skipCombat && !focusEnemyCitadelAlly && !bridgeTarget) {
        if (rts2d) {
          if (a.cmdMode === 'attack_target' && a.cmdTargetUid !== undefined) {
            if (a.cmdTargetKind === 'enemy') {
              const fe = this.enemies.find(
                (e) =>
                  e.uid === a.cmdTargetUid &&
                  e.hp > 0 &&
                  !e.isFlying &&
                  e.kind !== 'enemy_sky_kite' &&
                  Math.hypot(e.x - a.x, e.y - a.y) <= 48
              );
              if (fe) target = fe;
            } else if (a.cmdTargetKind === 'rival_hero') {
              const frh = this.rivalHeroes.find(
                (rh) => rh.uid === a.cmdTargetUid && rh.hp > 0 && Math.hypot(rh.x - a.x, rh.y - a.y) <= 50
              );
              if (frh) rivalHeroTarget = frh;
            } else if (a.cmdTargetKind === 'rival_building') {
              const frb = this.rivalBuildings.find(
                (rb) => rb.uid === a.cmdTargetUid && rb.hp > 0 && Math.hypot(rb.x - a.x, rb.y - a.y) <= 58
              );
              if (frb) rivalBuildTarget = frb;
            }
          }
          if (!target && !rivalHeroTarget && !rivalBuildTarget) {
            let bestED = 48;
            for (const e of this.enemies) {
              if (e.hp <= 0 || e.isFlying || e.kind === 'enemy_sky_kite') continue;
              const d = Math.hypot(e.x - a.x, e.y - a.y);
              if (d <= bestED) {
                bestED = d;
                target = e;
              }
            }
          }
          if (!target && !rivalHeroTarget && !rivalBuildTarget) {
            let bestSD = 50;
            for (const sp of this.spies) {
              if (sp.faction !== 'enemy' || sp.hp <= 0 || sp.stealth) continue;
              if (this.isFogActive() && this.getFogAtWorld(sp.x, sp.y) < 2) continue;
              const d = Math.hypot(sp.x - a.x, sp.y - a.y);
              if (d <= bestSD) {
                bestSD = d;
                enemySpyTarget = sp;
              }
            }
          }
          if (!target && !enemySpyTarget && !rivalHeroTarget && !rivalBuildTarget) {
            let bestRHD = 50;
            for (const rh of this.rivalHeroes) {
              if (rh.hp <= 0) continue;
              const d = Math.hypot(rh.x - a.x, rh.y - a.y);
              if (d <= bestRHD) {
                bestRHD = d;
                rivalHeroTarget = rh;
              }
            }
          }
          if (!target && !enemySpyTarget && !rivalHeroTarget && !rivalBuildTarget) {
            let bestRBD = 58;
            for (const rb of this.rivalBuildings) {
              if (rb.hp <= 0) continue;
              const d = Math.hypot(rb.x - a.x, rb.y - a.y);
              if (d <= bestRBD) {
                bestRBD = d;
                rivalBuildTarget = rb;
              }
            }
          }
        } else {
          if (a.cmdMode === 'attack_target' && a.cmdTargetKind === 'enemy' && a.cmdTargetUid !== undefined) {
            const fe = this.enemies.find(
              (e) =>
                e.uid === a.cmdTargetUid &&
                e.hp > 0 &&
                !e.isFlying &&
                e.kind !== 'enemy_sky_kite' &&
                Math.hypot(e.x - a.x, e.y - a.y) <= 48
            );
            if (fe) target = fe;
          }
          if (!target) {
            const hasCmdOrder = Boolean(a.cmdMode && a.cmdMode !== 'auto');
            target = this.enemies.find(
              (e) =>
                e.hp > 0 &&
                !e.isFlying &&
                e.kind !== 'enemy_sky_kite' &&
                ((e.row === a.row && Math.abs(e.x - a.x) <= 40) ||
                  ((interceptRange > 0 || hasCmdOrder) && Math.hypot(e.x - a.x, e.y - a.y) <= 46))
            );
          }
          rivalHeroTarget =
            !target && dual
              ? this.rivalHeroes.find((rh) => rh.hp > 0 && rh.row === a.row && Math.abs(rh.x - a.x) <= 46)
              : undefined;
          rivalBuildTarget =
            !target && !rivalHeroTarget && dual
              ? this.rivalBuildings.find((rb) => rb.hp > 0 && rb.row === a.row && Math.abs(rb.x - a.x) <= 50)
              : undefined;
        }
      }

      const consumeFlankBurst = (tx: number, ty: number): number => {
        if (obeyClassOrder && a.kind === 'cavalry' && cavOrder === 'flank' && a.flankBurstReady) {
          a.flankBurstReady = false;
          this.vfx.addText(tx, ty - 28, '🦅 侧翼突袭!', '#ffcf66', 13);
          this.vfx.addWave(tx, ty, 44, '#ff9f43', 0.28);
          return 1.18;
        }
        return 1;
      };

      const canSiegeFortClassic =
        !rts2d &&
        !skipCombat &&
        a.x >= this.enemyFortressX - 20 &&
        (a.cmdMode === 'attack_move' ||
          a.cmdMode === 'attack_target' ||
          !obeyClassOrder ||
          (a.kind === 'cavalry'
            ? cavOrder === 'charge' || cavOrder === 'flank'
            : infOrder === 'advance'));

      if (bridgeTarget) {
        this.faceCombatTarget(aFace, bridgeTarget.x);
        if (a.attackTimer <= 0) {
          a.attackTimer = a.attackInterval;
          a.attackAnim = 0.36;
          const mwMult = this.masterworkBuffTimer > 0 ? 1.15 : 1;
          const siegeBonus = (a.kind === 'cavalry' ? 1.3 : 1.15) * orderSiegeMult;
          this.damageBridge(
            bridgeTarget.id,
            Math.round(a.atk * cavDmgMult * mwMult * orderAtkMult * siegeBonus),
            'player'
          );
        }
      } else if (target) {
        this.faceCombatTarget(aFace, target.x);
        if (a.attackTimer <= 0) {
          a.attackTimer = a.attackInterval;
          a.attackAnim = 0.36;
          const mwMult = this.masterworkBuffTimer > 0 ? 1.15 : 1;
          const flankMult = consumeFlankBurst(target.x, target.y);
          const hitDmg = Math.round(a.atk * cavDmgMult * mwMult * orderAtkMult * flankMult);
          const ignoreArmor = Boolean(a.armorPierce && a.armorPierce > 0);
          if (a.cleaveRadius && a.cleaveRadius > 0) {
            const slashAng = Math.atan2(target.y - a.y, target.x - a.x);
            this.vfx.addSlash(a.x + Math.cos(slashAng) * 22, a.y + Math.sin(slashAng) * 16 - 4, 46, slashAng, '#ffd166', 0.22);
            this.vfx.addWave(target.x, target.y, a.cleaveRadius, '#ffcf5c', 0.26);
            for (const sub of this.enemies) {
              if (sub.hp > 0 && Math.hypot(sub.x - target.x, sub.y - target.y) <= a.cleaveRadius) {
                this.damageEnemy(
                  sub,
                  sub.uid === target.uid ? hitDmg : Math.round(hitDmg * 0.72),
                  ignoreArmor,
                  sub.uid === target.uid ? '玄甲顺劈!' : undefined,
                  '#ffd166',
                  undefined,
                  'physical',
                  true
                );
                if (sub.uid === target.uid) {
                  sub.statuses.armorBreak = Math.max(sub.statuses.armorBreak, 3.0);
                }
              }
            }
          } else {
            this.damageEnemy(target, hitDmg, ignoreArmor, undefined, '#fff', undefined, 'physical', true);
            if (a.armorPierce && a.armorPierce >= 0.2) {
              target.statuses.armorBreak = Math.max(target.statuses.armorBreak, 2.2);
            }
            this.vfx.burst(target.x, target.y, '#eee', 3, 45, 2.5);
          }
        }
      } else if (enemySpyTarget) {
        this.faceCombatTarget(aFace, enemySpyTarget.x);
        if (a.attackTimer <= 0) {
          a.attackTimer = a.attackInterval;
          a.attackAnim = 0.36;
          const mwMult = this.masterworkBuffTimer > 0 ? 1.15 : 1;
          const hitDmg = Math.round(a.atk * cavDmgMult * mwMult * orderAtkMult);
          this.damageEnemySpy(enemySpyTarget, hitDmg);
          this.vfx.burst(enemySpyTarget.x, enemySpyTarget.y, '#ffd166', 4, 55, 2.5);
        }
      } else if (rivalHeroTarget) {
        this.faceCombatTarget(aFace, rivalHeroTarget.x);
        if (a.attackTimer <= 0) {
          a.attackTimer = a.attackInterval;
          a.attackAnim = 0.36;
          const mwMult = this.masterworkBuffTimer > 0 ? 1.15 : 1;
          const flankMult = consumeFlankBurst(rivalHeroTarget.x, rivalHeroTarget.y);
          this.damageRivalHero(
            rivalHeroTarget,
            Math.round(a.atk * cavDmgMult * mwMult * orderAtkMult * flankMult)
          );
          this.vfx.burst(rivalHeroTarget.x, rivalHeroTarget.y, '#ffd166', 4, 55, 2.6);
        }
      } else if (rivalBuildTarget) {
        this.faceCombatTarget(aFace, rivalBuildTarget.x);
        if (a.attackTimer <= 0) {
          a.attackTimer = a.attackInterval;
          a.attackAnim = 0.36;
          const mwMult = this.masterworkBuffTimer > 0 ? 1.15 : 1;
          const flankMult = consumeFlankBurst(rivalBuildTarget.x, rivalBuildTarget.y);
          const siegeBonus = (a.kind === 'cavalry' ? 1.4 : 1.15) * orderSiegeMult;
          this.damageRivalBuilding(
            rivalBuildTarget,
            Math.round(a.atk * cavDmgMult * mwMult * orderAtkMult * flankMult * siegeBonus)
          );
          this.vfx.burst(rivalBuildTarget.x, rivalBuildTarget.y, '#ffaa55', 4, 55, 2.6);
        }
      } else if (
        canHitEnemySovAlly &&
        this.enemySovereign &&
        (!canSiegeFort2D || this.enemyFortressHp <= 0 || this.enemySovereign.status !== 'guarded')
      ) {
        this.faceCombatTarget(aFace, this.enemySovereign.x);
        if (a.attackTimer <= 0) {
          a.attackTimer = a.attackInterval;
          a.attackAnim = 0.36;
          const mwMult = this.masterworkBuffTimer > 0 ? 1.15 : 1;
          const hitDmg = Math.round(a.atk * cavDmgMult * mwMult * orderAtkMult);
          this.damageSovereign(this.enemySovereign, hitDmg, a.x);
          this.vfx.burst(this.enemySovereign.x, this.enemySovereign.y, '#ffd166', 4, 55, 2.6);
        }
      } else if (canSiegeFort2D || canSiegeFortClassic) {
        if (rts2d) {
          this.faceCombatTarget(aFace, this.enemyCitadelPos.x);
        } else {
          aFace.facing = 1;
        }
        if (a.attackTimer <= 0) {
          a.attackTimer = a.attackInterval;
          a.attackAnim = 0.36;
          const mwMult = this.masterworkBuffTimer > 0 ? 1.15 : 1;
          const fortDmg =
            (a.tier && a.tier >= 4 ? a.atk * 2.2 : a.kind === 'cavalry' ? a.atk * 1.8 : a.atk * 1.15) *
            mwMult *
            orderAtkMult *
            orderSiegeMult;
          this.damageEnemyFortress(fortDmg);
        }
      } else {
        const assaultSpdMult = this.siegeAssaultBuffTimer > 0 ? 1.35 : 1;
        const spd = a.speed * (this.frenzyTimer > 0 ? 1.3 : 1) * assaultSpdMult * cavSpdMult * orderSpdMult;

        if (rts2d) {
          const mode = a.cmdMode ?? 'auto';
          const findLocalThreat = (maxDist: number): { x: number; y: number } | null => {
            let best: { x: number; y: number } | null = null;
            let bestD = maxDist;
            for (const e of this.enemies) {
              if (e.hp <= 0 || e.isFlying || e.kind === 'enemy_sky_kite') continue;
              if (this.isFogActive() && this.getFogAtWorld(e.x, e.y) < 1) continue;
              const d = Math.hypot(e.x - a.x, e.y - a.y);
              if (d < bestD) {
                bestD = d;
                best = e;
              }
            }
            for (const rh of this.rivalHeroes) {
              if (rh.hp <= 0) continue;
              if (this.isFogActive() && this.getFogAtCell(rh.row, rh.col) < 1) continue;
              const d = Math.hypot(rh.x - a.x, rh.y - a.y);
              if (d < bestD) {
                bestD = d;
                best = rh;
              }
            }
            for (const rb of this.rivalBuildings) {
              if (rb.hp <= 0) continue;
              if (this.isFogActive() && this.getFogAtCell(rb.row, rb.col) < 1) continue;
              const d = Math.hypot(rb.x - a.x, rb.y - a.y);
              if (d < bestD) {
                bestD = d;
                best = rb;
              }
            }
            for (const sp of this.spies) {
              if (sp.faction !== 'enemy' || sp.hp <= 0 || sp.stealth) continue;
              if (this.isFogActive() && this.getFogAtWorld(sp.x, sp.y) < 2) continue;
              const d = Math.hypot(sp.x - a.x, sp.y - a.y);
              if (d < bestD) {
                bestD = d;
                best = sp;
              }
            }
            return best;
          };

          if (mode === 'move') {
            if (this.stepUnitAlong2DPath(aFace, a.cmdTargetX ?? a.x, a.cmdTargetY ?? a.y, spd, dt, 10)) {
              a.cmdMode = 'hold';
            }
          } else if (mode === 'hold') {
            a.holdingLine = true;
            const nearby = findLocalThreat(90);
            if (nearby) {
              if (this.stepUnitAlong2DPath(aFace, nearby.x, nearby.y, spd, dt, 34)) {
                this.faceCombatTarget(aFace, nearby.x);
              }
            } else if (a.hp < a.maxHp) {
              a.hp = Math.min(a.maxHp, a.hp + 4 * dt);
            }
          } else if (mode === 'attack_target') {
            let tgt: { x: number; y: number } | null = null;
            const focusBrId = this.unitBridgeTargets.get(a.uid);
            if (focusBrId) {
              const br = this.bridges.find(
                (b) =>
                  b.id === focusBrId &&
                  (b.state === 'intact' ||
                    b.state === 'damaged' ||
                    (b.state === 'repairing' && b.repairingSide === 'enemy'))
              );
              if (br) {
                tgt = this.findBridgeBankCell(br, a.x, a.y);
              } else {
                this.unitBridgeTargets.delete(a.uid);
              }
            }
            if (!tgt && a.cmdTargetKind === 'enemy' && a.cmdTargetUid !== undefined) {
              tgt =
                this.enemies.find(
                  (e) => e.uid === a.cmdTargetUid && e.hp > 0 && !e.isFlying && e.kind !== 'enemy_sky_kite'
                ) ?? null;
            } else if (!tgt && a.cmdTargetKind === 'rival_hero' && a.cmdTargetUid !== undefined) {
              tgt = this.rivalHeroes.find((rh) => rh.uid === a.cmdTargetUid && rh.hp > 0) ?? null;
            } else if (a.cmdTargetKind === 'rival_building' && a.cmdTargetUid !== undefined) {
              tgt = this.rivalBuildings.find((rb) => rb.uid === a.cmdTargetUid && rb.hp > 0) ?? null;
            } else if (a.cmdTargetKind === 'enemy_citadel') {
              if (
                this.enemySovereign &&
                this.enemySovereign.status !== 'captured' &&
                (this.enemyFortressHp <= 0 || this.enemySovereign.status !== 'guarded')
              ) {
                tgt = this.enemySovereign;
              } else if (this.enemyFortressHp > 0) {
                tgt = this.enemyCitadelPos;
              } else if (this.enemySovereign && this.enemySovereign.status !== 'captured') {
                tgt = this.enemySovereign;
              }
            }
            if (!tgt) {
              a.cmdMode = 'attack_move';
              a.cmdTargetUid = undefined;
              a.cmdTargetKind = undefined;
            } else {
              a.cmdTargetX = tgt.x;
              a.cmdTargetY = tgt.y;
              if (this.stepUnitAlong2DPath(aFace, tgt.x, tgt.y, spd, dt, 34)) {
                this.faceCombatTarget(aFace, tgt.x);
              }
            }
          } else if (mode === 'defend_base') {
            const defCenter =
              this.playerSovereign && this.playerSovereign.status !== 'captured'
                ? { x: this.playerSovereign.x, y: this.playerSovereign.y }
                : this.playerCitadelPos;
            let invader: { x: number; y: number } | null = null;
            let bestInvD = 390;
            for (const e of this.enemies) {
              if (e.hp <= 0) continue;
              const dBase = Math.hypot(e.x - defCenter.x, e.y - defCenter.y);
              if (dBase < bestInvD) {
                bestInvD = dBase;
                invader = e;
              }
            }
            for (const sp of this.spies) {
              if (sp.faction !== 'enemy' || sp.hp <= 0 || sp.stealth) continue;
              if (this.isFogActive() && this.getFogAtWorld(sp.x, sp.y) < 2) continue;
              const dBase = Math.hypot(sp.x - defCenter.x, sp.y - defCenter.y);
              if (dBase < bestInvD) {
                bestInvD = dBase;
                invader = sp;
              }
            }
            if (invader) {
              if (this.stepUnitAlong2DPath(aFace, invader.x, invader.y, spd, dt, 34)) {
                this.faceCombatTarget(aFace, invader.x);
              }
            } else {
              const gx = a.cmdTargetX ?? defCenter.x;
              const gy = a.cmdTargetY ?? defCenter.y;
              if (this.stepUnitAlong2DPath(aFace, gx, gy, spd, dt, 14)) {
                a.holdingLine = true;
                if (this.enemyBaseDiscovered) {
                  this.faceCombatTarget(aFace, this.enemyCitadelPos.x);
                } else {
                  aFace.facing = this.getPlayerDefaultFacingAtX(a.x);
                }
                if (a.hp < a.maxHp) a.hp = Math.min(a.maxHp, a.hp + 4 * dt);
              }
            }
          } else if (mode === 'attack_move') {
            const nearby = findLocalThreat(175);
            if (nearby) {
              if (this.stepUnitAlong2DPath(aFace, nearby.x, nearby.y, spd, dt, 34)) {
                this.faceCombatTarget(aFace, nearby.x);
              }
            } else if (
              this.stepUnitAlong2DPath(aFace, a.cmdTargetX ?? a.x, a.cmdTargetY ?? a.y, spd, dt, 14)
            ) {
              a.cmdMode = 'hold';
            }
          } else {
            // 'auto' mode in 2D RTS obeys per-class troop orders in full 2D coordinates
            const isRetreat =
              (a.kind === 'cavalry' && cavOrder === 'retreat') ||
              (a.kind !== 'cavalry' && infOrder === 'retreat');
            const isHoldOrRally =
              (a.kind === 'cavalry' && cavOrder === 'rally') ||
              (a.kind !== 'cavalry' && (infOrder === 'rally' || infOrder === 'hold'));

            const interceptEnemy =
              interceptRange > 0
                ? this.enemies.find((e) => e.hp > 0 && Math.hypot(e.x - a.x, e.y - a.y) <= interceptRange)
                : undefined;

            if (interceptEnemy) {
              if (this.stepUnitAlong2DPath(aFace, interceptEnemy.x, interceptEnemy.y, spd, dt, 34)) {
                this.faceCombatTarget(aFace, interceptEnemy.x);
              }
            } else if (isRetreat) {
              const off = this.computeFormationOffset(a.uid % 9, 9);
              const safeHome = this.clampPointToPassableWorld(
                this.playerCitadelPos.x + off.dx,
                this.playerCitadelPos.y + off.dy
              );
              if (this.stepUnitAlong2DPath(aFace, safeHome.x, safeHome.y, spd, dt, 14)) {
                if (this.enemyBaseDiscovered) {
                  this.faceCombatTarget(aFace, this.enemyCitadelPos.x);
                } else {
                  aFace.facing = this.getPlayerDefaultFacingAtX(a.x);
                }
                if (a.hp < a.maxHp) a.hp = Math.min(a.maxHp, a.hp + 4 * dt);
              }
            } else if (isHoldOrRally) {
              const st = a.kind === 'cavalry' ? cavSt : infSt;
              const rp = this.cellCenter(st.rallyRow, st.rallyCol);
              const off = this.computeFormationOffset(a.uid % 9, 9);
              const safeRally = this.clampPointToPassableWorld(rp.x + off.dx, rp.y + off.dy);
              if (this.stepUnitAlong2DPath(aFace, safeRally.x, safeRally.y, spd, dt, 14)) {
                if (a.kind !== 'cavalry') a.holdingLine = true;
                if (this.enemyBaseDiscovered) {
                  this.faceCombatTarget(aFace, this.enemyCitadelPos.x);
                } else {
                  aFace.facing = this.getPlayerDefaultFacingAtX(a.x);
                }
                if (a.hp < a.maxHp) a.hp = Math.min(a.maxHp, a.hp + 4 * dt);
              }
            } else {
              // Advance / Charge / Flank across 2D continent
              const localThreat = findLocalThreat(185);
              let dest: { x: number; y: number };
              if (localThreat) {
                dest = localThreat;
              } else if (this.enemyBaseDiscovered) {
                dest =
                  this.enemySovereign &&
                  this.enemySovereign.status !== 'captured' &&
                  (this.enemyFortressHp <= 0 || this.enemySovereign.status !== 'guarded')
                    ? this.enemySovereign
                    : this.enemyCitadelPos;
              } else {
                // Symmetric Fog Rule: while enemy base is hidden, Barracks soldiers NEVER cheat toward secret enemyCitadelPos!
                // Default to assembling at their class Rally Flag or defensive perimeter ~135px outside playerCitadelPos toward map center.
                const st = a.kind === 'cavalry' ? cavSt : infSt;
                const off = this.computeFormationOffset(a.uid % 9, 9);
                if (st.rallyActive) {
                  const rp = this.cellCenter(st.rallyRow, st.rallyCol);
                  dest = this.clampPointToPassableWorld(rp.x + off.dx, rp.y + off.dy);
                } else {
                  const midX = GRID_X + (this.gridCols * CELL_W) / 2;
                  const midY = GRID_Y + (this.gridRows * CELL_H) / 2;
                  const ang = Math.atan2(midY - this.playerCitadelPos.y, midX - this.playerCitadelPos.x);
                  dest = this.clampPointToPassableWorld(
                    this.playerCitadelPos.x + Math.cos(ang) * 135 + off.dx * 0.7,
                    this.playerCitadelPos.y + Math.sin(ang) * 135 + off.dy * 0.7
                  );
                }
              }
              if (this.stepUnitAlong2DPath(aFace, dest.x, dest.y, spd, dt, 16)) {
                if (localThreat) {
                  this.faceCombatTarget(aFace, localThreat.x);
                } else if (this.enemyBaseDiscovered) {
                  this.faceCombatTarget(aFace, this.enemyCitadelPos.x);
                } else {
                  aFace.facing = this.getPlayerDefaultFacingAtX(a.x);
                }
              }
            }
          }

          a.y = Math.max(GRID_Y + 14, Math.min(GRID_Y + this.gridRows * CELL_H - 14, a.y));
          a.row = Math.max(0, Math.min(this.gridRows - 1, Math.floor((a.y - GRID_Y) / CELL_H)));
        } else {
          // Classic 1D/5-row ally movement (Defense / 1v1 PvP / Siege / Trial) — now obeys full RTS mouse+keyboard orders!
          const cMode = a.cmdMode ?? 'auto';
          const interceptEnemy =
            interceptRange > 0
              ? this.enemies.find((e) => e.hp > 0 && Math.hypot(e.x - a.x, e.y - a.y) <= interceptRange)
              : undefined;

          if (cMode === 'move') {
            if (this.steerUnitTowardPoint(a, a.cmdTargetX ?? a.x, a.cmdTargetY ?? a.y, spd, dt, 10)) {
              a.cmdMode = 'hold';
              a.cmdTargetX = a.x;
              a.cmdTargetY = a.y;
            }
          } else if (cMode === 'hold') {
            a.holdingLine = true;
            const nearby = this.enemies.find((e) => e.hp > 0 && Math.hypot(e.x - a.x, e.y - a.y) <= 95);
            if (nearby) {
              if (this.steerUnitTowardPoint(a, nearby.x, nearby.y, spd, dt, 34)) {
                this.faceCombatTarget(aFace, nearby.x);
              }
            } else {
              const hx = a.cmdTargetX ?? a.x;
              const hy = a.cmdTargetY ?? a.y;
              if (Math.hypot(hx - a.x, hy - a.y) > 12) {
                this.steerUnitTowardPoint(a, hx, hy, spd, dt, 12);
              } else {
                aFace.facing = 1;
                if (a.hp < a.maxHp) a.hp = Math.min(a.maxHp, a.hp + 4 * dt);
              }
            }
          } else if (cMode === 'attack_target') {
            let tgt: { x: number; y: number } | null = null;
            if (a.cmdTargetKind === 'enemy' && a.cmdTargetUid !== undefined) {
              tgt = this.enemies.find((e) => e.uid === a.cmdTargetUid && e.hp > 0) ?? null;
            } else if (a.cmdTargetKind === 'rival_hero' && a.cmdTargetUid !== undefined) {
              tgt = this.rivalHeroes.find((rh) => rh.uid === a.cmdTargetUid && rh.hp > 0) ?? null;
            } else if (a.cmdTargetKind === 'rival_building' && a.cmdTargetUid !== undefined) {
              tgt = this.rivalBuildings.find((rb) => rb.uid === a.cmdTargetUid && rb.hp > 0) ?? null;
            } else if (a.cmdTargetKind === 'enemy_citadel' && this.enemyFortressHp > 0) {
              tgt = { x: this.enemyFortressX - 20, y: a.y };
            }
            if (!tgt) {
              a.cmdMode = 'attack_move';
              a.cmdTargetUid = undefined;
              a.cmdTargetKind = undefined;
            } else {
              a.cmdTargetX = tgt.x;
              a.cmdTargetY = tgt.y;
              if (this.steerUnitTowardPoint(a, tgt.x, tgt.y, spd, dt, 34)) {
                this.faceCombatTarget(aFace, tgt.x);
              }
            }
          } else if (cMode === 'defend_base') {
            const defX = GRID_X + 2.2 * CELL_W;
            const defY = STAGE_H / 2;
            let invader: EnemyInstance | null = null;
            let bestInvD = 390;
            for (const e of this.enemies) {
              if (e.hp <= 0) continue;
              const dBase = Math.hypot(e.x - defX, e.y - defY);
              if (dBase < bestInvD) {
                bestInvD = dBase;
                invader = e;
              }
            }
            if (invader) {
              if (this.steerUnitTowardPoint(a, invader.x, invader.y, spd, dt, 34)) {
                this.faceCombatTarget(aFace, invader.x);
              }
            } else {
              const gx = a.cmdTargetX ?? defX;
              const gy = a.cmdTargetY ?? defY;
              if (this.steerUnitTowardPoint(a, gx, gy, spd, dt, 14)) {
                a.holdingLine = true;
                aFace.facing = 1;
                if (a.hp < a.maxHp) a.hp = Math.min(a.maxHp, a.hp + 4 * dt);
              }
            }
          } else if (cMode === 'attack_move') {
            const nearby = this.enemies.find((e) => e.hp > 0 && Math.hypot(e.x - a.x, e.y - a.y) <= 175);
            if (nearby) {
              if (this.steerUnitTowardPoint(a, nearby.x, nearby.y, spd, dt, 34)) {
                this.faceCombatTarget(aFace, nearby.x);
              }
            } else if (this.steerUnitTowardPoint(a, a.cmdTargetX ?? a.x, a.cmdTargetY ?? a.y, spd, dt, 14)) {
              a.cmdMode = 'hold';
              a.cmdTargetX = a.x;
              a.cmdTargetY = a.y;
            }
          } else if (interceptEnemy) {
            if (this.steerUnitTowardPoint(a, interceptEnemy.x, interceptEnemy.y, spd, dt, 4)) {
              this.faceCombatTarget(aFace, interceptEnemy.x);
            }
          } else if (obeyClassOrder && a.kind === 'cavalry' && cavOrder === 'rally') {
            const rallyPos = this.cellCenter(cavSt.rallyRow, cavSt.rallyCol);
            const slot = (a.uid % 5) - 2;
            const tx = Math.max(GRID_X + 24, rallyPos.x - Math.abs(slot) * 11);
            const ty = Math.max(
              GRID_Y + 22,
              Math.min(GRID_Y + this.gridRows * CELL_H - 22, rallyPos.y + slot * 16)
            );
            if (this.steerUnitTowardPoint(a, tx, ty, spd, dt, 14)) {
              aFace.facing = 1;
              if (a.hp < a.maxHp) a.hp = Math.min(a.maxHp, a.hp + 3 * dt);
            }
          } else if (obeyClassOrder && a.kind === 'cavalry' && cavOrder === 'retreat') {
            const safeRetreat = this.findNearestPassableCell(cavSt.rallyRow, 3, 1, 5);
            const rallyPos = this.cellCenter(safeRetreat.row, safeRetreat.col);
            const slot = (a.uid % 5) - 2;
            const tx = rallyPos.x - Math.abs(slot) * 10;
            const ty = Math.max(
              GRID_Y + 22,
              Math.min(GRID_Y + this.gridRows * CELL_H - 22, rallyPos.y + slot * 14)
            );
            if (this.steerUnitTowardPoint(a, tx, ty, spd, dt, 12)) {
              aFace.facing = 1;
              if (a.hp < a.maxHp) a.hp = Math.min(a.maxHp, a.hp + 3 * dt);
            }
          } else if (obeyClassOrder && a.kind === 'cavalry' && cavOrder === 'flank') {
            let desiredRow = this.resolveBestFlankRow();
            a.targetRow = desiredRow;
            const aheadX = a.x + CELL_W * 0.65;
            const aheadCol = Math.max(0, Math.min(this.gridCols - 1, Math.floor((aheadX - GRID_X) / CELL_W)));
            if (
              this.troopConfigs.cavalry.autoAvoidWater &&
              this.isUnbridgedWaterTile(this.tiles[a.row]?.[aheadCol])
            ) {
              const candidates = [a.row - 1, a.row + 1].filter(
                (r) =>
                  r >= 0 &&
                  r < this.gridRows &&
                  this.isCellPassableForGround(r, aheadCol) &&
                  !this.isUnbridgedWaterTile(this.tiles[r]?.[aheadCol])
              );
              if (candidates.length > 0) {
                candidates.sort((r1, r2) => Math.abs(r1 - desiredRow) - Math.abs(r2 - desiredRow));
                desiredRow = candidates[0];
              }
            }
            const jitter = ((a.uid % 3) - 1) * 10;
            this.steerAroundImpassable(
              a,
              spd * dt,
              1,
              Math.max(105, Math.min(135, spd * 0.95)),
              dt,
              desiredRow,
              jitter
            );
            a.x = Math.min(this.enemyFortressX - 18, a.x);
          } else if (obeyClassOrder && a.kind !== 'cavalry' && infOrder === 'hold') {
            const rallyPos = this.cellCenter(infSt.rallyRow, infSt.rallyCol);
            const rallyX = rallyPos.x + ((a.uid % 3) - 1) * 10;
            const holdRow = Math.abs(a.row - infSt.rallyRow) <= 1 ? infSt.rallyRow : a.row;
            const safeHold = this.findNearestPassableCell(holdRow, infSt.rallyCol, 1, this.getPlayerBuildMaxCol());
            const tx = safeHold.col === infSt.rallyCol ? rallyX : this.cellCenter(safeHold.row, safeHold.col).x;
            const ty =
              GRID_Y + safeHold.row * CELL_H + CELL_H / 2 + ((a.uid % 3) - 1) * 16;
            if (this.steerUnitTowardPoint(a, tx, ty, spd, dt, 16)) {
              aFace.facing = 1;
              if (a.hp < a.maxHp) a.hp = Math.min(a.maxHp, a.hp + 4 * dt);
            }
          } else if (obeyClassOrder && a.kind !== 'cavalry' && infOrder === 'rally') {
            const rallyPos = this.cellCenter(infSt.rallyRow, infSt.rallyCol);
            const colIdx = a.uid % 2;
            const rowIdx = Math.floor((a.uid % 6) / 2) - 1;
            const tx = Math.max(GRID_X + 24, rallyPos.x - colIdx * 20);
            const ty = Math.max(
              GRID_Y + 22,
              Math.min(GRID_Y + this.gridRows * CELL_H - 22, rallyPos.y + rowIdx * 24)
            );
            if (this.steerUnitTowardPoint(a, tx, ty, spd, dt, 14)) {
              a.holdingLine = true;
              aFace.facing = 1;
              if (a.hp < a.maxHp) {
                a.hp = Math.min(a.maxHp, a.hp + 4 * dt);
              }
            }
          } else if (obeyClassOrder && a.kind !== 'cavalry' && infOrder === 'retreat') {
            const safeRetreat = this.findNearestPassableCell(a.row, 3, 1, 5);
            const retreatPos = this.cellCenter(safeRetreat.row, safeRetreat.col);
            const tx = retreatPos.x + ((a.uid % 3) - 1) * 12;
            const ty = retreatPos.y + ((a.uid % 3) - 1) * 10;
            if (this.steerUnitTowardPoint(a, tx, ty, spd, dt, 14)) {
              aFace.facing = 1;
              if (a.hp < a.maxHp) a.hp = Math.min(a.maxHp, a.hp + 4 * dt);
            }
          } else {
            const jitter = ((a.uid % 3) - 1) * 8;
            this.steerAroundImpassable(
              a,
              spd * dt,
              1,
              Math.max(96, Math.min(135, spd * 1.15)),
              dt,
              undefined,
              jitter
            );
            a.x = Math.min(this.enemyFortressX - 18, a.x);
          }

          // Sync lane row cleanly after any movement
          a.y = Math.max(GRID_Y + 16, Math.min(GRID_Y + this.gridRows * CELL_H - 16, a.y));
          a.row = Math.max(0, Math.min(this.gridRows - 1, Math.floor((a.y - GRID_Y) / CELL_H)));
        }
      }
    }
  }

  private triggerBarricadeThornsBlast(b: BuildingInstance, onBreak: boolean): void {
    const radius = 135;
    const dmg = 75 + b.level * 22;
    this.vfx.addWave(b.x, b.y, radius, '#ff9f43', 0.4);
    this.vfx.burst(b.x, b.y, '#ffbe76', 14, 130, 3.8);
    this.vfx.triggerShake(3.0, 0.16);
    this.vfx.addText(b.x, b.y - 30, onBreak ? '💥 铁蒺破阵爆!' : '⚡ 铁蒺反爆!', '#ff9f43', 14);
    sound.playExplosion();
    for (const e of this.enemies) {
      if (e.hp > 0 && Math.hypot(e.x - b.x, e.y - b.y) <= radius) {
        e.stunTimer = Math.max(e.stunTimer, 1.1);
        if (e.kind === 'fire_sapper') {
          this.tryDefuseFireSapper(e);
        }
        this.tryInterruptChargingBoss(e, '铁蒺破招');
        this.damageEnemy(e, dmg, true, undefined, '#ff9f43', undefined, 'physical', true);
      }
    }
  }

  private updateEnemies(dt: number): void {
    const shuiyanActive = this.isComboPassiveActive('shuiyan');
    const blockLoad = new Map<number, number>();

    // Collect live non-stunned Banner Bearers (`战旗号令兵`, 170px speed +18% & atk +20% aura) with zero per-frame allocation
    this.activeBannerBearers.length = 0;
    this.bannerAuraPulseAccum += dt;
    const emitBannerPulse = this.bannerAuraPulseAccum >= 0.9;
    if (emitBannerPulse) this.bannerAuraPulseAccum = 0;
    for (const cand of this.enemies) {
      if (cand.hp > 0 && cand.kind === 'banner_bearer' && cand.stunTimer <= 0) {
        this.activeBannerBearers.push({ x: cand.x, y: cand.y, uid: cand.uid });
        if (emitBannerPulse) {
          this.vfx.addWave(cand.x, cand.y, 170, 'rgba(255, 209, 102, 0.45)', 0.42);
        }
      }
    }

    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.shieldTimer && e.shieldTimer > 0) e.shieldTimer = Math.max(0, e.shieldTimer - dt);
      if (e.chargeBuffTimer && e.chargeBuffTimer > 0) e.chargeBuffTimer = Math.max(0, e.chargeBuffTimer - dt);
      if (e.stunImmuneTimer && e.stunImmuneTimer > 0) {
        e.stunImmuneTimer = Math.max(0, e.stunImmuneTimer - dt);
        e.stunTimer = 0;
      }
      if (e.stunTimer > 0) e.stunTimer = Math.max(0, e.stunTimer - dt);
      if (e.attackAnim && e.attackAnim > 0) e.attackAnim = Math.max(0, e.attackAnim - dt);

      // Banner Bearer aura check (170px radius -> +18% speed & +20% atk)
      let bannerBuffed = false;
      for (let bi = 0; bi < this.activeBannerBearers.length; bi++) {
        const bb = this.activeBannerBearers[bi];
        if (bb.uid !== e.uid && Math.hypot(e.x - bb.x, e.y - bb.y) <= 170) {
          bannerBuffed = true;
          break;
        }
      }
      (e as EnemyInstance & { bannerBuffed?: boolean }).bannerBuffed = bannerBuffed;
      const bannerAtkMult = bannerBuffed ? 1.2 : 1.0;
      const bannerSpeedMult = bannerBuffed ? 1.18 : 1.0;

      // Status decay & fire DoT
      for (const key of Object.keys(e.statuses) as Array<keyof typeof e.statuses>) {
        if (e.statuses[key] > 0) {
          e.statuses[key] = Math.max(0, e.statuses[key] - dt);
        }
      }
      if (e.statuses.fire > 0) {
        e.hp -= 16 * dt;
        if (e.hp <= 0) {
          this.onEnemyKilled(e);
          continue;
        }
      }

      // Shallow water terrain effect (bridges keep ground troops dry & at full plain speed; flying units soar above!)
      const isFlyingEnemyUnit = Boolean(e.isFlying || e.kind === 'enemy_sky_kite');
      const cell = this.worldToCell(e.x, e.y);
      const eTile = cell ? this.tiles[cell.row]?.[cell.col] : undefined;
      const isNavalShip = e.kind === 'boss_caocao_ship' && !e.isLandVariant;
      const inWater = isFlyingEnemyUnit
        ? false
        : isNavalShip
        ? eTile?.terrain === 'water'
        : this.isUnbridgedWaterTile(eTile);
      if (inWater && e.statuses.water < 0.85) {
        this.applyStatus(e, 'water', 2.5);
      }
      if (e.kind === 'fire_sapper' && (e.stunTimer > 0 || e.statuses.water > 0)) {
        this.tryDefuseFireSapper(e);
      }

      // Boss Telegraphed Signature Skill Charge & Tactical Counter-Interrupt!
      if (e.isBoss) {
        if (e.bossChargeTimer && e.bossChargeTimer > 0) {
          if (e.stunTimer > 0 || e.statuses.armorBreak > 0 || e.statuses.charm > 0) {
            this.tryInterruptChargingBoss(e, '控场破招');
          } else {
            e.bossChargeTimer -= dt;
            if (e.bossChargeTimer <= 0) {
              this.executeBossSignatureSkill(e);
            }
          }
          continue; // Boss holds stance while telegraphing signature skill!
        } else if (e.stunTimer <= 0) {
          e.bossSkillTimer -= dt;
          if (e.bossSkillTimer <= 0) {
            const spec = getBossChargeSkillSpec(e.kind);
            e.bossChargeTimer = spec.chargeSec;
            e.bossChargeMax = spec.chargeSec;
            e.bossChargeSkillName = spec.name;
            this.vfx.addWave(e.x, e.y, 72, spec.color, 0.42);
            this.vfx.addText(e.x, e.y - 44, `⚠ 蓄力【${spec.name}】! 可打断`, '#ff8585', 15);
            sound.playDrum();
            this.showToast(`⚠ 【${e.name}】正在蓄力【${spec.name}】！用眩晕/破甲/大招/炮火可破招打断！`, 2.5);
          }
        }
      }

      if (e.stunTimer > 0) continue;

      // Waterborne Battleship Shoreline Anchoring & Amphibious Disembarkation Physics
      if (e.kind === 'boss_caocao_ship' && !e.isLandVariant) {
        const bowAheadIsWater = this.isWaterAtWorld(e.row, e.x - 32);
        if (!bowAheadIsWater) {
          if (!e.anchoredAtShore) {
            e.anchoredAtShore = true;
            e.rangePx = Math.max(e.rangePx, 380);
            e.disembarkTimer = Math.min(e.disembarkTimer ?? 5.5, 2.0);
            this.vfx.addWave(e.x, e.y + 8, 66, '#8ee7ff', 0.45);
            this.vfx.addText(e.x, e.y - 38, '⚓ 抵岸抛锚 · 舰炮轰击!', '#ffe08a', 14);
            this.showToast('⚓ 【楼船曹操】抵岸抛锚，于江面炮击并派遣精兵抢滩！', 3.0);
            this.logEvent('boss', '⚓ 【楼船曹操】抵岸抛锚，开启远程舰炮轰击并持续派遣精兵抢滩登陆！');
          }
          e.disembarkTimer = (e.disembarkTimer ?? 5.5) - dt;
          if (e.disembarkTimer <= 0) {
            e.disembarkTimer = 5.5;
            if (this.enemies.length < 48) {
              const landX = e.x - 42;
              this.spawnDisembarkUnit('infantry', e.row, landX, e.y - 12);
              this.spawnDisembarkUnit('archer', e.row, landX + 6, e.y + 12);
              this.vfx.addWave(landX, e.y, 44, '#7ad8ff', 0.36);
              this.vfx.addText(landX, e.y - 26, '⚓ 精兵抢滩登陆!', '#a8ecff', 12);
            }
          }
        } else {
          e.anchoredAtShore = false;
        }
      }

      // Find blocker / target within rangePx (360° 2D in RTS Development Mode, same-row in classic modes)
      const rts2d = this.isRts2DMap();
      const eFace = e as EnemyInstance & { facing?: 1 | -1 };
      const weiPeaceful = rts2d && !this.isWeiHostile();

      // v3.6.0 Aerial Enemy Sky War Kite (`魏军火鸢`) Branch: flies over rivers/destroyed bridges/cliffs to bomb player bridges & camp!
      if (isFlyingEnemyUnit) {
        const flySpeed = e.speed * (e.statuses.wind > 0 ? 0.85 : 1) * (e.statuses.charm > 0 ? 0.35 : 1);
        const bombRange = Math.max(175, e.rangePx);
        e.attackTimer = Math.max(0, e.attackTimer - dt);

        if (weiPeaceful) {
          const orbitAng = this.elapsedTotal * 0.65 + (e.uid % 5) * 1.25;
          this.stepFlyingUnitToward(
            eFace,
            this.enemyCitadelPos.x + Math.cos(orbitAng) * 165,
            this.enemyCitadelPos.y + Math.sin(orbitAng) * 135,
            flySpeed,
            dt,
            20
          );
          continue;
        }

        // Priority bombing targets: intact bridges (for bridge-bomber kites), player buildings (1.6x), player units, sovereign, citadel
        let bombed = false;
        const charmAtkMult = e.statuses.charm > 0 ? 0.4 : 1;
        const hitBaseDmg = Math.max(1, Math.round(e.atk * charmAtkMult));
        let targetBridge: BridgeInstance | null = null;
        if (rts2d && this.bridges.length > 0) {
          let bestBrD = bombRange;
          for (const br of this.bridges) {
            if (br.state !== 'intact' && br.state !== 'damaged' && !(br.state === 'repairing' && br.repairingSide === 'player')) continue;
            const d = Math.hypot(br.x - e.x, br.y - e.y);
            if (d <= bestBrD) {
              bestBrD = d;
              targetBridge = br;
            }
          }
        }
        const nearBld = this.buildings.find((b) => b.hp > 0 && Math.hypot(b.x - e.x, b.y - e.y) <= bombRange);
        const nearHero = !nearBld
          ? this.heroes.find((h) => h.hp > 0 && Math.hypot(h.x - e.x, h.y - e.y) <= bombRange)
          : undefined;
        const nearAlly = !nearBld && !nearHero
          ? this.allies.find((a) => a.hp > 0 && Math.hypot(a.x - e.x, a.y - e.y) <= bombRange)
          : undefined;
        const nearSov =
          rts2d &&
          this.playerSovereign &&
          this.playerSovereign.status !== 'captured' &&
          Math.hypot(this.playerSovereign.x - e.x, this.playerSovereign.y - e.y) <= bombRange;
        const nearCit =
          this.ownHp > 0 &&
          (rts2d
            ? Math.hypot(this.playerCitadelPos.x - e.x, this.playerCitadelPos.y - e.y) <= bombRange
            : e.x <= PLAYER_CITADEL_X + bombRange);

        if (targetBridge && (e.uid % 2 === 0 || (!nearBld && !nearHero && !nearSov && !nearCit))) {
          this.faceCombatTarget(eFace, targetBridge.x);
          bombed = true;
          if (e.attackTimer <= 0) {
            e.attackTimer = e.attackInterval;
            e.attackAnim = 0.42;
            this.damageBridge(targetBridge.id, Math.round(hitBaseDmg * 1.6), 'enemy');
            this.vfx.addWave(targetBridge.x, targetBridge.y, 62, '#ff595e', 0.32);
            this.vfx.burst(targetBridge.x, targetBridge.y, '#ff7722', 8, 85, 3.0);
          }
        } else if (nearBld || nearHero || nearAlly || nearSov || nearCit) {
          const tx = nearBld
            ? nearBld.x
            : nearHero
            ? nearHero.x
            : nearAlly
            ? nearAlly.x
            : nearSov
            ? this.playerSovereign!.x
            : this.playerCitadelPos.x;
          const ty = nearBld
            ? nearBld.y
            : nearHero
            ? nearHero.y
            : nearAlly
            ? nearAlly.y
            : nearSov
            ? this.playerSovereign!.y
            : this.playerCitadelPos.y;
          this.faceCombatTarget(eFace, tx);
          bombed = true;
          if (e.attackTimer <= 0) {
            e.attackTimer = e.attackInterval;
            e.attackAnim = 0.42;
            this.vfx.addWave(tx, ty, 58, '#ff595e', 0.3);
            this.vfx.burst(tx, ty, '#ff7722', 8, 85, 3.0);
            if (nearBld) {
              nearBld.hp -= Math.round(hitBaseDmg * 1.6);
              nearBld.hitFlash = 0.16;
            } else if (nearHero) {
              this.damageHero(nearHero, hitBaseDmg, e);
            } else if (nearAlly) {
              this.damageAllyUnit(nearAlly, hitBaseDmg);
            } else if (nearSov && this.playerSovereign) {
              this.damageSovereign(this.playerSovereign, hitBaseDmg, e.x);
            } else if (nearCit) {
              if (rts2d) {
                this.damagePlayerCitadel2D(Math.max(1, Math.round(hitBaseDmg * 1.35 * this.getSiegeWallArmorMult())));
              } else {
                this.ownHp = Math.max(0, this.ownHp - Math.max(1, Math.round(hitBaseDmg * this.getSiegeWallArmorMult())));
              }
            }
          }
        }

        if (!bombed) {
          let destX = this.playerCitadelPos.x;
          let destY = this.playerCitadelPos.y;
          if (rts2d && this.ownHp <= 0 && this.playerSovereign && this.playerSovereign.status !== 'captured') {
            destX = this.playerSovereign.x;
            destY = this.playerSovereign.y;
          } else if (rts2d && e.uid % 2 === 0) {
            const intactBr = this.bridges.find((b) => b.state === 'intact' || b.state === 'damaged');
            if (intactBr) {
              destX = intactBr.x;
              destY = intactBr.y;
            }
          }
          this.stepFlyingUnitToward(eFace, destX, destY, flySpeed, dt, bombRange * 0.72);
        }
        continue;
      }

      const eTerrain =
        !isNavalShip && eTile?.hasBridge ? 'plain' : eTile?.terrain ?? 'plain';
      const target = weiPeaceful ? null : this.findEnemyTarget(e, blockLoad);
      const canHitPlayerSov = Boolean(
        rts2d &&
          !weiPeaceful &&
          !target &&
          this.playerSovereign &&
          this.playerSovereign.status !== 'captured' &&
          Math.hypot(this.playerSovereign.x - e.x, this.playerSovereign.y - e.y) <=
            Math.max(e.rangePx, 62)
      );
      if (target) {
        e.blockedByUid = target.unit.uid;
        this.faceCombatTarget(eFace, target.unit.x);
        const cavWaterAtkSpd = e.kind === 'cavalry' && eTerrain === 'water' ? 0.55 : 1;
        e.attackTimer -= dt * cavWaterAtkSpd;
        if (e.attackTimer <= 0) {
          e.attackTimer = e.attackInterval;
          e.attackAnim = 0.4;
          if (e.kind === 'archer' || e.kind === 'boss_caocao_ship') {
            if (target.kind === 'ally' && (target.unit.isFlying || target.unit.kind === 'sky_kite')) {
              this.playAntiAirSfxThrottled();
            }
            const charmAtkMult = e.statuses.charm > 0 ? 0.4 : 1;
            const aimAng = rts2d
              ? Math.atan2(target.unit.y - e.y, target.unit.x - e.x)
              : Math.PI;
            this.spawnProjectile({
              uid: this.nextUid++,
              fromEnemy: true,
              kind: 'arrow',
              row: e.row,
              x: rts2d ? e.x + Math.cos(aimAng) * 16 : e.x - 16,
              y: rts2d ? e.y - 8 + Math.sin(aimAng) * 10 : e.y - 8,
              vx: rts2d ? Math.cos(aimAng) * 420 : -420,
              vy: rts2d ? Math.sin(aimAng) * 420 : 0,
              dmg: Math.max(1, Math.round(e.atk * charmAtkMult * bannerAtkMult)),
              splashRadius: 0,
              pierce: 1,
              siegeMult: 1,
              life: e.anchoredAtShore ? 1.8 : 1.4,
              color: e.anchoredAtShore ? '#ffb347' : '#ff7070'
            });
          } else {
            this.applyEnemyMeleeHit(e, target, eTerrain, bannerAtkMult);
          }
        }
      } else if (canHitPlayerSov && this.playerSovereign) {
        e.blockedByUid = this.playerSovereign.uid;
        this.faceCombatTarget(eFace, this.playerSovereign.x);
        const cavWaterAtkSpd = e.kind === 'cavalry' && eTerrain === 'water' ? 0.55 : 1;
        e.attackTimer -= dt * cavWaterAtkSpd;
        if (e.attackTimer <= 0) {
          e.attackTimer = e.attackInterval;
          e.attackAnim = 0.4;
          const charmAtkMult = e.statuses.charm > 0 ? 0.4 : 1;
          this.damageSovereign(
            this.playerSovereign,
            Math.max(1, Math.round(e.atk * charmAtkMult * bannerAtkMult)),
            e.x
          );
        }
      } else {
        e.blockedByUid = null;
        // Anchored waterborne ship holds strictly at the shoreline — never sails onto dry land!
        if (e.kind === 'boss_caocao_ship' && !e.isLandVariant && e.anchoredAtShore) {
          eFace.facing = -1;
          continue;
        }
        // March with real Terrain x Unit speed modifiers + Stage Strategy Flank & Charge + Banner Bearer aura
        let speedMult = bannerSpeedMult;
        if (this.siegeGuqinSlowTimer > 0) speedMult *= 0.45;
        if (e.chargeBuffTimer && e.chargeBuffTimer > 0) speedMult *= 1.28;
        if (e.statuses.water > 0) speedMult *= shuiyanActive ? 0.55 : 0.72;
        if (e.statuses.wind > 0) speedMult *= 0.85;
        if (e.statuses.charm > 0) speedMult *= 0.25;
        // Lv.4 Barricade (金汤八卦垒) nearby enemy slow aura (-30%)
        for (const b of this.buildings) {
          if (b.defId === 'barricade' && b.level >= 4) {
            const bSpec = getBuildingTierSpec('barricade', b.level);
            const rad = (bSpec.auraRadiusTiles ?? 1.5) * CELL_W;
            if (bSpec.slowPct && Math.hypot(b.x - e.x, b.y - e.y) <= rad) {
              speedMult *= 1 - bSpec.slowPct;
              break;
            }
          }
        }
        if (e.kind === 'cavalry') {
          if (eTerrain === 'water') {
            speedMult *= 0.35;
            const lastBog = this.waterBogTextTimers.get(e.uid) ?? -10;
            if (this.elapsedTotal - lastBog >= 3.5) {
              this.waterBogTextTimers.set(e.uid, this.elapsedTotal);
              this.vfx.addText(e.x, e.y - 30, '🐎 涉水受阻!', '#7ad8ff', 11);
            }
          } else if (eTerrain === 'plain') {
            speedMult *= 1.25;
          } else if (eTerrain === 'grass_oil') {
            speedMult *= 0.8;
          }
        } else if (e.kind === 'ram' && eTerrain === 'water') {
          speedMult *= 0.55;
        } else if (inWater) {
          speedMult *= 0.85;
        }

        if (this.stormRaidBuffSec > 0) speedMult *= 0.75;
        const stepPx = e.speed * speedMult * dt;

        if (rts2d) {
          // True 2D Dijkstra Pathfinding & Symmetric Fog Garrison / Outpost Patrol / Assault AI
          const aiHoldingBeforeAssault = weiPeaceful || !this.aiDiscoveredPlayerBase || this.aiMusterCountdownSec > 0;
          const effectiveRole: EnemyAiRole = weiPeaceful
            ? 'garrison'
            : e.aiRole ?? (aiHoldingBeforeAssault ? 'garrison' : 'assault');
          let goalX =
            this.ownHp <= 0 && this.playerSovereign && this.playerSovereign.status !== 'captured'
              ? this.playerSovereign.x
              : this.playerCitadelPos.x;
          let goalY =
            this.ownHp <= 0 && this.playerSovereign && this.playerSovereign.status !== 'captured'
              ? this.playerSovereign.y
              : this.playerCitadelPos.y;
          let arriveDist = 10;

          let pursuingCombatTarget = false;
          const enemyHomeAnchor =
            this.enemySovereign && this.enemySovereign.status !== 'captured'
              ? { x: this.enemySovereign.x, y: this.enemySovereign.y }
              : this.enemyCitadelPos;
          const rescueRecallRadius = this.enemySovereignRescueActive ? 920 : 500;

          if (
            (this.enemySovereignRescueActive || this.rivalBaseUnderAttackTimer > 0) &&
            Math.hypot(e.x - enemyHomeAnchor.x, e.y - enemyHomeAnchor.y) <= rescueRecallRadius
          ) {
            // Pull nearby defenders back to rescue Enemy Sovereign (`回师护驾`) or intercept camp raiders!
            let closestRaider: { x: number; y: number } | null = null;
            let bestRaiderD = this.enemySovereignRescueActive ? 540 : 460;
            for (const h of this.heroes) {
              if (h.hp <= 0) continue;
              const d = Math.hypot(h.x - enemyHomeAnchor.x, h.y - enemyHomeAnchor.y);
              if (d < bestRaiderD) {
                bestRaiderD = d;
                closestRaider = h;
              }
            }
            for (const a of this.allies) {
              if (a.hp <= 0) continue;
              const d = Math.hypot(a.x - enemyHomeAnchor.x, a.y - enemyHomeAnchor.y);
              if (d < bestRaiderD) {
                bestRaiderD = d;
                closestRaider = a;
              }
            }
            if (closestRaider) {
              goalX = closestRaider.x;
              goalY = closestRaider.y;
              pursuingCombatTarget = true;
            } else {
              goalX = enemyHomeAnchor.x;
              goalY = enemyHomeAnchor.y;
            }
          } else if (effectiveRole === 'garrison' || (aiHoldingBeforeAssault && effectiveRole === 'patrol')) {
            // Symmetric fog rule: camp garrisons & pre-discovery outpost patrols NEVER march toward hidden playerCitadelPos!
            const isGarrison = effectiveRole === 'garrison';
            if (e.patrolTargetX === undefined || e.patrolTargetY === undefined) {
              if (isGarrison) {
                const ang = (e.uid * 1.9) % (Math.PI * 2);
                const rad = 165 + (e.uid % 3) * 45;
                const pt = this.clampPointToPassableWorld(
                  this.enemyCitadelPos.x + Math.cos(ang) * rad,
                  this.enemyCitadelPos.y + Math.sin(ang) * rad
                );
                e.patrolTargetX = pt.x;
                e.patrolTargetY = pt.y;
              } else {
                const pt = this.pickAiPatrolOutpostPoint();
                e.patrolTargetX = pt.x;
                e.patrolTargetY = pt.y;
              }
            }
            const anchorX = isGarrison ? this.enemyCitadelPos.x : e.patrolTargetX;
            const anchorY = isGarrison ? this.enemyCitadelPos.y : e.patrolTargetY;
            const aggroRadius = isGarrison ? 220 : 200;
            const leashRadius = isGarrison ? 360 : 280;

            let aggro: { x: number; y: number } | null = null;
            let bestAggroD = aggroRadius;
            for (const h of this.heroes) {
              if (h.hp <= 0) continue;
              if (Math.hypot(h.x - anchorX, h.y - anchorY) > leashRadius) continue;
              const d = Math.hypot(h.x - e.x, h.y - e.y);
              if (d < bestAggroD) {
                bestAggroD = d;
                aggro = h;
              }
            }
            for (const a of this.allies) {
              if (a.hp <= 0) continue;
              if (Math.hypot(a.x - anchorX, a.y - anchorY) > leashRadius) continue;
              const d = Math.hypot(a.x - e.x, a.y - e.y);
              if (d < bestAggroD) {
                bestAggroD = d;
                aggro = a;
              }
            }
            for (const b of this.buildings) {
              if (b.hp <= 0) continue;
              if (Math.hypot(b.x - anchorX, b.y - anchorY) > leashRadius) continue;
              const d = Math.hypot(b.x - e.x, b.y - e.y);
              if (d < bestAggroD) {
                bestAggroD = d;
                aggro = b;
              }
            }

            if (aggro) {
              goalX = aggro.x;
              goalY = aggro.y;
              pursuingCombatTarget = true;
            } else if (isGarrison) {
              if (Math.hypot(e.patrolTargetX - e.x, e.patrolTargetY - e.y) <= 26) {
                const nextAng =
                  Math.atan2(e.patrolTargetY - this.enemyCitadelPos.y, e.patrolTargetX - this.enemyCitadelPos.x) +
                  1.15;
                const rad = 170 + ((e.uid + Math.floor(this.elapsedTotal)) % 3) * 45;
                const nextPt = this.clampPointToPassableWorld(
                  this.enemyCitadelPos.x + Math.cos(nextAng) * rad,
                  this.enemyCitadelPos.y + Math.sin(nextAng) * rad
                );
                e.patrolTargetX = nextPt.x;
                e.patrolTargetY = nextPt.y;
              }
              goalX = e.patrolTargetX;
              goalY = e.patrolTargetY;
              arriveDist = 14;
            } else {
              const orbitAng = this.elapsedTotal * 0.35 + (e.uid % 7) * 0.9;
              const patrolPt = this.clampPointToPassableWorld(
                e.patrolTargetX + Math.cos(orbitAng) * 76,
                e.patrolTargetY + Math.sin(orbitAng) * 70
              );
              goalX = patrolPt.x;
              goalY = patrolPt.y;
              arriveDist = 16;
            }
          } else {
            // Short 170px combat aggro toward nearby player troops/heroes/buildings (prioritizes wounded heroes <= 40% HP!)
            let aggro: { x: number; y: number } | null = null;
            let bestAggroScore = 170;
            for (const h of this.heroes) {
              if (h.hp <= 0) continue;
              const d = Math.hypot(h.x - e.x, h.y - e.y);
              if (d <= 190) {
                const woundedBonus = h.hp / Math.max(1, h.maxHp) <= AI_WOUNDED_HERO_HP_RATIO ? -115 : 0;
                const sc = d + woundedBonus;
                if (sc < bestAggroScore) {
                  bestAggroScore = sc;
                  aggro = h;
                }
              }
            }
            for (const a of this.allies) {
              if (a.hp <= 0) continue;
              const d = Math.hypot(a.x - e.x, a.y - e.y);
              if (d < bestAggroScore) {
                bestAggroScore = d;
                aggro = a;
              }
            }
            for (const b of this.buildings) {
              if (b.hp <= 0) continue;
              const d = Math.hypot(b.x - e.x, b.y - e.y);
              if (d < bestAggroScore) {
                bestAggroScore = d;
                aggro = b;
              }
            }
            if (aggro) {
              goalX = aggro.x;
              goalY = aggro.y;
              pursuingCombatTarget = true;
            }
          }

          if (this.stepUnitAlong2DPath(eFace, goalX, goalY, e.speed * speedMult, dt, arriveDist) && pursuingCombatTarget) {
            this.faceCombatTarget(eFace, goalX);
          }

          // If an AI patrol unit physically stumbles within <= 320px of playerCitadelPos at t >= 35s, trigger discovery!
          if (
            !this.aiDiscoveredPlayerBase &&
            effectiveRole === 'patrol' &&
            this.elapsedTotal >= 35 &&
            Math.hypot(e.x - this.playerCitadelPos.x, e.y - this.playerCitadelPos.y) <= 320
          ) {
            this.triggerAiDiscoveredPlayerBase();
          }

          // Reached Player Citadel in 2D space (once ownHp hits 0, enemies stay alive to capture exposed Player Sovereign!)
          if (
            this.ownHp > 0 &&
            Math.hypot(e.x - this.playerCitadelPos.x, e.y - this.playerCitadelPos.y) <= 78
          ) {
            const wallDmg = Math.max(1, Math.round(e.fortressDmg * this.getSiegeWallArmorMult()));
            this.vfx.triggerShake(6, 0.28);
            this.vfx.addText(
              this.playerCitadelPos.x,
              this.playerCitadelPos.y - 26,
              `主城 -${wallDmg}!`,
              '#ff4d4d',
              16
            );
            if (this.elapsedTotal - this.lastCitadelAlertSec >= 3.5) {
              this.lastCitadelAlertSec = this.elapsedTotal;
              this.addRadarPing(
                this.playerCitadelPos.x,
                this.playerCitadelPos.y,
                '#ff4757',
                '我军大营遇袭!'
              );
            }
            sound.playExplosion();
            e.hp = 0; // Consumed on breach
            this.damagePlayerCitadel2D(wallDmg);
          }
        } else {
          // Smooth lane-switching when executing Flank Cavalry / Pincer strategy
          let preferredSteerRow: number | undefined = undefined;
          if (e.flankTargetRow !== null && e.flankTargetRow !== undefined) {
            const targetY = GRID_Y + e.flankTargetRow * CELL_H + CELL_H / 2;
            const dy = targetY - e.y;
            if (Math.abs(dy) <= 8) {
              e.flankTargetRow = null;
            } else {
              preferredSteerRow = e.flankTargetRow;
            }
          }

          if (isNavalShip) {
            // Waterborne flagship sails straight down its river channel
            e.x -= stepPx;
            eFace.facing = -1;
          } else {
            // Smart Terrain-Following Steering: smoothly curves around carved cliffs, deep water bays, ravines & mountain crags!
            const steerSpd = Math.max(90, Math.min(132, Math.max(e.speed * speedMult * 1.45, 92)));
            this.steerAroundImpassable(e, stepPx, -1, steerSpd, dt, preferredSteerRow);
          }

          // Reached Player Citadel
          if (e.x <= PLAYER_CITADEL_X) {
            if (this.reviveInvulnTimer > 0) {
              e.x = Math.min(this.enemyFortressX - 24, PLAYER_CITADEL_X + 120);
              e.stunTimer = Math.max(e.stunTimer, 0.8);
              this.vfx.addText(PLAYER_CITADEL_X + 24, e.y - 20, '🛡 复苏护盾格挡!', '#ffd166', 14);
              continue;
            }
            const wallDmg = Math.max(1, Math.round(e.fortressDmg * this.getSiegeWallArmorMult()));
            this.ownHp = Math.max(0, this.ownHp - wallDmg);
            this.vfx.triggerShake(6, 0.28);
            this.vfx.addText(PLAYER_CITADEL_X + 20, e.y - 20, `主城 -${wallDmg}!`, '#ff4d4d', 16);
            if (this.elapsedTotal - this.lastCitadelAlertSec >= 3.5) {
              this.lastCitadelAlertSec = this.elapsedTotal;
              this.addRadarPing(PLAYER_CITADEL_X + 16, e.y, '#ff4757', `主城第${e.row + 1}路遇袭!`);
            }
            sound.playExplosion();
            e.hp = 0; // Consumed on breach
            if (this.ownHp <= 0) {
              this.loseGame();
            }
          }
        }
      }
    }
  }

  private getUnitBlockCap(kind: 'hero' | 'building' | 'ally', unit: HeroInstance | BuildingInstance | AllyUnit): number {
    if (kind === 'hero') {
      const h = unit as HeroInstance;
      const base = HERO_DEFS[h.defId].blockCount + (h.gearBonusBlock ?? 0);
      return h.stance === 'guard' && base >= 2 ? base + 1 : base;
    }
    if (kind === 'building') {
      const b = unit as BuildingInstance;
      return b.defId === 'barricade' ? 3 : 2;
    }
    const a = unit as AllyUnit;
    return a.kind === 'footman' ? 1 : 2;
  }

  private findEnemyTarget(
    e: EnemyInstance,
    blockLoad: Map<number, number>
  ):
    | { kind: 'hero'; unit: HeroInstance }
    | { kind: 'building'; unit: BuildingInstance }
    | { kind: 'ally'; unit: AllyUnit }
    | null {
    const rts2d = this.isRts2DMap();
    const isRangedEnemy = e.rangePx > 60;
    const meleeReach = rts2d ? Math.max(e.rangePx, 48) : e.rangePx;
    const hasSlot = (kind: 'hero' | 'building' | 'ally', u: HeroInstance | BuildingInstance | AllyUnit): boolean => {
      if (isRangedEnemy) return true;
      const used = blockLoad.get(u.uid) ?? 0;
      return used < this.getUnitBlockCap(kind, u);
    };

    let bestHero: HeroInstance | null = null;
    let bestHeroDist = meleeReach;
    let bestHeroScore = Infinity;
    for (const h of this.heroes) {
      if (h.hp <= 0 || !hasSlot('hero', h)) continue;
      if (!rts2d && h.row !== e.row) continue;
      // Units perched on mountain cliff ledges are immune to melee enemies!
      const hTile = rts2d ? this.tiles[h.row]?.[h.col] : this.tiles[h.homeRow]?.[h.homeCol];
      if (!isRangedEnemy && hTile?.terrain === 'mountain') continue;
      const dist = rts2d ? Math.hypot(e.x - h.x, e.y - h.y) : e.x - h.x;
      if ((rts2d || dist >= -24) && dist <= meleeReach) {
        const woundedBias = h.hp / Math.max(1, h.maxHp) <= AI_WOUNDED_HERO_HP_RATIO ? -140 : 0;
        const sc = dist + woundedBias;
        if (sc < bestHeroScore) {
          bestHeroScore = sc;
          bestHeroDist = dist;
          bestHero = h;
        }
      }
    }

    let bestAlly: AllyUnit | null = null;
    let bestAllyDist = meleeReach;
    for (const a of this.allies) {
      if (a.hp <= 0 || !hasSlot('ally', a)) continue;
      if (!isRangedEnemy && (a.isFlying || a.kind === 'sky_kite')) continue;
      if (!rts2d && a.row !== e.row) continue;
      const dist = rts2d ? Math.hypot(e.x - a.x, e.y - a.y) : e.x - a.x;
      if ((rts2d || dist >= -20) && dist <= bestAllyDist) {
        bestAllyDist = dist;
        bestAlly = a;
      }
    }

    let bestBld: BuildingInstance | null = null;
    let bestBldDist = rts2d ? Math.max(meleeReach, 56) : e.rangePx;
    for (const b of this.buildings) {
      if (b.hp <= 0 || !hasSlot('building', b)) continue;
      if (!rts2d && b.row !== e.row) continue;
      if (!isRangedEnemy && this.tiles[b.row]?.[b.col]?.terrain === 'mountain') continue;
      const dist = rts2d ? Math.hypot(e.x - b.x, e.y - b.y) : e.x - b.x;
      if ((rts2d || dist >= -24) && dist <= bestBldDist) {
        bestBldDist = dist;
        bestBld = b;
      }
    }

    let chosen:
      | { kind: 'hero'; unit: HeroInstance }
      | { kind: 'building'; unit: BuildingInstance }
      | { kind: 'ally'; unit: AllyUnit }
      | null = null;
    let chosenDist = Infinity;
    if (bestHero && bestHeroScore < chosenDist) {
      chosenDist = bestHeroScore;
      chosen = { kind: 'hero', unit: bestHero };
    }
    if (bestAlly && bestAllyDist < chosenDist) {
      chosenDist = bestAllyDist;
      chosen = { kind: 'ally', unit: bestAlly };
    }
    if (bestBld && bestBldDist < chosenDist) {
      chosen = { kind: 'building', unit: bestBld };
    }
    // Keep hero dist referenced cleanly for type checkers
    void bestHeroDist;
    if (chosen && !isRangedEnemy) {
      blockLoad.set(chosen.unit.uid, (blockLoad.get(chosen.unit.uid) ?? 0) + 1);
    }
    return chosen;
  }

  private applyEnemyMeleeHit(
    e: EnemyInstance,
    target: { kind: 'hero'; unit: HeroInstance } | { kind: 'building'; unit: BuildingInstance } | { kind: 'ally'; unit: AllyUnit },
    eTerrain: string = 'plain',
    bannerAtkMult = 1.0
  ): void {
    // Specialist Enemy: `fire_sapper` slamming into a Barricade/building detonates unless stunned/water-doused!
    if (e.kind === 'fire_sapper' && target.kind === 'building') {
      if (e.stunTimer <= 0 && e.statuses.water <= 0 && !this.sapperDefusedUids.has(e.uid)) {
        this.detonateFireSapper(e);
        e.hp = 0;
        return;
      }
    }

    // Tactical Cavalry Charge Interception Counterplay:
    // Charging enemy cavalry slamming into a Barricade or Guarding Hero is dismounted, stunned & armor-broken!
    if (
      e.kind === 'cavalry' &&
      !e.chargeBroken &&
      ((target.kind === 'building' && target.unit.defId === 'barricade') ||
        (target.kind === 'hero' && target.unit.stance === 'guard'))
    ) {
      e.chargeBroken = true;
      e.chargeBuffTimer = 0;
      e.stunTimer = Math.max(e.stunTimer, 1.35);
      e.statuses.armorBreak = Math.max(e.statuses.armorBreak, 4.5);
      const interceptDmg = target.kind === 'hero' ? 54 : 42;
      const sourceHeroUid = target.kind === 'hero' ? target.unit.uid : undefined;
      this.gainComboEnergy(6);
      this.grain += 8;
      this.vfx.addWave(e.x, e.y, 74, '#ffd166', 0.34);
      this.vfx.burst(e.x, e.y, '#ffe066', 14, 125, 3.8);
      this.vfx.triggerShake(3.2, 0.18);
      sound.playWallFortify();
      this.damageEnemy(e, interceptDmg, true, '🐎 破阵拦截!', '#ffd166', sourceHeroUid, 'physical');
      this.logEvent('combat', '🐎 成功拦截敌军铁骑冲锋！敌骑受挫眩晕并【破甲】(+8粮/+6%战意)！');
      if (e.hp <= 0) return;
    }

    const charmMult = e.statuses.charm > 0 ? 0.4 : 1;
    const cavTerrainMult =
      e.kind === 'cavalry'
        ? eTerrain === 'water'
          ? 0.6
          : eTerrain === 'plain'
          ? 1.2
          : 1
        : 1;
    const raw = (e.kind === 'ram' && target.kind === 'building' ? e.atk * 1.65 : e.atk) * cavTerrainMult * bannerAtkMult;
    const dmg = Math.max(1, Math.round(raw * charmMult));
    if (target.kind === 'hero') {
      this.damageHero(target.unit, dmg, e);
    } else if (target.kind === 'ally') {
      this.damageAllyUnit(target.unit, dmg);
    } else {
      target.unit.hp -= dmg;
      target.unit.hitFlash = 0.14;
      if (target.unit.defId === 'barricade') {
        const bSpec = getBuildingTierSpec('barricade', target.unit.level);
        const reflect = Math.max(1, Math.round(dmg * (bSpec.reflectPct ?? 0.15)));
        this.damageEnemy(e, reflect, true);
        // Stratagem: `barricade_thorns_blast` (铁蒺爆雷) emits AoE shockwave + stun every 6s under attack!
        if (
          this.hasStratagem('barricade_thorns_blast') &&
          target.unit.hp > 0 &&
          (this.barricadeBlastCooldowns.get(target.unit.uid) ?? 0) <= 0
        ) {
          this.barricadeBlastCooldowns.set(target.unit.uid, 6.0);
          this.triggerBarricadeThornsBlast(target.unit, false);
        }
      }
    }
  }

  private damageHero(h: HeroInstance, rawDmg: number, attacker?: EnemyInstance): void {
    if (h.invulnTimer > 0 || this.taoyuanInvulnTimer > 0) return;
    let dmg = rawDmg;
    if (h.stance === 'guard') {
      if (h.defId === 'zhangfei') dmg *= 0.55;
      else if (h.defId === 'liubei') dmg *= 0.6;
      else dmg *= 0.8;
    }
    // Highland melee defender damage reduction (-15%) + Coalition Buffer defense (+15%)
    const defTile = this.isRts2DMap() ? this.tiles[h.row]?.[h.col] : this.tiles[h.homeRow]?.[h.homeCol];
    if (defTile?.terrain === 'highland' && !RANGED_HERO_IDS.has(h.defId)) {
      dmg *= 0.85;
    }
    if (this.isRts2DMap() && this.isCoalitionBufferActive()) {
      dmg *= 0.85;
    }
    // Phoenix Armor relic special: reflect 35% fire damage + fire status!
    if (attacker && attacker.hp > 0 && h.gearSpecials?.includes('phoenix_reflect')) {
      const refl = Math.max(8, Math.round(rawDmg * 0.35));
      this.damageEnemy(attacker, refl, true, `凤铠反焰 -${refl}`, '#ff8a3b', h.uid, 'fire');
      this.applyStatus(attacker, 'fire', 4.0);
    }
    // Taoyuan damage share
    if (
      (h.defId === 'liubei' || h.defId === 'guanyu' || h.defId === 'zhangfei') &&
      this.isComboFullActive('taoyuan')
    ) {
      const bros = this.heroes.filter(
        (x) => (x.defId === 'liubei' || x.defId === 'guanyu' || x.defId === 'zhangfei') && x.uid !== h.uid
      );
      if (bros.length > 0) {
        const shared = dmg * 0.3;
        dmg -= shared;
        const perBro = shared / bros.length;
        for (const b of bros) {
          b.hp = Math.max(1, b.hp - perBro);
        }
      }
    }

    const appliedDmg = Math.round(dmg);
    // Dilu Steed relic special: once per deployment fatal-blow save!
    if (h.hp - appliedDmg <= 0 && !h.diluUsed && h.gearSpecials?.includes('dilu_shield')) {
      h.diluUsed = true;
      h.hp = Math.max(1, Math.round(h.maxHp * 0.32));
      h.invulnTimer = 2.4;
      h.hitFlash = 0.15;
      this.vfx.addWave(h.x, h.y, 92, '#ffd166', 0.45);
      this.vfx.burst(h.x, h.y, '#ffe899', 16, 120, 4);
      this.vfx.addText(h.x, h.y - 36, '🐎 的卢护主 · 无敌 2.4s!', '#ffe066', 15);
      sound.playCombo();
      return;
    }

    h.hp -= appliedDmg;
    h.hitFlash = 0.15;
    h.rage = Math.min(100, h.rage + 8 * (1 + (h.gearRagePct ?? 0)));

    if (h.hp > 0) {
      const def = HERO_DEFS[h.defId];
      // Easy-mode Hua Tuo Auto-Medic safety net (<22% HP, 28s CD)
      if (
        this.difficulty === 'easy' &&
        h.hp <= h.maxHp * 0.22 &&
        (h.autoMedicCooldown ?? 0) <= 0
      ) {
        h.autoMedicCooldown = 28.0;
        const burstHeal = Math.round(h.maxHp * 0.4);
        h.hp = Math.min(h.maxHp, h.hp + burstHeal);
        h.healingTimer = Math.max(h.healingTimer ?? 0, 2.2);
        this.heroHealTextTimers.set(h.uid, 0.85);
        this.vfx.addWave(h.x, h.y, 96, '#4ee09c', 0.48);
        this.vfx.burst(h.x, h.y, '#86efac', 16, 115, 4);
        this.vfx.addText(h.x, h.y - 42, `💚 华佗随军急救 +${burstHeal}!`, '#86efac', 15);
        this.showToast(`💚 简单模式触发【华佗随军急救】，为 ${def.name} 恢复 +${burstHeal} 生命！`, 2.8);
        this.logEvent('info', `💚 华佗随军急救【${def.name}】恢复 +${burstHeal} 生命！`);
        sound.sfxHeal();
      } else if (h.hp <= h.maxHp * 0.4 && !h.woundedWarned) {
        h.woundedWarned = true;
        this.showToast(
          this.isRts2DMap()
            ? `⚠ ${def.name} 伤重（<40%），点击【💊 军医医治】或撤回本营主城周边医馆休整！`
            : `⚠ ${def.name} 伤重（<40%），点击【💊 军医医治】或调回第0列城防医馆休整！`,
          3.2
        );
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      // Zhou Yu's fireboats surge +25% faster across water tiles!
      let boatBoost = 1;
      if (p.kind === 'fireboat') {
        const fc = this.worldToCell(p.x, p.y);
        if (fc && this.tiles[fc.row]?.[fc.col]?.terrain === 'water') {
          boatBoost = 1.25;
        }
      }
      p.x += p.vx * boatBoost * dt;
      p.y += p.vy * boatBoost * dt;

      if (p.life <= 0 || p.x < -40 || p.x > this.worldW + 60 || p.y < -60 || p.y > this.worldHeight + 60) {
        this.projectilePool.releaseAt(i);
        continue;
      }

      if (p.fromEnemy) {
        // Check hit on heroes, allies, buildings, player citadel (2D RTS), and exposed spies
        let hit = false;
        for (const h of this.heroes) {
          if (Math.hypot(h.x - p.x, h.y - p.y) <= 26) {
            this.damageHero(h, p.dmg);
            hit = true;
            break;
          }
        }
        if (!hit) {
          for (const a of this.allies) {
            const isFlyA = Boolean(a.isFlying || a.kind === 'sky_kite');
            if (p.kind === 'boulder' && isFlyA) continue;
            if (Math.hypot(a.x - p.x, a.y - p.y) <= (isFlyA ? 30 : 22)) {
              this.damageAllyUnit(a, p.dmg);
              hit = true;
              break;
            }
          }
        }
        if (!hit) {
          for (const b of this.buildings) {
            if ((this.isRts2DMap() || b.row === p.row) && Math.hypot(b.x - p.x, b.y - p.y) <= 28) {
              b.hp -= p.dmg;
              b.hitFlash = 0.12;
              hit = true;
              break;
            }
          }
        }
        if (!hit && this.isRts2DMap()) {
          if (
            this.playerSovereign &&
            this.playerSovereign.status !== 'captured' &&
            Math.hypot(this.playerSovereign.x - p.x, this.playerSovereign.y - p.y) <= 32
          ) {
            this.damageSovereign(this.playerSovereign, p.dmg, p.x);
            hit = true;
          } else if (
            this.ownHp > 0 &&
            Math.hypot(this.playerCitadelPos.x - p.x, this.playerCitadelPos.y - p.y) <= 46
          ) {
            const wallDmg = Math.max(1, Math.round(p.dmg * 0.55 * this.getSiegeWallArmorMult()));
            hit = true;
            this.damagePlayerCitadel2D(wallDmg);
          }
        }
        if (!hit && this.spies.length > 0) {
          for (const sp of this.spies) {
            if (!sp.stealth && Math.hypot(sp.x - p.x, sp.y - p.y) <= 22) {
              sp.hp -= p.dmg;
              hit = true;
              break;
            }
          }
        }
        if (hit) {
          this.vfx.burst(p.x, p.y, '#ff6666', 4, 50, 2.5);
          this.projectilePool.releaseAt(i);
        }
        continue;
      }

      // Fireboat strictly stays on water: hitting dry shoreline triggers massive shore detonation!
      if (p.kind === 'fireboat') {
        const fc = this.worldToCell(p.x, p.y);
        if (fc && this.tiles[fc.row]?.[fc.col]?.terrain !== 'water') {
          const detonateRadius = 110;
          this.vfx.addWave(p.x, p.y, detonateRadius, '#ff7722', 0.42);
          this.vfx.burst(p.x, p.y, '#ff9438', 22, 145, 4.6);
          this.vfx.addDecal(p.x, p.y + 8, 46, 'scorch', 8.5);
          this.vfx.triggerShake(5, 0.24);
          this.vfx.addText(p.x, p.y - 26, '💥 火船撞岸爆燃!', '#ffb347', 14);
          sound.playExplosion();
          for (const e of this.enemies) {
            if (e.hp > 0 && !e.isFlying && e.kind !== 'enemy_sky_kite' && Math.hypot(e.x - p.x, e.y - p.y) <= detonateRadius) {
              this.damageEnemy(
                e,
                Math.round(p.dmg * 1.15),
                false,
                undefined,
                '#ff8833',
                p.sourceHeroUid,
                'fireboat'
              );
              this.applyStatus(e, 'fire', 6.0);
            }
          }
          if (this.isRts2DMap() && this.bridges.length > 0) {
            for (const br of this.bridges) {
              if (Math.hypot(br.x - p.x, br.y - p.y) <= detonateRadius + 24) {
                this.damageBridge(br.id, Math.round(p.dmg * 1.4), 'player');
              }
            }
          }
          for (let tr = 0; tr < this.gridRows; tr++) {
            for (let tc = 0; tc < this.gridCols; tc++) {
              const t = this.tiles[tr][tc];
              if (t.terrain === 'grass_oil') {
                const pos = this.cellCenter(tr, tc);
                if (Math.hypot(pos.x - p.x, pos.y - p.y) <= detonateRadius + 30) {
                  t.burningTimer = Math.max(t.burningTimer, 9.5);
                }
              }
            }
          }
          this.projectilePool.releaseAt(i);
          continue;
        }
      }

      // Land Flame Wave ignites grass_oil tiles along its scorching path
      if (p.kind === 'flame_wave') {
        const fc = this.worldToCell(p.x, p.y);
        if (fc) {
          const ft = this.tiles[fc.row]?.[fc.col];
          if (ft && ft.terrain === 'grass_oil') {
            ft.burningTimer = Math.max(ft.burningTimer, this.isComboPassiveActive('chibi') ? 11 : 7.0);
          }
        }
      }

      // Friendly projectile: Check Rival Base Heroes & Buildings in Dual-Base Development Mode (zero array clone allocations)
      if (this.isDualBaseMode() && p.kind !== 'boulder') {
        let hitRival = false;
        for (let ri = this.rivalHeroes.length - 1; ri >= 0; ri--) {
          const rh = this.rivalHeroes[ri];
          if (!rh || rh.hp <= 0) continue;
          const dx = rh.x - p.x;
          const dy = rh.y - p.y;
          if (dx * dx + dy * dy <= 1024) {
            this.damageRivalHero(rh, p.dmg, p.sourceHeroUid);
            this.vfx.burst(p.x, p.y, p.color, 6, 75, 3.2);
            hitRival = true;
            break;
          }
        }
        if (!hitRival) {
          for (let ri = this.rivalBuildings.length - 1; ri >= 0; ri--) {
            const rb = this.rivalBuildings[ri];
            if (!rb || rb.hp <= 0) continue;
            const dx = rb.x - p.x;
            const dy = rb.y - p.y;
            if (dx * dx + dy * dy <= 1156) {
              this.damageRivalBuilding(rb, p.dmg * p.siegeMult, p.sourceHeroUid);
              this.vfx.burst(p.x, p.y, p.color, 6, 75, 3.2);
              hitRival = true;
              break;
            }
          }
        }
        if (!hitRival) {
          for (const sp of this.spies) {
            if (
              sp.faction === 'enemy' &&
              sp.hp > 0 &&
              !sp.stealth &&
              Math.hypot(sp.x - p.x, sp.y - p.y) <= 28
            ) {
              this.damageEnemySpy(sp, p.dmg);
              this.vfx.burst(p.x, p.y, '#ffd166', 5, 70, 2.8);
              hitRival = true;
              break;
            }
          }
        }
        if (!hitRival && this.isRts2DMap() && this.enemySovereign && this.enemySovereign.status !== 'captured') {
          if (
            (this.enemyBaseDiscovered ||
              this.getFogAtWorld(this.enemySovereign.x, this.enemySovereign.y) >= 2) &&
            Math.hypot(this.enemySovereign.x - p.x, this.enemySovereign.y - p.y) <= 34
          ) {
            this.damageSovereign(this.enemySovereign, p.dmg * p.siegeMult, p.x, p.sourceHeroUid);
            this.vfx.burst(p.x, p.y, p.color, 6, 75, 3.2);
            hitRival = true;
          }
        }
        if (!hitRival) {
          for (const hd of this.guardHounds) {
            if ((hd.side ?? hd.faction) === 'enemy' && hd.hp > 0 && Math.hypot(hd.x - p.x, hd.y - p.y) <= 24) {
              hd.hp -= p.dmg;
              this.vfx.burst(p.x, p.y, '#ffb347', 5, 65, 2.8);
              if (hd.hp <= 0) {
                this.vfx.addText(hd.x, hd.y - 22, '🐕 击退敌方巡逻军犬!', '#ffe066', 13);
              }
              hitRival = true;
              break;
            }
          }
        }
        if (!hitRival) {
          for (const decoy of this.rivalDecoys) {
            if (!decoy.exposed && Math.hypot(decoy.x - p.x, decoy.y - p.y) <= 34) {
              this.exposeRivalDecoy(decoy, '箭炮戳穿敌方疑兵草人！');
              hitRival = true;
              break;
            }
          }
        }
        if (hitRival) {
          p.pierce--;
          if (p.pierce <= 0) {
            this.projectilePool.releaseAt(i);
            continue;
          }
        }
      }

      // Friendly projectile: Check Enemy Fortress collision
      const hitEnemyFort = this.isRts2DMap()
        ? this.enemyFortressHp > 0 &&
          (this.enemyBaseDiscovered ||
            this.getFogAtCell(this.enemyCitadelPos.row, this.enemyCitadelPos.col) >= 1) &&
          Math.hypot(p.x - this.enemyCitadelPos.x, p.y - this.enemyCitadelPos.y) <= 52
        : p.x >= this.enemyFortressX;
      if (hitEnemyFort) {
        this.damageEnemyFortress(p.dmg * p.siegeMult, p.sourceHeroUid);
        this.vfx.burst(p.x, p.y, p.color, 8, 90, 3.5);
        this.projectilePool.releaseAt(i);
        continue;
      }

      // Parabolic Boulder only explodes on arrival at target (360° 2D in RTS mode, targetX in classic)
      if (p.kind === 'boulder') {
        const boulderArrived = this.isRts2DMap()
          ? (p.targetX !== undefined &&
              Math.hypot(p.x - p.targetX, p.y - (p.targetY ?? p.y)) <= 26) ||
            p.life <= 0.05
          : p.targetX !== undefined && p.x >= p.targetX - 10;
        if (boulderArrived) {
          const isFire = p.applyStatus === 'fire';
          const isMeteor = p.extraStatus === 'water';
          this.vfx.addWave(p.x, p.y, p.splashRadius, isMeteor ? '#ff9d3b' : isFire ? '#ff7034' : '#cfc2ae', 0.36);
          this.vfx.rockBurst(p.x, p.y, isMeteor ? 16 : 12, isMeteor ? 175 : 140, isFire, isMeteor);
          this.vfx.addDecal(p.x, p.y + 6, isMeteor ? 44 : 34, isFire || isMeteor ? 'scorch' : 'crater', 8.5);
          this.vfx.triggerShake(isMeteor ? 5.2 : 2.8, isMeteor ? 0.24 : 0.16);
          if (isMeteor) {
            this.triggerHitStop(0.055);
          }
          sound.playBoulderImpact(isFire || isMeteor);
          if (isFire) {
            const bc = this.worldToCell(p.x, p.y);
            if (bc) {
              const bt = this.tiles[bc.row]?.[bc.col];
              if (bt && bt.terrain === 'grass_oil') {
                bt.burningTimer = Math.max(bt.burningTimer, 7.5);
              }
            }
          }
          for (const e of this.enemies) {
            if (e.hp > 0 && !e.isFlying && e.kind !== 'enemy_sky_kite' && Math.hypot(e.x - p.x, e.y - p.y) <= p.splashRadius) {
              const mult = e.kind === 'ram' ? p.siegeMult : 1;
              this.damageEnemy(
                e,
                p.dmg * mult,
                false,
                isMeteor ? '陨星震荡!' : undefined,
                isMeteor ? '#ffb347' : '#fff',
                p.sourceHeroUid,
                isFire ? 'fire' : 'physical'
              );
              if (p.applyStatus) this.applyStatus(e, p.applyStatus, 5.0);
              if (isMeteor) {
                e.statuses.water = Math.max(e.statuses.water, 3.0);
                e.stunTimer = Math.max(e.stunTimer, 0.45);
              }
            }
          }
          if (this.isRts2DMap() && this.bridges.length > 0) {
            for (const br of this.bridges) {
              if (Math.hypot(br.x - p.x, br.y - p.y) <= p.splashRadius + 24) {
                this.damageBridge(br.id, Math.round(p.dmg * p.siegeMult * 1.25), 'player');
              }
            }
          }
          if (this.isDualBaseMode()) {
            const rbRadSq = (p.splashRadius + 16) * (p.splashRadius + 16);
            for (let ri = this.rivalBuildings.length - 1; ri >= 0; ri--) {
              const rb = this.rivalBuildings[ri];
              if (!rb) continue;
              const dx = rb.x - p.x;
              const dy = rb.y - p.y;
              if (dx * dx + dy * dy <= rbRadSq) {
                this.damageRivalBuilding(rb, p.dmg * p.siegeMult, p.sourceHeroUid);
              }
            }
            const rhRadSq = (p.splashRadius + 12) * (p.splashRadius + 12);
            for (let ri = this.rivalHeroes.length - 1; ri >= 0; ri--) {
              const rh = this.rivalHeroes[ri];
              if (!rh) continue;
              const dx = rh.x - p.x;
              const dy = rh.y - p.y;
              if (dx * dx + dy * dy <= rhRadSq) {
                this.damageRivalHero(rh, p.dmg, p.sourceHeroUid);
              }
            }
            if (
              this.isRts2DMap() &&
              (this.enemyBaseDiscovered ||
                this.getFogAtCell(this.enemyCitadelPos.row, this.enemyCitadelPos.col) >= 1) &&
              Math.hypot(this.enemyCitadelPos.x - p.x, this.enemyCitadelPos.y - p.y) <= p.splashRadius + 24
            ) {
              this.damageEnemyFortress(p.dmg * p.siegeMult, p.sourceHeroUid);
            }
          }
          this.projectilePool.releaseAt(i);
        }
        continue;
      }

      // Direct hit on enemies (ground-locked waves/fireboats skip airborne kites; arrows/bolts/orbs shoot them down!)
      const projHitsAir =
        p.kind !== 'fireboat' && p.kind !== 'flame_wave' && p.kind !== 'water_wave';
      let consumed = false;
      for (const e of this.enemies) {
        if (e.hp <= 0 || p.hitIds.has(e.uid)) continue;
        const isFlyE = Boolean(e.isFlying || e.kind === 'enemy_sky_kite');
        if (!projHitsAir && isFlyE) continue;
        const hitDist =
          p.kind === 'fireboat' ||
          p.kind === 'flame_wave' ||
          p.kind === 'water_wave' ||
          p.kind === 'meteor_arrow'
            ? 42
            : isFlyE
            ? 34
            : 28;
        if (Math.hypot(e.x - p.x, e.y - p.y) <= hitDist) {
          p.hitIds.add(e.uid);
          const ignoreArmor = p.kind === 'meteor_arrow';
          const hitLabel = p.kind === 'meteor_arrow' ? '定军斩将!' : undefined;
          const projElem: 'fire' | 'fireboat' | 'water' | 'lightning' | 'wind' | 'physical' =
            p.kind === 'fireboat'
              ? 'fireboat'
              : p.kind === 'flame_wave' || p.kind === 'fire_arrow' || p.applyStatus === 'fire'
              ? 'fire'
              : p.kind === 'water_wave' || p.kind === 'frost_bolt' || p.applyStatus === 'water'
              ? 'water'
              : p.kind === 'lightning_orb' || p.kind === 'chakram' || p.applyStatus === 'lightning'
              ? 'lightning'
              : p.kind === 'wind_blade' || p.applyStatus === 'wind'
              ? 'wind'
              : 'physical';
          if (
            p.splashRadius > 0 &&
            p.kind !== 'fireboat' &&
            p.kind !== 'flame_wave' &&
            p.kind !== 'water_wave'
          ) {
            this.vfx.addWave(p.x, p.y, p.splashRadius, p.color, 0.28);
            if (p.kind === 'meteor_arrow') {
              this.vfx.triggerShake(5, 0.22);
              sound.playExplosion();
            }
            for (const sub of this.enemies) {
              if (sub.hp > 0 && Math.hypot(sub.x - p.x, sub.y - p.y) <= p.splashRadius) {
                this.damageEnemy(
                  sub,
                  p.dmg,
                  ignoreArmor,
                  sub.uid === e.uid ? hitLabel : undefined,
                  p.color,
                  p.sourceHeroUid,
                  projElem
                );
                if (p.applyStatus) this.applyStatus(sub, p.applyStatus, p.applyStatus === 'charm' ? 2.6 : 5.5);
                if (p.extraStatus) this.applyStatus(sub, p.extraStatus, p.extraStatus === 'charm' ? 1.8 : 5.5);
              }
            }
          } else {
            const eFacing = (e as EnemyInstance & { facing?: 1 | -1 }).facing ?? -1;
            const hitFromBehind = p.vx * eFacing > 0;
            this.damageEnemy(
              e,
              p.dmg,
              ignoreArmor,
              hitLabel,
              hitLabel ? p.color : '#fff',
              p.sourceHeroUid,
              projElem,
              hitFromBehind
            );
            if (p.applyStatus) this.applyStatus(e, p.applyStatus, p.applyStatus === 'charm' ? 2.6 : 5.5);
            if (p.extraStatus) this.applyStatus(e, p.extraStatus, p.extraStatus === 'charm' ? 1.8 : 5.5);
          }
          this.vfx.burst(p.x, p.y, p.color, p.kind === 'meteor_arrow' ? 14 : 5, 80, 3.2);

          // Ricocheting gilded chakram bounces to next unhit enemy!
          if (p.kind === 'chakram' && p.bouncesLeft && p.bouncesLeft > 0) {
            let nextTarget: EnemyInstance | null = null;
            let bestDist = 265;
            for (const cand of this.enemies) {
              if (cand.hp <= 0 || p.hitIds.has(cand.uid)) continue;
              const d = Math.hypot(cand.x - p.x, cand.y - p.y);
              if (d < bestDist) {
                bestDist = d;
                nextTarget = cand;
              }
            }
            if (nextTarget) {
              p.bouncesLeft--;
              const ang = Math.atan2(nextTarget.y - p.y, nextTarget.x - p.x);
              p.vx = Math.cos(ang) * 560;
              p.vy = Math.sin(ang) * 560;
              p.life = Math.max(p.life, 0.85);
              this.vfx.addLightning(p.x, p.y, nextTarget.x, nextTarget.y, '#ffe066');
              break;
            }
          }

          p.pierce--;
          if (p.pierce <= 0) {
            consumed = true;
            break;
          }
        }
      }
      if (consumed) {
        this.projectilePool.releaseAt(i);
      }
    }
  }

  private findPrioritySniperTarget(
    x: number,
    y: number,
    maxRange: number,
    allowFlying = true
  ): EnemyInstance | null {
    if (this.focusEnemyUid !== null) {
      const focused = this.enemies.find((e) => e.uid === this.focusEnemyUid && e.hp > 0);
      if (
        focused &&
        (allowFlying || (!focused.isFlying && focused.kind !== 'enemy_sky_kite')) &&
        Math.hypot(focused.x - x, focused.y - y) <= maxRange
      ) {
        return focused;
      }
    }
    let bestPriority: EnemyInstance | null = null;
    let bestScore = -1;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (!allowFlying && (e.isFlying || e.kind === 'enemy_sky_kite')) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d > maxRange) continue;
      const priorityBonus = e.isBoss
        ? 100000
        : e.isFlying || e.kind === 'enemy_sky_kite'
        ? 65000
        : e.kind === 'ram'
        ? 50000
        : 0;
      const score = priorityBonus + e.hp;
      if (score > bestScore) {
        bestScore = score;
        bestPriority = e;
      }
    }
    return bestPriority;
  }

  private findNearestEnemy(
    x: number,
    y: number,
    maxRange: number,
    maxRowDiff: number,
    allowFlying = true
  ): EnemyInstance | null {
    const cxCell = this.worldToCell(x, y);
    const originRow = cxCell ? cxCell.row : Math.floor((y - GRID_Y) / CELL_H);
    if (this.focusEnemyUid !== null) {
      const focused = this.enemies.find((e) => e.uid === this.focusEnemyUid && e.hp > 0);
      if (
        focused &&
        (allowFlying || (!focused.isFlying && focused.kind !== 'enemy_sky_kite')) &&
        Math.abs(focused.row - originRow) <= maxRowDiff &&
        Math.hypot(focused.x - x, focused.y - y) <= maxRange
      ) {
        return focused;
      }
    }
    let best: EnemyInstance | null = null;
    let bestDist = maxRange;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (!allowFlying && (e.isFlying || e.kind === 'enemy_sky_kite')) continue;
      if (Math.abs(e.row - originRow) > maxRowDiff) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d <= bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  private findNearestEnemyInLane(
    row: number,
    minX: number,
    allowFlying = true
  ): EnemyInstance | null {
    if (this.focusEnemyUid !== null) {
      const focused = this.enemies.find(
        (e) =>
          e.uid === this.focusEnemyUid &&
          e.hp > 0 &&
          (allowFlying || (!e.isFlying && e.kind !== 'enemy_sky_kite')) &&
          e.row === row &&
          e.x >= minX
      );
      if (focused) return focused;
    }
    let best: EnemyInstance | null = null;
    let bestX = Infinity;
    for (const e of this.enemies) {
      if (
        e.hp > 0 &&
        (allowFlying || (!e.isFlying && e.kind !== 'enemy_sky_kite')) &&
        e.row === row &&
        e.x >= minX &&
        e.x < bestX
      ) {
        bestX = e.x;
        best = e;
      }
    }
    return best;
  }
}
