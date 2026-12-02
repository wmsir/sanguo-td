import { ClickRipple, FloatingText, GroundDecal, LightningArc, Particle, Shockwave, SlashEffect } from '../types';

export class VfxPool {
  particles: Particle[] = [];
  texts: FloatingText[] = [];
  arcs: LightningArc[] = [];
  waves: Shockwave[] = [];
  slashes: SlashEffect[] = [];
  decals: GroundDecal[] = [];
  ripples: ClickRipple[] = [];
  private nextDecalId = 1;
  bannerText = '';
  bannerSub = '';
  bannerColor = '#ffd166';
  bannerTimer = 0;
  bannerMax = 1.6;
  shakeTimer = 0;
  shakeIntensity = 0;
  flashTimer = 0;
  flashColor = '#ffd166';

  clear(): void {
    this.particles = [];
    this.texts = [];
    this.arcs = [];
    this.waves = [];
    this.slashes = [];
    this.decals = [];
    this.ripples = [];
    this.bannerTimer = 0;
    this.shakeTimer = 0;
    this.flashTimer = 0;
  }

  triggerFlash(color = '#ffe599', duration = 0.28): void {
    this.flashColor = color;
    this.flashTimer = Math.max(this.flashTimer, duration);
  }

  addSlash(x: number, y: number, radius: number, angle = 0, color = '#ffe599', duration = 0.24): void {
    this.slashes.push({
      x,
      y,
      radius,
      angle,
      color,
      life: duration,
      maxLife: duration
    });
  }

  triggerShake(intensity: number, duration = 0.25): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  showBanner(title: string, sub: string, color = '#ffd166', duration = 1.6): void {
    this.bannerText = title;
    this.bannerSub = sub;
    this.bannerColor = color;
    this.bannerTimer = duration;
    this.bannerMax = duration;
  }

  addText(x: number, y: number, text: string, color = '#fff', size = 14): void {
    if (this.texts.length > 80) this.texts.shift();
    this.texts.push({
      x: x + (Math.random() - 0.5) * 14,
      y,
      vy: -34,
      text,
      color,
      size,
      life: 0.95,
      maxLife: 0.95
    });
  }

  burst(
    x: number,
    y: number,
    color: string,
    count = 10,
    speed = 110,
    size = 4,
    gravity = 120
  ): void {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 350) this.particles.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.75);
      const life = 0.32 + Math.random() * 0.35;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        size: size * (0.65 + Math.random() * 0.6),
        color,
        alpha: 1,
        life,
        maxLife: life,
        gravity
      });
    }
  }

  addWave(x: number, y: number, maxRadius: number, color: string, duration = 0.42): void {
    this.waves.push({
      x,
      y,
      radius: 8,
      maxRadius,
      color,
      life: duration,
      maxLife: duration
    });
  }

  addDecal(
    x: number,
    y: number,
    radius = 34,
    kind: GroundDecal['kind'] = 'crater',
    duration = 8.0
  ): void {
    if (this.decals.length >= 24) this.decals.shift();
    this.decals.push({
      id: this.nextDecalId++,
      x,
      y,
      radius,
      kind,
      life: duration,
      maxLife: duration,
      seed: Math.random() * 100
    });
  }

  addClickRipple(x: number, y: number, color = '#ffd166', maxRadius = 42, duration = 0.36): void {
    if (this.ripples.length >= 16) this.ripples.shift();
    this.ripples.push({
      x,
      y,
      radius: 5,
      maxRadius,
      color,
      life: duration,
      maxLife: duration
    });
  }

  rockBurst(
    x: number,
    y: number,
    count = 12,
    speed = 145,
    isFire = false,
    isMeteor = false
  ): void {
    const rockPalette = isMeteor
      ? ['#3e3a38', '#5c534a', '#2b2826', '#7a6f64', '#ff9d3b']
      : isFire
      ? ['#4f4740', '#73685d', '#92877a', '#3b342e', '#ff7b29']
      : ['#6f665d', '#8e857a', '#534c44', '#b0a698', '#423c36'];

    // 1. Tumbling angular granite rock chunks
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 380) this.particles.shift();
      const ang = -Math.PI * (0.1 + Math.random() * 0.8);
      const spd = speed * (0.45 + Math.random() * 0.72);
      const life = 0.42 + Math.random() * 0.38;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(ang) * spd * (Math.random() < 0.5 ? 1 : -1) * (0.65 + Math.random() * 0.5),
        vy: Math.sin(ang) * spd - 30 - Math.random() * 40,
        size: (isMeteor ? 5.6 : 4.6) * (0.62 + Math.random() * 0.65),
        color: rockPalette[i % rockPalette.length],
        alpha: 1,
        life,
        maxLife: life,
        gravity: 340,
        shape: 'rock',
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 16,
        drag: 0.96
      });
    }

    // 2. Rising earthen dust & impact smoke plumes
    const smokeCount = Math.max(5, Math.round(count * 0.55));
    for (let i = 0; i < smokeCount; i++) {
      if (this.particles.length > 380) this.particles.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = 28 + Math.random() * 56;
      const life = 0.45 + Math.random() * 0.42;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 18,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(ang) * spd,
        vy: -14 - Math.random() * 32,
        size: 7 + Math.random() * 8,
        color: isFire || isMeteor ? '#4a3c35' : '#9c8f7e',
        alpha: 0.62,
        life,
        maxLife: life,
        gravity: -18,
        shape: 'smoke',
        drag: 0.92
      });
    }

    // 3. Fiery ember streaks for Lv.2+ fiery stone or Lv.4 meteor
    if (isFire || isMeteor) {
      const sparkCount = isMeteor ? 10 : 7;
      for (let i = 0; i < sparkCount; i++) {
        if (this.particles.length > 380) this.particles.shift();
        const ang = Math.random() * Math.PI * 2;
        const spd = 95 + Math.random() * 115;
        const life = 0.25 + Math.random() * 0.28;
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 35,
          size: 3.2 + Math.random() * 2.4,
          color: i % 2 === 0 ? '#ffd166' : '#ff6d2e',
          alpha: 1,
          life,
          maxLife: life,
          gravity: 160,
          shape: 'spark',
          drag: 0.95
        });
      }
    }
  }

  addLightning(x1: number, y1: number, x2: number, y2: number, color = '#7ae8ff'): void {
    const segs = 5;
    const pts: Array<{ x: number; y: number }> = [{ x: x1, y: y1 }];
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      pts.push({
        x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * 20,
        y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * 20
      });
    }
    pts.push({ x: x2, y: y2 });
    this.arcs.push({ points: pts, color, life: 0.28, maxLife: 0.28 });
  }

  update(dt: number): void {
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.shakeTimer === 0) this.shakeIntensity = 0;
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    }
    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - dt);
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.drag) {
        const damp = Math.pow(p.drag, dt * 60);
        p.vx *= damp;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.gravity ?? 0) * dt;
      if (p.vrot) {
        p.rot = (p.rot ?? 0) + p.vrot * dt;
      }
      if (p.shape === 'smoke') {
        p.size += dt * 11;
        p.alpha = (p.life / p.maxLife) * 0.52;
      } else {
        p.alpha = p.life / p.maxLife;
      }
    }

    for (let i = this.decals.length - 1; i >= 0; i--) {
      this.decals[i].life -= dt;
      if (this.decals[i].life <= 0) this.decals.splice(i, 1);
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.ripples.splice(i, 1);
        continue;
      }
      const p = 1 - r.life / r.maxLife;
      const eased = 1 - Math.pow(1 - p, 2.4);
      r.radius = 5 + (r.maxRadius - 5) * eased;
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.texts.splice(i, 1);
        continue;
      }
      t.y += t.vy * dt;
    }

    for (let i = this.arcs.length - 1; i >= 0; i--) {
      this.arcs[i].life -= dt;
      if (this.arcs[i].life <= 0) this.arcs.splice(i, 1);
    }

    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      w.life -= dt;
      if (w.life <= 0) {
        this.waves.splice(i, 1);
        continue;
      }
      const p = 1 - w.life / w.maxLife;
      w.radius = 8 + (w.maxRadius - 8) * p;
    }
  }
}
