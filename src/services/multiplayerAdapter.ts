import { BallSpeedMode, SpinOffset, TableThemeId } from '../types/pool';

export interface NetworkShotEvent {
  roomId: string;
  shotId?: string;
  playerSeat: 0 | 1;
  aimAngle: number;
  power01: number;
  spin: SpinOffset;
  timestamp: number;
}

export interface OnlineQueueRequest {
  playerId: string;
  playerName: string;
  avatarId: string;
  level: number;
  tableId: string;
  entryFee: number;
  theme: TableThemeId;
  speedMode: BallSpeedMode;
}

export interface OnlineOpponentInfo {
  playerId: string;
  playerName: string;
  avatarId: string;
  level: number;
}

export interface OnlineMatchFoundPayload {
  roomId: string;
  seat: 0 | 1;
  tableId: string;
  entryFee: number;
  prize: number;
  theme: TableThemeId;
  speedMode: BallSpeedMode;
  seed: number;
  opponent: OnlineOpponentInfo;
}

export interface OnlineMatchStartPayload {
  roomId: string;
  seat: 0 | 1;
  tableId: string;
  entryFee: number;
  prize: number;
  theme: TableThemeId;
  speedMode: BallSpeedMode;
  seed: number;
  players: Array<{
    seat: 0 | 1;
    playerId: string;
    playerName: string;
    avatarId: string;
    level: number;
  }>;
}

export type OnlineConnectionEvent =
  | { type: 'connecting' }
  | { type: 'searching'; waitingCount: number }
  | { type: 'match_found'; payload: OnlineMatchFoundPayload }
  | { type: 'match_start'; payload: OnlineMatchStartPayload }
  | { type: 'match_cancelled'; reason: string }
  | { type: 'remote_shot'; event: NetworkShotEvent }
  | { type: 'opponent_disconnected'; graceMs: number }
  | { type: 'opponent_reconnected' }
  | { type: 'opponent_left'; reason: string }
  | { type: 'reconnecting'; attempt: number; maxAttempts: number }
  | { type: 'reconnected' }
  | { type: 'timeout'; message: string }
  | { type: 'error'; message: string };

/**
 * Multiplayer-ready transport interface.
 * Offline / Local 2P / vs AI use LocalOfflineTransport.
 * Online room sync uses WebSocketMatchTransport connecting to /ws/pool.
 */
export interface MultiplayerTransport {
  readonly modeName: 'local-offline' | 'online-room';
  sendShot(event: NetworkShotEvent): void;
  onRemoteShot(handler: (event: NetworkShotEvent) => void): () => void;
  disconnect(): void;
}

export class LocalOfflineTransport implements MultiplayerTransport {
  public readonly modeName = 'local-offline' as const;

  sendShot(_event: NetworkShotEvent): void {
    // Local play processes turns synchronously
  }

  onRemoteShot(_handler: (event: NetworkShotEvent) => void): () => void {
    return () => {};
  }

  disconnect(): void {}
}

const CONNECT_TIMEOUT_MS = 4500;
const QUEUE_TIMEOUT_MS = 12_000;
const MAX_RECONNECT_ATTEMPTS = 4;

export function resolvePoolWsUrl(): string | null {
  const custom = (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_POOL_WS_URL;
  if (custom && custom.trim()) return custom.trim();
  if (typeof window === 'undefined' || !window.location) return null;
  const proto = window.location.protocol;
  // Local Capacitor APK / file scheme has no bundled backend server
  if (proto === 'capacitor:' || proto === 'file:') return null;
  const wsProto = proto === 'https:' ? 'wss:' : 'ws:';
  return `${wsProto}//${window.location.host}/ws/pool`;
}

export class WebSocketMatchTransport implements MultiplayerTransport {
  public readonly modeName = 'online-room' as const;
  private ws: WebSocket | null = null;
  private shotHandlers = new Set<(event: NetworkShotEvent) => void>();
  private eventHandlers = new Set<(evt: OnlineConnectionEvent) => void>();
  private connectTimer: number | null = null;
  private queueTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private activeRoomId: string | null = null;
  private activePlayerId: string | null = null;
  private activeRequestId: string | null = null;
  private reconnectAttempt = 0;
  private manualDisconnect = false;
  private inMatch = false;
  private isConnectingOrSearching = false;

  private emit(evt: OnlineConnectionEvent) {
    for (const h of this.eventHandlers) h(evt);
  }

  public onEvent(handler: (evt: OnlineConnectionEvent) => void): () => void {
    this.eventHandlers.add(handler);
    return () => this.eventHandlers.delete(handler);
  }

  public onRemoteShot(handler: (event: NetworkShotEvent) => void): () => void {
    this.shotHandlers.add(handler);
    return () => this.shotHandlers.delete(handler);
  }

  public getIsBusy(): boolean {
    return this.isConnectingOrSearching;
  }

  public joinQueue(req: OnlineQueueRequest): boolean {
    if (this.isConnectingOrSearching) return false;
    const wsUrl = resolvePoolWsUrl();
    if (!wsUrl) {
      this.emit({
        type: 'error',
        message: 'Online server is not configured on this offline app build. You can play instantly vs AI!',
      });
      return false;
    }

    this.manualDisconnect = false;
    this.inMatch = false;
    this.isConnectingOrSearching = true;
    this.activePlayerId = req.playerId;
    this.activeRequestId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    this.clearTimers();
    this.emit({ type: 'connecting' });

    try {
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      this.connectTimer = window.setTimeout(() => {
        if (ws.readyState !== WebSocket.OPEN) {
          this.disconnect();
          this.emit({
            type: 'error',
            message: 'Connection timed out while reaching the matchmaking server. No coins were charged.',
          });
        }
      }, CONNECT_TIMEOUT_MS);

      ws.onopen = () => {
        if (this.connectTimer) {
          window.clearTimeout(this.connectTimer);
          this.connectTimer = null;
        }
        ws.send(
          JSON.stringify({
            type: 'queue:join',
            ...req,
            requestId: this.activeRequestId,
          })
        );
        this.queueTimer = window.setTimeout(() => {
          if (!this.activeRoomId && !this.manualDisconnect) {
            this.cancelQueue();
            this.emit({
              type: 'timeout',
              message: 'No compatible online opponent joined yet. Retry or start instantly vs AI (0 coins charged).',
            });
          }
        }, QUEUE_TIMEOUT_MS);
      };

      ws.onmessage = (ev) => this.handleMessage(String(ev.data || ''));

      ws.onerror = () => {
        if (this.inMatch || this.manualDisconnect) return;
        this.cleanupSocketOnly();
        this.isConnectingOrSearching = false;
        this.emit({
          type: 'error',
          message: 'Could not connect to the online matchmaking server. Check your connection or play vs AI.',
        });
      };

      ws.onclose = () => {
        if (this.manualDisconnect) return;
        if (this.inMatch && this.activeRoomId && this.activePlayerId) {
          this.scheduleReconnect();
        } else if (this.isConnectingOrSearching) {
          this.clearTimers();
          this.isConnectingOrSearching = false;
          this.emit({
            type: 'error',
            message: 'Connection closed during matchmaking. No coins were charged.',
          });
        }
      };

      return true;
    } catch {
      this.clearTimers();
      this.isConnectingOrSearching = false;
      this.emit({
        type: 'error',
        message: 'Network error starting matchmaking. No coins were charged.',
      });
      return false;
    }
  }

  private scheduleReconnect() {
    if (this.reconnectAttempt >= MAX_RECONNECT_ATTEMPTS) {
      this.emit({
        type: 'opponent_left',
        reason: 'Lost connection to the match server after multiple retries.',
      });
      this.disconnect();
      return;
    }
    this.reconnectAttempt += 1;
    const delay = Math.min(4000, 700 * Math.pow(1.6, this.reconnectAttempt - 1));
    this.emit({
      type: 'reconnecting',
      attempt: this.reconnectAttempt,
      maxAttempts: MAX_RECONNECT_ATTEMPTS,
    });
    this.reconnectTimer = window.setTimeout(() => {
      if (this.manualDisconnect || !this.activeRoomId || !this.activePlayerId) return;
      const wsUrl = resolvePoolWsUrl();
      if (!wsUrl) return;
      try {
        const ws = new WebSocket(wsUrl);
        this.ws = ws;
        ws.onopen = () => {
          ws.send(
            JSON.stringify({
              type: 'reconnect',
              roomId: this.activeRoomId,
              playerId: this.activePlayerId,
            })
          );
        };
        ws.onmessage = (ev) => this.handleMessage(String(ev.data || ''));
        ws.onclose = () => {
          if (!this.manualDisconnect && this.inMatch) this.scheduleReconnect();
        };
        ws.onerror = () => {
          ws.close();
        };
      } catch {
        this.scheduleReconnect();
      }
    }, delay);
  }

  private handleMessage(raw: string) {
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    const type = typeof msg.type === 'string' ? msg.type : '';
    if (type === 'queue:joined') {
      this.emit({ type: 'searching', waitingCount: Number(msg.waitingCount) || 1 });
    } else if (type === 'match:found') {
      if (this.queueTimer) {
        window.clearTimeout(this.queueTimer);
        this.queueTimer = null;
      }
      this.activeRoomId = String(msg.roomId || '');
      const payload = msg as unknown as OnlineMatchFoundPayload;
      this.emit({ type: 'match_found', payload });
      // Auto-acknowledge ready once client validates table & balance (done by caller via confirmReady)
    } else if (type === 'match:start') {
      this.inMatch = true;
      this.isConnectingOrSearching = false;
      this.reconnectAttempt = 0;
      const payload = msg as unknown as OnlineMatchStartPayload;
      this.emit({ type: 'match_start', payload });
    } else if (type === 'match:cancelled') {
      this.activeRoomId = null;
      this.inMatch = false;
      this.isConnectingOrSearching = false;
      this.clearTimers();
      this.emit({
        type: 'match_cancelled',
        reason: String(msg.reason || 'Match cancelled. No coins were charged.'),
      });
    } else if (type === 'room:state') {
      this.reconnectAttempt = 0;
      this.emit({ type: 'reconnected' });
    } else if (type === 'shot:remote') {
      const evt: NetworkShotEvent = {
        roomId: String(msg.roomId || ''),
        shotId: String(msg.shotId || ''),
        playerSeat: (Number(msg.playerSeat) === 1 ? 1 : 0) as 0 | 1,
        aimAngle: Number(msg.aimAngle) || 0,
        power01: Number(msg.power01) || 0,
        spin: (msg.spin as SpinOffset) || { x: 0, y: 0 },
        timestamp: Number(msg.timestamp) || Date.now(),
      };
      for (const h of this.shotHandlers) h(evt);
    } else if (type === 'opponent:disconnected') {
      this.emit({ type: 'opponent_disconnected', graceMs: Number(msg.graceMs) || 20000 });
    } else if (type === 'opponent:reconnected') {
      this.emit({ type: 'opponent_reconnected' });
    } else if (type === 'opponent:left') {
      this.inMatch = false;
      this.activeRoomId = null;
      this.emit({
        type: 'opponent_left',
        reason: String(msg.reason || 'Opponent left the match.'),
      });
    } else if (type === 'error') {
      if (!this.inMatch) {
        this.isConnectingOrSearching = false;
        this.clearTimers();
      }
      this.emit({ type: 'error', message: String(msg.message || 'Server error.') });
    }
  }

  public confirmReady(roomId: string, playerId: string) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'match:ready', roomId, playerId }));
    }
  }

  public sendShot(event: NetworkShotEvent): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.activePlayerId) return;
    this.ws.send(
      JSON.stringify({
        type: 'shot:fire',
        roomId: event.roomId,
        playerId: this.activePlayerId,
        shotId: event.shotId || `s-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        aimAngle: event.aimAngle,
        power01: event.power01,
        spin: event.spin,
      })
    );
  }

  public cancelQueue(): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        if (this.activeRoomId) {
          this.ws.send(JSON.stringify({ type: 'match:leave', roomId: this.activeRoomId }));
        } else {
          this.ws.send(JSON.stringify({ type: 'queue:leave' }));
        }
      } catch {
        // ignore
      }
    }
    this.disconnect();
  }

  private clearTimers() {
    if (this.connectTimer) {
      window.clearTimeout(this.connectTimer);
      this.connectTimer = null;
    }
    if (this.queueTimer) {
      window.clearTimeout(this.queueTimer);
      this.queueTimer = null;
    }
    if (this.reconnectTimer) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private cleanupSocketOnly() {
    this.clearTimers();
    if (this.ws) {
      try {
        this.ws.onopen = null;
        this.ws.onmessage = null;
        this.ws.onerror = null;
        this.ws.onclose = null;
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }

  public disconnect(): void {
    this.manualDisconnect = true;
    this.inMatch = false;
    this.isConnectingOrSearching = false;
    this.activeRoomId = null;
    this.cleanupSocketOnly();
  }
}
