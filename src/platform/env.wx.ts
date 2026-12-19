import { ensureRoundRectPolyfill } from './canvasPolyfill';
import type {
  AudioAdapter,
  CanvasFactory,
  InnerAudioHandle,
  MenuButtonRect,
  NetCapability,
  PlatformEnv,
  SafeAreaRect,
  StorageAdapter,
  TouchAdapter,
  TouchEventLike,
  TouchPoint,
  ViewportMetrics
} from './envTypes';

export * from './envTypes';

interface WxTouchItem {
  identifier?: number;
  clientX?: number;
  clientY?: number;
  pageX?: number;
  pageY?: number;
}

interface WxTouchEvent {
  touches?: WxTouchItem[];
  changedTouches?: WxTouchItem[];
  timeStamp?: number;
}

interface WxInnerAudioContext {
  src: string;
  volume: number;
  loop: boolean;
  play(): void;
  pause(): void;
  stop(): void;
  seek(position: number): void;
  destroy(): void;
  onEnded(cb: () => void): void;
  offEnded?(cb: () => void): void;
  onError(cb: (err: unknown) => void): void;
  offError?(cb: (err: unknown) => void): void;
}

interface WxSystemInfo {
  windowWidth?: number;
  windowHeight?: number;
  pixelRatio?: number;
  safeArea?: Partial<SafeAreaRect>;
}

interface WxMiniGameGlobal {
  getStorageSync(key: string): unknown;
  setStorageSync(key: string, data: string): void;
  removeStorageSync(key: string): void;
  createCanvas(): HTMLCanvasElement;
  createImage(): HTMLImageElement;
  createWebAudioContext?(): AudioContext;
  createInnerAudioContext?(): WxInnerAudioContext;
  getSystemInfoSync?(): WxSystemInfo;
  getWindowInfo?(): WxSystemInfo;
  getMenuButtonBoundingClientRect?(): Partial<MenuButtonRect>;
  onTouchStart?(cb: (ev: WxTouchEvent) => void): void;
  offTouchStart?(cb: (ev: WxTouchEvent) => void): void;
  onTouchMove?(cb: (ev: WxTouchEvent) => void): void;
  offTouchMove?(cb: (ev: WxTouchEvent) => void): void;
  onTouchEnd?(cb: (ev: WxTouchEvent) => void): void;
  offTouchEnd?(cb: (ev: WxTouchEvent) => void): void;
  onTouchCancel?(cb: (ev: WxTouchEvent) => void): void;
  offTouchCancel?(cb: (ev: WxTouchEvent) => void): void;
  onHide?(cb: () => void): void;
  offHide?(cb: () => void): void;
  onShow?(cb: (res?: unknown) => void): void;
  offShow?(cb: (res?: unknown) => void): void;
  vibrateShort?(opts: { type?: 'heavy' | 'medium' | 'light' }): void;
}

function getWx(): WxMiniGameGlobal | null {
  const g = globalThis as unknown as { wx?: WxMiniGameGlobal };
  return g && typeof g.wx === 'object' && g.wx !== null ? g.wx : null;
}

class WxInnerAudioHandle implements InnerAudioHandle {
  private ctx: WxInnerAudioContext;
  private endedCb: (() => void) | null = null;
  private errorCb: (() => void) | null = null;
  private destroyed = false;

  constructor(ctx: WxInnerAudioContext, src?: string) {
    this.ctx = ctx;
    if (src) {
      this.ctx.src = src;
    }
  }

  get src(): string {
    return this.ctx.src;
  }

  set src(value: string) {
    if (!this.destroyed && this.ctx.src !== value) {
      this.ctx.src = value;
    }
  }

  get volume(): number {
    return this.ctx.volume;
  }

  set volume(value: number) {
    if (!this.destroyed) {
      this.ctx.volume = Math.max(0, Math.min(1, value));
    }
  }

  get loop(): boolean {
    return this.ctx.loop;
  }

  set loop(value: boolean) {
    if (!this.destroyed) {
      this.ctx.loop = value;
    }
  }

  play(): void {
    if (this.destroyed) return;
    try {
      this.ctx.play();
    } catch {
      // Ignore playback race errors
    }
  }

  pause(): void {
    if (this.destroyed) return;
    try {
      this.ctx.pause();
    } catch {
      // Ignore pause errors
    }
  }

  stop(): void {
    if (this.destroyed) return;
    try {
      this.ctx.stop();
    } catch {
      // Ignore stop errors
    }
  }

  seek(sec: number): void {
    if (this.destroyed) return;
    try {
      this.ctx.seek(Math.max(0, sec));
    } catch {
      // Ignore seek errors
    }
  }

  onEnded(cb: (() => void) | null): void {
    if (this.endedCb && this.ctx.offEnded) {
      try {
        this.ctx.offEnded(this.endedCb);
      } catch {
        // Ignore
      }
    }
    this.endedCb = cb;
    if (cb && !this.destroyed) {
      this.ctx.onEnded(cb);
    }
  }

  onError(cb: (() => void) | null): void {
    if (this.errorCb && this.ctx.offError) {
      try {
        this.ctx.offError(this.errorCb);
      } catch {
        // Ignore
      }
    }
    this.errorCb = cb;
    if (cb && !this.destroyed) {
      this.ctx.onError(cb);
    }
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.onEnded(null);
    this.onError(null);
    try {
      this.ctx.stop();
      this.ctx.destroy();
    } catch {
      // Ignore cleanup errors
    }
  }
}

const memoryFallback = new Map<string, string>();

const wxStorage: StorageAdapter = {
  getItem(key: string): string | null {
    const wxApi = getWx();
    if (wxApi && typeof wxApi.getStorageSync === 'function') {
      try {
        const val = wxApi.getStorageSync(key);
        if (typeof val === 'string') return val.length > 0 ? val : null;
        if (val !== null && val !== undefined && val !== '') {
          return JSON.stringify(val);
        }
        return null;
      } catch {
        // Fall through to memory cache
      }
    }
    return memoryFallback.get(key) ?? null;
  },
  setItem(key: string, value: string): void {
    memoryFallback.set(key, value);
    const wxApi = getWx();
    if (wxApi && typeof wxApi.setStorageSync === 'function') {
      try {
        wxApi.setStorageSync(key, value);
      } catch {
        // Ignore storage quota errors
      }
    }
  },
  removeItem(key: string): void {
    memoryFallback.delete(key);
    const wxApi = getWx();
    if (wxApi && typeof wxApi.removeStorageSync === 'function') {
      try {
        wxApi.removeStorageSync(key);
      } catch {
        // Ignore storage remove errors
      }
    }
  }
};

const wxAudio: AudioAdapter = {
  /** Strictly cap inner audio instances to 4 on WeChat MiniGame to prevent handle exhaustion */
  maxInnerAudioPool: 4,
  createWebAudioContext(): AudioContext | null {
    const wxApi = getWx();
    try {
      if (wxApi && typeof wxApi.createWebAudioContext === 'function') {
        return wxApi.createWebAudioContext();
      }
    } catch {
      // Fallback below
    }
    return null;
  },
  createInnerAudio(src?: string): InnerAudioHandle | null {
    const wxApi = getWx();
    try {
      if (wxApi && typeof wxApi.createInnerAudioContext === 'function') {
        const ctx = wxApi.createInnerAudioContext();
        return new WxInnerAudioHandle(ctx, src);
      }
    } catch {
      // Ignore inner audio creation errors
    }
    return null;
  },
  onAppHide(cb: () => void): () => void {
    const wxApi = getWx();
    if (!wxApi || typeof wxApi.onHide !== 'function') return () => undefined;
    wxApi.onHide(cb);
    return () => {
      try {
        wxApi.offHide?.(cb);
      } catch {
        // Ignore
      }
    };
  },
  onAppShow(cb: () => void): () => void {
    const wxApi = getWx();
    if (!wxApi || typeof wxApi.onShow !== 'function') return () => undefined;
    const wrapper = () => cb();
    wxApi.onShow(wrapper);
    return () => {
      try {
        wxApi.offShow?.(wrapper);
      } catch {
        // Ignore
      }
    };
  }
};

let cachedMainCanvas: HTMLCanvasElement | null = null;

const wxCanvas: CanvasFactory = {
  createMainCanvas(): HTMLCanvasElement | null {
    if (cachedMainCanvas) return cachedMainCanvas;
    const wxApi = getWx();
    if (!wxApi || typeof wxApi.createCanvas !== 'function') return null;
    cachedMainCanvas = wxApi.createCanvas();
    ensureRoundRectPolyfill(cachedMainCanvas.getContext('2d'));
    return cachedMainCanvas;
  },
  createOffscreenCanvas(width: number, height: number): HTMLCanvasElement | null {
    const wxApi = getWx();
    if (!wxApi || typeof wxApi.createCanvas !== 'function') return null;
    const off = wxApi.createCanvas();
    off.width = Math.max(1, Math.round(width));
    off.height = Math.max(1, Math.round(height));
    ensureRoundRectPolyfill(off.getContext('2d'));
    return off;
  },
  createImage(): HTMLImageElement {
    const wxApi = getWx();
    if (wxApi && typeof wxApi.createImage === 'function') {
      return wxApi.createImage();
    }
    // Safe fallback for non-wx test runners
    return {
      src: '',
      complete: false,
      naturalWidth: 0,
      naturalHeight: 0,
      onload: null,
      onerror: null
    } as unknown as HTMLImageElement;
  }
};

function convertWxTouches(items?: WxTouchItem[]): TouchPoint[] {
  if (!Array.isArray(items)) return [];
  const out: TouchPoint[] = [];
  for (let i = 0; i < items.length; i++) {
    const t = items[i];
    out.push({
      identifier: typeof t.identifier === 'number' ? t.identifier : i,
      clientX: typeof t.clientX === 'number' ? t.clientX : Number(t.pageX ?? 0),
      clientY: typeof t.clientY === 'number' ? t.clientY : Number(t.pageY ?? 0)
    });
  }
  return out;
}

function normalizeWxTouchEvent(ev: WxTouchEvent): TouchEventLike {
  return {
    touches: convertWxTouches(ev?.touches),
    changedTouches: convertWxTouches(ev?.changedTouches),
    timeStamp: ev?.timeStamp
  };
}

const wxTouch: TouchAdapter = {
  onTouchStart(cb: (ev: TouchEventLike) => void): () => void {
    const wxApi = getWx();
    if (!wxApi?.onTouchStart) return () => undefined;
    const wrapped = (ev: WxTouchEvent) => cb(normalizeWxTouchEvent(ev));
    wxApi.onTouchStart(wrapped);
    return () => {
      wxApi.offTouchStart?.(wrapped);
    };
  },
  onTouchMove(cb: (ev: TouchEventLike) => void): () => void {
    const wxApi = getWx();
    if (!wxApi?.onTouchMove) return () => undefined;
    const wrapped = (ev: WxTouchEvent) => cb(normalizeWxTouchEvent(ev));
    wxApi.onTouchMove(wrapped);
    return () => {
      wxApi.offTouchMove?.(wrapped);
    };
  },
  onTouchEnd(cb: (ev: TouchEventLike) => void): () => void {
    const wxApi = getWx();
    if (!wxApi?.onTouchEnd) return () => undefined;
    const wrapped = (ev: WxTouchEvent) => cb(normalizeWxTouchEvent(ev));
    wxApi.onTouchEnd(wrapped);
    return () => {
      wxApi.offTouchEnd?.(wrapped);
    };
  },
  onTouchCancel(cb: (ev: TouchEventLike) => void): () => void {
    const wxApi = getWx();
    if (!wxApi?.onTouchCancel) return () => undefined;
    const wrapped = (ev: WxTouchEvent) => cb(normalizeWxTouchEvent(ev));
    wxApi.onTouchCancel(wrapped);
    return () => {
      wxApi.offTouchCancel?.(wrapped);
    };
  }
};

const wxNet: NetCapability = {
  supportsWebRTC: false
};

export const platformEnv: PlatformEnv = {
  kind: 'wx',
  isWeChatMiniGame: true,
  assetBasePath: '',
  storage: wxStorage,
  audio: wxAudio,
  canvas: wxCanvas,
  touch: wxTouch,
  net: wxNet,
  getViewportMetrics(): ViewportMetrics {
    const wxApi = getWx();
    let info: WxSystemInfo = {};
    try {
      if (wxApi?.getWindowInfo) {
        info = wxApi.getWindowInfo() ?? {};
      } else if (wxApi?.getSystemInfoSync) {
        info = wxApi.getSystemInfoSync() ?? {};
      }
    } catch {
      info = {};
    }

    const windowWidth = Math.max(320, Number(info.windowWidth) || 390);
    const windowHeight = Math.max(480, Number(info.windowHeight) || 844);
    const pixelRatio = Math.max(1, Math.min(3, Number(info.pixelRatio) || 2));

    const rawSafe = info.safeArea;
    const safeTop = Math.max(0, Number(rawSafe?.top ?? 0));
    const safeLeft = Math.max(0, Number(rawSafe?.left ?? 0));
    const safeRight = Math.min(windowWidth, Number(rawSafe?.right ?? windowWidth));
    const safeBottom = Math.min(windowHeight, Number(rawSafe?.bottom ?? windowHeight));
    const safeArea: SafeAreaRect = {
      top: safeTop,
      left: safeLeft,
      right: safeRight,
      bottom: safeBottom,
      width: Math.max(1, safeRight - safeLeft),
      height: Math.max(1, safeBottom - safeTop)
    };

    let menuButton: MenuButtonRect | null = null;
    try {
      const mb = wxApi?.getMenuButtonBoundingClientRect?.();
      if (mb && typeof mb.top === 'number' && typeof mb.height === 'number') {
        const left = Number(mb.left ?? windowWidth - 96);
        const width = Number(mb.width ?? 87);
        const top = Number(mb.top);
        const height = Number(mb.height);
        menuButton = {
          top,
          left,
          width,
          height,
          right: Number(mb.right ?? left + width),
          bottom: Number(mb.bottom ?? top + height)
        };
      }
    } catch {
      menuButton = null;
    }

    return {
      windowWidth,
      windowHeight,
      pixelRatio,
      safeArea,
      menuButton
    };
  },
  vibrateShort(ms = 12): void {
    const wxApi = getWx();
    if (!wxApi?.vibrateShort) return;
    try {
      const type: 'light' | 'medium' | 'heavy' = ms >= 28 ? 'heavy' : ms >= 16 ? 'medium' : 'light';
      wxApi.vibrateShort({ type });
    } catch {
      // Ignore vibration errors
    }
  },
  requestAnimationFrame(cb: (ts: number) => void): number {
    const g = globalThis as unknown as {
      requestAnimationFrame?: (fn: (ts: number) => void) => number;
    };
    if (typeof g.requestAnimationFrame === 'function') {
      return g.requestAnimationFrame(cb);
    }
    return setTimeout(() => cb(Date.now()), 16) as unknown as number;
  },
  cancelAnimationFrame(id: number): void {
    const g = globalThis as unknown as {
      cancelAnimationFrame?: (handle: number) => void;
    };
    if (typeof g.cancelAnimationFrame === 'function') {
      g.cancelAnimationFrame(id);
    } else {
      clearTimeout(id as unknown as ReturnType<typeof setTimeout>);
    }
  },
  now(): number {
    const g = globalThis as unknown as {
      performance?: { now?: () => number };
    };
    if (g.performance && typeof g.performance.now === 'function') {
      return g.performance.now();
    }
    return Date.now();
  },
  syncDocumentLocale(): void {
    // No DOM in WeChat MiniGame runtime
  }
};
