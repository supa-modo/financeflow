# FinanceFlow — Mobile Personal Finance & Wealth Tracker

**Document type:** Product requirements and implementation proposal  
**Version:** 1.0 — 29 October 2026  
**Target platforms:** Android and iOS  
**Primary currency:** Kenya shillings (KES)  
**Approach:** Manual-first; optional integrations may be considered later

## 1. Executive summary

FinanceFlow is a private, mobile-first personal finance application that gives users a consolidated view of where their money is held, how balances change over time, and which bills and financial obligations are approaching. Its defining feature is a low-friction manual balance check-in rather than mandatory bank integrations or exhaustive daily expense entry.

The product combines **Accounts**, **Balance Check-ins and Activity**, **Recurring Bills**, **Reminders and Monthly Planning**, and **Financial Insights** in a single application. It is intended to answer five practical questions:

1. How much money do I currently have, and where is it held?
2. Which of my balances have gone up or down since the last check?
3. Was a change income, spending, a transfer, investment growth, or an unexplained adjustment?
4. What bills are coming due, what have I already paid, and how much should I put aside?
5. How have my finances changed over weeks, months, and years?

**Success criterion:** It takes seconds to review holdings, less than a minute to update a balance, and a few taps to record and review a recurring bill.

## 2. Existing codebase findings

The uploaded project already contains a React/Vite web client and Node/Express/TypeScript API backed by PostgreSQL and Sequelize. Existing domain models cover `FinancialSource`, `FinancialSourceUpdate`, `NetWorthEvent`, and `User`. It has authentication, account CRUD, dated balance snapshots, dashboards, charts, and profile settings. Account type enums include bank accounts, M-Pesa, money market funds, SACCO, stocks, cash, and other.

### Reuse

- Retain the PostgreSQL database and the general Express/TypeScript API structure, after security and data-integrity review.
- Preserve and migrate existing account and balance update records.
- Reuse financial domain concepts, authentication flows after hardening, date/currency formatting logic, and any useful calculation utilities.
- Use the old React app as a behavioral/UI reference, **not** as a direct source of React Native visual components.

### Existing gaps and risks to resolve

- Reports include **hard-coded sample spending and income data** (`src/pages/Dashboard/components/ReportsComponent.jsx`); real transaction reporting is not yet implemented.
- Frontend `createFinancialSource` sends `color_code` and `is_active`, while backend creation/update handlers expect `colorCode` and `isActive`. Frontend also does not send `initialBalance` in this flow; data contracts require alignment.
- Net worth is currently essentially the sum of balances on active sources. It is not a true assets-minus-liabilities calculation until liability tracking exists.
- The historical net-worth endpoint builds series from updates within the selected window and omits the last known balances immediately before the window; trends can understate balances at the beginning of a period.
- Net-worth events are recorded when balances are added but not consistently rebuilt when existing balance updates are edited or deleted. Derived values can become stale.
- Authentication tokens are stored in browser localStorage. For native mobile, use a secure device credential store and a deliberate token refresh/revocation strategy.
- Password-reset token values are logged by the backend; remove token logging and review all sensitive financial logging.
- `sequelize.sync({ alter: true })` runs in `syncModels`, called at startup even in production. Replace production schema alterations with tracked migrations and backups.
- The profile screen has notification preferences, but no production-ready recurring bill engine, due-date scheduler, or actual bill notifications.

These are findings from **static code inspection**, not from running the app against a live database or production service.

## 3. Product principles

- **Manual-first:** Users are never required to connect financial institutions or provide banking passwords.
- **Accounts before transactions:** It should be useful even when the only entered information is periodic account balances.
- **Financial accuracy:** Balance changes do not automatically mean income or expenses; avoid transfer double-counting.
- **Context and freshness:** Show the date of each last checked balance and flag stale entries.
- **Simple, professional mobile UX:** Short forms, minimal clutter, a calm light theme, and quick actions.
- **Privacy:** User-specific access controls, secure authentication, backup, and exports.
- **Kenyan context:** KES and Africa/Nairobi timezone by default; M-Pesa, banks, MMFs, SACCOs, and cash as first-class options.

## 4. Core feature specifications

### 4.1 Accounts and financial holdings

Users can create, edit, archive, and categorize as many money locations as needed. Suggested account types: Mobile Money, Bank Account, Money Market Fund, SACCO, Cash, Stocks/Investments, Fixed Deposit, and Other. Categories should be configurable; users may add custom categories and account labels. Include institution, account nickname, currency, optional notes, last updated date, include-in-total flag, and optional savings purpose. **Never require a full bank account number or login credentials.**

Show totals by category and by account, and distinguish **liquid/accessible** balances from invested or restricted holdings. Allow custom grouping and sorting. An archived account should retain its historical snapshots, bills, and transactions instead of deleting financial history.

If liabilities are added later, label the current metric **Total Tracked Funds** or **Tracked Assets** and reserve **Net Worth** for assets minus liabilities. Never count virtual bill reserves or savings goals as additional assets.

### 4.2 Balance check-ins and reconciliation

An account detail screen offers a **Update Balance** action. Enter the observed balance and effective date (default today), optionally a note. Present previous verified balance, updated balance, and signed difference.

The proposed classification options are **Unclassified**, **Money In**, **Expense**, **Transfer**, **Investment Return / Valuation Change**, and **Correction**. Allow splitting a difference into multiple categories with amounts that sum to the observed variance. Offer user-defined categories such as Salary, Food, Transport, Utilities, Fees, and Interest. **Do not automatically label decreases as expenses or increases as income.**

Important distinction: an observed balance snapshot is different from a transaction. Where users have entered known transactions since the previous check, compute **expected balance = previous verified balance + signed known activity**; only the remaining difference is unexplained. Classifying that remaining difference can generate adjustment activity *once*, linked to the snapshot. It must not duplicate an already recorded payment.

**Example A — simple:** M-Pesa balance changes from KES 8,500 to KES 6,900. Present **KES -1,600**. The user can classify KES 1,200 as Internet Bill and KES 400 as Other Spending, or leave it unclassified.

**Example B — known activity:** Previous M-Pesa check-in KES 8,500; a KES 1,200 bill payment was already entered; expected balance KES 7,300. Actual check-in KES 6,900. Only **KES -400** is new unexplained activity.

**Example C — transfer:** KES 10,000 moved from a bank to an MMF. Both accounts update, but consolidated tracked funds do not increase by KES 10,000. Only fees, interest, and market changes affect the consolidated amount.

Keep immutable or auditable snapshots with corrections, meaningful effective dates, chronological ordering, and a well-defined approach for backdated edits. Do not delete historical context to make a chart fit.

### 4.3 Recurring bills

Users create recurring bill templates, e.g. Rent, Internet, Electricity, Water, Loan Repayment, Insurance, Streaming, School Fees, or custom bill. Each template supports:

- Title, category, description, optional provider/reference, and preferred payment account.
- Fixed expected amount or variable estimated amount.
- Currency, first due date, recurrence (weekly, monthly, quarterly, yearly, custom), and optional end date.
- Custom reminder offsets (e.g. 7 days, 3 days, due date), optional reminders after overdue, and notification preference.
- Active, paused, or archived status.

Generate a **bill occurrence** for each due cycle. Each occurrence has its own expected amount, actual amount, due date, and status: Upcoming, Due, Partially Paid, Paid, Overdue, Skipped, or Waived. Support multiple payment records per occurrence and store payment date, amount, account, reference, and note.

A variable electricity bill might be estimated at KES 2,500 and actually paid at KES 2,150. Preserve the estimate and actual payment so the app can improve next month's estimate and show the variance. Do not rewrite historical occurrences when the recurring template changes.

Bill payment should create **one linked expense activity** when recorded as paid from a tracked account. Depending on whether the app maintains posted transactions or only observed balances, the balance is either updated predictively or reconciled at next check-in; do not subtract the same amount twice.

### 4.4 Monthly bill planning and reserves

Show a monthly view with **Expected Bills**, **Paid**, **Remaining**, **Overdue**, and **Next Due**. Provide a breakdown by bill/category, and allow upcoming months' estimates. Display the month-to-month trend in actual bill costs.

Support an optional **Set Aside** plan: for monthly bills use expected monthly payments; for annual bills show a monthly equivalent (annual estimate divided by 12), or a remaining-months plan if a payment is approaching. Show **required set-aside**, **already earmarked**, and **remaining to earmark**. Virtual earmarked sums are allocations of existing money, not additional balances. For truly separated funds, users can move money to a dedicated tracked account and record a transfer.

**Illustrative scenario:** Rent KES 15,000, Internet KES 2,500, Electricity KES 2,000, and an annual insurance bill KES 24,000. Typical monthly allocation is KES 21,500 (15,000 + 2,500 + 2,000 + 2,000 insurance equivalent), before any catch-up adjustments.

### 4.5 Reminders and alerts

An upcoming-bills dashboard and calendar must work even when notification permissions are disabled. Offer device-local scheduled reminders for bills already known to the app. Optional server-scheduled push reminders may improve support across devices and when schedules change. Always re-schedule future notifications when bills are added, edited, paid, skipped, or paused. Suppress duplicate reminders after a bill is paid. Allow notification preferences and sensible privacy-preserving lock-screen wording.

Offer optional **balance freshness reminders** (e.g. every 7/14/30 days for an account not recently verified), a monthly financial review reminder, and a summary of bills due this week. Notification delivery depends on mobile OS settings, device battery policies, permissions, and network access for push; it must not be the sole source of truth.

### 4.6 Activity, insights, and optional goals

An Activity feed shows confirmed income, expenses, transfers, investment returns, corrections, linked bill payments, and unclassified changes. Filter by date, account, or category. Include an account-level balance history and whole-portfolio trends, with conspicuous labels identifying **observed snapshots** versus **recorded transactions**.

Insights include: asset allocation by account type, growth over time, money in vs out **only for classified activity**, recurring bill estimate vs actual, upcoming bill burden, and account freshness. Incomplete classifications should never be silently presented as complete expense analytics.

Savings targets, debt tracking, richer budgets, account integrations, shared accounts, statement imports, and OCR are enhancements for later phases, not requirements for the first launch.

## 5. Mobile experience and navigation

**Design direction:** light, spacious, premium but restrained. Mostly white or off-white backgrounds, slate typography, one confident accent (e.g. deep teal or medium navy), subtle positive/negative states, clear typography, and chart accents used sparingly. Avoid dark dashboard congestion and excessive cards/gradients. Money values must be legible and optionally hideable.

**Bottom navigation:** **Home · Accounts · Bills · Insights**. Place a small **+ Quick Action** affordance for Update Balance, Record Activity, Transfer, Add Account, and Add Bill. Profile and settings are accessible from the Home header.

1. **Onboarding & setup:** KES, optional starter accounts, initial balances, reminder permissions and privacy settings.
2. **Home:** Total Tracked Funds, last reviewed, group summaries, bills due soon, required monthly allocation, latest activity, and quick actions.
3. **Accounts:** Searchable, grouped accounts with current value, last verified date, and up/down movement.
4. **Account detail:** Current value, history graph, dated check-ins, optional activity, and update balance button.
5. **Update balance + review:** Numeric entry, difference preview, classification, split, confirmation.
6. **Bills:** This month's expected/paid/remaining, overdue highlights, upcoming list, and calendar toggle.
7. **Bill detail:** recurring settings, next occurrence, payment action, historical occurrence list, estimate/actual chart.
8. **Add/Edit bill:** Guided short form for cost, schedule, recurrence, reminder policy, payment account.
9. **Record payment:** Date, amount, optional part-payment, paying account, note/reference.
10. **Activity:** chronological feed, filters, unclassified changes, transfer creation.
11. **Insights:** true breakdowns, snapshot trends, bill trends, savings allocation, export.
12. **Settings:** Profile, currency/timezone, notification schedules, privacy, biometrics, backup/export, account management.

## 6. Recommended data model

Reuse and migrate the existing tables where practical. Proposed new/updated domain entities:

| Entity | Purpose |
|---|---|
| `users` | Identity, preferences, timezone |
| `account_categories` | System categories and custom user-defined categories |
| `accounts` | Financial institutions/locations, include-in-total, active/archive flags |
| `balance_snapshots` | Observed balances with effective date and audit metadata |
| `activity_categories` | Income/expense/change classifications |
| `activities` | Financial movements, linked reconciliation or bill entries |
| `activity_splits` | Multiple classifications for one change |
| `transfers` | Paired source/destination movements plus fees |
| `recurring_bills` | Bill schedule/template and reminder configuration |
| `bill_occurrences` | Individual due-cycle amounts and state |
| `bill_payments` | One or multiple actual payments per occurrence |
| `bill_reserves` | Virtual earmarking/allocations without duplicated assets |
| `notification_devices` / `notification_jobs` | Permission-aware notification scheduling and delivery records |
| `audit_events` | Sensitive changes, backdated corrections, import/migration traceability |

Use precise decimal handling, not floating-point assumptions, for financial amounts. Apply user ownership checks on every financial object, database indexes for historical queries, proper foreign keys, and soft archive rather than destructive deletion of relevant history.

### Historical financial calculations

Define a single financial calculation service for current balances and historical totals. For any selected date, use the latest effective balance **on or before** that date for each included account, subject to account start/archive dates and any applicable transactions after snapshots. When showing a selected period, seed each account with the balance immediately before the start of that period; do not start accounts at zero merely because they had no check-in in the visible range. Recalculate or invalidate affected derived series when snapshots are corrected or backdated.

Until liabilities exist, use **Tracked Funds** and **Tracked Assets** consistently instead of overstating net worth.

## 7. Technology and architecture

**Recommended mobile framework:** **React Native with Expo and TypeScript**, for a native-feeling Android/iOS app and built-in integration points for secure credential storage and mobile notifications. Existing web React components cannot simply be dropped into React Native; reuse business concepts and API contracts but create purpose-built native screens.

**Backend:** Continue using Express + TypeScript and PostgreSQL. Introduce tested service functions, versioned API contracts, and production migrations. Stabilize JWT/session behavior and use mobile secure storage for credentials. Use Expo local notifications in the initial implementation; add a server scheduler plus push notifications if multi-device delivery and centrally managed schedules become important. An in-app bill status engine always remains authoritative. Offline read caching and queued writes can be added once reconciliation and conflict rules are defined.

**Architecture flow:** Expo mobile app → authenticated versioned REST API → application services (accounts, balances, activity, bills, reminders) → PostgreSQL. Mobile notification scheduler listens to current bill occurrences; server push scheduler is optional.

**Operational/security requirements:** HTTPS; database backups and restore tests; migrations rather than runtime `alter`; no raw reset-token or financial-data logging; token refresh and revocation; rate limiting and abuse controls; secure credential storage; biometric app lock if enabled; privacy-conscious notification content; data export and deletion workflows; correct per-user authorization; unit and integration tests.

## 8. Implementation sequence

### Phase 0 — Audit, data safeguards and design

- Back up existing database and map old-to-new schema and API contracts.
- Fix high-priority issues: production schema alter, raw reset-token logging, frontend/backend request mismatches, sample report removal or clear demo labels, historical net-worth calculation, and stale events after edits/deletions.
- Produce information architecture, UI style guide, and high-fidelity designs for the core mobile screens.

**Exit criterion:** Existing account and balance data can be exported and restored; current API behavior and known gaps are documented.

### Phase 1 — Accounts and robust balances

- Create/extend account categories and user-defined labels.
- Migrate financial sources and updates into auditable accounts and snapshots.
- Implement accurate latest balance and historical calculations, include-in-total behavior, and archive semantics.
- Build authentication/onboarding, Home, Accounts, Account Detail, and Update Balance screens.

**Exit criterion:** A user can create accounts, enter initial balances, update balances and see correct consolidated totals and historical balances.

### Phase 2 — Activity classification and transfers

- Add activities, categories, splits, transfers, and reconciliation rules.
- Build the difference-review flow and activity feed.
- Implement safeguards against transfer and bill-payment double-counting.

**Exit criterion:** A balance change can remain unclassified or be categorized, and an inter-account transfer leaves the consolidated portfolio total unchanged except for charges.

### Phase 3 — Bills, payment history and monthly planning

- Build recurring templates, due occurrences, part-payments, history, expense links, and expected-versus-actual reports.
- Build Bills overview, Bill Detail, Add/Edit Bill, Record Payment, calendar, and optional reserve planner.

**Exit criterion:** Users can manage fixed and variable bills, pay fully or partially, inspect history, and see reliable remaining obligations by month.

### Phase 4 — Notifications, insights and launch quality

- Add notification permissions, local reminder scheduling, rescheduling, paid-bill suppression, and overdue behavior.
- Add balance freshness alerts, financial insights, filtering, exports, privacy controls, and polished empty/loading/error states.
- Test on real Android/iOS devices including notifications, background/terminated states, poor connectivity, timezone handling, and account recovery.

**Exit criterion:** Bills remain accurate with or without notification permissions; core flows function reliably, and real data replaces demos.

### Phase 5 — Optional enhancements

- Liabilities/debt and true net-worth reporting; savings goals and sinking funds.
- Statement/CSV import; optional transaction integrations after user consent and security review.
- Multi-currency conversion, recurring income, spending budgets and improved forecasting.
- Optional web companion, data sync across devices, and offline write queue.

## 9. MVP scope and non-goals

**First release must include:** authenticated single-user mobile access; KES; customizable accounts; manual balance snapshots; difference review and optional activity classification; transfers; recurring bills; bill occurrences and payment history; scheduled device reminders; monthly bill forecast; core Home/Accounts/Bills/Insights views; basic account trends; privacy and export essentials.

**Not required for first release:** real bank/M-Pesa account connections, money movement, a comprehensive double-entry ledger UI, automatic expense categorization, AI analysis, shared accounts, advanced investment performance, or an accounting-grade tax report.

**Design guardrail:** FinanceFlow is a manual personal-finance companion, **not a custodian, bank, or payments app**. It does not hold, transfer, or automatically retrieve money in its initial release.

## 10. Acceptance tests and illustrative user stories

- **Account:** Create a bank account and an MMF; see independent balances and a combined tracked-funds total.
- **Custom category:** Add a category (e.g. Treasury Bills) and place an account within it.
- **Check-in:** Change M-Pesa from KES 8,500 to KES 6,900; review a KES -1,600 difference and classify it, split it, or leave it unclassified.
- **Known payment:** After recording an Internet Bill payment of KES 1,200, a new balance check-in must not create a second KES 1,200 expense.
- **Transfer:** Move KES 10,000 from a bank account to an MMF; total tracked funds stay constant, absent fees or valuation differences.
- **Backdating:** Add a backdated check-in; historical balances update consistently while the most recent effective balance remains correct.
- **Bill:** Create a monthly Internet bill due the 10th, estimated at KES 2,500, with reminders 7 and 1 day before. Pay KES 2,200; actual cost and history reflect the payment and the due-cycle state follows the configured rules.
- **Variable bill:** Electricity expected KES 2,500, actually KES 2,150; next month maintains an estimate without changing the prior month's actual record.
- **Reminder:** Editing, paying, or pausing a bill cancels/reschedules pending notifications where supported; overdue records are still visible in-app if device notifications are disabled.
- **Monthly outlook:** Monthly bills and annual equivalents roll into an intelligible set-aside figure that is never double-counted as a new asset.
- **Reports:** Income and expense graphs use classified real data, and incomplete data are visibly marked rather than filled with sample numbers.

## 11. Next practical deliverable

Turn the PRD into a build-ready backlog with Figma/UI mockups for the twelve screens, a database migration plan from the existing models, validated API contracts, and a first milestone implementing **Home → Accounts → Account Detail → Update Balance** end-to-end before adding bills and reminders.
