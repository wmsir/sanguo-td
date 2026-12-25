import './styles.css';
import { sound } from '../engine/audio';
import { GameEngine, STAGE_H, VIEW_W } from '../engine/game';
import { saveStore } from '../engine/storage';
import { getLocale, t } from '../i18n';
import { getBuildingText, getHeroText } from '../i18n/dataLocale';
import { fwptAuth } from '../net/fwptAuth';
import { FatalErrorReport, steamBridge } from '../platform/steamBridge';
import { assets } from '../render/assets';
import { renderGame } from '../render/canvasRenderer';
import { MinimapController } from '../render/minimap';
import { BuildingId, HeroId, VoidTerrainKind } from '../types';
import { MobileHudManager } from './hud';

assets.preloadAll();

// Register offline PWA Service Worker safely in production with automatic v4.0.0 stale-cache upgrade
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  const SW_RELOAD_TAG = 'v4.0.0';
  const hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return;
    try {
      if (sessionStorage.getItem('sanguo_sw_reloaded') !== SW_RELOAD_TAG) {
        sessionStorage.setItem('sanguo_sw_reloaded', SW_RELOAD_TAG);
        window.location.reload();
      }
    } catch {
      // Ignore restricted storage contexts
    }
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => {
        reg.update().catch(() => undefined);
      })
      .catch(() => undefined);
  });
}

const TOUCH_DRAG_OFFSET_Y = 26; // Offsets drag sample & ghost cleanly above fingertip without losing Row-4 reach!
const AUTO_FOLLOW_PAUSE_SEC = 5.0; // Pause auto-follow for 5s after manual pan/radar jump
const SWIPE_SWEEP_RADIUS = 75; // Auto-sweep Grain Orbs & Supply Crates within 75px of touch path

function triggerHaptic(ms: number): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
    }
  } catch {
    // Ignore on browsers without Vibration API
  }
}

function formatMobileVoidHint(voidKind?: VoidTerrainKind | null, compact = false): string {
  const isEn = getLocale() === 'en-US';
  const vk = voidKind ?? 'cliff';
  if (vk === 'deep_sea') {
    if (compact) return isEn ? '🌊 Vast Sea' : '🌊 沧海天险';
    return isEn ? '🌊 Vast Sea Barrier · Impassable' : '🌊 沧海天险 · 浩瀚海域不可逾越';
  }
  if (vk === 'deep_water') {
    if (compact) return isEn ? '🌊 Deep Bay' : '🌊 深水江湾';
    return isEn ? '🌊 Deep River Bay · Impassable' : '🌊 深水江湾 · 天然水障不可通行';
  }
  if (vk === 'ravine') {
    if (compact) return isEn ? '🌲 Ravine' : '🌲 密林深涧';
    return isEn ? '🌲 Forest Ravine · Impassable' : '🌲 密林深涧 · 天然险障不可通行';
  }
  if (compact) return isEn ? '⛰ Cliff' : '⛰ 险峻绝壁';
  return isEn ? '⛰ Sheer Cliff · Impassable' : '⛰ 险峻绝壁 · 不可通行/建造';
}

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
const stageCanvasFrame = document.getElementById('stage-canvas-frame') as HTMLElement;
const ctx = canvas.getContext('2d')!;
const elDragGhost = document.getElementById('drag-ghost')!;
const elDragGhostImg = document.getElementById('drag-ghost-img') as HTMLImageElement;
const elDragGhostLabel = document.getElementById('drag-ghost-label')!;

const game = new GameEngine(saveStore.data.lastCampaignId || 'hulao');
const hud = new MobileHudManager(game);
const minimap = new MinimapController(minimapCanvas, game);

(window as unknown as { __fwptAuth?: typeof fwptAuth }).__fwptAuth = fwptAuth;
void fwptAuth.init();

// Smart Frontline Auto-Follow state (ON by default on mobile!)
let autoFollowPauseTimer = 0;

function pauseAutoFollow(sec = AUTO_FOLLOW_PAUSE_SEC): void {
  if (!hud.prefs.autoFollow) return;
  autoFollowPauseTimer = Math.max(autoFollowPauseTimer, sec);
  hud.setAutoFollowPausedSec(autoFollowPauseTimer);
}

hud.onAutoFollowToggle = (enabled) => {
  autoFollowPauseTimer = 0;
  hud.setAutoFollowPausedSec(0);
  if (enabled) {
    if (game.isRts2DMap()) {
      const focus = game.getFrontlineWorldPos();
      game.centerCameraOnWorldPos(focus.x, focus.y);
    } else {
      game.centerCameraOnWorldX(game.getFrontlineWorldX());
    }
  }
};

hud.onManualCameraAction = () => {
  pauseAutoFollow(AUTO_FOLLOW_PAUSE_SEC);
};

// Pause auto-follow whenever the user taps or scrubs the Top-Right Mini-Radar
minimapCanvas.addEventListener('pointerdown', () => {
  pauseAutoFollow(AUTO_FOLLOW_PAUSE_SEC);
});
minimapCanvas.addEventListener('pointermove', (ev) => {
  if (ev.buttons > 0 || ev.pressure > 0) {
    pauseAutoFollow(AUTO_FOLLOW_PAUSE_SEC);
  }
});

// Mobile Performance & Battery Optimization: Scale canvas DPR cleanly by quality preset & power save
let dpr = 1;

function getMobileDpr(): number {
  const quality = game.displaySettings.quality;
  let cap = quality === 'ultra' ? 1.9 : quality === 'high' ? 1.55 : 1.25;
  if (hud.prefs.powerSave) {
    cap = Math.min(cap, 1.25);
  }
  return Math.min(window.devicePixelRatio || 1, cap);
}

function resizeCanvas(): void {
  const rect = stageCanvasFrame.getBoundingClientRect();
  const availW = Math.max(300, rect.width - 4);
  const availH = Math.max(120, rect.height - 4);
  const aspect = VIEW_W / STAGE_H;

  let cssW = availW;
  let cssH = cssW / aspect;
  if (cssH > availH) {
    cssH = availH;
    cssW = cssH * aspect;
  }

  dpr = getMobileDpr();
  canvas.style.width = `${Math.floor(cssW)}px`;
  canvas.style.height = `${Math.floor(cssH)}px`;
  canvas.width = Math.round(VIEW_W * dpr);
  canvas.height = Math.round(STAGE_H * dpr);
}

if (typeof ResizeObserver !== 'undefined') {
  const ro = new ResizeObserver(() => resizeCanvas());
  ro.observe(stageCanvasFrame);
}

hud.onPowerSaveToggle = () => {
  resizeCanvas();
};

hud.onDisplaySettingsChange = () => {
  resizeCanvas();
};

// ==================== Global Error Boundary Safe Recovery Overlay (v3.0) ====================
const elFatalOverlay = document.getElementById('fatal-error-overlay')!;
const elFatalDetail = document.getElementById('fatal-error-detail')!;
const elBtnFatalRecover = document.getElementById('btn-fatal-recover') as HTMLButtonElement;
const elBtnFatalLobby = document.getElementById('btn-fatal-lobby') as HTMLButtonElement;
const elBtnFatalCopy = document.getElementById('btn-fatal-copy') as HTMLButtonElement;
let lastFatalReportText = '';

function showFatalErrorOverlay(report: FatalErrorReport): void {
  game.systemPaused = true;
  const detailLines = [
    `[${report.source}] ${new Date(report.timestamp).toISOString()}`,
    report.message,
    report.stack ? report.stack.split('\n').slice(0, 6).join('\n') : ''
  ].filter(Boolean);
  lastFatalReportText = detailLines.join('\n');
  elFatalDetail.textContent = lastFatalReportText;
  elFatalOverlay.classList.remove('hidden');
}

elBtnFatalRecover.addEventListener('click', () => {
  elFatalOverlay.classList.add('hidden');
  game.cancelTargeting();
  game.systemPaused = false;
  if (typeof window !== 'undefined') {
    window.location.reload();
  }
});

elBtnFatalLobby.addEventListener('click', () => {
  elFatalOverlay.classList.add('hidden');
  try {
    game.cancelTargeting();
    game.exitToTitle();
  } catch {
    window.location.reload();
  }
});

elBtnFatalCopy.addEventListener('click', () => {
  if (!lastFatalReportText) return;
  try {
    void navigator.clipboard?.writeText(lastFatalReportText);
    const span = elBtnFatalCopy.querySelector('span');
    if (span) {
      span.textContent = t('error.copied');
      window.setTimeout(() => {
        span.textContent = t('error.copyLog');
      }, 1800);
    }
  } catch {
    // Ignore clipboard rejection
  }
});

steamBridge.installGlobalErrorBoundary((report) => {
  showFatalErrorOverlay(report);
});

function clientToStage(clientX: number, clientY: number): { x: number; y: number } | null {
  const rect = canvas.getBoundingClientRect();
  if (
    rect.width <= 0 ||
    rect.height <= 0 ||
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

function stageToWorld(stagePos: { x: number; y: number }): { x: number; y: number } {
  return {
    x: stagePos.x / game.cameraZoom + game.cameraX,
    y: stagePos.y / game.cameraZoom + game.cameraY
  };
}

// ==================== Finger-Offset (+54px Upward) Card Drag-to-Place ====================
let activeDrag: {
  pointerId: number;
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
    pointerId: ev.pointerId,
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
  if (!activeDrag || ev.pointerId !== activeDrag.pointerId) return;

  const dx = ev.clientX - activeDrag.startX;
  const dy = ev.clientY - activeDrag.startY;
  const dist = Math.hypot(dx, dy);

  // If the thumb swipes horizontally along the bottom deck, let the deck scroll naturally
  if (!activeDrag.dragging && Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.35) {
    activeDrag = null;
    return;
  }

  if (dist > 12) {
    if (!activeDrag.dragging) {
      activeDrag.dragging = true;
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
      triggerHaptic(8);
    }

    // Lift ghost, target cell & range preview cleanly above fingertip so thumb NEVER obscures the tile!
    const targetClientX = ev.clientX;
    const targetClientY = ev.clientY - TOUCH_DRAG_OFFSET_Y;

    elDragGhost.style.left = `${targetClientX}px`;
    elDragGhost.style.top = `${targetClientY}px`;

    const pos = clientToStage(targetClientX, targetClientY);
    if (pos) {
      activeDrag.movedToCanvas = true;
      activeDrag.lastStageX = pos.x;
      activeDrag.lastStageY = pos.y;
      game.selection =
        activeDrag.kind === 'building'
          ? { kind: 'building', id: activeDrag.id as BuildingId }
          : { kind: 'hero', id: activeDrag.id as HeroId };
      const world = stageToWorld(pos);
      game.hoverWorldPos = world;
      game.hoverCell = game.worldToCell(world.x, world.y);
      const hoverTile = game.hoverCell ? game.tiles[game.hoverCell.row]?.[game.hoverCell.col] : undefined;
      if (hoverTile && hoverTile.playable === false) {
        elDragGhostLabel.textContent = formatMobileVoidHint(hoverTile.voidKind, true);
        elDragGhost.classList.add('void-blocked');
      } else {
        elDragGhostLabel.textContent =
          activeDrag.kind === 'building'
            ? getBuildingText(activeDrag.id as BuildingId).name
            : getHeroText(activeDrag.id as HeroId).name;
        elDragGhost.classList.remove('void-blocked');
      }
      pauseAutoFollow(AUTO_FOLLOW_PAUSE_SEC);
    } else {
      activeDrag.lastStageX = null;
      activeDrag.lastStageY = null;
      game.hoverWorldPos = null;
      game.hoverCell = null;
      elDragGhost.classList.remove('void-blocked');
    }
  }
});

window.addEventListener('pointerup', (ev) => {
  if (!activeDrag || ev.pointerId !== activeDrag.pointerId) return;
  const drag = activeDrag;
  activeDrag = null;
  elDragGhost.classList.add('hidden');
  elDragGhost.classList.remove('void-blocked');

  if (drag.movedToCanvas) {
    const targetClientX = ev.clientX;
    const targetClientY = ev.clientY - TOUCH_DRAG_OFFSET_Y;
    const pos = clientToStage(targetClientX, targetClientY);
    if (pos) {
      const world = stageToWorld(pos);
      const cell = game.worldToCell(world.x, world.y);
      if (cell && game.placeOnTile(cell.row, cell.col)) {
        triggerHaptic(12);
      }
    }
    game.hoverWorldPos = null;
    game.hoverCell = null;
  }
});

window.addEventListener('pointercancel', () => {
  activeDrag = null;
  game.hoverWorldPos = null;
  game.hoverCell = null;
  elDragGhost.classList.add('hidden');
  elDragGhost.classList.remove('void-blocked');
});

// ==================== Battlefield 2D Touch Pan + Two-Finger Pinch Zoom (82%~145% / 100%~145%) + Swipe-to-Sweep ====================
const activeCanvasPointers = new Map<number, { clientX: number; clientY: number }>();

let pinchState: {
  prevDist: number;
  prevMidX: number;
  prevMidY: number;
} | null = null;
let pinchSuppressUntil = 0;

let panState: {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  lastClientX: number;
  lastClientY: number;
  lastWorldX: number;
  lastWorldY: number;
  moved: boolean;
  sweptAny: boolean;
} | null = null;

function clientToStageClamped(clientX: number, clientY: number): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) {
    return { x: VIEW_W / 2, y: STAGE_H / 2 };
  }
  const x = Math.max(0, Math.min(VIEW_W, ((clientX - rect.left) / rect.width) * VIEW_W));
  const y = Math.max(0, Math.min(STAGE_H, ((clientY - rect.top) / rect.height) * STAGE_H));
  return { x, y };
}

function getTwoPointerMetrics(): { dist: number; midX: number; midY: number } | null {
  if (activeCanvasPointers.size < 2) return null;
  const iter = activeCanvasPointers.values();
  const a = iter.next().value;
  const b = iter.next().value;
  if (!a || !b) return null;
  return {
    dist: Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY),
    midX: (a.clientX + b.clientX) * 0.5,
    midY: (a.clientY + b.clientY) * 0.5
  };
}

// Double-tap on hero instant stance toggle
let lastTapTime = 0;
let lastTapX = 0;
let lastTapY = 0;

function sweepAlongSegment(x0: number, y0: number, x1: number, y1: number): boolean {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.min(5, Math.ceil(dist / 36)));
  let collected = false;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const sx = x0 + (x1 - x0) * t;
    const sy = y0 + (y1 - y0) * t;
    if (game.sweepCollectAt(sx, sy, SWIPE_SWEEP_RADIUS)) {
      collected = true;
    }
  }
  return collected;
}

canvas.addEventListener('pointerdown', (ev) => {
  if (ev.button === 2) return;
  if (document.activeElement instanceof HTMLButtonElement) {
    document.activeElement.blur();
  }
  sound.unlock();
  const pos = clientToStage(ev.clientX, ev.clientY);
  if (!pos) return;
  const world = stageToWorld(pos);
  game.hoverWorldPos = world;
  game.hoverCell = game.worldToCell(world.x, world.y);

  // Track pointer for smooth two-finger pinch-to-zoom (0.22x..4.00x)
  activeCanvasPointers.set(ev.pointerId, { clientX: ev.clientX, clientY: ev.clientY });
  try {
    canvas.setPointerCapture(ev.pointerId);
  } catch {
    // Ignore synthetic events
  }

  if (activeCanvasPointers.size >= 2) {
    panState = null;
    if (activeDrag) {
      activeDrag = null;
      elDragGhost.classList.add('hidden');
      elDragGhost.classList.remove('void-blocked');
    }
    const m = getTwoPointerMetrics();
    if (m) {
      pinchState = { prevDist: Math.max(12, m.dist), prevMidX: m.midX, prevMidY: m.midY };
      pinchSuppressUntil = performance.now() + 220;
      pauseAutoFollow(AUTO_FOLLOW_PAUSE_SEC);
    }
    return;
  }

  if (performance.now() < pinchSuppressUntil) {
    return;
  }

  // Immediate attack-move / placement / commander skill aim / hero reposition / rally banner plant on single tap
  if (game.attackMoveArmed) {
    activeCanvasPointers.delete(ev.pointerId);
    const res = game.issueArmyTargetOrder(world.x, world.y);
    if (res.count > 0) {
      triggerHaptic(14);
    }
    pauseAutoFollow(AUTO_FOLLOW_PAUSE_SEC);
    return;
  }

  if (
    game.selection ||
    game.activeCommanderSkill ||
    game.repositionHeroUid !== null ||
    game.rallyPlacementClass !== null
  ) {
    const wasRally = game.rallyPlacementClass !== null;
    activeCanvasPointers.delete(ev.pointerId);
    const handled = game.handleCanvasClick(world.x, world.y);
    if (wasRally && handled) {
      triggerHaptic(14);
    }
    pauseAutoFollow(AUTO_FOLLOW_PAUSE_SEC);
    return;
  }

  panState = {
    pointerId: ev.pointerId,
    startClientX: ev.clientX,
    startClientY: ev.clientY,
    lastClientX: ev.clientX,
    lastClientY: ev.clientY,
    lastWorldX: world.x,
    lastWorldY: world.y,
    moved: false,
    sweptAny: false
  };
});

canvas.addEventListener('pointermove', (ev) => {
  if (activeCanvasPointers.has(ev.pointerId)) {
    activeCanvasPointers.set(ev.pointerId, { clientX: ev.clientX, clientY: ev.clientY });
  }

  // Two-finger midpoint-anchored pinch zoom + 2D pan (suppresses single-finger pan/tap!)
  if (activeCanvasPointers.size >= 2) {
    panState = null;
    const m = getTwoPointerMetrics();
    if (m) {
      if (!pinchState) {
        pinchState = { prevDist: Math.max(12, m.dist), prevMidX: m.midX, prevMidY: m.midY };
      } else {
        const curDist = Math.max(12, m.dist);
        const scaleRatio = Math.max(0.75, Math.min(1.35, curDist / Math.max(12, pinchState.prevDist)));
        const stageMid = clientToStageClamped(m.midX, m.midY);
        if (Math.abs(scaleRatio - 1) > 0.003) {
          game.zoomCameraBy(scaleRatio, stageMid.x, stageMid.y, true);
        }
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const z = Math.max(game.minZoom, game.cameraZoom);
          const midDx = m.midX - pinchState.prevMidX;
          const midDy = m.midY - pinchState.prevMidY;
          if (Math.abs(midDx) > 0.5 || Math.abs(midDy) > 0.5) {
            const dxWorld = -(midDx / rect.width) * (VIEW_W / z);
            const dyWorld = -(midDy / rect.height) * (STAGE_H / z);
            game.panCamera(dxWorld, true, dyWorld);
          }
        }
        pinchState = { prevDist: curDist, prevMidX: m.midX, prevMidY: m.midY };
        pinchSuppressUntil = performance.now() + 200;
        pauseAutoFollow(AUTO_FOLLOW_PAUSE_SEC);
      }
    }
    return;
  }

  const pos = clientToStage(ev.clientX, ev.clientY);
  let world: { x: number; y: number } | null = null;
  if (pos) {
    world = stageToWorld(pos);
    game.hoverWorldPos = world;
    game.hoverCell = game.worldToCell(world.x, world.y);
  } else if (!activeDrag) {
    game.hoverWorldPos = null;
    game.hoverCell = null;
  }

  if (panState && panState.pointerId === ev.pointerId) {
    const totalDx = ev.clientX - panState.startClientX;
    const totalDy = ev.clientY - panState.startClientY;
    const moveDist = Math.hypot(totalDx, totalDy);

    if (!panState.moved && moveDist > 10) {
      panState.moved = true;
    }

    // Swipe-to-Sweep Grain Orbs & Supply Crates along touch path (75px radius + juicy burst + haptics!)
    if (world && moveDist > 6) {
      if (sweepAlongSegment(panState.lastWorldX, panState.lastWorldY, world.x, world.y)) {
        panState.sweptAny = true;
        game.vfx.burst(world.x, world.y, '#ffe98a', 5, 65, 2.8, 25);
        game.vfx.addWave(world.x, world.y, 42, '#ffe066', 0.24);
        triggerHaptic(12);
      }
      panState.lastWorldX = world.x;
      panState.lastWorldY = world.y;
    }

    // Smooth zoom-aware 2D pan across battlefield (pauses Smart Auto-Follow for 5s!)
    if (panState.moved) {
      const rect = canvas.getBoundingClientRect();
      const stepDx = ev.clientX - panState.lastClientX;
      const stepDy = ev.clientY - panState.lastClientY;
      const z = Math.max(game.minZoom, game.cameraZoom);
      const dxWorld = -(stepDx / Math.max(1, rect.width)) * (VIEW_W / z);
      const dyWorld = -(stepDy / Math.max(1, rect.height)) * (STAGE_H / z);
      game.panCamera(dxWorld, true, dyWorld);
      pauseAutoFollow(AUTO_FOLLOW_PAUSE_SEC);
      // Update world anchor after camera shift for accurate next sweep segment
      if (pos) {
        const updatedWorld = stageToWorld(pos);
        panState.lastWorldX = updatedWorld.x;
        panState.lastWorldY = updatedWorld.y;
      }
    }
    panState.lastClientX = ev.clientX;
    panState.lastClientY = ev.clientY;
  }
});

canvas.addEventListener('pointerup', (ev) => {
  activeCanvasPointers.delete(ev.pointerId);
  try {
    canvas.releasePointerCapture(ev.pointerId);
  } catch {
    // Ignore
  }

  if (pinchState) {
    pinchSuppressUntil = performance.now() + 200;
    if (activeCanvasPointers.size < 2) {
      pinchState = null;
      pauseAutoFollow(AUTO_FOLLOW_PAUSE_SEC);
    }
    panState = null;
    return;
  }

  if (performance.now() < pinchSuppressUntil) {
    panState = null;
    return;
  }

  if (!panState || panState.pointerId !== ev.pointerId) return;
  const { moved: wasMoved, sweptAny } = panState;
  panState = null;

  if (wasMoved || sweptAny) {
    if (wasMoved) pauseAutoFollow(AUTO_FOLLOW_PAUSE_SEC);
    return;
  }

  const pos = clientToStage(ev.clientX, ev.clientY);
  if (!pos) return;
  const world = stageToWorld(pos);

  // Double-tap shortcuts: ready Hero -> cast ultimate (else toggle stance); Building -> quick upgrade!
  const now = performance.now();
  const isDoubleTap =
    !game.selection &&
    !game.activeCommanderSkill &&
    game.repositionHeroUid === null &&
    game.rallyPlacementClass === null &&
    !game.attackMoveArmed &&
    now - lastTapTime < 340 &&
    Math.hypot(world.x - lastTapX, world.y - lastTapY) < 42;
  lastTapTime = now;
  lastTapX = world.x;
  lastTapY = world.y;

  if (isDoubleTap) {
    let hitHero = null;
    let bestHeroDist = 44;
    for (const h of game.heroes) {
      const d = Math.hypot(h.x - world.x, h.y - world.y);
      if (d < bestHeroDist) {
        bestHeroDist = d;
        hitHero = h;
      }
    }
    if (hitHero) {
      lastTapTime = 0;
      if (hitHero.rage >= 100 && game.triggerHeroSkill(hitHero.uid)) {
        triggerHaptic(18);
      } else if (game.toggleHeroStanceAtPoint(world.x, world.y)) {
        triggerHaptic(10);
      }
      return;
    }

    const tapCell = game.worldToCell(world.x, world.y);
    const hitBld = game.buildings.find(
      (b) =>
        (tapCell && b.row === tapCell.row && b.col === tapCell.col) ||
        Math.hypot(b.x - world.x, b.y - world.y) <= 44
    );
    if (hitBld) {
      lastTapTime = 0;
      const upgraded = game.upgradeBuilding(hitBld.uid);
      triggerHaptic(upgraded ? 14 : 6);
      return;
    }
  }

  // v3.5 All-Mode RTS: 1-tap friendly soldier selects nearby same-type squad effortlessly on mobile!
  if (
    !game.selection &&
    !game.activeCommanderSkill &&
    game.repositionHeroUid === null &&
    game.rallyPlacementClass === null &&
    !game.attackMoveArmed
  ) {
    const tappedAlly = game.getAllyAtWorld(world.x, world.y);
    if (tappedAlly) {
      const closerHero = game.heroes.some(
        (h) =>
          Math.hypot(h.x - world.x, h.y - world.y) <
          Math.hypot(tappedAlly.x - world.x, tappedAlly.y - world.y)
      );
      if (!closerHero) {
        game.selectSingleAlly(tappedAlly.uid, true);
        triggerHaptic(10);
        pauseAutoFollow(AUTO_FOLLOW_PAUSE_SEC);
        return;
      }
    }
  }

  const handled = game.handleCanvasClick(world.x, world.y);
  if (!handled) {
    const z = Math.max(game.minZoom, game.cameraZoom);
    const stepX = 320 / z;
    const stepY = 240 / z;
    let panned = false;
    if (pos.x <= 42 && game.cameraX > 12) {
      game.panCamera(-stepX, false, 0);
      panned = true;
    } else if (pos.x >= VIEW_W - 42 && game.cameraX < game.maxCameraX - 12) {
      game.panCamera(stepX, false, 0);
      panned = true;
    }
    if (game.maxCameraY > 12) {
      if (pos.y <= 38 && game.cameraY > 12) {
        game.panCamera(0, false, -stepY);
        panned = true;
      } else if (pos.y >= STAGE_H - 38 && game.cameraY < game.maxCameraY - 12) {
        game.panCamera(0, false, stepY);
        panned = true;
      }
    }
    if (panned) {
      pauseAutoFollow(AUTO_FOLLOW_PAUSE_SEC);
      sound.playClick();
    } else if (game.outcome === 'playing') {
      const tapCell = game.worldToCell(world.x, world.y);
      const tapTile = tapCell ? game.tiles[tapCell.row]?.[tapCell.col] : undefined;
      if (tapTile && tapTile.playable === false) {
        game.showToast(formatMobileVoidHint(tapTile.voidKind, false), 1.9);
        triggerHaptic(6);
        sound.playClick();
      }
    }
  }
});

canvas.addEventListener('pointercancel', (ev) => {
  activeCanvasPointers.delete(ev.pointerId);
  if (activeCanvasPointers.size < 2) pinchState = null;
  if (panState && panState.pointerId === ev.pointerId) {
    panState = null;
  }
});

canvas.addEventListener(
  'wheel',
  (ev) => {
    if (hud.isTitleVisible()) return;
    ev.preventDefault();
    const pos = clientToStageClamped(ev.clientX, ev.clientY);
    const factor = ev.deltaY < 0 ? 1.14 : 1 / 1.14;
    game.zoomBy(factor, pos.x, pos.y);
    pauseAutoFollow(AUTO_FOLLOW_PAUSE_SEC);
  },
  { passive: false }
);

canvas.addEventListener('contextmenu', (ev) => {
  ev.preventDefault();
  if (
    game.selection ||
    game.activeCommanderSkill ||
    game.repositionHeroUid !== null ||
    game.rallyPlacementClass !== null ||
    game.attackMoveArmed
  ) {
    game.cancelTargeting();
    sound.playClick();
  }
});

// Optional tablet/external keyboard shortcuts for v3.4/v4.1 unified & per-class army selection + modal Esc/?
window.addEventListener('keydown', (ev) => {
  const target = ev.target as HTMLElement | null;
  if (
    target &&
    (target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.tagName === 'SELECT' ||
      target.isContentEditable)
  ) {
    return;
  }
  if (ev.key === '?' || (ev.shiftKey && ev.code === 'Slash')) {
    ev.preventDefault();
    hud.toggleCodex();
    return;
  }
  if (ev.key === 'Escape') {
    if (hud.closeTopModal()) {
      ev.preventDefault();
      return;
    }
    if (!hud.isTitleVisible() && game.outcome === 'playing') {
      const hadActive = Boolean(
        game.selection ||
          game.activeCommanderSkill ||
          game.repositionHeroUid !== null ||
          game.rallyPlacementClass !== null ||
          game.attackMoveArmed ||
          game.inspect
      );
      if (hadActive) {
        ev.preventDefault();
        game.cancelTargeting();
        game.inspect = null;
        sound.sfxUiClick();
        return;
      }
    }
    return;
  }
  if (hud.isTitleVisible() || game.systemPaused || game.outcome !== 'playing') return;
  if (ev.key === 'Enter' && game.deploymentHoldActive) {
    ev.preventDefault();
    game.releaseDeploymentHold();
    return;
  }
  if (ev.key === ' ') {
    ev.preventDefault();
    if (game.deploymentHoldActive) {
      game.releaseDeploymentHold();
    } else {
      game.paused = !game.paused;
      sound.sfxUiClick();
    }
    return;
  }
  if (ev.key === 'Backspace') {
    ev.preventDefault();
    if (game.getUndoBuildInfo()) {
      game.undoLastBuild();
      triggerHaptic(10);
    }
    return;
  }
  if (ev.code === 'Backquote' || ev.key === '`') {
    ev.preventDefault();
    game.castSmartUltimate();
    triggerHaptic(14);
    return;
  }
  if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && ev.key.toLowerCase() === 'a') {
    ev.preventDefault();
    const count = game.selectAllFieldArmy();
    game.inspect = null;
    if (count > 0) {
      game.armAttackMove();
    }
    return;
  }
  if (ev.altKey && !ev.ctrlKey && !ev.metaKey) {
    const classByDigit: Record<string, 'cavalry' | 'infantry' | 'ranged' | 'heroes' | 'flying'> = {
      Digit1: 'cavalry',
      Digit2: 'infantry',
      Digit3: 'ranged',
      Digit4: 'heroes',
      Digit5: 'flying'
    };
    const cls = classByDigit[ev.code];
    if (cls) {
      ev.preventDefault();
      const count = game.selectArmyByClass(cls, { focusCamera: true });
      game.inspect = null;
      if (count > 0) {
        game.armAttackMove();
      }
    }
  }
});

// Auto-pause & audio suspend when phone locks or app moves to background
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (!hud.isTitleVisible() && game.outcome === 'playing') {
      game.paused = true;
    }
    sound.suspend();
  } else {
    sound.resumeIfUnlocked();
  }
});

window.addEventListener('resize', resizeCanvas);
window.addEventListener('orientationchange', () => {
  resizeCanvas();
  window.setTimeout(resizeCanvas, 220);
});
resizeCanvas();

// ==================== Mobile 60fps Game Loop ====================
let lastTs = performance.now();
const elFpsHud = document.getElementById('fps-hud');
let fpsFrames = 0;
let fpsAccumMs = 0;

function loop(ts: number): void {
  const frameMs = Math.max(1, ts - lastTs);
  const dt = Math.min(0.05, Math.max(0.001, frameMs / 1000));
  lastTs = ts;

  if (elFpsHud) {
    const showFps = game.displaySettings.showFps && !hud.isTitleVisible();
    elFpsHud.classList.toggle('hidden', !showFps);
    if (showFps) {
      fpsFrames += 1;
      fpsAccumMs += frameMs;
      if (fpsAccumMs >= 350) {
        const fps = Math.round((fpsFrames * 1000) / Math.max(1, fpsAccumMs));
        elFpsHud.textContent = `${fps} FPS`;
        fpsFrames = 0;
        fpsAccumMs = 0;
      }
    } else {
      fpsFrames = 0;
      fpsAccumMs = 0;
    }
  }

  try {
    // Edge auto-pan while finger-dragging a card near left/right/top/bottom edge of stage (zoom-aware 2D!)
    if (activeDrag?.dragging && activeDrag.lastStageX !== null && activeDrag.lastStageY !== null) {
      const z = Math.max(game.minZoom, game.cameraZoom);
      let dx = 0;
      let dy = 0;
      if (activeDrag.lastStageX < 84) dx = (-520 / z) * dt;
      else if (activeDrag.lastStageX > VIEW_W - 84) dx = (520 / z) * dt;
      if (game.maxCameraY > 8) {
        if (activeDrag.lastStageY < 62) dy = (-420 / z) * dt;
        else if (activeDrag.lastStageY > STAGE_H - 62) dy = (420 / z) * dt;
      }
      if (dx !== 0 || dy !== 0) {
        game.panCamera(dx, false, dy);
        pauseAutoFollow(AUTO_FOLLOW_PAUSE_SEC);
        const w = stageToWorld({ x: activeDrag.lastStageX, y: activeDrag.lastStageY });
        game.hoverCell = game.worldToCell(w.x, w.y);
      }
    }

    // Smart Frontline Auto-Follow Camera (auto-pauses in overview, manual zoom, or active RTS army command!)
    const isManualZoom = game.isOverviewZoom() || Math.abs(game.targetZoom - 1.0) > 0.08;
    if (!hud.isTitleVisible()) {
      if (autoFollowPauseTimer > 0) {
        autoFollowPauseTimer = Math.max(0, autoFollowPauseTimer - dt);
        hud.setAutoFollowPausedSec(autoFollowPauseTimer);
      } else if (
        hud.prefs.autoFollow &&
        !isManualZoom &&
        !game.paused &&
        !game.systemPaused &&
        game.outcome === 'playing' &&
        !activeDrag?.dragging &&
        !panState &&
        !pinchState &&
        !game.selection &&
        !game.activeCommanderSkill &&
        game.repositionHeroUid === null &&
        game.rallyPlacementClass === null &&
        !game.attackMoveArmed &&
        !(game.getTotalSelectedArmyCount().total > 0) &&
        !game.inspect
      ) {
        const smooth = 1 - Math.exp(-2.6 * dt);
        if (game.isRts2DMap()) {
          const focus = game.getFrontlineWorldPos();
          const desiredCamX = Math.max(0, Math.min(game.maxCameraX, focus.x - VIEW_W / 2));
          const desiredCamY = Math.max(0, Math.min(game.maxCameraY, focus.y - STAGE_H / 2));
          const dx = desiredCamX - game.targetCameraX;
          const dy = desiredCamY - game.targetCameraY;
          if (Math.abs(dx) > 40 || Math.abs(dy) > 36) {
            game.panCamera(dx * smooth, false, dy * smooth);
          }
        } else {
          const focusWorldX = game.getFrontlineWorldX();
          const desiredCamX = Math.max(0, Math.min(game.maxCameraX, focusWorldX - VIEW_W / 2));
          const delta = desiredCamX - game.targetCameraX;
          if (Math.abs(delta) > 40) {
            game.setCameraX(game.targetCameraX + delta * smooth);
          }
        }
      }
    }

    game.update(dt);

    // In Battery Saver mode, cap active combat burst particles by ~50% to keep phones cool
    if (hud.prefs.powerSave && game.vfx.particles.length > 165) {
      game.vfx.particles.splice(0, game.vfx.particles.length - 165);
    }

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderGame(ctx, game, ts / 1000, {
      lowPower: hud.prefs.powerSave,
      speakingHeroId: sound.getSpeakingHeroId()
    });
    ctx.restore();

    minimap.render(ts / 1000);
    hud.update();
  } catch (err) {
    console.error('Mobile frame error recovered:', err);
  }
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
