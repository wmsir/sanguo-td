import type { CampaignId } from '../types';

/**
 * WeChat MiniGame CPS Bridge, Return-Flow Query Parser, Dynamic Share & Privacy Compliance Manifest.
 *
 * Aligns with the 2026-12-16 WeChat Video Channels CPS policy (valid through 2027-06-30):
 * - Reads `wx.getLaunchOptionsSync()` & `wx.onShow(res)` query parameters (`stage`, `challenge`, `channel`, `creator`)
 * - Routes players directly to featured stages or viral Endgame Challenges (`残局试炼`)
 * - Exposes `trackEvent(name, params)` telemetry hook without accessing any sensitive privacy APIs
 */

export type EndgameChallengeId = 'bowang_100grain' | 'hulao_lubu_clutch';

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

interface WxLaunchOptionsLike {
  scene?: number;
  query?: Record<string, unknown>;
}

interface WxBridgeGlobal {
  getLaunchOptionsSync?(): WxLaunchOptionsLike;
  onShow?(cb: (res?: WxLaunchOptionsLike) => void): void;
  offShow?(cb: (res?: WxLaunchOptionsLike) => void): void;
  shareAppMessage?(opts: { title: string; query?: string; imageUrl?: string }): void;
  showShareMenu?(opts: { withShareTicket?: boolean; menus?: string[] }): void;
  onShareAppMessage?(cb: () => { title: string; query?: string; imageUrl?: string }): void;
  reportEvent?(eventId: string, data: Record<string, unknown>): void;
  loadSubpackage?(opts: {
    name: string;
    success?: () => void;
    fail?: (err: unknown) => void;
  }): { onProgressUpdate?: (cb: (res: { progress: number }) => void) => void } | void;
}

const ALLOWED_STAGE_IDS: readonly CampaignId[] = ['hulao', 'bowang', 'changban', 'chibi'];

/**
 * Pre-submission Privacy & Compliance Self-Audit Manifest (Phase 2.5).
 * Confirms ZERO unapproved sensitive privacy interfaces are called by this codebase.
 */
export const WX_PRIVACY_COMPLIANCE_MANIFEST = {
  monetizationModel: 'pure_iaa_only',
  usesVirtualPaymentOrIAP: false,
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
    '当前纯 IAA 版本仅使用本地存储（wx.setStorageSync）、基础音频、触控与广告组件，不采集手机号/地理位置/相册/麦克风。',
    '若后续在微信 MP 后台启用好友排行榜或自定义昵称头像分享，需在《用户隐私保护指引》勾选对应条款后再发版。'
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
    query: 'stage=bowang&challenge=bowang_100grain&ref=share'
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
    this.defaultSharePayload = { ...payload };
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
    return { title, query };
  }

  shareAppMessage(payload: WxSharePayload): boolean {
    this.setDefaultSharePayload(payload);
    this.trackEvent('wx_share_click', { title: payload.title, query: payload.query });
    const wxApi = getWxBridgeApi();
    if (!wxApi?.shareAppMessage) {
      return false;
    }
    try {
      wxApi.shareAppMessage({
        title: payload.title,
        query: payload.query,
        imageUrl: payload.imageUrl
      });
      return true;
    } catch {
      return false;
    }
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
  }
}

export const wxBridge = new WxPlatformBridge();
