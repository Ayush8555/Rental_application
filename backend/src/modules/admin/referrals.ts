import { z } from 'zod';
import type { FastifyInstance } from 'fastify';
import type { Deps } from '../../deps.ts';
import { actorOf, requireAdmin } from '../../plugins/admin-session.ts';
import { badRequest, notFound } from '../../lib/errors.ts';
import { maskPhone } from '../../lib/phone.ts';
import { parse } from '../../lib/validate.ts';
import { audit } from '../../services/audit.ts';
import type { Prisma } from '../../services/db.ts';
import { idParams, pageQuery, paging, reason } from './common.ts';

// "Invite listers": who brought whom, and whether the free days were given.
// Numbers are masked; the referral code is shown because it is public anyway.
export default async function adminReferralRoutes(app: FastifyInstance, deps: Deps) {
  app.get('/admin/referrals', { preHandler: requireAdmin }, async (req) => {
    const q = parse(
      z.object({ ...pageQuery, status: z.enum(['PENDING', 'REWARDED', 'CAPPED', 'VOID']).optional(), q: z.string().trim().max(60).optional() }).strict(),
      req.query,
    );
    const who = q.q ? { OR: [{ referrer: { name: { contains: q.q, mode: 'insensitive' as const } } }, { referee: { name: { contains: q.q, mode: 'insensitive' as const } } }, { referrer: { referralCode: q.q.toUpperCase() } }] } : {};
    const where: Prisma.ReferralWhereInput = { status: q.status, ...who };
    const person = { select: { id: true, name: true, phone: true, referralCode: true, isLister: true } };
    const [rows, total, byStatus, daysGiven, top] = await Promise.all([
      deps.db.referral.findMany({ where, orderBy: { createdAt: 'desc' }, ...paging(q), include: { referrer: person, referee: person } }),
      deps.db.referral.count({ where }),
      deps.db.referral.groupBy({ by: ['status'], _count: { _all: true } }),
      deps.db.referral.aggregate({ where: { status: 'REWARDED' }, _sum: { rewardDays: true } }),
      deps.db.referral.groupBy({ by: ['referrerId'], where: { status: 'REWARDED' }, _count: { _all: true }, orderBy: { _count: { referrerId: 'desc' } }, take: 5 }),
    ]);
    const topUsers = await deps.db.user.findMany({ where: { id: { in: top.map((t) => t.referrerId) } }, select: { id: true, name: true, referralCode: true } });
    const out = (u: { id: string; name: string | null; phone: string; referralCode: string; isLister: boolean }) => ({ id: u.id, name: u.name, phoneMasked: maskPhone(u.phone), code: u.referralCode, isLister: u.isLister });
    const counts = Object.fromEntries(byStatus.map((s) => [s.status, s._count._all]));
    return {
      total,
      stats: { pending: counts.PENDING ?? 0, rewarded: counts.REWARDED ?? 0, capped: counts.CAPPED ?? 0, void: counts.VOID ?? 0, daysGiven: daysGiven._sum.rewardDays ?? 0 },
      top: top.map((t) => { const u = topUsers.find((x) => x.id === t.referrerId); return { id: t.referrerId, name: u?.name ?? null, code: u?.referralCode ?? '', rewarded: t._count._all }; }),
      items: rows.map((r) => ({ id: r.id, status: r.status, rewardDays: r.rewardDays, createdAt: r.createdAt, rewardedAt: r.rewardedAt, referrer: out(r.referrer), referee: out(r.referee) })),
    };
  });

  // Cancel a referral that looks like abuse (same person, fake accounts).
  // Only pending ones: days already given are not taken back.
  app.post('/admin/referrals/:id/void', { preHandler: requireAdmin }, async (req) => {
    const { id } = parse(idParams, req.params);
    const body = parse(z.object({ reason }).strict(), req.body);
    return deps.db.$transaction(async (tx) => {
      const before = await tx.referral.findUnique({ where: { id } });
      if (!before) throw notFound();
      if (before.status !== 'PENDING') throw badRequest('Only pending referrals can be cancelled', 'NOT_PENDING');
      const r = await tx.referral.updateMany({ where: { id, status: 'PENDING' }, data: { status: 'VOID' } });
      if (r.count !== 1) throw badRequest('Only pending referrals can be cancelled', 'NOT_PENDING');
      const after = { ...before, status: 'VOID' as const };
      await audit(tx, actorOf(req), 'referral.void', 'Referral', id, before, { ...after, reason: body.reason });
      return { id, status: 'VOID' };
    });
  });
}
