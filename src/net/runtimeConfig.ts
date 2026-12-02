export type AuthMode = 'optional' | 'required';
export type ConfigOverrideSource = 'default' | 'config' | 'url' | 'local';

export interface RuntimeAuthConfig {
  authEnabled: boolean;
  authMode: AuthMode;
  allowRegister: boolean;
  allowGuest: boolean;
  provider: string;
  authBaseUrl: string;
  clientId: string;
  scope: string;
  redirectUri: string;
  postLogoutRedirectUri: string;
  overrideSource: ConfigOverrideSource;
}

const LOCAL_OVERRIDE_KEY = 'sanguo_td_auth_override_v1';

const DEFAULT_CONFIG: RuntimeAuthConfig = {
  authEnabled: false,
  authMode: 'optional',
  allowRegister: true,
  allowGuest: true,
  provider: 'fwpt-oneid',
  authBaseUrl: 'https://fwpt.cn/auth',
  clientId: 'sanguo-td',
  scope: 'openid profile offline_access',
  redirectUri: '',
  postLogoutRedirectUri: '',
  overrideSource: 'default'
};

let baseConfigFromFile: RuntimeAuthConfig = { ...DEFAULT_CONFIG };
let currentConfig: RuntimeAuthConfig = { ...DEFAULT_CONFIG };
let loadedOnce = false;

function normalizeBaseUrl(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return fallback;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
  } catch {
    // ignore malformed URL
  }
  return fallback;
}

function normalizeString(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

function normalizeOptionalUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
  } catch {
    // ignore invalid URL
  }
  return '';
}

function parseRawConfigJson(raw: unknown): RuntimeAuthConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_CONFIG };
  }
  const obj = raw as Record<string, unknown>;
  const authMode: AuthMode = obj.authMode === 'required' ? 'required' : 'optional';

  return {
    authEnabled: typeof obj.authEnabled === 'boolean' ? obj.authEnabled : DEFAULT_CONFIG.authEnabled,
    authMode,
    allowRegister:
      typeof obj.allowRegister === 'boolean' ? obj.allowRegister : DEFAULT_CONFIG.allowRegister,
    allowGuest: typeof obj.allowGuest === 'boolean' ? obj.allowGuest : DEFAULT_CONFIG.allowGuest,
    provider: normalizeString(obj.provider, DEFAULT_CONFIG.provider),
    authBaseUrl: normalizeBaseUrl(obj.authBaseUrl, DEFAULT_CONFIG.authBaseUrl),
    clientId: normalizeString(obj.clientId, DEFAULT_CONFIG.clientId),
    scope: normalizeString(obj.scope, DEFAULT_CONFIG.scope),
    redirectUri: normalizeOptionalUrl(obj.redirectUri),
    postLogoutRedirectUri: normalizeOptionalUrl(obj.postLogoutRedirectUri),
    overrideSource: 'config'
  };
}

/**
 * Reads persisted local override (`sanguo_td_auth_override_v1`) if present.
 */
export function getLocalAuthOverride(): boolean | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(LOCAL_OVERRIDE_KEY);
    if (raw === 'true' || raw === '1' || raw === 'on') return true;
    if (raw === 'false' || raw === '0' || raw === 'off') return false;
    return null;
  } catch {
    return null;
  }
}

function applyOverrides(base: RuntimeAuthConfig): RuntimeAuthConfig {
  const next: RuntimeAuthConfig = { ...base };

  // 1. Local administrator/developer override in localStorage
  const localOverride = getLocalAuthOverride();
  if (localOverride !== null) {
    next.authEnabled = localOverride;
    next.overrideSource = 'local';
  }

  // 2. URL query string instant debug override (highest precedence)
  if (typeof window !== 'undefined' && window.location?.search) {
    try {
      const params = new URLSearchParams(window.location.search);
      const authParam = params.get('auth')?.trim().toLowerCase();
      if (authParam === 'on' || authParam === '1' || authParam === 'true') {
        next.authEnabled = true;
        next.authMode = 'optional';
        next.overrideSource = 'url';
      } else if (authParam === 'required') {
        next.authEnabled = true;
        next.authMode = 'required';
        next.overrideSource = 'url';
      } else if (authParam === 'off' || authParam === '0' || authParam === 'false') {
        next.authEnabled = false;
        next.overrideSource = 'url';
      }

      const clientParam = params.get('auth_client')?.trim();
      if (clientParam && /^[a-zA-Z0-9._-]{2,64}$/.test(clientParam)) {
        next.clientId = clientParam;
        if (next.overrideSource === 'default' || next.overrideSource === 'config') {
          next.overrideSource = 'url';
        }
      }
    } catch {
      // ignore malformed query strings
    }
  }

  return next;
}

function resolveConfigUrl(): string {
  const envBase =
    typeof import.meta !== 'undefined' &&
    typeof (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL === 'string'
      ? (import.meta as { env?: { BASE_URL?: string } }).env!.BASE_URL!
      : './';
  const normalizedBase = envBase.endsWith('/') ? envBase : `${envBase}/`;
  return `${normalizedBase}config.json`;
}

/**
 * Fetches `${BASE_URL}config.json` with `cache: 'no-store'` (gracefully falling back to
 * safe defaults on failure with zero uncaught errors), then applies local & URL overrides.
 */
export async function loadRuntimeConfig(): Promise<RuntimeAuthConfig> {
  let fileConfig: RuntimeAuthConfig = { ...DEFAULT_CONFIG };

  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 3000) : null;
    try {
      const res = await fetch(resolveConfigUrl(), {
        cache: 'no-store',
        signal: controller?.signal
      });
      if (res.ok) {
        const json: unknown = await res.json();
        fileConfig = parseRawConfigJson(json);
      }
    } catch {
      // Offline / file:// / missing config.json: gracefully fall back to defaults
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  }

  baseConfigFromFile = fileConfig;
  currentConfig = applyOverrides(fileConfig);
  loadedOnce = true;
  return getRuntimeConfig();
}

/**
 * Persists or clears a local override in `localStorage` (`sanguo_td_auth_override_v1`)
 * and immediately refreshes the in-memory runtime config.
 */
export function setLocalAuthOverride(enabled: boolean | null): RuntimeAuthConfig {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      if (enabled === null) {
        window.localStorage.removeItem(LOCAL_OVERRIDE_KEY);
      } else {
        window.localStorage.setItem(LOCAL_OVERRIDE_KEY, enabled ? 'true' : 'false');
      }
    }
  } catch {
    // Ignore storage quota or private browsing restrictions
  }
  currentConfig = applyOverrides(baseConfigFromFile);
  return getRuntimeConfig();
}

/**
 * Synchronously returns the currently resolved RuntimeAuthConfig.
 * Before `loadRuntimeConfig()` finishes, applies local/URL overrides on top of safe defaults.
 */
export function getRuntimeConfig(): RuntimeAuthConfig {
  if (!loadedOnce) {
    currentConfig = applyOverrides(baseConfigFromFile);
  }
  return { ...currentConfig };
}
