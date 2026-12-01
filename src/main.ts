import './styles.css';
import { BUILDING_DEFS } from './data/buildings';
import { HERO_DEFS } from './data/heroes';
import { sound } from './engine/audio';
import { GameEngine, STAGE_H, VIEW_W, WORLD_W } from './engine/game';
import { saveStore } from './engine/storage';
import { assets } from './render/assets';
import { renderGame } from './render/canvasRenderer';
import { MinimapController } from './render/minimap';
import { BuildingId, HeroId } from './types';
import { HudManager } from './ui/hud';

assets.preloadAll();

// Register offline PWA Service Worker safely in production
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  });
}

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
const stageWrap = document.getElementById('stage-wrap') as HTMLElement;
const ctx = canvas.getContext('2d')!;
const elDragGhost = document.getElementById('drag-ghost')!;
const elDragGhostImg = document.getElementById('drag-ghost-img') as HTMLImageElement;
const elDragGhostLabel = document.getElementById('drag-ghost-label')!;

const game = new GameEngine(saveStore.data.lastCampaignId || 'hulao');
const hud = new HudManager(game);
const minimap = new MinimapController(minimapCanvas, game);

// Quick camera jump buttons flanking the Top Radar Minimap
document.getElementById('btn-cam-home')?.addEventListener('click', (ev) => {
  ev.stopPropagation();
  sound.unlock();
  game.setCameraX(0);
  sound.playClick();
});
document.getElementById('btn-cam-mid')?.addEventListener('click', (ev) => {
  ev.stopPropagation();
  sound.unlock();
  game.centerCameraOnWorldX(WORLD_W / 2);
  sound.playClick();
});
document.getElementById('btn-cam-enemy')?.addEventListener('click', (ev) => {
  ev.stopPropagation();
  sound.unlock();
  game.setCameraX(game.maxCameraX);
  sound.playClick();
});

let dpr = Math.min(window.devicePixelRatio || 1, 2);

function resizeCanvas(): void {
  const rect = stageWrap.getBoundingClientRect();
  const availW = Math.max(320, rect.width - 8);
  const availH = Math.max(180, rect.height - 8);
  const aspect = VIEW_W / STAGE_H;

  let cssW = availW;
  let cssH = cssW / aspect;
  if (cssH > availH) {
    cssH = availH;
    cssW = cssH * aspect;
  }

  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.style.width = `${Math.floor(cssW)}px`;
  canvas.style.height = `${Math.floor(cssH)}px`;
  canvas.width = Math.round(VIEW_W * dpr);
  canvas.height = Math.round(STAGE_H * dpr);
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

function stageToWorld(stagePos: { x: number; y: number }): { x: number; y: number } {
  return {
    x: stagePos.x + game.cameraX,
    y: stagePos.y
  };
}

// Drag-to-place with floating portrait ghost from Bottom Command Dock onto Canvas cells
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

// Canvas Drag-to-Pan state (Red-Alert direct map panning when not placing a card)
let panState: {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startCameraX: number;
  moved: boolean;
} | null = null;

// Tap + Double-Tap on hero instant stance toggle
let lastTapTime = 0;
let lastTapX = 0;
let lastTapY = 0;

canvas.addEventListener('pointerdown', (ev) => {
  if (ev.button === 2) return; // handled by contextmenu
  sound.unlock();
  const pos = clientToStage(ev.clientX, ev.clientY);
  if (!pos) return;
  const world = stageToWorld(pos);
  game.hoverWorldPos = world;
  game.hoverCell = game.worldToCell(world.x, world.y);

  // When placing a card, aiming a Commander Skill, or Repositioning a hero, tap executes immediately with zero lag!
  if (game.selection || game.activeCommanderSkill || game.repositionHeroUid !== null) {
    game.handleCanvasClick(world.x, world.y);
    return;
  }

  // Otherwise arm drag-to-pan (falls through to click/double-tap on pointerup if < 10px movement)
  panState = {
    pointerId: ev.pointerId,
    startClientX: ev.clientX,
    startClientY: ev.clientY,
    startCameraX: game.cameraX,
    moved: false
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
  } else if (!activeDrag) {
    game.hoverWorldPos = null;
    game.hoverCell = null;
  }

  if (panState && panState.pointerId === ev.pointerId) {
    const dx = ev.clientX - panState.startClientX;
    const dy = ev.clientY - panState.startClientY;
    if (!panState.moved && Math.hypot(dx, dy) > 10) {
      panState.moved = true;
      canvas.classList.add('panning');
    }
    if (panState.moved) {
      const rect = canvas.getBoundingClientRect();
      const dxWorld = -(dx / Math.max(1, rect.width)) * VIEW_W;
      game.setCameraX(panState.startCameraX + dxWorld, true);
    }
  }
});

canvas.addEventListener('pointerup', (ev) => {
  if (!panState || panState.pointerId !== ev.pointerId) return;
  const wasMoved = panState.moved;
  panState = null;
  canvas.classList.remove('panning');
  try {
    canvas.releasePointerCapture(ev.pointerId);
  } catch {
    // Ignore
  }

  if (wasMoved) return;

  const pos = clientToStage(ev.clientX, ev.clientY);
  if (!pos) return;
  const world = stageToWorld(pos);

  // Check if user tapped left/right scroll edge chevron when nothing is clicked
  const now = performance.now();
  const isDoubleTap =
    !game.selection &&
    now - lastTapTime < 330 &&
    Math.hypot(world.x - lastTapX, world.y - lastTapY) < 38;
  lastTapTime = now;
  lastTapX = world.x;
  lastTapY = world.y;

  if (isDoubleTap && game.toggleHeroStanceAtPoint(world.x, world.y)) {
    lastTapTime = 0;
    return;
  }

  const handled = game.handleCanvasClick(world.x, world.y);
  if (!handled) {
    if (pos.x <= 38 && game.cameraX > 12) {
      game.panCamera(-320);
      sound.playClick();
    } else if (pos.x >= VIEW_W - 38 && game.cameraX < game.maxCameraX - 12) {
      game.panCamera(320);
      sound.playClick();
    }
  }
});

canvas.addEventListener('pointercancel', (ev) => {
  if (panState && panState.pointerId === ev.pointerId) {
    panState = null;
    canvas.classList.remove('panning');
  }
});

canvas.addEventListener('pointerleave', () => {
  if (!activeDrag) {
    game.hoverCell = null;
    game.hoverWorldPos = null;
  }
});

// Mouse wheel / Trackpad horizontal scroll pans the Red-Alert battlefield
canvas.addEventListener(
  'wheel',
  (ev) => {
    if (hud.isTitleVisible()) return;
    ev.preventDefault();
    const delta = Math.abs(ev.deltaX) > Math.abs(ev.deltaY) ? ev.deltaX : ev.deltaY;
    game.panCamera(delta * 0.9);
  },
  { passive: false }
);

// Right-click on canvas: cancel targeting/selection OR instant-toggle hero stance!
canvas.addEventListener('contextmenu', (ev) => {
  ev.preventDefault();
  sound.unlock();
  if (game.selection || game.activeCommanderSkill || game.repositionHeroUid !== null) {
    game.cancelTargeting();
    sound.playClick();
    return;
  }
  const pos = clientToStage(ev.clientX, ev.clientY);
  if (pos) {
    const world = stageToWorld(pos);
    game.toggleHeroStanceAtPoint(world.x, world.y);
  }
});

// Continuous Camera Pan Keys (WASD / ArrowLeft / ArrowRight)
const heldPanKeys = new Set<string>();

function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
}

// Commercial Desktop Keyboard Shortcuts
window.addEventListener('keydown', (ev) => {
  if (hud.isTitleVisible() || isTypingTarget(ev.target)) return;

  if (ev.code === 'ArrowLeft' || ev.code === 'ArrowRight' || ev.code === 'KeyA' || ev.code === 'KeyD') {
    heldPanKeys.add(ev.code);
    return;
  }

  if (ev.key === 'Escape') {
    game.cancelTargeting();
    game.inspect = null;
  } else if (ev.key === ' ') {
    ev.preventDefault();
    game.paused = !game.paused;
    sound.playClick();
  } else if (ev.key === 'f' || ev.key === 'F') {
    game.cycleTimeScale();
    sound.playClick();
  } else if (ev.key === 'e' || ev.key === 'E') {
    game.armCommanderSkill('artillery');
  } else if (ev.key === 'r' || ev.key === 'R') {
    game.armCommanderSkill('reinforce');
  } else if (ev.key === 'm' || ev.key === 'M') {
    if (game.inspect?.kind === 'hero') {
      game.startRepositionHero(game.inspect.uid);
    }
  } else if (ev.key === 'q' || ev.key === 'Q') {
    hud.cycleDockTab();
    sound.playClick();
  } else if (ev.key === 'g' || ev.key === 'G' || ev.key === 'z' || ev.key === 'Z') {
    game.setAllHeroesStance('guard');
  } else if (ev.key === 'x' || ev.key === 'X') {
    game.setAllHeroesStance('assault');
  } else if (ev.key === 'h' || ev.key === 'H') {
    game.setCameraX(0);
    sound.playClick();
  } else if (ev.key === 'j' || ev.key === 'J') {
    game.centerCameraOnWorldX(WORLD_W / 2);
    sound.playClick();
  } else if (ev.key === 'k' || ev.key === 'K') {
    game.setCameraX(game.maxCameraX);
    sound.playClick();
  } else if (ev.key >= '1' && ev.key <= '9') {
    hud.selectSlotByIndex(Number(ev.key) - 1);
  }
});

window.addEventListener('keyup', (ev) => {
  heldPanKeys.delete(ev.code);
});

window.addEventListener('blur', () => {
  heldPanKeys.clear();
});

// Auto-pause & audio suspend when user locks mobile screen or switches tabs
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    heldPanKeys.clear();
    if (!hud.isTitleVisible() && game.outcome === 'playing') {
      game.paused = true;
    }
    sound.suspend();
  } else {
    sound.resumeIfUnlocked();
  }
});

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

let lastTs = performance.now();
function loop(ts: number): void {
  const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
  lastTs = ts;

  try {
    // Smooth keyboard camera panning (works even while paused!)
    if (!hud.isTitleVisible()) {
      const panLeft = heldPanKeys.has('ArrowLeft') || heldPanKeys.has('KeyA');
      const panRight = heldPanKeys.has('ArrowRight') || heldPanKeys.has('KeyD');
      if (panLeft && !panRight) {
        game.panCamera(-780 * dt);
      } else if (panRight && !panLeft) {
        game.panCamera(780 * dt);
      }
    }

    // Edge auto-pan when dragging a card near left/right edge of the stage
    if (activeDrag?.dragging && activeDrag.lastStageX !== null && activeDrag.lastStageY !== null) {
      if (activeDrag.lastStageX < 92) {
        game.panCamera(-540 * dt);
        game.hoverCell = game.worldToCell(activeDrag.lastStageX + game.cameraX, activeDrag.lastStageY);
      } else if (activeDrag.lastStageX > VIEW_W - 92) {
        game.panCamera(540 * dt);
        game.hoverCell = game.worldToCell(activeDrag.lastStageX + game.cameraX, activeDrag.lastStageY);
      }
    }

    // Keep cursor crisp (crosshair while placing/aiming/repositioning, grab otherwise)
    canvas.classList.toggle(
      'placing',
      game.selection !== null || game.activeCommanderSkill !== null || game.repositionHeroUid !== null
    );

    game.update(dt);

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderGame(ctx, game, ts / 1000);
    ctx.restore();

    minimap.render(ts / 1000);
    hud.update();
  } catch (err) {
    console.error('Frame error recovered:', err);
  }
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
