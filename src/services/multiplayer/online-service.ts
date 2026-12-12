import type { GameConfig, GameState, Player } from '@/types/game';

export type OnlineConnectionStatus =
  | 'unconfigured'
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'error';

export interface OnlineRoomInfo {
  roomCode: string;
  hostPlayerId: string;
  players: Array<Player & { ready: boolean; connected: boolean }>;
  config: Partial<GameConfig>;
  status: 'waiting' | 'in_progress' | 'completed';
}

export interface OnlineMultiplayerTransport {
  readonly isConfigured: boolean;
  getStatus(): OnlineConnectionStatus;
  createRoom(hostName: string, hostAvatar: string): Promise<OnlineRoomInfo>;
  joinRoom(roomCode: string, playerName: string, avatar: string): Promise<OnlineRoomInfo>;
  setReady(ready: boolean): Promise<void>;
  sendAction(action: { type: string; payload?: unknown }): Promise<void>;
  subscribe(listener: (state: GameState | OnlineRoomInfo) => void): () => void;
  disconnect(): Promise<void>;
}

/**
 * Extensible placeholder transport for WebRTC / managed signaling.
 * Room-code online multiplayer intentionally stays disabled until
 * NEXT_PUBLIC_SIGNALING_URL is configured with an actual signaling server.
 */
class UnconfiguredOnlineTransport implements OnlineMultiplayerTransport {
  get isConfigured(): boolean {
    return Boolean(process.env.NEXT_PUBLIC_SIGNALING_URL);
  }

  getStatus(): OnlineConnectionStatus {
    return this.isConfigured ? 'disconnected' : 'unconfigured';
  }

  async createRoom(): Promise<OnlineRoomInfo> {
    throw new Error(
      'Online multiplayer requires a configured WebRTC signaling service (NEXT_PUBLIC_SIGNALING_URL).'
    );
  }

  async joinRoom(): Promise<OnlineRoomInfo> {
    throw new Error(
      'Online multiplayer requires a configured WebRTC signaling service (NEXT_PUBLIC_SIGNALING_URL).'
    );
  }

  async setReady(): Promise<void> {
    throw new Error('Online transport is not configured.');
  }

  async sendAction(): Promise<void> {
    throw new Error('Online transport is not configured.');
  }

  subscribe(): () => void {
    return () => {};
  }

  async disconnect(): Promise<void> {
    // no-op
  }
}

export const onlineTransport: OnlineMultiplayerTransport = new UnconfiguredOnlineTransport();
