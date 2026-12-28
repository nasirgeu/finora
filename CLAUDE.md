# CLAUDE.md — Finora developer guide

Read this before changing anything. It explains what Finora is, how the code is organised, the rules to keep, and how to build, test and publish.

---

## 1. What Finora is

- **What it does:** a **private personal finance app** for one person in India: salary, expenses, bank accounts, credit cards, mutual funds and SIPs (Groww), stocks and ETFs, gold, FDs, PPF, EPF, NPS, loans, budgets, goals, net worth, analytics, tax and planning.
- **How it runs:** an **installable web app (PWA)** hosted on GitHub Pages at **https://nasirgeu.github.io/finora/** (repo `nasirgeu/finora`, branch `main`, served from the root). The owner installs it on iPhone via Safari → Share → Add to Home Screen with "Open as Web App" on.
- **Where data lives:** **local-first.** All user data is stored only on the device: `localStorage` key `finora.v1` is the primary store, and every save is also mirrored to IndexedDB (`finora` › `kv` › `state`) as a safety copy. If localStorage is found empty, `initApp()` restores from IndexedDB; wipe paths (`forgotPin`) must call `idbDel()` too. The same IndexedDB `kv` store also holds the undo copy of a restore (`prev`), the automatic snapshots (`snap:before-update`, `snap:before-photos`, `snap:day-YYYY-MM-DD`; `core/snapshots.js`, listed under Backup) and receipt photos (`rc:<id>`); "Delete all data" and `forgotPin` erase all of them. Receipt photos are not kept in `appState` (they would use up localStorage), and backup files carry them inline (`stateWithReceiptPhotos()`). Unhandled errors go to a short log kept only on the device (`core/error-log.js`, Settings › Error log); it is not part of `appState` or backups. Finora also asks the browser for persistent storage. There is no backend, no analytics, no accounts, no ads. The one outside download is the optional price list (§3, Automatic prices), which sends nothing. **Never add network calls that send user data anywhere.**
- **Design:** iOS look, with an iPhone frame on desktop by default, an optional sidebar layout, and full-screen with bottom tabs on phones. Light and dark mode.
- **Money format:** rupees, Indian grouping (₹1,25,000, ₹1.25 L, ₹1.2 Cr). Amounts are stored as **integer rupees**.
- **Long-term plan:** a native SwiftUI iPhone app. This web app is the working reference for it.

---

## 2. Repository layout

```
index.html              BUILT app (single file, everything inlined). GitHub Pages serves this. Do not hand-edit.
sw.js                   Service worker: offline cache. The build bumps its cache name.
manifest.webmanifest    PWA name, icons, standalone display.
icon-192.png, icon-512.png, apple-touch-icon.png
.nojekyll               Serve files as they are on GitHub Pages.
vendor/                 Third-party libraries, loaded lazily and cached by sw.js:
                          xlsx.mini.min.js (SheetJS, Apache-2.0): Excel import / export.
                          pdf.min.js, pdf.worker.min.js (pdf.js 3.11.174, Apache-2.0, see pdfjs-LICENSE.txt): PDF statements.
splash/                 iOS launch images (node tools/make-splash.js draws them and the three app icons).
swift/                  FinoraColors.swift: the same colours for the planned SwiftUI app (not part of the web build).
docs/                   design-spec.md: launch, colour, type, screen, chart, motion and haptic specification.
src/                    SOURCE. Edit here. See src/README.md for naming rules and the module map.
  index.html              Page shell with {{placeholders}} for the generated style/script blocks.
  manifest.json           Ordered lists of stylesheets and scripts for the build.
  styles/                 CSS split by component / screen (base, layout, components, screens, platform).
  js/core, data, domain   State and persistence, reference data, the calculation engine.
  js/ui                   UI toolkit: components, charts, router, sheets, keyboard, lock screen, shell.
  js/screens/<feature>    One folder per feature (home, transactions, investments, loans, backup ...).
                          Big features are split into one file per view (home/sections, analytics/*-view.js).
  js/inline               Launch-screen timer and PWA registration (separate <script> tags).
  js/test-hooks.js        window.FIN for the tests.   js/main.js   initApp().
tools/                  Build and asset tools:
                          build.js (src/ → index.html, bumps the sw cache), make-splash.js,
                          module-map.js (regenerates the module map in src/README.md),
                          nav-data.js (builds the daily price files from AMFI).
.github/workflows/      nav-data.yml: runs tools/nav-data.js twice a day (see Automatic prices in §3).
tests/                  Browser test suites (Playwright):
                          run-all.js runs every suite; suites/<name>.js are the suites (see §6).
package.json            npm scripts only (build, test, format). Nothing is installed in the repo.
.prettierrc.json, .editorconfig, .gitattributes   Formatting and line-ending rules.
README.md               Product overview.
CLAUDE.md               This file.
```

### Build

```bash
node tools/build.js           # or: npm run build   (then commit index.html, sw.js and src/)
node tools/build.js --check   # exit 1 if index.html is out of date
node tools/module-map.js      # or: npm run docs   (refresh the module map in src/README.md after adding or renaming a file)
```

The build needs only Node (no Python). `src/manifest.json` lists every stylesheet and script in load order. `build.js` fills the placeholders in `src/index.html`: the app scripts are wrapped in one `(() => { ... })();` inside a single `<script>`, so modules share top-level names but nothing leaks onto `window`. Nothing is minified.

To add a file: create it under `src/js/...` (or `src/styles/...`), add its path to `src/manifest.json`, then build. A module may use a *value* from another module at load time only if that module is listed above it; calling functions at run time works in any order.

Formatting: `npm run format` (Prettier, config in `.prettierrc.json`: indent with tabs (one tab = 4 columns), single quotes, semicolons, trailing commas, `arrowParens: always`, 100 columns; `src/index.html` is formatted by hand because Prettier cannot read its `{{placeholders}}`). CSS properties inside a rule follow the order in `src/README.md`, "Code style". One statement per line; keep functions small and named for what they do. Screens and sheets are built from small named render functions (one per card, section or row) rather than one giant template string; whitespace inside HTML strings reaches the DOM, so keep it exactly as it was when you split one (see `src/README.md`, "Conventions for new code"). Naming rules (no one-letter globals, kebab-case files, feature prefixes) are in `src/README.md`, "Naming".

### Publish

```bash
node tools/build.js
git add -A && git commit -m "<what changed>" && git push origin main
gh api repos/nasirgeu/finora/pages/builds/latest --jq .status   # wait for "built"
```

On the iPhone, the owner opens Finora while online, closes it, and opens it again to get the update. User data is kept.

---

## 3. Architecture

There's no framework and no bundler: plain JavaScript functions, HTML strings and one shared state object.

### State (`appState`)

One global object, saved with `saveState()` (debounced 250 ms, flushed on `pagehide` and `visibilitychange`). **Every module reads and writes `appState`; there are no separate data stores.**

| Key | Meaning |
|---|---|
| `appState.v` | Schema version (1). |
| `appState.mig`, `appState.mig3` | Migration markers (see §5). |
| `appState.start` | First month tracked, `'YYYY-MM'`. |
| `appState.txns[]` | **All money movement**: `{id,date:'YYYY-MM-DD',time:'HH:MM',amt(int ₹),type:'expense'|'income'|'transfer',cat,sub,mer(merchant/title),method,acct,to,note,tags[],ref(UPI/bank ref),src:'demo'|'manual'|'sms'|'import'|'voice'|'receipt'|'recurring',fp(fingerprint),loan,rec,recId,sal,nav(NAV paid; only on a purchase into a hand-added fund, so its units stay fixed),receipt('rc:<id>' = key of the photo in IndexedDB; older data: the photo as a data URL)}` |
| `appState.accounts[]` | `{id,name,kind:'Bank'|'Cash',type,provider,sub,last,open}`. Balance = `open` + transactions. |
| `appState.cards[]` | `{id,name,bank,last,limit,bill(day),due(day),fee,waive,rate,benefits,color,open}` |
| `appState.sal[]` | Payslips `{id,m:'YYYY-MM',basic,hra,special,other,pf,tds,pt,od,ctc}`. One per month (enforced). |
| `appState.sips[]` | `{id,fund,amt,day,freq,start,acct,on,auto(absent = yes),upTo}`. At launch `recordDueSips()` (`domain/sip-auto.js`) records each instalment due after `upTo` as a transfer marked `sip:<id>`, unless a matching one exists; `upTo` then moves to today, so deleted entries stay deleted and nothing before the SIP (or this feature) is added. A statement debit repeating such an entry (same account and amount, within 3 days) is flagged in the import review and left unticked. |
| `appState.mf` | `{nav:{fundId:number},navAt,navDate,lastCas,amfi:{fundId:{code,name}},navDates:{fundId:date}}` (`amfi` = linked to AMFI’s daily NAV; `navDates` = the date of each NAV, typed or downloaded) |
| `appState.liveCheckedAt`, `appState.liveDate` | When prices were last downloaded, and the newest NAV date seen then (older than 5 days shows a warning) |
| `appState.gold[]`, `appState.goldRate` | Holdings `{type,karat,g,price,date,note}`; rate `{k24,at,src}`, plus `{amfi,nav,ratio,calibrate}` when it follows a gold ETF |
| `appState.fds[]` | `{bank,P,rate,start,months,comp,type,acct,remind}` |
| `appState.ppf`, `appState.epf` | Opening balances, rate, and an optional `manual:{bal,d}` override |
| `appState.stocks[]` | `{type:'Stock'|'ETF',name,qty,avg,price,date,amfi:{code,name},priceOn}` (`amfi` only on a linked ETF), plus `appState.stockAt` |
| `appState.otherAssets[]`, `appState.otherLiabs[]` | Manual items (NPS, property, other debts) |
| `appState.loans[]` | `{id,name,lender,type,P,rate,n,emi,first,disb,acct}` |
| `appState.budgets[]` | `{cat,limit,cf(rollover)}` |
| `appState.goals[]` | `{name,ic,target,date,link:''|'mf'|'acct:<id>',monthly,contribs[]}` |
| `appState.recurring[]` | `{name,cat,sub,amt,day,method,acct,freq,type,startM,key}` |
| `appState.reminders[]` | `{name,date,repeat:'Once'|'Monthly'|'Yearly',amt,on}` |
| `appState.insurance[]`, `appState.rules[]`, `appState.inbox[]` (from the removed SMS screen; kept, not shown), `appState.files[]` (import history), `appState.audit[]` | |
| `appState.set` | Settings: `theme`, `fmt`, `fyStart`, `budDay`, `lock`, `auto`, `hide`, `saveRate`, `notif{}`, `dash{order,off}`, `salaryDay` (day the salary reminder shows: absent = follow your last salary credits, `0` = off), `ppfRem` (`false` = PPF deadline reminder off), `pin`, `view:'phone'|'auto'`, `bio` (passkey credential id), `onboarded`, `seenLook` (the one-time new-look banner was dismissed), `haptics` (`false` = off) |
| `appState.taxRules` | User-edited tax rules (`null` means built-in) |
| `appState.lastBackup`, `appState.lastBackupTs`, `appState.changedAt`, `appState.snoozeBk` | Backup reminder |
| `appState.empty` | `true` after "Delete all data" (no demo seeding) |

The stored keys keep their short names (`txns`, `acct`, `mer`, `sal` ...) because they are saved on the owner's phone; never rename one without a migration (§5).

### Golden rule: transactions drive everything

- **Accounts:** a bank balance is `accountBalance(id)`, the opening balance plus every transaction where `acct` or `to` is that account.
- **Cards:** card dues are `cardOutstanding(id)`. Statements use `cardInfo(card)` with the billing day.
- **Investments:** money into an investment is a `transfer` with `to` set to `mf:<fund>`, `ppf`, `fd:<id>` or `gold:<id>`. The bank goes down and the holding is counted once in net worth.
- **Loans:** the outstanding balance comes **only** from recorded EMI transactions (`loan:<id>`, cat `EMI`) and prepayments (`type:'transfer'`, cat `Loan prepayment`). See `loanInfo()`.
- **Spending** = `type:'expense'` only. Transfers, card payments, investments and prepayments are **not** spending.
- **Never double count.** Don't add an asset that's already derived from transactions.
- **Saved** (a month or a range) = income − spending. Under it: Debt is every loan payment in full (EMI with interest, and prepayments), Put aside is everything invested from the owner's own money, and the rest is In bank; when the rest is negative it is shown as "From old savings" (`splitSaved`). This is the owner's rule. Overall progress counts loan principal only.

### Calculation engine (`src/js/domain/`, plus `src/js/core/storage.js`, `format.js`, `migrations.js`)

`accountBalance`, `cardOutstanding`, `cardInfo`, `buildNav`/`navAt`/`fundHoldings`/`mutualFundSummary`/`xirr`, `goldSummary`, `fdValue`/`fdSummary`/`fdMaturity`, `calculatePpf`/`ppfBalance`, `calculateEpf`/`epfBalance`, `loanPays`/`loanInfo`, `netWorth(at)` (net worth now or at a past date, composed from one helper per asset class), `monthlyAggregates()` (cached monthly totals; cache cleared by `saveState()`), `netWorthHistory()`, `transactionsBetween`, `summariseTransactions`, `budgetPeriod()`, `upcoming(from,to)` (bills, SIPs, EMIs, card dues, insurance, FD maturity, reminders, salary, PPF deadline; one `upcoming…Events` function per kind), `safeToSpend()`, `budgetInfo` (thresholds 75/90/100), `goalInfo`, `recordDueSips`/`sipEntryFor`, `suggestCategory`/`autoSubcategory`/`KEYWORD_CATEGORIES` (categorisation), `migrate`, `fingerprintOf`.

Keep calculations here, separate from the UI.

### Automatic prices (`src/js/domain/live-prices.js`, `screens/investments/auto-prices.js`)

- **Source:** AMFI’s NAV files (every Indian mutual fund and ETF). AMFI sends no CORS header, so `.github/workflows/nav-data.yml` runs `tools/nav-data.js` twice a day and force-pushes `navs.json` (latest) and `days/<date>.json` (last 45 days) to the orphan branch `nav-data`; the app reads them from `raw.githubusercontent.com`. GitHub Pages and `main` are not touched. GitHub pauses scheduled jobs in a public repo after 60 days without activity: re-enable it on the Actions tab.
- **Privacy:** the app downloads the whole list and sends nothing, and only once something is linked (Automatic updates on the Mutual funds, Stocks and Gold screens).
- **Rules:** a typed price stays until a NAV with a **later** date arrives (`setTypedNav`, `priceOn`, `goldRate.at`). A SIP entry is recorded with `navEst` and takes the first NAV dated on or after it; changing its NAV by hand removes the mark. The gold rate is an **estimate**: `ratio` = typed 24K rate ÷ that day’s NAV of the linked gold ETF, then `k24 = nav × ratio`. Share prices have no source and stay typed. Saving downloaded prices does not count as a change for the backup reminder.

### Reference data (`src/js/core/dates.js`, `src/js/data/`)

Dates (`TODAY_KEY` = today `'YYYY-MM-DD'`, `CURRENT_MONTH_KEY` = `'YYYY-MM'`, `addMonths`, `addDays`, `dateInMonth`, `monthsBetween`, `daysBetween`, `financialYearOf`, `monthKeyOf`), `CATS` (icon and colour), `EXPENSE_CATEGORIES`, `INCOME_CATEGORIES`, `TRANSFER_CATEGORIES`, `SUBCATEGORIES`, `PAYMENT_METHODS`, `ACCOUNT_TYPES`, `FUND_DEFINITIONS` (**currently 3 fixed sample funds**), `GOLD_TYPES`, `TAX_RULES` (+ `taxNew`), `computeEmi`, `amortisationSchedule`, and `generateDemoState()` (deterministic demo data, seeded RNG; fixed records in `demo-fixtures.js`, the generator in `demo-generator.js`, one function per kind of monthly transaction in `demo-months.js`, the audit log in `demo-audit.js`).

### UI framework (`src/js/ui/`)

- **Screens:** `screens.<name> = (params) => ({title, sub?, right?, body, large?, wide?, mount?(el)})`, where `body` is an HTML string.
- **Navigation:** five tab stacks (`home`, `txns`, `inv`, `an`, `more`). `navigate(screen,params)`, `goBack()`, `goToTab(tab,screen,params)`, `rerender()` (re-render the current screen, keeping scroll).
- **Events:** delegation only. Use no inline `onclick`.
  - `data-act="name"` calls `actions.name(dataset, el, event)`.
  - `navAttrs(screen, params)` returns attributes for navigation links.
  - `data-in="name"` calls `fieldHandlers.name(el)` on input; `data-ch="name"` calls `fieldHandlers.name(el)` on change.
- **Home extras and gestures:** `screens/home/quick-add.js` draws the quick-add pills (top 3 expenses of the last 90 days; a tap opens the form filled in) and the one-time new-look note. Transaction rows swipe left for Edit / Delete (past 200 px deletes with undo) and right to duplicate (`ui/native-feel.js`). The transaction sheet uses the system keyboard, and on touch screens focuses nothing by itself; Save sits in a bar at its bottom (`txWireSaveBar`), and time, one-time, repeats, tags and note are folded under More details. The Home spending card stays simple (usual-month bar, days, transaction count): budgets live on the Budgets screen.
- **Components:** `listItem({icon,t1,t2,rt,rt2,go,p,act,ds,chev})`, `transactionRow(t)`, `categoryChip(cat)`, `actionChip(icon,color)`, `iconSvg(name)` (inline Lucide icons from `src/js/core/icons.js`; regenerate `icons.js` if you need a new icon), `segmentedControl(act,opts,cur)`, `toggleSwitch(act,on,ds)`, `progressBar(pct)`, `stackBar(items)`, `noteBox(html,icon)`, `emptyView(icon,title,sub)`.
- **Charts** (SVG, with tooltips through `data-tip`): `barChart`, `lineChart`, `donutChart`, `progressRing`, `horizontalBars`.
- **Overlays:** `sheet({title,body,ok,onOk(sb),mount,full})` (return `false` from `onOk` to keep it open), `closeSheet()`, `dismissSheet(overlay)` (backing out: asks "Discard changes?" when `overlay.dirty()` is true; Cancel, backdrop, drag and Esc all use it), `await confirmDialog(title,msg,ok,danger)`, `toast(message, action?, icon?, label?)` (an Undo toast reacts only to its button; any other label, such as the "Update now" offer, makes the whole toast tappable and keeps it up for 30 s), `showFormError(sb,msg)` (inline form error), `fieldValue(sb,'#id')`.
- **Formatting:** always use `formatMoney(n)` (₹ full) or `formatMoneyShort(n)` (₹ L/Cr short). They respect "hide balances". Use `formatPercent(n)` and `formatPercentSigned(n)` for percentages, and `escapeHtml()` for every user string placed into HTML.
- **Files:** `saveFile(name,data,mime)` (downloads, or the iOS share sheet in the PWA), `loadXlsx()`, `toCsv()`.
- **Layout:** `setLayout()` sets the body class `full` (any phone in either orientation, or a window under 760 px), `framed` (iPhone frame on desktop, the default) or `desk` (sidebar). The sidebar items are in `SIDEBAR_ITEMS`. **Top and bottom of the screen:** every header takes its top gap from the token `--nb-top` (`tokens.css`: 52 px for the fake status bar of the desktop frame; `frame.css`: on a real phone `max(8px, --sat − 6px)`, so 8 px in Safari where the browser's own bar is outside the page, 53 px on an iPhone 15 Home Screen app). The Home Screen status bar is `default` (an opaque bar above the page; `src/index.html`): with `black-translucent` iOS drew the app under the bar with a blurred fade over the title and left the window 59 pt short of the bottom. With the opaque bar the top inset is 0, so headers get the 8 px gap, and `fitScreen()` does not call a window short when the top inset is 0 and the bottom inset is non-zero (the window then reaches the bottom edge, so the tab bar keeps its home-indicator padding). iOS reads this tag only when the app is added to the Home Screen. Never hard-code a status-bar height in a header. The tab bar row is `--tab-h` (56 px, `:root` in `tokens.css`) plus `env(safe-area-inset-bottom)`; `--tbh` (bar height seen by docked bars) is built from it. `fitInsets()` / `fitScreen()` run at launch, again after 0.3 s / 1.2 s / 3 s, on resume and on resize, because iOS can report a short window or a zero inset in the first moments. Settings › Screen check prints window, screen, top and bottom inset and whether the window is short. **Status bar colour:** with the opaque bar iOS takes its colour from the `theme-color` tags when the page loads, so the tags in `src/index.html` hold the real colours (`#F2F2F7` light phone, `#0B1220` dark phone), and `js/inline/theme-color.js` (an inline script right after them) applies the app's Light / Dark choice (saved by `applyTheme()` under the key `finora.theme`, or read from the saved settings on the first launch) to the tags and to `html[data-theme]` before first paint, and the base page colour in `boot.css` is light/dark by that scheme, never a fixed navy (the navy launch screen `#boot` covers the window by itself); `syncThemeColor()` keeps the bar right when the choice changes (or the phone switches while the theme is System): it **replaces** the tags with one new tag, because iOS ignores a change to the `content` of a tag it already has, and the bar then keeps its old colour until the app is reopened. The launch screen is on the canvas colour (`var(--bg)`), so the status bar above it never clashes: the app mark dead centre, where the iOS launch images draw it (light and dark sets, `tools/make-splash.js`), with pulsing rings, a shine, and the name and tagline rising under it. `dismissLaunchScreen()` keeps it about 1.5 s (`LAUNCH_SCREEN_MIN_MS`; skipped under automation), then fades it out while `playEntrance()` adds `.entering` for the one-time settle (`styles/platform/motion.css`). The automatic Face ID prompt waits for it (`launchTimeLeft()`). Coming back after a minute or more redraws the screen, or reloads when the date changed (`refreshAfterAway()` in `ui/auto-lock.js`). iOS 26 also colours the bar from a position:fixed element at the top of the page, so the launch screen `#boot` is `position:absolute`, not fixed; keep any new full-width fixed element at the top in the app's own colour. Never set the tags or the page colour to a launch-only colour: iOS can keep what it saw at load.
- **List polish:** day headers in the transactions list are sticky (`.sh.day`, blurred bar); Home greets by first name when one is set in Settings; settings rows (`.li.st`) show their explanation in full and `settingRow()` hides the desktop-only layout choice on phones.
- **Readability and quick add:** a row title (`.li .t1`) wraps to two lines instead of ending in "…"; no text is below 10 px (chart labels 11 px, tab labels 10 px); `--sub` is dark enough for 4.5:1 on the page colour in light mode. Press and hold the Create (+) button (about 0.45 s, `js/ui/quick-actions.js`) for the Quick add menu: Expense, Income, Transfer (each opens the Add transaction form on that type) and Import a statement; a short tap still opens the form, and the click that ends a hold is swallowed only near where the finger was lifted. `.phone` uses `overflow: clip` so the browser can never scroll the shell when a field is focused.
- **Lock:** `lockNow()`, Face ID through WebAuthn passkeys (`isBiometricAvailable`/`setUpBiometric`/`verifyBiometric`) in the Home Screen app, PIN fallback (`appState.set.pin`, default 1234), auto-lock.
- **Backups:** `backupNudge()` and `isBackupNeeded()`. iOS gives no uninstall hook, so Finora reminds the user to back up instead.

### Screens by folder (`src/js/screens/`)

- `home/`: dashboard (`screens.home`; the sections are keys in `appState.set.dash.order`, each built in `sections/`), `insights()`, detail sheets in `details/`, the Saved tile (`saved-panel.js`), customize Home. The `upcoming` section is **Due this week** (payments and reminders of the next seven days; drawn only when something is due; migration `mig11` switched it on once). The **net worth card** (`sections/net-worth.js`; a plain card like the others) shows the figure, this month's change and one tappable column per part (Bank & Cash, Investments, Other assets when any, and Loans and dues taken off) that add up to the figure; the **Overall progress** row under it opens `details/progress.js` (actual savings, family savings, debt reduction, tracking start month).
- `transactions/`: list, timeline and spending calendar (`calendar-view.js`: each day's expenses under its date, the tapped day listed below), filters (`filters.js`: Filters sheet works on a draft and shows "Show N"; date shortcuts, amount range, categories, methods, accounts (also the account a transfer goes to), tags; applied filters are removable chips; `blankTransactionFilters()` is the empty state, `txFilter(f = transactionFilters)` accepts a draft), bulk edit, `screens.txn` detail, add / edit form (`form.js` layout, `form-wiring.js` behaviour, `form-submit.js` saving; quick category chips, Today / Yesterday, titles used before offered with autofill from the last entry, amount shown in Indian grouping, "Save & add another"), receipt photo. `search.js`: global search.
- `investments/`: overview, mutual funds and fund detail, custom funds, SIPs, gold, FD (with calculator), PPF/EPF, stocks, other assets, capital gains, diversification.
- `net-worth/`, `accounts/`, `cards/`, `income/` (salary, income forms), `loans/` (list, detail, schedule and prepayment, form; `payments.js`: `payEmi`, `prepayRec`), `budgets/`, `goals/`, `calendar/`, `recurring/`, `insurance/`, `reminders/`, `family/` (money given).
- `analytics/`: month, year, lifetime, custom range (one `*-view.js` each) plus actions; category filters.
- (Finora AI, the health score, the SMS inbox and Reconcile were removed: none was in the Profile menu. The cash-flow forecast, retirement/FIRE and tax planner screens and the tax-rules editor were removed; `TAX_RULES` stays only for the capital-gains page.)
- `import/` (CSV wizard: file loading, `csv-parser.js` with `importParse`, wizard steps, actions; PDF statements in `pdf-text.js`, `pdf-paytm.js`, `pdf-bank.js`, `pdf-statements.js`; idempotent re-import), `rules/` (rules, detections). (Receipt scanning and voice entry were removed: a web app has no OCR or dictation. A receipt photo can still be attached to a transaction.)
- `profile/`, `reports/` (CSV, Excel, JSON), `backup/` (AES-256-GCM, PBKDF2; `restore.js`), `audit/`, `settings/` (settings, categories, privacy, delete all data), `update/` (Update finances hub).

---

### Categories (simple on the surface, exact underneath)

- Users see only **12 main categories**: Food & Dining, Shopping, Transport, Bills, Housing, Family & Personal, Health, Financial, Entertainment, Other (expense) plus **Income** and **Transfers** (`MAINCATS`, `mainCategoryOf()`, `mainCategoryOfTx(t)` in `src/js/data/categories.js`). No subcategory UI; the detail lives in the caption (`t.mer`, plus `t.cap` = original statement text on imports).
- `t.cat` stays an internal **engine tag** (Salary, EMI, Investment, Loan prepayment, Card payment, Refunds, Rent…) that calculations rely on. Never show it; always display `mainCategoryOfTx(t)`. New picks go through `catFromPick()`, which keeps the existing tag if it already belongs to the chosen main. Group, filter, budget and chart by `mainCategoryOf`/`mainCategoryOfTx`, never by `t.cat`.
- Budgets are per main category (`mergeBudgets` in migration mig6). Manual corrections are remembered in `appState.learn` and used first by `suggestCategory`. Run `node tests/suites/categories.js` after touching categories.

### Design system (one look everywhere)

- **Colours** live once, on `:root` in `src/styles/base/colors.css`, each as `light-dark(light, dark)`: surfaces (`--bg --card --card2 --fill --line --bar --track --press --scrim`), money meaning (`--income --expense --transfer --over`), eight colour-blind-checked category colours (`--cat-*`), text (`--ink --sub --mute`), primary accent blue (`--acc --accp --acc2`, `--on` on top of it), secondary accent teal for badges (`--sec --sec2`), states (`--pos --warn --neg --info`), data identity colours (`--c-blue`, `--c-orange` … `--c-slate`), the brand gradient `--grad` and the passcode screen set. **Never write a hex colour in a screen or stylesheet;** use a token. Text colours meet WCAG AA (4.5:1). Colours kept in saved data (own categories, custom funds, cards) stay hex values (`src/js/data/colors.js`) and are drawn through `paletteColor()`. `--bg` is also written out in `src/index.html`, `js/inline/theme-color.js` and `syncThemeColor()` for the status bar: change all four together. `swift/FinoraColors.swift` holds the same values for the native app; update it when a colour changes.
- **Sizes:** radii (`--r-card 16px`, `--r-ctl 12px`, `--r-sheet 24px`) and the phone frame are in `src/styles/base/tokens.css`.
- **Icon chips:** soft tint + coloured glyph. `actionChip(icon,colour)` = navigation/action chip (always the accent; only `var(--pos|neg|warn|info)` keep their meaning). `dataChip(icon,colour)` = data identity colour (asset class, fund, event kind). `categoryChip(cat)` = category colour. Large status badges stay solid.
- **Headers:** top-level screens use one row (title left, actions right); pushed screens use back button + large title.
- **Sheets:** `sheet()` is the only modal: 24px top corners, grab handle, centred title, fixed header, slide-down close. Switches (`toggleSwitch()`) use the accent.
- Green = positive money only, red = negative/destructive, amber = warning.

---

## 4. Rules to keep

1. **Privacy first.** No analytics, trackers, external APIs (only the price list above) or uploads of user data. External scripts only for things already used: SheetJS and pdf.js are bundled locally in `vendor/`, Google Fonts' Inter is fine. Finora must work offline.
2. **One source of truth.** New features read and write `appState` and use the engine. Don't duplicate data or calculations in screens.
3. **Money as integer rupees.** Round when storing. Use `formatMoney()` and `formatMoneyShort()` for display.
4. **Every button does something.** Validate forms with inline errors, confirm destructive actions with `confirmDialog()`, offer undo where practical, and call `logAudit()` for changes to records.
5. **Never invent numbers.** NAVs, ETF prices and the gold rate are what the owner types (Update NAVs / Update prices / Gold rate) or, where they turned it on, AMFI’s published NAV (the gold rate then being a labelled estimate from it), shown "as of" a date. Share prices are only typed. Anything random or sample-based (refresh buttons, sample funds, sample statements, sample receipt) exists **only in demo mode** (`isDemo()` = `!appState.empty`, i.e. `#demo` and the tests) and must never be visible to the owner. Reminders are in-app only (a web app can't alert while closed), so there are no notification switches except Budget alerts. Never claim a bank, Groww, Paytm or EPFO connection. Fund pickers use `visibleFunds()`: the owner's own funds (plus sample funds only in demo mode or if already used). **Demo mode exists only when the page URL is `#demo`** (`DEMO_URL` in `src/js/core/demo-mode.js`; `isDemo()` is `DEMO_URL` and not `appState.empty`). The installed app is never in demo mode, even for a restored backup, so sample tools, sample holdings and the "Demo data" label never appear for the owner. `cleanSeed()` (run once via `appState.migSeed`) removes untouched sample holdings that older versions seeded into restored backups. Do not add notification switches, auto-refresh buttons, or calls to external AI services.
6. **Indian context.** Use ₹ with lakh/crore. Tax is FY April–March, using `TAX_RULES`, which the user can edit; never hard-code slabs elsewhere.
7. **Handle empty data.** The app must work after "Delete all data" (`appState.empty`, no accounts except cash, no funds or loans). Guard against empty arrays and divide-by-zero.
8. **Escape user text** with `escapeHtml()`.
9. **Keep it fast.** About 2,600 transactions in demo data. Use `monthlyAggregates()` (cached) for monthly totals, and paginate lists.
10. **Keep the iOS look.** Use the existing CSS classes (`card`, `list`/`li`, `stat`, `btn`, `seg`, `chip`, `pill`, `sheet`), with light and dark mode through CSS variables. Design for a 390 px-wide phone first.
11. **The real iPhone comes first.** The owner uses Finora on an iPhone 15 (iOS 27) as a Home Screen app. Priority order: (1) the standalone Home Screen app, (2) its layout, safe areas, navigation and scrolling, (3) normal Safari, (4) desktop. If a rule helps the desktop frame or Safari but hurts the standalone app, drop or simplify it; do not add conditional layouts to make every platform look the same. A phone (screen under 500 px wide, either orientation) always gets the full-screen layout (`isPhone()` in `shell.js`).

---

## 5. Changing the data shape (migrations)

The owner's real data is in their phone's `localStorage`. **Never break existing saved data.**

- When you add a field, default it where it's read (`x.field ?? default`) or add a step in `migrate(appState)` in `src/js/core/migrations.js`.
- `migrate()` runs on every load. Guard new steps with a marker, for example `if(!appState.mig4){ ...; appState.mig4=1 }`, so each runs once and is idempotent.
- Don't rename or remove keys without migrating them. Keep `STORAGE_KEY='finora.v1'`.
- `restore()` (backup import) also calls `migrate()`, so old backups keep working.

---

## 6. Testing

Run before every push: `node tests/run-all.js` from the repo root (or `npm test`). It runs every suite and prints one line each (or run a few: `node tests/run-all.js passcode-lock categories`; one suite directly: `node tests/suites/categories.js`). The suites drive `index.html#demo` with Playwright, so **run `node tools/build.js` first**: they test the built file, not `src/`. Install Playwright first if needed (`npm i playwright && npx playwright install chromium`).

`window.FIN` (from `src/js/test-hooks.js`) is the only door the tests use. It exposes `state()`, `actions`, `screens`, `navigate`, `goToTab`, `switchTab`, `rerender`, `saveState`, `analytics()`, `defaultAccountId`, `findDup`, `pdfToRows`, `mergeState`, `restore`, `suggestCategory`, `mainCategoryOf`, `mainCategoryOfTx`, `sortTransactions`, `buildNav`, `isDemo`, `missingIcons` and `calc{...}` (the engine functions the tests check). Add to it only when a test needs something.

Demo data exists only for tests: open `index.html#demo` to get the generated sample data. A normal first launch starts EMPTY with the welcome pages (no demo data, no names). Every suite loads `index.html#demo`, except `fresh-start`.

| Suite (`tests/suites/`) | What it proves | Final line |
|---|---|---|
| `smoke-screens` | Every screen opens with demo data and after "Delete all data" without an error | `ALL SCREENS OK` |
| `e2e-flows` | Real UI flows: add/edit/delete/undo a transaction, duplicate guard, reload persistence, budget/net-worth/loan recalculation, CSV import and idempotent re-import, search, backup restore, IndexedDB recovery | `ALL E2E CHECKS PASSED` |
| `unit-checks` | Validation (negative/zero/decimal/exponent amounts, dates), formulas (EMI, FD), net worth = assets − liabilities, budget/balance reaction to an expense, pasted negatives on every form. Validators `amountError`, `transactionError`, `isValidDate` live in `src/js/domain/validation.js`; the sheet-level guard (`numKey`, `numIn`, `numCheck`) is in `src/js/ui/number-fields.js`: a field may accept negatives only via `data-neg` or `NEGATIVE_OK_FIELD_IDS` | `ALL UNIT CHECKS PASSED` |
| `empty-state-forms` | Every create form still saves after "Delete all data" | `EMPTY-STATE FORMS OK` |
| `fresh-start` | A first launch is empty and clean | `ALL FRESH-START CHECKS PASSED` |
| `real-data-mode` | No "simulated/sample/demo" wording anywhere, no sample funds in the SIP form, manual NAV/price update is exact and repeatable, no random refresh or sample statement/receipt, no fake notification switches, overspending shown honestly, Overall Progress start month, service worker revalidates, passcode lockout survives closing the app | `ALL REAL-DATA CHECKS PASSED` |
| `passcode-lock` | The "Midnight" passcode screen: title, six dots, keypad, wrong code = red dots + message, right code fades out, strip colour under the app while locked, fits 393×852 and 375×667, create-passcode flow. Passcode screens all come from `passPad()` in `src/js/ui/passcode-screens.js`; errors go to `api.err()`, never into the subtitle | `ALL LOCK CHECKS PASSED` |
| `simplified-menu` | The simplified Profile menu and Home defaults; hidden screens still load | `ALL SIMPLE CHECKS PASSED` |
| `savings-view` | Actual savings, Overall progress and Net worth stay separate; loan-funded FD nets to 0; principal repayment counted once; the Home net worth rows add up to net worth and Overall progress opens its sheet | `ALL SAVINGS-VIEW CHECKS PASSED` |
| `analytics-numbers` | Every Analytics number equals an independent calculation: income, spending, savings, rate, daily average, count, add/edit/delete, month change, category filter, zero income, no data | `ALL ANALYTICS CHECKS PASSED` |
| `home-detail-sheets` | Home cards expand into Spending / Income / Saved sheets that reconcile with `monthlyAggregates()`; swipe a row left to delete with undo; drag a sheet down to dismiss. Info sheets pass `nocancel:true` to `sheet()` | `ALL DETAIL CHECKS PASSED` |
| `feature-checks` | Custom funds, loan charges, match-to-real-balance | `ALL FEATURE CHECKS PASSED` |
| `dynamic-accounts` | Accounts named Alpha/Beta: forms default to accounts that exist, FD links to the chosen account, no fake savings rate, net worth moves by income − expense | `ALL DYNAMIC CHECKS PASSED` |
| `money-given` | Money given: out of spending, counted in net worth, lowers the chosen bank balance, persists | `ALL MONEY-GIVEN CHECKS PASSED` |
| `update-finances` | The Update finances hub; duplicate detection across manual entries and imports through the single `findDup()` in `src/js/domain/duplicates.js` (exact = same reference, likely = same account/date/amount/caption, possible = same amount within 2 days; never auto-deletes). Manual entry and import both write to `appState.txns`: never create a second store | `ALL UPDATE CHECKS PASSED` |
| `import-review` | Import preview: every row can be edited or deleted before anything is saved | `ALL REVIEW CHECKS PASSED` |
| `pdf-statements` | Bundled pdf.js lazy-loaded; bank, Paytm and credit-card PDFs imported through the real UI with opening/closing balance check; password-protected, scanned, fund and broker PDFs refused honestly | `ALL PDF CHECKS PASSED` |
| `categories` | The 12-category system: mapping, caption preservation, pickers, budgets | `ALL CATEGORY CHECKS PASSED` |
| `custom-categories` | User-made categories: created from the Add transaction form, listed in every category list, rename, delete, duplicate names refused. They live in `appState.catsX` and are merged into `MAINCATS` by `syncCats()` | `ALL CATEGORY-CREATE CHECKS PASSED` |
| `backup-restore` | Merge restore adds only what is missing and is idempotent; replace keeps a safety copy in IndexedDB with undo; corrupt files are rejected untouched. Logic: `restore()`, `mergeState()`, `undoRestore()` in `src/js/screens/backup/restore.js` | `ALL BACKUP CHECKS PASSED` |
| `large-data` | 2,600+ synthetic transactions shaped like a real user: bank balances, card dues, net worth, funds, FD, loan and lifetime expenses all reconcile | `ALL LARGE-DATA CHECKS PASSED` |
| `keyboard` | Simulated iOS keyboard on four phone sizes: the shell shrinks to `visualViewport`, sheets and fields stay above it, tab bar and Create button hide, everything restores. The keyboard is handled in ONE place, `syncKeyboard()` in `src/js/ui/keyboard.js`: it sets `body.kb`, `--vvh`, `--vvt`; never add other keyboard listeners or fixed offsets. | `ALL KEYBOARD CHECKS PASSED` |
| `iphone-layout` | iPhone 15 Home Screen layout: the shell fills the real screen even if iOS reports a short window; onboarding fits on 375, 393 and 430 pt screens; header top gap follows the inset (8 px in Safari, 53 on iPhone 15, 14 on a small phone, 52 in the desktop frame) and the 56 pt tab bar holds its labels | `ALL IPHONE CHECKS PASSED` |
| `native-feel` | Launch images `splash/*.png` (regenerate with `node tools/make-splash.js`), boot screen, edge-swipe back, pull to refresh, `#add` quick entry. Gestures live in `nativeInit()` in `src/js/ui/native-feel.js` | `ALL NATIVE CHECKS PASSED` |
| `market-standard` | Transactions filters (date shortcuts, amount range, tags, accounts incl. transfers, draft not applied until Show, removable chips, Clear all, Reset, inline errors), add-transaction shortcuts (quick categories, Today / Yesterday, autofill that never overwrites, Save & add another), automatic reminders (salary day follows credits or your choice, off, PPF only when used) | `ALL MARKET-STANDARD CHECKS PASSED` |
| `tap-targets` | Taps on a touch screen: Customize Home toggles from anywhere on a row (arrows still move, Home is redrawn once per burst of taps), every Home section is listed once on a first launch and after a damaged layout is repaired (`repairHomeLayout()` in `migrate`), the update toast applies on a tap anywhere while an Undo toast only reacts to its button, Settings › Check for updates, small links have a ~44 pt tap area, the Transactions "N selected" bar is docked flush on the tab bar in one row (Create button hidden) | `ALL TAP CHECKS PASSED` |
| `data-safety` | The error log (a notice, the log sheet, noise ignored, Clear), automatic snapshots (taken before a migration changes data and once a day, five kept, listed and restorable under Backup, erased by Delete all data), receipt photos in IndexedDB (not in the main data, shown, in backups, older inline photos moved, shared photos kept until their last owner is removed), and the failed-save notice that stays up and opens Backup | `ALL DATA-SAFETY CHECKS PASSED` |
| `launch-screen` | The launch screen (mark, name, tagline) is in the page at once, stays about 1.5 s and then fades out, on a light and a dark phone. Rewrites the git-ignored `splash_test.png` | `ALL SPLASH CHECKS PASSED` |
| `ui-audit` | Tester sweep: every screen on empty, demo and light-data states at 320 and 393 px; no NaN/undefined text, no sideways scroll, every icon button named, no JS errors | `ALL AUDIT CHECKS PASSED` |

Also check by hand at phone width (390 px) and desktop (1280 px), in light and dark mode.

---

## 7. Known gaps and backlog (in priority order)

1. ~~Custom mutual funds~~ — done: `appState.cfunds[]` `{id,name,cat,units,inv,since,col}` plus manual NAV in `appState.mf.nav[id]`; `syncFunds()` adds them to `FUND_DEFINITIONS` (flag `custom`), `fundHoldings()` adds the opening lot. Add/edit on the Mutual funds screen.
2. ~~Salary credit account~~ — done: salary form has an account picker.
3. ~~Hard-coded `'hdfc'` defaults~~ — done for SIP, FD (now has an account picker and records the money leaving), recurring income, reconcile; remaining `'hdfc'` literals are in the demo generator and sample statements only. Forms use `defaultAccountId()` (salary account, then first bank, then cash).
4. **Gold rate and NAV entry.** Manual NAV update per fund, and CAS PDF import in the native app.
5. **Native iPhone app (SwiftUI).** Port the engine in `src/js/domain/` and the screens. Uses SwiftData, Keychain, LocalAuthentication, UserNotifications, PDFKit, Swift Charts, and App Intents for a "Log bank SMS" Shortcuts automation. Needs a Mac or cloud build plus TestFlight with a personal Apple Developer account.

---

## 8. Workflow for any change

1. Read the relevant `src/` file(s) and this guide.
2. Make the change in `src/` (plus a `migrate` step if the data shape changes).
3. `node tools/build.js`, and `node tools/module-map.js` if you added, renamed or re-described a module.
4. Run `node tests/run-all.js` (or just the suites you touched) and fix any failures.
5. Commit `src/`, `index.html` and `sw.js` with a clear message, and push to `main`.
6. Wait for GitHub Pages to build, check that https://nasirgeu.github.io/finora/ loads, then tell the owner to reopen Finora on the iPhone while online.
