import { removeMobileNumbers, stripInvisible } from './phone-guard.ts';

// Keeps contact details out of listing text. People try to dodge the
// "contact through the app" flow by writing numbers in creative ways, so the
// patterns are broad on purpose. Input is length-limited before it gets here
// (max 1,000 chars), and none of these patterns backtrack badly.
// Mobile numbers are found by the shared normaliser in phone-guard.ts (other
// scripts' digits, number words, emoji digits, odd separators).

const PATTERNS: Array<[RegExp, string]> = [
  // links
  [/\bhttps?:\/\/\S+/gi, '[link removed]'],
  [/\bwww\.\S+/gi, '[link removed]'],
  [/\b[a-z0-9-]{2,}\.(?:com|in|net|org|io|co|me|ly|xyz|app|link)\b\S*/gi, '[link removed]'],
  // emails
  [/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi, '[email removed]'],
];

const HTML_TAG = /<\/?[a-z][^>]{0,200}>/gi;

export interface CleanResult {
  text: string;
  removed: boolean;
}

// Also drops invisible and bidi characters (a second line of defence; parse() removes them first).
export function stripHtml(input: string): string {
  return stripInvisible(input).replace(HTML_TAG, '').replace(/[<>]/g, '');
}

export function cleanListingText(input: string): CleanResult {
  const mobiles = removeMobileNumbers(stripHtml(input).replace(/\s+\n/g, '\n').trim());
  let text = mobiles.text;
  let removed = mobiles.removed;
  for (const [re, replacement] of PATTERNS) {
    const next = text.replace(re, replacement);
    if (next !== text) removed = true;
    text = next;
  }
  return { text, removed };
}

// Words that show up again and again in rental scams. Matching only flags the
// listing for review; it never blocks it outright.
const SCAM_WORDS = [
  'advance payment',
  'pay advance',
  'advance pay',
  'token amount',
  'booking amount',
  'send otp',
  'share otp',
  'gift card',
  'paytm first',
  'pehle payment',
  'advance dena',
  'courier charge',
  'army officer',
  'cod not available',
];

export function scamHits(text: string): string[] {
  const lower = text.toLowerCase();
  return SCAM_WORDS.filter((w) => lower.includes(w));
}
