import { z } from 'zod';
import type { FastifyInstance } from 'fastify';
import type { Deps } from '../deps.ts';
import { currentUser, requireUser } from '../plugins/auth.ts';
import { enforceLimit } from '../plugins/limits.ts';
import { clampLimit, decodeCursor, encodeCursor } from '../lib/cursor.ts';
import { parse } from '../lib/validate.ts';
import { Prisma } from '../services/db.ts';

export default async function notificationRoutes(app: FastifyInstance, deps: Deps) {
  app.get('/notifications', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    const q = parse(z.object({ cursor: z.string().max(200).optional(), limit: z.coerce.number().int().optional() }).strict(), req.query);
    const take = clampLimit(q.limit);
    const offset = decodeCursor(q.cursor);
    const [rows, unread] = await Promise.all([
      deps.db.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' }, skip: offset, take: take + 1 }),
      deps.db.notification.count({ where: { userId: user.id, readAt: null } }),
    ]);
    return {
      unread,
      items: rows.slice(0, take).map((n) => ({ id: n.id, type: n.type, title: n.title, body: n.body, data: n.data, read: !!n.readAt, createdAt: n.createdAt })),
      nextCursor: rows.length > take ? encodeCursor(offset + take) : null,
    };
  });

  app.post('/notifications/read', { preHandler: requireUser }, async (req) => {
    const body = parse(z.object({ ids: z.array(z.uuid()).max(50).optional(), all: z.boolean().optional() }).strict(), req.body);
    const userId = currentUser(req).id;
    await enforceLimit(deps, 'notif-read', userId, 300, 3600);
    await deps.db.notification.updateMany({
      where: { userId, readAt: null, ...(body.all ? {} : { id: { in: body.ids ?? [] } }) },
      data: { readAt: new Date() },
    });
    return { ok: true };
  });

  app.post('/devices', { preHandler: requireUser }, async (req) => {
    const user = currentUser(req);
    await enforceLimit(deps, 'devices', user.id, 20, 3600);
    const body = parse(z.object({ fcmToken: z.string().min(20).max(4096), platform: z.enum(['android', 'ios']) }).strict(), req.body);
    // A token belongs to one phone. It moves to another account only when its
    // owner has no live sign-in on that phone any more (they signed out, or the
    // session ended). Anything else answers ok and changes nothing, so a
    // stranger who got hold of a token cannot take over the notifications,
    // even by sending that phone's device id. The phone recorded for the token
    // comes from the caller's session, never from the X-Device-Id header.
    const session = req.sessionId ? await deps.db.session.findUnique({ where: { id: req.sessionId }, select: { deviceId: true } }) : null;
    const myDevice = session?.deviceId ?? null;
    const existing = await deps.db.deviceToken.findUnique({ where: { fcmToken: body.fcmToken } });
    if (!existing) {
      try {
        await deps.db.deviceToken.create({ data: { userId: user.id, fcmToken: body.fcmToken, platform: body.platform, deviceId: myDevice } });
      } catch (e) {
        // Two registrations at once: the first one wins.
        if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')) throw e;
      }
    } else if (existing.userId === user.id) {
      await deps.db.deviceToken.update({ where: { id: existing.id }, data: { platform: body.platform, deviceId: myDevice ?? existing.deviceId } });
    } else {
      const live = { revokedAt: null, replacedById: null, expiresAt: { gt: new Date() } };
      const ownerOnThatPhone = await deps.db.session.count({
        where: { userId: existing.userId, ...live, ...(existing.deviceId ? { deviceId: existing.deviceId } : {}) },
      });
      if (!ownerOnThatPhone) {
        await deps.db.deviceToken.updateMany({ where: { id: existing.id, userId: existing.userId }, data: { userId: user.id, platform: body.platform, deviceId: myDevice } });
      }
      // Else: left with its owner. Same answer either way, so nothing is learned about the token.
    }
    const count = await deps.db.deviceToken.count({ where: { userId: user.id } });
    if (count > 5) {
      const old = await deps.db.deviceToken.findMany({ where: { userId: user.id }, orderBy: { updatedAt: 'asc' }, take: count - 5 });
      await deps.db.deviceToken.deleteMany({ where: { id: { in: old.map((o) => o.id) } } });
    }
    return { ok: true };
  });

  app.delete('/devices/:token', { preHandler: requireUser }, async (req) => {
    const { token } = parse(z.object({ token: z.string().min(20).max(4096) }).strict(), req.params);
    await enforceLimit(deps, 'devices', currentUser(req).id, 20, 3600);
    await deps.db.deviceToken.deleteMany({ where: { userId: currentUser(req).id, fcmToken: token } });
    return { ok: true };
  });
}
