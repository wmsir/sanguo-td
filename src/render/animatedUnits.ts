import { platformEnv } from '../platform/env';
import { AssetKey, assets } from './assets';

// ---------------------------------------------------------------------------
// Per-UID Attack Swing & Distance-Coupled Stride State Tracker
// ---------------------------------------------------------------------------

interface UnitAnimState {
  lastX: number;
  lastY: number;
  lastTime: number;
  smoothSpeed: number;
  stridePhase: number;
  moveAmp: number;
  lastTimer: number;
  swingStartTime: number;
  swingDuration: number;
}

const unitStateMap = new Map<number, UnitAnimState>();
let lastUnitPruneTime = 0;

export function clearAnimatedUnitCache(): void {
  unitStateMap.clear();
}

export interface UnitSampledMotion {
  stridePhase: number;
  moveAmp: number;
  smoothSpeed: number;
  /** 0..1 progress through active 3-stage attack animation, or -1 if not attacking */
  swingProgress: number;
  /** Distance-coupled wheel rotation angle (radians): moving left rolls counter-clockwise */
  wheelAngle: number;
}

/**
 * Samples walking gait, wheel roll angle, and 3-stage attack swing progress (`0..1` or `-1`).
 * Automatically supports BOTH explicit `attackAnim > 0` from GameEngine AND automatic
 * upward-reset edge-detection on `attackTimer` / `actionTimer` so attacks animate reliably
 * even if a unit relies solely on its attack cooldown timer.
 */
export function sampleUnitMotion(
  uid: number,
  x: number,
  y: number,
  time: number,
  timer: number,
  attackAnim: number | undefined,
  explicitMoving: boolean | undefined,
  isStunned: boolean,
  strideScale = 0.24,
  swingDuration = 0.42,
  wheelRadius = 11
): UnitSampledMotion {
  let st = unitStateMap.get(uid);
  if (!st) {
    st = {
      lastX: x,
      lastY: y,
      lastTime: time,
      smoothSpeed: explicitMoving === false ? 0 : 40,
      stridePhase: (uid * 1.91) % (Math.PI * 2),
      moveAmp: explicitMoving === false ? 0 : 1,
      lastTimer: timer,
      swingStartTime: -999,
      swingDuration
    };
    unitStateMap.set(uid, st);
  } else {
    const rawDt = time - st.lastTime;
    if (rawDt > 0.0001) {
      if (rawDt > 0.35) {
        // Resumed from pause / tab switch
        st.lastX = x;
        st.lastY = y;
        st.lastTime = time;
        st.lastTimer = timer;
      } else {
        const dt = Math.min(0.06, rawDt);
        const dx = x - st.lastX;
        const dy = y - st.lastY;
        const dist = Math.hypot(dx, dy);
        const instSpeed = dist / dt;
        st.smoothSpeed += (instSpeed - st.smoothSpeed) * Math.min(1, dt * 12);

        const moving =
          !isStunned &&
          (explicitMoving !== undefined ? explicitMoving : st.smoothSpeed > 5.5 || dist > 0.25);
        const targetAmp = moving ? 1 : 0;
        st.moveAmp += (targetAmp - st.moveAmp) * Math.min(1, dt * 11);

        if (moving) {
          // Couple stride phase to actual travel distance + baseline rhythmic cadence
          st.stridePhase += dist * strideScale + dt * 3.8;
        }

        // Only infer attack triggers from timer edge-jumps when caller does NOT provide explicit `attackAnim`.
        // When `attackAnim !== undefined`, GameEngine is the single source of truth so idle units NEVER wave weapons!
        if (attackAnim === undefined && !isStunned && timer > st.lastTimer + 0.14) {
          st.swingStartTime = time;
          st.swingDuration = swingDuration;
        }

        st.lastX = x;
        st.lastY = y;
        st.lastTime = time;
        st.lastTimer = timer;
      }
    }

    if (unitStateMap.size > 320 && time - lastUnitPruneTime > 5) {
      lastUnitPruneTime = time;
      for (const [k, v] of unitStateMap) {
        if (time - v.lastTime > 8) unitStateMap.delete(k);
      }
    }
  }

  let swingProgress = -1;
  if (!isStunned) {
    if (attackAnim !== undefined) {
      if (attackAnim > 0) {
        swingProgress = Math.max(0, Math.min(1, 1 - attackAnim / swingDuration));
      }
    } else {
      const elapsed = time - st.swingStartTime;
      if (elapsed >= 0 && elapsed <= st.swingDuration) {
        swingProgress = elapsed / st.swingDuration;
      }
    }
  }

  // True rolling physics: moving right (+x) rotates clockwise (+angle); moving left (-x) counter-clockwise (-angle)
  const wheelAngle = x / Math.max(4, wheelRadius);

  return {
    stridePhase: st.stridePhase,
    moveAmp: st.moveAmp,
    smoothSpeed: st.smoothSpeed,
    swingProgress,
    wheelAngle
  };
}

// ---------------------------------------------------------------------------
// Offscreen Torso & Chassis Cutout Cache (SINGLE gradient + SINGLE fillRect!)
// ---------------------------------------------------------------------------

const cutoutCache = new WeakMap<HTMLImageElement, Map<string, HTMLCanvasElement>>();

/**
 * Masks off the static lower legs of a humanoid sprite with a single full-height
 * `destination-in` gradient (zero double-fillRect erasure bugs!).
 */
function getTorsoCutout(
  img: HTMLImageElement,
  fadeStart: number,
  fadeEnd: number
): HTMLCanvasElement | null {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (w <= 0 || h <= 0) return null;

  let map = cutoutCache.get(img);
  if (!map) {
    map = new Map();
    cutoutCache.set(img, map);
  }
  const key = `${fadeStart.toFixed(3)}_${fadeEnd.toFixed(3)}`;
  const hit = map.get(key);
  if (hit) return hit;

  const canvas = platformEnv.canvas.createOffscreenCanvas(w, h);
  if (!canvas) return null;
  const cctx = canvas.getContext('2d');
  if (!cctx) return null;

  cctx.drawImage(img, 0, 0, w, h);
  cctx.globalCompositeOperation = 'destination-in';

  const s0 = Math.max(0, Math.min(0.98, fadeStart));
  const s1 = Math.max(s0 + 0.005, Math.min(1, fadeEnd));
  const mid = s0 + (s1 - s0) * 0.55;

  const grad = cctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(s0, 'rgba(255,255,255,1)');
  grad.addColorStop(mid, 'rgba(255,255,255,0.68)');
  grad.addColorStop(s1, 'rgba(255,255,255,0)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');

  cctx.fillStyle = grad;
  cctx.fillRect(0, 0, w, h);

  map.set(key, canvas);
  return canvas;
}

/**
 * Masks out static wheel circles on `enemy_ram.png` so our live rotating 2.5D spoked
 * siege wheels spin cleanly without static wheel spokes bleeding through behind them.
 */
function getRamChassisCutout(img: HTMLImageElement): HTMLCanvasElement | null {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (w <= 0 || h <= 0) return null;

  let map = cutoutCache.get(img);
  if (!map) {
    map = new Map();
    cutoutCache.set(img, map);
  }
  const hit = map.get('ram_chassis');
  if (hit) return hit;

  const canvas = platformEnv.canvas.createOffscreenCanvas(w, h);
  if (!canvas) return null;
  const cctx = canvas.getContext('2d');
  if (!cctx) return null;

  cctx.drawImage(img, 0, 0, w, h);

  // Softly punch out the 3 visible static wheel disks + protruding ram head so live animated parts shine cleanly
  cctx.save();
  cctx.globalCompositeOperation = 'destination-out';
  const staticWheels = [
    { ux: 0.22, uy: 0.785, rx: 0.115, ry: 0.135 },
    { ux: 0.655, uy: 0.825, rx: 0.12, ry: 0.165 },
    { ux: 0.915, uy: 0.745, rx: 0.105, ry: 0.155 }
  ];
  for (const wh of staticWheels) {
    cctx.beginPath();
    cctx.ellipse(wh.ux * w, wh.uy * h, wh.rx * w, wh.ry * h, 0, 0, Math.PI * 2);
    cctx.fill();
  }
  // Punch out protruding static dragon ram head on far left so animated ramming beam has zero double-head ghosting
  cctx.beginPath();
  cctx.roundRect(0, h * 0.50, w * 0.235, h * 0.27, 8);
  cctx.fill();
  cctx.restore();

  map.set('ram_chassis', canvas);
  return canvas;
}

// ---------------------------------------------------------------------------
// Shaded Anatomical Leg & Armored Boot Primitives (NO cartoon outlines)
// ---------------------------------------------------------------------------

export interface LegArmorPalette {
  thighLit: string;
  thighMid: string;
  thighDark: string;
  greaveLit: string;
  greaveMid: string;
  greaveDark: string;
  kneeAccent: string;
  bootLit: string;
  bootDark: string;
}

function drawTaperedSegment(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  r0: number,
  r1: number,
  lit: string,
  mid: string,
  dark: string
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  if (len < 0.05) return;
  const nx = dy / len;
  const ny = -dx / len;
  const mx = (x0 + x1) * 0.5;
  const my = (y0 + y1) * 0.5;
  const rm = (r0 + r1) * 0.5;

  const grad = ctx.createLinearGradient(mx + nx * rm, my + ny * rm, mx - nx * rm, my - ny * rm);
  grad.addColorStop(0, lit);
  grad.addColorStop(0.5, mid);
  grad.addColorStop(1, dark);

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x0 + nx * r0, y0 + ny * r0);
  ctx.lineTo(x1 + nx * r1, y1 + ny * r1);
  ctx.quadraticCurveTo(x1 + (dx / len) * r1 * 0.75, y1 + (dy / len) * r1 * 0.75, x1 - nx * r1, y1 - ny * r1);
  ctx.lineTo(x0 - nx * r0, y0 - ny * r0);
  ctx.quadraticCurveTo(x0 - (dx / len) * r0 * 0.75, y0 - (dy / len) * r0 * 0.75, x0 + nx * r0, y0 + ny * r0);
  ctx.closePath();
  ctx.fill();
}

/**
 * Draws one articulated armored humanoid leg (thigh + knee poleyn + armored greave + war boot)
 * in unit-local space where `+x` is forward and `y = 0` is ground level.
 */
function drawArmoredLeg(
  ctx: CanvasRenderingContext2D,
  hipX: number,
  hipY: number,
  legLen: number,
  phase: number,
  moveAmp: number,
  combatLunge: number,
  pal: LegArmorPalette,
  isFar: boolean,
  thickness = 1.0
): { footX: number; footY: number } {
  const L1 = legLen * 0.52;
  const L2 = legLen * 0.48;

  // When marching: natural counter-phase high-knee walk stride; when fighting: planted wide combat lunge
  const sinP = Math.sin(phase);
  const lift = Math.max(0, Math.cos(phase - 0.15));

  const idleSpread = isFar ? -0.24 : 0.22;
  const lungeShift = isFar ? -combatLunge * 0.28 : combatLunge * 0.34;
  const marchHip = sinP * 0.58 * moveAmp;
  const hipAngle = idleSpread * (1 - moveAmp * 0.85) + marchHip + lungeShift;

  // Knee only bends BACKWARD (negative relative to thigh in +x forward space)
  const marchKnee = (0.12 + 0.78 * Math.pow(lift, 1.15)) * moveAmp;
  const idleKnee = isFar ? 0.18 : 0.12;
  const shinAngle = hipAngle - (idleKnee * (1 - moveAmp) + marchKnee);

  const kneeX = hipX + Math.sin(hipAngle) * L1;
  const kneeY = hipY + Math.cos(hipAngle) * L1;
  const ankleX = kneeX + Math.sin(shinAngle) * L2;
  const ankleY = Math.min(-1.6, kneeY + Math.cos(shinAngle) * L2);

  ctx.save();

  // 1. Armored thigh (far leg uses darkened palette directly for fast, portable 2.5D depth)
  drawTaperedSegment(
    ctx,
    hipX,
    hipY,
    kneeX,
    kneeY,
    3.9 * thickness,
    2.9 * thickness,
    isFar ? pal.thighMid : pal.thighLit,
    isFar ? pal.thighDark : pal.thighMid,
    pal.thighDark
  );

  // 2. Armored shin greave
  drawTaperedSegment(
    ctx,
    kneeX,
    kneeY,
    ankleX,
    ankleY,
    2.9 * thickness,
    2.1 * thickness,
    isFar ? pal.greaveMid : pal.greaveLit,
    isFar ? pal.greaveDark : pal.greaveMid,
    pal.greaveDark
  );

  // 3. Sculpted knee guard roundel (poleyn)
  ctx.fillStyle = isFar ? pal.greaveDark : pal.kneeAccent;
  ctx.beginPath();
  ctx.arc(kneeX + 0.6 * thickness, kneeY, 2.55 * thickness, 0, Math.PI * 2);
  ctx.fill();

  // 4. Sculpted leather/iron war boot planted or angled on toe-off
  const bootTilt = Math.max(-0.28, Math.min(0.32, shinAngle * 0.42));
  ctx.save();
  ctx.translate(ankleX, ankleY + 0.8);
  ctx.rotate(bootTilt);
  const bg = ctx.createLinearGradient(-3 * thickness, -2 * thickness, 5 * thickness, 2.5 * thickness);
  bg.addColorStop(0, isFar ? pal.bootDark : pal.bootLit);
  bg.addColorStop(1, pal.bootDark);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(-2.6 * thickness, -1.6 * thickness);
  ctx.lineTo(2.4 * thickness, -1.3 * thickness);
  ctx.quadraticCurveTo(5.6 * thickness, -0.4 * thickness, 5.4 * thickness, 1.8 * thickness);
  ctx.lineTo(-2.8 * thickness, 1.8 * thickness);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.restore();

  return { footX: ankleX, footY: ankleY + 2 };
}

// ---------------------------------------------------------------------------
// 3-Stage Weapon Slash / Spear Thrust / Bow Draw Overlays
// ---------------------------------------------------------------------------

export type UnitWeaponKind =
  | 'spear'
  | 'saber'
  | 'axe_glaive'
  | 'halberd'
  | 'crossbow'
  | 'longbow'
  | 'twin_swords'
  | 'chakram'
  | 'fan_wind'
  | 'fan_fire'
  | 'ribbon_charm'
  | 'arcane_frost';

/**
 * Evaluates 3-stage melee choreography curve (`0..1`):
 * - Stage 1 (0.00–0.28): High overhead wind-up / pull-back (`armAngle` back, `lunge` < 0)
 * - Stage 2 (0.28–0.64): Explosive 135° slash or forward spear thrust (`slashAlpha` peaks!)
 * - Stage 3 (0.64–1.00): Inertial follow-through easing smoothly back to ready guard
 */
function evalThreeStageMelee(p: number): {
  bodyLunge: number;
  bodyTilt: number;
  armAngle: number; // radians relative to horizontal forward (negative = raised up/back, positive = swung down/forward)
  thrustDist: number;
  slashAlpha: number;
  slashSweep: number; // 0..1 progress along crescent arc
  sparkAlpha: number;
} {
  if (p < 0) {
    return { bodyLunge: 0, bodyTilt: 0, armAngle: -0.35, thrustDist: 0, slashAlpha: 0, slashSweep: 0, sparkAlpha: 0 };
  }

  if (p < 0.28) {
    // Stage 1: Coiled wind-up raising weapon overhead
    const u = p / 0.28;
    const ease = u * (2 - u);
    return {
      bodyLunge: -3.2 * ease,
      bodyTilt: -0.14 * ease,
      armAngle: -0.35 - 1.55 * ease, // raises sharply up & back to ~ -109 deg
      thrustDist: -5.5 * ease,
      slashAlpha: 0,
      slashSweep: 0,
      sparkAlpha: 0
    };
  }

  if (p < 0.64) {
    // Stage 2: Explosive 135° downward slash / forward thrust
    const u = (p - 0.28) / 0.36;
    const snap = Math.pow(u, 0.58);
    return {
      bodyLunge: -3.2 + 13.5 * snap,
      bodyTilt: -0.14 + 0.31 * snap,
      armAngle: -1.9 + 2.45 * snap, // sweeps ~140° through to +31 deg down-forward
      thrustDist: -5.5 + 23.5 * snap,
      slashAlpha: Math.sin(u * Math.PI),
      slashSweep: snap,
      sparkAlpha: u > 0.32 && u < 0.88 ? Math.sin(((u - 0.32) / 0.56) * Math.PI) : 0
    };
  }

  // Stage 3: Follow-through rebound returning smoothly to guard
  const u = (p - 0.64) / 0.36;
  const ease = 1 - Math.pow(1 - u, 2);
  return {
    bodyLunge: 10.3 * (1 - ease),
    bodyTilt: 0.17 * (1 - ease),
    armAngle: 0.55 - 0.9 * ease,
    thrustDist: 18 * (1 - ease),
    slashAlpha: Math.max(0, (1 - u * 1.8) * 0.45),
    slashSweep: 1,
    sparkAlpha: 0
  };
}

/**
 * Draws an articulated swinging weapon (saber, spear, heavy glaive, halberd) + gleaming
 * crescent slash arc (月牙刀光斩击拖尾) + hit impact sparks in unit-local (+x forward) space.
 */
function drawWeaponSwingOverlay(
  ctx: CanvasRenderingContext2D,
  kind: UnitWeaponKind,
  shoulderX: number,
  shoulderY: number,
  swingProgress: number,
  stridePhase: number,
  moveAmp: number,
  scale: number,
  accentColor: string
): void {
  const isAttacking = swingProgress >= 0;
  const stage = evalThreeStageMelee(swingProgress);

  // Subtle ambient arm sway while marching so carried weapon feels alive
  const marchSway = isAttacking ? 0 : Math.sin(stridePhase) * 0.12 * moveAmp;

  ctx.save();

  if (kind === 'spear') {
    // Thrusting steel spear (Ally Footman, Zhang Fei, Zhao Yun)
    const thrust = isAttacking ? stage.thrustDist * scale : Math.sin(stridePhase) * 2.5 * moveAmp;
    const pitch = isAttacking ? (swingProgress < 0.28 ? -0.14 : 0.04) : -0.12 + marchSway * 0.4;

    if (isAttacking) {
      ctx.save();
      ctx.translate(shoulderX + thrust, shoulderY);
      ctx.rotate(pitch);

      // Hardwood shaft + steel leaf spearhead
      const shaftGrad = ctx.createLinearGradient(-16 * scale, 0, 26 * scale, 0);
      shaftGrad.addColorStop(0, '#3e2716');
      shaftGrad.addColorStop(0.6, '#6e4728');
      shaftGrad.addColorStop(1, '#3b2414');
      ctx.fillStyle = shaftGrad;
      ctx.fillRect(-16 * scale, -1.3 * scale, 40 * scale, 2.6 * scale);

      // Gleaming steel spearhead
      const bladeGrad = ctx.createLinearGradient(22 * scale, -3 * scale, 36 * scale, 3 * scale);
      bladeGrad.addColorStop(0, '#788494');
      bladeGrad.addColorStop(0.5, '#f2f7ff');
      bladeGrad.addColorStop(1, '#586270');
      ctx.fillStyle = bladeGrad;
      ctx.beginPath();
      ctx.moveTo(22 * scale, -1.6 * scale);
      ctx.lineTo(27 * scale, -3.4 * scale);
      ctx.lineTo(37 * scale, 0);
      ctx.lineTo(27 * scale, 3.4 * scale);
      ctx.lineTo(22 * scale, 1.6 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Piercing spear-lance air-burst & gleaming thrust streak on Stage 2
    if (stage.slashAlpha > 0.06) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const tipX = shoulderX + (26 + stage.thrustDist * 1.15) * scale;
      const tipY = shoulderY - 1 * scale;
      const g = ctx.createLinearGradient(tipX - 36 * scale, tipY, tipX + 10 * scale, tipY);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.65, accentColor);
      g.addColorStop(1, 'rgba(255,255,255,0.95)');
      ctx.globalAlpha = stage.slashAlpha * 0.88;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(tipX - 34 * scale, tipY - 1.2 * scale);
      ctx.lineTo(tipX + 12 * scale, tipY);
      ctx.lineTo(tipX - 34 * scale, tipY + 1.2 * scale);
      ctx.closePath();
      ctx.fill();

      // Speed shock cone rings
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 1.6 * scale;
      ctx.globalAlpha = stage.slashAlpha * 0.65;
      ctx.beginPath();
      ctx.arc(tipX - 6 * scale, tipY, 8 * scale, -0.7, 0.7);
      ctx.stroke();
      ctx.restore();
    }
  } else if (kind === 'saber' || kind === 'axe_glaive' || kind === 'halberd' || kind === 'twin_swords') {
    // 3-Stage Overhead Slash (Saber / Guandao / Heavy Glaive / Sky Piercer Halberd / Twin Swords)
    const bladeLen =
      kind === 'halberd' || kind === 'axe_glaive' ? 36 * scale : kind === 'twin_swords' ? 25 * scale : 27 * scale;

    if (isAttacking) {
      ctx.save();
      ctx.translate(shoulderX + stage.bodyLunge * 0.45 * scale, shoulderY);
      ctx.rotate(stage.armAngle);

      // Armored forearm swinging the weapon
      drawTaperedSegment(ctx, 0, 0, 10 * scale, 0, 2.7 * scale, 2.1 * scale, '#8f7d65', '#4b3f33', '#231c17');

      if (kind === 'saber' || kind === 'twin_swords') {
        // Curved Han ring-pommel saber (环首刀 / 宝剑)
        ctx.fillStyle = '#c49b4e';
        ctx.fillRect(8.5 * scale, -2.6 * scale, 2.2 * scale, 5.2 * scale);

        const bGrad = ctx.createLinearGradient(10 * scale, -2.5 * scale, (10 + bladeLen) * scale, 2 * scale);
        bGrad.addColorStop(0, '#8d96a3');
        bGrad.addColorStop(0.5, '#f4f8ff');
        bGrad.addColorStop(1, '#cdd6e3');
        ctx.fillStyle = bGrad;
        ctx.beginPath();
        ctx.moveTo(10.5 * scale, -1.6 * scale);
        ctx.quadraticCurveTo((10 + bladeLen * 0.65) * scale, -3.4 * scale, (10 + bladeLen) * scale, -0.4 * scale);
        ctx.lineTo((10 + bladeLen * 0.88) * scale, 2.0 * scale);
        ctx.quadraticCurveTo((10 + bladeLen * 0.45) * scale, 1.4 * scale, 10.5 * scale, 1.4 * scale);
        ctx.closePath();
        ctx.fill();
      } else {
        // Polearm shaft + curved heavy warlord crescent blade (大刀 / 偃月刀 / 方天画戟)
        ctx.fillStyle = '#4a2e1a';
        ctx.fillRect(-6 * scale, -1.3 * scale, (bladeLen + 4) * scale, 2.6 * scale);

        const headX = (bladeLen - 6) * scale;
        const bGrad = ctx.createLinearGradient(headX, -6 * scale, headX + 16 * scale, 5 * scale);
        bGrad.addColorStop(0, '#727a88');
        bGrad.addColorStop(0.5, '#f2f6ff');
        bGrad.addColorStop(1, '#585f6b');
        ctx.fillStyle = bGrad;
        ctx.beginPath();
        ctx.moveTo(headX, -1.6 * scale);
        ctx.quadraticCurveTo(headX + 8 * scale, -7.8 * scale, headX + 17 * scale, -1.2 * scale);
        ctx.quadraticCurveTo(headX + 10 * scale, 3.6 * scale, headX, 2.2 * scale);
        ctx.closePath();
        ctx.fill();

        if (kind === 'halberd') {
          // Twin crimson-gold crescent ears of Sky Piercer Halberd
          ctx.fillStyle = '#e8c468';
          ctx.beginPath();
          ctx.arc(headX + 3 * scale, 0, 2.4 * scale, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#dde6f2';
          ctx.beginPath();
          ctx.moveTo(headX + 2 * scale, 2 * scale);
          ctx.quadraticCurveTo(headX + 7 * scale, 7.5 * scale, headX + 12 * scale, 3.5 * scale);
          ctx.quadraticCurveTo(headX + 7 * scale, 4.2 * scale, headX + 2 * scale, 2 * scale);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Gleaming 135° Crescent Slash Trail (月牙刀光斩击拖尾) + Impact Sparks
    if (stage.slashAlpha > 0.04) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(shoulderX + 8 * scale, shoulderY + 2 * scale);

      const arcR = (kind === 'halberd' || kind === 'axe_glaive' ? 38 : 29) * scale;
      const startAng = -1.78;
      const endAng = startAng + 2.38 * stage.slashSweep;

      // Outer luminous colored crescent blade swath
      ctx.globalAlpha = stage.slashAlpha * 0.72;
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = (kind === 'halberd' || kind === 'axe_glaive' ? 9.5 : 7.0) * scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, arcR, startAng, endAng);
      ctx.stroke();

      // Inner razor-white metallic core glint
      ctx.globalAlpha = stage.slashAlpha * 0.92;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6 * scale;
      ctx.beginPath();
      ctx.arc(0, 0, arcR + 1.5 * scale, Math.max(startAng, endAng - 1.35), endAng);
      ctx.stroke();

      // Second crossed slash arc for Twin Swords (Liu Bei)
      if (kind === 'twin_swords') {
        ctx.globalAlpha = stage.slashAlpha * 0.65;
        ctx.strokeStyle = '#ffe588';
        ctx.lineWidth = 4.2 * scale;
        ctx.beginPath();
        ctx.arc(-4 * scale, 4 * scale, arcR * 0.82, -0.7, -0.7 + 1.8 * stage.slashSweep);
        ctx.stroke();
      }

      // Hit impact star flash + flying steel sparks at front strike apex
      if (stage.sparkAlpha > 0.05) {
        const ix = Math.cos(endAng - 0.15) * arcR;
        const iy = Math.sin(endAng - 0.15) * arcR;
        ctx.globalAlpha = stage.sparkAlpha * 0.95;
        const sg = ctx.createRadialGradient(ix, iy, 1, ix, iy, 12 * scale);
        sg.addColorStop(0, '#ffffff');
        sg.addColorStop(0.45, accentColor);
        sg.addColorStop(1, 'rgba(255, 220, 120, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(ix, iy, 12 * scale, 0, Math.PI * 2);
        ctx.fill();

        for (let k = 0; k < 4; k++) {
          const sa = -0.9 + k * 0.6;
          const dist = (6 + k * 3.5) * scale * (1.2 - stage.sparkAlpha * 0.4);
          ctx.fillStyle = '#fff5c8';
          ctx.beginPath();
          ctx.arc(ix + Math.cos(sa) * dist, iy + Math.sin(sa) * dist, 1.5 * scale, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  } else if (kind === 'crossbow' || kind === 'longbow') {
    // Bow / Crossbow draw tension + arrow nock + vibrating bowstring snap on release!
    const bx = shoulderX + 15 * scale;
    const by = shoulderY - 2 * scale;
    const bowH = (kind === 'longbow' ? 21 : 12) * scale;
    const pull = isAttacking
      ? swingProgress < 0.25
        ? (swingProgress / 0.25) * 8 * scale // peak pull just before snap
        : Math.sin((swingProgress - 0.25) * 38) * (1 - swingProgress) * 4.5 * scale // damped string twang!
      : 3.5 * scale;

    ctx.save();
    // Curved bow limb overlay (prominent during attack draw/release)
    if (isAttacking) {
      ctx.strokeStyle = kind === 'longbow' ? '#d9ad52' : '#8a5d32';
      ctx.lineWidth = 2.2 * scale;
      ctx.beginPath();
      ctx.moveTo(bx - 3 * scale, by - bowH);
      ctx.quadraticCurveTo(bx + 7 * scale, by, bx - 3 * scale, by + bowH);
      ctx.stroke();

      // Taut / vibrating bowstring
      ctx.strokeStyle = 'rgba(255, 244, 210, 0.9)';
      ctx.lineWidth = 1.15 * scale;
      ctx.beginPath();
      ctx.moveTo(bx - 3 * scale, by - bowH);
      ctx.lineTo(bx - 3 * scale - pull, by);
      ctx.lineTo(bx - 3 * scale, by + bowH);
      ctx.stroke();

      // Nocked glowing arrow shaft during draw phase
      if (swingProgress < 0.34) {
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 1.6 * scale;
        ctx.beginPath();
        ctx.moveTo(bx - 3 * scale - pull, by);
        ctx.lineTo(bx + 13 * scale, by);
        ctx.stroke();
      } else if (swingProgress < 0.65) {
        // Release spark burst right as arrow leaves bow!
        const flash = 1 - (swingProgress - 0.34) / 0.31;
        ctx.globalCompositeOperation = 'lighter';
        const fg = ctx.createRadialGradient(bx + 7 * scale, by, 1, bx + 7 * scale, by, 13 * scale);
        fg.addColorStop(0, `rgba(255, 248, 198, ${flash * 0.92})`);
        fg.addColorStop(0.55, accentColor);
        fg.addColorStop(1, 'rgba(255, 160, 40, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(bx + 7 * scale, by, 13 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  } else if (isAttacking) {
    // Strategist / Dancer / Chakram flourish (Zhuge Liang, Zhou Yu, Diao Chan, Guo Jia, Sun Shangxiang)
    const p = swingProgress;
    const waveAlpha = Math.sin(p * Math.PI);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(shoulderX + 12 * scale, shoulderY - 2 * scale);

    if (kind === 'chakram') {
      // Whirling golden-electric crescent chakram launch arc
      const rx = p * 24 * scale;
      const spin = p * Math.PI * 3.5;
      ctx.save();
      ctx.translate(rx, -4 * scale);
      ctx.rotate(spin);
      ctx.globalAlpha = waveAlpha * 0.92;
      ctx.strokeStyle = '#ffe588';
      ctx.lineWidth = 3.0 * scale;
      ctx.beginPath();
      ctx.arc(0, 0, 10 * scale, 0.3, Math.PI * 1.85);
      ctx.stroke();
      ctx.strokeStyle = '#8ce4ff';
      ctx.lineWidth = 1.4 * scale;
      ctx.beginPath();
      ctx.arc(0, 0, 12.5 * scale, 0.8, Math.PI * 1.65);
      ctx.stroke();
      ctx.restore();
    } else {
      // Sweeping fan / silk ribbon / arcane spellcasting crescent rune wave
      const r = (18 + p * 18) * scale;
      ctx.globalAlpha = waveAlpha * 0.82;
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 4.6 * scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, r, -1.1 + p * 0.35, 0.95 + p * 0.35);
      ctx.stroke();

      ctx.globalAlpha = waveAlpha * 0.55;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8 * scale;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.78, -0.85 + p * 0.45, 0.7 + p * 0.45);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// 1. Public Articulated Humanoid Unit Renderer (All Infantry / Archers / Bosses)
// ---------------------------------------------------------------------------

export interface ArticulatedUnitParams {
  x: number;
  y: number;
  footY: number;
  uid: number;
  time: number;
  assetKey: AssetKey;
  facing: 1 | -1;
  spriteH: number;
  maxW: number;
  attackTimer: number;
  attackInterval: number;
  attackAnim?: number;
  isMoving?: boolean;
  isStunned?: boolean;
  hitFlash?: number;
  weaponKind: UnitWeaponKind;
  accentColor: string;
  legPalette: LegArmorPalette;
  /** Normalized height where static torso starts fading to legs (default 0.67) */
  torsoFadeStart?: number;
  /** Normalized height where static legs finish fading out (default 0.75) */
  torsoFadeEnd?: number;
  /** Normalized horizontal hip center inside the PNG (default 0.50) */
  hipNormX?: number;
  /** Leg thickness multiplier (e.g. 1.35 for heavy Boss warlords) */
  legThickness?: number;
  /** Optional barracks unit tier (1..4) for silver-bronze pauldron / extended silver spear accents */
  tier?: number;
  /** Optional fallback sprite key when primary sprite image is missing (e.g. 'enemy_infantry') */
  fallbackAssetKey?: AssetKey;
  /** Specialist enemy archetype vector prop & posture override */
  specialistKind?: 'banner_bearer' | 'shield_guard' | 'fire_sapper';
  /** Extra forward torso posture lean in radians (positive = hunched forward) */
  postureTilt?: number;
  /** Optional custom stride phase scale (default 0.26) */
  strideScale?: number;
  /** Visual state: shield guard's tower shield is fractured by Armor Break */
  shieldBroken?: boolean;
  /** Visual state: fire sapper's fuse is doused by Water or Stun */
  fuseDoused?: boolean;
}

/**
 * Visually verified native horizontal facing of every unit, hero, and boss PNG in `public/assets/`:
 * - `+1` = PNG artwork natively faces RIGHT (East): all 3 ally units + all 12 heroes
 * - `-1` = PNG artwork natively faces LEFT (West): all 4 enemy units + all 4 bosses
 */
export const ASSET_NATIVE_FACING: Partial<Record<AssetKey, 1 | -1>> = {
  ally_footman: 1,
  ally_elite: 1,
  ally_cavalry: 1,
  hero_liubei: 1,
  hero_guanyu: 1,
  hero_zhangfei: 1,
  hero_zhugeliang: 1,
  hero_zhouyu: 1,
  hero_zhaoyun: 1,
  hero_caocao: 1,
  hero_guojia: 1,
  hero_lubu: 1,
  hero_diaochan: 1,
  hero_huangzhong: 1,
  hero_sunshangxiang: 1,
  enemy_infantry: -1,
  enemy_archer: -1,
  enemy_cavalry: -1,
  enemy_ram: -1,
  boss_huaxiong: -1,
  boss_xiahoudun: -1,
  boss_caoren: -1,
  boss_caocao_ship: -1
};

export function getAssetNativeFacing(assetKey: AssetKey): 1 | -1 {
  const mapped = ASSET_NATIVE_FACING[assetKey];
  if (mapped === 1 || mapped === -1) return mapped;
  return assetKey.startsWith('enemy_') || assetKey.startsWith('boss_') ? -1 : 1;
}

/**
 * Renders any non-cavalry humanoid soldier or Boss with:
 * 1. Two volumetric armored skeletal legs (far darkened + near sunlit) striding in true counter-phase
 * 2. Seamless single-gradient offscreen torso cutout bobbing naturally with stride
 * 3. Complete 3-stage melee weapon slash / thrust or bow draw-and-twang attack choreography
 */
export function drawArticulatedHumanoid(
  ctx: CanvasRenderingContext2D,
  params: ArticulatedUnitParams
): { drawW: number; drawH: number; stridePhase: number; moveAmp: number } {
  const {
    x,
    y,
    footY,
    uid,
    time,
    assetKey,
    facing,
    spriteH,
    maxW,
    attackTimer,
    attackInterval,
    attackAnim,
    isMoving,
    isStunned = false,
    hitFlash = 0,
    weaponKind,
    accentColor,
    legPalette,
    torsoFadeStart = 0.67,
    torsoFadeEnd = 0.75,
    hipNormX = 0.5,
    legThickness = 1.0,
    tier = 1,
    fallbackAssetKey,
    specialistKind,
    postureTilt = 0,
    strideScale = 0.26,
    shieldBroken = false,
    fuseDoused = false
  } = params;

  const motion = sampleUnitMotion(
    uid,
    x,
    y,
    time,
    attackTimer,
    attackAnim,
    isMoving,
    isStunned,
    strideScale,
    Math.min(0.46, Math.max(0.34, attackInterval * 0.45))
  );

  const stage =
    weaponKind === 'crossbow' || weaponKind === 'longbow'
      ? {
          bodyLunge: motion.swingProgress >= 0 ? -Math.sin(motion.swingProgress * Math.PI) * 3.0 : 0,
          bodyTilt: motion.swingProgress >= 0 ? -Math.sin(motion.swingProgress * Math.PI) * 0.06 : 0,
          armAngle: 0,
          thrustDist: 0,
          slashAlpha: 0,
          slashSweep: 0,
          sparkAlpha: 0
        }
      : evalThreeStageMelee(motion.swingProgress);

  let resolvedAssetKey: AssetKey = assetKey;
  let img = assets.get(assetKey);
  if (!img && fallbackAssetKey) {
    img = assets.get(fallbackAssetKey);
    if (img) resolvedAssetKey = fallbackAssetKey;
  }
  if (!img && assetKey.startsWith('enemy_')) {
    img = assets.get('enemy_infantry');
    if (img) resolvedAssetKey = 'enemy_infantry';
  }
  const scale = spriteH / 60;
  const legLen = spriteH * 0.30;
  const hipY = -legLen * 0.96;

  // Natural gait torso vertical bounce (peaks at mid-stance twice per full 2π stride cycle)
  const strideBounce = Math.abs(Math.sin(motion.stridePhase)) * 2.4 * motion.moveAmp * scale;
  const idleBreath = isStunned ? 0 : Math.sin(time * 3.8 + uid) * (1 - motion.moveAmp) * 0.016;
  const stunJitter = isStunned ? Math.sin(time * 34 + uid) * 1.4 : 0;

  let drawW = maxW * 0.72;
  let drawH = spriteH;
  if (img) {
    const iw = img.naturalWidth || img.width || 1;
    const ih = img.naturalHeight || img.height || 1;
    const aspect = iw / Math.max(1, ih);
    drawH = spriteH;
    drawW = drawH * aspect;
    if (drawW > maxW) {
      drawW = maxW;
      drawH = drawW / aspect;
    }
  }

  const combatLunge = motion.swingProgress >= 0 ? Math.max(0, stage.bodyLunge / 10) : 0;

  ctx.save();
  // Translate to ground foot center; mirror by `facing` so `+x` is ALWAYS forward!
  ctx.translate(x + stunJitter + facing * stage.bodyLunge * 0.55 * scale, footY);
  ctx.scale(facing, 1);

  // 0. Back-mounted tall fluttering war standard for `banner_bearer` (rises cleanly behind shoulder & torso)
  if (specialistKind === 'banner_bearer') {
    const poleSway = Math.sin(motion.stridePhase) * 0.036 * motion.moveAmp + Math.sin(time * 2.2 + uid) * 0.018;
    const poleBaseX = -6.5 * scale;
    const poleBaseY = -spriteH * 0.28 - strideBounce * 0.7;
    const poleLen = spriteH * 1.42;

    ctx.save();
    ctx.translate(poleBaseX, poleBaseY);
    ctx.rotate(-0.08 + poleSway);

    // Dark lacquered war-standard shaft
    const shaftGrad = ctx.createLinearGradient(-1.8 * scale, 0, 1.8 * scale, 0);
    shaftGrad.addColorStop(0, '#2a160c');
    shaftGrad.addColorStop(0.5, '#6e4226');
    shaftGrad.addColorStop(1, '#24120a');
    ctx.fillStyle = shaftGrad;
    ctx.fillRect(-1.5 * scale, -poleLen, 3.0 * scale, poleLen);

    // Burnished bronze spear-finial + crimson silk tassel
    ctx.fillStyle = '#f5cb5c';
    ctx.beginPath();
    ctx.moveTo(0, -poleLen - 10 * scale);
    ctx.lineTo(3.2 * scale, -poleLen - 2 * scale);
    ctx.lineTo(0, -poleLen + 1.5 * scale);
    ctx.lineTo(-3.2 * scale, -poleLen - 2 * scale);
    ctx.closePath();
    ctx.fill();

    // Fluttering crimson & gold Three Kingdoms war standard streaming backward (`-X`)
    const flagW = 34 * scale;
    const flagH = 21 * scale;
    const flagTopY = -poleLen + 3 * scale;
    const segs = 6;
    ctx.beginPath();
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const fx = -u * flagW;
      const wave = Math.sin(time * 6.8 - u * 4.6 + uid) * (1.1 + u * 3.8) * scale;
      const fy = flagTopY + wave + u * u * 2.2 * scale;
      if (i === 0) ctx.moveTo(fx, fy);
      else ctx.lineTo(fx, fy);
    }
    const tailWave = Math.sin(time * 6.8 - 4.6 + uid) * 4.9 * scale;
    ctx.lineTo(-flagW * 0.78, flagTopY + flagH * 0.5 + tailWave);
    for (let i = segs; i >= 0; i--) {
      const u = i / segs;
      const fx = -u * flagW;
      const wave = Math.sin(time * 6.8 - u * 4.6 + uid) * (1.1 + u * 3.8) * scale;
      const fy = flagTopY + flagH * (1 - u * 0.14) + wave + u * u * 2.2 * scale;
      ctx.lineTo(fx, fy);
    }
    ctx.closePath();
    const clothGrad = ctx.createLinearGradient(0, flagTopY, -flagW, flagTopY + flagH);
    clothGrad.addColorStop(0, '#7a1216');
    clothGrad.addColorStop(0.45, '#cc292b');
    clothGrad.addColorStop(0.78, '#8c171a');
    clothGrad.addColorStop(1, '#d93829');
    ctx.fillStyle = clothGrad;
    ctx.fill();

    // Gold embroidered border trim along top and bottom banner edges
    ctx.strokeStyle = '#ffd666';
    ctx.lineWidth = 1.45 * scale;
    ctx.stroke();

    // Golden war-seal calligraphy emblem (`令`) centered on flag
    const midWave = Math.sin(time * 6.8 - 1.8 + uid) * 2.1 * scale;
    ctx.save();
    ctx.scale(facing, 1); // Keep Chinese seal glyph un-mirrored regardless of unit facing!
    ctx.font = `bold ${Math.round(11 * scale)}px "KaiTi", "STKaiti", "Microsoft YaHei", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffec99';
    ctx.fillText('令', -facing * flagW * 0.4, flagTopY + flagH * 0.48 + midWave);
    ctx.textBaseline = 'alphabetic';
    ctx.restore();

    ctx.restore();
  }

  // 1. Far armored leg (behind torso, depth-darkened)
  drawArmoredLeg(
    ctx,
    -1.6 * scale,
    hipY - strideBounce * 0.5,
    legLen,
    motion.stridePhase + Math.PI,
    motion.moveAmp,
    combatLunge,
    legPalette,
    true,
    legThickness * Math.max(0.85, scale * 0.85)
  );

  // 2. Near armored leg (in front of far leg, tucked cleanly under feathered armored tasset skirt)
  drawArmoredLeg(
    ctx,
    1.8 * scale,
    hipY - strideBounce * 0.5,
    legLen,
    motion.stridePhase,
    motion.moveAmp,
    combatLunge,
    legPalette,
    false,
    legThickness * Math.max(0.85, scale * 0.85)
  );

  // 3. Feathered photorealistic upper torso cutout (or articulated vector armor fallback if sprite missing!)
  const marchTilt = Math.cos(motion.stridePhase) * 0.042 * motion.moveAmp;
  const totalTilt = marchTilt + stage.bodyTilt + postureTilt;

  if (img) {
    const cutout = getTorsoCutout(img, torsoFadeStart, torsoFadeEnd) ?? img;

    ctx.save();
    ctx.translate(0, -strideBounce);
    ctx.rotate(totalTilt);
    ctx.scale(1 - idleBreath * 0.5, 1 + idleBreath);

    // Outer transform already applies `ctx.scale(facing, 1)`, so local `+X` ALWAYS points in `facing`!
    // Native-LEFT PNGs (`nativeFacing === -1`) are flipped unconditionally (`ctx.scale(-1, 1)`) so their
    // face/weapon aligns with local `+X`. Placing the PNG at `drawX = -hipNormX * drawW` puts pixel
    // `u = hipNormX` at exact `localX = 0`, which stays invariant (`-0 === 0`) under `ctx.scale(-1, 1)`!
    const nativeFacing = getAssetNativeFacing(resolvedAssetKey);
    const drawX = -hipNormX * drawW;
    if (nativeFacing === -1) {
      ctx.scale(-1, 1);
    }
    ctx.drawImage(cutout, drawX, -drawH, drawW, drawH);
    ctx.restore();
  } else {
    // Graceful articulated vector armored torso fallback (guarantees zero crashes / disembodied legs if PNG missing!)
    ctx.save();
    ctx.translate(0, -strideBounce);
    ctx.rotate(totalTilt);
    ctx.scale(1 - idleBreath * 0.5, 1 + idleBreath);
    ctx.fillStyle = legPalette.thighMid;
    ctx.beginPath();
    ctx.ellipse(0, -spriteH * 0.56, 10 * scale, 14 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = legPalette.kneeAccent;
    ctx.lineWidth = 1.4 * scale;
    ctx.stroke();
    // Helmet dome + visor
    ctx.fillStyle = legPalette.greaveMid;
    ctx.beginPath();
    ctx.arc(1.5 * scale, -spriteH * 0.84, 7.2 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = legPalette.kneeAccent;
    ctx.fillRect(-3.5 * scale, -spriteH * 0.88, 10 * scale, 2.2 * scale);
    ctx.restore();
  }

  // Tier-2 Heavy Spearman gleaming silver-bronze pauldron highlight & elongated silver spearpoint
  if (tier === 2) {
    ctx.save();
    ctx.translate(0, -strideBounce);
    // Silver-bronze armored shoulder specular gleam
    const pGrad = ctx.createRadialGradient(3 * scale, -spriteH * 0.66, 1, 3 * scale, -spriteH * 0.66, 9 * scale);
    pGrad.addColorStop(0, 'rgba(235, 246, 255, 0.52)');
    pGrad.addColorStop(0.55, 'rgba(195, 214, 232, 0.24)');
    pGrad.addColorStop(1, 'rgba(195, 214, 232, 0)');
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(3 * scale, -spriteH * 0.66, 9 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Elongated gleaming silver spearhead when marching/idle (during attacks, 3-stage thrust renders full spear)
    if (motion.swingProgress < 0) {
      const sway = Math.sin(motion.stridePhase) * 1.8 * motion.moveAmp;
      ctx.save();
      ctx.translate(10 * scale + sway, -spriteH * 0.58 - strideBounce);
      ctx.rotate(-0.24 + sway * 0.02);
      ctx.fillStyle = '#4c321d';
      ctx.fillRect(-10 * scale, -1.1 * scale, 32 * scale, 2.2 * scale);
      const spGrad = ctx.createLinearGradient(20 * scale, -2.5 * scale, 34 * scale, 2.5 * scale);
      spGrad.addColorStop(0, '#9eb0c4');
      spGrad.addColorStop(0.5, '#f5fbff');
      spGrad.addColorStop(1, '#6f8094');
      ctx.fillStyle = spGrad;
      ctx.beginPath();
      ctx.moveTo(20 * scale, -1.4 * scale);
      ctx.lineTo(25 * scale, -3.1 * scale);
      ctx.lineTo(35 * scale, 0);
      ctx.lineTo(25 * scale, 3.1 * scale);
      ctx.lineTo(20 * scale, 1.4 * scale);
      ctx.closePath();
      ctx.fill();
      // Subtle crimson spear tassel
      ctx.fillStyle = '#c92e2e';
      ctx.beginPath();
      ctx.moveTo(19.5 * scale, 1.2 * scale);
      ctx.quadraticCurveTo(17 * scale, 5.5 * scale, 13.5 * scale, 4.8 * scale);
      ctx.quadraticCurveTo(17 * scale, 2.5 * scale, 18.5 * scale, 1.0 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // 4. Foreground 3-stage weapon slash / spear thrust / bow draw-and-twang overlay!
  if (specialistKind !== 'fire_sapper') {
    drawWeaponSwingOverlay(
      ctx,
      weaponKind,
      5.5 * scale,
      -spriteH * 0.56 - strideBounce,
      motion.swingProgress,
      motion.stridePhase,
      motion.moveAmp,
      scale,
      accentColor
    );
  }

  // 4b. Foreground Specialist Enemy Vector Props (articulated with stride bounce & facing!)
  if (specialistKind === 'shield_guard') {
    // Heavy front-facing bronze-rimmed tower shield (`重盾`) with animated metallic glint
    const bracePush = motion.swingProgress >= 0 ? Math.sin(motion.swingProgress * Math.PI) * 3.5 * scale : 0;
    const shX = 11.5 * scale + bracePush;
    const shY = -spriteH * 0.49 - strideBounce * 0.85;
    const shW = 16.5 * scale;
    const shH = 38 * scale;

    ctx.save();
    ctx.translate(shX, shY);
    ctx.rotate(0.08 + marchTilt * 0.55);

    // Arched heavy tower shield silhouette path
    const buildShieldPath = () => {
      ctx.beginPath();
      ctx.moveTo(-shW * 0.42, -shH * 0.44);
      ctx.quadraticCurveTo(0, -shH * 0.56, shW * 0.48, -shH * 0.44);
      ctx.lineTo(shW * 0.52, shH * 0.38);
      ctx.quadraticCurveTo(0, shH * 0.54, -shW * 0.44, shH * 0.38);
      ctx.closePath();
    };

    // Dark iron-lacquer shield face
    const faceGrad = ctx.createLinearGradient(-shW * 0.5, -shH * 0.5, shW * 0.5, shH * 0.5);
    faceGrad.addColorStop(0, '#444b57');
    faceGrad.addColorStop(0.45, '#2b303a');
    faceGrad.addColorStop(1, '#191c22');
    buildShieldPath();
    ctx.fillStyle = faceGrad;
    ctx.fill();

    // Vertical bronze spine ridge + animated metallic specular glint sweep
    ctx.save();
    buildShieldPath();
    ctx.clip();

    ctx.fillStyle = 'rgba(218, 174, 86, 0.28)';
    ctx.fillRect(-1.2 * scale, -shH * 0.5, 2.4 * scale, shH);

    // Sweeping diagonal metallic sheen across tower shield every ~2.4s
    const glintPhase = (time * 0.44 + (uid % 11) * 0.13) % 1;
    if (glintPhase < 0.48) {
      const gp = glintPhase / 0.48;
      const gy = -shH * 0.65 + gp * shH * 1.4;
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(255, 246, 206, 0.62)';
      ctx.lineWidth = 4.2 * scale;
      ctx.beginPath();
      ctx.moveTo(-shW, gy + 7 * scale);
      ctx.lineTo(shW, gy - 7 * scale);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1.6 * scale;
      ctx.beginPath();
      ctx.moveTo(-shW, gy + 7 * scale);
      ctx.lineTo(shW, gy - 7 * scale);
      ctx.stroke();
    }
    ctx.restore();

    // Thick riveted burnished-bronze shield rim
    const rimGrad = ctx.createLinearGradient(-shW * 0.5, -shH * 0.5, shW * 0.5, shH * 0.5);
    rimGrad.addColorStop(0, '#ffe394');
    rimGrad.addColorStop(0.5, '#b88635');
    rimGrad.addColorStop(1, '#6e4918');
    buildShieldPath();
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 2.6 * scale;
    ctx.stroke();

    // Embossed central bronze boss (`盾脐`) + corner studs
    const bossGrad = ctx.createRadialGradient(0.5 * scale, -1 * scale, 0.6 * scale, 1 * scale, 0, 5.2 * scale);
    bossGrad.addColorStop(0, '#fff3bf');
    bossGrad.addColorStop(0.55, '#c9933c');
    bossGrad.addColorStop(1, '#5e3d12');
    ctx.fillStyle = bossGrad;
    ctx.beginPath();
    ctx.ellipse(1 * scale, 0, 4.2 * scale, 5.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Corner bronze rivets
    ctx.fillStyle = '#ffe599';
    const rivetPos: ReadonlyArray<readonly [number, number]> = [
      [-shW * 0.28, -shH * 0.34],
      [shW * 0.32, -shH * 0.34],
      [-shW * 0.28, shH * 0.28],
      [shW * 0.32, shH * 0.28]
    ];
    for (let r = 0; r < rivetPos.length; r++) {
      ctx.beginPath();
      ctx.arc(rivetPos[r][0], rivetPos[r][1], 1.15 * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    // Visual fracture lines when Armor Break cracks the tower shield's arrow resistance
    if (shieldBroken) {
      ctx.strokeStyle = '#ffdf70';
      ctx.lineWidth = 1.5 * scale;
      ctx.beginPath();
      ctx.moveTo(-shW * 0.2, -shH * 0.25);
      ctx.lineTo(1.5 * scale, -shH * 0.04);
      ctx.lineTo(-2.5 * scale, shH * 0.14);
      ctx.lineTo(shW * 0.26, shH * 0.28);
      ctx.stroke();
    }
    ctx.restore();
  } else if (specialistKind === 'fire_sapper') {
    // Hunched agile sapper carrying a smoking orange-glowing oil-powder keg (`火药桶`)
    const kegX = 9.5 * scale;
    const kegY = -spriteH * 0.5 - strideBounce * 0.9;
    const kegRx = 9.2 * scale;
    const kegRy = 11.2 * scale;
    const emberPulse = 0.62 + 0.38 * Math.sin(time * 13 + uid);

    ctx.save();
    ctx.translate(kegX, kegY);
    ctx.rotate(0.22 + marchTilt * 0.7);

    // Subtle glowing heat aura around volatile powder keg when fuse is live
    if (!fuseDoused) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255, 114, 28, ${(0.28 * emberPulse).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(0, 0, kegRy * 1.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Wooden oak oil-powder keg barrel body
    const kegGrad = ctx.createLinearGradient(-kegRx, -kegRy, kegRx, kegRy);
    kegGrad.addColorStop(0, '#9c4820');
    kegGrad.addColorStop(0.5, '#6e2a12');
    kegGrad.addColorStop(1, '#3b1508');
    ctx.fillStyle = kegGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, kegRx, kegRy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#260d05';
    ctx.lineWidth = 1.2 * scale;
    ctx.stroke();

    // Glowing orange oil-powder core seams pulsing inside barrel staves
    if (!fuseDoused) {
      ctx.strokeStyle = `rgba(255, 168, 54, ${(0.75 * emberPulse).toFixed(3)})`;
      ctx.lineWidth = 1.35 * scale;
      ctx.beginPath();
      ctx.moveTo(-kegRx * 0.35, -kegRy * 0.78);
      ctx.quadraticCurveTo(-kegRx * 0.55, 0, -kegRx * 0.35, kegRy * 0.78);
      ctx.moveTo(kegRx * 0.35, -kegRy * 0.78);
      ctx.quadraticCurveTo(kegRx * 0.55, 0, kegRx * 0.35, kegRy * 0.78);
      ctx.stroke();
    }

    // Twin dark-iron reinforcing barrel bands
    ctx.strokeStyle = '#2a2e36';
    ctx.lineWidth = 2.2 * scale;
    ctx.beginPath();
    ctx.moveTo(-kegRx * 0.92, -kegRy * 0.42);
    ctx.lineTo(kegRx * 0.92, -kegRy * 0.42);
    ctx.moveTo(-kegRx * 0.92, kegRy * 0.42);
    ctx.lineTo(kegRx * 0.92, kegRy * 0.42);
    ctx.stroke();

    // Bright warning ember-gold `火` mark on keg face (kept upright & un-mirrored!)
    ctx.save();
    ctx.scale(facing, 1);
    ctx.font = `bold ${Math.round(9.5 * scale)}px "Microsoft YaHei", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = fuseDoused ? '#9cc4d6' : '#ffe380';
    ctx.fillText('火', 0, 0.5 * scale);
    ctx.textBaseline = 'alphabetic';
    ctx.restore();

    // Braided fuse cord arching out of top bung
    const fuseTipX = -3.5 * scale;
    const fuseTipY = -kegRy - 7.5 * scale;
    ctx.strokeStyle = '#d6b482';
    ctx.lineWidth = 1.6 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -kegRy + 1 * scale);
    ctx.quadraticCurveTo(-5.5 * scale, -kegRy - 3 * scale, fuseTipX, fuseTipY);
    ctx.stroke();

    if (fuseDoused) {
      // Extinguished / water-doused pale steam wisps
      for (let s = 0; s < 3; s++) {
        const sp = (time * 1.4 + s * 0.33 + uid * 0.1) % 1;
        ctx.fillStyle = `rgba(196, 232, 248, ${((1 - sp) * 0.48).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(fuseTipX - sp * 10 * scale, fuseTipY - sp * 14 * scale, (1.8 + sp * 2.8) * scale, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Sizzling orange-white fuse flare + trailing smoke puffs & fire sparks!
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = '#ff7b1a';
      ctx.beginPath();
      ctx.arc(fuseTipX, fuseTipY, (4.2 + emberPulse * 2.2) * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff9cc';
      ctx.beginPath();
      ctx.arc(fuseTipX, fuseTipY, 2.2 * scale, 0, Math.PI * 2);
      ctx.fill();

      // Crackling trailing ember sparks (`🔥` spark trail)
      for (let k = 0; k < 4; k++) {
        const kp = (time * 3.1 + k * 0.25 + uid * 0.17) % 1;
        const sx = fuseTipX - kp * 22 * scale + Math.sin(time * 14 + k * 2.3) * 2.2 * scale;
        const sy = fuseTipY - kp * 13 * scale + kp * kp * 6 * scale;
        ctx.fillStyle = k % 2 === 0
          ? `rgba(255, 224, 102, ${((1 - kp) * 0.92).toFixed(3)})`
          : `rgba(255, 104, 34, ${((1 - kp) * 0.88).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, (2.0 * (1 - kp * 0.55)) * scale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Trailing dark curling charcoal smoke puffs
      for (let sm = 0; sm < 3; sm++) {
        const smp = (time * 1.8 + sm * 0.33 + uid * 0.11) % 1;
        const smx = fuseTipX - (4 + smp * 18) * scale;
        const smy = fuseTipY - (3 + smp * 14) * scale;
        ctx.fillStyle = `rgba(42, 34, 32, ${((1 - smp) * 0.42).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(smx, smy, (2.1 + smp * 3.6) * scale, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  // 5. Crisp arcade white-core -> warm amber hit-flash (80-120ms peak pop without ctx.filter)
  if (hitFlash > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const intensity = Math.min(1, hitFlash / 0.14);
    const r = spriteH * 0.48;
    ctx.fillStyle = intensity > 0.45 ? `rgba(255, 255, 255, ${(intensity * 0.62).toFixed(3)})` : `rgba(255, 210, 145, ${(intensity * 0.55).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(0, -spriteH * 0.52, r * 0.72, r * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();

  return {
    drawW,
    drawH,
    stridePhase: motion.stridePhase,
    moveAmp: motion.moveAmp
  };
}

// ---------------------------------------------------------------------------
// 2. Hero Attack Weapon Swing & Crescent Slash Overlay (All 12 Heroes)
// ---------------------------------------------------------------------------

const HERO_WEAPON_MAP: Record<string, { kind: UnitWeaponKind; color: string }> = {
  liubei: { kind: 'twin_swords', color: '#9cf5c4' },
  guanyu: { kind: 'axe_glaive', color: '#58e2ff' },
  zhangfei: { kind: 'spear', color: '#a6e4ff' },
  zhaoyun: { kind: 'spear', color: '#d0f2ff' },
  lubu: { kind: 'halberd', color: '#ff7043' },
  caocao: { kind: 'saber', color: '#ffd452' },
  huangzhong: { kind: 'longbow', color: '#ffd866' },
  sunshangxiang: { kind: 'chakram', color: '#8ee8ff' },
  zhugeliang: { kind: 'fan_wind', color: '#84e8ff' },
  zhouyu: { kind: 'fan_fire', color: '#ff7b38' },
  diaochan: { kind: 'ribbon_charm', color: '#ff85ba' },
  guojia: { kind: 'arcane_frost', color: '#7cf5e6' }
};

/**
 * Computes hero 3-stage attack motion and renders bold weapon swing + elemental crescent arc
 * for all 12 heroes (melee warlords, snipers, and strategists).
 */
export function drawHeroAttackWeaponOverlay(
  ctx: CanvasRenderingContext2D,
  heroId: string,
  uid: number,
  x: number,
  y: number,
  footY: number,
  facing: 1 | -1,
  time: number,
  attackTimer: number,
  attackInterval: number,
  attackAnim: number | undefined,
  fallbackAccent: string
): void {
  const motion = sampleUnitMotion(
    uid + 900000, // distinct slot so hero foot tracker & weapon overlay stay decoupled cleanly
    x,
    y,
    time,
    attackTimer,
    attackAnim,
    false,
    false,
    0.2,
    attackAnim !== undefined ? 0.4 : Math.min(0.46, Math.max(0.32, attackInterval * 0.48))
  );

  if (motion.swingProgress < 0) return;

  const spec = HERO_WEAPON_MAP[heroId] ?? { kind: 'saber' as UnitWeaponKind, color: fallbackAccent };
  ctx.save();
  ctx.translate(x, footY);
  ctx.scale(facing, 1);
  drawWeaponSwingOverlay(
    ctx,
    spec.kind,
    10,
    -50,
    motion.swingProgress,
    0,
    0,
    1.18,
    spec.color
  );
  ctx.restore();
}

/**
 * Renders mounted cavalry rider weapon slash / couched lance thrust + crescent arc on horseback!
 */
export function drawMountedAttackOverlay(
  ctx: CanvasRenderingContext2D,
  theme: 'ally_cavalry' | 'enemy_cavalry' | 'zhaoyun_mount' | 'chitu_mount' | 'royal_cavalry',
  uid: number,
  x: number,
  y: number,
  time: number,
  attackTimer: number | undefined,
  attackInterval: number | undefined,
  attackAnim: number | undefined,
  bodyBobY: number
): void {
  if (attackTimer === undefined || !attackInterval) return;

  const motion = sampleUnitMotion(
    uid + 800000,
    x,
    y,
    time,
    attackTimer,
    attackAnim,
    false,
    false,
    0.1,
    attackAnim !== undefined ? 0.4 : Math.min(0.44, Math.max(0.3, attackInterval * 0.45))
  );

  if (motion.swingProgress < 0) return;

  const spec: Record<typeof theme, { kind: UnitWeaponKind; color: string; scale: number }> = {
    ally_cavalry: { kind: 'spear', color: '#ffe08a', scale: 0.96 },
    enemy_cavalry: { kind: 'saber', color: '#e082a8', scale: 0.96 },
    zhaoyun_mount: { kind: 'spear', color: '#b8f0ff', scale: 1.15 },
    chitu_mount: { kind: 'halberd', color: '#ff7838', scale: 1.2 },
    royal_cavalry: { kind: 'halberd', color: '#ffba38', scale: 1.22 }
  };
  const cfg = spec[theme];

  drawWeaponSwingOverlay(
    ctx,
    cfg.kind,
    10,
    -52 + bodyBobY * 0.72,
    motion.swingProgress,
    0,
    0,
    cfg.scale,
    cfg.color
  );
}

// ---------------------------------------------------------------------------
// 3. 2.5D Rotating Spoked Wooden War-Chariot Wheel (`车轱辘转`)
// ---------------------------------------------------------------------------

/**
 * Renders a photorealistic 2.5D shaded wooden iron-rimmed spoked siege wheel with 8 spokes,
 * forged iron tire + brass rivets, central iron hub, and true distance-coupled rotation!
 */
export function drawRotatingSpokedWheel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  rotAngle: number,
  isFar: boolean,
  aspectX = 0.84
): void {
  ctx.save();
  ctx.translate(cx, cy);
  // Subtle isometric foreshortening so wheel sits authentically in 2.5D perspective
  ctx.scale(aspectX, 1);

  // Soft inner shadow backing behind spokes (no ctx.filter for full 60fps cross-platform speed)
  ctx.fillStyle = isFar ? 'rgba(12, 8, 5, 0.52)' : 'rgba(18, 12, 7, 0.34)';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.92, 0, Math.PI * 2);
  ctx.fill();

  // 8 clearly visible rotating oak spokes
  ctx.save();
  ctx.rotate(rotAngle);
  const spokeCount = 8;
  for (let i = 0; i < spokeCount; i++) {
    const a = (i * Math.PI * 2) / spokeCount;
    const x1 = Math.cos(a) * radius * 0.84;
    const y1 = Math.sin(a) * radius * 0.84;

    // Shaded timber spoke (lit side + shadow side)
    ctx.strokeStyle = isFar
      ? i % 2 === 0
        ? '#593b20'
        : '#422b16'
      : i % 2 === 0
      ? '#94663b'
      : '#734d2a';
    ctx.lineWidth = Math.max(1.6, radius * 0.16);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    // Sunlit wood highlight strip along spoke
    if (!isFar) {
      ctx.strokeStyle = 'rgba(222, 182, 126, 0.58)';
      ctx.lineWidth = Math.max(0.7, radius * 0.055);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(x1 * 0.94, y1 * 0.94);
      ctx.stroke();
    }
  }

  // Rotating iron rim rivets (makes wheel rotation unmistakably crisp at a glance!)
  ctx.fillStyle = isFar ? '#7d838e' : '#d2d9e3';
  for (let i = 0; i < spokeCount; i++) {
    const a = (i * Math.PI * 2) / spokeCount;
    const rx = Math.cos(a) * radius * 0.92;
    const ry = Math.sin(a) * radius * 0.92;
    ctx.beginPath();
    ctx.arc(rx, ry, Math.max(0.85, radius * 0.075), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Thick weathered oak felloe wooden rim
  const woodRim = ctx.createLinearGradient(-radius, -radius, radius, radius);
  woodRim.addColorStop(0, isFar ? '#6e4c2c' : '#ae7d4c');
  woodRim.addColorStop(0.5, isFar ? '#422b16' : '#6c4726');
  woodRim.addColorStop(1, '#24160a');
  ctx.strokeStyle = woodRim;
  ctx.lineWidth = Math.max(2.3, radius * 0.24);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.82, 0, Math.PI * 2);
  ctx.stroke();

  // Outer dark forged-iron tire band catching top-left specular gleam
  const ironTire = ctx.createLinearGradient(-radius, -radius, radius, radius);
  ironTire.addColorStop(0, isFar ? '#5c626e' : '#9aa3b2');
  ironTire.addColorStop(0.45, isFar ? '#262930' : '#3d414b');
  ironTire.addColorStop(1, '#14161a');
  ctx.strokeStyle = ironTire;
  ctx.lineWidth = Math.max(1.5, radius * 0.14);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.95, 0, Math.PI * 2);
  ctx.stroke();

  // Heavy iron-bound wheel axle hub + axle pin
  const hubGrad = ctx.createRadialGradient(-radius * 0.08, -radius * 0.08, 0.5, 0, 0, radius * 0.28);
  hubGrad.addColorStop(0, isFar ? '#7d7870' : '#c2bcb2');
  hubGrad.addColorStop(0.55, isFar ? '#36322d' : '#4e4842');
  hubGrad.addColorStop(1, '#181513');
  ctx.fillStyle = hubGrad;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.27, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// 4. Articulated Enemy Siege Ram (`enemy_ram`: Rolling Wheels + Ramming Beam)
// ---------------------------------------------------------------------------

export interface SiegeRamRenderParams {
  x: number;
  y: number;
  footY: number;
  uid: number;
  time: number;
  attackTimer: number;
  attackInterval: number;
  attackAnim?: number;
  isMoving: boolean;
  isStunned: boolean;
  hitFlash: number;
  /** Travel/attack facing direction: `-1` = West (native PNG), `1` = East (mirrored). Defaults to `-1`. */
  facing?: 1 | -1;
}

/**
 * Renders the Enemy Heavy Siege Ram with:
 * - 4 rotating 2.5D wooden iron-rimmed spoked wheels strictly bound to horizontal travel `x`
 * - Rolling wheel dust puffs beneath the moving rims
 * - Animated iron-headed battering ram log pulling back & violently slamming forward on attack!
 */
export function drawAnimatedSiegeRam(
  ctx: CanvasRenderingContext2D,
  params: SiegeRamRenderParams
): { drawW: number; drawH: number } {
  const {
    x,
    y,
    footY,
    uid,
    time,
    attackTimer,
    attackInterval,
    attackAnim,
    isMoving,
    isStunned,
    hitFlash,
    facing = -1
  } = params;

  const wheelRadius = 11.5;
  const motion = sampleUnitMotion(
    uid,
    x,
    y,
    time,
    attackTimer,
    attackAnim,
    isMoving,
    isStunned,
    0.18,
    Math.min(0.62, Math.max(0.44, attackInterval * 0.38)),
    wheelRadius
  );

  // Native ram geometry faces LEFT (-1); when mirrored for East (`facing === 1`), invert wheel spin so rims roll forward!
  const rotAngle = facing === 1 ? -motion.wheelAngle : motion.wheelAngle;
  const p = motion.swingProgress;

  // Battering log pullback & smash offset (ram-local front is LEFT = -x)
  let ramShiftX = 0;
  let chassisRecoilX = 0;
  let impactFlash = 0;
  if (p >= 0) {
    if (p < 0.38) {
      // Pull heavy log backward (+x) building kinetic energy
      const u = p / 0.38;
      ramShiftX = 9.5 * u * (2 - u);
      chassisRecoilX = 1.6 * u;
    } else if (p < 0.62) {
      // SLAM violently forward (-x)!
      const u = (p - 0.38) / 0.24;
      const snap = Math.pow(u, 0.5);
      ramShiftX = 9.5 - 23.5 * snap; // thrusts -14px forward!
      chassisRecoilX = 1.6 - 4.8 * snap;
      if (u > 0.55) impactFlash = Math.sin(((u - 0.55) / 0.45) * Math.PI);
    } else {
      // Damped return to neutral hang
      const u = (p - 0.62) / 0.38;
      const ease = 1 - Math.pow(1 - u, 2);
      ramShiftX = -14.0 * (1 - ease);
      chassisRecoilX = -3.2 * (1 - ease);
    }
  }

  const img = assets.get('enemy_ram');
  const spriteH = 74;
  const maxW = 98;
  let drawW = 84;
  let drawH = 74;
  if (img) {
    const aspect = img.naturalWidth / img.naturalHeight;
    drawH = spriteH;
    drawW = drawH * aspect;
    if (drawW > maxW) {
      drawW = maxW;
      drawH = drawW / aspect;
    }
  }

  const rumbleY = motion.moveAmp * Math.abs(Math.sin(rotAngle * 2)) * 1.1;
  const stunJitter = isStunned ? Math.sin(time * 34 + uid) * 1.4 : 0;

  ctx.save();
  // Mirror around ram center `x` whenever facing EAST (`+1`), since `enemy_ram.png` natively faces WEST (`-1`)!
  ctx.translate(x + stunJitter, footY);
  if (facing === 1) {
    ctx.scale(-1, 1);
  }
  const cx = chassisRecoilX;
  const leftX = cx - drawW / 2;
  const topY = -drawH - rumbleY;

  // Exact wheel centers matching enemy_ram.png chassis axles
  const farFront = { x: leftX + drawW * 0.215, y: topY + drawH * 0.79, r: drawH * 0.13 };
  const farRear = { x: leftX + drawW * 0.49, y: topY + drawH * 0.72, r: drawH * 0.12 };
  const nearFront = { x: leftX + drawW * 0.655, y: topY + drawH * 0.835, r: drawH * 0.155 };
  const nearRear = { x: leftX + drawW * 0.91, y: topY + drawH * 0.755, r: drawH * 0.145 };

  // 1. Rolling loess wheel dust puffs trailing behind moving rims
  if (motion.moveAmp > 0.15) {
    ctx.save();
    for (const wh of [farFront, nearFront, nearRear]) {
      for (let d = 0; d < 2; d++) {
        const dp = (time * 1.9 + d * 0.5 + wh.x * 0.02 + uid * 0.17) % 1;
        const dx = wh.x + 4 + dp * 18;
        const dy = wh.y + wh.r * 0.75 - dp * 7;
        const dr = 3 + dp * 6.5;
        const a = Math.pow(1 - dp, 1.5) * 0.42 * motion.moveAmp;
        const dg = ctx.createRadialGradient(dx, dy, 1, dx, dy, dr);
        dg.addColorStop(0, `rgba(205, 178, 138, ${a})`);
        dg.addColorStop(1, 'rgba(135, 110, 78, 0)');
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.ellipse(dx, dy, dr * 1.25, dr * 0.75, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // 2. Far-side darkened spoked wheels (BEHIND chassis)
  drawRotatingSpokedWheel(ctx, farRear.x, farRear.y, farRear.r, rotAngle, true, 0.82);
  drawRotatingSpokedWheel(ctx, farFront.x, farFront.y, farFront.r, rotAngle, true, 0.84);

  // 3. Photorealistic Ram Roof & Chassis (with static wheel disks cleanly punched out)
  if (img) {
    const chassis = getRamChassisCutout(img) ?? img;
    ctx.drawImage(chassis, leftX, topY, drawW, drawH);
  }

  // 4. Live Suspended Iron-Bound Battering Ram Beam & Bronze Dragon Head (sways gently while rolling, slams on attack!)
  {
    const idleSway = p < 0 ? Math.sin(rotAngle * 1.4) * 1.6 * motion.moveAmp : 0;
    const beamY = topY + drawH * 0.63;
    const beamLeft = leftX + drawW * 0.025 + ramShiftX + idleSway;
    const beamW = drawW * 0.44;

    ctx.save();
    // Dark iron-banded oak battering log
    const logGrad = ctx.createLinearGradient(beamLeft, beamY - 6, beamLeft, beamY + 6);
    logGrad.addColorStop(0, '#7c5838');
    logGrad.addColorStop(0.5, '#49321f');
    logGrad.addColorStop(1, '#24170d');
    ctx.fillStyle = logGrad;
    ctx.beginPath();
    ctx.roundRect(beamLeft + 9, beamY - 5.2, beamW - 9, 10.4, 2);
    ctx.fill();

    // Forged iron binding straps
    ctx.fillStyle = '#25272e';
    ctx.fillRect(beamLeft + 18, beamY - 5.5, 3.2, 11);
    ctx.fillRect(beamLeft + 30, beamY - 5.5, 3.2, 11);

    // Sculpted bronze dragon battering head slamming forward!
    const headGrad = ctx.createLinearGradient(beamLeft - 5, beamY - 7, beamLeft + 14, beamY + 7);
    headGrad.addColorStop(0, '#d2af68');
    headGrad.addColorStop(0.5, '#806636');
    headGrad.addColorStop(1, '#382a16');
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.moveTo(beamLeft + 13, beamY - 6.6);
    ctx.lineTo(beamLeft - 1, beamY - 5.2);
    ctx.lineTo(beamLeft - 6.5, beamY - 0.5);
    ctx.lineTo(beamLeft - 2.5, beamY + 2.2);
    ctx.lineTo(beamLeft - 5.2, beamY + 4.8);
    ctx.lineTo(beamLeft + 1, beamY + 6.4);
    ctx.lineTo(beamLeft + 13, beamY + 6.4);
    ctx.closePath();
    ctx.fill();

    // Bronze dragon eye & brow glint
    ctx.fillStyle = '#ffe599';
    ctx.beginPath();
    ctx.arc(beamLeft + 2.5, beamY - 2.2, 1.15, 0, Math.PI * 2);
    ctx.fill();

    // Explosive ram impact shockwave & sparks on slam!
    if (impactFlash > 0.05) {
      ctx.globalCompositeOperation = 'lighter';
      const ig = ctx.createRadialGradient(beamLeft - 6, beamY, 1, beamLeft - 6, beamY, 22);
      ig.addColorStop(0, `rgba(255, 240, 180, ${impactFlash * 0.92})`);
      ig.addColorStop(0.5, `rgba(255, 138, 52, ${impactFlash * 0.58})`);
      ig.addColorStop(1, 'rgba(255, 80, 20, 0)');
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.arc(beamLeft - 6, beamY, 22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 5. Near-side sunlit spoked wheels (IN FRONT of chassis axle!)
  drawRotatingSpokedWheel(ctx, nearRear.x, nearRear.y, nearRear.r, rotAngle, false, 0.84);
  drawRotatingSpokedWheel(ctx, nearFront.x, nearFront.y, nearFront.r, rotAngle, false, 0.84);

  // 6. Crisp white-core -> warm impact flash (zero per-hit radialGradient allocation)
  if (hitFlash > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const intensity = Math.min(1, hitFlash / 0.14);
    ctx.fillStyle = intensity > 0.45 ? `rgba(255, 255, 255, ${(intensity * 0.62).toFixed(3)})` : `rgba(255, 210, 150, ${(intensity * 0.52).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(cx, y - footY - 8, 36, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
  return { drawW, drawH };
}

// ---------------------------------------------------------------------------
// 5. Friendly Trebuchet Mechanical Overlay (Recoil Wheels + Whipping Lever Arm)
// ---------------------------------------------------------------------------

export interface TrebuchetMotionState {
  recoilOffsetX: number;
  tilt: number;
  scaleX: number;
  scaleY: number;
  wheelAngle: number;
  armLaunchProgress: number; // 0..1 during boulder launch whip, -1 when resting/winding
  tension: number; // 0..1 winch wind-up right before launch
}

/**
 * Computes Trebuchet launch recoil wheel-roll + mechanical arm whip progress from `actionTimer` / `attackAnim`.
 */
export function computeTrebuchetMotion(
  uid: number,
  x: number,
  y: number,
  time: number,
  actionTimer: number,
  attackAnim: number | undefined
): TrebuchetMotionState {
  const motion = sampleUnitMotion(
    uid + 700000,
    x,
    y,
    time,
    actionTimer,
    attackAnim,
    false,
    false,
    0,
    attackAnim !== undefined ? 0.55 : 0.62,
    9
  );
  const p = motion.swingProgress;
  const idleRock = Math.sin(time * 2.3 + uid) * 0.013;

  if (p >= 0) {
    // Launch recoil cycle: chassis kicks backward (-x left), wheels roll backward, then smoothly roll forward back!
    const recoilCurve =
      p < 0.35
        ? Math.sin((p / 0.35) * (Math.PI / 2)) // sharp kick back
        : Math.cos(((p - 0.35) / 0.65) * (Math.PI / 2)); // smooth roll forward back to rest
    const recoilOffsetX = -5.5 * recoilCurve;
    const wheelAngle = recoilOffsetX / 8.5; // true physical wheel roll matching recoil!
    const tilt = 0.052 * Math.sin(p * Math.PI) + idleRock;

    return {
      recoilOffsetX,
      tilt,
      scaleX: 1 - recoilCurve * 0.02,
      scaleY: 1 + recoilCurve * 0.028,
      wheelAngle,
      armLaunchProgress: p,
      tension: 0
    };
  }

  // Winch wind-up tension right before launch (`actionTimer` dropping from 1.15 -> 0)
  const tension = actionTimer > 0.04 && actionTimer < 1.15 ? 1 - actionTimer / 1.15 : 0;
  const winchTremor = tension > 0.35 ? Math.sin(time * 32 + uid) * 0.45 * tension : 0;
  return {
    recoilOffsetX: winchTremor,
    tilt: -0.028 * tension + idleRock,
    scaleX: 1 + tension * 0.015,
    scaleY: 1 - tension * 0.018,
    wheelAngle: -0.14 * tension + Math.sin(time * 2.3 + uid) * 0.04,
    armLaunchProgress: -1,
    tension
  };
}

/**
 * Draws the Trebuchet's 3 visible rotating wooden iron-rimmed spoked wheels + dynamic
 * high-whipping throwing lever arm during boulder release (Lv.1 launches rough granite rock
 * with pale aerodynamic dust arc; Lv.2+ launches blazing fire/meteor boulders with fiery sparks).
 */
export function drawTrebuchetMechanicalOverlay(
  ctx: CanvasRenderingContext2D,
  leftX: number,
  topY: number,
  drawW: number,
  drawH: number,
  state: TrebuchetMotionState,
  time: number,
  uid: number,
  level = 1
): void {
  const isFireTier = level >= 2;
  // 1. Live wooden iron-rimmed spoked base wheels rolling backward on launch recoil & rolling back forward!
  const wheelBackLeft = { x: leftX + drawW * 0.195, y: topY + drawH * 0.645, r: drawW * 0.088 };
  const wheelNear = { x: leftX + drawW * 0.65, y: topY + drawH * 0.885, r: drawW * 0.095 };
  const wheelFarRight = { x: leftX + drawW * 0.93, y: topY + drawH * 0.725, r: drawW * 0.082 };

  drawRotatingSpokedWheel(ctx, wheelFarRight.x, wheelFarRight.y, wheelFarRight.r, state.wheelAngle, true, 0.82);
  drawRotatingSpokedWheel(ctx, wheelBackLeft.x, wheelBackLeft.y, wheelBackLeft.r, state.wheelAngle, false, 0.84);
  drawRotatingSpokedWheel(ctx, wheelNear.x, wheelNear.y, wheelNear.r, state.wheelAngle, false, 0.86);

  // Recoil wheel dust puff when firing!
  if (state.armLaunchProgress >= 0 && state.armLaunchProgress < 0.55) {
    const u = state.armLaunchProgress / 0.55;
    const a = Math.pow(1 - u, 1.4) * 0.48;
    ctx.save();
    for (const wh of [wheelBackLeft, wheelNear]) {
      const dx = wh.x + u * 10;
      const dy = wh.y + wh.r * 0.7 - u * 5;
      const dr = 3 + u * 6;
      const g = ctx.createRadialGradient(dx, dy, 1, dx, dy, dr);
      g.addColorStop(0, `rgba(210, 184, 144, ${a})`);
      g.addColorStop(1, 'rgba(150, 120, 82, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(dx, dy, dr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 2. High-whipping overhead throwing lever arm + sling stone & tier-appropriate release arc!
  if (state.armLaunchProgress >= 0) {
    const p = state.armLaunchProgress;
    const pivotX = leftX + drawW * 0.555;
    const pivotY = topY + drawH * 0.165;

    // Lever arm whips rapidly from cocked left-down (-2.85 rad) UP & OVER toward right (+0.35 rad) then rebounds!
    let armAng: number;
    if (p < 0.36) {
      const u = Math.pow(p / 0.36, 0.58);
      armAng = -2.92 + 2.35 * u; // whips high overhead to ~ -33 deg!
    } else {
      const u = (p - 0.36) / 0.64;
      const ease = 1 - Math.pow(1 - u, 2.2);
      armAng = -0.57 - 2.35 * ease; // rebounds smoothly back down to horizontal
    }

    const longArm = drawW * 0.48;
    const shortArm = drawW * 0.22;

    ctx.save();
    ctx.translate(pivotX, pivotY);
    ctx.rotate(armAng);

    // Shaded iron-banded oak throwing lever beam
    const beamGrad = ctx.createLinearGradient(0, -3.5, 0, 3.5);
    beamGrad.addColorStop(0, '#9c7344');
    beamGrad.addColorStop(0.55, '#593d20');
    beamGrad.addColorStop(1, '#2b1b0d');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.roundRect(-shortArm, -3.2, longArm + shortArm, 6.4, 2);
    ctx.fill();

    // Forged iron bands on lever beam
    ctx.fillStyle = '#24262c';
    ctx.fillRect(-4, -3.5, 8, 7);
    ctx.fillRect(longArm * 0.52, -3.3, 3.2, 6.6);
    ctx.fillRect(longArm * 0.88, -3.3, 3.2, 6.6);

    // Trailing sling leather rope + mini angular granite stone seated in pouch during first 22% of whip!
    const tipX = longArm;
    ctx.strokeStyle = '#9e7c4c';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(tipX, 0);
    ctx.quadraticCurveTo(tipX + 6, 8, tipX + 2, 13.5);
    ctx.stroke();

    if (p < 0.22) {
      const sx = tipX + 2.2;
      const sy = 14;
      const rockGrad = ctx.createLinearGradient(sx - 5, sy - 5, sx + 5, sy + 5);
      if (level >= 4) {
        rockGrad.addColorStop(0, '#6a6270');
        rockGrad.addColorStop(0.6, '#2e2934');
        rockGrad.addColorStop(1, '#121016');
      } else if (isFireTier) {
        rockGrad.addColorStop(0, '#9c8f80');
        rockGrad.addColorStop(0.55, '#5a5047');
        rockGrad.addColorStop(1, '#26201c');
      } else {
        rockGrad.addColorStop(0, '#c2b8a8');
        rockGrad.addColorStop(0.55, '#786f64');
        rockGrad.addColorStop(1, '#322d27');
      }
      ctx.fillStyle = rockGrad;
      ctx.beginPath();
      ctx.moveTo(sx - 5.2, sy - 1.5);
      ctx.lineTo(sx - 2.4, sy - 5.0);
      ctx.lineTo(sx + 2.8, sy - 4.4);
      ctx.lineTo(sx + 5.6, sy - 0.8);
      ctx.lineTo(sx + 3.8, sy + 4.4);
      ctx.lineTo(sx - 1.8, sy + 5.2);
      ctx.lineTo(sx - 5.0, sy + 2.6);
      ctx.closePath();
      ctx.fill();

      // Sunlit chisel facet on loaded stone
      ctx.fillStyle = isFireTier ? 'rgba(255, 138, 42, 0.55)' : 'rgba(222, 214, 200, 0.52)';
      ctx.beginPath();
      ctx.moveTo(sx - 4.0, sy - 1.2);
      ctx.lineTo(sx - 1.8, sy - 4.2);
      ctx.lineTo(sx + 2.0, sy - 3.6);
      ctx.lineTo(sx - 0.6, sy - 0.6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Release apex arc: Lv.1 uses crisp pale dust-white wind whip; Lv.2+ uses blazing fire flash!
    if (p > 0.12 && p < 0.62) {
      const flash = Math.sin(((p - 0.12) / 0.5) * Math.PI);
      const relX = pivotX + Math.cos(armAng) * longArm;
      const relY = pivotY + Math.sin(armAng) * longArm;

      ctx.save();
      if (isFireTier) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(255, 206, 108, ${flash * 0.72})`;
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(pivotX, pivotY, longArm * 0.96, -2.5, Math.min(-0.4, armAng + 0.15));
        ctx.stroke();

        const rg = ctx.createRadialGradient(relX, relY, 1, relX, relY, 15);
        rg.addColorStop(0, `rgba(255, 245, 192, ${flash * 0.88})`);
        rg.addColorStop(0.5, `rgba(255, 134, 34, ${flash * 0.55})`);
        rg.addColorStop(1, 'rgba(255, 60, 10, 0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(relX, relY, 15, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Lv.1 pure mechanical stone throw: pale dust-white wind-breaking whip arc + stone dust burst
        ctx.strokeStyle = `rgba(235, 228, 215, ${flash * 0.62})`;
        ctx.lineWidth = 2.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(pivotX, pivotY, longArm * 0.96, -2.5, Math.min(-0.4, armAng + 0.15));
        ctx.stroke();

        ctx.strokeStyle = `rgba(186, 174, 156, ${flash * 0.36})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(pivotX, pivotY, longArm * 0.86, -2.35, Math.min(-0.45, armAng + 0.08));
        ctx.stroke();

        const dg = ctx.createRadialGradient(relX, relY, 1, relX, relY, 13);
        dg.addColorStop(0, `rgba(232, 224, 210, ${flash * 0.52})`);
        dg.addColorStop(0.6, `rgba(166, 154, 138, ${flash * 0.28})`);
        dg.addColorStop(1, 'rgba(130, 118, 102, 0)');
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.arc(relX, relY, 13, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  } else {
    void time;
    void uid;
  }
}
