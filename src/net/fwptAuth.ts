import { saveStore } from '../engine/storage';
import {
  AuthMode,
  RuntimeAuthConfig,
  getRuntimeConfig,
  loadRuntimeConfig
} from './runtimeConfig';

export interface FwptUser {
  sub: string;
  name: string;
  email?: string;
  phone?: string;
  role?: string;
}

export type AuthHealth = 'unknown' | 'online' | 'unreachable';

export interface AuthStatus {
  initialized: boolean;
  enabled: boolean;
  mode: AuthMode;
  allowRegister: boolean;
  allowGuest: boolean;
  authenticated: boolean;
  user: FwptUser | null;
  health: AuthHealth;
  lastError: string | null;
  config: RuntimeAuthConfig;
}

interface StoredSession {
  accessToken: string;
  refreshToken?: string;
  idToken?: string;
  expiresAtMs: number;
  user: FwptUser;
  clientId: string;
  authBaseUrl: string;
}

interface PkceTransaction {
  state: string;
  codeVerifier: string;
  redirectUri: string;
  clientId: string;
  authBaseUrl: string;
  createdAt: number;
}

const SESSION_STORAGE_KEY = 'sanguo_td_fwpt_session_v1';
const PKCE_STORAGE_KEY = 'sanguo_td_fwpt_pkce_v1';
const PKCE_TTL_MS = 15 * 60 * 1000;

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function generateRandomBase64Url(byteLen = 32): string {
  const bytes = new Uint8Array(byteLen);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteLen; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytesToBase64Url(bytes);
}

/**
 * Pure-JS FIPS 180-4 SHA-256 fallback used only when `crypto.subtle` is unavailable
 * (e.g., testing over non-HTTPS LAN IP on a mobile device).
 */
function sha256Fallback(data: Uint8Array): Uint8Array {
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const bitLen = data.length * 8;
  const paddedLen = Math.ceil((data.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(data);
  padded[data.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const W = new Uint32Array(64);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      W[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = ((W[i - 15] >>> 7) | (W[i - 15] << 25)) ^ ((W[i - 15] >>> 18) | (W[i - 15] << 14)) ^ (W[i - 15] >>> 3);
      const s1 = ((W[i - 2] >>> 17) | (W[i - 2] << 15)) ^ ((W[i - 2] >>> 19) | (W[i - 2] << 13)) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  outView.setUint32(20, h5, false);
  outView.setUint32(24, h6, false);
  outView.setUint32(28, h7, false);
  return out;
}

async function sha256Base64Url(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return bytesToBase64Url(new Uint8Array(digest));
  }
  return bytesToBase64Url(sha256Fallback(bytes));
}

function decodeJwtPayload(jwt?: string): Record<string, unknown> | null {
  if (!jwt || typeof jwt !== 'string') return null;
  const parts = jwt.split('.');
  if (parts.length < 2) return null;
  try {
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const bin = atob(b64 + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    const text = new TextDecoder('utf-8').decode(bytes);
    const parsed: unknown = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function normalizeUserClaims(claims: Record<string, unknown> | null): FwptUser | null {
  if (!claims) return null;
  const sub = typeof claims.sub === 'string' && claims.sub.trim() ? claims.sub.trim() : '';
  if (!sub) return null;

  const pickStr = (k: string): string | undefined => {
    const v = claims[k];
    return typeof v === 'string' && v.trim() ? v.trim() : undefined;
  };

  const name =
    pickStr('name') ??
    pickStr('nickname') ??
    pickStr('preferred_username') ??
    pickStr('username') ??
    sub;

  return {
    sub,
    name,
    email: pickStr('email'),
    phone: pickStr('phone') ?? pickStr('phone_number'),
    role: pickStr('role')
  };
}

function isSameOriginAs(urlStr: string): boolean {
  if (typeof window === 'undefined' || !window.location?.origin) return false;
  try {
    return new URL(urlStr).origin === window.location.origin;
  } catch {
    return false;
  }
}

function defaultRedirectUri(): string {
  if (typeof window === 'undefined' || !window.location) return '';
  return `${window.location.origin}${window.location.pathname}`;
}

class FwptAuthClient {
  private initialized = false;
  private initPromise: Promise<AuthStatus> | null = null;
  private refreshPromise: Promise<string | null> | null = null;
  private config: RuntimeAuthConfig = getRuntimeConfig();
  private session: StoredSession | null = null;
  private health: AuthHealth = 'unknown';
  private lastError: string | null = null;
  private listeners = new Set<(status: AuthStatus) => void>();

  /**
   * Loads runtime config; when `authEnabled === false`, performs ZERO network calls
   * to `fwpt.cn` and returns clean offline guest status immediately.
   * When `authEnabled === true`, automatically consumes OAuth2 PKCE callbacks, restores
   * sessions, refreshes near-expiry tokens, and switches `saveStore` to the user slot.
   */
  async init(): Promise<AuthStatus> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = this.runInit();
    try {
      return await this.initPromise;
    } finally {
      this.initPromise = null;
    }
  }

  private async runInit(): Promise<AuthStatus> {
    this.config = await loadRuntimeConfig();
    this.lastError = null;

    if (!this.config.authEnabled) {
      this.session = null;
      this.health = 'unknown';
      this.initialized = true;
      this.emit();
      return this.getStatus();
    }

    // 1. Detect and consume OAuth2 PKCE callback (?code=...&state=... or ?error=...)
    const handledCallback = await this.tryHandleOAuthCallback();

    // 2. Otherwise restore existing session from localStorage & silently refresh if expiring
    if (!handledCallback) {
      const stored = this.loadStoredSession();
      if (
        stored &&
        stored.clientId === this.config.clientId &&
        stored.authBaseUrl === this.config.authBaseUrl
      ) {
        this.session = stored;
        const token = await this.getValidToken();
        if (token && this.session) {
          this.health = 'online';
          saveStore.switchAccount(this.session.user.sub, { mergeGuest: true });
        } else {
          this.clearStoredSession();
        }
      }
    }

    this.initialized = true;
    this.emit();
    return this.getStatus();
  }

  /**
   * Builds a standards-compliant OAuth2 / OIDC PKCE (S256) authorization URL for `fwpt.cn/auth/authorize`.
   */
  async buildAuthorizeUrl(opts?: { prompt?: 'login'; redirectUri?: string }): Promise<string> {
    const cfg = this.config;
    const codeVerifier = generateRandomBase64Url(32); // 43 chars (RFC 7636)
    const codeChallenge = await sha256Base64Url(codeVerifier);
    const state = generateRandomBase64Url(24);
    const redirectUri = opts?.redirectUri || cfg.redirectUri || defaultRedirectUri();

    const tx: PkceTransaction = {
      state,
      codeVerifier,
      redirectUri,
      clientId: cfg.clientId,
      authBaseUrl: cfg.authBaseUrl,
      createdAt: Date.now()
    };
    this.savePkceTransaction(tx);

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: cfg.clientId,
      redirect_uri: redirectUri,
      scope: cfg.scope,
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256'
    });
    if (opts?.prompt === 'login') {
      params.set('prompt', 'login');
    }

    return `${cfg.authBaseUrl}/authorize?${params.toString()}`;
  }

  /**
   * Redirects the browser to the hosted FWPT OneID 2.0 login / registration page.
   */
  async startLogin(opts?: { prompt?: 'login' }): Promise<void> {
    if (typeof window === 'undefined') return;
    if (!this.initialized) {
      this.config = await loadRuntimeConfig();
    }
    const url = await this.buildAuthorizeUrl(opts);
    window.location.assign(url);
  }

  /**
   * Returns a valid Access Token, automatically rotating via `refresh_token` when within 60s of expiry.
   */
  async getValidToken(): Promise<string | null> {
    if (!this.session) return null;
    const now = Date.now();
    if (now < this.session.expiresAtMs - 60_000) {
      return this.session.accessToken;
    }
    if (!this.session.refreshToken) {
      this.clearStoredSession();
      this.emit();
      return null;
    }
    return this.refreshAccessToken();
  }

  /**
   * Fetches latest user claims from `GET ${authBaseUrl}/userinfo` using a valid Bearer token.
   */
  async refreshUserInfo(): Promise<FwptUser | null> {
    const token = await this.getValidToken();
    if (!token || !this.session) return null;

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 5000) : null;
    try {
      const res = await fetch(`${this.config.authBaseUrl}/userinfo`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json'
        },
        cache: 'no-store',
        signal: controller?.signal
      });

      if (!res.ok) {
        if (res.status === 401) {
          this.clearStoredSession();
          saveStore.switchAccount(null);
          this.lastError = '登录状态已失效，请重新登录 FWPT 通行证';
          this.emit();
        }
        return null;
      }

      const json = (await res.json()) as Record<string, unknown>;
      const user = normalizeUserClaims(json);
      if (user && this.session) {
        this.session = { ...this.session, user };
        this.saveStoredSession(this.session);
        this.health = 'online';
        this.lastError = null;
        this.emit();
        return user;
      }
      return null;
    } catch {
      this.health = 'unreachable';
      this.emit();
      return null;
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  }

  /**
   * Probes `GET ${authBaseUrl}/health` with a 3.5s timeout.
   * Gracefully returns `'unreachable'` on offline/cross-origin-unconfigured environments
   * with ZERO browser console errors.
   */
  async checkHealth(): Promise<'online' | 'unreachable'> {
    if (typeof window === 'undefined' || typeof fetch !== 'function') {
      this.health = 'unreachable';
      return 'unreachable';
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.health = 'unreachable';
      this.emit();
      return 'unreachable';
    }

    const healthUrl = `${this.config.authBaseUrl}/health`;
    const sameOrigin = isSameOriginAs(healthUrl);
    // Avoid Chromium DevTools CORS red console noise during URL/local cross-origin preview
    // before server-side Nginx CORS is enabled; run full CORS JSON check when same-origin
    // or when explicitly enabled via production `public/config.json`.
    const shouldUseCorsCheck = sameOrigin || (this.config.authEnabled && this.config.overrideSource === 'config');

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 3500) : null;
    try {
      if (!shouldUseCorsCheck) {
        await fetch(healthUrl, {
          method: 'GET',
          mode: 'no-cors',
          cache: 'no-store',
          signal: controller?.signal
        });
        // Opaque cross-origin response confirms network path exists while server CORS awaits setup
        this.health = 'unreachable';
        this.emit();
        return 'unreachable';
      }

      const res = await fetch(healthUrl, {
        method: 'GET',
        mode: 'cors',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
        signal: controller?.signal
      });
      if (!res.ok) {
        this.health = 'unreachable';
        this.emit();
        return 'unreachable';
      }
      const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
      const isUp = !data || data.status === undefined || data.status === 'UP' || data.ok === true;
      this.health = isUp ? 'online' : 'unreachable';
      this.emit();
      return this.health;
    } catch {
      this.health = 'unreachable';
      this.emit();
      return 'unreachable';
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  }

  /**
   * Signs out locally, clears tokens/user, switches `saveStore` back to the guest save slot,
   * and optionally redirects to FWPT SSO logout when running same-origin with `fwpt.cn`.
   */
  async logout(opts?: { ssoRedirect?: boolean }): Promise<void> {
    this.clearStoredSession();
    this.clearPkceTransaction();
    this.lastError = null;
    saveStore.switchAccount(null);
    this.emit();

    if (opts?.ssoRedirect && typeof window !== 'undefined' && isSameOriginAs(this.config.authBaseUrl)) {
      const postLogout = this.config.postLogoutRedirectUri || defaultRedirectUri();
      const params = new URLSearchParams();
      if (postLogout) params.set('post_logout_redirect_uri', postLogout);
      window.location.assign(`${this.config.authBaseUrl}/logout?${params.toString()}`);
    }
  }

  subscribe(fn: (status: AuthStatus) => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  getStatus(): AuthStatus {
    return {
      initialized: this.initialized,
      enabled: this.config.authEnabled,
      mode: this.config.authMode,
      allowRegister: this.config.allowRegister,
      allowGuest: this.config.allowGuest,
      authenticated: Boolean(this.session && this.session.user),
      user: this.session ? { ...this.session.user } : null,
      health: this.health,
      lastError: this.lastError,
      config: { ...this.config }
    };
  }

  private async tryHandleOAuthCallback(): Promise<boolean> {
    if (typeof window === 'undefined' || !window.location?.search) return false;

    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const state = params.get('state');
    const oauthError = params.get('error');
    const oauthErrorDesc = params.get('error_description');

    if (!code && !oauthError) return false;

    // Immediately strip OAuth callback parameters from the URL so reload never replays code
    this.cleanCallbackUrlParams();

    if (oauthError) {
      this.clearPkceTransaction();
      this.lastError = oauthErrorDesc || `登录未完成：${oauthError}`;
      return true;
    }

    if (!code || !state) {
      this.lastError = '授权回调缺少必要参数，请重新登录';
      return true;
    }

    const tx = this.consumePkceTransaction();
    if (!tx || tx.state !== state || Date.now() - tx.createdAt > PKCE_TTL_MS) {
      this.lastError = '登录状态校验已过期，请点击重新登录';
      return true;
    }

    // Exchange authorization code for tokens using PKCE code_verifier
    const form = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: tx.redirectUri,
      client_id: tx.clientId,
      code_verifier: tx.codeVerifier
    });

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 8000) : null;
    try {
      const res = await fetch(`${tx.authBaseUrl}/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json'
        },
        body: form.toString(),
        cache: 'no-store',
        signal: controller?.signal
      });

      if (!res.ok) {
        const errBody = (await res.json().catch(() => null)) as Record<string, unknown> | null;
        const msg =
          (typeof errBody?.error_description === 'string' && errBody.error_description) ||
          (typeof errBody?.message === 'string' && errBody.message) ||
          `令牌换取失败 (HTTP ${res.status})`;
        this.lastError = msg;
        return true;
      }

      const tokenJson = (await res.json()) as Record<string, unknown>;
      const accessToken = typeof tokenJson.access_token === 'string' ? tokenJson.access_token : '';
      if (!accessToken) {
        this.lastError = '认证服务未返回有效访问令牌';
        return true;
      }

      const refreshToken =
        typeof tokenJson.refresh_token === 'string' ? tokenJson.refresh_token : undefined;
      const idToken = typeof tokenJson.id_token === 'string' ? tokenJson.id_token : undefined;
      const expiresInSec =
        typeof tokenJson.expires_in === 'number' && Number.isFinite(tokenJson.expires_in)
          ? Math.max(60, tokenJson.expires_in)
          : 3600;

      // Resolve user profile via /userinfo, falling back to id_token / access_token JWT claims
      let user = await this.fetchUserInfoWithToken(tx.authBaseUrl, accessToken);
      if (!user) {
        user =
          normalizeUserClaims(decodeJwtPayload(idToken)) ??
          normalizeUserClaims(decodeJwtPayload(accessToken));
      }

      if (!user) {
        this.lastError = '未能解析通行证用户信息，请稍后重试';
        return true;
      }

      this.session = {
        accessToken,
        refreshToken,
        idToken,
        expiresAtMs: Date.now() + expiresInSec * 1000,
        user,
        clientId: tx.clientId,
        authBaseUrl: tx.authBaseUrl
      };
      this.saveStoredSession(this.session);
      this.health = 'online';
      this.lastError = null;
      saveStore.switchAccount(user.sub, { mergeGuest: true });
      return true;
    } catch {
      this.health = 'unreachable';
      this.lastError = '无法连接 FWPT 认证服务（请确认服务端 CORS 已放行）';
      return true;
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  }

  private async fetchUserInfoWithToken(authBaseUrl: string, token: string): Promise<FwptUser | null> {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 5000) : null;
    try {
      const res = await fetch(`${authBaseUrl}/userinfo`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json'
        },
        cache: 'no-store',
        signal: controller?.signal
      });
      if (!res.ok) return null;
      const json = (await res.json()) as Record<string, unknown>;
      return normalizeUserClaims(json);
    } catch {
      return null;
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  }

  private async refreshAccessToken(): Promise<string | null> {
    if (this.refreshPromise) return this.refreshPromise;
    this.refreshPromise = this.performTokenRefresh();
    try {
      return await this.refreshPromise;
    } finally {
      this.refreshPromise = null;
    }
  }

  private async performTokenRefresh(): Promise<string | null> {
    const current = this.session;
    if (!current || !current.refreshToken) return null;

    const form = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: current.refreshToken,
      client_id: current.clientId
    });

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 6000) : null;
    try {
      const res = await fetch(`${current.authBaseUrl}/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json'
        },
        body: form.toString(),
        cache: 'no-store',
        signal: controller?.signal
      });

      if (!res.ok) {
        if (res.status === 400 || res.status === 401) {
          this.clearStoredSession();
          saveStore.switchAccount(null);
          this.emit();
        }
        return null;
      }

      const json = (await res.json()) as Record<string, unknown>;
      const accessToken = typeof json.access_token === 'string' ? json.access_token : '';
      if (!accessToken) return null;

      const refreshToken =
        typeof json.refresh_token === 'string' ? json.refresh_token : current.refreshToken;
      const idToken = typeof json.id_token === 'string' ? json.id_token : current.idToken;
      const expiresInSec =
        typeof json.expires_in === 'number' && Number.isFinite(json.expires_in)
          ? Math.max(60, json.expires_in)
          : 3600;

      this.session = {
        ...current,
        accessToken,
        refreshToken,
        idToken,
        expiresAtMs: Date.now() + expiresInSec * 1000
      };
      this.saveStoredSession(this.session);
      this.health = 'online';
      this.emit();
      return accessToken;
    } catch {
      this.health = 'unreachable';
      return null;
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  }

  private cleanCallbackUrlParams(): void {
    try {
      if (typeof window === 'undefined' || !window.history?.replaceState) return;
      const url = new URL(window.location.href);
      url.searchParams.delete('code');
      url.searchParams.delete('state');
      url.searchParams.delete('error');
      url.searchParams.delete('error_description');
      url.searchParams.delete('session_state');
      const nextUrl = `${url.pathname}${url.search}${url.hash}`;
      window.history.replaceState(window.history.state, '', nextUrl);
    } catch {
      // ignore history errors in sandboxed iframes
    }
  }

  private savePkceTransaction(tx: PkceTransaction): void {
    const raw = JSON.stringify(tx);
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.setItem(PKCE_STORAGE_KEY, raw);
      }
    } catch {
      // ignore
    }
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(PKCE_STORAGE_KEY, raw);
      }
    } catch {
      // ignore
    }
  }

  private consumePkceTransaction(): PkceTransaction | null {
    let raw: string | null = null;
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        raw = window.sessionStorage.getItem(PKCE_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
    if (!raw) {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          raw = window.localStorage.getItem(PKCE_STORAGE_KEY);
        }
      } catch {
        // ignore
      }
    }
    this.clearPkceTransaction();
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as Partial<PkceTransaction>;
      if (
        parsed &&
        typeof parsed.state === 'string' &&
        typeof parsed.codeVerifier === 'string' &&
        typeof parsed.redirectUri === 'string' &&
        typeof parsed.clientId === 'string' &&
        typeof parsed.authBaseUrl === 'string' &&
        typeof parsed.createdAt === 'number'
      ) {
        return parsed as PkceTransaction;
      }
    } catch {
      // ignore
    }
    return null;
  }

  private clearPkceTransaction(): void {
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.removeItem(PKCE_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(PKCE_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }

  private loadStoredSession(): StoredSession | null {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return null;
      const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<StoredSession>;
      if (
        parsed &&
        typeof parsed.accessToken === 'string' &&
        typeof parsed.expiresAtMs === 'number' &&
        typeof parsed.clientId === 'string' &&
        typeof parsed.authBaseUrl === 'string' &&
        parsed.user &&
        typeof parsed.user.sub === 'string' &&
        typeof parsed.user.name === 'string'
      ) {
        return parsed as StoredSession;
      }
    } catch {
      // ignore
    }
    return null;
  }

  private saveStoredSession(session: StoredSession): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      }
    } catch {
      // ignore
    }
  }

  private clearStoredSession(): void {
    this.session = null;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }

  private emit(): void {
    const snapshot = this.getStatus();
    for (const fn of this.listeners) {
      try {
        fn(snapshot);
      } catch {
        // Isolate subscriber errors
      }
    }
  }
}

export const fwptAuth = new FwptAuthClient();
