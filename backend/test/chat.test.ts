import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { hasMobileNumber } from '../src/lib/phone-guard.ts';
import { cleanChatText } from '../src/modules/chat.ts';
import { runAccountDeletion, runRetention } from '../src/jobs/handlers.ts';
import { addDays } from '../src/lib/time.ts';
import { TEST_PASSWORD, adminLogin, closeCtx, login, makeListing, resetDb, seedBasics, setupCtx, type Ctx, type Session } from './helpers.ts';

let ctx: Ctx;
let base: Awaited<ReturnType<typeof seedBasics>>;
beforeAll(async () => {
  ctx = await setupCtx();
});
afterAll(async () => closeCtx(ctx));
beforeEach(async () => {
  await resetDb(ctx.deps);
  base = await seedBasics(ctx.deps);
});

async function setup() {
  const owner = await login(ctx);
  const seeker = await login(ctx);
  const stranger = await login(ctx);
  await ctx.deps.db.user.update({ where: { id: owner.userId }, data: { name: 'Rahul Srivastava', cityId: base.city.id } });
  await ctx.deps.db.user.update({ where: { id: seeker.userId }, data: { name: 'Sneha Kapoor', cityId: base.city.id } });
  const listing = await makeListing(ctx.deps, owner.userId, { cityId: base.city.id, areaId: base.area.id, categoryId: base.cameras.id });
  return { owner, seeker, stranger, listing };
}

const start = (s: Session, listingId: string) => ctx.http().post('/chats').set(s.auth).send({ listingId });
const send = (s: Session, chatId: string, text: string, clientId = randomUUID()) => ctx.http().post(`/chats/${chatId}/messages`).set(s.auth).send({ clientId, text });

describe('phone numbers never get through', () => {
  const blocked = [
    '9876543210',
    'call me 98765 43210',
    '+91 98765 43210',
    '+919876543210',
    '09876543210',
    '98-7654-3210',
    '9.8.7.6.5.4.3.2.1.0',
    '9 8 7 6 5 4 3 2 1 0',
    '(987) 654-3210',
    'nine eight seven six five four three two one zero',
    'nau aath saat chhe paanch chaar teen do ek shunya',
    '९८७६५४३२१०',
    'my no is 98765-4321O', // letter O for zero
    '９８７６５４３２１０', // full-width digits
    'number: 6 2 0 0 1 2 3 4 5 6',
  ];
  it.each(blocked)('blocks %s', (t) => expect(hasMobileNumber(t)).toBe(true));

  const fine = [
    'Is it free on Saturday?',
    'Rent ₹1,500 per day, deposit ₹5000',
    'I can pay 9000 for the week',
    'From 12/12/2026 to 15/12/2026',
    'Pickup at 10:30 am near gate 4',
    '2 days please, 3 batteries',
    'Do you have the 18-55mm lens?',
    'No problem, see you at 7',
    'Order 12345',
  ];
  it.each(fine)('lets "%s" through', (t) => expect(hasMobileNumber(t)).toBe(false));

  it('catches a number split over two messages', () => {
    expect(hasMobileNumber('43210', 'ok call 98765')).toBe(true);
    expect(hasMobileNumber('see you there', 'ok call 98765')).toBe(false);
  });

  it('cleans text: no HTML, no control or direction characters, keeps emoji', () => {
    expect(cleanChatText('<b>hi</b>‮abc\u0007  there 👨‍👩‍👧')).toBe('hiabc there 👨‍👩‍👧');
  });
});

describe('in-app chat', () => {
  it('seeker starts a chat once; owner and seeker see it, nobody else can', async () => {
    const { owner, seeker, stranger, listing } = await setup();
    const a = await start(seeker, listing.id);
    expect(a.status).toBe(200);
    expect(a.body.role).toBe('seeker');
    expect(a.body.other).toEqual({ id: owner.userId, firstName: 'Rahul', idVerified: false, rating: { avg: null, count: 0 } });
    // Same chat again, and two taps at once still make one chat.
    const [b, c] = await Promise.all([start(seeker, listing.id), start(seeker, listing.id)]);
    expect(b.body.id).toBe(a.body.id);
    expect(c.body.id).toBe(a.body.id);
    expect(await ctx.deps.db.chat.count()).toBe(1);

    const id = a.body.id as string;
    expect((await send(seeker, id, 'Hi, is it free on Saturday?')).status).toBe(200);
    for (const [method, path, body] of [
      ['get', `/chats/${id}`, undefined],
      ['get', `/chats/${id}/messages`, undefined],
      ['post', `/chats/${id}/messages`, { clientId: randomUUID(), text: 'hello' }],
      ['post', `/chats/${id}/seen`, {}],
      ['post', `/chats/${id}/typing`, {}],
    ] as const) {
      const r = await ctx.http()[method](path).set(stranger.auth).send(body);
      expect(r.status, `${method} ${path}`).toBe(404);
    }
    expect((await ctx.http().get('/chats').set(stranger.auth)).body.items).toHaveLength(0);
    // Signed out: 401.
    expect((await ctx.http().get(`/chats/${id}`)).status).toBe(401);
  });

  it('cannot chat about your own item, a hidden item, or with someone blocked', async () => {
    const { owner, seeker, listing } = await setup();
    expect((await start(owner, listing.id)).body.error.code).toBe('OWN_LISTING');
    const hidden = await makeListing(ctx.deps, owner.userId, { cityId: base.city.id, areaId: base.area.id, categoryId: base.cameras.id, status: 'DRAFT' });
    expect((await start(seeker, hidden.id)).status).toBe(404);
    expect((await start(seeker, randomUUID())).status).toBe(404);
    await ctx.http().post(`/blocks/${seeker.userId}`).set(owner.auth).send({});
    expect((await start(seeker, listing.id)).body.error.code).toBe('CHAT_BLOCKED');
  });

  it('messages: stored encrypted, delivered, counted, seen, never twice', async () => {
    const { owner, seeker, listing } = await setup();
    const id = (await start(seeker, listing.id)).body.id as string;
    const clientId = randomUUID();
    const m = await send(seeker, id, '  Hi! Is the <i>camera</i> free?  ', clientId);
    expect(m.status).toBe(200);
    expect(m.body).toMatchObject({ mine: true, text: 'Hi! Is the camera free?', clientId, seenAt: null });

    const raw = await ctx.deps.db.chatMessage.findFirstOrThrow();
    expect(raw.bodyEnc).not.toContain('camera');

    // Retry with the same clientId: same message, nothing new.
    expect((await send(seeker, id, 'Hi! Is the camera free?', clientId)).body.id).toBe(m.body.id);
    expect(await ctx.deps.db.chatMessage.count()).toBe(1);

    const inbox = await ctx.http().get('/chats').set(owner.auth);
    expect(inbox.body.unread).toBe(1);
    expect(inbox.body.items[0]).toMatchObject({ role: 'owner', unread: 1, lastMessage: { text: 'Hi! Is the camera free?', mine: false, seen: false } });
    const theirs = await ctx.http().get(`/chats/${id}/messages`).set(owner.auth);
    expect(theirs.body.items[0]).toMatchObject({ mine: false, clientId: null });

    expect((await ctx.http().post(`/chats/${id}/seen`).set(owner.auth).send({})).status).toBe(200);
    expect((await ctx.http().get('/chats/unread').set(owner.auth)).body.unread).toBe(0);
    expect((await ctx.http().get(`/chats/${id}/messages`).set(seeker.auth)).body.items[0].seenAt).not.toBeNull();

    // Reply and catch-up after a message id.
    const r = await send(owner, id, 'Yes, from 10 am');
    const after = await ctx.http().get(`/chats/${id}/messages`).set(seeker.auth).query({ after: m.body.id });
    expect(after.body.items.map((x: { id: string }) => x.id)).toEqual([r.body.id]);
  });

  it('a phone number is refused with a clear message, even split in two', async () => {
    const { seeker, listing } = await setup();
    const id = (await start(seeker, listing.id)).body.id as string;
    const r = await send(seeker, id, 'call me on 98765 43210');
    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe('PHONE_NOT_ALLOWED');
    expect(r.body.error.message).toMatch(/Mobile numbers can't be sent/);
    expect((await send(seeker, id, 'my number starts 98765')).status).toBe(200);
    expect((await send(seeker, id, '43210')).body.error.code).toBe('PHONE_NOT_ALLOWED');
    expect(await ctx.deps.db.chatMessage.count()).toBe(1);
  });

  it('rejects empty text, unknown fields and huge text; scam words get a warning for the reader', async () => {
    const { owner, seeker, listing } = await setup();
    const id = (await start(seeker, listing.id)).body.id as string;
    expect((await send(seeker, id, '   ')).body.error.code).toBe('EMPTY_MESSAGE');
    expect((await ctx.http().post(`/chats/${id}/messages`).set(seeker.auth).send({ clientId: randomUUID(), text: 'hi', senderId: owner.userId })).status).toBe(400);
    expect((await send(seeker, id, 'x'.repeat(2001))).status).toBe(400);
    const long = await send(seeker, id, 'y'.repeat(1500));
    expect(long.body.text).toHaveLength(1000);
    await send(owner, id, 'Please pay advance payment first');
    const mine = await ctx.http().get(`/chats/${id}/messages`).set(owner.auth);
    const theirs = await ctx.http().get(`/chats/${id}/messages`).set(seeker.auth);
    expect(mine.body.items.at(-1).warn).toBe(false);
    expect(theirs.body.items.at(-1).warn).toBe(true);
  });

  it('blocking stops sending both ways and shows on the chat', async () => {
    const { owner, seeker, listing } = await setup();
    const id = (await start(seeker, listing.id)).body.id as string;
    await send(seeker, id, 'hello');
    await ctx.http().post(`/blocks/${owner.userId}`).set(seeker.auth).send({});
    expect((await send(owner, id, 'hi')).body.error.code).toBe('CHAT_BLOCKED');
    expect((await send(seeker, id, 'hi')).body.error.code).toBe('CHAT_BLOCKED');
    expect((await ctx.http().get(`/chats/${id}`).set(seeker.auth)).body).toMatchObject({ canSend: false, iBlocked: true });
    expect((await ctx.http().get(`/chats/${id}`).set(owner.auth)).body).toMatchObject({ canSend: false, iBlocked: false });
  });

  it('slows down someone sending too fast', async () => {
    const { seeker, listing } = await setup();
    const id = (await start(seeker, listing.id)).body.id as string;
    for (let i = 0; i < 30; i++) expect((await send(seeker, id, `message ${i}`)).status).toBe(200);
    expect((await send(seeker, id, 'one more')).status).toBe(429);
  });

  it('pages old messages, max 50 at a time', async () => {
    const { seeker, listing } = await setup();
    const id = (await start(seeker, listing.id)).body.id as string;
    const chat = await ctx.deps.db.chat.findUniqueOrThrow({ where: { id } });
    const now = Date.now();
    const { encrypt } = await import('../src/lib/crypto.ts');
    for (let i = 0; i < 60; i++) {
      await ctx.deps.db.chatMessage.create({ data: { chatId: chat.id, senderId: seeker.userId, clientId: randomUUID(), bodyEnc: encrypt(ctx.deps.env.CHAT_DATA_KEY!, `m${i}`), createdAt: new Date(now - (60 - i) * 1000) } });
    }
    const first = await ctx.http().get(`/chats/${id}/messages`).set(seeker.auth).query({ limit: 500 });
    expect(first.body.items).toHaveLength(50);
    expect(first.body.items.at(-1).text).toBe('m59');
    expect(first.body.hasMore).toBe(true);
    const older = await ctx.http().get(`/chats/${id}/messages`).set(seeker.auth).query({ before: first.body.items[0].id });
    expect(older.body.items).toHaveLength(10);
    expect(older.body.hasMore).toBe(false);
  });

  it('retention removes chats quiet for 180 days; account deletion removes their chats', async () => {
    const { owner, seeker, listing } = await setup();
    const id = (await start(seeker, listing.id)).body.id as string;
    await send(seeker, id, 'hello');
    await runRetention(ctx.deps, addDays(new Date(), 100));
    expect(await ctx.deps.db.chat.count()).toBe(1);
    await runRetention(ctx.deps, addDays(new Date(), 181));
    expect(await ctx.deps.db.chat.count()).toBe(0);

    const again = (await start(seeker, listing.id)).body.id as string;
    await send(seeker, again, 'hello again');
    const { startDeletion } = await import('../src/modules/me.ts');
    await startDeletion(ctx.deps, owner.userId, 'app');
    await runAccountDeletion(ctx.deps, addDays(new Date(), 8));
    expect(await ctx.deps.db.chatMessage.count()).toBe(0);
  });
});

describe('live socket', () => {
  let url = '';
  beforeAll(async () => {
    const addr = await ctx.app.listen({ port: 0, host: '127.0.0.1' });
    url = addr.replace('http', 'ws');
  });

  const ticket = async (s: Session) => (await ctx.http().post('/chat/ws-ticket').set(s.auth).send({})).body.ticket as string;

  function open(t: string) {
    const ws = new WebSocket(`${url}/ws?ticket=${t}`);
    const events: Array<{ type: string; [k: string]: unknown }> = [];
    const closed = new Promise<number>((res) => ws.addEventListener('close', (e) => res(e.code)));
    const ready = new Promise<void>((res) =>
      ws.addEventListener('message', (e) => {
        const ev = JSON.parse(String(e.data));
        events.push(ev);
        if (ev.type === 'ready') res();
      }),
    );
    const next = async (type: string, ms = 2000) => {
      const t0 = Date.now();
      while (Date.now() - t0 < ms) {
        const hit = events.find((e) => e.type === type);
        if (hit) return hit;
        await new Promise((r) => setTimeout(r, 20));
      }
      return null;
    };
    return { ws, ready, closed, next, events };
  }

  it('delivers messages, typing and seen live; tickets work once', async () => {
    const { owner, seeker, listing } = await setup();
    const id = (await start(seeker, listing.id)).body.id as string;
    const t = await ticket(owner);
    const o = open(t);
    await o.ready;

    // The same ticket cannot be used again.
    const reuse = open(t);
    expect(await reuse.closed).toBe(4401);

    await send(seeker, id, 'Hi there');
    const msg = await o.next('message');
    expect(msg).toMatchObject({ chatId: id, message: { text: 'Hi there', mine: false } });

    await ctx.http().post(`/chats/${id}/typing`).set(seeker.auth).send({});
    expect(await o.next('typing')).toMatchObject({ chatId: id });

    // Typing sent over the socket reaches the other side.
    const s = open(await ticket(seeker));
    await s.ready;
    o.ws.send(JSON.stringify({ type: 'typing', chatId: id }));
    expect(await s.next('typing')).toMatchObject({ chatId: id });

    await ctx.http().post(`/chats/${id}/seen`).set(owner.auth).send({});
    expect(await s.next('seen')).toMatchObject({ chatId: id });
    o.ws.close();
    s.ws.close();
  });

  it('refuses bad tickets, closes on junk frames, and drops a blocked account at once', async () => {
    const { owner, seeker } = await setup();
    expect(await open('nope').closed).toBe(4401);

    const j = open(await ticket(seeker));
    await j.ready;
    for (let i = 0; i < 5; i++) j.ws.send('not json');
    expect(await j.closed).toBe(4400);

    const o = open(await ticket(owner));
    await o.ready;
    const a = await adminLogin(ctx);
    expect((await ctx.http().post(`/admin/users/${owner.userId}/block`).set(a.headers).send({ reason: 'Scam reports confirmed' })).status).toBe(200);
    expect(await o.closed).toBe(4003);
  });

  it('F-05: sign-out closes that phone’s socket at once; the other phone stays connected', async () => {
    const { owner } = await setup();
    const phone2 = await login(ctx, owner.phone);
    const a = open(await ticket(owner));
    const b = open(await ticket(phone2));
    await Promise.all([a.ready, b.ready]);
    expect((await ctx.http().post('/auth/logout').set(owner.auth).send({})).status).toBe(200);
    expect(await a.closed).toBe(4003);
    // phone2 is still signed in and still connected.
    await new Promise((r) => setTimeout(r, 150));
    expect(b.ws.readyState).toBe(WebSocket.OPEN);
    b.ws.close();
  });

  it('F-05: a ticket from a sign-in that ended before it was used is refused', async () => {
    const { owner } = await setup();
    const t = await ticket(owner);
    await ctx.http().post('/auth/logout').set(owner.auth).send({});
    expect(await open(t).closed).toBe(4401);
  });

  it('F-05: changing the password closes the sockets of the other phones', async () => {
    const { owner } = await setup();
    const phone2 = await login(ctx, owner.phone);
    const other = open(await ticket(phone2));
    await other.ready;
    const r = await ctx.http().post('/me/password').set(owner.auth).send({ currentPassword: TEST_PASSWORD, newPassword: 'fresh#pass42' });
    expect(r.status).toBe(200);
    expect(await other.closed).toBe(4003);
  });

  it('typing for a chat you are not in goes nowhere', async () => {
    const { seeker, stranger, listing } = await setup();
    const id = (await start(seeker, listing.id)).body.id as string;
    const s = open(await ticket(seeker));
    await s.ready;
    const x = open(await ticket(stranger));
    await x.ready;
    x.ws.send(JSON.stringify({ type: 'typing', chatId: id }));
    expect(await s.next('typing', 600)).toBeNull();
    s.ws.close();
    x.ws.close();
  });
});
