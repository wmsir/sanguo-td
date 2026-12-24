import { getBuildingTierSpec } from '../data/buildings';
import { COMBO_DEFS } from '../data/combos';
import { HERO_DEFS } from '../data/heroes';
import { CELL_H, CELL_W, GameEngine, GRID_X, GRID_Y, STAGE_H } from '../engine/game';
import { getBossChargeSkillSpec } from '../engine/systems/bossMechanics';
import { getLocale, t } from '../i18n';
import { ensureRoundRectPolyfill } from '../platform/canvasPolyfill';
import type { EnemyKind } from '../types';
import { AssetKey, assets } from './assets';

export interface BossChargeTelegraphTarget {
  x: number;
  y: number;
  kind?: EnemyKind;
  bossChargeTimer?: number;
  bossChargeMax?: number;
  bossChargeSkillName?: string;
}

export interface SpecialistTelegraphEnemy {
  x: number;
  y: number;
  hp: number;
  kind: EnemyKind;
  stunTimer: number;
  facing?: 1 | -1;
  bannerBuffed?: boolean;
  sapperDefused?: boolean;
  statuses: {
    armorBreak: number;
    water: number;
  };
}

/**
 * Renders the live placement ghost preview for hovered tiles, including:
 * - Carved non-playable barrier callouts
 * - Firing range circles & support aura coverage highlights
 * - Live Hero Synergy Arcs (`COMBO_DEFS`) & complementary elemental reaction hints
 * - High-ground, mountain peak, oil-grass, water, and cavalry-plain tactical callouts
 */
export function drawPlacementPreview(ctx: CanvasRenderingContext2D, game: GameEngine, time: number): void {
  if (!game.selection || !game.hoverCell) return;
  const { row, col } = game.hoverCell;
  const tile = game.tiles[row]?.[col];
  if (!tile) return;

  ensureRoundRectPolyfill(ctx);

  const x = GRID_X + col * CELL_W;
  const y = GRID_Y + row * CELL_H;
  const center = game.cellCenter(row, col);

  // Non-playable carved natural barrier tile (`deep_sea` / `cliff` / `deep_water` / `ravine`): show crisp barrier notice, no ghost unit
  if (tile.playable === false) {
    const voidLabel =
      tile.voidKind === 'deep_sea'
        ? t('hud.voidDeepSea')
        : tile.voidKind === 'deep_water'
        ? '🌊 深水江湾 · 不可建造'
        : tile.voidKind === 'ravine'
        ? '🌲 密林深涧 · 天然屏障'
        : '⛰ 险峻绝壁 · 不可建造';
    ctx.save();
    ctx.fillStyle = 'rgba(20, 10, 10, 0.88)';
    ctx.font = 'bold 10.5px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const bw = ctx.measureText(voidLabel).width + 14;
    const by = Math.max(22, center.y - 10);
    ctx.beginPath();
    ctx.roundRect(center.x - bw * 0.5, by - 10, bw, 20, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 128, 92, 0.88)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = '#ffd9c2';
    ctx.fillText(voidLabel, center.x, by + 0.5);
    ctx.textBaseline = 'alphabetic';
    ctx.restore();
    return;
  }

  const canPlace = game.canPlaceSelectionOnTile(row, col);

  ctx.save();
  ctx.fillStyle = canPlace ? 'rgba(92, 232, 136, 0.22)' : 'rgba(255, 76, 76, 0.28)';
  ctx.fillRect(x + 2, y + 2, CELL_W - 4, CELL_H - 4);
  ctx.strokeStyle = canPlace ? '#6df29c' : '#ff5e5e';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(x + 2, y + 2, CELL_W - 4, CELL_H - 4);

  // Translucent ghost miniature preview on hovered cell
  const previewKey =
    game.selection.kind === 'building'
      ? (`bld_${game.selection.id}` as AssetKey)
      : (`hero_${game.selection.id}` as AssetKey);
  const img = assets.get(previewKey);
  if (img) {
    ctx.globalAlpha = canPlace ? 0.62 : 0.3;
    const aspect = (img.naturalWidth || img.width || 1) / Math.max(1, img.naturalHeight || img.height || 1);
    const h = 84;
    const w = Math.min(92, h * aspect);
    ctx.drawImage(img, center.x - w / 2, center.y + 30 - h, w, h);
    ctx.globalAlpha = 1;
  }

  const isMountain = tile.terrain === 'mountain';
  const isHighland = tile.terrain === 'highland';
  const elevBonus = isMountain ? 2.0 : isHighland ? 1.8 : 0;

  if (canPlace && game.selection.kind === 'hero') {
    const def = HERO_DEFS[game.selection.id];
    const baseRange = def.rangeTiles * CELL_W;
    const rangePx =
      (def.rangeTiles <= 1.8 ? Math.max(baseRange, CELL_H * 1.42) : baseRange) + elevBonus * CELL_W;
    ctx.beginPath();
    ctx.arc(center.x, center.y, rangePx, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 214, 102, 0.05)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 214, 102, 0.58)';
    ctx.lineWidth = 1.65;
    ctx.setLineDash([7, 5]);
    ctx.lineDashOffset = -time * 22;
    ctx.stroke();
    ctx.setLineDash([]);

    // Live Hero Synergy Arcs (`COMBO_DEFS`) + Elemental Reaction Preview
    const hoveredId = game.selection.id;
    const deployedIds = new Set(game.heroes.map((h) => h.defId));
    deployedIds.add(hoveredId);
    let comboBadge: { text: string; color: string } | null = null;
    const linkedPartnerUids = new Set<number>();

    for (const c of COMBO_DEFS) {
      if (!c.heroes.includes(hoveredId)) continue;
      const partners = game.heroes.filter(
        (h) => h.hp > 0 && h.defId !== hoveredId && c.heroes.includes(h.defId)
      );
      if (partners.length === 0) continue;
      const need = c.minCountForFull ?? c.heroes.length;
      const countWithHover = c.heroes.filter((id) => deployedIds.has(id)).length;
      const completes = countWithHover >= need;

      for (const p of partners) {
        if (linkedPartnerUids.has(p.uid)) continue;
        linkedPartnerUids.add(p.uid);
        const midX = (center.x + p.x) * 0.5;
        const midY = Math.min(center.y, p.y) - 34;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(center.x, center.y - 10);
        ctx.quadraticCurveTo(midX, midY, p.x, p.y - 10);
        ctx.strokeStyle = completes ? '#fde047' : c.color;
        ctx.lineWidth = completes ? 2.6 : 1.9;
        ctx.setLineDash([6, 4]);
        ctx.lineDashOffset = -time * 32;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 26, 28, 10, 0, 0, Math.PI * 2);
        ctx.strokeStyle = completes ? '#fde047' : c.color;
        ctx.lineWidth = 2.1;
        ctx.stroke();
        ctx.restore();
      }

      if (!comboBadge || completes) {
        comboBadge = completes
          ? { text: `★ 激活【${c.name}·${c.ultName}】合体技!`, color: '#fde047' }
          : { text: `⚡ 羁绊推进【${c.name} ${countWithHover}/${need}】`, color: c.color };
      }
    }

    // Complementary Elemental Reaction Preview with nearby deployed heroes
    let reactionHint: { text: string; color: string } | null = null;
    const elem = def.element;
    if (elem === 'fire' || elem === 'wind' || elem === 'water' || elem === 'lightning') {
      for (const p of game.heroes) {
        if (p.hp <= 0 || Math.abs(p.row - row) > 1) continue;
        const pe = HERO_DEFS[p.defId].element;
        if ((elem === 'fire' && pe === 'wind') || (elem === 'wind' && pe === 'fire')) {
          reactionHint = { text: '🔥 风火连携·烈焰燎原!', color: '#ff8c3b' };
          break;
        }
        if ((elem === 'water' && pe === 'lightning') || (elem === 'lightning' && pe === 'water')) {
          reactionHint = { text: '⚡ 水雷连携·感电连锁!', color: '#63e6ff' };
          break;
        }
        if ((elem === 'water' && pe === 'fire') || (elem === 'fire' && pe === 'water')) {
          reactionHint = { text: '💨 水火连携·滚烫蒸汽破甲!', color: '#ffe29a' };
          break;
        }
        if ((elem === 'wind' && pe === 'lightning') || (elem === 'lightning' && pe === 'wind')) {
          reactionHint = { text: '🌀 风雷连携·雷暴聚怪!', color: '#c7a4ff' };
          break;
        }
      }
    }

    // Draw stacked tactical preview pills cleanly above hovered hero cell
    const topPills: Array<{ text: string; color: string }> = [];
    if (comboBadge) topPills.push(comboBadge);
    if (reactionHint) topPills.push(reactionHint);
    if (topPills.length > 0) {
      const bob = Math.sin(time * 5.8) * 2.0;
      ctx.font = 'bold 10.5px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let pi = 0; pi < topPills.length; pi++) {
        const pill = topPills[pi];
        const py = Math.max(18, y - 16 - pi * 22 + bob);
        const tw = ctx.measureText(pill.text).width + 14;
        ctx.fillStyle = 'rgba(20, 13, 8, 0.92)';
        ctx.beginPath();
        ctx.roundRect(center.x - tw * 0.5, py - 9, tw, 18, 5);
        ctx.fill();
        ctx.strokeStyle = pill.color;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = pill.color;
        ctx.fillText(pill.text, center.x, py + 0.5);
      }
      ctx.textBaseline = 'alphabetic';
    }
  } else if (canPlace && game.selection.kind === 'building') {
    const bId = game.selection.id;
    const spec = getBuildingTierSpec(bId, 1);

    if (bId === 'arrow_tower' || bId === 'trebuchet') {
      // Exact tower / trebuchet firing range dashed circle (including Highland +1.8 / Mountain +2.0 bonus)
      const baseTiles = bId === 'arrow_tower' ? 4.2 : 6.5;
      const rangePx = (baseTiles + (spec.rangeBonusTiles ?? 0) + elevBonus) * CELL_W;
      ctx.beginPath();
      ctx.arc(center.x, center.y, rangePx, 0, Math.PI * 2);
      ctx.fillStyle = bId === 'trebuchet' ? 'rgba(255, 178, 86, 0.055)' : 'rgba(255, 224, 118, 0.05)';
      ctx.fill();
      ctx.strokeStyle = bId === 'trebuchet' ? 'rgba(255, 188, 92, 0.65)' : 'rgba(255, 224, 118, 0.62)';
      ctx.lineWidth = 1.7;
      ctx.setLineDash([8, 6]);
      ctx.lineDashOffset = -time * 22;
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (bId === 'granary' || bId === 'foundry' || bId === 'barricade') {
      // Support / defense aura radius circle + highlight all neighboring friendly heroes & buildings covered
      const auraTiles =
        bId === 'foundry'
          ? spec.auraRadiusTiles ?? 1.85
          : bId === 'granary'
          ? spec.magnetRadiusTiles ?? spec.auraRadiusTiles ?? 1.65
          : spec.auraRadiusTiles ?? 1.55;
      const auraPx = auraTiles * CELL_W;
      const auraStroke =
        bId === 'foundry'
          ? 'rgba(255, 168, 72, 0.72)'
          : bId === 'granary'
          ? 'rgba(116, 240, 156, 0.7)'
          : 'rgba(112, 214, 255, 0.72)';
      const auraFill =
        bId === 'foundry'
          ? 'rgba(255, 162, 62, 0.08)'
          : bId === 'granary'
          ? 'rgba(104, 232, 146, 0.075)'
          : 'rgba(104, 206, 255, 0.08)';

      ctx.beginPath();
      ctx.arc(center.x, center.y, auraPx, 0, Math.PI * 2);
      ctx.fillStyle = auraFill;
      ctx.fill();
      ctx.strokeStyle = auraStroke;
      ctx.lineWidth = 1.75;
      ctx.setLineDash([7, 5]);
      ctx.lineDashOffset = -time * 20;
      ctx.stroke();
      ctx.setLineDash([]);

      // Gently illuminate friendly heroes & buildings inside aura coverage
      const pulse = 0.65 + 0.35 * Math.sin(time * 6.5);
      for (const h of game.heroes) {
        if (h.hp > 0 && Math.hypot(h.x - center.x, h.y - center.y) <= auraPx) {
          ctx.strokeStyle = auraStroke;
          ctx.globalAlpha = 0.75 * pulse;
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.ellipse(h.x, h.y + 28, 30, 11, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      for (const b of game.buildings) {
        if (b.hp > 0 && Math.hypot(b.x - center.x, b.y - center.y) <= auraPx) {
          ctx.strokeStyle = auraStroke;
          ctx.globalAlpha = 0.68 * pulse;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.ellipse(b.x, b.y + 27, 40, 15, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  // High-Ground / Mountain Peak / Terrain Tactical Affinity Callout
  const getsElevation =
    canPlace &&
    elevBonus > 0 &&
    (game.selection.kind === 'hero' ||
      game.selection.id === 'arrow_tower' ||
      game.selection.id === 'trebuchet');
  let terrainCallout: { label: string; border: string; fg: string } | null = null;
  if (getsElevation) {
    terrainCallout = {
      label: isMountain ? '▲ 险峰制高点 射程+2.0格 伤+20%' : '▲ 制高点 射程+1.8格 伤+20%',
      border: '#ffd666',
      fg: '#fff0a8'
    };
  } else if (canPlace && game.selection.kind === 'hero') {
    const hDef = HERO_DEFS[game.selection.id];
    if (tile.terrain === 'grass_oil' && hDef.element === 'fire') {
      terrainCallout = { label: '🔥 油草地形·火攻+35%可引燃!', border: '#fb923c', fg: '#ffedd5' };
    } else if (tile.terrain === 'water' && (hDef.element === 'water' || hDef.element === 'lightning')) {
      terrainCallout = { label: '⚡ 水域地形·水雷增伤+30%!', border: '#38bdf8', fg: '#e0f2fe' };
    } else if (tile.terrain === 'water' && !tile.hasBridge && hDef.rangeTiles <= 1.8) {
      terrainCallout = { label: '⚠ 浅滩涉水·建议岸边布阵', border: '#f87171', fg: '#fee2e2' };
    } else if (tile.terrain === 'plain' && (hDef.id === 'zhaoyun' || hDef.id === 'lubu')) {
      terrainCallout = { label: '🐎 开阔平原·铁骑突击+25%!', border: '#fbbf24', fg: '#fef3c7' };
    }
  }
  if (terrainCallout) {
    const bob = Math.sin(time * 5.6) * 2.2;
    const by = Math.min(STAGE_H - 18, y + CELL_H + 12 + bob);
    ctx.font = 'bold 10.5px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(terrainCallout.label).width + 14;
    ctx.fillStyle = 'rgba(28, 18, 6, 0.92)';
    ctx.beginPath();
    ctx.roundRect(center.x - tw * 0.5, by - 9, tw, 18, 5);
    ctx.fill();
    ctx.strokeStyle = terrainCallout.border;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = terrainCallout.fg;
    ctx.fillText(terrainCallout.label, center.x, by + 0.5);
    ctx.textBaseline = 'alphabetic';
  }

  ctx.restore();
}

/**
 * Renders an interruptible Boss signature skill charge telegraph:
 * expanding danger ellipse, converging fill ring, and overhead cast bar.
 */
export function drawBossChargeTelegraph(
  ctx: CanvasRenderingContext2D,
  e: BossChargeTelegraphTarget,
  time: number
): void {
  const rem = e.bossChargeTimer ?? 0;
  const max = Math.max(0.2, e.bossChargeMax ?? 2.4);
  if (rem <= 0) return;

  ensureRoundRectPolyfill(ctx);

  const progress = Math.max(0, Math.min(1, 1 - rem / max));
  const pulse = 0.68 + 0.32 * Math.sin(time * 16);
  const spec = e.kind ? getBossChargeSkillSpec(e.kind) : null;
  const outerR = spec ? spec.radius : 135;
  const accentColor = spec?.color ?? '#ff4d4d';
  const en = getLocale() === 'en-US';

  ctx.save();
  // Expanding ground danger circle telegraphing exact AoE blast zone
  ctx.beginPath();
  ctx.ellipse(e.x, e.y + 18, outerR, outerR * 0.42, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(220, 38, 38, ${(0.08 + progress * 0.14).toFixed(3)})`;
  ctx.fill();
  ctx.strokeStyle = accentColor;
  ctx.globalAlpha = 0.55 + pulse * 0.4;
  ctx.lineWidth = 2.4;
  ctx.setLineDash([8, 5]);
  ctx.lineDashOffset = -time * 42;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  // Inner filling ring converging to outer edge as charge completes
  ctx.beginPath();
  ctx.ellipse(e.x, e.y + 18, outerR * progress, outerR * 0.42 * progress, 0, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(253, 224, 71, ${(0.78 * pulse).toFixed(3)})`;
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Overhead interruptible cast bar
  const barW = 132;
  const barH = 18;
  const bx = e.x - barW * 0.5;
  const by = e.y - 86;
  ctx.fillStyle = 'rgba(32, 8, 8, 0.92)';
  ctx.beginPath();
  ctx.roundRect(bx, by, barW, barH, 5);
  ctx.fill();
  ctx.fillStyle = progress > 0.72 ? '#ef4444' : '#f97316';
  ctx.beginPath();
  ctx.roundRect(bx + 2, by + 2, Math.max(4, (barW - 4) * progress), barH - 4, 3);
  ctx.fill();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(bx, by, barW, barH, 5);
  ctx.stroke();

  ctx.font = 'bold 10px "Microsoft YaHei", sans-serif';
  ctx.fillStyle = '#fffbeb';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = en
    ? `⚠ ${e.bossChargeSkillName ?? spec?.name ?? 'Charge'} · INTERRUPT`
    : `⚠ ${e.bossChargeSkillName ?? spec?.name ?? '蓄力'} · 可打断`;
  ctx.fillText(label, e.x, by + barH * 0.5 + 0.5, barW - 8);
  ctx.textBaseline = 'alphabetic';
  ctx.restore();
}

/**
 * Ground-level tactical telegraphs for v4.0 specialist enemies (drawn beneath unit feet):
 * - `banner_bearer`: 170px pulsing crimson-gold war-drum command aura + expanding ripple
 * - `fire_sapper`: pulsing amber-red detonation warning ring (or aqua defused halo)
 */
export function drawSpecialistEnemyGroundAuras(
  ctx: CanvasRenderingContext2D,
  enemies: readonly SpecialistTelegraphEnemy[],
  time: number,
  isVisible?: (x: number, y: number) => boolean
): void {
  let saved = false;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.hp <= 0) continue;
    if (e.kind !== 'banner_bearer' && e.kind !== 'fire_sapper') continue;
    if (isVisible && !isVisible(e.x, e.y)) continue;

    if (!saved) {
      ctx.save();
      saved = true;
    }

    if (e.kind === 'banner_bearer' && e.stunTimer <= 0) {
      const auraR = 170;
      const pulse = 0.5 + 0.5 * Math.sin(time * 5.2 + i);
      const ripple = (time * 0.65 + i * 0.27) % 1;

      ctx.beginPath();
      ctx.ellipse(e.x, e.y + 16, auraR, auraR * 0.4, 0, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(220, 56, 38, ${(0.045 + pulse * 0.03).toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(251, 191, 36, ${(0.34 + pulse * 0.22).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([7, 5]);
      ctx.lineDashOffset = -time * 24;
      ctx.stroke();
      ctx.setLineDash([]);

      // Expanding war-drum beat wave
      ctx.beginPath();
      ctx.ellipse(
        e.x,
        e.y + 16,
        Math.max(12, auraR * ripple),
        Math.max(5, auraR * 0.4 * ripple),
        0,
        0,
        Math.PI * 2
      );
      ctx.strokeStyle = `rgba(248, 113, 113, ${((1 - ripple) * 0.42).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    } else if (e.kind === 'fire_sapper') {
      const armed = !e.sapperDefused && e.stunTimer <= 0 && e.statuses.water <= 0;
      const pulse = 0.5 + 0.5 * Math.sin(time * 13 + i);
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + 15, armed ? 46 : 30, armed ? 19 : 13, 0, 0, Math.PI * 2);
      if (armed) {
        ctx.fillStyle = `rgba(239, 68, 68, ${(0.1 + pulse * 0.1).toFixed(3)})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(251, 146, 60, ${(0.58 + pulse * 0.36).toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }
  }
  if (saved) ctx.restore();
}

/**
 * Overhead & directional tactical indicators for v4.0 specialist enemies (drawn above sprites):
 * - `shield_guard`: directional front iron-pavise barrier arc (cracks orange when armorBroken!)
 * - `fire_sapper`: sparking live fuse icon (`💣`) vs defused aqua droplet (`💧`)
 * - `bannerBuffed` foes: subtle overhead crimson-gold war-spirit chevrons (`▲`)
 */
export function drawSpecialistEnemyOverlays(
  ctx: CanvasRenderingContext2D,
  enemies: readonly SpecialistTelegraphEnemy[],
  time: number,
  isVisible?: (x: number, y: number) => boolean
): void {
  let saved = false;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.hp <= 0) continue;
    const relevant =
      e.kind === 'shield_guard' ||
      e.kind === 'fire_sapper' ||
      (e.bannerBuffed && e.kind !== 'banner_bearer');
    if (!relevant) continue;
    if (isVisible && !isVisible(e.x, e.y)) continue;

    if (!saved) {
      ctx.save();
      saved = true;
    }

    if (e.kind === 'shield_guard') {
      const broken = e.statuses.armorBreak > 0;
      const facing = e.facing ?? -1;
      const arcCx = e.x + facing * 14;
      const arcCy = e.y - 8;
      const startAng = facing < 0 ? Math.PI * 0.68 : -Math.PI * 0.32;
      const endAng = facing < 0 ? Math.PI * 1.32 : Math.PI * 0.32;
      ctx.beginPath();
      ctx.arc(arcCx, arcCy, 20, startAng, endAng);
      ctx.strokeStyle = broken
        ? 'rgba(251, 146, 60, 0.78)'
        : `rgba(186, 230, 253, ${(0.62 + 0.25 * Math.sin(time * 7 + i)).toFixed(3)})`;
      ctx.lineWidth = broken ? 2.0 : 3.2;
      ctx.setLineDash(broken ? [4, 4] : []);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (e.kind === 'fire_sapper') {
      const armed = !e.sapperDefused && e.stunTimer <= 0 && e.statuses.water <= 0;
      const bob = Math.sin(time * 12 + i) * 2.2;
      ctx.font = 'bold 13px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (armed) {
        // Sparking danger fuse flare
        ctx.fillStyle = `rgba(254, 240, 138, ${(0.65 + 0.35 * Math.sin(time * 22 + i)).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(e.x + 5, e.y - 49 + bob, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillText('💣', e.x, e.y - 42 + bob);
      } else {
        ctx.fillText('💧', e.x, e.y - 42);
      }
      ctx.textBaseline = 'alphabetic';
    }

    if (e.bannerBuffed && e.kind !== 'banner_bearer') {
      const up = ((time * 14 + i * 3) % 6) - 3;
      ctx.fillStyle = 'rgba(251, 191, 36, 0.85)';
      ctx.beginPath();
      ctx.moveTo(e.x + 15, e.y - 31 - up);
      ctx.lineTo(e.x + 11.5, e.y - 26 - up);
      ctx.lineTo(e.x + 18.5, e.y - 26 - up);
      ctx.closePath();
      ctx.fill();
    }
  }
  if (saved) ctx.restore();
}
