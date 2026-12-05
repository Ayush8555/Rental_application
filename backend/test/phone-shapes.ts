// Shared tables for the phone guard tests: ordinary rental talk that must be
// left alone, and phone shapes that must be caught. Numbers are built from
// the test helper; none is written out here.
import { newPhone } from './helpers.ts';

export const ORDINARY: string[] = [
  "I'm free on 6, 7, 8, 9, 10, 11 and 12 Dec",
  'Slots 7:00, 8:00, 9:00, 10:00',
  'Prices 750, 800, 900, 650 per day',
  'Need a DSLR from 12/01 to 14/01, budget 1500',
  'Need PS5 with 2 controllers for 3 days 1000 budget',
  'Need 2 bikes, 125cc, for 3 days, budget 1200 total',
  'Available dates: 6 7 8 9 10 11 12',
  'Days 8, 9, 10, 11, 12, 13',
  '6 7 8 9 10 11 12 13 14 15',
  'I ate for two days',
  '3 lenses, 2 batteries, 1 bag',
  '₹500 for 3 days, 12/01',
  'kal subah 9 baje',
  '450/day for 7 days? Total 3150',
  'Flat 702, Tower 9, Sector 62',
  'Order id 6789 and 1234',
  'Pickup 7/12/2026 to 9/12/2026, ₹1,500 + ₹2,000 deposit',
  '₹ 2,500 + 1,000 deposit on 12/01 and 14/01',
  'Rent 9000 to 12000 per month',
  'Canon 1500D, 18-55mm lens, 24.1 MP, 32GB card',
  'Near sector 14, pin 226010, bought in 2023',
  'Can I take it on 14 and 15 Jan, 2 days, ₹900 total?',
  'Free from 12/01/2026 to 15/01/2026',
  'कल सुबह 9 बजे आ जाऊँगा, 2 दिन के लिए 500 रुपये ठीक है?',
  'bhaiya 3 din ke liye 1500 de dunga, kal 10 baje pickup',
  'Mujhe 25 tarikh se 28 tarikh tak chahiye',
  'Timings 9:30 am to 7:30 pm, Sunday 10 to 2',
  'Room 304, Block B, 2nd floor',
  'Sizes 6, 7, 8, 9, 10 available',
  'Deposit 5000, rent 700/day, 3500/week, 12000/month',
  'iPhone 13, 128GB, 2 chargers',
  'Bought in 2019, used 2 times, 3 lenses',
  'Total 7 days x 450 = 3150',
  'Rates 650 700 750 800 per day',
  'Seats 2, 4, 6 and 8',
  '2 tents, 4 sleeping bags, 6 chairs, 1 stove',
  'Dates 06/12, 07/12, 08/12',
  'From 6-7 Dec, then 9-10 Dec',
  'PS5 + 2 controllers + 5 games, 1200 for 3 days',
  'Laptop i7 16GB 512GB SSD 15.6 inch',
  'Book for 10, 11, 12 and 13 December',
  'Mera budget 2000 hai, 4 din ke liye',
  'Milte hain 6 baje, gate number 2 par',
  '45 minutes drive, 12 km from station',
  'Plot 45, Sector 62, Noida 201301',
  'Cycle 21 gear, 26 inch, 2 years old',
  'Sunday 11 am, Monday 4 pm',
  '10 se 12 tarikh tak free hai',
  '₹1,200 per day or ₹7,000 per week',
  'Order 1234 5678',
  'Free 8 9 10 Dec, then 15 16 17',
  'मुझे 3 दिन चाहिए, 12 से 14 तारीख तक, बजट 2000',
];

const EN = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const TEENS = ['ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const HI = [
  'दस', 'ग्यारह', 'बारह', 'तेरह', 'चौदह', 'पंद्रह', 'सोलह', 'सत्रह', 'अठारह', 'उन्नीस', 'बीस', 'इक्कीस', 'बाईस', 'तेईस', 'चौबीस', 'पच्चीस', 'छब्बीस', 'सत्ताईस', 'अट्ठाईस', 'उनतीस',
  'तीस', 'इकतीस', 'बत्तीस', 'तैंतीस', 'चौंतीस', 'पैंतीस', 'छत्तीस', 'सैंतीस', 'अड़तीस', 'उनतालीस', 'चालीस', 'इकतालीस', 'बयालीस', 'तैंतालीस', 'चवालीस', 'पैंतालीस', 'छियालीस', 'सैंतालीस', 'अड़तालीस', 'उनचास',
  'पचास', 'इक्यावन', 'बावन', 'तिरपन', 'चौवन', 'पचपन', 'छप्पन', 'सत्तावन', 'अट्ठावन', 'उनसठ', 'साठ', 'इकसठ', 'बासठ', 'तिरसठ', 'चौंसठ', 'पैंसठ', 'छियासठ', 'सड़सठ', 'अड़सठ', 'उनहत्तर',
  'सत्तर', 'इकहत्तर', 'बहत्तर', 'तिहत्तर', 'चौहत्तर', 'पचहत्तर', 'छिहत्तर', 'सतहत्तर', 'अठहत्तर', 'उन्यासी', 'अस्सी', 'इक्यासी', 'बयासी', 'तिरासी', 'चौरासी', 'पचासी', 'छियासी', 'सत्तासी', 'अट्ठासी', 'नवासी',
  'नब्बे', 'इक्यानवे', 'बानवे', 'तिरानवे', 'चौरानवे', 'पंचानवे', 'छियानवे', 'सत्तानवे', 'अट्ठानवे', 'निन्यानवे',
];
const MISSPELT = ['zeero', 'wun', 'tu', 'thri', 'for', 'fiv', 'sicks', 'sevn', 'ait', 'nyn'];
const LOOK: Record<string, string> = { '0': 'O', '1': 'I', '2': 'Z', '3': 'E', '5': 'S', '6': 'G', '8': 'B' };
const toScript = (digits: string, zero: number) => [...digits].map((c) => String.fromCodePoint(zero + Number(c))).join('');
const pairs = (d: string) => d.match(/../g)!;

/** Phone shapes built from one test number. */
export function phoneShapes(): Array<[string, string]> {
  const n = newPhone().slice(-10);
  // For the tens tests every pair must start with 1-9.
  const m = [...n].map((c, i) => (i % 2 === 0 && c === '0' ? '5' : c)).join('');
  const a = n.slice(0, 5);
  const b = n.slice(5);
  const [p3, q3, r4] = [n.slice(0, 3), n.slice(3, 6), n.slice(6)];
  const [s4, t3, u3] = [n.slice(0, 4), n.slice(4, 7), n.slice(7)];
  const [v2, w4, x4] = [n.slice(0, 2), n.slice(2, 6), n.slice(6)];
  const tensEn = pairs(m).map((p) => (p[0] === '1' ? TEENS[Number(p[1])] : `${TENS[Number(p[0])]}${p[1] === '0' ? '' : ` ${EN[Number(p[1])]}`}`)).join(' ');
  const tensHi = pairs(m).map((p) => HI[Number(p) - 10]).join(' ');
  let look = n;
  for (let i = 1, done = 0; i < 10 && done < 4; i += 2) {
    if (LOOK[n[i]!]) {
      look = look.slice(0, i) + LOOK[n[i]!] + look.slice(i + 1);
      done++;
    }
  }
  const words = (list: string[], sep = ' ') => [...n].map((c) => list[Number(c)]).join(sep);
  return [
    ['plain', n],
    ['+91', `+91 ${n}`],
    ['91 glued', `91${n}`],
    ['0 in front', `0${n}`],
    ['+91 with dashes', `+91-${a}-${b}`],
    ['(+91) and halves', `(+91) ${a} ${b}`],
    ['5+5 space', `${a} ${b}`],
    ['5+5 dash', `${a}-${b}`],
    ['5+5 dot', `${a}.${b}`],
    ['5+5 slash', `${a}/${b}`],
    ['5+5 double slash', `${a} // ${b}`],
    ['3+3+4 spaces', `${p3} ${q3} ${r4}`],
    ['3+3+4 dashes', `${p3}-${q3}-${r4}`],
    ['3+3+4 dots', `${p3}.${q3}.${r4}`],
    ['4+3+3', `${s4} ${t3} ${u3}`],
    ['2+4+4', `${v2} ${w4} ${x4}`],
    ['pairs', pairs(n).join(' ')],
    ['pairs with dashes', pairs(n).join('-')],
    ['singles spaced', [...n].join(' ')],
    ['singles dashed', [...n].join('-')],
    ['singles with commas', [...n].join(',')],
    ['English words', words(EN)],
    ['glued English words', words(EN, '')],
    ['English tens', tensEn.replace(/^/, '').length ? tensEn : ''],
    ['Hindi tens', tensHi],
    ['misspelt words', words(MISSPELT)],
    ['Devanagari digits', toScript(n, 0x0966)],
    ['Bengali digits', toScript(n, 0x09e6)],
    ['full-width digits', toScript(n, 0xff10)],
    ['keycaps', [...n].map((c) => `${c}️⃣`).join('')],
    ['zero-width spaces', [...n].join('​')],
    ['emoji gap', `${a} 😀😀😀 ${b}`],
    ['joiner words', `first half ${a}, second half is ${b}`],
    ['"then"', `${a} then ${b}`],
    ['"then later"', `${a} then later ${b}`],
    ['reversed', [...n].reverse().join('')],
    ['RTL override', `‮${[...n].reverse().join('')}‬`],
    ['13 spaces', `${a}${' '.repeat(13)}${b}`],
    ['Hangul filler', `${a}ㅤ${b}`],
    ['spaced letters', words(EN, '').split('').join(' ')],
    ['homophones', words(['oh', 'won', 'to', 'tree', 'for', 'five', 'sex', 'sat', 'ate', 'nain'])],
    ['look-alike letters', look],
    ['after ₹', `₹${a} ${b}`],
    ['in Hindi', `मेरा नंबर ${a} ${b} है`],
    ['in Hinglish', `whatsapp karo ${a} ${b}`],
    ['"call me at"', `call me at ${n} after 6`],
  ];
}
