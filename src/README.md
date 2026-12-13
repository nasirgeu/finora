# Finora source

Everything the app is made of lives here. `index.html` at the repository root is **generated** from this folder by `node scripts/build.js`: never edit it by hand.

## Layout

```
src/
  index.html        Page shell: <head>, launch screen markup and {{placeholders}} for the blocks below.
  manifest.json     Build manifest: ordered lists of stylesheets and scripts. Add a new file here.
  styles/           CSS, one file per component or screen (base, layout, components, screens, platform).
  js/
    core/           State and persistence, dates, formatting, migrations, demo mode.
    data/           Reference lists (categories, tax rules, loan maths) and the demo-data generator.
    domain/         The calculation engine: balances, net worth, budgets, validation, duplicates ...
    ui/             UI toolkit: components, charts, router, sheets, keyboard, lock screen, shell.
    screens/        One folder per feature. Each file registers its screens (SC.*) and actions (A.*, I.*).
    inline/         Two tiny scripts that run as their own <script> tags (launch timer, PWA registration).
    test-hooks.js   window.FIN, the only thing exposed on window; used by the tests.
    main.js         init(): load state, migrate, render, start the lock / onboarding flow.
```

## How the pieces fit together

- **No framework, no bundler.** The build concatenates the modules listed in `manifest.json` inside one function scope, so every top-level function and constant is visible to every module. They are plain scripts, not ES modules.
- **Order matters only for load-time statements.** Function declarations are hoisted, so a module may call any function from any other module at run time. A module may use a *value* from another module while loading (for example `const X = TD + 1`) only if that module is listed above it in `manifest.json`.
- **Screens** are `SC.name = (params) => ({ title, sub, right, body, mount })`. `body` is an HTML string. Buttons use `data-act="name"` and are handled by `A.name`; inputs use `data-in` / `data-ch` and `I.name`. There are no inline `onclick`s.
- **All user data is in one object, `S`** (see CLAUDE.md §3). Modules read and write `S`; calculations live in `js/domain/`, never in screens.
- **The code runs in sloppy mode.** An old `'use strict'` sat in the middle of the bundle and never took effect; it was removed so the file no longer claims something that is not true. Turning strict mode on is a possible follow-up, but it needs its own testing.

## Conventions for new code

- One concern per file, named after what it does. Start each file with the header comment used here (title, then one or two sentences).
- One statement per line; a function does one thing and has a name that says what. Prefer small helpers to long functions.
- A screen or sheet is assembled from small named render functions, one per card, section or row (for example `budgetSummaryCard(totals)` and `budgetRow(b)` in `screens/budgets/budgets.js`). The screen function gathers the data, calls them and joins the pieces; it does not hold a giant template string. A long calculation is split into named steps with a one-line comment each (for example `loanHistory` and `loanProjection` behind `loanInfo`).
- Whitespace inside an HTML string reaches the DOM, so when you split a template, keep the text between tags exactly as it was. Where sections were once separated by a newline and a space in one big template, the new code joins them with `.join('\n ')` and says so in a comment; do not "tidy" those separators unless you also compare the rendered output.
- Format with Prettier (`npm run format`, config in `.prettierrc.json`). Do not hand-format.
- Money is integer rupees; display it with `M()` / `MS()`; escape every user string with `esc()`.
- Add a file: create it, add its path to `manifest.json`, then `node scripts/build.js` and `node scripts/run-all-tests.js`.

## Short names you will meet everywhere

The code uses a few very short global names on purpose (they appear thousands of times). Everything else is spelled out.

| Name | Meaning |
|---|---|
| `S` | The one state object holding all user data (CLAUDE.md §3). |
| `SC`, `A`, `I` | Registries: screens (`SC.name`), click/tap actions (`A.name`), input handlers (`I.name`). |
| `M(n)` / `MS(n)` | Format rupees in full (₹1,25,000) / short (₹1.25 L). Respect "hide balances". |
| `P(n)` / `PS(n)` | Format percentages. |
| `esc(s)` | HTML-escape any user text before putting it in a template. |
| `ic(name)` | Inline icon. `ib(cat)`, `ibx(icon, colour)`, `ibd(icon, colour)` wrap icons in tinted chips. |
| `li({...})`, `txRow(t)` | List row, transaction row. |
| `sheet({...})`, `ask(...)`, `toast(...)` | The one modal, the confirm dialog, the snackbar with undo. |
| `go(screen, params)`, `rr()` | Open a screen; re-render the current one. |
| `TD`, `CURM`, `TODAY` | Today as `'YYYY-MM-DD'`, this month as `'YYYY-MM'`, today as a Date. |
| `agg()` | Cached monthly totals (income, expense, savings by month and category). |
| `nw()` | Net worth now (or at a past date). |

## Where do I change...?

| I want to... | Edit |
|---|---|
| change how a number is calculated | the matching file in `js/domain/` (never in a screen) |
| change what a screen shows | `js/screens/<feature>/`; HTML is built from small fragments, read the `body` of the screen |
| add or reword a Finora AI answer | write a `cfoXxx(ctx)` function and add a `[matches, answer]` pair to `CFO_INTENTS` in `screens/ai/finora-ai.js` (first match wins, so specific ones go above general ones) |
| add an insight on Home | write an `insightXxx()` function returning an array of insights and add it to the list in `insights()` in `screens/home/insights.js` |
| add a kind of upcoming event (bill, reminder...) | write an `upXxxEvents(k, within)` function and add it to the list in `upcoming()` in `domain/upcoming.js` |
| add an export report | write a `reportXxx()` function and add it to `REPORT_BUILDERS` and `REPORTS` in `screens/reports/reports.js` |
| change the add / edit transaction form | `screens/transactions/form.js`: layout in `txFormBody` (one `tx…Group` function per block), behaviour in the `txWire…` functions, saving in `submitTxForm` |
| add a category | `data/categories.js` (see CLAUDE.md "Categories"); run `node scripts/cat.js` |
| add a saved setting | read it with a default (`S.set.x ?? default`) and add a migration step if old data needs it |
| change saved data shape | add a guarded step at the top of `migrate()` in `core/migrations.js` |
| add a new screen | create `js/screens/<feature>/<file>.js` with `SC.name = ...`, list it in `manifest.json`, link it with `gp('name')` |
| add a test | copy the top of a small suite in `scripts/` (for example `simple.js`) and list it in `scripts/run-all-tests.js` |

## Module map

### `js/core`

| File | What it does |
|---|---|
| `icons.js` | Icon library. Inline Lucide icon paths keyed by name. Rendered by ic() in ui/foundation.js. |
| `dates.js` | Dates. Today / current-month constants and pure helpers for days, months, financial years and relative labels. |
| `utils.js` | Small utilities. Seeded random numbers, hashing, sums, ids and lookups shared by every module. |
| `storage.js` | State and persistence. The global state object S, localStorage as the primary store, IndexedDB as a safety copy, debounced saving. |
| `demo-mode.js` | Demo mode. Demo data exists only when the page URL is #demo. Also removes sample holdings that older versions seeded. |
| `audit.js` | Audit trail. Records every change to a record in S.audit. |
| `format.js` | Number formatting. Indian digit grouping: ₹1,25,000 / ₹1.25 L / ₹1.2 Cr, percentages, and the hide-balances switch. |
| `migrations.js` | Data migrations. Runs on every load. Each step is guarded by a marker so it runs once and never breaks saved data. |

### `js/data`

| File | What it does |
|---|---|
| `categories.js` | Category system. The 12 user-facing categories, engine tags, user-made categories and the helpers that map between them. |
| `reference.js` | Reference lists. Payment methods, sample funds, subcategories, account types and gold types. |
| `tax.js` | Tax rules. Versioned income-tax rules (FY April–March) and slab calculators. Used by the capital gains page. |
| `loan-math.js` | Loan maths. EMI formula and amortisation schedule. |
| `demo-fixtures.js` | Demo fixtures. The fixed sample records (accounts, cards, loans, FDs, SIPs, budgets, goals ...) behind the #demo data. |
| `demo-generator.js` | Demo data generator. Adds the generated transactions in a fixed order from one seeded random generator. Only reachable from the #demo URL (see core/demo-mode.js). |

### `js/domain`

| File | What it does |
|---|---|
| `accounts.js` | Account and card balances. Bank balance = opening balance + transactions. Card dues and statements from the billing day. |
| `mutual-funds.js` | Mutual funds. NAV history, unit holdings, XIRR and portfolio totals. NAVs are whatever the owner types in. |
| `gold.js` | Gold. Gold holdings valued at the owner-entered rate. |
| `fixed-deposits.js` | Fixed deposits. FD value on any date, maturity and totals. |
| `provident-funds.js` | PPF and EPF. Balances grown at the entered rate, with an optional manual override. |
| `loans.js` | Loans. Outstanding balance comes only from recorded EMI and prepayment transactions. |
| `salary.js` | Salary. Net and gross pay from a payslip. |
| `net-worth.js` | Net worth. Assets minus liabilities, now or at any past date. |
| `aggregates.js` | Monthly aggregates. Cached per-month income/expense totals, net-worth history, period filters. |
| `savings.js` | Savings views. Actual savings, investment savings, debt reduction and the capped "saved" figure. |
| `budget.js` | Budget period and safe to spend. Budget period boundaries, last salary, safe-to-spend and budget thresholds (75/90/100%). |
| `upcoming.js` | Upcoming events. Bills, SIPs, EMIs, card dues, insurance, FD maturity, salary and custom reminders between two dates. |
| `health.js` | Financial health score. Seven weighted, explained components. |
| `goals.js` | Goals. Goal progress and projected completion. |
| `categorise.js` | Auto-categorisation. Keyword rules and learned corrections that suggest a category for a merchant. |
| `sms-parser.js` | SMS parser. Turns a pasted bank SMS into a draft transaction. |
| `validation.js` | Validation. Shared by forms, import and restore: amounts, dates, transaction shape. |
| `duplicates.js` | Duplicate detection. One detector for manual entries and imports: exact, likely and possible duplicates. |
| `transactions.js` | Transactions. Sorting, merchant normalisation and the fingerprint used for idempotent imports. |
| `tax-rules.js` | Tax rules loading. Revives user-edited tax rules and applies them. |

### `js/ui`

| File | What it does |
|---|---|
| `foundation.js` | UI foundation. HTML escaping, icon helper, screen / action / input registries, tab stacks and navigation links. |
| `icon-chips.js` | Icon chips. Soft-tint icon chips: category, data-identity and navigation variants. |
| `lists.js` | List rows. Generic list row and the transaction row. |
| `components.js` | Small components. Toggle, segmented control, progress bars, notes and empty states. |
| `charts.js` | Charts. SVG bar, line, donut, ring and horizontal bar charts with tooltips. |
| `router.js` | Router. Five tab stacks, push / pop / re-render, and screen transitions. |
| `overlays.js` | Sheets, dialogs and toasts. The only modal is sheet(). Also confirm dialogs, toasts with undo and inline form errors. |
| `number-fields.js` | Number-field guard. Blocks minus, exponent and more than two decimals in amount fields. |
| `files.js` | Files and CSV. Save / share files, lazy-load SheetJS, show text when downloads are unavailable, CSV helpers. |
| `shell.js` | App shell. Navigation items, layout mode (phone / framed / sidebar), theme and screen fitting. |
| `keyboard.js` | On-screen keyboard. The ONLY place that handles the iOS keyboard: sizes the shell to the visual viewport. |
| `native-feel.js` | Native feel. Haptics, press feedback, sheet drag, row swipe, pull to refresh and edge-swipe back. One touch handler per phase (`onTouchStart` / `onTouchMove` / `onTouchEnd`), each delegating to one named function per gesture. |
| `lock-screen.js` | Lock screen. Locks the app, shows the passcode screen and unlocks. |
| `biometrics.js` | Face ID. WebAuthn passkeys for unlocking in the Home Screen app. |
| `passcode.js` | Passcode storage. Salted passcode hash, failed-attempt counter and lockout that survives closing the app. |
| `passcode-screens.js` | Passcode screens. Keypad screen plus create, verify, change and forgot-passcode flows. |
| `auto-lock.js` | Auto-lock. Hides contents in the app switcher and locks after inactivity. |
| `backup-nudge.js` | Backup reminder. Reminds the owner to back up, because iOS gives no uninstall hook. |
| `onboarding.js` | Onboarding. The welcome pages shown on first launch. |

### `js/screens/home`

| File | What it does |
|---|---|
| `home.js` | Home. Dashboard: net worth card, safe to spend, savings, sections ordered by S.set.dash. |
| `insights.js` | Home insights. Short, factual insights shown on Home. |
| `details.js` | Home detail sheets. Tap Spent / Income / Saved to open a sheet that reconciles with the monthly aggregates. |
| `saved-panel.js` | Saved panel. Actual savings vs. overall progress panel and its tab keyboard navigation. |
| `customize.js` | Customize Home. Reorder and hide Home sections. |

### `js/screens/transactions`

| File | What it does |
|---|---|
| `list.js` | Transactions list. List and timeline views with filters and pagination. |
| `bulk-edit.js` | Bulk edit. Select several transactions to recategorise, tag, change method or delete. |
| `filters.js` | Search and filters. Text search, type chips and sort options for the list. |
| `detail.js` | Transaction detail. One transaction: edit, duplicate, delete with undo, create a rule from it. |
| `form.js` | Add / edit transaction. The single form used for every manual entry. |
| `receipt.js` | Receipt photo. Attach a downscaled receipt photo to a transaction. |

### `js/screens`

| File | What it does |
|---|---|
| `search.js` | Global search. Searches transactions, accounts, funds and screens. |

### `js/screens/investments`

| File | What it does |
|---|---|
| `overview.js` | Investments overview. Asset classes, allocation summary and the add-investment menu. |
| `mutual-funds.js` | Mutual funds. Fund list, fund detail, manual NAV update and CAS import (demo only). |
| `custom-funds.js` | Custom funds. Funds the owner adds by hand with units, invested amount and NAV. |
| `sips.js` | SIPs. Add, edit and delete systematic investment plans. |
| `gold.js` | Gold. Holdings and the owner-entered gold rate. |
| `fixed-deposits.js` | Fixed deposits. FD list, calculator and the form that records money leaving the bank. |
| `provident-funds.js` | PPF and EPF. Balances, deposits and manual balance override. |
| `stocks.js` | Stocks and ETFs. Holdings with manually entered prices. |
| `other-assets.js` | Other assets and liabilities. NPS, property and other manual items. |
| `capital-gains.js` | Capital gains. Realised gains from fund holdings using the tax rules. |
| `allocation.js` | Diversification. Allocation across asset classes. |

### `js/screens/net-worth`

| File | What it does |
|---|---|
| `net-worth.js` | Net worth. Assets, liabilities and history chart. |

### `js/screens/accounts`

| File | What it does |
|---|---|
| `account-detail.js` | Account detail. One account: balance, transactions, match-to-real-balance. |
| `accounts-list.js` | Accounts. List of bank and cash accounts with edit and delete. |

### `js/screens/cards`

| File | What it does |
|---|---|
| `cards.js` | Credit cards. Cards with dues, statements and card payment. |
| `card-form.js` | Credit card form. Add / edit a card. |

### `js/screens/income`

| File | What it does |
|---|---|
| `salary.js` | Income and salary. Income built from salary transactions, payslips and recurring income. |

### `js/screens/loans`

| File | What it does |
|---|---|
| `loans.js` | Loans. Loan list, loan detail with schedule and prepayment simulator. |
| `payments.js` | Loan payments. Record EMIs, charges and prepayments as transactions. |

### `js/screens/budgets`

| File | What it does |
|---|---|
| `budgets.js` | Budgets. Per-category budgets, suggestions and alerts. |

### `js/screens/goals`

| File | What it does |
|---|---|
| `goals.js` | Goals. Savings goals linked to funds or accounts. |

### `js/screens/calendar`

| File | What it does |
|---|---|
| `calendar.js` | Calendar. Month view of bills, EMIs, SIPs and reminders. |

### `js/screens/recurring`

| File | What it does |
|---|---|
| `recurring.js` | Recurring and subscriptions. Detect, add and pay recurring items. |

### `js/screens/insurance`

| File | What it does |
|---|---|
| `insurance.js` | Insurance. Policies and premium reminders. |

### `js/screens/family`

| File | What it does |
|---|---|
| `money-given.js` | Money given. Money given to family: out of spending, counted in net worth. |

### `js/screens/reminders`

| File | What it does |
|---|---|
| `reminders.js` | Reminders. In-app reminders (a web app cannot alert while closed). |

### `js/screens/analytics`

| File | What it does |
|---|---|
| `summary.js` | Analytics summary. Totals, category donut, method split and category chips. |
| `analytics.js` | Analytics. Month, year, lifetime and custom-range analytics. |

### `js/screens/ai`

| File | What it does |
|---|---|
| `snapshot.js` | AI snapshot. The facts about the owner’s money that Finora AI answers from. |
| `finora-ai.js` | Finora AI answers. Rule-based answers worked out on the phone. No external AI call, ever. |
| `chat.js` | Finora AI chat. Chat screen and message handling. |

### `js/screens/health`

| File | What it does |
|---|---|
| `health.js` | Health score screen. Explains each component of the health score. |

### `js/screens/sms`

| File | What it does |
|---|---|
| `inbox.js` | SMS inbox. Review and approve bank SMS pasted by the owner. |

### `js/screens/import`

| File | What it does |
|---|---|
| `csv-parser.js` | CSV statement parser. Parses CSV, guesses column mapping, dates and amounts. |
| `import-wizard.js` | Statement import wizard. Pick file, map columns, review and edit every row, then save (idempotent re-import). |
| `pdf-statements.js` | PDF statements. Lazy-loaded pdf.js; bank and card PDFs with an opening/closing balance check. |

### `js/screens/reconcile`

| File | What it does |
|---|---|
| `reconcile.js` | Reconciliation. Match statement rows to existing transactions (demo only). |

### `js/screens/rules`

| File | What it does |
|---|---|
| `rules.js` | Rules and automation. If merchant contains X then categorise as Y. |
| `detections.js` | Detections. Recurring items, subscriptions and anomalies found in the data. |

### `js/screens/profile`

| File | What it does |
|---|---|
| `profile.js` | Profile menu. The simplified More / Profile menu. |

### `js/screens/reports`

| File | What it does |
|---|---|
| `reports.js` | Reports and export. CSV, Excel and JSON exports. |

### `js/screens/backup`

| File | What it does |
|---|---|
| `crypto.js` | Backup encryption. AES-256-GCM with a PBKDF2-derived key. |
| `backup.js` | Backup screen. Export an encrypted or plain backup, choose a file to restore. |
| `restore.js` | Restore and merge. Replace (with undo) or merge a backup; corrupt files are rejected untouched. |

### `js/screens/audit`

| File | What it does |
|---|---|
| `audit-log.js` | Audit log. Chronological list of changes. |

### `js/screens/settings`

| File | What it does |
|---|---|
| `categories.js` | My categories. Create, rename and delete user-made categories. |
| `settings.js` | Settings. Theme, layout, passcode, Face ID, budget day and other switches. |
| `privacy.js` | Privacy. What is stored where, in plain words. |
| `delete-data.js` | Delete all data. Empty state and the wipe flow (also clears the IndexedDB copy). |

### `js/screens/update`

| File | What it does |
|---|---|
| `update-finances.js` | Update finances. One hub for adding data: manual entry, import, SMS, PDF. |

### `js/`

| File | What it does |
|---|---|
| `main.js` | Entry point. Loads state, runs migrations, renders the first screen and starts the lock / onboarding flow. |

### Other files in `js/`

| File | What it does |
|---|---|
| `test-hooks.js` | Test hooks. window.FIN exposes existing functions to the automated tests. |
| `inline/boot.js` | Launch screen timer. Runs before the app bundle. |
| `inline/pwa-register.js` | Registers the service worker; blocks pinch-zoom and the long-press menu. |
