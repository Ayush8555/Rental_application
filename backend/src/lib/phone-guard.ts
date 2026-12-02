// Stops Indian mobile numbers from being sent in chat. People get creative to
// move a conversation off the app ("nine eight seven…", "९८७", "98 76 54 32 10",
// half the number in one message and the rest in the next), so the text is
// normalised before matching.

const WORDS: Record<string, string> = {
  zero: '0', oh: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9',
  shunya: '0', sunya: '0', ek: '1', do: '2', teen: '3', tin: '3', char: '4', chaar: '4', paanch: '5', panch: '5',
  chhe: '6', chhah: '6', che: '6', saat: '7', sat: '7', aath: '8', ath: '8', nau: '9', no: '9',
  शून्य: '0', एक: '1', दो: '2', तीन: '3', चार: '4', पांच: '5', पाँच: '5', छह: '6', छः: '6', सात: '7', आठ: '8', नौ: '9',
};
const WORD_RE = new RegExp(`(?<![\\p{L}])(${Object.keys(WORDS).join('|')})(?![\\p{L}])`, 'giu');

/** Turns look-alike characters and number words into plain digits. */
export function normaliseDigits(text: string): string {
  return (
    text
      .normalize('NFKC') // full-width digits and similar become ASCII
      .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(WORD_RE, (w) => WORDS[w.toLowerCase()] ?? w)
      // letters people use for digits, when they sit next to digits
      .replace(/(?<=\d[\s.\-_/]*)[oO](?![a-zA-Z])/g, '0')
      .replace(/[oO](?=[\s.\-_/]*\d)(?<![a-zA-Z][oO])/g, '0')
      .replace(/(?<=\d[\s.\-_/]*)[lI|](?![a-zA-Z])/g, '1')
  );
}

// 10 digits starting 6-9, with an optional +91 / 91 / 0 in front, and any
// separators (spaces, dots, dashes, brackets, commas) between the digits.
const MOBILE = /(?:\+?\s*9\s*1|0)?[^\d]{0,3}[6-9](?:[\s.\-_,/()*#]{0,3}\d){9}(?!\d)/;

/** True if the text (or the end of the previous message plus this one) carries a mobile number. */
export function hasMobileNumber(text: string, previous?: string | null): boolean {
  if (MOBILE.test(normaliseDigits(text))) return true;
  if (previous) {
    // Number split over two messages: join the last 20 characters of the
    // sender's previous message with the start of this one.
    const joined = normaliseDigits(`${previous.slice(-20)} ${text.slice(0, 20)}`);
    if (MOBILE.test(joined)) return true;
  }
  return false;
}
