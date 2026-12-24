import { HERO_VOICES, HeroVoiceDef } from '../data/heroVoices';
import { InnerAudioHandle, platformEnv } from '../platform/env';
import type { HeroId } from '../types';
import { AudioSettings, saveStore } from './storage';

export type BgmTheme =
  // Legacy & global themes (backward compatible)
  | 'title'
  | 'loess_pass'
  | 'mountain_valley'
  | 'yangtze_river'
  | 'frontier_bastion'
  | 'boss_trial'
  // Per-campaign dedicated themes
  | 'stage_hulao'
  | 'stage_bowang'
  | 'stage_changban'
  | 'stage_chibi'
  | 'stage_sandbox'
  | 'stage_endless'
  // Per-historical-siege dedicated themes
  | 'siege_hefei'
  | 'siege_chencang'
  | 'siege_fancheng'
  | 'siege_xicheng'
  | 'siege_assault'
  // Per-2D-development-map dedicated themes
  | 'dev_jiange'
  | 'dev_guandu'
  | 'dev_qishan'
  | 'dev_hanzhong'
  | 'dev_chibi'
  | 'dev_yiling'
  // Competitive PvP showdown
  | 'pvp_duel';

export interface StageBgmResolveOptions {
  mode?: string;
  campaignId?: string;
  mapTheme?: string;
  devArchetype?: string;
  siegeId?: string;
  siegeRole?: string;
}

export type StageAmbientKind =
  | 'lobby_horn'
  | 'cavalry_horn'
  | 'brushfire_wind'
  | 'thunder_rain'
  | 'yangtze_gong'
  | 'training_clack'
  | 'beacon_inferno'
  | 'boss_storm'
  | 'dawn_raid'
  | 'fortress_forge'
  | 'flood_storm'
  | 'guqin_night'
  | 'battering_assault'
  | 'gorge_pipa'
  | 'yellow_river_drums'
  | 'alpine_thunder'
  | 'hanzhong_anvil'
  | 'coastal_surf'
  | 'pine_fire'
  | 'duel_sparks';

type ArpStyle = 'up' | 'updown' | 'gallop' | 'stab' | 'tremolo';
type BassGroove = 'octave_gallop' | 'driving_8th' | 'syncopated_march' | 'shred_16th';
type DrumKitStyle = 'contra_rock' | 'cavalry_rush' | 'war_march' | 'double_time' | 'stealth_pulse';

export const BGM_THEME_LABELS: Record<BgmTheme, string> = {
  title: '《风云大厅·出征战歌》',
  loess_pass: '《中原关隘·铁骑奔雷》',
  mountain_valley: '《险谷奇谋·疾风烈火》',
  yangtze_river: '《大江激涛·水师破浪》',
  frontier_bastion: '《河山拓荒·烽火雄城》',
  boss_trial: '《无双试炼·雷鼓狂澜》',
  stage_hulao: '《虎牢雄关·铁骑疾风》',
  stage_bowang: '《博望火攻·烈焰奇袭》',
  stage_changban: '《长坂突围·龙胆破阵》',
  stage_chibi: '《赤壁决战·连舟焚天》',
  stage_sandbox: '《群雄演武·百战练兵》',
  stage_endless: '《无尽烽火·修罗血战》',
  siege_hefei: '《逍遥津·八百破十万》',
  siege_chencang: '《陈仓铁壁·百战守城》',
  siege_fancheng: '《樊城水淹·孤城誓守》',
  siege_xicheng: '《西城空城·急弦退敌》',
  siege_assault: '《攻城拔寨·雷霆突击》',
  dev_jiange: '《剑阁天险·疾风剑鸣》',
  dev_guandu: '《官渡决雄·战鼓渡河》',
  dev_qishan: '《祁山北伐·云巅雷动》',
  dev_hanzhong: '《汉中斜谷·铁血铸军》',
  dev_chibi: '《赤壁江洲·火船踏浪》',
  dev_yiling: '《夷陵连营·焚林疾奔》',
  pvp_duel: '《双雄争霸·电光决胜》'
};

export const BGM_THEME_LIST: readonly BgmTheme[] = Object.keys(BGM_THEME_LABELS) as BgmTheme[];

interface RawTrackSpec {
  bpm: number;
  /** 4 bars x 16 sixteenth-note tokens: note ('E5'), tie ('~'), or rest ('-') */
  bars: [string, string, string, string];
  /** 8 half-bar chord symbols covering all 64 steps (8 steps per chord) */
  chords: [string, string, string, string, string, string, string, string];
  leadWave: 'square' | 'sawtooth';
  leadCutoff: number;
  arpStyle: ArpStyle;
  bassGroove: BassGroove;
  drumKit: DrumKitStyle;
  taikoFreq: number;
  ambient: StageAmbientKind;
}

interface ParsedNoteEvent {
  freq: number;
  durSteps: number;
}

interface ParsedChord {
  bassHz: number;
  arpHz: [number, number, number, number];
}

interface CompiledTrack {
  bpm: number;
  stepSec: number;
  notes: Array<ParsedNoteEvent | null>;
  chords: ParsedChord[];
  leadWave: 'square' | 'sawtooth';
  leadCutoff: number;
  arpStyle: ArpStyle;
  bassGroove: BassGroove;
  drumKit: DrumKitStyle;
  taikoFreq: number;
  ambient: StageAmbientKind;
}

const NOTE_SEMITONES: Record<string, number> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11
};

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function parseNoteToHz(token: string): number {
  const m = /^([A-G](?:#|b)?)(-?\d)$/.exec(token.trim());
  if (!m) return 0;
  const semi = NOTE_SEMITONES[m[1]];
  if (semi === undefined) return 0;
  const oct = Number(m[2]);
  return midiToHz((oct + 1) * 12 + semi);
}

function parseChord(symbol: string): ParsedChord {
  const m = /^([A-G](?:#|b)?)(m|7|5|sus4|dim)?$/.exec(symbol.trim());
  if (!m) {
    return {
      bassHz: midiToHz(40),
      arpHz: [midiToHz(52), midiToHz(55), midiToHz(59), midiToHz(64)]
    };
  }
  const semi = NOTE_SEMITONES[m[1]] ?? 0;
  const qual = m[2] ?? '';

  // Keep bass fundamentals in the punchy D2..C#3 (73..139 Hz) arcade sweet spot
  const bassMidi = semi >= 2 ? 36 + semi : 48 + semi;
  // Keep arpeggio voicings bright and clear around C4..B4
  const arpRootMidi = 60 + (semi > 7 ? semi - 12 : semi);

  let intervals: [number, number, number, number];
  if (qual === 'm') {
    intervals = [0, 3, 7, 12];
  } else if (qual === '7') {
    intervals = [0, 4, 7, 10];
  } else if (qual === '5') {
    intervals = [0, 7, 12, 19];
  } else if (qual === 'sus4') {
    intervals = [0, 5, 7, 12];
  } else if (qual === 'dim') {
    intervals = [0, 3, 6, 12];
  } else {
    intervals = [0, 4, 7, 12];
  }

  return {
    bassHz: midiToHz(bassMidi),
    arpHz: [
      midiToHz(arpRootMidi + intervals[0]),
      midiToHz(arpRootMidi + intervals[1]),
      midiToHz(arpRootMidi + intervals[2]),
      midiToHz(arpRootMidi + intervals[3])
    ]
  };
}

function compileTrack(spec: RawTrackSpec): CompiledTrack {
  const tokens: string[] = [];
  for (const bar of spec.bars) {
    const parts = bar.trim().split(/\s+/);
    for (let i = 0; i < 16; i++) {
      tokens.push(parts[i] ?? '-');
    }
  }

  const notes: Array<ParsedNoteEvent | null> = new Array(64).fill(null);
  for (let i = 0; i < 64; i++) {
    const tok = tokens[i];
    if (!tok || tok === '-' || tok === '~') continue;
    const freq = parseNoteToHz(tok);
    if (freq <= 0) continue;
    let durSteps = 1;
    while (i + durSteps < 64 && tokens[i + durSteps] === '~') {
      durSteps++;
    }
    notes[i] = { freq, durSteps };
  }

  return {
    bpm: spec.bpm,
    stepSec: 60 / spec.bpm / 4,
    notes,
    chords: spec.chords.map(parseChord),
    leadWave: spec.leadWave,
    leadCutoff: spec.leadCutoff,
    arpStyle: spec.arpStyle,
    bassGroove: spec.bassGroove,
    drumKit: spec.drumKit,
    taikoFreq: spec.taikoFreq,
    ambient: spec.ambient
  };
}

/**
 * 24 Handcrafted Contra-Style Arcade Action x Three Kingdoms Scores:
 * Each track has a unique key, tempo (126-164 BPM), 64-step (4-bar A+B) heroic riff,
 * 8-chord 16th-note arpeggiator progression, driving octave synth-bass, punchy rock+taiko kit,
 * and stage-specific battlefield ambient soundscape.
 */
const RAW_BGM_SPECS: Record<BgmTheme, RawTrackSpec> = {
  // 1. Title Lobby — Heroic Marching Anticipation (D Major, 126 BPM)
  title: {
    bpm: 126,
    bars: [
      'D5 ~ ~ F#5 A5 ~ F#5 D5 E5 ~ ~ ~ A4 ~ B4 C#5',
      'D5 ~ F#5 ~ B5 ~ A5 F#5 A5 ~ ~ ~ - ~ F#5 E5',
      'G5 ~ ~ B5 D6 ~ B5 G5 F#5 ~ ~ A5 D5 ~ E5 F#5',
      'E5 ~ G5 ~ B5 ~ A5 G5 A5 ~ ~ ~ - ~ C#5 A4'
    ],
    chords: ['D', 'A', 'Bm', 'F#m', 'G', 'D', 'Em', 'A7'],
    leadWave: 'square',
    leadCutoff: 3400,
    arpStyle: 'stab',
    bassGroove: 'syncopated_march',
    drumKit: 'war_march',
    taikoFreq: 98,
    ambient: 'lobby_horn'
  },

  // 2. Stage 1: Hulao Pass — Classic Contra Jungle-Style Opening Charge (E Minor, 152 BPM)
  stage_hulao: {
    bpm: 152,
    bars: [
      'E5 ~ ~ G5 B5 ~ A5 G5 E5 ~ D5 E5 G5 ~ A5 B5',
      'C6 ~ ~ B5 A5 ~ G5 E5 D5 ~ ~ F#5 A5 ~ G5 F#5',
      'E5 ~ G5 B5 E6 ~ D6 B5 G5 ~ B5 D6 B5 ~ A5 G5',
      'C6 ~ B5 A5 G5 ~ F#5 E5 B5 ~ ~ ~ - ~ F#5 G5'
    ],
    chords: ['Em', 'Em', 'C', 'D', 'Em', 'G', 'C', 'B7'],
    leadWave: 'square',
    leadCutoff: 4100,
    arpStyle: 'up',
    bassGroove: 'octave_gallop',
    drumKit: 'contra_rock',
    taikoFreq: 108,
    ambient: 'cavalry_horn'
  },

  // 3. Stage 2: Bowang Slope — Fiery Ambush Synth Shred (D Minor, 146 BPM)
  stage_bowang: {
    bpm: 146,
    bars: [
      'D5 ~ F5 A5 D6 ~ C6 A5 C6 ~ ~ G5 E5 ~ G5 C6',
      'Bb5 ~ ~ A5 G5 ~ F5 D5 A5 ~ ~ ~ - ~ E5 G5',
      'D5 ~ A5 F5 D6 ~ E6 F6 C6 ~ A5 F5 A5 ~ C6 A5',
      'G5 ~ Bb5 D6 C6 ~ Bb5 G5 A5 ~ ~ ~ - ~ G5 E5'
    ],
    chords: ['Dm', 'C', 'Bb', 'A7', 'Dm', 'F', 'Gm', 'A7'],
    leadWave: 'sawtooth',
    leadCutoff: 3800,
    arpStyle: 'updown',
    bassGroove: 'driving_8th',
    drumKit: 'contra_rock',
    taikoFreq: 114,
    ambient: 'brushfire_wind'
  },

  // 4. Stage 3: Changban Breakthrough — High-Voltage Rescue Sprint (C Minor, 156 BPM)
  stage_changban: {
    bpm: 156,
    bars: [
      'C5 ~ Eb5 G5 C6 ~ Bb5 G5 Bb5 ~ ~ F5 D5 ~ F5 Bb5',
      'Ab5 ~ G5 F5 Eb5 ~ F5 Ab5 G5 ~ ~ ~ - ~ D5 F5',
      'C6 ~ ~ Bb5 C6 ~ D6 Eb6 Eb6 ~ ~ D6 C6 ~ Bb5 G5',
      'F5 ~ Ab5 C6 Bb5 ~ Ab5 F5 G5 ~ ~ ~ - ~ B5 G5'
    ],
    chords: ['Cm', 'Bb', 'Ab', 'G7', 'Cm', 'Eb', 'Fm', 'G7'],
    leadWave: 'square',
    leadCutoff: 4300,
    arpStyle: 'gallop',
    bassGroove: 'octave_gallop',
    drumKit: 'cavalry_rush',
    taikoFreq: 104,
    ambient: 'thunder_rain'
  },

  // 5. Stage 4: Chibi Grand Inferno — Climax Epic Naval Anthem (A Minor, 158 BPM)
  stage_chibi: {
    bpm: 158,
    bars: [
      'A5 ~ ~ C6 E6 ~ D6 C6 F5 ~ A5 C6 F6 ~ E6 C6',
      'G5 ~ B5 D6 G6 ~ F6 D6 E6 ~ ~ ~ - ~ B5 D6',
      'A5 ~ C6 E6 A6 ~ G6 E6 C6 ~ E6 G6 E6 ~ D6 C6',
      'D6 ~ ~ C6 B5 ~ A5 F5 E6 ~ ~ ~ - ~ G#5 B5'
    ],
    chords: ['Am', 'F', 'G', 'Em', 'Am', 'C', 'Dm', 'E7'],
    leadWave: 'sawtooth',
    leadCutoff: 4400,
    arpStyle: 'updown',
    bassGroove: 'octave_gallop',
    drumKit: 'contra_rock',
    taikoFreq: 96,
    ambient: 'yangtze_gong'
  },

  // 6. Stage 5: Sandbox Proving Ground — Bright Arcade Martial Drill (G Major, 140 BPM)
  stage_sandbox: {
    bpm: 140,
    bars: [
      'G5 ~ B5 D6 G6 ~ D6 B5 F#5 ~ A5 D6 F#6 ~ D6 A5',
      'E5 ~ G5 B5 E6 ~ D6 B5 D5 ~ F#5 B5 D6 ~ B5 F#5',
      'C6 ~ ~ B5 A5 ~ G5 E5 B5 ~ ~ A5 G5 ~ B5 D6',
      'A5 ~ C6 E6 D6 ~ C6 A5 D6 ~ ~ ~ - ~ A5 F#5'
    ],
    chords: ['G', 'D', 'Em', 'Bm', 'C', 'G', 'Am', 'D7'],
    leadWave: 'square',
    leadCutoff: 3700,
    arpStyle: 'stab',
    bassGroove: 'driving_8th',
    drumKit: 'war_march',
    taikoFreq: 118,
    ambient: 'training_clack'
  },

  // 7. Stage 6: Endless Beacon — Unrelenting Survival Overdrive (B Minor, 160 BPM)
  stage_endless: {
    bpm: 160,
    bars: [
      'B5 ~ D6 F#6 B6 ~ A6 F#6 A5 ~ C#6 E6 A6 ~ G6 E6',
      'G5 ~ B5 D6 F#6 ~ E6 D6 F#5 ~ A#5 C#6 F#6 ~ E6 C#6',
      'B5 ~ F#5 B5 D6 ~ E6 F#6 D6 ~ A5 D6 F#6 ~ E6 D6',
      'E6 ~ G6 B6 A6 ~ G6 E6 F#6 ~ ~ ~ - ~ C#6 A#5'
    ],
    chords: ['Bm', 'A', 'G', 'F#7', 'Bm', 'D', 'Em', 'F#7'],
    leadWave: 'sawtooth',
    leadCutoff: 4600,
    arpStyle: 'tremolo',
    bassGroove: 'shred_16th',
    drumKit: 'double_time',
    taikoFreq: 112,
    ambient: 'beacon_inferno'
  },

  // 8. Boss Trial — Hyper-Speed Contra Boss Rush Shred (F# Minor, 164 BPM)
  boss_trial: {
    bpm: 164,
    bars: [
      'F#5 A5 C#6 F#6 ~ E6 C#6 A5 E5 G#5 B5 E6 ~ D6 B5 G#5',
      'D5 F#5 A5 D6 ~ C#6 A5 F#5 C#6 ~ ~ B5 A5 G#5 F5 C#5',
      'F#5 ~ C#6 F#6 A6 ~ G#6 F#6 A5 ~ E6 A6 G#6 ~ F#6 E6',
      'B5 ~ D6 F#6 E6 D6 C#6 B5 C#6 ~ ~ ~ - ~ G#5 F5'
    ],
    chords: ['F#m', 'E', 'D', 'C#7', 'F#m', 'A', 'Bm', 'C#7'],
    leadWave: 'sawtooth',
    leadCutoff: 4900,
    arpStyle: 'tremolo',
    bassGroove: 'shred_16th',
    drumKit: 'double_time',
    taikoFreq: 122,
    ambient: 'boss_storm'
  },

  // 9. Siege 1: Hefei Xiaoyao Jin — Explosive Dawn Cavalry Raid (G Minor, 158 BPM)
  siege_hefei: {
    bpm: 158,
    bars: [
      'G5 ~ ~ Bb5 D6 ~ C6 Bb5 F5 ~ ~ A5 C6 ~ Bb5 A5',
      'Eb5 ~ G5 Bb5 Eb6 ~ D6 Bb5 D6 ~ ~ ~ - ~ A5 C6',
      'G5 ~ Bb5 D6 G6 ~ F6 D6 Bb5 ~ D6 F6 D6 ~ C6 Bb5',
      'C6 ~ Eb6 G6 F6 ~ Eb6 C6 D6 ~ ~ ~ - ~ F#5 A5'
    ],
    chords: ['Gm', 'F', 'Eb', 'D7', 'Gm', 'Bb', 'Cm', 'D7'],
    leadWave: 'square',
    leadCutoff: 4300,
    arpStyle: 'gallop',
    bassGroove: 'octave_gallop',
    drumKit: 'cavalry_rush',
    taikoFreq: 106,
    ambient: 'dawn_raid'
  },

  // 10. Siege 2: Chencang Iron Wall — Heavy Armored Fortress Groove (F Minor, 138 BPM)
  siege_chencang: {
    bpm: 138,
    bars: [
      'F5 ~ ~ Ab5 C6 ~ ~ Ab5 Eb5 ~ ~ G5 Bb5 ~ G5 Eb5',
      'Db5 ~ F5 Ab5 Db6 ~ C6 Ab5 C6 ~ ~ ~ - ~ G5 Bb5',
      'F5 ~ C6 ~ F6 ~ Eb6 C6 Ab5 ~ Eb6 ~ Ab6 ~ G6 Eb6',
      'Bb5 ~ Db6 F6 Eb6 ~ Db6 Bb5 C6 ~ ~ ~ - ~ E5 G5'
    ],
    chords: ['Fm', 'Eb', 'Db', 'C7', 'Fm', 'Ab', 'Bbm', 'C7'],
    leadWave: 'sawtooth',
    leadCutoff: 3600,
    arpStyle: 'stab',
    bassGroove: 'syncopated_march',
    drumKit: 'war_march',
    taikoFreq: 92,
    ambient: 'fortress_forge'
  },

  // 11. Siege 3: Fancheng Flood Siege — Dramatic Storm-Tide Anthem (C# Minor, 148 BPM)
  siege_fancheng: {
    bpm: 148,
    bars: [
      'C#5 ~ E5 G#5 C#6 ~ B5 G#5 B5 ~ ~ F#5 D#5 ~ F#5 B5',
      'A5 ~ G#5 F#5 E5 ~ F#5 A5 G#5 ~ ~ ~ - ~ D#5 F#5',
      'C#6 ~ ~ B5 C#6 ~ D#6 E6 E6 ~ ~ D#6 C#6 ~ B5 G#5',
      'F#5 ~ A5 C#6 B5 ~ A5 F#5 G#5 ~ ~ ~ - ~ C6 G#5'
    ],
    chords: ['C#m', 'B', 'A', 'G#7', 'C#m', 'E', 'F#m', 'G#7'],
    leadWave: 'square',
    leadCutoff: 4000,
    arpStyle: 'updown',
    bassGroove: 'driving_8th',
    drumKit: 'contra_rock',
    taikoFreq: 100,
    ambient: 'flood_storm'
  },

  // 12. Siege 4: Xicheng Empty Fort — High-Tension Virtuoso Stealth Pulse (D Dorian, 136 BPM)
  siege_xicheng: {
    bpm: 136,
    bars: [
      'D5 ~ A5 F5 E5 ~ D5 ~ G5 ~ B5 D6 B5 ~ G5 ~',
      'D5 ~ F5 A5 D6 ~ C6 A5 C6 ~ G5 E5 G5 ~ C6 ~',
      'Bb5 ~ F5 D5 F5 ~ Bb5 D6 C6 ~ G5 E5 G5 ~ C6 E6',
      'D6 ~ A5 F5 D5 ~ F5 A5 A5 ~ E5 C#5 E5 ~ A5 ~'
    ],
    chords: ['Dm', 'G', 'Dm', 'C', 'Bb', 'C', 'Dm', 'A7'],
    leadWave: 'square',
    leadCutoff: 3500,
    arpStyle: 'tremolo',
    bassGroove: 'syncopated_march',
    drumKit: 'stealth_pulse',
    taikoFreq: 120,
    ambient: 'guqin_night'
  },

  // 13. Siege Assault — All-Out Storming Blitz (E Phrygian Dominant, 162 BPM)
  siege_assault: {
    bpm: 162,
    bars: [
      'E5 ~ F5 G#5 B5 ~ A5 G#5 F5 ~ A5 C6 F6 ~ E6 C6',
      'G5 ~ B5 D6 F6 ~ E6 D6 F5 ~ E5 D5 C5 B4 C5 D5',
      'E5 ~ B5 E6 G#6 ~ F6 E6 D6 ~ A5 F5 D5 ~ F5 A5',
      'F5 ~ C6 F6 E6 ~ D6 C6 E6 ~ ~ ~ - ~ B5 G#5'
    ],
    chords: ['E5', 'F', 'G', 'F', 'E5', 'Dm', 'F', 'E5'],
    leadWave: 'sawtooth',
    leadCutoff: 4800,
    arpStyle: 'gallop',
    bassGroove: 'shred_16th',
    drumKit: 'double_time',
    taikoFreq: 116,
    ambient: 'battering_assault'
  },

  // 14. Dev Map 1: Jiange Hourglass Gorge — Cliffside Blade & Pipa Action (A Dorian, 150 BPM)
  dev_jiange: {
    bpm: 150,
    bars: [
      'A5 ~ E5 A5 C6 ~ B5 A5 D6 ~ A5 F#5 D5 ~ F#5 A5',
      'G5 ~ B5 D6 G6 ~ F#6 D6 E6 ~ B5 G5 E5 ~ G5 B5',
      'A5 ~ C6 E6 A6 ~ G6 E6 F5 ~ A5 C6 F6 ~ E6 C6',
      'G5 ~ D6 G6 F6 ~ E6 D6 E6 ~ ~ ~ - ~ B5 G#5'
    ],
    chords: ['Am', 'D', 'G', 'Em', 'Am', 'F', 'G', 'E7'],
    leadWave: 'square',
    leadCutoff: 4200,
    arpStyle: 'tremolo',
    bassGroove: 'octave_gallop',
    drumKit: 'cavalry_rush',
    taikoFreq: 110,
    ambient: 'gorge_pipa'
  },

  // 15. Dev Map 2: Guandu River Bend — Heavy War-Drum Crossing March (C Minor, 144 BPM)
  dev_guandu: {
    bpm: 144,
    bars: [
      'C5 ~ ~ G5 C6 ~ Bb5 G5 Ab5 ~ ~ Eb5 Ab5 ~ Bb5 C6',
      'Bb5 ~ ~ F5 Bb5 ~ C6 D6 C6 ~ ~ ~ - ~ G5 Eb5',
      'F5 ~ Ab5 C6 F6 ~ Eb6 C6 Eb5 ~ G5 Bb5 Eb6 ~ D6 Bb5',
      'Ab5 ~ C6 Eb6 D6 ~ C6 Ab5 G5 ~ ~ ~ - ~ B5 D6'
    ],
    chords: ['Cm', 'Ab', 'Bb', 'Cm', 'Fm', 'Eb', 'Ab', 'G7'],
    leadWave: 'sawtooth',
    leadCutoff: 3750,
    arpStyle: 'stab',
    bassGroove: 'syncopated_march',
    drumKit: 'war_march',
    taikoFreq: 94,
    ambient: 'yellow_river_drums'
  },

  // 16. Dev Map 3: Qishan Twin Passes — High-Altitude Alpine Thunder Charge (F# Minor, 154 BPM)
  dev_qishan: {
    bpm: 154,
    bars: [
      'F#5 ~ ~ A5 C#6 ~ B5 A5 D5 ~ F#5 A5 D6 ~ C#6 A5',
      'E5 ~ G#5 B5 E6 ~ D6 B5 F#6 ~ ~ ~ - ~ C#6 A5',
      'B5 ~ D6 F#6 B6 ~ A6 F#6 A5 ~ C#6 E6 A6 ~ G#6 E6',
      'D6 ~ ~ C#6 B5 ~ A5 F#5 C#6 ~ ~ ~ - ~ G#5 F5'
    ],
    chords: ['F#m', 'D', 'E', 'F#m', 'Bm', 'A', 'D', 'C#7'],
    leadWave: 'square',
    leadCutoff: 4300,
    arpStyle: 'up',
    bassGroove: 'octave_gallop',
    drumKit: 'contra_rock',
    taikoFreq: 108,
    ambient: 'alpine_thunder'
  },

  // 17. Dev Map 4: Hanzhong Slanted Valley — Forged-Steel Campaign March (B Minor, 146 BPM)
  dev_hanzhong: {
    bpm: 146,
    bars: [
      'B5 ~ ~ F#5 B5 ~ C#6 D6 G5 ~ B5 D6 G6 ~ F#6 D6',
      'A5 ~ C#6 E6 A6 ~ G6 E6 D6 ~ ~ ~ - ~ A5 F#5',
      'E5 ~ G5 B5 E6 ~ D6 B5 B5 ~ D6 F#6 B6 ~ A6 F#6',
      'G6 ~ ~ F#6 E6 ~ D6 B5 F#6 ~ ~ ~ - ~ C#6 A#5'
    ],
    chords: ['Bm', 'G', 'A', 'D', 'Em', 'Bm', 'G', 'F#7'],
    leadWave: 'sawtooth',
    leadCutoff: 3900,
    arpStyle: 'gallop',
    bassGroove: 'driving_8th',
    drumKit: 'war_march',
    taikoFreq: 102,
    ambient: 'hanzhong_anvil'
  },

  // 18. Dev Map 5: Chibi River Archipelago — Fast Coastal Fire-Boat Raid (G Minor, 156 BPM)
  dev_chibi: {
    bpm: 156,
    bars: [
      'G5 ~ D6 Bb5 G5 ~ Bb5 D6 Eb5 ~ G5 Bb5 Eb6 ~ D6 Bb5',
      'F5 ~ A5 C6 F6 ~ Eb6 C6 G6 ~ ~ ~ - ~ D6 Bb5',
      'C6 ~ Eb6 G6 C6 ~ Bb5 G5 Bb5 ~ D6 F6 Bb5 ~ A5 G5',
      'Eb6 ~ ~ D6 C6 ~ Bb5 G5 D6 ~ ~ ~ - ~ F#5 A5'
    ],
    chords: ['Gm', 'Eb', 'F', 'Gm', 'Cm', 'Bb', 'Eb', 'D7'],
    leadWave: 'square',
    leadCutoff: 4350,
    arpStyle: 'updown',
    bassGroove: 'octave_gallop',
    drumKit: 'cavalry_rush',
    taikoFreq: 100,
    ambient: 'coastal_surf'
  },

  // 19. Dev Map 6: Yiling Serpentine Ravines — Burning Pine-Forest Sprint (D Minor, 152 BPM)
  dev_yiling: {
    bpm: 152,
    bars: [
      'D5 ~ A5 F5 D6 ~ C6 A5 Bb5 ~ F5 D5 Bb5 ~ C6 D6',
      'C6 ~ G5 E5 C6 ~ D6 E6 D6 ~ ~ ~ - ~ A5 F5',
      'G5 ~ Bb5 D6 G6 ~ F6 D6 F5 ~ A5 C6 F6 ~ E6 C6',
      'Bb5 ~ D6 F6 E6 ~ D6 Bb5 A5 ~ ~ ~ - ~ C#6 E6'
    ],
    chords: ['Dm', 'Bb', 'C', 'Dm', 'Gm', 'F', 'Bb', 'A7'],
    leadWave: 'sawtooth',
    leadCutoff: 4150,
    arpStyle: 'up',
    bassGroove: 'driving_8th',
    drumKit: 'contra_rock',
    taikoFreq: 112,
    ambient: 'pine_fire'
  },

  // 20. Competitive PvP Showdown — Electrifying Head-to-Head Duel (Bb Minor, 160 BPM)
  pvp_duel: {
    bpm: 160,
    bars: [
      'Bb5 ~ Db6 F6 Bb6 ~ Ab6 F6 Ab5 ~ C6 Eb6 Ab6 ~ Gb6 Eb6',
      'Gb5 ~ Bb5 Db6 F6 ~ Eb6 Db6 F5 ~ A5 C6 F6 ~ Eb6 C6',
      'Bb5 ~ F5 Bb5 Db6 ~ Eb6 F6 Db6 ~ Ab5 Db6 F6 ~ Eb6 Db6',
      'Eb6 ~ Gb6 Bb6 Ab6 ~ Gb6 Eb6 F6 ~ ~ ~ - ~ C6 A5'
    ],
    chords: ['Bbm', 'Ab', 'Gb', 'F7', 'Bbm', 'Db', 'Ebm', 'F7'],
    leadWave: 'square',
    leadCutoff: 4650,
    arpStyle: 'gallop',
    bassGroove: 'shred_16th',
    drumKit: 'double_time',
    taikoFreq: 116,
    ambient: 'duel_sparks'
  },

  // 21. Legacy MapTheme: Loess Pass — Thundering Plains Cavalry (E Minor, 148 BPM)
  loess_pass: {
    bpm: 148,
    bars: [
      'E5 ~ B5 G5 E6 ~ D6 B5 D5 ~ A5 F#5 D6 ~ B5 A5',
      'C5 ~ G5 E5 C6 ~ B5 G5 B5 ~ ~ ~ - ~ F#5 A5',
      'A5 ~ C6 E6 A6 ~ G6 E6 E5 ~ G5 B5 E6 ~ D6 B5',
      'C6 ~ E6 G6 F#6 ~ E6 C6 B5 ~ ~ ~ - ~ D#5 F#5'
    ],
    chords: ['Em', 'D', 'C', 'B7', 'Am', 'Em', 'C', 'B7'],
    leadWave: 'square',
    leadCutoff: 4000,
    arpStyle: 'gallop',
    bassGroove: 'octave_gallop',
    drumKit: 'cavalry_rush',
    taikoFreq: 106,
    ambient: 'cavalry_horn'
  },

  // 22. Legacy MapTheme: Mountain Valley — Wind & Fire Canyon Ambush (A Minor, 142 BPM)
  mountain_valley: {
    bpm: 142,
    bars: [
      'A5 ~ E5 C5 A5 ~ B5 C6 G5 ~ D5 B4 G5 ~ A5 B5',
      'F5 ~ C5 A4 F5 ~ G5 A5 E5 ~ ~ ~ - ~ G#5 B5',
      'D6 ~ A5 F5 D6 ~ E6 F6 C6 ~ A5 E5 A5 ~ C6 E6',
      'F6 ~ ~ E6 D6 ~ C6 A5 E6 ~ ~ ~ - ~ B5 G#5'
    ],
    chords: ['Am', 'G', 'F', 'E7', 'Dm', 'Am', 'F', 'E7'],
    leadWave: 'sawtooth',
    leadCutoff: 3700,
    arpStyle: 'updown',
    bassGroove: 'driving_8th',
    drumKit: 'contra_rock',
    taikoFreq: 115,
    ambient: 'brushfire_wind'
  },

  // 23. Legacy MapTheme: Yangtze River — Sweeping Naval Wave Breaker (G Mixolydian, 150 BPM)
  yangtze_river: {
    bpm: 150,
    bars: [
      'G5 ~ B5 D6 G6 ~ F6 D6 F5 ~ A5 C6 F6 ~ E6 C6',
      'C5 ~ E5 G5 C6 ~ B5 G5 G5 ~ B5 D6 G6 ~ D6 B5',
      'E5 ~ G5 B5 E6 ~ D6 B5 D5 ~ F#5 A5 D6 ~ C6 A5',
      'F5 ~ A5 C6 D6 ~ C6 A5 D6 ~ ~ ~ - ~ A5 F#5'
    ],
    chords: ['G', 'F', 'C', 'G', 'Em', 'D', 'F', 'D7'],
    leadWave: 'square',
    leadCutoff: 4100,
    arpStyle: 'up',
    bassGroove: 'octave_gallop',
    drumKit: 'contra_rock',
    taikoFreq: 98,
    ambient: 'yangtze_gong'
  },

  // 24. Legacy MapTheme: Frontier Bastion — Upbeat Stronghold Battle Anthem (C Major, 144 BPM)
  frontier_bastion: {
    bpm: 144,
    bars: [
      'C5 ~ E5 G5 C6 ~ B5 G5 G5 ~ B5 D6 G6 ~ F6 D6',
      'A5 ~ C6 E6 A6 ~ G6 E6 E5 ~ G5 B5 E6 ~ D6 B5',
      'F5 ~ A5 C6 F6 ~ E6 C6 C6 ~ G5 E5 C6 ~ D6 E6',
      'D6 ~ F6 A6 G6 ~ F6 D6 G6 ~ ~ ~ - ~ D6 B5'
    ],
    chords: ['C', 'G', 'Am', 'Em', 'F', 'C', 'Dm', 'G7'],
    leadWave: 'square',
    leadCutoff: 3850,
    arpStyle: 'stab',
    bassGroove: 'driving_8th',
    drumKit: 'war_march',
    taikoFreq: 112,
    ambient: 'training_clack'
  }
};

const COMPILED_BGM_SPECS: Record<BgmTheme, CompiledTrack> = Object.fromEntries(
  (Object.keys(RAW_BGM_SPECS) as BgmTheme[]).map((k) => [k, compileTrack(RAW_BGM_SPECS[k])])
) as Record<BgmTheme, CompiledTrack>;

const CAMPAIGN_TO_BGM: Record<string, BgmTheme> = {
  hulao: 'stage_hulao',
  bowang: 'stage_bowang',
  changban: 'stage_changban',
  chibi: 'stage_chibi',
  guandu: 'dev_guandu',
  yiling: 'dev_yiling',
  sandbox: 'stage_sandbox',
  endless: 'stage_endless',
  trial: 'boss_trial'
};

const SIEGE_TO_BGM: Record<string, BgmTheme> = {
  hefei_215: 'siege_hefei',
  hefei: 'siege_hefei',
  chencang_228: 'siege_chencang',
  chencang: 'siege_chencang',
  fancheng_219: 'siege_fancheng',
  fancheng: 'siege_fancheng',
  xicheng_228: 'siege_xicheng',
  xicheng: 'siege_xicheng',
  assault: 'siege_assault',
  siege_assault: 'siege_assault'
};

const DEV_ARCHETYPE_TO_BGM: Record<string, BgmTheme> = {
  jiange_gorge: 'dev_jiange',
  jiange: 'dev_jiange',
  guandu_bend: 'dev_guandu',
  guandu: 'dev_guandu',
  qishan_ridge: 'dev_qishan',
  qishan: 'dev_qishan',
  hanzhong_basin: 'dev_hanzhong',
  hanzhong: 'dev_hanzhong',
  chibi_shoals: 'dev_chibi',
  chibi: 'dev_chibi',
  yiling_forests: 'dev_yiling',
  yiling: 'dev_yiling'
};

export function isBgmTheme(val: unknown): val is BgmTheme {
  return typeof val === 'string' && val in COMPILED_BGM_SPECS;
}

/**
 * Resolves the exact dedicated per-stage / per-map BgmTheme so every campaign level,
 * historical siege, 2D development archetype, trial, and PvP arena gets its own unique
 * Contra-style action score and battlefield ambient soundscape.
 */
export function resolveStageBgmTheme(opts?: StageBgmResolveOptions): BgmTheme {
  if (!opts) return 'title';

  const mode = opts.mode?.trim().toLowerCase();
  const campaignId = opts.campaignId?.trim().toLowerCase();
  const siegeId = opts.siegeId?.trim().toLowerCase();
  const siegeRole = opts.siegeRole?.trim().toLowerCase();
  const devArchetype = opts.devArchetype?.trim().toLowerCase();
  const mapTheme = opts.mapTheme?.trim().toLowerCase();

  if (mode === 'title' || mode === 'lobby') return 'title';
  if (mode === 'trial' || campaignId === 'trial') return 'boss_trial';

  if (siegeId) {
    if (siegeId in SIEGE_TO_BGM) return SIEGE_TO_BGM[siegeId];
    if (isBgmTheme(siegeId)) return siegeId;
  }
  if (mode === 'siege') {
    if (siegeRole === 'attacker') return 'siege_assault';
    if (mapTheme && isBgmTheme(mapTheme)) return mapTheme;
    return 'siege_hefei';
  }

  if (devArchetype && devArchetype !== 'random') {
    if (devArchetype in DEV_ARCHETYPE_TO_BGM) return DEV_ARCHETYPE_TO_BGM[devArchetype];
    if (isBgmTheme(devArchetype)) return devArchetype;
  }

  if (campaignId) {
    if (campaignId in CAMPAIGN_TO_BGM) return CAMPAIGN_TO_BGM[campaignId];
    if (isBgmTheme(campaignId)) return campaignId;
  }

  if (mode === 'pvp' || mode === 'pvp_ai' || mode === 'pvp_host' || mode === 'pvp_guest') {
    if (mapTheme && isBgmTheme(mapTheme)) return mapTheme;
    return 'pvp_duel';
  }

  if (mapTheme && isBgmTheme(mapTheme)) {
    return mapTheme;
  }

  if (mode === 'development') return 'frontier_bastion';
  return 'stage_hulao';
}

/**
 * Commercial-grade Procedural Web Audio Engine:
 * - 24 Distinct High-Adrenaline Contra-Style Arcade Action x Three Kingdoms Scores
 * - 5-Channel Lookahead Sequencer (Hero Lead, 16th Arp, Octave Synth-Bass, Rock+Taiko Kit, Stage Ambience)
 * - Soft-Limiting Compressor Bus (punchy, warm, zero clipping)
 * - Boss & Sovereign-Danger Overdrive (double-time snare rolls & heroic octave harmonies)
 * - Crisp Procedural SFX + Hero Voice Ducking + Headless/Node Safe
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterCompressor: DynamicsCompressorNode | null = null;
  private bgmBus: GainNode | null = null;
  private bgmWarmFilter: BiquadFilterNode | null = null;
  private bgmCompressor: DynamicsCompressorNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private whiteNoiseBuf: AudioBuffer | null = null;
  private pinkNoiseBuf: AudioBuffer | null = null;

  private sfxMuted = saveStore.data.audio.sfxMuted;
  private bgmMuted = saveStore.data.audio.bgmMuted;
  private voiceMuted = Boolean(saveStore.data.audio.voiceMuted);
  private volume = saveStore.data.audio.volume;
  private bgmVolume = saveStore.data.audio.bgmVolume ?? 0.72;
  private sfxVolume = saveStore.data.audio.sfxVolume ?? 0.85;
  private voiceVolume = saveStore.data.audio.voiceVolume ?? 0.95;

  private bgmTimer: ReturnType<typeof setInterval> | null = null;
  private nextStepTime = 0;
  private bgmStep = 0;
  private bgmPass = 0;
  private bgmTheme: BgmTheme = 'title';
  private bossMode = false;
  private dangerOverdrive = false;
  private activeBgm = false;
  private bgmDuckMult = 1;

  private voicePool = new Map<HeroId, InnerAudioHandle>();
  private activeVoiceAudio: InnerAudioHandle | null = null;
  private speakingHeroId: HeroId | null = null;
  private speakingTimer: ReturnType<typeof setTimeout> | null = null;
  private lastVoiceHeroId: HeroId | null = null;
  private lastVoiceAtMs = 0;
  private voiceLineCursor = new Map<HeroId, number>();
  private voiceAudioEnabled = !platformEnv.isWeChatMiniGame;
  private lifecycleBound = false;
  private hiddenByLifecycle = false;

  onHeroVoiceStart?: (voice: HeroVoiceDef) => void;

  /**
   * Enables or disables local MP3 voice playback (used by WeChat subpackage voice loader).
   */
  setVoiceAudioEnabled(enabled: boolean): void {
    this.voiceAudioEnabled = Boolean(enabled);
    if (!this.voiceAudioEnabled) {
      this.stopHeroVoice();
    }
  }

  private bindAppLifecycleOnce(): void {
    if (this.lifecycleBound) return;
    this.lifecycleBound = true;
    platformEnv.audio.onAppHide(() => {
      this.hiddenByLifecycle = true;
      this.stopBgmLoop();
      this.suspend();
      if (this.activeVoiceAudio) {
        try {
          this.activeVoiceAudio.pause();
        } catch {
          // Ignore pause race on backgrounding
        }
      }
    });
    platformEnv.audio.onAppShow(() => {
      if (!this.hiddenByLifecycle) return;
      this.hiddenByLifecycle = false;
      this.resumeIfUnlocked();
      if (this.activeBgm && !this.bgmMuted && this.ctx && this.bgmTimer === null) {
        this.startBgmLoop();
      }
    });
  }

  private acquireVoiceHandle(heroId: HeroId, src: string): InnerAudioHandle | null {
    const existing = this.voicePool.get(heroId);
    if (existing) {
      // Refresh LRU recency
      this.voicePool.delete(heroId);
      this.voicePool.set(heroId, existing);
      existing.src = src;
      return existing;
    }

    const maxPool = Math.max(1, platformEnv.audio.maxInnerAudioPool);
    while (this.voicePool.size >= maxPool) {
      const oldestKey = this.voicePool.keys().next().value as HeroId | undefined;
      if (!oldestKey) break;
      const oldest = this.voicePool.get(oldestKey);
      this.voicePool.delete(oldestKey);
      if (oldest && oldest !== this.activeVoiceAudio) {
        oldest.destroy();
      }
    }

    const created = platformEnv.audio.createInnerAudio(src);
    if (!created) return null;
    this.voicePool.set(heroId, created);
    return created;
  }

  /** Releases all pooled inner audio instances cleanly (useful when tearing down mini-game scenes). */
  disposeVoicePool(): void {
    this.stopHeroVoice();
    for (const handle of this.voicePool.values()) {
      handle.destroy();
    }
    this.voicePool.clear();
  }

  private initNoiseBuffers(ctx: AudioContext): void {
    try {
      const sr = ctx.sampleRate;
      const whiteLen = Math.max(1, Math.floor(sr * 1.5));
      const white = ctx.createBuffer(1, whiteLen, sr);
      const wd = white.getChannelData(0);
      for (let i = 0; i < whiteLen; i++) {
        wd[i] = Math.random() * 2 - 1;
      }
      this.whiteNoiseBuf = white;

      // Paul Kellet pink-noise approximation for warm wind, rain, fire & river waves
      const pinkLen = Math.max(1, Math.floor(sr * 2.5));
      const pink = ctx.createBuffer(1, pinkLen, sr);
      const pd = pink.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;
      for (let i = 0; i < pinkLen; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856;
        b4 = 0.55 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.016898;
        pd[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.14));
        b6 = w * 0.115926;
      }
      this.pinkNoiseBuf = pink;
    } catch {
      // Ignore noise buffer init failure
    }
  }

  unlock(): void {
    try {
      this.bindAppLifecycleOnce();
      if (!this.ctx) {
        const createdCtx = platformEnv.audio.createWebAudioContext();
        if (createdCtx) {
          this.ctx = createdCtx;
          this.masterGain = this.ctx.createGain();
          this.masterGain.gain.value = this.volume;

          // Master soft-limiting DynamicsCompressor between masterGain and destination so dense
          // multi-tower & combo volleys stay crisp and never clip or distort!
          if (typeof this.ctx.createDynamicsCompressor === 'function') {
            try {
              const comp = this.ctx.createDynamicsCompressor();
              comp.threshold.value = -10;
              comp.knee.value = 14;
              comp.ratio.value = 6;
              comp.attack.value = 0.003;
              comp.release.value = 0.12;
              this.masterGain.connect(comp);
              comp.connect(this.ctx.destination);
              this.masterCompressor = comp;
            } catch {
              this.masterCompressor = null;
              this.masterGain.connect(this.ctx.destination);
            }
          } else {
            this.masterCompressor = null;
            this.masterGain.connect(this.ctx.destination);
          }

          this.bgmGain = this.ctx.createGain();
          this.bgmGain.gain.value = this.bgmVolume * this.bgmDuckMult;
          this.bgmGain.connect(this.masterGain);

          // Warm polish lowpass + optional soft-limiting compressor (graceful fallback on mini-game runtimes without compressor)
          let bgmTarget: AudioNode = this.bgmGain;
          if (typeof this.ctx.createDynamicsCompressor === 'function') {
            try {
              this.bgmCompressor = this.ctx.createDynamicsCompressor();
              this.bgmCompressor.threshold.value = -14;
              this.bgmCompressor.knee.value = 12;
              this.bgmCompressor.ratio.value = 4.5;
              this.bgmCompressor.attack.value = 0.004;
              this.bgmCompressor.release.value = 0.14;
              this.bgmCompressor.connect(this.bgmGain);
              bgmTarget = this.bgmCompressor;
            } catch {
              this.bgmCompressor = null;
            }
          }

          if (typeof this.ctx.createBiquadFilter === 'function') {
            try {
              this.bgmWarmFilter = this.ctx.createBiquadFilter();
              this.bgmWarmFilter.type = 'lowpass';
              this.bgmWarmFilter.frequency.value = 8800;
              this.bgmWarmFilter.Q.value = 0.45;
              this.bgmWarmFilter.connect(bgmTarget);
              bgmTarget = this.bgmWarmFilter;
            } catch {
              this.bgmWarmFilter = null;
            }
          }

          this.bgmBus = this.ctx.createGain();
          this.bgmBus.gain.value = 1.0;
          this.bgmBus.connect(bgmTarget);

          this.sfxGain = this.ctx.createGain();
          this.sfxGain.gain.value = this.sfxVolume;
          this.sfxGain.connect(this.masterGain);

          this.initNoiseBuffers(this.ctx);
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (this.activeBgm && !this.bgmMuted && this.bgmTimer === null && !this.hiddenByLifecycle) {
        this.startBgmLoop();
      }
    } catch {
      // Ignore audio errors on restricted devices
    }
  }

  suspend(): void {
    try {
      if (this.ctx && this.ctx.state === 'running') {
        void this.ctx.suspend();
      }
    } catch {
      // Ignore
    }
  }

  resumeIfUnlocked(): void {
    try {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
        this.nextStepTime = this.ctx.currentTime + 0.05;
      }
    } catch {
      // Ignore
    }
  }

  private clampChannel(v: number): number {
    return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.8;
  }

  private syncGainNodes(): void {
    if (this.ctx) {
      const t = this.ctx.currentTime;
      if (this.masterGain) {
        this.masterGain.gain.setTargetAtTime(this.volume, t, 0.05);
      }
      if (this.bgmGain) {
        this.bgmGain.gain.setTargetAtTime(this.bgmVolume * this.bgmDuckMult, t, 0.07);
      }
      if (this.sfxGain) {
        this.sfxGain.gain.setTargetAtTime(this.sfxVolume, t, 0.04);
      }
    }
    if (this.activeVoiceAudio) {
      const targetVol = this.voiceMuted
        ? 0
        : Math.min(1, Math.max(0, this.volume * this.voiceVolume * 1.15));
      this.activeVoiceAudio.volume = targetVol;
    }
  }

  applyAudioSettings(audio: Partial<AudioSettings>, persist = false): void {
    if (typeof audio.volume === 'number') this.volume = this.clampChannel(audio.volume);
    if (typeof audio.bgmVolume === 'number') this.bgmVolume = this.clampChannel(audio.bgmVolume);
    if (typeof audio.sfxVolume === 'number') this.sfxVolume = this.clampChannel(audio.sfxVolume);
    if (typeof audio.voiceVolume === 'number') this.voiceVolume = this.clampChannel(audio.voiceVolume);
    if (typeof audio.bgmMuted === 'boolean') this.bgmMuted = audio.bgmMuted;
    if (typeof audio.sfxMuted === 'boolean') this.sfxMuted = audio.sfxMuted;
    if (typeof audio.voiceMuted === 'boolean') this.voiceMuted = audio.voiceMuted;

    this.syncGainNodes();

    if (this.bgmMuted) {
      this.stopBgmLoop();
    } else if (this.activeBgm && this.ctx && this.bgmTimer === null) {
      this.startBgmLoop();
    }

    if (this.voiceMuted) {
      this.stopHeroVoice();
    }

    if (persist) {
      saveStore.updateAudio(this.getAudioSettings());
    }
  }

  getAudioSettings(): AudioSettings {
    return {
      volume: this.volume,
      bgmVolume: this.bgmVolume,
      sfxVolume: this.sfxVolume,
      voiceVolume: this.voiceVolume,
      bgmMuted: this.bgmMuted,
      sfxMuted: this.sfxMuted,
      voiceMuted: this.voiceMuted
    };
  }

  setVolume(v: number): void {
    this.applyAudioSettings({ volume: v }, true);
  }

  setBgmVolume(v: number): void {
    this.applyAudioSettings({ bgmVolume: v }, true);
  }

  setSfxVolume(v: number): void {
    this.applyAudioSettings({ sfxVolume: v }, true);
  }

  setVoiceVolume(v: number): void {
    this.applyAudioSettings({ voiceVolume: v }, true);
  }

  private setBgmDucking(ducked: boolean): void {
    this.bgmDuckMult = ducked ? 0.48 : 1.0;
    this.syncGainNodes();
  }

  getVolume(): number {
    return this.volume;
  }

  getBgmVolume(): number {
    return this.bgmVolume;
  }

  getSfxVolume(): number {
    return this.sfxVolume;
  }

  getVoiceVolume(): number {
    return this.voiceVolume;
  }

  setMuted(mute: boolean): void {
    this.applyAudioSettings({ sfxMuted: mute, bgmMuted: mute, voiceMuted: mute }, true);
  }

  setSfxMuted(mute: boolean): void {
    this.applyAudioSettings({ sfxMuted: mute }, true);
  }

  setBgmMuted(mute: boolean): void {
    this.applyAudioSettings({ bgmMuted: mute }, true);
  }

  setVoiceMuted(mute: boolean): void {
    this.applyAudioSettings({ voiceMuted: mute }, true);
  }

  isMuted(): boolean {
    return this.sfxMuted && this.bgmMuted && this.voiceMuted;
  }

  isSfxMuted(): boolean {
    return this.sfxMuted;
  }

  isBgmMuted(): boolean {
    return this.bgmMuted;
  }

  isVoiceMuted(): boolean {
    return this.voiceMuted;
  }

  setBossIntensity(isBoss: boolean): void {
    this.bossMode = Boolean(isBoss);
  }

  setBossMode(isBoss: boolean): void {
    this.bossMode = Boolean(isBoss);
  }

  setDangerOverdrive(active: boolean): void {
    this.dangerOverdrive = Boolean(active);
  }

  isOverdriveActive(): boolean {
    return this.bgmTheme !== 'title' && (this.bossMode || this.dangerOverdrive || this.bgmTheme === 'boss_trial');
  }

  setBgmTheme(theme: BgmTheme): void {
    const resolved: BgmTheme = isBgmTheme(theme) ? theme : 'stage_hulao';
    if (this.bgmTheme === resolved) return;
    this.bgmTheme = resolved;
    this.bgmStep = 0;
    this.bgmPass = 0;
    if (resolved === 'title') {
      this.dangerOverdrive = false;
    }
    if (this.ctx) {
      this.nextStepTime = this.ctx.currentTime + 0.04;
    }
    if (this.bgmTimer !== null) {
      this.stopBgmLoop();
      if (this.activeBgm && !this.bgmMuted && this.ctx) {
        this.startBgmLoop();
      }
    }
  }

  setStageBgm(opts: StageBgmResolveOptions): BgmTheme {
    const theme = resolveStageBgmTheme(opts);
    this.setBgmTheme(theme);
    return theme;
  }

  getBgmTheme(): BgmTheme {
    return this.bgmTheme;
  }

  getBgmThemeLabel(): string {
    return BGM_THEME_LABELS[this.bgmTheme] ?? BGM_THEME_LABELS.title;
  }

  getBgmMetadata(): {
    theme: BgmTheme;
    label: string;
    bpm: number;
    ambient: StageAmbientKind;
    overdrive: boolean;
  } {
    const spec = COMPILED_BGM_SPECS[this.bgmTheme] ?? COMPILED_BGM_SPECS.stage_hulao;
    return {
      theme: this.bgmTheme,
      label: this.getBgmThemeLabel(),
      bpm: spec.bpm,
      ambient: spec.ambient,
      overdrive: this.isOverdriveActive()
    };
  }

  startBgm(): void {
    this.activeBgm = true;
    if (!this.bgmMuted && this.ctx && this.bgmTimer === null) {
      this.startBgmLoop();
    }
  }

  stopBgm(): void {
    this.activeBgm = false;
    this.stopBgmLoop();
  }

  // ==================== 5-Channel Lookahead BGM Sequencer ====================

  private startBgmLoop(): void {
    if (this.bgmTimer !== null || !this.ctx || this.hiddenByLifecycle) return;
    this.nextStepTime = this.ctx.currentTime + 0.04;

    // 25ms precision lookahead ticker schedules notes 95ms ahead on the hardware audio clock
    this.bgmTimer = setInterval(() => {
      if (this.bgmMuted || !this.ctx || !this.bgmBus || this.ctx.state !== 'running') return;

      const now = this.ctx.currentTime;
      if (this.nextStepTime < now - 0.3) {
        this.nextStepTime = now + 0.04;
      }

      const spec = COMPILED_BGM_SPECS[this.bgmTheme] ?? COMPILED_BGM_SPECS.stage_hulao;
      const overdrive = this.isOverdriveActive();
      const tempoMult = this.dangerOverdrive ? 1.045 : this.bossMode && this.bgmTheme !== 'title' ? 1.025 : 1.0;
      const stepSec = spec.stepSec / tempoMult;

      let safety = 0;
      while (this.nextStepTime < now + 0.095 && safety < 6) {
        this.scheduleBgmStep(spec, this.bgmStep, this.bgmPass, this.nextStepTime, stepSec, overdrive);
        this.nextStepTime += stepSec;
        this.bgmStep++;
        if (this.bgmStep >= 64) {
          this.bgmStep = 0;
          this.bgmPass++;
        }
        safety++;
      }
    }, 25);
  }

  private stopBgmLoop(): void {
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private scheduleBgmStep(
    spec: CompiledTrack,
    step: number,
    pass: number,
    time: number,
    stepSec: number,
    overdrive: boolean
  ): void {
    const chordIdx = (step >> 3) % spec.chords.length;
    const chord = spec.chords[chordIdx];
    const barStep = step & 15;
    const isBSection = step >= 32;
    const isRepeatLift = (pass & 1) === 1;

    // Channel 1: Contra Hero Lead
    const note = spec.notes[step];
    if (note) {
      const gate = note.durSteps >= 2 ? 0.92 : 0.8;
      const dur = Math.max(0.055, note.durSteps * stepSec * gate);
      const liftHarmony = overdrive || (isRepeatLift && isBSection);
      this.playLeadVoice(spec, note.freq, time, dur, note.durSteps >= 3, liftHarmony, overdrive);
    }

    // Channel 2: 16th-Note Konami Arpeggiator & Power-Chord Stabs
    this.playArpVoice(spec, chord, step, barStep, time, stepSec, overdrive);

    // Channel 3: Galloping Octave Synth-Bass
    this.playBassVoice(spec, chord, step, barStep, time, stepSec, overdrive);

    // Channel 4: Punchy Arcade Rock + Three Kingdoms War Taiko Percussion
    this.playPercussion(spec, step, barStep, time, stepSec, overdrive);

    // Channel 5: Unique Per-Stage Battlefield Ambient Soundscape
    this.playStageAmbient(spec, chord, step, barStep, time, stepSec, overdrive);
  }

  private playLeadVoice(
    spec: CompiledTrack,
    freq: number,
    time: number,
    dur: number,
    useVibrato: boolean,
    addHarmony: boolean,
    overdrive: boolean
  ): void {
    if (!this.ctx || !this.bgmBus) return;
    try {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = spec.leadWave;
      osc.frequency.setValueAtTime(freq, time);

      // Expressive vibrato on held hero notes (Contra arcade synth-guitar sing)
      let lfo: OscillatorNode | null = null;
      if (useVibrato) {
        lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(5.8, time);
        lfoGain.gain.setValueAtTime(0.0001, time);
        lfoGain.gain.linearRampToValueAtTime(freq * 0.011, time + Math.min(0.14, dur * 0.45));
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        lfo.start(time);
        lfo.stop(time + dur + 0.03);
      }

      const cutoff = Math.min(7200, spec.leadCutoff * (overdrive ? 1.28 : 1.0));
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(7600, cutoff * 1.45), time);
      filter.frequency.exponentialRampToValueAtTime(Math.max(900, cutoff * 0.68), time + Math.min(0.14, dur));
      filter.Q.value = overdrive ? 2.2 : 1.4;

      const peak = spec.leadWave === 'sawtooth' ? 0.115 : 0.125;
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(peak, time + 0.008);
      gain.gain.setValueAtTime(peak * 0.84, time + Math.max(0.02, dur * 0.72));
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.02);

      osc.connect(gain);
      gain.connect(filter);
      filter.connect(this.bgmBus);
      osc.start(time);
      osc.stop(time + dur + 0.035);

      // Detuned twin / heroic octave-fifth harmony on repeat lifts & Boss/Danger Overdrive
      if (addHarmony) {
        const harm = this.ctx.createOscillator();
        const hGain = this.ctx.createGain();
        harm.type = 'square';
        const harmFreq = overdrive ? (freq > 720 ? freq * 0.5 : freq * 1.4983) : freq * 1.0045;
        harm.frequency.setValueAtTime(harmFreq, time);
        const hPeak = overdrive ? 0.052 : 0.044;
        hGain.gain.setValueAtTime(0.0001, time);
        hGain.gain.linearRampToValueAtTime(hPeak, time + 0.01);
        hGain.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.015);
        harm.connect(hGain);
        hGain.connect(filter);
        harm.start(time);
        harm.stop(time + dur + 0.03);
      }
    } catch {
      // Ignore Web Audio scheduling error
    }
  }

  private playArpVoice(
    spec: CompiledTrack,
    chord: ParsedChord,
    step: number,
    barStep: number,
    time: number,
    stepSec: number,
    overdrive: boolean
  ): void {
    if (!this.ctx || !this.bgmBus) return;
    const style = spec.arpStyle;
    let hz = 0;
    let dur = stepSec * 0.72;
    let peak = overdrive ? 0.068 : 0.056;
    let wave: OscillatorType = 'square';

    if (style === 'up') {
      hz = chord.arpHz[step & 3];
    } else if (style === 'updown') {
      const seq = [0, 1, 2, 3, 2, 1, 2, 3];
      hz = chord.arpHz[seq[step & 7]];
    } else if (style === 'gallop') {
      // Classic galloping 16th-note accent: X - X X
      const sub = step & 3;
      if (sub === 1 && !overdrive) return;
      hz = chord.arpHz[(step >> 1) & 3];
      dur = sub === 0 ? stepSec * 1.3 : stepSec * 0.65;
      peak = sub === 0 ? 0.066 : 0.05;
    } else if (style === 'stab') {
      // Punchy syncopated arcade power-chord stabs
      const stabSteps = [0, 3, 6, 8, 11, 14];
      if (!stabSteps.includes(barStep) && !(overdrive && (barStep & 1) === 0)) return;
      // Trigger two-note power dyad (root + 5th)
      this.bgmSynthNote(chord.arpHz[0], time, stepSec * 1.15, 'square', peak * 0.85, 2200);
      this.bgmSynthNote(chord.arpHz[2], time, stepSec * 1.15, 'triangle', peak * 0.9, 2600);
      return;
    } else {
      // 'tremolo': blazing 16th-note rapid pipa/boss shred arpeggio
      const seq = [0, 2, 1, 3, 2, 3, 1, 2];
      hz = chord.arpHz[seq[step & 7]];
      wave = (step & 1) === 0 ? 'square' : 'triangle';
      dur = stepSec * 0.68;
      peak = 0.064;
    }

    if (hz > 0) {
      this.bgmSynthNote(hz, time, dur, wave, peak, overdrive ? 3000 : 2300);
    }
  }

  private playBassVoice(
    spec: CompiledTrack,
    chord: ParsedChord,
    step: number,
    barStep: number,
    time: number,
    stepSec: number,
    overdrive: boolean
  ): void {
    if (!this.ctx || !this.bgmBus) return;
    const groove = spec.bassGroove;
    const root = chord.bassHz;
    let freq = root;
    let dur = stepSec * 0.86;
    let peak = 0.16;

    if (groove === 'octave_gallop') {
      // Contra signature: root-root-OCT-root chugging 16th gallop
      const sub = step & 3;
      freq = sub === 2 ? root * 2 : root;
      peak = sub === 0 ? 0.175 : sub === 2 ? 0.145 : 0.125;
      dur = stepSec * 0.82;
    } else if (groove === 'driving_8th') {
      const isPickup = barStep === 15 || (overdrive && (step & 3) === 3);
      if ((step & 1) === 1 && !isPickup) return;
      freq = barStep === 6 || barStep === 14 ? root * 1.4983 : isPickup ? root * 2 : root;
      dur = isPickup ? stepSec * 0.78 : stepSec * 1.65;
      peak = (step & 3) === 0 ? 0.175 : 0.145;
    } else if (groove === 'syncopated_march') {
      const hit = barStep === 0 || barStep === 3 || barStep === 6 || barStep === 8 || barStep === 10 || barStep === 12 || barStep === 14 || (overdrive && barStep === 15);
      if (!hit) return;
      freq = barStep === 10 || barStep === 14 ? root * 1.4983 : barStep === 6 ? root * 2 : root;
      dur = barStep === 0 || barStep === 8 ? stepSec * 2.1 : stepSec * 1.1;
      peak = barStep === 0 || barStep === 8 ? 0.18 : 0.145;
    } else {
      // 'shred_16th': relentless 16th-note metal chug with octave & fifth jumps
      const sub = step & 3;
      freq = sub === 2 ? root * 2 : sub === 3 && barStep >= 12 ? root * 1.4983 : root;
      dur = stepSec * 0.76;
      peak = sub === 0 ? 0.18 : 0.135;
    }

    try {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(overdrive ? 1050 : 840, time);
      filter.frequency.exponentialRampToValueAtTime(220, time + Math.min(0.11, dur));
      filter.Q.value = 1.8;

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(peak, time + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.015);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmBus);
      osc.start(time);
      osc.stop(time + dur + 0.025);
    } catch {
      // Ignore
    }
  }

  private playPercussion(
    spec: CompiledTrack,
    step: number,
    barStep: number,
    time: number,
    stepSec: number,
    overdrive: boolean
  ): void {
    const kit = spec.drumKit;
    const isFillZone = step >= 56; // Exciting end-of-4-bar arcade drum fill!

    // End-of-phrase Contra tom & snare fill (steps 56..63)
    if (isFillZone) {
      const fillIdx = step - 56;
      if (fillIdx === 0 || fillIdx === 4) {
        this.playKick(time, 0.23);
      }
      if (fillIdx === 1 || fillIdx === 2) {
        this.playTom(time, 230, 115, 0.135);
      } else if (fillIdx === 3 || fillIdx === 4) {
        this.playTom(time, 180, 88, 0.14);
      } else if (fillIdx === 5) {
        this.playTom(time, 138, 66, 0.145);
      } else if (fillIdx === 6 || fillIdx === 7) {
        this.playSnare(time, fillIdx === 7 ? 0.16 : 0.13);
        if (fillIdx === 7) this.playTaiko(time, spec.taikoFreq, 0.17);
      }
      return;
    }

    // 1. Punchy Arcade Kick
    let kickHit = false;
    if (kit === 'contra_rock') {
      kickHit = barStep === 0 || barStep === 6 || barStep === 8 || barStep === 10 || (overdrive && barStep === 14);
    } else if (kit === 'cavalry_rush') {
      kickHit = barStep === 0 || barStep === 3 || barStep === 6 || barStep === 8 || barStep === 11 || barStep === 14;
    } else if (kit === 'war_march') {
      kickHit = barStep === 0 || barStep === 4 || barStep === 8 || barStep === 10 || barStep === 14;
    } else if (kit === 'double_time') {
      kickHit = (barStep & 1) === 0 || (overdrive && barStep === 15);
    } else {
      // stealth_pulse
      kickHit = barStep === 0 || barStep === 6 || barStep === 10;
    }
    if (kickHit) {
      this.playKick(time, barStep === 0 || barStep === 8 ? 0.24 : 0.19);
    }

    // 2. Crisp Arcade Snare (+ double-time urgency rolls in Overdrive!)
    let snareHit = barStep === 4 || barStep === 12;
    let snareLevel = 0.145;
    if (kit === 'double_time' && (barStep === 2 || barStep === 6 || barStep === 10 || barStep === 14)) {
      snareHit = true;
      snareLevel = 0.085;
    } else if (kit === 'war_march' && (barStep === 14 || barStep === 15)) {
      snareHit = true;
      snareLevel = 0.095;
    } else if (overdrive && (barStep === 7 || barStep === 14 || barStep === 15)) {
      snareHit = true;
      snareLevel = barStep === 15 ? 0.125 : 0.09;
    }
    if (snareHit) {
      this.playSnare(time, snareLevel);
    }

    // 3. Sizzling 16th-Note Hi-Hat
    const openHat = barStep === 2 || barStep === 10 || (overdrive && barStep === 6);
    const playHat = kit !== 'stealth_pulse' || (barStep & 1) === 0 || overdrive;
    if (playHat) {
      this.playHiHat(time, openHat, (barStep & 1) === 0 ? 0.042 : 0.028);
    }

    // 4. Resonant Three Kingdoms War Taiko (战鼓)
    const taikoHit =
      barStep === 0 ||
      (kit === 'war_march' && (barStep === 8 || barStep === 12)) ||
      (kit === 'double_time' && barStep === 8) ||
      (overdrive && (barStep === 8 || barStep === 14));
    if (taikoHit) {
      const pitch = barStep === 0 ? spec.taikoFreq : spec.taikoFreq * 1.24;
      this.playTaiko(time, pitch, barStep === 0 ? 0.175 : 0.13);
    }

    // Extra subtle overdrive 32nd-note snare buzz right before bar 3
    if (overdrive && step === 31) {
      this.playSnare(time + stepSec * 0.5, 0.11);
    }
  }

  private playStageAmbient(
    spec: CompiledTrack,
    chord: ParsedChord,
    step: number,
    barStep: number,
    time: number,
    stepSec: number,
    overdrive: boolean
  ): void {
    const amb = spec.ambient;
    const bass = chord.bassHz;

    if (amb === 'lobby_horn') {
      if (step === 0 || step === 32) {
        this.playBrassHorn(time, bass * 2, stepSec * 7.5, 0.055);
      }
      if (barStep === 0 || barStep === 8) {
        this.bgmSynthNote(chord.arpHz[3] * 2, time + 0.02, 0.36, 'triangle', 0.028, 3600);
      }
    } else if (amb === 'cavalry_horn') {
      // Rhythmic galloping hoofbeats (triple-clatter) + heroic brass war-horn
      if (barStep === 0 || barStep === 8) {
        this.playNoiseBurst(time, 0.032, 460, 'bandpass', 2.4, 0.055, 'white');
        this.playNoiseBurst(time + stepSec * 0.55, 0.028, 590, 'bandpass', 2.6, 0.048, 'white');
        this.playNoiseBurst(time + stepSec * 1.1, 0.03, 490, 'bandpass', 2.4, 0.052, 'white');
      }
      if (step === 0 || step === 32) {
        this.playBrassHorn(time, bass * 2, stepSec * 6.0, 0.062);
      }
    } else if (amb === 'brushfire_wind') {
      // Sweeping mountain wind gust + crisp crackling fire embers
      if (step === 0 || step === 24 || step === 48) {
        this.playFilteredSweepNoise(time, stepSec * 10, 380, 960, 0.052, 'pink');
      }
      if ((step % 5 === 1 || step % 7 === 3) && barStep !== 0) {
        this.playNoiseBurst(time, 0.022, 3400 + (step % 4) * 520, 'bandpass', 3.5, 0.042, 'white');
      }
    } else if (amb === 'thunder_rain') {
      // Lashing rain curtain + rolling thunderstorm rumble
      if (barStep === 0 || barStep === 8) {
        this.playNoiseBurst(time, stepSec * 7.8, 3200, 'highpass', 0.7, 0.022, 'pink');
      }
      if (step === 0 || step === 36) {
        this.playFilteredSweepNoise(time, stepSec * 11, 180, 65, 0.088, 'pink');
        if (step === 36 || overdrive) {
          this.playNoiseBurst(time, 0.06, 2600, 'bandpass', 1.4, 0.052, 'white');
        }
      }
    } else if (amb === 'yangtze_gong') {
      // Surging Yangtze waves + resonant bronze war-gong
      if (step === 0 || step === 32) {
        this.playFilteredSweepNoise(time, stepSec * 15, 220, 740, 0.056, 'pink');
        this.playBronzeGong(time, bass * 2, 0.058);
      }
      if (step % 6 === 2) {
        this.playNoiseBurst(time, 0.02, 3800, 'bandpass', 3.2, 0.028, 'white');
      }
    } else if (amb === 'training_clack') {
      // Crisp wooden drill clappers + lively martial bugle
      if (barStep === 3 || barStep === 11) {
        this.bgmPitchTone(940, 620, time, 0.042, 'triangle', 0.045);
      }
      if (step === 16 || step === 48) {
        this.playBrassHorn(time, chord.arpHz[2], stepSec * 3.5, 0.045);
      }
    } else if (amb === 'beacon_inferno') {
      // Roaring beacon-fire surge + urgent siege horn
      if (step === 0 || step === 32) {
        this.playFilteredSweepNoise(time, stepSec * 12, 300, 820, 0.058, 'pink');
        this.playBrassHorn(time, bass * 2, stepSec * 5.0, 0.06);
      }
      if (step % 3 === 1) {
        this.playNoiseBurst(time, 0.02, 4100, 'bandpass', 3.4, 0.036, 'white');
      }
    } else if (amb === 'boss_storm') {
      // Hyper-speed lightning cracks + rapid pipa tremolo shimmer
      if (barStep === 0 || barStep === 8) {
        this.playNoiseBurst(time, 0.048, 3900, 'bandpass', 1.6, 0.048, 'white');
      }
      if (step === 0 || step === 32) {
        this.playFilteredSweepNoise(time, stepSec * 8, 190, 70, 0.085, 'pink');
      }
      if ((barStep & 1) === 1) {
        this.bgmSynthNote(chord.arpHz[3] * 2, time, stepSec * 0.45, 'triangle', 0.034, 4200);
      }
    } else if (amb === 'dawn_raid') {
      // Hollow wooden bridge hoofbeats + piercing dawn charge horn
      if (barStep === 0 || barStep === 6 || barStep === 12) {
        this.bgmPitchTone(320, 170, time, 0.035, 'triangle', 0.046);
        this.playNoiseBurst(time + 0.02, 0.025, 760, 'bandpass', 2.4, 0.042, 'white');
      }
      if (step === 0 || step === 32) {
        this.playBrassHorn(time, bass * 3, stepSec * 5.2, 0.055);
      }
    } else if (amb === 'fortress_forge') {
      // Heavy iron shield/anvil clang + rumbling rolling boulders
      if (barStep === 4 || barStep === 12) {
        this.playMetallicClang(time, 1140, 0.048);
      }
      if (step === 0 || step === 32) {
        this.playFilteredSweepNoise(time, stepSec * 9, 260, 110, 0.065, 'pink');
      }
    } else if (amb === 'flood_storm') {
      // Rushing Han River flood torrent + heavy storm thunder
      if (barStep === 0) {
        this.playFilteredSweepNoise(time, stepSec * 14, 340, 620, 0.048, 'pink');
      }
      if (step === 16 || step === 48) {
        this.playFilteredSweepNoise(time, stepSec * 10, 175, 62, 0.086, 'pink');
      }
    } else if (amb === 'guqin_night') {
      // Serene-yet-tense guqin harmonics + whistling night breeze + watch clapper
      if (barStep === 0 || barStep === 6 || barStep === 12) {
        const gHz = chord.arpHz[barStep === 0 ? 3 : barStep === 6 ? 2 : 1] * 2;
        this.bgmSynthNote(gHz, time, 0.34, 'triangle', 0.042, 3400);
      }
      if (step === 0 || step === 32) {
        this.playFilteredSweepNoise(time, stepSec * 14, 480, 1080, 0.036, 'pink');
      }
      if (barStep === 14) {
        this.bgmPitchTone(1120, 880, time, 0.032, 'triangle', 0.032);
      }
    } else if (amb === 'battering_assault') {
      // Heavy battering-ram thuds + fierce horn + clashing steel
      if (barStep === 0 || barStep === 8) {
        this.bgmPitchTone(95, 36, time, 0.16, 'sine', 0.11);
      }
      if (step === 0 || step === 32) {
        this.playBrassHorn(time, bass * 2, stepSec * 5.0, 0.065);
      }
      if (barStep === 4 || barStep === 12) {
        this.playMetallicClang(time, 1480, 0.042);
      }
    } else if (amb === 'gorge_pipa') {
      // Howling mountain gorge wind + darting pipa plucks + blade shimmer
      if (step === 0 || step === 32) {
        this.playFilteredSweepNoise(time, stepSec * 15, 520, 1280, 0.046, 'pink');
      }
      if (barStep === 2 || barStep === 7 || barStep === 11) {
        this.bgmSynthNote(chord.arpHz[barStep & 3] * 2, time, 0.095, 'triangle', 0.046, 3800);
      }
      if (step === 16 || step === 48) {
        this.playMetallicClang(time, 1860, 0.035);
      }
    } else if (amb === 'yellow_river_drums') {
      // Heavy Yellow River war-drum cadence + wide rushing river
      if (barStep === 0 || barStep === 4 || barStep === 8) {
        this.playTaiko(time, 84, 0.11);
      }
      if (step === 0 || step === 32) {
        this.playFilteredSweepNoise(time, stepSec * 14, 240, 560, 0.048, 'pink');
        this.playBrassHorn(time, bass * 2, stepSec * 6.0, 0.052);
      }
    } else if (amb === 'alpine_thunder') {
      // Thin high-altitude mountain gale + sharp cloud lightning
      if (step === 0 || step === 32) {
        this.playFilteredSweepNoise(time, stepSec * 14, 620, 1420, 0.044, 'pink');
      }
      if (step === 16 || step === 44) {
        this.playNoiseBurst(time, 0.055, 3200, 'bandpass', 1.5, 0.05, 'white');
        this.playFilteredSweepNoise(time + 0.04, stepSec * 8, 165, 60, 0.075, 'pink');
      }
    } else if (amb === 'hanzhong_anvil') {
      // Forge steel anvil strikes + valley bugle horn
      if (barStep === 0 || barStep === 8) {
        this.playMetallicClang(time, 1320, 0.048);
      }
      if (step === 0 || step === 32) {
        this.playBrassHorn(time, bass * 2, stepSec * 5.5, 0.056);
      }
      if (step === 16 || step === 48) {
        this.playFilteredSweepNoise(time, stepSec * 8, 320, 720, 0.042, 'pink');
      }
    } else if (amb === 'coastal_surf') {
      // Crashing coastal surf + deep naval bronze gong
      if (step === 0 || step === 24 || step === 48) {
        this.playFilteredSweepNoise(time, stepSec * 12, 200, 780, 0.054, 'pink');
      }
      if (step === 0 || step === 32) {
        this.playBronzeGong(time, bass * 2, 0.055);
      }
    } else if (amb === 'pine_fire') {
      // Whistling dense pine-forest wind + sharp ember crackles
      if (step === 0 || step === 32) {
        this.playFilteredSweepNoise(time, stepSec * 14, 460, 1120, 0.046, 'pink');
      }
      if (step % 4 === 2 || step % 6 === 5) {
        this.playNoiseBurst(time, 0.018, 3600 + (step % 3) * 600, 'bandpass', 3.4, 0.04, 'white');
      }
    } else if (amb === 'duel_sparks') {
      // Crossed-blades metallic sparks + energetic duel rally drum
      if (barStep === 4 || barStep === 12) {
        this.playMetallicClang(time, 1680, 0.042);
      }
      if (step === 0 || step === 32) {
        this.playBrassHorn(time, bass * 3, stepSec * 4.2, 0.052);
      }
    }
  }

  // ==================== BGM Drum & Instrument Synthesis Helpers ====================

  private bgmSynthNote(
    freq: number,
    time: number,
    dur: number,
    type: OscillatorType,
    peak: number,
    cutoff: number
  ): void {
    if (!this.ctx || !this.bgmBus) return;
    try {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cutoff, time);
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(peak, time + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.012);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmBus);
      osc.start(time);
      osc.stop(time + dur + 0.02);
    } catch {
      // Ignore
    }
  }

  private bgmPitchTone(
    startFreq: number,
    endFreq: number,
    time: number,
    dur: number,
    type: OscillatorType,
    peak: number
  ): void {
    if (!this.ctx || !this.bgmBus) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(startFreq, time);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), time + dur);
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(peak, time + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.01);
      osc.connect(gain);
      gain.connect(this.bgmBus);
      osc.start(time);
      osc.stop(time + dur + 0.02);
    } catch {
      // Ignore
    }
  }

  private playKick(time: number, peak: number): void {
    if (!this.ctx || !this.bgmBus) return;
    this.bgmPitchTone(152, 42, time, 0.095, 'sine', peak);
    this.bgmPitchTone(560, 110, time, 0.014, 'triangle', peak * 0.38);
  }

  private playSnare(time: number, peak: number): void {
    if (!this.ctx || !this.bgmBus) return;
    this.playNoiseBurst(time, 0.105, 1950, 'bandpass', 0.9, peak, 'white');
    this.bgmPitchTone(215, 118, time, 0.065, 'triangle', peak * 0.62);
  }

  private playHiHat(time: number, open: boolean, peak: number): void {
    if (!this.ctx || !this.bgmBus) return;
    this.playNoiseBurst(time, open ? 0.09 : 0.026, 8200, 'highpass', 0.8, peak, 'white');
  }

  private playTaiko(time: number, freq: number, peak: number): void {
    if (!this.ctx || !this.bgmBus) return;
    this.bgmPitchTone(freq, 44, time, 0.2, 'sine', peak);
    this.bgmPitchTone(freq * 1.56, 82, time, 0.11, 'triangle', peak * 0.42);
    this.playNoiseBurst(time, 0.032, 740, 'bandpass', 1.4, peak * 0.25, 'white');
  }

  private playTom(time: number, startFreq: number, endFreq: number, peak: number): void {
    if (!this.ctx || !this.bgmBus) return;
    this.bgmPitchTone(startFreq, endFreq, time, 0.11, 'sine', peak);
    this.bgmPitchTone(startFreq * 1.4, endFreq * 1.3, time, 0.055, 'triangle', peak * 0.35);
  }

  private playBrassHorn(time: number, freq: number, dur: number, peak: number): void {
    if (!this.ctx || !this.bgmBus) return;
    try {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq * 0.985, time);
      osc.frequency.linearRampToValueAtTime(freq, time + 0.06);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(620, time);
      filter.frequency.linearRampToValueAtTime(1650, time + Math.min(0.18, dur * 0.35));
      filter.frequency.exponentialRampToValueAtTime(700, time + dur);
      filter.Q.value = 1.6;
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(peak, time + 0.07);
      gain.gain.setValueAtTime(peak * 0.8, time + dur * 0.72);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.04);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmBus);
      osc.start(time);
      osc.stop(time + dur + 0.05);
    } catch {
      // Ignore
    }
  }

  private playBronzeGong(time: number, freq: number, peak: number): void {
    if (!this.ctx || !this.bgmBus) return;
    this.bgmSynthNote(freq, time, 0.85, 'sine', peak, 1600);
    this.bgmSynthNote(freq * 1.498, time + 0.01, 0.65, 'triangle', peak * 0.6, 2200);
    this.bgmSynthNote(freq * 2.38, time + 0.015, 0.45, 'sine', peak * 0.34, 3000);
  }

  private playMetallicClang(time: number, freq: number, peak: number): void {
    if (!this.ctx || !this.bgmBus) return;
    this.bgmSynthNote(freq, time, 0.14, 'square', peak * 0.55, 3600);
    this.bgmSynthNote(freq * 1.47, time, 0.18, 'triangle', peak * 0.65, 4200);
    this.playNoiseBurst(time, 0.04, 3600, 'bandpass', 2.8, peak * 0.6, 'white');
  }

  private playNoiseBurst(
    time: number,
    dur: number,
    filterFreq: number,
    filterType: BiquadFilterType,
    q: number,
    peak: number,
    color: 'white' | 'pink'
  ): void {
    const buf = color === 'pink' ? this.pinkNoiseBuf ?? this.whiteNoiseBuf : this.whiteNoiseBuf;
    if (!this.ctx || !this.bgmBus || !buf) return;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(filterFreq, time);
      filter.Q.value = q;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(peak, time + Math.min(0.008, dur * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmBus);

      const offset = Math.random() * Math.max(0.01, buf.duration - 0.1);
      src.start(time, offset);
      src.stop(time + dur + 0.015);
    } catch {
      // Ignore
    }
  }

  private playFilteredSweepNoise(
    time: number,
    dur: number,
    startFreq: number,
    peakFreq: number,
    peak: number,
    color: 'white' | 'pink'
  ): void {
    const buf = color === 'pink' ? this.pinkNoiseBuf ?? this.whiteNoiseBuf : this.whiteNoiseBuf;
    if (!this.ctx || !this.bgmBus || !buf) return;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.1;
      filter.frequency.setValueAtTime(Math.max(40, startFreq), time);
      filter.frequency.linearRampToValueAtTime(Math.max(40, peakFreq), time + dur * 0.45);
      filter.frequency.linearRampToValueAtTime(Math.max(40, startFreq), time + dur);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(peak, time + dur * 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmBus);

      const offset = Math.random() * Math.max(0.01, buf.duration - 0.1);
      src.start(time, offset);
      src.stop(time + dur + 0.02);
    } catch {
      // Ignore
    }
  }

  // ==================== SFX Primitives ====================

  private rawTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    delay = 0,
    bus: 'bgm' | 'sfx' = 'bgm'
  ): void {
    const dest =
      bus === 'sfx' ? this.sfxGain ?? this.masterGain : this.bgmBus ?? this.bgmGain ?? this.masterGain;
    if (!this.ctx || !dest) return;
    try {
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignore
    }
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    delay = 0
  ): void {
    if (this.sfxMuted) return;
    this.rawTone(freq, endFreq, duration, type, gainPeak, delay, 'sfx');
  }

  private noise(duration: number, filterFreq: number, gainPeak: number, delay = 0): void {
    const dest = this.sfxGain ?? this.masterGain;
    if (this.sfxMuted || !this.ctx || !dest) return;
    try {
      const now = this.ctx.currentTime + delay;
      const buf = this.whiteNoiseBuf;
      let src: AudioBufferSourceNode;
      if (buf) {
        src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
      } else {
        const sr = this.ctx.sampleRate;
        const len = Math.max(1, Math.floor(sr * duration));
        const fallback = this.ctx.createBuffer(1, len, sr);
        const data = fallback.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = (Math.random() * 2 - 1) * (1 - i / len);
        }
        src = this.ctx.createBufferSource();
        src.buffer = fallback;
      }

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      filter.Q.value = 1.2;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(gainPeak, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      if (buf) {
        src.start(now, Math.random() * Math.max(0.01, buf.duration - 0.1));
        src.stop(now + duration + 0.02);
      } else {
        src.start(now);
      }
    } catch {
      // Ignore
    }
  }

  private sfxSweepNoise(
    duration: number,
    startFreq: number,
    endFreq: number,
    gainPeak: number,
    delay = 0,
    color: 'white' | 'pink' = 'pink'
  ): void {
    const dest = this.sfxGain ?? this.masterGain;
    if (this.sfxMuted || !this.ctx || !dest) return;
    try {
      const now = this.ctx.currentTime + delay;
      const buf = color === 'pink' ? this.pinkNoiseBuf ?? this.whiteNoiseBuf : this.whiteNoiseBuf;
      let src: AudioBufferSourceNode;
      if (buf) {
        src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
      } else {
        const sr = this.ctx.sampleRate;
        const len = Math.max(1, Math.floor(sr * duration));
        const fallback = this.ctx.createBuffer(1, len, sr);
        const data = fallback.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = (Math.random() * 2 - 1) * (1 - i / len);
        }
        src = this.ctx.createBufferSource();
        src.buffer = fallback;
      }

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.15;
      filter.frequency.setValueAtTime(Math.max(40, startFreq), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.035, duration * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      if (buf) {
        src.start(now, Math.random() * Math.max(0.01, buf.duration - 0.1));
        src.stop(now + duration + 0.025);
      } else {
        src.start(now);
      }
    } catch {
      // Ignore
    }
  }

  // ==================== Gameplay SFX ====================

  playClick(): void {
    this.tone(540, 720, 0.06, 'triangle', 0.08);
  }

  playBuild(): void {
    this.tone(180, 95, 0.14, 'triangle', 0.16);
    this.tone(420, 560, 0.09, 'sine', 0.08, 0.04);
  }

  playGrain(): void {
    this.tone(784, 784, 0.09, 'sine', 0.08, 0);
    this.tone(988, 1175, 0.12, 'sine', 0.08, 0.05);
  }

  playArrow(): void {
    this.tone(680, 260, 0.07, 'triangle', 0.05);
  }

  playSlash(): void {
    this.noise(0.09, 1800, 0.11);
    this.tone(240, 120, 0.08, 'sawtooth', 0.05);
  }

  playExplosion(): void {
    this.noise(0.28, 320, 0.2);
    this.tone(110, 38, 0.25, 'sine', 0.18);
  }

  playFire(): void {
    this.noise(0.24, 950, 0.14);
    this.tone(320, 180, 0.18, 'sawtooth', 0.06);
  }

  playLightning(): void {
    this.noise(0.18, 3400, 0.16);
    this.tone(920, 190, 0.16, 'square', 0.07);
  }

  playWater(): void {
    this.noise(0.22, 620, 0.12);
    this.tone(360, 210, 0.2, 'sine', 0.09);
  }

  playDrum(): void {
    this.tone(130, 48, 0.34, 'sine', 0.25);
    this.tone(195, 72, 0.22, 'triangle', 0.12, 0.12);
  }

  playCombo(): void {
    this.tone(293.66, 293.66, 0.15, 'triangle', 0.14, 0);
    this.tone(392.0, 392.0, 0.16, 'triangle', 0.14, 0.09);
    this.tone(493.88, 493.88, 0.18, 'triangle', 0.15, 0.18);
    this.tone(587.33, 783.99, 0.35, 'sawtooth', 0.11, 0.27);
    this.playDrum();
  }

  playVictory(): void {
    const notes = [392, 440, 523.25, 587.33, 783.99];
    notes.forEach((f, idx) => {
      this.tone(f, f * 1.01, 0.22, 'triangle', 0.12, idx * 0.09);
    });
  }

  playDefeat(): void {
    this.tone(240, 140, 0.35, 'sawtooth', 0.12, 0);
    this.tone(160, 80, 0.45, 'sawtooth', 0.14, 0.22);
  }

  playHammer(): void {
    this.noise(0.055, 2400, 0.08);
    this.tone(860, 420, 0.075, 'triangle', 0.075);
    this.tone(1320, 980, 0.055, 'sine', 0.045, 0.015);
  }

  playUpgrade(): void {
    this.tone(392.0, 392.0, 0.11, 'triangle', 0.11, 0);
    this.tone(523.25, 523.25, 0.13, 'triangle', 0.12, 0.07);
    this.tone(659.25, 783.99, 0.24, 'sine', 0.13, 0.14);
    this.tone(150, 72, 0.16, 'sine', 0.12, 0.12);
  }

  playCoin(): void {
    this.tone(1046.5, 1318.5, 0.09, 'sine', 0.07, 0);
    this.tone(1567.98, 1760.0, 0.11, 'sine', 0.06, 0.045);
  }

  sfxHammer(): void {
    this.playHammer();
  }

  sfxUpgrade(): void {
    this.playUpgrade();
  }

  sfxMagnetCollect(): void {
    this.playCoin();
  }

  playHeal(): void {
    this.tone(523.25, 523.25, 0.14, 'sine', 0.09, 0);
    this.tone(659.25, 659.25, 0.15, 'sine', 0.09, 0.06);
    this.tone(783.99, 783.99, 0.18, 'triangle', 0.08, 0.12);
    this.tone(1046.5, 1174.66, 0.24, 'sine', 0.075, 0.18);
  }

  sfxHeal(): void {
    this.playHeal();
  }

  sfxUiClick(): void {
    this.tone(620, 840, 0.048, 'sine', 0.06);
  }

  playHorn(): void {
    this.tone(196.0, 293.66, 0.24, 'sawtooth', 0.07, 0);
    this.tone(293.66, 392.0, 0.34, 'triangle', 0.11, 0.14);
    this.tone(130.81, 65.4, 0.28, 'sine', 0.16, 0.04);
  }

  sfxHorn(): void {
    this.playHorn();
  }

  hasMasterCompressor(): boolean {
    return this.masterCompressor !== null;
  }

  playFocusLock(): void {
    this.tone(880, 1318.5, 0.08, 'triangle', 0.075, 0);
    this.tone(1318.5, 1760, 0.09, 'sine', 0.06, 0.045);
  }

  /** Crisp bronze gong + triumphant rising chord when interrupting a Boss signature charge! */
  playBossInterrupt(): void {
    // Crisp bronze war-gong strike (metallic transient burst + resonant inharmonic bronze partials)
    this.noise(0.22, 2350, 0.14, 0);
    this.tone(196.0, 182.0, 0.42, 'triangle', 0.18, 0);
    this.tone(311.13, 302.0, 0.36, 'sine', 0.11, 0.006);
    this.tone(587.33, 574.0, 0.3, 'sine', 0.085, 0.01);
    // Triumphant rising heroic chord (D4 -> F#4 -> A4 -> D5 -> F#5)
    this.tone(293.66, 293.66, 0.18, 'triangle', 0.12, 0.06);
    this.tone(369.99, 369.99, 0.2, 'triangle', 0.11, 0.11);
    this.tone(440.0, 440.0, 0.22, 'triangle', 0.12, 0.16);
    this.tone(587.33, 739.99, 0.32, 'sine', 0.13, 0.21);
  }

  /** Clean jade-bell refund chime for 3-second free build undo */
  playUndoRefund(): void {
    this.tone(587.33, 659.25, 0.085, 'triangle', 0.09, 0);
    this.tone(880.0, 1174.66, 0.12, 'sine', 0.095, 0.045);
    this.tone(1318.51, 1567.98, 0.15, 'sine', 0.07, 0.09);
  }

  /** Stately Three Kingdoms war horn + crisp taiko tap for troop orders & battle formations */
  playFormationHorn(): void {
    this.tone(132, 54, 0.19, 'sine', 0.16, 0);
    this.noise(0.055, 920, 0.07);
    this.tone(220.0, 293.66, 0.18, 'sawtooth', 0.055, 0.02);
    this.tone(293.66, 329.63, 0.24, 'triangle', 0.095, 0.08);
    this.tone(440.0, 440.0, 0.26, 'triangle', 0.075, 0.15);
  }

  /** Firm wooden banner-pole thud + antique brass chime when planting a rally flag */
  playFlagPlant(): void {
    this.tone(152, 52, 0.15, 'sine', 0.17, 0);
    this.noise(0.06, 740, 0.085);
    this.tone(659.25, 659.25, 0.12, 'triangle', 0.075, 0.035);
    this.tone(987.77, 1318.5, 0.18, 'sine', 0.06, 0.075);
  }

  /** Crisp, warm Three Kingdoms bronze-bell pentatonic arpeggio + silk chime for Steam achievement unlocks */
  playAchievementUnlock(): void {
    this.tone(587.33, 587.33, 0.24, 'triangle', 0.068, 0);
    this.tone(739.99, 739.99, 0.26, 'sine', 0.065, 0.075);
    this.tone(880.0, 880.0, 0.3, 'triangle', 0.072, 0.15);
    this.tone(1174.66, 1170.0, 0.48, 'sine', 0.082, 0.23);
    this.tone(1760.0, 1756.0, 0.36, 'sine', 0.032, 0.25);
  }

  /** Heavy wooden sling whip + taut rope release when trebuchet launches a boulder */
  playBoulderThrow(): void {
    this.noise(0.11, 520, 0.09);
    this.tone(165, 92, 0.14, 'triangle', 0.11, 0);
    this.tone(240, 120, 0.09, 'sine', 0.07, 0.03);
  }

  /** Ground-shaking granite boulder smash + shattering rock chips */
  playBoulderImpact(isFire = false): void {
    this.tone(105, 36, 0.28, 'sine', 0.2, 0);
    this.noise(0.18, 340, 0.15);
    this.noise(0.11, 1450, 0.085);
    if (isFire) {
      this.tone(220, 95, 0.22, 'sawtooth', 0.06, 0.03);
    }
  }

  /** Sharp guard hound double-bark when sniffing out a stealth spy */
  playDogBark(): void {
    this.tone(360, 180, 0.09, 'sawtooth', 0.085, 0);
    this.noise(0.06, 950, 0.075);
    this.tone(410, 195, 0.1, 'sawtooth', 0.09, 0.12);
  }

  /** Fast cavalry hoof-beat cadence when deploying a Scout Cavalry rider */
  playScoutGallop(): void {
    this.noise(0.04, 620, 0.07);
    this.tone(180, 110, 0.06, 'triangle', 0.07, 0);
    this.tone(160, 95, 0.06, 'triangle', 0.07, 0.08);
    this.tone(210, 125, 0.07, 'triangle', 0.075, 0.16);
  }

  /** Alert gong / snap when a spy is caught or counter-intelligence deception triggers */
  playAmbushTrap(): void {
    this.tone(310, 140, 0.22, 'sawtooth', 0.095, 0);
    this.tone(220, 98, 0.28, 'triangle', 0.11, 0.11);
  }

  /** Urgent Sovereign-under-threat alarm: war-gong + rapid triple taiko + piercing brass klaxon */
  playSovereignAlarm(): void {
    this.tone(145, 52, 0.16, 'sine', 0.22, 0);
    this.tone(145, 52, 0.15, 'sine', 0.2, 0.14);
    this.tone(155, 54, 0.18, 'sine', 0.22, 0.28);
    this.tone(370.0, 523.25, 0.15, 'sawtooth', 0.095, 0.01);
    this.tone(523.25, 370.0, 0.16, 'square', 0.08, 0.16);
    this.tone(370.0, 587.33, 0.24, 'sawtooth', 0.1, 0.3);
    this.noise(0.11, 2100, 0.09, 0);
  }

  /** Dramatic Sovereign capture outcome fanfare (triumphant imperial horns on victory, heavy fall on defeat) */
  playSovereignCaptured(victory: boolean): void {
    if (victory) {
      const fanfare = [293.66, 369.99, 440.0, 587.33, 739.99, 880.0];
      fanfare.forEach((f, idx) => {
        this.tone(f, f * 1.006, idx === fanfare.length - 1 ? 0.52 : 0.18, 'square', 0.085, idx * 0.075);
        this.tone(f * 0.5, f * 0.5, 0.22, 'triangle', 0.08, idx * 0.075);
      });
      this.tone(132, 46, 0.38, 'sine', 0.24, 0);
      this.tone(156, 52, 0.42, 'sine', 0.24, 0.36);
      this.noise(0.14, 1800, 0.08, 0.36);
    } else {
      const fall = [329.63, 293.66, 261.63, 220.0, 146.83];
      fall.forEach((f, idx) => {
        this.tone(f, f * 0.94, idx === fall.length - 1 ? 0.55 : 0.2, 'sawtooth', 0.1, idx * 0.11);
      });
      this.tone(112, 36, 0.48, 'sine', 0.24, 0.04);
      this.noise(0.24, 380, 0.15, 0.04);
    }
  }

  /** Crisp arcade territory-capture fanfare: banner snap + rising pentatonic brass chime */
  playTerritoryCaptured(): void {
    this.tone(150, 56, 0.16, 'sine', 0.18, 0);
    this.noise(0.065, 1150, 0.085, 0);
    this.tone(392.0, 392.0, 0.11, 'square', 0.075, 0.02);
    this.tone(493.88, 493.88, 0.12, 'square', 0.08, 0.09);
    this.tone(587.33, 587.33, 0.13, 'triangle', 0.1, 0.16);
    this.tone(783.99, 790.0, 0.28, 'triangle', 0.11, 0.23);
  }

  /** Urgent counter-recon scout hound double-bark + tactical spy-exposed alert chime */
  playCounterReconBark(): void {
    this.tone(420, 205, 0.085, 'sawtooth', 0.095, 0);
    this.noise(0.055, 1120, 0.085, 0);
    this.tone(495, 225, 0.095, 'sawtooth', 0.1, 0.105);
    this.noise(0.055, 1280, 0.08, 0.105);
    this.tone(1174.66, 1567.98, 0.14, 'triangle', 0.085, 0.2);
  }

  /** Deep timber splintering crack + heavy stone plunge + rushing river water splash */
  playBridgeCollapse(): void {
    // Timber splintering cracks
    this.noise(0.065, 1650, 0.16, 0);
    this.tone(460, 140, 0.08, 'sawtooth', 0.11, 0);
    this.noise(0.075, 2250, 0.14, 0.065);
    this.tone(340, 95, 0.11, 'square', 0.085, 0.065);
    // Heavy masonry plunge & rubble thud
    this.tone(118, 32, 0.34, 'sine', 0.24, 0.11);
    this.tone(190, 52, 0.26, 'triangle', 0.14, 0.12);
    this.noise(0.24, 340, 0.17, 0.12);
    // Rushing river water splash & spray crest
    this.sfxSweepNoise(0.46, 1350, 360, 0.17, 0.2, 'pink');
    this.noise(0.26, 2800, 0.095, 0.24);
  }

  /** Bright triumphant carpenter hammer chords + resonant Three Kingdoms brass fanfare */
  playBridgeRepaired(): void {
    // Rhythmic carpenter hammer strikes on timber & iron bolts
    this.noise(0.04, 2400, 0.085, 0);
    this.tone(880, 460, 0.065, 'triangle', 0.085, 0);
    this.tone(1320, 980, 0.05, 'sine', 0.05, 0.01);
    this.noise(0.045, 2650, 0.09, 0.095);
    this.tone(990, 520, 0.07, 'triangle', 0.09, 0.095);
    this.tone(1480, 1120, 0.055, 'sine', 0.052, 0.105);
    // Resonant triumphant brass fanfare chord (D major arpeggio + taiko accent)
    this.tone(293.66, 293.66, 0.22, 'sawtooth', 0.065, 0.18);
    this.tone(369.99, 369.99, 0.22, 'triangle', 0.09, 0.245);
    this.tone(440.0, 440.0, 0.26, 'sawtooth', 0.072, 0.31);
    this.tone(587.33, 592.0, 0.38, 'triangle', 0.11, 0.375);
    this.tone(293.66, 293.66, 0.34, 'triangle', 0.08, 0.375);
    this.tone(142, 54, 0.22, 'sine', 0.16, 0.37);
  }

  /** Dramatic whooshing wind gust + taut silk-wing snap + high whistling Kongming fire-lantern hum */
  playSkyKiteLaunch(): void {
    // Rising wind gust lift-off
    this.sfxSweepNoise(0.38, 280, 1480, 0.15, 0, 'pink');
    // Taut silk-wing snap
    this.noise(0.055, 2200, 0.13, 0.07);
    this.tone(260, 520, 0.065, 'triangle', 0.085, 0.07);
    // Kongming fire-lantern burner whoosh & ascending sky whistle hum
    this.noise(0.16, 860, 0.075, 0.13);
    this.tone(783.99, 1318.5, 0.28, 'sine', 0.075, 0.14);
    this.tone(1174.66, 1760.0, 0.32, 'triangle', 0.048, 0.17);
  }

  /** Crisp rapid twanging anti-air crossbow volley ascending in pitch */
  playAntiAirVolley(): void {
    const pitches = [440.0, 523.25, 659.25, 783.99];
    pitches.forEach((f, idx) => {
      const delay = idx * 0.042;
      this.tone(f, f * 1.65, 0.068, 'sawtooth', 0.062, delay);
      this.tone(f * 1.5, f * 0.92, 0.045, 'triangle', 0.055, delay + 0.008);
      this.noise(0.032, 2600 + idx * 380, 0.06, delay);
    });
  }

  /** Warm heroic jade-bell chime + Three Kingdoms ceremonial brass harmony chord when forging an alliance */
  playAllianceForged(): void {
    // Shimmering rising jade-bell harmonics (D5 -> F#5 -> A5 -> D6)
    const bells = [587.33, 739.99, 880.0, 1174.66];
    bells.forEach((f, idx) => {
      const delay = idx * 0.075;
      this.tone(f, f * 0.998, idx === bells.length - 1 ? 0.58 : 0.36, 'sine', 0.075, delay);
      this.tone(f * 2, f * 1.996, 0.3, 'triangle', 0.032, delay + 0.01);
    });
    // Ceremonial taiko anchor + warm open D-major brass harmony chord
    this.tone(130, 50, 0.28, 'sine', 0.16, 0.18);
    this.tone(146.83, 146.83, 0.54, 'triangle', 0.095, 0.19);
    this.tone(220.0, 220.0, 0.52, 'sawtooth', 0.052, 0.2);
    this.tone(293.66, 293.66, 0.52, 'sawtooth', 0.06, 0.21);
    this.tone(369.99, 369.99, 0.5, 'triangle', 0.08, 0.22);
    this.tone(440.0, 443.0, 0.54, 'triangle', 0.085, 0.23);
  }

  /** Deep ceremonial bronze war-gong + stately rising horn call for opening Victory Charter & phase transitions */
  playImperialDecree(): void {
    // Deep ceremonial bronze gong strike + metallic overtone bloom
    this.noise(0.08, 1250, 0.11, 0);
    this.tone(130.81, 129.4, 0.85, 'sine', 0.19, 0);
    this.tone(196.0, 194.2, 0.72, 'triangle', 0.11, 0.01);
    this.tone(311.13, 308.0, 0.54, 'sine', 0.065, 0.015);
    // Stately rising imperial horn call (D3 -> A3 -> D4 -> A4) + ceremonial taiko punctuation
    this.tone(146.83, 220.0, 0.26, 'sawtooth', 0.062, 0.14);
    this.tone(220.0, 293.66, 0.34, 'sawtooth', 0.068, 0.3);
    this.tone(293.66, 440.0, 0.48, 'triangle', 0.105, 0.34);
    this.tone(116, 46, 0.34, 'sine', 0.17, 0.32);
  }

  /** Bright ancient pentatonic chime-bell (编钟) arpeggio signaling a dynamic Three Kingdoms world event */
  playWorldEventChime(): void {
    const bells = [587.33, 659.25, 880.0, 987.77, 1174.66];
    bells.forEach((f, idx) => {
      const delay = idx * 0.068;
      const isCrown = idx === bells.length - 1;
      this.tone(f, f * 0.997, isCrown ? 0.62 : 0.36, 'sine', isCrown ? 0.092 : 0.074, delay);
      this.tone(f * 2, f * 1.994, isCrown ? 0.32 : 0.2, 'triangle', isCrown ? 0.044 : 0.032, delay + 0.008);
      if (idx === 0 || isCrown) {
        this.noise(0.025, 3200, 0.045, delay);
      }
    });
  }

  /** Dramatic low descending war-horn + muffled funeral drum rumble on total faction elimination */
  playEliminationHorn(): void {
    // Low descending three-step brass horn (D3 -> C3 -> A2 -> F2) + hollow fifth body
    this.tone(146.83, 138.59, 0.3, 'sawtooth', 0.088, 0);
    this.tone(220.0, 207.65, 0.28, 'triangle', 0.068, 0.01);
    this.tone(130.81, 116.54, 0.34, 'sawtooth', 0.092, 0.26);
    this.tone(174.61, 164.81, 0.32, 'triangle', 0.066, 0.27);
    this.tone(110.0, 82.41, 0.56, 'sawtooth', 0.105, 0.52);
    this.tone(146.83, 123.47, 0.52, 'triangle', 0.072, 0.53);
    // Muffled war-drum pulses + low ominous rumble sweep
    this.tone(96, 34, 0.32, 'sine', 0.21, 0.04);
    this.tone(88, 32, 0.34, 'sine', 0.19, 0.32);
    this.tone(80, 28, 0.48, 'sine', 0.23, 0.56);
    this.sfxSweepNoise(0.68, 220, 75, 0.13, 0.18, 'pink');
  }

  sfxFocusLock(): void {
    this.playFocusLock();
  }

  /** Serene pentatonic guqin harmonics for Xicheng Empty Fort Strategy (西城抚琴) */
  playGuqin(): void {
    const notes = [293.66, 329.63, 440.0, 587.33, 659.25, 880.0];
    notes.forEach((freq, i) => {
      const delay = i * 0.11;
      this.tone(freq, freq * 0.996, 0.52, 'triangle', 0.085, delay);
      this.tone(freq * 2, freq * 1.995, 0.36, 'sine', 0.042, delay + 0.015);
    });
  }

  sfxGuqin(): void {
    this.playGuqin();
  }

  /** Heavy timber & masonry wall reinforcement thud + bronze lock ring (工匠固城) */
  playWallFortify(): void {
    this.tone(135, 58, 0.22, 'sine', 0.19, 0);
    this.tone(240, 145, 0.14, 'triangle', 0.12, 0.05);
    this.tone(160, 74, 0.24, 'sine', 0.16, 0.14);
    this.tone(523.25, 659.25, 0.22, 'triangle', 0.085, 0.2);
  }

  sfxWallFortify(): void {
    this.playWallFortify();
  }

  // ==================== Hero Voice Playback & Ducking ====================

  getSpeakingHeroId(): HeroId | null {
    return this.speakingHeroId;
  }

  stopHeroVoice(): void {
    if (this.speakingTimer !== null) {
      clearTimeout(this.speakingTimer);
      this.speakingTimer = null;
    }
    if (this.activeVoiceAudio) {
      try {
        this.activeVoiceAudio.onEnded(null);
        this.activeVoiceAudio.onError(null);
        this.activeVoiceAudio.stop();
      } catch {
        // Ignore audio reset issues
      }
      this.activeVoiceAudio = null;
    }
    this.speakingHeroId = null;
    this.setBgmDucking(false);
  }

  playHeroVoice(heroId: HeroId): HeroVoiceDef | null {
    const def = HERO_VOICES[heroId];
    if (!def) return null;

    const now = Date.now();
    // Prevent rapid double-triggers of the same hero within 2.0s; switching heroes always plays immediately!
    if (this.lastVoiceHeroId === heroId && now - this.lastVoiceAtMs < 2000) {
      return null;
    }
    this.lastVoiceHeroId = heroId;
    this.lastVoiceAtMs = now;

    this.stopHeroVoice();
    this.speakingHeroId = heroId;

    // Rotate through primary + altLines cleanly so repeated hero taps feel alive and varied
    const allLines =
      def.altLines && def.altLines.length > 0 ? [def.line, ...def.altLines] : [def.line];
    const cursor = this.voiceLineCursor.get(heroId) ?? 0;
    const selectedLine = allLines[cursor % allLines.length];
    this.voiceLineCursor.set(heroId, (cursor + 1) % allLines.length);
    const voiceEvent: HeroVoiceDef =
      selectedLine === def.line ? def : { ...def, line: selectedLine };

    this.onHeroVoiceStart?.(voiceEvent);

    const effectiveVoiceVol = Math.min(1, Math.max(0, this.volume * this.voiceVolume * 1.15));
    const hasInteractiveRuntime = typeof window !== 'undefined' || platformEnv.isWeChatMiniGame;
    if (
      !this.voiceAudioEnabled ||
      this.voiceMuted ||
      this.hiddenByLifecycle ||
      effectiveVoiceVol <= 0.005 ||
      !hasInteractiveRuntime
    ) {
      if (hasInteractiveRuntime) {
        this.speakingTimer = setTimeout(() => {
          this.speakingHeroId = null;
          this.speakingTimer = null;
        }, 3200);
      } else {
        this.speakingHeroId = null;
      }
      return voiceEvent;
    }

    try {
      const src = platformEnv.isWeChatMiniGame
        ? `subpackages/pkg_voices/${def.file}`
        : `${platformEnv.assetBasePath}${def.file}`;
      const audio = this.acquireVoiceHandle(heroId, src);
      if (!audio) {
        this.speakingTimer = setTimeout(() => {
          if (this.speakingHeroId === heroId) {
            this.speakingHeroId = null;
          }
          this.speakingTimer = null;
        }, 3200);
        return voiceEvent;
      }

      audio.seek(0);
      audio.volume = effectiveVoiceVol;
      this.activeVoiceAudio = audio;
      this.setBgmDucking(true);

      const finish = () => {
        if (this.activeVoiceAudio === audio) {
          this.activeVoiceAudio = null;
          this.speakingHeroId = null;
          this.setBgmDucking(false);
        }
        if (this.speakingTimer !== null) {
          clearTimeout(this.speakingTimer);
          this.speakingTimer = null;
        }
      };

      audio.onEnded(finish);
      audio.onError(finish);
      // Fallback timer in case autoplay policy suppresses playback without firing onEnded
      this.speakingTimer = setTimeout(finish, 4800);

      const playRes = audio.play();
      if (playRes && typeof (playRes as Promise<void>).catch === 'function') {
        (playRes as Promise<void>).catch(() => {
          // Swallow autoplay restriction gracefully; keep visual speaking badge for 3.2s
          this.setBgmDucking(false);
          if (this.speakingTimer !== null) {
            clearTimeout(this.speakingTimer);
          }
          this.speakingTimer = setTimeout(() => {
            if (this.speakingHeroId === heroId) {
              this.speakingHeroId = null;
            }
            this.speakingTimer = null;
          }, 3200);
        });
      }
    } catch {
      this.setBgmDucking(false);
      this.speakingTimer = setTimeout(() => {
        if (this.speakingHeroId === heroId) {
          this.speakingHeroId = null;
        }
        this.speakingTimer = null;
      }, 3200);
    }

    return voiceEvent;
  }
}

export const sound = new SoundEngine();
