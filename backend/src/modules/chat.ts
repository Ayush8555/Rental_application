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
import { asDate, BOOK_AHEAD_DAYS, MAX_DAYS, OPEN, rentalDays, suggestRent, todayIst, ymd } from './rentals.ts';
import { DAY_MS } from '../lib/time.ts';
import { track } from '../services/activity.ts';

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
const rupeesText = (paise: number) => `₹${(paise / 100).toLocaleString('en-IN')}`;
const prettyDay = (d: Date) => d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

export function chatKey(deps: Deps) {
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
      // The dates the seeker last asked for from the item page, if any.
      request: c.requestStart && c.requestEnd ? { startDate: ymd(c.requestStart), endDate: ymd(c.requestEnd) } : null,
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
        track(deps, user.id, 'CHAT_START', { listingId, otherUserId: l.userId, chatId: chat.id });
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

    // Numbers stay out of chat, including one split over several messages:
    // every message the sender wrote in this chat in the last 10 minutes (up to
    // 30, about 4000 characters; see hasMobileNumber) is read together with this one.
    const prev = await deps.db.chatMessage.findMany({
      where: { chatId: id, senderId: user.id, createdAt: { gt: new Date(Date.now() - 10 * 60_000) } },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
    const earlier = prev.reverse().map((m) => decrypt(key, m.bodyEnc));
    if (hasMobileNumber(text, earlier)) throw badRequest(PHONE_BLOCKED_MESSAGE, 'PHONE_NOT_ALLOWED');

    const msg = await postMessage({ chat, me, otherId, sender: user, clientId: body.clientId, text });
    return serializeMessage(msg, user.id);
  });

  /** Saves a message, bumps the other person's unread count, and tells both sides. */
  async function postMessage(a: { chat: Chat; me: 'seeker' | 'owner'; otherId: string; sender: { id: string; name: string | null }; clientId: string; text: string; extra?: Prisma.ChatUpdateInput }) {
    const msg = await deps.db.$transaction(async (tx) => {
      const m = await tx.chatMessage.create({ data: { chatId: a.chat.id, senderId: a.sender.id, clientId: a.clientId, bodyEnc: encrypt(key, a.text), warn: scamHits(a.text).length > 0 } });
      await tx.chat.update({
        where: { id: a.chat.id },
        data: { lastMessageAt: m.createdAt, ...(a.me === 'seeker' ? { ownerUnread: { increment: 1 } } : { seekerUnread: { increment: 1 } }), ...a.extra },
      });
      return m;
    });
    await Promise.all([
      hub.send(a.otherId, { type: 'message', chatId: a.chat.id, message: serializeMessage(msg, a.otherId) }),
      // The sender's other devices.
      hub.send(a.sender.id, { type: 'message', chatId: a.chat.id, message: serializeMessage(msg, a.sender.id) }),
    ]);
    void pushIfAway(a.otherId, a.chat, firstName(a.sender));
    return msg;
  }

  // ------------------------------------------------------------ booking request from the item page

  app.post('/chats/:id/booking-request', { preHandler: [requireUser, appCheck] }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(idParams, req.params);
    const dayStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date like 2026-12-24');
    const body = parse(z.object({ clientId: z.uuid(), startDate: dayStr, endDate: dayStr }).strict(), req.body);
    const { chat, me, otherId } = await membership(deps, id, user.id);
    if (me !== 'seeker') throw forbidden('Only the person renting can ask to book', 'SEEKER_ONLY');

    const dup = await deps.db.chatMessage.findUnique({ where: { senderId_clientId: { senderId: user.id, clientId: body.clientId } } });
    if (dup) {
      if (dup.chatId !== id) throw badRequest('Message id already used', 'CLIENT_ID_REUSED');
      return serializeMessage(dup, user.id);
    }
    await enforceLimit(deps, 'chat-book', user.id, 10, 3600, 'You have sent a lot of booking requests. Please wait a little.');

    const listing = await deps.db.listing.findUnique({ where: { id: chat.listingId } });
    if (!listing || listing.status !== 'LIVE') throw badRequest('This item is not available to book right now', 'LISTING_GONE');
    const other = await deps.db.user.findUnique({ where: { id: otherId }, select: { status: true } });
    const b = await blockedBetween(deps, user.id, otherId);
    if (!other || other.status !== 'ACTIVE' || b.iBlocked || b.theyBlocked) throw forbidden("You can't message this person", 'CHAT_BLOCKED');

    const start = asDate(body.startDate), end = asDate(body.endDate), today = todayIst();
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || ymd(start) !== body.startDate || ymd(end) !== body.endDate) throw badRequest('Pick real dates', 'BAD_DATES');
    if (start < today) throw badRequest('The start date has already passed', 'BAD_DATES');
    if (end < start) throw badRequest('The return date must be after the start date', 'BAD_DATES');
    if (start.getTime() - today.getTime() > BOOK_AHEAD_DAYS * DAY_MS) throw badRequest(`Rentals can be booked up to ${BOOK_AHEAD_DAYS} days ahead`, 'BAD_DATES');
    const days = rentalDays(start, end);
    if (days > MAX_DAYS) throw badRequest(`A rental can be at most ${MAX_DAYS} days`, 'BAD_DATES');
    const clash = await deps.db.rental.findFirst({ where: { listingId: listing.id, status: { in: OPEN }, startDate: { lte: end }, endDate: { gte: start } }, select: { id: true } });
    if (clash) throw badRequest('Those dates are already booked. Pick other dates.', 'DATES_TAKEN');

    // The amounts come from the listing's own rates, worked out here, never from the app.
    const rent = suggestRent(listing, days);
    const lines = [
      `Booking request for "${listing.title}"`,
      `${prettyDay(start)} to ${prettyDay(end)} (${days} ${days === 1 ? 'day' : 'days'})`,
      `Rent ${rupeesText(rent)}${listing.depositPaise ? ` · Deposit ${rupeesText(listing.depositPaise)}` : ''}`,
      'Is it free on these dates?',
    ];
    const msg = await postMessage({ chat, me, otherId, sender: user, clientId: body.clientId, text: lines.join('\n'), extra: { requestStart: start, requestEnd: end } });
    track(deps, user.id, 'BOOKING_REQUEST', { listingId: chat.listingId, otherUserId: otherId, chatId: chat.id });
    return serializeMessage(msg, user.id);
  });

  async function pushIfAway(userId: string, chat: Chat, fromName: string) {
    const chatId = chat.id;
    if (await hub.isOnline(userId)) return;
    // One push per chat per 30 s, however many messages arrive.
    const fresh = await deps.redis.set(`chat-push:${chatId}:${userId}`, '1', 'EX', PUSH_GAP_SEC, 'NX').catch(() => null);
    if (fresh !== 'OK') return;
    const u = await deps.db.user.findUnique({ where: { id: userId }, select: { language: true, deviceTokens: { select: { fcmToken: true } } } });
    if (!u) return;
    const hi = u.language === 'hi';
    const item = await deps.db.listing.findUnique({ where: { id: chat.listingId }, select: { title: true } });
    const about = item?.title.slice(0, 60) ?? '';
    // The message text never goes to Google's push servers, only who it is from.
    await deps.notifier.sendPush(
      u.deviceTokens.map((d) => d.fcmToken),
      // Only who it is from and which item (the item title is public anyway).
      {
        title: hi ? `${fromName || 'किसी'} का संदेश` : `Message from ${fromName || 'someone'}`,
        body: about ? (hi ? `"${about}" के बारे में। पढ़ने के लिए खोलें` : `About "${about}". Open Quickett to read it`) : hi ? 'पढ़ने के लिए खोलें' : 'Open Quickett to read it',
        data: { type: 'CHAT', chatId },
      },
    );
  }

  app.post('/chats/:id/seen', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    const { id } = parse(idParams, req.params);
    await enforceLimit(deps, 'chat-seen', user.id, 300, 3600);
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
    await enforceLimit(deps, 'chat-typing', currentUser(req).id, 600, 3600);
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
    // The ticket names the sign-in too, so signing out that phone closes its socket.
    await deps.redis.set(`ws-ticket:${ticket}`, JSON.stringify({ u: user.id, f: req.sessionFamilyId }), 'EX', 30);
    return { ticket, expiresIn: 30 };
  });

  /** True while the account is active and this sign-in has a current, unrevoked session. */
  async function signInAlive(userId: string, familyId: string) {
    const live = await deps.db.session.findFirst({
      where: { userId, familyId, revokedAt: null, replacedById: null, expiresAt: { gt: new Date() }, user: { status: 'ACTIVE' } },
      select: { id: true },
    });
    return !!live;
  }

  await app.register(websocket, { options: { maxPayload: 1024 } });

  const frame = z.discriminatedUnion('type', [z.object({ type: z.literal('ping') }).strict(), z.object({ type: z.literal('typing'), chatId: z.uuid() }).strict()]);

  app.get('/ws', { websocket: true, config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }, async (socket, req: FastifyRequest) => {
    const ticket = (req.query as { ticket?: unknown }).ticket;
    const raw = typeof ticket === 'string' && ticket.length < 100 ? await deps.redis.getdel(`ws-ticket:${ticket}`) : null;
    let claim: { u?: unknown; f?: unknown } = {};
    try {
      claim = raw ? (JSON.parse(raw) as typeof claim) : {};
    } catch {
      claim = {};
    }
    const userId = typeof claim.u === 'string' ? claim.u : null;
    const familyId = typeof claim.f === 'string' ? claim.f : null;
    if (!userId || !familyId || !(await signInAlive(userId, familyId))) {
      socket.close(4401, 'bad ticket');
      return;
    }
    const user = { id: userId };
    await hub.add(user.id, socket, familyId);
    let bad = 0;
    let ticks = 0;
    const beat = setInterval(() => {
      void hub.markOnline(user.id);
      // Every 60 s: is this sign-in still valid? Catches a sign-out that the
      // instant kick missed (another process restarting, Redis blip).
      if (++ticks % 2 === 0) {
        void signInAlive(user.id, familyId)
          .then((ok) => {
            if (!ok) socket.close(4003, 'signed out');
          })
          .catch(() => undefined);
      }
    }, 30_000);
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
