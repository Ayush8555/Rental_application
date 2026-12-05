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
  // Common misspellings ("nyn ait sevn sicks fiv for thri tu wun zeero").
  zeero: '0', ziro: '0', jero: '0', wun: '1', wan: '1', van: '1', tw: '2', thri: '3', thre: '3', tri: '3', foor: '4', fiv: '5', fiev: '5', fyv: '5',
  sicks: '6', siks: '6', sics: '6', sixx: '6', sevn: '7', sevan: '7', saven: '7', ait: '8', aitt: '8', eit: '8', nyn: '9', nin: '9', nien: '9',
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

// Tens and teens: "ninety eight seventy six" is 98 76. English and Hindi.
const EN_TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const EN_TEENS: Record<string, number> = {
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
};
const EN_UNITS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };
const EN_TENS_RE = new RegExp(
  `(?<![\\p{L}\\p{M}])(?:(${Object.keys(EN_TENS).join('|')})(?:[\\s-]{0,3}(${Object.keys(EN_UNITS).join('|')}))?|(${Object.keys(EN_TEENS).join('|')}))(?![\\p{L}\\p{M}])`,
  'giu',
);
// Hindi 10 to 99 (1 to 9 are in STRONG above).
const HI_WORDS = [
  'दस', 'ग्यारह', 'बारह', 'तेरह', 'चौदह', 'पंद्रह', 'सोलह', 'सत्रह', 'अठारह', 'उन्नीस',
  'बीस', 'इक्कीस', 'बाईस', 'तेईस', 'चौबीस', 'पच्चीस', 'छब्बीस', 'सत्ताईस', 'अट्ठाईस', 'उनतीस',
  'तीस', 'इकतीस', 'बत्तीस', 'तैंतीस', 'चौंतीस', 'पैंतीस', 'छत्तीस', 'सैंतीस', 'अड़तीस', 'उनतालीस',
  'चालीस', 'इकतालीस', 'बयालीस', 'तैंतालीस', 'चवालीस', 'पैंतालीस', 'छियालीस', 'सैंतालीस', 'अड़तालीस', 'उनचास',
  'पचास', 'इक्यावन', 'बावन', 'तिरपन', 'चौवन', 'पचपन', 'छप्पन', 'सत्तावन', 'अट्ठावन', 'उनसठ',
  'साठ', 'इकसठ', 'बासठ', 'तिरसठ', 'चौंसठ', 'पैंसठ', 'छियासठ', 'सड़सठ', 'अड़सठ', 'उनहत्तर',
  'सत्तर', 'इकहत्तर', 'बहत्तर', 'तिहत्तर', 'चौहत्तर', 'पचहत्तर', 'छिहत्तर', 'सतहत्तर', 'अठहत्तर', 'उन्यासी',
  'अस्सी', 'इक्यासी', 'बयासी', 'तिरासी', 'चौरासी', 'पचासी', 'छियासी', 'सत्तासी', 'अट्ठासी', 'नवासी',
  'नब्बे', 'इक्यानवे', 'बानवे', 'तिरानवे', 'चौरानवे', 'पंचानवे', 'छियानवे', 'सत्तानवे', 'अट्ठानवे', 'निन्यानवे',
];
const HI_TENS: Record<string, string> = Object.fromEntries(HI_WORDS.map((w, k) => [w, String(10 + k)]));
// Spelling variants people type.
Object.assign(HI_TENS, { पन्द्रह: '15', अड़तीस: '38', चौंवन: '54', चव्वन: '54', अठ्ठानवे: '98', अट्ठानबे: '98', छिहत्तर: '76', छियत्तर: '76' });
const HI_TENS_RE = new RegExp(`(?<![\\p{L}\\p{M}])(?:${Object.keys(HI_TENS).sort(byLength).map(escapeRe).join('|')})(?![\\p{L}\\p{M}])`, 'gu');

// Letters that look like digits inside a code ("9B7GS4E2IO"): only in a single
// 10 to 13 character token that already holds 3 or more real digits and no
// other letters, so model names and words are left alone.
const CODE_LOOKALIKE: Record<string, string> = { O: '0', o: '0', D: '0', I: '1', l: '1', i: '1', Z: '2', z: '2', E: '3', A: '4', S: '5', s: '5', G: '6', b: '6', T: '7', B: '8', g: '9', q: '9' };
const CODE_TOKEN_RE = /(?<![\p{L}\p{N}])[0-9A-Za-z]{10,13}(?![\p{L}\p{N}])/gu;

// ---------------------------------------------------------------- normalise with a position map

interface Norm {
  /** Normalised text: every digit in any script is now 0-9. */
  text: string;
  /** For each character of `text`, where it came from in the original: [start, end). */
  from: number[];
  to: number[];
}

const SPACE_OR_SYMBOL = /[\s\p{P}\p{S}]/u;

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
  // Long runs of the same space or symbol ("          ") are cut to two, so
  // padded text cannot make the checks below slow.
  let prev1 = -1;
  let prev2 = -1;
  while (i < input.length) {
    const cp = input.codePointAt(i)!;
    const len = cp > 0xffff ? 2 : 1;
    const repeated = cp === prev1 && cp === prev2 && SPACE_OR_SYMBOL.test(String.fromCodePoint(cp));
    prev2 = prev1;
    prev1 = cp;
    if (!repeated && !isDropped(cp)) {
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
  // Tens and teens ("ninety eight", "अट्ठानवे") before single number words.
  n = replaceMapped(n, EN_TENS_RE, (_m, tens: string, unit: string, teen: string) =>
    teen ? String(EN_TEENS[teen.toLowerCase()]) : String(EN_TENS[tens.toLowerCase()]! + (unit ? EN_UNITS[unit.toLowerCase()]! : 0)),
  );
  n = replaceMapped(n, HI_TENS_RE, (m) => HI_TENS[m]!);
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
  // Gaps are bounded ({0,3}) so long padding cannot make these slow.
  let t = n.text;
  t = t
    .replace(/(?<=\d[\s.\-_/]{0,3})[oO](?![a-zA-Z])/g, '0')
    .replace(/[oO](?=[\s.\-_/]{0,3}\d)(?<![a-zA-Z][oO])/g, '0')
    .replace(/(?<=\d[\s.\-_/]{0,3})[lI|](?![a-zA-Z])/g, '1')
    .replace(/[lI|](?=[\s.\-_/]{0,3}\d)(?<![a-zA-Z][lI|])/g, '1');
  t = t.replace(CODE_TOKEN_RE, (tok) => {
    if ((tok.match(/\d/g) ?? []).length < 3) return tok;
    if (![...tok].every((c) => /\d/.test(c) || CODE_LOOKALIKE[c] !== undefined)) return tok;
    return [...tok].map((c) => CODE_LOOKALIKE[c] ?? c).join('');
  });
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

// How a mobile number is found. Digit groups are joined only across gaps that
// people use to split a phone number, and only into shapes people use:
//   - one run of 10 digits (6-9 first), with an optional 91 / 0 in front;
//   - groups of 2 to 7 digits ("98765 43210", "987 654 3210", "98 76 54 32 10");
//   - single digits, when every group is one digit ("9 8 7 6 5 4 3 2 1 0").
// Lists are not joined: dates ("12/01", "7/12/2026"), times ("7:00"), money
// ("₹1,500", "budget 1500"), units ("125cc", "32GB"), flat or sector numbers,
// comma lists of bigger numbers ("750, 800, 900") and counting sequences
// ("6 7 8 9 10 11 12").

// Full dates with a 20xx year.
const DATE_RE = /(?<!\d)(?:(?:0?[1-9]|[12]\d|3[01])[/.-](?:0?[1-9]|1[0-2])[/.-]20[2-3]\d|20[2-3]\d-(?:0?[1-9]|1[0-2])-(?:0?[1-9]|[12]\d|3[01]))(?!\d)/g;
// Short dates and times standing on their own ("12/01", "6-7", "7:00", "9.30").
// Not when more digit groups follow with the same kind of separator, so
// "98/12/06/54/32" is still read as one number.
const SHORT_DATE_RE = /(?<!\d[/.:-]?)(?:(?:0?[1-9]|[12]\d|3[01])[/-](?:0?[1-9]|1[0-2])|(?:[01]?\d|2[0-3])[:.][0-5]\d)(?![/.:-]?\d)/g;
// Money, with or without thousands commas ("₹1,500", "Rs. 2000", "INR 900", "500/-").
const MONEY_RE = /(?:₹|\brs\.?|\binr|\brupees?)\s{0,2}\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|(?:₹|\brs\.?|\binr|\brupees?)\s{0,2}\d{1,6}(?!\d)(?:\.\d+)?|(?<!\d)\d{1,6}\s?\/-/giu;
// A number right after one of these words is an amount or an address part.
const KEYWORD_NUMBER_RE =
  /(?<=\b(?:budget|rent|total|price|prices|deposit|cost|charges?|fee|flat|sector|sec|tower|plot|house|room|floor|block|wing|gali|lane|pin|pincode|order|id|model|bill|invoice|ref|qty|quantity)\s{0,2}[:#.-]?\s{0,2})\d{1,6}(?!\d)/giu;
// A number right before a unit or a time word ("125cc", "3 days", "9 baje", "1000 budget").
const UNIT_NUMBER_RE =
  /(?<!\d)\d{1,6}(?!\d)(?=\s{0,2}(?:cc|gb|tb|mb|mm|cm|mp|kg|km|kms|inch|inches|ft|feet|"|hrs?|hours?|mins?|days?|din|baje|am|pm|ltr|litres?|liters?|watt|mah|pcs|pieces|%|budget|rs|rupees?|only|per|\/day|\/week|\/month|\/hr|seater|seats?|years?|yrs?|months?|weeks?)(?![\p{L}]))/giu;
// Digits glued to letters in a short code ("PS5", "1500D", "i7") are model names.
const GLUED_RE = /(?<=\p{L})\d{1,4}(?!\d)|(?<!\d)\d{1,4}(?=\p{L})/gu;

const LETTERS = /[\p{L}\p{M}]+/gu;
// Words people put between the parts of a number they split.
const JOINERS = new Set([
  'first', 'second', 'third', 'half', 'part', 'parts', 'rest', 'remaining', 'last', 'next', 'then', 'and', 'is', 'are', 'the', 'my', 'of',
  'other', 'digits', 'digit', 'number', 'num', 'no', 'nos', 'continued', 'cont', 'plus',
  'start', 'starts', 'starting', 'end', 'ends', 'ending', 'with', 'after', 'that',
  'फिर', 'बाकी', 'बाक़ी', 'बाद', 'और',
  'aur', 'or', 'baki', 'baaki', 'phir', 'fir', 'hai', 'hain', 'ke', 'ka', 'ki', 'baad', 'aage', 'pehla', 'pehle', 'dusra', 'doosra', 'aadha', 'adha',
]);
// On their own these words make a list ("6000 and 7000", "10 to 12"), not a number.
const LIST_WORDS = new Set(['and', 'or', 'aur', 'और', 'ya', 'to', 'se', 'till', 'until', 'upto', 'between', 'vs', 'per', 'x', 'by', 'from']);
// Marks where one chat message (or listing field) ends and the next begins.
const MSG_BREAK = '';
// Put where a date, time, amount or unit was taken out: nothing joins across it.
const WALL = '';

const SUM_SIGNS = new Set(['=', '+', '*', '×', '&', '<', '>', '~']);

type Gap = 'tight' | 'comma' | 'joiner' | 'loose' | 'none';

const SIMPLE_GAP = /^[ .\-/]{1,3}$/;

function gapType(gap: string): Gap {
  if (SIMPLE_GAP.test(gap)) return 'tight';
  if (gap.includes(WALL)) return 'none';
  const words = (gap.match(LETTERS) ?? []).map((w) => w.toLowerCase());
  const rest = [...gap.replace(LETTERS, '').replace(/\s+/g, '')].filter((c) => c !== MSG_BREAK);
  // Sums and lists ("450 = 3150", "2 + 3"), not a split number.
  if (rest.some((c) => SUM_SIGNS.has(c))) return 'none';
  if (!words.length) {
    if (rest.length > 3) return 'none';
    return rest.some((c) => c === ',' || c === ';') ? 'comma' : 'tight';
  }
  const letters = words.reduce((n, w) => n + [...w].length, 0);
  if (words.length <= 6 && words.every((w) => JOINERS.has(w)) && words.some((w) => !LIST_WORDS.has(w))) return 'joiner';
  if (gap.includes(MSG_BREAK) && letters <= 4 && !words.some((w) => LIST_WORDS.has(w))) return 'joiner';
  if (words.length <= 4 && letters <= 24 && !words.some((w) => LIST_WORDS.has(w))) return 'loose';
  return 'none';
}

const MOBILE_EXACT = /^(?:91|0)?[6-9]\d{9}$/;
const MOBILE_TAIL = /[6-9]\d{9}$/;
// Two halves that look like a split number: these may have a few words between them.
const STRONG_PAIRS = new Set(['5,5', '4,6', '6,4', '3,7', '7,3']);

interface Run {
  digits: string;
  start: number;
  end: number;
}

// "6 7 8 9 10 11" or "10, 11, 12": each group one more than the last.
function counting(groups: string[]) {
  if (groups.length < 3) return false;
  for (let k = 1; k < groups.length; k++) if (Number(groups[k]) !== Number(groups[k - 1]) + 1) return false;
  return true;
}

/** True when these neighbouring groups, with these gaps between them, read as one mobile number. */
function phoneWindow(groups: string[], gaps: Gap[], reversed = false) {
  if (!MOBILE_EXACT.test(groups.join(''))) return false;
  if (counting(groups)) return false;
  const sizes = groups.map((g) => g.length);
  // Read backwards, a list of small numbers can look like anything: there only
  // whole groups of 2 or more digits count.
  if (reversed && sizes.some((x) => x === 1)) return false;
  // All single digits: spaces, dashes, dots or commas between them, or one
  // joiner word in the middle ("9 8 7 6 5 then 4 3 2 1 0").
  if (sizes.every((x) => x === 1)) {
    return gaps.every((g) => g === 'tight' || g === 'comma') || (gaps.filter((g) => g === 'joiner').length === 1 && gaps.every((g) => g === 'tight' || g === 'joiner'));
  }
  // Uneven splits with several single digits ("98765 4 3 2 1 0", "9 8 76 54 32 10"):
  // tight gaps only, and not a growing list ("7 9 12 15 18 21 24").
  if (sizes.filter((x) => x === 1).length > 1) {
    return gaps.every((g) => g === 'tight') && !groups.every((g, k) => k === 0 || Number(g) > Number(groups[k - 1]));
  }
  // A leading 91 / 0 does not count as a half.
  const lead = groups.length > 2 && (groups[0] === '91' || groups[0] === '0') ? 1 : 0;
  const body = sizes.slice(lead);
  const bodyGaps = gaps.slice(lead);
  if (lead && gaps[0] !== 'tight' && gaps[0] !== 'joiner') return false;
  if (body.length === 2 && STRONG_PAIRS.has(body.join(','))) return bodyGaps[0] !== 'comma' && bodyGaps[0] !== 'none';
  return bodyGaps.every((g) => g === 'tight' || g === 'joiner');
}

function runsOf(t: string): Run[] {
  const runs: Run[] = [];
  for (const m of t.matchAll(/\d+/g)) runs.push({ digits: m[0], start: m.index, end: m.index + m[0].length });
  return runs;
}

/** Index pairs [first run, last run] that carry a mobile number. */
function phoneRuns(runs: Run[], gaps: Gap[], reversed = false): Array<[number, number]> {
  const hits: Array<[number, number]> = [];
  let i = 0;
  while (i < runs.length) {
    let hitEnd = -1;
    // One long run: any mobile at its end (an account number ending in one counts too).
    if (runs[i]!.digits.length >= 10 && MOBILE_TAIL.test(runs[i]!.digits)) hitEnd = i;
    if (MOBILE_EXACT.test(runs[i]!.digits)) hitEnd = i;
    const groups = [runs[i]!.digits];
    let len = groups[0]!.length;
    for (let j = i + 1; hitEnd < 0 && j < runs.length; j++) {
      if (gaps[j - 1] === 'none') break;
      groups.push(runs[j]!.digits);
      len += runs[j]!.digits.length;
      if (len > 12) break;
      if (len >= 10 && phoneWindow(groups, gaps.slice(i, j), reversed)) hitEnd = j;
    }
    if (hitEnd >= 0) {
      hits.push([i, hitEnd]);
      i = hitEnd + 1;
    } else i++;
  }
  return hits;
}

const blank = (s: string) => WALL + ' '.repeat(Math.max(0, s.length - 1));

/** The text with dates, times, money, units and the like walled off. */
function walled(t: string) {
  return t
    .replace(DATE_RE, blank)
    .replace(MONEY_RE, blank)
    .replace(KEYWORD_NUMBER_RE, blank)
    .replace(UNIT_NUMBER_RE, blank)
    .replace(GLUED_RE, blank)
    .replace(SHORT_DATE_RE, blank);
}

function spansIn(t: string, from: number[], to: number[]): Array<[number, number]> {
  const spans: Array<[number, number]> = [];
  const scan = (text: string, strict: boolean) => {
    const runs = runsOf(text);
    let gaps = runs.slice(1).map((r, k) => gapType(text.slice(runs[k]!.end, r.start)));
    // Second look without the walls: only the plainest shapes ("98765 43210" next
    // to a ₹ or a keyword), so a word in front cannot hide a number.
    if (strict) gaps = gaps.map((g, k) => (g === 'tight' && runs[k]!.digits.length === 5 && runs[k + 1]!.digits.length === 5 ? g : 'none'));
    const take = (rs: Run[], gs: Gap[], reversed = false) => {
      for (const [a, b] of phoneRuns(rs, gs, reversed)) {
        const s0 = Math.min(rs[a]!.start, rs[b]!.start);
        const e0 = Math.max(rs[a]!.end, rs[b]!.end);
        spans.push([from[s0]!, to[e0 - 1]!]);
      }
    };
    take(runs, gaps);
    // The same number written backwards ("0123456789", often shown the right
    // way round with a right-to-left mark): read the groups from the end too.
    const back = [...runs].reverse().map((r) => ({ ...r, digits: [...r.digits].reverse().join('') }));
    take(back, [...gaps].reverse(), true);
  };
  const dated = t.replace(DATE_RE, blank);
  scan(walled(t), false);
  scan(dated, true);
  return spans;
}

/** Spans [start, end) in the ORIGINAL text that carry a mobile number. */
export function findMobileSpans(input: string): Array<[number, number]> {
  const n = normaliseWithMap(input);
  return mergeSpans(spansIn(n.text, n.from, n.to));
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

// Messages read together are cut to the last 4000 characters.
const JOINED_MAX = 4000;

/**
 * True if the text carries a mobile number. `previous` is the sender's recent
 * messages in the same chat (oldest first), or the other fields of the same
 * listing: a number split over several of them is caught when they are read together.
 */
export function hasMobileNumber(text: string, previous?: string | null | ReadonlyArray<string>): boolean {
  if (findMobileSpans(text).length) return true;
  const before = previous === null || previous === undefined ? [] : typeof previous === 'string' ? [previous] : previous;
  if (!before.length) return false;
  return findMobileSpans([...before, text].join(MSG_BREAK).slice(-JOINED_MAX)).length > 0;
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

/**
 * The most digits that could be part of one phone number: digit groups joined
 * the way a split number is, with dates, times, money, units, model names and
 * counting lists left out. Short free text (item requests, payout names) with
 * 7 or more is refused as a likely number.
 */
export function contactDigitCount(text: string) {
  const t = walled(normaliseDigits(text));
  const runs = runsOf(t);
  const gaps = runs.slice(1).map((r, k) => gapType(t.slice(runs[k]!.end, r.start)));
  let best = 0;
  let chain: string[] = [];
  // Three or more round amounts ("650 700 750 800") are a price list.
  const roundList = (g: string[]) => g.length >= 3 && g.every((x) => x.length >= 3 && x.endsWith('0'));
  // Growing lists ("7 9 12 15 18", "6 8 10 12") are dates, sizes or counts.
  const growing = (g: string[]) => g.length >= 3 && g.every((x, k) => k === 0 || Number(x) > Number(g[k - 1]));
  const close = () => {
    if (!counting(chain) && !roundList(chain) && !growing(chain)) best = Math.max(best, chain.join('').length);
    chain = [];
  };
  runs.forEach((r, k) => {
    const g = k > 0 ? gaps[k - 1]! : 'none';
    const prev = chain[chain.length - 1];
    const singles = prev !== undefined && prev.length === 1 && r.digits.length === 1;
    const joins = g === 'tight' || g === 'joiner' || (g === 'comma' && singles);
    if (!joins || (prev !== undefined && (prev.length === 1) !== (r.digits.length === 1) && chain.length > 1)) close();
    chain.push(r.digits);
  });
  close();
  return best;
}

/**
 * Reviewer hint only (never blocks): true when the text may hide a number
 * split far apart ("Camera 98765 … 43210 code", "98765 and 43210"): 10 or
 * more loose digits once dates, money, units and model names are left out, or
 * two digit groups within 40 characters of each other that reach 10 digits.
 */
export function splitNumberHint(text: string): boolean {
  const t = walled(normaliseDigits(text));
  const runs = runsOf(t);
  if (runs.reduce((n, r) => n + r.digits.length, 0) >= 10) return true;
  return runs.some((r, k) => {
    const next = runs[k + 1];
    return !!next && next.start - r.end <= 40 && r.digits.length + next.digits.length >= 10;
  });
}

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
