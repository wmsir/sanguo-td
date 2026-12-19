export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface InnerAudioHandle {
  src: string;
  volume: number;
  loop: boolean;
  play(): void | Promise<void>;
  pause(): void;
  stop(): void;
  seek(sec: number): void;
  onEnded(cb: (() => void) | null): void;
  onError(cb: (() => void) | null): void;
  destroy(): void;
}

export interface AudioAdapter {
  createWebAudioContext(): AudioContext | null;
  createInnerAudio(src?: string): InnerAudioHandle | null;
  /** Cap concurrent/cached inner audio instances to avoid handle exhaustion on low-end mini-game devices */
  readonly maxInnerAudioPool: number;
  onAppHide(cb: () => void): () => void;
  onAppShow(cb: () => void): () => void;
}

export interface CanvasFactory {
  createMainCanvas(): HTMLCanvasElement | null;
  createOffscreenCanvas(width: number, height: number): HTMLCanvasElement | null;
  createImage(): HTMLImageElement;
}

export interface TouchPoint {
  identifier: number;
  clientX: number;
  clientY: number;
}

export interface TouchEventLike {
  touches: TouchPoint[];
  changedTouches: TouchPoint[];
  timeStamp?: number;
}

export interface TouchAdapter {
  onTouchStart(cb: (ev: TouchEventLike) => void): () => void;
  onTouchMove(cb: (ev: TouchEventLike) => void): () => void;
  onTouchEnd(cb: (ev: TouchEventLike) => void): () => void;
  onTouchCancel(cb: (ev: TouchEventLike) => void): () => void;
}

export interface NetCapability {
  readonly supportsWebRTC: boolean;
}

export interface SafeAreaRect {
  top: number;
  bottom: number;
  left: number;
  right: number;
  width: number;
  height: number;
}

export interface MenuButtonRect {
  top: number;
  bottom: number;
  left: number;
  right: number;
  width: number;
  height: number;
}

export interface ViewportMetrics {
  windowWidth: number;
  windowHeight: number;
  pixelRatio: number;
  safeArea: SafeAreaRect;
  menuButton: MenuButtonRect | null;
}

export interface PlatformEnv {
  readonly kind: 'web' | 'wx';
  readonly isWeChatMiniGame: boolean;
  readonly assetBasePath: string;
  readonly storage: StorageAdapter;
  readonly audio: AudioAdapter;
  readonly canvas: CanvasFactory;
  readonly touch: TouchAdapter;
  readonly net: NetCapability;
  getViewportMetrics(): ViewportMetrics;
  vibrateShort(ms?: number): void;
  requestAnimationFrame(cb: (ts: number) => void): number;
  cancelAnimationFrame(id: number): void;
  now(): number;
  /** Hydrates DOM `[data-i18n*]` attributes on Web/Desktop/Mobile; no-op on DOM-less MiniGame runtimes */
  syncDocumentLocale(lang: string, translate: (key: string) => string, root?: unknown): void;
}
