import PDFDocument from 'pdfkit';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { formatInr, inrInWords } from '../lib/money.ts';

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
  paidOn: string; // "4 Dec 2026", the last payment
  methods: string; // "UPI and cash"
  lines: Array<{ label: string; sub: string; amountPaise: number; method: string; when: string }>;
  pending: Array<{ label: string; amountPaise: number }>;
  totalPaise: number;
  confirmedBy: string; // lister's first name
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

/** A small tick drawn as a path, so it never depends on a font glyph. */
function tick(doc: PDFKit.PDFDocument, x: number, y: number, size: number, color: string) {
  doc.save().lineWidth(size / 6).lineCap('round').lineJoin('round')
    .moveTo(x, y + size * 0.55).lineTo(x + size * 0.38, y + size * 0.9).lineTo(x + size, y + size * 0.15).stroke(color).restore();
}

const initials = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0] ?? '').join('').toUpperCase();

export async function receiptPdf(r: ReceiptInput): Promise<Buffer> {
  const doc = newDoc(`Rental receipt ${r.receiptNo}`, `Receipt for ${r.item}`);
  const right = M + CW;
  const full = r.pending.length === 0;

  // ---- Brand band
  doc.rect(0, 0, W, 150).fill(C.purple);
  logo(doc, M, 30, 44);
  doc.font('script').fontSize(22).fillColor('#ffffff').text('Quickett Rentals', M + 56, 34, { lineBreak: false });
  doc.font('body').fontSize(9).fillColor('#d9c8ec').text('Rent anything near you', M + 57, 62, { lineBreak: false });
  doc.font('semi').fontSize(9).fillColor('#d9c8ec').text('RENTAL RECEIPT', M, 36, { width: CW, align: 'right', characterSpacing: 1.6 });
  doc.font('bold').fontSize(13).fillColor('#ffffff').text(r.receiptNo, M, 52, { width: CW, align: 'right' });

  // ---- Amount card, lifted over the band
  const cy = 96, ch = 104;
  doc.roundedRect(M + 1, cy + 3, CW, ch, 12).fill('#e9e0d4');
  doc.roundedRect(M, cy, CW, ch, 12).fill(C.paper);
  doc.font('body').fontSize(9.5).fillColor(C.muted).text('Amount paid', M + 22, cy + 20, { lineBreak: false });
  doc.font('bold').fontSize(30).fillColor(C.ink).text(rupees(r.totalPaise), M + 22, cy + 34, { lineBreak: false });
  doc.font('body').fontSize(8.5).fillColor(C.muted).text(inrInWords(r.totalPaise), M + 22, cy + 76, { width: CW - 220, lineBreak: false, ellipsis: true });
  // Status pill
  const pill = full ? 'Paid in full' : 'Rent paid';
  doc.font('semi').fontSize(10);
  const pw = doc.widthOfString(pill) + 40, px = right - 22 - pw, py = cy + 22;
  doc.roundedRect(px, py, pw, 26, 13).fill(full ? '#e3f3ef' : '#fbf0d9');
  if (full) tick(doc, px + 13, py + 8, 10, C.teal);
  else doc.circle(px + 18, py + 13, 4).fill('#a86a00');
  doc.fillColor(full ? C.teal : '#8a5800').text(pill, px + 29, py + 8, { lineBreak: false });
  doc.font('body').fontSize(8.5).fillColor(C.muted).text(`on ${r.paidOn}`, M, py + 34, { width: CW - 22, align: 'right' });

  // ---- Key facts in four columns
  let y = cy + ch + 22;
  const facts: Array<[string, string]> = [['Issued on', r.issuedAt], ['Booking reference', r.bookingRef], ['Paid by', r.methods], ['Rental period', `${r.days} ${r.days === 1 ? 'day' : 'days'}`]];
  const fw = CW / facts.length;
  facts.forEach(([k, v], i) => {
    const x = M + i * fw;
    if (i) doc.moveTo(x - 10, y).lineTo(x - 10, y + 30).lineWidth(0.6).stroke(C.line);
    doc.font('body').fontSize(8).fillColor(C.muted).text(k.toUpperCase(), x, y, { width: fw - 16, characterSpacing: 0.5, lineBreak: false });
    doc.font('semi').fontSize(9.5).fillColor(C.ink).text(v, x, y + 14, { width: fw - 16, lineBreak: false, ellipsis: true });
  });
  y += 46;

  // ---- From / to
  const bw = (CW - 14) / 2, bh = 64;
  for (const [i, s] of ([[0, { label: 'Received by (lister)', p: r.lister }], [1, { label: 'Paid by (renter)', p: r.renter }]] as const)) {
    const x = M + i * (bw + 14);
    doc.roundedRect(x, y, bw, bh, 10).fill(C.sand);
    doc.circle(x + 32, y + bh / 2, 17).fill(i === 0 ? C.purple : C.teal);
    const ini = initials(s.p.name);
    doc.font(font(ini, 'semi')).fontSize(11).fillColor('#ffffff').text(ini, x + 15, y + bh / 2 - 7, { width: 34, align: 'center', lineBreak: false });
    doc.font('body').fontSize(8).fillColor(C.muted).text(s.label, x + 60, y + 13, { width: bw - 72, lineBreak: false });
    doc.font(font(s.p.name, 'semi')).fontSize(12).fillColor(C.ink).text(s.p.name, x + 60, y + 26, { width: bw - 72, lineBreak: false, ellipsis: true });
    doc.font('body').fontSize(8.5).fillColor(C.muted).text(s.p.city ?? '', x + 60, y + 43, { width: bw - 72, lineBreak: false });
  }
  y += bh + 20;

  // ---- What was rented
  doc.font('semi').fontSize(9).fillColor(C.purple).text('ITEM RENTED', M, y, { characterSpacing: 0.8 });
  y += 16;
  doc.font(font(r.item, 'semi')).fontSize(13).fillColor(C.ink).text(r.item, M, y, { width: CW, lineBreak: false, ellipsis: true });
  y += 19;
  doc.font('body').fontSize(9.5).fillColor(C.muted).text(`${r.startDate}  to  ${r.endDate}`, M, y, { lineBreak: false });
  y += 24;

  // ---- Payment table
  doc.font('semi').fontSize(9).fillColor(C.purple).text('PAYMENT DETAILS', M, y, { characterSpacing: 0.8 });
  y += 18;
  const c1 = M + 252, c2 = M + 392, aw = right - c2 - 12;
  doc.moveTo(M, y).lineTo(right, y).lineWidth(1.2).stroke(C.ink);
  y += 8;
  doc.font('semi').fontSize(8).fillColor(C.muted);
  doc.text('DESCRIPTION', M + 12, y, { lineBreak: false });
  doc.text('METHOD', c1, y, { lineBreak: false });
  doc.text('AMOUNT', c2, y, { width: aw, align: 'right', lineBreak: false });
  y += 18;
  doc.moveTo(M, y).lineTo(right, y).lineWidth(0.6).stroke(C.line);
  y += 12;
  for (const l of r.lines) {
    doc.font('semi').fontSize(10).fillColor(C.ink).text(l.label, M + 12, y, { width: 230, lineBreak: false });
    doc.font('body').fontSize(8.5).fillColor(C.muted).text(l.sub, M + 12, y + 15, { width: 230, lineBreak: false });
    doc.font('body').fontSize(9.5).fillColor(C.ink).text(l.method, c1, y, { width: 130, lineBreak: false });
    doc.font('body').fontSize(8.5).fillColor(C.muted).text(l.when, c1, y + 15, { width: 130, lineBreak: false });
    doc.font('semi').fontSize(10.5).fillColor(C.ink).text(rupees(l.amountPaise), c2, y, { width: aw, align: 'right', lineBreak: false });
    y += 37;
    doc.moveTo(M, y - 9).lineTo(right, y - 9).lineWidth(0.6).stroke(C.line);
  }
  for (const l of r.pending) {
    doc.font('semi').fontSize(10).fillColor(C.muted).text(l.label, M + 12, y, { width: 230, lineBreak: false });
    doc.font('body').fontSize(8.5).fillColor(C.muted).text('Not received yet, not counted below', M + 12, y + 15, { width: 230, lineBreak: false });
    doc.roundedRect(c1, y - 2, 40, 16, 8).fill('#fbf0d9');
    doc.font('semi').fontSize(8).fillColor('#8a5800').text('Due', c1, y + 2, { width: 40, align: 'center', lineBreak: false });
    doc.font('body').fontSize(10.5).fillColor(C.muted).text(rupees(l.amountPaise), c2, y, { width: aw, align: 'right', lineBreak: false });
    y += 37;
    doc.moveTo(M, y - 9).lineTo(right, y - 9).lineWidth(0.6).stroke(C.line);
  }

  // ---- Totals
  const tx = M + CW - 250;
  const sumRow = (k: string, v: string, vColor: string = C.ink) => {
    doc.font('body').fontSize(9.5).fillColor(C.muted).text(k, tx, y, { lineBreak: false });
    doc.font('semi').fontSize(9.5).fillColor(vColor).text(v, tx, y, { width: 238, align: 'right', lineBreak: false });
    y += 18;
  };
  y += 2;
  sumRow('Subtotal', rupees(r.totalPaise));
  sumRow('Quickett Rentals fee', '₹0 (free)', C.teal);
  y += 4;
  doc.roundedRect(tx - 12, y, 262, 42, 10).fill(C.purple);
  doc.font('semi').fontSize(10.5).fillColor('#ffffff').text('Total paid', tx, y + 14, { lineBreak: false });
  doc.font('bold').fontSize(16).fillColor('#ffffff').text(rupees(r.totalPaise), tx, y + 11, { width: 238, align: 'right', lineBreak: false });
  y += 56;

  // ---- Notes
  const notes = [
    `${r.confirmedBy} confirmed in the Quickett Rentals app that this money reached them.`,
    ...(r.depositNote ? [r.depositNote] : []),
    'The rental agreement for this booking is in the app, under the rental.',
  ];
  doc.roundedRect(M, y, CW, 18 + notes.length * 17, 10).fill(C.sand);
  let ny = y + 12;
  for (const n of notes) {
    tick(doc, M + 14, ny + 2, 7, C.teal);
    doc.font('body').fontSize(8.8).fillColor(C.ink).text(n, M + 30, ny, { width: CW - 44, lineBreak: false, ellipsis: true });
    ny += 17;
  }
  y += 18 + notes.length * 17 + 16;

  // ---- Sign-off, one line (only when it fits above the footer)
  if (y + 20 < doc.page.height - M - 34) {
    doc.font('script').fontSize(14).fillColor(C.purple).text('Thank you for renting with Quickett', M, y, { lineBreak: false });
    doc.font('body').fontSize(8.5).fillColor(C.muted).text('Questions? Write to us from Help in the app.', M, y + 5, { width: CW, align: 'right', lineBreak: false });
  }

  footer(doc, r.company, 'Paid directly to the lister. Quickett Rentals did not collect or hold this money and charges no fee on it. This is a payment receipt, not a tax invoice.');
  return toBuffer(doc);
}

/** "4 Dec 2026, 6:10 pm" in India time. */
export function fmtStamp(d: Date) {
  return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
}
export const fmtDay = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
