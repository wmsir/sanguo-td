import './styles.css';
import { BUILDING_DEFS } from './data/buildings';
import { HERO_DEFS } from './data/heroes';
import { sound } from './engine/audio';
import { GameEngine, STAGE_H, STAGE_W } from './engine/game';
import { saveStore } from './engine/storage';
import { assets } from './render/assets';
import { renderGame } from './render/canvasRenderer';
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
const stageWrap = document.getElementById('stage-wrap') as HTMLElement;
const ctx = canvas.getContext('2d')!;
const elDragGhost = document.getElementById('drag-ghost')!;
const elDragGhostImg = document.getElementById('drag-ghost-img') as HTMLImageElement;
const elDragGhostLabel = document.getElementById('drag-ghost-label')!;

const game = new GameEngine(saveStore.data.lastCampaignId || 'hulao');
const hud = new HudManager(game);

let dpr = Math.min(window.devicePixelRatio || 1, 2);

function resizeCanvas(): void {
  const rect = stageWrap.getBoundingClientRect();
  const availW = Math.max(320, rect.width - 8);
  const availH = Math.max(180, rect.height - 8);
  const aspect = STAGE_W / STAGE_H;

  let cssW = availW;
  let cssH = cssW / aspect;
  if (cssH > availH) {
    cssH = availH;
    cssW = cssH * aspect;
  }

  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.style.width = `${Math.floor(cssW)}px`;
  canvas.style.height = `${Math.floor(cssH)}px`;
  canvas.width = Math.round(STAGE_W * dpr);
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
  const x = ((clientX - rect.left) / rect.width) * STAGE_W;
  const y = ((clientY - rect.top) / rect.height) * STAGE_H;
  return { x, y };
}

// Drag-to-place with floating portrait ghost from Bottom Command Dock onto Canvas cells
let activeDrag: {
  kind: 'building' | 'hero';
  id: BuildingId | HeroId;
  startX: number;
  startY: number;
  dragging: boolean;
  movedToCanvas: boolean;
} | null = null;

hud.onStartCardDrag = (ev, kind, id) => {
  activeDrag = { kind, id, startX: ev.clientX, startY: ev.clientY, dragging: false, movedToCanvas: false };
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
      game.selection =
        activeDrag.kind === 'building'
          ? { kind: 'building', id: activeDrag.id as BuildingId }
          : { kind: 'hero', id: activeDrag.id as HeroId };
      game.hoverCell = game.worldToCell(pos.x, pos.y);
    } else {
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
      const cell = game.worldToCell(pos.x, pos.y);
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

canvas.addEventListener('pointermove', (ev) => {
  const pos = clientToStage(ev.clientX, ev.clientY);
  game.hoverCell = pos ? game.worldToCell(pos.x, pos.y) : null;
});

canvas.addEventListener('pointerleave', () => {
  if (!activeDrag) game.hoverCell = null;
});

// Tap + Double-Tap on hero instant stance toggle
let lastTapTime = 0;
let lastTapX = 0;
let lastTapY = 0;

canvas.addEventListener('pointerdown', (ev) => {
  if (ev.button === 2) return; // handled by contextmenu
  sound.unlock();
  const pos = clientToStage(ev.clientX, ev.clientY);
  if (!pos) return;
  game.hoverCell = game.worldToCell(pos.x, pos.y);

  const now = performance.now();
  const isDoubleTap =
    !game.selection &&
    now - lastTapTime < 330 &&
    Math.hypot(pos.x - lastTapX, pos.y - lastTapY) < 38;
  lastTapTime = now;
  lastTapX = pos.x;
  lastTapY = pos.y;

  if (isDoubleTap && game.toggleHeroStanceAtPoint(pos.x, pos.y)) {
    lastTapTime = 0;
    return;
  }
  game.handleCanvasClick(pos.x, pos.y);
});

// Right-click on canvas: cancel selection OR instant-toggle hero stance!
canvas.addEventListener('contextmenu', (ev) => {
  ev.preventDefault();
  sound.unlock();
  if (game.selection) {
    game.selection = null;
    sound.playClick();
    return;
  }
  const pos = clientToStage(ev.clientX, ev.clientY);
  if (pos) {
    game.toggleHeroStanceAtPoint(pos.x, pos.y);
  }
});

// Commercial Desktop Keyboard Shortcuts
window.addEventListener('keydown', (ev) => {
  if (hud.isTitleVisible()) return;
  if (ev.key === 'Escape') {
    game.selection = null;
    game.inspect = null;
  } else if (ev.key === ' ') {
    ev.preventDefault();
    game.paused = !game.paused;
    sound.playClick();
  } else if (ev.key === 'f' || ev.key === 'F') {
    game.timeScale = game.timeScale === 1 ? 2 : 1;
    sound.playClick();
  } else if (ev.key === 'q' || ev.key === 'Q') {
    const isBld = document.getElementById('tab-buildings')!.classList.contains('active');
    hud.switchTab(isBld ? 'heroes' : 'buildings');
    sound.playClick();
  } else if (ev.key === 'g' || ev.key === 'G') {
    game.setAllHeroesStance('guard');
  } else if (ev.key === 'a' || ev.key === 'A') {
    game.setAllHeroesStance('assault');
  } else if (ev.key >= '1' && ev.key <= '8') {
    hud.selectSlotByIndex(Number(ev.key) - 1);
  }
});

// Auto-pause & audio suspend when user locks mobile screen or switches tabs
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
resizeCanvas();

let lastTs = performance.now();
function loop(ts: number): void {
  const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
  lastTs = ts;

  try {
    game.update(dt);

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderGame(ctx, game, ts / 1000);
    ctx.restore();

    hud.update();
  } catch (err) {
    console.error('Frame error recovered:', err);
  }
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
