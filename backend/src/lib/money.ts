// All amounts are integer paise. Rupees only appear at the edges (UPI link, display).

export const rupeesToPaise = (rupees: number) => Math.round(rupees * 100);

// UPI "am" wants rupees with up to two decimals.
export function paiseToUpiAmount(paise: number): string {
  const rupees = Math.floor(paise / 100);
  const rest = paise % 100;
  return rest === 0 ? String(rupees) : `${rupees}.${String(rest).padStart(2, '0')}`;
}

// 120000 -> "1,20,000" (Indian grouping)
export function formatInr(paise: number): string {
  const rupees = Math.round(paise / 100);
  return `₹${new Intl.NumberFormat('en-IN').format(rupees)}`;
}

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
function under100(n: number) {
  return n < 20 ? ONES[n]! : `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`;
}
function under1000(n: number) {
  const h = Math.floor(n / 100), r = n % 100;
  return [h ? `${ONES[h]} Hundred` : '', r ? under100(r) : ''].filter(Boolean).join(' ');
}

// 380000 -> "Rupees Three Thousand Eight Hundred only" (Indian system: lakh, crore)
export function inrInWords(paise: number): string {
  let n = Math.floor(paise / 100);
  const p = paise % 100;
  if (n === 0 && p === 0) return 'Rupees Zero only';
  const parts: string[] = [];
  for (const [unit, size] of [['Crore', 1e7], ['Lakh', 1e5], ['Thousand', 1e3]] as const) {
    const q = Math.floor(n / size);
    if (q) parts.push(`${unit === 'Crore' && q >= 100 ? inrInWords(q * 100).replace(/^Rupees | only$/g, '') : under100(q)} ${unit}`);
    n %= size;
  }
  if (n) parts.push(under1000(n));
  const rupees = parts.join(' ');
  const paisa = p ? `${rupees ? ' and ' : ''}${under100(p)} Paise` : '';
  return `${rupees ? `Rupees ${rupees}` : ''}${paisa} only`.trim();
}
