import type { WebSocket } from '@fastify/websocket';
import type { RedisClient } from './redis.ts';

// Live chat delivery. Every API process keeps the sockets connected to it;
// events go through Redis pub/sub so a message saved by one process reaches
// a phone connected to another. The database is always written first, so a
// lost event only means the phone fetches the message on its next sync.

export type ChatEvent =
  | { type: 'message'; chatId: string; message: unknown }
  | { type: 'typing'; chatId: string }
  | { type: 'seen'; chatId: string; at: string }
  | { type: 'chat'; chatId: string };

const CHANNEL = 'chat:u:';
const KICK = '{"type":"kick"}';
const ONLINE_TTL = 70; // seconds; sockets refresh it every 30 s

export class ChatHub {
  private sockets = new Map<string, Set<WebSocket>>();
  // The sign-in (session family) each socket belongs to, so signing out one
  // phone closes only that phone's socket.
  private families = new WeakMap<WebSocket, string>();
  private sub: RedisClient | null = null;

  constructor(private redis: RedisClient) {}

  private async listen() {
    if (this.sub) return;
    this.sub = this.redis.duplicate();
    this.sub.on('error', () => undefined);
    await this.sub.psubscribe(`${CHANNEL}*`);
    this.sub.on('pmessage', (_p, channel, raw) => {
      const userId = channel.slice(CHANNEL.length);
      if (raw === KICK) return this.kick(userId);
      if (raw.startsWith('{"type":"kick-families"')) {
        try {
          const { families } = JSON.parse(raw) as { families: string[] };
          return this.kick(userId, new Set(families));
        } catch {
          return;
        }
      }
      const set = this.sockets.get(userId);
      if (!set) return;
      for (const ws of set) if (ws.readyState === ws.OPEN) ws.send(raw);
    });
  }

  async add(userId: string, ws: WebSocket, familyId?: string) {
    await this.listen();
    if (familyId) this.families.set(ws, familyId);
    let set = this.sockets.get(userId);
    if (!set) this.sockets.set(userId, (set = new Set()));
    // At most 3 live sockets per person (phone + a couple of reconnects); oldest goes.
    if (set.size >= 3) {
      const oldest = set.values().next().value;
      if (oldest) {
        set.delete(oldest);
        oldest.close(4001, 'replaced');
      }
    }
    set.add(ws);
    await this.markOnline(userId);
  }

  remove(userId: string, ws: WebSocket) {
    const set = this.sockets.get(userId);
    if (!set) return;
    set.delete(ws);
    if (!set.size) {
      this.sockets.delete(userId);
      this.redis.del(`online:${userId}`).catch(() => undefined);
    }
  }

  markOnline(userId: string) {
    return this.redis.set(`online:${userId}`, '1', 'EX', ONLINE_TTL).catch(() => undefined);
  }

  async isOnline(userId: string) {
    try {
      return (await this.redis.exists(`online:${userId}`)) === 1;
    } catch {
      return false;
    }
  }

  send(userId: string, event: ChatEvent) {
    return this.redis.publish(`${CHANNEL}${userId}`, JSON.stringify(event)).catch(() => 0);
  }

  /** Closes the user's sockets on every API process (account blocked or deleted). */
  kickEverywhere(userId: string) {
    return this.redis.publish(`${CHANNEL}${userId}`, KICK).catch(() => 0);
  }

  /** Closes the sockets of these sign-ins only (logout, password change on another phone). */
  kickFamilies(userId: string, familyIds: string[]) {
    if (!familyIds.length) return Promise.resolve(0);
    return this.redis.publish(`${CHANNEL}${userId}`, JSON.stringify({ type: 'kick-families', families: familyIds })).catch(() => 0);
  }

  private kick(userId: string, only?: Set<string>) {
    const set = this.sockets.get(userId);
    if (!set) return;
    for (const ws of [...set]) {
      if (only && !only.has(this.families.get(ws) ?? '')) continue;
      ws.close(4003, 'signed out');
      set.delete(ws);
    }
    if (!set.size) this.sockets.delete(userId);
  }

  async close() {
    for (const set of this.sockets.values()) for (const ws of set) ws.close(1001, 'server stopping');
    this.sockets.clear();
    if (this.sub) {
      this.sub.disconnect();
      this.sub = null;
    }
  }
}
