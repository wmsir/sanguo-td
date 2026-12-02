import {
  CELL_H,
  CELL_W,
  GameEngine,
  GRID_X,
  GRID_Y,
  PLAYER_CITADEL_X,
  ROWS,
  STAGE_H
} from '../engine/game';

/**
 * Red-Alert style Interactive 2D Tactical Radar Minimap (v2.7).
 * Dynamically adapts to 15-col standard battlefields and 26-col Dual-Base Development maps.
 *
 * Interactions:
 * - Left click / drag: 2D camera scrubbing via `game.centerCameraOnWorldPos(worldX, worldY, true)`
 * - Mouse wheel: smooth zoom via `game.zoomBy(...)` across 0.22x..4.00x
 * - Right click (`contextmenu`):
 *   1) If `game.activeCommanderSkill` is armed -> cast at clicked world coords
 *   2) Else if `game.isDualBaseMode()` and clicking east half (`worldX >= GRID_X + 10 * CELL_W`) -> deploy spy on that row
 *   3) Else -> smooth camera jump to clicked world coords
 */
export class MinimapController {
  private ctx: CanvasRenderingContext2D;
  private dragging = false;
  private hoverPos: { x: number; y: number } | null = null;
  private lastW = 0;
  private lastH = 0;
  private dpr = 1;

  constructor(
    private canvas: HTMLCanvasElement,
    private game: GameEngine
  ) {
    this.ctx = canvas.getContext('2d')!;
    this.bindEvents();
  }

  private eventToWorld(
    clientX: number,
    clientY: number
  ): { rx: number; ry: number; worldX: number; worldY: number; row: number } | null {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const rx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const ry = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const worldX = rx * this.game.worldW;
    const worldY = ry * STAGE_H;
    const row = Math.max(0, Math.min(ROWS - 1, Math.floor((worldY - GRID_Y) / CELL_H)));
    return { rx, ry, worldX, worldY, row };
  }

  private bindEvents(): void {
    const scrubToEvent = (ev: PointerEvent, instant: boolean) => {
      const pos = this.eventToWorld(ev.clientX, ev.clientY);
      if (!pos) return;
      this.game.centerCameraOnWorldPos(pos.worldX, pos.worldY, instant);
    };

    this.canvas.addEventListener('pointerdown', (ev) => {
      // Right-click is handled exclusively by contextmenu tactical orders
      if (ev.button === 2) return;
      ev.stopPropagation();
      ev.preventDefault();
      this.dragging = true;
      try {
        this.canvas.setPointerCapture(ev.pointerId);
      } catch {
        // Ignore synthetic event without active pointer
      }
      scrubToEvent(ev, true);
    });

    this.canvas.addEventListener('pointermove', (ev) => {
      const pos = this.eventToWorld(ev.clientX, ev.clientY);
      if (pos) {
        this.hoverPos = { x: pos.rx, y: pos.ry };
      }
      if (!this.dragging) return;
      ev.stopPropagation();
      if (pos) {
        this.game.centerCameraOnWorldPos(pos.worldX, pos.worldY, true);
      }
    });

    const endDrag = (ev: PointerEvent) => {
      if (!this.dragging) return;
      ev.stopPropagation();
      this.dragging = false;
      try {
        this.canvas.releasePointerCapture(ev.pointerId);
      } catch {
        // Ignore
      }
    };

    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);
    this.canvas.addEventListener('pointerleave', () => {
      this.hoverPos = null;
    });

    // Smooth wheel zoom directly over the radar
    this.canvas.addEventListener(
      'wheel',
      (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        if (Math.abs(ev.deltaY) < 0.01) return;
        const factor = ev.deltaY < 0 ? 1.14 : 1 / 1.14;
        this.game.zoomBy(factor);
      },
      { passive: false }
    );

    // Right-click Red-Alert Tactical Command on radar
    this.canvas.addEventListener('contextmenu', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const pos = this.eventToWorld(ev.clientX, ev.clientY);
      if (!pos) return;

      if (this.game.activeCommanderSkill) {
        if (this.game.castCommanderSkillAt(pos.worldX, pos.worldY)) {
          this.game.centerCameraOnWorldPos(pos.worldX, pos.worldY, false);
        }
        return;
      }

      if (this.game.isDualBaseMode() && pos.worldX >= GRID_X + 10 * CELL_W) {
        this.game.deploySpy(pos.row);
        return;
      }

      this.game.centerCameraOnWorldPos(pos.worldX, pos.worldY, false);
    });
  }

  private ensureSize(): { w: number; h: number } {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(110, Math.round(rect.width || 240));
    const h = Math.max(36, Math.round(rect.height || 92));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w !== this.lastW || h !== this.lastH || dpr !== this.dpr) {
      this.lastW = w;
      this.lastH = h;
      this.dpr = dpr;
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    return { w, h };
  }

  render(timeSec: number): void {
    const { w, h } = this.ensureSize();
    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const worldW = this.game.worldW;
    const gridCols = this.game.gridCols;
    const enemyFortressX = this.game.enemyFortressX;
    const dualBase = this.game.isDualBaseMode();
    const fogActive = this.game.isFogActive();

    const sx = w / worldW;
    const sy = h / STAGE_H;

    // 1. Dark obsidian radar background
    const bg = ctx.createLinearGradient(0, 0, w, 0);
    bg.addColorStop(0, '#0f2018');
    bg.addColorStop(0.12, '#18130c');
    bg.addColorStop(0.88, '#18130c');
    bg.addColorStop(1, '#281114');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // 2. Dynamic Terrain Tiles (5 x gridCols: 15-col classic or 26-col Dual-Base)
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < gridCols; c++) {
        const tile = this.game.tiles[r]?.[c];
        if (!tile) continue;
        const tx = (GRID_X + c * CELL_W) * sx;
        const ty = (GRID_Y + r * CELL_H) * sy;
        const tw = CELL_W * sx;
        const th = CELL_H * sy;
        const gap = Math.min(0.4, tw * 0.08);

        if (tile.wasteland) {
          ctx.fillStyle = `rgba(182, 168, 72, ${0.58 + 0.24 * Math.sin(timeSec * 6 + c)})`;
          ctx.fillRect(tx, ty, Math.max(0.8, tw - gap), Math.max(0.8, th - gap));
        } else if (tile.fertile) {
          ctx.fillStyle = 'rgba(72, 198, 122, 0.56)';
          ctx.fillRect(tx, ty, Math.max(0.8, tw - gap), Math.max(0.8, th - gap));
        } else if (tile.terrain === 'water') {
          ctx.fillStyle = 'rgba(52, 168, 232, 0.72)';
          ctx.fillRect(tx, ty, Math.max(0.8, tw - gap), Math.max(0.8, th - gap));
        } else if (tile.terrain === 'grass_oil') {
          ctx.fillStyle =
            tile.burningTimer > 0
              ? `rgba(255, ${110 + Math.round(40 * Math.sin(timeSec * 14 + c))}, 28, 0.92)`
              : 'rgba(130, 146, 52, 0.62)';
          ctx.fillRect(tx, ty, Math.max(0.8, tw - gap), Math.max(0.8, th - gap));
        } else if (tile.terrain === 'mountain') {
          ctx.fillStyle = 'rgba(118, 126, 142, 0.92)';
          ctx.fillRect(tx, ty, Math.max(0.8, tw - gap), Math.max(0.8, th - gap));
          ctx.fillStyle = 'rgba(215, 224, 240, 0.72)';
          ctx.beginPath();
          ctx.moveTo(tx + tw / 2, ty + 1.1);
          ctx.lineTo(tx + tw - 1.0, ty + th - 1.0);
          ctx.lineTo(tx + 1.0, ty + th - 1.0);
          ctx.closePath();
          ctx.fill();
        } else if (tile.terrain === 'highland') {
          ctx.fillStyle = 'rgba(202, 164, 102, 0.65)';
          ctx.fillRect(tx, ty, Math.max(0.8, tw - gap), Math.max(0.8, th - gap));
        } else {
          ctx.fillStyle = 'rgba(116, 90, 58, 0.24)';
          ctx.fillRect(tx, ty, Math.max(0.8, tw - gap), Math.max(0.8, th - gap));
        }
      }
    }

    // 2b. Subtle active enemy strategy lane highlight
    if (this.game.activeStrategyLane >= 0 && this.game.activeStrategyAlertTimer > 0) {
      const ly = (GRID_Y + this.game.activeStrategyLane * CELL_H) * sy;
      const lh = CELL_H * sy;
      const alpha = 0.16 + 0.14 * Math.sin(timeSec * 12);
      ctx.fillStyle = `rgba(255, 178, 56, ${alpha})`;
      ctx.fillRect(GRID_X * sx, ly, (enemyFortressX - GRID_X) * sx, lh);
    }

    // 3. Subtle radar lane lines & sector dividers
    ctx.strokeStyle = 'rgba(247, 206, 104, 0.13)';
    ctx.lineWidth = 0.6;
    for (let r = 1; r < ROWS; r++) {
      const ly = (GRID_Y + r * CELL_H) * sy;
      ctx.beginPath();
      ctx.moveTo(GRID_X * sx, ly);
      ctx.lineTo(enemyFortressX * sx, ly);
      ctx.stroke();
    }

    const sectorCols = dualBase ? [9, 16] : [5, 10];
    ctx.save();
    ctx.setLineDash([2.5, 2.5]);
    ctx.lineWidth = 0.9;
    sectorCols.forEach((sc, idx) => {
      const lx = (GRID_X + sc * CELL_W) * sx;
      ctx.strokeStyle =
        dualBase && idx === 0
          ? 'rgba(104, 240, 172, 0.42)'
          : dualBase && idx === 1
          ? 'rgba(255, 112, 124, 0.46)'
          : 'rgba(247, 206, 104, 0.25)';
      ctx.beginPath();
      ctx.moveTo(lx, 2);
      ctx.lineTo(lx, h - 2);
      ctx.stroke();
    });
    ctx.restore();

    // Subtle sweeping radar scan beam
    const scanX = ((timeSec * 58) % (w + 32)) - 16;
    const scanGrad = ctx.createLinearGradient(scanX - 16, 0, scanX + 4, 0);
    if (this.game.spyRevealTimer > 0) {
      scanGrad.addColorStop(0, 'rgba(72, 240, 255, 0)');
      scanGrad.addColorStop(1, 'rgba(72, 240, 255, 0.22)');
    } else {
      scanGrad.addColorStop(0, 'rgba(120, 240, 180, 0)');
      scanGrad.addColorStop(1, 'rgba(120, 240, 180, 0.14)');
    }
    ctx.fillStyle = scanGrad;
    ctx.fillRect(scanX - 16, 0, 20, h);

    // 4. Left Han Citadel (emerald)
    const ownW = Math.max(7, PLAYER_CITADEL_X * sx);
    const ownRatio = Math.max(0, Math.min(1, this.game.ownHp / Math.max(1, this.game.ownMaxHp)));
    ctx.fillStyle = 'rgba(22, 64, 42, 0.88)';
    ctx.fillRect(1, 2, ownW - 2, h - 4);
    ctx.fillStyle = '#3de08b';
    const ownBarH = Math.max(2, (h - 6) * ownRatio);
    ctx.fillRect(2, h - 3 - ownBarH, ownW - 4, ownBarH);

    // 5. Right Enemy Fortress (crimson)
    const foeX = enemyFortressX * sx;
    const foeW = Math.max(7, w - foeX - 1);
    const foeRatio = Math.max(
      0,
      Math.min(1, this.game.enemyFortressHp / Math.max(1, this.game.enemyFortressMaxHp))
    );
    ctx.fillStyle = 'rgba(72, 20, 24, 0.88)';
    ctx.fillRect(foeX, 2, foeW, h - 4);
    ctx.fillStyle = '#f04754';
    const foeBarH = Math.max(2, (h - 6) * foeRatio);
    ctx.fillRect(foeX + 1, h - 3 - foeBarH, foeW - 2, foeBarH);

    // 6. War Fog Overlay in Dual-Base Development Mode (drawn before scouted ghosts & visible units)
    if (fogActive) {
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < gridCols; c++) {
          const fog = this.game.getFogAtCell(r, c);
          if (fog === 2) continue;
          const tx = (GRID_X + c * CELL_W) * sx;
          const ty = (GRID_Y + r * CELL_H) * sy;
          const tw = CELL_W * sx;
          const th = CELL_H * sy;
          ctx.fillStyle = fog === 0 ? 'rgba(6, 10, 15, 0.82)' : 'rgba(11, 18, 26, 0.42)';
          ctx.fillRect(tx, ty, tw + 0.3, th + 0.3);
        }
      }
      // Subtle shroud over right enemy citadel if far-east column is still unexplored
      if (this.game.spyRevealTimer <= 0) {
        let eastVisible = false;
        for (let r = 0; r < ROWS; r++) {
          if (this.game.getFogAtCell(r, gridCols - 1) >= 1) {
            eastVisible = true;
            break;
          }
        }
        if (!eastVisible) {
          ctx.fillStyle = 'rgba(6, 10, 15, 0.56)';
          ctx.fillRect(foeX, 2, foeW, h - 4);
        }
      }
      // Glowing cyan recon box when Spy full-base reveal is active
      if (this.game.spyRevealTimer > 0) {
        const rx = (GRID_X + 15 * CELL_W) * sx;
        const rw = Math.max(10, w - rx - 2);
        const pulse = 0.55 + 0.35 * Math.sin(timeSec * 8);
        ctx.strokeStyle = `rgba(82, 244, 255, ${pulse})`;
        ctx.lineWidth = 1.25;
        ctx.strokeRect(rx, 2.2, rw, h - 4.4);
      }
    }

    // 7. Mid-Map Strategic Outposts (烽火据点)
    for (const op of this.game.outposts) {
      const ox = op.x * sx;
      const oy = op.y * sy;
      const col =
        op.owner === 'player' ? '#4ee09c' : op.owner === 'enemy' ? '#ff4b55' : '#ffd166';
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(ox, oy, 4.1, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.fillRect(ox - 1.7, oy - 1.7, 3.4, 3.4);
    }

    // 8. Supply Crates (军需宝箱)
    for (const cr of this.game.crates) {
      if (cr.collected) continue;
      if (fogActive && this.game.getFogAtWorld(cr.x, cr.y) < 1) continue;
      const cx = cr.x * sx;
      const cy = cr.y * sy;
      const blink = 0.65 + 0.35 * Math.sin(timeSec * 12 + cr.uid);
      ctx.fillStyle = `rgba(255, 232, 102, ${blink})`;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 3.0);
      ctx.lineTo(cx + 3.0, cy);
      ctx.lineTo(cx, cy + 3.0);
      ctx.lineTo(cx - 3.0, cy);
      ctx.closePath();
      ctx.fill();
    }

    // 9. Scouted Rival Base Snapshots in Remembered Fog (fog === 1)
    if (fogActive) {
      for (const sb of this.game.scoutedRivalBuildings) {
        if (this.game.getFogAtCell(sb.row, sb.col) !== 1) continue;
        const bx = (GRID_X + sb.col * CELL_W + CELL_W / 2) * sx;
        const by = (GRID_Y + sb.row * CELL_H + CELL_H / 2) * sy;
        ctx.fillStyle = 'rgba(186, 54, 68, 0.56)';
        ctx.fillRect(bx - 2.0, by - 2.0, 4.0, 4.0);
        ctx.strokeStyle = 'rgba(130, 224, 240, 0.65)';
        ctx.lineWidth = 0.7;
        ctx.strokeRect(bx - 2.0, by - 2.0, 4.0, 4.0);
      }
      for (const sh of this.game.scoutedRivalHeroes) {
        if (this.game.getFogAtCell(sh.row, sh.col) !== 1) continue;
        const hx = (GRID_X + sh.col * CELL_W + CELL_W / 2) * sx;
        const hy = (GRID_Y + sh.row * CELL_H + CELL_H / 2) * sy;
        ctx.fillStyle = 'rgba(210, 96, 228, 0.52)';
        ctx.beginPath();
        ctx.moveTo(hx, hy - 3.2);
        ctx.lineTo(hx + 3.0, hy);
        ctx.lineTo(hx, hy + 3.2);
        ctx.lineTo(hx - 3.0, hy);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(150, 232, 250, 0.7)';
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }
    }

    // 10. Live Visible Rival Buildings (dark red / crimson squares) & Rival Heroes (violet-red diamonds)
    if (dualBase) {
      for (const rb of this.game.rivalBuildings) {
        if (rb.hp <= 0) continue;
        if (fogActive && this.game.getFogAtCell(rb.row, rb.col) < 2) continue;
        const bx = rb.x * sx;
        const by = rb.y * sy;
        ctx.fillStyle = rb.disabledTimer > 0 ? '#5ce1ff' : rb.level >= 3 ? '#ff4757' : '#c92a38';
        ctx.fillRect(bx - 2.2, by - 2.2, 4.4, 4.4);
        ctx.strokeStyle = rb.disabledTimer > 0 ? '#d2fbff' : '#ffd1d6';
        ctx.lineWidth = 0.65;
        ctx.strokeRect(bx - 2.2, by - 2.2, 4.4, 4.4);
      }

      for (const rh of this.game.rivalHeroes) {
        if (rh.hp <= 0) continue;
        if (fogActive && this.game.getFogAtCell(rh.row, rh.col) < 2) continue;
        const hx = rh.x * sx;
        const hy = rh.y * sy;
        ctx.fillStyle = rh.disabledTimer > 0 ? '#72f0ff' : '#e040fb';
        ctx.beginPath();
        ctx.moveTo(hx, hy - 3.7);
        ctx.lineTo(hx + 3.5, hy);
        ctx.lineTo(hx, hy + 3.7);
        ctx.lineTo(hx - 3.5, hy);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffd9f2';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    }

    // 11. Player Buildings (gold squares; pulsing ring if upgrading)
    for (const b of this.game.buildings) {
      const bx = b.x * sx;
      const by = b.y * sy;
      ctx.fillStyle = b.level >= 4 ? '#fff1a6' : b.level >= 3 ? '#d59bff' : '#ffd166';
      ctx.fillRect(bx - 1.9, by - 1.9, 3.8, 3.8);
      if (b.upgradeTargetLevel) {
        ctx.strokeStyle = `rgba(255, 224, 102, ${0.55 + 0.45 * Math.sin(timeSec * 12)})`;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.arc(bx, by, 4.1, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 11b. Active Artisan workers
    for (const art of this.game.artisans) {
      if (art.state === 'idle') continue;
      const ax = art.x * sx;
      const ay = art.y * sy;
      ctx.fillStyle = art.state === 'working' ? '#ffe066' : '#7ef2c2';
      ctx.fillRect(ax - 1.3, ay - 1.3, 2.6, 2.6);
    }

    // 12. Ally soldiers (green dots / violet cavalry)
    for (const a of this.game.allies) {
      const ax = a.x * sx;
      const ay = a.y * sy;
      ctx.fillStyle = a.kind === 'cavalry' ? '#d49eff' : '#64f29b';
      ctx.beginPath();
      ctx.arc(ax, ay, a.kind === 'cavalry' ? 2.0 : 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 13. Player Heroes (bright cyan/gold diamonds)
    for (const hero of this.game.heroes) {
      const hx = hero.x * sx;
      const hy = hero.y * sy;
      ctx.fillStyle = hero.stance === 'assault' ? '#ffe066' : '#58f0ff';
      ctx.beginPath();
      ctx.moveTo(hx, hy - 3.6);
      ctx.lineTo(hx + 3.4, hy);
      ctx.lineTo(hx, hy + 3.6);
      ctx.lineTo(hx - 3.4, hy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0c0805';
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }

    // 14. Enemies (red dots) & Bosses (pulsing crimson-gold diamond), strictly hidden inside Fog of War!
    for (const e of this.game.enemies) {
      if (e.hp <= 0) continue;
      if (fogActive && this.game.getFogAtWorld(e.x, e.y) < 2) continue;
      const ex = e.x * sx;
      const ey = e.y * sy;
      if (e.isBoss) {
        const pulse = 4 + 2 * Math.sin(timeSec * 10);
        ctx.strokeStyle = 'rgba(255, 90, 90, 0.85)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(ex, ey, pulse, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#ff3848';
        ctx.beginPath();
        ctx.moveTo(ex, ey - 4.1);
        ctx.lineTo(ex + 4.1, ey);
        ctx.lineTo(ex, ey + 4.1);
        ctx.lineTo(ex - 4.1, ey);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else {
        ctx.fillStyle = '#ff4b55';
        ctx.beginPath();
        ctx.arc(ex, ey, 1.85, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 15. Friendly Spies (cyan sonar pulse blips)
    for (const sp of this.game.spies) {
      if (sp.hp <= 0) continue;
      const spx = sp.x * sx;
      const spy = sp.y * sy;
      const phase = ((timeSec * 1.45 + sp.uid * 0.37) % 1);
      const sonarR = 2.6 + phase * 8.5;
      const alertCol = sp.detectionProgress > 0.35 ? '255, 178, 64' : '74, 245, 255';
      ctx.strokeStyle = `rgba(${alertCol}, ${(1 - phase) * 0.9})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(spx, spy, sonarR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = sp.detectionProgress > 0.35 ? '#ffb74d' : '#5ef7ff';
      ctx.beginPath();
      ctx.arc(spx, spy, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#061a24';
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }

    // 16. Live Radar Pings (expanding tactical alert pulses)
    for (const ping of this.game.radarPings) {
      if (ping.age >= ping.maxAge) continue;
      const lifeRatio = Math.max(0, Math.min(1, ping.age / Math.max(0.1, ping.maxAge)));
      const px = ping.x * sx;
      const py = ping.y * sy;
      const maxRingR = Math.min(16, Math.max(9, h * 0.24));
      const baseColor = ping.color || '#ffd166';

      ctx.save();
      for (let k = 0; k < 2; k++) {
        const wave = (ping.age * 1.35 + k * 0.5) % 1;
        const rad = 2.6 + wave * maxRingR;
        ctx.globalAlpha = Math.max(0.05, (1 - wave) * (1 - lifeRatio * 0.55));
        ctx.strokeStyle = baseColor;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = Math.max(0.25, 1 - lifeRatio * 0.65);
      ctx.fillStyle = baseColor;
      ctx.beginPath();
      ctx.arc(px, py, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 17. Incoming wave warning ticks on enemy camp edge
    const warns = this.game.getIncomingLaneWarnings();
    if (warns.length > 0) {
      ctx.fillStyle = `rgba(255, 209, 102, ${0.55 + 0.45 * Math.sin(timeSec * 14)})`;
      for (const row of warns) {
        const wy = (GRID_Y + row * CELL_H + CELL_H / 2) * sy;
        ctx.beginPath();
        ctx.arc(foeX - 2, wy, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 18. Top Subtle Sector Labels (我营 / 中场 / 敌营)
    const labelFontPx = h >= 72 ? 9.5 : 8;
    const labelY = h >= 72 ? 10.5 : 8.5;
    const [midStart, eastStart] = dualBase ? [9, 16] : [5, 10];
    const zones: Array<{ text: string; cx: number; color: string }> = [
      {
        text: '我营',
        cx: (GRID_X + (midStart * 0.5) * CELL_W) * sx,
        color: 'rgba(154, 245, 198, 0.76)'
      },
      {
        text: '中场',
        cx: (GRID_X + ((midStart + eastStart) * 0.5) * CELL_W) * sx,
        color: 'rgba(255, 224, 152, 0.72)'
      },
      {
        text: '敌营',
        cx: (GRID_X + ((eastStart + gridCols) * 0.5) * CELL_W) * sx,
        color: 'rgba(255, 156, 164, 0.78)'
      }
    ];
    ctx.save();
    ctx.font = `700 ${labelFontPx}px "Noto Sans SC", "Microsoft YaHei", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(7, 5, 4, 0.85)';
    ctx.lineWidth = 2.2;
    for (const z of zones) {
      ctx.strokeText(z.text, z.cx, labelY);
      ctx.fillStyle = z.color;
      ctx.fillText(z.text, z.cx, labelY);
    }
    ctx.restore();

    // 19. Armed Commander Skill Hover Reticle
    if (this.game.activeCommanderSkill && this.hoverPos) {
      const hx = this.hoverPos.x * w;
      const hy = this.hoverPos.y * h;
      const col = this.game.activeCommanderSkill === 'artillery' ? '#ff8b3d' : '#64f29b';
      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(hx, hy, 5.5, 0, Math.PI * 2);
      ctx.moveTo(hx - 8, hy);
      ctx.lineTo(hx + 8, hy);
      ctx.moveTo(hx, hy - 8);
      ctx.lineTo(hx, hy + 8);
      ctx.stroke();
      ctx.restore();
    }

    // 20. Crisp White Glowing 2D Camera Viewport Rectangle (0.22x..4.00x, strictly clamped inside radar!)
    const rawLeft = this.game.cameraX * sx;
    const rawTop = this.game.cameraY * sy;
    const rawRight = (this.game.cameraX + this.game.getVisibleWorldW()) * sx;
    const rawBottom = (this.game.cameraY + this.game.getVisibleWorldH()) * sy;
    const pad = 1.2;
    const minBoxW = 9;
    const minBoxH = 7;
    const x1 = Math.max(pad, Math.min(w - pad - minBoxW, rawLeft));
    const y1 = Math.max(pad, Math.min(h - pad - minBoxH, rawTop));
    const x2 = Math.max(x1 + minBoxW, Math.min(w - pad, rawRight));
    const y2 = Math.max(y1 + minBoxH, Math.min(h - pad, rawBottom));
    const vw = x2 - x1;
    const vh = y2 - y1;

    ctx.fillStyle = 'rgba(255, 252, 236, 0.09)';
    ctx.fillRect(x1, y1, vw, vh);

    ctx.save();
    ctx.shadowColor = 'rgba(255, 255, 255, 0.85)';
    ctx.shadowBlur = 4;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x1, y1, vw, vh);
    ctx.restore();

    ctx.restore();
  }
}
