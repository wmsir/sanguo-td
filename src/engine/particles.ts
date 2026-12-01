import { FloatingText, LightningArc, Particle, Shockwave, SlashEffect } from '../types';

export class VfxPool {
  particles: Particle[] = [];
  texts: FloatingText[] = [];
  arcs: LightningArc[] = [];
  waves: Shockwave[] = [];
  slashes: SlashEffect[] = [];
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
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.gravity ?? 0) * dt;
      p.alpha = p.life / p.maxLife;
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
