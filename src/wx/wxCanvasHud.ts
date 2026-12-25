import { ACHIEVEMENT_DEFS, AchievementRarity } from '../data/achievements';
import { BUILDING_DEFS, BUILDING_LIST, DIFFICULTY_LIST, DifficultyMode } from '../data/buildings';
import { ALL_STORY_CAMPAIGN_IDS, CAMPAIGNS, TRIAL_CAMPAIGN } from '../data/campaigns';
import { ENDGAME_CHALLENGES } from '../data/endgameChallenges';
import {
  FORGE_COST_COINS,
  GEAR_LIST,
  GEAR_RARITY_META,
  GEAR_SLOT_LABELS,
  formatGearStats
} from '../data/equipment';
import { HERO_DEFS } from '../data/heroes';
import { sound } from '../engine/audio';
import { GameEngine, STAGE_H, VIEW_W } from '../engine/game';
import {
  DAILY_SUPPLY_BASE_COINS,
  DAILY_SUPPLY_BASE_IRON,
  RenderQuality,
  saveStore
} from '../engine/storage';
import { BattleHudSnapshot, buildBattleHudSnapshot } from '../hud/viewModel';
import { platformEnv, TouchEventLike, ViewportMetrics } from '../platform/env';
import { BannerScene, RewardedAdPlacement, wxAdManager } from '../platform/wxAdManager';
import {
  EndgameChallengeId,
  WX_PRIVACY_COMPLIANCE_MANIFEST,
  wxBridge,
  WxLaunchRoute
} from '../platform/wxBridge';
import { AssetKey, assets } from '../render/assets';
import { renderGame } from '../render/canvasRenderer';
import type { BuildingId, CampaignDef, CampaignId, HeroId } from '../types';

type DeckTab = 'buildings' | 'heroes';
type OverlayMode =
  | 'title'
  | 'none'
  | 'pause'
  | 'armory'
  | 'achievements'
  | 'settings'
  | 'codex'
  | 'daily_supply';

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
  zone: 'stage' | 'deck' | 'card_drag' | 'title_scroll' | 'modal_scroll' | 'ui';
  cardKind?: 'building' | 'hero';
  cardId?: BuildingId | HeroId;
  dragMovedToStage?: boolean;
}

const WX_DRAG_FINGER_OFFSET_Y = 46;

const FONT_FAMILY = '"PingFang SC", "Microsoft YaHei", sans-serif';

const ALL_HERO_IDS: HeroId[] = Object.keys(HERO_DEFS) as HeroId[];

const ALL_TITLE_SELECTABLE_IDS: readonly CampaignId[] = [
  ...ALL_STORY_CAMPAIGN_IDS,
  'endless',
  'trial'
] as const;

const ACHIEVEMENT_RARITY_META: Record<AchievementRarity, { label: string; color: string }> = {
  bronze: { label: '铜勋', color: '#d97706' },
  silver: { label: '银勋', color: '#cbd5e1' },
  gold: { label: '金勋', color: '#fbbf24' },
  legendary: { label: '传说', color: '#c084fc' }
};

const RENDER_QUALITY_OPTIONS: ReadonlyArray<{ id: RenderQuality; label: string }> = [
  { id: 'medium', label: '流畅' },
  { id: 'high', label: '高清' },
  { id: 'ultra', label: '极致' }
];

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

function drawRightText(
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
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  if (maxWidth !== undefined) {
    ctx.fillText(text, x, cy, maxWidth);
  } else {
    ctx.fillText(text, x, cy);
  }
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  font: string
): string[] {
  if (!text) return [];
  ctx.font = font;
  const lines: string[] = [];
  const paragraphs = text.split('\n');
  for (const para of paragraphs) {
    let cur = '';
    for (const ch of Array.from(para)) {
      const next = cur + ch;
      if (cur.length > 0 && ctx.measureText(next).width > maxWidth) {
        lines.push(cur);
        cur = ch;
      } else {
        cur = next;
      }
    }
    if (cur.length > 0) lines.push(cur);
  }
  return lines;
}

function drawVerticalScrollbar(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  scrollY: number,
  maxScrollY: number
): void {
  if (maxScrollY <= 2 || rect.h <= 24) return;
  const trackX = rect.x + rect.w - 4;
  const trackY = rect.y + 4;
  const trackH = rect.h - 8;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  drawRoundRect(ctx, trackX, trackY, 3, trackH, 1.5);
  ctx.fill();
  const visibleRatio = rect.h / (rect.h + maxScrollY);
  const thumbH = Math.max(24, Math.min(trackH, trackH * visibleRatio));
  const pct = Math.max(0, Math.min(1, scrollY / maxScrollY));
  const thumbY = trackY + (trackH - thumbH) * pct;
  ctx.fillStyle = 'rgba(251, 191, 36, 0.78)';
  drawRoundRect(ctx, trackX, thumbY, 3, thumbH, 1.5);
  ctx.fill();
}

type StoryCampaign = CampaignDef & { id: CampaignId };

function getAllStoryCampaigns(): StoryCampaign[] {
  const out: StoryCampaign[] = [];
  for (const id of ALL_STORY_CAMPAIGN_IDS) {
    const found = CAMPAIGNS.find((c) => c.id === id);
    if (found) out.push({ ...found, id });
  }
  return out;
}

function getTitleStageDef(id: CampaignId): StoryCampaign {
  if (id === 'trial') {
    return { ...TRIAL_CAMPAIGN, id: 'trial' };
  }
  const found = CAMPAIGNS.find((c) => c.id === id) ?? CAMPAIGNS[0];
  return { ...found, id: (found.id as CampaignId) || 'hulao' };
}

function stripStageNumberPrefix(name: string): string {
  return name.replace(/^第[一二三四五六]关\s*·\s*/, '');
}

/**
 * Pure Canvas 2D zero-DOM portrait single-hand HUD for WeChat MiniGame (v4.0.0 Complete Meta-Loop).
 *
 * - Strictly respects `safeArea` and WeChat top-right capsule `menuButton` bounds.
 * - Supports all 6 Story Chapters, Endless Watch, Warlord Trial, 6 Viral Endgame Challenges,
 *   full Canvas Armory / Achievements / Settings / Tactical Codex / Daily Supply modals,
 *   offscreen threat arrows, 3s Build Undo, Continuous Build Lock, Stratagem Reroll, and explicit Friend Rank upload.
 */
export class WxCanvasHud {
  private readonly game: GameEngine;
  private metrics: ViewportMetrics;

  private width = 390;
  private height = 844;
  private dpr = 2;

  private overlay: OverlayMode = 'title';
  private modalReturnOverlay: OverlayMode = 'title';
  private deckTab: DeckTab = 'buildings';
  private deckScrollX = 0;
  private maxDeckScrollX = 0;

  // Vertical scroll state for Title hub and full-screen Canvas modals (375x667 iPhone SE safe)
  private titleScrollY = 0;
  private maxTitleScrollY = 0;
  private titleScrollRect: Rect = { x: 12, y: 176, w: 366, h: 420 };
  private modalScrollY = 0;
  private maxModalScrollY = 0;
  private modalScrollRect: Rect = { x: 12, y: 112, w: 366, h: 500 };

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
  private chainBuildMode = false;
  private adPausedPrevState = false;
  private lastBannerScene: BannerScene | null = null;
  private extraModesPkgState: 'idle' | 'loading' | 'loaded' | 'unavailable' = 'idle';
  private exportedBackupCode: string | null = null;
  private friendRankUploadedThisResult = false;
  private friendRankBusy = false;

  constructor(game: GameEngine) {
    this.game = game;
    this.metrics = platformEnv.getViewportMetrics();
    this.syncInitialStageSelection();
    this.updateViewportMetrics(this.metrics);
    this.game.systemPaused = true;
    const g = globalThis as unknown as { __SANGUO_WX_PKG_EXTRA_MODES_READY__?: boolean };
    if (g?.__SANGUO_WX_PKG_EXTRA_MODES_READY__) {
      this.extraModesPkgState = 'loaded';
    }
    this.syncBannerScene('title');
  }

  private openModal(mode: OverlayMode, returnTo: OverlayMode = this.overlay): void {
    this.modalReturnOverlay = returnTo;
    this.overlay = mode;
    this.modalScrollY = 0;
    this.maxModalScrollY = 0;
    if (mode !== 'settings') {
      this.exportedBackupCode = null;
    }
    sound.playClick();
  }

  private closeModal(): void {
    this.overlay = this.modalReturnOverlay;
    sound.playClick();
  }

  private isChibiCleared(): boolean {
    const rec = saveStore.getRecord('chibi');
    return rec.clears > 0 || rec.stars > 0;
  }

  private async loadExtraModesSubpackage(): Promise<void> {
    if (this.extraModesPkgState === 'loading' || this.extraModesPkgState === 'loaded') return;
    this.extraModesPkgState = 'loading';
    sound.playClick();
    const ok = await wxBridge.loadSubpackage('pkg_extra_modes');
    if (ok) {
      this.extraModesPkgState = 'loaded';
      this.game.showToast('✓ 扩展资源分包 pkg_extra_modes 已加载就绪！', 2.6);
    } else {
      this.extraModesPkgState = 'unavailable';
      this.game.showToast('扩展资源包已就绪（微信真机自动按需拉取 pkg_extra_modes）', 2.6);
    }
  }

  private claimDailySupplyFree(): void {
    if (!saveStore.canClaimDailySupply()) {
      this.game.showToast('今日每日军饷已领取，明日再来！', 2.2);
      return;
    }
    const res = saveStore.claimDailySupply(false);
    if (res.claimed) {
      sound.playCoin();
      this.game.showToast(
        `🎁 每日军饷到账：+${res.coinsGranted} 铜钱，+${res.refinedIronGranted} 精铁！`,
        2.8
      );
      wxBridge.trackEvent('daily_supply_claim', { doubled: false });
      this.closeModal();
    }
  }

  private async claimDailySupplyDoubled(): Promise<void> {
    if (!saveStore.canClaimDailySupply() || wxAdManager.isRewardedBusy()) return;
    const adRes = await wxAdManager.showRewardedVideo('DOUBLE_REWARD');
    if (!adRes.completed) return;
    const res = saveStore.claimDailySupply(true);
    if (res.claimed) {
      sound.playCoin();
      this.game.showToast(
        `🎁 双倍每日军饷到账：+${res.coinsGranted} 铜钱，+${res.refinedIronGranted} 精铁！`,
        3.0
      );
      wxBridge.trackEvent('daily_supply_claim', { doubled: true });
      this.closeModal();
    }
  }

  private async uploadFriendRankScore(): Promise<void> {
    if (this.friendRankBusy) return;
    this.friendRankBusy = true;
    sound.playClick();
    try {
      const endlessWave = saveStore.data.bestEndlessWave;
      const trialSec = saveStore.data.bestTrialTimeSec ?? 0;
      const res = await wxBridge.postFriendRankScore(endlessWave, trialSec);
      this.friendRankUploadedThisResult = true;
      this.game.showToast(
        res.ok
          ? `🏆 好友榜已更新（无尽 ${res.endlessWave}波 · 试炼 ${res.trialBestSec}s）！`
          : `🏆 战绩已记录（无尽 ${res.endlessWave}波 · 微信真机自动同步好友榜）`,
        2.8
      );
    } finally {
      this.friendRankBusy = false;
    }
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
    this.friendRankUploadedThisResult = false;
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
      (ALL_TITLE_SELECTABLE_IDS as readonly string[]).includes(last) &&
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
    if (stageId === 'trial') {
      this.game.startTrialMode();
    } else {
      this.game.startCampaign(stageId, true);
    }
    this.game.systemPaused = false;
    this.game.paused = false;
    this.overlay = 'none';
    this.friendRankUploadedThisResult = false;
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
      if (this.game.toastTimer > 0) {
        this.game.toastTimer = Math.max(0, this.game.toastTimer - clampedDt);
      }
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
    const mockAdActive = Boolean(wxAdManager.getMockOverlay()?.active);
    const inModal =
      mockAdActive ||
      this.overlay !== 'none' ||
      this.game.awaitingStratagem ||
      this.game.outcome !== 'playing';

    let zone: ActivePointer['zone'] = 'ui';
    let cardKind: 'building' | 'hero' | undefined;
    let cardId: BuildingId | HeroId | undefined;
    if (!mockAdActive && this.overlay === 'title' && pointInRect(x, y, this.titleScrollRect)) {
      zone = 'title_scroll';
    } else if (
      !mockAdActive &&
      (this.overlay === 'armory' ||
        this.overlay === 'achievements' ||
        this.overlay === 'settings' ||
        this.overlay === 'codex') &&
      pointInRect(x, y, this.modalScrollRect)
    ) {
      zone = 'modal_scroll';
    } else if (!inModal) {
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
    const dy = pt.clientY - p.lastY;
    const dyTotal = pt.clientY - p.startY;
    const dxTotal = pt.clientX - p.startX;
    const totalDist = Math.hypot(dxTotal, dyTotal);
    if (totalDist > 10) {
      p.moved = true;
    }
    p.lastX = pt.clientX;
    p.lastY = pt.clientY;

    if (!p.moved) return;

    if (p.zone === 'title_scroll') {
      this.titleScrollY = Math.max(0, Math.min(this.maxTitleScrollY, this.titleScrollY - dy));
      return;
    }
    if (p.zone === 'modal_scroll') {
      this.modalScrollY = Math.max(0, Math.min(this.maxModalScrollY, this.modalScrollY - dy));
      return;
    }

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
          const keepSel = this.game.selection?.kind === 'building' && this.chainBuildMode;
          this.game.placeOnTile(cell.row, cell.col, keepSel);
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
      const keepSel = this.game.selection?.kind === 'building' && this.chainBuildMode;
      this.game.handleCanvasClick(world.x, world.y, keepSel);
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

  private pushClippedHit(id: string, rect: Rect, clipRect: Rect, onTap: () => void): void {
    const x1 = Math.max(rect.x, clipRect.x);
    const y1 = Math.max(rect.y, clipRect.y);
    const x2 = Math.min(rect.x + rect.w, clipRect.x + clipRect.w);
    const y2 = Math.min(rect.y + rect.h, clipRect.y + clipRect.h);
    if (x2 - x1 < 4 || y2 - y1 < 4) return;
    this.hitRegions.push({
      id,
      rect: { x: x1, y: y1, w: x2 - x1, h: y2 - y1 },
      onTap
    });
  }

  render(ctx: CanvasRenderingContext2D, timeSec: number): void {
    this.hitRegions = [];
    this.deckCardRegions = [];

    // Keep restrained Banner visibility strictly synchronized with current scene (NEVER during battle)
    const desiredScene: BannerScene =
      this.overlay === 'title' ||
      this.overlay === 'armory' ||
      this.overlay === 'achievements' ||
      this.overlay === 'settings' ||
      this.overlay === 'daily_supply'
        ? 'title'
        : this.overlay === 'codex'
        ? this.modalReturnOverlay === 'none'
          ? 'battle'
          : 'title'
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

    // 3. Stage Quick-Jump / Offscreen Threat Arrows / Undo / Deploy-Hold / Inspect / Toast Ribbons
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

    // 5. Fullscreen Modals (Mock Ad / Title Hub / Meta Modals / Stratagem / Result / Pause)
    const mockAd = wxAdManager.getMockOverlay();
    if (mockAd?.active) {
      this.renderMockAdModal(ctx, mockAd);
    } else if (this.overlay === 'title') {
      this.renderTitleStageSelect(ctx, timeSec);
    } else if (this.overlay === 'armory') {
      this.renderArmoryModal(ctx);
    } else if (this.overlay === 'achievements') {
      this.renderAchievementsModal(ctx);
    } else if (this.overlay === 'settings') {
      this.renderSettingsModal(ctx);
    } else if (this.overlay === 'codex') {
      this.renderCodexModal(ctx);
    } else if (this.overlay === 'daily_supply') {
      this.renderDailySupplyModal(ctx);
    } else if (this.game.awaitingStratagem) {
      this.renderStratagemModal(ctx);
    } else if (this.game.outcome !== 'playing') {
      this.renderResultModal(ctx);
    } else if (this.overlay === 'pause') {
      this.renderPauseModal(ctx);
    }

    // 6. Floating Modal/Title Toast Banner (ensures feedback on Armory/Settings/Title/Result)
    if (
      !mockAd?.active &&
      (this.overlay !== 'none' || this.game.outcome !== 'playing' || this.game.awaitingStratagem) &&
      this.game.toastTimer > 0 &&
      this.game.toastText
    ) {
      const toastW = Math.min(this.width - 24, 344);
      const toastX = (this.width - toastW) * 0.5;
      const toastY = Math.max(
        14,
        this.metrics.menuButton ? this.metrics.menuButton.bottom + 8 : this.metrics.safeArea.top + 12
      );
      fillPill(ctx, { x: toastX, y: toastY, w: toastW, h: 30 }, 'rgba(20, 14, 9, 0.96)', '#fbbf24', 9);
      drawCenteredText(
        ctx,
        this.game.toastText,
        toastX + toastW * 0.5,
        toastY + 15,
        `700 11.5px ${FONT_FAMILY}`,
        '#fef3c7',
        toastW - 18
      );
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
      lowPower: this.game.displaySettings.quality === 'medium',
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

    // Row 1: Pause/Menu + Stage/Wave + Speed + Codex(?) + Audio (ALL strictly <= safeRightX!)
    const padX = 8;
    const pauseRect: Rect = { x: padX, y: row1Y + 1, w: 32, h: row1H - 2 };
    fillPill(ctx, pauseRect, 'rgba(56, 38, 24, 0.92)', 'rgba(212, 168, 83, 0.55)', 8);
    drawCenteredText(
      ctx,
      this.overlay === 'pause' ? '▶' : '⏸',
      pauseRect.x + pauseRect.w * 0.5,
      pauseRect.y + pauseRect.h * 0.5,
      `700 13px ${FONT_FAMILY}`,
      '#f5e6c8'
    );
    if (this.overlay === 'none' || this.overlay === 'pause') {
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

    const muteW = 30;
    const codexW = 28;
    const speedW = 36;
    const muteRect: Rect = { x: safeRightX - muteW, y: row1Y + 1, w: muteW, h: row1H - 2 };
    const codexRect: Rect = { x: muteRect.x - 4 - codexW, y: row1Y + 1, w: codexW, h: row1H - 2 };
    const speedRect: Rect = { x: codexRect.x - 4 - speedW, y: row1Y + 1, w: speedW, h: row1H - 2 };

    const stagePillX = pauseRect.x + pauseRect.w + 5;
    const stagePillW = Math.max(82, speedRect.x - 5 - stagePillX);
    const stagePill: Rect = { x: stagePillX, y: row1Y + 1, w: stagePillW, h: row1H - 2 };
    fillPill(ctx, stagePill, 'rgba(34, 24, 17, 0.9)', 'rgba(212, 168, 83, 0.35)', 8);

    const waveDisplay = this.game.campaign.isEndless
      ? `${snap.stageShortName} 第${this.game.endlessWaveNum}波`
      : `${snap.stageShortName} ${snap.waveCurrent}/${snap.waveTotal}波`;
    drawCenteredText(
      ctx,
      waveDisplay,
      stagePill.x + stagePill.w * 0.5,
      stagePill.y + stagePill.h * 0.5,
      `700 11.5px ${FONT_FAMILY}`,
      '#fde68a',
      stagePill.w - 8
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
      `700 10.5px ${FONT_FAMILY}`,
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

    // Tactical Codex quick button (`?`) accessible directly during battle
    fillPill(ctx, codexRect, 'rgba(30, 58, 95, 0.92)', 'rgba(96, 165, 250, 0.65)', 8);
    drawCenteredText(
      ctx,
      '?',
      codexRect.x + codexRect.w * 0.5,
      codexRect.y + codexRect.h * 0.5,
      `800 13px ${FONT_FAMILY}`,
      '#dbeafe'
    );
    if (this.overlay === 'none' || this.overlay === 'pause') {
      this.pushHit('btn_top_codex', codexRect, () => {
        this.openModal('codex', this.overlay);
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
      `700 12.5px ${FONT_FAMILY}`,
      '#f5e6c8'
    );
    if (this.overlay === 'none' || this.overlay === 'pause') {
      this.pushHit('btn_mute', muteRect, () => {
        sound.setMuted(!sound.isMuted());
      });
    }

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
      bannerText =
        this.game.selection.kind === 'building' && this.chainBuildMode
          ? `🔒 连建中：连续点击空地部署【${selName}】`
          : `点击战场空格部署【${selName}】（滑动屏幕可移动视野）`;
      bannerBorder = this.game.selection.kind === 'building' && this.chainBuildMode ? '#4ade80' : '#fde047';
    } else {
      const tut = this.game.getTutorialHint();
      if (tut) {
        bannerText = `${tut.badge}：${tut.text}`;
        bannerBorder = '#4ade80';
      }
    }

    if (bannerText) {
      const hasCancelableTarget = Boolean(
        this.game.activeCommanderSkill ||
          this.game.repositionHeroUid !== null ||
          this.game.selection
      );
      const cancelW = hasCancelableTarget ? 54 : 0;
      const bw = Math.min(this.width - 16, 360);
      const bx = (this.width - bw) * 0.5;
      const by = hasStreakRow ? nextRibbonY + 26 : nextRibbonY;
      const textAreaW = bw - (hasCancelableTarget ? cancelW + 6 : 0);
      fillPill(ctx, { x: bx, y: by, w: textAreaW, h: 26 }, 'rgba(15, 10, 7, 0.84)', bannerBorder, 7);
      drawCenteredText(
        ctx,
        bannerText,
        bx + textAreaW * 0.5,
        by + 13,
        `600 11px ${FONT_FAMILY}`,
        '#fef3c7',
        textAreaW - 14
      );
      if (hasCancelableTarget) {
        const cancelR: Rect = { x: bx + textAreaW + 4, y: by, w: cancelW, h: 26 };
        fillPill(ctx, cancelR, 'rgba(127, 29, 29, 0.92)', '#fca5a5', 7);
        drawCenteredText(
          ctx,
          '✕ 取消',
          cancelR.x + cancelR.w * 0.5,
          cancelR.y + cancelR.h * 0.5,
          `700 10.5px ${FONT_FAMILY}`,
          '#fef2f2',
          cancelW - 6
        );
        this.pushHit('btn_cancel_targeting', cancelR, () => {
          this.game.cancelTargeting();
          this.chainBuildMode = false;
          sound.playClick();
        });
      }
    }

    // 3b. Offscreen Enemy / Boss / Fire Sapper Red Edge Warning Arrows (tap to jump portrait camera directly to threat)
    const visW = this.getVisibleWorldWidth();
    const leftBound = this.portraitPanX + 12;
    const rightBound = this.portraitPanX + visW - 12;
    let leftCount = 0;
    let leftHasBoss = false;
    let leftHasSapper = false;
    let leftThreatX = Number.POSITIVE_INFINITY;
    let rightCount = 0;
    let rightHasBoss = false;
    let rightHasSapper = false;
    let rightThreatX = Number.POSITIVE_INFINITY;

    for (const e of this.game.enemies) {
      if (e.hp <= 0) continue;
      const isArmedSapper = e.kind === 'fire_sapper' && !e.sapperDefused && e.stunTimer <= 0 && e.statuses.water <= 0;
      if (e.x < leftBound) {
        leftCount++;
        if (e.isBoss) {
          leftHasBoss = true;
          leftThreatX = e.x;
        } else if (!leftHasBoss && isArmedSapper) {
          leftHasSapper = true;
          leftThreatX = e.x;
        } else if (!leftHasBoss && !leftHasSapper && e.x < leftThreatX) {
          leftThreatX = e.x;
        }
      } else if (e.x > rightBound) {
        rightCount++;
        if (e.isBoss) {
          rightHasBoss = true;
          rightThreatX = e.x;
        } else if (!rightHasBoss && isArmedSapper) {
          rightHasSapper = true;
          rightThreatX = e.x;
        } else if (!rightHasBoss && !rightHasSapper && e.x < rightThreatX) {
          rightThreatX = e.x;
        }
      }
    }

    const edgeArrowY = r.y + Math.round(r.h * 0.46) - 14;
    const edgePulse = 0.78 + 0.22 * Math.sin(timeSec * 8);
    if (leftCount > 0 && Number.isFinite(leftThreatX)) {
      const lw = leftHasBoss ? 74 : leftHasSapper ? 82 : 76;
      const lr: Rect = { x: r.x + 6, y: edgeArrowY, w: lw, h: 28 };
      fillPill(
        ctx,
        lr,
        `rgba(185, 28, 28, ${edgePulse.toFixed(2)})`,
        leftHasBoss ? '#fde047' : leftHasSapper ? '#fb923c' : '#fca5a5',
        14
      );
      drawCenteredText(
        ctx,
        leftHasBoss ? '◀ 👑Boss' : leftHasSapper ? '◀ 💣火工兵' : `◀ 敌军×${leftCount}`,
        lr.x + lr.w * 0.5,
        lr.y + lr.h * 0.5,
        `800 10.5px ${FONT_FAMILY}`,
        leftHasBoss ? '#fef08a' : '#fff1f2',
        lr.w - 8
      );
      const targetX = leftThreatX;
      this.pushHit('edge_warn_left', lr, () => {
        this.jumpCameraToWorldX(targetX);
        sound.playClick();
      });
    }
    if (rightCount > 0 && Number.isFinite(rightThreatX)) {
      const rw = rightHasBoss ? 74 : rightHasSapper ? 82 : 76;
      const rr: Rect = { x: r.x + r.w - rw - 6, y: edgeArrowY, w: rw, h: 28 };
      fillPill(
        ctx,
        rr,
        `rgba(185, 28, 28, ${edgePulse.toFixed(2)})`,
        rightHasBoss ? '#fde047' : rightHasSapper ? '#fb923c' : '#fca5a5',
        14
      );
      drawCenteredText(
        ctx,
        rightHasBoss ? '👑Boss ▶' : rightHasSapper ? '💣火工兵 ▶' : `敌军×${rightCount} ▶`,
        rr.x + rr.w * 0.5,
        rr.y + rr.h * 0.5,
        `800 10.5px ${FONT_FAMILY}`,
        rightHasBoss ? '#fef08a' : '#fff1f2',
        rr.w - 8
      );
      const targetX = rightThreatX;
      this.pushHit('edge_warn_right', rr, () => {
        this.jumpCameraToWorldX(targetX);
        sound.playClick();
      });
    }

    // 3c. 3-Second Free Build Undo Pill (crisp emerald pill at battlefield bottom-left, never overlaps inspect/ult bar)
    const undoInfo = snap.undoBuildInfo;
    if (undoInfo) {
      const hasBottomBar = Boolean(this.game.inspect || snap.canOfferRevive || snap.readyHeroUlt);
      const undoW = 104;
      const undoH = 28;
      const undoY = hasBottomBar
        ? this.stageRect.y + this.stageRect.h - (this.game.inspect ? 82 : 76)
        : this.stageRect.y + this.stageRect.h - undoH - 8;
      const undoR: Rect = { x: 8, y: undoY, w: undoW, h: undoH };
      fillPill(ctx, undoR, 'rgba(6, 95, 70, 0.94)', '#34d399', 9);
      drawCenteredText(
        ctx,
        `↩ 撤回 ${undoInfo.remainingSec.toFixed(1)}s`,
        undoR.x + undoR.w * 0.5,
        undoR.y + undoR.h * 0.5,
        `700 11px ${FONT_FAMILY}`,
        '#ecfdf5',
        undoR.w - 8
      );
      this.pushHit('btn_undo_build', undoR, () => {
        this.game.undoLastBuild();
      });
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

      const bldLeftMaxW = Math.max(64, rx - (barRect.x + 14));
      drawLeftText(
        ctx,
        `${def.name} Lv.${b.level}`,
        barRect.x + 10,
        barRect.y + 14,
        `700 12px ${FONT_FAMILY}`,
        '#fde68a',
        bldLeftMaxW
      );
      drawLeftText(
        ctx,
        `耐久 ${Math.ceil(b.hp)}/${b.maxHp}`,
        barRect.x + 10,
        barRect.y + 31,
        `500 10px ${FONT_FAMILY}`,
        '#d6c3a5',
        bldLeftMaxW
      );
      return;
    }

    if (ins.kind === 'hero') {
      const h = this.game.heroes.find((x) => x.uid === ins.uid);
      if (!h) return;
      const def = HERO_DEFS[h.defId];
      fillPill(ctx, barRect, 'rgba(20, 14, 10, 0.94)', def.accentColor, 10);

      const compactHeroBar = this.width < 392;
      const gap = compactHeroBar ? 3 : 4;
      const closeW = 22;
      const retW = compactHeroBar ? 34 : 38;
      const moveW = compactHeroBar ? 34 : 38;
      const stW = compactHeroBar ? 36 : 40;
      const autoW = compactHeroBar ? 34 : 36;
      const healW = compactHeroBar ? 34 : 38;
      const ultW = compactHeroBar ? 40 : 44;

      let rx = barRect.x + barRect.w - closeW - 6;
      const closeR: Rect = { x: rx, y: barRect.y + 8, w: closeW, h: 28 };
      fillPill(ctx, closeR, 'rgba(68, 46, 30, 0.9)', 'rgba(255,255,255,0.2)', 6);
      drawCenteredText(ctx, '✕', closeR.x + closeW * 0.5, closeR.y + 14, `700 11px ${FONT_FAMILY}`, '#e7d5b5');
      this.pushHit('ins_close', closeR, () => {
        this.game.inspect = null;
      });

      rx -= retW + gap;
      const retR: Rect = { x: rx, y: barRect.y + 8, w: retW, h: 28 };
      fillPill(ctx, retR, 'rgba(127, 29, 29, 0.85)', '#f87171', 6);
      drawCenteredText(ctx, '撤退', retR.x + retW * 0.5, retR.y + 14, `700 10.5px ${FONT_FAMILY}`, '#fee2e2', retW - 4);
      this.pushHit('ins_retreat', retR, () => {
        this.game.retreatHero(h.uid);
      });

      rx -= moveW + gap;
      const moveR: Rect = { x: rx, y: barRect.y + 8, w: moveW, h: 28 };
      fillPill(ctx, moveR, 'rgba(30, 64, 175, 0.85)', '#60a5fa', 6);
      drawCenteredText(ctx, '换位', moveR.x + moveW * 0.5, moveR.y + 14, `700 10.5px ${FONT_FAMILY}`, '#dbeafe', moveW - 4);
      this.pushHit('ins_move', moveR, () => {
        this.game.startRepositionHero(h.uid);
      });

      rx -= stW + gap;
      const stR: Rect = { x: rx, y: barRect.y + 8, w: stW, h: 28 };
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
        stR.x + stW * 0.5,
        stR.y + 14,
        `700 10.5px ${FONT_FAMILY}`,
        '#ffffff',
        stW - 4
      );
      this.pushHit('ins_stance', stR, () => {
        this.game.toggleHeroStance(h.uid);
      });

      rx -= autoW + gap;
      const autoR: Rect = { x: rx, y: barRect.y + 8, w: autoW, h: 28 };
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
        autoR.x + autoW * 0.5,
        autoR.y + 14,
        `700 10px ${FONT_FAMILY}`,
        h.autoSkill ? '#dcfce7' : '#d6c3a5',
        autoW - 4
      );
      this.pushHit('ins_hero_auto', autoR, () => {
        this.game.toggleHeroAutoSkill(h.uid);
        sound.playClick();
      });

      const healInfo = this.game.getHeroHealInfo(h.uid);
      if (healInfo && healInfo.needsHeal && h.hp <= h.maxHp * 0.72) {
        rx -= healW + gap;
        const healR: Rect = { x: rx, y: barRect.y + 8, w: healW, h: 28 };
        fillPill(
          ctx,
          healR,
          healInfo.canHeal ? 'rgba(22, 101, 52, 0.95)' : 'rgba(46, 38, 32, 0.88)',
          healInfo.canHeal ? '#4ade80' : 'rgba(255,255,255,0.2)',
          6
        );
        drawCenteredText(ctx, '💊治', healR.x + healW * 0.5, healR.y + 14, `700 10px ${FONT_FAMILY}`, '#dcfce7', healW - 4);
        this.pushHit('ins_hero_heal', healR, () => {
          this.game.healHero(h.uid);
        });
      }

      if (h.rage >= 100) {
        rx -= ultW + gap;
        const ultR: Rect = { x: rx, y: barRect.y + 8, w: ultW, h: 28 };
        fillPill(ctx, ultR, 'rgba(217, 119, 6, 0.96)', '#fef08a', 6);
        drawCenteredText(ctx, '⚡绝技', ultR.x + ultW * 0.5, ultR.y + 14, `700 10px ${FONT_FAMILY}`, '#fffbeb', ultW - 4);
        this.pushHit('ins_hero_ult', ultR, () => {
          this.game.triggerHeroSkill(h.uid);
        });
      }

      const heroLeftMaxW = Math.max(54, rx - (barRect.x + 14));
      drawLeftText(
        ctx,
        `${def.name}·${h.stance === 'guard' ? '守' : '突'}`,
        barRect.x + 9,
        barRect.y + 14,
        `700 11.5px ${FONT_FAMILY}`,
        '#fde68a',
        heroLeftMaxW
      );
      drawLeftText(
        ctx,
        `血${Math.ceil(h.hp)}/${h.maxHp} 怒${Math.floor(h.rage)}%`,
        barRect.x + 9,
        barRect.y + 31,
        `500 9.5px ${FONT_FAMILY}`,
        '#d6c3a5',
        heroLeftMaxW
      );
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

    // Row B: Deck Tabs (`城防建筑` | `三国名将`) + Continuous Build Lock (`连建`) + Cancel / IAA Supply pill
    const tabY = stripY + stripH + 6;
    const tabH = 24;
    const bldTabRect: Rect = { x: padX, y: tabY, w: 80, h: tabH };
    const heroTabRect: Rect = { x: padX + 85, y: tabY, w: 96, h: tabH };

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
      `700 10.5px ${FONT_FAMILY}`,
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
      `三国名将(${availHeroCount})`,
      heroTabRect.x + heroTabRect.w * 0.5,
      heroTabRect.y + tabH * 0.5,
      `700 10.5px ${FONT_FAMILY}`,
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
      const cancelW = 58;
      const cancelRect: Rect = { x: this.width - padX - cancelW, y: tabY, w: cancelW, h: tabH };
      fillPill(ctx, cancelRect, 'rgba(127, 29, 29, 0.9)', '#f87171', 7);
      drawCenteredText(
        ctx,
        '✕取消',
        cancelRect.x + cancelRect.w * 0.5,
        cancelRect.y + tabH * 0.5,
        `700 10.5px ${FONT_FAMILY}`,
        '#fee2e2'
      );
      if (canTapBattle) {
        this.pushHit('btn_cancel_sel', cancelRect, () => {
          this.game.cancelTargeting();
          this.chainBuildMode = false;
          sound.playClick();
        });
      }

      // Continuous Build Lock (`连建`) toggle pill when a building card is selected
      if (this.game.selection?.kind === 'building') {
        const chainW = 68;
        const chainRect: Rect = { x: cancelRect.x - 5 - chainW, y: tabY, w: chainW, h: tabH };
        fillPill(
          ctx,
          chainRect,
          this.chainBuildMode ? 'rgba(21, 128, 61, 0.95)' : 'rgba(46, 35, 24, 0.92)',
          this.chainBuildMode ? '#4ade80' : 'rgba(212, 168, 83, 0.45)',
          7
        );
        drawCenteredText(
          ctx,
          this.chainBuildMode ? '🔒连建:开' : '🔓连建:关',
          chainRect.x + chainRect.w * 0.5,
          chainRect.y + tabH * 0.5,
          `700 10px ${FONT_FAMILY}`,
          this.chainBuildMode ? '#dcfce7' : '#e7d5b5'
        );
        if (canTapBattle) {
          this.pushHit('btn_chain_build', chainRect, () => {
            this.chainBuildMode = !this.chainBuildMode;
            sound.playClick();
            this.game.showToast(
              this.chainBuildMode
                ? '🔒 连建已开启：可连续点击空地快速铺设城防！'
                : '🔓 连建已关闭：单次放置后自动取消选中',
              2.0
            );
          });
        }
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

  private renderModalChrome(
    ctx: CanvasRenderingContext2D,
    title: string,
    subtitle: string,
    closeLabel = '✕ 返回'
  ): { headerBottom: number; padX: number; panelW: number } {
    this.hitRegions = [];
    ctx.fillStyle = 'rgba(10, 7, 5, 0.94)';
    ctx.fillRect(0, 0, this.width, this.height);

    const safeTop = Math.max(
      14,
      this.metrics.menuButton ? this.metrics.menuButton.bottom + 6 : this.metrics.safeArea.top + 12
    );
    const padX = 12;
    const panelW = this.width - padX * 2;
    const closeW = 66;
    const closeR: Rect = { x: this.width - padX - closeW, y: safeTop + 2, w: closeW, h: 30 };

    drawLeftText(
      ctx,
      title,
      padX,
      safeTop + 12,
      `800 18px ${FONT_FAMILY}`,
      '#fde68a',
      panelW - closeW - 10
    );
    drawLeftText(
      ctx,
      subtitle,
      padX,
      safeTop + 31,
      `500 10.5px ${FONT_FAMILY}`,
      '#d6c3a5',
      panelW - closeW - 10
    );

    fillPill(ctx, closeR, 'rgba(68, 46, 30, 0.94)', 'rgba(212, 168, 83, 0.55)', 8);
    drawCenteredText(
      ctx,
      closeLabel,
      closeR.x + closeR.w * 0.5,
      closeR.y + closeR.h * 0.5,
      `700 11.5px ${FONT_FAMILY}`,
      '#fffbeb'
    );
    this.pushHit('modal_close', closeR, () => {
      this.closeModal();
    });

    const headerBottom = safeTop + 46;
    ctx.strokeStyle = 'rgba(212, 168, 83, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, headerBottom - 2);
    ctx.lineTo(this.width - padX, headerBottom - 2);
    ctx.stroke();

    return { headerBottom, padX, panelW };
  }

  private renderTitleStageSelect(ctx: CanvasRenderingContext2D, timeSec: number): void {
    this.hitRegions = [];
    ctx.fillStyle = 'rgba(10, 7, 5, 0.90)';
    ctx.fillRect(0, 0, this.width, this.height);

    const safeTop = Math.max(
      12,
      this.metrics.menuButton ? this.metrics.menuButton.bottom + 4 : this.metrics.safeArea.top + 10
    );
    const padX = 12;
    const panelW = this.width - padX * 2;

    // 1. Compact Header + Treasury Summary
    drawCenteredText(
      ctx,
      '烽火三国：阵防奇谋',
      this.width * 0.5,
      safeTop + 11,
      `800 20px ${FONT_FAMILY}`,
      '#fde68a',
      panelW
    );
    const treasury = saveStore.data.treasury;
    drawCenteredText(
      ctx,
      `五路阵防 · 竖屏单手 · 🪙${treasury.coins}铜钱 · ⚙${treasury.refinedIron}精铁`,
      this.width * 0.5,
      safeTop + 31,
      `500 10.5px ${FONT_FAMILY}`,
      '#d6c3a5',
      panelW
    );

    // 2. Top Utility Strip directly below header: Armory / Achievements / Daily Supply / Settings / Codex
    const utilY = safeTop + 42;
    const utilH = 36;
    const utilGap = 4;
    const achProg = saveStore.getAchievementProgress();
    const canClaimDaily = saveStore.canClaimDailySupply();
    const dailyPulse = canClaimDaily ? 0.86 + 0.14 * Math.sin(timeSec * 5.5) : 1;

    const utilSpecs: Array<{
      id: string;
      weight: number;
      line1: string;
      line2: string;
      bg: string;
      border: string;
      c1: string;
      c2: string;
      onTap: () => void;
    }> = [
      {
        id: 'util_armory',
        weight: 1.42,
        line1: '⚔ 神兵军库',
        line2: `${saveStore.data.ownedGear.length}/${GEAR_LIST.length}·${treasury.coins}钱`,
        bg: 'rgba(56, 36, 18, 0.94)',
        border: '#f59e0b',
        c1: '#fef3c7',
        c2: '#fde047',
        onTap: () => this.openModal('armory', 'title')
      },
      {
        id: 'util_achievements',
        weight: 1.0,
        line1: '🏆 功勋',
        line2: `${achProg.unlockedCount}/${achProg.totalCount}`,
        bg: 'rgba(42, 30, 18, 0.94)',
        border: 'rgba(251, 191, 36, 0.55)',
        c1: '#fef3c7',
        c2: '#fbbf24',
        onTap: () => this.openModal('achievements', 'title')
      },
      {
        id: 'util_daily_supply',
        weight: 1.24,
        line1: '🎁 每日军饷',
        line2: canClaimDaily ? '点击领取!' : '今日已领✓',
        bg: canClaimDaily
          ? `rgba(21, 110, 62, ${dailyPulse.toFixed(2)})`
          : 'rgba(34, 28, 22, 0.9)',
        border: canClaimDaily ? '#4ade80' : 'rgba(168, 162, 158, 0.35)',
        c1: canClaimDaily ? '#ecfdf5' : '#d6c3a5',
        c2: canClaimDaily ? '#fef08a' : '#86efac',
        onTap: () => this.openModal('daily_supply', 'title')
      },
      {
        id: 'util_settings',
        weight: 0.67,
        line1: '⚙',
        line2: '设置',
        bg: 'rgba(38, 30, 24, 0.94)',
        border: 'rgba(212, 168, 83, 0.42)',
        c1: '#f5e6c8',
        c2: '#d6c3a5',
        onTap: () => this.openModal('settings', 'title')
      },
      {
        id: 'util_codex',
        weight: 0.67,
        line1: '❓',
        line2: '图鉴',
        bg: 'rgba(26, 48, 78, 0.94)',
        border: 'rgba(96, 165, 250, 0.6)',
        c1: '#dbeafe',
        c2: '#93c5fd',
        onTap: () => this.openModal('codex', 'title')
      }
    ];

    const utilTotalWeight = utilSpecs.reduce((s, item) => s + item.weight, 0);
    const utilAvailW = panelW - utilGap * (utilSpecs.length - 1);
    let ux = padX;
    utilSpecs.forEach((item, idx) => {
      const w =
        idx === utilSpecs.length - 1
          ? padX + panelW - ux
          : Math.floor((utilAvailW * item.weight) / utilTotalWeight);
      const ur: Rect = { x: ux, y: utilY, w, h: utilH };
      fillPill(ctx, ur, item.bg, item.border, 8);
      drawCenteredText(
        ctx,
        item.line1,
        ur.x + ur.w * 0.5,
        ur.y + 12,
        `700 10px ${FONT_FAMILY}`,
        item.c1,
        ur.w - 6
      );
      drawCenteredText(
        ctx,
        item.line2,
        ur.x + ur.w * 0.5,
        ur.y + 26,
        `600 9px ${FONT_FAMILY}`,
        item.c2,
        ur.w - 6
      );
      this.pushHit(item.id, ur, item.onTap);
      ux += w + utilGap;
    });

    // 3. Difficulty Selector Pills
    const diffY = utilY + utilH + 6;
    const diffH = 26;
    const diffGap = 6;
    const diffW = Math.floor((panelW - diffGap * 2) / 3);
    DIFFICULTY_LIST.forEach((d, idx) => {
      const dr: Rect = {
        x: padX + idx * (diffW + diffGap),
        y: diffY,
        w: idx === 2 ? padX + panelW - (padX + idx * (diffW + diffGap)) : diffW,
        h: diffH
      };
      const active = this.selectedDifficulty === d.id;
      fillPill(
        ctx,
        dr,
        active ? 'rgba(180, 115, 22, 0.94)' : 'rgba(34, 24, 17, 0.9)',
        active ? '#fde047' : 'rgba(212, 168, 83, 0.3)',
        7
      );
      drawCenteredText(
        ctx,
        d.shortLabel,
        dr.x + dr.w * 0.5,
        dr.y + dr.h * 0.5,
        `700 11.5px ${FONT_FAMILY}`,
        active ? '#1a1106' : '#e7d5b5'
      );
      this.pushHit(`diff_${d.id}`, dr, () => {
        this.selectedDifficulty = d.id;
        this.game.setDifficulty(d.id);
        sound.playClick();
      });
    });

    // 4. Vertically Scrollable Complete Hub (6 Story Chapters + Endless + Trial + Subpackage Badge + 6 Viral Endgames)
    const ctaH = 44;
    const ctaY = this.height - this.bottomSafeInset - ctaH - 4;
    const scrollTop = diffY + diffH + 8;
    const scrollH = Math.max(140, ctaY - scrollTop - 8);
    const scrollRect: Rect = { x: padX, y: scrollTop, w: panelW, h: scrollH };
    this.titleScrollRect = scrollRect;

    const storyStages = getAllStoryCampaigns();
    const totalStoryStars = storyStages.reduce((s, c) => s + saveStore.getRecord(c.id).stars, 0);
    const innerW = panelW - 8; // Reserve 8px on right for slim scrollbar

    ctx.save();
    ctx.beginPath();
    ctx.rect(scrollRect.x, scrollRect.y, scrollRect.w, scrollRect.h);
    ctx.clip();

    let cursorY = 2;

    // Section A: 6 Story Chapters
    drawLeftText(
      ctx,
      `📜 主线战役 · 六大战役 (总星数 ★${totalStoryStars}/${storyStages.length * 3})`,
      scrollRect.x + 2,
      scrollRect.y + cursorY + 8 - this.titleScrollY,
      `700 11px ${FONT_FAMILY}`,
      '#fbbf24',
      innerW
    );
    cursorY += 22;

    const storyCardH = 64;
    const cardGap = 7;
    storyStages.forEach((camp) => {
      const cy = scrollRect.y + cursorY - this.titleScrollY;
      const cardR: Rect = { x: scrollRect.x, y: cy, w: innerW, h: storyCardH };
      if (cy + storyCardH >= scrollRect.y - 6 && cy <= scrollRect.y + scrollRect.h + 6) {
        const unlocked = saveStore.isCampaignUnlocked(camp.id);
        const rec = saveStore.getRecord(camp.id);
        const selected = this.selectedTitleStageId === camp.id;

        fillPill(
          ctx,
          cardR,
          selected
            ? 'rgba(72, 46, 20, 0.96)'
            : unlocked
            ? 'rgba(30, 22, 16, 0.92)'
            : 'rgba(20, 16, 14, 0.85)',
          selected
            ? '#fde047'
            : unlocked
            ? 'rgba(212, 168, 83, 0.42)'
            : 'rgba(120, 113, 108, 0.3)',
          11
        );

        drawLeftText(
          ctx,
          unlocked ? camp.name : `🔒 ${camp.name}`,
          cardR.x + 10,
          cardR.y + 17,
          `700 13px ${FONT_FAMILY}`,
          unlocked ? '#fffbeb' : '#78716c',
          cardR.w - 86
        );

        const ruleLine = unlocked
          ? camp.victoryRuleLabelZh ?? camp.subtitle
          : saveStore.getCampaignUnlockHint(camp.id).zh;
        drawLeftText(
          ctx,
          ruleLine,
          cardR.x + 10,
          cardR.y + 36,
          `500 10.5px ${FONT_FAMILY}`,
          unlocked ? '#d6c3a5' : '#a8a29e',
          cardR.w - 20
        );

        if (camp.threeStarHintZh) {
          drawLeftText(
            ctx,
            camp.threeStarHintZh,
            cardR.x + 10,
            cardR.y + 52,
            `600 9.5px ${FONT_FAMILY}`,
            unlocked ? '#fbbf24' : '#78716c',
            cardR.w - 20
          );
        }

        const starsStr = '★'.repeat(rec.stars) + '☆'.repeat(3 - rec.stars);
        drawCenteredText(
          ctx,
          starsStr,
          cardR.x + cardR.w - 36,
          cardR.y + 17,
          `700 13px ${FONT_FAMILY}`,
          rec.stars > 0 ? '#fbbf24' : '#57534e'
        );

        this.pushClippedHit(`stage_${camp.id}`, cardR, scrollRect, () => {
          if (!unlocked) {
            this.game.showToast(saveStore.getCampaignUnlockHint(camp.id).zh, 2.2);
            return;
          }
          this.selectedTitleStageId = camp.id;
          sound.playClick();
        });
      }
      cursorY += storyCardH + cardGap;
    });

    // Section B: Endless Watch (`endless`) & Warlord Trial (`trial`)
    cursorY += 4;
    drawLeftText(
      ctx,
      '🔥 极限挑战 · 无尽烽火 & 无双试炼',
      scrollRect.x + 2,
      scrollRect.y + cursorY + 8 - this.titleScrollY,
      `700 11px ${FONT_FAMILY}`,
      '#fb923c',
      innerW
    );
    cursorY += 22;

    const modeGap = 7;
    const modeW = Math.floor((innerW - modeGap) * 0.5);
    const modeH = 74;
    const modeCards: Array<{
      id: 'endless' | 'trial';
      title: string;
      accent: string;
      bg: string;
      statLine: string;
      subLine: string;
    }> = [
      {
        id: 'endless',
        title: '🔥 无尽烽火',
        accent: '#fb923c',
        bg: 'rgba(66, 26, 18, 0.94)',
        statLine: `最高纪录：第 ${saveStore.data.bestEndlessWave} 波`,
        subLine: '无限波次 · 兵法轮转'
      },
      {
        id: 'trial',
        title: '🎖 无双试炼',
        accent: '#c084fc',
        bg: 'rgba(48, 24, 66, 0.94)',
        statLine: saveStore.data.bestTrialTimeSec
          ? `最快速通：${saveStore.data.bestTrialTimeSec}s`
          : '全12名将 · 四连Boss',
        subLine: '双倍神兵掉率 · 丰厚铜钱'
      }
    ];

    modeCards.forEach((mc, idx) => {
      const mx = scrollRect.x + idx * (modeW + modeGap);
      const my = scrollRect.y + cursorY - this.titleScrollY;
      const mw = idx === 1 ? innerW - (modeW + modeGap) : modeW;
      const mr: Rect = { x: mx, y: my, w: mw, h: modeH };
      if (my + modeH >= scrollRect.y - 6 && my <= scrollRect.y + scrollRect.h + 6) {
        const unlocked = saveStore.isCampaignUnlocked(mc.id);
        const selected = this.selectedTitleStageId === mc.id;
        fillPill(
          ctx,
          mr,
          selected ? 'rgba(92, 54, 18, 0.98)' : unlocked ? mc.bg : 'rgba(22, 18, 16, 0.88)',
          selected ? '#fde047' : unlocked ? mc.accent : 'rgba(120, 113, 108, 0.35)',
          11
        );
        drawLeftText(
          ctx,
          unlocked ? mc.title : `🔒 ${mc.title}`,
          mr.x + 10,
          mr.y + 18,
          `700 13px ${FONT_FAMILY}`,
          unlocked ? '#fffbeb' : '#78716c',
          mr.w - 18
        );
        drawLeftText(
          ctx,
          unlocked ? mc.statLine : '通关虎牢关解锁',
          mr.x + 10,
          mr.y + 39,
          `600 10.5px ${FONT_FAMILY}`,
          unlocked ? '#fde047' : '#a8a29e',
          mr.w - 18
        );
        drawLeftText(
          ctx,
          mc.subLine,
          mr.x + 10,
          mr.y + 58,
          `500 9.5px ${FONT_FAMILY}`,
          unlocked ? '#e7d5b5' : '#78716c',
          mr.w - 18
        );
        this.pushClippedHit(`mode_${mc.id}`, mr, scrollRect, () => {
          if (!unlocked) {
            this.game.showToast(saveStore.getCampaignUnlockHint(mc.id).zh, 2.2);
            return;
          }
          this.selectedTitleStageId = mc.id;
          sound.playClick();
        });
      }
    });
    cursorY += modeH + 10;

    // Section C: Subtle `pkg_extra_modes` Subpackage Unlock Badge / Loader Button once `chibi` is cleared
    if (this.isChibiCleared()) {
      const subY = scrollRect.y + cursorY - this.titleScrollY;
      const subH = 38;
      const subR: Rect = { x: scrollRect.x, y: subY, w: innerW, h: subH };
      if (subY + subH >= scrollRect.y - 6 && subY <= scrollRect.y + scrollRect.h + 6) {
        const isLoaded = this.extraModesPkgState === 'loaded';
        const isLoading = this.extraModesPkgState === 'loading';
        fillPill(
          ctx,
          subR,
          isLoaded ? 'rgba(20, 83, 45, 0.88)' : 'rgba(30, 41, 68, 0.9)',
          isLoaded ? '#4ade80' : '#60a5fa',
          9
        );
        const label = isLoaded
          ? '✓ 赤壁特典已就绪 · 扩展高清分包 (pkg_extra_modes)'
          : isLoading
          ? '⏳ 正在加载扩展分包 (pkg_extra_modes)...'
          : '📦 赤壁已通关 · 点击预加载扩展资源分包 (pkg_extra_modes) ▶';
        drawCenteredText(
          ctx,
          label,
          subR.x + subR.w * 0.5,
          subR.y + subR.h * 0.5,
          `700 10.5px ${FONT_FAMILY}`,
          isLoaded ? '#dcfce7' : '#dbeafe',
          subR.w - 14
        );
        if (!isLoaded && !isLoading) {
          this.pushClippedHit('btn_load_extra_pkg', subR, scrollRect, () => {
            void this.loadExtraModesSubpackage();
          });
        }
      }
      cursorY += subH + 10;
    }

    // Section D: ALL 6 Viral Endgame Challenges (`ENDGAME_CHALLENGES`) in crisp 2x3 grid
    const egClearedCount = saveStore.getEndgameClearedCount();
    drawLeftText(
      ctx,
      `⚡ 残局试炼 · ${ENDGAME_CHALLENGES.length}大15秒极限逆袭 (${egClearedCount}/${ENDGAME_CHALLENGES.length}已破局)`,
      scrollRect.x + 2,
      scrollRect.y + cursorY + 8 - this.titleScrollY,
      `700 11px ${FONT_FAMILY}`,
      '#fde047',
      innerW
    );
    cursorY += 22;

    const egGap = 7;
    const egW = Math.floor((innerW - egGap) * 0.5);
    const egH = 54;
    ENDGAME_CHALLENGES.forEach((eg, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const ex = scrollRect.x + col * (egW + egGap);
      const ey = scrollRect.y + cursorY + row * (egH + egGap) - this.titleScrollY;
      const ew = col === 1 ? innerW - (egW + egGap) : egW;
      const er: Rect = { x: ex, y: ey, w: ew, h: egH };
      if (ey + egH >= scrollRect.y - 6 && ey <= scrollRect.y + scrollRect.h + 6) {
        const rec = saveStore.getEndgameClear(eg.id);
        fillPill(
          ctx,
          er,
          rec ? 'rgba(20, 62, 42, 0.94)' : 'rgba(84, 24, 18, 0.94)',
          rec ? '#4ade80' : '#fb923c',
          10
        );
        drawCenteredText(
          ctx,
          `${rec ? '✓ ' : '🔥 '}${eg.shortTitle}`,
          er.x + er.w * 0.5,
          er.y + 18,
          `700 11px ${FONT_FAMILY}`,
          rec ? '#dcfce7' : '#ffedd5',
          er.w - 10
        );
        drawCenteredText(
          ctx,
          rec
            ? `已破局 · 最高剩${rec.bestHpPct}%血 ▶`
            : `${Math.round(eg.citadelHpRatio * 100)}%残血 · 极限翻盘 ▶`,
          er.x + er.w * 0.5,
          er.y + 38,
          `600 9.5px ${FONT_FAMILY}`,
          rec ? '#86efac' : '#fde047',
          er.w - 10
        );
        this.pushClippedHit(`endgame_${eg.id}`, er, scrollRect, () => {
          this.startEndgame(eg.id);
        });
      }
    });
    const egRows = Math.ceil(ENDGAME_CHALLENGES.length / 2);
    cursorY += egRows * (egH + egGap) + 12;

    this.maxTitleScrollY = Math.max(0, cursorY - scrollRect.h);
    this.titleScrollY = Math.max(0, Math.min(this.maxTitleScrollY, this.titleScrollY));

    // Subtle scroll-down hint when more modes & endgames sit below the fold
    if (this.maxTitleScrollY > 24 && this.titleScrollY < 18) {
      const hintW = 166;
      const hintR: Rect = {
        x: scrollRect.x + (innerW - hintW) * 0.5,
        y: scrollRect.y + scrollRect.h - 22,
        w: hintW,
        h: 19
      };
      fillPill(ctx, hintR, 'rgba(18, 12, 8, 0.88)', 'rgba(251, 191, 36, 0.5)', 9);
      drawCenteredText(
        ctx,
        '↓ 上滑查看无尽/试炼/6大残局',
        hintR.x + hintR.w * 0.5,
        hintR.y + hintR.h * 0.5,
        `600 9.5px ${FONT_FAMILY}`,
        '#fde68a'
      );
    }

    ctx.restore();
    drawVerticalScrollbar(ctx, scrollRect, this.titleScrollY, this.maxTitleScrollY);

    // 5. Primary Start CTA strictly above bottom safe inset
    const pulse = 0.92 + 0.08 * Math.sin(timeSec * 4);
    const startRect: Rect = { x: padX, y: ctaY, w: panelW, h: ctaH };
    fillPill(ctx, startRect, `rgba(202, 138, 4, ${pulse.toFixed(2)})`, '#fef08a', 12);
    const selCamp = getTitleStageDef(this.selectedTitleStageId);
    const ctaTitle =
      selCamp.id === 'endless'
        ? '🔥 出征 · 无尽烽火'
        : selCamp.id === 'trial'
        ? '🎖 出征 · 无双试炼'
        : `⚔ 出征 · ${stripStageNumberPrefix(selCamp.name)}`;
    drawCenteredText(
      ctx,
      ctaTitle,
      startRect.x + startRect.w * 0.5,
      startRect.y + startRect.h * 0.5,
      `800 15.5px ${FONT_FAMILY}`,
      '#1a1106',
      startRect.w - 16
    );
    this.pushHit('btn_start_stage', startRect, () => {
      this.startStage(selCamp.id);
    });
  }

  private renderArmoryModal(ctx: CanvasRenderingContext2D): void {
    const ownedIds = saveStore.data.ownedGear;
    const { headerBottom, padX, panelW } = this.renderModalChrome(
      ctx,
      '⚔ 神兵军库',
      `已收藏 ${ownedIds.length}/${GEAR_LIST.length} 件神兵 · 点击已拥有神兵循环配装`
    );

    // Treasury & Primary Armory Actions
    const treasury = saveStore.data.treasury;
    const treasR: Rect = { x: padX, y: headerBottom + 4, w: panelW, h: 28 };
    fillPill(ctx, treasR, 'rgba(34, 24, 16, 0.94)', 'rgba(212, 168, 83, 0.35)', 8);
    drawCenteredText(
      ctx,
      `国库资产：🪙 ${treasury.coins} 铜钱    ⚙ ${treasury.refinedIron} 精铁`,
      treasR.x + treasR.w * 0.5,
      treasR.y + treasR.h * 0.5,
      `700 12px ${FONT_FAMILY}`,
      '#fde68a',
      treasR.w - 12
    );

    const actY = treasR.y + treasR.h + 7;
    const actH = 34;
    const actGap = 8;
    const halfW = Math.floor((panelW - actGap) * 0.5);

    const autoR: Rect = { x: padX, y: actY, w: halfW, h: actH };
    fillPill(ctx, autoR, 'rgba(21, 128, 61, 0.94)', '#4ade80', 9);
    drawCenteredText(
      ctx,
      '⚡ 一键配装',
      autoR.x + autoR.w * 0.5,
      autoR.y + autoR.h * 0.5,
      `700 12.5px ${FONT_FAMILY}`,
      '#ecfdf5'
    );
    this.pushHit('armory_auto_equip', autoR, () => {
      saveStore.autoEquipAll(ALL_HERO_IDS);
      sound.playClick();
      this.game.showToast('⚡ 已按名将契合度完成全军一键配装！', 2.4);
    });

    const canForge = treasury.coins >= FORGE_COST_COINS;
    const forgeR: Rect = { x: padX + halfW + actGap, y: actY, w: panelW - halfW - actGap, h: actH };
    fillPill(
      ctx,
      forgeR,
      canForge ? 'rgba(202, 138, 4, 0.95)' : 'rgba(54, 42, 32, 0.9)',
      canForge ? '#fef08a' : 'rgba(168, 162, 158, 0.35)',
      9
    );
    drawCenteredText(
      ctx,
      `🔨 ${FORGE_COST_COINS}铜钱锻造`,
      forgeR.x + forgeR.w * 0.5,
      forgeR.y + forgeR.h * 0.5,
      `700 12px ${FONT_FAMILY}`,
      canForge ? '#1a1106' : '#a8a29e'
    );
    this.pushHit('armory_forge', forgeR, () => {
      const res = saveStore.forgeGear();
      if (!res.ok) {
        this.game.showToast(res.reason ?? '铜钱不足，无法锻造', 2.2);
        return;
      }
      sound.playCoin();
      if (res.gear && !res.duplicate) {
        this.game.showToast(`✨ 锻造成功！斩获神兵【${res.gear.name}】！`, 2.8);
      } else if (res.gear) {
        this.game.showToast(
          `🔨 锻得重复【${res.gear.name}】，折返 +${res.refundCoins ?? 90}铜钱 +12精铁`,
          2.8
        );
      }
    });

    // Vertically Scrollable List of ALL 12 Three Kingdoms Gears (`GEAR_LIST`)
    const listTop = actY + actH + 8;
    const listH = Math.max(160, this.height - this.bottomSafeInset - listTop - 6);
    const scrollRect: Rect = { x: padX, y: listTop, w: panelW, h: listH };
    this.modalScrollRect = scrollRect;
    const innerW = panelW - 8;

    ctx.save();
    ctx.beginPath();
    ctx.rect(scrollRect.x, scrollRect.y, scrollRect.w, scrollRect.h);
    ctx.clip();

    const cardH = 78;
    const cardGap = 7;
    let cursorY = 2;

    GEAR_LIST.forEach((gear) => {
      const gy = scrollRect.y + cursorY - this.modalScrollY;
      const cardR: Rect = { x: scrollRect.x, y: gy, w: innerW, h: cardH };
      if (gy + cardH >= scrollRect.y - 6 && gy <= scrollRect.y + scrollRect.h + 6) {
        const owned = ownedIds.includes(gear.id);
        const owner = owned ? saveStore.getGearOwner(gear.id) : null;
        const rarityMeta = GEAR_RARITY_META[gear.rarity];
        const slotLabel = GEAR_SLOT_LABELS[gear.slot];

        fillPill(
          ctx,
          cardR,
          owned ? 'rgba(32, 24, 17, 0.95)' : 'rgba(20, 16, 14, 0.85)',
          owned ? rarityMeta.borderColor : 'rgba(120, 113, 108, 0.3)',
          10
        );

        // Line 1: Icon + Gear Name + Rarity & Slot badge
        drawLeftText(
          ctx,
          `${gear.icon} ${gear.name}`,
          cardR.x + 10,
          cardR.y + 18,
          `700 13px ${FONT_FAMILY}`,
          owned ? rarityMeta.color : '#78716c',
          cardR.w - 94
        );
        const tagR: Rect = { x: cardR.x + cardR.w - 82, y: cardR.y + 8, w: 74, h: 20 };
        fillPill(
          ctx,
          tagR,
          owned ? 'rgba(18, 13, 9, 0.85)' : 'rgba(28, 24, 22, 0.7)',
          owned ? rarityMeta.color : 'rgba(120, 113, 108, 0.35)',
          6
        );
        drawCenteredText(
          ctx,
          `${rarityMeta.label}·${slotLabel.slice(0, 2)}`,
          tagR.x + tagR.w * 0.5,
          tagR.y + tagR.h * 0.5,
          `700 9.5px ${FONT_FAMILY}`,
          owned ? rarityMeta.color : '#78716c'
        );

        // Line 2: Stats pills
        const statsLine = formatGearStats(gear, 'zh-CN').slice(0, 4).join(' · ');
        drawLeftText(
          ctx,
          statsLine,
          cardR.x + 10,
          cardR.y + 40,
          `600 10.5px ${FONT_FAMILY}`,
          owned ? '#f5e6c8' : '#78716c',
          cardR.w - 20
        );

        // Line 3: Equipped Hero Badge / Locked status + 1-tap Unequip button
        const ownerText = !owned
          ? '🔒 未解锁 · 通关战利品或 180 铜钱锻造获取'
          : owner
          ? `🎖 已装备：${HERO_DEFS[owner].name}（点卡片换人）`
          : '✓ 已拥有 · 未装备（点击立即配装）';
        drawLeftText(
          ctx,
          ownerText,
          cardR.x + 10,
          cardR.y + 62,
          `600 10.5px ${FONT_FAMILY}`,
          !owned ? '#a8a29e' : owner ? '#4ade80' : '#fbbf24',
          owner ? cardR.w - 68 : cardR.w - 20
        );

        // Card tap: cycle equip across preferred heroes -> remaining heroes -> unequip
        this.pushClippedHit(`gear_card_${gear.id}`, cardR, scrollRect, () => {
          if (!owned) {
            this.game.showToast(`尚未拥有【${gear.name}】，可通过通关掉落或锻造获取！`, 2.2);
            return;
          }
          const preferred = gear.preferredHeroes ?? [];
          const cycle: HeroId[] = [
            ...preferred,
            ...ALL_HERO_IDS.filter((hid) => !preferred.includes(hid))
          ];
          if (!owner) {
            const targetHero = cycle[0];
            saveStore.equipGear(targetHero, gear.id);
            sound.playClick();
            this.game.showToast(`⚔ 已为【${HERO_DEFS[targetHero].name}】装备【${gear.name}】`, 2.0);
          } else {
            const curIdx = cycle.indexOf(owner);
            if (curIdx >= 0 && curIdx + 1 < cycle.length) {
              const nextHero = cycle[curIdx + 1];
              saveStore.equipGear(nextHero, gear.id);
              sound.playClick();
              this.game.showToast(`⚔ 已切换装备给【${HERO_DEFS[nextHero].name}】`, 2.0);
            } else {
              saveStore.unequipSlot(owner, gear.slot);
              sound.playClick();
              this.game.showToast(`已卸下【${gear.name}】`, 1.8);
            }
          }
        });

        if (owned && owner) {
          const unqR: Rect = { x: cardR.x + cardR.w - 54, y: cardR.y + 50, w: 46, h: 22 };
          fillPill(ctx, unqR, 'rgba(127, 29, 29, 0.9)', '#f87171', 6);
          drawCenteredText(
            ctx,
            '卸下',
            unqR.x + unqR.w * 0.5,
            unqR.y + unqR.h * 0.5,
            `700 10px ${FONT_FAMILY}`,
            '#fee2e2'
          );
          this.pushClippedHit(`gear_unequip_${gear.id}`, unqR, scrollRect, () => {
            saveStore.unequipSlot(owner, gear.slot);
            sound.playClick();
            this.game.showToast(`已从【${HERO_DEFS[owner].name}】卸下【${gear.name}】`, 2.0);
          });
        }
      }
      cursorY += cardH + cardGap;
    });

    cursorY += 8;
    this.maxModalScrollY = Math.max(0, cursorY - scrollRect.h);
    this.modalScrollY = Math.max(0, Math.min(this.maxModalScrollY, this.modalScrollY));
    ctx.restore();
    drawVerticalScrollbar(ctx, scrollRect, this.modalScrollY, this.maxModalScrollY);
  }

  private renderAchievementsModal(ctx: CanvasRenderingContext2D): void {
    const prog = saveStore.getAchievementProgress();
    const { headerBottom, padX, panelW } = this.renderModalChrome(
      ctx,
      '🏆 功勋成就殿',
      `已达成 ${prog.unlockedCount}/${prog.totalCount} · 功勋点 ${prog.pointsEarned}/${prog.totalPoints}`
    );

    // Career Stats & Progress Summary Card
    const sumR: Rect = { x: padX, y: headerBottom + 4, w: panelW, h: 74 };
    fillPill(ctx, sumR, 'rgba(34, 24, 16, 0.95)', 'rgba(251, 191, 36, 0.48)', 10);

    drawLeftText(
      ctx,
      `总进度 ${prog.unlockedCount}/${prog.totalCount} (${prog.pct}%)`,
      sumR.x + 10,
      sumR.y + 15,
      `700 11.5px ${FONT_FAMILY}`,
      '#fde68a'
    );
    drawRightText(
      ctx,
      `功勋 ${prog.pointsEarned}/${prog.totalPoints}`,
      sumR.x + sumR.w - 10,
      sumR.y + 15,
      `700 11.5px ${FONT_FAMILY}`,
      '#fbbf24'
    );

    const barX = sumR.x + 10;
    const barY = sumR.y + 26;
    const barW = sumR.w - 20;
    fillPill(ctx, { x: barX, y: barY, w: barW, h: 8 }, 'rgba(18, 12, 8, 0.9)', '', 4);
    if (prog.pct > 0) {
      drawRoundRect(ctx, barX, barY, Math.max(8, (barW * prog.pct) / 100), 8, 4);
      ctx.fillStyle = '#fbbf24';
      ctx.fill();
    }

    const totals = saveStore.data.totals;
    const career = saveStore.data.career;
    const trialTxt = saveStore.data.bestTrialTimeSec ? `${saveStore.data.bestTrialTimeSec}s` : '--';
    drawCenteredText(
      ctx,
      `胜场 ${totals.wins} · 斩敌 ${totals.kills} · 元素反应 ${totals.reactions} · 合体技 ${totals.combos}`,
      sumR.x + sumR.w * 0.5,
      sumR.y + 47,
      `600 10px ${FONT_FAMILY}`,
      '#e7d5b5',
      sumR.w - 16
    );
    drawCenteredText(
      ctx,
      `斩将 ${career.bossesSlain} · 完胜 ${career.flawlessWins} · 无尽 ${saveStore.data.bestEndlessWave}波 · 试炼 ${trialTxt}`,
      sumR.x + sumR.w * 0.5,
      sumR.y + 63,
      `600 10px ${FONT_FAMILY}`,
      '#d6c3a5',
      sumR.w - 16
    );

    // Vertically Scrollable List of All 24 Achievements (`ACHIEVEMENT_DEFS`)
    const listTop = sumR.y + sumR.h + 8;
    const listH = Math.max(160, this.height - this.bottomSafeInset - listTop - 6);
    const scrollRect: Rect = { x: padX, y: listTop, w: panelW, h: listH };
    this.modalScrollRect = scrollRect;
    const innerW = panelW - 8;

    ctx.save();
    ctx.beginPath();
    ctx.rect(scrollRect.x, scrollRect.y, scrollRect.w, scrollRect.h);
    ctx.clip();

    const cardH = 62;
    const cardGap = 7;
    let cursorY = 2;

    ACHIEVEMENT_DEFS.forEach((def) => {
      const ay = scrollRect.y + cursorY - this.modalScrollY;
      const cardR: Rect = { x: scrollRect.x, y: ay, w: innerW, h: cardH };
      if (ay + cardH >= scrollRect.y - 6 && ay <= scrollRect.y + scrollRect.h + 6) {
        const unlocked = Boolean(prog.records[def.id]);
        const rMeta = ACHIEVEMENT_RARITY_META[def.rarity];
        fillPill(
          ctx,
          cardR,
          unlocked ? 'rgba(38, 30, 18, 0.96)' : 'rgba(20, 16, 14, 0.86)',
          unlocked ? rMeta.color : 'rgba(120, 113, 108, 0.28)',
          10
        );

        drawLeftText(
          ctx,
          `${def.icon} ${def.nameZh}`,
          cardR.x + 10,
          cardR.y + 18,
          `700 12.5px ${FONT_FAMILY}`,
          unlocked ? '#fffbeb' : '#a8a29e',
          cardR.w - 92
        );

        drawRightText(
          ctx,
          unlocked ? `✓ +${def.points}pt` : `${rMeta.label} ${def.points}pt`,
          cardR.x + cardR.w - 10,
          cardR.y + 18,
          `700 10.5px ${FONT_FAMILY}`,
          unlocked ? '#4ade80' : rMeta.color
        );

        const descText = def.secret && !unlocked ? '隐藏功勋 · 达成特殊战绩后自动揭晓' : def.descZh;
        drawLeftText(
          ctx,
          descText,
          cardR.x + 10,
          cardR.y + 42,
          `500 10.5px ${FONT_FAMILY}`,
          unlocked ? '#e7d5b5' : '#78716c',
          cardR.w - 20
        );
      }
      cursorY += cardH + cardGap;
    });

    cursorY += 8;
    this.maxModalScrollY = Math.max(0, cursorY - scrollRect.h);
    this.modalScrollY = Math.max(0, Math.min(this.maxModalScrollY, this.modalScrollY));
    ctx.restore();
    drawVerticalScrollbar(ctx, scrollRect, this.modalScrollY, this.maxModalScrollY);
  }

  private renderSettingsModal(ctx: CanvasRenderingContext2D): void {
    const { headerBottom, padX, panelW } = this.renderModalChrome(
      ctx,
      '⚙ 军务设置',
      '独立音轨控制 · 画面品质 · 跨设备存档备份 · 隐私合规'
    );

    const listTop = headerBottom + 6;
    const listH = Math.max(180, this.height - this.bottomSafeInset - listTop - 6);
    const scrollRect: Rect = { x: padX, y: listTop, w: panelW, h: listH };
    this.modalScrollRect = scrollRect;
    const innerW = panelW - 8;

    ctx.save();
    ctx.beginPath();
    ctx.rect(scrollRect.x, scrollRect.y, scrollRect.w, scrollRect.h);
    ctx.clip();

    let cursorY = 4;

    const drawVolumeRow = (
      id: string,
      title: string,
      muted: boolean,
      vol: number,
      onToggleMute: () => void,
      onStep: (delta: number) => void
    ): void => {
      const rowH = 56;
      const ry = scrollRect.y + cursorY - this.modalScrollY;
      const rowR: Rect = { x: scrollRect.x, y: ry, w: innerW, h: rowH };
      fillPill(ctx, rowR, 'rgba(30, 22, 16, 0.94)', 'rgba(212, 168, 83, 0.35)', 10);

      drawLeftText(ctx, title, rowR.x + 10, rowR.y + 18, `700 12.5px ${FONT_FAMILY}`, '#fde68a');

      const muteR: Rect = { x: rowR.x + 10, y: rowR.y + 30, w: 68, h: 20 };
      fillPill(
        ctx,
        muteR,
        muted ? 'rgba(127, 29, 29, 0.9)' : 'rgba(21, 128, 61, 0.88)',
        muted ? '#f87171' : '#4ade80',
        6
      );
      drawCenteredText(
        ctx,
        muted ? '🔇 已静音' : '🔊 已开启',
        muteR.x + muteR.w * 0.5,
        muteR.y + muteR.h * 0.5,
        `700 10px ${FONT_FAMILY}`,
        '#ffffff'
      );
      this.pushClippedHit(`${id}_mute`, muteR, scrollRect, onToggleMute);

      const btnW = 30;
      const plusR: Rect = { x: rowR.x + rowR.w - 10 - btnW, y: rowR.y + 14, w: btnW, h: 28 };
      const pctW = 46;
      const pctX = plusR.x - 4 - pctW;
      const minusR: Rect = { x: pctX - 4 - btnW, y: rowR.y + 14, w: btnW, h: 28 };

      fillPill(ctx, minusR, 'rgba(54, 38, 26, 0.94)', 'rgba(212, 168, 83, 0.45)', 7);
      drawCenteredText(ctx, '−', minusR.x + btnW * 0.5, minusR.y + 14, `800 15px ${FONT_FAMILY}`, '#fffbeb');
      this.pushClippedHit(`${id}_minus`, minusR, scrollRect, () => onStep(-0.2));

      drawCenteredText(
        ctx,
        `${Math.round(vol * 100)}%`,
        pctX + pctW * 0.5,
        rowR.y + 28,
        `700 12px ${FONT_FAMILY}`,
        muted ? '#78716c' : '#fde68a'
      );

      fillPill(ctx, plusR, 'rgba(54, 38, 26, 0.94)', 'rgba(212, 168, 83, 0.45)', 7);
      drawCenteredText(ctx, '+', plusR.x + btnW * 0.5, plusR.y + 14, `800 15px ${FONT_FAMILY}`, '#fffbeb');
      this.pushClippedHit(`${id}_plus`, plusR, scrollRect, () => onStep(0.2));

      cursorY += rowH + 8;
    };

    // 1. BGM Mute & Volume Step
    drawVolumeRow(
      'set_bgm',
      '🎵 背景音乐 (BGM)',
      sound.isBgmMuted(),
      sound.getBgmVolume(),
      () => {
        sound.setBgmMuted(!sound.isBgmMuted());
        sound.playClick();
      },
      (delta) => {
        const next = Math.max(0, Math.min(1, Math.round((sound.getBgmVolume() + delta) * 10) / 10));
        sound.setBgmVolume(next);
        if (next > 0 && sound.isBgmMuted()) sound.setBgmMuted(false);
        sound.playClick();
      }
    );

    // 2. SFX Mute & Volume Step
    drawVolumeRow(
      'set_sfx',
      '⚔ 战斗音效 (SFX)',
      sound.isSfxMuted(),
      sound.getSfxVolume(),
      () => {
        sound.setSfxMuted(!sound.isSfxMuted());
        sound.playClick();
      },
      (delta) => {
        const next = Math.max(0, Math.min(1, Math.round((sound.getSfxVolume() + delta) * 10) / 10));
        sound.setSfxVolume(next);
        if (next > 0 && sound.isSfxMuted()) sound.setSfxMuted(false);
        sound.playClick();
      }
    );

    // 3. Hero Voice Mute Toggle
    const voiceH = 44;
    const voiceY = scrollRect.y + cursorY - this.modalScrollY;
    const voiceR: Rect = { x: scrollRect.x, y: voiceY, w: innerW, h: voiceH };
    fillPill(ctx, voiceR, 'rgba(30, 22, 16, 0.94)', 'rgba(212, 168, 83, 0.35)', 10);
    drawLeftText(ctx, '🗣 武将语音台词', voiceR.x + 10, voiceR.y + 22, `700 12.5px ${FONT_FAMILY}`, '#fde68a');
    const voiceMuted = sound.isVoiceMuted();
    const voiceBtnR: Rect = { x: voiceR.x + voiceR.w - 96, y: voiceR.y + 8, w: 86, h: 28 };
    fillPill(
      ctx,
      voiceBtnR,
      voiceMuted ? 'rgba(127, 29, 29, 0.9)' : 'rgba(21, 128, 61, 0.9)',
      voiceMuted ? '#f87171' : '#4ade80',
      7
    );
    drawCenteredText(
      ctx,
      voiceMuted ? '🔇 已静音' : '🔊 已开启',
      voiceBtnR.x + voiceBtnR.w * 0.5,
      voiceBtnR.y + 14,
      `700 11px ${FONT_FAMILY}`,
      '#ffffff'
    );
    this.pushClippedHit('set_voice_mute', voiceBtnR, scrollRect, () => {
      sound.setVoiceMuted(!sound.isVoiceMuted());
      sound.playClick();
    });
    cursorY += voiceH + 8;

    // 4. Render Quality (`medium` / `high` / `ultra`)
    const qualH = 62;
    const qualY = scrollRect.y + cursorY - this.modalScrollY;
    const qualR: Rect = { x: scrollRect.x, y: qualY, w: innerW, h: qualH };
    fillPill(ctx, qualR, 'rgba(30, 22, 16, 0.94)', 'rgba(212, 168, 83, 0.35)', 10);
    drawLeftText(ctx, '🎨 画面品质 (Render Quality)', qualR.x + 10, qualR.y + 16, `700 12px ${FONT_FAMILY}`, '#fde68a');

    const qGap = 6;
    const qW = Math.floor((qualR.w - 20 - qGap * 2) / 3);
    const curQuality = this.game.displaySettings.quality;
    RENDER_QUALITY_OPTIONS.forEach((opt, idx) => {
      const qr: Rect = {
        x: qualR.x + 10 + idx * (qW + qGap),
        y: qualR.y + 29,
        w: idx === 2 ? qualR.w - 20 - 2 * (qW + qGap) : qW,
        h: 25
      };
      const active = curQuality === opt.id;
      fillPill(
        ctx,
        qr,
        active ? 'rgba(202, 138, 4, 0.95)' : 'rgba(46, 34, 24, 0.92)',
        active ? '#fef08a' : 'rgba(212, 168, 83, 0.3)',
        7
      );
      drawCenteredText(
        ctx,
        `${opt.label} (${opt.id})`,
        qr.x + qr.w * 0.5,
        qr.y + qr.h * 0.5,
        `700 10px ${FONT_FAMILY}`,
        active ? '#1a1106' : '#e7d5b5',
        qr.w - 6
      );
      this.pushClippedHit(`set_qual_${opt.id}`, qr, scrollRect, () => {
        this.game.applyDisplaySettings({ quality: opt.id });
        sound.playClick();
        this.game.showToast(`🎨 画面品质已切换为【${opt.label}】`, 2.0);
      });
    });
    cursorY += qualH + 8;

    // 5. Export Backup Code (`saveStore.exportBackupCode()` displayed clearly in-canvas, ZERO clipboard API!)
    const backupLines: string[] = [];
    if (this.exportedBackupCode) {
      const charsPerLine = Math.max(24, Math.floor((innerW - 24) / 6.2));
      for (let i = 0; i < this.exportedBackupCode.length; i += charsPerLine) {
        backupLines.push(this.exportedBackupCode.slice(i, i + charsPerLine));
      }
    }
    const backupBoxH = this.exportedBackupCode ? 76 + backupLines.length * 13 : 66;
    const backupY = scrollRect.y + cursorY - this.modalScrollY;
    const backupR: Rect = { x: scrollRect.x, y: backupY, w: innerW, h: backupBoxH };
    fillPill(ctx, backupR, 'rgba(26, 30, 42, 0.95)', 'rgba(96, 165, 250, 0.5)', 10);
    drawLeftText(
      ctx,
      '💾 跨设备存档备份码',
      backupR.x + 10,
      backupR.y + 16,
      `700 12px ${FONT_FAMILY}`,
      '#93c5fd'
    );

    const expBtnR: Rect = { x: backupR.x + 10, y: backupR.y + 28, w: backupR.w - 20, h: 28 };
    fillPill(ctx, expBtnR, 'rgba(30, 64, 175, 0.94)', '#93c5fd', 7);
    drawCenteredText(
      ctx,
      this.exportedBackupCode ? '🔄 刷新存档备份码' : '📤 导出存档码',
      expBtnR.x + expBtnR.w * 0.5,
      expBtnR.y + 14,
      `700 11.5px ${FONT_FAMILY}`,
      '#eff6ff'
    );
    this.pushClippedHit('set_export_backup', expBtnR, scrollRect, () => {
      this.exportedBackupCode = saveStore.exportBackupCode();
      sound.playClick();
      this.game.showToast('📤 存档码已生成（可下滑截图保存，未访问剪贴板）', 2.6);
    });

    if (this.exportedBackupCode) {
      drawLeftText(
        ctx,
        `完整备份码（${this.exportedBackupCode.length} 字符，可截图跨端恢复）：`,
        backupR.x + 10,
        backupR.y + 66,
        `600 9.5px ${FONT_FAMILY}`,
        '#fde68a',
        backupR.w - 20
      );
      backupLines.forEach((line, i) => {
        drawLeftText(
          ctx,
          line,
          backupR.x + 10,
          backupR.y + 80 + i * 13,
          `500 9.5px monospace`,
          '#e2e8f0',
          backupR.w - 20
        );
      });
    }
    cursorY += backupBoxH + 8;

    // 6. Privacy & Compliance Note
    const privacyFont = `500 10.5px ${FONT_FAMILY}`;
    const privacyNotes = [
      '• 纯 IAA 免费策略小游戏，零内购、零虚拟支付。',
      ...WX_PRIVACY_COMPLIANCE_MANIFEST.mpPrivacyGuideNotes.map((n) => `• ${n}`)
    ];
    const wrappedPrivacy: string[] = [];
    for (const note of privacyNotes) {
      wrappedPrivacy.push(...wrapCanvasText(ctx, note, innerW - 20, privacyFont));
    }
    const privH = 32 + wrappedPrivacy.length * 15;
    const privY = scrollRect.y + cursorY - this.modalScrollY;
    const privR: Rect = { x: scrollRect.x, y: privY, w: innerW, h: privH };
    fillPill(ctx, privR, 'rgba(24, 20, 16, 0.94)', 'rgba(168, 162, 158, 0.35)', 10);
    drawLeftText(ctx, '🛡 隐私保护与合规说明', privR.x + 10, privR.y + 15, `700 11.5px ${FONT_FAMILY}`, '#d6c3a5');
    wrappedPrivacy.forEach((line, idx) => {
      drawLeftText(ctx, line, privR.x + 10, privR.y + 32 + idx * 15, privacyFont, '#a8a29e', privR.w - 20);
    });
    cursorY += privH + 12;

    this.maxModalScrollY = Math.max(0, cursorY - scrollRect.h);
    this.modalScrollY = Math.max(0, Math.min(this.maxModalScrollY, this.modalScrollY));
    ctx.restore();
    drawVerticalScrollbar(ctx, scrollRect, this.modalScrollY, this.maxModalScrollY);
  }

  private renderCodexModal(ctx: CanvasRenderingContext2D): void {
    const { headerBottom, padX, panelW } = this.renderModalChrome(
      ctx,
      '❓ 战术图鉴',
      '五行元素反应 · Boss 破招打断 · v4.0 特种敌兵克制'
    );

    const listTop = headerBottom + 6;
    const listH = Math.max(180, this.height - this.bottomSafeInset - listTop - 6);
    const scrollRect: Rect = { x: padX, y: listTop, w: panelW, h: listH };
    this.modalScrollRect = scrollRect;
    const innerW = panelW - 8;

    ctx.save();
    ctx.beginPath();
    ctx.rect(scrollRect.x, scrollRect.y, scrollRect.w, scrollRect.h);
    ctx.clip();

    let cursorY = 2;

    // 1. 4 Elemental Reactions
    drawLeftText(
      ctx,
      '🔥 四大五行元素连携反应',
      scrollRect.x + 2,
      scrollRect.y + cursorY + 8 - this.modalScrollY,
      `700 11.5px ${FONT_FAMILY}`,
      '#fde68a'
    );
    cursorY += 20;

    const reactions: Array<{ formula: string; name: string; color: string; desc: string }> = [
      {
        formula: '风 + 火',
        name: '烈焰燎原',
        color: '#fb923c',
        desc: '大范围火海爆燃与持续灼烧，引燃油草秒清集群敌兵'
      },
      {
        formula: '水 + 雷',
        name: '感电连锁',
        color: '#c084fc',
        desc: '高压雷弧多目标弹射麻痹，强效阻断高速骑兵冲锋'
      },
      {
        formula: '水 + 火',
        name: '蒸汽破甲',
        color: '#38bdf8',
        desc: '蒸汽冲击大幅削减敌军护甲，全军输出暴涨破重盾'
      },
      {
        formula: '风 + 雷',
        name: '雷暴聚怪',
        color: '#a78bfa',
        desc: '强风牵引聚拢敌军并降下落雷范围重创，控场神技'
      }
    ];

    reactions.forEach((rx) => {
      const rh = 44;
      const ry = scrollRect.y + cursorY - this.modalScrollY;
      const rr: Rect = { x: scrollRect.x, y: ry, w: innerW, h: rh };
      fillPill(ctx, rr, 'rgba(30, 22, 16, 0.95)', rx.color, 9);
      drawLeftText(
        ctx,
        `${rx.formula}  →  【${rx.name}】`,
        rr.x + 10,
        rr.y + 15,
        `700 12px ${FONT_FAMILY}`,
        rx.color,
        rr.w - 20
      );
      drawLeftText(
        ctx,
        rx.desc,
        rr.x + 10,
        rr.y + 32,
        `500 10.5px ${FONT_FAMILY}`,
        '#f5e6c8',
        rr.w - 20
      );
      cursorY += rh + 6;
    });

    // 2. Boss Charge Counter-Interrupt Rule
    cursorY += 4;
    const bossRuleFont = `500 10.5px ${FONT_FAMILY}`;
    const bossLines = wrapCanvasText(
      ctx,
      '当 Boss 顶部血条闪烁【⚠ 蓄力绝技】警告时，立刻释放名将大招、眩晕(张飞)、魅惑(貂蝉)、破甲或合体技命中即可【破招打断】：取消毁灭重击，并令 Boss 虚弱承受高额破招反伤！',
      innerW - 20,
      bossRuleFont
    );
    const bossH = 30 + bossLines.length * 15;
    const bossY = scrollRect.y + cursorY - this.modalScrollY;
    const bossR: Rect = { x: scrollRect.x, y: bossY, w: innerW, h: bossH };
    fillPill(ctx, bossR, 'rgba(72, 18, 18, 0.94)', '#fde047', 10);
    drawLeftText(
      ctx,
      '⚠ 主将蓄力破招打断（Boss Counter-Interrupt）',
      bossR.x + 10,
      bossR.y + 15,
      `700 11.5px ${FONT_FAMILY}`,
      '#fef08a',
      bossR.w - 20
    );
    bossLines.forEach((line, idx) => {
      drawLeftText(ctx, line, bossR.x + 10, bossR.y + 31 + idx * 15, bossRuleFont, '#fee2e2', bossR.w - 20);
    });
    cursorY += bossH + 10;

    // 3. 3 v4.0 Specialist Enemy Counters
    drawLeftText(
      ctx,
      '🛡 v4.0 三大特种敌兵克制对策',
      scrollRect.x + 2,
      scrollRect.y + cursorY + 8 - this.modalScrollY,
      `700 11.5px ${FONT_FAMILY}`,
      '#4ade80'
    );
    cursorY += 20;

    const specialists: Array<{ title: string; color: string; counter: string }> = [
      {
        title: '🚩 战旗号令兵（全军提速增攻光环）',
        color: '#fbbf24',
        counter: '克制：点击敌兵集火，或用黄忠/箭塔远程优先斩旗断光环！'
      },
      {
        title: '🛡 重盾反箭兵（正面格挡并反弹箭矢）',
        color: '#60a5fa',
        counter: '克制：用五行元素反应(风火/水雷/蒸汽破甲)或近战猛将强破！'
      },
      {
        title: '💣 潜行火工兵（疾奔爆破前排拒马）',
        color: '#f87171',
        counter: '克制：用水系(关羽/郭嘉)或眩晕命中即可拆弹熄火，赢 +25 粮赏金！'
      }
    ];

    specialists.forEach((sp) => {
      const spFont = `500 10.5px ${FONT_FAMILY}`;
      const lines = wrapCanvasText(ctx, sp.counter, innerW - 20, spFont);
      const sh = 28 + lines.length * 14;
      const sy = scrollRect.y + cursorY - this.modalScrollY;
      const sr: Rect = { x: scrollRect.x, y: sy, w: innerW, h: sh };
      fillPill(ctx, sr, 'rgba(28, 22, 18, 0.95)', sp.color, 9);
      drawLeftText(ctx, sp.title, sr.x + 10, sr.y + 14, `700 11.5px ${FONT_FAMILY}`, sp.color, sr.w - 20);
      lines.forEach((line, i) => {
        drawLeftText(ctx, line, sr.x + 10, sr.y + 29 + i * 14, spFont, '#e7d5b5', sr.w - 20);
      });
      cursorY += sh + 7;
    });

    cursorY += 10;
    this.maxModalScrollY = Math.max(0, cursorY - scrollRect.h);
    this.modalScrollY = Math.max(0, Math.min(this.maxModalScrollY, this.modalScrollY));
    ctx.restore();
    drawVerticalScrollbar(ctx, scrollRect, this.modalScrollY, this.maxModalScrollY);
  }

  private renderDailySupplyModal(ctx: CanvasRenderingContext2D): void {
    this.hitRegions = [];
    ctx.fillStyle = 'rgba(8, 6, 4, 0.84)';
    ctx.fillRect(0, 0, this.width, this.height);

    const canClaim = saveStore.canClaimDailySupply();
    const boxW = Math.min(334, this.width - 28);
    const boxH = canClaim ? 276 : 210;
    const box: Rect = {
      x: (this.width - boxW) * 0.5,
      y: (this.height - boxH) * 0.5,
      w: boxW,
      h: boxH
    };
    fillPill(ctx, box, 'rgba(26, 19, 13, 0.98)', canClaim ? '#4ade80' : '#d4a853', 16);

    drawCenteredText(ctx, '🎁 每日军饷补给', box.x + box.w * 0.5, box.y + 28, `800 19px ${FONT_FAMILY}`, '#fde68a');
    drawCenteredText(
      ctx,
      '纯免费每日国库福利 · 零内购零付费',
      box.x + box.w * 0.5,
      box.y + 52,
      `500 11px ${FONT_FAMILY}`,
      '#d6c3a5'
    );

    const rewR: Rect = { x: box.x + 18, y: box.y + 70, w: box.w - 36, h: 42 };
    fillPill(ctx, rewR, 'rgba(38, 28, 18, 0.94)', 'rgba(251, 191, 36, 0.45)', 10);
    drawCenteredText(
      ctx,
      `基础军饷：🪙 +${DAILY_SUPPLY_BASE_COINS} 铜钱    ⚙ +${DAILY_SUPPLY_BASE_IRON} 精铁`,
      rewR.x + rewR.w * 0.5,
      rewR.y + 21,
      `700 12.5px ${FONT_FAMILY}`,
      '#fef08a',
      rewR.w - 12
    );

    if (canClaim) {
      const freeR: Rect = { x: box.x + 18, y: box.y + 126, w: box.w - 36, h: 40 };
      fillPill(ctx, freeR, 'rgba(202, 138, 4, 0.96)', '#fef08a', 10);
      drawCenteredText(
        ctx,
        '🎁 立即免费领取军饷',
        freeR.x + freeR.w * 0.5,
        freeR.y + 20,
        `800 13.5px ${FONT_FAMILY}`,
        '#1a1106'
      );
      this.pushHit('daily_claim_free', freeR, () => {
        this.claimDailySupplyFree();
      });

      const dblR: Rect = { x: box.x + 18, y: box.y + 174, w: box.w - 36, h: 40 };
      fillPill(ctx, dblR, 'rgba(21, 128, 61, 0.95)', '#86efac', 10);
      drawCenteredText(
        ctx,
        `▶ 看视频双倍领取 (+${DAILY_SUPPLY_BASE_COINS * 2}钱 +${DAILY_SUPPLY_BASE_IRON * 2}铁)`,
        dblR.x + dblR.w * 0.5,
        dblR.y + 20,
        `700 12px ${FONT_FAMILY}`,
        '#ecfdf5',
        dblR.w - 14
      );
      this.pushHit('daily_claim_double', dblR, () => {
        void this.claimDailySupplyDoubled();
      });

      const closeR: Rect = { x: box.x + 18, y: box.y + 224, w: box.w - 36, h: 34 };
      fillPill(ctx, closeR, 'rgba(46, 34, 24, 0.92)', 'rgba(212, 168, 83, 0.35)', 9);
      drawCenteredText(ctx, '稍后再领', closeR.x + closeR.w * 0.5, closeR.y + 17, `600 12px ${FONT_FAMILY}`, '#d6c3a5');
      this.pushHit('daily_close', closeR, () => {
        this.closeModal();
      });
    } else {
      drawCenteredText(
        ctx,
        '✓ 今日军饷已入国库，明日 0 点刷新！',
        box.x + box.w * 0.5,
        box.y + 134,
        `700 12.5px ${FONT_FAMILY}`,
        '#86efac'
      );
      const closeR: Rect = { x: box.x + 18, y: box.y + 160, w: box.w - 36, h: 36 };
      fillPill(ctx, closeR, 'rgba(68, 46, 30, 0.94)', '#fbbf24', 10);
      drawCenteredText(ctx, '返回主界面', closeR.x + closeR.w * 0.5, closeR.y + 18, `700 13px ${FONT_FAMILY}`, '#fffbeb');
      this.pushHit('daily_close_done', closeR, () => {
        this.closeModal();
      });
    }
  }

  private renderStratagemModal(ctx: CanvasRenderingContext2D): void {
    this.hitRegions = [];
    ctx.fillStyle = 'rgba(8, 6, 4, 0.86)';
    ctx.fillRect(0, 0, this.width, this.height);

    const safeTop = Math.max(
      24,
      this.metrics.menuButton ? this.metrics.menuButton.bottom + 10 : this.metrics.safeArea.top + 16
    );
    const padX = 16;
    const panelW = this.width - padX * 2;
    const topY = safeTop + 8;

    drawCenteredText(
      ctx,
      '军师献策 · 三选其一',
      this.width * 0.5,
      topY,
      `800 19px ${FONT_FAMILY}`,
      '#fde68a'
    );
    drawCenteredText(
      ctx,
      '本局持续生效的奇谋增益',
      this.width * 0.5,
      topY + 22,
      `500 11.5px ${FONT_FAMILY}`,
      '#d6c3a5'
    );

    const choices = this.game.stratagemChoices;
    const cardsStartY = topY + 40;
    const rerollAreaH = 54;
    const availH = Math.max(220, this.height - this.bottomSafeInset - cardsStartY - rerollAreaH);
    const gap = 10;
    const cardH = Math.min(100, Math.max(72, Math.floor((availH - gap * Math.max(0, choices.length - 1)) / Math.max(1, choices.length))));

    choices.forEach((choice, idx) => {
      const cy = cardsStartY + idx * (cardH + gap);
      const r: Rect = { x: padX, y: cy, w: panelW, h: cardH };
      fillPill(ctx, r, 'rgba(36, 25, 17, 0.96)', '#d4a853', 12);
      drawLeftText(
        ctx,
        `${choice.name}  [${choice.tag}]`,
        r.x + 14,
        r.y + Math.round(cardH * 0.24),
        `700 14.5px ${FONT_FAMILY}`,
        '#fde68a',
        r.w - 28
      );
      drawLeftText(
        ctx,
        choice.desc,
        r.x + 14,
        r.y + Math.round(cardH * 0.54),
        `500 11.5px ${FONT_FAMILY}`,
        '#f5e6c8',
        r.w - 28
      );
      drawLeftText(
        ctx,
        '点击选用此策 ▶',
        r.x + 14,
        r.y + Math.round(cardH * 0.82),
        `700 11px ${FONT_FAMILY}`,
        '#4ade80'
      );
      this.pushHit(`strat_${choice.id}`, r, () => {
        this.game.pickStratagem(choice.id);
      });
    });

    const rerollY = cardsStartY + choices.length * (cardH + gap) + 4;
    if (this.game.canRerollStratagems()) {
      const rerollR: Rect = { x: padX, y: rerollY, w: panelW, h: 40 };
      fillPill(ctx, rerollR, 'rgba(21, 94, 58, 0.95)', '#4ade80', 10);
      drawCenteredText(
        ctx,
        '🎲 免费换一批（本波限 1 次）',
        rerollR.x + rerollR.w * 0.5,
        rerollR.y + rerollR.h * 0.5,
        `700 13px ${FONT_FAMILY}`,
        '#ecfdf5'
      );
      this.pushHit('btn_strat_reroll', rerollR, () => {
        this.game.rerollStratagems();
      });
    } else {
      drawCenteredText(
        ctx,
        '✓ 本波免费换一批已使用',
        this.width * 0.5,
        rerollY + 18,
        `500 11px ${FONT_FAMILY}`,
        '#a8a29e'
      );
    }
  }

  private renderPauseModal(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = 'rgba(8, 6, 4, 0.78)';
    ctx.fillRect(0, 0, this.width, this.height);

    const boxW = Math.min(314, this.width - 36);
    const boxH = 312;
    const box: Rect = {
      x: (this.width - boxW) * 0.5,
      y: (this.height - boxH) * 0.5,
      w: boxW,
      h: boxH
    };
    fillPill(ctx, box, 'rgba(28, 20, 14, 0.97)', '#d4a853', 14);
    drawCenteredText(ctx, '军情暂歇', box.x + box.w * 0.5, box.y + 30, `800 19px ${FONT_FAMILY}`, '#fde68a');

    const pad = 20;
    const fullW = box.w - pad * 2;
    let by = box.y + 56;

    const pushRowBtn = (
      id: string,
      label: string,
      bg: string,
      fg: string,
      onTap: () => void
    ): void => {
      const r: Rect = { x: box.x + pad, y: by, w: fullW, h: 38 };
      fillPill(ctx, r, bg, 'rgba(253, 224, 71, 0.45)', 10);
      drawCenteredText(ctx, label, r.x + r.w * 0.5, r.y + r.h * 0.5, `700 14px ${FONT_FAMILY}`, fg);
      this.pushHit(id, r, onTap);
      by += 46;
    };

    pushRowBtn('pause_resume', '▶ 继续征战', 'rgba(202, 138, 4, 0.95)', '#1a1106', () => {
      this.overlay = 'none';
      this.game.paused = false;
      sound.playClick();
    });

    pushRowBtn('pause_restart', '↻ 重新本关', 'rgba(56, 38, 24, 0.95)', '#fffbeb', () => {
      this.overlay = 'none';
      this.game.restartCurrentMatch();
      this.game.paused = false;
      this.portraitPanX = 0;
      this.targetPortraitPanX = 0;
      sound.playClick();
    });

    // Side-by-side Settings & Tactical Codex
    const halfGap = 8;
    const halfW = Math.floor((fullW - halfGap) * 0.5);
    const setR: Rect = { x: box.x + pad, y: by, w: halfW, h: 38 };
    fillPill(ctx, setR, 'rgba(46, 34, 24, 0.95)', 'rgba(212, 168, 83, 0.5)', 10);
    drawCenteredText(ctx, '⚙ 音效画质', setR.x + setR.w * 0.5, setR.y + 19, `700 12.5px ${FONT_FAMILY}`, '#fde68a');
    this.pushHit('pause_settings', setR, () => {
      this.openModal('settings', 'pause');
    });

    const codR: Rect = { x: setR.x + halfW + halfGap, y: by, w: fullW - halfW - halfGap, h: 38 };
    fillPill(ctx, codR, 'rgba(28, 52, 86, 0.95)', '#60a5fa', 10);
    drawCenteredText(ctx, '❓ 战术图鉴', codR.x + codR.w * 0.5, codR.y + 19, `700 12.5px ${FONT_FAMILY}`, '#dbeafe');
    this.pushHit('pause_codex', codR, () => {
      this.openModal('codex', 'pause');
    });
    by += 46;

    pushRowBtn(
      'pause_mute',
      sound.isMuted() ? '🔊 开启全部声音' : '🔇 一键静音',
      'rgba(56, 38, 24, 0.95)',
      '#fffbeb',
      () => {
        sound.setMuted(!sound.isMuted());
      }
    );

    pushRowBtn('pause_title', '返回战役选关', 'rgba(127, 29, 29, 0.88)', '#fee2e2', () => {
      this.game.exitToTitle();
      this.overlay = 'title';
      sound.playClick();
    });
  }

  private renderMockAdModal(
    ctx: CanvasRenderingContext2D,
    mockAd: { title: string; remainingSec: number; totalSec: number }
  ): void {
    this.hitRegions = [];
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
    this.hitRegions = [];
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

    // 3. Next Story Stage (all 6 chapters) or Next Endgame Challenge CTA
    const nextEgId = won && this.game.activeEndgameChallengeId ? this.game.getNextEndgameChallengeId() : null;
    const nextId =
      won && !this.game.activeEndgameChallengeId ? this.game.getNextStoryCampaignId() : null;
    if (nextEgId) {
      const nextR: Rect = { x: box.x + 20, y: btnY, w: box.w - 40, h: 38 };
      fillPill(ctx, nextR, 'rgba(202, 138, 4, 0.96)', '#fef08a', 10);
      drawCenteredText(ctx, '⚡ 挑战下一残局', nextR.x + nextR.w * 0.5, nextR.y + 19, `800 14px ${FONT_FAMILY}`, '#1a1106');
      this.pushHit('res_next_eg', nextR, () => {
        wxAdManager.recordMatchCompletedAndMaybeShowInterstitial();
        this.startEndgame(nextEgId);
      });
      btnY += 44;
    } else if (nextId) {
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
      nextId || nextEgId ? 'rgba(56, 38, 24, 0.95)' : 'rgba(202, 138, 4, 0.96)',
      '#fde047',
      10
    );
    drawCenteredText(
      ctx,
      '↻ 极速重开',
      retryR.x + retryR.w * 0.5,
      retryR.y + 19,
      `700 12.5px ${FONT_FAMILY}`,
      nextId || nextEgId ? '#fffbeb' : '#1a1106'
    );
    this.pushHit('res_retry', retryR, () => {
      this.game.restartCurrentMatch();
      this.overlay = 'none';
      this.friendRankUploadedThisResult = false;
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
      const shortName = stripStageNumberPrefix(this.game.campaign.name);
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

    // 5. Privacy-Safe Explicit Friend Leaderboard Upload (`🏆 上传好友榜`) + Back to Title (side-by-side)
    btnY += 44;
    const rankR: Rect = { x: box.x + 20, y: btnY, w: halfW, h: 34 };
    fillPill(
      ctx,
      rankR,
      this.friendRankUploadedThisResult ? 'rgba(20, 83, 45, 0.92)' : 'rgba(54, 38, 22, 0.94)',
      this.friendRankUploadedThisResult ? '#4ade80' : '#fbbf24',
      10
    );
    drawCenteredText(
      ctx,
      this.friendRankUploadedThisResult ? '🏆 已上传好友榜✓' : '🏆 上传好友榜',
      rankR.x + rankR.w * 0.5,
      rankR.y + 17,
      `700 11.5px ${FONT_FAMILY}`,
      this.friendRankUploadedThisResult ? '#dcfce7' : '#fde68a',
      rankR.w - 8
    );
    this.pushHit('res_upload_friend_rank', rankR, () => {
      void this.uploadFriendRankScore();
    });

    const backR: Rect = { x: rankR.x + halfW + halfGap, y: btnY, w: halfW, h: 34 };
    fillPill(ctx, backR, 'rgba(42, 30, 22, 0.92)', 'rgba(212, 168, 83, 0.4)', 10);
    drawCenteredText(ctx, '返回战役选关', backR.x + backR.w * 0.5, backR.y + 17, `600 12px ${FONT_FAMILY}`, '#e7d5b5');
    this.pushHit('res_back', backR, () => {
      wxAdManager.recordMatchCompletedAndMaybeShowInterstitial();
      this.game.exitToTitle();
      this.overlay = 'title';
      this.friendRankUploadedThisResult = false;
      this.syncBannerScene('title');
      sound.playClick();
    });
  }
}
