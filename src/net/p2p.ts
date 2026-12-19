import Peer, { DataConnection, PeerError, PeerOptions } from 'peerjs';
import {
  ClientCommand,
  PeerStateSync,
  isClientCommand,
  isPeerStateSync
} from '../engine/pvpProtocol';
import { getRuntimeConfig } from './runtimeConfig';

export type ConnectionStatus =
  | 'idle'
  | 'creating'
  | 'waiting'
  | 'joining'
  | 'connected'
  | 'reconnecting'
  | 'disconnected'
  | 'error';

export type P2pRole = 'none' | 'host' | 'guest';

export interface ConnectedInfo {
  role: 'host' | 'guest';
  roomCode: string;
  remotePeerId: string;
}

export interface MultiplayerCallbacks {
  onConnected?: (info: ConnectedInfo) => void;
  onReconnected?: (info: ConnectedInfo) => void;
  onDisconnected?: (reason: string) => void;
  onStatusChange?: (status: ConnectionStatus, message: string) => void;
  onCommand?: (cmd: ClientCommand) => void;
  onStateSync?: (sync: PeerStateSync) => void;
  onPingUpdate?: (pingMs: number) => void;
  onError?: (message: string, code?: string) => void;
}

export interface MultiplayerOptions extends MultiplayerCallbacks {
  /** Connection/signaling timeout in milliseconds (default: 12000) */
  connectTimeoutMs?: number;
  /** Heartbeat ping interval in milliseconds (default: 2000) */
  heartbeatIntervalMs?: number;
  /** Disconnect threshold when no packets arrive from peer (default: 12000) */
  heartbeatTimeoutMs?: number;
  /** Optional custom ICE/STUN/TURN servers */
  iceServers?: RTCIceServer[];
  /** Optional custom PeerJS signaling server options (uses free PeerJS cloud by default) */
  peerServer?: {
    host?: string;
    port?: number;
    path?: string;
    secure?: boolean;
  };
}

type WirePacket =
  | { kind: 'cmd'; payload: ClientCommand }
  | { kind: 'state'; payload: PeerStateSync };

const PEER_ID_PREFIX = 'sanguotd-v1-';
/** Unambiguous alphabet (excludes 0/O and 1/I/L for effortless mobile typing) */
const ROOM_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

export const DOMESTIC_STUN_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.miwifi.com:3478' },
  { urls: 'stun:stun.qq.com:3478' }
];

const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  ...DOMESTIC_STUN_SERVERS,
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:global.stun.twilio.com:3478' }
];

function mergeIceServers(...groups: Array<RTCIceServer[] | undefined>): RTCIceServer[] {
  const seen = new Set<string>();
  const merged: RTCIceServer[] = [];

  for (const group of groups) {
    if (!group || group.length === 0) continue;
    for (const server of group) {
      if (!server || !server.urls) continue;
      const urlsKey = Array.isArray(server.urls) ? server.urls.join(',') : server.urls;
      const dedupeKey = `${urlsKey}|${server.username ?? ''}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      merged.push({
        ...server,
        urls: Array.isArray(server.urls) ? [...server.urls] : server.urls
      });
    }
  }

  return merged;
}

/**
 * Generates a clean 6-char room code formatted as `SG-XXXX`.
 */
export function generateRoomCode(): string {
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    const idx = Math.floor(Math.random() * ROOM_ALPHABET.length);
    suffix += ROOM_ALPHABET[idx];
  }
  return `SG-${suffix}`;
}

/**
 * Normalizes user-entered room codes (`SG-A7K2`, `sga7k2`, `a7k2`, with spaces/dashes)
 * into canonical `SG-XXXX` format, or returns `null` if invalid.
 */
export function normalizeRoomCode(input: string): string | null {
  const cleaned = input.trim().toUpperCase().replace(/[\s_-]+/g, '');
  let suffix = cleaned;
  if (suffix.startsWith('SG') && suffix.length === 6) {
    suffix = suffix.slice(2);
  }
  if (!/^[A-Z0-9]{4}$/.test(suffix)) {
    return null;
  }
  return `SG-${suffix}`;
}

/**
 * Maps a canonical (or raw) `SG-XXXX` room code to its deterministic PeerJS peer ID
 * (`sanguotd-v1-xxxx`).
 */
export function roomCodeToPeerId(code: string): string {
  const normalized = normalizeRoomCode(code);
  if (!normalized) {
    throw new Error('房间号格式不正确，请输入如 SG-A7K2 的房间号');
  }
  const suffix = normalized.slice(3).toLowerCase();
  return `${PEER_ID_PREFIX}${suffix}`;
}

function translatePeerError(err: unknown): { message: string; code: string } {
  const peerErr = err as Partial<PeerError<string>> | undefined;
  const code = typeof peerErr?.type === 'string' ? peerErr.type : 'unknown';
  switch (code) {
    case 'peer-unavailable':
      return { message: '未找到该房间，请确认房间号正确且房主已在线', code };
    case 'unavailable-id':
      return { message: '该房间号已被占用，请重试生成新房间', code };
    case 'network':
      return { message: '无法连接联机信令服务器，请检查网络连接', code };
    case 'server-error':
      return { message: '联机信令服务器暂时繁忙，请稍后再试', code };
    case 'socket-error':
    case 'socket-closed':
      return { message: '信令通道异常断开，请重新创建或加入房间', code };
    case 'disconnected':
      return { message: '已与联机信令服务器断开', code };
    case 'browser-incompatible':
      return { message: '当前浏览器不支持 WebRTC P2P 联机', code };
    case 'webrtc':
      return { message: 'P2P 直连协商失败，建议切换网络或体验 1v1 人机对战', code };
    case 'invalid-id':
      return { message: '房间号包含非法字符', code };
    case 'ssl-unavailable':
      return { message: '安全通道不可用，无法连接信令服务器', code };
    default: {
      const fallbackMsg =
        err instanceof Error && err.message
          ? err.message
          : '联机连接异常，请检查网络后重试';
      return { message: fallbackMsg, code };
    }
  }
}

function isWirePacket(data: unknown): data is WirePacket {
  if (!data || typeof data !== 'object') return false;
  const obj = data as Record<string, unknown>;
  if (obj.kind === 'cmd') return isClientCommand(obj.payload);
  if (obj.kind === 'state') return isPeerStateSync(obj.payload);
  return false;
}

/**
 * Zero-backend WebRTC P2P multiplayer manager powered by PeerJS.
 * Works directly on static hosting (GitHub Pages), localhost, and Android/iOS WebView APKs.
 */
export class MultiplayerManager {
  onConnected?: (info: ConnectedInfo) => void;
  onReconnected?: (info: ConnectedInfo) => void;
  onDisconnected?: (reason: string) => void;
  onStatusChange?: (status: ConnectionStatus, message: string) => void;
  onCommand?: (cmd: ClientCommand) => void;
  onStateSync?: (sync: PeerStateSync) => void;
  onPingUpdate?: (pingMs: number) => void;
  onError?: (message: string, code?: string) => void;

  private readonly connectTimeoutMs: number;
  private readonly heartbeatIntervalMs: number;
  private readonly heartbeatTimeoutMs: number;
  private readonly customIceServers?: RTCIceServer[];
  private readonly peerServer?: MultiplayerOptions['peerServer'];

  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private sessionGen = 0;

  private _status: ConnectionStatus = 'idle';
  private _statusMessage = '未连接';
  private _role: P2pRole = 'none';
  private _roomCode: string | null = null;
  private _peerId: string | null = null;
  private _remotePeerId: string | null = null;
  private _pingMs = 0;

  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private connectTimeoutTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingReconnectResolve: ((ok: boolean) => void) | null = null;
  private lastRemoteActivityAt = 0;
  private lastStateSentAt = 0;
  private lastOutboundState: PeerStateSync | null = null;
  private reconnectAttempted = false;
  private dataReconnectAttempted = false;
  private hasEverConnectedInSession = false;

  constructor(options?: MultiplayerOptions) {
    this.connectTimeoutMs = options?.connectTimeoutMs ?? 12000;
    this.heartbeatIntervalMs = options?.heartbeatIntervalMs ?? 2000;
    this.heartbeatTimeoutMs = options?.heartbeatTimeoutMs ?? 12000;
    this.customIceServers = options?.iceServers;
    this.peerServer = options?.peerServer;

    this.onConnected = options?.onConnected;
    this.onReconnected = options?.onReconnected;
    this.onDisconnected = options?.onDisconnected;
    this.onStatusChange = options?.onStatusChange;
    this.onCommand = options?.onCommand;
    this.onStateSync = options?.onStateSync;
    this.onPingUpdate = options?.onPingUpdate;
    this.onError = options?.onError;
  }

  get lastSentState(): PeerStateSync | null {
    return this.lastOutboundState;
  }

  getEffectiveIceServers(): RTCIceServer[] {
    const runtimeP2p = getRuntimeConfig().p2p;
    return mergeIceServers(this.customIceServers, runtimeP2p?.iceServers, DEFAULT_ICE_SERVERS);
  }

  get status(): ConnectionStatus {
    return this._status;
  }

  get statusMessage(): string {
    return this._statusMessage;
  }

  get role(): P2pRole {
    return this._role;
  }

  get roomCode(): string | null {
    return this._roomCode;
  }

  get peerId(): string | null {
    return this._peerId;
  }

  get remotePeerId(): string | null {
    return this._remotePeerId;
  }

  get pingMs(): number {
    return this._pingMs;
  }

  get isConnected(): boolean {
    return this._status === 'connected' && Boolean(this.conn?.open);
  }

  /**
   * Host: Creates a new P2P room with a 6-char `SG-XXXX` code and waits for an opponent.
   * Resolves with the generated room code once registered on the PeerJS broker.
   */
  async createRoom(): Promise<string> {
    if (!this.checkWebRtcSupport()) {
      const msg = '当前浏览器不支持 WebRTC P2P 联机';
      this.setStatus('error', msg);
      this.onError?.(msg, 'browser-incompatible');
      throw new Error(msg);
    }

    return this.createRoomInternal(0);
  }

  /**
   * Guest: Connects to an existing Host room via its `SG-XXXX` (or 4-char `XXXX`) code.
   * Resolves once the reliable WebRTC DataChannel is open and ready for PvP commands.
   */
  async joinRoom(rawCode: string): Promise<void> {
    if (!this.checkWebRtcSupport()) {
      const msg = '当前浏览器不支持 WebRTC P2P 联机';
      this.setStatus('error', msg);
      this.onError?.(msg, 'browser-incompatible');
      throw new Error(msg);
    }

    const normalized = normalizeRoomCode(rawCode);
    if (!normalized) {
      const msg = '房间号格式不正确，请输入如 SG-A7K2 的房间号';
      this.setStatus('error', msg);
      this.onError?.(msg, 'invalid-id');
      throw new Error(msg);
    }

    const hostPeerId = roomCodeToPeerId(normalized);
    this.cleanupInternal();
    const gen = ++this.sessionGen;

    this._role = 'guest';
    this._roomCode = normalized;
    this._remotePeerId = hostPeerId;
    this._pingMs = 0;
    this.lastOutboundState = null;
    this.reconnectAttempted = false;
    this.dataReconnectAttempted = false;
    this.hasEverConnectedInSession = false;
    this.setStatus('joining', `正在加入房间 ${normalized}...`);

    return new Promise<void>((resolve, reject) => {
      let settled = false;

      const fail = (message: string, code?: string): void => {
        if (settled || gen !== this.sessionGen) return;
        settled = true;
        this.cleanupInternal();
        this.setStatus('error', message);
        this.onError?.(message, code);
        reject(new Error(message));
      };

      this.connectTimeoutTimer = setTimeout(() => {
        fail('连接房间超时，请核对房间号或检查网络状态', 'timeout');
      }, this.connectTimeoutMs);

      let peer: Peer;
      try {
        peer = new Peer(this.buildPeerOptions());
      } catch (err) {
        const { message, code } = translatePeerError(err);
        fail(message, code);
        return;
      }

      this.peer = peer;

      peer.on('open', (assignedId) => {
        if (gen !== this.sessionGen) return;
        this._peerId = assignedId;
        this.setStatus('joining', `正在与房主 ${normalized} 建立 P2P 直连...`);

        let conn: DataConnection;
        try {
          conn = peer.connect(hostPeerId, {
            reliable: true,
            serialization: 'json',
            metadata: { roomCode: normalized, version: 1 }
          });
        } catch (err) {
          const { message, code } = translatePeerError(err);
          fail(message, code);
          return;
        }

        this.conn = conn;

        conn.on('open', () => {
          if (gen !== this.sessionGen) {
            try {
              conn.close();
            } catch {
              // ignore stale close errors
            }
            return;
          }
          if (!settled) {
            settled = true;
            this.clearConnectTimeout();
            this.attachActiveConnection(conn, gen, 'guest', normalized);
            resolve();
          }
        });

        conn.on('error', (err) => {
          if (gen !== this.sessionGen) return;
          const { message, code } = translatePeerError(err);
          if (!settled) {
            fail(message, code);
          } else {
            this.handleActiveDisconnect(`连接中断：${message}`);
          }
        });

        conn.on('close', () => {
          if (gen !== this.sessionGen) return;
          if (!settled) {
            fail('房主未响应或已关闭房间', 'connection-closed');
          } else {
            this.handleActiveDisconnect('对手已断开连接');
          }
        });
      });

      peer.on('error', (err) => {
        if (gen !== this.sessionGen) return;
        const { message, code } = translatePeerError(err);
        if (!settled) {
          fail(message, code);
        } else if (!this.isConnected) {
          this.setStatus('error', message);
          this.onError?.(message, code);
        } else {
          // DataChannel is P2P; non-fatal signaling errors only surface if connection drops
          this.onError?.(message, code);
        }
      });

      peer.on('disconnected', () => {
        if (gen !== this.sessionGen) return;
        // Once WebRTC P2P is connected, signaling drop is non-fatal
        if (!this.isConnected && settled) {
          this.handleActiveDisconnect('联机信令断开');
        }
      });
    });
  }

  /**
   * Sends a typed PvP ClientCommand over the open DataChannel.
   * Returns `true` if queued/sent, `false` if not connected.
   */
  sendCommand(cmd: ClientCommand): boolean {
    if (!this.conn || !this.conn.open) return false;
    try {
      const packet: WirePacket = { kind: 'cmd', payload: cmd };
      this.conn.send(packet);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Sends a PeerStateSync snapshot over the open DataChannel.
   * Caches the latest snapshot so an automatic reconnect immediately re-syncs state.
   * Returns `true` if sent, `false` if not connected.
   */
  sendState(sync: PeerStateSync): boolean {
    this.lastOutboundState = sync;
    if (!this.conn || !this.conn.open) return false;
    try {
      const packet: WirePacket = { kind: 'state', payload: sync };
      this.conn.send(packet);
      this.lastStateSentAt = Date.now();
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Convenience throttled state sender (defaults to 5Hz / 200ms).
   * Always sends immediately when `sync.outcome !== 'playing'`.
   */
  sendStateThrottled(sync: PeerStateSync, minIntervalMs = 200): boolean {
    this.lastOutboundState = sync;
    if (!this.isConnected) return false;
    const now = Date.now();
    if (sync.outcome !== 'playing' || now - this.lastStateSentAt >= minIntervalMs) {
      return this.sendState(sync);
    }
    return false;
  }

  /**
   * Automatic 1-shot P2P reconnect retry after an unexpected mid-match drop.
   * Upon re-establishing the DataChannel, immediately re-broadcasts the last `PeerStateSync` snapshot.
   */
  async attemptReconnect(reason = '网络波动，连接已中断'): Promise<boolean> {
    if (this.dataReconnectAttempted) return false;
    if (this._role === 'none' || !this._roomCode) return false;
    if (!this.checkWebRtcSupport()) return false;

    const gen = this.sessionGen;
    const role = this._role;
    const roomCode = this._roomCode;
    const reconnectTimeoutMs = Math.min(this.connectTimeoutMs, 7500);

    this.dataReconnectAttempted = true;
    this.stopHeartbeat();
    this.clearReconnectState(false);

    if (this.conn) {
      try {
        this.conn.close();
      } catch {
        // ignore stale close errors
      }
      this.conn = null;
    }
    this._pingMs = 0;

    if (role === 'host') {
      if (!this.peer || this.peer.destroyed) {
        this.finalizeDisconnect(reason);
        return false;
      }

      this.setStatus('reconnecting', `网络波动，正在等待对手重连 (${roomCode})...`);
      if (this.peer.disconnected) {
        try {
          this.peer.reconnect();
        } catch {
          // Wait out reconnect window even if signaling reconnect throws synchronously
        }
      }

      return new Promise<boolean>((resolve) => {
        this.pendingReconnectResolve = resolve;
        this.reconnectTimer = setTimeout(() => {
          this.reconnectTimer = null;
          if (gen !== this.sessionGen) {
            this.pendingReconnectResolve = null;
            resolve(false);
            return;
          }
          if (!this.isConnected) {
            this.pendingReconnectResolve = null;
            this.finalizeDisconnect(reason);
            resolve(false);
          }
        }, reconnectTimeoutMs);
      });
    }

    // Guest 1-shot reconnect back to Host deterministic peer ID
    const hostPeerId = this._remotePeerId || roomCodeToPeerId(roomCode);
    this.setStatus('reconnecting', `网络波动，正在自动重连房间 ${roomCode}...`);

    return new Promise<boolean>((resolve) => {
      let settled = false;

      const finish = (ok: boolean): void => {
        if (settled) return;
        settled = true;
        this.clearReconnectTimerOnly();
        this.pendingReconnectResolve = null;
        if (!ok && gen === this.sessionGen && !this.isConnected) {
          this.finalizeDisconnect(reason);
        }
        resolve(ok);
      };

      this.pendingReconnectResolve = finish;
      this.reconnectTimer = setTimeout(() => {
        finish(false);
      }, reconnectTimeoutMs);

      const dialHost = (activePeer: Peer): void => {
        if (settled || gen !== this.sessionGen) return;
        let nextConn: DataConnection;
        try {
          nextConn = activePeer.connect(hostPeerId, {
            reliable: true,
            serialization: 'json',
            metadata: { roomCode, version: 1, reconnect: true }
          });
        } catch {
          finish(false);
          return;
        }

        this.conn = nextConn;

        nextConn.on('open', () => {
          if (gen !== this.sessionGen) {
            try {
              nextConn.close();
            } catch {
              // ignore stale close errors
            }
            finish(false);
            return;
          }
          if (!settled) {
            this.attachActiveConnection(nextConn, gen, 'guest', roomCode, true);
            finish(true);
          }
        });

        nextConn.on('error', (err) => {
          if (gen !== this.sessionGen) return;
          const { message } = translatePeerError(err);
          if (!settled) {
            finish(false);
          } else {
            this.handleActiveDisconnect(`重连后连接中断：${message}`);
          }
        });

        nextConn.on('close', () => {
          if (gen !== this.sessionGen) return;
          if (!settled) {
            finish(false);
          } else {
            this.handleActiveDisconnect('对手已断开连接');
          }
        });
      };

      if (this.peer && !this.peer.destroyed) {
        const existingPeer = this.peer;
        if (existingPeer.disconnected) {
          existingPeer.once('open', () => dialHost(existingPeer));
          try {
            existingPeer.reconnect();
          } catch {
            finish(false);
          }
        } else {
          dialHost(existingPeer);
        }
        return;
      }

      let freshPeer: Peer;
      try {
        freshPeer = new Peer(this.buildPeerOptions());
      } catch {
        finish(false);
        return;
      }
      this.peer = freshPeer;
      freshPeer.once('open', (assignedId) => {
        if (gen !== this.sessionGen) return;
        this._peerId = assignedId;
        dialHost(freshPeer);
      });
      freshPeer.on('error', (err) => {
        if (gen !== this.sessionGen) return;
        const { message, code } = translatePeerError(err);
        if (!settled) {
          finish(false);
        } else {
          this.onError?.(message, code);
        }
      });
    });
  }

  /**
   * Closes the active P2P connection and destroys the underlying Peer instance.
   */
  disconnect(silent = false): void {
    const wasConnected = this.isConnected || this._status === 'reconnecting';
    this.sessionGen++;
    this.cleanupInternal();
    this._role = 'none';
    this._roomCode = null;
    this._peerId = null;
    this._remotePeerId = null;
    this._pingMs = 0;
    this.lastOutboundState = null;
    this.dataReconnectAttempted = false;
    this.hasEverConnectedInSession = false;

    if (silent) {
      this.setStatus('idle', '未连接');
    } else {
      this.setStatus('disconnected', '已断开联机');
      if (wasConnected) {
        this.onDisconnected?.('已主动退出联机房间');
      }
    }
  }

  /**
   * Permanently tears down the manager and releases all callbacks.
   */
  destroy(): void {
    this.disconnect(true);
    this.onConnected = undefined;
    this.onReconnected = undefined;
    this.onDisconnected = undefined;
    this.onStatusChange = undefined;
    this.onCommand = undefined;
    this.onStateSync = undefined;
    this.onPingUpdate = undefined;
    this.onError = undefined;
  }

  private async createRoomInternal(attempt: number): Promise<string> {
    this.cleanupInternal();
    const gen = ++this.sessionGen;

    const code = generateRoomCode();
    const peerId = roomCodeToPeerId(code);

    this._role = 'host';
    this._roomCode = code;
    this._peerId = peerId;
    this._remotePeerId = null;
    this._pingMs = 0;
    this.lastOutboundState = null;
    this.reconnectAttempted = false;
    this.dataReconnectAttempted = false;
    this.hasEverConnectedInSession = false;
    this.setStatus('creating', `正在创建房间 ${code}...`);

    return new Promise<string>((resolve, reject) => {
      let settled = false;

      const fail = (message: string, errCode?: string): void => {
        if (settled || gen !== this.sessionGen) return;
        settled = true;
        this.cleanupInternal();
        this.setStatus('error', message);
        this.onError?.(message, errCode);
        reject(new Error(message));
      };

      this.connectTimeoutTimer = setTimeout(() => {
        fail('创建房间超时，无法连接联机信令服务器，请检查网络', 'timeout');
      }, this.connectTimeoutMs);

      let peer: Peer;
      try {
        peer = new Peer(peerId, this.buildPeerOptions());
      } catch (err) {
        const { message, code: errCode } = translatePeerError(err);
        fail(message, errCode);
        return;
      }

      this.peer = peer;

      peer.on('open', (openedId) => {
        if (gen !== this.sessionGen) return;
        this._peerId = openedId;
        this.clearConnectTimeout();
        if (!settled) {
          settled = true;
          this.setStatus('waiting', `房间 ${code} 已就绪，等待对手加入...`);
          resolve(code);
        }
      });

      peer.on('connection', (incoming) => {
        if (gen !== this.sessionGen) {
          try {
            incoming.close();
          } catch {
            // ignore
          }
          return;
        }

        // Only accept 1v1 opponent; politely close extra connections while in a match
        if (this.conn && this.conn.open) {
          try {
            incoming.close();
          } catch {
            // ignore
          }
          return;
        }

        this.conn = incoming;
        this._remotePeerId = incoming.peer;
        const isReconnect = this._status === 'reconnecting' || this.hasEverConnectedInSession;
        this.setStatus(
          isReconnect ? 'reconnecting' : 'joining',
          isReconnect ? '对手正在恢复 P2P 直连...' : '对手正在加入房间，建立 P2P 直连...'
        );

        const finalizeHostConnection = (): void => {
          if (gen !== this.sessionGen) return;
          this.clearReconnectState(true);
          this.attachActiveConnection(incoming, gen, 'host', code, isReconnect);
        };

        if (incoming.open) {
          finalizeHostConnection();
        } else {
          incoming.on('open', finalizeHostConnection);
        }

        incoming.on('error', (err) => {
          if (gen !== this.sessionGen) return;
          const { message } = translatePeerError(err);
          this.handleActiveDisconnect(`与对手的连接异常：${message}`);
        });

        incoming.on('close', () => {
          if (gen !== this.sessionGen) return;
          this.handleActiveDisconnect('对手已离开房间');
        });
      });

      peer.on('disconnected', () => {
        if (gen !== this.sessionGen) return;
        if (this.isConnected) {
          // Active WebRTC P2P DataChannel survives signaling disconnect
          return;
        }
        if (!this.reconnectAttempted && !peer.destroyed) {
          this.reconnectAttempted = true;
          this.setStatus('reconnecting', '信令暂时波动，正在重连房间...');
          try {
            peer.reconnect();
          } catch {
            this.setStatus('error', '信令服务器断开，请重新创建房间');
          }
        }
      });

      peer.on('error', (err) => {
        if (gen !== this.sessionGen) return;
        const { message, code: errCode } = translatePeerError(err);

        // Retry once with a fresh code if the deterministic ID happened to collide
        if (!settled && errCode === 'unavailable-id' && attempt < 2) {
          settled = true;
          this.clearConnectTimeout();
          this.createRoomInternal(attempt + 1).then(resolve, reject);
          return;
        }

        if (!settled) {
          fail(message, errCode);
        } else if (!this.isConnected) {
          this.setStatus('error', message);
          this.onError?.(message, errCode);
        } else {
          this.onError?.(message, errCode);
        }
      });
    });
  }

  private attachActiveConnection(
    conn: DataConnection,
    gen: number,
    role: 'host' | 'guest',
    roomCode: string,
    isReconnect = false
  ): void {
    this.conn = conn;
    this._remotePeerId = conn.peer;
    this.lastRemoteActivityAt = Date.now();
    this.lastStateSentAt = 0;
    this.hasEverConnectedInSession = true;

    conn.on('data', (raw: unknown) => {
      if (gen !== this.sessionGen) return;
      this.handleInboundData(raw);
    });

    this.setStatus(
      'connected',
      isReconnect ? `已自动重连对战 (${roomCode})` : `已联机对战 (${roomCode})`
    );
    this.startHeartbeat(gen);

    const info: ConnectedInfo = {
      role,
      roomCode,
      remotePeerId: conn.peer
    };

    if (isReconnect) {
      // Immediately re-broadcast last known authoritative state snapshot so peer catches up cleanly
      if (this.lastOutboundState) {
        this.sendState(this.lastOutboundState);
      }
      this.onReconnected?.(info);
    } else {
      this.onConnected?.(info);
    }
  }

  private handleInboundData(raw: unknown): void {
    if (!isWirePacket(raw)) return;
    this.lastRemoteActivityAt = Date.now();

    if (raw.kind === 'cmd') {
      const cmd = raw.payload;
      if (cmd.type === 'heartbeat') {
        if (typeof cmd.replyTo === 'number') {
          const rtt = Math.max(1, Math.min(9999, Math.round(Date.now() - cmd.replyTo)));
          this._pingMs = rtt;
          this.onPingUpdate?.(rtt);
        } else {
          this.sendCommand({
            type: 'heartbeat',
            sentAt: Date.now(),
            replyTo: cmd.sentAt
          });
        }
        return;
      }
      this.onCommand?.(cmd);
      return;
    }

    if (raw.kind === 'state') {
      this.onStateSync?.(raw.payload);
    }
  }

  private startHeartbeat(gen: number): void {
    this.stopHeartbeat();
    // Immediate first ping so UI shows live latency right away
    this.sendCommand({ type: 'heartbeat', sentAt: Date.now() });

    this.heartbeatTimer = setInterval(() => {
      if (gen !== this.sessionGen) {
        this.stopHeartbeat();
        return;
      }
      if (!this.conn || !this.conn.open) {
        this.handleActiveDisconnect('对手连接已关闭');
        return;
      }
      if (Date.now() - this.lastRemoteActivityAt > this.heartbeatTimeoutMs) {
        this.handleActiveDisconnect('对手心跳超时，连接已断开');
        return;
      }
      this.sendCommand({ type: 'heartbeat', sentAt: Date.now() });
    }, this.heartbeatIntervalMs);
  }

  private handleActiveDisconnect(reason: string): void {
    if (this._status === 'disconnected' || this._status === 'idle') return;
    const wasConnected = this._status === 'connected';
    this.stopHeartbeat();
    if (this.conn) {
      try {
        this.conn.close();
      } catch {
        // ignore
      }
      this.conn = null;
    }
    this._pingMs = 0;

    // Automatic 1-shot reconnect retry with state snapshot re-sync on mid-match drops
    if (wasConnected && !this.dataReconnectAttempted && this._roomCode) {
      void this.attemptReconnect(reason);
      return;
    }

    this.finalizeDisconnect(reason, wasConnected || this._status === 'reconnecting');
  }

  private finalizeDisconnect(reason: string, notify = true): void {
    this.clearReconnectState(false);
    this.stopHeartbeat();
    if (this.conn) {
      try {
        this.conn.close();
      } catch {
        // ignore
      }
      this.conn = null;
    }
    this._pingMs = 0;
    this.setStatus('disconnected', reason);
    if (notify) {
      this.onDisconnected?.(reason);
    }
  }

  private buildPeerOptions(): PeerOptions {
    const runtimeP2p = getRuntimeConfig().p2p;
    const mergedIceServers = this.getEffectiveIceServers();
    const opts: PeerOptions = {
      debug: 0,
      config: {
        iceServers: mergedIceServers
      }
    };

    const mergedPeerServer = {
      ...(runtimeP2p?.peerServer ?? {}),
      ...(this.peerServer ?? {})
    };
    if (mergedPeerServer.host) {
      opts.host = mergedPeerServer.host;
      if (mergedPeerServer.port !== undefined) opts.port = mergedPeerServer.port;
      if (mergedPeerServer.path !== undefined) opts.path = mergedPeerServer.path;
      if (mergedPeerServer.secure !== undefined) opts.secure = mergedPeerServer.secure;
    }
    return opts;
  }

  private checkWebRtcSupport(): boolean {
    return typeof window !== 'undefined' && typeof RTCPeerConnection !== 'undefined';
  }

  private setStatus(status: ConnectionStatus, message: string): void {
    this._status = status;
    this._statusMessage = message;
    this.onStatusChange?.(status, message);
  }

  private clearConnectTimeout(): void {
    if (this.connectTimeoutTimer !== null) {
      clearTimeout(this.connectTimeoutTimer);
      this.connectTimeoutTimer = null;
    }
  }

  private clearReconnectTimerOnly(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private clearReconnectState(resolvedValue: boolean): void {
    this.clearReconnectTimerOnly();
    if (this.pendingReconnectResolve) {
      const resolve = this.pendingReconnectResolve;
      this.pendingReconnectResolve = null;
      resolve(resolvedValue);
    }
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer !== null) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private cleanupInternal(): void {
    this.clearConnectTimeout();
    this.clearReconnectState(false);
    this.stopHeartbeat();
    if (this.conn) {
      try {
        this.conn.close();
      } catch {
        // ignore
      }
      this.conn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
  }
}
