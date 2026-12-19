import { EnemyInstance, ReactionKind, StatusEffect, TileState } from '../types';
import { sound } from './audio';
import { VfxPool } from './particles';

export interface ReactionContext {
  enemies: EnemyInstance[];
  tiles: TileState[][];
  vfx: VfxPool;
  reactionDamageMult: number;
  wildfireBonusMult: number;
  electroExtraBounces: number;
  electroExtraStun: number;
  steamBonusMult: number;
  chibiBonusActive: boolean;
  shuiyanBonusActive: boolean;
  onDamageEnemy: (enemy: EnemyInstance, rawDamage: number, ignoreArmor?: boolean, label?: string, color?: string) => void;
  onGainComboEnergy: (amount: number) => void;
  onReactionTriggered?: (kind: ReactionKind) => void;
  onIgniteTile: (row: number, col: number, duration: number) => void;
  worldToCell: (x: number, y: number) => { row: number; col: number } | null;
  maxKnockbackX: number;
}

/**
 * Applies an elemental status to an enemy and checks for 4 primary elemental reactions:
 * 1. wind + fire -> 烈焰燎原 (Wildfire 3x3 AoE)
 * 2. water + lightning -> 感电连锁 (Electro-Chain cross-lane jump + stun)
 * 3. water + fire -> 滚烫蒸汽 (Scalding Steam true dmg + armorBreak)
 * 4. wind + lightning -> 雷暴聚怪 (Storm Vortex knockback + shock)
 */
export function applyElementalStatus(
  target: EnemyInstance,
  status: StatusEffect,
  ctx: ReactionContext,
  duration = 5.5
): void {
  if (target.hp <= 0) return;

  // Check tile grass_oil ignition if fire hits tile
  if (status === 'fire') {
    const cell = ctx.worldToCell(target.x, target.y);
    if (cell) {
      const tile = ctx.tiles[cell.row]?.[cell.col];
      if (tile && tile.terrain === 'grass_oil') {
        ctx.onIgniteTile(cell.row, cell.col, ctx.chibiBonusActive ? 11 : 6.5);
      }
    }
  }

  // If wind hits an ignited grass_oil tile, spread fire to neighboring grass_oil tiles
  if (status === 'wind') {
    const cell = ctx.worldToCell(target.x, target.y);
    if (cell) {
      const tile = ctx.tiles[cell.row]?.[cell.col];
      if (tile && tile.burningTimer > 0) {
        const dirs = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1]
        ];
        for (const [dr, dc] of dirs) {
          const nb = ctx.tiles[cell.row + dr]?.[cell.col + dc];
          if (nb && nb.terrain === 'grass_oil' && nb.burningTimer <= 0.5) {
            ctx.onIgniteTile(nb.row, nb.col, ctx.chibiBonusActive ? 11 : 6.5);
          }
        }
      }
    }
  }

  // Check combinations BEFORE overwriting/adding
  const has = (s: StatusEffect) => target.statuses[s] > 0;

  // 1. Wind + Fire -> Wildfire
  if ((status === 'fire' && has('wind')) || (status === 'wind' && has('fire'))) {
    target.statuses.wind = 0;
    target.statuses.fire = 3.5;
    const radius = 145 * (ctx.wildfireBonusMult > 1 ? 1.2 : 1);
    const radiusSq = radius * radius;
    const dmg = 145 * ctx.reactionDamageMult * ctx.wildfireBonusMult;
    ctx.vfx.addWave(target.x, target.y, radius, '#ff6d2e', 0.45);
    ctx.vfx.burst(target.x, target.y, '#ff7b29', 20, 170, 5);
    ctx.vfx.addText(target.x, target.y - 36, '烈焰燎原!', '#ff8c3b', 18);
    ctx.vfx.triggerShake(5.0, 0.24);
    sound.playFire();

    for (const e of ctx.enemies) {
      if (e.hp <= 0) continue;
      const dx = e.x - target.x;
      const dy = e.y - target.y;
      if (dx * dx + dy * dy <= radiusSq) {
        ctx.onDamageEnemy(e, dmg, true, undefined, '#ff7733');
        e.statuses.fire = Math.max(e.statuses.fire, 4.0);
      }
    }
    const cell = ctx.worldToCell(target.x, target.y);
    if (cell) {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const t = ctx.tiles[cell.row + dr]?.[cell.col + dc];
          if (t && t.terrain === 'grass_oil') {
            ctx.onIgniteTile(t.row, t.col, ctx.chibiBonusActive ? 11 : 6.5);
          }
        }
      }
    }
    ctx.onReactionTriggered?.('wildfire');
    ctx.onGainComboEnergy(9);
    return;
  }

  // 2. Water + Lightning -> Electro-Chain
  if ((status === 'lightning' && has('water')) || (status === 'water' && has('lightning'))) {
    target.statuses.water = 0;
    target.statuses.lightning = 0;
    const dmg = 128 * ctx.reactionDamageMult;
    const stun = (ctx.shuiyanBonusActive ? 1.5 : 1.15) + ctx.electroExtraStun;
    const maxBounces = 4 + ctx.electroExtraBounces + (ctx.shuiyanBonusActive ? 2 : 0);

    ctx.vfx.addText(target.x, target.y - 36, '感电连锁!', '#63e6ff', 17);
    ctx.vfx.triggerShake(3.4, 0.18);
    sound.playLightning();

    const visited = new Set<number>();
    let current: EnemyInstance | null = target;
    let prevX = target.x;
    let prevY = target.y - 45;

    for (let b = 0; b < maxBounces && current; b++) {
      visited.add(current.uid);
      ctx.vfx.addLightning(prevX, prevY, current.x, current.y, '#70ebff');
      ctx.vfx.burst(current.x, current.y, '#70ebff', 9, 100, 3.5);
      current.stunTimer = Math.max(current.stunTimer, stun);
      ctx.onDamageEnemy(current, dmg * (b === 0 ? 1 : 0.82), true, undefined, '#7ae8ff');

      prevX = current.x;
      prevY = current.y;

      let nearest: EnemyInstance | null = null;
      let bestDistSq = 240 * 240;
      for (const cand of ctx.enemies) {
        if (cand.hp <= 0 || visited.has(cand.uid)) continue;
        const dx = cand.x - prevX;
        const dy = cand.y - prevY;
        const dSq = dx * dx + dy * dy;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          nearest = cand;
        }
      }
      current = nearest;
    }

    ctx.onReactionTriggered?.('electro');
    ctx.onGainComboEnergy(9);
    return;
  }

  // 3. Water + Fire -> Scalding Steam (True dmg + ArmorBreak)
  if ((status === 'fire' && has('water')) || (status === 'water' && has('fire'))) {
    target.statuses.water = 0;
    target.statuses.fire = 0;
    target.statuses.armorBreak = Math.max(target.statuses.armorBreak, 6.5);
    const dmg = 135 * ctx.reactionDamageMult * ctx.steamBonusMult;

    ctx.vfx.addWave(target.x, target.y, 90, '#e8eef5', 0.35);
    ctx.vfx.burst(target.x, target.y, '#d9ecff', 14, 95, 5, -40);
    ctx.vfx.addText(target.x, target.y - 36, '滚烫蒸汽·破甲!', '#ffe29a', 17);
    ctx.vfx.triggerShake(3.2, 0.18);
    sound.playWater();

    const steamRadSq = 90 * 90;
    for (const e of ctx.enemies) {
      if (e.hp <= 0) continue;
      const dx = e.x - target.x;
      const dy = e.y - target.y;
      if (dx * dx + dy * dy <= steamRadSq) {
        e.statuses.armorBreak = Math.max(e.statuses.armorBreak, 6.5);
        ctx.onDamageEnemy(e, dmg, true, undefined, '#ffe29a');
      }
    }
    ctx.onReactionTriggered?.('steam');
    ctx.onGainComboEnergy(8);
    return;
  }

  // 4. Wind + Lightning -> Storm Vortex (Knockback + Pull)
  if ((status === 'lightning' && has('wind')) || (status === 'wind' && has('lightning'))) {
    target.statuses.wind = 0;
    target.statuses.lightning = 0;
    const dmg = 115 * ctx.reactionDamageMult;

    ctx.vfx.addWave(target.x, target.y, 125, '#a88bff', 0.4);
    ctx.vfx.burst(target.x, target.y, '#b79eff', 16, 120, 4);
    ctx.vfx.addText(target.x, target.y - 36, '雷暴聚怪!', '#c7a4ff', 17);
    ctx.vfx.triggerShake(3.6, 0.2);
    sound.playLightning();

    const vortexRadSq = 130 * 130;
    for (const e of ctx.enemies) {
      if (e.hp <= 0) continue;
      const dx = e.x - target.x;
      const dy = e.y - target.y;
      if (dx * dx + dy * dy <= vortexRadSq) {
        e.x = Math.min(ctx.maxKnockbackX, e.x + (e.isBoss ? 32 : 76));
        e.stunTimer = Math.max(e.stunTimer, 0.7);
        ctx.onDamageEnemy(e, dmg, true, undefined, '#c7a4ff');
      }
    }
    ctx.onReactionTriggered?.('vortex');
    ctx.onGainComboEnergy(8);
    return;
  }

  // No reaction: apply/refresh status
  target.statuses[status] = Math.max(target.statuses[status], duration);
}
