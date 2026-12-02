import './styles.css';
import { BUILDING_DEFS } from '../data/buildings';
import { HERO_DEFS } from '../data/heroes';
import { sound } from '../engine/audio';
import { GameEngine, STAGE_H, VIEW_W } from '../engine/game';
import { saveStore } from '../engine/storage';
import { fwptAuth } from '../net/fwptAuth';
import { assets } from '../render/assets';
import { renderGame } from '../render/canvasRenderer';
import { MinimapController } from '../render/minimap';
import { BuildingId, HeroId } from '../types';
import { MobileHudManager } from './hud';

assets.preloadAll();

// Register offline PWA Service Worker safely in production
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  });
}

const TOUCH_DRAG_OFFSET_Y = 54; // Lifts drag ghost & target tile 54px above fingertip!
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
    game.centerCameraOnWorldX(game.getFrontlineWorldX());
  }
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

// Mobile Performance & Battery Optimization: Cap canvas DPR at <= 1.75 (<= 1.35 in Power Save)
let dpr = 1;

function getMobileDpr(): number {
  const cap = hud.prefs.powerSave ? 1.35 : 1.75;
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
          ? BUILDING_DEFS[activeDrag.id as BuildingId].name
          : HERO_DEFS[activeDrag.id as HeroId].name;
      elDragGhost.classList.remove('hidden');
      triggerHaptic(8);
    }

    // Lift ghost & target cell 54px above fingertip so thumb NEVER obscures the tile!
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
      game.hoverCell = game.worldToCell(world.x, world.y);
      pauseAutoFollow(AUTO_FOLLOW_PAUSE_SEC);
    } else {
      activeDrag.lastStageX = null;
      activeDrag.lastStageY = null;
      game.hoverCell = null;
    }
  }
});

window.addEventListener('pointerup', (ev) => {
  if (!activeDrag || ev.pointerId !== activeDrag.pointerId) return;
  const drag = activeDrag;
  activeDrag = null;
  elDragGhost.classList.add('hidden');

  if (drag.movedToCanvas) {
    const targetClientX = ev.clientX;
    const targetClientY = ev.clientY - TOUCH_DRAG_OFFSET_Y;
    const pos = clientToStage(targetClientX, targetClientY);
    if (pos) {
      const world = stageToWorld(pos);
      const cell = game.worldToCell(world.x, world.y);
      if (cell) {
        game.placeOnTile(cell.row, cell.col);
      }
    }
    game.hoverCell = null;
  }
});

window.addEventListener('pointercancel', () => {
  activeDrag = null;
  elDragGhost.classList.add('hidden');
});

// ==================== Battlefield Touch Pan + Swipe-to-Sweep Grain & Crates ====================
let panState: {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startCameraX: number;
  lastWorldX: number;
  lastWorldY: number;
  moved: boolean;
  sweptAny: boolean;
} | null = null;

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
  sound.unlock();
  const pos = clientToStage(ev.clientX, ev.clientY);
  if (!pos) return;
  const world = stageToWorld(pos);
  game.hoverWorldPos = world;
  game.hoverCell = game.worldToCell(world.x, world.y);

  // Immediate placement / commander skill aim / hero reposition on tap
  if (game.selection || game.activeCommanderSkill || game.repositionHeroUid !== null) {
    game.handleCanvasClick(world.x, world.y);
    pauseAutoFollow(AUTO_FOLLOW_PAUSE_SEC);
    return;
  }

  panState = {
    pointerId: ev.pointerId,
    startClientX: ev.clientX,
    startClientY: ev.clientY,
    startCameraX: game.cameraX,
    lastWorldX: world.x,
    lastWorldY: world.y,
    moved: false,
    sweptAny: false
  };
  try {
    canvas.setPointerCapture(ev.pointerId);
  } catch {
    // Ignore synthetic events
  }
});

canvas.addEventListener('pointermove', (ev) => {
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
    const dx = ev.clientX - panState.startClientX;
    const dy = ev.clientY - panState.startClientY;
    const moveDist = Math.hypot(dx, dy);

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

    // Smooth horizontal pan across battlefield (pauses Smart Auto-Follow for 5s!)
    if (panState.moved) {
      const rect = canvas.getBoundingClientRect();
      const dxWorld = -(dx / Math.max(1, rect.width)) * VIEW_W;
      game.setCameraX(panState.startCameraX + dxWorld, true);
      pauseAutoFollow(AUTO_FOLLOW_PAUSE_SEC);
      // Update world anchor after camera shift for accurate next sweep segment
      if (pos) {
        const updatedWorld = stageToWorld(pos);
        panState.lastWorldX = updatedWorld.x;
        panState.lastWorldY = updatedWorld.y;
      }
    }
  }
});

canvas.addEventListener('pointerup', (ev) => {
  if (!panState || panState.pointerId !== ev.pointerId) return;
  const { moved: wasMoved, sweptAny } = panState;
  panState = null;
  try {
    canvas.releasePointerCapture(ev.pointerId);
  } catch {
    // Ignore
  }

  if (wasMoved || sweptAny) {
    if (wasMoved) pauseAutoFollow(AUTO_FOLLOW_PAUSE_SEC);
    return;
  }

  const pos = clientToStage(ev.clientX, ev.clientY);
  if (!pos) return;
  const world = stageToWorld(pos);

  // Double-tap on hero instant stance toggle!
  const now = performance.now();
  const isDoubleTap =
    !game.selection &&
    now - lastTapTime < 340 &&
    Math.hypot(world.x - lastTapX, world.y - lastTapY) < 42;
  lastTapTime = now;
  lastTapX = world.x;
  lastTapY = world.y;

  if (isDoubleTap && game.toggleHeroStanceAtPoint(world.x, world.y)) {
    lastTapTime = 0;
    return;
  }

  const handled = game.handleCanvasClick(world.x, world.y);
  if (!handled) {
    if (pos.x <= 42 && game.cameraX > 12) {
      game.panCamera(-320);
      pauseAutoFollow(AUTO_FOLLOW_PAUSE_SEC);
      sound.playClick();
    } else if (pos.x >= VIEW_W - 42 && game.cameraX < game.maxCameraX - 12) {
      game.panCamera(320);
      pauseAutoFollow(AUTO_FOLLOW_PAUSE_SEC);
      sound.playClick();
    }
  }
});

canvas.addEventListener('pointercancel', (ev) => {
  if (panState && panState.pointerId === ev.pointerId) {
    panState = null;
  }
});

canvas.addEventListener('contextmenu', (ev) => {
  ev.preventDefault();
  if (game.selection || game.activeCommanderSkill || game.repositionHeroUid !== null) {
    game.cancelTargeting();
    sound.playClick();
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

function loop(ts: number): void {
  const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
  lastTs = ts;

  try {
    // Edge auto-pan while finger-dragging a card near left/right edge of stage
    if (activeDrag?.dragging && activeDrag.lastStageX !== null && activeDrag.lastStageY !== null) {
      if (activeDrag.lastStageX < 84) {
        game.panCamera(-520 * dt);
        pauseAutoFollow(AUTO_FOLLOW_PAUSE_SEC);
        game.hoverCell = game.worldToCell(activeDrag.lastStageX + game.cameraX, activeDrag.lastStageY);
      } else if (activeDrag.lastStageX > VIEW_W - 84) {
        game.panCamera(520 * dt);
        pauseAutoFollow(AUTO_FOLLOW_PAUSE_SEC);
        game.hoverCell = game.worldToCell(activeDrag.lastStageX + game.cameraX, activeDrag.lastStageY);
      }
    }

    // Smart Frontline Auto-Follow Camera (pauses 5s after manual pan, then smoothly resumes!)
    if (!hud.isTitleVisible()) {
      if (autoFollowPauseTimer > 0) {
        autoFollowPauseTimer = Math.max(0, autoFollowPauseTimer - dt);
        hud.setAutoFollowPausedSec(autoFollowPauseTimer);
      } else if (
        hud.prefs.autoFollow &&
        !game.paused &&
        !game.systemPaused &&
        game.outcome === 'playing' &&
        !activeDrag?.dragging &&
        !panState &&
        !game.selection &&
        !game.activeCommanderSkill &&
        game.repositionHeroUid === null &&
        !game.inspect
      ) {
        const focusWorldX = game.getFrontlineWorldX();
        const desiredCamX = Math.max(0, Math.min(game.maxCameraX, focusWorldX - VIEW_W / 2));
        const delta = desiredCamX - game.targetCameraX;
        if (Math.abs(delta) > 40) {
          const smooth = 1 - Math.exp(-2.6 * dt);
          game.setCameraX(game.targetCameraX + delta * smooth);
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
    renderGame(ctx, game, ts / 1000, { lowPower: hud.prefs.powerSave });
    ctx.restore();

    minimap.render(ts / 1000);
    hud.update();
  } catch (err) {
    console.error('Mobile frame error recovered:', err);
  }
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
