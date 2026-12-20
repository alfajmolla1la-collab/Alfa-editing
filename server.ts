import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ClientMeta {
  ws: WebSocket;
  playerId: string;
  playerName: string;
  avatarId: string;
  level: number;
  isAlive: boolean;
  queueKey: string | null;
  roomId: string | null;
}

interface QueueTicket {
  playerId: string;
  playerName: string;
  avatarId: string;
  level: number;
  tableId: string;
  entryFee: number;
  theme: string;
  speedMode: string;
  requestId: string;
  joinedAt: number;
}

interface RoomPlayer {
  seat: 0 | 1;
  playerId: string;
  playerName: string;
  avatarId: string;
  level: number;
  ready: boolean;
  connected: boolean;
  disconnectedAt: number | null;
}

interface MatchRoom {
  roomId: string;
  tableId: string;
  entryFee: number;
  prize: number;
  theme: string;
  speedMode: string;
  seed: number;
  status: 'syncing' | 'playing' | 'ended';
  createdAt: number;
  players: [RoomPlayer, RoomPlayer];
  processedShotIds: Set<string>;
  shotLog: Array<{
    shotId: string;
    playerSeat: 0 | 1;
    aimAngle: number;
    power01: number;
    spin: { x: number; y: number };
    timestamp: number;
  }>;
  readyTimer: NodeJS.Timeout | null;
  disconnectTimers: Record<number, NodeJS.Timeout | null>;
}

const READY_TIMEOUT_MS = 12_000;
const DISCONNECT_GRACE_MS = 20_000;

function safeSend(ws: WebSocket | undefined | null, payload: Record<string, unknown>) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch {
    // ignore send failures; heartbeat will clean up stale sockets
  }
}

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '512kb' }));

  const clientsByPlayer = new Map<string, ClientMeta>();
  const queues = new Map<string, QueueTicket[]>();
  const rooms = new Map<string, MatchRoom>();

  function removeFromQueues(playerId: string) {
    for (const [key, list] of queues.entries()) {
      const next = list.filter((t) => t.playerId !== playerId);
      if (next.length === 0) queues.delete(key);
      else queues.set(key, next);
    }
    const client = clientsByPlayer.get(playerId);
    if (client) client.queueKey = null;
  }

  function cleanupRoom(roomId: string) {
    const room = rooms.get(roomId);
    if (!room) return;
    if (room.readyTimer) clearTimeout(room.readyTimer);
    Object.values(room.disconnectTimers).forEach((t) => t && clearTimeout(t));
    for (const p of room.players) {
      const c = clientsByPlayer.get(p.playerId);
      if (c && c.roomId === roomId) c.roomId = null;
    }
    rooms.delete(roomId);
  }

  function tryMatchQueue(queueKey: string) {
    const list = queues.get(queueKey);
    if (!list || list.length < 2) return;

    // Remove offline/stale tickets before pairing
    const live = list.filter((t) => {
      const c = clientsByPlayer.get(t.playerId);
      return c && c.ws.readyState === WebSocket.OPEN && !c.roomId;
    });
    if (live.length < 2) {
      if (live.length === 0) queues.delete(queueKey);
      else queues.set(queueKey, live);
      return;
    }

    const p1Ticket = live.shift()!;
    const p2Idx = live.findIndex((t) => t.playerId !== p1Ticket.playerId);
    if (p2Idx === -1) {
      queues.set(queueKey, [p1Ticket]);
      return;
    }
    const p2Ticket = live.splice(p2Idx, 1)[0];
    if (live.length === 0) queues.delete(queueKey);
    else queues.set(queueKey, live);

    const c1 = clientsByPlayer.get(p1Ticket.playerId);
    const c2 = clientsByPlayer.get(p2Ticket.playerId);
    if (!c1 || !c2) return;

    const roomId = `room-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const seed = Math.floor(Math.random() * 1_000_000_000);
    const room: MatchRoom = {
      roomId,
      tableId: p1Ticket.tableId,
      entryFee: p1Ticket.entryFee,
      prize: p1Ticket.entryFee * 2,
      theme: p1Ticket.theme,
      speedMode: p1Ticket.speedMode,
      seed,
      status: 'syncing',
      createdAt: Date.now(),
      players: [
        {
          seat: 0,
          playerId: p1Ticket.playerId,
          playerName: p1Ticket.playerName,
          avatarId: p1Ticket.avatarId,
          level: p1Ticket.level,
          ready: false,
          connected: true,
          disconnectedAt: null,
        },
        {
          seat: 1,
          playerId: p2Ticket.playerId,
          playerName: p2Ticket.playerName,
          avatarId: p2Ticket.avatarId,
          level: p2Ticket.level,
          ready: false,
          connected: true,
          disconnectedAt: null,
        },
      ],
      processedShotIds: new Set(),
      shotLog: [],
      readyTimer: null,
      disconnectTimers: { 0: null, 1: null },
    };

    rooms.set(roomId, room);
    c1.queueKey = null;
    c2.queueKey = null;
    c1.roomId = roomId;
    c2.roomId = roomId;

    // Abort cleanly (zero entry fee charged) if both players do not confirm ready in time
    room.readyTimer = setTimeout(() => {
      if (room.status !== 'syncing') return;
      for (const p of room.players) {
        const target = clientsByPlayer.get(p.playerId);
        safeSend(target?.ws, {
          type: 'match:cancelled',
          roomId,
          reason: 'Opponent failed to confirm ready in time. No coins were charged.',
        });
      }
      cleanupRoom(roomId);
    }, READY_TIMEOUT_MS);

    for (const p of room.players) {
      const target = clientsByPlayer.get(p.playerId);
      const opponent = room.players[p.seat === 0 ? 1 : 0];
      safeSend(target?.ws, {
        type: 'match:found',
        roomId,
        seat: p.seat,
        tableId: room.tableId,
        entryFee: room.entryFee,
        prize: room.prize,
        theme: room.theme,
        speedMode: room.speedMode,
        seed: room.seed,
        opponent: {
          playerId: opponent.playerId,
          playerName: opponent.playerName,
          avatarId: opponent.avatarId,
          level: opponent.level,
        },
      });
    }
  }

  const wss = new WebSocketServer({ server, path: '/ws/pool' });

  wss.on('connection', (ws) => {
    let boundPlayerId: string | null = null;

    ws.on('pong', () => {
      if (boundPlayerId) {
        const c = clientsByPlayer.get(boundPlayerId);
        if (c) c.isAlive = true;
      }
    });

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        safeSend(ws, { type: 'error', code: 'BAD_JSON', message: 'Invalid message format.' });
        return;
      }

      const type = typeof msg.type === 'string' ? msg.type : '';

      if (type === 'queue:join') {
        const playerId = String(msg.playerId || '').trim();
        const tableId = String(msg.tableId || '').trim();
        const entryFee = Number(msg.entryFee);
        const requestId = String(msg.requestId || `req-${Date.now()}`);
        if (!playerId || !tableId || !Number.isFinite(entryFee) || entryFee < 0) {
          safeSend(ws, {
            type: 'error',
            code: 'INVALID_TABLE',
            message: 'Invalid table or entry fee parameters.',
          });
          return;
        }

        // Prevent duplicate active sockets for the same playerId
        const existing = clientsByPlayer.get(playerId);
        if (existing && existing.ws !== ws && existing.ws.readyState === WebSocket.OPEN) {
          safeSend(existing.ws, {
            type: 'error',
            code: 'DUPLICATE_SESSION',
            message: 'Replaced by a newer matchmaking request.',
          });
          existing.ws.close();
        }

        boundPlayerId = playerId;
        const client: ClientMeta = {
          ws,
          playerId,
          playerName: String(msg.playerName || 'Player').slice(0, 18),
          avatarId: String(msg.avatarId || 'king-hustler'),
          level: Math.max(1, Number(msg.level) || 1),
          isAlive: true,
          queueKey: null,
          roomId: null,
        };
        clientsByPlayer.set(playerId, client);

        // Idempotent queue handling: clear any previous ticket from this player
        removeFromQueues(playerId);
        const queueKey = `${tableId}:${Math.round(entryFee)}`;
        const ticket: QueueTicket = {
          playerId,
          playerName: client.playerName,
          avatarId: client.avatarId,
          level: client.level,
          tableId,
          entryFee: Math.round(entryFee),
          theme: String(msg.theme || 'royal_purple'),
          speedMode: String(msg.speedMode || 'normal'),
          requestId,
          joinedAt: Date.now(),
        };
        client.queueKey = queueKey;
        const list = queues.get(queueKey) ?? [];
        list.push(ticket);
        queues.set(queueKey, list);

        safeSend(ws, {
          type: 'queue:joined',
          requestId,
          tableId,
          entryFee: ticket.entryFee,
          waitingCount: list.length,
        });

        tryMatchQueue(queueKey);
        return;
      }

      if (type === 'queue:leave') {
        if (boundPlayerId) {
          removeFromQueues(boundPlayerId);
          safeSend(ws, { type: 'queue:left' });
        }
        return;
      }

      if (type === 'match:ready') {
        const roomId = String(msg.roomId || '');
        const playerId = String(msg.playerId || boundPlayerId || '');
        const room = rooms.get(roomId);
        if (!room) {
          safeSend(ws, {
            type: 'match:cancelled',
            roomId,
            reason: 'Match room expired. No coins were charged.',
          });
          return;
        }
        const player = room.players.find((p) => p.playerId === playerId);
        if (!player) return;
        player.ready = true;
        player.connected = true;

        if (room.players[0].ready && room.players[1].ready && room.status === 'syncing') {
          room.status = 'playing';
          if (room.readyTimer) {
            clearTimeout(room.readyTimer);
            room.readyTimer = null;
          }
          for (const p of room.players) {
            const target = clientsByPlayer.get(p.playerId);
            safeSend(target?.ws, {
              type: 'match:start',
              roomId: room.roomId,
              seat: p.seat,
              tableId: room.tableId,
              entryFee: room.entryFee,
              prize: room.prize,
              theme: room.theme,
              speedMode: room.speedMode,
              seed: room.seed,
              players: room.players.map((pl) => ({
                seat: pl.seat,
                playerId: pl.playerId,
                playerName: pl.playerName,
                avatarId: pl.avatarId,
                level: pl.level,
              })),
            });
          }
        }
        return;
      }

      if (type === 'reconnect') {
        const roomId = String(msg.roomId || '');
        const playerId = String(msg.playerId || '');
        const room = rooms.get(roomId);
        if (!room || room.status === 'ended') {
          safeSend(ws, { type: 'error', code: 'ROOM_NOT_FOUND', message: 'Match room no longer exists.' });
          return;
        }
        const player = room.players.find((p) => p.playerId === playerId);
        if (!player) {
          safeSend(ws, { type: 'error', code: 'UNAUTHORIZED', message: 'Player is not part of this match.' });
          return;
        }
        boundPlayerId = playerId;
        clientsByPlayer.set(playerId, {
          ws,
          playerId,
          playerName: player.playerName,
          avatarId: player.avatarId,
          level: player.level,
          isAlive: true,
          queueKey: null,
          roomId,
        });
        player.connected = true;
        player.disconnectedAt = null;
        if (room.disconnectTimers[player.seat]) {
          clearTimeout(room.disconnectTimers[player.seat]!);
          room.disconnectTimers[player.seat] = null;
        }

        safeSend(ws, {
          type: 'room:state',
          roomId,
          seat: player.seat,
          status: room.status,
          seed: room.seed,
          tableId: room.tableId,
          entryFee: room.entryFee,
          prize: room.prize,
          shotLog: room.shotLog,
        });

        const opp = room.players[player.seat === 0 ? 1 : 0];
        safeSend(clientsByPlayer.get(opp.playerId)?.ws, {
          type: 'opponent:reconnected',
          roomId,
        });
        return;
      }

      if (type === 'shot:fire') {
        const roomId = String(msg.roomId || '');
        const playerId = String(msg.playerId || boundPlayerId || '');
        const shotId = String(msg.shotId || '');
        const room = rooms.get(roomId);
        if (!room || room.status !== 'playing' || !shotId) return;
        const player = room.players.find((p) => p.playerId === playerId);
        if (!player) return;
        // Idempotent shot relay
        if (room.processedShotIds.has(shotId)) return;
        room.processedShotIds.add(shotId);

        const spinRaw = (msg.spin ?? { x: 0, y: 0 }) as { x?: number; y?: number };
        const payload = {
          shotId,
          playerSeat: player.seat,
          aimAngle: Number(msg.aimAngle) || 0,
          power01: Math.max(0, Math.min(1, Number(msg.power01) || 0)),
          spin: {
            x: Math.max(-1, Math.min(1, Number(spinRaw.x) || 0)),
            y: Math.max(-1, Math.min(1, Number(spinRaw.y) || 0)),
          },
          timestamp: Date.now(),
        };
        room.shotLog.push(payload);
        const opp = room.players[player.seat === 0 ? 1 : 0];
        safeSend(clientsByPlayer.get(opp.playerId)?.ws, {
          type: 'shot:remote',
          roomId,
          ...payload,
        });
        return;
      }

      if (type === 'match:leave') {
        const roomId = String(msg.roomId || '');
        const room = rooms.get(roomId);
        if (room && boundPlayerId) {
          const leaver = room.players.find((p) => p.playerId === boundPlayerId);
          if (leaver) {
            const opp = room.players[leaver.seat === 0 ? 1 : 0];
            safeSend(clientsByPlayer.get(opp.playerId)?.ws, {
              type: room.status === 'syncing' ? 'match:cancelled' : 'opponent:left',
              roomId,
              reason:
                room.status === 'syncing'
                  ? 'Opponent cancelled before match start. No coins were charged.'
                  : 'Opponent left the match.',
            });
          }
          room.status = 'ended';
          cleanupRoom(roomId);
        }
        return;
      }

      if (type === 'ping') {
        safeSend(ws, { type: 'pong', ts: Date.now() });
      }
    });

    ws.on('close', () => {
      if (!boundPlayerId) return;
      const client = clientsByPlayer.get(boundPlayerId);
      if (client && client.ws === ws) {
        removeFromQueues(boundPlayerId);
        const roomId = client.roomId;
        if (roomId) {
          const room = rooms.get(roomId);
          if (room && room.status !== 'ended') {
            const p = room.players.find((pl) => pl.playerId === boundPlayerId);
            if (p) {
              p.connected = false;
              p.disconnectedAt = Date.now();
              const opp = room.players[p.seat === 0 ? 1 : 0];
              safeSend(clientsByPlayer.get(opp.playerId)?.ws, {
                type: 'opponent:disconnected',
                roomId,
                graceMs: DISCONNECT_GRACE_MS,
              });
              if (room.disconnectTimers[p.seat]) clearTimeout(room.disconnectTimers[p.seat]!);
              room.disconnectTimers[p.seat] = setTimeout(() => {
                if (room.status === 'ended' || p.connected) return;
                safeSend(clientsByPlayer.get(opp.playerId)?.ws, {
                  type: room.status === 'syncing' ? 'match:cancelled' : 'opponent:left',
                  roomId,
                  reason:
                    room.status === 'syncing'
                      ? 'Opponent disconnected before match start. No coins were charged.'
                      : 'Opponent disconnected and did not reconnect in time.',
                });
                room.status = 'ended';
                cleanupRoom(roomId);
              }, DISCONNECT_GRACE_MS);
            }
          }
        }
        clientsByPlayer.delete(boundPlayerId);
      }
    });
  });

  // Heartbeat keeps slow/mobile connections accurately tracked
  const heartbeat = setInterval(() => {
    for (const [playerId, client] of clientsByPlayer.entries()) {
      if (!client.isAlive) {
        client.ws.terminate();
        removeFromQueues(playerId);
        clientsByPlayer.delete(playerId);
        continue;
      }
      client.isAlive = false;
      try {
        client.ws.ping();
      } catch {
        client.ws.terminate();
      }
    }
  }, 10_000);

  wss.on('close', () => clearInterval(heartbeat));

  app.get('/api/health', (_req, res) => {
    let queuedPlayers = 0;
    for (const q of queues.values()) queuedPlayers += q.length;
    res.json({
      status: 'ok',
      app: '8 Ball King',
      wsPath: '/ws/pool',
      queuedPlayers,
      activeRooms: rooms.size,
      graphicsProfile: 'Canvas 2D / 3D Quaternion Shading (OpenGL ES safe, Low-Fallback included)',
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`8 Ball King server (HTTP + WS /ws/pool) running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
