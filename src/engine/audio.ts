import { HERO_VOICES, HeroVoiceDef } from '../data/heroVoices';
import type { HeroId } from '../types';
import { AudioSettings, saveStore } from './storage';

export type BgmTheme =
  | 'title'
  | 'loess_pass'
  | 'mountain_valley'
  | 'yangtze_river'
  | 'frontier_bastion'
  | 'boss_trial';

export const BGM_THEME_LABELS: Record<BgmTheme, string> = {
  title: '《风云大厅·古筝雅乐》',
  loess_pass: '《虎牢雄关·战鼓铁骑》',
  mountain_valley: '《博望险谷·笛箫奇谋》',
  yangtze_river: '《赤壁江河·水战古筝》',
  frontier_bastion: '《河山拓荒·兴屯壮歌》',
  boss_trial: '《无双试炼·雷鼓决战》'
};

interface BgmThemeSpec {
  stepMs: number;
  melody: number[];
  bass: number[];
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  leadGain: number;
  bassGain: number;
  drumFreq: number;
  drumGain: number;
  drumMod: number;
  accentStyle: 'xiao' | 'horn' | 'pipa' | 'bell' | 'woodblock' | 'war_tremolo';
}

const BGM_SPECS: Record<BgmTheme, BgmThemeSpec> = {
  // 《风云大厅·古筝雅乐》 Warm D-Gong Pentatonic Guzheng + Soft Bamboo Xiao
  title: {
    stepMs: 390,
    melody: [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 493.88, 440.0, 369.99, 440.0, 493.88, 440.0, 369.99, 329.63, 293.66, 440.0],
    bass: [146.83, 146.83, 185.0, 146.83, 123.47, 146.83, 110.0, 146.83],
    leadWave: 'triangle',
    bassWave: 'sine',
    leadGain: 0.036,
    bassGain: 0.038,
    drumFreq: 96,
    drumGain: 0.035,
    drumMod: 8,
    accentStyle: 'xiao'
  },
  // 《虎牢雄关·战鼓铁骑》 Deep Marching Taiko + Heroic Brass Pentatonic Horn
  loess_pass: {
    stepMs: 310,
    melody: [293.66, 349.23, 392.0, 440.0, 392.0, 349.23, 293.66, 261.63, 293.66, 440.0, 523.25, 440.0, 392.0, 349.23, 329.63, 293.66],
    bass: [146.83, 146.83, 130.81, 130.81, 116.54, 116.54, 110.0, 146.83],
    leadWave: 'triangle',
    bassWave: 'triangle',
    leadGain: 0.04,
    bassGain: 0.048,
    drumFreq: 112,
    drumGain: 0.075,
    drumMod: 4,
    accentStyle: 'horn'
  },
  // 《博望险谷·笛箫奇谋》 Suspenseful A-Yu Minor Bamboo Flute + Crisp Pipa Plucks
  mountain_valley: {
    stepMs: 345,
    melody: [440.0, 523.25, 493.88, 392.0, 329.63, 392.0, 440.0, 329.63, 293.66, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0, 329.63],
    bass: [110.0, 110.0, 130.81, 110.0, 98.0, 110.0, 82.41, 110.0],
    leadWave: 'sine',
    bassWave: 'triangle',
    leadGain: 0.036,
    bassGain: 0.038,
    drumFreq: 145,
    drumGain: 0.055,
    drumMod: 4,
    accentStyle: 'pipa'
  },
  // 《赤壁江河·水战古筝》 Flowing G-Zhi Dual Guzheng Arpeggios + Ancient Bronze Bell
  yangtze_river: {
    stepMs: 330,
    melody: [392.0, 440.0, 523.25, 587.33, 659.25, 587.33, 523.25, 440.0, 392.0, 523.25, 659.25, 783.99, 659.25, 587.33, 440.0, 392.0],
    bass: [196.0, 146.83, 130.81, 146.83, 164.81, 146.83, 130.81, 196.0],
    leadWave: 'triangle',
    bassWave: 'sine',
    leadGain: 0.038,
    bassGain: 0.042,
    drumFreq: 102,
    drumGain: 0.06,
    drumMod: 4,
    accentStyle: 'bell'
  },
  // 《河山拓荒·兴屯壮歌》 Bright C-Gong Frontier Flute + Lively Woodblock / Hammer Pulse
  frontier_bastion: {
    stepMs: 350,
    melody: [261.63, 293.66, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66, 329.63, 392.0, 523.25, 440.0, 392.0, 329.63, 293.66, 261.63],
    bass: [130.81, 130.81, 164.81, 196.0, 146.83, 196.0, 130.81, 196.0],
    leadWave: 'sine',
    bassWave: 'triangle',
    leadGain: 0.036,
    bassGain: 0.04,
    drumFreq: 124,
    drumGain: 0.052,
    drumMod: 4,
    accentStyle: 'woodblock'
  },
  // 《无双试炼·雷鼓决战》 Double-Time War Drums + Rapid Pipa Tremolo + Brass War-Horn
  boss_trial: {
    stepMs: 255,
    melody: [293.66, 440.0, 523.25, 587.33, 523.25, 440.0, 392.0, 440.0, 587.33, 659.25, 587.33, 523.25, 440.0, 392.0, 349.23, 440.0],
    bass: [146.83, 146.83, 116.54, 130.81, 146.83, 110.0, 116.54, 146.83],
    leadWave: 'triangle',
    bassWave: 'sawtooth',
    leadGain: 0.044,
    bassGain: 0.036,
    drumFreq: 126,
    drumGain: 0.095,
    drumMod: 2,
    accentStyle: 'war_tremolo'
  }
};

/**
 * Commercial-grade Procedural Web Audio Engine:
 * - Crisp SFX with master volume & independent SFX mute
 * - 6 Original Chinese Pentatonic (宫商角徵羽) Situational BGM Themes
 * - Boss intensity layer & safe auto-suspend when tab hidden
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private sfxMuted = saveStore.data.audio.sfxMuted;
  private bgmMuted = saveStore.data.audio.bgmMuted;
  private voiceMuted = Boolean(saveStore.data.audio.voiceMuted);
  private volume = saveStore.data.audio.volume;
  private bgmVolume = saveStore.data.audio.bgmVolume ?? 0.72;
  private sfxVolume = saveStore.data.audio.sfxVolume ?? 0.85;
  private voiceVolume = saveStore.data.audio.voiceVolume ?? 0.95;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private bgmTheme: BgmTheme = 'title';
  private bossMode = false;
  private activeBgm = false;
  private bgmDuckMult = 1;
  private voiceCache = new Map<HeroId, HTMLAudioElement>();
  private activeVoiceAudio: HTMLAudioElement | null = null;
  private speakingHeroId: HeroId | null = null;
  private speakingTimer: number | null = null;
  private lastVoiceHeroId: HeroId | null = null;
  private lastVoiceAtMs = 0;

  onHeroVoiceStart?: (voice: HeroVoiceDef) => void;

  unlock(): void {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
          this.masterGain = this.ctx.createGain();
          this.masterGain.gain.value = this.volume;
          this.masterGain.connect(this.ctx.destination);

          this.bgmGain = this.ctx.createGain();
          this.bgmGain.gain.value = this.bgmVolume * this.bgmDuckMult;
          this.bgmGain.connect(this.masterGain);

          this.sfxGain = this.ctx.createGain();
          this.sfxGain.gain.value = this.sfxVolume;
          this.sfxGain.connect(this.masterGain);
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (this.activeBgm && !this.bgmMuted && this.bgmTimer === null) {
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
    this.bgmDuckMult = ducked ? 0.52 : 1.0;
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
    this.bossMode = isBoss;
  }

  setBgmTheme(theme: BgmTheme): void {
    if (this.bgmTheme === theme) return;
    this.bgmTheme = theme;
    this.bgmStep = 0;
    if (this.bgmTimer !== null) {
      this.stopBgmLoop();
      if (this.activeBgm && !this.bgmMuted && this.ctx) {
        this.startBgmLoop();
      }
    }
  }

  getBgmTheme(): BgmTheme {
    return this.bgmTheme;
  }

  getBgmThemeLabel(): string {
    return BGM_THEME_LABELS[this.bgmTheme] ?? BGM_THEME_LABELS.title;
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

  private startBgmLoop(): void {
    if (this.bgmTimer !== null) return;
    const spec = BGM_SPECS[this.bgmTheme] ?? BGM_SPECS.loess_pass;

    this.bgmTimer = window.setInterval(() => {
      if (this.bgmMuted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
      const step = this.bgmStep++;
      const bossBoost = this.bossMode || this.bgmTheme === 'boss_trial';

      // Theme-specific Taiko War-Drum / Percussion pulse
      if (step % spec.drumMod === 0 || (bossBoost && step % 2 === 0)) {
        const pitch = step % 4 === 0 ? spec.drumFreq : spec.drumFreq * 1.32;
        this.rawTone(pitch, 44, 0.22, 'sine', bossBoost ? Math.min(0.11, spec.drumGain * 1.25) : spec.drumGain);
      }

      // Low orchestral drone/bass on every 2nd step
      if (step % 2 === 0) {
        const bf = spec.bass[Math.floor(step / 2) % spec.bass.length];
        this.rawTone(bf, bf, 0.48, spec.bassWave, spec.bassGain);
      }

      // Primary Chinese Pentatonic lead instrument
      if (step % 2 === 0 || bossBoost || spec.accentStyle === 'bell') {
        const mf = spec.melody[step % spec.melody.length] * (bossBoost && step % 4 === 3 ? 1.5 : 1);
        this.rawTone(mf, mf * 0.996, 0.4, spec.leadWave, spec.leadGain);
      }

      // Signature theme instrumental embellishment
      if (spec.accentStyle === 'xiao' && step % 4 === 0) {
        const xf = spec.melody[step % spec.melody.length] * 2;
        this.rawTone(xf, xf * 1.004, 0.68, 'sine', 0.022, 0.04);
      } else if (spec.accentStyle === 'horn' && step % 8 === 0) {
        const hf = spec.bass[Math.floor(step / 2) % spec.bass.length] * 2;
        this.rawTone(hf, hf * 1.008, 0.55, 'sawtooth', 0.022, 0.02);
      } else if (spec.accentStyle === 'pipa' && step % 2 === 1) {
        const pf = spec.melody[step % spec.melody.length] * 1.5;
        this.rawTone(pf, pf * 0.985, 0.14, 'triangle', 0.032, 0.01);
      } else if (spec.accentStyle === 'bell' && step % 8 === 0) {
        this.rawTone(523.25, 521.0, 0.85, 'sine', 0.028, 0);
        this.rawTone(783.99, 780.0, 0.65, 'sine', 0.016, 0.02);
      } else if (spec.accentStyle === 'woodblock' && step % 2 === 1) {
        this.rawTone(step % 4 === 1 ? 820 : 660, 480, 0.055, 'triangle', 0.026, 0);
      } else if (spec.accentStyle === 'war_tremolo') {
        const tf = spec.melody[step % spec.melody.length] * 2;
        this.rawTone(tf, tf * 0.99, 0.11, 'triangle', 0.032, 0);
        this.rawTone(tf, tf * 0.99, 0.1, 'triangle', 0.024, 0.11);
      }
    }, spec.stepMs);
  }

  private stopBgmLoop(): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private rawTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    delay = 0,
    bus: 'bgm' | 'sfx' = 'bgm'
  ): void {
    const dest = bus === 'sfx' ? this.sfxGain ?? this.masterGain : this.bgmGain ?? this.masterGain;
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
      const sr = this.ctx.sampleRate;
      const len = Math.max(1, Math.floor(sr * duration));
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      filter.Q.value = 1.2;

      const gain = this.ctx.createGain();
      const now = this.ctx.currentTime + delay;
      gain.gain.setValueAtTime(gainPeak, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      src.start(now);
    } catch {
      // Ignore
    }
  }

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

  playFocusLock(): void {
    this.tone(880, 1318.5, 0.08, 'triangle', 0.075, 0);
    this.tone(1318.5, 1760, 0.09, 'sine', 0.06, 0.045);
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
    this.tone(880.0, 880.0, 0.30, 'triangle', 0.072, 0.15);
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

  getSpeakingHeroId(): HeroId | null {
    return this.speakingHeroId;
  }

  stopHeroVoice(): void {
    if (this.speakingTimer !== null) {
      window.clearTimeout(this.speakingTimer);
      this.speakingTimer = null;
    }
    if (this.activeVoiceAudio) {
      try {
        this.activeVoiceAudio.onended = null;
        this.activeVoiceAudio.onerror = null;
        this.activeVoiceAudio.pause();
        this.activeVoiceAudio.currentTime = 0;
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
    this.onHeroVoiceStart?.(def);

    const effectiveVoiceVol = Math.min(1, Math.max(0, this.volume * this.voiceVolume * 1.15));
    if (this.voiceMuted || effectiveVoiceVol <= 0.005 || typeof Audio === 'undefined') {
      this.speakingTimer = window.setTimeout(() => {
        this.speakingHeroId = null;
        this.speakingTimer = null;
      }, 3200);
      return def;
    }

    try {
      let audio = this.voiceCache.get(heroId);
      if (!audio) {
        const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || './';
        audio = new Audio(`${base}${def.file}`);
        audio.preload = 'auto';
        this.voiceCache.set(heroId, audio);
      }
      audio.currentTime = 0;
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
          window.clearTimeout(this.speakingTimer);
          this.speakingTimer = null;
        }
      };

      audio.onended = finish;
      audio.onerror = finish;
      // Fallback timer in case browser autoplay policy suppresses playback without firing onended
      this.speakingTimer = window.setTimeout(finish, 4800);

      const playRes = audio.play();
      if (playRes && typeof playRes.catch === 'function') {
        playRes.catch(() => {
          // Swallow browser autoplay restriction gracefully; keep visual speaking badge for 3.2s
          this.setBgmDucking(false);
          if (this.speakingTimer !== null) {
            window.clearTimeout(this.speakingTimer);
          }
          this.speakingTimer = window.setTimeout(() => {
            if (this.speakingHeroId === heroId) {
              this.speakingHeroId = null;
            }
            this.speakingTimer = null;
          }, 3200);
        });
      }
    } catch {
      this.setBgmDucking(false);
      this.speakingTimer = window.setTimeout(() => {
        if (this.speakingHeroId === heroId) {
          this.speakingHeroId = null;
        }
        this.speakingTimer = null;
      }, 3200);
    }

    return def;
  }
}

export const sound = new SoundEngine();
