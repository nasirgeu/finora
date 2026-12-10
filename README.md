# Finora — private personal finance app

Finora is a single, private personal finance app for one person in India. It tracks salary, expenses, bank accounts, credit cards, mutual funds and SIPs (Groww), stocks, gold, fixed deposits, PPF, EPF, NPS, loans, budgets, goals and net worth, in rupees with lakh/crore formatting.

This repository holds the **installable web app (PWA)** version. It runs full-screen from the iPhone Home Screen, works offline and keeps all data on the device. A native SwiftUI iPhone app is the planned next step and needs a Mac with Xcode.

- **Live app (once GitHub Pages is on):** https://nasirgeu.github.io/finora/
- **Install on iPhone:** open the address in Safari → Share → Add to Home Screen → open Finora from the icon.

---

## Repository layout

| Path | What it is |
|---|---|
| `index.html` | The built app (everything in one file). This is what GitHub Pages serves. |
| `sw.js` | Service worker: caches the app so it works offline. |
| `manifest.webmanifest` | App name, icons and full-screen settings for Add to Home Screen. |
| `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` | App icons. |
| `xlsx.mini.min.js` | SheetJS (Apache-2.0), loaded only when importing or exporting Excel files. |
| `.nojekyll` | Tells GitHub Pages to serve the files as they are. |
| `src/` | Source code, split by area (see below). |
| `scripts/build.sh` | Rebuilds `index.html` from `src/`. |
| `scripts/make_pwa.py` | Adds the manifest, icons, safe-area padding and service worker to the build. |

### Source files (`src/`)

| File | Contents |
|---|---|
| `head.html` | HTML head and all CSS: iPhone frame, sidebar layout, dark mode, components. |
| `icons.js` | Inline Lucide icons (ISC licence) used by the app. No icon CDN is needed. |
| `data.js` | Dates, categories and subcategories, tax rules table, loan maths, and the demo-data generator (about 5½ years of realistic data). |
| `calc.js` | The single calculation engine: balances, card cycles, mutual fund NAV/XIRR, gold, FD, PPF, EPF, loans (EMI-driven), net worth, aggregates, budgets, safe-to-spend, health score, goals, categorisation rules, SMS parser, data migration, local storage. |
| `ui.js` | Shell, router, tab bar, desktop sidebar, sheets, dialogs, toasts, SVG charts, lock screen, onboarding, download/Excel helpers. |
| `s_home.js` | Dashboard, insights, transactions list, timeline, bulk edit, transaction detail and form, global search. |
| `s_inv.js` | Investments, mutual funds, funds, gold, FDs, PPF, EPF, stocks/ETFs, other assets, capital gains, diversification. |
| `s_money.js` | Net worth, accounts detail, credit cards, income and salary, loans, budgets, goals, calendar, recurring payments, insurance. |
| `s_an.js` | Analytics: month, year, lifetime and custom range. |
| `s_plan.js` | Finora AI (personal CFO), health score, cash-flow forecast, retirement/FIRE planner, tax planner. |
| `s_auto.js` | SMS inbox, statement import wizard and de-duplication, reconciliation, rules, smart detections, receipt scan, voice entry. |
| `s_more.js` | Profile menu, reports and export, backup and restore (AES-256-GCM), audit history, settings, privacy. |
| `s_v2.js` | Accounts list, credit card form, reminders, editable tax rules, PIN change, empty state, delete all data. |
| `main.js` | Starts the app. |

To change the app, edit files in `src/`, then run `bash scripts/build.sh` and commit the new `index.html` and `sw.js`.

---

## Features

### Everyday money
- **Dashboard:**
  - Net worth with trend; overview for month, last month, quarter, year or lifetime.
  - Safe to spend today; emergency fund progress; health score.
  - Income vs expenses, savings trend, category, allocation and goal charts.
  - Upcoming payments and AI insights. Sections can be reordered or turned off.
- **Transactions:**
  - Quick add with category, subcategory, account, payment method, tags, notes and repeat schedule.
  - Edit, duplicate, delete with undo, and receipt photos.
  - Search, filters, sorting, a timeline view and bulk edit.
- **Income:** salary breakdown (basic, HRA, allowances, PF, TDS, PT), increments, annual history, recurring income (rent, variable pay) and other income.
- **Accounts:** salary, savings, cash and investment accounts with opening balances. Every transaction is linked to an account.
- **Credit cards:** limit, available limit, billing and due dates, statement balance, minimum due, rewards, annual fee waiver, payment history.
- **Budgets:** per-category limits with alerts at 75%, 90% and 100%, rollover, and month-by-month comparison.
- **Goals:** target, date, monthly contribution, estimated completion and suggestions.
- **Reminders and calendar:** SIPs, EMIs, bills, card dues, FD maturity and renewal, insurance renewals, plus custom reminders.

### Investments, loans and net worth
- **Mutual funds:** units, NAV, invested, value, gain, XIRR, SIP calendar and CAS import. NAVs are simulated.
- **Stocks and ETFs:** CAGR per holding. Prices are simulated.
- **Other investments:**
  - Gold by grams and purity.
  - FDs with compounding, maturity calendar and calculator.
  - PPF and EPF histories, and NPS.
- **Loans:**
  - The outstanding balance comes from EMIs and prepayments you record. Missed EMIs show as overdue.
  - Amortization schedule, and principal vs interest.
  - Early repayment calculator.
- **Net worth:** assets minus liabilities with month-end history, monthly and yearly change, allocation and liability breakdown, with no double counting.

### Planning and automation
- **Finora AI:**
  - Answers questions from your data: on-device by default, or with Claude when it runs inside Claude and you allow it.
  - Insights, for example how much you can safely invest, emergency-fund months, and loan prepayment savings.
- **Health score:** 0–100 from seven explained measures.
- **Cash-flow forecast:** 30 days to 12 months, in three scenarios.
- **Retirement and FIRE:** corpus needed vs projected, SIP required, earliest retirement age, and inflation-adjusted goals.
- **Indian tax planner:**
  - Old vs new regime, TDS, 80C, 80D, HRA and 80TTA.
  - Tax rules you can edit, with a warning when they're out of date.
- **Import center:**
  - Bank CSV, Excel (.xlsx/.xls), Paytm and credit-card statements.
  - A 7-step wizard with column mapping, category suggestions, de-duplication and import history.
- **SMS inbox:** a parser for HDFC, SBI, ICICI and Paytm formats. You review and approve each message.
- **Reconciliation, rules, recurring and anomaly detection.**
- **Reports:** CSV, Excel and JSON export.

### Privacy
- Data is stored only in the browser on the device (localStorage). There are no servers, no analytics and no ads.
- PIN lock with auto-lock; Face ID is simulated in the web version.
- Encrypted backup and restore, an audit log, and "Delete all data".

---

## Real vs simulated in the web version

| Real | Simulated or needs the native app |
|---|---|
| Storage, all calculations, CSV/Excel import and export, backup encryption, PIN check | Face ID, push/local notifications, reading SMS automatically, PDF statement reading, live NAVs, stock prices and gold rate |

No bank, Groww, Paytm or EPFO connection exists. Statements are imported from files you download yourself.

---

## Duplicate protection (how re-imports stay safe)
1. Each imported file gets a fingerprint, and you're warned if it was imported before.
2. Each row is matched by UPI/bank reference when there is one.
3. Otherwise it's matched by a fingerprint of account, date, amount, type and merchant. Identical rows within one file are numbered, so re-importing gives the same result.
4. Rows with the same amount within ±1 day are shown as "possible duplicates" for you to decide.

Re-importing the same statement never changes totals.

---

## Next step: native iPhone app
Planned in SwiftUI, with SwiftData (encrypted with iOS Data Protection), Keychain, LocalAuthentication (Face ID), UserNotifications, PDFKit, Swift Charts and App Intents for a "Log bank SMS" Shortcuts automation. It needs a Mac with Xcode, or a cloud build service plus TestFlight with a personal Apple Developer account.
