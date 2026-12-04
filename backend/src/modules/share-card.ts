import sharp from 'sharp';
import { z } from 'zod';
import type { FastifyInstance } from 'fastify';
import type { Deps } from '../deps.ts';
import { enforceLimit } from '../plugins/limits.ts';
import { notFound } from '../lib/errors.ts';
import { formatInr } from '../lib/money.ts';
import { parse } from '../lib/validate.ts';

const W = 1080;
const H = 1350;
const PHOTO_H = 900;

const xml = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!);

function wrap(text: string, max: number, lines: number) {
  const words = text.split(/\s+/);
  const out: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > max) {
      out.push(cur.trim());
      cur = w;
      if (out.length === lines) break;
    } else cur += ` ${w}`;
  }
  if (out.length < lines && cur.trim()) out.push(cur.trim());
  if (out.length === lines && words.join(' ').length > out.join(' ').length) out[lines - 1] = `${out[lines - 1]!.slice(0, max - 1)}…`;
  return out;
}

// Top half when the lister has not added a photo yet: maroon panel with the
// name, instead of an empty box.
function noPhoto() {
  return `<svg width="${W}" height="${PHOTO_H}" xmlns="http://www.w3.org/2000/svg">
  <rect width="100%" height="100%" fill="#5B2D8E"/>
  <text x="50%" y="${PHOTO_H / 2 - 10}" text-anchor="middle" font-family="Noto Sans, DejaVu Sans, sans-serif" font-size="96" font-weight="700" fill="#FFFDF9">Quickett</text>
  <rect x="${W / 2 - 60}" y="${PHOTO_H / 2 + 24}" width="120" height="6" rx="3" fill="#00897B"/>
  <text x="50%" y="${PHOTO_H / 2 + 100}" text-anchor="middle" font-family="Noto Sans, DejaVu Sans, sans-serif" font-size="40" fill="#EEE6F4">On rent near you</text>
</svg>`;
}

// Image for WhatsApp Status: photo, title, price, area, short link. No phone
// number and no owner name on purpose.
export async function renderShareCard(photo: Buffer | null, l: { title: string; price: string; place: string; link: string }) {
  const titleLines = wrap(l.title, 30, 2);
  const svg = `
<svg width="${W}" height="${H - PHOTO_H}" xmlns="http://www.w3.org/2000/svg">
  <rect width="100%" height="100%" fill="#F5EFE5"/>
  <rect width="100%" height="10" fill="#00897B"/>
  ${titleLines.map((t, i) => `<text x="64" y="${100 + i * 64}" font-family="Noto Sans, DejaVu Sans, sans-serif" font-size="52" font-weight="700" fill="#2B2118">${xml(t)}</text>`).join('')}
  <text x="64" y="${120 + titleLines.length * 64}" font-family="Noto Sans, DejaVu Sans, sans-serif" font-size="56" font-weight="700" fill="#5B2D8E">${xml(l.price)}</text>
  <text x="64" y="${190 + titleLines.length * 64}" font-family="Noto Sans, DejaVu Sans, sans-serif" font-size="34" fill="#857563">${xml(l.place)}</text>
  <text x="64" y="${H - PHOTO_H - 48}" font-family="Noto Sans, DejaVu Sans, sans-serif" font-size="32" fill="#857563">${xml(l.link)}</text>
  <text x="${W - 64}" y="${H - PHOTO_H - 48}" text-anchor="end" font-family="Noto Sans, DejaVu Sans, sans-serif" font-size="36" font-weight="700" fill="#5B2D8E">Quickett</text>
</svg>`;
  const top = photo
    ? await sharp(photo).resize(W, PHOTO_H, { fit: 'cover' }).toBuffer()
    : await sharp(Buffer.from(noPhoto())).png().toBuffer();
  return sharp({ create: { width: W, height: H, channels: 3, background: '#F5EFE5' } })
    .composite([
      { input: top, top: 0, left: 0 },
      { input: Buffer.from(svg), top: PHOTO_H, left: 0 },
    ])
    .jpeg({ quality: 85 })
    .toBuffer();
}

export function priceLine(l: { rentDayPaise: number | null; rentWeekPaise: number | null; rentMonthPaise: number | null }) {
  if (l.rentDayPaise) return `${formatInr(l.rentDayPaise)} / day`;
  if (l.rentWeekPaise) return `${formatInr(l.rentWeekPaise)} / week`;
  if (l.rentMonthPaise) return `${formatInr(l.rentMonthPaise)} / month`;
  return '';
}

export default async function shareCardRoutes(app: FastifyInstance, deps: Deps) {
  app.get('/listings/:id/share-card', async (req) => {
    await enforceLimit(deps, 'share-card', req.user?.id ?? req.ip, 30, 3600);
    const { id } = parse(z.object({ id: z.uuid() }).strict(), req.params);
    const l = await deps.db.listing.findUnique({
      where: { id },
      include: { area: true, city: true, images: { orderBy: { sortOrder: 'asc' }, take: 1 }, user: { select: { status: true } } },
    });
    if (!l || l.status !== 'LIVE' || !l.city.isOpen || l.user.status !== 'ACTIVE') throw notFound('This item is no longer available');
    const key = `share/v2-${l.id}-${l.updatedAt.getTime()}.jpg`; // v2: new colours
    const cached = await deps.storage.get('photos', key);
    if (!cached) {
      const photo = l.images[0] ? await deps.storage.get('photos', l.images[0].storageKey) : null;
      const host = new URL(deps.env.PUBLIC_WEB_URL).host;
      const card = await renderShareCard(photo, {
        title: l.title,
        price: priceLine(l),
        place: `${l.area.name}, ${l.city.name}`,
        link: `${host}/i/${l.shortId}`,
      });
      await deps.storage.put('photos', key, card, 'image/jpeg');
    }
    return {
      imageUrl: await deps.storage.signGet('photos', key, 3600),
      link: `${deps.env.PUBLIC_WEB_URL}/i/${l.shortId}`,
      text: `${l.title} on rent — ${priceLine(l)}. See it on Quickett Rentals: ${deps.env.PUBLIC_WEB_URL}/i/${l.shortId}`,
    };
  });
}
