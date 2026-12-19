import { BUILDING_DEFS } from '../data/buildings';
import { COMBO_DEFS } from '../data/combos';
import { HERO_DEFS } from '../data/heroes';
import type { GameEngine } from '../engine/game';
import type { ComboId, HeroId, UndoBuildInfo } from '../types';

export interface ActiveBossHudInfo {
  uid: number;
  name: string;
  hp: number;
  maxHp: number;
  hpRatio: number;
  isFocused: boolean;
  chargingSkillName: string | null;
  chargeProgress: number;
}

export interface ReadyHeroUltInfo {
  uid: number;
  defId: HeroId;
  name: string;
  skillName: string;
}

export interface SynergyHintInfo {
  text: string;
  full: boolean;
}

export interface BestUpgradeHintInfo {
  buildingUid: number;
  label: string;
  targetLevel: number;
}

/**
 * Shared read-only battle HUD snapshot used across WeChat Canvas HUD,
 * Desktop DOM HUD, and Mobile DOM HUD to avoid duplicating derived combat rules.
 */
export interface BattleHudSnapshot {
  stageShortName: string;
  waveCurrent: number;
  waveTotal: number;
  grain: number;
  iron: number;
  techLevel: 1 | 2 | 3;
  techUpgradeCost: { grain: number; iron: number } | null;
  canUpgradeTech: boolean;
  ownHpRatio: number;
  enemyFortressHpRatio: number;
  enemyFortressBossLocked: boolean;
  activeBoss: ActiveBossHudInfo | null;
  reactionStreak: number;
  streakDamageBonusPct: number;
  killSpreeCount: number;
  comboEnergyPct: number;
  readyComboId: ComboId | null;
  synergyHint: SynergyHintInfo | null;
  readyHeroUlt: ReadyHeroUltInfo | null;
  bestUpgradeHint: BestUpgradeHintInfo | null;
  commanderArtilleryCdSec: number;
  commanderReinforceCdSec: number;
  timeScale: 1 | 2 | 3;
  speed3xUnlocked: boolean;
  canOfferRevive: boolean;
  canClaimDoubleReward: boolean;
  undoBuildInfo: UndoBuildInfo | null;
  canRerollStratagems: boolean;
}

export function getStreakDamageBonusPct(game: GameEngine): number {
  return Math.round((game.getStreakDamageMult() - 1) * 100);
}

export function getReadyComboId(game: GameEngine): ComboId | null {
  if (game.comboEnergy < 100) return null;
  for (const c of COMBO_DEFS) {
    if (game.isComboFullActive(c.id)) {
      return c.id;
    }
  }
  return null;
}

export function getActiveSynergyHint(game: GameEngine): SynergyHintInfo | null {
  const deployed = new Set(game.heroes.map((h) => h.defId));
  let best: { text: string; full: boolean; score: number } | null = null;
  for (const c of COMBO_DEFS) {
    const avail = c.heroes.filter((id) => game.campaign.availableHeroes.includes(id));
    const need = c.minCountForFull ?? c.heroes.length;
    if (avail.length < need) continue;
    const cur = c.heroes.filter((id) => deployed.has(id)).length;
    const full = cur >= need;
    const score = full ? 100 + cur : cur * 10;
    if (!best || score > best.score) {
      best = {
        text: full ? `★${c.name}✓` : `${c.name} ${cur}/${need}`,
        full,
        score
      };
    }
  }
  return best ? { text: best.text, full: best.full } : null;
}

export function buildBattleHudSnapshot(game: GameEngine): BattleHudSnapshot {
  const waveTotal = Math.max(1, game.campaign.waves.length);
  const waveCurrent = Math.min(waveTotal, game.currentWaveIdx + 1);
  const stageShortName = game.campaign.name.replace(/^第[一二三四五六]关\s*·\s*/, '');

  const techUpgradeCost = game.getTechUpgradeCost();
  const canUpgradeTech =
    techUpgradeCost !== null &&
    game.grain >= techUpgradeCost.grain &&
    game.iron >= techUpgradeCost.iron;

  const ownHpRatio = Math.max(0, Math.min(1, game.ownHp / Math.max(1, game.ownMaxHp)));
  const enemyFortressHpRatio = Math.max(
    0,
    Math.min(1, game.enemyFortressHp / Math.max(1, game.enemyFortressMaxHp))
  );

  const boss = game.getActiveBoss();
  const bossChargeRem = boss?.bossChargeTimer ?? 0;
  const bossChargeMax = Math.max(0.2, boss?.bossChargeMax ?? 2.4);
  const activeBoss: ActiveBossHudInfo | null = boss
    ? {
        uid: boss.uid,
        name: boss.name,
        hp: boss.hp,
        maxHp: boss.maxHp,
        hpRatio: Math.max(0, Math.min(1, boss.hp / Math.max(1, boss.maxHp))),
        isFocused: game.focusEnemyUid === boss.uid,
        chargingSkillName: bossChargeRem > 0 ? boss.bossChargeSkillName ?? '蓄力绝技' : null,
        chargeProgress: bossChargeRem > 0 ? Math.max(0, Math.min(1, 1 - bossChargeRem / bossChargeMax)) : 0
      }
    : null;

  const readyHero = game.heroes.find((h) => h.hp > 0 && h.rage >= 100) ?? null;
  const readyHeroUlt: ReadyHeroUltInfo | null = readyHero
    ? {
        uid: readyHero.uid,
        defId: readyHero.defId,
        name: HERO_DEFS[readyHero.defId].name,
        skillName: HERO_DEFS[readyHero.defId].skillName
      }
    : null;

  const bestUpg = game.getBestAutoUpgradeCandidate();
  const bestUpgradeHint: BestUpgradeHintInfo | null = bestUpg
    ? {
        buildingUid: bestUpg.building.uid,
        label: `⬆${BUILDING_DEFS[bestUpg.building.defId].name.slice(0, 2)}Lv${bestUpg.building.level + 1}`,
        targetLevel: bestUpg.building.level + 1
      }
    : null;

  return {
    stageShortName,
    waveCurrent,
    waveTotal,
    grain: Math.floor(game.grain),
    iron: Math.floor(game.iron),
    techLevel: game.techLevel,
    techUpgradeCost,
    canUpgradeTech,
    ownHpRatio,
    enemyFortressHpRatio,
    enemyFortressBossLocked: game.isEnemyFortressBossLocked(),
    activeBoss,
    reactionStreak: game.reactionStreak,
    streakDamageBonusPct: getStreakDamageBonusPct(game),
    killSpreeCount: game.killSpreeCount,
    comboEnergyPct: Math.min(100, Math.floor(game.comboEnergy)),
    readyComboId: getReadyComboId(game),
    synergyHint: getActiveSynergyHint(game),
    readyHeroUlt,
    bestUpgradeHint,
    commanderArtilleryCdSec: Math.ceil(game.commanderCooldowns.artillery),
    commanderReinforceCdSec: Math.ceil(game.commanderCooldowns.reinforce),
    timeScale: game.timeScale,
    speed3xUnlocked: game.speed3xUnlockedThisMatch,
    canOfferRevive: game.canOfferRevive(),
    canClaimDoubleReward: !game.doubleRewardClaimedThisMatch && Boolean(game.lastBattleLoot),
    undoBuildInfo: game.getUndoBuildInfo(),
    canRerollStratagems: game.canRerollStratagems()
  };
}
