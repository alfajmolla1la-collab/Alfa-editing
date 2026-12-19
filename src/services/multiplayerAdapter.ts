import { SpinOffset } from '../types/pool';

export interface NetworkShotEvent {
  roomId: string;
  playerSeat: 0 | 1;
  aimAngle: number;
  power01: number;
  spin: SpinOffset;
  timestamp: number;
}

/**
 * Multiplayer-ready transport interface.
 * Offline / Local 2P / vs AI use LocalOfflineTransport.
 * Online room sync can plug directly into WebSocket or WebRTC without modifying physics or UI.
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
