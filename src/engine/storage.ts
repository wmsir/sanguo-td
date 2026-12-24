import {
  ACHIEVEMENT_DEFS,
  ACHIEVEMENT_MAP,
  AchievementDef,
  TOTAL_ACHIEVEMENT_POINTS
} from '../data/achievements';
import { DifficultyMode, isDifficultyMode } from '../data/buildings';
import {
  DUPLICATE_REFUND_COINS,
  FORGE_COST_COINS,
  GEAR_DEFS,
  GearDef,
  GearSlot,
  HeroGearBonuses,
  STARTER_GEAR_IDS,
  computeHeroGearBonuses,
  getGearDef,
  isGearId,
  rollBattleLootGear,
  rollForgeGear,
  scoreGearForHero
} from '../data/equipment';
import type { SiegeRole } from '../data/siegeScenarios';
import { platformEnv } from '../platform/env';
import { steamBridge } from '../platform/steamBridge';
import type { CampaignId, ContinueRecommendation, HeroId } from '../types';

export interface SiegeScenarioRecord {
  defenderBestStars: number;
  attackerBestStars: number;
  defenderClears: number;
  attackerClears: number;
}

export interface CampaignRecord {
  stars: 0 | 1 | 2 | 3;
  bestTimeSec: number | null;
  bestReactions: number;
  clears: number;
}

export interface AudioSettings {
  sfxMuted: boolean;
  bgmMuted: boolean;
  voiceMuted?: boolean;
  volume: number; // 0..1 master
  bgmVolume: number; // 0..1
  sfxVolume: number; // 0..1
  voiceVolume: number; // 0..1
}

export type RenderQuality = 'ultra' | 'high' | 'medium';
export type AppLocale = 'zh-CN' | 'en-US';

export interface DisplaySettings {
  language: AppLocale;
  quality: RenderQuality;
  screenShake: boolean;
  damageNumbers: boolean;
  showFps: boolean;
  colorblindMode: boolean;
  fullscreen: boolean;
}

export interface CareerStats {
  totalPlaySec: number;
  bossesSlain: number;
  spiesCaptured: number;
  verifiedIntels: number;
  formationsUsed: number;
  flawlessWins: number;
  hardWins: number;
  rallyBannersPlaced: number;
}

export interface AchievementProgress {
  unlockedIds: string[];
  unlockedCount: number;
  totalCount: number;
  pointsEarned: number;
  totalPoints: number;
  pct: number;
  records: Record<string, number>;
}

export interface TreasuryData {
  coins: number;
  refinedIron: number;
}

export type EquippedGearMap = Partial<Record<HeroId, Partial<Record<GearSlot, string>>>>;

export interface EndgameClearRecord {
  cleared: boolean;
  bestHpPct: number;
  clears: number;
}

export interface SaveData {
  version: 2;
  tutorialDone: boolean;
  difficulty: DifficultyMode;
  autoCollect: boolean;
  lastCampaignId: string;
  lastMode?: string;
  bestEndlessWave: number;
  bestTrialTimeSec: number | null;
  records: Record<string, CampaignRecord>;
  totals: {
    wins: number;
    kills: number;
    reactions: number;
    combos: number;
  };
  audio: AudioSettings;
  display: DisplaySettings;
  career: CareerStats;
  achievements: Record<string, number>;
  treasury: TreasuryData;
  ownedGear: string[];
  equippedGear: EquippedGearMap;
  devWins: number;
  trialBestScore: number;
  siegeRecords: Record<string, SiegeScenarioRecord>;
  /** v3.6.1 Custom player Sovereign / Lord display name (<=12 code points; '' = fallback to default/account nickname) */
  playerLordName: string;
  /** v3.8.0 Next recommended campaign ID for smart Continue CTA */
  recommendedCampaignId: CampaignId | null;
  /** v3.8.0 True after one-time post-campaign (Chibi / 12★) next-mode recommendation card was shown */
  postCampaignRecoShown: boolean;
  /** v4.0.0 Calendar date key (`YYYY-MM-DD`) of the last claimed non-IAP Daily Supply */
  lastDailySupplyDate?: string;
  /** v4.1.0 Persistent completion records for the 6 Viral Endgame Challenges */
  endgameClears?: Record<string, EndgameClearRecord>;
  updatedAtMs?: number;
}

export interface DailySupplyResult {
  claimed: boolean;
  dateKey: string;
  coinsGranted: number;
  refinedIronGranted: number;
  doubled: boolean;
  totalCoinsAfter: number;
  totalRefinedIronAfter: number;
}

export interface ForgeGearResult {
  ok: boolean;
  gear?: GearDef;
  duplicate?: boolean;
  refundCoins?: number;
  reason?: string;
}

export interface BattleSpoilsInput {
  won: boolean;
  mode: string;
  leftoverGrain: number;
  leftoverOrbsCount: number;
  leftoverCratesCount: number;
  kills: number;
  bossesKilled: number;
  reactions: number;
  difficultyTier: number;
  /** Optional unspent in-match battle coins swept into treasury */
  leftoverCoins?: number;
  /** Optional bonus relic drop rate from Lv.4 Foundry (e.g. 0.18 = +18%) */
  foundryDropBonusPct?: number;
  /** Optional difficulty mode multiplier ('easy' | 'normal' | 'hard') */
  difficulty?: DifficultyMode;
}

export interface BattleLootSummary {
  won: boolean;
  mode: string;
  coinsEarned: number;
  baseCoins: number;
  sweptBonusCoins: number;
  duplicateBonusCoins: number;
  refinedIronEarned: number;
  sweptOrbs: number;
  sweptCrates: number;
  droppedGear: GearDef | null;
  droppedGearDuplicate: boolean;
  totalCoinsAfter: number;
  totalRefinedIronAfter: number;
}

export interface SaveFileImportResult {
  ok: boolean;
  error?: string;
  importedStars?: number;
}

interface ExportSaveFileEnvelope {
  format: 'sanguo-frontline-td-save';
  schemaVersion: 2;
  exportedAt: string;
  checksum: string;
  data: SaveData;
}

const STORAGE_KEY = 'sanguo_frontline_td_save_v1';
const BACKUP_CODE_PREFIX = 'SGTD1:';
const BACKUP_CODE_PREFIX_V2 = 'SGTD2:';
const SAVE_FILE_FORMAT = 'sanguo-frontline-td-save';
const MAIN_CAMPAIGN_IDS: readonly CampaignId[] = ['hulao', 'bowang', 'changban', 'chibi'];
const ALL_VALID_CAMPAIGN_IDS: readonly CampaignId[] = [
  'hulao',
  'bowang',
  'changban',
  'chibi',
  'guandu',
  'yiling',
  'sandbox',
  'endless',
  'trial'
];
const ALL_SLOTS: readonly GearSlot[] = ['weapon', 'armor', 'relic'];

export const DAILY_SUPPLY_BASE_COINS = 80;
export const DAILY_SUPPLY_BASE_IRON = 15;

export function getLocalTodayDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function sanitizeDateKey(val: unknown): string {
  if (typeof val !== 'string') return '';
  const clean = val.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(clean) ? clean : '';
}

function isValidCampaignId(val: unknown): val is CampaignId {
  return typeof val === 'string' && (ALL_VALID_CAMPAIGN_IDS as readonly string[]).includes(val);
}

const CAMPAIGN_STAGE_TITLES: Record<CampaignId, { zh: string; en: string }> = {
  hulao: { zh: '第一关 · 虎牢关前哨', en: 'Stage 1 · Hulao Pass' },
  bowang: { zh: '第二关 · 博望坡火攻', en: 'Stage 2 · Bowang Slope' },
  changban: { zh: '第三关 · 长坂坡突围', en: 'Stage 3 · Changban Bridge' },
  chibi: { zh: '第四关 · 赤壁总攻', en: 'Stage 4 · Chibi Finale' },
  guandu: { zh: '第五关 · 官渡粮道', en: 'Stage 5 · Guandu Supply Road' },
  yiling: { zh: '第六关 · 夷陵连营', en: 'Stage 6 · Yiling Encampments' },
  sandbox: { zh: '演武场 · 群雄会战', en: 'Skirmish Drill' },
  endless: { zh: '无尽烽火 · 极限守关', en: 'Endless Survival' },
  trial: { zh: '神兵无双试炼', en: 'Warlord Trial' }
};

export const DEFAULT_PLAYER_LORD_NAME_ZH = '无双主公';
export const DEFAULT_PLAYER_LORD_NAME_EN = 'Warlord';
export const MAX_PLAYER_LORD_NAME_LEN = 12;

/**
 * Sanitizes a player-entered custom Sovereign/Lord name:
 * strips HTML/angle brackets & control chars, collapses whitespace, trims,
 * and clamps cleanly to <= 12 Unicode code points (returns '' when blank).
 */
export function sanitizePlayerLordName(raw: string): string {
  if (typeof raw !== 'string') return '';
  const stripped = raw
    .replace(/<\/?[a-zA-Z][^>]*>/g, '')
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, '')
    .replace(/[<>"'`\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!stripped) return '';
  return Array.from(stripped).slice(0, MAX_PLAYER_LORD_NAME_LEN).join('').trim();
}

function clamp01(val: unknown, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(0, Math.min(1, val));
}

function nonNegInt(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.floor(num);
}

function computeFnv1aHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function sanitizeAccountSub(accountId: string): string {
  return accountId
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 64);
}

function getStorageKeyForAccount(accountId: string | null): string {
  if (!accountId) return STORAGE_KEY;
  const clean = sanitizeAccountSub(accountId);
  return clean ? `${STORAGE_KEY}_u_${clean}` : STORAGE_KEY;
}

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToUtf8(b64: string): string {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

function createDefaultAudio(): AudioSettings {
  return {
    sfxMuted: false,
    bgmMuted: false,
    voiceMuted: false,
    volume: 0.8,
    bgmVolume: 0.72,
    sfxVolume: 0.85,
    voiceVolume: 0.95
  };
}

function createDefaultDisplay(): DisplaySettings {
  return {
    language: 'zh-CN',
    quality: 'high',
    screenShake: true,
    damageNumbers: true,
    showFps: false,
    colorblindMode: false,
    fullscreen: false
  };
}

function createDefaultCareer(): CareerStats {
  return {
    totalPlaySec: 0,
    bossesSlain: 0,
    spiesCaptured: 0,
    verifiedIntels: 0,
    formationsUsed: 0,
    flawlessWins: 0,
    hardWins: 0,
    rallyBannersPlaced: 0
  };
}

function createDefaultSave(): SaveData {
  return {
    version: 2,
    tutorialDone: false,
    difficulty: 'normal',
    autoCollect: true,
    lastCampaignId: 'hulao',
    lastMode: undefined,
    bestEndlessWave: 0,
    bestTrialTimeSec: null,
    records: {},
    totals: { wins: 0, kills: 0, reactions: 0, combos: 0 },
    audio: createDefaultAudio(),
    display: createDefaultDisplay(),
    career: createDefaultCareer(),
    achievements: {},
    treasury: { coins: 200, refinedIron: 20 },
    ownedGear: [...STARTER_GEAR_IDS],
    equippedGear: {},
    devWins: 0,
    trialBestScore: 0,
    siegeRecords: {},
    playerLordName: '',
    recommendedCampaignId: null,
    postCampaignRecoShown: false,
    lastDailySupplyDate: '',
    endgameClears: {},
    updatedAtMs: Date.now()
  };
}

function sanitizeAudio(raw: unknown): AudioSettings {
  const base = createDefaultAudio();
  if (!raw || typeof raw !== 'object') return base;
  const a = raw as Record<string, unknown>;
  return {
    sfxMuted: Boolean(a.sfxMuted),
    bgmMuted: Boolean(a.bgmMuted),
    voiceMuted: Boolean(a.voiceMuted),
    volume: clamp01(a.volume, base.volume),
    bgmVolume: clamp01(a.bgmVolume, base.bgmVolume),
    sfxVolume: clamp01(a.sfxVolume, base.sfxVolume),
    voiceVolume: clamp01(a.voiceVolume, base.voiceVolume)
  };
}

function sanitizeDisplay(raw: unknown): DisplaySettings {
  const base = createDefaultDisplay();
  if (!raw || typeof raw !== 'object') return base;
  const d = raw as Record<string, unknown>;
  const language: AppLocale = d.language === 'en-US' ? 'en-US' : 'zh-CN';
  const quality: RenderQuality =
    d.quality === 'ultra' || d.quality === 'high' || d.quality === 'medium'
      ? d.quality
      : base.quality;
  return {
    language,
    quality,
    screenShake: typeof d.screenShake === 'boolean' ? d.screenShake : base.screenShake,
    damageNumbers:
      typeof d.damageNumbers === 'boolean' ? d.damageNumbers : base.damageNumbers,
    showFps: typeof d.showFps === 'boolean' ? d.showFps : base.showFps,
    colorblindMode:
      typeof d.colorblindMode === 'boolean' ? d.colorblindMode : base.colorblindMode,
    fullscreen: typeof d.fullscreen === 'boolean' ? d.fullscreen : base.fullscreen
  };
}

function sanitizeCareer(raw: unknown): CareerStats {
  const base = createDefaultCareer();
  if (!raw || typeof raw !== 'object') return base;
  const c = raw as Record<string, unknown>;
  return {
    totalPlaySec: nonNegInt(c.totalPlaySec),
    bossesSlain: nonNegInt(c.bossesSlain),
    spiesCaptured: nonNegInt(c.spiesCaptured),
    verifiedIntels: nonNegInt(c.verifiedIntels),
    formationsUsed: nonNegInt(c.formationsUsed),
    flawlessWins: nonNegInt(c.flawlessWins),
    hardWins: nonNegInt(c.hardWins),
    rallyBannersPlaced: nonNegInt(c.rallyBannersPlaced)
  };
}

function sanitizeAchievements(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, number> = {};
  for (const [id, ts] of Object.entries(raw as Record<string, unknown>)) {
    if (!ACHIEVEMENT_MAP[id]) continue;
    const cleanTs = typeof ts === 'number' && Number.isFinite(ts) && ts > 0 ? Math.floor(ts) : 0;
    if (cleanTs > 0) {
      out[id] = cleanTs;
    }
  }
  return out;
}

function sanitizeOwnedGear(raw: unknown): string[] {
  if (!Array.isArray(raw)) {
    return [...STARTER_GEAR_IDS];
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (isGearId(item) && !seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

function sanitizeEquippedGear(raw: unknown, ownedGear: string[]): EquippedGearMap {
  if (!raw || typeof raw !== 'object') return {};
  const ownedSet = new Set(ownedGear);
  const usedRelics = new Set<string>();
  const out: EquippedGearMap = {};

  for (const [heroKey, slotMap] of Object.entries(raw as Record<string, unknown>)) {
    if (!slotMap || typeof slotMap !== 'object') continue;
    const cleanSlots: Partial<Record<GearSlot, string>> = {};
    for (const slot of ALL_SLOTS) {
      const gearId = (slotMap as Record<string, unknown>)[slot];
      if (
        typeof gearId === 'string' &&
        ownedSet.has(gearId) &&
        !usedRelics.has(gearId)
      ) {
        const def = getGearDef(gearId);
        if (def && def.slot === slot) {
          cleanSlots[slot] = def.id;
          usedRelics.add(def.id);
        }
      }
    }
    if (Object.keys(cleanSlots).length > 0) {
      out[heroKey as HeroId] = cleanSlots;
    }
  }
  return out;
}

function sanitizeRecords(raw: unknown): Record<string, CampaignRecord> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, CampaignRecord> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!val || typeof val !== 'object') continue;
    const rec = val as Record<string, unknown>;
    const rawStars = Math.max(0, Math.min(3, Math.floor(Number(rec.stars) || 0))) as 0 | 1 | 2 | 3;
    const rawBestTime =
      typeof rec.bestTimeSec === 'number' && Number.isFinite(rec.bestTimeSec) && rec.bestTimeSec > 0
        ? Math.round(rec.bestTimeSec)
        : null;
    out[key] = {
      stars: rawStars,
      bestTimeSec: rawBestTime,
      bestReactions: Math.max(0, Math.floor(Number(rec.bestReactions) || 0)),
      clears: Math.max(0, Math.floor(Number(rec.clears) || 0))
    };
  }
  return out;
}

function sanitizeSiegeRecords(raw: unknown): Record<string, SiegeScenarioRecord> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, SiegeScenarioRecord> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!val || typeof val !== 'object') continue;
    const r = val as Record<string, unknown>;
    out[key] = {
      defenderBestStars: Math.max(0, Math.min(3, Math.floor(Number(r.defenderBestStars) || 0))),
      attackerBestStars: Math.max(0, Math.min(3, Math.floor(Number(r.attackerBestStars) || 0))),
      defenderClears: Math.max(0, Math.floor(Number(r.defenderClears) || 0)),
      attackerClears: Math.max(0, Math.floor(Number(r.attackerClears) || 0))
    };
  }
  return out;
}

function sanitizeEndgameClears(raw: unknown): Record<string, EndgameClearRecord> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, EndgameClearRecord> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!key || key.length > 48 || !val || typeof val !== 'object') continue;
    const r = val as Record<string, unknown>;
    const clears = Math.max(0, Math.floor(Number(r.clears) || 0));
    const cleared = Boolean(r.cleared) || clears > 0;
    const bestHpPct = Math.max(0, Math.min(100, Math.round(Number(r.bestHpPct) || 0)));
    if (cleared) {
      out[key] = { cleared: true, bestHpPct, clears: Math.max(1, clears) };
    }
  }
  return out;
}

function parseSaveObject(rawObj: unknown): SaveData | null {
  if (!rawObj || typeof rawObj !== 'object' || Array.isArray(rawObj)) return null;
  const parsed = rawObj as Record<string, unknown>;
  if (parsed.version !== 1 && parsed.version !== 2) return null;

  const base = createDefaultSave();
  const ownedGear = sanitizeOwnedGear(parsed.ownedGear);
  const equippedGear = sanitizeEquippedGear(parsed.equippedGear, ownedGear);

  const rawTreasury =
    parsed.treasury && typeof parsed.treasury === 'object'
      ? (parsed.treasury as Record<string, unknown>)
      : {};
  const rawCoins = rawTreasury.coins;
  const rawIron = rawTreasury.refinedIron;

  const rawTotals =
    parsed.totals && typeof parsed.totals === 'object'
      ? (parsed.totals as Record<string, unknown>)
      : {};

  const lastMode =
    typeof parsed.lastMode === 'string' && parsed.lastMode.trim().length > 0
      ? parsed.lastMode.trim().slice(0, 64)
      : undefined;

  const updatedAtMs =
    typeof parsed.updatedAtMs === 'number' &&
    Number.isFinite(parsed.updatedAtMs) &&
    parsed.updatedAtMs > 0
      ? Math.floor(parsed.updatedAtMs)
      : undefined;

  return {
    version: 2,
    tutorialDone: Boolean(parsed.tutorialDone),
    difficulty: isDifficultyMode(parsed.difficulty) ? parsed.difficulty : base.difficulty,
    autoCollect:
      typeof parsed.autoCollect === 'boolean' ? parsed.autoCollect : base.autoCollect,
    lastCampaignId:
      typeof parsed.lastCampaignId === 'string' && parsed.lastCampaignId.trim().length > 0
        ? parsed.lastCampaignId
        : base.lastCampaignId,
    lastMode,
    bestEndlessWave: nonNegInt(parsed.bestEndlessWave),
    bestTrialTimeSec:
      typeof parsed.bestTrialTimeSec === 'number' &&
      Number.isFinite(parsed.bestTrialTimeSec) &&
      parsed.bestTrialTimeSec > 0
        ? Math.round(parsed.bestTrialTimeSec)
        : null,
    records: sanitizeRecords(parsed.records),
    totals: {
      wins: nonNegInt(rawTotals.wins),
      kills: nonNegInt(rawTotals.kills),
      reactions: nonNegInt(rawTotals.reactions),
      combos: nonNegInt(rawTotals.combos)
    },
    audio: sanitizeAudio(parsed.audio),
    display: sanitizeDisplay(parsed.display),
    career: sanitizeCareer(parsed.career),
    achievements: sanitizeAchievements(parsed.achievements),
    treasury: {
      coins:
        typeof rawCoins === 'number' && Number.isFinite(rawCoins)
          ? Math.max(0, Math.floor(rawCoins))
          : base.treasury.coins,
      refinedIron:
        typeof rawIron === 'number' && Number.isFinite(rawIron)
          ? Math.max(0, Math.floor(rawIron))
          : base.treasury.refinedIron
    },
    ownedGear,
    equippedGear,
    devWins: nonNegInt(parsed.devWins),
    trialBestScore: nonNegInt(parsed.trialBestScore),
    siegeRecords: sanitizeSiegeRecords(parsed.siegeRecords),
    playerLordName:
      typeof parsed.playerLordName === 'string'
        ? sanitizePlayerLordName(parsed.playerLordName)
        : '',
    recommendedCampaignId: isValidCampaignId(parsed.recommendedCampaignId)
      ? parsed.recommendedCampaignId
      : null,
    postCampaignRecoShown: Boolean(parsed.postCampaignRecoShown),
    lastDailySupplyDate: sanitizeDateKey(parsed.lastDailySupplyDate),
    endgameClears: sanitizeEndgameClears(parsed.endgameClears),
    updatedAtMs
  };
}

function parseSaveJson(raw: string): SaveData | null {
  try {
    const parsed = JSON.parse(raw) as unknown;
    return parseSaveObject(parsed);
  } catch {
    return null;
  }
}

function countTotalStars(data: SaveData): number {
  let stars = 0;
  for (const rec of Object.values(data.records)) {
    stars += rec.stars;
  }
  for (const s of Object.values(data.siegeRecords)) {
    stars += s.defenderBestStars + s.attackerBestStars;
  }
  return stars;
}

function computeProgressScore(data: SaveData): number {
  const starPoints = countTotalStars(data) * 100;
  const achPoints = Object.keys(data.achievements).length * 80;
  const gearPoints = data.ownedGear.length * 60;
  const winPoints = (data.totals.wins + data.devWins) * 40;
  const endlessPoints = data.bestEndlessWave * 25;
  const trialPoints = data.bestTrialTimeSec !== null ? 200 : 0;
  const econPoints = Math.min(500, Math.floor(data.treasury.coins / 20));
  const killPoints = Math.min(500, Math.floor(data.totals.kills / 10));
  return (
    starPoints +
    achPoints +
    gearPoints +
    winPoints +
    endlessPoints +
    trialPoints +
    econPoints +
    killPoints +
    (data.tutorialDone ? 10 : 0)
  );
}

/**
 * Losslessly merges `incoming` into `target` (taking max stars, max treasury,
 * union of owned relics, union of achievements, max career stats, max endless wave,
 * and fastest trial clear time).
 */
function mergeSaveData(target: SaveData, incoming: SaveData): SaveData {
  const mergedRecords: Record<string, CampaignRecord> = {};
  const campKeys = new Set([...Object.keys(target.records), ...Object.keys(incoming.records)]);
  for (const k of campKeys) {
    const a = target.records[k];
    const b = incoming.records[k];
    if (a && !b) {
      mergedRecords[k] = { ...a };
    } else if (!a && b) {
      mergedRecords[k] = { ...b };
    } else if (a && b) {
      const bestTimeSec =
        a.bestTimeSec !== null && b.bestTimeSec !== null
          ? Math.min(a.bestTimeSec, b.bestTimeSec)
          : a.bestTimeSec ?? b.bestTimeSec;
      mergedRecords[k] = {
        stars: Math.max(a.stars, b.stars) as 0 | 1 | 2 | 3,
        bestTimeSec,
        bestReactions: Math.max(a.bestReactions, b.bestReactions),
        clears: Math.max(a.clears, b.clears)
      };
    }
  }

  const ownedGear = sanitizeOwnedGear([...target.ownedGear, ...incoming.ownedGear]);

  // Preserve target's equipped relics first, then fill open hero slots from incoming without duplicating relics
  const combinedRawEquip: Record<string, Record<string, string>> = {};
  for (const [heroKey, slots] of Object.entries(target.equippedGear)) {
    if (slots) combinedRawEquip[heroKey] = { ...slots } as Record<string, string>;
  }
  for (const [heroKey, slots] of Object.entries(incoming.equippedGear)) {
    if (!slots) continue;
    const dst = combinedRawEquip[heroKey] ?? {};
    for (const slot of ALL_SLOTS) {
      const gid = slots[slot];
      if (!dst[slot] && gid) {
        dst[slot] = gid;
      }
    }
    combinedRawEquip[heroKey] = dst;
  }
  const equippedGear = sanitizeEquippedGear(combinedRawEquip, ownedGear);

  const bestTrialTimeSec =
    target.bestTrialTimeSec !== null && incoming.bestTrialTimeSec !== null
      ? Math.min(target.bestTrialTimeSec, incoming.bestTrialTimeSec)
      : target.bestTrialTimeSec ?? incoming.bestTrialTimeSec;

  const mergedSiegeRecords: Record<string, SiegeScenarioRecord> = {};
  const siegeKeys = new Set([
    ...Object.keys(target.siegeRecords),
    ...Object.keys(incoming.siegeRecords)
  ]);
  for (const k of siegeKeys) {
    const a = target.siegeRecords[k];
    const b = incoming.siegeRecords[k];
    if (a && !b) {
      mergedSiegeRecords[k] = { ...a };
    } else if (!a && b) {
      mergedSiegeRecords[k] = { ...b };
    } else if (a && b) {
      mergedSiegeRecords[k] = {
        defenderBestStars: Math.max(a.defenderBestStars, b.defenderBestStars),
        attackerBestStars: Math.max(a.attackerBestStars, b.attackerBestStars),
        defenderClears: Math.max(a.defenderClears, b.defenderClears),
        attackerClears: Math.max(a.attackerClears, b.attackerClears)
      };
    }
  }

  const mergedAchievements: Record<string, number> = { ...target.achievements };
  for (const [id, ts] of Object.entries(incoming.achievements)) {
    if (!ACHIEVEMENT_MAP[id]) continue;
    const prev = mergedAchievements[id];
    mergedAchievements[id] = prev ? Math.min(prev, ts) : ts;
  }

  const mergedCareer: CareerStats = {
    totalPlaySec: Math.max(target.career.totalPlaySec, incoming.career.totalPlaySec),
    bossesSlain: Math.max(target.career.bossesSlain, incoming.career.bossesSlain),
    spiesCaptured: Math.max(target.career.spiesCaptured, incoming.career.spiesCaptured),
    verifiedIntels: Math.max(target.career.verifiedIntels, incoming.career.verifiedIntels),
    formationsUsed: Math.max(target.career.formationsUsed, incoming.career.formationsUsed),
    flawlessWins: Math.max(target.career.flawlessWins, incoming.career.flawlessWins),
    hardWins: Math.max(target.career.hardWins, incoming.career.hardWins),
    rallyBannersPlaced: Math.max(
      target.career.rallyBannersPlaced,
      incoming.career.rallyBannersPlaced
    )
  };

  return {
    version: 2,
    tutorialDone: target.tutorialDone || incoming.tutorialDone,
    difficulty: target.difficulty,
    autoCollect: target.autoCollect,
    lastCampaignId: target.lastCampaignId || incoming.lastCampaignId,
    lastMode: target.lastMode ?? incoming.lastMode,
    bestEndlessWave: Math.max(target.bestEndlessWave, incoming.bestEndlessWave),
    bestTrialTimeSec,
    records: mergedRecords,
    totals: {
      wins: Math.max(target.totals.wins, incoming.totals.wins),
      kills: Math.max(target.totals.kills, incoming.totals.kills),
      reactions: Math.max(target.totals.reactions, incoming.totals.reactions),
      combos: Math.max(target.totals.combos, incoming.totals.combos)
    },
    audio: { ...target.audio },
    display: { ...target.display },
    career: mergedCareer,
    achievements: mergedAchievements,
    treasury: {
      coins: Math.max(target.treasury.coins, incoming.treasury.coins),
      refinedIron: Math.max(target.treasury.refinedIron, incoming.treasury.refinedIron)
    },
    ownedGear,
    equippedGear,
    devWins: Math.max(target.devWins, incoming.devWins),
    trialBestScore: Math.max(target.trialBestScore, incoming.trialBestScore),
    siegeRecords: mergedSiegeRecords,
    playerLordName: target.playerLordName || incoming.playerLordName || '',
    recommendedCampaignId: target.recommendedCampaignId ?? incoming.recommendedCampaignId ?? null,
    postCampaignRecoShown: Boolean(target.postCampaignRecoShown || incoming.postCampaignRecoShown),
    lastDailySupplyDate:
      sanitizeDateKey(target.lastDailySupplyDate) >= sanitizeDateKey(incoming.lastDailySupplyDate)
        ? sanitizeDateKey(target.lastDailySupplyDate)
        : sanitizeDateKey(incoming.lastDailySupplyDate),
    endgameClears: (() => {
      const merged: Record<string, EndgameClearRecord> = {};
      const tMap = target.endgameClears ?? {};
      const iMap = incoming.endgameClears ?? {};
      const keys = new Set([...Object.keys(tMap), ...Object.keys(iMap)]);
      for (const k of keys) {
        const a = tMap[k];
        const b = iMap[k];
        if (a && !b) merged[k] = { ...a };
        else if (!a && b) merged[k] = { ...b };
        else if (a && b) {
          merged[k] = {
            cleared: a.cleared || b.cleared,
            bestHpPct: Math.max(a.bestHpPct, b.bestHpPct),
            clears: Math.max(a.clears, b.clears)
          };
        }
      }
      return merged;
    })(),
    updatedAtMs: Math.max(target.updatedAtMs ?? 0, incoming.updatedAtMs ?? 0, Date.now())
  };
}

class SaveStore {
  data: SaveData;
  private activeAccountId: string | null = null;
  private listeners = new Set<() => void>();

  constructor() {
    this.data = this.loadFromKey(STORAGE_KEY) ?? createDefaultSave();
  }

  private getActiveStorageKey(): string {
    return getStorageKeyForAccount(this.activeAccountId);
  }

  private loadFromKey(key: string): SaveData | null {
    try {
      const raw = platformEnv.storage.getItem(key);
      if (!raw) return null;
      return parseSaveJson(raw);
    } catch {
      return null;
    }
  }

  private notifyListeners(): void {
    for (const fn of this.listeners) {
      try {
        fn();
      } catch {
        // Isolate subscriber errors
      }
    }
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  getActiveAccountId(): string | null {
    return this.activeAccountId;
  }

  /**
   * Switches persistence slot to an account-isolated key (`sanguo_frontline_td_save_v1_u_<subHash>`)
   * or back to the default guest slot when `accountId` is `null`.
   * When `opts.mergeGuest` is true, losslessly unions guest progress into the account slot.
   */
  switchAccount(accountId: string | null, opts?: { mergeGuest?: boolean }): void {
    const normalizedId = accountId && accountId.trim().length > 0 ? accountId.trim() : null;
    const prevId = this.activeAccountId;

    // Persist current slot before switching
    this.save();

    const nextKey = getStorageKeyForAccount(normalizedId);
    const existing = this.loadFromKey(nextKey);
    let nextData: SaveData;

    if (normalizedId !== null && opts?.mergeGuest) {
      const guestData = this.loadFromKey(STORAGE_KEY);
      if (existing && guestData) {
        nextData = mergeSaveData(existing, guestData);
      } else if (!existing && guestData) {
        nextData = mergeSaveData(createDefaultSave(), guestData);
      } else {
        nextData = existing ?? createDefaultSave();
      }
    } else {
      nextData = existing ?? createDefaultSave();
    }

    this.activeAccountId = normalizedId;
    this.data = nextData;

    if (normalizedId !== null && (opts?.mergeGuest || !existing)) {
      this.save();
    } else if (prevId !== normalizedId) {
      this.save();
    }
    this.notifyListeners();
  }

  /**
   * Hydrates active profile from native Steam Auto-Cloud `profile.json` if it contains
   * richer or newer progress. Returns true when local state was updated.
   */
  hydrateFromCloudJson(rawJson: string): boolean {
    const parsed = this.extractSaveFromJsonOrEnvelope(rawJson).data;
    if (!parsed) return false;

    const beforeScore = computeProgressScore(this.data);
    const merged = mergeSaveData(this.data, parsed);
    const afterScore = computeProgressScore(merged);
    const cloudNewer = (parsed.updatedAtMs ?? 0) > (this.data.updatedAtMs ?? 0);

    if (afterScore > beforeScore || (cloudNewer && afterScore >= beforeScore)) {
      this.data = merged;
      this.persistLocalOnly();
      this.evaluateSaveAchievements();
      this.notifyListeners();
      return true;
    }
    return false;
  }

  /**
   * Exports the active save slot as a portable `SGTD1:<base64>` backup code.
   */
  exportBackupCode(): string {
    const json = JSON.stringify(this.data);
    return `${BACKUP_CODE_PREFIX}${utf8ToBase64(json)}`;
  }

  /**
   * Validates and losslessly merges a `SGTD1:<base64>` or `SGTD2:<base64>` backup code
   * into the active save slot.
   */
  importBackupCode(code: string): { ok: boolean; message: string } {
    const trimmed = typeof code === 'string' ? code.trim() : '';
    let prefix = '';
    if (trimmed.startsWith(BACKUP_CODE_PREFIX)) {
      prefix = BACKUP_CODE_PREFIX;
    } else if (trimmed.startsWith(BACKUP_CODE_PREFIX_V2)) {
      prefix = BACKUP_CODE_PREFIX_V2;
    } else {
      return {
        ok: false,
        message: '备份码格式错误：请粘贴以 SGTD1: 开头的完整存档备份码'
      };
    }

    const payload = trimmed.slice(prefix.length).replace(/\s+/g, '');
    if (!payload) {
      return { ok: false, message: '备份码内容为空，请重新复制后再试' };
    }

    try {
      const json = base64ToUtf8(payload);
      const parsed = parseSaveJson(json);
      if (!parsed) {
        return { ok: false, message: '存档备份码校验失败或版本不兼容，未修改当前进度' };
      }
      this.data = mergeSaveData(this.data, parsed);
      this.save();
      this.evaluateSaveAchievements();
      this.notifyListeners();
      return {
        ok: true,
        message: `存档备份恢复成功！当前神兵 ${this.data.ownedGear.length}/12，国库铜钱 ${this.data.treasury.coins}。`
      };
    } catch {
      return { ok: false, message: '备份码解码失败，请确认未截断或夹杂多余字符' };
    }
  }

  /**
   * Produces a pretty-printed, checksummed commercial JSON file for Desktop / Steam export.
   */
  exportSaveJsonFileContent(): string {
    const canonicalData = JSON.stringify(this.data);
    const envelope: ExportSaveFileEnvelope = {
      format: SAVE_FILE_FORMAT,
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      checksum: computeFnv1aHex(canonicalData),
      data: this.data
    };
    return JSON.stringify(envelope, null, 2);
  }

  private extractSaveFromJsonOrEnvelope(raw: string): {
    data: SaveData | null;
    error?: string;
  } {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return { data: null, error: '无效的 JSON 文件格式' };
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { data: null, error: '存档文件内容结构异常' };
    }

    const obj = parsed as Record<string, unknown>;
    if (obj.format === SAVE_FILE_FORMAT) {
      if (obj.schemaVersion !== 1 && obj.schemaVersion !== 2) {
        return { data: null, error: '不支持的存档文件版本' };
      }
      if (!obj.data || typeof obj.data !== 'object') {
        return { data: null, error: '存档文件缺少 data 字段' };
      }
      if (typeof obj.checksum === 'string' && obj.checksum.trim().length > 0) {
        const expected = computeFnv1aHex(JSON.stringify(obj.data));
        if (expected !== obj.checksum.trim().toLowerCase()) {
          return { data: null, error: '存档校验和不匹配，文件可能已损坏或被篡改' };
        }
      }
      const normalized = parseSaveObject(obj.data);
      if (!normalized) {
        return { data: null, error: '存档内容校验失败' };
      }
      return { data: normalized };
    }

    // Fallback: direct raw SaveData JSON (e.g. Steam Auto-Cloud profile.json)
    const direct = parseSaveObject(obj);
    if (!direct) {
      return { data: null, error: '未识别的烽火三国存档格式或版本不兼容' };
    }
    return { data: direct };
  }

  importSaveJsonFileContent(raw: string): SaveFileImportResult {
    if (typeof raw !== 'string' || raw.trim().length === 0) {
      return { ok: false, error: '存档文件内容为空' };
    }
    const { data: incoming, error } = this.extractSaveFromJsonOrEnvelope(raw);
    if (!incoming) {
      return { ok: false, error: error ?? '存档解析失败' };
    }

    const importedStars = countTotalStars(incoming);
    this.data = mergeSaveData(this.data, incoming);
    this.save();
    this.evaluateSaveAchievements();
    this.notifyListeners();
    return { ok: true, importedStars };
  }

  private persistLocalOnly(): string | null {
    try {
      const serialized = JSON.stringify(this.data);
      platformEnv.storage.setItem(this.getActiveStorageKey(), serialized);
      return serialized;
    } catch {
      return null;
    }
  }

  save(): void {
    this.data.updatedAtMs = Date.now();
    const serialized = this.persistLocalOnly();
    if (serialized) {
      steamBridge.mirrorSaveToNativeDisk(serialized);
    }
  }

  getRecord(campaignId: string): CampaignRecord {
    return (
      this.data.records[campaignId] ?? {
        stars: 0,
        bestTimeSec: null,
        bestReactions: 0,
        clears: 0
      }
    );
  }

  recordVictory(
    campaignId: string,
    stars: 1 | 2 | 3,
    clearTimeSec: number,
    kills: number,
    reactions: number,
    combos: number
  ): void {
    const prev = this.getRecord(campaignId);
    this.data.records[campaignId] = {
      stars: Math.max(prev.stars, stars) as 0 | 1 | 2 | 3,
      bestTimeSec:
        prev.bestTimeSec === null
          ? Math.round(clearTimeSec)
          : Math.min(prev.bestTimeSec, Math.round(clearTimeSec)),
      bestReactions: Math.max(prev.bestReactions, reactions),
      clears: prev.clears + 1
    };
    this.data.totals.wins += 1;
    this.data.totals.kills += kills;
    this.data.totals.reactions += reactions;
    this.data.totals.combos += combos;
    if (this.data.difficulty === 'hard') {
      this.data.career.hardWins += 1;
    }
    const nextReco = this.getRecommendedContinueTarget();
    this.data.recommendedCampaignId = nextReco.campaignId ?? null;
    this.save();
    this.evaluateSaveAchievements();
  }

  /** v3.8.0 Alias for `recordVictory` keeping campaign progression & recommendation synced. */
  recordCampaignVictory(
    campaignId: string,
    stars: 1 | 2 | 3,
    clearTimeSec: number,
    kills: number,
    reactions: number,
    combos: number
  ): void {
    this.recordVictory(campaignId, stars, clearTimeSec, kills, reactions, combos);
  }

  // === v3.8.0 Legacy-Safe Soft-Lock Progression Funnel & Smart Continue Recommendation ===

  private hasLegacyStageProgress(id: string): boolean {
    const rec = this.data.records[id];
    return Boolean(rec && (rec.stars >= 1 || rec.clears >= 1));
  }

  isCampaignUnlocked(id: CampaignId): boolean {
    if (id === 'hulao' || id === 'sandbox') return true;
    if (id === 'bowang') {
      return (
        this.hasLegacyStageProgress('hulao') ||
        this.hasLegacyStageProgress('bowang') ||
        this.hasLegacyStageProgress('changban') ||
        this.hasLegacyStageProgress('chibi') ||
        this.hasLegacyStageProgress('guandu') ||
        this.hasLegacyStageProgress('yiling')
      );
    }
    if (id === 'changban') {
      return (
        this.hasLegacyStageProgress('bowang') ||
        this.hasLegacyStageProgress('changban') ||
        this.hasLegacyStageProgress('chibi') ||
        this.hasLegacyStageProgress('guandu') ||
        this.hasLegacyStageProgress('yiling')
      );
    }
    if (id === 'chibi') {
      return (
        this.hasLegacyStageProgress('changban') ||
        this.hasLegacyStageProgress('chibi') ||
        this.hasLegacyStageProgress('guandu') ||
        this.hasLegacyStageProgress('yiling')
      );
    }
    if (id === 'guandu') {
      return (
        this.hasLegacyStageProgress('chibi') ||
        this.hasLegacyStageProgress('guandu') ||
        this.hasLegacyStageProgress('yiling')
      );
    }
    if (id === 'yiling') {
      return this.hasLegacyStageProgress('guandu') || this.hasLegacyStageProgress('yiling');
    }
    if (id === 'endless') {
      return (
        this.hasLegacyStageProgress('hulao') ||
        this.data.bestEndlessWave > 0 ||
        this.hasLegacyStageProgress('endless')
      );
    }
    if (id === 'trial') {
      return this.isTrialUnlocked();
    }
    return true;
  }

  isTrialUnlocked(): boolean {
    return (
      this.hasLegacyStageProgress('hulao') ||
      (this.data.bestTrialTimeSec !== null && this.data.bestTrialTimeSec > 0) ||
      this.data.trialBestScore > 0 ||
      this.hasLegacyStageProgress('trial')
    );
  }

  getCampaignUnlockHint(id: CampaignId): { zh: string; en: string } {
    switch (id) {
      case 'hulao':
        return { zh: '已解锁 · 第一关主线启程', en: 'Unlocked · Stage 1 Opening' };
      case 'sandbox':
        return { zh: '已解锁 · 自由演武试阵', en: 'Unlocked · Free Skirmish Drill' };
      case 'bowang':
        return {
          zh: '通关【第一关 · 虎牢关】任意星级解锁',
          en: 'Clear Stage 1 (Hulao Pass) with 1★+ to unlock'
        };
      case 'changban':
        return {
          zh: '通关【第二关 · 博望坡】任意星级解锁',
          en: 'Clear Stage 2 (Bowang Slope) with 1★+ to unlock'
        };
      case 'chibi':
        return {
          zh: '通关【第三关 · 长坂坡】任意星级解锁',
          en: 'Clear Stage 3 (Changban) with 1★+ to unlock'
        };
      case 'guandu':
        return {
          zh: '通关【第四关 · 赤壁总攻】任意星级解锁',
          en: 'Clear Stage 4 (Chibi Finale) with 1★+ to unlock'
        };
      case 'yiling':
        return {
          zh: '通关【第五关 · 官渡粮道】任意星级解锁',
          en: 'Clear Stage 5 (Guandu Supply Road) with 1★+ to unlock'
        };
      case 'endless':
        return {
          zh: '通关【第一关 · 虎牢关】后解锁无尽烽火',
          en: 'Clear Stage 1 (Hulao Pass) to unlock Endless Survival'
        };
      case 'trial':
        return {
          zh: '通关【第一关 · 虎牢关】后解锁神兵试炼',
          en: 'Clear Stage 1 (Hulao Pass) to unlock Warlord Trial'
        };
    }
  }

  getRecommendedContinueTarget(): ContinueRecommendation {
    const lastId = isValidCampaignId(this.data.lastCampaignId)
      ? this.data.lastCampaignId
      : undefined;
    const resolveReplayLast = (targetId: CampaignId): CampaignId | undefined => {
      if (!lastId || lastId === targetId) return undefined;
      return this.isCampaignUnlocked(lastId) ? lastId : undefined;
    };

    // 1. First unbeaten main story stage (hulao -> bowang -> changban -> chibi)
    for (const id of MAIN_CAMPAIGN_IDS) {
      if (!this.hasLegacyStageProgress(id)) {
        const title = CAMPAIGN_STAGE_TITLES[id];
        const replayLast = resolveReplayLast(id);
        return {
          mode: 'campaign',
          campaignId: id,
          reason: 'next_main',
          labelZh: id === 'hulao' ? `启程首战 · ${title.zh}` : `推进主线 · ${title.zh}`,
          labelEn: id === 'hulao' ? `Begin · ${title.en}` : `Next Story · ${title.en}`,
          subZh:
            id === 'hulao'
              ? '斩杀华雄初试锋芒，通关解锁博望坡、无尽与试炼'
              : '推进三国主线剧情，正面斩将赢取三星荣誉',
          subEn:
            id === 'hulao'
              ? 'Slay Hua Xiong to unlock Stage 2, Endless & Warlord Trial'
              : 'Advance the main story and slay the stage Boss for 3★ honors',
          ...(replayLast ? { replayLastCampaignId: replayLast } : {})
        };
      }
    }

    // 2. First main story stage below 3 stars (fill stars!)
    for (const id of MAIN_CAMPAIGN_IDS) {
      const stars = this.getRecord(id).stars;
      if (stars < 3) {
        const title = CAMPAIGN_STAGE_TITLES[id];
        const replayLast = resolveReplayLast(id);
        return {
          mode: 'campaign',
          campaignId: id,
          reason: 'fill_stars',
          labelZh: `冲击三星 · ${title.zh}`,
          labelEn: `3★ Mastery · ${title.en}`,
          subZh: `当前 ${stars}★ · 我城≥80% 且正面斩杀本关主将达成三星`,
          subEn: `Currently ${stars}★ · Hold ≥80% Citadel & slay Stage Boss for 3★`,
          ...(replayLast ? { replayLastCampaignId: replayLast } : {})
        };
      }
    }

    // 3. All 4 main stages 3★ -> Record challenges (Endless -> Trial once Endless >= Wave 10)
    if (this.data.bestEndlessWave >= 10) {
      const bestSec = this.data.bestTrialTimeSec;
      const replayLast = resolveReplayLast('trial');
      return {
        mode: 'trial',
        campaignId: 'trial',
        reason: 'record_trial',
        labelZh: '神兵试炼 · 刷新速通纪录',
        labelEn: 'Warlord Trial · Speedrun Record',
        subZh:
          bestSec !== null
            ? `最快通关 ${bestSec}s · 挑战更快斩杀四大 Boss，双倍神兵掉率`
            : '全 12 名将满阶连战四大 Boss · 双倍神兵掉率',
        subEn:
          bestSec !== null
            ? `Fastest clear ${bestSec}s · Push a new 4-Boss speedrun record`
            : 'All 12 Heroes unlocked vs 4 Bosses · 2x Divine Relic drops',
        ...(replayLast ? { replayLastCampaignId: replayLast } : {})
      };
    }

    const replayLast = resolveReplayLast('endless');
    return {
      mode: 'endless',
      campaignId: 'endless',
      reason: 'record_endless',
      labelZh: '无尽烽火 · 冲击波次纪录',
      labelEn: 'Endless Survival · Wave Record',
      subZh: `主线 12★ 达成！当前最高第 ${this.data.bestEndlessWave} 波，冲击第 10 波以上`,
      subEn: `12★ Campaign complete! Best Wave ${this.data.bestEndlessWave} — push past Wave 10`,
      ...(replayLast ? { replayLastCampaignId: replayLast } : {})
    };
  }

  shouldShowPostCampaignReco(): boolean {
    if (this.data.postCampaignRecoShown) return false;
    const chibiStars = this.getRecord('chibi').stars;
    const totalMainStars = MAIN_CAMPAIGN_IDS.reduce(
      (sum, id) => sum + this.getRecord(id).stars,
      0
    );
    return chibiStars >= 1 || totalMainStars >= 12;
  }

  markPostCampaignRecoShown(): void {
    if (!this.data.postCampaignRecoShown) {
      this.data.postCampaignRecoShown = true;
      this.save();
      this.notifyListeners();
    }
  }

  recordDefeatStats(kills: number, reactions: number, combos: number): void {
    this.data.totals.kills += kills;
    this.data.totals.reactions += reactions;
    this.data.totals.combos += combos;
    this.save();
    this.evaluateSaveAchievements();
  }

  getBestEndlessWave(): number {
    return this.data.bestEndlessWave;
  }

  recordEndlessWave(wave: number): boolean {
    const clean = Math.max(0, Math.floor(wave));
    if (clean > this.data.bestEndlessWave) {
      this.data.bestEndlessWave = clean;
      this.save();
      this.evaluateSaveAchievements();
      return true;
    }
    return false;
  }

  getBestTrialTimeSec(): number | null {
    return this.data.bestTrialTimeSec;
  }

  recordTrialClear(sec: number): boolean {
    if (!Number.isFinite(sec) || sec <= 0) return false;
    const clean = Math.max(1, Math.round(sec));
    const improved = this.data.bestTrialTimeSec === null || clean < this.data.bestTrialTimeSec;
    if (improved) {
      this.data.bestTrialTimeSec = clean;
      this.save();
    }
    this.evaluateSaveAchievements();
    return improved;
  }

  recordDevWin(): void {
    this.data.devWins += 1;
    if (this.data.difficulty === 'hard') {
      this.data.career.hardWins += 1;
    }
    this.save();
    this.evaluateSaveAchievements();
  }

  getSiegeRecord(id: string): SiegeScenarioRecord {
    return (
      this.data.siegeRecords[id] ?? {
        defenderBestStars: 0,
        attackerBestStars: 0,
        defenderClears: 0,
        attackerClears: 0
      }
    );
  }

  recordSiegeWin(id: string, role: SiegeRole, stars: number): void {
    const cleanStars = Math.max(1, Math.min(3, Math.floor(stars || 1)));
    const prev = this.getSiegeRecord(id);
    if (role === 'defender') {
      this.data.siegeRecords[id] = {
        ...prev,
        defenderBestStars: Math.max(prev.defenderBestStars, cleanStars),
        defenderClears: prev.defenderClears + 1
      };
    } else {
      this.data.siegeRecords[id] = {
        ...prev,
        attackerBestStars: Math.max(prev.attackerBestStars, cleanStars),
        attackerClears: prev.attackerClears + 1
      };
    }
    this.data.totals.wins += 1;
    if (this.data.difficulty === 'hard') {
      this.data.career.hardWins += 1;
    }
    this.save();
    this.evaluateSaveAchievements();
    this.notifyListeners();
  }

  recordTrialScore(score: number): void {
    const clean = Math.max(0, Math.floor(score));
    if (clean > this.data.trialBestScore) {
      this.data.trialBestScore = clean;
      this.save();
      this.evaluateSaveAchievements();
    }
  }

  setLastCampaign(id: string): void {
    this.data.lastCampaignId = id;
    this.save();
  }

  getLastMode(): string | undefined {
    return this.data.lastMode;
  }

  setLastMode(mode: string): void {
    const clean = mode.trim().slice(0, 64);
    if (!clean) return;
    if (this.data.lastMode !== clean) {
      this.data.lastMode = clean;
      this.save();
    }
  }

  getDifficulty(): DifficultyMode {
    return this.data.difficulty;
  }

  setDifficulty(d: DifficultyMode): void {
    if (!isDifficultyMode(d)) return;
    if (this.data.difficulty !== d) {
      this.data.difficulty = d;
      this.save();
    }
  }

  getAutoCollect(): boolean {
    return this.data.autoCollect;
  }

  setAutoCollect(v: boolean): void {
    const clean = Boolean(v);
    if (this.data.autoCollect !== clean) {
      this.data.autoCollect = clean;
      this.save();
    }
  }

  getPlayerLordName(): string {
    return sanitizePlayerLordName(this.data.playerLordName ?? '');
  }

  setPlayerLordName(raw: string): string {
    const clean = sanitizePlayerLordName(raw);
    if (this.data.playerLordName !== clean) {
      this.data.playerLordName = clean;
      this.save();
      this.notifyListeners();
    }
    return clean;
  }

  isTutorialDone(): boolean {
    return this.data.tutorialDone;
  }

  markTutorialDone(): void {
    if (!this.data.tutorialDone) {
      this.data.tutorialDone = true;
      this.save();
    }
  }

  getTreasury(): TreasuryData {
    return {
      coins: this.data.treasury.coins,
      refinedIron: this.data.treasury.refinedIron
    };
  }

  spendTreasuryCoins(amount: number): boolean {
    const cost = Math.max(0, Math.floor(amount));
    if (cost === 0) return true;
    if (this.data.treasury.coins < cost) return false;
    this.data.treasury.coins -= cost;
    this.save();
    return true;
  }

  addTreasuryCoins(amount: number): void {
    const add = Math.max(0, Math.floor(amount));
    if (add <= 0) return;
    this.data.treasury.coins += add;
    this.save();
  }

  /**
   * Records a clear on one of the 6 Viral Endgame Challenges, ratcheting best remaining citadel HP%.
   */
  recordEndgameClear(
    challengeId: string,
    citadelHpPct: number
  ): { isNewBest: boolean; record: EndgameClearRecord } {
    const cleanId = challengeId.trim();
    const hpPct = Math.max(1, Math.min(100, Math.round(citadelHpPct)));
    if (!this.data.endgameClears) {
      this.data.endgameClears = {};
    }
    const prev = this.data.endgameClears[cleanId];
    const isNewBest = !prev || hpPct > prev.bestHpPct;
    const next: EndgameClearRecord = {
      cleared: true,
      bestHpPct: prev ? Math.max(prev.bestHpPct, hpPct) : hpPct,
      clears: (prev?.clears ?? 0) + 1
    };
    this.data.endgameClears[cleanId] = next;
    this.save();
    this.notifyListeners();
    return { isNewBest, record: { ...next } };
  }

  getEndgameClear(challengeId: string): EndgameClearRecord | null {
    const rec = this.data.endgameClears?.[challengeId];
    return rec && rec.cleared ? { ...rec } : null;
  }

  getEndgameClearedCount(): number {
    const map = this.data.endgameClears;
    if (!map) return 0;
    return Object.values(map).filter((r) => Boolean(r?.cleared)).length;
  }

  /**
   * Non-IAP Daily Supply check: returns true once per calendar day (`YYYY-MM-DD`).
   */
  canClaimDailySupply(todayKey?: string): boolean {
    const key = sanitizeDateKey(todayKey) || getLocalTodayDateKey();
    return sanitizeDateKey(this.data.lastDailySupplyDate) !== key;
  }

  /**
   * Non-IAP Daily Supply claim: grants modest Treasury coins & refined iron once per calendar day.
   * Passing `doubled = true` (after optional IAA Rewarded Video) doubles the grant with ZERO IAP.
   */
  claimDailySupply(doubled = false, todayKey?: string): DailySupplyResult {
    const key = sanitizeDateKey(todayKey) || getLocalTodayDateKey();
    if (!this.canClaimDailySupply(key)) {
      return {
        claimed: false,
        dateKey: key,
        coinsGranted: 0,
        refinedIronGranted: 0,
        doubled: false,
        totalCoinsAfter: this.data.treasury.coins,
        totalRefinedIronAfter: this.data.treasury.refinedIron
      };
    }
    const mult = doubled ? 2 : 1;
    const coinsGranted = DAILY_SUPPLY_BASE_COINS * mult;
    const refinedIronGranted = DAILY_SUPPLY_BASE_IRON * mult;
    this.data.lastDailySupplyDate = key;
    this.data.treasury.coins += coinsGranted;
    this.data.treasury.refinedIron += refinedIronGranted;
    this.save();
    this.notifyListeners();
    return {
      claimed: true,
      dateKey: key,
      coinsGranted,
      refinedIronGranted,
      doubled: Boolean(doubled),
      totalCoinsAfter: this.data.treasury.coins,
      totalRefinedIronAfter: this.data.treasury.refinedIron
    };
  }

  updateAudio(partial: Partial<AudioSettings>): void {
    const next: AudioSettings = {
      ...this.data.audio,
      ...partial
    };
    this.data.audio = sanitizeAudio(next);
    this.save();
    this.notifyListeners();
  }

  // === Display & Accessibility Settings ===

  getDisplaySettings(): DisplaySettings {
    return { ...this.data.display };
  }

  saveDisplaySettings(patch: Partial<DisplaySettings>): DisplaySettings {
    this.data.display = sanitizeDisplay({
      ...this.data.display,
      ...patch
    });
    this.save();
    this.notifyListeners();
    return this.getDisplaySettings();
  }

  // === Achievements & Career Stats ===

  getAchievementProgress(): AchievementProgress {
    const records: Record<string, number> = { ...this.data.achievements };
    const unlockedIds = ACHIEVEMENT_DEFS.filter((def) => Boolean(records[def.id])).map(
      (def) => def.id
    );
    const unlockedCount = unlockedIds.length;
    const totalCount = ACHIEVEMENT_DEFS.length;
    const pointsEarned = unlockedIds.reduce(
      (sum, id) => sum + (ACHIEVEMENT_MAP[id]?.points ?? 0),
      0
    );
    const totalPoints = TOTAL_ACHIEVEMENT_POINTS;
    const pct = totalCount > 0 ? Math.round((unlockedCount / totalCount) * 100) : 0;
    return {
      unlockedIds,
      unlockedCount,
      totalCount,
      pointsEarned,
      totalPoints,
      pct,
      records
    };
  }

  /**
   * Idempotently unlocks an achievement by ID.
   * Returns `AchievementDef` ONLY on first-ever unlock, persists immediately,
   * and notifies `steamBridge.notifyAchievementUnlocked(def.steamApiName)`.
   */
  unlockAchievement(id: string): AchievementDef | null {
    const def = ACHIEVEMENT_MAP[id];
    if (!def) return null;
    if (this.data.achievements[id]) return null;

    this.data.achievements[id] = Date.now();
    this.save();
    steamBridge.notifyAchievementUnlocked(def.steamApiName);
    this.notifyListeners();
    return def;
  }

  /**
   * Evaluates all cumulative & save-derived Steam achievement criteria and
   * returns any newly unlocked achievements.
   */
  evaluateSaveAchievements(): AchievementDef[] {
    const d = this.data;
    const anyCampaignClear = Object.values(d.records).some((r) => r.clears > 0 || r.stars > 0);
    const anySiegeClear = Object.values(d.siegeRecords).some(
      (r) => r.defenderClears > 0 || r.attackerClears > 0
    );

    const checks: Array<[string, boolean]> = [
      [
        'first_victory',
        d.totals.wins >= 1 ||
          d.devWins >= 1 ||
          anyCampaignClear ||
          anySiegeClear ||
          d.bestTrialTimeSec !== null
      ],
      ['hulao_clear', (d.records.hulao?.clears ?? 0) >= 1 || (d.records.hulao?.stars ?? 0) >= 1],
      ['chibi_clear', (d.records.chibi?.clears ?? 0) >= 1 || (d.records.chibi?.stars ?? 0) >= 1],
      [
        'three_stars_all',
        MAIN_CAMPAIGN_IDS.every((cid) => (d.records[cid]?.stars ?? 0) >= 3)
      ],
      ['flawless_citadel', d.career.flawlessWins >= 1],
      ['elemental_spark', d.totals.reactions >= 10],
      ['elemental_master', d.totals.reactions >= 100],
      ['combo_debut', d.totals.combos >= 1],
      ['combo_virtuoso', d.totals.combos >= 10],
      ['slayer_500', d.totals.kills >= 500],
      ['dev_first_win', d.devWins >= 1],
      ['crane_flank', d.career.formationsUsed >= 1],
      ['master_scout', d.career.verifiedIntels >= 1],
      ['counter_spy', d.career.spiesCaptured >= 1],
      ['mixed_arms', d.career.rallyBannersPlaced >= 1],
      [
        'siege_hefei',
        (d.siegeRecords.hefei_215?.defenderClears ?? 0) +
          (d.siegeRecords.hefei_215?.attackerClears ?? 0) >=
          1
      ],
      [
        'siege_chencang',
        (d.siegeRecords.chencang_228?.defenderClears ?? 0) +
          (d.siegeRecords.chencang_228?.attackerClears ?? 0) >=
          1
      ],
      [
        'siege_fancheng',
        (d.siegeRecords.fancheng_219?.defenderClears ?? 0) +
          (d.siegeRecords.fancheng_219?.attackerClears ?? 0) >=
          1
      ],
      [
        'siege_empty_fort',
        (d.siegeRecords.xicheng_228?.defenderClears ?? 0) +
          (d.siegeRecords.xicheng_228?.attackerClears ?? 0) >=
          1
      ],
      ['endless_wave_10', d.bestEndlessWave >= 10],
      ['trial_clear', d.bestTrialTimeSec !== null || d.trialBestScore > 0],
      ['trial_speedrun', d.bestTrialTimeSec !== null && d.bestTrialTimeSec <= 150],
      ['armory_collector', d.ownedGear.length >= 8],
      ['overlord_conqueror', d.career.hardWins >= 1]
    ];

    const unlocked: AchievementDef[] = [];
    for (const [id, ok] of checks) {
      if (!ok || d.achievements[id]) continue;
      const def = ACHIEVEMENT_MAP[id];
      if (!def) continue;
      d.achievements[id] = Date.now();
      unlocked.push(def);
    }

    if (unlocked.length > 0) {
      this.save();
      for (const def of unlocked) {
        steamBridge.notifyAchievementUnlocked(def.steamApiName);
      }
      this.notifyListeners();
    }
    return unlocked;
  }

  /**
   * Increments career statistics by the given positive deltas, persists,
   * and returns any newly unlocked achievements.
   */
  recordCareerStat(patch: Partial<CareerStats>): AchievementDef[] {
    let changed = false;
    const keys: Array<keyof CareerStats> = [
      'totalPlaySec',
      'bossesSlain',
      'spiesCaptured',
      'verifiedIntels',
      'formationsUsed',
      'flawlessWins',
      'hardWins',
      'rallyBannersPlaced'
    ];
    for (const k of keys) {
      const delta = patch[k];
      if (typeof delta === 'number' && Number.isFinite(delta) && delta > 0) {
        this.data.career[k] += Math.floor(delta);
        changed = true;
      }
    }
    if (changed) {
      this.save();
    }
    return this.evaluateSaveAchievements();
  }

  // === Divine Armory & Gear Management ===

  getOwnedGearDefs(): GearDef[] {
    const defs: GearDef[] = [];
    for (const id of this.data.ownedGear) {
      const def = getGearDef(id);
      if (def) defs.push(def);
    }
    return defs;
  }

  getHeroEquipped(heroId: HeroId): Partial<Record<GearSlot, string>> {
    return this.data.equippedGear[heroId] ?? {};
  }

  getHeroBonuses(heroId: HeroId): HeroGearBonuses {
    return computeHeroGearBonuses(this.getHeroEquipped(heroId));
  }

  getGearOwner(gearId: string): HeroId | null {
    for (const [heroKey, slots] of Object.entries(this.data.equippedGear)) {
      if (!slots) continue;
      for (const slot of ALL_SLOTS) {
        if (slots[slot] === gearId) {
          return heroKey as HeroId;
        }
      }
    }
    return null;
  }

  /**
   * Equips an owned Divine Relic onto `heroId`.
   * Automatically unequips the unique relic from any other hero currently wearing it.
   */
  equipGear(heroId: HeroId, gearId: string): void {
    const def = getGearDef(gearId);
    if (!def || !this.data.ownedGear.includes(def.id)) return;

    // Auto-unequip from any other hero wearing this unique relic
    for (const [otherKey, otherSlots] of Object.entries(this.data.equippedGear)) {
      if (!otherSlots) continue;
      for (const slot of ALL_SLOTS) {
        if (otherSlots[slot] === def.id) {
          delete otherSlots[slot];
        }
      }
      if (Object.keys(otherSlots).length === 0) {
        delete this.data.equippedGear[otherKey as HeroId];
      }
    }

    const current = this.data.equippedGear[heroId] ?? {};
    current[def.slot] = def.id;
    this.data.equippedGear[heroId] = current;
    this.save();
  }

  unequipSlot(heroId: HeroId, slot: GearSlot): void {
    const current = this.data.equippedGear[heroId];
    if (!current || !current[slot]) return;
    delete current[slot];
    if (Object.keys(current).length === 0) {
      delete this.data.equippedGear[heroId];
    }
    this.save();
  }

  /**
   * Equips the highest-affinity owned gear across all 3 slots onto `heroId`.
   * Prefers unequipped relics first; if all owned relics in a slot are worn by others,
   * selects the strongest fitting relic for `heroId`.
   */
  autoEquipHero(heroId: HeroId): void {
    const ownedDefs = this.getOwnedGearDefs();
    if (ownedDefs.length === 0) return;

    for (const slot of ALL_SLOTS) {
      const candidates = ownedDefs.filter((g) => g.slot === slot);
      if (candidates.length === 0) continue;

      const freeCandidates = candidates.filter((g) => {
        const owner = this.getGearOwner(g.id);
        return owner === null || owner === heroId;
      });
      const pool = freeCandidates.length > 0 ? freeCandidates : candidates;

      let best = pool[0];
      let bestScore = scoreGearForHero(best, heroId);
      for (let i = 1; i < pool.length; i++) {
        const sc = scoreGearForHero(pool[i], heroId);
        if (sc > bestScore) {
          best = pool[i];
          bestScore = sc;
        }
      }
      this.equipGear(heroId, best.id);
    }
  }

  /**
   * Distributes all owned unique Divine Relics across the provided `heroIds`
   * (no relic duplicated across two heroes), maximizing rarity + hero lore affinity.
   */
  autoEquipAll(heroIds: HeroId[]): void {
    const ownedDefs = this.getOwnedGearDefs();
    if (ownedDefs.length === 0 || heroIds.length === 0) return;

    // Clear slots for the target roster so we compute a globally clean assignment
    const nextEquipped: EquippedGearMap = { ...this.data.equippedGear };
    for (const hid of heroIds) {
      delete nextEquipped[hid];
    }

    // Track relics still worn by heroes outside heroIds
    const takenRelics = new Set<string>();
    for (const slots of Object.values(nextEquipped)) {
      if (!slots) continue;
      for (const slot of ALL_SLOTS) {
        const id = slots[slot];
        if (id) takenRelics.add(id);
      }
    }

    // Assign each slot greedily by highest (hero, relic) affinity pair
    for (const slot of ALL_SLOTS) {
      const availableGear = ownedDefs.filter((g) => g.slot === slot && !takenRelics.has(g.id));
      const availableHeroes = new Set<HeroId>(heroIds);

      const pairs: Array<{ heroId: HeroId; gear: GearDef; score: number }> = [];
      for (const hid of availableHeroes) {
        for (const gear of availableGear) {
          pairs.push({ heroId: hid, gear, score: scoreGearForHero(gear, hid) });
        }
      }
      pairs.sort((a, b) => b.score - a.score);

      for (const pair of pairs) {
        if (!availableHeroes.has(pair.heroId) || takenRelics.has(pair.gear.id)) continue;
        const slots = nextEquipped[pair.heroId] ?? {};
        slots[slot] = pair.gear.id;
        nextEquipped[pair.heroId] = slots;
        availableHeroes.delete(pair.heroId);
        takenRelics.add(pair.gear.id);
      }
    }

    this.data.equippedGear = nextEquipped;
    this.save();
  }

  /**
   * Spends `FORGE_COST_COINS` (180) to forge a Divine Relic.
   * Duplicates refund `DUPLICATE_REFUND_COINS` (90) coins + 12 Refined Iron.
   */
  forgeGear(): ForgeGearResult {
    if (this.data.treasury.coins < FORGE_COST_COINS) {
      return {
        ok: false,
        reason: `铜钱不足（需要 ${FORGE_COST_COINS} 铜钱，当前 ${this.data.treasury.coins}）`
      };
    }

    this.data.treasury.coins -= FORGE_COST_COINS;
    const { gear, duplicate } = rollForgeGear(this.data.ownedGear);

    if (!duplicate && !this.data.ownedGear.includes(gear.id)) {
      this.data.ownedGear.push(gear.id);
      this.save();
      this.evaluateSaveAchievements();
      return { ok: true, gear, duplicate: false };
    }

    this.data.treasury.coins += DUPLICATE_REFUND_COINS;
    this.data.treasury.refinedIron += 12;
    this.save();
    return {
      ok: true,
      gear,
      duplicate: true,
      refundCoins: DUPLICATE_REFUND_COINS
    };
  }

  /**
   * Post-battle auto-loot settlement: automatically sweeps leftover field orbs,
   * supply crates, and surplus grain + converts kills/bosses/reactions into Coins,
   * Refined Iron, and a chance to drop a Divine Relic. Persists immediately.
   */
  claimBattleSpoils(input: BattleSpoilsInput): BattleLootSummary {
    const tier = Math.max(1, Math.min(4, Math.floor(input.difficultyTier || 1)));
    const kills = Math.max(0, Math.floor(input.kills || 0));
    const bossesKilled = Math.max(0, Math.floor(input.bossesKilled || 0));
    const reactions = Math.max(0, Math.floor(input.reactions || 0));
    const sweptOrbs = Math.max(0, Math.floor(input.leftoverOrbsCount || 0));
    const sweptCrates = Math.max(0, Math.floor(input.leftoverCratesCount || 0));
    const leftoverGrain = Math.max(0, Math.floor(input.leftoverGrain || 0));
    const leftoverCoins = Math.max(0, Math.floor(input.leftoverCoins || 0));
    const foundryBonus = Math.max(0, Number(input.foundryDropBonusPct) || 0);
    const diffMode = input.difficulty ?? this.data.difficulty;
    const lootMult = diffMode === 'hard' ? 1.5 : diffMode === 'normal' ? 1.25 : 1.0;

    const modeBonus =
      input.mode === 'trial'
        ? 55
        : input.mode === 'development'
        ? 45
        : input.mode === 'pvp'
        ? 40
        : 0;

    const baseCoins = Math.round(
      ((input.won ? 85 + tier * 35 + modeBonus : 35 + tier * 12) +
        Math.min(180, kills * 2.2) +
        bossesKilled * 45 +
        Math.min(90, reactions * 4)) *
        lootMult
    );

    const sweptBonusCoins =
      sweptOrbs * 8 +
      sweptCrates * 24 +
      Math.min(60, Math.floor(leftoverGrain / 18)) +
      leftoverCoins;

    const refinedIronEarned = Math.max(
      4,
      Math.round(
        (input.won ? 12 : 5) +
          bossesKilled * 8 +
          sweptCrates * 4 +
          tier * 4 +
          Math.min(25, kills * 0.25)
      )
    );

    // Roll Divine Relic drop (Lv.4 Foundry adds bonus relic drop chance)
    let droppedGear: GearDef | null = null;
    let droppedGearDuplicate = false;
    let duplicateBonusCoins = 0;

    const eligibleForDrop = input.won || kills >= 8 || bossesKilled >= 1 || sweptCrates >= 1;
    if (eligibleForDrop) {
      const dropTier = input.won
        ? input.mode === 'trial'
          ? Math.max(3, tier + 1)
          : tier + (foundryBonus >= 0.15 ? 1 : 0)
        : Math.max(0, tier - 1);
      droppedGear = rollBattleLootGear(this.data.ownedGear, dropTier);
      if (!droppedGear && foundryBonus > 0 && Math.random() < foundryBonus) {
        droppedGear = rollBattleLootGear(this.data.ownedGear, Math.max(2, dropTier + 1));
      }
      if (droppedGear) {
        if (this.data.ownedGear.includes(droppedGear.id)) {
          droppedGearDuplicate = true;
          duplicateBonusCoins = DUPLICATE_REFUND_COINS;
        } else {
          this.data.ownedGear.push(droppedGear.id);
        }
      }
    }

    const coinsEarned = baseCoins + sweptBonusCoins + duplicateBonusCoins;
    this.data.treasury.coins += coinsEarned;
    this.data.treasury.refinedIron += refinedIronEarned;

    if (bossesKilled > 0) {
      this.data.career.bossesSlain += bossesKilled;
    }
    if (input.won && input.mode === 'development') {
      this.data.devWins += 1;
    }
    if (input.won && diffMode === 'hard') {
      this.data.career.hardWins += 1;
    }
    if (input.mode === 'trial') {
      const trialScore = kills * 25 + bossesKilled * 200 + reactions * 15 + (input.won ? 500 : 0);
      if (trialScore > this.data.trialBestScore) {
        this.data.trialBestScore = trialScore;
      }
    }

    this.save();
    this.evaluateSaveAchievements();

    return {
      won: input.won,
      mode: input.mode,
      coinsEarned,
      baseCoins,
      sweptBonusCoins,
      duplicateBonusCoins,
      refinedIronEarned,
      sweptOrbs,
      sweptCrates,
      droppedGear,
      droppedGearDuplicate,
      totalCoinsAfter: this.data.treasury.coins,
      totalRefinedIronAfter: this.data.treasury.refinedIron
    };
  }

  resetAll(): void {
    this.data = createDefaultSave();
    this.save();
    this.notifyListeners();
  }

  resetActiveProfileSave(): SaveData {
    this.resetAll();
    return this.data;
  }
}

export const saveStore = new SaveStore();

// Wire native Steam Auto-Cloud hydrator into steamBridge without circular runtime imports
steamBridge.registerSaveHydrator((rawJson: string) => saveStore.hydrateFromCloudJson(rawJson));

// === Top-level helper exports ===

export function getDisplaySettings(): DisplaySettings {
  return saveStore.getDisplaySettings();
}

export function saveDisplaySettings(patch: Partial<DisplaySettings>): DisplaySettings {
  return saveStore.saveDisplaySettings(patch);
}

export function getAchievementProgress(): AchievementProgress {
  return saveStore.getAchievementProgress();
}

export function unlockAchievement(id: string): AchievementDef | null {
  return saveStore.unlockAchievement(id);
}

export function evaluateSaveAchievements(): AchievementDef[] {
  return saveStore.evaluateSaveAchievements();
}

export function recordCareerStat(patch: Partial<CareerStats>): AchievementDef[] {
  return saveStore.recordCareerStat(patch);
}

export function exportSaveJsonFileContent(): string {
  return saveStore.exportSaveJsonFileContent();
}

export function importSaveJsonFileContent(raw: string): SaveFileImportResult {
  return saveStore.importSaveJsonFileContent(raw);
}

export function resetActiveProfileSave(): SaveData {
  return saveStore.resetActiveProfileSave();
}

export function getPlayerLordName(): string {
  return saveStore.getPlayerLordName();
}

export function setPlayerLordName(raw: string): string {
  return saveStore.setPlayerLordName(raw);
}

export function isCampaignUnlocked(id: CampaignId): boolean {
  return saveStore.isCampaignUnlocked(id);
}

export function isTrialUnlocked(): boolean {
  return saveStore.isTrialUnlocked();
}

export function getCampaignUnlockHint(id: CampaignId): { zh: string; en: string } {
  return saveStore.getCampaignUnlockHint(id);
}

export function getRecommendedContinueTarget(): ContinueRecommendation {
  return saveStore.getRecommendedContinueTarget();
}

export function shouldShowPostCampaignReco(): boolean {
  return saveStore.shouldShowPostCampaignReco();
}

export function markPostCampaignRecoShown(): void {
  saveStore.markPostCampaignRecoShown();
}

export function canClaimDailySupply(todayKey?: string): boolean {
  return saveStore.canClaimDailySupply(todayKey);
}

export function claimDailySupply(doubled = false, todayKey?: string): DailySupplyResult {
  return saveStore.claimDailySupply(doubled, todayKey);
}

export { GEAR_DEFS };
