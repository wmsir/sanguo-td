import { getBuildingTierSpec } from '../data/buildings';
import { COMBO_DEFS } from '../data/combos';
import { HERO_DEFS } from '../data/heroes';
import { sound } from '../engine/audio';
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
import { AssetKey, assets } from './assets';
import {
  drawAllySprite,
  drawArtisanSprite,
  drawBuildingSprite,
  drawEnemySprite,
  drawFocusTargetMarker,
  drawHeroSprite,
  drawLandFlameWave,
  drawResourceOrb,
  drawRivalBuildingSprite,
  drawRivalHeroSprite,
  drawSiegeTacticVfx,
  drawSiegeWallEmbellishments,
  drawSpySprite,
  drawStrategicOutpost,
  drawSupplyCrate,
  drawWastelandPlot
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

// Cached seamless stitched panoramas keyed per mapTheme+worldW+enemyFortressX+src:
// Supports both 15-col Classic (2080x560) and 26-col Red-Alert Dual-Base (3224x560) with ZERO internal seams!
const cachedPanoramas = new Map<string, HTMLCanvasElement>();

function getStitchedPanorama(
  mapImg: HTMLImageElement,
  cacheKey: string,
  worldW: number,
  enemyFortressX: number
): HTMLCanvasElement {
  const fullKey = `${cacheKey}|${worldW}|${enemyFortressX}|${mapImg.src}`;
  const hit = cachedPanoramas.get(fullKey);
  if (hit) return hit;

  const off = document.createElement('canvas');
  off.width = worldW;
  off.height = STAGE_H;
  const octx = off.getContext('2d')!;

  const iw = mapImg.naturalWidth;
  const ih = mapImg.naturalHeight;

  // 1. Seamless Open Battlefield Band [160 .. enemyFortressX + 56] underneath both feathered walls!
  // Alternating mirrored segments of the pure mid-field band [0.22..0.76] guarantee zero internal seams at any width!
  const srcMidX = Math.round(iw * 0.22);
  const srcMidW = Math.round(iw * 0.54);
  const fieldStart = 160;
  const fieldEnd = Math.min(worldW, enemyFortressX + 56);
  const segW = 425;
  let segIdx = 0;
  for (let dx = fieldStart; dx < fieldEnd; dx += segW) {
    const drawW = Math.min(segW + 2, fieldEnd - dx);
    if (segIdx % 2 === 0) {
      octx.drawImage(mapImg, srcMidX, 0, srcMidW, ih, dx, 0, drawW, STAGE_H);
    } else {
      octx.save();
      octx.translate(dx + drawW, 0);
      octx.scale(-1, 1);
      octx.drawImage(mapImg, srcMidX, 0, srcMidW, ih, 0, 0, drawW, STAGE_H);
      octx.restore();
    }
    segIdx++;
  }

  // 2. Alpha-Feathered Left Han Citadel Wall [0 .. 228] (solid wall 0..178, smooth 50px alpha feather)
  const leftDstW = 228;
  const srcLeftW = Math.round(iw * 0.19);
  const leftTmp = document.createElement('canvas');
  leftTmp.width = leftDstW;
  leftTmp.height = STAGE_H;
  const lctx = leftTmp.getContext('2d')!;
  lctx.drawImage(mapImg, 0, 0, srcLeftW, ih, 0, 0, leftDstW, STAGE_H);
  lctx.globalCompositeOperation = 'destination-in';
  const leftFade = lctx.createLinearGradient(0, 0, leftDstW, 0);
  leftFade.addColorStop(0, 'rgba(0, 0, 0, 1)');
  leftFade.addColorStop(178 / leftDstW, 'rgba(0, 0, 0, 1)');
  leftFade.addColorStop(1, 'rgba(0, 0, 0, 0)');
  lctx.fillStyle = leftFade;
  lctx.fillRect(0, 0, leftDstW, STAGE_H);
  octx.drawImage(leftTmp, 0, 0);

  // 3. Alpha-Feathered Right Enemy Palisade [enemyFortressX - 24 .. worldW] (smooth 52px alpha feather)
  const rightDstX = Math.max(240, enemyFortressX - 24);
  const rightDstW = Math.max(64, worldW - rightDstX);
  const srcRightX = Math.round(iw * 0.785);
  const rightTmp = document.createElement('canvas');
  rightTmp.width = rightDstW;
  rightTmp.height = STAGE_H;
  const rctx = rightTmp.getContext('2d')!;
  rctx.drawImage(mapImg, srcRightX, 0, iw - srcRightX, ih, 0, 0, rightDstW, STAGE_H);
  rctx.globalCompositeOperation = 'destination-in';
  const rightFade = rctx.createLinearGradient(0, 0, rightDstW, 0);
  rightFade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  rightFade.addColorStop(Math.min(0.45, 52 / rightDstW), 'rgba(0, 0, 0, 1)');
  rightFade.addColorStop(1, 'rgba(0, 0, 0, 1)');
  rctx.fillStyle = rightFade;
  rctx.fillRect(0, 0, rightDstW, STAGE_H);
  octx.drawImage(rightTmp, rightDstX, 0);

  // Subtle warm tactical darkening wash baked once for crisp unit contrast
  const contrastWash = octx.createLinearGradient(0, 0, 0, STAGE_H);
  contrastWash.addColorStop(0, 'rgba(18, 12, 8, 0.14)');
  contrastWash.addColorStop(0.5, 'rgba(20, 14, 9, 0.05)');
  contrastWash.addColorStop(1, 'rgba(14, 9, 6, 0.22)');
  octx.fillStyle = contrastWash;
  octx.fillRect(0, 0, worldW, STAGE_H);

  // Strategic sector divider markers (Classic 15-col: [5, 10]; Dual-Base 26-col: [9, 17])
  const isDualBase = worldW > 2400;
  octx.save();
  octx.strokeStyle = isDualBase ? 'rgba(255, 220, 138, 0.22)' : 'rgba(255, 224, 155, 0.14)';
  octx.lineWidth = isDualBase ? 1.8 : 1.5;
  octx.setLineDash([8, 8]);
  for (const sectorCol of isDualBase ? [9, 17] : [5, 10]) {
    const sx = GRID_X + sectorCol * CELL_W;
    octx.beginPath();
    octx.moveTo(sx, GRID_Y);
    octx.lineTo(sx, GRID_Y + ROWS * CELL_H);
    octx.stroke();
  }
  octx.setLineDash([]);

  // Soft parchment-gold sector headers on 26-col Dual-Base Development Map
  if (isDualBase) {
    const zones = [
      { label: '西 · 我方基地', cx: GRID_X + 4.5 * CELL_W, color: 'rgba(144, 240, 186, 0.62)' },
      { label: '中 · 战略争夺区', cx: GRID_X + 13 * CELL_W, color: 'rgba(255, 224, 136, 0.64)' },
      { label: '东 · 敌方基地', cx: GRID_X + 21.5 * CELL_W, color: 'rgba(255, 150, 156, 0.62)' }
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

  cachedPanoramas.set(fullKey, off);
  return off;
}

export interface RenderGameOptions {
  lowPower?: boolean;
}

export function renderGame(
  ctx: CanvasRenderingContext2D,
  game: GameEngine,
  timeSec: number,
  options?: RenderGameOptions
): void {
  ctx.save();

  // Warm dark obsidian slate backdrop (visible cleanly as subtle top/bottom matte when zoomed out < 1.0x)
  ctx.fillStyle = '#140e0a';
  ctx.fillRect(0, 0, VIEW_W, STAGE_H);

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

  // 1. Photorealistic 2.5D Wide Biome Panorama Base (15-col 2080x560 or 26-col 3224x560 seamless Dual-Base!)
  const worldW = game.worldW;
  const enemyFortressX = game.enemyFortressX;
  const themeKey =
    game.selectedMapTheme === 'loess_pass'
      ? 'map_base'
      : (`map_${game.selectedMapTheme}` as AssetKey);
  const mapImg = assets.get(themeKey) ?? assets.get('map_base');
  if (mapImg) {
    const pano = getStitchedPanorama(mapImg, game.selectedMapTheme, worldW, enemyFortressX);
    const visX = Math.max(0, Math.min(worldW, Math.floor(game.cameraX) - 2));
    const visEnd = Math.min(worldW, Math.ceil(game.cameraX + game.getVisibleWorldW()) + 4);
    const visW = Math.max(0, visEnd - visX);
    if (visW > 0) {
      ctx.drawImage(pano, visX, 0, visW, STAGE_H, visX, 0, visW, STAGE_H);
    }
  } else {
    const bg = ctx.createLinearGradient(0, 0, worldW, STAGE_H);
    bg.addColorStop(0, '#30251a');
    bg.addColorStop(0.5, '#3d3021');
    bg.addColorStop(1, '#261a16');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, worldW, STAGE_H);
  }

  // Sculpted Antique Bronze Scroll Sandtable Frame & Coordinate Ticks when zoomed out (< 0.995x, down to 0.22x!)
  if (game.cameraZoom < 0.995) {
    drawSandtableScrollFrame(ctx, game, worldW);
  }

  // 2. Photorealistic Special Terrain Tiles (Water Shoals, Oil Grass, Stone Highlands) + Tactical Grid Markers
  drawGridAndTerrain(ctx, game, timeSec);

  // 2a. Col 0 City Wall Medical Camp Emerald Recovery Zone (visible when any deployed hero is wounded!)
  drawMedicalCampZone(ctx, game, timeSec);

  // 2b. Mid-Map Capturable Strategic Outposts (烽火据点)
  for (const op of game.outposts) {
    drawStrategicOutpost(ctx, op, timeSec);
  }

  // 3. Citadel & Enemy Fortress Dynamic Overlays (Braziers, Tech Glow, Damage Smoke, Sculpted HP Badges)
  drawFortressOverlays(ctx, game, timeSec);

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
  drawIncomingWarnings(ctx, game, timeSec);
  drawStrategyLaneAlert(ctx, game, timeSec);

  // 4. Synergy Bond Energy Leylines & Multi-Hero Co-op Focus Fire Arcs
  drawSynergyLines(ctx, game, timeSec);
  drawCoopFocusLinks(ctx, game, timeSec);

  // 4b. Inspected Unit Live Range & Aura Overlay
  drawSelectedRangeOverlay(ctx, game);

  // 5. Placement Hover Preview, Hero Reposition Preview, Commander Tactical Reticle & Guided Tutorial Highlight
  drawTutorialHighlights(ctx, game, timeSec);
  drawPlacementPreview(ctx, game);
  drawRepositionPreview(ctx, game, timeSec);
  drawCommanderReticle(ctx, game, timeSec);

  // 6. Depth-sorted 2.5D Entities (Player Buildings/Heroes/Allies + Rival Base/Ghosts + Visible Enemies)
  type DrawItem = { y: number; fn: () => void };
  const items: DrawItem[] = [];
  const fogActive = game.isFogActive();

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
          upgradeTargetLevel: b.upgradeTargetLevel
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

  for (const art of game.artisans) {
    items.push({
      y: art.y + 0.5,
      fn: () => drawArtisanSprite(ctx, art.x, art.y, art.state, art.facing, art.phase, timeSec)
    });
  }
  const speakingHeroId = sound.getSpeakingHeroId();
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

  for (const a of game.allies) {
    items.push({
      y: a.y + 2,
      fn: () => drawAllySprite(ctx, a, timeSec)
    });
  }
  for (const e of game.enemies) {
    // Strictly hide enemies shrouded inside unexplored/memory Fog of War (`fog < 2`)!
    if (fogActive && game.getFogAtWorld(e.x, e.y) < 2) continue;
    items.push({
      y: e.y + 3,
      fn: () => drawEnemySprite(ctx, e, timeSec)
    });
  }
  items.sort((a, b) => a.y - b.y);
  for (const item of items) {
    item.fn();
  }

  // 6b. Tactical Full-Army Focus Target Reticle (🎯 全军集火)
  if (game.focusEnemyUid !== null) {
    const focused = game.enemies.find((e) => e.uid === game.focusEnemyUid && e.hp > 0);
    if (focused && (!fogActive || game.getFogAtWorld(focused.x, focused.y) >= 2)) {
      drawFocusTargetMarker(ctx, focused.x, focused.y, focused.isBoss, timeSec);
    }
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

  // 8c. Stealth Spies (`game.spies`) rendered crisp above Fog of War so player tracks infiltration!
  for (const sp of game.spies) {
    if (sp.hp > 0) {
      drawSpySprite(ctx, sp, timeSec);
    }
  }

  // 9. Additive Combat VFX (Shockwaves, Multi-branch Lightning, Embers, Floating Damage)
  drawVfx(ctx, game);

  // 9b. Red-Alert Left-Drag Marquee Box Selection Rectangle (World Space)
  if (game.marqueeRect) {
    const rx = Math.min(game.marqueeRect.startX, game.marqueeRect.curX);
    const ry = Math.min(game.marqueeRect.startY, game.marqueeRect.curY);
    const rw = Math.abs(game.marqueeRect.curX - game.marqueeRect.startX);
    const rh = Math.abs(game.marqueeRect.curY - game.marqueeRect.startY);
    ctx.save();
    ctx.fillStyle = 'rgba(78, 224, 156, 0.16)';
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = '#58f2a8';
    ctx.lineWidth = 1.8 / game.cameraZoom;
    ctx.strokeRect(rx, ry, rw, rh);
    ctx.restore();
  }

  ctx.restore();
  // ==================== SCREEN SPACE (anchored to 1280x560 viewport) ====================

  // 10. Map-Specific Atmospheric Sunbeams, Biome Ambiance Particles & Vignette
  drawAtmosphere(ctx, timeSec, game.cameraX, game.selectedMapTheme, Boolean(options?.lowPower));

  // 10b. Red-Alert Scroll Edge Indicators & Offscreen Threat Arrows
  drawEdgePanHints(ctx, game, timeSec);

  // 10c. Active Foundry Masterwork Army-Wide Buff Pill
  if (game.masterworkBuffTimer > 0) {
    ctx.save();
    const label = `🔥 淬火神兵 · 全军+15%攻 (${Math.ceil(game.masterworkBuffTimer)}s)`;
    const pw = 232;
    const ph = 26;
    const px = VIEW_W / 2 - pw / 2;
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
    ctx.fillText(label, VIEW_W / 2, py + 17);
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

  // 11. Hero / Combo Cut-In Banner
  if (game.vfx.bannerTimer > 0) {
    drawBanner(ctx, game);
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

  ctx.restore();
}

function drawSandtableScrollFrame(
  ctx: CanvasRenderingContext2D,
  game: GameEngine,
  worldW: number
): void {
  const invZ = 1 / Math.max(0.22, game.cameraZoom);
  const strokeW = Math.min(8, Math.max(2, 2.0 * invZ));

  ctx.save();
  // Carved antique bronze outer scroll frame surrounding the full battlefield
  ctx.strokeStyle = 'rgba(214, 168, 86, 0.72)';
  ctx.lineWidth = strokeW;
  ctx.strokeRect(0, 0, worldW, STAGE_H);

  // Delicate inner champagne rule inset
  ctx.strokeStyle = 'rgba(255, 232, 168, 0.32)';
  ctx.lineWidth = Math.max(1, strokeW * 0.4);
  ctx.strokeRect(strokeW * 1.4, strokeW * 1.4, worldW - strokeW * 2.8, STAGE_H - strokeW * 2.8);

  // Left & Right scroll roller wood-and-bronze end bars
  const rollerW = Math.min(26, Math.max(10, 10 * invZ * 0.55));
  const rGradL = ctx.createLinearGradient(-rollerW, 0, 0, 0);
  rGradL.addColorStop(0, '#3a2210');
  rGradL.addColorStop(0.5, '#9e7236');
  rGradL.addColorStop(1, '#2a180c');
  ctx.fillStyle = rGradL;
  ctx.fillRect(-rollerW, -4, rollerW, STAGE_H + 8);
  ctx.fillRect(worldW, -4, rollerW, STAGE_H + 8);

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
  ctx.restore();
}

function drawStrategyLaneAlert(ctx: CanvasRenderingContext2D, game: GameEngine, time: number): void {
  const row = game.activeStrategyLane;
  if (row < 0 || row >= ROWS || game.activeStrategyAlertTimer <= 0) return;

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
  const cols = game.gridCols;
  const worldW = game.worldW;
  const enemyFortressX = game.enemyFortressX;

  ctx.save();

  let eastUnexploredCount = 0;
  let eastTotalCount = 0;

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < cols; c++) {
      const fog = game.getFogAtCell(r, c);
      if (c >= 17) {
        eastTotalCount++;
        if (fog === 0) eastUnexploredCount++;
      }
      if (fog === 2) continue;

      const x = GRID_X + c * CELL_W;
      const y = GRID_Y + r * CELL_H;

      if (fog === 1) {
        // Memory / Scouted Fog (`fog === 1`): soft translucent dark-slate mist keeping cyan blueprints legible
        ctx.fillStyle = 'rgba(12, 17, 24, 0.36)';
        ctx.fillRect(x, y, CELL_W + 0.5, CELL_H + 0.5);
      } else {
        // Unexplored Deep Ink-Wash Fog (`fog === 0`)
        ctx.fillStyle = 'rgba(9, 11, 15, 0.84)';
        ctx.fillRect(x, y, CELL_W + 0.5, CELL_H + 0.5);

        // Soft drifting Three Kingdoms ink-cloud swirl (pure radial gradient, zero ctx.filter)
        const driftX = Math.sin(time * 0.45 + r * 1.9 + c * 0.85) * 14;
        const driftY = Math.cos(time * 0.38 + r * 1.3 + c * 1.1) * 8;
        const cx = x + CELL_W * 0.5 + driftX;
        const cy = y + CELL_H * 0.5 + driftY;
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

  // Shroud eastern Enemy Fortress masonry when unrevealed (`spyRevealTimer <= 0` and col 25 unexplored)
  const eastWallFog = game.spyRevealTimer > 0 ? 2 : game.getFogAtCell(2, cols - 1);
  if (eastWallFog < 2) {
    ctx.fillStyle = eastWallFog === 1 ? 'rgba(12, 17, 24, 0.34)' : 'rgba(9, 11, 15, 0.76)';
    ctx.fillRect(enemyFortressX - 24, 0, worldW - (enemyFortressX - 24), STAGE_H - 76);
  }

  // Prompt over unexplored Eastern Enemy Base inviting player to dispatch a Spy (`[I]`)
  if (game.spyRevealTimer <= 0 && eastTotalCount > 0 && eastUnexploredCount >= eastTotalCount * 0.45) {
    const promptX = GRID_X + 21.5 * CELL_W;
    const promptY = GRID_Y + ROWS * CELL_H * 0.5;
    const pulse = 0.74 + 0.26 * Math.sin(time * 3.2);
    const label = '☁ 未知敌营 · 派间谍 [I] 侦察';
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

  // Active Full-Base Spy Recon Scanner Frame (`spyRevealTimer > 0`) framing cols 15..end!
  if (game.spyRevealTimer > 0) {
    const rx = GRID_X + 15 * CELL_W;
    const ry = GRID_Y - 4;
    const rw = enemyFortressX + 26 - rx;
    const rh = ROWS * CELL_H + 8;
    const pulse = 0.65 + 0.35 * Math.sin(time * 5.2);

    ctx.save();
    // Subtle cyan recon border + sweeping vertical radar beam
    ctx.strokeStyle = `rgba(82, 242, 255, ${0.78 * pulse})`;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([12, 6]);
    ctx.lineDashOffset = -time * 34;
    ctx.strokeRect(rx, ry, rw, rh);
    ctx.setLineDash([]);

    // Animated vertical cyan reconnaissance scan beam sweeping smoothly across eastern base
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

    // Glowing `🛰 间谍明视 · 剩余 Xs` Recon Pill centered at top of scanner frame
    const reconLabel = `🛰 间谍全图明视 · 剩余 ${Math.ceil(game.spyRevealTimer)}s`;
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

function drawIncomingWarnings(ctx: CanvasRenderingContext2D, game: GameEngine, time: number): void {
  const rows = game.getIncomingLaneWarnings();
  if (rows.length === 0) return;
  const enemyFortressX = game.enemyFortressX;
  const pulse = 0.58 + 0.42 * Math.sin(time * 11);
  const slide = Math.sin(time * 8) * 5;
  ctx.save();
  for (const r of rows) {
    const cy = GRID_Y + r * CELL_H + CELL_H / 2;
    const x = enemyFortressX - 18 + slide;

    // Subtle red danger lane wash telegraph near enemy camp edge
    const laneGrad = ctx.createLinearGradient(enemyFortressX - 150, cy, enemyFortressX, cy);
    laneGrad.addColorStop(0, 'rgba(235, 45, 45, 0)');
    laneGrad.addColorStop(1, `rgba(235, 45, 45, ${0.24 * pulse})`);
    ctx.fillStyle = laneGrad;
    ctx.fillRect(enemyFortressX - 150, GRID_Y + r * CELL_H + 6, 150, CELL_H - 12);

    ctx.globalAlpha = pulse;
    ctx.fillStyle = 'rgba(215, 36, 42, 0.92)';
    ctx.beginPath();
    ctx.moveTo(x - 19, cy);
    ctx.lineTo(x + 4, cy - 14);
    ctx.lineTo(x + 4, cy + 14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 1.6;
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
  const x = GRID_X + 2;
  const y = GRID_Y + 2;
  const w = CELL_W - 4;
  const h = ROWS * CELL_H - 4;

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

function drawGridAndTerrain(ctx: CanvasRenderingContext2D, game: GameEngine, time: number): void {
  const waterImg = assets.get('terrain_water');
  const oilImg = assets.get('terrain_oilgrass');
  const highlandImg = assets.get('terrain_highland');
  const mountainImg = assets.get('terrain_mountain' as AssetKey);
  const placingMode = game.selection !== null;

  const gridCols = game.gridCols;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < gridCols; c++) {
      const tile = game.tiles[r]?.[c];
      if (!tile) continue;
      const x = GRID_X + c * CELL_W;
      const y = GRID_Y + r * CELL_H;

      // Special Photorealistic Terrain Tiles
      if (tile.terrain === 'water') {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(x + 2, y + 2, CELL_W - 4, CELL_H - 4, 10);
        ctx.clip();
        if (waterImg) {
          ctx.globalAlpha = 0.88;
          ctx.drawImage(waterImg, x, y, CELL_W, CELL_H);
          ctx.globalAlpha = 1;
        } else {
          ctx.fillStyle = 'rgba(32, 102, 146, 0.55)';
          ctx.fillRect(x, y, CELL_W, CELL_H);
        }
        // Animated sunlit river caustics, flowing current glints & fine shimmering water sparkles
        ctx.strokeStyle = 'rgba(195, 240, 255, 0.36)';
        ctx.lineWidth = 1.6;
        for (let k = 0; k < 3; k++) {
          const offsetY = ((time * 18 + k * 34 + c * 17) % CELL_H);
          const wave = Math.sin(time * 3.2 + k + r) * 5;
          ctx.beginPath();
          ctx.moveTo(x + 12, y + offsetY);
          ctx.quadraticCurveTo(x + CELL_W * 0.5, y + offsetY + wave, x + CELL_W - 12, y + offsetY);
          ctx.stroke();
        }
        // Fine sunlit specular water-surface glints
        ctx.fillStyle = 'rgba(235, 252, 255, 0.58)';
        for (let g = 0; g < 3; g++) {
          const spark = 0.25 + 0.75 * Math.max(0, Math.sin(time * 4.2 + r * 3.1 + c * 2.3 + g * 2.1));
          if (spark > 0.52) {
            const gx = x + 16 + ((g * 29 + c * 13) % (CELL_W - 32));
            const gy = y + 18 + ((g * 27 + r * 19) % (CELL_H - 36));
            ctx.globalAlpha = spark * 0.65;
            ctx.fillRect(gx - 5, gy, 10, 1.4);
            ctx.fillRect(gx - 1, gy - 2, 2, 5.4);
          }
        }
        ctx.globalAlpha = 1;
        ctx.restore();

        // Subtle bank shadow rim
        ctx.strokeStyle = 'rgba(20, 48, 66, 0.5)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(x + 2, y + 2, CELL_W - 4, CELL_H - 4, 10);
        ctx.stroke();

        if (tile.occupantKind === 'none') {
          drawTerrainTag(ctx, x + 7, y + 15, '浅滩·水', '#9ee6ff');
        }
      } else if (tile.terrain === 'grass_oil') {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(x + 2, y + 2, CELL_W - 4, CELL_H - 4, 10);
        ctx.clip();
        if (oilImg) {
          ctx.globalAlpha = 0.9;
          ctx.drawImage(oilImg, x, y, CELL_W, CELL_H);
          ctx.globalAlpha = 1;
        } else {
          ctx.fillStyle = 'rgba(116, 126, 44, 0.45)';
          ctx.fillRect(x, y, CELL_W, CELL_H);
        }
        ctx.restore();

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
        // 2.5D Cast drop shadow below raised stone terrace
        ctx.fillStyle = 'rgba(10, 7, 4, 0.45)';
        ctx.beginPath();
        ctx.roundRect(x + 8, y + 10, CELL_W - 8, CELL_H - 8, 6);
        ctx.fill();

        if (highlandImg) {
          ctx.drawImage(highlandImg, x + 1, y + 1, CELL_W - 2, CELL_H - 2);
        } else {
          ctx.fillStyle = 'rgba(166, 138, 96, 0.48)';
          ctx.fillRect(x + 4, y + 4, CELL_W - 8, CELL_H - 8);
        }
        if (tile.occupantKind === 'none') {
          drawTerrainTag(ctx, x + 9, y + 17, '▲高台+射程', '#ffe094');
        }
      } else if (tile.terrain === 'mountain') {
        // 2.5D Mountain Crag Peak (impassable to enemy march, ranged cliff perch!)
        // Soft directional cast ground shadow toward northeast/east from top-left sun
        const mShadow = ctx.createRadialGradient(
          x + CELL_W * 0.62,
          y + CELL_H - 18,
          8,
          x + CELL_W * 0.68,
          y + CELL_H - 14,
          CELL_W * 0.64
        );
        mShadow.addColorStop(0, 'rgba(8, 6, 4, 0.48)');
        mShadow.addColorStop(0.6, 'rgba(8, 6, 4, 0.22)');
        mShadow.addColorStop(1, 'rgba(8, 6, 4, 0)');
        ctx.fillStyle = mShadow;
        ctx.beginPath();
        ctx.ellipse(x + CELL_W * 0.64, y + CELL_H - 14, CELL_W * 0.56, 22, -0.14, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(8, 7, 6, 0.46)';
        ctx.beginPath();
        ctx.ellipse(x + CELL_W / 2 + 4, y + CELL_H - 12, CELL_W * 0.44, 15, 0, 0, Math.PI * 2);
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

function drawFortressOverlays(ctx: CanvasRenderingContext2D, game: GameEngine, time: number): void {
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
  ctx.strokeStyle = game.techLevel === 3 ? '#ffd166' : '#a87d3e';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(lpX, lpY, lpW, 56, 7);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 13px "Microsoft YaHei", serif';
  ctx.fillText(`汉军主营 · T${game.techLevel}`, lpX + lpW / 2, lpY + 19);

  // Own HP bar
  ctx.fillStyle = 'rgba(0,0,0,0.75)';
  ctx.fillRect(lpX + 10, lpY + 27, lpW - 20, 9);
  ctx.fillStyle = '#4ad67f';
  ctx.fillRect(lpX + 10, lpY + 27, (lpW - 20) * Math.max(0, game.ownHp / game.ownMaxHp), 9);

  ctx.fillStyle = '#f5e7cc';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText(`${Math.round(game.ownHp)} / ${game.ownMaxHp}`, lpX + lpW / 2, lpY + 49);

  // Right Enemy Fortress Plaque
  const rpX = enemyFortressX + 14;
  const rpY = STAGE_H - 72;
  const rpW = worldW - rpX - 12;
  ctx.fillStyle = 'rgba(24, 10, 12, 0.86)';
  ctx.strokeStyle = '#c9404b';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(rpX, rpY, rpW, 56, 7);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ff858d';
  ctx.font = 'bold 13px "Microsoft YaHei", serif';
  ctx.fillText('敌军大营', rpX + rpW / 2, rpY + 19);

  ctx.fillStyle = 'rgba(0,0,0,0.75)';
  ctx.fillRect(rpX + 10, rpY + 27, rpW - 20, 9);
  ctx.fillStyle = '#f04754';
  ctx.fillRect(
    rpX + 10,
    rpY + 27,
    (rpW - 20) * Math.max(0, game.enemyFortressHp / game.enemyFortressMaxHp),
    9
  );
  ctx.fillStyle = '#ffe5e7';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText(`${Math.round(game.enemyFortressHp)} / ${game.enemyFortressMaxHp}`, rpX + rpW / 2, rpY + 49);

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

  // Battle damage smoke on Enemy Fortress when damaged
  if (game.enemyFortressHp < game.enemyFortressMaxHp * 0.7) {
    for (let s = 0; s < 3; s++) {
      const ph = (time * 0.8 + s * 0.33) % 1;
      const sx = enemyFortressX + 55 + s * 28 + Math.sin(time * 2 + s) * 10;
      const sy = 210 + s * 65 - ph * 85;
      ctx.fillStyle = `rgba(22, 18, 16, ${(1 - ph) * 0.45})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 12 + ph * 22, 0, Math.PI * 2);
      ctx.fill();
    }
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
  } else {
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

function drawPlacementPreview(ctx: CanvasRenderingContext2D, game: GameEngine): void {
  if (!game.selection || !game.hoverCell) return;
  const { row, col } = game.hoverCell;
  const tile = game.tiles[row]?.[col];
  if (!tile) return;

  const x = GRID_X + col * CELL_W;
  const y = GRID_Y + row * CELL_H;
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
    const center = game.cellCenter(row, col);
    const aspect = img.naturalWidth / img.naturalHeight;
    const h = 84;
    const w = Math.min(92, h * aspect);
    ctx.drawImage(img, center.x - w / 2, center.y + 30 - h, w, h);
    ctx.globalAlpha = 1;
  }

  if (canPlace && game.selection.kind === 'hero') {
    const def = HERO_DEFS[game.selection.id];
    const center = game.cellCenter(row, col);
    const elevBonus = tile.terrain === 'mountain' ? 2.0 : tile.terrain === 'highland' ? 1.8 : 0;
    const rangePx = (def.rangeTiles + elevBonus) * CELL_W;
    ctx.beginPath();
    ctx.arc(center.x, center.y, rangePx, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 214, 102, 0.52)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 6]);
    ctx.stroke();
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

function drawCommanderReticle(ctx: CanvasRenderingContext2D, game: GameEngine, time: number): void {
  if (!game.activeCommanderSkill || !game.hoverWorldPos) return;
  const isArtillery = game.activeCommanderSkill === 'artillery';
  const radius = isArtillery ? 165 : 155;
  const color = isArtillery ? '#ff5940' : '#4ee09c';
  const x = Math.max(GRID_X + 10, Math.min(game.enemyFortressX + 26, game.hoverWorldPos.x));
  const y = Math.max(GRID_Y + 20, Math.min(GRID_Y + ROWS * CELL_H - 20, game.hoverWorldPos.y));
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

function drawProjectiles(ctx: CanvasRenderingContext2D, game: GameEngine, time: number): void {
  for (const p of game.projectiles) {
    if (p.kind === 'flame_wave') {
      drawLandFlameWave(ctx, p.x, p.y, Math.atan2(p.vy, p.vx), time, p.uid);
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
    } else if (p.kind === 'boulder') {
      // Parabolic trajectory elevation + ground shadow
      let lift = 0;
      if (p.startX !== undefined && p.targetX !== undefined && p.arcHeight) {
        const span = Math.max(1, p.targetX - p.startX);
        const prog = Math.max(0, Math.min(1, (p.x - p.startX) / span));
        lift = Math.sin(prog * Math.PI) * p.arcHeight;
      }
      // Ground shadow under arcing boulder
      ctx.fillStyle = 'rgba(10, 8, 6, 0.36)';
      ctx.beginPath();
      ctx.ellipse(0, 12, 11, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(0, -lift);
      // Flaming boulder with dark smoke wake
      ctx.fillStyle = 'rgba(30, 24, 20, 0.38)';
      ctx.beginPath();
      ctx.arc(-14, 4, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6c5c4c';
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ff8c2e';
      ctx.lineWidth = 2.6;
      ctx.stroke();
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
    } else if (p.kind === 'sniper_arrow') {
      const ang = Math.atan2(p.vy, p.vx);
      ctx.rotate(ang);
      const grad = ctx.createLinearGradient(-34, 0, 16, 0);
      grad.addColorStop(0, 'rgba(255, 212, 82, 0)');
      grad.addColorStop(0.65, '#ffd452');
      grad.addColorStop(1, '#ffffff');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 3.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-34, 0);
      ctx.lineTo(16, 0);
      ctx.stroke();
    } else {
      const ang = Math.atan2(p.vy, p.vx);
      ctx.rotate(ang);
      // Glowing motion streak tail
      const trailLen = p.kind === 'sword_beam' || p.kind === 'wind_blade' ? 28 : 18;
      const grad = ctx.createLinearGradient(-trailLen, 0, 12, 0);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.6, p.color);
      grad.addColorStop(1, '#ffffff');
      ctx.strokeStyle = grad;
      ctx.lineWidth = p.kind === 'sword_beam' || p.kind === 'wind_blade' ? 5 : 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-trailLen, 0);
      ctx.lineTo(12, 0);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawVfx(ctx: CanvasRenderingContext2D, game: GameEngine): void {
  // Melee Weapon Crescent Slash Arcs
  for (const s of game.vfx.slashes) {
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

  // Shockwaves
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const w of game.vfx.waves) {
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

  // Glowing Particles
  for (const p of game.vfx.particles) {
    ctx.globalAlpha = Math.max(0, p.alpha);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Floating Combat Texts
  for (const t of game.vfx.texts) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (t.life / t.maxLife) * 1.45);
    ctx.font = `bold ${t.size}px "Microsoft YaHei", sans-serif`;
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.9)';
    ctx.lineWidth = 3.2;
    ctx.strokeText(t.text, t.x, t.y);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, t.y);
    ctx.restore();
  }
}

function drawAtmosphere(
  ctx: CanvasRenderingContext2D,
  time: number,
  cameraX: number,
  mapTheme: string,
  lowPower = false
): void {
  ctx.save();
  // Biome-adapted multi-shaft slanted golden Tyndall God-Rays from top-left sun
  ctx.globalCompositeOperation = 'lighter';
  const rayPalette =
    mapTheme === 'yangtze_river'
      ? ['rgba(165, 228, 255, 0.085)', 'rgba(255, 204, 134, 0.036)', 'rgba(120, 190, 240, 0)']
      : mapTheme === 'mountain_valley'
      ? ['rgba(255, 200, 132, 0.085)', 'rgba(225, 142, 86, 0.035)', 'rgba(190, 100, 60, 0)']
      : mapTheme === 'frontier_bastion'
      ? ['rgba(240, 248, 185, 0.085)', 'rgba(168, 228, 148, 0.034)', 'rgba(140, 210, 130, 0)']
      : ['rgba(255, 218, 136, 0.09)', 'rgba(255, 190, 96, 0.036)', 'rgba(255, 180, 90, 0)'];

  const rayShift = Math.sin(time * 0.35) * 18;
  const shafts = [
    { x0: -40 + rayShift, w0: 360, x1: 210 + rayShift, w1: 520, a: 1.0 },
    { x0: 390 - rayShift * 0.7, w0: 210, x1: 690 - rayShift * 0.7, w1: 360, a: 0.62 }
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

  // Map-specific ambient drifting particles (halved in mobile lowPower mode, 0 performance overhead)
  const step = lowPower ? 2 : 1;
  for (let i = 0; i < AMBIENT_MOTES.length; i += step) {
    const m = AMBIENT_MOTES[i];
    const pulse = 0.35 + 0.38 * Math.sin(time * 2.6 + m.x);
    if (mapTheme === 'mountain_valley') {
      // Drifting crimson & amber autumn leaves descending diagonally through the gorge
      const mx = ((m.x + time * (m.vx * 0.95) - cameraX * 0.48) % VIEW_W + VIEW_W) % VIEW_W;
      const my = (m.y + time * (11 + (i % 4) * 3.5) + Math.sin(time * 2.2 + i) * 10) % STAGE_H;
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.translate(mx, my);
      ctx.rotate(time * (1.4 + (i % 3) * 0.4) + i);
      ctx.fillStyle =
        i % 2 === 0
          ? `rgba(218, 76, 46, ${0.42 + pulse * 0.35})`
          : `rgba(235, 152, 54, ${0.42 + pulse * 0.32})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, m.size * 2.2, m.size * 1.05, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (mapTheme === 'yangtze_river') {
      // Shimmering river surface glints + floating warm naval-camp fire embers
      const mx = ((m.x + time * m.vx - cameraX * 0.45) % VIEW_W + VIEW_W) % VIEW_W;
      const my = (m.y + time * (m.isEmber ? m.vy * 1.6 : 4) + STAGE_H * 4) % STAGE_H;
      if (m.isEmber) {
        ctx.fillStyle = `rgba(255, 138, 48, ${pulse * 0.78})`;
        ctx.beginPath();
        ctx.arc(mx, my, m.size * 1.15, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = `rgba(175, 238, 255, ${pulse * 0.45})`;
        ctx.fillRect(mx - m.size * 2.4, my, m.size * 4.8, 1.4);
      }
    } else if (mapTheme === 'frontier_bastion') {
      // Fresh grass/meadow wind pollen & sunlit emerald-gold wisps
      const mx = ((m.x + time * (m.vx * 1.15) - cameraX * 0.45) % VIEW_W + VIEW_W) % VIEW_W;
      const my = (m.y + Math.sin(time * 1.8 + i) * 18 + STAGE_H * 4) % STAGE_H;
      ctx.fillStyle =
        i % 3 === 0
          ? `rgba(172, 248, 168, ${pulse * 0.55})`
          : `rgba(255, 242, 178, ${pulse * 0.46})`;
      ctx.beginPath();
      ctx.arc(mx, my, m.size * 1.05, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Loess Pass: warm sunlit golden dust motes & gentle battlefield embers
      const mx = ((m.x + time * m.vx - cameraX * 0.45) % VIEW_W + VIEW_W) % VIEW_W;
      const my = (m.y + time * m.vy + STAGE_H * 4) % STAGE_H;
      ctx.fillStyle = m.isEmber
        ? `rgba(255, 152, 58, ${pulse * 0.72})`
        : `rgba(255, 234, 182, ${pulse * 0.45})`;
      ctx.beginPath();
      ctx.arc(mx, my, m.size * 1.08, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Subtle cinematic dark vignette framing
  const vig = ctx.createRadialGradient(
    VIEW_W / 2,
    STAGE_H / 2,
    VIEW_W * 0.38,
    VIEW_W / 2,
    STAGE_H / 2,
    VIEW_W * 0.65
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(8, 5, 3, 0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW_W, STAGE_H);
}

function drawEdgePanHints(ctx: CanvasRenderingContext2D, game: GameEngine, time: number): void {
  const pulse = 0.45 + 0.25 * Math.sin(time * 4.5);
  const fogActive = game.isFogActive();
  ctx.save();
  // Left edge scroll chevron when scrolled right
  if (game.cameraX > 12) {
    const offscreenLeftThreat = game.enemies.some(
      (e) => e.hp > 0 && e.x < game.cameraX + 12 && (!fogActive || game.getFogAtWorld(e.x, e.y) >= 2)
    );
    ctx.fillStyle = offscreenLeftThreat ? `rgba(220, 45, 45, ${0.72 + 0.2 * Math.sin(time * 12)})` : `rgba(20, 14, 9, ${pulse * 0.8})`;
    ctx.strokeStyle = offscreenLeftThreat ? '#ff9999' : 'rgba(247, 206, 104, 0.55)';
    ctx.lineWidth = 1.4;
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
    ctx.fillStyle = hasRightAlert ? `rgba(185, 38, 34, ${0.65 + 0.2 * Math.sin(time * 10)})` : `rgba(20, 14, 9, ${pulse * 0.8})`;
    ctx.strokeStyle = hasRightAlert ? '#ffd166' : 'rgba(247, 206, 104, 0.55)';
    ctx.lineWidth = 1.4;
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
  ctx.restore();
}

function drawBanner(ctx: CanvasRenderingContext2D, game: GameEngine): void {
  const alpha = Math.min(1, game.vfx.bannerTimer * 1.8);
  ctx.save();
  ctx.globalAlpha = alpha;

  const bx = VIEW_W / 2 - 330;
  const by = 82;
  const bw = 660;
  const bh = 86;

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
  ctx.moveTo(bx + 40, by);
  ctx.lineTo(bx + bw - 40, by);
  ctx.moveTo(bx + 40, by + bh);
  ctx.lineTo(bx + bw - 40, by + bh);
  ctx.stroke();

  // Render hero portrait cut-ins on left/right of combo banner if matching any combo name
  const matchedCombo = COMBO_DEFS.find((c) => game.vfx.bannerText.includes(c.ultName));
  if (matchedCombo) {
    matchedCombo.heroes.forEach((heroId, idx) => {
      const pImg = assets.get(`portrait_${heroId}` as AssetKey);
      if (!pImg) return;
      const px = idx % 2 === 0 ? bx + 54 + idx * 34 : bx + bw - 122 - (idx - 1) * 34;
      ctx.save();
      ctx.beginPath();
      ctx.arc(px + 34, by + 43, 33, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#241811';
      ctx.fillRect(px, by + 9, 68, 68);
      ctx.drawImage(pImg, px, by + 9, 68, 68);
      ctx.restore();
      ctx.strokeStyle = matchedCombo.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(px + 34, by + 43, 33, 0, Math.PI * 2);
      ctx.stroke();
    });
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = game.vfx.bannerColor;
  ctx.font = 'bold 28px "KaiTi", "STKaiti", serif';
  ctx.strokeStyle = 'rgba(0,0,0,0.9)';
  ctx.lineWidth = 4;
  ctx.strokeText(game.vfx.bannerText, VIEW_W / 2, by + 39);
  ctx.fillText(game.vfx.bannerText, VIEW_W / 2, by + 39);

  ctx.fillStyle = '#f8ecd4';
  ctx.font = '13.5px "Microsoft YaHei", sans-serif';
  ctx.fillText(game.vfx.bannerSub, VIEW_W / 2, by + 68);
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
