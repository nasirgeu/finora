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
| `vendor/` | Third-party libraries, loaded only when needed: SheetJS (Excel import and export) and pdf.js (PDF statements), both Apache-2.0. |
| `splash/` | iOS launch images. |
| `.nojekyll` | Tells GitHub Pages to serve the files as they are. |
| `src/` | Source code, split by area (see below). |
| `tools/` | Build and asset scripts: `build.js` rebuilds `index.html` from `src/` (Node only, no Python), `module-map.js` refreshes the module map, `make-splash.js` makes the launch images. |
| `tests/` | Browser test suites (`tests/suites/`) and `run-all.js`, which runs them all and prints a one-line summary each. |

### Source files (`src/`)

| Path | Contents |
|---|---|
| `index.html` | Page shell: head, launch screen and placeholders for the generated blocks. |
| `manifest.json` | Ordered list of every stylesheet and script that goes into the build. |
| `styles/` | CSS, one file per component or screen: iPhone frame, sidebar layout, dark mode, components. |
| `js/core/` | State and persistence, dates, number formatting, data migrations, demo mode, inline icons (Lucide, ISC licence; no icon CDN is needed). |
| `js/data/` | Categories, reference lists, tax rules table, loan maths, and the demo-data generator (used only at `#demo`). |
| `js/domain/` | The calculation engine: balances, card cycles, mutual fund NAV/XIRR, gold, FD, PPF, EPF, loans (EMI-driven), net worth, aggregates, budgets, safe-to-spend, health score, goals, categorisation, SMS parser, validation, duplicate detection. |
| `js/ui/` | Shell, router, tab bar, sheets, dialogs, toasts, SVG charts, keyboard handling, native feel, lock screen and passcode, onboarding, file download helpers. |
| `js/screens/` | One folder per feature: home, transactions, investments, net worth, accounts, cards, income, loans, budgets, goals, calendar, recurring, insurance, analytics, Finora AI, import, rules, reports, backup, settings. |
| `js/main.js` | Starts the app. |

`src/README.md` has the full module-by-module map and the conventions for new code.

To change the app, edit files in `src/`, then run `node tools/build.js` and commit the new `index.html` and `sw.js`.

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
