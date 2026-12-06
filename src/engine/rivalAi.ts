import type {
  DifficultyMode,
  FactionMandateId,
  FlyingCapInfo,
  GranaryCapInfo,
  MandatePickerOption,
  RivalAiDirective,
  RivalAiSnapshot,
  RivalAiStance
} from '../types';

/** Base granaries each side may construct before capturing neutral territory outposts. */
export const BASE_GRANARY_CAP = 3;

/** Additional granary cap unlocked per captured territory stronghold (symmetric for Human & AI). */
export const GRANARY_CAP_PER_TERRITORY = 1;

/** Sovereign HP ratio below which the rival commander immediately shifts into rescue stance. */
export const SOVEREIGN_RESCUE_HP_THRESHOLD = 0.78;

/** Maximum symmetric counter-recon Guard Hounds per faction. */
export const MAX_SYMMETRIC_GUARD_HOUNDS = 3;

/** v3.6 Maximum symmetric flying Sky War Kites (`天工火鸢`) per side. */
export const MAX_FLYING_UNITS_PER_SIDE = 3;

/** v3.6 Default HP of each named destructible strategic bridge. */
export const BRIDGE_DEFAULT_HP = 900;

/** v3.6 Grain cost to dispatch an Engineer Soldier to repair a damaged/destroyed bridge. */
export const BRIDGE_REPAIR_GRAIN = 40;

/** v3.6 Iron cost to dispatch an Engineer Soldier to repair a damaged/destroyed bridge. */
export const BRIDGE_REPAIR_IRON = 20;

/** v3.6 Grain cost to recruit a Sky War Kite (`天工火鸢`). */
export const SKY_KITE_GRAIN = 135;

/** v3.6 Iron cost to recruit a Sky War Kite (`天工火鸢`). */
export const SKY_KITE_IRON = 65;

// ==================== v3.6 Asymmetric Mandates (天命任务) & Diplomacy Constants ====================

export interface MandateDef {
  id: FactionMandateId;
  icon: string;
  nameZh: string;
  nameEn: string;
  descZh: string;
  descEn: string;
  targetValue: number;
  unitZh: string;
  unitEn: string;
  color: string;
}

export const MANDATE_DEFS: Record<FactionMandateId, MandateDef> = {
  peacekeeper: {
    id: 'peacekeeper',
    icon: '🕊',
    nameZh: '太平盛世',
    nameEn: 'Peacekeeper',
    descZh: '以外交停战与合纵结盟累计维持 150 秒和平即可登基胜出',
    descEn: 'Maintain 150 cumulative seconds of peace through truces and alliances',
    targetValue: 150,
    unitZh: '秒和平',
    unitEn: 's peace',
    color: '#64df85'
  },
  conqueror: {
    id: 'conqueror',
    icon: '⚔',
    nameZh: '拓土开疆',
    nameEn: 'Conqueror',
    descZh: '同时攻占并控制 4 处战略城寨要隘，威加海内即刻大捷',
    descEn: 'Capture and hold 4 strategic territory strongholds simultaneously',
    targetValue: 4,
    unitZh: '处城寨',
    unitEn: 'strongholds',
    color: '#ff6b6b'
  },
  prosperity: {
    id: 'prosperity',
    icon: '🏘',
    nameZh: '富国安民',
    nameEn: 'Grand Prosperity',
    descZh: '兴修屯田工坊与强军，治下总人口达到 60 万即达盛世大捷',
    descEn: 'Reach 60 realm population through granaries, foundries, strongholds & forces',
    targetValue: 60,
    unitZh: '万人口',
    unitEn: 'population',
    color: '#ffd166'
  },
  sovereign_hunt: {
    id: 'sovereign_hunt',
    icon: '👑',
    nameZh: '擒贼擒王',
    nameEn: 'Sovereign Hunt',
    descZh: '突破敌阵生擒敌方主公，一战定鼎乾坤',
    descEn: 'Breach enemy defenses and capture the rival Sovereign',
    targetValue: 1,
    unitZh: '位主公',
    unitEn: 'sovereign',
    color: '#c77dff'
  }
};

export const MANDATE_LIST: readonly MandateDef[] = [
  MANDATE_DEFS.peacekeeper,
  MANDATE_DEFS.conqueror,
  MANDATE_DEFS.prosperity,
  MANDATE_DEFS.sovereign_hunt
];

export const ALL_MANDATE_IDS: readonly FactionMandateId[] = [
  'peacekeeper',
  'conqueror',
  'prosperity',
  'sovereign_hunt'
];

export function isFactionMandateId(val: unknown): val is FactionMandateId {
  return typeof val === 'string' && val in MANDATE_DEFS;
}

export function isMandatePickerOption(val: unknown): val is MandatePickerOption {
  return val === 'random' || isFactionMandateId(val);
}

/** v3.6 3-Faction Diplomacy economy & relation thresholds. */
export const DIPLOMACY_CONFIG = {
  giftGrain: 80,
  giftGoodwill: 24,
  truceCoins: 60,
  truceDurationSec: 65,
  allianceMinGoodwill: 60
} as const;

export interface FactionPopulationParams {
  granaries?: number;
  granaryLevelSum?: number;
  barracks?: number;
  foundries?: number;
  strongholds?: number;
  heroes?: number;
  allies?: number;
  artisans?: number;
  skyKites?: number;
}

/**
 * Deterministic realm population calculator for the `prosperity` (`富国安民`) Mandate:
 * `base 8 + granaries*6 + granaryLevelSum*3 + barracks*5 + foundries*4 + strongholds*5 + heroes*3 + allies*2 + artisans*2 + skyKites*3`
 */
export function computeFactionPopulation(params: FactionPopulationParams): number {
  const n = (v?: number) => Math.max(0, Math.floor(v ?? 0));
  return (
    8 +
    n(params.granaries) * 6 +
    n(params.granaryLevelSum) * 3 +
    n(params.barracks) * 5 +
    n(params.foundries) * 4 +
    n(params.strongholds) * 5 +
    n(params.heroes) * 3 +
    n(params.allies) * 2 +
    n(params.artisans) * 2 +
    n(params.skyKites) * 3
  );
}

/**
 * Computes soft realm population cap for HUD display (`base 28 + strongholds*12 + granaries*8`).
 */
export function computeFactionPopCap(strongholds = 0, granaries = 0): number {
  return 28 + Math.max(0, Math.floor(strongholds)) * 12 + Math.max(0, Math.floor(granaries)) * 8;
}

function createMandateRng(seed: number): () => number {
  let state = (Math.floor(seed) >>> 0) ^ 0xa3c59ac3;
  if (state === 0) state = 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deterministically assigns DISTINCT Imperial Mandates (`天命任务`) to Player, Wei (`曹魏`),
 * and Wu (`孙吴`) so all 3 factions pursue DIFFERENT victory conditions every single match!
 */
export function assignDistinctMandates(
  playerChoice: MandatePickerOption,
  seed: number
): { player: FactionMandateId; wei: FactionMandateId; wu: FactionMandateId } {
  const rng = createMandateRng(seed);
  const pool: FactionMandateId[] = [...ALL_MANDATE_IDS];
  // Fisher-Yates shuffle
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  let player: FactionMandateId;
  if (isFactionMandateId(playerChoice)) {
    player = playerChoice;
  } else {
    player = pool[0];
  }

  const remaining = pool.filter((id) => id !== player);
  return {
    player,
    wei: remaining[0],
    wu: remaining[1]
  };
}

/**
 * Computes symmetric Territory Granary Cap info for either the Human commander or the Rival AI.
 * Each captured territory stronghold grants +1 Granary cap above `baseCap` (default 3).
 */
export function computeGranaryCapInfo(
  current: number,
  capturedTerritories: number,
  totalTerritories: number,
  baseCap = BASE_GRANARY_CAP
): GranaryCapInfo {
  const safeBase = Math.max(1, Math.floor(baseCap));
  const safeCurrent = Math.max(0, Math.floor(current));
  const safeTotal = Math.max(0, Math.floor(totalTerritories));
  const safeCaptured = Math.max(0, Math.floor(capturedTerritories));
  const territoryBonus = safeCaptured * GRANARY_CAP_PER_TERRITORY;
  const maxCap = safeBase + territoryBonus;
  return {
    current: safeCurrent,
    baseCap: safeBase,
    territoryBonus,
    maxCap,
    capturedTerritories: safeCaptured,
    totalTerritories: Math.max(safeTotal, safeCaptured),
    canBuildMore: safeCurrent < maxCap
  };
}

/**
 * Enforces the symmetric Territory Granary Cap for the Rival AI (`3 + aiCapturedTerritories`).
 * If an explicit cap is supplied by the caller, it is strictly clamped so AI can never exceed
 * the fair territory rule.
 */
export function computeAiGranaryCap(
  aiCapturedTerritories = 0,
  explicitCap?: number,
  baseCap = BASE_GRANARY_CAP
): number {
  const safeBase = Math.max(1, Math.floor(baseCap));
  const safeCaptured = Math.max(0, Math.floor(aiCapturedTerritories));
  const symmetricCap = safeBase + safeCaptured * GRANARY_CAP_PER_TERRITORY;
  if (typeof explicitCap === 'number' && Number.isFinite(explicitCap)) {
    return Math.min(symmetricCap, Math.max(0, Math.floor(explicitCap)));
  }
  return symmetricCap;
}

/**
 * Computes symmetric Flying Unit (`天工火鸢`) tech-tree unlock & cap info for Human or AI.
 * Strictly requires BOTH a standing Marching Barracks (`行军兵营`) AND Iron Foundry (`铁匠工坊`),
 * capped at `MAX_FLYING_UNITS_PER_SIDE = 3` per faction.
 */
export function computeFlyingCapInfo(
  current: number,
  hasBarracks: boolean,
  hasFoundry: boolean,
  grain = Number.POSITIVE_INFINITY,
  iron = Number.POSITIVE_INFINITY,
  maxCap = MAX_FLYING_UNITS_PER_SIDE
): FlyingCapInfo {
  const safeMax = Math.max(1, Math.min(MAX_FLYING_UNITS_PER_SIDE, Math.floor(maxCap)));
  const safeCurrent = Math.max(0, Math.floor(current));
  const requiresBarracks = !hasBarracks;
  const requiresFoundry = !hasFoundry;
  const unlocked = hasBarracks && hasFoundry;
  const affordable = grain >= SKY_KITE_GRAIN && iron >= SKY_KITE_IRON;
  return {
    current: safeCurrent,
    maxCap: safeMax,
    unlocked,
    requiresBarracks,
    requiresFoundry,
    grainCost: SKY_KITE_GRAIN,
    ironCost: SKY_KITE_IRON,
    canRecruit: unlocked && safeCurrent < safeMax && affordable
  };
}

/**
 * Returns true whenever the Enemy Sovereign is endangered (`hpRatio < 0.78` or actively being
 * captured), requiring immediate defensive recall (`回师护驾`).
 */
export function shouldAiRescueSovereign(
  snap: Pick<RivalAiSnapshot, 'enemySovereignHpRatio' | 'enemySovereignCapturing'>
): boolean {
  if (snap.enemySovereignCapturing) return true;
  if (
    typeof snap.enemySovereignHpRatio === 'number' &&
    Number.isFinite(snap.enemySovereignHpRatio) &&
    snap.enemySovereignHpRatio < SOVEREIGN_RESCUE_HP_THRESHOLD
  ) {
    return true;
  }
  return false;
}

function getDifficultyTempoBase(difficulty: DifficultyMode): number {
  switch (difficulty) {
    case 'easy':
      return 0.85;
    case 'hard':
      return 1.15;
    case 'normal':
    default:
      return 1.0;
  }
}

/**
 * Pure strategic evaluation for the Rival AI commander in v3.5/v3.6 Grand Strategy mode:
 * - Strictly honors the symmetric Territory Granary Cap (`3 + aiCapturedTerritories`)
 * - Scales economy/construction tempo proportionally to captured territories
 * - Triggers immediate `rescue_sovereign` (`回师护驾`) recall when the Enemy Sovereign is
 *   under threat (`enemySovereignHpRatio < 0.78 || enemySovereignCapturing`)
 * - Recommends contesting territory outposts, deploying counter-recon hounds, repairing broken
 *   strategic bridges, and recruiting up to `MAX_FLYING_UNITS_PER_SIDE = 3` `enemy_sky_kite` units
 *   once AI holds Barracks + Foundry!
 */
export function evaluateRivalAiDirective(snap: RivalAiSnapshot): RivalAiDirective {
  const aiTerritories = Math.max(0, Math.floor(snap.aiCapturedTerritories ?? 0));
  const playerTerritories = Math.max(0, Math.floor(snap.playerCapturedTerritories ?? 0));
  const totalTerritories = Math.max(
    aiTerritories + playerTerritories,
    Math.floor(snap.totalTerritories ?? 0)
  );
  const granaryCap = computeAiGranaryCap(aiTerritories, snap.enemyGranaryCap);
  const enemyGranaryCount = Math.max(0, Math.floor(snap.enemyGranaryCount ?? 0));
  const canBuildGranary = enemyGranaryCount < granaryCap;

  // Fair territory-scaled tempo: base 0.90 + 0.10 per captured stronghold (clamped <= 1.40) x difficulty
  const territoryScale = Math.min(1.4, 0.9 + aiTerritories * 0.1);
  const economyTempoMult = Number(
    (territoryScale * getDifficultyTempoBase(snap.difficulty)).toFixed(3)
  );

  const rescueSovereignActive = shouldAiRescueSovereign(snap);
  const hpRatio =
    typeof snap.enemySovereignHpRatio === 'number' && Number.isFinite(snap.enemySovereignHpRatio)
      ? Math.max(0, Math.min(1, snap.enemySovereignHpRatio))
      : 1;

  const enemyHoundCount = Math.max(0, Math.floor(snap.enemyHoundCount ?? 0));
  const playerSpiesNearBase = Math.max(0, Math.floor(snap.playerSpiesNearBase ?? 0));
  const desiredBaselineHounds = snap.difficulty === 'hard' ? 2 : 1;
  const shouldDeployGuardHound =
    enemyHoundCount < MAX_SYMMETRIC_GUARD_HOUNDS &&
    (playerSpiesNearBase > 0 ||
      (snap.elapsedSec >= 22 && enemyHoundCount < desiredBaselineHounds));

  // v3.6 Symmetric Bridge Repair & Aerial Sky War Kite evaluation
  const destroyedBridgeCount = Math.max(0, Math.floor(snap.destroyedBridgeCount ?? 0));
  const hasEnemyBarracks = snap.hasEnemyBarracks ?? true;
  const hasEnemyFoundry = Boolean(snap.hasEnemyFoundry);
  const enemySkyKiteCount = Math.max(0, Math.floor(snap.enemySkyKiteCount ?? 0));
  const flyingCap = computeFlyingCapInfo(
    enemySkyKiteCount,
    hasEnemyBarracks,
    hasEnemyFoundry,
    snap.rivalGrain,
    snap.rivalIron,
    MAX_FLYING_UNITS_PER_SIDE
  );
  // AI repairs destroyed bridges when it can afford timber/iron and isn't pinned in immediate Sovereign rescue
  const shouldRepairBridge =
    !rescueSovereignActive &&
    destroyedBridgeCount > 0 &&
    hasEnemyBarracks &&
    snap.rivalGrain >= BRIDGE_REPAIR_GRAIN &&
    snap.rivalIron >= BRIDGE_REPAIR_IRON;
  // AI recruits Sky War Kites symmetrically once Barracks + Foundry stand (cap 3)
  const shouldRecruitSkyKite =
    flyingCap.canRecruit &&
    (snap.elapsedSec >= 45 || destroyedBridgeCount > 0 || rescueSovereignActive);

  if (rescueSovereignActive) {
    const rescueDefenderTarget = snap.enemySovereignCapturing
      ? 6
      : hpRatio < 0.45
      ? 5
      : 4;
    const alertNoteZh = snap.enemySovereignCapturing
      ? '🚨 敌军主公濒临被擒，敌部全线回师护驾！'
      : '🛡 敌军主公遇袭，敌部急调兵马回师护驾！';
    const alertNoteEn = snap.enemySovereignCapturing
      ? '🚨 Enemy Sovereign under capture — rival army rushing back to rescue!'
      : '🛡 Enemy Sovereign attacked — rival forces recalling to guard their lord!';
    return {
      stance: 'rescue_sovereign',
      granaryCap,
      canBuildGranary,
      economyTempoMult,
      rescueSovereignActive: true,
      rescueDefenderTarget,
      pauseOffensivePush: true,
      shouldContestTerritory: false,
      shouldDeployGuardHound,
      shouldRepairBridge: false,
      shouldRecruitSkyKite,
      skyKiteCap: MAX_FLYING_UNITS_PER_SIDE,
      alertNoteZh,
      alertNoteEn
    };
  }

  const hitGranaryCeiling = enemyGranaryCount >= granaryCap && totalTerritories > aiTerritories;
  const behindOnTerritory = totalTerritories > 0 && aiTerritories < playerTerritories;
  const unclaimedOpening = totalTerritories > 0 && aiTerritories === 0 && snap.elapsedSec >= 24;
  const shouldContestTerritory = hitGranaryCeiling || behindOnTerritory || unclaimedOpening;

  const readyToAssault =
    Boolean(snap.aiDiscoveredPlayerBase) && (snap.aiMusterCountdownSec ?? 0) <= 0;

  let stance: RivalAiStance = 'expand';
  if (readyToAssault) {
    stance = hitGranaryCeiling && snap.rivalGrain < 160 ? 'contest_territory' : 'assault';
  } else if (shouldContestTerritory) {
    stance = 'contest_territory';
  }

  const alertNoteZh =
    stance === 'assault'
      ? '⚔ 敌军已探明我营，正集结兵马进逼！'
      : stance === 'contest_territory'
      ? '🚩 敌军派兵争夺战略要隘，意图扩建粮仓！'
      : '🌾 敌营稳步屯田修垒中';
  const alertNoteEn =
    stance === 'assault'
      ? '⚔ Rival forces have located our camp and are advancing!'
      : stance === 'contest_territory'
      ? '🚩 Rival troops are contesting territory outposts to expand granaries!'
      : '🌾 Rival camp is developing economy and fortifications';

  return {
    stance,
    granaryCap,
    canBuildGranary,
    economyTempoMult,
    rescueSovereignActive: false,
    rescueDefenderTarget: 0,
    pauseOffensivePush: false,
    shouldContestTerritory,
    shouldDeployGuardHound,
    shouldRepairBridge,
    shouldRecruitSkyKite,
    skyKiteCap: MAX_FLYING_UNITS_PER_SIDE,
    alertNoteZh,
    alertNoteEn
  };
}

export interface RivalAiTickOutput extends RivalAiDirective {
  /** True when the engine should spawn an immediate Sovereign guard reinforcement */
  triggerRescueSpawn: boolean;
  /** True when the engine should emit a fresh rescue alert toast/log (cooldown-gated) */
  emitRescueAlert: boolean;
  /** v3.6 True when AI should initiate a strategic bridge repair this tick (cooldown-gated) */
  triggerBridgeRepair: boolean;
  /** v3.6 True when AI should launch an enemy_sky_kite this tick (cooldown-gated) */
  triggerSkyKiteSpawn: boolean;
}

/**
 * Stateful Grand Strategy AI advisor for `GameEngine`.
 * Wraps `evaluateRivalAiDirective` with clean cooldowns so `game.ts` can tick it every frame
 * for `回师护驾` guard reinforcements, symmetric bridge repairs, and aerial Sky War Kite wings.
 */
export class RivalGrandStrategyAI {
  private rescueSpawnCooldown = 0;
  private rescueAlertCooldown = 0;
  private bridgeRepairCooldown = 0;
  private skyKiteCooldown = 0;
  private lastStance: RivalAiStance = 'expand';

  reset(): void {
    this.rescueSpawnCooldown = 0;
    this.rescueAlertCooldown = 0;
    this.bridgeRepairCooldown = 0;
    this.skyKiteCooldown = 0;
    this.lastStance = 'expand';
  }

  getLastStance(): RivalAiStance {
    return this.lastStance;
  }

  tick(dt: number, snap: RivalAiSnapshot): RivalAiTickOutput {
    const safeDt = Math.max(0, Number.isFinite(dt) ? dt : 0);
    this.rescueSpawnCooldown = Math.max(0, this.rescueSpawnCooldown - safeDt);
    this.rescueAlertCooldown = Math.max(0, this.rescueAlertCooldown - safeDt);
    this.bridgeRepairCooldown = Math.max(0, this.bridgeRepairCooldown - safeDt);
    this.skyKiteCooldown = Math.max(0, this.skyKiteCooldown - safeDt);

    const directive = evaluateRivalAiDirective(snap);
    let triggerRescueSpawn = false;
    let emitRescueAlert = false;
    let triggerBridgeRepair = false;
    let triggerSkyKiteSpawn = false;

    if (directive.rescueSovereignActive) {
      if (this.rescueSpawnCooldown <= 0) {
        triggerRescueSpawn = true;
        this.rescueSpawnCooldown = snap.difficulty === 'hard' ? 6.5 : 8.5;
      }
      if (this.lastStance !== 'rescue_sovereign' || this.rescueAlertCooldown <= 0) {
        emitRescueAlert = true;
        this.rescueAlertCooldown = 12.0;
      }
    }

    if (directive.shouldRepairBridge && this.bridgeRepairCooldown <= 0) {
      triggerBridgeRepair = true;
      this.bridgeRepairCooldown = snap.difficulty === 'hard' ? 14.0 : 20.0;
    }

    if (directive.shouldRecruitSkyKite && this.skyKiteCooldown <= 0) {
      triggerSkyKiteSpawn = true;
      this.skyKiteCooldown = snap.difficulty === 'hard' ? 22.0 : 30.0;
    }

    this.lastStance = directive.stance;
    return {
      ...directive,
      triggerRescueSpawn,
      emitRescueAlert,
      triggerBridgeRepair,
      triggerSkyKiteSpawn
    };
  }
}
