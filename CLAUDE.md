# CLAUDE.md — Finora developer guide

Read this before changing anything. It explains what Finora is, how the code is organised, the rules to keep, and how to build, test and publish.

---

## 1. What Finora is

- **What it does:** a **private personal finance app** for one person in India: salary, expenses, bank accounts, credit cards, mutual funds and SIPs (Groww), stocks and ETFs, gold, FDs, PPF, EPF, NPS, loans, budgets, goals, net worth, analytics, tax and planning.
- **How it runs:** an **installable web app (PWA)** hosted on GitHub Pages at **https://nasirgeu.github.io/finora/** (repo `nasirgeu/finora`, branch `main`, served from the root). The owner installs it on iPhone via Safari → Share → Add to Home Screen with "Open as Web App" on.
- **Where data lives:** **local-first.** All user data is stored only on the device: `localStorage` key `finora.v1` is the primary store, and every save is also mirrored to IndexedDB (`finora` › `kv` › `state`) as a safety copy. If localStorage is found empty, `init()` restores from IndexedDB; wipe paths (`forgotPin`) must call `idbDel()` too. Finora also asks the browser for persistent storage. There is no backend, no analytics, no accounts, no ads. **Never add network calls that send user data anywhere.**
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
xlsx.mini.min.js        SheetJS (Apache-2.0), lazy-loaded only for Excel import/export.
.nojekyll               Serve files as they are on GitHub Pages.
src/                    SOURCE. Edit here. See src/README.md for the full module map.
  index.html              Page shell with {{placeholders}} for the generated style/script blocks.
  manifest.json           Ordered lists of stylesheets and scripts for the build.
  styles/                 CSS split by component / screen (base, layout, components, screens, platform).
  js/core, data, domain   State and persistence, reference data, the calculation engine.
  js/ui                   UI toolkit: components, charts, router, sheets, keyboard, lock screen, shell.
  js/screens/<feature>    One folder per feature (home, transactions, investments, loans, backup ...).
  js/inline               Launch-screen timer and PWA registration (separate <script> tags).
  js/test-hooks.js        window.FIN for the tests.   js/main.js   init().
scripts/build.js        Node build: src/ → index.html (inlines styles and scripts in manifest order), bumps the sw cache.
scripts/build.sh        Thin wrapper around build.js.
scripts/run-all-tests.js  Runs every test suite and prints a summary.
scripts/*.js            Test suites (see §6) and make_splash.js.
.prettierrc.json, .editorconfig   Formatting rules (`npm run format`).
README.md               Product overview.
CLAUDE.md               This file.
```

### Build

```bash
node scripts/build.js        # or: npm run build   (then commit index.html, sw.js and src/)
node scripts/build.js --check   # exit 1 if index.html is out of date
```

The build needs only Node (no Python). `src/manifest.json` lists every stylesheet and script in load order. `build.js` fills the placeholders in `src/index.html`: the app scripts are wrapped in one `(() => { ... })();` inside a single `<script>`, so modules share top-level names but nothing leaks onto `window`. Nothing is minified.

To add a file: create it under `src/js/...` (or `src/styles/...`), add its path to `src/manifest.json`, then build. A module may use a *value* from another module at load time only if that module is listed above it; calling functions at run time works in any order.

Formatting: `npm run format` (Prettier, config in `.prettierrc.json`). One statement per line; keep functions small and named for what they do. Screens and sheets are built from small named render functions (one per card, section or row) rather than one giant template string; whitespace inside HTML strings reaches the DOM, so keep it exactly as it was when you split one (see `src/README.md`, "Conventions for new code").

### Publish

```bash
node scripts/build.js
git add -A && git commit -m "<what changed>" && git push origin main
gh api repos/nasirgeu/finora/pages/builds/latest --jq .status   # wait for "built"
```

On the iPhone, the owner opens Finora while online, closes it, and opens it again to get the update. User data is kept.

---

## 3. Architecture

There's no framework and no bundler: plain JavaScript functions, HTML strings and one shared state object.

### State (`S`)

One global object, saved with `save()` (debounced 250 ms, flushed on `pagehide` and `visibilitychange`). **Every module reads and writes `S`; there are no separate data stores.**

| Key | Meaning |
|---|---|
| `S.v` | Schema version (1). |
| `S.mig`, `S.mig3` | Migration markers (see §5). |
| `S.start` | First month tracked, `'YYYY-MM'`. |
| `S.txns[]` | **All money movement**: `{id,date:'YYYY-MM-DD',time:'HH:MM',amt(int ₹),type:'expense'|'income'|'transfer',cat,sub,mer(merchant/title),method,acct,to,note,tags[],ref(UPI/bank ref),src:'demo'|'manual'|'sms'|'import'|'voice'|'receipt'|'recurring',fp(fingerprint),loan,rec,recId,sal,receipt(dataURL)}` |
| `S.accounts[]` | `{id,name,kind:'Bank'|'Cash',type,provider,sub,last,open}`. Balance = `open` + transactions. |
| `S.cards[]` | `{id,name,bank,last,limit,bill(day),due(day),fee,waive,rate,benefits,color,open}` |
| `S.sal[]` | Payslips `{id,m:'YYYY-MM',basic,hra,special,other,pf,tds,pt,od,ctc}`. One per month (enforced). |
| `S.sips[]` | `{id,fund,amt,day,freq,start,acct,on}` |
| `S.mf` | `{nav:{fundId:number},navAt,lastCas}` (simulated NAVs) |
| `S.gold[]`, `S.goldRate` | Holdings `{type,karat,g,price,date,note}`; rate `{k24,at,src}` |
| `S.fds[]` | `{bank,P,rate,start,months,comp,type,acct,remind}` |
| `S.ppf`, `S.epf` | Opening balances, rate, and an optional `manual:{bal,d}` override |
| `S.stocks[]` | `{type:'Stock'|'ETF',name,qty,avg,price,date}`, plus `S.stockAt` |
| `S.otherAssets[]`, `S.otherLiabs[]` | Manual items (NPS, property, other debts) |
| `S.loans[]` | `{id,name,lender,type,P,rate,n,emi,first,disb,acct}` |
| `S.budgets[]` | `{cat,limit,cf(rollover)}` |
| `S.goals[]` | `{name,ic,target,date,link:''|'mf'|'acct:<id>',monthly,contribs[]}` |
| `S.recurring[]` | `{name,cat,sub,amt,day,method,acct,freq,type,startM,key}` |
| `S.reminders[]` | `{name,date,repeat:'Once'|'Monthly'|'Yearly',amt,on}` |
| `S.insurance[]`, `S.rules[]`, `S.inbox[]` (SMS), `S.files[]` (import history), `S.audit[]` | |
| `S.set` | Settings: `theme`, `fmt`, `fyStart`, `budDay`, `lock`, `auto`, `hide`, `saveRate`, `notif{}`, `dash{order,off}`, `pin`, `view:'phone'|'auto'`, `bio` (passkey credential id), `onboarded` |
| `S.taxRules` | User-edited tax rules (`null` means built-in) |
| `S.lastBackup`, `S.lastBackupTs`, `S.changedAt`, `S.snoozeBk` | Backup reminder |
| `S.empty` | `true` after "Delete all data" (no demo seeding) |

### Golden rule: transactions drive everything

- **Accounts:** a bank balance is `acctBal(id)`, the opening balance plus every transaction where `acct` or `to` is that account.
- **Cards:** card dues are `cardOut(id)`. Statements use `cardInfo(c)` with the billing day.
- **Investments:** money into an investment is a `transfer` with `to` set to `mf:<fund>`, `ppf`, `fd:<id>` or `gold:<id>`. The bank goes down and the holding is counted once in net worth.
- **Loans:** the outstanding balance comes **only** from recorded EMI transactions (`loan:<id>`, cat `EMI`) and prepayments (`type:'transfer'`, cat `Loan prepayment`). See `loanInfo()`.
- **Spending** = `type:'expense'` only. Transfers, card payments, investments and prepayments are **not** spending.
- **Never double count.** Don't add an asset that's already derived from transactions.

### Calculation engine (`src/js/domain/`, plus `src/js/core/storage.js`, `format.js`, `migrations.js`)

`acctBal`, `cardOut`, `cardInfo`, `buildNav`/`navAt`/`fundHold`/`mfAll`/`xirr`, `goldAll`, `fdVal`/`fdAll`/`fdMat`, `ppfCalc`/`ppfBal`, `epfCalc`/`epfBal`, `loanPays`/`loanInfo`, `nw(at)` (net worth now or at a past date), `agg()` (cached monthly aggregates; cache cleared by `save()`), `nwHist()`, `periodTx`, `sumUp`, `period()` (budget period), `upcoming(from,to)` (bills, SIPs, EMIs, card dues, insurance, FD maturity and reminders, salary, PPF deadline, custom reminders), `safe()` (safe to spend), `budInfo` (thresholds 75/90/100), `health()` (7 weighted, explained components), `goalInfo`, `suggestCat`/`autoSub`/`KW` (categorisation), `parseSMS`, `migrate`, `fpOf` (fingerprint).

Keep calculations here, separate from the UI.

### Reference data (`src/js/core/dates.js`, `src/js/data/`)

Dates (`TD` = today `'YYYY-MM-DD'`, `CURM` = `'YYYY-MM'`, `addM`, `addD`, `dayK`, `mdiff`, `ddiff`, `fyOf`), `CATS` (icon and colour), `EXPCATS`, `INCCATS`, `TRCATS`, `SUBS` (subcategories), `METHODS`, `ACCTYPES`, `FUNDDEF` (**currently 3 fixed sample funds**), `GOLDTYPES`, `TAXRULES` (+ `taxNew`), `emiOf`, `sched`, and `gen()` (deterministic demo data generator, seeded RNG).

### UI framework (`src/js/ui/`)

- **Screens:** `SC.<name> = (params) => ({title, sub?, right?, body, large?, wide?, mount?(el)})`, where `body` is an HTML string.
- **Navigation:** five tab stacks (`home`, `txns`, `inv`, `an`, `more`). `go(screen,params)`, `back()`, `goTab(tab,screen,params)`, `rr()` (re-render the current screen, keeping scroll).
- **Events:** delegation only. Use no inline `onclick`.
  - `data-act="name"` calls `A.name(dataset, el, event)`.
  - `gp(screen, params)` returns attributes for navigation links.
  - `data-in="name"` calls `I.name(el)` on input; `data-ch="name"` calls `I.name(el)` on change.
- **Components:** `li({icon,t1,t2,rt,rt2,go,p,act,ds,chev})`, `txRow(t)`, `ib(cat)`, `ibx(icon,color)`, `ic(name)` (inline Lucide icons from `src/js/core/icons.js`; regenerate `icons.js` if you need a new icon), `seg(act,opts,cur)`, `toggle(act,on,ds)`, `bar(pct)`, `stackBar(items)`, `note(html,icon)`, `empty(icon,title,sub)`.
- **Charts** (SVG, with tooltips through `data-tip`): `cBars`, `cLine`, `cDonut`, `ring`, `hbars`.
- **Overlays:** `sheet({title,body,ok,onOk(sb),mount,full})` (return `false` from `onOk` to keep it open), `closeSheet()`, `await ask(title,msg,ok,danger)` (confirm dialog), `toast(msg, undoFn?)`, `ferr(sb,msg)` (inline form error), `fv(sb,'#id')` (field value).
- **Formatting:** always use `M(n)` (₹ full) or `MS(n)` (₹ L/Cr short). They respect "hide balances". Use `P(n)` and `PS(n)` for percentages, and `esc()` for every user string placed into HTML.
- **Files:** `saveFile(name,data,mime)` (downloads, or the iOS share sheet in the PWA), `loadXLSX()`, `toCSV()`.
- **Layout:** `setLayout()` sets the body class `full` (under 760 px, phones), `framed` (iPhone frame on desktop, the default) or `desk` (sidebar). The sidebar items are in `NAV`.
- **Lock:** `lockNow()`, Face ID through WebAuthn passkeys (`bioAvail`/`bioSetup`/`bioVerify`) in the Home Screen app, PIN fallback (`S.set.pin`, default 1234), auto-lock.
- **Backups:** `backupNudge()` and `bkNeeded()`. iOS gives no uninstall hook, so Finora reminds the user to back up instead.

### Screens by folder (`src/js/screens/`)

- `home/`: dashboard (`SC.home`, sections are keys in `S.set.dash.order`), `insights()`, Home detail sheets, saved panel, customize Home.
- `transactions/`: list and timeline, filters, bulk edit, `SC.txn` detail, `txForm()` add/edit, receipt photo. `search.js`: global search.
- `investments/`: overview, mutual funds and fund detail, custom funds, SIPs, gold, FD (with calculator), PPF/EPF, stocks, other assets, capital gains, diversification.
- `net-worth/`, `accounts/`, `cards/`, `income/` (salary, `salForm`), `loans/` (`loanForm`; `payments.js`: `payEmi`, `prepayRec`), `budgets/`, `goals/`, `calendar/`, `recurring/`, `insurance/`, `reminders/`, `family/` (money given).
- `analytics/`: month, year, lifetime, custom range; category filters.
- `ai/`: Finora AI (`cfoLocal`, answers worked out on the phone; there is no external AI call). `health/`: health score. (The cash-flow forecast, retirement/FIRE and tax planner screens and the tax-rules editor were removed; `TAXRULES` stays only for the capital-gains page.)
- `sms/`, `import/` (CSV wizard with `impParse`, fingerprints and idempotent re-import; PDF statements), `reconcile/`, `rules/` (rules, detections). (Receipt scanning and voice entry were removed: a web app has no OCR or dictation. A receipt photo can still be attached to a transaction.)
- `profile/`, `reports/` (CSV, Excel, JSON), `backup/` (AES-256-GCM, PBKDF2; `restore.js`), `audit/`, `settings/` (settings, categories, privacy, delete all data), `update/` (Update finances hub).

---

### Categories (simple on the surface, exact underneath)

- Users see only **12 main categories**: Food & Dining, Shopping, Transport, Bills, Housing, Family & Personal, Health, Financial, Entertainment, Other (expense) plus **Income** and **Transfers** (`MAINCATS`, `mainOf()`, `mainOfTx(t)` in `src/js/data/categories.js`). No subcategory UI; the detail lives in the caption (`t.mer`, plus `t.cap` = original statement text on imports).
- `t.cat` stays an internal **engine tag** (Salary, EMI, Investment, Loan prepayment, Card payment, Refunds, Rent…) that calculations rely on. Never show it; always display `mainOfTx(t)`. New picks go through `catFromPick()`, which keeps the existing tag if it already belongs to the chosen main. Group, filter, budget and chart by `mainOf`/`mainOfTx`, never by `t.cat`.
- Budgets are per main category (`mergeBudgets` in migration mig6). Manual corrections are remembered in `S.learn` and used first by `suggestCat`. Run `node scripts/cat.js` after touching categories.

### Design system (one look everywhere)

- **Tokens** live once on `.phone` in `src/styles/base/tokens.css`: colours (`--bg --card --ink --sub --line --acc --accp --acc2 --pos --neg --warn --info`), radii (`--r-card 16px`, `--r-ctl 12px`, `--r-hero 20px`, `--r-sheet 24px`) and the brand gradient `--grad` (#5145CD → #6D63E8). Don't hard-code colours or radii in screens.
- **Icon chips:** soft tint + coloured glyph. `ibx(icon,colour)` = navigation/action chip (always brand indigo; only `var(--pos|neg|warn|info)` or red keep their meaning). `ibd(icon,colour)` = data identity colour (asset class, fund, event kind). `ib(cat)` = category colour. Large status badges stay solid.
- **Headers:** top-level screens use one row (title left, actions right); pushed screens use back button + large title.
- **Sheets:** `sheet()` is the only modal: 24px top corners, grab handle, centred title, fixed header, slide-down close. Switches (`toggle()`) are indigo.
- Green = positive money only, red = negative/destructive, amber = warning.

---

## 4. Rules to keep

1. **Privacy first.** No analytics, trackers, external APIs or uploads of user data. External scripts only for things already used: SheetJS is bundled locally, Google Fonts' Inter is fine. Finora must work offline.
2. **One source of truth.** New features read and write `S` and use the engine. Don't duplicate data or calculations in screens.
3. **Money as integer rupees.** Round when storing. Use `M()` and `MS()` for display.
4. **Every button does something.** Validate forms with inline errors, confirm destructive actions with `ask()`, offer undo where practical, and call `audit()` for changes to records.
5. **Never invent numbers.** Finora has no price feed: NAVs, stock prices and the gold rate are whatever the owner types (Update NAVs / Update prices / Gold rate), shown "as of" a date. Anything random or sample-based (refresh buttons, sample funds, sample SMS, sample statements, sample receipt, Reconcile) exists **only in demo mode** (`isDemo()` = `!S.empty`, i.e. `#demo` and the tests) and must never be visible to the owner. Reminders are in-app only (a web app can't alert while closed), so there are no notification switches except Budget alerts. Never claim a bank, Groww, Paytm or EPFO connection. Fund pickers use `fundsVis()`: the owner's own funds (plus sample funds only in demo mode or if already used). **Demo mode exists only when the page URL is `#demo`** (`DEMO_URL` in `src/js/core/demo-mode.js`; `isDemo()` is `DEMO_URL` and not `S.empty`). The installed app is never in demo mode, even for a restored backup, so sample tools, sample holdings and the "Demo data" label never appear for the owner. `cleanSeed()` (run once via `S.migSeed`) removes untouched sample holdings that older versions seeded into restored backups. Do not add notification switches, auto-refresh buttons, or calls to external AI services.
6. **Indian context.** Use ₹ with lakh/crore. Tax is FY April–March, using `TAXRULES`, which the user can edit; never hard-code slabs elsewhere.
7. **Handle empty data.** The app must work after "Delete all data" (`S.empty`, no accounts except cash, no funds or loans). Guard against empty arrays and divide-by-zero.
8. **Escape user text** with `esc()`.
9. **Keep it fast.** About 2,600 transactions in demo data. Use `agg()` (cached) for monthly totals, and paginate lists.
10. **Keep the iOS look.** Use the existing CSS classes (`card`, `list`/`li`, `stat`, `btn`, `seg`, `chip`, `pill`, `sheet`), with light and dark mode through CSS variables. Design for a 390 px-wide phone first.

---

## 5. Changing the data shape (migrations)

The owner's real data is in their phone's `localStorage`. **Never break existing saved data.**

- When you add a field, default it where it's read (`x.field ?? default`) or add a step in `migrate(S)` in `src/js/core/migrations.js`.
- `migrate()` runs on every load. Guard new steps with a marker, for example `if(!S.mig4){ ...; S.mig4=1 }`, so each runs once and is idempotent.
- Don't rename or remove keys without migrating them. Keep `LSKEY='finora.v1'`.
- `restore()` (backup import) also calls `migrate()`, so old backups keep working.

---

## 6. Testing

Run before every push: `node scripts/run-all-tests.js` from the repo root. It runs every suite below and prints one line each (or run a single suite, for example `node scripts/run-all-tests.js lock ai`). The individual suites are described below; `node scripts/test.js` is the first one. Install `playwright` first if needed (`npm i playwright && npx playwright install chromium`). The script is:

```js
// test.js — opens every screen with demo data and after "Delete all data"; fails on any error
const {chromium}=require('playwright');
const screens=['home','txns','inv','an','more'].map(t=>[t,t]).concat(['networth','accounts','cards','salary','loans','budgets','goals','calendar','reminders','recurring','insurance','cfo','health','inbox','import','reconcile','rules','detect','reports','backup','audit','settings','privacy','search'].map(s=>['more',s]),['mf','gold','fd','ppf','epf','stocks','capgains','allocation'].map(s=>['inv',s]));
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:844}});const errs=[];
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()=='error'&&errs.push(m.text()));
await p.goto('file://'+process.cwd()+'/index.html');await p.waitForTimeout(500);
for(let i=0;i<3;i++){await p.click('#obn');await p.waitForTimeout(100)}
const run=async l=>{for(const[t,s]of screens){await p.evaluate(([t,s])=>FIN.goTab(t,s,{}),[t,s]);await p.waitForTimeout(30);
 const e=await p.evaluate(()=>[...document.querySelectorAll('.note')].map(n=>n.textContent).find(x=>x.includes('hit an error'))||'');if(e)errs.push(l+' '+s+': '+e)}};
await run('demo');await p.evaluate(()=>{FIN.S().txns=[]});await run('no-txns');
console.log(errs.length?errs.join('\n'):'ALL SCREENS OK');await b.close();process.exit(errs.length?1:0)})();
```

Also run `node scripts/e2e.js`: it drives the real UI (add/edit/delete/undo a transaction, duplicate guard, reload persistence, budget/net-worth/loan recalculation, CSV import and idempotent re-import, search, backup restore, IndexedDB recovery) and must print `ALL E2E CHECKS PASSED`.

`window.FIN` exposes `{S(), go, goTab, SC, A, rr, tab, MISS}` for tests. `MISS` lists icon names missing from `src/js/core/icons.js`.

Also run `node scripts/backup.js` (merge restore adds only what is missing and is idempotent; replace keeps a safety copy in IndexedDB with undo; corrupt files are rejected untouched; prints `ALL BACKUP CHECKS PASSED`). Restore logic: `restore()`, `mergeState()`, `undoRestore()` in `src/js/screens/backup/restore.js`.

Also run `node scripts/update.js` (Update finances hub; duplicate detection across manual entries and imports via the single `findDup()` in `src/js/domain/duplicates.js`: exact = same reference, likely = same account/date/amount/caption, possible = same amount within 2 days; never auto-deletes; prints `ALL UPDATE CHECKS PASSED`). Manual entry and import both write to `S.txns` — never create a second store.

Also run `node scripts/pdf.js` (PDF statements: bundled pdf.js lazy-loaded; bank, Paytm and credit-card PDFs imported through the real UI with opening/closing balance check, password-protected, scanned, fund and broker PDFs refused honestly; prints `ALL PDF CHECKS PASSED`). Files `pdf.min.js`, `pdf.worker.min.js` (pdf.js 3.11.174, Apache-2.0, see `pdfjs-LICENSE.txt`) are served locally and cached by `sw.js`.

Also run `node scripts/review.js` (import preview: every row can be edited or deleted before anything is saved; prints `ALL REVIEW CHECKS PASSED`).

Also run `node scripts/ai.js` (Finora AI answers 13 core questions from app data, on demo and empty data, with no NaN/undefined or generic fallback; prints `ALL AI CHECKS PASSED`). New AI intents are `[matches, answer]` entries in `CFO_INTENTS` (`src/js/screens/ai/finora-ai.js`, first match wins, so specific ones go above general ones) and must read from the engine, label projections, and handle empty data.

Also run `node scripts/kb.js` (simulated iOS keyboard on four phone sizes: shell shrinks to `visualViewport`, composer/sheets/fields stay above it, tab bar and Create button hide, everything restores; prints `ALL KEYBOARD CHECKS PASSED`). The keyboard is handled in ONE place, `kbSync()` in `src/js/ui/keyboard.js`: it sets `body.kb`, `--vvh`, `--vvt`; never add other keyboard listeners or fixed offsets. New screens with a bottom composer use the sticky `.cfoc` pattern.

Also run `node scripts/empty.js` (every create form must save after "Delete all data"; prints `EMPTY-STATE FORMS OK`), and `node scripts/unit.js`: validation (negative/zero/decimal/exponent amounts, dates), formulas (EMI, FD maturity), net worth = assets − liabilities, budget/balance reaction to an expense, and a pasted-negative check on every form. It must print `ALL UNIT CHECKS PASSED`. Validators `amtErr`, `txErr`, `validDate` live in `src/js/domain/validation.js`; the sheet-level number guard (`numKey`, `numIn`, `numCheck`) is in `src/js/ui/number-fields.js` — a field may accept negatives only via `data-neg` or the `NEGOK` id list.

Also run `node scripts/features.js` (custom funds, loan charges, match-to-real-balance; prints `ALL FEATURE CHECKS PASSED`).

Also run `node scripts/large.js` (2,600+ synthetic transactions shaped like a real user: bank balances, card dues, net worth, funds, FD, loan and lifetime expenses must all reconcile; prints `ALL LARGE-DATA CHECKS PASSED`).

Also run `node scripts/dynamic.js` (accounts named Alpha/Beta: forms default to accounts that exist, FD links to the chosen account, no fake savings rate, net worth moves by income − expense; prints `ALL DYNAMIC CHECKS PASSED`).

Also run `node scripts/analytics.js` (every Analytics number equals an independent calculation: income, spending, savings, rate, daily average, count, add/edit/delete, month change, category filter, zero income, no data; prints `ALL ANALYTICS CHECKS PASSED`).

Also run `node scripts/given.js` (Money given: out of spending, counted in net worth, lowers the chosen bank balance, persists; prints `ALL MONEY-GIVEN CHECKS PASSED`).

Also run `node scripts/simple.js` (the simplified Profile menu and Home defaults; hidden screens still load; prints `ALL SIMPLE CHECKS PASSED`).

Also run `node scripts/savings.js` (Actual savings, Overall progress and Net worth stay separate; loan-funded FD nets to 0; principal repayment counted once; prints `ALL SAVINGS-VIEW CHECKS PASSED`).

Demo data exists only for tests: open `index.html#demo` to get the generated sample data. A normal first launch starts EMPTY with the welcome pages (no demo data, no names). All scripts load `index.html#demo`, except `fresh.js`.

Also run `node scripts/iphone.js` (iPhone 15 Home Screen layout: shell fills the real screen even if iOS reports a short window; onboarding fits on 375, 393 and 430 pt screens; prints `ALL IPHONE CHECKS PASSED`).

Also run `node scripts/native.js` (native feel: launch images `splash/*.png` (regenerate with `node scripts/make_splash.js`), boot screen, edge-swipe back, pull to refresh, `#add` quick entry; prints `ALL NATIVE CHECKS PASSED`). Gestures live in `nativeInit()` in `src/js/ui/native-feel.js`.

Also run `node scripts/mycats.js` (user-made categories: created from the Add transaction form, listed in every category list, rename, delete, duplicate names refused; prints `ALL CATEGORY-CREATE CHECKS PASSED`). They live in `S.catsX` and are merged into `MAINCATS` by `syncCats()` (data.js).

Also run `node scripts/splash.js` (launch screen: in the page at once, ~1.5 s with animation, then fades out; the 1.5 s minimum is skipped when `navigator.webdriver` is true so other tests stay fast; prints `ALL SPLASH CHECKS PASSED`).

Also run `node scripts/details.js` (Home cards expand into Spending / Income / Saved sheets that reconcile with `agg()`; swipe a transaction row left to delete with undo; drag a sheet down to dismiss; prints `ALL DETAIL CHECKS PASSED`). Info sheets pass `nocancel:true` to `sheet()`.

Also run `node scripts/lock.js` (the "Midnight" passcode screen: Welcome back title, six dots, keys with ABC letters, wrong code = red dots + message under them, right code fades out, the strip iOS leaves under the app is painted the same navy while locked, fits 393×852 and 375×667, create-passcode flow; prints `ALL LOCK CHECKS PASSED`). Passcode screens all come from `passPad()` in `src/js/ui/passcode-screens.js`; errors go to `api.err()`, never into the subtitle.

Also run `node scripts/audit.js` (tester sweep: every screen on empty, demo and light-data states at 320 and 393 px; no NaN/undefined text, no sideways scroll, every icon button named, no JS errors; prints `ALL AUDIT CHECKS PASSED`).

Also run `node scripts/real.js` (real-data mode: no "simulated/sample/demo" wording on any screen, no sample funds in the SIP form, manual NAV/price update is exact and repeatable, no random refresh/sample SMS/sample statement/sample receipt/Reconcile, no fake notification switches, overspending shown honestly, Overall Progress start month setting, service worker revalidates, passcode lockout survives closing the app; prints `ALL REAL-DATA CHECKS PASSED`).

Also run `node scripts/fresh.js` (first launch is empty and clean; prints `ALL FRESH-START CHECKS PASSED`).

Also check by hand at phone width (390 px) and desktop (1280 px), in light and dark mode.

---

## 7. Known gaps and backlog (in priority order)

1. ~~Custom mutual funds~~ — done: `S.cfunds[]` `{id,name,cat,units,inv,since,col}` plus manual NAV in `S.mf.nav[id]`; `syncFunds()` adds them to `FUNDDEF` (flag `custom`), `fundHold()` adds the opening lot. Add/edit on the Mutual funds screen.
2. ~~Salary credit account~~ — done: salary form has an account picker.
3. ~~Hard-coded `'hdfc'` defaults~~ — done for SIP, FD (now has an account picker and records the money leaving), recurring income, reconcile; remaining `'hdfc'` literals are in the demo generator and sample statements only. Original note: several forms (`txForm`, `recForm`, SMS fallback, PPF, card payment). After "Delete all data" these accounts don't exist. Replace them with a helper like `defAcct()` (salary account, then first bank, then cash).
4. **Gold rate and NAV entry.** Manual NAV update per fund, and CAS PDF import in the native app.
5. **Native iPhone app (SwiftUI).** Port the engine in `src/js/domain/` and the screens. Uses SwiftData, Keychain, LocalAuthentication, UserNotifications, PDFKit, Swift Charts, and App Intents for a "Log bank SMS" Shortcuts automation. Needs a Mac or cloud build plus TestFlight with a personal Apple Developer account.

---

## 8. Workflow for any change

1. Read the relevant `src/` file(s) and this guide.
2. Make the change in `src/` (plus a `migrate` step if the data shape changes).
3. `node scripts/build.js`
4. Run `node scripts/run-all-tests.js` (or just the suites you touched) and fix any failures.
5. Commit `src/`, `index.html` and `sw.js` with a clear message, and push to `main`.
6. Wait for GitHub Pages to build, check that https://nasirgeu.github.io/finora/ loads, then tell the owner to reopen Finora on the iPhone while online.
