/**
 * Reference lists
 *
 * Fine-grained category lists, payment methods, sample funds, subcategories, account types
 * and gold types.
 */

const EXPCATS_FINE = [
  'Rent',
  'Food',
  'Groceries',
  'Transportation',
  'Fuel',
  'Shopping',
  'Utilities',
  'Internet',
  'Healthcare',
  'Entertainment',
  'Travel',
  'Insurance',
  'EMI',
  'Investment',
  'Education',
  'Family',
  'Household',
  'Personal care',
  'Subscriptions',
  'Miscellaneous',
];

const INCCATS_FINE = [
  'Salary',
  'Bonus',
  'Variable pay',
  'Freelance',
  'Interest',
  'Dividends',
  'Rental income',
  'Cashback',
  'Refunds',
  'Other income',
];

const EXPCATS = MAINCATS;
const INCCATS = ['Income'];

const TRCATS = ['Transfer', 'Card payment', 'Investment', 'Loan prepayment'];

const METHODS = ['UPI', 'Debit card', 'Credit card', 'Cash', 'Bank transfer', 'Paytm', 'Other'];

const FUNDDEF = [
  {
    id: 'ppfas',
    name: 'Parag Parikh Flexi Cap Fund',
    plan: 'Direct · Growth',
    cat: 'Flexi cap',
    amc: 'PPFAS Mutual Fund',
    n0: 42.1,
    mu: 0.15,
    sd: 0.035,
    col: '#635BFF',
  },
  {
    id: 'uti',
    name: 'UTI Nifty 50 Index Fund',
    plan: 'Direct · Growth',
    cat: 'Large cap index',
    amc: 'UTI Mutual Fund',
    n0: 104.6,
    mu: 0.11,
    sd: 0.04,
    col: '#3A7BD5',
  },
  {
    id: 'mosl',
    name: 'Motilal Oswal Midcap Fund',
    plan: 'Direct · Growth',
    cat: 'Mid cap',
    amc: 'Motilal Oswal Mutual Fund',
    n0: 37.8,
    mu: 0.2,
    sd: 0.055,
    col: '#E0673A',
  },
];

const SUBS = {
  Rent: ['House rent', 'Maintenance'],
  Food: ['Food delivery', 'Dining out', 'Coffee and snacks'],
  Groceries: ['Supermarket', 'Quick commerce', 'Vegetables'],
  Transportation: ['Cab', 'Auto', 'Metro', 'Bus', 'Parking'],
  Fuel: ['Petrol', 'Diesel', 'EV charging'],
  Shopping: ['Online', 'Clothing', 'Electronics', 'Sports', 'Home'],
  Utilities: ['Electricity', 'Mobile recharge', 'Water', 'Gas'],
  Internet: ['Broadband'],
  Healthcare: ['Pharmacy', 'Doctor', 'Tests'],
  Entertainment: ['Movies', 'Events', 'Games'],
  Travel: ['Flights', 'Trains', 'Hotels'],
  Insurance: ['Health', 'Life', 'Vehicle'],
  EMI: ['Car loan', 'Personal loan', 'Home loan'],
  Investment: ['SIP', 'Lump sum', 'Gold', 'Fixed deposit', 'PPF'],
  Education: ['Online courses', 'Books', 'Fees'],
  Family: ['Parents', 'Gifts', 'Kids'],
  Household: ['Furniture', 'Repairs', 'Services'],
  'Personal care': ['Gym', 'Salon', 'Spa'],
  Subscriptions: ['Streaming', 'Music', 'Software'],
  Miscellaneous: ['Tips', 'Fees', 'Other'],
  Salary: ['Monthly salary'],
  Bonus: ['Annual bonus', 'Joining bonus'],
  Interest: ['Savings', 'FD'],
  'Rental income': ['Residential', 'Commercial'],
};

const ACCTYPES = [
  'Salary account',
  'Savings account',
  'Cash wallet',
  'Investment account',
  'Current account',
];

const GOLDTYPES = ['24K gold', '22K gold', '18K gold', 'Digital gold', 'Jewellery'];
