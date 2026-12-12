'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowLeft, Globe, Lock, Users } from 'lucide-react';
import { onlineTransport } from '@/services/multiplayer/online-service';
import { AppShell } from '@/components/layout/AppShell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export default function OnlineMultiplayerPage() {
  const [roomCode, setRoomCode] = useState('');
  const [playerName, setPlayerName] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const isConfigured = onlineTransport.isConfigured;

  const handleAction = async (type: 'create' | 'join') => {
    try {
      if (type === 'create') {
        await onlineTransport.createRoom(playerName || 'Host', 'avatar-1');
      } else {
        await onlineTransport.joinRoom(roomCode, playerName || 'Guest', 'avatar-2');
      }
    } catch (err) {
      setStatusMsg(
        err instanceof Error
          ? err.message
          : 'Online signaling service is not configured.'
      );
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 space-y-6">
        <Link href="/play" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Game Modes</span>
        </Link>

        <Card className="border-2 border-amber-500/30">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Globe className="h-6 w-6 text-purple-400" />
                <CardTitle className="text-2xl">Online Multiplayer Rooms</CardTitle>
              </div>
              <Badge variant={isConfigured ? 'success' : 'warning'}>
                {isConfigured ? 'Signaling Connected' : 'Signaling Required'}
              </Badge>
            </div>
            <CardDescription>
              Extensible WebRTC room architecture (3–8 participants, private room codes, host-authoritative state).
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            {!isConfigured && (
              <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm space-y-2">
                <div className="flex items-center gap-2 font-bold text-amber-300">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>Online Room Codes Currently Unavailable</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Peer-to-peer WebRTC room-code multiplayer requires a signaling service URL via{' '}
                  <code>NEXT_PUBLIC_SIGNALING_URL</code>. Offline modes (Single Player, Local Pass &amp; Play, and Mixed Party) work 100% locally without any server or internet connection.
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 opacity-75">
              <div className="rounded-2xl border border-border p-4 space-y-3">
                <h3 className="font-bold flex items-center gap-2 text-sm">
                  <Users className="h-4 w-4 text-primary" />
                  Create Private Room
                </h3>
                <Input
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Your display name"
                  disabled={!isConfigured}
                />
                <Button
                  className="w-full"
                  disabled={!isConfigured}
                  onClick={() => void handleAction('create')}
                >
                  <Lock className="h-4 w-4" />
                  Create Room
                </Button>
              </div>

              <div className="rounded-2xl border border-border p-4 space-y-3">
                <h3 className="font-bold text-sm">Join via Room Code</h3>
                <Input
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                  placeholder="e.g. PK-4821"
                  maxLength={8}
                  disabled={!isConfigured}
                />
                <Button
                  className="w-full"
                  variant="outline"
                  disabled={!isConfigured}
                  onClick={() => void handleAction('join')}
                >
                  Join Room
                </Button>
              </div>
            </div>

            {statusMsg && (
              <p className="text-xs font-medium text-amber-400">{statusMsg}</p>
            )}

            <div className="flex flex-wrap gap-3 pt-2">
              <Link href="/play/local">
                <Button variant="emerald">Play Local Pass &amp; Play Offline</Button>
              </Link>
              <Link href="/play/single">
                <Button variant="outline">Play Single Player Offline</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
