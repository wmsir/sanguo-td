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

export interface SteamAchievementUnlockResult {
  unlocked: boolean;
  sdkEnabled: boolean;
  apiName: string;
  fallback: boolean;
  reason?: string;
}

export interface SteamCloudSyncResult {
  synced: boolean;
  steamCloudSynced: boolean;
  localSynced: boolean;
  sdkEnabled: boolean;
  path?: string;
  reason?: string;
}

interface TauriInternalsLike {
  invoke?: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
}

interface TauriGlobalLike {
  core?: {
    invoke?: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
  };
}

type SaveHydratorFn = (rawJson: string) => boolean;

function getTauriInvoke():
  | (<T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>)
  | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    __TAURI_INTERNALS__?: TauriInternalsLike;
    __TAURI__?: TauriGlobalLike;
  };
  if (typeof w.__TAURI_INTERNALS__?.invoke === 'function') {
    return w.__TAURI_INTERNALS__.invoke.bind(w.__TAURI_INTERNALS__);
  }
  if (typeof w.__TAURI__?.core?.invoke === 'function') {
    return w.__TAURI__.core.invoke.bind(w.__TAURI__.core);
  }
  return null;
}

export function isTauriDesktop(): boolean {
  return getTauriInvoke() !== null;
}

async function invokeTauri<T>(
  cmd: string,
  args?: Record<string, unknown>
): Promise<T | null> {
  const fn = getTauriInvoke();
  if (!fn) return null;
  try {
    return await fn<T>(cmd, args);
  } catch {
    return null;
  }
}

class SteamPlatformBridge {
  private saveHydrator: SaveHydratorFn | null = null;
  private pendingDiskJson: string | null = null;
  private diskFlushTimer: ReturnType<typeof setTimeout> | null = null;
  private flushHookInstalled = false;
  private notifiedSteamAchievements = new Set<string>();
  private cachedFullscreen = false;

  isTauriDesktop(): boolean {
    return isTauriDesktop();
  }

  registerSaveHydrator(fn: SaveHydratorFn): void {
    this.saveHydrator = fn;
  }

  async getPlatformInfo(): Promise<NativePlatformInfo> {
    if (isTauriDesktop()) {
      const raw = await invokeTauri<unknown>('get_platform_info');
      if (raw !== null) {
        try {
          const parsed =
            typeof raw === 'string'
              ? (JSON.parse(raw) as Partial<NativePlatformInfo>)
              : (raw as Partial<NativePlatformInfo>);
          const isFs = Boolean(parsed?.isFullscreen);
          this.cachedFullscreen = isFs;
          return {
            os: typeof parsed?.os === 'string' ? parsed.os : 'desktop',
            arch: typeof parsed?.arch === 'string' ? parsed.arch : 'unknown',
            version: typeof parsed?.version === 'string' ? parsed.version : '4.0.0',
            isFullscreen: isFs,
            steamCloudDir:
              typeof parsed?.steamCloudDir === 'string' ? parsed.steamCloudDir : '',
            steamAppIdPresent: Boolean(parsed?.steamAppIdPresent),
            isTauri: true
          };
        } catch {
          // Fall through to safe fallback
        }
      }
    }

    const webFs =
      typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false;
    this.cachedFullscreen = webFs;
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const os = /Windows/i.test(ua)
      ? 'windows'
      : /Mac OS X|Macintosh/i.test(ua)
      ? 'macos'
      : /Linux/i.test(ua)
      ? 'linux'
      : 'web';
    return {
      os,
      arch: 'web',
      version: '4.0.0',
      isFullscreen: webFs,
      steamCloudDir: '',
      steamAppIdPresent: false,
      isTauri: isTauriDesktop()
    };
  }

  async isFullscreen(): Promise<boolean> {
    if (isTauriDesktop()) {
      const info = await this.getPlatformInfo();
      return info.isFullscreen;
    }
    if (typeof document !== 'undefined') {
      this.cachedFullscreen = Boolean(document.fullscreenElement);
    }
    return this.cachedFullscreen;
  }

  async setFullscreen(fullscreen: boolean): Promise<boolean> {
    const target = Boolean(fullscreen);
    if (isTauriDesktop()) {
      const res = await invokeTauri<boolean>('set_fullscreen', { fullscreen: target });
      if (typeof res === 'boolean') {
        this.cachedFullscreen = res;
        return res;
      }
    }

    if (typeof document !== 'undefined') {
      try {
        if (target) {
          if (!document.fullscreenElement && document.documentElement?.requestFullscreen) {
            await document.documentElement.requestFullscreen();
          }
        } else if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen();
        }
        this.cachedFullscreen = Boolean(document.fullscreenElement);
        return this.cachedFullscreen;
      } catch {
        return Boolean(document.fullscreenElement);
      }
    }
    return this.cachedFullscreen;
  }

  async toggleFullscreen(): Promise<boolean> {
    if (isTauriDesktop()) {
      const res = await invokeTauri<boolean>('toggle_fullscreen');
      if (typeof res === 'boolean') {
        this.cachedFullscreen = res;
        return res;
      }
    }
    const current = await this.isFullscreen();
    return this.setFullscreen(!current);
  }

  async exitDesktopApp(): Promise<boolean> {
    this.flushPendingMirrorNow();
    if (isTauriDesktop()) {
      await invokeTauri<void>('exit_app');
      return true;
    }
    if (typeof window !== 'undefined' && typeof window.close === 'function') {
      try {
        window.close();
      } catch {
        // Browser tabs not opened by script ignore window.close()
      }
    }
    return false;
  }

  private ensureUnloadFlushHook(): void {
    if (this.flushHookInstalled || typeof window === 'undefined') return;
    this.flushHookInstalled = true;
    const flush = () => {
      this.flushPendingMirrorNow();
    };
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
  }

  private flushPendingMirrorNow(): void {
    if (this.diskFlushTimer !== null) {
      clearTimeout(this.diskFlushTimer);
      this.diskFlushTimer = null;
    }
    if (!this.pendingDiskJson || !isTauriDesktop()) return;
    const payload = this.pendingDiskJson;
    this.pendingDiskJson = null;
    void this.syncSteamCloudSave(payload);
  }

  async getSteamUserName(): Promise<string | null> {
    if (!isTauriDesktop()) return null;
    const raw = await invokeTauri<unknown>('get_steam_user_name');
    if (raw === null) return null;
    try {
      const parsed =
        typeof raw === 'string'
          ? (JSON.parse(raw) as { available?: boolean; name?: unknown })
          : (raw as { available?: boolean; name?: unknown });
      if (typeof parsed?.name === 'string' && parsed.name.trim().length > 0) {
        return parsed.name.trim();
      }
      return null;
    } catch {
      return null;
    }
  }

  async unlockSteamAchievement(steamApiName: string): Promise<SteamAchievementUnlockResult> {
    const cleanName = typeof steamApiName === 'string' ? steamApiName.trim() : '';
    if (!cleanName) {
      return {
        unlocked: false,
        sdkEnabled: false,
        apiName: '',
        fallback: true,
        reason: 'empty_api_name'
      };
    }

    this.notifiedSteamAchievements.add(cleanName);
    if (!isTauriDesktop()) {
      return {
        unlocked: false,
        sdkEnabled: false,
        apiName: cleanName,
        fallback: true,
        reason: 'not_desktop'
      };
    }

    const raw = await invokeTauri<unknown>('unlock_steam_achievement', {
      apiName: cleanName
    });
    if (raw !== null) {
      try {
        const parsed =
          typeof raw === 'string'
            ? (JSON.parse(raw) as Partial<SteamAchievementUnlockResult>)
            : (raw as Partial<SteamAchievementUnlockResult>);
        return {
          unlocked: Boolean(parsed?.unlocked),
          sdkEnabled: Boolean(parsed?.sdkEnabled),
          apiName: typeof parsed?.apiName === 'string' ? parsed.apiName : cleanName,
          fallback: parsed?.fallback !== undefined ? Boolean(parsed.fallback) : !parsed?.sdkEnabled,
          reason: typeof parsed?.reason === 'string' ? parsed.reason : undefined
        };
      } catch {
        // Fall through to safe fallback
      }
    }

    return {
      unlocked: false,
      sdkEnabled: false,
      apiName: cleanName,
      fallback: true,
      reason: 'invoke_unavailable'
    };
  }

  async syncSteamCloudSave(serializedJson: string): Promise<SteamCloudSyncResult> {
    if (!serializedJson || !isTauriDesktop()) {
      return {
        synced: false,
        steamCloudSynced: false,
        localSynced: false,
        sdkEnabled: false,
        reason: !serializedJson ? 'empty_payload' : 'not_desktop'
      };
    }

    const raw = await invokeTauri<unknown>('sync_steam_cloud_save', {
      json: serializedJson
    });
    if (raw !== null) {
      try {
        const parsed =
          typeof raw === 'string'
            ? (JSON.parse(raw) as Partial<SteamCloudSyncResult>)
            : (raw as Partial<SteamCloudSyncResult>);
        return {
          synced: Boolean(parsed?.synced),
          steamCloudSynced: Boolean(parsed?.steamCloudSynced),
          localSynced: Boolean(parsed?.localSynced),
          sdkEnabled: Boolean(parsed?.sdkEnabled),
          path: typeof parsed?.path === 'string' ? parsed.path : undefined,
          reason: typeof parsed?.reason === 'string' ? parsed.reason : undefined
        };
      } catch {
        // Fall through to legacy local mirror command
      }
    }

    const legacyPath = await invokeTauri<string>('save_cloud_profile', { json: serializedJson });
    return {
      synced: typeof legacyPath === 'string' && legacyPath.length > 0,
      steamCloudSynced: false,
      localSynced: typeof legacyPath === 'string' && legacyPath.length > 0,
      sdkEnabled: false,
      path: legacyPath ?? undefined,
      reason: legacyPath ? 'legacy_save_cloud_profile' : 'invoke_failed'
    };
  }

  /**
   * Non-blocking mirrored save to native app_data_dir/profile.json for Steam Auto-Cloud.
   * Coalesces rapid bursts within 220ms and flushes immediately on exit/pagehide.
   */
  mirrorSaveToNativeDisk(serializedJson: string): void {
    if (!serializedJson || !isTauriDesktop()) return;
    this.ensureUnloadFlushHook();
    this.pendingDiskJson = serializedJson;
    if (this.diskFlushTimer !== null) {
      clearTimeout(this.diskFlushTimer);
    }
    this.diskFlushTimer = setTimeout(() => {
      this.diskFlushTimer = null;
      this.flushPendingMirrorNow();
    }, 220);
  }

  async loadNativeCloudSaveRaw(): Promise<string | null> {
    if (!isTauriDesktop()) return null;
    const raw = await invokeTauri<string | null>('load_cloud_profile');
    return typeof raw === 'string' && raw.trim().length > 0 ? raw : null;
  }

  /**
   * Loads `profile.json` from native Steam Auto-Cloud directory when running in Tauri Desktop
   * and losslessly merges any cloud progress that is newer or richer than localStorage.
   */
  async hydrateNativeCloudSaveIfNewer(): Promise<CloudHydrateResult> {
    if (!isTauriDesktop()) {
      return { hydrated: false, source: 'none', reason: 'not_desktop' };
    }
    const raw = await this.loadNativeCloudSaveRaw();
    if (!raw) {
      return { hydrated: false, source: 'local', reason: 'cloud_file_absent' };
    }
    if (!this.saveHydrator) {
      return { hydrated: false, source: 'none', reason: 'hydrator_unregistered' };
    }
    try {
      const merged = this.saveHydrator(raw);
      return {
        hydrated: merged,
        source: merged ? 'native_cloud' : 'local',
        reason: merged ? 'merged_cloud_progress' : 'local_already_up_to_date'
      };
    } catch {
      return { hydrated: false, source: 'local', reason: 'hydrate_parse_failed' };
    }
  }

  notifyAchievementUnlocked(steamApiName: string): void {
    if (!steamApiName) return;
    this.notifiedSteamAchievements.add(steamApiName);
    if (isTauriDesktop()) {
      void this.unlockSteamAchievement(steamApiName);
    }
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      try {
        window.dispatchEvent(
          new CustomEvent('sanguo:achievement-unlocked', {
            detail: { steamApiName, unlockedAt: Date.now() }
          })
        );
      } catch {
        // Ignore non-browser dispatch environments
      }
    }
  }

  getNotifiedSteamAchievements(): string[] {
    return Array.from(this.notifiedSteamAchievements);
  }

  installGlobalErrorBoundary(onFatal: (report: FatalErrorReport) => void): () => void {
    if (typeof window === 'undefined') {
      return () => undefined;
    }

    let lastSignature = '';
    let lastTimestamp = 0;

    const emit = (source: FatalErrorReport['source'], message: string, stack?: string) => {
      const cleanMsg = (message || 'Unknown runtime error').trim();
      const now = Date.now();
      const sig = `${source}:${cleanMsg}`;
      if (sig === lastSignature && now - lastTimestamp < 2000) {
        return;
      }
      lastSignature = sig;
      lastTimestamp = now;
      try {
        onFatal({
          message: cleanMsg,
          stack,
          source,
          timestamp: now
        });
      } catch {
        // Never re-throw inside global error handler
      }
    };

    const handleWindowError = (event: ErrorEvent) => {
      const errObj = event.error instanceof Error ? event.error : null;
      const msg = errObj?.message || event.message || 'Unhandled script error';
      const stack =
        errObj?.stack ||
        (event.filename ? `${event.filename}:${event.lineno}:${event.colno}` : undefined);
      emit('error', msg, stack);
    };

    const handleRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      if (reason instanceof Error) {
        emit('unhandledrejection', reason.message || 'Unhandled promise rejection', reason.stack);
      } else {
        emit(
          'unhandledrejection',
          typeof reason === 'string' ? reason : JSON.stringify(reason ?? 'Unhandled rejection')
        );
      }
    };

    window.addEventListener('error', handleWindowError);
    window.addEventListener('unhandledrejection', handleRejection);

    return () => {
      window.removeEventListener('error', handleWindowError);
      window.removeEventListener('unhandledrejection', handleRejection);
    };
  }
}

export const steamBridge = new SteamPlatformBridge();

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

export function getSteamUserName(): Promise<string | null> {
  return steamBridge.getSteamUserName();
}

export function unlockSteamAchievement(
  steamApiName: string
): Promise<SteamAchievementUnlockResult> {
  return steamBridge.unlockSteamAchievement(steamApiName);
}

export function syncSteamCloudSave(serializedJson: string): Promise<SteamCloudSyncResult> {
  return steamBridge.syncSteamCloudSave(serializedJson);
}

export function installGlobalErrorBoundary(
  onFatal: (report: FatalErrorReport) => void
): () => void {
  return steamBridge.installGlobalErrorBoundary(onFatal);
}
