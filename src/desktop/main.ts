import './styles.css';
import { sound } from '../engine/audio';
import { GameEngine, STAGE_H, VIEW_W } from '../engine/game';
import { getDisplaySettings, saveStore } from '../engine/storage';
import { applyI18nToDocument, setLocale, t } from '../i18n';
import { getBuildingText, getHeroText } from '../i18n/dataLocale';
import { fwptAuth } from '../net/fwptAuth';
import { FatalErrorReport, steamBridge } from '../platform/steamBridge';
import { assets } from '../render/assets';
import { renderGame } from '../render/canvasRenderer';
import { MinimapController } from '../render/minimap';
import { BuildingId, HeroId } from '../types';
import { HudManager } from './hud';

assets.preloadAll();

// Register offline PWA Service Worker safely in production with automatic stale-cache upgrade
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  let swReloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || swReloading) return;
    try {
      if (sessionStorage.getItem('sanguo_sw_reloaded') === 'v4.0.0') return;
      sessionStorage.setItem('sanguo_sw_reloaded', 'v4.0.0');
    } catch {
      // Ignore restricted storage environments
    }
    swReloading = true;
    window.location.reload();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        reg.update().catch(() => {});
      })
      .catch(() => undefined);
  });
}

// Install Global Fatal Error Safe Recovery Overlay (zero white-screen crashes)
const elFatalOverlay = document.getElementById('fatal-error-overlay');
const elFatalLog = document.getElementById('fatal-error-log');
let lastFatalReportText = '';
function showFatalRecoveryOverlay(report: FatalErrorReport): void {
  const txt = `[${new Date(report.timestamp).toISOString()}] (${report.source}) ${report.message}${
    report.stack ? `\n${report.stack}` : ''
  }`;
  lastFatalReportText = txt;
  if (elFatalLog) elFatalLog.textContent = txt;
  elFatalOverlay?.classList.remove('hidden');
}
steamBridge.installGlobalErrorBoundary(showFatalRecoveryOverlay);

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
const stageWrap = document.getElementById('stage-wrap') as HTMLElement;
const stageCanvasFrame = (document.getElementById('stage-canvas-frame') as HTMLElement | null) ?? stageWrap;
const ctx = canvas.getContext('2d')!;
const elDragGhost = document.getElementById('drag-ghost')!;
const elDragGhostImg = document.getElementById('drag-ghost-img') as HTMLImageElement;
const elDragGhostLabel = document.getElementById('drag-ghost-label')!;
const elFpsHud = document.getElementById('fps-hud');

// Hydrate initial audio, locale & accessibility body flags from saved profile
const initDisplay = getDisplaySettings();
sound.applyAudioSettings(saveStore.data.audio, false);
setLocale(initDisplay.language);
document.body.classList.toggle('colorblind-mode', Boolean(initDisplay.colorblindMode));
document.body.classList.toggle('quality-medium', initDisplay.quality === 'medium');

const game = new GameEngine(saveStore.data.lastCampaignId || 'hulao');
const hud = new HudManager(game);
const minimap = new MinimapController(minimapCanvas, game);

applyI18nToDocument(document);

document.getElementById('btn-error-reload')?.addEventListener('click', () => {
  window.location.reload();
});
document.getElementById('btn-error-lobby')?.addEventListener('click', () => {
  elFatalOverlay?.classList.add('hidden');
  try {
    game.exitToTitle();
  } catch {
    window.location.reload();
  }
});
document.getElementById('btn-error-copy')?.addEventListener('click', async () => {
  const btn = document.getElementById('btn-error-copy');
  try {
    await navigator.clipboard.writeText(lastFatalReportText || 'No diagnostic details');
    if (btn) btn.textContent = t('error.copied');
  } catch {
    // Clipboard unavailable
  }
});

// Hydrate Steam Auto-Cloud native profile.json if newer (non-blocking on Tauri Desktop)
void steamBridge.hydrateNativeCloudSaveIfNewer().then((res) => {
  if (res.hydrated) {
    const syncedDisplay = getDisplaySettings();
    sound.applyAudioSettings(saveStore.data.audio, false);
    game.applyDisplaySettings(syncedDisplay);
    setLocale(syncedDisplay.language);
    document.body.classList.toggle('colorblind-mode', Boolean(syncedDisplay.colorblindMode));
    document.body.classList.toggle('quality-medium', syncedDisplay.quality === 'medium');
    hud.refreshAfterProfileSync();
    resizeCanvas();
  }
});

// Initialize FWPT OneID 2.0 runtime config & auth session (0 network calls when disabled)
(window as unknown as { __fwptAuth?: typeof fwptAuth }).__fwptAuth = fwptAuth;
void hud.initAuth();

// Quick camera jump & tactical buttons in Three Kingdoms Sandtable Map Sidebar
document.getElementById('btn-cam-home')?.addEventListener('click', (ev) => {
  ev.stopPropagation();
  sound.unlock();
  game.jumpToHomeBase();
  sound.playClick();
});
document.getElementById('btn-cam-mid')?.addEventListener('click', (ev) => {
  ev.stopPropagation();
  sound.unlock();
  game.centerCameraOnWorldX(game.getFrontlineWorldX());
  sound.playClick();
});
document.getElementById('btn-cam-enemy')?.addEventListener('click', (ev) => {
  ev.stopPropagation();
  sound.unlock();
  game.jumpToEnemyBase();
  sound.playClick();
});
document.getElementById('btn-cam-extra')?.addEventListener('click', (ev) => {
  ev.stopPropagation();
  sound.unlock();
  if (game.isDualBaseMode()) {
    game.deployScout(ev.shiftKey ? 'scout_cavalry' : 'scout_infantry');
  } else {
    game.toggleOverviewZoom();
    sound.playClick();
  }
});

function getQualityDprCap(): number {
  const q = game.displaySettings.quality;
  if (q === 'medium') return 1;
  if (q === 'high') return 1.5;
  return 2;
}

let dpr = Math.min(window.devicePixelRatio || 1, getQualityDprCap());

function resizeCanvas(): void {
  const rect = stageCanvasFrame.getBoundingClientRect();
  const availW = Math.max(320, rect.width - 12);
  const availH = Math.max(180, rect.height - 10);
  const aspect = VIEW_W / STAGE_H;

  let cssW = availW;
  let cssH = cssW / aspect;
  if (cssH > availH) {
    cssH = availH;
    cssW = cssH * aspect;
  }

  dpr = Math.min(window.devicePixelRatio || 1, getQualityDprCap());
  canvas.style.width = `${Math.floor(cssW)}px`;
  canvas.style.height = `${Math.floor(cssH)}px`;
  canvas.width = Math.round(VIEW_W * dpr);
  canvas.height = Math.round(STAGE_H * dpr);
}

hud.onDisplaySettingsChanged = () => {
  document.body.classList.toggle('colorblind-mode', Boolean(game.displaySettings.colorblindMode));
  document.body.classList.toggle('quality-medium', game.displaySettings.quality === 'medium');
  resizeCanvas();
};

if (typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(() => resizeCanvas()).observe(stageCanvasFrame);
}

function clientToStage(clientX: number, clientY: number): { x: number; y: number } | null {
  const rect = canvas.getBoundingClientRect();
  if (
    clientX < rect.left ||
    clientX > rect.right ||
    clientY < rect.top ||
    clientY > rect.bottom
  ) {
    return null;
  }
  const x = ((clientX - rect.left) / rect.width) * VIEW_W;
  const y = ((clientY - rect.top) / rect.height) * STAGE_H;
  return { x, y };
}

function clientToStageClamped(clientX: number, clientY: number): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  const rx = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
  const ry = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
  return { x: rx * VIEW_W, y: ry * STAGE_H };
}

function stageToWorld(stagePos: { x: number; y: number }): { x: number; y: number } {
  return {
    x: stagePos.x / game.cameraZoom + game.cameraX,
    y: stagePos.y / game.cameraZoom + game.cameraY
  };
}

// Drag-to-place with floating portrait ghost from Right Sidebar onto Canvas cells
let activeDrag: {
  kind: 'building' | 'hero';
  id: BuildingId | HeroId;
  startX: number;
  startY: number;
  dragging: boolean;
  movedToCanvas: boolean;
  lastStageX: number | null;
  lastStageY: number | null;
} | null = null;

hud.onStartCardDrag = (ev, kind, id) => {
  activeDrag = {
    kind,
    id,
    startX: ev.clientX,
    startY: ev.clientY,
    dragging: false,
    movedToCanvas: false,
    lastStageX: null,
    lastStageY: null
  };
};

window.addEventListener('pointermove', (ev) => {
  if (!activeDrag) return;
  const dist = Math.hypot(ev.clientX - activeDrag.startX, ev.clientY - activeDrag.startY);
  if (dist > 10) {
    if (!activeDrag.dragging) {
      activeDrag.dragging = true;
      hud.hideTooltip();
      const base = import.meta.env.BASE_URL || './';
      elDragGhostImg.src =
        activeDrag.kind === 'building'
          ? `${base}assets/portraits/bld_${activeDrag.id}.png`
          : `${base}assets/portraits/${activeDrag.id}.png`;
      elDragGhostLabel.textContent =
        activeDrag.kind === 'building'
          ? getBuildingText(activeDrag.id as BuildingId).name
          : getHeroText(activeDrag.id as HeroId).name;
      elDragGhost.classList.remove('hidden');
    }
    elDragGhost.style.left = `${ev.clientX}px`;
    elDragGhost.style.top = `${ev.clientY}px`;

    const pos = clientToStage(ev.clientX, ev.clientY);
    if (pos) {
      activeDrag.movedToCanvas = true;
      activeDrag.lastStageX = pos.x;
      activeDrag.lastStageY = pos.y;
      game.selection =
        activeDrag.kind === 'building'
          ? { kind: 'building', id: activeDrag.id as BuildingId }
          : { kind: 'hero', id: activeDrag.id as HeroId };
      const world = stageToWorld(pos);
      game.hoverCell = game.worldToCell(world.x, world.y);
    } else {
      activeDrag.lastStageX = null;
      activeDrag.lastStageY = null;
      game.hoverCell = null;
    }
  }
});

window.addEventListener('pointerup', (ev) => {
  if (!activeDrag) return;
  const drag = activeDrag;
  activeDrag = null;
  elDragGhost.classList.add('hidden');
  if (drag.movedToCanvas) {
    const pos = clientToStage(ev.clientX, ev.clientY);
    if (pos) {
      const world = stageToWorld(pos);
      const cell = game.worldToCell(world.x, world.y);
      if (cell) {
        const keepSel = ev.shiftKey && drag.kind === 'building';
        game.placeOnTile(cell.row, cell.col, keepSel);
      }
    }
    game.hoverCell = null;
  }
  syncCanvasCursor();
});

window.addEventListener('pointercancel', () => {
  activeDrag = null;
  elDragGhost.classList.add('hidden');
});

// ==================== PC RTS Mouse Interaction States ====================
// 1. Left-Button: Click/Double-Click OR Mouse Left-Drag Marquee Box Selection (touch falls back to pan)
let leftAction: {
  pointerId: number;
  pointerType: string;
  startClientX: number;
  startClientY: number;
  startWorldX: number;
  startWorldY: number;
  startCameraX: number;
  startCameraY: number;
  mode: 'pending' | 'marquee' | 'touch_pan';
} | null = null;

// 2. Right-Button / Middle-Button: Drag to Pan 2D Camera OR Right-Click to Cancel/Toggle Hero Stance
let rightPan: {
  pointerId: number;
  button: number;
  startClientX: number;
  startClientY: number;
  startCameraX: number;
  startCameraY: number;
  moved: boolean;
} | null = null;

let lastTapTime = 0;
let lastTapX = 0;
let lastTapY = 0;
let lastCanvasCursor = '';

function syncCanvasCursor(): void {
  let nextCursor = 'default';
  if (rightPan?.moved || leftAction?.mode === 'touch_pan') {
    nextCursor = 'grabbing';
  } else if (leftAction?.mode === 'marquee') {
    nextCursor = 'crosshair';
  } else if (activeDrag?.dragging) {
    if (game.hoverCell && game.selection) {
      nextCursor = game.canPlaceSelectionOnTile(game.hoverCell.row, game.hoverCell.col)
        ? 'crosshair'
        : 'not-allowed';
    } else {
      nextCursor = 'grabbing';
    }
  } else if (!hud.isTitleVisible() && game.hoverWorldPos) {
    nextCursor = game.getHoverInteractHint(game.hoverWorldPos.x, game.hoverWorldPos.y).cursor;
  } else if (
    !hud.isTitleVisible() &&
    (game.selection ||
      game.activeCommanderSkill ||
      game.repositionHeroUid !== null ||
      game.rallyPlacementClass !== null ||
      game.attackMoveArmed)
  ) {
    nextCursor = 'crosshair';
  }

  if (nextCursor !== lastCanvasCursor) {
    lastCanvasCursor = nextCursor;
    canvas.style.cursor = nextCursor;
  }
}

function handleCanvasDoubleActivate(worldX: number, worldY: number): boolean {
  if (
    hud.isTitleVisible() ||
    game.selection ||
    game.activeCommanderSkill ||
    game.repositionHeroUid !== null ||
    game.rallyPlacementClass !== null ||
    game.attackMoveArmed
  ) {
    return false;
  }
  const ent = game.getHoverEntityAt(worldX, worldY);
  if (ent?.kind === 'hero') {
    if (ent.hero.rage >= 100 && game.triggerHeroSkill(ent.hero.uid)) {
      return true;
    }
    return game.toggleHeroStanceAtPoint(worldX, worldY);
  }
  if (ent?.kind === 'building') {
    game.inspect = { kind: 'building', uid: ent.building.uid };
    game.upgradeBuilding(ent.building.uid);
    return true;
  }
  const ally = game.getAllyAtWorld(worldX, worldY) ?? game.getAllyAtWorld(worldX, worldY + 52);
  if (ally) {
    const cls = ally.kind === 'sky_kite' ? 'flying' : ally.kind === 'cavalry' ? 'cavalry' : 'infantry';
    const cnt = game.selectArmyByClass(cls);
    if (cnt > 0) {
      return true;
    }
  }
  const cell = game.worldToCell(worldX, worldY);
  if (cell) {
    const tile = game.tiles[cell.row]?.[cell.col];
    if (tile?.occupantKind === 'building' && tile.occupantId !== null) {
      game.inspect = { kind: 'building', uid: tile.occupantId };
      game.upgradeBuilding(tile.occupantId);
      return true;
    }
  }
  return false;
}

canvas.addEventListener('pointerdown', (ev) => {
  if (document.activeElement instanceof HTMLButtonElement) {
    document.activeElement.blur();
  }
  sound.unlock();
  const pos = clientToStage(ev.clientX, ev.clientY);
  if (!pos) return;
  const world = stageToWorld(pos);
  game.hoverWorldPos = world;
  game.hoverCell = game.worldToCell(world.x, world.y);

  // Right-click or Middle-click drag 2D camera pan
  if (ev.button === 2 || ev.button === 1) {
    ev.preventDefault();
    hud.hideTooltip();
    rightPan = {
      pointerId: ev.pointerId,
      button: ev.button,
      startClientX: ev.clientX,
      startClientY: ev.clientY,
      startCameraX: game.cameraX,
      startCameraY: game.cameraY,
      moved: false
    };
    try {
      canvas.setPointerCapture(ev.pointerId);
    } catch {
      // Ignore synthetic event
    }
    syncCanvasCursor();
    return;
  }

  if (ev.button !== 0) return;

  // Armed 2D RTS Attack-Move order executes immediately on left-click!
  if (game.attackMoveArmed) {
    hud.hideTooltip();
    game.issueArmyMoveOrder(world.x, world.y, 'attack_move');
    game.attackMoveArmed = false;
    syncCanvasCursor();
    return;
  }

  // When placing a card, planting a rally banner, aiming a Commander Skill, or Repositioning a hero, left-click executes immediately!
  // Hold Shift while placing a building to keep the build tool selected for rapid chain building!
  if (
    game.selection ||
    game.activeCommanderSkill ||
    game.repositionHeroUid !== null ||
    game.rallyPlacementClass !== null
  ) {
    hud.hideTooltip();
    if (
      game.selection &&
      !game.activeCommanderSkill &&
      game.repositionHeroUid === null &&
      game.rallyPlacementClass === null
    ) {
      const cell = game.worldToCell(world.x, world.y);
      if (cell) {
        const tile = game.tiles[cell.row]?.[cell.col];
        if (tile && tile.occupantKind === 'none') {
          const keepSel = ev.shiftKey && game.selection.kind === 'building';
          game.placeOnTile(cell.row, cell.col, keepSel);
          syncCanvasCursor();
          return;
        }
      }
    }
    game.handleCanvasClick(world.x, world.y);
    syncCanvasCursor();
    return;
  }

  leftAction = {
    pointerId: ev.pointerId,
    pointerType: ev.pointerType,
    startClientX: ev.clientX,
    startClientY: ev.clientY,
    startWorldX: world.x,
    startWorldY: world.y,
    startCameraX: game.cameraX,
    startCameraY: game.cameraY,
    mode: 'pending'
  };
  try {
    canvas.setPointerCapture(ev.pointerId);
  } catch {
    // Ignore
  }
});

canvas.addEventListener('pointermove', (ev) => {
  const pos = clientToStage(ev.clientX, ev.clientY);
  if (pos) {
    const world = stageToWorld(pos);
    game.hoverWorldPos = world;
    game.hoverCell = game.worldToCell(world.x, world.y);

    // Rich PC battlefield entity hover tooltip (only when idle mouse hover, not dragging)
    if (ev.pointerType === 'mouse' && !activeDrag && !leftAction && !rightPan) {
      hud.updateFieldTooltip(ev.clientX, ev.clientY, world.x, world.y);
    }
  } else if (!activeDrag) {
    game.hoverWorldPos = null;
    game.hoverCell = null;
    hud.hideTooltip('field');
  }

  // Handle Right/Middle-Drag Camera Panning (<6px stays quick right-click march/attack order)
  if (rightPan && rightPan.pointerId === ev.pointerId) {
    const dx = ev.clientX - rightPan.startClientX;
    const dy = ev.clientY - rightPan.startClientY;
    if (!rightPan.moved && Math.hypot(dx, dy) >= 6) {
      rightPan.moved = true;
      canvas.classList.add('panning');
    }
    if (rightPan.moved) {
      const rect = canvas.getBoundingClientRect();
      const dxWorld = -(dx / Math.max(1, rect.width)) * game.getVisibleWorldW();
      const dyWorld = -(dy / Math.max(1, rect.height)) * game.getVisibleWorldH();
      game.targetCameraX = rightPan.startCameraX;
      game.targetCameraY = rightPan.startCameraY;
      game.panCamera(dxWorld, true, dyWorld);
    }
    syncCanvasCursor();
    return;
  }

  // Handle Left-Drag Marquee Box Selection (mouse) or Touch Pan
  if (leftAction && leftAction.pointerId === ev.pointerId) {
    const dx = ev.clientX - leftAction.startClientX;
    const dy = ev.clientY - leftAction.startClientY;
    if (leftAction.mode === 'pending' && Math.hypot(dx, dy) > 10) {
      hud.hideTooltip();
      if (leftAction.pointerType === 'mouse') {
        leftAction.mode = 'marquee';
        canvas.classList.add('marquee');
      } else {
        leftAction.mode = 'touch_pan';
        canvas.classList.add('panning');
      }
    }

    if (leftAction.mode === 'marquee') {
      const curStage = clientToStageClamped(ev.clientX, ev.clientY);
      const curWorld = stageToWorld(curStage);
      game.marqueeRect = {
        startX: leftAction.startWorldX,
        startY: leftAction.startWorldY,
        curX: curWorld.x,
        curY: curWorld.y
      };
    } else if (leftAction.mode === 'touch_pan') {
      const rect = canvas.getBoundingClientRect();
      const dxWorld = -(dx / Math.max(1, rect.width)) * game.getVisibleWorldW();
      const dyWorld = -(dy / Math.max(1, rect.height)) * game.getVisibleWorldH();
      game.targetCameraX = leftAction.startCameraX;
      game.targetCameraY = leftAction.startCameraY;
      game.panCamera(dxWorld, true, dyWorld);
    }
  }
  syncCanvasCursor();
});

canvas.addEventListener('pointerup', (ev) => {
  // Finalize Right / Middle button action
  if (rightPan && rightPan.pointerId === ev.pointerId) {
    const wasMoved = rightPan.moved;
    const btn = rightPan.button;
    rightPan = null;
    canvas.classList.remove('panning');
    try {
      canvas.releasePointerCapture(ev.pointerId);
    } catch {
      // Ignore
    }
    if (!wasMoved && btn === 2) {
      // Classic RTS Right-Click: cancel active tool, issue 2D RTS army attack/march order, toggle hero stance, or clear selection!
      if (
        game.selection ||
        game.activeCommanderSkill ||
        game.repositionHeroUid !== null ||
        game.rallyPlacementClass !== null ||
        game.attackMoveArmed
      ) {
        game.cancelTargeting();
        sound.playClick();
      } else {
        const pos = clientToStage(ev.clientX, ev.clientY);
        if (pos) {
          const world = stageToWorld(pos);
          if (game.getTotalSelectedArmyCount().total > 0) {
            game.issueArmyTargetOrder(world.x, world.y);
          } else {
            const toggled = game.toggleHeroStanceAtPoint(world.x, world.y);
            if (
              !toggled &&
              (game.inspect ||
                game.selectedHeroUids.size > 0 ||
                game.selectedAllyUids.size > 0 ||
                game.focusEnemyUid !== null)
            ) {
              game.inspect = null;
              game.clearSquadSelection();
              game.setFocusEnemy(null);
              sound.playClick();
            }
          }
        }
      }
    }
    syncCanvasCursor();
    return;
  }

  // Finalize Left button action
  if (!leftAction || leftAction.pointerId !== ev.pointerId) return;
  const act = leftAction;
  leftAction = null;
  canvas.classList.remove('panning', 'marquee');
  try {
    canvas.releasePointerCapture(ev.pointerId);
  } catch {
    // Ignore
  }

  if (act.mode === 'marquee') {
    const rect = game.marqueeRect;
    game.marqueeRect = null;
    if (rect) {
      const count = game.selectUnitsInWorldRect(rect.startX, rect.startY, rect.curX, rect.curY);
      if (count > 0) {
        const sel = game.getTotalSelectedArmyCount();
        const label =
          sel.heroes > 0 && sel.allies > 0
            ? `${sel.heroes}名将 · ${sel.allies}士兵`
            : sel.heroes > 0
            ? `${sel.heroes}名将`
            : `${sel.allies}士兵`;
        game.showToast(`🎖 已选 ${label} — 右键地图进军/集火 · G固守 · K冲锋 · Shift+D回防！`, 2.5);
      }
    }
    syncCanvasCursor();
    return;
  }

  if (act.mode === 'touch_pan') return;

  const pos = clientToStage(ev.clientX, ev.clientY);
  if (!pos) return;
  const world = stageToWorld(pos);

  if (ev.pointerType !== 'mouse') {
    const now = performance.now();
    const isDoubleTap =
      !game.selection &&
      now - lastTapTime < 330 &&
      Math.hypot(world.x - lastTapX, world.y - lastTapY) < 38;
    lastTapTime = now;
    lastTapX = world.x;
    lastTapY = world.y;

    if (isDoubleTap && handleCanvasDoubleActivate(world.x, world.y)) {
      lastTapTime = 0;
      syncCanvasCursor();
      return;
    }
  }

  const handled = game.handleCanvasClick(world.x, world.y);
  if (!handled) {
    if (pos.x <= 38 && game.cameraX > 12) {
      game.panCamera(-320);
      sound.playClick();
    } else if (pos.x >= VIEW_W - 38 && game.cameraX < game.getMaxCameraX() - 12) {
      game.panCamera(320);
      sound.playClick();
    }
  }
  syncCanvasCursor();
});

// Quick Double-Click on Canvas: Upgrade Building / Cast Full-Rage Hero Ultimate / Toggle Hero Stance
canvas.addEventListener('dblclick', (ev) => {
  if (ev.button !== 0) return;
  sound.unlock();
  const pos = clientToStage(ev.clientX, ev.clientY);
  if (!pos) return;
  const world = stageToWorld(pos);
  if (handleCanvasDoubleActivate(world.x, world.y)) {
    hud.hideTooltip('field');
    syncCanvasCursor();
  }
});

canvas.addEventListener('pointercancel', (ev) => {
  if (leftAction && leftAction.pointerId === ev.pointerId) {
    leftAction = null;
    game.marqueeRect = null;
    canvas.classList.remove('panning', 'marquee');
  }
  if (rightPan && rightPan.pointerId === ev.pointerId) {
    rightPan = null;
    canvas.classList.remove('panning');
  }
});

canvas.addEventListener('pointerleave', () => {
  if (!activeDrag) {
    game.hoverCell = null;
    game.hoverWorldPos = null;
    hud.hideTooltip('field');
  }
  syncCanvasCursor();
});

// Suppress native browser context menu on canvas (right-click & right-drag handled above)
canvas.addEventListener('contextmenu', (ev) => {
  ev.preventDefault();
});

// Mouse Wheel: Smooth Cursor-Anchored Zoom (clamped cleanly to game.getMinCameraZoom()..1.45) | Shift+Wheel Pans
canvas.addEventListener(
  'wheel',
  (ev) => {
    if (hud.isTitleVisible()) return;
    ev.preventDefault();
    hud.hideTooltip('field');

    if (ev.shiftKey || Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) {
      const panDelta = Math.abs(ev.deltaX) > Math.abs(ev.deltaY) ? ev.deltaX : ev.deltaY;
      game.panCamera((panDelta * 1.15) / Math.max(game.getMinCameraZoom(), game.cameraZoom));
      return;
    }

    const pos = clientToStage(ev.clientX, ev.clientY) ?? { x: VIEW_W / 2, y: STAGE_H / 2 };
    const zoomFactor = ev.deltaY < 0 ? 1.14 : 1 / 1.14;
    game.zoomCameraBy(zoomFactor, pos.x, pos.y);
  },
  { passive: false }
);

// Continuous Camera Pan Keys (WASD / Arrow Keys)
const heldPanKeys = new Set<string>();

function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

// Commercial PC RTS Keyboard Shortcuts
window.addEventListener('keydown', (ev) => {
  // Global Steam/PC Fullscreen toggle (F11 or Alt+Enter) works everywhere including Lobby
  if (ev.key === 'F11' || (ev.altKey && ev.key === 'Enter')) {
    ev.preventDefault();
    void steamBridge.toggleFullscreen().then((fs) => {
      game.applyDisplaySettings({ fullscreen: fs });
      hud.refreshSettingsView();
    });
    return;
  }

  if (isTypingTarget(ev.target)) return;

  // Interactive Quick-Reference Codex & Hotkey Guide (? / Shift+/)
  if (ev.key === '?' || (ev.shiftKey && ev.code === 'Slash')) {
    ev.preventDefault();
    hud.toggleCodex();
    return;
  }

  if (ev.key === 'Escape' && hud.closeTopModal()) {
    heldPanKeys.clear();
    return;
  }

  if (hud.isTitleVisible() || game.systemPaused) {
    heldPanKeys.clear();
    return;
  }

  // Squad Control Groups: F1 / F2 / F3 (Recall) & Shift+F1..F3 (Assign)
  if (ev.code === 'F1' || ev.code === 'F2' || ev.code === 'F3') {
    ev.preventDefault();
    const slot = Number(ev.code.slice(1)) as 1 | 2 | 3;
    if (ev.shiftKey) {
      game.assignSquadGroup(slot);
    } else {
      game.recallSquadGroup(slot);
    }
    return;
  }

  // Ctrl+1 / Ctrl+2 / Ctrl+3 also assigns Squad Control Groups
  if (ev.ctrlKey && (ev.key === '1' || ev.key === '2' || ev.key === '3')) {
    ev.preventDefault();
    game.assignSquadGroup(Number(ev.key) as 1 | 2 | 3);
    return;
  }

  // Customizable Troop Hotkeys F4 / F5 / F6 (All Modes!)
  if (
    (ev.code === 'F4' || ev.code === 'F5' || ev.code === 'F6') &&
    Object.values(game.troopConfigs).some((c) => c.hotkey === ev.code)
  ) {
    ev.preventDefault();
    game.executeTroopHotkey(ev.code);
    return;
  }

  // Tab toggles Live Combat DPS & Reaction Telemetry Overlay
  if (ev.key === 'Tab') {
    ev.preventDefault();
    hud.toggleDpsOverlay();
    return;
  }

  // All-Mode RTS Army Hotkeys (checked BEFORE WASD pan & 1..9 cards so Ctrl+A / Alt+1..4 / Shift+A / Shift+D never conflict!)
  if (ev.altKey && !ev.ctrlKey && !ev.metaKey) {
    if (ev.code === 'Digit1' || ev.key === '1') {
      ev.preventDefault();
      game.selectArmyByClass('cavalry');
      syncCanvasCursor();
      return;
    }
    if (ev.code === 'Digit2' || ev.key === '2') {
      ev.preventDefault();
      game.selectArmyByClass('infantry');
      syncCanvasCursor();
      return;
    }
    if (ev.code === 'Digit3' || ev.key === '3') {
      ev.preventDefault();
      game.selectArmyByClass('ranged');
      syncCanvasCursor();
      return;
    }
    if (ev.code === 'Digit4' || ev.key === '4') {
      ev.preventDefault();
      game.selectArmyByClass('heroes');
      syncCanvasCursor();
      return;
    }
    if (ev.code === 'Digit5' || ev.key === '5') {
      ev.preventDefault();
      game.selectArmyByClass('flying');
      syncCanvasCursor();
      return;
    }
  }
  if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && ev.code === 'KeyA') {
    ev.preventDefault();
    game.selectAllFieldArmy();
    syncCanvasCursor();
    return;
  }
  if (ev.shiftKey && !ev.ctrlKey && !ev.altKey && !ev.metaKey && ev.code === 'KeyA') {
    ev.preventDefault();
    game.armAttackMove();
    syncCanvasCursor();
    return;
  }
  if (ev.shiftKey && !ev.ctrlKey && !ev.altKey && !ev.metaKey && ev.code === 'KeyD') {
    ev.preventDefault();
    game.commandArmyDefendBase();
    syncCanvasCursor();
    return;
  }

  // 2D Camera Pan Keys (WASD / Arrow Keys — kept 100% intact for non-modified presses!)
  if (
    !ev.ctrlKey &&
    !ev.altKey &&
    !ev.metaKey &&
    !(ev.shiftKey && (ev.code === 'KeyA' || ev.code === 'KeyD')) &&
    (ev.code === 'ArrowLeft' ||
      ev.code === 'ArrowRight' ||
      ev.code === 'ArrowUp' ||
      ev.code === 'ArrowDown' ||
      ev.code === 'KeyA' ||
      ev.code === 'KeyD' ||
      ev.code === 'KeyW' ||
      ev.code === 'KeyS')
  ) {
    heldPanKeys.add(ev.code);
    return;
  }

  if (ev.key === 'Escape') {
    const hadActiveTool = Boolean(
      game.selection ||
        game.activeCommanderSkill ||
        game.repositionHeroUid !== null ||
        game.rallyPlacementClass !== null ||
        game.attackMoveArmed ||
        game.inspect ||
        game.selectedHeroUids.size > 0 ||
        game.selectedAllyUids.size > 0
    );
    if (hadActiveTool) {
      game.cancelTargeting();
      game.clearSquadSelection();
      game.inspect = null;
      hud.closeDpsOverlay();
      hud.hideTooltip();
      syncCanvasCursor();
    } else {
      hud.togglePauseMenu();
    }
  } else if (ev.key === '0') {
    game.resetZoom();
    sound.playClick();
  } else if (ev.key === '+' || ev.key === '=' || ev.code === 'NumpadAdd') {
    ev.preventDefault();
    game.zoomCameraBy(1.14);
    sound.playClick();
  } else if (ev.key === '-' || ev.key === '_' || ev.code === 'NumpadSubtract') {
    ev.preventDefault();
    game.zoomCameraBy(1 / 1.14);
    sound.playClick();
  } else if (ev.key === 'Enter' && game.deploymentHoldActive) {
    ev.preventDefault();
    game.releaseDeploymentHold();
  } else if (ev.key === ' ') {
    ev.preventDefault();
    if (game.deploymentHoldActive) {
      game.releaseDeploymentHold();
    } else {
      game.paused = !game.paused;
      sound.playClick();
    }
  } else if (ev.key === 'Backspace') {
    ev.preventDefault();
    if (game.getUndoBuildInfo()) {
      // game.undoLastBuild() refunds 100% grain/iron & triggers sound.playUndoRefund()
      game.undoLastBuild();
      syncCanvasCursor();
    }
  } else if (ev.code === 'Backquote' || ev.key === '`') {
    ev.preventDefault();
    game.castSmartUltimate();
  } else if (ev.key === 'f' || ev.key === 'F') {
    game.cycleTimeScale();
    sound.playClick();
  } else if (ev.key === 'e' || ev.key === 'E') {
    if (game.activeCommanderSkill === 'artillery') {
      game.activeCommanderSkill = null;
      sound.playClick();
    } else {
      game.armCommanderSkill('artillery');
    }
  } else if (ev.key === 'r' || ev.key === 'R') {
    if (game.activeCommanderSkill === 'reinforce') {
      game.activeCommanderSkill = null;
      sound.playClick();
    } else {
      game.armCommanderSkill('reinforce');
    }
  } else if (ev.key === 'm' || ev.key === 'M') {
    if (ev.shiftKey && game.inspect?.kind === 'hero') {
      game.startRepositionHero(game.inspect.uid);
    } else {
      game.toggleCameraOverview();
      sound.playClick();
    }
  } else if (ev.key === 'c' || ev.key === 'C') {
    if (game.isDualBaseMode()) {
      game.deployScout('scout_cavalry');
    }
  } else if (ev.key === 'i' || ev.key === 'I') {
    if (game.isDualBaseMode()) {
      game.deployScout('scout_infantry');
    }
  } else if (ev.key === 'b' || ev.key === 'B') {
    if (game.isDualBaseMode()) {
      game.deployPlayerHound();
    }
  } else if (ev.key === 'p' || ev.key === 'P') {
    game.cycleFormationPreset();
  } else if (ev.key === 'n' || ev.key === 'N') {
    game.callNextWaveEarly();
  } else if (ev.key === 'v' || ev.key === 'V') {
    if (game.gameMode === 'siege') {
      game.castSiegeTactic();
    } else {
      game.cycleSelectedArmyStance();
    }
  } else if (ev.key === 'u' || ev.key === 'U') {
    if (game.inspect?.kind === 'building') {
      game.upgradeBuilding(game.inspect.uid);
    } else {
      game.autoUpgradeBestBuilding();
    }
  } else if (ev.key === 'q' || ev.key === 'Q') {
    hud.cycleDockTab();
    sound.playClick();
  } else if (ev.key === 'g' || ev.key === 'G' || ev.key === 'z' || ev.key === 'Z') {
    if (game.getTotalSelectedArmyCount().total > 0) {
      game.commandSelectedArmyHold();
    } else {
      game.setSelectedHeroesStance('guard');
    }
  } else if (ev.key === 'x' || ev.key === 'X') {
    if (game.getTotalSelectedArmyCount().total > 0) {
      game.commandSelectedArmyAssaultEnemy();
    } else {
      game.setSelectedHeroesStance('assault');
    }
  } else if (ev.key === 'h' || ev.key === 'H') {
    if (game.inspect?.kind === 'hero') {
      const hi = game.getHeroHealInfo(game.inspect.uid);
      if (hi && hi.needsHeal) {
        game.healHero(game.inspect.uid);
        return;
      }
    }
    game.jumpToHomeBase();
    sound.playClick();
  } else if (ev.key === 'j' || ev.key === 'J') {
    game.centerCameraOnWorldX(game.getFrontlineWorldX());
    sound.playClick();
  } else if (ev.key === 'k' || ev.key === 'K') {
    if (game.getTotalSelectedArmyCount().total > 0) {
      game.commandSelectedArmyAssaultEnemy();
    } else {
      game.jumpToEnemyBase();
      sound.playClick();
    }
  } else if (!ev.altKey && !ev.ctrlKey && !ev.metaKey && ev.key >= '1' && ev.key <= '9') {
    hud.selectSlotByIndex(Number(ev.key) - 1);
  } else if (!ev.ctrlKey && !ev.altKey && !ev.metaKey && ev.key.length === 1) {
    game.executeTroopHotkey(ev.key.toUpperCase());
  }
});

window.addEventListener('keyup', (ev) => {
  heldPanKeys.delete(ev.code);
});

window.addEventListener('blur', () => {
  heldPanKeys.clear();
  hud.hideTooltip();
});

// Auto-pause & audio suspend when user switches browser tabs
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    heldPanKeys.clear();
    hud.hideTooltip();
    if (!hud.isTitleVisible() && game.outcome === 'playing') {
      game.paused = true;
    }
    sound.suspend();
  } else {
    sound.resumeIfUnlocked();
  }
});

window.addEventListener('resize', resizeCanvas);
if (typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(() => resizeCanvas()).observe(stageWrap);
}
resizeCanvas();

let lastTs = performance.now();
let fpsFrames = 0;
let fpsAccumMs = 0;
let lastFpsVisible = false;

function loop(ts: number): void {
  const rawDeltaMs = Math.max(0.5, ts - lastTs);
  const dt = Math.min(0.05, Math.max(0.001, rawDeltaMs / 1000));
  lastTs = ts;

  // Live Performance FPS & Frame-Time Telemetry (#fps-hud)
  const wantFps = Boolean(game.displaySettings.showFps);
  if (elFpsHud) {
    if (wantFps !== lastFpsVisible) {
      lastFpsVisible = wantFps;
      elFpsHud.classList.toggle('hidden', !wantFps);
      fpsFrames = 0;
      fpsAccumMs = 0;
    }
    if (wantFps) {
      fpsFrames++;
      fpsAccumMs += rawDeltaMs;
      if (fpsAccumMs >= 350) {
        const avgMs = fpsAccumMs / Math.max(1, fpsFrames);
        const fps = Math.round(1000 / Math.max(1, avgMs));
        elFpsHud.textContent = `${fps} FPS · ${avgMs.toFixed(1)}ms`;
        fpsFrames = 0;
        fpsAccumMs = 0;
      }
    }
  }

  try {
    // Smooth 2D keyboard camera panning (works even while paused, adapts to full-cover 0.82x..1.45x / 1.00x..1.45x zoom!)
    if (!hud.isTitleVisible() && !game.systemPaused) {
      const panSpeed = 820 / Math.max(0.28, game.cameraZoom);
      const panLeft = heldPanKeys.has('ArrowLeft') || heldPanKeys.has('KeyA');
      const panRight = heldPanKeys.has('ArrowRight') || heldPanKeys.has('KeyD');
      const panUp = heldPanKeys.has('ArrowUp') || heldPanKeys.has('KeyW');
      const panDown = heldPanKeys.has('ArrowDown') || heldPanKeys.has('KeyS');
      const dx = (panRight ? 1 : 0) - (panLeft ? 1 : 0);
      const dy = (panDown ? 1 : 0) - (panUp ? 1 : 0);
      if (dx !== 0 || dy !== 0) {
        game.panCamera(dx * panSpeed * dt, false, dy * panSpeed * 0.72 * dt);
      }
    }

    // Edge auto-pan when dragging a card near left/right edge of the stage
    if (activeDrag?.dragging && activeDrag.lastStageX !== null && activeDrag.lastStageY !== null) {
      const edgePan = 560 / Math.max(0.35, game.cameraZoom);
      if (activeDrag.lastStageX < 92) {
        game.panCamera(-edgePan * dt);
        const w = stageToWorld({ x: activeDrag.lastStageX, y: activeDrag.lastStageY });
        game.hoverCell = game.worldToCell(w.x, w.y);
      } else if (activeDrag.lastStageX > VIEW_W - 92) {
        game.panCamera(edgePan * dt);
        const w = stageToWorld({ x: activeDrag.lastStageX, y: activeDrag.lastStageY });
        game.hoverCell = game.worldToCell(w.x, w.y);
      }
    }

    // Smart semantic cursor reflecting pan/marquee/drag/placement/rally/interact target
    canvas.classList.toggle(
      'placing',
      Boolean(
        game.selection ||
          game.activeCommanderSkill ||
          game.repositionHeroUid !== null ||
          game.rallyPlacementClass !== null
      )
    );
    syncCanvasCursor();

    game.update(dt);

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderGame(ctx, game, ts / 1000, { speakingHeroId: sound.getSpeakingHeroId() });
    ctx.restore();

    minimap.render(ts / 1000);
    hud.update();
  } catch (err) {
    console.error('[SanguoTD PC] loop error:', err);
  }

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
