import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import type Peer from 'peerjs';
import type { DataConnection } from 'peerjs';
import type { CharacterId, GameResult, GameState, Player } from '@/types/game';
import { generateId } from '@/utils/id';

export type OnlineTransportMode = 'supabase' | 'p2p' | 'ws';

export interface SupabaseConfig {
  url?: string;
  anonKey?: string;
}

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

export interface TurnConfig {
  turnApiUrl?: string;
  turnUrl?: string;
  username?: string;
  credential?: string;
}

export interface OnlineMultiplayerTransport {
  readonly isConfigured: boolean;
  getTransportMode(): OnlineTransportMode;
  setTransportMode(mode: OnlineTransportMode): Promise<void>;
  getSupabaseConfig(): SupabaseConfig;
  setSupabaseConfig(config: SupabaseConfig): void;
  hasSupabaseConfigured(): boolean;
  getTurnConfig(): TurnConfig;
  setTurnConfig(config: TurnConfig): void;
  hasTurnRelay(): boolean;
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
  resumeConnection(): Promise<void>;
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
const TRANSPORT_MODE_KEY = 'pk_online_transport_mode';
const TURN_CONFIG_KEY = 'pk_online_turn_config';
const SUPABASE_CONFIG_KEY = 'pk_online_supabase_config';
const MAX_ROOM_PLAYERS = 8;
const PEER_ID_PREFIX = 'pk-kallan-room-';

export function resolveSupabaseConfig(
  override?: SupabaseConfig,
  env?: Record<string, string | undefined>
): { url: string; anonKey: string } {
  const resolvedEnv = env ?? {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  };
  return {
    url: (override?.url?.trim() || resolvedEnv.NEXT_PUBLIC_SUPABASE_URL?.trim() || '').replace(
      /\/+$/,
      ''
    ),
    anonKey:
      override?.anonKey?.trim() ||
      resolvedEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
      resolvedEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
      '',
  };
}

export function isSupabaseConfigured(
  override?: SupabaseConfig,
  env?: Record<string, string | undefined>
): boolean {
  const cfg = resolveSupabaseConfig(override, env);
  return Boolean(cfg.url && cfg.anonKey);
}

const DEFAULT_STUN_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:stun.relay.metered.ca:80' },
];

let cachedTurnApiServers: { url: string; servers: RTCIceServer[]; fetchedAt: number } | null = null;

function parseEnvIceServers(rawJson?: string): RTCIceServer[] {
  if (!rawJson) return [];
  try {
    const parsed = JSON.parse(rawJson);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (entry): entry is RTCIceServer =>
          Boolean(entry && typeof entry === 'object' && 'urls' in entry)
      );
    }
  } catch {
    // Ignore malformed JSON
  }
  return [];
}

function getEnvTurnDefaults(): Record<string, string | undefined> {
  return {
    NEXT_PUBLIC_ICE_SERVERS: process.env.NEXT_PUBLIC_ICE_SERVERS,
    NEXT_PUBLIC_TURN_URL: process.env.NEXT_PUBLIC_TURN_URL,
    NEXT_PUBLIC_TURN_USERNAME: process.env.NEXT_PUBLIC_TURN_USERNAME,
    NEXT_PUBLIC_TURN_CREDENTIAL: process.env.NEXT_PUBLIC_TURN_CREDENTIAL,
    NEXT_PUBLIC_TURN_API_URL: process.env.NEXT_PUBLIC_TURN_API_URL,
    NEXT_PUBLIC_METERED_TURN_API_URL: process.env.NEXT_PUBLIC_METERED_TURN_API_URL,
  };
}

export function buildStaticIceServers(
  override?: TurnConfig,
  env: Record<string, string | undefined> = getEnvTurnDefaults()
): RTCIceServer[] {
  const servers: RTCIceServer[] = [...DEFAULT_STUN_SERVERS];
  servers.push(...parseEnvIceServers(env.NEXT_PUBLIC_ICE_SERVERS));

  const rawTurnUrl = override?.turnUrl?.trim() || env.NEXT_PUBLIC_TURN_URL?.trim();
  const username = override?.username?.trim() || env.NEXT_PUBLIC_TURN_USERNAME?.trim();
  const credential = override?.credential?.trim() || env.NEXT_PUBLIC_TURN_CREDENTIAL?.trim();

  if (rawTurnUrl) {
    const urls = rawTurnUrl
      .split(',')
      .map((u) => u.trim())
      .filter(Boolean);
    if (urls.length > 0) {
      const turnEntry: RTCIceServer = { urls: urls.length === 1 ? urls[0]! : urls };
      if (username) turnEntry.username = username;
      if (credential) turnEntry.credential = credential;
      servers.push(turnEntry);
    }
  }

  return servers;
}

export function hasTurnConfigured(
  override?: TurnConfig,
  env: Record<string, string | undefined> = getEnvTurnDefaults()
): boolean {
  const apiUrl =
    override?.turnApiUrl?.trim() ||
    env.NEXT_PUBLIC_TURN_API_URL?.trim() ||
    env.NEXT_PUBLIC_METERED_TURN_API_URL?.trim();
  if (apiUrl) return true;

  const staticServers = buildStaticIceServers(override, env);
  return staticServers.some((s) => {
    const list = Array.isArray(s.urls) ? s.urls : [s.urls];
    return list.some((u) => /^turns?:/i.test(String(u)));
  });
}

export async function resolveIceServers(
  override?: TurnConfig,
  env: Record<string, string | undefined> = getEnvTurnDefaults()
): Promise<RTCIceServer[]> {
  const baseServers = buildStaticIceServers(override, env);
  const apiUrl =
    override?.turnApiUrl?.trim() ||
    env.NEXT_PUBLIC_TURN_API_URL?.trim() ||
    env.NEXT_PUBLIC_METERED_TURN_API_URL?.trim();

  if (!apiUrl || typeof fetch !== 'function') {
    return baseServers;
  }

  const now = Date.now();
  if (
    cachedTurnApiServers &&
    cachedTurnApiServers.url === apiUrl &&
    now - cachedTurnApiServers.fetchedAt < 5 * 60 * 1000
  ) {
    return [...baseServers, ...cachedTurnApiServers.servers];
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(apiUrl, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const data = (await res.json()) as unknown;
      if (Array.isArray(data)) {
        const fetched = data.filter(
          (entry): entry is RTCIceServer =>
            Boolean(entry && typeof entry === 'object' && 'urls' in entry)
        );
        cachedTurnApiServers = { url: apiUrl, servers: fetched, fetchedAt: now };
        return [...baseServers, ...fetched];
      }
    }
  } catch {
    // Fall back to static ICE servers if TURN API is temporarily unreachable
  }

  return baseServers;
}

export function normalizeOnlineRoomCode(raw: string): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}

function generateClientRoomCode(): string {
  return String(100000 + Math.floor(Math.random() * 900000));
}

function roomCodeToPeerId(roomCode: string): string {
  const normalized = normalizeOnlineRoomCode(roomCode).toLowerCase();
  return `${PEER_ID_PREFIX}${normalized}`;
}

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

class HybridOnlineTransport implements OnlineMultiplayerTransport {
  // WebSocket state
  private ws: WebSocket | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private connectPromise: Promise<void> | null = null;
  private pendingJoin: {
    resolve: (room: OnlineRoomInfo) => void;
    reject: (err: Error) => void;
    timer: ReturnType<typeof setTimeout>;
  } | null = null;

  // PeerJS P2P state
  private peer: Peer | null = null;
  private hostConn: DataConnection | null = null;
  private guestConns = new Map<string, DataConnection>();
  private connToPlayerId = new Map<DataConnection, string>();

  // Supabase Realtime state
  private supabaseClient: SupabaseClient | null = null;
  private supabaseClientSig = '';
  private supabaseChannel: RealtimeChannel | null = null;
  private pendingLeaveTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private resumeInFlight: Promise<void> | null = null;

  // Shared state
  private modeOverride: OnlineTransportMode | null = null;
  private turnConfigOverride: TurnConfig | null = null;
  private supabaseConfigOverride: SupabaseConfig | null = null;
  private status: OnlineConnectionStatus = 'disconnected';
  private lastError: string | null = null;
  private currentRoom: OnlineRoomInfo | null = null;
  private localPlayerId: string | null = null;
  private customServerUrl: string | null = null;

  private eventListeners = new Set<(event: OnlineEvent) => void>();
  private legacyListeners = new Set<(state: GameState | OnlineRoomInfo) => void>();

  get isConfigured(): boolean {
    return true;
  }

  getTransportMode(): OnlineTransportMode {
    if (this.modeOverride) return this.modeOverride;
    if (typeof window !== 'undefined') {
      const saved = window.sessionStorage.getItem(TRANSPORT_MODE_KEY);
      if (saved === 'supabase' || saved === 'ws' || saved === 'p2p') {
        this.modeOverride = saved;
        return saved;
      }
    }
    if (this.hasSupabaseConfigured()) return 'supabase';
    if (process.env.NEXT_PUBLIC_SIGNALING_URL) return 'ws';
    return 'p2p';
  }

  async setTransportMode(mode: OnlineTransportMode): Promise<void> {
    if (mode === this.getTransportMode()) return;
    await this.leaveRoom();
    await this.disconnect();
    this.modeOverride = mode;
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(TRANSPORT_MODE_KEY, mode);
    }
    this.setStatus('disconnected', null);
  }

  getSupabaseConfig(): SupabaseConfig {
    if (this.supabaseConfigOverride) return this.supabaseConfigOverride;
    if (typeof window !== 'undefined') {
      const raw = window.localStorage.getItem(SUPABASE_CONFIG_KEY);
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as SupabaseConfig;
          if (parsed && typeof parsed === 'object') {
            this.supabaseConfigOverride = parsed;
            return parsed;
          }
        } catch {
          // ignore
        }
      }
    }
    return {};
  }

  setSupabaseConfig(config: SupabaseConfig): void {
    const cleaned: SupabaseConfig = {
      url: config.url?.trim() || undefined,
      anonKey: config.anonKey?.trim() || undefined,
    };
    this.supabaseConfigOverride = cleaned;
    this.supabaseClient = null;
    this.supabaseClientSig = '';
    if (typeof window !== 'undefined') {
      if (!cleaned.url && !cleaned.anonKey) {
        window.localStorage.removeItem(SUPABASE_CONFIG_KEY);
      } else {
        window.localStorage.setItem(SUPABASE_CONFIG_KEY, JSON.stringify(cleaned));
      }
    }
  }

  hasSupabaseConfigured(): boolean {
    return isSupabaseConfigured(this.getSupabaseConfig());
  }

  getTurnConfig(): TurnConfig {
    if (this.turnConfigOverride) return this.turnConfigOverride;
    if (typeof window !== 'undefined') {
      const raw = window.localStorage.getItem(TURN_CONFIG_KEY);
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as TurnConfig;
          if (parsed && typeof parsed === 'object') {
            this.turnConfigOverride = parsed;
            return parsed;
          }
        } catch {
          // ignore
        }
      }
    }
    return {};
  }

  setTurnConfig(config: TurnConfig): void {
    const cleaned: TurnConfig = {
      turnApiUrl: config.turnApiUrl?.trim() || undefined,
      turnUrl: config.turnUrl?.trim() || undefined,
      username: config.username?.trim() || undefined,
      credential: config.credential?.trim() || undefined,
    };
    this.turnConfigOverride = cleaned;
    cachedTurnApiServers = null;
    if (typeof window !== 'undefined') {
      if (
        !cleaned.turnApiUrl &&
        !cleaned.turnUrl &&
        !cleaned.username &&
        !cleaned.credential
      ) {
        window.localStorage.removeItem(TURN_CONFIG_KEY);
      } else {
        window.localStorage.setItem(TURN_CONFIG_KEY, JSON.stringify(cleaned));
      }
    }
  }

  hasTurnRelay(): boolean {
    return hasTurnConfigured(this.getTurnConfig());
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

  private destroyPeer() {
    for (const conn of this.guestConns.values()) {
      try {
        conn.close();
      } catch {
        // ignore
      }
    }
    this.guestConns.clear();
    this.connToPlayerId.clear();
    if (this.hostConn) {
      try {
        this.hostConn.close();
      } catch {
        // ignore
      }
      this.hostConn = null;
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

  private sendWsRaw(payload: Record<string, unknown>) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      throw new Error('Not connected to the WebSocket server.');
    }
    this.ws.send(JSON.stringify(payload));
  }

  private broadcastP2P(payload: Record<string, unknown>, excludePlayerId?: string) {
    for (const [playerId, conn] of this.guestConns.entries()) {
      if (excludePlayerId && playerId === excludePlayerId) continue;
      if (conn.open) {
        try {
          conn.send(payload);
        } catch {
          // ignore send errors on closing channels
        }
      }
    }
  }

  private clearPendingLeaveTimer(playerId: string) {
    const timer = this.pendingLeaveTimers.get(playerId);
    if (timer) {
      clearTimeout(timer);
      this.pendingLeaveTimers.delete(playerId);
    }
  }

  private clearAllLeaveTimers() {
    for (const timer of this.pendingLeaveTimers.values()) {
      clearTimeout(timer);
    }
    this.pendingLeaveTimers.clear();
  }

  private async destroySupabaseChannel() {
    this.clearAllLeaveTimers();
    if (this.supabaseChannel && this.supabaseClient) {
      try {
        await this.supabaseChannel.untrack();
      } catch {
        // ignore
      }
      try {
        await this.supabaseClient.removeChannel(this.supabaseChannel);
      } catch {
        // ignore
      }
    }
    this.supabaseChannel = null;
  }

  private async getSupabaseClient(): Promise<SupabaseClient> {
    const { url, anonKey } = resolveSupabaseConfig(this.getSupabaseConfig());
    if (!url || !anonKey) {
      throw new Error(
        'Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local or Connection Settings.'
      );
    }
    const sig = `${url}|${anonKey}`;
    if (this.supabaseClient && this.supabaseClientSig === sig) {
      return this.supabaseClient;
    }
    const { createClient } = await import('@supabase/supabase-js');
    this.supabaseClient = createClient(url, anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
      realtime: {
        params: {
          eventsPerSecond: 20,
        },
      },
    });
    this.supabaseClientSig = sig;
    return this.supabaseClient;
  }

  private sendSupabaseBroadcast(payload: Record<string, unknown>) {
    if (!this.supabaseChannel) return;
    void this.supabaseChannel.send({
      type: 'broadcast',
      event: 'pk_msg',
      payload,
    });
  }

  private broadcastHostRoom(payload: Record<string, unknown>, excludePlayerId?: string) {
    if (this.getTransportMode() === 'supabase') {
      this.sendSupabaseBroadcast(payload);
      return;
    }
    this.broadcastP2P(payload, excludePlayerId);
  }

  private handleHostPlayerExit(playerId: string, forceRemove: boolean) {
    const room = this.currentRoom;
    if (!room) return;
    this.clearPendingLeaveTimer(playerId);

    if (forceRemove) {
      room.players = room.players.filter((p) => p.id !== playerId);
      this.broadcastHostRoom({ type: 'room_updated', room });
      this.emit({ type: 'room_updated', room: { ...room, players: [...room.players] } });
      return;
    }

    const player = room.players.find((p) => p.id === playerId);
    if (!player) return;

    if (room.status === 'waiting') {
      // Grace period so switching to WhatsApp/minimizing doesn't kick a player immediately
      player.connected = false;
      const timer = setTimeout(() => {
        this.pendingLeaveTimers.delete(playerId);
        const current = this.currentRoom;
        if (!current || current.status !== 'waiting') return;
        const target = current.players.find((p) => p.id === playerId);
        if (target && !target.connected) {
          current.players = current.players.filter((p) => p.id !== playerId);
          this.broadcastHostRoom({ type: 'room_updated', room: current });
          this.emit({ type: 'room_updated', room: { ...current, players: [...current.players] } });
        }
      }, 15000);
      this.pendingLeaveTimers.set(playerId, timer);
      return;
    }

    player.connected = false;
    this.broadcastHostRoom({ type: 'room_updated', room });
    this.emit({ type: 'room_updated', room: { ...room, players: [...room.players] } });
  }

  private handleHostSupabaseMessage(raw: Record<string, unknown>) {
    const room = this.currentRoom;
    if (!room || !this.isHost()) return;
    const senderId = String(raw.fromPlayerId || raw.playerId || '');
    if (!senderId || senderId === this.getLocalPlayerId()) return;

    this.clearPendingLeaveTimer(senderId);

    if (raw.type === 'hello_join') {
      const guestName = String(raw.name || 'Player').trim().slice(0, 24) || 'Player';
      const guestAvatar = String(raw.avatar || 'avatar-2');
      const existing = room.players.find((p) => p.id === senderId);

      if (!existing && room.status !== 'waiting') {
        this.sendSupabaseBroadcast({
          type: 'error',
          targetPlayerId: senderId,
          message: 'This match is already in progress.',
        });
        return;
      }
      if (!existing && room.players.length >= MAX_ROOM_PLAYERS) {
        this.sendSupabaseBroadcast({
          type: 'error',
          targetPlayerId: senderId,
          message: 'Room is full (maximum 8 players).',
        });
        return;
      }

      if (existing) {
        existing.name = guestName;
        existing.avatar = guestAvatar;
        existing.connected = true;
      } else {
        const duplicateName = room.players.some(
          (p) => p.name.trim().toLowerCase() === guestName.toLowerCase()
        );
        const uniqueName = duplicateName
          ? `${guestName.slice(0, 20)} (${room.players.length + 1})`
          : guestName;
        room.players.push({
          id: senderId,
          profileId: null,
          name: uniqueName,
          avatar: guestAvatar,
          playerType: 'human',
          totalScore: 0,
          ready: false,
          connected: true,
        });
      }

      this.sendSupabaseBroadcast({
        type: 'room_joined',
        targetPlayerId: senderId,
        playerId: senderId,
        room,
      });
      this.sendSupabaseBroadcast({ type: 'room_updated', room });
      this.emit({ type: 'room_updated', room: { ...room, players: [...room.players] } });

      if (room.status === 'in_progress') {
        this.emit({ type: 'sync_requested', playerId: senderId });
      }
      return;
    }

    if (raw.type === 'set_ready') {
      const player = room.players.find((p) => p.id === senderId);
      if (!player) return;
      player.ready = Boolean(raw.ready);
      this.sendSupabaseBroadcast({ type: 'room_updated', room });
      this.emit({ type: 'room_updated', room: { ...room, players: [...room.players] } });
      return;
    }

    if (raw.type === 'player_action') {
      this.emit({
        type: 'player_action',
        fromPlayerId: senderId,
        action: raw.action as OnlinePlayerAction,
      });
      return;
    }

    if (raw.type === 'leave_room') {
      this.handleHostPlayerExit(senderId, true);
    }
  }

  private subscribeChannel(channel: RealtimeChannel, timeoutMs = 10000): Promise<void> {
    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error('Timed out connecting to Supabase Realtime.'));
        }
      }, timeoutMs);

      channel.subscribe((status, err) => {
        if (settled) return;
        if (status === 'SUBSCRIBED') {
          settled = true;
          clearTimeout(timer);
          resolve();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          settled = true;
          clearTimeout(timer);
          reject(
            new Error(
              err instanceof Error
                ? err.message
                : `Supabase Realtime channel error (${status}).`
            )
          );
        }
      });
    });
  }

  private async createSupabaseRoom(
    hostName: string,
    hostAvatar: string,
    config?: Partial<OnlineRoomConfig>
  ): Promise<OnlineRoomInfo> {
    await this.destroySupabaseChannel();
    this.setStatus('connecting', null);

    try {
      const client = await this.getSupabaseClient();
      const hostPlayerId = this.getLocalPlayerId();
      const cleanName = hostName.trim() || 'Host';

      for (let attempt = 0; attempt < 5; attempt += 1) {
        const roomCode = generateClientRoomCode();
        const channel = client.channel(`pk-room-${roomCode}`, {
          config: {
            broadcast: { self: false, ack: false },
            presence: { key: hostPlayerId },
          },
        });

        channel.on('broadcast', { event: 'pk_msg' }, ({ payload }) => {
          if (payload && typeof payload === 'object') {
            this.handleHostSupabaseMessage(payload as Record<string, unknown>);
          }
        });

        channel.on('presence', { event: 'join' }, ({ key }) => {
          if (key && key !== hostPlayerId) {
            this.clearPendingLeaveTimer(key);
            const existing = this.currentRoom?.players.find((p) => p.id === key);
            if (existing && !existing.connected) {
              existing.connected = true;
              if (this.currentRoom) {
                this.broadcastHostRoom({ type: 'room_updated', room: this.currentRoom });
                this.emit({
                  type: 'room_updated',
                  room: { ...this.currentRoom, players: [...this.currentRoom.players] },
                });
              }
            }
          }
        });

        channel.on('presence', { event: 'leave' }, ({ key }) => {
          if (key && key !== hostPlayerId) {
            this.handleHostPlayerExit(key, false);
          }
        });

        await this.subscribeChannel(channel);
        const presenceState = channel.presenceState<Record<string, unknown>>();
        const existingHost = Object.values(presenceState).some((entries) =>
          entries.some((entry) => entry?.isHost === true)
        );
        if (existingHost) {
          await client.removeChannel(channel);
          continue;
        }

        const newRoom: OnlineRoomInfo = {
          roomCode,
          hostPlayerId,
          players: [
            {
              id: hostPlayerId,
              profileId: null,
              name: cleanName,
              avatar: hostAvatar || 'avatar-1',
              playerType: 'human',
              totalScore: 0,
              ready: true,
              connected: true,
            },
          ],
          config: {
            totalRounds: config?.totalRounds ?? 8,
            botCount: config?.botCount ?? 0,
            guessingTimerSeconds: config?.guessingTimerSeconds ?? null,
            activeCharacterIds: config?.activeCharacterIds ?? ['king', 'police', 'thief'],
          },
          status: 'waiting',
        };

        this.supabaseChannel = channel;
        this.currentRoom = newRoom;
        await channel.track({
          playerId: hostPlayerId,
          name: cleanName,
          avatar: hostAvatar || 'avatar-1',
          isHost: true,
        });

        this.saveRoomSession(roomCode, cleanName, hostAvatar);
        this.setStatus('connected', null);
        this.emit({ type: 'room_updated', room: newRoom });
        return newRoom;
      }

      throw new Error('Unable to reserve a unique room code. Please try again.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to create Supabase room.';
      this.setStatus('error', msg);
      throw new Error(msg);
    }
  }

  private async joinSupabaseRoom(
    roomCode: string,
    playerName: string,
    avatar: string
  ): Promise<OnlineRoomInfo> {
    const cleanCode = normalizeOnlineRoomCode(roomCode);
    if (!cleanCode || cleanCode.length < 4) {
      throw new Error('Please enter a valid 4–6 digit room code (e.g. 482915).');
    }

    await this.destroySupabaseChannel();
    this.setStatus('connecting', null);

    try {
      const client = await this.getSupabaseClient();
      const localId = this.getLocalPlayerId();
      const cleanName = playerName.trim() || 'Player';
      this.saveRoomSession(cleanCode, cleanName, avatar);

      const channel = client.channel(`pk-room-${cleanCode}`, {
        config: {
          broadcast: { self: false, ack: false },
          presence: { key: localId },
        },
      });

      let settled = false;
      let retryTimer: ReturnType<typeof setTimeout> | null = null;
      let joinTimer: ReturnType<typeof setTimeout> | null = null;

      const joinedPromise = new Promise<OnlineRoomInfo>((resolve, reject) => {
        const fail = (message: string) => {
          if (settled) return;
          settled = true;
          if (retryTimer) clearTimeout(retryTimer);
          if (joinTimer) clearTimeout(joinTimer);
          void this.destroySupabaseChannel();
          this.setStatus('error', message);
          reject(new Error(message));
        };

        joinTimer = setTimeout(() => {
          fail(`Room ${cleanCode} was not found or the Host is offline.`);
        }, 9000);

        channel.on('broadcast', { event: 'pk_msg' }, ({ payload }) => {
          if (!payload || typeof payload !== 'object') return;
          const msg = payload as Record<string, unknown>;
          if (msg.targetPlayerId && String(msg.targetPlayerId) !== localId) {
            return;
          }

          if (msg.type === 'room_joined' && !settled) {
            settled = true;
            if (retryTimer) clearTimeout(retryTimer);
            if (joinTimer) clearTimeout(joinTimer);
            const joinedRoom = msg.room as OnlineRoomInfo;
            this.currentRoom = joinedRoom;
            this.saveRoomSession(joinedRoom.roomCode, cleanName, avatar);
            this.setStatus('connected', null);
            this.emit({ type: 'room_updated', room: joinedRoom });
            resolve(joinedRoom);
            return;
          }

          if (msg.type === 'error' && !settled) {
            fail(String(msg.message || 'Unable to join room.'));
            return;
          }

          this.handleProtocolMessage(msg);
        });

        channel.on('presence', { event: 'leave' }, () => {
          // Do not fail immediately on transient mobile backgrounding; resumeConnection handles recovery
        });
      });

      this.supabaseChannel = channel;
      await this.subscribeChannel(channel);
      await channel.track({
        playerId: localId,
        name: cleanName,
        avatar: avatar || 'avatar-2',
        isHost: false,
      });

      const helloPayload = {
        type: 'hello_join',
        fromPlayerId: localId,
        playerId: localId,
        name: cleanName,
        avatar: avatar || 'avatar-2',
      };
      this.sendSupabaseBroadcast(helloPayload);
      retryTimer = setTimeout(() => {
        if (!settled) {
          this.sendSupabaseBroadcast(helloPayload);
        }
      }, 2000);

      return await joinedPromise;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to join Supabase room.';
      this.setStatus('error', msg);
      throw new Error(msg);
    }
  }

  async connect(serverUrlOverride?: string): Promise<void> {
    if (serverUrlOverride !== undefined) {
      if (serverUrlOverride.trim() !== this.getServerUrl()) {
        await this.disconnect();
      }
      this.setServerUrl(serverUrlOverride);
    }

    const mode = this.getTransportMode();
    if (mode === 'supabase') {
      if (this.supabaseChannel) {
        this.setStatus('connected', null);
      } else if (!this.hasSupabaseConfigured()) {
        this.setStatus(
          'error',
          'Supabase URL and Anon Key are required. Open Connection Settings to configure them.'
        );
      } else {
        this.setStatus('disconnected', null);
      }
      return;
    }

    if (mode === 'p2p') {
      // PeerJS connects per-room on createRoom / joinRoom
      if (this.peer && !this.peer.destroyed && this.peer.open) {
        this.setStatus('connected', null);
      } else {
        this.setStatus('disconnected', null);
      }
      return;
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
          const msg = `Could not reach WebSocket server at ${url}. Switch to Direct P2P or verify the server URL.`;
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
        this.handleWsIncoming(String(evt.data));
      };

      socket.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timeout);
          const msg = `Connection failed to ${url}. Switch to Direct P2P (no server needed) or start the signaling server.`;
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

  private handleWsIncoming(raw: string) {
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    this.handleProtocolMessage(msg);
  }

  private handleProtocolMessage(msg: Record<string, unknown>) {
    switch (msg.type) {
      case 'pong':
        return;

      case 'room_joined': {
        const room = msg.room as OnlineRoomInfo;
        this.currentRoom = room;
        this.saveRoomSession(room.roomCode);
        this.setStatus('connected', null);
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
          reject(new Error('Timed out waiting for room response.'));
        }
      }, 10000);
      this.pendingJoin = { resolve, reject, timer };
    });
  }

  private attachHostPeerConnection(conn: DataConnection) {
    conn.on('data', (raw) => {
      if (!raw || typeof raw !== 'object') return;
      const msg = raw as Record<string, unknown>;
      const room = this.currentRoom;
      if (!room) return;

      if (msg.type === 'hello_join') {
        const guestId = String(msg.playerId || generateId('p'));
        const guestName = String(msg.name || 'Player').trim().slice(0, 24) || 'Player';
        const guestAvatar = String(msg.avatar || 'avatar-2');

        const existing = room.players.find((p) => p.id === guestId);
        if (!existing && room.status !== 'waiting') {
          conn.send({ type: 'error', message: 'This match is already in progress.' });
          setTimeout(() => conn.close(), 200);
          return;
        }
        if (!existing && room.players.length >= MAX_ROOM_PLAYERS) {
          conn.send({ type: 'error', message: 'Room is full (maximum 8 players).' });
          setTimeout(() => conn.close(), 200);
          return;
        }

        if (existing) {
          existing.name = guestName;
          existing.avatar = guestAvatar;
          existing.connected = true;
        } else {
          const duplicateName = room.players.some(
            (p) => p.name.trim().toLowerCase() === guestName.toLowerCase()
          );
          const uniqueName = duplicateName
            ? `${guestName.slice(0, 20)} (${room.players.length + 1})`
            : guestName;
          room.players.push({
            id: guestId,
            profileId: null,
            name: uniqueName,
            avatar: guestAvatar,
            playerType: 'human',
            totalScore: 0,
            ready: false,
            connected: true,
          });
        }

        this.guestConns.set(guestId, conn);
        this.connToPlayerId.set(conn, guestId);

        conn.send({ type: 'room_joined', playerId: guestId, room });
        this.broadcastP2P({ type: 'room_updated', room }, guestId);
        this.emit({ type: 'room_updated', room: { ...room, players: [...room.players] } });

        if (room.status === 'in_progress') {
          this.emit({ type: 'sync_requested', playerId: guestId });
        }
        return;
      }

      const senderId = this.connToPlayerId.get(conn);
      if (!senderId) return;

      if (msg.type === 'set_ready') {
        const player = room.players.find((p) => p.id === senderId);
        if (!player) return;
        player.ready = Boolean(msg.ready);
        this.broadcastP2P({ type: 'room_updated', room });
        this.emit({ type: 'room_updated', room: { ...room, players: [...room.players] } });
        return;
      }

      if (msg.type === 'player_action') {
        this.emit({
          type: 'player_action',
          fromPlayerId: senderId,
          action: msg.action as OnlinePlayerAction,
        });
        return;
      }

      if (msg.type === 'leave_room') {
        this.removeOrDisconnectGuest(conn, true);
      }
    });

    const handleDisconnect = () => {
      this.removeOrDisconnectGuest(conn, false);
    };
    conn.on('close', handleDisconnect);
    conn.on('error', handleDisconnect);
  }

  private removeOrDisconnectGuest(conn: DataConnection, forceRemove: boolean) {
    const guestId = this.connToPlayerId.get(conn);
    if (!guestId) return;
    this.connToPlayerId.delete(conn);
    if (this.guestConns.get(guestId) === conn) {
      this.guestConns.delete(guestId);
    }

    const room = this.currentRoom;
    if (!room) return;

    if (forceRemove || room.status === 'waiting') {
      room.players = room.players.filter((p) => p.id !== guestId);
    } else {
      const player = room.players.find((p) => p.id === guestId);
      if (player) player.connected = false;
    }

    this.broadcastP2P({ type: 'room_updated', room });
    this.emit({ type: 'room_updated', room: { ...room, players: [...room.players] } });
  }

  private async createP2PRoom(
    hostName: string,
    hostAvatar: string,
    config?: Partial<OnlineRoomConfig>
  ): Promise<OnlineRoomInfo> {
    this.destroyPeer();
    this.setStatus('connecting', null);

    const [{ Peer: PeerCtor }, iceServers] = await Promise.all([
      import('peerjs'),
      resolveIceServers(this.getTurnConfig()),
    ]);
    const hostPlayerId = this.getLocalPlayerId();
    const cleanName = hostName.trim() || 'Host';

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const roomCode = generateClientRoomCode();
      const peerId = roomCodeToPeerId(roomCode);

      try {
        const room = await new Promise<OnlineRoomInfo>((resolve, reject) => {
          const peer = new PeerCtor(peerId, {
            pingInterval: 10000,
            config: {
              iceServers,
              iceCandidatePoolSize: 4,
            },
          });

          let settled = false;
          const timeout = setTimeout(() => {
            if (!settled) {
              settled = true;
              try {
                peer.destroy();
              } catch {
                // ignore
              }
              reject(new Error('Timed out connecting to PeerJS WebRTC signaling.'));
            }
          }, 12000);

          peer.on('open', () => {
            if (settled) return;
            settled = true;
            clearTimeout(timeout);
            this.peer = peer;

            const newRoom: OnlineRoomInfo = {
              roomCode,
              hostPlayerId,
              players: [
                {
                  id: hostPlayerId,
                  profileId: null,
                  name: cleanName,
                  avatar: hostAvatar || 'avatar-1',
                  playerType: 'human',
                  totalScore: 0,
                  ready: true,
                  connected: true,
                },
              ],
              config: {
                totalRounds: config?.totalRounds ?? 8,
                botCount: config?.botCount ?? 0,
                guessingTimerSeconds: config?.guessingTimerSeconds ?? null,
                activeCharacterIds: config?.activeCharacterIds ?? ['king', 'police', 'thief'],
              },
              status: 'waiting',
            };

            this.currentRoom = newRoom;
            this.saveRoomSession(roomCode, cleanName, hostAvatar);
            this.setStatus('connected', null);

            peer.on('connection', (conn) => this.attachHostPeerConnection(conn));
            peer.on('disconnected', () => {
              if (this.peer === peer && !peer.destroyed) {
                try {
                  peer.reconnect();
                } catch {
                  // ignore
                }
              }
            });

            this.emit({ type: 'room_updated', room: newRoom });
            resolve(newRoom);
          });

          peer.on('error', (err) => {
            if (!settled) {
              settled = true;
              clearTimeout(timeout);
              try {
                peer.destroy();
              } catch {
                // ignore
              }
              const errType = (err as { type?: string }).type;
              if (errType === 'unavailable-id') {
                reject(new Error('UNAVAILABLE_ID'));
              } else {
                reject(
                  new Error(
                    err instanceof Error
                      ? err.message
                      : 'Unable to initialize PeerJS WebRTC signaling.'
                  )
                );
              }
            } else {
              this.emit({
                type: 'error',
                message: err instanceof Error ? err.message : 'WebRTC connection warning.',
              });
            }
          });
        });

        return room;
      } catch (err) {
        if (err instanceof Error && err.message === 'UNAVAILABLE_ID') {
          continue;
        }
        const msg = err instanceof Error ? err.message : 'Failed to create WebRTC room.';
        this.setStatus('error', msg);
        throw err;
      }
    }

    const fallbackErr = 'Unable to reserve a unique room code. Please try again.';
    this.setStatus('error', fallbackErr);
    throw new Error(fallbackErr);
  }

  private async joinP2PRoom(
    roomCode: string,
    playerName: string,
    avatar: string
  ): Promise<OnlineRoomInfo> {
    const cleanCode = normalizeOnlineRoomCode(roomCode);
    if (!cleanCode || cleanCode.length < 4) {
      throw new Error('Please enter a valid 4–6 digit room code (e.g. 482915).');
    }

    this.destroyPeer();
    this.setStatus('connecting', null);

    const [{ Peer: PeerCtor }, iceServers] = await Promise.all([
      import('peerjs'),
      resolveIceServers(this.getTurnConfig()),
    ]);
    const hasTurn = hasTurnConfigured(this.getTurnConfig());
    const localId = this.getLocalPlayerId();
    const cleanName = playerName.trim() || 'Player';
    const hostPeerId = roomCodeToPeerId(cleanCode);
    this.saveRoomSession(cleanCode, cleanName, avatar);

    return new Promise<OnlineRoomInfo>((resolve, reject) => {
      const peer = new PeerCtor({
        pingInterval: 10000,
        config: {
          iceServers,
          iceCandidatePoolSize: 4,
        },
      });

      let settled = false;
      const fail = (message: string) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        this.destroyPeer();
        this.setStatus('error', message);
        reject(new Error(message));
      };

      const timeout = setTimeout(() => {
        fail(
          hasTurn
            ? `Could not reach Room ${cleanCode}. Verify the code and ensure the Host keeps the room open.`
            : `Could not reach Room ${cleanCode}. Playing across mobile data or different networks requires a TURN relay in Connection Settings.`
        );
      }, 15000);

      peer.on('open', () => {
        this.peer = peer;
        const conn = peer.connect(hostPeerId, { reliable: true });
        this.hostConn = conn;

        conn.on('open', () => {
          conn.send({
            type: 'hello_join',
            playerId: localId,
            name: cleanName,
            avatar: avatar || 'avatar-2',
          });
        });

        conn.on('data', (raw) => {
          if (!raw || typeof raw !== 'object') return;
          const msg = raw as Record<string, unknown>;
          if (msg.type === 'room_joined' && !settled) {
            settled = true;
            clearTimeout(timeout);
            const joinedRoom = msg.room as OnlineRoomInfo;
            this.currentRoom = joinedRoom;
            this.saveRoomSession(joinedRoom.roomCode, cleanName, avatar);
            this.setStatus('connected', null);
            this.emit({ type: 'room_updated', room: joinedRoom });
            resolve(joinedRoom);
            return;
          }
          if (msg.type === 'error' && !settled) {
            fail(String(msg.message || 'Unable to join room.'));
            return;
          }
          this.handleProtocolMessage(msg);
        });

        conn.on('close', () => {
          if (!settled) {
            fail('Host closed the connection.');
            return;
          }
          if (this.hostConn === conn) {
            this.hostConn = null;
            this.setStatus('disconnected', 'Disconnected from Room Host.');
          }
        });

        conn.on('error', (err) => {
          if (!settled) {
            fail(err instanceof Error ? err.message : 'WebRTC connection error.');
          }
        });
      });

      peer.on('error', (err) => {
        const errType = (err as { type?: string }).type;
        if (errType === 'peer-unavailable') {
          fail(`Room ${cleanCode} was not found or the Host is offline.`);
        } else if (!settled) {
          fail(err instanceof Error ? err.message : 'Unable to connect to PeerJS signaling.');
        }
      });
    });
  }

  private async attachExistingHostSupabaseChannel(existingRoom: OnlineRoomInfo): Promise<void> {
    await this.destroySupabaseChannel();
    const client = await this.getSupabaseClient();
    const hostPlayerId = this.getLocalPlayerId();
    const hostPlayer = existingRoom.players.find((p) => p.id === hostPlayerId);

    const channel = client.channel(`pk-room-${existingRoom.roomCode}`, {
      config: {
        broadcast: { self: false, ack: false },
        presence: { key: hostPlayerId },
      },
    });

    channel.on('broadcast', { event: 'pk_msg' }, ({ payload }) => {
      if (payload && typeof payload === 'object') {
        this.handleHostSupabaseMessage(payload as Record<string, unknown>);
      }
    });

    channel.on('presence', { event: 'join' }, ({ key }) => {
      if (key && key !== hostPlayerId) {
        this.clearPendingLeaveTimer(key);
        const existing = this.currentRoom?.players.find((p) => p.id === key);
        if (existing && !existing.connected) {
          existing.connected = true;
          if (this.currentRoom) {
            this.broadcastHostRoom({ type: 'room_updated', room: this.currentRoom });
            this.emit({
              type: 'room_updated',
              room: { ...this.currentRoom, players: [...this.currentRoom.players] },
            });
          }
        }
      }
    });

    channel.on('presence', { event: 'leave' }, ({ key }) => {
      if (key && key !== hostPlayerId) {
        this.handleHostPlayerExit(key, false);
      }
    });

    await this.subscribeChannel(channel);
    this.supabaseChannel = channel;
    await channel.track({
      playerId: hostPlayerId,
      name: hostPlayer?.name || 'Host',
      avatar: hostPlayer?.avatar || 'avatar-1',
      isHost: true,
    });
    this.setStatus('connected', null);
    this.sendSupabaseBroadcast({ type: 'room_updated', room: existingRoom });
    if (existingRoom.status === 'in_progress') {
      for (const p of existingRoom.players) {
        if (p.id !== hostPlayerId) {
          this.emit({ type: 'sync_requested', playerId: p.id });
        }
      }
    }
  }

  async resumeConnection(): Promise<void> {
    if (!this.currentRoom) return;
    if (this.resumeInFlight) return this.resumeInFlight;

    this.resumeInFlight = (async () => {
      const room = this.currentRoom;
      if (!room) return;
      const mode = this.getTransportMode();
      const localId = this.getLocalPlayerId();
      const me = room.players.find((p) => p.id === localId);

      try {
        if (mode === 'supabase') {
          const state = (this.supabaseChannel as unknown as { state?: string } | null)?.state;
          if (state === 'joined') {
            if (!this.isHost()) {
              this.sendSupabaseBroadcast({
                type: 'hello_join',
                fromPlayerId: localId,
                playerId: localId,
                name: me?.name || 'Player',
                avatar: me?.avatar || 'avatar-2',
              });
            }
            return;
          }

          if (this.isHost()) {
            await this.attachExistingHostSupabaseChannel(room);
          } else {
            await this.joinSupabaseRoom(
              room.roomCode,
              me?.name || 'Player',
              me?.avatar || 'avatar-2'
            );
          }
          return;
        }

        if (mode === 'p2p') {
          if (this.isHost()) {
            if (this.peer && !this.peer.destroyed && this.peer.disconnected) {
              this.peer.reconnect();
            }
          } else if (!this.hostConn || !this.hostConn.open) {
            await this.joinP2PRoom(
              room.roomCode,
              me?.name || 'Player',
              me?.avatar || 'avatar-2'
            );
          }
        }
      } catch {
        // Silent recovery attempt; user can retry if network is still offline
      } finally {
        this.resumeInFlight = null;
      }
    })();

    return this.resumeInFlight;
  }

  async createRoom(
    hostName: string,
    hostAvatar: string,
    config?: Partial<OnlineRoomConfig>
  ): Promise<OnlineRoomInfo> {
    const mode = this.getTransportMode();
    if (mode === 'supabase') {
      return this.createSupabaseRoom(hostName, hostAvatar, config);
    }
    if (mode === 'p2p') {
      return this.createP2PRoom(hostName, hostAvatar, config);
    }
    await this.connect();
    const playerId = this.getLocalPlayerId();
    const cleanName = hostName.trim() || 'Host';
    this.saveRoomSession('pending', cleanName, hostAvatar);
    const pending = this.waitForRoomJoined();
    this.sendWsRaw({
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
    const mode = this.getTransportMode();
    if (mode === 'supabase') {
      return this.joinSupabaseRoom(roomCode, playerName, avatar);
    }
    if (mode === 'p2p') {
      return this.joinP2PRoom(roomCode, playerName, avatar);
    }
    const cleanCode = roomCode.trim().toUpperCase();
    if (!cleanCode) {
      throw new Error('Please enter a room code.');
    }
    await this.connect();
    const playerId = this.getLocalPlayerId();
    const cleanName = playerName.trim() || 'Player';
    this.saveRoomSession(cleanCode, cleanName, avatar);
    const pending = this.waitForRoomJoined();
    this.sendWsRaw({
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
    const mode = this.getTransportMode();
    if (mode === 'supabase') {
      if (this.supabaseChannel) {
        this.sendSupabaseBroadcast({
          type: 'leave_room',
          fromPlayerId: this.getLocalPlayerId(),
        });
      }
      await this.destroySupabaseChannel();
      this.currentRoom = null;
      this.setStatus('disconnected', null);
      this.emit({ type: 'room_updated', room: null });
      return;
    }

    if (mode === 'p2p') {
      if (this.hostConn?.open) {
        try {
          this.hostConn.send({ type: 'leave_room' });
        } catch {
          // ignore
        }
      }
      this.destroyPeer();
      this.currentRoom = null;
      this.setStatus('disconnected', null);
      this.emit({ type: 'room_updated', room: null });
      return;
    }

    if (this.ws?.readyState === WebSocket.OPEN) {
      this.sendWsRaw({ type: 'leave_room' });
    }
    this.currentRoom = null;
    this.emit({ type: 'room_updated', room: null });
  }

  async setReady(ready: boolean): Promise<void> {
    const mode = this.getTransportMode();
    if (mode === 'supabase') {
      const state = (this.supabaseChannel as unknown as { state?: string } | null)?.state;
      if (state !== 'joined') {
        await this.resumeConnection();
      }
      if (!this.supabaseChannel) {
        throw new Error('Not connected to room. Please wait a moment and retry.');
      }
      this.sendSupabaseBroadcast({
        type: 'set_ready',
        fromPlayerId: this.getLocalPlayerId(),
        ready,
      });
      return;
    }
    if (mode === 'p2p') {
      if (!this.hostConn?.open) {
        await this.resumeConnection();
      }
      if (!this.hostConn?.open) {
        throw new Error('Reconnecting to Room Host. Please try again in a second.');
      }
      this.hostConn.send({ type: 'set_ready', ready });
      return;
    }
    this.sendWsRaw({ type: 'set_ready', ready });
  }

  async updateRoomConfig(config: Partial<OnlineRoomConfig>): Promise<void> {
    const mode = this.getTransportMode();
    if (mode === 'supabase' || mode === 'p2p') {
      if (!this.isHost() || !this.currentRoom) return;
      this.currentRoom = {
        ...this.currentRoom,
        config: {
          ...this.currentRoom.config,
          ...config,
        },
      };
      this.broadcastHostRoom({ type: 'room_updated', room: this.currentRoom });
      this.emit({ type: 'room_updated', room: this.currentRoom });
      return;
    }
    this.sendWsRaw({ type: 'update_room_config', config });
  }

  async startGame(): Promise<void> {
    const mode = this.getTransportMode();
    if (mode === 'supabase' || mode === 'p2p') {
      if (!this.isHost() || !this.currentRoom) return;
      this.currentRoom = {
        ...this.currentRoom,
        status: 'in_progress',
      };
      this.broadcastHostRoom({ type: 'room_updated', room: this.currentRoom });
      this.broadcastHostRoom({ type: 'game_started', room: this.currentRoom });
      this.emit({ type: 'room_updated', room: this.currentRoom });
      return;
    }
    this.sendWsRaw({ type: 'start_game' });
  }

  async resetToLobby(): Promise<void> {
    const mode = this.getTransportMode();
    if (mode === 'supabase' || mode === 'p2p') {
      if (!this.isHost() || !this.currentRoom) return;
      this.currentRoom = {
        ...this.currentRoom,
        status: 'waiting',
        players: this.currentRoom.players.map((p) => ({
          ...p,
          ready: p.id === this.currentRoom!.hostPlayerId,
        })),
      };
      this.broadcastHostRoom({ type: 'room_updated', room: this.currentRoom });
      this.emit({ type: 'room_updated', room: this.currentRoom });
      return;
    }
    this.sendWsRaw({ type: 'reset_to_lobby' });
  }

  syncGameState(
    fullState: GameState,
    result?: GameResult | null,
    targetPlayerId?: string
  ): void {
    if (!this.isHost() || !this.currentRoom) return;

    const localId = this.getLocalPlayerId();
    const guests = this.currentRoom.players.filter((p) => p.id !== localId);
    const mode = this.getTransportMode();

    if (mode === 'supabase') {
      if (fullState.currentPhase === 'GAME_COMPLETED') {
        this.currentRoom.status = 'completed';
      }
      for (const guest of guests) {
        if (targetPlayerId && guest.id !== targetPlayerId) continue;
        this.sendSupabaseBroadcast({
          type: 'game_state',
          targetPlayerId: guest.id,
          state: sanitizeGameStateForGuest(fullState, guest.id),
          result: fullState.currentPhase === 'GAME_COMPLETED' ? result ?? null : null,
        });
      }
      return;
    }

    if (mode === 'p2p') {
      if (fullState.currentPhase === 'GAME_COMPLETED') {
        this.currentRoom.status = 'completed';
      }
      for (const guest of guests) {
        if (targetPlayerId && guest.id !== targetPlayerId) continue;
        const conn = this.guestConns.get(guest.id);
        if (conn?.open) {
          conn.send({
            type: 'game_state',
            state: sanitizeGameStateForGuest(fullState, guest.id),
            result: fullState.currentPhase === 'GAME_COMPLETED' ? result ?? null : null,
          });
        }
      }
      return;
    }

    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    for (const guest of guests) {
      if (targetPlayerId && guest.id !== targetPlayerId) continue;
      const sanitized = sanitizeGameStateForGuest(fullState, guest.id);
      this.sendWsRaw({
        type: 'sync_state',
        targetPlayerId: guest.id,
        state: sanitized,
        result: fullState.currentPhase === 'GAME_COMPLETED' ? result ?? null : null,
      });
    }
  }

  async sendAction(action: OnlinePlayerAction): Promise<void> {
    const mode = this.getTransportMode();
    if (mode === 'supabase') {
      const state = (this.supabaseChannel as unknown as { state?: string } | null)?.state;
      if (state !== 'joined') {
        await this.resumeConnection();
      }
      if (!this.supabaseChannel) {
        throw new Error('Not connected to room.');
      }
      this.sendSupabaseBroadcast({
        type: 'player_action',
        fromPlayerId: this.getLocalPlayerId(),
        action,
      });
      return;
    }
    if (mode === 'p2p') {
      if (!this.hostConn?.open) {
        await this.resumeConnection();
      }
      if (!this.hostConn?.open) {
        throw new Error('Reconnecting to Room Host.');
      }
      this.hostConn.send({ type: 'player_action', action });
      return;
    }
    this.sendWsRaw({ type: 'player_action', action });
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
    await this.destroySupabaseChannel();
    this.destroyPeer();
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

export const onlineTransport = new HybridOnlineTransport();
