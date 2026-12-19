import type { MapTheme } from '../types';

/**
 * Lightweight, zero-GC pooled biome atmospheric weather renderer (< 0.2ms/frame).
 * Pure Canvas 2D (zero DOM, zero ctx.filter, zero per-frame object/string allocations),
 * 100% WeChat MiniGame compatible with automatic `lowPower` halving.
 */

interface WeatherSeed {
  readonly u: number;
  readonly v: number;
  readonly vx: number;
  readonly vy: number;
  readonly size: number;
  readonly phase: number;
  readonly variant: number;
}

function createWeatherPool(
  count: number,
  vxBase: number,
  vxSpread: number,
  vyBase: number,
  vySpread: number,
  sizeBase: number,
  sizeSpread: number,
  primeOffset: number
): readonly WeatherSeed[] {
  const pool: WeatherSeed[] = new Array(count);
  for (let i = 0; i < count; i++) {
    // Deterministic low-discrepancy quasi-random distribution across [0..1]
    const s1 = ((i * 73 + primeOffset * 19) % 997) / 997;
    const s2 = ((i * 193 + primeOffset * 41) % 991) / 991;
    const s3 = ((i * 37 + primeOffset * 11) % 251) / 251;
    const s4 = ((i * 59 + primeOffset * 23) % 241) / 241;
    pool[i] = {
      u: s1,
      v: s2,
      vx: vxBase + s3 * vxSpread,
      vy: vyBase + s4 * vySpread,
      size: sizeBase + ((i * 17 + primeOffset) % 11) / 11 * sizeSpread,
      phase: s1 * Math.PI * 2 + i * 0.73,
      variant: i % 3
    };
  }
  return pool;
}

// Pre-allocated static pools (zero GC allocations during gameplay)
const RIVER_MIST_BANDS = createWeatherPool(4, 14, 10, 0, 0, 155, 65, 3);
const RIVER_EMBERS = createWeatherPool(22, 16, 20, -24, -18, 1.3, 1.5, 7);

const VALLEY_WIND_STREAKS = createWeatherPool(12, 86, 54, 24, 16, 48, 36, 13);
const VALLEY_FIREFLIES = createWeatherPool(18, 11, 12, -5, 10, 1.4, 1.1, 19);

const LOESS_DUST_MOTES = createWeatherPool(26, 26, 28, -5, 8, 1.1, 1.4, 29);
const LOESS_HAZE_BANDS = createWeatherPool(2, 18, 10, 0, 0, 210, 60, 31);

const FRONTIER_CLOUD_SHADOWS = createWeatherPool(4, 11, 8, 2, 2, 190, 85, 37);
const FRONTIER_EMBERS = createWeatherPool(22, 30, 28, -14, -14, 1.3, 1.3, 43);

function wrapSpan(val: number, span: number): number {
  const m = val % span;
  return m < 0 ? m + span : m;
}

/**
 * Draws biome-specific ambient weather atmosphere in screen space (`viewW x stageH`).
 * - `yangtze_river`: drifting river mist bands + rising warm fire-boat embers
 * - `mountain_valley`: diagonal autumn wind streaks + glowing firefly sparks
 * - `loess_pass`: golden sunset dust motes across the battlefield
 * - `frontier_bastion`: drifting war-banner embers & cloud shadows
 */
export function drawBiomeWeather(
  ctx: CanvasRenderingContext2D,
  mapTheme: MapTheme | string,
  viewW: number,
  stageH: number,
  timeSec: number,
  lowPower = false,
  cameraX = 0,
  cameraY = 0
): void {
  if (viewW <= 0 || stageH <= 0) return;
  const step = lowPower ? 2 : 1;

  ctx.save();

  if (mapTheme === 'yangtze_river') {
    // 1. Drifting translucent river mist veil bands (concentric soft ellipses — zero per-frame gradients)
    const mistSpanX = viewW + 380;
    ctx.fillStyle = '#d4eef7';
    for (let i = 0; i < RIVER_MIST_BANDS.length; i += step) {
      const m = RIVER_MIST_BANDS[i];
      const bx = wrapSpan(m.u * mistSpanX + timeSec * m.vx - cameraX * 0.22, mistSpanX) - 190;
      const by = stageH * (0.24 + m.v * 0.64) + Math.sin(timeSec * 0.55 + m.phase) * 14 - (cameraY * 0.1) % 36;
      const rx = m.size;
      const ry = rx * 0.22;
      const breathe = 0.042 + 0.018 * Math.sin(timeSec * 0.8 + m.phase);

      ctx.globalAlpha = breathe;
      ctx.beginPath();
      ctx.ellipse(bx, by, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = breathe * 0.85;
      ctx.beginPath();
      ctx.ellipse(bx + rx * 0.12, by - ry * 0.14, rx * 0.58, ry * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Rising warm fire-boat embers with gentle river-breeze curl
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < RIVER_EMBERS.length; i += step) {
      const p = RIVER_EMBERS[i];
      const ex = wrapSpan(
        p.u * viewW + timeSec * p.vx + Math.sin(timeSec * 1.9 + p.phase) * 18 - cameraX * 0.42,
        viewW
      );
      const ey = wrapSpan(p.v * stageH + timeSec * p.vy - cameraY * 0.3, stageH);
      const flicker = 0.34 + 0.42 * Math.abs(Math.sin(timeSec * 3.4 + p.phase));

      // Soft warm ember glow halo
      ctx.fillStyle = p.variant === 0 ? '#ff6f28' : '#ff9f38';
      ctx.globalAlpha = flicker * 0.34;
      ctx.beginPath();
      ctx.arc(ex, ey, p.size * 2.25, 0, Math.PI * 2);
      ctx.fill();

      // Bright incandescent ember core
      ctx.fillStyle = p.variant === 2 ? '#fff0b3' : '#ffc864';
      ctx.globalAlpha = flicker * 0.82;
      ctx.beginPath();
      ctx.arc(ex, ey, p.size * 0.95, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (mapTheme === 'mountain_valley') {
    // 1. Diagonal autumn wind streaks sweeping across the mountain gorge
    const windSpanX = viewW + 220;
    const windSpanY = stageH + 140;
    ctx.lineCap = 'round';
    for (let i = 0; i < VALLEY_WIND_STREAKS.length; i += step) {
      const w = VALLEY_WIND_STREAKS[i];
      const wx = wrapSpan(w.u * windSpanX + timeSec * w.vx - cameraX * 0.38, windSpanX) - 110;
      const wy = wrapSpan(w.v * windSpanY + timeSec * w.vy - cameraY * 0.28, windSpanY) - 70;
      const gust = 0.5 + 0.5 * Math.sin(timeSec * 1.85 + w.phase);
      const len = w.size * (0.85 + gust * 0.35);
      const dx = len * 0.93;
      const dy = len * 0.28;

      ctx.strokeStyle = w.variant === 0 ? '#f7d9a8' : '#e8b97a';
      ctx.lineWidth = w.variant === 1 ? 1.5 : 1.05;
      ctx.globalAlpha = (0.09 + gust * 0.13);
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + dx * 0.52, wy + dy * 0.52 - 5.5, wx + dx, wy + dy);
      ctx.stroke();
    }

    // 2. Glowing valley firefly sparks weaving gently across dusk foliage
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < VALLEY_FIREFLIES.length; i += step) {
      const f = VALLEY_FIREFLIES[i];
      const fx = wrapSpan(
        f.u * viewW + timeSec * f.vx + Math.sin(timeSec * 1.35 + f.phase) * 26 - cameraX * 0.45,
        viewW
      );
      const fy = wrapSpan(
        f.v * stageH + timeSec * f.vy + Math.cos(timeSec * 1.65 + f.phase * 1.3) * 18 - cameraY * 0.32,
        stageH
      );
      const twinkle = 0.22 + 0.78 * Math.pow(0.5 + 0.5 * Math.sin(timeSec * 2.9 + f.phase), 2);

      // Soft warm chartreuse-gold firefly halo
      ctx.fillStyle = f.variant === 0 ? '#ffe47a' : '#c8ff6e';
      ctx.globalAlpha = twinkle * 0.28;
      ctx.beginPath();
      ctx.arc(fx, fy, f.size * 2.8, 0, Math.PI * 2);
      ctx.fill();

      // Luminous spark heart
      ctx.fillStyle = '#fff9cc';
      ctx.globalAlpha = twinkle * 0.88;
      ctx.beginPath();
      ctx.arc(fx, fy, f.size * 0.95, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (mapTheme === 'frontier_bastion') {
    // 1. Slow drifting high-altitude cloud shadows gliding across the frontier plains
    const cloudSpanX = viewW + 440;
    const cloudSpanY = stageH + 220;
    ctx.fillStyle = '#090e18';
    for (let i = 0; i < FRONTIER_CLOUD_SHADOWS.length; i += step) {
      const c = FRONTIER_CLOUD_SHADOWS[i];
      const cx = wrapSpan(c.u * cloudSpanX + timeSec * c.vx - cameraX * 0.18, cloudSpanX) - 220;
      const cy = wrapSpan(c.v * cloudSpanY + timeSec * c.vy - cameraY * 0.14, cloudSpanY) - 110;
      const rx = c.size;
      const ry = rx * 0.38;

      ctx.globalAlpha = 0.052;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, -0.14, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.036;
      ctx.beginPath();
      ctx.ellipse(cx + rx * 0.32, cy + ry * 0.16, rx * 0.65, ry * 0.62, -0.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Drifting war-banner embers swept across the ramparts
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (let i = 0; i < FRONTIER_EMBERS.length; i += step) {
      const e = FRONTIER_EMBERS[i];
      const ex = wrapSpan(e.u * viewW + timeSec * e.vx - cameraX * 0.46, viewW);
      const ey = wrapSpan(
        e.v * stageH + timeSec * e.vy + Math.sin(timeSec * 2.2 + e.phase) * 12 - cameraY * 0.32,
        stageH
      );
      const glow = 0.32 + 0.48 * Math.abs(Math.sin(timeSec * 4.1 + e.phase));

      // Short ember wind streak tail
      ctx.strokeStyle = e.variant === 0 ? '#ff6a2b' : '#ffad42';
      ctx.lineWidth = e.size * 0.85;
      ctx.globalAlpha = glow * 0.42;
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex - e.vx * 0.16, ey - e.vy * 0.12);
      ctx.stroke();

      // Glowing ember tip
      ctx.fillStyle = e.variant === 2 ? '#ffe594' : '#ff943b';
      ctx.globalAlpha = glow * 0.86;
      ctx.beginPath();
      ctx.arc(ex, ey, e.size * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // `loess_pass` (default): golden sunset dust motes + subtle warm desert haze drift
    const hazeSpanX = viewW + 420;
    ctx.fillStyle = '#e8b96a';
    for (let i = 0; i < LOESS_HAZE_BANDS.length; i += step) {
      const h = LOESS_HAZE_BANDS[i];
      const hx = wrapSpan(h.u * hazeSpanX + timeSec * h.vx - cameraX * 0.2, hazeSpanX) - 210;
      const hy = stageH * (0.28 + h.v * 0.5) + Math.sin(timeSec * 0.45 + h.phase) * 12;
      ctx.globalAlpha = 0.036;
      ctx.beginPath();
      ctx.ellipse(hx, hy, h.size, h.size * 0.22, -0.06, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < LOESS_DUST_MOTES.length; i += step) {
      const d = LOESS_DUST_MOTES[i];
      const dx = wrapSpan(d.u * viewW + timeSec * d.vx - cameraX * 0.45, viewW);
      const dy = wrapSpan(
        d.v * stageH + timeSec * d.vy + Math.sin(timeSec * 1.45 + d.phase) * 11 - cameraY * 0.34,
        stageH
      );
      const shimmer = 0.26 + 0.46 * (0.5 + 0.5 * Math.sin(timeSec * 2.5 + d.phase));

      if (d.variant === 0) {
        // Warm sunset amber spark mote
        ctx.fillStyle = '#ffb14a';
        ctx.globalAlpha = shimmer * 0.3;
        ctx.beginPath();
        ctx.arc(dx, dy, d.size * 2.0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffe7a6';
        ctx.globalAlpha = shimmer * 0.78;
        ctx.beginPath();
        ctx.arc(dx, dy, d.size * 0.85, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Fine sunlit golden loess dust speck
        ctx.fillStyle = '#ffdf9e';
        ctx.globalAlpha = shimmer * 0.56;
        ctx.beginPath();
        ctx.arc(dx, dy, d.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.restore();
}
