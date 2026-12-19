import { BUILDING_DEFS, BUILDING_LIST, DIFFICULTY_LIST, DifficultyMode } from '../data/buildings';
import { CAMPAIGNS, MAIN_STORY_CAMPAIGN_IDS } from '../data/campaigns';
import { ENDGAME_CHALLENGES } from '../data/endgameChallenges';
import { HERO_DEFS } from '../data/heroes';
import { sound } from '../engine/audio';
import { GameEngine, STAGE_H, VIEW_W } from '../engine/game';
import { saveStore } from '../engine/storage';
import { BattleHudSnapshot, buildBattleHudSnapshot } from '../hud/viewModel';
import { platformEnv, TouchEventLike, ViewportMetrics } from '../platform/env';
import { BannerScene, RewardedAdPlacement, wxAdManager } from '../platform/wxAdManager';
import { EndgameChallengeId, wxBridge, WxLaunchRoute } from '../platform/wxBridge';
import { AssetKey, assets } from '../render/assets';
import { renderGame } from '../render/canvasRenderer';
import type { BuildingId, CampaignDef, CampaignId, HeroId } from '../types';

type DeckTab = 'buildings' | 'heroes';
type OverlayMode = 'title' | 'none' | 'pause';

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface HitRegion {
  rect: Rect;
  id: string;
  onTap: () => void;
}

interface DeckCardRegion {
  rect: Rect;
  kind: 'building' | 'hero';
  id: BuildingId | HeroId;
  enabled: boolean;
}

interface ActivePointer {
  id: number;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  moved: boolean;
  zone: 'stage' | 'deck' | 'card_drag' | 'ui';
  cardKind?: 'building' | 'hero';
  cardId?: BuildingId | HeroId;
  dragMovedToStage?: boolean;
}

const WX_DRAG_FINGER_OFFSET_Y = 46;

const FONT_FAMILY = '"PingFang SC", "Microsoft YaHei", sans-serif';

const ELEMENT_BADGE_MAP: Record<string, { label: string; color: string }> = {
  fire: { label: '火', color: '#fb923c' },
  wind: { label: '风', color: '#38bdf8' },
  water: { label: '水', color: '#60a5fa' },
  lightning: { label: '雷', color: '#c084fc' },
  support: { label: '援', color: '#4ade80' },
  physical: { label: '武', color: '#fbbf24' }
};

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number
): void {
  const r = Math.max(0, Math.min(radius, w * 0.5, h * 0.5));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function pointInRect(x: number, y: number, r: Rect): boolean {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function fillPill(
  ctx: CanvasRenderingContext2D,
  r: Rect,
  bg: string,
  border: string,
  radius = 8
): void {
  drawRoundRect(ctx, r.x, r.y, r.w, r.h, radius);
  ctx.fillStyle = bg;
  ctx.fill();
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }
}

function drawCenteredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  font: string,
  color: string,
  maxWidth?: number
): void {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (maxWidth !== undefined) {
    ctx.fillText(text, cx, cy, maxWidth);
  } else {
    ctx.fillText(text, cx, cy);
  }
}

function drawLeftText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  cy: number,
  font: string,
  color: string,
  maxWidth?: number
): void {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  if (maxWidth !== undefined) {
    ctx.fillText(text, x, cy, maxWidth);
  } else {
    ctx.fillText(text, x, cy);
  }
}

type MainStoryCampaign = CampaignDef & { id: CampaignId };

function getMainStoryCampaigns(): MainStoryCampaign[] {
  const out: MainStoryCampaign[] = [];
  for (const id of MAIN_STORY_CAMPAIGN_IDS) {
    const found = CAMPAIGNS.find((c) => c.id === id);
    if (found) out.push({ ...found, id });
  }
  return out;
}

/**
 * Pure Canvas 2D zero-DOM portrait single-hand HUD for WeChat MiniGame (Phase 1).
 *
 * - Strictly respects `safeArea` and WeChat top-right capsule `menuButton` bounds.
 * - Renders core 5-lane defense main story (Hulao, Bowang, Changban, Chibi) with
 *   1-finger battlefield pan, tap-to-place/inspect/reposition, stance/skill/combo controls,
 *   stratagem picker, deployment-hold banner, pause modal, and star breakdown settlement.
 */
export class WxCanvasHud {
  private readonly game: GameEngine;
  private metrics: ViewportMetrics;

  private width = 390;
  private height = 844;
  private dpr = 2;

  private overlay: OverlayMode = 'title';
  private deckTab: DeckTab = 'buildings';
  private deckScrollX = 0;
  private maxDeckScrollX = 0;

  // Portrait camera pan state across the 2080px 5-lane world
  private portraitPanX = 0;
  private targetPortraitPanX = 0;
  private manualPanPauseSec = 0;

  // Cached layout geometry recomputed per viewport
  private stageRect: Rect = { x: 0, y: 112, w: 390, h: 520 };
  private deckTrayRect: Rect = { x: 0, y: 690, w: 390, h: 120 };
  private topHudBottom = 112;
  private bottomSafeInset = 12;
  private stageScale = 1;

  private hitRegions: HitRegion[] = [];
  private deckCardRegions: DeckCardRegion[] = [];
  private activePointer: ActivePointer | null = null;
  private lastStageTapMs = 0;
  private lastStageTapX = 0;
  private lastStageTapY = 0;
  private selectedTitleStageId: CampaignId = 'hulao';
  private selectedDifficulty: DifficultyMode = 'normal';
  private adPausedPrevState = false;
  private lastBannerScene: BannerScene | null = null;

  constructor(game: GameEngine) {
    this.game = game;
    this.metrics = platformEnv.getViewportMetrics();
    this.syncInitialStageSelection();
    this.updateViewportMetrics(this.metrics);
    this.game.systemPaused = true;
    this.syncBannerScene('title');
  }

  private syncBannerScene(scene: BannerScene): void {
    if (this.lastBannerScene === scene) return;
    this.lastBannerScene = scene;
    wxAdManager.setBannerScene(scene);
  }

  /** Pauses simulation & suspends audio while an IAA Rewarded Video is displayed */
  pauseForAd(): void {
    this.adPausedPrevState = this.game.paused;
    this.game.paused = true;
    sound.suspend();
  }

  /** Resumes simulation & audio after an IAA Rewarded Video closes */
  resumeAfterAd(): void {
    this.game.paused = this.adPausedPrevState;
    sound.resumeIfUnlocked();
  }

  /** Routes CPS launch / onShow query params directly into target stage or viral Endgame Challenge */
  applyLaunchRoute(route: WxLaunchRoute): boolean {
    if (route.challenge) {
      this.startEndgame(route.challenge);
      return true;
    }
    if (route.stage) {
      this.startStage(route.stage, true);
      return true;
    }
    return false;
  }

  private async triggerRewardedPlacement(placement: RewardedAdPlacement): Promise<void> {
    if (wxAdManager.isRewardedBusy()) return;
    const res = await wxAdManager.showRewardedVideo(placement);
    if (!res.completed) return;
    switch (placement) {
      case 'REVIVE':
        this.game.applyIaaRevive();
        this.overlay = 'none';
        this.syncBannerScene('battle');
        break;
      case 'SPEED_3X':
        this.game.applyIaaSpeed3xUnlock();
        break;
      case 'REFRESH_HERO':
        this.game.applyIaaSupplyRefresh();
        break;
      case 'FREE_ULTIMATE':
        this.game.applyIaaFreeUltimate();
        break;
      case 'DOUBLE_REWARD':
        this.game.applyIaaDoubleReward();
        break;
    }
  }

  startEndgame(challengeId: EndgameChallengeId): void {
    sound.unlock();
    this.game.setDifficulty(this.selectedDifficulty);
    this.game.startEndgameChallenge(challengeId, true);
    this.game.systemPaused = false;
    this.game.paused = false;
    this.overlay = 'none';
    this.deckTab = 'heroes';
    this.deckScrollX = 0;
    this.portraitPanX = 0;
    this.targetPortraitPanX = 0;
    this.manualPanPauseSec = 2.0;
    this.syncBannerScene('battle');
    sound.startBgm();
    wxBridge.trackEvent('endgame_start', { challengeId });
  }

  private syncInitialStageSelection(): void {
    const last = saveStore.data.lastCampaignId;
    if (
      (MAIN_STORY_CAMPAIGN_IDS as readonly string[]).includes(last) &&
      saveStore.isCampaignUnlocked(last as CampaignId)
    ) {
      this.selectedTitleStageId = last as CampaignId;
    } else {
      this.selectedTitleStageId = 'hulao';
    }
    this.selectedDifficulty = this.game.difficulty ?? 'normal';
  }

  updateViewportMetrics(metrics: ViewportMetrics): void {
    this.metrics = metrics;
    this.width = Math.max(320, metrics.windowWidth);
    this.height = Math.max(480, metrics.windowHeight);
    this.dpr = Math.min(2, Math.max(1, metrics.pixelRatio));

    const safeTop = Math.max(6, metrics.safeArea.top);
    const mbBottom = metrics.menuButton ? metrics.menuButton.bottom : safeTop + 34;
    const row1Bottom = Math.max(safeTop + 34, mbBottom);
    // Row 2 resource & HP bar sits directly below capsule row
    this.topHudBottom = row1Bottom + 42;

    this.bottomSafeInset = Math.max(10, this.height - metrics.safeArea.bottom);
    const bottomDeckH = Math.min(206, Math.max(176, Math.round(this.height * 0.24)));
    const stageH = Math.max(220, this.height - this.topHudBottom - bottomDeckH - this.bottomSafeInset);

    this.stageRect = {
      x: 0,
      y: this.topHudBottom,
      w: this.width,
      h: stageH
    };
    this.stageScale = this.stageRect.h / STAGE_H;

    this.deckTrayRect = {
      x: 8,
      y: this.stageRect.y + this.stageRect.h + 74,
      w: this.width - 16,
      h: Math.max(92, this.height - this.bottomSafeInset - (this.stageRect.y + this.stageRect.h + 78))
    };

    this.clampPortraitPan();
  }

  getCanvasBackingSize(): { width: number; height: number; dpr: number } {
    return {
      width: Math.round(this.width * this.dpr),
      height: Math.round(this.height * this.dpr),
      dpr: this.dpr
    };
  }

  private getVisibleWorldWidth(): number {
    return this.stageRect.w / Math.max(0.1, this.stageScale);
  }

  private getMaxPortraitPanX(): number {
    return Math.max(0, this.game.worldWidth - this.getVisibleWorldWidth());
  }

  private clampPortraitPan(): void {
    const maxPan = this.getMaxPortraitPanX();
    this.portraitPanX = Math.max(0, Math.min(maxPan, this.portraitPanX));
    this.targetPortraitPanX = Math.max(0, Math.min(maxPan, this.targetPortraitPanX));
  }

  private jumpCameraToWorldX(worldX: number): void {
    const visW = this.getVisibleWorldWidth();
    this.targetPortraitPanX = Math.max(0, Math.min(this.getMaxPortraitPanX(), worldX - visW * 0.5));
    this.manualPanPauseSec = 4.0;
  }

  private screenToWorld(sx: number, sy: number): { x: number; y: number } {
    return {
      x: (sx - this.stageRect.x) / this.stageScale + this.portraitPanX,
      y: (sy - this.stageRect.y) / this.stageScale
    };
  }

  private startStage(stageId: CampaignId, allowCpsDirect = false): void {
    if (!allowCpsDirect && !saveStore.isCampaignUnlocked(stageId)) {
      const hint = saveStore.getCampaignUnlockHint(stageId);
      this.game.showToast(hint.zh, 2.4);
      return;
    }
    sound.unlock();
    this.selectedTitleStageId = stageId;
    this.game.setDifficulty(this.selectedDifficulty);
    this.game.startCampaign(stageId, true);
    this.game.systemPaused = false;
    this.game.paused = false;
    this.overlay = 'none';
    this.deckTab = 'buildings';
    this.deckScrollX = 0;
    this.portraitPanX = 0;
    this.targetPortraitPanX = 0;
    this.manualPanPauseSec = 2.0;
    this.syncBannerScene('battle');
    sound.startBgm();
    wxBridge.trackEvent('stage_start', { stageId, difficulty: this.selectedDifficulty, cpsDirect: allowCpsDirect });
  }

  onAppBackground(): void {
    if (this.overlay === 'none' && this.game.outcome === 'playing') {
      this.game.paused = true;
      this.overlay = 'pause';
    }
  }

  onAppForeground(): void {
    // Keep pause overlay visible so player resumes deliberately after returning
  }

  update(dt: number): void {
    const clampedDt = Math.min(0.05, Math.max(0, dt));

    if (this.overlay === 'none') {
      this.game.systemPaused = false;
      this.game.update(clampedDt);
    } else {
      this.game.systemPaused = true;
    }

    // Gentle edge auto-pan when dragging a card near left/right edge of the portrait viewport
    if (this.activePointer?.zone === 'card_drag' && this.activePointer.dragMovedToStage) {
      const px = this.activePointer.lastX;
      const py = this.activePointer.lastY - WX_DRAG_FINGER_OFFSET_Y;
      const edgePx = 46;
      const edgePanSpeed = 480;
      if (px < edgePx) {
        this.targetPortraitPanX = Math.max(0, this.targetPortraitPanX - edgePanSpeed * clampedDt);
        this.manualPanPauseSec = 4.0;
        const w = this.screenToWorld(px, py);
        this.game.hoverCell = this.game.worldToCell(w.x, w.y);
      } else if (px > this.width - edgePx) {
        this.targetPortraitPanX = Math.min(this.getMaxPortraitPanX(), this.targetPortraitPanX + edgePanSpeed * clampedDt);
        this.manualPanPauseSec = 4.0;
        const w = this.screenToWorld(px, py);
        this.game.hoverCell = this.game.worldToCell(w.x, w.y);
      }
    }

    // Gentle frontline auto-follow when player isn't panning or placing
    if (this.manualPanPauseSec > 0) {
      this.manualPanPauseSec = Math.max(0, this.manualPanPauseSec - clampedDt);
    } else if (
      this.overlay === 'none' &&
      !this.game.paused &&
      this.game.outcome === 'playing' &&
      !this.game.deploymentHoldActive &&
      !this.game.selection &&
      !this.game.activeCommanderSkill &&
      this.game.repositionHeroUid === null &&
      !this.game.inspect &&
      !this.activePointer
    ) {
      const frontlineX = this.game.getFrontlineWorldX();
      const visW = this.getVisibleWorldWidth();
      const desired = Math.max(0, Math.min(this.getMaxPortraitPanX(), frontlineX - visW * 0.48));
      if (Math.abs(desired - this.targetPortraitPanX) > 48) {
        this.targetPortraitPanX += (desired - this.targetPortraitPanX) * (1 - Math.exp(-2.2 * clampedDt));
      }
    }

    const smooth = 1 - Math.exp(-12 * clampedDt);
    this.portraitPanX += (this.targetPortraitPanX - this.portraitPanX) * smooth;
    this.clampPortraitPan();
  }

  // ==================== Unified Touch Input ====================

  handleTouchStart(ev: TouchEventLike): void {
    sound.unlock();
    const pt = ev.changedTouches[0] ?? ev.touches[0];
    if (!pt) return;

    const x = pt.clientX;
    const y = pt.clientY;
    const inModal =
      this.overlay !== 'none' ||
      this.game.awaitingStratagem ||
      this.game.outcome !== 'playing';

    let zone: ActivePointer['zone'] = 'ui';
    let cardKind: 'building' | 'hero' | undefined;
    let cardId: BuildingId | HeroId | undefined;
    if (!inModal) {
      if (pointInRect(x, y, this.deckTrayRect)) {
        zone = 'deck';
        for (const card of this.deckCardRegions) {
          if (card.enabled && pointInRect(x, y, card.rect)) {
            cardKind = card.kind;
            cardId = card.id;
            break;
          }
        }
      } else if (pointInRect(x, y, this.stageRect)) {
        zone = 'stage';
      }
    }

    this.activePointer = {
      id: pt.identifier,
      startX: x,
      startY: y,
      lastX: x,
      lastY: y,
      moved: false,
      zone,
      cardKind,
      cardId,
      dragMovedToStage: false
    };
  }

  handleTouchMove(ev: TouchEventLike): void {
    const p = this.activePointer;
    if (!p) return;
    const pt =
      ev.touches.find((t) => t.identifier === p.id) ??
      ev.changedTouches.find((t) => t.identifier === p.id) ??
      ev.touches[0];
    if (!pt) return;

    const dx = pt.clientX - p.lastX;
    const dyTotal = pt.clientY - p.startY;
    const dxTotal = pt.clientX - p.startX;
    const totalDist = Math.hypot(dxTotal, dyTotal);
    if (totalDist > 10) {
      p.moved = true;
    }
    p.lastX = pt.clientX;
    p.lastY = pt.clientY;

    if (!p.moved) return;

    // Pulling a deck card UPWARD enters live fingertip-offset Drag-to-Place with real-time range & synergy preview!
    if (
      p.zone === 'deck' &&
      p.cardKind &&
      p.cardId &&
      dyTotal < -16 &&
      Math.abs(dyTotal) > Math.abs(dxTotal) * 1.1
    ) {
      p.zone = 'card_drag';
      this.game.selection =
        p.cardKind === 'building'
          ? { kind: 'building', id: p.cardId as BuildingId }
          : { kind: 'hero', id: p.cardId as HeroId };
      this.game.activeCommanderSkill = null;
      this.game.repositionHeroUid = null;
      this.game.inspect = null;
    }

    if (p.zone === 'card_drag') {
      const aimX = pt.clientX;
      const aimY = pt.clientY - WX_DRAG_FINGER_OFFSET_Y;
      if (pointInRect(aimX, aimY, this.stageRect)) {
        p.dragMovedToStage = true;
        const w = this.screenToWorld(aimX, aimY);
        this.game.hoverWorldPos = w;
        this.game.hoverCell = this.game.worldToCell(w.x, w.y);
      } else {
        this.game.hoverWorldPos = null;
        this.game.hoverCell = null;
      }
      return;
    }

    if (p.zone === 'stage') {
      const worldDelta = -dx / Math.max(0.1, this.stageScale);
      this.targetPortraitPanX = Math.max(
        0,
        Math.min(this.getMaxPortraitPanX(), this.targetPortraitPanX + worldDelta)
      );
      this.portraitPanX = this.targetPortraitPanX;
      this.manualPanPauseSec = 4.5;
      // Sweep nearby grain orbs & golden supply crates effortlessly along finger drag path!
      const w = this.screenToWorld(pt.clientX, pt.clientY);
      this.game.sweepOrbsAndCratesNear(w.x, w.y, 76);
      this.game.hoverCell = this.game.worldToCell(w.x, w.y);
      this.game.hoverWorldPos = w;
    } else if (p.zone === 'deck') {
      this.deckScrollX = Math.max(0, Math.min(this.maxDeckScrollX, this.deckScrollX - dx));
    }
  }

  private tryHandleStageDoubleTap(worldX: number, worldY: number): boolean {
    if (
      this.game.selection ||
      this.game.activeCommanderSkill ||
      this.game.repositionHeroUid !== null
    ) {
      return false;
    }
    for (const h of this.game.heroes) {
      if (h.hp > 0 && Math.hypot(h.x - worldX, h.y - worldY) <= 36) {
        if (h.rage >= 100) {
          return this.game.triggerHeroSkill(h.uid);
        }
        return this.game.toggleHeroStance(h.uid);
      }
    }
    for (const b of this.game.buildings) {
      if (b.hp > 0 && Math.hypot(b.x - worldX, b.y - worldY) <= 38) {
        return this.game.upgradeBuilding(b.uid);
      }
    }
    return false;
  }

  handleTouchEnd(ev: TouchEventLike): void {
    const p = this.activePointer;
    if (!p) return;
    const pt =
      ev.changedTouches.find((t) => t.identifier === p.id) ??
      ev.changedTouches[0];
    this.activePointer = null;
    this.game.hoverCell = null;
    this.game.hoverWorldPos = null;
    if (!pt) return;

    const x = pt.clientX;
    const y = pt.clientY;

    // Complete fingertip-offset Drag-to-Place from deck tray
    if (p.zone === 'card_drag') {
      const aimX = x;
      const aimY = y - WX_DRAG_FINGER_OFFSET_Y;
      if (p.dragMovedToStage && pointInRect(aimX, aimY, this.stageRect)) {
        const world = this.screenToWorld(aimX, aimY);
        const cell = this.game.worldToCell(world.x, world.y);
        if (cell) {
          this.game.placeOnTile(cell.row, cell.col, false);
          return;
        }
      }
      // Dropped outside battlefield -> cancel cleanly
      this.game.selection = null;
      return;
    }

    if (p.moved) return;

    // 1. Top-most interactive UI regions first (reverse draw order)
    for (let i = this.hitRegions.length - 1; i >= 0; i--) {
      const region = this.hitRegions[i];
      if (pointInRect(x, y, region.rect)) {
        region.onTap();
        return;
      }
    }

    // 2. Tap (or Double-Tap Quick Action) directly on the 5-lane battlefield viewport
    if (
      this.overlay === 'none' &&
      !this.game.awaitingStratagem &&
      this.game.outcome === 'playing' &&
      pointInRect(x, y, this.stageRect)
    ) {
      const world = this.screenToWorld(x, y);
      const nowMs = platformEnv.now();
      const isDoubleTap =
        nowMs - this.lastStageTapMs <= 340 &&
        Math.hypot(x - this.lastStageTapX, y - this.lastStageTapY) <= 34;
      this.lastStageTapMs = nowMs;
      this.lastStageTapX = x;
      this.lastStageTapY = y;
      if (isDoubleTap && this.tryHandleStageDoubleTap(world.x, world.y)) {
        this.lastStageTapMs = 0;
        return;
      }
      this.game.handleCanvasClick(world.x, world.y);
    }
  }

  handleTouchCancel(): void {
    this.activePointer = null;
    this.game.hoverCell = null;
    this.game.hoverWorldPos = null;
  }

  // ==================== Pure Canvas 2D Rendering ====================

  private pushHit(id: string, rect: Rect, onTap: () => void): void {
    this.hitRegions.push({ id, rect, onTap });
  }

  render(ctx: CanvasRenderingContext2D, timeSec: number): void {
    this.hitRegions = [];
    this.deckCardRegions = [];

    // Keep restrained Banner visibility strictly synchronized with current scene (NEVER during battle)
    const desiredScene: BannerScene =
      this.overlay === 'title'
        ? 'title'
        : this.game.outcome !== 'playing'
        ? 'result'
        : this.overlay === 'pause'
        ? 'pause'
        : 'battle';
    this.syncBannerScene(desiredScene);

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Rich dark lacquer background
    ctx.fillStyle = '#120d09';
    ctx.fillRect(0, 0, this.width, this.height);

    // 1. Render 2.5D 5-Lane Battlefield inside Portrait Viewport
    this.renderBattlefieldViewport(ctx, timeSec);

    const hudSnap = buildBattleHudSnapshot(this.game);

    // 2. Top Safe-Area HUD (strictly avoids WeChat top-right capsule)
    this.renderTopHud(ctx, hudSnap);

    // 3. Stage Quick-Jump / Deploy-Hold / Inspect / Toast Ribbons
    if (this.overlay === 'none' && this.game.outcome === 'playing' && !this.game.awaitingStratagem) {
      this.renderBattlefieldOverlays(ctx, timeSec, hudSnap);
    }

    // 4. Bottom Single-Hand Thumb Deck (strictly above home indicator)
    this.renderBottomDeck(ctx, timeSec, hudSnap);

    // 4b. Floating fingertip-offset Drag-to-Place card pill
    if (this.activePointer?.zone === 'card_drag' && this.activePointer.cardKind && this.activePointer.cardId) {
      const label =
        this.activePointer.cardKind === 'building'
          ? BUILDING_DEFS[this.activePointer.cardId as BuildingId].name
          : HERO_DEFS[this.activePointer.cardId as HeroId].name;
      const gx = Math.max(52, Math.min(this.width - 52, this.activePointer.lastX));
      const gy = Math.max(this.topHudBottom + 16, this.activePointer.lastY - WX_DRAG_FINGER_OFFSET_Y - 26);
      const pillR: Rect = { x: gx - 54, y: gy - 13, w: 108, h: 26 };
      fillPill(ctx, pillR, 'rgba(36, 24, 14, 0.94)', '#fde047', 10);
      drawCenteredText(
        ctx,
        `📍 ${label}·松手部署`,
        gx,
        gy,
        `700 10.5px ${FONT_FAMILY}`,
        '#fef08a',
        100
      );
    }

    // 5. Fullscreen Modals (Title / Stratagem / Pause / Result / Mock Ad Countdown)
    const mockAd = wxAdManager.getMockOverlay();
    if (mockAd?.active) {
      this.renderMockAdModal(ctx, mockAd);
    } else if (this.overlay === 'title') {
      this.renderTitleStageSelect(ctx, timeSec);
    } else if (this.game.awaitingStratagem) {
      this.renderStratagemModal(ctx);
    } else if (this.game.outcome !== 'playing') {
      this.renderResultModal(ctx);
    } else if (this.overlay === 'pause') {
      this.renderPauseModal(ctx);
    }

    ctx.restore();
  }

  private renderBattlefieldViewport(ctx: CanvasRenderingContext2D, timeSec: number): void {
    const r = this.stageRect;
    this.clampPortraitPan();

    // Sync engine camera to portrait pan window (never exceeds game.maxCameraX; extraPanX shifts cleanly within VIEW_W)
    const camX = Math.max(0, Math.min(this.game.maxCameraX, this.portraitPanX));
    this.game.cameraX = camX;
    this.game.targetCameraX = camX;
    this.game.cameraY = 0;
    this.game.targetCameraY = 0;
    this.game.cameraZoom = 1;
    this.game.targetZoom = 1;
    const extraPanX = Math.max(0, Math.min(VIEW_W - this.getVisibleWorldWidth(), this.portraitPanX - camX));

    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();

    ctx.translate(r.x - extraPanX * this.stageScale, r.y);
    ctx.scale(this.stageScale, this.stageScale);
    renderGame(ctx, this.game, timeSec, {
      lowPower: true,
      speakingHeroId: sound.getSpeakingHeroId(),
      screenViewport: { offsetX: extraPanX, width: this.getVisibleWorldWidth() }
    });
    ctx.restore();

    // Subtle gilded frame edge separating viewport from top/bottom bars
    ctx.strokeStyle = 'rgba(212, 168, 83, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, r.y);
    ctx.lineTo(this.width, r.y);
    ctx.moveTo(0, r.y + r.h);
    ctx.lineTo(this.width, r.y + r.h);
    ctx.stroke();

    // Slim horizontal camera position indicator at top of viewport
    const maxPan = this.getMaxPortraitPanX();
    if (maxPan > 10 && this.overlay === 'none') {
      const trackW = Math.min(180, this.width - 140);
      const trackX = (this.width - trackW) * 0.5;
      const trackY = r.y + 6;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      drawRoundRect(ctx, trackX, trackY, trackW, 4, 2);
      ctx.fill();
      const thumbRatio = Math.min(1, this.getVisibleWorldWidth() / Math.max(1, this.game.worldWidth));
      const thumbW = Math.max(24, trackW * thumbRatio);
      const pct = this.portraitPanX / maxPan;
      const thumbX = trackX + (trackW - thumbW) * pct;
      ctx.fillStyle = 'rgba(245, 197, 66, 0.85)';
      drawRoundRect(ctx, thumbX, trackY, thumbW, 4, 2);
      ctx.fill();
    }
  }

  private renderTopHud(ctx: CanvasRenderingContext2D, snap: BattleHudSnapshot): void {
    const safeTop = Math.max(6, this.metrics.safeArea.top);
    const mb = this.metrics.menuButton;
    const row1Y = mb ? mb.top : safeTop;
    const row1H = Math.max(30, mb ? mb.height : 32);
    // Hard right bound to stay strictly clear of WeChat's top-right capsule
    const safeRightX = mb ? mb.left - 8 : this.width - 96;

    // Header gradient backdrop
    const grad = ctx.createLinearGradient(0, 0, 0, this.topHudBottom);
    grad.addColorStop(0, '#1e140d');
    grad.addColorStop(1, '#150f0a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.topHudBottom);

    // Row 1: Pause/Menu + Stage/Wave + Speed + Audio (ALL strictly <= safeRightX!)
    const padX = 8;
    const pauseRect: Rect = { x: padX, y: row1Y + 1, w: 34, h: row1H - 2 };
    fillPill(ctx, pauseRect, 'rgba(56, 38, 24, 0.92)', 'rgba(212, 168, 83, 0.55)', 8);
    drawCenteredText(
      ctx,
      this.overlay === 'pause' ? '▶' : '⏸',
      pauseRect.x + pauseRect.w * 0.5,
      pauseRect.y + pauseRect.h * 0.5,
      `700 13px ${FONT_FAMILY}`,
      '#f5e6c8'
    );
    if (this.overlay !== 'title') {
      this.pushHit('btn_pause', pauseRect, () => {
        if (this.overlay === 'pause') {
          this.overlay = 'none';
          this.game.paused = false;
        } else {
          this.overlay = 'pause';
          this.game.paused = true;
        }
        sound.playClick();
      });
    }

    const muteW = 34;
    const speedW = 40;
    const muteRect: Rect = { x: safeRightX - muteW, y: row1Y + 1, w: muteW, h: row1H - 2 };
    const speedRect: Rect = { x: muteRect.x - 5 - speedW, y: row1Y + 1, w: speedW, h: row1H - 2 };

    const stagePillX = pauseRect.x + pauseRect.w + 6;
    const stagePillW = Math.max(88, speedRect.x - 6 - stagePillX);
    const stagePill: Rect = { x: stagePillX, y: row1Y + 1, w: stagePillW, h: row1H - 2 };
    fillPill(ctx, stagePill, 'rgba(34, 24, 17, 0.9)', 'rgba(212, 168, 83, 0.35)', 8);

    drawCenteredText(
      ctx,
      `${snap.stageShortName} ${snap.waveCurrent}/${snap.waveTotal}波`,
      stagePill.x + stagePill.w * 0.5,
      stagePill.y + stagePill.h * 0.5,
      `700 12px ${FONT_FAMILY}`,
      '#fde68a',
      stagePill.w - 10
    );

    // 1x / 2x / 3x(IAA) Speed Toggle (watching SPEED_3X unlocks 3x turbo speed for current match!)
    const speedActive = snap.timeScale >= 2;
    const is3x = snap.timeScale === 3;
    fillPill(
      ctx,
      speedRect,
      is3x ? 'rgba(202, 138, 4, 0.96)' : speedActive ? 'rgba(180, 95, 24, 0.9)' : 'rgba(46, 33, 22, 0.9)',
      is3x ? '#fef08a' : speedActive ? '#fbbf24' : 'rgba(212, 168, 83, 0.45)',
      8
    );
    drawCenteredText(
      ctx,
      snap.timeScale === 2 && !snap.speed3xUnlocked ? '2x▶' : `${snap.timeScale}x`,
      speedRect.x + speedRect.w * 0.5,
      speedRect.y + speedRect.h * 0.5,
      `700 11px ${FONT_FAMILY}`,
      is3x ? '#1a1106' : speedActive ? '#fff7ed' : '#e7d5b5'
    );
    if (this.overlay === 'none') {
      this.pushHit('btn_speed', speedRect, () => {
        if (this.game.timeScale === 1) {
          this.game.timeScale = 2;
          sound.playClick();
        } else if (this.game.timeScale === 2) {
          if (this.game.speed3xUnlockedThisMatch) {
            this.game.timeScale = 3;
            sound.playClick();
          } else {
            void this.triggerRewardedPlacement('SPEED_3X');
          }
        } else {
          this.game.timeScale = 1;
          sound.playClick();
        }
      });
    }

    const muted = sound.isMuted();
    fillPill(
      ctx,
      muteRect,
      muted ? 'rgba(90, 32, 32, 0.9)' : 'rgba(46, 33, 22, 0.9)',
      muted ? '#f87171' : 'rgba(212, 168, 83, 0.45)',
      8
    );
    drawCenteredText(
      ctx,
      muted ? '🔇' : '🔊',
      muteRect.x + muteRect.w * 0.5,
      muteRect.y + muteRect.h * 0.5,
      `700 13px ${FONT_FAMILY}`,
      '#f5e6c8'
    );
    this.pushHit('btn_mute', muteRect, () => {
      sound.setMuted(!sound.isMuted());
    });

    // Row 2: Resources (Grain, Iron, Tech Upgrade Pill) + Citadel vs Enemy Camp HP
    const row2Y = row1Y + row1H + 6;
    const row2H = 30;
    const innerW = this.width - padX * 2;
    const techCost = snap.techUpgradeCost;
    const canUpgradeTech = snap.canUpgradeTech;

    // Resource pills (left ~54%)
    const resW = Math.round(innerW * 0.54);
    const techPillW = 66;
    const grainIronW = resW - techPillW - 4;
    const resRect: Rect = { x: padX, y: row2Y, w: grainIronW, h: row2H };
    fillPill(ctx, resRect, 'rgba(30, 22, 15, 0.92)', 'rgba(212, 168, 83, 0.3)', 7);
    drawLeftText(
      ctx,
      `粮 ${snap.grain}   铁 ${snap.iron}`,
      resRect.x + 8,
      resRect.y + resRect.h * 0.5,
      `700 12px ${FONT_FAMILY}`,
      '#fde68a',
      resRect.w - 14
    );

    const techRect: Rect = { x: resRect.x + resRect.w + 4, y: row2Y, w: techPillW, h: row2H };
    fillPill(
      ctx,
      techRect,
      canUpgradeTech ? 'rgba(180, 125, 22, 0.92)' : 'rgba(42, 32, 24, 0.92)',
      canUpgradeTech ? '#fde047' : 'rgba(212, 168, 83, 0.35)',
      7
    );
    drawCenteredText(
      ctx,
      techCost ? `营T${snap.techLevel}⬆` : `营T${snap.techLevel}`,
      techRect.x + techRect.w * 0.5,
      techRect.y + techRect.h * 0.5,
      `700 11px ${FONT_FAMILY}`,
      canUpgradeTech ? '#1a1106' : '#d6c3a5'
    );
    if (this.overlay === 'none' && techCost) {
      this.pushHit('btn_tech', techRect, () => {
        this.game.upgradeTech();
      });
    }

    // Dual HP bars (right ~44%)
    const hpAreaX = techRect.x + techRect.w + 6;
    const hpAreaW = Math.max(90, this.width - padX - hpAreaX);
    const halfHpW = Math.floor((hpAreaW - 4) * 0.5);

    const ownPct = snap.ownHpRatio;
    const enemyPct = snap.enemyFortressHpRatio;

    this.drawMiniHpBar(ctx, { x: hpAreaX, y: row2Y, w: halfHpW, h: row2H }, ownPct, '#22c55e', `城 ${Math.round(ownPct * 100)}%`);
    const lockPrefix = snap.enemyFortressBossLocked ? '🔒' : '敌';
    this.drawMiniHpBar(
      ctx,
      { x: hpAreaX + halfHpW + 4, y: row2Y, w: halfHpW, h: row2H },
      enemyPct,
      '#ef4444',
      `${lockPrefix}${Math.round(enemyPct * 100)}%`
    );
  }

  private drawMiniHpBar(
    ctx: CanvasRenderingContext2D,
    rect: Rect,
    ratio: number,
    fillColor: string,
    label: string
  ): void {
    fillPill(ctx, rect, 'rgba(24, 18, 14, 0.94)', 'rgba(255,255,255,0.16)', 7);
    if (ratio > 0) {
      const innerW = Math.max(4, (rect.w - 4) * ratio);
      drawRoundRect(ctx, rect.x + 2, rect.y + 2, innerW, rect.h - 4, 5);
      ctx.fillStyle = fillColor;
      ctx.globalAlpha = 0.62;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    drawCenteredText(
      ctx,
      label,
      rect.x + rect.w * 0.5,
      rect.y + rect.h * 0.5,
      `700 11px ${FONT_FAMILY}`,
      '#ffffff',
      rect.w - 6
    );
  }

  private renderBattlefieldOverlays(ctx: CanvasRenderingContext2D, timeSec: number, snap: BattleHudSnapshot): void {
    const r = this.stageRect;

    // 1. Quick Camera Jump Pills (top-left of battlefield)
    const jumpLabels: Array<{ id: string; label: string; targetX: () => number }> = [
      { id: 'cam_home', label: '我城', targetX: () => 0 },
      { id: 'cam_front', label: '前线', targetX: () => this.game.getFrontlineWorldX() },
      { id: 'cam_enemy', label: '敌营', targetX: () => this.game.enemyFortressX }
    ];
    let jx = 8;
    const jy = r.y + 14;
    for (const item of jumpLabels) {
      const jr: Rect = { x: jx, y: jy, w: 42, h: 24 };
      fillPill(ctx, jr, 'rgba(18, 13, 9, 0.72)', 'rgba(212, 168, 83, 0.4)', 6);
      drawCenteredText(
        ctx,
        item.label,
        jr.x + jr.w * 0.5,
        jr.y + jr.h * 0.5,
        `600 11px ${FONT_FAMILY}`,
        '#f5e6c8'
      );
      this.pushHit(item.id, jr, () => {
        this.jumpCameraToWorldX(item.targetX());
        sound.playClick();
      });
      jx += 46;
    }

    // 2. Deployment Hold Gate CTA OR Early Wave CTA (top-right of battlefield)
    if (this.game.deploymentHoldActive) {
      const pulse = 0.85 + 0.15 * Math.sin(timeSec * 5);
      const ctaW = 142;
      const ctaRect: Rect = { x: this.width - ctaW - 8, y: jy, w: ctaW, h: 30 };
      fillPill(
        ctx,
        ctaRect,
        `rgba(217, 119, 6, ${pulse.toFixed(2)})`,
        '#fef08a',
        8
      );
      drawCenteredText(
        ctx,
        '⚔ 布阵完毕 · 开战',
        ctaRect.x + ctaRect.w * 0.5,
        ctaRect.y + ctaRect.h * 0.5,
        `700 12px ${FONT_FAMILY}`,
        '#fffbeb'
      );
      this.pushHit('btn_deploy_start', ctaRect, () => {
        this.game.releaseDeploymentHold();
      });
    } else if (this.game.waveClearDelay > 0.3 && this.game.currentWaveIdx + 1 < this.game.campaign.waves.length) {
      const ctaW = 116;
      const ctaRect: Rect = { x: this.width - ctaW - 8, y: jy, w: ctaW, h: 26 };
      fillPill(ctx, ctaRect, 'rgba(180, 83, 9, 0.88)', '#fbbf24', 7);
      drawCenteredText(
        ctx,
        `⚡ 提前出波 (${Math.ceil(this.game.waveClearDelay)}s)`,
        ctaRect.x + ctaRect.w * 0.5,
        ctaRect.y + ctaRect.h * 0.5,
        `700 11px ${FONT_FAMILY}`,
        '#fef3c7'
      );
      this.pushHit('btn_early_wave', ctaRect, () => {
        this.game.callNextWaveEarly();
      });
    }

    // 2b. Dedicated Interactive Boss HP Bar (Tap = 🎯 Focus + Jump Camera; Flashes when Boss is Charging!)
    const activeBoss = snap.activeBoss;
    let nextRibbonY = jy + 34;
    if (activeBoss) {
      const bossBarW = Math.min(this.width - 16, 360);
      const bossBarX = (this.width - bossBarW) * 0.5;
      const bossBarY = nextRibbonY;
      const bossBarH = 26;
      const bossPct = activeBoss.hpRatio;
      const isCharging = Boolean(activeBoss.chargingSkillName);
      const chargePulse = isCharging ? 0.72 + 0.28 * Math.sin(timeSec * 14) : 1;
      const bossRect: Rect = { x: bossBarX, y: bossBarY, w: bossBarW, h: bossBarH };
      fillPill(
        ctx,
        bossRect,
        isCharging ? `rgba(127, 29, 29, ${chargePulse.toFixed(2)})` : 'rgba(36, 10, 10, 0.92)',
        isCharging ? '#fde047' : activeBoss.isFocused ? '#fbbf24' : '#f87171',
        8
      );
      if (bossPct > 0) {
        drawRoundRect(
          ctx,
          bossBarX + 2,
          bossBarY + 2,
          Math.max(6, (bossBarW - 4) * bossPct),
          bossBarH - 4,
          6
        );
        ctx.fillStyle = isCharging ? 'rgba(234, 88, 12, 0.8)' : 'rgba(220, 38, 38, 0.72)';
        ctx.fill();
      }
      const lockSuffix = snap.enemyFortressBossLocked ? ' · 🔒20%铁壁' : '';
      const focusPrefix = activeBoss.isFocused ? '🎯' : '⚔';
      const barText = isCharging
        ? `⚠ ${activeBoss.name}蓄力【${activeBoss.chargingSkillName}】· 用大招/控场打断!`
        : `${focusPrefix} ${activeBoss.name} ${Math.ceil(activeBoss.hp)}/${activeBoss.maxHp}${lockSuffix} (点集火)`;
      drawCenteredText(
        ctx,
        barText,
        bossBarX + bossBarW * 0.5,
        bossBarY + bossBarH * 0.5,
        `700 10.5px ${FONT_FAMILY}`,
        isCharging ? '#fef08a' : '#fef2f2',
        bossBarW - 14
      );
      this.pushHit('btn_focus_boss', bossRect, () => {
        const bossInst = this.game.enemies.find((e) => e.uid === activeBoss.uid && e.hp > 0);
        if (bossInst) {
          this.game.setFocusEnemy(bossInst.uid);
          this.jumpCameraToWorldX(bossInst.x);
        }
      });
      nextRibbonY += bossBarH + 5;
    }

    // 2c. Live Elemental Reaction Streak Momentum + Multi-Kill Spree Pills
    let hasStreakRow = false;
    if (snap.reactionStreak >= 2) {
      hasStreakRow = true;
      const multPct = snap.streakDamageBonusPct;
      const streakTxt =
        multPct > 0
          ? `🔥 奇谋连携 ×${snap.reactionStreak} (元素+${multPct}%)`
          : `🔥 连携 ×${snap.reactionStreak}`;
      const sw = multPct > 0 ? 156 : 92;
      const sr: Rect = { x: this.width - sw - 8, y: nextRibbonY, w: sw, h: 22 };
      fillPill(ctx, sr, 'rgba(124, 45, 18, 0.92)', '#fbbf24', 7);
      drawCenteredText(
        ctx,
        streakTxt,
        sr.x + sr.w * 0.5,
        sr.y + sr.h * 0.5,
        `700 11px ${FONT_FAMILY}`,
        '#fef08a',
        sr.w - 8
      );
    }
    if (snap.killSpreeCount >= 3) {
      hasStreakRow = true;
      const kw = 84;
      const kr: Rect = { x: 8, y: nextRibbonY, w: kw, h: 22 };
      fillPill(ctx, kr, 'rgba(153, 27, 27, 0.9)', '#fde047', 7);
      drawCenteredText(
        ctx,
        `⚔ ${snap.killSpreeCount}连斩!`,
        kr.x + kr.w * 0.5,
        kr.y + kr.h * 0.5,
        `800 11px ${FONT_FAMILY}`,
        '#fffbeb',
        kw - 8
      );
    }

    // 3. Toast / Tutorial / Selection Hint Ribbon
    let bannerText = '';
    let bannerBorder = 'rgba(212, 168, 83, 0.55)';
    if (this.game.toastTimer > 0 && this.game.toastText) {
      bannerText = this.game.toastText;
    } else if (this.game.activeCommanderSkill) {
      bannerText =
        this.game.activeCommanderSkill === 'artillery'
          ? '🔥 点击战场任意位置释放【焦土炮火】'
          : '🛡 点击战场任意位置释放【急援援军】';
      bannerBorder = '#fb923c';
    } else if (this.game.repositionHeroUid !== null) {
      bannerText = '📍 点击空地格完成名将换位';
      bannerBorder = '#60a5fa';
    } else if (this.game.selection) {
      const selName =
        this.game.selection.kind === 'building'
          ? BUILDING_DEFS[this.game.selection.id].name
          : HERO_DEFS[this.game.selection.id].name;
      bannerText = `点击战场空格部署【${selName}】（滑动屏幕可移动视野）`;
      bannerBorder = '#fde047';
    } else {
      const tut = this.game.getTutorialHint();
      if (tut) {
        bannerText = `${tut.badge}：${tut.text}`;
        bannerBorder = '#4ade80';
      }
    }

    if (bannerText) {
      const bw = Math.min(this.width - 16, 360);
      const bx = (this.width - bw) * 0.5;
      const by = hasStreakRow ? nextRibbonY + 26 : nextRibbonY;
      fillPill(ctx, { x: bx, y: by, w: bw, h: 26 }, 'rgba(15, 10, 7, 0.84)', bannerBorder, 7);
      drawCenteredText(
        ctx,
        bannerText,
        bx + bw * 0.5,
        by + 13,
        `600 11px ${FONT_FAMILY}`,
        '#fef3c7',
        bw - 16
      );
    }

    // 4. Contextual Inspect Bar OR Emergency IAA Revive Pill (<=25% Citadel HP) OR 1-Tap Ready Hero Ult Pill
    if (this.game.inspect) {
      this.renderInspectBar(ctx);
    } else if (snap.canOfferRevive) {
      const pulse = 0.88 + 0.12 * Math.sin(timeSec * 7);
      const btnW = Math.min(246, this.width - 24);
      const revR: Rect = {
        x: (this.width - btnW) * 0.5,
        y: this.stageRect.y + this.stageRect.h - 42,
        w: btnW,
        h: 34
      };
      fillPill(ctx, revR, `rgba(185, 28, 28, ${pulse.toFixed(2)})`, '#fde047', 10);
      drawCenteredText(
        ctx,
        '▶ 看视频绝境救援 (+50%城防/震退)',
        revR.x + revR.w * 0.5,
        revR.y + revR.h * 0.5,
        `800 12px ${FONT_FAMILY}`,
        '#fffbeb',
        revR.w - 14
      );
      this.pushHit('btn_iaa_revive_live', revR, () => {
        void this.triggerRewardedPlacement('REVIVE');
      });
    } else if (snap.readyHeroUlt) {
      const readyHeroUlt = snap.readyHeroUlt;
      const pulse = 0.88 + 0.12 * Math.sin(timeSec * 6.5);
      const btnW = Math.min(220, this.width - 24);
      const ultR: Rect = {
        x: (this.width - btnW) * 0.5,
        y: this.stageRect.y + this.stageRect.h - 40,
        w: btnW,
        h: 32
      };
      fillPill(ctx, ultR, `rgba(194, 65, 12, ${pulse.toFixed(2)})`, '#fef08a', 10);
      drawCenteredText(
        ctx,
        `⚡ 施放【${readyHeroUlt.name}·${readyHeroUlt.skillName}】`,
        ultR.x + ultR.w * 0.5,
        ultR.y + ultR.h * 0.5,
        `800 12px ${FONT_FAMILY}`,
        '#fffbeb',
        ultR.w - 14
      );
      this.pushHit('quick_hero_ult', ultR, () => {
        this.game.triggerHeroSkill(readyHeroUlt.uid);
      });
    }
  }

  private renderInspectBar(ctx: CanvasRenderingContext2D): void {
    const ins = this.game.inspect;
    if (!ins) return;
    const barH = 44;
    const barRect: Rect = {
      x: 8,
      y: this.stageRect.y + this.stageRect.h - barH - 6,
      w: this.width - 16,
      h: barH
    };

    if (ins.kind === 'building') {
      const b = this.game.buildings.find((x) => x.uid === ins.uid);
      if (!b) return;
      const def = BUILDING_DEFS[b.defId];
      const upg = this.game.getBuildingUpgradeInfo(b.uid);
      fillPill(ctx, barRect, 'rgba(20, 14, 10, 0.94)', '#d4a853', 10);
      drawLeftText(
        ctx,
        `${def.name} Lv.${b.level}`,
        barRect.x + 10,
        barRect.y + 14,
        `700 12px ${FONT_FAMILY}`,
        '#fde68a'
      );
      drawLeftText(
        ctx,
        `耐久 ${Math.ceil(b.hp)}/${b.maxHp}`,
        barRect.x + 10,
        barRect.y + 31,
        `500 10px ${FONT_FAMILY}`,
        '#d6c3a5'
      );

      let rx = barRect.x + barRect.w - 30;
      const closeR: Rect = { x: rx, y: barRect.y + 8, w: 24, h: 28 };
      fillPill(ctx, closeR, 'rgba(68, 46, 30, 0.9)', 'rgba(255,255,255,0.2)', 6);
      drawCenteredText(ctx, '✕', closeR.x + 12, closeR.y + 14, `700 12px ${FONT_FAMILY}`, '#e7d5b5');
      this.pushHit('ins_close', closeR, () => {
        this.game.inspect = null;
      });

      rx -= 48;
      const sellR: Rect = { x: rx, y: barRect.y + 8, w: 44, h: 28 };
      fillPill(ctx, sellR, 'rgba(127, 29, 29, 0.9)', '#f87171', 6);
      drawCenteredText(ctx, '变卖', sellR.x + 22, sellR.y + 14, `700 11px ${FONT_FAMILY}`, '#fee2e2');
      this.pushHit('ins_sell', sellR, () => {
        this.game.sellBuilding(b.uid);
      });

      if (b.hp < b.maxHp - 5) {
        rx -= 50;
        const repR: Rect = { x: rx, y: barRect.y + 8, w: 46, h: 28 };
        fillPill(ctx, repR, 'rgba(22, 101, 52, 0.9)', '#4ade80', 6);
        drawCenteredText(ctx, '修缮', repR.x + 23, repR.y + 14, `700 11px ${FONT_FAMILY}`, '#dcfce7');
        this.pushHit('ins_repair', repR, () => {
          this.game.repairBuilding(b.uid);
        });
      }

      if (upg && upg.nextSpec && upg.cost) {
        rx -= 76;
        const upgR: Rect = { x: rx, y: barRect.y + 8, w: 72, h: 28 };
        fillPill(
          ctx,
          upgR,
          upg.canUpgrade ? 'rgba(180, 125, 22, 0.95)' : 'rgba(54, 42, 32, 0.9)',
          upg.canUpgrade ? '#fde047' : 'rgba(255,255,255,0.2)',
          6
        );
        drawCenteredText(
          ctx,
          upg.isUpgrading ? '升阶中' : `⬆${upg.cost.grain}粮`,
          upgR.x + 36,
          upgR.y + 14,
          `700 11px ${FONT_FAMILY}`,
          upg.canUpgrade ? '#1a1106' : '#a8a29e'
        );
        this.pushHit('ins_upg', upgR, () => {
          this.game.upgradeBuilding(b.uid);
        });
      }
      return;
    }

    if (ins.kind === 'hero') {
      const h = this.game.heroes.find((x) => x.uid === ins.uid);
      if (!h) return;
      const def = HERO_DEFS[h.defId];
      fillPill(ctx, barRect, 'rgba(20, 14, 10, 0.94)', def.accentColor, 10);
      drawLeftText(
        ctx,
        `${def.name} · ${h.stance === 'guard' ? '固守' : '突击'}`,
        barRect.x + 10,
        barRect.y + 14,
        `700 12px ${FONT_FAMILY}`,
        '#fde68a'
      );
      drawLeftText(
        ctx,
        `血${Math.ceil(h.hp)}/${h.maxHp} 怒${Math.floor(h.rage)}%`,
        barRect.x + 10,
        barRect.y + 31,
        `500 10px ${FONT_FAMILY}`,
        '#d6c3a5'
      );

      let rx = barRect.x + barRect.w - 28;
      const closeR: Rect = { x: rx, y: barRect.y + 8, w: 22, h: 28 };
      fillPill(ctx, closeR, 'rgba(68, 46, 30, 0.9)', 'rgba(255,255,255,0.2)', 6);
      drawCenteredText(ctx, '✕', closeR.x + 11, closeR.y + 14, `700 11px ${FONT_FAMILY}`, '#e7d5b5');
      this.pushHit('ins_close', closeR, () => {
        this.game.inspect = null;
      });

      rx -= 44;
      const retR: Rect = { x: rx, y: barRect.y + 8, w: 40, h: 28 };
      fillPill(ctx, retR, 'rgba(127, 29, 29, 0.85)', '#f87171', 6);
      drawCenteredText(ctx, '撤退', retR.x + 20, retR.y + 14, `700 11px ${FONT_FAMILY}`, '#fee2e2');
      this.pushHit('ins_retreat', retR, () => {
        this.game.retreatHero(h.uid);
      });

      rx -= 44;
      const moveR: Rect = { x: rx, y: barRect.y + 8, w: 40, h: 28 };
      fillPill(ctx, moveR, 'rgba(30, 64, 175, 0.85)', '#60a5fa', 6);
      drawCenteredText(ctx, '换位', moveR.x + 20, moveR.y + 14, `700 11px ${FONT_FAMILY}`, '#dbeafe');
      this.pushHit('ins_move', moveR, () => {
        this.game.startRepositionHero(h.uid);
      });

      rx -= 46;
      const stR: Rect = { x: rx, y: barRect.y + 8, w: 42, h: 28 };
      fillPill(
        ctx,
        stR,
        h.stance === 'guard' ? 'rgba(185, 28, 28, 0.88)' : 'rgba(29, 78, 216, 0.88)',
        '#fde68a',
        6
      );
      drawCenteredText(
        ctx,
        h.stance === 'guard' ? '转突' : '转守',
        stR.x + 21,
        stR.y + 14,
        `700 11px ${FONT_FAMILY}`,
        '#ffffff'
      );
      this.pushHit('ins_stance', stR, () => {
        this.game.toggleHeroStance(h.uid);
      });

      rx -= 40;
      const autoR: Rect = { x: rx, y: barRect.y + 8, w: 36, h: 28 };
      fillPill(
        ctx,
        autoR,
        h.autoSkill ? 'rgba(21, 128, 61, 0.92)' : 'rgba(54, 42, 32, 0.9)',
        h.autoSkill ? '#4ade80' : 'rgba(255,255,255,0.22)',
        6
      );
      drawCenteredText(
        ctx,
        h.autoSkill ? '自动' : '手控',
        autoR.x + 18,
        autoR.y + 14,
        `700 10px ${FONT_FAMILY}`,
        h.autoSkill ? '#dcfce7' : '#d6c3a5'
      );
      this.pushHit('ins_hero_auto', autoR, () => {
        this.game.toggleHeroAutoSkill(h.uid);
        sound.playClick();
      });

      const healInfo = this.game.getHeroHealInfo(h.uid);
      if (healInfo && healInfo.needsHeal && h.hp <= h.maxHp * 0.72) {
        rx -= 42;
        const healR: Rect = { x: rx, y: barRect.y + 8, w: 38, h: 28 };
        fillPill(
          ctx,
          healR,
          healInfo.canHeal ? 'rgba(22, 101, 52, 0.95)' : 'rgba(46, 38, 32, 0.88)',
          healInfo.canHeal ? '#4ade80' : 'rgba(255,255,255,0.2)',
          6
        );
        drawCenteredText(ctx, '💊治', healR.x + 19, healR.y + 14, `700 10.5px ${FONT_FAMILY}`, '#dcfce7');
        this.pushHit('ins_hero_heal', healR, () => {
          this.game.healHero(h.uid);
        });
      }

      if (h.rage >= 100) {
        rx -= 48;
        const ultR: Rect = { x: rx, y: barRect.y + 8, w: 44, h: 28 };
        fillPill(ctx, ultR, 'rgba(217, 119, 6, 0.96)', '#fef08a', 6);
        drawCenteredText(ctx, '⚡绝技', ultR.x + 22, ultR.y + 14, `700 10.5px ${FONT_FAMILY}`, '#fffbeb');
        this.pushHit('ins_hero_ult', ultR, () => {
          this.game.triggerHeroSkill(h.uid);
        });
      }
    }
  }

  private renderBottomDeck(ctx: CanvasRenderingContext2D, timeSec: number, snap: BattleHudSnapshot): void {
    const deckTop = this.stageRect.y + this.stageRect.h;
    const deckH = this.height - deckTop;

    const grad = ctx.createLinearGradient(0, deckTop, 0, this.height);
    grad.addColorStop(0, '#1c140e');
    grad.addColorStop(1, '#100b08');
    ctx.fillStyle = grad;
    ctx.fillRect(0, deckTop, this.width, deckH);

    // Row A: Tactical Action Strip (All Guard / All Assault / Artillery / Reinforce / Combo Ult / Restart)
    const padX = 8;
    const stripY = deckTop + 6;
    const stripH = 34;
    const gap = 5;
    const readyComboId = snap.readyComboId;
    const comboPct = snap.comboEnergyPct;
    const artCd = snap.commanderArtilleryCdSec;
    const reinfCd = snap.commanderReinforceCdSec;

    const btnWeights = [1.0, 1.0, 1.1, 1.1, 1.65, 0.85];
    const totalWeight = btnWeights.reduce((a, b) => a + b, 0);
    const availW = this.width - padX * 2 - gap * (btnWeights.length - 1);
    let bx = padX;

    const makeBtnRect = (idx: number): Rect => {
      const w = Math.floor((availW * btnWeights[idx]) / totalWeight);
      const rect: Rect = { x: bx, y: stripY, w, h: stripH };
      bx += w + gap;
      return rect;
    };

    const canTapBattle = this.overlay === 'none' && !this.game.awaitingStratagem && this.game.outcome === 'playing';

    // 1. All Guard
    const rGuard = makeBtnRect(0);
    fillPill(ctx, rGuard, 'rgba(30, 58, 138, 0.85)', 'rgba(96, 165, 250, 0.7)', 8);
    drawCenteredText(ctx, '🛡全守', rGuard.x + rGuard.w * 0.5, rGuard.y + stripH * 0.5, `700 11px ${FONT_FAMILY}`, '#dbeafe');
    if (canTapBattle) {
      this.pushHit('act_guard', rGuard, () => {
        this.game.setAllHeroesStance('guard');
        sound.playClick();
      });
    }

    // 2. All Assault
    const rAssault = makeBtnRect(1);
    fillPill(ctx, rAssault, 'rgba(153, 27, 27, 0.85)', 'rgba(248, 113, 113, 0.7)', 8);
    drawCenteredText(ctx, '⚔全突', rAssault.x + rAssault.w * 0.5, rAssault.y + stripH * 0.5, `700 11px ${FONT_FAMILY}`, '#fee2e2');
    if (canTapBattle) {
      this.pushHit('act_assault', rAssault, () => {
        this.game.setAllHeroesStance('assault');
        sound.playClick();
      });
    }

    // 3. Commander Artillery
    const rArt = makeBtnRect(2);
    const artArmed = this.game.activeCommanderSkill === 'artillery';
    fillPill(
      ctx,
      rArt,
      artArmed ? 'rgba(234, 88, 12, 0.95)' : artCd > 0 ? 'rgba(42, 34, 28, 0.9)' : 'rgba(124, 45, 18, 0.9)',
      artArmed ? '#fef08a' : artCd > 0 ? 'rgba(255,255,255,0.18)' : '#fb923c',
      8
    );
    drawCenteredText(
      ctx,
      artCd > 0 ? `炮${artCd}s` : '🔥炮火',
      rArt.x + rArt.w * 0.5,
      rArt.y + stripH * 0.5,
      `700 11px ${FONT_FAMILY}`,
      artCd > 0 ? '#a8a29e' : '#ffedd5'
    );
    if (canTapBattle && artCd <= 0) {
      this.pushHit('act_artillery', rArt, () => {
        if (this.game.activeCommanderSkill === 'artillery') {
          this.game.activeCommanderSkill = null;
        } else {
          this.game.armCommanderSkill('artillery');
        }
      });
    }

    // 4. Commander Reinforce
    const rReinf = makeBtnRect(3);
    const reinfArmed = this.game.activeCommanderSkill === 'reinforce';
    fillPill(
      ctx,
      rReinf,
      reinfArmed ? 'rgba(22, 163, 74, 0.95)' : reinfCd > 0 ? 'rgba(42, 34, 28, 0.9)' : 'rgba(20, 83, 45, 0.9)',
      reinfArmed ? '#fef08a' : reinfCd > 0 ? 'rgba(255,255,255,0.18)' : '#4ade80',
      8
    );
    drawCenteredText(
      ctx,
      reinfCd > 0 ? `援${reinfCd}s` : '⚡急援',
      rReinf.x + rReinf.w * 0.5,
      rReinf.y + stripH * 0.5,
      `700 11px ${FONT_FAMILY}`,
      reinfCd > 0 ? '#a8a29e' : '#dcfce7'
    );
    if (canTapBattle && reinfCd <= 0) {
      this.pushHit('act_reinforce', rReinf, () => {
        if (this.game.activeCommanderSkill === 'reinforce') {
          this.game.activeCommanderSkill = null;
        } else {
          this.game.armCommanderSkill('reinforce');
        }
      });
    }

    // 5. Combo Ultimate Button (FREE when 100%, or 1-tap IAA FREE_ULTIMATE boost when charging!)
    const rCombo = makeBtnRect(4);
    const comboGlow = readyComboId !== null;
    const pulse = comboGlow ? 0.85 + 0.15 * Math.sin(timeSec * 6) : 1;
    fillPill(
      ctx,
      rCombo,
      comboGlow ? `rgba(202, 138, 4, ${pulse.toFixed(2)})` : 'rgba(42, 30, 22, 0.92)',
      comboGlow ? '#fef08a' : 'rgba(212, 168, 83, 0.45)',
      8
    );
    if (!comboGlow && comboPct > 0) {
      drawRoundRect(ctx, rCombo.x + 2, rCombo.y + 2, ((rCombo.w - 4) * comboPct) / 100, rCombo.h - 4, 6);
      ctx.fillStyle = 'rgba(234, 179, 8, 0.32)';
      ctx.fill();
    }
    drawCenteredText(
      ctx,
      comboGlow ? '★合体大招!' : `▶大招${comboPct}%`,
      rCombo.x + rCombo.w * 0.5,
      rCombo.y + stripH * 0.5,
      `700 10.5px ${FONT_FAMILY}`,
      comboGlow ? '#1c1205' : '#fde68a'
    );
    if (canTapBattle) {
      this.pushHit('act_combo', rCombo, () => {
        if (readyComboId) {
          this.game.triggerComboUltimate(readyComboId);
        } else {
          void this.triggerRewardedPlacement('FREE_ULTIMATE');
        }
      });
    }

    // 6. Quick Restart
    const rRestart = makeBtnRect(5);
    fillPill(ctx, rRestart, 'rgba(54, 38, 26, 0.9)', 'rgba(212, 168, 83, 0.4)', 8);
    drawCenteredText(ctx, '↻重开', rRestart.x + rRestart.w * 0.5, rRestart.y + stripH * 0.5, `700 11px ${FONT_FAMILY}`, '#f5e6c8');
    if (canTapBattle) {
      this.pushHit('act_restart', rRestart, () => {
        this.game.restartCurrentMatch();
        this.portraitPanX = 0;
        this.targetPortraitPanX = 0;
        sound.playClick();
      });
    }

    // Row B: Deck Tabs (`城防建筑` | `三国名将`) + Cancel Selection pill
    const tabY = stripY + stripH + 6;
    const tabH = 24;
    const bldTabRect: Rect = { x: padX, y: tabY, w: 92, h: tabH };
    const heroTabRect: Rect = { x: padX + 98, y: tabY, w: 108, h: tabH };

    fillPill(
      ctx,
      bldTabRect,
      this.deckTab === 'buildings' ? 'rgba(180, 125, 22, 0.9)' : 'rgba(38, 28, 20, 0.9)',
      this.deckTab === 'buildings' ? '#fde047' : 'rgba(212, 168, 83, 0.3)',
      7
    );
    drawCenteredText(
      ctx,
      '城防建筑',
      bldTabRect.x + bldTabRect.w * 0.5,
      bldTabRect.y + tabH * 0.5,
      `700 11px ${FONT_FAMILY}`,
      this.deckTab === 'buildings' ? '#1a1106' : '#d6c3a5'
    );
    if (canTapBattle) {
      this.pushHit('tab_buildings', bldTabRect, () => {
        this.deckTab = 'buildings';
        this.deckScrollX = 0;
        sound.playClick();
      });
    }

    const availHeroCount = this.game.campaign.availableHeroes.length;
    fillPill(
      ctx,
      heroTabRect,
      this.deckTab === 'heroes' ? 'rgba(180, 125, 22, 0.9)' : 'rgba(38, 28, 20, 0.9)',
      this.deckTab === 'heroes' ? '#fde047' : 'rgba(212, 168, 83, 0.3)',
      7
    );
    drawCenteredText(
      ctx,
      `三国名将 (${availHeroCount})`,
      heroTabRect.x + heroTabRect.w * 0.5,
      heroTabRect.y + tabH * 0.5,
      `700 11px ${FONT_FAMILY}`,
      this.deckTab === 'heroes' ? '#1a1106' : '#d6c3a5'
    );
    if (canTapBattle) {
      this.pushHit('tab_heroes', heroTabRect, () => {
        this.deckTab = 'heroes';
        this.deckScrollX = 0;
        sound.playClick();
      });
    }

    if (this.game.selection || this.game.activeCommanderSkill || this.game.repositionHeroUid !== null) {
      const cancelRect: Rect = { x: this.width - padX - 72, y: tabY, w: 72, h: tabH };
      fillPill(ctx, cancelRect, 'rgba(127, 29, 29, 0.9)', '#f87171', 7);
      drawCenteredText(ctx, '✕取消', cancelRect.x + 36, cancelRect.y + tabH * 0.5, `700 11px ${FONT_FAMILY}`, '#fee2e2');
      if (canTapBattle) {
        this.pushHit('btn_cancel_sel', cancelRect, () => {
          this.game.selection = null;
          this.game.activeCommanderSkill = null;
          this.game.repositionHeroUid = null;
          sound.playClick();
        });
      }
    } else {
      // Right-aligned IAA Supply/Refresh pill (`▶急调军饷`) + 1-Tap Quick-Upgrade OR Active Synergy Hint
      const supplyW = 72;
      const supplyRect: Rect = { x: this.width - padX - supplyW, y: tabY, w: supplyW, h: tabH };
      fillPill(ctx, supplyRect, 'rgba(21, 94, 58, 0.92)', '#4ade80', 7);
      drawCenteredText(
        ctx,
        '▶急调军饷',
        supplyRect.x + supplyW * 0.5,
        supplyRect.y + tabH * 0.5,
        `700 10px ${FONT_FAMILY}`,
        '#dcfce7'
      );
      if (canTapBattle) {
        this.pushHit('btn_iaa_refresh_hero', supplyRect, () => {
          void this.triggerRewardedPlacement('REFRESH_HERO');
        });
      }

      const sx = heroTabRect.x + heroTabRect.w + 5;
      const sw = supplyRect.x - 5 - sx;
      if (sw >= 54) {
        const sr: Rect = { x: sx, y: tabY, w: sw, h: tabH };
        if (snap.bestUpgradeHint) {
          fillPill(ctx, sr, 'rgba(180, 125, 22, 0.94)', '#fde047', 7);
          drawCenteredText(
            ctx,
            snap.bestUpgradeHint.label,
            sr.x + sr.w * 0.5,
            sr.y + tabH * 0.5,
            `700 10px ${FONT_FAMILY}`,
            '#1a1106',
            sr.w - 6
          );
          if (canTapBattle) {
            this.pushHit('btn_quick_upgrade', sr, () => {
              this.game.autoUpgradeBestBuilding();
            });
          }
        } else if (snap.synergyHint) {
          fillPill(
            ctx,
            sr,
            snap.synergyHint.full ? 'rgba(146, 64, 14, 0.9)' : 'rgba(34, 24, 18, 0.88)',
            snap.synergyHint.full ? '#fbbf24' : 'rgba(212, 168, 83, 0.28)',
            7
          );
          drawCenteredText(
            ctx,
            snap.synergyHint.text,
            sr.x + sr.w * 0.5,
            sr.y + tabH * 0.5,
            `700 9.5px ${FONT_FAMILY}`,
            snap.synergyHint.full ? '#fef08a' : '#d6c3a5',
            sr.w - 6
          );
        }
      }
    }

    // Row C: Scrollable Single-Hand Card Tray (strictly above bottomSafeInset)
    const tray = this.deckTrayRect;
    ctx.save();
    ctx.beginPath();
    ctx.rect(tray.x, tray.y, tray.w, tray.h);
    ctx.clip();

    const cardW = 68;
    const cardH = Math.min(tray.h - 2, 102);
    const cardGap = 7;

    if (this.deckTab === 'buildings') {
      const totalW = BUILDING_LIST.length * (cardW + cardGap) - cardGap;
      this.maxDeckScrollX = Math.max(0, totalW - tray.w);
      this.deckScrollX = Math.min(this.deckScrollX, this.maxDeckScrollX);

      BUILDING_LIST.forEach((def, idx) => {
        const cx = tray.x + idx * (cardW + cardGap) - this.deckScrollX;
        if (cx + cardW < tray.x || cx > tray.x + tray.w) return;
        const cardRect: Rect = { x: cx, y: tray.y + 1, w: cardW, h: cardH };
        const check = this.game.canPlaceBuilding(def.id);
        const isSelected = this.game.selection?.kind === 'building' && this.game.selection.id === def.id;
        this.drawDeckCard(
          ctx,
          cardRect,
          `bld_${def.id}` as AssetKey,
          def.name.slice(0, 4),
          def.ironCost > 0 ? `${def.grainCost}粮${def.ironCost}铁` : `${def.grainCost}粮`,
          check.ok,
          isSelected,
          check.ok ? undefined : def.tier > this.game.techLevel ? `需T${def.tier}` : undefined
        );
        if (canTapBattle) {
          this.deckCardRegions.push({ rect: cardRect, kind: 'building', id: def.id, enabled: check.ok });
          this.pushHit(`card_bld_${def.id}`, cardRect, () => {
            this.toggleBuildingCard(def.id);
          });
        }
      });
    } else {
      const heroIds = this.game.campaign.availableHeroes;
      const totalW = heroIds.length * (cardW + cardGap) - cardGap;
      this.maxDeckScrollX = Math.max(0, totalW - tray.w);
      this.deckScrollX = Math.min(this.deckScrollX, this.maxDeckScrollX);

      heroIds.forEach((hid, idx) => {
        const def = HERO_DEFS[hid];
        if (!def) return;
        const cx = tray.x + idx * (cardW + cardGap) - this.deckScrollX;
        if (cx + cardW < tray.x || cx > tray.x + tray.w) return;
        const cardRect: Rect = { x: cx, y: tray.y + 1, w: cardW, h: cardH };
        const check = this.game.canPlaceHero(hid);
        const isSelected = this.game.selection?.kind === 'hero' && this.game.selection.id === hid;
        const deployed = this.game.heroes.some((h) => h.defId === hid);
        const badge = deployed
          ? '已上阵'
          : def.tier > this.game.techLevel
          ? `需T${def.tier}`
          : !check.ok && check.reason
          ? check.reason.slice(0, 4)
          : undefined;
        const elemBadge = ELEMENT_BADGE_MAP[def.element];
        this.drawDeckCard(
          ctx,
          cardRect,
          `hero_${hid}` as AssetKey,
          def.name,
          `${def.grainCost}粮${def.ironCost}铁`,
          check.ok,
          isSelected,
          badge,
          def.accentColor,
          elemBadge
        );
        if (canTapBattle) {
          this.deckCardRegions.push({ rect: cardRect, kind: 'hero', id: hid, enabled: check.ok });
          this.pushHit(`card_hero_${hid}`, cardRect, () => {
            this.toggleHeroCard(hid);
          });
        }
      });
    }

    ctx.restore();
  }

  private drawDeckCard(
    ctx: CanvasRenderingContext2D,
    r: Rect,
    assetKey: AssetKey,
    title: string,
    costText: string,
    enabled: boolean,
    selected: boolean,
    badge?: string,
    accent = '#d4a853',
    elementBadge?: { label: string; color: string }
  ): void {
    fillPill(
      ctx,
      r,
      selected ? 'rgba(130, 86, 18, 0.95)' : enabled ? 'rgba(38, 28, 20, 0.95)' : 'rgba(26, 20, 16, 0.88)',
      selected ? '#fde047' : enabled ? accent : 'rgba(120, 113, 108, 0.35)',
      9
    );

    if (elementBadge) {
      const er: Rect = { x: r.x + r.w - 19, y: r.y + 3, w: 16, h: 15 };
      fillPill(ctx, er, 'rgba(15, 10, 7, 0.88)', elementBadge.color, 4);
      drawCenteredText(
        ctx,
        elementBadge.label,
        er.x + er.w * 0.5,
        er.y + er.h * 0.5,
        `700 9px ${FONT_FAMILY}`,
        elementBadge.color
      );
    }

    const img = assets.get(assetKey);
    const spriteAreaH = Math.max(36, r.h - 38);
    if (img) {
      const iw = img.naturalWidth || img.width || 1;
      const ih = img.naturalHeight || img.height || 1;
      const maxW = r.w - 10;
      const maxH = spriteAreaH;
      const scale = Math.min(maxW / iw, maxH / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      ctx.save();
      if (!enabled) ctx.globalAlpha = 0.45;
      ctx.drawImage(img, r.x + (r.w - dw) * 0.5, r.y + 4 + (maxH - dh) * 0.5, dw, dh);
      ctx.restore();
    } else {
      drawCenteredText(
        ctx,
        title.slice(0, 2),
        r.x + r.w * 0.5,
        r.y + 4 + spriteAreaH * 0.5,
        `700 14px ${FONT_FAMILY}`,
        enabled ? '#fde68a' : '#78716c'
      );
    }

    drawCenteredText(
      ctx,
      title,
      r.x + r.w * 0.5,
      r.y + r.h - 24,
      `700 11px ${FONT_FAMILY}`,
      enabled ? '#fffbeb' : '#a8a29e',
      r.w - 6
    );
    drawCenteredText(
      ctx,
      badge ?? costText,
      r.x + r.w * 0.5,
      r.y + r.h - 10,
      `600 10px ${FONT_FAMILY}`,
      badge ? '#fca5a5' : enabled ? '#fbbf24' : '#78716c',
      r.w - 6
    );
  }

  private toggleBuildingCard(id: BuildingId): void {
    if (this.game.selection?.kind === 'building' && this.game.selection.id === id) {
      this.game.selection = null;
      sound.playClick();
      return;
    }
    const check = this.game.canPlaceBuilding(id);
    if (!check.ok) {
      this.game.showToast(check.reason ?? '暂不可建造', 1.8);
      return;
    }
    this.game.selection = { kind: 'building', id };
    this.game.activeCommanderSkill = null;
    this.game.repositionHeroUid = null;
    this.game.inspect = null;
    sound.playClick();
  }

  private toggleHeroCard(id: HeroId): void {
    if (this.game.selection?.kind === 'hero' && this.game.selection.id === id) {
      this.game.selection = null;
      sound.playClick();
      return;
    }
    const check = this.game.canPlaceHero(id);
    if (!check.ok) {
      this.game.showToast(check.reason ?? '暂不可出阵', 1.8);
      return;
    }
    this.game.selection = { kind: 'hero', id };
    this.game.activeCommanderSkill = null;
    this.game.repositionHeroUid = null;
    this.game.inspect = null;
    sound.playClick();
  }

  // ==================== Fullscreen Canvas Modals ====================

  private renderTitleStageSelect(ctx: CanvasRenderingContext2D, timeSec: number): void {
    ctx.fillStyle = 'rgba(10, 7, 5, 0.88)';
    ctx.fillRect(0, 0, this.width, this.height);

    const safeTop = Math.max(18, this.metrics.menuButton ? this.metrics.menuButton.bottom + 8 : this.metrics.safeArea.top + 16);
    const padX = 16;
    const panelW = this.width - padX * 2;

    // Title Header
    drawCenteredText(
      ctx,
      '烽火三国：阵防奇谋',
      this.width * 0.5,
      safeTop + 16,
      `800 24px ${FONT_FAMILY}`,
      '#fde68a',
      panelW
    );
    drawCenteredText(
      ctx,
      '五路阵防 · 竖屏单手畅玩 · 五行合体奇谋',
      this.width * 0.5,
      safeTop + 42,
      `500 12px ${FONT_FAMILY}`,
      '#d6c3a5',
      panelW
    );

    // Difficulty Selector Pills
    const diffY = safeTop + 60;
    const diffGap = 8;
    const diffW = Math.floor((panelW - diffGap * 2) / 3);
    DIFFICULTY_LIST.forEach((d, idx) => {
      const dr: Rect = { x: padX + idx * (diffW + diffGap), y: diffY, w: diffW, h: 30 };
      const active = this.selectedDifficulty === d.id;
      fillPill(
        ctx,
        dr,
        active ? 'rgba(180, 115, 22, 0.92)' : 'rgba(34, 24, 17, 0.9)',
        active ? '#fde047' : 'rgba(212, 168, 83, 0.3)',
        8
      );
      drawCenteredText(
        ctx,
        d.shortLabel,
        dr.x + dr.w * 0.5,
        dr.y + dr.h * 0.5,
        `700 12px ${FONT_FAMILY}`,
        active ? '#1a1106' : '#e7d5b5'
      );
      this.pushHit(`diff_${d.id}`, dr, () => {
        this.selectedDifficulty = d.id;
        this.game.setDifficulty(d.id);
        sound.playClick();
      });
    });

    // Core 4 Main Story Stage Cards (Hulao, Bowang, Changban, Chibi) + Viral Endgame Challenges Strip (Phase 3.4)
    const stages = getMainStoryCampaigns();
    const listTop = diffY + 40;
    const endgameH = 56;
    const ctaAreaH = 62 + endgameH + this.bottomSafeInset;
    const availListH = Math.max(200, this.height - listTop - ctaAreaH);
    const cardGap = 8;
    const cardH = Math.min(82, Math.floor((availListH - cardGap * (stages.length - 1)) / stages.length));

    stages.forEach((camp, idx) => {
      const cy = listTop + idx * (cardH + cardGap);
      const cardR: Rect = { x: padX, y: cy, w: panelW, h: cardH };
      const unlocked = saveStore.isCampaignUnlocked(camp.id);
      const rec = saveStore.getRecord(camp.id);
      const selected = this.selectedTitleStageId === camp.id;

      fillPill(
        ctx,
        cardR,
        selected ? 'rgba(68, 44, 20, 0.96)' : unlocked ? 'rgba(30, 22, 16, 0.92)' : 'rgba(20, 16, 14, 0.85)',
        selected ? '#fde047' : unlocked ? 'rgba(212, 168, 83, 0.42)' : 'rgba(120, 113, 108, 0.3)',
        12
      );

      // Left stage name + rule
      const titleColor = unlocked ? '#fffbeb' : '#78716c';
      drawLeftText(
        ctx,
        unlocked ? camp.name : `🔒 ${camp.name}`,
        cardR.x + 12,
        cardR.y + 20,
        `700 14px ${FONT_FAMILY}`,
        titleColor,
        cardR.w - 92
      );

      const ruleLine = unlocked
        ? camp.victoryRuleLabelZh ?? camp.subtitle
        : saveStore.getCampaignUnlockHint(camp.id).zh;
      drawLeftText(
        ctx,
        ruleLine,
        cardR.x + 12,
        cardR.y + 42,
        `500 11px ${FONT_FAMILY}`,
        unlocked ? '#d6c3a5' : '#a8a29e',
        cardR.w - 24
      );

      if (cardH >= 74 && camp.threeStarHintZh) {
        drawLeftText(
          ctx,
          camp.threeStarHintZh,
          cardR.x + 12,
          cardR.y + cardH - 16,
          `600 10px ${FONT_FAMILY}`,
          unlocked ? '#fbbf24' : '#78716c',
          cardR.w - 24
        );
      }

      // Top-right star rating
      const starsStr = '★'.repeat(rec.stars) + '☆'.repeat(3 - rec.stars);
      drawCenteredText(
        ctx,
        starsStr,
        cardR.x + cardR.w - 40,
        cardR.y + 20,
        `700 14px ${FONT_FAMILY}`,
        rec.stars > 0 ? '#fbbf24' : '#57534e'
      );

      this.pushHit(`stage_${camp.id}`, cardR, () => {
        if (!unlocked) {
          this.game.showToast(saveStore.getCampaignUnlockHint(camp.id).zh, 2.2);
          return;
        }
        this.selectedTitleStageId = camp.id;
        sound.playClick();
      });
    });

    // Viral Video-Channels Endgame Challenges ("残局试炼") above Start CTA (Phase 3.4)
    const endgameY = this.height - this.bottomSafeInset - 52 - 54;
    const egGap = 8;
    const egW = Math.floor((panelW - egGap) * 0.5);
    ENDGAME_CHALLENGES.forEach((eg, idx) => {
      const er: Rect = { x: padX + idx * (egW + egGap), y: endgameY, w: egW, h: 44 };
      fillPill(ctx, er, 'rgba(92, 26, 18, 0.94)', '#fb923c', 10);
      drawCenteredText(
        ctx,
        `🔥 残局·${eg.shortTitle}`,
        er.x + er.w * 0.5,
        er.y + 16,
        `700 11px ${FONT_FAMILY}`,
        '#ffedd5',
        er.w - 10
      );
      drawCenteredText(
        ctx,
        '15秒极限逆袭 ▶',
        er.x + er.w * 0.5,
        er.y + 32,
        `600 9.5px ${FONT_FAMILY}`,
        '#fde047',
        er.w - 10
      );
      this.pushHit(`endgame_${eg.id}`, er, () => {
        this.startEndgame(eg.id);
      });
    });

    // Primary Start CTA strictly above bottom safe inset
    const pulse = 0.92 + 0.08 * Math.sin(timeSec * 4);
    const startRect: Rect = {
      x: padX,
      y: this.height - this.bottomSafeInset - 52,
      w: panelW,
      h: 46
    };
    fillPill(ctx, startRect, `rgba(202, 138, 4, ${pulse.toFixed(2)})`, '#fef08a', 12);
    const selCamp = stages.find((s) => s.id === this.selectedTitleStageId) ?? stages[0];
    drawCenteredText(
      ctx,
      `⚔ 出征 · ${selCamp.name.replace(/^第[一二三四]关\s*·\s*/, '')}`,
      startRect.x + startRect.w * 0.5,
      startRect.y + startRect.h * 0.5,
      `800 16px ${FONT_FAMILY}`,
      '#1a1106'
    );
    this.pushHit('btn_start_stage', startRect, () => {
      this.startStage(selCamp.id);
    });
  }

  private renderStratagemModal(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = 'rgba(8, 6, 4, 0.84)';
    ctx.fillRect(0, 0, this.width, this.height);

    const padX = 18;
    const panelW = this.width - padX * 2;
    const topY = Math.max(84, this.topHudBottom + 16);

    drawCenteredText(
      ctx,
      '军师献策 · 三选其一',
      this.width * 0.5,
      topY,
      `800 20px ${FONT_FAMILY}`,
      '#fde68a'
    );
    drawCenteredText(
      ctx,
      '本局持续生效的奇谋增益',
      this.width * 0.5,
      topY + 24,
      `500 12px ${FONT_FAMILY}`,
      '#d6c3a5'
    );

    const choices = this.game.stratagemChoices;
    const cardH = 104;
    const gap = 12;
    choices.forEach((choice, idx) => {
      const cy = topY + 48 + idx * (cardH + gap);
      const r: Rect = { x: padX, y: cy, w: panelW, h: cardH };
      fillPill(ctx, r, 'rgba(36, 25, 17, 0.96)', '#d4a853', 12);
      drawLeftText(
        ctx,
        `${choice.name}  [${choice.tag}]`,
        r.x + 14,
        r.y + 26,
        `700 15px ${FONT_FAMILY}`,
        '#fde68a',
        r.w - 28
      );
      drawLeftText(
        ctx,
        choice.desc,
        r.x + 14,
        r.y + 56,
        `500 12px ${FONT_FAMILY}`,
        '#f5e6c8',
        r.w - 28
      );
      drawLeftText(
        ctx,
        '点击选用此策 ▶',
        r.x + 14,
        r.y + 84,
        `700 11px ${FONT_FAMILY}`,
        '#4ade80'
      );
      this.pushHit(`strat_${choice.id}`, r, () => {
        this.game.pickStratagem(choice.id);
      });
    });
  }

  private renderPauseModal(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = 'rgba(8, 6, 4, 0.78)';
    ctx.fillRect(0, 0, this.width, this.height);

    const boxW = Math.min(310, this.width - 40);
    const boxH = 266;
    const box: Rect = {
      x: (this.width - boxW) * 0.5,
      y: (this.height - boxH) * 0.5,
      w: boxW,
      h: boxH
    };
    fillPill(ctx, box, 'rgba(28, 20, 14, 0.97)', '#d4a853', 14);
    drawCenteredText(ctx, '军情暂歇', box.x + box.w * 0.5, box.y + 30, `800 19px ${FONT_FAMILY}`, '#fde68a');

    const buttons: Array<{ id: string; label: string; bg: string; fg: string; onTap: () => void }> = [
      {
        id: 'pause_resume',
        label: '▶ 继续征战',
        bg: 'rgba(202, 138, 4, 0.95)',
        fg: '#1a1106',
        onTap: () => {
          this.overlay = 'none';
          this.game.paused = false;
          sound.playClick();
        }
      },
      {
        id: 'pause_restart',
        label: '↻ 重新本关',
        bg: 'rgba(56, 38, 24, 0.95)',
        fg: '#fffbeb',
        onTap: () => {
          this.overlay = 'none';
          this.game.restartCurrentMatch();
          this.game.paused = false;
          this.portraitPanX = 0;
          this.targetPortraitPanX = 0;
          sound.playClick();
        }
      },
      {
        id: 'pause_mute',
        label: sound.isMuted() ? '🔊 开启声音' : '🔇 静音模式',
        bg: 'rgba(56, 38, 24, 0.95)',
        fg: '#fffbeb',
        onTap: () => {
          sound.setMuted(!sound.isMuted());
        }
      },
      {
        id: 'pause_title',
        label: '返回战役选关',
        bg: 'rgba(127, 29, 29, 0.88)',
        fg: '#fee2e2',
        onTap: () => {
          this.game.exitToTitle();
          this.overlay = 'title';
          sound.playClick();
        }
      }
    ];

    buttons.forEach((btn, idx) => {
      const r: Rect = {
        x: box.x + 22,
        y: box.y + 58 + idx * 48,
        w: box.w - 44,
        h: 38
      };
      fillPill(ctx, r, btn.bg, 'rgba(253, 224, 71, 0.45)', 10);
      drawCenteredText(ctx, btn.label, r.x + r.w * 0.5, r.y + r.h * 0.5, `700 14px ${FONT_FAMILY}`, btn.fg);
      this.pushHit(btn.id, r, btn.onTap);
    });
  }

  private renderMockAdModal(
    ctx: CanvasRenderingContext2D,
    mockAd: { title: string; remainingSec: number; totalSec: number }
  ): void {
    ctx.fillStyle = 'rgba(4, 3, 2, 0.92)';
    ctx.fillRect(0, 0, this.width, this.height);
    const boxW = Math.min(320, this.width - 36);
    const boxH = 210;
    const box: Rect = {
      x: (this.width - boxW) * 0.5,
      y: (this.height - boxH) * 0.5,
      w: boxW,
      h: boxH
    };
    fillPill(ctx, box, 'rgba(24, 18, 13, 0.98)', '#fbbf24', 16);
    drawCenteredText(
      ctx,
      '激励视频体验（开发 Mock 模式）',
      box.x + box.w * 0.5,
      box.y + 30,
      `700 14px ${FONT_FAMILY}`,
      '#fde68a'
    );
    drawCenteredText(
      ctx,
      mockAd.title,
      box.x + box.w * 0.5,
      box.y + 66,
      `700 13px ${FONT_FAMILY}`,
      '#fffbeb',
      box.w - 24
    );

    const barW = box.w - 44;
    const barX = box.x + 22;
    const barY = box.y + 98;
    const prog = Math.max(0, Math.min(1, 1 - mockAd.remainingSec / Math.max(0.1, mockAd.totalSec)));
    fillPill(ctx, { x: barX, y: barY, w: barW, h: 14 }, 'rgba(50, 38, 28, 0.95)', 'rgba(253, 224, 71, 0.4)', 7);
    if (prog > 0) {
      drawRoundRect(ctx, barX + 2, barY + 2, Math.max(6, (barW - 4) * prog), 10, 5);
      ctx.fillStyle = '#fbbf24';
      ctx.fill();
    }
    drawCenteredText(
      ctx,
      `奖励发放倒计时：${mockAd.remainingSec.toFixed(1)}s`,
      box.x + box.w * 0.5,
      box.y + 132,
      `600 12px ${FONT_FAMILY}`,
      '#d6c3a5'
    );

    const skipR: Rect = { x: box.x + (box.w - 130) * 0.5, y: box.y + 156, w: 130, h: 34 };
    fillPill(ctx, skipR, 'rgba(68, 46, 32, 0.9)', 'rgba(255,255,255,0.22)', 8);
    drawCenteredText(ctx, '跳过（不领奖）', skipR.x + 65, skipR.y + 17, `600 11px ${FONT_FAMILY}`, '#d6c3a5');
    this.pushHit('mock_ad_skip', skipR, () => {
      wxAdManager.cancelMockAdEarly();
    });
  }

  private renderResultModal(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = 'rgba(8, 6, 4, 0.84)';
    ctx.fillRect(0, 0, this.width, this.height);

    const won = this.game.outcome === 'won';
    const breakdown = this.game.getStarBreakdown();
    const canReviveDefeat = !won && this.game.canOfferRevive();
    const canDoubleLoot = Boolean(this.game.lastBattleLoot && !this.game.doubleRewardClaimedThisMatch);
    const boxW = Math.min(344, this.width - 26);
    const boxH = won ? 446 : canReviveDefeat ? 396 : 352;
    const box: Rect = {
      x: (this.width - boxW) * 0.5,
      y: Math.max(this.topHudBottom * 0.5, (this.height - boxH) * 0.5),
      w: boxW,
      h: boxH
    };

    fillPill(ctx, box, 'rgba(26, 18, 13, 0.97)', won ? '#fbbf24' : '#f87171', 16);
    drawCenteredText(
      ctx,
      won ? '大获全胜' : '城防告破',
      box.x + box.w * 0.5,
      box.y + 28,
      `800 22px ${FONT_FAMILY}`,
      won ? '#fde047' : '#fca5a5'
    );

    if (won) {
      const starsStr = '★'.repeat(this.game.lastStars) + '☆'.repeat(3 - this.game.lastStars);
      drawCenteredText(ctx, starsStr, box.x + box.w * 0.5, box.y + 58, `700 24px ${FONT_FAMILY}`, '#fbbf24');

      const hpMark = breakdown.citadelOk80 ? '✓' : '✕';
      const bossMark = breakdown.stageBossSlain ? '✓' : '✕';
      drawCenteredText(
        ctx,
        `${hpMark} 我城血量 ${Math.round(breakdown.citadelHpRatio * 100)}% (需≥80%)`,
        box.x + box.w * 0.5,
        box.y + 90,
        `600 11.5px ${FONT_FAMILY}`,
        breakdown.citadelOk80 ? '#86efac' : '#fca5a5'
      );
      if (breakdown.hasStageBoss) {
        drawCenteredText(
          ctx,
          `${bossMark} 斩杀本关主将【${breakdown.stageBossNameZh}】`,
          box.x + box.w * 0.5,
          box.y + 109,
          `600 11.5px ${FONT_FAMILY}`,
          breakdown.stageBossSlain ? '#86efac' : '#fca5a5'
        );
      }
      if (breakdown.capReasonZh) {
        drawCenteredText(
          ctx,
          breakdown.capReasonZh,
          box.x + box.w * 0.5,
          box.y + 129,
          `500 10.5px ${FONT_FAMILY}`,
          '#fde68a',
          box.w - 22
        );
      }
    }

    const statsY = won ? box.y + 154 : box.y + 68;
    const loot = this.game.lastBattleLoot;
    const lootLine = loot
      ? `战利品：+${loot.coinsEarned} 铜钱  +${loot.refinedIronEarned} 精铁${this.game.doubleRewardClaimedThisMatch ? ' (已翻倍✓)' : ''}`
      : `击敌 ${this.game.totalKills}  ·  元素反应 ${this.game.stageElementalReactions}`;
    drawCenteredText(
      ctx,
      `斩敌 ${this.game.totalKills}  ·  元素连携 ${this.game.stageElementalReactions}  ·  合体 ${this.game.stageCombosTriggered}`,
      box.x + box.w * 0.5,
      statsY,
      `600 11.5px ${FONT_FAMILY}`,
      '#e7d5b5',
      box.w - 22
    );
    drawCenteredText(
      ctx,
      lootLine,
      box.x + box.w * 0.5,
      statsY + 22,
      `700 12.5px ${FONT_FAMILY}`,
      '#fbbf24',
      box.w - 22
    );

    let btnY = statsY + 44;

    // 1. Defeat IAA REVIVE button (1x per match)
    if (canReviveDefeat) {
      const revR: Rect = { x: box.x + 20, y: btnY, w: box.w - 40, h: 38 };
      fillPill(ctx, revR, 'rgba(185, 28, 28, 0.95)', '#fde047', 10);
      drawCenteredText(
        ctx,
        '▶ 看视频绝境复活（+50%城血·震退敌军）',
        revR.x + revR.w * 0.5,
        revR.y + 19,
        `800 12px ${FONT_FAMILY}`,
        '#fffbeb',
        revR.w - 14
      );
      this.pushHit('res_iaa_revive', revR, () => {
        void this.triggerRewardedPlacement('REVIVE');
      });
      btnY += 44;
    }

    // 2. IAA DOUBLE_REWARD button (1x per settled match)
    if (canDoubleLoot) {
      const dblR: Rect = { x: box.x + 20, y: btnY, w: box.w - 40, h: 36 };
      fillPill(ctx, dblR, 'rgba(21, 128, 61, 0.94)', '#86efac', 10);
      drawCenteredText(
        ctx,
        '▶ 看视频双倍领取铜钱与精铁',
        dblR.x + dblR.w * 0.5,
        dblR.y + 18,
        `700 12.5px ${FONT_FAMILY}`,
        '#f0fdf4'
      );
      this.pushHit('res_iaa_double', dblR, () => {
        void this.triggerRewardedPlacement('DOUBLE_REWARD');
      });
      btnY += 42;
    }

    // 3. Next Main Story Stage CTA (when won)
    const nextId = won && !this.game.activeEndgameChallengeId ? this.game.getNextMainStoryCampaignId() : null;
    if (nextId) {
      const nextR: Rect = { x: box.x + 20, y: btnY, w: box.w - 40, h: 38 };
      fillPill(ctx, nextR, 'rgba(202, 138, 4, 0.96)', '#fef08a', 10);
      drawCenteredText(ctx, '⚔ 挥师下一关', nextR.x + nextR.w * 0.5, nextR.y + 19, `800 14px ${FONT_FAMILY}`, '#1a1106');
      this.pushHit('res_next', nextR, () => {
        wxAdManager.recordMatchCompletedAndMaybeShowInterstitial();
        this.startStage(nextId);
      });
      btnY += 44;
    }

    // 4. Phase 3.3 0.5s Ultra-Fast In-Place Restart + Phase 3.4 Dynamic Share Battle Report (side-by-side)
    const halfGap = 8;
    const halfW = Math.floor((box.w - 40 - halfGap) * 0.5);
    const retryR: Rect = { x: box.x + 20, y: btnY, w: halfW, h: 38 };
    fillPill(
      ctx,
      retryR,
      nextId ? 'rgba(56, 38, 24, 0.95)' : 'rgba(202, 138, 4, 0.96)',
      '#fde047',
      10
    );
    drawCenteredText(
      ctx,
      '↻ 极速重开',
      retryR.x + retryR.w * 0.5,
      retryR.y + 19,
      `700 12.5px ${FONT_FAMILY}`,
      nextId ? '#fffbeb' : '#1a1106'
    );
    this.pushHit('res_retry', retryR, () => {
      this.game.restartCurrentMatch();
      this.overlay = 'none';
      this.portraitPanX = 0;
      this.targetPortraitPanX = 0;
      this.syncBannerScene('battle');
      sound.playClick();
    });

    const shareR: Rect = { x: retryR.x + halfW + halfGap, y: btnY, w: halfW, h: 38 };
    fillPill(ctx, shareR, 'rgba(30, 64, 175, 0.92)', '#93c5fd', 10);
    drawCenteredText(
      ctx,
      '📤 晒战报挑战',
      shareR.x + shareR.w * 0.5,
      shareR.y + 19,
      `700 12.5px ${FONT_FAMILY}`,
      '#eff6ff'
    );
    this.pushHit('res_share', shareR, () => {
      const shortName = this.game.campaign.name.replace(/^第[一二三四]关\s*·\s*/, '');
      const payload = wxBridge.buildBattleReportShare({
        stageId: (this.game.campaign.id as CampaignId) || 'hulao',
        stageShortName: shortName,
        citadelHpPct: Math.round(breakdown.citadelHpRatio * 100),
        won,
        stars: this.game.lastStars,
        challengeId: this.game.activeEndgameChallengeId
      });
      const shared = wxBridge.shareAppMessage(payload);
      this.game.showToast(shared ? '战报卡片已呼起微信分享！' : `战报已生成：${payload.title}`, 2.6);
      sound.playClick();
    });

    btnY += 44;
    const backR: Rect = { x: box.x + 20, y: btnY, w: box.w - 40, h: 34 };
    fillPill(ctx, backR, 'rgba(42, 30, 22, 0.92)', 'rgba(212, 168, 83, 0.4)', 10);
    drawCenteredText(ctx, '返回战役选关', backR.x + backR.w * 0.5, backR.y + 17, `600 12.5px ${FONT_FAMILY}`, '#e7d5b5');
    this.pushHit('res_back', backR, () => {
      wxAdManager.recordMatchCompletedAndMaybeShowInterstitial();
      this.game.exitToTitle();
      this.overlay = 'title';
      this.syncBannerScene('title');
      sound.playClick();
    });
  }
}
