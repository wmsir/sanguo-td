import { ClickRipple, FloatingText, GroundDecal, LightningArc, Particle, Shockwave, SlashEffect } from '../types';

/**
 * Swap-removes element at index `i` in O(1) and returns the removed object to `freePool`.
 */
function swapRemoveToPool<T>(active: T[], index: number, freePool: T[], maxPoolSize: number): void {
  const removed = active[index];
  const last = active.pop()!;
  if (index < active.length) {
    active[index] = last;
  }
  if (freePool.length < maxPoolSize) {
    freePool.push(removed);
  }
}

export class VfxPool {
  particles: Particle[] = [];
  texts: FloatingText[] = [];
  arcs: LightningArc[] = [];
  waves: Shockwave[] = [];
  slashes: SlashEffect[] = [];
  decals: GroundDecal[] = [];
  ripples: ClickRipple[] = [];

  // Reusable object pools to avoid GC churn during heavy combat / Wildfire / Combo clears
  private particlePool: Particle[] = [];
  private textPool: FloatingText[] = [];
  private wavePool: Shockwave[] = [];
  private slashPool: SlashEffect[] = [];
  private ripplePool: ClickRipple[] = [];

  private lowPowerMode = false;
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

  setLowPowerMode(enabled: boolean): void {
    this.lowPowerMode = Boolean(enabled);
  }

  private get maxParticles(): number {
    return this.lowPowerMode ? 190 : 380;
  }

  private get maxTexts(): number {
    return this.lowPowerMode ? 48 : 80;
  }

  private get maxWaves(): number {
    return this.lowPowerMode ? 24 : 44;
  }

  private get maxSlashes(): number {
    return this.lowPowerMode ? 20 : 36;
  }

  /** Exposed for automated verification & telemetry */
  getPoolStats(): {
    activeParticles: number;
    pooledParticles: number;
    activeTexts: number;
    pooledTexts: number;
    activeWaves: number;
    pooledWaves: number;
  } {
    return {
      activeParticles: this.particles.length,
      pooledParticles: this.particlePool.length,
      activeTexts: this.texts.length,
      pooledTexts: this.textPool.length,
      activeWaves: this.waves.length,
      pooledWaves: this.wavePool.length
    };
  }

  private acquireParticle(): Particle {
    if (this.particles.length >= this.maxParticles) {
      // Recycle oldest slot in O(1) without array shift
      const oldest = this.particles[0];
      const last = this.particles.pop()!;
      if (this.particles.length > 0) {
        this.particles[0] = last;
      }
      return oldest;
    }
    const recycled = this.particlePool.pop();
    if (recycled) return recycled;
    return {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 3,
      color: '#fff',
      alpha: 1,
      life: 0.3,
      maxLife: 0.3,
      gravity: 0
    };
  }

  clear(): void {
    while (this.particles.length > 0) {
      const p = this.particles.pop()!;
      if (this.particlePool.length < 400) this.particlePool.push(p);
    }
    while (this.texts.length > 0) {
      const t = this.texts.pop()!;
      if (this.textPool.length < 96) this.textPool.push(t);
    }
    while (this.waves.length > 0) {
      const w = this.waves.pop()!;
      if (this.wavePool.length < 48) this.wavePool.push(w);
    }
    while (this.slashes.length > 0) {
      const s = this.slashes.pop()!;
      if (this.slashPool.length < 40) this.slashPool.push(s);
    }
    while (this.ripples.length > 0) {
      const r = this.ripples.pop()!;
      if (this.ripplePool.length < 24) this.ripplePool.push(r);
    }
    this.arcs.length = 0;
    this.decals.length = 0;
    this.bannerTimer = 0;
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this.flashTimer = 0;
  }

  triggerFlash(color = '#ffe599', duration = 0.28): void {
    this.flashColor = color;
    this.flashTimer = Math.max(this.flashTimer, duration);
  }

  addSlash(x: number, y: number, radius: number, angle = 0, color = '#ffe599', duration = 0.24): void {
    let s: SlashEffect;
    if (this.slashes.length >= this.maxSlashes) {
      s = this.slashes[0];
      const last = this.slashes.pop()!;
      if (this.slashes.length > 0) this.slashes[0] = last;
    } else {
      s = this.slashPool.pop() ?? {
        x: 0,
        y: 0,
        radius: 20,
        angle: 0,
        color: '#ffe599',
        life: 0.24,
        maxLife: 0.24
      };
    }
    s.x = x;
    s.y = y;
    s.radius = radius;
    s.angle = angle;
    s.color = color;
    s.life = duration;
    s.maxLife = duration;
    this.slashes.push(s);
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
    let item: FloatingText;
    if (this.texts.length >= this.maxTexts) {
      item = this.texts.shift()!;
    } else {
      item = this.textPool.pop() ?? {
        x: 0,
        y: 0,
        vy: -34,
        text: '',
        color: '#fff',
        size: 14,
        life: 0.95,
        maxLife: 0.95
      };
    }
    item.x = x + (Math.random() - 0.5) * 14;
    item.y = y;
    item.vy = size >= 16 ? -40 : -34;
    item.text = text;
    item.color = color;
    item.size = size;
    item.life = size >= 16 ? 1.1 : 0.95;
    item.maxLife = item.life;
    this.texts.push(item);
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
    const effectiveCount = this.lowPowerMode ? Math.max(2, Math.round(count * 0.65)) : count;
    for (let i = 0; i < effectiveCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.75);
      const life = 0.32 + Math.random() * 0.35;
      const p = this.acquireParticle();
      p.x = x;
      p.y = y;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd - 20;
      p.size = size * (0.65 + Math.random() * 0.6);
      p.color = color;
      p.alpha = 1;
      p.life = life;
      p.maxLife = life;
      p.gravity = gravity;
      p.shape = undefined;
      p.rot = undefined;
      p.vrot = undefined;
      p.drag = undefined;
      this.particles.push(p);
    }
  }

  addWave(x: number, y: number, maxRadius: number, color: string, duration = 0.42): void {
    let w: Shockwave;
    if (this.waves.length >= this.maxWaves) {
      w = this.waves[0];
      const last = this.waves.pop()!;
      if (this.waves.length > 0) this.waves[0] = last;
    } else {
      w = this.wavePool.pop() ?? {
        x: 0,
        y: 0,
        radius: 8,
        maxRadius: 60,
        color: '#fff',
        life: 0.42,
        maxLife: 0.42
      };
    }
    w.x = x;
    w.y = y;
    w.radius = 8;
    w.maxRadius = maxRadius;
    w.color = color;
    w.life = duration;
    w.maxLife = duration;
    this.waves.push(w);
  }

  addDecal(
    x: number,
    y: number,
    radius = 34,
    kind: GroundDecal['kind'] = 'crater',
    duration = 8.0
  ): void {
    const cap = this.lowPowerMode ? 14 : 24;
    if (this.decals.length >= cap) {
      const reused = this.decals.shift()!;
      reused.id = this.nextDecalId++;
      reused.x = x;
      reused.y = y;
      reused.radius = radius;
      reused.kind = kind;
      reused.life = duration;
      reused.maxLife = duration;
      reused.seed = Math.random() * 100;
      this.decals.push(reused);
      return;
    }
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
    let r: ClickRipple;
    if (this.ripples.length >= 16) {
      r = this.ripples[0];
      const last = this.ripples.pop()!;
      if (this.ripples.length > 0) this.ripples[0] = last;
    } else {
      r = this.ripplePool.pop() ?? {
        x: 0,
        y: 0,
        radius: 5,
        maxRadius: 42,
        color: '#ffd166',
        life: 0.36,
        maxLife: 0.36
      };
    }
    r.x = x;
    r.y = y;
    r.radius = 5;
    r.maxRadius = maxRadius;
    r.color = color;
    r.life = duration;
    r.maxLife = duration;
    this.ripples.push(r);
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

    const rockCount = this.lowPowerMode ? Math.max(4, Math.round(count * 0.6)) : count;
    // 1. Tumbling angular granite rock chunks
    for (let i = 0; i < rockCount; i++) {
      const ang = -Math.PI * (0.1 + Math.random() * 0.8);
      const spd = speed * (0.45 + Math.random() * 0.72);
      const life = 0.42 + Math.random() * 0.38;
      const p = this.acquireParticle();
      p.x = x + (Math.random() - 0.5) * 14;
      p.y = y + (Math.random() - 0.5) * 8;
      p.vx = Math.cos(ang) * spd * (Math.random() < 0.5 ? 1 : -1) * (0.65 + Math.random() * 0.5);
      p.vy = Math.sin(ang) * spd - 30 - Math.random() * 40;
      p.size = (isMeteor ? 5.6 : 4.6) * (0.62 + Math.random() * 0.65);
      p.color = rockPalette[i % rockPalette.length];
      p.alpha = 1;
      p.life = life;
      p.maxLife = life;
      p.gravity = 340;
      p.shape = 'rock';
      p.rot = Math.random() * Math.PI * 2;
      p.vrot = (Math.random() - 0.5) * 16;
      p.drag = 0.96;
      this.particles.push(p);
    }

    // 2. Rising earthen dust & impact smoke plumes
    const smokeCount = Math.max(3, Math.round(rockCount * 0.5));
    for (let i = 0; i < smokeCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 28 + Math.random() * 56;
      const life = 0.45 + Math.random() * 0.42;
      const p = this.acquireParticle();
      p.x = x + (Math.random() - 0.5) * 18;
      p.y = y + (Math.random() - 0.5) * 10;
      p.vx = Math.cos(ang) * spd;
      p.vy = -14 - Math.random() * 32;
      p.size = 7 + Math.random() * 8;
      p.color = isFire || isMeteor ? '#4a3c35' : '#9c8f7e';
      p.alpha = 0.62;
      p.life = life;
      p.maxLife = life;
      p.gravity = -18;
      p.shape = 'smoke';
      p.rot = undefined;
      p.vrot = undefined;
      p.drag = 0.92;
      this.particles.push(p);
    }

    // 3. Fiery ember streaks for Lv.2+ fiery stone or Lv.4 meteor
    if (isFire || isMeteor) {
      const sparkCount = this.lowPowerMode ? (isMeteor ? 6 : 4) : isMeteor ? 10 : 7;
      for (let i = 0; i < sparkCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 95 + Math.random() * 115;
        const life = 0.25 + Math.random() * 0.28;
        const p = this.acquireParticle();
        p.x = x;
        p.y = y;
        p.vx = Math.cos(ang) * spd;
        p.vy = Math.sin(ang) * spd - 35;
        p.size = 3.2 + Math.random() * 2.4;
        p.color = i % 2 === 0 ? '#ffd166' : '#ff6d2e';
        p.alpha = 1;
        p.life = life;
        p.maxLife = life;
        p.gravity = 160;
        p.shape = 'spark';
        p.rot = undefined;
        p.vrot = undefined;
        p.drag = 0.95;
        this.particles.push(p);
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
    if (this.arcs.length >= 28) {
      const reused = this.arcs[0];
      const last = this.arcs.pop()!;
      if (this.arcs.length > 0) this.arcs[0] = last;
      reused.points = pts;
      reused.color = color;
      reused.life = 0.28;
      reused.maxLife = 0.28;
      this.arcs.push(reused);
      return;
    }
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
      const s = this.slashes[i];
      s.life -= dt;
      if (s.life <= 0) {
        swapRemoveToPool(this.slashes, i, this.slashPool, 40);
      }
    }

    const dt60 = dt * 60;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        swapRemoveToPool(this.particles, i, this.particlePool, 400);
        continue;
      }
      if (p.drag) {
        const damp = Math.pow(p.drag, dt60);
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
      if (this.decals[i].life <= 0) {
        const last = this.decals.pop()!;
        if (i < this.decals.length) this.decals[i] = last;
      }
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.life -= dt;
      if (r.life <= 0) {
        swapRemoveToPool(this.ripples, i, this.ripplePool, 24);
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
        swapRemoveToPool(this.texts, i, this.textPool, 96);
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= 0.96;
    }

    for (let i = this.arcs.length - 1; i >= 0; i--) {
      this.arcs[i].life -= dt;
      if (this.arcs[i].life <= 0) {
        const last = this.arcs.pop()!;
        if (i < this.arcs.length) this.arcs[i] = last;
      }
    }

    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      w.life -= dt;
      if (w.life <= 0) {
        swapRemoveToPool(this.waves, i, this.wavePool, 48);
        continue;
      }
      const prog = 1 - w.life / w.maxLife;
      w.radius = 8 + (w.maxRadius - 8) * prog;
    }
  }
}
