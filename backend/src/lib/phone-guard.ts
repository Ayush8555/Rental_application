// Stops Indian mobile numbers from reaching other people through free text
// (chat, pickup notes, listing text, reviews, names, requests, shop pages, UPI
// IDs). People get creative to move a conversation off the app: "nine eight
// seven…", "९८७", "৯৮৭", "9️⃣8️⃣", "❾❽", "98 // 76 // 54", "98765 then 43210",
// letters between the digits, or the number split over a few messages. So the
// text is first normalised into plain digits, then digit runs that sit close
// together are joined and checked for a 10-digit mobile (6-9 first, with an
// optional +91 / 91 / 0 in front).
//
// One normaliser for the whole server: every free-text check uses this file.

// ---------------------------------------------------------------- digits from any script

// Every Unicode decimal digit block (\p{Nd}) is 10 code points in a row, 0 first.
// The value of a digit is its distance from the start of its block.
const ND = /\p{Nd}/u;
const ndCache = new Map<number, number>();
function decimalValue(cp: number): number | null {
  if (cp >= 0x30 && cp <= 0x39) return cp - 0x30;
  const cached = ndCache.get(cp);
  if (cached !== undefined) return cached;
  if (!ND.test(String.fromCodePoint(cp))) return null;
  let start = cp;
  while (start > 0 && cp - start < 60 && ND.test(String.fromCodePoint(start - 1))) start--;
  const v = (cp - start) % 10;
  ndCache.set(cp, v);
  return v;
}

// Enclosed digits that NFKC leaves alone (dingbats, negative and double circled).
function enclosedDigits(cp: number): string | null {
  if (cp >= 0x2776 && cp <= 0x277f) return String(cp - 0x2776 + 1); // ❶..❿
  if (cp >= 0x2780 && cp <= 0x2789) return String(cp - 0x2780 + 1); // ➀..➉
  if (cp >= 0x278a && cp <= 0x2793) return String(cp - 0x278a + 1); // ➊..➓
  if (cp >= 0x24eb && cp <= 0x24f4) return String(cp - 0x24eb + 11); // ⓫..⓴
  if (cp >= 0x24f5 && cp <= 0x24fe) return String(cp - 0x24f5 + 1); // ⓵..⓾
  if (cp === 0x24ff || cp === 0x1f10b || cp === 0x1f10c) return '0'; // ⓿ 🄋 🄌
  return null;
}

// Invisible characters people put between digits, and the keycap parts of 1️⃣.
// Every format character (\p{Cf}: zero-width spaces and joiners, bidi controls
// such as U+202E that make "0123456789" DISPLAY as "9876543210") and the
// Hangul fillers, which are letters that draw nothing.
const DROP = new Set([0x034f, 0x180b, 0x180c, 0x180d, 0xfe0e, 0xfe0f, 0x20e3, 0x3164, 0x115f, 0x1160, 0xffa0]);
const FORMAT = /\p{Cf}/u;
const isDropped = (cp: number) => DROP.has(cp) || FORMAT.test(String.fromCodePoint(cp));

/**
 * Removes characters that draw nothing or reorder text (bidi controls, zero
 * width spaces, Hangul fillers, soft hyphen...) from text a person typed.
 * Zero-width joiner and non-joiner are kept: Indian scripts and emoji need them
 * to draw correctly, and they cannot reorder or hide text.
 */
const INVISIBLE = /(?![\u200c\u200d])[\p{Cf}\u034f\u180b-\u180d\u3164\u115f\u1160\uffa0]/gu;
export const stripInvisible = (text: string) => text.replace(INVISIBLE, '');

// Cyrillic and Greek letters that look like Latin ones ("ninе" with a Cyrillic е).
const LOOKALIKE: Record<string, string> = {
  а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', у: 'y', х: 'x', і: 'i', ј: 'j', ѕ: 's', һ: 'h', ԁ: 'd', ԛ: 'q', ԝ: 'w', ν: 'v',
  А: 'A', В: 'B', Е: 'E', К: 'K', М: 'M', Н: 'H', О: 'O', Р: 'P', С: 'C', Т: 'T', Х: 'X', І: 'I', Ѕ: 'S',
  ο: 'o', α: 'a', ε: 'e', ι: 'i', τ: 't', κ: 'k', ρ: 'p', υ: 'u', Ο: 'O', Ε: 'E', Ι: 'I', Τ: 'T', Ν: 'N', Ζ: 'Z', Α: 'A', Β: 'B', Η: 'H', Κ: 'K', Μ: 'M', Ρ: 'P', Χ: 'X',
};

// ---------------------------------------------------------------- number words

// Words that almost never mean anything else in chat: always read as digits.
const STRONG: Record<string, string> = {
  // English
  zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9',
  // Hindi / Hinglish
  shunya: '0', sunya: '0', shoonya: '0', ek: '1', teen: '3', char: '4', chaar: '4', chār: '4', paanch: '5', panch: '5', panj: '5',
  chhe: '6', chhah: '6', chah: '6', saat: '7', aath: '8', nau: '9', nao: '9',
  // Marathi
  don: '2', saha: '6', pach: '5', nou: '9',
  // Bengali
  shunyo: '0', shunno: '0', dui: '2', chhoy: '6', choy: '6', noy: '9', aat: '8',
  // Gujarati
  tran: '3', chha: '6', nav: '9', aanth: '8',
  // Punjabi
  sifar: '0', ikk: '1', tinn: '3', satt: '7', atth: '8',
  // Tamil
  poojyam: '0', pujyam: '0', onru: '1', ondru: '1', onnu: '1', irandu: '2', rendu: '2', randu: '2', moonru: '3', munru: '3', moonu: '3', moonnu: '3',
  naangu: '4', nalu: '4', naalu: '4', ainthu: '5', anju: '5', anchu: '5', aaru: '6', ezhu: '7', elu: '7', ettu: '8', onbathu: '9', ombodu: '9', onpathu: '9',
  // Telugu / Kannada
  sunna: '0', sonne: '0', okati: '1', ondu: '1', eradu: '2', moodu: '3', mudu: '3', mooru: '3', naalugu: '4', nalugu: '4', naalku: '4',
  aidu: '5', edu: '7', enimidi: '8', entu: '8', tommidi: '9', ombattu: '9',
  // Devanagari
  शून्य: '0', सुन्न: '0', जीरो: '0', ज़ीरो: '0', एक: '1', दो: '2', तीन: '3', चार: '4', पांच: '5', पाँच: '5', छह: '6', छः: '6', छे: '6', छै: '6',
  सात: '7', आठ: '8', नौ: '9', नो: '9', दोन: '2', सहा: '6', पाच: '5',
};
// Ordinary words that are also number words or sound like one ("I ate for two
// days"). Read as digits only inside a run of 3 or more number words, so a
// normal sentence keeps its meaning.
const WEAK: Record<string, string> = {
  oh: '0', o: '0', won: '1', to: '2', too: '2', tu: '2', do: '2', be: '2', tree: '3', tin: '3', for: '4', fore: '4', sex: '6', che: '6',
  sat: '7', ate: '8', ath: '8', no: '9', nain: '9', sifr: '0',
};
const WORDS: Record<string, string> = { ...WEAK, ...STRONG };
const REPEAT: Record<string, number> = { double: 2, dabal: 2, dubal: 2, triple: 3, tripal: 3, डबल: 2, ट्रिपल: 3 };
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const byLength = (a: string, b: string) => b.length - a.length;
const WORD_ALT = Object.keys(WORDS).sort(byLength).map(escapeRe).join('|');
// One token: number words glued together ("nineeightseven"), not part of a longer word ("someone").
const TOKEN = `(?<![\\p{L}\\p{M}])(?:${WORD_ALT})+(?![\\p{L}\\p{M}])`;
// A run of tokens with spaces, punctuation or emoji between them.
const WORD_RUN_RE = new RegExp(`${TOKEN}(?:[\\s\\p{P}\\p{S}]{1,6}${TOKEN})*`, 'giu');
const WORD_ONE_RE = new RegExp(WORD_ALT, 'giu');
const lookup = (table: Record<string, string>, w: string) => table[w.toLowerCase()] ?? table[w];
// "n i n e e i g h t": three or more single letters with gaps are read as one word.
const SPACED_LETTERS_RE = /(?<![\p{L}\p{M}])\p{L}(?:[\s.\-_,*]+\p{L}(?![\p{L}\p{M}])){2,}/gu;
const REPEAT_RE = new RegExp(`(?<![\\p{L}\\p{M}])(${Object.keys(REPEAT).map(escapeRe).join('|')})[\\s\\-_.]*(\\d)`, 'giu');

// ---------------------------------------------------------------- normalise with a position map

interface Norm {
  /** Normalised text: every digit in any script is now 0-9. */
  text: string;
  /** For each character of `text`, where it came from in the original: [start, end). */
  from: number[];
  to: number[];
}

function normaliseWithMap(input: string): Norm {
  const chars: string[] = [];
  const from: number[] = [];
  const to: number[] = [];
  const push = (s: string, a: number, b: number) => {
    for (const ch of s) {
      // Keep one entry per UTF-16 unit so indexes into the string line up.
      for (let k = 0; k < ch.length; k++) {
        chars.push(ch[k]!);
        from.push(a);
        to.push(b);
      }
    }
  };
  let i = 0;
  while (i < input.length) {
    const cp = input.codePointAt(i)!;
    const len = cp > 0xffff ? 2 : 1;
    if (!isDropped(cp)) {
      const dv = decimalValue(cp);
      if (dv !== null) push(String(dv), i, i + len);
      else {
        const enc = enclosedDigits(cp);
        // NFKC turns full-width digits, ①, ⑴, ¹ and similar into plain ones.
        const ch = String.fromCodePoint(cp);
        push(enc ?? LOOKALIKE[ch] ?? ch.normalize('NFKC'), i, i + len);
      }
    }
    i += len;
  }
  let n: Norm = { text: chars.join(''), from, to };

  // Spaced-out letters joined back up.
  n = replaceMapped(n, SPACED_LETTERS_RE, (m) => m.replace(/[^\p{L}]/gu, ''));
  // Number words to digits: strong words always, weak ones only in a run of 3+.
  n = replaceMapped(n, WORD_RUN_RE, (m) => {
    const many = (m.match(WORD_ONE_RE) ?? []).length >= 3;
    return m.replace(new RegExp(TOKEN, 'giu'), (tok) => {
      const words = tok.match(WORD_ONE_RE) ?? [];
      if (!many && words.some((w) => lookup(STRONG, w) === undefined)) return tok;
      return words.map((w) => lookup(WORDS, w) ?? w).join('');
    });
  });
  // "double 9" -> "99".
  n = replaceMapped(n, REPEAT_RE, (_m, word: string, d: string) => d.repeat(REPEAT[word.toLowerCase()] ?? REPEAT[word] ?? 1));

  // Letters that look like digits, only when they sit next to a digit.
  let t = n.text;
  t = t
    .replace(/(?<=\d[\s.\-_/]*)[oO](?![a-zA-Z])/g, '0')
    .replace(/[oO](?=[\s.\-_/]*\d)(?<![a-zA-Z][oO])/g, '0')
    .replace(/(?<=\d[\s.\-_/]*)[lI|](?![a-zA-Z])/g, '1')
    .replace(/[lI|](?=[\s.\-_/]*\d)(?<![a-zA-Z][lI|])/g, '1');
  // Same length as before, so the position map still holds.
  return { text: t, from: n.from, to: n.to };
}

/** Regex replace that keeps the position map: a replaced span maps to its whole original range. */
function replaceMapped(n: Norm, re: RegExp, fn: (...args: string[]) => string): Norm {
  const text: string[] = [];
  const from: number[] = [];
  const to: number[] = [];
  let last = 0;
  re.lastIndex = 0;
  for (let m = re.exec(n.text); m; m = re.exec(n.text)) {
    if (m[0].length === 0) {
      re.lastIndex++;
      continue;
    }
    for (let k = last; k < m.index; k++) {
      text.push(n.text[k]!);
      from.push(n.from[k]!);
      to.push(n.to[k]!);
    }
    const rep = fn(...(m as unknown as string[]));
    const a = n.from[m.index]!;
    const b = n.to[m.index + m[0].length - 1]!;
    for (const ch of rep) {
      text.push(ch);
      from.push(a);
      to.push(b);
    }
    last = m.index + m[0].length;
  }
  for (let k = last; k < n.text.length; k++) {
    text.push(n.text[k]!);
    from.push(n.from[k]!);
    to.push(n.to[k]!);
  }
  return { text: text.join(''), from, to };
}

/** Turns look-alike characters and number words into plain digits. */
export function normaliseDigits(text: string): string {
  return normaliseWithMap(text).text;
}

// ---------------------------------------------------------------- finding a mobile number

// Full dates are common in rental talk ("7/12/2026 to 9/12/2026") and must not
// look like a number. Only dates with a real 20xx year are skipped, so short
// forms cannot be used to hide part of a number.
const DATE_RE = /(?<!\d)(?:(?:0?[1-9]|[12]\d|3[01])[/.-](?:0?[1-9]|1[0-2])[/.-]20[2-3]\d|20[2-3]\d-(?:0?[1-9]|1[0-2])-(?:0?[1-9]|[12]\d|3[01]))(?!\d)/g;

// Between two parts of a number we accept:
// - anything without letters (spaces, dots, slashes, emoji, symbols), however long;
// - one short word of up to 4 letters ("then", "aur", "a", "x");
// - only "joining" words ("second half is", "and the rest", "baaki");
// - at most 12 letters across the break between two chat messages.
// Gaps are measured in letters (code points), after spaces, punctuation,
// symbols and emoji are dropped. Other text in between ("per day for") means
// the digits are unrelated.
const LETTERS = /[\p{L}\p{M}]+/gu;
const JOINERS = new Set([
  'first', 'second', 'third', 'half', 'part', 'parts', 'rest', 'remaining', 'last', 'next', 'then', 'and', 'is', 'are', 'the', 'my', 'of',
  'other', 'digits', 'digit', 'number', 'num', 'no', 'nos', 'continued', 'cont', 'plus',
  'start', 'starts', 'starting', 'end', 'ends', 'ending', 'with', 'after', 'that',
  'aur', 'or', 'baki', 'baaki', 'phir', 'fir', 'hai', 'hain', 'ke', 'ka', 'ki', 'baad', 'aage', 'pehla', 'pehle', 'dusra', 'doosra', 'aadha', 'adha',
]);
// Marks where one chat message ends and the next begins (a private-use character).
const MSG_BREAK = '\uE000';
function joinable(gap: string) {
  const words = gap.match(LETTERS) ?? [];
  const letters = words.reduce((n, w) => n + [...w].length, 0);
  if (letters === 0) return true;
  if (words.length === 1 && letters <= 4) return true;
  if (words.length <= 6 && words.every((w) => JOINERS.has(w.toLowerCase()))) return true;
  // Across messages only a few letters may sit between digit groups ("ok",
  // "then"), so normal chats that mention a few small numbers are not joined.
  return gap.includes(MSG_BREAK) && letters <= 4;
}

const MOBILE_EXACT = /^(?:91|0)?[6-9]\d{9}$/;
const MOBILE_TAIL = /[6-9]\d{9}$/;

interface Run {
  digits: string;
  start: number;
  end: number;
}

/** Spans [start, end) in the ORIGINAL text that carry a mobile number. */
export function findMobileSpans(input: string): Array<[number, number]> {
  const n = normaliseWithMap(input);
  const t = n.text.replace(DATE_RE, (m) => ' '.repeat(m.length));
  const spans = spansIn(t, n.from, n.to);
  // The same number written backwards ("0123456789", often shown the right way
  // round with a right-to-left mark): read the text from the end too.
  const last = t.length - 1;
  // Reversed text with the maps reversed and swapped: a span found there comes
  // back as [end, start] of the original text.
  const rev = t.split('').reverse().join('');
  const back = spansIn(rev, n.to.map((_, k) => n.to[last - k]!), n.from.map((_, k) => n.from[last - k]!));
  for (const [a, b] of back) {
    const s0 = Math.min(a, b);
    const s1 = Math.max(a, b);
    if (!spans.some(([x, y]) => x <= s0 && y >= s1)) spans.push([s0, s1]);
  }
  return mergeSpans(spans);
}

function mergeSpans(spans: Array<[number, number]>): Array<[number, number]> {
  const sorted = [...spans].sort((x, y) => x[0] - y[0]);
  const out: Array<[number, number]> = [];
  for (const sp of sorted) {
    const prev = out[out.length - 1];
    if (prev && sp[0] <= prev[1]) prev[1] = Math.max(prev[1], sp[1]);
    else out.push([sp[0], sp[1]]);
  }
  return out;
}

function spansIn(t: string, from: number[], to: number[]): Array<[number, number]> {
  const runs: Run[] = [];
  for (const m of t.matchAll(/\d+/g)) runs.push({ digits: m[0], start: m.index, end: m.index + m[0].length });

  const spans: Array<[number, number]> = [];
  let i = 0;
  while (i < runs.length) {
    let hitEnd = -1;
    // A single long run: any mobile at its end (an account number that ends in one counts too).
    if (runs[i]!.digits.length >= 10 && MOBILE_TAIL.test(runs[i]!.digits)) hitEnd = i;
    if (hitEnd < 0) {
      let acc = runs[i]!.digits;
      for (let j = i + 1; j < runs.length && acc.length < 12; j++) {
        if (!joinable(t.slice(runs[j - 1]!.end, runs[j]!.start))) break;
        acc += runs[j]!.digits;
        if (acc.length > 12) break;
        if (MOBILE_EXACT.test(acc) || (acc.length > 10 && MOBILE_TAIL.test(acc) && acc.length <= 12)) {
          hitEnd = j;
          break;
        }
      }
      if (hitEnd < 0 && MOBILE_EXACT.test(runs[i]!.digits)) hitEnd = i;
    }
    if (hitEnd >= 0) {
      spans.push([from[runs[i]!.start]!, to[runs[hitEnd]!.end - 1]!]);
      i = hitEnd + 1;
    } else i++;
  }
  return spans;
}

/**
 * True if the text carries a mobile number. `previous` is the sender's recent
 * messages in the same chat (oldest first): a number split over several
 * messages is caught when they are read together.
 */
export function hasMobileNumber(text: string, previous?: string | null | ReadonlyArray<string>): boolean {
  if (findMobileSpans(text).length) return true;
  const before = previous === null || previous === undefined ? [] : typeof previous === 'string' ? [previous] : previous;
  if (!before.length) return false;
  return findMobileSpans([...before, text].join(MSG_BREAK)).length > 0;
}

/** Replaces every mobile number in the text. Returns the new text and whether anything changed. */
export function removeMobileNumbers(text: string, replacement = '[number removed]'): { text: string; removed: boolean } {
  const spans = findMobileSpans(text);
  if (!spans.length) return { text, removed: false };
  let out = text;
  for (let k = spans.length - 1; k >= 0; k--) {
    const [a, b] = spans[k]!;
    // Take a leading "+" with the number.
    const s = a > 0 && out[a - 1] === '+' ? a - 1 : a;
    out = out.slice(0, s) + replacement + out.slice(b);
  }
  return { text: out, removed: true };
}

// Money ("₹1,500", "Rs. 2000", "INR 900") is not a contact detail.
const MONEY_RE = /(?:₹|\brs\.?|\binr)\s*\d[\d,]*(?:\.\d+)?/giu;

/**
 * Digits that could be part of a phone number: look-alikes and number words
 * turned into digits, full dates and money amounts left out. Short free text
 * (item requests, payout names) with 7 or more is refused as a likely number.
 */
export const contactDigitCount = (text: string) =>
  (normaliseDigits(text).replace(DATE_RE, ' ').replace(MONEY_RE, ' ').match(/\d/g) ?? []).length;

/** Digits in the text once look-alikes and number words are turned into digits. */
export const digitCount = (text: string) => (normaliseDigits(text).match(/\d/g) ?? []).length;

// ---------------------------------------------------------------- names

// Letters (any script, so Hindi names work), marks, spaces, dots, apostrophes.
export const NAME_RE = /^[\p{L}\p{M}][\p{L}\p{M} .']{1,39}$/u;
// "Zalgo" text stacks many combining marks on one letter. Real names in Indian
// scripts need at most 3 per letter (for example a vowel sign, a nasal mark and
// a nukta), and an accented Latin letter needs one generic accent.
const TOO_MANY_MARKS = /\p{M}{4,}/u;
// Ranges of combining marks only (no base letters), so the class cannot split a character.
// eslint-disable-next-line no-misleading-character-class
const STACKED_ACCENTS = /[\u0300-\u036f\u1ab0-\u1aff\u1dc0-\u1dff\u20d0-\u20ff\ufe20-\ufe2f]{2,}/u;

/** Null when the name is fine, else a message the person can act on. */
export function nameProblem(name: string): string | null {
  if (!NAME_RE.test(name)) return 'Use letters, spaces and dots only';
  if (TOO_MANY_MARKS.test(name) || STACKED_ACCENTS.test(name)) return 'Remove the extra marks from the name';
  if (hasMobileNumber(name) || digitCount(name) >= 4) return 'Type your name only, without numbers';
  return null;
}

/** Zod refinement for a person's name: `z.string().superRefine(nameRule)`. */
export function nameRule(name: string, ctx: { addIssue: (i: { code: 'custom'; message: string }) => void }) {
  const problem = nameProblem(name);
  if (problem) ctx.addIssue({ code: 'custom', message: problem });
}

/** A UPI handle (before the @) that hides a phone number, or 7+ digits of one. */
export const upiHandleHasNumber = (handle: string) => hasMobileNumber(handle) || digitCount(handle) >= 7;
