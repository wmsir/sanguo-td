import type {
  ActiveWorldEvent,
  DevPhaseInfo,
  DevVictoryBriefing,
  DifficultyMode,
  DiplomaticFactionId,
  FactionDependencyLink,
  FactionMandateId,
  FactionMandateState,
  FlyingCapInfo,
  GranaryCapInfo,
  MandatePickerOption,
  RivalAiDirective,
  RivalAiSnapshot,
  RivalAiStance,
  WorldEventId,
  WorldEventOption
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

/** v3.7 Minimum elapsed match duration (10 minutes = 600s) before ANY Development Mode victory can finalize. */
export const MIN_DEV_VICTORY_SEC = 600;

/** v4.0 Overwhelming Advantage Acceleration thresholds (still strictly gated by MIN_DEV_VICTORY_SEC = 600s). */
export const OVERWHELMING_OUTPOST_RATIO = 0.75;
export const OVERWHELMING_BREACH_MIN = 2;
export const OVERWHELMING_CLOCK_MULT = 2.0;

/**
 * Computes Development Mode grand-strategy clock speed multiplier.
 * Advances at 2.0x ONLY when the player dominates >= 75% of strategic outposts AND has
 * breached the Enemy Sovereign at least twice; otherwise stays strictly at 1.0x.
 */
export function computeDevClockRate(
  playerOutposts: number,
  totalOutposts: number,
  enemySovereignBreachCount: number
): number {
  const safeTotal = Math.max(0, Math.floor(totalOutposts));
  const safePlayer = Math.max(0, Math.floor(playerOutposts));
  const safeBreaches = Math.max(0, Math.floor(enemySovereignBreachCount));
  if (
    safeTotal > 0 &&
    safePlayer / safeTotal >= OVERWHELMING_OUTPOST_RATIO &&
    safeBreaches >= OVERWHELMING_BREACH_MIN
  ) {
    return OVERWHELMING_CLOCK_MULT;
  }
  return 1.0;
}

/** v4.0 Wounded Hero HP threshold for smarter AI target focus (<= 40% HP). */
export const AI_WOUNDED_HERO_HP_RATIO = 0.4;

export interface ThreatenedBridgeCandidate {
  id: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  state: 'intact' | 'damaged' | 'destroyed' | 'repairing';
}

export interface Point2DLike {
  x: number;
  y: number;
}

/**
 * Evaluates strategic bridges to identify the highest-priority threatened bridge for AI reinforcement:
 * prioritizes intact/damaged bridges under active player assault (units within 190px) or below 85% HP.
 */
export function evaluateThreatenedBridge(
  bridges: readonly ThreatenedBridgeCandidate[],
  playerUnits: readonly Point2DLike[],
  enemyHome: Point2DLike
): ThreatenedBridgeCandidate | null {
  let best: ThreatenedBridgeCandidate | null = null;
  let bestScore = 0;
  for (const br of bridges) {
    if (br.state === 'destroyed') continue;
    let nearbyThreats = 0;
    for (const u of playerUnits) {
      if (Math.hypot(u.x - br.x, u.y - br.y) <= 190) {
        nearbyThreats++;
      }
    }
    const hpRatio = br.hp / Math.max(1, br.maxHp);
    const isDamaged = br.state === 'damaged' || hpRatio < 0.85;
    if (nearbyThreats === 0 && !isDamaged) continue;
    const distHome = Math.hypot(br.x - enemyHome.x, br.y - enemyHome.y);
    const score = nearbyThreats * 120 + (1 - hpRatio) * 140 - distHome * 0.04;
    if (score > bestScore) {
      bestScore = score;
      best = br;
    }
  }
  return best;
}

/** v3.7 Grand-strategy match phase boundaries (seconds). */
export const DEV_PHASE_2_START_SEC = 210;
export const DEV_PHASE_3_START_SEC = 420;

// ==================== v3.6 / v3.7 Asymmetric Mandates (天命任务) & Diplomacy Constants ====================

export interface MandateDef {
  id: FactionMandateId;
  icon: string;
  nameZh: string;
  nameEn: string;
  descZh: string;
  descEn: string;
  dependencyHintZh: string;
  dependencyHintEn: string;
  requiresAlliance: boolean;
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
    descZh: '10 分钟止戈和平 + 至少缔结 1 份同盟/互市，满 10:00 霸业大限即可登基胜出',
    descEn: 'Maintain 600s of cumulative peace + forge at least 1 alliance/trade pact until the 10:00 decree unlocks',
    dependencyHintZh: '依存：须与江东或曹魏维持停战/同盟（互市生效 +25% 粮钱与加速和平）',
    dependencyHintEn: 'Dependency: Maintain truce/alliance with Wu or Wei (Trade Synergy grants +25% income)',
    requiresAlliance: true,
    targetValue: 600,
    unitZh: '秒和平',
    unitEn: 's peace',
    color: '#64df85'
  },
  conqueror: {
    id: 'conqueror',
    icon: '⚔',
    nameZh: '拓土开疆',
    nameEn: 'Conqueror',
    descZh: '占领 5 座城池据点并稳守至 10:00 霸业大限，威加海内即刻大捷',
    descEn: 'Capture and hold 5 strategic strongholds until the 10:00 imperial decree unlocks',
    dependencyHintZh: '依存：与强敌争夺城寨要隘；若结盟江东可获合纵联防 +15% 防御与援军',
    dependencyHintEn: 'Dependency: Contests strongholds with rivals; allying with Wu provides +15% coalition defense',
    requiresAlliance: false,
    targetValue: 5,
    unitZh: '座城寨',
    unitEn: 'strongholds',
    color: '#ff6b6b'
  },
  prosperity: {
    id: 'prosperity',
    icon: '🏘',
    nameZh: '富国安民',
    nameEn: 'Grand Prosperity',
    descZh: '发展至 100 人口并保持商路互市，满 10:00 霸业大限即达盛世登基',
    descEn: 'Grow to 100 realm population with active trade synergy and hold until the 10:00 decree unlocks',
    dependencyHintZh: '依存：与邻邦停战/同盟开启商路互市（+25% 粮钱产出 & 每 15 秒额外 +1 人口）',
    dependencyHintEn: 'Dependency: Peace or alliance activates Trade Synergy (+25% grain/coins & +1 pop every 15s)',
    requiresAlliance: false,
    targetValue: 100,
    unitZh: '万人口',
    unitEn: 'population',
    color: '#ffd166'
  },
  sovereign_hunt: {
    id: 'sovereign_hunt',
    icon: '👑',
    nameZh: '擒贼擒王',
    nameEn: 'Sovereign Hunt',
    descZh: '10:00 霸业总攻后生擒敌方主公；10:00 前击破御阵可先夺破阵重赏并削弱敌营护卫',
    descEn: 'Capture the Rival Sovereign after 10:00 unlocks; early breaches award heavy bounties & weaken royal guards',
    dependencyHintZh: '依存：合纵牵制邻邦或强攻破阵削弱敌营护卫，待 10:00 霸业总攻一举擒王',
    dependencyHintEn: 'Dependency: Ally to split enemy defenders and raid early for breach bounties before the 10:00 capture',
    requiresAlliance: false,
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

// ==================== v3.7 Grand-Strategy Phases, Faction Dependencies & World Events ====================

export interface WorldEventDef {
  id: WorldEventId;
  titleZh: string;
  titleEn: string;
  descZh: string;
  descEn: string;
  icon: string;
  durationSec: number;
  options: [WorldEventOption, WorldEventOption];
}

export const WORLD_EVENT_DEFS: Record<WorldEventId, WorldEventDef> = {
  bumper_harvest: {
    id: 'bumper_harvest',
    titleZh: '丰年瑞雪',
    titleEn: 'Bumper Snow Harvest',
    descZh: '瑞雪兆丰年，关中粮仓盈满！可自留囤粮充实军需，或遣使赠粮修好江东。',
    descEn: 'Auspicious winter snow fills the granaries! Stockpile surplus grain or gift Wu for diplomatic goodwill.',
    icon: '🌾',
    durationSec: 32,
    options: [
      {
        id: 'hoard_grain',
        labelZh: '🌾 自留囤粮',
        labelEn: '🌾 Stockpile Grain',
        descZh: '+120 粮草，且 30 秒内全营产粮 +50%',
        descEn: '+120 Grain & +50% grain income for 30s'
      },
      {
        id: 'gift_wu',
        labelZh: '🤝 赠粮修好',
        labelEn: '🤝 Gift Wu Goodwill',
        descZh: '江东好感 +28，且我方治下人口 +4',
        descEn: '+28 Wu goodwill & +4 realm population'
      }
    ]
  },
  east_wind: {
    id: 'east_wind',
    titleZh: '东南东风',
    titleEn: 'East Wind Gale',
    descZh: '江面骤起东南东风！可催动天工火鸢与火攻疾袭敌营，或顺风放鹰驱散全图迷雾。',
    descEn: 'An East Wind sweeps the river! Surge Sky War Kites & fire attacks, or scout through all fog of war.',
    icon: '🌀',
    durationSec: 30,
    options: [
      {
        id: 'sky_surge',
        labelZh: '🦅 飞鸢疾袭',
        labelEn: '🦅 Aerial Surge',
        descZh: '35 秒内天工火鸢与远程战力 +40%',
        descEn: '+40% Sky War Kite & ranged combat power for 35s'
      },
      {
        id: 'clear_fog',
        labelZh: '👁 顺风扩哨',
        labelEn: '👁 Windborne Recon',
        descZh: '全图战争迷雾探测 18 秒，尽览敌阵桥梁动向',
        descEn: 'Reveal full battlefield fog of war for 18s'
      }
    ]
  },
  supply_convoy: {
    id: 'supply_convoy',
    titleZh: '运粮车队',
    titleEn: 'Imperial Supply Convoy',
    descZh: '中路官道惊现黄金运粮车队！可派军抢夺中路空投黄金粮车，或稳征收税充实国库。',
    descEn: 'An unguarded golden supply convoy crosses the central road! Drop golden crates mid-map or levy emergency funds.',
    icon: '📦',
    durationSec: 30,
    options: [
      {
        id: 'airdrop_convoy',
        labelZh: '🎁 抢夺黄金粮车',
        labelEn: '🎁 Seize Golden Crates',
        descZh: '地图中路空投 3 批黄金粮铁补给箱，速遣兵马抢收',
        descEn: 'Drop 3 golden grain/iron supply crates along the center theater'
      },
      {
        id: 'levy_treasury',
        labelZh: '💰 稳征收税',
        labelEn: '💰 Secure War Levy',
        descZh: '立刻获得 +95 粮草、+75 精铁、+80 军饷',
        descEn: 'Immediately gain +95 Grain, +75 Iron & +80 Coins'
      }
    ]
  },
  diplomatic_envoy: {
    id: 'diplomatic_envoy',
    titleZh: '诸侯密使',
    titleEn: 'Secret Envoy',
    descZh: '邻邦密使连夜入营议事！可献铁换粮充实屯田，或趁势压低合纵结盟与停战花费。',
    descEn: 'A secret envoy arrives under cover of night! Trade iron for surplus grain, or halve diplomacy costs.',
    icon: '📜',
    durationSec: 32,
    options: [
      {
        id: 'iron_for_grain',
        labelZh: '⚖ 献铁换粮',
        labelEn: '⚖ Trade Iron for Grain',
        descZh: '以 45 精铁换取 +180 粮草与 +60 军饷（铁不足时赠 90 粮）',
        descEn: 'Exchange 45 Iron for +180 Grain & +60 Coins (+90 Grain if low on iron)'
      },
      {
        id: 'diplomacy_discount',
        labelZh: '🕊 结盟降价',
        labelEn: '🕊 Diplomatic Leverage',
        descZh: '江东与曹魏好感各 +18，且 45 秒内赠粮停战花费减半',
        descEn: '+18 goodwill with Wu & Wei + 50% diplomacy cost discount for 45s'
      }
    ]
  },
  river_flood: {
    id: 'river_flood',
    titleZh: '暴雨涨江',
    titleEn: 'Torrential River Flood',
    descZh: '上游暴雨倾盆，江水暴涨冲击要津桥梁！可紧急抢固桥梁城防，或借暴雨掩护奇袭敌军。',
    descEn: 'Upstream storms swell the river against every bridge! Reinforce bridges immediately or strike under cover of rain.',
    icon: '🌊',
    durationSec: 30,
    options: [
      {
        id: 'fortify_bridges',
        labelZh: '🔨 抢固桥梁',
        labelEn: '🔨 Fortify Bridges',
        descZh: '所有桥梁恢复 +450 耐久并强化城防减伤 20%（30秒）',
        descEn: 'Restore +450 HP to all bridges & fortify defenses +20% for 30s'
      },
      {
        id: 'storm_raid',
        labelZh: '⚡ 趁雨突袭',
        labelEn: '⚡ Storm Assault',
        descZh: '敌军移速 -25%，我方三军移速与攻速 +20%（22秒）',
        descEn: 'Slow enemy movement -25% & boost allied speed/attack +20% for 22s'
      }
    ]
  }
};

export const ALL_WORLD_EVENT_IDS: readonly WorldEventId[] = [
  'bumper_harvest',
  'east_wind',
  'supply_convoy',
  'diplomatic_envoy',
  'river_flood'
];

export const WORLD_EVENT_LIST: readonly WorldEventDef[] = ALL_WORLD_EVENT_IDS.map(
  (id) => WORLD_EVENT_DEFS[id]
);

export function isWorldEventId(val: unknown): val is WorldEventId {
  return typeof val === 'string' && val in WORLD_EVENT_DEFS;
}

export function createActiveWorldEvent(id: WorldEventId): ActiveWorldEvent {
  const def = WORLD_EVENT_DEFS[id];
  return {
    id: def.id,
    titleZh: def.titleZh,
    titleEn: def.titleEn,
    descZh: def.descZh,
    descEn: def.descEn,
    icon: def.icon,
    remainingSec: def.durationSec,
    totalSec: def.durationSec,
    resolved: false,
    options: def.options.map((opt) => ({ ...opt }))
  };
}

/**
 * Maps elapsed Development Mode match time (seconds) into the 3-act grand-strategy arc:
 * - `0..210s`   -> Phase 1 (`前期·拓荒筑营`)
 * - `210..420s` -> Phase 2 (`中期·合纵连横`)
 * - `420s+`     -> Phase 3 (`后期·决胜天命`)
 */
export function getDevPhaseInfo(elapsedSec: number): DevPhaseInfo {
  const safeSec = Math.max(0, Number.isFinite(elapsedSec) ? elapsedSec : 0);
  if (safeSec < DEV_PHASE_2_START_SEC) {
    return {
      phaseIndex: 1,
      phaseNameZh: '前期·拓荒筑营',
      phaseNameEn: 'Phase I · Frontier Expansion',
      descZh: '广建粮仓工坊、遣斥候探明敌营，尽早开启江东互市并抢占要津据点',
      descEn: 'Build granaries & foundries, scout the fog, open trade routes, and claim early strongholds',
      nextPhaseSec: DEV_PHASE_2_START_SEC
    };
  }
  if (safeSec < DEV_PHASE_3_START_SEC) {
    return {
      phaseIndex: 2,
      phaseNameZh: '中期·合纵连横',
      phaseNameEn: 'Phase II · Coalition & Diplomacy',
      descZh: '合纵结盟激活互市与联防增益，争夺桥梁城寨并把握天下奇遇抉择',
      descEn: 'Forge alliances for trade & coalition bonuses, contest bridges & strongholds, and seize world events',
      nextPhaseSec: DEV_PHASE_3_START_SEC
    };
  }
  return {
    phaseIndex: 3,
    phaseNameZh: '后期·决胜天命',
    phaseNameEn: 'Phase III · Imperial Reckoning',
    descZh: '10:00 霸业大限将至！满 10 分钟后达成天命任务或生擒敌方主公即可定鼎三国',
    descEn: 'The 10:00 imperial reckoning nears! Complete your Mandate or capture the Rival Sovereign once unlocked',
    nextPhaseSec: null
  };
}

export const DEFAULT_DEV_DEFEAT_RULES_ZH: readonly string[] = [
  '👑 我方主公被敌军生擒，三军失主溃散即判败北',
  '💀 我方主城倾覆且麾下城寨、名将与兵力全军覆没（势力灭亡），立刻判负',
  '⏳ 10:00 霸业大限解封后，非同盟敌国率先达成天命任务即判败北'
];

export const DEFAULT_DEV_DEFEAT_RULES_EN: readonly string[] = [
  '👑 Your Sovereign is captured by enemy forces — immediate defeat',
  '💀 Your Citadel falls and all allied strongholds, heroes & troops are wiped out (Total Elimination)',
  '⏳ After the 10:00 imperial lock lifts, an un-allied rival completes their Mandate first'
];

function isEconomicOrPeaceMandate(mandate: FactionMandateId): boolean {
  return mandate === 'prosperity' || mandate === 'peacekeeper';
}

function isAggressiveMandate(mandate: FactionMandateId): boolean {
  return mandate === 'conqueror' || mandate === 'sovereign_hunt';
}

/**
 * Generates live inter-faction strategic dependencies between `player`, `wei`, and `wu`
 * based on their assigned asymmetric Mandates and live diplomatic relations:
 * - `trade_synergy`: active when peaceful (`truce` / `allied`) with a Prosperity/Peacekeeper partner
 *   (`+25% 粮钱产出 & +1 人口/15s`).
 * - `coalition_buffer`: active when `allied` with Wu/Wei against an aggressive rival
 *   (`+15% 防御与盟邦援军`).
 * - `rival_clash`: active when competing at `war` over strongholds or Sovereign supremacy.
 */
export function buildFactionDependencies(
  mandates: Record<DiplomaticFactionId, FactionMandateState>
): FactionDependencyLink[] {
  const player = mandates.player;
  const wei = mandates.wei;
  const wu = mandates.wu;
  const playerAlive = !player.eliminated;

  // 1. Trade Synergy (`商路互市`): link player with Wu/Wei economic or peace partner
  let tradePartner: 'wu' | 'wei' = 'wu';
  if (wu.eliminated && !wei.eliminated) {
    tradePartner = 'wei';
  } else if (
    !isEconomicOrPeaceMandate(player.mandate) &&
    !isEconomicOrPeaceMandate(wu.mandate) &&
    isEconomicOrPeaceMandate(wei.mandate) &&
    !wei.eliminated
  ) {
    tradePartner = 'wei';
  }
  const tpState = mandates[tradePartner];
  const tradeMandateMatch =
    isEconomicOrPeaceMandate(player.mandate) || isEconomicOrPeaceMandate(tpState.mandate);
  const tradeActive =
    playerAlive &&
    !tpState.eliminated &&
    tradeMandateMatch &&
    (tpState.relation === 'allied' || tpState.relation === 'truce');
  const tradePartnerZh = tradePartner === 'wu' ? '江东孙吴' : '曹魏霸府';
  const tradePartnerEn = tradePartner === 'wu' ? 'Wu' : 'Wei';

  const tradeLink: FactionDependencyLink = {
    from: 'player',
    to: tradePartner,
    kind: 'trade_synergy',
    labelZh: `商路互市 · ${tradePartnerZh}`,
    labelEn: `Trade Synergy · ${tradePartnerEn}`,
    active: tradeActive,
    bonusZh: '停战或同盟生效：+25% 粮钱产出 & 每 15 秒 +1 人口',
    bonusEn: 'Active on Truce/Alliance: +25% grain & coins + 1 pop / 15s'
  };

  // 2. Coalition Buffer (`合纵联防`): ally with non-primary aggressor (Wu preferred) against Conqueror/Hunter
  let bufferPartner: 'wu' | 'wei' = 'wu';
  if (wu.eliminated && !wei.eliminated) {
    bufferPartner = 'wei';
  } else if (wu.mandate === 'conqueror' && wei.mandate !== 'conqueror' && !wei.eliminated) {
    bufferPartner = 'wei';
  }
  const bpState = mandates[bufferPartner];
  const threatId: 'wei' | 'wu' = bufferPartner === 'wu' ? 'wei' : 'wu';
  const threatState = mandates[threatId];
  const bufferActive =
    playerAlive &&
    !bpState.eliminated &&
    bpState.relation === 'allied';
  const bufferPartnerZh = bufferPartner === 'wu' ? '江东' : '曹魏';
  const bufferPartnerEn = bufferPartner === 'wu' ? 'Wu' : 'Wei';
  const threatZh = threatId === 'wei' ? '曹魏' : '江东';
  const threatEn = threatId === 'wei' ? 'Wei' : 'Wu';
  const threatTagZh = isAggressiveMandate(threatState.mandate) ? `抗衡${threatZh}强攻` : `稳固侧翼防线`;
  const threatTagEn = isAggressiveMandate(threatState.mandate) ? `Counter ${threatEn}` : `Flank Defense`;

  const coalitionLink: FactionDependencyLink = {
    from: 'player',
    to: bufferPartner,
    kind: 'coalition_buffer',
    labelZh: `合纵联防 · 结盟${bufferPartnerZh}${threatTagZh}`,
    labelEn: `Coalition Buffer · Ally ${bufferPartnerEn} (${threatTagEn})`,
    active: bufferActive,
    bonusZh: '同盟生效：全军防御 +15% 并获盟邦援军策应',
    bonusEn: 'Active on Alliance: +15% army defense & coalition reinforcements'
  };

  // 3. Rival Clash (`霸业竞逐`): active military conflict over strongholds or Sovereign supremacy
  let clashTarget: 'wei' | 'wu' = 'wei';
  if (wei.eliminated && !wu.eliminated) {
    clashTarget = 'wu';
  } else if (wei.relation === 'allied' && wu.relation === 'war' && !wu.eliminated) {
    clashTarget = 'wu';
  }
  const clashState = mandates[clashTarget];
  const clashActive =
    playerAlive &&
    !clashState.eliminated &&
    clashState.relation === 'war';
  const strongholdClash =
    player.mandate === 'conqueror' || clashState.mandate === 'conqueror';
  const clashTargetZh = clashTarget === 'wei' ? '曹魏霸府' : '江东孙吴';
  const clashTargetEn = clashTarget === 'wei' ? 'Wei' : 'Wu';

  const clashLink: FactionDependencyLink = {
    from: 'player',
    to: clashTarget,
    kind: 'rival_clash',
    labelZh: strongholdClash
      ? `城寨争夺 · 对峙${clashTargetZh}`
      : `天命竞逐 · 对峙${clashTargetZh}`,
    labelEn: strongholdClash
      ? `Stronghold Clash · vs ${clashTargetEn}`
      : `Mandate Rivalry · vs ${clashTargetEn}`,
    active: clashActive,
    bonusZh: strongholdClash
      ? '交战生效：攻克城寨夺取双倍战功，压制敌方拓土与粮仓上限'
      : '交战生效：击退敌军与破阵掠获重赏，压制敌方天命进度',
    bonusEn: strongholdClash
      ? 'Active at War: Capturing strongholds slows enemy expansion & caps their granaries'
      : 'Active at War: Combat & breach raids earn heavy bounties & stall rival Mandate'
  };

  return [tradeLink, coalitionLink, clashLink];
}

/**
 * Convenience builder for the Opening & Live Development Mode Victory Charter (`DevVictoryBriefing`).
 */
export function buildDevVictoryBriefing(
  elapsedSec: number,
  mandates: Record<DiplomaticFactionId, FactionMandateState>,
  minVictorySec = MIN_DEV_VICTORY_SEC
): DevVictoryBriefing {
  const safeElapsed = Math.max(0, Number.isFinite(elapsedSec) ? elapsedSec : 0);
  const safeMin = Math.max(60, Math.floor(minVictorySec));
  const phase = getDevPhaseInfo(safeElapsed);
  const remainingLockSec = Math.max(0, Math.ceil(safeMin - safeElapsed));
  return {
    minVictorySec: safeMin,
    elapsedSec: safeElapsed,
    victoryUnlocked: safeElapsed >= safeMin,
    remainingLockSec,
    phaseIndex: phase.phaseIndex,
    phaseNameZh: phase.phaseNameZh,
    phaseNameEn: phase.phaseNameEn,
    playerMandate: { ...mandates.player },
    dependencies: buildFactionDependencies(mandates),
    defeatRulesZh: [...DEFAULT_DEV_DEFEAT_RULES_ZH],
    defeatRulesEn: [...DEFAULT_DEV_DEFEAT_RULES_EN]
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
