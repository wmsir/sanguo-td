import { getBuildingTierSpec } from '../data/buildings';
import { COMBO_DEFS } from '../data/combos';
import { HERO_DEFS } from '../data/heroes';
import { MIN_DEV_VICTORY_SEC } from '../engine/rivalAi';
import { ensureRoundRectPolyfill } from '../platform/canvasPolyfill';
import { platformEnv } from '../platform/env';
import {
  CELL_H,
  CELL_W,
  GameEngine,
  GRID_X,
  GRID_Y,
  PLAYER_CITADEL_X,
  ROWS,
  STAGE_H,
  VIEW_W
} from '../engine/game';
import { getLocale, t } from '../i18n';
import {
  BridgeInstance,
  CavalryOrder,
  DevGeneratedMap,
  HeroId,
  InfantryOrder,
  MapLandmark,
  MapRoadSegment,
  MarchWaypointEffect,
  Projectile,
  RangedOrder,
  SovereignUnit,
  TroopClassId,
  TroopClassRuntimeState,
  VoidTerrainKind
} from '../types';
import { AssetKey, assets } from './assets';
import {
  drawAllySprite,
  drawArtisanSprite,
  drawBridgeSprite,
  drawBuildingSprite,
  drawEnemySprite,
  drawFocusTargetMarker,
  drawGuardHoundSprite,
  drawHeroSprite,
  drawLandFlameWave,
  drawResourceOrb,
  drawRivalBuildingSprite,
  drawRivalDecoySprite,
  drawRivalHeroSprite,
  drawSiegeTacticVfx,
  drawSiegeWallEmbellishments,
  drawSkyKiteSprite,
  drawSovereignSprite,
  drawSpySprite,
  drawStrategicOutpost,
  drawSupplyCrate,
  drawWastelandPlot,
  setSpriteColorblindMode
} from './sprites';

// Pre-seeded ambient dust & drifting battle embers across wide world
const AMBIENT_MOTES = Array.from({ length: 42 }, (_, i) => ({
  x: (i * 211) % 3224,
  y: (i * 89) % STAGE_H,
  vx: 10 + (i % 5) * 4.5,
  vy: -4 - (i % 3) * 3,
  size: 1.2 + (i % 3) * 0.9,
  isEmber: i % 3 === 0
}));

// Cached seamless stitched panoramas keyed per mapTheme+worldW+worldH+enemyFortressX+isRts2D+src:
// Supports Classic 5-row (2080x560), Wide 5-row, AND Epic 16x28 2D RTS Continents (3400x1660) with ZERO internal seams!
const cachedPanoramas = new Map<string, HTMLCanvasElement>();

function evictCanvasCache(cache: Map<string, HTMLCanvasElement>, maxEntries: number): void {
  while (cache.size >= maxEntries) {
    const oldest = cache.keys().next().value;
    if (!oldest) break;
    const oldCanvas = cache.get(oldest);
    if (oldCanvas) {
      // Explicitly release GPU/backing memory on Safari & WeChat MiniGame
      oldCanvas.width = 0;
      oldCanvas.height = 0;
    }
    cache.delete(oldest);
  }
}

function createOffscreenCanvasOrThrow(width: number, height: number): HTMLCanvasElement {
  const off = platformEnv.canvas.createOffscreenCanvas(width, height);
  if (!off) {
    throw new Error('Offscreen canvas factory unavailable');
  }
  return off;
}

function getStitchedPanorama(
  mapImg: HTMLImageElement,
  cacheKey: string,
  worldW: number,
  worldH: number,
  enemyFortressX: number,
  isRts2D = false,
  maxCacheEntries = 3
): HTMLCanvasElement {
  const fullKey = `${cacheKey}|${worldW}|${worldH}|${enemyFortressX}|${isRts2D ? 1 : 0}|${mapImg.src}`;
  const hit = cachedPanoramas.get(fullKey);
  if (hit) return hit;

  const off = createOffscreenCanvasOrThrow(worldW, worldH);
  const octx = off.getContext('2d')!;

  const iw = mapImg.naturalWidth || mapImg.width;
  const ih = mapImg.naturalHeight || mapImg.height;

  const srcMidX = Math.round(iw * 0.22);
  const srcMidW = Math.round(iw * 0.54);

  if (isRts2D) {
    // True 2D RTS Continent: seamless alternating X & Y mirrored open photographic terrain (zero static side walls, zero stretch!)
    const segW = 425;
    const segH = STAGE_H;
    let rowIdx = 0;
    for (let dy = 0; dy < worldH; dy += segH) {
      const drawH = Math.min(segH + 2, worldH - dy);
      const flipY = rowIdx % 2 === 1;
      let colIdx = 0;
      for (let dx = 0; dx < worldW; dx += segW) {
        const drawW = Math.min(segW + 2, worldW - dx);
        const flipX = colIdx % 2 === 1;
        octx.save();
        octx.translate(dx + (flipX ? drawW : 0), dy + (flipY ? drawH : 0));
        octx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
        octx.drawImage(mapImg, srcMidX, 0, srcMidW, ih, 0, 0, drawW, drawH);
        octx.restore();
        colIdx++;
      }
      rowIdx++;
    }

    // Subtle warm cartographic vignette wash across the 2D continent
    const contrastWash = octx.createLinearGradient(0, 0, 0, worldH);
    contrastWash.addColorStop(0, 'rgba(18, 12, 8, 0.16)');
    contrastWash.addColorStop(0.5, 'rgba(20, 14, 9, 0.06)');
    contrastWash.addColorStop(1, 'rgba(14, 9, 6, 0.2)');
    octx.fillStyle = contrastWash;
    octx.fillRect(0, 0, worldW, worldH);
  } else {
    // Classic 5-row Lane Defense / Siege / Trial / 1v1 PvP stitched panorama with feathered left & right walls
    const fieldStart = 160;
    const fieldEnd = Math.min(worldW, enemyFortressX + 56);
    const segW = 425;
    let segIdx = 0;
    for (let dx = fieldStart; dx < fieldEnd; dx += segW) {
      const drawW = Math.min(segW + 2, fieldEnd - dx);
      if (segIdx % 2 === 0) {
        octx.drawImage(mapImg, srcMidX, 0, srcMidW, ih, dx, 0, drawW, worldH);
      } else {
        octx.save();
        octx.translate(dx + drawW, 0);
        octx.scale(-1, 1);
        octx.drawImage(mapImg, srcMidX, 0, srcMidW, ih, 0, 0, drawW, worldH);
        octx.restore();
      }
      segIdx++;
    }

    // 2. Alpha-Feathered Left Han Citadel Wall [0 .. 228] (solid wall 0..178, smooth 50px alpha feather)
    const leftDstW = 228;
    const srcLeftW = Math.round(iw * 0.19);
    const leftTmp = createOffscreenCanvasOrThrow(leftDstW, worldH);
    const lctx = leftTmp.getContext('2d')!;
    lctx.drawImage(mapImg, 0, 0, srcLeftW, ih, 0, 0, leftDstW, worldH);
    lctx.globalCompositeOperation = 'destination-in';
    const leftFade = lctx.createLinearGradient(0, 0, leftDstW, 0);
    leftFade.addColorStop(0, 'rgba(0, 0, 0, 1)');
    leftFade.addColorStop(178 / leftDstW, 'rgba(0, 0, 0, 1)');
    leftFade.addColorStop(1, 'rgba(0, 0, 0, 0)');
    lctx.fillStyle = leftFade;
    lctx.fillRect(0, 0, leftDstW, worldH);
    octx.drawImage(leftTmp, 0, 0);

    // 3. Alpha-Feathered Right Enemy Palisade [enemyFortressX - 24 .. worldW] (smooth 52px alpha feather)
    const rightDstX = Math.max(240, enemyFortressX - 24);
    const rightDstW = Math.max(64, worldW - rightDstX);
    const srcRightX = Math.round(iw * 0.785);
    const rightTmp = createOffscreenCanvasOrThrow(rightDstW, worldH);
    const rctx = rightTmp.getContext('2d')!;
    rctx.drawImage(mapImg, srcRightX, 0, iw - srcRightX, ih, 0, 0, rightDstW, worldH);
    rctx.globalCompositeOperation = 'destination-in';
    const rightFade = rctx.createLinearGradient(0, 0, rightDstW, 0);
    rightFade.addColorStop(0, 'rgba(0, 0, 0, 0)');
    rightFade.addColorStop(Math.min(0.45, 52 / rightDstW), 'rgba(0, 0, 0, 1)');
    rightFade.addColorStop(1, 'rgba(0, 0, 0, 1)');
    rctx.fillStyle = rightFade;
    rctx.fillRect(0, 0, rightDstW, worldH);
    octx.drawImage(rightTmp, rightDstX, 0);

    // Subtle warm tactical darkening wash baked once for crisp unit contrast
    const contrastWash = octx.createLinearGradient(0, 0, 0, worldH);
    contrastWash.addColorStop(0, 'rgba(18, 12, 8, 0.14)');
    contrastWash.addColorStop(0.5, 'rgba(20, 14, 9, 0.05)');
    contrastWash.addColorStop(1, 'rgba(14, 9, 6, 0.22)');
    octx.fillStyle = contrastWash;
    octx.fillRect(0, 0, worldW, worldH);

    // Strategic sector divider markers scaled dynamically for 15-col Classic & wide 5-row maps
    const approxCols = Math.max(15, Math.round((enemyFortressX - GRID_X) / CELL_W));
    const isDualBase = approxCols >= 20;
    const westSectorEnd = isDualBase ? Math.round(approxCols * 0.35) : 5;
    const eastSectorStart = isDualBase ? Math.round(approxCols * 0.65) : 10;
    octx.save();
    octx.strokeStyle = isDualBase ? 'rgba(255, 220, 138, 0.22)' : 'rgba(255, 224, 155, 0.14)';
    octx.lineWidth = isDualBase ? 1.8 : 1.5;
    octx.setLineDash([8, 8]);
    for (const sectorCol of [westSectorEnd, eastSectorStart]) {
      const sx = GRID_X + sectorCol * CELL_W;
      octx.beginPath();
      octx.moveTo(sx, GRID_Y);
      octx.lineTo(sx, GRID_Y + ROWS * CELL_H);
      octx.stroke();
    }
    octx.setLineDash([]);

    if (isDualBase) {
      const zones = [
        { label: '西 · 我方基地', cx: GRID_X + westSectorEnd * 0.5 * CELL_W, color: 'rgba(144, 240, 186, 0.62)' },
        {
          label: '中 · 战略争夺区',
          cx: GRID_X + ((westSectorEnd + eastSectorStart) * 0.5) * CELL_W,
          color: 'rgba(255, 224, 136, 0.64)'
        },
        {
          label: '东 · 敌方基地',
          cx: GRID_X + ((eastSectorStart + approxCols) * 0.5) * CELL_W,
          color: 'rgba(255, 150, 156, 0.62)'
        }
      ];
      octx.font = 'bold 12px "Microsoft YaHei", serif';
      octx.textAlign = 'center';
      for (const z of zones) {
        octx.strokeStyle = 'rgba(12, 8, 5, 0.72)';
        octx.lineWidth = 3;
        octx.strokeText(z.label, z.cx, GRID_Y - 9);
        octx.fillStyle = z.color;
        octx.fillText(z.label, z.cx, GRID_Y - 9);
      }
    }
    octx.restore();
  }

  evictCanvasCache(cachedPanoramas, maxCacheEntries);
  cachedPanoramas.set(fullKey, off);
  return off;
}

interface RtsCitadelAnchor {
  row: number;
  col: number;
  x: number;
  y: number;
}

interface Rts2DGameView {
  gridRows?: number;
  worldWidth?: number;
  worldHeight?: number;
  isRts2DMap?: () => boolean;
  playerCitadelPos?: RtsCitadelAnchor;
  enemyCitadelPos?: RtsCitadelAnchor;
  enemyBaseDiscovered?: boolean;
  isInPlayerBuildZone?: (row: number, col: number) => boolean;
  selectedAllyUids?: Set<number>;
  attackMoveArmed?: boolean;
  marchWaypoints?: MarchWaypointEffect[];
  getVisibleWorldH?: () => number;
  getMaxCameraY?: () => number;
  playerSovereign?: SovereignUnit | null;
  enemySovereign?: SovereignUnit | null;
  bridges?: BridgeInstance[];
  devMatchElapsedSec?: number;
  worldEventBuffTimers?: {
    harvestSec: number;
    eastWindSec: number;
    floodSec: number;
    allianceDiscountSec: number;
  };
}

function rtsView(game: GameEngine): Rts2DGameView {
  return game as unknown as Rts2DGameView;
}

function getLiveBridges(game: GameEngine): BridgeInstance[] {
  const bridges = rtsView(game).bridges;
  return Array.isArray(bridges) ? bridges : [];
}

function getLiveBridgeCellSet(game: GameEngine): Set<string> | null {
  const bridges = getLiveBridges(game);
  if (bridges.length === 0) return null;
  const set = new Set<string>();
  for (const b of bridges) {
    set.add(`${b.row}:${b.col}`);
  }
  return set;
}

function getVisibleGridBounds(
  game: GameEngine,
  padCells = 1
): {
  rMin: number;
  rMax: number;
  cMin: number;
  cMax: number;
  visX: number;
  visY: number;
  visW: number;
  visH: number;
} {
  const worldW = getWorldW(game);
  const worldH = getWorldH(game);
  const gridRows = getGridRows(game);
  const gridCols = game.gridCols;
  const visX = Math.max(0, Math.min(worldW, Math.floor(game.cameraX) - 2));
  const visEndX = Math.min(worldW, Math.ceil(game.cameraX + game.getVisibleWorldW()) + 4);
  const visW = Math.max(0, visEndX - visX);
  const visY = Math.max(0, Math.min(worldH, Math.floor(game.cameraY) - 2));
  const visEndY = Math.min(worldH, Math.ceil(game.cameraY + getVisibleWorldH(game)) + 4);
  const visH = Math.max(0, visEndY - visY);
  const cMin = Math.max(0, Math.floor((visX - GRID_X) / CELL_W) - padCells);
  const cMax = Math.min(gridCols - 1, Math.ceil((visEndX - GRID_X) / CELL_W) + padCells);
  const rMin = Math.max(0, Math.floor((visY - GRID_Y) / CELL_H) - padCells);
  const rMax = Math.min(gridRows - 1, Math.ceil((visEndY - GRID_Y) / CELL_H) + padCells);
  return { rMin, rMax, cMin, cMax, visX, visY, visW, visH };
}

function getGridRows(game: GameEngine): number {
  const r = rtsView(game).gridRows;
  return typeof r === 'number' && r > 0 ? r : ROWS;
}

function getWorldW(game: GameEngine): number {
  const w = rtsView(game).worldWidth;
  return typeof w === 'number' && w > 0 ? w : game.worldW;
}

function getWorldH(game: GameEngine): number {
  const h = rtsView(game).worldHeight;
  if (typeof h === 'number' && h > 0) return h;
  const rows = getGridRows(game);
  return rows === ROWS ? STAGE_H : GRID_Y + rows * CELL_H + 30;
}

function isRts2D(game: GameEngine): boolean {
  const rv = rtsView(game);
  if (typeof rv.isRts2DMap === 'function') return Boolean(rv.isRts2DMap());
  return Boolean(getActiveDevMap(game) && game.isDualBaseMode() && getGridRows(game) > ROWS);
}

function getVisibleWorldH(game: GameEngine): number {
  const rv = rtsView(game);
  if (typeof rv.getVisibleWorldH === 'function') return rv.getVisibleWorldH();
  return STAGE_H / Math.max(0.22, game.cameraZoom);
}

function getPlayerCitadelAnchor(game: GameEngine): RtsCitadelAnchor {
  const rv = rtsView(game);
  if (rv.playerCitadelPos) return rv.playerCitadelPos;
  const devMap = getActiveDevMap(game);
  if (devMap?.playerSpawn) {
    const c = game.cellCenter(devMap.playerSpawn.row, devMap.playerSpawn.col);
    return { row: devMap.playerSpawn.row, col: devMap.playerSpawn.col, x: c.x, y: c.y };
  }
  return { row: 2, col: 0, x: PLAYER_CITADEL_X, y: GRID_Y + 2.5 * CELL_H };
}

function getEnemyCitadelAnchor(game: GameEngine): RtsCitadelAnchor {
  const rv = rtsView(game);
  if (rv.enemyCitadelPos) return rv.enemyCitadelPos;
  const devMap = getActiveDevMap(game);
  if (devMap?.rivalSpawn) {
    const c = game.cellCenter(devMap.rivalSpawn.row, devMap.rivalSpawn.col);
    return { row: devMap.rivalSpawn.row, col: devMap.rivalSpawn.col, x: c.x, y: c.y };
  }
  return { row: 2, col: Math.max(0, game.gridCols - 1), x: game.enemyFortressX, y: GRID_Y + 2.5 * CELL_H };
}

export type RendererSfxEventHandler = (eventName: string, payload?: unknown) => void;

export interface RenderGameOptions {
  lowPower?: boolean;
  /** Currently speaking hero ID injected from audio/controller layer (keeps renderer free of audio imports) */
  speakingHeroId?: HeroId | null;
  /** Optional SFX event hook for forwarding render-side visual cue events to outer audio layer */
  onSfxEvent?: RendererSfxEventHandler;
  /** Optional visible horizontal slice inside stage space [0..VIEW_W] for portrait WeChat banner centering */
  screenViewport?: { offsetX: number; width: number };
}

type EffectiveRenderQuality = 'ultra' | 'high' | 'medium';

interface RuntimeRenderPrefs {
  quality: EffectiveRenderQuality;
  colorblindMode: boolean;
  screenShake: boolean;
  hitStopTimer: number;
}

function getRuntimeRenderPrefs(game: GameEngine, lowPower: boolean): RuntimeRenderPrefs {
  const g = game as unknown as {
    displaySettings?: {
      quality?: EffectiveRenderQuality;
      colorblindMode?: boolean;
      screenShake?: boolean;
    };
    hitStopTimer?: number;
  };
  const rawQuality = g.displaySettings?.quality ?? 'ultra';
  const quality: EffectiveRenderQuality =
    rawQuality === 'medium' || rawQuality === 'high' || rawQuality === 'ultra'
      ? rawQuality
      : lowPower
      ? 'high'
      : 'ultra';
  return {
    quality,
    colorblindMode: Boolean(g.displaySettings?.colorblindMode),
    screenShake: g.displaySettings?.screenShake !== false,
    hitStopTimer: Math.max(0, Number(g.hitStopTimer) || 0)
  };
}

export function renderGame(
  ctx: CanvasRenderingContext2D,
  game: GameEngine,
  timeSec: number,
  options?: RenderGameOptions
): void {
  ensureRoundRectPolyfill(ctx);
  const lowPower = Boolean(options?.lowPower);
  const prefs = getRuntimeRenderPrefs(game, lowPower);
  game.vfx.setLowPowerMode(lowPower || prefs.quality === 'medium');
  setSpriteColorblindMode(prefs.colorblindMode);

  ctx.save();

  const rts2D = isRts2D(game);

  if (rts2D) {
    // Seamless abyssal ocean viewport matte so zoomed-out irregular continents float in endless sea
    const seaMatte = ctx.createRadialGradient(
      VIEW_W * 0.5,
      STAGE_H * 0.48,
      Math.min(VIEW_W, STAGE_H) * 0.14,
      VIEW_W * 0.5,
      STAGE_H * 0.5,
      Math.max(VIEW_W, STAGE_H) * 0.78
    );
    seaMatte.addColorStop(0, '#0c273b');
    seaMatte.addColorStop(0.52, '#091f31');
    seaMatte.addColorStop(1, '#051320');
    ctx.fillStyle = seaMatte;
    ctx.fillRect(0, 0, VIEW_W, STAGE_H);

    // Subtle rolling distant sea swells on outer ocean matte when zoomed out
    if (game.cameraZoom < 0.99 && prefs.quality !== 'medium') {
      ctx.save();
      ctx.strokeStyle = 'rgba(134, 206, 232, 0.08)';
      ctx.lineWidth = 1.25;
      ctx.lineCap = 'round';
      const stepY = 58;
      for (let sy = 26; sy < STAGE_H; sy += stepY) {
        const shift = ((timeSec * 12 + sy * 1.7) % 180) - 90;
        for (let sx = -40; sx < VIEW_W + 80; sx += 180) {
          const x0 = sx + shift;
          const crest = Math.sin(timeSec * 1.35 + sy * 0.04 + sx * 0.01) * 4.5;
          ctx.beginPath();
          ctx.moveTo(x0, sy);
          ctx.quadraticCurveTo(x0 + 38, sy + crest, x0 + 76, sy);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  } else {
    // Warm dark obsidian slate backdrop (visible cleanly as subtle top/bottom matte when zoomed out < 1.0x)
    ctx.fillStyle = '#140e0a';
    ctx.fillRect(0, 0, VIEW_W, STAGE_H);
  }

  // Camera shake on impact / combo
  if (game.vfx.shakeTimer > 0) {
    const sx = (Math.random() - 0.5) * game.vfx.shakeIntensity * 2;
    const sy = (Math.random() - 0.5) * game.vfx.shakeIntensity * 2;
    ctx.translate(sx, sy);
  }

  // ==================== WORLD SPACE (scaled by cameraZoom & translated by -cameraX, -cameraY) ====================
  ctx.save();
  ctx.scale(game.cameraZoom, game.cameraZoom);
  ctx.translate(-game.cameraX, -game.cameraY);

  // 1. Photorealistic 2.5D Wide Biome Panorama Base (Classic 5-row OR 2D RTS Sea-Bound Continent!)
  const worldW = getWorldW(game);
  const worldH = getWorldH(game);
  const enemyFortressX = game.enemyFortressX;
  const themeKey =
    game.selectedMapTheme === 'loess_pass'
      ? 'map_base'
      : (`map_${game.selectedMapTheme}` as AssetKey);
  const mapImg = assets.get(themeKey) ?? assets.get('map_base');
  if (mapImg) {
    const pano = getStitchedPanorama(
      mapImg,
      game.selectedMapTheme,
      worldW,
      worldH,
      enemyFortressX,
      rts2D,
      lowPower ? 2 : 3
    );
    const visX = Math.max(0, Math.min(worldW, Math.floor(game.cameraX) - 2));
    const visEnd = Math.min(worldW, Math.ceil(game.cameraX + game.getVisibleWorldW()) + 4);
    const visW = Math.max(0, visEnd - visX);
    const visY = Math.max(0, Math.min(worldH, Math.floor(game.cameraY) - 2));
    const visEndY = Math.min(worldH, Math.ceil(game.cameraY + getVisibleWorldH(game)) + 4);
    const visH = Math.max(0, visEndY - visY);
    if (visW > 0 && visH > 0) {
      ctx.drawImage(pano, visX, visY, visW, visH, visX, visY, visW, visH);
    }
  } else {
    const bg = ctx.createLinearGradient(0, 0, worldW, worldH);
    bg.addColorStop(0, '#30251a');
    bg.addColorStop(0.5, '#3d3021');
    bg.addColorStop(1, '#261a16');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, worldW, worldH);
  }

  // Sculpted Antique Bronze Scroll Sandtable Frame & Coordinate Ticks when zoomed out (< 0.995x, down to 0.22x!)
  if (game.cameraZoom < 0.995) {
    drawSandtableScrollFrame(ctx, game, worldW, worldH);
  }

  // 2. Photorealistic Special Terrain Tiles (Water Shoals, Oil Grass, Stone Highlands) + Tactical Grid Markers
  drawGridAndTerrain(ctx, game, timeSec, prefs.quality, prefs.colorblindMode);

  // 2a-void. Seamless Organic Carved Outer & Interior Terrain (`cliff` / `deep_water` / `ravine`) on Non-Rectangular Maps
  drawCarvedVoidTerrain(ctx, game, timeSec, prefs.quality);

  // 2a-roads. Winding Historical Military Roads (`古驰道`) & Static Fallback Bridges
  drawHistoricalRoadsAndBridges(ctx, game, timeSec, prefs.quality, prefs.colorblindMode);

  // 2a-bridges. Live Destructible & Engineer-Repairable Bridges (`game.bridges`, 'h'/'v', 4 states + inspection highlight!)
  const liveBridges = getLiveBridges(game);
  if (liveBridges.length > 0) {
    const localeCode = getLocale() === 'en-US' ? 'en' : 'zh';
    const bridgeFogActive = game.isFogActive();
    for (const bridge of liveBridges) {
      const isBridgeSel = game.inspect?.kind === 'bridge' && game.inspect.id === bridge.id;
      const hideEnemyRepair =
        bridgeFogActive &&
        bridge.state === 'repairing' &&
        bridge.repairingSide === 'enemy' &&
        game.getFogAtCell(bridge.row, bridge.col) < 2;
      const renderBridge: BridgeInstance = hideEnemyRepair
        ? { ...bridge, state: 'destroyed', repairProgress: 0, repairingSide: null }
        : bridge;
      drawBridgeSprite(ctx, renderBridge, timeSec, {
        isSelected: isBridgeSel,
        colorblindMode: prefs.colorblindMode,
        locale: localeCode
      });
    }
  }

  // 2a-marks. Classical Three Kingdoms Cartographic Landmark Seals (`剑门险隘` / `白马古渡`, Fog-gated, under units)
  drawCartographicLandmarks(ctx, game, timeSec, prefs.colorblindMode);

  // 2a0. Persistent Ground Impact Decals (Sunken Stone Craters, Scorched Blast Marks, Frost Cracks)
  drawGroundDecals(ctx, game, timeSec, prefs.quality);

  // 2a. Medical Camp Emerald Recovery Zone (Col 0 wall in 5-row mode; Player Citadel ring in 2D RTS mode)
  drawMedicalCampZone(ctx, game, timeSec);

  // 2b. Capturable Strategic Territory Outposts (烽火据点 / 2D RTS 占领+1粮仓上限)
  for (const op of game.outposts) {
    drawStrategicOutpost(ctx, op, timeSec, rts2D);
  }

  // 3. Citadel & Enemy Fortress Dynamic Overlays (Classic 5-row walls; 2D RTS citadels depth-sorted in Layer 6!)
  if (!rts2D) {
    drawFortressOverlays(ctx, game, timeSec, prefs.quality, prefs.colorblindMode);
  }

  // 3a. Historical Siege City Gatehouse Plaque, Battlement Shields & Scenario Ambiance
  if (game.gameMode === 'siege') {
    const siegeInfo = game.getSiegeHudInfo();
    const wallX = game.siegeRole === 'defender' ? PLAYER_CITADEL_X : enemyFortressX;
    drawSiegeWallEmbellishments(
      ctx,
      game.siegeScenarioId,
      siegeInfo.scenario.cityBadge,
      game.siegeFortifyLevel,
      wallX,
      STAGE_H,
      timeSec,
      game.siegeRole
    );
  }

  // 3b. Incoming Enemy Lane Warnings & Level Strategy Lane Formation Alert
  if (!rts2D) {
    drawIncomingWarnings(ctx, game, timeSec, prefs.colorblindMode);
    drawStrategyLaneAlert(ctx, game, timeSec);
  }

  // 4. Synergy Bond Energy Leylines & Multi-Hero Co-op Focus Fire Arcs
  drawSynergyLines(ctx, game, timeSec);
  drawCoopFocusLinks(ctx, game, timeSec);

  // 4b. Inspected Unit Live Range & Aura Overlay
  drawSelectedRangeOverlay(ctx, game);

  // 4c. Development Mode Per-Class War Banner Ground Markings & Unified RTS Selected Army March Line / Waypoints
  const isDualBase = game.isDualBaseMode();
  if (isDualBase) {
    drawTroopRallyFlags(ctx, game, timeSec, 'ground', prefs.colorblindMode);
  }
  drawSelectedArmyMarchLine(ctx, game, timeSec, prefs.colorblindMode);
  drawMarchWaypoints(ctx, game, timeSec, prefs.colorblindMode);

  // 5. Placement Hover Preview, Semantic Hover Feedback, Hero Reposition Preview, Rally Placement, Attack-Move Reticle & Tutorial
  drawTutorialHighlights(ctx, game, timeSec);
  drawPlacementPreview(ctx, game, timeSec);
  drawHoverInteractFeedback(ctx, game, timeSec, prefs.colorblindMode);
  drawRepositionPreview(ctx, game, timeSec);
  drawRallyPlacementPreview(ctx, game, timeSec, prefs.colorblindMode);
  drawAttackMoveReticle(ctx, game, timeSec, prefs.colorblindMode);
  drawCommanderReticle(ctx, game, timeSec);

  // 6. Depth-sorted 2.5D Entities (Dynamic 2D Citadels + Buildings/Heroes/Allies + War Banners + Rival Base/Ghosts + Visible Enemies)
  type DrawItem = { y: number; fn: () => void };
  const items: DrawItem[] = [];
  const fogActive = game.isFogActive();
  const rv = rtsView(game);
  const selectedAllyUids = rv.selectedAllyUids;
  const activeRangedOrder: RangedOrder | null = isDualBase
    ? (game.troopStates.ranged.order as RangedOrder)
    : null;
  const activeCavalryOrder: CavalryOrder | null = isDualBase
    ? (game.troopStates.cavalry.order as CavalryOrder)
    : null;
  const activeInfantryOrder: InfantryOrder | null = isDualBase
    ? (game.troopStates.infantry.order as InfantryOrder)
    : null;

  // 2D RTS Fortified Han & Enemy Castle Compounds depth-sorted organically inside the 2D continent!
  if (rts2D) {
    const pCit = getPlayerCitadelAnchor(game);
    items.push({
      y: pCit.y + 4,
      fn: () => drawDynamic2DCitadel(ctx, game, pCit, 'player', timeSec, prefs.quality, prefs.colorblindMode, false)
    });
    const eCit = getEnemyCitadelAnchor(game);
    const eFog = fogActive ? game.getFogAtCell(eCit.row, eCit.col) : 2;
    const enemyDiscovered = Boolean(rv.enemyBaseDiscovered) || !fogActive || eFog >= 1;
    if (enemyDiscovered) {
      const isGhostCit = fogActive && eFog < 2 && game.spyRevealTimer <= 0;
      items.push({
        y: eCit.y + 4,
        fn: () => drawDynamic2DCitadel(ctx, game, eCit, 'enemy', timeSec, prefs.quality, prefs.colorblindMode, isGhostCit)
      });
    }
  }

  if (isDualBase) {
    for (const entry of getVisibleTroopRallyEntries(game)) {
      items.push({
        y: entry.flagY + 1,
        fn: () =>
          drawClassicalWarBanner(ctx, entry.cls, entry.flagX, entry.flagY, timeSec, 1, 1, prefs.colorblindMode)
      });
    }
  }

  for (const b of game.buildings) {
    const isSel = game.inspect?.kind === 'building' && game.inspect.uid === b.uid;
    const terrain = game.tiles[b.row]?.[b.col]?.terrain ?? 'plain';
    const canUpgrade = !b.upgradeTargetLevel && game.canUpgradeBuilding(b.uid).ok;
    items.push({
      y: b.y,
      fn: () =>
        drawBuildingSprite(ctx, b, isSel, timeSec, terrain, {
          canUpgrade,
          upgradeProgress: b.upgradeProgress,
          upgradeTargetLevel: b.upgradeTargetLevel,
          rangedOrder: activeRangedOrder
        })
    });
  }
  // Live visible Eastern Rival Base Buildings (`fog === 2`)
  for (const rb of game.rivalBuildings) {
    if (rb.hp <= 0) continue;
    if (fogActive && game.getFogAtCell(rb.row, rb.col) < 2) continue;
    items.push({
      y: rb.y,
      fn: () => drawRivalBuildingSprite(ctx, rb, timeSec, false)
    });
  }
  // Scouted Blueprint Ghost Buildings in Fog Memory (`fog === 1`)
  if (fogActive) {
    for (const sb of game.scoutedRivalBuildings) {
      if (game.getFogAtCell(sb.row, sb.col) !== 1) continue;
      const center = game.cellCenter(sb.row, sb.col);
      items.push({
        y: center.y,
        fn: () => drawRivalBuildingSprite(ctx, { ...sb, x: center.x, y: center.y }, timeSec, true)
      });
    }
  }
  // Eastern Rival Decoy Dummy Camps (`game.rivalDecoys`: disguised under live/memory fog, exposed as straw frames!)
  for (const decoy of game.rivalDecoys) {
    const decoyFog = fogActive ? game.getFogAtCell(decoy.row, decoy.col) : 2;
    if (decoyFog === 0) continue;
    const isGhost = fogActive && decoyFog === 1;
    items.push({
      y: decoy.y,
      fn: () => drawRivalDecoySprite(ctx, decoy, timeSec, isGhost)
    });
  }

  for (const art of game.artisans) {
    items.push({
      y: art.y + 0.5,
      fn: () => drawArtisanSprite(ctx, art.x, art.y, art.state, art.facing, art.phase, timeSec)
    });
  }
  // Friendly & Enemy Patrolling Guard Wolfhounds (`game.guardHounds`: player hounds always visible, enemy hounds veiled by fog!)
  for (const hound of game.guardHounds) {
    if (hound.hp <= 0) continue;
    const isEnemyHound = (hound.side ?? hound.faction) === 'enemy';
    if (isEnemyHound && fogActive && game.getFogAtWorld(hound.x, hound.y) < 2) continue;
    items.push({
      y: hound.y + 1.5,
      fn: () => drawGuardHoundSprite(ctx, hound, timeSec)
    });
  }
  // v3.5.0 Grand Strategy Sovereigns (`👑 我方主公` & fog-gated `👑 敌方主公`)
  const pSov = rv.playerSovereign;
  if (pSov) {
    items.push({
      y: pSov.y + 2.5,
      fn: () => drawSovereignSprite(ctx, pSov, timeSec)
    });
  }
  const eSov = rv.enemySovereign;
  if (eSov && (!fogActive || game.getFogAtWorld(eSov.x, eSov.y) >= 2)) {
    const devElapsed = typeof rv.devMatchElapsedSec === 'number' ? rv.devMatchElapsedSec : null;
    const sanctuaryLocked = rts2D && devElapsed !== null && devElapsed < MIN_DEV_VICTORY_SEC;
    const remainingLockSec = sanctuaryLocked ? Math.max(0, MIN_DEV_VICTORY_SEC - devElapsed) : 0;
    items.push({
      y: eSov.y + 2.5,
      fn: () =>
        drawSovereignSprite(
          ctx,
          eSov,
          timeSec,
          sanctuaryLocked ? { sanctuaryLocked: true, remainingLockSec } : undefined
        )
    });
  }
  const speakingHeroId = options?.speakingHeroId ?? null;
  for (const h of game.heroes) {
    const isSel =
      (game.inspect?.kind === 'hero' && game.inspect.uid === h.uid) ||
      game.selectedHeroUids.has(h.uid);
    const terrain = game.tiles[h.row]?.[h.col]?.terrain ?? 'plain';
    const isSpeaking = speakingHeroId === h.defId;
    items.push({
      y: h.y + 1,
      fn: () => drawHeroSprite(ctx, h, timeSec, isSel, terrain, h.gearVisual, isSpeaking)
    });
  }
  // Live visible Eastern Rival Base Heroes (`fog === 2`)
  for (const rh of game.rivalHeroes) {
    if (rh.hp <= 0) continue;
    if (fogActive && game.getFogAtCell(rh.row, rh.col) < 2) continue;
    items.push({
      y: rh.y + 1,
      fn: () => drawRivalHeroSprite(ctx, rh, timeSec, false)
    });
  }
  // Scouted Blueprint Ghost Heroes in Fog Memory (`fog === 1`)
  if (fogActive) {
    for (const sh of game.scoutedRivalHeroes) {
      if (game.getFogAtCell(sh.row, sh.col) !== 1) continue;
      const center = game.cellCenter(sh.row, sh.col);
      items.push({
        y: center.y + 1,
        fn: () => drawRivalHeroSprite(ctx, { ...sh, x: center.x, y: center.y }, timeSec, true)
      });
    }
  }

  type AerialDrawItem = {
    y: number;
    drawShadow: () => void;
    drawBody: () => void;
  };
  const aerialItems: AerialDrawItem[] = [];

  for (const a of game.allies) {
    const isAllySel = Boolean(selectedAllyUids?.has(a.uid));
    if (a.isFlying || a.kind === 'sky_kite') {
      aerialItems.push({
        y: a.y,
        drawShadow: () =>
          drawSkyKiteSprite(ctx, a, 'player', timeSec, {
            isSelected: isAllySel,
            colorblindMode: prefs.colorblindMode,
            drawShadow: true,
            drawBody: false
          }),
        drawBody: () =>
          drawSkyKiteSprite(ctx, a, 'player', timeSec, {
            isSelected: isAllySel,
            colorblindMode: prefs.colorblindMode,
            drawShadow: false,
            drawBody: true
          })
      });
      continue;
    }
    items.push({
      y: a.y + 2,
      fn: () =>
        drawAllySprite(ctx, a, timeSec, {
          cavalryOrder: activeCavalryOrder,
          infantryOrder: activeInfantryOrder,
          isSelected: isAllySel
        })
    });
  }
  for (const e of game.enemies) {
    // Strictly hide enemies shrouded inside unexplored/memory Fog of War (`fog < 2`)!
    if (fogActive && game.getFogAtWorld(e.x, e.y) < 2) continue;
    if (e.isFlying || e.kind === 'enemy_sky_kite') {
      aerialItems.push({
        y: e.y,
        drawShadow: () =>
          drawSkyKiteSprite(ctx, e, 'enemy', timeSec, {
            colorblindMode: prefs.colorblindMode,
            drawShadow: true,
            drawBody: false
          }),
        drawBody: () =>
          drawSkyKiteSprite(ctx, e, 'enemy', timeSec, {
            colorblindMode: prefs.colorblindMode,
            drawShadow: false,
            drawBody: true
          })
      });
      continue;
    }
    items.push({
      y: e.y + 3,
      fn: () => drawEnemySprite(ctx, e, timeSec)
    });
  }
  items.sort((a, b) => a.y - b.y);
  for (const item of items) {
    item.fn();
  }

  // 6a. Dedicated Aerial Pass ABOVE all buildings, bridges, trees, citadels & ground units (`天工火鸢` & `敌营火鸢`)
  if (aerialItems.length > 0) {
    aerialItems.sort((a, b) => a.y - b.y);
    for (const aItem of aerialItems) {
      aItem.drawShadow();
    }
    for (const aItem of aerialItems) {
      aItem.drawBody();
    }
  }

  // 6b. Tactical Full-Army Focus Target Reticle (🎯 全军集火)
  if (game.focusEnemyUid !== null) {
    const focused = game.enemies.find((e) => e.uid === game.focusEnemyUid && e.hp > 0);
    if (focused && (!fogActive || game.getFogAtWorld(focused.x, focused.y) >= 2)) {
      const focusY =
        focused.isFlying || focused.kind === 'enemy_sky_kite'
          ? focused.y - (focused.altitude ?? 52) + 18
          : focused.y;
      drawFocusTargetMarker(ctx, focused.x, focusY, focused.isBoss, timeSec);
    }
  }

  // 6c. Boss Telegraphed Signature Skill Charge Ring & Interruptible Cast Bar!
  for (const e of game.enemies) {
    if (!e.isBoss || e.hp <= 0 || !(e.bossChargeTimer && e.bossChargeTimer > 0)) continue;
    if (fogActive && game.getFogAtWorld(e.x, e.y) < 2) continue;
    drawBossChargeTelegraph(ctx, e, timeSec);
  }

  // 7. Realistic Projectiles with Motion Trails & Glow
  drawProjectiles(ctx, game, timeSec);

  // 8. 4-Tier Collectible Resource Drops (Grain / Iron / Masterwork) & Mid-Map Supply Crates
  for (const orb of game.orbs) {
    drawResourceOrb(ctx, orb, timeSec);
  }
  for (const crate of game.crates) {
    if (!crate.collected) {
      drawSupplyCrate(ctx, crate, timeSec);
    }
  }

  // 8b. Ink-Wash War Fog Layer + Spy Reconnaissance Scan Frame (Dual-Base Development Mode)
  if (fogActive) {
    drawFogOfWar(ctx, game, timeSec);
  }

  // 8c. Scouts & Stealth Spies (`game.spies`): player scouts always visible above fog; enemy spies visible only when detected & outside fog!
  for (const sp of game.spies) {
    if (sp.hp <= 0) continue;
    if (sp.faction === 'enemy') {
      if (fogActive && game.getFogAtWorld(sp.x, sp.y) < 2) continue;
      if (sp.kind === 'scout_infantry' && sp.stealth && sp.detectionProgress <= 0.2) continue;
    }
    drawSpySprite(ctx, sp, timeSec);
  }

  // 9. Additive Combat VFX (Shockwaves, Multi-branch Lightning, Embers, Floating Damage) with Viewport Frustum Culling
  const zoom = Math.max(0.2, game.cameraZoom);
  const vOffX = options?.screenViewport?.offsetX ?? 0;
  const vWidth = options?.screenViewport?.width ?? VIEW_W;
  const viewMinX = game.cameraX + vOffX / zoom - 150;
  const viewMaxX = game.cameraX + (vOffX + vWidth) / zoom + 150;
  const viewMinY = game.cameraY - 140;
  const viewMaxY = game.cameraY + STAGE_H / zoom + 140;
  drawVfx(ctx, game, viewMinX, viewMaxX, viewMinY, viewMaxY);

  // 9b. Tactical Left-Drag Marquee Box Selection Rectangle (World Space)
  if (game.marqueeRect) {
    const rx = Math.min(game.marqueeRect.startX, game.marqueeRect.curX);
    const ry = Math.min(game.marqueeRect.startY, game.marqueeRect.curY);
    const rw = Math.abs(game.marqueeRect.curX - game.marqueeRect.startX);
    const rh = Math.abs(game.marqueeRect.curY - game.marqueeRect.startY);
    ctx.save();
    ctx.fillStyle = prefs.colorblindMode ? 'rgba(56, 189, 248, 0.2)' : 'rgba(78, 224, 156, 0.16)';
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = prefs.colorblindMode ? '#38bdf8' : '#58f2a8';
    ctx.lineWidth = 1.8 / game.cameraZoom;
    ctx.strokeRect(rx, ry, rw, rh);
    ctx.restore();
  }

  ctx.restore();
  // ==================== SCREEN SPACE (anchored to 1280x560 viewport) ====================

  // 10. Map-Specific Atmospheric Sunbeams, Biome Ambiance Particles & Vignette (scaled by RenderQuality)
  drawAtmosphere(ctx, timeSec, game.cameraX, game.cameraY, game.selectedMapTheme, lowPower, prefs.quality);

  // 10a. v3.7.0 Dynamic Three Kingdoms World Event Weather/Atmosphere (East Wind / Golden Harvest / River-Flood Rain)
  if (rv.worldEventBuffTimers) {
    drawWorldEventAtmosphere(ctx, rv.worldEventBuffTimers, timeSec, prefs.quality);
  }

  const svOffX = options?.screenViewport?.offsetX ?? 0;
  const svWidth = options?.screenViewport?.width ?? VIEW_W;
  const svCenterX = svOffX + svWidth * 0.5;

  // 10b. Battlefield Scroll Edge Indicators & Offscreen Threat Arrows (desktop/landscape only)
  if (!options?.screenViewport) {
    drawEdgePanHints(ctx, game, timeSec, prefs.colorblindMode);
  }

  // 10c. Active Foundry Masterwork Army-Wide Buff Pill
  if (game.masterworkBuffTimer > 0) {
    ctx.save();
    const label = `🔥 淬火神兵 · 全军+15%攻 (${Math.ceil(game.masterworkBuffTimer)}s)`;
    const pw = Math.min(232, Math.max(160, svWidth - 20));
    const ph = 26;
    const px = svCenterX - pw / 2;
    const py = 12;
    ctx.fillStyle = 'rgba(54, 24, 10, 0.88)';
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 13);
    ctx.fill();
    ctx.stroke();
    ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe599';
    ctx.fillText(label, svCenterX, py + 17, pw - 12);
    ctx.restore();
  }

  // 10c2. Historical Siege Signature Tactic Screen-Space VFX
  if (game.gameMode === 'siege' && game.siegeTacticVfx && game.siegeTacticVfx.timer > 0) {
    const progress =
      1 - Math.max(0, Math.min(1, game.siegeTacticVfx.timer / Math.max(0.01, game.siegeTacticVfx.duration)));
    const screenWallX = Math.max(
      40,
      Math.min(VIEW_W - 40, (PLAYER_CITADEL_X - game.cameraX) * game.cameraZoom)
    );
    drawSiegeTacticVfx(ctx, game.siegeTacticVfx.kind, progress, screenWallX, VIEW_W, STAGE_H, timeSec);
  }

  // Note (v2.6.0): Boss HP Bar is now rendered in dedicated zero-occlusion DOM `#boss-hud-bar` above `<canvas>`!

  // 10e. Three Kingdoms PvP Military Order Emote Banner (军令令旗弹幕)
  if (game.activeEmoteBanner && game.activeEmoteBanner.timer > 0) {
    drawEmoteBanner(ctx, game);
  }

  // 11. Hero / Combo Cut-In Banner (centered inside active screenViewport for both landscape & WeChat portrait!)
  if (game.vfx.bannerTimer > 0) {
    drawBanner(ctx, game, svOffX, svWidth);
  }

  // 12. Combo Screen Flash
  if (game.vfx.flashTimer > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(0.32, game.vfx.flashTimer);
    ctx.fillStyle = game.vfx.flashColor;
    ctx.fillRect(0, 0, VIEW_W, STAGE_H);
    ctx.restore();
  }

  // 12b. Combat Hit-Stop Gilded Impact Vignette Flash (Boss kill / Synergy Combo / Lv.4 Meteor Boulder)
  if (prefs.hitStopTimer > 0 && prefs.screenShake) {
    const intensity = Math.min(1, prefs.hitStopTimer / 0.085);
    const maxEdgeAlpha = 0.14 * intensity;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const vig = ctx.createRadialGradient(
      VIEW_W * 0.5,
      STAGE_H * 0.5,
      VIEW_W * 0.24,
      VIEW_W * 0.5,
      STAGE_H * 0.5,
      VIEW_W * 0.62
    );
    vig.addColorStop(0, 'rgba(255, 224, 130, 0)');
    vig.addColorStop(0.68, `rgba(255, 206, 98, ${(maxEdgeAlpha * 0.45).toFixed(3)})`);
    vig.addColorStop(1, `rgba(255, 178, 62, ${maxEdgeAlpha.toFixed(3)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, VIEW_W, STAGE_H);
    ctx.restore();
  }

  ctx.restore();
}

function drawSandtableScrollFrame(
  ctx: CanvasRenderingContext2D,
  game: GameEngine,
  worldW: number,
  worldH = STAGE_H
): void {
  // On 2D RTS sea-bound continents, omit the rectangular bronze scroll frame so the surrounding ocean melts seamlessly into the viewport!
  if (isRts2D(game)) return;
  const invZ = 1 / Math.max(0.22, game.cameraZoom);
  const strokeW = Math.min(8, Math.max(2, 2.0 * invZ));
  const gridRows = getGridRows(game);

  ctx.save();
  // Carved antique bronze outer scroll frame surrounding the full battlefield
  ctx.strokeStyle = 'rgba(214, 168, 86, 0.72)';
  ctx.lineWidth = strokeW;
  ctx.strokeRect(0, 0, worldW, worldH);

  // Delicate inner champagne rule inset
  ctx.strokeStyle = 'rgba(255, 232, 168, 0.32)';
  ctx.lineWidth = Math.max(1, strokeW * 0.4);
  ctx.strokeRect(strokeW * 1.4, strokeW * 1.4, worldW - strokeW * 2.8, worldH - strokeW * 2.8);

  // Left & Right scroll roller wood-and-bronze end bars
  const rollerW = Math.min(26, Math.max(10, 10 * invZ * 0.55));
  const rGradL = ctx.createLinearGradient(-rollerW, 0, 0, 0);
  rGradL.addColorStop(0, '#3a2210');
  rGradL.addColorStop(0.5, '#9e7236');
  rGradL.addColorStop(1, '#2a180c');
  ctx.fillStyle = rGradL;
  ctx.fillRect(-rollerW, -4, rollerW, worldH + 8);
  ctx.fillRect(worldW, -4, rollerW, worldH + 8);

  // Top tactical coordinate ruler column ticks (1..gridCols)
  const cols = game.gridCols;
  const tickStep = cols > 18 && game.cameraZoom < 0.42 ? 2 : 1;
  const fontSize = Math.min(28, Math.max(10, Math.round(10 * invZ * 0.75)));
  ctx.font = `bold ${fontSize}px "Consolas", "Microsoft YaHei", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(242, 212, 146, 0.72)';
  ctx.strokeStyle = 'rgba(214, 168, 86, 0.42)';
  ctx.lineWidth = Math.max(1, 1.1 * invZ);

  for (let c = 0; c < cols; c += tickStep) {
    const cx = GRID_X + c * CELL_W + CELL_W * 0.5;
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, Math.min(18, 7 * invZ));
    ctx.stroke();
    ctx.fillText(`${c + 1}`, cx, -Math.min(14, 6 * invZ));
  }

  // Side row ruler ticks (1..gridRows) on 10-row 2D RTS continent maps
  if (gridRows > ROWS) {
    ctx.textAlign = 'right';
    for (let r = 0; r < gridRows; r++) {
      const cy = GRID_Y + r * CELL_H + CELL_H * 0.5;
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(Math.min(18, 7 * invZ), cy);
      ctx.stroke();
      ctx.fillText(`${r + 1}`, -rollerW - Math.min(10, 5 * invZ), cy + fontSize * 0.34);
    }
  }
  ctx.restore();
}

function drawStrategyLaneAlert(ctx: CanvasRenderingContext2D, game: GameEngine, time: number): void {
  const row = game.activeStrategyLane;
  if (row < 0 || row >= getGridRows(game) || game.activeStrategyAlertTimer <= 0) return;

  const yTop = GRID_Y + row * CELL_H;
  const cy = yTop + CELL_H * 0.5;
  const xEnd = game.enemyFortressX;
  const laneW = xEnd - GRID_X;
  const pulse = 0.55 + 0.45 * Math.sin(time * 10);
  const fade = Math.min(1, game.activeStrategyAlertTimer / 0.65);

  ctx.save();
  ctx.globalAlpha = fade;

  // Warm pulsing amber-gold tactical corridor highlight across targeted lane
  const bg = ctx.createLinearGradient(GRID_X, cy, xEnd, cy);
  bg.addColorStop(0, `rgba(255, 176, 52, ${0.06 * pulse})`);
  bg.addColorStop(0.55, `rgba(255, 168, 42, ${0.15 * pulse})`);
  bg.addColorStop(1, `rgba(255, 118, 36, ${0.26 * pulse})`);
  ctx.fillStyle = bg;
  ctx.fillRect(GRID_X, yTop + 4, laneW, CELL_H - 8);

  // Dashed amber corridor rails
  ctx.strokeStyle = `rgba(255, 206, 92, ${0.62 * pulse})`;
  ctx.lineWidth = 1.8;
  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = time * 48;
  ctx.strokeRect(GRID_X + 2, yTop + 4, laneW - 4, CELL_H - 8);
  ctx.setLineDash([]);

  // 3 scrolling bold amber-gold leftward assault chevron arrows along the lane
  for (let i = 0; i < 3; i++) {
    const prog = (time * 0.58 + i / 3) % 1;
    const ax = xEnd - 40 - prog * (laneW - 120);
    const arrowA = Math.sin(prog * Math.PI) * 0.92;
    ctx.save();
    ctx.globalAlpha = fade * arrowA;
    ctx.fillStyle = 'rgba(255, 178, 48, 0.92)';
    ctx.strokeStyle = '#fff0b2';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ax - 18, cy);
    ctx.lineTo(ax + 6, cy - 15);
    ctx.lineTo(ax - 1, cy);
    ctx.lineTo(ax + 6, cy + 15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Crisp amber strategy formation alert banner near right approach
  const label = `⚠ 敌军变阵 · 第 ${row + 1} 路突袭`;
  ctx.font = 'bold 11.5px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(label).width + 18;
  const tagX = Math.max(GRID_X + tw * 0.5 + 16, xEnd - 156);
  ctx.fillStyle = 'rgba(66, 30, 8, 0.92)';
  ctx.beginPath();
  ctx.roundRect(tagX - tw * 0.5, cy - 11, tw, 22, 6);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#fff2c2';
  ctx.fillText(label, tagX, cy + 0.5);
  ctx.textBaseline = 'alphabetic';

  ctx.restore();
}

function drawFogOfWar(ctx: CanvasRenderingContext2D, game: GameEngine, time: number): void {
  const gridRows = getGridRows(game);
  const cols = game.gridCols;
  const worldW = getWorldW(game);
  const worldH = getWorldH(game);
  const enemyFortressX = game.enemyFortressX;
  const rts2D = isRts2D(game);
  const rv = rtsView(game);
  const gridRightX = GRID_X + cols * CELL_W;
  const gridBotY = GRID_Y + gridRows * CELL_H;

  ctx.save();

  let eastUnexploredCount = 0;
  let eastTotalCount = 0;

  // Viewport-cull 2D RTS Fog of War on large 16x28 continents for locked 60 FPS
  const visBounds = rts2D ? getVisibleGridBounds(game, 1) : null;
  const rStart = visBounds ? visBounds.rMin : 0;
  const rEnd = visBounds ? visBounds.rMax : gridRows - 1;
  const cStart = visBounds ? visBounds.cMin : 0;
  const cEnd = visBounds ? visBounds.cMax : cols - 1;

  for (let r = rStart; r <= rEnd; r++) {
    for (let c = cStart; c <= cEnd; c++) {
      const fog = game.getFogAtCell(r, c);
      if (!rts2D && c >= 17) {
        eastTotalCount++;
        if (fog === 0) eastUnexploredCount++;
      }
      if (fog === 2) continue;

      const x = rts2D && c === 0 ? 0 : GRID_X + c * CELL_W;
      const y = rts2D && r === 0 ? 0 : GRID_Y + r * CELL_H;
      const w =
        rts2D && c === 0
          ? GRID_X + CELL_W + 0.5
          : rts2D && c === cols - 1
          ? Math.max(CELL_W + 0.5, worldW - x)
          : CELL_W + 0.5;
      const h =
        rts2D && r === 0
          ? GRID_Y + CELL_H + 0.5
          : rts2D && r === gridRows - 1
          ? Math.max(CELL_H + 0.5, worldH - y)
          : CELL_H + 0.5;

      const tile = game.tiles[r]?.[c];
      const isDeepSea = tile?.playable === false && tile.voidKind === 'deep_sea';

      if (fog === 1) {
        // Memory / Scouted Fog (`fog === 1`): light sea-mist on ocean, soft slate mist on land
        ctx.fillStyle = isDeepSea ? 'rgba(6, 18, 30, 0.16)' : 'rgba(12, 17, 24, 0.36)';
        ctx.fillRect(x, y, w, h);
      } else if (isDeepSea) {
        // Unexplored Surrounding Ocean (`deep_sea`): light sea-mist veil preserves crisp irregular coastlines without leaking playable land!
        ctx.fillStyle = 'rgba(6, 18, 30, 0.34)';
        ctx.fillRect(x, y, w, h);
      } else {
        // Unexplored Deep Ink-Wash Fog (`fog === 0`) — opaque shroud over all playable terrain
        ctx.fillStyle = 'rgba(9, 11, 15, 0.86)';
        ctx.fillRect(x, y, w, h);

        // Soft drifting Three Kingdoms ink-cloud swirl (pure radial gradient, zero ctx.filter)
        const driftX = Math.sin(time * 0.45 + r * 1.9 + c * 0.85) * 14;
        const driftY = Math.cos(time * 0.38 + r * 1.3 + c * 1.1) * 8;
        const cx = GRID_X + c * CELL_W + CELL_W * 0.5 + driftX;
        const cy = GRID_Y + r * CELL_H + CELL_H * 0.5 + driftY;
        const cg = ctx.createRadialGradient(cx, cy, 6, cx, cy, CELL_W * 0.72);
        cg.addColorStop(0, 'rgba(38, 44, 54, 0.34)');
        cg.addColorStop(0.65, 'rgba(18, 22, 28, 0.2)');
        cg.addColorStop(1, 'rgba(10, 12, 16, 0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(cx, cy, CELL_W * 0.72, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Classic 5-row shroud on right wall + east prompt (never leak enemy base location in 2D RTS mode!)
  if (!rts2D) {
    const eastWallFog = game.spyRevealTimer > 0 ? 2 : game.getFogAtCell(2, cols - 1);
    if (eastWallFog < 2) {
      ctx.fillStyle = eastWallFog === 1 ? 'rgba(12, 17, 24, 0.34)' : 'rgba(9, 11, 15, 0.76)';
      ctx.fillRect(enemyFortressX - 24, 0, worldW - (enemyFortressX - 24), worldH - 76);
    }

    if (game.spyRevealTimer <= 0 && eastTotalCount > 0 && eastUnexploredCount >= eastTotalCount * 0.45) {
      const promptX = GRID_X + 21.5 * CELL_W;
      const promptY = GRID_Y + gridRows * CELL_H * 0.5;
      const pulse = 0.74 + 0.26 * Math.sin(time * 3.2);
      const label = '☁ 未知敌营 · 派斥候 [C] / 密探 [I] 侦察';
      ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const pw = ctx.measureText(label).width + 28;
      const ph = 32;

      ctx.fillStyle = 'rgba(10, 22, 30, 0.88)';
      ctx.beginPath();
      ctx.roundRect(promptX - pw * 0.5, promptY - ph * 0.5, pw, ph, 8);
      ctx.fill();
      ctx.strokeStyle = `rgba(98, 234, 248, ${0.58 * pulse})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = `rgba(196, 248, 255, ${0.84 + 0.16 * pulse})`;
      ctx.fillText(label, promptX, promptY + 0.5);
      ctx.textBaseline = 'alphabetic';
    }
  }

  // Active Spy Recon Scanner Frame (`spyRevealTimer > 0`)
  const showScanFrame = game.spyRevealTimer > 0 && (!rts2D || Boolean(rv.enemyBaseDiscovered));
  if (showScanFrame) {
    let rx = GRID_X + 15 * CELL_W;
    let ry = GRID_Y - 4;
    let rw = enemyFortressX + 26 - rx;
    let rh = gridRows * CELL_H + 8;

    if (rts2D) {
      const eCit = getEnemyCitadelAnchor(game);
      const padX = CELL_W * 3.4;
      const padY = CELL_H * 2.8;
      rx = Math.max(GRID_X, eCit.x - padX);
      ry = Math.max(GRID_Y, eCit.y - padY);
      const rx2 = Math.min(gridRightX, eCit.x + padX);
      const ry2 = Math.min(gridBotY, eCit.y + padY);
      rw = Math.max(CELL_W * 3, rx2 - rx);
      rh = Math.max(CELL_H * 3, ry2 - ry);
    }

    const pulse = 0.65 + 0.35 * Math.sin(time * 5.2);

    ctx.save();
    // Subtle cyan recon border + sweeping reconnaissance beam
    ctx.strokeStyle = `rgba(82, 242, 255, ${0.78 * pulse})`;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([12, 6]);
    ctx.lineDashOffset = -time * 34;
    ctx.strokeRect(rx, ry, rw, rh);
    ctx.setLineDash([]);

    const scanT = (time * 0.45) % 1;
    const scanX = rx + scanT * rw;
    ctx.globalCompositeOperation = 'lighter';
    const scanGrad = ctx.createLinearGradient(scanX - 42, 0, scanX + 42, 0);
    scanGrad.addColorStop(0, 'rgba(72, 238, 255, 0)');
    scanGrad.addColorStop(0.5, 'rgba(98, 246, 255, 0.18)');
    scanGrad.addColorStop(1, 'rgba(72, 238, 255, 0)');
    ctx.fillStyle = scanGrad;
    ctx.fillRect(Math.max(rx, scanX - 42), ry, 84, rh);
    ctx.restore();

    // Crisp corner L-brackets
    const L = 18;
    ctx.strokeStyle = '#7cf8ff';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(rx, ry + L);
    ctx.lineTo(rx, ry);
    ctx.lineTo(rx + L, ry);
    ctx.moveTo(rx + rw - L, ry);
    ctx.lineTo(rx + rw, ry);
    ctx.lineTo(rx + rw, ry + L);
    ctx.moveTo(rx, ry + rh - L);
    ctx.lineTo(rx, ry + rh);
    ctx.lineTo(rx + L, ry + rh);
    ctx.moveTo(rx + rw - L, ry + rh);
    ctx.lineTo(rx + rw, ry + rh);
    ctx.lineTo(rx + rw, ry + rh - L);
    ctx.stroke();

    // Glowing `👁 敌营全图明视 · 剩余 Xs` Recon Pill centered at top of scanner frame
    const reconLabel = `👁 敌营全图明视 · 剩余 ${Math.ceil(game.spyRevealTimer)}s`;
    ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const rwPill = ctx.measureText(reconLabel).width + 22;
    const rpx = rx + rw * 0.5;
    const rpy = ry + 14;
    ctx.fillStyle = 'rgba(8, 36, 48, 0.92)';
    ctx.beginPath();
    ctx.roundRect(rpx - rwPill * 0.5, rpy - 11, rwPill, 22, 6);
    ctx.fill();
    ctx.strokeStyle = '#6cf4ff';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#d4fcff';
    ctx.fillText(reconLabel, rpx, rpy + 0.5);
    ctx.textBaseline = 'alphabetic';
  }

  ctx.restore();
}

function drawIncomingWarnings(
  ctx: CanvasRenderingContext2D,
  game: GameEngine,
  time: number,
  colorblindMode = false
): void {
  const rows = game.getIncomingLaneWarnings();
  if (rows.length === 0) return;
  const enemyFortressX = game.enemyFortressX;
  const pulse = 0.58 + 0.42 * Math.sin(time * 11);
  const slide = Math.sin(time * 8) * 5;
  ctx.save();
  for (const r of rows) {
    const cy = GRID_Y + r * CELL_H + CELL_H / 2;
    const x = enemyFortressX - 18 + slide;

    // Subtle danger lane wash telegraph near enemy camp edge (Vivid Orange-Amber in colorblind mode)
    const laneGrad = ctx.createLinearGradient(enemyFortressX - 150, cy, enemyFortressX, cy);
    laneGrad.addColorStop(0, colorblindMode ? 'rgba(255, 140, 26, 0)' : 'rgba(235, 45, 45, 0)');
    laneGrad.addColorStop(
      1,
      colorblindMode ? `rgba(255, 140, 26, ${0.28 * pulse})` : `rgba(235, 45, 45, ${0.24 * pulse})`
    );
    ctx.fillStyle = laneGrad;
    ctx.fillRect(enemyFortressX - 150, GRID_Y + r * CELL_H + 6, 150, CELL_H - 12);

    ctx.globalAlpha = pulse;
    ctx.fillStyle = colorblindMode ? 'rgba(235, 122, 16, 0.95)' : 'rgba(215, 36, 42, 0.92)';
    ctx.beginPath();
    ctx.moveTo(x - 19, cy);
    ctx.lineTo(x + 4, cy - 14);
    ctx.lineTo(x + 4, cy + 14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = colorblindMode ? '#140904' : '#ffd166';
    ctx.lineWidth = colorblindMode ? 2.0 : 1.6;
    ctx.stroke();

    ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.9)';
    ctx.lineWidth = 2.8;
    ctx.strokeText('⚠ 敌军来袭', x - 18, cy - 18);
    ctx.fillStyle = '#fff3d6';
    ctx.fillText('⚠ 敌军来袭', x - 18, cy - 18);
  }
  ctx.restore();
}

function drawMedicalCampZone(ctx: CanvasRenderingContext2D, game: GameEngine, time: number): void {
  const anyWounded = game.heroes.some((h) => h.hp > 0 && h.hp < h.maxHp * 0.88);
  if (!anyWounded) return;

  const pulse = 0.55 + 0.35 * Math.sin(time * 3.8);
  if (isRts2D(game)) {
    const cit = getPlayerCitadelAnchor(game);
    ctx.save();
    const rPx = CELL_W * 1.45;
    const g = ctx.createRadialGradient(cit.x, cit.y, 18, cit.x, cit.y, rPx);
    g.addColorStop(0, `rgba(48, 212, 132, ${0.2 * pulse})`);
    g.addColorStop(1, 'rgba(48, 212, 132, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cit.x, cit.y + 8, rPx, rPx * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(94, 240, 168, ${0.46 + 0.25 * pulse})`;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([7, 5]);
    ctx.lineDashOffset = -time * 18;
    ctx.beginPath();
    ctx.ellipse(cit.x, cit.y + 8, rPx * 0.92, rPx * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    return;
  }

  const x = GRID_X + 2;
  const y = GRID_Y + 2;
  const w = CELL_W - 4;
  const h = getGridRows(game) * CELL_H - 4;

  ctx.save();
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, `rgba(48, 212, 132, ${0.18 * pulse})`);
  grad.addColorStop(1, `rgba(48, 212, 132, ${0.05 * pulse})`);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  ctx.strokeStyle = `rgba(94, 240, 168, ${0.42 + 0.25 * pulse})`;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([7, 5]);
  ctx.lineDashOffset = -time * 18;
  ctx.strokeRect(x, y, w, h);
  ctx.setLineDash([]);

  // Clean emerald header badge at top of Col 0
  ctx.fillStyle = 'rgba(12, 42, 28, 0.88)';
  ctx.strokeStyle = '#64f29b';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(x + 4, y - 12, w - 8, 20, 6);
  ctx.fill();
  ctx.stroke();

  ctx.font = 'bold 10px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#b7ffda';
  ctx.fillText('🏥 医馆休整 +8%', x + w / 2, y + 1.5);
  ctx.restore();
}

function drawTutorialHighlights(ctx: CanvasRenderingContext2D, game: GameEngine, time: number): void {
  const hint = game.getTutorialHint();
  if (!hint) return;
  const pulse = 0.65 + 0.35 * Math.sin(time * 6.5);
  ctx.save();
  if (hint.highlightCell) {
    const { row, col } = hint.highlightCell;
    const tile = game.tiles[row]?.[col];
    if (tile && tile.occupantKind === 'none') {
      const x = GRID_X + col * CELL_W;
      const y = GRID_Y + row * CELL_H;
      ctx.fillStyle = `rgba(74, 222, 128, ${0.14 + 0.1 * pulse})`;
      ctx.fillRect(x + 3, y + 3, CELL_W - 6, CELL_H - 6);
      ctx.strokeStyle = `rgba(110, 255, 160, ${0.75 + 0.25 * pulse})`;
      ctx.lineWidth = 2.6;
      ctx.setLineDash([8, 5]);
      ctx.lineDashOffset = -time * 26;
      ctx.strokeRect(x + 3, y + 3, CELL_W - 6, CELL_H - 6);
      ctx.setLineDash([]);

      const bob = Math.sin(time * 5.5) * 3;
      ctx.font = 'bold 11.5px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.92)';
      ctx.lineWidth = 3.2;
      ctx.strokeText('👇 推荐建粮仓', x + CELL_W / 2, y + 18 + bob);
      ctx.fillStyle = '#9effc8';
      ctx.fillText('👇 推荐建粮仓', x + CELL_W / 2, y + 18 + bob);
    }
  } else if (hint.highlightBuildingUid !== undefined) {
    const b = game.buildings.find((x) => x.uid === hint.highlightBuildingUid);
    if (b && b.level === 1 && !b.upgradeTargetLevel) {
      const bob = Math.sin(time * 6) * 3.5;
      ctx.strokeStyle = `rgba(255, 224, 102, ${0.7 + 0.3 * pulse})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 44 + pulse * 5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.font = 'bold 11.5px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.92)';
      ctx.lineWidth = 3.2;
      ctx.strokeText('👆 点此进阶 Lv.2', b.x, b.y - 46 + bob);
      ctx.fillStyle = '#ffe066';
      ctx.fillText('👆 点此进阶 Lv.2', b.x, b.y - 46 + bob);
    }
  }
  ctx.restore();
}

const paintedTerrainDecorCache = new Map<string, HTMLCanvasElement>();

/**
 * Traces a seamless organic polygon for a playable special-terrain cell (`water`, `grass_oil`, `highland`).
 * Adjacent matching tiles overlap `+4px` to eliminate boxy tile seams, while exposed borders touching
 * different terrain curve smoothly with rounded corners and seeded hand-drawn organic undulation.
 */
function traceFusedPlayableCellPath(
  ctx: CanvasRenderingContext2D,
  r: number,
  c: number,
  matchFn: (nr: number, nc: number) => boolean,
  seed: number,
  expandPx = 0
): void {
  const upSame = matchFn(r - 1, c);
  const downSame = matchFn(r + 1, c);
  const leftSame = matchFn(r, c - 1);
  const rightSame = matchFn(r, c + 1);

  const rawX0 = GRID_X + c * CELL_W;
  const rawX1 = rawX0 + CELL_W;
  const rawY0 = GRID_Y + r * CELL_H;
  const rawY1 = rawY0 + CELL_H;

  const x0 = rawX0 - (leftSame ? 4 : expandPx);
  const x1 = rawX1 + (rightSame ? 4 : expandPx);
  const y0 = rawY0 - (upSame ? 4 : expandPx);
  const y1 = rawY1 + (downSame ? 4 : expandPx);

  const crTL = !upSame && !leftSame ? 20 : 0;
  const crTR = !upSame && !rightSame ? 20 : 0;
  const crBR = !downSame && !rightSame ? 20 : 0;
  const crBL = !downSame && !leftSame ? 20 : 0;

  const wTop = (cellNoise(r, c, 811, seed) - 0.5) * 9;
  const wBot = (cellNoise(r, c, 823, seed) - 0.5) * 9;
  const wLeft = (cellNoise(r, c, 839, seed) - 0.5) * 9;
  const wRight = (cellNoise(r, c, 853, seed) - 0.5) * 9;
  const midX = (x0 + x1) * 0.5;
  const midY = (y0 + y1) * 0.5;

  ctx.beginPath();
  ctx.moveTo(x0 + crTL, y0);
  if (upSame) ctx.lineTo(x1 - crTR, y0);
  else ctx.quadraticCurveTo(midX, y0 + wTop - 2, x1 - crTR, y0);
  if (crTR > 0) ctx.quadraticCurveTo(x1, y0, x1, y0 + crTR);

  if (rightSame) ctx.lineTo(x1, y1 - crBR);
  else ctx.quadraticCurveTo(x1 + wRight + 2, midY, x1, y1 - crBR);
  if (crBR > 0) ctx.quadraticCurveTo(x1, y1, x1 - crBR, y1);

  if (downSame) ctx.lineTo(x0 + crBL, y1);
  else ctx.quadraticCurveTo(midX, y1 + wBot + 2, x0 + crBL, y1);
  if (crBL > 0) ctx.quadraticCurveTo(x0, y1, x0, y1 - crBL);

  if (leftSame) ctx.lineTo(x0, y0 + crTL);
  else ctx.quadraticCurveTo(x0 + wLeft - 2, midY, x0, y0 + crTL);
  if (crTL > 0) ctx.quadraticCurveTo(x0, y0, x0 + crTL, y0);
  ctx.closePath();
}

function drawAutumnMapleTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  seedVal: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Soft cast shadow
  ctx.fillStyle = 'rgba(14, 7, 5, 0.36)';
  ctx.beginPath();
  ctx.ellipse(3.2, 2.2, 10.2, 4.2, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Slender dark bark trunk & twin fork
  ctx.strokeStyle = '#382016';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 1);
  ctx.lineTo(0, -8);
  ctx.lineTo(-3.5, -13);
  ctx.moveTo(0, -8);
  ctx.lineTo(3.2, -12.5);
  ctx.stroke();

  // Warm layered Three Kingdoms autumn crimson & burnished-gold maple puffs
  const isGold = seedVal > 0.62;
  const darkCol = isGold ? '#8f4412' : '#781918';
  const midCol = isGold ? '#c96f1c' : '#b42c24';
  const hiCol = isGold ? '#f0b648' : '#e05b3a';

  const puffs = [
    { px: -5.5, py: -11, rx: 6.4, ry: 4.8, col: darkCol },
    { px: 5.2, py: -10.5, rx: 6.0, ry: 4.5, col: darkCol },
    { px: 0, py: -13.5, rx: 7.4, ry: 5.5, col: midCol },
    { px: -3.2, py: -15.5, rx: 5.2, ry: 3.8, col: hiCol },
    { px: 2.8, py: -14.8, rx: 4.5, ry: 3.4, col: midCol }
  ];
  for (const p of puffs) {
    ctx.fillStyle = p.col;
    ctx.beginPath();
    ctx.ellipse(p.px, p.py, p.rx, p.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sunlit upper-left maple leaf glint
  ctx.fillStyle = 'rgba(255, 226, 148, 0.42)';
  ctx.beginPath();
  ctx.ellipse(-3.5, -16.8, 3.4, 2.0, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWeepingWillowOrBamboo(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  seedVal: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.fillStyle = 'rgba(8, 16, 12, 0.34)';
  ctx.beginPath();
  ctx.ellipse(2.5, 2, 9.5, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();

  if (seedVal > 0.45) {
    // Graceful riverbank weeping willow (`江畔垂柳`)
    ctx.strokeStyle = '#3b2c1d';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 1);
    ctx.quadraticCurveTo(1.5, -7, -1, -13);
    ctx.stroke();

    // Soft jade willow crown
    ctx.fillStyle = '#2d5e3b';
    ctx.beginPath();
    ctx.ellipse(0, -14.5, 8.8, 5.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4f8b56';
    ctx.beginPath();
    ctx.ellipse(-2.2, -16.5, 5.8, 3.4, -0.15, 0, Math.PI * 2);
    ctx.fill();

    // Drooping emerald willow fronds
    ctx.strokeStyle = 'rgba(116, 178, 108, 0.78)';
    ctx.lineWidth = 1.05;
    for (let i = -3; i <= 3; i++) {
      const fx = i * 2.5;
      const len = 8.5 + (3 - Math.abs(i)) * 1.4;
      ctx.beginPath();
      ctx.moveTo(fx, -13);
      ctx.quadraticCurveTo(fx + i * 0.65, -13 + len * 0.55, fx + i * 0.9, -13 + len);
      ctx.stroke();
    }
  } else {
    // Slender ink-emerald Yangtze bamboo cluster (`江南修竹`)
    const culms = [
      { ox: -3.5, h: 17, lean: -2.2 },
      { ox: 0.2, h: 21, lean: 0.8 },
      { ox: 3.6, h: 15, lean: 2.4 }
    ];
    for (const c of culms) {
      ctx.strokeStyle = '#34663c';
      ctx.lineWidth = 1.55;
      ctx.beginPath();
      ctx.moveTo(c.ox, 1);
      ctx.quadraticCurveTo(c.ox + c.lean * 0.5, -c.h * 0.55, c.ox + c.lean, -c.h);
      ctx.stroke();

      // Delicate bamboo leaf tufts at upper nodes
      ctx.fillStyle = '#5ca158';
      for (const frac of [0.68, 0.94]) {
        const lx = c.ox + c.lean * frac;
        const ly = -c.h * frac;
        ctx.beginPath();
        ctx.ellipse(lx - 3, ly, 3.6, 1.15, -0.35, 0, Math.PI * 2);
        ctx.ellipse(lx + 3, ly + 0.8, 3.4, 1.1, 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawSteppeScrubAndCairn(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  seedVal: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.fillStyle = 'rgba(14, 10, 6, 0.34)';
  ctx.beginPath();
  ctx.ellipse(2, 1.8, 8.2, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();

  if (seedVal > 0.48) {
    // Weathered stacked loess trail cairn (`关隘石垒`)
    const stones = [
      { sx: -2.5, sy: -1.5, rx: 4.5, ry: 2.6, col: '#7a6c58' },
      { sx: 3.0, sy: -1.0, rx: 3.8, ry: 2.3, col: '#615545' },
      { sx: 0.2, sy: -4.4, rx: 3.5, ry: 2.2, col: '#9c8b70' },
      { sx: 0.0, sy: -7.2, rx: 2.2, ry: 1.5, col: '#bca98a' }
    ];
    for (const s of stones) {
      ctx.fillStyle = s.col;
      ctx.beginPath();
      ctx.ellipse(s.sx, s.sy, s.rx, s.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Wind-swept golden-olive steppe scrub brush
  ctx.strokeStyle = seedVal > 0.5 ? '#8f8448' : '#73763e';
  ctx.lineWidth = 1.25;
  ctx.lineCap = 'round';
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 1.6, 0);
    ctx.quadraticCurveTo(i * 2.5 + 1.5, -5, i * 3.4 + 2.6, -8.5 + Math.abs(i));
    ctx.stroke();
  }
  ctx.restore();
}

function drawGnarledCypressTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  seedVal: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.fillStyle = 'rgba(8, 10, 8, 0.38)';
  ctx.beginPath();
  ctx.ellipse(3, 2, 10, 4.2, -0.08, 0, Math.PI * 2);
  ctx.fill();

  // Twisted antique bark trunk
  const flip = seedVal > 0.5 ? 1 : -1;
  ctx.strokeStyle = '#3b281c';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 1);
  ctx.quadraticCurveTo(flip * 3.5, -6, -flip * 1.5, -14);
  ctx.stroke();

  // Sculpted ink-jade shan-shui cypress pads (`古柏云冠`)
  const pads = [
    { px: flip * 5.2, py: -9.5, rx: 6.2, ry: 2.9, col: '#173828' },
    { px: -flip * 5.4, py: -12.8, rx: 6.6, ry: 3.1, col: '#1f4934' },
    { px: flip * 1.2, py: -16.8, rx: 7.0, ry: 3.2, col: '#2c6143' },
    { px: -flip * 1.2, py: -18.2, rx: 4.5, ry: 2.1, col: '#4a8559' }
  ];
  for (const p of pads) {
    ctx.fillStyle = p.col;
    ctx.beginPath();
    ctx.ellipse(p.px, p.py, p.rx, p.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawLilyPadCluster(ctx: CanvasRenderingContext2D, x: number, y: number, seedVal: number): void {
  ctx.save();
  ctx.translate(x, y);
  const pads = [
    { px: -4, py: 0, r: 3.8, a: seedVal * 6 },
    { px: 4.2, py: 1.8, r: 3.0, a: seedVal * 6 + 2.1 }
  ];
  for (const p of pads) {
    ctx.fillStyle = 'rgba(54, 118, 66, 0.72)';
    ctx.beginPath();
    ctx.moveTo(p.px, p.py);
    ctx.arc(p.px, p.py, p.r, p.a + 0.35, p.a + Math.PI * 2 - 0.35);
    ctx.closePath();
    ctx.fill();
  }
  if (seedVal > 0.6) {
    ctx.fillStyle = 'rgba(252, 224, 228, 0.85)';
    ctx.beginPath();
    ctx.arc(-2.5, -0.6, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawWildflowerAndGrassTuft(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  seedVal: number,
  mapTheme: string
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = mapTheme === 'loess_pass' ? 'rgba(136, 128, 62, 0.72)' : 'rgba(78, 118, 56, 0.74)';
  ctx.lineWidth = 1.1;
  ctx.lineCap = 'round';
  for (let i = -2; i <= 2; i++) {
    const h = 4.5 + ((Math.abs(i) * 2 + Math.floor(seedVal * 9)) % 4);
    ctx.beginPath();
    ctx.moveTo(i * 1.4, 0);
    ctx.quadraticCurveTo(i * 1.9 + 0.8, -h * 0.55, i * 2.5 + 1.4, -h);
    ctx.stroke();
  }
  if (seedVal > 0.52) {
    ctx.fillStyle =
      mapTheme === 'mountain_valley'
        ? 'rgba(242, 134, 78, 0.82)'
        : mapTheme === 'yangtze_river'
        ? 'rgba(248, 242, 206, 0.82)'
        : 'rgba(245, 214, 112, 0.8)';
    ctx.beginPath();
    ctx.arc(-2.2, -5.2, 1.25, 0, Math.PI * 2);
    ctx.arc(2.6, -4.4, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBiomeAccentTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  seedVal: number,
  mapTheme: string
): void {
  if (mapTheme === 'mountain_valley') {
    if (seedVal > 0.34) drawAutumnMapleTree(ctx, x, y, scale, seedVal);
    else drawMiniaturePineTree(ctx, x, y, scale, seedVal);
  } else if (mapTheme === 'yangtze_river') {
    if (seedVal > 0.38) drawWeepingWillowOrBamboo(ctx, x, y, scale, seedVal);
    else drawMiniaturePineTree(ctx, x, y, scale, seedVal);
  } else if (mapTheme === 'loess_pass') {
    if (seedVal > 0.52) drawSteppeScrubAndCairn(ctx, x, y, scale, seedVal);
    else drawGnarledCypressTree(ctx, x, y, scale * 0.92, seedVal);
  } else {
    if (seedVal > 0.36) drawGnarledCypressTree(ctx, x, y, scale, seedVal);
    else drawMiniaturePineTree(ctx, x, y, scale, seedVal);
  }
}

/**
 * Offscreen-cached museum-grade painted Three Kingdoms cartography layer (`Total War × ROTK XIV` feel).
 * Baked once per `(mapSeed, mapTheme, gridRows, gridCols, quality, tileSig)` so live gameplay pays ~0.1ms/frame:
 * - Soft warm sepia-gold topographic elevation contour rings (`山川等高线`)
 * - Seamless fused watercolor rivers/lakes & golden sandy shoreline embankments (ZERO boxy tile seams!)
 * - Seamless fused golden-amber dry oil-grass meadows with wind-swept grass strokes
 * - Seamless stepped ancient stone & earthen highland terraces with sunlit NW bevels & mossy corner stones
 * - Biome-matched flora & roadside micro-props strictly tucked along borders/margins so unit silhouettes stay crisp!
 */
function getPaintedTerrainDecorCanvas(
  game: GameEngine,
  quality: EffectiveRenderQuality
): HTMLCanvasElement {
  const gridRows = getGridRows(game);
  const gridCols = game.gridCols;
  const worldW = getWorldW(game);
  const worldH = getWorldH(game);
  const devMap = getActiveDevMap(game);
  const seed = devMap?.seed ?? 7731;
  const mapTheme = game.selectedMapTheme;
  const waterImg = assets.get('terrain_water');
  const oilImg = assets.get('terrain_oilgrass');
  const highlandImg = assets.get('terrain_highland');

  // O(1) cache lookup via monotonic game.terrainCacheVersion (zero 448-tile per-frame string concat!)
  const texSig = `${waterImg ? 1 : 0}${oilImg ? 1 : 0}${highlandImg ? 1 : 0}`;
  const key = `${seed}|${mapTheme}|${gridRows}x${gridCols}|${worldW}x${worldH}|${quality}|${devMap?.roads.length ?? 0}|v${game.terrainCacheVersion}|${texSig}`;
  const cached = paintedTerrainDecorCache.get(key);
  if (cached) return cached;

  const off = createOffscreenCanvasOrThrow(worldW, worldH);
  const octx = off.getContext('2d')!;

  const isWaterLike = (r: number, c: number): boolean => {
    if (r < 0 || r >= gridRows || c < 0 || c >= gridCols) return false;
    const t = game.tiles[r]?.[c];
    if (!t) return false;
    return (
      t.terrain === 'water' ||
      (t.playable === false && (t.voidKind === 'deep_water' || t.voidKind === 'deep_sea'))
    );
  };
  const isPlayableWater = (r: number, c: number): boolean => {
    if (r < 0 || r >= gridRows || c < 0 || c >= gridCols) return false;
    const t = game.tiles[r]?.[c];
    return Boolean(t && t.playable !== false && t.terrain === 'water');
  };
  const isOilGrass = (r: number, c: number): boolean => {
    if (r < 0 || r >= gridRows || c < 0 || c >= gridCols) return false;
    const t = game.tiles[r]?.[c];
    return Boolean(t && t.playable !== false && t.terrain === 'grass_oil');
  };
  const isHighland = (r: number, c: number): boolean => {
    if (r < 0 || r >= gridRows || c < 0 || c >= gridCols) return false;
    const t = game.tiles[r]?.[c];
    return Boolean(t && t.playable !== false && t.terrain === 'highland');
  };
  const isElevationSource = (r: number, c: number): boolean => {
    if (r < 0 || r >= gridRows || c < 0 || c >= gridCols) return false;
    const t = game.tiles[r]?.[c];
    if (!t) return false;
    return t.terrain === 'mountain' || t.terrain === 'highland' || (t.playable === false && t.voidKind === 'cliff');
  };

  // LAYER 1: Soft Painterly Biome Earth Pockets (breaks up large-continent panorama uniformity organically)
  if (quality !== 'medium') {
    octx.save();
    for (let r = 0; r < gridRows; r += 2) {
      for (let c = 0; c < gridCols; c += 2) {
        const t = game.tiles[r]?.[c];
        if (!t || t.playable === false || t.terrain === 'water') continue;
        const h = cellNoise(r, c, 901, seed);
        if (h < 0.35) continue;
        const cx = GRID_X + (c + 0.5 + (h - 0.5) * 0.7) * CELL_W;
        const cy = GRID_Y + (r + 0.5 + (cellNoise(r, c, 907, seed) - 0.5) * 0.7) * CELL_H;
        const rad = CELL_W * (0.95 + h * 0.55);
        const tint =
          mapTheme === 'mountain_valley'
            ? h > 0.68
              ? 'rgba(182, 114, 52, 0.06)'
              : 'rgba(72, 92, 54, 0.055)'
            : mapTheme === 'yangtze_river'
            ? h > 0.68
              ? 'rgba(76, 128, 72, 0.065)'
              : 'rgba(184, 162, 108, 0.055)'
            : mapTheme === 'frontier_bastion'
            ? h > 0.68
              ? 'rgba(84, 124, 62, 0.06)'
              : 'rgba(196, 174, 114, 0.05)'
            : h > 0.68
            ? 'rgba(198, 158, 92, 0.065)'
            : 'rgba(112, 94, 56, 0.055)';
        const wg = octx.createRadialGradient(cx, cy, 8, cx, cy, rad);
        wg.addColorStop(0, tint);
        wg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        octx.fillStyle = wg;
        octx.beginPath();
        octx.ellipse(cx, cy, rad, rad * 0.72, (h - 0.5) * 0.8, 0, Math.PI * 2);
        octx.fill();
      }
    }
    octx.restore();
  }

  // LAYER 2: Painterly Topographic Elevation Contour Lines (`山川等高线`) radiating softly around hills/cliffs
  octx.save();
  const contourRings = quality === 'medium' ? 1 : quality === 'high' ? 2 : 3;
  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      if (!isElevationSource(r, c)) continue;
      // Only trace outer contour rings around cells that border lower playable terrain
      const touchesPlayablePlain =
        !isElevationSource(r - 1, c) ||
        !isElevationSource(r + 1, c) ||
        !isElevationSource(r, c - 1) ||
        !isElevationSource(r, c + 1);
      if (!touchesPlayablePlain) continue;

      const cx = GRID_X + (c + 0.5) * CELL_W;
      const cy = GRID_Y + (r + 0.5) * CELL_H;
      const rot = (cellNoise(r, c, 919, seed) - 0.5) * 0.65;
      for (let k = 0; k < contourRings; k++) {
        const rx = CELL_W * (0.64 + k * 0.24) + (cellNoise(r, c, 925 + k, seed) - 0.5) * 10;
        const ry = CELL_H * (0.62 + k * 0.23) + (cellNoise(r, c, 935 + k, seed) - 0.5) * 8;
        const alpha = (0.145 - k * 0.032) * (quality === 'medium' ? 0.72 : 1);
        octx.strokeStyle = `rgba(228, 198, 142, ${alpha})`;
        octx.lineWidth = k === 0 ? 1.15 : 0.85;
        octx.beginPath();
        const segs = 14;
        for (let s = 0; s <= segs; s++) {
          const ang = (s / segs) * Math.PI * 2;
          const wobble = 1 + Math.sin(ang * 3 + seed + r * 2.1 + c * 1.7 + k) * 0.085;
          const lx = Math.cos(ang) * rx * wobble;
          const ly = Math.sin(ang) * ry * wobble;
          const px = cx + lx * Math.cos(rot) - ly * Math.sin(rot);
          const py = cy + lx * Math.sin(rot) + ly * Math.cos(rot);
          if (s === 0) octx.moveTo(px, py);
          else octx.lineTo(px, py);
        }
        octx.closePath();
        octx.stroke();
      }
    }
  }
  octx.restore();

  // LAYER 3: Seamless Fused Playable Water & Sunlit Organic Sandy Shorelines (ZERO boxy seams!)
  const waterCells: Array<{ r: number; c: number }> = [];
  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      if (isPlayableWater(r, c)) waterCells.push({ r, c });
    }
  }
  if (waterCells.length > 0) {
    // Pass 3a: Outer warm sunlit sandy embankment + damp shoreline silt strictly along dry-land edges
    for (const wc of waterCells) {
      octx.save();
      traceFusedPlayableCellPath(octx, wc.r, wc.c, isWaterLike, seed, 9);
      octx.fillStyle = 'rgba(202, 172, 120, 0.42)';
      octx.fill();
      traceFusedPlayableCellPath(octx, wc.r, wc.c, isWaterLike, seed, 3.5);
      octx.fillStyle = 'rgba(92, 74, 46, 0.48)';
      octx.fill();
      octx.restore();
    }

    // Pass 3b: Seamless fused turquoise-emerald watercolor water interior
    for (const wc of waterCells) {
      const x = GRID_X + wc.c * CELL_W;
      const y = GRID_Y + wc.r * CELL_H;
      octx.save();
      traceFusedPlayableCellPath(octx, wc.r, wc.c, isWaterLike, seed, 0.5);
      octx.clip();

      const wg = octx.createLinearGradient(x, y, x + CELL_W, y + CELL_H);
      wg.addColorStop(0, '#1c6b82');
      wg.addColorStop(0.5, '#258296');
      wg.addColorStop(1, '#145168');
      octx.fillStyle = wg;
      octx.fillRect(x - 10, y - 10, CELL_W + 20, CELL_H + 20);

      if (waterImg) {
        octx.globalAlpha = 0.56;
        octx.drawImage(waterImg, x - 4, y - 4, CELL_W + 8, CELL_H + 8);
        octx.globalAlpha = 1;
      }

      // Soft sunlit turquoise shallow-water coastal halo along dry banks
      const dryTop = !isWaterLike(wc.r - 1, wc.c);
      const dryBot = !isWaterLike(wc.r + 1, wc.c);
      const dryLeft = !isWaterLike(wc.r, wc.c - 1);
      const dryRight = !isWaterLike(wc.r, wc.c + 1);
      octx.strokeStyle = 'rgba(148, 224, 226, 0.28)';
      octx.lineWidth = 7;
      if (dryTop || dryBot || dryLeft || dryRight) {
        traceFusedPlayableCellPath(octx, wc.r, wc.c, isWaterLike, seed, -2);
        octx.stroke();
      }
      octx.restore();
    }

    // Pass 3c: Riverside reeds, small bank pebbles & occasional lily pads strictly on dry-land edges
    for (const wc of waterCells) {
      const tile = game.tiles[wc.r]?.[wc.c];
      if (tile?.hasBridge) continue;
      const x = GRID_X + wc.c * CELL_W;
      const y = GRID_Y + wc.r * CELL_H;
      const dryEdges: Array<{ ex: number; ey: number; horiz: boolean }> = [];
      if (!isWaterLike(wc.r - 1, wc.c)) dryEdges.push({ ex: x, ey: y + 2, horiz: true });
      if (!isWaterLike(wc.r + 1, wc.c)) dryEdges.push({ ex: x, ey: y + CELL_H - 2, horiz: true });
      if (!isWaterLike(wc.r, wc.c - 1)) dryEdges.push({ ex: x + 2, ey: y, horiz: false });
      if (!isWaterLike(wc.r, wc.c + 1)) dryEdges.push({ ex: x + CELL_W - 2, ey: y, horiz: false });

      const edgeProps = quality === 'medium' ? 1 : 2;
      for (let ei = 0; ei < dryEdges.length; ei++) {
        const edge = dryEdges[ei];
        for (let k = 0; k < edgeProps; k++) {
          const sv = cellNoise(wc.r, wc.c, 950 + ei * 11 + k, seed);
          const frac = 0.22 + k * 0.52 + (sv - 0.5) * 0.14;
          const px = edge.horiz ? edge.ex + frac * CELL_W : edge.ex + (sv - 0.5) * 6;
          const py = edge.horiz ? edge.ey + (sv - 0.5) * 5 : edge.ey + frac * CELL_H;
          if (sv > 0.42) drawReedTuft(octx, px, py, sv);
          else drawTalusRockCluster(octx, px, py, sv * 0.55, false);
        }
      }

      if (quality !== 'medium') {
        const lv = cellNoise(wc.r, wc.c, 991, seed);
        if (lv > 0.64 && dryEdges.length > 0) {
          drawLilyPadCluster(
            octx,
            x + 18 + lv * (CELL_W - 36),
            y + 18 + cellNoise(wc.r, wc.c, 997, seed) * (CELL_H - 36),
            lv
          );
        }
      }
    }
  }

  // LAYER 4: Seamless Organic Dry Oil-Grass Meadows (`油草地`) with wind-bent golden grass strokes!
  const oilCells: Array<{ r: number; c: number }> = [];
  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      if (isOilGrass(r, c)) oilCells.push({ r, c });
    }
  }
  if (oilCells.length > 0) {
    // Soft feathered outer golden-olive grass verge
    for (const oc of oilCells) {
      octx.save();
      traceFusedPlayableCellPath(octx, oc.r, oc.c, isOilGrass, seed, 6);
      octx.fillStyle = 'rgba(154, 142, 54, 0.24)';
      octx.fill();
      octx.restore();
    }
    // Fused oil-grass meadow interior + hand-painted wind-bent amber grass blades
    const grassCount = quality === 'medium' ? 4 : quality === 'high' ? 9 : 14;
    for (const oc of oilCells) {
      const x = GRID_X + oc.c * CELL_W;
      const y = GRID_Y + oc.r * CELL_H;
      octx.save();
      traceFusedPlayableCellPath(octx, oc.r, oc.c, isOilGrass, seed, 0.5);
      octx.clip();

      const og = octx.createLinearGradient(x, y, x + CELL_W, y + CELL_H);
      og.addColorStop(0, 'rgba(164, 148, 54, 0.52)');
      og.addColorStop(0.5, 'rgba(134, 122, 42, 0.58)');
      og.addColorStop(1, 'rgba(98, 92, 34, 0.56)');
      octx.fillStyle = og;
      octx.fillRect(x - 8, y - 8, CELL_W + 16, CELL_H + 16);

      if (oilImg) {
        octx.globalAlpha = 0.68;
        octx.drawImage(oilImg, x - 3, y - 3, CELL_W + 6, CELL_H + 6);
        octx.globalAlpha = 1;
      }

      // Wind-swept golden-amber dry grass strokes leaning naturally toward SE
      octx.lineCap = 'round';
      for (let g = 0; g < grassCount; g++) {
        const gx = x + 10 + cellNoise(oc.r, oc.c, 1020 + g, seed) * (CELL_W - 20);
        const gy = y + 14 + cellNoise(oc.r, oc.c, 1060 + g, seed) * (CELL_H - 22);
        const gh = 6.5 + cellNoise(oc.r, oc.c, 1100 + g, seed) * 5.5;
        octx.strokeStyle = g % 3 === 0 ? 'rgba(232, 208, 108, 0.58)' : 'rgba(168, 146, 56, 0.55)';
        octx.lineWidth = g % 3 === 0 ? 1.25 : 1.0;
        octx.beginPath();
        octx.moveTo(gx, gy);
        octx.quadraticCurveTo(gx + 2.5, gy - gh * 0.55, gx + 5.2, gy - gh);
        octx.stroke();
      }
      octx.restore();
    }
  }

  // LAYER 5: Seamless Stepped Ancient Stone & Earthen Highlands (`阶梯石高台`)
  const highCells: Array<{ r: number; c: number }> = [];
  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      if (isHighland(r, c)) highCells.push({ r, c });
    }
  }
  if (highCells.length > 0) {
    // Feathered weathered granite foothill scree apron + directional SE cast drop shadow (zero hard boxy edges!)
    for (const hc of highCells) {
      octx.save();
      traceFusedPlayableCellPath(octx, hc.r, hc.c, isHighland, seed, 8.5);
      octx.fillStyle = 'rgba(114, 98, 74, 0.34)';
      octx.fill();
      octx.restore();

      octx.save();
      octx.translate(7.5, 8.5);
      traceFusedPlayableCellPath(octx, hc.r, hc.c, isHighland, seed, 3);
      octx.fillStyle = 'rgba(10, 7, 4, 0.44)';
      octx.fill();
      octx.restore();
    }
    // Outer lower stone retaining step rim
    for (const hc of highCells) {
      const x = GRID_X + hc.c * CELL_W;
      const y = GRID_Y + hc.r * CELL_H;
      octx.save();
      traceFusedPlayableCellPath(octx, hc.r, hc.c, isHighland, seed, 1.5);
      const stepG = octx.createLinearGradient(x, y, x + CELL_W, y + CELL_H);
      stepG.addColorStop(0, '#c2ae88');
      stepG.addColorStop(0.55, '#857458');
      stepG.addColorStop(1, '#463a2c');
      octx.fillStyle = stepG;
      octx.fill();
      octx.strokeStyle = 'rgba(26, 20, 14, 0.56)';
      octx.lineWidth = 1.4;
      octx.stroke();

      // Inner upper stone platform deck + warm NW sunlit limestone sheen
      traceFusedPlayableCellPath(octx, hc.r, hc.c, isHighland, seed, -4);
      octx.clip();
      if (highlandImg) {
        octx.globalAlpha = 0.9;
        octx.drawImage(highlandImg, x, y, CELL_W, CELL_H);
        octx.globalAlpha = 1;
      } else {
        octx.fillStyle = '#9e8b69';
        octx.fillRect(x, y, CELL_W, CELL_H);
      }

      const topSheen = octx.createLinearGradient(x, y, x + CELL_W, y + CELL_H);
      topSheen.addColorStop(0, 'rgba(255, 238, 192, 0.16)');
      topSheen.addColorStop(0.55, 'rgba(255, 224, 160, 0)');
      topSheen.addColorStop(1, 'rgba(14, 10, 6, 0.22)');
      octx.fillStyle = topSheen;
      octx.fillRect(x, y, CELL_W, CELL_H);

      // Crisp sunlit NW limestone ridge bevel on exposed edges
      octx.strokeStyle = 'rgba(248, 230, 184, 0.52)';
      octx.lineWidth = 1.65;
      traceFusedPlayableCellPath(octx, hc.r, hc.c, isHighland, seed, -4.5);
      octx.stroke();
      octx.restore();

      // Occasional mossy corner stones anchoring exposed terrace corners
      if (quality !== 'medium') {
        if (!isHighland(hc.r + 1, hc.c) && !isHighland(hc.r, hc.c - 1)) {
          drawTalusRockCluster(octx, x + 7, y + CELL_H - 5, 0.45, true);
        }
        if (!isHighland(hc.r + 1, hc.c) && !isHighland(hc.r, hc.c + 1)) {
          drawTalusRockCluster(octx, x + CELL_W - 7, y + CELL_H - 5, 0.55, true);
        }
      }
    }
  }

  // LAYER 6: Hand-Crafted Biome Micro-Props (Strictly along tile rims, roadsides & outer margins — ZERO center clutter!)
  const pCit = getPlayerCitadelAnchor(game);
  const eCit = getEnemyCitadelAnchor(game);
  const nearCitadel = (px: number, py: number): boolean =>
    Math.hypot(px - pCit.x, py - pCit.y) < 76 || Math.hypot(px - eCit.x, py - eCit.y) < 76;

  // 6a. Edge foliage bordering mountains, cliffs, ravines, and Yangtze water banks
  const borderChance = quality === 'medium' ? 0.28 : quality === 'high' ? 0.65 : 1.0;
  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      const t = game.tiles[r]?.[c];
      if (!t || t.playable === false) continue;
      if (t.terrain !== 'plain') continue;
      const x = GRID_X + c * CELL_W;
      const y = GRID_Y + r * CELL_H;

      const checkEdge = (nr: number, nc: number, ex: number, ey: number, salt: number) => {
        if (nr < 0 || nr >= gridRows || nc < 0 || nc >= gridCols) return;
        const nt = game.tiles[nr]?.[nc];
        if (!nt) return;
        const isRockEdge = nt.terrain === 'mountain' || (nt.playable === false && (nt.voidKind === 'cliff' || nt.voidKind === 'ravine'));
        const isRiverEdge = mapTheme === 'yangtze_river' && (nt.terrain === 'water' || (nt.playable === false && nt.voidKind === 'deep_water'));
        if (!isRockEdge && !isRiverEdge) return;
        const sv = cellNoise(r, c, salt, seed);
        if (sv > borderChance) return;
        if (nearCitadel(ex, ey)) return;

        if (isRiverEdge) {
          drawWeepingWillowOrBamboo(octx, ex, ey, 0.72 + sv * 0.25, cellNoise(r, c, salt + 3, seed));
        } else {
          drawBiomeAccentTree(octx, ex, ey, 0.72 + sv * 0.28, cellNoise(r, c, salt + 5, seed), mapTheme);
        }
      };

      checkEdge(r - 1, c, x + 16 + cellNoise(r, c, 1201, seed) * (CELL_W - 32), y + 5, 1205);
      checkEdge(r + 1, c, x + 16 + cellNoise(r, c, 1211, seed) * (CELL_W - 32), y + CELL_H - 4, 1215);
      checkEdge(r, c - 1, x + 5, y + 16 + cellNoise(r, c, 1221, seed) * (CELL_H - 32), 1225);
      checkEdge(r, c + 1, x + CELL_W - 5, y + 16 + cellNoise(r, c, 1231, seed) * (CELL_H - 32), 1235);
    }
  }

  // 6b. Subtle roadside grass tufts, wildflowers & rustic stones flanking outer shoulders of winding roads
  if (devMap && devMap.roads.length > 0 && quality !== 'medium') {
    const roadStep = quality === 'high' ? 3 : 2;
    for (let ri = 0; ri < devMap.roads.length; ri++) {
      const road = devMap.roads[ri];
      for (let pi = 1; pi < road.points.length - 1; pi += roadStep) {
        const pt = road.points[pi];
        const tile = game.tiles[pt.row]?.[pt.col];
        if (!tile || tile.playable === false || tile.hasBridge || tile.terrain === 'water') continue;
        const center = game.cellCenter(pt.row, pt.col);
        const sv = cellNoise(pt.row, pt.col, 1300 + ri * 17 + pi, seed);
        const side = sv > 0.5 ? 1 : -1;
        const px = center.x + (sv - 0.5) * 18;
        const py = center.y + side * (24 + (sv * 8));
        if (nearCitadel(px, py)) continue;
        if (sv > 0.76) {
          drawTalusRockCluster(octx, px, py, 0.35 + (sv - 0.76), true);
        } else {
          drawWildflowerAndGrassTuft(octx, px, py, 0.85 + sv * 0.25, sv, mapTheme);
        }
      }
    }
  }

  // 6c. Upper & lower outer-continent margin flora framing the battlefield like a painted scroll!
  const marginStep = quality === 'medium' ? 3 : quality === 'high' ? 2 : 1;
  for (let c = 0; c < gridCols; c += marginStep) {
    const topTile = game.tiles[0]?.[c];
    if (topTile && topTile.playable !== false && topTile.terrain !== 'water') {
      const sv = cellNoise(0, c, 1401, seed);
      const tx = GRID_X + (c + 0.2 + sv * 0.6) * CELL_W;
      const ty = Math.max(16, GRID_Y - 8 - sv * 14);
      if (!nearCitadel(tx, ty)) {
        if (sv > 0.44) drawBiomeAccentTree(octx, tx, ty, 0.68 + sv * 0.26, sv, mapTheme);
        else drawWildflowerAndGrassTuft(octx, tx, ty, 0.9, sv, mapTheme);
      }
    }
    const botTile = game.tiles[gridRows - 1]?.[c];
    if (botTile && botTile.playable !== false && botTile.terrain !== 'water') {
      const sv = cellNoise(gridRows - 1, c, 1423, seed);
      const bx = GRID_X + (c + 0.2 + sv * 0.6) * CELL_W;
      const by = Math.min(worldH - 5, GRID_Y + gridRows * CELL_H + 10 + sv * 12);
      if (!nearCitadel(bx, by)) {
        drawWildflowerAndGrassTuft(octx, bx, by, 0.95, sv, mapTheme);
      }
    }
  }

  evictCanvasCache(paintedTerrainDecorCache, quality === 'medium' ? 2 : 3);
  paintedTerrainDecorCache.set(key, off);
  return off;
}

function drawGridAndTerrain(
  ctx: CanvasRenderingContext2D,
  game: GameEngine,
  time: number,
  quality: EffectiveRenderQuality = 'ultra',
  colorblindMode = false
): void {
  const mountainImg = assets.get('terrain_mountain' as AssetKey);
  const placingMode = game.selection !== null;
  const waveCount = quality === 'medium' ? 1 : quality === 'high' ? 2 : 3;
  const glintCount = quality === 'medium' ? 0 : quality === 'high' ? 2 : 3;

  const gridRows = getGridRows(game);
  const gridCols = game.gridCols;
  const devMap = getActiveDevMap(game);
  const seed = devMap?.seed ?? 7731;

  // 1. Single GPU blit of the offscreen-cached painted cartography layer (contours, fused water/oil-grass/highlands, biome flora!)
  const decorLayer = getPaintedTerrainDecorCanvas(game, quality);
  const { rMin, rMax, cMin, cMax, visX, visY, visW, visH } = getVisibleGridBounds(game, 1);
  const liveBridgeCells = getLiveBridgeCellSet(game);
  if (visW > 0 && visH > 0) {
    ctx.drawImage(decorLayer, visX, visY, visW, visH, visX, visY, visW, visH);
  }

  const isWaterLike = (r: number, c: number): boolean => {
    if (r < 0 || r >= gridRows || c < 0 || c >= gridCols) return false;
    const t = game.tiles[r]?.[c];
    if (!t) return false;
    return (
      t.terrain === 'water' ||
      (t.playable === false && (t.voidKind === 'deep_water' || t.voidKind === 'deep_sea'))
    );
  };

  for (let r = rMin; r <= rMax; r++) {
    for (let c = cMin; c <= cMax; c++) {
      const tile = game.tiles[r]?.[c];
      if (!tile || tile.playable === false) continue;
      const x = GRID_X + c * CELL_W;
      const y = GRID_Y + r * CELL_H;

      // Live animated effects over seamless pre-baked terrain
      if (tile.terrain === 'water') {
        ctx.save();
        traceFusedPlayableCellPath(ctx, r, c, isWaterLike, seed, 0);
        ctx.clip();
        // Animated sunlit river caustics, flowing current glints & fine shimmering water sparkles (quality-scaled)
        ctx.strokeStyle = 'rgba(202, 244, 255, 0.34)';
        ctx.lineWidth = 1.5;
        ctx.lineCap = 'round';
        for (let k = 0; k < waveCount; k++) {
          const offsetY = (time * 17 + k * 34 + c * 17) % CELL_H;
          const wave = Math.sin(time * 3.1 + k + r) * 5;
          ctx.beginPath();
          ctx.moveTo(x + 8, y + offsetY);
          ctx.quadraticCurveTo(x + CELL_W * 0.5, y + offsetY + wave, x + CELL_W - 8, y + offsetY);
          ctx.stroke();
        }
        if (glintCount > 0) {
          // Fine sunlit specular water-surface glints
          ctx.fillStyle = 'rgba(238, 253, 255, 0.58)';
          for (let g = 0; g < glintCount; g++) {
            const spark = 0.25 + 0.75 * Math.max(0, Math.sin(time * 4.2 + r * 3.1 + c * 2.3 + g * 2.1));
            if (spark > 0.52) {
              const gx = x + 16 + ((g * 29 + c * 13) % (CELL_W - 32));
              const gy = y + 18 + ((g * 27 + r * 19) % (CELL_H - 36));
              ctx.globalAlpha = spark * 0.65;
              ctx.fillRect(gx - 5, gy, 10, 1.4);
              ctx.fillRect(gx - 1, gy - 2, 2, 5.4);
            }
          }
        }
        ctx.globalAlpha = 1;
        ctx.restore();

        if (tile.occupantKind === 'none') {
          if (liveBridgeCells?.has(`${r}:${c}`)) {
            // Skip duplicate static tag: live BridgeInstance renders its own state & nameplate
          } else if (tile.hasBridge) {
            drawTerrainTag(ctx, x + 7, y + 15, '🌉古渡桥道', '#ffe6a3');
          } else {
            drawTerrainTag(ctx, x + 7, y + 15, '浅滩·水', '#9ee6ff');
          }
        }
      } else if (tile.terrain === 'grass_oil') {
        // Volumetric Fire & Ground Glow when ignited!
        if (tile.burningTimer > 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const flick = 0.5 + 0.25 * Math.sin(time * 16 + r * 3 + c);
          const fg = ctx.createRadialGradient(
            x + CELL_W / 2,
            y + CELL_H / 2,
            8,
            x + CELL_W / 2,
            y + CELL_H / 2,
            CELL_W * 0.72
          );
          fg.addColorStop(0, `rgba(255, 210, 90, ${flick * 0.72})`);
          fg.addColorStop(0.5, `rgba(255, 96, 22, ${flick * 0.55})`);
          fg.addColorStop(1, 'rgba(200, 35, 0, 0)');
          ctx.fillStyle = fg;
          ctx.fillRect(x - 16, y - 16, CELL_W + 32, CELL_H + 32);

          // Dancing flame tongues
          for (let f = 0; f < 4; f++) {
            const fx = x + 18 + f * 22 + Math.sin(time * 12 + f + c) * 4;
            const fh = 18 + Math.sin(time * 19 + f * 2 + r) * 8;
            ctx.fillStyle = 'rgba(255, 165, 50, 0.75)';
            ctx.beginPath();
            ctx.moveTo(fx - 7, y + CELL_H - 18);
            ctx.quadraticCurveTo(fx, y + CELL_H - 18 - fh, fx + 7, y + CELL_H - 18);
            ctx.fill();
          }
          ctx.restore();
          drawTerrainTag(ctx, x + 7, y + 15, '🔥烈焰火海', '#ffe07d');
        } else if (tile.occupantKind === 'none') {
          drawTerrainTag(ctx, x + 7, y + 15, '油草地', '#e6df8a');
        }
      } else if (tile.terrain === 'highland') {
        // Stepped stone highland base & drop shadow are baked seamlessly into `paintedTerrainDecorCanvas`
        if (tile.occupantKind === 'none') {
          drawTerrainTag(ctx, x + 9, y + 17, '▲高台+射程', '#ffe094');
        }
      } else if (tile.terrain === 'mountain') {
        // 2.5D Mountain Crag Peak (impassable to enemy march, ranged cliff perch!)
        // Feathered weathered granite scree apron grounding the crag seamlessly into surrounding soil
        const scree = ctx.createRadialGradient(
          x + CELL_W * 0.5,
          y + CELL_H - 14,
          10,
          x + CELL_W * 0.5,
          y + CELL_H - 14,
          CELL_W * 0.62
        );
        scree.addColorStop(0, 'rgba(94, 82, 66, 0.52)');
        scree.addColorStop(0.62, 'rgba(78, 68, 54, 0.28)');
        scree.addColorStop(1, 'rgba(64, 56, 44, 0)');
        ctx.fillStyle = scree;
        ctx.beginPath();
        ctx.ellipse(x + CELL_W * 0.5, y + CELL_H - 13, CELL_W * 0.6, 24, 0, 0, Math.PI * 2);
        ctx.fill();

        // Multi-layer directional SE ground shadow from top-left golden-hour sun
        const mShadow = ctx.createRadialGradient(
          x + CELL_W * 0.64,
          y + CELL_H - 15,
          8,
          x + CELL_W * 0.7,
          y + CELL_H - 11,
          CELL_W * 0.68
        );
        mShadow.addColorStop(0, 'rgba(8, 6, 4, 0.52)');
        mShadow.addColorStop(0.58, 'rgba(8, 6, 4, 0.24)');
        mShadow.addColorStop(1, 'rgba(8, 6, 4, 0)');
        ctx.fillStyle = mShadow;
        ctx.beginPath();
        ctx.ellipse(x + CELL_W * 0.66, y + CELL_H - 11, CELL_W * 0.58, 22, -0.14, 0, Math.PI * 2);
        ctx.fill();

        // Tight ambient-occlusion contact crease right under the rock base
        ctx.fillStyle = 'rgba(7, 5, 4, 0.54)';
        ctx.beginPath();
        ctx.ellipse(x + CELL_W / 2 + 3, y + CELL_H - 12, CELL_W * 0.43, 14, 0, 0, Math.PI * 2);
        ctx.fill();

        if (mountainImg) {
          ctx.drawImage(mountainImg, x - 4, y - 14, CELL_W + 8, CELL_H + 14);
        } else {
          // Procedural sculpted cliff fallback
          const mg = ctx.createLinearGradient(x, y, x + CELL_W, y + CELL_H);
          mg.addColorStop(0, '#7c7872');
          mg.addColorStop(0.5, '#544e48');
          mg.addColorStop(1, '#2b2520');
          ctx.fillStyle = mg;
          ctx.beginPath();
          ctx.moveTo(x + 8, y + CELL_H - 12);
          ctx.lineTo(x + CELL_W * 0.34, y + 16);
          ctx.lineTo(x + CELL_W * 0.55, y + 6);
          ctx.lineTo(x + CELL_W * 0.82, y + 28);
          ctx.lineTo(x + CELL_W - 8, y + CELL_H - 12);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(230, 214, 184, 0.35)';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
        // Subtle weathered granite base boulders anchoring crag foot cleanly into the plain
        if (quality !== 'medium') {
          drawTalusRockCluster(ctx, x + 15, y + CELL_H - 10, 0.42, true);
          drawTalusRockCluster(ctx, x + CELL_W - 14, y + CELL_H - 9, 0.56, false);
        }
        if (tile.occupantKind === 'none') {
          drawTerrainTag(ctx, x + 6, y + 16, '⛰险峰·远程+2格', '#d8e8ff');
        }
      }

      // Development Mode Wasteland / Reclaimed Fertile Farmland Plots
      if (tile.wasteland || tile.fertile) {
        drawWastelandPlot(
          ctx,
          x + CELL_W / 2,
          y + CELL_H / 2,
          c,
          r,
          Boolean(tile.fertile),
          time,
          '+35%产'
        );
      }

      // Ultra-subtle tactical survey corners (never obscures photographic earth; brightens while placing)
      ctx.strokeStyle = placingMode
        ? tile.occupantKind === 'none'
          ? 'rgba(255, 226, 138, 0.36)'
          : 'rgba(255, 100, 90, 0.2)'
        : 'rgba(255, 224, 155, 0.1)';
      ctx.lineWidth = placingMode ? 1.2 : 0.8;
      if (placingMode) {
        ctx.strokeRect(x + 2, y + 2, CELL_W - 4, CELL_H - 4);
      } else {
        // Subtle tactical corner ticks only
        const L = 8;
        ctx.beginPath();
        ctx.moveTo(x + 3, y + 3 + L);
        ctx.lineTo(x + 3, y + 3);
        ctx.lineTo(x + 3 + L, y + 3);
        ctx.moveTo(x + CELL_W - 3 - L, y + CELL_H - 3);
        ctx.lineTo(x + CELL_W - 3, y + CELL_H - 3);
        ctx.lineTo(x + CELL_W - 3, y + CELL_H - 3 - L);
        ctx.stroke();
      }
    }
  }

  // Dynamic RTS Build-Zone Frontier Outline ONLY while placing in 2D RTS Development Mode!
  if (placingMode && isRts2D(game)) {
    const rv = rtsView(game);
    const checkBuildZone = (r: number, c: number): boolean => {
      if (r < 0 || r >= gridRows || c < 0 || c >= gridCols) return false;
      const t = game.tiles[r]?.[c];
      if (!t || t.playable === false) return false;
      if (typeof rv.isInPlayerBuildZone === 'function') return Boolean(rv.isInPlayerBuildZone(r, c));
      const pCit = getPlayerCitadelAnchor(game);
      if (Math.hypot(r - pCit.row, c - pCit.col) <= 5.0) return true;
      for (const b of game.buildings) {
        if (Math.hypot(r - b.row, c - b.col) <= 3.4) return true;
      }
      for (const op of game.outposts) {
        if (op.owner === 'player' && Math.hypot(r - op.row, c - op.col) <= 3.4) return true;
      }
      return false;
    };

    const pulse = 0.68 + 0.32 * Math.sin(time * 4.8);
    ctx.save();
    for (let r = 0; r < gridRows; r++) {
      for (let c = 0; c < gridCols; c++) {
        if (!checkBuildZone(r, c)) continue;
        const x = GRID_X + c * CELL_W;
        const y = GRID_Y + r * CELL_H;
        // Subtle sunlit buildable zone tint
        ctx.fillStyle = colorblindMode
          ? `rgba(56, 189, 248, ${0.065 * pulse})`
          : `rgba(88, 242, 168, ${0.06 * pulse})`;
        ctx.fillRect(x + 2, y + 2, CELL_W - 4, CELL_H - 4);

        // Crisp dashed golden-emerald frontier border ONLY along outer perimeter of the buildable zone!
        ctx.strokeStyle = colorblindMode
          ? `rgba(125, 211, 252, ${0.72 * pulse})`
          : `rgba(126, 242, 166, ${0.72 * pulse})`;
        ctx.lineWidth = 2.0;
        ctx.setLineDash([7, 5]);
        ctx.lineDashOffset = -time * 22;
        ctx.beginPath();
        if (!checkBuildZone(r - 1, c)) {
          ctx.moveTo(x + 2, y + 2);
          ctx.lineTo(x + CELL_W - 2, y + 2);
        }
        if (!checkBuildZone(r + 1, c)) {
          ctx.moveTo(x + 2, y + CELL_H - 2);
          ctx.lineTo(x + CELL_W - 2, y + CELL_H - 2);
        }
        if (!checkBuildZone(r, c - 1)) {
          ctx.moveTo(x + 2, y + 2);
          ctx.lineTo(x + 2, y + CELL_H - 2);
        }
        if (!checkBuildZone(r, c + 1)) {
          ctx.moveTo(x + CELL_W - 2, y + 2);
          ctx.lineTo(x + CELL_W - 2, y + CELL_H - 2);
        }
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    ctx.restore();
  }
}

function drawTerrainTag(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, color: string): void {
  ctx.save();
  ctx.font = 'bold 10px "Microsoft YaHei", sans-serif';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.88)';
  ctx.lineWidth = 2.6;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

// ============================================================================
// v3.1.0 Organic Non-Rectangular Historical War Map Cartography & Carved Terrain
// ============================================================================

const carvedVoidCache = new Map<string, HTMLCanvasElement>();

function getActiveDevMap(game: GameEngine): DevGeneratedMap | null {
  return (game as unknown as { activeDevMap?: DevGeneratedMap | null }).activeDevMap ?? null;
}

function cellNoise(r: number, c: number, salt: number, seed: number): number {
  let n = ((r * 374761393) ^ (c * 668265263) ^ (salt * 1442695041) ^ (seed * 2246822519)) >>> 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function isVoidCellAt(game: GameEngine, r: number, c: number): boolean {
  const gridRows = getGridRows(game);
  if (r < 0 || r >= gridRows || c < 0 || c >= game.gridCols) return false;
  return game.tiles[r]?.[c]?.playable === false;
}

function getVoidKindAt(game: GameEngine, r: number, c: number): VoidTerrainKind {
  return game.tiles[r]?.[c]?.voidKind ?? 'cliff';
}

/**
 * Traces a single organic curved polygon for a carved void cell `(r, c)`.
 * - Shared void neighbor edges overlap by `+4px` so adjacent void tiles fuse seamlessly.
 * - Outer row-0 / bottom-row margins extend cleanly to `y=0` / `y=worldH`.
 * - Camp-flank `col=0` / `col=gridCols-1` void cells smoothly embrace outer continent margins.
 * - Every edge facing playable land uses seeded undulating Bezier curves & rounded corners (zero boxy 90° cuts!).
 */
function traceOrganicVoidCellPath(
  ctx: CanvasRenderingContext2D,
  game: GameEngine,
  r: number,
  c: number,
  seed: number,
  expandPx = 0,
  fusePlayableWater = false,
  appendPath = false
): void {
  const gridRows = getGridRows(game);
  const gridCols = game.gridCols;
  const worldW = getWorldW(game);
  const worldH = getWorldH(game);

  const isMerged = (nr: number, nc: number): boolean =>
    isVoidCellAt(game, nr, nc) ||
    (fusePlayableWater && game.tiles[nr]?.[nc]?.playable !== false && game.tiles[nr]?.[nc]?.terrain === 'water');

  const upVoid = r === 0 || isMerged(r - 1, c);
  const downVoid = r === gridRows - 1 || isMerged(r + 1, c);
  const leftVoid = c === 0 || isMerged(r, c - 1);
  const rightVoid = c === gridCols - 1 || isMerged(r, c + 1);

  const rawX0 = c === 0 ? 0 : GRID_X + c * CELL_W;
  const rawX1 = c === gridCols - 1 ? worldW : GRID_X + (c + 1) * CELL_W;
  const rawY0 = r === 0 ? 0 : GRID_Y + r * CELL_H;
  const rawY1 = r === gridRows - 1 ? worldH : GRID_Y + (r + 1) * CELL_H;

  // Seamless overlap along shared void edges; smooth organic inset/outset along exposed playable borders
  const x0 = rawX0 - (leftVoid ? 4 : expandPx);
  const x1 = rawX1 + (rightVoid ? 4 : expandPx);
  const y0 = rawY0 - (upVoid ? 4 : expandPx);
  const y1 = rawY1 + (downVoid ? 4 : expandPx);

  const maxCorner = Math.min(34, (x1 - x0) * 0.36, (y1 - y0) * 0.36);
  const crTL = !upVoid && !leftVoid ? maxCorner : 0;
  const crTR = !upVoid && !rightVoid ? maxCorner : 0;
  const crBR = !downVoid && !rightVoid ? maxCorner : 0;
  const crBL = !downVoid && !leftVoid ? maxCorner : 0;

  const wTop = (cellNoise(r, c, 11, seed) - 0.5) * 18;
  const wBot = (cellNoise(r, c, 23, seed) - 0.5) * 18;
  const wLeft = (cellNoise(r, c, 37, seed) - 0.5) * 18;
  const wRight = (cellNoise(r, c, 53, seed) - 0.5) * 18;

  const midX = (x0 + x1) * 0.5;
  const midY = (y0 + y1) * 0.5;

  if (!appendPath) ctx.beginPath();
  ctx.moveTo(x0 + crTL, y0);

  // Top edge
  if (upVoid) {
    ctx.lineTo(x1 - crTR, y0);
  } else {
    ctx.quadraticCurveTo(midX, y0 + wTop - 5, x1 - crTR, y0);
  }
  if (crTR > 0) ctx.quadraticCurveTo(x1, y0, x1, y0 + crTR);

  // Right edge
  if (rightVoid) {
    ctx.lineTo(x1, y1 - crBR);
  } else {
    ctx.quadraticCurveTo(x1 + wRight + 5, midY, x1, y1 - crBR);
  }
  if (crBR > 0) ctx.quadraticCurveTo(x1, y1, x1 - crBR, y1);

  // Bottom edge
  if (downVoid) {
    ctx.lineTo(x0 + crBL, y1);
  } else {
    ctx.quadraticCurveTo(midX, y1 + wBot + 5, x0 + crBL, y1);
  }
  if (crBL > 0) ctx.quadraticCurveTo(x0, y1, x0, y1 - crBL);

  // Left edge
  if (leftVoid) {
    ctx.lineTo(x0, y0 + crTL);
  } else {
    ctx.quadraticCurveTo(x0 + wLeft - 5, midY, x0, y0 + crTL);
  }
  if (crTL > 0) ctx.quadraticCurveTo(x0, y0, x0 + crTL, y0);
  ctx.closePath();
}

function drawMiniaturePineTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  shadeOffset: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Soft cast shadow beneath pine canopy
  ctx.fillStyle = 'rgba(6, 10, 8, 0.42)';
  ctx.beginPath();
  ctx.ellipse(3, 2, 9.5, 4.2, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Dark trunk base
  ctx.fillStyle = '#332014';
  ctx.fillRect(-1.4, -3, 2.8, 5);

  // 3 stacked layered Three Kingdoms dark-emerald pine bough tiers
  const darkCol = shadeOffset > 0.5 ? '#153324' : '#1b3e2a';
  const midCol = shadeOffset > 0.5 ? '#214c34' : '#2a5a3c';
  const hiCol = shadeOffset > 0.5 ? '#3d734b' : '#4a8554';

  const tiers = [
    { ty: -2, w: 10.5, h: 9.5, col: darkCol },
    { ty: -8.5, w: 8.4, h: 8.5, col: midCol },
    { ty: -14.2, w: 5.8, h: 7.5, col: hiCol }
  ];
  for (const t of tiers) {
    ctx.fillStyle = t.col;
    ctx.beginPath();
    ctx.moveTo(0, t.ty - t.h);
    ctx.lineTo(t.w, t.ty);
    ctx.quadraticCurveTo(0, t.ty + 2.2, -t.w, t.ty);
    ctx.closePath();
    ctx.fill();
  }

  // Sunlit top-left foliage highlight sliver
  ctx.fillStyle = 'rgba(136, 198, 132, 0.34)';
  ctx.beginPath();
  ctx.moveTo(0, -21.5);
  ctx.lineTo(-4.8, -14);
  ctx.lineTo(-0.5, -14.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawTalusRockCluster(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  seedVal: number,
  isMossy: boolean
): void {
  ctx.save();
  ctx.translate(x, y);
  const rx = 6 + seedVal * 6;
  const ry = 3.8 + seedVal * 3.2;

  ctx.fillStyle = 'rgba(10, 7, 5, 0.42)';
  ctx.beginPath();
  ctx.ellipse(2.5, 2.2, rx * 1.05, ry * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();

  const rg = ctx.createLinearGradient(-rx, -ry, rx, ry);
  if (isMossy) {
    rg.addColorStop(0, '#6e7c5a');
    rg.addColorStop(0.55, '#474f3d');
    rg.addColorStop(1, '#262921');
  } else {
    rg.addColorStop(0, '#9c8b72');
    rg.addColorStop(0.55, '#695c4c');
    rg.addColorStop(1, '#362d24');
  }
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.moveTo(-rx, ry * 0.4);
  ctx.lineTo(-rx * 0.55, -ry * 0.95);
  ctx.lineTo(rx * 0.35, -ry * 0.82);
  ctx.lineTo(rx, ry * 0.25);
  ctx.lineTo(rx * 0.4, ry * 0.9);
  ctx.lineTo(-rx * 0.65, ry * 0.85);
  ctx.closePath();
  ctx.fill();

  // Sunlit top-left stone bevel highlight
  ctx.strokeStyle = isMossy ? 'rgba(176, 206, 146, 0.36)' : 'rgba(232, 212, 178, 0.36)';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(-rx * 0.85, ry * 0.15);
  ctx.lineTo(-rx * 0.52, -ry * 0.88);
  ctx.lineTo(rx * 0.3, -ry * 0.78);
  ctx.stroke();
  ctx.restore();
}

function drawReedTuft(ctx: CanvasRenderingContext2D, x: number, y: number, seedVal: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = seedVal > 0.5 ? '#4c6e3b' : '#6b7e42';
  ctx.lineWidth = 1.35;
  ctx.lineCap = 'round';
  const blades = 4;
  for (let i = 0; i < blades; i++) {
    const lean = (i - 1.5) * 3.2 + (seedVal - 0.5) * 2.5;
    const h = 8 + ((i * 3 + Math.floor(seedVal * 7)) % 5);
    ctx.beginPath();
    ctx.moveTo(i * 1.6 - 2.4, 0);
    ctx.quadraticCurveTo(i * 1.6 - 2.4 + lean * 0.4, -h * 0.55, i * 1.6 - 2.4 + lean, -h);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCartographicSeaWaveMotif(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  seedVal: number
): void {
  // Traditional Chinese maritime cartography scalloped sea-wave motif (海水江崖纹)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  const rows = seedVal > 0.5 ? 2 : 1;
  for (let row = 0; row < rows; row++) {
    const oy = row * 7;
    const ox = row === 1 ? 8 : 0;
    for (let i = -1; i <= 1; i++) {
      const x = i * 16 + ox;
      // Outer translucent cyan-silver crest
      ctx.strokeStyle = 'rgba(138, 210, 236, 0.16)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(x, oy + 5, 9.5, Math.PI * 1.14, Math.PI * 1.86);
      ctx.stroke();

      // Inner scalloped ripple arc
      ctx.strokeStyle = 'rgba(196, 238, 250, 0.1)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.arc(x, oy + 6.5, 6.2, Math.PI * 1.18, Math.PI * 1.82);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCoastalSeaCrag(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  seedVal: number,
  withPine: boolean
): void {
  ctx.save();
  ctx.translate(x, y);
  const rx = 7.5 + seedVal * 7.5;
  const ry = 4.6 + seedVal * 3.8;

  // Translucent turquoise shallow reef halo around crag base
  const shoal = ctx.createRadialGradient(0, 1.5, rx * 0.25, 0, 1.5, rx * 1.72);
  shoal.addColorStop(0, 'rgba(38, 146, 166, 0.36)');
  shoal.addColorStop(0.65, 'rgba(24, 108, 134, 0.16)');
  shoal.addColorStop(1, 'rgba(14, 72, 102, 0)');
  ctx.fillStyle = shoal;
  ctx.beginPath();
  ctx.ellipse(0, 1.5, rx * 1.72, ry * 1.55, 0, 0, Math.PI * 2);
  ctx.fill();

  // Foaming white surf collar hugging the wet sea-rock waterline
  ctx.strokeStyle = 'rgba(226, 248, 255, 0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0.4, 2.2, rx * 1.16, ry * 0.92, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Dark basalt sea-crag body (cool maritime slate vs sunlit NW crest)
  const rg = ctx.createLinearGradient(-rx, -ry * 1.1, rx, ry);
  rg.addColorStop(0, '#6a7478');
  rg.addColorStop(0.48, '#38434b');
  rg.addColorStop(1, '#162028');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.moveTo(-rx, ry * 0.45);
  ctx.lineTo(-rx * 0.62, -ry * 0.72);
  ctx.lineTo(-rx * 0.12, -ry * 1.18);
  ctx.lineTo(rx * 0.46, -ry * 0.62);
  ctx.lineTo(rx * 0.96, ry * 0.32);
  ctx.lineTo(rx * 0.32, ry * 0.88);
  ctx.lineTo(-rx * 0.58, ry * 0.86);
  ctx.closePath();
  ctx.fill();

  // Sunlit spray-washed ridge bevel
  ctx.strokeStyle = 'rgba(220, 232, 236, 0.44)';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(-rx * 0.78, ry * 0.12);
  ctx.lineTo(-rx * 0.12, -ry * 1.14);
  ctx.lineTo(rx * 0.38, -ry * 0.58);
  ctx.stroke();

  if (withPine) {
    drawMiniaturePineTree(ctx, -rx * 0.08, -ry * 0.55, 0.54 + seedVal * 0.14, seedVal);
  }
  ctx.restore();
}

const seamlessTerrainTileCache = new WeakMap<HTMLImageElement, Map<number, HTMLCanvasElement>>();

/**
 * Builds a mathematically seamless 2D repeating terrain tile (`tileSize × tileSize`) from any
 * photorealistic source JPEG via a 2-pass H->V half-shift feathered cross-fade.
 * Preserves 100% consistent top-left golden sunlight direction (ZERO mirrored butterfly seams!).
 */
function getSeamlessTerrainTile(img: HTMLImageElement, tileSize: number): HTMLCanvasElement {
  let bySize = seamlessTerrainTileCache.get(img);
  if (!bySize) {
    bySize = new Map();
    seamlessTerrainTileCache.set(img, bySize);
  }
  const hit = bySize.get(tileSize);
  if (hit) return hit;

  const half = Math.round(tileSize * 0.5);

  // Pass 1: Horizontal seamless wrap (`x=0` and `x=tileSize` match continuously; center seam feathered over)
  const hCanvas = createOffscreenCanvasOrThrow(tileSize, tileSize);
  const hctx = hCanvas.getContext('2d')!;
  hctx.drawImage(img, -half, 0, tileSize, tileSize);
  hctx.drawImage(img, tileSize - half, 0, tileSize, tileSize);

  const tmp = createOffscreenCanvasOrThrow(tileSize, tileSize);
  const tctx = tmp.getContext('2d')!;
  tctx.drawImage(img, 0, 0, tileSize, tileSize);
  tctx.globalCompositeOperation = 'destination-in';
  const gx = tctx.createLinearGradient(0, 0, tileSize, 0);
  gx.addColorStop(0, 'rgba(255,255,255,0)');
  gx.addColorStop(0.14, 'rgba(255,255,255,0)');
  gx.addColorStop(0.34, 'rgba(255,255,255,1)');
  gx.addColorStop(0.66, 'rgba(255,255,255,1)');
  gx.addColorStop(0.86, 'rgba(255,255,255,0)');
  gx.addColorStop(1, 'rgba(255,255,255,0)');
  tctx.fillStyle = gx;
  tctx.fillRect(0, 0, tileSize, tileSize);
  hctx.drawImage(tmp, 0, 0);

  // Pass 2: Vertical seamless wrap from `hCanvas` (`y=0` and `y=tileSize` match continuously too!)
  const vCanvas = createOffscreenCanvasOrThrow(tileSize, tileSize);
  const vctx = vCanvas.getContext('2d')!;
  vctx.drawImage(hCanvas, 0, -half, tileSize, tileSize);
  vctx.drawImage(hCanvas, 0, tileSize - half, tileSize, tileSize);

  tctx.globalCompositeOperation = 'source-over';
  tctx.clearRect(0, 0, tileSize, tileSize);
  tctx.drawImage(hCanvas, 0, 0, tileSize, tileSize);
  tctx.globalCompositeOperation = 'destination-in';
  const gy = tctx.createLinearGradient(0, 0, 0, tileSize);
  gy.addColorStop(0, 'rgba(255,255,255,0)');
  gy.addColorStop(0.14, 'rgba(255,255,255,0)');
  gy.addColorStop(0.34, 'rgba(255,255,255,1)');
  gy.addColorStop(0.66, 'rgba(255,255,255,1)');
  gy.addColorStop(0.86, 'rgba(255,255,255,0)');
  gy.addColorStop(1, 'rgba(255,255,255,0)');
  tctx.fillStyle = gy;
  tctx.fillRect(0, 0, tileSize, tileSize);
  vctx.drawImage(tmp, 0, 0);

  bySize.set(tileSize, vCanvas);
  return vCanvas;
}

/**
 * Bakes the static multi-tile organic carved terrain (`deep_sea`, `cliff`, `deep_water`, `ravine`) onto a cached
 * offscreen canvas once per map seed & quality tier so gameplay stays locked at 60 FPS with museum-grade detail.
 */
function getCarvedVoidCanvas(
  game: GameEngine,
  quality: EffectiveRenderQuality
): HTMLCanvasElement | null {
  const rts2D = isRts2D(game);
  const devMap = getActiveDevMap(game);
  // Fast O(1) exit on classic 5-lane stages which have zero carved void cells
  if (!rts2D && !devMap) return null;

  const gridRows = getGridRows(game);
  const gridCols = game.gridCols;
  const worldW = getWorldW(game);
  const worldH = getWorldH(game);
  const seed = devMap?.seed ?? 7731;
  const mapTheme = game.selectedMapTheme;
  const mtnImg = assets.get('terrain_mountain_range');
  const ravImg = assets.get('terrain_ravine_forest');

  // O(1) cache lookup via monotonic game.terrainCacheVersion (zero 448-tile per-frame string concat!)
  const texSig = `m${mtnImg ? 1 : 0}r${ravImg ? 1 : 0}`;
  const key = `${seed}|${mapTheme}|${devMap?.archetype ?? 'custom'}|${gridRows}x${gridCols}|${worldW}x${worldH}|${rts2D ? 1 : 0}|${quality}|${texSig}|v${game.terrainCacheVersion}`;
  const cached = carvedVoidCache.get(key);
  if (cached) return cached;

  let hasVoid = false;
  for (let r = 0; r < gridRows && !hasVoid; r++) {
    for (let c = 0; c < gridCols; c++) {
      if (game.tiles[r]?.[c]?.playable === false) {
        hasVoid = true;
        break;
      }
    }
  }
  if (!hasVoid) return null;

  const off = createOffscreenCanvasOrThrow(worldW, worldH);
  const octx = off.getContext('2d')!;

  const voidCells: Array<{ r: number; c: number; kind: VoidTerrainKind }> = [];
  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      if (isVoidCellAt(game, r, c)) {
        voidCells.push({ r, c, kind: getVoidKindAt(game, r, c) });
      }
    }
  }

  // Multi-depth ocean bathymetry distance field (`shoreDist`) & mountain/ravine elevation depth field (`landDist`)
  const shoreDist: number[][] = Array.from({ length: gridRows }, () => Array(gridCols).fill(99));
  const landDist: number[][] = Array.from({ length: gridRows }, () => Array(gridCols).fill(99));
  const bfsQueue: Array<[number, number]> = [];
  const landQueue: Array<[number, number]> = [];
  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      const t = game.tiles[r]?.[c];
      if (t && t.playable !== false) {
        landDist[r][c] = 0;
        landQueue.push([r, c]);
        if (t.terrain !== 'water') {
          shoreDist[r][c] = 0;
          bfsQueue.push([r, c]);
        } else {
          shoreDist[r][c] = 1;
          bfsQueue.push([r, c]);
        }
      }
    }
  }
  let qHead = 0;
  while (qHead < bfsQueue.length) {
    const [cr, cc] = bfsQueue[qHead++];
    const nextDist = shoreDist[cr][cc] + 1;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = cr + dr;
        const nc = cc + dc;
        if (nr < 0 || nr >= gridRows || nc < 0 || nc >= gridCols) continue;
        if (nextDist < shoreDist[nr][nc]) {
          shoreDist[nr][nc] = nextDist;
          bfsQueue.push([nr, nc]);
        }
      }
    }
  }
  let lHead = 0;
  while (lHead < landQueue.length) {
    const [cr, cc] = landQueue[lHead++];
    const nextDist = landDist[cr][cc] + 1;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = cr + dr;
        const nc = cc + dc;
        if (nr < 0 || nr >= gridRows || nc < 0 || nc >= gridCols) continue;
        if (nextDist < landDist[nr][nc]) {
          landDist[nr][nc] = nextDist;
          landQueue.push([nr, nc]);
        }
      }
    }
  }

  // PASS 1: Soft directional SE cast shadows, weathered rocky foothill scree aprons & sandy beaches onto playable land
  for (const vc of voidCells) {
    octx.save();
    if (vc.kind === 'deep_sea') {
      // Sunlit golden-sand coastal beach & wet intertidal shelf along dry coastlines (merges seamlessly at river mouths!)
      traceOrganicVoidCellPath(octx, game, vc.r, vc.c, seed, 16, true);
      octx.fillStyle = 'rgba(222, 194, 138, 0.56)';
      octx.fill();
      traceOrganicVoidCellPath(octx, game, vc.r, vc.c, seed, 6.5, true);
      octx.fillStyle = 'rgba(116, 98, 66, 0.54)';
      octx.fill();
    } else if (vc.kind === 'deep_water') {
      // Sunlit sandy riverbank overhang & damp mud shoreline framing ONLY dry land edges (merges seamlessly into river shallows!)
      traceOrganicVoidCellPath(octx, game, vc.r, vc.c, seed, 14, true);
      octx.fillStyle = 'rgba(186, 156, 108, 0.5)';
      octx.fill();
      traceOrganicVoidCellPath(octx, game, vc.r, vc.c, seed, 6, true);
      octx.fillStyle = 'rgba(92, 74, 48, 0.58)';
      octx.fill();
    } else if (vc.kind === 'cliff') {
      // Directional SE mountain cast shadow onto adjacent battlefield plains (true 3D topographic elevation!)
      octx.save();
      octx.translate(12, 10);
      traceOrganicVoidCellPath(octx, game, vc.r, vc.c, seed, 18);
      octx.fillStyle = 'rgba(10, 9, 8, 0.34)';
      octx.fill();
      octx.restore();
      // Feathered rocky granite foothill scree apron transitioning organically into soil
      traceOrganicVoidCellPath(octx, game, vc.r, vc.c, seed, 14);
      octx.fillStyle = 'rgba(118, 102, 80, 0.42)';
      octx.fill();
      traceOrganicVoidCellPath(octx, game, vc.r, vc.c, seed, 6.5);
      octx.fillStyle = 'rgba(62, 54, 45, 0.5)';
      octx.fill();
    } else {
      // `ravine`: Directional SE pine canopy shadow + mossy forest floor bank
      octx.save();
      octx.translate(9, 7);
      traceOrganicVoidCellPath(octx, game, vc.r, vc.c, seed, 15);
      octx.fillStyle = 'rgba(6, 14, 10, 0.36)';
      octx.fill();
      octx.restore();
      traceOrganicVoidCellPath(octx, game, vc.r, vc.c, seed, 7);
      octx.fillStyle = 'rgba(38, 56, 36, 0.42)';
      octx.fill();
    }
    octx.restore();
  }

  // PASS 2: Monolithic organic biome fills per VoidTerrainKind (deep_sea -> deep_water -> ravine -> cliff)
  const kinds: VoidTerrainKind[] = ['deep_sea', 'deep_water', 'ravine', 'cliff'];
  for (const kind of kinds) {
    const group = voidCells.filter((v) => v.kind === kind);
    if (group.length === 0) continue;

    if (kind === 'cliff' || kind === 'ravine') {
      // Single monolithic unified compound clip across ALL contiguous mountain/ravine cells -> ZERO tile seams!
      octx.save();
      octx.beginPath();
      for (const vc of group) {
        traceOrganicVoidCellPath(octx, game, vc.r, vc.c, seed, 2, false, true);
      }
      octx.clip();

      const srcImg = kind === 'cliff' ? mtnImg : ravImg;
      if (srcImg) {
        const tileSz = kind === 'cliff' ? 420 : 380;
        const seamlessTile = getSeamlessTerrainTile(srcImg, tileSz);
        const pat = octx.createPattern(seamlessTile, 'repeat');
        if (pat) {
          const offX = -((seed * 37 + (kind === 'cliff' ? 19 : 83)) % tileSz);
          const offY = -((seed * 53 + (kind === 'cliff' ? 47 : 127)) % tileSz);
          octx.save();
          octx.translate(offX, offY);
          octx.fillStyle = pat;
          octx.fillRect(-offX, -offY, worldW, worldH);
          octx.restore();
        }
      } else if (kind === 'cliff') {
        const fallbackG = octx.createLinearGradient(0, 0, worldW, worldH);
        fallbackG.addColorStop(0, '#5a4d3c');
        fallbackG.addColorStop(0.5, '#3b3732');
        fallbackG.addColorStop(1, '#23262c');
        octx.fillStyle = fallbackG;
        octx.fillRect(0, 0, worldW, worldH);
      } else {
        const fallbackG = octx.createLinearGradient(0, 0, worldW, worldH);
        fallbackG.addColorStop(0, '#132a1e');
        fallbackG.addColorStop(0.5, '#193626');
        fallbackG.addColorStop(1, '#0e1f17');
        octx.fillStyle = fallbackG;
        octx.fillRect(0, 0, worldW, worldH);
      }

      // Subtle biome color harmonization wash (8-10% so photorealistic granite crags & alpine pines shine cleanly!)
      octx.fillStyle =
        kind === 'cliff'
          ? mapTheme === 'mountain_valley'
            ? 'rgba(72, 58, 44, 0.08)'
            : mapTheme === 'yangtze_river'
            ? 'rgba(34, 64, 58, 0.1)'
            : mapTheme === 'frontier_bastion'
            ? 'rgba(64, 54, 42, 0.1)'
            : 'rgba(84, 64, 38, 0.09)'
          : mapTheme === 'yangtze_river'
          ? 'rgba(18, 54, 42, 0.1)'
          : 'rgba(12, 26, 18, 0.08)';
      octx.fillRect(0, 0, worldW, worldH);
      octx.restore();
    } else {
      octx.save();
      for (const vc of group) {
        traceOrganicVoidCellPath(octx, game, vc.r, vc.c, seed, 1, kind === 'deep_sea');
        const x0 = vc.c === 0 ? 0 : GRID_X + vc.c * CELL_W;
        const y0 = vc.r === 0 ? 0 : GRID_Y + vc.r * CELL_H;
        const x1 = vc.c === gridCols - 1 ? worldW : GRID_X + (vc.c + 1) * CELL_W;
        const y1 = vc.r === gridRows - 1 ? worldH : GRID_Y + (vc.r + 1) * CELL_H;

        if (kind === 'deep_sea') {
          // Multi-depth bathymetry: coastal turquoise shallows (d<=1) -> Prussian sea teal (d=2) -> abyssal indigo-navy (d>=3)
          const d = shoreDist[vc.r]?.[vc.c] ?? 3;
          const sg = octx.createLinearGradient(x0, y0, x1, y1);
          if (d <= 1) {
            sg.addColorStop(0, '#1e788a');
            sg.addColorStop(0.5, '#145b74');
            sg.addColorStop(1, '#0d435d');
          } else if (d === 2) {
            sg.addColorStop(0, '#114a66');
            sg.addColorStop(0.55, '#0b334c');
            sg.addColorStop(1, '#082337');
          } else {
            sg.addColorStop(0, '#0a2437');
            sg.addColorStop(0.55, '#071b2d');
            sg.addColorStop(1, '#051320');
          }
          octx.fillStyle = sg;
          octx.fill();
        } else {
          const wg = octx.createLinearGradient(x0, y0, x1, y1);
          wg.addColorStop(0, '#071b2e');
          wg.addColorStop(0.45, '#0f3d58');
          wg.addColorStop(0.82, '#175a6e');
          wg.addColorStop(1, '#1e6e7c');
          octx.fillStyle = wg;
          octx.fill();
        }
      }
      octx.restore();
    }

    // PASS 3: Sculpted interior geographic details per cell
    for (const vc of group) {
      const { r, c } = vc;
      const x0 = c === 0 ? 0 : GRID_X + c * CELL_W;
      const x1 = c === gridCols - 1 ? worldW : GRID_X + (c + 1) * CELL_W;
      const y0 = r === 0 ? 0 : GRID_Y + r * CELL_H;
      const y1 = r === gridRows - 1 ? worldH : GRID_Y + (r + 1) * CELL_H;
      const cx = (x0 + x1) * 0.5;
      const cy = (y0 + y1) * 0.5;
      const cw = x1 - x0;
      const ch = y1 - y0;

      octx.save();
      traceOrganicVoidCellPath(octx, game, r, c, seed, 0, kind === 'deep_sea');
      octx.clip();

      if (kind === 'deep_sea') {
        const d = shoreDist[r]?.[c] ?? 3;
        const h1 = cellNoise(r, c, 79, seed);
        const h2 = cellNoise(r, c, 83, seed);

        // Soft bathymetric light sheen: turquoise sunlit shallow glow near shore vs deep ink drop-off offshore
        const bathy = octx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(cw, ch) * 0.72);
        if (d <= 1) {
          bathy.addColorStop(0, 'rgba(66, 188, 198, 0.28)');
          bathy.addColorStop(0.62, 'rgba(26, 114, 140, 0.14)');
          bathy.addColorStop(1, 'rgba(9, 44, 68, 0.18)');
        } else if (d === 2) {
          bathy.addColorStop(0, 'rgba(18, 86, 118, 0.24)');
          bathy.addColorStop(0.68, 'rgba(8, 36, 56, 0.2)');
          bathy.addColorStop(1, 'rgba(5, 20, 34, 0.34)');
        } else {
          bathy.addColorStop(0, 'rgba(10, 42, 64, 0.22)');
          bathy.addColorStop(0.65, 'rgba(6, 22, 36, 0.32)');
          bathy.addColorStop(1, 'rgba(5, 17, 30, 0.52)');
        }
        octx.fillStyle = bathy;
        octx.fillRect(x0 - 8, y0 - 8, cw + 16, ch + 16);

        // Seamless edge feather on outer world rim tiles toward abyssal viewport matte (#071a2b)
        const isPerimeter = r === 0 || r === gridRows - 1 || c === 0 || c === gridCols - 1;
        if (isPerimeter) {
          if (r === 0) {
            const fg = octx.createLinearGradient(0, y0, 0, y0 + ch * 0.65);
            fg.addColorStop(0, 'rgba(7, 25, 42, 0.76)');
            fg.addColorStop(1, 'rgba(7, 25, 42, 0)');
            octx.fillStyle = fg;
            octx.fillRect(x0 - 6, y0 - 6, cw + 12, ch * 0.68);
          }
          if (r === gridRows - 1) {
            const fg = octx.createLinearGradient(0, y1, 0, y1 - ch * 0.65);
            fg.addColorStop(0, 'rgba(6, 21, 35, 0.78)');
            fg.addColorStop(1, 'rgba(6, 21, 35, 0)');
            octx.fillStyle = fg;
            octx.fillRect(x0 - 6, y1 - ch * 0.68, cw + 12, ch * 0.72);
          }
          if (c === 0) {
            const fg = octx.createLinearGradient(x0, 0, x0 + cw * 0.65, 0);
            fg.addColorStop(0, 'rgba(7, 25, 42, 0.76)');
            fg.addColorStop(1, 'rgba(7, 25, 42, 0)');
            octx.fillStyle = fg;
            octx.fillRect(x0 - 6, y0 - 6, cw * 0.68, ch + 12);
          }
          if (c === gridCols - 1) {
            const fg = octx.createLinearGradient(x1, 0, x1 - cw * 0.65, 0);
            fg.addColorStop(0, 'rgba(6, 21, 35, 0.78)');
            fg.addColorStop(1, 'rgba(6, 21, 35, 0)');
            octx.fillStyle = fg;
            octx.fillRect(x1 - cw * 0.68, y0 - 6, cw * 0.72, ch + 12);
          }
        }

        // Traditional Chinese scalloped sea-wave cartography motifs (海水江崖纹) across open sea
        if (d >= 2 && (quality !== 'medium' || (r + c) % 2 === 0) && h1 > 0.34) {
          drawCartographicSeaWaveMotif(
            octx,
            cx + (h1 - 0.65) * 18,
            cy + (h2 - 0.5) * 14,
            0.82 + h2 * 0.28,
            h1
          );
        }

        // Occasional jagged basalt coastal shoal rock or rare offshore sea islet with windswept pine
        if (d >= 2 && h1 > 0.86) {
          drawCoastalSeaCrag(
            octx,
            cx + (h2 - 0.5) * 26,
            cy + (h1 - 0.92) * 20,
            h2,
            h1 > 0.92
          );
        } else if (d === 1 && h1 > 0.76) {
          drawCoastalSeaCrag(
            octx,
            cx + (h2 - 0.5) * 28,
            cy + (cellNoise(r, c, 89, seed) - 0.5) * 22,
            h2 * 0.65,
            false
          );
        }
      } else if (kind === 'deep_water') {
        // Richer emerald-teal -> deep ink-indigo bathymetric falloff + sunlit golden sky reflection streaks
        const dp = octx.createRadialGradient(cx, cy, 6, cx, cy, Math.max(cw, ch) * 0.68);
        dp.addColorStop(0, 'rgba(4, 18, 34, 0.68)');
        dp.addColorStop(0.58, 'rgba(11, 48, 70, 0.28)');
        dp.addColorStop(0.86, 'rgba(32, 118, 134, 0.18)');
        dp.addColorStop(1, 'rgba(72, 168, 178, 0.22)');
        octx.fillStyle = dp;
        octx.fillRect(x0 - 8, y0 - 8, cw + 16, ch + 16);

        // Layered pale-gold / turquoise specular sky reflection bands across deep bay
        if (quality !== 'medium') {
          const refl = octx.createLinearGradient(x0, y0, x1, y1);
          refl.addColorStop(0, 'rgba(246, 224, 174, 0.09)');
          refl.addColorStop(0.42, 'rgba(156, 226, 236, 0.05)');
          refl.addColorStop(1, 'rgba(10, 26, 44, 0)');
          octx.fillStyle = refl;
          octx.beginPath();
          octx.ellipse(cx - 6, cy - 4, cw * 0.44, ch * 0.22, -0.22, 0, Math.PI * 2);
          octx.fill();
        }

        // Occasional weathered river rock shoal or distant dark-timber moored war-skiff
        const h1 = cellNoise(r, c, 71, seed);
        if (h1 > 0.66) {
          drawTalusRockCluster(octx, cx + (h1 - 0.8) * 32, cy + (cellNoise(r, c, 73, seed) - 0.5) * 26, h1, false);
        } else if (h1 < 0.22 && (r === 0 || r === gridRows - 1)) {
          // Distant silhouetted moored ancient war-barge hull resting in deep bay
          octx.save();
          octx.translate(cx, cy + (r === 0 ? -8 : 10));
          octx.rotate((h1 - 0.11) * 1.4);
          octx.fillStyle = 'rgba(20, 14, 10, 0.72)';
          octx.beginPath();
          octx.moveTo(-22, 0);
          octx.quadraticCurveTo(0, -8, 22, 0);
          octx.quadraticCurveTo(0, 7, -22, 0);
          octx.closePath();
          octx.fill();
          octx.fillStyle = 'rgba(66, 46, 30, 0.72)';
          octx.fillRect(-9, -4, 18, 7);
          octx.restore();
        }
      } else if (kind === 'cliff') {
        // 3D Elevation Relief over the photorealistic seamless mountain range (`terrain_mountain_range`) — ZERO cartoon triangles!
        const cliffDepth = landDist[r]?.[c] ?? 1;

        // Soft foothill edge grounding along exposed playable borders so mountains rise organically from the plain
        if (cliffDepth <= 1) {
          const edgeShadow = 26;
          if (r > 0 && !isVoidCellAt(game, r - 1, c)) {
            const eg = octx.createLinearGradient(0, y0, 0, y0 + edgeShadow);
            eg.addColorStop(0, 'rgba(32, 26, 18, 0.42)');
            eg.addColorStop(1, 'rgba(32, 26, 18, 0)');
            octx.fillStyle = eg;
            octx.fillRect(x0 - 4, y0 - 4, cw + 8, edgeShadow + 6);
          }
          if (r < gridRows - 1 && !isVoidCellAt(game, r + 1, c)) {
            const eg = octx.createLinearGradient(0, y1, 0, y1 - edgeShadow);
            eg.addColorStop(0, 'rgba(14, 16, 22, 0.5)');
            eg.addColorStop(1, 'rgba(14, 16, 22, 0)');
            octx.fillStyle = eg;
            octx.fillRect(x0 - 4, y1 - edgeShadow - 2, cw + 8, edgeShadow + 6);
          }
          if (c > 0 && !isVoidCellAt(game, r, c - 1)) {
            const eg = octx.createLinearGradient(x0, 0, x0 + edgeShadow, 0);
            eg.addColorStop(0, 'rgba(38, 30, 22, 0.36)');
            eg.addColorStop(1, 'rgba(38, 30, 22, 0)');
            octx.fillStyle = eg;
            octx.fillRect(x0 - 4, y0 - 4, edgeShadow + 6, ch + 8);
          }
          if (c < gridCols - 1 && !isVoidCellAt(game, r, c + 1)) {
            const eg = octx.createLinearGradient(x1, 0, x1 - edgeShadow, 0);
            eg.addColorStop(0, 'rgba(12, 16, 24, 0.48)');
            eg.addColorStop(1, 'rgba(12, 16, 24, 0)');
            octx.fillStyle = eg;
            octx.fillRect(x1 - edgeShadow - 2, y0 - 4, edgeShadow + 6, ch + 8);
          }
        } else {
          // Deep towering inner mountain range (`d >= 2`): subtle sunlit NW crest lift + SE alpine depth shadow
          const relief = octx.createLinearGradient(x0, y0, x1, y1);
          const crestAlpha = Math.min(0.14, 0.06 + (cliffDepth - 2) * 0.04);
          relief.addColorStop(0, `rgba(255, 232, 184, ${crestAlpha})`);
          relief.addColorStop(0.5, 'rgba(20, 24, 30, 0)');
          relief.addColorStop(1, `rgba(10, 14, 22, ${Math.min(0.28, 0.14 + (cliffDepth - 2) * 0.05)})`);
          octx.fillStyle = relief;
          octx.fillRect(x0 - 4, y0 - 4, cw + 8, ch + 8);

          // Soft high-altitude Shan-Shui cloud veil clinging to deep alpine ridges
          if (quality !== 'medium' && cellNoise(r, c, 151, seed) > 0.45) {
            const mistG = octx.createRadialGradient(cx, cy + 8, 6, cx, cy + 8, cw * 0.7);
            mistG.addColorStop(0, 'rgba(228, 234, 240, 0.14)');
            mistG.addColorStop(0.6, 'rgba(210, 220, 230, 0.06)');
            mistG.addColorStop(1, 'rgba(200, 212, 224, 0)');
            octx.fillStyle = mistG;
            octx.fillRect(x0 - 4, y0 - 4, cw + 8, ch + 8);
          }
        }
      } else {
        // `ravine`: Deep ancient forest gorge shading over photorealistic `terrain_ravine_forest` — ZERO lollipop trees!
        const ravDepth = landDist[r]?.[c] ?? 1;
        const canopyDepth = octx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(cw, ch) * 0.72);
        canopyDepth.addColorStop(0, `rgba(6, 16, 12, ${ravDepth >= 2 ? 0.24 : 0.12})`);
        canopyDepth.addColorStop(1, 'rgba(4, 10, 8, 0.04)');
        octx.fillStyle = canopyDepth;
        octx.fillRect(x0 - 4, y0 - 4, cw + 8, ch + 8);

        if (quality !== 'medium' && ravDepth >= 2 && cellNoise(r, c, 173, seed) > 0.5) {
          const rMist = octx.createRadialGradient(cx, cy, 4, cx, cy, cw * 0.65);
          rMist.addColorStop(0, 'rgba(182, 224, 206, 0.1)');
          rMist.addColorStop(1, 'rgba(160, 210, 192, 0)');
          octx.fillStyle = rMist;
          octx.fillRect(x0 - 4, y0 - 4, cw + 8, ch + 8);
        }
      }

      octx.restore();
    }

    // PASS 4: Restrained realistic transition rim embellishments along every exposed playable <-> void border!
    for (const vc of group) {
      const { r, c } = vc;
      const x0 = GRID_X + c * CELL_W;
      const x1 = x0 + CELL_W;
      const y0 = GRID_Y + r * CELL_H;
      const y1 = y0 + CELL_H;

      const edges: Array<{ ex: number; ey: number; horiz: boolean; nr: number; nc: number }> = [];
      if (r > 0 && !isVoidCellAt(game, r - 1, c)) edges.push({ ex: x0, ey: y0, horiz: true, nr: r - 1, nc: c });
      if (r < gridRows - 1 && !isVoidCellAt(game, r + 1, c)) edges.push({ ex: x0, ey: y1, horiz: true, nr: r + 1, nc: c });
      if (c > 0 && !isVoidCellAt(game, r, c - 1)) edges.push({ ex: x0, ey: y0, horiz: false, nr: r, nc: c - 1 });
      if (c < gridCols - 1 && !isVoidCellAt(game, r, c + 1)) edges.push({ ex: x1, ey: y0, horiz: false, nr: r, nc: c + 1 });

      for (let ei = 0; ei < edges.length; ei++) {
        const edge = edges[ei];
        // Let deep_sea / deep_water bays merge smoothly into playable river mouths without shore rocks blocking the estuary!
        if ((kind === 'deep_water' || kind === 'deep_sea') && game.tiles[edge.nr]?.[edge.nc]?.terrain === 'water') {
          continue;
        }
        const count = kind === 'cliff' || kind === 'ravine' ? (quality === 'medium' ? 1 : 2) : quality === 'medium' ? 2 : 3;
        for (let k = 0; k < count; k++) {
          const frac = (k + 0.5) / count + (cellNoise(r, c, 400 + ei * 11 + k, seed) - 0.5) * 0.18;
          const jitter = (cellNoise(r, c, 450 + ei * 11 + k, seed) - 0.5) * 10;
          const px = edge.horiz ? edge.ex + frac * CELL_W : edge.ex + jitter;
          const py = edge.horiz ? edge.ey + jitter : edge.ey + frac * CELL_H;
          const sv = cellNoise(r, c, 500 + ei * 13 + k, seed);

          if (kind === 'deep_sea') {
            if (sv > 0.62) {
              drawCoastalSeaCrag(octx, px, py, sv * 0.72, sv > 0.9);
            } else if (sv > 0.34) {
              drawTalusRockCluster(octx, px, py, sv * 0.68, false);
            } else {
              drawReedTuft(octx, px, py, sv);
            }
          } else if (kind === 'deep_water') {
            if (mapTheme === 'yangtze_river' && sv > 0.78) {
              drawWeepingWillowOrBamboo(octx, px, py + 2, 0.7 + sv * 0.22, sv);
            } else if (sv > 0.42) {
              drawReedTuft(octx, px, py, sv);
            } else {
              drawTalusRockCluster(octx, px, py, sv * 0.7, false);
            }
          } else if (kind === 'ravine') {
            // Subtle mossy granite boulders & dark alpine pines only at forest edge (zero bright lollipop circles!)
            if (sv > 0.66) drawMiniaturePineTree(octx, px, py + 2, 0.68 + sv * 0.2, sv);
            else drawTalusRockCluster(octx, px, py, sv * 0.82, true);
          } else {
            // Realistic weathered granite talus boulders anchoring cliff-to-plain seams (ZERO cartoon lollipop trees!)
            drawTalusRockCluster(octx, px, py, 0.35 + sv * 0.65, sv > 0.62);
          }
        }
      }

      // Seamless Fortress Wall Flank Buttress in classic 5-row linear fortress modes (skipped on 2D RTS continents!)
      if (!rts2D && (c === 0 || c === gridCols - 1) && (r === 0 || r === gridRows - 1)) {
        const wallX = c === 0 ? PLAYER_CITADEL_X - 4 : game.enemyFortressX + 4;
        const seamY = r === 0 ? y1 - 2 : y0 + 2;
        for (let b = 0; b < 3; b++) {
          const bx = wallX + (c === 0 ? -b * 18 : b * 18);
          const by = seamY + (r === 0 ? -b * 4 : b * 4);
          const bv = cellNoise(r, c, 560 + b, seed);
          if (kind === 'deep_water') {
            drawReedTuft(octx, bx, by, bv);
          } else if (kind === 'ravine') {
            drawMiniaturePineTree(octx, bx, by, 0.85, bv);
          } else {
            drawTalusRockCluster(octx, bx, by, 0.6 + bv * 0.4, false);
          }
        }
      }
    }
  }

  evictCanvasCache(carvedVoidCache, quality === 'medium' ? 2 : 3);
  carvedVoidCache.set(key, off);
  return off;
}

/**
 * Draws the seamless organic carved void terrain (cached static base + live water currents & mist wisps).
 */
function drawCarvedVoidTerrain(
  ctx: CanvasRenderingContext2D,
  game: GameEngine,
  time: number,
  quality: EffectiveRenderQuality = 'ultra'
): void {
  const staticLayer = getCarvedVoidCanvas(game, quality);
  if (!staticLayer) return;

  const { rMin, rMax, cMin, cMax, visX, visY, visW, visH } = getVisibleGridBounds(game, 1);

  // 1. Blit ONLY visible viewport slice of pre-baked carved mountains, deep bays & pine gorges (locked 60 FPS on 16x28!)
  if (visW > 0 && visH > 0) {
    ctx.drawImage(staticLayer, visX, visY, visW, visH, visX, visY, visW, visH);
  }

  const gridRows = getGridRows(game);
  const gridCols = game.gridCols;
  const devMap = getActiveDevMap(game);
  const seed = devMap?.seed ?? 7731;
  const currentCount = quality === 'medium' ? 1 : quality === 'high' ? 2 : 3;

  // 2. Live animated accents (viewport-culled): deep-water river currents + shoreline foam surf + drifting valley mist
  ctx.save();
  for (let r = rMin; r <= rMax; r++) {
    for (let c = cMin; c <= cMax; c++) {
      if (!isVoidCellAt(game, r, c)) continue;
      const kind = getVoidKindAt(game, r, c);
      const x = GRID_X + c * CELL_W;
      const y = GRID_Y + r * CELL_H;

      if (kind === 'deep_sea' || kind === 'deep_water') {
        const isOcean = kind === 'deep_sea';
        // Rolling open-ocean swells (deep_sea) or flowing Yangtze/Yellow River deep current lines (deep_water)
        ctx.strokeStyle = isOcean ? 'rgba(164, 228, 248, 0.24)' : 'rgba(156, 224, 240, 0.26)';
        ctx.lineWidth = isOcean ? 1.65 : 1.55;
        ctx.lineCap = 'round';
        const swellCount = isOcean ? Math.max(1, currentCount - 1) : currentCount;
        for (let k = 0; k < swellCount; k++) {
          const sy = y + 16 + ((k * 34 + c * 13) % (CELL_H - 28));
          const drift = ((time * (isOcean ? 11.5 : 14) + k * 37 + r * 23) % (CELL_W - 22));
          const sx = x + 6 + drift * 0.55;
          const len = (isOcean ? 32 : 26) + (k % 2) * 14;
          const wave = Math.sin(time * (isOcean ? 1.85 : 2.2) + k + r * 0.9 + c * 0.7) * (isOcean ? 3.8 : 3.2);
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(sx + len * 0.5, sy + wave, sx + len, sy);
          ctx.stroke();
        }

        // Crisp curling double-arc white foaming surf & lapping turquoise wave crests along exposed dry coastlines (N/S/W/E!)
        const surfA = (isOcean ? 0.44 : 0.34) + 0.22 * Math.sin(time * (isOcean ? 2.2 : 2.6) + r * 1.3 + c * 0.9);
        const swell = Math.sin(time * (isOcean ? 2.0 : 2.4) + r + c) * (isOcean ? 3.2 : 2.6);
        const drawFoamArc = (x1: number, y1: number, cxp: number, cyp: number, x2: number, y2: number, nx: number, ny: number) => {
          ctx.strokeStyle = `rgba(238, 252, 255, ${surfA})`;
          ctx.lineWidth = isOcean ? 2.2 : 1.85;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.quadraticCurveTo(cxp, cyp, x2, y2);
          ctx.stroke();
          if (quality !== 'medium') {
            ctx.strokeStyle = `rgba(176, 236, 248, ${surfA * 0.6})`;
            ctx.lineWidth = isOcean ? 1.35 : 1.1;
            ctx.beginPath();
            ctx.moveTo(x1 + nx * 4.5, y1 + ny * 4.5);
            ctx.quadraticCurveTo(cxp + nx * 5.8, cyp + ny * 5.8, x2 + nx * 4.5, y2 + ny * 4.5);
            ctx.stroke();
          }
        };
        if (r < gridRows - 1 && !isVoidCellAt(game, r + 1, c) && game.tiles[r + 1]?.[c]?.terrain !== 'water') {
          drawFoamArc(x + 8, y + CELL_H - 3 + swell * 0.4, x + CELL_W * 0.5, y + CELL_H + 1 + swell, x + CELL_W - 8, y + CELL_H - 3 + swell * 0.4, 0, -1);
        }
        if (r > 0 && !isVoidCellAt(game, r - 1, c) && game.tiles[r - 1]?.[c]?.terrain !== 'water') {
          drawFoamArc(x + 8, y + 3 - swell * 0.4, x + CELL_W * 0.5, y - 1 - swell, x + CELL_W - 8, y + 3 - swell * 0.4, 0, 1);
        }
        if (c < gridCols - 1 && !isVoidCellAt(game, r, c + 1) && game.tiles[r]?.[c + 1]?.terrain !== 'water') {
          drawFoamArc(x + CELL_W - 3 + swell * 0.35, y + 8, x + CELL_W + 1 + swell, y + CELL_H * 0.5, x + CELL_W - 3 + swell * 0.35, y + CELL_H - 8, -1, 0);
        }
        if (c > 0 && !isVoidCellAt(game, r, c - 1) && game.tiles[r]?.[c - 1]?.terrain !== 'water') {
          drawFoamArc(x + 3 - swell * 0.35, y + 8, x - 1 - swell, y + CELL_H * 0.5, x + 3 - swell * 0.35, y + CELL_H - 8, 1, 0);
        }

        // Subtle drifting sea mist over offshore deep_sea tiles (quality-scaled, pure radial gradient)
        if (isOcean && quality !== 'medium') {
          const hm = cellNoise(r, c, 647, seed);
          if (hm > 0.62) {
            const driftX = Math.sin(time * 0.34 + r * 1.4 + c * 0.9) * 26;
            const driftY = Math.cos(time * 0.25 + r * 0.9 + c * 1.1) * 7;
            const mx = x + CELL_W * 0.5 + driftX;
            const my = y + CELL_H * 0.5 + driftY;
            const mAlpha = (0.075 + 0.04 * Math.sin(time * 0.72 + c * 0.8 + r)) * (quality === 'high' ? 0.72 : 1);
            const mg = ctx.createRadialGradient(mx, my, 4, mx, my, CELL_W * 0.78);
            mg.addColorStop(0, `rgba(188, 228, 244, ${mAlpha})`);
            mg.addColorStop(0.6, `rgba(128, 186, 214, ${mAlpha * 0.42})`);
            mg.addColorStop(1, 'rgba(92, 152, 184, 0)');
            ctx.fillStyle = mg;
            ctx.beginPath();
            ctx.ellipse(mx, my, CELL_W * 0.78, CELL_H * 0.38, -0.08, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (quality !== 'medium') {
        // Layered drifting Shan-Shui valley mist plumes floating gracefully across cliff peaks & deep ravines
        const h = cellNoise(r, c, 611, seed);
        if (h > 0.32) {
          const driftX = Math.sin(time * 0.42 + r * 1.9 + c * 0.7) * 24;
          const driftY = Math.cos(time * 0.3 + r * 0.8 + c * 1.3) * 6;
          const mx = x + CELL_W * 0.5 + driftX;
          const my = y + CELL_H * (0.44 + (h - 0.5) * 0.32) + driftY;
          const mAlpha = (0.11 + 0.065 * Math.sin(time * 0.85 + c)) * (quality === 'high' ? 0.72 : 1);
          const mg = ctx.createRadialGradient(mx, my, 4, mx, my, CELL_W * 0.68);
          if (kind === 'ravine') {
            mg.addColorStop(0, `rgba(196, 232, 218, ${mAlpha})`);
            mg.addColorStop(0.6, `rgba(164, 212, 196, ${mAlpha * 0.45})`);
            mg.addColorStop(1, 'rgba(150, 204, 184, 0)');
          } else {
            mg.addColorStop(0, `rgba(246, 238, 224, ${mAlpha})`);
            mg.addColorStop(0.6, `rgba(218, 224, 234, ${mAlpha * 0.42})`);
            mg.addColorStop(1, 'rgba(206, 216, 228, 0)');
          }
          ctx.fillStyle = mg;
          ctx.beginPath();
          ctx.ellipse(mx, my, CELL_W * 0.68, CELL_H * 0.32, -0.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  ctx.restore();
}

/**
 * Traces a smooth quadratic midpoint spline through world points for winding historical military roads.
 */
function traceSmoothRoadSpline(ctx: CanvasRenderingContext2D, pts: Array<{ x: number; y: number }>): void {
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  if (pts.length === 2) {
    ctx.lineTo(pts[1].x, pts[1].y);
    return;
  }
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) * 0.5;
    const my = (pts[i].y + pts[i + 1].y) * 0.5;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.x, last.y);
}

/**
 * Renders a 2.5D weathered timber-and-stone arched bridge spanning a water crossing with
 * reflected piers, wooden planks, carved guardrails, and flickering red-lacquer lantern posts.
 */
function drawHistoricalBridge25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  seed: number,
  colorblindMode: boolean
): void {
  const bx0 = x - 8;
  const bx1 = x + CELL_W + 8;
  const bw = bx1 - bx0;
  const cy = y + CELL_H * 0.52;
  const deckH = 44;
  const topY = cy - deckH * 0.5;
  const botY = cy + deckH * 0.5;

  ctx.save();

  // 1. Dark reflected stone piers & subtle bridge shadow shimmering on the river below
  const waveOff = Math.sin(time * 2.8 + seed) * 2.0;
  ctx.fillStyle = 'rgba(8, 22, 30, 0.44)';
  ctx.beginPath();
  ctx.ellipse(x + CELL_W * 0.5, botY + 11 + waveOff * 0.3, bw * 0.46, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Carved masonry bridge piers dipping into river water
  for (const px of [bx0 + 18, x + CELL_W * 0.5, bx1 - 18]) {
    ctx.fillStyle = '#4e473e';
    ctx.fillRect(px - 6, botY - 2, 12, 13);
    ctx.fillStyle = 'rgba(18, 36, 46, 0.52)';
    ctx.fillRect(px - 5, botY + 9, 10, 6);
    // Water ripple hugging pier base
    ctx.strokeStyle = 'rgba(206, 244, 255, 0.48)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(px, botY + 10, 9.5 + waveOff * 0.3, 3.2, 0, 0, Math.PI);
    ctx.stroke();
  }

  // 2. Sculpted stone bridgehead abutments anchored firmly into both banks
  for (const ax of [bx0 - 3, bx1 - 9]) {
    const abGrad = ctx.createLinearGradient(ax, topY, ax + 12, botY);
    abGrad.addColorStop(0, '#968b7a');
    abGrad.addColorStop(0.55, '#6b6254');
    abGrad.addColorStop(1, '#443d34');
    ctx.fillStyle = abGrad;
    ctx.beginPath();
    ctx.roundRect(ax, topY - 4, 12, deckH + 8, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(30, 24, 18, 0.72)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // 3. Arched timber-plank bridge deck (`木板拱桥面`)
  const deckGrad = ctx.createLinearGradient(bx0, topY, bx0, botY);
  deckGrad.addColorStop(0, '#a37749');
  deckGrad.addColorStop(0.45, '#8a6037');
  deckGrad.addColorStop(1, '#5e3e20');
  ctx.fillStyle = deckGrad;
  ctx.beginPath();
  ctx.moveTo(bx0, topY + 2);
  ctx.quadraticCurveTo(x + CELL_W * 0.5, topY - 4, bx1, topY + 2);
  ctx.lineTo(bx1, botY + 2);
  ctx.quadraticCurveTo(x + CELL_W * 0.5, botY - 4, bx0, botY + 2);
  ctx.closePath();
  ctx.fill();

  // Individual weathered timber plank seams across bridge span
  ctx.strokeStyle = 'rgba(38, 24, 12, 0.52)';
  ctx.lineWidth = 1.0;
  const planks = 11;
  for (let i = 1; i < planks; i++) {
    const frac = i / planks;
    const px = bx0 + bw * frac;
    const archLift = Math.sin(frac * Math.PI) * 3.5;
    ctx.beginPath();
    ctx.moveTo(px, topY + 2 - archLift);
    ctx.lineTo(px, botY + 2 - archLift);
    ctx.stroke();
  }

  // Subtle worn wheel-track patina along deck center
  ctx.strokeStyle = 'rgba(224, 194, 144, 0.24)';
  ctx.lineWidth = 2.2;
  for (const dy of [-7, 7]) {
    ctx.beginPath();
    ctx.moveTo(bx0 + 4, cy + dy);
    ctx.quadraticCurveTo(x + CELL_W * 0.5, cy + dy - 3.5, bx1 - 4, cy + dy);
    ctx.stroke();
  }

  // 4. Carved wooden guardrails & balusters on top and bottom deck edges
  for (const isTop of [true, false]) {
    const baseY = isTop ? topY : botY;
    // Vertical rail posts
    ctx.fillStyle = '#4c2f17';
    for (let i = 0; i <= 4; i++) {
      const frac = i / 4;
      const px = bx0 + 6 + (bw - 12) * frac;
      const lift = Math.sin(frac * Math.PI) * 3.5;
      ctx.fillRect(px - 1.6, baseY - 6 - lift, 3.2, 8);
    }
    // Curved top handrail beam with sunlit edge
    ctx.strokeStyle = '#3f2511';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(bx0 + 4, baseY - 5);
    ctx.quadraticCurveTo(x + CELL_W * 0.5, baseY - 10, bx1 - 4, baseY - 5);
    ctx.stroke();

    ctx.strokeStyle = '#c4965a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(bx0 + 4, baseY - 6.2);
    ctx.quadraticCurveTo(x + CELL_W * 0.5, baseY - 11.2, bx1 - 4, baseY - 6.2);
    ctx.stroke();
  }

  // 5. Four tiny red-lacquer lantern posts at the bridgeheads with warm flickering glow!
  const lanternPulse = 0.72 + 0.28 * Math.sin(time * 7.4 + seed);
  const corners = [
    { lx: bx0 + 5, ly: topY - 8 },
    { lx: bx1 - 5, ly: topY - 8 },
    { lx: bx0 + 5, ly: botY - 8 },
    { lx: bx1 - 5, ly: botY - 8 }
  ];
  for (const pt of corners) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const lg = ctx.createRadialGradient(pt.lx, pt.ly, 1, pt.lx, pt.ly, 10);
    lg.addColorStop(0, `rgba(255, 214, 118, ${0.58 * lanternPulse})`);
    lg.addColorStop(1, 'rgba(255, 132, 36, 0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(pt.lx, pt.ly, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = colorblindMode ? '#ffd43b' : '#d62e2e';
    ctx.strokeStyle = '#f5d27a';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(pt.lx, pt.ly, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Renders winding Three Kingdoms historical military roads (`古驰道`) and 2.5D stone-timber bridges
 * over water crossings in Development Mode.
 */
function drawHistoricalRoadsAndBridges(
  ctx: CanvasRenderingContext2D,
  game: GameEngine,
  time: number,
  quality: EffectiveRenderQuality = 'ultra',
  colorblindMode = false
): void {
  const devMap = getActiveDevMap(game);
  const seed = devMap?.seed ?? 7731;
  const gridRows = getGridRows(game);
  const rts2D = isRts2D(game);

  // 1. Winding Military Roads (`activeDevMap.roads`)
  if (devMap && devMap.roads.length > 0) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const drawRoadPolyline = (road: MapRoadSegment, rIdx: number) => {
      if (road.points.length < 2) return;
      const pts: Array<{ x: number; y: number }> = [];
      const first = road.points[0];
      const firstC = game.cellCenter(first.row, first.col);
      // In classic 5-row mode, connect smoothly out of western citadel gate; in 2D RTS start directly at anchor
      if (!rts2D) {
        pts.push({ x: Math.max(PLAYER_CITADEL_X + 6, firstC.x - CELL_W * 0.45), y: firstC.y });
      }

      for (let i = 0; i < road.points.length; i++) {
        const p = road.points[i];
        const center = game.cellCenter(p.row, p.col);
        const tile = game.tiles[p.row]?.[p.col];
        // Keep road dead-center across bridges & 2D base endpoints; add organic hand-surveyed curve sway on open earth
        const isBridge = Boolean(tile?.hasBridge);
        const isEndpoint = rts2D && (i === 0 || i === road.points.length - 1);
        const swayY = isBridge || isEndpoint ? 0 : (cellNoise(p.row, p.col, 701 + rIdx * 17, seed) - 0.5) * 14;
        const swayX = rts2D && !isBridge && !isEndpoint ? (cellNoise(p.row, p.col, 733 + rIdx * 19, seed) - 0.5) * 12 : 0;
        pts.push({ x: center.x + swayX, y: center.y + swayY });
      }

      const last = road.points[road.points.length - 1];
      const lastC = game.cellCenter(last.row, last.col);
      // In classic 5-row mode, connect smoothly into eastern fortress gate
      if (!rts2D) {
        pts.push({ x: Math.min(game.enemyFortressX - 6, lastC.x + CELL_W * 0.45), y: lastC.y });
      }

      const baseW = road.isPrimary ? 26 : 19;

      // Layer A: Outer soft weathered dust verge
      traceSmoothRoadSpline(ctx, pts);
      ctx.strokeStyle = 'rgba(92, 72, 46, 0.28)';
      ctx.lineWidth = baseW + 10;
      ctx.stroke();

      // Layer B: Warm tamped-loess military roadbed
      traceSmoothRoadSpline(ctx, pts);
      ctx.strokeStyle = 'rgba(174, 144, 98, 0.44)';
      ctx.lineWidth = baseW;
      ctx.stroke();

      // Layer C: Sunlit packed center crown
      traceSmoothRoadSpline(ctx, pts);
      ctx.strokeStyle = 'rgba(214, 186, 138, 0.24)';
      ctx.lineWidth = baseW * 0.48;
      ctx.stroke();

      // Layer D: Subtle twin chariot wheel ruts (`车辙印`)
      if (quality !== 'medium') {
        ctx.strokeStyle = 'rgba(78, 58, 34, 0.26)';
        ctx.lineWidth = 1.25;
        ctx.setLineDash([12, 8]);
        for (const rutDy of [-4.5, 4.5]) {
          traceSmoothRoadSpline(
            ctx,
            pts.map((pt) => ({ x: pt.x, y: pt.y + rutDy }))
          );
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }

      // Layer E: Occasional weathered stone roadside milestones (`里碑`) on primary road bends
      if (road.isPrimary && quality !== 'medium') {
        for (let i = 3; i < pts.length - 3; i += 5) {
          const mp = pts[i];
          ctx.fillStyle = 'rgba(16, 12, 8, 0.42)';
          ctx.beginPath();
          ctx.ellipse(mp.x + 1, mp.y - baseW * 0.62 + 2, 4, 2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#9c917f';
          ctx.strokeStyle = '#3d342a';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.roundRect(mp.x - 2.4, mp.y - baseW * 0.62 - 6.5, 4.8, 7.5, 1.5);
          ctx.fill();
          ctx.stroke();
        }
      }
    };

    // Draw secondary trails first, then primary imperial military highway on top
    for (let i = 0; i < devMap.roads.length; i++) {
      if (!devMap.roads[i].isPrimary) drawRoadPolyline(devMap.roads[i], i);
    }
    for (let i = 0; i < devMap.roads.length; i++) {
      if (devMap.roads[i].isPrimary) drawRoadPolyline(devMap.roads[i], i);
    }
    ctx.restore();
  }

  // 2. 2.5D Timber-and-Stone Arched Bridges over water crossings (skip cells owned by live BridgeInstance!)
  const liveBridgeCells = getLiveBridgeCellSet(game);
  const bridgeSeen = new Set<string>();
  const bridgeCells: Array<{ row: number; col: number }> = [];
  if (devMap?.bridges) {
    for (const b of devMap.bridges) {
      const k = `${b.row}:${b.col}`;
      if (liveBridgeCells?.has(k)) continue;
      if (!bridgeSeen.has(k)) {
        bridgeSeen.add(k);
        bridgeCells.push(b);
      }
    }
  }
  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < game.gridCols; c++) {
      const tile = game.tiles[r]?.[c];
      if (tile?.hasBridge) {
        const k = `${r}:${c}`;
        if (liveBridgeCells?.has(k)) continue;
        if (!bridgeSeen.has(k)) {
          bridgeSeen.add(k);
          bridgeCells.push({ row: r, col: c });
        }
      }
    }
  }

  for (const b of bridgeCells) {
    const x = GRID_X + b.col * CELL_W;
    const y = GRID_Y + b.row * CELL_H;
    drawHistoricalBridge25D(ctx, x, y, time, seed + b.row * 31 + b.col * 17, colorblindMode);
  }
}

/**
 * Renders classical Chinese / English war-map cartographic landmark calligraphy plaques (`剑门险隘`, `白马古渡`, etc.)
 * directly on the battlefield landscape — strictly Fog-of-War gated (`fog > 0`) and positioned cleanly under entities.
 */
function drawCartographicLandmarks(
  ctx: CanvasRenderingContext2D,
  game: GameEngine,
  _time: number,
  colorblindMode = false
): void {
  const devMap = getActiveDevMap(game);
  if (!devMap || devMap.landmarks.length === 0) return;

  const fogActive = game.isFogActive();
  const isEn = getLocale() === 'en-US';
  const sealGlyph = (kind: MapLandmark['kind']): string => {
    switch (kind) {
      case 'pass':
        return '隘';
      case 'ford':
        return '渡';
      case 'peak':
        return '峰';
      case 'basin':
        return '谷';
      default:
        return '营';
    }
  };

  const gridRows = getGridRows(game);
  ctx.save();
  for (const lm of devMap.landmarks) {
    if (lm.row < 0 || lm.row >= gridRows || lm.col < 0 || lm.col >= game.gridCols) continue;
    // Strictly hide landmarks shrouded in unexplored Fog of War (`fog === 0`)!
    if (fogActive && game.getFogAtCell(lm.row, lm.col) <= 0) continue;

    const center = game.cellCenter(lm.row, lm.col);
    const label = isEn ? lm.nameEn : lm.nameZh;
    const px = center.x;
    // Anchor gently near bottom of cell so it stays completely clear of overhead Hero/Unit HP bars!
    const py = GRID_Y + (lm.row + 1) * CELL_H - 13;

    ctx.font = isEn
      ? 'bold 10px "Georgia", "Times New Roman", serif'
      : 'bold 11px "KaiTi", "STKaiti", "Microsoft YaHei", serif';
    const textW = ctx.measureText(label).width;
    const stampW = 13;
    const padX = 6;
    const boxW = stampW + textW + padX * 2 + 4;
    const boxH = 18;
    const bx = px - boxW * 0.5;
    const by = py - boxH * 0.5;

    // Soft ink drop-shadow halo for readability over pine ravines, deep water, or sunlit soil
    ctx.fillStyle = 'rgba(14, 10, 6, 0.42)';
    ctx.beginPath();
    ctx.roundRect(bx + 1.5, by + 2, boxW, boxH, 3.5);
    ctx.fill();

    // Semi-translucent rice-paper parchment cartographic cartouche
    ctx.fillStyle = 'rgba(245, 234, 206, 0.82)';
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 3);
    ctx.fill();

    // Vermilion seal outer border (or deep azure-gold in colorblind mode)
    const sealColor = colorblindMode ? '#0369a1' : '#a82620';
    ctx.strokeStyle = sealColor;
    ctx.lineWidth = 1.15;
    ctx.stroke();

    // Tiny square vermilion chop stamp on left edge (`隘`/`渡`/`峰`/`谷`/`营`)
    const sx = bx + 3.5;
    const sy = by + 3;
    ctx.fillStyle = sealColor;
    ctx.beginPath();
    ctx.roundRect(sx, sy, 12, 12, 1.5);
    ctx.fill();

    ctx.font = 'bold 8.5px "KaiTi", "STKaiti", "Microsoft YaHei", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff5dc';
    ctx.fillText(sealGlyph(lm.kind), sx + 6, sy + 6.4);

    // Crisp classical dark-ink landmark calligraphy label
    ctx.font = isEn
      ? 'bold 10px "Georgia", "Times New Roman", serif'
      : 'bold 11px "KaiTi", "STKaiti", "Microsoft YaHei", serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#24160e';
    ctx.fillText(label, sx + 15.5, py + 0.6);
  }
  ctx.textBaseline = 'alphabetic';
  ctx.restore();
}

function drawFortressOverlays(
  ctx: CanvasRenderingContext2D,
  game: GameEngine,
  time: number,
  quality: EffectiveRenderQuality = 'ultra',
  colorblindMode = false
): void {
  const worldW = game.worldW;
  const enemyFortressX = game.enemyFortressX;

  // Subtle flickering warm firelight on Left Han Citadel & Right Enemy Camp braziers
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const flicker = 0.28 + 0.1 * Math.sin(time * 13);

  const braziers = [
    { x: 158, y: 120, color: `rgba(255, 160, 50, ${flicker})` },
    { x: 158, y: 440, color: `rgba(255, 160, 50, ${flicker})` },
    { x: enemyFortressX + 62, y: 205, color: `rgba(255, 95, 35, ${flicker * 1.25})` },
    { x: enemyFortressX + 62, y: 345, color: `rgba(255, 95, 35, ${flicker * 1.25})` }
  ];
  for (const bz of braziers) {
    const g = ctx.createRadialGradient(bz.x, bz.y, 2, bz.x, bz.y, 44);
    g.addColorStop(0, bz.color);
    g.addColorStop(1, 'rgba(255, 80, 10, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bz.x, bz.y, 44, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Left Han Citadel Plaque (compact sculpted bronze badge at bottom-left edge)
  ctx.save();
  const lpX = 12;
  const lpY = STAGE_H - 72;
  const lpW = PLAYER_CITADEL_X - 24;
  ctx.fillStyle = 'rgba(18, 12, 8, 0.84)';
  ctx.strokeStyle = colorblindMode ? '#38bdf8' : game.techLevel === 3 ? '#ffd166' : '#a87d3e';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(lpX, lpY, lpW, 56, 7);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = colorblindMode ? '#bae6fd' : '#ffd166';
  ctx.font = 'bold 13px "Microsoft YaHei", serif';
  ctx.fillText(`汉军主营 · T${game.techLevel}`, lpX + lpW / 2, lpY + 19);

  // Own HP bar (Sky-Cyan in colorblind mode)
  ctx.fillStyle = 'rgba(0,0,0,0.8)';
  ctx.fillRect(lpX + 10, lpY + 27, lpW - 20, 9);
  ctx.fillStyle = colorblindMode ? '#38bdf8' : '#4ad67f';
  ctx.fillRect(lpX + 10, lpY + 27, (lpW - 20) * Math.max(0, game.ownHp / game.ownMaxHp), 9);

  ctx.fillStyle = '#f5e7cc';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText(`${Math.round(game.ownHp)} / ${game.ownMaxHp}`, lpX + lpW / 2, lpY + 49);

  // Right Enemy Fortress Plaque (Vivid Orange-Amber with crisp dark outline in colorblind mode)
  const rpX = enemyFortressX + 14;
  const rpY = STAGE_H - 72;
  const rpW = worldW - rpX - 12;
  ctx.fillStyle = 'rgba(24, 10, 12, 0.88)';
  ctx.strokeStyle = colorblindMode ? '#ff8c1a' : '#c9404b';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(rpX, rpY, rpW, 56, 7);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = colorblindMode ? '#ffbe6b' : '#ff858d';
  ctx.font = 'bold 13px "Microsoft YaHei", serif';
  ctx.fillText('敌军大营', rpX + rpW / 2, rpY + 19);

  ctx.fillStyle = 'rgba(0,0,0,0.84)';
  ctx.fillRect(rpX + 10, rpY + 27, rpW - 20, 9);
  ctx.fillStyle = colorblindMode ? '#ff8c1a' : '#f04754';
  ctx.fillRect(
    rpX + 10,
    rpY + 27,
    (rpW - 20) * Math.max(0, game.enemyFortressHp / game.enemyFortressMaxHp),
    9
  );
  if (colorblindMode) {
    ctx.strokeStyle = '#120804';
    ctx.lineWidth = 1;
    ctx.strokeRect(rpX + 10, rpY + 27, rpW - 20, 9);
  }
  ctx.fillStyle = '#ffe5e7';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText(`${Math.round(game.enemyFortressHp)} / ${game.enemyFortressMaxHp}`, rpX + rpW / 2, rpY + 49);

  // v3.8.0 Classic Campaign Boss-Gate 20% Fortress Lock Barrier & Emblem (`🛡 敌营锁血 20% · 须先斩【Boss】`)
  const bossLockView = game as unknown as {
    isEnemyFortressBossLocked?: () => boolean;
    getEnemyFortressBossLockName?: () => string;
  };
  const bossGateLocked =
    typeof bossLockView.isEnemyFortressBossLocked === 'function' &&
    Boolean(bossLockView.isEnemyFortressBossLocked());

  if (bossGateLocked) {
    // Crisp golden 20% floor-lock notch directly on the Enemy Fortress HP bar
    const notchX = rpX + 10 + (rpW - 20) * 0.2;
    ctx.strokeStyle = '#ffd978';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(notchX, rpY + 25);
    ctx.lineTo(notchX, rpY + 38);
    ctx.stroke();

    // Bronze-crimson protective barrier shimmer & imperial seal emblem across Eastern Fortress gate
    if (!game.isEnemyFortressShielded()) {
      ctx.save();
      const isEn = getLocale() === 'en-US';
      const rawBossName =
        typeof bossLockView.getEnemyFortressBossLockName === 'function'
          ? (bossLockView.getEnemyFortressBossLockName() || '').trim()
          : '';
      const bossName = rawBossName || (isEn ? 'Stage Boss' : '守关主将');
      const lockPulse = 0.62 + 0.38 * Math.sin(time * 4.6);

      // 1. Luminous bronze-crimson vertical gate curtain shimmer (zero ctx.filter)
      const gateTop = GRID_Y;
      const gateH = ROWS * CELL_H;
      const gateGrad = ctx.createLinearGradient(enemyFortressX - 20, 0, enemyFortressX + 26, 0);
      gateGrad.addColorStop(0, 'rgba(184, 42, 34, 0)');
      gateGrad.addColorStop(
        0.46,
        colorblindMode
          ? `rgba(245, 148, 38, ${0.32 * lockPulse})`
          : `rgba(218, 58, 46, ${0.34 * lockPulse})`
      );
      gateGrad.addColorStop(0.76, `rgba(242, 186, 84, ${0.26 * lockPulse})`);
      gateGrad.addColorStop(1, 'rgba(160, 42, 24, 0.06)');
      ctx.fillStyle = gateGrad;
      ctx.fillRect(enemyFortressX - 20, gateTop, 46, gateH);

      // 2. Animated marching bronze-gold seal line & 5 lane barrier studs
      ctx.strokeStyle = colorblindMode
        ? `rgba(255, 198, 92, ${0.58 + 0.34 * lockPulse})`
        : `rgba(246, 186, 92, ${0.56 + 0.34 * lockPulse})`;
      ctx.lineWidth = 2.4;
      ctx.setLineDash([10, 6]);
      ctx.lineDashOffset = -time * 22;
      ctx.beginPath();
      ctx.moveTo(enemyFortressX - 4, gateTop + 6);
      ctx.lineTo(enemyFortressX - 4, gateTop + gateH - 6);
      ctx.stroke();
      ctx.setLineDash([]);

      for (let r = 0; r < ROWS; r++) {
        const sy = GRID_Y + (r + 0.5) * CELL_H;
        ctx.fillStyle = colorblindMode ? '#ffd43b' : '#f4c56a';
        ctx.strokeStyle = '#5a1612';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(enemyFortressX - 4, sy - 4.5);
        ctx.lineTo(enemyFortressX + 0.5, sy);
        ctx.lineTo(enemyFortressX - 4, sy + 4.5);
        ctx.lineTo(enemyFortressX - 8.5, sy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // 3. Sculpted Bronze-Crimson Imperial Gate Seal Medallion at fortress center
      const sealX = enemyFortressX + 12;
      const sealY = gateTop + gateH * 0.5;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const mg = ctx.createRadialGradient(sealX, sealY, 4, sealX, sealY, 28);
      mg.addColorStop(0, `rgba(255, 222, 128, ${0.42 * lockPulse})`);
      mg.addColorStop(0.55, `rgba(218, 68, 44, ${0.26 * lockPulse})`);
      mg.addColorStop(1, 'rgba(180, 32, 24, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(sealX, sealY, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = 'rgba(46, 14, 12, 0.92)';
      ctx.strokeStyle = '#f2c66d';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(sealX, sealY, 15.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = colorblindMode ? '#ff922b' : '#d63e3e';
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.arc(sealX, sealY, 12, 0, Math.PI * 2);
      ctx.stroke();

      ctx.font = 'bold 13px "Segoe UI Emoji", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffe8a8';
      ctx.fillText('🛡', sealX, sealY + 0.8);

      // 4. Crisp Bronze-Crimson Boss-Gate Lock Plaque right above Eastern Fortress gate
      const lockText = isEn
        ? `🛡 Locked 20% · Slay [${bossName}]`
        : `🛡 敌营锁血 20% · 须先斩【${bossName}】`;
      ctx.font = 'bold 11.5px "Microsoft YaHei", sans-serif';
      const measuredW = ctx.measureText(lockText).width;
      const boxW = Math.max(168, Math.min(266, measuredW + 22));
      const boxH = 28;
      const boxX = Math.max(enemyFortressX - 96, Math.min(enemyFortressX + 8, worldW - boxW - 10));
      const boxY = 64;

      const bgGrad = ctx.createLinearGradient(boxX, boxY, boxX, boxY + boxH);
      bgGrad.addColorStop(0, 'rgba(56, 16, 14, 0.94)');
      bgGrad.addColorStop(1, 'rgba(28, 10, 9, 0.94)');
      ctx.fillStyle = bgGrad;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxH, 7);
      ctx.fill();
      ctx.strokeStyle = colorblindMode
        ? `rgba(255, 168, 54, ${0.76 + 0.22 * lockPulse})`
        : `rgba(244, 186, 92, ${0.74 + 0.24 * lockPulse})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffebb8';
      ctx.fillText(lockText, boxX + boxW * 0.5, boxY + boxH * 0.5 + 0.4, boxW - 12);
      ctx.textBaseline = 'alphabetic';
      ctx.restore();
    }
  }

  // Development Mode Era 1-2 Enemy Fortress Iron Shield Visual
  if (game.isEnemyFortressShielded()) {
    ctx.save();
    const shieldPulse = 0.35 + 0.15 * Math.sin(time * 4.5);
    const sg = ctx.createLinearGradient(enemyFortressX - 18, 0, enemyFortressX + 26, 0);
    sg.addColorStop(0, 'rgba(90, 210, 255, 0)');
    sg.addColorStop(0.5, `rgba(110, 224, 255, ${shieldPulse})`);
    sg.addColorStop(1, 'rgba(90, 210, 255, 0.08)');
    ctx.fillStyle = sg;
    ctx.fillRect(enemyFortressX - 18, GRID_Y, 44, ROWS * CELL_H);

    ctx.strokeStyle = `rgba(140, 236, 255, ${shieldPulse + 0.3})`;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([10, 6]);
    ctx.lineDashOffset = -time * 24;
    ctx.beginPath();
    ctx.moveTo(enemyFortressX - 4, GRID_Y + 6);
    ctx.lineTo(enemyFortressX - 4, GRID_Y + ROWS * CELL_H - 6);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(12, 34, 48, 0.9)';
    ctx.strokeStyle = '#74dcff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(enemyFortressX + 12, 64, worldW - enemyFortressX - 24, 42, 7);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#a8ecff';
    ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
    ctx.fillText('🛡 发育期铁盾 (-80%伤)', enemyFortressX + (worldW - enemyFortressX) / 2, 82);
    ctx.fillStyle = '#ffe08a';
    ctx.font = '10.5px "Microsoft YaHei", sans-serif';
    ctx.fillText('晋升阶段 3 解除护盾', enemyFortressX + (worldW - enemyFortressX) / 2, 99);
    ctx.restore();
  }

  // Smooth Citadel & Enemy Fortress Damage Smoke Wisps when HP < 45% (skipped on `medium` quality for 60 FPS!)
  if (quality !== 'medium') {
    const drawFortressSmoke = (baseX: number, severe: boolean, seedOff: number) => {
      const count = severe ? 4 : 3;
      for (let s = 0; s < count; s++) {
        const ph = (time * (severe ? 0.72 : 0.62) + s / count + seedOff) % 1;
        const sx = baseX + (s - 1.2) * 20 + Math.sin(time * 2.1 + s * 1.7 + seedOff) * 11;
        const sy = 190 + (s % 3) * 76 - ph * 92;
        const rad = 11 + ph * (severe ? 25 : 20);
        const alpha = Math.sin(ph * Math.PI) * (severe ? 0.44 : 0.34);
        const sg = ctx.createRadialGradient(sx, sy, 2, sx, sy, rad);
        sg.addColorStop(0, `rgba(26, 20, 17, ${alpha})`);
        sg.addColorStop(0.65, `rgba(48, 38, 32, ${alpha * 0.55})`);
        sg.addColorStop(1, 'rgba(32, 24, 20, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(sx, sy, rad, 0, Math.PI * 2);
        ctx.fill();

        // Warm rising ember spark when fortress is critically damaged (< 45% HP)
        if (severe && s % 2 === 0) {
          ctx.fillStyle = `rgba(255, 162, 58, ${Math.sin(ph * Math.PI) * 0.78})`;
          ctx.beginPath();
          ctx.arc(sx + Math.sin(time * 6 + s) * 6, sy + 6, 2.0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    if (game.ownHp < game.ownMaxHp * 0.45) {
      drawFortressSmoke(86, true, 0.17);
    }
    if (game.enemyFortressHp < game.enemyFortressMaxHp * 0.7) {
      drawFortressSmoke(enemyFortressX + 76, game.enemyFortressHp < game.enemyFortressMaxHp * 0.45, 0.53);
    }
  }
  ctx.restore();
}

/**
 * Renders an iconic 2.5D Fortified Three Kingdoms Citadel Compound directly inside a 2D RTS continent
 * at `playerCitadelPos` (Han Imperial Fortress) or `enemyCitadelPos` (Rival Warlord Bastion).
 * Depth-sorted with units/buildings, fog-gated for enemy base, with live Era 1-2 shield dome & HP smoke!
 */
function drawDynamic2DCitadel(
  ctx: CanvasRenderingContext2D,
  game: GameEngine,
  anchor: RtsCitadelAnchor,
  faction: 'player' | 'enemy',
  time: number,
  quality: EffectiveRenderQuality = 'ultra',
  colorblindMode = false,
  isGhost = false
): void {
  const isPlayer = faction === 'player';
  const hp = isPlayer ? game.ownHp : game.enemyFortressHp;
  const maxHp = Math.max(1, isPlayer ? game.ownMaxHp : game.enemyFortressMaxHp);
  const hpRatio = Math.max(0, Math.min(1, hp / maxHp));
  const isEn = getLocale() === 'en-US';
  const pulse = 0.72 + 0.28 * Math.sin(time * 3.4 + (isPlayer ? 0 : 1.8));
  const flutter1 = Math.sin(time * 5.8 + (isPlayer ? 0.2 : 2.5));
  const flutter2 = Math.sin(time * 10.2 + (isPlayer ? 1.1 : 3.7));

  ctx.save();
  ctx.translate(anchor.x, anchor.y);
  if (isGhost) {
    ctx.globalAlpha = 0.58;
  }

  // 1. Wide 2.5D Territorial Ground Command Ring + Soft Cast Shadow
  const auraColor = isPlayer
    ? colorblindMode
      ? '56, 189, 248'
      : '78, 224, 156'
    : colorblindMode
    ? '255, 140, 26'
    : '235, 72, 82';

  const auraGrad = ctx.createRadialGradient(0, 14, 18, 0, 14, 78);
  auraGrad.addColorStop(0, `rgba(${auraColor}, 0.04)`);
  auraGrad.addColorStop(0.72, `rgba(${auraColor}, ${0.15 * pulse})`);
  auraGrad.addColorStop(1, `rgba(${auraColor}, 0)`);
  ctx.fillStyle = auraGrad;
  ctx.beginPath();
  ctx.ellipse(0, 14, 78, 36, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = `rgba(${auraColor}, ${0.42 * pulse})`;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([8, 6]);
  ctx.lineDashOffset = (isPlayer ? -1 : 1) * time * 16;
  ctx.beginPath();
  ctx.ellipse(0, 14, 72, 32, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Multi-layer grounded architectural ambient-occlusion & directional SE cast shadow
  const skirtGrad = ctx.createRadialGradient(0, 17, 22, 0, 17, 74);
  skirtGrad.addColorStop(0, 'rgba(54, 42, 30, 0.48)');
  skirtGrad.addColorStop(0.66, 'rgba(68, 52, 36, 0.24)');
  skirtGrad.addColorStop(1, 'rgba(68, 52, 36, 0)');
  ctx.fillStyle = skirtGrad;
  ctx.beginPath();
  ctx.ellipse(0, 17, 74, 31, 0, 0, Math.PI * 2);
  ctx.fill();

  const castGrad = ctx.createRadialGradient(10, 21, 12, 12, 22, 70);
  castGrad.addColorStop(0, 'rgba(8, 6, 4, 0.54)');
  castGrad.addColorStop(0.62, 'rgba(10, 7, 5, 0.28)');
  castGrad.addColorStop(1, 'rgba(10, 7, 5, 0)');
  ctx.fillStyle = castGrad;
  ctx.beginPath();
  ctx.ellipse(11, 21, 68, 27, 0.08, 0, Math.PI * 2);
  ctx.fill();

  // Tight under-plinth contact occlusion crease
  ctx.fillStyle = 'rgba(7, 5, 3, 0.62)';
  ctx.beginPath();
  ctx.ellipse(2, 18, 57, 21, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2. Sculpted Multi-Tiered Stone Fortress Courtyard Plinth
  const plinthGrad = ctx.createLinearGradient(-56, -12, 56, 28);
  if (isPlayer) {
    plinthGrad.addColorStop(0, '#c4b394');
    plinthGrad.addColorStop(0.45, '#8f7d64');
    plinthGrad.addColorStop(1, '#4c4033');
  } else {
    plinthGrad.addColorStop(0, '#6a5d58');
    plinthGrad.addColorStop(0.45, '#423735');
    plinthGrad.addColorStop(1, '#201918');
  }
  ctx.fillStyle = plinthGrad;
  ctx.beginPath();
  ctx.moveTo(-54, 10);
  ctx.lineTo(-46, -10);
  ctx.lineTo(46, -10);
  ctx.lineTo(54, 10);
  ctx.lineTo(46, 24);
  ctx.lineTo(-46, 24);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = isPlayer ? 'rgba(242, 214, 152, 0.45)' : 'rgba(182, 142, 134, 0.34)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Front stone rampart wall & crenellated merlons (`城垛`)
  const wallGrad = ctx.createLinearGradient(0, -14, 0, 24);
  if (isPlayer) {
    wallGrad.addColorStop(0, '#a69478');
    wallGrad.addColorStop(0.55, '#786852');
    wallGrad.addColorStop(1, '#4a3e30');
  } else {
    wallGrad.addColorStop(0, '#5a4d4a');
    wallGrad.addColorStop(0.55, '#3b312f');
    wallGrad.addColorStop(1, '#1d1716');
  }
  ctx.fillStyle = wallGrad;
  ctx.fillRect(-46, -8, 92, 28);

  // Subtle horizontal masonry mortar lines
  ctx.strokeStyle = 'rgba(20, 14, 10, 0.38)';
  ctx.lineWidth = 0.9;
  for (let rowY = -1; rowY <= 14; rowY += 7) {
    ctx.beginPath();
    ctx.moveTo(-45, rowY);
    ctx.lineTo(45, rowY);
    ctx.stroke();
  }

  // Crenellations / iron-tipped enemy spikes along upper battlement rim
  for (let mx = -42; mx <= 36; mx += 12) {
    ctx.fillStyle = isPlayer ? '#b5a282' : '#4a3e3c';
    ctx.fillRect(mx, -14, 7.5, 6.5);
    ctx.strokeStyle = 'rgba(24, 16, 12, 0.65)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(mx, -14, 7.5, 6.5);

    if (!isPlayer) {
      // Sharp forged-iron palisade spike rising between enemy crenellations
      ctx.fillStyle = '#9aa6b4';
      ctx.beginPath();
      ctx.moveTo(mx + 9.5, -14);
      ctx.lineTo(mx + 11.2, -22);
      ctx.lineTo(mx + 12.8, -14);
      ctx.closePath();
      ctx.fill();
    }
  }

  // 3. Arched Central Fortress Gatehouse (`城门洞`)
  ctx.fillStyle = '#18100c';
  ctx.beginPath();
  ctx.moveTo(-12, 20);
  ctx.lineTo(-12, 4);
  ctx.arc(0, 4, 12, Math.PI, 0);
  ctx.lineTo(12, 20);
  ctx.closePath();
  ctx.fill();

  // Heavy bronze-studded timber double doors inside archway
  const doorGrad = ctx.createLinearGradient(-10, -4, 10, 20);
  doorGrad.addColorStop(0, isPlayer ? '#6e3220' : '#3a1a18');
  doorGrad.addColorStop(1, isPlayer ? '#3d190f' : '#1b0a0a');
  ctx.fillStyle = doorGrad;
  ctx.beginPath();
  ctx.moveTo(-10, 20);
  ctx.lineTo(-10, 5);
  ctx.arc(0, 5, 10, Math.PI, 0);
  ctx.lineTo(10, 20);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#1a0c08';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -5);
  ctx.lineTo(0, 20);
  ctx.stroke();

  // Golden bronze gate studs & arch keystone rim
  ctx.fillStyle = isPlayer ? '#e8c268' : '#b89474';
  for (const sx of [-5.5, 5.5]) {
    for (const sy of [4, 10, 15.5]) {
      ctx.beginPath();
      ctx.arc(sx, sy, 1.15, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = isPlayer ? '#d4b47c' : '#7a6864';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 4, 12.5, Math.PI, 0);
  ctx.stroke();

  // 4. Twin Corner Watchtowers + Grand Central Two-Tier Pagoda Keep (`主城箭楼`)
  const drawUpturnedEaves = (cx: number, topY: number, halfW: number, h: number, mainRoof: boolean) => {
    const rg = ctx.createLinearGradient(cx, topY, cx, topY + h);
    if (isPlayer) {
      // Imperial Han dark-jade glazed roof tiles
      rg.addColorStop(0, mainRoof ? '#2c685e' : '#255a52');
      rg.addColorStop(0.55, '#19423c');
      rg.addColorStop(1, '#0e2824');
    } else if (colorblindMode) {
      // High-contrast bronze-amber rival warlord roof in colorblind mode
      rg.addColorStop(0, '#a85a18');
      rg.addColorStop(0.55, '#6e350d');
      rg.addColorStop(1, '#361705');
    } else {
      // Dark obsidian-crimson warlord bastion roof
      rg.addColorStop(0, mainRoof ? '#7a2228' : '#631b20');
      rg.addColorStop(0.55, '#461217');
      rg.addColorStop(1, '#24080b');
    }
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(cx - halfW * 0.42, topY);
    ctx.lineTo(cx + halfW * 0.42, topY);
    ctx.quadraticCurveTo(cx + halfW * 0.72, topY + h * 0.72, cx + halfW + 4, topY + h - 3);
    ctx.lineTo(cx + halfW - 2, topY + h + 2);
    ctx.lineTo(cx - halfW + 2, topY + h + 2);
    ctx.lineTo(cx - halfW - 4, topY + h - 3);
    ctx.quadraticCurveTo(cx - halfW * 0.72, topY + h * 0.72, cx - halfW * 0.42, topY);
    ctx.closePath();
    ctx.fill();

    // Crisp antique bronze ridge crest & corner horn ornaments
    ctx.strokeStyle = isPlayer ? '#e8c46a' : colorblindMode ? '#ffb84d' : '#c98862';
    ctx.lineWidth = mainRoof ? 1.8 : 1.3;
    ctx.beginPath();
    ctx.moveTo(cx - halfW * 0.46, topY);
    ctx.lineTo(cx + halfW * 0.46, topY);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(20, 12, 8, 0.65)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(cx - halfW - 3, topY + h - 2);
    ctx.lineTo(cx + halfW + 3, topY + h - 2);
    ctx.stroke();
  };

  // Left & Right Flanking Corner Watchtowers
  for (const side of [-1, 1]) {
    const tx = side * 34;
    ctx.fillStyle = isPlayer ? '#7a6750' : '#3a2f2d';
    ctx.fillRect(tx - 10, -28, 20, 22);
    ctx.strokeStyle = 'rgba(22, 14, 10, 0.7)';
    ctx.lineWidth = 1.0;
    ctx.strokeRect(tx - 10, -28, 20, 22);
    // Warm lit slit arrow embrasure
    ctx.fillStyle = isPlayer ? '#ffd27a' : colorblindMode ? '#ffad42' : '#ff6a42';
    ctx.fillRect(tx - 2, -23, 4, 7);
    drawUpturnedEaves(tx, -38, 15, 11, false);
  }

  // Grand Central Keep Story 1 (Red-lacquer pillars + dark timber pavilion)
  ctx.fillStyle = isPlayer ? '#5c261c' : '#2d1616';
  ctx.fillRect(-24, -34, 48, 24);
  ctx.strokeStyle = isPlayer ? '#d4a652' : '#855846';
  ctx.lineWidth = 1.1;
  ctx.strokeRect(-24, -34, 48, 24);
  // Warm interior lantern glow windows
  ctx.fillStyle = isPlayer ? 'rgba(255, 220, 134, 0.85)' : colorblindMode ? 'rgba(255, 186, 68, 0.85)' : 'rgba(255, 112, 62, 0.82)';
  for (const wx of [-14, 0, 14]) {
    ctx.fillRect(wx - 3.2, -28, 6.4, 9);
  }
  drawUpturnedEaves(0, -47, 34, 14, true);

  // Grand Central Keep Story 2 (Imperial Command Pavilion)
  ctx.fillStyle = isPlayer ? '#6b2c20' : '#351717';
  ctx.fillRect(-15, -59, 30, 13);
  ctx.fillStyle = isPlayer ? '#ffe296' : '#ff8c42';
  ctx.fillRect(-6, -56, 12, 6.5);
  drawUpturnedEaves(0, -71, 24, 13, true);

  // Sculpted bronze roof pinnacle ornament
  ctx.fillStyle = isPlayer ? '#f2ce72' : '#d89b62';
  ctx.beginPath();
  ctx.moveTo(0, -80);
  ctx.lineTo(3.2, -71);
  ctx.lineTo(-3.2, -71);
  ctx.closePath();
  ctx.fill();

  // 5. Twin Flickering Gatehouse Braziers / War Furnaces
  const fireFlicker = 0.72 + 0.28 * Math.sin(time * 13.5 + (isPlayer ? 0 : 2.1));
  for (const side of [-1, 1]) {
    const bx = side * 20;
    const by = 16;
    // Iron tripod bowl
    ctx.fillStyle = '#2b221e';
    ctx.beginPath();
    ctx.ellipse(bx, by, 5.2, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glowing fire bloom
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const fg = ctx.createRadialGradient(bx, by - 3, 1, bx, by - 3, 16);
    if (isPlayer) {
      fg.addColorStop(0, `rgba(255, 232, 138, ${0.78 * fireFlicker})`);
      fg.addColorStop(0.55, `rgba(255, 148, 42, ${0.42 * fireFlicker})`);
      fg.addColorStop(1, 'rgba(255, 96, 18, 0)');
    } else {
      fg.addColorStop(0, `rgba(255, 210, 112, ${0.82 * fireFlicker})`);
      fg.addColorStop(0.55, `rgba(255, 86, 30, ${0.48 * fireFlicker})`);
      fg.addColorStop(1, 'rgba(210, 24, 10, 0)');
    }
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(bx, by - 3, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#ffe99a';
    ctx.beginPath();
    ctx.moveTo(bx - 3, by - 1);
    ctx.quadraticCurveTo(bx + Math.sin(time * 16 + side) * 2, by - 9 * fireFlicker, bx + 3, by - 1);
    ctx.closePath();
    ctx.fill();
  }

  // 6. Fluttering Grand Faction Silk Banner (`汉` for Player / `敌` for Rival)
  const poleX = isPlayer ? -36 : 36;
  const poleBaseY = -36;
  const poleTopY = -88;
  ctx.strokeStyle = '#3b2212';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(poleX, poleBaseY);
  ctx.lineTo(poleX, poleTopY);
  ctx.stroke();

  const bDir = isPlayer ? 1 : -1;
  const bLen = 30;
  const bH = 22;
  const tipY = flutter1 * 2.8 + flutter2 * 1.1;
  const midY = flutter1 * 1.5;

  const flagGrad = ctx.createLinearGradient(poleX, poleTopY + 3, poleX + bDir * bLen, poleTopY + 3 + bH);
  if (isPlayer) {
    if (colorblindMode) {
      flagGrad.addColorStop(0, '#38bdf8');
      flagGrad.addColorStop(0.55, '#0284c7');
      flagGrad.addColorStop(1, '#0c4a6e');
    } else {
      flagGrad.addColorStop(0, '#1f9d74');
      flagGrad.addColorStop(0.55, '#167354');
      flagGrad.addColorStop(1, '#0c4432');
    }
  } else if (colorblindMode) {
    flagGrad.addColorStop(0, '#ff9f2e');
    flagGrad.addColorStop(0.55, '#d96b08');
    flagGrad.addColorStop(1, '#7a3404');
  } else {
    flagGrad.addColorStop(0, '#cf2f36');
    flagGrad.addColorStop(0.55, '#9e1c23');
    flagGrad.addColorStop(1, '#590b10');
  }

  ctx.fillStyle = flagGrad;
  ctx.beginPath();
  ctx.moveTo(poleX + bDir * 1.5, poleTopY + 3);
  ctx.quadraticCurveTo(poleX + bDir * bLen * 0.5, poleTopY + 2 + midY, poleX + bDir * bLen, poleTopY + 5 + tipY);
  ctx.lineTo(poleX + bDir * (bLen - 6), poleTopY + 3 + bH * 0.5 + midY);
  ctx.lineTo(poleX + bDir * bLen, poleTopY + 2 + bH + tipY * 1.1);
  ctx.quadraticCurveTo(poleX + bDir * bLen * 0.5, poleTopY + 4 + bH + midY, poleX + bDir * 1.5, poleTopY + 3 + bH);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#f2cc70';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Golden calligraphy seal on grand banner
  const chX = poleX + bDir * 12;
  const chY = poleTopY + 14.5 + midY * 0.35;
  ctx.font = 'bold 12px "KaiTi", "STKaiti", "Microsoft YaHei", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'rgba(18, 10, 6, 0.86)';
  ctx.lineWidth = 2.6;
  const glyph = isPlayer ? '汉' : '敌';
  ctx.strokeText(glyph, chX, chY);
  ctx.fillStyle = '#fff3be';
  ctx.fillText(glyph, chX, chY);
  ctx.textBaseline = 'alphabetic';

  // 7. Enemy Citadel Era 1-2 Protective Energy Shield Dome (`isEnemyFortressShielded()`)
  if (!isPlayer && !isGhost && game.isEnemyFortressShielded()) {
    ctx.save();
    const shPulse = 0.38 + 0.16 * Math.sin(time * 4.4);
    const domeGrad = ctx.createRadialGradient(0, -18, 12, 0, -10, 74);
    domeGrad.addColorStop(0, 'rgba(130, 234, 255, 0.04)');
    domeGrad.addColorStop(0.72, `rgba(96, 218, 255, ${shPulse * 0.42})`);
    domeGrad.addColorStop(1, `rgba(156, 242, 255, ${shPulse * 0.85})`);
    ctx.fillStyle = domeGrad;
    ctx.beginPath();
    ctx.ellipse(0, -12, 74, 62, 0, Math.PI, Math.PI * 2);
    ctx.ellipse(0, -12, 74, 26, 0, 0, Math.PI);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = `rgba(164, 244, 255, ${0.55 + shPulse * 0.4})`;
    ctx.lineWidth = 2.0;
    ctx.setLineDash([9, 5]);
    ctx.lineDashOffset = -time * 24;
    ctx.beginPath();
    ctx.ellipse(0, -12, 74, 62, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Compact floating Era-Shield notice tag right above dome apex
    const shTag = isEn ? '🛡 Era Shield (-80%)' : '🛡 发育期护盾 (-80%)';
    ctx.font = 'bold 10px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const shW = ctx.measureText(shTag).width + 12;
    ctx.fillStyle = 'rgba(10, 32, 46, 0.9)';
    ctx.beginPath();
    ctx.roundRect(-shW * 0.5, -96, shW, 17, 5);
    ctx.fill();
    ctx.strokeStyle = '#74dcff';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#c4f4ff';
    ctx.fillText(shTag, 0, -87.2);
    ctx.textBaseline = 'alphabetic';
    ctx.restore();
  }

  // 8. Battle-Damage Rising Smoke Plumes & Sparks when HP < 55% (skipped on `medium` quality)
  if (quality !== 'medium' && !isGhost && hpRatio < 0.55) {
    const severe = hpRatio < 0.35;
    const smokeCount = severe ? 4 : 3;
    for (let s = 0; s < smokeCount; s++) {
      const ph = (time * (severe ? 0.78 : 0.62) + s / smokeCount + (isPlayer ? 0.1 : 0.55)) % 1;
      const sx = (s - (smokeCount - 1) * 0.5) * 20 + Math.sin(time * 2.4 + s * 1.9) * 9;
      const sy = -22 - ph * 64;
      const rad = 8 + ph * (severe ? 19 : 14);
      const a = Math.sin(ph * Math.PI) * (severe ? 0.48 : 0.35);
      const sg = ctx.createRadialGradient(sx, sy, 1.5, sx, sy, rad);
      sg.addColorStop(0, `rgba(24, 18, 16, ${a})`);
      sg.addColorStop(0.65, `rgba(46, 36, 30, ${a * 0.55})`);
      sg.addColorStop(1, 'rgba(30, 22, 18, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, sy, rad, 0, Math.PI * 2);
      ctx.fill();

      if (severe && s % 2 === 0) {
        ctx.fillStyle = `rgba(255, 162, 54, ${Math.sin(ph * Math.PI) * 0.85})`;
        ctx.beginPath();
        ctx.arc(sx + Math.sin(time * 8 + s) * 5, sy + 4, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // 9. Sculpted Floating In-World Citadel Status Plaque & Crisp HP Bar
  const plaqueW = 112;
  const plaqueH = 30;
  const px = -plaqueW * 0.5;
  const py = 26;

  ctx.fillStyle = isPlayer ? 'rgba(14, 18, 14, 0.88)' : 'rgba(26, 10, 12, 0.9)';
  ctx.strokeStyle = isPlayer
    ? colorblindMode
      ? '#38bdf8'
      : game.techLevel >= 3
      ? '#ffd166'
      : '#6de6a4'
    : colorblindMode
    ? '#ff8c1a'
    : '#e54d58';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(px, py, plaqueW, plaqueH, 6);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = 'bold 10.5px "Microsoft YaHei", sans-serif';
  ctx.fillStyle = isPlayer
    ? colorblindMode
      ? '#bae6fd'
      : '#ffe296'
    : colorblindMode
    ? '#ffbe6b'
    : '#ff9ca3';
  const titleLabel = isPlayer
    ? isEn
      ? `🏯 Your Citadel · T${game.techLevel}`
      : `🏯 我方主城 · T${game.techLevel}`
    : isEn
    ? '🚩 Enemy Base'
    : '🚩 敌军大营';
  ctx.fillText(titleLabel, 0, py + 12.5);

  // Crisp segmented HP bar inside plaque
  const barX = px + 8;
  const barY = py + 17;
  const barW = plaqueW - 16;
  const barH = 7;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.84)';
  ctx.fillRect(barX, barY, barW, barH);
  ctx.fillStyle = isPlayer
    ? colorblindMode
      ? '#38bdf8'
      : '#4ad67f'
    : colorblindMode
    ? '#ff8c1a'
    : '#f04754';
  ctx.fillRect(barX, barY, barW * hpRatio, barH);
  if (colorblindMode) {
    ctx.strokeStyle = '#120804';
    ctx.lineWidth = 0.9;
    ctx.strokeRect(barX, barY, barW, barH);
  }

  ctx.restore();
}

function drawSynergyLines(ctx: CanvasRenderingContext2D, game: GameEngine, time: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.setLineDash([8, 6]);
  ctx.lineDashOffset = -time * 28;
  ctx.lineWidth = 2.2;

  for (const combo of COMBO_DEFS) {
    const present = game.heroes.filter((h) => combo.heroes.includes(h.defId));
    if (present.length < 2) continue;
    const isFull = present.length === combo.heroes.length;
    ctx.strokeStyle = isFull ? combo.color : 'rgba(255, 224, 150, 0.25)';
    for (let i = 0; i < present.length - 1; i++) {
      ctx.beginPath();
      ctx.moveTo(present[i].x, present[i].y + 18);
      ctx.lineTo(present[i + 1].x, present[i + 1].y + 18);
      ctx.stroke();

      if (isFull) {
        const t = (time * 0.85 + i * 0.3) % 1;
        const px = present[i].x + (present[i + 1].x - present[i].x) * t;
        const py = present[i].y + 18 + (present[i + 1].y - present[i].y) * t;
        ctx.fillStyle = '#fff5cc';
        ctx.beginPath();
        ctx.arc(px, py, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawCoopFocusLinks(ctx: CanvasRenderingContext2D, game: GameEngine, time: number): void {
  const byTarget = new Map<number, Array<{ x: number; y: number }>>();
  for (const h of game.heroes) {
    if (h.hp > 0 && h.inCombat && h.currentTargetUid != null) {
      let arr = byTarget.get(h.currentTargetUid);
      if (!arr) {
        arr = [];
        byTarget.set(h.currentTargetUid, arr);
      }
      arr.push({ x: h.x, y: h.y });
    }
  }
  if (byTarget.size === 0) return;

  const fogActive = game.isFogActive();
  ctx.save();
  for (const [targetUid, attackers] of byTarget.entries()) {
    if (attackers.length < 2) continue;
    const enemy = game.enemies.find((e) => e.uid === targetUid && e.hp > 0);
    if (!enemy) continue;
    if (fogActive && game.getFogAtWorld(enemy.x, enemy.y) < 2) continue;

    // 1. Graceful pale-gold translucent co-op assist arcs from each hero to the focused enemy
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 224, 128, 0.34)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 6]);
    ctx.lineDashOffset = -time * 28;
    for (const a of attackers) {
      const mx = (a.x + enemy.x) * 0.5;
      const my = (a.y + enemy.y) * 0.5 - 16;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - 6);
      ctx.quadraticCurveTo(mx, my, enemy.x, enemy.y + 4);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Rotating refined pale-gold co-op targeting reticle under the focused enemy's feet
    ctx.save();
    ctx.translate(enemy.x, enemy.y + 12);
    ctx.rotate(time * 2.1);
    const rad = enemy.isBoss ? 32 : 22;
    ctx.strokeStyle = 'rgba(255, 226, 132, 0.78)';
    ctx.lineWidth = 1.8;
    for (let k = 0; k < 4; k++) {
      const ang = (k * Math.PI) / 2;
      ctx.beginPath();
      ctx.arc(0, 0, rad, ang - 0.36, ang + 0.36);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawSelectedRangeOverlay(ctx: CanvasRenderingContext2D, game: GameEngine): void {
  if (!game.inspect) return;
  ctx.save();
  if (game.inspect.kind === 'hero') {
    const h = game.heroes.find((x) => x.uid === game.inspect!.uid);
    if (h) {
      const def = HERO_DEFS[h.defId];
      const homeTile = game.tiles[h.homeRow]?.[h.homeCol];
      const elevBonus =
        homeTile?.terrain === 'mountain'
          ? 2.0 * CELL_W
          : homeTile?.terrain === 'highland'
          ? 1.8 * CELL_W
          : 0;
      const baseRange = def.rangeTiles * CELL_W;
      const rangePx =
        (def.rangeTiles <= 1.8 ? Math.max(baseRange, CELL_H * 1.42) : baseRange) + elevBonus;
      ctx.beginPath();
      ctx.arc(h.x, h.y, rangePx, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 214, 102, 0.05)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 214, 102, 0.42)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([7, 5]);
      ctx.stroke();

      // Aura ring for Liu Bei / Cao Cao / Diao Chan Assault
      if (
        h.defId === 'liubei' ||
        (h.defId === 'caocao' && h.stance === 'guard') ||
        (h.defId === 'diaochan' && h.stance === 'assault')
      ) {
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.defId === 'diaochan' ? 170 : 152, 0, Math.PI * 2);
        ctx.strokeStyle =
          h.defId === 'liubei'
            ? 'rgba(92, 230, 146, 0.55)'
            : h.defId === 'diaochan'
            ? 'rgba(255, 148, 208, 0.6)'
            : 'rgba(255, 212, 82, 0.55)';
        ctx.setLineDash([4, 4]);
        ctx.stroke();
      }
    }
  } else if (game.inspect.kind === 'bridge') {
    const inspectedBridgeId = game.inspect.id;
    const inspectedBridge = getLiveBridges(game).find((br) => br.id === inspectedBridgeId);
    if (inspectedBridge) {
      const needsWork = inspectedBridge.state === 'destroyed' || inspectedBridge.state === 'damaged';
      const ringR = needsWork ? CELL_W * 1.15 : CELL_W * 0.95;
      ctx.beginPath();
      ctx.arc(inspectedBridge.x, inspectedBridge.y, ringR, 0, Math.PI * 2);
      ctx.fillStyle =
        inspectedBridge.state === 'destroyed'
          ? 'rgba(255, 92, 92, 0.06)'
          : inspectedBridge.state === 'repairing'
          ? 'rgba(78, 232, 158, 0.07)'
          : 'rgba(255, 220, 122, 0.05)';
      ctx.fill();
      ctx.strokeStyle =
        inspectedBridge.state === 'destroyed'
          ? 'rgba(255, 112, 112, 0.52)'
          : inspectedBridge.state === 'repairing'
          ? 'rgba(78, 232, 158, 0.62)'
          : 'rgba(255, 224, 128, 0.48)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
    }
  } else if (game.inspect.kind === 'building') {
    const b = game.buildings.find((x) => x.uid === game.inspect!.uid);
    if (b) {
      const tile = game.tiles[b.row]?.[b.col];
      const spec = getBuildingTierSpec(b.defId, b.level);
      const highBonus =
        tile?.terrain === 'mountain'
          ? 2.0 * CELL_W
          : tile?.terrain === 'highland'
          ? 1.8 * CELL_W
          : 0;
      let rangePx = 0;
      let color = 'rgba(255, 214, 102, 0.45)';
      if (b.defId === 'arrow_tower') {
        rangePx = (4.2 + (spec.rangeBonusTiles ?? 0)) * CELL_W + highBonus;
      } else if (b.defId === 'trebuchet') {
        rangePx = (6.5 + (spec.rangeBonusTiles ?? 0)) * CELL_W + highBonus;
      } else if (b.defId === 'foundry' && spec.auraRadiusTiles) {
        rangePx = spec.auraRadiusTiles * CELL_W;
        color = 'rgba(255, 165, 72, 0.58)';
      } else if (b.defId === 'granary' && (spec.magnetRadiusTiles || spec.auraRadiusTiles)) {
        rangePx = (spec.magnetRadiusTiles ?? spec.auraRadiusTiles ?? 1.5) * CELL_W;
        color = spec.magnetRadiusTiles ? 'rgba(255, 224, 102, 0.58)' : 'rgba(92, 230, 146, 0.55)';
      } else if (b.defId === 'barricade' && spec.auraRadiusTiles) {
        rangePx = spec.auraRadiusTiles * CELL_W;
        color = 'rgba(108, 214, 255, 0.55)';
      }
      if (rangePx > 0) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, rangePx, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 214, 102, 0.04)';
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([7, 5]);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawPlacementPreview(ctx: CanvasRenderingContext2D, game: GameEngine, time: number): void {
  if (!game.selection || !game.hoverCell) return;
  const { row, col } = game.hoverCell;
  const tile = game.tiles[row]?.[col];
  if (!tile) return;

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

  // Translucent ghost miniature preview on hovered cell!
  const previewKey =
    game.selection.kind === 'building'
      ? (`bld_${game.selection.id}` as AssetKey)
      : (`hero_${game.selection.id}` as AssetKey);
  const img = assets.get(previewKey);
  if (img) {
    ctx.globalAlpha = canPlace ? 0.62 : 0.3;
    const aspect = img.naturalWidth / img.naturalHeight;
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

    // Live Hero Synergy Arcs (`COMBO_DEFS`) + Elemental Reaction Preview!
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
      // Exact tower / trebuchet firing range dashed circle (including Highland +1.8 / Mountain +2.0 bonus!)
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
      // Support / defense aura radius circle + highlight all neighboring friendly heroes & buildings covered!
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

      // Gently illuminate friendly heroes & buildings inside aura coverage!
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

function drawBossChargeTelegraph(
  ctx: CanvasRenderingContext2D,
  e: {
    x: number;
    y: number;
    bossChargeTimer?: number;
    bossChargeMax?: number;
    bossChargeSkillName?: string;
  },
  time: number
): void {
  const rem = e.bossChargeTimer ?? 0;
  const max = Math.max(0.2, e.bossChargeMax ?? 2.4);
  if (rem <= 0) return;
  const progress = Math.max(0, Math.min(1, 1 - rem / max));
  const pulse = 0.68 + 0.32 * Math.sin(time * 16);

  ctx.save();
  // Expanding ground danger circle telegraphing AoE blast zone
  const outerR = 135;
  ctx.beginPath();
  ctx.ellipse(e.x, e.y + 18, outerR, outerR * 0.42, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(220, 38, 38, ${(0.08 + progress * 0.14).toFixed(3)})`;
  ctx.fill();
  ctx.strokeStyle = `rgba(248, 113, 113, ${(0.55 + pulse * 0.4).toFixed(3)})`;
  ctx.lineWidth = 2.2;
  ctx.setLineDash([8, 5]);
  ctx.lineDashOffset = -time * 40;
  ctx.stroke();
  ctx.setLineDash([]);

  // Inner filling ring converging to outer edge as charge completes
  ctx.beginPath();
  ctx.ellipse(e.x, e.y + 18, outerR * progress, outerR * 0.42 * progress, 0, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(253, 224, 71, ${(0.75 * pulse).toFixed(3)})`;
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Overhead interruptible cast bar
  const barW = 122;
  const barH = 17;
  const bx = e.x - barW * 0.5;
  const by = e.y - 84;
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
  const label = `⚠ ${e.bossChargeSkillName ?? '蓄力'} · 可打断`;
  ctx.fillText(label, e.x, by + barH * 0.5 + 0.5, barW - 8);
  ctx.textBaseline = 'alphabetic';
  ctx.restore();
}

/**
 * Draws an understated breathing ground highlight ring & crisp Chinese action tooltip when
 * hovering interactive battlefield objects (wasteland, supply crate, upgradable building,
 * full-rage hero, or focusable enemy) outside placement/skill modes.
 */
function drawHoverInteractFeedback(
  ctx: CanvasRenderingContext2D,
  game: GameEngine,
  time: number,
  colorblindMode = false
): void {
  if (
    !game.hoverWorldPos ||
    game.selection !== null ||
    game.activeCommanderSkill !== null ||
    game.repositionHeroUid !== null ||
    game.rallyPlacementClass !== null ||
    Boolean(rtsView(game).attackMoveArmed)
  ) {
    return;
  }

  const hint = game.getHoverInteractHint(game.hoverWorldPos.x, game.hoverWorldPos.y);
  if (
    hint.kind === 'none' ||
    hint.kind === 'place_ok' ||
    hint.kind === 'place_bad' ||
    hint.kind === 'skill' ||
    hint.kind === 'reposition' ||
    hint.x === undefined ||
    hint.y === undefined
  ) {
    return;
  }

  const pulse = 0.62 + 0.38 * Math.sin(time * 6.2);
  const accent = colorblindMode
    ? hint.kind === 'enemy'
      ? '#ff8c1a'
      : hint.kind === 'crate'
      ? '#ffd43b'
      : '#38bdf8'
    : hint.color ??
      (hint.kind === 'wasteland'
        ? '#7ef2a6'
        : hint.kind === 'crate'
        ? '#ffd666'
        : hint.kind === 'enemy'
        ? '#ff6b6b'
        : '#ffe082');

  const isBuilding = hint.kind === 'building';
  const isWasteland = hint.kind === 'wasteland';
  const isEnemy = hint.kind === 'enemy';
  const footY = isWasteland ? hint.y + 4 : isBuilding ? hint.y + 28 : isEnemy ? hint.y + 22 : hint.y + 28;
  const rx = isBuilding ? 44 : isWasteland ? 40 : isEnemy ? 26 : 33;
  const ry = rx * 0.37;

  ctx.save();
  // Subtle luminous breathing hover ring at entity's feet
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.55 + 0.32 * pulse;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(hint.x, footY, rx + pulse * 2.5, ry + pulse * 1.0, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.14 + 0.08 * pulse;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.ellipse(hint.x, footY, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Compact dark-lacquer Chinese action pill floating neatly above hovered target
  if (hint.label) {
    const labelY = Math.max(
      18,
      hint.y - (isBuilding ? 66 : isWasteland ? 32 : isEnemy ? 50 : 72) + Math.sin(time * 5.2) * 1.6
    );
    ctx.globalAlpha = 0.96;
    ctx.font = 'bold 10px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(hint.label).width + 14;
    const ph = 17;
    ctx.fillStyle = 'rgba(14, 10, 7, 0.9)';
    ctx.beginPath();
    ctx.roundRect(hint.x - tw * 0.5, labelY - ph * 0.5, tw, ph, 5);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.15;
    ctx.stroke();
    ctx.fillStyle = '#fff5dc';
    ctx.fillText(hint.label, hint.x, labelY + 0.4);
    ctx.textBaseline = 'alphabetic';
  }
  ctx.restore();
}

/**
 * Draws persistent ground impact decals (`crater`, `scorch`, `frost`) flat on the battlefield floor
 * beneath all buildings, heroes, and troops.
 */
function drawGroundDecals(
  ctx: CanvasRenderingContext2D,
  game: GameEngine,
  time: number,
  quality: EffectiveRenderQuality = 'ultra'
): void {
  const allDecals = game.vfx.decals;
  if (allDecals.length === 0) return;
  const maxDecals = quality === 'medium' ? 8 : quality === 'high' ? 18 : allDecals.length;
  const startIdx = Math.max(0, allDecals.length - maxDecals);

  ctx.save();
  for (let di = startIdx; di < allDecals.length; di++) {
    const d = allDecals[di];
    const lifeRatio = Math.max(0, Math.min(1, d.life / Math.max(0.01, d.maxLife)));
    // Stay crisp for most of lifetime, fade smoothly in final 28%
    const alpha = lifeRatio < 0.28 ? lifeRatio / 0.28 : 1;
    const rx = d.radius;
    const ry = d.radius * 0.43;

    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.globalAlpha = alpha;

    if (d.kind === 'crater') {
      // 1. Sunken dark-earth impact pit with sunlit bottom-right rim bevel
      const pitGrad = ctx.createRadialGradient(-rx * 0.14, -ry * 0.16, rx * 0.12, 0, 0, rx);
      pitGrad.addColorStop(0, 'rgba(14, 10, 7, 0.72)');
      pitGrad.addColorStop(0.58, 'rgba(34, 24, 16, 0.54)');
      pitGrad.addColorStop(0.84, 'rgba(98, 76, 52, 0.36)');
      pitGrad.addColorStop(1, 'rgba(98, 76, 52, 0)');
      ctx.fillStyle = pitGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Sunlit displaced earth ridge lip along lower-right edge
      ctx.strokeStyle = 'rgba(176, 146, 108, 0.42)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0.5, rx * 0.8, ry * 0.8, 0, 0.12, Math.PI * 0.88);
      ctx.stroke();

      // 5 deterministic radial ground-fracture cracks radiating out from impact pit
      ctx.strokeStyle = 'rgba(18, 12, 8, 0.62)';
      ctx.lineWidth = 1.25;
      ctx.lineCap = 'round';
      for (let k = 0; k < 5; k++) {
        const a = d.seed * 0.7 + k * ((Math.PI * 2) / 5) + Math.sin(d.seed + k * 2.1) * 0.24;
        const innerR = rx * 0.24;
        const outerR = rx * (0.85 + ((k * 17 + Math.round(d.seed * 10)) % 4) * 0.08);
        const midR = (innerR + outerR) * 0.54;
        const bend = (k % 2 === 0 ? 1 : -1) * 0.18;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * innerR, Math.sin(a) * innerR * 0.44);
        ctx.lineTo(Math.cos(a + bend) * midR, Math.sin(a + bend) * midR * 0.44);
        ctx.lineTo(Math.cos(a) * outerR, Math.sin(a) * outerR * 0.44);
        ctx.stroke();
      }

      // 6 scattered granite stone pebbles resting around crater rim
      for (let s = 0; s < 6; s++) {
        const a = d.seed * 1.3 + s * 1.04 + (s % 2) * 0.22;
        const dist = rx * (0.68 + ((s * 7) % 4) * 0.11);
        const px = Math.cos(a) * dist;
        const py = Math.sin(a) * dist * 0.46;
        const pr = 1.6 + (s % 3) * 0.75;
        ctx.fillStyle = s % 2 === 0 ? '#7d7366' : '#a89e8e';
        ctx.beginPath();
        ctx.moveTo(px - pr, py);
        ctx.lineTo(px - pr * 0.3, py - pr * 0.85);
        ctx.lineTo(px + pr * 0.9, py - pr * 0.35);
        ctx.lineTo(px + pr * 0.6, py + pr * 0.7);
        ctx.lineTo(px - pr * 0.5, py + pr * 0.65);
        ctx.closePath();
        ctx.fill();
      }
    } else if (d.kind === 'scorch') {
      // Charred soot-black blast scorch mark + fading crimson-orange glowing ember veins!
      const sGrad = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx * 1.05);
      sGrad.addColorStop(0, 'rgba(10, 6, 4, 0.82)');
      sGrad.addColorStop(0.52, 'rgba(26, 15, 10, 0.62)');
      sGrad.addColorStop(0.82, 'rgba(54, 28, 16, 0.28)');
      sGrad.addColorStop(1, 'rgba(40, 20, 12, 0)');
      ctx.fillStyle = sGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 1.05, ry * 1.05, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle glowing embers lingering in freshly scorched blast center
      if (lifeRatio > 0.32) {
        const emberStr = ((lifeRatio - 0.32) / 0.68) * (0.55 + 0.45 * Math.sin(time * 9 + d.seed));
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const eg = ctx.createRadialGradient(0, 0, 1, 0, 0, rx * 0.56);
        eg.addColorStop(0, `rgba(255, 138, 42, ${0.42 * emberStr})`);
        eg.addColorStop(0.6, `rgba(220, 52, 16, ${0.22 * emberStr})`);
        eg.addColorStop(1, 'rgba(180, 24, 8, 0)');
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx * 0.56, ry * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Radial blast fissures
      ctx.strokeStyle = 'rgba(12, 7, 5, 0.65)';
      ctx.lineWidth = 1.2;
      for (let k = 0; k < 5; k++) {
        const a = d.seed + k * ((Math.PI * 2) / 5);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * rx * 0.18, Math.sin(a) * ry * 0.18);
        ctx.lineTo(Math.cos(a + 0.12) * rx * 0.82, Math.sin(a + 0.12) * ry * 0.82);
        ctx.stroke();
      }
    } else {
      // Crystalline pale-ice frost shatter decal
      const fg = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
      fg.addColorStop(0, 'rgba(196, 244, 255, 0.42)');
      fg.addColorStop(0.65, 'rgba(102, 206, 248, 0.24)');
      fg.addColorStop(1, 'rgba(80, 180, 235, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(218, 250, 255, 0.55)';
      ctx.lineWidth = 1.1;
      for (let k = 0; k < 6; k++) {
        const a = d.seed + k * (Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * rx * 0.82, Math.sin(a) * ry * 0.82);
        ctx.stroke();
      }
    }

    ctx.restore();
  }
  ctx.restore();
}

function drawRepositionPreview(ctx: CanvasRenderingContext2D, game: GameEngine, time: number): void {
  if (game.repositionHeroUid === null) return;
  const hero = game.heroes.find((h) => h.uid === game.repositionHeroUid);
  if (!hero) return;

  ctx.save();
  // Highlight source hero tile
  const srcX = GRID_X + hero.homeCol * CELL_W;
  const srcY = GRID_Y + hero.homeRow * CELL_H;
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([6, 4]);
  ctx.lineDashOffset = -time * 24;
  ctx.strokeRect(srcX + 3, srcY + 3, CELL_W - 6, CELL_H - 6);
  ctx.setLineDash([]);

  if (game.hoverCell) {
    const { row, col } = game.hoverCell;
    const tile = game.tiles[row]?.[col];
    if (tile) {
      const tx = GRID_X + col * CELL_W;
      const ty = GRID_Y + row * CELL_H;
      const isSame = row === hero.homeRow && col === hero.homeCol;
      const isSwap = !isSame && tile.occupantKind === 'hero';
      const isMove = tile.occupantKind === 'none';
      const fill = isMove
        ? 'rgba(88, 240, 255, 0.24)'
        : isSwap
        ? 'rgba(255, 209, 102, 0.26)'
        : 'rgba(255, 76, 76, 0.28)';
      const stroke = isMove ? '#58f0ff' : isSwap ? '#ffd166' : '#ff5e5e';
      const label = isSame ? '取消' : isMove ? '📍 移至此格' : isSwap ? '⇄ 互换阵位' : '已有建筑';

      ctx.fillStyle = fill;
      ctx.fillRect(tx + 2, ty + 2, CELL_W - 4, CELL_H - 4);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2.4;
      ctx.strokeRect(tx + 2, ty + 2, CELL_W - 4, CELL_H - 4);

      if (!isSame && (isMove || isSwap)) {
        // Dashed vector arc from source to destination
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(srcX + CELL_W / 2, srcY + CELL_H / 2);
        ctx.lineTo(tx + CELL_W / 2, ty + CELL_H / 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.9)';
      ctx.lineWidth = 3;
      ctx.strokeText(label, tx + CELL_W / 2, ty + 18);
      ctx.fillStyle = stroke;
      ctx.fillText(label, tx + CELL_W / 2, ty + 18);
    }
  }
  ctx.restore();
}

interface TroopRallyRenderEntry {
  cls: TroopClassId;
  st: TroopClassRuntimeState;
  centerX: number;
  centerY: number;
  flagX: number;
  flagY: number;
}

const TROOP_BANNER_ORDER: readonly TroopClassId[] = ['cavalry', 'infantry', 'ranged'];

function getVisibleTroopRallyEntries(game: GameEngine): TroopRallyRenderEntry[] {
  if (!game.isDualBaseMode()) return [];
  const raw: Array<{ cls: TroopClassId; st: TroopClassRuntimeState }> = [];
  for (const cls of TROOP_BANNER_ORDER) {
    const st = game.troopStates[cls];
    if (!st) continue;
    const visible =
      st.rallyActive ||
      (cls === 'infantry' && (st.order === 'hold' || st.order === 'rally')) ||
      (cls === 'cavalry' && st.order === 'rally') ||
      st.pulseTimer > 0;
    if (visible) {
      raw.push({ cls, st });
    }
  }
  if (raw.length === 0) return [];

  // Group by tile so co-located class banners fan cleanly (-16 / 0 / +16px) with zero overlap
  const tileGroups = new Map<string, Array<{ cls: TroopClassId; st: TroopClassRuntimeState }>>();
  for (const item of raw) {
    const key = `${item.st.rallyRow}:${item.st.rallyCol}`;
    const list = tileGroups.get(key);
    if (list) list.push(item);
    else tileGroups.set(key, [item]);
  }

  const out: TroopRallyRenderEntry[] = [];
  for (const group of tileGroups.values()) {
    const count = group.length;
    group.forEach((item, idx) => {
      const offsetX =
        count === 1 ? 0 : count === 2 ? (idx === 0 ? -16 : 16) : (idx - 1) * 16;
      const center = game.cellCenter(item.st.rallyRow, item.st.rallyCol);
      out.push({
        cls: item.cls,
        st: item.st,
        centerX: center.x,
        centerY: center.y,
        flagX: center.x + offsetX,
        flagY: center.y + 18
      });
    });
  }
  return out;
}

/**
 * Draws a hand-crafted 2.5D classical Chinese silk war banner with animated 2-sine cloth flutter,
 * lacquered wooden pole, distinct bronze finial, drop shadow, and sealed calligraphy character.
 */
function drawClassicalWarBanner(
  ctx: CanvasRenderingContext2D,
  cls: TroopClassId,
  baseX: number,
  baseY: number,
  time: number,
  alpha = 1,
  scale = 1,
  colorblindMode = false
): void {
  const phase = cls === 'cavalry' ? 0.4 : cls === 'infantry' ? 2.1 : 4.0;
  const w1 = Math.sin(time * 5.6 + phase);
  const w2 = Math.sin(time * 9.8 + phase * 1.7);
  const tipFlutter = w1 * 2.4 + w2 * 1.1;
  const midFlutter = w1 * 1.3 - w2 * 0.6;

  ctx.save();
  ctx.translate(baseX, baseY);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;

  // 1. Soft angled 2.5D ground contact shadow
  ctx.fillStyle = 'rgba(14, 9, 5, 0.42)';
  ctx.beginPath();
  ctx.ellipse(6, 1.5, 13.5, 4.4, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Base earth-planted bronze socket ring
  ctx.fillStyle = '#4e331c';
  ctx.beginPath();
  ctx.ellipse(0, 0.5, 4.2, 1.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 194, 108, 0.65)';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // 2. Lacquered dark wood banner pole with warm sunlit left edge
  const poleH = cls === 'infantry' ? 50 : 52;
  ctx.strokeStyle = '#2d1a0e';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -poleH);
  ctx.stroke();

  ctx.strokeStyle = '#7c4f2b';
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(-0.7, -1);
  ctx.lineTo(-0.7, -poleH + 1);
  ctx.stroke();

  // 3. Silk Banner Cloth + Distinct Finial per Class
  if (cls === 'cavalry') {
    // Crimson-and-gold (or Imperial Gold-Cyan in colorblind mode) triangular swallow-tail pennant (骑)
    const topY = -poleH + 4;
    const botY = -poleH + 28;
    const len = 34;

    const silkGrad = ctx.createLinearGradient(0, topY, len, botY);
    if (colorblindMode) {
      silkGrad.addColorStop(0, '#ffd43b');
      silkGrad.addColorStop(0.55, '#d99616');
      silkGrad.addColorStop(1, '#854d0e');
    } else {
      silkGrad.addColorStop(0, '#c92c32');
      silkGrad.addColorStop(0.55, '#b8252a');
      silkGrad.addColorStop(1, '#7a1217');
    }

    ctx.fillStyle = silkGrad;
    ctx.beginPath();
    ctx.moveTo(1.5, topY);
    ctx.quadraticCurveTo(len * 0.48, topY - 1.5 + midFlutter, len, topY + 4 + tipFlutter);
    ctx.lineTo(len - 8.5, (topY + botY) * 0.5 + midFlutter * 0.9);
    ctx.lineTo(len - 1.5, botY - 2 + tipFlutter * 1.15);
    ctx.quadraticCurveTo(len * 0.46, botY + 1.5 + midFlutter, 1.5, botY);
    ctx.closePath();
    ctx.fill();

    // Subtle sunlit silk fold highlight
    ctx.fillStyle = 'rgba(255, 224, 158, 0.16)';
    ctx.beginPath();
    ctx.moveTo(2, topY + 2);
    ctx.quadraticCurveTo(len * 0.45, topY + 3 + midFlutter, len * 0.72, topY + 7 + tipFlutter * 0.5);
    ctx.lineTo(len * 0.62, topY + 11 + midFlutter);
    ctx.quadraticCurveTo(len * 0.36, topY + 8 + midFlutter * 0.5, 2, topY + 8);
    ctx.closePath();
    ctx.fill();

    // Gilded brocade edge trim
    ctx.strokeStyle = '#f2c66d';
    ctx.lineWidth = 1.45;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(1.5, topY);
    ctx.quadraticCurveTo(len * 0.48, topY - 1.5 + midFlutter, len, topY + 4 + tipFlutter);
    ctx.lineTo(len - 8.5, (topY + botY) * 0.5 + midFlutter * 0.9);
    ctx.lineTo(len - 1.5, botY - 2 + tipFlutter * 1.15);
    ctx.quadraticCurveTo(len * 0.46, botY + 1.5 + midFlutter, 1.5, botY);
    ctx.stroke();

    // Dark-lacquer bronze seal disc + golden character `骑`
    const cx = 11.5;
    const cy = (topY + botY) * 0.5 + midFlutter * 0.35;
    ctx.fillStyle = 'rgba(26, 12, 10, 0.88)';
    ctx.strokeStyle = '#f2c66d';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.arc(cx, cy, 7.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 10.5px "KaiTi", "STKaiti", "Microsoft YaHei", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff0b8';
    ctx.fillText('骑', cx, cy + 0.5);
    ctx.textBaseline = 'alphabetic';

    // Brass lotus finial + fluttering crimson tassel
    ctx.fillStyle = '#e8bd5a';
    ctx.beginPath();
    ctx.arc(0, -poleH - 2, 3.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-2.4, -poleH - 3.5);
    ctx.lineTo(0, -poleH - 8.8);
    ctx.lineTo(2.4, -poleH - 3.5);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#d93238';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(0, -poleH + 1);
    ctx.quadraticCurveTo(-5.5, -poleH + 6 + midFlutter * 0.6, -7.5 + tipFlutter * 0.4, -poleH + 13);
    ctx.stroke();
  } else if (cls === 'infantry') {
    // Jade-emerald & bronze rectangular command banner (步)
    const topY = -poleH + 5;
    const h = 24;
    const w = 26;

    // Top bronze-tipped horizontal crossbar
    ctx.strokeStyle = '#5c391d';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-1, topY);
    ctx.lineTo(w + 2, topY + midFlutter * 0.25);
    ctx.stroke();
    ctx.fillStyle = '#e8c56b';
    ctx.beginPath();
    ctx.arc(w + 2.5, topY + midFlutter * 0.25, 1.8, 0, Math.PI * 2);
    ctx.fill();

    const silkGrad = ctx.createLinearGradient(1, topY, w, topY + h);
    if (colorblindMode) {
      silkGrad.addColorStop(0, '#38bdf8');
      silkGrad.addColorStop(0.55, '#0284c7');
      silkGrad.addColorStop(1, '#0c4a6e');
    } else {
      silkGrad.addColorStop(0, '#27916c');
      silkGrad.addColorStop(0.55, '#1f7a5a');
      silkGrad.addColorStop(1, '#104733');
    }

    ctx.fillStyle = silkGrad;
    ctx.beginPath();
    ctx.moveTo(1.5, topY + 0.5);
    ctx.quadraticCurveTo(w * 0.5, topY - 0.8 + midFlutter * 0.35, w, topY + 0.8 + tipFlutter * 0.35);
    ctx.quadraticCurveTo(w + 1.8 + midFlutter * 0.5, topY + h * 0.5, w - 0.5 + tipFlutter * 0.85, topY + h + midFlutter * 0.4);
    ctx.quadraticCurveTo(w * 0.5, topY + h + 1.5 + midFlutter * 0.5, 1.5, topY + h);
    ctx.closePath();
    ctx.fill();

    // Brocade golden border frame + lower gold fringe notches
    ctx.strokeStyle = '#e8c56b';
    ctx.lineWidth = 1.45;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(232, 197, 107, 0.72)';
    ctx.lineWidth = 1.1;
    for (let f = 0; f < 4; f++) {
      const fx = 5 + f * 5.8 + tipFlutter * 0.15;
      const fy = topY + h + 0.6 + midFlutter * 0.4;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + tipFlutter * 0.25, fy + 3.6);
      ctx.stroke();
    }

    // Dark-bronze seal disc + pale-gold character `步`
    const cx = 13.5 + midFlutter * 0.25;
    const cy = topY + h * 0.5 + midFlutter * 0.25;
    ctx.fillStyle = 'rgba(12, 34, 26, 0.88)';
    ctx.strokeStyle = '#e8c56b';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.arc(cx, cy, 7.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 10.5px "KaiTi", "STKaiti", "Microsoft YaHei", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e9fff5';
    ctx.fillText('步', cx, cy + 0.5);
    ctx.textBaseline = 'alphabetic';

    // Polished bronze spearhead finial (`矛尖`) + jade cord tassel
    ctx.fillStyle = '#e8c56b';
    ctx.beginPath();
    ctx.moveTo(0, -poleH - 10.5);
    ctx.lineTo(3.1, -poleH - 2.2);
    ctx.lineTo(0, -poleH + 0.6);
    ctx.lineTo(-3.1, -poleH - 2.2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(0, -poleH - 9.5);
    ctx.lineTo(0, -poleH - 1.5);
    ctx.stroke();

    ctx.strokeStyle = '#4ad99d';
    ctx.lineWidth = 1.55;
    ctx.beginPath();
    ctx.moveTo(0, -poleH + 1);
    ctx.quadraticCurveTo(-4.8, -poleH + 5.5 + midFlutter * 0.5, -6.5 + tipFlutter * 0.3, -poleH + 11.5);
    ctx.stroke();
  } else {
    // Indigo-azure & gold feathered focus banner (弓)
    const topY = -poleH + 4;
    const botY = -poleH + 28;
    const len = 31;

    const silkGrad = ctx.createLinearGradient(0, topY, len, botY);
    silkGrad.addColorStop(0, '#367fd0');
    silkGrad.addColorStop(0.55, '#2b6cb0');
    silkGrad.addColorStop(1, '#153864');

    ctx.fillStyle = silkGrad;
    ctx.beginPath();
    ctx.moveTo(1.5, topY);
    ctx.quadraticCurveTo(len * 0.5, topY - 1.2 + midFlutter * 0.85, len, topY + 2.5 + tipFlutter * 0.9);
    // Feathered tri-plume trailing edge
    ctx.lineTo(len - 5.2, topY + 8.5 + midFlutter);
    ctx.lineTo(len + 1.0, (topY + botY) * 0.5 + tipFlutter);
    ctx.lineTo(len - 5.2, botY - 8.0 + midFlutter);
    ctx.lineTo(len - 1.2, botY - 1.5 + tipFlutter * 1.05);
    ctx.quadraticCurveTo(len * 0.48, botY + 1.2 + midFlutter * 0.85, 1.5, botY);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#f2d06b';
    ctx.lineWidth = 1.4;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Dark indigo-gold seal disc + crisp golden character `弓`
    const cx = 12.2;
    const cy = (topY + botY) * 0.5 + midFlutter * 0.3;
    ctx.fillStyle = 'rgba(12, 24, 46, 0.88)';
    ctx.strokeStyle = '#f2d06b';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.arc(cx, cy, 7.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 10.5px "KaiTi", "STKaiti", "Microsoft YaHei", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e8f6ff';
    ctx.fillText('弓', cx, cy + 0.5);
    ctx.textBaseline = 'alphabetic';

    // Bronze feather-crest finial + azure twin ribbons
    ctx.fillStyle = '#f2d06b';
    ctx.beginPath();
    ctx.moveTo(0, -poleH - 9.2);
    ctx.quadraticCurveTo(4.2, -poleH - 5.5, 0, -poleH - 0.5);
    ctx.quadraticCurveTo(-4.2, -poleH - 5.5, 0, -poleH - 9.2);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#7cc8ff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -poleH + 1);
    ctx.quadraticCurveTo(-5.2, -poleH + 5 + midFlutter * 0.5, -7.2 + tipFlutter * 0.35, -poleH + 12);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws the refined translucent bronze-jade vertical shield wall formation line along an Infantry Hold column edge.
 */
function drawInfantryShieldWallLine(
  ctx: CanvasRenderingContext2D,
  lineX: number,
  centerY: number,
  time: number,
  alpha = 1,
  colorblindMode = false
): void {
  const halfH = CELL_H * 0.52;
  const pulse = 0.78 + 0.22 * Math.sin(time * 4.2);

  ctx.save();
  ctx.globalAlpha = alpha;

  // Soft translucent jade-emerald (or Sky-Cyan in colorblind mode) vertical energy ribbon
  const bandGrad = ctx.createLinearGradient(lineX - 8, centerY, lineX + 8, centerY);
  if (colorblindMode) {
    bandGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
    bandGrad.addColorStop(0.5, `rgba(56, 189, 248, ${0.32 * pulse})`);
    bandGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  } else {
    bandGrad.addColorStop(0, 'rgba(31, 122, 90, 0)');
    bandGrad.addColorStop(0.5, `rgba(62, 212, 152, ${0.26 * pulse})`);
    bandGrad.addColorStop(1, 'rgba(31, 122, 90, 0)');
  }
  ctx.fillStyle = bandGrad;
  ctx.fillRect(lineX - 8, centerY - halfH, 16, halfH * 2);

  // Crisp bronze-gold spine line with glowing jade/cyan highlight
  const lineGrad = ctx.createLinearGradient(lineX, centerY - halfH, lineX, centerY + halfH);
  lineGrad.addColorStop(0, 'rgba(232, 197, 107, 0.12)');
  lineGrad.addColorStop(0.18, `rgba(232, 197, 107, ${0.78 * pulse})`);
  lineGrad.addColorStop(
    0.5,
    colorblindMode ? `rgba(125, 211, 252, ${0.94 * pulse})` : `rgba(118, 246, 188, ${0.88 * pulse})`
  );
  lineGrad.addColorStop(0.82, `rgba(232, 197, 107, ${0.78 * pulse})`);
  lineGrad.addColorStop(1, 'rgba(232, 197, 107, 0.12)');
  ctx.strokeStyle = lineGrad;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(lineX, centerY - halfH);
  ctx.lineTo(lineX, centerY + halfH);
  ctx.stroke();

  // 3 refined rightward bronze-jade (or Sky-Cyan) chevron shield glyphs along the defensive edge
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const frac of [-0.54, 0, 0.54]) {
    const cy = centerY + halfH * frac;
    ctx.fillStyle = colorblindMode
      ? `rgba(2, 132, 199, ${0.62 * pulse})`
      : `rgba(31, 122, 90, ${0.52 * pulse})`;
    ctx.strokeStyle = `rgba(232, 197, 107, ${0.86 * pulse})`;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(lineX - 3.5, cy - 6.2);
    ctx.lineTo(lineX + 2.4, cy - 4.2);
    ctx.lineTo(lineX + 5.2, cy);
    ctx.lineTo(lineX + 2.4, cy + 4.2);
    ctx.lineTo(lineX - 3.5, cy + 6.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws Development Mode per-class Three Kingdoms war banners & ground tactical markings
 * (cavalry staging ring & curved flank thrust arrow, infantry shield wall formation line,
 * ranged focus rings, and expanding silk-gold order shockwaves).
 */
function drawTroopRallyFlags(
  ctx: CanvasRenderingContext2D,
  game: GameEngine,
  time: number,
  pass: 'ground' | 'banners' | 'all' = 'all',
  colorblindMode = false
): void {
  const entries = getVisibleTroopRallyEntries(game);
  if (entries.length === 0) return;

  if (pass === 'ground' || pass === 'all') {
    ctx.save();
    for (const entry of entries) {
      const { cls, st, centerX, centerY, flagX, flagY } = entry;
      const pulse = 0.78 + 0.22 * Math.sin(time * 4.5 + (cls === 'cavalry' ? 0 : cls === 'infantry' ? 2 : 4));

      if (cls === 'cavalry') {
        // Soft dashed crimson-gold (or Gold-Cyan in colorblind mode) staging / flank ground ring
        const rx = 34;
        const ry = 13.5;
        const rg = ctx.createRadialGradient(centerX, centerY + 14, 4, centerX, centerY + 14, rx);
        rg.addColorStop(0, colorblindMode ? 'rgba(255, 212, 59, 0.05)' : 'rgba(235, 86, 68, 0.04)');
        rg.addColorStop(0.75, colorblindMode ? 'rgba(255, 212, 59, 0.2)' : 'rgba(235, 86, 68, 0.16)');
        rg.addColorStop(1, colorblindMode ? 'rgba(255, 212, 59, 0)' : 'rgba(235, 86, 68, 0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.ellipse(centerX, centerY + 14, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = colorblindMode ? 'rgba(255, 212, 59, 0.56)' : 'rgba(235, 86, 68, 0.42)';
        ctx.lineWidth = 1.45;
        ctx.setLineDash([6, 5]);
        ctx.lineDashOffset = -time * 18;
        ctx.beginPath();
        ctx.ellipse(centerX, centerY + 14, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // When Cavalry is in `flank` order: sleek curved golden-red tactical thrust arrow arcing toward resolved flank row!
        if (st.order === 'flank') {
          const flankRow = game.resolveBestFlankRow();
          const endCol = Math.min(game.gridCols - 4, Math.max(st.rallyCol + 5, 16));
          const targetPt = game.cellCenter(flankRow, endCol);
          const sx = centerX + 14;
          const sy = centerY + 8;
          const maxFlankX = isRts2D(game) ? getWorldW(game) - 92 : game.enemyFortressX - 92;
          const ex = Math.min(maxFlankX, Math.max(sx + 135, targetPt.x));
          const ey = targetPt.y + 4;
          const cpx = (sx + ex) * 0.5;
          const edgeBias = flankRow <= 1 ? -34 : flankRow >= getGridRows(game) - 2 ? 34 : sy > ey ? -26 : 26;
          const cpy = (sy + ey) * 0.5 + edgeBias;

          ctx.save();
          // Soft warm crimson-gold glow underlay
          ctx.strokeStyle = `rgba(235, 86, 68, ${0.22 * pulse})`;
          ctx.lineWidth = 6.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(cpx, cpy, ex, ey);
          ctx.stroke();

          // Sleek dashed marching golden-crimson thrust shaft
          const arrowGrad = ctx.createLinearGradient(sx, sy, ex, ey);
          arrowGrad.addColorStop(0, 'rgba(242, 198, 109, 0.78)');
          arrowGrad.addColorStop(0.55, 'rgba(238, 108, 68, 0.88)');
          arrowGrad.addColorStop(1, 'rgba(255, 214, 102, 0.94)');
          ctx.strokeStyle = arrowGrad;
          ctx.lineWidth = 2.4;
          ctx.setLineDash([10, 7]);
          ctx.lineDashOffset = -time * 42;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(cpx, cpy, ex, ey);
          ctx.stroke();
          ctx.setLineDash([]);

          // Sharp curved arrowhead pointing along tangent at end of Bezier
          const angle = Math.atan2(ey - cpy, ex - cpx);
          ctx.translate(ex, ey);
          ctx.rotate(angle);
          ctx.fillStyle = '#f2c66d';
          ctx.strokeStyle = '#a31e24';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(10, 0);
          ctx.lineTo(-7, -6.2);
          ctx.lineTo(-3.2, 0);
          ctx.lineTo(-7, 6.2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      } else if (cls === 'infantry') {
        // Subtle jade-bronze (or Sky-Cyan in colorblind mode) staging ground ring
        ctx.strokeStyle = colorblindMode ? 'rgba(56, 189, 248, 0.48)' : 'rgba(72, 212, 154, 0.34)';
        ctx.lineWidth = 1.3;
        ctx.setLineDash([5, 5]);
        ctx.lineDashOffset = -time * 12;
        ctx.beginPath();
        ctx.ellipse(centerX, centerY + 14, 30, 11.8, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Refined vertical translucent bronze-jade shield wall formation line when `order === 'hold'`!
        if (st.order === 'hold') {
          const wallX = GRID_X + (st.rallyCol + 0.88) * CELL_W;
          drawInfantryShieldWallLine(ctx, wallX, centerY, time, 0.95, colorblindMode);
        }
      } else {
        // Ranged soft concentric indigo-azure & gold focus rings on targeted tile
        const cx = centerX;
        const cy = centerY + 14;
        const fg = ctx.createRadialGradient(cx, cy, 4, cx, cy, 34);
        fg.addColorStop(0, 'rgba(110, 198, 255, 0.16)');
        fg.addColorStop(0.7, 'rgba(43, 108, 176, 0.14)');
        fg.addColorStop(1, 'rgba(43, 108, 176, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 34, 13.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(118, 196, 255, ${0.46 * pulse})`;
        ctx.lineWidth = 1.35;
        ctx.setLineDash([5, 5]);
        ctx.lineDashOffset = time * 16;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 32, 12.6, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = `rgba(242, 208, 107, ${0.58 * pulse})`;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 18, 7.2, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Expanding silk-gold order shockwave ring when `st.pulseTimer > 0`
      if (st.pulseTimer > 0) {
        const p = 1 - Math.max(0, Math.min(1, st.pulseTimer / 1.5));
        const fade = Math.sin(p * Math.PI);
        const shockRx = 18 + p * 56;
        const shockRy = shockRx * 0.4;
        const tint =
          cls === 'cavalry'
            ? `rgba(244, 114, 82, ${fade * 0.72})`
            : cls === 'infantry'
            ? `rgba(88, 232, 168, ${fade * 0.72})`
            : `rgba(104, 192, 255, ${fade * 0.72})`;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = tint;
        ctx.lineWidth = 3.0 * (1 - p * 0.5);
        ctx.beginPath();
        ctx.ellipse(flagX, flagY, shockRx, shockRy, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 226, 132, ${fade * 0.88})`;
        ctx.lineWidth = 1.6 * (1 - p * 0.4);
        ctx.beginPath();
        ctx.ellipse(flagX, flagY, shockRx * 0.78, shockRy * 0.78, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  if (pass === 'banners' || pass === 'all') {
    for (const entry of entries) {
      drawClassicalWarBanner(ctx, entry.cls, entry.flagX, entry.flagY, time, 1, 1, colorblindMode);
    }
  }
}

/**
 * Interactive ghost war banner + lane guidance band + floating Chinese pill when placing a Troop Rally Flag.
 */
function drawRallyPlacementPreview(
  ctx: CanvasRenderingContext2D,
  game: GameEngine,
  time: number,
  colorblindMode = false
): void {
  const cls = game.rallyPlacementClass;
  if (!cls || !game.hoverCell) return;
  const { row, col } = game.hoverCell;
  if (row < 0 || row >= getGridRows(game) || col < 0 || col >= game.gridCols) return;
  const hoveredTile = game.tiles[row]?.[col];
  if (hoveredTile && hoveredTile.playable === false) {
    const center = game.cellCenter(row, col);
    const blockedText =
      hoveredTile.voidKind === 'deep_sea'
        ? t('hud.voidDeepSea')
        : hoveredTile.voidKind === 'deep_water'
        ? '🚫 深水江湾 · 请在可通行战区立旗'
        : hoveredTile.voidKind === 'ravine'
        ? '🚫 密林深涧 · 请在可通行战区立旗'
        : '🚫 险峻绝壁 · 请在可通行战区立旗';
    ctx.save();
    ctx.font = 'bold 10.5px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(blockedText).width + 16;
    const visLeft = game.cameraX + 12;
    const visRight = game.cameraX + game.getVisibleWorldW() - 12;
    const px = Math.max(visLeft + tw * 0.5, Math.min(visRight - tw * 0.5, center.x));
    const py = Math.max(22, center.y - 12);
    ctx.fillStyle = 'rgba(24, 10, 10, 0.9)';
    ctx.beginPath();
    ctx.roundRect(px - tw * 0.5, py - 10, tw, 20, 6);
    ctx.fill();
    ctx.strokeStyle = colorblindMode ? '#ff8c1a' : '#ff6b6b';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = '#ffe2d6';
    ctx.fillText(blockedText, px, py + 0.5);
    ctx.textBaseline = 'alphabetic';
    ctx.restore();
    return;
  }

  const tx = GRID_X + col * CELL_W;
  const ty = GRID_Y + row * CELL_H;
  const center = game.cellCenter(row, col);
  const pulse = 0.68 + 0.32 * Math.sin(time * 7.2);

  const cfg =
    cls === 'cavalry'
      ? {
          name: '骑兵',
          stroke: colorblindMode ? '#ffd43b' : '#f28b66',
          fill: colorblindMode ? 'rgba(255, 212, 59, 0.22)' : 'rgba(184, 37, 42, 0.22)',
          band: colorblindMode ? 'rgba(255, 212, 59, 0.09)' : 'rgba(184, 37, 42, 0.09)',
          border: 'rgba(242, 198, 109, 0.85)'
        }
      : cls === 'infantry'
      ? {
          name: '步兵',
          stroke: colorblindMode ? '#38bdf8' : '#6df2b4',
          fill: colorblindMode ? 'rgba(56, 189, 248, 0.22)' : 'rgba(31, 122, 90, 0.22)',
          band: colorblindMode ? 'rgba(56, 189, 248, 0.09)' : 'rgba(31, 122, 90, 0.09)',
          border: 'rgba(232, 197, 107, 0.85)'
        }
      : {
          name: '弓弩',
          stroke: '#7cc8ff',
          fill: 'rgba(43, 108, 176, 0.22)',
          band: 'rgba(43, 108, 176, 0.09)',
          border: 'rgba(242, 208, 107, 0.85)'
        };

  ctx.save();

  // 1. Subtle full-lane tactical guidance band across hovered row
  const bandW = game.gridCols * CELL_W;
  ctx.fillStyle = cfg.band;
  ctx.fillRect(GRID_X, ty + 2, bandW, CELL_H - 4);
  ctx.strokeStyle = cfg.stroke;
  ctx.globalAlpha = 0.34;
  ctx.lineWidth = 1.1;
  ctx.setLineDash([8, 6]);
  ctx.lineDashOffset = -time * 28;
  ctx.beginPath();
  ctx.moveTo(GRID_X, ty + 2);
  ctx.lineTo(GRID_X + bandW, ty + 2);
  ctx.moveTo(GRID_X, ty + CELL_H - 2);
  ctx.lineTo(GRID_X + bandW, ty + CELL_H - 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  // 2. Crisp pulsing tile highlight + gilded corner brackets
  ctx.fillStyle = cfg.fill;
  ctx.fillRect(tx + 2, ty + 2, CELL_W - 4, CELL_H - 4);
  ctx.strokeStyle = cfg.border;
  ctx.lineWidth = 2.2;
  ctx.strokeRect(tx + 2, ty + 2, CELL_W - 4, CELL_H - 4);

  const brk = 10;
  ctx.strokeStyle = '#fff0b8';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  // TL
  ctx.moveTo(tx + 3, ty + 3 + brk);
  ctx.lineTo(tx + 3, ty + 3);
  ctx.lineTo(tx + 3 + brk, ty + 3);
  // TR
  ctx.moveTo(tx + CELL_W - 3 - brk, ty + 3);
  ctx.lineTo(tx + CELL_W - 3, ty + 3);
  ctx.lineTo(tx + CELL_W - 3, ty + 3 + brk);
  // BL
  ctx.moveTo(tx + 3, ty + CELL_H - 3 - brk);
  ctx.lineTo(tx + 3, ty + CELL_H - 3);
  ctx.lineTo(tx + 3 + brk, ty + CELL_H - 3);
  // BR
  ctx.moveTo(tx + CELL_W - 3 - brk, ty + CELL_H - 3);
  ctx.lineTo(tx + CELL_W - 3, ty + CELL_H - 3);
  ctx.lineTo(tx + CELL_W - 3, ty + CELL_H - 3 - brk);
  ctx.stroke();

  // Optional class preview ground motif (infantry shield wall line / cavalry ring / ranged focus rings)
  if (cls === 'infantry') {
    drawInfantryShieldWallLine(ctx, GRID_X + (col + 0.88) * CELL_W, center.y, time, 0.72, colorblindMode);
  } else if (cls === 'ranged') {
    ctx.strokeStyle = 'rgba(124, 200, 255, 0.62)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.ellipse(center.x, center.y + 14, 34, 13.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    ctx.strokeStyle = colorblindMode ? 'rgba(255, 212, 59, 0.68)' : 'rgba(242, 139, 102, 0.62)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.ellipse(center.x, center.y + 14, 34, 13.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 3. Translucent pulsing ghost 2.5D war banner right on the hovered tile
  drawClassicalWarBanner(ctx, cls, center.x, center.y + 18, time, 0.64 + 0.2 * pulse, 1.04, colorblindMode);

  // 4. Compact floating dark-lacquer Chinese canvas pill safely clamped inside visible frame
  const pillText = `🚩 点击设立【${cfg.name}】阵位 · 右键取消`;
  ctx.font = 'bold 10.5px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(pillText).width + 16;
  const ph = 20;
  const visLeft = game.cameraX + 12;
  const visRight = game.cameraX + game.getVisibleWorldW() - 12;
  const pillCx = Math.max(visLeft + tw * 0.5, Math.min(visRight - tw * 0.5, center.x));
  const pillCy = Math.max(22, center.y - 46);

  ctx.fillStyle = 'rgba(18, 12, 8, 0.92)';
  ctx.beginPath();
  ctx.roundRect(pillCx - tw * 0.5, pillCy - ph * 0.5, tw, ph, 6);
  ctx.fill();
  ctx.strokeStyle = cfg.border;
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.fillStyle = '#fff5d8';
  ctx.fillText(pillText, pillCx, pillCy + 0.5);
  ctx.textBaseline = 'alphabetic';

  ctx.restore();
}

/**
 * Draws subtle `0.28` alpha dashed tactical march lines from the centroid of currently selected
 * moving heroes & soldiers to their active RTS `cmdTargetX/Y` destinations.
 */
function drawSelectedArmyMarchLine(
  ctx: CanvasRenderingContext2D,
  game: GameEngine,
  time: number,
  colorblindMode = false
): void {
  const rv = rtsView(game);
  const selectedAllies = rv.selectedAllyUids;

  type OrderCluster = {
    tx: number;
    ty: number;
    sumX: number;
    sumY: number;
    count: number;
    isAttack: boolean;
  };
  const clusters: OrderCluster[] = [];

  const pushOrderedUnit = (
    ux: number,
    uy: number,
    cmdMode: string | undefined,
    tx: number | undefined,
    ty: number | undefined
  ) => {
    if (
      (cmdMode !== 'move' && cmdMode !== 'attack_move' && cmdMode !== 'attack_target') ||
      typeof tx !== 'number' ||
      typeof ty !== 'number' ||
      !Number.isFinite(tx) ||
      !Number.isFinite(ty)
    ) {
      return;
    }
    if (Math.hypot(tx - ux, ty - uy) < 26) return;
    const isAttack = cmdMode === 'attack_move' || cmdMode === 'attack_target';

    // Cluster selected units marching toward the same waypoint (within 52px) into one clean vector line
    for (const c of clusters) {
      if (c.isAttack === isAttack && Math.hypot(c.tx - tx, c.ty - ty) <= 52) {
        c.sumX += ux;
        c.sumY += uy;
        c.count++;
        return;
      }
    }
    clusters.push({ tx, ty, sumX: ux, sumY: uy, count: 1, isAttack });
  };

  for (const h of game.heroes) {
    if (h.hp <= 0) continue;
    const isSel =
      game.selectedHeroUids.has(h.uid) ||
      (game.inspect?.kind === 'hero' && game.inspect.uid === h.uid);
    if (!isSel) continue;
    pushOrderedUnit(h.x, h.y + 14, h.cmdMode, h.cmdTargetX, h.cmdTargetY);
  }
  if (selectedAllies && selectedAllies.size > 0) {
    for (const a of game.allies) {
      if (a.hp <= 0 || !selectedAllies.has(a.uid)) continue;
      pushOrderedUnit(a.x, a.y + 12, a.cmdMode, a.cmdTargetX, a.cmdTargetY);
    }
  }

  if (clusters.length === 0) return;

  ctx.save();
  ctx.lineCap = 'round';
  for (const cl of clusters) {
    const sx = cl.sumX / cl.count;
    const sy = cl.sumY / cl.count;
    const dx = cl.tx - sx;
    const dy = cl.ty - sy;
    const dist = Math.hypot(dx, dy);
    if (dist < 22) continue;

    const strokeCol = cl.isAttack
      ? colorblindMode
        ? 'rgba(255, 148, 32, 0.28)'
        : 'rgba(255, 92, 92, 0.28)'
      : colorblindMode
      ? 'rgba(56, 189, 248, 0.28)'
      : 'rgba(92, 236, 168, 0.28)';
    const tipCol = cl.isAttack
      ? colorblindMode
        ? 'rgba(255, 174, 62, 0.56)'
        : 'rgba(255, 118, 108, 0.56)'
      : colorblindMode
      ? 'rgba(125, 211, 252, 0.56)'
      : 'rgba(148, 250, 198, 0.54)';

    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 2.1;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -time * 34;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(cl.tx, cl.ty);
    ctx.stroke();
    ctx.setLineDash([]);

    // Compact tactical arrowhead + subtle anchor pip at destination
    const ang = Math.atan2(dy, dx);
    ctx.save();
    ctx.translate(cl.tx, cl.ty);
    ctx.fillStyle = tipCol;
    ctx.beginPath();
    ctx.ellipse(0, 0, 5.5, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(4, 0);
    ctx.lineTo(-7, -4.5);
    ctx.lineTo(-4.5, 0);
    ctx.lineTo(-7, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Renders animated ground RTS command waypoints (`move` / `attack` / `defend` / `hold`)
 * pushed onto `game.marchWaypoints` whenever the player issues right-click or tactical orders.
 */
function drawMarchWaypoints(
  ctx: CanvasRenderingContext2D,
  game: GameEngine,
  time: number,
  colorblindMode = false
): void {
  const list = rtsView(game).marchWaypoints;
  if (!list || list.length === 0) return;

  ctx.save();
  for (const wp of list) {
    const maxAge = Math.max(0.08, wp.maxAge || 0.85);
    const u = Math.max(0, Math.min(1, wp.age / maxAge));
    if (u >= 1) continue;
    const fade = u < 0.14 ? u / 0.14 : Math.max(0, 1 - (u - 0.14) / 0.86);

    ctx.save();
    ctx.translate(wp.x, wp.y);
    ctx.globalAlpha = fade;

    if (wp.kind === 'move') {
      // Crisp animated double-ripple emerald-gold (colorblind sky-cyan) march chevron ring
      const mainCol = colorblindMode ? '#38bdf8' : '#58f2a8';
      const innerCol = '#ffd666';
      const rx = 10 + u * 29;
      const ry = rx * 0.44;

      // Soft luminous ground confirmation flash at click origin
      if (u < 0.45) {
        const gA = (1 - u / 0.45) * 0.34;
        const cg = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
        cg.addColorStop(0, colorblindMode ? `rgba(56, 189, 248, ${gA})` : `rgba(88, 242, 168, ${gA})`);
        cg.addColorStop(1, 'rgba(88, 242, 168, 0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(0, 0, 22, 10, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Outer expanding march ripple ring
      ctx.strokeStyle = mainCol;
      ctx.lineWidth = 2.4 * (1 - u * 0.42);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Secondary trailing shockwave ring
      if (u > 0.14) {
        const u2 = (u - 0.14) / 0.86;
        const r2 = 8 + u2 * 22;
        ctx.save();
        ctx.globalAlpha = fade * (1 - u2) * 0.72;
        ctx.strokeStyle = innerCol;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(0, 0, r2, r2 * 0.44, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Inward-locking crisp golden center ring
      const rx2 = Math.max(4, 21 * (1 - u * 0.62));
      ctx.strokeStyle = innerCol;
      ctx.lineWidth = 1.65;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx2, rx2 * 0.44, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Descending double march chevron pin above waypoint center
      const dropY = -20 * (1 - Math.min(1, u * 1.45));
      ctx.strokeStyle = mainCol;
      ctx.lineWidth = 2.15;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-6.5, dropY - 7.5);
      ctx.lineTo(0, dropY - 1);
      ctx.lineTo(6.5, dropY - 7.5);
      ctx.stroke();
      ctx.strokeStyle = innerCol;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-4.5, dropY - 12.5);
      ctx.lineTo(0, dropY - 7.8);
      ctx.lineTo(4.5, dropY - 12.5);
      ctx.stroke();
    } else if (wp.kind === 'attack') {
      // Bold crimson-gold (colorblind vivid amber-orange) double-ring crosshair pulse + crossed blades
      const mainCol = colorblindMode ? '#ff8c1a' : '#ff4d58';
      const secCol = '#ffe066';
      const shockR = 12 + u * 28;
      const outerR = Math.max(10, 34 * (1 - u * 0.56));

      // Expanding crimson impact shockwave outer ring
      ctx.save();
      ctx.globalAlpha = fade * (1 - u * 0.75) * 0.82;
      ctx.strokeStyle = mainCol;
      ctx.lineWidth = 2.0 * (1 - u * 0.5);
      ctx.beginPath();
      ctx.ellipse(0, 0, shockR, shockR * 0.46, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Contracting double target-lock rings
      ctx.strokeStyle = mainCol;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, outerR, outerR * 0.48, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = secCol;
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.ellipse(0, 0, outerR * 0.66, outerR * 0.32, 0, 0, Math.PI * 2);
      ctx.stroke();

      // 4 crisp contracting target crosshair brackets
      ctx.strokeStyle = secCol;
      ctx.lineWidth = 1.95;
      ctx.lineCap = 'round';
      const tick = 6 + (1 - u) * 12;
      ctx.beginPath();
      ctx.moveTo(-tick - 7, 0);
      ctx.lineTo(-tick, 0);
      ctx.moveTo(tick, 0);
      ctx.lineTo(tick + 7, 0);
      ctx.moveTo(0, -(tick * 0.48 + 4.5));
      ctx.lineTo(0, -tick * 0.48);
      ctx.moveTo(0, tick * 0.48);
      ctx.lineTo(0, tick * 0.48 + 4.5);
      ctx.stroke();

      // Luminous crossed blades emblem hovering over focus-attack target
      const liftY = -9 - u * 6.5;
      ctx.strokeStyle = mainCol;
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.moveTo(-6.5, liftY - 5.5);
      ctx.lineTo(6.5, liftY + 5.5);
      ctx.moveTo(6.5, liftY - 5.5);
      ctx.lineTo(-6.5, liftY + 5.5);
      ctx.stroke();
      ctx.strokeStyle = secCol;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-5.2, liftY - 4.4);
      ctx.lineTo(5.2, liftY + 4.4);
      ctx.moveTo(5.2, liftY - 4.4);
      ctx.lineTo(-5.2, liftY + 4.4);
      ctx.stroke();
    } else if (wp.kind === 'defend') {
      // Emerald-jade (colorblind sky-cyan) home-defense double shield aura pulse + chevron lock
      const mainCol = colorblindMode ? '#38bdf8' : '#4ee09c';
      const rx = 14 + u * 29;
      ctx.strokeStyle = mainCol;
      ctx.lineWidth = 2.35 * (1 - u * 0.4);
      ctx.setLineDash([7, 4]);
      ctx.lineDashOffset = -time * 24;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, rx * 0.44, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      const rxInner = Math.max(7, 22 * (1 - u * 0.45));
      ctx.strokeStyle = '#ffe082';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, rxInner, rxInner * 0.44, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Clean shield silhouette hovering at waypoint
      const sy = -10 - u * 5;
      ctx.fillStyle = colorblindMode ? 'rgba(14, 72, 116, 0.88)' : 'rgba(14, 72, 48, 0.88)';
      ctx.strokeStyle = '#ffe082';
      ctx.lineWidth = 1.65;
      ctx.beginPath();
      ctx.moveTo(0, sy - 9.5);
      ctx.lineTo(7.5, sy - 5.8);
      ctx.lineTo(6.2, sy + 2.6);
      ctx.lineTo(0, sy + 7.8);
      ctx.lineTo(-6.2, sy + 2.6);
      ctx.lineTo(-7.5, sy - 5.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // `'hold'`: Double-layered golden-bronze anchored stance diamond
      const rx = 12 + u * 18;
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, -rx * 0.46);
      ctx.lineTo(rx, 0);
      ctx.lineTo(0, rx * 0.46);
      ctx.lineTo(-rx, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 209, 102, 0.24)';
      ctx.fill();

      const rxIn = Math.max(5, rx * 0.56);
      ctx.strokeStyle = '#fff0b2';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -rxIn * 0.46);
      ctx.lineTo(rxIn, 0);
      ctx.lineTo(0, rxIn * 0.46);
      ctx.lineTo(-rxIn, 0);
      ctx.closePath();
      ctx.stroke();
    }

    ctx.restore();
  }
  ctx.restore();
}

/**
 * Renders the crisp armed Attack-Move (`A` hotkey) tactical crosshair reticle (`⚔ 进军强攻`)
 * over the battlefield cursor when `game.attackMoveArmed === true`.
 */
function drawAttackMoveReticle(
  ctx: CanvasRenderingContext2D,
  game: GameEngine,
  time: number,
  colorblindMode = false
): void {
  if (
    !rtsView(game).attackMoveArmed ||
    !game.hoverWorldPos ||
    game.activeCommanderSkill !== null ||
    game.selection !== null
  ) {
    return;
  }

  const { x, y } = game.hoverWorldPos;
  const isEn = getLocale() === 'en-US';
  const pulse = 0.86 + 0.14 * Math.sin(time * 9.5);
  const accent = colorblindMode ? '#ff8c1a' : '#ff4d54';
  const rimGold = '#ffd666';

  ctx.save();
  ctx.translate(x, y);

  // Subtle 2.5D ground engagement ellipse
  ctx.fillStyle = colorblindMode ? 'rgba(255, 140, 26, 0.14)' : 'rgba(255, 68, 72, 0.14)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 24 * pulse, 11 * pulse, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rotating 4-arc crimson-gold targeting ring
  ctx.save();
  ctx.rotate(time * 2.2);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.1;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.arc(0, 0, 17 * pulse, a - 0.36, a + 0.36);
    ctx.stroke();
  }
  ctx.restore();

  // Crisp 4-way crosshair arms + bright center dot
  ctx.strokeStyle = rimGold;
  ctx.lineWidth = 1.65;
  ctx.beginPath();
  ctx.moveTo(-25, 0);
  ctx.lineTo(-8, 0);
  ctx.moveTo(8, 0);
  ctx.lineTo(25, 0);
  ctx.moveTo(0, -25);
  ctx.lineTo(0, -8);
  ctx.moveTo(0, 8);
  ctx.lineTo(0, 25);
  ctx.stroke();

  ctx.fillStyle = '#fff5cc';
  ctx.beginPath();
  ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
  ctx.fill();

  // Compact dark-lacquer command pill floating neatly above reticle
  const label = isEn ? '⚔ Attack-Move · LMB Order' : '⚔ 进军强攻 · 左键下令';
  ctx.font = 'bold 10.5px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(label).width + 16;
  const pillY = -36;
  ctx.fillStyle = 'rgba(24, 10, 10, 0.92)';
  ctx.beginPath();
  ctx.roundRect(-tw * 0.5, pillY - 9.5, tw, 19, 5);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.fillStyle = '#ffebc4';
  ctx.fillText(label, 0, pillY + 0.4);
  ctx.textBaseline = 'alphabetic';

  ctx.restore();
}

function drawCommanderReticle(ctx: CanvasRenderingContext2D, game: GameEngine, time: number): void {
  if (!game.activeCommanderSkill || !game.hoverWorldPos) return;
  const isArtillery = game.activeCommanderSkill === 'artillery';
  const radius = isArtillery ? 165 : 155;
  const color = isArtillery ? '#ff5940' : '#4ee09c';
  const maxRetX = isRts2D(game) ? getWorldW(game) - 24 : game.enemyFortressX + 26;
  const x = Math.max(GRID_X + 10, Math.min(maxRetX, game.hoverWorldPos.x));
  const y = Math.max(GRID_Y + 20, Math.min(GRID_Y + getGridRows(game) * CELL_H - 20, game.hoverWorldPos.y));
  const pulse = 0.88 + 0.12 * Math.sin(time * 9);

  ctx.save();
  ctx.translate(x, y);

  // Outer tactical blast / rally zone
  ctx.fillStyle = isArtillery ? 'rgba(255, 76, 46, 0.14)' : 'rgba(72, 224, 152, 0.14)';
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  ctx.setLineDash([10, 6]);
  ctx.lineDashOffset = -time * 36;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Inner rotating targeting ring + crosshairs
  ctx.save();
  ctx.rotate(time * (isArtillery ? 1.8 : -1.4));
  ctx.strokeStyle = isArtillery ? '#ffd166' : '#aef7cf';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.arc(0, 0, 28 * pulse, a - 0.32, a + 0.32);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-42, 0);
  ctx.lineTo(-10, 0);
  ctx.moveTo(10, 0);
  ctx.lineTo(42, 0);
  ctx.moveTo(0, -42);
  ctx.lineTo(0, -10);
  ctx.moveTo(0, 10);
  ctx.lineTo(0, 42);
  ctx.stroke();

  const label = isArtillery ? '🔥 点击呼叫炮火齐射' : '🥁 点击召唤急援先锋';
  ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(0,0,0,0.92)';
  ctx.lineWidth = 3.2;
  ctx.strokeText(label, 0, -48);
  ctx.fillStyle = '#fff5d6';
  ctx.fillText(label, 0, -48);
  ctx.restore();
}

/**
 * Builds deterministic 9–11-vertex irregular angular rock polygon vertices seeded by `uid`.
 */
function buildBoulderVertices(uid: number, baseR: number): Array<{ x: number; y: number }> {
  const count = 9 + (Math.abs(uid) % 3); // 9, 10, or 11 natural rock facets
  const verts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < count; i++) {
    const baseA = (i * Math.PI * 2) / count;
    const aJitter = Math.sin(uid * 3.17 + i * 2.41) * 0.14;
    const rScale = 0.8 + 0.32 * (0.5 + 0.5 * Math.sin(uid * 1.93 + i * 3.73));
    const ang = baseA + aJitter;
    const rad = baseR * rScale;
    verts.push({ x: Math.cos(ang) * rad, y: Math.sin(ang) * rad });
  }
  return verts;
}

/**
 * Renders a photorealistic tumbling 3D faceted siege boulder (`boulder`) with tier-specific materiality:
 * - Lv.1 Plain Granite (`!isFire && !isMeteor`): 100% rough sunlit granite polyhedron (ZERO orange ring!)
 * - Lv.2–3 Fire Boulder (`applyStatus === 'fire'`): charred granite wrapped in iron straps + glowing magma fissures + smoke
 * - Lv.4 Meteorite (`extraStatus === 'water'`): jagged obsidian basalt + molten gold magma cracks + supersonic shock cone
 */
function drawBoulderProjectile(ctx: CanvasRenderingContext2D, p: Projectile, time: number): void {
  const tier = p.boulderTier ?? 1;
  const isMeteor = p.extraStatus === 'water' || tier >= 4;
  const isFire = !isMeteor && (p.applyStatus === 'fire' || tier >= 2);
  const isPlainGranite = !isFire && !isMeteor;

  // Parabolic progress (works seamlessly for both rightward player & leftward rival trebuchets!)
  let prog = 0.5;
  let lift = 0;
  if (p.startX !== undefined && p.targetX !== undefined && p.arcHeight) {
    const span = Math.abs(p.targetX - p.startX);
    const traveled = Math.abs(p.x - p.startX);
    prog = span > 1 ? Math.max(0, Math.min(1, traveled / span)) : 0.5;
    lift = Math.sin(prog * Math.PI) * p.arcHeight;
  }

  // Perspective depth scale: swells from 0.86 -> 1.24 at parabolic apex for visceral volume!
  const apexSin = Math.sin(prog * Math.PI);
  const perspScale = 0.86 + apexSin * 0.38;
  const dirX = p.vx >= 0 ? 1 : -1;

  // 1. Subtle landing-zone stone impact warning ring during final 35% descent!
  if (prog > 0.65 && p.targetX !== undefined && p.targetY !== undefined) {
    const landU = (prog - 0.65) / 0.35;
    const warnR = Math.max(12, (p.splashRadius || 48) * (0.72 - landU * 0.34));
    ctx.save();
    ctx.strokeStyle = isMeteor
      ? `rgba(255, 198, 86, ${0.22 + landU * 0.48})`
      : isFire
      ? `rgba(255, 134, 58, ${0.2 + landU * 0.42})`
      : `rgba(226, 214, 192, ${0.18 + landU * 0.38})`;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.ellipse(p.targetX, p.targetY + 6, warnR, warnR * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(p.x, p.y);

  // 2. Altitude-reactive dynamic ground shadow (soft & wide at apex, tight & dark right before smash!)
  const shRx = (12.5 + lift * 0.045) * (isMeteor ? 1.16 : 1);
  const shRy = shRx * 0.42;
  const shAlpha = Math.max(0.14, 0.48 - lift * 0.0028);
  ctx.fillStyle = `rgba(10, 8, 5, ${shAlpha})`;
  ctx.beginPath();
  ctx.ellipse(0, 12, shRx, shRy, 0, 0, Math.PI * 2);
  ctx.fill();

  // Elevate to airborne stone position
  ctx.translate(0, -lift);

  const baseR = (isMeteor ? 14.8 : isFire ? 12.8 : 12.6) * perspScale;
  const flightAng = Math.atan2(p.vy - Math.cos(prog * Math.PI) * (p.arcHeight ?? 70) * 1.4, p.vx);

  // 3. Tier-specific flight trails BEHIND the sculpted stone (never obscuring the stone facets!)
  if (isPlainGranite) {
    // Faint aerodynamic pale wind-whoosh arcs + falling grey dust chips (ZERO fire/orange!)
    ctx.save();
    ctx.rotate(flightAng);
    ctx.strokeStyle = 'rgba(228, 222, 210, 0.38)';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(2, 0, baseR + 3.2, -0.72, 0.72);
    ctx.stroke();

    // 3 tiny flaking granite dust chips trailing behind
    for (let c = 0; c < 3; c++) {
      const cp = (time * 4.2 + c * 0.33 + p.uid * 0.19) % 1;
      const cx = -baseR * 0.9 - cp * 22;
      const cy = Math.sin(p.uid + c * 2.5) * 6 + cp * 5;
      ctx.fillStyle = c % 2 === 0 ? `rgba(168, 158, 144, ${(1 - cp) * 0.65})` : `rgba(116, 108, 96, ${(1 - cp) * 0.55})`;
      ctx.fillRect(cx - 1.5, cy - 1.5, 2.8, 2.4);
    }
    ctx.restore();
  } else {
    // Layered charcoal smoke plumes + leaping molten sparks trailing behind Fire/Meteor boulders
    ctx.save();
    ctx.rotate(flightAng);
    for (let s = 0; s < 4; s++) {
      const sp = (time * 3.4 + s * 0.25 + p.uid * 0.13) % 1;
      const sx = -baseR * 0.7 - sp * 34;
      const sy = Math.sin(time * 12 + s * 2.1 + p.uid) * (3 + sp * 5);
      const sr = (4.5 + sp * 7.5) * perspScale;
      const sa = Math.sin(sp * Math.PI) * (isMeteor ? 0.52 : 0.42);
      const sg = ctx.createRadialGradient(sx, sy, 1, sx, sy, sr);
      sg.addColorStop(0, `rgba(38, 30, 26, ${sa})`);
      sg.addColorStop(1, 'rgba(20, 16, 14, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalCompositeOperation = 'lighter';
    for (let e = 0; e < (isMeteor ? 6 : 4); e++) {
      const ep = (time * 5.2 + e * 0.18 + p.uid * 0.23) % 1;
      const ex = -baseR * 0.5 - ep * 32;
      const ey = ((e % 2 === 0 ? 1 : -1) * (3 + (e % 3) * 3.5)) * (0.5 + ep * 0.6);
      const ea = (1 - ep) * 0.92;
      ctx.fillStyle = isMeteor
        ? e % 2 === 0
          ? `rgba(255, 244, 178, ${ea})`
          : `rgba(255, 166, 46, ${ea})`
        : e % 2 === 0
        ? `rgba(255, 224, 128, ${ea})`
        : `rgba(255, 108, 32, ${ea})`;
      ctx.beginPath();
      ctx.arc(ex, ey, (2.1 - ep * 1.1) * perspScale, 0, Math.PI * 2);
      ctx.fill();
    }

    // Tier 4 Meteorite supersonic shockwave air-cone slicing ahead of the obsidian boulder!
    if (isMeteor) {
      ctx.strokeStyle = 'rgba(255, 232, 148, 0.78)';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(3, 0, baseR + 4.5, -0.88, 0.88);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 138, 42, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(6, 0, baseR + 8, -0.68, 0.68);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4. Tumbling 9–11-Vertex Sculpted 3D Rock Polyhedron!
  const tumbleRot = dirX * (time * 6.2 + p.uid * 1.7);
  const verts = buildBoulderVertices(p.uid, baseR);

  ctx.save();
  ctx.rotate(tumbleRot);

  // Build main irregular polygon path
  const tracePoly = () => {
    ctx.beginPath();
    ctx.moveTo(verts[0].x, verts[0].y);
    for (let i = 1; i < verts.length; i++) ctx.lineTo(verts[i].x, verts[i].y);
    ctx.closePath();
  };

  // Volumetric top-left sunlit -> mid-tone -> deep underside rock shading
  // Note: counter-rotate lighting vector so top-left sun stays consistent even as boulder tumbles!
  const sunX = Math.cos(-tumbleRot - 2.35) * baseR;
  const sunY = Math.sin(-tumbleRot - 2.35) * baseR;
  const bodyGrad = ctx.createLinearGradient(sunX, sunY, -sunX, -sunY);
  if (isMeteor) {
    bodyGrad.addColorStop(0, '#726a7a');
    bodyGrad.addColorStop(0.42, '#342f3d');
    bodyGrad.addColorStop(0.78, '#1b1822');
    bodyGrad.addColorStop(1, '#0d0b12');
  } else if (isFire) {
    bodyGrad.addColorStop(0, '#9c8f80');
    bodyGrad.addColorStop(0.45, '#5d534a');
    bodyGrad.addColorStop(0.8, '#332d28');
    bodyGrad.addColorStop(1, '#1d1916');
  } else {
    // 100% Authentic Natural Rough Granite Shading (warm lit grey -> cool granite -> deep dark cleft)
    bodyGrad.addColorStop(0, '#beb3a3');
    bodyGrad.addColorStop(0.28, '#8d8273');
    bodyGrad.addColorStop(0.58, '#6f665a');
    bodyGrad.addColorStop(0.82, '#4b443c');
    bodyGrad.addColorStop(1, '#29241f');
  }

  tracePoly();
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Clip interior sculpted stone facets, ridge highlights, cracks & mineral speckles cleanly inside rock!
  ctx.save();
  tracePoly();
  ctx.clip();

  // Facet 1: Sunlit chiseled polygonal plane
  ctx.fillStyle = isMeteor
    ? 'rgba(136, 126, 152, 0.34)'
    : isFire
    ? 'rgba(176, 162, 146, 0.36)'
    : 'rgba(218, 210, 196, 0.44)';
  ctx.beginPath();
  ctx.moveTo(verts[0].x, verts[0].y);
  ctx.lineTo(verts[1].x, verts[1].y);
  ctx.lineTo(verts[2].x, verts[2].y);
  ctx.lineTo(verts[3].x * 0.45, verts[3].y * 0.45);
  ctx.lineTo(-baseR * 0.12, -baseR * 0.08);
  ctx.closePath();
  ctx.fill();

  // Facet 2: Deep shadowed underside shear plane
  const half = Math.floor(verts.length * 0.5);
  ctx.fillStyle = 'rgba(20, 16, 13, 0.48)';
  ctx.beginPath();
  ctx.moveTo(verts[half].x, verts[half].y);
  ctx.lineTo(verts[(half + 1) % verts.length].x, verts[(half + 1) % verts.length].y);
  ctx.lineTo(verts[(half + 2) % verts.length].x, verts[(half + 2) % verts.length].y);
  ctx.lineTo(baseR * 0.14, baseR * 0.12);
  ctx.closePath();
  ctx.fill();

  // Facet 3: Mid angular granite shelf + crisp pale chisel ridge edge
  ctx.strokeStyle = isMeteor ? 'rgba(182, 174, 202, 0.38)' : 'rgba(232, 224, 212, 0.42)';
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(verts[0].x * 0.85, verts[0].y * 0.85);
  ctx.lineTo(-baseR * 0.1, -baseR * 0.08);
  ctx.lineTo(verts[3].x * 0.65, verts[3].y * 0.65);
  ctx.stroke();

  if (isPlainGranite) {
    // Deep weathered dark-brown granite fracture cracks + tiny mineral speckles
    ctx.strokeStyle = 'rgba(30, 24, 18, 0.72)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-baseR * 0.48, -baseR * 0.25);
    ctx.lineTo(-baseR * 0.04, baseR * 0.08);
    ctx.lineTo(baseR * 0.42, baseR * 0.34);
    ctx.moveTo(-baseR * 0.04, baseR * 0.08);
    ctx.lineTo(baseR * 0.22, -baseR * 0.44);
    ctx.stroke();

    for (let m = 0; m < 6; m++) {
      const ma = p.uid * 1.1 + m * 1.08;
      const mr = baseR * (0.22 + (m % 3) * 0.22);
      ctx.fillStyle = m % 2 === 0 ? 'rgba(228, 222, 210, 0.48)' : 'rgba(38, 32, 26, 0.56)';
      ctx.beginPath();
      ctx.arc(Math.cos(ma) * mr, Math.sin(ma) * mr, 1.05 + (m % 2) * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (isFire) {
    // Crisscrossed charred forged-iron binding hoops + incandescent crimson-orange magma seams!
    ctx.strokeStyle = '#1b1a1e';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-baseR, -baseR * 0.15);
    ctx.quadraticCurveTo(0, -baseR * 0.32, baseR, -baseR * 0.12);
    ctx.moveTo(-baseR * 0.15, -baseR);
    ctx.quadraticCurveTo(baseR * 0.26, 0, -baseR * 0.12, baseR);
    ctx.stroke();

    // Glowing fire crevices bleeding out of rock fractures (keeps 3D rock faces clearly visible!)
    ctx.strokeStyle = '#ff6822';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-baseR * 0.55, baseR * 0.2);
    ctx.lineTo(0, -baseR * 0.06);
    ctx.lineTo(baseR * 0.52, -baseR * 0.3);
    ctx.moveTo(0, -baseR * 0.06);
    ctx.lineTo(baseR * 0.28, baseR * 0.5);
    ctx.stroke();

    ctx.strokeStyle = '#ffe588';
    ctx.lineWidth = 0.9;
    ctx.stroke();
  } else {
    // Tier 4 Obsidian Meteorite: searing molten-gold magma cracks coursing through volcanic glass
    ctx.strokeStyle = '#ff8c28';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-baseR * 0.68, -baseR * 0.28);
    ctx.lineTo(-baseR * 0.06, baseR * 0.05);
    ctx.lineTo(baseR * 0.62, baseR * 0.38);
    ctx.moveTo(-baseR * 0.06, baseR * 0.05);
    ctx.lineTo(baseR * 0.38, -baseR * 0.55);
    ctx.moveTo(-baseR * 0.06, baseR * 0.05);
    ctx.lineTo(-baseR * 0.32, baseR * 0.58);
    ctx.stroke();

    ctx.strokeStyle = '#fff5b8';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  ctx.restore(); // end interior rock clip

  // Crisp subtle natural contour rim (dark rock edge for plain granite — NEVER orange!)
  tracePoly();
  ctx.strokeStyle = isMeteor
    ? 'rgba(255, 198, 92, 0.52)'
    : isFire
    ? 'rgba(42, 32, 26, 0.78)'
    : 'rgba(34, 29, 24, 0.68)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.restore(); // end tumble rotation
  ctx.restore(); // end boulder transform
}

function drawProjectiles(ctx: CanvasRenderingContext2D, game: GameEngine, time: number): void {
  const fogActive = game.isFogActive();
  for (const p of game.projectiles) {
    if (fogActive && p.fromEnemy && game.getFogAtWorld(p.x, p.y) < 2) continue;
    if (p.kind === 'flame_wave') {
      drawLandFlameWave(ctx, p.x, p.y, Math.atan2(p.vy, p.vx), time, p.uid);
      continue;
    }
    if (p.kind === 'boulder') {
      drawBoulderProjectile(ctx, p, time);
      continue;
    }
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.kind === 'fireboat') {
      // Roaring burning fireboat with additive blaze
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(0, 0, 6, 0, 0, 48);
      g.addColorStop(0, 'rgba(255, 220, 110, 0.85)');
      g.addColorStop(0.5, 'rgba(255, 95, 25, 0.55)');
      g.addColorStop(1, 'rgba(200, 30, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#5e2112';
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-26, 10);
      ctx.lineTo(28, 10);
      ctx.lineTo(18, -9);
      ctx.lineTo(-18, -9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ff9f2e';
      ctx.beginPath();
      ctx.arc(-4, -12, 12 + Math.sin(time * 24) * 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'water_wave') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const wg = ctx.createRadialGradient(0, 0, 4, 0, 0, 34);
      wg.addColorStop(0, 'rgba(180, 245, 255, 0.9)');
      wg.addColorStop(0.55, 'rgba(48, 185, 255, 0.65)');
      wg.addColorStop(1, 'rgba(20, 120, 220, 0)');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (p.kind === 'arrow' || p.kind === 'fire_arrow') {
      // Sculpted Real Arrow: wooden shaft + sharp steel triangular tip + twin tail feathers!
      const ang = Math.atan2(p.vy, p.vx);
      ctx.rotate(ang);
      const isFireArrow = p.kind === 'fire_arrow';

      // Subtle motion wind wake behind fletching
      const wakeGrad = ctx.createLinearGradient(-26, 0, -10, 0);
      wakeGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      wakeGrad.addColorStop(
        1,
        isFireArrow
          ? 'rgba(255, 168, 56, 0.45)'
          : p.fromEnemy
          ? 'rgba(255, 96, 104, 0.34)'
          : 'rgba(255, 240, 198, 0.38)'
      );
      ctx.strokeStyle = wakeGrad;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-26, 0);
      ctx.lineTo(-10, 0);
      ctx.stroke();

      // Tapered hardwood arrow shaft
      ctx.strokeStyle = p.fromEnemy ? '#3d2a20' : '#855a2e';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(8, 0);
      ctx.stroke();

      // Twin angled fletching feathers (Enemy: crimson feathers; Ally: ivory-gold feathers)
      ctx.fillStyle = p.fromEnemy ? '#d63642' : '#f2e4c2';
      ctx.beginPath();
      ctx.moveTo(-13.5, 0);
      ctx.lineTo(-17.5, -3.6);
      ctx.lineTo(-10.5, -2.6);
      ctx.lineTo(-8.2, 0);
      ctx.lineTo(-10.5, 2.6);
      ctx.lineTo(-17.5, 3.6);
      ctx.closePath();
      ctx.fill();

      // Razor triangular forged-steel arrowhead
      ctx.fillStyle = p.fromEnemy ? '#969eaa' : '#eaf2fb';
      ctx.strokeStyle = p.fromEnemy ? '#363a42' : '#5e6b7a';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(14.5, 0);
      ctx.lineTo(6.5, -3.2);
      ctx.lineTo(8.2, 0);
      ctx.lineTo(6.5, 3.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Blazing fire tip + faint curling smoke wisp on `fire_arrow`
      if (isFireArrow) {
        ctx.fillStyle = 'rgba(42, 34, 30, 0.36)';
        ctx.beginPath();
        ctx.arc(-6, Math.sin(time * 24 + p.uid) * 2.2, 3.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const fg = ctx.createRadialGradient(11, 0, 1, 11, 0, 11);
        fg.addColorStop(0, 'rgba(255, 250, 200, 0.95)');
        fg.addColorStop(0.45, 'rgba(255, 138, 36, 0.75)');
        fg.addColorStop(1, 'rgba(220, 40, 12, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(11, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (p.kind === 'sniper_arrow') {
      // 流金重甲穿云矢: Gilded armor-piercing heavy arrow + spiral wind-breaking shock rings!
      const ang = Math.atan2(p.vy, p.vx);
      ctx.rotate(ang);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const grad = ctx.createLinearGradient(-40, 0, 18, 0);
      grad.addColorStop(0, 'rgba(255, 212, 82, 0)');
      grad.addColorStop(0.55, 'rgba(255, 206, 78, 0.75)');
      grad.addColorStop(1, 'rgba(255, 252, 215, 0.95)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-40, 0);
      ctx.lineTo(14, 0);
      ctx.stroke();

      // Twin spiraling wind-breaking shock rings encircling the heavy shaft
      for (let r = 0; r < 2; r++) {
        const rx = -4 - r * 12 + Math.sin(time * 26 + p.uid + r) * 1.5;
        ctx.strokeStyle = r === 0 ? 'rgba(255, 244, 184, 0.85)' : 'rgba(255, 198, 72, 0.56)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(rx, 0, 2.8, 6.8 + r * 2.2, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // Heavy bronze-gold arrow body + sculpted broad armor-piercing head
      ctx.strokeStyle = '#d4a23e';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.lineTo(10, 0);
      ctx.stroke();

      ctx.fillStyle = '#ffe588';
      ctx.beginPath();
      ctx.moveTo(-19, 0);
      ctx.lineTo(-24, -4.4);
      ctx.lineTo(-14, -2.8);
      ctx.lineTo(-12, 0);
      ctx.lineTo(-14, 2.8);
      ctx.lineTo(-24, 4.4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fff8d4';
      ctx.strokeStyle = '#c48622';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(9, -4.4);
      ctx.lineTo(11.5, 0);
      ctx.lineTo(9, 4.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'wind_blade') {
      // 双层碧青月牙风刃 + 卷风细纹
      const ang = Math.atan2(p.vy, p.vx);
      ctx.rotate(ang);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Outer jade-cyan crescent scythe
      ctx.strokeStyle = 'rgba(72, 234, 220, 0.88)';
      ctx.lineWidth = 4.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-6, 0, 18, -0.95, 0.95);
      ctx.stroke();

      // Inner razor white-jade core crescent
      ctx.strokeStyle = 'rgba(224, 255, 250, 0.96)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(-4, 0, 15.5, -0.82, 0.82);
      ctx.stroke();

      // Swirling trailing wind filaments
      for (let f = -1; f <= 1; f += 2) {
        const wy = f * 8;
        ctx.strokeStyle = 'rgba(130, 246, 236, 0.58)';
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        ctx.moveTo(6, wy * 0.7);
        ctx.quadraticCurveTo(-10, wy + Math.sin(time * 24 + p.uid + f) * 4, -28, wy * 0.4);
        ctx.stroke();
      }
      ctx.restore();
    } else if (p.kind === 'lightning_orb') {
      // 核心电浆球 + 环绕锯齿电弧
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const pulse = 0.82 + 0.18 * Math.sin(time * 28 + p.uid);
      const lg = ctx.createRadialGradient(0, 0, 2, 0, 0, 20);
      lg.addColorStop(0, `rgba(255, 255, 255, ${0.96 * pulse})`);
      lg.addColorStop(0.35, `rgba(176, 138, 255, ${0.86 * pulse})`);
      lg.addColorStop(0.7, `rgba(104, 198, 255, ${0.42 * pulse})`);
      lg.addColorStop(1, 'rgba(92, 64, 235, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();

      // 3 crackling jagged lightning arcs orbiting the plasma core
      for (let a = 0; a < 3; a++) {
        const baseA = time * 14 + a * ((Math.PI * 2) / 3) + p.uid;
        const r = 11.5;
        const x1 = Math.cos(baseA) * r;
        const y1 = Math.sin(baseA) * r;
        const x2 = Math.cos(baseA + 1.35) * r;
        const y2 = Math.sin(baseA + 1.35) * r;
        const mx = (x1 + x2) * 0.5 + Math.sin(time * 42 + a * 3) * 4.5;
        const my = (y1 + y2) * 0.5 + Math.cos(time * 38 + a * 2) * 4.5;

        ctx.strokeStyle = a % 2 === 0 ? '#e6f6ff' : '#d29eff';
        ctx.lineWidth = 1.65;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(mx, my);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      ctx.restore();
    } else if (p.kind === 'frost_bolt') {
      // 多棱蓝白冰晶冰锥 + 霜雾
      const ang = Math.atan2(p.vy, p.vx);
      ctx.rotate(ang);

      // Trailing pale frost mist puffs
      ctx.save();
      for (let m = 0; m < 3; m++) {
        const mx = -12 - m * 8;
        const my = Math.sin(time * 18 + p.uid + m * 1.9) * 3;
        const fg = ctx.createRadialGradient(mx, my, 1, mx, my, 8 - m * 1.5);
        fg.addColorStop(0, `rgba(216, 250, 255, ${0.42 - m * 0.1})`);
        fg.addColorStop(1, 'rgba(116, 214, 255, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(mx, my, 8 - m * 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Multi-faceted hexagonal blue-white icicle spearhead
      const iceGrad = ctx.createLinearGradient(-14, -5, 16, 5);
      iceGrad.addColorStop(0, '#46a8e8');
      iceGrad.addColorStop(0.5, '#b8f2ff');
      iceGrad.addColorStop(1, '#ffffff');
      ctx.fillStyle = iceGrad;
      ctx.beginPath();
      ctx.moveTo(17, 0);
      ctx.lineTo(4, -5.2);
      ctx.lineTo(-10, -3.2);
      ctx.lineTo(-15, 0);
      ctx.lineTo(-10, 3.2);
      ctx.lineTo(4, 5.2);
      ctx.closePath();
      ctx.fill();

      // Specular crystalline ridge line
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-13, 0);
      ctx.lineTo(15, 0);
      ctx.moveTo(4, -5.0);
      ctx.lineTo(0, 0);
      ctx.lineTo(4, 5.0);
      ctx.stroke();
    } else if (p.kind === 'sword_beam') {
      // 寒光半月刀气弧
      const ang = Math.atan2(p.vy, p.vx);
      ctx.rotate(ang);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Trailing energy sweep wash
      const sg = ctx.createLinearGradient(-22, 0, 14, 0);
      sg.addColorStop(0, 'rgba(255, 255, 255, 0)');
      sg.addColorStop(0.55, p.color || '#88e8ff');
      sg.addColorStop(1, '#ffffff');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(-4, 0, 21, -1.05, 1.05);
      ctx.quadraticCurveTo(4, 0, -4 + Math.cos(-1.05) * 21, Math.sin(-1.05) * 21);
      ctx.closePath();
      ctx.fill();

      // Razor bright steel-white blade crescent edge
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-4, 0, 21, -1.02, 1.02);
      ctx.stroke();
      ctx.restore();
    } else if (p.kind === 'chakram') {
      ctx.rotate(time * 22);
      ctx.strokeStyle = '#ffe066';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#fff8dc';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 10, -0.8, 1.2);
      ctx.stroke();
      ctx.strokeStyle = '#6be6ff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 13, 2.2, 3.6);
      ctx.stroke();
    } else if (p.kind === 'petal_ribbon') {
      const ang = Math.atan2(p.vy, p.vx);
      ctx.rotate(ang);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-26, Math.sin(time * 22) * 5);
      ctx.quadraticCurveTo(-8, -Math.sin(time * 22) * 7, 12, 0);
      ctx.stroke();
      ctx.fillStyle = '#ffd6eb';
      ctx.beginPath();
      ctx.ellipse(6, -4, 4, 2.2, 0.4, 0, Math.PI * 2);
      ctx.ellipse(-6, 5, 3.5, 2, -0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'meteor_arrow') {
      const ang = Math.atan2(p.vy, p.vx);
      ctx.rotate(ang);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const mg = ctx.createRadialGradient(0, 0, 4, 0, 0, 34);
      mg.addColorStop(0, 'rgba(255, 248, 195, 0.95)');
      mg.addColorStop(0.5, 'rgba(255, 168, 42, 0.65)');
      mg.addColorStop(1, 'rgba(255, 80, 10, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const grad = ctx.createLinearGradient(-46, 0, 18, 0);
      grad.addColorStop(0, 'rgba(255, 110, 20, 0)');
      grad.addColorStop(0.6, '#ff9f2e');
      grad.addColorStop(1, '#ffffff');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-46, 0);
      ctx.lineTo(18, 0);
      ctx.stroke();
    } else {
      const ang = Math.atan2(p.vy, p.vx);
      ctx.rotate(ang);
      const grad = ctx.createLinearGradient(-18, 0, 12, 0);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.6, p.color);
      grad.addColorStop(1, '#ffffff');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.lineTo(12, 0);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawVfx(
  ctx: CanvasRenderingContext2D,
  game: GameEngine,
  viewMinX = -200,
  viewMaxX = 4000,
  viewMinY = -200,
  viewMaxY = 2400
): void {
  // 1. Tactical Command Click Ripples (`game.vfx.ripples`)
  if (game.vfx.ripples.length > 0) {
    ctx.save();
    for (const r of game.vfx.ripples) {
      if (r.x < viewMinX || r.x > viewMaxX || r.y < viewMinY || r.y > viewMaxY) continue;
      const u = Math.max(0, Math.min(1, 1 - r.life / Math.max(0.01, r.maxLife)));
      const alpha = (1 - u) * 0.86;
      const rx = Math.max(4, r.radius);
      const ry = rx * 0.56;

      ctx.strokeStyle = r.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = Math.max(1.1, 2.6 * (1 - u * 0.55));
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Inner crisp companion ring
      if (u < 0.72) {
        ctx.globalAlpha = (1 - u / 0.72) * 0.62;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, rx * 0.58, ry * 0.58, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 2. Melee Weapon Crescent Slash Arcs
  for (const s of game.vfx.slashes) {
    if (s.x < viewMinX || s.x > viewMaxX || s.y < viewMinY || s.y > viewMaxY) continue;
    const p = 1 - s.life / s.maxLife;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.globalAlpha = Math.max(0, (1 - p) * 0.9);
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 7 * (1 - p * 0.5);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, s.radius * (0.82 + p * 0.28), -1.05, 1.05);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, s.radius * (0.85 + p * 0.25), -0.85, 0.85);
    ctx.stroke();
    ctx.restore();
  }

  // 3. Solid / Translucent Physical Debris (`shape === 'rock' | 'smoke'`) rendered in normal source-over mode
  for (const p of game.vfx.particles) {
    if (p.shape !== 'rock' && p.shape !== 'smoke') continue;
    if (p.x < viewMinX || p.x > viewMaxX || p.y < viewMinY || p.y > viewMaxY) continue;
    if (p.shape === 'rock') {
      const sz = Math.max(2, p.size);
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot ?? 0);

      // Irregular 5-sided chiseled granite fragment with sunlit bevel highlight!
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(-sz, -sz * 0.28);
      ctx.lineTo(-sz * 0.32, -sz * 0.92);
      ctx.lineTo(sz * 0.86, -sz * 0.52);
      ctx.lineTo(sz * 0.96, sz * 0.42);
      ctx.lineTo(-sz * 0.22, sz * 0.88);
      ctx.closePath();
      ctx.fill();

      // Sunlit upper-left chisel highlight facet
      ctx.strokeStyle = 'rgba(232, 224, 210, 0.55)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(-sz, -sz * 0.28);
      ctx.lineTo(-sz * 0.32, -sz * 0.92);
      ctx.lineTo(sz * 0.86, -sz * 0.52);
      ctx.stroke();
      ctx.restore();
    } else {
      // Layered soft dust/smoke puff (avoids creating 50+ per-frame CanvasGradient objects!)
      const sr = Math.max(2.5, p.size);
      const a = Math.max(0, Math.min(1, p.alpha * 0.72));
      ctx.save();
      ctx.fillStyle = p.color;
      ctx.globalAlpha = a * 0.4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, sr, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = a * 0.65;
      ctx.beginPath();
      ctx.arc(p.x, p.y, sr * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // 4. Additive Energy Shockwaves, Lightning Arcs & Spark/Circle Particles
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const w of game.vfx.waves) {
    if (w.x + w.radius < viewMinX || w.x - w.radius > viewMaxX || w.y + w.radius < viewMinY || w.y - w.radius > viewMaxY) continue;
    ctx.globalAlpha = Math.max(0, w.life / w.maxLife) * 0.85;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
    ctx.strokeStyle = w.color;
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  // Multi-layered Lightning Arcs (outer bloom + pure white electric core)
  for (const arc of game.vfx.arcs) {
    ctx.globalAlpha = Math.max(0, arc.life / arc.maxLife);
    ctx.strokeStyle = arc.color;
    ctx.lineWidth = 7;
    ctx.beginPath();
    arc.points.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    arc.points.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.stroke();
  }

  // Glowing Sparks & Energy Circles
  for (const p of game.vfx.particles) {
    if (p.shape === 'rock' || p.shape === 'smoke') continue;
    if (p.x < viewMinX || p.x > viewMaxX || p.y < viewMinY || p.y > viewMaxY) continue;
    ctx.globalAlpha = Math.max(0, p.alpha);
    if (p.shape === 'spark') {
      const spd = Math.hypot(p.vx, p.vy);
      const len = Math.max(p.size * 2.4, Math.min(16, spd * 0.055));
      const invSpd = spd > 0.001 ? len / spd : 0;
      const tx = p.x - p.vx * invSpd;
      const ty = p.y - p.vy * invSpd;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1.2, p.size * 0.72);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // 5. Crisp Pop-In Elastic Floating Combat Texts (0..16% lifetime bouncy pop-in!)
  if (game.vfx.texts.length > 0) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.9)';
    ctx.lineWidth = 3.2;
    let lastFontSize = -1;
    for (const t of game.vfx.texts) {
      if (t.x < viewMinX || t.x > viewMaxX || t.y < viewMinY || t.y > viewMaxY) continue;
      const elapsedFrac = Math.max(0, Math.min(1, 1 - t.life / Math.max(0.01, t.maxLife)));
      let popScale = 1;
      if (elapsedFrac < 0.16) {
        const u = elapsedFrac / 0.16;
        popScale = u < 0.58 ? 0.62 + (u / 0.58) * 0.62 : 1.24 - ((u - 0.58) / 0.42) * 0.24;
      }

      if (t.size !== lastFontSize) {
        lastFontSize = t.size;
        ctx.font = `bold ${t.size}px "Microsoft YaHei", sans-serif`;
      }
      ctx.globalAlpha = Math.min(1, (t.life / Math.max(0.01, t.maxLife)) * 1.45);
      if (popScale !== 1) {
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.scale(popScale, popScale);
        ctx.strokeText(t.text, 0, 0);
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, 0, 0);
        ctx.restore();
      } else {
        ctx.strokeText(t.text, t.x, t.y);
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, t.x, t.y);
      }
    }
    ctx.restore();
  }
}

interface WorldEventWeatherTimers {
  harvestSec: number;
  eastWindSec: number;
  floodSec: number;
  allianceDiscountSec?: number;
}

/**
 * v3.7.0 Lightweight Screen-Space Dynamic World Event Weather & Atmosphere (ZERO `ctx.filter`, locked 60 FPS):
 * - `eastWindSec > 0`: Sweeping warm golden-amber East Wind ribbons & windborne sparks
 * - `harvestSec > 0`: Shimmering golden harvest sunlight motes & warm 4-point glints
 * - `floodSec > 0`: Slanted silver river-flood rain streaks & crisp water-drop splash ripples
 */
function drawWorldEventAtmosphere(
  ctx: CanvasRenderingContext2D,
  buffs: WorldEventWeatherTimers,
  time: number,
  quality: EffectiveRenderQuality = 'ultra'
): void {
  const eastWindSec = Math.max(0, Number(buffs.eastWindSec) || 0);
  const harvestSec = Math.max(0, Number(buffs.harvestSec) || 0);
  const floodSec = Math.max(0, Number(buffs.floodSec) || 0);
  if (eastWindSec <= 0 && harvestSec <= 0 && floodSec <= 0) return;

  const qScale = quality === 'medium' ? 0.5 : quality === 'high' ? 0.78 : 1.0;

  // 1. Sweeping Warm East Wind Streaks (`东南东风`)
  if (eastWindSec > 0) {
    const fade = Math.min(1, eastWindSec / 2.0);
    const ribbonCount = Math.max(4, Math.round(9 * qScale));
    const sparkCount = Math.max(6, Math.round(16 * qScale));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (let i = 0; i < ribbonCount; i++) {
      const speed = 420 + (i % 4) * 115;
      const span = VIEW_W + 420;
      const headX = VIEW_W + 180 - ((time * speed + i * 263) % span);
      const baseY = 48 + ((i * 61) % (STAGE_H - 96));
      const len = 135 + (i % 3) * 58;
      const arch = Math.sin(time * 3.8 + i * 1.7) * 16;
      const alpha = (0.16 + 0.08 * Math.sin(time * 4.5 + i)) * fade;

      const wg = ctx.createLinearGradient(headX, baseY, headX + len, baseY + 26);
      wg.addColorStop(0, 'rgba(255, 226, 138, 0)');
      wg.addColorStop(0.35, i % 3 === 0 ? `rgba(176, 246, 224, ${alpha})` : `rgba(255, 212, 118, ${alpha})`);
      wg.addColorStop(0.75, `rgba(255, 168, 72, ${alpha * 0.65})`);
      wg.addColorStop(1, 'rgba(255, 148, 48, 0)');
      ctx.strokeStyle = wg;
      ctx.lineWidth = i % 2 === 0 ? 2.4 : 1.55;
      ctx.beginPath();
      ctx.moveTo(headX, baseY);
      ctx.quadraticCurveTo(headX + len * 0.5, baseY + 11 + arch, headX + len, baseY + 26);
      ctx.stroke();
    }

    // Windborne golden-amber ember leaves streaming diagonally
    for (let k = 0; k < sparkCount; k++) {
      const px = VIEW_W + 24 - ((time * (260 + (k % 5) * 48) + k * 97) % (VIEW_W + 48));
      const py = ((k * 43 - time * (32 + (k % 3) * 14)) % STAGE_H + STAGE_H) % STAGE_H;
      const a = (0.34 + 0.24 * Math.sin(time * 7 + k * 1.9)) * fade;
      ctx.fillStyle = k % 3 === 0 ? `rgba(255, 244, 182, ${a})` : `rgba(255, 178, 78, ${a})`;
      ctx.beginPath();
      ctx.ellipse(px, py, 3.2, 1.35, -0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 2. Shimmering Golden Harvest Motes (`丰年瑞雪 / 黄金丰收`)
  if (harvestSec > 0) {
    const fade = Math.min(1, harvestSec / 2.0);
    const moteCount = Math.max(10, Math.round(24 * qScale));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Subtle warm golden canopy sun-wash across top third
    const topWash = ctx.createLinearGradient(0, 0, 0, STAGE_H * 0.45);
    topWash.addColorStop(0, `rgba(255, 220, 110, ${0.095 * fade})`);
    topWash.addColorStop(0.55, `rgba(248, 186, 72, ${0.04 * fade})`);
    topWash.addColorStop(1, 'rgba(248, 186, 72, 0)');
    ctx.fillStyle = topWash;
    ctx.fillRect(0, 0, VIEW_W, STAGE_H * 0.45);

    for (let i = 0; i < moteCount; i++) {
      const x = ((i * 157 + Math.sin(time * 0.9 + i * 1.4) * 34) % VIEW_W + VIEW_W) % VIEW_W;
      const y = (time * (22 + (i % 4) * 8) + i * 53) % STAGE_H;
      const twinkle = 0.42 + 0.58 * Math.max(0, Math.sin(time * 4.2 + i * 2.3));
      const a = twinkle * 0.62 * fade;
      const r = 1.8 + (i % 3) * 0.9;

      const mg = ctx.createRadialGradient(x, y, 0.5, x, y, r * 3.1);
      mg.addColorStop(0, `rgba(255, 248, 198, ${a})`);
      mg.addColorStop(0.5, `rgba(255, 206, 86, ${a * 0.52})`);
      mg.addColorStop(1, 'rgba(255, 178, 48, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(x, y, r * 3.1, 0, Math.PI * 2);
      ctx.fill();

      // Occasional crisp 4-point golden harvest sparkle cross
      if (i % 3 === 0 && twinkle > 0.72) {
        ctx.strokeStyle = `rgba(255, 248, 206, ${a * 0.9})`;
        ctx.lineWidth = 1.0;
        const arm = 4.2 + (i % 2) * 1.8;
        ctx.beginPath();
        ctx.moveTo(x - arm, y);
        ctx.lineTo(x + arm, y);
        ctx.moveTo(x, y - arm);
        ctx.lineTo(x, y + arm);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 3. Slanted Silver River-Flood Rain Streaks (`暴雨涨江`)
  if (floodSec > 0) {
    const fade = Math.min(1, floodSec / 2.0);
    const rainCount = Math.max(24, Math.round(54 * qScale));
    const splashCount = Math.max(4, Math.round(10 * qScale));
    ctx.save();

    // Cool silver-slate storm wash
    ctx.fillStyle = `rgba(18, 38, 56, ${0.14 * fade})`;
    ctx.fillRect(0, 0, VIEW_W, STAGE_H);

    // Crisp slanted silver-cyan rain streaks
    ctx.lineCap = 'round';
    for (let i = 0; i < rainCount; i++) {
      const speedY = 640 + (i % 5) * 95;
      const slantX = -0.26;
      const len = 18 + (i % 4) * 7;
      const rawY = (time * speedY + i * 79) % (STAGE_H + 60);
      const y = rawY - 30;
      const x = ((i * 131 + rawY * slantX + (i % 7) * 19) % (VIEW_W + 80) + (VIEW_W + 80)) % (VIEW_W + 80) - 40;
      const a = (0.18 + (i % 3) * 0.09) * fade;
      ctx.strokeStyle = i % 4 === 0 ? `rgba(218, 244, 255, ${a})` : `rgba(176, 214, 236, ${a})`;
      ctx.lineWidth = i % 4 === 0 ? 1.35 : 0.95;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len * slantX, y + len);
      ctx.stroke();
    }

    // Crisp ground rain-splash ripples in lower battlefield half
    if (quality !== 'medium') {
      for (let s = 0; s < splashCount; s++) {
        const sp = (time * 2.4 + s * 0.17) % 1;
        const sx = ((s * 211 + Math.floor(time * 2.4 + s * 0.17) * 97) % (VIEW_W - 80)) + 40;
        const sy = STAGE_H * 0.42 + ((s * 83 + Math.floor(time * 2.4 + s * 0.17) * 53) % (STAGE_H * 0.52));
        const rx = 2.5 + sp * 9.5;
        const a = (1 - sp) * 0.36 * fade;
        ctx.strokeStyle = `rgba(206, 240, 255, ${a})`;
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.ellipse(sx, sy, rx, rx * 0.38, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

function drawAtmosphere(
  ctx: CanvasRenderingContext2D,
  time: number,
  cameraX: number,
  cameraY: number,
  mapTheme: string,
  lowPower = false,
  quality: EffectiveRenderQuality = 'ultra'
): void {
  // Medium quality (Steam Deck / 60 FPS budget): skip sunlight shafts & ambient mote loops, retain subtle vignette
  if (quality !== 'medium') {
    ctx.save();
    // 1. Cinematic Golden-Hour Directional NW Sunlight Wash + Radial Sky-Bloom (warm NW sun -> cool SE depth!)
    ctx.globalCompositeOperation = 'lighter';
    const washGrad = ctx.createLinearGradient(0, 0, VIEW_W * 0.88, STAGE_H * 0.92);
    if (mapTheme === 'yangtze_river') {
      washGrad.addColorStop(0, 'rgba(255, 232, 172, 0.062)');
      washGrad.addColorStop(0.45, 'rgba(148, 228, 244, 0.036)');
      washGrad.addColorStop(1, 'rgba(20, 48, 72, 0)');
    } else if (mapTheme === 'mountain_valley') {
      washGrad.addColorStop(0, 'rgba(255, 212, 146, 0.068)');
      washGrad.addColorStop(0.48, 'rgba(176, 216, 178, 0.032)');
      washGrad.addColorStop(1, 'rgba(28, 34, 42, 0)');
    } else if (mapTheme === 'frontier_bastion') {
      washGrad.addColorStop(0, 'rgba(255, 234, 168, 0.064)');
      washGrad.addColorStop(0.48, 'rgba(198, 224, 146, 0.028)');
      washGrad.addColorStop(1, 'rgba(28, 38, 28, 0)');
    } else {
      washGrad.addColorStop(0, 'rgba(255, 224, 142, 0.072)');
      washGrad.addColorStop(0.5, 'rgba(240, 186, 98, 0.032)');
      washGrad.addColorStop(1, 'rgba(42, 30, 16, 0)');
    }
    ctx.fillStyle = washGrad;
    ctx.fillRect(0, 0, VIEW_W, STAGE_H);

    // Soft NW corner golden-hour atmospheric sun-bloom (pure radial gradient, zero ctx.filter)
    const sunBloom = ctx.createRadialGradient(
      VIEW_W * 0.06,
      -STAGE_H * 0.08,
      20,
      VIEW_W * 0.08,
      STAGE_H * 0.02,
      VIEW_W * 0.56
    );
    if (mapTheme === 'yangtze_river') {
      sunBloom.addColorStop(0, 'rgba(255, 240, 196, 0.085)');
      sunBloom.addColorStop(0.5, 'rgba(168, 230, 245, 0.032)');
      sunBloom.addColorStop(1, 'rgba(120, 196, 230, 0)');
    } else if (mapTheme === 'mountain_valley') {
      sunBloom.addColorStop(0, 'rgba(255, 228, 172, 0.085)');
      sunBloom.addColorStop(0.52, 'rgba(182, 218, 176, 0.032)');
      sunBloom.addColorStop(1, 'rgba(120, 156, 140, 0)');
    } else {
      sunBloom.addColorStop(0, 'rgba(255, 226, 150, 0.092)');
      sunBloom.addColorStop(0.52, 'rgba(244, 182, 92, 0.034)');
      sunBloom.addColorStop(1, 'rgba(200, 130, 56, 0)');
    }
    ctx.fillStyle = sunBloom;
    ctx.fillRect(0, 0, VIEW_W, STAGE_H);

    // 2. Biome-adapted multi-shaft slanted golden Tyndall God-Rays from top-left sun
    const rayPalette =
      mapTheme === 'yangtze_river'
        ? ['rgba(165, 228, 255, 0.085)', 'rgba(255, 204, 134, 0.036)', 'rgba(120, 190, 240, 0)']
        : mapTheme === 'mountain_valley'
        ? ['rgba(255, 200, 132, 0.085)', 'rgba(225, 142, 86, 0.035)', 'rgba(190, 100, 60, 0)']
        : mapTheme === 'frontier_bastion'
        ? ['rgba(240, 248, 185, 0.085)', 'rgba(168, 228, 148, 0.034)', 'rgba(140, 210, 130, 0)']
        : ['rgba(255, 218, 136, 0.09)', 'rgba(255, 190, 96, 0.036)', 'rgba(255, 180, 90, 0)'];

    const shaftScale = quality === 'high' ? 0.58 : 1.0;
    const rayShift = Math.sin(time * 0.35) * 18;
    const shafts = [
      { x0: -40 + rayShift, w0: 360, x1: 210 + rayShift, w1: 520, a: 1.0 * shaftScale },
      { x0: 390 - rayShift * 0.7, w0: 210, x1: 690 - rayShift * 0.7, w1: 360, a: 0.62 * shaftScale }
    ];
    for (const sh of shafts) {
      const beamGrad = ctx.createLinearGradient(sh.x0, 0, sh.x1 + sh.w1 * 0.5, STAGE_H * 0.92);
      beamGrad.addColorStop(0, rayPalette[0]);
      beamGrad.addColorStop(0.52, rayPalette[1]);
      beamGrad.addColorStop(1, rayPalette[2]);
      ctx.globalAlpha = sh.a;
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(sh.x0, 0);
      ctx.lineTo(sh.x0 + sh.w0, 0);
      ctx.lineTo(sh.x1 + sh.w1, STAGE_H);
      ctx.lineTo(sh.x1, STAGE_H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 3. Yangtze translucent drifting river-mist veil bands (`ultra` only)
    if (mapTheme === 'yangtze_river' && quality === 'ultra') {
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      for (let b = 0; b < 3; b++) {
        const bx = (((b * 460 + time * (11 + b * 3) - cameraX * 0.25) % (VIEW_W + 320)) + (VIEW_W + 320)) % (VIEW_W + 320) - 160;
        const by = 96 + b * 168 + Math.sin(time * 0.55 + b) * 16 - (cameraY * 0.12) % 40;
        const mg = ctx.createRadialGradient(bx, by, 10, bx, by, 175);
        mg.addColorStop(0, 'rgba(220, 242, 248, 0.065)');
        mg.addColorStop(1, 'rgba(196, 232, 242, 0)');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.ellipse(bx, by, 175, 42, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 4. Map-specific ambient drifting particles (`ultra`: 100%, `high`: ~60%, mobile `lowPower`: 50%)
    const step = lowPower ? 2 : 1;
    for (let i = 0; i < AMBIENT_MOTES.length; i += step) {
      if (quality === 'high' && (i % 5 === 1 || i % 5 === 3)) continue;
      const m = AMBIENT_MOTES[i];
      const pulse = 0.35 + 0.38 * Math.sin(time * 2.6 + m.x);
      if (mapTheme === 'mountain_valley') {
        // Sculpted crimson & burnished-gold autumn maple leaves descending diagonally through the gorge
        const mx = (((m.x + time * (m.vx * 0.95) - cameraX * 0.48) % VIEW_W) + VIEW_W) % VIEW_W;
        const my = (((m.y + time * (11 + (i % 4) * 3.5) + Math.sin(time * 2.2 + i) * 10 - cameraY * 0.36) % STAGE_H) + STAGE_H) % STAGE_H;
        const sz = m.size * 1.45;
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.translate(mx, my);
        ctx.rotate(time * (1.35 + (i % 3) * 0.4) + i);
        ctx.scale(1, 0.65 + 0.35 * Math.cos(time * 3.1 + i));
        ctx.fillStyle =
          i % 3 === 0
            ? `rgba(218, 66, 42, ${0.46 + pulse * 0.34})`
            : i % 3 === 1
            ? `rgba(238, 148, 52, ${0.44 + pulse * 0.32})`
            : `rgba(186, 44, 34, ${0.42 + pulse * 0.3})`;
        ctx.beginPath();
        ctx.moveTo(0, -sz * 2.0);
        ctx.lineTo(sz * 0.7, -sz * 0.6);
        ctx.lineTo(sz * 2.0, -sz * 0.5);
        ctx.lineTo(sz * 0.85, sz * 0.45);
        ctx.lineTo(sz * 1.25, sz * 1.65);
        ctx.lineTo(0, sz * 0.85);
        ctx.lineTo(-sz * 1.25, sz * 1.65);
        ctx.lineTo(-sz * 0.85, sz * 0.45);
        ctx.lineTo(-sz * 2.0, -sz * 0.5);
        ctx.lineTo(-sz * 0.7, -sz * 0.6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (mapTheme === 'yangtze_river') {
        // Floating pale willow fluff, shimmering river surface glints & warm naval-camp fire embers
        const mx = (((m.x + time * m.vx - cameraX * 0.45) % VIEW_W) + VIEW_W) % VIEW_W;
        const my = (((m.y + time * (m.isEmber ? m.vy * 1.5 : 5.5) + Math.sin(time * 2.0 + i) * 7 - cameraY * 0.32) % STAGE_H) + STAGE_H) % STAGE_H;
        if (m.isEmber) {
          ctx.fillStyle = `rgba(255, 138, 48, ${pulse * 0.76})`;
          ctx.beginPath();
          ctx.arc(mx, my, m.size * 1.15, 0, Math.PI * 2);
          ctx.fill();
        } else if (i % 3 === 0) {
          // Soft drifting pale-ivory Yangtze willow fluff (`江南柳絮`)
          ctx.fillStyle = `rgba(242, 250, 246, ${pulse * 0.52})`;
          ctx.beginPath();
          ctx.arc(mx, my, m.size * 1.25, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(175, 238, 255, ${pulse * 0.44})`;
          ctx.fillRect(mx - m.size * 2.4, my, m.size * 4.8, 1.4);
        }
      } else if (mapTheme === 'frontier_bastion') {
        // Highland meadow wind pollen + subtle distant watchtower hearth embers
        const mx = (((m.x + time * (m.vx * 1.15) - cameraX * 0.45) % VIEW_W) + VIEW_W) % VIEW_W;
        const my = (((m.y + (m.isEmber ? time * m.vy * 1.15 : Math.sin(time * 1.8 + i) * 18) - cameraY * 0.32) % STAGE_H) + STAGE_H) % STAGE_H;
        ctx.fillStyle = m.isEmber
          ? `rgba(255, 164, 72, ${pulse * 0.66})`
          : i % 3 === 0
          ? `rgba(172, 248, 168, ${pulse * 0.52})`
          : `rgba(255, 242, 178, ${pulse * 0.46})`;
        ctx.beginPath();
        ctx.arc(mx, my, m.size * 1.08, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Loess Pass: warm sunlit golden dust motes & gentle battlefield embers
        const mx = (((m.x + time * m.vx - cameraX * 0.45) % VIEW_W) + VIEW_W) % VIEW_W;
        const my = (((m.y + time * m.vy - cameraY * 0.34) % STAGE_H) + STAGE_H) % STAGE_H;
        ctx.fillStyle = m.isEmber
          ? `rgba(255, 152, 58, ${pulse * 0.72})`
          : `rgba(255, 234, 182, ${pulse * 0.48})`;
        ctx.beginPath();
        ctx.arc(mx, my, m.size * 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Biome-harmonized cinematic perimeter vignette framing (warm umber / alpine indigo / maritime navy)
  const vig = ctx.createRadialGradient(
    VIEW_W / 2,
    STAGE_H / 2,
    VIEW_W * 0.36,
    VIEW_W / 2,
    STAGE_H / 2,
    VIEW_W * 0.66
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  const vigAlpha = quality === 'medium' ? 0.24 : 0.34;
  const vigEdge =
    mapTheme === 'yangtze_river'
      ? `rgba(6, 16, 26, ${vigAlpha})`
      : mapTheme === 'mountain_valley'
      ? `rgba(8, 12, 20, ${vigAlpha})`
      : `rgba(12, 8, 4, ${vigAlpha})`;
  vig.addColorStop(1, vigEdge);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW_W, STAGE_H);
}

function drawEdgePanHints(
  ctx: CanvasRenderingContext2D,
  game: GameEngine,
  time: number,
  colorblindMode = false
): void {
  const pulse = 0.45 + 0.25 * Math.sin(time * 4.5);
  const fogActive = game.isFogActive();
  ctx.save();
  // Left edge scroll chevron when scrolled right
  if (game.cameraX > 12) {
    const offscreenLeftThreat = game.enemies.some(
      (e) => e.hp > 0 && e.x < game.cameraX + 12 && (!fogActive || game.getFogAtWorld(e.x, e.y) >= 2)
    );
    ctx.fillStyle = offscreenLeftThreat
      ? colorblindMode
        ? `rgba(235, 122, 16, ${0.78 + 0.18 * Math.sin(time * 12)})`
        : `rgba(220, 45, 45, ${0.72 + 0.2 * Math.sin(time * 12)})`
      : `rgba(20, 14, 9, ${pulse * 0.8})`;
    ctx.strokeStyle = offscreenLeftThreat
      ? colorblindMode
        ? '#140904'
        : '#ff9999'
      : 'rgba(247, 206, 104, 0.55)';
    ctx.lineWidth = offscreenLeftThreat && colorblindMode ? 2.0 : 1.4;
    ctx.beginPath();
    ctx.roundRect(8, STAGE_H / 2 - 22, 24, 44, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = offscreenLeftThreat ? '#fff' : '#f7ce68';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('◀', 20, STAGE_H / 2 + 5);
  }

  // Right edge scroll chevron when more battlefield exists to the right
  const maxCamX = game.getMaxCameraX();
  if (game.cameraX < maxCamX - 12) {
    const visRight = game.cameraX + game.getVisibleWorldW();
    const offscreenRightEnemies = game.enemies.filter(
      (e) => e.hp > 0 && e.x > visRight - 12 && (!fogActive || game.getFogAtWorld(e.x, e.y) >= 2)
    );
    const hasRightAlert = offscreenRightEnemies.length > 0 || game.getIncomingLaneWarnings().length > 0;
    ctx.fillStyle = hasRightAlert
      ? colorblindMode
        ? `rgba(228, 114, 14, ${0.72 + 0.18 * Math.sin(time * 10)})`
        : `rgba(185, 38, 34, ${0.65 + 0.2 * Math.sin(time * 10)})`
      : `rgba(20, 14, 9, ${pulse * 0.8})`;
    ctx.strokeStyle = hasRightAlert
      ? colorblindMode
        ? '#140904'
        : '#ffd166'
      : 'rgba(247, 206, 104, 0.55)';
    ctx.lineWidth = hasRightAlert && colorblindMode ? 2.0 : 1.4;
    ctx.beginPath();
    ctx.roundRect(VIEW_W - 32, STAGE_H / 2 - 22, 24, 44, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = hasRightAlert ? '#fff4d6' : '#f7ce68';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('▶', VIEW_W - 20, STAGE_H / 2 + 5);
    if (offscreenRightEnemies.length > 0) {
      ctx.font = 'bold 10px sans-serif';
      ctx.fillStyle = '#ffd166';
      ctx.fillText(`${offscreenRightEnemies.length}`, VIEW_W - 20, STAGE_H / 2 + 18);
    }
  }

  // Top & Bottom 2D continent edge scroll/offscreen-threat chevrons when vertical panning is active!
  const rv = rtsView(game);
  const visH = getVisibleWorldH(game);
  const worldH = getWorldH(game);
  const maxCamY =
    typeof rv.getMaxCameraY === 'function' ? rv.getMaxCameraY() : Math.max(0, worldH - visH);

  if (maxCamY > 12) {
    // Top edge scroll chevron (`▲`) when scrolled south
    if (game.cameraY > 12) {
      const offscreenTopEnemies = game.enemies.filter(
        (e) => e.hp > 0 && e.y < game.cameraY + 12 && (!fogActive || game.getFogAtWorld(e.x, e.y) >= 2)
      );
      const hasTopAlert = offscreenTopEnemies.length > 0;
      ctx.fillStyle = hasTopAlert
        ? colorblindMode
          ? `rgba(235, 122, 16, ${0.76 + 0.18 * Math.sin(time * 11)})`
          : `rgba(215, 42, 42, ${0.7 + 0.2 * Math.sin(time * 11)})`
        : `rgba(20, 14, 9, ${pulse * 0.8})`;
      ctx.strokeStyle = hasTopAlert
        ? colorblindMode
          ? '#140904'
          : '#ff9999'
        : 'rgba(247, 206, 104, 0.55)';
      ctx.lineWidth = hasTopAlert && colorblindMode ? 2.0 : 1.4;
      const bw = hasTopAlert ? 58 : 44;
      ctx.beginPath();
      ctx.roundRect(VIEW_W / 2 - bw / 2, 8, bw, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = hasTopAlert ? '#fff4d6' : '#f7ce68';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(hasTopAlert ? `▲ ${offscreenTopEnemies.length}` : '▲', VIEW_W / 2, 23);
    }

    // Bottom edge scroll chevron (`▼`) when more continent extends south
    if (game.cameraY < maxCamY - 12) {
      const visBottom = game.cameraY + visH;
      const offscreenBotEnemies = game.enemies.filter(
        (e) => e.hp > 0 && e.y > visBottom - 12 && (!fogActive || game.getFogAtWorld(e.x, e.y) >= 2)
      );
      const hasBotAlert = offscreenBotEnemies.length > 0;
      ctx.fillStyle = hasBotAlert
        ? colorblindMode
          ? `rgba(235, 122, 16, ${0.76 + 0.18 * Math.sin(time * 11)})`
          : `rgba(215, 42, 42, ${0.7 + 0.2 * Math.sin(time * 11)})`
        : `rgba(20, 14, 9, ${pulse * 0.8})`;
      ctx.strokeStyle = hasBotAlert
        ? colorblindMode
          ? '#140904'
          : '#ff9999'
        : 'rgba(247, 206, 104, 0.55)';
      ctx.lineWidth = hasBotAlert && colorblindMode ? 2.0 : 1.4;
      const bw = hasBotAlert ? 58 : 44;
      ctx.beginPath();
      ctx.roundRect(VIEW_W / 2 - bw / 2, STAGE_H - 30, bw, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = hasBotAlert ? '#fff4d6' : '#f7ce68';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(hasBotAlert ? `▼ ${offscreenBotEnemies.length}` : '▼', VIEW_W / 2, STAGE_H - 15);
    }
  }
  ctx.restore();
}

function drawBanner(
  ctx: CanvasRenderingContext2D,
  game: GameEngine,
  viewportOffsetX = 0,
  viewportWidth = VIEW_W
): void {
  const alpha = Math.min(1, game.vfx.bannerTimer * 1.8);
  ctx.save();
  ctx.globalAlpha = alpha;

  const centerX = viewportOffsetX + viewportWidth * 0.5;
  const compact = viewportWidth < 680;
  const bw = compact ? Math.max(260, viewportWidth - 20) : 660;
  const bx = centerX - bw * 0.5;
  const by = compact ? 112 : 82;
  const bh = compact ? 74 : 86;

  // Lacquer & gold cinematic splash bar
  const grad = ctx.createLinearGradient(bx, by, bx + bw, by);
  grad.addColorStop(0, 'rgba(18, 12, 9, 0.1)');
  grad.addColorStop(0.15, 'rgba(22, 14, 10, 0.92)');
  grad.addColorStop(0.85, 'rgba(22, 14, 10, 0.92)');
  grad.addColorStop(1, 'rgba(18, 12, 9, 0.1)');
  ctx.fillStyle = grad;
  ctx.fillRect(bx, by, bw, bh);

  ctx.strokeStyle = game.vfx.bannerColor;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(bx + (compact ? 14 : 40), by);
  ctx.lineTo(bx + bw - (compact ? 14 : 40), by);
  ctx.moveTo(bx + (compact ? 14 : 40), by + bh);
  ctx.lineTo(bx + bw - (compact ? 14 : 40), by + bh);
  ctx.stroke();

  // Render hero cut-in badges on left/right of combo banner (falls back to hero sprite when portraits are split out!)
  const matchedCombo = COMBO_DEFS.find((c) => game.vfx.bannerText.includes(c.ultName));
  if (matchedCombo) {
    const avatarSize = compact ? 44 : 68;
    const avatarRad = avatarSize * 0.5;
    matchedCombo.heroes.forEach((heroId, idx) => {
      const pImg =
        assets.get(`portrait_${heroId}` as AssetKey) ??
        assets.get(`hero_${heroId}` as AssetKey);
      if (!pImg) return;
      const px = compact
        ? idx % 2 === 0
          ? bx + 10 + idx * 14
          : bx + bw - avatarSize - 10 - (idx - 1) * 14
        : idx % 2 === 0
        ? bx + 54 + idx * 34
        : bx + bw - 122 - (idx - 1) * 34;
      const py = by + (bh - avatarSize) * 0.5;
      ctx.save();
      ctx.beginPath();
      ctx.arc(px + avatarRad, py + avatarRad, avatarRad - 1, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#241811';
      ctx.fillRect(px, py, avatarSize, avatarSize);
      ctx.drawImage(pImg, px, py, avatarSize, avatarSize);
      ctx.restore();
      ctx.strokeStyle = matchedCombo.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px + avatarRad, py + avatarRad, avatarRad - 1, 0, Math.PI * 2);
      ctx.stroke();
    });
  }

  const maxTextW = compact ? bw - 110 : bw - 180;
  ctx.textAlign = 'center';
  ctx.fillStyle = game.vfx.bannerColor;
  ctx.font = compact ? 'bold 20px "KaiTi", "STKaiti", serif' : 'bold 28px "KaiTi", "STKaiti", serif';
  ctx.strokeStyle = 'rgba(0,0,0,0.9)';
  ctx.lineWidth = 3.5;
  ctx.strokeText(game.vfx.bannerText, centerX, by + (compact ? 32 : 39), maxTextW);
  ctx.fillText(game.vfx.bannerText, centerX, by + (compact ? 32 : 39), maxTextW);

  ctx.fillStyle = '#f8ecd4';
  ctx.font = compact ? '11.5px "Microsoft YaHei", sans-serif' : '13.5px "Microsoft YaHei", sans-serif';
  ctx.fillText(game.vfx.bannerSub, centerX, by + (compact ? 56 : 68), bw - 28);
  ctx.restore();
}

function drawEmoteBanner(ctx: CanvasRenderingContext2D, game: GameEngine): void {
  const b = game.activeEmoteBanner;
  if (!b || b.timer <= 0) return;
  const elapsed = Math.max(0, b.maxTimer - b.timer);
  const enterT = Math.min(1, elapsed / 0.24);
  const easeOut = 1 - Math.pow(1 - enterT, 3);
  const fadeOut = Math.min(1, b.timer / 0.45);
  const alpha = Math.min(enterT * 1.4, fadeOut);

  const isSelf = b.from === 'self';
  const bw = 274;
  const bh = 54;
  const slideOffset = (1 - easeOut) * (isSelf ? -90 : 90);
  // Shift rival emote pennant cleanly left of `#spy-intel-card` in dual-base mode across all viewports (1100..1440px)!
  const rightMargin = !isSelf && game.isDualBaseMode() && game.spyIntel ? 396 : 24;
  const bx = isSelf ? 24 + slideOffset : VIEW_W - bw - rightMargin + slideOffset;
  const by = 184;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  // Carved Three Kingdoms war-pennant backdrop
  const bgGrad = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
  if (isSelf) {
    bgGrad.addColorStop(0, 'rgba(16, 44, 34, 0.94)');
    bgGrad.addColorStop(1, 'rgba(20, 26, 18, 0.92)');
  } else {
    bgGrad.addColorStop(0, 'rgba(44, 16, 18, 0.94)');
    bgGrad.addColorStop(1, 'rgba(24, 14, 14, 0.92)');
  }
  ctx.fillStyle = bgGrad;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 10);
  ctx.fill();

  // Outer gilded border & inner accent line
  ctx.strokeStyle = b.color || (isSelf ? '#6df29c' : '#ff6b6b');
  ctx.lineWidth = 2;
  ctx.stroke();

  // Accent pennant strip on leading edge
  ctx.fillStyle = isSelf ? '#4ce396' : '#ff595e';
  ctx.beginPath();
  ctx.roundRect(isSelf ? bx + 2 : bx + bw - 8, by + 6, 6, bh - 12, 3);
  ctx.fill();

  // Left crest circle with emote icon
  const iconCx = isSelf ? bx + 34 : bx + 30;
  const iconCy = by + bh / 2;
  ctx.fillStyle = isSelf ? 'rgba(76, 227, 150, 0.18)' : 'rgba(255, 92, 96, 0.2)';
  ctx.beginPath();
  ctx.arc(iconCx, iconCy, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(247, 206, 104, 0.65)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.font = '18px "Segoe UI Emoji", "Apple Color Emoji", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.fillText(b.icon, iconCx, iconCy + 1);

  // Sender tag + military command speech
  const textX = iconCx + 26;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 10.5px "Microsoft YaHei", sans-serif';
  ctx.fillStyle = isSelf ? '#93f7c2' : '#ffabab';
  ctx.fillText(isSelf ? `【${b.senderName}】军令` : `【${b.senderName}】传令`, textX, by + 19);

  ctx.font = 'bold 16px "KaiTi", "STKaiti", "Microsoft YaHei", serif';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
  ctx.lineWidth = 3;
  ctx.strokeText(b.text, textX, by + 42);
  ctx.fillStyle = '#fff5d6';
  ctx.fillText(b.text, textX, by + 42);

  ctx.restore();
}
