import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import websocket from '@fastify/websocket';
import type { Deps } from '../deps.ts';
import { isLive } from '../config/env.ts';
import { requireUser, currentUser, makeAppCheckGuard } from '../plugins/auth.ts';
import { enforceLimit } from '../plugins/limits.ts';
import { badRequest, forbidden, notFound } from '../lib/errors.ts';
import { decrypt, encrypt, sha256 } from '../lib/crypto.ts';
import { clampLimit, decodeCursor, encodeCursor } from '../lib/cursor.ts';
import { hasMobileNumber } from '../lib/phone-guard.ts';
import { scamHits, stripHtml } from '../lib/text-filter.ts';
import { parse } from '../lib/validate.ts';
import { Prisma, type Chat, type ChatMessage, type User } from '../services/db.ts';
import { imageUrl, ratingOf } from './serializers.ts';

// In-app chat between a seeker and the owner of a listing (docs/CHAT_PLAN.md).
// Every route checks that the caller is one of the two people in the chat;
// anyone else gets 404, so chat ids cannot be probed.

const MAX_TEXT = 1000;
const NEW_CHATS_PER_DAY = 20;
const MESSAGES_PER_MIN = 30;
const PUSH_GAP_SEC = 30;

export const PHONE_BLOCKED_MESSAGE = "Mobile numbers can't be sent in chat. Keep the conversation here, it keeps both of you safe.";

const idParams = z.object({ id: z.uuid() }).strict();
const firstName = (u: Pick<User, 'name'>) => u.name?.trim().split(/\s+/)[0] ?? '';

function chatKey(deps: Deps) {
  // Live servers must set CHAT_DATA_KEY (config refuses to start without it).
  // Locally a key is derived so nobody has to set one up to try chat.
  if (deps.env.CHAT_DATA_KEY) return deps.env.CHAT_DATA_KEY;
  if (isLive(deps.env)) throw new Error('CHAT_DATA_KEY missing');
  return Buffer.from(sha256(`chat:${deps.env.TOTP_ENC_KEY}`), 'hex').toString('base64');
}

/** Plain text only: no HTML, no control characters, tidy spaces, max length. */
export function cleanChatText(raw: string) {
  return stripHtml(raw)
    // control characters (except new line and tab) and invisible format characters such as RTL overrides
    .replace(/[^\P{Cc}\n\t]/gu, '')
    .replace(/[\u200B\u200C\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, MAX_TEXT);
}

type Member = { chat: Chat; me: 'seeker' | 'owner'; otherId: string };

async function membership(deps: Deps, chatId: string, userId: string): Promise<Member> {
  const chat = await deps.db.chat.findUnique({ where: { id: chatId } });
  if (!chat || (chat.seekerId !== userId && chat.ownerId !== userId)) throw notFound('Chat not found', 'CHAT_NOT_FOUND');
  const me = chat.seekerId === userId ? 'seeker' : 'owner';
  return { chat, me, otherId: me === 'seeker' ? chat.ownerId : chat.seekerId };
}

async function blockedBetween(deps: Deps, a: string, b: string) {
  const rows = await deps.db.block.findMany({ where: { OR: [{ blockerId: a, blockedId: b }, { blockerId: b, blockedId: a }] }, select: { blockerId: true } });
  return { iBlocked: rows.some((r) => r.blockerId === a), theyBlocked: rows.some((r) => r.blockerId === b) };
}

export default async function chatRoutes(app: FastifyInstance, deps: Deps) {
  const appCheck = makeAppCheckGuard(deps);
  const key = chatKey(deps);
  const hub = deps.chatHub;

  const serializeMessage = (m: ChatMessage, viewerId: string) => ({
    id: m.id,
    chatId: m.chatId,
    mine: m.senderId === viewerId,
    // clientId only goes back to the sender, so their phone can match its pending bubble.
    clientId: m.senderId === viewerId ? m.clientId : null,
    text: decrypt(key, m.bodyEnc),
    warn: m.warn && m.senderId !== viewerId,
    createdAt: m.createdAt.toISOString(),
    seenAt: m.seenAt?.toISOString() ?? null,
  });

  const chatInclude = {
    listing: { select: { id: true, title: true, status: true, rentDayPaise: true, rentWeekPaise: true, rentMonthPaise: true, images: { orderBy: { sortOrder: 'asc' as const }, take: 1 } } },
    seeker: { select: { id: true, name: true, idVerified: true, status: true, ratingSum: true, ratingCount: true } },
    owner: { select: { id: true, name: true, idVerified: true, status: true, ratingSum: true, ratingCount: true } },
    messages: { orderBy: { createdAt: 'desc' as const }, take: 1 },
  } satisfies Prisma.ChatInclude;
  type FullChat = Prisma.ChatGetPayload<{ include: typeof chatInclude }>;

  async function serializeChat(c: FullChat, viewerId: string) {
    const me = c.seekerId === viewerId ? 'seeker' : 'owner';
    const other = me === 'seeker' ? c.owner : c.seeker;
    const last = c.messages[0];
    const img = c.listing.images[0];
    const blocks = await blockedBetween(deps, viewerId, other.id);
    return {
      id: c.id,
      role: me,
      listing: {
        id: c.listing.id,
        title: c.listing.title,
        status: c.listing.status,
        rentDayPaise: c.listing.rentDayPaise,
        rentWeekPaise: c.listing.rentWeekPaise,
        rentMonthPaise: c.listing.rentMonthPaise,
        thumbnail: img ? await imageUrl(deps.storage, img.storageKey) : null,
      },
      // First name and the verified mark only. Never the phone number.
      other: { id: other.id, firstName: firstName(other), idVerified: other.idVerified, rating: ratingOf(other) },
      unread: me === 'seeker' ? c.seekerUnread : c.ownerUnread,
      lastMessage: last ? { text: decrypt(key, last.bodyEnc), mine: last.senderId === viewerId, createdAt: last.createdAt.toISOString(), seen: !!last.seenAt } : null,
      lastMessageAt: c.lastMessageAt?.toISOString() ?? null,
      canSend: !blocks.iBlocked && !blocks.theyBlocked && other.status === 'ACTIVE',
      iBlocked: blocks.iBlocked,
    };
  }

  // ------------------------------------------------------------ start or reopen

  app.post('/chats', { preHandler: [requireUser, appCheck] }, async (req) => {
    const user = currentUser(req);
    const { listingId } = parse(z.object({ listingId: z.uuid() }).strict(), req.body);
    const l = await deps.db.listing.findUnique({ where: { id: listingId }, include: { city: true, user: { select: { id: true, status: true } } } });
    if (!l || !['LIVE', 'RENTED_OUT'].includes(l.status) || !l.city.isOpen || l.user.status !== 'ACTIVE') throw notFound('This item is no longer available', 'LISTING_GONE');
    if (l.userId === user.id) throw badRequest('This is your own item', 'OWN_LISTING');
    const b = await blockedBetween(deps, user.id, l.userId);
    if (b.iBlocked || b.theyBlocked) throw forbidden("You can't message this person", 'CHAT_BLOCKED');

    let chat = await deps.db.chat.findUnique({ where: { listingId_seekerId: { listingId, seekerId: user.id } } });
    if (!chat) {
      await enforceLimit(deps, 'chat-new', user.id, NEW_CHATS_PER_DAY, 24 * 3600, 'You have started a lot of chats today. Please try again tomorrow.');
      try {
        chat = await deps.db.chat.create({ data: { listingId, seekerId: user.id, ownerId: l.userId } });
      } catch (e) {
        // Two taps at once: the unique index lets only one through; use it.
        if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')) throw e;
        chat = await deps.db.chat.findUniqueOrThrow({ where: { listingId_seekerId: { listingId, seekerId: user.id } } });
      }
    }
    const full = await deps.db.chat.findUniqueOrThrow({ where: { id: chat.id }, include: chatInclude });
    return serializeChat(full, user.id);
  });

  // ------------------------------------------------------------ inbox

  app.get('/chats', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    const q = parse(z.object({ cursor: z.string().max(200).optional(), limit: z.coerce.number().int().optional() }).strict(), req.query);
    const take = clampLimit(q.limit);
    const skip = decodeCursor(q.cursor);
    const where: Prisma.ChatWhereInput = { OR: [{ seekerId: user.id }, { ownerId: user.id }], lastMessageAt: { not: null } };
    const [rows, unread] = await Promise.all([
      deps.db.chat.findMany({ where, orderBy: { lastMessageAt: 'desc' }, skip, take: take + 1, include: chatInclude }),
      unreadTotal(user.id),
    ]);
    return {
      items: await Promise.all(rows.slice(0, take).map((c) => serializeChat(c, user.id))),
      unread,
      nextCursor: rows.length > take ? encodeCursor(skip + take) : null,
    };
  });

  async function unreadTotal(userId: string) {
    const [a, b] = await Promise.all([
      deps.db.chat.aggregate({ where: { seekerId: userId }, _sum: { seekerUnread: true } }),
      deps.db.chat.aggregate({ where: { ownerId: userId }, _sum: { ownerUnread: true } }),
    ]);
    return (a._sum.seekerUnread ?? 0) + (b._sum.ownerUnread ?? 0);
  }

  app.get('/chats/unread', { preHandler: requireUser }, async (req) => ({ unread: await unreadTotal(currentUser(req).id) }));

  app.get('/chats/:id', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(idParams, req.params);
    await membership(deps, id, user.id);
    return serializeChat(await deps.db.chat.findUniqueOrThrow({ where: { id }, include: chatInclude }), user.id);
  });

  // ------------------------------------------------------------ messages

  app.get('/chats/:id/messages', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(idParams, req.params);
    const q = parse(z.object({ before: z.uuid().optional(), after: z.uuid().optional(), limit: z.coerce.number().int().optional() }).strict(), req.query);
    await membership(deps, id, user.id);
    const take = clampLimit(q.limit, 30);
    const pivotId = q.before ?? q.after;
    const pivot = pivotId ? await deps.db.chatMessage.findFirst({ where: { id: pivotId, chatId: id } }) : null;
    if (pivotId && !pivot) throw badRequest('Unknown message', 'BAD_CURSOR');
    if (q.after && pivot) {
      // Catch-up after reconnect: everything newer, oldest first.
      const rows = await deps.db.chatMessage.findMany({ where: { chatId: id, createdAt: { gt: pivot.createdAt } }, orderBy: { createdAt: 'asc' }, take: take + 1 });
      return { items: rows.slice(0, take).map((m) => serializeMessage(m, user.id)), hasMore: rows.length > take };
    }
    const rows = await deps.db.chatMessage.findMany({
      where: { chatId: id, ...(pivot ? { createdAt: { lt: pivot.createdAt } } : {}) },
      orderBy: { createdAt: 'desc' },
      take: take + 1,
    });
    return { items: rows.slice(0, take).reverse().map((m) => serializeMessage(m, user.id)), hasMore: rows.length > take };
  });

  app.post('/chats/:id/messages', { preHandler: [requireUser, appCheck] }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(idParams, req.params);
    const body = parse(z.object({ clientId: z.uuid(), text: z.string().max(MAX_TEXT * 2) }).strict(), req.body);
    const { chat, me, otherId } = await membership(deps, id, user.id);

    // A retry of something already saved: hand back the saved copy.
    const dup = await deps.db.chatMessage.findUnique({ where: { senderId_clientId: { senderId: user.id, clientId: body.clientId } } });
    if (dup) {
      if (dup.chatId !== id) throw badRequest('Message id already used', 'CLIENT_ID_REUSED');
      return serializeMessage(dup, user.id);
    }

    const text = cleanChatText(body.text);
    if (!text) throw badRequest('Type a message first', 'EMPTY_MESSAGE');
    await enforceLimit(deps, 'chat-msg', user.id, MESSAGES_PER_MIN, 60, 'You are sending messages very fast. Please wait a moment.');

    const other = await deps.db.user.findUnique({ where: { id: otherId }, select: { id: true, status: true, name: true } });
    const b = await blockedBetween(deps, user.id, otherId);
    if (!other || other.status !== 'ACTIVE' || b.iBlocked || b.theyBlocked) throw forbidden("You can't message this person", 'CHAT_BLOCKED');

    // Numbers stay out of chat, including one split over two messages.
    const prev = await deps.db.chatMessage.findFirst({
      where: { chatId: id, senderId: user.id, createdAt: { gt: new Date(Date.now() - 10 * 60_000) } },
      orderBy: { createdAt: 'desc' },
    });
    if (hasMobileNumber(text, prev ? decrypt(key, prev.bodyEnc) : null)) throw badRequest(PHONE_BLOCKED_MESSAGE, 'PHONE_NOT_ALLOWED');

    const msg = await deps.db.$transaction(async (tx) => {
      const m = await tx.chatMessage.create({ data: { chatId: id, senderId: user.id, clientId: body.clientId, bodyEnc: encrypt(key, text), warn: scamHits(text).length > 0 } });
      await tx.chat.update({
        where: { id },
        data: { lastMessageAt: m.createdAt, ...(me === 'seeker' ? { ownerUnread: { increment: 1 } } : { seekerUnread: { increment: 1 } }) },
      });
      return m;
    });

    await Promise.all([
      hub.send(otherId, { type: 'message', chatId: id, message: serializeMessage(msg, otherId) }),
      // The sender's other devices.
      hub.send(user.id, { type: 'message', chatId: id, message: serializeMessage(msg, user.id) }),
    ]);
    void pushIfAway(otherId, chat.id, firstName(user));
    return serializeMessage(msg, user.id);
  });

  async function pushIfAway(userId: string, chatId: string, fromName: string) {
    if (await hub.isOnline(userId)) return;
    // One push per chat per 30 s, however many messages arrive.
    const fresh = await deps.redis.set(`chat-push:${chatId}:${userId}`, '1', 'EX', PUSH_GAP_SEC, 'NX').catch(() => null);
    if (fresh !== 'OK') return;
    const u = await deps.db.user.findUnique({ where: { id: userId }, select: { language: true, deviceTokens: { select: { fcmToken: true } } } });
    if (!u) return;
    const hi = u.language === 'hi';
    // The message text never goes to Google's push servers, only who it is from.
    await deps.notifier.sendPush(
      u.deviceTokens.map((d) => d.fcmToken),
      { title: hi ? `${fromName || 'किसी'} का संदेश` : `Message from ${fromName || 'someone'}`, body: hi ? 'पढ़ने के लिए खोलें' : 'Open RentNook to read it', data: { type: 'CHAT', chatId } },
    );
  }

  app.post('/chats/:id/seen', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(idParams, req.params);
    const { me, otherId } = await membership(deps, id, user.id);
    const at = new Date();
    const r = await deps.db.chatMessage.updateMany({ where: { chatId: id, senderId: otherId, seenAt: null }, data: { seenAt: at } });
    await deps.db.chat.update({ where: { id }, data: me === 'seeker' ? { seekerUnread: 0 } : { ownerUnread: 0 } });
    if (r.count) await hub.send(otherId, { type: 'seen', chatId: id, at: at.toISOString() });
    return { ok: true };
  });

  async function typing(userId: string, chatId: string) {
    const { otherId } = await membership(deps, chatId, userId);
    const b = await blockedBetween(deps, userId, otherId);
    if (b.iBlocked || b.theyBlocked) return;
    // At most one "typing" every 2 s per chat, so nobody can flood the other side.
    const fresh = await deps.redis.set(`typing:${chatId}:${userId}`, '1', 'PX', 2000, 'NX').catch(() => null);
    if (fresh === 'OK') await hub.send(otherId, { type: 'typing', chatId });
  }

  app.post('/chats/:id/typing', { preHandler: requireUser }, async (req) => {
    const { id } = parse(idParams, req.params);
    await typing(currentUser(req).id, id);
    return { ok: true };
  });

  // ------------------------------------------------------------ live socket

  // The access token never goes in a URL (URLs end up in logs). The phone
  // swaps it for a one-time ticket that lives 30 seconds.
  app.post('/chat/ws-ticket', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    await enforceLimit(deps, 'ws-ticket', user.id, 20, 60);
    const ticket = randomBytes(24).toString('base64url');
    await deps.redis.set(`ws-ticket:${ticket}`, user.id, 'EX', 30);
    return { ticket, expiresIn: 30 };
  });

  await app.register(websocket, { options: { maxPayload: 1024 } });

  const frame = z.discriminatedUnion('type', [z.object({ type: z.literal('ping') }).strict(), z.object({ type: z.literal('typing'), chatId: z.uuid() }).strict()]);

  app.get('/ws', { websocket: true, config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }, async (socket, req: FastifyRequest) => {
    const ticket = (req.query as { ticket?: unknown }).ticket;
    const userId = typeof ticket === 'string' && ticket.length < 100 ? await deps.redis.getdel(`ws-ticket:${ticket}`) : null;
    const user = userId ? await deps.db.user.findUnique({ where: { id: userId }, select: { id: true, status: true } }) : null;
    if (!user || user.status !== 'ACTIVE') {
      socket.close(4401, 'bad ticket');
      return;
    }
    await hub.add(user.id, socket);
    let bad = 0;
    const beat = setInterval(() => void hub.markOnline(user.id), 30_000);
    socket.on('message', (raw: Buffer) => {
      let ok = false;
      try {
        const f = frame.safeParse(JSON.parse(raw.toString()));
        if (f.success) {
          ok = true;
          if (f.data.type === 'ping') socket.send('{"type":"pong"}');
          else void typing(user.id, f.data.chatId).catch(() => undefined);
        }
      } catch {
        // not JSON
      }
      if (!ok && ++bad >= 5) socket.close(4400, 'bad frames');
    });
    socket.on('close', () => {
      clearInterval(beat);
      hub.remove(user.id, socket);
    });
    socket.send(JSON.stringify({ type: 'ready' }));
  });

  app.addHook('onClose', async () => hub.close());
}
