import type { ClientCommand, PeerStateSync } from '../engine/pvpProtocol';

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
  onDisconnected?: (reason: string) => void;
  onStatusChange?: (status: ConnectionStatus, message: string) => void;
  onCommand?: (cmd: ClientCommand) => void;
  onStateSync?: (sync: PeerStateSync) => void;
  onPingUpdate?: (pingMs: number) => void;
  onError?: (message: string, code?: string) => void;
}

export interface MultiplayerOptions extends MultiplayerCallbacks {
  connectTimeoutMs?: number;
  heartbeatIntervalMs?: number;
  heartbeatTimeoutMs?: number;
  iceServers?: Array<{ urls: string | string[] }>;
  peerServer?: {
    host?: string;
    port?: number;
    path?: string;
    secure?: boolean;
  };
}

const ROOM_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const PEER_ID_PREFIX = 'sanguotd-v1-';
const UNSUPPORTED_MSG = '微信小游戏版本暂不支持 WebRTC P2P 联机';

export function generateRoomCode(): string {
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    const idx = Math.floor(Math.random() * ROOM_ALPHABET.length);
    suffix += ROOM_ALPHABET[idx];
  }
  return `SG-${suffix}`;
}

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

export function roomCodeToPeerId(code: string): string {
  const normalized = normalizeRoomCode(code);
  if (!normalized) {
    throw new Error('房间号格式不正确');
  }
  return `${PEER_ID_PREFIX}${normalized.slice(3).toLowerCase()}`;
}

/**
 * WeChat MiniGame P2P stub (zero WebRTC / zero PeerJS dependency).
 */
export class MultiplayerManager {
  onConnected?: (info: ConnectedInfo) => void;
  onDisconnected?: (reason: string) => void;
  onStatusChange?: (status: ConnectionStatus, message: string) => void;
  onCommand?: (cmd: ClientCommand) => void;
  onStateSync?: (sync: PeerStateSync) => void;
  onPingUpdate?: (pingMs: number) => void;
  onError?: (message: string, code?: string) => void;

  private _status: ConnectionStatus = 'idle';
  private _statusMessage = '未连接';

  constructor(options?: MultiplayerOptions) {
    this.onConnected = options?.onConnected;
    this.onDisconnected = options?.onDisconnected;
    this.onStatusChange = options?.onStatusChange;
    this.onCommand = options?.onCommand;
    this.onStateSync = options?.onStateSync;
    this.onPingUpdate = options?.onPingUpdate;
    this.onError = options?.onError;
  }

  get status(): ConnectionStatus {
    return this._status;
  }

  get statusMessage(): string {
    return this._statusMessage;
  }

  get role(): P2pRole {
    return 'none';
  }

  get roomCode(): string | null {
    return null;
  }

  get peerId(): string | null {
    return null;
  }

  get remotePeerId(): string | null {
    return null;
  }

  get pingMs(): number {
    return 0;
  }

  get isConnected(): boolean {
    return false;
  }

  async createRoom(): Promise<string> {
    this._status = 'error';
    this._statusMessage = UNSUPPORTED_MSG;
    this.onStatusChange?.('error', UNSUPPORTED_MSG);
    this.onError?.(UNSUPPORTED_MSG, 'browser-incompatible');
    throw new Error(UNSUPPORTED_MSG);
  }

  async joinRoom(_rawCode: string): Promise<void> {
    this._status = 'error';
    this._statusMessage = UNSUPPORTED_MSG;
    this.onStatusChange?.('error', UNSUPPORTED_MSG);
    this.onError?.(UNSUPPORTED_MSG, 'browser-incompatible');
    throw new Error(UNSUPPORTED_MSG);
  }

  sendCommand(_cmd: ClientCommand): boolean {
    return false;
  }

  sendState(_sync: PeerStateSync): boolean {
    return false;
  }

  sendStateThrottled(_sync: PeerStateSync, _minIntervalMs = 200): boolean {
    return false;
  }

  disconnect(silent = false): void {
    this._status = silent ? 'idle' : 'disconnected';
    this._statusMessage = silent ? '未连接' : '已断开';
    this.onStatusChange?.(this._status, this._statusMessage);
  }

  destroy(): void {
    this.disconnect(true);
    this.onConnected = undefined;
    this.onDisconnected = undefined;
    this.onStatusChange = undefined;
    this.onCommand = undefined;
    this.onStateSync = undefined;
    this.onPingUpdate = undefined;
    this.onError = undefined;
  }
}
