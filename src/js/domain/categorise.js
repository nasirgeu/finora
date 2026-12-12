/**
 * Auto-categorisation
 *
 * Keyword rules and learned corrections that suggest a category for a merchant.
 */

// Rules / categorisation
const KW = {
  brother: 'Family',
  sister: 'Family',
  parents: 'Family',
  father: 'Family',
  mother: 'Family',
  ammi: 'Family',
  papa: 'Family',
  grocer: 'Groceries',
  'vishal mart': 'Groceries',
  'reliance fresh': 'Groceries',
  'more supermarket': 'Groceries',
  supermarket: 'Groceries',
  'mutual fund': 'Financial',
  zerodha: 'Financial',
  groww: 'Financial',
  'sip installment': 'Financial',
  swiggy: 'Food',
  zomato: 'Food',
  coffee: 'Food',
  cafe: 'Food',
  chaayos: 'Food',
  bigbasket: 'Groceries',
  blinkit: 'Groceries',
  zepto: 'Groceries',
  dmart: 'Groceries',
  instamart: 'Groceries',
  uber: 'Transportation',
  ola: 'Transportation',
  rapido: 'Transportation',
  'namma metro': 'Transportation',
  'auto rickshaw': 'Transportation',
  irctc: 'Travel',
  indigo: 'Travel',
  makemytrip: 'Travel',
  'indian oil': 'Fuel',
  petrol: 'Fuel',
  hpcl: 'Fuel',
  shell: 'Fuel',
  amazon: 'Shopping',
  flipkart: 'Shopping',
  myntra: 'Shopping',
  decathlon: 'Shopping',
  netflix: 'Subscriptions',
  spotify: 'Subscriptions',
  youtube: 'Subscriptions',
  bescom: 'Utilities',
  electricity: 'Utilities',
  airtel: 'Utilities',
  jio: 'Utilities',
  fibernet: 'Internet',
  apollo: 'Healthcare',
  pharmacy: 'Healthcare',
  pvr: 'Entertainment',
  bookmyshow: 'Entertainment',
  rent: 'Rent',
  salary: 'Salary',
  interest: 'Interest',
  refund: 'Refunds',
  cashback: 'Cashback',
  atm: 'Transfer',
  emi: 'EMI',
  insurance: 'Insurance',
  premium: 'Insurance',
  'cult.fit': 'Personal care',
  salon: 'Personal care',
  udemy: 'Education',
  coursera: 'Education',
  ikea: 'Household',
  pepperfry: 'Household',
};

function autoSub(mer, cat) {
  const m = String(mer || '').toLowerCase();
  const map = [
    [/swiggy|zomato|domino/, 'Food delivery'],
    [/coffee|chai|tea stall|chaayos/, 'Coffee and snacks'],
    [/meghana|restaurant|dining/, 'Dining out'],
    [/bigbasket|dmart/, 'Supermarket'],
    [/blinkit|zepto|instamart/, 'Quick commerce'],
    [/vegetable/, 'Vegetables'],
    [/uber|ola\b|rapido/, 'Cab'],
    [/auto rickshaw/, 'Auto'],
    [/metro/, 'Metro'],
    [/parking/, 'Parking'],
    [/indian oil|hp petrol|shell|petrol/, 'Petrol'],
    [/myntra/, 'Clothing'],
    [/croma/, 'Electronics'],
    [/decathlon/, 'Sports'],
    [/amazon|flipkart/, 'Online'],
    [/bescom|electric/, 'Electricity'],
    [/airtel|jio/, 'Mobile recharge'],
    [/fibernet|broadband/, 'Broadband'],
    [/apollo|pharmacy/, 'Pharmacy'],
    [/practo|doctor/, 'Doctor'],
    [/pvr|bookmyshow/, 'Movies'],
    [/irctc/, 'Trains'],
    [/indigo/, 'Flights'],
    [/makemytrip/, 'Hotels'],
    [/netflix|youtube|prime/, 'Streaming'],
    [/spotify/, 'Music'],
    [/star health/, 'Health'],
    [/life/, 'Life'],
    [/lombard|car insurance/, 'Vehicle'],
    [/rent/, 'House rent'],
    [/car loan/, 'Car loan'],
    [/personal loan/, 'Personal loan'],
    [/sip/, 'SIP'],
    [/lump sum/, 'Lump sum'],
    [/gold|tanishq/, 'Gold'],
    [/fixed deposit/, 'Fixed deposit'],
    [/ppf/, 'PPF'],
    [/udemy|coursera/, 'Online courses'],
    [/ammi|parents|family support/, 'Parents'],
    [/ikea|pepperfry/, 'Furniture'],
    [/urban company cleaning|renovation/, 'Repairs'],
    [/cult/, 'Gym'],
    [/salon|urban company/, 'Salon'],
    [/tips/, 'Tips'],
    [/salary/, 'Monthly salary'],
    [/bonus/, 'Annual bonus'],
    [/savings interest/, 'Savings'],
  ];
  for (const [re, sub] of map)
    if (re.test(m) && (!SUBS[cat] || SUBS[cat].includes(sub))) return sub;
  return '';
}

function suggestCat(mer, type) {
  const m = String(mer || '').toLowerCase();
  {
    const lk = S.learn && S.learn[normMer(mer)];
    if (
      lk &&
      (type == 'income'
        ? mainOf(lk.cat) == 'Income'
        : mainOf(lk.cat) != 'Income' && mainOf(lk.cat) != 'Transfers')
    )
      return { cat: lk.cat, sub: '', by: 'Your earlier correction' };
  }
  for (const r of S.rules)
    if (r.on && ruleMatch(r, { mer, note: '' }))
      return { cat: r.cat, sub: autoSub(mer, r.cat), by: 'Rule: “' + r.val + '”', tag: r.tag };
  for (const k in KW)
    if (m.includes(k)) return { cat: KW[k], sub: autoSub(mer, KW[k]), by: 'Merchant match' };
  const prev = S.txns.find(t => normMer(t.mer) == normMer(mer));
  if (prev) return { cat: prev.cat, sub: prev.sub || '', by: 'Same as last time' };
  return {
    cat: type == 'income' ? 'Other income' : 'Miscellaneous',
    by: 'Needs review',
    review: true,
  };
}
