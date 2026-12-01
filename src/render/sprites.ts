import { HERO_DEFS } from '../data/heroes';
import {
  AllyUnit,
  BuildingInstance,
  EnemyInstance,
  GrainOrb,
  HeroInstance,
  StatusEffect,
  TerrainType
} from '../types';
import { AssetKey, assets } from './assets';

/**
 * Draws a directional top-left sunlit contact + cast shadow on the battlefield floor.
 */
function drawGroundShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  footY: number,
  rx: number,
  ry: number,
  opacity = 0.44
): void {
  ctx.save();
  // Elongated angled shadow toward bottom-right (sun from top-left)
  ctx.translate(x + rx * 0.24, footY + 2);
  ctx.rotate(0.14);
  const grad = ctx.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx * 1.15);
  grad.addColorStop(0, `rgba(12, 8, 5, ${opacity})`);
  grad.addColorStop(0.65, `rgba(18, 12, 8, ${opacity * 0.55})`);
  grad.addColorStop(1, 'rgba(18, 12, 8, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 1.15, ry * 1.05, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tight darker contact occlusion shadow directly beneath boots/base
  ctx.fillStyle = `rgba(8, 5, 3, ${opacity * 0.72})`;
  ctx.beginPath();
  ctx.ellipse(-rx * 0.2, -1, rx * 0.65, ry * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draws a wooden floating pontoon raft when a building or hero stands on shallow water.
 */
function drawPontoonRaft(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.save();
  ctx.translate(x, y);
  // Water displacement shadow
  ctx.fillStyle = 'rgba(8, 28, 42, 0.45)';
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 3, -h / 2 + 5, w, h, 5);
  ctx.fill();

  // Weathered timber planks
  ctx.fillStyle = '#5c3f27';
  ctx.strokeStyle = '#2d1c10';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 4);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(30, 18, 10, 0.55)';
  ctx.lineWidth = 1;
  for (let px = -w / 2 + 10; px < w / 2 - 4; px += 10) {
    ctx.beginPath();
    ctx.moveTo(px, -h / 2 + 2);
    ctx.lineTo(px, h / 2 - 2);
    ctx.stroke();
  }
  // Rope bindings
  ctx.fillStyle = '#9b7b4c';
  ctx.fillRect(-w / 2 + 3, -h / 2 + 3, w - 6, 3);
  ctx.fillRect(-w / 2 + 3, h / 2 - 6, w - 6, 3);
  ctx.restore();
}

function drawBottomAnchoredSprite(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  footY: number,
  targetH: number,
  maxW: number,
  scaleX = 1,
  scaleY = 1,
  tilt = 0
): { drawW: number; drawH: number } {
  const aspect = img.naturalWidth / img.naturalHeight;
  let drawH = targetH;
  let drawW = drawH * aspect;
  if (drawW > maxW) {
    drawW = maxW;
    drawH = drawW / aspect;
  }

  ctx.save();
  ctx.translate(cx, footY);
  if (tilt !== 0) ctx.rotate(tilt);
  ctx.scale(scaleX, scaleY);
  ctx.drawImage(img, -drawW / 2, -drawH, drawW, drawH);
  ctx.restore();
  return { drawW, drawH };
}

export function drawHeroSprite(
  ctx: CanvasRenderingContext2D,
  h: HeroInstance,
  time: number,
  isSelected: boolean,
  terrain: TerrainType = 'plain'
): void {
  const def = HERO_DEFS[h.defId];
  const footY = h.y + 30;

  if (terrain === 'water') {
    drawPontoonRaft(ctx, h.x, footY - 3, 66, 22);
  }

  // Ground shadow
  drawGroundShadow(ctx, h.x, footY, 26, 10, 0.48);

  ctx.save();
  // Selection golden tactical ring
  if (isSelected) {
    ctx.beginPath();
    ctx.ellipse(h.x, footY - 2, 34, 13, 0, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }

  // Stance tactical ground emblem (Guard = Sapphire Shield Ring, Assault = Crimson War Ring)
  ctx.beginPath();
  ctx.ellipse(h.x, footY - 2, 28, 10.5, 0, 0, Math.PI * 2);
  const ringGrad = ctx.createRadialGradient(h.x, footY - 2, 4, h.x, footY - 2, 30);
  if (h.stance === 'guard') {
    ringGrad.addColorStop(0, 'rgba(65, 175, 255, 0.05)');
    ringGrad.addColorStop(0.75, 'rgba(65, 175, 255, 0.28)');
    ringGrad.addColorStop(1, 'rgba(130, 215, 255, 0.65)');
    ctx.strokeStyle = 'rgba(116, 208, 255, 0.85)';
  } else {
    ringGrad.addColorStop(0, 'rgba(255, 72, 66, 0.06)');
    ringGrad.addColorStop(0.75, 'rgba(255, 84, 58, 0.3)');
    ringGrad.addColorStop(1, 'rgba(255, 168, 76, 0.72)');
    ctx.strokeStyle = 'rgba(255, 110, 82, 0.9)';
  }
  ctx.fillStyle = ringGrad;
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Ready-to-ult pulsing golden halo
  if (h.rage >= 100) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.45 + 0.35 * Math.sin(time * 7);
    const g = ctx.createRadialGradient(h.x, h.y, 6, h.x, h.y, 44);
    g.addColorStop(0, `rgba(255, 214, 102, ${pulse * 0.45})`);
    g.addColorStop(1, 'rgba(255, 180, 60, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(h.x, h.y, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Invulnerability golden barrier dome
  if (h.invulnTimer > 0) {
    ctx.beginPath();
    ctx.arc(h.x, h.y - 6, 38, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 224, 118, 0.88)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  ctx.restore();

  // Lively breathing + assault stride + skill surge animation
  const breath = Math.sin(time * (h.stance === 'assault' ? 7.5 : 3.2) + h.uid);
  const scaleY = 1 + breath * 0.022;
  const scaleX = 1 - breath * 0.012;
  const lungeX = h.skillAnimTimer > 0 ? Math.sin(h.skillAnimTimer * 18) * 6 : 0;
  const tilt = h.stance === 'assault' ? 0.045 + breath * 0.03 : breath * 0.012;

  const spriteKey = `hero_${h.defId}` as AssetKey;
  const img = assets.get(spriteKey);

  if (img) {
    // Zhao Yun Silver-Dragon dash phantom afterimages during 七进七出
    if (h.dashTimer > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let g = 1; g <= 3; g++) {
        ctx.globalAlpha = 0.42 - g * 0.1;
        drawBottomAnchoredSprite(ctx, img, h.x - g * 24, footY - 2, 88, 96, 1.05, 0.96, 0.08);
      }
      const beam = ctx.createLinearGradient(h.x - 90, h.y, h.x + 180, h.y);
      beam.addColorStop(0, 'rgba(120, 220, 255, 0)');
      beam.addColorStop(0.5, 'rgba(180, 242, 255, 0.55)');
      beam.addColorStop(1, 'rgba(120, 220, 255, 0)');
      ctx.globalAlpha = 0.8;
      ctx.fillStyle = beam;
      ctx.fillRect(h.x - 90, h.y - 16, 270, 32);
      ctx.restore();
    }

    drawBottomAnchoredSprite(
      ctx,
      img,
      h.x + lungeX,
      footY - (h.stance === 'assault' ? Math.abs(breath) * 2.5 : 0),
      88,
      96,
      scaleX,
      scaleY,
      tilt
    );

    // Hit flash rim glow (cheap & fast without ctx.filter)
    if (h.hitFlash > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const fg = ctx.createRadialGradient(h.x, h.y - 6, 4, h.x, h.y - 6, 36);
      fg.addColorStop(0, 'rgba(255, 160, 120, 0.55)');
      fg.addColorStop(1, 'rgba(255, 80, 60, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(h.x, h.y - 6, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else {
    // Graceful fallback while image loads
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.arc(h.x, h.y, 20, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sculpted Hero HP & Rage Bar + Nameplate
  const barW = 54;
  const bx = h.x - barW / 2;
  const by = footY - 94;

  // Name badge pill
  ctx.save();
  ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  const label = `${def.name}·${h.stance === 'guard' ? '守' : '攻'}`;
  const tw = ctx.measureText(label).width + 10;
  ctx.fillStyle = 'rgba(18, 12, 8, 0.82)';
  ctx.beginPath();
  ctx.roundRect(h.x - tw / 2, by - 16, tw, 14, 4);
  ctx.fill();
  ctx.strokeStyle = h.stance === 'guard' ? 'rgba(116, 208, 255, 0.7)' : 'rgba(255, 124, 92, 0.8)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = h.stance === 'guard' ? '#b8e8ff' : '#ffd2b8';
  ctx.fillText(label, h.x, by - 5.5);

  // Bronze-framed HP & Rage bar
  ctx.fillStyle = 'rgba(12, 8, 6, 0.88)';
  ctx.fillRect(bx - 1, by, barW + 2, 10);
  ctx.strokeStyle = '#9c7840';
  ctx.lineWidth = 1;
  ctx.strokeRect(bx - 1, by, barW + 2, 10);

  const hpPct = Math.max(0, h.hp / h.maxHp);
  const hpGrad = ctx.createLinearGradient(bx, by, bx + barW, by);
  hpGrad.addColorStop(0, '#2bb669');
  hpGrad.addColorStop(1, '#6bf09d');
  ctx.fillStyle = hpGrad;
  ctx.fillRect(bx, by + 1, barW * hpPct, 4.5);

  ctx.fillStyle = h.rage >= 100 ? '#fff099' : '#e89d2b';
  ctx.fillRect(bx, by + 6.5, barW * (h.rage / 100), 2.5);

  // Ready-to-cast floating golden skill seal directly on battlefield
  if (h.rage >= 100) {
    const bobY = by - 26 + Math.sin(time * 8 + h.uid) * 2.5;
    ctx.fillStyle = '#c23529';
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(h.x + tw / 2 + 7, bobY + 12, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff8d6';
    ctx.font = 'bold 10px "Microsoft YaHei", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('技', h.x + tw / 2 + 7, bobY + 12.5);
    ctx.textBaseline = 'alphabetic';
  }
  ctx.restore();
}

export function drawBuildingSprite(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
  isSelected: boolean,
  time: number,
  terrain: TerrainType = 'plain'
): void {
  const footY = b.y + 30;

  if (terrain === 'water') {
    drawPontoonRaft(ctx, b.x, footY - 4, 80, 26);
  }

  // Ground shadow
  drawGroundShadow(ctx, b.x, footY, 38, 14, 0.48);

  ctx.save();
  // Foundry Lv2+ Forge Aura ring
  if (b.defId === 'foundry' && b.level >= 2) {
    ctx.beginPath();
    ctx.ellipse(b.x, footY - 4, 46, 17, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 168, 76, 0.38)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Upgraded Lv2/Lv3 stone/gold foundation plinth
  if (b.level >= 2) {
    ctx.fillStyle = b.level === 3 ? 'rgba(218, 165, 55, 0.28)' : 'rgba(155, 130, 95, 0.25)';
    ctx.strokeStyle = b.level === 3 ? 'rgba(255, 214, 102, 0.85)' : 'rgba(205, 178, 128, 0.65)';
    ctx.lineWidth = b.level === 3 ? 2 : 1.4;
    ctx.beginPath();
    ctx.ellipse(b.x, footY - 4, 38, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (isSelected) {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(b.x - 42, b.y - 38, 84, 74, 8);
    ctx.stroke();
  }
  ctx.restore();

  const img = assets.get(`bld_${b.defId}` as AssetKey);
  if (img) {
    const scaleBoost = b.level === 3 ? 1.07 : b.level === 2 ? 1.03 : 1;
    drawBottomAnchoredSprite(
      ctx,
      img,
      b.x,
      footY,
      86 * scaleBoost,
      96 * scaleBoost,
      1,
      1,
      0
    );

    // Subtle molten glow for Foundry forge hearth
    if (b.defId === 'foundry') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glow = 0.22 + 0.1 * Math.sin(time * 9 + b.uid);
      const fg = ctx.createRadialGradient(b.x, b.y + 4, 2, b.x, b.y + 4, 26);
      fg.addColorStop(0, `rgba(255, 140, 40, ${glow})`);
      fg.addColorStop(1, 'rgba(255, 80, 10, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(b.x, b.y + 4, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (b.hitFlash > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const fg = ctx.createRadialGradient(b.x, b.y, 4, b.x, b.y, 38);
      fg.addColorStop(0, 'rgba(255, 190, 150, 0.5)');
      fg.addColorStop(1, 'rgba(255, 90, 50, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Damage smoke plume if damaged below 65%
  if (b.hp < b.maxHp * 0.65) {
    ctx.save();
    const smokePhase = (time * 1.4 + b.uid) % 1;
    ctx.fillStyle = `rgba(35, 30, 28, ${(1 - smokePhase) * 0.45})`;
    ctx.beginPath();
    ctx.arc(b.x + Math.sin(time * 3 + b.uid) * 6, b.y - 14 - smokePhase * 28, 7 + smokePhase * 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Level Gold Stars
  ctx.save();
  for (let l = 0; l < b.level; l++) {
    const sx = b.x - ((b.level - 1) * 11) / 2 + l * 11;
    const sy = footY + 3;
    ctx.fillStyle = '#24180d';
    ctx.beginPath();
    ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(sx, sy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // HP Bar when damaged
  if (b.hp < b.maxHp) {
    const bw = 50;
    ctx.fillStyle = 'rgba(12, 8, 6, 0.85)';
    ctx.fillRect(b.x - bw / 2 - 1, b.y - 46, bw + 2, 6);
    ctx.fillStyle = '#4ad67f';
    ctx.fillRect(b.x - bw / 2, b.y - 45, bw * Math.max(0, b.hp / b.maxHp), 4);
  }
}

export function drawAllySprite(ctx: CanvasRenderingContext2D, a: AllyUnit, time: number): void {
  const footY = a.y + 18;
  drawGroundShadow(ctx, a.x, footY, a.kind === 'cavalry' ? 24 : 15, 7, 0.4);

  const stride = Math.sin(time * (a.kind === 'cavalry' ? 12 : 9) + a.uid);
  const img = assets.get(`ally_${a.kind}` as AssetKey);
  if (img) {
    const h = a.kind === 'cavalry' ? 74 : a.kind === 'elite' ? 62 : 56;
    drawBottomAnchoredSprite(
      ctx,
      img,
      a.x,
      footY - Math.abs(stride) * (a.kind === 'cavalry' ? 3.5 : 2),
      h,
      h * 1.25,
      1,
      1 + stride * 0.02,
      stride * 0.045
    );
  }

  if (a.hp < a.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.78)';
    ctx.fillRect(a.x - 16, footY - 64, 32, 4.5);
    ctx.fillStyle = '#56e38f';
    ctx.fillRect(a.x - 15.5, footY - 63.5, 31 * Math.max(0, a.hp / a.maxHp), 3.5);
  }
}

export function drawEnemySprite(ctx: CanvasRenderingContext2D, e: EnemyInstance, time: number): void {
  const isShip = e.kind === 'boss_caocao_ship';
  const footY = e.y + (e.isBoss ? 32 : e.kind === 'ram' ? 26 : 20);
  const shadowRx = isShip ? 52 : e.isBoss ? 32 : e.kind === 'ram' ? 36 : e.kind === 'cavalry' ? 26 : 16;
  drawGroundShadow(ctx, e.x, footY, shadowRx, shadowRx * 0.36, 0.48);

  // Boss sinister crimson warlord ring
  if (e.isBoss) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(e.x, footY - 2, shadowRx * 1.05, shadowRx * 0.36, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 68, 88, 0.85)';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();
  }

  const stride = e.stunTimer > 0 ? 0 : Math.sin(time * (e.kind === 'cavalry' ? 12 : 7.5) + e.uid);
  const assetKey = (e.isBoss ? e.kind : `enemy_${e.kind}`) as AssetKey;
  const img = assets.get(assetKey);

  let spriteH = 60;
  let maxW = 74;
  if (isShip) {
    spriteH = 128;
    maxW = 148;
  } else if (e.isBoss) {
    spriteH = 104;
    maxW = 112;
  } else if (e.kind === 'ram') {
    spriteH = 74;
    maxW = 98;
  } else if (e.kind === 'cavalry') {
    spriteH = 74;
    maxW = 88;
  }

  if (img) {
    drawBottomAnchoredSprite(
      ctx,
      img,
      e.x,
      footY - (isShip || e.kind === 'ram' ? 0 : Math.abs(stride) * 2.5),
      spriteH,
      maxW,
      1,
      1 + stride * 0.018,
      isShip || e.kind === 'ram' ? stride * 0.012 : -stride * 0.04
    );

    if (e.hitFlash > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const r = e.isBoss ? 48 : 28;
      const fg = ctx.createRadialGradient(e.x, e.y - 8, 2, e.x, e.y - 8, r);
      fg.addColorStop(0, 'rgba(255, 220, 180, 0.6)');
      fg.addColorStop(1, 'rgba(255, 90, 60, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(e.x, e.y - 8, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Elemental body visual cues (Burning flames / Electric crackle / Frost mist)
  if (e.statuses.fire > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const flicker = 0.4 + 0.3 * Math.sin(time * 22 + e.uid);
    const fg = ctx.createRadialGradient(e.x, e.y - 6, 3, e.x, e.y - 6, 26);
    fg.addColorStop(0, `rgba(255, 160, 40, ${flicker})`);
    fg.addColorStop(1, 'rgba(255, 60, 10, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(e.x, e.y - 6, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (e.stunTimer > 0) {
    ctx.save();
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe066';
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.lineWidth = 2.5;
    ctx.strokeText('⚡眩晕', e.x, footY - spriteH - 18);
    ctx.fillText('⚡眩晕', e.x, footY - spriteH - 18);
    ctx.restore();
  }

  // HP Bar & Status Runes
  const bw = e.isBoss ? 72 : 40;
  const by = footY - spriteH - 4;
  ctx.fillStyle = 'rgba(10, 6, 6, 0.86)';
  ctx.fillRect(e.x - bw / 2 - 1, by - 1, bw + 2, e.isBoss ? 8 : 5.5);
  ctx.fillStyle = e.isBoss ? '#ff3b5c' : '#e84848';
  ctx.fillRect(e.x - bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), e.isBoss ? 6 : 3.5);

  if (e.isBoss) {
    ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.9)';
    ctx.lineWidth = 3;
    ctx.strokeText(e.name, e.x, by - 5);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(e.name, e.x, by - 5);
  }

  const badges: Array<{ key: StatusEffect; text: string; bg: string }> = [
    { key: 'wind', text: '风', bg: '#5ad2f4' },
    { key: 'fire', text: '火', bg: '#ff6d2e' },
    { key: 'water', text: '水', bg: '#3c99ff' },
    { key: 'lightning', text: '雷', bg: '#b47aff' },
    { key: 'armorBreak', text: '破', bg: '#ff4757' }
  ];
  const active = badges.filter((b) => e.statuses[b.key] > 0);
  if (active.length > 0) {
    const startX = e.x - ((active.length - 1) * 15) / 2;
    active.forEach((b, idx) => {
      const bx = startX + idx * 15;
      const byBadge = by - (e.isBoss ? 22 : 11);
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.beginPath();
      ctx.arc(bx, byBadge, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = b.bg;
      ctx.beginPath();
      ctx.arc(bx, byBadge, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#100c08';
      ctx.font = 'bold 8.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.text, bx, byBadge + 0.5);
    });
    ctx.textBaseline = 'alphabetic';
  }
}

export function drawGrainOrb(ctx: CanvasRenderingContext2D, orb: GrainOrb, time: number): void {
  const pulse = 1 + Math.sin(time * 6 + orb.uid) * 0.09;
  ctx.save();
  ctx.translate(orb.x, orb.y);
  ctx.scale(pulse, pulse);

  // Additive sunlit golden glow
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(0, 0, 3, 0, 0, 26);
  g.addColorStop(0, 'rgba(255, 224, 110, 0.72)');
  g.addColorStop(1, 'rgba(255, 180, 40, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Realistic tied burlap grain sack icon
  ctx.fillStyle = '#c89948';
  ctx.strokeStyle = '#5c3c10';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, 2, 12, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Tied neck & golden grain top
  ctx.fillStyle = '#a8762c';
  ctx.beginPath();
  ctx.moveTo(-6, -7);
  ctx.lineTo(6, -7);
  ctx.lineTo(4, -12);
  ctx.lineTo(-4, -12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-5, -6);
  ctx.lineTo(5, -6);
  ctx.stroke();

  ctx.fillStyle = '#fff3c4';
  ctx.font = 'bold 10px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('粮', 0, 3);
  ctx.restore();
}
