import type { Projectile } from '../../types';

export type ProjectileSpawnSpec = Omit<Projectile, 'hitIds'> & {
  hitIds?: ReadonlySet<number>;
};

export interface ProjectilePoolStats {
  active: number;
  pooled: number;
  allocatedCount: number;
  reusedCount: number;
}

/**
 * Reusable Object Pool for battlefield projectiles (arrows, fireboats, boulders,
 * chakrams, lightning orbs, flame/water waves).
 *
 * Eliminates per-shot object + Set<number> heap allocations and replaces O(N)
 * Array.prototype.splice removals with O(1) swap-remove during reverse iteration,
 * preventing GC frame drops on low-end WeChat MiniGame devices during high-wave clears.
 */
export class ProjectilePool {
  readonly active: Projectile[] = [];
  private readonly freeList: Projectile[] = [];
  private readonly maxPoolSize: number;

  allocatedCount = 0;
  reusedCount = 0;

  constructor(maxPoolSize = 256) {
    this.maxPoolSize = Math.max(16, maxPoolSize);
  }

  spawn(spec: ProjectileSpawnSpec): Projectile {
    let p = this.freeList.pop();
    if (p) {
      this.reusedCount++;
      p.hitIds.clear();
      p.uid = spec.uid;
      p.fromEnemy = spec.fromEnemy;
      p.kind = spec.kind;
      p.row = spec.row;
      p.x = spec.x;
      p.y = spec.y;
      p.startX = spec.startX;
      p.startY = spec.startY;
      p.vx = spec.vx;
      p.vy = spec.vy;
      p.targetX = spec.targetX;
      p.targetY = spec.targetY;
      p.arcHeight = spec.arcHeight;
      p.dmg = spec.dmg;
      p.splashRadius = spec.splashRadius;
      p.pierce = spec.pierce;
      p.bouncesLeft = spec.bouncesLeft;
      p.applyStatus = spec.applyStatus;
      p.extraStatus = spec.extraStatus;
      p.sourceHeroUid = spec.sourceHeroUid;
      p.siegeMult = spec.siegeMult;
      p.isAssaultCrit = spec.isAssaultCrit;
      p.boulderTier = spec.boulderTier;
      p.life = spec.life;
      p.color = spec.color;
    } else {
      this.allocatedCount++;
      p = {
        uid: spec.uid,
        fromEnemy: spec.fromEnemy,
        kind: spec.kind,
        row: spec.row,
        x: spec.x,
        y: spec.y,
        startX: spec.startX,
        startY: spec.startY,
        vx: spec.vx,
        vy: spec.vy,
        targetX: spec.targetX,
        targetY: spec.targetY,
        arcHeight: spec.arcHeight,
        dmg: spec.dmg,
        splashRadius: spec.splashRadius,
        pierce: spec.pierce,
        bouncesLeft: spec.bouncesLeft,
        hitIds: new Set<number>(),
        applyStatus: spec.applyStatus,
        extraStatus: spec.extraStatus,
        sourceHeroUid: spec.sourceHeroUid,
        siegeMult: spec.siegeMult,
        isAssaultCrit: spec.isAssaultCrit,
        boulderTier: spec.boulderTier,
        life: spec.life,
        color: spec.color
      };
    }

    if (spec.hitIds && spec.hitIds.size > 0) {
      for (const id of spec.hitIds) {
        p.hitIds.add(id);
      }
    }

    this.active.push(p);
    return p;
  }

  /**
   * O(1) swap-remove safe for reverse-order iteration (`for (let i = len - 1; i >= 0; i--)`).
   */
  releaseAt(index: number): void {
    const len = this.active.length;
    if (index < 0 || index >= len) return;
    const p = this.active[index];
    const lastIdx = len - 1;
    if (index !== lastIdx) {
      this.active[index] = this.active[lastIdx];
    }
    this.active.pop();
    this.recycle(p);
  }

  clear(): void {
    while (this.active.length > 0) {
      const p = this.active.pop()!;
      this.recycle(p);
    }
  }

  getStats(): ProjectilePoolStats {
    return {
      active: this.active.length,
      pooled: this.freeList.length,
      allocatedCount: this.allocatedCount,
      reusedCount: this.reusedCount
    };
  }

  private recycle(p: Projectile): void {
    p.hitIds.clear();
    if (this.freeList.length < this.maxPoolSize) {
      this.freeList.push(p);
    }
  }
}
