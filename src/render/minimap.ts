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
import { BuildingId, MapTheme, TroopClassId } from '../types';
import { AssetKey, assets } from './assets';

type MiniBuildingFaction = 'player' | 'enemy' | 'ghost';

/**
 * 仿真写实三国地形实景舆图控制器 (v2.8).
 * 动态适配 15 格经典沙盘与 26 格诸侯双营大战场，采用真实航拍拼接底图与微缩地貌纹理。
 *
 * 交互方式：
 * - 左键点击/拖拽：2D 视角自由漫游 (`game.centerCameraOnWorldPos(worldX, worldY, true)`)
 * - 鼠标滚轮：平滑缩放战场 (`game.zoomBy(...)`, 0.22x..4.00x)
 * - 右键战术指令 (`contextmenu`)：
 *   1) 若统帅令技能就绪 -> 直接朝舆图坐标释放 `game.castCommanderSkillAt(worldX, worldY)`
 *   2) 若处于双营发展模式且点击东半场 (`worldX >= GRID_X + 10 * CELL_W`)：
 *      - `Shift + 右键` -> 派出密探步兵 (`deployScout('scout_infantry', row)`)
 *      - 默认右键 -> 优先派出轻骑斥候（冷却中则自动改派密探步兵）
 *   3) 其余情况 -> 平滑移动主战场视角至点击坐标
 */
export class MinimapController {
  private ctx: CanvasRenderingContext2D;
  private dragging = false;
  private hoverPos: { x: number; y: number } | null = null;
  private lastW = 0;
  private lastH = 0;
  private dpr = 1;
  private baseCache = new Map<string, HTMLCanvasElement>();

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
      // 右键专用于战术指令 (contextmenu)，不触发左键拖屏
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

    // 舆图区域滚轮平滑缩放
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

    // 右键三国兵法快捷指令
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
        if (ev.shiftKey) {
          this.game.deployScout('scout_infantry', pos.row);
        } else if (this.game.canDeployScout('scout_cavalry').ok) {
          this.game.deployScout('scout_cavalry', pos.row);
        } else if (this.game.canDeployScout('scout_infantry').ok) {
          this.game.deployScout('scout_infantry', pos.row);
        } else {
          // 两者均在冷却时仍触发提示
          this.game.deployScout('scout_cavalry', pos.row);
        }
        return;
      }

      this.game.centerCameraOnWorldPos(pos.worldX, pos.worldY, false);
    });
  }

  private ensureSize(): { w: number; h: number } {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(116, Math.round(rect.width || 240));
    const h = Math.max(40, Math.round(rect.height || 104));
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

  private getMapAssetKey(theme: MapTheme): AssetKey {
    if (theme === 'yangtze_river') return 'map_yangtze_river';
    if (theme === 'mountain_valley') return 'map_mountain_valley';
    if (theme === 'frontier_bastion') return 'map_frontier_bastion';
    return 'map_base';
  }

  /**
   * 将真实战场航拍全景底图按当前宽度无缝镜像拼接到离屏画布，
   * 保留左侧汉军城垣、中间开阔地貌与右侧敌军寨墙，呈现写实三国实景沙盘底图。
   */
  private getStitchedBaseCanvas(
    mapImg: HTMLImageElement,
    theme: MapTheme,
    worldW: number,
    enemyFortressX: number,
    outW: number,
    outH: number
  ): HTMLCanvasElement {
    const cw = Math.max(220, Math.round(outW * this.dpr));
    const ch = Math.max(72, Math.round(outH * this.dpr));
    const key = `${theme}|${worldW}|${enemyFortressX}|${cw}x${ch}|${mapImg.src}`;
    const hit = this.baseCache.get(key);
    if (hit) return hit;

    const off = document.createElement('canvas');
    off.width = cw;
    off.height = ch;
    const octx = off.getContext('2d')!;
    const msx = cw / worldW;

    const iw = mapImg.naturalWidth;
    const ih = mapImg.naturalHeight;

    // 1. 中央旷野镜像无缝拼接
    const srcMidX = Math.round(iw * 0.22);
    const srcMidW = Math.round(iw * 0.54);
    const fieldStart = Math.floor(148 * msx);
    const fieldEnd = Math.min(cw, Math.ceil((enemyFortressX + 60) * msx));
    const segWorldW = 425;
    const segPxW = Math.max(24, segWorldW * msx);
    let segIdx = 0;
    for (let dx = fieldStart; dx < fieldEnd; dx += segPxW) {
      const drawW = Math.min(segPxW + 1.2, fieldEnd - dx);
      if (segIdx % 2 === 0) {
        octx.drawImage(mapImg, srcMidX, 0, srcMidW, ih, dx, 0, drawW, ch);
      } else {
        octx.save();
        octx.translate(dx + drawW, 0);
        octx.scale(-1, 1);
        octx.drawImage(mapImg, srcMidX, 0, srcMidW, ih, 0, 0, drawW, ch);
        octx.restore();
      }
      segIdx++;
    }

    // 2. 西侧汉军城垣羽化融合
    const leftDstW = Math.max(18, Math.round(232 * msx));
    const srcLeftW = Math.round(iw * 0.19);
    const leftTmp = document.createElement('canvas');
    leftTmp.width = leftDstW;
    leftTmp.height = ch;
    const lctx = leftTmp.getContext('2d')!;
    lctx.drawImage(mapImg, 0, 0, srcLeftW, ih, 0, 0, leftDstW, ch);
    lctx.globalCompositeOperation = 'destination-in';
    const leftFade = lctx.createLinearGradient(0, 0, leftDstW, 0);
    leftFade.addColorStop(0, 'rgba(0, 0, 0, 1)');
    leftFade.addColorStop(0.76, 'rgba(0, 0, 0, 1)');
    leftFade.addColorStop(1, 'rgba(0, 0, 0, 0)');
    lctx.fillStyle = leftFade;
    lctx.fillRect(0, 0, leftDstW, ch);
    octx.drawImage(leftTmp, 0, 0);

    // 3. 东侧敌营寨墙羽化融合
    const rightDstX = Math.max(leftDstW, Math.floor((enemyFortressX - 24) * msx));
    const rightDstW = Math.max(18, cw - rightDstX);
    const srcRightX = Math.round(iw * 0.785);
    const rightTmp = document.createElement('canvas');
    rightTmp.width = rightDstW;
    rightTmp.height = ch;
    const rctx = rightTmp.getContext('2d')!;
    rctx.drawImage(mapImg, srcRightX, 0, iw - srcRightX, ih, 0, 0, rightDstW, ch);
    rctx.globalCompositeOperation = 'destination-in';
    const rightFade = rctx.createLinearGradient(0, 0, rightDstW, 0);
    rightFade.addColorStop(0, 'rgba(0, 0, 0, 0)');
    rightFade.addColorStop(0.28, 'rgba(0, 0, 0, 1)');
    rightFade.addColorStop(1, 'rgba(0, 0, 0, 1)');
    rctx.fillStyle = rightFade;
    rctx.fillRect(0, 0, rightDstW, ch);
    octx.drawImage(rightTmp, rightDstX, 0);

    // 4. 暖古铜舆图柔光压暗边缘，凸显微缩兵马与建筑剪影
    const vignette = octx.createLinearGradient(0, 0, 0, ch);
    vignette.addColorStop(0, 'rgba(22, 14, 8, 0.28)');
    vignette.addColorStop(0.18, 'rgba(20, 14, 9, 0.06)');
    vignette.addColorStop(0.82, 'rgba(18, 12, 8, 0.08)');
    vignette.addColorStop(1, 'rgba(16, 10, 6, 0.30)');
    octx.fillStyle = vignette;
    octx.fillRect(0, 0, cw, ch);

    if (this.baseCache.size >= 8) {
      const oldestKey = this.baseCache.keys().next().value;
      if (oldestKey) this.baseCache.delete(oldestKey);
    }
    this.baseCache.set(key, off);
    return off;
  }

  /** 绘制微缩古风城池城垛、双角楼、飘动旌旗与细窄耐久条 */
  private drawMiniCitadel(
    ctx: CanvasRenderingContext2D,
    side: 'west' | 'east',
    x: number,
    wallW: number,
    h: number,
    hpRatio: number,
    timeSec: number,
    veiled: boolean,
    colorblind = false
  ): void {
    ctx.save();
    if (veiled) ctx.globalAlpha = 0.58;

    const isWest = side === 'west';
    const wallTop = 3;
    const wallH = Math.max(12, h - 6);
    const barW = 2.4;
    const bodyX = isWest ? x + barW + 0.8 : x + 1.2;
    const bodyW = Math.max(5.2, wallW - barW - 2.2);

    // 城垣石基
    const stoneGrad = ctx.createLinearGradient(bodyX, 0, bodyX + bodyW, 0);
    if (isWest) {
      stoneGrad.addColorStop(0, '#5a4e3e');
      stoneGrad.addColorStop(0.65, '#8c7a61');
      stoneGrad.addColorStop(1, '#4b3f30');
    } else {
      stoneGrad.addColorStop(0, '#4f3533');
      stoneGrad.addColorStop(0.35, '#7c534c');
      stoneGrad.addColorStop(1, '#3e2726');
    }
    ctx.fillStyle = stoneGrad;
    ctx.fillRect(bodyX, wallTop, bodyW, wallH);

    // 内侧锯齿城垛
    const crenX = isWest ? bodyX + bodyW - 1.6 : bodyX;
    const toothCount = Math.max(4, Math.floor(wallH / 7));
    const step = wallH / toothCount;
    ctx.fillStyle = isWest ? '#b8a586' : '#a87d73';
    for (let i = 0; i < toothCount; i++) {
      ctx.fillRect(crenX, wallTop + i * step + 1, 1.6, Math.max(1.8, step * 0.52));
    }

    // 上下双角楼歇山屋顶
    const roofColor = colorblind
      ? isWest
        ? '#0284c7'
        : '#c2590a'
      : isWest
      ? '#287a56'
      : '#8f242c';
    const roofRidge = colorblind
      ? '#ffffff'
      : isWest
      ? '#7ae8b2'
      : '#ff9ca4';
    for (const cy of [wallTop + 4.5, wallTop + wallH - 4.5]) {
      ctx.fillStyle = roofColor;
      ctx.beginPath();
      ctx.moveTo(bodyX + bodyW * 0.5, cy - 3.6);
      ctx.lineTo(bodyX + bodyW + 1.2, cy + 2.2);
      ctx.lineTo(bodyX - 1.2, cy + 2.2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = roofRidge;
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }

    // 中央飘动主将旌旗
    const flagX = bodyX + bodyW * 0.5;
    const flagY = wallTop + wallH * 0.5;
    const flutter = Math.sin(timeSec * 7 + (isWest ? 0 : 2.1)) * 1.1;
    ctx.strokeStyle = colorblind ? '#ffffff' : '#e8c47a';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(flagX, flagY + 4.5);
    ctx.lineTo(flagX, flagY - 4.5);
    ctx.stroke();

    ctx.fillStyle = colorblind
      ? isWest
        ? '#38bdf8'
        : '#ff922b'
      : isWest
      ? '#2fd184'
      : '#e63946';
    ctx.beginPath();
    ctx.moveTo(flagX, flagY - 4.5);
    ctx.lineTo(flagX + (isWest ? 5.2 : -5.2), flagY - 2.6 + flutter);
    ctx.lineTo(flagX, flagY - 0.3);
    ctx.closePath();
    ctx.fill();

    // 外侧细窄城防血槽
    const hpX = isWest ? x + 0.5 : x + wallW - barW - 0.5;
    ctx.fillStyle = 'rgba(12, 8, 6, 0.85)';
    ctx.fillRect(hpX, wallTop, barW, wallH);
    const fillH = Math.max(1.5, wallH * Math.max(0, Math.min(1, hpRatio)));
    ctx.fillStyle = colorblind
      ? isWest
        ? '#38bdf8'
        : '#ff922b'
      : isWest
      ? '#3fe08e'
      : '#f04754';
    ctx.fillRect(hpX + 0.3, wallTop + wallH - fillH, barW - 0.6, fillH);
    if (colorblind) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 0.55;
      ctx.strokeRect(hpX, wallTop, barW, wallH);
    }

    ctx.restore();
  }

  /** 绘制微型写实建筑剪影（粮仓人字屋顶、红炉工坊、木箭塔、军帐、拒马、抛石机） */
  private drawMiniBuildingSilhouette(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    defId: BuildingId,
    faction: MiniBuildingFaction,
    level: number,
    disabled: boolean,
    timeSec: number,
    colorblind = false
  ): void {
    ctx.save();
    ctx.translate(x, y);

    const isGhost = faction === 'ghost';
    const isEnemy = faction === 'enemy';
    if (isGhost) {
      ctx.globalAlpha = 0.62;
    }

    // 柔和接地影
    if (!isGhost) {
      ctx.fillStyle = 'rgba(12, 8, 5, 0.5)';
      ctx.beginPath();
      ctx.ellipse(0.4, 2.4, 3.6, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const roofFill = disabled
      ? '#62e6ff'
      : isGhost
      ? '#6fb8c8'
      : colorblind
      ? isEnemy
        ? level >= 3
          ? '#ff922b'
          : '#ea7917'
        : level >= 4
        ? '#bae6fd'
        : '#38bdf8'
      : isEnemy
      ? level >= 3
        ? '#ff4d5c'
        : '#c42b38'
      : level >= 4
      ? '#ffe98a'
      : level >= 3
      ? '#cfa2ff'
      : '#e8b954';
    const wallFill = isGhost
      ? '#2b4752'
      : colorblind
      ? isEnemy
        ? '#5c2d0c'
        : '#0c3554'
      : isEnemy
      ? '#4a1d20'
      : '#4a3621';
    const strokeCol = disabled
      ? '#d8fcff'
      : isGhost
      ? '#a8e4f0'
      : colorblind
      ? '#ffffff'
      : isEnemy
      ? '#ffd0d6'
      : '#fff1c9';

    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 0.65;

    switch (defId) {
      case 'granary': {
        // 人字坡顶粮仓
        ctx.fillStyle = wallFill;
        ctx.fillRect(-2.6, -0.4, 5.2, 3.0);
        ctx.fillStyle = roofFill;
        ctx.beginPath();
        ctx.moveTo(0, -3.5);
        ctx.lineTo(3.4, -0.2);
        ctx.lineTo(-3.4, -0.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'foundry': {
        // 铁匠工坊 + 红炉火光
        ctx.fillStyle = wallFill;
        ctx.fillRect(-2.8, -1.2, 5.6, 3.6);
        ctx.fillStyle = roofFill;
        ctx.fillRect(-3.2, -2.6, 6.4, 1.6);
        // 红炉火口
        const glow = 0.72 + 0.28 * Math.sin(timeSec * 11 + x);
        ctx.fillStyle = disabled ? '#8cf4ff' : `rgba(255, 118, 42, ${glow})`;
        ctx.fillRect(-1.1, 0.2, 2.2, 1.8);
        ctx.strokeRect(-2.8, -1.2, 5.6, 3.6);
        break;
      }
      case 'arrow_tower': {
        // 高耸木箭塔
        ctx.fillStyle = wallFill;
        ctx.fillRect(-1.5, -1.6, 3.0, 4.4);
        ctx.fillStyle = roofFill;
        ctx.beginPath();
        ctx.moveTo(0, -4.4);
        ctx.lineTo(3.0, -1.5);
        ctx.lineTo(-3.0, -1.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'barracks': {
        // 尖顶军帐 + 小令旗
        ctx.fillStyle = roofFill;
        ctx.beginPath();
        ctx.moveTo(0, -3.6);
        ctx.lineTo(3.3, 2.5);
        ctx.lineTo(-3.3, 2.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = wallFill;
        ctx.fillRect(-0.9, 0.4, 1.8, 2.1);
        break;
      }
      case 'barricade': {
        // 交叉尖木拒马
        ctx.strokeStyle = roofFill;
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        ctx.moveTo(-2.9, -2.0);
        ctx.lineTo(2.9, 2.2);
        ctx.moveTo(-2.9, 2.2);
        ctx.lineTo(2.9, -2.0);
        ctx.moveTo(-3.2, 0.1);
        ctx.lineTo(3.2, 0.1);
        ctx.stroke();
        break;
      }
      case 'trebuchet': {
        // 抛石机木架与斜举长臂
        ctx.fillStyle = wallFill;
        ctx.fillRect(-2.6, 0.4, 5.2, 2.0);
        ctx.strokeStyle = roofFill;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(-2.4, 1.6);
        ctx.lineTo(2.8, -3.2);
        ctx.stroke();
        ctx.fillStyle = strokeCol;
        ctx.beginPath();
        ctx.arc(2.8, -3.2, 1.2, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
    }

    if (disabled && !isGhost) {
      ctx.strokeStyle = `rgba(114, 245, 255, ${0.55 + 0.4 * Math.sin(timeSec * 14)})`;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  /** 绘制已揭穿的稻草人疑兵假营微缩标记 */
  private drawExposedDecoyMark(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.18);
    ctx.strokeStyle = '#d4b06a';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(0, -3.2);
    ctx.lineTo(0, 2.8);
    ctx.moveTo(-2.6, -0.8);
    ctx.lineTo(2.6, -0.8);
    ctx.stroke();
    ctx.fillStyle = '#e8cb88';
    ctx.beginPath();
    ctx.arc(0, -3.2, 1.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.setLineDash([1.6, 1.6]);
    ctx.strokeStyle = 'rgba(232, 198, 120, 0.72)';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.arc(0, 0, 4.3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  /** 绘制微缩古铜罗盘四向针标 */
  private drawBronzeCompassRose(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number
  ): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(20, 14, 9, 0.62)';
    ctx.beginPath();
    ctx.arc(0, 0, radius + 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(218, 178, 102, 0.65)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();

    // 四向古铜针尖
    const pts = [
      [0, -radius],
      [radius * 0.28, -radius * 0.28],
      [radius, 0],
      [radius * 0.28, radius * 0.28],
      [0, radius],
      [-radius * 0.28, radius * 0.28],
      [-radius, 0],
      [-radius * 0.28, -radius * 0.28]
    ];
    ctx.fillStyle = 'rgba(238, 198, 118, 0.82)';
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.closePath();
    ctx.fill();

    // 北向朱红针头
    ctx.fillStyle = '#e6534b';
    ctx.beginPath();
    ctx.moveTo(0, -radius);
    ctx.lineTo(radius * 0.25, -radius * 0.25);
    ctx.lineTo(-radius * 0.25, -radius * 0.25);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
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
    const cb = Boolean(this.game.displaySettings?.colorblindMode);

    const sx = w / worldW;
    const sy = h / STAGE_H;

    // 1. 真实航拍写实战场底图（离屏无缝拼接缓存）
    const mapKey = this.getMapAssetKey(this.game.selectedMapTheme);
    const mapImg = assets.get(mapKey) ?? assets.get('map_base');
    if (mapImg) {
      const stitched = this.getStitchedBaseCanvas(
        mapImg,
        this.game.selectedMapTheme,
        worldW,
        enemyFortressX,
        w,
        h
      );
      ctx.drawImage(stitched, 0, 0, stitched.width, stitched.height, 0, 0, w, h);
    } else {
      const bg = ctx.createLinearGradient(0, 0, w, 0);
      bg.addColorStop(0, '#2d2419');
      bg.addColorStop(0.5, '#413322');
      bg.addColorStop(1, '#311e19');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
    }

    // 2. 微缩实景地形纹理叠绘（杜绝抽象纯色块）
    const waterImg = assets.get('terrain_water');
    const mountainImg = assets.get('terrain_mountain');
    const oilImg = assets.get('terrain_oilgrass');
    const highlandImg = assets.get('terrain_highland');

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < gridCols; c++) {
        const tile = this.game.tiles[r]?.[c];
        if (!tile) continue;
        const tx = (GRID_X + c * CELL_W) * sx;
        const ty = (GRID_Y + r * CELL_H) * sy;
        const tw = CELL_W * sx;
        const th = CELL_H * sy;

        if (tile.wasteland) {
          // 微缩金褐荒地与疏草土纹
          ctx.fillStyle = `rgba(148, 122, 62, ${0.42 + 0.14 * Math.sin(timeSec * 4.5 + c)})`;
          ctx.fillRect(tx, ty, tw, th);
          ctx.strokeStyle = 'rgba(218, 192, 118, 0.45)';
          ctx.lineWidth = 0.65;
          ctx.beginPath();
          ctx.moveTo(tx + 1.2, ty + th * 0.35);
          ctx.lineTo(tx + tw - 1.2, ty + th * 0.25);
          ctx.moveTo(tx + 1.5, ty + th * 0.72);
          ctx.lineTo(tx + tw - 1.5, ty + th * 0.62);
          ctx.stroke();
        } else if (tile.fertile) {
          // 微缩绿金开垦良田田垄纹
          ctx.fillStyle = 'rgba(54, 126, 68, 0.52)';
          ctx.fillRect(tx, ty, tw, th);
          ctx.strokeStyle = 'rgba(186, 224, 126, 0.52)';
          ctx.lineWidth = 0.65;
          for (let k = 1; k <= 3; k++) {
            const fy = ty + (th * k) / 4;
            ctx.beginPath();
            ctx.moveTo(tx + 0.8, fy);
            ctx.lineTo(tx + tw - 0.8, fy);
            ctx.stroke();
          }
          ctx.strokeStyle = 'rgba(128, 98, 56, 0.5)';
          ctx.lineWidth = 0.5;
          ctx.strokeRect(tx + 0.2, ty + 0.2, tw - 0.4, th - 0.4);
        } else if (tile.terrain === 'water') {
          // 实景水域纹理 + 浅黄沙岸边 + 流动波光
          if (waterImg) {
            ctx.save();
            ctx.globalAlpha = 0.88;
            ctx.drawImage(waterImg, tx - 0.3, ty - 0.3, tw + 0.6, th + 0.6);
            ctx.restore();
          } else {
            const wg = ctx.createLinearGradient(tx, ty, tx, ty + th);
            wg.addColorStop(0, '#2a6b8c');
            wg.addColorStop(1, '#1d4f6e');
            ctx.fillStyle = wg;
            ctx.fillRect(tx, ty, tw + 0.3, th + 0.3);
          }
          // 仅在临岸边绘制细腻浅黄沙岸线，自然衔接河道
          ctx.fillStyle = 'rgba(218, 192, 138, 0.48)';
          const sandW = Math.max(1.0, Math.min(2.0, tw * 0.14));
          if (this.game.tiles[r - 1]?.[c]?.terrain !== 'water') {
            ctx.fillRect(tx, ty, tw, sandW * 0.7);
          }
          if (this.game.tiles[r + 1]?.[c]?.terrain !== 'water') {
            ctx.fillRect(tx, ty + th - sandW * 0.7, tw, sandW * 0.7);
          }
          if (this.game.tiles[r]?.[c - 1]?.terrain !== 'water') {
            ctx.fillRect(tx, ty, sandW, th);
          }
          if (this.game.tiles[r]?.[c + 1]?.terrain !== 'water') {
            ctx.fillRect(tx + tw - sandW, ty, sandW, th);
          }
          // 流动河面波光
          const waveShift = ((timeSec * 9 + c * 4.7 + r * 3.1) % Math.max(4, tw));
          const waveAlpha = 0.28 + 0.22 * Math.sin(timeSec * 3.5 + c * 1.1 + r);
          ctx.strokeStyle = `rgba(202, 242, 255, ${waveAlpha})`;
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.moveTo(tx + waveShift * 0.45, ty + th * 0.42);
          ctx.lineTo(tx + Math.min(tw - 0.8, waveShift * 0.45 + tw * 0.42), ty + th * 0.42);
          ctx.stroke();
        } else if (tile.terrain === 'grass_oil') {
          // 实景油草密林纹理 + 燃烧跃动火焰
          if (oilImg) {
            ctx.save();
            ctx.globalAlpha = 0.86;
            ctx.drawImage(oilImg, tx, ty, tw + 0.3, th + 0.3);
            ctx.restore();
          } else {
            ctx.fillStyle = 'rgba(92, 108, 42, 0.72)';
            ctx.fillRect(tx, ty, tw, th);
          }
          if (tile.burningTimer > 0) {
            const flicker = 0.62 + 0.32 * Math.sin(timeSec * 14 + c * 2.1 + r);
            ctx.fillStyle = `rgba(255, 118, 32, ${flicker})`;
            ctx.fillRect(tx, ty, tw, th);
            ctx.fillStyle = `rgba(255, 224, 102, ${flicker * 0.9})`;
            ctx.beginPath();
            ctx.moveTo(tx + tw * 0.5, ty + th * 0.14);
            ctx.lineTo(tx + tw * 0.76, ty + th * 0.82);
            ctx.lineTo(tx + tw * 0.24, ty + th * 0.82);
            ctx.closePath();
            ctx.fill();
          }
        } else if (tile.terrain === 'highland') {
          // 石砌高台立体浮雕（左上受光高光 + 东南暗面）
          if (highlandImg) {
            ctx.save();
            ctx.globalAlpha = 0.84;
            ctx.drawImage(highlandImg, tx, ty, tw, th);
            ctx.restore();
          } else {
            ctx.fillStyle = 'rgba(156, 134, 96, 0.62)';
            ctx.fillRect(tx, ty, tw, th);
          }
          ctx.fillStyle = 'rgba(255, 238, 198, 0.42)';
          ctx.fillRect(tx, ty, tw, 1.1);
          ctx.fillRect(tx, ty, 1.1, th);
          ctx.fillStyle = 'rgba(30, 20, 12, 0.56)';
          ctx.fillRect(tx, ty + th - 1.3, tw, 1.3);
          ctx.fillRect(tx + tw - 1.3, ty, 1.3, th);
        } else if (tile.terrain === 'mountain') {
          // 东南投射山影 + 实景山峰缩略图
          ctx.fillStyle = 'rgba(18, 12, 8, 0.46)';
          ctx.beginPath();
          ctx.ellipse(tx + tw * 0.62, ty + th * 0.78, tw * 0.48, th * 0.28, 0, 0, Math.PI * 2);
          ctx.fill();
          if (mountainImg) {
            ctx.drawImage(mountainImg, tx - tw * 0.08, ty - th * 0.16, tw * 1.16, th * 1.16);
          } else {
            ctx.fillStyle = '#5e564e';
            ctx.beginPath();
            ctx.moveTo(tx + tw * 0.5, ty - th * 0.08);
            ctx.lineTo(tx + tw * 0.96, ty + th * 0.92);
            ctx.lineTo(tx + tw * 0.04, ty + th * 0.92);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = 'rgba(230, 224, 212, 0.58)';
            ctx.beginPath();
            ctx.moveTo(tx + tw * 0.5, ty - th * 0.08);
            ctx.lineTo(tx + tw * 0.5, ty + th * 0.92);
            ctx.lineTo(tx + tw * 0.04, ty + th * 0.92);
            ctx.closePath();
            ctx.fill();
          }
        }
      }
    }

    // 2b. 敌军变阵战线柔光警示带
    if (this.game.activeStrategyLane >= 0 && this.game.activeStrategyAlertTimer > 0) {
      const ly = (GRID_Y + this.game.activeStrategyLane * CELL_H) * sy;
      const lh = CELL_H * sy;
      const alpha = 0.16 + 0.14 * Math.sin(timeSec * 12);
      ctx.fillStyle = `rgba(255, 178, 56, ${alpha})`;
      ctx.fillRect(GRID_X * sx, ly, (enemyFortressX - GRID_X) * sx, lh);
    }

    // 3. 极淡帛书战线与战区标线
    ctx.strokeStyle = 'rgba(244, 214, 152, 0.10)';
    ctx.lineWidth = 0.55;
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
    ctx.lineWidth = 0.85;
    sectorCols.forEach((sc, idx) => {
      const lx = (GRID_X + sc * CELL_W) * sx;
      ctx.strokeStyle =
        dualBase && idx === 0
          ? 'rgba(130, 232, 176, 0.44)'
          : dualBase && idx === 1
          ? 'rgba(246, 134, 128, 0.48)'
          : 'rgba(240, 206, 132, 0.28)';
      ctx.beginPath();
      ctx.moveTo(lx, 2.5);
      ctx.lineTo(lx, h - 2.5);
      ctx.stroke();
    });
    ctx.restore();

    // 4. 西侧我军城池 & 东侧敌军城池（微缩城垛+双角楼+飘旗+细血槽）
    const ownW = Math.max(9.5, PLAYER_CITADEL_X * sx);
    const ownRatio = Math.max(0, Math.min(1, this.game.ownHp / Math.max(1, this.game.ownMaxHp)));
    this.drawMiniCitadel(ctx, 'west', 0.5, ownW, h, ownRatio, timeSec, false, cb);

    const foeX = enemyFortressX * sx;
    const foeW = Math.max(9.5, w - foeX - 0.5);
    const foeRatio = Math.max(
      0,
      Math.min(1, this.game.enemyFortressHp / Math.max(1, this.game.enemyFortressMaxHp))
    );
    let eastCitadelVeiled = false;
    if (fogActive && this.game.spyRevealTimer <= 0) {
      eastCitadelVeiled = true;
      for (let r = 0; r < ROWS; r++) {
        if (this.game.getFogAtCell(r, gridCols - 1) >= 1) {
          eastCitadelVeiled = false;
          break;
        }
      }
    }
    this.drawMiniCitadel(ctx, 'east', foeX, foeW, h, foeRatio, timeSec, eastCitadelVeiled, cb);

    // 5. 古风暗墨云雾（发展模式战争迷雾，柔和遮蔽未探明区）
    if (fogActive) {
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < gridCols; c++) {
          const fog = this.game.getFogAtCell(r, c);
          if (fog === 2) continue;
          const tx = (GRID_X + c * CELL_W) * sx;
          const ty = (GRID_Y + r * CELL_H) * sy;
          const tw = CELL_W * sx;
          const th = CELL_H * sy;
          if (fog === 0) {
            ctx.fillStyle = 'rgba(15, 13, 12, 0.76)';
            ctx.fillRect(tx - 0.2, ty - 0.2, tw + 0.5, th + 0.5);
            // 古风墨云轻卷层次
            const drift = Math.sin(timeSec * 0.8 + c * 0.7 + r * 1.4) * 0.9;
            ctx.fillStyle = 'rgba(34, 29, 25, 0.45)';
            ctx.beginPath();
            ctx.arc(tx + tw * 0.45 + drift, ty + th * 0.48, Math.max(tw, th) * 0.48, 0, Math.PI * 2);
            ctx.fill();
          } else {
            // 记忆区轻淡烟岚
            ctx.fillStyle = 'rgba(20, 18, 16, 0.38)';
            ctx.fillRect(tx - 0.1, ty - 0.1, tw + 0.3, th + 0.3);
          }
        }
      }
      // 密探全图明视期间：东营绘制翠金军情视界框
      if (this.game.spyRevealTimer > 0) {
        const rx = (GRID_X + 15 * CELL_W) * sx;
        const rw = Math.max(10, w - rx - 2);
        const pulse = 0.58 + 0.32 * Math.sin(timeSec * 7);
        ctx.strokeStyle = `rgba(116, 236, 206, ${pulse})`;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(rx, 2.2, rw, h - 4.4);
      }
    }

    // 6. 中场战略据点（烽火台）
    for (const op of this.game.outposts) {
      const ox = op.x * sx;
      const oy = op.y * sy;
      const col = cb
        ? op.owner === 'player'
          ? '#38bdf8'
          : op.owner === 'enemy'
          ? '#ff922b'
          : '#f8fafc'
        : op.owner === 'player'
        ? '#4ee09c'
        : op.owner === 'enemy'
        ? '#ff525e'
        : '#ffd166';
      ctx.strokeStyle = cb ? '#ffffff' : col;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(ox, oy, 4.0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.fillRect(ox - 1.6, oy - 1.6, 3.2, 3.2);
    }

    // 7. 军需宝箱
    for (const cr of this.game.crates) {
      if (cr.collected) continue;
      if (fogActive && this.game.getFogAtWorld(cr.x, cr.y) < 1) continue;
      const cx = cr.x * sx;
      const cy = cr.y * sy;
      const blink = 0.65 + 0.35 * Math.sin(timeSec * 12 + cr.uid);
      ctx.fillStyle = `rgba(255, 232, 102, ${blink})`;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 2.9);
      ctx.lineTo(cx + 2.9, cy);
      ctx.lineTo(cx, cy + 2.9);
      ctx.lineTo(cx - 2.9, cy);
      ctx.closePath();
      ctx.fill();
    }

    // 8. 记忆区敌方情报残影 (fog === 1)
    if (fogActive) {
      for (const sb of this.game.scoutedRivalBuildings) {
        if (this.game.getFogAtCell(sb.row, sb.col) !== 1) continue;
        const bx = (GRID_X + sb.col * CELL_W + CELL_W / 2) * sx;
        const by = (GRID_Y + sb.row * CELL_H + CELL_H / 2) * sy;
        this.drawMiniBuildingSilhouette(ctx, bx, by, sb.defId, 'ghost', sb.level, false, timeSec);
      }
      for (const sh of this.game.scoutedRivalHeroes) {
        if (this.game.getFogAtCell(sh.row, sh.col) !== 1) continue;
        const hx = (GRID_X + sh.col * CELL_W + CELL_W / 2) * sx;
        const hy = (GRID_Y + sh.row * CELL_H + CELL_H / 2) * sy;
        ctx.fillStyle = 'rgba(196, 118, 224, 0.56)';
        ctx.beginPath();
        ctx.moveTo(hx, hy - 3.1);
        ctx.lineTo(hx + 2.9, hy);
        ctx.lineTo(hx, hy + 3.1);
        ctx.lineTo(hx - 2.9, hy);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(166, 228, 240, 0.72)';
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }
    }

    // 9. 敌方真实建筑、疑兵假营与敌将
    if (dualBase) {
      for (const rb of this.game.rivalBuildings) {
        if (rb.hp <= 0) continue;
        if (fogActive && this.game.getFogAtCell(rb.row, rb.col) < 2) continue;
        const bx = rb.x * sx;
        const by = rb.y * sy;
        this.drawMiniBuildingSilhouette(
          ctx,
          bx,
          by,
          rb.defId,
          'enemy',
          rb.level,
          rb.disabledTimer > 0,
          timeSec,
          cb
        );
      }

      // 敌方疑兵草人假营：未揭穿时在明视/记忆区伪装成逼真敌营建筑，揭穿后显稻草木架虚影
      for (const decoy of this.game.rivalDecoys) {
        const fog = fogActive ? this.game.getFogAtCell(decoy.row, decoy.col) : 2;
        if (fog === 0) continue;
        const dx = decoy.x * sx;
        const dy = decoy.y * sy;
        if (decoy.exposed) {
          this.drawExposedDecoyMark(ctx, dx, dy);
        } else {
          this.drawMiniBuildingSilhouette(
            ctx,
            dx,
            dy,
            decoy.disguiseAs,
            fog === 2 ? 'enemy' : 'ghost',
            2,
            false,
            timeSec,
            cb
          );
        }
      }

      for (const rh of this.game.rivalHeroes) {
        if (rh.hp <= 0) continue;
        if (fogActive && this.game.getFogAtCell(rh.row, rh.col) < 2) continue;
        const hx = rh.x * sx;
        const hy = rh.y * sy;
        ctx.fillStyle = rh.disabledTimer > 0 ? '#72f0ff' : cb ? '#ff922b' : '#e040fb';
        ctx.beginPath();
        ctx.moveTo(hx, hy - 3.6);
        ctx.lineTo(hx + 3.4, hy);
        ctx.lineTo(hx, hy + 3.6);
        ctx.lineTo(hx - 3.4, hy);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = cb ? '#ffffff' : '#ffe0f4';
        ctx.lineWidth = cb ? 1.0 : 0.8;
        ctx.stroke();
      }
    }

    // 10. 己方微缩建筑剪影
    for (const b of this.game.buildings) {
      const bx = b.x * sx;
      const by = b.y * sy;
      this.drawMiniBuildingSilhouette(ctx, bx, by, b.defId, 'player', b.level, false, timeSec, cb);
      if (b.upgradeTargetLevel) {
        ctx.strokeStyle = `rgba(255, 224, 102, ${0.55 + 0.42 * Math.sin(timeSec * 12)})`;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.arc(bx, by, 4.4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 10b. 施工/赶路工匠
    for (const art of this.game.artisans) {
      if (art.state === 'idle') continue;
      const ax = art.x * sx;
      const ay = art.y * sy;
      ctx.fillStyle = cb ? '#bae6fd' : art.state === 'working' ? '#ffe066' : '#7ef2c2';
      ctx.fillRect(ax - 1.2, ay - 1.2, 2.4, 2.4);
    }

    // 11. 己方兵团（步卒翠绿 / 铁骑紫金；色盲模式高对比天青+白描边）
    for (const a of this.game.allies) {
      const ax = a.x * sx;
      const ay = a.y * sy;
      ctx.fillStyle = cb
        ? a.kind === 'cavalry'
          ? '#7dd3fc'
          : '#38bdf8'
        : a.kind === 'cavalry'
        ? '#d8a6ff'
        : '#5ef098';
      ctx.beginPath();
      ctx.arc(ax, ay, a.kind === 'cavalry' ? 2.1 : 1.65, 0, Math.PI * 2);
      ctx.fill();
      if (cb) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 0.65;
        ctx.stroke();
      }
    }

    // 12. 己方名将（固守青玉菱 / 突击金煌菱；色盲模式天青/浅蓝+白边）
    for (const hero of this.game.heroes) {
      const hx = hero.x * sx;
      const hy = hero.y * sy;
      ctx.fillStyle = cb
        ? hero.stance === 'assault'
          ? '#7dd3fc'
          : '#38bdf8'
        : hero.stance === 'assault'
        ? '#ffe066'
        : '#5ef2ff';
      ctx.beginPath();
      ctx.moveTo(hx, hy - 3.6);
      ctx.lineTo(hx + 3.4, hy);
      ctx.lineTo(hx, hy + 3.6);
      ctx.lineTo(hx - 3.4, hy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = cb ? '#ffffff' : '#140c06';
      ctx.lineWidth = cb ? 1.0 : 0.75;
      ctx.stroke();
    }

    // 13. 敌军与 Boss（严守战争迷雾，绝不泄露迷雾内敌军；色盲模式琥珀橙+白边）
    for (const e of this.game.enemies) {
      if (e.hp <= 0) continue;
      if (fogActive && this.game.getFogAtWorld(e.x, e.y) < 2) continue;
      const ex = e.x * sx;
      const ey = e.y * sy;
      if (e.isBoss) {
        const pulse = 4.2 + 1.9 * Math.sin(timeSec * 10);
        ctx.strokeStyle = cb ? 'rgba(255, 146, 43, 0.92)' : 'rgba(255, 92, 92, 0.85)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(ex, ey, pulse, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = cb ? '#ff922b' : '#ff3848';
        ctx.beginPath();
        ctx.moveTo(ex, ey - 4.1);
        ctx.lineTo(ex + 4.1, ey);
        ctx.lineTo(ex, ey + 4.1);
        ctx.lineTo(ex - 4.1, ey);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = cb ? '#ffffff' : '#ffd166';
        ctx.lineWidth = 1.05;
        ctx.stroke();
      } else {
        ctx.fillStyle = cb ? '#ff922b' : '#ff4b55';
        ctx.beginPath();
        ctx.arc(ex, ey, cb ? 2.0 : 1.85, 0, Math.PI * 2);
        ctx.fill();
        if (cb) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 0.6;
          ctx.stroke();
        }
      }
    }

    // 14. 巡逻军犬（琥珀/赤红猎犬标 + 极淡嗅探环；敌犬受战争迷雾遮蔽）
    for (const hd of this.game.guardHounds) {
      if (hd.hp <= 0) continue;
      if (hd.faction === 'enemy' && fogActive && this.game.getFogAtWorld(hd.x, hd.y) < 2) continue;
      const hx = hd.x * sx;
      const hy = hd.y * sy;
      const alerting = hd.barkTimer > 0 || hd.chasingSpyUid !== null;
      const sniffR = Math.max(4.5, Math.min(11, hd.detectRadius * sx));

      ctx.save();
      ctx.setLineDash([1.8, 1.8]);
      ctx.strokeStyle = cb
        ? hd.faction === 'player'
          ? alerting
            ? 'rgba(56, 189, 248, 0.9)'
            : 'rgba(56, 189, 248, 0.42)'
          : alerting
          ? 'rgba(255, 146, 43, 0.92)'
          : 'rgba(255, 146, 43, 0.44)'
        : hd.faction === 'player'
        ? alerting
          ? 'rgba(255, 224, 102, 0.75)'
          : 'rgba(246, 198, 96, 0.30)'
        : alerting
        ? 'rgba(255, 96, 96, 0.78)'
        : 'rgba(255, 118, 102, 0.32)';
      ctx.lineWidth = alerting ? 1.0 : 0.7;
      ctx.beginPath();
      ctx.arc(hx, hy, sniffR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // 微缩巡逻犬点与竖耳剪影
      ctx.fillStyle = cb
        ? hd.faction === 'player'
          ? '#38bdf8'
          : '#ff922b'
        : hd.faction === 'player'
        ? '#f5b841'
        : '#e84855';
      ctx.beginPath();
      ctx.arc(hx, hy, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(hx - 1.8, hy - 1.2);
      ctx.lineTo(hx - 1.2, hy - 3.3);
      ctx.lineTo(hx - 0.1, hy - 1.7);
      ctx.moveTo(hx + 1.8, hy - 1.2);
      ctx.lineTo(hx + 1.2, hy - 3.3);
      ctx.lineTo(hx + 0.1, hy - 1.7);
      ctx.fill();
      ctx.strokeStyle = cb ? '#ffffff' : hd.faction === 'player' ? '#4ee09c' : '#26080b';
      ctx.lineWidth = cb ? 0.9 : 0.7;
      ctx.beginPath();
      ctx.arc(hx, hy, 2.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 15. 轻骑斥候（金青小旗标）、密探步兵（青蓝潜行标）与暴露的敌方细作（朱赤告警）
    for (const sp of this.game.spies) {
      if (sp.hp <= 0) continue;
      if (sp.faction === 'enemy' && sp.stealth && sp.detectionProgress <= 0.2) continue;
      const spx = sp.x * sx;
      const spy = sp.y * sy;
      const phase = (timeSec * 1.4 + sp.uid * 0.37) % 1;

      if (sp.faction === 'enemy') {
        // 暴露的敌方细作：高对比告警
        const alertR = 3.0 + phase * 7.5;
        ctx.strokeStyle = cb
          ? `rgba(255, 146, 43, ${(1 - phase) * 0.95})`
          : `rgba(255, 64, 76, ${(1 - phase) * 0.95})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(spx, spy, alertR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = cb ? '#ff922b' : '#ff2e44';
        ctx.beginPath();
        ctx.moveTo(spx, spy - 3.4);
        ctx.lineTo(spx + 3.1, spy);
        ctx.lineTo(spx, spy + 3.4);
        ctx.lineTo(spx - 3.1, spy);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = cb ? '#ffffff' : '#ffe066';
        ctx.lineWidth = 0.95;
        ctx.stroke();
      } else if (sp.kind === 'scout_cavalry') {
        // 轻骑斥候：金青色骑兵小旗标 + 疾驰微环
        const haloR = 3.2 + phase * 7.2;
        ctx.strokeStyle = cb
          ? `rgba(56, 189, 248, ${(1 - phase) * 0.85})`
          : `rgba(116, 238, 214, ${(1 - phase) * 0.72})`;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.arc(spx, spy, haloR, 0, Math.PI * 2);
        ctx.stroke();

        // 奔马底座与背插青金令旗
        ctx.fillStyle = cb ? '#38bdf8' : '#ffe074';
        ctx.beginPath();
        ctx.ellipse(spx, spy + 1.1, 2.8, 1.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = cb ? '#ffffff' : '#140c06';
        ctx.lineWidth = 0.75;
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(spx - 0.6, spy + 1.0);
        ctx.lineTo(spx - 0.6, spy - 4.6);
        ctx.stroke();

        ctx.fillStyle = cb ? '#38bdf8' : '#4ff2e4';
        ctx.beginPath();
        ctx.moveTo(spx - 0.6, spy - 4.6);
        ctx.lineTo(spx + 3.8, spy - 3.2);
        ctx.lineTo(spx - 0.6, spy - 1.6);
        ctx.closePath();
        ctx.fill();
      } else {
        // 密探步兵：青蓝潜行细作标（受警戒时转琥珀）
        const sonarR = 2.6 + phase * 6.8;
        const alertRgb = sp.detectionProgress > 0.35 ? '255, 180, 68' : '56, 189, 248';
        ctx.strokeStyle = `rgba(${alertRgb}, ${(1 - phase) * 0.85})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(spx, spy, sonarR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = sp.detectionProgress > 0.35 ? '#ffb74d' : cb ? '#38bdf8' : '#4ad6f8';
        ctx.beginPath();
        ctx.moveTo(spx, spy - 3.0);
        ctx.lineTo(spx + 2.7, spy + 1.6);
        ctx.lineTo(spx - 2.7, spy + 1.6);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = cb ? '#ffffff' : '#071b24';
        ctx.lineWidth = cb ? 0.9 : 0.7;
        ctx.stroke();
      }
    }

    // 15b. 双营排兵布阵：各兵种微缩集结战旗 + 骑兵侧翼/冲锋虚线战术箭矢
    if (dualBase) {
      const cavSt = this.game.troopStates.cavalry;
      if (cavSt && (cavSt.order === 'flank' || cavSt.order === 'charge')) {
        const startX = (GRID_X + (cavSt.rallyCol + 0.5) * CELL_W) * sx;
        const startY = (GRID_Y + cavSt.rallyRow * CELL_H + CELL_H / 2) * sy;
        const destRow = cavSt.order === 'flank' ? this.game.resolveBestFlankRow() : cavSt.rallyRow;
        const endX = Math.min(foeX - 6, Math.max(startX + 26, (GRID_X + (gridCols - 4.5) * CELL_W) * sx));
        const endY = (GRID_Y + destRow * CELL_H + CELL_H / 2) * sy;
        const midX = (startX + endX) * 0.5;
        const ctrlY =
          cavSt.order === 'flank'
            ? Math.max(8, Math.min(h - 8, endY + (destRow <= 1 ? -7 : 7)))
            : (startY + endY) * 0.5;

        ctx.save();
        ctx.strokeStyle = cb
          ? 'rgba(56, 189, 248, 0.92)'
          : cavSt.order === 'flank'
          ? 'rgba(255, 198, 88, 0.84)'
          : 'rgba(255, 114, 72, 0.88)';
        ctx.lineWidth = 1.35;
        ctx.setLineDash([4, 3]);
        ctx.lineDashOffset = -timeSec * 14;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.quadraticCurveTo(midX, ctrlY, endX, endY);
        ctx.stroke();
        ctx.setLineDash([]);

        // 箭头尖端
        const ang = Math.atan2(endY - ctrlY, endX - midX);
        const headLen = 4.6;
        ctx.fillStyle = cb ? '#38bdf8' : cavSt.order === 'flank' ? '#ffd166' : '#ff7b4c';
        ctx.beginPath();
        ctx.moveTo(endX, endY);
        ctx.lineTo(endX - Math.cos(ang - 0.52) * headLen, endY - Math.sin(ang - 0.52) * headLen);
        ctx.lineTo(endX - Math.cos(ang + 0.52) * headLen, endY - Math.sin(ang + 0.52) * headLen);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      const bannerPalette: Record<TroopClassId, { fill: string; trim: string; xShift: number }> = cb
        ? {
            cavalry: { fill: '#0284c7', trim: '#ffffff', xShift: -2.2 },
            infantry: { fill: '#38bdf8', trim: '#ffffff', xShift: 0 },
            ranged: { fill: '#7dd3fc', trim: '#ffffff', xShift: 2.2 }
          }
        : {
            cavalry: { fill: '#e04238', trim: '#ffd166', xShift: -2.2 },
            infantry: { fill: '#2eb872', trim: '#f0cf82', xShift: 0 },
            ranged: { fill: '#35a4e8', trim: '#ffe08a', xShift: 2.2 }
          };

      for (const cls of ['ranged', 'infantry', 'cavalry'] as TroopClassId[]) {
        const st = this.game.troopStates[cls];
        if (!st?.rallyActive) continue;
        const pal = bannerPalette[cls];
        const bx = (GRID_X + (st.rallyCol + 0.5) * CELL_W) * sx + pal.xShift;
        const by = (GRID_Y + st.rallyRow * CELL_H + CELL_H / 2) * sy;

        ctx.save();
        // 集结底座环与指令脉冲扩散圈
        ctx.strokeStyle = pal.trim;
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.ellipse(bx, by + 1.5, 3.2, 1.5, 0, 0, Math.PI * 2);
        ctx.stroke();

        if (st.pulseTimer > 0) {
          const pFrac = 1 - Math.min(1, st.pulseTimer / 1.5);
          ctx.globalAlpha = Math.max(0.12, 1 - pFrac);
          ctx.strokeStyle = pal.trim;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.arc(bx, by, 3.5 + pFrac * 9.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        // 战旗木杆 + 飘动燕尾旗面 + 铜枪尖
        const poleH = h >= 72 ? 9.5 : 7.5;
        const flutter = Math.sin(timeSec * 8 + pal.xShift) * 0.9;
        ctx.strokeStyle = '#f5d488';
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.moveTo(bx, by + 1.4);
        ctx.lineTo(bx, by - poleH);
        ctx.stroke();

        ctx.fillStyle = pal.fill;
        ctx.beginPath();
        ctx.moveTo(bx + 0.4, by - poleH);
        ctx.lineTo(bx + 6.4, by - poleH + 2.0 + flutter);
        ctx.lineTo(bx + 4.4, by - poleH + 3.2 + flutter * 0.6);
        ctx.lineTo(bx + 6.0, by - poleH + 4.4 + flutter);
        ctx.lineTo(bx + 0.4, by - poleH + 4.6);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = pal.trim;
        ctx.lineWidth = 0.65;
        ctx.stroke();

        ctx.fillStyle = '#fff1b8';
        ctx.beginPath();
        ctx.arc(bx, by - poleH - 0.5, 1.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 16. 战场实时军情告警扩散圈
    for (const ping of this.game.radarPings) {
      if (ping.age >= ping.maxAge) continue;
      const lifeRatio = Math.max(0, Math.min(1, ping.age / Math.max(0.1, ping.maxAge)));
      const px = ping.x * sx;
      const py = ping.y * sy;
      const maxRingR = Math.min(15, Math.max(8.5, h * 0.22));
      const baseColor = ping.color || '#ffd166';

      ctx.save();
      for (let k = 0; k < 2; k++) {
        const wave = (ping.age * 1.35 + k * 0.5) % 1;
        const rad = 2.5 + wave * maxRingR;
        ctx.globalAlpha = Math.max(0.05, (1 - wave) * (1 - lifeRatio * 0.55));
        ctx.strokeStyle = baseColor;
        ctx.lineWidth = 1.45;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = Math.max(0.25, 1 - lifeRatio * 0.65);
      ctx.fillStyle = baseColor;
      ctx.beginPath();
      ctx.arc(px, py, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 17. 敌营来袭战线预警点
    const warns = this.game.getIncomingLaneWarnings();
    if (warns.length > 0) {
      ctx.fillStyle = `rgba(255, 209, 102, ${0.55 + 0.45 * Math.sin(timeSec * 14)})`;
      for (const row of warns) {
        const wy = (GRID_Y + row * CELL_H + CELL_H / 2) * sy;
        ctx.beginPath();
        ctx.arc(foeX - 2.2, wy, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 18. 顶部古风舆图分区标字（西·我营 / 中场 / 东·敌营）
    const compact = w < 195;
    const labelFontPx = h >= 78 ? 9.5 : 8;
    const labelY = h >= 78 ? 10.5 : 8.5;
    const [midStart, eastStart] = dualBase ? [9, 16] : [5, 10];
    const zones: Array<{ text: string; cx: number; color: string }> = [
      {
        text: compact ? '我营' : '西·我营',
        cx: (GRID_X + midStart * 0.5 * CELL_W) * sx,
        color: cb ? 'rgba(125, 211, 252, 0.94)' : 'rgba(182, 246, 208, 0.84)'
      },
      {
        text: '中场',
        cx: (GRID_X + (midStart + eastStart) * 0.5 * CELL_W) * sx,
        color: 'rgba(252, 228, 168, 0.80)'
      },
      {
        text: compact ? '敌营' : '东·敌营',
        cx: (GRID_X + (eastStart + gridCols) * 0.5 * CELL_W) * sx,
        color: cb ? 'rgba(253, 186, 116, 0.94)' : 'rgba(255, 172, 174, 0.86)'
      }
    ];
    ctx.save();
    ctx.font = `700 ${labelFontPx}px "Noto Sans SC", "Microsoft YaHei", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(14, 9, 5, 0.88)';
    ctx.lineWidth = 2.4;
    for (const z of zones) {
      ctx.strokeText(z.text, z.cx, labelY);
      ctx.fillStyle = z.color;
      ctx.fillText(z.text, z.cx, labelY);
    }
    ctx.restore();

    // 19. 四角古铜卷轴压角纹 + 右下微型古铜罗盘
    ctx.save();
    ctx.strokeStyle = 'rgba(214, 172, 96, 0.68)';
    ctx.lineWidth = 1.25;
    const cornerLen = 6;
    const corners: Array<[number, number, number, number]> = [
      [1.5, 1.5, 1, 1],
      [w - 1.5, 1.5, -1, 1],
      [1.5, h - 1.5, 1, -1],
      [w - 1.5, h - 1.5, -1, -1]
    ];
    for (const [cx, cy, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * cornerLen, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + dy * cornerLen);
      ctx.stroke();
    }
    ctx.restore();

    const compassR = h >= 76 ? 6.2 : 4.6;
    this.drawBronzeCompassRose(ctx, w - compassR - 6.5, h - compassR - 5.5, compassR);

    // 20. 统帅令悬停准星预览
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

    // 21. 象牙白 2D 镜头视野框（精准追踪 0.22x..4.00x 缩放，严防溢出画布）
    const rawLeft = this.game.cameraX * sx;
    const rawTop = this.game.cameraY * sy;
    const rawRight = (this.game.cameraX + this.game.getVisibleWorldW()) * sx;
    const rawBottom = (this.game.cameraY + this.game.getVisibleWorldH()) * sy;
    const pad = 1.3;
    const minBoxW = 9;
    const minBoxH = 7;
    const x1 = Math.max(pad, Math.min(w - pad - minBoxW, rawLeft));
    const y1 = Math.max(pad, Math.min(h - pad - minBoxH, rawTop));
    const x2 = Math.max(x1 + minBoxW, Math.min(w - pad, rawRight));
    const y2 = Math.max(y1 + minBoxH, Math.min(h - pad, rawBottom));
    const vw = x2 - x1;
    const vh = y2 - y1;

    ctx.fillStyle = 'rgba(255, 248, 224, 0.08)';
    ctx.fillRect(x1, y1, vw, vh);

    ctx.save();
    ctx.shadowColor = 'rgba(255, 246, 214, 0.85)';
    ctx.shadowBlur = 4;
    ctx.strokeStyle = '#fff9e6';
    ctx.lineWidth = 1.55;
    ctx.strokeRect(x1, y1, vw, vh);
    ctx.restore();

    ctx.restore();
  }
}
