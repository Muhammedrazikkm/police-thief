'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Globe,
  Link2,
  Lock,
  LogOut,
  Play,
  RefreshCw,
  Server,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  AVATAR_OPTIONS,
  COMPUTER_PERSONALITIES,
  DEFAULT_COMPUTER_NAMES,
} from '@/constants/avatars';
import {
  MAX_PARTICIPANTS,
  MIN_PARTICIPANTS,
  PARTICIPANT_CHARACTER_PRESETS,
  ROUND_QUICK_OPTIONS,
} from '@/constants/characters';
import {
  onlineTransport,
  type OnlineConnectionStatus,
  type OnlineRoomInfo,
  type OnlineTransportMode,
} from '@/services/multiplayer/online-service';
import { useGameStore } from '@/stores/use-game-store';
import { useSettingsStore } from '@/stores/use-settings-store';
import type { GameConfig, Player } from '@/types/game';
import { generateId } from '@/utils/id';
import { PlayerAvatar } from '@/components/game/PlayerAvatar';
import { AppShell } from '@/components/layout/AppShell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

const TIMER_OPTIONS: Array<{ label: string; value: number | null }> = [
  { label: 'No Timer', value: null },
  { label: '15s', value: 15 },
  { label: '30s', value: 30 },
  { label: '45s', value: 45 },
  { label: '60s', value: 60 },
];

export default function OnlineMultiplayerPage() {
  const router = useRouter();
  const startNewGame = useGameStore((s) => s.startNewGame);
  const settings = useSettingsStore((s) => s.settings);

  const [playerName, setPlayerName] = useState('Player');
  const [selectedAvatar, setSelectedAvatar] = useState(AVATAR_OPTIONS[0]!.id);
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [serverUrlInput, setServerUrlInput] = useState('');
  const [supabaseUrlInput, setSupabaseUrlInput] = useState('');
  const [supabaseAnonKeyInput, setSupabaseAnonKeyInput] = useState('');
  const [supabaseActive, setSupabaseActive] = useState(false);
  const [turnApiUrlInput, setTurnApiUrlInput] = useState('');
  const [turnUrlInput, setTurnUrlInput] = useState('');
  const [turnUsernameInput, setTurnUsernameInput] = useState('');
  const [turnCredentialInput, setTurnCredentialInput] = useState('');
  const [turnActive, setTurnActive] = useState(false);
  const [showServerSettings, setShowServerSettings] = useState(false);

  const [transportMode, setTransportMode] = useState<OnlineTransportMode>(() =>
    onlineTransport.getTransportMode()
  );
  const [connStatus, setConnStatus] = useState<OnlineConnectionStatus>(() =>
    onlineTransport.getStatus()
  );
  const [room, setRoom] = useState<OnlineRoomInfo | null>(() =>
    onlineTransport.getCurrentRoom()
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);

  const localPlayerId = useMemo(() => onlineTransport.getLocalPlayerId(), []);
  const isHost = room ? room.hostPlayerId === localPlayerId : false;

  useEffect(() => {
    setServerUrlInput(onlineTransport.getServerUrl());
    const savedSupabase = onlineTransport.getSupabaseConfig();
    setSupabaseUrlInput(savedSupabase.url ?? '');
    setSupabaseAnonKeyInput(savedSupabase.anonKey ?? '');
    setSupabaseActive(onlineTransport.hasSupabaseConfigured());
    const savedTurn = onlineTransport.getTurnConfig();
    setTurnApiUrlInput(savedTurn.turnApiUrl ?? '');
    setTurnUrlInput(savedTurn.turnUrl ?? '');
    setTurnUsernameInput(savedTurn.username ?? '');
    setTurnCredentialInput(savedTurn.credential ?? '');
    setTurnActive(onlineTransport.hasTurnRelay());
    const currentMode = onlineTransport.getTransportMode();
    setTransportMode(currentMode);

    const params = new URLSearchParams(window.location.search);
    const inviteRoom = params.get('room');
    if (inviteRoom) {
      setRoomCodeInput(inviteRoom.toUpperCase());
    }

    const unsub = onlineTransport.subscribeEvents((event) => {
      if (event.type === 'status') {
        setConnStatus(event.status);
        if (event.error) {
          setErrorMsg(event.error);
        }
      } else if (event.type === 'room_updated') {
        setRoom(event.room);
      } else if (event.type === 'game_started') {
        setRoom(event.room);
        router.push('/game');
      } else if (event.type === 'game_state') {
        router.push('/game');
      } else if (event.type === 'error') {
        setErrorMsg(event.message);
      }
    });

    // Only auto-connect on load when explicitly using WebSocket server mode
    if (currentMode === 'ws' && onlineTransport.getStatus() === 'disconnected') {
      void onlineTransport.connect().catch(() => {
        // Error state already reflected via status event
      });
    }

    return unsub;
  }, [router]);

  const handleSwitchTransport = async (nextMode: OnlineTransportMode) => {
    setErrorMsg(null);
    setStatusMsg(null);
    await onlineTransport.setTransportMode(nextMode);
    setTransportMode(nextMode);
    setRoom(null);
    if (nextMode === 'ws') {
      void onlineTransport.connect().catch(() => {
        // Error handled by status event
      });
    }
  };

  const handleSaveSupabaseConfig = () => {
    onlineTransport.setSupabaseConfig({
      url: supabaseUrlInput,
      anonKey: supabaseAnonKeyInput,
    });
    const active = onlineTransport.hasSupabaseConfigured();
    setSupabaseActive(active);
    setErrorMsg(null);
    setStatusMsg(
      active
        ? 'Supabase Realtime credentials saved. Ready to create or join rooms!'
        : 'Supabase override cleared.'
    );
  };

  const handleSaveTurnConfig = () => {
    onlineTransport.setTurnConfig({
      turnApiUrl: turnApiUrlInput,
      turnUrl: turnUrlInput,
      username: turnUsernameInput,
      credential: turnCredentialInput,
    });
    const active = onlineTransport.hasTurnRelay();
    setTurnActive(active);
    setErrorMsg(null);
    setStatusMsg(
      active
        ? 'TURN relay saved. Cross-network WebRTC connections are now enabled.'
        : 'TURN relay cleared. Using STUN only.'
    );
  };

  const handleCreateRoom = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    try {
      const joined = await onlineTransport.createRoom(
        playerName.trim() || 'Host',
        selectedAvatar,
        {
          totalRounds: settings.defaultRounds,
          botCount: 0,
          guessingTimerSeconds: settings.defaultGuessingTimerSeconds,
        }
      );
      setRoom(joined);
      setStatusMsg(`Room ${joined.roomCode} created. Share the code with friends!`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to create room.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    try {
      const joined = await onlineTransport.joinRoom(
        roomCodeInput,
        playerName.trim() || 'Guest',
        selectedAvatar
      );
      setRoom(joined);
      if (joined.status === 'in_progress') {
        router.push('/game');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to join room.');
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveRoom = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    await onlineTransport.leaveRoom();
    setRoom(null);
  };

  const handleReconnect = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    try {
      await onlineTransport.connect(serverUrlInput);
      setStatusMsg('Connected to multiplayer server.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Connection failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async (kind: 'code' | 'link') => {
    if (!room || !navigator.clipboard) return;
    const text =
      kind === 'code'
        ? room.roomCode
        : `${window.location.origin}/play/online?room=${encodeURIComponent(room.roomCode)}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(kind);
      setTimeout(() => setCopiedType(null), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const humanCount = room?.players.length ?? 0;
  const maxBots = Math.max(0, MAX_PARTICIPANTS - humanCount);
  const effectiveBotCount = Math.min(room?.config.botCount ?? 0, maxBots);
  const totalParticipants = humanCount + effectiveBotCount;
  const allGuestsReady = room
    ? room.players
        .filter((p) => p.id !== room.hostPlayerId)
        .every((p) => p.ready && p.connected)
    : false;
  const canStartMatch =
    Boolean(room) &&
    isHost &&
    totalParticipants >= MIN_PARTICIPANTS &&
    totalParticipants <= MAX_PARTICIPANTS &&
    allGuestsReady;

  const handleStartOnlineMatch = async () => {
    if (!room || !canStartMatch) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      const botPlayers: Player[] = Array.from({ length: effectiveBotCount }).map((_, idx) => ({
        id: generateId('bot'),
        profileId: null,
        name: DEFAULT_COMPUTER_NAMES[idx] ?? `Bot ${idx + 1}`,
        avatar: AVATAR_OPTIONS[(10 + idx) % AVATAR_OPTIONS.length]!.id,
        playerType: 'computer',
        computerPersonality: COMPUTER_PERSONALITIES[idx % COMPUTER_PERSONALITIES.length],
        totalScore: 0,
      }));

      const humanPlayers: Player[] = room.players.map((p) => ({
        id: p.id,
        profileId: null,
        name: p.name,
        avatar: p.avatar,
        playerType: 'human',
        totalScore: 0,
      }));

      const allPlayers = [...humanPlayers, ...botPlayers];
      const activeChars =
        PARTICIPANT_CHARACTER_PRESETS[allPlayers.length] ??
        PARTICIPANT_CHARACTER_PRESETS[8]!;

      const config: GameConfig = {
        gameId: generateId('game'),
        gameMode: 'online',
        humanPlayerCount: humanPlayers.length,
        computerPlayerCount: botPlayers.length,
        totalParticipants: allPlayers.length,
        totalRounds: room.config.totalRounds,
        activeCharacterIds: activeChars,
        theme: settings.theme,
        language: settings.language,
        guessingTimerSeconds: room.config.guessingTimerSeconds,
        scoringRules: settings.customScoringRules,
      };

      await onlineTransport.startGame();
      startNewGame(config, allPlayers);
      router.push('/game');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start online match.');
    } finally {
      setBusy(false);
    }
  };

  const meInRoom = room?.players.find((p) => p.id === localPlayerId);

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 space-y-6">
        <Link
          href="/play"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Game Modes</span>
        </Link>

        <Card className="border-2 border-purple-500/30">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Globe className="h-6 w-6 text-purple-400" />
                <CardTitle className="text-2xl">Online Multiplayer Rooms</CardTitle>
              </div>
              <div className="flex items-center gap-2">
                <Badge
                  variant={
                    connStatus === 'connected' ||
                    (transportMode === 'supabase' && supabaseActive && connStatus === 'disconnected') ||
                    (transportMode === 'p2p' && connStatus === 'disconnected')
                      ? 'success'
                      : connStatus === 'connecting'
                        ? 'warning'
                        : 'danger'
                  }
                >
                  {connStatus === 'connected' ||
                  (transportMode === 'supabase' && supabaseActive && connStatus === 'disconnected') ||
                  (transportMode === 'p2p' && connStatus === 'disconnected') ? (
                    <Wifi className="h-3 w-3" />
                  ) : (
                    <WifiOff className="h-3 w-3" />
                  )}
                  <span>
                    {transportMode === 'supabase'
                      ? connStatus === 'connected'
                        ? 'Supabase Connected'
                        : connStatus === 'connecting'
                          ? 'Connecting Supabase...'
                          : connStatus === 'error'
                            ? 'Supabase Error'
                            : supabaseActive
                              ? 'Supabase Ready'
                              : 'Supabase Setup Needed'
                      : transportMode === 'p2p'
                        ? connStatus === 'connected'
                          ? 'P2P Connected'
                          : connStatus === 'connecting'
                            ? 'Connecting P2P...'
                            : connStatus === 'error'
                              ? 'P2P Error'
                              : 'WebRTC P2P Ready'
                        : connStatus === 'connected'
                          ? 'Server Connected'
                          : connStatus === 'connecting'
                            ? 'Connecting...'
                            : 'Server Disconnected'}
                  </span>
                </Badge>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setShowServerSettings((v) => !v)}
                  title="Server Settings"
                >
                  <Server className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <CardDescription>
              Play with 3–8 friends across different devices using private room codes. Optional AI bots can fill empty seats.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            {showServerSettings && (
              <div className="rounded-2xl border border-border bg-secondary/30 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Connection Mode
                  </div>
                  {transportMode === 'supabase' ? (
                    <Badge variant={supabaseActive ? 'success' : 'warning'}>
                      {supabaseActive ? 'Supabase Realtime Active' : 'Needs URL & Anon Key'}
                    </Badge>
                  ) : transportMode === 'p2p' ? (
                    <Badge variant={turnActive ? 'success' : 'warning'}>
                      {turnActive ? 'TURN Relay Active' : 'STUN Only (Same Network)'}
                    </Badge>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={transportMode === 'supabase' ? 'default' : 'outline'}
                    onClick={() => void handleSwitchTransport('supabase')}
                  >
                    Supabase Realtime (Recommended)
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={transportMode === 'p2p' ? 'default' : 'outline'}
                    onClick={() => void handleSwitchTransport('p2p')}
                  >
                    Direct P2P (WebRTC)
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={transportMode === 'ws' ? 'default' : 'outline'}
                    onClick={() => void handleSwitchTransport('ws')}
                  >
                    Custom WebSocket Server
                  </Button>
                </div>

                {transportMode === 'supabase' ? (
                  <div className="space-y-3 pt-1">
                    <p className="text-[11px] text-muted-foreground">
                      Works reliably across mobile 4G/5G and Wi-Fi using Supabase Realtime Broadcast + Presence (no database tables needed).
                    </p>
                    <div className="space-y-2">
                      <Input
                        value={supabaseUrlInput}
                        onChange={(e) => setSupabaseUrlInput(e.target.value)}
                        placeholder="Supabase Project URL (https://xxxxx.supabase.co)"
                        className="font-mono text-xs"
                      />
                      <Input
                        value={supabaseAnonKeyInput}
                        onChange={(e) => setSupabaseAnonKeyInput(e.target.value)}
                        placeholder="Supabase Anon Public Key (eyJ... or sb_publishable_...)"
                        className="font-mono text-xs"
                      />
                      <Button type="button" size="sm" variant="outline" onClick={handleSaveSupabaseConfig}>
                        Save Supabase Settings
                      </Button>
                    </div>
                  </div>
                ) : transportMode === 'ws' ? (
                  <>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <Input
                        value={serverUrlInput}
                        onChange={(e) => setServerUrlInput(e.target.value)}
                        placeholder="ws://localhost:3001"
                        className="font-mono text-xs"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        disabled={busy}
                        onClick={() => void handleReconnect()}
                      >
                        <RefreshCw className="h-4 w-4" />
                        <span>Connect</span>
                      </Button>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Use this only if you host <code>scripts/signaling-server.mjs</code> or run{' '}
                      <code>npm run dev</code> locally.
                    </p>
                  </>
                ) : (
                  <div className="space-y-3 pt-1">
                    <p className="text-[11px] text-muted-foreground">
                      Add a free managed TURN relay (e.g. Metered Open Relay) to play across mobile data and different Wi-Fi networks without hosting a server.
                    </p>
                    <div className="space-y-2">
                      <Input
                        value={turnApiUrlInput}
                        onChange={(e) => setTurnApiUrlInput(e.target.value)}
                        placeholder="TURN API URL (e.g. https://<app>.metered.live/api/v1/turn/credentials?apiKey=...)"
                        className="font-mono text-xs"
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <Input
                          value={turnUrlInput}
                          onChange={(e) => setTurnUrlInput(e.target.value)}
                          placeholder="Or TURN URL (turn:host:port)"
                          className="font-mono text-xs"
                        />
                        <Input
                          value={turnUsernameInput}
                          onChange={(e) => setTurnUsernameInput(e.target.value)}
                          placeholder="TURN username"
                          className="font-mono text-xs"
                        />
                        <Input
                          type="password"
                          value={turnCredentialInput}
                          onChange={(e) => setTurnCredentialInput(e.target.value)}
                          placeholder="TURN credential"
                          className="font-mono text-xs"
                        />
                      </div>
                      <Button type="button" size="sm" variant="outline" onClick={handleSaveTurnConfig}>
                        Save TURN Settings
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-2xl border border-red-500/40 bg-red-500/10 p-3.5 text-xs sm:text-sm text-red-300"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <div className="flex-1 space-y-1">
                  <p>{errorMsg}</p>
                  {transportMode === 'ws' && connStatus !== 'connected' && (
                    <button
                      type="button"
                      onClick={() => void handleReconnect()}
                      className="underline font-semibold text-amber-300"
                    >
                      Retry connection
                    </button>
                  )}
                </div>
              </div>
            )}

            {statusMsg && !errorMsg && (
              <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs sm:text-sm text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{statusMsg}</span>
              </div>
            )}

            {!room ? (
              <div className="space-y-5">
                {/* Player Identity */}
                <div className="rounded-2xl border border-border p-4 space-y-3">
                  <div className="text-sm font-bold">Your Player Profile</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">
                        Display Name
                      </label>
                      <Input
                        value={playerName}
                        onChange={(e) => setPlayerName(e.target.value)}
                        placeholder="Enter your name"
                        maxLength={24}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">
                        Choose Avatar
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {AVATAR_OPTIONS.slice(0, 10).map((av) => (
                          <button
                            key={av.id}
                            type="button"
                            onClick={() => setSelectedAvatar(av.id)}
                            className={cn(
                              'rounded-full p-0.5 transition-transform',
                              selectedAvatar === av.id
                                ? 'ring-2 ring-primary scale-110'
                                : 'opacity-70 hover:opacity-100'
                            )}
                            title={av.label}
                          >
                            <PlayerAvatar avatarId={av.id} name={av.label} size="sm" />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Create or Join */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-border p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-1.5">
                      <h3 className="font-bold flex items-center gap-2 text-base">
                        <Users className="h-4 w-4 text-primary" />
                        Create Private Room
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        Host a new room and share the generated room code or invite link with friends.
                      </p>
                    </div>
                    <Button
                      className="w-full"
                      disabled={busy || !playerName.trim()}
                      onClick={() => void handleCreateRoom()}
                    >
                      <Lock className="h-4 w-4" />
                      <span>Create Room</span>
                    </Button>
                  </div>

                  <div className="rounded-2xl border border-border p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <h3 className="font-bold text-base">Join via Room Code</h3>
                      <Input
                        value={roomCodeInput}
                        onChange={(e) =>
                          setRoomCodeInput(
                            e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
                          )
                        }
                        inputMode="numeric"
                        placeholder="e.g. 482915"
                        maxLength={6}
                        className="font-mono uppercase tracking-widest"
                      />
                    </div>
                    <Button
                      className="w-full"
                      variant="emerald"
                      disabled={busy || !roomCodeInput.trim() || !playerName.trim()}
                      onClick={() => void handleJoinRoom()}
                    >
                      <span>Join Room</span>
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              /* Active Room Lobby */
              <div className="space-y-5">
                {/* Room Code Banner */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-purple-500/30 bg-purple-500/10 p-4">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-purple-300">
                      Private Room Code
                    </div>
                    <div className="font-mono text-2xl sm:text-3xl font-extrabold tracking-widest">
                      {room.roomCode}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleCopy('code')}
                    >
                      {copiedType === 'code' ? (
                        <Check className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                      <span>{copiedType === 'code' ? 'Copied' : 'Copy Code'}</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleCopy('link')}
                    >
                      {copiedType === 'link' ? (
                        <Check className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <Link2 className="h-4 w-4" />
                      )}
                      <span>{copiedType === 'link' ? 'Link Copied' : 'Copy Invite Link'}</span>
                    </Button>
                  </div>
                </div>

                {/* Participants */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold">
                      Players in Lobby ({humanCount} human
                      {effectiveBotCount > 0 ? ` + ${effectiveBotCount} bot` : ''} / 8 max)
                    </h3>
                    <span className="text-xs text-muted-foreground">
                      Minimum 3 total participants
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {room.players.map((p) => {
                      const isPlayerHost = p.id === room.hostPlayerId;
                      const isMe = p.id === localPlayerId;
                      return (
                        <div
                          key={p.id}
                          className={cn(
                            'flex items-center justify-between gap-2 rounded-xl border p-3',
                            isMe ? 'border-primary/60 bg-primary/10' : 'border-border'
                          )}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <PlayerAvatar avatarId={p.avatar} name={p.name} size="sm" />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-sm font-bold">
                                  {p.name}
                                  {isMe ? ' (You)' : ''}
                                </span>
                                {isPlayerHost && (
                                  <Crown className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                                )}
                              </div>
                              <div className="text-[11px] text-muted-foreground">
                                {isPlayerHost ? 'Room Host' : 'Player'}
                              </div>
                            </div>
                          </div>
                          <Badge variant={p.ready ? 'success' : 'warning'}>
                            {isPlayerHost ? 'Host' : p.ready ? 'Ready' : 'Waiting'}
                          </Badge>
                        </div>
                      );
                    })}

                    {Array.from({ length: effectiveBotCount }).map((_, idx) => (
                      <div
                        key={`bot-preview-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-border/80 p-3 opacity-85"
                      >
                        <div className="flex items-center gap-2.5">
                          <PlayerAvatar
                            avatarId={AVATAR_OPTIONS[(10 + idx) % AVATAR_OPTIONS.length]!.id}
                            name={DEFAULT_COMPUTER_NAMES[idx] ?? `Bot ${idx + 1}`}
                            size="sm"
                          />
                          <div>
                            <div className="flex items-center gap-1 text-sm font-bold">
                              <span>{DEFAULT_COMPUTER_NAMES[idx] ?? `Bot ${idx + 1}`}</span>
                              <Bot className="h-3.5 w-3.5 text-muted-foreground" />
                            </div>
                            <div className="text-[11px] text-muted-foreground">AI Fill Player</div>
                          </div>
                        </div>
                        <Badge variant="secondary">Bot Ready</Badge>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Match Settings (Host editable, Guest read-only) */}
                <div className="rounded-2xl border border-border p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold">Match Settings</h3>
                    {!isHost && (
                      <span className="text-xs text-muted-foreground">
                        Configured by Host
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <div className="text-xs font-medium text-muted-foreground">Rounds</div>
                      <div className="flex flex-wrap gap-1.5">
                        {ROUND_QUICK_OPTIONS.map((r) => (
                          <Button
                            key={r}
                            type="button"
                            size="sm"
                            variant={room.config.totalRounds === r ? 'default' : 'outline'}
                            disabled={!isHost}
                            onClick={() =>
                              void onlineTransport.updateRoomConfig({ totalRounds: r })
                            }
                          >
                            {r}
                          </Button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-xs font-medium text-muted-foreground">
                        AI Fill Bots ({effectiveBotCount})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[0, 1, 2, 3, 4].map((b) => (
                          <Button
                            key={b}
                            type="button"
                            size="sm"
                            variant={effectiveBotCount === b ? 'default' : 'outline'}
                            disabled={!isHost || b > maxBots}
                            onClick={() =>
                              void onlineTransport.updateRoomConfig({ botCount: b })
                            }
                          >
                            {b}
                          </Button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-xs font-medium text-muted-foreground">
                        Police Guess Timer
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {TIMER_OPTIONS.map((opt) => (
                          <Button
                            key={opt.label}
                            type="button"
                            size="sm"
                            variant={
                              room.config.guessingTimerSeconds === opt.value
                                ? 'default'
                                : 'outline'
                            }
                            disabled={!isHost}
                            onClick={() =>
                              void onlineTransport.updateRoomConfig({
                                guessingTimerSeconds: opt.value,
                              })
                            }
                          >
                            {opt.label}
                          </Button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Lobby Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <Button type="button" variant="outline" onClick={() => void handleLeaveRoom()}>
                    <LogOut className="h-4 w-4" />
                    <span>Leave Room</span>
                  </Button>

                  <div className="flex flex-wrap items-center gap-3">
                    {!isHost && (
                      <Button
                        type="button"
                        size="lg"
                        variant={meInRoom?.ready ? 'outline' : 'emerald'}
                        onClick={() => void onlineTransport.setReady(!meInRoom?.ready)}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>{meInRoom?.ready ? 'Cancel Ready' : 'I am Ready'}</span>
                      </Button>
                    )}

                    {isHost && (
                      <Button
                        type="button"
                        size="lg"
                        variant="emerald"
                        disabled={!canStartMatch || busy}
                        onClick={() => void handleStartOnlineMatch()}
                      >
                        <Play className="h-4 w-4" />
                        <span>
                          {totalParticipants < MIN_PARTICIPANTS
                            ? `Need ${MIN_PARTICIPANTS - totalParticipants} more player(s)`
                            : !allGuestsReady
                              ? 'Waiting for players to Ready'
                              : 'Start Online Match'}
                        </span>
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
