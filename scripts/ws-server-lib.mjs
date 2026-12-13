import crypto from 'node:crypto';

const WS_MAGIC_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_ROOM_PLAYERS = 8;
const ROOM_TTL_MS = 30 * 60 * 1000;

export function encodeWsFrame(opcode, payloadBuffer) {
  const payload = Buffer.isBuffer(payloadBuffer)
    ? payloadBuffer
    : Buffer.from(String(payloadBuffer), 'utf8');
  const len = payload.length;

  let header;
  if (len < 126) {
    header = Buffer.allocUnsafe(2);
    header[0] = 0x80 | opcode;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.allocUnsafe(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.allocUnsafe(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }

  return Buffer.concat([header, payload]);
}

export function createWsParser(onMessage, onClose) {
  let buffer = Buffer.alloc(0);
  let fragments = [];
  let fragmentOpcode = null;

  return (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);

    while (buffer.length >= 2) {
      const b0 = buffer[0];
      const b1 = buffer[1];
      const fin = (b0 & 0x80) !== 0;
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (buffer.length < 4) break;
        payloadLen = buffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (buffer.length < 10) break;
        const bigLen = buffer.readBigUInt64BE(2);
        if (bigLen > BigInt(4 * 1024 * 1024)) {
          onClose(1009, 'Frame too large');
          return;
        }
        payloadLen = Number(bigLen);
        offset = 10;
      }

      const maskSize = masked ? 4 : 0;
      if (buffer.length < offset + maskSize + payloadLen) {
        break;
      }

      let payload = buffer.subarray(offset + maskSize, offset + maskSize + payloadLen);
      if (masked) {
        const mask = buffer.subarray(offset, offset + 4);
        const unmasked = Buffer.allocUnsafe(payloadLen);
        for (let i = 0; i < payloadLen; i += 1) {
          unmasked[i] = payload[i] ^ mask[i & 3];
        }
        payload = unmasked;
      }

      buffer = buffer.subarray(offset + maskSize + payloadLen);

      if (opcode === 0x8) {
        onClose(1000, 'Client closed');
        return;
      }
      if (opcode === 0x9) {
        // Ping -> caller can reply with Pong
        onMessage({ type: '__ping__', payload });
        continue;
      }
      if (opcode === 0xA) {
        continue;
      }

      if (opcode === 0x1 || opcode === 0x2) {
        fragmentOpcode = opcode;
        fragments = [payload];
        if (fin) {
          const full = Buffer.concat(fragments);
          fragments = [];
          fragmentOpcode = null;
          onMessage({ type: 'data', opcode, data: full.toString('utf8') });
        }
      } else if (opcode === 0x0 && fragmentOpcode !== null) {
        fragments.push(payload);
        if (fin) {
          const full = Buffer.concat(fragments);
          const resolvedOpcode = fragmentOpcode;
          fragments = [];
          fragmentOpcode = null;
          onMessage({ type: 'data', opcode: resolvedOpcode, data: full.toString('utf8') });
        }
      }
    }
  };
}

export function normalizeRoomCode(raw) {
  const cleaned = String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('PK-')) return cleaned.slice(0, 8);
  const bare = cleaned.replace(/-/g, '');
  if (bare.startsWith('PK') && bare.length >= 6) {
    return `PK-${bare.slice(2, 6)}`;
  }
  return `PK-${bare.slice(0, 4)}`;
}

export function generateRoomCode(existingRooms) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    let suffix = '';
    for (let i = 0; i < 4; i += 1) {
      suffix += ROOM_CHARS[crypto.randomInt(0, ROOM_CHARS.length)];
    }
    const code = `PK-${suffix}`;
    if (!existingRooms.has(code)) return code;
  }
  return `PK-${crypto.randomInt(1000, 9999)}`;
}

export function createRoomRelay() {
  const rooms = new Map();
  const socketMeta = new Map();

  function sendJson(socket, message) {
    if (!socket || socket.destroyed || !socket.writable) return;
    try {
      socket.write(encodeWsFrame(0x1, Buffer.from(JSON.stringify(message), 'utf8')));
    } catch {
      // Ignore write failures on closing sockets
    }
  }

  function serializeRoom(room) {
    return {
      roomCode: room.roomCode,
      hostPlayerId: room.hostPlayerId,
      players: room.players.map((p) => ({
        id: p.id,
        profileId: null,
        name: p.name,
        avatar: p.avatar,
        playerType: 'human',
        totalScore: 0,
        ready: p.ready,
        connected: p.connected,
      })),
      config: room.config,
      status: room.status,
    };
  }

  function broadcastRoom(room, message, excludePlayerId = null) {
    for (const [playerId, sock] of room.clients.entries()) {
      if (excludePlayerId && playerId === excludePlayerId) continue;
      sendJson(sock, message);
    }
  }

  function cleanupExpiredRooms() {
    const now = Date.now();
    for (const [code, room] of rooms.entries()) {
      const anyConnected = room.players.some((p) => p.connected);
      if (!anyConnected && now - room.updatedAt > ROOM_TTL_MS) {
        rooms.delete(code);
      }
    }
  }

  function leaveCurrentRoom(socket, removePlayerCompletely) {
    const meta = socketMeta.get(socket);
    if (!meta || !meta.roomCode) return;
    const room = rooms.get(meta.roomCode);
    if (!room) {
      meta.roomCode = null;
      return;
    }

    const activeSock = room.clients.get(meta.playerId);
    if (activeSock === socket) {
      room.clients.delete(meta.playerId);
    }

    const player = room.players.find((p) => p.id === meta.playerId);
    if (removePlayerCompletely || room.status === 'waiting') {
      room.players = room.players.filter((p) => p.id !== meta.playerId);
      if (room.hostPlayerId === meta.playerId && room.players.length > 0) {
        const nextHost = room.players.find((p) => p.connected) || room.players[0];
        room.hostPlayerId = nextHost.id;
        nextHost.ready = true;
      }
    } else if (player) {
      player.connected = false;
    }

    room.updatedAt = Date.now();
    meta.roomCode = null;

    if (room.players.length === 0) {
      rooms.delete(room.roomCode);
      return;
    }

    broadcastRoom(room, {
      type: 'room_updated',
      room: serializeRoom(room),
    });
  }

  function handleMessage(socket, rawText) {
    cleanupExpiredRooms();
    let msg;
    try {
      msg = JSON.parse(rawText);
    } catch {
      sendJson(socket, { type: 'error', message: 'Invalid JSON payload.' });
      return;
    }

    const meta = socketMeta.get(socket);
    if (!meta) return;

    switch (msg.type) {
      case 'ping': {
        sendJson(socket, { type: 'pong', ts: Date.now() });
        return;
      }

      case 'create_room': {
        leaveCurrentRoom(socket, true);
        const playerId = String(msg.playerId || `p_${crypto.randomUUID().slice(0, 8)}`);
        const name = String(msg.name || 'Host').trim().slice(0, 24) || 'Host';
        const avatar = String(msg.avatar || 'avatar-1');
        const roomCode = generateRoomCode(rooms);

        const room = {
          roomCode,
          hostPlayerId: playerId,
          players: [
            {
              id: playerId,
              name,
              avatar,
              ready: true,
              connected: true,
            },
          ],
          config: {
            totalRounds: Number(msg.config?.totalRounds) || 8,
            botCount: Number(msg.config?.botCount) || 0,
            guessingTimerSeconds:
              msg.config?.guessingTimerSeconds === null
                ? null
                : Number(msg.config?.guessingTimerSeconds) || null,
            activeCharacterIds: Array.isArray(msg.config?.activeCharacterIds)
              ? msg.config.activeCharacterIds
              : ['king', 'police', 'thief'],
          },
          status: 'waiting',
          clients: new Map([[playerId, socket]]),
          updatedAt: Date.now(),
        };

        rooms.set(roomCode, room);
        meta.playerId = playerId;
        meta.roomCode = roomCode;

        sendJson(socket, {
          type: 'room_joined',
          playerId,
          room: serializeRoom(room),
        });
        return;
      }

      case 'join_room': {
        const requestedCode = normalizeRoomCode(msg.roomCode);
        const room = rooms.get(requestedCode);
        if (!room) {
          sendJson(socket, {
            type: 'error',
            message: `Room ${requestedCode || '(empty)'} not found. Check the room code and retry.`,
          });
          return;
        }

        const playerId = String(msg.playerId || `p_${crypto.randomUUID().slice(0, 8)}`);
        const name = String(msg.name || 'Player').trim().slice(0, 24) || 'Player';
        const avatar = String(msg.avatar || 'avatar-2');

        const existingPlayer = room.players.find((p) => p.id === playerId);
        if (!existingPlayer && room.status !== 'waiting') {
          sendJson(socket, {
            type: 'error',
            message: 'This match is already in progress.',
          });
          return;
        }
        if (!existingPlayer && room.players.length >= MAX_ROOM_PLAYERS) {
          sendJson(socket, {
            type: 'error',
            message: 'Room is full (maximum 8 players).',
          });
          return;
        }

        if (meta.roomCode && meta.roomCode !== requestedCode) {
          leaveCurrentRoom(socket, true);
        }

        if (existingPlayer) {
          existingPlayer.name = name;
          existingPlayer.avatar = avatar;
          existingPlayer.connected = true;
        } else {
          const duplicateName = room.players.some(
            (p) => p.name.trim().toLowerCase() === name.toLowerCase()
          );
          const uniqueName = duplicateName
            ? `${name.slice(0, 20)} (${room.players.length + 1})`
            : name;
          room.players.push({
            id: playerId,
            name: uniqueName,
            avatar,
            ready: false,
            connected: true,
          });
        }

        room.clients.set(playerId, socket);
        room.updatedAt = Date.now();
        meta.playerId = playerId;
        meta.roomCode = room.roomCode;

        const serialized = serializeRoom(room);
        sendJson(socket, {
          type: 'room_joined',
          playerId,
          room: serialized,
        });
        broadcastRoom(room, { type: 'room_updated', room: serialized }, playerId);

        if (room.status === 'in_progress' && playerId !== room.hostPlayerId) {
          const hostSock = room.clients.get(room.hostPlayerId);
          sendJson(hostSock, { type: 'sync_requested', playerId });
        }
        return;
      }

      case 'leave_room': {
        leaveCurrentRoom(socket, true);
        sendJson(socket, { type: 'room_left' });
        return;
      }

      case 'set_ready': {
        const room = rooms.get(meta.roomCode);
        if (!room) return;
        const player = room.players.find((p) => p.id === meta.playerId);
        if (!player) return;
        player.ready = Boolean(msg.ready);
        room.updatedAt = Date.now();
        broadcastRoom(room, { type: 'room_updated', room: serializeRoom(room) });
        return;
      }

      case 'update_room_config': {
        const room = rooms.get(meta.roomCode);
        if (!room || room.hostPlayerId !== meta.playerId) return;
        room.config = {
          ...room.config,
          ...(msg.config || {}),
        };
        room.updatedAt = Date.now();
        broadcastRoom(room, { type: 'room_updated', room: serializeRoom(room) });
        return;
      }

      case 'start_game': {
        const room = rooms.get(meta.roomCode);
        if (!room || room.hostPlayerId !== meta.playerId) return;
        room.status = 'in_progress';
        room.updatedAt = Date.now();
        const serialized = serializeRoom(room);
        broadcastRoom(room, { type: 'room_updated', room: serialized });
        broadcastRoom(room, { type: 'game_started', room: serialized });
        return;
      }

      case 'reset_to_lobby': {
        const room = rooms.get(meta.roomCode);
        if (!room || room.hostPlayerId !== meta.playerId) return;
        room.status = 'waiting';
        room.players = room.players.map((p) => ({
          ...p,
          ready: p.id === room.hostPlayerId,
        }));
        room.updatedAt = Date.now();
        broadcastRoom(room, { type: 'room_updated', room: serializeRoom(room) });
        return;
      }

      case 'sync_state': {
        const room = rooms.get(meta.roomCode);
        if (!room || room.hostPlayerId !== meta.playerId) return;
        room.updatedAt = Date.now();
        if (msg.state?.currentPhase === 'GAME_COMPLETED') {
          room.status = 'completed';
        }
        const payload = {
          type: 'game_state',
          state: msg.state,
          result: msg.result || null,
        };
        if (msg.targetPlayerId) {
          const targetSock = room.clients.get(String(msg.targetPlayerId));
          sendJson(targetSock, payload);
        } else {
          broadcastRoom(room, payload, meta.playerId);
        }
        return;
      }

      case 'player_action': {
        const room = rooms.get(meta.roomCode);
        if (!room) return;
        const hostSock = room.clients.get(room.hostPlayerId);
        if (!hostSock) {
          sendJson(socket, { type: 'error', message: 'Host is currently disconnected.' });
          return;
        }
        sendJson(hostSock, {
          type: 'player_action',
          fromPlayerId: meta.playerId,
          action: msg.action,
        });
        return;
      }

      default:
        sendJson(socket, { type: 'error', message: `Unknown message type: ${String(msg.type)}` });
    }
  }

  function handleUpgrade(req, socket, head) {
    const key = req.headers['sec-websocket-key'];
    if (!key) {
      socket.destroy();
      return;
    }

    const accept = crypto
      .createHash('sha1')
      .update(`${key}${WS_MAGIC_GUID}`)
      .digest('base64');

    socket.write(
      [
        'HTTP/1.1 101 Switching Protocols',
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Accept: ${accept}`,
        '\r\n',
      ].join('\r\n')
    );

    socketMeta.set(socket, { playerId: null, roomCode: null });

    const parse = createWsParser(
      (evt) => {
        if (evt.type === '__ping__') {
          if (!socket.destroyed && socket.writable) {
            socket.write(encodeWsFrame(0xA, evt.payload));
          }
          return;
        }
        if (evt.type === 'data') {
          handleMessage(socket, evt.data);
        }
      },
      () => {
        if (!socket.destroyed) {
          try {
            socket.write(encodeWsFrame(0x8, Buffer.alloc(0)));
          } catch {
            // ignore
          }
          socket.end();
        }
      }
    );

    if (head && head.length > 0) {
      parse(head);
    }

    socket.on('data', parse);
    socket.on('close', () => {
      leaveCurrentRoom(socket, false);
      socketMeta.delete(socket);
    });
    socket.on('error', () => {
      leaveCurrentRoom(socket, false);
      socketMeta.delete(socket);
    });
  }

  return {
    handleUpgrade,
    getRoomCount: () => rooms.size,
  };
}
