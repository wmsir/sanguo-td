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

export interface SaveData {
  version: 1;
  tutorialDone: boolean;
  lastCampaignId: string;
  bestEndlessWave: number;
  records: Record<string, CampaignRecord>;
  totals: {
    wins: number;
    kills: number;
    reactions: number;
    combos: number;
  };
  audio: AudioSettings;
}

const STORAGE_KEY = 'sanguo_frontline_td_save_v1';

function createDefaultSave(): SaveData {
  return {
    version: 1,
    tutorialDone: false,
    lastCampaignId: 'hulao',
    bestEndlessWave: 0,
    records: {},
    totals: { wins: 0, kills: 0, reactions: 0, combos: 0 },
    audio: { sfxMuted: false, bgmMuted: false, volume: 0.75 }
  };
}

class SaveStore {
  data: SaveData;

  constructor() {
    this.data = this.load();
  }

  private load(): SaveData {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultSave();
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      if (!parsed || parsed.version !== 1) return createDefaultSave();
      const base = createDefaultSave();
      return {
        version: 1,
        tutorialDone: Boolean(parsed.tutorialDone),
        lastCampaignId: typeof parsed.lastCampaignId === 'string' ? parsed.lastCampaignId : base.lastCampaignId,
        bestEndlessWave: Math.max(0, Math.floor(Number(parsed.bestEndlessWave) || 0)),
        records: parsed.records && typeof parsed.records === 'object' ? parsed.records : {},
        totals: {
          wins: Number(parsed.totals?.wins) || 0,
          kills: Number(parsed.totals?.kills) || 0,
          reactions: Number(parsed.totals?.reactions) || 0,
          combos: Number(parsed.totals?.combos) || 0
        },
        audio: {
          sfxMuted: Boolean(parsed.audio?.sfxMuted),
          bgmMuted: Boolean(parsed.audio?.bgmMuted),
          volume: typeof parsed.audio?.volume === 'number' ? Math.max(0, Math.min(1, parsed.audio.volume)) : 0.75
        }
      };
    } catch {
      return createDefaultSave();
    }
  }

  save(): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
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
      bestTimeSec: prev.bestTimeSec === null ? Math.round(clearTimeSec) : Math.min(prev.bestTimeSec, Math.round(clearTimeSec)),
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

  recordEndlessWave(wave: number): void {
    const clean = Math.max(0, Math.floor(wave));
    if (clean > this.data.bestEndlessWave) {
      this.data.bestEndlessWave = clean;
      this.save();
    }
  }

  setLastCampaign(id: string): void {
    this.data.lastCampaignId = id;
    this.save();
  }

  markTutorialDone(): void {
    if (!this.data.tutorialDone) {
      this.data.tutorialDone = true;
      this.save();
    }
  }

  updateAudio(partial: Partial<AudioSettings>): void {
    this.data.audio = { ...this.data.audio, ...partial };
    this.save();
  }

  resetAll(): void {
    this.data = createDefaultSave();
    this.save();
  }
}

export const saveStore = new SaveStore();
