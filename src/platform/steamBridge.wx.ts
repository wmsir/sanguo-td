export interface NativePlatformInfo {
  os: string;
  arch: string;
  version: string;
  isFullscreen: boolean;
  steamCloudDir: string;
  steamAppIdPresent: boolean;
  isTauri: boolean;
}

export interface CloudHydrateResult {
  hydrated: boolean;
  source: 'native_cloud' | 'local' | 'none';
  reason?: string;
}

export interface FatalErrorReport {
  message: string;
  stack?: string;
  source: 'error' | 'unhandledrejection';
  timestamp: number;
}

type SaveHydratorFn = (rawJson: string) => boolean;

export function isTauriDesktop(): boolean {
  return false;
}

/**
 * WeChat MiniGame stub for Steam/Tauri bridge (zero DOM / zero browser globals).
 */
class WxSteamBridgeStub {
  private notified = new Set<string>();

  isTauriDesktop(): boolean {
    return false;
  }

  registerSaveHydrator(_fn: SaveHydratorFn): void {
    // No native Steam cloud disk mirror on WeChat MiniGame
  }

  async getPlatformInfo(): Promise<NativePlatformInfo> {
    return {
      os: 'wechat-minigame',
      arch: 'wx',
      version: '3.8.0',
      isFullscreen: true,
      steamCloudDir: '',
      steamAppIdPresent: false,
      isTauri: false
    };
  }

  async isFullscreen(): Promise<boolean> {
    return true;
  }

  async setFullscreen(_fullscreen: boolean): Promise<boolean> {
    return true;
  }

  async toggleFullscreen(): Promise<boolean> {
    return true;
  }

  async exitDesktopApp(): Promise<boolean> {
    return false;
  }

  mirrorSaveToNativeDisk(_serializedJson: string): void {
    // No-op on WeChat MiniGame
  }

  async loadNativeCloudSaveRaw(): Promise<string | null> {
    return null;
  }

  async hydrateNativeCloudSaveIfNewer(): Promise<CloudHydrateResult> {
    return { hydrated: false, source: 'none', reason: 'wx_minigame' };
  }

  notifyAchievementUnlocked(steamApiName: string): void {
    if (steamApiName) {
      this.notified.add(steamApiName);
    }
  }

  getNotifiedSteamAchievements(): string[] {
    return Array.from(this.notified);
  }

  installGlobalErrorBoundary(_onFatal: (report: FatalErrorReport) => void): () => void {
    return () => undefined;
  }
}

export const steamBridge = new WxSteamBridgeStub();

export function getPlatformInfo(): Promise<NativePlatformInfo> {
  return steamBridge.getPlatformInfo();
}

export function isFullscreen(): Promise<boolean> {
  return steamBridge.isFullscreen();
}

export function setFullscreen(fullscreen: boolean): Promise<boolean> {
  return steamBridge.setFullscreen(fullscreen);
}

export function toggleFullscreen(): Promise<boolean> {
  return steamBridge.toggleFullscreen();
}

export function exitDesktopApp(): Promise<boolean> {
  return steamBridge.exitDesktopApp();
}

export function mirrorSaveToNativeDisk(serializedJson: string): void {
  steamBridge.mirrorSaveToNativeDisk(serializedJson);
}

export function hydrateNativeCloudSaveIfNewer(): Promise<CloudHydrateResult> {
  return steamBridge.hydrateNativeCloudSaveIfNewer();
}

export function notifyAchievementUnlocked(steamApiName: string): void {
  steamBridge.notifyAchievementUnlocked(steamApiName);
}

export function installGlobalErrorBoundary(
  onFatal: (report: FatalErrorReport) => void
): () => void {
  return steamBridge.installGlobalErrorBoundary(onFatal);
}
