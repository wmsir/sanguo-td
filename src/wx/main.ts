import { ALL_STORY_CAMPAIGN_IDS } from '../data/campaigns';
import { sound } from '../engine/audio';
import { GameEngine } from '../engine/game';
import { saveStore } from '../engine/storage';
import { platformEnv, TouchEventLike, TouchPoint } from '../platform/env';
import { wxAdManager } from '../platform/wxAdManager';
import { wxBridge } from '../platform/wxBridge';
import { assets, CORE_WX_ASSET_KEYS } from '../render/assets';
import type { CampaignId } from '../types';
import { WxCanvasHud } from './wxCanvasHud';

export interface StartWxOptions {
  /** Set true when wx/game.js owns wx.onTouch* forwarding into dispatchWxTouch */
  externalTouchBridge?: boolean;
}

interface RawWxTouchPoint {
  identifier?: number;
  clientX?: number;
  clientY?: number;
  pageX?: number;
  pageY?: number;
}

interface RawWxTouchEvent {
  touches?: RawWxTouchPoint[];
  changedTouches?: RawWxTouchPoint[];
  timeStamp?: number;
}

let activeHud: WxCanvasHud | null = null;
let rafId: number | null = null;
let started = false;

function normalizeRawTouch(ev: RawWxTouchEvent | TouchEventLike): TouchEventLike {
  const mapList = (items?: RawWxTouchPoint[] | TouchPoint[]): TouchPoint[] => {
    if (!Array.isArray(items)) return [];
    return items.map((t, i) => ({
      identifier: typeof t.identifier === 'number' ? t.identifier : i,
      clientX:
        typeof t.clientX === 'number'
          ? t.clientX
          : Number((t as RawWxTouchPoint).pageX ?? 0),
      clientY:
        typeof t.clientY === 'number'
          ? t.clientY
          : Number((t as RawWxTouchPoint).pageY ?? 0)
    }));
  };
  return {
    touches: mapList(ev?.touches),
    changedTouches: mapList(ev?.changedTouches),
    timeStamp: ev?.timeStamp
  };
}

/**
 * Unified touch entry point callable directly from `wx/game.js` (`wx.onTouchStart/Move/End`).
 */
export function dispatchWxTouch(
  phase: 'start' | 'move' | 'end' | 'cancel',
  rawEvent: RawWxTouchEvent | TouchEventLike
): void {
  if (!activeHud) return;
  const ev = normalizeRawTouch(rawEvent);
  if (phase === 'start') activeHud.handleTouchStart(ev);
  else if (phase === 'move') activeHud.handleTouchMove(ev);
  else if (phase === 'end') activeHud.handleTouchEnd(ev);
  else activeHud.handleTouchCancel();
}

/**
 * Bootstraps 《烽火三国：阵防奇谋》 on WeChat MiniGame (zero DOM, portrait single-hand 5-lane defense).
 */
export function startWxMiniGame(options?: StartWxOptions): void {
  if (started) return;
  started = true;

  // Preload ONLY Phase 1 core 5-lane defense assets bundled in the main package (<= 4MB)
  assets.preloadAll(CORE_WX_ASSET_KEYS);

  // Sync audio preferences from local WeChat storage
  sound.applyAudioSettings(saveStore.data.audio, false);

  const canvas = platformEnv.canvas.createMainCanvas();
  if (!canvas) {
    console.error('[SanguoTD WX] Main canvas unavailable');
    return;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    console.error('[SanguoTD WX] Canvas 2D context unavailable');
    return;
  }

  const rawLastStage = saveStore.data.lastCampaignId;
  const initialStage: CampaignId =
    (ALL_STORY_CAMPAIGN_IDS as readonly string[]).includes(rawLastStage) &&
    saveStore.isCampaignUnlocked(rawLastStage as CampaignId)
      ? (rawLastStage as CampaignId)
      : 'hulao';

  const game = new GameEngine(initialStage);
  const hud = new WxCanvasHud(game);
  activeHud = hud;

  // Wire Pure-IAA AdManager lifecycle hooks (auto-pause game + mute BGM during ad, resume cleanly on close)
  wxAdManager.setHooks({
    onAdPauseGame: () => hud.pauseForAd(),
    onAdResumeGame: () => hud.resumeAfterAd(),
    onAdToast: (msg) => game.showToast(msg, 2.6),
    onTrackEvent: (name, params) => wxBridge.trackEvent(name, params)
  });

  // Read CPS launch / return-flow query params (`stage=bowang`, `challenge=bowang_100grain`, etc.)
  const initialRoute = wxBridge.init((nextRoute) => {
    hud.applyLaunchRoute(nextRoute);
  });
  hud.applyLaunchRoute(initialRoute);

  // Asynchronously preload optional WeChat voice subpackage (`pkg_voices`) when available
  void wxBridge.loadSubpackage('pkg_voices').then((loaded) => {
    if (loaded) {
      sound.setVoiceAudioEnabled(true);
    }
  });

  const syncCanvasSize = () => {
    const metrics = platformEnv.getViewportMetrics();
    hud.updateViewportMetrics(metrics);
    const backing = hud.getCanvasBackingSize();
    if (canvas.width !== backing.width || canvas.height !== backing.height) {
      canvas.width = backing.width;
      canvas.height = backing.height;
    }
  };
  syncCanvasSize();

  if (!options?.externalTouchBridge) {
    platformEnv.touch.onTouchStart((ev) => hud.handleTouchStart(ev));
    platformEnv.touch.onTouchMove((ev) => hud.handleTouchMove(ev));
    platformEnv.touch.onTouchEnd((ev) => hud.handleTouchEnd(ev));
    platformEnv.touch.onTouchCancel(() => hud.handleTouchCancel());
  }

  platformEnv.audio.onAppHide(() => {
    hud.onAppBackground();
  });
  platformEnv.audio.onAppShow(() => {
    syncCanvasSize();
    hud.onAppForeground();
  });

  let lastTs = platformEnv.now();
  const frame = (ts: number) => {
    const now = typeof ts === 'number' && Number.isFinite(ts) ? ts : platformEnv.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;

    try {
      hud.update(dt);
      hud.render(ctx, now / 1000);
    } catch (err) {
      console.error('[SanguoTD WX] frame error:', err);
    }

    rafId = platformEnv.requestAnimationFrame(frame);
  };

  rafId = platformEnv.requestAnimationFrame(frame);
}

export function getActiveWxHud(): WxCanvasHud | null {
  return activeHud;
}

export function stopWxMiniGame(): void {
  if (rafId !== null) {
    platformEnv.cancelAnimationFrame(rafId);
    rafId = null;
  }
  activeHud = null;
  started = false;
}
