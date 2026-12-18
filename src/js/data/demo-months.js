/**
 * Demo data: monthly steps
 *
 * One function per kind of transaction generated for every demo month: payslip and rent,
 * everyday spending, bills, discretionary spending, transfers, insurance and investments,
 * interest. Called by addDemoMonth() in the order set in demo-generator.js.
 */

/** Facts about one demo month that several steps share: month number, years since the start and price inflation. */
function demoMonthFacts({ START }, k) {
    const yrs = monthsBetween(START, k) / 12;
    return { k, m: +k.slice(5), yrs, inf: 1.06 ** yrs };
}

// One month of activity: salary, rent, groceries, bills, EMIs, SIP debits and so on.
function addDemoMonth(ctx, S, k) {
    const month = demoMonthFacts(ctx, k);
    addDemoPayslipAndRent(ctx, S, month);
    addDemoEverydaySpending(ctx, month);
    addDemoBillsAndSubscriptions(ctx, month);
    addDemoDiscretionarySpending(ctx, month);
    addDemoTransfersAndFamilySupport(ctx, month);
    addDemoInsuranceAndInvestments(ctx, S, month);
    addDemoInterestAndCashback(ctx, month);
}

/** Payslip, salary credit, annual bonus (March) and the month's rent. */
function addDemoPayslipAndRent({ fy0, START, add }, S, { k, m }) {
    const fi = financialYearOf(k) - fy0 + 5;
    const gross = Math.round((80000 * 1.1 ** fi) / 100) * 100;
    const basic = Math.round(gross * 0.4);
    const hra = Math.round(gross * 0.2);
    const other = Math.round(gross * 0.05);
    const special = gross - basic - hra - other;
    const pf = Math.round(basic * 0.12);
    const tds = Math.round(taxNew(gross * 12) / 12);
    const sr = {
        id: 'sal' + k,
        m: k,
        basic,
        hra,
        special,
        other,
        pf,
        tds,
        pt: 200,
        od: 0,
        ctc: Math.round((gross + pf + basic * 0.0481) * 12),
    };
    if (dateInMonth(k, 1) <= TODAY_KEY) {
        S.sal.push(sr);
        add(
            dateInMonth(k, 1),
            gross - pf - tds - 200,
            'income',
            'Salary',
            'Northwind Technologies · Salary',
            'Bank transfer',
            'hdfc',
            { ref: '', time: '09:12', sal: k },
        );
    }
    if (m == 3 && k > START)
        add(
            dateInMonth(k, 15),
            Math.round(gross * 0.9),
            'income',
            'Bonus',
            'Northwind Technologies · Annual bonus',
            'Bank transfer',
            'hdfc',
            { ref: '' },
        );
    const rent = k < '2023-04' ? 15000 : k < '2025-04' ? 18000 : 22000;
    add(
        dateInMonth(k, 1),
        rent,
        'expense',
        'Rent',
        'House rent · Mr. Rao',
        'Bank transfer',
        'hdfc',
        {
            ref: '',
            time: '10:05',
            rec: 'rent',
        },
    );
}

/** Groceries, food delivery, fuel and local travel. */
function addDemoEverydaySpending({ R, ri, pick, add }, { k, inf }) {
    for (let i = 0, c = ri(2, 3); i < c; i++) {
        const cc = R() < 0.35;
        add(
            dateInMonth(k, ri(2, 28)),
            ri(1400, 4000) * inf,
            'expense',
            'Groceries',
            pick(['BigBasket', 'Blinkit', 'DMart', 'Zepto']),
            cc ? 'Credit card' : 'UPI',
            cc ? 'hdfccc' : 'hdfc',
        );
    }
    for (let i = 0, c = ri(4, 7); i < c; i++) {
        const p = R() < 0.3;
        add(
            dateInMonth(k, ri(1, 28)),
            ri(160, 900) * inf ** 0.5,
            'expense',
            'Food',
            pick([
                'Swiggy',
                'Zomato',
                'Chai Point',
                'Third Wave Coffee',
                "Domino's",
                'Meghana Foods',
            ]),
            p ? 'Paytm' : 'UPI',
            'hdfc',
        );
    }
    const car = k >= '2024-07';
    for (let i = 0; i < 2; i++)
        add(
            dateInMonth(k, ri(3, 27)),
            car ? ri(1900, 2900) : ri(500, 900),
            'expense',
            'Fuel',
            pick(['Indian Oil', 'HP Petrol', 'Shell']),
            'Credit card',
            'hdfccc',
        );
    for (let i = 0, c = ri(1, 3); i < c; i++)
        add(
            dateInMonth(k, ri(1, 28)),
            ri(90, 650),
            'expense',
            'Travel',
            pick(['Uber', 'Ola', 'Rapido', 'Namma Metro']),
            'UPI',
            'hdfc',
        );
    if (R() < 0.22)
        add(
            dateInMonth(k, ri(5, 25)),
            ri(2500, 9500),
            'expense',
            'Travel',
            pick(['IRCTC', 'IndiGo', 'MakeMyTrip']),
            'Credit card',
            'icicicc',
        );
}

/** Electricity, internet, mobile, streaming subscriptions and the gym. */
function addDemoBillsAndSubscriptions({ ri, add }, { k, m, inf }) {
    add(
        dateInMonth(k, 8),
        (m >= 3 && m <= 6 ? ri(2000, 2900) : ri(900, 1700)) * inf ** 0.4,
        'expense',
        'Electricity',
        'BESCOM',
        'UPI',
        'hdfc',
    );
    add(dateInMonth(k, 6), 1179, 'expense', 'Internet', 'ACT Fibernet', 'Credit card', 'icicicc', {
        rec: 'act',
    });
    add(
        dateInMonth(k, 12),
        k < '2024-07' ? 299 : 349,
        'expense',
        'Mobile recharge',
        'Airtel Prepaid',
        'Paytm',
        'hdfc',
        { rec: 'airtel' },
    );
    add(dateInMonth(k, 5), 649, 'expense', 'Subscriptions', 'Netflix', 'Credit card', 'icicicc', {
        rec: 'netflix',
    });
    add(dateInMonth(k, 14), 119, 'expense', 'Subscriptions', 'Spotify', 'Credit card', 'icicicc');
    if (k >= '2023-01')
        add(
            dateInMonth(k, 20),
            149,
            'expense',
            'Subscriptions',
            'YouTube Premium',
            'Credit card',
            'icicicc',
        );
    if (m == 8)
        add(
            dateInMonth(k, 18),
            1499,
            'expense',
            'Subscriptions',
            'Amazon Prime',
            'Credit card',
            'icicicc',
        );
    if (k >= '2022-07')
        add(
            dateInMonth(k, 3),
            k >= '2025-01' ? 1800 : 1500,
            'expense',
            'Gym',
            'cult.fit',
            'UPI',
            'hdfc',
            {
                rec: 'gym',
            },
        );
}

/** Shopping, entertainment, health, personal care, household, courses and small cash payments. */
function addDemoDiscretionarySpending({ R, ri, pick, add }, { k, m, inf }) {
    for (let i = 0, c = ri(1, 2) + (m == 10 || m == 11 ? 1 : 0); i < c; i++) {
        const ic = R() < 0.7;
        add(
            dateInMonth(k, ri(1, 28)),
            ri(600, 4200) * inf * (m == 10 || m == 11 ? 1.5 : 1),
            'expense',
            'Shopping',
            pick(['Amazon', 'Myntra', 'Flipkart', 'Decathlon', 'Croma']),
            'Credit card',
            ic ? 'icicicc' : 'hdfccc',
        );
    }
    for (let i = 0, c = ri(0, 2); i < c; i++)
        add(
            dateInMonth(k, ri(1, 28)),
            ri(300, 1300),
            'expense',
            'Entertainment',
            pick(['PVR INOX', 'BookMyShow']),
            'UPI',
            'hdfc',
        );
    if (R() < 0.3)
        add(
            dateInMonth(k, ri(1, 28)),
            ri(250, 1800),
            'expense',
            'Healthcare',
            'Apollo Pharmacy',
            'UPI',
            'hdfc',
        );
    if (R() < 0.1)
        add(
            dateInMonth(k, ri(1, 28)),
            600,
            'expense',
            'Healthcare',
            'Practo consultation',
            'UPI',
            'hdfc',
        );
    if (R() < 0.45)
        add(
            dateInMonth(k, ri(1, 28)),
            ri(350, 1500),
            'expense',
            'Personal care',
            pick(['Urban Company', 'Naturals Salon']),
            'UPI',
            'hdfc',
        );
    if (R() < 0.3)
        add(
            dateInMonth(k, ri(1, 28)),
            ri(500, 3200),
            'expense',
            'Household',
            pick(['IKEA', 'Urban Company cleaning', 'Pepperfry']),
            'Debit card',
            'hdfc',
        );
    if (R() < 0.07)
        add(
            dateInMonth(k, ri(1, 28)),
            ri(499, 3499),
            'expense',
            'Education',
            pick(['Udemy', 'Coursera']),
            'Credit card',
            'hdfccc',
        );
    for (let i = 0, c = ri(2, 4); i < c; i++) {
        const p = pick([
            ['Auto rickshaw', 'Travel'],
            ['Tea stall', 'Food'],
            ['Parking', 'Miscellaneous'],
            ['Vegetable vendor', 'Groceries'],
            ['Tips', 'Miscellaneous'],
        ]);
        add(dateInMonth(k, ri(1, 28)), ri(30, 400), 'expense', p[1], p[0], 'Cash', 'cash', {
            ref: '',
        });
    }
}

/** ATM withdrawal, family support and transfers between the demo bank accounts. */
function addDemoTransfersAndFamilySupport({ ri, add }, { k, yrs }) {
    add(
        dateInMonth(k, ri(1, 9)),
        700,
        'transfer',
        'Transfer',
        'ATM withdrawal · HDFC',
        'Debit card',
        'hdfc',
        { to: 'cash', ref: '' },
    );
    add(
        dateInMonth(k, 4),
        Math.round((10000 * 1.05 ** Math.floor(yrs)) / 500) * 500,
        'expense',
        'Miscellaneous',
        'Sent to Ammi · family support',
        'UPI',
        'hdfc',
        { tags: ['family'] },
    );
    add(
        dateInMonth(k, 2),
        5000,
        'transfer',
        'Transfer',
        'Transfer to ICICI · emergency',
        'Bank transfer',
        'hdfc',
        { to: 'icici', ref: '' },
    );
    add(
        dateInMonth(k, 2),
        7500,
        'transfer',
        'Transfer',
        'Transfer to SBI',
        'Bank transfer',
        'hdfc',
        {
            to: 'sbi',
            ref: '',
        },
    );
}

/** Insurance premiums, SIP debits and the yearly PPF deposit. */
function addDemoInsuranceAndInvestments({ START, add }, S, { k, m, yrs }) {
    if (m == 4)
        add(
            dateInMonth(k, 10),
            Math.round(16800 * 1.06 ** Math.floor(yrs)),
            'expense',
            'Insurance',
            'Star Health premium',
            'UPI',
            'hdfc',
        );
    if (m == 7)
        add(dateInMonth(k, 2), 12000, 'expense', 'Insurance', 'HDFC Life premium', 'UPI', 'hdfc');
    if (m == 6 && k >= '2025-06')
        add(
            dateInMonth(k, 5),
            14500,
            'expense',
            'Insurance',
            'ICICI Lombard car insurance',
            'Credit card',
            'icicicc',
        );
    if (k >= S.sips[0].start.slice(0, 7))
        add(
            dateInMonth(k, 5),
            8000,
            'transfer',
            'Investment',
            'SIP · Parag Parikh Flexi Cap',
            'Bank transfer',
            'hdfc',
            { to: 'mf:ppfas', ref: '' },
        );
    if (k >= '2023-01')
        add(
            dateInMonth(k, 10),
            7000,
            'transfer',
            'Investment',
            'SIP · UTI Nifty 50 Index',
            'Bank transfer',
            'hdfc',
            { to: 'mf:uti', ref: '' },
        );
    if (m == 3 && k > START)
        add(
            dateInMonth(k, 25),
            50000,
            'transfer',
            'Investment',
            'PPF deposit',
            'Bank transfer',
            'sbi',
            {
                to: 'ppf',
                ref: '',
            },
        );
}

/** Quarterly savings interest, card cashback and the occasional refund. */
function addDemoInterestAndCashback({ R, ri, add }, { k, m }) {
    if ([3, 6, 9, 12].includes(m)) {
        const d = dateInMonth(k, 31);
        add(
            d,
            ri(500, 1300),
            'income',
            'Interest',
            'HDFC savings interest',
            'Bank transfer',
            'hdfc',
            {
                ref: '',
            },
        );
        add(d, ri(300, 800), 'income', 'Interest', 'SBI savings interest', 'Bank transfer', 'sbi', {
            ref: '',
        });
        add(
            d,
            ri(1200, 2400),
            'income',
            'Interest',
            'ICICI savings interest',
            'Bank transfer',
            'icici',
            { ref: '' },
        );
    }
    add(
        dateInMonth(k, 20),
        ri(80, 350),
        'income',
        'Cashback',
        'HDFC Millennia cashback',
        'Other',
        'hdfccc',
        { ref: '' },
    );
    if (R() < 0.15)
        add(
            dateInMonth(k, ri(1, 28)),
            ri(300, 2200),
            'income',
            'Refunds',
            'Amazon refund',
            'Credit card',
            'icicicc',
            { ref: '' },
        );
}
