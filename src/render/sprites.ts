import { HERO_DEFS } from '../data/heroes';
import { getLocale } from '../i18n';
import {
  AllyUnit,
  BridgeInstance,
  BuildingInstance,
  CavalryOrder,
  EnemyInstance,
  GrainOrb,
  GuardHoundUnit,
  HeroDef,
  HeroInstance,
  InfantryOrder,
  RangedOrder,
  RivalBaseBuildingSnap,
  RivalBaseHeroSnap,
  RivalBuildingInstance,
  RivalDecoyInstance,
  RivalHeroInstance,
  SovereignUnit,
  SpyUnit,
  StatusEffect,
  TerrainType,
  UnitOrderMode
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
  getAssetNativeFacing,
  LegArmorPalette
} from './animatedUnits';
import { AssetKey, assets } from './assets';

export { drawAnimatedCavalry, drawCavalryDashAfterimage };
export type { CavalryRenderParams };

/**
 * Protanopia/Deuteranopia Colorblind-Safe Tactical Palette switch synced per frame from
 * `game.displaySettings?.colorblindMode` in `canvasRenderer.ts`.
 * Friendly: Sky-Cyan (`#38bdf8`) / Gold (`#ffd43b`); Enemy: Vivid Orange-Amber (`#ff8c1a`).
 */
let activeColorblindMode = false;

export function setSpriteColorblindMode(enabled: boolean): void {
  activeColorblindMode = Boolean(enabled);
}

export function isSpriteColorblindMode(): boolean {
  return activeColorblindMode;
}

const LEG_PALETTES: Record<
  | 'ally_footman'
  | 'ally_elite'
  | 'enemy_infantry'
  | 'enemy_archer'
  | 'enemy_banner_bearer'
  | 'enemy_shield_guard'
  | 'enemy_fire_sapper'
  | 'boss_huaxiong'
  | 'boss_xiahoudun'
  | 'boss_caoren',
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
  enemy_banner_bearer: {
    thighLit: '#7a2528',
    thighMid: '#4f1619',
    thighDark: '#290b0d',
    greaveLit: '#b89452',
    greaveMid: '#73582c',
    greaveDark: '#362712',
    kneeAccent: '#f2c96b',
    bootLit: '#4f3324',
    bootDark: '#21140d'
  },
  enemy_shield_guard: {
    thighLit: '#4b4f5a',
    thighMid: '#2f333b',
    thighDark: '#191b20',
    greaveLit: '#9a8b68',
    greaveMid: '#5e533b',
    greaveDark: '#2b251a',
    kneeAccent: '#d9b15f',
    bootLit: '#3d342b',
    bootDark: '#1a1511'
  },
  enemy_fire_sapper: {
    thighLit: '#4a352c',
    thighMid: '#2e201a',
    thighDark: '#17100d',
    greaveLit: '#69432d',
    greaveMid: '#402719',
    greaveDark: '#1f120b',
    kneeAccent: '#f28c38',
    bootLit: '#362319',
    bootDark: '#170e0a'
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

export interface BuildingRenderOptions {
  canUpgrade?: boolean;
  /** 0..1 active artisan upgrade construction progress */
  upgradeProgress?: number;
  upgradeTargetLevel?: number;
  /** Active Ranged troop order in Dual-Base Development Mode (arrow_tower / trebuchet micro-emblem) */
  rangedOrder?: RangedOrder | null;
}

export interface AllyRenderOptions {
  /** Active Cavalry order in Dual-Base Development Mode */
  cavalryOrder?: CavalryOrder | null;
  /** Active Infantry order in Dual-Base Development Mode */
  infantryOrder?: InfantryOrder | null;
  /** Unified RTS selection state (`game.selectedAllyUids.has(a.uid)`) */
  isSelected?: boolean;
  /** Optional explicit directional facing override (`1` = East, `-1` = West) */
  facing?: 1 | -1;
}

export interface ResourceOrbRenderInput {
  uid?: number;
  x: number;
  y: number;
  kind?: 'grain' | 'iron' | 'masterwork';
  amount: number;
  coinsAmount?: number;
  ironAmount?: number;
  tier?: number;
  label?: string;
  life?: number;
  maxLife?: number;
  age?: number;
  flying?: boolean;
}

export interface BossHudRenderInput {
  uid: number;
  name: string;
  hp: number;
  maxHp: number;
  statuses: Record<StatusEffect, number>;
  skillCharge?: number;
  subtitle?: string;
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

interface HeroGhostHpTrack {
  ghostRatio: number;
  holdTimer: number;
  lastRatio: number;
  lastTime: number;
}

const heroGhostHpMap = new Map<number, HeroGhostHpTrack>();
let lastGhostPruneTime = 0;

interface UnitFacingTrack {
  anchorX: number;
  facing: 1 | -1;
  lastTime: number;
}

const unitFacingMap = new Map<number, UnitFacingTrack>();
let lastFacingPruneTime = 0;

/**
 * Resolves smooth 2D horizontal facing (`1` = East, `-1` = West) with strict priority:
 * 1) Authoritative `explicitFacing` maintained by `GameEngine` (immune to crowd separation/knockback).
 * 2) Macro target direction (`cmdTargetX`) when explicit facing is unavailable.
 * 3) Cumulative travel displacement (`> 1.8px` against `anchorX`) so sub-pixel bumps never flip units backwards.
 */
function resolveUnitFacing(
  uid: number,
  x: number,
  time: number,
  explicitFacing: 1 | -1 | undefined,
  cmdTargetX: number | undefined,
  defaultFacing: 1 | -1
): 1 | -1 {
  if (explicitFacing === 1 || explicitFacing === -1) {
    unitFacingMap.set(uid, { anchorX: x, facing: explicitFacing, lastTime: time });
    return explicitFacing;
  }
  const prev = unitFacingMap.get(uid);
  let facing: 1 | -1 = prev?.facing ?? defaultFacing;
  if (cmdTargetX !== undefined && Math.abs(cmdTargetX - x) > 14) {
    facing = cmdTargetX < x ? -1 : 1;
    unitFacingMap.set(uid, { anchorX: x, facing, lastTime: time });
  } else if (prev) {
    const dx = x - prev.anchorX;
    if (dx > 1.8) {
      facing = 1;
      prev.anchorX = x;
    } else if (dx < -1.8) {
      facing = -1;
      prev.anchorX = x;
    }
    prev.facing = facing;
    prev.lastTime = time;
  } else {
    unitFacingMap.set(uid, { anchorX: x, facing, lastTime: time });
  }
  if (unitFacingMap.size > 260 && time - lastFacingPruneTime > 8) {
    lastFacingPruneTime = time;
    for (const [k, v] of unitFacingMap) {
      if (time - v.lastTime > 12) unitFacingMap.delete(k);
    }
  }
  return facing;
}

/**
 * Draws the unified RTS selection ring beneath a selected soldier or hero (emerald-gold default,
 * Sky-Cyan + Gold in colorblind mode) so mixed Hero + Soldier armies look completely cohesive.
 */
function drawUnifiedSelectionRing(
  ctx: CanvasRenderingContext2D,
  x: number,
  footY: number,
  rx: number,
  ry: number,
  time: number,
  uid: number
): void {
  const pulse = 0.72 + 0.28 * Math.sin(time * 6.0 + uid * 0.37);
  const ringStroke = activeColorblindMode ? '#38bdf8' : '#58f2a8';
  const rimGold = activeColorblindMode ? '#ffd43b' : '#ffd166';
  ctx.save();
  // Soft inner selection ground wash
  ctx.fillStyle = activeColorblindMode
    ? `rgba(56, 189, 248, ${0.14 * pulse})`
    : `rgba(88, 242, 168, ${0.14 * pulse})`;
  ctx.beginPath();
  ctx.ellipse(x, footY - 1.5, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crisp outer RTS selection ring
  ctx.strokeStyle = ringStroke;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.ellipse(x, footY - 1.5, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Delicate golden inner rim accent
  ctx.strokeStyle = rimGold;
  ctx.globalAlpha = 0.75 * pulse;
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.ellipse(x, footY - 1.5, rx * 0.86, ry * 0.84, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws subtle per-unit RTS stance micro-cues (`hold` shield anchor pip / `defend_base` home-shield echo).
 */
function drawUnitOrderMicroCue(
  ctx: CanvasRenderingContext2D,
  x: number,
  footY: number,
  cmdMode: UnitOrderMode | undefined,
  time: number,
  uid: number,
  isMounted: boolean
): void {
  if (cmdMode !== 'hold' && cmdMode !== 'defend_base') return;
  const pulse = 0.7 + 0.3 * Math.sin(time * 5.2 + uid);
  ctx.save();
  if (cmdMode === 'hold') {
    // Crisp miniature gilded-bronze shield pip tucked beside front base edge
    const px = x + (isMounted ? 22 : 16);
    const py = footY - 8;
    ctx.fillStyle = 'rgba(20, 14, 8, 0.88)';
    ctx.strokeStyle = activeColorblindMode ? '#ffd43b' : '#f2c66d';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(px, py - 5.5);
    ctx.lineTo(px + 4.4, py - 3.6);
    ctx.lineTo(px + 3.8, py + 1.8);
    ctx.lineTo(px, py + 5.2);
    ctx.lineTo(px - 3.8, py + 1.8);
    ctx.lineTo(px - 4.4, py - 3.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = activeColorblindMode ? '#38bdf8' : '#58f2a8';
    ctx.beginPath();
    ctx.arc(px, py - 0.3, 1.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // `defend_base`: gentle emerald-gold (or Sky-Cyan) home-shield pulse ring
    const rx = isMounted ? 28 : 20;
    const ry = rx * 0.36;
    ctx.strokeStyle = activeColorblindMode
      ? `rgba(56, 189, 248, ${0.52 * pulse})`
      : `rgba(82, 232, 162, ${0.52 * pulse})`;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 4]);
    ctx.lineDashOffset = -time * 16;
    ctx.beginPath();
    ctx.ellipse(x, footY - 1.5, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

function sampleHeroGhostHpRatio(uid: number, hpRatio: number, time: number): number {
  const clamped = Math.max(0, Math.min(1, hpRatio));
  let tr = heroGhostHpMap.get(uid);
  if (!tr) {
    tr = { ghostRatio: clamped, holdTimer: 0, lastRatio: clamped, lastTime: time };
    heroGhostHpMap.set(uid, tr);
    return clamped;
  }

  const rawDt = time - tr.lastTime;
  if (rawDt > 0.0001) {
    const dt = Math.min(0.08, rawDt);
    if (clamped < tr.lastRatio - 0.002) {
      // Fresh damage hit: briefly hold white-gold ghost trail before smoothly draining down
      tr.holdTimer = 0.22;
    }
    if (clamped >= tr.ghostRatio) {
      tr.ghostRatio = clamped;
      tr.holdTimer = 0;
    } else if (tr.holdTimer > 0) {
      tr.holdTimer = Math.max(0, tr.holdTimer - dt);
    } else {
      tr.ghostRatio = Math.max(clamped, tr.ghostRatio - dt * 0.62);
    }
    tr.lastRatio = clamped;
    tr.lastTime = time;
  }

  if (heroGhostHpMap.size > 96 && time - lastGhostPruneTime > 6) {
    lastGhostPruneTime = time;
    for (const [k, v] of heroGhostHpMap) {
      if (time - v.lastTime > 12) heroGhostHpMap.delete(k);
    }
  }
  return tr.ghostRatio;
}

const bossGhostHpMap = new Map<number, HeroGhostHpTrack>();
let lastBossGhostPruneTime = 0;

function sampleBossGhostHpRatio(uid: number, hpRatio: number, time: number): number {
  const clamped = Math.max(0, Math.min(1, hpRatio));
  let tr = bossGhostHpMap.get(uid);
  if (!tr) {
    tr = { ghostRatio: clamped, holdTimer: 0, lastRatio: clamped, lastTime: time };
    bossGhostHpMap.set(uid, tr);
    return clamped;
  }

  const rawDt = time - tr.lastTime;
  if (rawDt > 0.0001) {
    const dt = Math.min(0.08, rawDt);
    if (clamped < tr.lastRatio - 0.0015) {
      tr.holdTimer = 0.28;
    }
    if (clamped >= tr.ghostRatio) {
      tr.ghostRatio = clamped;
      tr.holdTimer = 0;
    } else if (tr.holdTimer > 0) {
      tr.holdTimer = Math.max(0, tr.holdTimer - dt);
    } else {
      tr.ghostRatio = Math.max(clamped, tr.ghostRatio - dt * 0.44);
    }
    tr.lastRatio = clamped;
    tr.lastTime = time;
  }

  if (bossGhostHpMap.size > 24 && time - lastBossGhostPruneTime > 8) {
    lastBossGhostPruneTime = time;
    for (const [k, v] of bossGhostHpMap) {
      if (time - v.lastTime > 16) bossGhostHpMap.delete(k);
    }
  }
  return tr.ghostRatio;
}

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
 * Computes tactile anticipation + strike lunge + elastic recovery.
 * When `attackAnim !== undefined`, strictly driven by `attackAnim > 0` so idle heroes/units
 * NEVER twitch, wind up, or swing weapons without a real enemy target!
 */
function computeAttackMotion(
  attackTimer: number,
  attackInterval: number,
  facing: 1 | -1,
  isEngaged: boolean,
  style: 'melee' | 'crossbow' | 'caster' | 'hero_melee',
  attackAnim?: number
): AttackAnimState {
  // Explicit GameEngine attackAnim path (zero phantom motion when attackAnim <= 0!)
  if (attackAnim !== undefined) {
    if (attackAnim <= 0) {
      return { lungeX: 0, tilt: 0, scaleX: 1, scaleY: 1, strikeGlow: 0 };
    }
    const animDur = 0.4;
    const t = Math.max(0, Math.min(1, 1 - attackAnim / animDur));

    if (style === 'crossbow') {
      const kick = Math.sin(Math.pow(t, 0.5) * Math.PI);
      return {
        lungeX: -facing * kick * 3.8,
        tilt: -facing * kick * 0.065,
        scaleX: 1 - kick * 0.035,
        scaleY: 1 + kick * 0.025,
        strikeGlow: t < 0.48 ? 1 - t / 0.48 : 0
      };
    }

    if (style === 'caster') {
      const pulse = Math.sin(Math.pow(t, 0.55) * Math.PI);
      return {
        lungeX: facing * pulse * 3.5,
        tilt: -facing * pulse * 0.065,
        scaleX: 1 - pulse * 0.02,
        scaleY: 1 + pulse * 0.04,
        strikeGlow: pulse
      };
    }

    const punch = Math.sin(Math.pow(t, 0.52) * Math.PI);
    const amp = style === 'hero_melee' ? 8.5 : 7.2;
    return {
      lungeX: facing * punch * amp,
      tilt: facing * punch * (style === 'hero_melee' ? 0.115 : 0.105),
      scaleX: 1 + punch * 0.065,
      scaleY: 1 - punch * 0.042,
      strikeGlow: t < 0.52 ? Math.sin((t / 0.52) * Math.PI) : 0
    };
  }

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
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const aspect = iw / ih;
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
  moveAmp: number,
  facing: 1 | -1 = 1
): void {
  const heroId = h.defId as string;
  const isAssault = h.stance === 'assault';
  const windFreq = isAssault ? 6.8 : 3.8;
  const flutter = Math.sin(time * windFreq + h.uid * 1.3);
  const flutter2 = Math.cos(time * (windFreq * 0.8) + h.uid * 2.1);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Two subtle fluttering silk wind-ribbons trailing behind hero shoulders/cape (`-facing` direction!)
  for (let i = 0; i < 2; i++) {
    const startX = h.x - facing * (10 + i * 4);
    const startY = footY - 56 + i * 11;
    const len = (20 + i * 7) * (isAssault ? 1.25 : 0.92) + moveAmp * 8;
    const endX = startX - facing * len;
    const endY = startY + 6 + (i === 0 ? flutter : flutter2) * (isAssault ? 5.5 : 3.2);
    const cpX = startX - facing * len * 0.52;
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

    // Subtle sunlit silk upper-fold sheen thread on primary cape ribbon
    if (i === 0) {
      const silkGrad = ctx.createLinearGradient(startX, startY - 1.2, endX, endY - 1.2);
      silkGrad.addColorStop(0, 'rgba(255, 240, 196, 0.78)');
      silkGrad.addColorStop(0.55, 'rgba(255, 214, 128, 0.32)');
      silkGrad.addColorStop(1, 'rgba(255, 214, 128, 0)');
      ctx.globalAlpha = (isAssault ? 0.34 : 0.24) + 0.06 * Math.sin(time * 4.2 + h.uid);
      ctx.strokeStyle = silkGrad;
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(startX + facing * 1, startY - 1.3);
      ctx.quadraticCurveTo(cpX, cpY - 1.4, endX + facing * 2, endY - 1.0);
      ctx.stroke();
    }
  }

  // Zhao Yun silver-dragon subtle spear aura sparks projecting forward along `facing`
  if (heroId === 'zhaoyun') {
    for (let s = 0; s < 3; s++) {
      const p = (time * 1.9 + s * 0.33 + h.uid * 0.17) % 1;
      const sx = h.x + facing * (12 + p * 26);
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
  attackInterval: number,
  facing: 1 | -1 = 1
): void {
  const heroId = h.defId as string;
  const inCombat = Boolean((h as { inCombat?: boolean }).inCombat);
  const isAttacking = (h.attackAnim ?? 0) > 0;
  const activeCombat = inCombat || isAttacking;

  if (heroId === 'huangzhong') {
    // Calm sunlit arrowhead glimmer when idle; taut bowstring draw-charge & snipe glint ONLY in combat!
    const drawCharge =
      activeCombat && h.attackTimer < 0.35 && h.attackTimer > 0 ? 1 - h.attackTimer / 0.35 : 0;
    const justFired = isAttacking || (activeCombat && attackInterval - h.attackTimer >= 0 && attackInterval - h.attackTimer < 0.2);
    const intensity = !activeCombat
      ? 0.24 + 0.06 * Math.sin(time * 2.8 + h.uid)
      : justFired
      ? 0.92
      : 0.42 + drawCharge * 0.45 + 0.1 * Math.sin(time * 7 + h.uid);
    const tipX = h.x + facing * 31;
    const tipY = footY - 54;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(tipX, tipY, 1, tipX, tipY, (activeCombat ? 11 : 7.5) + drawCharge * 5);
    g.addColorStop(0, `rgba(255, 250, 198, ${intensity})`);
    g.addColorStop(0.5, `rgba(255, 196, 68, ${intensity * 0.55})`);
    g.addColorStop(1, 'rgba(255, 140, 24, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(tipX, tipY, (activeCombat ? 11 : 7.5) + drawCharge * 5, 0, Math.PI * 2);
    ctx.fill();

    // 4-point sniper star glint ONLY when drawing/firing in combat
    if (activeCombat) {
      ctx.strokeStyle = `rgba(255, 244, 178, ${intensity * 0.85})`;
      ctx.lineWidth = 1.2;
      const arm = 5 + drawCharge * 3.5;
      ctx.beginPath();
      ctx.moveTo(tipX - arm, tipY);
      ctx.lineTo(tipX + arm, tipY);
      ctx.moveTo(tipX, tipY - arm);
      ctx.lineTo(tipX, tipY + arm);
      ctx.stroke();
    }
    ctx.restore();
  } else if (heroId === 'sunshangxiang') {
    const rings = [
      { x: h.x + facing * 23, y: footY - 60, r: 9.5 },
      { x: h.x - facing * 14, y: footY - 34, r: 8.5 }
    ];
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (!activeCombat) {
      // Serene golden-azure sunlight shimmer on idle chakrams (zero combat crackling)
      const calm = 0.22 + 0.08 * Math.sin(time * 3.2 + h.uid);
      for (const ring of rings) {
        const g = ctx.createRadialGradient(ring.x, ring.y, 1, ring.x, ring.y, ring.r);
        g.addColorStop(0, `rgba(220, 244, 255, ${calm})`);
        g.addColorStop(1, 'rgba(130, 210, 255, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Crackling electric chakram sparks dancing around her twin gilded rings during combat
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
    }
    ctx.restore();
  } else if (heroId === 'lubu' && h.stance === 'guard') {
    // Crimson-gold glint on Lu Bu's Sky Piercer Halberd crescent blades in Guard stance (aligned with `facing`!)
    const gx = h.x + facing * 31;
    const gy = footY - 52;
    const flicker = activeCombat
      ? 0.45 + 0.25 * Math.sin(time * 11 + h.uid)
      : 0.26 + 0.08 * Math.sin(time * 3.0 + h.uid);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(gx, gy, 1, gx, gy, activeCombat ? 12 : 9);
    g.addColorStop(0, `rgba(255, 224, 152, ${flicker})`);
    g.addColorStop(0.55, `rgba(255, 86, 38, ${flicker * 0.55})`);
    g.addColorStop(1, 'rgba(200, 24, 16, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(gx, gy, activeCombat ? 12 : 9, 0, Math.PI * 2);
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
 * Draws a real faceted grey granite boulder cradled inside the Lv.1 Trebuchet's resting leather sling.
 */
function drawTrebuchetStoneSling(
  ctx: CanvasRenderingContext2D,
  slingX: number,
  slingY: number,
  tension: number
): void {
  ctx.save();
  ctx.translate(slingX, slingY + tension * 1.8);

  // Subtle dark contact shadow inside pouch
  ctx.fillStyle = 'rgba(18, 14, 10, 0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 2.8, 7.6, 4.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Natural faceted 8-sided grey granite stone
  const rockGrad = ctx.createLinearGradient(-7, -6, 7, 6);
  rockGrad.addColorStop(0, '#c6bdb0');
  rockGrad.addColorStop(0.48, '#7e756a');
  rockGrad.addColorStop(1, '#322d27');
  ctx.fillStyle = rockGrad;
  ctx.beginPath();
  ctx.moveTo(-6.8, -1.6);
  ctx.lineTo(-4.0, -5.8);
  ctx.lineTo(1.8, -6.2);
  ctx.lineTo(6.6, -2.2);
  ctx.lineTo(6.2, 3.2);
  ctx.lineTo(1.6, 5.8);
  ctx.lineTo(-4.4, 4.8);
  ctx.lineTo(-7.0, 1.4);
  ctx.closePath();
  ctx.fill();

  // Sunlit top-left granite bevel plane
  ctx.fillStyle = 'rgba(226, 219, 206, 0.52)';
  ctx.beginPath();
  ctx.moveTo(-5.8, -1.4);
  ctx.lineTo(-3.4, -5.0);
  ctx.lineTo(1.2, -5.2);
  ctx.lineTo(-0.4, -0.8);
  ctx.closePath();
  ctx.fill();

  // Weathering fissure crack + woven leather sling harness straps
  ctx.strokeStyle = 'rgba(34, 28, 22, 0.72)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(-1.2, -3.4);
  ctx.lineTo(1.5, 0.4);
  ctx.lineTo(3.8, 2.8);
  ctx.stroke();

  ctx.strokeStyle = '#6c4928';
  ctx.lineWidth = 1.45;
  ctx.beginPath();
  ctx.moveTo(-6.2, -1.5);
  ctx.quadraticCurveTo(0, 5.8, 6.2, -1.0);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws flickering flames & embers on the Trebuchet's hanging fireball sling (Lv.2+ fire/meteor tiers).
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
  gear: HeroGearVisual,
  facing: 1 | -1 = 1
): void {
  if (gear.count <= 0) return;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  if (gear.rarity === 'rare') {
    // Subtle crisp sapphire-steel sparkle near weapon/shoulder (aligned with hero `facing`)
    const p = (time * 1.4 + uid * 0.27) % 1;
    const sx = x + facing * (16 + Math.sin(time * 2.5 + uid) * 6);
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
    // Periodic diagonal weapon sheen glint aligned with hero `facing`
    const sheenPhase = (time * 0.9 + uid * 0.31) % 1;
    if (sheenPhase < 0.32) {
      const u = sheenPhase / 0.32;
      const gx = x + facing * (12 + u * 16);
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
// Hero Silhouette Depth Separation, Top-Left Sun Rim-Light & Voice Ripples
// ---------------------------------------------------------------------------

/**
 * Draws a restrained dark-gold ambient depth cushion beneath/behind a hero silhouette
 * so all 12 warlords stay crisp and 3D across bright loess, blue river, dark oil-grass,
 * or mountain terrain without cartoon outlines or visual glare.
 */
function drawHeroDepthContrastHalo(
  ctx: CanvasRenderingContext2D,
  x: number,
  footY: number,
  isMountedHero: boolean
): void {
  ctx.save();
  // Grounded soft dark ambient pool merging smoothly into terrain
  const baseRx = isMountedHero ? 40 : 32;
  const baseRy = isMountedHero ? 15 : 12;
  const floorGrad = ctx.createRadialGradient(x, footY - 2, 4, x, footY - 2, baseRx);
  floorGrad.addColorStop(0, 'rgba(14, 9, 5, 0.36)');
  floorGrad.addColorStop(0.62, 'rgba(30, 21, 12, 0.20)');
  floorGrad.addColorStop(0.84, 'rgba(154, 118, 56, 0.14)');
  floorGrad.addColorStop(1, 'rgba(154, 118, 56, 0)');
  ctx.fillStyle = floorGrad;
  ctx.beginPath();
  ctx.ellipse(x, footY - 2, baseRx, baseRy, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ultra-subtle vertical torso backdrop contrast vignette (keeps armor edges razor-readable!)
  const midY = footY - (isMountedHero ? 44 : 42);
  const bodyR = isMountedHero ? 44 : 36;
  const bodyGrad = ctx.createRadialGradient(x, midY, 6, x, midY, bodyR);
  bodyGrad.addColorStop(0, 'rgba(14, 10, 6, 0.24)');
  bodyGrad.addColorStop(0.62, 'rgba(22, 16, 10, 0.10)');
  bodyGrad.addColorStop(1, 'rgba(22, 16, 10, 0)');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(x, midY, bodyR * 0.86, bodyR * 1.05, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Applies a delicate top-left warm golden-hour sunlight rim sheen along a hero's upper-left
 * helmet, pauldron, and weapon shoulder contour to enhance 3D metallic & silk richness.
 */
function drawHeroSunRimAccent(
  ctx: CanvasRenderingContext2D,
  x: number,
  footY: number,
  isMountedHero: boolean,
  time: number,
  uid: number
): void {
  const shimmer = 0.86 + 0.14 * Math.sin(time * 2.6 + uid * 1.7);
  const rx = x - (isMountedHero ? 14 : 11);
  const ry = footY - (isMountedHero ? 62 : 59);
  const rad = isMountedHero ? 25 : 21;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const rimGrad = ctx.createRadialGradient(rx - 3, ry - 4, 1.5, rx, ry, rad);
  rimGrad.addColorStop(0, `rgba(255, 244, 204, ${0.24 * shimmer})`);
  rimGrad.addColorStop(0.45, `rgba(255, 206, 114, ${0.11 * shimmer})`);
  rimGrad.addColorStop(1, 'rgba(255, 178, 72, 0)');
  ctx.fillStyle = rimGrad;
  ctx.beginPath();
  ctx.ellipse(rx, ry, rad, rad * 0.72, -0.58, 0, Math.PI * 2);
  ctx.fill();

  // Crisp subtle top-left pauldron/crest sunlight rim arc
  ctx.strokeStyle = `rgba(255, 240, 188, ${0.28 * shimmer})`;
  ctx.lineWidth = 1.15;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x - 1, footY - (isMountedHero ? 56 : 53), isMountedHero ? 20 : 17, Math.PI * 1.08, Math.PI * 1.52);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws graceful concentric golden ground acoustic ripples while a hero's voice line plays.
 */
function drawHeroVoiceRipples(
  ctx: CanvasRenderingContext2D,
  x: number,
  footY: number,
  isMountedHero: boolean,
  time: number,
  uid: number
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const baseRx = isMountedHero ? 34 : 28;
  const baseRy = isMountedHero ? 12.5 : 10.5;

  for (let i = 0; i < 2; i++) {
    const p = (time * 1.25 + i * 0.5 + uid * 0.07) % 1;
    const rx = baseRx + p * 22;
    const ry = baseRy + p * 8.2;
    const alpha = Math.sin(p * Math.PI) * 0.68;

    ctx.strokeStyle = i === 0 ? `rgba(255, 232, 146, ${alpha})` : `rgba(255, 198, 84, ${alpha * 0.85})`;
    ctx.lineWidth = 1.6 * (1 - p * 0.45);
    ctx.beginPath();
    ctx.ellipse(x, footY - 2, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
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
  gearVisual?: HeroGearVisual,
  isSpeaking = false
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

  // Subtle dark-gold depth contrast halo keeping hero silhouette crisp against any map biome
  drawHeroDepthContrastHalo(ctx, h.x, footY, isMountedHero);

  ctx.save();
  // Golden ground acoustic ripples when hero is delivering a voice line
  if (isSpeaking) {
    drawHeroVoiceRipples(ctx, h.x, footY, isMountedHero, time, h.uid);
  }

  // Divine Equipment Ground Emblem (behind stance ring & hero sprite)
  if (gearVisual && gearVisual.count > 0) {
    drawHeroGearGroundAura(ctx, h.x, footY, h.uid, time, gearVisual, isMountedHero);
  }

  // Selection golden (or unified emerald-gold / Sky-Cyan in colorblind mode) tactical ring
  if (isSelected) {
    drawUnifiedSelectionRing(
      ctx,
      h.x,
      footY,
      isMountedHero ? 39 : 34,
      isMountedHero ? 14.5 : 13,
      time,
      h.uid
    );
  }
  drawUnitOrderMicroCue(ctx, h.x, footY, h.cmdMode, time, h.uid, isMountedHero);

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

  const hpPctGround = Math.max(0, Math.min(1, h.hp / Math.max(1, h.maxHp)));
  const isWounded = hpPctGround <= 0.45;
  const isHealing =
    ((h as { healingTimer?: number }).healingTimer ?? 0) > 0 ||
    Boolean((h as { inMedicalCamp?: boolean }).inMedicalCamp);

  // Wounded Crimson Heartbeat Ground Warning Ring (`hp <= 45%`)
  if (isWounded && !isHealing) {
    const beatRaw = (time * 1.85 + h.uid * 0.13) % 1;
    const doubleBeat =
      beatRaw < 0.22
        ? Math.sin((beatRaw / 0.22) * Math.PI)
        : beatRaw > 0.3 && beatRaw < 0.52
        ? Math.sin(((beatRaw - 0.3) / 0.22) * Math.PI) * 0.72
        : 0;
    const warnRx = (isMountedHero ? 38 : 33) + doubleBeat * 5.5;
    const warnRy = (isMountedHero ? 14 : 12.5) + doubleBeat * 2.2;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const wg = ctx.createRadialGradient(h.x, footY - 2, 8, h.x, footY - 2, warnRx + 6);
    wg.addColorStop(0, 'rgba(255, 45, 58, 0.02)');
    wg.addColorStop(0.7, `rgba(255, 52, 66, ${0.22 + doubleBeat * 0.32})`);
    wg.addColorStop(1, 'rgba(220, 20, 32, 0)');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.ellipse(h.x, footY - 2, warnRx + 6, warnRy + 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = `rgba(255, 68, 78, ${0.52 + doubleBeat * 0.42})`;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(h.x, footY - 2, warnRx, warnRy, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Medical Rejuvenation Ground Rotating Emerald-Gold Lotus Healing Ring (`healingTimer > 0` or `inMedicalCamp`)
  if (isHealing) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const hRx = isMountedHero ? 42 : 36;
    const hRy = isMountedHero ? 15.5 : 13.5;
    const hpulse = 0.65 + 0.35 * Math.sin(time * 5.6 + h.uid);

    const hg = ctx.createRadialGradient(h.x, footY - 2, 4, h.x, footY - 2, hRx * 1.15);
    hg.addColorStop(0, `rgba(116, 255, 184, ${0.38 * hpulse})`);
    hg.addColorStop(0.62, `rgba(42, 224, 134, ${0.28 * hpulse})`);
    hg.addColorStop(1, 'rgba(28, 175, 96, 0)');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.ellipse(h.x, footY - 2, hRx * 1.15, hRy * 1.15, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rotating 6-petal emerald & pale-gold lotus healing emblem flat on ground
    ctx.translate(h.x, footY - 2);
    ctx.scale(1, hRy / hRx);
    ctx.rotate(time * 0.95 + h.uid);
    ctx.strokeStyle = `rgba(92, 255, 168, ${0.84 * hpulse})`;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.arc(0, 0, hRx, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 240, 172, 0.58)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(0, 0, hRx * 0.72, 0, Math.PI * 2);
    ctx.stroke();

    for (let p = 0; p < 6; p++) {
      const a = (p * Math.PI * 2) / 6;
      ctx.save();
      ctx.translate(Math.cos(a) * hRx * 0.85, Math.sin(a) * hRx * 0.85);
      ctx.rotate(a);
      ctx.fillStyle = p % 2 === 0 ? 'rgba(112, 255, 178, 0.82)' : 'rgba(255, 238, 158, 0.72)';
      ctx.beginPath();
      ctx.moveTo(6.5, 0);
      ctx.quadraticCurveTo(0, 3.8, -5.2, 0);
      ctx.quadraticCurveTo(0, -3.8, 6.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  ctx.restore();

  const heroFacing = resolveUnitFacing(
    h.uid + 950000,
    h.x,
    time,
    h.facing,
    h.cmdTargetX,
    1
  );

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
      facing: heroFacing,
      scale: isMountedLubu ? 1.15 : 1.12
    };

    if (h.dashTimer > 0) {
      drawCavalryDashAfterimage(ctx, cavalryParams);
    }

    drawAnimatedCavalry(ctx, cavalryParams);
  } else {
    // Standing / Marching Hero Animation with calm idle poise & strict combat-only attack recoil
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
    const inCombat = Boolean((h as { inCombat?: boolean }).inCombat);
    const isActivelyAttacking = (h.attackAnim ?? 0) > 0 || h.skillAnimTimer > 0;
    const footTrack = sampleFootMotion(h.uid, h.x, h.y, time, undefined, false, 8.6);
    const atkMotion = computeAttackMotion(
      h.attackTimer,
      def.attackInterval,
      heroFacing,
      inCombat,
      atkStyle,
      h.attackAnim
    );

    // Advancing footstep shadows & dust puffs for melee heroes walking forward
    if (footTrack.moveAmp > 0.15) {
      drawMarchStrideShadows(ctx, h.x, footY, footTrack.stridePhase, footTrack.moveAmp, 8.5);
      drawFootDustPuffs(ctx, h.x, footY, footTrack.stridePhase, heroFacing, footTrack.moveAmp, h.uid, 1.1);
    }

    // Subtle fluttering cape / banner wind shimmer behind shoulders + distinctive hero auras
    drawHeroCapeShimmer(ctx, h, def, time, footY, footTrack.moveAmp, heroFacing);

    // Dignified calm breathing when idle; dynamic assault breath & recoil strictly during combat/movement
    const isCalmIdle = !inCombat && !isActivelyAttacking && footTrack.moveAmp < 0.08;
    const breath = isCalmIdle
      ? Math.sin(time * 2.4 + h.uid)
      : Math.sin(time * (h.stance === 'assault' ? 6.2 : 3.4) + h.uid);
    const marchBounce =
      footTrack.moveAmp > 0.1 ? Math.abs(Math.sin(footTrack.stridePhase)) * 3.0 * footTrack.moveAmp : 0;
    const breathScaleY = isCalmIdle ? 0.012 : 0.022;
    const breathScaleX = isCalmIdle ? 0.007 : 0.013;
    const scaleY = (1 + breath * breathScaleY) * (isActivelyAttacking ? atkMotion.scaleY : 1);
    const scaleX = (1 - breath * breathScaleX) * (isActivelyAttacking ? atkMotion.scaleX : 1);
    const skillLungeX = h.skillAnimTimer > 0 ? heroFacing * Math.sin(h.skillAnimTimer * 18) * 6 : 0;
    const atkLungeX = isActivelyAttacking ? atkMotion.lungeX : 0;
    const atkTilt = isActivelyAttacking ? atkMotion.tilt : 0;
    const marchTilt = heroFacing * footTrack.moveAmp * Math.cos(footTrack.stridePhase) * 0.036;
    const baseTilt = isCalmIdle
      ? 0
      : h.stance === 'assault' && inCombat
      ? heroFacing * (0.035 + breath * 0.016)
      : heroFacing * breath * 0.008;
    const tilt = baseTilt + marchTilt + atkTilt;

    const spriteKey = `hero_${h.defId}` as AssetKey;
    const img = assets.get(spriteKey);
    const heroScaleSign = heroFacing * getAssetNativeFacing(spriteKey);

    if (img) {
      // Zhao Yun Silver-Dragon dash phantom afterimages during 七进七出 (mirrored accurately by `heroFacing`!)
      if (h.dashTimer > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let g = 1; g <= 3; g++) {
          ctx.globalAlpha = 0.42 - g * 0.1;
          drawBottomAnchoredSprite(
            ctx,
            img,
            h.x - heroFacing * g * 24,
            footY - 2,
            88,
            96,
            heroScaleSign * 1.05,
            0.96,
            heroFacing * 0.08
          );
        }
        const beamX0 = h.x - heroFacing * 90;
        const beamX1 = h.x + heroFacing * 180;
        const beam = ctx.createLinearGradient(beamX0, h.y, beamX1, h.y);
        beam.addColorStop(0, 'rgba(120, 220, 255, 0)');
        beam.addColorStop(0.5, 'rgba(180, 242, 255, 0.55)');
        beam.addColorStop(1, 'rgba(120, 220, 255, 0)');
        ctx.globalAlpha = 0.8;
        ctx.fillStyle = beam;
        ctx.fillRect(Math.min(beamX0, beamX1), h.y - 16, Math.abs(beamX1 - beamX0), 32);
        ctx.restore();
      }

      // Mirror cleanly via `heroFacing * getAssetNativeFacing(spriteKey)` so every hero faces exact attack/march direction!
      drawBottomAnchoredSprite(
        ctx,
        img,
        h.x + skillLungeX + atkLungeX,
        footY - marchBounce - (!isCalmIdle && h.stance === 'assault' ? Math.abs(breath) * 1.4 : 0),
        heroId === 'lubu' ? 96 : 88,
        heroId === 'lubu' ? 104 : 96,
        heroScaleSign * scaleX,
        scaleY,
        tilt
      );

      // Foreground distinctive weapon shimmer (calm when idle, heightened in combat)
      drawHeroForegroundAccent(ctx, h, time, footY, def.attackInterval, heroFacing);

      // Bold 3-stage hero weapon swing / thrust / bow-draw / spell-fan overlay strictly on real attacks!
      drawHeroAttackWeaponOverlay(
        ctx,
        heroId,
        h.uid,
        h.x,
        h.y,
        footY,
        heroFacing,
        time,
        h.attackTimer,
        def.attackInterval,
        h.attackAnim,
        def.accentColor
      );

      // Subtle weapon swing / spell cast accent glint strictly during active strike
      if (isActivelyAttacking && atkMotion.strikeGlow > 0.1) {
        drawMeleeThrustGlint(ctx, h.x + atkLungeX * 0.6, h.y - 8, heroFacing, atkMotion.strikeGlow, def.accentColor);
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

  // Warm top-left golden-hour rim light caressing hero armor & weapon contour
  drawHeroSunRimAccent(ctx, h.x, footY, isMountedHero, time, h.uid);

  // Foreground divine equipment sheen & ember motes over the hero sprite (weapon glints follow `heroFacing`!)
  if (gearVisual && gearVisual.count > 0) {
    drawHeroGearForegroundAura(ctx, h.x, footY, h.uid, time, gearVisual, heroFacing);
  }

  // Foreground Medical Rejuvenation VFX: rising luminous emerald `✚` cross particles & soft green bloom!
  if (isHealing) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const healGlow = ctx.createRadialGradient(h.x, footY - 38, 4, h.x, footY - 38, 38);
    healGlow.addColorStop(0, 'rgba(128, 255, 188, 0.28)');
    healGlow.addColorStop(0.6, 'rgba(42, 226, 134, 0.14)');
    healGlow.addColorStop(1, 'rgba(30, 180, 100, 0)');
    ctx.fillStyle = healGlow;
    ctx.beginPath();
    ctx.arc(h.x, footY - 38, 38, 0, Math.PI * 2);
    ctx.fill();

    // 5 rising bright emerald-jade `✚` medical cross motes
    for (let i = 0; i < 5; i++) {
      const p = (time * 1.12 + i * 0.2 + h.uid * 0.17) % 1;
      const cx = h.x + Math.sin(time * 2.4 + i * 2.2 + h.uid) * 23;
      const cy = footY - 10 - p * 74;
      const a = Math.sin(p * Math.PI) * 0.94;
      const arm = (3.4 + (i % 2) * 1.1) * (1 - p * 0.25);
      const thick = Math.max(1.3, arm * 0.38);

      ctx.fillStyle = i % 2 === 0 ? `rgba(128, 255, 182, ${a})` : `rgba(218, 255, 214, ${a})`;
      ctx.fillRect(cx - arm, cy - thick / 2, arm * 2, thick);
      ctx.fillRect(cx - thick / 2, cy - arm, thick, arm * 2);
    }
    ctx.restore();
  }

  // ==================== Commercial-Grade Hero HP Bar, Nameplate & Medical Badges ====================
  const barW = 66;
  const hpH = 7;
  const rageH = 3;
  const bx = h.x - barW / 2;
  const rawBy = footY - (isMountedLubu ? 105 : isMountedZhaoyun ? 98 : heroId === 'lubu' ? 99 : 94);
  // Top safe-zone clamp ensures Row-0 heroes NEVER clip their HP bar or nameplate off the top edge!
  const by = Math.max(26, rawBy);

  const hpPct = Math.max(0, Math.min(1, h.hp / Math.max(1, h.maxHp)));
  const ghostPct = sampleHeroGhostHpRatio(h.uid, hpPct, time);

  ctx.save();
  // Name badge pill
  ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  const label = `${def.name}·${h.stance === 'guard' ? '守' : '攻'}`;
  const tw = ctx.measureText(label).width + 10;
  ctx.fillStyle = 'rgba(18, 12, 8, 0.86)';
  ctx.beginPath();
  ctx.roundRect(h.x - tw / 2, by - 16, tw, 14, 4);
  ctx.fill();
  ctx.strokeStyle =
    isSpeaking
      ? '#ffe278'
      : isHealing
      ? '#5ef5a8'
      : isWounded
      ? '#ff5e6c'
      : gearVisual && gearVisual.count > 0
      ? gearVisual.rarity === 'legendary'
        ? '#ffd166'
        : gearVisual.rarity === 'epic'
        ? '#d48cff'
        : '#6ec4ff'
      : h.stance === 'guard'
      ? 'rgba(116, 208, 255, 0.72)'
      : 'rgba(255, 124, 92, 0.82)';
  ctx.lineWidth = isSpeaking || isWounded || isHealing || (gearVisual && gearVisual.rarity === 'legendary') ? 1.45 : 1;
  ctx.stroke();
  ctx.fillStyle =
    isSpeaking
      ? '#fff6cc'
      : isHealing
      ? '#b8ffd8'
      : isWounded
      ? '#ffc2c8'
      : h.stance === 'guard'
      ? '#b8e8ff'
      : '#ffd2b8';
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

  // Urgent `➕ 需医治` First-Aid Alert Badge (when hp <= 45% & not currently healing)
  // OR luminous emerald `✚ 医治中` badge while healing!
  if (isWounded && !isHealing) {
    const tremorX = Math.sin(time * 22 + h.uid) * 1.15;
    const bobY = Math.sin(time * 6.5 + h.uid) * 1.6;
    const medY = Math.max(8, by - 25 + bobY);
    const medText = '➕ 需医治';
    ctx.font = 'bold 9.5px "Microsoft YaHei", sans-serif';
    const mw = ctx.measureText(medText).width + 10;

    ctx.fillStyle = 'rgba(156, 20, 28, 0.94)';
    ctx.beginPath();
    ctx.roundRect(h.x - mw / 2 + tremorX, medY - 7, mw, 14, 4.5);
    ctx.fill();
    ctx.strokeStyle = '#52f59e';
    ctx.lineWidth = 1.45;
    ctx.stroke();

    ctx.fillStyle = '#e8fff2';
    ctx.textBaseline = 'middle';
    ctx.fillText(medText, h.x + tremorX, medY + 0.4);
    ctx.textBaseline = 'alphabetic';
  } else if (isHealing) {
    const bobY = Math.sin(time * 5.2 + h.uid) * 1.4;
    const medY = Math.max(8, by - 25 + bobY);
    const medText = '✚ 医治中';
    ctx.font = 'bold 9.5px "Microsoft YaHei", sans-serif';
    const mw = ctx.measureText(medText).width + 10;

    ctx.fillStyle = 'rgba(14, 72, 42, 0.92)';
    ctx.beginPath();
    ctx.roundRect(h.x - mw / 2, medY - 7, mw, 14, 4.5);
    ctx.fill();
    ctx.strokeStyle = '#7dffb8';
    ctx.lineWidth = 1.35;
    ctx.stroke();

    ctx.fillStyle = '#dcffeb';
    ctx.textBaseline = 'middle';
    ctx.fillText(medText, h.x, medY + 0.4);
    ctx.textBaseline = 'alphabetic';
  }

  // Gilded Dark-Bronze Framed 66×7 HP Bar + 3px Rage Bar
  const totalBarH = hpH + 1 + rageH + 2;
  ctx.fillStyle = 'rgba(10, 7, 5, 0.92)';
  ctx.beginPath();
  ctx.roundRect(bx - 1.5, by - 1, barW + 3, totalBarH + 1, 2.5);
  ctx.fill();

  // Outer gilded dark-bronze frame
  ctx.strokeStyle = isWounded && !isHealing ? '#ff6b72' : '#c2964b';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // 1. White-Gold Delayed Damage Ghost Trail
  if (ghostPct > hpPct + 0.004) {
    const ghostGrad = ctx.createLinearGradient(bx, by, bx + barW, by);
    ghostGrad.addColorStop(0, '#fff5cc');
    ghostGrad.addColorStop(1, '#f2c76e');
    ctx.fillStyle = ghostGrad;
    ctx.fillRect(bx, by + 0.5, barW * ghostPct, hpH);
  }

  // 2. Dynamic Color HP Fill (>60% Emerald / Sky-Cyan in colorblind mode, 35–60% Gold, <35% Crimson / Vivid Orange)
  const hpGrad = ctx.createLinearGradient(bx, by + 0.5, bx + barW, by + hpH);
  if (activeColorblindMode) {
    if (hpPct > 0.6) {
      hpGrad.addColorStop(0, '#0284c7');
      hpGrad.addColorStop(0.55, '#38bdf8');
      hpGrad.addColorStop(1, '#bae6fd');
    } else if (hpPct >= 0.35) {
      hpGrad.addColorStop(0, '#b45309');
      hpGrad.addColorStop(0.55, '#ffd43b');
      hpGrad.addColorStop(1, '#fef08a');
    } else {
      const critPulse = 0.5 + 0.5 * Math.sin(time * 9.5 + h.uid);
      hpGrad.addColorStop(0, critPulse > 0.5 ? '#c25100' : '#9a3412');
      hpGrad.addColorStop(0.55, critPulse > 0.5 ? '#ff8c1a' : '#ea580c');
      hpGrad.addColorStop(1, critPulse > 0.5 ? '#ffd08a' : '#fb923c');
    }
  } else if (hpPct > 0.6) {
    hpGrad.addColorStop(0, '#1ea85d');
    hpGrad.addColorStop(0.55, '#46dd84');
    hpGrad.addColorStop(1, '#84f7b2');
  } else if (hpPct >= 0.35) {
    hpGrad.addColorStop(0, '#cf7a12');
    hpGrad.addColorStop(0.55, '#f4b436');
    hpGrad.addColorStop(1, '#ffe078');
  } else {
    const critPulse = 0.5 + 0.5 * Math.sin(time * 9.5 + h.uid);
    hpGrad.addColorStop(0, critPulse > 0.5 ? '#c41c28' : '#96121b');
    hpGrad.addColorStop(0.55, critPulse > 0.5 ? '#ff4d5a' : '#df2a36');
    hpGrad.addColorStop(1, critPulse > 0.5 ? '#ff8b8b' : '#ff5964');
  }
  ctx.fillStyle = hpGrad;
  ctx.fillRect(bx, by + 0.5, barW * hpPct, hpH);

  // Subtle top glass specular bevel across filled HP bar
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillRect(bx, by + 0.5, barW * hpPct, 2);

  // 3. Crisp 250 HP Segment Tick Lines (heavier notch every 1000 HP)
  if (h.maxHp >= 300) {
    const stepHp = 250;
    for (let mark = stepHp; mark < h.maxHp; mark += stepHp) {
      const mx = bx + (mark / h.maxHp) * barW;
      const isMajor = mark % 1000 === 0;
      ctx.fillStyle = isMajor ? 'rgba(10, 6, 4, 0.72)' : 'rgba(12, 8, 5, 0.48)';
      ctx.fillRect(mx - (isMajor ? 0.65 : 0.45), by + 0.5, isMajor ? 1.3 : 0.9, isMajor ? hpH : hpH * 0.72);
    }
  }

  // 4. Crisp Compact Numeric HP Readout tucked cleanly on right edge of bar
  ctx.font = 'bold 8.5px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const hpNum = `${Math.max(0, Math.ceil(h.hp))}`;
  ctx.strokeStyle = 'rgba(10, 6, 4, 0.92)';
  ctx.lineWidth = 2.4;
  ctx.strokeText(hpNum, bx + barW + 3.5, by + hpH * 0.55);
  ctx.fillStyle = hpPct < 0.35 ? '#ff99a0' : hpPct < 0.6 ? '#ffe494' : '#d8ffea';
  ctx.fillText(hpNum, bx + barW + 3.5, by + hpH * 0.55);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // 5. Crisp 3px Rage Bar directly below HP bar
  const rageY = by + hpH + 1.5;
  ctx.fillStyle = 'rgba(24, 16, 10, 0.9)';
  ctx.fillRect(bx, rageY, barW, rageH);
  ctx.fillStyle = h.rage >= 100 ? '#fff099' : '#e89d2b';
  ctx.fillRect(bx, rageY, barW * Math.max(0, Math.min(1, h.rage / 100)), rageH);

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

  // Luminous golden voice indicator `🔊` + animated acoustic wave arcs beside nameplate while speaking
  if (isSpeaking) {
    const voicePulse = 0.78 + 0.22 * Math.sin(time * 10 + h.uid);
    const vx = h.x + tw / 2 + (h.rage >= 100 ? 22 : 9.5);
    const vy = by - 9.2;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const vg = ctx.createRadialGradient(vx, vy, 1, vx, vy, 12);
    vg.addColorStop(0, `rgba(255, 236, 150, ${0.58 * voicePulse})`);
    vg.addColorStop(1, 'rgba(255, 184, 52, 0)');
    ctx.fillStyle = vg;
    ctx.beginPath();
    ctx.arc(vx, vy, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = 'rgba(42, 26, 10, 0.92)';
    ctx.strokeStyle = '#ffe278';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(vx, vy, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = '9px "Segoe UI Emoji", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff5be';
    ctx.fillText('🔊', vx, vy + 0.4);

    // Delicate pulsing golden soundwave arc radiating outward
    const arcP = (time * 2.2 + h.uid * 0.2) % 1;
    ctx.strokeStyle = `rgba(255, 234, 142, ${Math.sin(arcP * Math.PI) * 0.85})`;
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.arc(vx + 2, vy, 7.5 + arcP * 4.5, -0.7, 0.7);
    ctx.stroke();
    ctx.textBaseline = 'alphabetic';
  }
  ctx.restore();
}

/**
 * Draws wooden scaffolding poles, cross-braces, hammering sparks, and a high-contrast
 * golden construction progress bar while an Artisan is upgrading a building.
 */
function drawBuildingScaffoldingAndProgress(
  ctx: CanvasRenderingContext2D,
  cx: number,
  footY: number,
  drawW: number,
  drawH: number,
  progress: number,
  targetLevel: number,
  time: number,
  uid: number
): void {
  const halfW = Math.max(36, drawW * 0.46);
  const topY = footY - Math.max(58, drawH * 0.84);

  ctx.save();
  // Translucent timber scaffolding poles & cross-braces framing the building
  ctx.globalAlpha = 0.72;
  ctx.strokeStyle = '#9c7140';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  // Left & right vertical bamboo/timber poles
  ctx.moveTo(cx - halfW, footY - 2);
  ctx.lineTo(cx - halfW + 2, topY);
  ctx.moveTo(cx + halfW, footY - 2);
  ctx.lineTo(cx + halfW - 2, topY);
  // Two horizontal walkway beams
  const midY = footY - (footY - topY) * 0.52;
  ctx.moveTo(cx - halfW - 3, midY);
  ctx.lineTo(cx + halfW + 3, midY);
  ctx.moveTo(cx - halfW - 1, topY + 6);
  ctx.lineTo(cx + halfW + 1, topY + 6);
  ctx.stroke();

  // Diagonal X-bracing & rope lashings
  ctx.strokeStyle = '#734f28';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - halfW, footY - 4);
  ctx.lineTo(cx - halfW + 16, midY);
  ctx.moveTo(cx + halfW, footY - 4);
  ctx.lineTo(cx + halfW - 16, midY);
  ctx.moveTo(cx - halfW + 2, midY);
  ctx.lineTo(cx - halfW + 14, topY + 6);
  ctx.moveTo(cx + halfW - 2, midY);
  ctx.lineTo(cx + halfW - 14, topY + 6);
  ctx.stroke();

  // Hemp rope knots at beam joints
  ctx.fillStyle = '#d4b274';
  for (const [kx, ky] of [
    [cx - halfW, midY],
    [cx + halfW, midY],
    [cx - halfW + 1, topY + 6],
    [cx + halfW - 1, topY + 6]
  ]) {
    ctx.beginPath();
    ctx.arc(kx, ky, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Continuous golden forging/carpentry sparks bursting during construction
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const sparkCount = 6;
  for (let i = 0; i < sparkCount; i++) {
    const sp = (time * 2.4 + i / sparkCount + uid * 0.23) % 1;
    const side = i % 2 === 0 ? -1 : 1;
    const sx = cx + side * (12 + sp * 20) + Math.sin(time * 9 + i) * 4;
    const sy = footY - 22 - Math.sin(sp * Math.PI) * 26 - sp * 10;
    const a = Math.sin(sp * Math.PI) * 0.95;
    ctx.fillStyle = i % 2 === 0 ? `rgba(255, 240, 162, ${a})` : `rgba(255, 168, 56, ${a})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 1.9 * (1 - sp * 0.4), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // High-contrast golden construction progress bar above roofline
  const pct = Math.max(0, Math.min(1, progress));
  const barW = 78;
  const barH = 17;
  const bx = cx - barW / 2;
  const by = topY - 22;

  ctx.fillStyle = 'rgba(18, 12, 6, 0.92)';
  ctx.beginPath();
  ctx.roundRect(bx, by, barW, barH, 5);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Fill bar
  const fillW = Math.max(2, (barW - 4) * pct);
  const fGrad = ctx.createLinearGradient(bx + 2, by, bx + barW - 2, by);
  fGrad.addColorStop(0, '#d98a1e');
  fGrad.addColorStop(0.6, '#ffd166');
  fGrad.addColorStop(1, '#fff3b0');
  ctx.fillStyle = fGrad;
  ctx.beginPath();
  ctx.roundRect(bx + 2, by + barH - 5.5, fillW, 3.5, 1.5);
  ctx.fill();

  // Crisp progress label
  ctx.font = 'bold 9.5px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff5cc';
  const label =
    pct <= 0.005
      ? `👷 工匠赶赴 Lv.${targetLevel}`
      : `🔨 进阶 Lv.${targetLevel} ${Math.round(pct * 100)}%`;
  ctx.fillText(label, cx, by + 6.5);
  ctx.textBaseline = 'alphabetic';

  ctx.restore();
}

export function drawBuildingSprite(
  ctx: CanvasRenderingContext2D,
  b: BuildingInstance,
  isSelected: boolean,
  time: number,
  terrain: TerrainType = 'plain',
  options?: BuildingRenderOptions
): void {
  const footY = b.y + 30;
  const level = Math.max(1, Math.min(4, Number(b.level) || 1));
  const rawProgress =
    options?.upgradeProgress ?? (b as { upgradeProgress?: number }).upgradeProgress ?? 0;
  const upgradeProgress = Math.max(0, Math.min(1, rawProgress));
  const hasDispatchedArtisan =
    (b as { assignedArtisanUid?: number | null }).assignedArtisanUid != null &&
    (b as { upgradeTargetLevel?: number }).upgradeTargetLevel != null;
  const isUpgrading = (upgradeProgress > 0 && upgradeProgress < 1) || hasDispatchedArtisan;
  const targetLevel =
    options?.upgradeTargetLevel ??
    (b as { upgradeTargetLevel?: number }).upgradeTargetLevel ??
    Math.min(4, level + 1);
  const canUpgrade = Boolean(options?.canUpgrade) && !isUpgrading && level < 4;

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
    rimGrad.addColorStop(0, 'rgba(218, 190, 144, 0.36)');
    rimGrad.addColorStop(0.5, 'rgba(128, 102, 70, 0.16)');
    rimGrad.addColorStop(1, 'rgba(18, 12, 7, 0.48)');
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 1.65;
    ctx.beginPath();
    ctx.ellipse(b.x, padY - 0.5, 39, 14.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Elongated directional SE architectural cast shadow + tight under-wall AO crease
    const castGrad = ctx.createRadialGradient(b.x + 11, padY + 4, 8, b.x + 14, padY + 5, 48);
    castGrad.addColorStop(0, 'rgba(8, 5, 3, 0.44)');
    castGrad.addColorStop(0.62, 'rgba(10, 7, 4, 0.22)');
    castGrad.addColorStop(1, 'rgba(10, 7, 4, 0)');
    ctx.fillStyle = castGrad;
    ctx.beginPath();
    ctx.ellipse(b.x + 13, padY + 4.5, 45, 16, 0.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(7, 5, 3, 0.52)';
    ctx.beginPath();
    ctx.ellipse(b.x + 1.5, padY + 0.5, 34, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Deep directional ground contact shadow anchoring structure to battlefield
  drawGroundShadow(ctx, b.x, footY, 40 + (level - 1) * 1.6, 14.5 + (level - 1) * 0.5, 0.52);

  ctx.save();
  // Foundry Lv2+ Forge Aura ring
  if (b.defId === 'foundry' && level >= 2) {
    ctx.beginPath();
    ctx.ellipse(b.x, footY - 3, 46 + (level - 2) * 3, 17 + (level - 2) * 1.2, 0, 0, Math.PI * 2);
    ctx.strokeStyle =
      level >= 4
        ? 'rgba(255, 214, 102, 0.62)'
        : level === 3
        ? 'rgba(255, 148, 66, 0.52)'
        : 'rgba(255, 168, 76, 0.38)';
    ctx.lineWidth = level >= 3 ? 1.8 : 1.5;
    ctx.setLineDash([5, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Lv.2 / Lv.3 / Lv.4 tiered foundation plinth & Lv.4 Royal Imperial Golden-Dragon Ground Emblem!
  if (level >= 4) {
    // Lv.4 Royal Imperial Golden-Dragon 8-petal ground magic ring
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.68 + 0.32 * Math.sin(time * 4.8 + b.uid);
    const rg = ctx.createRadialGradient(b.x, footY - 3, 8, b.x, footY - 3, 52);
    rg.addColorStop(0, `rgba(255, 232, 132, ${0.34 * pulse})`);
    rg.addColorStop(0.62, `rgba(255, 176, 48, ${0.28 * pulse})`);
    rg.addColorStop(1, 'rgba(255, 110, 20, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.ellipse(b.x, footY - 3, 52, 20, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(b.x, footY - 3);
    ctx.scale(1, 0.38);
    ctx.rotate(time * 0.5 + b.uid);
    ctx.strokeStyle = `rgba(255, 218, 102, ${0.85 * pulse})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 244, 180, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 35, 0, Math.PI * 2);
    ctx.stroke();

    // 8 rotating imperial dragon-lotus spokes
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI * 2) / 8;
      ctx.save();
      ctx.translate(Math.cos(a) * 39.5, Math.sin(a) * 39.5);
      ctx.rotate(a);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 234, 130, 0.8)' : 'rgba(255, 152, 54, 0.65)';
      ctx.beginPath();
      ctx.moveTo(6.5, 0);
      ctx.quadraticCurveTo(0, 3.6, -5.5, 0);
      ctx.quadraticCurveTo(0, -3.6, 6.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  } else if (level >= 2) {
    // Lv.2 bronze-trimmed plinth / Lv.3 vermilion-gold ornate plinth
    ctx.fillStyle = level === 3 ? 'rgba(218, 148, 52, 0.28)' : 'rgba(155, 130, 95, 0.22)';
    ctx.strokeStyle = level === 3 ? 'rgba(255, 198, 92, 0.86)' : 'rgba(205, 178, 128, 0.68)';
    ctx.lineWidth = level === 3 ? 2.1 : 1.4;
    ctx.beginPath();
    ctx.ellipse(b.x, footY - 3, level === 3 ? 41 : 39, level === 3 ? 15.5 : 14.5, 0, 0, Math.PI * 2);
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
  let renderedW = 86;
  let renderedH = 82;
  if (img) {
    const scaleBoost = level >= 4 ? 1.13 : level === 3 ? 1.08 : level === 2 ? 1.035 : 1;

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
    } else if (
      b.defId === 'arrow_tower' &&
      (b.attackAnim !== undefined ? b.attackAnim > 0 : b.actionTimer > 0.65)
    ) {
      // Subtle ballista bowstring kickback strictly on actual shot
      const recoil =
        b.attackAnim !== undefined
          ? Math.min(1, b.attackAnim / 0.35)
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
    renderedW = drawW;
    renderedH = drawH;

    const leftX = b.x + offsetX - drawW / 2;
    const topY = footY - drawH;
    const pt = (u: number, v: number) => ({
      x: leftX + u * drawW,
      y: topY + v * drawH
    });

    // Lv.2+ Bronze eave edge trim & fluttering auxiliary battle pennant on upgraded non-flag buildings
    if (level >= 2 && b.defId !== 'barracks' && b.defId !== 'arrow_tower') {
      const pole = pt(0.84, 0.22);
      ctx.save();
      ctx.fillStyle = '#5c4228';
      ctx.fillRect(pole.x - 1, pole.y, 2, 16);
      drawFlutteringPennant(
        ctx,
        pole.x + 0.6,
        pole.y + 1,
        level >= 4 ? 17 : level === 3 ? 14 : 11,
        level >= 4 ? 9 : 7,
        1,
        time,
        b.uid * 1.9,
        level >= 4 ? '#8a1c14' : level === 3 ? '#5e2278' : '#264f78',
        level >= 4 ? '#e84828' : level === 3 ? '#a94ad8' : '#4a88c4',
        '#ffe078'
      );
      ctx.restore();
    }

    // Tasteful top-left golden-hour sunlit roof eave highlight across all Lv.1–4 structures (clean, zero overexposure)
    {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const eaveX = leftX + drawW * 0.34;
      const eaveY = topY + drawH * 0.24;
      const eaveAlpha = 0.13 + level * 0.028;
      const eg = ctx.createRadialGradient(eaveX, eaveY, 2, eaveX, eaveY, drawW * 0.34);
      eg.addColorStop(0, `rgba(255, 242, 194, ${eaveAlpha})`);
      eg.addColorStop(0.55, `rgba(255, 206, 118, ${eaveAlpha * 0.42})`);
      eg.addColorStop(1, 'rgba(255, 180, 72, 0)');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.ellipse(eaveX, eaveY, drawW * 0.34, drawH * 0.16, -0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Lv.3 Vermilion-gold carved eave glow / Lv.4 Imperial gilded rooftop halo + rising golden light motes (balanced, non-glaring)
    if (level >= 3) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const eavePulse = 0.16 + 0.07 * Math.sin(time * 4.4 + b.uid);
      const roofY = topY + drawH * 0.24;
      const rg = ctx.createRadialGradient(b.x, roofY, 3, b.x, roofY, level >= 4 ? 38 : 27);
      if (level >= 4) {
        rg.addColorStop(0, `rgba(255, 242, 174, ${eavePulse * 1.05})`);
        rg.addColorStop(0.55, `rgba(255, 186, 64, ${eavePulse * 0.6})`);
        rg.addColorStop(1, 'rgba(255, 120, 20, 0)');
      } else {
        rg.addColorStop(0, `rgba(255, 214, 128, ${eavePulse * 0.78})`);
        rg.addColorStop(0.55, `rgba(235, 102, 52, ${eavePulse * 0.38})`);
        rg.addColorStop(1, 'rgba(200, 48, 24, 0)');
      }
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.ellipse(b.x, roofY, level >= 4 ? 38 : 27, level >= 4 ? 19 : 13, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rising golden radiance motes on Lv.4 Royal Imperial structures
      if (level >= 4) {
        for (let m = 0; m < 4; m++) {
          const mp = (time * 0.88 + m * 0.25 + b.uid * 0.17) % 1;
          const mx = b.x + Math.sin(time * 2.3 + m * 2.1 + b.uid) * 24;
          const my = footY - 14 - mp * (drawH + 12);
          const ma = Math.sin(mp * Math.PI) * 0.74;
          ctx.fillStyle = m % 2 === 0 ? `rgba(255, 244, 178, ${ma})` : `rgba(255, 196, 78, ${ma})`;
          ctx.beginPath();
          ctx.arc(mx, my, 1.55 * (1 - mp * 0.35), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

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
      // Ballista firing spark glint strictly when shooting
      if (b.attackAnim !== undefined ? b.attackAnim > 0 : b.actionTimer > 0.65) {
        const prod = pt(0.87, 0.34);
        const a =
          (b.attackAnim !== undefined
            ? Math.min(1, b.attackAnim / 0.35)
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
      // Live rotating spoked recoil wheels + overhead whipping throwing lever arm (tier-aware Lv.1 stone vs Lv.2+ fire!)
      drawTrebuchetMechanicalOverlay(ctx, leftX, topY, drawW, drawH, trebState, time, b.uid, b.level);
      // Resting sling payload: Lv.1 holds a real faceted granite boulder; Lv.2+ holds a blazing incendiary boulder!
      if (trebState.armLaunchProgress < 0) {
        const sling = pt(0.088, 0.345);
        const tiltDy = -tilt * drawW * 0.38;
        if (b.level >= 2) {
          drawTrebuchetFireSling(ctx, sling.x, sling.y + tiltDy, time, b.uid, trebState.tension);
        } else {
          drawTrebuchetStoneSling(ctx, sling.x, sling.y + tiltDy, trebState.tension);
        }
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

  // Active Artisan Upgrade Construction Scaffolding + Hammering Sparks + Progress Bar
  if (isUpgrading) {
    drawBuildingScaffoldingAndProgress(
      ctx,
      b.x,
      footY,
      renderedW,
      renderedH,
      upgradeProgress,
      targetLevel,
      time,
      b.uid
    );
  }

  // Gentle Floating Golden Roof Upgrade Indicator (`⬆`) when ready to upgrade
  if (canUpgrade) {
    const bob = Math.sin(time * 5.4 + b.uid) * 3.0;
    const ux = b.x + renderedW * 0.34;
    const uy = footY - renderedH * 0.86 + bob;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const ug = ctx.createRadialGradient(ux, uy, 2, ux, uy, 14);
    ug.addColorStop(0, 'rgba(255, 232, 128, 0.58)');
    ug.addColorStop(1, 'rgba(255, 180, 40, 0)');
    ctx.fillStyle = ug;
    ctx.beginPath();
    ctx.arc(ux, uy, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.fillStyle = 'rgba(34, 22, 8, 0.9)';
    ctx.strokeStyle = '#ffd666';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(ux, uy, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crisp golden upward arrow chevron
    ctx.fillStyle = '#fff099';
    ctx.beginPath();
    ctx.moveTo(ux, uy - 4.5);
    ctx.lineTo(ux + 4.2, uy + 0.5);
    ctx.lineTo(ux + 1.6, uy + 0.5);
    ctx.lineTo(ux + 1.6, uy + 4.3);
    ctx.lineTo(ux - 1.6, uy + 4.3);
    ctx.lineTo(ux - 1.6, uy + 0.5);
    ctx.lineTo(ux - 4.2, uy + 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Subtle top-right Ranged Order micro-emblem on Arrow Towers & Trebuchets in Dual-Base Development Mode
  const rangedOrder = options?.rangedOrder;
  if (rangedOrder && (b.defId === 'arrow_tower' || b.defId === 'trebuchet')) {
    const ex = b.x + renderedW * 0.34;
    const ey = footY - renderedH * (canUpgrade ? 0.56 : 0.82);
    const pulse = 0.72 + 0.28 * Math.sin(time * 5.2 + b.uid);
    ctx.save();
    if (rangedOrder === 'snipe_boss') {
      // Golden precision target glint (狙杀主将)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const sg = ctx.createRadialGradient(ex, ey, 1.5, ex, ey, 11.5);
      sg.addColorStop(0, `rgba(255, 234, 138, ${0.46 * pulse})`);
      sg.addColorStop(1, 'rgba(255, 186, 48, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(ex, ey, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = 'rgba(32, 22, 10, 0.84)';
      ctx.strokeStyle = '#ffd666';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(ex, ey, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#fff1b8';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(ex - 4.6, ey);
      ctx.lineTo(ex - 2.0, ey);
      ctx.moveTo(ex + 2.0, ey);
      ctx.lineTo(ex + 4.6, ey);
      ctx.moveTo(ex, ey - 4.6);
      ctx.lineTo(ex, ey - 2.0);
      ctx.moveTo(ex, ey + 2.0);
      ctx.lineTo(ex, ey + 4.6);
      ctx.stroke();
      ctx.fillStyle = '#ffd666';
      ctx.beginPath();
      ctx.arc(ex, ey, 1.35, 0, Math.PI * 2);
      ctx.fill();
    } else if (rangedOrder === 'volley') {
      // Warm amber rapid-fire ring + twin haste chevrons (齐射压制)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const vg = ctx.createRadialGradient(ex, ey, 1.5, ex, ey, 12);
      vg.addColorStop(0, `rgba(255, 174, 68, ${0.48 * pulse})`);
      vg.addColorStop(1, 'rgba(235, 108, 28, 0)');
      ctx.fillStyle = vg;
      ctx.beginPath();
      ctx.arc(ex, ey, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = 'rgba(42, 20, 8, 0.86)';
      ctx.strokeStyle = '#ff9f43';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(ex, ey, 6.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Rotating dashed rapid-fire aura accent
      ctx.strokeStyle = `rgba(255, 212, 118, ${0.75 * pulse})`;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(ex, ey, 8.8, time * 2.8, time * 2.8 + Math.PI * 0.85);
      ctx.stroke();

      // Twin rightward haste chevrons
      ctx.strokeStyle = '#ffe5a8';
      ctx.lineWidth = 1.35;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const ox of [-2.4, 1.1]) {
        ctx.beginPath();
        ctx.moveTo(ex + ox - 1.3, ey - 2.6);
        ctx.lineTo(ex + ox + 1.5, ey);
        ctx.lineTo(ex + ox - 1.3, ey + 2.6);
        ctx.stroke();
      }
    } else {
      // Cyan frost-guard rim & chill star (护翼缓敌)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const fg = ctx.createRadialGradient(ex, ey, 1.5, ex, ey, 11.5);
      fg.addColorStop(0, `rgba(128, 238, 255, ${0.45 * pulse})`);
      fg.addColorStop(1, 'rgba(54, 178, 232, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(ex, ey, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = 'rgba(10, 34, 48, 0.86)';
      ctx.strokeStyle = '#6ee7f7';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(ex, ey, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Crisp 6-ray frost guard crystal
      ctx.strokeStyle = '#d6faff';
      ctx.lineWidth = 1.1;
      ctx.lineCap = 'round';
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI) / 3 + 0.25;
        ctx.beginPath();
        ctx.moveTo(ex - Math.cos(a) * 3.8, ey - Math.sin(a) * 3.8);
        ctx.lineTo(ex + Math.cos(a) * 3.8, ey + Math.sin(a) * 3.8);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Barracks Troop Training Preference Corner Seal (`骑` crimson / `步` jade)
  if (b.defId === 'barracks' && b.trainPref && b.trainPref !== 'auto') {
    const isCavPref = b.trainPref === 'cavalry';
    const sx = b.x - renderedW * 0.31;
    const sy = footY - renderedH * 0.77;
    ctx.save();
    // Tiny fluttering silk ribbon tail beneath seal
    const tailSway = Math.sin(time * 5.8 + b.uid) * 1.4;
    ctx.fillStyle = isCavPref ? 'rgba(184, 37, 42, 0.88)' : 'rgba(31, 122, 90, 0.88)';
    ctx.beginPath();
    ctx.moveTo(sx - 2.6, sy + 6.5);
    ctx.lineTo(sx + 2.6, sy + 6.5);
    ctx.lineTo(sx + 1.8 + tailSway, sy + 13.5);
    ctx.lineTo(sx + tailSway * 0.5, sy + 11.2);
    ctx.lineTo(sx - 1.8 + tailSway, sy + 13.5);
    ctx.closePath();
    ctx.fill();

    // Carved dark-lacquer round badge with gilded rim
    ctx.fillStyle = isCavPref ? 'rgba(128, 22, 28, 0.94)' : 'rgba(20, 88, 64, 0.94)';
    ctx.strokeStyle = '#f2c66d';
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.arc(sx, sy, 8.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 9.5px "KaiTi", "STKaiti", "Microsoft YaHei", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isCavPref ? '#fff2c2' : '#e6fff4';
    ctx.fillText(isCavPref ? '骑' : '步', sx, sy + 0.5);
    ctx.textBaseline = 'alphabetic';
    ctx.restore();
  }

  // Distinct 4-Tier Building Rank Badge (Lv.1 Bronze / Lv.2 Silver-Gold / Lv.3 Purple-Gold / Lv.4 Imperial Crown)
  ctx.save();
  const badgeStyle =
    level >= 4
      ? { bg: 'rgba(64, 18, 12, 0.92)', border: '#ffe066', text: '#fff5b8', label: '👑Lv.4' }
      : level === 3
      ? { bg: 'rgba(42, 18, 56, 0.90)', border: '#e0aaff', text: '#f8e1ff', label: 'Lv.3' }
      : level === 2
      ? { bg: 'rgba(24, 34, 46, 0.88)', border: '#d4dce6', text: '#f0f6ff', label: 'Lv.2' }
      : { bg: 'rgba(32, 22, 14, 0.85)', border: '#a87d4b', text: '#e8cfa6', label: 'Lv.1' };
  ctx.font = 'bold 9.5px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const btw = ctx.measureText(badgeStyle.label).width + 10;
  const bty = footY + 4.5;
  ctx.fillStyle = badgeStyle.bg;
  ctx.beginPath();
  ctx.roundRect(b.x - btw / 2, bty - 6.5, btw, 13, 4);
  ctx.fill();
  ctx.strokeStyle = badgeStyle.border;
  ctx.lineWidth = level >= 4 ? 1.5 : 1.05;
  ctx.stroke();
  ctx.fillStyle = badgeStyle.text;
  ctx.fillText(badgeStyle.label, b.x, bty + 0.4);
  ctx.textBaseline = 'alphabetic';
  ctx.restore();

  // HP Bar when damaged
  if (b.hp < b.maxHp) {
    const bw = 50;
    const hpBarY = isUpgrading ? b.y - 54 : b.y - 46;
    ctx.fillStyle = 'rgba(12, 8, 6, 0.88)';
    ctx.fillRect(b.x - bw / 2 - 1, hpBarY, bw + 2, 6);
    ctx.fillStyle = activeColorblindMode ? '#38bdf8' : '#4ad67f';
    ctx.fillRect(b.x - bw / 2, hpBarY + 1, bw * Math.max(0, b.hp / b.maxHp), 4);
  }
}

/**
 * Draws a sleek compact unit rank emblem (`Ⅰ` / `Ⅱ` / `Ⅲ` / `👑Ⅳ`) neatly beside an ally troop.
 */
function drawAllyTierBadge(ctx: CanvasRenderingContext2D, x: number, y: number, tier: 1 | 2 | 3 | 4): void {
  const cfg =
    tier === 4
      ? { bg: 'rgba(56, 18, 10, 0.92)', border: '#ffe066', text: '#fff5b8', label: '👑Ⅳ' }
      : tier === 3
      ? { bg: 'rgba(42, 16, 54, 0.88)', border: '#e0aaff', text: '#f6d8ff', label: 'Ⅲ' }
      : tier === 2
      ? { bg: 'rgba(22, 34, 48, 0.86)', border: '#d2dce6', text: '#eef6ff', label: 'Ⅱ' }
      : { bg: 'rgba(28, 22, 16, 0.80)', border: '#9c7e58', text: '#e0cba8', label: 'Ⅰ' };

  ctx.save();
  ctx.font = 'bold 8.5px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = Math.max(15, ctx.measureText(cfg.label).width + 7);
  ctx.fillStyle = cfg.bg;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - 5.5, w, 11, 3.5);
  ctx.fill();
  ctx.strokeStyle = cfg.border;
  ctx.lineWidth = tier === 4 ? 1.3 : 0.95;
  ctx.stroke();
  ctx.fillStyle = cfg.text;
  ctx.fillText(cfg.label, x, y + 0.4);
  ctx.textBaseline = 'alphabetic';
  ctx.restore();
}

export function drawAllySprite(
  ctx: CanvasRenderingContext2D,
  a: AllyUnit,
  time: number,
  options?: AllyRenderOptions
): void {
  if (a.kind === 'sky_kite') {
    drawSkyKiteSprite(ctx, a, 'player', time, {
      isSelected: Boolean(options?.isSelected),
      facing: options?.facing
    });
    return;
  }
  const footY = a.y + 18;
  const rawTier = (a as { tier?: number }).tier ?? (a.kind === 'cavalry' ? 3 : a.kind === 'elite' ? 2 : 1);
  const tier = Math.max(1, Math.min(4, Math.round(rawTier))) as 1 | 2 | 3 | 4;
  const facing = resolveUnitFacing(
    a.uid + 900000,
    a.x,
    time,
    options?.facing ?? (a as { facing?: 1 | -1 }).facing,
    a.cmdTargetX,
    1
  );
  const isSelected = Boolean(options?.isSelected);

  // Route Ally Cavalry (Tier 1–4 Light/Armored/Tiger-Leopard/Royal Obsidian-Gold Cavalry)
  if (a.kind === 'cavalry') {
    const isRoyal = tier >= 4;
    const cavOrder = options?.cavalryOrder ?? null;
    const isFastAssault = cavOrder === 'flank' || cavOrder === 'charge';
    const cavScale = tier >= 4 ? 1.18 : tier === 3 ? 1.07 : tier === 2 ? 1.0 : 0.94;
    const shadowRx = isRoyal ? 32 : tier === 3 ? 28 : 25;
    drawGroundShadow(ctx, a.x, footY, shadowRx, shadowRx * 0.33, isRoyal ? 0.46 : 0.38);

    // Unified RTS Selection Ring & Stance Micro-Cue
    if (isSelected) {
      drawUnifiedSelectionRing(ctx, a.x, footY, shadowRx + 6, (shadowRx + 6) * 0.36, time, a.uid);
    }
    drawUnitOrderMicroCue(ctx, a.x, footY, a.cmdMode, time, a.uid, true);

    // Subtle wind-streak speed lines & warm golden-crimson hoof dust tint during `flank` / `charge`!
    if (isFastAssault) {
      ctx.save();
      const isFlank = cavOrder === 'flank';
      for (let s = 0; s < 3; s++) {
        const sp = (time * 3.6 + s * 0.33 + a.uid * 0.17) % 1;
        const lineY = footY - 14 - s * 13 + Math.sin(time * 6 + s + a.uid) * 1.4;
        const startX = a.x - facing * (14 + sp * 10);
        const len = 18 + (s % 2) * 10;
        const alpha = Math.sin(sp * Math.PI) * 0.56;
        const streakGrad = ctx.createLinearGradient(startX, lineY, startX - facing * len, lineY);
        streakGrad.addColorStop(
          0,
          isFlank ? `rgba(255, 226, 138, ${alpha})` : `rgba(255, 142, 92, ${alpha})`
        );
        streakGrad.addColorStop(
          0.55,
          isFlank ? `rgba(244, 114, 72, ${alpha * 0.65})` : `rgba(220, 56, 48, ${alpha * 0.6})`
        );
        streakGrad.addColorStop(1, 'rgba(220, 80, 40, 0)');
        ctx.strokeStyle = streakGrad;
        ctx.lineWidth = s === 1 ? 1.85 : 1.3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(startX, lineY);
        ctx.lineTo(startX - facing * len, lineY + 1.5);
        ctx.stroke();
      }
      // Golden-crimson tinted hoof dust cloud trailing hooves
      for (let d = 0; d < 2; d++) {
        const dp = (time * 2.8 + d * 0.5 + a.uid * 0.23) % 1;
        const dx = a.x - facing * (12 + dp * 24);
        const dy = footY - 2 - dp * 7;
        const dr = 4.2 + dp * 6.5;
        const da = (1 - dp) * 0.34;
        const dg = ctx.createRadialGradient(dx, dy, 1, dx, dy, dr);
        dg.addColorStop(0, `rgba(242, 174, 96, ${da})`);
        dg.addColorStop(0.65, `rgba(196, 84, 52, ${da * 0.58})`);
        dg.addColorStop(1, 'rgba(160, 62, 38, 0)');
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.arc(dx, dy, dr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Tier-3 bronze-amethyst subtle tactical footing / Tier-4 Royal Guard dark-gold war ring
    if (isRoyal) {
      ctx.save();
      const pulse = 0.76 + 0.24 * Math.sin(time * 5.2 + a.uid);
      ctx.strokeStyle = `rgba(240, 196, 86, ${0.68 * pulse})`;
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      ctx.ellipse(a.x, footY - 1.5, 33, 11, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalCompositeOperation = 'lighter';
      const rg = ctx.createRadialGradient(a.x, footY - 1.5, 5, a.x, footY - 1.5, 34);
      rg.addColorStop(0, 'rgba(255, 198, 72, 0.04)');
      rg.addColorStop(0.74, `rgba(248, 178, 56, ${0.2 * pulse})`);
      rg.addColorStop(1, 'rgba(200, 110, 20, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.ellipse(a.x, footY - 1.5, 34, 11.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (tier >= 2) {
      ctx.save();
      ctx.strokeStyle = tier === 3 ? 'rgba(218, 176, 112, 0.36)' : 'rgba(196, 214, 232, 0.30)';
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.ellipse(a.x, footY - 1.2, 25, 8.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    drawAnimatedCavalry(ctx, {
      x: a.x,
      y: a.y,
      footY,
      uid: a.uid,
      time,
      theme: isRoyal ? 'royal_cavalry' : 'ally_cavalry',
      speedHint: a.speed,
      attackTimer: a.attackTimer,
      attackInterval: a.attackInterval,
      attackAnim: a.attackAnim,
      hitFlash: a.hitFlash,
      facing,
      scale: cavScale
    });

    // Primed First-Strike Flank Burst Gleam (`a.flankBurstReady`)
    if (a.flankBurstReady) {
      const gx = a.x + facing * 21 * cavScale;
      const gy = footY - 36 * cavScale + Math.sin(time * 9 + a.uid) * 1.6;
      const gp = 0.72 + 0.28 * Math.sin(time * 8.5 + a.uid);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const gg = ctx.createRadialGradient(gx, gy, 1, gx, gy, 13);
      gg.addColorStop(0, `rgba(255, 248, 198, ${0.88 * gp})`);
      gg.addColorStop(0.45, `rgba(255, 152, 68, ${0.46 * gp})`);
      gg.addColorStop(1, 'rgba(220, 48, 32, 0)');
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.arc(gx, gy, 13, 0, Math.PI * 2);
      ctx.fill();

      // 4-point star glint
      ctx.strokeStyle = `rgba(255, 244, 186, ${0.9 * gp})`;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(gx - 6.5 * gp, gy);
      ctx.lineTo(gx + 6.5 * gp, gy);
      ctx.moveTo(gx, gy - 6.5 * gp);
      ctx.lineTo(gx, gy + 6.5 * gp);
      ctx.stroke();
      ctx.restore();
    }

    const badgeY = footY - (isRoyal ? 90 : tier === 3 ? 81 : tier === 2 ? 75 : 70);
    drawAllyTierBadge(ctx, a.x, badgeY, tier);

    if (a.hp < a.maxHp) {
      const hpY = badgeY - 11;
      ctx.fillStyle = 'rgba(0,0,0,0.82)';
      ctx.fillRect(a.x - 19, hpY, 38, 4.5);
      ctx.fillStyle = isRoyal
        ? activeColorblindMode
          ? '#ffd43b'
          : '#ffd166'
        : activeColorblindMode
        ? '#38bdf8'
        : '#56e38f';
      ctx.fillRect(a.x - 18.5, hpY + 0.5, 37 * Math.max(0, a.hp / a.maxHp), 3.5);
    }
    return;
  }

  // Footmen & Heavy Infantry (Tier 1 Light Footman .. Tier 4 Imperial Heavy Guard)
  const isEliteVisual = tier >= 2 || a.kind === 'elite';
  const isHoldingLine = Boolean(a.holdingLine) || a.cmdMode === 'hold' || options?.infantryOrder === 'hold';
  drawGroundShadow(ctx, a.x, footY, tier >= 4 ? 20 : isEliteVisual ? 17 : 15, 7, 0.42);
  if (isSelected) {
    drawUnifiedSelectionRing(ctx, a.x, footY, tier >= 4 ? 24 : 21, 8.2, time, a.uid);
  }
  drawUnitOrderMicroCue(ctx, a.x, footY, a.cmdMode, time, a.uid, false);
  if (tier >= 4) {
    ctx.save();
    const pulse = 0.78 + 0.22 * Math.sin(time * 5 + a.uid);
    ctx.strokeStyle = `rgba(240, 196, 86, ${0.62 * pulse})`;
    ctx.lineWidth = 1.55;
    ctx.beginPath();
    ctx.ellipse(a.x, footY - 1, 21, 7.6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (tier === 3) {
    ctx.save();
    ctx.strokeStyle = 'rgba(218, 176, 112, 0.46)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.ellipse(a.x, footY - 1, 19.5, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (isEliteVisual) {
    // Subtle silver-steel elite rank footing ring (clean contrast without visual clutter)
    ctx.save();
    ctx.strokeStyle = 'rgba(196, 218, 238, 0.42)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(a.x, footY - 1, 18, 6.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const h = tier >= 4 ? 70 : tier === 3 ? 67 : isEliteVisual ? 64 : 56;
  const res = drawArticulatedHumanoid(ctx, {
    x: a.x,
    y: a.y,
    footY,
    uid: a.uid,
    time,
    assetKey: (isEliteVisual ? 'ally_elite' : 'ally_footman') as AssetKey,
    facing,
    spriteH: h,
    maxW: h * 1.25,
    attackTimer: a.attackTimer,
    attackInterval: a.attackInterval,
    attackAnim: a.attackAnim,
    hitFlash: a.hitFlash,
    weaponKind: isEliteVisual ? 'spear' : 'saber',
    accentColor: tier >= 4 ? '#ffe066' : isEliteVisual ? '#dceeff' : '#ffe49e',
    legPalette: isEliteVisual ? LEG_PALETTES.ally_elite : LEG_PALETTES.ally_footman,
    torsoFadeStart: isEliteVisual ? 0.69 : 0.66,
    torsoFadeEnd: isEliteVisual ? 0.77 : 0.74,
    hipNormX: 0.45,
    legThickness: isEliteVisual ? 1.12 : 0.96,
    tier: isEliteVisual ? 2 : 1
  });

  if (res.moveAmp > 0.15) {
    drawFootDustPuffs(ctx, a.x, footY, res.stridePhase, facing, res.moveAmp, a.uid, isEliteVisual ? 0.92 : 0.82);
  }

  // Jade-Gold Shield Wall Barrier Arc in front of Infantry holding the defensive line (-28% dmg stance!)
  if (isHoldingLine) {
    const sx = a.x + facing * 12;
    const midY = footY - h * 0.44;
    const shieldH = h * 0.34;
    const pulse = 0.78 + 0.22 * Math.sin(time * 4.6 + a.uid);
    ctx.save();

    // Subtle grounded bronze-jade (or Sky-Cyan in colorblind mode) defensive footing arc at soldier's front edge
    ctx.strokeStyle = activeColorblindMode
      ? `rgba(56, 189, 248, ${0.58 * pulse})`
      : `rgba(92, 232, 168, ${0.46 * pulse})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(
      a.x + facing * 3,
      footY - 1,
      18,
      6.8,
      0,
      facing === 1 ? -Math.PI * 0.42 : Math.PI * 0.58,
      facing === 1 ? Math.PI * 0.42 : Math.PI * 1.42
    );
    ctx.stroke();

    // Translucent curved jade-emerald (or Sky-Cyan in colorblind mode) energy shield barrier pane
    const paneGrad = ctx.createLinearGradient(sx - facing * 3, midY - shieldH, sx + facing * 9, midY + shieldH);
    if (activeColorblindMode) {
      paneGrad.addColorStop(0, `rgba(186, 230, 253, ${0.18 * pulse})`);
      paneGrad.addColorStop(0.5, `rgba(56, 189, 248, ${0.38 * pulse})`);
      paneGrad.addColorStop(1, `rgba(2, 132, 199, ${0.2 * pulse})`);
    } else {
      paneGrad.addColorStop(0, `rgba(116, 248, 188, ${0.14 * pulse})`);
      paneGrad.addColorStop(0.5, `rgba(42, 192, 134, ${0.34 * pulse})`);
      paneGrad.addColorStop(1, `rgba(28, 128, 92, ${0.16 * pulse})`);
    }
    ctx.fillStyle = paneGrad;
    ctx.beginPath();
    ctx.moveTo(sx - facing * 2, midY - shieldH);
    ctx.quadraticCurveTo(sx + facing * 10.5, midY, sx - facing * 2, midY + shieldH);
    ctx.quadraticCurveTo(sx + facing * 4.5, midY, sx - facing * 2, midY - shieldH);
    ctx.closePath();
    ctx.fill();

    // Crisp gilded-bronze outer barrier arc
    ctx.strokeStyle = `rgba(236, 202, 110, ${0.88 * pulse})`;
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx - facing * 1.5, midY - shieldH);
    ctx.quadraticCurveTo(sx + facing * 10.5, midY, sx - facing * 1.5, midY + shieldH);
    ctx.stroke();

    // Inner luminous jade/cyan highlight ridge
    ctx.strokeStyle = activeColorblindMode
      ? `rgba(186, 230, 253, ${0.8 * pulse})`
      : `rgba(148, 255, 206, ${0.72 * pulse})`;
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(sx - facing * 1, midY - shieldH * 0.76);
    ctx.quadraticCurveTo(sx + facing * 7.6, midY, sx - facing * 1, midY + shieldH * 0.76);
    ctx.stroke();

    // Small embossed bronze shield boss diamond at center of arc
    ctx.fillStyle = '#f5d47a';
    ctx.beginPath();
    ctx.moveTo(sx + facing * 6.8, midY);
    ctx.lineTo(sx + facing * 3.6, midY - 3.2);
    ctx.lineTo(sx + facing * 1.4, midY);
    ctx.lineTo(sx + facing * 3.6, midY + 3.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawAllyTierBadge(ctx, a.x, footY + 5, tier);

  if (a.hp < a.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.82)';
    ctx.fillRect(a.x - 16, footY - h - 6, 32, 4.5);
    ctx.fillStyle = activeColorblindMode ? '#38bdf8' : '#56e38f';
    ctx.fillRect(a.x - 15.5, footY - h - 5.5, 31 * Math.max(0, a.hp / a.maxHp), 3.5);
  }
}

export function drawEnemySprite(ctx: CanvasRenderingContext2D, e: EnemyInstance, time: number): void {
  if (e.kind === 'enemy_sky_kite') {
    drawSkyKiteSprite(ctx, e, 'enemy', time);
    return;
  }
  const isLandVariant = Boolean((e as { isLandVariant?: boolean }).isLandVariant);
  const anchoredAtShore = Boolean((e as { anchoredAtShore?: boolean }).anchoredAtShore);
  const isCaocaoLandBoss = e.kind === 'boss_caocao_ship' && isLandVariant;
  const isShip = e.kind === 'boss_caocao_ship' && !isLandVariant;
  const isCavalry = e.kind === 'cavalry';
  const isRam = e.kind === 'ram';
  const isBannerBearer = e.kind === 'banner_bearer';
  const isShieldGuard = e.kind === 'shield_guard';
  const isFireSapper = e.kind === 'fire_sapper';
  const footY = e.y + (e.isBoss ? 32 : isRam ? 26 : 20);
  const shadowRx = isShip
    ? 52
    : isCaocaoLandBoss
    ? 36
    : e.isBoss
    ? 32
    : isRam
    ? 36
    : isCavalry
    ? 27
    : isShieldGuard
    ? 19
    : isBannerBearer
    ? 18
    : 16;
  drawGroundShadow(ctx, e.x, footY, shadowRx, shadowRx * 0.36, isCavalry ? 0.42 : 0.48);

  // Specialist ground auras: Banner Bearer golden rally aura ring & Fire Sapper ember trail
  if (isBannerBearer) {
    ctx.save();
    const auraPulse = 0.62 + 0.38 * Math.sin(time * 5.2 + e.uid);
    // Subtle outer 170px buff radius tactical perimeter ring
    ctx.strokeStyle = `rgba(255, 206, 78, ${(0.18 + 0.09 * auraPulse).toFixed(3)})`;
    ctx.lineWidth = 1.35;
    ctx.setLineDash([8, 7]);
    ctx.lineDashOffset = -time * 18;
    ctx.beginPath();
    ctx.ellipse(e.x, footY - 2, 168, 60, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Pulsing golden ground buff ring directly beneath the war standard bearer
    ctx.globalCompositeOperation = 'lighter';
    const rg = ctx.createRadialGradient(e.x, footY - 2, 4, e.x, footY - 2, 34);
    rg.addColorStop(0, `rgba(255, 232, 128, ${(0.34 * auraPulse).toFixed(3)})`);
    rg.addColorStop(0.65, `rgba(245, 168, 42, ${(0.22 * auraPulse).toFixed(3)})`);
    rg.addColorStop(1, 'rgba(218, 102, 22, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.ellipse(e.x, footY - 2, 34, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Expanding golden war-drum ripple ring
    const rippleP = (time * 0.85 + (e.uid % 7) * 0.14) % 1;
    ctx.strokeStyle = `rgba(255, 218, 102, ${((1 - rippleP) * 0.72).toFixed(3)})`;
    ctx.lineWidth = 1.8 - rippleP * 0.8;
    ctx.beginPath();
    ctx.ellipse(e.x, footY - 2, 20 + rippleP * 28, 7.5 + rippleP * 10, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (isFireSapper && e.stunTimer <= 0 && e.statuses.water <= 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const fp = 0.55 + 0.45 * Math.sin(time * 11 + e.uid);
    const fg = ctx.createRadialGradient(e.x, footY - 2, 2, e.x, footY - 2, 24);
    fg.addColorStop(0, `rgba(255, 140, 38, ${(0.32 * fp).toFixed(3)})`);
    fg.addColorStop(1, 'rgba(235, 58, 16, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.ellipse(e.x, footY - 2, 24, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Boss sinister crimson warlord ring (or dark-gold Wei imperial aura on land-campaign Cao Cao)
  if (e.isBoss) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(e.x, footY - 2, shadowRx * 1.05, shadowRx * 0.36, 0, 0, Math.PI * 2);
    ctx.strokeStyle = isCaocaoLandBoss ? 'rgba(255, 202, 82, 0.92)' : 'rgba(255, 68, 88, 0.85)';
    ctx.lineWidth = isCaocaoLandBoss ? 2.6 : 2.4;
    ctx.stroke();

    if (isCaocaoLandBoss) {
      // Imperial dark-gold Wei Warlord ground aura wash + rotating dragon-compass notches
      ctx.globalCompositeOperation = 'lighter';
      const bp = 0.24 + 0.14 * Math.sin(time * 5.8 + e.uid);
      const wg = ctx.createRadialGradient(e.x, footY - 2, 5, e.x, footY - 2, 46);
      wg.addColorStop(0, `rgba(255, 224, 120, ${bp * 0.65})`);
      wg.addColorStop(0.55, `rgba(218, 52, 42, ${bp * 0.85})`);
      wg.addColorStop(1, 'rgba(150, 18, 22, 0)');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.ellipse(e.x, footY - 2, 46, 17, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  let spriteH = 60;
  let maxW = 74;
  if (isShip) {
    spriteH = 128;
    maxW = 148;
  } else if (isCaocaoLandBoss) {
    spriteH = 116;
    maxW = 108;
  } else if (e.isBoss) {
    spriteH = 104;
    maxW = 112;
  } else if (isRam) {
    spriteH = 74;
    maxW = 98;
  } else if (isCavalry) {
    spriteH = 78;
    maxW = 94;
  } else if (isShieldGuard) {
    spriteH = 64;
    maxW = 80;
  } else if (isBannerBearer) {
    spriteH = 62;
    maxW = 76;
  } else if (isFireSapper) {
    spriteH = 56;
    maxW = 70;
  }

  const isMoving = e.blockedByUid === null && e.stunTimer <= 0 && !anchoredAtShore;
  const isStunned = e.stunTimer > 0;
  const enemyFacing = resolveUnitFacing(
    e.uid + 1800000,
    e.x,
    time,
    (e as { facing?: 1 | -1 }).facing,
    undefined,
    -1
  );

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
      facing: enemyFacing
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
      hitFlash: e.hitFlash,
      facing: enemyFacing
    });
  } else if (!isShip && !isCaocaoLandBoss) {
    // 3. Route ALL humanoid enemies, 3 v4.0 specialist archetypes & land Bosses through articulated striding-leg renderer!
    const isArcher = e.kind === 'archer';
    const specialistKind = isBannerBearer
      ? 'banner_bearer'
      : isShieldGuard
      ? 'shield_guard'
      : isFireSapper
      ? 'fire_sapper'
      : undefined;
    const assetKey: AssetKey = e.isBoss
      ? (e.kind as AssetKey)
      : isArcher
      ? 'enemy_archer'
      : 'enemy_infantry';
    const legPalette =
      e.kind === 'boss_huaxiong'
        ? LEG_PALETTES.boss_huaxiong
        : e.kind === 'boss_xiahoudun'
        ? LEG_PALETTES.boss_xiahoudun
        : e.kind === 'boss_caoren'
        ? LEG_PALETTES.boss_caoren
        : isArcher
        ? LEG_PALETTES.enemy_archer
        : isBannerBearer
        ? LEG_PALETTES.enemy_banner_bearer
        : isShieldGuard
        ? LEG_PALETTES.enemy_shield_guard
        : isFireSapper
        ? LEG_PALETTES.enemy_fire_sapper
        : LEG_PALETTES.enemy_infantry;
    const weaponKind = isArcher
      ? 'crossbow'
      : e.kind === 'boss_caoren'
      ? 'halberd'
      : e.isBoss
      ? 'axe_glaive'
      : isBannerBearer
      ? 'spear'
      : 'saber';
    const hipNormX = isArcher ? 0.65 : e.kind === 'boss_caoren' ? 0.5 : 0.55;

    const res = drawArticulatedHumanoid(ctx, {
      x: e.x,
      y: e.y,
      footY,
      uid: e.uid,
      time,
      assetKey,
      fallbackAssetKey: 'enemy_infantry',
      specialistKind,
      postureTilt: isFireSapper ? 0.19 : 0,
      strideScale: isFireSapper ? 0.34 : isShieldGuard ? 0.21 : 0.26,
      shieldBroken: isShieldGuard && e.statuses.armorBreak > 0,
      fuseDoused: isFireSapper && (e.statuses.water > 0 || isStunned),
      facing: enemyFacing,
      spriteH,
      maxW,
      attackTimer: e.attackTimer,
      attackInterval: e.attackInterval,
      attackAnim: e.attackAnim,
      isMoving,
      isStunned,
      hitFlash: e.hitFlash,
      weaponKind,
      accentColor: e.isBoss
        ? '#ff7666'
        : isBannerBearer
        ? '#ffd666'
        : isShieldGuard
        ? '#e8c47a'
        : isFireSapper
        ? '#ff8c38'
        : isArcher
        ? '#ffd480'
        : '#ffb8a8',
      legPalette,
      torsoFadeStart: e.isBoss ? 0.69 : 0.67,
      torsoFadeEnd: e.isBoss ? 0.77 : 0.75,
      hipNormX,
      legThickness: e.isBoss ? 1.32 : isShieldGuard ? 1.14 : isFireSapper ? 0.88 : 0.96
    });

    if (res.moveAmp > 0.15) {
      drawFootDustPuffs(ctx, e.x, footY, res.stridePhase, enemyFacing, res.moveAmp, e.uid, e.isBoss ? 1.2 : 0.85);
    }
  } else if (isCaocaoLandBoss) {
    // 4a. Land-Campaign Supreme Commander Cao Cao (`魏武曹操·亲征`, ZERO wooden boat on dry land!)
    const footTrack = sampleFootMotion(e.uid, e.x, e.y, time, isMoving, isStunned, 7.6);
    const atk = isStunned
      ? { lungeX: 0, tilt: 0, scaleX: 1, scaleY: 1, strikeGlow: 0 }
      : computeAttackMotion(e.attackTimer, e.attackInterval, enemyFacing, e.blockedByUid !== null, 'hero_melee', e.attackAnim);
    const stunJitter = isStunned ? Math.sin(time * 34 + e.uid) * 1.4 : 0;

    if (footTrack.moveAmp > 0.15) {
      drawMarchStrideShadows(ctx, e.x, footY, footTrack.stridePhase, footTrack.moveAmp, 9.5);
      drawFootDustPuffs(ctx, e.x, footY, footTrack.stridePhase, enemyFacing, footTrack.moveAmp, e.uid, 1.25);
    }

    // Fluttering dark-gold & crimson Wei Dragon Battle Banner rising behind commander's trailing shoulder
    ctx.save();
    const poleX = e.x - enemyFacing * 22;
    const poleTopY = footY - 114;
    ctx.fillStyle = '#3b2414';
    ctx.fillRect(poleX - 1.3, poleTopY, 2.6, 86);
    ctx.fillStyle = '#ffe078';
    ctx.beginPath();
    ctx.arc(poleX, poleTopY - 1, 2.5, 0, Math.PI * 2);
    ctx.fill();
    drawFlutteringPennant(
      ctx,
      poleX - enemyFacing * 1.2,
      poleTopY + 2,
      30,
      15,
      -enemyFacing as 1 | -1,
      time,
      e.uid * 1.7,
      '#2c1218',
      '#a82026',
      '#ffe278'
    );
    ctx.restore();

    // Subtle dark-gold sovereign conqueror backdrop glow + rising embers
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const auraPulse = 0.2 + 0.1 * Math.sin(time * 5.2 + e.uid);
    const ag = ctx.createRadialGradient(e.x, footY - 56, 6, e.x, footY - 56, 46);
    ag.addColorStop(0, `rgba(255, 218, 108, ${auraPulse * 0.75})`);
    ag.addColorStop(0.58, `rgba(196, 46, 38, ${auraPulse * 0.65})`);
    ag.addColorStop(1, 'rgba(120, 14, 18, 0)');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.arc(e.x, footY - 56, 46, 0, Math.PI * 2);
    ctx.fill();

    for (let m = 0; m < 4; m++) {
      const mp = (time * 1.25 + m * 0.25 + e.uid * 0.13) % 1;
      const mx = e.x + Math.sin(time * 3.4 + m * 2.1 + e.uid) * 24;
      const my = footY - 14 - mp * 88;
      ctx.fillStyle = m % 2 === 0 ? `rgba(255, 232, 134, ${Math.sin(mp * Math.PI) * 0.85})` : `rgba(255, 96, 54, ${Math.sin(mp * Math.PI) * 0.78})`;
      ctx.beginPath();
      ctx.arc(mx, my, 1.9 * (1 - mp * 0.35), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // `hero_caocao` natively faces RIGHT (+1), `boss_caoren` natively faces LEFT (-1) -> mirror dynamically to `enemyFacing`!
    const caocaoImg = assets.get('hero_caocao') ?? assets.get('boss_caoren');
    if (caocaoImg) {
      const isHeroArt = caocaoImg === assets.get('hero_caocao');
      const scaleSign = isHeroArt ? enemyFacing : -enemyFacing;
      const breath = Math.sin(time * 3.4 + e.uid);
      const strideBob =
        footTrack.moveAmp > 0.1 ? Math.abs(Math.sin(footTrack.stridePhase)) * 3.2 * footTrack.moveAmp : 0;
      const marchTilt = enemyFacing * footTrack.moveAmp * Math.cos(footTrack.stridePhase) * 0.032;
      drawBottomAnchoredSprite(
        ctx,
        caocaoImg,
        e.x + atk.lungeX + stunJitter,
        footY - strideBob,
        spriteH,
        maxW,
        scaleSign * (1 - breath * 0.012) * atk.scaleX,
        (1 + breath * 0.02) * atk.scaleY,
        marchTilt + atk.tilt
      );
    }

    // Conqueror's golden saber slash overlay aligned with `enemyFacing`
    drawHeroAttackWeaponOverlay(
      ctx,
      'caocao',
      e.uid,
      e.x,
      e.y,
      footY,
      enemyFacing,
      time,
      e.attackTimer,
      e.attackInterval,
      e.attackAnim,
      '#ffd452'
    );

    if (e.hitFlash > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const fg = ctx.createRadialGradient(e.x, e.y - 12, 2, e.x, e.y - 12, 42);
      fg.addColorStop(0, 'rgba(255, 224, 175, 0.58)');
      fg.addColorStop(1, 'rgba(255, 90, 55, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(e.x, e.y - 12, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else {
    // 4b. True Waterborne Cao Cao Giant Warship (`boss_caocao_ship`, natively faces LEFT -1 -> mirrors for East!)
    const atk = isStunned
      ? { lungeX: 0, tilt: 0, scaleX: 1, scaleY: 1, strikeGlow: 0 }
      : computeAttackMotion(e.attackTimer, e.attackInterval, enemyFacing, e.blockedByUid !== null, 'crossbow', e.attackAnim);
    const stunJitter = isStunned ? Math.sin(time * 34 + e.uid) * 1.4 : 0;
    const img = assets.get('boss_caocao_ship');

    // Waterline foam ripples beneath hull (anchored expanding shore-foam rings vs sailing wake)
    ctx.save();
    if (anchoredAtShore) {
      // Staggered white-foam & pale-aqua shore-anchoring water wave rings lapping around moored hull
      for (let rIdx = 0; rIdx < 2; rIdx++) {
        const rp = (time * 0.78 + rIdx * 0.5 + e.uid * 0.11) % 1;
        const rx = 44 + rp * 26;
        const ry = 13 + rp * 8;
        const ra = Math.sin(rp * Math.PI) * 0.68;
        ctx.strokeStyle = rIdx === 0 ? `rgba(226, 250, 255, ${ra})` : `rgba(146, 224, 250, ${ra * 0.85})`;
        ctx.lineWidth = 2.0 - rp * 0.9;
        ctx.beginPath();
        ctx.ellipse(e.x, footY - 3, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Subtle bow shoreline splash froth on forward prow
      const splashA = 0.42 + 0.24 * Math.sin(time * 4.8 + e.uid);
      ctx.fillStyle = `rgba(230, 252, 255, ${splashA})`;
      ctx.beginPath();
      ctx.ellipse(e.x + enemyFacing * 42, footY - 2, 11, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Gentle sailing stern wake foam lines trailing behind `-enemyFacing`
      for (let wIdx = 0; wIdx < 2; wIdx++) {
        const wp = (time * 1.15 + wIdx * 0.5) % 1;
        const wx = e.x - enemyFacing * (24 + wp * 34);
        const wa = (1 - wp) * 0.48;
        ctx.strokeStyle = `rgba(216, 246, 255, ${wa})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(wx, footY - 9 - wp * 4);
        ctx.quadraticCurveTo(wx - enemyFacing * 8, footY - 2, wx, footY + 5 + wp * 4);
        ctx.stroke();
      }
    }
    ctx.restore();

    if (img) {
      // Gentle buoyant wave bobbing (calm & organic when moored at shoreline)
      const bobY = anchoredAtShore
        ? Math.sin(time * 2.1 + e.uid) * 2.8
        : Math.sin(time * 2.4 + e.uid) * 2.4;
      const sway = anchoredAtShore
        ? Math.cos(time * 1.7 + e.uid) * 0.02
        : Math.cos(time * 2.0 + e.uid) * 0.015;
      drawBottomAnchoredSprite(
        ctx,
        img,
        e.x + atk.lungeX + stunJitter,
        footY - bobY,
        spriteH,
        maxW,
        -enemyFacing * atk.scaleX,
        atk.scaleY,
        sway + atk.tilt
      );

      // Subtle bow naval cannon muzzle flash on forward prow when firing artillery volleys
      if ((e.attackAnim ?? 0) > 0.16 && !isStunned) {
        const flashA = Math.min(1, ((e.attackAnim ?? 0) - 0.16) / 0.22);
        const bowX = e.x + enemyFacing * 52;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const mg = ctx.createRadialGradient(bowX, footY - 46, 2, bowX, footY - 46, 20);
        mg.addColorStop(0, `rgba(255, 248, 195, ${0.88 * flashA})`);
        mg.addColorStop(0.5, `rgba(255, 146, 48, ${0.52 * flashA})`);
        mg.addColorStop(1, 'rgba(220, 48, 16, 0)');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(bowX, footY - 46, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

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

    // Compact bow naval anchor badge (`⚓ 泊岸炮击`) when anchored at shoreline
    if (anchoredAtShore) {
      ctx.save();
      const tagX = e.x + enemyFacing * 36;
      const tagY = footY - 24 + Math.sin(time * 3.8 + e.uid) * 1.4;
      const tagText = '⚓ 泊岸炮击';
      ctx.font = 'bold 9.5px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const tw = ctx.measureText(tagText).width + 10;
      ctx.fillStyle = 'rgba(14, 28, 46, 0.9)';
      ctx.beginPath();
      ctx.roundRect(tagX - tw * 0.5, tagY - 7, tw, 14, 4);
      ctx.fill();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 1.15;
      ctx.stroke();
      ctx.fillStyle = '#e4f6ff';
      ctx.fillText(tagText, tagX, tagY + 0.4);
      ctx.textBaseline = 'alphabetic';
      ctx.restore();
    }
  }

  // Enemy Level Strategy Buff VFX: Bronze-Gold Shield Halo (`shieldTimer`) & Charge Wind-Streaks (`chargeBuffTimer`)
  if ((e.shieldTimer ?? 0) > 0) {
    ctx.save();
    const sPulse = 0.65 + 0.35 * Math.sin(time * 6.5 + e.uid);
    const sr = e.isBoss ? 46 : isRam ? 36 : 27;
    const scy = footY - spriteH * 0.48;

    ctx.globalCompositeOperation = 'lighter';
    const sg = ctx.createRadialGradient(e.x, scy, sr * 0.2, e.x, scy, sr * 1.15);
    sg.addColorStop(0, 'rgba(255, 224, 128, 0.04)');
    sg.addColorStop(0.7, `rgba(232, 182, 74, ${0.26 * sPulse})`);
    sg.addColorStop(1, 'rgba(186, 126, 36, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(e.x, scy, sr * 1.15, 0, Math.PI * 2);
    ctx.fill();

    // Sculpted rotating bronze-gold octagonal shield ring
    ctx.save();
    ctx.translate(e.x, scy);
    ctx.rotate(time * 1.2 + e.uid);
    ctx.strokeStyle = `rgba(255, 218, 112, ${0.82 * sPulse})`;
    ctx.lineWidth = e.isBoss ? 2.4 : 1.85;
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI * 2) / 8;
      const vx = Math.cos(a) * sr;
      const vy = Math.sin(a) * sr;
      if (k === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // Crisp leading curved bronze shield arc facing forward along `enemyFacing`
    ctx.strokeStyle = `rgba(255, 244, 186, ${0.88 * sPulse})`;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(
      e.x + enemyFacing * 4,
      scy,
      sr * 0.84,
      enemyFacing === 1 ? -Math.PI * 0.35 : Math.PI * 0.65,
      enemyFacing === 1 ? Math.PI * 0.35 : Math.PI * 1.35
    );
    ctx.stroke();
    ctx.restore();
  }

  if ((e.chargeBuffTimer ?? 0) > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const ccy = footY - spriteH * 0.45;
    // Streaming amber-crimson speed wind-streaks flowing behind `-enemyFacing`
    for (let i = 0; i < 4; i++) {
      const wp = (time * 3.8 + i * 0.25 + e.uid * 0.13) % 1;
      const sy = ccy - 18 + i * 12 + Math.sin(time * 10 + i) * 2;
      const xStart = e.x + enemyFacing * (14 - wp * 16);
      const len = (24 + (i % 2) * 14) * (e.isBoss ? 1.3 : 1);
      const xEnd = xStart - enemyFacing * len;
      const a = Math.sin(wp * Math.PI) * 0.82;
      const wg = ctx.createLinearGradient(xStart, sy, xEnd, sy);
      wg.addColorStop(0, `rgba(255, 240, 172, ${a})`);
      wg.addColorStop(0.55, `rgba(255, 146, 52, ${a * 0.72})`);
      wg.addColorStop(1, 'rgba(255, 92, 36, 0)');
      ctx.strokeStyle = wg;
      ctx.lineWidth = i % 2 === 0 ? 2.2 : 1.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(xStart, sy);
      ctx.quadraticCurveTo((xStart + xEnd) * 0.5, sy - 3, xEnd, sy);
      ctx.stroke();
    }

    // Leading aerodynamic charge slipstream arc ahead of unit (`+enemyFacing`)
    const coneA = 0.52 + 0.26 * Math.sin(time * 14 + e.uid);
    ctx.strokeStyle = `rgba(255, 214, 118, ${coneA})`;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.arc(
      e.x + enemyFacing * 10,
      ccy,
      e.isBoss ? 34 : 22,
      enemyFacing === 1 ? -Math.PI * 0.28 : Math.PI * 0.72,
      enemyFacing === 1 ? Math.PI * 0.28 : Math.PI * 1.28
    );
    ctx.stroke();
    ctx.restore();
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
  ctx.fillStyle = 'rgba(10, 6, 4, 0.92)';
  ctx.fillRect(e.x - bw / 2 - 1, by - 1, bw + 2, e.isBoss ? 8 : 5.5);
  if (activeColorblindMode) {
    ctx.strokeStyle = '#120804';
    ctx.lineWidth = 1;
    ctx.strokeRect(e.x - bw / 2 - 1, by - 1, bw + 2, e.isBoss ? 8 : 5.5);
  }
  ctx.fillStyle = activeColorblindMode
    ? e.isBoss
      ? '#ff7a00'
      : '#ff8c1a'
    : e.isBoss
    ? '#ff3b5c'
    : '#e84848';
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
  drawResourceOrb(ctx, orb, time);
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
  time: number,
  showGranaryBonus = false
): void {
  const footY = outpost.y + 18;
  const pct = Math.min(1, Math.abs(outpost.progress) / 100);
  const leaningPlayer = outpost.owner === 'player' || (outpost.owner === 'neutral' && outpost.progress > 0);
  const leaningEnemy = outpost.owner === 'enemy' || (outpost.owner === 'neutral' && outpost.progress < 0);
  const isContested =
    (outpost.owner === 'neutral' && pct > 0.02) ||
    (outpost.owner === 'player' && outpost.progress < 99) ||
    (outpost.owner === 'enemy' && outpost.progress > -99);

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

  // Grounded multi-layer stone-plinth contact AO shadow under beacon pedestal & flagpole
  ctx.save();
  const basePad = ctx.createRadialGradient(outpost.x, footY - 1, 6, outpost.x, footY - 1, 32);
  basePad.addColorStop(0, 'rgba(32, 24, 16, 0.52)');
  basePad.addColorStop(0.65, 'rgba(48, 38, 26, 0.24)');
  basePad.addColorStop(1, 'rgba(48, 38, 26, 0)');
  ctx.fillStyle = basePad;
  ctx.beginPath();
  ctx.ellipse(outpost.x, footY - 1, 32, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  drawGroundShadow(ctx, outpost.x, footY, 24, 9.2, 0.52);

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

  // 4. Compact sculpted tactical status nameplate + ownership prefix + `+1粮仓` territory badge
  const isEn = getLocale() === 'en-US';
  const ownerPrefix =
    outpost.owner === 'player'
      ? isEn
        ? 'Allied'
        : '我方'
      : outpost.owner === 'enemy'
      ? isEn
        ? 'Enemy'
        : '敌方'
      : isEn
      ? 'Neutral'
      : '无主';
  const baseLabel =
    outpost.label ??
    (outpost.owner === 'player'
      ? isEn
        ? 'Beacon'
        : '烽火台'
      : outpost.owner === 'enemy'
      ? isEn
        ? 'Beacon'
        : '烽火台'
      : isEn
      ? 'Outpost'
      : '烽火台');
  const text = `${ownerPrefix} · ${baseLabel}`;
  ctx.save();
  ctx.font = 'bold 10px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  const tw = ctx.measureText(text).width + 12;
  const pillY = footY + 11;
  ctx.fillStyle = 'rgba(16, 12, 8, 0.88)';
  ctx.beginPath();
  ctx.roundRect(outpost.x - tw / 2, pillY - 7, tw, 14, 4);
  ctx.fill();
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = 1.15;
  ctx.stroke();
  ctx.fillStyle =
    outpost.owner === 'player' ? '#b8ffd8' : outpost.owner === 'enemy' ? '#ffb8c0' : '#eadfc8';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, outpost.x, pillY + 0.5);

  // Territory Granary Cap bonus pill (`🌾 +1粮仓` / `🌾 +1 Granary`) on 2D RTS strategic territory strongholds
  if (showGranaryBonus) {
    const bonusText =
      outpost.owner === 'player'
        ? isEn
          ? '🌾 +1 Granary'
          : '🌾 +1粮仓'
        : outpost.owner === 'enemy'
        ? isEn
          ? '🌾 Enemy +1'
          : '🌾 敌+1粮仓'
        : isEn
        ? '🌾 +1 Granary'
        : '🌾 占领+1粮仓';
    ctx.font = 'bold 9px "Microsoft YaHei", sans-serif';
    const bw = ctx.measureText(bonusText).width + 10;
    const bonusY = pillY + 14.5;
    ctx.fillStyle =
      outpost.owner === 'player'
        ? 'rgba(16, 46, 30, 0.9)'
        : outpost.owner === 'enemy'
        ? 'rgba(54, 16, 20, 0.9)'
        : 'rgba(34, 26, 14, 0.88)';
    ctx.beginPath();
    ctx.roundRect(outpost.x - bw / 2, bonusY - 6, bw, 12, 3.5);
    ctx.fill();
    ctx.strokeStyle =
      outpost.owner === 'player'
        ? 'rgba(255, 224, 118, 0.85)'
        : outpost.owner === 'enemy'
        ? 'rgba(255, 110, 120, 0.78)'
        : 'rgba(232, 198, 126, 0.7)';
    ctx.lineWidth = 0.95;
    ctx.stroke();
    ctx.fillStyle =
      outpost.owner === 'player' ? '#ffe896' : outpost.owner === 'enemy' ? '#ffc4c4' : '#f2deb0';
    ctx.fillText(bonusText, outpost.x, bonusY + 0.4);
  }

  // Live contested capture progress callout above brazier (`占领中 XX%`)
  if (isContested && pct > 0.02) {
    const capPct = Math.round(pct * 100);
    const capLabel = isEn ? `Capturing ${capPct}%` : `争夺中 ${capPct}%`;
    ctx.font = 'bold 9.5px "Microsoft YaHei", sans-serif';
    const cw = ctx.measureText(capLabel).width + 10;
    const cy = footY - 72 + Math.sin(time * 5.2 + outpost.x) * 1.4;
    ctx.fillStyle = 'rgba(18, 12, 8, 0.9)';
    ctx.beginPath();
    ctx.roundRect(outpost.x - cw / 2, cy - 6.5, cw, 13, 3.5);
    ctx.fill();
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = leaningPlayer ? '#b8ffd8' : leaningEnemy ? '#ffc2c8' : '#ffe8a8';
    ctx.fillText(capLabel, outpost.x, cy + 0.4);
  }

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

/**
 * Renders an animated 2.5D Three Kingdoms Master Craftsman (`巧匠`) who marches out to
 * buildings, hammers rhythmically with golden forging sparks during upgrades, and returns.
 */
export function drawArtisanSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  state: 'idle' | 'walking_to' | 'working' | 'returning',
  facing: 1 | -1,
  phase: number,
  time: number
): void {
  const footY = y + 14;
  const isWalking = state === 'walking_to' || state === 'returning';
  const isWorking = state === 'working';
  // GameEngine advances `artisan.phase` by `dt * 7.5`; fallback cleanly to `time` if a static seed is passed.
  const animClock = phase > 0.001 ? phase : time * 7.5;
  const walkCycle = isWalking ? animClock * 1.55 : 0;
  const hammerCycle = ((animClock * 0.278) % 1 + 1) % 1;
  const stepBounce = isWalking
    ? Math.abs(Math.sin(walkCycle)) * 2.6
    : Math.sin(time * 3.8 + animClock * 0.2) * 0.6;
  const bodyLean = isWalking
    ? 0.1
    : isWorking
    ? 0.08 + Math.sin(hammerCycle * Math.PI * 2) * 0.085
    : 0;

  // Ground shadow
  drawGroundShadow(ctx, x, footY, 11, 4.5, 0.42);

  // Tiny boot dust puffs while briskly walking to/from job site
  if (isWalking) {
    drawFootDustPuffs(ctx, x, footY, walkCycle, facing, 0.8, Math.round(phase * 100), 0.62);
  }

  ctx.save();
  ctx.translate(x, footY);
  ctx.scale(facing, 1);

  // 1. Articulated striding craftsman legs (cloth trousers + laced straw/leather boots)
  const strideSin = isWalking ? Math.sin(walkCycle) : 0;
  const drawLeg = (hipX: number, swing: number, isFar: boolean) => {
    const hipY = -14 - stepBounce * 0.5;
    const kneeX = hipX + swing * 5.2;
    const kneeY = -7.5 - Math.max(0, swing) * 2.2;
    const footX = hipX + swing * 7.8;
    const footPosY = Math.min(-1, -1.5 - Math.max(0, swing) * 3.4);

    ctx.strokeStyle = isFar ? '#362b21' : '#574534';
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(kneeX, kneeY);
    ctx.lineTo(footX, footPosY);
    ctx.stroke();

    // Cloth leg-wrap & boot
    ctx.fillStyle = isFar ? '#241a12' : '#3d2a1c';
    ctx.beginPath();
    ctx.ellipse(footX + 1.4, footPosY + 0.5, 3.2, 1.7, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  drawLeg(-1.5, -strideSin, true);
  drawLeg(1.8, strideSin, false);

  // 2. Torso + Back Wooden Tool Satchel + Leather Craftsman Apron
  ctx.save();
  ctx.translate(0, -14 - stepBounce);
  ctx.rotate(bodyLean);

  // Wooden tool pack slung on back (mallet & saw handle peeking out)
  ctx.fillStyle = '#5c3c20';
  ctx.beginPath();
  ctx.roundRect(-9.5, -13, 6.2, 10.5, 2);
  ctx.fill();
  ctx.fillStyle = '#a87d4b';
  ctx.fillRect(-8.6, -17.5, 2.0, 5.2); // wooden saw handle
  ctx.fillStyle = '#8b93a0';
  ctx.fillRect(-6.0, -16.8, 1.8, 4.5); // chisel tip

  // Coarse hemp linen tunic
  const tunicGrad = ctx.createLinearGradient(-5, -15, 6, 1);
  tunicGrad.addColorStop(0, '#c8ac7d');
  tunicGrad.addColorStop(0.6, '#967950');
  tunicGrad.addColorStop(1, '#5e482e');
  ctx.fillStyle = tunicGrad;
  ctx.beginPath();
  ctx.roundRect(-5.2, -15.5, 10.8, 15.8, 3.2);
  ctx.fill();

  // Deep brown leather blacksmith/carpenter apron + brass belt buckle
  const apronGrad = ctx.createLinearGradient(-3, -12, 5, 2);
  apronGrad.addColorStop(0, '#6e3f22');
  apronGrad.addColorStop(1, '#361c0d');
  ctx.fillStyle = apronGrad;
  ctx.beginPath();
  ctx.moveTo(-2.5, -12);
  ctx.lineTo(5.2, -12);
  ctx.lineTo(5.8, 1.5);
  ctx.lineTo(-3.2, 1.5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#24140b';
  ctx.fillRect(-5.2, -5.8, 10.8, 2.2);
  ctx.fillStyle = '#e8c15e';
  ctx.fillRect(1.2, -6.1, 2.8, 2.7);

  // 3. Craftsman Head + Traditional Han Linen Cap (`工匠巾帽`) with trailing ribbon
  ctx.fillStyle = '#e0ac82';
  ctx.beginPath();
  ctx.arc(0.8, -19.8, 4.8, 0, Math.PI * 2);
  ctx.fill();

  // Subtle shaded cloth headband / craftsman cap
  const capGrad = ctx.createLinearGradient(-4, -26, 5, -20);
  capGrad.addColorStop(0, '#4f6d82');
  capGrad.addColorStop(0.55, '#2e4658');
  capGrad.addColorStop(1, '#1a2a36');
  ctx.fillStyle = capGrad;
  ctx.beginPath();
  ctx.arc(0.4, -21.2, 5.1, Math.PI * 0.95, Math.PI * 2.08);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d4a94e';
  ctx.fillRect(-4.5, -21.8, 9.8, 1.5);

  // Fluttering cloth cap ribbon tail behind head
  const ribSway = Math.sin(time * 8 + phase) * 2.2;
  ctx.strokeStyle = '#3c586c';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(-4.4, -21);
  ctx.quadraticCurveTo(-7.5, -20 + ribSway * 0.5, -10.5, -18.5 + ribSway);
  ctx.stroke();

  // Friendly focused eye dot
  ctx.fillStyle = '#1a120c';
  ctx.beginPath();
  ctx.arc(3.0, -19.6, 0.75, 0, Math.PI * 2);
  ctx.fill();

  // 4. Arm & Forging Iron Hammer (rhythmic overhead hammering + sparks when working!)
  let armAngle = -0.35;
  let strikeFlash = 0;

  if (isWorking) {
    if (hammerCycle < 0.48) {
      // Raise iron hammer high overhead
      const u = hammerCycle / 0.48;
      armAngle = -0.25 - 1.75 * u * (2 - u);
    } else if (hammerCycle < 0.72) {
      // Snap hammer down onto timber/anvil!
      const u = (hammerCycle - 0.48) / 0.24;
      armAngle = -2.0 + 2.35 * Math.pow(u, 0.55);
      if (u > 0.65) strikeFlash = Math.sin(((u - 0.65) / 0.35) * Math.PI);
    } else {
      // Small rebound
      const u = (hammerCycle - 0.72) / 0.28;
      armAngle = 0.35 - 0.6 * u;
    }
  } else if (isWalking) {
    armAngle = -0.45 + strideSin * 0.42;
  } else {
    armAngle = -1.15 + Math.sin(time * 3.2 + phase) * 0.08;
  }

  ctx.save();
  ctx.translate(2.5, -11.5);
  ctx.rotate(armAngle);

  // Tunic sleeve + forearm
  ctx.strokeStyle = '#b39568';
  ctx.lineWidth = 3.0;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(7.5, 0);
  ctx.stroke();

  // Wooden hammer handle + heavy iron hammer head
  ctx.strokeStyle = '#6e4722';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(6.5, 2.5);
  ctx.lineTo(13.5, -9.5);
  ctx.stroke();

  const headGrad = ctx.createLinearGradient(9, -13, 17, -7);
  headGrad.addColorStop(0, '#c8d0dc');
  headGrad.addColorStop(0.5, '#59606d');
  headGrad.addColorStop(1, '#262930');
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.roundRect(9.2, -12.8, 7.6, 4.6, 1.2);
  ctx.fill();
  ctx.restore();

  // Dazzling golden hammering sparks on every strike impact!
  if (isWorking && strikeFlash > 0.06) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const ix = 16;
    const iy = -6;
    const sg = ctx.createRadialGradient(ix, iy, 1, ix, iy, 13);
    sg.addColorStop(0, `rgba(255, 250, 195, ${strikeFlash * 0.95})`);
    sg.addColorStop(0.5, `rgba(255, 178, 52, ${strikeFlash * 0.65})`);
    sg.addColorStop(1, 'rgba(255, 96, 20, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(ix, iy, 13, 0, Math.PI * 2);
    ctx.fill();

    for (let s = 0; s < 5; s++) {
      const a = -2.3 + s * 0.72;
      const dist = 5 + (1 - strikeFlash) * 11 + (s % 2) * 3;
      ctx.fillStyle = s % 2 === 0 ? '#fff5b8' : '#ffaa38';
      ctx.beginPath();
      ctx.arc(ix + Math.cos(a) * dist, iy + Math.sin(a) * dist, 1.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore(); // end torso
  ctx.restore(); // end artisan
}

/**
 * Renders tiered collectible battlefield resource drops (`drawResourceOrb`):
 * - `grain`: Lv.1 Small Sack → Lv.2 Gold-Trimmed Official Pouch → Lv.3 Jade Harvest Chest → Lv.4 Royal Imperial Coffer
 * - `iron`: Lv.1 Rough Pig Iron → Lv.2 Gleaming Steel Ingot → Lv.3 Violet-Gold Dark Iron → Lv.4 Blazing Celestial Meteor Iron
 * - `masterwork`: Blazing Crimson-Gold `🔥 淬火神兵匣` buff reliquary!
 */
export function drawResourceOrb(
  ctx: CanvasRenderingContext2D,
  orb: ResourceOrbRenderInput,
  time: number
): void {
  const kind = orb.kind ?? 'grain';
  const tier = Math.max(1, Math.min(4, Math.round(orb.tier ?? 1)));
  const fadeAlpha =
    orb.life !== undefined && orb.life < 1.2 ? Math.max(0.2, orb.life / 1.2) : 1;
  const seed = orb.uid !== undefined ? orb.uid * 1.37 : orb.x * 0.07 + orb.y * 0.11;
  const bob = orb.flying ? 0 : Math.sin(time * 5.2 + seed) * 2.4;
  const pulse = 0.8 + 0.2 * Math.sin(time * 6.5 + seed);

  ctx.save();
  ctx.globalAlpha = fadeAlpha;

  // Ground contact shadow (hidden while magnetized and flying toward treasury HUD)
  if (!orb.flying) {
    drawGroundShadow(ctx, orb.x, orb.y + 13, 12 + tier * 1.4, 4.8, 0.36);
  }

  ctx.translate(orb.x, orb.y + bob);
  if (orb.flying) {
    ctx.scale(1.08, 1.08);
    // Subtle golden magnetic comet halo while flying toward HUD
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const fg = ctx.createRadialGradient(0, 0, 2, 0, 0, 24);
    fg.addColorStop(0, 'rgba(255, 244, 180, 0.55)');
    fg.addColorStop(1, 'rgba(255, 196, 68, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (kind === 'masterwork') {
    // Blazing Crimson-Gold `🔥 淬火神兵匣`
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(0, 0, 3, 0, 0, 34);
    halo.addColorStop(0, `rgba(255, 236, 152, ${0.78 * pulse})`);
    halo.addColorStop(0.5, `rgba(255, 96, 36, ${0.48 * pulse})`);
    halo.addColorStop(1, 'rgba(220, 24, 16, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fill();

    // Pulsing crimson-gold beacon ring
    ctx.strokeStyle = `rgba(255, 210, 92, ${0.72 * pulse})`;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(0, 0, 17 + Math.sin(time * 8) * 2.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Ornate crimson-lacquered & gilded iron weapon reliquary box
    const cg = ctx.createLinearGradient(-13, -10, 13, 10);
    cg.addColorStop(0, '#c82d22');
    cg.addColorStop(0.5, '#781414');
    cg.addColorStop(1, '#3b090c');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.roundRect(-13, -8, 26, 17, 3);
    ctx.fill();

    // Gilded gold frame & molten core clasp
    ctx.strokeStyle = '#ffe078';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(-12, -2, 24, 2.2);
    ctx.beginPath();
    ctx.arc(0, -1, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff5cc';
    ctx.beginPath();
    ctx.arc(0, -1, 2.0, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'grain') {
    // 4-Tier Granary Drops
    const glowR = 20 + tier * 4.5;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, glowR);
    if (tier >= 4) {
      g.addColorStop(0, `rgba(255, 244, 165, ${0.86 * pulse})`);
      g.addColorStop(0.55, `rgba(255, 192, 56, ${0.46 * pulse})`);
      g.addColorStop(1, 'rgba(255, 140, 20, 0)');
    } else if (tier === 3) {
      g.addColorStop(0, `rgba(182, 255, 196, ${0.72 * pulse})`);
      g.addColorStop(0.55, `rgba(255, 214, 96, ${0.38 * pulse})`);
      g.addColorStop(1, 'rgba(90, 210, 120, 0)');
    } else {
      g.addColorStop(0, `rgba(255, 224, 118, ${(0.52 + tier * 0.1) * pulse})`);
      g.addColorStop(1, 'rgba(255, 180, 40, 0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, glowR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (tier <= 2) {
      // Lv.1 Small Burlap Grain Sack / Lv.2 Gold-Trimmed Official Grain Pouch
      const sGrad = ctx.createLinearGradient(-11, -8, 11, 10);
      sGrad.addColorStop(0, tier === 2 ? '#e2b862' : '#cf9f4e');
      sGrad.addColorStop(1, tier === 2 ? '#916420' : '#7a5218');
      ctx.fillStyle = sGrad;
      ctx.beginPath();
      ctx.ellipse(0, 2, tier === 2 ? 12.5 : 11, tier === 2 ? 10 : 9, 0, 0, Math.PI * 2);
      ctx.fill();
      if (tier === 2) {
        ctx.strokeStyle = '#ffe078';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      // Tied sack neck
      ctx.fillStyle = '#9c6e26';
      ctx.beginPath();
      ctx.moveTo(-5.5, -6.5);
      ctx.lineTo(5.5, -6.5);
      ctx.lineTo(4, -11.5);
      ctx.lineTo(-4, -11.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = tier === 2 ? '#fff099' : '#ffd166';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-5.5, -6);
      ctx.lineTo(5.5, -6);
      ctx.stroke();
    } else {
      // Lv.3 Jade Abundant Grain Chest / Lv.4 Royal Imperial Gilded Tribute Coffer
      const w = tier >= 4 ? 26 : 23;
      const h = tier >= 4 ? 17 : 15;
      const boxGrad = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
      if (tier >= 4) {
        boxGrad.addColorStop(0, '#ffe37a');
        boxGrad.addColorStop(0.5, '#c9881e');
        boxGrad.addColorStop(1, '#753f0c');
      } else {
        boxGrad.addColorStop(0, '#5ad69a');
        boxGrad.addColorStop(0.5, '#268a5e');
        boxGrad.addColorStop(1, '#124a34');
      }
      ctx.fillStyle = boxGrad;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h / 2 + 1, w, h, 3);
      ctx.fill();
      ctx.strokeStyle = '#ffe896';
      ctx.lineWidth = tier >= 4 ? 1.8 : 1.35;
      ctx.stroke();

      // Imperial clasp / jade seal
      ctx.fillStyle = tier >= 4 ? '#d92e2e' : '#ffe078';
      ctx.beginPath();
      ctx.arc(0, 1, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // 4-Tier Foundry Iron Drops (`iron`)
    const glowR = 18 + tier * 4.5;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, glowR);
    if (tier >= 4) {
      g.addColorStop(0, `rgba(255, 232, 146, ${0.84 * pulse})`);
      g.addColorStop(0.55, `rgba(255, 118, 42, ${0.48 * pulse})`);
      g.addColorStop(1, 'rgba(200, 36, 18, 0)');
    } else if (tier === 3) {
      g.addColorStop(0, `rgba(214, 162, 255, ${0.76 * pulse})`);
      g.addColorStop(0.6, `rgba(148, 92, 224, ${0.36 * pulse})`);
      g.addColorStop(1, 'rgba(110, 60, 190, 0)');
    } else if (tier === 2) {
      g.addColorStop(0, `rgba(192, 232, 255, ${0.68 * pulse})`);
      g.addColorStop(1, 'rgba(100, 175, 235, 0)');
    } else {
      g.addColorStop(0, `rgba(176, 196, 218, ${0.46 * pulse})`);
      g.addColorStop(1, 'rgba(110, 130, 155, 0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, glowR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (tier === 1) {
      // Lv.1 Rough Pig-Iron Ore Chunk
      const ig = ctx.createLinearGradient(-10, -8, 10, 8);
      ig.addColorStop(0, '#96a2b2');
      ig.addColorStop(0.5, '#596370');
      ig.addColorStop(1, '#2a3038');
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.moveTo(-10, 4);
      ctx.lineTo(-7, -7);
      ctx.lineTo(3, -9);
      ctx.lineTo(10, -2);
      ctx.lineTo(8, 7);
      ctx.lineTo(-5, 8);
      ctx.closePath();
      ctx.fill();
    } else {
      // Lv.2 Gleaming Steel Ingot / Lv.3 Violet-Gold Dark Iron / Lv.4 Celestial Meteor Iron
      const ig = ctx.createLinearGradient(-12, -9, 12, 9);
      if (tier >= 4) {
        ig.addColorStop(0, '#fff0a6');
        ig.addColorStop(0.45, '#e87e28');
        ig.addColorStop(1, '#681c14');
      } else if (tier === 3) {
        ig.addColorStop(0, '#e6b8ff');
        ig.addColorStop(0.5, '#6b3fa0');
        ig.addColorStop(1, '#26173d');
      } else {
        ig.addColorStop(0, '#e8f4ff');
        ig.addColorStop(0.5, '#8fa6be');
        ig.addColorStop(1, '#3d4d5e');
      }
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.moveTo(-13, 6);
      ctx.lineTo(-9, -7);
      ctx.lineTo(9, -7);
      ctx.lineTo(13, 6);
      ctx.closePath();
      ctx.fill();

      // Specular ingot top facet + molten veins on Lv.4
      ctx.fillStyle = tier >= 4 ? 'rgba(255, 246, 185, 0.78)' : 'rgba(255, 255, 255, 0.42)';
      ctx.beginPath();
      ctx.moveTo(-7.5, -5.2);
      ctx.lineTo(7.5, -5.2);
      ctx.lineTo(9.5, -0.5);
      ctx.lineTo(-9.5, -0.5);
      ctx.closePath();
      ctx.fill();

      if (tier >= 3) {
        ctx.strokeStyle = '#ffe078';
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }
    }
  }

  // Rising golden sparkle motes on Tier 3+ or Masterwork drops
  if (tier >= 3 || kind === 'masterwork') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const sp = (time * 1.4 + i * 0.33 + seed) % 1;
      const sx = -8 + i * 8 + Math.sin(time * 5 + i) * 2;
      const sy = -7 - sp * 15;
      ctx.fillStyle = `rgba(255, 242, 168, ${Math.sin(sp * Math.PI) * 0.9})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Crisp compact value/type tag below drop (respects optional custom label)
  let tagText = orb.label;
  if (!tagText) {
    if (kind === 'masterwork') {
      tagText = '🔥淬火神兵';
    } else if (kind === 'grain') {
      const parts = [`+${orb.amount}粮`];
      if (orb.coinsAmount && orb.coinsAmount > 0) parts.push(`+${orb.coinsAmount}钱`);
      if (orb.ironAmount && orb.ironAmount > 0) parts.push(`+${orb.ironAmount}铁`);
      tagText = parts.join(' ');
    } else {
      const parts = [`+${orb.amount}铁`];
      if (orb.coinsAmount && orb.coinsAmount > 0) parts.push(`+${orb.coinsAmount}钱`);
      tagText = parts.join(' ');
    }
  }

  ctx.font = 'bold 9.5px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(tagText).width + 8;
  ctx.fillStyle = 'rgba(16, 11, 7, 0.84)';
  ctx.beginPath();
  ctx.roundRect(-tw / 2, 11, tw, 13, 3.5);
  ctx.fill();
  ctx.strokeStyle =
    kind === 'masterwork'
      ? '#ff8547'
      : kind === 'grain'
      ? '#ffd166'
      : tier >= 3
      ? '#d896ff'
      : '#9ec8e8';
  ctx.lineWidth = 0.95;
  ctx.stroke();
  ctx.fillStyle =
    kind === 'masterwork' ? '#ffe0b8' : kind === 'grain' ? '#fff0b3' : '#d8eeff';
  ctx.fillText(tagText, 0, 17.8);
  ctx.textBaseline = 'alphabetic';

  ctx.restore();
}

// ---------------------------------------------------------------------------
// v2.3.0 Tactical Focus-Fire Target Reticle & Epic Top-Center Boss HUD Bar
// ---------------------------------------------------------------------------

/**
 * Renders a sleek rotating 4-quadrant crimson-gold tactical focus-fire reticle around
 * a player-designated enemy or Boss (`🎯 全军集火`), keeping the target silhouette completely clear.
 */
export function drawFocusTargetMarker(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  isBoss: boolean,
  time: number
): void {
  const footY = y + (isBoss ? 32 : 20);
  const rx = isBoss ? 44 : 28;
  const ry = rx * 0.37;
  const pulse = 0.5 + 0.5 * Math.sin(time * 7.5);
  const rot = time * 1.45;

  ctx.save();

  // 1. Soft crimson-gold lock-on ground wash beneath target (never occludes sprite)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(x, footY - 2, rx * 0.18, x, footY - 2, rx * 1.24);
  halo.addColorStop(0, 'rgba(255, 58, 52, 0.04)');
  halo.addColorStop(0.68, `rgba(255, 62, 54, ${0.22 + pulse * 0.16})`);
  halo.addColorStop(0.9, `rgba(255, 206, 92, ${0.14 + pulse * 0.12})`);
  halo.addColorStop(1, 'rgba(255, 48, 36, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.ellipse(x, footY - 2, rx * 1.24, ry * 1.24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Perspective-projected rotating 4-quadrant crimson-gold tactical reticle ring
  ctx.save();
  ctx.translate(x, footY - 2);
  ctx.scale(1, ry / rx);

  // Subtle counter-rotating inner dotted tracker ring
  ctx.save();
  ctx.rotate(-rot * 0.7);
  ctx.strokeStyle = `rgba(255, 224, 134, ${0.46 + pulse * 0.24})`;
  ctx.lineWidth = 1.3;
  ctx.setLineDash([4, 5]);
  ctx.beginPath();
  ctx.arc(0, 0, rx * 0.74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Outer 4-quadrant rotating crimson-gold arcs + inward-breathing gilded arrowheads
  ctx.rotate(rot);
  const arcHalfSpan = 0.52;
  const ringR = rx + (1 - pulse) * 2.6;
  for (let q = 0; q < 4; q++) {
    const centerA = (q * Math.PI) / 2;

    // Crimson shadow arc
    ctx.strokeStyle = 'rgba(180, 22, 26, 0.9)';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, ringR, centerA - arcHalfSpan, centerA + arcHalfSpan);
    ctx.stroke();

    // Molten gold specular core arc
    ctx.strokeStyle = q % 2 === 0 ? '#ffe074' : '#ff6b58';
    ctx.lineWidth = 1.65;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, centerA - arcHalfSpan + 0.06, centerA + arcHalfSpan - 0.06);
    ctx.stroke();

    // Inward-pointing tactical gilded chevron bracket at each cardinal quadrant
    ctx.save();
    ctx.rotate(centerA);
    const tipX = ringR - 5.2 - pulse * 2.2;
    ctx.fillStyle = '#ffe688';
    ctx.strokeStyle = 'rgba(130, 14, 18, 0.92)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(tipX, 0);
    ctx.lineTo(tipX + 6.5, -3.6);
    ctx.lineTo(tipX + 5.0, 0);
    ctx.lineTo(tipX + 6.5, 3.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // 3. Crisp overhead `🎯 全军集火` micro-badge (clamped safely inside viewport top)
  const bob = Math.sin(time * 6.4) * 1.8;
  const badgeY = Math.max(16, y - (isBoss ? 94 : 58) + bob);
  const label = '🎯 全军集火';

  ctx.font = 'bold 9.5px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const pw = ctx.measureText(label).width + 12;
  const ph = 15;

  // Crimson lacquer pill + gilded bronze-gold rim
  ctx.fillStyle = 'rgba(68, 12, 16, 0.92)';
  ctx.beginPath();
  ctx.roundRect(x - pw / 2, badgeY - ph / 2, pw, ph, 4.5);
  ctx.fill();
  ctx.strokeStyle = `rgba(255, 214, 102, ${0.84 + pulse * 0.16})`;
  ctx.lineWidth = 1.35;
  ctx.stroke();

  // Crisp downward golden pointer chevron connecting badge to target
  ctx.fillStyle = '#ffd666';
  ctx.beginPath();
  ctx.moveTo(x - 3.6, badgeY + ph / 2 + 0.5);
  ctx.lineTo(x + 3.6, badgeY + ph / 2 + 0.5);
  ctx.lineTo(x, badgeY + ph / 2 + 4.4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#fff2c4';
  ctx.fillText(label, x, badgeY + 0.4);
  ctx.textBaseline = 'alphabetic';

  ctx.restore();
}

const BOSS_STATUS_META: Array<{ key: StatusEffect; text: string; accent: string; bg: string }> = [
  { key: 'fire', text: '🔥灼烧', accent: '#ff7a3d', bg: 'rgba(66, 22, 10, 0.9)' },
  { key: 'lightning', text: '⚡感电', accent: '#c58fff', bg: 'rgba(42, 18, 66, 0.9)' },
  { key: 'water', text: '💧潮湿', accent: '#5eb8ff', bg: 'rgba(12, 36, 66, 0.9)' },
  { key: 'wind', text: '🌪风蚀', accent: '#6cebf5', bg: 'rgba(12, 48, 56, 0.9)' },
  { key: 'armorBreak', text: '🛡破甲', accent: '#ff5c6c', bg: 'rgba(66, 14, 24, 0.9)' },
  { key: 'charm', text: '💖魅惑', accent: '#ff82ba', bg: 'rgba(66, 16, 44, 0.9)' }
];

/**
 * Renders a commercial-grade centered Three Kingdoms Boss War-Banner HUD bar at the top
 * of the battlefield canvas (`topY = 46` default so it never collides with top banners/HUD).
 */
export function drawBossHudBar(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  boss: BossHudRenderInput,
  time: number,
  topY = 46
): void {
  const maxHp = Math.max(1, boss.maxHp);
  const hp = Math.max(0, boss.hp);
  const hpPct = Math.max(0, Math.min(1, hp / maxHp));
  const ghostPct = sampleBossGhostHpRatio(boss.uid, hpPct, time);
  const isEnraged = hpPct < 0.3;
  const enragePulse = isEnraged ? 0.5 + 0.5 * Math.sin(time * 9.5) : 0;

  const w = Math.max(248, Math.min(440, viewW * 0.44));
  const h = 38;
  const leftX = (viewW - w) * 0.5;
  const rightX = leftX + w;

  ctx.save();

  // 1. Subtle drop shadow + Low-HP (<30%) Crimson-Gold Enrage Outer Pulse Aura
  if (isEnraged) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(255, 76, 56, ${0.38 + enragePulse * 0.44})`;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.roundRect(leftX - 2, topY - 2, w + 4, h + 4, 8);
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = 'rgba(6, 3, 2, 0.46)';
  ctx.beginPath();
  ctx.roundRect(leftX + 2, topY + 3, w, h, 6);
  ctx.fill();

  // 2. Dark Lacquer & Bronze Carved War-Banner Backing Frame
  const panelGrad = ctx.createLinearGradient(leftX, topY, leftX, topY + h);
  panelGrad.addColorStop(0, isEnraged ? 'rgba(54, 14, 14, 0.94)' : 'rgba(34, 17, 13, 0.92)');
  panelGrad.addColorStop(0.55, 'rgba(20, 11, 9, 0.93)');
  panelGrad.addColorStop(1, 'rgba(13, 7, 6, 0.95)');
  ctx.fillStyle = panelGrad;
  ctx.beginPath();
  ctx.roundRect(leftX, topY, w, h, 6);
  ctx.fill();

  // Ornate gilded dark-bronze outer rim + subtle inner highlight bevel
  const frameGrad = ctx.createLinearGradient(leftX, topY, rightX, topY + h);
  if (isEnraged) {
    frameGrad.addColorStop(0, '#ff8652');
    frameGrad.addColorStop(0.5, '#ffe078');
    frameGrad.addColorStop(1, '#e8413a');
  } else {
    frameGrad.addColorStop(0, '#d8aa54');
    frameGrad.addColorStop(0.5, '#ffe496');
    frameGrad.addColorStop(1, '#9c6e2c');
  }
  ctx.strokeStyle = frameGrad;
  ctx.lineWidth = 1.65;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 232, 165, 0.22)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.roundRect(leftX + 2, topY + 2, w - 4, h - 4, 4.5);
  ctx.stroke();

  // Four sculpted bronze corner rivets + tapered banner side brackets
  ctx.fillStyle = '#e8c068';
  for (const [rx, ry] of [
    [leftX + 5.5, topY + 5.5],
    [rightX - 5.5, topY + 5.5],
    [leftX + 5.5, topY + h - 5.5],
    [rightX - 5.5, topY + h - 5.5]
  ]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 1.35, 0, Math.PI * 2);
    ctx.fill();
  }

  // Side sculpted bronze end-caps
  ctx.fillStyle = '#b6863a';
  ctx.beginPath();
  ctx.moveTo(rightX + 1, topY + 11);
  ctx.lineTo(rightX + 7, topY + h * 0.5);
  ctx.lineTo(rightX + 1, topY + h - 11);
  ctx.closePath();
  ctx.fill();

  // 3. Left Crimson-Gold Dragon-Crest `👑` Medallion
  const crestX = leftX + 20;
  const crestY = topY + h * 0.5;
  const crestR = 14.5;

  ctx.save();
  const crestGrad = ctx.createRadialGradient(crestX - 3, crestY - 4, 2, crestX, crestY, crestR);
  crestGrad.addColorStop(0, '#c82a24');
  crestGrad.addColorStop(0.62, '#6c1012');
  crestGrad.addColorStop(1, '#2a0608');
  ctx.fillStyle = crestGrad;
  ctx.beginPath();
  ctx.arc(crestX, crestY, crestR, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = isEnraged ? '#ffe888' : '#e6bc62';
  ctx.lineWidth = 1.75;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 240, 178, 0.42)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.arc(crestX, crestY, crestR - 3, 0, Math.PI * 2);
  ctx.stroke();

  ctx.font = '13px "Segoe UI Emoji", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('👑', crestX, crestY + 0.8);
  ctx.restore();

  // 4. Header Row: Boss Name + Optional Subtitle / Enrage Pill + Exact HP/MaxHP Readout
  const barX = leftX + 41;
  const barW = w - 52;
  const titleY = topY + 11.5;

  ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isEnraged ? '#ffe599' : '#fff0c8';
  ctx.fillText(boss.name, barX, titleY);

  const nameW = ctx.measureText(boss.name).width;
  if (isEnraged) {
    const tagX = barX + nameW + 7;
    ctx.font = 'bold 9px "Microsoft YaHei", sans-serif';
    const eLabel = '🔥狂暴';
    const ew = ctx.measureText(eLabel).width + 8;
    ctx.fillStyle = `rgba(186, 26, 26, ${0.85 + enragePulse * 0.15})`;
    ctx.beginPath();
    ctx.roundRect(tagX, titleY - 6, ew, 12, 3.5);
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.fillStyle = '#fff5cc';
    ctx.textAlign = 'center';
    ctx.fillText(eLabel, tagX + ew * 0.5, titleY + 0.4);
  } else if (boss.subtitle) {
    ctx.font = '10px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = 'rgba(226, 198, 148, 0.84)';
    ctx.textAlign = 'left';
    ctx.fillText(`· ${boss.subtitle}`, barX + nameW + 5, titleY + 0.4);
  }

  // Crisp exact HP / MaxHP counter on right side of header
  ctx.font = 'bold 10.5px "Consolas", "Microsoft YaHei", monospace';
  ctx.textAlign = 'right';
  ctx.fillStyle = isEnraged ? '#ff9ea4' : '#f4e0b4';
  ctx.fillText(`${Math.ceil(hp)} / ${Math.ceil(maxHp)}`, barX + barW, titleY + 0.4);

  // 5. Main 10-Segment Crimson-Gold Boss HP Bar + White-Gold Delayed Ghost Trail
  const barY = topY + 20.5;
  const barH = 11;

  // Recessed obsidian bar trough
  ctx.fillStyle = 'rgba(8, 4, 4, 0.96)';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(186, 142, 68, 0.62)';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // Clip inner fills cleanly inside rounded trough
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(barX + 0.8, barY + 0.8, barW - 1.6, barH - 1.6, 2.2);
  ctx.clip();

  const innerW = barW - 1.6;
  const innerX = barX + 0.8;
  const innerY = barY + 0.8;
  const innerH = barH - 1.6;

  // White-gold delayed damage trail
  if (ghostPct > hpPct + 0.003) {
    const gGrad = ctx.createLinearGradient(innerX, innerY, innerX + innerW, innerY);
    gGrad.addColorStop(0, '#fff6cc');
    gGrad.addColorStop(1, '#f0bc58');
    ctx.fillStyle = gGrad;
    ctx.fillRect(innerX, innerY, innerW * ghostPct, innerH);
  }

  // Deep crimson -> gilded scarlet HP fill gradient (intensifies on enrage!)
  const hpGrad = ctx.createLinearGradient(innerX, innerY, innerX + innerW, innerY + innerH);
  if (isEnraged) {
    hpGrad.addColorStop(0, enragePulse > 0.5 ? '#c4181e' : '#961016');
    hpGrad.addColorStop(0.55, enragePulse > 0.5 ? '#ff4a38' : '#e0282c');
    hpGrad.addColorStop(1, enragePulse > 0.5 ? '#ffb84d' : '#ff7a38');
  } else {
    hpGrad.addColorStop(0, '#85131c');
    hpGrad.addColorStop(0.52, '#cc282e');
    hpGrad.addColorStop(0.86, '#e85236');
    hpGrad.addColorStop(1, '#f4a246');
  }
  ctx.fillStyle = hpGrad;
  ctx.fillRect(innerX, innerY, innerW * hpPct, innerH);

  // Subtle metallic specular sheen across top 30% of filled bar
  ctx.fillStyle = 'rgba(255, 240, 206, 0.24)';
  ctx.fillRect(innerX, innerY, innerW * hpPct, innerH * 0.32);

  // 10-segment calibration divider ticks (stronger center 50% divider!)
  for (let seg = 1; seg < 10; seg++) {
    const tx = innerX + (innerW * seg) / 10;
    const isHalf = seg === 5;
    ctx.fillStyle = isHalf ? 'rgba(255, 224, 140, 0.55)' : 'rgba(12, 6, 5, 0.55)';
    ctx.fillRect(tx - (isHalf ? 0.8 : 0.5), innerY, isHalf ? 1.6 : 1.0, isHalf ? innerH : innerH * 0.78);
  }
  ctx.restore();

  // Optional subtle Boss skill-charge shimmer wire tucked cleanly beneath HP bar
  if (boss.skillCharge !== undefined && boss.skillCharge > 0) {
    const charge = Math.max(0, Math.min(1, boss.skillCharge));
    const cy = barY + barH + 2.2;
    ctx.fillStyle = 'rgba(255, 198, 72, 0.22)';
    ctx.fillRect(barX, cy, barW, 2);
    ctx.fillStyle = charge > 0.82 ? '#fff099' : '#f2a838';
    ctx.fillRect(barX, cy, barW * charge, 2);
  }

  // 6. Active Elemental Status Pills cleanly arrayed directly beneath Boss bar
  const statusMap = boss.statuses as Partial<Record<StatusEffect, number>>;
  const activeStatuses = BOSS_STATUS_META.filter((s) => (statusMap[s.key] ?? 0) > 0);
  if (activeStatuses.length > 0) {
    ctx.font = 'bold 9.5px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const pillH = 15;
    const pillGap = 5;
    const pills = activeStatuses.map((s) => {
      const rem = statusMap[s.key] ?? 0;
      const text = rem >= 1 ? `${s.text} ${Math.ceil(rem)}s` : s.text;
      const pw = ctx.measureText(text).width + 10;
      return { ...s, text, pw };
    });

    const totalW = pills.reduce((sum, p) => sum + p.pw, 0) + (pills.length - 1) * pillGap;
    let curX = viewW * 0.5 - totalW * 0.5;
    const pillY = topY + h + 4;

    for (const p of pills) {
      ctx.fillStyle = p.bg;
      ctx.beginPath();
      ctx.roundRect(curX, pillY, p.pw, pillH, 4.5);
      ctx.fill();
      ctx.strokeStyle = p.accent;
      ctx.lineWidth = 1.05;
      ctx.stroke();

      ctx.fillStyle = '#fff5e0';
      ctx.fillText(p.text, curX + p.pw * 0.5, pillY + pillH * 0.5 + 0.4);
      curX += p.pw + pillGap;
    }
  }

  ctx.textBaseline = 'alphabetic';
  ctx.restore();
}

// ---------------------------------------------------------------------------
// v2.5.0 Historical Siege Wall Embellishments & Five Signature Siege Tactic VFX
// ---------------------------------------------------------------------------

export type SiegeScenarioVisualId =
  | 'hefei_215'
  | 'chencang_228'
  | 'fancheng_219'
  | 'xicheng_228';

export type SiegeTacticVfxKind =
  | 'xiaoyao_charge'
  | 'chencang_boulders'
  | 'fancheng_dike'
  | 'xicheng_guqin'
  | 'siege_assault_order';

/**
 * Renders historical Three Kingdoms fortress embellishments along the besieged city wall:
 * crimson-gold calligraphic gatehouse plaque (`【合肥】`/`【陈仓】`/`【樊城】`/`【西城】`),
 * fluttering faction pennants, flickering wall braziers, scenario-specific ambiance
 * (Han-River flood waves at Fancheng, sandalwood incense & golden guqin notes at Xicheng,
 * flaming boulder racks at Chencang, iron gate lances at Hefei), and bronze fortification
 * shield armor plating when `fortifyLevel > 0` (`1..3`).
 */
export function drawSiegeWallEmbellishments(
  ctx: CanvasRenderingContext2D,
  scenarioId: SiegeScenarioVisualId,
  cityBadge: string,
  fortifyLevel: number,
  wallX: number,
  stageH: number,
  time: number,
  role: 'defender' | 'attacker'
): void {
  const isLeftWall = role === 'defender';
  // Direction pointing from the wall OUT onto the battlefield (+1 right for left citadel, -1 left for right city)
  const faceDir: 1 | -1 = isLeftWall ? 1 : -1;
  const wallCenterX = isLeftWall ? wallX - 78 : wallX + 78;
  const parapetX = wallX - faceDir * 8;
  const fLv = Math.max(0, Math.min(3, Math.floor(fortifyLevel)));

  ctx.save();

  // 1. Scenario-Specific Environmental Wall Base Details
  if (scenarioId === 'fancheng_219') {
    // Surging Han-River white-crested flood waves lapping continuously against the fortress foundation
    ctx.save();
    const waveLeft = isLeftWall ? wallX - 30 : wallX - 18;
    const waveRight = isLeftWall ? wallX + 26 : wallX + 34;
    const waterGrad = ctx.createLinearGradient(waveLeft, 0, waveRight, 0);
    waterGrad.addColorStop(0, 'rgba(26, 98, 138, 0.08)');
    waterGrad.addColorStop(0.5, 'rgba(54, 152, 198, 0.34)');
    waterGrad.addColorStop(1, 'rgba(30, 108, 146, 0.04)');
    ctx.fillStyle = waterGrad;
    ctx.fillRect(waveLeft, 44, waveRight - waveLeft, stageH - 122);

    // Animated white-foam river ripples surging toward the masonry base
    for (let i = 0; i < 9; i++) {
      const p = (time * 0.72 + i * 0.111) % 1;
      const wy = 62 + i * ((stageH - 156) / 8) + Math.sin(time * 2.4 + i * 1.4) * 5;
      const surge = Math.sin(p * Math.PI) * 14;
      const wx = wallX + faceDir * (18 - surge);
      const alpha = Math.sin(p * Math.PI) * 0.68;

      ctx.strokeStyle = `rgba(210, 246, 255, ${alpha})`;
      ctx.lineWidth = 2.0 - p * 0.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(wx, wy - 14);
      ctx.quadraticCurveTo(wx - faceDir * 6, wy, wx, wy + 14);
      ctx.stroke();

      ctx.strokeStyle = `rgba(128, 214, 248, ${alpha * 0.55})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(wx + faceDir * 6, wy - 10);
      ctx.quadraticCurveTo(wx + faceDir * 2, wy, wx + faceDir * 6, wy + 10);
      ctx.stroke();
    }
    ctx.restore();
  } else if (scenarioId === 'chencang_228') {
    // Stacked iron-bound timber boulder racks & glowing pitch braziers poised along upper rampart
    ctx.save();
    for (const ry of [162, 344]) {
      const rx = parapetX - faceDir * 16;
      ctx.fillStyle = '#4a321e';
      ctx.fillRect(rx - 10, ry - 9, 20, 18);
      ctx.strokeStyle = '#8c6538';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(rx - 10, ry - 9, 20, 18);
      // Stacked granite/molten siege stones
      for (let b = 0; b < 3; b++) {
        const bx = rx - 5 + b * 5;
        const by = ry + (b === 1 ? -4 : 2);
        const bg = ctx.createRadialGradient(bx - 1, by - 1, 0.5, bx, by, 4.2);
        bg.addColorStop(0, '#c8beb0');
        bg.addColorStop(0.65, '#6b6258');
        bg.addColorStop(1, '#2a2622');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(bx, by, 4.0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  } else if (scenarioId === 'hefei_215') {
    // Gleaming cavalry spear-tips & crimson vanguard streamers poised at the central Sally Gate
    ctx.save();
    const gateY = stageH * 0.49;
    for (let s = -2; s <= 2; s++) {
      const sy = gateY + s * 11;
      const thrust = Math.sin(time * 4.2 + s * 1.1) * 1.8;
      const sx = parapetX + faceDir * (4 + thrust);
      ctx.strokeStyle = '#5e3b1e';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(sx - faceDir * 16, sy);
      ctx.lineTo(sx + faceDir * 6, sy);
      ctx.stroke();

      ctx.fillStyle = '#e8f1fa';
      ctx.beginPath();
      ctx.moveTo(sx + faceDir * 14, sy);
      ctx.lineTo(sx + faceDir * 5, sy - 2.3);
      ctx.lineTo(sx + faceDir * 5, sy + 2.3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 2. Bronze-Iron Fortification Armor Shield Plating (`fortifyLevel > 0`, Lv.1..3)
  if (fLv > 0) {
    ctx.save();
    // Vertical protective golden-bronze fortification shimmer curtain along the wall face
    const auraPulse = 0.55 + 0.45 * Math.sin(time * (3.4 + fLv * 0.8));
    const curtainW = 14 + fLv * 6;
    const cx0 = wallX - curtainW * 0.5;
    const veilGrad = ctx.createLinearGradient(cx0, 0, cx0 + curtainW, 0);
    veilGrad.addColorStop(0, 'rgba(255, 206, 92, 0)');
    veilGrad.addColorStop(0.5, `rgba(255, 214, 106, ${(0.08 + fLv * 0.055) * auraPulse})`);
    veilGrad.addColorStop(1, 'rgba(255, 206, 92, 0)');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = veilGrad;
    ctx.fillRect(cx0, 42, curtainW, stageH - 118);

    // Rising protective bronze-gold motes at Lv.2+
    if (fLv >= 2) {
      const moteCount = fLv === 3 ? 9 : 5;
      for (let m = 0; m < moteCount; m++) {
        const mp = (time * 0.65 + m / moteCount) % 1;
        const mx = wallX + Math.sin(time * 2.8 + m * 2.3) * 6;
        const my = stageH - 84 - mp * (stageH - 134);
        const ma = Math.sin(mp * Math.PI) * (fLv === 3 ? 0.82 : 0.55);
        ctx.fillStyle = m % 2 === 0 ? `rgba(255, 236, 152, ${ma})` : `rgba(255, 188, 66, ${ma})`;
        ctx.beginPath();
        ctx.arc(mx, my, fLv === 3 ? 1.85 : 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // 5 sculpted bronze-iron lamellar battlement shields anchored across the 5 battlefield lanes
    const shieldYs = [98, 186, 274, 362, 446];
    for (let idx = 0; idx < shieldYs.length; idx++) {
      const sy = shieldYs[idx];
      const sx = parapetX + faceDir * 2;
      ctx.save();
      ctx.translate(sx, sy);

      // Shield body (tapered Han hexagonal heavy bronze buckler)
      const sw = 10 + fLv * 1.4;
      const sh = 24 + fLv * 2.2;
      const sGrad = ctx.createLinearGradient(-sw, -sh * 0.5, sw, sh * 0.5);
      if (fLv >= 3) {
        sGrad.addColorStop(0, '#ffe896');
        sGrad.addColorStop(0.45, '#c89234');
        sGrad.addColorStop(1, '#5c3a12');
      } else if (fLv === 2) {
        sGrad.addColorStop(0, '#d8b26a');
        sGrad.addColorStop(0.5, '#876532');
        sGrad.addColorStop(1, '#3b2912');
      } else {
        sGrad.addColorStop(0, '#a68c64');
        sGrad.addColorStop(0.5, '#5f4f3c');
        sGrad.addColorStop(1, '#2a2219');
      }
      ctx.fillStyle = sGrad;
      ctx.beginPath();
      ctx.moveTo(0, -sh * 0.52);
      ctx.lineTo(sw * 0.58, -sh * 0.34);
      ctx.lineTo(sw * 0.52, sh * 0.34);
      ctx.lineTo(0, sh * 0.52);
      ctx.lineTo(-sw * 0.52, sh * 0.34);
      ctx.lineTo(-sw * 0.58, -sh * 0.34);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = fLv >= 3 ? '#fff2b0' : fLv === 2 ? '#ffd166' : '#c9a66b';
      ctx.lineWidth = fLv >= 3 ? 1.55 : 1.15;
      ctx.stroke();

      // Central embossed bronze shield boss + rivets
      ctx.fillStyle = fLv >= 2 ? '#ffe68a' : '#ccb07c';
      ctx.beginPath();
      ctx.arc(0, 0, 2.4 + fLv * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // 3. Fluttering Historical War Pennants Along the Ramparts
  const flagPal =
    scenarioId === 'xicheng_228'
      ? { dark: '#13422e', lit: '#2d8c60', trim: '#ffe488' }
      : scenarioId === 'fancheng_219'
      ? { dark: '#1a2c44', lit: '#3f6a9c', trim: '#ffd670' }
      : scenarioId === 'chencang_228'
      ? { dark: '#361a1c', lit: '#8c2828', trim: '#f2ca68' }
      : { dark: '#541216', lit: '#b82428', trim: '#ffe078' };

  const flagAnchors = [68, 224, 386];
  for (let f = 0; f < flagAnchors.length; f++) {
    const poleX = parapetX - faceDir * 22;
    const poleY = flagAnchors[f];
    // Timber flagpole with bronze spear finial
    ctx.fillStyle = '#4c321c';
    ctx.fillRect(poleX - 1.2, poleY, 2.4, 32);
    ctx.fillStyle = '#ffd978';
    ctx.beginPath();
    ctx.arc(poleX, poleY - 1, 2.1, 0, Math.PI * 2);
    ctx.fill();

    drawFlutteringPennant(
      ctx,
      poleX + faceDir * 1.2,
      poleY + 1,
      26,
      13,
      faceDir,
      time,
      f * 2.1 + (isLeftWall ? 0.5 : 3.2),
      flagPal.dark,
      flagPal.lit,
      flagPal.trim
    );
  }

  // 4. Flickering Wall Braziers & Rising Hearth Embers
  const brazierYs = [138, 276, 414];
  for (let b = 0; b < brazierYs.length; b++) {
    const bx = parapetX - faceDir * 6;
    const by = brazierYs[b];
    const flick = 0.72 + 0.28 * Math.sin(time * 14 + b * 2.7);

    // Iron fire-bowl silhouette
    ctx.fillStyle = '#25262c';
    ctx.beginPath();
    ctx.ellipse(bx, by + 2, 7, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffbf52';
    ctx.beginPath();
    ctx.ellipse(bx, by + 0.5, 4.8, 2.0, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const bg = ctx.createRadialGradient(bx, by - 2, 1.5, bx, by - 2, 22);
    bg.addColorStop(0, `rgba(255, 228, 140, ${0.52 * flick})`);
    bg.addColorStop(0.5, `rgba(255, 122, 36, ${0.32 * flick})`);
    bg.addColorStop(1, 'rgba(220, 52, 12, 0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(bx, by - 2, 22, 0, Math.PI * 2);
    ctx.fill();

    // 2 drifting hearth embers per brazier
    for (let e = 0; e < 2; e++) {
      const ep = (time * 1.15 + b * 0.31 + e * 0.5) % 1;
      const ex = bx + faceDir * (ep * 10) + Math.sin(time * 5 + e + b) * 3;
      const ey = by - 3 - ep * 24;
      ctx.fillStyle = `rgba(255, 212, 108, ${Math.sin(ep * Math.PI) * 0.85})`;
      ctx.beginPath();
      ctx.arc(ex, ey, 1.35 * (1 - ep * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 5. Xicheng Empty-Fortress Signature: Curling Sandalwood Incense Smoke + Golden Floating Guqin Notes
  if (scenarioId === 'xicheng_228') {
    ctx.save();
    // Twin serene cyan-silver incense wisps rising gently above the gatehouse tower
    for (let c = 0; c < 2; c++) {
      const cx = wallCenterX + (c === 0 ? -34 : 34);
      const cy = 124;
      for (let pIdx = 0; pIdx < 4; pIdx++) {
        const p = (time * 0.36 + pIdx * 0.25 + c * 0.14) % 1;
        const sx = cx + Math.sin(time * 1.8 + p * 6 + c * 2) * (4 + p * 9);
        const sy = cy - p * 54;
        const sr = 3.2 + p * 8.5;
        const sa = Math.sin(p * Math.PI) * 0.28;
        const sg = ctx.createRadialGradient(sx, sy, 1, sx, sy, sr);
        sg.addColorStop(0, `rgba(186, 232, 228, ${sa})`);
        sg.addColorStop(0.6, `rgba(128, 186, 188, ${sa * 0.5})`);
        sg.addColorStop(1, 'rgba(100, 150, 160, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 5 floating golden guqin musical notes drifting serenely out from the city tower (safe Unicode U+266A/U+266B)
    ctx.globalCompositeOperation = 'lighter';
    ctx.font = 'bold 14px "Segoe UI Symbol", "Microsoft YaHei", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let n = 0; n < 5; n++) {
      const np = (time * 0.42 + n * 0.2) % 1;
      const nx = wallCenterX + faceDir * (np * 62) + Math.sin(time * 2.5 + n * 1.9) * 8;
      const ny = 152 - np * 68 + Math.cos(time * 2.2 + n * 1.4) * 5;
      const na = Math.sin(np * Math.PI) * 0.88;
      ctx.fillStyle = n % 2 === 0 ? `rgba(255, 236, 152, ${na})` : `rgba(186, 255, 226, ${na})`;
      ctx.fillText(n % 2 === 0 ? '♪' : '♫', nx, ny);
    }
    ctx.textBaseline = 'alphabetic';
    ctx.restore();
  }

  // 6. Sculpted Crimson-Lacquer & Gilded-Bronze Ancient City Gate Plaque (`【合肥】`/`【陈仓】`/`【樊城】`/`【西城】`)
  ctx.save();
  const px = wallCenterX;
  const py = 96;
  const pw = 104;
  const ph = 38;

  // Soft shadow behind hanging gatehouse plaque
  ctx.fillStyle = 'rgba(8, 4, 2, 0.48)';
  ctx.beginPath();
  ctx.roundRect(px - pw * 0.5 + 2, py - ph * 0.5 + 3, pw, ph, 5);
  ctx.fill();

  // Traditional upturned Han wooden eave canopy crowning the plaque
  const roofGrad = ctx.createLinearGradient(px, py - ph * 0.5 - 12, px, py - ph * 0.5);
  roofGrad.addColorStop(0, '#6e4e2a');
  roofGrad.addColorStop(0.6, '#3c2714');
  roofGrad.addColorStop(1, '#24160a');
  ctx.fillStyle = roofGrad;
  ctx.beginPath();
  ctx.moveTo(px - pw * 0.6, py - ph * 0.5 + 1);
  ctx.quadraticCurveTo(px - pw * 0.45, py - ph * 0.5 - 9, px, py - ph * 0.5 - 11);
  ctx.quadraticCurveTo(px + pw * 0.45, py - ph * 0.5 - 9, px + pw * 0.6, py - ph * 0.5 + 1);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#d8aa54';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Deep cinnabar crimson-lacquer plaque tablet
  const plaqueGrad = ctx.createLinearGradient(px, py - ph * 0.5, px, py + ph * 0.5);
  plaqueGrad.addColorStop(0, '#9a1c1e');
  plaqueGrad.addColorStop(0.5, '#681012');
  plaqueGrad.addColorStop(1, '#3c080a');
  ctx.fillStyle = plaqueGrad;
  ctx.beginPath();
  ctx.roundRect(px - pw * 0.5, py - ph * 0.5, pw, ph, 4);
  ctx.fill();

  // Gilded double bronze-gold frame + corner cloud-stud bosses
  ctx.strokeStyle = fLv >= 2 ? '#ffe888' : '#e2b658';
  ctx.lineWidth = 2.0;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 236, 168, 0.48)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.roundRect(px - pw * 0.5 + 3.5, py - ph * 0.5 + 3.5, pw - 7, ph - 7, 2.5);
  ctx.stroke();

  ctx.fillStyle = '#ffe280';
  for (const [cx, cy] of [
    [px - pw * 0.5 + 5, py - ph * 0.5 + 5],
    [px + pw * 0.5 - 5, py - ph * 0.5 + 5],
    [px - pw * 0.5 + 5, py + ph * 0.5 - 5],
    [px + pw * 0.5 - 5, py + ph * 0.5 - 5]
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Gilded classic calligraphic city name (`【合肥】`, `【陈仓】`, `【樊城】`, `【西城】`)
  const badgeTitle = `【${cityBadge}】`;
  ctx.font = 'bold 17px "STKaiti", "KaiTi", "FangSong", "SimSun", "Microsoft YaHei", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(24, 6, 4, 0.72)';
  ctx.fillText(badgeTitle, px + 1, py + 1.5);
  ctx.fillStyle = '#ffeb9e';
  ctx.fillText(badgeTitle, px, py + 0.5);

  // Subtle swaying golden silk tassels dangling from plaque corners
  for (const side of [-1, 1]) {
    const tx = px + side * (pw * 0.42);
    const ty = py + ph * 0.5;
    const sway = Math.sin(time * 4.2 + side * 1.3) * 2.4;
    ctx.strokeStyle = '#e8ba54';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(tx + sway * 0.5, ty + 7, tx + sway, ty + 14);
    ctx.stroke();
  }

  // Optional compact Fortification Rank sub-ribbon directly beneath plaque (`🛡 固城 Lv.X`)
  if (fLv > 0) {
    const fLabel = `🛡 固城 Lv.${fLv}`;
    ctx.font = 'bold 9.5px "Microsoft YaHei", sans-serif';
    const fw = ctx.measureText(fLabel).width + 12;
    const fy = py + ph * 0.5 + 10;
    ctx.fillStyle = 'rgba(28, 18, 8, 0.9)';
    ctx.beginPath();
    ctx.roundRect(px - fw * 0.5, fy - 7, fw, 14, 4);
    ctx.fill();
    ctx.strokeStyle = fLv >= 3 ? '#ffe878' : '#d8aa54';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = '#fff0b2';
    ctx.fillText(fLabel, px, fy + 0.4);
  }

  ctx.textBaseline = 'alphabetic';
  ctx.restore();

  ctx.restore();
}

/**
 * Renders full-battlefield / localized signature VFX for all 4 Historical Siege Defender
 * Tactics plus the Attacker's All-Out Assault Order (`0..1` playback progress, zero `ctx.filter`).
 */
export function drawSiegeTacticVfx(
  ctx: CanvasRenderingContext2D,
  tacticKind: SiegeTacticVfxKind,
  progress: number,
  originX: number,
  viewW: number,
  stageH: number,
  time: number
): void {
  const p = Math.max(0, Math.min(1, progress));
  if (p <= 0 || p >= 1) return;

  const env = Math.min(1, p / 0.12) * Math.min(1, (1 - p) / 0.22);
  if (env <= 0.01) return;

  const dir: 1 | -1 = originX > viewW * 0.5 ? -1 : 1;
  const span = Math.max(760, viewW * 0.94);

  ctx.save();

  if (tacticKind === 'xiaoyao_charge') {
    // ⚡ 八百破十万 (Hefei Xiaoyao Ford): Golden-crimson cavalry gale surge + razor spear slashes across all lanes
    const easeOut = 1 - Math.pow(1 - p, 2.2);
    const frontX = originX + dir * easeOut * span * 0.88;

    ctx.globalCompositeOperation = 'lighter';

    // 1. Sweeping golden gale-front crescent light wall
    const wallGrad = ctx.createLinearGradient(frontX - dir * 180, 0, frontX + dir * 24, 0);
    wallGrad.addColorStop(0, 'rgba(255, 168, 48, 0)');
    wallGrad.addColorStop(0.65, `rgba(255, 198, 72, ${0.26 * env})`);
    wallGrad.addColorStop(0.92, `rgba(255, 246, 192, ${0.56 * env})`);
    wallGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(
      Math.min(frontX - dir * 180, frontX + dir * 24),
      26,
      204,
      stageH - 52
    );

    // 2. Razor-sharp crimson-gold cavalry lance slashes tearing across the 5 lanes
    for (let i = 0; i < 8; i++) {
      const laneY = 72 + i * ((stageH - 144) / 7);
      const localP = Math.max(0, Math.min(1, (p - i * 0.03) / 0.72));
      if (localP <= 0 || localP >= 1) continue;
      const lx = originX + dir * (Math.pow(localP, 0.72) * span * 0.9);
      const len = 135 + (i % 3) * 38;
      const a = Math.sin(localP * Math.PI) * env;

      const sGrad = ctx.createLinearGradient(lx - dir * len, laneY, lx, laneY);
      sGrad.addColorStop(0, 'rgba(220, 48, 28, 0)');
      sGrad.addColorStop(0.45, `rgba(255, 92, 42, ${0.62 * a})`);
      sGrad.addColorStop(0.85, `rgba(255, 224, 118, ${0.9 * a})`);
      sGrad.addColorStop(1, `rgba(255, 255, 232, ${a})`);
      ctx.fillStyle = sGrad;
      ctx.beginPath();
      ctx.moveTo(lx + dir * 14, laneY);
      ctx.lineTo(lx - dir * len, laneY - 5.2);
      ctx.lineTo(lx - dir * (len * 0.88), laneY);
      ctx.lineTo(lx - dir * len, laneY + 5.2);
      ctx.closePath();
      ctx.fill();

      // Spearhead golden starburst flare
      const flare = ctx.createRadialGradient(lx + dir * 6, laneY, 1, lx + dir * 6, laneY, 18);
      flare.addColorStop(0, `rgba(255, 252, 210, ${0.85 * a})`);
      flare.addColorStop(1, 'rgba(255, 160, 42, 0)');
      ctx.fillStyle = flare;
      ctx.beginPath();
      ctx.arc(lx + dir * 6, laneY, 18, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Swirling golden storm wind-ribbons & embers
    ctx.strokeStyle = `rgba(255, 228, 134, ${0.42 * env})`;
    ctx.lineWidth = 2.0;
    for (let w = 0; w < 5; w++) {
      const wy = 95 + w * 92;
      const waveOff = Math.sin(time * 12 + w * 1.7) * 18;
      ctx.beginPath();
      ctx.moveTo(frontX - dir * 210, wy + waveOff);
      ctx.quadraticCurveTo(frontX - dir * 90, wy - waveOff * 1.4, frontX + dir * 18, wy + waveOff * 0.4);
      ctx.stroke();
    }
  } else if (tacticKind === 'chencang_boulders') {
    // 🔥 火箭滚石 (Chencang Ironwall): Parabolic flaming arrow volleys + tumbling fiery siege boulders + impact craters
    // 1. Volley of 14 blazing fire arrows arcing down from the ramparts across the front 5 columns
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let aIdx = 0; aIdx < 14; aIdx++) {
      const startT = (aIdx % 5) * 0.06;
      const ap = (p - startT) / 0.56;
      if (ap <= 0 || ap >= 1) continue;

      const targetDist = 140 + ((aIdx * 79) % 440);
      const startY = 58 + ((aIdx * 37) % (stageH - 130));
      const endY = Math.min(stageH - 58, Math.max(58, startY + ((aIdx % 3) - 1) * 44));
      const arcH = 95 + (aIdx % 4) * 26;

      const curX = originX + dir * targetDist * ap;
      const curY = startY + (endY - startY) * ap - Math.sin(ap * Math.PI) * arcH;
      const prevAp = Math.max(0, ap - 0.08);
      const prevX = originX + dir * targetDist * prevAp;
      const prevY = startY + (endY - startY) * prevAp - Math.sin(prevAp * Math.PI) * arcH;

      const ag = ctx.createLinearGradient(prevX, prevY, curX, curY);
      ag.addColorStop(0, 'rgba(255, 92, 24, 0)');
      ag.addColorStop(0.65, `rgba(255, 168, 48, ${0.8 * env})`);
      ag.addColorStop(1, `rgba(255, 248, 196, ${0.95 * env})`);
      ctx.strokeStyle = ag;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(prevX, prevY);
      ctx.lineTo(curX, curY);
      ctx.stroke();

      // Blazing arrowhead spark
      ctx.fillStyle = `rgba(255, 242, 175, ${0.92 * env})`;
      ctx.beginPath();
      ctx.arc(curX, curY, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 2. 6 Rolling Flaming Granite Siege Boulders (`礌石`) smashing across the front siege zone
    const boulderSpecs = [
      { dist: 190, laneY: 112, t0: 0.14 },
      { dist: 310, laneY: 205, t0: 0.22 },
      { dist: 430, laneY: 300, t0: 0.30 },
      { dist: 250, laneY: 392, t0: 0.36 },
      { dist: 495, laneY: 162, t0: 0.42 },
      { dist: 375, laneY: 454, t0: 0.48 }
    ];

    for (let b = 0; b < boulderSpecs.length; b++) {
      const spec = boulderSpecs[b];
      const bp = (p - spec.t0) / 0.44;
      if (bp <= 0 || bp >= 1) continue;

      const impactX = originX + dir * spec.dist;
      const impactY = spec.laneY;

      if (bp < 0.52) {
        // Tumbling flaming boulder plunging from upper ramparts
        const fallU = bp / 0.52;
        const bx = originX + dir * spec.dist * (0.25 + 0.75 * fallU);
        const by = impactY - (1 - fallU * fallU) * 165;
        const rad = 11 + fallU * 4;

        // Ground shadow growing as boulder plummets
        ctx.fillStyle = `rgba(14, 8, 4, ${0.15 + fallU * 0.42})`;
        ctx.beginPath();
        ctx.ellipse(impactX, impactY + 8, 8 + fallU * 14, 3 + fallU * 5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Flaming comet trail
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const tg = ctx.createRadialGradient(bx, by, 2, bx, by, rad * 2.2);
        tg.addColorStop(0, 'rgba(255, 232, 130, 0.86)');
        tg.addColorStop(0.55, 'rgba(255, 96, 26, 0.52)');
        tg.addColorStop(1, 'rgba(200, 32, 10, 0)');
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.arc(bx, by, rad * 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Rotating craggy granite boulder body
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(time * 12 + b * 1.7);
        const rockGrad = ctx.createRadialGradient(-3, -3, 1, 0, 0, rad);
        rockGrad.addColorStop(0, '#c29e74');
        rockGrad.addColorStop(0.55, '#684e38');
        rockGrad.addColorStop(1, '#2a1d14');
        ctx.fillStyle = rockGrad;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ff9838';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      } else {
        // Fiery explosive impact shockwave ring + radial molten embers!
        const exU = (bp - 0.52) / 0.48;
        const fade = Math.pow(1 - exU, 1.35) * env;
        const ringR = 14 + exU * 54;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const eg = ctx.createRadialGradient(impactX, impactY, 2, impactX, impactY, ringR);
        eg.addColorStop(0, `rgba(255, 245, 185, ${0.72 * fade})`);
        eg.addColorStop(0.48, `rgba(255, 118, 32, ${0.52 * fade})`);
        eg.addColorStop(1, 'rgba(210, 28, 12, 0)');
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.ellipse(impactX, impactY, ringR, ringR * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(255, 214, 102, ${0.88 * fade})`;
        ctx.lineWidth = 2.6 * (1 - exU * 0.5);
        ctx.beginPath();
        ctx.ellipse(impactX, impactY, ringR, ringR * 0.48, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  } else if (tacticKind === 'fancheng_dike') {
    // 🛡 沉马固堤 (Fancheng Flood Defense): Jade-gold Bagua fortress barrier + surging receding flood-tide wall
    ctx.globalCompositeOperation = 'lighter';

    // 1. Towering Jade-Gold Bagua Protective Fortress Light Curtain along `originX`
    const barrierGrad = ctx.createLinearGradient(originX - 42, 0, originX + 42, 0);
    barrierGrad.addColorStop(0, 'rgba(64, 232, 162, 0)');
    barrierGrad.addColorStop(0.5, `rgba(116, 255, 196, ${0.46 * env})`);
    barrierGrad.addColorStop(1, 'rgba(255, 224, 122, 0)');
    ctx.fillStyle = barrierGrad;
    ctx.fillRect(originX - 42, 24, 84, stageH - 48);

    // Rotating octagonal Bagua protective emblem centered on the city gate
    ctx.save();
    ctx.translate(originX + dir * 12, stageH * 0.5);
    ctx.rotate(time * 1.15);
    const baguaR = 54 + Math.sin(p * Math.PI) * 16;
    ctx.strokeStyle = `rgba(132, 255, 198, ${0.82 * env})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI * 2) / 8;
      const vx = Math.cos(a) * baguaR;
      const vy = Math.sin(a) * baguaR;
      if (k === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 228, 132, ${0.68 * env})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, baguaR * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 2. Sweeping Turquoise-White Receding Flood-Tide Wave Wall pushing enemies backward
    const waveFront = originX + dir * (Math.pow(p, 0.78) * span * 0.78);
    const surfGrad = ctx.createLinearGradient(waveFront - dir * 165, 0, waveFront + dir * 24, 0);
    surfGrad.addColorStop(0, 'rgba(32, 146, 206, 0)');
    surfGrad.addColorStop(0.55, `rgba(68, 196, 238, ${0.38 * env})`);
    surfGrad.addColorStop(0.88, `rgba(218, 250, 255, ${0.68 * env})`);
    surfGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = surfGrad;
    ctx.fillRect(
      Math.min(waveFront - dir * 165, waveFront + dir * 24),
      32,
      189,
      stageH - 64
    );

    // Sculpted curling white-foam wave crest line spanning vertically across all 5 lanes
    ctx.strokeStyle = `rgba(232, 252, 255, ${0.88 * env})`;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    for (let y = 36; y <= stageH - 36; y += 16) {
      const curl = Math.sin(y * 0.055 - time * 10) * 10;
      const wx = waveFront + dir * curl;
      if (y === 36) ctx.moveTo(wx, y);
      else ctx.lineTo(wx, y);
    }
    ctx.stroke();
  } else if (tacticKind === 'xicheng_guqin') {
    // 🎵 城楼抚琴 (Xicheng Empty Fortress): 5 graceful concentric golden guqin acoustic shockwaves + Bagua clouds + notes
    const cy = stageH * 0.48;
    ctx.globalCompositeOperation = 'lighter';

    // Subtle warm parchment-gold acoustic aura blooming at the city tower
    const towerAura = ctx.createRadialGradient(originX, cy, 8, originX, cy, 150);
    towerAura.addColorStop(0, `rgba(255, 244, 184, ${0.52 * env})`);
    towerAura.addColorStop(0.55, `rgba(176, 236, 214, ${0.24 * env})`);
    towerAura.addColorStop(1, 'rgba(140, 210, 190, 0)');
    ctx.fillStyle = towerAura;
    ctx.beginPath();
    ctx.arc(originX, cy, 150, 0, Math.PI * 2);
    ctx.fill();

    // 5 majestic staggered golden guqin soundwave rings radiating across the entire map
    for (let rIdx = 0; rIdx < 5; rIdx++) {
      const rp = Math.max(0, Math.min(1, (p - rIdx * 0.095) / 0.62));
      if (rp <= 0 || rp >= 1) continue;
      const rad = 36 + rp * span * 1.08;
      const ringAlpha = Math.sin(rp * Math.PI) * env;

      // Primary golden soundwave arc
      ctx.strokeStyle =
        rIdx % 2 === 0
          ? `rgba(255, 232, 138, ${0.78 * ringAlpha})`
          : `rgba(178, 250, 224, ${0.68 * ringAlpha})`;
      ctx.lineWidth = 3.2 - rp * 1.4;
      ctx.beginPath();
      ctx.arc(originX, cy, rad, 0, Math.PI * 2);
      ctx.stroke();

      // Delicate harmonic secondary dashed cloud-scroll ring (`八卦云纹`)
      ctx.strokeStyle = `rgba(255, 246, 198, ${0.42 * ringAlpha})`;
      ctx.lineWidth = 1.3;
      ctx.setLineDash([12, 10]);
      ctx.lineDashOffset = -time * 42 + rIdx * 18;
      ctx.beginPath();
      ctx.arc(originX, cy, rad - 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Floating golden guqin musical notes & cloud emblems riding the wave crest
      ctx.font = 'bold 16px "Segoe UI Symbol", "Microsoft YaHei", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let n = 0; n < 4; n++) {
        const ang = (dir === 1 ? -0.62 : Math.PI - 0.62) + n * 0.42 + Math.sin(time * 2 + rIdx) * 0.06;
        const nx = originX + Math.cos(ang) * rad;
        const ny = cy + Math.sin(ang) * rad * 0.56;
        ctx.fillStyle = `rgba(255, 242, 174, ${0.88 * ringAlpha})`;
        ctx.fillText(n % 2 === 0 ? '♪' : '♫', nx, ny);
      }
    }

    // 7 shimmering horizontal guqin strings vibrating subtly near the tower
    for (let s = 0; s < 7; s++) {
      const sy = cy - 42 + s * 14;
      const vib = Math.sin(time * 38 + s * 1.7) * 3.5 * env;
      ctx.strokeStyle = `rgba(255, 238, 168, ${0.45 * env})`;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(originX - 24, sy);
      ctx.quadraticCurveTo(originX + dir * 48, sy + vib, originX + dir * 120, sy);
      ctx.stroke();
    }
    ctx.textBaseline = 'alphabetic';
  } else {
    // 🔥 全军总攻号令 (`siege_assault_order`): Thunderous crimson-gold war-drum shockwaves + flaming rally aura
    const cy = stageH * 0.5;
    ctx.globalCompositeOperation = 'lighter';

    // 1. Three rhythmic war-drum concentric crimson-gold shockwave rings booming from camp
    for (let d = 0; d < 3; d++) {
      const dp = Math.max(0, Math.min(1, (p - d * 0.14) / 0.72));
      if (dp <= 0 || dp >= 1) continue;
      const rad = 28 + dp * span * 0.92;
      const da = Math.sin(dp * Math.PI) * env;

      ctx.strokeStyle = d === 1 ? `rgba(255, 224, 118, ${0.84 * da})` : `rgba(255, 86, 48, ${0.82 * da})`;
      ctx.lineWidth = 4.2 - dp * 2.2;
      ctx.beginPath();
      ctx.arc(originX, cy, rad, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 2. Fiery scarlet-gold rally banner wash sweeping across the entire assault field
    const rallyGrad = ctx.createLinearGradient(originX, 0, originX + dir * span * 0.85, 0);
    rallyGrad.addColorStop(0, `rgba(255, 92, 36, ${0.38 * env})`);
    rallyGrad.addColorStop(0.45, `rgba(255, 176, 56, ${0.22 * env})`);
    rallyGrad.addColorStop(1, 'rgba(255, 72, 24, 0)');
    ctx.fillStyle = rallyGrad;
    ctx.fillRect(
      Math.min(originX, originX + dir * span * 0.85),
      20,
      span * 0.85,
      stageH - 40
    );

    // 3. Rising blazing battle-spirit embers & golden war-banner spears across the lanes
    for (let e = 0; e < 18; e++) {
      const ep = (p * 1.4 + e * 0.08) % 1;
      const ex = originX + dir * ((e * 67 + ep * 190) % (span * 0.82));
      const ey = stageH - 36 - ep * (stageH - 72);
      const ea = Math.sin(ep * Math.PI) * env * 0.9;
      ctx.fillStyle = e % 2 === 0 ? `rgba(255, 234, 140, ${ea})` : `rgba(255, 98, 42, ${ea})`;
      ctx.beginPath();
      ctx.arc(ex, ey, 2.4 * (1 - ep * 0.35), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// v2.6.0 Land-Campaign Blazing Fire-Wheel & Surging Flame Wave (`flame_wave`)
// ---------------------------------------------------------------------------

/**
 * Renders Zhou Yu / Wu Combo land-terrain fire attack (`flame_wave`):
 * a roaring spinning blazing war-wheel with surging flame-wave wake & flying embers
 * (ZERO wooden boat on dry land!). Pure high-speed Canvas 2D with zero `ctx.filter`.
 */
export function drawLandFlameWave(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  time: number,
  uid: number
): void {
  const flicker = 0.84 + 0.16 * Math.sin(time * 24 + uid * 2.3);
  const waveSway = Math.sin(time * 18 + uid * 1.7) * 4.2;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Subtle scorched ground heat glow beneath rolling flame wheel
  ctx.fillStyle = 'rgba(32, 10, 4, 0.34)';
  ctx.beginPath();
  ctx.ellipse(-6, 9, 24, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 1. Surging Trailing Flame Wave Plume (`冲锋火浪拖尾`)
  const plumeGrad = ctx.createLinearGradient(-50, 0, 18, 0);
  plumeGrad.addColorStop(0, 'rgba(180, 20, 8, 0)');
  plumeGrad.addColorStop(0.32, `rgba(235, 68, 18, ${0.56 * flicker})`);
  plumeGrad.addColorStop(0.72, `rgba(255, 162, 42, ${0.8 * flicker})`);
  plumeGrad.addColorStop(1, `rgba(255, 248, 194, ${0.92 * flicker})`);
  ctx.fillStyle = plumeGrad;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.quadraticCurveTo(2, -16 - waveSway * 0.35, -26, -11 + waveSway * 0.5);
  ctx.quadraticCurveTo(-40, -6 + waveSway * 0.8, -52, waveSway * 0.6);
  ctx.quadraticCurveTo(-40, 6 + waveSway * 0.8, -26, 11 - waveSway * 0.4);
  ctx.quadraticCurveTo(2, 16 - waveSway * 0.35, 16, 0);
  ctx.closePath();
  ctx.fill();

  // Inner incandescent white-gold flame core tongue
  const coreGrad = ctx.createLinearGradient(-28, 0, 14, 0);
  coreGrad.addColorStop(0, 'rgba(255, 130, 28, 0)');
  coreGrad.addColorStop(0.6, `rgba(255, 224, 118, ${0.76 * flicker})`);
  coreGrad.addColorStop(1, `rgba(255, 255, 232, ${0.95 * flicker})`);
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.moveTo(13, 0);
  ctx.quadraticCurveTo(0, -8.5, -28, waveSway * 0.4);
  ctx.quadraticCurveTo(0, 8.5, 13, 0);
  ctx.closePath();
  ctx.fill();

  // 2. Leading Crescent Heat-Wave Shockfront slicing forward
  ctx.strokeStyle = `rgba(255, 236, 152, ${0.86 * flicker})`;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(4, 0, 17, -0.82, 0.82);
  ctx.stroke();

  ctx.strokeStyle = `rgba(255, 128, 36, ${0.58 * flicker})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(8, 0, 20, -0.68, 0.68);
  ctx.stroke();

  // 3. Spinning Blazing War Fire-Wheel (`滚滚烈焰火轮`)
  const wheelR = 13.5;
  const rot = time * 15 + uid * 1.1;

  // Radiant fire-wheel bloom
  const wheelHalo = ctx.createRadialGradient(0, 0, 2, 0, 0, wheelR * 2.1);
  wheelHalo.addColorStop(0, `rgba(255, 250, 204, ${0.86 * flicker})`);
  wheelHalo.addColorStop(0.42, `rgba(255, 148, 36, ${0.58 * flicker})`);
  wheelHalo.addColorStop(1, 'rgba(210, 32, 10, 0)');
  ctx.fillStyle = wheelHalo;
  ctx.beginPath();
  ctx.arc(0, 0, wheelR * 2.1, 0, Math.PI * 2);
  ctx.fill();

  // 6 swirling blazing flame-spokes & molten rim
  ctx.save();
  ctx.rotate(rot);
  for (let s = 0; s < 6; s++) {
    const a = (s * Math.PI * 2) / 6;
    const x1 = Math.cos(a) * wheelR;
    const y1 = Math.sin(a) * wheelR;
    const cx = Math.cos(a + 0.45) * (wheelR * 0.66);
    const cy = Math.sin(a + 0.45) * (wheelR * 0.66);

    ctx.strokeStyle = s % 2 === 0 ? 'rgba(255, 238, 150, 0.92)' : 'rgba(255, 138, 36, 0.88)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.stroke();

    // Sweeping outer flame lick off rim
    const tx = Math.cos(a - 0.35) * (wheelR + 5.5);
    const ty = Math.sin(a - 0.35) * (wheelR + 5.5);
    ctx.strokeStyle = 'rgba(255, 110, 26, 0.78)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(tx, ty);
    ctx.stroke();
  }

  // Molten forged-iron fire-wheel ring & incandescent hub
  ctx.strokeStyle = '#ffcf5c';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#fff9d6';
  ctx.beginPath();
  ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 4. Flying Molten Sparks & Embers streaming backward (`飞溅火星`)
  for (let i = 0; i < 7; i++) {
    const sp = (time * 3.4 + i * 0.143 + uid * 0.19) % 1;
    const sx = 6 - sp * 54;
    const spread = ((i % 2 === 0 ? 1 : -1) * (4 + (i % 3) * 4.5)) * (0.4 + sp * 0.9);
    const sy = spread + Math.sin(time * 16 + i * 2.3) * 2.2;
    const sa = Math.sin(sp * Math.PI) * 0.95;
    ctx.fillStyle = i % 2 === 0 ? `rgba(255, 246, 178, ${sa})` : `rgba(255, 128, 36, ${sa})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 2.0 * (1 - sp * 0.45), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// v2.8.0 诸侯双营争霸: 敌方真实发展基地、情报斥候、密探步兵、营哨军犬与疑兵假营
// ---------------------------------------------------------------------------

export type RivalBuildingRenderInput =
  | RivalBuildingInstance
  | (RivalBaseBuildingSnap & {
      x: number;
      y: number;
      uid?: number;
      hitFlash?: number;
      disabledTimer?: number;
    });

export type RivalHeroRenderInput =
  | RivalHeroInstance
  | (RivalBaseHeroSnap & {
      x: number;
      y: number;
      name?: string;
      uid?: number;
      hitFlash?: number;
      disabledTimer?: number;
      attackAnim?: number;
      attackTimer?: number;
      attackInterval?: number;
    });

/**
 * Renders an eastern Enemy Development Base building (`RivalBuildingInstance`) either live
 * (dark-crimson foundation pad, crimson enemy war pennant, rank badge, HP bar, cyan EMP arcs
 * when sabotaged by a Spy) or as a semi-transparent cyan-slate tactical blueprint ghost when
 * under Fog of War memory (`isGhost = true`).
 */
export function drawRivalBuildingSprite(
  ctx: CanvasRenderingContext2D,
  b: RivalBuildingRenderInput,
  time: number,
  isGhost = false
): void {
  const footY = b.y + 30;
  const level = Math.max(1, Math.min(4, Number(b.level) || 1));
  const seed = b.uid ?? b.row * 31 + b.col * 17;
  const img = assets.get(`bld_${b.defId}` as AssetKey);
  const scaleBoost = level >= 4 ? 1.12 : level === 3 ? 1.07 : level === 2 ? 1.03 : 1;

  if (isGhost) {
    // Fog-of-War Memory (`fog === 1`): semi-transparent cyan-slate tactical intel blueprint ghost
    ctx.save();
    ctx.fillStyle = 'rgba(18, 42, 54, 0.36)';
    ctx.strokeStyle = 'rgba(126, 212, 232, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.ellipse(b.x, footY - 3, 40, 14.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);

    if (img) {
      ctx.globalAlpha = 0.38;
      drawBottomAnchoredSprite(ctx, img, b.x, footY, 84 * scaleBoost, 92 * scaleBoost, -1, 1, 0);
      ctx.globalAlpha = 1;
    }

    // Subtle cyan holographic blueprint box frame around ghost silhouette
    ctx.strokeStyle = 'rgba(120, 224, 242, 0.48)';
    ctx.lineWidth = 1.1;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(b.x - 32, footY - 72, 64, 68);
    ctx.setLineDash([]);

    // Compact `情报` intel stamp badge
    const tag = `情报·Lv.${level}`;
    ctx.font = 'bold 9px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(tag).width + 10;
    ctx.fillStyle = 'rgba(12, 32, 42, 0.86)';
    ctx.beginPath();
    ctx.roundRect(b.x - tw * 0.5, footY - 3, tw, 13, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 224, 242, 0.78)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#b4f0ff';
    ctx.fillText(tag, b.x, footY + 3.8);
    ctx.textBaseline = 'alphabetic';
    ctx.restore();
    return;
  }

  // Live Visible Rival Building (`fog === 2`): dark-crimson hostile pad + mirrored fortress art + crimson pennant
  ctx.save();
  const padGrad = ctx.createRadialGradient(b.x, footY - 2, 8, b.x, footY - 2, 45);
  padGrad.addColorStop(0, 'rgba(84, 16, 20, 0.66)');
  padGrad.addColorStop(0.65, 'rgba(64, 12, 16, 0.42)');
  padGrad.addColorStop(1, 'rgba(42, 8, 10, 0)');
  ctx.fillStyle = padGrad;
  ctx.beginPath();
  ctx.ellipse(b.x, footY - 2, 45, 16.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = level >= 3 ? 'rgba(255, 114, 108, 0.82)' : 'rgba(218, 62, 68, 0.72)';
  ctx.lineWidth = level >= 3 ? 2.0 : 1.45;
  ctx.beginPath();
  ctx.ellipse(b.x, footY - 2.5, 39, 14.2, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  drawGroundShadow(ctx, b.x, footY, 39 + (level - 1) * 1.4, 14, 0.52);

  let renderedH = 82;
  const hitFlash = b.hitFlash ?? 0;
  const disabledTimer = b.disabledTimer ?? 0;
  const shakeX = hitFlash > 0 ? Math.sin(time * 48 + seed) * 1.8 : 0;

  if (img) {
    // Mirror horizontally (-1) so enemy towers/catapults face WEST toward the player!
    const { drawH } = drawBottomAnchoredSprite(
      ctx,
      img,
      b.x + shakeX,
      footY,
      84 * scaleBoost,
      92 * scaleBoost,
      -1,
      1,
      0
    );
    renderedH = drawH;

    // Subtle crimson-lacquer enemy tint wash so hostile structures distinguish at a glance
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rg = ctx.createRadialGradient(b.x, footY - renderedH * 0.46, 4, b.x, footY - renderedH * 0.46, 36);
    rg.addColorStop(0, 'rgba(225, 42, 52, 0.16)');
    rg.addColorStop(1, 'rgba(180, 18, 28, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(b.x, footY - renderedH * 0.46, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (hitFlash > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const fg = ctx.createRadialGradient(b.x, b.y, 4, b.x, b.y, 38);
      fg.addColorStop(0, 'rgba(255, 200, 160, 0.56)');
      fg.addColorStop(1, 'rgba(255, 80, 50, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Hostile Crimson War Pennant fluttering atop enemy structure
  ctx.save();
  const poleX = b.x - 22;
  const poleY = footY - renderedH * 0.88;
  ctx.fillStyle = '#361a18';
  ctx.fillRect(poleX - 1, poleY, 2, 18);
  drawFlutteringPennant(
    ctx,
    poleX - 0.5,
    poleY + 1,
    16,
    8.5,
    -1,
    time,
    seed * 1.5,
    '#4a0c12',
    '#d92632',
    '#ffd678'
  );
  ctx.restore();

  // Spy EMP / Sabotage Cyan Electric Arcs + `⚡瘫痪` Badge when disabledTimer > 0
  if (disabledTimer > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const cy = footY - renderedH * 0.48;
    for (let a = 0; a < 3; a++) {
      const ang0 = time * 5.2 + a * 2.1 + seed;
      const r0 = 26;
      const x1 = b.x + Math.cos(ang0) * r0;
      const y1 = cy + Math.sin(ang0) * (r0 * 0.72);
      const x2 = b.x + Math.cos(ang0 + 1.5) * r0;
      const y2 = cy + Math.sin(ang0 + 1.5) * (r0 * 0.72);
      const mx = (x1 + x2) * 0.5 + Math.sin(time * 34 + a * 3) * 7;
      const my = (y1 + y2) * 0.5 + Math.cos(time * 30 + a * 2) * 7;

      ctx.strokeStyle = 'rgba(72, 232, 255, 0.86)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(mx, my);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(230, 252, 255, 0.92)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    const empLabel = `⚡瘫痪 ${Math.ceil(disabledTimer)}s`;
    ctx.font = 'bold 9.5px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const ew = ctx.measureText(empLabel).width + 10;
    const ey = footY - renderedH - 18;
    ctx.fillStyle = 'rgba(8, 34, 48, 0.92)';
    ctx.beginPath();
    ctx.roundRect(b.x - ew * 0.5, ey - 7, ew, 14, 4);
    ctx.fill();
    ctx.strokeStyle = '#62f2ff';
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.fillStyle = '#cbfaff';
    ctx.fillText(empLabel, b.x, ey + 0.4);
    ctx.textBaseline = 'alphabetic';
    ctx.restore();
  }

  // Crimson Enemy Level Emblem (`敌·Lv.X`)
  ctx.save();
  const lvLabel = `敌·Lv.${level}`;
  ctx.font = 'bold 9px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lw = ctx.measureText(lvLabel).width + 9;
  const ly = footY + 4.5;
  ctx.fillStyle = 'rgba(54, 12, 16, 0.9)';
  ctx.beginPath();
  ctx.roundRect(b.x - lw * 0.5, ly - 6, lw, 12, 3.5);
  ctx.fill();
  ctx.strokeStyle = level >= 3 ? '#ff9668' : '#e84855';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.fillStyle = '#ffd2d6';
  ctx.fillText(lvLabel, b.x, ly + 0.3);
  ctx.textBaseline = 'alphabetic';
  ctx.restore();

  // Enemy Building Crimson (or Vivid Orange-Amber in colorblind mode) HP Bar
  const hpPct = Math.max(0, Math.min(1, b.hp / Math.max(1, b.maxHp)));
  const bw = 54;
  const hpY = footY - renderedH - 6;
  ctx.fillStyle = 'rgba(14, 6, 6, 0.92)';
  ctx.fillRect(b.x - bw * 0.5 - 1, hpY, bw + 2, 6);
  ctx.fillStyle = activeColorblindMode ? '#ff8c1a' : '#f0424e';
  ctx.fillRect(b.x - bw * 0.5, hpY + 1, bw * hpPct, 4);
}

/**
 * Renders an eastern Enemy Base Hero (`RivalHeroInstance`) facing WEST with a violet-crimson
 * enemy warlord aura, enemy HP bar, `敌将·<名>` nameplate, and optional blueprint ghost mode.
 */
export function drawRivalHeroSprite(
  ctx: CanvasRenderingContext2D,
  h: RivalHeroRenderInput,
  time: number,
  isGhost = false
): void {
  const footY = h.y + 30;
  const def = HERO_DEFS[h.defId];
  const heroName = h.name ?? def?.name ?? h.defId;
  const seed = h.uid ?? h.row * 37 + h.col * 19;
  const rivalAssetKey = `hero_${h.defId}` as AssetKey;
  const img = assets.get(rivalAssetKey);
  const rivalFacing = resolveUnitFacing(
    seed + 2600000,
    h.x,
    time,
    (h as { facing?: 1 | -1 }).facing,
    undefined,
    -1
  );
  const rivalScaleSign = rivalFacing * getAssetNativeFacing(rivalAssetKey);

  if (isGhost) {
    // Fog-of-War Memory (`fog === 1`): cyan-slate scouted hero intel silhouette
    ctx.save();
    ctx.fillStyle = 'rgba(24, 38, 52, 0.36)';
    ctx.strokeStyle = 'rgba(148, 212, 240, 0.72)';
    ctx.lineWidth = 1.3;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.ellipse(h.x, footY - 2, 28, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);

    if (img) {
      ctx.globalAlpha = 0.38;
      drawBottomAnchoredSprite(ctx, img, h.x, footY, 88, 94, rivalScaleSign, 1, 0);
      ctx.globalAlpha = 1;
    }

    const label = `情报·${heroName}`;
    ctx.font = 'bold 9.5px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(label).width + 10;
    const by = Math.max(20, footY - 88);
    ctx.fillStyle = 'rgba(14, 32, 44, 0.86)';
    ctx.beginPath();
    ctx.roundRect(h.x - tw * 0.5, by - 7, tw, 14, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(128, 224, 244, 0.78)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#c4f2ff';
    ctx.fillText(label, h.x, by + 0.4);
    ctx.textBaseline = 'alphabetic';
    ctx.restore();
    return;
  }

  // Live Visible Rival Hero (`fog === 2`)
  drawGroundShadow(ctx, h.x, footY, 27, 10, 0.48);

  // Menacing Violet-Crimson Enemy Warlord Ground Aura (`紫红敌将光环`)
  ctx.save();
  const pulse = 0.62 + 0.38 * Math.sin(time * 5.2 + seed);
  ctx.beginPath();
  ctx.ellipse(h.x, footY - 2, 31, 11.5, 0, 0, Math.PI * 2);
  const auraGrad = ctx.createRadialGradient(h.x, footY - 2, 4, h.x, footY - 2, 33);
  auraGrad.addColorStop(0, 'rgba(186, 36, 128, 0.08)');
  auraGrad.addColorStop(0.7, `rgba(196, 42, 116, ${0.34 * pulse})`);
  auraGrad.addColorStop(1, 'rgba(255, 86, 124, 0.76)');
  ctx.fillStyle = auraGrad;
  ctx.fill();
  ctx.strokeStyle = `rgba(240, 96, 168, ${0.86 * pulse})`;
  ctx.lineWidth = 1.9;
  ctx.stroke();
  ctx.restore();

  const attackAnim = h.attackAnim ?? 0;
  const hitFlash = h.hitFlash ?? 0;
  const disabledTimer = h.disabledTimer ?? 0;
  const breath = Math.sin(time * 3.0 + seed);
  const atkLungeX = attackAnim > 0 ? rivalFacing * Math.sin(Math.min(1, 1 - attackAnim / 0.4) * Math.PI) * 7.5 : 0;

  if (img) {
    drawBottomAnchoredSprite(
      ctx,
      img,
      h.x + atkLungeX,
      footY,
      88,
      96,
      rivalScaleSign * (1 - breath * 0.01),
      1 + breath * 0.018,
      attackAnim > 0 ? rivalFacing * 0.09 : 0
    );

    if (attackAnim > 0) {
      drawHeroAttackWeaponOverlay(
        ctx,
        h.defId,
        seed + 400000,
        h.x,
        h.y,
        footY,
        rivalFacing,
        time,
        h.attackTimer ?? 0,
        h.attackInterval ?? 1.2,
        attackAnim,
        '#ff66a8'
      );
    }

    if (hitFlash > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const fg = ctx.createRadialGradient(h.x, h.y - 6, 4, h.x, h.y - 6, 36);
      fg.addColorStop(0, 'rgba(255, 190, 165, 0.56)');
      fg.addColorStop(1, 'rgba(255, 65, 90, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(h.x, h.y - 6, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Cyan Spy Paralysis Arcs if disabled
  if (disabledTimer > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(98, 240, 255, 0.85)';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(h.x, footY - 42, 24 + Math.sin(time * 16) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Enemy Hero Nameplate (`敌将·名`) & Crimson-Violet HP Bar
  const barW = 58;
  const bx = h.x - barW * 0.5;
  const by = Math.max(24, footY - 94);
  const hpPct = Math.max(0, Math.min(1, h.hp / Math.max(1, h.maxHp)));

  ctx.save();
  const label = disabledTimer > 0 ? `⚡敌将·${heroName}` : `敌将·${heroName}`;
  ctx.font = 'bold 10.5px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  const tw = ctx.measureText(label).width + 10;
  ctx.fillStyle = 'rgba(42, 10, 24, 0.9)';
  ctx.beginPath();
  ctx.roundRect(h.x - tw * 0.5, by - 15, tw, 14, 4);
  ctx.fill();
  ctx.strokeStyle = disabledTimer > 0 ? '#62f2ff' : '#f05a9a';
  ctx.lineWidth = 1.25;
  ctx.stroke();
  ctx.fillStyle = disabledTimer > 0 ? '#ccf9ff' : '#ffc8df';
  ctx.fillText(label, h.x, by - 4.8);

  // Crimson-Violet (or Vivid Orange-Amber in colorblind mode) HP Bar
  ctx.fillStyle = 'rgba(14, 6, 8, 0.92)';
  ctx.fillRect(bx - 1, by, barW + 2, 7.5);
  ctx.strokeStyle = activeColorblindMode ? '#1a0c04' : '#c44a7a';
  ctx.lineWidth = 1;
  ctx.strokeRect(bx - 1, by, barW + 2, 7.5);
  const hpGrad = ctx.createLinearGradient(bx, by, bx + barW, by);
  if (activeColorblindMode) {
    hpGrad.addColorStop(0, '#c25100');
    hpGrad.addColorStop(1, '#ff9933');
  } else {
    hpGrad.addColorStop(0, '#c82046');
    hpGrad.addColorStop(1, '#ff5c94');
  }
  ctx.fillStyle = hpGrad;
  ctx.fillRect(bx, by + 1, barW * hpPct, 5.5);
  ctx.restore();
}

/**
 * Draws an unmistakable pulsing amber-crimson danger alert ring, overhead `👁 敌斥候` badge,
 * and radial report-countdown ring (`reportTimer > 0`) for visible enemy reconnaissance scouts
 * so the player can spot and intercept them before they reveal player citadel coordinates!
 */
export function drawEnemyScoutAlert(
  ctx: CanvasRenderingContext2D,
  spy: SpyUnit,
  footY: number,
  tagY: number,
  time: number
): void {
  const reportTimer = Math.max(0, Number((spy as { reportTimer?: number }).reportTimer) || 0);
  const reporting = reportTimer > 0.01;
  const reportPct = Math.max(0, Math.min(1, reportTimer / 2.4));
  const isEn = getLocale() === 'en-US';
  const pulse = 0.55 + 0.45 * Math.sin(time * (reporting ? 13.5 : 7.2) + spy.uid);
  const ringCol = activeColorblindMode
    ? reporting
      ? '#ff7a00'
      : '#ff9f1c'
    : reporting
    ? '#ff3344'
    : '#ff6b35';
  const accentGold = '#ffd43b';

  ctx.save();

  // 1. Pulsing amber-crimson ground danger halo + expanding alert ping wave around scout's feet
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const ping = (time * (reporting ? 1.85 : 1.15) + spy.uid * 0.21) % 1;
  const pingRx = 18 + ping * 30;
  const pingRy = pingRx * 0.42;
  ctx.strokeStyle = activeColorblindMode
    ? `rgba(255, 162, 34, ${(1 - ping) * 0.78})`
    : `rgba(255, 86, 56, ${(1 - ping) * 0.78})`;
  ctx.lineWidth = reporting ? 2.4 : 1.75;
  ctx.beginPath();
  ctx.ellipse(spy.x, footY, pingRx, pingRy, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = ringCol;
  ctx.globalAlpha = 0.55 + 0.35 * pulse;
  ctx.lineWidth = reporting ? 2.2 : 1.65;
  ctx.setLineDash([6, 4]);
  ctx.lineDashOffset = -time * (reporting ? 34 : 20);
  ctx.beginPath();
  ctx.ellipse(spy.x, footY, 24, 10.2, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // 2. Overhead pulsing amber-crimson warning eye badge (`👁 敌斥候` / `👁 正在回传!`)
  const bob = Math.sin(time * (reporting ? 12 : 7) + spy.uid) * (reporting ? 2.0 : 1.1);
  const pillY = tagY + bob;
  const label = reporting
    ? isEn
      ? '👁 Reporting!'
      : '👁 敌斥候回传!'
    : spy.kind === 'scout_infantry'
    ? isEn
      ? '👁 Enemy Spy'
      : '👁 敌细作'
    : isEn
    ? '👁 Enemy Scout'
    : '👁 敌斥候';

  ctx.font = 'bold 9.5px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(label).width + 12;

  ctx.fillStyle = reporting ? 'rgba(104, 12, 18, 0.95)' : 'rgba(62, 16, 14, 0.92)';
  ctx.beginPath();
  ctx.roundRect(spy.x - tw * 0.5, pillY - 7, tw, 14, 4.5);
  ctx.fill();
  ctx.strokeStyle = reporting ? accentGold : ringCol;
  ctx.lineWidth = reporting ? 1.55 : 1.2;
  ctx.stroke();
  ctx.fillStyle = reporting ? '#fff0b8' : '#ffe2cc';
  ctx.fillText(label, spy.x, pillY + 0.4);

  // 3. Urgent circular radial Report Progress Ring hovering right above pill while reporting player base!
  if (reporting) {
    const gy = pillY - 19;
    const gr = 10.5;
    ctx.fillStyle = 'rgba(26, 8, 10, 0.92)';
    ctx.beginPath();
    ctx.arc(spy.x, gy, gr, 0, Math.PI * 2);
    ctx.fill();

    // Background track
    ctx.strokeStyle = 'rgba(255, 200, 120, 0.25)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(spy.x, gy, gr - 1.6, 0, Math.PI * 2);
    ctx.stroke();

    // Active filling sweep arc (amber -> urgent crimson)
    ctx.strokeStyle = reportPct > 0.65 ? ringCol : accentGold;
    ctx.lineWidth = 2.7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(spy.x, gy, gr - 1.6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * reportPct);
    ctx.stroke();

    // Crisp exclamation/eye core glyph inside countdown ring
    ctx.font = 'bold 9.5px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#fff5cc';
    ctx.fillText('!', spy.x, gy + 0.6);
  }

  ctx.textBaseline = 'alphabetic';
  ctx.restore();
}

/**
 * Renders Three Kingdoms reconnaissance scouts & stealth spies:
 * - `scout_cavalry` (`🐎 轻骑斥候`): nimble 4-beat galloping bay warhorse + hoof dust + crimson-plumed
 *   scout rider + fluttering cyan-gold reconnaissance pennant + wide vision ring + HP bar.
 * - `scout_infantry` (`🗡 密探步兵`): dark-teal bamboo-hat stealth infiltrator with cyan qinggong ripples
 *   (or dark-crimson `👁 敌细作` when `faction === 'enemy'` and revealed via `!stealth || detectionProgress > 0.2`).
 */
export function drawSpySprite(
  ctx: CanvasRenderingContext2D,
  spy: SpyUnit,
  time: number
): void {
  const isEnemy = spy.faction === 'enemy';
  const facing = resolveUnitFacing(
    spy.uid + 2400000,
    spy.x,
    time,
    (spy as { facing?: 1 | -1 }).facing,
    spy.targetX,
    isEnemy ? -1 : 1
  );

  // Enemy stealth infantry spies remain completely unseen until spotted by player hounds/watchtowers!
  if (isEnemy && spy.kind === 'scout_infantry' && spy.stealth && spy.detectionProgress <= 0.2) {
    return;
  }

  if (spy.kind === 'scout_cavalry') {
    const footY = spy.y + 18;
    const gallop = spy.phase * 1.9 + time * 13.5;
    const bobY = -Math.sin(gallop + 0.3) * 2.8;
    const pitch = Math.cos(gallop + 0.2) * 0.085;

    ctx.save();

    // 1. Wide reconnaissance vision ground halo (subtle dashed cyan-gold perimeter)
    ctx.save();
    const visR = Math.min(115, Math.max(46, (spy.visionTiles || 3) * 24));
    ctx.strokeStyle = isEnemy ? 'rgba(255, 112, 118, 0.26)' : 'rgba(96, 238, 224, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([6, 6]);
    ctx.lineDashOffset = -time * 24;
    ctx.beginPath();
    ctx.ellipse(spy.x, footY - 1, visR, visR * 0.36, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Ground shadow + galloping hoof dust clouds
    drawGroundShadow(ctx, spy.x, footY, 24, 8.2, 0.42);
    drawFootDustPuffs(ctx, spy.x, footY, gallop, facing, 1.0, spy.uid, 1.05);

    // 2. Nimble 4-beat galloping Three Kingdoms Light Recon Horse + Crimson-Plumed Scout Rider
    ctx.save();
    ctx.translate(spy.x, footY);
    ctx.scale(facing, 1);

    const drawScoutLeg = (
      hipX: number,
      hipY: number,
      phaseOff: number,
      isHind: boolean,
      isFar: boolean
    ) => {
      const a = gallop + phaseOff;
      const swing = Math.sin(a);
      const lift = Math.max(0, Math.cos(a)) * 7.5;
      const kneeX = hipX + swing * (isHind ? 8.5 : 10.5) + (isHind ? -2 : 2);
      const kneeY = hipY + 9.5 - lift * 0.55;
      const hoofX = hipX + swing * (isHind ? 12.5 : 14.5) + (isHind ? -3 : 4);
      const hoofY = Math.min(0, hipY + 19.5 - lift);

      ctx.strokeStyle = isFar ? '#3d1c0c' : '#6c3418';
      ctx.lineWidth = isFar ? 3.2 : 3.7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hipX, hipY);
      ctx.lineTo(kneeX, kneeY);
      ctx.stroke();

      ctx.strokeStyle = isFar ? '#241108' : '#4a2310';
      ctx.lineWidth = isFar ? 2.3 : 2.7;
      ctx.beginPath();
      ctx.moveTo(kneeX, kneeY);
      ctx.lineTo(hoofX, hoofY);
      ctx.stroke();

      // Iron horseshoe hoof
      ctx.fillStyle = '#1b1714';
      ctx.beginPath();
      ctx.ellipse(hoofX + 0.8, hoofY, 2.4, 1.4, 0, 0, Math.PI * 2);
      ctx.fill();
    };

    const torsoY = -22 + bobY;
    // Far leg pair (behind barrel)
    drawScoutLeg(-11, torsoY + 3, 0.0, true, true);
    drawScoutLeg(10, torsoY + 3, 3.0, false, true);

    // Streaming wind-swept horse tail
    const tailWave = Math.sin(gallop * 1.1) * 3.5;
    ctx.strokeStyle = '#1d100a';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-16, torsoY - 2);
    ctx.quadraticCurveTo(-24, torsoY + 2 + tailWave * 0.5, -29, torsoY + 6 + tailWave);
    ctx.stroke();

    // Muscular bay horse torso, arched neck & alert bridle head
    ctx.save();
    ctx.translate(0, torsoY);
    ctx.rotate(pitch);

    const coatGrad = ctx.createLinearGradient(-16, -9, 16, 8);
    coatGrad.addColorStop(0, isEnemy ? '#4e2620' : '#a85428');
    coatGrad.addColorStop(0.55, isEnemy ? '#2c1412' : '#743416');
    coatGrad.addColorStop(1, '#261008');
    ctx.fillStyle = coatGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 17.5, 7.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Light scouting saddlecloth (cyan-gold for player, crimson-charcoal for enemy)
    ctx.fillStyle = isEnemy ? '#7a1c24' : '#1b5b64';
    ctx.beginPath();
    ctx.moveTo(-8, -7);
    ctx.lineTo(6, -7);
    ctx.lineTo(8, 3);
    ctx.lineTo(-9, 3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffe078';
    ctx.lineWidth = 1.05;
    ctx.stroke();

    // Arched galloping neck + head + flying mane
    ctx.fillStyle = coatGrad;
    ctx.beginPath();
    ctx.moveTo(11, -3);
    ctx.quadraticCurveTo(18, -11, 20, -18);
    ctx.lineTo(27, -14);
    ctx.lineTo(25, -10);
    ctx.quadraticCurveTo(20, -4, 15, 3);
    ctx.closePath();
    ctx.fill();

    // Flowing dark mane along neck crest
    ctx.strokeStyle = '#1f1008';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(11, -5);
    ctx.quadraticCurveTo(15, -12, 18.5, -17.5);
    ctx.stroke();

    // Brass bridle + crimson chest tassel
    ctx.strokeStyle = '#e5be62';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(24, -12);
    ctx.lineTo(13, -7);
    ctx.stroke();
    ctx.restore();

    // Near leg pair (in front of barrel)
    drawScoutLeg(-9, torsoY + 4, 1.05, true, false);
    drawScoutLeg(12, torsoY + 4, 4.05, false, false);

    // Light Scout Rider crouching forward on saddle + Crimson Plumed Helmet + Tall Cyan-Gold Recon Pennant!
    const riderY = torsoY - 7 + Math.sin(gallop + 0.8) * 1.4;
    ctx.save();
    ctx.translate(-1, riderY);
    ctx.rotate(0.18 + pitch * 0.6);

    // Tall bamboo pennant pole mounted behind rider's back with fluttering cyan-gold recon swallowtail!
    ctx.strokeStyle = '#5c3c1e';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-4, 2);
    ctx.lineTo(-10, -28);
    ctx.stroke();
    drawFlutteringPennant(
      ctx,
      -10,
      -27,
      20,
      9.5,
      -1,
      time,
      spy.uid * 1.7,
      isEnemy ? '#5c141a' : '#14525c',
      isEnemy ? '#d6303c' : '#3ee0d8',
      '#ffe484'
    );

    // Agile leather-lamellar scout tunic + streaming scarf
    const tunicGrad = ctx.createLinearGradient(-5, -13, 6, 2);
    tunicGrad.addColorStop(0, isEnemy ? '#8a2028' : '#266b74');
    tunicGrad.addColorStop(1, isEnemy ? '#3a0d12' : '#11343a');
    ctx.fillStyle = tunicGrad;
    ctx.beginPath();
    ctx.roundRect(-5, -13, 10, 14, 3);
    ctx.fill();
    ctx.strokeStyle = '#e8c468';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    // Scout head + iron skullcap + vivid flowing crimson plume (`红缨斥候`)
    ctx.fillStyle = '#e0aa80';
    ctx.beginPath();
    ctx.arc(1.5, -17.5, 4.0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#5d6673';
    ctx.beginPath();
    ctx.arc(1.2, -18.5, 4.4, Math.PI * 0.95, Math.PI * 2.08);
    ctx.closePath();
    ctx.fill();

    // Vivid fluttering crimson helmet plume
    const plumeWave = Math.sin(time * 16 + spy.uid) * 2.6;
    ctx.strokeStyle = '#e83034';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0.8, -22.5);
    ctx.quadraticCurveTo(-5, -24 + plumeWave * 0.5, -11, -21 + plumeWave);
    ctx.stroke();

    // Rider gripping reins + scout spyglass/lance
    ctx.strokeStyle = '#4e321a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-2, -6);
    ctx.lineTo(18, -9);
    ctx.stroke();
    ctx.fillStyle = '#e6f2ff';
    ctx.beginPath();
    ctx.moveTo(23, -9.8);
    ctx.lineTo(17, -11.5);
    ctx.lineTo(17, -7.2);
    ctx.closePath();
    ctx.fill();

    ctx.restore(); // rider
    ctx.restore(); // horse world transform

    // Overhead crisp badge + HP bar for Light Cavalry Scout
    const tagY = footY - 62;
    if (isEnemy) {
      drawEnemyScoutAlert(ctx, spy, footY, tagY, time);
    } else {
      const tagText = spy.deceived ? '🐎 斥候·疑云' : '🐎 轻骑斥候';
      ctx.font = 'bold 9px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const tw = ctx.measureText(tagText).width + 10;
      ctx.fillStyle = 'rgba(10, 34, 42, 0.88)';
      ctx.beginPath();
      ctx.roundRect(spy.x - tw * 0.5, tagY - 6.5, tw, 13, 4);
      ctx.fill();
      ctx.strokeStyle = '#58f0e2';
      ctx.lineWidth = 1.05;
      ctx.stroke();
      ctx.fillStyle = '#ccfff9';
      ctx.fillText(tagText, spy.x, tagY + 0.4);
      ctx.textBaseline = 'alphabetic';
    }

    // HP Bar
    const bw = 34;
    const hpPct = Math.max(0, Math.min(1, spy.hp / Math.max(1, spy.maxHp)));
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.fillRect(spy.x - bw * 0.5, tagY + 8, bw, 4.5);
    ctx.fillStyle = activeColorblindMode
      ? isEnemy
        ? '#ff8c1a'
        : '#38bdf8'
      : isEnemy
      ? '#ff525e'
      : '#56f0c8';
    ctx.fillRect(spy.x - bw * 0.5 + 0.5, tagY + 8.5, (bw - 1) * hpPct, 3.5);

    ctx.restore();
    return;
  }

  // Branch B: `scout_infantry` (`🗡 密探步兵` / revealed `⚠ 敌细作`)
  const footY = spy.y + 15;
  const walkCycle = spy.phase * 1.45 + time * 8.5;
  const strideSin = Math.sin(walkCycle);
  const crouchBob = Math.abs(Math.sin(walkCycle)) * 2.2;

  ctx.save();

  // 1. Qinggong Light-Footwork Sonar Ripples (Cyan for player, Crimson for revealed enemy spy!)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 2; i++) {
    const rp = (time * 1.35 + i * 0.5 + spy.uid * 0.13) % 1;
    const rx = 10 + rp * 20;
    const ry = 4 + rp * 7.5;
    const ra = Math.sin(rp * Math.PI) * (spy.stealth ? 0.62 : 0.42);
    ctx.strokeStyle = isEnemy
      ? `rgba(255, 86, 98, ${ra})`
      : spy.infiltrated
      ? `rgba(128, 255, 206, ${ra})`
      : `rgba(76, 232, 245, ${ra})`;
    ctx.lineWidth = 1.45 * (1 - rp * 0.4);
    ctx.beginPath();
    ctx.ellipse(spy.x, footY, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Subtle shadow & cloak transparency when stealthed
  drawGroundShadow(ctx, spy.x, footY, 12, 4.5, spy.stealth ? 0.24 : 0.42);
  ctx.globalAlpha = spy.stealth && !isEnemy ? 0.62 + 0.08 * Math.sin(time * 6 + spy.uid) : 0.96;

  ctx.save();
  ctx.translate(spy.x, footY);
  ctx.scale(facing, 1);

  // 2. Swift Striding Night-Garb Legs
  const drawSpyLeg = (hipX: number, swing: number, isFar: boolean) => {
    const hipY = -14 - crouchBob * 0.5;
    const kneeX = hipX + swing * 6.0;
    const kneeY = -7.5 - Math.max(0, swing) * 2.4;
    const footX = hipX + swing * 9.2;
    const footPosY = Math.min(-0.8, -1.2 - Math.max(0, swing) * 3.8);
    ctx.strokeStyle = isEnemy
      ? isFar
        ? '#2a1014'
        : '#481a22'
      : isFar
      ? '#12222b'
      : '#1e3a47';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(kneeX, kneeY);
    ctx.lineTo(footX, footPosY);
    ctx.stroke();
  };
  drawSpyLeg(-1.5, -strideSin, true);
  drawSpyLeg(1.5, strideSin, false);

  // 3. Crouched Agile Torso + Fluttering Night Cloak (`暗青夜行衣` / `暗红敌细作夜行衣`)
  ctx.save();
  ctx.translate(0, -14 - crouchBob);
  ctx.rotate(0.24);

  const cloakFlutter = Math.sin(time * 12 + spy.uid) * 3.0;
  const cloakGrad = ctx.createLinearGradient(-18, -12, 6, 4);
  if (isEnemy) {
    cloakGrad.addColorStop(0, '#22090d');
    cloakGrad.addColorStop(0.55, '#54141e');
    cloakGrad.addColorStop(1, '#84202e');
  } else {
    cloakGrad.addColorStop(0, '#0d1d26');
    cloakGrad.addColorStop(0.55, '#193b4a');
    cloakGrad.addColorStop(1, '#265c6e');
  }
  ctx.fillStyle = cloakGrad;
  ctx.beginPath();
  ctx.moveTo(-2, -13);
  ctx.quadraticCurveTo(-13, -8 + cloakFlutter * 0.4, -20, -2 + cloakFlutter);
  ctx.lineTo(-14, 3 + cloakFlutter * 0.5);
  ctx.quadraticCurveTo(-6, 1, 3, -1);
  ctx.closePath();
  ctx.fill();

  // Fitted infiltrator tunic + luminous sash
  ctx.fillStyle = isEnemy ? '#3e121a' : '#183340';
  ctx.beginPath();
  ctx.roundRect(-4.5, -14, 9.6, 14.5, 3);
  ctx.fill();
  ctx.fillStyle = isEnemy ? '#ff5864' : '#4de8f0';
  ctx.fillRect(-4.5, -5.2, 9.6, 1.8);

  // Glinting spy dagger held forward
  ctx.strokeStyle = isEnemy ? '#ffb4b8' : '#9cf8ff';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(4, -7.5);
  ctx.lineTo(13, -5.0);
  ctx.stroke();

  // Masked face & keen glowing eyes beneath bamboo hat
  ctx.fillStyle = isEnemy ? '#241014' : '#142026';
  ctx.beginPath();
  ctx.arc(1.2, -17.5, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = isEnemy ? '#ff858d' : '#8ef8ff';
  ctx.beginPath();
  ctx.arc(3.4, -17.6, 0.9, 0, Math.PI * 2);
  ctx.fill();

  // 4. Iconic Wide Bamboo Conical Hat (`暗青斗笠` / `暗红斗笠`)
  const hatGrad = ctx.createLinearGradient(-13, -24, 13, -18);
  if (isEnemy) {
    hatGrad.addColorStop(0, '#6e202c');
    hatGrad.addColorStop(0.5, '#42121a');
    hatGrad.addColorStop(1, '#20080c');
  } else {
    hatGrad.addColorStop(0, '#2c5b69');
    hatGrad.addColorStop(0.5, '#173642');
    hatGrad.addColorStop(1, '#0b1c24');
  }
  ctx.fillStyle = hatGrad;
  ctx.beginPath();
  ctx.moveTo(-13.5, -18.8);
  ctx.quadraticCurveTo(0.8, -26.5, 13.5, -18.8);
  ctx.quadraticCurveTo(0.8, -16.8, -13.5, -18.8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = isEnemy ? 'rgba(255, 128, 138, 0.72)' : 'rgba(116, 236, 246, 0.65)';
  ctx.lineWidth = 0.95;
  ctx.stroke();

  ctx.restore(); // torso
  ctx.restore(); // local transform
  ctx.globalAlpha = 1;

  // 5. Overhead Compact Tag / Urgent Detection Arc (`👁 敌斥候` or `👁 警戒`)
  if (isEnemy) {
    drawEnemyScoutAlert(ctx, spy, footY, footY - 44, time);
  } else if (spy.detectionProgress > 0.02) {
    const det = Math.max(0, Math.min(1, spy.detectionProgress));
    const gy = footY - 46;
    const gr = 10.5;

    ctx.fillStyle = 'rgba(24, 12, 6, 0.88)';
    ctx.beginPath();
    ctx.arc(spy.x, gy, gr, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 168, 66, 0.25)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(spy.x, gy, gr - 1.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = det > 0.7 ? '#ff4d4d' : '#ffad38';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(spy.x, gy, gr - 1.5, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * det);
    ctx.stroke();

    ctx.font = 'bold 10px "Segoe UI Emoji", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffe599';
    ctx.fillText('👁', spy.x, gy + 0.6);

    const warnLabel = '👁 警戒';
    ctx.font = 'bold 9px "Microsoft YaHei", sans-serif';
    const ww = ctx.measureText(warnLabel).width + 8;
    ctx.fillStyle = 'rgba(72, 24, 6, 0.92)';
    ctx.beginPath();
    ctx.roundRect(spy.x - ww * 0.5, gy - 23, ww, 13, 3.5);
    ctx.fill();
    ctx.strokeStyle = '#ff9c38';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#ffdf9e';
    ctx.fillText(warnLabel, spy.x, gy - 16.2);
    ctx.textBaseline = 'alphabetic';
  } else {
    const tag = spy.infiltrated ? '🗡 密探·潜入' : '🗡 密探';
    ctx.font = 'bold 8.5px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(tag).width + 8;
    const ty = footY - 40;
    ctx.fillStyle = 'rgba(8, 28, 36, 0.84)';
    ctx.beginPath();
    ctx.roundRect(spy.x - tw * 0.5, ty - 6, tw, 12, 3.5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(98, 238, 248, 0.72)';
    ctx.lineWidth = 0.95;
    ctx.stroke();
    ctx.fillStyle = '#b4f8ff';
    ctx.fillText(tag, spy.x, ty + 0.3);
    ctx.textBaseline = 'alphabetic';
  }

  // HP bar if spy took damage
  if (spy.hp < spy.maxHp) {
    const bw = 28;
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.fillRect(spy.x - bw * 0.5, footY - 31, bw, 4);
    ctx.fillStyle = activeColorblindMode
      ? isEnemy
        ? '#ff8c1a'
        : '#38bdf8'
      : isEnemy
      ? '#ff5864'
      : '#56f0e8';
    ctx.fillRect(spy.x - bw * 0.5 + 0.5, footY - 30.5, (bw - 1) * Math.max(0, spy.hp / Math.max(1, spy.maxHp)), 3);
  }

  ctx.restore();
}

/**
 * Renders a realistic patrolling/chasing Three Kingdoms Guard Wolfhound (`🐕 巡逻军犬`)
 * with brown-black fur, upright ears, wagging tail, animated 4-leg stride, subtle scent-detection
 * perimeter ring, emerald (player) vs crimson-iron (enemy) collar, and `🐕 汪!` acoustic bark arcs!
 */
export function drawGuardHoundSprite(
  ctx: CanvasRenderingContext2D,
  hound: GuardHoundUnit,
  time: number
): void {
  const footY = hound.y + 13;
  const isPlayer = (hound.side ?? hound.faction) === 'player';
  const isAlert = hound.barkTimer > 0 || hound.chasingSpyUid !== null;
  const gait = hound.phase * (isAlert ? 2.2 : 1.5) + time * (isAlert ? 13 : 8.2);
  const bob = Math.abs(Math.sin(gait)) * (isAlert ? 2.8 : 1.5);

  ctx.save();

  // 1. Subtle Dashed Scent-Detection Patrol Ring (`嗅探范围虚线微圈`)
  const sniffRx = Math.min(118, Math.max(46, hound.detectRadius * 0.62));
  const sniffRy = sniffRx * 0.36;
  ctx.save();
  ctx.strokeStyle = activeColorblindMode
    ? isPlayer
      ? isAlert
        ? 'rgba(56, 189, 248, 0.62)'
        : 'rgba(56, 189, 248, 0.28)'
      : isAlert
      ? 'rgba(255, 140, 26, 0.62)'
      : 'rgba(255, 140, 26, 0.28)'
    : isPlayer
    ? isAlert
      ? 'rgba(92, 245, 168, 0.52)'
      : 'rgba(84, 224, 152, 0.22)'
    : isAlert
    ? 'rgba(255, 96, 98, 0.55)'
    : 'rgba(240, 118, 86, 0.22)';
  ctx.lineWidth = isAlert ? 1.45 : 1.05;
  ctx.setLineDash([5, 5]);
  ctx.lineDashOffset = -time * (isAlert ? 26 : 12);
  ctx.beginPath();
  ctx.ellipse(hound.x, footY - 1, sniffRx, sniffRy, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Contact shadow & tiny sprint dust when chasing an intruder
  const houndFacing: 1 | -1 = hound.facing === -1 ? -1 : 1;
  drawGroundShadow(ctx, hound.x, footY, 15, 5.2, 0.42);
  if (isAlert) {
    drawFootDustPuffs(ctx, hound.x, footY, gait, houndFacing, 0.85, hound.uid, 0.68);
  }

  // 2. Articulated 4-Legged Wolfhound Body
  ctx.save();
  ctx.translate(hound.x, footY);
  ctx.scale(houndFacing, 1);

  const drawPawLeg = (hipX: number, hipY: number, phaseOff: number, isFar: boolean) => {
    const s = Math.sin(gait + phaseOff);
    const lift = Math.max(0, Math.cos(gait + phaseOff)) * (isAlert ? 5.2 : 3.2);
    const kneeX = hipX + s * (isAlert ? 6.5 : 4.2);
    const kneeY = hipY + 5.0 - lift * 0.45;
    const pawX = hipX + s * (isAlert ? 9.5 : 6.0);
    const pawY = Math.min(0, hipY + 10.5 - lift);

    ctx.strokeStyle = isFar ? '#26180f' : '#4a2f1c';
    ctx.lineWidth = isFar ? 2.5 : 2.9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(kneeX, kneeY);
    ctx.lineTo(pawX, pawY);
    ctx.stroke();

    ctx.fillStyle = '#1b110b';
    ctx.beginPath();
    ctx.arc(pawX + 0.8, pawY, 1.45, 0, Math.PI * 2);
    ctx.fill();
  };

  const bodyY = -11.5 - bob;
  // Far legs (behind torso)
  drawPawLeg(-7.5, bodyY + 1.5, 0.0, true);
  drawPawLeg(7.0, bodyY + 1.5, 3.1, true);

  // Expressive wagging curved bushy tail
  const wag = Math.sin(time * (isAlert ? 20 : 11) + hound.uid) * 4.2;
  ctx.strokeStyle = '#382213';
  ctx.lineWidth = 3.0;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-11, bodyY - 2);
  ctx.quadraticCurveTo(-16, bodyY - 7 + wag * 0.5, -18.5, bodyY - 11 + wag);
  ctx.stroke();

  // Muscular shaded wolfhound coat: tawny-chestnut jade-gold (Player) vs dark iron-obsidian wolf (Enemy)
  const furGrad = ctx.createLinearGradient(-12, bodyY - 6, 12, bodyY + 5);
  if (isPlayer) {
    furGrad.addColorStop(0, '#96653b');
    furGrad.addColorStop(0.5, '#593820');
    furGrad.addColorStop(1, '#24160c');
  } else {
    furGrad.addColorStop(0, '#4a4752');
    furGrad.addColorStop(0.5, '#25242d');
    furGrad.addColorStop(1, '#0d0d13');
  }
  ctx.fillStyle = furGrad;
  ctx.beginPath();
  ctx.ellipse(0, bodyY, 12.2, 5.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Armored war-hound lamellar saddle/back barding (Jade-Gold for player vs Forged Iron-Crimson for enemy)
  ctx.fillStyle = isPlayer ? 'rgba(22, 68, 46, 0.72)' : 'rgba(54, 16, 22, 0.85)';
  ctx.beginPath();
  ctx.ellipse(-1.2, bodyY - 2.1, 8.4, 2.9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = isPlayer ? 'rgba(240, 206, 112, 0.68)' : 'rgba(182, 190, 204, 0.62)';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // Near legs (in front of torso)
  drawPawLeg(-5.5, bodyY + 2.2, 0.85, false);
  drawPawLeg(8.5, bodyY + 2.2, 3.95, false);

  // Faction Collar around wolfhound's neck: Emerald Jade-Gold (Player) vs Spiked Crimson-Iron (Enemy)
  ctx.strokeStyle = activeColorblindMode
    ? isPlayer
      ? '#38bdf8'
      : '#ff8c1a'
    : isPlayer
    ? '#38eb94'
    : '#e62e3d';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(8.0, bodyY - 4.8);
  ctx.lineTo(10.8, bodyY + 2.6);
  ctx.stroke();
  ctx.fillStyle = isPlayer ? '#ffd43b' : '#d2dae4';
  ctx.beginPath();
  ctx.arc(10.6, bodyY + 2.2, 1.7, 0, Math.PI * 2);
  ctx.fill();
  if (!isPlayer) {
    // Forged dark-iron collar spikes on enemy counter-recon hounds
    ctx.fillStyle = '#c8d2de';
    ctx.beginPath();
    ctx.moveTo(8.2, bodyY - 4.6);
    ctx.lineTo(6.8, bodyY - 6.8);
    ctx.lineTo(9.4, bodyY - 4.4);
    ctx.closePath();
    ctx.fill();
  }

  // Alert Wolfhound Head, Upright Pointed Ears (`竖耳`) & Snout
  const headX = 12.8;
  const headY = bodyY - 5.2 + (isAlert ? -1.2 : 0);
  ctx.fillStyle = isPlayer ? '#633f24' : '#2a2933';
  ctx.beginPath();
  ctx.ellipse(headX, headY, 5.4, 4.1, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Snout + dark wet nose (+ open barking jaw when alert!)
  ctx.fillStyle = isPlayer ? '#3e2616' : '#181820';
  ctx.beginPath();
  ctx.moveTo(headX + 3.0, headY - 2.0);
  ctx.lineTo(headX + 9.2, headY - 0.8);
  ctx.lineTo(headX + 8.6, headY + (isAlert ? 2.8 : 1.8));
  ctx.lineTo(headX + 2.6, headY + 2.6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#100d0b';
  ctx.beginPath();
  ctx.arc(headX + 9.0, headY - 0.4, 1.25, 0, Math.PI * 2);
  ctx.fill();

  // Two pointed upright wolfhound ears
  ctx.fillStyle = isPlayer ? '#2a180d' : '#15141c';
  ctx.beginPath();
  ctx.moveTo(headX - 3.2, headY - 2.8);
  ctx.lineTo(headX - 4.4, headY - 8.6);
  ctx.lineTo(headX - 0.6, headY - 3.6);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(headX - 0.4, headY - 3.0);
  ctx.lineTo(headX + 0.8, headY - 9.0);
  ctx.lineTo(headX + 2.6, headY - 3.2);
  ctx.closePath();
  ctx.fill();

  // Keen eye (warm amber on player war hounds, glowing crimson-amber on enemy predator hounds)
  ctx.fillStyle = isPlayer
    ? isAlert
      ? '#ffe066'
      : '#f2b852'
    : isAlert
    ? '#ff5248'
    : '#e84848';
  ctx.beginPath();
  ctx.arc(headX + 2.2, headY - 1.2, 1.0, 0, Math.PI * 2);
  ctx.fill();

  // Barking acoustic soundwave arcs radiating out from snout!
  if (isAlert) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let w = 0; w < 2; w++) {
      const wp = (time * 3.8 + w * 0.5) % 1;
      const r = 4 + wp * 13;
      const wa = Math.sin(wp * Math.PI) * 0.88;
      ctx.strokeStyle = isPlayer ? `rgba(142, 255, 198, ${wa})` : `rgba(255, 168, 92, ${wa})`;
      ctx.lineWidth = 1.65;
      ctx.beginPath();
      ctx.arc(headX + 9, headY, r, -0.68, 0.68);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore(); // end local wolfhound transform

  // 3. Floating `🐕 汪!` Callout Badge when barking/chasing an intruder!
  if (isAlert) {
    const by = footY - 34 + Math.sin(time * 16 + hound.uid) * 1.8;
    const label = '🐕 汪!';
    ctx.font = 'bold 9.5px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(label).width + 10;
    ctx.fillStyle = isPlayer ? 'rgba(12, 52, 34, 0.92)' : 'rgba(74, 16, 20, 0.92)';
    ctx.beginPath();
    ctx.roundRect(hound.x - tw * 0.5, by - 7, tw, 14, 4);
    ctx.fill();
    ctx.strokeStyle = activeColorblindMode
      ? isPlayer
        ? '#38bdf8'
        : '#ff8c1a'
      : isPlayer
      ? '#58f2a2'
      : '#ff6b6b';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#fff5d4';
    ctx.fillText(label, hound.x, by + 0.4);
    ctx.textBaseline = 'alphabetic';
  }

  // HP bar if hound took damage
  if (hound.hp < hound.maxHp) {
    const bw = 26;
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.fillRect(hound.x - bw * 0.5, footY - 26, bw, 4);
    ctx.fillStyle = activeColorblindMode
      ? isPlayer
        ? '#38bdf8'
        : '#ff8c1a'
      : isPlayer
      ? '#56e89a'
      : '#ff5864';
    ctx.fillRect(hound.x - bw * 0.5 + 0.5, footY - 25.5, (bw - 1) * Math.max(0, hound.hp / Math.max(1, hound.maxHp)), 3);
  }

  ctx.restore();
}

export interface SovereignRenderOptions {
  /** Pre-10:00 Enemy Sovereign Imperial Sanctuary active (breaking it grants Bounty rather than instant game end) */
  sanctuaryLocked?: boolean;
  /** Remaining seconds until 10:00 final Sovereign capture unlocks */
  remainingLockSec?: number;
}

/**
 * Renders a Three Kingdoms Grand Strategy Sovereign (`👑 <customLordName>` / `👑 敌方主公`, v3.7.0):
 * - Dignified royal portrait composite (`hero_liubei` for Allied Sovereign, `hero_caocao` for Enemy Sovereign) honoring `facing`
 * - Imperial Dragon Battle Banner (`龙旗`), Golden-Jade / Crimson-Obsidian Royal Canopy Aura (`华盖圣光`),
 *   protective Guard Barrier Dome when `status === 'guarded'`, and Pre-10:00 Imperial Sanctuary Aura (`护驾大阵`)
 * - Urgent expanding crimson-gold distress ripples when `underAttackTimer > 0`
 * - Dramatic pulsing `⛓ 生擒中 XX%` circular 2.5D capture ring & status pill when `vulnerable` / `capturing` / `captured`!
 */
export function drawSovereignSprite(
  ctx: CanvasRenderingContext2D,
  sovereign: SovereignUnit,
  time: number,
  options?: SovereignRenderOptions
): void {
  const isPlayer = sovereign.side === 'player';
  const sanctuaryLocked = !isPlayer && Boolean(options?.sanctuaryLocked);
  const remainingLockSec = Math.max(0, Number(options?.remainingLockSec) || 0);
  const facing: 1 | -1 = sovereign.facing === -1 ? -1 : 1;
  const footY = sovereign.y + 32;
  const isEn = getLocale() === 'en-US';
  const hpPct = Math.max(0, Math.min(1, sovereign.hp / Math.max(1, sovereign.maxHp)));
  const rawCap = Math.max(0, sovereign.captureProgress || 0);
  const capRatio =
    sovereign.status === 'captured'
      ? 1
      : rawCap > 1
      ? Math.min(1, rawCap / 100)
      : Math.min(1, rawCap);
  const capPct = Math.round(capRatio * 100);
  const isVulnerable =
    sovereign.status === 'vulnerable' ||
    sovereign.status === 'capturing' ||
    sovereign.status === 'captured';
  const isUnderAttack = sovereign.underAttackTimer > 0 || sovereign.status === 'capturing';

  const primaryCol = activeColorblindMode
    ? isPlayer
      ? '#38bdf8'
      : '#ff8c1a'
    : isPlayer
    ? '#4ee89a'
    : '#ff4858';
  const goldCol = '#ffd452';

  // 1. Grounded shadow & dark-gold depth contrast halo
  drawGroundShadow(ctx, sovereign.x, footY, 34, 12.5, 0.54);
  drawHeroDepthContrastHalo(ctx, sovereign.x, footY, true);

  // 2. Royal Imperial Ground Emblem (Rotating 8-petal Golden-Jade / Crimson-Obsidian Seal)
  ctx.save();
  const auraPulse = 0.68 + 0.32 * Math.sin(time * 4.4 + sovereign.uid);
  const auraRx = 42;
  const auraRy = 16;
  const gAura = ctx.createRadialGradient(sovereign.x, footY - 2, 6, sovereign.x, footY - 2, auraRx * 1.18);
  if (isPlayer) {
    gAura.addColorStop(0, `rgba(255, 232, 136, ${0.34 * auraPulse})`);
    gAura.addColorStop(0.58, activeColorblindMode ? `rgba(56, 189, 248, ${0.26 * auraPulse})` : `rgba(56, 224, 148, ${0.26 * auraPulse})`);
    gAura.addColorStop(1, 'rgba(32, 160, 108, 0)');
  } else {
    gAura.addColorStop(0, `rgba(255, 198, 96, ${0.28 * auraPulse})`);
    gAura.addColorStop(0.58, activeColorblindMode ? `rgba(255, 140, 26, ${0.28 * auraPulse})` : `rgba(218, 36, 56, ${0.3 * auraPulse})`);
    gAura.addColorStop(1, 'rgba(130, 12, 24, 0)');
  }
  ctx.fillStyle = gAura;
  ctx.beginPath();
  ctx.ellipse(sovereign.x, footY - 2, auraRx * 1.18, auraRy * 1.18, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rotating 8-point imperial throne ring flat on battlefield ground
  ctx.save();
  ctx.translate(sovereign.x, footY - 2);
  ctx.scale(1, auraRy / auraRx);
  ctx.rotate(time * 0.45 * (isPlayer ? 1 : -1));
  ctx.strokeStyle = isPlayer ? 'rgba(255, 224, 118, 0.78)' : 'rgba(255, 116, 98, 0.8)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, auraRx, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = primaryCol;
  ctx.globalAlpha = 0.52;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(0, 0, auraRx * 0.78, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI * 2) / 8;
    ctx.fillStyle = i % 2 === 0 ? goldCol : primaryCol;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * auraRx * 0.9, Math.sin(a) * auraRx * 0.9, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 3. Urgent Expanding Distress Shockwave Ripples when Sovereign is under attack or being captured!
  if (isUnderAttack) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 2; k++) {
      const rp = (time * 1.65 + k * 0.5) % 1;
      const rx = 36 + rp * 44;
      const ry = 13 + rp * 16;
      const ra = Math.sin(rp * Math.PI) * 0.88;
      ctx.strokeStyle = k === 0 ? `rgba(255, 72, 72, ${ra})` : `rgba(255, 214, 96, ${ra * 0.85})`;
      ctx.lineWidth = 2.6 - rp * 1.2;
      ctx.beginPath();
      ctx.ellipse(sovereign.x, footY - 2, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4. Dramatic Pulsing 2.5D Circular Capture Ring (`vulnerable` / `capturing` / `captured`)
  if (isVulnerable) {
    const capPulse = 0.65 + 0.35 * Math.sin(time * 9.5);
    ctx.save();
    ctx.translate(sovereign.x, footY - 2);
    ctx.scale(1, 0.39);

    // Dark recessed capture ring track
    ctx.strokeStyle = 'rgba(18, 8, 8, 0.78)';
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.stroke();

    // Dashed amber vulnerability boundary
    ctx.strokeStyle = `rgba(255, 198, 78, ${0.58 * capPulse})`;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -time * 32;
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Active radial capture progress sweep (-PI/2 clockwise) + luminous glow tip
    if (capRatio > 0.005) {
      // Soft radial capture heat glow underneath Sovereign
      const capGlow = ctx.createRadialGradient(0, 0, 12, 0, 0, 56);
      capGlow.addColorStop(0, isPlayer ? `rgba(255, 68, 82, ${0.12 + capRatio * 0.24})` : `rgba(255, 222, 92, ${0.12 + capRatio * 0.24})`);
      capGlow.addColorStop(1, 'rgba(255, 160, 60, 0)');
      ctx.fillStyle = capGlow;
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.fill();

      const endAng = -Math.PI / 2 + capRatio * Math.PI * 2;
      ctx.strokeStyle = isPlayer ? '#ff4d5a' : '#ffe066';
      ctx.lineWidth = 6.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 52, -Math.PI / 2, endAng);
      ctx.stroke();

      // Luminous leading-edge capture spark bead
      ctx.fillStyle = '#fff9d6';
      ctx.beginPath();
      ctx.arc(Math.cos(endAng) * 52, Math.sin(endAng) * 52, 4.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();

  // 5. Tall Gilded Imperial Dragon Battle Banner (`龙旗`) behind trailing shoulder (`-facing`)
  ctx.save();
  const poleX = sovereign.x - facing * 24;
  const poleTopY = footY - 122;
  const poleGrad = ctx.createLinearGradient(poleX - 1.5, 0, poleX + 2, 0);
  poleGrad.addColorStop(0, '#c89e48');
  poleGrad.addColorStop(0.5, '#6b471c');
  poleGrad.addColorStop(1, '#2c190a');
  ctx.fillStyle = poleGrad;
  ctx.fillRect(poleX - 1.6, poleTopY, 3.2, 96);

  // Carved gilded bronze dragon finial orb atop imperial standard
  ctx.fillStyle = '#ffe588';
  ctx.beginPath();
  ctx.arc(poleX, poleTopY - 2, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9e681c';
  ctx.lineWidth = 1.0;
  ctx.stroke();

  drawFlutteringPennant(
    ctx,
    poleX - facing * 1.2,
    poleTopY + 3,
    34,
    18,
    (-facing) as 1 | -1,
    time,
    sovereign.uid * 1.37,
    isPlayer ? '#104c34' : '#3a0e18',
    isPlayer ? '#28a86c' : '#b82234',
    '#ffe484'
  );

  // Subtle sunlit silk banner wave sheen accent gliding along dragon pennant fold
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const foldWave = Math.sin(time * 6.4 + sovereign.uid * 1.37) * 2.4;
  const silkG = ctx.createLinearGradient(
    poleX - facing * 2,
    poleTopY + 9,
    poleX - facing * 28,
    poleTopY + 12 + foldWave
  );
  silkG.addColorStop(0, 'rgba(255, 246, 198, 0.55)');
  silkG.addColorStop(0.55, 'rgba(255, 218, 120, 0.25)');
  silkG.addColorStop(1, 'rgba(255, 218, 120, 0)');
  ctx.strokeStyle = silkG;
  ctx.lineWidth = 1.45;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(poleX - facing * 3, poleTopY + 9);
  ctx.quadraticCurveTo(
    poleX - facing * 16,
    poleTopY + 6 + foldWave * 0.6,
    poleX - facing * 29,
    poleTopY + 12 + foldWave
  );
  ctx.stroke();
  ctx.restore();
  ctx.restore();

  // 6. Photorealistic Royal Sovereign Figure (`hero_liubei` / `hero_caocao`) honoring `facing` & `getAssetNativeFacing`
  const sovAssetKey: AssetKey = isPlayer ? 'hero_liubei' : 'hero_caocao';
  const img = assets.get(sovAssetKey);
  const sovScaleSign = facing * getAssetNativeFacing(sovAssetKey);
  const breath = Math.sin(time * 2.8 + sovereign.uid);
  const atkPulse =
    sovereign.attackTimer > 0 && sovereign.attackTimer < 0.25
      ? Math.sin((1 - sovereign.attackTimer / 0.25) * Math.PI)
      : 0;
  const lungeX = facing * atkPulse * 6.5;

  if (img) {
    drawBottomAnchoredSprite(
      ctx,
      img,
      sovereign.x + lungeX,
      footY,
      102,
      110,
      sovScaleSign * (1 - breath * 0.01),
      1 + breath * 0.016,
      facing * atkPulse * 0.07
    );
  } else {
    // Dignified imperial robe fallback while asset preloads
    ctx.save();
    ctx.fillStyle = isPlayer ? '#1d6b47' : '#6c1624';
    ctx.beginPath();
    ctx.roundRect(sovereign.x - 16, footY - 68, 32, 66, 8);
    ctx.fill();
    ctx.strokeStyle = goldCol;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // Warm sunlit imperial rim-light + floating royal canopy shimmer (`华盖圣光`)
  drawHeroSunRimAccent(ctx, sovereign.x, footY, true, time, sovereign.uid);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const canopyY = footY - 96;
  const cg = ctx.createRadialGradient(sovereign.x, canopyY, 3, sovereign.x, canopyY, 34);
  cg.addColorStop(0, `rgba(255, 240, 168, ${0.34 * auraPulse})`);
  cg.addColorStop(0.55, isPlayer ? `rgba(76, 232, 160, ${0.18 * auraPulse})` : `rgba(255, 86, 78, ${0.2 * auraPulse})`);
  cg.addColorStop(1, 'rgba(255, 196, 72, 0)');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.ellipse(sovereign.x, canopyY, 34, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Protective Imperial Guard Barrier Dome while `status === 'guarded'`
  if (sovereign.status === 'guarded') {
    const shA = 0.34 + 0.16 * Math.sin(time * 3.8 + sovereign.uid);
    ctx.strokeStyle = isPlayer ? `rgba(148, 255, 206, ${shA})` : `rgba(255, 178, 128, ${shA})`;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(sovereign.x, footY - 48, 44, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
  }

  // v3.7.0 Pre-10:00 Enemy Sovereign Imperial Sanctuary Barrier Rim (`护驾大阵`)
  if (sanctuaryLocked) {
    const sPulse = 0.72 + 0.28 * Math.sin(time * 4.2 + sovereign.uid);
    const domeCx = sovereign.x;
    const domeCy = footY - 46;
    const domeR = 50;

    // Translucent golden-imperial sanctuary energy halo (zero ctx.filter)
    const sGrad = ctx.createRadialGradient(domeCx, domeCy, domeR * 0.56, domeCx, domeCy, domeR + 4);
    sGrad.addColorStop(0, 'rgba(255, 214, 102, 0)');
    sGrad.addColorStop(0.76, `rgba(255, 204, 86, ${0.14 * sPulse})`);
    sGrad.addColorStop(1, `rgba(255, 236, 152, ${0.34 * sPulse})`);
    ctx.fillStyle = sGrad;
    ctx.beginPath();
    ctx.arc(domeCx, domeCy, domeR + 2, Math.PI * 0.92, Math.PI * 2.08);
    ctx.fill();

    // Crisp outer gilded sanctuary rim + slow marching runic dashes
    ctx.strokeStyle = `rgba(255, 224, 122, ${0.72 * sPulse})`;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.arc(domeCx, domeCy, domeR, Math.PI * 0.96, Math.PI * 2.04);
    ctx.stroke();

    ctx.save();
    ctx.setLineDash([7, 6]);
    ctx.lineDashOffset = -time * 18;
    ctx.strokeStyle = `rgba(255, 246, 198, ${0.65 * sPulse})`;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(domeCx, domeCy, domeR - 4.5, Math.PI * 1.0, Math.PI * 2.0);
    ctx.stroke();
    ctx.setLineDash([]);

    // 4 tiny floating imperial diamond crest glints orbiting dome rim
    for (let k = 0; k < 4; k++) {
      const ang = Math.PI * 1.1 + (k / 3) * (Math.PI * 0.8) + Math.sin(time * 1.8 + k) * 0.08;
      const rx = domeCx + Math.cos(ang) * domeR;
      const ry = domeCy + Math.sin(ang) * domeR;
      ctx.fillStyle = `rgba(255, 246, 186, ${0.88 * sPulse})`;
      ctx.beginPath();
      ctx.moveTo(rx, ry - 3.2);
      ctx.lineTo(rx + 2.4, ry);
      ctx.lineTo(rx, ry + 3.2);
      ctx.lineTo(rx - 2.4, ry);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Hit flash rim glow
  if (sovereign.hitFlash > 0) {
    const fg = ctx.createRadialGradient(sovereign.x, footY - 48, 4, sovereign.x, footY - 48, 44);
    fg.addColorStop(0, 'rgba(255, 224, 178, 0.62)');
    fg.addColorStop(1, 'rgba(255, 76, 56, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(sovereign.x, footY - 48, 44, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 7. Royal Custom-Lord Nameplate (`👑 ${sovereign.name}`), Gold-Framed HP Bar & Live Capture Pill!
  const barW = 78;
  const bx = sovereign.x - barW * 0.5;
  const by = Math.max(32, footY - 114);

  ctx.save();
  const rawName = (sovereign.name ?? '').trim();
  const displayName =
    rawName.length > 0
      ? rawName
      : isPlayer
      ? isEn
        ? 'Warlord'
        : '无双主公'
      : isEn
      ? 'Enemy Lord'
      : '敌方主公';
  const nameLabel = `👑 ${displayName}`;
  ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const measuredW = ctx.measureText(nameLabel).width;
  const pillW = Math.max(76, Math.min(204, measuredW + 18));
  const maxTextW = pillW - 12;
  ctx.fillStyle = isPlayer ? 'rgba(12, 34, 24, 0.92)' : 'rgba(42, 10, 16, 0.92)';
  ctx.beginPath();
  ctx.roundRect(sovereign.x - pillW * 0.5, by - 19, pillW, 16.5, 4.8);
  ctx.fill();
  ctx.strokeStyle = isUnderAttack ? '#ff5858' : goldCol;
  ctx.lineWidth = 1.45;
  ctx.stroke();
  ctx.fillStyle = '#fff3c4';
  ctx.fillText(nameLabel, sovereign.x, by - 10.6, maxTextW);

  // Gold-framed Sovereign HP Bar
  ctx.fillStyle = 'rgba(10, 6, 4, 0.94)';
  ctx.fillRect(bx - 1.5, by - 1, barW + 3, 9);
  ctx.strokeStyle = goldCol;
  ctx.lineWidth = 1.1;
  ctx.strokeRect(bx - 1.5, by - 1, barW + 3, 9);
  const hpGrad = ctx.createLinearGradient(bx, by, bx + barW, by);
  if (isPlayer) {
    hpGrad.addColorStop(0, activeColorblindMode ? '#0284c7' : '#1fa866');
    hpGrad.addColorStop(1, activeColorblindMode ? '#38bdf8' : '#6ef5a8');
  } else {
    hpGrad.addColorStop(0, activeColorblindMode ? '#c25100' : '#b81d34');
    hpGrad.addColorStop(1, activeColorblindMode ? '#ff922b' : '#ff5264');
  }
  ctx.fillStyle = hpGrad;
  ctx.fillRect(bx, by + 0.5, barW * hpPct, 6);

  // Dramatic Capture / Vulnerability Status Pill above nameplate!
  if (isVulnerable) {
    const capText =
      sovereign.status === 'captured'
        ? isEn
          ? '⛓ Captured!'
          : '⛓ 主公已被生擒!'
        : sovereign.status === 'capturing' || capPct > 0
        ? isEn
          ? `⛓ Capturing ${capPct}%`
          : `⛓ 生擒中 ${capPct}%`
        : isEn
        ? '⚠ Exposed · Capturable!'
        : '⚠ 护卫溃散 · 可生擒!';
    const pulseY = Math.sin(time * 8.5) * 1.8;
    ctx.font = 'bold 10.5px "Microsoft YaHei", sans-serif';
    const cw = ctx.measureText(capText).width + 14;
    const cy = Math.max(14, by - 31 + pulseY);
    ctx.fillStyle = isPlayer ? 'rgba(116, 14, 22, 0.95)' : 'rgba(66, 38, 6, 0.95)';
    ctx.beginPath();
    ctx.roundRect(sovereign.x - cw * 0.5, cy - 8, cw, 16, 4.5);
    ctx.fill();
    ctx.strokeStyle = isPlayer ? '#ff6b6b' : '#ffe066';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#fff5cc';
    ctx.fillText(capText, sovereign.x, cy + 0.4);
  }

  // v3.7.0 Pre-10:00 Imperial Sanctuary Bounty Cue Pill (`🛡 护驾大阵 · 破阵得重赏`)
  if (sanctuaryLocked) {
    let timerSuffix = '';
    if (remainingLockSec > 0) {
      const total = Math.ceil(remainingLockSec);
      const mm = String(Math.floor(total / 60)).padStart(2, '0');
      const ss = String(total % 60).padStart(2, '0');
      timerSuffix = ` ${mm}:${ss}`;
    }
    const sanctText = isEn
      ? `🛡 Royal Sanctuary · Bounty${timerSuffix}`
      : `🛡 护驾大阵 · 破阵得重赏${timerSuffix}`;
    ctx.font = 'bold 9.5px "Microsoft YaHei", sans-serif';
    const sw = Math.max(108, Math.min(220, ctx.measureText(sanctText).width + 14));
    const sy = Math.max(12, by - (isVulnerable ? 49 : 33));
    const sPulse = 0.78 + 0.22 * Math.sin(time * 4.5 + sovereign.uid);
    ctx.fillStyle = 'rgba(44, 28, 8, 0.92)';
    ctx.beginPath();
    ctx.roundRect(sovereign.x - sw * 0.5, sy - 7.5, sw, 15, 4.5);
    ctx.fill();
    ctx.strokeStyle = `rgba(255, 214, 102, ${0.72 + 0.25 * sPulse})`;
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.fillStyle = '#ffe99c';
    ctx.fillText(sanctText, sovereign.x, sy + 0.4, sw - 10);
  }
  ctx.textBaseline = 'alphabetic';
  ctx.restore();
}

/**
 * Renders an Enemy Straw-Scarecrow Decoy Dummy Camp (`🏮 疑兵草人假营`):
 * - While unexposed (`!decoy.exposed`): masquerades virtually identically as a genuine enemy
 *   `arrow_tower` / `barracks` / `granary` (with only a tiny loose straw tell tucked behind the
 *   rear corner visible at 200%+ zoom!).
 * - Once exposed (`decoy.exposed === true`): reveals a lopsided lashed timber-and-straw scarecrow
 *   frame shedding straw wisps with a translucent `🎭 疑兵假营` tag!
 */
export function drawRivalDecoySprite(
  ctx: CanvasRenderingContext2D,
  decoy: RivalDecoyInstance,
  time: number,
  isGhost = false
): void {
  const footY = decoy.y + 30;

  if (!decoy.exposed) {
    // Virtually indistinguishable disguise matching genuine Rival Building (live or fog-memory ghost!)
    drawRivalBuildingSprite(
      ctx,
      {
        uid: decoy.uid,
        defId: decoy.disguiseAs,
        row: decoy.row,
        col: decoy.col,
        x: decoy.x,
        y: decoy.y,
        level: 2,
        hp: 460,
        maxHp: 460,
        hitFlash: decoy.lifeFlash > 0 ? 0.15 : 0,
        disabledTimer: 0
      },
      time,
      isGhost
    );

    // Subtle 200%+ close-inspection tell: a single tiny golden straw wisp peeking behind the rear corner!
    if (!isGhost) {
      ctx.save();
      ctx.strokeStyle = 'rgba(214, 178, 92, 0.72)';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(decoy.x + 25, footY - 5);
      ctx.lineTo(decoy.x + 31, footY - 8);
      ctx.moveTo(decoy.x + 26, footY - 4);
      ctx.lineTo(decoy.x + 32, footY - 3);
      ctx.stroke();
      ctx.restore();
    }
    return;
  }

  // Exposed Straw-Scarecrow Dummy Frame (`绑扎稻草人木架` + drifting straw + `🎭 疑兵假营` tag!)
  ctx.save();
  if (isGhost) ctx.globalAlpha = 0.55;

  drawGroundShadow(ctx, decoy.x, footY, 26, 9, 0.36);

  // Brief golden-violet exposure pop ring right after a Stealth Spy exposes the decoy
  if (decoy.lifeFlash > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const fa = Math.min(1, decoy.lifeFlash);
    ctx.strokeStyle = `rgba(255, 214, 102, ${fa * 0.9})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(decoy.x, footY - 3, 34 + (1 - fa) * 16, 13 + (1 - fa) * 6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const sway = Math.sin(time * 2.6 + decoy.uid) * 0.04;
  ctx.save();
  ctx.translate(decoy.x, footY - 2);
  ctx.rotate(-0.12 + sway); // comical lopsided lean!

  // Lashed wooden timber cross-post frame
  ctx.strokeStyle = '#6c4926';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -56);
  ctx.moveTo(-22, -36);
  ctx.lineTo(22, -39);
  ctx.stroke();

  // Diagonal wooden brace prop at base
  ctx.strokeStyle = '#52361b';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(14, 0);
  ctx.moveTo(0, -14);
  ctx.lineTo(-12, 0);
  ctx.stroke();

  // Bundled golden-tan straw scarecrow torso tied with hemp rope
  const strawGrad = ctx.createLinearGradient(-11, -44, 11, -16);
  strawGrad.addColorStop(0, '#e2be68');
  strawGrad.addColorStop(0.55, '#b88d3a');
  strawGrad.addColorStop(1, '#7a581c');
  ctx.fillStyle = strawGrad;
  ctx.beginPath();
  ctx.moveTo(-9, -40);
  ctx.lineTo(9, -40);
  ctx.lineTo(13, -15);
  ctx.lineTo(-13, -15);
  ctx.closePath();
  ctx.fill();

  // Straw tufts sticking out of sleeves & skirt
  ctx.strokeStyle = '#d9b154';
  ctx.lineWidth = 1.4;
  for (let s = -2; s <= 2; s++) {
    ctx.beginPath();
    ctx.moveTo(s * 4.2, -16);
    ctx.lineTo(s * 5.2, -9);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-21, -36);
  ctx.lineTo(-27, -33);
  ctx.moveTo(-21, -36);
  ctx.lineTo(-26, -39);
  ctx.moveTo(21, -39);
  ctx.lineTo(27, -36);
  ctx.moveTo(21, -39);
  ctx.lineTo(26, -42);
  ctx.stroke();

  // Hemp rope waist tie
  ctx.strokeStyle = '#4e3418';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-10, -28);
  ctx.lineTo(10, -28);
  ctx.stroke();

  // Scarecrow straw head + lopsided woven bamboo hat + torn red rag pennant
  ctx.fillStyle = '#d8b460';
  ctx.beginPath();
  ctx.arc(0, -48, 7.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7c5a26';
  ctx.beginPath();
  ctx.moveTo(-14, -52);
  ctx.quadraticCurveTo(0, -61, 14, -52);
  ctx.quadraticCurveTo(0, -49, -14, -52);
  ctx.closePath();
  ctx.fill();

  // Tattered crimson fake battle rag hanging off crossbeam
  const ragWave = Math.sin(time * 7 + decoy.uid) * 3;
  ctx.fillStyle = 'rgba(182, 34, 42, 0.85)';
  ctx.beginPath();
  ctx.moveTo(12, -38);
  ctx.lineTo(22, -39);
  ctx.lineTo(20 + ragWave, -22);
  ctx.lineTo(15 + ragWave * 0.5, -26);
  ctx.lineTo(11 + ragWave * 0.4, -21);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Drifting loose golden straw wisps floating down around exposed decoy
  for (let i = 0; i < 4; i++) {
    const p = (time * 0.65 + i * 0.25 + decoy.uid * 0.13) % 1;
    const sx = decoy.x + Math.sin(time * 2.5 + i * 2.1 + decoy.uid) * 20;
    const sy = footY - 46 + p * 42;
    const sa = Math.sin(p * Math.PI) * 0.82;
    ctx.strokeStyle = `rgba(228, 194, 102, ${sa})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(sx - 3, sy);
    ctx.lineTo(sx + 3, sy + 1.5);
    ctx.stroke();
  }

  // Translucent `🎭 疑兵假营` Tag
  const tag = '🎭 疑兵假营';
  ctx.font = 'bold 9.5px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(tag).width + 12;
  const ty = footY - 68;
  ctx.fillStyle = 'rgba(42, 22, 48, 0.82)';
  ctx.beginPath();
  ctx.roundRect(decoy.x - tw * 0.5, ty - 7, tw, 14, 4.5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244, 188, 96, 0.85)';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.fillStyle = '#ffe6aa';
  ctx.fillText(tag, decoy.x, ty + 0.4);
  ctx.textBaseline = 'alphabetic';

  ctx.restore();
}

// ==================== v3.6.0 Destructible/Repairable Bridges & Ancient Chinese Flying War Kites ====================

export interface BridgeRenderOptions {
  isSelected?: boolean;
  colorblindMode?: boolean;
  locale?: 'zh' | 'en';
}

export interface SkyKiteRenderOptions {
  isSelected?: boolean;
  facing?: 1 | -1;
  colorblindMode?: boolean;
  drawShadow?: boolean;
  drawBody?: boolean;
}

function hashBridgeSeed(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h % 997);
}

/**
 * Renders a 2.5D destructible & engineer-repairable Three Kingdoms tactical river bridge
 * in both `'h'` (west-east crossing) and `'v'` (north-south crossing) orientations across
 * all 4 lifecycle states: `'intact'`, `'damaged'`, `'destroyed'`, and `'repairing'`.
 */
export function drawBridgeSprite(
  ctx: CanvasRenderingContext2D,
  bridge: BridgeInstance,
  time: number,
  options?: BridgeRenderOptions
): void {
  const cb = options?.colorblindMode ?? activeColorblindMode;
  const isEn = (options?.locale ?? (getLocale() === 'en-US' ? 'en' : 'zh')) === 'en';
  const isSelected = Boolean(options?.isSelected);
  const seed = hashBridgeSeed(bridge.id) + bridge.row * 31 + bridge.col * 17;
  const isVert = bridge.orientation === 'v';
  const cx = bridge.x;
  const cy = bridge.y;
  const hpRatio = Math.max(0, Math.min(1, bridge.hp / Math.max(1, bridge.maxHp)));
  const repairPct = Math.max(0, Math.min(1, bridge.repairProgress));
  const hitFlash = Math.max(0, Math.min(1, bridge.hitFlash || 0));
  const collapseFx = Math.max(0, bridge.collapseFxTimer || 0);

  // Dimensions anchored cleanly to the 104x88 tile cell while bridging both banks seamlessly
  const halfSpan = isVert ? 50 : 58;
  const deckHalf = isVert ? 24 : 21;
  const wave = Math.sin(time * 2.9 + seed);

  ctx.save();

  // 0. Selected Inspection Perimeter Ring (when `game.inspect?.kind === 'bridge'`)
  if (isSelected) {
    const selPulse = 0.68 + 0.32 * Math.sin(time * 6.5);
    const padX = isVert ? deckHalf + 11 : halfSpan + 6;
    const padY = isVert ? halfSpan + 6 : deckHalf + 11;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const sg = ctx.createRadialGradient(cx, cy, 8, cx, cy, Math.max(padX, padY) + 10);
    sg.addColorStop(0, cb ? `rgba(56, 189, 248, ${0.14 * selPulse})` : `rgba(255, 224, 118, ${0.15 * selPulse})`);
    sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, padX + 8, padY + 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = cb
      ? `rgba(125, 211, 252, ${0.72 + 0.25 * selPulse})`
      : `rgba(255, 226, 128, ${0.74 + 0.24 * selPulse})`;
    ctx.lineWidth = 2.0;
    ctx.setLineDash([7, 4]);
    ctx.lineDashOffset = -time * 18;
    ctx.beginPath();
    ctx.roundRect(cx - padX, cy - padY, padX * 2, padY * 2, 10);
    ctx.stroke();
    ctx.setLineDash([]);

    // 4 sculpted golden survey corner brackets
    const cornerLen = 10;
    ctx.strokeStyle = cb ? '#ffffff' : '#fff0b2';
    ctx.lineWidth = 2.2;
    const corners: Array<[number, number, number, number]> = [
      [cx - padX, cy - padY, 1, 1],
      [cx + padX, cy - padY, -1, 1],
      [cx - padX, cy + padY, 1, -1],
      [cx + padX, cy + padY, -1, -1]
    ];
    for (const [bx, by, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(bx + dx * cornerLen, by);
      ctx.lineTo(bx, by);
      ctx.lineTo(bx, by + dy * cornerLen);
      ctx.stroke();
    }
  }

  // Helper: Draw stone bridgehead abutments (intact or jagged shattered variant)
  const drawAbutment = (sideSign: -1 | 1, shattered: boolean): void => {
    ctx.save();
    if (!isVert) {
      const ax = sideSign < 0 ? cx - halfSpan - 4 : cx + halfSpan - 9;
      const aw = 13;
      const ay = cy - deckHalf - 4;
      const ah = deckHalf * 2 + 8;
      const abGrad = ctx.createLinearGradient(ax, ay, ax + aw, ay + ah);
      abGrad.addColorStop(0, shattered ? '#7a7063' : '#9c907c');
      abGrad.addColorStop(0.55, shattered ? '#544b41' : '#706657');
      abGrad.addColorStop(1, '#3b342c');
      ctx.fillStyle = abGrad;
      ctx.beginPath();
      if (shattered) {
        const innerX = sideSign < 0 ? ax + aw : ax;
        const outerX = sideSign < 0 ? ax : ax + aw;
        ctx.moveTo(outerX, ay);
        ctx.lineTo(innerX - sideSign * 2, ay + 4);
        ctx.lineTo(innerX + sideSign * 3.5, ay + ah * 0.28);
        ctx.lineTo(innerX - sideSign * 3.0, ay + ah * 0.52);
        ctx.lineTo(innerX + sideSign * 2.5, ay + ah * 0.76);
        ctx.lineTo(innerX - sideSign * 1.5, ay + ah - 3);
        ctx.lineTo(outerX, ay + ah);
        ctx.closePath();
      } else {
        ctx.roundRect(ax, ay, aw, ah, 3);
      }
      ctx.fill();
      ctx.strokeStyle = 'rgba(26, 20, 14, 0.78)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Masonry course joints
      ctx.strokeStyle = 'rgba(34, 28, 22, 0.48)';
      ctx.lineWidth = 0.85;
      for (let m = 1; m <= 3; m++) {
        const my = ay + (ah * m) / 4;
        ctx.beginPath();
        ctx.moveTo(ax + 1.5, my);
        ctx.lineTo(ax + aw - 1.5, my);
        ctx.stroke();
      }

      // Shattered protruding timber deck stubs jutting over water gap
      if (shattered) {
        const innerEdge = sideSign < 0 ? ax + aw - 1 : ax + 1;
        const stubDir = -sideSign;
        for (let s = -2; s <= 2; s++) {
          const sy = cy + s * 7.5;
          const stubLen = 6 + ((Math.abs(seed + s * 17) % 10) * 1.15);
          ctx.fillStyle = s % 2 === 0 ? '#5c3b1e' : '#3e2714';
          ctx.beginPath();
          ctx.moveTo(innerEdge, sy - 2.4);
          ctx.lineTo(innerEdge + stubDir * stubLen, sy - 1.2 + (s % 2) * 1.6);
          ctx.lineTo(innerEdge + stubDir * (stubLen - 3), sy + 2.4);
          ctx.lineTo(innerEdge, sy + 2.5);
          ctx.closePath();
          ctx.fill();
        }
      }
    } else {
      const ay = sideSign < 0 ? cy - halfSpan - 4 : cy + halfSpan - 9;
      const ah = 13;
      const ax = cx - deckHalf - 4;
      const aw = deckHalf * 2 + 8;
      const abGrad = ctx.createLinearGradient(ax, ay, ax + aw, ay + ah);
      abGrad.addColorStop(0, shattered ? '#7a7063' : '#9c907c');
      abGrad.addColorStop(0.55, shattered ? '#544b41' : '#706657');
      abGrad.addColorStop(1, '#3b342c');
      ctx.fillStyle = abGrad;
      ctx.beginPath();
      if (shattered) {
        const innerY = sideSign < 0 ? ay + ah : ay;
        const outerY = sideSign < 0 ? ay : ay + ah;
        ctx.moveTo(ax, outerY);
        ctx.lineTo(ax + 4, innerY - sideSign * 2);
        ctx.lineTo(ax + aw * 0.28, innerY + sideSign * 3.5);
        ctx.lineTo(ax + aw * 0.52, innerY - sideSign * 3.0);
        ctx.lineTo(ax + aw * 0.76, innerY + sideSign * 2.5);
        ctx.lineTo(ax + aw - 3, innerY - sideSign * 1.5);
        ctx.lineTo(ax + aw, outerY);
        ctx.closePath();
      } else {
        ctx.roundRect(ax, ay, aw, ah, 3);
      }
      ctx.fill();
      ctx.strokeStyle = 'rgba(26, 20, 14, 0.78)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      if (shattered) {
        const innerEdge = sideSign < 0 ? ay + ah - 1 : ay + 1;
        const stubDir = -sideSign;
        for (let s = -2; s <= 2; s++) {
          const sx = cx + s * 8.2;
          const stubLen = 6 + ((Math.abs(seed + s * 23) % 9) * 1.1);
          ctx.fillStyle = s % 2 === 0 ? '#5c3b1e' : '#3e2714';
          ctx.beginPath();
          ctx.moveTo(sx - 2.6, innerEdge);
          ctx.lineTo(sx - 1.2 + (s % 2) * 1.5, innerEdge + stubDir * stubLen);
          ctx.lineTo(sx + 2.5, innerEdge + stubDir * (stubLen - 3));
          ctx.lineTo(sx + 2.6, innerEdge);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
    ctx.restore();
  };

  // ==================== STATE A: DESTROYED OR REPAIRING ====================
  if (bridge.state === 'destroyed' || bridge.state === 'repairing') {
    const isRepairing = bridge.state === 'repairing';

    // 1. Churning foaming river gap in the center proving ground passage is severed!
    ctx.save();
    const gapRx = isVert ? deckHalf + 4 : halfSpan - 12;
    const gapRy = isVert ? halfSpan - 12 : deckHalf + 4;
    const eddyGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(gapRx, gapRy));
    eddyGrad.addColorStop(0, 'rgba(14, 52, 74, 0.56)');
    eddyGrad.addColorStop(0.62, 'rgba(22, 78, 102, 0.34)');
    eddyGrad.addColorStop(1, 'rgba(18, 62, 84, 0)');
    ctx.fillStyle = eddyGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, gapRx, gapRy, 0, 0, Math.PI * 2);
    ctx.fill();

    // Swirling white-cyan river eddies & whitecap foam arcs
    for (let e = 0; e < 3; e++) {
      const ang = time * (2.2 + e * 0.45) * (e % 2 === 0 ? 1 : -1) + seed + e * 2.1;
      const ex = cx + Math.cos(e * 2.2 + seed) * (isVert ? 8 : 16);
      const ey = cy + Math.sin(e * 2.2 + seed) * (isVert ? 15 : 7);
      const er = 8 + e * 4.5 + Math.sin(time * 3.6 + e) * 1.5;
      ctx.strokeStyle = `rgba(218, 248, 255, ${0.46 - e * 0.09})`;
      ctx.lineWidth = 1.6 - e * 0.25;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(ex, ey, er, ang, ang + Math.PI * 1.15);
      ctx.stroke();
    }

    // Bobbing sunken stone rubble + drifting splintered planks in the gap
    for (let d = 0; d < 3; d++) {
      const bob = Math.sin(time * 3.1 + d * 2.1 + seed) * 2.6;
      const dx = cx + (d - 1) * (isVert ? 9 : 14);
      const dy = cy + (d % 2 === 0 ? -5 : 6) + bob;
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(0.28 * (d - 1) + Math.sin(time * 1.9 + d) * 0.14);
      ctx.fillStyle = d === 1 ? 'rgba(98, 90, 80, 0.72)' : 'rgba(116, 78, 42, 0.78)';
      ctx.fillRect(-6.5, -2.1, 13, 4.2);
      ctx.strokeStyle = 'rgba(224, 248, 255, 0.5)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.arc(0, 2.8, 6.2, 0.15, Math.PI - 0.15);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // 2. Broken stone river-bank abutments on both banks
    drawAbutment(-1, true);
    drawAbutment(1, true);

    // 3. Collapse shockwave splash & flying splinters when `collapseFxTimer > 0`
    if (collapseFx > 0) {
      const tNorm = Math.max(0, Math.min(1, 1 - collapseFx / 1.6));
      const splashA = (1 - tNorm) * 0.85;
      ctx.save();
      for (let ring = 0; ring < 2; ring++) {
        const rr = 14 + tNorm * (48 + ring * 18);
        ctx.strokeStyle = `rgba(232, 252, 255, ${splashA * (1 - ring * 0.35)})`;
        ctx.lineWidth = 2.8 - ring * 0.9;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rr, rr * 0.62, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (let p = 0; p < 8; p++) {
        const ang = (p / 8) * Math.PI * 2 + seed * 0.1;
        const dist = 10 + tNorm * 46;
        const px = cx + Math.cos(ang) * dist;
        const py = cy + Math.sin(ang) * dist * 0.65 - Math.sin(tNorm * Math.PI) * 26;
        ctx.fillStyle = p % 2 === 0 ? `rgba(148, 98, 52, ${splashA})` : `rgba(228, 246, 255, ${splashA})`;
        ctx.fillRect(px - 2.5, py - 1.5, 5, 3);
      }
      ctx.restore();
    }

    // 4. Active Repairing Scaffolding + Progressive Timber Deck + Hammering Sparks
    if (isRepairing) {
      const isEnemyRepair = bridge.repairingSide === 'enemy';
      const accentColor = isEnemyRepair
        ? cb
          ? '#ff922b'
          : '#ff5e6c'
        : cb
        ? '#38bdf8'
        : '#4ee89e';

      ctx.save();
      // Parallel lashed bamboo-timber scaffolding girders spanning the gap
      ctx.strokeStyle = '#c89b52';
      ctx.lineWidth = 3.0;
      if (!isVert) {
        const x0 = cx - halfSpan + 6;
        const x1 = cx + halfSpan - 6;
        for (const dy of [-deckHalf + 3, deckHalf - 3]) {
          ctx.beginPath();
          ctx.moveTo(x0, cy + dy);
          ctx.lineTo(x1, cy + dy);
          ctx.stroke();
        }
        // Diagonal bamboo cross-bracing
        ctx.strokeStyle = 'rgba(218, 178, 102, 0.78)';
        ctx.lineWidth = 1.6;
        for (let b = 0; b < 5; b++) {
          const sx0 = x0 + (b / 5) * (x1 - x0);
          const sx1 = x0 + ((b + 1) / 5) * (x1 - x0);
          ctx.beginPath();
          ctx.moveTo(sx0, cy - deckHalf + 3);
          ctx.lineTo(sx1, cy + deckHalf - 3);
          ctx.moveTo(sx1, cy - deckHalf + 3);
          ctx.lineTo(sx0, cy + deckHalf - 3);
          ctx.stroke();
        }
        // Fresh golden timber planks progressively laid across span by `repairProgress`
        const laidW = Math.max(6, (x1 - x0) * repairPct);
        const plankGrad = ctx.createLinearGradient(x0, cy - deckHalf, x0, cy + deckHalf);
        plankGrad.addColorStop(0, '#d8aa66');
        plankGrad.addColorStop(0.5, '#ba8842');
        plankGrad.addColorStop(1, '#855b26');
        ctx.fillStyle = plankGrad;
        ctx.fillRect(x0, cy - deckHalf + 2, laidW, deckHalf * 2 - 4);
        ctx.strokeStyle = 'rgba(62, 38, 16, 0.55)';
        ctx.lineWidth = 1.0;
        const laidPlanks = Math.max(1, Math.floor(repairPct * 11));
        for (let p = 1; p <= laidPlanks; p++) {
          const px = x0 + (p / 11) * (x1 - x0);
          if (px <= x0 + laidW) {
            ctx.beginPath();
            ctx.moveTo(px, cy - deckHalf + 2);
            ctx.lineTo(px, cy + deckHalf - 2);
            ctx.stroke();
          }
        }
        // Bright hammering sparks at the live leading timber plank edge!
        const sparkX = x0 + laidW;
        ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 5; k++) {
          const sp = (time * 4.2 + k * 0.21 + seed) % 1;
          const ang = -Math.PI * 0.85 + k * 0.42 + Math.sin(time * 9 + k) * 0.15;
          const sx = sparkX + Math.cos(ang) * sp * 16;
          const sy = cy + (k % 2 === 0 ? -6 : 5) + Math.sin(ang) * sp * 14 - sp * 5;
          ctx.fillStyle = k % 2 === 0 ? `rgba(255, 244, 166, ${1 - sp})` : `rgba(255, 162, 54, ${1 - sp})`;
          ctx.beginPath();
          ctx.arc(sx, sy, 2.2 * (1 - sp * 0.5), 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const y0 = cy - halfSpan + 6;
        const y1 = cy + halfSpan - 6;
        for (const dx of [-deckHalf + 3, deckHalf - 3]) {
          ctx.beginPath();
          ctx.moveTo(cx + dx, y0);
          ctx.lineTo(cx + dx, y1);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(218, 178, 102, 0.78)';
        ctx.lineWidth = 1.6;
        for (let b = 0; b < 4; b++) {
          const sy0 = y0 + (b / 4) * (y1 - y0);
          const sy1 = y0 + ((b + 1) / 4) * (y1 - y0);
          ctx.beginPath();
          ctx.moveTo(cx - deckHalf + 3, sy0);
          ctx.lineTo(cx + deckHalf - 3, sy1);
          ctx.moveTo(cx + deckHalf - 3, sy0);
          ctx.lineTo(cx - deckHalf + 3, sy1);
          ctx.stroke();
        }
        const laidH = Math.max(6, (y1 - y0) * repairPct);
        const plankGrad = ctx.createLinearGradient(cx - deckHalf, y0, cx + deckHalf, y0);
        plankGrad.addColorStop(0, '#d8aa66');
        plankGrad.addColorStop(0.5, '#ba8842');
        plankGrad.addColorStop(1, '#855b26');
        ctx.fillStyle = plankGrad;
        ctx.fillRect(cx - deckHalf + 2, y0, deckHalf * 2 - 4, laidH);
        const sparkY = y0 + laidH;
        ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 5; k++) {
          const sp = (time * 4.2 + k * 0.21 + seed) % 1;
          const ang = -Math.PI * 0.8 + k * 0.4;
          const sx = cx + Math.cos(ang) * sp * 16;
          const sy = sparkY + Math.sin(ang) * sp * 12;
          ctx.fillStyle = k % 2 === 0 ? `rgba(255, 244, 166, ${1 - sp})` : `rgba(255, 162, 54, ${1 - sp})`;
          ctx.beginPath();
          ctx.arc(sx, sy, 2.2 * (1 - sp * 0.5), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // Live emerald (or enemy) radial progress arc + `🔨 修桥 XX%` pill
      const pctNum = Math.round(repairPct * 100);
      const badgeY = cy - (isVert ? 2 : 6);
      ctx.save();
      ctx.strokeStyle = 'rgba(10, 16, 14, 0.78)';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.arc(cx, badgeY, 17, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, badgeY, 17, -Math.PI * 0.5, -Math.PI * 0.5 + repairPct * Math.PI * 2);
      ctx.stroke();

      const label = isEnemyRepair
        ? isEn
          ? `🔨 Enemy ${pctNum}%`
          : `🔨 敌修桥 ${pctNum}%`
        : isEn
        ? `🔨 Repair ${pctNum}%`
        : `🔨 修桥 ${pctNum}%`;
      ctx.font = 'bold 10px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const tw = ctx.measureText(label).width + 12;
      const pillY = cy + (isVert ? 22 : 19);
      ctx.fillStyle = 'rgba(10, 22, 18, 0.9)';
      ctx.beginPath();
      ctx.roundRect(cx - tw * 0.5, pillY - 8.5, tw, 17, 5);
      ctx.fill();
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.fillStyle = isEnemyRepair ? '#ffd6d9' : '#d2ffea';
      ctx.fillText(label, cx, pillY + 0.5);
      ctx.textBaseline = 'alphabetic';
      ctx.restore();
    } else {
      // Clear pulsing `💥 断桥` tactical badge on destroyed bridge
      const pulse = 0.72 + 0.28 * Math.sin(time * 5.8 + seed);
      const badgeLabel = isEn ? '💥 Broken' : '💥 断桥';
      ctx.save();
      ctx.font = 'bold 10.5px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const tw = ctx.measureText(badgeLabel).width + 14;
      ctx.fillStyle = 'rgba(34, 10, 12, 0.9)';
      ctx.beginPath();
      ctx.roundRect(cx - tw * 0.5, cy - 9, tw, 18, 5.5);
      ctx.fill();
      ctx.strokeStyle = cb
        ? `rgba(255, 146, 43, ${0.72 + 0.28 * pulse})`
        : `rgba(255, 86, 96, ${0.72 + 0.28 * pulse})`;
      ctx.lineWidth = 1.45;
      ctx.stroke();
      ctx.fillStyle = cb ? '#ffe5b8' : '#ffd8d8';
      ctx.fillText(badgeLabel, cx, cy + 0.5);

      // Subtle bridge name sub-label beneath badge
      const subName = isEn ? bridge.nameEn : bridge.nameZh;
      ctx.font = 'bold 8.5px "Microsoft YaHei", sans-serif';
      ctx.strokeStyle = 'rgba(10, 8, 6, 0.88)';
      ctx.lineWidth = 2.4;
      ctx.strokeText(subName, cx, cy + 17);
      ctx.fillStyle = 'rgba(246, 214, 164, 0.85)';
      ctx.fillText(subName, cx, cy + 17);
      ctx.textBaseline = 'alphabetic';
      ctx.restore();
    }

    ctx.restore();
    return;
  }

  // ==================== STATE B: INTACT OR DAMAGED ====================
  const isDamaged = bridge.state === 'damaged' || hpRatio < 0.65;

  if (!isVert) {
    // --- HORIZONTAL BRIDGE ('h': West-East crossing) ---
    const bx0 = cx - halfSpan;
    const bx1 = cx + halfSpan;
    const bw = bx1 - bx0;
    const topY = cy - deckHalf;
    const botY = cy + deckHalf;

    // 1. River drop shadow & carved stone piers dipping into swirling water
    ctx.fillStyle = 'rgba(6, 20, 28, 0.44)';
    ctx.beginPath();
    ctx.ellipse(cx, botY + 11 + wave * 0.5, bw * 0.45, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    for (const px of [bx0 + 22, cx, bx1 - 22]) {
      const pierGrad = ctx.createLinearGradient(px - 6, botY - 2, px + 6, botY + 14);
      pierGrad.addColorStop(0, '#6e6559');
      pierGrad.addColorStop(0.65, '#4b443b');
      pierGrad.addColorStop(1, '#223642');
      ctx.fillStyle = pierGrad;
      ctx.fillRect(px - 6, botY - 2, 12, 13);
      ctx.fillStyle = 'rgba(14, 34, 44, 0.55)';
      ctx.fillRect(px - 5, botY + 9, 10, 5.5);
      // Cracked pier fissure when damaged
      if (isDamaged) {
        ctx.strokeStyle = 'rgba(22, 14, 10, 0.85)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(px - 2, botY);
        ctx.lineTo(px + 1.5, botY + 5);
        ctx.lineTo(px - 1, botY + 9);
        ctx.stroke();
      }
      // White water ripple collar around stone pier base
      ctx.strokeStyle = 'rgba(210, 246, 255, 0.52)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(px, botY + 10, 9.5 + wave * 0.4, 3.2, 0, 0, Math.PI);
      ctx.stroke();
    }

    // 2. Sculpted stone bridgehead abutments anchored into West & East banks
    drawAbutment(-1, false);
    drawAbutment(1, false);

    // 3. Arched timber plank deck
    const deckGrad = ctx.createLinearGradient(bx0, topY, bx0, botY);
    if (isDamaged) {
      deckGrad.addColorStop(0, '#85603c');
      deckGrad.addColorStop(0.48, '#664526');
      deckGrad.addColorStop(1, '#412814');
    } else {
      deckGrad.addColorStop(0, '#b2824e');
      deckGrad.addColorStop(0.48, '#93663a');
      deckGrad.addColorStop(1, '#634121');
    }
    ctx.fillStyle = deckGrad;
    ctx.beginPath();
    ctx.moveTo(bx0, topY + 2);
    ctx.quadraticCurveTo(cx, topY - 4.5, bx1, topY + 2);
    ctx.lineTo(bx1, botY + 2);
    ctx.quadraticCurveTo(cx, botY - 4.5, bx0, botY + 2);
    ctx.closePath();
    ctx.fill();

    // Individual cedar planks + iron nails + charred/splintered breach cutouts when damaged
    const planks = 11;
    for (let i = 1; i < planks; i++) {
      const frac = i / planks;
      const px = bx0 + bw * frac;
      const archLift = Math.sin(frac * Math.PI) * 3.8;
      if (isDamaged && (i === 4 || i === 7)) {
        // Splintered broken plank gap showing dark river water underneath!
        ctx.fillStyle = 'rgba(12, 42, 58, 0.85)';
        ctx.beginPath();
        ctx.moveTo(px - 3.5, topY + 5 - archLift);
        ctx.lineTo(px + 4.5, topY + 7 - archLift);
        ctx.lineTo(px + 2.5, botY - 6 - archLift);
        ctx.lineTo(px - 4.0, botY - 9 - archLift);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#24140a';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(36, 22, 10, 0.56)';
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.moveTo(px, topY + 2 - archLift);
        ctx.lineTo(px, botY + 2 - archLift);
        ctx.stroke();
      }
    }

    // Charred blast scorches on damaged bridge deck
    if (isDamaged) {
      const scorchG = ctx.createRadialGradient(cx - 8, cy - 2, 2, cx - 8, cy - 2, 24);
      scorchG.addColorStop(0, 'rgba(18, 12, 10, 0.72)');
      scorchG.addColorStop(0.55, 'rgba(42, 24, 14, 0.42)');
      scorchG.addColorStop(1, 'rgba(20, 12, 8, 0)');
      ctx.fillStyle = scorchG;
      ctx.beginPath();
      ctx.ellipse(cx - 8, cy - 2, 24, 13, -0.15, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Worn chariot wheel tracks on intact timber deck
      ctx.strokeStyle = 'rgba(232, 202, 152, 0.24)';
      ctx.lineWidth = 2.2;
      for (const dy of [-6.5, 6.5]) {
        ctx.beginPath();
        ctx.moveTo(bx0 + 5, cy + dy);
        ctx.quadraticCurveTo(cx, cy + dy - 3.8, bx1 - 5, cy + dy);
        ctx.stroke();
      }
    }

    // 4. Red-lacquer & gilded bronze balustrades on North & South deck edges
    for (const isTop of [true, false]) {
      const baseY = isTop ? topY : botY;
      for (let i = 0; i <= 4; i++) {
        if (isDamaged && isTop && i === 2) continue; // Missing broken center post
        const frac = i / 4;
        const px = bx0 + 7 + (bw - 14) * frac;
        const lift = Math.sin(frac * Math.PI) * 3.8;
        ctx.fillStyle = '#7c1e1e';
        ctx.fillRect(px - 1.8, baseY - 7.5 - lift, 3.6, 9);
        ctx.fillStyle = '#f2c96c';
        ctx.beginPath();
        ctx.arc(px, baseY - 8 - lift, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Red-lacquer top rail + gold trim (snapped mid-span when damaged)
      const drawRail = (xA: number, xB: number, liftA: number, liftB: number) => {
        ctx.strokeStyle = '#681616';
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.moveTo(xA, baseY - 5.5 - liftA);
        ctx.lineTo(xB, baseY - 5.5 - liftB);
        ctx.stroke();
        ctx.strokeStyle = '#e5bc64';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(xA, baseY - 6.8 - liftA);
        ctx.lineTo(xB, baseY - 6.8 - liftB);
        ctx.stroke();
      };
      if (isDamaged && isTop) {
        drawRail(bx0 + 6, cx - 15, 0.2, 3.4);
        drawRail(cx + 15, bx1 - 6, 3.4, 0.2);
      } else {
        ctx.strokeStyle = '#681616';
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.moveTo(bx0 + 6, baseY - 5.5);
        ctx.quadraticCurveTo(cx, baseY - 11.2, bx1 - 6, baseY - 5.5);
        ctx.stroke();
        ctx.strokeStyle = '#e5bc64';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(bx0 + 6, baseY - 6.8);
        ctx.quadraticCurveTo(cx, baseY - 12.5, bx1 - 6, baseY - 6.8);
        ctx.stroke();
      }
    }

    // 5. Small fluttering Three Kingdoms crossing pennants on bridgehead posts
    if (!isDamaged) {
      for (const side of [-1, 1] as const) {
        const poleX = side < 0 ? bx0 + 8 : bx1 - 8;
        const poleBaseY = topY - 4;
        ctx.fillStyle = '#472c16';
        ctx.fillRect(poleX - 1.0, poleBaseY - 18, 2.0, 18);
        ctx.fillStyle = '#ffe082';
        ctx.beginPath();
        ctx.arc(poleX, poleBaseY - 18.5, 1.7, 0, Math.PI * 2);
        ctx.fill();
        drawFlutteringPennant(
          ctx,
          poleX + 0.8,
          poleBaseY - 17,
          13,
          6.5,
          1,
          time,
          seed + side * 3.1,
          cb ? '#1e6aa8' : '#b82428',
          cb ? '#38bdf8' : '#df4b32',
          '#ffe082'
        );
      }
    }

    // 6. Four warm red-lacquer corner bridgehead lanterns
    const lanternPulse = 0.72 + 0.28 * Math.sin(time * 7.2 + seed);
    const lanternPts = [
      { lx: bx0 + 6, ly: topY - 9, lit: true },
      { lx: bx1 - 6, ly: topY - 9, lit: !isDamaged },
      { lx: bx0 + 6, ly: botY - 9, lit: !isDamaged },
      { lx: bx1 - 6, ly: botY - 9, lit: true }
    ];
    for (const pt of lanternPts) {
      if (pt.lit) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const lg = ctx.createRadialGradient(pt.lx, pt.ly, 1, pt.lx, pt.ly, 9.5);
        lg.addColorStop(0, `rgba(255, 214, 118, ${0.58 * lanternPulse})`);
        lg.addColorStop(1, 'rgba(255, 128, 36, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(pt.lx, pt.ly, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = pt.lit ? (cb ? '#ffd43b' : '#d62e2e') : '#3b3330';
      ctx.strokeStyle = '#f5d27a';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(pt.lx, pt.ly, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    // --- VERTICAL BRIDGE ('v': North-South crossing across E-W tributary) ---
    const by0 = cy - halfSpan;
    const by1 = cy + halfSpan;
    const bh = by1 - by0;
    const leftX = cx - deckHalf;
    const rightX = cx + deckHalf;

    // 1. River shadow & flanking stone piers with water wakes
    ctx.fillStyle = 'rgba(6, 20, 28, 0.42)';
    ctx.beginPath();
    ctx.ellipse(cx + 4, cy + 4, deckHalf + 8, bh * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();

    for (const py of [by0 + 24, cy, by1 - 24]) {
      for (const side of [-1, 1] as const) {
        const px = side < 0 ? leftX - 5 : rightX - 1;
        ctx.fillStyle = '#5a5248';
        ctx.fillRect(px, py - 5, 6, 10);
        ctx.strokeStyle = 'rgba(210, 246, 255, 0.5)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(side < 0 ? leftX - 4 : rightX + 4, py + 3, 5.5 + wave * 0.3, 2.6, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 2. Sculpted stone bridgehead abutments at North & South riverbanks
    drawAbutment(-1, false);
    drawAbutment(1, false);

    // 3. Weathered timber plank deck running North-South
    const deckGrad = ctx.createLinearGradient(leftX, by0, rightX, by0);
    if (isDamaged) {
      deckGrad.addColorStop(0, '#5a3b20');
      deckGrad.addColorStop(0.5, '#7e5936');
      deckGrad.addColorStop(1, '#492e17');
    } else {
      deckGrad.addColorStop(0, '#78512c');
      deckGrad.addColorStop(0.45, '#ae7e4b');
      deckGrad.addColorStop(1, '#684523');
    }
    ctx.fillStyle = deckGrad;
    ctx.fillRect(leftX, by0 + 2, deckHalf * 2, bh - 4);

    // Horizontal cedar planks across vertical span
    const planks = 10;
    for (let i = 1; i < planks; i++) {
      const frac = i / planks;
      const py = by0 + 2 + (bh - 4) * frac;
      if (isDamaged && (i === 4 || i === 6)) {
        ctx.fillStyle = 'rgba(12, 42, 58, 0.85)';
        ctx.beginPath();
        ctx.moveTo(leftX + 5, py - 3.5);
        ctx.lineTo(rightX - 6, py - 2.0);
        ctx.lineTo(rightX - 9, py + 4.2);
        ctx.lineTo(leftX + 7, py + 3.0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#24140a';
        ctx.lineWidth = 1.0;
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(36, 22, 10, 0.56)';
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.moveTo(leftX, py);
        ctx.lineTo(rightX, py);
        ctx.stroke();
      }
    }

    if (isDamaged) {
      const scorchG = ctx.createRadialGradient(cx + 2, cy - 4, 2, cx + 2, cy - 4, 22);
      scorchG.addColorStop(0, 'rgba(18, 12, 10, 0.72)');
      scorchG.addColorStop(0.6, 'rgba(42, 24, 14, 0.42)');
      scorchG.addColorStop(1, 'rgba(20, 12, 8, 0)');
      ctx.fillStyle = scorchG;
      ctx.beginPath();
      ctx.ellipse(cx + 2, cy - 4, 15, 22, 0.15, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(232, 202, 152, 0.24)';
      ctx.lineWidth = 2.2;
      for (const dx of [-7, 7]) {
        ctx.beginPath();
        ctx.moveTo(cx + dx, by0 + 5);
        ctx.lineTo(cx + dx, by1 - 5);
        ctx.stroke();
      }
    }

    // 4. Left & Right red-lacquer + gold-capped timber balustrades
    for (const isLeft of [true, false]) {
      const rx = isLeft ? leftX : rightX;
      for (let i = 0; i <= 4; i++) {
        if (isDamaged && !isLeft && i === 2) continue;
        const py = by0 + 7 + (bh - 14) * (i / 4);
        ctx.fillStyle = '#7c1e1e';
        ctx.fillRect(rx - 2.0, py - 6.5, 4.0, 8.5);
        ctx.fillStyle = '#f2c96c';
        ctx.beginPath();
        ctx.arc(rx, py - 7, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#681616';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      if (isDamaged && !isLeft) {
        ctx.moveTo(rx, by0 + 6);
        ctx.lineTo(rx, cy - 12);
        ctx.moveTo(rx, cy + 12);
        ctx.lineTo(rx, by1 - 6);
      } else {
        ctx.moveTo(rx, by0 + 6);
        ctx.lineTo(rx, by1 - 6);
      }
      ctx.stroke();
      ctx.strokeStyle = '#e5bc64';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      if (isDamaged && !isLeft) {
        ctx.moveTo(rx - 0.8, by0 + 6);
        ctx.lineTo(rx - 0.8, cy - 12);
        ctx.moveTo(rx - 0.8, cy + 12);
        ctx.lineTo(rx - 0.8, by1 - 6);
      } else {
        ctx.moveTo(rx - 0.8, by0 + 6);
        ctx.lineTo(rx - 0.8, by1 - 6);
      }
      ctx.stroke();
    }

    // 5. Small crossing pennants at North abutment
    if (!isDamaged) {
      for (const side of [-1, 1] as const) {
        const poleX = side < 0 ? leftX + 2 : rightX - 2;
        const poleBaseY = by0 + 6;
        ctx.fillStyle = '#472c16';
        ctx.fillRect(poleX - 1.0, poleBaseY - 18, 2.0, 18);
        ctx.fillStyle = '#ffe082';
        ctx.beginPath();
        ctx.arc(poleX, poleBaseY - 18.5, 1.7, 0, Math.PI * 2);
        ctx.fill();
        drawFlutteringPennant(
          ctx,
          poleX + 0.8,
          poleBaseY - 17,
          12,
          6,
          1,
          time,
          seed + side * 2.7,
          cb ? '#1e6aa8' : '#b82428',
          cb ? '#38bdf8' : '#df4b32',
          '#ffe082'
        );
      }
    }

    // 6. Corner bridgehead lanterns
    const lanternPulse = 0.72 + 0.28 * Math.sin(time * 7.2 + seed);
    const lanternPts = [
      { lx: leftX, ly: by0 + 3, lit: true },
      { lx: rightX, ly: by0 + 3, lit: !isDamaged },
      { lx: leftX, ly: by1 - 3, lit: !isDamaged },
      { lx: rightX, ly: by1 - 3, lit: true }
    ];
    for (const pt of lanternPts) {
      if (pt.lit) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const lg = ctx.createRadialGradient(pt.lx, pt.ly, 1, pt.lx, pt.ly, 9);
        lg.addColorStop(0, `rgba(255, 214, 118, ${0.56 * lanternPulse})`);
        lg.addColorStop(1, 'rgba(255, 128, 36, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(pt.lx, pt.ly, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = pt.lit ? (cb ? '#ffd43b' : '#d62e2e') : '#3b3330';
      ctx.strokeStyle = '#f5d27a';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(pt.lx, pt.ly, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Rising dark smoke wisps + drifting embers when damaged!
  if (isDamaged) {
    ctx.save();
    for (let s = 0; s < 3; s++) {
      const sp = (time * 0.55 + s * 0.33 + seed * 0.01) % 1;
      const sx = cx + Math.sin(time * 2.1 + s * 2.4 + seed) * 14 + (s - 1) * 12;
      const sy = cy - 4 - sp * 34;
      const sr = 5.5 + sp * 9.5;
      const sa = Math.sin(sp * Math.PI) * 0.48;
      const sg = ctx.createRadialGradient(sx, sy, 1, sx, sy, sr);
      sg.addColorStop(0, `rgba(34, 30, 28, ${sa})`);
      sg.addColorStop(0.6, `rgba(58, 50, 46, ${sa * 0.52})`);
      sg.addColorStop(1, 'rgba(40, 36, 34, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let em = 0; em < 2; em++) {
      const ep = (time * 1.15 + em * 0.47 + seed * 0.03) % 1;
      const ex = cx + Math.cos(time * 4.5 + em * 3.1) * 15;
      const ey = cy - 2 - ep * 28;
      ctx.fillStyle = `rgba(255, 162, 54, ${Math.sin(ep * Math.PI) * 0.85})`;
      ctx.beginPath();
      ctx.arc(ex, ey, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Structural impact flash overlay when taking damage
  if (hitFlash > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255, 224, 152, ${hitFlash * 0.42})`;
    const fw = isVert ? deckHalf * 2 + 4 : halfSpan * 2;
    const fh = isVert ? halfSpan * 2 : deckHalf * 2 + 4;
    ctx.beginPath();
    ctx.roundRect(cx - fw * 0.5, cy - fh * 0.5, fw, fh, 5);
    ctx.fill();
    ctx.restore();
  }

  // Live HP Bar (shown whenever damaged or selected)
  if (hpRatio < 0.995 || isSelected) {
    const barW = 54;
    const barH = 5.5;
    const barX = cx - barW * 0.5;
    const barY = cy - (isVert ? halfSpan + 11 : deckHalf + 18);
    ctx.fillStyle = 'rgba(10, 8, 6, 0.86)';
    ctx.beginPath();
    ctx.roundRect(barX - 1, barY - 1, barW + 2, barH + 2, 2.5);
    ctx.fill();
    ctx.fillStyle =
      hpRatio > 0.65
        ? cb
          ? '#38bdf8'
          : '#56e38f'
        : hpRatio > 0.32
        ? '#f6b73c'
        : cb
        ? '#ff922b'
        : '#ff4b55';
    ctx.fillRect(barX, barY, barW * hpRatio, barH);
    ctx.strokeStyle = 'rgba(246, 212, 134, 0.62)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(barX - 0.5, barY - 0.5, barW + 1, barH + 1);
  }

  // Subtle historical bridge nameplate plaque
  const bridgeLabel = isEn ? bridge.nameEn : bridge.nameZh;
  const tagY = cy + (isVert ? halfSpan + 11 : deckHalf + 16);
  ctx.save();
  ctx.font = 'bold 9px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(bridgeLabel).width + 10;
  ctx.fillStyle = isDamaged ? 'rgba(42, 16, 12, 0.84)' : 'rgba(16, 12, 9, 0.72)';
  ctx.beginPath();
  ctx.roundRect(cx - tw * 0.5, tagY - 6.5, tw, 13, 4);
  ctx.fill();
  ctx.strokeStyle = isDamaged ? 'rgba(255, 148, 72, 0.72)' : 'rgba(240, 206, 132, 0.44)';
  ctx.lineWidth = 0.85;
  ctx.stroke();
  ctx.fillStyle = isDamaged ? '#ffd7a6' : '#f6e4ba';
  ctx.fillText(bridgeLabel, cx, tagY + 0.4);
  ctx.textBaseline = 'alphabetic';
  ctx.restore();

  ctx.restore();
}

/**
 * Renders an articulated Ancient Chinese Flying War Kite (`天工火鸢` player / `敌营火鸢` enemy):
 * - Grounded elevated altitude shadow `altitude` px (`52px` default) beneath the soaring airframe
 * - Articulated flapping bamboo-and-silk war wings (depth-layered far & near wings)
 * - Swinging glowing Kongming fire-lantern (`孔明火灯`) + slung incendiary fire-bombs + trailing sparks
 * - Cleanly mirrored left (`facing = -1`) & right (`facing = +1`) with selection tether & HP bar
 */
export function drawSkyKiteSprite(
  ctx: CanvasRenderingContext2D,
  unit: AllyUnit | EnemyInstance,
  side: 'player' | 'enemy',
  time: number,
  options?: SkyKiteRenderOptions
): void {
  const isPlayer = side === 'player';
  const cb = options?.colorblindMode ?? activeColorblindMode;
  const drawShadow = options?.drawShadow !== false;
  const drawBody = options?.drawBody !== false;
  const isSelected = Boolean(options?.isSelected);

  const altitude = typeof unit.altitude === 'number' && unit.altitude > 0 ? unit.altitude : 52;
  const footY = unit.y + 18;
  const cmdTargetX = isPlayer ? (unit as AllyUnit).cmdTargetX : (unit as EnemyInstance).patrolTargetX;
  const explicitFacing = options?.facing ?? (unit as { facing?: 1 | -1 }).facing;
  const facing = resolveUnitFacing(
    unit.uid + (isPlayer ? 920000 : 1840000),
    unit.x,
    time,
    explicitFacing,
    cmdTargetX,
    isPlayer ? 1 : -1
  );

  // Smooth soaring thermal hover & articulated wing-beat phase
  const flapSpeed = 5.4 + ((unit.uid % 5) * 0.22);
  const flapPhase = time * flapSpeed + unit.uid * 1.37;
  const wingBeat = Math.sin(flapPhase);
  const hoverBob = Math.sin(time * 2.8 + unit.uid * 0.91) * 3.8 - wingBeat * 1.4;
  const airY = footY - altitude + hoverBob;

  // Bomb-drop recoil pitch when attacking (`attackAnim > 0`)
  const atkAnim = Math.max(0, Math.min(1, unit.attackAnim ?? 0));
  const dropFlare = atkAnim > 0.05 ? Math.sin(atkAnim * Math.PI) : 0;
  const pitchRad = (wingBeat * 0.06 - dropFlare * 0.14);

  // ==================== 1. GROUNDED ELEVATED ALTITUDE SHADOW & SELECTION RING ====================
  if (drawShadow) {
    ctx.save();
    const shadowScale = 1.0 - (hoverBob / 56) * 0.14;
    const sRx = (24 + wingBeat * 2.5) * shadowScale;
    const sRy = 7.8 * shadowScale;

    // Soft translucent hawk-kite wing shadow projected onto ground/water `altitude` px below
    ctx.save();
    ctx.translate(unit.x, footY);
    ctx.scale(facing, 1);
    const shGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, sRx * 1.15);
    shGrad.addColorStop(0, 'rgba(6, 12, 16, 0.34)');
    shGrad.addColorStop(0.65, 'rgba(6, 12, 16, 0.18)');
    shGrad.addColorStop(1, 'rgba(6, 12, 16, 0)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.moveTo(sRx * 0.85, 0);
    ctx.quadraticCurveTo(sRx * 0.15, -sRy * 1.45, -sRx * 0.72, -sRy * 0.45);
    ctx.lineTo(-sRx * 0.95, 0);
    ctx.lineTo(-sRx * 0.72, sRy * 0.45);
    ctx.quadraticCurveTo(sRx * 0.15, sRy * 1.45, sRx * 0.85, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Ground RTS selection ring + subtle vertical altitude sightline when selected
    if (isSelected) {
      drawUnifiedSelectionRing(ctx, unit.x, footY, 27, 9.8, time, unit.uid);
      if (isPlayer) {
        drawUnitOrderMicroCue(ctx, unit.x, footY, (unit as AllyUnit).cmdMode, time, unit.uid, false);
      }
      ctx.save();
      ctx.strokeStyle = cb ? 'rgba(56, 189, 248, 0.42)' : 'rgba(92, 232, 255, 0.42)';
      ctx.lineWidth = 1.15;
      ctx.setLineDash([3.5, 4]);
      ctx.beginPath();
      ctx.moveTo(unit.x, footY - 4);
      ctx.lineTo(unit.x, airY + 14);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    ctx.restore();
  }

  if (!drawBody) return;

  // ==================== 2. ELEVATED SOARING WAR KITE AIRFRAME ====================
  // Palette tokens
  const wingBase = isPlayer
    ? cb
      ? '#165a8a'
      : '#166b52'
    : cb
    ? '#4a2614'
    : '#2a131b';
  const wingMid = isPlayer
    ? cb
      ? '#2b95d6'
      : '#28a97e'
    : cb
    ? '#b85016'
    : '#7c1724';
  const wingHighlight = isPlayer
    ? cb
      ? '#7dd3fc'
      : '#8cf0c8'
    : cb
    ? '#ff922b'
    : '#d62c3a';
  const ribGold = isPlayer ? '#f2cc6c' : cb ? '#ffb86c' : '#8e8494';
  const sparDark = isPlayer ? '#5c3c1b' : '#261e26';
  const lanternCore = isPlayer ? '#fff6c8' : cb ? '#ffe599' : '#ffd2b8';
  const lanternOuter = isPlayer ? '#ffae38' : cb ? '#ff7b24' : '#ff2e3b';

  ctx.save();
  ctx.translate(unit.x, airY);

  // Subtle trailing slipstream sparks & smoke wisps in world-aligned tail wake
  ctx.save();
  for (let i = 0; i < 4; i++) {
    const sp = (time * 2.2 + i * 0.25 + unit.uid * 0.19) % 1;
    const sx = -facing * (16 + sp * 36);
    const sy = 5 + Math.sin(time * 8 + i * 2.1 + unit.uid) * 4.5 + sp * 5;
    const sa = Math.sin(sp * Math.PI) * (isPlayer ? 0.82 : 0.78);
    if (!isPlayer && i % 2 === 1) {
      ctx.fillStyle = `rgba(38, 28, 32, ${sa * 0.45})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 3.2 + sp * 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = isPlayer
        ? `rgba(255, 206, 98, ${sa})`
        : cb
        ? `rgba(255, 148, 48, ${sa})`
        : `rgba(255, 82, 68, ${sa})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.0 * (1 - sp * 0.45), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  ctx.restore();

  // Mirror entire kite airframe cleanly by `facing` (`+X` = forward nose, `-X` = tail!)
  ctx.save();
  ctx.scale(facing, 1);
  ctx.rotate(pitchRad);

  // 2a. FAR ARTICULATED SILK WAR WING (depth-layered behind fuselage, slightly shaded)
  const farTipY = -20 - wingBeat * 9.5;
  const farTipX = -3 - wingBeat * 3.5;
  ctx.save();
  const farGrad = ctx.createLinearGradient(12, -2, farTipX - 10, farTipY);
  farGrad.addColorStop(0, wingBase);
  farGrad.addColorStop(0.65, wingMid);
  farGrad.addColorStop(1, wingHighlight);
  ctx.fillStyle = farGrad;
  ctx.globalAlpha = 0.88;
  ctx.beginPath();
  ctx.moveTo(14, -2);
  ctx.quadraticCurveTo(8, farTipY * 0.55 - 3, farTipX + 2, farTipY);
  ctx.lineTo(farTipX - 14, farTipY + 5);
  ctx.quadraticCurveTo(-8, farTipY * 0.45 + 4, -12, -1);
  ctx.closePath();
  ctx.fill();

  // Far wing bamboo structural spars
  ctx.strokeStyle = sparDark;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(10, -2);
  ctx.lineTo(farTipX + 1, farTipY);
  ctx.moveTo(2, -1.5);
  ctx.lineTo(farTipX - 6, farTipY + 2.5);
  ctx.moveTo(-6, -1);
  ctx.lineTo(farTipX - 13, farTipY + 5);
  ctx.stroke();
  ctx.restore();

  // 2b. TWIN FLUTTERING SILK TAIL STREAMERS (`锦缎尾带`)
  for (const sIdx of [0, 1]) {
    const syBase = sIdx === 0 ? -2.2 : 2.2;
    const wave1 = Math.sin(time * 11 + unit.uid + sIdx * 1.8) * 3.8;
    const wave2 = Math.sin(time * 11 + unit.uid + sIdx * 1.8 - 1.3) * 5.6;
    ctx.strokeStyle = sIdx === 0 ? wingHighlight : ribGold;
    ctx.lineWidth = sIdx === 0 ? 2.1 : 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-17, syBase);
    ctx.quadraticCurveTo(-27, syBase + wave1, -38, syBase + wave2);
    ctx.stroke();
  }

  // 2c. SWINGING KONGMING FIRE-LANTERN (`孔明火灯`) SUSPENDED ON BRONZE CHAINS
  const lanternSwing = Math.sin(time * 4.4 + unit.uid) * 2.2 - 2.5;
  const lx = -1 + lanternSwing * 0.45;
  const ly = 13.5;

  // Additive warm/crimson lantern bloom halo (zero ctx.filter!)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glowR = 16 + Math.sin(time * 13 + unit.uid) * 2.2 + dropFlare * 7;
  const lg = ctx.createRadialGradient(lx, ly, 1.5, lx, ly, glowR);
  lg.addColorStop(0, isPlayer ? 'rgba(255, 248, 198, 0.85)' : 'rgba(255, 212, 168, 0.82)');
  lg.addColorStop(0.45, isPlayer ? 'rgba(255, 168, 52, 0.48)' : 'rgba(255, 58, 52, 0.54)');
  lg.addColorStop(1, 'rgba(255, 60, 20, 0)');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.arc(lx, ly, glowR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Twin bronze suspension chains
  ctx.strokeStyle = ribGold;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-4, 3);
  ctx.lineTo(lx - 2.5, ly - 4.5);
  ctx.moveTo(4, 3);
  ctx.lineTo(lx + 2.5, ly - 4.5);
  ctx.stroke();

  // Sculpted paper-and-bronze Kongming lantern cylinder
  const lBodyGrad = ctx.createRadialGradient(lx, ly, 1, lx, ly, 6.5);
  lBodyGrad.addColorStop(0, lanternCore);
  lBodyGrad.addColorStop(0.65, lanternOuter);
  lBodyGrad.addColorStop(1, isPlayer ? '#b84c14' : '#7a0a16');
  ctx.fillStyle = lBodyGrad;
  ctx.beginPath();
  ctx.roundRect(lx - 4.4, ly - 5.2, 8.8, 10.4, 3.2);
  ctx.fill();
  ctx.strokeStyle = ribGold;
  ctx.lineWidth = 1.0;
  ctx.stroke();
  // Top & bottom lantern rim caps
  ctx.fillStyle = sparDark;
  ctx.fillRect(lx - 3.6, ly - 6.0, 7.2, 1.5);
  ctx.fillRect(lx - 3.2, ly + 4.7, 6.4, 1.5);

  // 2d. SLUNG INCENDIARY FIRE-BOMBS (`火药霹雳弹`) UNDER FUSELAGE
  for (const bx of [-9.5, 7.5]) {
    const by = 6.2 + (dropFlare > 0.2 ? dropFlare * 2.5 : 0);
    // Rope sling
    ctx.strokeStyle = '#c89b52';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(bx, 1.5);
    ctx.lineTo(bx, by - 3.0);
    ctx.stroke();
    // Cast-iron fire-bomb sphere
    ctx.fillStyle = '#242024';
    ctx.beginPath();
    ctx.arc(bx, by, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isPlayer ? '#e8bc58' : '#c93838';
    ctx.lineWidth = 0.85;
    ctx.stroke();
    // Sizzling fuse spark
    const fuseGlow = 0.65 + 0.35 * Math.sin(time * 22 + bx + unit.uid);
    ctx.fillStyle = `rgba(255, 224, 102, ${fuseGlow})`;
    ctx.beginPath();
    ctx.arc(bx - 2.6, by - 2.6, 1.6 + dropFlare * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2e. LACQUERED BAMBOO / IRON HAWK FUSELAGE & SWALLOWTAIL RUDDER
  // Swept swallowtail rudder feathers
  ctx.fillStyle = wingBase;
  ctx.beginPath();
  ctx.moveTo(-12, 0);
  ctx.lineTo(-24, -6.5);
  ctx.lineTo(-19, 0);
  ctx.lineTo(-24, 6.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = ribGold;
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // Main wooden-ribbed war kite fuselage body
  const hullGrad = ctx.createLinearGradient(-15, -4, 21, 4);
  hullGrad.addColorStop(0, sparDark);
  hullGrad.addColorStop(0.55, isPlayer ? '#8a5d2c' : '#3a242c');
  hullGrad.addColorStop(1, ribGold);
  ctx.fillStyle = hullGrad;
  ctx.beginPath();
  ctx.moveTo(22, -0.5); // Carved hawk-beak gilded prow
  ctx.quadraticCurveTo(14, -5.2, -13, -3.6);
  ctx.lineTo(-17, 0);
  ctx.lineTo(-13, 3.8);
  ctx.quadraticCurveTo(14, 5.0, 22, -0.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#18100c';
  ctx.lineWidth = 1.05;
  ctx.stroke();

  // Fierce painted hawk eye / bronze emblem on prow
  ctx.fillStyle = isPlayer ? '#fff2a8' : '#ff464e';
  ctx.beginPath();
  ctx.arc(14.5, -1.2, 1.75, 0, Math.PI * 2);
  ctx.fill();

  // 2f. NEAR ARTICULATED SILK WAR WING (foreground hero wing with full bamboo-ribbed feather scallops!)
  const nearTipY = 17 + wingBeat * 11.5;
  const nearTipX = -5 - wingBeat * 3.2;
  const nearGrad = ctx.createLinearGradient(14, -1, nearTipX - 10, nearTipY);
  nearGrad.addColorStop(0, wingHighlight);
  nearGrad.addColorStop(0.45, wingMid);
  nearGrad.addColorStop(1, wingBase);
  ctx.fillStyle = nearGrad;
  ctx.beginPath();
  ctx.moveTo(15, 0.5);
  ctx.quadraticCurveTo(10, nearTipY * 0.5 + 3, nearTipX + 4, nearTipY);
  // Scalloped serrated hawk-wing trailing edge
  ctx.lineTo(nearTipX - 4, nearTipY - 2.2);
  ctx.lineTo(nearTipX - 10, nearTipY + 1.5);
  ctx.lineTo(nearTipX - 16, nearTipY - 3.8);
  ctx.quadraticCurveTo(-8, nearTipY * 0.4, -12, 1.5);
  ctx.closePath();
  ctx.fill();

  // Gilded / iron leading-edge spar & radiating bamboo wing ribs
  ctx.strokeStyle = ribGold;
  ctx.lineWidth = 1.65;
  ctx.beginPath();
  ctx.moveTo(15, 0.5);
  ctx.quadraticCurveTo(10, nearTipY * 0.5 + 3, nearTipX + 4, nearTipY);
  ctx.stroke();

  ctx.strokeStyle = sparDark;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(8, 1);
  ctx.lineTo(nearTipX - 3, nearTipY - 2);
  ctx.moveTo(1, 1);
  ctx.lineTo(nearTipX - 10, nearTipY + 0.8);
  ctx.moveTo(-6, 1.2);
  ctx.lineTo(nearTipX - 15, nearTipY - 3.5);
  ctx.stroke();

  // Decorative silk medallion / war crest painted on near wing
  ctx.strokeStyle = isPlayer ? 'rgba(255, 240, 178, 0.72)' : 'rgba(255, 114, 96, 0.68)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(0, nearTipY * 0.42, 3.6, 0, Math.PI * 2);
  ctx.stroke();

  // Hit flash silhouette pulse
  if (unit.hitFlash > 0.02) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255, 248, 224, ${Math.min(0.75, unit.hitFlash * 0.85)})`;
    ctx.beginPath();
    ctx.ellipse(2, 0, 22, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore(); // end facing + pitch transform

  // Crisp elevated tactical corner ticks when selected
  if (isSelected) {
    ctx.save();
    ctx.strokeStyle = cb ? '#7dd3fc' : '#8ef6ff';
    ctx.lineWidth = 1.5;
    const rx = 26;
    const ry = 18;
    for (const [sx, sy] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1]
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(sx * (rx - 6), sy * ry);
      ctx.lineTo(sx * rx, sy * ry);
      ctx.lineTo(sx * rx, sy * (ry - 5));
      ctx.stroke();
    }
    ctx.restore();
  }

  // Crisp HP Bar floating cleanly above the soaring kite
  if (unit.hp < unit.maxHp) {
    const barW = 36;
    const barH = 4.5;
    const barX = -barW * 0.5;
    const barY = -30;
    const ratio = Math.max(0, Math.min(1, unit.hp / Math.max(1, unit.maxHp)));
    ctx.fillStyle = 'rgba(0, 0, 0, 0.84)';
    ctx.fillRect(barX - 0.5, barY - 0.5, barW + 1, barH + 1);
    ctx.fillStyle = isPlayer
      ? cb
        ? '#38bdf8'
        : '#5ce8ff'
      : cb
      ? '#ff922b'
      : '#ff525e';
    ctx.fillRect(barX, barY, barW * ratio, barH);
  }

  // Subtle aerial role badge (`🦅`) on healthy full-HP player kites when selected or enemy kites for instant clarity
  if (isSelected || !isPlayer) {
    const tagY = unit.hp < unit.maxHp ? -38 : -30;
    ctx.font = 'bold 9px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const badgeText = isPlayer ? '🦅 火鸢' : '🦅 敌鸢';
    const bw = ctx.measureText(badgeText).width + 8;
    ctx.fillStyle = isPlayer ? 'rgba(8, 34, 42, 0.82)' : 'rgba(42, 10, 14, 0.84)';
    ctx.beginPath();
    ctx.roundRect(-bw * 0.5, tagY - 6, bw, 12, 4);
    ctx.fill();
    ctx.strokeStyle = isPlayer ? (cb ? '#38bdf8' : '#5ce8ff') : cb ? '#ff922b' : '#ff6b6b';
    ctx.lineWidth = 0.85;
    ctx.stroke();
    ctx.fillStyle = isPlayer ? '#d2f8ff' : '#ffd8d6';
    ctx.fillText(badgeText, 0, tagY + 0.4);
    ctx.textBaseline = 'alphabetic';
  }

  // Enemy status pips (fire/water/lightning/armorBreak) cleanly above enemy sky-kite
  if (!isPlayer) {
    const e = unit as EnemyInstance;
    const activeStatuses: Array<{ color: string }> = [];
    if (e.statuses?.fire > 0) activeStatuses.push({ color: '#ff7b29' });
    if (e.statuses?.water > 0) activeStatuses.push({ color: '#45c8ff' });
    if (e.statuses?.lightning > 0) activeStatuses.push({ color: '#b87dff' });
    if (e.statuses?.armorBreak > 0) activeStatuses.push({ color: '#ffd166' });
    if (activeStatuses.length > 0) {
      const startX = -((activeStatuses.length - 1) * 7) * 0.5;
      activeStatuses.forEach((st, idx) => {
        ctx.fillStyle = st.color;
        ctx.strokeStyle = '#140c08';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(startX + idx * 7, -23, 2.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    }
  }

  ctx.restore();
}
