import type {
  DifficultyMode,
  GranaryCapInfo,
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
 * Pure strategic evaluation for the Rival AI commander in v3.5.0 Grand Strategy mode:
 * - Strictly honors the symmetric Territory Granary Cap (`3 + aiCapturedTerritories`)
 * - Scales economy/construction tempo proportionally to captured territories
 * - Triggers immediate `rescue_sovereign` (`回师护驾`) recall when the Enemy Sovereign is
 *   under threat (`enemySovereignHpRatio < 0.78 || enemySovereignCapturing`)
 * - Recommends contesting neutral/player territory strongholds and deploying counter-recon hounds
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
    alertNoteZh,
    alertNoteEn
  };
}

export interface RivalAiTickOutput extends RivalAiDirective {
  /** True when the engine should spawn an immediate Sovereign guard reinforcement */
  triggerRescueSpawn: boolean;
  /** True when the engine should emit a fresh rescue alert toast/log (cooldown-gated) */
  emitRescueAlert: boolean;
}

/**
 * Stateful Grand Strategy AI advisor for `GameEngine`.
 * Wraps `evaluateRivalAiDirective` with clean cooldowns so `game.ts` can tick it every frame
 * for `回师护驾` guard reinforcements and battle alerts without spam.
 */
export class RivalGrandStrategyAI {
  private rescueSpawnCooldown = 0;
  private rescueAlertCooldown = 0;
  private lastStance: RivalAiStance = 'expand';

  reset(): void {
    this.rescueSpawnCooldown = 0;
    this.rescueAlertCooldown = 0;
    this.lastStance = 'expand';
  }

  getLastStance(): RivalAiStance {
    return this.lastStance;
  }

  tick(dt: number, snap: RivalAiSnapshot): RivalAiTickOutput {
    const safeDt = Math.max(0, Number.isFinite(dt) ? dt : 0);
    this.rescueSpawnCooldown = Math.max(0, this.rescueSpawnCooldown - safeDt);
    this.rescueAlertCooldown = Math.max(0, this.rescueAlertCooldown - safeDt);

    const directive = evaluateRivalAiDirective(snap);
    let triggerRescueSpawn = false;
    let emitRescueAlert = false;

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

    this.lastStance = directive.stance;
    return {
      ...directive,
      triggerRescueSpawn,
      emitRescueAlert
    };
  }
}
