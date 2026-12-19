/**
 * Unified Pure-IAA Advertisement Manager for WeChat MiniGame.
 *
 * Strictly IAA only (Rewarded Video + Interstitial + Banner) — ZERO IAP / payment APIs.
 * Supports automatic Mock mode (dev / test / placeholder ad unit IDs) and real WeChat mode.
 */

export const AD_UNIT_IDS = {
  REWARDED_VIDEO: 'adunit-PLACEHOLDER-REWARDED-VIDEO',
  INTERSTITIAL: 'adunit-PLACEHOLDER-INTERSTITIAL',
  BANNER: 'adunit-PLACEHOLDER-BANNER'
} as const;

export type RewardedAdPlacement =
  | 'REVIVE'
  | 'SPEED_3X'
  | 'REFRESH_HERO'
  | 'FREE_ULTIMATE'
  | 'DOUBLE_REWARD';

export type BannerScene = 'title' | 'battle' | 'pause' | 'result';

export interface RewardedAdResult {
  completed: boolean;
  placement: RewardedAdPlacement;
  mode: 'mock' | 'wechat';
  error?: string;
}

export interface MockAdOverlayState {
  active: boolean;
  placement: RewardedAdPlacement;
  title: string;
  remainingSec: number;
  totalSec: number;
}

export interface AdLifecycleHooks {
  onAdPauseGame?: () => void;
  onAdResumeGame?: () => void;
  onAdToast?: (message: string) => void;
  onTrackEvent?: (name: string, params?: Record<string, unknown>) => void;
}

interface WxRewardedVideoAdLike {
  load(): Promise<void>;
  show(): Promise<void>;
  onClose(cb: (res?: { isEnded?: boolean }) => void): void;
  offClose?(cb: (res?: { isEnded?: boolean }) => void): void;
  onError(cb: (err: unknown) => void): void;
  offError?(cb: (err: unknown) => void): void;
}

interface WxInterstitialAdLike {
  load?(): Promise<void>;
  show(): Promise<void>;
  onError?(cb: (err: unknown) => void): void;
  onClose?(cb: () => void): void;
}

interface WxBannerAdLike {
  show(): Promise<void> | void;
  hide(): void;
  destroy(): void;
  onError?(cb: (err: unknown) => void): void;
  style?: { left?: number; top?: number; width?: number; height?: number };
}

interface WxAdGlobal {
  createRewardedVideoAd?(opts: { adUnitId: string }): WxRewardedVideoAdLike;
  createInterstitialAd?(opts: { adUnitId: string }): WxInterstitialAdLike;
  createBannerAd?(opts: {
    adUnitId: string;
    adIntervals?: number;
    style: { left: number; top: number; width: number };
  }): WxBannerAdLike;
  getSystemInfoSync?(): { windowWidth?: number; windowHeight?: number; safeArea?: { bottom?: number } };
}

const PLACEMENT_LABELS: Record<RewardedAdPlacement, string> = {
  REVIVE: '绝境复活 · 恢复50%城防并震退敌军',
  SPEED_3X: '解锁本局 3 倍速畅爽推关',
  REFRESH_HERO: '急调军饷 · +120粮/+50铁并清空武将冷却',
  FREE_ULTIMATE: '战意沸腾 · 立刻触发合体/满怒大招',
  DOUBLE_REWARD: '双倍战利品 · 翻倍领取铜钱与精铁'
};

export const INTERSTITIAL_MIN_COOLDOWN_MS = 90_000;
export const INTERSTITIAL_NOVICE_GRACE_MATCHES = 2;

function getWxAdApi(): WxAdGlobal | null {
  const g = globalThis as unknown as { wx?: WxAdGlobal };
  return g && typeof g.wx === 'object' && g.wx !== null ? g.wx : null;
}

function isRealAdUnitId(id: string): boolean {
  return Boolean(id) && !id.includes('PLACEHOLDER');
}

export class WxAdManager {
  private hooks: AdLifecycleHooks = {};
  private rewardedAd: WxRewardedVideoAdLike | null = null;
  private interstitialAd: WxInterstitialAdLike | null = null;
  private bannerAd: WxBannerAdLike | null = null;

  private rewardedBusy = false;
  private bannerVisible = false;
  private currentBannerScene: BannerScene = 'title';

  private completedMatches = 0;
  private lastInterstitialShownAtMs = 0;
  private interstitialShowCount = 0;

  // Mock mode state & test hooks
  private mockDurationMs = 1500;
  private simulateLoadFailure = false;
  private mockOverlay: MockAdOverlayState | null = null;
  private mockTimer: ReturnType<typeof setInterval> | null = null;
  private mockResolver: ((res: RewardedAdResult) => void) | null = null;

  setHooks(hooks: AdLifecycleHooks): void {
    this.hooks = { ...this.hooks, ...hooks };
  }

  /** Test/dev configuration: shorten mock countdown or simulate ad network failure cleanly */
  configureMock(opts: { durationMs?: number; simulateLoadFailure?: boolean }): void {
    if (typeof opts.durationMs === 'number' && opts.durationMs >= 0) {
      this.mockDurationMs = opts.durationMs;
    }
    if (typeof opts.simulateLoadFailure === 'boolean') {
      this.simulateLoadFailure = opts.simulateLoadFailure;
    }
  }

  isRewardedBusy(): boolean {
    return this.rewardedBusy;
  }

  getMockOverlay(): MockAdOverlayState | null {
    return this.mockOverlay;
  }

  getBannerState(): { visible: boolean; scene: BannerScene } {
    return { visible: this.bannerVisible, scene: this.currentBannerScene };
  }

  getInterstitialStats(): {
    completedMatches: number;
    interstitialShowCount: number;
    lastInterstitialShownAtMs: number;
  } {
    return {
      completedMatches: this.completedMatches,
      interstitialShowCount: this.interstitialShowCount,
      lastInterstitialShownAtMs: this.lastInterstitialShownAtMs
    };
  }

  /** Allows players/tests to dismiss mock ad early (no reward granted) */
  cancelMockAdEarly(): void {
    if (!this.mockOverlay || !this.mockResolver) return;
    const placement = this.mockOverlay.placement;
    this.clearMockTimers();
    this.mockOverlay = null;
    this.rewardedBusy = false;
    this.hooks.onAdResumeGame?.();
    this.hooks.onAdToast?.('未看完视频，暂未发放奖励');
    const resolve = this.mockResolver;
    this.mockResolver = null;
    resolve({ completed: false, placement, mode: 'mock' });
  }

  private clearMockTimers(): void {
    if (this.mockTimer !== null) {
      clearInterval(this.mockTimer);
      this.mockTimer = null;
    }
  }

  private canUseRealRewarded(): boolean {
    const wxApi = getWxAdApi();
    return Boolean(wxApi?.createRewardedVideoAd && isRealAdUnitId(AD_UNIT_IDS.REWARDED_VIDEO));
  }

  /**
   * Displays a Rewarded Video Ad for one of the 5 core IAA placements.
   * Guards against duplicate taps, pauses game/audio while playing, retries once on load error,
   * and degrades gracefully with a user-friendly toast without ever freezing gameplay.
   */
  showRewardedVideo(placement: RewardedAdPlacement): Promise<RewardedAdResult> {
    if (this.rewardedBusy) {
      return Promise.resolve({
        completed: false,
        placement,
        mode: this.canUseRealRewarded() ? 'wechat' : 'mock',
        error: 'ad_in_progress'
      });
    }

    this.rewardedBusy = true;
    this.hooks.onTrackEvent?.('iaa_rewarded_request', { placement });

    if (this.simulateLoadFailure) {
      this.rewardedBusy = false;
      this.hooks.onAdToast?.('激励视频加载失败，请稍后重试（不影响继续战斗）');
      this.hooks.onTrackEvent?.('iaa_rewarded_error', { placement, reason: 'simulated_failure' });
      return Promise.resolve({
        completed: false,
        placement,
        mode: 'mock',
        error: 'load_failed'
      });
    }

    // Pause game loop & suspend BGM before displaying ad
    this.hooks.onAdPauseGame?.();

    if (!this.canUseRealRewarded()) {
      return this.runMockRewardedVideo(placement);
    }

    return this.runWeChatRewardedVideo(placement);
  }

  private runMockRewardedVideo(placement: RewardedAdPlacement): Promise<RewardedAdResult> {
    return new Promise<RewardedAdResult>((resolve) => {
      const totalMs = Math.max(0, this.mockDurationMs);
      const startMs = Date.now();
      this.mockResolver = resolve;
      this.mockOverlay = {
        active: true,
        placement,
        title: PLACEMENT_LABELS[placement],
        remainingSec: totalMs / 1000,
        totalSec: Math.max(0.1, totalMs / 1000)
      };

      const finishSuccess = () => {
        this.clearMockTimers();
        this.mockOverlay = null;
        this.rewardedBusy = false;
        this.hooks.onAdResumeGame?.();
        this.hooks.onTrackEvent?.('iaa_rewarded_complete', { placement, mode: 'mock' });
        const fn = this.mockResolver;
        this.mockResolver = null;
        fn?.({ completed: true, placement, mode: 'mock' });
      };

      if (totalMs <= 0) {
        finishSuccess();
        return;
      }

      const tickMs = Math.min(80, Math.max(10, Math.floor(totalMs / 10)));
      this.mockTimer = setInterval(() => {
        const elapsed = Date.now() - startMs;
        const leftMs = Math.max(0, totalMs - elapsed);
        if (this.mockOverlay) {
          this.mockOverlay.remainingSec = leftMs / 1000;
        }
        if (leftMs <= 0) {
          finishSuccess();
        }
      }, tickMs);
    });
  }

  private runWeChatRewardedVideo(placement: RewardedAdPlacement): Promise<RewardedAdResult> {
    const wxApi = getWxAdApi();
    const createAd = wxApi?.createRewardedVideoAd;
    if (!wxApi || !createAd) {
      return this.runMockRewardedVideo(placement);
    }

    return new Promise<RewardedAdResult>((resolve) => {
      try {
        if (!this.rewardedAd) {
          this.rewardedAd = createAd.call(wxApi, {
            adUnitId: AD_UNIT_IDS.REWARDED_VIDEO
          });
          this.rewardedAd.onError(() => {
            // Handled via show/load rejection promise chain
          });
        }

        const ad = this.rewardedAd;
        let settled = false;

        const cleanupAndFinish = (completed: boolean, error?: string) => {
          if (settled) return;
          settled = true;
          try {
            ad.offClose?.(onClose);
          } catch {
            // Ignore listener detach errors
          }
          this.rewardedBusy = false;
          this.hooks.onAdResumeGame?.();
          if (completed) {
            this.hooks.onTrackEvent?.('iaa_rewarded_complete', { placement, mode: 'wechat' });
          } else if (error) {
            this.hooks.onAdToast?.('广告暂未就绪，请稍后再试');
            this.hooks.onTrackEvent?.('iaa_rewarded_error', { placement, reason: error });
          } else {
            this.hooks.onAdToast?.('需观看完整视频才可领取奖励');
          }
          resolve({ completed, placement, mode: 'wechat', error });
        };

        const onClose = (res?: { isEnded?: boolean }) => {
          const ended = res === undefined || Boolean(res.isEnded);
          cleanupAndFinish(ended);
        };

        ad.onClose(onClose);
        ad.show().catch(() => {
          // Single retry via explicit load() -> show() as recommended by WeChat official docs
          ad.load()
            .then(() => ad.show())
            .catch(() => {
              cleanupAndFinish(false, 'wx_show_failed');
            });
        });
      } catch {
        this.rewardedBusy = false;
        this.hooks.onAdResumeGame?.();
        this.hooks.onAdToast?.('广告组件暂不可用，请稍后再试');
        resolve({ completed: false, placement, mode: 'wechat', error: 'wx_exception' });
      }
    });
  }

  /**
   * Restrained Banner policy (2.3):
   * Allowed ONLY on title / pause / result screens. Strictly hidden during active battle.
   */
  setBannerScene(scene: BannerScene): void {
    this.currentBannerScene = scene;
    if (scene === 'battle') {
      this.hideBanner();
      return;
    }
    this.showBanner();
  }

  showBanner(): void {
    if (this.currentBannerScene === 'battle') return;
    if (this.bannerVisible) return;
    this.bannerVisible = true;

    const wxApi = getWxAdApi();
    if (!wxApi?.createBannerAd || !isRealAdUnitId(AD_UNIT_IDS.BANNER)) {
      return;
    }

    try {
      if (!this.bannerAd) {
        const sys = wxApi.getSystemInfoSync?.() ?? {};
        const winW = Math.max(320, Number(sys.windowWidth) || 390);
        const safeBottom = Math.min(Number(sys.windowHeight) || 844, Number(sys.safeArea?.bottom) || 844);
        const bannerW = Math.min(320, winW - 24);
        this.bannerAd = wxApi.createBannerAd({
          adUnitId: AD_UNIT_IDS.BANNER,
          adIntervals: 30,
          style: {
            left: Math.round((winW - bannerW) * 0.5),
            top: Math.max(0, safeBottom - 96),
            width: bannerW
          }
        });
        this.bannerAd.onError?.(() => {
          this.bannerVisible = false;
        });
      }
      const p = this.bannerAd.show();
      if (p && typeof (p as Promise<void>).catch === 'function') {
        (p as Promise<void>).catch(() => {
          this.bannerVisible = false;
        });
      }
    } catch {
      this.bannerVisible = false;
    }
  }

  hideBanner(): void {
    if (!this.bannerVisible && !this.bannerAd) return;
    this.bannerVisible = false;
    try {
      this.bannerAd?.hide();
    } catch {
      // Ignore hide errors
    }
  }

  /**
   * Restrained Interstitial policy (2.3):
   * - Never fires on the player's first 2 completed matches (novice grace).
   * - Minimum 90-second cooldown between displays.
   * - Only invoked when leaving post-match settlement.
   */
  recordMatchCompletedAndMaybeShowInterstitial(nowMs = Date.now()): {
    shown: boolean;
    reason: 'novice_grace' | 'cooldown' | 'shown_mock' | 'shown_wechat' | 'error';
  } {
    this.completedMatches++;
    if (this.completedMatches <= INTERSTITIAL_NOVICE_GRACE_MATCHES) {
      return { shown: false, reason: 'novice_grace' };
    }
    if (
      this.lastInterstitialShownAtMs > 0 &&
      nowMs - this.lastInterstitialShownAtMs < INTERSTITIAL_MIN_COOLDOWN_MS
    ) {
      return { shown: false, reason: 'cooldown' };
    }

    this.lastInterstitialShownAtMs = nowMs;
    this.interstitialShowCount++;

    const wxApi = getWxAdApi();
    if (!wxApi?.createInterstitialAd || !isRealAdUnitId(AD_UNIT_IDS.INTERSTITIAL)) {
      this.hooks.onTrackEvent?.('iaa_interstitial_shown', { mode: 'mock', matches: this.completedMatches });
      return { shown: true, reason: 'shown_mock' };
    }

    try {
      if (!this.interstitialAd) {
        this.interstitialAd = wxApi.createInterstitialAd({
          adUnitId: AD_UNIT_IDS.INTERSTITIAL
        });
        this.interstitialAd.onError?.(() => {
          // Swallow interstitial load errors silently
        });
      }
      void this.interstitialAd.show().catch(() => {
        // Ignore show rejection on low fill
      });
      this.hooks.onTrackEvent?.('iaa_interstitial_shown', { mode: 'wechat', matches: this.completedMatches });
      return { shown: true, reason: 'shown_wechat' };
    } catch {
      return { shown: false, reason: 'error' };
    }
  }

  resetForTests(): void {
    this.clearMockTimers();
    this.mockOverlay = null;
    this.mockResolver = null;
    this.rewardedBusy = false;
    this.bannerVisible = false;
    this.currentBannerScene = 'title';
    this.completedMatches = 0;
    this.lastInterstitialShownAtMs = 0;
    this.interstitialShowCount = 0;
    this.simulateLoadFailure = false;
    this.mockDurationMs = 1500;
  }
}

export const wxAdManager = new WxAdManager();
