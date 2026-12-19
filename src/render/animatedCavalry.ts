import { platformEnv } from '../platform/env';
import { AssetKey, assets } from './assets';
import { drawMountedAttackOverlay, getAssetNativeFacing } from './animatedUnits';

export type CavalryTheme =
  | 'ally_cavalry'
  | 'enemy_cavalry'
  | 'zhaoyun_mount'
  | 'chitu_mount'
  | 'royal_cavalry';

export interface CavalryRenderParams {
  x: number;
  y: number;
  footY: number;
  uid: number;
  time: number;
  theme: CavalryTheme;
  /** Explicit moving override; if omitted, inferred smoothly from per-uid x/y velocity */
  isMoving?: boolean;
  /** Optional movement speed hint in px/s */
  speedHint?: number;
  /** Freezes gallop with stunned brace tremor */
  isStunned?: boolean;
  /** Remaining attack cooldown in seconds */
  attackTimer?: number;
  /** Full attack interval in seconds (used to detect fresh strike lunge) */
  attackInterval?: number;
  /** Explicit attack animation countdown timer from GameEngine */
  attackAnim?: number;
  /** Zhao Yun dash timer (>0 intensifies gallop + silver dragon aura) */
  dashTimer?: number;
  /** Hero skill surge timer */
  skillAnimTimer?: number;
  /** Hit flash timer (>0 renders warm impact flash) */
  hitFlash?: number;
  /** Overall scale multiplier (defaults: 1.0 for cavalry, 1.14 for Zhao Yun's Dragon-Steed) */
  scale?: number;
  /** Facing direction: 1 = right, -1 = left. Defaults by theme */
  facing?: 1 | -1;
  /** Optional gallop phase offset in radians (used for dash afterimages) */
  phaseOffset?: number;
  /** Skip dust & contact shadow when rendering translucent afterimages */
  isAfterimage?: boolean;
}

interface HorsePalette {
  coatDark: string;
  coatMid: string;
  coatLit: string;
  coatFarDark: string;
  coatFarMid: string;
  bellyShadow: string;
  sockDark: string;
  sockMid: string;
  hoofDark: string;
  hoofLit: string;
  shoeMetal: string;
  maneDark: string;
  maneMid: string;
  maneLit: string;
  bardingDark: string;
  bardingMid: string;
  bardingLit: string;
  bardingRim: string;
  strapColor: string;
  tasselDark: string;
  tasselLit: string;
  saddleDark: string;
  saddleLit: string;
  dustCore: string;
  dustEdge: string;
  sparkColor: string | null;
}

const PALETTES: Record<CavalryTheme, HorsePalette> = {
  ally_cavalry: {
    coatDark: '#3c1a0c',
    coatMid: '#7d3a1a',
    coatLit: '#bb6330',
    coatFarDark: '#2a1107',
    coatFarMid: '#562510',
    bellyShadow: 'rgba(26, 10, 4, 0.72)',
    sockDark: '#1f100a',
    sockMid: '#3a1f14',
    hoofDark: '#171310',
    hoofLit: '#3c342e',
    shoeMetal: '#999287',
    maneDark: '#361608',
    maneMid: '#6f3316',
    maneLit: '#b36130',
    bardingDark: '#47331a',
    bardingMid: '#91703d',
    bardingLit: '#d8b46d',
    bardingRim: '#f0d799',
    strapColor: '#2d1910',
    tasselDark: '#7c1216',
    tasselLit: '#d12c2c',
    saddleDark: '#46291a',
    saddleLit: '#875736',
    dustCore: 'rgba(214, 186, 144, 0.48)',
    dustEdge: 'rgba(148, 118, 82, 0)',
    sparkColor: null
  },
  enemy_cavalry: {
    coatDark: '#0f1014',
    coatMid: '#22242c',
    coatLit: '#464a58',
    coatFarDark: '#09090c',
    coatFarMid: '#16171d',
    bellyShadow: 'rgba(6, 6, 10, 0.82)',
    sockDark: '#0a0a0d',
    sockMid: '#1a1b22',
    hoofDark: '#101114',
    hoofLit: '#2e313a',
    shoeMetal: '#7b818f',
    maneDark: '#08080b',
    maneMid: '#1f212a',
    maneLit: '#4a4e5e',
    bardingDark: '#1b1d23',
    bardingMid: '#454954',
    bardingLit: '#868d9c',
    bardingRim: '#b5bccb',
    strapColor: '#43181e',
    tasselDark: '#3a1324',
    tasselLit: '#7a2542',
    saddleDark: '#2b141a',
    saddleLit: '#542630',
    dustCore: 'rgba(182, 160, 134, 0.44)',
    dustEdge: 'rgba(116, 98, 78, 0)',
    sparkColor: null
  },
  zhaoyun_mount: {
    coatDark: '#7a8ba0',
    coatMid: '#cfdbe7',
    coatLit: '#f9fcff',
    coatFarDark: '#5b6c82',
    coatFarMid: '#9eb0c4',
    bellyShadow: 'rgba(68, 86, 112, 0.56)',
    sockDark: '#8798ac',
    sockMid: '#bccad9',
    hoofDark: '#262f3b',
    hoofLit: '#576578',
    shoeMetal: '#dff2ff',
    maneDark: '#95adc6',
    maneMid: '#dceaf7',
    maneLit: '#ffffff',
    bardingDark: '#0f2d52',
    bardingMid: '#1d5694',
    bardingLit: '#4998e0',
    bardingRim: '#e7f2ff',
    strapColor: '#243a58',
    tasselDark: '#8a1e24',
    tasselLit: '#e04842',
    saddleDark: '#123154',
    saddleLit: '#3876b5',
    dustCore: 'rgba(202, 232, 250, 0.50)',
    dustEdge: 'rgba(145, 200, 235, 0)',
    sparkColor: '#9ce6ff'
  },
  chitu_mount: {
    coatDark: '#470d08',
    coatMid: '#9f2014',
    coatLit: '#e84d22',
    coatFarDark: '#300705',
    coatFarMid: '#6e140c',
    bellyShadow: 'rgba(38, 6, 4, 0.78)',
    sockDark: '#260806',
    sockMid: '#5a160e',
    hoofDark: '#1c0b09',
    hoofLit: '#4c1e16',
    shoeMetal: '#ffae42',
    maneDark: '#591108',
    maneMid: '#cc3514',
    maneLit: '#ff9d2e',
    bardingDark: '#1c1518',
    bardingMid: '#4f1b1f',
    bardingLit: '#b83226',
    bardingRim: '#f4c65d',
    strapColor: '#291214',
    tasselDark: '#7a0e12',
    tasselLit: '#ff4824',
    saddleDark: '#261014',
    saddleLit: '#6c2420',
    dustCore: 'rgba(255, 162, 82, 0.52)',
    dustEdge: 'rgba(185, 58, 22, 0)',
    sparkColor: '#ffae38'
  },
  royal_cavalry: {
    coatDark: '#121319',
    coatMid: '#262834',
    coatLit: '#50556a',
    coatFarDark: '#090a0e',
    coatFarMid: '#181a22',
    bellyShadow: 'rgba(8, 8, 12, 0.84)',
    sockDark: '#0f1016',
    sockMid: '#232530',
    hoofDark: '#171513',
    hoofLit: '#423b32',
    shoeMetal: '#ffd866',
    maneDark: '#141218',
    maneMid: '#3a2c1c',
    maneLit: '#d8ab4c',
    bardingDark: '#1e1913',
    bardingMid: '#6b5122',
    bardingLit: '#e6be58',
    bardingRim: '#fff0a8',
    strapColor: '#361418',
    tasselDark: '#8c1a16',
    tasselLit: '#ffaa38',
    saddleDark: '#361614',
    saddleLit: '#9c6c28',
    dustCore: 'rgba(255, 208, 118, 0.50)',
    dustEdge: 'rgba(176, 126, 44, 0)',
    sparkColor: '#ffd466'
  }
};

interface MotionTrack {
  lastX: number;
  lastY: number;
  lastTime: number;
  smoothSpeed: number;
  cycle: number;
  movingBlend: number;
}

const motionMap = new Map<number, MotionTrack>();
let lastPruneTime = 0;

export function clearCavalryMotionCache(): void {
  motionMap.clear();
}

function sampleMotion(
  uid: number,
  x: number,
  y: number,
  time: number,
  explicitMoving: boolean | undefined,
  speedHint: number,
  isStunned: boolean,
  isDash: boolean,
  isAfterimage: boolean
): MotionTrack {
  let track = motionMap.get(uid);
  if (!track) {
    track = {
      lastX: x,
      lastY: y,
      lastTime: time,
      smoothSpeed: explicitMoving === false ? 0 : speedHint,
      cycle: (uid * 1.73) % (Math.PI * 2),
      movingBlend: explicitMoving === false ? 0 : 1
    };
    motionMap.set(uid, track);
    return track;
  }

  if (isAfterimage) {
    return track;
  }

  const rawDt = time - track.lastTime;
  if (rawDt <= 0.0001) {
    return track;
  }

  const dt = Math.min(0.06, rawDt);
  if (rawDt > 0.35) {
    // Resumed after pause or tab switch: sync position without jump
    track.lastX = x;
    track.lastY = y;
    track.lastTime = time;
    return track;
  }

  const dist = Math.hypot(x - track.lastX, y - track.lastY);
  const instSpeed = dist / dt;
  track.smoothSpeed += (instSpeed - track.smoothSpeed) * Math.min(1, dt * 11);

  const inferredMoving = explicitMoving !== undefined ? explicitMoving : track.smoothSpeed > 8;
  const targetBlend = isStunned ? 0 : isDash || inferredMoving ? 1 : 0.42;
  track.movingBlend += (targetBlend - track.movingBlend) * Math.min(1, dt * 8);

  if (!isStunned) {
    // Full gallop runs at lively 4-beat cadence (~2.25 cycles/sec); combat prance at slower cadence
    const effectiveSpd = isDash ? Math.max(150, speedHint * 1.6) : Math.max(track.smoothSpeed, inferredMoving ? speedHint : 0);
    const omega = inferredMoving || isDash
      ? 10.6 + Math.min(7.5, effectiveSpd * 0.048)
      : 6.8;
    track.cycle += dt * omega;
  }

  track.lastX = x;
  track.lastY = y;
  track.lastTime = time;

  if (motionMap.size > 180 && time - lastPruneTime > 4) {
    lastPruneTime = time;
    for (const [key, val] of motionMap) {
      if (time - val.lastTime > 6) {
        motionMap.delete(key);
      }
    }
  }

  return track;
}

/**
 * Computes sharp combat lance/spear thrust impulse right after an attack triggers.
 * Returns 0..1 peak right after attackTimer resets to attackInterval, plus subtle anticipation <0.
 */
function computeStrikeImpulse(attackTimer?: number, attackInterval?: number): number {
  if (attackTimer === undefined || !attackInterval || attackInterval <= 0.1) return 0;
  const elapsed = attackInterval - attackTimer;
  if (elapsed >= 0 && elapsed < 0.28) {
    const t = elapsed / 0.28;
    // Fast forward punch peaking around t=0.22, smooth damped return
    return Math.sin(Math.pow(t, 0.55) * Math.PI);
  }
  // Subtle wind-up pull-back just before strike
  if (attackTimer > 0 && attackTimer < 0.14) {
    const w = 1 - attackTimer / 0.14;
    return -0.22 * w * w;
  }
  return 0;
}

// ---------------------------------------------------------------------------
// Offscreen Feathered Rider Cutout Cache (zero-seam photorealistic compositing)
// ---------------------------------------------------------------------------

interface CutoutSpec {
  poly: Array<[number, number]>;
  featherBottomStart?: number;
  featherBottomEnd?: number;
}

const RIDER_CUTOUT_SPECS: Record<CavalryTheme, CutoutSpec> = {
  // Keeps rider helmet/plume, billowing crimson cape, armored torso/tasset/boot, and full couched lance+pennant
  ally_cavalry: {
    poly: [
      [0.19, 0.37],
      [0.21, 0.18],
      [0.43, 0.0],
      [0.60, 0.0],
      [0.60, 0.155],
      [1.0, 0.10],
      [1.0, 0.22],
      [0.60, 0.265],
      [0.585, 0.36],
      [0.555, 0.44],
      [0.535, 0.635],
      [0.425, 0.635],
      [0.395, 0.475],
      [0.34, 0.38]
    ]
  },
  // Keeps dark steel Tiger-Leopard rider, plumed helmet, billowing crimson-purple cape, tasset & stirrup boot
  enemy_cavalry: {
    poly: [
      [0.47, 0.27],
      [0.47, 0.0],
      [0.64, 0.0],
      [0.68, 0.10],
      [0.92, 0.14],
      [0.92, 0.315],
      [0.70, 0.315],
      [0.685, 0.48],
      [0.68, 0.65],
      [0.57, 0.65],
      [0.525, 0.45],
      [0.485, 0.36]
    ]
  },
  // Keeps Zhao Yun's feathered helmet, billowing sapphire cape, silver armor, dragon spear & lamellar skirt
  zhaoyun_mount: {
    poly: [
      [0.0, 0.0],
      [1.0, 0.0],
      [1.0, 0.72],
      [0.64, 0.74],
      [0.47, 0.765],
      [0.27, 0.74],
      [0.0, 0.68]
    ],
    featherBottomStart: 0.70,
    featherBottomEnd: 0.77
  },
  // Keeps Lu Bu's sweeping golden pheasant crown, lion-pauldron black/gold armor, cape, Sky Piercer Halberd & tassets
  chitu_mount: {
    poly: [
      [0.0, 0.0],
      [1.0, 0.0],
      [1.0, 0.70],
      [0.72, 0.72],
      [0.50, 0.755],
      [0.24, 0.735],
      [0.0, 0.75]
    ],
    featherBottomStart: 0.68,
    featherBottomEnd: 0.755
  },
  // Tier-4 Royal Obsidian-Gold Guard Cavalry uses ally_cavalry rider + gilded lance cutout
  royal_cavalry: {
    poly: [
      [0.19, 0.37],
      [0.21, 0.18],
      [0.43, 0.0],
      [0.60, 0.0],
      [0.60, 0.155],
      [1.0, 0.10],
      [1.0, 0.22],
      [0.60, 0.265],
      [0.585, 0.36],
      [0.555, 0.44],
      [0.535, 0.635],
      [0.425, 0.635],
      [0.395, 0.475],
      [0.34, 0.38]
    ]
  }
};

const cutoutCache = new WeakMap<HTMLImageElement, HTMLCanvasElement>();

function getRiderCutout(theme: CavalryTheme, img: HTMLImageElement): HTMLCanvasElement | null {
  const existing = cutoutCache.get(img);
  if (existing) return existing;

  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (w <= 0 || h <= 0) return null;

  const canvas = platformEnv.canvas.createOffscreenCanvas(w, h);
  if (!canvas) return null;
  const cctx = canvas.getContext('2d');
  if (!cctx) return null;

  const spec = RIDER_CUTOUT_SPECS[theme];

  // Build polygon clipping mask
  cctx.save();
  cctx.beginPath();
  spec.poly.forEach(([ux, uy], i) => {
    const px = ux * w;
    const py = uy * h;
    if (i === 0) cctx.moveTo(px, py);
    else cctx.lineTo(px, py);
  });
  cctx.closePath();
  cctx.clip();
  cctx.drawImage(img, 0, 0, w, h);
  cctx.restore();

  // Optional soft vertical bottom feather along Zhao Yun's lamellar saddle skirt
  if (spec.featherBottomStart !== undefined && spec.featherBottomEnd !== undefined) {
    cctx.save();
    cctx.globalCompositeOperation = 'destination-in';
    const startStop = Math.max(0, Math.min(1, spec.featherBottomStart));
    const endStop = Math.max(startStop + 0.001, Math.min(1, spec.featherBottomEnd));
    const midStop = startStop + (endStop - startStop) * 0.65;
    const grad = cctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(startStop, 'rgba(255,255,255,1)');
    grad.addColorStop(midStop, 'rgba(255,255,255,0.82)');
    grad.addColorStop(endStop, 'rgba(255,255,255,0)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    cctx.fillStyle = grad;
    cctx.fillRect(0, 0, w, h);
    cctx.restore();
  }

  cutoutCache.set(img, canvas);
  return canvas;
}

// ---------------------------------------------------------------------------
// Volumetric Organic Limb & Anatomy Primitives (ZERO cartoon outlines)
// ---------------------------------------------------------------------------

/**
 * Draws a tapered, shaded anatomical limb segment with slight organic muscle curvature.
 */
function drawTaperedLimb(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  r0: number,
  r1: number,
  litColor: string,
  midColor: string,
  darkColor: string,
  bulge = 0.08
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  if (len < 0.01) return;

  // Normal pointing roughly forward/up-lit side
  const nx = dy / len;
  const ny = -dx / len;

  const mx = (x0 + x1) * 0.5;
  const my = (y0 + y1) * 0.5;
  const rMid = (r0 + r1) * 0.5;

  const grad = ctx.createLinearGradient(
    mx + nx * rMid,
    my + ny * rMid,
    mx - nx * rMid,
    my - ny * rMid
  );
  grad.addColorStop(0, litColor);
  grad.addColorStop(0.48, midColor);
  grad.addColorStop(1, darkColor);

  ctx.fillStyle = grad;
  ctx.beginPath();
  // Start joint cap
  ctx.moveTo(x0 + nx * r0, y0 + ny * r0);
  // Front muscular edge
  ctx.quadraticCurveTo(
    mx + nx * (rMid + len * bulge),
    my + ny * (rMid + len * bulge),
    x1 + nx * r1,
    y1 + ny * r1
  );
  // End joint round cap
  ctx.quadraticCurveTo(
    x1 + (dx / len) * r1 * 0.85,
    y1 + (dy / len) * r1 * 0.85,
    x1 - nx * r1,
    y1 - ny * r1
  );
  // Back tendon edge
  ctx.quadraticCurveTo(
    mx - nx * (rMid * 0.92),
    my - ny * (rMid * 0.92),
    x0 - nx * r0,
    y0 - ny * r0
  );
  // Start cap closure
  ctx.quadraticCurveTo(
    x0 - (dx / len) * r0 * 0.85,
    y0 - (dy / len) * r0 * 0.85,
    x0 + nx * r0,
    y0 + ny * r0
  );
  ctx.closePath();
  ctx.fill();
}

/**
 * Draws a sculpted iron-shod horse hoof angled cleanly along the pastern direction.
 */
function drawHoof(
  ctx: CanvasRenderingContext2D,
  fx: number,
  fy: number,
  angle: number,
  pal: HorsePalette,
  isFar: boolean
): void {
  ctx.save();
  ctx.translate(fx, fy);
  ctx.rotate(angle * 0.55);

  const grad = ctx.createLinearGradient(-2.5, -2, 3, 3.5);
  grad.addColorStop(0, isFar ? pal.hoofDark : pal.hoofLit);
  grad.addColorStop(1, pal.hoofDark);
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.moveTo(-2.2, -1.0);
  ctx.lineTo(2.4, -0.8);
  ctx.lineTo(3.4, 3.2);
  ctx.lineTo(-2.5, 3.2);
  ctx.closePath();
  ctx.fill();

  // Metallic horseshoe rim glint along sole
  ctx.fillStyle = isFar ? 'rgba(130, 128, 125, 0.5)' : pal.shoeMetal;
  ctx.fillRect(-2.4, 2.5, 5.6, 1.0);

  ctx.restore();
}

interface LegJoints {
  hipX: number;
  hipY: number;
  midX: number;
  midY: number;
  fetX: number;
  fetY: number;
  hoofX: number;
  hoofY: number;
  pasternAngle: number;
  groundContact: number; // 0..1 proximity to ground for shadows/dust
}

function computeForeleg(
  originX: number,
  originY: number,
  phase: number,
  amp: number
): LegJoints {
  const L1 = 13.5; // shoulder -> knee
  const L2 = 12.2; // knee -> fetlock
  const L3 = 4.6;  // fetlock -> hoof

  const s = Math.sin(phase);
  const c = Math.cos(phase - 0.18);
  const swing = Math.max(0, c);

  // Upper arm sweeps smoothly between forward reach and backward drive
  const a1 = 0.08 + (0.68 * s + 0.09 * Math.sin(2 * phase)) * amp;
  // Carpal knee folds tightly BACKWARD during forward recovery swing, straightens before strike
  const kneeFold = 0.08 + (1.16 * Math.pow(swing, 1.15)) * (0.45 + 0.55 * amp);
  const a2 = a1 - kneeFold;
  // Fetlock cushions slightly forward on stance, flicks back during lift
  const a3 = a2 + 0.16 - 0.52 * swing * amp;

  const midX = originX + Math.sin(a1) * L1;
  const midY = originY + Math.cos(a1) * L1;
  const fetX = midX + Math.sin(a2) * L2;
  const fetY = midY + Math.cos(a2) * L2;
  const hoofX = fetX + Math.sin(a3) * L3;
  const hoofY = Math.min(1.5, fetY + Math.cos(a3) * L3);

  const groundContact = Math.max(0, Math.min(1, 1 - Math.abs(hoofY) / 9));

  return {
    hipX: originX,
    hipY: originY,
    midX,
    midY,
    fetX,
    fetY,
    hoofX,
    hoofY,
    pasternAngle: a3,
    groundContact
  };
}

function computeHindleg(
  originX: number,
  originY: number,
  phase: number,
  amp: number
): LegJoints {
  const L1 = 14.0; // hip -> hock
  const L2 = 12.8; // hock -> fetlock
  const L3 = 4.6;  // fetlock -> hoof

  const s = Math.sin(phase);
  const swing = Math.max(0, Math.cos(phase - 0.12));

  // Muscular gaskin sweeps deep under belly and drives powerfully backward (-48 deg rear extension)
  const h1 = -0.34 + (0.56 * Math.sin(phase - 0.14) - 0.06 * Math.cos(2 * phase)) * amp;
  // Hock bends FORWARD (+angle) strongly during swing recovery & reach, opens on rear kick-off
  const hockFlex =
    0.22 +
    (0.62 * Math.pow(0.5 + 0.5 * Math.sin(phase + 0.55), 1.15) + 0.34 * swing) *
      (0.45 + 0.55 * amp);
  const h2 = h1 + hockFlex;
  const h3 = h2 + 0.12 - 0.55 * swing * amp;

  // Stifle compresses slightly during recovery swing so hind hoof clears the ground cleanly
  const hipLiftY = originY - 3.6 * swing * amp;

  const midX = originX + Math.sin(h1) * L1;
  const midY = hipLiftY + Math.cos(h1) * L1;
  const fetX = midX + Math.sin(h2) * L2;
  const fetY = midY + Math.cos(h2) * L2;
  const hoofX = fetX + Math.sin(h3) * L3;
  const hoofY = Math.min(1.5, fetY + Math.cos(h3) * L3);

  const groundContact = Math.max(0, Math.min(1, 1 - Math.abs(hoofY) / 9 + (s < -0.2 ? 0.15 : 0)));

  return {
    hipX: originX,
    hipY: originY,
    midX,
    midY,
    fetX,
    fetY,
    hoofX,
    hoofY,
    pasternAngle: h3,
    groundContact: Math.min(1, groundContact)
  };
}

function drawArticulatedLeg(
  ctx: CanvasRenderingContext2D,
  leg: LegJoints,
  pal: HorsePalette,
  isHind: boolean,
  isFar: boolean
): void {
  const upperLit = isFar ? pal.coatFarMid : pal.coatLit;
  const upperMid = isFar ? pal.coatFarMid : pal.coatMid;
  const upperDark = isFar ? pal.coatFarDark : pal.coatDark;

  const lowerLit = isFar ? pal.coatFarMid : pal.sockMid;
  const lowerMid = isFar ? pal.coatFarDark : pal.sockMid;
  const lowerDark = isFar ? pal.coatFarDark : pal.sockDark;

  // 1. Upper muscular forearm / gaskin-thigh
  drawTaperedLimb(
    ctx,
    leg.hipX,
    leg.hipY,
    leg.midX,
    leg.midY,
    isHind ? 6.8 : 5.4,
    isHind ? 3.2 : 2.8,
    upperLit,
    upperMid,
    upperDark,
    isHind ? 0.14 : 0.09
  );

  // Subtle bony joint knot (hock / carpal knee)
  ctx.fillStyle = upperMid;
  ctx.beginPath();
  ctx.arc(leg.midX, leg.midY, isHind ? 3.0 : 2.6, 0, Math.PI * 2);
  ctx.fill();

  // 2. Slim sinewy cannon bone / lower shin
  drawTaperedLimb(
    ctx,
    leg.midX,
    leg.midY,
    leg.fetX,
    leg.fetY,
    isHind ? 2.6 : 2.4,
    1.85,
    lowerLit,
    lowerMid,
    lowerDark,
    0.03
  );

  // Subtle fetlock tuft
  ctx.fillStyle = lowerDark;
  ctx.beginPath();
  ctx.arc(leg.fetX, leg.fetY, 2.1, 0, Math.PI * 2);
  ctx.fill();

  // 3. Pastern connecting fetlock to hoof
  drawTaperedLimb(
    ctx,
    leg.fetX,
    leg.fetY,
    leg.hoofX,
    leg.hoofY,
    1.85,
    1.9,
    lowerLit,
    lowerDark,
    pal.hoofDark,
    0.0
  );

  // 4. Iron-shod hoof
  drawHoof(ctx, leg.hoofX, leg.hoofY, leg.pasternAngle, pal, isFar);
}

/**
 * Procedural deterministic hoof-strike dust puffs kicked up behind galloping hooves.
 */
function drawHoofDustPuffs(
  ctx: CanvasRenderingContext2D,
  cycle: number,
  amp: number,
  pal: HorsePalette,
  uid: number,
  isDash: boolean
): void {
  if (amp < 0.25) return;

  // 4-beat hoof strike phases matching far-hind, near-hind, far-fore, near-fore push-offs
  const strikeOffsets = [
    { offset: 0.0, baseX: -14, scale: 1.05 },
    { offset: 0.17 * Math.PI * 2, baseX: -10, scale: 1.15 },
    { offset: 0.48 * Math.PI * 2, baseX: 11, scale: 0.95 },
    { offset: 0.65 * Math.PI * 2, baseX: 15, scale: 1.05 }
  ];

  ctx.save();
  for (let i = 0; i < strikeOffsets.length; i++) {
    const st = strikeOffsets[i];
    // Progress 0..1 starting right after stance push-off (phase ~ 1.18*pi)
    const raw = ((cycle + st.offset - Math.PI * 1.18) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const t = raw / (Math.PI * 2);
    if (t > 0.72) continue;

    const u = t / 0.72; // 0..1 puff lifetime
    const jitter = Math.sin(uid * 3.1 + i * 2.7) * 3.5;
    const px = st.baseX - u * (24 + amp * 12) + jitter;
    const py = -1.5 - u * (7.5 + amp * 3.5) + Math.sin(u * Math.PI) * -2.2;
    const r = (3.2 + u * 10.5) * st.scale * (0.55 + 0.45 * amp);
    const alpha = Math.pow(1 - u, 1.45) * (isDash ? 0.85 : 0.68) * Math.min(1, amp * 1.15);

    if (alpha < 0.03) continue;

    ctx.globalAlpha = alpha;
    const g = ctx.createRadialGradient(px, py - r * 0.2, r * 0.12, px, py, r);
    g.addColorStop(0, pal.dustCore);
    g.addColorStop(1, pal.dustEdge);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(px, py, r * 1.25, r * 0.78, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Kicked loess dirt flecks or Zhao Yun dragon sparks
    if (u < 0.45) {
      const fx = st.baseX - u * 18 + jitter * 0.7;
      const fy = -3 - Math.sin((u / 0.45) * Math.PI) * 9;
      ctx.globalAlpha = (1 - u / 0.45) * 0.75;
      ctx.fillStyle = pal.sparkColor ?? '#6d5034';
      ctx.beginPath();
      ctx.arc(fx, fy, pal.sparkColor ? 1.8 : 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * Multi-segment animated flowing horse tail streaming in the wind.
 */
function drawFlowingTail(
  ctx: CanvasRenderingContext2D,
  rootX: number,
  rootY: number,
  cycle: number,
  amp: number,
  pal: HorsePalette
): void {
  const segs = 5;
  const pts: Array<{ x: number; y: number }> = [{ x: rootX, y: rootY }];

  let cx = rootX;
  let cy = rootY;
  for (let i = 1; i <= segs; i++) {
    const t = i / segs;
    const wave = Math.sin(cycle - i * 0.78) * (2.1 + t * 3.8) * (0.5 + 0.5 * amp);
    const windStretch = 4.6 + amp * 2.1;
    cx -= windStretch;
    cy += (i === 1 ? 0.8 : i === 2 ? 2.4 : 1.7 - amp * 0.9) + wave * 0.48;
    pts.push({ x: cx, y: cy });
  }

  // Draw 3 layered volumetric hair ribbons (shadow base, rich body, sunlit upper strands)
  const layers = [
    { color: pal.maneDark, widthMult: 1.0, offsetY: 1.4 },
    { color: pal.maneMid, widthMult: 0.76, offsetY: 0.1 },
    { color: pal.maneLit, widthMult: 0.36, offsetY: -1.1 }
  ];

  ctx.save();
  for (const layer of layers) {
    ctx.fillStyle = layer.color;
    ctx.beginPath();
    // Upper edge forward -> tail tip
    for (let i = 0; i < pts.length; i++) {
      const t = i / (pts.length - 1);
      const halfW = (2.1 + Math.sin(t * Math.PI) * 3.2) * (1 - t * 0.65) * layer.widthMult;
      const px = pts[i].x;
      const py = pts[i].y + layer.offsetY - halfW;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    // Tapered feathery tail tip back along lower edge
    for (let i = pts.length - 1; i >= 0; i--) {
      const t = i / (pts.length - 1);
      const halfW = (2.1 + Math.sin(t * Math.PI) * 3.2) * (1 - t * 0.65) * layer.widthMult;
      const px = pts[i].x;
      const py = pts[i].y + layer.offsetY + halfW;
      ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Muscular horse barrel + layered lamellar/silk barding & bouncing tassels.
 */
function drawHorseTorsoAndBarding(
  ctx: CanvasRenderingContext2D,
  pal: HorsePalette,
  theme: CavalryTheme,
  cycle: number,
  amp: number
): void {
  // 1. Sculpted anatomical horse barrel (origin = torso center)
  const torsoGrad = ctx.createLinearGradient(-4, -14, 4, 13);
  torsoGrad.addColorStop(0, pal.coatLit);
  torsoGrad.addColorStop(0.42, pal.coatMid);
  torsoGrad.addColorStop(0.84, pal.coatDark);
  torsoGrad.addColorStop(1, pal.coatDark);

  ctx.fillStyle = torsoGrad;
  ctx.beginPath();
  // Withers (top front of back) -> saddle dip -> rounded croup (rump)
  ctx.moveTo(14, -11.5);
  ctx.bezierCurveTo(6, -9.0, -4, -9.5, -14, -10.5);
  // Powerful rounded hindquarters
  ctx.bezierCurveTo(-23, -10.5, -26.5, -2.5, -23.5, 5.5);
  // Rear flank tuck -> deep belly barrel -> muscular chest
  ctx.bezierCurveTo(-19, 10.5, -11, 8.8, -5, 10.2);
  ctx.bezierCurveTo(4, 11.8, 15, 11.0, 21.5, 5.5);
  // Broad warhorse breast sweeping up to neck base
  ctx.bezierCurveTo(25.5, 1.0, 24.5, -7.0, 14, -11.5);
  ctx.closePath();
  ctx.fill();

  // 2. Sculpted muscular relief highlights (hindquarter croup & shoulder deltoid)
  const croupGlow = ctx.createRadialGradient(-16, -4.5, 1.5, -15, -2, 11);
  croupGlow.addColorStop(0, pal.coatLit);
  croupGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = theme === 'zhaoyun_mount' ? 0.55 : 0.42;
  ctx.fillStyle = croupGlow;
  ctx.beginPath();
  ctx.ellipse(-15, -2.5, 10.5, 7.5, -0.15, 0, Math.PI * 2);
  ctx.fill();

  const shoulderGlow = ctx.createRadialGradient(14, -2, 1, 14, -1, 9.5);
  shoulderGlow.addColorStop(0, pal.coatLit);
  shoulderGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shoulderGlow;
  ctx.beginPath();
  ctx.ellipse(14.5, -1, 9, 7.5, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Deep underside belly occlusion
  const bellyGrad = ctx.createLinearGradient(0, 4, 0, 12.5);
  bellyGrad.addColorStop(0, 'rgba(0,0,0,0)');
  bellyGrad.addColorStop(1, pal.bellyShadow);
  ctx.fillStyle = bellyGrad;
  ctx.beginPath();
  ctx.ellipse(-1, 8.2, 19, 4.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // 3. Theme-specific Rear/Flank Barding & Caparison (Front chest peytral overlays near shoulder in Layer 7b)
  if (theme === 'ally_cavalry') {
    // Crupper leather strap + bouncing crimson flank tassels
    ctx.strokeStyle = pal.strapColor;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-22.5, -4.8);
    ctx.quadraticCurveTo(-14, -4.2, -5, -6.5);
    ctx.stroke();

    const tasselPts = [
      { x: -20.5, y: -4.2, ph: 0.4 },
      { x: -15.5, y: -4.2, ph: 0.9 },
      { x: -10.5, y: -5.0, ph: 1.4 }
    ];
    for (const tp of tasselPts) {
      const sway = Math.sin(cycle - tp.ph) * 2.6 * (0.45 + 0.55 * amp) - amp * 1.4;
      const tg = ctx.createLinearGradient(tp.x, tp.y, tp.x + sway, tp.y + 6);
      tg.addColorStop(0, pal.tasselLit);
      tg.addColorStop(1, pal.tasselDark);
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.moveTo(tp.x - 1.0, tp.y);
      ctx.lineTo(tp.x + 1.1, tp.y);
      ctx.lineTo(tp.x + sway + 1.7, tp.y + 5.6);
      ctx.lineTo(tp.x + sway - 1.5, tp.y + 5.6);
      ctx.closePath();
      ctx.fill();
    }
  } else if (theme === 'enemy_cavalry') {
    // Rear flank dark iron scale panel
    const flankGrad = ctx.createLinearGradient(-23, -7, -9, 7);
    flankGrad.addColorStop(0, pal.bardingMid);
    flankGrad.addColorStop(0.5, pal.bardingDark);
    flankGrad.addColorStop(1, '#101116');
    ctx.fillStyle = flankGrad;
    ctx.beginPath();
    ctx.moveTo(-22.5, -7.0);
    ctx.lineTo(-9.5, -7.2);
    ctx.lineTo(-10.5, 5.2);
    ctx.quadraticCurveTo(-17.5, 6.5, -23.0, 3.2);
    ctx.closePath();
    ctx.fill();

    // Crupper burgundy leather harness strap
    ctx.strokeStyle = pal.strapColor;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-22.5, -6.5);
    ctx.lineTo(-9.5, -6.7);
    ctx.stroke();
  } else if (theme === 'zhaoyun_mount') {
    // Zhao Yun's White Dragon-Steed (白龙驹): Rear Royal Sapphire Silk Caparison with Silver-Gold Trim
    const hemWave = Math.sin(cycle - 0.8) * 2.2 * (0.4 + 0.6 * amp);
    const silkGrad = ctx.createLinearGradient(-22, -10, 6, 8);
    silkGrad.addColorStop(0, pal.bardingLit);
    silkGrad.addColorStop(0.5, pal.bardingMid);
    silkGrad.addColorStop(1, pal.bardingDark);

    ctx.fillStyle = silkGrad;
    ctx.beginPath();
    ctx.moveTo(-22.5, -8.5);
    ctx.quadraticCurveTo(-11, -9.8, 3, -9.2);
    ctx.lineTo(1.5, 5.2);
    ctx.quadraticCurveTo(-11, 6.8 + hemWave * 0.35, -23.5 - hemWave * 0.4, 3.4 + hemWave * 0.55);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = pal.bardingRim;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-22.8 - hemWave * 0.35, 2.4 + hemWave * 0.5);
    ctx.quadraticCurveTo(-11, 5.6 + hemWave * 0.3, 1.2, 4.1);
    ctx.stroke();
  } else {
    // Lu Bu's Red Hare (赤兔马): Gilded Black-and-Crimson Warlord Flank Barding + Flaming Silk Tassels
    const hemWave = Math.sin(cycle - 0.7) * 2.1 * (0.4 + 0.6 * amp);
    const flankGrad = ctx.createLinearGradient(-23, -9, 3, 7);
    flankGrad.addColorStop(0, pal.bardingMid);
    flankGrad.addColorStop(0.55, pal.bardingDark);
    flankGrad.addColorStop(1, '#120b0d');
    ctx.fillStyle = flankGrad;
    ctx.beginPath();
    ctx.moveTo(-22.8, -8.2);
    ctx.quadraticCurveTo(-11, -9.4, 2.5, -8.8);
    ctx.lineTo(1.2, 5.0);
    ctx.quadraticCurveTo(-11, 6.6 + hemWave * 0.3, -23.4 - hemWave * 0.35, 3.4 + hemWave * 0.45);
    ctx.closePath();
    ctx.fill();

    // Imperial gilded gold border + glowing ember trim
    ctx.strokeStyle = pal.bardingRim;
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.moveTo(-22.8 - hemWave * 0.3, 2.5 + hemWave * 0.45);
    ctx.quadraticCurveTo(-11, 5.6 + hemWave * 0.3, 1.0, 4.0);
    ctx.stroke();

    // Bouncing crimson-ember tassels along warlord crupper
    for (const [tx, ph] of [
      [-19.5, 0.3],
      [-14.2, 0.85],
      [-9.0, 1.35]
    ]) {
      const sway = Math.sin(cycle - ph) * 2.8 * (0.45 + 0.55 * amp) - amp * 1.6;
      const tg = ctx.createLinearGradient(tx, -4.5, tx + sway, 2.5);
      tg.addColorStop(0, pal.tasselLit);
      tg.addColorStop(1, pal.tasselDark);
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.moveTo(tx - 1.1, -4.5);
      ctx.lineTo(tx + 1.1, -4.5);
      ctx.lineTo(tx + sway + 1.8, 1.6);
      ctx.lineTo(tx + sway - 1.6, 1.6);
      ctx.closePath();
      ctx.fill();
    }
  }

  // 4. Sculpted leather & bronze/silver saddle + cinch girth
  ctx.fillStyle = pal.strapColor;
  ctx.fillRect(-3.5, -8.5, 4.2, 18.8);

  const sadGrad = ctx.createLinearGradient(-9, -11, 7, -4);
  sadGrad.addColorStop(0, pal.saddleLit);
  sadGrad.addColorStop(1, pal.saddleDark);
  ctx.fillStyle = sadGrad;
  ctx.beginPath();
  ctx.moveTo(-10.5, -9.5);
  ctx.quadraticCurveTo(-1, -7.2, 8.5, -10.2);
  ctx.lineTo(6.5, -2.5);
  ctx.quadraticCurveTo(-1.5, -0.8, -9.5, -3.0);
  ctx.closePath();
  ctx.fill();
}

/**
 * Overlapping armored chest peytral / sapphire breast cloth drawn cleanly over the upper near shoulder
 * so the articulated foreleg emerges authentically from beneath the warhorse barding.
 */
function drawChestPeytralOverlay(
  ctx: CanvasRenderingContext2D,
  pal: HorsePalette,
  theme: CavalryTheme,
  cycle: number,
  amp: number
): void {
  const flapLift = Math.sin(cycle + 1.1) * 1.1 * amp;

  if (theme === 'ally_cavalry') {
    const peyGrad = ctx.createLinearGradient(8, -8, 24, 9);
    peyGrad.addColorStop(0, pal.bardingLit);
    peyGrad.addColorStop(0.55, pal.bardingMid);
    peyGrad.addColorStop(1, pal.bardingDark);
    ctx.fillStyle = peyGrad;
    ctx.beginPath();
    ctx.moveTo(9.0, -8.5);
    ctx.quadraticCurveTo(18.5, -5.2, 23.6, -2.0);
    ctx.quadraticCurveTo(24.8, 3.8, 22.0, 8.6 + flapLift * 0.4);
    ctx.quadraticCurveTo(14.5, 9.6 + flapLift * 0.5, 8.5, 7.6);
    ctx.quadraticCurveTo(9.4, 0.5, 9.0, -8.5);
    ctx.closePath();
    ctx.fill();

    // Subtle shaded bronze lamellar rows
    ctx.strokeStyle = 'rgba(42, 26, 10, 0.42)';
    ctx.lineWidth = 0.85;
    for (let r = 0; r < 3; r++) {
      const yRow = -2.2 + r * 3.0;
      ctx.beginPath();
      ctx.moveTo(9.0, yRow);
      ctx.quadraticCurveTo(16.2, yRow + 1.6, 22.6 - r * 0.3, yRow + 0.5);
      ctx.stroke();
    }
    ctx.strokeStyle = pal.bardingRim;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(9.6, -7.8);
    ctx.quadraticCurveTo(17.5, -4.6, 23.0, -1.6);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Bouncing crimson breast tassel
    const sway = Math.sin(cycle - 2.1) * 2.5 * (0.45 + 0.55 * amp) - amp * 1.4;
    const tg = ctx.createLinearGradient(16.5, 0.5, 16.5 + sway, 6.5);
    tg.addColorStop(0, pal.tasselLit);
    tg.addColorStop(1, pal.tasselDark);
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(15.5, 0.5);
    ctx.lineTo(17.6, 0.5);
    ctx.lineTo(18.0 + sway, 6.2);
    ctx.lineTo(15.0 + sway, 6.2);
    ctx.closePath();
    ctx.fill();
  } else if (theme === 'enemy_cavalry') {
    const steelGrad = ctx.createLinearGradient(8, -7, 25, 9);
    steelGrad.addColorStop(0, pal.bardingLit);
    steelGrad.addColorStop(0.45, pal.bardingMid);
    steelGrad.addColorStop(1, pal.bardingDark);
    ctx.fillStyle = steelGrad;
    ctx.beginPath();
    ctx.moveTo(7.5, -7.5);
    ctx.quadraticCurveTo(18.5, -4.5, 24.0, -1.2);
    ctx.quadraticCurveTo(25.0, 4.4, 22.2, 9.0 + flapLift * 0.4);
    ctx.quadraticCurveTo(14.0, 9.8 + flapLift * 0.5, 7.2, 7.5);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(180, 190, 210, 0.28)';
    ctx.lineWidth = 0.75;
    for (let r = 0; r < 3; r++) {
      const yr = -1.6 + r * 2.9;
      ctx.beginPath();
      ctx.moveTo(8.0, yr);
      ctx.quadraticCurveTo(16.0, yr + 1.4, 22.8, yr + 0.4);
      ctx.stroke();
    }

    // Riveted dark-burgundy leather breast harness
    ctx.strokeStyle = pal.strapColor;
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(7.5, -7.5);
    ctx.quadraticCurveTo(16.5, -2.5, 23.5, -1.5);
    ctx.stroke();

    ctx.fillStyle = '#a38249';
    for (const rx of [11, 15.5, 20]) {
      ctx.beginPath();
      ctx.arc(rx, -4.2 + (rx - 11) * 0.28, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme === 'zhaoyun_mount') {
    // Zhao Yun's flowing sapphire silk breast cloth with silver-gold trim
    const hemWave = Math.sin(cycle - 0.8) * 1.9 * (0.4 + 0.6 * amp);
    const silkGrad = ctx.createLinearGradient(8, -9, 24, 9);
    silkGrad.addColorStop(0, pal.bardingLit);
    silkGrad.addColorStop(0.5, pal.bardingMid);
    silkGrad.addColorStop(1, pal.bardingDark);

    ctx.fillStyle = silkGrad;
    ctx.beginPath();
    ctx.moveTo(9.0, -9.0);
    ctx.quadraticCurveTo(19.0, -5.8, 24.0, -1.5);
    ctx.quadraticCurveTo(24.5, 4.2, 20.6, 8.6 + hemWave * 0.35);
    ctx.quadraticCurveTo(14.0, 9.2 + flapLift * 0.4, 8.8, 6.6);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = pal.bardingRim;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(9.2, 5.8);
    ctx.quadraticCurveTo(14.5, 8.4 + flapLift * 0.35, 20.1, 7.8 + hemWave * 0.35);
    ctx.stroke();

    const tSway = Math.sin(cycle - 1.2) * 2.4 - amp * 1.5;
    ctx.fillStyle = pal.tasselLit;
    ctx.beginPath();
    ctx.moveTo(15.5, 0.2);
    ctx.lineTo(17.5, 0.2);
    ctx.lineTo(17.8 + tSway, 6.2);
    ctx.lineTo(14.8 + tSway, 6.2);
    ctx.closePath();
    ctx.fill();
  } else {
    // Lu Bu's Red Hare (赤兔马): Gilded Obsidian-and-Crimson Lamellar Chest Peytral
    const hemWave = Math.sin(cycle - 0.7) * 1.8 * (0.4 + 0.6 * amp);
    const peyGrad = ctx.createLinearGradient(8, -9, 25, 9);
    peyGrad.addColorStop(0, pal.bardingMid);
    peyGrad.addColorStop(0.5, pal.bardingDark);
    peyGrad.addColorStop(1, '#120b0d');
    ctx.fillStyle = peyGrad;
    ctx.beginPath();
    ctx.moveTo(8.5, -8.8);
    ctx.quadraticCurveTo(18.8, -5.5, 24.2, -1.6);
    ctx.quadraticCurveTo(25.2, 4.4, 21.8, 8.8 + hemWave * 0.35);
    ctx.quadraticCurveTo(14.2, 9.6 + flapLift * 0.45, 8.2, 7.4);
    ctx.closePath();
    ctx.fill();

    // Subtle gilded lamellar plate rows + golden beast-boss rim
    ctx.strokeStyle = 'rgba(244, 198, 93, 0.36)';
    ctx.lineWidth = 0.85;
    for (let r = 0; r < 3; r++) {
      const yRow = -2.2 + r * 3.0;
      ctx.beginPath();
      ctx.moveTo(8.8, yRow);
      ctx.quadraticCurveTo(16.2, yRow + 1.5, 23.0 - r * 0.3, yRow + 0.4);
      ctx.stroke();
    }
    ctx.strokeStyle = pal.bardingRim;
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(8.8, 6.6);
    ctx.quadraticCurveTo(14.5, 9.0 + flapLift * 0.4, 21.3, 8.1 + hemWave * 0.35);
    ctx.stroke();

    // Blazing crimson chest tassel
    const tSway = Math.sin(cycle - 1.4) * 2.6 - amp * 1.6;
    ctx.fillStyle = pal.tasselLit;
    ctx.beginPath();
    ctx.moveTo(15.8, 0.2);
    ctx.lineTo(17.9, 0.2);
    ctx.lineTo(18.4 + tSway, 6.6);
    ctx.lineTo(15.2 + tSway, 6.6);
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * Arched nodding warhorse neck, fluttering mane, sculpted head, metallic chamfron & leather reins.
 */
function drawNeckAndHead(
  ctx: CanvasRenderingContext2D,
  pal: HorsePalette,
  theme: CavalryTheme,
  cycle: number,
  amp: number,
  thrust: number
): void {
  const nod = Math.sin(cycle - 0.58) * 0.115 * (0.4 + 0.6 * amp) + thrust * 0.09;

  ctx.save();
  // Pivot at upper chest/withers base
  ctx.translate(15.5, -5.5);
  ctx.rotate(nod);

  // 1. Flowing animated mane locks streaming along crest of neck
  const maneLocks = 5;
  for (let i = 0; i < maneLocks; i++) {
    const u = i / (maneLocks - 1);
    const mx = 1.5 + u * 11.0;
    const my = -5.5 - u * 13.5;
    const flutter = Math.sin(cycle - i * 0.65) * 2.2 * (0.4 + 0.6 * amp);
    const len = 5.5 + (1 - u) * 3.5 + amp * 2.2;

    ctx.fillStyle = i % 2 === 0 ? pal.maneMid : pal.maneLit;
    ctx.beginPath();
    ctx.moveTo(mx + 1.5, my + 0.5);
    ctx.quadraticCurveTo(mx - len * 0.5, my - 2.2 + flutter * 0.5, mx - len, my - 1.0 + flutter);
    ctx.quadraticCurveTo(mx - len * 0.45, my + 2.0 + flutter * 0.3, mx + 0.8, my + 3.2);
    ctx.closePath();
    ctx.fill();
  }

  // 2. Sculpted muscular arched neck
  const neckGrad = ctx.createLinearGradient(0, -16, 16, 2);
  neckGrad.addColorStop(0, pal.coatLit);
  neckGrad.addColorStop(0.55, pal.coatMid);
  neckGrad.addColorStop(1, pal.coatDark);
  ctx.fillStyle = neckGrad;
  ctx.beginPath();
  ctx.moveTo(-3.5, 4.5);
  ctx.quadraticCurveTo(2.5, -10.5, 13.5, -19.5);
  ctx.lineTo(18.5, -15.5);
  ctx.quadraticCurveTo(13.5, -3.5, 7.5, 7.5);
  ctx.closePath();
  ctx.fill();

  // 3. Lamellar Neck Barding (Crinet plates)
  if (theme !== 'zhaoyun_mount') {
    const crGrad = ctx.createLinearGradient(1, -15, 15, -2);
    crGrad.addColorStop(0, pal.bardingLit);
    crGrad.addColorStop(0.55, pal.bardingMid);
    crGrad.addColorStop(1, pal.bardingDark);
    ctx.fillStyle = crGrad;
    ctx.beginPath();
    ctx.moveTo(0.2, -1.5);
    ctx.quadraticCurveTo(5.2, -11.5, 13.2, -18.2);
    ctx.lineTo(16.2, -14.8);
    ctx.quadraticCurveTo(11.0, -6.5, 5.6, 2.2);
    ctx.closePath();
    ctx.fill();

    // Articulated lamellar crinet segments
    ctx.strokeStyle = 'rgba(20, 14, 10, 0.45)';
    ctx.lineWidth = 0.8;
    for (let s = 1; s <= 4; s++) {
      const f = s / 5;
      const sx = 1.0 + f * 11.5;
      const sy = -1.2 - f * 15.8;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 4.4, sy + 2.8);
      ctx.stroke();
    }
  } else {
    // Zhao Yun White Dragon-Steed: gleaming silver neck gorget + sapphire ribbon collar
    ctx.strokeStyle = pal.bardingMid;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-0.5, 1.5);
    ctx.quadraticCurveTo(5.5, 2.8, 9.2, 5.2);
    ctx.stroke();
    ctx.strokeStyle = pal.bardingRim;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-0.5, 0.4);
    ctx.quadraticCurveTo(5.5, 1.8, 9.2, 4.1);
    ctx.stroke();
  }

  // 4. Sculpted Equine Head & Ears (pivoted at poll)
  ctx.save();
  ctx.translate(15.2, -17.5);
  ctx.rotate(0.14 - nod * 0.35);

  // Far ear (darker)
  ctx.fillStyle = pal.coatFarDark;
  ctx.beginPath();
  ctx.moveTo(-0.5, -2.5);
  ctx.lineTo(1.8, -7.8);
  ctx.lineTo(3.2, -2.2);
  ctx.closePath();
  ctx.fill();

  // Head volume (poll -> cheekbone -> tapered bridge of nose -> muzzle)
  const headGrad = ctx.createLinearGradient(0, -4, 12, 8);
  headGrad.addColorStop(0, pal.coatLit);
  headGrad.addColorStop(0.55, pal.coatMid);
  headGrad.addColorStop(1, pal.coatDark);
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.moveTo(-2.0, -3.0);
  ctx.quadraticCurveTo(3.8, -3.5, 11.8, 3.6); // forehead to muzzle top
  ctx.quadraticCurveTo(13.2, 5.6, 11.0, 7.6); // nostril & upper lip
  ctx.quadraticCurveTo(8.5, 8.6, 6.2, 6.8);   // chin & jaw
  ctx.quadraticCurveTo(2.0, 5.5, -1.8, 4.2);  // muscular jowl/cheek
  ctx.quadraticCurveTo(-4.0, 1.2, -2.0, -3.0);
  ctx.closePath();
  ctx.fill();

  // Near ear (sunlit)
  ctx.fillStyle = pal.coatMid;
  ctx.beginPath();
  ctx.moveTo(-2.2, -2.2);
  ctx.lineTo(-0.4, -8.2);
  ctx.lineTo(1.5, -2.4);
  ctx.closePath();
  ctx.fill();

  // Metallic Chamfron (armored brow & nose plate)
  const chamGrad = ctx.createLinearGradient(0, -3.5, 10, 4.5);
  chamGrad.addColorStop(0, theme === 'zhaoyun_mount' ? '#ffffff' : pal.bardingRim);
  chamGrad.addColorStop(0.45, theme === 'zhaoyun_mount' ? '#c8ddf2' : pal.bardingLit);
  chamGrad.addColorStop(1, theme === 'zhaoyun_mount' ? '#58718d' : pal.bardingDark);
  ctx.fillStyle = chamGrad;
  ctx.beginPath();
  ctx.moveTo(0.2, -3.4);
  ctx.quadraticCurveTo(5.8, -1.8, 10.6, 3.4);
  ctx.lineTo(8.6, 4.8);
  ctx.quadraticCurveTo(4.0, 0.8, -0.8, -0.5);
  ctx.closePath();
  ctx.fill();

  // Small sculpted crest plume/fin on chamfron
  if (
    theme === 'ally_cavalry' ||
    theme === 'zhaoyun_mount' ||
    theme === 'chitu_mount' ||
    theme === 'royal_cavalry'
  ) {
    ctx.fillStyle =
      theme === 'zhaoyun_mount'
        ? '#e8f6ff'
        : theme === 'chitu_mount' || theme === 'royal_cavalry'
        ? '#ffd466'
        : pal.bardingRim;
    ctx.beginPath();
    ctx.moveTo(1.2, -3.2);
    ctx.quadraticCurveTo(
      4.2,
      theme === 'chitu_mount' || theme === 'royal_cavalry' ? -7.2 : -6.2,
      5.6,
      -3.4
    );
    ctx.lineTo(3.2, -2.2);
    ctx.closePath();
    ctx.fill();
  }

  // Glossy dark equine eye + tiny sunlit catchlight
  ctx.fillStyle = '#0e0b0a';
  ctx.beginPath();
  ctx.ellipse(3.6, 0.5, 1.35, 1.0, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 248, 232, 0.85)';
  ctx.beginPath();
  ctx.arc(3.3, 0.2, 0.42, 0, Math.PI * 2);
  ctx.fill();

  // Flared nostril & bit ring
  ctx.fillStyle = 'rgba(15, 8, 6, 0.72)';
  ctx.beginPath();
  ctx.ellipse(10.6, 5.2, 1.0, 0.65, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Bridle cheek strap & bit ring
  ctx.strokeStyle = pal.strapColor;
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(0.4, -1.8);
  ctx.lineTo(8.2, 5.8);
  ctx.stroke();

  ctx.fillStyle = pal.bardingRim;
  ctx.beginPath();
  ctx.arc(8.4, 6.2, 1.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore(); // end head

  // 5. Curved leather reins looping smoothly back from bit to rider's hands
  ctx.strokeStyle = pal.strapColor;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(22.2, -10.5);
  ctx.quadraticCurveTo(10.5, -5.2, -3.5, -13.5);
  ctx.stroke();

  ctx.restore(); // end neck
}

/**
 * Enemy dark-steel couched war-lance drawn cleanly behind the black warhorse's neck
 * so the thrusting spear projects forward without clipping the horse's head.
 */
function drawEnemyCouchedLance(
  ctx: CanvasRenderingContext2D,
  thrust: number,
  bodyBobY: number,
  bodyPitch: number
): void {
  ctx.save();
  // Local horse space faces +x (which gets mirrored to -x for enemy_cavalry!)
  ctx.translate(4 + thrust * 9.5, -45 + bodyBobY * 0.75);
  ctx.rotate(bodyPitch * 0.35 + 0.23 - thrust * 0.05);

  // Dark hardwood lance shaft
  const shaftGrad = ctx.createLinearGradient(-10, -1.5, 42, 1.5);
  shaftGrad.addColorStop(0, '#2a1c14');
  shaftGrad.addColorStop(0.5, '#4c3424');
  shaftGrad.addColorStop(1, '#261811');
  ctx.fillStyle = shaftGrad;
  ctx.fillRect(-10, -1.25, 52, 2.5);

  // Dark burgundy war-tassel near spear socket
  ctx.fillStyle = '#6c1824';
  ctx.beginPath();
  ctx.moveTo(39, 1.0);
  ctx.quadraticCurveTo(35, 6.0, 30, 5.0);
  ctx.quadraticCurveTo(35, 2.8, 37, 1.0);
  ctx.closePath();
  ctx.fill();

  // Burnished dark steel leaf-shaped spearhead
  const bladeGrad = ctx.createLinearGradient(41, -2.5, 56, 2.5);
  bladeGrad.addColorStop(0, '#4d5360');
  bladeGrad.addColorStop(0.45, '#c4ccd9');
  bladeGrad.addColorStop(1, '#5d6370');
  ctx.fillStyle = bladeGrad;
  ctx.beginPath();
  ctx.moveTo(40, -1.3);
  ctx.lineTo(46, -2.6);
  ctx.lineTo(56.5, 0);
  ctx.lineTo(46, 2.6);
  ctx.lineTo(40, 1.3);
  ctx.closePath();
  ctx.fill();

  // Bright blade spine glint on thrust
  if (thrust > 0.25) {
    ctx.fillStyle = `rgba(235, 245, 255, ${thrust * 0.65})`;
    ctx.beginPath();
    ctx.moveTo(43, -0.5);
    ctx.lineTo(55, 0);
    ctx.lineTo(43, 0.5);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Draws Zhao Yun's armored silver-greave riding leg & stirrup over the White Dragon-Steed's saddle flank
 * so his lamellar skirt blends seamlessly onto the galloping mount with zero seam.
 */
function drawZhaoyunRidingLeg(
  ctx: CanvasRenderingContext2D,
  cycle: number,
  amp: number
): void {
  const flex = Math.sin(cycle + 0.4) * 1.1 * amp;
  ctx.save();
  // Stirrup strap
  ctx.strokeStyle = '#1b2b3d';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-2, -39);
  ctx.lineTo(-1 + flex * 0.3, -27);
  ctx.stroke();

  // Armored dark-navy trouser thigh + gleaming silver greave shin
  drawTaperedLimb(ctx, -4.5, -39, 2.2, -33.5, 3.6, 2.8, '#2d4d6e', '#1a324d', '#0e1d2e', 0.06);
  drawTaperedLimb(ctx, 2.2, -33.5, -1.2 + flex * 0.4, -26.5, 2.5, 1.8, '#e8f3fc', '#9eb4c9', '#4a5f75', 0.04);

  // Dark riding boot + gleaming silver stirrup iron
  ctx.fillStyle = '#1a2029';
  ctx.beginPath();
  ctx.ellipse(0.6 + flex * 0.4, -25.6, 3.4, 1.7, -0.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#d6e9fa';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(-0.8 + flex * 0.4, -26.2, 2.1, -0.5, Math.PI + 0.5);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws Lu Bu's crimson-and-black gilded warlord riding leg & golden stirrup over Red Hare's flank.
 */
function drawLubuRidingLeg(
  ctx: CanvasRenderingContext2D,
  cycle: number,
  amp: number
): void {
  const flex = Math.sin(cycle + 0.4) * 1.15 * amp;
  ctx.save();
  ctx.strokeStyle = '#291012';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-2, -39);
  ctx.lineTo(-1 + flex * 0.3, -27);
  ctx.stroke();

  // Deep crimson trouser thigh + gilded obsidian-iron warlord greave
  drawTaperedLimb(ctx, -4.5, -39, 2.4, -33.5, 3.8, 3.0, '#961e1c', '#5e1111', '#2c0809', 0.07);
  drawTaperedLimb(ctx, 2.4, -33.5, -1.2 + flex * 0.4, -26.5, 2.6, 1.9, '#d6ad58', '#423730', '#181414', 0.05);

  // Dark warlord boot + imperial golden stirrup
  ctx.fillStyle = '#1a1210';
  ctx.beginPath();
  ctx.ellipse(0.6 + flex * 0.4, -25.5, 3.6, 1.8, -0.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#f2c761';
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.arc(-0.8 + flex * 0.4, -26.2, 2.2, -0.5, Math.PI + 0.5);
  ctx.stroke();
  ctx.restore();
}

/**
 * Graceful fallback shaded metallic rider if PNG is still preloading.
 */
function drawFallbackRider(
  ctx: CanvasRenderingContext2D,
  theme: CavalryTheme,
  pal: HorsePalette,
  cycle: number
): void {
  ctx.save();
  // Cape
  const capeWave = Math.sin(cycle - 0.9) * 3;
  ctx.fillStyle = theme === 'zhaoyun_mount' ? '#1c538c' : theme === 'enemy_cavalry' ? '#3d1c2e' : '#8f1b1e';
  ctx.beginPath();
  ctx.moveTo(-4, -57);
  ctx.quadraticCurveTo(-20, -54 + capeWave, -30, -47 + capeWave * 1.2);
  ctx.quadraticCurveTo(-18, -45, -4, -47);
  ctx.closePath();
  ctx.fill();

  // Armored torso
  const tGrad = ctx.createLinearGradient(-7, -60, 7, -42);
  tGrad.addColorStop(0, pal.bardingLit);
  tGrad.addColorStop(1, pal.bardingDark);
  ctx.fillStyle = tGrad;
  ctx.beginPath();
  ctx.roundRect(-6.5, -59, 13, 18, 4);
  ctx.fill();

  // Helmet
  ctx.fillStyle = pal.bardingRim;
  ctx.beginPath();
  ctx.arc(0.5, -63.5, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draws the photorealistic rider composite onto the articulated galloping horse saddle
 * with shock-absorbing horsemanship bounce and dynamic lance thrust lunge.
 */
function drawCompositeRider(
  ctx: CanvasRenderingContext2D,
  theme: CavalryTheme,
  pal: HorsePalette,
  facing: 1 | -1,
  bodyBobY: number,
  bodyPitch: number,
  cycle: number,
  amp: number,
  thrust: number
): void {
  const assetKey: AssetKey =
    theme === 'ally_cavalry' || theme === 'royal_cavalry'
      ? 'ally_cavalry'
      : theme === 'enemy_cavalry'
      ? 'enemy_cavalry'
      : theme === 'chitu_mount'
      ? 'hero_lubu'
      : 'hero_zhaoyun';
  const img = assets.get(assetKey);
  const cutout = img ? getRiderCutout(theme, img) : null;

  // Rider absorbs part of horse heave and leans into lance thrust
  const riderBobY = bodyBobY * 0.72 + Math.sin(cycle - 0.5) * 0.8 * amp;
  const riderPitch = bodyPitch * 0.45 + thrust * 0.085;
  const thrustX = thrust * 6.5;

  ctx.save();
  if (theme === 'zhaoyun_mount') {
    // Draw Zhao Yun's armored riding leg underneath his silver lamellar skirt
    ctx.save();
    ctx.translate(thrustX * 0.5, riderBobY * 0.8);
    drawZhaoyunRidingLeg(ctx, cycle, amp);
    ctx.restore();
  } else if (theme === 'chitu_mount') {
    // Draw Lu Bu's crimson-and-gold armored riding leg underneath his warlord tassets
    ctx.save();
    ctx.translate(thrustX * 0.5, riderBobY * 0.8);
    drawLubuRidingLeg(ctx, cycle, amp);
    ctx.restore();
  }

  if (!cutout) {
    ctx.translate(thrustX, riderBobY);
    ctx.rotate(riderPitch);
    drawFallbackRider(ctx, theme, pal, cycle);
    ctx.restore();
    return;
  }

  // Saddle seat in horse-local (+x forward) space
  const seatX = -1.5 + thrustX;
  const seatY = -40.5 + riderBobY;

  ctx.translate(seatX, seatY);
  ctx.rotate(riderPitch);

  // Subtle dynamic breathing/gallop cape stretch
  const riderScaleX = 1 + thrust * 0.045;
  const riderScaleY = 1 - Math.sin(cycle) * 0.018 * amp;
  ctx.scale(riderScaleX, riderScaleY);

  // Flip any native-LEFT rider PNG horizontally inside horse-local `+X = forward` space using canonical `ASSET_NATIVE_FACING`
  const riderNativeFacing = getAssetNativeFacing(assetKey);

  if (theme === 'ally_cavalry' || theme === 'royal_cavalry') {
    if (riderNativeFacing === -1) ctx.scale(-1, 1);
    const drawW = theme === 'royal_cavalry' ? 108 : 104;
    const drawH = (drawW * cutout.height) / cutout.width; // ~69.5
    const anchorX = drawW * 0.475;
    const anchorY = drawH * 0.475;
    ctx.drawImage(cutout, -anchorX, -anchorY, drawW, drawH);

    // Subtle animated steel/molten-gold spearhead glint during lance thrust (always glows warmly on Tier-4 Royal Cavalry)
    const tipGlow = theme === 'royal_cavalry' ? Math.max(0.42, thrust * 0.92) : thrust * 0.75;
    if (tipGlow > 0.2) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const gx = drawW * 0.96 - anchorX;
      const gy = drawH * 0.165 - anchorY;
      const g = ctx.createRadialGradient(gx, gy, 1, gx, gy, theme === 'royal_cavalry' ? 14 : 11);
      g.addColorStop(0, `rgba(255, 246, 200, ${tipGlow})`);
      g.addColorStop(0.5, `rgba(255, 196, 72, ${tipGlow * 0.55})`);
      g.addColorStop(1, 'rgba(255, 160, 40, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(gx, gy, theme === 'royal_cavalry' ? 14 : 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (theme === 'enemy_cavalry') {
    // enemy_cavalry.png natively faces LEFT (-1): `riderNativeFacing === -1` flips into horse-local +X forward!
    if (riderNativeFacing === -1) ctx.scale(-1, 1);
    const drawW = 98;
    const drawH = (drawW * cutout.height) / cutout.width; // ~79.7
    const anchorX = drawW * 0.58;
    const anchorY = drawH * 0.44;
    ctx.drawImage(cutout, -anchorX, -anchorY, drawW, drawH);
  } else if (theme === 'chitu_mount') {
    // chitu_mount: hero_lubu.png (276x280) natively faces RIGHT (+1)
    if (riderNativeFacing === -1) ctx.scale(-1, 1);
    const drawW = 86;
    const drawH = (drawW * cutout.height) / cutout.width; // ~87.2
    const anchorX = drawW * 0.48;
    const anchorY = drawH * 0.645;
    ctx.drawImage(cutout, -anchorX, -anchorY, drawW, drawH);

    // Blazing crimson-gold Sky Piercer Halberd crescent blade flare during cleave or charge
    const halberdGlow = Math.max(thrust * 0.9, amp > 0.65 ? 0.32 + 0.16 * Math.sin(cycle * 2.2) : 0.14);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const hx = drawW * 0.85 - anchorX;
    const hy = drawH * 0.40 - anchorY;
    const g = ctx.createRadialGradient(hx, hy, 1.5, hx, hy, 15);
    g.addColorStop(0, `rgba(255, 232, 165, ${halberdGlow})`);
    g.addColorStop(0.5, `rgba(255, 96, 36, ${halberdGlow * 0.62})`);
    g.addColorStop(1, 'rgba(220, 32, 18, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(hx, hy, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    // zhaoyun_mount: hero_zhaoyun.png natively faces RIGHT (+1)
    // When Zhao Yun attacks or charges left (`facing === -1`), outer `ctx.scale(facing * scale, scale)` mirrors horse + rider + spear LEFT!
    if (riderNativeFacing === -1) ctx.scale(-1, 1);
    const drawW = 84;
    const drawH = (drawW * cutout.height) / cutout.width; // ~72.3
    const anchorX = drawW * 0.445;
    const anchorY = drawH * 0.655;
    ctx.drawImage(cutout, -anchorX, -anchorY, drawW, drawH);

    // Subtle silver-dragon spear tip flare while charging or thrusting
    const spearGlow = Math.max(thrust * 0.85, amp > 0.7 ? 0.3 + 0.15 * Math.sin(cycle * 2) : 0);
    if (spearGlow > 0.1) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const sx = drawW * 0.93 - anchorX;
      const sy = drawH * 0.27 - anchorY;
      const g = ctx.createRadialGradient(sx, sy, 1, sx, sy, 13);
      g.addColorStop(0, `rgba(220, 248, 255, ${spearGlow})`);
      g.addColorStop(0.5, `rgba(110, 215, 255, ${spearGlow * 0.55})`);
      g.addColorStop(1, 'rgba(80, 190, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Note: `facing` kept referenced cleanly if extended later
  void facing;
  ctx.restore();
}

/**
 * Zhao Yun silver-dragon charge wind streaks & luminous sparks trailing off the White Dragon-Steed.
 */
function drawDragonChargeSparks(
  ctx: CanvasRenderingContext2D,
  time: number,
  uid: number,
  amp: number,
  isDash: boolean
): void {
  const intensity = isDash ? 1.0 : amp > 0.6 ? 0.62 : 0.25;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Sleek wind-blade speed streaks trailing behind the white steed
  const streakCount = isDash ? 5 : 3;
  for (let i = 0; i < streakCount; i++) {
    const p = ((time * (isDash ? 3.8 : 2.3) + i * 0.37 + uid * 0.19) % 1);
    const sx = 12 - p * 54;
    const sy = -14 - i * 11.5 + Math.sin(time * 9 + i) * 2.5;
    const len = (14 + i * 4) * (1 - p * 0.45);
    const alpha = Math.sin(p * Math.PI) * 0.48 * intensity;
    const g = ctx.createLinearGradient(sx, sy, sx - len, sy);
    g.addColorStop(0, `rgba(215, 248, 255, ${alpha})`);
    g.addColorStop(1, 'rgba(90, 200, 255, 0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = isDash ? 2.1 : 1.35;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - len, sy + 1.2);
    ctx.stroke();
  }

  // Sparkling silver-cyan dragon motes rising around hooves & spear
  const sparkCount = isDash ? 7 : 4;
  for (let i = 0; i < sparkCount; i++) {
    const p = ((time * 2.4 + i * 0.29 + uid * 0.31) % 1);
    const px = 22 - p * 52 + Math.sin(time * 8 + i * 2) * 3;
    const py = -8 - (i % 3) * 16 - p * 14;
    const r = (1.5 + (i % 2) * 0.9) * (1 - p * 0.5);
    const a = Math.sin(p * Math.PI) * 0.85 * intensity;
    ctx.fillStyle = `rgba(195, 244, 255, ${a})`;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Lu Bu's Red Hare (赤兔马) blazing hoof-fire wisps, crimson-gold ember trail & fiery speed streaks.
 */
function drawRedHareFireAura(
  ctx: CanvasRenderingContext2D,
  time: number,
  uid: number,
  amp: number,
  hooves: Array<{ x: number; y: number }>,
  skillAnimTimer: number
): void {
  const intensity = skillAnimTimer > 0 ? 1.15 : amp > 0.6 ? 0.88 : 0.48;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Glowing molten flame lick on each of Red Hare's 4 articulated hooves
  for (let i = 0; i < hooves.length; i++) {
    const hv = hooves[i];
    const pulse = 0.72 + 0.28 * Math.sin(time * 18 + i * 1.9 + uid);
    const r = (5.2 + amp * 2.5) * pulse;
    const g = ctx.createRadialGradient(hv.x, hv.y, 0.8, hv.x - 2, hv.y - 1.5, r);
    g.addColorStop(0, `rgba(255, 240, 168, ${0.72 * intensity})`);
    g.addColorStop(0.45, `rgba(255, 112, 28, ${0.56 * intensity})`);
    g.addColorStop(1, 'rgba(200, 24, 10, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(hv.x - 1.5, hv.y - 1, r * 1.25, r * 0.85, -0.15, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fiery crimson-gold charge wind streaks streaming behind Red Hare
  for (let i = 0; i < 4; i++) {
    const p = (time * 2.9 + i * 0.27 + uid * 0.19) % 1;
    const sx = 14 - p * 58;
    const sy = -10 - i * 11.5 + Math.sin(time * 11 + i) * 2.4;
    const len = (16 + i * 4.5) * (1 - p * 0.42);
    const alpha = Math.sin(p * Math.PI) * 0.52 * intensity;
    const g = ctx.createLinearGradient(sx, sy, sx - len, sy);
    g.addColorStop(0, `rgba(255, 212, 108, ${alpha})`);
    g.addColorStop(0.55, `rgba(255, 88, 28, ${alpha * 0.75})`);
    g.addColorStop(1, 'rgba(180, 18, 12, 0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.85;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - len, sy - 1.4);
    ctx.stroke();
  }

  // Rising molten flame sparks from hooves & fiery tail
  for (let i = 0; i < 7; i++) {
    const p = (time * 2.2 + i * 0.16 + uid * 0.31) % 1;
    const px = 20 - p * 56 + Math.sin(time * 10 + i * 2.1) * 3.5;
    const py = -4 - (i % 3) * 14 - p * 20;
    const r = (1.6 + (i % 2) * 0.9) * (1 - p * 0.5);
    const a = Math.sin(p * Math.PI) * 0.92 * intensity;
    ctx.fillStyle = i % 2 === 0 ? `rgba(255, 224, 118, ${a})` : `rgba(255, 104, 34, ${a})`;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
// ---------------------------------------------------------------------------

/**
 * Renders a photorealistic 2.5D articulated galloping warhorse with true 4-beat multi-jointed legs,
 * depth-layered far/near leg pairs, muscular armored torso, nodding head, flowing multi-segment tail,
 * procedural hoof-strike dust puffs, and seamlessly composited photorealistic rider.
 */
export function drawAnimatedCavalry(
  ctx: CanvasRenderingContext2D,
  params: CavalryRenderParams
): { drawW: number; drawH: number } {
  const {
    x,
    y,
    footY,
    uid,
    time,
    theme,
    isMoving,
    speedHint =
      theme === 'chitu_mount'
        ? 122
        : theme === 'zhaoyun_mount'
        ? 115
        : theme === 'ally_cavalry'
        ? 86
        : 64,
    isStunned = false,
    attackTimer,
    attackInterval,
    attackAnim,
    dashTimer = 0,
    skillAnimTimer = 0,
    hitFlash = 0,
    phaseOffset = 0,
    isAfterimage = false
  } = params;

  const facing: 1 | -1 = params.facing ?? (theme === 'enemy_cavalry' ? -1 : 1);
  const scale = params.scale ?? (theme === 'chitu_mount' ? 1.15 : theme === 'zhaoyun_mount' ? 1.12 : 1.0);
  const pal = PALETTES[theme];
  const isDash = dashTimer > 0;

  const track = sampleMotion(
    uid,
    x,
    y,
    time,
    isMoving,
    speedHint,
    isStunned,
    isDash,
    isAfterimage
  );

  const cycle = track.cycle + phaseOffset;
  const amp = isStunned ? 0.06 : Math.max(0.32, track.movingBlend);
  // When GameEngine supplies explicit `attackAnim` (initialized to 0), NEVER guess strikes from `attackTimer`
  // so idle cavalry/mounted heroes stay rock-steady without phantom lance thrusts!
  const thrust = isStunned
    ? 0
    : attackAnim !== undefined
    ? attackAnim > 0
      ? Math.sin(Math.max(0, Math.min(1, 1 - attackAnim / 0.4)) * Math.PI)
      : 0
    : computeStrikeImpulse(attackTimer, attackInterval);
  const skillSurge = skillAnimTimer > 0 ? Math.sin(skillAnimTimer * 18) * 3.5 : 0;
  const stunJitter = isStunned ? Math.sin(time * 36 + uid) * 1.4 : 0;

  // Gallop vertical suspension heave & rhythmic rocking pitch
  const bodyBobY = -Math.sin(cycle + 0.35) * 3.2 * amp - (isDash ? 2.5 : 0);
  const bodyPitch = Math.cos(cycle + 0.22) * 0.088 * amp + thrust * 0.05;

  // Torso center in horse-local (+x forward, y=0 ground) coordinates
  const torsoY = -31.5 + bodyBobY;

  // Compute rotated shoulder & hip attachment sockets on the pitching barrel
  const cosP = Math.cos(bodyPitch);
  const sinP = Math.sin(bodyPitch);
  const toWorld = (lx: number, ly: number) => ({
    x: lx * cosP - ly * sinP,
    y: torsoY + lx * sinP + ly * cosP
  });

  const farHip = toWorld(-16.5, 1.5);
  const nearHip = toWorld(-14.5, 2.5);
  const farShoulder = toWorld(14.0, 2.0);
  const nearShoulder = toWorld(16.0, 3.0);
  const tailRoot = toWorld(-23.2, -5.2);

  // True 4-beat transverse gallop phase offsets:
  // Far Hind (0.00) -> Near Hind (0.17) -> Far Fore (0.48) -> Near Fore (0.65) -> Suspension!
  const TWO_PI = Math.PI * 2;
  const farHind = computeHindleg(farHip.x, farHip.y, cycle + 0.0 * TWO_PI, amp);
  const nearHind = computeHindleg(nearHip.x, nearHip.y, cycle + 0.17 * TWO_PI, amp);
  const farFore = computeForeleg(farShoulder.x, farShoulder.y, cycle + 0.48 * TWO_PI, amp);
  const nearFore = computeForeleg(nearShoulder.x, nearShoulder.y, cycle + 0.65 * TWO_PI, amp);

  ctx.save();
  ctx.translate(x + stunJitter + facing * skillSurge, footY);
  ctx.scale(facing * scale, scale);

  // Layer 0: Procedural hoof-strike dust puffs behind galloping hooves
  if (!isAfterimage) {
    drawHoofDustPuffs(ctx, cycle, amp, pal, uid, isDash);
  }

  // Layer 1: Dynamic suspension-reactive hoof contact shadow points
  if (!isAfterimage) {
    ctx.save();
    for (const leg of [farHind, nearHind, farFore, nearFore]) {
      if (leg.groundContact > 0.18) {
        ctx.fillStyle = `rgba(10, 6, 3, ${leg.groundContact * 0.34})`;
        ctx.beginPath();
        ctx.ellipse(leg.hoofX, 2.2, 5.2, 2.1, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Layer 2: Far leg pair (depth-layered BEHIND horse torso)
  drawArticulatedLeg(ctx, farHind, pal, true, true);
  drawArticulatedLeg(ctx, farFore, pal, false, true);

  // Layer 3: Flowing multi-segment animated tail
  drawFlowingTail(ctx, tailRoot.x, tailRoot.y, cycle, amp, pal);

  // Layer 4: Enemy Tiger-Leopard couched lance (behind horse neck so it thrusts cleanly past face)
  if (theme === 'enemy_cavalry') {
    drawEnemyCouchedLance(ctx, thrust, bodyBobY, bodyPitch);
  }

  // Layer 5 & 6: Articulated muscular torso + lamellar/silk barding + nodding neck & head
  ctx.save();
  ctx.translate(0, torsoY);
  ctx.rotate(bodyPitch);
  drawHorseTorsoAndBarding(ctx, pal, theme, cycle, amp);
  drawNeckAndHead(ctx, pal, theme, cycle, amp, thrust);
  ctx.restore();

  // Layer 7: Near leg pair (depth-layered IN FRONT of horse torso, seamlessly blended at shoulder/haunch)
  drawArticulatedLeg(ctx, nearHind, pal, true, false);
  drawArticulatedLeg(ctx, nearFore, pal, false, false);

  // Soft haunch muscle blend cap so near hindleg merges seamlessly into croup
  ctx.save();
  ctx.globalAlpha = 0.65;
  const hipCap = ctx.createRadialGradient(nearHip.x, nearHip.y - 1, 1, nearHip.x, nearHip.y, 7.5);
  hipCap.addColorStop(0, pal.coatMid);
  hipCap.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = hipCap;
  ctx.beginPath();
  ctx.arc(nearHip.x, nearHip.y - 0.5, 7.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Layer 7b: Front lamellar/silk chest peytral apron draping over upper near shoulder
  ctx.save();
  ctx.translate(0, torsoY);
  ctx.rotate(bodyPitch);
  drawChestPeytralOverlay(ctx, pal, theme, cycle, amp);
  ctx.restore();

  // Layer 8: Photorealistic composite rider + saddle bounce & lance thrust
  drawCompositeRider(ctx, theme, pal, facing, bodyBobY, bodyPitch, cycle, amp, thrust);

  // Layer 8b: Horseback weapon slash / lance thrust + crescent arc overlay during attacks!
  if (!isAfterimage && !isStunned) {
    drawMountedAttackOverlay(
      ctx,
      theme,
      uid,
      x,
      y,
      time,
      attackTimer,
      attackInterval,
      attackAnim,
      bodyBobY
    );
  }

  // Layer 9: Hero & Tier-4 mount elemental charge auras
  if (theme === 'zhaoyun_mount' && !isAfterimage) {
    drawDragonChargeSparks(ctx, time, uid, amp, isDash);
  } else if ((theme === 'chitu_mount' || theme === 'royal_cavalry') && !isAfterimage) {
    drawRedHareFireAura(
      ctx,
      time,
      uid,
      theme === 'royal_cavalry' ? amp * 0.72 : amp,
      [
        { x: farHind.hoofX, y: farHind.hoofY },
        { x: nearHind.hoofX, y: nearHind.hoofY },
        { x: farFore.hoofX, y: farFore.hoofY },
        { x: nearFore.hoofX, y: nearFore.hoofY }
      ],
      skillAnimTimer
    );
  }

  // Layer 10: Crisp arcade white-core -> warm amber hit-flash (zero per-hit gradient allocation)
  if (hitFlash > 0 && !isAfterimage) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const intensity = Math.min(1, hitFlash / 0.14);
    ctx.fillStyle = intensity > 0.45 ? `rgba(255, 255, 255, ${(intensity * 0.62).toFixed(3)})` : `rgba(255, 200, 145, ${(intensity * 0.52).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(0, -34, 38, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();

  return {
    drawW: 96 * scale,
    drawH: 76 * scale
  };
}

/**
 * Draws luminous silver-dragon galloping afterimages during Zhao Yun's 七进七出 dash.
 */
export function drawCavalryDashAfterimage(
  ctx: CanvasRenderingContext2D,
  params: CavalryRenderParams
): void {
  const facing = params.facing ?? 1;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let g = 1; g <= 3; g++) {
    ctx.globalAlpha = 0.36 - g * 0.085;
    drawAnimatedCavalry(ctx, {
      ...params,
      x: params.x - facing * g * 26,
      phaseOffset: -g * 0.72,
      isAfterimage: true,
      hitFlash: 0
    });
  }

  // Luminous silver-dragon lance charge light beam aligned with travel `facing`
  const beamX0 = params.x - facing * 95;
  const beamX1 = params.x + facing * 175;
  const beam = ctx.createLinearGradient(beamX0, params.y, beamX1, params.y);
  beam.addColorStop(0, 'rgba(120, 220, 255, 0)');
  beam.addColorStop(0.5, 'rgba(195, 245, 255, 0.58)');
  beam.addColorStop(1, 'rgba(120, 220, 255, 0)');
  ctx.globalAlpha = 0.78;
  ctx.fillStyle = beam;
  ctx.fillRect(Math.min(beamX0, beamX1), params.y - 20, Math.abs(beamX1 - beamX0), 36);
  ctx.restore();
}
