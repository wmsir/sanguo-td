import type { EnemyKind } from '../../types';

export interface BossChargeSkillSpec {
  name: string;
  chargeSec: number;
  radius: number;
  heroDmg: number;
  bldDmg: number;
  shieldSec?: number;
  fortifyRadius?: number;
  color: string;
}

export interface BossInterruptRewardSpec {
  counterDmg: number;
  grainReward: number;
  comboEnergyReward: number;
  stunSec: number;
  armorBreakSec: number;
}

export const DEFAULT_BOSS_SIGNATURE_SPEC: Readonly<BossChargeSkillSpec> = {
  name: '猛将破阵吼',
  chargeSec: 2.3,
  radius: 135,
  heroDmg: 55,
  bldDmg: 70,
  color: '#ff4d4d'
};

export const BOSS_SIGNATURE_SPECS: Readonly<Partial<Record<EnemyKind, BossChargeSkillSpec>>> = {
  boss_huaxiong: {
    name: '温酒破阵斩',
    chargeSec: 2.4,
    radius: 145,
    heroDmg: 68,
    bldDmg: 95,
    color: '#ff4d4d'
  },
  boss_xiahoudun: {
    name: '刚烈拔矢冲',
    chargeSec: 2.3,
    radius: 155,
    heroDmg: 64,
    bldDmg: 85,
    shieldSec: 3.5,
    color: '#ff6b35'
  },
  boss_caoren: {
    name: '八门金锁阵',
    chargeSec: 2.5,
    radius: 175,
    heroDmg: 56,
    bldDmg: 75,
    fortifyRadius: 195,
    color: '#fbbf24'
  },
  boss_caocao_ship: {
    name: '横槊铁索炮',
    chargeSec: 2.4,
    radius: 220,
    heroDmg: 68,
    bldDmg: 105,
    color: '#f43f5e'
  }
};

export function getBossChargeSkillSpec(kind: EnemyKind): BossChargeSkillSpec {
  return BOSS_SIGNATURE_SPECS[kind] ?? DEFAULT_BOSS_SIGNATURE_SPEC;
}

export function computeBossInterruptRewards(
  enemyMaxHp: number,
  hasBossHunterBounty: boolean
): BossInterruptRewardSpec {
  const bountyMult = hasBossHunterBounty ? 2 : 1;
  return {
    counterDmg: Math.min(260, Math.max(60, Math.round(enemyMaxHp * 0.08))),
    grainReward: 40 * bountyMult,
    comboEnergyReward: 18 * bountyMult,
    stunSec: 1.6,
    armorBreakSec: 5.5
  };
}
