#!/usr/bin/env node
/**
 * Sanguo Frontline TD (烽火三国：阵防奇谋) — Commercial Steam Store & Library Asset Generator
 *
 * Generates all 6 official Valve Steamworks store & library PNGs at exact required resolutions
 * using `sharp` compositing over genuine in-game Three Kingdoms artwork + SVG calligraphy crests.
 *
 * Output directory: `steam/store-assets/`
 *   1. header_capsule_920x430.png   (920 × 430)
 *   2. main_capsule_1232x706.png    (1232 × 706)
 *   3. small_capsule_462x174.png    (462 × 174)
 *   4. library_capsule_600x900.png  (600 × 900)
 *   5. library_hero_3840x1240.png   (3840 × 1240, strictly zero text)
 *   6. library_logo_1280x720.png    (1280 × 720, transparent RGBA title crest)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const ASSETS = path.join(ROOT, 'public', 'assets');
const OUT_DIR = path.join(ROOT, 'steam', 'store-assets');

fs.mkdirSync(OUT_DIR, { recursive: true });

// Deterministic PRNG for reproducible cinematic fire embers & sparks
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Loads a transparent character/object cutout, scales crisply with Lanczos3,
 * optional horizontal flip, and returns `{ buffer, width, height }`.
 */
async function prepSprite(relPath, targetHeight, { flop = false, sharpen = true, brightness = 1.04, saturation = 1.08 } = {}) {
  const full = path.join(ASSETS, relPath);
  let pipe = sharp(full).ensureAlpha();
  if (flop) pipe = pipe.flop();
  pipe = pipe.resize({ height: Math.round(targetHeight), kernel: 'lanczos3' });
  pipe = pipe.modulate({ brightness, saturation });
  if (sharpen) {
    pipe = pipe.sharpen({ sigma: 0.75, m1: 1.0, m2: 1.8 });
  }
  const { data, info } = await pipe.png().toBuffer({ resolveWithObject: true });
  return { buffer: data, width: info.width, height: info.height };
}

/**
 * Generates a soft dark grounding drop-shadow copy of a sprite for natural depth integration.
 */
async function makeShadowLayer(spriteBuf, width, height, blurSigma = 12, opacity = 0.62) {
  const shadowSvg = Buffer.from(
    `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" fill="rgba(8,4,2,${opacity})"/>
    </svg>`
  );
  // Mask solid dark color by sprite alpha, then blur
  const silhouette = await sharp(spriteBuf)
    .ensureAlpha()
    .composite([{ input: shadowSvg, blend: 'in' }])
    .blur(blurSigma)
    .png()
    .toBuffer();
  return silhouette;
}

/**
 * Creates a soft radial atmospheric rim-glow SVG buffer.
 */
function makeGlowSvg(w, h, circles) {
  const defs = circles
    .map(
      (c, i) => `
      <radialGradient id="g${i}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${c.color}" stop-opacity="${c.opacity}"/>
        <stop offset="55%" stop-color="${c.midColor || c.color}" stop-opacity="${(c.opacity * 0.42).toFixed(3)}"/>
        <stop offset="100%" stop-color="${c.color}" stop-opacity="0"/>
      </radialGradient>`
    )
    .join('');
  const shapes = circles
    .map(
      (c, i) =>
        `<ellipse cx="${c.cx}" cy="${c.cy}" rx="${c.rx}" ry="${c.ry ?? c.rx}" fill="url(#g${i})"/>`
    )
    .join('');
  return Buffer.from(
    `<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg"><defs>${defs}</defs>${shapes}</svg>`
  );
}

/**
 * Generates drifting fire embers, sunlit volumetric rays, moody vignette, and optional imperial bronze border.
 */
function makeAtmosphereSvg(w, h, { seed = 101, emberCount = 56, border = true, vignetteStrength = 0.78, bottomCradle = 0.56, rays = true } = {}) {
  const rand = mulberry32(seed);
  const embers = [];
  for (let i = 0; i < emberCount; i++) {
    const x = Math.round(rand() * w);
    const y = Math.round(rand() * h);
    const r = (0.85 + rand() * 2.4) * (w / 1200);
    const op = (0.22 + rand() * 0.52).toFixed(2);
    const isHot = rand() > 0.42;
    const col = isHot ? '#ffd87a' : '#ff7235';
    const isStreak = rand() > 0.68;
    if (isStreak) {
      const dx = (7 + rand() * 16) * (w / 1200);
      const dy = -(4 + rand() * 11) * (w / 1200);
      embers.push(
        `<line x1="${x}" y1="${y}" x2="${(x + dx).toFixed(1)}" y2="${(y + dy).toFixed(1)}" stroke="${col}" stroke-width="${Math.max(0.9, r * 0.7).toFixed(1)}" stroke-linecap="round" opacity="${op}"/>`
      );
    } else {
      embers.push(
        `<circle cx="${x}" cy="${y}" r="${Math.max(0.75, r * 0.85).toFixed(1)}" fill="${col}" opacity="${op}"/>`
      );
    }
  }

  const pad = Math.max(6, Math.round(Math.min(w, h) * 0.018));
  const cornerLen = Math.max(14, Math.round(Math.min(w, h) * 0.065));
  const borderMarkup = border
    ? `
    <rect x="${pad}" y="${pad}" width="${w - pad * 2}" height="${h - pad * 2}" fill="none" stroke="url(#goldBorder)" stroke-width="${Math.max(1.4, w / 640).toFixed(1)}" opacity="0.72"/>
    <rect x="${pad + 4}" y="${pad + 4}" width="${w - (pad + 4) * 2}" height="${h - (pad + 4) * 2}" fill="none" stroke="#f5d27a" stroke-width="0.75" opacity="0.28"/>
    <g stroke="#f6d57e" stroke-width="${Math.max(2, w / 460).toFixed(1)}" fill="none" opacity="0.9">
      <polyline points="${pad},${pad + cornerLen} ${pad},${pad} ${pad + cornerLen},${pad}"/>
      <polyline points="${w - pad - cornerLen},${pad} ${w - pad},${pad} ${w - pad},${pad + cornerLen}"/>
      <polyline points="${pad},${h - pad - cornerLen} ${pad},${h - pad} ${pad + cornerLen},${h - pad}"/>
      <polyline points="${w - pad - cornerLen},${h - pad} ${w - pad},${h - pad} ${w - pad},${h - pad - cornerLen}"/>
    </g>`
    : '';

  const rayMarkup = rays
    ? `
    <polygon points="${Math.round(w * 0.12)},0 ${Math.round(w * 0.34)},0 ${Math.round(w * 0.62)},${h} ${Math.round(w * 0.36)},${h}" fill="url(#sunRay)" opacity="0.22"/>
    <polygon points="${Math.round(w * 0.56)},0 ${Math.round(w * 0.72)},0 ${Math.round(w * 0.94)},${h} ${Math.round(w * 0.76)},${h}" fill="url(#fireRay)" opacity="0.18"/>`
    : '';

  return Buffer.from(
    `<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="vig" cx="50%" cy="46%" r="68%">
          <stop offset="42%" stop-color="#090605" stop-opacity="0"/>
          <stop offset="82%" stop-color="#0b0604" stop-opacity="${(vignetteStrength * 0.58).toFixed(2)}"/>
          <stop offset="100%" stop-color="#060302" stop-opacity="${vignetteStrength.toFixed(2)}"/>
        </radialGradient>
        <linearGradient id="cradle" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0a0605" stop-opacity="0.34"/>
          <stop offset="22%" stop-color="#0a0605" stop-opacity="0"/>
          <stop offset="56%" stop-color="#0a0605" stop-opacity="0"/>
          <stop offset="82%" stop-color="#0b0504" stop-opacity="${(bottomCradle * 0.72).toFixed(2)}"/>
          <stop offset="100%" stop-color="#070302" stop-opacity="${Math.min(0.95, bottomCradle + 0.28).toFixed(2)}"/>
        </linearGradient>
        <linearGradient id="sunRay" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffe5a3" stop-opacity="0.8"/>
          <stop offset="100%" stop-color="#ff9933" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="fireRay" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ff7a38" stop-opacity="0.75"/>
          <stop offset="100%" stop-color="#cc2414" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="goldBorder" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#ffe89e"/>
          <stop offset="50%" stop-color="#b87c2a"/>
          <stop offset="100%" stop-color="#f7cf6a"/>
        </linearGradient>
      </defs>
      ${rayMarkup}
      <rect width="100%" height="100%" fill="url(#vig)"/>
      <rect width="100%" height="100%" fill="url(#cradle)"/>
      <g>${embers.join('')}</g>
      ${borderMarkup}
    </svg>`
  );
}

/**
 * Generates the monumental Three Kingdoms calligraphic title lockup SVG:
 *   烽火三国 (KaiTi metallic gold calligraphy)
 *   阵防奇谋 (crimson-gold lacquer seal badge)
 *   SANGUO FRONTLINE TD (Georgia wide-tracked imperial serif)
 */
function makeTitleCrestSvg(
  w,
  h,
  {
    cx = w / 2,
    cy = h / 2,
    scale = 1,
    showCrestTop = true,
    showInkBand = true,
    compact = false
  } = {}
) {
  const mainSize = Math.round((compact ? 64 : 112) * scale);
  const subZhSize = Math.round((compact ? 22 : 34) * scale);
  const subEnSize = Math.round((compact ? 14 : 24) * scale);
  const strokeMain = Math.max(3, Math.round(8.5 * scale));
  const strokeMid = Math.max(1.1, Math.round(1.9 * scale));

  const mainY = cy - Math.round((compact ? 6 : 16) * scale);
  const plaqueY = mainY + Math.round((compact ? 30 : 54) * scale);
  const plaqueW = Math.round((compact ? 168 : 292) * scale);
  const plaqueH = Math.round((compact ? 30 : 48) * scale);
  const enY = plaqueY + Math.round((compact ? 30 : 52) * scale);
  const dividerY = enY - Math.round((compact ? 6 : 8) * scale);
  const divSpan = Math.round((compact ? 185 : 330) * scale);
  const divInner = Math.round((compact ? 105 : 190) * scale);

  const inkBand = showInkBand
    ? `
    <ellipse cx="${cx}" cy="${cy + Math.round(12 * scale)}" rx="${Math.round((compact ? 215 : 430) * scale)}" ry="${Math.round((compact ? 74 : 148) * scale)}" fill="url(#inkWash)"/>`
    : '';

  const topCrest = showCrestTop
    ? `
    <g transform="translate(${cx}, ${mainY - Math.round((compact ? 58 : 108) * scale)})">
      <line x1="${-Math.round(140 * scale)}" y1="0" x2="${-Math.round(28 * scale)}" y2="0" stroke="url(#goldRule)" stroke-width="${(2.2 * scale).toFixed(1)}"/>
      <line x1="${Math.round(28 * scale)}" y1="0" x2="${Math.round(140 * scale)}" y2="0" stroke="url(#goldRule)" stroke-width="${(2.2 * scale).toFixed(1)}"/>
      <polygon points="0,${-Math.round(20 * scale)} ${Math.round(20 * scale)},0 0,${Math.round(20 * scale)} ${-Math.round(20 * scale)},0" fill="#7d1418" stroke="#f5ce6e" stroke-width="${(2.4 * scale).toFixed(1)}"/>
      <polygon points="0,${-Math.round(14 * scale)} ${Math.round(14 * scale)},0 0,${Math.round(14 * scale)} ${-Math.round(14 * scale)},0" fill="none" stroke="#ffeab0" stroke-width="${(0.9 * scale).toFixed(1)}" opacity="0.65"/>
      <text x="0" y="${Math.round(6 * scale)}" text-anchor="middle" font-family="'KaiTi','SimSun','Microsoft YaHei',serif" font-weight="bold" font-size="${Math.round(18 * scale)}" fill="#ffe9a6">战</text>
    </g>`
    : '';

  return Buffer.from(
    `<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="inkWash" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#090503" stop-opacity="0.86"/>
          <stop offset="65%" stop-color="#110805" stop-opacity="0.56"/>
          <stop offset="100%" stop-color="#090503" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="goldMain" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fffce6"/>
          <stop offset="32%" stop-color="#ffe894"/>
          <stop offset="68%" stop-color="#f2b846"/>
          <stop offset="100%" stop-color="#c2781e"/>
        </linearGradient>
        <linearGradient id="crimsonPlaque" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#4e0c10" stop-opacity="0.95"/>
          <stop offset="22%" stop-color="#8c181d" stop-opacity="0.98"/>
          <stop offset="50%" stop-color="#a81f24" stop-opacity="0.98"/>
          <stop offset="78%" stop-color="#8c181d" stop-opacity="0.98"/>
          <stop offset="100%" stop-color="#4e0c10" stop-opacity="0.95"/>
        </linearGradient>
        <linearGradient id="goldRule" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#f5ce6e" stop-opacity="0"/>
          <stop offset="50%" stop-color="#ffe79e" stop-opacity="0.95"/>
          <stop offset="100%" stop-color="#f5ce6e" stop-opacity="0"/>
        </linearGradient>
        <filter id="softDrop" x="-15%" y="-15%" width="130%" height="130%">
          <feDropShadow dx="0" dy="${Math.round(5 * scale)}" stdDeviation="${Math.round(6 * scale)}" flood-color="#000000" flood-opacity="0.85"/>
        </filter>
      </defs>

      ${inkBand}
      ${topCrest}

      <!-- Monumental Calligraphic Main Title: 烽火三国 -->
      <g filter="url(#softDrop)">
        <text x="${cx}" y="${mainY}" text-anchor="middle"
          font-family="'KaiTi','SimSun','Microsoft YaHei',serif"
          font-weight="900" font-size="${mainSize}" letter-spacing="${Math.round(10 * scale)}"
          fill="#1a0b06" stroke="#120704" stroke-width="${strokeMain}" stroke-linejoin="round">烽火三国</text>
        <text x="${cx}" y="${mainY}" text-anchor="middle"
          font-family="'KaiTi','SimSun','Microsoft YaHei',serif"
          font-weight="900" font-size="${mainSize}" letter-spacing="${Math.round(10 * scale)}"
          fill="url(#goldMain)" stroke="#5c2808" stroke-width="${strokeMid}" stroke-linejoin="round">烽火三国</text>
      </g>

      <!-- Imperial Crimson-Gold Subtitle Plaque: 阵防奇谋 -->
      <g filter="url(#softDrop)">
        <rect x="${cx - plaqueW / 2}" y="${plaqueY - plaqueH / 2}" width="${plaqueW}" height="${plaqueH}" rx="${Math.round(6 * scale)}"
          fill="url(#crimsonPlaque)" stroke="#f4ca66" stroke-width="${Math.max(1.5, 2.2 * scale).toFixed(1)}"/>
        <rect x="${cx - plaqueW / 2 + 4 * scale}" y="${plaqueY - plaqueH / 2 + 4 * scale}" width="${plaqueW - 8 * scale}" height="${plaqueH - 8 * scale}" rx="${Math.round(3 * scale)}"
          fill="none" stroke="#ffeab0" stroke-width="${Math.max(0.7, 0.9 * scale).toFixed(1)}" opacity="0.48"/>
        <text x="${cx}" y="${plaqueY + Math.round(subZhSize * 0.35)}" text-anchor="middle"
          font-family="'KaiTi','Microsoft YaHei','SimHei',serif"
          font-weight="bold" font-size="${subZhSize}" letter-spacing="${Math.round(12 * scale)}"
          fill="#fff2c6">阵防奇谋</text>
      </g>

      <!-- Wide-tracked English Subtitle: SANGUO FRONTLINE TD -->
      <line x1="${cx - divSpan}" y1="${dividerY}" x2="${cx - divInner}" y2="${dividerY}" stroke="url(#goldRule)" stroke-width="${Math.max(1.2, 1.8 * scale).toFixed(1)}"/>
      <line x1="${cx + divInner}" y1="${dividerY}" x2="${cx + divSpan}" y2="${dividerY}" stroke="url(#goldRule)" stroke-width="${Math.max(1.2, 1.8 * scale).toFixed(1)}"/>
      <text x="${cx}" y="${enY}" text-anchor="middle"
        font-family="'Georgia','Times New Roman',serif"
        font-weight="bold" font-size="${subEnSize}" letter-spacing="${Math.round((compact ? 2.4 : 4.2) * scale)}"
        fill="#140905" stroke="#0d0603" stroke-width="${Math.max(2.4, 4.5 * scale).toFixed(1)}" stroke-linejoin="round">SANGUO FRONTLINE TD</text>
      <text x="${cx}" y="${enY}" text-anchor="middle"
        font-family="'Georgia','Times New Roman',serif"
        font-weight="bold" font-size="${subEnSize}" letter-spacing="${Math.round((compact ? 2.4 : 4.2) * scale)}"
        fill="#f8dfa0">SANGUO FRONTLINE TD</text>
    </svg>`
  );
}

/**
 * Crops an overlay image buffer to the visible intersection inside `[0..canvasW, 0..canvasH]`
 * so `sharp.composite()` handles edge-bleeding portraits/heroes cleanly with zero bounds errors.
 */
async function clipOverlayToCanvas(buf, width, height, left, top, canvasW, canvasH) {
  const rx = Math.round(left);
  const ry = Math.round(top);
  const srcX = Math.max(0, -rx);
  const srcY = Math.max(0, -ry);
  const dstX = Math.max(0, rx);
  const dstY = Math.max(0, ry);
  const visW = Math.min(width - srcX, canvasW - dstX);
  const visH = Math.min(height - srcY, canvasH - dstY);
  if (visW <= 0 || visH <= 0) return null;
  if (srcX === 0 && srcY === 0 && visW === width && visH === height) {
    return { input: buf, left: dstX, top: dstY };
  }
  const cropped = await sharp(buf)
    .extract({ left: srcX, top: srcY, width: visW, height: visH })
    .png()
    .toBuffer();
  return { input: cropped, left: dstX, top: dstY };
}

/**
 * Helper to place a prepared sprite + grounded shadow safely clamped inside canvas bounds.
 */
async function addSpriteWithShadow(
  layers,
  sprite,
  left,
  top,
  canvasW,
  canvasH,
  { shadowOffset = 8, shadowBlur = 10, shadowOpacity = 0.58 } = {}
) {
  const shadow = await makeShadowLayer(sprite.buffer, sprite.width, sprite.height, shadowBlur, shadowOpacity);
  const shadowEntry = await clipOverlayToCanvas(
    shadow,
    sprite.width,
    sprite.height,
    left + shadowOffset,
    top + shadowOffset,
    canvasW,
    canvasH
  );
  if (shadowEntry) layers.push(shadowEntry);
  const spriteEntry = await clipOverlayToCanvas(sprite.buffer, sprite.width, sprite.height, left, top, canvasW, canvasH);
  if (spriteEntry) layers.push(spriteEntry);
}

/**
 * Builds a seamless 3-panel panoramic background (`battlefield_base` -> `yangtze_river` -> `frontier_bastion`)
 * resized to exact `(W, H)` with soft alpha cross-fades so there are zero hard vertical seams.
 */
async function buildPanoramicBackground(W, H) {
  const leftW = Math.round(W * 0.42);
  const midW = Math.round(W * 0.44);
  const rightW = Math.round(W * 0.42);

  const [leftBuf, midBuf, rightBuf] = await Promise.all([
    sharp(path.join(ASSETS, 'map', 'battlefield_base.jpg')).resize(leftW, H, { fit: 'cover', position: 'left' }).ensureAlpha().png().toBuffer(),
    sharp(path.join(ASSETS, 'map', 'yangtze_river.jpg')).resize(midW, H, { fit: 'cover', position: 'center' }).ensureAlpha().png().toBuffer(),
    sharp(path.join(ASSETS, 'map', 'frontier_bastion.jpg')).resize(rightW, H, { fit: 'cover', position: 'right' }).ensureAlpha().png().toBuffer()
  ]);

  const makeFeatherMask = (w, h, fadeLeft, fadeRight) => {
    const lStop = fadeLeft ? 18 : 0;
    const rStop = fadeRight ? 82 : 100;
    return Buffer.from(
      `<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="m" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="${fadeLeft ? 0 : 1}"/>
            <stop offset="${lStop}%" stop-color="#ffffff" stop-opacity="1"/>
            <stop offset="${rStop}%" stop-color="#ffffff" stop-opacity="1"/>
            <stop offset="100%" stop-color="#ffffff" stop-opacity="${fadeRight ? 0 : 1}"/>
          </linearGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#m)"/>
      </svg>`
    );
  };

  const midFeathered = await sharp(midBuf)
    .composite([{ input: makeFeatherMask(midW, H, true, true), blend: 'dest-in' }])
    .png()
    .toBuffer();

  const rightFeathered = await sharp(rightBuf)
    .composite([{ input: makeFeatherMask(rightW, H, true, false), blend: 'dest-in' }])
    .png()
    .toBuffer();

  return sharp({
    create: { width: W, height: H, channels: 4, background: { r: 16, g: 11, b: 8, alpha: 1 } }
  })
    .composite([
      { input: leftBuf, left: 0, top: 0 },
      { input: rightFeathered, left: W - rightW, top: 0 },
      { input: midFeathered, left: Math.round((W - midW) / 2), top: 0 }
    ])
    .modulate({ brightness: 0.72, saturation: 1.12 })
    .png()
    .toBuffer();
}

// ============================================================================
// 1. Library Logo — 1280 × 720 Transparent RGBA Title Crest
// ============================================================================
async function generateLibraryLogo() {
  const W = 1280;
  const H = 720;
  const outPath = path.join(OUT_DIR, 'library_logo_1280x720.png');
  const crestSvg = makeTitleCrestSvg(W, H, {
    cx: W / 2,
    cy: H * 0.51,
    scale: 1.52,
    showCrestTop: true,
    showInkBand: false,
    compact: false
  });
  await sharp({
    create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } }
  })
    .composite([{ input: crestSvg, left: 0, top: 0 }])
    .png({ compressionLevel: 9 })
    .toFile(outPath);
  return outPath;
}

// ============================================================================
// 2. Main Capsule — 1232 × 706 Storefront Centerpiece
// ============================================================================
async function generateMainCapsule() {
  const W = 1232;
  const H = 706;
  const outPath = path.join(OUT_DIR, 'main_capsule_1232x706.png');

  const bg = await sharp(path.join(ASSETS, 'map', 'yangtze_river.jpg'))
    .resize(W, H, { fit: 'cover', position: 'center' })
    .modulate({ brightness: 0.66, saturation: 1.15 })
    .blur(0.6)
    .png()
    .toBuffer();

  const [ship, trebuchet, cav, zhuge, guanyu, zhaoyun, caocao, lubu] = await Promise.all([
    prepSprite('bosses/boss_caocao_ship.png', 300, { brightness: 0.96, saturation: 1.1 }),
    prepSprite('buildings/trebuchet.png', 200, { brightness: 0.94 }),
    prepSprite('units/ally_cavalry.png', 180, { brightness: 1.0 }),
    prepSprite('heroes/zhugeliang.png', 355, { brightness: 1.06 }),
    prepSprite('heroes/guanyu.png', 435, { brightness: 1.08, saturation: 1.12 }),
    prepSprite('heroes/zhaoyun.png', 370, { brightness: 1.08, saturation: 1.1 }),
    prepSprite('heroes/caocao.png', 375, { flop: true, brightness: 1.04 }),
    prepSprite('heroes/lubu.png', 460, { flop: true, brightness: 1.08, saturation: 1.14 })
  ]);

  const layers = [];

  // Dramatic battle horizon glows (jade-gold Shu left vs crimson-fire Wei right)
  layers.push({
    input: makeGlowSvg(W, H, [
      { cx: W * 0.24, cy: H * 0.44, rx: 350, ry: 270, color: '#2ea87e', midColor: '#f0b84a', opacity: 0.34 },
      { cx: W * 0.78, cy: H * 0.42, rx: 380, ry: 290, color: '#e6421f', midColor: '#ff962e', opacity: 0.44 },
      { cx: W * 0.50, cy: H * 0.32, rx: 280, ry: 210, color: '#ffae38', midColor: '#d94816', opacity: 0.30 }
    ]),
    left: 0,
    top: 0,
    blend: 'screen'
  });

  // Midground war machines & Dragon Warship
  await addSpriteWithShadow(layers, ship, Math.round(W * 0.54), Math.round(H * 0.03), W, H, { shadowBlur: 14, shadowOpacity: 0.55 });
  await addSpriteWithShadow(layers, trebuchet, 22, Math.round(H * 0.10), W, H, { shadowBlur: 10, shadowOpacity: 0.5 });
  await addSpriteWithShadow(layers, cav, Math.round(W * 0.34), Math.round(H * 0.40), W, H, { shadowBlur: 10, shadowOpacity: 0.5 });

  // Hero ensembles — zero cropped heads, opposing dynamic clash into center!
  await addSpriteWithShadow(layers, zhuge, Math.round(W * 0.27), Math.round(H * 0.05), W, H, { shadowBlur: 12 });
  await addSpriteWithShadow(layers, caocao, Math.round(W * 0.54), Math.round(H * 0.14), W, H, { shadowBlur: 12 });
  await addSpriteWithShadow(layers, guanyu, Math.round(W * 0.06), Math.round(H * 0.16), W, H, { shadowBlur: 14 });
  await addSpriteWithShadow(layers, lubu, Math.round(W * 0.68), Math.round(H * 0.04), W, H, { shadowBlur: 14 });
  await addSpriteWithShadow(layers, zhaoyun, -10, Math.round(H * 0.38), W, H, { shadowBlur: 12 });

  // Atmospheric vignette, volumetric rays, fire embers & gilded bronze frame
  layers.push({
    input: makeAtmosphereSvg(W, H, { seed: 3001, emberCount: 72, border: true, vignetteStrength: 0.76, bottomCradle: 0.66 }),
    left: 0,
    top: 0
  });

  // Monumental centered-lower title crest
  layers.push({
    input: makeTitleCrestSvg(W, H, {
      cx: W / 2,
      cy: H * 0.74,
      scale: 0.92,
      showCrestTop: true,
      showInkBand: true,
      compact: false
    }),
    left: 0,
    top: 0
  });

  await sharp(bg).composite(layers).png({ compressionLevel: 9 }).toFile(outPath);
  return outPath;
}

// ============================================================================
// 3. Header Capsule — 920 × 430 Steam Store Header
// ============================================================================
async function generateHeaderCapsule() {
  const W = 920;
  const H = 430;
  const outPath = path.join(OUT_DIR, 'header_capsule_920x430.png');

  const bg = await sharp(path.join(ASSETS, 'map', 'yangtze_river.jpg'))
    .resize(W, H, { fit: 'cover', position: 'center' })
    .modulate({ brightness: 0.62, saturation: 1.16 })
    .blur(0.7)
    .png()
    .toBuffer();

  const [ship, zhuge, guanyu, zhaoyun, lubu] = await Promise.all([
    prepSprite('bosses/boss_caocao_ship.png', 215, { brightness: 0.94 }),
    prepSprite('heroes/zhugeliang.png', 255, { brightness: 1.05 }),
    prepSprite('heroes/guanyu.png', 325, { brightness: 1.08, saturation: 1.12 }),
    prepSprite('heroes/zhaoyun.png', 260, { brightness: 1.08 }),
    prepSprite('heroes/lubu.png', 350, { flop: true, brightness: 1.08, saturation: 1.14 })
  ]);

  const layers = [
    {
      input: makeGlowSvg(W, H, [
        { cx: W * 0.20, cy: H * 0.45, rx: 260, ry: 200, color: '#2da67b', midColor: '#f2ba4e', opacity: 0.34 },
        { cx: W * 0.80, cy: H * 0.42, rx: 280, ry: 210, color: '#e6401e', midColor: '#ff962e', opacity: 0.46 }
      ]),
      left: 0,
      top: 0,
      blend: 'screen'
    }
  ];

  await addSpriteWithShadow(layers, ship, Math.round(W * 0.56), 14, W, H, { shadowBlur: 12, shadowOpacity: 0.52 });
  await addSpriteWithShadow(layers, zhuge, Math.round(W * 0.23), 26, W, H, { shadowBlur: 10 });
  await addSpriteWithShadow(layers, guanyu, 18, 30, W, H, { shadowBlur: 12 });
  await addSpriteWithShadow(layers, zhaoyun, -24, 154, W, H, { shadowBlur: 10 });
  await addSpriteWithShadow(layers, lubu, Math.round(W * 0.62), 6, W, H, { shadowBlur: 12 });

  layers.push({
    input: makeAtmosphereSvg(W, H, { seed: 3002, emberCount: 54, border: true, vignetteStrength: 0.78, bottomCradle: 0.68 }),
    left: 0,
    top: 0
  });

  layers.push({
    input: makeTitleCrestSvg(W, H, {
      cx: W * 0.50,
      cy: H * 0.67,
      scale: 0.68,
      showCrestTop: true,
      showInkBand: true,
      compact: false
    }),
    left: 0,
    top: 0
  });

  await sharp(bg).composite(layers).png({ compressionLevel: 9 }).toFile(outPath);
  return outPath;
}

// ============================================================================
// 4. Small Capsule — 462 × 174 Search / List Thumbnail (High Contrast & Legible!)
// ============================================================================
async function generateSmallCapsule() {
  const W = 462;
  const H = 174;
  const outPath = path.join(OUT_DIR, 'small_capsule_462x174.png');

  const bg = await sharp(path.join(ASSETS, 'map', 'yangtze_river.jpg'))
    .resize(W, H, { fit: 'cover', position: 'center' })
    .modulate({ brightness: 0.52, saturation: 1.15 })
    .blur(1.2)
    .png()
    .toBuffer();

  const [guanyu, lubu] = await Promise.all([
    prepSprite('heroes/guanyu.png', 196, { brightness: 1.1, saturation: 1.12 }),
    prepSprite('heroes/lubu.png', 206, { flop: true, brightness: 1.1, saturation: 1.14 })
  ]);

  const layers = [
    {
      input: makeGlowSvg(W, H, [
        { cx: 78, cy: 88, rx: 125, ry: 95, color: '#2ea87e', midColor: '#f2be52', opacity: 0.36 },
        { cx: W - 78, cy: 84, rx: 135, ry: 95, color: '#e63e1c', midColor: '#ff942e', opacity: 0.44 }
      ]),
      left: 0,
      top: 0,
      blend: 'screen'
    }
  ];

  // Anchor Guan Yu (left) & Lu Bu (right) framing the bold centered title
  await addSpriteWithShadow(layers, guanyu, -36, 2, W, H, { shadowOffset: 4, shadowBlur: 6 });
  await addSpriteWithShadow(layers, lubu, W - lubu.width + 38, -6, W, H, { shadowOffset: 4, shadowBlur: 6 });

  layers.push({
    input: makeAtmosphereSvg(W, H, { seed: 3003, emberCount: 30, border: true, vignetteStrength: 0.8, bottomCradle: 0.5, rays: false }),
    left: 0,
    top: 0
  });

  layers.push({
    input: makeTitleCrestSvg(W, H, {
      cx: W / 2,
      cy: H * 0.53,
      scale: 0.72,
      showCrestTop: false,
      showInkBand: true,
      compact: true
    }),
    left: 0,
    top: 0
  });

  await sharp(bg).composite(layers).png({ compressionLevel: 9 }).toFile(outPath);
  return outPath;
}

// ============================================================================
// 5. Library Capsule — 600 × 900 Vertical Box Art (Theatrical Pyramid!)
// ============================================================================
async function generateLibraryCapsule() {
  const W = 600;
  const H = 900;
  const outPath = path.join(OUT_DIR, 'library_capsule_600x900.png');

  // Layered vertical sky-to-river backdrop: fiery fortress top + Yangtze river lower battlefield
  const [topBg, botBg] = await Promise.all([
    sharp(path.join(ASSETS, 'map', 'battlefield_base.jpg'))
      .resize(W, Math.round(H * 0.62), { fit: 'cover', position: 'center' })
      .modulate({ brightness: 0.58, saturation: 1.14 })
      .ensureAlpha()
      .png()
      .toBuffer(),
    sharp(path.join(ASSETS, 'map', 'yangtze_river.jpg'))
      .resize(W, Math.round(H * 0.62), { fit: 'cover', position: 'center' })
      .modulate({ brightness: 0.68, saturation: 1.18 })
      .ensureAlpha()
      .png()
      .toBuffer()
  ]);

  const fadeMask = Buffer.from(
    `<svg width="${W}" height="${Math.round(H * 0.62)}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="vm" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fff" stop-opacity="0"/>
          <stop offset="32%" stop-color="#fff" stop-opacity="1"/>
          <stop offset="100%" stop-color="#fff" stop-opacity="1"/>
        </linearGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#vm)"/>
    </svg>`
  );
  const botFeathered = await sharp(botBg)
    .composite([{ input: fadeMask, blend: 'dest-in' }])
    .png()
    .toBuffer();

  const bg = await sharp({
    create: { width: W, height: H, channels: 4, background: { r: 14, g: 9, b: 6, alpha: 1 } }
  })
    .composite([
      { input: topBg, left: 0, top: 0 },
      { input: botFeathered, left: 0, top: H - Math.round(H * 0.62) }
    ])
    .png()
    .toBuffer();

  const [ship, zhuge, lubu, guanyu, zhaoyun, caocao] = await Promise.all([
    prepSprite('bosses/boss_caocao_ship.png', 240, { brightness: 0.94 }),
    prepSprite('heroes/zhugeliang.png', 320, { brightness: 1.08 }),
    prepSprite('heroes/lubu.png', 376, { flop: true, brightness: 1.08, saturation: 1.14 }),
    prepSprite('heroes/guanyu.png', 380, { brightness: 1.08, saturation: 1.12 }),
    prepSprite('heroes/zhaoyun.png', 300, { brightness: 1.08 }),
    prepSprite('heroes/caocao.png', 315, { flop: true, brightness: 1.05 })
  ]);

  const layers = [
    {
      input: makeGlowSvg(W, H, [
        { cx: W * 0.50, cy: H * 0.24, rx: 280, ry: 220, color: '#ffae38', midColor: '#cf3816', opacity: 0.44 },
        { cx: W * 0.24, cy: H * 0.52, rx: 230, ry: 240, color: '#2ea87e', midColor: '#56c2ff', opacity: 0.30 },
        { cx: W * 0.78, cy: H * 0.46, rx: 240, ry: 240, color: '#e63e1c', midColor: '#ff962e', opacity: 0.40 }
      ]),
      left: 0,
      top: 0,
      blend: 'screen'
    }
  ];

  // Pyramid Hero Staging: Dragon Ship top-back -> Zhuge & Cao Cao upper -> Guan Yu & Lu Bu mid (zero face overlap!) -> Zhao Yun foreground left
  await addSpriteWithShadow(layers, ship, Math.round((W - ship.width) / 2), 24, W, H, { shadowBlur: 14, shadowOpacity: 0.52 });
  await addSpriteWithShadow(layers, zhuge, 34, 114, W, H, { shadowBlur: 12 });
  await addSpriteWithShadow(layers, caocao, W - caocao.width - 28, 138, W, H, { shadowBlur: 12 });
  await addSpriteWithShadow(layers, lubu, W - lubu.width + 44, 212, W, H, { shadowBlur: 14 });
  await addSpriteWithShadow(layers, guanyu, -4, 290, W, H, { shadowBlur: 14 });
  await addSpriteWithShadow(layers, zhaoyun, -24, 434, W, H, { shadowBlur: 12 });

  // Strong lower dark-lacquer cradle for crisp vertical box-art title
  layers.push({
    input: makeAtmosphereSvg(W, H, { seed: 3004, emberCount: 68, border: true, vignetteStrength: 0.80, bottomCradle: 0.82 }),
    left: 0,
    top: 0
  });

  layers.push({
    input: makeTitleCrestSvg(W, H, {
      cx: W / 2,
      cy: H * 0.82,
      scale: 0.68,
      showCrestTop: true,
      showInkBand: true,
      compact: false
    }),
    left: 0,
    top: 0
  });

  await sharp(bg).composite(layers).png({ compressionLevel: 9 }).toFile(outPath);
  return outPath;
}

// ============================================================================
// 6. Library Hero — 3840 × 1240 Ultra-Wide Atmospheric Background (STRICTLY ZERO TEXT!)
// ============================================================================
async function generateLibraryHero() {
  const W = 3840;
  const H = 1240;
  const outPath = path.join(OUT_DIR, 'library_hero_3840x1240.png');

  const bg = await buildPanoramicBackground(W, H);

  // Position heroes cleanly in Left 0..32% and Right 68..100% safe zones so Steam's centered logo floats cleanly over the blazing Red Cliffs river!
  const [ship, trebuchet, cav, ram, zhuge, guanyu, zhaoyun, zhouyu, caocao, lubu] = await Promise.all([
    prepSprite('bosses/boss_caocao_ship.png', 590, { brightness: 0.94, saturation: 1.12 }),
    prepSprite('buildings/trebuchet.png', 400, { brightness: 0.92 }),
    prepSprite('units/ally_cavalry.png', 360, { brightness: 1.0 }),
    prepSprite('units/enemy_ram.png', 370, { brightness: 0.96 }),
    prepSprite('heroes/zhugeliang.png', 650, { brightness: 1.06 }),
    prepSprite('heroes/guanyu.png', 790, { brightness: 1.08, saturation: 1.12 }),
    prepSprite('heroes/zhaoyun.png', 670, { brightness: 1.08 }),
    prepSprite('heroes/zhouyu.png', 620, { brightness: 1.06 }),
    prepSprite('heroes/caocao.png', 700, { flop: true, brightness: 1.05 }),
    prepSprite('heroes/lubu.png', 850, { flop: true, brightness: 1.08, saturation: 1.14 })
  ]);

  const layers = [
    {
      input: makeGlowSvg(W, H, [
        { cx: W * 0.18, cy: H * 0.48, rx: 780, ry: 520, color: '#2ea87e', midColor: '#f2ba4e', opacity: 0.34 },
        { cx: W * 0.50, cy: H * 0.44, rx: 680, ry: 440, color: '#ffae38', midColor: '#c94016', opacity: 0.28 },
        { cx: W * 0.82, cy: H * 0.45, rx: 820, ry: 540, color: '#e63e1c', midColor: '#ff942e', opacity: 0.44 }
      ]),
      left: 0,
      top: 0,
      blend: 'screen'
    }
  ];

  // Left Flank (Shu Alliance & Siege Defense)
  await addSpriteWithShadow(layers, trebuchet, 70, 210, W, H, { shadowOffset: 14, shadowBlur: 18 });
  await addSpriteWithShadow(layers, cav, 1190, 770, W, H, { shadowOffset: 12, shadowBlur: 16 });
  await addSpriteWithShadow(layers, zhuge, 780, 150, W, H, { shadowOffset: 14, shadowBlur: 20 });
  await addSpriteWithShadow(layers, zhouyu, 1080, 230, W, H, { shadowOffset: 14, shadowBlur: 20 });
  await addSpriteWithShadow(layers, guanyu, 290, 240, W, H, { shadowOffset: 16, shadowBlur: 22 });
  await addSpriteWithShadow(layers, zhaoyun, 60, 520, W, H, { shadowOffset: 14, shadowBlur: 18 });

  // Right Flank (Wei Armada & Warlord Vanguard)
  await addSpriteWithShadow(layers, ship, 2360, 90, W, H, { shadowOffset: 18, shadowBlur: 24, shadowOpacity: 0.52 });
  await addSpriteWithShadow(layers, ram, 2440, 760, W, H, { shadowOffset: 14, shadowBlur: 18 });
  await addSpriteWithShadow(layers, caocao, 2720, 240, W, H, { shadowOffset: 16, shadowBlur: 20 });
  await addSpriteWithShadow(layers, lubu, 3010, 120, W, H, { shadowOffset: 18, shadowBlur: 22 });

  // Wide atmospheric embers, dusk rays, and vignette — ZERO border, ZERO text!
  layers.push({
    input: makeAtmosphereSvg(W, H, {
      seed: 3099,
      emberCount: 112,
      border: false,
      vignetteStrength: 0.72,
      bottomCradle: 0.54,
      rays: true
    }),
    left: 0,
    top: 0
  });

  await sharp(bg).composite(layers).png({ compressionLevel: 9 }).toFile(outPath);
  return outPath;
}

async function main() {
  console.log('Generating Sanguo Frontline TD Steam Store & Library Assets...');
  const jobs = [
    { name: 'library_logo_1280x720.png', w: 1280, h: 720, fn: generateLibraryLogo },
    { name: 'main_capsule_1232x706.png', w: 1232, h: 706, fn: generateMainCapsule },
    { name: 'header_capsule_920x430.png', w: 920, h: 430, fn: generateHeaderCapsule },
    { name: 'small_capsule_462x174.png', w: 462, h: 174, fn: generateSmallCapsule },
    { name: 'library_capsule_600x900.png', w: 600, h: 900, fn: generateLibraryCapsule },
    { name: 'library_hero_3840x1240.png', w: 3840, h: 1240, fn: generateLibraryHero }
  ];

  for (const job of jobs) {
    const outPath = await job.fn();
    const meta = await sharp(outPath).metadata();
    const stat = fs.statSync(outPath);
    if (meta.width !== job.w || meta.height !== job.h || stat.size === 0) {
      throw new Error(`Dimension mismatch for ${job.name}: expected ${job.w}x${job.h}, got ${meta.width}x${meta.height} (${stat.size} bytes)`);
    }
    console.log(`  OK  ${job.name}  ${meta.width}x${meta.height}  ch=${meta.channels}  ${(stat.size / 1024).toFixed(1)} KB`);
  }
  console.log('All 6 official Valve Steamworks store & library assets verified!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
