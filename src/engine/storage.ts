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
import type { HeroId } from '../types';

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
  volume: number; // 0..1
}

export interface TreasuryData {
  coins: number;
  refinedIron: number;
}

export type EquippedGearMap = Partial<Record<HeroId, Partial<Record<GearSlot, string>>>>;

export interface SaveData {
  version: 1;
  tutorialDone: boolean;
  difficulty: DifficultyMode;
  autoCollect: boolean;
  lastCampaignId: string;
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
  treasury: TreasuryData;
  ownedGear: string[];
  equippedGear: EquippedGearMap;
  devWins: number;
  trialBestScore: number;
  siegeRecords: Record<string, SiegeScenarioRecord>;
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

const STORAGE_KEY = 'sanguo_frontline_td_save_v1';
const BACKUP_CODE_PREFIX = 'SGTD1:';
const ALL_SLOTS: readonly GearSlot[] = ['weapon', 'armor', 'relic'];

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

function createDefaultSave(): SaveData {
  return {
    version: 1,
    tutorialDone: false,
    difficulty: 'normal',
    autoCollect: true,
    lastCampaignId: 'hulao',
    bestEndlessWave: 0,
    bestTrialTimeSec: null,
    records: {},
    totals: { wins: 0, kills: 0, reactions: 0, combos: 0 },
    audio: { sfxMuted: false, bgmMuted: false, volume: 0.75 },
    treasury: { coins: 200, refinedIron: 20 },
    ownedGear: [...STARTER_GEAR_IDS],
    equippedGear: {},
    devWins: 0,
    trialBestScore: 0,
    siegeRecords: {}
  };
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

function parseSaveJson(raw: string): SaveData | null {
  try {
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (!parsed || typeof parsed !== 'object' || parsed.version !== 1) return null;
    const base = createDefaultSave();
    const ownedGear = sanitizeOwnedGear(parsed.ownedGear);
    const equippedGear = sanitizeEquippedGear(parsed.equippedGear, ownedGear);

    const rawCoins = parsed.treasury?.coins;
    const rawIron = parsed.treasury?.refinedIron;

    return {
      version: 1,
      tutorialDone: Boolean(parsed.tutorialDone),
      difficulty: isDifficultyMode(parsed.difficulty) ? parsed.difficulty : base.difficulty,
      autoCollect:
        typeof parsed.autoCollect === 'boolean' ? parsed.autoCollect : base.autoCollect,
      lastCampaignId:
        typeof parsed.lastCampaignId === 'string' ? parsed.lastCampaignId : base.lastCampaignId,
      bestEndlessWave: Math.max(0, Math.floor(Number(parsed.bestEndlessWave) || 0)),
      bestTrialTimeSec:
        typeof parsed.bestTrialTimeSec === 'number' &&
        Number.isFinite(parsed.bestTrialTimeSec) &&
        parsed.bestTrialTimeSec > 0
          ? Math.round(parsed.bestTrialTimeSec)
          : null,
      records: sanitizeRecords(parsed.records),
      totals: {
        wins: Math.max(0, Math.floor(Number(parsed.totals?.wins) || 0)),
        kills: Math.max(0, Math.floor(Number(parsed.totals?.kills) || 0)),
        reactions: Math.max(0, Math.floor(Number(parsed.totals?.reactions) || 0)),
        combos: Math.max(0, Math.floor(Number(parsed.totals?.combos) || 0))
      },
      audio: {
        sfxMuted: Boolean(parsed.audio?.sfxMuted),
        bgmMuted: Boolean(parsed.audio?.bgmMuted),
        volume:
          typeof parsed.audio?.volume === 'number' && Number.isFinite(parsed.audio.volume)
            ? Math.max(0, Math.min(1, parsed.audio.volume))
            : 0.75
      },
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
      devWins: Math.max(0, Math.floor(Number(parsed.devWins) || 0)),
      trialBestScore: Math.max(0, Math.floor(Number(parsed.trialBestScore) || 0)),
      siegeRecords: sanitizeSiegeRecords(parsed.siegeRecords)
    };
  } catch {
    return null;
  }
}

/**
 * Losslessly merges `incoming` into `target` (taking max stars, max treasury,
 * union of owned relics, max endless wave, and fastest trial clear time).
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

  return {
    version: 1,
    tutorialDone: target.tutorialDone || incoming.tutorialDone,
    difficulty: target.difficulty,
    autoCollect: target.autoCollect,
    lastCampaignId: target.lastCampaignId || incoming.lastCampaignId,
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
    treasury: {
      coins: Math.max(target.treasury.coins, incoming.treasury.coins),
      refinedIron: Math.max(target.treasury.refinedIron, incoming.treasury.refinedIron)
    },
    ownedGear,
    equippedGear,
    devWins: Math.max(target.devWins, incoming.devWins),
    trialBestScore: Math.max(target.trialBestScore, incoming.trialBestScore),
    siegeRecords: mergedSiegeRecords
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
      if (typeof window === 'undefined' || !window.localStorage) {
        return null;
      }
      const raw = window.localStorage.getItem(key);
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
   * Exports the active save slot as a portable `SGTD1:<base64>` backup code.
   */
  exportBackupCode(): string {
    const json = JSON.stringify(this.data);
    return `${BACKUP_CODE_PREFIX}${utf8ToBase64(json)}`;
  }

  /**
   * Validates and losslessly merges a `SGTD1:<base64>` backup code into the active save slot.
   */
  importBackupCode(code: string): { ok: boolean; message: string } {
    const trimmed = typeof code === 'string' ? code.trim() : '';
    if (!trimmed.startsWith(BACKUP_CODE_PREFIX)) {
      return {
        ok: false,
        message: '备份码格式错误：请粘贴以 SGTD1: 开头的完整存档备份码'
      };
    }

    const payload = trimmed.slice(BACKUP_CODE_PREFIX.length).replace(/\s+/g, '');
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
      this.notifyListeners();
      return {
        ok: true,
        message: `存档备份恢复成功！当前神兵 ${this.data.ownedGear.length}/12，国库铜钱 ${this.data.treasury.coins}。`
      };
    } catch {
      return { ok: false, message: '备份码解码失败，请确认未截断或夹杂多余字符' };
    }
  }

  save(): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.setItem(this.getActiveStorageKey(), JSON.stringify(this.data));
    } catch {
      // Ignore storage quota or private browsing errors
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
    this.save();
  }

  recordDefeatStats(kills: number, reactions: number, combos: number): void {
    this.data.totals.kills += kills;
    this.data.totals.reactions += reactions;
    this.data.totals.combos += combos;
    this.save();
  }

  getBestEndlessWave(): number {
    return this.data.bestEndlessWave;
  }

  recordEndlessWave(wave: number): boolean {
    const clean = Math.max(0, Math.floor(wave));
    if (clean > this.data.bestEndlessWave) {
      this.data.bestEndlessWave = clean;
      this.save();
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
    if (this.data.bestTrialTimeSec === null || clean < this.data.bestTrialTimeSec) {
      this.data.bestTrialTimeSec = clean;
      this.save();
      return true;
    }
    return false;
  }

  recordDevWin(): void {
    this.data.devWins += 1;
    this.save();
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
    this.save();
    this.notifyListeners();
  }

  recordTrialScore(score: number): void {
    const clean = Math.max(0, Math.floor(score));
    if (clean > this.data.trialBestScore) {
      this.data.trialBestScore = clean;
      this.save();
    }
  }

  setLastCampaign(id: string): void {
    this.data.lastCampaignId = id;
    this.save();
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

  updateAudio(partial: Partial<AudioSettings>): void {
    this.data.audio = { ...this.data.audio, ...partial };
    this.save();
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

    if (input.won && input.mode === 'development') {
      this.data.devWins += 1;
    }
    if (input.mode === 'trial') {
      const trialScore = kills * 25 + bossesKilled * 200 + reactions * 15 + (input.won ? 500 : 0);
      if (trialScore > this.data.trialBestScore) {
        this.data.trialBestScore = trialScore;
      }
    }

    this.save();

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
  }
}

export const saveStore = new SaveStore();
export { GEAR_DEFS };
