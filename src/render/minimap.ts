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
  WORLD_W
} from '../engine/game';

/**
 * Red-Alert style Top Interactive Tactical Radar Minimap.
 * Renders terrain, citadels, buildings, heroes, allies, enemies, bosses,
 * incoming threat blips, and the live camera viewport box.
 * Supports 1-click jump & continuous drag-scrubbing to pan GameEngine.cameraX.
 */
export class MinimapController {
  private ctx: CanvasRenderingContext2D;
  private dragging = false;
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

  private bindEvents(): void {
    const scrubToEvent = (ev: PointerEvent, instant: boolean) => {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
      const worldX = ratio * WORLD_W;
      this.game.centerCameraOnWorldX(worldX, instant);
    };

    this.canvas.addEventListener('pointerdown', (ev) => {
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
      if (!this.dragging) return;
      ev.stopPropagation();
      scrubToEvent(ev, true);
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
  }

  private ensureSize(): { w: number; h: number } {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(120, Math.round(rect.width || 240));
    const h = Math.max(32, Math.round(rect.height || 54));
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

    const sx = w / WORLD_W;
    const sy = h / STAGE_H;

    // 1. Dark obsidian radar background
    const bg = ctx.createLinearGradient(0, 0, w, 0);
    bg.addColorStop(0, '#102018');
    bg.addColorStop(0.12, '#1a140d');
    bg.addColorStop(0.88, '#1a140d');
    bg.addColorStop(1, '#261113');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // 2. Terrain tiles (5x15)
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const tile = this.game.tiles[r]?.[c];
        if (!tile) continue;
        const tx = (GRID_X + c * CELL_W) * sx;
        const ty = (GRID_Y + r * CELL_H) * sy;
        const tw = CELL_W * sx;
        const th = CELL_H * sy;

        if (tile.wasteland) {
          ctx.fillStyle = `rgba(182, 168, 72, ${0.58 + 0.25 * Math.sin(timeSec * 6 + c)})`;
          ctx.fillRect(tx, ty, tw - 0.4, th - 0.4);
        } else if (tile.fertile) {
          ctx.fillStyle = 'rgba(72, 198, 122, 0.58)';
          ctx.fillRect(tx, ty, tw - 0.4, th - 0.4);
        } else if (tile.terrain === 'water') {
          ctx.fillStyle = 'rgba(52, 168, 232, 0.72)';
          ctx.fillRect(tx, ty, tw - 0.4, th - 0.4);
        } else if (tile.terrain === 'grass_oil') {
          ctx.fillStyle =
            tile.burningTimer > 0
              ? `rgba(255, ${110 + Math.round(40 * Math.sin(timeSec * 14 + c))}, 28, 0.92)`
              : 'rgba(130, 146, 52, 0.62)';
          ctx.fillRect(tx, ty, tw - 0.4, th - 0.4);
        } else if (tile.terrain === 'mountain') {
          ctx.fillStyle = 'rgba(118, 126, 142, 0.92)';
          ctx.fillRect(tx, ty, tw - 0.3, th - 0.3);
          ctx.fillStyle = 'rgba(215, 224, 240, 0.72)';
          ctx.beginPath();
          ctx.moveTo(tx + tw / 2, ty + 1.2);
          ctx.lineTo(tx + tw - 1.2, ty + th - 1.2);
          ctx.lineTo(tx + 1.2, ty + th - 1.2);
          ctx.closePath();
          ctx.fill();
        } else if (tile.terrain === 'highland') {
          ctx.fillStyle = 'rgba(202, 164, 102, 0.65)';
          ctx.fillRect(tx, ty, tw - 0.4, th - 0.4);
        } else {
          ctx.fillStyle = 'rgba(116, 90, 58, 0.24)';
          ctx.fillRect(tx, ty, tw - 0.5, th - 0.5);
        }
      }
    }

    // Subtle radar lane lines & sector ticks
    ctx.strokeStyle = 'rgba(247, 206, 104, 0.12)';
    ctx.lineWidth = 0.6;
    for (let r = 1; r < ROWS; r++) {
      const ly = (GRID_Y + r * CELL_H) * sy;
      ctx.beginPath();
      ctx.moveTo(GRID_X * sx, ly);
      ctx.lineTo(ENEMY_FORTRESS_X * sx, ly);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(247, 206, 104, 0.22)';
    for (const sc of [5, 10]) {
      const lx = (GRID_X + sc * CELL_W) * sx;
      ctx.beginPath();
      ctx.moveTo(lx, 2);
      ctx.lineTo(lx, h - 2);
      ctx.stroke();
    }

    // Subtle sweeping radar scan beam
    const scanX = ((timeSec * 52) % (w + 30)) - 15;
    const scanGrad = ctx.createLinearGradient(scanX - 14, 0, scanX + 4, 0);
    scanGrad.addColorStop(0, 'rgba(120, 240, 180, 0)');
    scanGrad.addColorStop(1, 'rgba(120, 240, 180, 0.14)');
    ctx.fillStyle = scanGrad;
    ctx.fillRect(scanX - 14, 0, 18, h);

    // 3. Left Han Citadel (emerald)
    const ownW = Math.max(8, PLAYER_CITADEL_X * sx);
    const ownRatio = Math.max(0, Math.min(1, this.game.ownHp / Math.max(1, this.game.ownMaxHp)));
    ctx.fillStyle = 'rgba(22, 64, 42, 0.88)';
    ctx.fillRect(1, 2, ownW - 2, h - 4);
    ctx.fillStyle = '#3de08b';
    const ownBarH = Math.max(2, (h - 6) * ownRatio);
    ctx.fillRect(2, h - 3 - ownBarH, ownW - 4, ownBarH);

    // 4. Right Enemy Fortress (crimson)
    const foeX = ENEMY_FORTRESS_X * sx;
    const foeW = Math.max(8, w - foeX - 1);
    const foeRatio = Math.max(
      0,
      Math.min(1, this.game.enemyFortressHp / Math.max(1, this.game.enemyFortressMaxHp))
    );
    ctx.fillStyle = 'rgba(72, 20, 24, 0.88)';
    ctx.fillRect(foeX, 2, foeW, h - 4);
    ctx.fillStyle = '#f04754';
    const foeBarH = Math.max(2, (h - 6) * foeRatio);
    ctx.fillRect(foeX + 1, h - 3 - foeBarH, foeW - 2, foeBarH);

    // 4b. Mid-Map Strategic Outposts (烽火据点)
    for (const op of this.game.outposts) {
      const ox = op.x * sx;
      const oy = op.y * sy;
      const col =
        op.owner === 'player' ? '#4ee09c' : op.owner === 'enemy' ? '#ff4b55' : '#ffd166';
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(ox, oy, 4.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.fillRect(ox - 1.8, oy - 1.8, 3.6, 3.6);
    }

    // 4c. Mid-Map Supply Crates (军需宝箱)
    for (const cr of this.game.crates) {
      if (cr.collected) continue;
      const cx = cr.x * sx;
      const cy = cr.y * sy;
      const blink = 0.65 + 0.35 * Math.sin(timeSec * 12 + cr.uid);
      ctx.fillStyle = `rgba(255, 232, 102, ${blink})`;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 3.2);
      ctx.lineTo(cx + 3.2, cy);
      ctx.lineTo(cx, cy + 3.2);
      ctx.lineTo(cx - 3.2, cy);
      ctx.closePath();
      ctx.fill();
    }

    // 5. Buildings (gold squares; pulsing ring if an artisan is actively upgrading)
    for (const b of this.game.buildings) {
      const bx = b.x * sx;
      const by = b.y * sy;
      ctx.fillStyle = b.level >= 4 ? '#fff1a6' : b.level >= 3 ? '#d59bff' : '#ffd166';
      ctx.fillRect(bx - 1.8, by - 1.8, 3.6, 3.6);
      if (b.upgradeTargetLevel) {
        ctx.strokeStyle = `rgba(255, 224, 102, ${0.55 + 0.45 * Math.sin(timeSec * 12)})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(bx, by, 4.2, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 5b. Artisan workers (warm amber dots when walking/working)
    for (const art of this.game.artisans) {
      if (art.state === 'idle') continue;
      const ax = art.x * sx;
      const ay = art.y * sy;
      ctx.fillStyle = art.state === 'working' ? '#ffe066' : '#7ef2c2';
      ctx.fillRect(ax - 1.4, ay - 1.4, 2.8, 2.8);
    }

    // 6. Ally soldiers (green dots / violet cavalry)
    for (const a of this.game.allies) {
      const ax = a.x * sx;
      const ay = a.y * sy;
      ctx.fillStyle = a.kind === 'cavalry' ? '#d49eff' : '#64f29b';
      ctx.beginPath();
      ctx.arc(ax, ay, a.kind === 'cavalry' ? 2.1 : 1.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // 7. Heroes (bright cyan/gold diamonds)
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

    // 8. Enemies (red dots) & Bosses (pulsing crimson-gold alert diamond)
    for (const e of this.game.enemies) {
      if (e.hp <= 0) continue;
      const ex = e.x * sx;
      const ey = e.y * sy;
      if (e.isBoss) {
        const pulse = 4 + 2 * Math.sin(timeSec * 10);
        ctx.strokeStyle = 'rgba(255, 90, 90, 0.8)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(ex, ey, pulse, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#ff3848';
        ctx.beginPath();
        ctx.moveTo(ex, ey - 4.2);
        ctx.lineTo(ex + 4.2, ey);
        ctx.lineTo(ex, ey + 4.2);
        ctx.lineTo(ex - 4.2, ey);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else {
        ctx.fillStyle = '#ff4b55';
        ctx.beginPath();
        ctx.arc(ex, ey, 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 9. Incoming wave warning ticks on enemy camp edge
    const warns = this.game.getIncomingLaneWarnings();
    if (warns.length > 0) {
      ctx.fillStyle = `rgba(255, 209, 102, ${0.55 + 0.45 * Math.sin(timeSec * 14)})`;
      for (const row of warns) {
        const wy = (GRID_Y + row * CELL_H + CELL_H / 2) * sy;
        ctx.beginPath();
        ctx.arc(foeX - 2, wy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 10. Crisp White Glowing Camera Viewport Rectangle (tracks live zoom & pan!)
    const vx = this.game.cameraX * sx;
    const vw = Math.min(w - 1.6, this.game.getVisibleWorldW() * sx);
    const vy = Math.max(1.2, this.game.cameraY * sy);
    const vh = Math.min(h - 2.4, this.game.getVisibleWorldH() * sy);
    ctx.fillStyle = 'rgba(255, 252, 236, 0.09)';
    ctx.fillRect(vx + 0.8, vy, Math.max(8, vw - 1.6), Math.max(8, vh));

    ctx.save();
    ctx.shadowColor = 'rgba(255, 255, 255, 0.85)';
    ctx.shadowBlur = 4;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(vx + 0.8, vy, Math.max(8, vw - 1.6), Math.max(8, vh));
    ctx.restore();

    ctx.restore();
  }
}
