# FinanceFlow mobile implementation plan

## Product decisions for the first release

- A single private profile on each device signs in with local credentials. Keep KES and Africa/Nairobi as the initial currency and time zone.
- Keep the existing login and Home designs. Use Fixlink as the reference for compact profile groups, icon-led rows, attached select menus, consistent toggles, and rounded action sheets.
- Keep observed account balances and recorded movements in one dated ledger. Store money in integer cents. Opening balances establish holdings and contribute no income. A later check-in compares the observed balance to the expected balance, suggests spending or income, and saves only the difference. Users can classify, split, or defer review.
- Use the order that entries were recorded within the same effective date. For a payment or other activity already included in a same-day check-in, select that check-in in the entry form so existing balances and reports reconcile.
- Archive money accounts at zero only. Keep their history and allow reactivation. Apply the current include-in-total setting across portfolio history.
- Record bill payments against a tracked paying account and subtract them once. Preserve the estimate and actual for variable bills. Preserve earlier cycles and payment records when changing the recurring schedule. Reserve amounts are earmarks against existing balances.
- Save data on-device, with manual JSON backup and restore. A backup replaces the current dataset after the owner confirms. Files contain financial data in readable form and exclude login credentials. Native reminders are optional, with due dates visible in-app regardless of permission.

## Delivery sequence

| Phase | Screens and work | Completion check |
| --- | --- | --- |
| 1. Local foundation | Profile creation and unlock, Home, Accounts, account setup and details, profile preferences, durable storage | Open a new profile, create a cash account and an MMF, restart and confirm that balances survive. Archive only zero-balance accounts. |
| 2. Ledger | Balance check-in and split review, transfers, recorded activity, account history, activity filters and detail | Reconcile a check-in containing a known payment, verify both sides of a transfer, and confirm that backdating updates the correct dates. |
| 3. Bills | Monthly list and calendar, schedule setup and history, payment sheet, partial and variable payments, pause/skip/waive, reserve plan | Create a recurring month-end bill, pay it from two accounts, and edit the schedule while keeping past payments and estimates. |
| 4. Reporting and data control | Actual-data Home, Insights, notifications and in-app reminders, masking, JSON backup/restore and CSV export | Compare reports against the ledger, restore an exported file into an empty profile, and exercise reminder scheduling, cancellation and permission changes. |
| 5. Native release QA | Android and iOS builds, physical phone review, keyboard and safe areas, large text, native file chooser, device protection, notifications with the app closed | Complete the release gates below on both platforms and record results. |
| 6. Future cloud sync | Define identity and recovery, encrypted transport, data migration, ownership, offline replay, idempotency and conflict resolution | Import a versioned backup, reconcile edits made on two devices, and verify a cloud recovery drill before enabling multi-device use. |

## Release gates

- Review the refreshed screens on a compact Android device and an iPhone with large text. Check form scrolling, back navigation, number entry, select reachability and button states while the keyboard is open.
- Verify local storage after a process kill and after upgrading the app. Test the native backup share target, a restored backup on another installation, a corrupted file, and low disk space. Keep a backup before reinstalling.
- Verify local reminders with permissions granted and denied, then after editing, pausing or paying a bill. Open the app periodically to replenish the device reminder queue. Review date handling when traveling.
- Run type checking, ledger regression tests, and web and native bundle exports for each release candidate.

## Run on a phone

Install Expo Go for SDK 58, connect the phone and computer to the same Wi-Fi, and run these commands from the FinanceFlow folder.

```powershell
npm ci
npx expo start --go
```

Scan the terminal QR code in Expo Go on Android or with the Camera app on iPhone. On a physical iPhone, sign in to Expo Go and the CLI with the same Expo account. If the Wi-Fi blocks device-to-device access, try `npx expo start --go --tunnel`.

The Expo development server supplies the application during testing. FinanceFlow stores its ledger in encrypted on-device SQLite, and an installed standalone build can run with the computer off. An internal Android APK or an iOS TestFlight or internal build provides the standalone installation. Back up the Expo Go data through Settings before moving to an installed build, then create a local profile in that build and restore the file. The backup includes financial records and preferences. Keep the readable backup file private.

## Follow-on scope

Biometric unlock and local credential recovery, advanced correction and reversal workflows, a larger reminder horizon, and richer investment and bill analysis can follow native release QA. Cloud authentication, OAuth, device-to-device sync, liabilities and currency conversion are separate phases.
