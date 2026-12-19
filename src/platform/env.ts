import { ensureRoundRectPolyfill } from './canvasPolyfill';
import type {
  AudioAdapter,
  CanvasFactory,
  InnerAudioHandle,
  NetCapability,
  PlatformEnv,
  StorageAdapter,
  TouchAdapter,
  TouchEventLike,
  TouchPoint,
  ViewportMetrics
} from './envTypes';

export * from './envTypes';

class BrowserInnerAudioHandle implements InnerAudioHandle {
  private el: HTMLAudioElement;
  private endedHandler: (() => void) | null = null;
  private errorHandler: (() => void) | null = null;

  constructor(src?: string) {
    this.el = src ? new Audio(src) : new Audio();
    this.el.preload = 'auto';
  }

  get src(): string {
    return this.el.src;
  }

  set src(value: string) {
    if (this.el.src !== value) {
      this.el.src = value;
    }
  }

  get volume(): number {
    return this.el.volume;
  }

  set volume(value: number) {
    this.el.volume = Math.max(0, Math.min(1, value));
  }

  get loop(): boolean {
    return this.el.loop;
  }

  set loop(value: boolean) {
    this.el.loop = value;
  }

  play(): Promise<void> | void {
    return this.el.play();
  }

  pause(): void {
    this.el.pause();
  }

  stop(): void {
    try {
      this.el.pause();
      this.el.currentTime = 0;
    } catch {
      // Ignore uninitialized media element reset errors
    }
  }

  seek(sec: number): void {
    try {
      this.el.currentTime = Math.max(0, sec);
    } catch {
      // Ignore seek before metadata loaded
    }
  }

  onEnded(cb: (() => void) | null): void {
    this.endedHandler = cb;
    this.el.onended = cb ? () => this.endedHandler?.() : null;
  }

  onError(cb: (() => void) | null): void {
    this.errorHandler = cb;
    this.el.onerror = cb ? () => this.errorHandler?.() : null;
  }

  destroy(): void {
    this.stop();
    this.onEnded(null);
    this.onError(null);
    this.el.src = '';
  }
}

const browserStorage: StorageAdapter = {
  getItem(key: string): string | null {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return null;
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem(key: string, value: string): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.setItem(key, value);
    } catch {
      // Ignore quota / privacy mode errors
    }
  },
  removeItem(key: string): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.removeItem(key);
    } catch {
      // Ignore restricted storage errors
    }
  }
};

const browserAudio: AudioAdapter = {
  maxInnerAudioPool: 12,
  createWebAudioContext(): AudioContext | null {
    try {
      if (typeof window === 'undefined') return null;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      return AudioCtx ? new AudioCtx() : null;
    } catch {
      return null;
    }
  },
  createInnerAudio(src?: string): InnerAudioHandle | null {
    try {
      if (typeof Audio === 'undefined' || typeof window === 'undefined') return null;
      return new BrowserInnerAudioHandle(src);
    } catch {
      return null;
    }
  },
  onAppHide(cb: () => void): () => void {
    if (typeof document === 'undefined') return () => undefined;
    const onVis = () => {
      if (document.hidden) cb();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
    };
  },
  onAppShow(cb: () => void): () => void {
    if (typeof document === 'undefined') return () => undefined;
    const onVis = () => {
      if (!document.hidden) cb();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
    };
  }
};

const browserCanvas: CanvasFactory = {
  createMainCanvas(): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const c =
      (document.getElementById('game-canvas') as HTMLCanvasElement | null) ??
      document.createElement('canvas');
    ensureRoundRectPolyfill(c.getContext('2d'));
    return c;
  },
  createOffscreenCanvas(width: number, height: number): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    ensureRoundRectPolyfill(canvas.getContext('2d'));
    return canvas;
  },
  createImage(): HTMLImageElement {
    const img = new Image();
    img.decoding = 'async';
    return img;
  }
};

function convertDomTouches(list: TouchList): TouchPoint[] {
  const pts: TouchPoint[] = [];
  for (let i = 0; i < list.length; i++) {
    const t = list[i];
    pts.push({
      identifier: t.identifier,
      clientX: t.clientX,
      clientY: t.clientY
    });
  }
  return pts;
}

function bindWindowTouch(
  eventName: 'touchstart' | 'touchmove' | 'touchend' | 'touchcancel',
  cb: (ev: TouchEventLike) => void
): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const handler = (ev: TouchEvent) => {
    cb({
      touches: convertDomTouches(ev.touches),
      changedTouches: convertDomTouches(ev.changedTouches),
      timeStamp: ev.timeStamp
    });
  };
  window.addEventListener(eventName, handler, { passive: true });
  return () => {
    window.removeEventListener(eventName, handler);
  };
}

const browserTouch: TouchAdapter = {
  onTouchStart: (cb) => bindWindowTouch('touchstart', cb),
  onTouchMove: (cb) => bindWindowTouch('touchmove', cb),
  onTouchEnd: (cb) => bindWindowTouch('touchend', cb),
  onTouchCancel: (cb) => bindWindowTouch('touchcancel', cb)
};

const browserNet: NetCapability = {
  get supportsWebRTC(): boolean {
    return typeof window !== 'undefined' && typeof RTCPeerConnection !== 'undefined';
  }
};

function setElementTextPreservingSpans(el: Element, text: string): void {
  if (el.childElementCount === 0) {
    el.textContent = text;
    return;
  }
  for (let i = 0; i < el.children.length; i++) {
    const child = el.children[i];
    if (child.hasAttribute('data-i18n-text')) {
      child.textContent = text;
      return;
    }
  }
  for (let i = 0; i < el.childNodes.length; i++) {
    const node = el.childNodes[i];
    if (node.nodeType === 3 && (node.nodeValue ?? '').trim().length > 0) {
      node.nodeValue = text;
      return;
    }
  }
  if (typeof document !== 'undefined') {
    el.insertBefore(document.createTextNode(text), el.firstChild);
  }
}

export const platformEnv: PlatformEnv = {
  kind: 'web',
  isWeChatMiniGame: false,
  get assetBasePath(): string {
    return (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || './';
  },
  storage: browserStorage,
  audio: browserAudio,
  canvas: browserCanvas,
  touch: browserTouch,
  net: browserNet,
  getViewportMetrics(): ViewportMetrics {
    const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const h = typeof window !== 'undefined' ? window.innerHeight : 720;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    return {
      windowWidth: w,
      windowHeight: h,
      pixelRatio: dpr,
      safeArea: { top: 0, bottom: h, left: 0, right: w, width: w, height: h },
      menuButton: null
    };
  },
  vibrateShort(ms = 12): void {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(ms);
      }
    } catch {
      // Ignore browsers without Vibration API
    }
  },
  requestAnimationFrame(cb: (ts: number) => void): number {
    if (typeof requestAnimationFrame === 'function') {
      return requestAnimationFrame(cb);
    }
    return setTimeout(() => cb(Date.now()), 16) as unknown as number;
  },
  cancelAnimationFrame(id: number): void {
    if (typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(id);
    } else {
      clearTimeout(id as unknown as ReturnType<typeof setTimeout>);
    }
  },
  now(): number {
    if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
      return performance.now();
    }
    return Date.now();
  },
  syncDocumentLocale(lang: string, translate: (key: string) => string, root?: unknown): void {
    if (typeof document === 'undefined') return;
    const target: ParentNode = (root as ParentNode | undefined) ?? document;
    if (target === document && document.documentElement) {
      document.documentElement.lang = lang;
    }

    const textEls = target.querySelectorAll('[data-i18n]');
    for (let i = 0; i < textEls.length; i++) {
      const el = textEls[i];
      const key = el.getAttribute('data-i18n');
      if (key) setElementTextPreservingSpans(el, translate(key));
    }

    const titleEls = target.querySelectorAll('[data-i18n-title]');
    for (let i = 0; i < titleEls.length; i++) {
      const el = titleEls[i];
      const key = el.getAttribute('data-i18n-title');
      if (key) el.setAttribute('title', translate(key));
    }

    const placeholderEls = target.querySelectorAll('[data-i18n-placeholder]');
    for (let i = 0; i < placeholderEls.length; i++) {
      const el = placeholderEls[i];
      const key = el.getAttribute('data-i18n-placeholder');
      if (key) el.setAttribute('placeholder', translate(key));
    }

    const ariaEls = target.querySelectorAll('[data-i18n-aria]');
    for (let i = 0; i < ariaEls.length; i++) {
      const el = ariaEls[i];
      const key = el.getAttribute('data-i18n-aria');
      if (key) el.setAttribute('aria-label', translate(key));
    }
  }
};
