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

/** More ordinary chat and listing text (rental talk, Hindi, Hinglish, specs, lists). */
export const MORE_ORDINARY: string[] = [
  "Available dates: 6 7 8 9 10 11 12",
  "Slots 7:00, 8:00, 9:00, 10:00",
  "Prices 750, 800, 900, 650 per day",
  "Days 8, 9, 10, 11, 12, 13",
  "Can I pick up at 9:30 and return by 6:45 pm?",
  "Need it 12/01 to 14/01, budget 1500",
  "Budget 1200 for 3 days",
  "₹500 for 3 days, 12/01",
  "Rent 700/day, 4000/week, 15000/month",
  "Deposit 2000 + rent 1500 = 3500 total",
  "Can you do 450/day for 7 days? Total 3150",
  "Is the PS5 with 2 controllers and 3 games available?",
  "Canon 1500D with 18-55mm and 55-250mm lens",
  "iPhone 13, 128GB, 87% battery",
  "Sony A7 III, 24-70mm f/2.8, 64GB card",
  "Flat 702, Tower 9, Sector 62, Noida 201301",
  "Pin code 452001, near Vijay Nagar",
  "House no 14, Lane 3, Block C, Indore 452010",
  "Order 6789 and 1234",
  "Order id 98231, invoice 7712",
  "3 lenses, 2 batteries, 1 bag",
  "I ate for two days",
  "Sizes 6, 7, 8, 9, 10, 11 available",
  "Shoe size 9 or 10, waist 32 or 34",
  "Model 2019, 150 cc, 45000 km",
  "Honda Activa 6G, 2022 model, 110cc",
  "Tent for 6 people, 2 nights",
  "Timings 9-10, 10-11, 11-12",
  "Available 10 am to 1 pm, or 4 pm to 8 pm",
  "I can come on 15th, 16th or 17th",
  "Dates: 20, 21, 22, 23, 24 December",
  "Need 2 helmets and 1 bike for 3 days",
  "Batteries 6 7 8 9 10",
  "Pages 12, 13, 14, 15, 16, 17",
  "Room 801, floor 8, block 9",
  "Lens 70-200, 24-70, 16-35",
  "1 day 500, 2 days 900, 3 days 1300, 7 days 2800",
  "Week 1: 3000, week 2: 2800, week 3: 2600",
  "I have 2 kids aged 6 and 9",
  "GST 18%, total 1180",
  "Train 12951 reaches at 8:35",
  "Flight 6E 2134 lands 7:10",
  "Bus number 56 and 98 go there",
  "kal subah 9 baje aa jaunga, 2 din ke liye",
  "Bhai 500 mein de do, 3 din ke liye",
  "teen din ke liye chahiye, 1500 de dunga",
  "ek do din mein wapas kar dunga",
  "Sector 21, ghar no 345, gali no 6",
  "मुझे 3 दिन के लिए चाहिए, ₹500 ठीक है",
  "किराया 500 रुपये प्रतिदिन, 3 दिन",
  "मैं 6, 7, 8 तारीख को फ्री हूँ",
  "नमस्ते, क्या यह कैमरा 12 से 15 तारीख तक मिलेगा?",
  "सात आठ दिन के लिए चाहिए",
  "फ्लैट 302, सेक्टर 9, पिन 452001",
  "Deposit 5000 refundable, 1000 extra for lens",
  "Can you do 600? I can pick up at 8:30",
  "PS4 Pro 1TB with 2 pads",
  "Xbox Series X, 1TB, 2 controllers, 3 games",
  "DJI Mini 3, 3 batteries, 128GB",
  "Projector 4000 lumens, 1080p, 120 inch screen",
  "Generator 5 kVA, 8 hours on 10 litres",
  "Ladder 12 ft, drill 650W, 13mm chuck",
  "Cycle 26 inch, 21 gear",
  "Need on 5/12, 6/12 and 7/12",
  "Return on 25/12/2026 by 11",
  "Total for 14 days is 9800",
  "2 x 1500 + 2 x 1200 = 5400",
  "Pay 50% now, 50% at return",
  "Rated 4.8 by 120 renters",
  "Item weight 2.5 kg, size 60 x 40 x 25 cm",
  "It is 5 km away, 15 minutes",
  "My budget is 2000 to 2500",
  "Need 3 chairs, 1 table, 2 fans for 1 day",
  "Wedding on 12, mehndi on 10, sangeet on 11",
  "Numbers 7 9 12 15 18 21 24",
  "Batches 6 8 10 12 14 16",
  "Seats 9 8 7 6 5 left",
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
const HINGLISH = ['shunya', 'ek', 'do', 'teen', 'chaar', 'paanch', 'chhe', 'saat', 'aath', 'nau'];
const DEVA = ['शून्य', 'एक', 'दो', 'तीन', 'चार', 'पाँच', 'छह', 'सात', 'आठ', 'नौ'];
// "forty three twenty one zero": pairs as tens words where they start with 2-9, else single words.
function spellTail(d: string): string {
  const out: string[] = [];
  for (let i = 0; i < d.length; ) {
    const p = d.slice(i, i + 2);
    if (p.length === 2 && Number(p[0]) >= 2) {
      out.push(`${TENS[Number(p[0])]}${p[1] === '0' ? '' : ` ${EN[Number(p[1])]}`}`);
      i += 2;
    } else {
      out.push(EN[Number(d[i])]!);
      i += 1;
    }
  }
  return out.join(' ');
}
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
    // Round 4: uneven splits and single digits around a joiner word.
    ['5 then singles', `${a} ${[...b].join(' ')}`],
    ['pairs then singles', `${n.slice(0, 2)} ${n.slice(2, 4)} ${[...n.slice(4)].join(' ')}`],
    ['singles then pairs', `${[...n.slice(0, 2)].join(' ')} ${pairs(n.slice(2)).join(' ')}`],
    ['singles then 5', `${[...a].join(' ')} ${b}`],
    ['3 then singles', `${n.slice(0, 3)} ${[...n.slice(3)].join(' ')}`],
    ['words with tens inside', `${words(EN).split(' ').slice(0, 5).join(' ')} ${spellTail(b)}`],
    ['singles, "then", singles', `${[...a].join(' ')} then ${[...b].join(' ')}`],
    ['Hinglish words with "fir"', `${[...a].map((c) => HINGLISH[Number(c)]).join(' ')} fir ${[...b].map((c) => HINGLISH[Number(c)]).join(' ')}`],
    ['Devanagari words with "फिर"', `${[...a].map((c) => DEVA[Number(c)]).join(' ')}, फिर ${[...b].map((c) => DEVA[Number(c)]).join(' ')}`],
  ];
}
