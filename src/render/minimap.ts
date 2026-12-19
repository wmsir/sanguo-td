import {
  CELL_H,
  CELL_W,
  GameEngine,
  GRID_X,
  GRID_Y,
  PLAYER_CITADEL_X,
  ROWS
} from '../engine/game';
import { getLocale } from '../i18n';
import { ensureRoundRectPolyfill } from '../platform/canvasPolyfill';
import { platformEnv } from '../platform/env';
import {
  BridgeInstance,
  BridgeState,
  BuildingId,
  DevGeneratedMap,
  MapTheme,
  SovereignUnit,
  TroopClassId,
  VoidTerrainKind
} from '../types';
import { AssetKey, assets } from './assets';

type MiniBuildingFaction = 'player' | 'enemy' | 'ghost';

/**
 * 仿真写实三国地形实景舆图控制器 (v3.6).
 * 动态适配 5×15 经典沙盘与 16×28 浩瀚沧海真2D随机角点大陆沙盘，采用真实航拍拼接底图与微缩地貌海图纹理。
 *
 * 交互方式：
 * - 左键点击/拖拽：2D 视角自由漫游 (`game.centerCameraOnWorldPos(worldX, worldY, true)`)
 * - 鼠标滚轮：平滑缩放战场 (`game.zoomBy(...)`, 0.22x..4.00x)
 * - 右键战术指令 (`contextmenu`)：
 *   1) 若统帅令技能就绪 -> 直接朝舆图坐标释放 `game.castCommanderSkillAt(worldX, worldY)`
 *   2) 若处于 2D RTS 发展模式且已选中我军名将/士兵 -> 立即下达全军 `attack_move` 进军指令
 *   3) 若处于双营发展模式且点击未探明迷雾区 -> 派出轻骑斥候/密探步兵侦察
 *   4) 其余情况 -> 平滑移动主战场视角至点击坐标
 */
export class MinimapController {
  private ctx: CanvasRenderingContext2D;
  private dragging = false;
  private hoverPos: { x: number; y: number } | null = null;
  private lastW = 0;
  private lastH = 0;
  private dpr = 1;
  private baseCache = new Map<string, HTMLCanvasElement>();
  private carvedCache = new Map<string, HTMLCanvasElement>();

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
    const worldY = ry * this.game.worldHeight;
    const row = Math.max(0, Math.min(this.game.gridRows - 1, Math.floor((worldY - GRID_Y) / CELL_H)));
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

      if (this.game.isRts2DMap()) {
        // 1) If any army units (heroes or soldiers) are selected, right-click minimap issues 2D attack-move!
        if (this.game.getTotalSelectedArmyCount().total > 0) {
          this.game.issueArmyMoveOrder(pos.worldX, pos.worldY, 'attack_move');
          return;
        }
        // 2) Shift+Right-click or clicking unexplored fog dispatches scouts
        if (ev.shiftKey) {
          this.game.deployScout('scout_infantry', pos.row);
          return;
        }
        if (this.game.getFogAtWorld(pos.worldX, pos.worldY) === 0) {
          if (this.game.canDeployScout('scout_cavalry').ok) {
            this.game.deployScout('scout_cavalry', pos.row);
            return;
          }
          if (this.game.canDeployScout('scout_infantry').ok) {
            this.game.deployScout('scout_infantry', pos.row);
            return;
          }
        }
        this.game.centerCameraOnWorldPos(pos.worldX, pos.worldY, false);
        return;
      }

      const eastScoutThresholdX = GRID_X + Math.floor(this.game.gridCols * 0.42) * CELL_W;
      if (this.game.isDualBaseMode() && pos.worldX >= eastScoutThresholdX) {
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
    outH: number,
    isRts2D = false
  ): HTMLCanvasElement {
    const cw = Math.max(220, Math.round(outW * this.dpr));
    const ch = Math.max(72, Math.round(outH * this.dpr));
    const key = `${theme}|${worldW}|${enemyFortressX}|${isRts2D ? '2d' : '1d'}|${cw}x${ch}|${mapImg.src}`;
    const hit = this.baseCache.get(key);
    if (hit) return hit;

    const off = platformEnv.canvas.createOffscreenCanvas(cw, ch)!;
    const octx = off.getContext('2d')!;
    const msx = cw / worldW;

    const iw = mapImg.naturalWidth || mapImg.width;
    const ih = mapImg.naturalHeight || mapImg.height;

    // 1. 中央旷野镜像无缝拼接（2D RTS 大陆全铺旷野，不绘固定左右城墙带）
    const srcMidX = Math.round(iw * 0.22);
    const srcMidW = Math.round(iw * 0.54);
    const fieldStart = isRts2D ? 0 : Math.floor(148 * msx);
    const fieldEnd = isRts2D ? cw : Math.min(cw, Math.ceil((enemyFortressX + 60) * msx));
    const segWorldW = 425;
    const segPxW = Math.max(24, segWorldW * msx);
    let segIdx = 0;
    for (let dx = fieldStart; dx < fieldEnd; dx += segPxW) {
      const drawW = Math.min(segPxW + 1.2, fieldEnd - dx);
      if (isRts2D) {
        const halfH = Math.ceil(ch * 0.52);
        for (let rowTile = 0; rowTile < 2; rowTile++) {
          const dy = rowTile === 0 ? 0 : ch - halfH;
          octx.save();
          const flipX = segIdx % 2 === 1;
          const flipY = rowTile === 1;
          octx.translate(flipX ? dx + drawW : dx, flipY ? dy + halfH : dy);
          octx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
          octx.drawImage(mapImg, srcMidX, 0, srcMidW, ih, 0, 0, drawW, halfH);
          octx.restore();
        }
      } else if (segIdx % 2 === 0) {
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

    if (!isRts2D) {
      // 2. 西侧汉军城垣羽化融合
      const leftDstW = Math.max(18, Math.round(232 * msx));
      const srcLeftW = Math.round(iw * 0.19);
      const leftTmp = platformEnv.canvas.createOffscreenCanvas(leftDstW, ch)!;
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
      const rightTmp = platformEnv.canvas.createOffscreenCanvas(rightDstW, ch)!;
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
    }

    // 4. 暖古铜舆图柔光压暗边缘，凸显微缩兵马与建筑剪影
    const vignette = octx.createLinearGradient(0, 0, 0, ch);
    vignette.addColorStop(0, 'rgba(22, 14, 8, 0.28)');
    vignette.addColorStop(0.18, 'rgba(20, 14, 9, 0.06)');
    vignette.addColorStop(0.82, 'rgba(18, 12, 8, 0.08)');
    vignette.addColorStop(1, 'rgba(16, 10, 6, 0.30)');
    octx.fillStyle = vignette;
    octx.fillRect(0, 0, cw, ch);

    if (this.baseCache.size >= 4) {
      const oldestKey = this.baseCache.keys().next().value;
      if (oldestKey) {
        const old = this.baseCache.get(oldestKey);
        if (old) {
          old.width = 0;
          old.height = 0;
        }
        this.baseCache.delete(oldestKey);
      }
    }
    this.baseCache.set(key, off);
    return off;
  }

  /** Deterministic fast 2D hash in [0, 1) for organic cartographic relief without flicker */
  private hash2d(r: number, c: number, seed: number, salt = 0): number {
    let h = Math.imul(r + 17, 374761393) ^ Math.imul(c + 31, 668265263) ^ Math.imul(seed + salt, 2246822519);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  /**
   * 离屏缓存博物馆级非矩形三国古战图雕琢沙盘层 (v3.3):
   * 1) 可通行平原暖赭青碧地形起伏晕染 + 山丘高台等高线 (`山川等高线`)
   * 2) 蜿蜒古驰道（军道主干与辅道）与古渡石拱桥/木浮桥
   * 3) 山水画绝壁山脉（暖金赭西北受光岭 + 靛青黛东南峭壁影）、无缝多阶水深江湾（浅沙洲→碧青浅滩→深靛江心）、密林深涧（重墨松冠与季节点色）
   * 4) 可通行区与天然险阻交界处的有机山崖/岸线轮廓勾边
   */
  private getCarvedCartographyCanvas(
    devMap: DevGeneratedMap,
    theme: MapTheme,
    worldW: number,
    worldH: number,
    outW: number,
    outH: number,
    colorblind: boolean
  ): HTMLCanvasElement {
    const rows = devMap.gridRows ?? ROWS;
    const cw = Math.max(220, Math.round(outW * this.dpr));
    const ch = Math.max(72, Math.round(outH * this.dpr));
    const mtnImg = assets.get('terrain_mountain_range');
    const ravImg = assets.get('terrain_ravine_forest');
    const texSig = `m${mtnImg ? 1 : 0}r${ravImg ? 1 : 0}`;
    const key = `${devMap.archetype}|${theme}|${devMap.seed}|${rows}x${devMap.gridCols}|${worldW}x${worldH}|${cw}x${ch}|${colorblind ? 1 : 0}|${texSig}`;
    const hit = this.carvedCache.get(key);
    if (hit) return hit;

    const off = platformEnv.canvas.createOffscreenCanvas(cw, ch)!;
    const octx = off.getContext('2d')!;
    octx.save();
    octx.scale(this.dpr, this.dpr);

    const makeMiniPattern = (img: HTMLImageElement | null, tilePx: number): CanvasPattern | null => {
      if (!img) return null;
      const tc = platformEnv.canvas.createOffscreenCanvas(tilePx, tilePx);
      if (!tc) return null;
      const tctx = tc.getContext('2d');
      if (!tctx) return null;
      tctx.drawImage(img, 0, 0, tilePx, tilePx);
      return octx.createPattern(tc, 'repeat');
    };
    const mtnPattern = makeMiniPattern(mtnImg, 96);
    const ravPattern = makeMiniPattern(ravImg, 88);

    const sx = outW / worldW;
    const sy = outH / worldH;
    const cols = devMap.gridCols;
    const cellPxW = CELL_W * sx;
    const cellPxH = CELL_H * sy;

    const isVoidAt = (r: number, c: number): boolean => {
      if (r < 0 || r >= rows || c < 0 || c >= cols) return false;
      return devMap.playableMask[r]?.[c] === false;
    };
    const isAnyWaterAt = (r: number, c: number): boolean => {
      if (r < 0 || r >= rows || c < 0 || c >= cols) return false;
      if (isVoidAt(r, c)) {
        const k = devMap.voidKinds[r]?.[c] ?? 'cliff';
        return k === 'deep_water' || k === 'deep_sea';
      }
      return devMap.terrains[r]?.[c] === 'water';
    };
    const isElevSource = (r: number, c: number): boolean => {
      if (r < 0 || r >= rows || c < 0 || c >= cols) return false;
      if (isVoidAt(r, c)) return (devMap.voidKinds[r]?.[c] ?? 'cliff') === 'cliff';
      const t = devMap.terrains[r]?.[c];
      return t === 'mountain' || t === 'highland';
    };

    // 0. 博物馆级平原暖赭青碧起伏晕染 + 山川等高线 (`山川等高线`)
    octx.save();
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (isVoidAt(r, c)) continue;
        const t = devMap.terrains[r]?.[c];
        const cx = (GRID_X + (c + 0.5) * CELL_W) * sx;
        const cy = (GRID_Y + (r + 0.5) * CELL_H) * sy;

        if (t !== 'water' && (r + c) % 2 === 0) {
          const hv = this.hash2d(r, c, devMap.seed, 7);
          if (hv > 0.36) {
            const rad = Math.max(cellPxW, cellPxH) * (1.1 + hv * 0.6);
            const tint =
              theme === 'mountain_valley'
                ? hv > 0.68
                  ? 'rgba(196, 128, 62, 0.14)'
                  : 'rgba(66, 98, 56, 0.13)'
                : theme === 'yangtze_river'
                ? hv > 0.68
                  ? 'rgba(72, 134, 78, 0.15)'
                  : 'rgba(198, 174, 118, 0.13)'
                : theme === 'frontier_bastion'
                ? hv > 0.68
                  ? 'rgba(84, 126, 68, 0.14)'
                  : 'rgba(202, 178, 122, 0.12)'
                : hv > 0.68
                ? 'rgba(208, 168, 100, 0.15)'
                : 'rgba(104, 112, 62, 0.12)';
            const wg = octx.createRadialGradient(cx, cy, 1, cx, cy, rad);
            wg.addColorStop(0, tint);
            wg.addColorStop(1, 'rgba(0, 0, 0, 0)');
            octx.fillStyle = wg;
            octx.beginPath();
            octx.ellipse(cx, cy, rad, rad * 0.72, (hv - 0.5) * 0.7, 0, Math.PI * 2);
            octx.fill();
          }
        }

        // 山川等高线：围绕险峰、高台、绝壁外缘绘细腻深赭+古金等高弧
        if (isElevSource(r, c)) {
          const bordersLower =
            !isElevSource(r - 1, c) ||
            !isElevSource(r + 1, c) ||
            !isElevSource(r, c - 1) ||
            !isElevSource(r, c + 1);
          if (bordersLower) {
            const hRot = (this.hash2d(r, c, devMap.seed, 19) - 0.5) * 0.6;
            for (let k = 0; k < 2; k++) {
              const rx = cellPxW * (0.68 + k * 0.3);
              const ry = cellPxH * (0.66 + k * 0.28);
              octx.strokeStyle = k === 0 ? 'rgba(68, 46, 22, 0.34)' : 'rgba(228, 198, 138, 0.22)';
              octx.lineWidth = k === 0 ? 0.75 : 0.55;
              octx.beginPath();
              octx.ellipse(cx, cy, rx, ry, hRot, 0, Math.PI * 2);
              octx.stroke();
            }
          }
        }
      }
    }
    octx.restore();

    // 1. 蜿蜒古驰道（军道主干与辅道，先于绝壁罩层绘制，自然贴合谷道与桥头）
    for (let sIdx = devMap.roads.length - 1; sIdx >= 0; sIdx--) {
      const seg = devMap.roads[sIdx];
      if (!seg.points || seg.points.length < 2) continue;
      const pts = seg.points.map((pt) => ({
        x: (GRID_X + (pt.col + 0.5) * CELL_W) * sx,
        y: (GRID_Y + (pt.row + 0.5) * CELL_H) * sy
      }));

      const traceSpline = () => {
        octx.beginPath();
        octx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length - 1; i++) {
          const midX = (pts[i].x + pts[i + 1].x) * 0.5;
          const midY = (pts[i].y + pts[i + 1].y) * 0.5;
          octx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
        }
        const last = pts[pts.length - 1];
        octx.lineTo(last.x, last.y);
      };

      octx.save();
      octx.lineCap = 'round';
      octx.lineJoin = 'round';
      // 暗土路缘压边
      traceSpline();
      octx.strokeStyle = 'rgba(34, 22, 12, 0.72)';
      octx.lineWidth = seg.isPrimary ? 3.4 : 2.3;
      octx.stroke();

      // 暖赭象牙古驰道面
      traceSpline();
      octx.strokeStyle = colorblind
        ? seg.isPrimary
          ? 'rgba(244, 232, 198, 0.86)'
          : 'rgba(218, 206, 174, 0.65)'
        : seg.isPrimary
        ? 'rgba(232, 200, 134, 0.84)'
        : 'rgba(202, 170, 114, 0.64)';
      octx.lineWidth = seg.isPrimary ? 1.85 : 1.15;
      if (!seg.isPrimary) octx.setLineDash([2.8, 1.8]);
      octx.stroke();
      octx.setLineDash([]);
      octx.restore();
    }

    // 2. 古渡桥梁交由 render() 按实时毁坏/修复状态动态绘制，此处不再烘培静态整桥，避免断桥残留残影

    // 3. 雕琢非矩形天然险阻地形（浩瀚沧海 / 绝壁 / 深水大江湾 / 密林深涧）
    // 计算 8 邻域距旱岸距离场，驱动古海图多阶水深色带（近岸碧青浅滩 -> 中海普鲁士蓝 -> 远海深靛沧渊）
    const shoreDist: number[][] = Array.from({ length: rows }, () => Array(cols).fill(99));
    const bfsQ: Array<[number, number]> = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!isVoidAt(r, c)) {
          const isRiver = devMap.terrains[r]?.[c] === 'water';
          shoreDist[r][c] = isRiver ? 1 : 0;
          bfsQ.push([r, c]);
        }
      }
    }
    let bHead = 0;
    while (bHead < bfsQ.length) {
      const [cr, cc] = bfsQ[bHead++];
      const nd = shoreDist[cr][cc] + 1;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = cr + dr;
          const nc = cc + dc;
          if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
          if (nd < shoreDist[nr][nc]) {
            shoreDist[nr][nc] = nd;
            bfsQ.push([nr, nc]);
          }
        }
      }
    }

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!isVoidAt(r, c)) continue;
        const kind: VoidTerrainKind = devMap.voidKinds[r]?.[c] ?? 'cliff';
        const rawX = (GRID_X + c * CELL_W) * sx;
        const rawY = (GRID_Y + r * CELL_H) * sy;
        // 顶部 row 0 / 底部最后一行延伸至舆图画布边缘，彻底打破矩形边框
        const topY = r === 0 ? 0 : rawY - 0.6;
        const botY = r === rows - 1 ? outH : rawY + cellPxH + 0.6;
        const leftX = c === 0 ? 0 : rawX - 0.5;
        const rightX = c === cols - 1 ? outW : rawX + cellPxW + 0.5;
        const rx = leftX;
        const ry = topY;
        const rw = rightX - leftX;
        const rh = botY - topY;
        const h1 = this.hash2d(r, c, devMap.seed, 11);
        const h2 = this.hash2d(r, c, devMap.seed, 29);

        if (kind === 'deep_sea') {
          // 古海图多阶水深沧海（近岸碧青浅滩 -> 中海普鲁士蓝 -> 远海深靛沧渊）
          const d = shoreDist[r]?.[c] ?? 3;
          const sg = octx.createLinearGradient(rx, ry, rx + rw, ry + rh);
          if (d <= 1) {
            sg.addColorStop(0, '#1d758a');
            sg.addColorStop(0.55, '#135770');
            sg.addColorStop(1, '#0d415b');
          } else if (d === 2) {
            sg.addColorStop(0, '#0f435f');
            sg.addColorStop(0.55, '#0a3048');
            sg.addColorStop(1, '#072236');
          } else {
            sg.addColorStop(0, '#082034');
            sg.addColorStop(0.55, '#061829');
            sg.addColorStop(1, '#04111f');
          }
          octx.fillStyle = sg;
          octx.fillRect(rx, ry, rw, rh);

          // 典雅海水波纹细线（海图浪纹）
          if (d >= 2 || h1 > 0.45) {
            octx.strokeStyle = d <= 1 ? 'rgba(182, 236, 250, 0.28)' : 'rgba(138, 206, 234, 0.2)';
            octx.lineWidth = 0.6;
            const wx = rx + rw * (0.28 + h1 * 0.42);
            const wy = ry + rh * (0.35 + h2 * 0.32);
            const wr = Math.max(1.8, Math.min(rw, rh) * 0.3);
            octx.beginPath();
            octx.arc(wx, wy, wr, Math.PI * 1.15, Math.PI * 1.85);
            octx.stroke();
          }

          // 临旱岸碧青浪沫浅带 + 璀璨暖金沙滩岸线（与入海口河道无缝融合）
          const rim = Math.max(1.2, Math.min(2.3, cellPxW * 0.22));
          const dryN = r > 0 && !isAnyWaterAt(r - 1, c);
          const dryS = r < rows - 1 && !isAnyWaterAt(r + 1, c);
          const dryW = c > 0 && !isAnyWaterAt(r, c - 1);
          const dryE = c < cols - 1 && !isAnyWaterAt(r, c + 1);

          octx.fillStyle = 'rgba(62, 184, 200, 0.48)';
          if (dryN) octx.fillRect(rx, rawY + rim * 0.75, rw, rim * 1.15);
          if (dryS) octx.fillRect(rx, rawY + cellPxH - rim * 1.9, rw, rim * 1.15);
          if (dryW) octx.fillRect(rawX + rim * 0.75, ry, rim * 1.15, rh);
          if (dryE) octx.fillRect(rawX + cellPxW - rim * 1.9, ry, rim * 1.15, rh);

          octx.fillStyle = 'rgba(234, 208, 148, 0.74)';
          if (dryN) octx.fillRect(rx, rawY, rw, rim);
          if (dryS) octx.fillRect(rx, rawY + cellPxH - rim, rw, rim);
          if (dryW) octx.fillRect(rawX, ry, rim, rh);
          if (dryE) octx.fillRect(rawX + cellPxW - rim, ry, rim, rh);
        } else if (kind === 'deep_water') {
          // 多阶水深江湾（深靛江心 -> 钴蓝中流 -> 碧青近岸浅架）
          const wg = octx.createLinearGradient(rx, ry, rx + rw, ry + rh);
          wg.addColorStop(0, '#071a2d');
          wg.addColorStop(0.45, '#0e3c58');
          wg.addColorStop(0.85, '#175a70');
          wg.addColorStop(1, '#1e6c7e');
          octx.fillStyle = wg;
          octx.fillRect(rx, ry, rw, rh);

          // 深靛江心水深晕影
          const dg = octx.createRadialGradient(
            rx + rw * 0.5,
            ry + rh * 0.5,
            0.5,
            rx + rw * 0.5,
            ry + rh * 0.5,
            Math.max(rw, rh) * 0.62
          );
          dg.addColorStop(0, 'rgba(4, 14, 28, 0.52)');
          dg.addColorStop(1, 'rgba(20, 92, 114, 0)');
          octx.fillStyle = dg;
          octx.fillRect(rx, ry, rw, rh);

          // 江湾涡流微弧
          octx.strokeStyle = 'rgba(136, 218, 244, 0.3)';
          octx.lineWidth = 0.7;
          octx.beginPath();
          octx.arc(
            rx + rw * (0.35 + h1 * 0.3),
            ry + rh * (0.35 + h2 * 0.3),
            Math.max(2.2, Math.min(rw, rh) * 0.34),
            0.2 + h1 * 1.4,
            2.1 + h1 * 1.4
          );
          octx.stroke();

          // 仅在临旱岸处绘碧青浅水过渡带 + 浅黄沙洲岸线（与可通行浅滩水域自然无缝融合！）
          const rim = Math.max(1.2, Math.min(2.2, cellPxW * 0.2));
          const dryN = r > 0 && !isAnyWaterAt(r - 1, c);
          const dryS = r < rows - 1 && !isAnyWaterAt(r + 1, c);
          const dryW = c > 0 && !isAnyWaterAt(r, c - 1);
          const dryE = c < cols - 1 && !isAnyWaterAt(r, c + 1);

          octx.fillStyle = 'rgba(46, 152, 168, 0.42)';
          if (dryN) octx.fillRect(rx, rawY + rim * 0.7, rw, rim * 1.1);
          if (dryS) octx.fillRect(rx, rawY + cellPxH - rim * 1.8, rw, rim * 1.1);
          if (dryW) octx.fillRect(rawX + rim * 0.7, ry, rim * 1.1, rh);
          if (dryE) octx.fillRect(rawX + cellPxW - rim * 1.8, ry, rim * 1.1, rh);

          octx.fillStyle = 'rgba(222, 194, 138, 0.6)';
          if (dryN) octx.fillRect(rx, rawY, rw, rim);
          if (dryS) octx.fillRect(rx, rawY + cellPxH - rim, rw, rim);
          if (dryW) octx.fillRect(rawX, ry, rim, rh);
          if (dryE) octx.fillRect(rawX + cellPxW - rim, ry, rim, rh);
        } else if (kind === 'ravine') {
          if (ravPattern) {
            octx.save();
            octx.fillStyle = ravPattern;
            octx.fillRect(rx, ry, rw, rh);
            // 深壑林荫压暗立体层次
            const rvDepth = shoreDist[r]?.[c] ?? 1;
            const rg = octx.createLinearGradient(rx, ry, rx + rw, ry + rh);
            rg.addColorStop(0, 'rgba(18, 36, 22, 0.14)');
            rg.addColorStop(1, `rgba(6, 14, 10, ${rvDepth >= 2 ? 0.42 : 0.24})`);
            octx.fillStyle = rg;
            octx.fillRect(rx, ry, rw, rh);
            octx.restore();
          } else {
            const rg = octx.createLinearGradient(rx, ry, rx + rw, ry + rh);
            rg.addColorStop(0, '#0f251b');
            rg.addColorStop(0.55, '#173626');
            rg.addColorStop(1, '#0a1812');
            octx.fillStyle = rg;
            octx.fillRect(rx, ry, rw, rh);
          }
        } else {
          // 写实航拍秦岭花岗岩群峰实景纹理 + 西北暖金受光/东南深黛立体海拔起伏（彻底告别几何三角锥）
          const clDepth = shoreDist[r]?.[c] ?? 1;
          if (mtnPattern) {
            octx.save();
            octx.fillStyle = mtnPattern;
            octx.fillRect(rx, ry, rw, rh);
            const rel = octx.createLinearGradient(rx, ry, rx + rw, ry + rh);
            rel.addColorStop(0, `rgba(255, 228, 176, ${clDepth >= 2 ? 0.14 : 0.06})`);
            rel.addColorStop(0.52, 'rgba(18, 22, 30, 0.06)');
            rel.addColorStop(1, `rgba(10, 14, 22, ${clDepth >= 2 ? 0.36 : 0.22})`);
            octx.fillStyle = rel;
            octx.fillRect(rx, ry, rw, rh);
            octx.restore();
          } else {
            const cg = octx.createLinearGradient(rx, ry, rx + rw, ry + rh);
            cg.addColorStop(0, '#4d4132');
            cg.addColorStop(0.52, '#2d2b2e');
            cg.addColorStop(1, '#161922');
            octx.fillStyle = cg;
            octx.fillRect(rx, ry, rw, rh);
          }

          // 极淡暖金战图等高线微纹（保留古舆图可读性而不遮挡真实山脉质感）
          if (clDepth >= 2 && (r + c) % 2 === 0) {
            octx.strokeStyle = 'rgba(232, 206, 152, 0.18)';
            octx.lineWidth = 0.55;
            octx.beginPath();
            octx.ellipse(
              rx + rw * (0.48 + (h1 - 0.5) * 0.14),
              ry + rh * (0.52 + (h2 - 0.5) * 0.14),
              rw * 0.4,
              rh * 0.32,
              (h1 - 0.5) * 0.45,
              0,
              Math.PI * 2
            );
            octx.stroke();
          }
        }
      }
    }

    // 4. 有机山崖 / 江岸轮廓边界线（突出非矩形古战图剪影）
    const strokeBoundaryEdge = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      voidKind: VoidTerrainKind,
      bendDirX: number,
      bendDirY: number,
      hashVal: number
    ) => {
      const mx = (x1 + x2) * 0.5 + bendDirX * (0.8 + hashVal * 1.1);
      const my = (y1 + y2) * 0.5 + bendDirY * (0.8 + hashVal * 1.1);
      // 外侧暗影压深立体感
      octx.strokeStyle = 'rgba(8, 5, 3, 0.78)';
      octx.lineWidth = 2.1;
      octx.beginPath();
      octx.moveTo(x1, y1);
      octx.quadraticCurveTo(mx, my, x2, y2);
      octx.stroke();

      // 岸线 / 崖缘亮边
      octx.strokeStyle =
        voidKind === 'deep_sea'
          ? colorblind
            ? 'rgba(186, 230, 253, 0.94)'
            : 'rgba(240, 216, 158, 0.92)'
          : voidKind === 'deep_water'
          ? colorblind
            ? 'rgba(186, 230, 253, 0.9)'
            : 'rgba(226, 208, 158, 0.85)'
          : voidKind === 'ravine'
          ? 'rgba(148, 196, 134, 0.78)'
          : colorblind
          ? 'rgba(248, 250, 252, 0.82)'
          : 'rgba(218, 186, 128, 0.82)';
      octx.lineWidth = 1.05;
      octx.beginPath();
      octx.moveTo(x1, y1);
      octx.quadraticCurveTo(mx, my, x2, y2);
      octx.stroke();
    };

    octx.save();
    octx.lineCap = 'round';
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!isVoidAt(r, c)) continue;
        const kind: VoidTerrainKind = devMap.voidKinds[r]?.[c] ?? 'cliff';
        const isSeaOrBay = kind === 'deep_water' || kind === 'deep_sea';
        const tx = (GRID_X + c * CELL_W) * sx;
        const ty = (GRID_Y + r * CELL_H) * sy;
        const hv = this.hash2d(r, c, devMap.seed, 97);

        if (r > 0 && !isVoidAt(r - 1, c) && !(isSeaOrBay && isAnyWaterAt(r - 1, c))) {
          strokeBoundaryEdge(tx, ty, tx + cellPxW, ty, kind, 0, -1, hv);
        }
        if (r < rows - 1 && !isVoidAt(r + 1, c) && !(isSeaOrBay && isAnyWaterAt(r + 1, c))) {
          strokeBoundaryEdge(tx, ty + cellPxH, tx + cellPxW, ty + cellPxH, kind, 0, 1, hv);
        }
        if (c > 0 && !isVoidAt(r, c - 1) && !(isSeaOrBay && isAnyWaterAt(r, c - 1))) {
          strokeBoundaryEdge(tx, ty, tx, ty + cellPxH, kind, -1, 0, hv);
        }
        if (c < cols - 1 && !isVoidAt(r, c + 1) && !(isSeaOrBay && isAnyWaterAt(r, c + 1))) {
          strokeBoundaryEdge(tx + cellPxW, ty, tx + cellPxW, ty + cellPxH, kind, 1, 0, hv);
        }
      }
    }
    octx.restore();

    octx.restore();

    if (this.carvedCache.size >= 4) {
      const oldestKey = this.carvedCache.keys().next().value;
      if (oldestKey) {
        const old = this.carvedCache.get(oldestKey);
        if (old) {
          old.width = 0;
          old.height = 0;
        }
        this.carvedCache.delete(oldestKey);
      }
    }
    this.carvedCache.set(key, off);
    return off;
  }

  /** 绘制三国古战图微缩地标印记（最多 3 处、严守迷雾规则与防重叠间距） */
  private drawCartographicLandmarks(
    ctx: CanvasRenderingContext2D,
    devMap: DevGeneratedMap,
    sx: number,
    sy: number,
    w: number,
    h: number,
    fogActive: boolean
  ): void {
    if (!devMap.landmarks || devMap.landmarks.length === 0 || w < 145) return;

    const priority: Record<string, number> = {
      pass: 0,
      ford: 1,
      peak: 2,
      basin: 3,
      camp: 4
    };
    const isEn = getLocale() === 'en-US';
    const sorted = [...devMap.landmarks].sort(
      (a, b) => (priority[a.kind] ?? 5) - (priority[b.kind] ?? 5)
    );

    const picked: Array<{ x: number; y: number; text: string; isPeakOrFord: boolean }> = [];
    const minSpacingX = Math.max(46, w * 0.24);
    const maxLabels = w < 195 ? 2 : 3;

    for (const lm of sorted) {
      if (picked.length >= maxLabels) break;
      // 严守战争迷雾：未探明区域绝不泄露地标文字
      if (fogActive && this.game.getFogAtCell(lm.row, lm.col) === 0) continue;

      const rawX = (GRID_X + (lm.col + 0.5) * CELL_W) * sx;
      const rawY = (GRID_Y + (lm.row + 0.5) * CELL_H) * sy;
      // 避开左右城垣、顶部战区字标与右下罗盘
      const lx = Math.max(28, Math.min(w - 30, rawX));
      const ly = Math.max(20, Math.min(h - 13, rawY + (lm.row <= 1 ? 6 : -5)));
      if (lx > w - 42 && ly > h - 22) continue;

      if (picked.some((p) => Math.abs(p.x - lx) < minSpacingX && Math.abs(p.y - ly) < 16)) {
        continue;
      }

      const rawLabel = isEn ? lm.nameEn : lm.nameZh;
      const text = isEn && rawLabel.length > 13 ? rawLabel.slice(0, 12) : rawLabel;
      picked.push({
        x: lx,
        y: ly,
        text,
        isPeakOrFord: lm.kind === 'pass' || lm.kind === 'ford'
      });
    }

    if (picked.length === 0) return;

    ctx.save();
    const fontPx = h >= 80 ? 8 : 7;
    ctx.font = `700 ${fontPx}px "KaiTi", "STKaiti", "Noto Serif SC", "Microsoft YaHei", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';

    for (const item of picked) {
      // 微缩朱印菱钉
      ctx.fillStyle = item.isPeakOrFord ? 'rgba(230, 82, 68, 0.92)' : 'rgba(226, 186, 102, 0.88)';
      ctx.beginPath();
      ctx.moveTo(item.x, item.y - 6.8);
      ctx.lineTo(item.x + 1.8, item.y - 5.0);
      ctx.lineTo(item.x, item.y - 3.2);
      ctx.lineTo(item.x - 1.8, item.y - 5.0);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(12, 8, 4, 0.92)';
      ctx.lineWidth = 2.2;
      ctx.strokeText(item.text, item.x, item.y);
      ctx.fillStyle = 'rgba(248, 224, 162, 0.92)';
      ctx.fillText(item.text, item.x, item.y);
    }
    ctx.restore();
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

  /** 绘制 2D 大沙盘主城城寨徽章（动态位于任意四角/东西边，含领地金环、隐蔽/暴露态势与环形耐久圈） */
  private drawMini2DCitadelCrest(
    ctx: CanvasRenderingContext2D,
    side: 'player' | 'enemy',
    cx: number,
    cy: number,
    hpRatio: number,
    timeSec: number,
    colorblind = false,
    reconState: 'hidden' | 'exposed' | 'mustering' = 'hidden'
  ): void {
    const isPlayer = side === 'player';
    const primary = colorblind
      ? isPlayer
        ? '#38bdf8'
        : '#ff922b'
      : isPlayer
      ? '#3fe08e'
      : '#ff4757';
    const roof = colorblind
      ? isPlayer
        ? '#0284c7'
        : '#c2590a'
      : isPlayer
      ? '#217a52'
      : '#9e202c';
    const pulse = 0.65 + 0.35 * Math.sin(timeSec * (isPlayer ? 4.2 : 6.4));

    ctx.save();
    ctx.translate(cx, cy);

    // 1. 己方主营柔和古金领地圈 + 隐蔽青玉光晕 / 暴露赤琥珀警戒圈
    if (isPlayer) {
      const terrR = 16.5;
      const terrGrad = ctx.createRadialGradient(0, 0, 5, 0, 0, terrR);
      if (colorblind) {
        terrGrad.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
        terrGrad.addColorStop(0.7, 'rgba(255, 212, 59, 0.1)');
        terrGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      } else {
        terrGrad.addColorStop(0, 'rgba(246, 208, 108, 0.2)');
        terrGrad.addColorStop(0.68, 'rgba(78, 224, 156, 0.1)');
        terrGrad.addColorStop(1, 'rgba(78, 224, 156, 0)');
      }
      ctx.fillStyle = terrGrad;
      ctx.beginPath();
      ctx.arc(0, 0, terrR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = colorblind
        ? `rgba(255, 212, 59, ${0.34 * pulse})`
        : `rgba(242, 204, 114, ${0.34 * pulse})`;
      ctx.lineWidth = 0.85;
      ctx.setLineDash([3, 2.5]);
      ctx.beginPath();
      ctx.arc(0, 0, terrR - 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      if (reconState === 'hidden') {
        // 隐蔽状态：宁静翠玉护盾柔辉
        const calm = 0.55 + 0.25 * Math.sin(timeSec * 2.6);
        ctx.strokeStyle = colorblind
          ? `rgba(125, 211, 252, ${0.56 * calm})`
          : `rgba(110, 242, 188, ${0.58 * calm})`;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(0, 0, 9.6, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // 已暴露/敌军集结：急促琥珀朱赤预警脉动环
        const urgentSpeed = reconState === 'mustering' ? 11 : 6.5;
        const warnWave = (timeSec * (reconState === 'mustering' ? 1.5 : 0.95)) % 1;
        const warnPulse = 0.5 + 0.5 * Math.sin(timeSec * urgentSpeed);
        ctx.strokeStyle = colorblind
          ? `rgba(255, 146, 43, ${(1 - warnWave) * 0.85})`
          : `rgba(255, 92, 68, ${(1 - warnWave) * 0.88})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(0, 0, 8.5 + warnWave * 9.5, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = colorblind
          ? `rgba(255, 184, 72, ${0.55 + 0.4 * warnPulse})`
          : `rgba(255, 128, 72, ${0.55 + 0.4 * warnPulse})`;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(0, 0, 9.6, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      // 敌营赤红领地护环
      ctx.strokeStyle = colorblind
        ? `rgba(255, 146, 43, ${0.52 * pulse})`
        : `rgba(255, 71, 87, ${0.52 * pulse})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(0, 0, 9.2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 城寨黑曜底盘
    ctx.fillStyle = 'rgba(14, 10, 7, 0.86)';
    ctx.beginPath();
    ctx.arc(0, 0, 6.8, 0, Math.PI * 2);
    ctx.fill();

    // 环形耐久度进度弧
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1.65;
    ctx.beginPath();
    ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = primary;
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    ctx.arc(
      0,
      0,
      6.2,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * Math.max(0.02, Math.min(1, hpRatio))
    );
    ctx.stroke();

    // 微缩古风城楼屋顶
    ctx.fillStyle = roof;
    ctx.beginPath();
    ctx.moveTo(0, -4.4);
    ctx.lineTo(4.4, 0.6);
    ctx.lineTo(3.2, 0.6);
    ctx.lineTo(3.2, 3.6);
    ctx.lineTo(-3.2, 3.6);
    ctx.lineTo(-3.2, 0.6);
    ctx.lineTo(-4.4, 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = colorblind ? '#ffffff' : '#ffe8a8';
    ctx.lineWidth = 0.75;
    ctx.stroke();

    // 城楼旗尖
    const flutter = Math.sin(timeSec * 8 + (isPlayer ? 0 : 2)) * 0.8;
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.moveTo(0, -4.5);
    ctx.lineTo(0, -8.2);
    ctx.lineTo(4.0, -6.8 + flutter);
    ctx.lineTo(0, -5.4);
    ctx.closePath();
    ctx.fill();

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

  /** 绘制舆图微缩帝王冠冕标 (`👑 我方主公 / 敌方主公`)，遇险/生擒中附脉冲警示环 */
  private drawMiniSovereignCrown(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    sov: SovereignUnit,
    timeSec: number,
    cb: boolean
  ): void {
    const isPlayer = sov.side === 'player';
    const urgent =
      sov.underAttackTimer > 0 ||
      sov.status === 'vulnerable' ||
      sov.status === 'capturing' ||
      sov.status === 'captured';
    ctx.save();
    ctx.translate(x, y);

    if (urgent) {
      const rp = (timeSec * 1.9) % 1;
      ctx.strokeStyle = isPlayer
        ? `rgba(255, 76, 86, ${Math.sin(rp * Math.PI) * 0.95})`
        : `rgba(255, 224, 96, ${Math.sin(rp * Math.PI) * 0.95})`;
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.arc(0, 0, 5.2 + rp * 6.8, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 深色圆底衬托王冠剪影
    ctx.fillStyle = isPlayer ? 'rgba(10, 32, 22, 0.88)' : 'rgba(42, 8, 14, 0.88)';
    ctx.beginPath();
    ctx.arc(0, 0, 5.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = urgent
      ? '#ff5858'
      : cb
      ? isPlayer
        ? '#38bdf8'
        : '#ff922b'
      : isPlayer
      ? '#ffe066'
      : '#ff6470';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // 三峰鎏金王冠剪影
    ctx.fillStyle = isPlayer ? '#ffe270' : cb ? '#ff922b' : '#ff5a66';
    ctx.beginPath();
    ctx.moveTo(-3.6, 2.4);
    ctx.lineTo(-4.0, -2.0);
    ctx.lineTo(-1.8, 0.2);
    ctx.lineTo(0, -3.2);
    ctx.lineTo(1.8, 0.2);
    ctx.lineTo(4.0, -2.0);
    ctx.lineTo(3.6, 2.4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fff5cc';
    ctx.lineWidth = 0.55;
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Draws a live destructible/repairable bridge indicator on the minimap:
   * - intact / damaged: crisp orientation-aware gold-wood bars
   * - destroyed: pulsing crimson X
   * - repairing: emerald pulse + live progress bar
   */
  private drawMiniBridge(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    orientation: 'h' | 'v',
    state: BridgeState,
    repairProgress: number,
    repairingSide: 'player' | 'enemy' | null,
    cellPxW: number,
    cellPxH: number,
    timeSec: number,
    cb: boolean,
    dimmed: boolean,
    isSelected: boolean
  ): void {
    ctx.save();
    if (dimmed) ctx.globalAlpha = 0.56;
    const isVert = orientation === 'v';
    const span = isVert ? Math.max(5.4, cellPxH + 1.4) : Math.max(5.8, cellPxW + 1.4);
    const thick = isVert
      ? Math.max(3.2, Math.min(4.8, cellPxW * 0.44))
      : Math.max(3.0, Math.min(4.6, cellPxH * 0.44));

    if (state === 'destroyed') {
      const pulse = 0.55 + 0.45 * Math.sin(timeSec * 7.2);
      const r = 3.2;
      // Breathing red warning halo
      ctx.strokeStyle = cb
        ? `rgba(255, 146, 43, ${0.42 + 0.48 * pulse})`
        : `rgba(255, 66, 78, ${0.42 + 0.48 * pulse})`;
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.arc(cx, cy, 4.6 + pulse * 1.9, 0, Math.PI * 2);
      ctx.stroke();

      // Dark backing + crisp pulsing crimson X
      ctx.strokeStyle = 'rgba(18, 6, 8, 0.92)';
      ctx.lineWidth = 3.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - r, cy - r);
      ctx.lineTo(cx + r, cy + r);
      ctx.moveTo(cx + r, cy - r);
      ctx.lineTo(cx - r, cy + r);
      ctx.stroke();

      ctx.strokeStyle = cb ? '#ff922b' : '#ff3b4a';
      ctx.lineWidth = 1.65;
      ctx.beginPath();
      ctx.moveTo(cx - r, cy - r);
      ctx.lineTo(cx + r, cy + r);
      ctx.moveTo(cx + r, cy - r);
      ctx.lineTo(cx - r, cy + r);
      ctx.stroke();
    } else if (state === 'repairing') {
      const pulse = 0.55 + 0.45 * Math.sin(timeSec * 8.0);
      const isEnemy = repairingSide === 'enemy';
      const col = isEnemy
        ? cb
          ? '#ff922b'
          : '#ff5e6c'
        : cb
        ? '#38bdf8'
        : '#4ee89e';

      // Expanding emerald pulse ring
      ctx.strokeStyle = col;
      ctx.globalAlpha = (dimmed ? 0.56 : 1) * (0.4 + 0.55 * pulse);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, 4.2 + pulse * 2.6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = dimmed ? 0.56 : 1;

      const bw = isVert ? thick : span;
      const bh = isVert ? span : thick;
      ctx.fillStyle = 'rgba(10, 22, 18, 0.85)';
      ctx.fillRect(cx - bw * 0.5, cy - bh * 0.5, bw, bh);
      ctx.fillStyle = col;
      const prog = Math.max(0.18, Math.min(1, repairProgress));
      if (isVert) {
        ctx.fillRect(cx - bw * 0.5, cy - bh * 0.5, bw, bh * prog);
      } else {
        ctx.fillRect(cx - bw * 0.5, cy - bh * 0.5, bw * prog, bh);
      }
      ctx.strokeStyle = '#e8fff2';
      ctx.lineWidth = 0.75;
      ctx.strokeRect(cx - bw * 0.5, cy - bh * 0.5, bw, bh);
    } else {
      const bw = isVert ? thick : span;
      const bh = isVert ? span : thick;
      const isDamaged = state === 'damaged';

      // Pier shadow
      ctx.fillStyle = 'rgba(8, 14, 18, 0.72)';
      ctx.fillRect(cx - bw * 0.5, cy - bh * 0.5 + 1.0, bw, bh);
      // Crisp gold-wood bridge deck bar
      ctx.fillStyle = isDamaged ? '#e68634' : '#d29642';
      ctx.fillRect(cx - bw * 0.5, cy - bh * 0.5, bw, bh);
      // Twin golden balustrade rail edges
      ctx.strokeStyle = isDamaged ? '#ffd28e' : cb ? '#ffffff' : '#ffe8a3';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      if (isVert) {
        ctx.moveTo(cx - bw * 0.5, cy - bh * 0.5);
        ctx.lineTo(cx - bw * 0.5, cy + bh * 0.5);
        ctx.moveTo(cx + bw * 0.5, cy - bh * 0.5);
        ctx.lineTo(cx + bw * 0.5, cy + bh * 0.5);
      } else {
        ctx.moveTo(cx - bw * 0.5, cy - bh * 0.5);
        ctx.lineTo(cx + bw * 0.5, cy - bh * 0.5);
        ctx.moveTo(cx - bw * 0.5, cy + bh * 0.5);
        ctx.lineTo(cx + bw * 0.5, cy + bh * 0.5);
      }
      ctx.stroke();
    }

    if (isSelected) {
      ctx.strokeStyle = '#fff5b8';
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.arc(cx, cy, 5.8, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Draws a crisp soaring chevron aerial marker for `sky_kite` (`#5ce8ff`) & `enemy_sky_kite` (`#ff7b54`).
   */
  private drawMiniSkyKiteChevron(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    side: 'player' | 'enemy',
    facing: 1 | -1,
    isSelected: boolean,
    timeSec: number,
    cb: boolean
  ): void {
    const isPlayer = side === 'player';
    ctx.save();
    if (isSelected) {
      ctx.strokeStyle = cb ? '#ffffff' : '#ffe066';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(x, y, 5.2, 0, Math.PI * 2);
      ctx.stroke();
    } else if (!isPlayer) {
      const pulse = 0.45 + 0.45 * Math.sin(timeSec * 8.5);
      ctx.strokeStyle = `rgba(255, 123, 84, ${0.35 + 0.45 * pulse})`;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(x, y, 4.2 + pulse * 1.4, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.translate(x, y);
    ctx.scale(facing, 1);
    ctx.fillStyle = isPlayer ? '#5ce8ff' : '#ff7b54';
    ctx.strokeStyle = isPlayer ? '#06202e' : '#290905';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(4.2, 0);
    ctx.lineTo(-2.8, -3.5);
    ctx.lineTo(-1.0, 0);
    ctx.lineTo(-2.8, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  /**
   * v3.7.0 Renders a delicate animated golden dashed merchant trade-route shimmer arc
   * from the player's Citadel along the outer sea-coast/border whenever `tradeBonusActive` holds!
   */
  private drawMiniTradeRouteShimmer(
    ctx: CanvasRenderingContext2D,
    pCx: number,
    pCy: number,
    w: number,
    h: number,
    timeSec: number,
    cb: boolean
  ): void {
    // Route smoothly from Player Citadel along the nearest outer coast toward the opposite maritime trade edge
    const goEast = pCx < w * 0.5;
    const goSouth = pCy < h * 0.5;
    const endX = goEast ? w - 8 : 8;
    const endY = goSouth ? h - 8 : 8;
    const ctrlX = goEast ? Math.min(w - 10, pCx + (endX - pCx) * 0.55) : Math.max(10, pCx + (endX - pCx) * 0.55);
    const ctrlY = goSouth ? h - 5 : 5;

    ctx.save();
    ctx.lineCap = 'round';

    // Soft warm amber shimmer underglow
    const pulse = 0.65 + 0.35 * Math.sin(timeSec * 3.8);
    ctx.strokeStyle = cb
      ? `rgba(255, 212, 59, ${0.2 * pulse})`
      : `rgba(255, 216, 98, ${0.22 * pulse})`;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(pCx, pCy);
    ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
    ctx.stroke();

    // Animated marching golden dashed trade line
    ctx.strokeStyle = cb ? 'rgba(255, 232, 118, 0.88)' : 'rgba(255, 228, 128, 0.86)';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([4.2, 3.6]);
    ctx.lineDashOffset = -timeSec * 15;
    ctx.beginPath();
    ctx.moveTo(pCx, pCy);
    ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
    ctx.stroke();
    ctx.setLineDash([]);

    // 2 tiny gliding golden merchant-vessel shimmer pips along the Bezier route
    for (let i = 0; i < 2; i++) {
      const t = (timeSec * 0.22 + i * 0.5) % 1;
      const omt = 1 - t;
      const px = omt * omt * pCx + 2 * omt * t * ctrlX + t * t * endX;
      const py = omt * omt * pCy + 2 * omt * t * ctrlY + t * t * endY;
      ctx.fillStyle = '#fff5be';
      ctx.beginPath();
      ctx.arc(px, py, 1.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 194, 62, 0.78)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(px, py, 3.1, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Coastal trade port golden star pip at outer border terminus
    ctx.fillStyle = '#ffe588';
    ctx.beginPath();
    ctx.moveTo(endX, endY - 3.0);
    ctx.lineTo(endX + 2.4, endY);
    ctx.lineTo(endX, endY + 3.0);
    ctx.lineTo(endX - 2.4, endY);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  render(timeSec: number): void {
    const { w, h } = this.ensureSize();
    const ctx = this.ctx;
    ensureRoundRectPolyfill(ctx);
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const worldW = this.game.worldW;
    const worldH = this.game.worldHeight;
    const gridCols = this.game.gridCols;
    const gridRows = this.game.gridRows;
    const enemyFortressX = this.game.enemyFortressX;
    const dualBase = this.game.isDualBaseMode();
    const isRts2D = this.game.isRts2DMap();
    const fogActive = this.game.isFogActive();
    const cb = Boolean(this.game.displaySettings?.colorblindMode);
    const devMap = this.game.activeDevMap;
    const enemyBaseVisible =
      !isRts2D ||
      this.game.enemyBaseDiscovered ||
      this.game.spyRevealTimer > 0 ||
      this.game.getFogAtCell(this.game.enemyCitadelPos.row, this.game.enemyCitadelPos.col) >= 1;

    const sx = w / worldW;
    const sy = h / worldH;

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
        h,
        isRts2D
      );
      ctx.drawImage(stitched, 0, 0, stitched.width, stitched.height, 0, 0, w, h);
    } else {
      const bg = ctx.createLinearGradient(0, 0, w, isRts2D ? h : 0);
      if (isRts2D) {
        bg.addColorStop(0, '#071a2b');
        bg.addColorStop(0.5, '#0c263b');
        bg.addColorStop(1, '#061523');
      } else {
        bg.addColorStop(0, '#2d2419');
        bg.addColorStop(0.5, '#413322');
        bg.addColorStop(1, '#311e19');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
    }

    // 2. 微缩实景地形纹理叠绘（杜绝抽象纯色块）
    const waterImg = assets.get('terrain_water');
    const mountainImg = assets.get('terrain_mountain');
    const oilImg = assets.get('terrain_oilgrass');
    const highlandImg = assets.get('terrain_highland');

    for (let r = 0; r < gridRows; r++) {
      for (let c = 0; c < gridCols; c++) {
        const tile = this.game.tiles[r]?.[c];
        if (!tile || tile.playable === false) continue;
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
          // 仅在临旱岸边绘制细腻浅黄沙岸线，自然无缝衔接河道、深水江湾与外海沧渊
          const isWaterNb = (nr: number, nc: number): boolean => {
            const nt = this.game.tiles[nr]?.[nc];
            if (!nt) return false;
            return (
              nt.terrain === 'water' ||
              (nt.playable === false && (nt.voidKind === 'deep_water' || nt.voidKind === 'deep_sea'))
            );
          };
          ctx.fillStyle = 'rgba(218, 192, 138, 0.5)';
          const sandW = Math.max(1.0, Math.min(2.0, tw * 0.14));
          if (!isWaterNb(r - 1, c)) {
            ctx.fillRect(tx, ty, tw, sandW * 0.7);
          }
          if (!isWaterNb(r + 1, c)) {
            ctx.fillRect(tx, ty + th - sandW * 0.7, tw, sandW * 0.7);
          }
          if (!isWaterNb(r, c - 1)) {
            ctx.fillRect(tx, ty, sandW, th);
          }
          if (!isWaterNb(r, c + 1)) {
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

    // 2a. 非矩形三国古战图雕琢层（地形起伏晕染 + 山川等高线 + 蜿蜒古驰道 + 古渡桥梁 + 山水绝壁/多阶深水湾/密林深涧）
    if (devMap) {
      const carved = this.getCarvedCartographyCanvas(
        devMap,
        this.game.selectedMapTheme,
        worldW,
        worldH,
        w,
        h,
        cb
      );
      ctx.drawImage(carved, 0, 0, carved.width, carved.height, 0, 0, w, h);

      // 浩瀚沧海与深水大江湾轻微波光动效
      const cellPxW = CELL_W * sx;
      const cellPxH = CELL_H * sy;
      ctx.save();
      ctx.lineWidth = 0.7;
      for (let r = 0; r < gridRows; r++) {
        for (let c = 0; c < gridCols; c++) {
          const vk = devMap.voidKinds[r]?.[c];
          if (devMap.playableMask[r]?.[c] !== false || (vk !== 'deep_water' && vk !== 'deep_sea')) {
            continue;
          }
          const isOcean = vk === 'deep_sea';
          const tx = (GRID_X + c * CELL_W) * sx;
          const ty = (GRID_Y + r * CELL_H) * sy;
          const shift = ((timeSec * (isOcean ? 4.8 : 6.5) + c * 3.7 + r * 2.9) % Math.max(4, cellPxW));
          const alpha = (isOcean ? 0.12 : 0.16) + (isOcean ? 0.1 : 0.14) * Math.sin(timeSec * (isOcean ? 2.1 : 2.6) + c + r * 1.4);
          ctx.strokeStyle = isOcean ? `rgba(164, 224, 248, ${alpha})` : `rgba(176, 232, 255, ${alpha})`;
          ctx.beginPath();
          ctx.moveTo(tx + shift * 0.4, ty + cellPxH * 0.48);
          ctx.lineTo(tx + Math.min(cellPxW - 0.8, shift * 0.4 + cellPxW * 0.38), ty + cellPxH * 0.48);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 2b. 敌军变阵战线柔光警示带
    if (!isRts2D && this.game.activeStrategyLane >= 0 && this.game.activeStrategyAlertTimer > 0) {
      const ly = (GRID_Y + this.game.activeStrategyLane * CELL_H) * sy;
      const lh = CELL_H * sy;
      const alpha = 0.16 + 0.14 * Math.sin(timeSec * 12);
      ctx.fillStyle = `rgba(255, 178, 56, ${alpha})`;
      ctx.fillRect(GRID_X * sx, ly, (enemyFortressX - GRID_X) * sx, lh);
    }

    // 3. 极淡帛书战线与战区标线（2D RTS 跳过左右条状分区线；经典模式保留西/中/东标线）
    ctx.strokeStyle = 'rgba(244, 214, 152, 0.08)';
    ctx.lineWidth = 0.5;
    for (let r = 1; r < gridRows; r++) {
      const ly = (GRID_Y + r * CELL_H) * sy;
      if (devMap) {
        for (let c = 0; c < gridCols; c++) {
          if (devMap.playableMask[r - 1]?.[c] === false || devMap.playableMask[r]?.[c] === false) {
            continue;
          }
          const lx1 = (GRID_X + c * CELL_W) * sx;
          ctx.beginPath();
          ctx.moveTo(lx1, ly);
          ctx.lineTo(lx1 + CELL_W * sx, ly);
          ctx.stroke();
        }
      } else {
        ctx.beginPath();
        ctx.moveTo(GRID_X * sx, ly);
        ctx.lineTo(enemyFortressX * sx, ly);
        ctx.stroke();
      }
    }

    const midStart = dualBase ? Math.max(7, Math.floor(gridCols * 0.35)) : 5;
    const eastStart = dualBase ? Math.max(midStart + 4, this.game.getRivalCampStartCol()) : 10;
    const foeX = enemyFortressX * sx;

    if (!isRts2D) {
      const sectorCols = [midStart, eastStart];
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
    }

    // 4. 城池主营（经典模式绘制西/东城墙带；2D RTS 绘制任意角点动态城寨徽章，严守迷雾绝不泄露敌营）
    const ownRatio = Math.max(0, Math.min(1, this.game.ownHp / Math.max(1, this.game.ownMaxHp)));
    const foeRatio = Math.max(
      0,
      Math.min(1, this.game.enemyFortressHp / Math.max(1, this.game.enemyFortressMaxHp))
    );
    if (!isRts2D) {
      const ownW = Math.max(9.5, PLAYER_CITADEL_X * sx);
      this.drawMiniCitadel(ctx, 'west', 0.5, ownW, h, ownRatio, timeSec, false, cb);

      const foeW = Math.max(9.5, w - foeX - 0.5);
      let eastCitadelVeiled = false;
      if (fogActive && this.game.spyRevealTimer <= 0) {
        eastCitadelVeiled = true;
        for (let r = 0; r < gridRows; r++) {
          if (this.game.getFogAtCell(r, gridCols - 1) >= 1) {
            eastCitadelVeiled = false;
            break;
          }
        }
      }
      this.drawMiniCitadel(ctx, 'east', foeX, foeW, h, foeRatio, timeSec, eastCitadelVeiled, cb);
    }

    // 5. 古风暗墨云雾（发展模式战争迷雾，柔和遮蔽未探明区）
    if (fogActive) {
      for (let r = 0; r < gridRows; r++) {
        for (let c = 0; c < gridCols; c++) {
          const fog = this.game.getFogAtCell(r, c);
          if (fog === 2) continue;
          const tx = (GRID_X + c * CELL_W) * sx;
          const ty = (GRID_Y + r * CELL_H) * sy;
          const tw = CELL_W * sx;
          const th = CELL_H * sy;
          const isCarvedVoid = devMap?.playableMask[r]?.[c] === false;
          const isDeepSea = isCarvedVoid && devMap?.voidKinds[r]?.[c] === 'deep_sea';
          if (fog === 0) {
            // 浩瀚沧海轻覆海雾以凸显海岛大陆轮廓，天然绝壁轻覆烟岚，可通行陆域保持厚重暗墨迷雾严防泄密
            ctx.fillStyle = isDeepSea
              ? 'rgba(6, 18, 30, 0.28)'
              : isCarvedVoid
              ? 'rgba(15, 13, 12, 0.34)'
              : 'rgba(15, 13, 12, 0.82)';
            ctx.fillRect(tx - 0.2, ty - 0.2, tw + 0.5, th + 0.5);
            if (!isCarvedVoid) {
              const drift = Math.sin(timeSec * 0.8 + c * 0.7 + r * 1.4) * 0.9;
              ctx.fillStyle = 'rgba(34, 29, 25, 0.45)';
              ctx.beginPath();
              ctx.arc(tx + tw * 0.45 + drift, ty + th * 0.48, Math.max(tw, th) * 0.48, 0, Math.PI * 2);
              ctx.fill();
            }
          } else {
            // 记忆区轻淡烟岚
            ctx.fillStyle = isDeepSea
              ? 'rgba(6, 18, 30, 0.12)'
              : isCarvedVoid
              ? 'rgba(20, 18, 16, 0.16)'
              : 'rgba(20, 18, 16, 0.38)';
            ctx.fillRect(tx - 0.1, ty - 0.1, tw + 0.3, th + 0.3);
          }
        }
      }
      // 密探全图明视期间：绘制翠金军情视界框
      if (this.game.spyRevealTimer > 0) {
        const pulse = 0.58 + 0.32 * Math.sin(timeSec * 7);
        ctx.strokeStyle = `rgba(116, 236, 206, ${pulse})`;
        ctx.lineWidth = 1.25;
        if (isRts2D) {
          ctx.strokeRect(2.2, 2.2, w - 4.4, h - 4.4);
        } else {
          const revealStartCol = Math.max(0, this.game.getRivalCampStartCol() - 2);
          const rx = (GRID_X + revealStartCol * CELL_W) * sx;
          const rw = Math.max(10, w - rx - 2);
          ctx.strokeRect(rx, 2.2, rw, h - 4.4);
        }
      }
    }

    // 5b. 2D RTS 动态角点主营城寨（绘制于战争迷雾之上；敌营未探明前严格隐藏！）
    if (isRts2D) {
      const pCx = this.game.playerCitadelPos.x * sx;
      const pCy = this.game.playerCitadelPos.y * sy;
      const reconView = this.game as unknown as {
        aiDiscoveredPlayerBase?: boolean;
        aiMusterCountdownSec?: number;
      };
      const playerReconState: 'hidden' | 'exposed' | 'mustering' = reconView.aiDiscoveredPlayerBase
        ? (reconView.aiMusterCountdownSec ?? 0) > 0
          ? 'mustering'
          : 'exposed'
        : 'hidden';
      this.drawMini2DCitadelCrest(ctx, 'player', pCx, pCy, ownRatio, timeSec, cb, playerReconState);

      if (enemyBaseVisible) {
        const eCx = this.game.enemyCitadelPos.x * sx;
        const eCy = this.game.enemyCitadelPos.y * sy;
        this.drawMini2DCitadelCrest(ctx, 'enemy', eCx, eCy, foeRatio, timeSec, cb);
      }

      // v3.7.0 互市商路流金虚线光弧（当 player.tradeBonusActive 生效时沿海岸闪耀）
      const mandateView = this.game as unknown as {
        factionMandates?: Partial<Record<'player' | 'wei' | 'wu', { tradeBonusActive?: boolean }>>;
      };
      if (mandateView.factionMandates?.player?.tradeBonusActive) {
        this.drawMiniTradeRouteShimmer(ctx, pCx, pCy, w, h, timeSec, cb);
      }
    }

    // 5c. 动态可摧毁/可修复古渡桥梁（完整=金木桥栏 / 断桥=脉冲红✕ / 抢修=翡翠脉冲进度）
    const bridgeView = this.game as unknown as { bridges?: BridgeInstance[] };
    const liveBridges = Array.isArray(bridgeView.bridges) ? bridgeView.bridges : [];
    const miniCellW = CELL_W * sx;
    const miniCellH = CELL_H * sy;
    if (liveBridges.length > 0) {
      const inspectedBridgeId = this.game.inspect?.kind === 'bridge' ? this.game.inspect.id : null;
      for (const br of liveBridges) {
        const bFog = fogActive ? this.game.getFogAtCell(br.row, br.col) : 2;
        const dimmed = fogActive && bFog === 0 && br.state === 'intact';
        const showEnemyRepair = br.state === 'repairing' && br.repairingSide === 'enemy' && fogActive && bFog < 2;
        this.drawMiniBridge(
          ctx,
          br.x * sx,
          br.y * sy,
          br.orientation,
          showEnemyRepair ? 'destroyed' : br.state,
          br.repairProgress,
          br.repairingSide,
          miniCellW,
          miniCellH,
          timeSec,
          cb,
          dimmed,
          inspectedBridgeId === br.id
        );
      }
    } else if (devMap?.bridges?.length) {
      for (const br of devMap.bridges) {
        const bx = (GRID_X + (br.col + 0.5) * CELL_W) * sx;
        const by = (GRID_Y + (br.row + 0.5) * CELL_H) * sy;
        const bFog = fogActive ? this.game.getFogAtCell(br.row, br.col) : 2;
        this.drawMiniBridge(
          ctx,
          bx,
          by,
          br.orientation ?? 'h',
          'intact',
          0,
          null,
          miniCellW,
          miniCellH,
          timeSec,
          cb,
          fogActive && bFog === 0,
          false
        );
      }
    }

    // 6. 中场战略领地据点（烽火台 + 领地归属旗标 + 实时争夺进度环 + +1粮仓金点）
    for (const op of this.game.outposts) {
      const ox = op.x * sx;
      const oy = op.y * sy;
      if (op.owner === 'player' || op.owner === 'enemy') {
        const opAuraR = 10.5;
        const isOwn = op.owner === 'player';
        const og = ctx.createRadialGradient(ox, oy, 2, ox, oy, opAuraR);
        og.addColorStop(
          0,
          isOwn
            ? cb
              ? 'rgba(56, 189, 248, 0.24)'
              : 'rgba(246, 208, 108, 0.22)'
            : cb
            ? 'rgba(255, 146, 43, 0.24)'
            : 'rgba(255, 78, 92, 0.22)'
        );
        og.addColorStop(
          0.7,
          isOwn
            ? cb
              ? 'rgba(255, 212, 59, 0.1)'
              : 'rgba(78, 224, 156, 0.12)'
            : 'rgba(220, 42, 58, 0.1)'
        );
        og.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = og;
        ctx.beginPath();
        ctx.arc(ox, oy, opAuraR, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = isOwn
          ? cb
            ? 'rgba(255, 212, 59, 0.48)'
            : 'rgba(242, 204, 114, 0.46)'
          : 'rgba(255, 102, 112, 0.44)';
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.arc(ox, oy, opAuraR - 1.4, 0, Math.PI * 2);
        ctx.stroke();
      }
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
      ctx.arc(ox, oy, 4.1, 0, Math.PI * 2);
      ctx.stroke();

      // 实时争夺进度弧
      const opPct = Math.min(1, Math.abs(op.progress) / 100);
      if (opPct > 0.02 && opPct < 0.995) {
        ctx.strokeStyle = op.progress >= 0 ? '#5ef5a8' : '#ff5864';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(ox, oy, 5.5, -Math.PI * 0.5, -Math.PI * 0.5 + opPct * Math.PI * 2);
        ctx.stroke();
      }

      // 微缩领地令旗
      ctx.fillStyle = col;
      ctx.fillRect(ox - 1.5, oy - 1.5, 3.0, 3.0);
      ctx.strokeStyle = '#ffe8a2';
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(ox + 0.6, oy + 1.2);
      ctx.lineTo(ox + 0.6, oy - 5.2);
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(ox + 0.8, oy - 5.2);
      ctx.lineTo(ox + 4.8, oy - 3.8);
      ctx.lineTo(ox + 0.8, oy - 2.3);
      ctx.closePath();
      ctx.fill();
    }

    // 6b. 2D 争霸主公王冠标 (`👑 我方主公 / 敌方主公`，敌方主公严格遵守战争迷雾！)
    const sovView = this.game as unknown as {
      playerSovereign?: SovereignUnit | null;
      enemySovereign?: SovereignUnit | null;
    };
    if (sovView.playerSovereign) {
      this.drawMiniSovereignCrown(
        ctx,
        sovView.playerSovereign.x * sx,
        sovView.playerSovereign.y * sy,
        sovView.playerSovereign,
        timeSec,
        cb
      );
    }
    if (
      sovView.enemySovereign &&
      enemyBaseVisible &&
      (!fogActive || this.game.getFogAtWorld(sovView.enemySovereign.x, sovView.enemySovereign.y) >= 1)
    ) {
      this.drawMiniSovereignCrown(
        ctx,
        sovView.enemySovereign.x * sx,
        sovView.enemySovereign.y * sy,
        sovView.enemySovereign,
        timeSec,
        cb
      );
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

    // 11. 己方兵团（步卒翠绿 / 铁骑紫金；空中天工火鸢留待顶层独立绘飞翼尖标）
    const flyingAllies: Array<{ x: number; y: number; facing: 1 | -1; isSelected: boolean }> = [];
    for (const a of this.game.allies) {
      const ax = a.x * sx;
      const ay = a.y * sy;
      const isSelected = this.game.selectedAllyUids.has(a.uid);
      if (a.isFlying || a.kind === 'sky_kite') {
        const expFacing = (a as { facing?: 1 | -1 }).facing;
        const aFacing: 1 | -1 =
          expFacing === 1 || expFacing === -1
            ? expFacing
            : typeof a.cmdTargetX === 'number' && Math.abs(a.cmdTargetX - a.x) > 4
            ? a.cmdTargetX >= a.x
              ? 1
              : -1
            : 1;
        flyingAllies.push({ x: ax, y: ay, facing: aFacing, isSelected });
        continue;
      }
      if (isSelected) {
        ctx.strokeStyle = cb ? '#ffffff' : '#ffe066';
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.arc(ax, ay, a.kind === 'cavalry' ? 3.5 : 3.0, 0, Math.PI * 2);
        ctx.stroke();
      }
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

    // 12. 己方名将（固守青玉菱 / 突击金煌菱；选中名将亮白金框）
    for (const hero of this.game.heroes) {
      const hx = hero.x * sx;
      const hy = hero.y * sy;
      const isSelected = this.game.selectedHeroUids.has(hero.uid);
      if (isSelected) {
        ctx.strokeStyle = '#fff5b8';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.arc(hx, hy, 5.2, 0, Math.PI * 2);
        ctx.stroke();
      }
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

    // 13. 敌军与 Boss（严守战争迷雾，绝不泄露迷雾内敌军；空中火鸢留待顶层独立绘飞翼尖标）
    const flyingEnemies: Array<{ x: number; y: number; facing: 1 | -1 }> = [];
    for (const e of this.game.enemies) {
      if (e.hp <= 0) continue;
      if (fogActive && this.game.getFogAtWorld(e.x, e.y) < 2) continue;
      const ex = e.x * sx;
      const ey = e.y * sy;
      if (e.isFlying || e.kind === 'enemy_sky_kite') {
        const expFacing = (e as { facing?: 1 | -1 }).facing;
        const eFacing: 1 | -1 =
          expFacing === 1 || expFacing === -1
            ? expFacing
            : typeof e.patrolTargetX === 'number' && Math.abs(e.patrolTargetX - e.x) > 4
            ? e.patrolTargetX >= e.x
              ? 1
              : -1
            : -1;
        flyingEnemies.push({ x: ex, y: ey, facing: eFacing });
        continue;
      }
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

    // 13b. 空中天工火鸢飞翼尖标（我方 `#5ce8ff` / 敌方 `#ff7b54`，凌驾陆军与建筑之上）
    for (const fa of flyingAllies) {
      this.drawMiniSkyKiteChevron(ctx, fa.x, fa.y, 'player', fa.facing, fa.isSelected, timeSec, cb);
    }
    for (const fe of flyingEnemies) {
      this.drawMiniSkyKiteChevron(ctx, fe.x, fe.y, 'enemy', fe.facing, false, timeSec, cb);
    }

    // 14. 巡逻军犬（琥珀/赤红猎犬标 + 极淡嗅探环；敌犬受战争迷雾遮蔽）
    for (const hd of this.game.guardHounds) {
      if (hd.hp <= 0) continue;
      const isPlayerHound = (hd.side ?? hd.faction) === 'player';
      if (!isPlayerHound && fogActive && this.game.getFogAtWorld(hd.x, hd.y) < 2) continue;
      const hx = hd.x * sx;
      const hy = hd.y * sy;
      const alerting = hd.barkTimer > 0 || hd.chasingSpyUid !== null;
      const sniffR = Math.max(4.5, Math.min(11, hd.detectRadius * sx));

      ctx.save();
      ctx.setLineDash([1.8, 1.8]);
      ctx.strokeStyle = cb
        ? isPlayerHound
          ? alerting
            ? 'rgba(56, 189, 248, 0.9)'
            : 'rgba(56, 189, 248, 0.42)'
          : alerting
          ? 'rgba(255, 146, 43, 0.92)'
          : 'rgba(255, 146, 43, 0.44)'
        : isPlayerHound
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
        ? isPlayerHound
          ? '#38bdf8'
          : '#ff922b'
        : isPlayerHound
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
      ctx.strokeStyle = cb ? '#ffffff' : isPlayerHound ? '#4ee09c' : '#26080b';
      ctx.lineWidth = cb ? 0.9 : 0.7;
      ctx.beginPath();
      ctx.arc(hx, hy, 2.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 15. 轻骑斥候（金青小旗标）、密探步兵（青蓝潜行标）与视野内敌军侦察斥候（琥珀朱赤预警环 + 👁微标，严守迷雾！）
    for (const sp of this.game.spies) {
      if (sp.hp <= 0) continue;
      if (sp.faction === 'enemy') {
        if (fogActive && this.game.getFogAtWorld(sp.x, sp.y) < 2) continue;
        if (sp.stealth && sp.detectionProgress <= 0.2) continue;
      }
      const spx = sp.x * sx;
      const spy = sp.y * sy;
      const phase = (timeSec * 1.45 + sp.uid * 0.37) % 1;

      if (sp.faction === 'enemy') {
        const reportTimer = Math.max(0, Number((sp as { reportTimer?: number }).reportTimer) || 0);
        const reporting = reportTimer > 0.01;
        // 视野内敌军斥候/细作：双层脉动琥珀赤红告警环 + 锐利侦察眼徽标，提示玩家速派军犬/守军拦截！
        ctx.save();
        const waveCount = reporting ? 2 : 1;
        for (let k = 0; k < waveCount; k++) {
          const wp = (timeSec * (reporting ? 1.85 : 1.35) + sp.uid * 0.37 + k * 0.5) % 1;
          const alertR = 3.2 + wp * (reporting ? 10.5 : 8.2);
          ctx.strokeStyle = cb
            ? `rgba(255, 146, 43, ${(1 - wp) * 0.95})`
            : reporting
            ? `rgba(255, 58, 68, ${(1 - wp) * 0.98})`
            : `rgba(255, 134, 52, ${(1 - wp) * 0.94})`;
          ctx.lineWidth = reporting ? 1.55 : 1.3;
          ctx.beginPath();
          ctx.arc(spx, spy, alertR, 0, Math.PI * 2);
          ctx.stroke();
        }

        // 高对比微缩警告眼徽 (`👁` 几何眼廓 + 琥珀红虹膜 + 暗瞳)
        ctx.fillStyle = 'rgba(24, 8, 8, 0.92)';
        ctx.beginPath();
        ctx.ellipse(spx, spy, 5.2, 3.6, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = cb ? '#ffd43b' : reporting ? '#ffe066' : '#ffcf70';
        ctx.beginPath();
        ctx.moveTo(spx - 4.4, spy);
        ctx.quadraticCurveTo(spx, spy - 3.3, spx + 4.4, spy);
        ctx.quadraticCurveTo(spx, spy + 3.3, spx - 4.4, spy);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = cb ? '#ff8c1a' : '#ff2e44';
        ctx.lineWidth = 0.95;
        ctx.stroke();

        // 虹膜与瞳孔
        ctx.fillStyle = cb ? '#ff7a00' : '#d91e36';
        ctx.beginPath();
        ctx.arc(spx, spy, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#140606';
        ctx.beginPath();
        ctx.arc(spx, spy, 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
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
      if (cavSt && (cavSt.order === 'flank' || cavSt.order === 'charge') && (!isRts2D || enemyBaseVisible)) {
        const startX = (GRID_X + (cavSt.rallyCol + 0.5) * CELL_W) * sx;
        const startY = (GRID_Y + cavSt.rallyRow * CELL_H + CELL_H / 2) * sy;
        const destRow = cavSt.order === 'flank' ? this.game.resolveBestFlankRow() : cavSt.rallyRow;
        const endX = isRts2D
          ? this.game.enemyCitadelPos.x * sx
          : Math.min(foeX - 6, Math.max(startX + 26, (GRID_X + (gridCols - 4.5) * CELL_W) * sx));
        const endY = isRts2D
          ? this.game.enemyCitadelPos.y * sy
          : (GRID_Y + destRow * CELL_H + CELL_H / 2) * sy;
        const midX = (startX + endX) * 0.5;
        const ctrlY =
          cavSt.order === 'flank'
            ? Math.max(8, Math.min(h - 8, (startY + endY) * 0.5 + (destRow <= Math.floor(gridRows / 2) ? -7 : 7)))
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

    // 15c. 2D RTS 行军/进军指令落点标（右键舆图或主战场的实时战术反馈）
    if (this.game.marchWaypoints.length > 0) {
      ctx.save();
      for (const wp of this.game.marchWaypoints) {
        const frac = Math.max(0, Math.min(1, wp.age / Math.max(0.1, wp.maxAge)));
        const wx = wp.x * sx;
        const wy = wp.y * sy;
        const col =
          wp.kind === 'attack'
            ? cb
              ? '#ff922b'
              : '#ff5c66'
            : wp.kind === 'defend' || wp.kind === 'hold'
            ? '#ffe066'
            : cb
            ? '#38bdf8'
            : '#5ef098';
        ctx.globalAlpha = Math.max(0.15, 1 - frac);
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(wx, wy, 2.4 + frac * 6.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(wx, wy, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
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

    // 17. 敌营来袭战线预警点（2D RTS 敌营未探明前绝不泄露敌军出兵坐标！）
    const warns = this.game.getIncomingLaneWarnings();
    if (warns.length > 0 && !isRts2D) {
      ctx.fillStyle = `rgba(255, 209, 102, ${0.55 + 0.45 * Math.sin(timeSec * 14)})`;
      for (const row of warns) {
        const wy = (GRID_Y + row * CELL_H + CELL_H / 2) * sy;
        ctx.beginPath();
        ctx.arc(foeX - 2.2, wy, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 17b. 古战图微缩地标印记（仅显于已探明区，清晰呈现剑门险隘/白马古渡/祁山主峰等）
    if (devMap) {
      this.drawCartographicLandmarks(ctx, devMap, sx, sy, w, h, fogActive);
    }

    // 18. 顶部古风舆图分区标字（经典模式显 西·我营/中场/东·敌营；2D RTS 敌营未探明时显示「❓ 敌营未知」）
    const compact = w < 195;
    const labelFontPx = h >= 78 ? 9.5 : 8;
    const labelY = h >= 78 ? 10.5 : 8.5;
    if (isRts2D) {
      if (!enemyBaseVisible) {
        const isEn = getLocale() === 'en-US';
        const pillText = isEn ? '❓ Base Unknown' : '❓ 敌营未知';
        ctx.save();
        ctx.font = `700 ${Math.max(8, labelFontPx - 0.5)}px "Noto Sans SC", "Microsoft YaHei", sans-serif`;
        const tw = ctx.measureText(pillText).width + 10;
        const ph = labelFontPx + 4.5;
        const px = (w - tw) * 0.5;
        const py = 3.2;
        ctx.fillStyle = 'rgba(18, 12, 8, 0.78)';
        ctx.fillRect(px, py, tw, ph);
        ctx.strokeStyle = 'rgba(240, 198, 112, 0.62)';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(px, py, tw, ph);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffe39c';
        ctx.fillText(pillText, w * 0.5, py + ph * 0.5 + 0.3);
        ctx.restore();
      }
    } else {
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
    }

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
