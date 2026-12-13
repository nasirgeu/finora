/**
 * Data migrations
 *
 * Runs on every load. Each step is guarded by a marker (S.migN) so it runs once and never
 * breaks saved data. Add new steps at the TOP of migrate(): once a saved state reaches
 * schema 2 (S.mig >= 2) the function returns early, after the late steps below.
 */

function migrate(S) {
  sortTx(S);
  removeSeededSamples(S);
  trimHomeSectionsToEssentials(S);
  dropRetiredSavedSection(S);
  moveLoanEmisToTransfers(S);
  hideNewHomeSectionsByDefault(S);
  if (S.mig >= 2) {
    applyLateSteps(S);
    return S;
  }
  upgradeFromFirstVersion(S);
  mergeBudgets(S);
  return S;
}

/** Older versions seeded sample holdings into any saved state; remove the untouched ones once. */
function removeSeededSamples(S) {
  if (!S.migSeed && !DEMO_URL) {
    S.migSeed = 1;
    cleanSeed(S);
  }
}

/** Home shows only Spent, Net worth, Top categories and Recent by default; the rest is opt-in. */
function trimHomeSectionsToEssentials(S) {
  if (!S.mig10 && S.set && S.set.dash) {
    S.mig10 = 1;
    const keep = ['spent', 'nw', 'top', 'recent'];
    const all = [...new Set([...keep, ...S.set.dash.order.filter(k => k != 'sv')])];
    S.set.dash.order = all;
    S.set.dash.off = all.filter(k => !keep.includes(k));
  }
}

/** The "Saved" Home section was folded into Spent / Income / Saved cards. */
function dropRetiredSavedSection(S) {
  if (!S.mig9 && S.set && S.set.dash) {
    S.mig9 = 1;
    S.set.dash.order = S.set.dash.order.filter(k => k != 'sv');
  }
}

/** EMIs recorded as expenses become loan transfers so they stop counting as spending. */
function moveLoanEmisToTransfers(S) {
  if (!S.mig8) {
    S.mig8 = 1;
    (S.txns || []).forEach(t => {
      if (t.cat == 'EMI' && t.type == 'expense') {
        const l = (S.loans || []).find(x => x.id == t.loan);
        if (l) {
          t.type = 'transfer';
          t.to = 'loan:' + l.id;
        } else {
          t.tags = t.tags || [];
          if (!t.tags.includes('Needs review')) t.tags.push('Needs review');
        }
      }
    });
  }
}

/** Sections added in later versions start hidden so existing Home layouts do not change. */
function hideNewHomeSectionsByDefault(S) {
  if (S.set && S.set.dash && !S.mig7) {
    S.mig7 = 1;
    S.set.dash.off = S.set.dash.off || [];
    ['safe', 'insights', 'health', 'upcoming'].forEach(k => {
      if (!S.set.dash.off.includes(k)) S.set.dash.off.push(k);
    });
  }
}

/** Steps for saved states already on schema 2. Each one runs once. */
function applyLateSteps(S) {
  if (!S.mig6) {
    S.mig6 = 1;
    mergeBudgets(S);
  }
  if (!S.mig3) {
    S.set.view = 'phone';
    S.mig3 = 1;
  }
  if (!S.mig5) {
    S.mig5 = 1;
    if (!S.set.pinSet) S.set.lock = false;
  }
  if (!S.mig4) {
    S.mig4 = 1;
    if (S.set.pin && S.set.pin != '1234' && !S.set.pinH) {
      S.set.pinSet = true;
      S.set.pinLen = String(S.set.pin).length;
    }
  }
  return S;
}

/** Matches old Travel / Miscellaneous transactions that were really local transport. */
const LEGACY_TRANSPORT = /uber|\bola\b|rapido|namma metro|auto rickshaw|parking/i;

/**
 * Maps a category name used by the first version to [main category, subcategory].
 * `merchant` is the transaction title, rule value or recurring name that sits next to it.
 */
function legacyCategory(category, merchant) {
  const text = merchant || '';
  if (category == 'Electricity') return ['Utilities', 'Electricity'];
  if (category == 'Mobile recharge') return ['Utilities', 'Mobile recharge'];
  if (category == 'Gym') return ['Personal care', 'Gym'];
  if ((category == 'Travel' || category == 'Miscellaneous') && LEGACY_TRANSPORT.test(text)) {
    return ['Transportation', ''];
  }
  if (/sent to ammi|family support/i.test(text)) return ['Family', 'Parents'];
  return [category, ''];
}

/** Brings a very old saved state (before schema 2) up to the current shape. */
function upgradeFromFirstVersion(S) {
  S.mig3 = 1;
  S.set.view = 'phone';
  recategoriseLegacyRecords(S);
  fillLegacyDefaults(S);
  if (DEMO_URL && !S.empty) addDemoOnlyExtras(S);
  S.reminders = S.reminders || [];
  S.fds.forEach(f => {
    if (f.remind == null) f.remind = true;
  });
  S.set.pin = S.set.pin || '1234';
  resetHomeLayout(S);
  markAllStepsDone(S);
}

/** Re-tags every old transaction, rule, recurring item and budget with the new category names. */
function recategoriseLegacyRecords(S) {
  S.txns.forEach(t => {
    const [c, sb] = legacyCategory(t.cat, t.mer);
    t.cat = c;
    t.sub = t.sub || sb || autoSub(t.mer, c);
  });
  (S.rules || []).forEach(r => {
    r.cat = legacyCategory(r.cat, r.val)[0];
    r.op = r.op || 'contains';
  });
  if (!S.rules.some(r => /uber/i.test(r.val)))
    S.rules.push({
      id: 'u-ub',
      field: 'merchant',
      op: 'contains',
      val: 'Uber',
      cat: 'Transportation',
      tag: '',
      on: true,
    });
  S.rules.forEach(r => {
    if (/uber/i.test(r.val)) r.cat = 'Transportation';
  });
  (S.recurring || []).forEach(r => {
    const [c, sb] = legacyCategory(r.cat, r.name);
    r.cat = c;
    r.sub = r.sub || sb || autoSub(r.name, c);
    r.freq = r.freq || 'Monthly';
    r.type = r.type || 'expense';
    r.startM = r.startM || S.start;
  });
  (S.budgets || []).forEach(b => {
    b.cat = legacyCategory(b.cat, '')[0];
  });
}

/** Fills fields that older accounts, cards and loans did not have yet. */
function fillLegacyDefaults(S) {
  S.accounts.forEach(a => {
    a.type =
      a.type ||
      (a.id == 'hdfc' ? 'Salary account' : a.kind == 'Cash' ? 'Cash wallet' : 'Savings account');
    a.provider = a.provider || (a.kind == 'Cash' ? '' : a.name);
  });
  S.cards.forEach(c => {
    c.bill = c.bill || 1;
  });
  S.loans.forEach(l => {
    if (!l.disb)
      l.disb =
        l.id == 'car'
          ? '2024-06-20'
          : l.id == 'pl'
            ? '2026-01-07'
            : addM(mkOf(l.first), -1) + l.first.slice(7);
  });
}

/** The four sample holdings seeded in demo mode. */
function demoStocks() {
  return [
    {
      id: 'k1',
      type: 'Stock',
      name: 'HDFC Bank Ltd',
      qty: 20,
      avg: 1510,
      price: 1795,
      date: '2022-11-02',
    },
    {
      id: 'k2',
      type: 'Stock',
      name: 'Infosys',
      qty: 15,
      avg: 1420,
      price: 1580,
      date: '2023-03-10',
    },
    {
      id: 'k3',
      type: 'Stock',
      name: 'Tata Motors',
      qty: 25,
      avg: 610,
      price: 702,
      date: '2024-01-15',
    },
    {
      id: 'k4',
      type: 'ETF',
      name: 'Nippon India Nifty BeES',
      qty: 120,
      avg: 212,
      price: 279,
      date: '2023-08-01',
    },
  ];
}

/** The two sample reminders seeded in demo mode. */
function demoReminders() {
  return [
    {
      id: 'x1',
      name: 'Car PUC renewal',
      amt: 150,
      date: addD(TD, 18),
      repeat: 'Yearly',
      on: true,
    },
    {
      id: 'x2',
      name: 'Review monthly budget',
      amt: 0,
      date: dayK(addM(CURM, 1), 1),
      repeat: 'Monthly',
      on: true,
    },
  ];
}

/** Sample stocks, NPS, goal contributions and reminders. Only ever added in demo mode (#demo). */
function addDemoOnlyExtras(S) {
  if (!S.stocks || !S.stocks.length) S.stocks = demoStocks();
  S.stockAt = S.stockAt || TD + ' 09:15';
  if (!S.otherAssets.some(o => o.type == 'NPS'))
    S.otherAssets.push({
      id: 'nps',
      type: 'NPS',
      name: 'NPS Tier I',
      val: 186400,
      cost: 150000,
      inv: true,
      date: '2023-04-01',
    });
  const gm = { o1: 10000, o2: 15000, o3: 20000 };
  S.goals.forEach(g => {
    if (g.monthly == null) g.monthly = gm[g.id] || 0;
  });
  S.reminders = S.reminders || demoReminders();
}

/** Home layout used by schema 2: four visible sections, the rest available in Customize Home. */
function resetHomeLayout(S) {
  S.set.dash = {
    order: [
      'spent',
      'nw',
      'top',
      'recent',
      'month',
      'safe',
      'kpi',
      'ive',
      'savings',
      'cats',
      'alloc',
      'goals',
      'upcoming',
      'recent',
      'insights',
      'health',
    ],
    off: [
      'month',
      'safe',
      'kpi',
      'ive',
      'savings',
      'cats',
      'alloc',
      'goals',
      'upcoming',
      'insights',
      'health',
    ],
  };
}

/** Marks every step as done so none of them runs again on this saved state. */
function markAllStepsDone(S) {
  S.mig7 = 1;
  S.mig9 = 1;
  S.mig10 = 1;
  S.mig4 = 1;
  S.mig5 = 1;
  S.mig6 = 1;
  S.mig = 2;
}

/* budgets are per main category; fold old fine-category budgets (e.g. Food + Groceries) into one */
function mergeBudgets(S) {
  if (!Array.isArray(S.budgets)) return;
  const o = {};
  S.budgets.forEach(b => {
    const m = mainOf(b.cat);
    if (o[m]) {
      o[m].limit += b.limit;
      o[m].cf = o[m].cf || b.cf;
    } else o[m] = { ...b, cat: m };
  });
  S.budgets = Object.values(o);
}
