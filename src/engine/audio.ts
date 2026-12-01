import { saveStore } from './storage';

/**
 * Commercial-grade Procedural Web Audio Engine:
 * - Crisp SFX with master volume & independent SFX mute
 * - Authentic Chinese D-minor pentatonic (宫商角徵羽) Guzheng + Taiko War-Drum BGM loop
 * - Boss intensity layer & safe auto-suspend when tab hidden
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxMuted = saveStore.data.audio.sfxMuted;
  private bgmMuted = saveStore.data.audio.bgmMuted;
  private volume = saveStore.data.audio.volume;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private bossMode = false;
  private activeBgm = false;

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

  setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
    }
    saveStore.updateAudio({ volume: this.volume });
  }

  getVolume(): number {
    return this.volume;
  }

  setMuted(mute: boolean): void {
    this.sfxMuted = mute;
    this.bgmMuted = mute;
    saveStore.updateAudio({ sfxMuted: mute, bgmMuted: mute });
    if (mute) this.stopBgmLoop();
    else if (this.activeBgm) this.startBgmLoop();
  }

  setSfxMuted(mute: boolean): void {
    this.sfxMuted = mute;
    saveStore.updateAudio({ sfxMuted: mute });
  }

  setBgmMuted(mute: boolean): void {
    this.bgmMuted = mute;
    saveStore.updateAudio({ bgmMuted: mute });
    if (mute) this.stopBgmLoop();
    else if (this.activeBgm) this.startBgmLoop();
  }

  isMuted(): boolean {
    return this.sfxMuted && this.bgmMuted;
  }

  isSfxMuted(): boolean {
    return this.sfxMuted;
  }

  isBgmMuted(): boolean {
    return this.bgmMuted;
  }

  setBossIntensity(isBoss: boolean): void {
    this.bossMode = isBoss;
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
    // D-minor pentatonic scale (D3, F3, G3, A3, C4, D4, F4, G4, A4)
    const melody = [293.66, 349.23, 392.0, 440.0, 392.0, 349.23, 293.66, 261.63, 293.66, 440.0, 523.25, 440.0, 392.0, 349.23, 329.63, 293.66];
    const bass = [146.83, 146.83, 130.81, 130.81, 116.54, 116.54, 110.0, 146.83];

    this.bgmTimer = window.setInterval(() => {
      if (this.bgmMuted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
      const step = this.bgmStep++;

      // Taiko war-drum pulse on beats 0, 2 (and faster on boss wave)
      if (step % 4 === 0 || (this.bossMode && step % 2 === 0)) {
        this.rawTone(step % 4 === 0 ? 112 : 148, 46, 0.24, 'sine', this.bossMode ? 0.1 : 0.065);
      }

      // Low orchestral drone/bass on every 2nd step
      if (step % 2 === 0) {
        const bf = bass[Math.floor(step / 2) % bass.length];
        this.rawTone(bf, bf, 0.52, 'triangle', 0.042);
      }

      // Plucked Guzheng pentatonic melody
      if (step % 2 === 0 || this.bossMode) {
        const mf = melody[step % melody.length] * (this.bossMode && step % 4 === 3 ? 2 : 1);
        this.rawTone(mf, mf * 0.996, 0.42, 'triangle', 0.038);
      }
    }, 340);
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
    delay = 0
  ): void {
    if (!this.ctx || !this.masterGain) return;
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
      gain.connect(this.masterGain);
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
    this.rawTone(freq, endFreq, duration, type, gainPeak, delay);
  }

  private noise(duration: number, filterFreq: number, gainPeak: number, delay = 0): void {
    if (this.sfxMuted || !this.ctx || !this.masterGain) return;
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
      gain.connect(this.masterGain);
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
}

export const sound = new SoundEngine();
