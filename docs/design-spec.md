# Finora design specification

How Finora looks, moves and behaves, and what a native iOS version should copy. The web app is the reference.

**Status words used everywhere below**

| Status | Meaning |
|---|---|
| **Built** | Changed or added in this round and working in the web app |
| **Already there** | Existed before and kept |
| **Proposed** | Not built. It changes a money rule, your data or a feature, so it needs your yes |
| **Native only** | A web app cannot do it on iPhone. It belongs to the SwiftUI app |

**Not verified on a real iPhone:** haptics, launch images in light and dark, Face ID asking by itself, the keyboard and swipes under a real finger. Those were checked with a simulated phone in a desktop browser.

---

## 1. Launch and entry

### 1.1 Cold start

The iOS launch picture shows the app mark (112 pt tile, 32 pt corner, brand gradient, 54 pt white glyph) centred on the canvas colour (light `#F2F2F7`, dark `#0B1220`). The first web frame keeps the mark in the same place and animates it: it pops in, two rings pulse out, a shine passes once, and "Finora" and "Your money, private" rise underneath.

| Time from page load | What happens | Curve and length | Status |
|---|---|---|---|
| before load | iOS shows the launch image (11 device sizes, light and dark) | — | Built |
| 0 ms | Inline styles paint the same mark on the same colour, so there is no white or black flash | — | Built |
| when scripts finish | Saved data is read synchronously and Home is drawn underneath. There is no fetch | — | Built |
| T = 1.5 s | Launch screen fades out and grows to 108% (T is later only if the scripts take longer) | 450 ms | Built |
| T + 0 | Screen settles from 96% to 100% | ease-out, 280 ms | Built |
| T + 0 | Month card rises 8 pt and fades in | ease-out, 350 ms | Built |
| T + 120 | Usual-month bar sweeps from 0 to its value | spring-like `cubic-bezier(.34,1.3,.64,1)`, 450 ms | Built |
| T + 180 | Recent transactions fade in | ease-out, 300 ms | Built |
| T + 900 | The entrance class is removed; later renders do not animate | — | Built |

- **Reduce Motion:** the launch animations are off and the screen only fades. Nothing moves or sweeps.
- **Sync indicator:** none. Nothing syncs; all data is on the device.
- **Load safety:** if scripts fail, the launch screen removes itself after 9 s.
- **Speed:** the launch screen is kept about 1.5 s on purpose, at the owner's request. The automatic Face ID prompt waits until it has gone.
- **Limit:** iOS stores launch images when the app is added to the Home Screen. An installed copy may keep the old picture. **Do not remove and re-add the app just for this: removing it erases its data.**

### 1.2 Warm start (returning from the background)

| Away for | Behaviour | Status |
|---|---|---|
| Under 60 s | Same screen, same scroll, a half-typed form stays. Nothing redraws | Already there |
| 60 s or more, same day | The current screen redraws, so the day count and totals are right. Skipped while a form is open | Built |
| 60 s or more, date changed | The app reloads on the new date. Skipped while a form is open | Built |
| iOS has closed the app | This is a cold start. A half-typed form is lost | Limit |
| Longer than the Auto-lock time | The lock screen appears first (Immediately, 30 s, 1, 5 or 15 min) | Already there |

The 60 s threshold is fixed. Making it a setting is **Proposed**.

**Privacy in the app switcher** (only when App lock is on): the screen is blurred (28 px, saturation 1.4) under a 72% canvas tint with a 72 pt app mark. **Built.** iOS takes its switcher picture on its own schedule, so test this on the phone. SwiftUI: `.ultraThinMaterial` plus `privacyBlurTint`.

### 1.3 Face ID and passcode

| State | What you see | What you can do | Haptic | Status |
|---|---|---|---|---|
| Lock appears | Title "Welcome back", code dots, keypad, Face ID key | When Face ID is set up, it is requested after 250 ms | — | Built |
| iOS wants a tap first | Same screen | Tap the Face ID key | — | Already there |
| Face ID succeeds | Lock fades away (240 ms) | — | Light tap | Built |
| Face ID fails or is cancelled | Same screen with the reason | Face ID key again, or type the passcode | — | Already there |
| Wrong passcode | Red dots, shake and a message; from the 5th wrong try the wait is 30 s, doubling up to 8 min | Retry | — | Already there |
| Forgot passcode | Link under the keypad; erasing data is confirmed | — | — | Already there |

VoiceOver hears "Locked. Authenticate with Face ID to view expenses." (or "Enter your passcode…" when Face ID is off). **Built.**

### 1.4 First open

| Step | Content | Buttons |
|---|---|---|
| 1 of 3 | "Welcome to Finora": what it keeps | Continue · Skip |
| 2 of 3 | How your data stays on the device | Continue · Skip |
| 3 of 3 | Getting started | Start using Finora |

- Home then shows **Get started** (add bank account, add a transaction, import, restore) and the **+** button pulses (2 s loop) until the first transaction. No carousels. **Built.**
- People who already use Finora see a one-time banner, "Fresh new look · Same data", with a dismiss button. Data is untouched. **Built.**
- Choosing another currency and a budget step in setup are **Proposed**: every format assumes rupees, and budgets stay on the Budgets screen by your choice.

### 1.5 Entry points

| Entry | Behaviour | Status |
|---|---|---|
| Press and hold **+** (0.45 s) | Quick add menu: Expense, Income, Transfer, Import | Already there |
| `#add`, `#add-income`, `#budgets` addresses | Open that action when App lock is off | Built |
| Home Screen long-press actions | Listed in the manifest; iPhone does not show them for web apps | Native only |
| iOS Shortcuts opening an address | Opens Safari, which has **separate** storage from the installed app, so it is not useful on iPhone | Native only |
| Widgets (Quick add, Budget ring) | — | Native only |
| Notifications ("80% of Food budget reached") and their deep links | Finora has no server and cannot alert while closed. In-app budget messages at 70, 85, 95 and 100% stay | Native only |

---

## 2. Feature audit

| Feature | Verdict | Friction today | Change | Daily benefit | Status |
|---|---|---|---|---|---|
| Add expense | Simplify | — | System keyboard only when you tap the amount; dimmed Save, type colours | See the whole form first | Built |
| Repeat purchases | Add | Typing the same coffee again | Up to 3 quick-add pills | Two taps: pill, Save | Built |
| Smart category | Keep | — | Learns corrections; fills from the last entry with that title | Fewer picks | Already there |
| Budgets | Keep on their own screen | Budget figures on Home were too much | Home keeps the simple usual-month card | Home reads at a glance | Already there |
| Month switching | Keep | — | Previous and next arrows | Familiar | Already there |
| Row actions | Add | Delete only | Swipe for Edit / Delete, swipe right to Duplicate | Fix a row without opening it | Built |
| Closing a form | Add | A stray swipe lost the entry | "Discard changes?" only when changed | No lost typing | Built |
| Search and filters | Merge | Global search and list filters are separate | One search with filter chips | One place to learn | Proposed |
| Recurring bills | Keep | One tap needed to mark paid | Keep the tap. Auto-logging would record money that may not have moved | Records stay true | Already there |
| Recurring auto-log | Add (your call) | — | Off by default, per bill, with an undo message | Less tapping | Proposed |
| Reconcile, Bank SMS | Cut | Never usable day to day on a phone | Removed; saved records stay | Smaller, clearer app | Built |
| Audit history, Error log | Simplify | Rarely used, same level as daily items | Move under Settings → Advanced | Shorter menu | Proposed |
| Finora AI, Health score | Cut | Not in the menu and not part of daily use | Removed | Smaller, clearer app | Built |
| Bills due | Add | Card dues and EMIs were easy to miss | "Due this week" on Home, only when something is due | No late fees | Built |
| Category drag-reorder, archive | Add | Delete is the only way to retire one | Reorder and archive | Tidier pickers | Proposed |
| PDF export | Add | CSV, Excel and JSON only | Monthly PDF | Easy to share | Proposed |
| Game-like streaks, social | Cut | — | Never add | Calm | — |

No existing feature was removed.

---

## 3. Colour

### 3.1 The chosen direction: Harbor Blue

A cool near-white or deep navy canvas, one blue for anything you can touch, and colour on money only where it carries meaning.

- **Blue** is widely used by banks and reads as steady and familiar. It is used for actions and selection only, so "blue means tappable".
- **Spending is the normal state**, so it is written in the text colour, not red. A list of expenses should not look like a list of mistakes.
- **Red is brick, not alarm**, and appears only for going over budget and for deleting.
- **Emerald** marks money in. **Amber** says "look", not "stop".
- **Colour is never the only signal:** amounts carry + and −, budget states carry words ("₹11,854 left", "+₹500 over"), categories carry icon and name.

**60-30-10:** about 60% canvas, 30% cards and text, 10% accent and state colour. Cards share one surface; no block of colour competes with the figures.

### 3.2 Tokens

**Backgrounds**

| Token | Web variable | Light | Dark | Use |
|---|---|---|---|---|
| `backgroundPrimary` | `--bg` | `#F2F2F7` | `#0B1220` | canvas, launch background, sheet background |
| `surface` | `--card` | `#FFFFFF` | `#151E2E` | cards, grouped lists |
| `surfaceRaised` | `--card2` | `#F4F5F9` | `#1B2739` | nested blocks |

**Surfaces and lines**

| Token | Web variable | Light | Dark | Use |
|---|---|---|---|---|
| `separator` | `--line` | `#E2E4EA` | `#26334A` | hairline dividers |
| `fill` | `--fill` | `#E9EBF0` | `#1E2A3D` | text fields, segment track |
| `pressedTint` | `--press` | `#0F172A` at 6% | `#FFFFFF` at 7% | row highlight |
| `track` | `--track` | `#E6E9F0` | `#23304A` | progress and chart tracks |
| `privacyBlurTint` | `--scrim` | `#F2F2F7` at 72% | `#0B1220` at 72% | over the blur in the app switcher |

**Text**

| Token | Web variable | Light | Dark | Use |
|---|---|---|---|---|
| `textPrimary` | `--ink` | `#0F172A` | `#F1F5F9` | titles, amounts |
| `textSecondary` | `--sub` | `#4B5568` | `#A3AEC0` | metadata, labels |
| `textTertiary` | `--mute` | `#667085` | `#8793A8` | placeholders |
| `disabled` | `--disabled` | `#98A1B2` | `#56627A` | disabled text |
| `onAccent` | `--on` | `#FFFFFF` | `#0B1220` | text on the accent |

**Accent**

| Token | Web variable | Light | Dark | Use |
|---|---|---|---|---|
| `accentPrimary` | `--acc` | `#1F5FD1` | `#6EA8FF` | actions, selection |
| `accentPressed` | `--accp` | `#1B52B8` | `#8CBBFF` | pressed accent |
| `accentDisabled` | `--acc-off` | `#B9CBEF` | `#2A3F66` | disabled accent fill |
| `accentSoft` | `--acc2` | `#E7EEFC` | `#17264A` | tint behind accent text |
| `accentSecondary` | `--sec` | `#0F6E66` | `#4FD1C5` | badges |

**Money and states**

| Token | Web variable | Light | Dark | Use |
|---|---|---|---|---|
| `income` | `--pos` | `#17714A` | `#6FD3A0` | money in |
| `expense` | `--ink` | `#0F172A` | `#F1F5F9` | money out: neutral |
| `transfer` | `--transfer` | `#52627A` | `#9DB0CC` | between your own accounts |
| `warning` | `--warn` | `#8C4B00` | `#EFC06A` | 75 to 99% of a budget |
| `overBudget` | `--over` | `#A8432F` | `#F29A85` | over budget |
| `destructive` | `--neg` | `#B23B2E` | `#F2917F` | delete, errors |
| `information` | `--info` | `#0369A1` | `#38BDF8` | notes |


### 3.3 Category colours

Eight hues, searched so that the closest pair stays apart under normal, protan and deutan vision. The icon circle is the same hue at 14% over the card. Gym shares Health; Financial and Other are neutral.

| Category | Light | Light circle | Contrast | Dark | Dark circle | Contrast |
|---|---|---|---|---|---|---|
| Food & Dining | `#8C2F12` | `#EFE2DE` | 6.6 | `#E59754` | `#322F33` | 5.6 |
| Transport | `#2D7FB5` | `#E2EDF5` | 3.7 | `#9EDDED` | `#283949` | 7.9 |
| Shopping | `#871C45` | `#EEDFE5` | 7.2 | `#D2629A` | `#2F283D` | 4.0 |
| Bills | `#A67C00` | `#F3EDDB` | 3.3 | `#F0DC9D` | `#34393E` | 8.6 |
| Housing | `#1D3888` | `#DFE3EE` | 8.3 | `#8E86EE` | `#262D49` | 4.4 |
| Health | `#1F7F7B` | `#E0EDED` | 4.0 | `#A1DBBF` | `#293842` | 7.7 |
| Family & Personal | `#A9604A` | `#F3E9E6` | 3.9 | `#C9807A` | `#2E2C39` | 4.5 |
| Entertainment | `#913FDC` | `#F0E4FA` | 4.4 | `#B996E3` | `#2C2F47` | 5.3 |
| Financial, Other | `#5F6776` | `#E9EAEC` | 4.7 | `#A0A9B8` | `#283141` | 5.5 |

Closest pairs (CIE76 difference, higher is further apart; about 10 is clearly different): light: normal 23, protan 20, deutan 19; dark: normal 19, protan 16, deutan 21.

### 3.4 Contrast

| Pair | Light | Dark |
|---|---|---|
| Amounts and titles on card | 17.9 : 1 | 15.2 : 1 |
| Text on canvas | 16.0 : 1 | 17.1 : 1 |
| Secondary text on card | 7.5 : 1 | 7.5 : 1 |
| Placeholder on card | 5.0 : 1 | 5.4 : 1 |
| Accent text on card | 5.8 : 1 | 6.9 : 1 |
| Button label on accent | 5.8 : 1 | 7.8 : 1 |
| Income on card | 6.0 : 1 | 9.1 : 1 |
| Transfer on card | 6.2 : 1 | 7.6 : 1 |
| Warning on card | 6.7 : 1 | 9.9 : 1 |
| Over budget on card | 6.0 : 1 | 7.7 : 1 |
| Destructive on card | 5.9 : 1 | 7.3 : 1 |

Primary text and amounts meet **AAA** on cards in both modes. Body text, states and accent text meet **AA** (4.5:1). Category glyphs meet 3:1 on their circles. Disabled colours are exempt by the standard and are not used for information.

### 3.5 Two alternatives (not applied)

**Deep Slate & Mint.** Quieter and greener: growth and savings lead. Weaker separation between accent and income.

| Token | Light | Dark |
|---|---|---|
| Canvas | `#F3F6F5` | `#0D1515` |
| Card | `#FFFFFF` | `#162221` |
| Text | `#12201F` | `#EAF4F2` |
| Secondary | `#4A5B59` | `#9FB5B1` |
| Accent | `#0F6B5C` | `#5EE0C0` |
| Accent soft | `#DDF0EA` | `#143A33` |
| Income | `#2E7031` | `#A0D98A` |
| Warning | `#8A5300` | `#EDC072` |
| Over budget | `#A8432F` | `#F29C88` |

**Warm Editorial Paper.** Paper and ink: the warmest and most personal. Less like a bank.

| Token | Light | Dark |
|---|---|---|
| Canvas | `#F7F3EC` | `#15120E` |
| Card | `#FFFDF9` | `#201B15` |
| Text | `#221C16` | `#F4EDE2` |
| Secondary | `#5E5346` | `#B8AB99` |
| Accent | `#7A4B1E` | `#E0A96D` |
| Accent soft | `#F0E4D4` | `#3A2A18` |
| Income | `#2F6B45` | `#8FCFA0` |
| Warning | `#855300` | `#E8C170` |
| Over budget | `#A23E2A` | `#EF9A85` |

Text, accent and state pairs in both alternatives are at least 5.4 : 1.

---

## 4. Type, spacing, shape

### 4.1 Type

The web app uses Inter and falls back to SF Pro. A native app should use SF Pro with the Dynamic Type styles shown. All amounts and percentages use tabular figures (`.monospacedDigit()`).

| Role | Web size / weight | Line | SwiftUI |
|---|---|---|---|
| Spending figure | 30 / 700 | 1.1 | `.largeTitle.bold()` |
| Net worth figure | 30 / 700 | 1.1 | `.largeTitle.bold()` |
| Screen title | 30 to 32 / 700 | 1.1 | `.largeTitle.bold()` |
| Sheet title | 17 / 600 | 1.3 | `.headline` |
| Section header | 13 / 500, secondary | 1.3 | `.footnote.weight(.medium)` |
| Card total | 20 / 600 | 1.3 | `.title3.weight(.semibold)` |
| Row title | 15 / 500, up to 2 lines | 1.4 | `.subheadline.weight(.medium)` |
| Row amount | 15 / 400, tabular, right aligned, never wraps | 1.4 | `.subheadline` |
| Metadata | 12.5 / 400, secondary | 1.35 | `.caption` |
| Micro label | 11.5 / 400 (nothing below 10) | 1.4 | `.caption2` |
| Amount entry | 44 / 700 | 1.1 | `.system(size: 44, weight: .bold)` scaled |

**Dynamic Type:** the web app uses fixed sizes and does not follow the iPhone text-size setting. Support up to XXXL is **Native only**; rows already wrap instead of truncating.

### 4.2 Spacing and shape

| Token | Value |
|---|---|
| Base grid | 8 pt, with 4 pt for tight pairs |
| Screen side padding | 16 pt |
| Card padding | 14 × 16 pt |
| Between cards | 10 to 12 pt |
| Row height | at least 52 pt |
| Touch target | at least 44 pt |
| Tab bar | 56 pt plus the home-indicator inset |
| Header top | safe area (53 pt on iPhone 15 Home Screen), 8 pt in Safari |
| Radius: card | 16 |
| Radius: control, input | 12 |
| Radius: sheet (top) | 24 |
| Radius: chip | pill |
| Radius: icon tile | 10 |
| Elevation: card | 0 1 2 pt at 6% black in light; none in dark (the surface colour separates it) |
| Elevation: sheet | 0 −10 32 pt at 20% |
| Elevation: toast | 0 10 30 pt at 25% |
| Hairline | 0.5 pt `separator` |

---

## 5. Navigation and screens

### 5.1 Tab bar

| Tab | Glyph (web) | SF Symbol | Active | Inactive |
|---|---|---|---|---|
| Home | house | `house.fill` / `house` | accent | secondary text |
| Transactions | list | `list.bullet` | accent | secondary text |
| **+** (centre) | plus | `plus` | 56 pt accent circle, raised 34 pt | pulses before the first entry |
| Investments | chart-pie | `chart.pie` | accent | secondary text |
| Analytics | chart-column | `chart.bar` | accent | secondary text |
| Profile | circle-user-round | `person.crop.circle` | accent | secondary text |

Labels are 10.5 pt. No badges on tabs. Selecting a tab gives a light tap. **+** presents the Add sheet (slide up 340 ms, `cubic-bezier(.2,.8,.2,1)`).

### 5.2 State matrix for buttons

| Control | Default | Pressed | Selected | Disabled | Busy |
|---|---|---|---|---|---|
| Primary button | accent fill, `onAccent` text, 46 pt | scale 97%, 82% opacity | — | 40% opacity | saving is instant; no spinner |
| Secondary button | soft accent fill, accent text | scale 97% | — | 40% opacity | — |
| Destructive button | 13% red fill, red text | scale 97% | — | 40% opacity | — |
| Sheet Save | accent text, semibold | 82% opacity | — | 40% opacity, **still tappable**: shakes the amount and says why | sheet closes; a second tap is ignored |
| Chip | card fill | scale 97.5% | accent fill, small bounce | — | — |
| Segment (Expense / Income / Transfer) | plain | — | sliding pill; label in the type colour | — | — |
| Tab | secondary text | scale 97.5% | accent | — | — |
| **+** | accent circle | scale 92% | — | — | — |
| Switch | grey track | — | accent track | 40% opacity | — |
| List row | card | pressed tint, scale 97.5% | check mark in multi-select | — | — |
| Quick-add pill | card fill | scale 97.5% | — | hidden when there is nothing to offer | — |

### 5.3 Screen A: Home

**Order:** greeting header (search, customise) → one-time banner → quick links → month switcher → spending card → Income and Saved tiles → quick-add pills → net worth card → Where it went → Recent transactions. Sections can be reordered and hidden in Customise.

| Element | Tap | Other | Haptic |
|---|---|---|---|
| ‹ › | previous / next month (next is disabled in the current month) | — | — |
| Spending card | spending breakdown sheet | — | — |
| Income / Saved tiles | their detail sheets | — | — |
| Quick-add pill | Add sheet filled with that entry; nothing saves until Save | row scrolls sideways | — |
| Recent row | detail | swipes, below | on release |
| Net worth columns | Accounts, Investments or what is owed | the rest of the card opens Net worth; the eye hides amounts | — |

**Spending card:** "Spent this month", the amount, a 6 pt bar against your usual month, then days gone, the usual month and the number of transactions. No budget figures.

**Net worth card:** a surface card like the others. Figure, change this month, a hairline, then one column each for Bank and Cash, Investments, Other assets (when any) and Loans and dues; four make two rows. No gradient.

| State | What shows |
|---|---|
| No transactions | Get started list; no spending card |
| Past month | label "Spent in the month" |
| No earlier months | "no earlier months yet" |
| Fewer than 3 repeats | no quick-add pills |
| Nothing owed | no Loans and dues column |
| Amounts hidden | masked figures everywhere |
| Loading | none: data is on the device |

**Row gestures**

| Gesture | Result |
|---|---|
| Swipe left under 80 pt | springs back |
| Swipe left 80 to 200 pt | Edit and Delete stay open; touch elsewhere to close |
| Swipe left past 200 pt | deletes; toast with Undo for 5 s |
| Swipe right past 80 pt (not from the screen edge) | opens a copy dated today |
| Swipe from the left edge | back |
| Family entries | swipes explain to edit them from Family |

Month-to-month swiping on the whole screen is **Proposed**: it would clash with row swipes and the sideways chip rows.

### Transactions: calendar view

**Transactions › Calendar** (beside List and Timeline). One month, Monday first, with each day's spending under its date (expenses only; 12.4K / 1.3L when large). Below the grid: spent this month, average per day, days with no spending. Tapping a date lists that day's expenses. The month switcher is shared with Timeline. Hidden balances show as dots. **Built.**

### 5.4 Screen B: Add or edit transaction

**Order:** Cancel · title → type switch → amount → quick categories → title and category → account and method → Today / Yesterday and date → **More details** (time, one-time, repeats, tags, note; open when the entry has tags or a note) → receipt. **Save** (and, for a new entry, Save and add another) stays in a bar at the bottom of the sheet.

| Part | Rules | Status |
|---|---|---|
| Keyboard | the system number keyboard; on a phone nothing is focused when the form opens, so it appears only when you tap the amount | Built |
| Amount | Indian grouping shown under it from ₹1,000; type colour for income and transfer | Built |
| Category | up to 6 most used as chips, plus the full list and "New category…"; suggested from the title | Already there |
| Title | required; offers titles used before and fills from the last one without overwriting what you typed | Already there |
| Date | Today, Yesterday or calendar; up to a year ahead | Already there |
| Save | see state matrix; possible duplicates ask "Save anyway?" | Already there |
| Cancel, backdrop, drag down, Esc | close at once when unchanged; otherwise "Discard changes?" (Keep editing · Discard) | Built |
| After saving | sheet closes; toast "Expense saved · ₹X" with Undo | Already there |

| Problem | Message |
|---|---|
| No amount | "Enter amount." and the amount shakes |
| Under ₹1 | "Amount must be at least ₹1." |
| Negative (typed or pasted) | "Amount can’t be negative." |
| No title | "Add a title, like the merchant name." |
| Bad date | "Choose a valid date." |
| Transfer to the same account | "Choose a different account to transfer to." |

A receipt photo is stored on the device and included in backups. **Already there.**

### 5.5 Screen C: Transaction detail

Amount, title, category, account, method, date and time, tags, note, reference, receipt. **Edit** (top right), **Duplicate**, **Rule**, **Delete** (confirm, then Undo), and other entries from the same merchant. Missing fields are not shown. Sharing one entry is **Proposed**. **Already there.**

### 5.6 Screen D: Analytics

Month, Year, Lifetime and Custom; category filter; figures; highest expense; trend against last month; category donut; payment methods. Tapping a slice or row filters. Week view and per-category change against the previous period are **Proposed**.

| State | What shows |
|---|---|
| No data | dashed box: "Nothing to chart yet" or "Not enough data yet" |
| One month only | "History builds up as you keep using Finora" |
| Custom range with end before start | inline error |

### 5.7 Screen E: Search and filter

Live search across merchant, category, amount and tag. Filter sheet: type, date shortcuts, amount range, categories, methods, accounts, tags. It works on a draft and shows "Show N"; applied filters are removable chips with Clear all. **Already there.** A count badge on the Filters chip and hiding the keyboard on scroll are **Proposed**.

### 5.8 Screen F: Settings, budgets, categories

| Area | Contents | Status |
|---|---|---|
| Appearance | System, Light, Dark | Already there |
| Security | App lock, Face ID, auto-lock time, passcode, lock now | Already there |
| Haptics | on / off | Built |
| Money | number format, financial year, budget start day, savings target | Already there |
| Categories | add with icon and colour, rename, delete with confirmation | Already there |
| Budgets | per category, carry-over, suggestions | Already there |
| Data | backup and restore, export CSV / Excel / JSON, error log | Already there |
| Delete all data | two confirmations | Already there |

---

## 6. Charts

| Chart | Look | Interaction |
|---|---|---|
| Usual-month bar | 6 pt pill in the accent; sweeps in on launch | tap the card for details |
| Donut | 18 pt ring, 2.5 pt gaps, centre total; past 7 entries, the 6 largest plus a neutral "Everything else" | tap a slice or legend row: it grows to 24 pt, others dim to 30%, light tap |
| Bars | 6 pt rounded tops, dashed gridlines; on Home, budget and investment history, earlier months at 50%; coral when over budget | tap shows a tooltip; where the chart filters, others dim to 30% |
| Line | 2 pt smooth curve that never overshoots, 15% → 0% fill, 6 pt end dot, dashed comparison line | tap a point for a tooltip |
| Empty | dashed rounded box with one line saying what will appear | — |

- **Rounded donut caps** were not used: on an 18 pt ring they cover small slices.
- **Skeletons** are not needed: nothing loads over a network.
- **Dark mode** uses the lighter category values and keeps the gaps so slices never merge.
- **VoiceOver:** bar and line charts carry a label; values are reachable in the legend rows and lists beside them. Per-point reading is **Native only** (`AXChartDescriptor`).
- Dragging a finger across a chart to scrub is **Proposed**.

---

## 7. Motion, feedback and edge cases

### 7.1 Timings

| Motion | Length and curve |
|---|---|
| Sheet in | 340 ms `cubic-bezier(.2,.8,.2,1)` |
| Sheet out | 240 ms `cubic-bezier(.4,0,1,1)` |
| Screen push | existing slide |
| Segment pill | 250 ms, slight spring |
| Chip bounce | 250 ms |
| Amount shake | 350 ms, ±8 pt |
| Row spring back | 200 ms |
| Press feedback | 120 ms |
| Toast in | 300 ms |
| Reduce Motion | animations and transitions are effectively instant; launch is a 150 ms fade |

### 7.2 Haptics

Light taps on tabs, **+**, switches, segments, back, category and date chips, chart slices, unlock, a committed swipe, a sheet dismissed by drag and a refused Save. A web app can only ask for one light tap, through a switch control, and iOS may ignore it. Named types (selection, success, warning) are **Native only**. Settings → Haptics turns them off.

### 7.3 Toasts

Above the tab bar. Plain: 2.6 s. With Undo: 5 s, and only the button acts. Update offer: 30 s, whole toast acts. Swipe down or sideways to dismiss. One at a time.

### 7.4 Edge cases

| Case | Behaviour | Status |
|---|---|---|
| Offline | everything works; the app is cached and data is local. No banner | Already there |
| Double tap on Save | the sheet stops taking touches as it closes | Built |
| Very large amounts | large figures can show as L or Cr; absurd values are refused | Already there |
| Long titles and notes | titles wrap to two lines; notes wrap fully | Already there |
| Keyboard open | the sheet shrinks above it; tab bar and + hide | Already there |
| Storage full | a message stays up and opens Backup | Already there |
| Midnight while open | picked up when you next return after 60 s away | Built |
| Pull to refresh | redraws and checks for an app update | Already there |

---

## 8. SwiftUI colours

### 8.1 Asset naming

- One colour set per token, named exactly as the Swift constant: `backgroundPrimary`, `textSecondary`, `categoryFood`.
- Group folders **without** namespaces: `Surface/`, `Text/`, `Accent/`, `Money/`, `State/`, `Category/`, `Data/`.
- Each set has an **Any** (light) and a **Dark** value in sRGB. Add High Contrast variants later.
- Views use names only. No hex in a view.
- Icon circles: the category colour at `.opacity(0.14)`.

If you keep colours in code instead of the asset catalog, paste the file below (it is also at `swift/FinoraColors.swift`).

### 8.2 Code

```swift
//
//  FinoraColors.swift
//
//  Finora's semantic colours for SwiftUI, with light and dark appearances. The values match the web app
//  (src/styles/base/colors.css). Views use these names and never a hex value.
//

import SwiftUI
import UIKit

extension UIColor {
    /// An opaque sRGB colour from 0xRRGGBB.
    convenience init(rgb: UInt32) {
        self.init(
            red: CGFloat((rgb >> 16) & 0xFF) / 255,
            green: CGFloat((rgb >> 8) & 0xFF) / 255,
            blue: CGFloat(rgb & 0xFF) / 255,
            alpha: 1
        )
    }
}

extension Color {
    /// A colour that follows the appearance: one value for light mode, one for dark mode.
    private static func dynamic(light: UInt32, dark: UInt32) -> Color {
        Color(uiColor: UIColor { traits in
            UIColor(rgb: traits.userInterfaceStyle == .dark ? dark : light)
        })
    }

    /// A see-through colour, with its own opacity in each appearance.
    private static func faded(light: UInt32, _ lightAlpha: CGFloat, dark: UInt32, _ darkAlpha: CGFloat) -> Color {
        Color(uiColor: UIColor { traits in
            traits.userInterfaceStyle == .dark
                ? UIColor(rgb: dark).withAlphaComponent(darkAlpha)
                : UIColor(rgb: light).withAlphaComponent(lightAlpha)
        })
    }

    /// A colour that is the same in both appearances.
    private static func fixed(_ rgb: UInt32) -> Color {
        Color(uiColor: UIColor(rgb: rgb))
    }

    // MARK: Primary accent
    static let accentPrimary = dynamic(light: 0x1F5FD1, dark: 0x6EA8FF) // buttons, active tabs, key highlights
    static let accentPressed = dynamic(light: 0x1B52B8, dark: 0x8CBBFF)
    static let accentSoft = dynamic(light: 0xE7EEFC, dark: 0x17264A) // tinted background behind accent text
    static let onAccent = dynamic(light: 0xFFFFFF, dark: 0x0B1220) // text and icons on accentPrimary

    // MARK: Secondary accent
    static let accentSecondary = dynamic(light: 0x0F6E66, dark: 0x4FD1C5) // badges, subtle highlights
    static let accentSecondarySoft = dynamic(light: 0xDDF1EF, dark: 0x103234)

    // MARK: Backgrounds
    static let backgroundPrimary = dynamic(light: 0xF2F2F7, dark: 0x0B1220) // screen canvas
    static let surface = dynamic(light: 0xFFFFFF, dark: 0x151E2E) // cards, grouped lists, sheets
    static let surfaceRaised = dynamic(light: 0xF4F5F9, dark: 0x1B2739)
    static let fill = dynamic(light: 0xE9EBF0, dark: 0x1E2A3D) // text fields, progress tracks
    static let separator = dynamic(light: 0xE2E4EA, dark: 0x26334A)

    // MARK: Text
    static let textPrimary = dynamic(light: 0x0F172A, dark: 0xF1F5F9)
    static let textSecondary = dynamic(light: 0x4B5568, dark: 0xA3AEC0)
    static let textTertiary = dynamic(light: 0x667085, dark: 0x8793A8)

    // MARK: States
    static let success = dynamic(light: 0x17714A, dark: 0x6FD3A0)
    static let warning = dynamic(light: 0x8C4B00, dark: 0xEFC06A)
    static let destructive = dynamic(light: 0xB23B2E, dark: 0xF2917F)
    static let information = dynamic(light: 0x0369A1, dark: 0x38BDF8)
    static let destructiveFill = dynamic(light: 0xB23B2E, dark: 0xB54839) // solid fill under white text

    // MARK: Money meaning
    static let income = dynamic(light: 0x17714A, dark: 0x6FD3A0)
    static let expense = dynamic(light: 0x0F172A, dark: 0xF1F5F9) // spending is neutral, not red
    static let transfer = dynamic(light: 0x52627A, dark: 0x9DB0CC)
    static let overBudget = dynamic(light: 0xA8432F, dark: 0xF29A85)

    // MARK: Controls and tracks
    static let track = dynamic(light: 0xE6E9F0, dark: 0x23304A) // progress and chart tracks
    static let disabled = dynamic(light: 0x98A1B2, dark: 0x56627A)
    static let accentDisabled = dynamic(light: 0xB9CBEF, dark: 0x2A3F66)

    // MARK: Overlays
    static let pressedTint = faded(light: 0x0F172A, 0.06, dark: 0xFFFFFF, 0.07) // row highlight
    static let privacyBlurTint = faded(light: 0xF2F2F7, 0.72, dark: 0x0B1220, 0.72) // behind ultraThinMaterial

    // MARK: Spending categories (icon circle: the same colour at 14% opacity)
    static let categoryFood = dynamic(light: 0x8C2F12, dark: 0xE59754)
    static let categoryTransport = dynamic(light: 0x2D7FB5, dark: 0x9EDDED)
    static let categoryShopping = dynamic(light: 0x871C45, dark: 0xD2629A)
    static let categoryBills = dynamic(light: 0xA67C00, dark: 0xF0DC9D)
    static let categoryHousing = dynamic(light: 0x1D3888, dark: 0x8E86EE)
    static let categoryHealth = dynamic(light: 0x1F7F7B, dark: 0xA1DBBF)
    static let categoryFamily = dynamic(light: 0xA9604A, dark: 0xC9807A)
    static let categoryFun = dynamic(light: 0x913FDC, dark: 0xB996E3)
    static let categoryNeutral = dynamic(light: 0x5F6776, dark: 0xA0A9B8)

    // MARK: Data identity (categories, asset classes, chart slices)
    static let dataBlue = dynamic(light: 0x2F6FD0, dark: 0x6EA8FE)
    static let dataIndigo = dynamic(light: 0x4F46E5, dark: 0x9AA0FF)
    static let dataPeriwinkle = dynamic(light: 0x5C6BC0, dark: 0xAAB4F0)
    static let dataViolet = dynamic(light: 0x6E56CF, dark: 0xB4A0F5)
    static let dataLavender = dynamic(light: 0x8257B5, dark: 0xC9A8F0)
    static let dataPurple = dynamic(light: 0x9B47B8, dark: 0xD693EA)
    static let dataPink = dynamic(light: 0xC2397A, dark: 0xF58DBB)
    static let dataRose = dynamic(light: 0xA9507F, dark: 0xE8A0C8)
    static let dataRed = dynamic(light: 0xC8352C, dark: 0xFF8A80)
    static let dataOrange = dynamic(light: 0xC2541F, dark: 0xFF9B6A)
    static let dataAmber = dynamic(light: 0xA96A12, dark: 0xE8B15C)
    static let dataGold = dynamic(light: 0x96720A, dark: 0xF0C43C)
    static let dataBrown = dynamic(light: 0x8C6A3B, dark: 0xCFA873)
    static let dataTaupe = dynamic(light: 0x7C7262, dark: 0xBDB3A2)
    static let dataGreen = dynamic(light: 0x2F7D46, dark: 0x7BD694)
    static let dataEmerald = dynamic(light: 0x12804A, dark: 0x4ADE9A)
    static let dataTeal = dynamic(light: 0x0E7C86, dark: 0x4FD1C5)
    static let dataCyan = dynamic(light: 0x1F7499, dark: 0x63C3EE)
    static let dataSteel = dynamic(light: 0x46708E, dark: 0x8FB7D3)
    static let dataNavy = dynamic(light: 0x27457A, dark: 0x8FB0EA)
    static let dataSlate = dynamic(light: 0x6B7280, dark: 0xA0A9B8)
}

extension LinearGradient {
    /// The brand gradient: app logo, profile avatar.
    static let brand = LinearGradient(
        colors: [Color(uiColor: UIColor(rgb: 0x1A4DAE)), Color(uiColor: UIColor(rgb: 0x2E6FD6))],
        startPoint: .topLeading,
        endPoint: .bottomTrailing
    )
}

// MARK: - Components that use the tokens

/// The main action button: accent fill, readable label in both appearances, dimmed while pressed.
struct PrimaryButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.headline)
            .foregroundStyle(Color.onAccent)
            .frame(maxWidth: .infinity, minHeight: 50)
            .background(
                configuration.isPressed ? Color.accentPressed : Color.accentPrimary,
                in: RoundedRectangle(cornerRadius: 12, style: .continuous)
            )
    }
}

/// A card or grouped-list surface.
struct SurfaceCard: ViewModifier {
    func body(content: Content) -> some View {
        content
            .padding(16)
            .background(Color.surface, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
    }
}

extension View {
    func surfaceCard() -> some View { modifier(SurfaceCard()) }
}
```
