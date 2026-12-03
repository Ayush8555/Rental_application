import { z } from 'zod';
import type { FastifyInstance } from 'fastify';
import type { Deps } from '../../deps.ts';
import { decrypt } from '../../lib/crypto.ts';
import { forbidden, notFound } from '../../lib/errors.ts';
import { parse } from '../../lib/validate.ts';
import { actorOf, requireAdmin, requireSuper } from '../../plugins/admin-session.ts';
import { enforceLimit } from '../../plugins/limits.ts';
import { ACTIVITY_KEEP_DAYS } from '../../services/activity.ts';
import { audit } from '../../services/audit.ts';
import type { Prisma } from '../../services/db.ts';
import { chatKey } from '../chat.ts';
import { idParams, pageQuery, paging, reason } from './common.ts';

const TYPES = [
  'LOGIN', 'LOGOUT', 'SEARCH', 'VIEW_ITEM', 'SAVE_ITEM', 'CHAT_START', 'BOOKING_REQUEST', 'WHATSAPP_TAP',
  'LISTING_CREATE', 'LISTING_EDIT', 'REPORT', 'PLAN_BUY', 'BOOST_BUY', 'ITEM_REQUEST',
] as const;

const DAY_MS = 86_400_000;

// Who and what an activity row points at, looked up in one go per page.
async function names(deps: Deps, listingIds: string[], userIds: string[], categoryIds: string[]) {
  const [listings, users, cats] = await Promise.all([
    listingIds.length ? deps.db.listing.findMany({ where: { id: { in: listingIds } }, select: { id: true, title: true, status: true, userId: true } }) : [],
    userIds.length ? deps.db.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true, status: true } }) : [],
    categoryIds.length ? deps.db.category.findMany({ where: { id: { in: categoryIds } }, select: { id: true, name: true } }) : [],
  ]);
  return {
    listing: new Map(listings.map((l) => [l.id, l])),
    user: new Map(users.map((u) => [u.id, { id: u.id, name: u.status === 'DELETED' ? 'Deleted account' : (u.name ?? 'No name yet') }])),
    category: new Map(cats.map((c) => [c.id, c.name])),
  };
}

const uniq = (xs: Array<string | null | undefined>) => [...new Set(xs.filter((x): x is string => !!x))];

/**
 * A chat counts as reported when one of its two people reported the other:
 * the person themselves (any chat between them), or the item this chat is about.
 * Only those chats can be opened by staff.
 */
async function reportedChats(deps: Deps, chats: Array<{ id: string; listingId: string; seekerId: string; ownerId: string }>) {
  if (!chats.length) return new Set<string>();
  const people = uniq(chats.flatMap((c) => [c.seekerId, c.ownerId]));
  const rows = await deps.db.report.findMany({ where: { reporterId: { in: people }, userId: { in: people } }, select: { reporterId: true, userId: true, listingId: true } });
  const out = new Set<string>();
  for (const c of chats) {
    const pair = [c.seekerId, c.ownerId];
    const hit = rows.some((r) => r.reporterId !== r.userId && pair.includes(r.reporterId) && pair.includes(r.userId!) && (r.listingId === null || r.listingId === c.listingId));
    if (hit) out.add(c.id);
  }
  return out;
}

export default async function adminActivityRoutes(app: FastifyInstance, deps: Deps) {
  async function mustExist(id: string) {
    const u = await deps.db.user.findUnique({ where: { id }, select: { id: true } });
    if (!u) throw notFound();
  }

  // ------------------------------------------------------------ timeline
  app.get('/admin/users/:id/activity', { preHandler: requireAdmin }, async (req) => {
    const { id } = parse(idParams, req.params);
    const q = parse(z.object({ ...pageQuery, type: z.enum(TYPES).optional() }).strict(), req.query);
    await mustExist(id);
    const where: Prisma.UserActivityWhereInput = { userId: id, ...(q.type ? { type: q.type } : {}) };
    const [rows, total] = await Promise.all([
      deps.db.userActivity.findMany({ where, orderBy: { createdAt: 'desc' }, ...paging(q) }),
      deps.db.userActivity.count({ where }),
    ]);
    const n = await names(deps, uniq(rows.map((r) => r.listingId)), uniq(rows.map((r) => r.otherUserId)), uniq(rows.map((r) => r.categoryId)));
    return {
      total,
      page: q.page,
      pageSize: q.pageSize,
      keepDays: ACTIVITY_KEEP_DAYS,
      items: rows.map((r) => {
        const l = r.listingId ? n.listing.get(r.listingId) : undefined;
        return {
          id: r.id,
          type: r.type,
          at: r.createdAt.toISOString(),
          listing: l ? { id: l.id, title: l.title, status: l.status } : null,
          other: r.otherUserId ? (n.user.get(r.otherUserId) ?? null) : null,
          query: r.query,
          category: r.categoryId ? (n.category.get(r.categoryId) ?? null) : null,
          resultCount: r.resultCount,
          // Enough to tell phones apart, not the device id itself.
          device: r.deviceId ? `…${r.deviceId.slice(-4)}` : null,
        };
      }),
    };
  });

  // ------------------------------------------------------------ what they look for
  app.get('/admin/users/:id/interests', { preHandler: requireAdmin }, async (req) => {
    const { id } = parse(idParams, req.params);
    parse(z.object({}).strict(), req.query);
    await mustExist(id);
    const since = new Date(Date.now() - 30 * DAY_MS);
    const [byType, lastLogin, searches, cats, items] = await Promise.all([
      deps.db.userActivity.groupBy({ by: ['type'], where: { userId: id, createdAt: { gte: since } }, _count: { _all: true } }),
      deps.db.userActivity.findFirst({ where: { userId: id, type: 'LOGIN' }, orderBy: { createdAt: 'desc' }, select: { createdAt: true } }),
      deps.db.userActivity.groupBy({
        by: ['query'],
        where: { userId: id, type: 'SEARCH', query: { not: null } },
        _count: { _all: true },
        _max: { createdAt: true },
        orderBy: { _count: { query: 'desc' } },
        take: 10,
      }),
      deps.db.userActivity.groupBy({
        by: ['categoryId'],
        where: { userId: id, categoryId: { not: null }, type: { in: ['SEARCH', 'VIEW_ITEM', 'SAVE_ITEM', 'ITEM_REQUEST'] } },
        _count: { _all: true },
        orderBy: { _count: { categoryId: 'desc' } },
        take: 6,
      }),
      deps.db.userActivity.groupBy({
        by: ['listingId', 'type'],
        where: { userId: id, listingId: { not: null }, type: { in: ['VIEW_ITEM', 'SAVE_ITEM', 'CHAT_START', 'BOOKING_REQUEST', 'WHATSAPP_TAP'] } },
        _count: { _all: true },
        _max: { createdAt: true },
      }),
    ]);

    // One row per item, strongest signal first (booked > chatted > WhatsApp > saved > viewed).
    const per = new Map<string, { views: number; saved: boolean; chatted: boolean; booked: boolean; whatsapp: boolean; lastAt: Date }>();
    for (const g of items) {
      const k = g.listingId!;
      const row = per.get(k) ?? { views: 0, saved: false, chatted: false, booked: false, whatsapp: false, lastAt: new Date(0) };
      if (g.type === 'VIEW_ITEM') row.views += g._count._all;
      if (g.type === 'SAVE_ITEM') row.saved = true;
      if (g.type === 'CHAT_START') row.chatted = true;
      if (g.type === 'BOOKING_REQUEST') row.booked = true;
      if (g.type === 'WHATSAPP_TAP') row.whatsapp = true;
      if (g._max.createdAt && g._max.createdAt > row.lastAt) row.lastAt = g._max.createdAt;
      per.set(k, row);
    }
    const score = (r: { views: number; saved: boolean; chatted: boolean; booked: boolean; whatsapp: boolean }) =>
      (r.booked ? 1000 : 0) + (r.chatted ? 300 : 0) + (r.whatsapp ? 200 : 0) + (r.saved ? 100 : 0) + Math.min(r.views, 99);
    const top = [...per.entries()].sort((a, b) => score(b[1]) - score(a[1]) || b[1].lastAt.getTime() - a[1].lastAt.getTime()).slice(0, 20);
    const n = await names(deps, top.map(([k]) => k), [], uniq(cats.map((c) => c.categoryId)));
    const owners = await names(deps, [], uniq(top.map(([k]) => n.listing.get(k)?.userId)), []);

    const count = (t: (typeof TYPES)[number]) => byType.find((b) => b.type === t)?._count._all ?? 0;
    return {
      lastLoginAt: lastLogin?.createdAt.toISOString() ?? null,
      last30: { logins: count('LOGIN'), searches: count('SEARCH'), views: count('VIEW_ITEM'), chats: count('CHAT_START'), bookings: count('BOOKING_REQUEST') },
      topSearches: searches.map((s) => ({ query: s.query!, count: s._count._all, lastAt: s._max.createdAt?.toISOString() ?? null })),
      topCategories: cats.map((c) => ({ name: n.category.get(c.categoryId!) ?? '—', count: c._count._all })),
      items: top
        .filter(([k]) => n.listing.has(k))
        .map(([k, r]) => {
          const l = n.listing.get(k)!;
          return { listing: { id: l.id, title: l.title, status: l.status }, owner: owners.user.get(l.userId) ?? null, ...r, lastAt: r.lastAt.toISOString() };
        }),
    };
  });

  // ------------------------------------------------------------ chats (who and which item; no text)
  app.get('/admin/users/:id/chats', { preHandler: requireAdmin }, async (req) => {
    const { id } = parse(idParams, req.params);
    const q = parse(z.object({ ...pageQuery }).strict(), req.query);
    await mustExist(id);
    const where: Prisma.ChatWhereInput = { OR: [{ seekerId: id }, { ownerId: id }] };
    const [rows, total] = await Promise.all([
      deps.db.chat.findMany({
        where,
        orderBy: [{ lastMessageAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }],
        ...paging(q),
        include: {
          listing: { select: { id: true, title: true, status: true } },
          seeker: { select: { id: true, name: true, status: true } },
          owner: { select: { id: true, name: true, status: true } },
          _count: { select: { messages: true } },
        },
      }),
      deps.db.chat.count({ where }),
    ]);
    const reported = await reportedChats(deps, rows);
    const who = (u: { id: string; name: string | null; status: string }) => ({ id: u.id, name: u.status === 'DELETED' ? 'Deleted account' : (u.name ?? 'No name yet') });
    return {
      total,
      page: q.page,
      pageSize: q.pageSize,
      items: rows.map((c) => ({
        id: c.id,
        role: c.seekerId === id ? 'SEEKER' : 'OWNER',
        other: who(c.seekerId === id ? c.owner : c.seeker),
        listing: c.listing,
        messages: c._count.messages,
        startedAt: c.createdAt.toISOString(),
        lastMessageAt: c.lastMessageAt?.toISOString() ?? null,
        reported: reported.has(c.id),
      })),
    };
  });

  // ------------------------------------------------------------ read a reported chat
  // Super admin only, with a reason, written to the audit log. Chats nobody
  // reported stay closed to staff.
  app.post('/admin/chats/:id/read', { preHandler: requireSuper }, async (req) => {
    const { id } = parse(idParams, req.params);
    const body = parse(z.object({ why: reason, page: z.number().int().min(1).max(1000).default(1) }).strict(), req.body);
    await enforceLimit(deps, 'adm-chat-read', req.admin!.id, 30, 3600, 'You have opened many chats. Try again in a while.');
    const chat = await deps.db.chat.findUnique({
      where: { id },
      include: { listing: { select: { id: true, title: true } }, seeker: { select: { id: true, name: true } }, owner: { select: { id: true, name: true } } },
    });
    if (!chat) throw notFound();
    if (!(await reportedChats(deps, [chat])).has(chat.id)) throw forbidden('Only chats where one person reported the other can be opened.', 'CHAT_NOT_REPORTED');
    const pageSize = 50;
    const [rows, total] = await Promise.all([
      deps.db.chatMessage.findMany({ where: { chatId: id }, orderBy: { createdAt: 'desc' }, skip: (body.page - 1) * pageSize, take: pageSize }),
      deps.db.chatMessage.count({ where: { chatId: id } }),
    ]);
    await audit(deps.db, actorOf(req), 'chat.read', 'Chat', id, null, { why: body.why, page: body.page });
    const key = chatKey(deps);
    return {
      listing: chat.listing,
      seeker: { id: chat.seeker.id, name: chat.seeker.name },
      owner: { id: chat.owner.id, name: chat.owner.name },
      total,
      page: body.page,
      pageSize,
      // Oldest first on screen.
      items: rows.reverse().map((m) => ({
        id: m.id,
        from: m.senderId === chat.seekerId ? 'SEEKER' : 'OWNER',
        text: decrypt(key, m.bodyEnc),
        warn: m.warn,
        at: m.createdAt.toISOString(),
      })),
    };
  });
}
