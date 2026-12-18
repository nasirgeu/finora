/**
 * Demo fixtures
 *
 * The fixed sample records behind the #demo data (accounts, cards, loans, FDs, SIPs, budgets,
 * recurring payments, insurance, goals ...). generateDemoState() in demo-generator.js adds the transactions.
 * Sample data only: nothing here is shown to the owner.
 */

// Bank accounts and cash.
function demoAccounts() {
    return [
        {
            id: 'hdfc',
            name: 'HDFC Bank',
            kind: 'Bank',
            sub: 'Savings ••4821 · salary account',
            last: '4821',
            target: 261500,
        },
        {
            id: 'sbi',
            name: 'SBI',
            kind: 'Bank',
            sub: 'Savings ••1093',
            last: '1093',
            target: 86400,
        },
        {
            id: 'icici',
            name: 'ICICI Bank',
            kind: 'Bank',
            sub: 'Savings ••7765 · emergency',
            last: '7765',
            target: 225000,
        },
        {
            id: 'cash',
            name: 'Cash wallet',
            kind: 'Cash',
            sub: 'Cash in hand',
            last: '',
            target: 4800,
        },
    ];
}

// Credit cards.
function demoCards() {
    return [
        {
            id: 'hdfccc',
            name: 'HDFC Millennia',
            bank: 'HDFC Bank',
            last: '5521',
            limit: 200000,
            due: 15,
            fee: 1000,
            waive: 100000,
            rate: 0.01,
            color: '#1b3a6b',
            benefits:
                '5% cashback on Amazon, Flipkart, Swiggy and 7 more partners; 1% on other spends; 8 lounge visits a year',
        },
        {
            id: 'icicicc',
            name: 'Amazon Pay ICICI',
            bank: 'ICICI Bank',
            last: '0934',
            limit: 150000,
            due: 18,
            fee: 0,
            waive: 0,
            rate: 0.02,
            color: '#232f3e',
            benefits:
                '5% back on Amazon for Prime members, 2% on Amazon Pay partners, 1% elsewhere; no annual fee',
        },
    ];
}

// Loans (the EMI is filled in by generateDemoState()).
function demoLoans() {
    return [
        {
            id: 'car',
            name: 'Car loan',
            lender: 'HDFC Bank',
            type: 'Car loan',
            P: 700000,
            rate: 9.2,
            n: 60,
            first: '2024-07-05',
            acct: 'hdfc',
            disb: '2024-06-20',
        },
        {
            id: 'pl',
            name: 'Personal loan',
            lender: 'ICICI Bank',
            type: 'Personal loan',
            P: 200000,
            rate: 12.5,
            n: 24,
            first: '2026-02-07',
            acct: 'hdfc',
            disb: '2026-01-07',
        },
    ];
}

// Fixed deposits.
function demoFixedDeposits() {
    return [
        {
            id: 'f1',
            bank: 'SBI',
            P: 150000,
            rate: 7.1,
            start: '2024-03-15',
            months: 36,
            comp: 4,
            type: 'Cumulative',
            acct: 'sbi',
        },
        {
            id: 'f2',
            bank: 'HDFC Bank',
            P: 100000,
            rate: 7.25,
            start: '2025-01-10',
            months: 30,
            comp: 4,
            type: 'Cumulative',
            acct: 'hdfc',
        },
    ];
}

// Gold holdings.
function demoGold() {
    return [
        {
            id: 'g1',
            type: 'Jewellery',
            karat: 22,
            g: 20,
            price: 96000,
            date: '2022-10-24',
            note: 'Dhanteras necklace',
        },
        {
            id: 'g2',
            type: '24K gold',
            karat: 24,
            g: 10,
            price: 59500,
            date: '2023-11-10',
            note: 'Coin, bank-sealed',
        },
        {
            id: 'g3',
            type: 'Digital gold',
            karat: 24,
            g: 5.5,
            price: 47600,
            date: '2025-01-15',
            note: 'Bought on Paytm Gold',
        },
    ];
}

// PPF account (opening balance as of the start month).
function demoPpf(START) {
    return {
        bal0: 120000,
        asOf: START + '-01',
        rate: 7.1,
        opened: '2019-04-01',
        maturity: '2034-04-01',
        acct: 'sbi',
        manual: null,
    };
}

// EPF account (opening balance as of the start month).
function demoEpf(START) {
    return {
        bal0: 180000,
        asOf: START + '-01',
        rate: 8.25,
        uan: '1009 •••• 4471',
        employer: 'Northwind Technologies',
        manual: null,
    };
}

// Active SIPs (start dates relative to the first tracked month).
function demoSips(START) {
    return [
        {
            id: 's1',
            fund: 'ppfas',
            amt: 8000,
            day: 5,
            freq: 'Monthly',
            start: START.slice(0, 4) * 1 + 1 + '-04-05',
            acct: 'hdfc',
            on: true,
        },
        {
            id: 's2',
            fund: 'uti',
            amt: 7000,
            day: 10,
            freq: 'Monthly',
            start: '2023-01-10',
            acct: 'hdfc',
            on: true,
        },
    ];
}

// Monthly budgets by category.
function demoBudgets() {
    return [
        { id: 'b1', cat: 'Rent', limit: 22000, cf: false },
        { id: 'b2', cat: 'Food', limit: 4500, cf: true },
        { id: 'b3', cat: 'Groceries', limit: 9000, cf: false },
        { id: 'b4', cat: 'Shopping', limit: 5000, cf: false },
        { id: 'b5', cat: 'Fuel', limit: 5000, cf: false },
    ];
}

// Recurring payments and income.
function demoRecurring() {
    return [
        {
            id: 'r1',
            name: 'House rent',
            cat: 'Rent',
            amt: 22000,
            day: 1,
            method: 'Bank transfer',
            acct: 'hdfc',
            key: 'rent',
        },
        {
            id: 'r2',
            name: 'Netflix',
            cat: 'Subscriptions',
            amt: 649,
            day: 5,
            method: 'Credit card',
            acct: 'icicicc',
            key: 'netflix',
        },
        {
            id: 'r3',
            name: 'ACT Fibernet',
            cat: 'Internet',
            amt: 1179,
            day: 6,
            method: 'Credit card',
            acct: 'icicicc',
            key: 'act',
        },
        {
            id: 'r4',
            name: 'Airtel Prepaid',
            cat: 'Mobile recharge',
            amt: 349,
            day: 12,
            method: 'Paytm',
            acct: 'hdfc',
            key: 'airtel',
        },
        {
            id: 'r5',
            name: 'cult.fit membership',
            cat: 'Gym',
            amt: 1800,
            day: 3,
            method: 'UPI',
            acct: 'hdfc',
            key: 'gym',
        },
    ];
}

// Auto-categorisation rules.
function demoRules() {
    return [
        ['Airtel', 'Mobile recharge'],
        ['Swiggy', 'Food'],
        ['Zomato', 'Food'],
        ['BigBasket', 'Groceries'],
        ['Blinkit', 'Groceries'],
        ['Uber', 'Travel'],
        ['Indian Oil', 'Fuel'],
        ['Netflix', 'Subscriptions'],
        ['BESCOM', 'Electricity'],
        ['Amazon', 'Shopping'],
    ].map((r, i) => ({ id: 'u' + i, field: 'merchant', val: r[0], cat: r[1], tag: '', on: true }));
}

// Insurance policies.
function demoInsurance() {
    return [
        {
            id: 'i1',
            type: 'Health',
            name: 'Family Health Optima',
            provider: 'Star Health',
            policy: 'P/171112/01/2026/004512',
            premium: 18400,
            cover: 1000000,
            renew: '',
            month: 4,
            day: 10,
            nominee: 'Ayesha (spouse)',
            acct: 'hdfc',
        },
        {
            id: 'i2',
            type: 'Term life',
            name: 'Click 2 Protect',
            provider: 'HDFC Life',
            policy: 'TL-88231907',
            premium: 12000,
            cover: 10000000,
            month: 7,
            day: 2,
            nominee: 'Ayesha (spouse)',
            acct: 'hdfc',
        },
        {
            id: 'i3',
            type: 'Vehicle',
            name: 'Private car package',
            provider: 'ICICI Lombard',
            policy: '3001/MP/2219/04411',
            premium: 14500,
            cover: 620000,
            month: 6,
            day: 5,
            nominee: '—',
            acct: 'icicicc',
        },
    ];
}

// Savings goals.
function demoGoals() {
    return [
        {
            id: 'o1',
            name: 'Emergency fund',
            ic: 'umbrella',
            target: 450000,
            date: '2027-06-30',
            link: 'acct:icici',
            contribs: [],
        },
        {
            id: 'o2',
            name: 'House down payment',
            ic: 'house',
            target: 1500000,
            date: '2030-12-31',
            link: 'mf',
            contribs: [],
        },
        {
            id: 'o3',
            name: 'Europe trip',
            ic: 'plane',
            target: 300000,
            date: '2027-09-30',
            link: '',
            contribs: [
                { d: '2026-03-01', amt: 40000 },
                { d: '2026-06-01', amt: 40000 },
                { d: '2026-09-01', amt: 40000 },
            ],
        },
    ];
}
