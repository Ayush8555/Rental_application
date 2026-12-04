import { z } from 'zod';
import type { FastifyInstance } from 'fastify';
import type { Deps } from '../../deps.ts';
import { actorOf, requireAdmin } from '../../plugins/admin-session.ts';
import { enforceLimit } from '../../plugins/limits.ts';
import { badRequest, notFound } from '../../lib/errors.ts';
import { parse } from '../../lib/validate.ts';
import { audit } from '../../services/audit.ts';
import type { Prisma } from '../../services/db.ts';
import { firstName } from '../serializers.ts';
import { bookingRef } from '../rentals.ts';
import { idParams, pageQuery, paging } from './common.ts';

// Problems people raised on rentals (damage, not returned, not as shown,
// deposit not returned). Staff see both sides' photos on signed 10-minute links;
// every open of a problem and every decision is in the audit log.

const PHOTO_TTL = 600;

const people = { select: { id: true, name: true } } as const;
const rentalSummary = {
  select: {
    id: true,
    status: true,
    startDate: true,
    endDate: true,
    rentPaise: true,
    depositPaise: true,
    listing: { select: { id: true, title: true } },
    owner: people,
    seeker: people,
  },
} as const;

const day = (d: Date) => d.toISOString().slice(0, 10);

export default async function adminRentalIssueRoutes(app: FastifyInstance, deps: Deps) {
  const sign = (keys: string[]) => Promise.all(keys.map((k) => deps.storage.signGet('private', k, PHOTO_TTL)));

  app.get('/admin/rental-issues', { preHandler: requireAdmin }, async (req) => {
    const q = parse(z.object({ ...pageQuery, status: z.enum(['OPEN', 'RESOLVED']).default('OPEN') }).strict(), req.query);
    const where: Prisma.RentalIssueWhereInput = { status: q.status };
    const [rows, total, open] = await Promise.all([
      deps.db.rentalIssue.findMany({
        where,
        orderBy: { createdAt: q.status === 'OPEN' ? 'asc' : 'desc' },
        ...paging(q),
        include: { raisedBy: people, rental: rentalSummary },
      }),
      deps.db.rentalIssue.count({ where }),
      deps.db.rentalIssue.count({ where: { status: 'OPEN' } }),
    ]);
    return {
      total,
      open,
      page: q.page,
      pageSize: q.pageSize,
      items: rows.map((i) => ({
        id: i.id,
        kind: i.kind,
        status: i.status,
        createdAt: i.createdAt.toISOString(),
        handledAt: i.handledAt?.toISOString() ?? null,
        photoCount: i.photos.length,
        raisedBy: { id: i.raisedBy.id, name: firstName(i.raisedBy.name), role: i.raisedById === i.rental.owner.id ? 'OWNER' : 'SEEKER' },
        rental: {
          id: i.rental.id,
          status: i.rental.status,
          startDate: day(i.rental.startDate),
          endDate: day(i.rental.endDate),
          listing: i.rental.listing,
          owner: { id: i.rental.owner.id, name: i.rental.owner.name },
          seeker: { id: i.rental.seeker.id, name: i.rental.seeker.name },
        },
      })),
    };
  });

  app.get('/admin/rental-issues/:id', { preHandler: requireAdmin }, async (req) => {
    const { id } = parse(idParams, req.params);
    parse(z.object({}).strict(), req.query);
    await enforceLimit(deps, 'adm-issue-view', req.admin!.id, 200, 3600);
    const i = await deps.db.rentalIssue.findUnique({ where: { id }, include: { raisedBy: people } });
    if (!i) throw notFound('Problem not found', 'ISSUE_NOT_FOUND');
    const r = await deps.db.rental.findUniqueOrThrow({
      where: { id: i.rentalId },
      include: {
        listing: { select: { id: true, title: true } },
        owner: people,
        seeker: people,
        issues: { orderBy: { createdAt: 'asc' }, include: { raisedBy: people } },
        payments: { orderBy: { kind: 'asc' } },
      },
    });
    await audit(deps.db, actorOf(req), 'rental_issue.view', 'RentalIssue', id, null, { rentalId: r.id });
    const side = (uid: string) => (uid === r.ownerId ? 'OWNER' : 'SEEKER');
    return {
      id: i.id,
      kind: i.kind,
      status: i.status,
      note: i.note,
      adminNote: i.adminNote,
      createdAt: i.createdAt.toISOString(),
      handledAt: i.handledAt?.toISOString() ?? null,
      raisedBy: { id: i.raisedBy.id, name: i.raisedBy.name, role: side(i.raisedById) },
      photos: await sign(i.photos),
      rental: {
        id: r.id,
        status: r.status,
        listing: r.listing,
        owner: { id: r.owner.id, name: r.owner.name },
        seeker: { id: r.seeker.id, name: r.seeker.name },
        startDate: day(r.startDate),
        endDate: day(r.endDate),
        rentPaise: r.rentPaise,
        depositPaise: r.depositPaise,
        depositReturned: r.depositReturned,
        returnCondition: r.returnCondition,
        photosRemoved: !!r.photosPurgedAt,
        handover: { at: r.handedAt?.toISOString() ?? null, note: r.handoverNote, photos: await sign(r.handoverPhotos) },
        seekerCheck: { answer: r.seekerCheck, at: r.seekerCheckAt?.toISOString() ?? null, note: r.seekerNote, photos: await sign(r.seekerPhotos) },
        return: { at: r.returnedAt?.toISOString() ?? null, note: r.returnNote, photos: await sign(r.returnPhotos) },
        bookingRef: bookingRef(r.id),
        agreement: r.agreedAt ? { version: r.agreementVersion, agreedAt: r.agreedAt.toISOString() } : null,
        receiptNo: r.receiptNo,
        // What the two said about money. Only the last 4 of a UPI reference.
        payments: r.payments.map((p) => ({
          kind: p.kind,
          amountPaise: p.amountPaise,
          status: p.status,
          method: p.method,
          utrLast4: p.utr ? p.utr.slice(-4) : null,
          claimedAt: p.claimedAt?.toISOString() ?? null,
          receivedAt: p.receivedAt?.toISOString() ?? null,
        })),
      },
      // Every problem on this rental, from both sides.
      all: r.issues.map((x) => ({ id: x.id, kind: x.kind, status: x.status, by: side(x.raisedById), note: x.note, createdAt: x.createdAt.toISOString() })),
    };
  });

  app.post('/admin/rental-issues/:id/resolve', { preHandler: requireAdmin }, async (req) => {
    const { id } = parse(idParams, req.params);
    const body = parse(z.object({ note: z.string().trim().min(5, 'Write what was decided').max(500) }).strict(), req.body);
    await enforceLimit(deps, 'adm-issue-resolve', req.admin!.id, 60, 3600);
    const i = await deps.db.rentalIssue.findUnique({ where: { id }, include: { rental: { select: { id: true, ownerId: true, seekerId: true, chatId: true, listing: { select: { title: true } } } } } });
    if (!i) throw notFound('Problem not found', 'ISSUE_NOT_FOUND');
    if (i.status !== 'OPEN') throw badRequest('This problem is already closed', 'BAD_STATE');
    const now = new Date();
    const after = await deps.db.$transaction(async (tx) => {
      const u = await tx.rentalIssue.updateMany({ where: { id, status: 'OPEN' }, data: { status: 'RESOLVED', adminNote: body.note, handledById: req.admin!.id, handledAt: now } });
      if (u.count !== 1) throw badRequest('This problem is already closed', 'BAD_STATE');
      await audit(tx, actorOf(req), 'rental_issue.resolve', 'RentalIssue', id, { status: 'OPEN' }, { status: 'RESOLVED', note: body.note });
      return tx.rentalIssue.findUniqueOrThrow({ where: { id } });
    });
    const data = { rentalId: i.rental.id, ...(i.rental.chatId ? { chatId: i.rental.chatId } : {}) };
    for (const uid of [i.rental.ownerId, i.rental.seekerId]) {
      await deps.notifier.toUser(uid, 'RENTAL_ISSUE_RESOLVED', { item: i.rental.listing.title, note: body.note }, data).catch(() => undefined);
    }
    return { id: after.id, status: after.status, adminNote: after.adminNote, handledAt: after.handledAt?.toISOString() ?? null };
  });
}
