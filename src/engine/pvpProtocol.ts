import { isDevMapArchetypeId, isSpawnCornerId } from '../data/devMapGenerator';
import {
  SiegeRole,
  SiegeScenarioId,
  isSiegeRole,
  isSiegeScenarioId
} from '../data/siegeScenarios';
import type {
  DevMapArchetypeId,
  DiplomacyActionKind,
  DiplomacyRelation,
  DiplomaticFactionId,
  EnemyKind,
  FactionMandateId,
  RivalBaseSnapshot,
  SpawnCornerId
} from '../types';
import { isFactionMandateId } from './rivalAi';

export type {
  DevMapArchetypeId,
  DiplomacyActionKind,
  DiplomacyRelation,
  DiplomaticFactionId,
  FactionMandateId,
  RivalBaseSnapshot,
  SiegeRole,
  SiegeScenarioId,
  SpawnCornerId
};

/**
 * Battle mode selector:
 * - `campaign`: classic 5-stage Three Kingdoms campaign
 * - `pvp_ai`: offline 1v1 competitive Send-Raid PvP vs AI Rival Commander
 * - `pvp_host`: online WebRTC P2P 1v1 PvP (room creator)
 * - `pvp_guest`: online WebRTC P2P 1v1 PvP (room joiner)
 */
export type PvpMode = 'campaign' | 'pvp_ai' | 'pvp_host' | 'pvp_guest';

export function isPvpMode(mode: PvpMode): boolean {
  return mode !== 'campaign';
}

export function isOnlinePvpMode(mode: PvpMode): boolean {
  return mode === 'pvp_host' || mode === 'pvp_guest';
}

/**
 * Send-Raid units players purchase in 1v1 PvP.
 * Sending a Raid spawns real enemies on the opponent's battlefield AND permanently
 * boosts the sender's Grain/Iron income rate (dual-base RTS / lane-push economy loop).
 */
export type RaidUnitId =
  | 'raid_infantry'
  | 'raid_archer'
  | 'raid_cavalry'
  | 'raid_ram'
  | 'raid_boss'
  | 'raid_caoren';

export interface RaidUnitDef {
  id: RaidUnitId;
  name: string;
  shortName: string;
  desc: string;
  enemyKind: EnemyKind;
  /** Number of enemy units spawned in the opponent's target lane */
  count: number;
  /** Spawn stagger interval in seconds when count > 1 */
  spacingSec: number;
  grainCost: number;
  ironCost: number;
  cooldownSec: number;
  minTechLevel: 1 | 2 | 3;
  /** Permanent Grain/sec income bonus granted to sender */
  incomeGrainBonus: number;
  /** Permanent Iron/sec income bonus granted to sender */
  incomeIronBonus: number;
  /** Immediate siege pressure damage dealt against rival's citadel/morale */
  directSiegeDmg: number;
  /** Accent color for HUD card badges & VFX */
  color: string;
  /** Sprite/portrait key matching assets.ts (e.g. 'enemy_cavalry') */
  iconKey: string;
  /** Compact income badge string for card UI */
  incomeBadge: string;
}

export const RAID_DEFS: Record<RaidUnitId, RaidUnitDef> = {
  raid_infantry: {
    id: 'raid_infantry',
    name: '奇袭甲士',
    shortName: '奇袭步卒',
    desc: '向对手战线派出2名重甲步卒施压，永久提升产粮+1.5/s、产铁+0.4/s，并造成45点奇袭震慑！',
    enemyKind: 'infantry',
    count: 2,
    spacingSec: 0.7,
    grainCost: 55,
    ironCost: 15,
    cooldownSec: 4,
    minTechLevel: 1,
    incomeGrainBonus: 1.5,
    incomeIronBonus: 0.4,
    directSiegeDmg: 45,
    color: '#e07a5f',
    iconKey: 'enemy_infantry',
    incomeBadge: '+1.5粮/s'
  },
  raid_archer: {
    id: 'raid_archer',
    name: '连弩伏兵',
    shortName: '连弩伏兵',
    desc: '向对手战线派出2名远程连弩弓手消耗前排，永久产粮+2.0/s、产铁+0.7/s，造成65点奇袭震慑！',
    enemyKind: 'archer',
    count: 2,
    spacingSec: 0.8,
    grainCost: 75,
    ironCost: 25,
    cooldownSec: 5,
    minTechLevel: 1,
    incomeGrainBonus: 2.0,
    incomeIronBonus: 0.7,
    directSiegeDmg: 65,
    color: '#f2cc8f',
    iconKey: 'enemy_archer',
    incomeBadge: '+2.0粮/s'
  },
  raid_cavalry: {
    id: 'raid_cavalry',
    name: '虎豹铁骑',
    shortName: '虎豹铁骑',
    desc: '派出2名高速奔腾的虎豹铁骑突袭薄弱战线，永久产粮+3.0/s、产铁+1.1/s，造成105点破阵冲击！',
    enemyKind: 'cavalry',
    count: 2,
    spacingSec: 0.9,
    grainCost: 105,
    ironCost: 40,
    cooldownSec: 7,
    minTechLevel: 1,
    incomeGrainBonus: 3.0,
    incomeIronBonus: 1.1,
    directSiegeDmg: 105,
    color: '#c77dff',
    iconKey: 'enemy_cavalry',
    incomeBadge: '+3.0粮/s'
  },
  raid_ram: {
    id: 'raid_ram',
    name: '破城冲车',
    shortName: '破城冲车',
    desc: '【T2解锁】派出重装攻城冲车直撞敌方防线，永久产粮+4.0/s、产铁+1.6/s，造成165点攻城震荡！',
    enemyKind: 'ram',
    count: 1,
    spacingSec: 0,
    grainCost: 135,
    ironCost: 65,
    cooldownSec: 11,
    minTechLevel: 2,
    incomeGrainBonus: 4.0,
    incomeIronBonus: 1.6,
    directSiegeDmg: 165,
    color: '#ff9f1c',
    iconKey: 'enemy_ram',
    incomeBadge: '+4.0粮/s'
  },
  raid_boss: {
    id: 'raid_boss',
    name: '无双猛将',
    shortName: '猛将压阵',
    desc: '【T2解锁】派遣猛将华雄亲自突袭对手全线，永久产粮+6.5/s、产铁+2.8/s，造成280点霸王震慑！',
    enemyKind: 'boss_huaxiong',
    count: 1,
    spacingSec: 0,
    grainCost: 220,
    ironCost: 110,
    cooldownSec: 22,
    minTechLevel: 2,
    incomeGrainBonus: 6.5,
    incomeIronBonus: 2.8,
    directSiegeDmg: 280,
    color: '#ff4d6d',
    iconKey: 'boss_huaxiong',
    incomeBadge: '+6.5粮/s'
  },
  raid_caoren: {
    id: 'raid_caoren',
    name: '铁壁曹仁冲锋',
    shortName: '铁壁曹仁',
    desc: '【T3解锁】派遣八门金锁曹仁率重甲亲卫碾压对手防线，永久产粮+9.5/s、产铁+4.2/s，造成390点铁壁震荡！',
    enemyKind: 'boss_caoren',
    count: 1,
    spacingSec: 0,
    grainCost: 310,
    ironCost: 160,
    cooldownSec: 28,
    minTechLevel: 3,
    incomeGrainBonus: 9.5,
    incomeIronBonus: 4.2,
    directSiegeDmg: 390,
    color: '#b5179e',
    iconKey: 'boss_caoren',
    incomeBadge: '+9.5粮/s'
  }
};

export const RAID_LIST: RaidUnitDef[] = [
  RAID_DEFS.raid_infantry,
  RAID_DEFS.raid_archer,
  RAID_DEFS.raid_cavalry,
  RAID_DEFS.raid_ram,
  RAID_DEFS.raid_boss,
  RAID_DEFS.raid_caoren
];

export function getRaidDef(id: RaidUnitId): RaidUnitDef {
  return RAID_DEFS[id];
}

export function canAffordRaid(
  raidId: RaidUnitId,
  grain: number,
  iron: number,
  techLevel: 1 | 2 | 3,
  cooldownRemaining: number
): { ok: boolean; reason?: string } {
  const def = RAID_DEFS[raidId];
  if (techLevel < def.minTechLevel) {
    return { ok: false, reason: `需主营升至 T${def.minTechLevel} 解锁` };
  }
  if (cooldownRemaining > 0.05) {
    return { ok: false, reason: `调兵冷却中 (${Math.ceil(cooldownRemaining)}s)` };
  }
  if (grain < def.grainCost) {
    return { ok: false, reason: `粮草不足 (需 ${def.grainCost})` };
  }
  if (iron < def.ironCost) {
    return { ok: false, reason: `铁矿不足 (需 ${def.ironCost})` };
  }
  return { ok: true };
}

/**
 * v2.3 Three Kingdoms Military-Order PvP Emotes + backward-compatible legacy emotes.
 */
export type PvpEmoteId = 'challenge' | 'raid' | 'respect' | 'defend';

export type LegacyEmoteId =
  | 'attack_mid'
  | 'hold_line'
  | 'combo_taunt'
  | 'gg'
  | 'lubu_charge'
  | 'snipe_warn';

export type EmoteId = PvpEmoteId | LegacyEmoteId;

export interface PvpEmoteDef {
  id: PvpEmoteId;
  icon: string;
  text: string;
  shortLabel: string;
  color: string;
}

export interface EmoteDef {
  id: EmoteId;
  icon: string;
  text: string;
  shortLabel: string;
  color: string;
}

export const PVP_EMOTE_LIST: PvpEmoteDef[] = [
  { id: 'challenge', icon: '⚔', text: '⚔ 放马过来！', shortLabel: '⚔ 放马过来', color: '#ff6b6b' },
  { id: 'raid', icon: '🔥', text: '🔥 吃我奇袭！', shortLabel: '🔥 吃我奇袭', color: '#ff9f1c' },
  { id: 'respect', icon: '👏', text: '👏 妙计佩服！', shortLabel: '👏 妙计佩服', color: '#ffd166' },
  { id: 'defend', icon: '🛡', text: '🛡 休想破城！', shortLabel: '🛡 休想破城', color: '#4cc9f0' }
];

const PVP_EMOTES_RECORD: Record<PvpEmoteId, PvpEmoteDef> = {
  challenge: PVP_EMOTE_LIST[0],
  raid: PVP_EMOTE_LIST[1],
  respect: PVP_EMOTE_LIST[2],
  defend: PVP_EMOTE_LIST[3]
};

/**
 * Supports BOTH keyed lookup (`PVP_EMOTES[id]`) and iteration (`for (const em of PVP_EMOTES)`)
 * for 100% backward compatibility with existing HUD loops.
 */
export const PVP_EMOTES: Record<PvpEmoteId, PvpEmoteDef> & Iterable<PvpEmoteDef> = {
  ...PVP_EMOTES_RECORD,
  [Symbol.iterator](): Iterator<PvpEmoteDef> {
    return PVP_EMOTE_LIST[Symbol.iterator]();
  }
};

const LEGACY_EMOTE_MAP: Record<LegacyEmoteId, EmoteDef> = {
  attack_mid: { id: 'attack_mid', icon: '⚔', text: '⚔ 强攻中路!', shortLabel: '⚔ 强攻', color: '#ff6b6b' },
  hold_line: { id: 'hold_line', icon: '🛡', text: '🛡 稳守防线!', shortLabel: '🛡 稳守', color: '#4cc9f0' },
  combo_taunt: { id: 'combo_taunt', icon: '🔥', text: '🔥 尝尝合体技!', shortLabel: '🔥 合体技', color: '#ff9f1c' },
  gg: { id: 'gg', icon: '🤝', text: '🤝 承让了!', shortLabel: '🤝 承让', color: '#ffd166' },
  lubu_charge: { id: 'lubu_charge', icon: '🐎', text: '🐎 吕布赤兔破阵!', shortLabel: '🐎 吕布', color: '#ff3b5c' },
  snipe_warn: { id: 'snipe_warn', icon: '🎯', text: '🎯 百步穿杨狙杀!', shortLabel: '🎯 狙杀', color: '#f9c74f' }
};

export const PVP_EMOTE_MAP: Record<EmoteId, EmoteDef> = {
  ...LEGACY_EMOTE_MAP,
  ...PVP_EMOTES_RECORD
};

export type SiegeShockwaveSource =
  | 'fortress_hit'
  | 'combo_ult'
  | 'raid_pressure'
  | 'commander_strike';

export type CommanderStrikeKind =
  | 'artillery'
  | 'reinforce'
  | 'combo_yingxiong'
  | 'combo_wuhu'
  | 'combo_jiangdong'
  | 'combo_generic';

/**
 * Rich visual strike ping attached to `siege_shockwave` so Commander Artillery and
 * Combo Ultimates render dramatic cross-battlefield feedback in P2P & AI PvP.
 */
export interface CommanderStrikePing {
  kind: CommanderStrikeKind;
  title: string;
  /** Optional normalized X (0..1) on the 15-column battlefield */
  normX?: number;
  /** Optional target lane 0..4 */
  row?: number;
  /** Optional VFX accent hex color */
  color?: string;
}

/**
 * Typed command messages exchanged between 1v1 PvP peers (and emitted by PvpAiCommander).
 */
export type ClientCommand =
  | {
      type: 'send_raid';
      raidId: RaidUnitId;
      /** Target lane index 0..4 (-1 means random lane) */
      row: number;
      seq?: number;
      sentAt?: number;
    }
  | {
      type: 'emote';
      emoteId: EmoteId;
      text?: string;
      seq?: number;
      sentAt?: number;
    }
  | {
      type: 'siege_shockwave';
      damage: number;
      source: SiegeShockwaveSource;
      label?: string;
      counterRaidId?: RaidUnitId;
      row?: number;
      /** Optional Commander Artillery / Combo visual ping synced across P2P & AI */
      commanderStrike?: CommanderStrikePing;
    }
  | {
      type: 'rematch';
      sentAt?: number;
    }
  | {
      type: 'ready';
      playerName?: string;
      /** Optional v3.6.1 custom Sovereign / Lord display name synced at handshake */
      lordName?: string;
      seed?: number;
      mapTheme?: MapTheme;
      modeVariant?: PvpModeVariant;
      siegeScenarioId?: SiegeScenarioId;
      siegeHostRole?: SiegeRole;
      /** Optional v3.1 Development Mode historical war map archetype for Host/Guest sync */
      devMapArchetype?: DevMapArchetypeId;
      /** Optional v3.1 Development Mode deterministic map seed for Host/Guest sync */
      devMapSeed?: number;
      sentAt?: number;
    }
  | {
      type: 'heartbeat';
      sentAt: number;
      replyTo?: number;
    }
  | {
      type: 'surrender';
      reason?: string;
    }
  | {
      type: 'diplomacy_action';
      action: DiplomacyActionKind;
      targetFaction?: DiplomaticFactionId;
      grainAmount?: number;
      coinsAmount?: number;
      sentAt?: number;
    }
  | {
      type: 'mandate_sync';
      mandate: FactionMandateId;
      currentValue: number;
      targetValue: number;
      progress: number;
      population?: number;
      relation?: DiplomacyRelation;
      completed?: boolean;
      sentAt?: number;
    };

export type PvpConfigMsg = Extract<ClientCommand, { type: 'ready' }>;

export function createSendRaidCommand(raidId: RaidUnitId, row: number, seq?: number): ClientCommand {
  return {
    type: 'send_raid',
    raidId,
    row,
    seq,
    sentAt: Date.now()
  };
}

let nextEmoteSeq = 1;

export function createEmoteCommand(emoteId: EmoteId, seq?: number): ClientCommand {
  const def = PVP_EMOTE_MAP[emoteId];
  return {
    type: 'emote',
    emoteId,
    text: def.text,
    seq: seq ?? nextEmoteSeq++,
    sentAt: Date.now()
  };
}

export function createSiegeShockwaveCommand(
  damage: number,
  source: SiegeShockwaveSource,
  opts?: {
    label?: string;
    counterRaidId?: RaidUnitId;
    row?: number;
    commanderStrike?: CommanderStrikePing;
  }
): ClientCommand {
  return {
    type: 'siege_shockwave',
    damage: Math.max(1, Math.round(damage)),
    source,
    label: opts?.label,
    counterRaidId: opts?.counterRaidId,
    row: opts?.row,
    commanderStrike: opts?.commanderStrike
  };
}

export function createCommanderStrikeCommand(
  damage: number,
  commanderStrike: CommanderStrikePing,
  opts?: { label?: string; counterRaidId?: RaidUnitId; row?: number }
): ClientCommand {
  return createSiegeShockwaveCommand(damage, 'commander_strike', {
    label: opts?.label ?? commanderStrike.title,
    counterRaidId: opts?.counterRaidId,
    row: opts?.row ?? commanderStrike.row,
    commanderStrike
  });
}

export function createDiplomacyActionCommand(
  action: DiplomacyActionKind,
  opts?: { targetFaction?: DiplomaticFactionId; grainAmount?: number; coinsAmount?: number }
): ClientCommand {
  return {
    type: 'diplomacy_action',
    action,
    targetFaction: opts?.targetFaction,
    grainAmount: opts?.grainAmount,
    coinsAmount: opts?.coinsAmount,
    sentAt: Date.now()
  };
}

export function createMandateSyncCommand(
  mandate: FactionMandateId,
  currentValue: number,
  targetValue: number,
  opts?: { population?: number; relation?: DiplomacyRelation; completed?: boolean }
): ClientCommand {
  const safeTarget = Math.max(1, targetValue);
  const progress = Math.max(0, Math.min(1, currentValue / safeTarget));
  return {
    type: 'mandate_sync',
    mandate,
    currentValue,
    targetValue: safeTarget,
    progress: Number(progress.toFixed(3)),
    population: opts?.population,
    relation: opts?.relation,
    completed: opts?.completed ?? progress >= 1,
    sentAt: Date.now()
  };
}

export type PvpModeVariant = 'skirmish' | 'development' | 'siege';
export type DevelopmentEra = 1 | 2 | 3;
export type MapTheme =
  | 'loess_pass'
  | 'mountain_valley'
  | 'yangtze_river'
  | 'frontier_bastion';

/**
 * Compact ~5Hz state synchronization packet so both players see real-time
 * opponent Citadel HP, Fortress HP, Wave/Score, active Heroes, Tech Tier, and Raids.
 * Optional `modeVariant`, `developmentEra`, `mapTheme`, `siegeScenarioId`, and `siegeHostRole`
 * enable Development Mode & Historical Siege Asymmetric P2P sync.
 */
export interface PeerStateSync {
  citadelHp: number;
  citadelMaxHp: number;
  enemyFortressHp: number;
  enemyFortressMaxHp: number;
  /** 1-based current wave/phase index */
  wave: number;
  score: number;
  kills: number;
  heroCount: number;
  buildingCount: number;
  techLevel: 1 | 2 | 3;
  raidIncomeGrain: number;
  raidsSent: number;
  activeEnemies: number;
  outcome: 'playing' | 'won' | 'lost';
  elapsedSec: number;
  commanderName: string;
  /** Optional v3.6.1 custom Sovereign / Lord display name (<=12 code points, sanitized) */
  lordName?: string;
  /** Optional PvP mode variant ('skirmish' | 'development' | 'siege') */
  modeVariant?: PvpModeVariant;
  /** Optional Development Era (1: 拓荒开垦, 2: 招兵买马, 3: 攻城略地) */
  developmentEra?: DevelopmentEra;
  /** Optional shared battlefield biome map theme */
  mapTheme?: MapTheme;
  /** Optional highest upgraded building tier (1..4) for v2.2 showcase */
  maxBuildingTier?: number;
  /** Optional Historical Siege scenario identifier */
  siegeScenarioId?: SiegeScenarioId;
  /** Optional Historical Siege role chosen by the room host */
  siegeHostRole?: SiegeRole;
  /** Optional v3.1/v3.2 Development Mode historical war map archetype */
  devMapArchetype?: DevMapArchetypeId;
  /** Optional v3.1/v3.2 Development Mode deterministic map seed (Host & Guest share identical 2D continent) */
  devMapSeed?: number;
  /** Optional v3.2 starting corner quadrant for Host/Guest spawn perspective */
  playerSpawnCorner?: SpawnCornerId;
  /** Optional v3.3 symmetric fog-of-war flag indicating whether AI has scouted player's base */
  aiDiscoveredPlayerBase?: boolean;
  /** Optional v3.6 asymmetric mandate & diplomacy telemetry for P2P sync */
  mandate?: FactionMandateId;
  mandateProgress?: number;
  population?: number;
  diplomacyRelation?: DiplomacyRelation;
  /** Optional rival base layout snapshot for Development Mode Dual-Base P2P sync */
  baseSnapshot?: RivalBaseSnapshot;
}

export const PVP_ARENA_CONFIG = {
  rows: 5,
  startGrain: 280,
  startIron: 120,
  citadelMaxHp: 1200,
  enemyFortressMaxHp: 2200,
  stateSyncIntervalSec: 0.2, // 5 Hz
  comboShockwaveDmg: 140,
  commanderArtilleryShockwaveDmg: 95,
  fortressHitShockwaveRatio: 0.35,
  ambientWaveIntervalSec: 16
} as const;

export function createDefaultRivalState(
  commanderName = '对手统帅',
  modeVariant: PvpModeVariant = 'skirmish',
  mapTheme?: MapTheme,
  siegeOpts?: { siegeScenarioId?: SiegeScenarioId; siegeHostRole?: SiegeRole }
): PeerStateSync {
  return {
    citadelHp: PVP_ARENA_CONFIG.citadelMaxHp,
    citadelMaxHp: PVP_ARENA_CONFIG.citadelMaxHp,
    enemyFortressHp: PVP_ARENA_CONFIG.enemyFortressMaxHp,
    enemyFortressMaxHp: PVP_ARENA_CONFIG.enemyFortressMaxHp,
    wave: 1,
    score: 0,
    kills: 0,
    heroCount: 0,
    buildingCount: 0,
    techLevel: 1,
    raidIncomeGrain: 0,
    raidsSent: 0,
    activeEnemies: 0,
    outcome: 'playing',
    elapsedSec: 0,
    commanderName,
    modeVariant,
    developmentEra: modeVariant === 'development' ? 1 : undefined,
    mapTheme,
    maxBuildingTier: 1,
    siegeScenarioId: siegeOpts?.siegeScenarioId,
    siegeHostRole: siegeOpts?.siegeHostRole
  };
}

export interface PvpAmbientSpawnEntry {
  kind: EnemyKind;
  row: number;
  count: number;
  spacingSec: number;
}

/**
 * Generates an escalating neutral background skirmish burst for 1v1 PvP so both
 * battlefields stay lively even during early economy build-up.
 */
export function getPvpAmbientWave(waveNumber: number, rows = PVP_ARENA_CONFIG.rows): PvpAmbientSpawnEntry[] {
  const safeRows = Math.max(1, rows);
  const pickRow = (offset: number): number => (waveNumber * 2 + offset) % safeRows;
  const entries: PvpAmbientSpawnEntry[] = [
    {
      kind: 'infantry',
      row: pickRow(0),
      count: Math.min(5, 2 + Math.floor(waveNumber / 2)),
      spacingSec: 1.4
    },
    {
      kind: 'archer',
      row: pickRow(1),
      count: Math.min(4, 1 + Math.floor(waveNumber / 2)),
      spacingSec: 1.7
    }
  ];

  if (waveNumber >= 2) {
    entries.push({
      kind: 'cavalry',
      row: pickRow(2),
      count: Math.min(3, 1 + Math.floor((waveNumber - 1) / 2)),
      spacingSec: 2.1
    });
  }
  if (waveNumber >= 4 && waveNumber % 2 === 0) {
    entries.push({
      kind: 'ram',
      row: Math.floor(safeRows / 2),
      count: 1,
      spacingSec: 0
    });
  }
  if (waveNumber >= 6 && waveNumber % 3 === 0) {
    const bosses: EnemyKind[] = ['boss_huaxiong', 'boss_xiahoudun', 'boss_caoren'];
    entries.push({
      kind: bosses[(Math.floor(waveNumber / 3) - 2) % bosses.length],
      row: Math.floor(safeRows / 2),
      count: 1,
      spacingSec: 0
    });
  }
  return entries;
}

/**
 * Runtime type guards for untrusted WebRTC payloads.
 */
const VALID_RAID_IDS = new Set<string>(Object.keys(RAID_DEFS));
const VALID_PVP_EMOTE_IDS = new Set<string>(Object.keys(PVP_EMOTES_RECORD));
const VALID_EMOTE_IDS = new Set<string>(Object.keys(PVP_EMOTE_MAP));
const VALID_SHOCKWAVE_SOURCES = new Set<string>([
  'fortress_hit',
  'combo_ult',
  'raid_pressure',
  'commander_strike'
]);
const VALID_COMMANDER_STRIKE_KINDS = new Set<string>([
  'artillery',
  'reinforce',
  'combo_yingxiong',
  'combo_wuhu',
  'combo_jiangdong',
  'combo_generic'
]);
const VALID_MAP_THEMES = new Set<string>([
  'loess_pass',
  'mountain_valley',
  'yangtze_river',
  'frontier_bastion'
]);
const VALID_DIPLOMACY_ACTIONS = new Set<string>(['gift', 'truce', 'ally', 'war']);
const VALID_DIPLOMACY_RELATIONS = new Set<string>(['war', 'neutral', 'truce', 'allied']);
const VALID_DIPLOMATIC_FACTIONS = new Set<string>(['player', 'wei', 'wu']);

export function isDiplomacyActionKind(val: unknown): val is DiplomacyActionKind {
  return typeof val === 'string' && VALID_DIPLOMACY_ACTIONS.has(val);
}

export function isDiplomacyRelation(val: unknown): val is DiplomacyRelation {
  return typeof val === 'string' && VALID_DIPLOMACY_RELATIONS.has(val);
}

export function isDiplomaticFactionId(val: unknown): val is DiplomaticFactionId {
  return typeof val === 'string' && VALID_DIPLOMATIC_FACTIONS.has(val);
}

/** Sanitizes an untrusted P2P Sovereign/Lord name cleanly (<=12 code points, no HTML/control chars). */
export function sanitizePeerLordName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const stripped = raw
    .replace(/<\/?[a-zA-Z][^>]*>/g, '')
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, '')
    .replace(/[<>"'`\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!stripped) return '';
  return Array.from(stripped).slice(0, 12).join('').trim();
}

export function isMapTheme(val: unknown): val is MapTheme {
  return typeof val === 'string' && VALID_MAP_THEMES.has(val);
}

export function isRaidUnitId(val: unknown): val is RaidUnitId {
  return typeof val === 'string' && VALID_RAID_IDS.has(val);
}

export function isPvpEmoteId(val: unknown): val is PvpEmoteId {
  return typeof val === 'string' && VALID_PVP_EMOTE_IDS.has(val);
}

export function isEmoteId(val: unknown): val is EmoteId {
  return typeof val === 'string' && VALID_EMOTE_IDS.has(val);
}

export function isCommanderStrikePing(val: unknown): val is CommanderStrikePing {
  if (!val || typeof val !== 'object') return false;
  const obj = val as Record<string, unknown>;
  return (
    typeof obj.kind === 'string' &&
    VALID_COMMANDER_STRIKE_KINDS.has(obj.kind) &&
    typeof obj.title === 'string'
  );
}

export function isClientCommand(val: unknown): val is ClientCommand {
  if (!val || typeof val !== 'object') return false;
  const obj = val as Record<string, unknown>;
  switch (obj.type) {
    case 'send_raid':
      return (
        isRaidUnitId(obj.raidId) &&
        typeof obj.row === 'number' &&
        Number.isFinite(obj.row)
      );
    case 'emote':
      return (
        isEmoteId(obj.emoteId) &&
        (obj.text === undefined || typeof obj.text === 'string') &&
        (obj.seq === undefined || (typeof obj.seq === 'number' && Number.isFinite(obj.seq)))
      );
    case 'siege_shockwave':
      return (
        typeof obj.damage === 'number' &&
        Number.isFinite(obj.damage) &&
        typeof obj.source === 'string' &&
        VALID_SHOCKWAVE_SOURCES.has(obj.source) &&
        (obj.commanderStrike === undefined || isCommanderStrikePing(obj.commanderStrike))
      );
    case 'ready':
      return (
        (obj.lordName === undefined ||
          (typeof obj.lordName === 'string' && obj.lordName.length <= 32)) &&
        (obj.mapTheme === undefined || isMapTheme(obj.mapTheme)) &&
        (obj.modeVariant === undefined ||
          obj.modeVariant === 'skirmish' ||
          obj.modeVariant === 'development' ||
          obj.modeVariant === 'siege') &&
        (obj.siegeScenarioId === undefined || isSiegeScenarioId(obj.siegeScenarioId)) &&
        (obj.siegeHostRole === undefined || isSiegeRole(obj.siegeHostRole)) &&
        (obj.devMapArchetype === undefined || isDevMapArchetypeId(obj.devMapArchetype)) &&
        (obj.devMapSeed === undefined ||
          (typeof obj.devMapSeed === 'number' && Number.isFinite(obj.devMapSeed)))
      );
    case 'rematch':
    case 'surrender':
      return true;
    case 'heartbeat':
      return typeof obj.sentAt === 'number' && Number.isFinite(obj.sentAt);
    case 'diplomacy_action':
      return (
        isDiplomacyActionKind(obj.action) &&
        (obj.targetFaction === undefined || isDiplomaticFactionId(obj.targetFaction)) &&
        (obj.grainAmount === undefined ||
          (typeof obj.grainAmount === 'number' && Number.isFinite(obj.grainAmount))) &&
        (obj.coinsAmount === undefined ||
          (typeof obj.coinsAmount === 'number' && Number.isFinite(obj.coinsAmount)))
      );
    case 'mandate_sync':
      return (
        isFactionMandateId(obj.mandate) &&
        typeof obj.currentValue === 'number' &&
        Number.isFinite(obj.currentValue) &&
        typeof obj.targetValue === 'number' &&
        Number.isFinite(obj.targetValue) &&
        typeof obj.progress === 'number' &&
        Number.isFinite(obj.progress) &&
        (obj.relation === undefined || isDiplomacyRelation(obj.relation))
      );
    default:
      return false;
  }
}

export function isPeerStateSync(val: unknown): val is PeerStateSync {
  if (!val || typeof val !== 'object') return false;
  const obj = val as Record<string, unknown>;
  const validLordName =
    obj.lordName === undefined ||
    (typeof obj.lordName === 'string' && obj.lordName.length <= 32);
  const validVariant =
    obj.modeVariant === undefined ||
    obj.modeVariant === 'skirmish' ||
    obj.modeVariant === 'development' ||
    obj.modeVariant === 'siege';
  const validEra =
    obj.developmentEra === undefined ||
    obj.developmentEra === 1 ||
    obj.developmentEra === 2 ||
    obj.developmentEra === 3;
  const validMapTheme = obj.mapTheme === undefined || isMapTheme(obj.mapTheme);
  const validMaxTier =
    obj.maxBuildingTier === undefined ||
    (typeof obj.maxBuildingTier === 'number' &&
      Number.isFinite(obj.maxBuildingTier) &&
      obj.maxBuildingTier >= 1 &&
      obj.maxBuildingTier <= 4);
  const validSiegeScenario =
    obj.siegeScenarioId === undefined || isSiegeScenarioId(obj.siegeScenarioId);
  const validSiegeRole = obj.siegeHostRole === undefined || isSiegeRole(obj.siegeHostRole);
  const validDevMapArchetype =
    obj.devMapArchetype === undefined || isDevMapArchetypeId(obj.devMapArchetype);
  const validDevMapSeed =
    obj.devMapSeed === undefined ||
    (typeof obj.devMapSeed === 'number' && Number.isFinite(obj.devMapSeed));
  const validSpawnCorner =
    obj.playerSpawnCorner === undefined || isSpawnCornerId(obj.playerSpawnCorner);
  const validAiDiscovered =
    obj.aiDiscoveredPlayerBase === undefined || typeof obj.aiDiscoveredPlayerBase === 'boolean';
  const validMandate = obj.mandate === undefined || isFactionMandateId(obj.mandate);
  const validMandateProgress =
    obj.mandateProgress === undefined ||
    (typeof obj.mandateProgress === 'number' && Number.isFinite(obj.mandateProgress));
  const validPopulation =
    obj.population === undefined ||
    (typeof obj.population === 'number' && Number.isFinite(obj.population));
  const validDiplomacyRel =
    obj.diplomacyRelation === undefined || isDiplomacyRelation(obj.diplomacyRelation);
  const rawBaseSnapshot = obj.baseSnapshot;
  const validBaseSnapshot =
    rawBaseSnapshot === undefined ||
    (typeof rawBaseSnapshot === 'object' &&
      rawBaseSnapshot !== null &&
      !Array.isArray(rawBaseSnapshot) &&
      Array.isArray((rawBaseSnapshot as Record<string, unknown>).buildings) &&
      Array.isArray((rawBaseSnapshot as Record<string, unknown>).heroes));
  return (
    typeof obj.citadelHp === 'number' &&
    typeof obj.citadelMaxHp === 'number' &&
    typeof obj.enemyFortressHp === 'number' &&
    typeof obj.enemyFortressMaxHp === 'number' &&
    typeof obj.wave === 'number' &&
    typeof obj.score === 'number' &&
    typeof obj.heroCount === 'number' &&
    (obj.techLevel === 1 || obj.techLevel === 2 || obj.techLevel === 3) &&
    (obj.outcome === 'playing' || obj.outcome === 'won' || obj.outcome === 'lost') &&
    validLordName &&
    validVariant &&
    validEra &&
    validMapTheme &&
    validMaxTier &&
    validSiegeScenario &&
    validSiegeRole &&
    validDevMapArchetype &&
    validDevMapSeed &&
    validSpawnCorner &&
    validAiDiscovered &&
    validMandate &&
    validMandateProgress &&
    validPopulation &&
    validDiplomacyRel &&
    validBaseSnapshot
  );
}

export interface PvpAiOptions {
  difficulty?: 'normal' | 'hard';
  commanderName?: string;
  rows?: number;
  citadelMaxHp?: number;
  enemyFortressMaxHp?: number;
  modeVariant?: PvpModeVariant;
  mapTheme?: MapTheme;
  siegeScenarioId?: SiegeScenarioId;
  siegeAiRole?: SiegeRole;
  devMapArchetype?: DevMapArchetypeId;
  devMapSeed?: number;
}

export interface PvpAiTickResult {
  commands: ClientCommand[];
  state: PeerStateSync;
}

interface PendingAiRaidPressure {
  remainingSec: number;
  dps: number;
}

/**
 * Offline 1v1 AI Rival Commander (`pvp_ai` mode).
 * Simulates a competitive rival warlord: builds economy, upgrades T1->T2->T3,
 * deploys heroes, sends timed raids across lanes, reacts with battle emotes, and
 * takes siege/raid damage from the human player using the exact same ClientCommand
 * and PeerStateSync contract as WebRTC P2P multiplayer!
 */
export class PvpAiCommander {
  readonly difficulty: 'normal' | 'hard';
  readonly commanderName: string;
  readonly modeVariant: PvpModeVariant;
  readonly mapTheme?: MapTheme;
  readonly siegeScenarioId?: SiegeScenarioId;
  readonly siegeAiRole?: SiegeRole;
  readonly devMapArchetype?: DevMapArchetypeId;
  readonly devMapSeed?: number;
  private readonly rows: number;
  private readonly citadelMaxHp: number;
  private readonly enemyFortressMaxHp: number;

  private elapsedSec = 0;
  private grain: number = PVP_ARENA_CONFIG.startGrain;
  private iron: number = PVP_ARENA_CONFIG.startIron;
  private raidIncomeGrain = 0;
  private raidIncomeIron = 0;
  private techLevel: 1 | 2 | 3 = 1;
  private developmentEra: DevelopmentEra = 1;

  private citadelHp: number;
  private enemyFortressHp: number;
  private heroCount = 1;
  private buildingCount = 2;
  private kills = 0;
  private score = 0;
  private raidsSent = 0;
  private activeEnemies = 0;
  private outcome: 'playing' | 'won' | 'lost' = 'playing';

  private raidDecisionTimer = 9.5;
  private emoteCooldown = 6.0;
  private lastReactAtMs = 0;
  private reactCycle = 0;
  private killAccum = 0;
  private fortressPushAccum = 0;
  private raidSeq = 1;
  private openingEmoteSent = false;
  private playerBaseDiscovered = true;
  private raidCooldowns: Partial<Record<RaidUnitId, number>> = {};
  private incomingPressures: PendingAiRaidPressure[] = [];
  private queuedCommands: ClientCommand[] = [];

  constructor(options?: PvpAiOptions) {
    this.difficulty = options?.difficulty ?? 'normal';
    this.modeVariant = options?.modeVariant ?? 'skirmish';
    this.mapTheme = options?.mapTheme;
    this.siegeScenarioId = options?.siegeScenarioId;
    this.siegeAiRole =
      this.modeVariant === 'siege' ? options?.siegeAiRole ?? 'attacker' : options?.siegeAiRole;
    this.devMapArchetype = options?.devMapArchetype;
    this.devMapSeed = options?.devMapSeed;
    this.commanderName =
      options?.commanderName ??
      this.resolveDefaultCommanderName();
    this.rows = Math.max(1, options?.rows ?? PVP_ARENA_CONFIG.rows);
    this.citadelMaxHp = options?.citadelMaxHp ?? PVP_ARENA_CONFIG.citadelMaxHp;
    this.enemyFortressMaxHp = options?.enemyFortressMaxHp ?? PVP_ARENA_CONFIG.enemyFortressMaxHp;
    this.citadelHp = this.citadelMaxHp;
    this.enemyFortressHp = this.enemyFortressMaxHp;
    this.applyModeInitialState();
  }

  private resolveDefaultCommanderName(): string {
    if (this.modeVariant === 'siege') {
      const scenario = this.siegeScenarioId ?? 'hefei_215';
      if (this.siegeAiRole === 'defender') {
        switch (scenario) {
          case 'hefei_215':
            return '合肥守将张辽 · AI';
          case 'chencang_228':
            return '陈仓铁壁郝昭 · AI';
          case 'fancheng_219':
            return '樊城守将曹仁 · AI';
          case 'xicheng_228':
            return '西城卧龙诸葛亮 · AI';
        }
      } else {
        switch (scenario) {
          case 'hefei_215':
            return '东吴攻城主帅孙权 · AI';
          case 'chencang_228':
            return '蜀汉攻城丞相诸葛亮 · AI';
          case 'fancheng_219':
            return '威震华夏关羽 · AI';
          case 'xicheng_228':
            return '魏军大都督司马懿 · AI';
        }
      }
    }
    if (this.modeVariant === 'development') {
      return this.difficulty === 'hard' ? '霸主割据 · AI' : '诸侯领主 · AI';
    }
    return this.difficulty === 'hard' ? '霸主曹操 · AI' : '魏武都督 · AI';
  }

  private applyModeInitialState(): void {
    this.playerBaseDiscovered = this.modeVariant !== 'development';
    if (this.modeVariant === 'development') {
      this.grain = this.difficulty === 'hard' ? 145 : 125;
      this.iron = this.difficulty === 'hard' ? 32 : 22;
      this.heroCount = 0;
      this.buildingCount = 1;
      this.raidDecisionTimer = this.difficulty === 'hard' ? 18.5 : 24.5;
      return;
    }
    if (this.modeVariant === 'siege') {
      if (this.siegeAiRole === 'attacker') {
        this.grain = 340;
        this.iron = 155;
        this.heroCount = 2;
        this.buildingCount = 3;
        this.raidDecisionTimer = this.difficulty === 'hard' ? 6.5 : 9.0;
      } else {
        // AI as historical city defender: fortified garrison with periodic counter-sorties
        this.grain = 260;
        this.iron = 120;
        this.heroCount = 3;
        this.buildingCount = 5;
        this.raidDecisionTimer = this.difficulty === 'hard' ? 10.0 : 13.5;
      }
      return;
    }
    this.grain = PVP_ARENA_CONFIG.startGrain;
    this.iron = PVP_ARENA_CONFIG.startIron;
    this.heroCount = 1;
    this.buildingCount = 2;
    this.raidDecisionTimer = this.difficulty === 'hard' ? 7.5 : 10.0;
  }

  reset(): void {
    this.elapsedSec = 0;
    this.raidIncomeGrain = 0;
    this.raidIncomeIron = 0;
    this.techLevel = 1;
    this.developmentEra = 1;
    this.citadelHp = this.citadelMaxHp;
    this.enemyFortressHp = this.enemyFortressMaxHp;
    this.kills = 0;
    this.score = 0;
    this.raidsSent = 0;
    this.activeEnemies = 0;
    this.outcome = 'playing';
    this.emoteCooldown = 5.0;
    this.lastReactAtMs = 0;
    this.reactCycle = 0;
    this.killAccum = 0;
    this.fortressPushAccum = 0;
    this.raidSeq = 1;
    this.openingEmoteSent = false;
    this.raidCooldowns = {};
    this.incomingPressures = [];
    this.queuedCommands = [];
    this.applyModeInitialState();
  }

  isDefeated(): boolean {
    return this.citadelHp <= 0 || this.outcome === 'lost';
  }

  /**
   * Symmetric fog-of-war gate for Development Mode: AI does NOT send offensive raids
   * until its scouts physically discover the player's base (and after the 48s opening dev window).
   */
  setPlayerBaseDiscovered(discovered: boolean): void {
    const next = Boolean(discovered);
    if (!this.playerBaseDiscovered && next && this.modeVariant === 'development') {
      this.raidDecisionTimer = Math.max(
        this.raidDecisionTimer,
        this.difficulty === 'hard' ? 4.5 : 6.5
      );
    }
    this.playerBaseDiscovered = next;
  }

  isPlayerBaseDiscovered(): boolean {
    return this.playerBaseDiscovered;
  }

  /**
   * Cooldown-gated quick military-order emote reply so AI opponents react naturally
   * to player raids, emotes, and Development Era breakthroughs without spamming.
   */
  reactToPlayerAction(kind: 'raid_received' | 'emote' | 'era_up'): PvpEmoteId | null {
    if (this.outcome !== 'playing') return null;
    const now = Date.now();
    if (now - this.lastReactAtMs < 5500) return null;
    this.lastReactAtMs = now;
    this.emoteCooldown = Math.max(this.emoteCooldown, 6.0);
    const step = this.reactCycle++;

    switch (kind) {
      case 'raid_received':
        if (this.modeVariant === 'siege' && this.siegeAiRole === 'defender') {
          return 'defend';
        }
        return step % 2 === 0 ? 'defend' : 'challenge';
      case 'era_up':
        return step % 2 === 0 ? 'respect' : 'raid';
      case 'emote': {
        const pool: PvpEmoteId[] =
          this.modeVariant === 'siege' && this.siegeAiRole === 'defender'
            ? ['defend', 'respect', 'challenge', 'raid']
            : ['respect', 'challenge', 'raid', 'defend'];
        return pool[step % pool.length];
      }
    }
  }

  getState(): PeerStateSync {
    const wave = Math.max(1, 1 + Math.floor(this.elapsedSec / PVP_ARENA_CONFIG.ambientWaveIntervalSec));
    const hostRole: SiegeRole | undefined =
      this.modeVariant === 'siege'
        ? this.siegeAiRole === 'attacker'
          ? 'defender'
          : 'attacker'
        : undefined;
    return {
      citadelHp: Math.max(0, Math.round(this.citadelHp)),
      citadelMaxHp: this.citadelMaxHp,
      enemyFortressHp: Math.max(0, Math.round(this.enemyFortressHp)),
      enemyFortressMaxHp: this.enemyFortressMaxHp,
      wave,
      score: Math.round(this.score),
      kills: this.kills,
      heroCount: this.heroCount,
      buildingCount: this.buildingCount,
      techLevel: this.techLevel,
      raidIncomeGrain: Number(this.raidIncomeGrain.toFixed(1)),
      raidsSent: this.raidsSent,
      activeEnemies: this.activeEnemies,
      outcome: this.outcome,
      elapsedSec: Number(this.elapsedSec.toFixed(1)),
      commanderName: this.commanderName,
      modeVariant: this.modeVariant,
      developmentEra: this.modeVariant === 'development' ? this.developmentEra : undefined,
      mapTheme: this.mapTheme,
      maxBuildingTier: Math.min(4, this.techLevel + (this.elapsedSec >= 115 ? 1 : 0)),
      siegeScenarioId: this.siegeScenarioId,
      siegeHostRole: hostRole,
      devMapArchetype: this.devMapArchetype,
      devMapSeed: this.devMapSeed,
      aiDiscoveredPlayerBase:
        this.modeVariant === 'development' ? this.playerBaseDiscovered : undefined
    };
  }

  /**
   * Deliver a player command (send_raid, siege_shockwave, emote, rematch) to the AI Rival.
   * Returns an optional immediate reactive command (such as an emote) if triggered.
   */
  receivePlayerCommand(cmd: ClientCommand): ClientCommand | null {
    if (cmd.type === 'rematch') {
      this.reset();
      return { type: 'ready', playerName: this.commanderName, sentAt: Date.now() };
    }

    if (this.outcome !== 'playing') return null;

    if (cmd.type === 'send_raid') {
      const def = RAID_DEFS[cmd.raidId];
      // Defending heroes mitigate a portion of incoming raid burst, but raids always bite!
      const mitigation = Math.min(0.28, this.heroCount * 0.04);
      const immediateDmg = Math.max(20, Math.round(def.directSiegeDmg * (1 - mitigation)));
      const defeated = this.applyDamageToCitadel(immediateDmg);

      // Sustained raid wave pressure over the next few seconds as AI fights off the raid
      const dotTotal = Math.round(def.directSiegeDmg * 0.55);
      const dur =
        cmd.raidId === 'raid_caoren'
          ? 7.5
          : cmd.raidId === 'raid_boss'
          ? 6.5
          : cmd.raidId === 'raid_ram'
          ? 5.0
          : 3.5;
      this.incomingPressures.push({
        remainingSec: dur,
        dps: dotTotal / dur
      });
      this.activeEnemies = Math.min(18, this.activeEnemies + def.count);

      if (defeated) {
        const gg = createEmoteCommand('gg');
        this.queuedCommands.push(gg);
        return gg;
      }

      if (
        this.emoteCooldown <= 0 &&
        (cmd.raidId === 'raid_cavalry' ||
          cmd.raidId === 'raid_ram' ||
          cmd.raidId === 'raid_boss' ||
          cmd.raidId === 'raid_caoren')
      ) {
        this.emoteCooldown = 14;
        const reply = createEmoteCommand(cmd.raidId === 'raid_caoren' ? 'snipe_warn' : 'hold_line');
        return reply;
      }
      return null;
    }

    if (cmd.type === 'siege_shockwave') {
      const defeated = this.applyDamageToCitadel(cmd.damage);
      if (cmd.counterRaidId) {
        const cDef = RAID_DEFS[cmd.counterRaidId];
        this.incomingPressures.push({
          remainingSec: 3.5,
          dps: Math.round(cDef.directSiegeDmg * 0.4) / 3.5
        });
      }
      if (defeated) {
        return createEmoteCommand('gg');
      }
      if ((cmd.source === 'combo_ult' || cmd.source === 'commander_strike') && this.emoteCooldown <= 0) {
        this.emoteCooldown = 14;
        const replyId: EmoteId =
          cmd.commanderStrike?.kind === 'artillery'
            ? 'snipe_warn'
            : cmd.commanderStrike?.kind === 'combo_yingxiong'
            ? 'lubu_charge'
            : 'combo_taunt';
        return createEmoteCommand(replyId);
      }
      return null;
    }

    if (cmd.type === 'emote') {
      if (this.emoteCooldown <= 0) {
        this.emoteCooldown = 12;
        const replyId: EmoteId =
          cmd.emoteId === 'attack_mid'
            ? 'hold_line'
            : cmd.emoteId === 'combo_taunt'
            ? 'lubu_charge'
            : cmd.emoteId === 'lubu_charge'
            ? 'hold_line'
            : cmd.emoteId === 'snipe_warn'
            ? 'attack_mid'
            : cmd.emoteId === 'gg'
            ? 'gg'
            : 'attack_mid';
        return createEmoteCommand(replyId);
      }
    }

    if (cmd.type === 'surrender') {
      this.outcome = 'won';
      return createEmoteCommand('gg');
    }

    return null;
  }

  /**
   * Direct convenience helper for applying siege shockwave damage to AI Citadel.
   */
  applyPlayerSiegeDamage(damage: number, source: SiegeShockwaveSource = 'fortress_hit'): void {
    if (this.outcome !== 'playing') return;
    const defeated = this.applyDamageToCitadel(damage);
    if ((source === 'combo_ult' || source === 'commander_strike') && !defeated && this.emoteCooldown <= 0) {
      this.emoteCooldown = 14;
      this.queuedCommands.push(createEmoteCommand(source === 'commander_strike' ? 'snipe_warn' : 'hold_line'));
    }
  }

  update(dt: number, playerState?: Partial<PeerStateSync>): PvpAiTickResult {
    const out: ClientCommand[] = [];
    if (this.queuedCommands.length > 0) {
      out.push(...this.queuedCommands);
      this.queuedCommands = [];
    }

    if (this.outcome !== 'playing' || dt <= 0) {
      return { commands: out, state: this.getState() };
    }

    if (playerState?.outcome === 'lost') {
      this.outcome = 'won';
      out.push(createEmoteCommand('gg'));
      return { commands: out, state: this.getState() };
    }

    if (typeof playerState?.aiDiscoveredPlayerBase === 'boolean') {
      this.setPlayerBaseDiscovered(playerState.aiDiscoveredPlayerBase);
    }

    const isDev = this.modeVariant === 'development';
    const isHard = this.difficulty === 'hard';
    const paceMult = isHard ? (isDev ? 1.32 : 1.26) : isDev ? 1.08 : 1.0;
    this.elapsedSec += dt;
    this.emoteCooldown = Math.max(0, this.emoteCooldown - dt);

    // Tick raid cooldowns
    for (const key of Object.keys(this.raidCooldowns) as RaidUnitId[]) {
      const rem = this.raidCooldowns[key] ?? 0;
      if (rem > 0) {
        this.raidCooldowns[key] = Math.max(0, rem - dt);
      }
    }

    // Opening battle ping ~3s in
    if (!this.openingEmoteSent && this.elapsedSec >= 3.2) {
      this.openingEmoteSent = true;
      this.emoteCooldown = 14;
      out.push(createEmoteCommand('attack_mid'));
    }

    // Simulated dual-base economy
    const baseGrainRate = (8.5 + this.buildingCount * 1.15) * paceMult + this.raidIncomeGrain;
    const baseIronRate = (2.8 + this.buildingCount * 0.42) * paceMult + this.raidIncomeIron;
    this.grain += baseGrainRate * dt;
    this.iron += baseIronRate * dt;

    // Simulated macro growth (buildings, heroes, tech tier)
    const buildingStepSec = isDev ? (isHard ? 8.5 : 10) : isHard ? 10 : 11;
    const targetBuildings = Math.min(14, (isDev ? 1 : 2) + Math.floor(this.elapsedSec / buildingStepSec));
    if (targetBuildings > this.buildingCount && this.grain >= 90) {
      this.buildingCount++;
      this.grain -= 55;
      this.score += 35;
    }

    const heroStepSec = isHard ? 20 : 24;
    const targetHeroes = Math.min(6, (isDev ? 0 : 1) + Math.floor(this.elapsedSec / heroStepSec));
    if (targetHeroes > this.heroCount && this.grain >= 130 && this.iron >= 45) {
      this.heroCount++;
      this.grain -= 95;
      this.iron -= 35;
      this.score += 80;
    }

    const tech2Sec = isHard ? 34 : 38;
    const tech3Sec = isHard ? 78 : 88;
    if (this.techLevel === 1 && this.elapsedSec >= tech2Sec && this.grain >= 170 && this.iron >= 75) {
      this.techLevel = 2;
      this.developmentEra = 2;
      this.grain -= 140;
      this.iron -= 60;
      this.score += 150;
    } else if (this.techLevel === 2 && this.elapsedSec >= tech3Sec && this.grain >= 260 && this.iron >= 120) {
      this.techLevel = 3;
      this.developmentEra = 3;
      this.grain -= 210;
      this.iron -= 95;
      this.score += 240;
    }

    // Simulated skirmish kills & enemy fortress chipping
    this.killAccum += (0.28 + this.heroCount * 0.09) * paceMult * dt;
    if (this.killAccum >= 1) {
      const gained = Math.floor(this.killAccum);
      this.killAccum -= gained;
      this.kills += gained;
      this.score += gained * 18;
      this.activeEnemies = Math.max(0, this.activeEnemies - Math.min(gained, 1));
    }

    const devRaidAllowed = !isDev || (this.playerBaseDiscovered && this.elapsedSec >= 48);

    // Slow fortress chip by AI's own counter-pushing barracks/heroes (gives urgency once active!)
    if (this.elapsedSec > 28 && devRaidAllowed) {
      const aiPushDps = (3.5 + this.heroCount * 1.4 + (this.techLevel - 1) * 3.0) * paceMult;
      this.fortressPushAccum += aiPushDps * dt;
      if (this.fortressPushAccum >= 12) {
        const chip = Math.floor(this.fortressPushAccum);
        this.fortressPushAccum -= chip;
        this.enemyFortressHp = Math.max(80, this.enemyFortressHp - chip);
      }
    }

    // Apply lingering player-raid pressure against AI citadel
    let pressureDps = 0;
    for (let i = this.incomingPressures.length - 1; i >= 0; i--) {
      const p = this.incomingPressures[i];
      p.remainingSec -= dt;
      pressureDps += p.dps;
      if (p.remainingSec <= 0) {
        this.incomingPressures.splice(i, 1);
      }
    }
    if (pressureDps > 0) {
      const defeated = this.applyDamageToCitadel(pressureDps * dt);
      if (defeated) {
        out.push(createEmoteCommand('gg'));
        return { commands: out, state: this.getState() };
      }
    }

    // Timed Send-Raid AI decision loop (strictly gated in Development Mode until discovery & 48s)
    if (!devRaidAllowed) {
      this.raidDecisionTimer = Math.max(this.raidDecisionTimer, 4.0);
    } else {
      this.raidDecisionTimer -= dt;
    }
    if (devRaidAllowed && this.raidDecisionTimer <= 0) {
      const chosen = this.pickBestRaid();
      if (chosen) {
        const def = RAID_DEFS[chosen];
        this.grain -= def.grainCost;
        this.iron -= def.ironCost;
        this.raidIncomeGrain += def.incomeGrainBonus;
        this.raidIncomeIron += def.incomeIronBonus;
        this.raidCooldowns[chosen] = def.cooldownSec;
        this.raidsSent++;
        this.score += 55 + def.minTechLevel * 30;

        // Bias mid lane slightly for dramatic skirmishes, else random lane
        const row =
          chosen === 'raid_ram' || chosen === 'raid_boss' || chosen === 'raid_caoren'
            ? Math.floor(this.rows / 2)
            : Math.floor(Math.random() * this.rows);

        out.push(createSendRaidCommand(chosen, row, this.raidSeq++));

        if (
          this.emoteCooldown <= 0 &&
          (chosen === 'raid_cavalry' ||
            chosen === 'raid_ram' ||
            chosen === 'raid_boss' ||
            chosen === 'raid_caoren')
        ) {
          this.emoteCooldown = 16;
          const pingId: EmoteId =
            this.modeVariant === 'siege'
              ? this.siegeAiRole === 'defender'
                ? 'defend'
                : chosen === 'raid_boss' || chosen === 'raid_caoren'
                ? 'challenge'
                : 'raid'
              : chosen === 'raid_caoren'
              ? 'lubu_charge'
              : chosen === 'raid_boss'
              ? 'combo_taunt'
              : 'attack_mid';
          out.push(createEmoteCommand(pingId));
        }

        const baseWait =
          this.modeVariant === 'siege'
            ? this.siegeAiRole === 'attacker'
              ? isHard
                ? 7.2
                : 10.0
              : isHard
              ? 10.0
              : 14.0
            : isDev
            ? isHard
              ? 7.8
              : 10.5
            : isHard
            ? 7.8
            : 11.2;
        const lateSpeedup = Math.min(3.8, this.elapsedSec / 42);
        const minWait = isHard ? 4.8 : 5.5;
        this.raidDecisionTimer = Math.max(minWait, baseWait - lateSpeedup + Math.random() * 2.8);
      } else {
        this.raidDecisionTimer = 3.0;
      }
    }

    return {
      commands: out,
      state: this.getState()
    };
  }

  private applyDamageToCitadel(rawDmg: number): boolean {
    if (this.outcome !== 'playing' || rawDmg <= 0) return this.outcome === 'lost';
    this.citadelHp = Math.max(0, this.citadelHp - rawDmg);
    if (this.citadelHp <= 0) {
      this.citadelHp = 0;
      this.outcome = 'lost';
      return true;
    }
    return false;
  }

  private pickBestRaid(): RaidUnitId | null {
    // Escalate pool smoothly based on match time, tech level, and Historical Siege flavor
    const candidates: RaidUnitId[] = [];
    if (this.modeVariant === 'siege') {
      const scenario = this.siegeScenarioId ?? 'hefei_215';
      if (this.siegeAiRole === 'defender') {
        // City defender launches crisp counter-sorties
        if (scenario === 'hefei_215') {
          candidates.push('raid_cavalry', 'raid_infantry', 'raid_archer');
        } else if (this.elapsedSec >= 65 && this.techLevel >= 2) {
          candidates.push('raid_cavalry', 'raid_archer', 'raid_infantry');
        } else {
          candidates.push('raid_archer', 'raid_infantry');
        }
      } else {
        // Historical attacker favors authentic siege composition per battle
        if (scenario === 'chencang_228') {
          if (this.elapsedSec >= 90 && this.techLevel >= 3) {
            candidates.push('raid_caoren', 'raid_ram', 'raid_boss', 'raid_archer');
          } else if (this.elapsedSec >= 32 && this.techLevel >= 2) {
            candidates.push('raid_ram', 'raid_archer', 'raid_infantry');
          } else {
            candidates.push('raid_archer', 'raid_infantry');
          }
        } else if (scenario === 'hefei_215') {
          if (this.elapsedSec >= 85 && this.techLevel >= 2) {
            candidates.push('raid_boss', 'raid_cavalry', 'raid_ram', 'raid_archer');
          } else {
            candidates.push('raid_cavalry', 'raid_archer', 'raid_infantry');
          }
        } else if (scenario === 'fancheng_219') {
          if (this.elapsedSec >= 95 && this.techLevel >= 3) {
            candidates.push('raid_caoren', 'raid_boss', 'raid_ram', 'raid_infantry');
          } else if (this.elapsedSec >= 35 && this.techLevel >= 2) {
            candidates.push('raid_ram', 'raid_infantry', 'raid_archer');
          } else {
            candidates.push('raid_infantry', 'raid_archer');
          }
        } else {
          // xicheng_228: Sima Yi probing cavalry & disciplined infantry
          if (this.elapsedSec >= 80 && this.techLevel >= 2) {
            candidates.push('raid_boss', 'raid_cavalry', 'raid_ram', 'raid_infantry');
          } else {
            candidates.push('raid_cavalry', 'raid_infantry', 'raid_archer');
          }
        }
      }
    } else if (this.elapsedSec >= 105 && this.techLevel >= 3) {
      candidates.push('raid_caoren', 'raid_boss', 'raid_ram', 'raid_cavalry');
    } else if (this.elapsedSec >= 75 && this.techLevel >= 2) {
      candidates.push('raid_boss', 'raid_ram', 'raid_cavalry');
    } else if (this.elapsedSec >= 40 && this.techLevel >= 2) {
      candidates.push('raid_ram', 'raid_cavalry', 'raid_archer');
    } else if (this.elapsedSec >= 22) {
      candidates.push('raid_cavalry', 'raid_archer', 'raid_infantry');
    } else {
      candidates.push('raid_infantry', 'raid_archer');
    }

    // Filter affordable & off-cooldown options
    const ready = candidates.filter((id) => {
      const check = canAffordRaid(
        id,
        this.grain,
        this.iron,
        this.techLevel,
        this.raidCooldowns[id] ?? 0
      );
      return check.ok;
    });

    if (ready.length === 0) return null;
    // Prefer higher-impact unit 65% (75% on hard) of the time, else vary for unpredictability
    const topPickChance = this.difficulty === 'hard' ? 0.75 : 0.65;
    if (Math.random() < topPickChance) {
      return ready[0];
    }
    return ready[Math.floor(Math.random() * ready.length)];
  }
}
