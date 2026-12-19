import { getBuildingTierSpec } from '../../data/buildings';
import type {
  BuildingInstance,
  CampaignDef,
  CampaignStarBreakdown,
  GameMode,
  GrainOrb,
  SupplyCrate
} from '../../types';

export interface StarBreakdownInput {
  ownHp: number;
  ownMaxHp: number;
  pvpMode: string;
  gameMode: GameMode;
  campaign: CampaignDef;
  stageBossSlain: boolean;
  tacticalSiegeWin: boolean;
  stageCombosTriggered: number;
  stageElementalReactions: number;
}

export function computeCampaignStarBreakdown(input: StarBreakdownInput): CampaignStarBreakdown {
  const citadelHpRatio = Math.max(0, Math.min(1, input.ownHp / Math.max(1, input.ownMaxHp)));
  const citadelOk80 = citadelHpRatio >= 0.8;
  const stageBossNameZh = input.campaign.stageBossNameZh ?? '';
  const stageBossNameEn = input.campaign.stageBossNameEn ?? '';
  const hasStageBoss =
    input.pvpMode === 'campaign' &&
    (input.gameMode === 'defense' || input.gameMode === 'trial') &&
    Boolean(stageBossNameZh) &&
    input.campaign.victoryRule !== 'sandbox' &&
    input.campaign.victoryRule !== 'endless';

  let stars: 1 | 2 | 3;
  let capReasonZh: string | undefined;
  let capReasonEn: string | undefined;

  if (hasStageBoss) {
    if (input.tacticalSiegeWin) {
      stars = citadelHpRatio >= 0.45 ? 2 : 1;
      capReasonZh = `⚡ 速推敌营战术大捷（未斩杀【${stageBossNameZh}】，最高评定 ★★）`;
      capReasonEn = `⚡ Tactical Camp Rush Victory (Boss [${stageBossNameEn || stageBossNameZh}] unslain — capped at ★★)`;
    } else if (citadelOk80 && input.stageBossSlain) {
      stars = 3;
    } else if (citadelHpRatio >= 0.45) {
      stars = 2;
      if (citadelOk80 && !input.stageBossSlain) {
        capReasonZh = `未正面斩杀本关主将【${stageBossNameZh}】，暂评 ★★（斩将可补 ★★★）`;
        capReasonEn = `Stage Boss [${stageBossNameEn || stageBossNameZh}] not slain — capped at ★★ (slay Boss for ★★★)`;
      }
    } else {
      stars = 1;
    }
  } else {
    stars = citadelOk80 ? 3 : citadelHpRatio >= 0.45 ? 2 : 1;
  }

  return {
    stars,
    citadelHpRatio,
    citadelOk80,
    hasStageBoss,
    stageBossNameZh,
    stageBossNameEn,
    stageBossSlain: input.stageBossSlain,
    tacticalSiegeWin: input.tacticalSiegeWin,
    combosTriggered: input.stageCombosTriggered,
    elementalReactions: input.stageElementalReactions,
    capReasonZh,
    capReasonEn
  };
}

export interface BattlefieldSweepResult {
  grainDelta: number;
  ironDelta: number;
  coinsDelta: number;
  sweptOrbs: number;
  sweptCrates: number;
}

export function sweepBattlefieldSpoils(
  orbs: GrainOrb[],
  crates: SupplyCrate[]
): BattlefieldSweepResult {
  let grainDelta = 0;
  let ironDelta = 0;
  let coinsDelta = 0;
  let sweptOrbs = 0;

  for (const orb of orbs) {
    if (!orb.collected) {
      orb.collected = true;
      const kind = orb.kind ?? 'grain';
      if (kind === 'iron') {
        ironDelta += Math.round(orb.amount * 1.2);
      } else if (kind === 'masterwork') {
        ironDelta += 18;
        coinsDelta += 15;
      } else {
        grainDelta += Math.round(orb.amount * 1.2);
        if (orb.ironAmount) ironDelta += orb.ironAmount;
      }
      if (orb.coinsAmount) coinsDelta += orb.coinsAmount;
      sweptOrbs++;
    }
  }

  let sweptCrates = 0;
  for (const crate of crates) {
    if (!crate.collected) {
      crate.collected = true;
      sweptCrates++;
      if (crate.kind === 'resources') {
        grainDelta += 65;
        ironDelta += 25;
        coinsDelta += 18;
      }
    }
  }

  return {
    grainDelta,
    ironDelta,
    coinsDelta,
    sweptOrbs,
    sweptCrates
  };
}

export function computeFoundryDropBonusPct(buildings: readonly BuildingInstance[]): number {
  let foundryDropBonusPct = 0;
  for (const b of buildings) {
    if (b.defId === 'foundry') {
      const spec = getBuildingTierSpec('foundry', b.level);
      if (spec.lootDropBonusPct) {
        foundryDropBonusPct += spec.lootDropBonusPct;
      }
    }
  }
  return Math.min(0.36, foundryDropBonusPct);
}

export interface SettlementTierInput {
  gameMode: GameMode;
  won: boolean;
  isEndless: boolean;
  endlessWaveNum: number;
  developmentEra: number;
  pvpDifficulty: string;
  campaignIndex: number;
}

export function computeSettlementDifficultyTier(input: SettlementTierInput): number {
  if (input.gameMode === 'trial') return 4;
  if (input.gameMode === 'siege') return 3;
  if (input.isEndless) return Math.min(4, 1 + Math.floor(input.endlessWaveNum / 2));
  if (input.gameMode === 'development') return Math.min(4, input.developmentEra + (input.won ? 1 : 0));
  if (input.gameMode === 'pvp') return input.pvpDifficulty === 'hard' ? 3 : 2;
  return Math.max(1, Math.min(4, input.campaignIndex));
}

export interface TrialScoreInput {
  totalKills: number;
  bossesKilled: number;
  totalReactions: number;
  won: boolean;
  elapsedTotal: number;
}

export function computeTrialScore(input: TrialScoreInput): number {
  return (
    input.totalKills * 25 +
    input.bossesKilled * 400 +
    input.totalReactions * 35 +
    (input.won ? Math.max(200, Math.round(1200 - input.elapsedTotal * 3)) : 0)
  );
}
