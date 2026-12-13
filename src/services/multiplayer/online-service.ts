import type { CharacterId, GameResult, GameState, Player } from '@/types/game';
import { generateId } from '@/utils/id';

export type OnlineConnectionStatus =
  | 'unconfigured'
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'error';

export interface OnlineRoomConfig {
  totalRounds: number;
  botCount: number;
  guessingTimerSeconds: number | null;
  activeCharacterIds: CharacterId[];
}

export interface OnlineRoomInfo {
  roomCode: string;
  hostPlayerId: string;
  players: Array<Player & { ready: boolean; connected: boolean }>;
  config: OnlineRoomConfig;
  status: 'waiting' | 'in_progress' | 'completed';
}

export type OnlinePlayerAction =
  | { type: 'PICK_CHIT'; chitId: string }
  | { type: 'HIDE_REVEAL' }
  | { type: 'ENTER_GUESSING' }
  | { type: 'HIGHLIGHT_SUSPECT'; suspectId: string }
  | { type: 'SUBMIT_GUESS'; suspectId?: string };

export type OnlineEvent =
  | { type: 'status'; status: OnlineConnectionStatus; error?: string | null }
  | { type: 'room_updated'; room: OnlineRoomInfo | null }
  | { type: 'game_started'; room: OnlineRoomInfo }
  | { type: 'game_state'; state: GameState; result?: GameResult | null }
  | { type: 'player_action'; fromPlayerId: string; action: OnlinePlayerAction }
  | { type: 'sync_requested'; playerId: string }
  | { type: 'error'; message: string };

export interface OnlineMultiplayerTransport {
  readonly isConfigured: boolean;
  getStatus(): OnlineConnectionStatus;
  getServerUrl(): string;
  setServerUrl(url: string): void;
  getLocalPlayerId(): string;
  getCurrentRoom(): OnlineRoomInfo | null;
  isHost(): boolean;
  connect(serverUrlOverride?: string): Promise<void>;
  createRoom(
    hostName: string,
    hostAvatar: string,
    config?: Partial<OnlineRoomConfig>
  ): Promise<OnlineRoomInfo>;
  joinRoom(roomCode: string, playerName: string, avatar: string): Promise<OnlineRoomInfo>;
  leaveRoom(): Promise<void>;
  setReady(ready: boolean): Promise<void>;
  updateRoomConfig(config: Partial<OnlineRoomConfig>): Promise<void>;
  startGame(): Promise<void>;
  resetToLobby(): Promise<void>;
  syncGameState(
    fullState: GameState,
    result?: GameResult | null,
    targetPlayerId?: string
  ): void;
  sendAction(action: OnlinePlayerAction): Promise<void>;
  subscribe(listener: (state: GameState | OnlineRoomInfo) => void): () => void;
  subscribeEvents(listener: (event: OnlineEvent) => void): () => void;
  disconnect(): Promise<void>;
}

const PLAYER_ID_KEY = 'pk_online_player_id';
const ROOM_SESSION_KEY = 'pk_online_room_session';
const SERVER_URL_KEY = 'pk_online_server_url';

/**
 * Masks hidden round roles before broadcasting host state to a specific guest
 * so no client can read other players' unrevealed characters or chit mappings.
 */
export function sanitizeGameStateForGuest(state: GameState, guestPlayerId: string): GameState {
  if (
    state.currentPhase === 'CHARACTER_REVEAL' ||
    state.currentPhase === 'ROUND_RESULTS' ||
    state.currentPhase === 'GAME_COMPLETED'
  ) {
    return state;
  }

  const round = state.activeRound;
  if (!round) return state;

  const filteredAssignments: GameState['activeRound'] extends infer R
    ? R extends { characterAssignments: infer A }
      ? A
      : never
    : never = {};

  const ownRole = round.characterAssignments[guestPlayerId];
  if (ownRole) {
    filteredAssignments[guestPlayerId] = ownRole;
  }

  const isPolicePublic =
    state.currentPhase === 'POLICE_ANNOUNCEMENT' ||
    state.currentPhase === 'GUESSING' ||
    (state.currentPhase === 'PAUSED' &&
      (state.phaseBeforePause === 'POLICE_ANNOUNCEMENT' ||
        state.phaseBeforePause === 'GUESSING'));

  if (isPolicePublic && round.policePlayerId) {
    filteredAssignments[round.policePlayerId] = 'police';
  }

  return {
    ...state,
    activeRound: {
      ...round,
      chitCharacterMap: {},
      characterAssignments: filteredAssignments,
    },
  };
}

class WebSocketOnlineTransport implements OnlineMultiplayerTransport {
  private ws: WebSocket | null = null;
  private status: OnlineConnectionStatus = 'disconnected';
  private lastError: string | null = null;
  private currentRoom: OnlineRoomInfo | null = null;
  private localPlayerId: string | null = null;
  private customServerUrl: string | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private connectPromise: Promise<void> | null = null;
  private pendingJoin: {
    resolve: (room: OnlineRoomInfo) => void;
    reject: (err: Error) => void;
    timer: ReturnType<typeof setTimeout>;
  } | null = null;

  private eventListeners = new Set<(event: OnlineEvent) => void>();
  private legacyListeners = new Set<(state: GameState | OnlineRoomInfo) => void>();

  get isConfigured(): boolean {
    return true;
  }

  getStatus(): OnlineConnectionStatus {
    return this.status;
  }

  getLocalPlayerId(): string {
    if (this.localPlayerId) return this.localPlayerId;
    if (typeof window !== 'undefined') {
      const existing = window.sessionStorage.getItem(PLAYER_ID_KEY);
      if (existing) {
        this.localPlayerId = existing;
        return existing;
      }
      const created = generateId('p');
      window.sessionStorage.setItem(PLAYER_ID_KEY, created);
      this.localPlayerId = created;
      return created;
    }
    this.localPlayerId = generateId('p');
    return this.localPlayerId;
  }

  getCurrentRoom(): OnlineRoomInfo | null {
    return this.currentRoom;
  }

  isHost(): boolean {
    if (!this.currentRoom) return false;
    return this.currentRoom.hostPlayerId === this.getLocalPlayerId();
  }

  getServerUrl(): string {
    if (this.customServerUrl) return this.customServerUrl;
    if (typeof window !== 'undefined') {
      const saved = window.sessionStorage.getItem(SERVER_URL_KEY);
      if (saved) {
        this.customServerUrl = saved;
        return saved;
      }
    }
    if (process.env.NEXT_PUBLIC_SIGNALING_URL) {
      return process.env.NEXT_PUBLIC_SIGNALING_URL;
    }
    if (typeof window !== 'undefined') {
      const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      if (window.location.port === '3000' || window.location.port === '3105') {
        return `${wsProto}//${window.location.hostname}:3001`;
      }
      return `${wsProto}//${window.location.host}/ws`;
    }
    return 'ws://localhost:3001';
  }

  setServerUrl(url: string): void {
    const trimmed = url.trim();
    this.customServerUrl = trimmed || null;
    if (typeof window !== 'undefined') {
      if (trimmed) {
        window.sessionStorage.setItem(SERVER_URL_KEY, trimmed);
      } else {
        window.sessionStorage.removeItem(SERVER_URL_KEY);
      }
    }
  }

  private emit(event: OnlineEvent) {
    for (const listener of this.eventListeners) {
      listener(event);
    }
    if (event.type === 'room_updated' && event.room) {
      for (const listener of this.legacyListeners) {
        listener(event.room);
      }
    } else if (event.type === 'game_state') {
      for (const listener of this.legacyListeners) {
        listener(event.state);
      }
    }
  }

  private setStatus(status: OnlineConnectionStatus, error: string | null = null) {
    this.status = status;
    this.lastError = error;
    this.emit({ type: 'status', status, error });
  }

  private saveRoomSession(roomCode: string | null, name?: string, avatar?: string) {
    if (typeof window === 'undefined') return;
    if (!roomCode) {
      window.sessionStorage.removeItem(ROOM_SESSION_KEY);
      return;
    }
    const existingRaw = window.sessionStorage.getItem(ROOM_SESSION_KEY);
    let prev: { name?: string; avatar?: string } = {};
    if (existingRaw) {
      try {
        prev = JSON.parse(existingRaw);
      } catch {
        prev = {};
      }
    }
    window.sessionStorage.setItem(
      ROOM_SESSION_KEY,
      JSON.stringify({
        roomCode,
        name: name ?? prev.name ?? 'Player',
        avatar: avatar ?? prev.avatar ?? 'avatar-1',
      })
    );
  }

  getSavedRoomSession(): { roomCode: string; name: string; avatar: string } | null {
    if (typeof window === 'undefined') return null;
    const raw = window.sessionStorage.getItem(ROOM_SESSION_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.roomCode === 'string') {
        return parsed;
      }
    } catch {
      // ignore
    }
    return null;
  }

  private clearHeartbeat() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private sendRaw(payload: Record<string, unknown>) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      throw new Error('Not connected to the online multiplayer server.');
    }
    this.ws.send(JSON.stringify(payload));
  }

  async connect(serverUrlOverride?: string): Promise<void> {
    if (serverUrlOverride !== undefined) {
      if (serverUrlOverride.trim() !== this.getServerUrl()) {
        await this.disconnect();
      }
      this.setServerUrl(serverUrlOverride);
    }

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.setStatus('connected', null);
      return;
    }

    if (this.connectPromise) {
      return this.connectPromise;
    }

    const url = this.getServerUrl();
    this.setStatus('connecting', null);

    this.connectPromise = new Promise<void>((resolve, reject) => {
      let settled = false;
      let socket: WebSocket;
      try {
        socket = new WebSocket(url);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Invalid WebSocket server URL.';
        this.setStatus('error', msg);
        this.connectPromise = null;
        reject(new Error(msg));
        return;
      }

      const timeout = setTimeout(() => {
        if (!settled) {
          settled = true;
          try {
            socket.close();
          } catch {
            // ignore
          }
          const msg = `Could not reach multiplayer server at ${url}. Start the server with "npm run dev" or check the server URL.`;
          this.setStatus('error', msg);
          this.connectPromise = null;
          reject(new Error(msg));
        }
      }, 6000);

      socket.onopen = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        this.ws = socket;
        this.connectPromise = null;
        this.setStatus('connected', null);
        this.clearHeartbeat();
        this.heartbeatTimer = setInterval(() => {
          if (this.ws?.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, 20000);
        resolve();
      };

      socket.onmessage = (evt) => {
        this.handleIncoming(String(evt.data));
      };

      socket.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timeout);
          const msg = `Connection failed to ${url}. Make sure the signaling server is running.`;
          this.setStatus('error', msg);
          this.connectPromise = null;
          reject(new Error(msg));
        }
      };

      socket.onclose = () => {
        this.clearHeartbeat();
        if (this.ws === socket) {
          this.ws = null;
        }
        if (this.pendingJoin) {
          clearTimeout(this.pendingJoin.timer);
          this.pendingJoin.reject(new Error('Connection closed before joining room.'));
          this.pendingJoin = null;
        }
        if (this.status !== 'error') {
          this.setStatus('disconnected', this.lastError);
        }
      };
    });

    return this.connectPromise;
  }

  private handleIncoming(raw: string) {
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }

    switch (msg.type) {
      case 'pong':
        return;

      case 'room_joined': {
        const room = msg.room as OnlineRoomInfo;
        this.currentRoom = room;
        this.saveRoomSession(room.roomCode);
        this.emit({ type: 'room_updated', room });
        if (this.pendingJoin) {
          clearTimeout(this.pendingJoin.timer);
          this.pendingJoin.resolve(room);
          this.pendingJoin = null;
        }
        return;
      }

      case 'room_updated': {
        const room = (msg.room as OnlineRoomInfo) ?? null;
        this.currentRoom = room;
        this.emit({ type: 'room_updated', room });
        return;
      }

      case 'room_left': {
        this.currentRoom = null;
        this.saveRoomSession(null);
        this.emit({ type: 'room_updated', room: null });
        return;
      }

      case 'game_started': {
        const room = msg.room as OnlineRoomInfo;
        this.currentRoom = room;
        this.emit({ type: 'game_started', room });
        return;
      }

      case 'game_state': {
        const state = msg.state as GameState;
        const result = (msg.result as GameResult | null | undefined) ?? null;
        this.emit({ type: 'game_state', state, result });
        return;
      }

      case 'player_action': {
        this.emit({
          type: 'player_action',
          fromPlayerId: String(msg.fromPlayerId),
          action: msg.action as OnlinePlayerAction,
        });
        return;
      }

      case 'sync_requested': {
        this.emit({
          type: 'sync_requested',
          playerId: String(msg.playerId),
        });
        return;
      }

      case 'error': {
        const errorText = String(msg.message || 'Online multiplayer error.');
        if (this.pendingJoin) {
          clearTimeout(this.pendingJoin.timer);
          this.pendingJoin.reject(new Error(errorText));
          this.pendingJoin = null;
        }
        this.emit({ type: 'error', message: errorText });
        return;
      }
    }
  }

  private waitForRoomJoined(): Promise<OnlineRoomInfo> {
    if (this.pendingJoin) {
      clearTimeout(this.pendingJoin.timer);
      this.pendingJoin.reject(new Error('Replaced by a newer room request.'));
      this.pendingJoin = null;
    }
    return new Promise<OnlineRoomInfo>((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pendingJoin) {
          this.pendingJoin = null;
          reject(new Error('Timed out waiting for room response from server.'));
        }
      }, 6000);
      this.pendingJoin = { resolve, reject, timer };
    });
  }

  async createRoom(
    hostName: string,
    hostAvatar: string,
    config?: Partial<OnlineRoomConfig>
  ): Promise<OnlineRoomInfo> {
    await this.connect();
    const playerId = this.getLocalPlayerId();
    const cleanName = hostName.trim() || 'Host';
    this.saveRoomSession('pending', cleanName, hostAvatar);
    const pending = this.waitForRoomJoined();
    this.sendRaw({
      type: 'create_room',
      playerId,
      name: cleanName,
      avatar: hostAvatar || 'avatar-1',
      config,
    });
    return pending;
  }

  async joinRoom(
    roomCode: string,
    playerName: string,
    avatar: string
  ): Promise<OnlineRoomInfo> {
    const cleanCode = roomCode.trim().toUpperCase();
    if (!cleanCode) {
      throw new Error('Please enter a room code.');
    }
    await this.connect();
    const playerId = this.getLocalPlayerId();
    const cleanName = playerName.trim() || 'Player';
    this.saveRoomSession(cleanCode, cleanName, avatar);
    const pending = this.waitForRoomJoined();
    this.sendRaw({
      type: 'join_room',
      roomCode: cleanCode,
      playerId,
      name: cleanName,
      avatar: avatar || 'avatar-2',
    });
    return pending;
  }

  async leaveRoom(): Promise<void> {
    this.saveRoomSession(null);
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.sendRaw({ type: 'leave_room' });
    }
    this.currentRoom = null;
    this.emit({ type: 'room_updated', room: null });
  }

  async setReady(ready: boolean): Promise<void> {
    this.sendRaw({ type: 'set_ready', ready });
  }

  async updateRoomConfig(config: Partial<OnlineRoomConfig>): Promise<void> {
    this.sendRaw({ type: 'update_room_config', config });
  }

  async startGame(): Promise<void> {
    this.sendRaw({ type: 'start_game' });
  }

  async resetToLobby(): Promise<void> {
    this.sendRaw({ type: 'reset_to_lobby' });
  }

  syncGameState(
    fullState: GameState,
    result?: GameResult | null,
    targetPlayerId?: string
  ): void {
    if (!this.isHost() || !this.currentRoom) return;
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    const localId = this.getLocalPlayerId();
    const guests = this.currentRoom.players.filter((p) => p.id !== localId);
    for (const guest of guests) {
      if (targetPlayerId && guest.id !== targetPlayerId) continue;
      const sanitized = sanitizeGameStateForGuest(fullState, guest.id);
      this.sendRaw({
        type: 'sync_state',
        targetPlayerId: guest.id,
        state: sanitized,
        result: fullState.currentPhase === 'GAME_COMPLETED' ? result ?? null : null,
      });
    }
  }

  async sendAction(action: OnlinePlayerAction): Promise<void> {
    this.sendRaw({ type: 'player_action', action });
  }

  subscribe(listener: (state: GameState | OnlineRoomInfo) => void): () => void {
    this.legacyListeners.add(listener);
    return () => {
      this.legacyListeners.delete(listener);
    };
  }

  subscribeEvents(listener: (event: OnlineEvent) => void): () => void {
    this.eventListeners.add(listener);
    return () => {
      this.eventListeners.delete(listener);
    };
  }

  async disconnect(): Promise<void> {
    this.clearHeartbeat();
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.connectPromise = null;
    this.setStatus('disconnected', null);
  }
}

export const onlineTransport = new WebSocketOnlineTransport();
