import PDFDocument from 'pdfkit';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { formatInr } from '../lib/money.ts';

// Rental agreement and rental receipt as A4 PDFs, drawn with the app's own
// fonts and colours. Content comes only from the rental record and settings.

const FONTS = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../assets/fonts');
const F = {
  body: path.join(FONTS, 'Manrope-Regular.ttf'),
  semi: path.join(FONTS, 'Manrope-SemiBold.ttf'),
  bold: path.join(FONTS, 'Manrope-Bold.ttf'),
  script: path.join(FONTS, 'Courgette-Regular.ttf'),
  hi: path.join(FONTS, 'NotoSansDevanagari-Regular.ttf'),
  hiSemi: path.join(FONTS, 'NotoSansDevanagari-SemiBold.ttf'),
};
// Brand colours (same as the app's Purple Sand theme).
const C = { ink: '#2b211b', muted: '#7d6e62', line: '#e7ddd0', sand: '#f6efe6', paper: '#fffdf9', purple: '#5b2d8e', teal: '#00897b', tint: '#efe6f6' };
const W = 595.28, M = 48, CW = W - 2 * M;

export interface Party { name: string; city: string | null }
export interface CompanyInfo { legalName: string; address: string; supportEmail: string; website: string }

export interface AgreementInput {
  version: string;
  bookingRef: string;
  agreedAt: Date;
  hash: string;
  lister: Party;
  renter: Party;
  item: string;
  startDate: string; // "4 Dec 2026"
  endDate: string;
  days: number;
  rentPaise: number;
  depositPaise: number;
  pickupNote: string | null;
  terms: Array<{ title: string; body: string }>;
  handover: { at: string; photos: number } | null;
  company: CompanyInfo;
}

export interface ReceiptInput {
  receiptNo: string;
  bookingRef: string;
  issuedAt: string; // "4 Dec 2026, 6:10 pm"
  lister: Party;
  renter: Party;
  item: string;
  startDate: string;
  endDate: string;
  days: number;
  lines: Array<{ label: string; sub: string; amountPaise: number; method: string; when: string }>;
  totalPaise: number;
  depositNote: string | null;
  company: CompanyInfo;
}

const hasDevanagari = (s: string) => /[ऀ-ॿ]/.test(s);

function newDoc(title: string, subject: string) {
  const doc = new PDFDocument({ size: 'A4', margins: { top: M, bottom: M, left: M, right: M }, bufferPages: true, info: { Title: title, Author: 'Quickett Rentals', Subject: subject, Creator: 'Quickett Rentals' } });
  doc.registerFont('body', F.body).registerFont('semi', F.semi).registerFont('bold', F.bold).registerFont('script', F.script).registerFont('hi', F.hi).registerFont('hiSemi', F.hiSemi);
  return doc;
}

const toBuffer = (doc: PDFKit.PDFDocument) =>
  new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.end();
  });

/** Picks a font that has the letters (names can be in Hindi). */
const font = (s: string, weight: 'body' | 'semi' | 'bold') => (hasDevanagari(s) ? (weight === 'body' ? 'hi' : 'hiSemi') : weight);

/** Q Tag mark from the app logo. */
function logo(doc: PDFKit.PDFDocument, x: number, y: number, size: number) {
  const k = size / 120;
  doc.save().translate(x, y).scale(k);
  doc.roundedRect(0, 0, 120, 120, 26).fill(C.paper);
  doc.circle(52, 52, 33).lineWidth(15).stroke(C.purple);
  doc.save().rotate(45, { origin: [78, 78] });
  doc.path('M72 66H98L110 78L98 90H72Z').fill(C.teal);
  doc.circle(76, 78, 3.6).fill(C.paper);
  doc.restore().restore();
}

function header(doc: PDFKit.PDFDocument, docTitle: string, number: string, numberLabel: string) {
  doc.rect(0, 0, W, 118).fill(C.sand);
  logo(doc, M, 34, 46);
  doc.font('script').fontSize(22).fillColor(C.purple).text('Quickett Rentals', M + 58, 40, { lineBreak: false });
  doc.font('body').fontSize(9).fillColor(C.muted).text('Rent anything near you', M + 59, 70, { lineBreak: false });
  doc.font('bold').fontSize(16).fillColor(C.ink).text(docTitle, M, 40, { width: CW, align: 'right' });
  doc.font('body').fontSize(9).fillColor(C.muted).text(numberLabel, M, 64, { width: CW, align: 'right' });
  doc.font('semi').fontSize(10).fillColor(C.ink).text(number, M, 77, { width: CW, align: 'right' });
  doc.y = 146;
}

function sectionTitle(doc: PDFKit.PDFDocument, t: string) {
  ensure(doc, 40);
  doc.moveDown(0.6);
  doc.font('semi').fontSize(9).fillColor(C.purple).text(t.toUpperCase(), M, doc.y, { characterSpacing: 0.8 });
  doc.moveDown(0.35);
}

function ensure(doc: PDFKit.PDFDocument, h: number) {
  if (doc.y + h > doc.page.height - M - 40) doc.addPage();
}

/** Two boxes side by side: lister and renter. */
function parties(doc: PDFKit.PDFDocument, a: { label: string; p: Party }, b: { label: string; p: Party }) {
  const y = doc.y, w = (CW - 12) / 2, h = 62;
  for (const [i, s] of [a, b].entries()) {
    const x = M + i * (w + 12);
    doc.roundedRect(x, y, w, h, 8).lineWidth(0.8).stroke(C.line);
    doc.font('body').fontSize(8.5).fillColor(C.muted).text(s.label, x + 14, y + 12, { width: w - 28 });
    doc.font(font(s.p.name, 'semi')).fontSize(12).fillColor(C.ink).text(s.p.name, x + 14, y + 25, { width: w - 28, lineBreak: false, ellipsis: true });
    doc.font('body').fontSize(9).fillColor(C.muted).text(s.p.city ?? '', x + 14, y + 42, { width: w - 28, lineBreak: false });
  }
  doc.y = y + h + 6;
}

/** Label / value rows. */
function rows(doc: PDFKit.PDFDocument, list: Array<[string, string]>) {
  for (const [k, v] of list) {
    ensure(doc, 22);
    const y = doc.y;
    doc.font('body').fontSize(9.5).fillColor(C.muted).text(k, M, y, { width: 150 });
    doc.font(font(v, 'semi')).fontSize(10).fillColor(C.ink).text(v, M + 160, y, { width: CW - 160 });
    doc.y = Math.max(doc.y, y + 14) + 5;
    doc.moveTo(M, doc.y - 2).lineTo(M + CW, doc.y - 2).lineWidth(0.5).stroke(C.line);
    doc.y += 3;
  }
}

function footer(doc: PDFKit.PDFDocument, company: CompanyInfo, note: string) {
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    // Footer sits inside the bottom margin; without this pdfkit would start a new page.
    const keep = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    const y = doc.page.height - M - 22;
    doc.moveTo(M, y - 8).lineTo(M + CW, y - 8).lineWidth(0.5).stroke(C.line);
    doc.font('body').fontSize(7.5).fillColor(C.muted);
    doc.text(note, M, y, { width: CW - 60, lineBreak: true, height: 22 });
    doc.text(`${i + 1} / ${range.count}`, M + CW - 50, y, { width: 50, align: 'right', lineBreak: false });
    doc.text(`${company.legalName} · ${company.address} · ${company.supportEmail} · ${company.website}`, M, y + 20, { width: CW, lineBreak: false, ellipsis: true });
    doc.page.margins.bottom = keep;
  }
}

const rupees = (p: number) => formatInr(p);

export async function agreementPdf(a: AgreementInput): Promise<Buffer> {
  const doc = newDoc(`Rental agreement ${a.bookingRef}`, `Rental of ${a.item}`);
  header(doc, 'Rental agreement', a.bookingRef, 'Booking reference');

  doc.font('body').fontSize(10).fillColor(C.ink).text(
    `This agreement is between the lister and the renter named below for renting the item listed here, through the Quickett Rentals app. Quickett Rentals runs the platform and is not a party to this rental.`,
    M, doc.y, { width: CW, lineGap: 2 },
  );
  doc.moveDown(0.8);
  parties(doc, { label: 'Lister (gives the item)', p: a.lister }, { label: 'Renter (takes the item)', p: a.renter });

  sectionTitle(doc, 'Rental details');
  rows(doc, [
    ['Item', a.item],
    ['Rental period', `${a.startDate} to ${a.endDate} (${a.days} ${a.days === 1 ? 'day' : 'days'})`],
    ['Rent', rupees(a.rentPaise)],
    ['Security deposit', a.depositPaise > 0 ? `${rupees(a.depositPaise)} (refundable)` : 'None'],
    ['Pickup', a.pickupNote ?? 'As agreed in the chat'],
    ['Condition record', a.handover ? `${a.handover.photos} handover photos taken in the app on ${a.handover.at}` : 'Handover photos are taken in the app at pickup'],
  ]);

  sectionTitle(doc, 'Terms both people agreed to');
  for (const [i, t] of a.terms.entries()) {
    ensure(doc, 48);
    const y = doc.y;
    doc.font('semi').fontSize(10).fillColor(C.ink).text(`${i + 1}. ${t.title}`, M, y, { width: CW });
    doc.font('body').fontSize(9.5).fillColor(C.ink).text(t.body, M + 14, doc.y + 2, { width: CW - 14, lineGap: 1.5 });
    doc.moveDown(0.5);
  }

  sectionTitle(doc, 'How it was agreed');
  ensure(doc, 90);
  const y = doc.y;
  doc.roundedRect(M, y, CW, 78, 8).fill(C.tint);
  doc.font('body').fontSize(9.5).fillColor(C.ink).text(
    `The lister sent these dates and amounts in the app. The renter read this agreement and tapped "Agree and confirm" on ${fmtStamp(a.agreedAt)} (India time). This is an electronic record under the Information Technology Act, 2000.`,
    M + 14, y + 12, { width: CW - 28, lineGap: 1.5 },
  );
  doc.font('body').fontSize(7.5).fillColor(C.muted).text(`Agreement ${a.version} · record check ${a.hash.slice(0, 16)}`, M + 14, y + 58, { width: CW - 28 });
  doc.y = y + 90;

  footer(doc, a.company, 'Rent and deposit are paid directly to the lister. Quickett Rentals does not collect or hold this money. Problems can be reported in the app under the rental.');
  return toBuffer(doc);
}

export async function receiptPdf(r: ReceiptInput): Promise<Buffer> {
  const doc = newDoc(`Rental receipt ${r.receiptNo}`, `Receipt for ${r.item}`);
  header(doc, 'Rental receipt', r.receiptNo, 'Receipt number');

  rows(doc, [
    ['Issued on', r.issuedAt],
    ['Booking reference', r.bookingRef],
  ]);
  doc.moveDown(0.4);
  parties(doc, { label: 'Paid to (lister)', p: r.lister }, { label: 'Paid by (renter)', p: r.renter });

  sectionTitle(doc, 'Item');
  rows(doc, [
    ['Item', r.item],
    ['Rental period', `${r.startDate} to ${r.endDate} (${r.days} ${r.days === 1 ? 'day' : 'days'})`],
  ]);

  sectionTitle(doc, 'Payment');
  // Table head
  const c0 = M, c1 = M + 250, c2 = M + 380;
  let y = doc.y;
  doc.rect(M, y, CW, 24).fill(C.sand);
  doc.font('semi').fontSize(8.5).fillColor(C.muted);
  doc.text('DESCRIPTION', c0 + 10, y + 8, { lineBreak: false });
  doc.text('PAID BY', c1, y + 8, { lineBreak: false });
  doc.text('AMOUNT', c2, y + 8, { width: M + CW - c2 - 10, align: 'right', lineBreak: false });
  y += 32;
  for (const l of r.lines) {
    doc.font('semi').fontSize(10).fillColor(C.ink).text(l.label, c0 + 10, y, { width: 230, lineBreak: false });
    doc.font('body').fontSize(8.5).fillColor(C.muted).text(l.sub, c0 + 10, y + 14, { width: 230, lineBreak: false });
    doc.font('body').fontSize(9.5).fillColor(C.ink).text(l.method, c1, y, { width: 125, lineBreak: false });
    doc.font('body').fontSize(8.5).fillColor(C.muted).text(l.when, c1, y + 14, { width: 125, lineBreak: false });
    doc.font('semi').fontSize(10).fillColor(C.ink).text(rupees(l.amountPaise), c2, y, { width: M + CW - c2 - 10, align: 'right', lineBreak: false });
    y += 36;
    doc.moveTo(M, y - 6).lineTo(M + CW, y - 6).lineWidth(0.5).stroke(C.line);
  }
  doc.roundedRect(M + CW - 220, y + 2, 220, 40, 8).fill(C.tint);
  doc.font('body').fontSize(9.5).fillColor(C.ink).text('Total paid', M + CW - 206, y + 16, { lineBreak: false });
  doc.font('bold').fontSize(14).fillColor(C.purple).text(rupees(r.totalPaise), M + CW - 120, y + 13, { width: 106, align: 'right', lineBreak: false });
  doc.y = y + 58;

  if (r.depositNote) {
    doc.font('body').fontSize(9).fillColor(C.muted).text(r.depositNote, M, doc.y, { width: CW });
    doc.moveDown(0.6);
  }
  doc.font('body').fontSize(9).fillColor(C.ink).text(
    'The lister confirmed in the Quickett Rentals app that this money reached them. The rental agreement for this booking is available in the app.',
    M, doc.y, { width: CW, lineGap: 1.5 },
  );

  footer(doc, r.company, 'Paid directly to the lister. Quickett Rentals did not collect or hold this money and charges no fee on it. This is a payment receipt, not a tax invoice.');
  return toBuffer(doc);
}

/** "4 Dec 2026, 6:10 pm" in India time. */
export function fmtStamp(d: Date) {
  return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
}
export const fmtDay = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
