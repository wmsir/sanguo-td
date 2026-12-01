import { HERO_DEFS } from '../data/heroes';
import {
  AllyUnit,
  BuildingInstance,
  EnemyInstance,
  GrainOrb,
  HeroDef,
  HeroInstance,
  StatusEffect,
  TerrainType
} from '../types';
import {
  CavalryRenderParams,
  drawAnimatedCavalry,
  drawCavalryDashAfterimage
} from './animatedCavalry';
import {
  computeTrebuchetMotion,
  drawAnimatedSiegeRam,
  drawArticulatedHumanoid,
  drawHeroAttackWeaponOverlay,
  drawTrebuchetMechanicalOverlay,
  LegArmorPalette
} from './animatedUnits';
import { AssetKey, assets } from './assets';

export { drawAnimatedCavalry, drawCavalryDashAfterimage };
export type { CavalryRenderParams };

const LEG_PALETTES: Record<
  'ally_footman' | 'ally_elite' | 'enemy_infantry' | 'enemy_archer' | 'boss_huaxiong' | 'boss_xiahoudun' | 'boss_caoren',
  LegArmorPalette
> = {
  ally_footman: {
    thighLit: '#544a42',
    thighMid: '#37302a',
    thighDark: '#1d1815',
    greaveLit: '#6c563f',
    greaveMid: '#483726',
    greaveDark: '#261c13',
    kneeAccent: '#8e714c',
    bootLit: '#59422e',
    bootDark: '#241910'
  },
  ally_elite: {
    thighLit: '#2c5c3e',
    thighMid: '#1a3a26',
    thighDark: '#0f2216',
    greaveLit: '#c2cbd4',
    greaveMid: '#7c8691',
    greaveDark: '#3c434c',
    kneeAccent: '#d9b566',
    bootLit: '#4c382a',
    bootDark: '#221811'
  },
  enemy_infantry: {
    thighLit: '#464a5e',
    thighMid: '#2c2f3e',
    thighDark: '#171923',
    greaveLit: '#7d8390',
    greaveMid: '#4a4e59',
    greaveDark: '#23262e',
    kneeAccent: '#8e95a3',
    bootLit: '#3a3430',
    bootDark: '#181513'
  },
  enemy_archer: {
    thighLit: '#4a3d5e',
    thighMid: '#2f263d',
    thighDark: '#191423',
    greaveLit: '#757b88',
    greaveMid: '#494d58',
    greaveDark: '#23262d',
    kneeAccent: '#877656',
    bootLit: '#5c402a',
    bootDark: '#261910'
  },
  boss_huaxiong: {
    thighLit: '#54352c',
    thighMid: '#36201a',
    thighDark: '#1c100d',
    greaveLit: '#7d6c58',
    greaveMid: '#4b4034',
    greaveDark: '#221c17',
    kneeAccent: '#b08c54',
    bootLit: '#4a382b',
    bootDark: '#1d1510'
  },
  boss_xiahoudun: {
    thighLit: '#3c3638',
    thighMid: '#242022',
    thighDark: '#131113',
    greaveLit: '#787e8a',
    greaveMid: '#444852',
    greaveDark: '#1e2026',
    kneeAccent: '#a28252',
    bootLit: '#3c322c',
    bootDark: '#181412'
  },
  boss_caoren: {
    thighLit: '#612529',
    thighMid: '#3d1619',
    thighDark: '#210b0d',
    greaveLit: '#9e8452',
    greaveMid: '#594b34',
    greaveDark: '#292218',
    kneeAccent: '#d4af5e',
    bootLit: '#4b3b2c',
    bootDark: '#1f1812'
  }
};

export interface HeroGearVisual {
  rarity: 'rare' | 'epic' | 'legendary';
  auraColor: string;
  count: number;
}

// ---------------------------------------------------------------------------
// Per-UID Movement & Gait Tracker (stateless API, zero allocations per frame)
// ---------------------------------------------------------------------------

interface FootMotionTrack {
  lastX: number;
  lastY: number;
  lastTime: number;
  smoothSpeed: number;
  stridePhase: number;
  moveAmp: number;
}

const footMotionMap = new Map<number, FootMotionTrack>();
let lastFootPruneTime = 0;

function sampleFootMotion(
  uid: number,
  x: number,
  y: number,
  time: number,
  explicitMoving: boolean | undefined,
  isStunned: boolean,
  baseRate: number
): FootMotionTrack {
  let track = footMotionMap.get(uid);
  if (!track) {
    track = {
      lastX: x,
      lastY: y,
      lastTime: time,
      smoothSpeed: explicitMoving === false ? 0 : 40,
      stridePhase: (uid * 2.13) % (Math.PI * 2),
      moveAmp: explicitMoving === false ? 0 : 1
    };
    footMotionMap.set(uid, track);
    return track;
  }

  const rawDt = time - track.lastTime;
  if (rawDt <= 0.0001) return track;

  const dt = Math.min(0.06, rawDt);
  if (rawDt > 0.35) {
    track.lastX = x;
    track.lastY = y;
    track.lastTime = time;
    return track;
  }

  const dist = Math.hypot(x - track.lastX, y - track.lastY);
  const instSpeed = dist / dt;
  track.smoothSpeed += (instSpeed - track.smoothSpeed) * Math.min(1, dt * 11);

  const moving = !isStunned && (explicitMoving !== undefined ? explicitMoving : track.smoothSpeed > 6);
  const targetAmp = moving ? 1 : 0;
  track.moveAmp += (targetAmp - track.moveAmp) * Math.min(1, dt * 10);

  if (moving) {
    const cadence = baseRate + Math.min(4.5, track.smoothSpeed * 0.05);
    track.stridePhase += dt * cadence;
  }

  track.lastX = x;
  track.lastY = y;
  track.lastTime = time;

  if (footMotionMap.size > 220 && time - lastFootPruneTime > 4) {
    lastFootPruneTime = time;
    for (const [k, v] of footMotionMap) {
      if (time - v.lastTime > 6) footMotionMap.delete(k);
    }
  }

  return track;
}

interface AttackAnimState {
  lungeX: number;
  tilt: number;
  scaleX: number;
  scaleY: number;
  strikeGlow: number; // 0..1 right at weapon impact peak
}

/**
 * Computes tactile anticipation + strike lunge + elastic recovery from attackTimer.
 * Works cleanly with game.ts: attackTimer resets to attackInterval ONLY when an attack fires.
 */
function computeAttackMotion(
  attackTimer: number,
  attackInterval: number,
  facing: 1 | -1,
  isEngaged: boolean,
  style: 'melee' | 'crossbow' | 'caster' | 'hero_melee'
): AttackAnimState {
  const elapsed = attackInterval - attackTimer;

  if (style === 'crossbow') {
    if (elapsed >= 0 && elapsed < 0.22) {
      const t = elapsed / 0.22;
      const kick = Math.sin(Math.pow(t, 0.5) * Math.PI);
      return {
        lungeX: -facing * kick * 3.8,
        tilt: -facing * kick * 0.065,
        scaleX: 1 - kick * 0.035,
        scaleY: 1 + kick * 0.025,
        strikeGlow: t < 0.45 ? 1 - t / 0.45 : 0
      };
    }
    return { lungeX: 0, tilt: 0, scaleX: 1, scaleY: 1, strikeGlow: 0 };
  }

  if (style === 'caster') {
    if (elapsed >= 0 && elapsed < 0.28) {
      const t = elapsed / 0.28;
      const pulse = Math.sin(Math.pow(t, 0.55) * Math.PI);
      return {
        lungeX: facing * pulse * 3.5,
        tilt: -facing * pulse * 0.065,
        scaleX: 1 - pulse * 0.02,
        scaleY: 1 + pulse * 0.04,
        strikeGlow: pulse
      };
    }
    return { lungeX: 0, tilt: 0, scaleX: 1, scaleY: 1, strikeGlow: 0 };
  }

  // Melee / Hero melee: snappy forward thrust + follow-through
  const dur = style === 'hero_melee' ? 0.28 : 0.25;
  if (elapsed >= 0 && elapsed < dur) {
    const t = elapsed / dur;
    const punch = Math.sin(Math.pow(t, 0.52) * Math.PI);
    const amp = style === 'hero_melee' ? 8.5 : 7.2;
    return {
      lungeX: facing * punch * amp,
      tilt: facing * punch * (style === 'hero_melee' ? 0.115 : 0.105),
      scaleX: 1 + punch * 0.065,
      scaleY: 1 - punch * 0.042,
      strikeGlow: t < 0.5 ? Math.sin((t / 0.5) * Math.PI) : 0
    };
  }

  // Subtle coiled wind-up right before strike when engaged in melee
  if (isEngaged && attackTimer > 0 && attackTimer < 0.14) {
    const w = 1 - attackTimer / 0.14;
    const ease = w * w;
    return {
      lungeX: -facing * ease * 2.4,
      tilt: -facing * ease * 0.045,
      scaleX: 1 - ease * 0.025,
      scaleY: 1 + ease * 0.02,
      strikeGlow: 0
    };
  }

  return { lungeX: 0, tilt: 0, scaleX: 1, scaleY: 1, strikeGlow: 0 };
}

// ---------------------------------------------------------------------------
// Shared Ground Shadow, Marching Stride Shadows, Dust Puffs & Pontoon Raft
// ---------------------------------------------------------------------------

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
 * Draws alternating left/right marching boot contact shadows directly under moving foot soldiers.
 */
function drawMarchStrideShadows(
  ctx: CanvasRenderingContext2D,
  x: number,
  footY: number,
  stridePhase: number,
  moveAmp: number,
  spread = 7.5
): void {
  if (moveAmp < 0.12) return;
  const s = Math.sin(stridePhase);
  const c = Math.cos(stridePhase);
  const leftPlant = Math.max(0.25, 0.65 + c * 0.35);
  const rightPlant = Math.max(0.25, 0.65 - c * 0.35);

  ctx.save();
  // Back/leading boot shadow 1
  ctx.fillStyle = `rgba(8, 5, 3, ${0.34 * moveAmp * leftPlant})`;
  ctx.beginPath();
  ctx.ellipse(x + s * spread, footY + 0.8, 5.2, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Opposing boot shadow 2
  ctx.fillStyle = `rgba(8, 5, 3, ${0.34 * moveAmp * rightPlant})`;
  ctx.beginPath();
  ctx.ellipse(x - s * spread, footY + 1.6, 5.2, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draws deterministic soft loess dust puffs kicked up beneath marching infantry boots.
 */
function drawFootDustPuffs(
  ctx: CanvasRenderingContext2D,
  x: number,
  footY: number,
  stridePhase: number,
  facing: 1 | -1,
  moveAmp: number,
  uid: number,
  scale = 1
): void {
  if (moveAmp < 0.2) return;

  ctx.save();
  for (let step = 0; step < 2; step++) {
    const offset = step * Math.PI;
    const raw = ((stridePhase + offset) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const t = raw / (Math.PI * 2);
    if (t > 0.62) continue;

    const u = t / 0.62;
    const jitter = Math.sin(uid * 2.3 + step * 3.7) * 2.2;
    const px = x - facing * (5 + u * 16 * scale) + jitter;
    const py = footY - 1.5 - u * 6.5 * scale;
    const r = (2.4 + u * 6.4) * scale;
    const alpha = Math.pow(1 - u, 1.5) * 0.42 * moveAmp;
    if (alpha < 0.025) continue;

    ctx.globalAlpha = alpha;
    const g = ctx.createRadialGradient(px, py - r * 0.2, r * 0.1, px, py, r);
    g.addColorStop(0, 'rgba(208, 180, 140, 0.85)');
    g.addColorStop(1, 'rgba(145, 118, 84, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(px, py, r * 1.25, r * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws a brief subtle metallic weapon glint / thrust slash spark during unit melee strikes.
 */
function drawMeleeThrustGlint(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: 1 | -1,
  intensity: number,
  color = 'rgba(255, 242, 205, 0.75)'
): void {
  if (intensity <= 0.08) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = intensity * 0.72;
  ctx.translate(x + facing * 19, y - 4);
  ctx.scale(facing, 1);

  const grad = ctx.createLinearGradient(-6, 0, 14, 0);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  grad.addColorStop(0.55, color);
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.strokeStyle = grad;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(-4, 0, 14, -0.58, 0.58);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws a wooden floating pontoon raft when a building or hero stands on shallow water.
 */
function drawPontoonRaft(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.save();
  // Water displacement shadow
  ctx.translate(x, y);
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

// ---------------------------------------------------------------------------
// Hero Cape / Banner Accent Shimmer & Zhao Yun Guard Sparks
// ---------------------------------------------------------------------------

/**
 * Draws a delicate shaded cherry-blossom / rose petal used by Diao Chan & charmed enemies.
 */
function drawRosePetal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
  alpha: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  const g = ctx.createRadialGradient(-size * 0.2, -size * 0.2, size * 0.1, 0, 0, size);
  g.addColorStop(0, '#ffe0ef');
  g.addColorStop(0.55, '#ff86b8');
  g.addColorStop(1, '#d94885');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.bezierCurveTo(size * 0.9, -size * 0.7, size * 0.85, size * 0.7, 0, size);
  ctx.bezierCurveTo(-size * 0.85, size * 0.7, -size * 0.9, -size * 0.7, 0, -size);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHeroCapeShimmer(
  ctx: CanvasRenderingContext2D,
  h: HeroInstance,
  def: HeroDef,
  time: number,
  footY: number,
  moveAmp: number
): void {
  const heroId = h.defId as string;
  const isAssault = h.stance === 'assault';
  const windFreq = isAssault ? 6.8 : 3.8;
  const flutter = Math.sin(time * windFreq + h.uid * 1.3);
  const flutter2 = Math.cos(time * (windFreq * 0.8) + h.uid * 2.1);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Two subtle fluttering silk wind-ribbons trailing behind hero shoulders/cape
  for (let i = 0; i < 2; i++) {
    const startX = h.x - 10 - i * 4;
    const startY = footY - 56 + i * 11;
    const len = (20 + i * 7) * (isAssault ? 1.25 : 0.92) + moveAmp * 8;
    const endX = startX - len;
    const endY = startY + 6 + (i === 0 ? flutter : flutter2) * (isAssault ? 5.5 : 3.2);
    const cpX = startX - len * 0.52;
    const cpY = startY - 3 - (i === 0 ? flutter2 : flutter) * 4.0;

    const grad = ctx.createLinearGradient(startX, startY, endX, endY);
    grad.addColorStop(0, def.accentColor);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

    ctx.globalAlpha = (isAssault ? 0.24 : 0.14) + 0.05 * Math.sin(time * 5 + i + h.uid);
    ctx.strokeStyle = grad;
    ctx.lineWidth = i === 0 ? 3.2 : 2.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(cpX, cpY, endX, endY);
    ctx.stroke();
  }

  // Zhao Yun silver-dragon subtle spear aura sparks even while in Guard stance
  if (heroId === 'zhaoyun') {
    for (let s = 0; s < 3; s++) {
      const p = (time * 1.9 + s * 0.33 + h.uid * 0.17) % 1;
      const sx = h.x + 12 + p * 26;
      const sy = footY - 46 - p * 18 + Math.sin(time * 9 + s) * 2.5;
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.65;
      ctx.fillStyle = '#b4ecff';
      ctx.beginPath();
      ctx.arc(sx, sy, 1.8 * (1 - p * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (heroId === 'lubu') {
    // Lu Bu crimson-gold 霸体 unstoppable warlord ember aura
    const pulse = 0.24 + 0.12 * Math.sin(time * 7.5 + h.uid);
    const aura = ctx.createRadialGradient(h.x, footY - 42, 4, h.x, footY - 42, 40);
    aura.addColorStop(0, `rgba(255, 198, 92, ${pulse * 0.65})`);
    aura.addColorStop(0.55, `rgba(235, 58, 36, ${pulse})`);
    aura.addColorStop(1, 'rgba(180, 16, 12, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(h.x, footY - 42, 40, 0, Math.PI * 2);
    ctx.fill();

    for (let s = 0; s < 5; s++) {
      const p = (time * 1.65 + s * 0.2 + h.uid * 0.13) % 1;
      const sx = h.x + Math.sin(time * 4.2 + s * 1.8) * 20;
      const sy = footY - 12 - p * 68;
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.82;
      ctx.fillStyle = s % 2 === 0 ? '#ffd26a' : '#ff5e36';
      ctx.beginPath();
      ctx.arc(sx, sy, 2.0 * (1 - p * 0.45), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (heroId === 'diaochan') {
    // Diao Chan rose-gold silk dance aura + fluttering cherry-blossom petals
    const pulse = 0.16 + 0.08 * Math.sin(time * 4.5 + h.uid);
    const aura = ctx.createRadialGradient(h.x, footY - 44, 4, h.x, footY - 44, 38);
    aura.addColorStop(0, `rgba(255, 178, 214, ${pulse})`);
    aura.addColorStop(1, 'rgba(255, 110, 170, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(h.x, footY - 44, 38, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Foreground-safe delicate rose petals orbiting Diao Chan
  if (heroId === 'diaochan') {
    for (let i = 0; i < 4; i++) {
      const ang = time * 1.9 + i * (Math.PI / 2) + h.uid;
      const px = h.x + Math.cos(ang) * (22 + Math.sin(time * 2.8 + i) * 5);
      const py = footY - 42 + Math.sin(ang * 1.3) * 16;
      const a = 0.48 + 0.34 * Math.sin(time * 3.5 + i);
      drawRosePetal(ctx, px, py, 3.2, ang + time * 1.2, a);
    }
  }
}

/**
 * Draws foreground distinctive weapon shimmer overlays for Huang Zhong (golden bowstring/arrow glint)
 * and Sun Shangxiang (crackling electric chakram sparks) cleanly atop the hero sprite.
 */
function drawHeroForegroundAccent(
  ctx: CanvasRenderingContext2D,
  h: HeroInstance,
  time: number,
  footY: number,
  attackInterval: number
): void {
  const heroId = h.defId as string;

  if (heroId === 'huangzhong') {
    // Golden arrowhead sunlight glint + taut bowstring shimmer intensifying right before snipe release
    const drawCharge = h.attackTimer < 0.35 ? 1 - h.attackTimer / 0.35 : 0;
    const justFired = attackInterval - h.attackTimer >= 0 && attackInterval - h.attackTimer < 0.2;
    const intensity = justFired ? 0.95 : 0.42 + drawCharge * 0.48 + 0.12 * Math.sin(time * 8 + h.uid);
    const tipX = h.x + 31;
    const tipY = footY - 54;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(tipX, tipY, 1, tipX, tipY, 11 + drawCharge * 5);
    g.addColorStop(0, `rgba(255, 250, 198, ${intensity})`);
    g.addColorStop(0.5, `rgba(255, 196, 68, ${intensity * 0.55})`);
    g.addColorStop(1, 'rgba(255, 140, 24, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(tipX, tipY, 11 + drawCharge * 5, 0, Math.PI * 2);
    ctx.fill();

    // Crisp 4-point golden sniper star glint
    ctx.strokeStyle = `rgba(255, 244, 178, ${intensity * 0.85})`;
    ctx.lineWidth = 1.2;
    const arm = 5 + drawCharge * 3.5;
    ctx.beginPath();
    ctx.moveTo(tipX - arm, tipY);
    ctx.lineTo(tipX + arm, tipY);
    ctx.moveTo(tipX, tipY - arm);
    ctx.lineTo(tipX, tipY + arm);
    ctx.stroke();
    ctx.restore();
  } else if (heroId === 'sunshangxiang') {
    // Crackling electric chakram sparks dancing around her twin gilded rings
    const rings = [
      { x: h.x + 23, y: footY - 60, r: 9.5 },
      { x: h.x - 14, y: footY - 34, r: 8.5 }
    ];
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let idx = 0; idx < rings.length; idx++) {
      const ring = rings[idx];
      const baseAng = time * (5.8 + idx * 1.4) + h.uid + idx * 2.1;
      for (let s = 0; s < 2; s++) {
        const a1 = baseAng + s * Math.PI;
        const a2 = a1 + 0.55;
        const x1 = ring.x + Math.cos(a1) * ring.r;
        const y1 = ring.y + Math.sin(a1) * ring.r;
        const x2 = ring.x + Math.cos(a2) * ring.r;
        const y2 = ring.y + Math.sin(a2) * ring.r;
        const mx = (x1 + x2) * 0.5 + Math.sin(time * 26 + s + idx) * 2.4;
        const my = (y1 + y2) * 0.5 + Math.cos(time * 24 + s) * 2.4;

        ctx.strokeStyle = s === 0 ? 'rgba(165, 232, 255, 0.78)' : 'rgba(255, 226, 128, 0.75)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(mx, my);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.fillStyle = 'rgba(235, 248, 255, 0.9)';
        ctx.beginPath();
        ctx.arc(x2, y2, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  } else if (heroId === 'lubu' && h.stance === 'guard') {
    // Crimson-gold glint on Lu Bu's Sky Piercer Halberd crescent blades in Guard stance
    const gx = h.x + 31;
    const gy = footY - 52;
    const flicker = 0.45 + 0.25 * Math.sin(time * 11 + h.uid);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(gx, gy, 1, gx, gy, 12);
    g.addColorStop(0, `rgba(255, 224, 152, ${flicker})`);
    g.addColorStop(0.55, `rgba(255, 86, 38, ${flicker * 0.55})`);
    g.addColorStop(1, 'rgba(200, 24, 16, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(gx, gy, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Building Micro-Animations (Pennants, Chimney Smoke, Trebuchet Arm, Granary Glow)
// ---------------------------------------------------------------------------

/**
 * Draws a realistic rippling cloth war pennant on a building flagpole.
 */
function drawFlutteringPennant(
  ctx: CanvasRenderingContext2D,
  poleX: number,
  poleY: number,
  length: number,
  height: number,
  dir: 1 | -1,
  time: number,
  seed: number,
  primaryDark: string,
  primaryLit: string,
  trimGold: string
): void {
  const segs = 6;
  const topPts: Array<{ x: number; y: number }> = [];
  const botPts: Array<{ x: number; y: number }> = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const wave = Math.sin(time * 6.4 - u * 4.4 + seed) * (1.2 + u * 3.4);
    const droop = u * u * 2.6;
    const px = poleX + dir * u * length;
    const pyTop = poleY + wave + droop;
    const hHere = height * (1 - u * 0.28);
    topPts.push({ x: px, y: pyTop });
    botPts.push({ x: px, y: pyTop + hHere });
  }

  ctx.save();
  // Shaded fabric wave gradient
  const fGrad = ctx.createLinearGradient(poleX, poleY, poleX + dir * length, poleY + height);
  fGrad.addColorStop(0, primaryDark);
  fGrad.addColorStop(0.42, primaryLit);
  fGrad.addColorStop(0.75, primaryDark);
  fGrad.addColorStop(1, primaryLit);
  ctx.fillStyle = fGrad;

  ctx.beginPath();
  ctx.moveTo(topPts[0].x, topPts[0].y);
  for (let i = 1; i <= segs; i++) {
    ctx.lineTo(topPts[i].x, topPts[i].y);
  }
  // Forked Han swallowtail notches at trailing edge
  const tailMidY = (topPts[segs].y + botPts[segs].y) * 0.5;
  ctx.lineTo(topPts[segs].x - dir * length * 0.22, tailMidY);
  for (let i = segs; i >= 0; i--) {
    ctx.lineTo(botPts[i].x, botPts[i].y);
  }
  ctx.closePath();
  ctx.fill();

  // Subtle sunlit gold top hem gleam
  ctx.strokeStyle = trimGold;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(topPts[0].x, topPts[0].y + 0.5);
  for (let i = 1; i <= segs; i++) {
    ctx.lineTo(topPts[i].x, topPts[i].y + 0.5);
  }
  ctx.stroke();

  // Pole finial glint
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = trimGold;
  ctx.beginPath();
  ctx.arc(poleX, poleY - 0.8, 1.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draws gentle curling smoke puffs rising from the Foundry stone chimney + rising forge sparks.
 */
function drawFoundryChimneyAndSparks(
  ctx: CanvasRenderingContext2D,
  chimneyX: number,
  chimneyY: number,
  hearthX: number,
  hearthY: number,
  time: number,
  uid: number,
  level: number
): void {
  ctx.save();
  // 4 staggered soft volumetric smoke puffs drifting gently upward & rightward
  const puffCount = 4;
  for (let i = 0; i < puffCount; i++) {
    const p = ((time * 0.42 + i / puffCount + uid * 0.13) % 1);
    const driftX = p * 16 + Math.sin(time * 1.9 + i * 2.1 + uid) * (2.5 + p * 3.5);
    const riseY = -p * 32;
    const px = chimneyX + driftX;
    const py = chimneyY + riseY;
    const r = 3.8 + p * 9.5;
    const alpha = Math.sin(p * Math.PI) * (0.28 + level * 0.04);

    const g = ctx.createRadialGradient(px - r * 0.2, py - r * 0.2, r * 0.1, px, py, r);
    g.addColorStop(0, `rgba(176, 166, 156, ${alpha})`);
    g.addColorStop(0.55, `rgba(98, 92, 88, ${alpha * 0.62})`);
    g.addColorStop(1, 'rgba(62, 58, 56, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(px, py, r * 1.15, r * 0.88, 0.15, 0, Math.PI * 2);
    ctx.fill();
  }

  // Molten hearth pulsing glow + tiny rising orange forge sparks
  ctx.globalCompositeOperation = 'lighter';
  const glow = 0.24 + 0.12 * Math.sin(time * 9.5 + uid);
  const fg = ctx.createRadialGradient(hearthX, hearthY, 2, hearthX, hearthY, 24);
  fg.addColorStop(0, `rgba(255, 165, 58, ${glow})`);
  fg.addColorStop(1, 'rgba(255, 80, 10, 0)');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.arc(hearthX, hearthY, 24, 0, Math.PI * 2);
  ctx.fill();

  for (let s = 0; s < 3; s++) {
    const p = ((time * 1.35 + s * 0.34 + uid * 0.27) % 1);
    const sx = hearthX + Math.sin(time * 6 + s * 3.1) * 4.5 + p * 6;
    const sy = hearthY - p * 22;
    const alpha = Math.sin(p * Math.PI) * 0.85;
    ctx.fillStyle = `rgba(255, 198, 92, ${alpha})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 1.35 * (1 - p * 0.45), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws flickering flames & embers on the Trebuchet's hanging fireball sling.
 */
function drawTrebuchetFireSling(
  ctx: CanvasRenderingContext2D,
  slingX: number,
  slingY: number,
  time: number,
  uid: number,
  tension: number
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const flicker = 0.65 + 0.35 * Math.sin(time * 18 + uid * 2.1);
  const r = (9 + tension * 3.5) * (0.9 + flicker * 0.16);

  const g = ctx.createRadialGradient(slingX, slingY - 2, 1.5, slingX, slingY - 2, r);
  g.addColorStop(0, `rgba(255, 242, 175, ${0.58 * flicker})`);
  g.addColorStop(0.5, `rgba(255, 132, 34, ${0.42 * flicker})`);
  g.addColorStop(1, 'rgba(255, 60, 10, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(slingX, slingY - 2, r, 0, Math.PI * 2);
  ctx.fill();

  // Rising fireball sparks
  for (let i = 0; i < 3; i++) {
    const p = ((time * 1.85 + i * 0.33 + uid * 0.19) % 1);
    const px = slingX + Math.sin(time * 8 + i * 2.4) * 3.2;
    const py = slingY - 4 - p * 16;
    ctx.fillStyle = `rgba(255, 206, 98, ${Math.sin(p * Math.PI) * 0.82})`;
    ctx.beginPath();
    ctx.arc(px, py, 1.3 * (1 - p * 0.4), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws shimmering golden harvest glow & drifting grain sparkles on the Granary.
 */
function drawGranaryShimmer(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  time: number,
  uid: number,
  actionTimer: number
): void {
  const readyBoost = actionTimer < 1.4 ? 1 + (1.4 - actionTimer) * 0.45 : 1;
  const pulse = (0.22 + 0.11 * Math.sin(time * 4.2 + uid)) * readyBoost;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(gx, gy, 2, gx, gy, 26);
  g.addColorStop(0, `rgba(255, 232, 130, ${Math.min(0.65, pulse)})`);
  g.addColorStop(0.6, `rgba(245, 190, 66, ${Math.min(0.35, pulse * 0.55)})`);
  g.addColorStop(1, 'rgba(240, 175, 45, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(gx, gy, 26, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // Drifting golden harvest motes rising from the grain sacks
  for (let i = 0; i < 4; i++) {
    const p = ((time * 0.72 + i * 0.25 + uid * 0.17) % 1);
    const mx = gx - 11 + i * 7.5 + Math.sin(time * 3.2 + i * 1.9) * 2.5;
    const my = gy - p * 20;
    const a = Math.sin(p * Math.PI) * Math.min(0.9, 0.52 * readyBoost);
    ctx.fillStyle = `rgba(255, 238, 152, ${a})`;
    ctx.beginPath();
    ctx.arc(mx, my, 1.45 * (1 - p * 0.35), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Hero Divine Equipment Cosmetic Auras (Rare / Epic / Legendary)
// ---------------------------------------------------------------------------

/**
 * Draws the ground-plane divine gear rune / crescent / lotus emblem beneath an equipped hero.
 */
function drawHeroGearGroundAura(
  ctx: CanvasRenderingContext2D,
  x: number,
  footY: number,
  uid: number,
  time: number,
  gear: HeroGearVisual,
  isMounted: boolean
): void {
  if (gear.count <= 0) return;
  const rx = isMounted ? 38 : 33;
  const ry = isMounted ? 14 : 12.2;
  const cy = footY - 2;
  const boost = Math.min(1.25, 0.85 + gear.count * 0.14);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  if (gear.rarity === 'rare') {
    // Subtle sapphire-steel rune ring with gliding diamond pips
    const pulse = (0.34 + 0.14 * Math.sin(time * 4.2 + uid)) * boost;
    ctx.strokeStyle = gear.auraColor || '#58b4ff';
    ctx.globalAlpha = pulse;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(x, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    const pips = 6;
    for (let i = 0; i < pips; i++) {
      const a = time * 1.15 + (i * Math.PI * 2) / pips + uid;
      const px = x + Math.cos(a) * rx;
      const py = cy + Math.sin(a) * ry;
      ctx.globalAlpha = 0.52 + 0.25 * Math.sin(time * 5 + i);
      ctx.fillStyle = '#c2e6ff';
      ctx.beginPath();
      ctx.moveTo(px, py - 2.3);
      ctx.lineTo(px + 2.3, py);
      ctx.lineTo(px, py + 2.3);
      ctx.lineTo(px - 2.3, py);
      ctx.closePath();
      ctx.fill();
    }
  } else if (gear.rarity === 'epic') {
    // Violet-gold glowing ground wash + twin rotating crescent wisps
    const pulse = (0.32 + 0.15 * Math.sin(time * 5.2 + uid)) * boost;
    const g = ctx.createRadialGradient(x, cy, 4, x, cy, rx * 1.12);
    g.addColorStop(0, 'rgba(198, 125, 255, 0.04)');
    g.addColorStop(0.68, `rgba(186, 104, 255, ${pulse * 0.65})`);
    g.addColorStop(1, 'rgba(255, 206, 102, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, cy, rx * 1.12, ry * 1.12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Two rotating violet-gold sweeping crescent arcs in 2.5D perspective
    ctx.save();
    ctx.translate(x, cy);
    ctx.scale(1, ry / rx);
    for (let k = 0; k < 2; k++) {
      const start = time * 1.9 + k * Math.PI + uid;
      ctx.strokeStyle = k === 0 ? '#d896ff' : '#ffd166';
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, rx, start, start + 1.25);
      ctx.stroke();

      // Bright leading wisp tip
      const tx = Math.cos(start + 1.25) * rx;
      const ty = Math.sin(start + 1.25) * rx;
      ctx.fillStyle = '#fff2c2';
      ctx.beginPath();
      ctx.arc(tx, ty, 3.0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else {
    // Legendary: Molten imperial-gold sacred 8-petal lotus / dragon emblem flat on ground
    const pulse = (0.42 + 0.18 * Math.sin(time * 5.5 + uid)) * boost;
    const g = ctx.createRadialGradient(x, cy, 4, x, cy, rx * 1.22);
    g.addColorStop(0, `rgba(255, 234, 140, ${pulse * 0.55})`);
    g.addColorStop(0.58, `rgba(255, 174, 48, ${pulse * 0.5})`);
    g.addColorStop(1, 'rgba(255, 110, 20, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, cy, rx * 1.22, ry * 1.22, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(x, cy);
    ctx.scale(1, ry / rx);
    ctx.rotate(time * 0.65 + uid);

    // Outer & inner sacred imperial rings
    ctx.strokeStyle = gear.auraColor || '#ffd166';
    ctx.globalAlpha = 0.78;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#fff0a6';
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, 0, rx * 0.72, 0, Math.PI * 2);
    ctx.stroke();

    // 8 sacred lotus petals / imperial spokes
    const petals = 8;
    for (let i = 0; i < petals; i++) {
      const a = (i * Math.PI * 2) / petals;
      const midR = rx * 0.86;
      const px = Math.cos(a) * midR;
      const py = Math.sin(a) * midR;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(a);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 232, 130, 0.72)' : 'rgba(255, 168, 52, 0.62)';
      ctx.beginPath();
      ctx.moveTo(6.5, 0);
      ctx.quadraticCurveTo(0, 3.8, -5.5, 0);
      ctx.quadraticCurveTo(0, -3.8, 6.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Draws foreground weapon sheen wisps & rising divine ember motes around outfitted heroes.
 */
function drawHeroGearForegroundAura(
  ctx: CanvasRenderingContext2D,
  x: number,
  footY: number,
  uid: number,
  time: number,
  gear: HeroGearVisual
): void {
  if (gear.count <= 0) return;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  if (gear.rarity === 'rare') {
    // Subtle crisp sapphire-steel sparkle near weapon/shoulder
    const p = (time * 1.4 + uid * 0.27) % 1;
    const sx = x + 16 + Math.sin(time * 2.5 + uid) * 6;
    const sy = footY - 46 - p * 18;
    const a = Math.sin(p * Math.PI) * 0.65;
    ctx.fillStyle = `rgba(176, 228, 255, ${a})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 1.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (gear.rarity === 'epic') {
    // Orbiting violet-gold crescent wisps + weapon sheen pulse
    for (let i = 0; i < 3; i++) {
      const ang = time * 2.6 + i * ((Math.PI * 2) / 3) + uid;
      const wx = x + Math.cos(ang) * 24;
      const wy = footY - 42 + Math.sin(ang * 1.3) * 16;
      const a = 0.55 + 0.3 * Math.sin(time * 6 + i);
      ctx.fillStyle = i === 0 ? `rgba(255, 224, 130, ${a})` : `rgba(218, 152, 255, ${a})`;
      ctx.beginPath();
      ctx.arc(wx, wy, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Periodic diagonal weapon sheen glint
    const sheenPhase = (time * 0.9 + uid * 0.31) % 1;
    if (sheenPhase < 0.32) {
      const u = sheenPhase / 0.32;
      const gx = x + 12 + u * 16;
      const gy = footY - 58 + u * 14;
      const a = Math.sin(u * Math.PI) * 0.72;
      const g = ctx.createRadialGradient(gx, gy, 0.8, gx, gy, 10);
      g.addColorStop(0, `rgba(255, 238, 195, ${a})`);
      g.addColorStop(0.5, `rgba(204, 132, 255, ${a * 0.55})`);
      g.addColorStop(1, 'rgba(180, 90, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(gx, gy, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Legendary: Rising molten imperial-gold ember motes + radiant crown shimmer
    const moteCount = Math.min(7, 4 + gear.count);
    for (let i = 0; i < moteCount; i++) {
      const p = (time * 1.15 + i / moteCount + uid * 0.19) % 1;
      const mx = x + Math.sin(time * 2.8 + i * 2.3 + uid) * 24;
      const my = footY - 8 - p * 74;
      const a = Math.sin(p * Math.PI) * 0.88;
      const r = (1.7 + (i % 2) * 0.8) * (1 - p * 0.35);
      ctx.fillStyle = i % 2 === 0 ? `rgba(255, 240, 158, ${a})` : `rgba(255, 174, 52, ${a})`;
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Subtle warm golden aura crown glimmer
    const glowA = 0.22 + 0.12 * Math.sin(time * 6.2 + uid);
    const cg = ctx.createRadialGradient(x, footY - 52, 2, x, footY - 52, 32);
    cg.addColorStop(0, `rgba(255, 232, 136, ${glowA})`);
    cg.addColorStop(1, 'rgba(255, 168, 38, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(x, footY - 52, 32, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Public Sprite Draw Functions (100% compatible with canvasRenderer.ts)
// ---------------------------------------------------------------------------

export function drawHeroSprite(
  ctx: CanvasRenderingContext2D,
  h: HeroInstance,
  time: number,
  isSelected: boolean,
  terrain: TerrainType = 'plain',
  gearVisual?: HeroGearVisual
): void {
  const def = HERO_DEFS[h.defId];
  const heroId = h.defId as string;
  const footY = h.y + 30;
  const isMountedZhaoyun = heroId === 'zhaoyun' && h.stance === 'assault';
  const isMountedLubu = heroId === 'lubu' && h.stance === 'assault';
  const isMountedHero = isMountedZhaoyun || isMountedLubu;

  if (terrain === 'water') {
    drawPontoonRaft(ctx, h.x, footY - 3, isMountedHero ? 78 : 66, 22);
  }

  // Ground shadow
  drawGroundShadow(
    ctx,
    h.x,
    footY,
    isMountedLubu ? 34 : isMountedZhaoyun ? 32 : 26,
    isMountedHero ? 11.5 : 10,
    0.48
  );

  ctx.save();
  // Divine Equipment Ground Emblem (behind stance ring & hero sprite)
  if (gearVisual && gearVisual.count > 0) {
    drawHeroGearGroundAura(ctx, h.x, footY, h.uid, time, gearVisual, isMountedHero);
  }

  // Selection golden tactical ring
  if (isSelected) {
    ctx.beginPath();
    ctx.ellipse(h.x, footY - 2, isMountedHero ? 39 : 34, isMountedHero ? 14.5 : 13, 0, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }

  // Stance tactical ground emblem (Guard = Sapphire Shield Ring, Assault = Crimson War Ring)
  ctx.beginPath();
  ctx.ellipse(h.x, footY - 2, isMountedHero ? 33 : 28, 10.5, 0, 0, Math.PI * 2);
  const ringGrad = ctx.createRadialGradient(h.x, footY - 2, 4, h.x, footY - 2, isMountedHero ? 35 : 30);
  if (h.stance === 'guard') {
    ringGrad.addColorStop(0, 'rgba(65, 175, 255, 0.05)');
    ringGrad.addColorStop(0.75, 'rgba(65, 175, 255, 0.28)');
    ringGrad.addColorStop(1, 'rgba(130, 215, 255, 0.65)');
    ctx.strokeStyle = 'rgba(116, 208, 255, 0.85)';
  } else {
    ringGrad.addColorStop(0, 'rgba(255, 72, 66, 0.06)');
    ringGrad.addColorStop(0.75, 'rgba(255, 84, 58, 0.3)');
    ringGrad.addColorStop(1, 'rgba(255, 168, 76, 0.72)');
    ctx.strokeStyle = isMountedLubu ? 'rgba(255, 182, 76, 0.95)' : 'rgba(255, 110, 82, 0.9)';
  }
  ctx.fillStyle = ringGrad;
  ctx.fill();
  ctx.lineWidth = isMountedLubu ? 2.0 : 1.6;
  ctx.stroke();

  // Lu Bu crimson-gold 霸体 fiery ground aura ring
  if (heroId === 'lubu') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const bp = 0.25 + 0.16 * Math.sin(time * 8 + h.uid);
    const bg = ctx.createRadialGradient(h.x, footY - 4, 5, h.x, footY - 4, 42);
    bg.addColorStop(0, `rgba(255, 198, 92, ${bp * 0.65})`);
    bg.addColorStop(0.6, `rgba(235, 56, 32, ${bp})`);
    bg.addColorStop(1, 'rgba(180, 14, 10, 0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.ellipse(h.x, footY - 4, 42, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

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

  // Route Assault Zhao Yun (白龙驹) & Assault Lu Bu (赤兔马) through articulated galloping cavalry renderer!
  if (isMountedZhaoyun || isMountedLubu) {
    const cavalryParams: CavalryRenderParams = {
      x: h.x,
      y: h.y,
      footY,
      uid: h.uid,
      time,
      theme: isMountedLubu ? 'chitu_mount' : 'zhaoyun_mount',
      speedHint: isMountedLubu ? 122 : 115,
      attackTimer: h.attackTimer,
      attackInterval: def.attackInterval,
      attackAnim: h.attackAnim,
      dashTimer: h.dashTimer,
      skillAnimTimer: h.skillAnimTimer,
      hitFlash: h.hitFlash,
      facing: h.facing,
      scale: isMountedLubu ? 1.15 : 1.12
    };

    if (h.dashTimer > 0) {
      drawCavalryDashAfterimage(ctx, cavalryParams);
    }

    drawAnimatedCavalry(ctx, cavalryParams);
  } else {
    // Standing / Marching Hero Animation with breathing squash/stretch, attack swing recoil & cape shimmer
    const isMeleeHero =
      heroId === 'guanyu' ||
      heroId === 'zhangfei' ||
      heroId === 'liubei' ||
      heroId === 'zhaoyun' ||
      heroId === 'lubu';
    const atkStyle =
      heroId === 'huangzhong'
        ? 'crossbow'
        : isMeleeHero || heroId === 'sunshangxiang'
        ? 'hero_melee'
        : 'caster';
    const footTrack = sampleFootMotion(h.uid, h.x, h.y, time, undefined, false, 8.6);
    const atkMotion = computeAttackMotion(
      h.attackTimer,
      def.attackInterval,
      h.facing,
      h.stance === 'assault',
      atkStyle
    );

    // Advancing footstep shadows & dust puffs for melee heroes walking forward
    if (footTrack.moveAmp > 0.15) {
      drawMarchStrideShadows(ctx, h.x, footY, footTrack.stridePhase, footTrack.moveAmp, 8.5);
      drawFootDustPuffs(ctx, h.x, footY, footTrack.stridePhase, h.facing, footTrack.moveAmp, h.uid, 1.1);
    }

    // Subtle fluttering cape / banner wind shimmer behind shoulders + distinctive hero auras
    drawHeroCapeShimmer(ctx, h, def, time, footY, footTrack.moveAmp);

    // Multi-harmonic lively breathing + assault stride + skill surge + attack swing recoil
    const breath = Math.sin(time * (h.stance === 'assault' ? 6.8 : 3.4) + h.uid);
    const marchBounce =
      footTrack.moveAmp > 0.1 ? Math.abs(Math.sin(footTrack.stridePhase)) * 3.0 * footTrack.moveAmp : 0;
    const scaleY = (1 + breath * 0.024) * atkMotion.scaleY;
    const scaleX = (1 - breath * 0.014) * atkMotion.scaleX;
    const skillLungeX = h.skillAnimTimer > 0 ? Math.sin(h.skillAnimTimer * 18) * 6 : 0;
    const marchTilt = footTrack.moveAmp * Math.cos(footTrack.stridePhase) * 0.036;
    const baseTilt = h.stance === 'assault' ? 0.04 + breath * 0.022 : breath * 0.012;
    const tilt = baseTilt + marchTilt + atkMotion.tilt;

    const spriteKey = `hero_${h.defId}` as AssetKey;
    const img = assets.get(spriteKey);

    if (img) {
      // Zhao Yun Silver-Dragon dash phantom afterimages during 七进七出 (if triggered in Guard stance)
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
        h.x + skillLungeX + atkMotion.lungeX,
        footY - marchBounce - (h.stance === 'assault' ? Math.abs(breath) * 1.8 : 0),
        heroId === 'lubu' ? 96 : 88,
        heroId === 'lubu' ? 104 : 96,
        scaleX,
        scaleY,
        tilt
      );

      // Foreground distinctive weapon shimmer (Huang Zhong bow glint, Sun Shangxiang electric chakrams, Lu Bu halberd)
      drawHeroForegroundAccent(ctx, h, time, footY, def.attackInterval);

      // Bold 3-stage hero weapon swing / thrust / bow-draw / spell-fan overlay across all 12 heroes!
      drawHeroAttackWeaponOverlay(
        ctx,
        heroId,
        h.uid,
        h.x,
        h.y,
        footY,
        h.facing,
        time,
        h.attackTimer,
        def.attackInterval,
        h.attackAnim,
        def.accentColor
      );

      // Subtle weapon swing / spell cast accent glint on attack
      if (atkMotion.strikeGlow > 0.1) {
        drawMeleeThrustGlint(ctx, h.x + atkMotion.lungeX * 0.6, h.y - 8, h.facing, atkMotion.strikeGlow, def.accentColor);
      }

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
  }

  // Foreground divine equipment sheen & ember motes over the hero sprite
  if (gearVisual && gearVisual.count > 0) {
    drawHeroGearForegroundAura(ctx, h.x, footY, h.uid, time, gearVisual);
  }

  // Sculpted Hero HP & Rage Bar + Nameplate
  const barW = 54;
  const bx = h.x - barW / 2;
  const by = footY - (isMountedLubu ? 105 : isMountedZhaoyun ? 98 : heroId === 'lubu' ? 99 : 94);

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
  ctx.strokeStyle =
    gearVisual && gearVisual.count > 0
      ? gearVisual.rarity === 'legendary'
        ? '#ffd166'
        : gearVisual.rarity === 'epic'
        ? '#d48cff'
        : '#6ec4ff'
      : h.stance === 'guard'
      ? 'rgba(116, 208, 255, 0.7)'
      : 'rgba(255, 124, 92, 0.8)';
  ctx.lineWidth = gearVisual && gearVisual.rarity === 'legendary' ? 1.4 : 1;
  ctx.stroke();
  ctx.fillStyle = h.stance === 'guard' ? '#b8e8ff' : '#ffd2b8';
  ctx.fillText(label, h.x, by - 5.5);

  // Subtle divine gear rarity diamond pips on left of nameplate when equipped
  if (gearVisual && gearVisual.count > 0) {
    const pipColor =
      gearVisual.rarity === 'legendary'
        ? '#ffe066'
        : gearVisual.rarity === 'epic'
        ? '#dc99ff'
        : '#76ccff';
    const pips = Math.min(3, gearVisual.count);
    for (let p = 0; p < pips; p++) {
      const px = h.x - tw / 2 - 5 - p * 5.5;
      const py = by - 9;
      ctx.fillStyle = 'rgba(12, 8, 6, 0.88)';
      ctx.beginPath();
      ctx.arc(px, py, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pipColor;
      ctx.beginPath();
      ctx.moveTo(px, py - 2.3);
      ctx.lineTo(px + 2.3, py);
      ctx.lineTo(px, py + 2.3);
      ctx.lineTo(px - 2.3, py);
      ctx.closePath();
      ctx.fill();
    }
  }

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
  } else {
    // Grounded 2.5D isometric-elliptical earthen foundation pad blending building base into loess soil
    ctx.save();
    const padY = footY - 2;
    const outerEarth = ctx.createRadialGradient(b.x, padY, 10, b.x, padY, 47);
    outerEarth.addColorStop(0, 'rgba(62, 44, 27, 0.56)');
    outerEarth.addColorStop(0.58, 'rgba(76, 55, 34, 0.34)');
    outerEarth.addColorStop(1, 'rgba(76, 55, 34, 0)');
    ctx.fillStyle = outerEarth;
    ctx.beginPath();
    ctx.ellipse(b.x, padY, 47, 17.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle sunlit top-left gravel/stone contact rim & bottom-right earth crease
    const rimGrad = ctx.createLinearGradient(b.x - 36, padY - 12, b.x + 36, padY + 12);
    rimGrad.addColorStop(0, 'rgba(206, 178, 134, 0.32)');
    rimGrad.addColorStop(0.5, 'rgba(128, 102, 70, 0.16)');
    rimGrad.addColorStop(1, 'rgba(18, 12, 7, 0.44)');
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(b.x, padY - 0.5, 39, 14.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Deep directional ground contact shadow anchoring structure to battlefield
  drawGroundShadow(ctx, b.x, footY, 40, 14.5, 0.52);

  ctx.save();
  // Foundry Lv2+ Forge Aura ring
  if (b.defId === 'foundry' && b.level >= 2) {
    ctx.beginPath();
    ctx.ellipse(b.x, footY - 3, 46, 17, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 168, 76, 0.38)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Upgraded Lv2/Lv3 stone/gold foundation plinth
  if (b.level >= 2) {
    ctx.fillStyle = b.level === 3 ? 'rgba(218, 165, 55, 0.24)' : 'rgba(155, 130, 95, 0.22)';
    ctx.strokeStyle = b.level === 3 ? 'rgba(255, 214, 102, 0.82)' : 'rgba(205, 178, 128, 0.62)';
    ctx.lineWidth = b.level === 3 ? 1.9 : 1.3;
    ctx.beginPath();
    ctx.ellipse(b.x, footY - 3, 39, 14.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Sleek grounded RTS glowing double-ellipse tactical selection ring beneath building base
  if (isSelected) {
    const selY = footY - 2.5;
    const pulse = 0.72 + 0.28 * Math.sin(time * 6.5);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const selGlow = ctx.createRadialGradient(b.x, selY, 18, b.x, selY, 52);
    selGlow.addColorStop(0, 'rgba(255, 214, 102, 0.03)');
    selGlow.addColorStop(0.76, `rgba(255, 214, 102, ${0.22 * pulse})`);
    selGlow.addColorStop(1, 'rgba(255, 188, 66, 0)');
    ctx.fillStyle = selGlow;
    ctx.beginPath();
    ctx.ellipse(b.x, selY, 52, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Outer tactical gold ground ring
    ctx.strokeStyle = `rgba(255, 214, 102, ${0.78 + 0.2 * pulse})`;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.ellipse(b.x, selY, 47.5, 18.2, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Inner bright champagne companion ring
    ctx.strokeStyle = `rgba(255, 242, 184, ${0.58 + 0.2 * pulse})`;
    ctx.lineWidth = 1.15;
    ctx.setLineDash([7, 5]);
    ctx.lineDashOffset = -time * 14;
    ctx.beginPath();
    ctx.ellipse(b.x, selY, 41.5, 15.6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 4 crisp cardinal RTS ground bracket pips on the outer ellipse
    ctx.fillStyle = '#ffe896';
    for (const [dx, dy] of [
      [-47.5, 0],
      [47.5, 0],
      [0, -18.2],
      [0, 18.2]
    ]) {
      ctx.beginPath();
      ctx.arc(b.x + dx, selY + dy, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  const img = assets.get(`bld_${b.defId}` as AssetKey);
  if (img) {
    const scaleBoost = b.level === 3 ? 1.07 : b.level === 2 ? 1.03 : 1;

    // Subtle building mechanical micro-motion (Trebuchet recoil wheels & arm whip, Arrow Tower shot recoil, Hit shake)
    let tilt = 0;
    let bScaleX = 1;
    let bScaleY = 1;
    let offsetX = 0;
    const trebState =
      b.defId === 'trebuchet'
        ? computeTrebuchetMotion(b.uid, b.x, b.y, time, b.actionTimer, b.attackAnim)
        : null;

    if (trebState) {
      offsetX = trebState.recoilOffsetX;
      tilt = trebState.tilt;
      bScaleX = trebState.scaleX;
      bScaleY = trebState.scaleY;
    } else if (b.defId === 'arrow_tower' && (b.actionTimer > 0.65 || (b.attackAnim ?? 0) > 0)) {
      // Subtle ballista bowstring kickback right on shot
      const recoil =
        (b.attackAnim ?? 0) > 0
          ? Math.min(1, (b.attackAnim ?? 0) / 0.35)
          : Math.min(1, (b.actionTimer - 0.65) / 0.2);
      offsetX = -recoil * 1.6;
      bScaleY = 1 + recoil * 0.012;
    } else if (b.defId === 'barracks' && b.actionTimer < 0.7) {
      // Subtle war-drum rallying pulse right before spawning a troop
      const drumPulse = Math.sin(time * 16 + b.uid) * (1 - b.actionTimer / 0.7);
      bScaleY = 1 + drumPulse * 0.018;
      bScaleX = 1 - drumPulse * 0.012;
    }

    if (b.hitFlash > 0) {
      offsetX += Math.sin(time * 48 + b.uid) * 1.6;
    }

    const { drawW, drawH } = drawBottomAnchoredSprite(
      ctx,
      img,
      b.x + offsetX,
      footY,
      86 * scaleBoost,
      96 * scaleBoost,
      bScaleX,
      bScaleY,
      tilt
    );

    const leftX = b.x + offsetX - drawW / 2;
    const topY = footY - drawH;
    const pt = (u: number, v: number) => ({
      x: leftX + u * drawW,
      y: topY + v * drawH
    });

    // Building-specific lively micro-animations anchored to exact sprite landmarks
    if (b.defId === 'barracks') {
      // Fluttering crimson-gold war pennant on right camp flagpole
      const flagBase = pt(0.822, 0.068);
      drawFlutteringPennant(
        ctx,
        flagBase.x,
        flagBase.y,
        drawW * 0.18,
        drawH * 0.14,
        1,
        time,
        b.uid * 1.7,
        '#6e1416',
        '#ba2528',
        '#e8c468'
      );
      // Warm gate rally gleam right before troops march out
      if (b.actionTimer < 0.8) {
        const gate = pt(0.75, 0.70);
        const a = (1 - b.actionTimer / 0.8) * 0.35;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(gate.x, gate.y, 1, gate.x, gate.y, 16);
        g.addColorStop(0, `rgba(255, 210, 118, ${a})`);
        g.addColorStop(1, 'rgba(255, 170, 60, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(gate.x, gate.y, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (b.defId === 'arrow_tower') {
      // Fluttering Han war pennant on left turret flagpole
      const flagBase = pt(0.115, 0.22);
      drawFlutteringPennant(
        ctx,
        flagBase.x,
        flagBase.y,
        drawW * 0.135,
        drawH * 0.095,
        -1,
        time,
        b.uid * 2.3,
        '#5c1420',
        '#9f232c',
        '#f0cf72'
      );
      // Ballista firing spark glint when shooting
      if (b.actionTimer > 0.65 || (b.attackAnim ?? 0) > 0) {
        const prod = pt(0.87, 0.34);
        const a =
          ((b.attackAnim ?? 0) > 0
            ? Math.min(1, (b.attackAnim ?? 0) / 0.35)
            : Math.min(1, (b.actionTimer - 0.65) / 0.2)) * 0.6;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(prod.x, prod.y, 1, prod.x, prod.y, 11);
        g.addColorStop(0, `rgba(255, 224, 130, ${a})`);
        g.addColorStop(1, 'rgba(255, 150, 40, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(prod.x, prod.y, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (b.defId === 'foundry') {
      // Rising chimney smoke puffs + pulsing molten furnace hearth glow & embers
      const chimney = pt(0.275, 0.14);
      const hearth = pt(0.35, 0.56);
      drawFoundryChimneyAndSparks(ctx, chimney.x, chimney.y, hearth.x, hearth.y, time, b.uid, b.level);
    } else if (b.defId === 'trebuchet' && trebState) {
      // Live rotating spoked recoil wheels + overhead whipping throwing lever arm!
      drawTrebuchetMechanicalOverlay(ctx, leftX, topY, drawW, drawH, trebState, time, b.uid);
      // Flickering flame & rising sparks on the hanging fireball sling
      if (trebState.armLaunchProgress < 0) {
        const sling = pt(0.088, 0.345);
        const tiltDy = -tilt * drawW * 0.38;
        drawTrebuchetFireSling(ctx, sling.x, sling.y + tiltDy, time, b.uid, trebState.tension);
      }
    } else if (b.defId === 'granary') {
      // Shimmering sunlit golden grain glow & drifting harvest motes over open grain sacks
      const sacks = pt(0.515, 0.80);
      drawGranaryShimmer(ctx, sacks.x, sacks.y, time, b.uid, b.actionTimer);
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

  // Route Ally Cavalry through true 4-beat articulated galloping warhorse renderer!
  if (a.kind === 'cavalry') {
    drawGroundShadow(ctx, a.x, footY, 27, 9, 0.36);
    drawAnimatedCavalry(ctx, {
      x: a.x,
      y: a.y,
      footY,
      uid: a.uid,
      time,
      theme: 'ally_cavalry',
      speedHint: a.speed,
      attackTimer: a.attackTimer,
      attackInterval: a.attackInterval,
      attackAnim: a.attackAnim,
      hitFlash: a.hitFlash,
      facing: 1
    });

    if (a.hp < a.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.78)';
      ctx.fillRect(a.x - 18, footY - 78, 36, 4.5);
      ctx.fillStyle = '#56e38f';
      ctx.fillRect(a.x - 17.5, footY - 77.5, 35 * Math.max(0, a.hp / a.maxHp), 3.5);
    }
    return;
  }

  // Footman & Elite Infantry: articulated 2-leg marching stride, boot dust puffs & 3-stage weapon slash/thrust!
  drawGroundShadow(ctx, a.x, footY, 15, 7, 0.4);
  const isElite = a.kind === 'elite';
  const h = isElite ? 62 : 56;
  const res = drawArticulatedHumanoid(ctx, {
    x: a.x,
    y: a.y,
    footY,
    uid: a.uid,
    time,
    assetKey: `ally_${a.kind}` as AssetKey,
    facing: 1,
    spriteH: h,
    maxW: h * 1.25,
    attackTimer: a.attackTimer,
    attackInterval: a.attackInterval,
    attackAnim: a.attackAnim,
    hitFlash: a.hitFlash,
    weaponKind: isElite ? 'saber' : 'spear',
    accentColor: isElite ? '#9bf5c6' : '#ffe49e',
    legPalette: isElite ? LEG_PALETTES.ally_elite : LEG_PALETTES.ally_footman,
    torsoFadeStart: isElite ? 0.69 : 0.66,
    torsoFadeEnd: isElite ? 0.77 : 0.74,
    hipNormX: 0.45,
    legThickness: isElite ? 1.08 : 0.96
  });

  if (res.moveAmp > 0.15) {
    drawFootDustPuffs(ctx, a.x, footY, res.stridePhase, 1, res.moveAmp, a.uid, 0.85);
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
  const isCavalry = e.kind === 'cavalry';
  const isRam = e.kind === 'ram';
  const footY = e.y + (e.isBoss ? 32 : isRam ? 26 : 20);
  const shadowRx = isShip ? 52 : e.isBoss ? 32 : isRam ? 36 : isCavalry ? 27 : 16;
  drawGroundShadow(ctx, e.x, footY, shadowRx, shadowRx * 0.36, isCavalry ? 0.42 : 0.48);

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

  let spriteH = 60;
  let maxW = 74;
  if (isShip) {
    spriteH = 128;
    maxW = 148;
  } else if (e.isBoss) {
    spriteH = 104;
    maxW = 112;
  } else if (isRam) {
    spriteH = 74;
    maxW = 98;
  } else if (isCavalry) {
    spriteH = 78;
    maxW = 94;
  }

  const isMoving = e.blockedByUid === null && e.stunTimer <= 0;
  const isStunned = e.stunTimer > 0;

  // 1. Route Enemy Tiger-Leopard Cavalry through true 4-beat articulated galloping black warhorse renderer!
  if (isCavalry) {
    drawAnimatedCavalry(ctx, {
      x: e.x,
      y: e.y,
      footY,
      uid: e.uid,
      time,
      theme: 'enemy_cavalry',
      isMoving,
      speedHint: e.speed,
      isStunned,
      attackTimer: e.attackTimer,
      attackInterval: e.attackInterval,
      attackAnim: e.attackAnim,
      hitFlash: e.hitFlash,
      facing: -1
    });
  } else if (isRam) {
    // 2. Route Enemy Heavy Siege Ram through rotating spoked-wheel + slamming ramming-log renderer!
    drawAnimatedSiegeRam(ctx, {
      x: e.x,
      y: e.y,
      footY,
      uid: e.uid,
      time,
      attackTimer: e.attackTimer,
      attackInterval: e.attackInterval,
      attackAnim: e.attackAnim,
      isMoving,
      isStunned,
      hitFlash: e.hitFlash
    });
  } else if (!isShip) {
    // 3. Route ALL humanoid enemies & land Bosses through articulated striding-leg + 3-stage weapon slash/bow renderer!
    const isArcher = e.kind === 'archer';
    const assetKey = (e.isBoss ? e.kind : `enemy_${e.kind}`) as AssetKey;
    const legPalette =
      e.kind === 'boss_huaxiong'
        ? LEG_PALETTES.boss_huaxiong
        : e.kind === 'boss_xiahoudun'
        ? LEG_PALETTES.boss_xiahoudun
        : e.kind === 'boss_caoren'
        ? LEG_PALETTES.boss_caoren
        : isArcher
        ? LEG_PALETTES.enemy_archer
        : LEG_PALETTES.enemy_infantry;
    const weaponKind = isArcher
      ? 'crossbow'
      : e.kind === 'boss_caoren'
      ? 'halberd'
      : e.isBoss
      ? 'axe_glaive'
      : 'saber';
    const hipNormX = isArcher ? 0.65 : e.kind === 'boss_caoren' ? 0.5 : 0.55;

    const res = drawArticulatedHumanoid(ctx, {
      x: e.x,
      y: e.y,
      footY,
      uid: e.uid,
      time,
      assetKey,
      facing: -1,
      spriteH,
      maxW,
      attackTimer: e.attackTimer,
      attackInterval: e.attackInterval,
      attackAnim: e.attackAnim,
      isMoving,
      isStunned,
      hitFlash: e.hitFlash,
      weaponKind,
      accentColor: e.isBoss ? '#ff7666' : isArcher ? '#ffd480' : '#ffb8a8',
      legPalette,
      torsoFadeStart: e.isBoss ? 0.69 : 0.67,
      torsoFadeEnd: e.isBoss ? 0.77 : 0.75,
      hipNormX,
      legThickness: e.isBoss ? 1.32 : 0.96
    });

    if (res.moveAmp > 0.15) {
      drawFootDustPuffs(ctx, e.x, footY, res.stridePhase, -1, res.moveAmp, e.uid, e.isBoss ? 1.2 : 0.85);
    }
  } else {
    // 4. Cao Cao Giant Warship (`boss_caocao_ship`): gentle water-bobbing hull + volley recoil
    const atk = isStunned
      ? { lungeX: 0, tilt: 0, scaleX: 1, scaleY: 1, strikeGlow: 0 }
      : computeAttackMotion(e.attackTimer, e.attackInterval, -1, e.blockedByUid !== null, 'crossbow');
    const stunJitter = isStunned ? Math.sin(time * 34 + e.uid) * 1.4 : 0;
    const img = assets.get('boss_caocao_ship');

    if (img) {
      const bobY = Math.sin(time * 2.4 + e.uid) * 2.4;
      const sway = Math.cos(time * 2.0 + e.uid) * 0.015;
      drawBottomAnchoredSprite(
        ctx,
        img,
        e.x + atk.lungeX + stunJitter,
        footY - bobY,
        spriteH,
        maxW,
        atk.scaleX,
        atk.scaleY,
        sway + atk.tilt
      );

      if (e.hitFlash > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const fg = ctx.createRadialGradient(e.x, e.y - 8, 2, e.x, e.y - 8, 48);
        fg.addColorStop(0, 'rgba(255, 220, 180, 0.6)');
        fg.addColorStop(1, 'rgba(255, 90, 60, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(e.x, e.y - 8, 48, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // Elemental body visual cues (Burning flames / Rose Charm petals)
  const statusMap = e.statuses as Partial<Record<string, number>>;
  const charmTimer = statusMap.charm ?? 0;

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

  if (charmTimer > 0) {
    // Glowing rose-pink charm mist + swirling floating cherry-blossom petals
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.28 + 0.14 * Math.sin(time * 6.5 + e.uid);
    const r = e.isBoss ? 38 : 25;
    const cg = ctx.createRadialGradient(e.x, e.y - 8, 3, e.x, e.y - 8, r);
    cg.addColorStop(0, `rgba(255, 150, 205, ${pulse})`);
    cg.addColorStop(1, 'rgba(255, 86, 158, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(e.x, e.y - 8, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const orbitR = e.isBoss ? 26 : 18;
    for (let i = 0; i < 4; i++) {
      const ang = time * 3.1 + i * (Math.PI / 2) + e.uid;
      const px = e.x + Math.cos(ang) * orbitR;
      const py = e.y - 12 + Math.sin(ang * 1.4) * 11;
      drawRosePetal(ctx, px, py, e.isBoss ? 3.8 : 3.0, ang * 1.5, 0.85);
    }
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

  const badges: Array<{ key: StatusEffect | 'charm'; text: string; bg: string }> = [
    { key: 'wind', text: '风', bg: '#5ad2f4' },
    { key: 'fire', text: '火', bg: '#ff6d2e' },
    { key: 'water', text: '水', bg: '#3c99ff' },
    { key: 'lightning', text: '雷', bg: '#b47aff' },
    { key: 'armorBreak', text: '破', bg: '#ff4757' },
    { key: 'charm', text: '魅', bg: '#ff6ea8' }
  ];
  const active = badges.filter((b) => (statusMap[b.key] ?? 0) > 0);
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

/**
 * Renders a realistic glowing iron-bound wooden Han war supply chest (`军需宝箱`)
 * with sunlit golden rays, pulsing ground beckon ring, and floating `军需` seal.
 */
export function drawSupplyCrate(
  ctx: CanvasRenderingContext2D,
  crate: { x: number; y: number; uid: number; kind?: string },
  time: number
): void {
  const bob = Math.sin(time * 4.2 + crate.uid) * 2.8;
  const pulse = 0.65 + 0.35 * Math.sin(time * 5.8 + crate.uid);
  const footY = crate.y + 16;

  // Ground shadow + golden clickable pulse ring
  drawGroundShadow(ctx, crate.x, footY, 20, 7.5, 0.44);

  ctx.save();
  const ringR = 23 + Math.sin(time * 5 + crate.uid) * 2.5;
  ctx.strokeStyle = `rgba(255, 218, 102, ${0.42 + pulse * 0.38})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(crate.x, footY - 1, ringR, ringR * 0.38, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Additive rotating golden sunlit rays behind chest
  ctx.save();
  ctx.translate(crate.x, crate.y - 2 + bob);
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(0, 0, 3, 0, 0, 34);
  halo.addColorStop(0, `rgba(255, 228, 128, ${0.48 * pulse})`);
  halo.addColorStop(0.55, `rgba(255, 180, 56, ${0.22 * pulse})`);
  halo.addColorStop(1, 'rgba(255, 150, 30, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();

  const rayCount = 6;
  for (let i = 0; i < rayCount; i++) {
    const ang = time * 0.65 + (i * Math.PI * 2) / rayCount + crate.uid;
    ctx.save();
    ctx.rotate(ang);
    const rg = ctx.createLinearGradient(0, 0, 30, 0);
    rg.addColorStop(0, `rgba(255, 236, 158, ${0.32 * pulse})`);
    rg.addColorStop(1, 'rgba(255, 200, 80, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(0, -1.5);
    ctx.lineTo(30, -5);
    ctx.lineTo(30, 5);
    ctx.lineTo(0, 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Realistic 2.5D Iron-Bound Wooden Han War Supply Chest
  ctx.translate(crate.x, crate.y + bob);

  // Chest front body (weathered lacquered timber)
  const bodyGrad = ctx.createLinearGradient(-16, -6, 16, 12);
  bodyGrad.addColorStop(0, '#8f5d32');
  bodyGrad.addColorStop(0.55, '#683f1e');
  bodyGrad.addColorStop(1, '#3d220e');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(-16, -4, 32, 16, 2.5);
  ctx.fill();

  // Chest beveled top lid catching warm top-left sunlight
  const lidGrad = ctx.createLinearGradient(-17, -14, 17, -3);
  lidGrad.addColorStop(0, '#ba8248');
  lidGrad.addColorStop(0.5, '#8a582b');
  lidGrad.addColorStop(1, '#4c2c12');
  ctx.fillStyle = lidGrad;
  ctx.beginPath();
  ctx.moveTo(-17, -4);
  ctx.lineTo(-14.5, -13);
  ctx.lineTo(14.5, -13);
  ctx.lineTo(17, -4);
  ctx.closePath();
  ctx.fill();

  // Horizontal plank seam + golden interior gleam peeking under lid
  ctx.fillStyle = `rgba(255, 232, 138, ${0.45 + pulse * 0.4})`;
  ctx.fillRect(-15.5, -4.5, 31, 1.3);

  // Dark forged iron vertical reinforcement bands & corner clasps
  const ironGrad = ctx.createLinearGradient(0, -13, 0, 12);
  ironGrad.addColorStop(0, '#5a5c63');
  ironGrad.addColorStop(0.5, '#2b2d33');
  ironGrad.addColorStop(1, '#191a1f');
  ctx.fillStyle = ironGrad;
  ctx.fillRect(-13, -12.6, 3.4, 24.4);
  ctx.fillRect(9.6, -12.6, 3.4, 24.4);
  ctx.fillRect(-16.5, 9.6, 33, 2.5);

  // Sculpted brass/gold central war-chest padlock plate
  const lockGrad = ctx.createLinearGradient(-4, -7, 4, 3);
  lockGrad.addColorStop(0, '#fff0a8');
  lockGrad.addColorStop(0.5, '#e2b042');
  lockGrad.addColorStop(1, '#8c5f18');
  ctx.fillStyle = lockGrad;
  ctx.beginPath();
  ctx.roundRect(-4.2, -6.2, 8.4, 8.6, 2);
  ctx.fill();
  ctx.fillStyle = '#33200a';
  ctx.beginPath();
  ctx.arc(0, -2.0, 1.3, 0, Math.PI * 2);
  ctx.fill();

  // Subtle brass rivets along iron bands
  ctx.fillStyle = '#e5be64';
  for (const rx of [-11.3, 11.3]) {
    for (const ry of [-9.5, 0.5, 7.5]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Rising golden sparkles above crate
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    const p = (time * 1.15 + i * 0.34 + crate.uid * 0.19) % 1;
    const sx = -10 + i * 10 + Math.sin(time * 5 + i) * 2.5;
    const sy = -14 - p * 18;
    ctx.fillStyle = `rgba(255, 242, 168, ${Math.sin(p * Math.PI) * 0.9})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 1.6 * (1 - p * 0.35), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Floating bronze-framed `军需` seal badge above chest
  const tagY = -23 + Math.sin(time * 5.2 + crate.uid) * 1.8;
  ctx.fillStyle = 'rgba(24, 15, 8, 0.88)';
  ctx.beginPath();
  ctx.roundRect(-16, tagY - 7.5, 32, 15, 4);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  ctx.fillStyle = '#ffe999';
  ctx.font = 'bold 10px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(crate.kind === 'rage' ? '战意' : '军需', 0, tagY + 0.5);
  ctx.textBaseline = 'alphabetic';

  ctx.restore();
}

/**
 * Renders a realistic 2.5D capturable Strategic Outpost (`中线烽火据点`)
 * with carved stone beacon brazier, animated beacon fire, fluttering capture banner,
 * and perspective circular radial capture progress ring.
 */
export function drawStrategicOutpost(
  ctx: CanvasRenderingContext2D,
  outpost: {
    x: number;
    y: number;
    progress: number;
    owner: 'neutral' | 'player' | 'enemy';
    label?: string;
  },
  time: number
): void {
  const footY = outpost.y + 18;
  const pct = Math.min(1, Math.abs(outpost.progress) / 100);
  const leaningPlayer = outpost.owner === 'player' || (outpost.owner === 'neutral' && outpost.progress > 0);
  const leaningEnemy = outpost.owner === 'enemy' || (outpost.owner === 'neutral' && outpost.progress < 0);

  const ringColor = leaningPlayer
    ? '#4ee89a'
    : leaningEnemy
    ? '#ff4d5e'
    : '#c8bfa8';
  const glowRgb = leaningPlayer
    ? '78, 232, 154'
    : leaningEnemy
    ? '255, 77, 94'
    : '218, 198, 148';

  // 1. Tactical ground capture zone + circular radial progress ring in 2.5D perspective
  ctx.save();
  ctx.translate(outpost.x, footY - 1);
  ctx.scale(1, 0.4);

  // Subtle etched stone territory circle
  const zoneGrad = ctx.createRadialGradient(0, 0, 8, 0, 0, 48);
  zoneGrad.addColorStop(0, `rgba(${glowRgb}, ${outpost.owner === 'neutral' ? 0.08 : 0.22})`);
  zoneGrad.addColorStop(0.78, `rgba(${glowRgb}, ${outpost.owner === 'neutral' ? 0.05 : 0.14})`);
  zoneGrad.addColorStop(1, `rgba(${glowRgb}, 0)`);
  ctx.fillStyle = zoneGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 48, 0, Math.PI * 2);
  ctx.fill();

  // Base recessed capture ring track
  ctx.strokeStyle = 'rgba(20, 16, 12, 0.62)';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(195, 180, 152, 0.34)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, Math.PI * 2);
  ctx.stroke();

  // Radial capture progress arc sweeping clockwise from top (-PI/2)
  if (pct > 0.01) {
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 42, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
    ctx.stroke();

    // Inner golden trim when fully captured
    if (outpost.owner !== 'neutral') {
      ctx.strokeStyle = outpost.owner === 'player' ? 'rgba(255, 228, 122, 0.72)' : 'rgba(255, 148, 120, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 36, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Ground shadow under stone beacon pedestal & flagpole
  drawGroundShadow(ctx, outpost.x, footY, 22, 8.5, 0.48);

  // 2. Tall weathered timber flagpole + live animated fluttering capture banner
  const poleX = outpost.x + 14;
  const poleBaseY = footY - 4;
  const poleTopY = footY - 62;
  ctx.save();
  const poleGrad = ctx.createLinearGradient(poleX - 1.5, 0, poleX + 2, 0);
  poleGrad.addColorStop(0, '#8a6946');
  poleGrad.addColorStop(0.5, '#593f26');
  poleGrad.addColorStop(1, '#2e1e11');
  ctx.fillStyle = poleGrad;
  ctx.fillRect(poleX - 1.6, poleTopY, 3.2, poleBaseY - poleTopY);

  // Banner colors matching ownership: neutral grey / emerald-gold Han / crimson Wei
  const bannerPal =
    outpost.owner === 'player'
      ? { dark: '#14663c', lit: '#2ec976', trim: '#ffe078' }
      : outpost.owner === 'enemy'
      ? { dark: '#66121c', lit: '#d42c3e', trim: '#ffb088' }
      : { dark: '#4d4a45', lit: '#8c867c', trim: '#d6ccb8' };

  drawFlutteringPennant(
    ctx,
    poleX + 1,
    poleTopY + 2,
    24,
    13,
    1,
    time,
    outpost.x * 0.13 + outpost.y * 0.07,
    bannerPal.dark,
    bannerPal.lit,
    bannerPal.trim
  );
  ctx.restore();

  // 3. Realistic 2.5D Carved Stone Beacon Brazier Pedestal
  ctx.save();
  ctx.translate(outpost.x - 4, footY - 2);

  // Lower stone plinth
  const plinthGrad = ctx.createLinearGradient(-16, -6, 16, 4);
  plinthGrad.addColorStop(0, '#9c9282');
  plinthGrad.addColorStop(0.5, '#6b6358');
  plinthGrad.addColorStop(1, '#3b352f');
  ctx.fillStyle = plinthGrad;
  ctx.beginPath();
  ctx.moveTo(-16, 1);
  ctx.lineTo(-13, -7);
  ctx.lineTo(13, -7);
  ctx.lineTo(16, 1);
  ctx.closePath();
  ctx.fill();

  // Tapered carved stone pillar shaft
  const shaftGrad = ctx.createLinearGradient(-11, -24, 11, -7);
  shaftGrad.addColorStop(0, '#aba08e');
  shaftGrad.addColorStop(0.55, '#736a5e');
  shaftGrad.addColorStop(1, '#3d3730');
  ctx.fillStyle = shaftGrad;
  ctx.beginPath();
  ctx.moveTo(-11, -7);
  ctx.lineTo(-8.5, -24);
  ctx.lineTo(8.5, -24);
  ctx.lineTo(11, -7);
  ctx.closePath();
  ctx.fill();

  // Cast-iron beacon fire bowl atop stone column
  const bowlGrad = ctx.createLinearGradient(-12, -31, 12, -22);
  bowlGrad.addColorStop(0, '#5a5c64');
  bowlGrad.addColorStop(0.5, '#2b2d33');
  bowlGrad.addColorStop(1, '#16171c');
  ctx.fillStyle = bowlGrad;
  ctx.beginPath();
  ctx.moveTo(-12.5, -30);
  ctx.lineTo(12.5, -30);
  ctx.quadraticCurveTo(10, -23, 7, -23);
  ctx.lineTo(-7, -23);
  ctx.quadraticCurveTo(-10, -23, -12.5, -30);
  ctx.closePath();
  ctx.fill();

  // Glowing ember bed inside brazier bowl
  const fireAmp = outpost.owner === 'neutral' ? 0.35 + pct * 0.45 : 1.0;
  const flicker = 0.8 + 0.2 * Math.sin(time * 15 + outpost.x);

  ctx.fillStyle =
    outpost.owner === 'player'
      ? '#ffdf78'
      : outpost.owner === 'enemy'
      ? '#ff6b4a'
      : '#c97c38';
  ctx.beginPath();
  ctx.ellipse(0, -30, 9.5, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Animated beacon flame tongues & smoke wisp
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const flameH = (12 + 10 * fireAmp) * flicker;
  const sway = Math.sin(time * 9.5 + outpost.x) * 2.4;

  // Outer radial beacon glow
  const fHalo = ctx.createRadialGradient(0, -34, 2, 0, -34, 24 * fireAmp + 6);
  fHalo.addColorStop(0, `rgba(${glowRgb}, ${0.52 * fireAmp * flicker})`);
  fHalo.addColorStop(0.55, `rgba(255, 168, 56, ${0.32 * fireAmp})`);
  fHalo.addColorStop(1, 'rgba(255, 120, 20, 0)');
  ctx.fillStyle = fHalo;
  ctx.beginPath();
  ctx.arc(0, -34, 24 * fireAmp + 6, 0, Math.PI * 2);
  ctx.fill();

  // Layered flickering flame lick
  const flameGrad = ctx.createLinearGradient(0, -30, 0, -30 - flameH);
  if (outpost.owner === 'player') {
    flameGrad.addColorStop(0, 'rgba(255, 248, 192, 0.95)');
    flameGrad.addColorStop(0.5, 'rgba(104, 245, 162, 0.82)');
    flameGrad.addColorStop(1, 'rgba(255, 210, 82, 0)');
  } else if (outpost.owner === 'enemy') {
    flameGrad.addColorStop(0, 'rgba(255, 232, 160, 0.95)');
    flameGrad.addColorStop(0.45, 'rgba(255, 76, 68, 0.86)');
    flameGrad.addColorStop(1, 'rgba(180, 16, 26, 0)');
  } else {
    flameGrad.addColorStop(0, 'rgba(255, 224, 145, 0.85)');
    flameGrad.addColorStop(0.6, 'rgba(255, 134, 48, 0.6)');
    flameGrad.addColorStop(1, 'rgba(200, 70, 20, 0)');
  }
  ctx.fillStyle = flameGrad;
  ctx.beginPath();
  ctx.moveTo(-7.5, -30);
  ctx.quadraticCurveTo(-5, -30 - flameH * 0.65, sway, -30 - flameH);
  ctx.quadraticCurveTo(5, -30 - flameH * 0.65, 7.5, -30);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Gentle rising smoke wisp above beacon
  for (let i = 0; i < 2; i++) {
    const p = (time * 0.55 + i * 0.5 + outpost.x * 0.03) % 1;
    const sx = p * 12 + Math.sin(time * 2.6 + i * 2) * 3;
    const sy = -38 - p * 26;
    const sr = 3.5 + p * 7;
    const sa = Math.sin(p * Math.PI) * 0.22;
    const sg = ctx.createRadialGradient(sx, sy, 1, sx, sy, sr);
    sg.addColorStop(0, `rgba(175, 168, 160, ${sa})`);
    sg.addColorStop(1, 'rgba(90, 86, 82, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 4. Compact sculpted tactical status nameplate below outpost
  const text =
    outpost.label ??
    (outpost.owner === 'player' ? '汉军烽火台' : outpost.owner === 'enemy' ? '敌占烽火台' : '中立烽火台');
  ctx.save();
  ctx.font = 'bold 10px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  const tw = ctx.measureText(text).width + 12;
  const pillY = footY + 11;
  ctx.fillStyle = 'rgba(16, 12, 8, 0.84)';
  ctx.beginPath();
  ctx.roundRect(outpost.x - tw / 2, pillY - 7, tw, 14, 4);
  ctx.fill();
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.fillStyle =
    outpost.owner === 'player' ? '#b8ffd8' : outpost.owner === 'enemy' ? '#ffb8c0' : '#eadfc8';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, outpost.x, pillY + 0.5);
  ctx.textBaseline = 'alphabetic';
  ctx.restore();
}

/**
 * Renders a Development Mode (`发展模式`) wasteland / reclaimed fertile farmland tile centered at `(x, y)`.
 * - `!reclaimed` (荒地待开垦): dry swaying weeds, scattered weathered fieldstones, and a pulsing `🌱 开垦` badge.
 * - `reclaimed` (沃土良田): lush tilled dark-loam furrows, swaying golden wheat shoots, and a subtle `+30%产` marker.
 */
export function drawWastelandPlot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  col: number,
  row: number,
  reclaimed: boolean,
  time: number,
  bonusLabel = '+30%产'
): void {
  const seed = col * 37 + row * 19 + 7;
  const rand = (n: number) => {
    const s = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453;
    return s - Math.floor(s);
  };

  ctx.save();
  ctx.translate(x, y);

  if (!reclaimed) {
    // 1. Parched irregular earth stain + subtle dry soil fissures
    const earthGrad = ctx.createRadialGradient(0, 2, 6, 0, 2, 46);
    earthGrad.addColorStop(0, 'rgba(96, 74, 48, 0.46)');
    earthGrad.addColorStop(0.68, 'rgba(112, 88, 56, 0.24)');
    earthGrad.addColorStop(1, 'rgba(112, 88, 56, 0)');
    ctx.fillStyle = earthGrad;
    ctx.beginPath();
    ctx.ellipse(0, 2, 46, 34, 0, 0, Math.PI * 2);
    ctx.fill();

    // Faint dry mud-crack fissures
    ctx.strokeStyle = 'rgba(42, 29, 17, 0.34)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const cx = (rand(i * 3 + 1) - 0.5) * 44;
      const cy = (rand(i * 3 + 2) - 0.5) * 28;
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy - 3);
      ctx.lineTo(cx, cy + 1);
      ctx.lineTo(cx + 9, cy - 2);
      ctx.moveTo(cx, cy + 1);
      ctx.lineTo(cx + 3, cy + 7);
      ctx.stroke();
    }

    // Pulsing subtle emerald-gold interactive reclaim boundary so players spot clickable plots immediately
    const pulse = 0.55 + 0.45 * Math.sin(time * 4.2 + seed);
    ctx.strokeStyle = `rgba(176, 232, 118, ${0.24 + pulse * 0.26})`;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.roundRect(-42, -33, 84, 66, 9);
    ctx.stroke();
    ctx.setLineDash([]);

    // 2. Scattered weathered fieldstones (shaded with sunlit top-left bevel, no dark outlines)
    const stones = [
      { ox: -22 + (rand(11) - 0.5) * 8, oy: -12 + (rand(12) - 0.5) * 6, rx: 7.5, ry: 4.8 },
      { ox: 18 + (rand(13) - 0.5) * 9, oy: -15 + (rand(14) - 0.5) * 6, rx: 6.2, ry: 4.0 },
      { ox: -14 + (rand(15) - 0.5) * 8, oy: 18 + (rand(16) - 0.5) * 6, rx: 5.5, ry: 3.6 },
      { ox: 24 + (rand(17) - 0.5) * 8, oy: 10 + (rand(18) - 0.5) * 6, rx: 6.8, ry: 4.2 }
    ];
    for (const st of stones) {
      // Ground shadow under rock
      ctx.fillStyle = 'rgba(18, 12, 7, 0.42)';
      ctx.beginPath();
      ctx.ellipse(st.ox + 2.2, st.oy + 2.2, st.rx * 1.05, st.ry * 0.85, 0.1, 0, Math.PI * 2);
      ctx.fill();

      // Sunlit weathered granite-ochre stone volume
      const sg = ctx.createLinearGradient(st.ox - st.rx, st.oy - st.ry, st.ox + st.rx, st.oy + st.ry);
      sg.addColorStop(0, '#b5a892');
      sg.addColorStop(0.55, '#7e7262');
      sg.addColorStop(1, '#433b32');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(st.ox - st.rx, st.oy + st.ry * 0.4);
      ctx.quadraticCurveTo(st.ox - st.rx * 0.6, st.oy - st.ry, st.ox + st.rx * 0.15, st.oy - st.ry * 0.9);
      ctx.quadraticCurveTo(st.ox + st.rx * 0.95, st.oy - st.ry * 0.4, st.ox + st.rx, st.oy + st.ry * 0.5);
      ctx.quadraticCurveTo(st.ox, st.oy + st.ry * 1.05, st.ox - st.rx, st.oy + st.ry * 0.4);
      ctx.closePath();
      ctx.fill();
    }

    // 3. Dry swaying wild-grass & shrub weed tufts
    const tufts = [
      { ox: -28, oy: 4 },
      { ox: -4, oy: -20 },
      { ox: 27, oy: -2 },
      { ox: 10, oy: 21 },
      { ox: -18, oy: -22 }
    ];
    for (let t = 0; t < tufts.length; t++) {
      const tf = tufts[t];
      const sway = Math.sin(time * 2.2 + seed + t * 1.3) * 2.4;
      for (let b = -2; b <= 2; b++) {
        const bh = 8 + ((t + Math.abs(b)) % 3) * 3.5;
        const spread = b * 2.6;
        ctx.strokeStyle = b % 2 === 0 ? '#9c864e' : '#736538';
        ctx.lineWidth = 1.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tf.ox + b * 1.1, tf.oy + 1);
        ctx.quadraticCurveTo(
          tf.ox + spread * 0.6 + sway * 0.5,
          tf.oy - bh * 0.55,
          tf.ox + spread + sway,
          tf.oy - bh
        );
        ctx.stroke();
      }
    }

    // 4. Pulsing golden-green `🌱 开垦` badge
    const badgeY = Math.sin(time * 4.4 + seed) * 2.2;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const bGlow = ctx.createRadialGradient(0, badgeY, 2, 0, badgeY, 24);
    bGlow.addColorStop(0, `rgba(176, 240, 118, ${0.24 + pulse * 0.2})`);
    bGlow.addColorStop(1, 'rgba(120, 210, 70, 0)');
    ctx.fillStyle = bGlow;
    ctx.beginPath();
    ctx.ellipse(0, badgeY, 24, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = 'rgba(20, 30, 14, 0.88)';
    ctx.beginPath();
    ctx.roundRect(-27, badgeY - 10, 54, 20, 10);
    ctx.fill();
    ctx.strokeStyle = `rgba(178, 240, 116, ${0.65 + pulse * 0.35})`;
    ctx.lineWidth = 1.35;
    ctx.stroke();

    ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e7ffbe';
    ctx.fillText('🌱 开垦', 0, badgeY + 0.5);
    ctx.textBaseline = 'alphabetic';
  } else {
    // Reclaimed Fertile Farmland (`沃土良田`): rich dark tilled loam + furrows + swaying golden wheat shoots
    const loamGrad = ctx.createLinearGradient(-42, -32, 42, 32);
    loamGrad.addColorStop(0, 'rgba(92, 62, 34, 0.62)');
    loamGrad.addColorStop(0.5, 'rgba(68, 44, 23, 0.68)');
    loamGrad.addColorStop(1, 'rgba(52, 33, 17, 0.62)');
    ctx.fillStyle = loamGrad;
    ctx.beginPath();
    ctx.roundRect(-43, -33, 86, 66, 8);
    ctx.fill();

    // Subtle terraced golden-earth irrigation berm around fertile field
    ctx.strokeStyle = 'rgba(182, 148, 86, 0.45)';
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // Lush parallel tilled dark-loam furrows catching sunlit top-left ridge highlights
    for (let f = 0; f < 5; f++) {
      const fy = -22 + f * 11;
      // Dark furrow trough
      ctx.strokeStyle = 'rgba(32, 19, 9, 0.62)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-36, fy + 1.5);
      ctx.lineTo(36, fy + 1.5);
      ctx.stroke();

      // Sunlit rich soil ridge crest
      ctx.strokeStyle = 'rgba(138, 98, 56, 0.42)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-36, fy - 0.8);
      ctx.lineTo(36, fy - 0.8);
      ctx.stroke();

      // Faint swaying young golden-green wheat shoots sprouting along furrows
      for (let s = 0; s < 5; s++) {
        const sx = -29 + s * 14.5 + (f % 2) * 3.5;
        const sway = Math.sin(time * 2.8 + seed + f * 0.9 + s * 0.7) * 1.9;
        const sh = 5.5 + ((f + s) % 2) * 2.2;
        ctx.strokeStyle = (f + s) % 2 === 0 ? 'rgba(142, 206, 82, 0.82)' : 'rgba(214, 198, 88, 0.84)';
        ctx.lineWidth = 1.25;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx, fy);
        ctx.quadraticCurveTo(sx + sway * 0.5, fy - sh * 0.5, sx + sway, fy - sh);
        ctx.stroke();

        // Tiny golden wheat ear glint at tip
        ctx.fillStyle = 'rgba(255, 224, 118, 0.78)';
        ctx.beginPath();
        ctx.arc(sx + sway, fy - sh, 1.15, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Soft harvest sunlight shimmer drifting across fertile plot
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const shimmer = 0.08 + 0.05 * Math.sin(time * 3.2 + seed);
    const hg = ctx.createRadialGradient(0, 0, 4, 0, 0, 38);
    hg.addColorStop(0, `rgba(255, 232, 134, ${shimmer})`);
    hg.addColorStop(1, 'rgba(200, 220, 90, 0)');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.ellipse(0, 0, 38, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Subtle compact `+30%产` fertile bonus tag tucked cleanly at bottom edge (visible even beneath buildings)
    ctx.fillStyle = 'rgba(22, 32, 14, 0.76)';
    ctx.beginPath();
    ctx.roundRect(-22, 20, 44, 13, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(244, 212, 102, 0.65)';
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.font = 'bold 9px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffe588';
    ctx.fillText(bonusLabel, 0, 26.8);
    ctx.textBaseline = 'alphabetic';
  }

  ctx.restore();
}
