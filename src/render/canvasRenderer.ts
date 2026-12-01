import { COMBO_DEFS } from '../data/combos';
import { HERO_DEFS } from '../data/heroes';
import {
  CELL_H,
  CELL_W,
  COLS,
  ENEMY_FORTRESS_X,
  GameEngine,
  GRID_X,
  GRID_Y,
  PLAYER_CITADEL_X,
  ROWS,
  STAGE_H,
  STAGE_W
} from '../engine/game';
import { AssetKey, assets } from './assets';
import {
  drawAllySprite,
  drawBuildingSprite,
  drawEnemySprite,
  drawGrainOrb,
  drawHeroSprite
} from './sprites';

// Pre-seeded ambient dust & drifting battle embers
const AMBIENT_MOTES = Array.from({ length: 34 }, (_, i) => ({
  x: ((i * 197) % STAGE_W),
  y: ((i * 89) % STAGE_H),
  vx: 10 + (i % 5) * 4.5,
  vy: -4 - (i % 3) * 3,
  size: 1.2 + (i % 3) * 0.9,
  isEmber: i % 3 === 0
}));

export function renderGame(
  ctx: CanvasRenderingContext2D,
  game: GameEngine,
  timeSec: number
): void {
  ctx.save();

  // Camera shake on impact / combo
  if (game.vfx.shakeTimer > 0) {
    const sx = (Math.random() - 0.5) * game.vfx.shakeIntensity * 2;
    const sy = (Math.random() - 0.5) * game.vfx.shakeIntensity * 2;
    ctx.translate(sx, sy);
  }

  // 1. Photorealistic 2.5D Battlefield Panorama Base (Left Citadel + Loess Battlefield + Right Enemy Fortress)
  const mapImg = assets.get('map_base');
  if (mapImg) {
    ctx.drawImage(mapImg, 0, 0, STAGE_W, STAGE_H);
    // Slight warm tactical darkening in center so units pop with crystal contrast
    const contrastWash = ctx.createLinearGradient(0, 0, 0, STAGE_H);
    contrastWash.addColorStop(0, 'rgba(18, 12, 8, 0.14)');
    contrastWash.addColorStop(0.5, 'rgba(20, 14, 9, 0.05)');
    contrastWash.addColorStop(1, 'rgba(14, 9, 6, 0.22)');
    ctx.fillStyle = contrastWash;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  } else {
    const bg = ctx.createLinearGradient(0, 0, STAGE_W, STAGE_H);
    bg.addColorStop(0, '#30251a');
    bg.addColorStop(0.5, '#3d3021');
    bg.addColorStop(1, '#261a16');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  }

  // 2. Photorealistic Special Terrain Tiles (Water Shoals, Oil Grass, Stone Highlands) + Tactical Grid Markers
  drawGridAndTerrain(ctx, game, timeSec);

  // 3. Citadel & Enemy Fortress Dynamic Overlays (Braziers, Tech Glow, Damage Smoke, Sculpted HP Badges)
  drawFortressOverlays(ctx, game, timeSec);

  // 3b. Incoming Enemy Lane Warnings (2.4s tactical telegraph before spawns)
  drawIncomingWarnings(ctx, game, timeSec);

  // 4. Synergy Bond Energy Leylines
  drawSynergyLines(ctx, game, timeSec);

  // 4b. Inspected Unit Live Range & Aura Overlay
  drawSelectedRangeOverlay(ctx, game);

  // 5. Placement Hover Preview & Range Ring
  drawPlacementPreview(ctx, game);

  // 6. Depth-sorted 2.5D Entities (Buildings, Heroes, Allies, Enemies)
  type DrawItem = { y: number; fn: () => void };
  const items: DrawItem[] = [];

  for (const b of game.buildings) {
    const isSel = game.inspect?.kind === 'building' && game.inspect.uid === b.uid;
    const terrain = game.tiles[b.row]?.[b.col]?.terrain ?? 'plain';
    items.push({
      y: b.y,
      fn: () => drawBuildingSprite(ctx, b, isSel, timeSec, terrain)
    });
  }
  for (const h of game.heroes) {
    const isSel = game.inspect?.kind === 'hero' && game.inspect.uid === h.uid;
    const terrain = game.tiles[h.row]?.[h.col]?.terrain ?? 'plain';
    items.push({
      y: h.y + 1,
      fn: () => drawHeroSprite(ctx, h, timeSec, isSel, terrain)
    });
  }
  for (const a of game.allies) {
    items.push({
      y: a.y + 2,
      fn: () => drawAllySprite(ctx, a, timeSec)
    });
  }
  for (const e of game.enemies) {
    items.push({
      y: e.y + 3,
      fn: () => drawEnemySprite(ctx, e, timeSec)
    });
  }
  items.sort((a, b) => a.y - b.y);
  for (const item of items) {
    item.fn();
  }

  // 7. Realistic Projectiles with Motion Trails & Glow
  drawProjectiles(ctx, game, timeSec);

  // 8. Collectible Golden Grain Pouches
  for (const orb of game.orbs) {
    drawGrainOrb(ctx, orb, timeSec);
  }

  // 9. Additive Combat VFX (Shockwaves, Multi-branch Lightning, Embers, Floating Damage)
  drawVfx(ctx, game);

  // 10. Atmospheric Golden-Hour Sunbeams, Drifting Battlefield Embers & Vignette
  drawAtmosphere(ctx, timeSec);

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
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    ctx.restore();
  }

  ctx.restore();
}

function drawIncomingWarnings(ctx: CanvasRenderingContext2D, game: GameEngine, time: number): void {
  const rows = game.getIncomingLaneWarnings();
  if (rows.length === 0) return;
  const pulse = 0.55 + 0.45 * Math.sin(time * 12);
  ctx.save();
  for (const r of rows) {
    const cy = GRID_Y + r * CELL_H + CELL_H / 2;
    const x = ENEMY_FORTRESS_X - 18;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = 'rgba(205, 38, 45, 0.85)';
    ctx.beginPath();
    ctx.moveTo(x - 16, cy);
    ctx.lineTo(x + 4, cy - 13);
    ctx.lineTo(x + 4, cy + 13);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.font = 'bold 10px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3d6';
    ctx.fillText('敌袭', x - 3, cy - 16);
  }
  ctx.restore();
}

function drawGridAndTerrain(ctx: CanvasRenderingContext2D, game: GameEngine, time: number): void {
  const waterImg = assets.get('terrain_water');
  const oilImg = assets.get('terrain_oilgrass');
  const highlandImg = assets.get('terrain_highland');
  const placingMode = game.selection !== null;

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const tile = game.tiles[r][c];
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
        // Animated sunlit river caustics & flowing current glints
        ctx.strokeStyle = 'rgba(195, 240, 255, 0.34)';
        ctx.lineWidth = 1.6;
        for (let k = 0; k < 3; k++) {
          const offsetY = ((time * 18 + k * 34 + c * 17) % CELL_H);
          const wave = Math.sin(time * 3.2 + k + r) * 5;
          ctx.beginPath();
          ctx.moveTo(x + 12, y + offsetY);
          ctx.quadraticCurveTo(x + CELL_W * 0.5, y + offsetY + wave, x + CELL_W - 12, y + offsetY);
          ctx.stroke();
        }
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
  // Subtle flickering warm firelight on Left Han Citadel & Right Enemy Camp braziers
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const flicker = 0.28 + 0.1 * Math.sin(time * 13);

  const braziers = [
    { x: 112, y: 120, color: `rgba(255, 160, 50, ${flicker})` },
    { x: 112, y: 440, color: `rgba(255, 160, 50, ${flicker})` },
    { x: ENEMY_FORTRESS_X + 36, y: 145, color: `rgba(255, 95, 35, ${flicker * 1.2})` },
    { x: ENEMY_FORTRESS_X + 36, y: 415, color: `rgba(255, 95, 35, ${flicker * 1.2})` }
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

  // Left Han Citadel Plaque (compact sculpted bronze badge at top-left edge)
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
  const rpX = ENEMY_FORTRESS_X + 14;
  const rpY = STAGE_H - 72;
  const rpW = STAGE_W - rpX - 12;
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

  // Battle damage smoke on Enemy Fortress when damaged
  if (game.enemyFortressHp < game.enemyFortressMaxHp * 0.7) {
    for (let s = 0; s < 3; s++) {
      const ph = (time * 0.8 + s * 0.33) % 1;
      const sx = ENEMY_FORTRESS_X + 55 + s * 28 + Math.sin(time * 2 + s) * 10;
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

function drawSelectedRangeOverlay(ctx: CanvasRenderingContext2D, game: GameEngine): void {
  if (!game.inspect) return;
  ctx.save();
  if (game.inspect.kind === 'hero') {
    const h = game.heroes.find((x) => x.uid === game.inspect!.uid);
    if (h) {
      const def = HERO_DEFS[h.defId];
      const homeTile = game.tiles[h.homeRow]?.[h.homeCol];
      const rangePx = (def.rangeTiles + (homeTile?.terrain === 'highland' ? 1.5 : 0)) * CELL_W;
      ctx.beginPath();
      ctx.arc(h.x, h.y, rangePx, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 214, 102, 0.05)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 214, 102, 0.42)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([7, 5]);
      ctx.stroke();

      // Aura ring for Liu Bei / Cao Cao
      if (h.defId === 'liubei' || (h.defId === 'caocao' && h.stance === 'guard')) {
        ctx.beginPath();
        ctx.arc(h.x, h.y, 152, 0, Math.PI * 2);
        ctx.strokeStyle = h.defId === 'liubei' ? 'rgba(92, 230, 146, 0.55)' : 'rgba(255, 212, 82, 0.55)';
        ctx.setLineDash([4, 4]);
        ctx.stroke();
      }
    }
  } else {
    const b = game.buildings.find((x) => x.uid === game.inspect!.uid);
    if (b) {
      const tile = game.tiles[b.row]?.[b.col];
      const highBonus = tile?.terrain === 'highland' ? 1.5 * CELL_W : 0;
      let rangePx = 0;
      let color = 'rgba(255, 214, 102, 0.45)';
      if (b.defId === 'arrow_tower') rangePx = 4.2 * CELL_W + highBonus;
      else if (b.defId === 'trebuchet') rangePx = 6.5 * CELL_W + highBonus;
      else if (b.defId === 'foundry' && b.level >= 2) {
        rangePx = 152;
        color = 'rgba(255, 165, 72, 0.55)';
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
  const canPlace = tile.occupantKind === 'none';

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
    const rangePx = (def.rangeTiles + (tile.terrain === 'highland' ? 1.5 : 0)) * CELL_W;
    ctx.beginPath();
    ctx.arc(center.x, center.y, rangePx, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 214, 102, 0.52)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 6]);
    ctx.stroke();
  }
  ctx.restore();
}

function drawProjectiles(ctx: CanvasRenderingContext2D, game: GameEngine, time: number): void {
  for (const p of game.projectiles) {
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

function drawAtmosphere(ctx: CanvasRenderingContext2D, time: number): void {
  ctx.save();
  // Subtle golden-hour volumetric sunbeams slanted from top-left
  ctx.globalCompositeOperation = 'lighter';
  const beamGrad = ctx.createLinearGradient(0, 0, 760, 480);
  beamGrad.addColorStop(0, 'rgba(255, 214, 130, 0.08)');
  beamGrad.addColorStop(0.5, 'rgba(255, 190, 95, 0.03)');
  beamGrad.addColorStop(1, 'rgba(255, 180, 90, 0)');
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(540, 0);
  ctx.lineTo(960, STAGE_H);
  ctx.lineTo(240, STAGE_H);
  ctx.closePath();
  ctx.fill();

  // Ambient drifting dust motes & warm war embers
  for (const m of AMBIENT_MOTES) {
    const mx = (m.x + time * m.vx) % STAGE_W;
    const my = (m.y + time * m.vy + STAGE_H * 4) % STAGE_H;
    const pulse = 0.3 + 0.35 * Math.sin(time * 2.5 + m.x);
    ctx.fillStyle = m.isEmber
      ? `rgba(255, 148, 56, ${pulse * 0.7})`
      : `rgba(255, 232, 186, ${pulse * 0.35})`;
    ctx.beginPath();
    ctx.arc(mx, my, m.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Subtle cinematic dark vignette framing
  const vig = ctx.createRadialGradient(
    STAGE_W / 2,
    STAGE_H / 2,
    STAGE_W * 0.38,
    STAGE_W / 2,
    STAGE_H / 2,
    STAGE_W * 0.65
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(8, 5, 3, 0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);
}

function drawBanner(ctx: CanvasRenderingContext2D, game: GameEngine): void {
  const alpha = Math.min(1, game.vfx.bannerTimer * 1.8);
  ctx.save();
  ctx.globalAlpha = alpha;

  const bx = STAGE_W / 2 - 330;
  const by = 66;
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
  ctx.strokeText(game.vfx.bannerText, STAGE_W / 2, by + 39);
  ctx.fillText(game.vfx.bannerText, STAGE_W / 2, by + 39);

  ctx.fillStyle = '#f8ecd4';
  ctx.font = '13.5px "Microsoft YaHei", sans-serif';
  ctx.fillText(game.vfx.bannerSub, STAGE_W / 2, by + 68);
  ctx.restore();
}
