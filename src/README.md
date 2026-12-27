# Finora source

Everything the app is made of lives here. `index.html` at the repository root is **generated** from this folder by `node tools/build.js`: never edit it by hand.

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
    screens/        One folder per feature. Each file registers its screens (`screens.*`) and actions
                    (`actions.*`, `fieldHandlers.*`). Big features are split into a folder of views.
    inline/         Two tiny scripts that run as their own <script> tags (launch timer, PWA registration).
    test-hooks.js   window.FIN, the only thing exposed on window; used by the tests.
    main.js         initApp(): load state, migrate, render, start the lock / onboarding flow.
```

Outside `src/`: `tools/` (build and asset scripts), `tests/` (the browser test suites), `vendor/`
(third-party libraries, loaded only when needed), `splash/` (iOS launch images) and the PWA files
at the root (`sw.js`, `manifest.webmanifest`, icons).

## How the pieces fit together

- **No framework, no bundler.** The build concatenates the modules listed in `manifest.json` inside one function scope, so every top-level function and constant is visible to every module. They are plain scripts, not ES modules.
- **Order matters only for load-time statements.** Function declarations are hoisted, so a module may call any function from any other module at run time. A module may use a *value* from another module while loading (for example `const X = TODAY_KEY + 1`) only if that module is listed above it in `manifest.json`.
- **Screens** are `screens.name = (params) => ({ title, sub, right, body, mount })`. `body` is an HTML string. Buttons use `data-act="name"` and are handled by `actions.name`; inputs use `data-in` / `data-ch` and `fieldHandlers.name`. There are no inline `onclick`s.
- **All user data is in one object, `appState`** (see CLAUDE.md §3). Modules read and write `appState`; calculations live in `js/domain/`, never in screens.
- **The code runs in sloppy mode.** An old `'use strict'` sat in the middle of the bundle and never took effect; it was removed so the file no longer claims something that is not true. Turning strict mode on is a possible follow-up, but it needs its own testing.

## Conventions for new code

- One concern per file, named after what it does (kebab-case). Start each file with the header comment used here: a title, a blank line, then one or two sentences. The module map below is generated from these headers.
- One statement per line; a function does one thing and has a name that says what. Prefer small helpers to long functions. Keep a file under about 400 lines: split it by feature view, the way `screens/home/sections/` and `screens/analytics/` are.
- A screen or sheet is assembled from small named render functions, one per card, section or row (for example `budgetSummaryCard(totals)` and `budgetRow(b)` in `screens/budgets/budgets.js`). The screen function gathers the data, calls them and joins the pieces; it does not hold a giant template string. A long calculation is split into named steps with a one-line comment each (for example `loanHistory` and `loanProjection` behind `loanInfo`).
- Whitespace inside an HTML string reaches the DOM, so when you split a template, keep the text between tags exactly as it was. Where sections were once separated by a newline and a space in one big template, the new code joins them with `.join('\n ')` and says so in a comment; do not "tidy" those separators unless you also compare the rendered output.
- Format with Prettier (`npm run format`, config in `.prettierrc.json`). Do not hand-format. The rules it enforces are under "Code style" below.
- Money is integer rupees; display it with `formatMoney()` / `formatMoneyShort()`; escape every user string with `escapeHtml()`.
- Add a file: create it, add its path to `manifest.json`, then `node tools/build.js`, `node tools/module-map.js` and `node tests/run-all.js`.

## Code style

Prettier settings (`.prettierrc.json`, mirrored in `.editorconfig`): indent with tabs (one tab = 4 columns for the line-width count; JSON and Markdown stay on 2 spaces because Markdown treats a tab as code), semicolons, single quotes, trailing commas everywhere, `arrowParens: always`, 100 columns, LF line endings. `src/index.html` is the page shell with `{{placeholders}}`; Prettier would break it, so it is listed in `.prettierignore` and indented with tabs by hand to match.

**JavaScript**

- Name things for what they are: `transaction`, `dataset`, `element`, `event`, `error`, `sheetBody`. Booleans start with `is`, `has`, `can` or `should`. Write new code with full names; one letter is fine only for a loop counter (`i`, `j`) or the `a`, `b` of a sort comparator. Older code still has short names such as `t`, `x`, `k` in small callbacks; rename them when you are already editing that function.
- Compare with `===` and `!==`. Older code still has some loose `==` where one side may be a string and the other a number (ids and amounts read from the page or from saved data); do not convert one unless you have checked both types, and never in new code.
- `const` by default, `let` when reassigned, never `var`. Return early instead of nesting; no nested ternaries.
- Shared helpers (the ones other modules call) get a short JSDoc comment: what it returns and what the arguments mean.

**CSS**

- Class names and custom properties are kebab-case. New components may use BEM (`block__element--modifier`); do not rename existing classes, JavaScript and the tests refer to them.
- Colours, radii and shadows come from the tokens in `styles/base/tokens.css`; do not hard-code them.
- Properties inside a rule are grouped in this order: custom properties, positioning (`position`, `inset`, `z-index`), display and layout (`display`, `flex`, `grid`, `gap`, `align`, `justify`, `overflow`), size (`width`, `height`, `min`/`max`), spacing (`margin`, `padding`), typography, background and colour, borders and shadows, transitions and animation, then anything else. A shorthand and its longhand, or a vendor-prefixed pair, stay in the order they were written because the later one wins.

**HTML (in the page shell and in the JS templates)**

- Tab indent in `src/index.html`, double-quoted attributes, semantic elements where the page allows it, a `<button>` for anything that acts. Interactive elements get an accessible name (text, `aria-label` or `title`).
- No new inline `onclick`; use `data-act`. Avoid new inline `style="..."`; add a class instead.

## Naming

Names say what a thing is. There are no one-letter globals.

| Kind | Style | Examples |
|---|---|---|
| Function | camelCase, starts with a verb or names the thing it returns | `accountBalance(id)`, `addMonths(key, n)`, `budgetRow(b)` |
| Constant | UPPER_SNAKE_CASE | `TODAY_KEY`, `EXPENSE_CATEGORIES`, `STORAGE_KEY` |
| Module state | camelCase noun | `analyticsState`, `transactionFilters`, `calendarMonth` |
| Registry | lower-case plural | `screens`, `actions`, `fieldHandlers` |
| File | kebab-case, named for what it does | `fixed-deposits.js`, `loan-schedule-and-prepay.js` |

Functions inside one feature share a prefix so a search finds them together: `home…`, `analytics…`, `import…`, `calendar…`, `netWorth…`, `budget…`. Three short prefixes remain because they are standard in Indian personal finance and appear in many names: `tx` (transaction), `mf` (mutual fund), `fd` (fixed deposit), plus the acronyms `ppf`, `epf`, `sip`, `emi`, `nav`, `xirr` and `cagr`.

Values you will meet everywhere:

| Name | Meaning |
|---|---|
| `appState` | The one state object holding all user data (CLAUDE.md §3). |
| `screens`, `actions`, `fieldHandlers` | Registries: screens, click/tap actions, input and change handlers. |
| `formatMoney(n)` / `formatMoneyShort(n)` | Rupees in full (₹1,25,000) / short (₹1.25 L). Respect "hide balances". |
| `formatPercent(n)` / `formatPercentSigned(n)` | Percentages. |
| `escapeHtml(s)` | HTML-escape any user text before putting it in a template. |
| `iconSvg(name)` | Inline icon. `categoryChip(cat)`, `actionChip(icon, colour)`, `dataChip(icon, colour)` wrap icons in tinted chips. |
| `listItem({...})`, `transactionRow(t)` | List row, transaction row. |
| `sheet({...})`, `confirmDialog(...)`, `toast(...)` | The one modal, the confirm dialog, the snackbar with undo. |
| `navigate(screen, params)`, `rerender()` | Open a screen; re-render the current one. |
| `TODAY_KEY`, `CURRENT_MONTH_KEY`, `TODAY` | Today as `'YYYY-MM-DD'`, this month as `'YYYY-MM'`, today as a Date. |
| `monthlyAggregates()` | Cached monthly totals (income, expense, savings by month and category). |
| `netWorth()` | Net worth now (or at a past date). |

## Where do I change...?

| I want to... | Edit |
|---|---|
| change how a number is calculated | the matching file in `js/domain/` (never in a screen) |
| change what a screen shows | `js/screens/<feature>/`; HTML is built from small fragments, read the `body` of the screen |
| change a Home card | `js/screens/home/sections/` (one file per group of cards); the order and the controls are in `home.js` and `home-controls.js` |
| change an Analytics view | `js/screens/analytics/`: `month-view.js`, `year-view.js`, `lifetime-view.js`, `range-view.js` |
| add or reword a Finora AI answer | write an `aiXxx(ctx)` function and add a `[matches, answer]` pair to `AI_INTENTS` in `screens/ai/finora-ai.js` (first match wins, so specific ones go above general ones) |
| add an insight on Home | write an `insightXxx()` function returning an array of insights and add it to the list in `insights()` in `screens/home/insights.js` |
| add a kind of upcoming event (bill, reminder...) | write an `upcomingXxxEvents(k, within)` function and add it to the list in `upcoming()` in `domain/upcoming.js` |
| add an export report | write a `reportXxx()` function and add it to `REPORT_BUILDERS` and `REPORTS` in `screens/reports/reports.js` |
| change the add / edit transaction form | `screens/transactions/`: layout in `form.js` (one `tx…Group` function per block), live behaviour in `form-wiring.js`, saving in `form-submit.js` |
| change statement import | `screens/import/`: file reading in `import-file-loading.js` and `csv-parser.js`, PDFs in the `pdf-*.js` files, steps in `import-wizard.js`, buttons in `import-actions.js` |
| add a category | `data/categories.js` (see CLAUDE.md "Categories"); run `node tests/suites/categories.js` |
| add a saved setting | read it with a default (`appState.set.x ?? default`) and add a migration step if old data needs it |
| change saved data shape | add a guarded step at the top of `migrate()` in `core/migrations.js` |
| add a new screen | create `js/screens/<feature>/<file>.js` with `screens.name = ...`, list it in `manifest.json`, link it with `navAttrs('name')` |
| add a test | copy the top of a small suite in `tests/suites/` (for example `simplified-menu.js`) and list it in `tests/run-all.js` |

## Module map

Generated from the header comment of every module (`node tools/module-map.js`). Modules are listed in load order.

<!-- module-map:start -->

#### `js/core/`

| File | What it does |
|---|---|
| `icons.js` | **Icon library.** Inline Lucide icon paths keyed by name. Rendered by iconSvg() in ui/foundation.js. |
| `dates.js` | **Dates.** Today / current-month constants and pure helpers for days, months, financial years and relative labels. |
| `utils.js` | **Small utilities.** Seeded random numbers, hashing, sums, ids and lookups shared by every module. |
| `storage.js` | **State and persistence.** The global state object `appState`, localStorage as the primary store, IndexedDB as a safety copy, debounced saving. |
| `demo-mode.js` | **Demo mode.** Demo data exists only when the page URL is #demo. Also removes sample holdings that older versions seeded. |
| `audit.js` | **Audit trail.** Records every change to a record in appState.audit. |
| `error-log.js` | **Error log.** Catches errors nothing else handled, so a failing button is not silent. Each error is written to a short log kept only on this device (its own localStorage key, never part of a backup and never sent anywhere), and the owner gets a small notice that opens the log from Settings. |
| `snapshots.js` | **Automatic snapshots.** Finora keeps a few full copies of the saved data inside this phone's IndexedDB (next to the safety copy), so a bad change can be rolled back from Backup › Automatic snapshots: - "before an update": the data as it was just before the app last changed it on start-up (a data migration or a receipt-photo move); - one copy per day for the last five days the app was opened. Snapshots are made from the saved text before anything changes it. They never leave the phone, they are not demo data, and "Delete all data" erases them. |
| `format.js` | **Number formatting.** Indian digit grouping: ₹1,25,000 / ₹1.25 L / ₹1.2 Cr, percentages, and the hide-balances switch. |
| `migrations.js` | **Data migrations.** Runs on every load. Each step is guarded by a marker (appState.migN) so it runs once and never breaks saved data. Add new steps at the TOP of migrate(): once a saved state reaches schema 2 (appState.mig >= 2) the function returns early, after the late steps below. |

#### `js/data/`

| File | What it does |
|---|---|
| `colors.js` | **Saved colours.** Colours that are kept in saved data (your own categories, funds and cards) and how a saved colour is drawn. |
| `categories.js` | **Category system.** The 12 user-facing categories, engine tags, user-made categories and the helpers that map between them. |
| `reference.js` | **Reference lists.** Fine-grained category lists, payment methods, sample funds, subcategories, account types and gold types. |
| `tax.js` | **Tax rules.** Versioned income-tax rules (FY April–March) and slab calculators. Used by the capital gains page. |
| `loan-math.js` | **Loan maths.** EMI formula and amortisation schedule. |
| `demo-fixtures.js` | **Demo fixtures.** The fixed sample records behind the #demo data (accounts, cards, loans, FDs, SIPs, budgets, recurring payments, insurance, goals ...). generateDemoState() in demo-generator.js adds the transactions. Sample data only: nothing here is shown to the owner. |
| `demo-generator.js` | **Demo data generator.** Deterministic sample data, only reachable from the #demo URL (see core/demo-mode.js). generateDemoState() builds the base state from demo-fixtures.js, runs the monthly steps (demo-months.js), then adds one-off transactions, card bill payments and the closing balances. Everything draws from one seeded random generator (ctx.R), so the steps must run in this order to give the same data every time. |
| `demo-months.js` | **Demo data: monthly steps.** One function per kind of transaction generated for every demo month: payslip and rent, everyday spending, bills, discretionary spending, transfers, insurance and investments, interest. Called by addDemoMonth() in the order set in demo-generator.js. |
| `demo-inbox.js` | **Demo data: SMS inbox and audit log.** Sample bank SMS messages for the inbox and a short audit trail. Only used by the #demo data. |

#### `js/domain/`

| File | What it does |
|---|---|
| `accounts.js` | **Account and card balances.** Bank balance = opening balance + transactions. Card dues and statements from the billing day. |
| `mutual-funds.js` | **Mutual funds.** NAV history, unit holdings, XIRR and portfolio totals. NAVs are whatever the owner types in. |
| `gold.js` | **Gold.** Gold holdings valued at the owner-entered rate. |
| `fixed-deposits.js` | **Fixed deposits.** FD value on any date, maturity and totals. |
| `provident-funds.js` | **PPF and EPF.** Balances grown at the entered rate, with an optional manual override. |
| `loans.js` | **Loans.** Outstanding balance comes only from recorded EMI and prepayment transactions. |
| `salary.js` | **Salary.** Net and gross pay from a payslip. |
| `net-worth.js` | **Net worth.** Assets minus liabilities, now or at any past date. |
| `aggregates.js` | **Monthly aggregates.** Cached per-month income/expense totals, net-worth history, period filters. |
| `savings.js` | **Savings views.** Actual savings, investment savings, debt reduction and the capped "saved" figure. |
| `budget.js` | **Budget period and safe to spend.** Budget period boundaries, last salary, safe-to-spend and budget thresholds (75/90/100%). |
| `upcoming.js` | **Upcoming events.** Bills, SIPs, EMIs, card dues, insurance, FD maturity, salary and custom reminders between two dates. |
| `health.js` | **Financial health score.** Seven weighted, explained components. |
| `goals.js` | **Goals.** Goal progress and projected completion. |
| `categorise.js` | **Auto-categorisation.** Keyword rules and learned corrections that suggest a category for a merchant. |
| `sms-parser.js` | **SMS parser.** Turns a pasted bank SMS into a draft transaction. |
| `validation.js` | **Validation.** Shared by forms, import and restore: amounts, dates, transaction shape. |
| `duplicates.js` | **Duplicate detection.** One detector for manual entries and imports: exact, likely and possible duplicates. |
| `transactions.js` | **Transactions.** Sorting, merchant normalisation and the fingerprint used for idempotent imports. |
| `tax-rules.js` | **Tax rules loading.** Revives user-edited tax rules and applies them. |

#### `js/ui/`

| File | What it does |
|---|---|
| `foundation.js` | **UI foundation.** HTML escaping, icon helper, screen / action / input registries, tab stacks and navigation links. |
| `icon-chips.js` | **Icon chips.** Soft-tint icon chips: category, data-identity and navigation variants. |
| `lists.js` | **List rows.** Generic list row and the transaction row. |
| `components.js` | **Small components.** Toggle, segmented control, progress bars, notes, empty states and the account picker options. |
| `charts.js` | **Charts.** SVG bar, line, donut, ring and horizontal bar charts with tooltips. |
| `router.js` | **Router.** Five tab stacks, push / pop / re-render, and screen transitions. |
| `overlays.js` | **Sheets, dialogs and toasts.** The only modal is sheet(). Also confirm dialogs, toasts with undo and inline form errors. |
| `number-fields.js` | **Number-field guard.** Blocks minus, exponent and more than two decimals in amount fields. |
| `files.js` | **Files and CSV.** Save / share files, lazy-load SheetJS, show text when downloads are unavailable, CSV helpers. |
| `shell.js` | **App shell.** Navigation items, layout mode (phone / framed / sidebar), theme and screen fitting. |
| `keyboard.js` | **On-screen keyboard.** The ONLY place that handles the iOS keyboard: sizes the shell to the visual viewport. |
| `native-feel.js` | **Native feel.** Haptics, press feedback, pull to refresh and edge-swipe back. |
| `quick-actions.js` | **Quick actions on the Create button.** Press and hold the + button for a small menu with the four things added most often: an expense, income, a transfer, or a statement to import. A short tap still opens the Add transaction form. |
| `lock-screen.js` | **Lock screen.** Locks the app, shows the passcode screen and unlocks. |
| `biometrics.js` | **Face ID.** WebAuthn passkeys for unlocking in the Home Screen app. |
| `passcode.js` | **Passcode storage.** Salted passcode hash, failed-attempt counter and lockout that survives closing the app. |
| `passcode-screens.js` | **Passcode screens.** Keypad screen plus create, verify, change and forgot-passcode flows. |
| `auto-lock.js` | **Auto-lock.** Hides contents in the app switcher, locks after inactivity and refreshes after time away. |
| `backup-nudge.js` | **Backup reminder.** Reminds the owner to back up, because iOS gives no uninstall hook. |
| `onboarding.js` | **Onboarding.** The two welcome steps on a first launch: what Finora is, then an optional monthly budget. |
| `keypad.js` | **Amount keypad.** A number pad docked under the transaction sheet on touch screens: whole rupees, no system keyboard. It writes into the same amount field the form reads, so validation and previews work as before. |

#### `js/screens/home/`

| File | What it does |
|---|---|
| `home.js` | **Home screen.** Home state, the section registry and the page shell: header, quick actions, get-started and backup cards. Each dashboard section is built in sections/ and the controls are in home-controls.js. |
| `home-controls.js` | **Home controls and the safe-to-spend sheet.** Handlers for the period switch, hide-balances toggle and trend range, plus the sheet that explains how safe-to-spend is worked out. |
| `hero.js` | **Home hero.** The headline figure (spent, income, or income minus spending), the budget bar with today's pace marker, the month picker, one-tap quick add, the budget sheet and the one-time new-look note. |
| `insights.js` | **Home insights.** Short, factual insights shown on Home. |
| `saved-panel.js` | **Saved tile.** The Saved tile on Home, and the coloured bar segments it shares with the net worth card. |
| `customize.js` | **Customize Home.** Reorder and hide Home sections. |

#### `js/screens/home/sections/`

| File | What it does |
|---|---|
| `spending.js` | **Home sections: spending, income and top rows.** The month's spending card with its month switch, the income and saved tiles, and the biggest-spend rows. |
| `net-worth.js` | **Home sections: net worth and overview.** The net worth card (the figure, this month's change and the rows that add up to it) with the Overall progress row under it, and the overview with totals and rates. |
| `safe-to-spend.js` | **Home section: safe to spend.** The safe-to-spend card: what is left after upcoming bills, with the rows that explain it. |
| `glance-and-trends.js` | **Home sections: at a glance and trends.** Emergency fund and key tiles, income against expenses, and the savings trend charts. |
| `categories-and-goals.js` | **Home sections: categories, allocation and goals.** The spending-by-category donut, the asset allocation card and the goal progress rings. |
| `activity.js` | **Home sections: recent, upcoming, insights and health.** Recent transactions, upcoming bills and events, the insights list and the health score card. |

#### `js/screens/home/details/`

| File | What it does |
|---|---|
| `shared.js` | **Home detail sheets: shared helpers.** The month Home is showing, usual spending and the day-by-day bars used by the detail sheets. |
| `spending.js` | **Home detail sheet: spending.** Opens from the spending card: daily bars, categories and the biggest spends. |
| `income.js` | **Home detail sheet: income.** Opens from the income tile: what came in, what was spent and saved. |
| `saved.js` | **Home detail sheet: saved.** Opens from the saved tile: where the money went. |
| `progress.js` | **Home detail sheet: overall progress.** Opens from the row under the net worth card: actual savings, family savings and debt repaid. |
| `event.js` | **Home detail sheet: upcoming event.** Opens from an upcoming bill or event, with its action buttons, and the month picker. |

#### `js/screens/transactions/`

| File | What it does |
|---|---|
| `list.js` | **Transactions list.** List and timeline views with filters and pagination. |
| `bulk-edit.js` | **Bulk edit.** Select several transactions to recategorise, tag, change method or delete. |
| `filters.js` | **Search and filters.** Text search, type chips, active-filter chips, sort options and the Filters sheet. |
| `detail.js` | **Transaction detail.** One transaction: edit, duplicate, delete with undo, create a rule from it. |
| `form.js` | **Add and edit transaction form.** The form layout: one function per group of fields, the form body and the sheet that opens it. |
| `form-wiring.js` | **Transaction form behaviour.** Live behaviour of the open form: type switch, category picker, title suggestions, account and method rules, amount errors and preview, quick categories, date shortcuts, autofill from the last entry with the same title, "Save & add another", the keypad and what counts as a change. |
| `form-submit.js` | **Transaction form saving.** Reads and validates the form, checks for duplicates, saves a new or edited transaction and schedules repeats. |
| `receipt.js` | **Receipt photo.** Attach a downscaled receipt photo to a transaction. The photo is kept in IndexedDB under the key 'rc:<id>' and `transaction.receipt` holds that key, so photos never use up the small localStorage space the rest of Finora needs. Older versions stored the photo itself ('data:' URL) in the transaction: every reader accepts both, and moveReceiptsToStorage() moves the old ones across. Backups carry the photos inline (stateWithReceiptPhotos), so a backup file is self-contained. |

#### `js/screens/`

| File | What it does |
|---|---|
| `search.js` | **Global search.** Searches transactions, accounts, funds and screens. |

#### `js/screens/investments/`

| File | What it does |
|---|---|
| `overview.js` | **Investments overview.** Asset classes, allocation summary and the add-investment menu. |
| `mutual-funds.js` | **Mutual funds screen.** The Mutual funds screen: value card, allocation, fund list, SIPs and the statement-source note. |
| `nav-and-statements.js` | **Mutual funds: NAV updates and statement import.** Manual NAV entry and the consolidated-statement import sheet. |
| `fund-detail.js` | **Fund detail.** One fund: value, statistics, editable lots, SIP and purchase history. |
| `custom-funds.js` | **Custom funds.** Funds the owner adds by hand with units, invested amount and NAV. |
| `sips.js` | **SIPs.** Add, edit and delete systematic investment plans. |
| `gold.js` | **Gold.** Holdings and the owner-entered gold rate. |
| `fixed-deposits.js` | **Fixed deposits.** FD list, calculator and the form that records money leaving the bank. |
| `provident-funds.js` | **PPF and EPF.** Balances, deposits and manual balance override. |
| `stocks.js` | **Stocks and ETFs.** Holdings with manually entered prices. |
| `other-assets.js` | **Other assets and liabilities.** NPS, property and other manual items. |
| `capital-gains.js` | **Capital gains.** Realised gains from fund holdings using the tax rules. |
| `allocation.js` | **Diversification.** Allocation across asset classes. |

#### `js/screens/net-worth/`

| File | What it does |
|---|---|
| `net-worth.js` | **Net worth.** Assets, liabilities and history chart. |

#### `js/screens/accounts/`

| File | What it does |
|---|---|
| `account-detail.js` | **Account detail.** One account: balance, transactions, match-to-real-balance. |
| `accounts-list.js` | **Accounts.** List of bank and cash accounts with edit and delete. |

#### `js/screens/cards/`

| File | What it does |
|---|---|
| `cards.js` | **Credit cards.** Cards with dues, statements and card payment. |
| `card-form.js` | **Credit card form.** Add / edit a card. |

#### `js/screens/income/`

| File | What it does |
|---|---|
| `salary.js` | **Salary and income screen.** Salary history, payslip details, increments, annual table, recurring and other income, and salary credits found in transactions. |
| `income-forms.js` | **Income and payslip forms.** Forms and handlers to add recurring income, one-off income and payslips, and to edit or delete a payslip. |

#### `js/screens/loans/`

| File | What it does |
|---|---|
| `loans.js` | **Loans list.** The Loans screen: totals and one card per loan. |
| `loan-detail.js` | **Loan detail.** One loan: summary, overdue note, statistics, action buttons, interest split and balance chart. |
| `loan-schedule-and-prepay.js` | **Loan schedule and prepayment.** The prepayment calculator, the yearly repayment schedule and the months-paid sheet. |
| `loan-form.js` | **Loan form.** Add and edit a loan, including back-filling the EMIs already paid. |
| `payments.js` | **Loan payments.** Record EMIs, charges and prepayments as transactions. |

#### `js/screens/budgets/`

| File | What it does |
|---|---|
| `budgets.js` | **Budgets.** Per-category budgets, suggestions and alerts. |

#### `js/screens/goals/`

| File | What it does |
|---|---|
| `goals.js` | **Goals.** Savings goals linked to funds or accounts. |

#### `js/screens/calendar/`

| File | What it does |
|---|---|
| `calendar.js` | **Calendar.** Month view of bills, EMIs, SIPs and reminders. |

#### `js/screens/recurring/`

| File | What it does |
|---|---|
| `recurring.js` | **Recurring and subscriptions.** Detect, add and pay recurring items. |

#### `js/screens/insurance/`

| File | What it does |
|---|---|
| `insurance.js` | **Insurance.** Policies and premium reminders. |

#### `js/screens/family/`

| File | What it does |
|---|---|
| `money-given.js` | **Money given.** Money given to family: out of spending, counted in net worth. |

#### `js/screens/reminders/`

| File | What it does |
|---|---|
| `reminders.js` | **Reminders.** In-app reminders (a web app cannot alert while closed). |

#### `js/screens/analytics/`

| File | What it does |
|---|---|
| `summary.js` | **Analytics summary.** Totals, category donut, method split and category chips. |
| `analytics.js` | **Analytics screen.** The Analytics screen entry, its mode and range chips, and the pieces shared by every view: stat tiles, the savings split and the category sections. |
| `month-view.js` | **Analytics: month view.** One month: navigation, totals, growth against the previous month and the cumulative spending chart. |
| `year-view.js` | **Analytics: year view.** One financial year: totals, growth, income against expenses, savings and year-on-year comparison. |
| `lifetime-view.js` | **Analytics: lifetime view.** Everything since tracking began: totals, yearly table, net worth, money put in, investments and the spending trend. |
| `range-view.js` | **Analytics: custom range view.** A custom date range: the date picker card, totals and spending over time. |
| `analytics-actions.js` | **Analytics actions.** Handlers for switching mode, moving between months and years, opening a stat, filtering by category and setting a custom range. |

#### `js/screens/ai/`

| File | What it does |
|---|---|
| `snapshot.js` | **AI snapshot.** The facts about the owner’s money that Finora AI answers from. |
| `finora-ai.js` | **Finora AI answers.** Rule-based answers worked out on the phone. No external AI call, ever. |
| `chat.js` | **Finora AI chat.** Chat screen and message handling. |

#### `js/screens/health/`

| File | What it does |
|---|---|
| `health.js` | **Health score screen.** Explains each component of the health score. |

#### `js/screens/sms/`

| File | What it does |
|---|---|
| `inbox.js` | **SMS inbox.** Review and approve bank SMS pasted by the owner. |

#### `js/screens/import/`

| File | What it does |
|---|---|
| `csv-parser.js` | **CSV statement parser.** Parses CSV, guesses column mapping, dates and amounts. |
| `sample-statements.js` | **Import: sample statements.** Built-in sample bank, card and Paytm statements, offered only in demo mode so the import flow can be tried without real files. |
| `import-wizard.js` | **Import wizard screens.** The wizard state and one render function per step: select, preview, map columns, review, duplicates, confirm and summary. |
| `import-file-loading.js` | **Import: reading and loading files.** Reads the chosen CSV, Excel or PDF file into statement rows and loads them into the wizard. |
| `import-actions.js` | **Import: wizard actions.** Handlers for the wizard buttons: edit or delete a row, change the mapping, move between steps, review duplicates and finish the import. |
| `pdf-text.js` | **PDF statements: reading text.** Loads the bundled pdf.js lazily, turns pages into text lines and parses dates and amounts. Works for text PDFs, not scans. |
| `pdf-paytm.js` | **PDF statements: Paytm.** Reads Paytm wallet statements into transaction rows. |
| `pdf-bank.js` | **PDF statements: bank and card.** Reads bank and credit-card statements into rows and checks the result against the opening and closing balance. |
| `pdf-statements.js` | **PDF statements: entry point.** Chooses the right reader for a PDF, asks for a password when needed, refuses unsupported documents honestly and hands the rows to the import wizard. |

#### `js/screens/reconcile/`

| File | What it does |
|---|---|
| `reconcile.js` | **Reconciliation.** Match statement rows to existing transactions (demo only). |

#### `js/screens/rules/`

| File | What it does |
|---|---|
| `rules.js` | **Rules and automation.** If merchant contains X then categorise as Y. |
| `detections.js` | **Detections.** Recurring items, subscriptions and anomalies found in the data. |

#### `js/screens/profile/`

| File | What it does |
|---|---|
| `profile.js` | **Profile menu.** The simplified More / Profile menu. |

#### `js/screens/reports/`

| File | What it does |
|---|---|
| `reports.js` | **Reports and export.** CSV, Excel and JSON exports. |

#### `js/screens/backup/`

| File | What it does |
|---|---|
| `crypto.js` | **Backup encryption.** AES-256-GCM with a PBKDF2-derived key. |
| `backup.js` | **Backup screen.** Export an encrypted or plain backup, choose a file to restore. |
| `restore.js` | **Restore and merge.** Replace (with undo) or merge a backup; corrupt files are rejected untouched. |
| `snapshots-view.js` | **Automatic snapshots screen.** Backup › Automatic snapshots: the copies kept by core/snapshots.js, each with a Restore button. Restoring replaces the current data and keeps a copy of it, so it can be undone like a backup restore. |

#### `js/screens/audit/`

| File | What it does |
|---|---|
| `audit-log.js` | **Audit log.** Chronological list of changes. |

#### `js/screens/settings/`

| File | What it does |
|---|---|
| `categories.js` | **My categories.** Create, rename and delete user-made categories. |
| `settings.js` | **Settings.** Theme, layout, passcode, Face ID, budget day and other switches. |
| `error-log-view.js` | **Error log screen.** The sheet behind Settings › Error log (and behind the "Something didn’t work" notice): the errors recorded by core/error-log.js, newest first, with a button to clear them. |
| `privacy.js` | **Privacy.** What is stored where, in plain words. |
| `delete-data.js` | **Delete all data.** Empty state and the wipe flow (also clears the IndexedDB copy). |

#### `js/screens/update/`

| File | What it does |
|---|---|
| `update-finances.js` | **Update finances.** One hub for adding data: manual entry, import, SMS, PDF. |

#### `js/`

| File | What it does |
|---|---|
| `test-hooks.js` | **Test hooks.** window.FIN is the only thing the app puts on window. The automated tests in tests/ drive the real UI through it. It exposes no new behaviour: only references to existing functions. |
| `main.js` | **Entry point.** initApp() runs once when the page loads. Each step below is a small named function, in the order they must run. |

<!-- module-map:end -->
