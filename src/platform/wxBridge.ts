import type { CampaignId } from '../types';

/**
 * WeChat MiniGame CPS Bridge, Return-Flow Query Parser, Dynamic Share & Privacy Compliance Manifest.
 *
 * Aligns with the 2026-12-16 WeChat Video Channels CPS policy (valid through 2027-06-30):
 * - Reads `wx.getLaunchOptionsSync()` & `wx.onShow(res)` query parameters (`stage`, `challenge`, `channel`, `creator`)
 * - Routes players directly to featured stages or viral Endgame Challenges (`残局试炼`)
 * - Exposes `trackEvent(name, params)` telemetry hook without accessing any sensitive privacy APIs
 */

export type EndgameChallengeId =
  | 'bowang_100grain'
  | 'hulao_lubu_clutch'
  | 'changban_zhaoyun_solo'
  | 'chibi_east_wind'
  | 'guandu_supply_raid'
  | 'xicheng_empty_fort_clutch';

export interface WxLaunchRoute {
  stage?: CampaignId;
  challenge?: EndgameChallengeId;
  scene: number;
  channel: string;
  creatorId?: string;
  isReturnFlow: boolean;
  rawQuery: Record<string, string>;
}

export interface WxSharePayload {
  title: string;
  query: string;
  imageUrl?: string;
}

export interface WxTrackedEvent {
  name: string;
  params: Record<string, unknown>;
  ts: number;
}

export interface WxFriendRankPostResult {
  ok: boolean;
  uploaded: boolean;
  notifiedOpenData: boolean;
  endlessWave: number;
  trialBestSec: number;
}

export const WX_SHARE_COVER_PATH = 'assets/share_cover.jpg';

interface WxLaunchOptionsLike {
  scene?: number;
  query?: Record<string, unknown>;
}

interface WxOpenDataContextLike {
  canvas?: unknown;
  postMessage?(message: Record<string, unknown>): void;
}

interface WxBridgeGlobal {
  getLaunchOptionsSync?(): WxLaunchOptionsLike;
  onShow?(cb: (res?: WxLaunchOptionsLike) => void): void;
  offShow?(cb: (res?: WxLaunchOptionsLike) => void): void;
  shareAppMessage?(opts: { title: string; query?: string; imageUrl?: string }): void;
  showShareMenu?(opts: { withShareTicket?: boolean; menus?: string[] }): void;
  onShareAppMessage?(cb: () => { title: string; query?: string; imageUrl?: string }): void;
  reportEvent?(eventId: string, data: Record<string, unknown>): void;
  setUserCloudStorage?(opts: {
    KVDataList: Array<{ key: string; value: string }>;
    success?: () => void;
    fail?: (err: unknown) => void;
  }): void;
  getOpenDataContext?(): WxOpenDataContextLike | null;
  loadSubpackage?(opts: {
    name: string;
    success?: () => void;
    fail?: (err: unknown) => void;
  }): { onProgressUpdate?: (cb: (res: { progress: number }) => void) => void } | void;
}

const ALLOWED_STAGE_IDS: readonly CampaignId[] = [
  'hulao',
  'bowang',
  'changban',
  'chibi',
  'guandu',
  'yiling',
  'endless',
  'trial'
];

/**
 * Pre-submission Privacy & Compliance Self-Audit Manifest (Phase 2.5).
 * Confirms ZERO unapproved sensitive privacy interfaces are called by this codebase.
 */
export const WX_PRIVACY_COMPLIANCE_MANIFEST = {
  monetizationModel: 'pure_iaa_only',
  usesVirtualPaymentOrIAP: false,
  friendCloudLeaderboard: 'explicit_on_demand_only',
  sensitiveApisCalled: {
    getPhoneNumber: false,
    getLocation: false,
    writePhotosAlbum: false,
    chooseMediaOrAlbum: false,
    getUserProfile: false,
    getWeRunData: false,
    recordAudio: false,
    clipboardWrite: false
  },
  mpPrivacyGuideNotes: [
    '当前纯 IAA 版本仅使用本地存储（wx.setStorageSync）、基础音频、触控、分享与广告组件，不采集手机号/地理位置/相册/麦克风/头像昵称。',
    '好友排行榜（wx.setUserCloudStorage 与 openDataContext）仅在玩家显式提交或打开好友榜时按需触发，冷启动不主动调用；发版前按需在 MP 后台《用户隐私保护指引》勾选好友关系链项即可。'
  ]
} as const;

function getWxBridgeApi(): WxBridgeGlobal | null {
  const g = globalThis as unknown as { wx?: WxBridgeGlobal };
  return g && typeof g.wx === 'object' && g.wx !== null ? g.wx : null;
}

function normalizeQueryMap(raw?: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const key in raw) {
    const val = raw[key];
    if (val !== undefined && val !== null) {
      out[key.trim().toLowerCase()] = String(val).trim();
    }
  }
  return out;
}

function parseStageParam(val?: string): CampaignId | undefined {
  if (!val) return undefined;
  const low = val.toLowerCase();
  if ((ALLOWED_STAGE_IDS as readonly string[]).includes(low)) {
    return low as CampaignId;
  }
  return undefined;
}

function parseChallengeParam(val?: string): EndgameChallengeId | undefined {
  if (!val) return undefined;
  const low = val.toLowerCase();
  if (low === 'bowang_100grain' || low === 'low_hp' || low === 'bowang_clutch') {
    return 'bowang_100grain';
  }
  if (low === 'hulao_lubu_clutch' || low === 'lubu' || low === 'hulao_clutch') {
    return 'hulao_lubu_clutch';
  }
  if (low === 'changban_zhaoyun_solo' || low === 'changban_clutch' || low === 'zhaoyun') {
    return 'changban_zhaoyun_solo';
  }
  if (low === 'chibi_east_wind' || low === 'chibi_clutch' || low === 'east_wind') {
    return 'chibi_east_wind';
  }
  if (low === 'guandu_supply_raid' || low === 'guandu_clutch' || low === 'guandu') {
    return 'guandu_supply_raid';
  }
  if (low === 'xicheng_empty_fort_clutch' || low === 'xicheng' || low === 'empty_fort') {
    return 'xicheng_empty_fort_clutch';
  }
  return undefined;
}

/**
 * Pure parser for WeChat launch / onShow options (`wx.getLaunchOptionsSync()` / `wx.onShow(res)`).
 */
export function parseWxLaunchOptions(opts?: WxLaunchOptionsLike | null): WxLaunchRoute {
  const query = normalizeQueryMap(opts?.query);
  const scene = typeof opts?.scene === 'number' && Number.isFinite(opts.scene) ? opts.scene : 0;
  const stage = parseStageParam(query.stage);
  const challenge = parseChallengeParam(query.challenge);
  const channel = query.channel || query.from || (scene === 1177 || scene === 1195 ? 'video_channels_cps' : 'organic');
  const creatorId = query.creator || query.cid || undefined;
  // Return-flow scenes (Video Channels card, share card, recently used, or explicit ref/creator query)
  const isReturnFlow = Boolean(
    creatorId ||
      query.ref === 'share' ||
      query.channel === 'cps_return' ||
      scene === 1007 ||
      scene === 1008 ||
      scene === 1177 ||
      scene === 1195
  );

  return {
    stage,
    challenge,
    scene,
    channel,
    creatorId,
    isReturnFlow,
    rawQuery: query
  };
}

class WxPlatformBridge {
  private lastRoute: WxLaunchRoute = parseWxLaunchOptions(null);
  private routeListeners = new Set<(route: WxLaunchRoute) => void>();
  private eventBuffer: WxTrackedEvent[] = [];
  private loadedSubpackages = new Set<string>();
  private initialized = false;
  private defaultSharePayload: WxSharePayload = {
    title: '五路阵防×五行合体！敢来挑战博望坡100粮守残城吗？',
    query: 'stage=bowang&challenge=bowang_100grain&ref=share',
    imageUrl: WX_SHARE_COVER_PATH
  };

  init(onRoute?: (route: WxLaunchRoute) => void): WxLaunchRoute {
    if (onRoute) {
      this.routeListeners.add(onRoute);
    }
    const wxApi = getWxBridgeApi();
    if (!this.initialized) {
      this.initialized = true;
      try {
        const launch = wxApi?.getLaunchOptionsSync?.();
        this.lastRoute = parseWxLaunchOptions(launch);
        this.trackEvent('wx_launch', {
          scene: this.lastRoute.scene,
          channel: this.lastRoute.channel,
          stage: this.lastRoute.stage ?? '',
          challenge: this.lastRoute.challenge ?? '',
          creatorId: this.lastRoute.creatorId ?? '',
          isReturnFlow: this.lastRoute.isReturnFlow
        });
      } catch {
        this.lastRoute = parseWxLaunchOptions(null);
      }

      try {
        wxApi?.showShareMenu?.({
          withShareTicket: false,
          menus: ['shareAppMessage', 'shareTimeline']
        });
        wxApi?.onShareAppMessage?.(() => ({
          title: this.defaultSharePayload.title,
          query: this.defaultSharePayload.query,
          imageUrl: this.defaultSharePayload.imageUrl
        }));
      } catch {
        // Ignore on non-wx environments
      }

      if (wxApi?.onShow) {
        wxApi.onShow((res) => {
          const next = parseWxLaunchOptions(res);
          const hasDeepLink = Boolean(next.stage || next.challenge);
          if (hasDeepLink || next.scene !== this.lastRoute.scene || next.channel !== this.lastRoute.channel) {
            this.lastRoute = next;
            this.trackEvent('wx_on_show', {
              scene: next.scene,
              channel: next.channel,
              stage: next.stage ?? '',
              challenge: next.challenge ?? '',
              isReturnFlow: next.isReturnFlow
            });
            if (hasDeepLink) {
              for (const fn of this.routeListeners) {
                try {
                  fn(next);
                } catch {
                  // Isolate route listener errors
                }
              }
            }
          }
        });
      }
    }

    return this.lastRoute;
  }

  getLastLaunchRoute(): WxLaunchRoute {
    return this.lastRoute;
  }

  setDefaultSharePayload(payload: WxSharePayload): void {
    this.defaultSharePayload = {
      ...payload,
      imageUrl: payload.imageUrl || WX_SHARE_COVER_PATH
    };
  }

  /**
   * Builds a high-conversion Video Channels / WeChat friend share card payload
   * with CPS return-flow query params (`stage=...&challenge=...&ref=share`).
   */
  buildBattleReportShare(opts: {
    stageId: CampaignId;
    stageShortName: string;
    citadelHpPct: number;
    won: boolean;
    stars: number;
    challengeId?: EndgameChallengeId | null;
  }): WxSharePayload {
    const pct = Math.max(0, Math.min(100, Math.round(opts.citadelHpPct)));
    const challengeParam = opts.challengeId ? `&challenge=${opts.challengeId}` : '';
    const query = `stage=${opts.stageId}${challengeParam}&ref=share&channel=share_card`;
    let title: string;
    if (opts.won && pct <= 25) {
      title = `我仅剩 ${pct}% 城血丝血逆袭守住【${opts.stageShortName}】！敢来挑战吗？`;
    } else if (opts.won && opts.stars >= 3) {
      title = `三星斩将拿下【${opts.stageShortName}】（剩 ${pct}% 血）！五路合体阵等你来破！`;
    } else if (opts.won) {
      title = `我在【${opts.stageShortName}】守城告捷（剩 ${pct}% 血），敢来冲三星斩将吗？`;
    } else {
      title = `【${opts.stageShortName}】敌军压境太凶猛，快来帮我守住城池反杀！`;
    }
    return { title, query, imageUrl: WX_SHARE_COVER_PATH };
  }

  shareAppMessage(payload: WxSharePayload): boolean {
    const resolvedPayload: WxSharePayload = {
      ...payload,
      imageUrl: payload.imageUrl || WX_SHARE_COVER_PATH
    };
    this.setDefaultSharePayload(resolvedPayload);
    this.trackEvent('wx_share_click', {
      title: resolvedPayload.title,
      query: resolvedPayload.query,
      imageUrl: resolvedPayload.imageUrl
    });
    const wxApi = getWxBridgeApi();
    if (!wxApi?.shareAppMessage) {
      return false;
    }
    try {
      wxApi.shareAppMessage({
        title: resolvedPayload.title,
        query: resolvedPayload.query,
        imageUrl: resolvedPayload.imageUrl
      });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Explicitly uploads friend leaderboard scores (`endlessWave`, `trialBestSec`) to WeChat Cloud Storage
   * and notifies OpenDataContext. Never invoked during launch/init — call ONLY on explicit score submission.
   */
  async postFriendRankScore(
    endlessWave: number,
    trialBestSec: number
  ): Promise<WxFriendRankPostResult> {
    const safeWave = Math.max(0, Math.floor(Number.isFinite(endlessWave) ? endlessWave : 0));
    const safeTrialSec = Math.max(0, Math.round(Number.isFinite(trialBestSec) ? trialBestSec : 0));
    const updatedAt = Math.floor(Date.now() / 1000);
    const wxApi = getWxBridgeApi();

    let uploaded = false;
    if (wxApi?.setUserCloudStorage) {
      const kvDataList: Array<{ key: string; value: string }> = [
        {
          key: 'sanguo_endless_wave',
          value: JSON.stringify({ wxgame: { score: safeWave, update_time: updatedAt } })
        },
        {
          key: 'sanguo_trial_best_sec',
          value: JSON.stringify({ wxgame: { score: safeTrialSec, update_time: updatedAt } })
        }
      ];
      uploaded = await new Promise<boolean>((resolve) => {
        try {
          wxApi.setUserCloudStorage!({
            KVDataList: kvDataList,
            success: () => resolve(true),
            fail: () => resolve(false)
          });
        } catch {
          resolve(false);
        }
      });
    }

    let notifiedOpenData = false;
    try {
      const openCtx = wxApi?.getOpenDataContext?.();
      if (openCtx && typeof openCtx.postMessage === 'function') {
        openCtx.postMessage({
          type: 'UPDATE_SCORE_HINT',
          endlessWave: safeWave,
          trialBestSec: safeTrialSec,
          updatedAt
        });
        notifiedOpenData = true;
      }
    } catch {
      notifiedOpenData = false;
    }

    this.trackEvent('wx_friend_rank_post', {
      endlessWave: safeWave,
      trialBestSec: safeTrialSec,
      uploaded,
      notifiedOpenData
    });

    return {
      ok: uploaded || notifiedOpenData,
      uploaded,
      notifiedOpenData,
      endlessWave: safeWave,
      trialBestSec: safeTrialSec
    };
  }

  /**
   * Loads an optional WeChat subpackage asynchronously (`pkg_voices` / `pkg_extra_modes`).
   */
  loadSubpackage(name: 'pkg_voices' | 'pkg_extra_modes'): Promise<boolean> {
    if (this.loadedSubpackages.has(name)) {
      return Promise.resolve(true);
    }
    const wxApi = getWxBridgeApi();
    if (!wxApi?.loadSubpackage) {
      return Promise.resolve(false);
    }
    return new Promise<boolean>((resolve) => {
      try {
        wxApi.loadSubpackage!({
          name,
          success: () => {
            this.loadedSubpackages.add(name);
            this.trackEvent('wx_subpackage_loaded', { name });
            resolve(true);
          },
          fail: () => {
            resolve(false);
          }
        });
      } catch {
        resolve(false);
      }
    });
  }

  trackEvent(name: string, params: Record<string, unknown> = {}): void {
    const entry: WxTrackedEvent = { name, params, ts: Date.now() };
    this.eventBuffer.push(entry);
    if (this.eventBuffer.length > 64) {
      this.eventBuffer.shift();
    }
    const wxApi = getWxBridgeApi();
    try {
      wxApi?.reportEvent?.(name, params);
    } catch {
      // Ignore analytics transport errors
    }
  }

  getTrackedEvents(): readonly WxTrackedEvent[] {
    return this.eventBuffer;
  }

  resetForTests(): void {
    this.eventBuffer = [];
    this.routeListeners.clear();
    this.loadedSubpackages.clear();
    this.initialized = false;
    this.lastRoute = parseWxLaunchOptions(null);
    this.defaultSharePayload = {
      title: '五路阵防×五行合体！敢来挑战博望坡100粮守残城吗？',
      query: 'stage=bowang&challenge=bowang_100grain&ref=share',
      imageUrl: WX_SHARE_COVER_PATH
    };
  }
}

export const wxBridge = new WxPlatformBridge();
