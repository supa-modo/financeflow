# FinanceFlow plan

A personal money tracker for one person, on one Android phone, with no server. First target: a Samsung Galaxy S21, installed directly and not through the Play Store.

## Decisions

- **Everything stays on the phone.** The ledger is encrypted on the device. The Android app is configured without the internet permission.
- **One dated ledger, in whole cents.** Balances are worked out from what was recorded. When you enter a real balance, the app compares it with what it expected and asks what the difference was. Opening an account is not income.
- **Messages do the typing, you stay in charge.** With permission, the app reads SMS from known money senders when it opens and while it is open. It does not read them while closed. Anything it is unsure about waits under "Messages to check". Everything can also be entered by hand.
- **Balances cannot go below zero.** Overdrafts and loans, including Fuliza, are not tracked as debts yet.
- **Backups are one encrypted file.** It carries the profile, sign-in, accounts, logos, activity, bills, budgets, income plan, goals and rules. It opens with the password chosen for it. Nobody can recover a forgotten password.
- **Colours and logos.** Providers get a coloured monogram. You can upload a real logo for any account.

## What the app does

| Area | Features |
| --- | --- |
| Home | Total balance and line graph, money in and out, things to do, distribution chart by type or account, upcoming bills, recent activity |
| Accounts | Mobile money, bank, money market, SACCO, cash, investments and more; graph and history for each; logo upload; close and reopen |
| Recording | Spend, receive, transfer with a fee, balance update split into parts, edit, remove, undo |
| Messages | Finds accounts, adds transactions, spots transfers between your own accounts, learns categories, matches bills by account number |
| Plan | Bills (fixed or changing, part payments, skip, pause, money set aside), budgets, income and what each income pays for, goals |
| Insights | Money in and out by month, spending by category and by payee, balance over time |
| Profile and settings | Photo, password, fingerprint, auto-lock, hidden amounts, reminders, backup, restore, CSV export, erase |

## Checks

| Check | How | State on 24 Dec 2026 |
| --- | --- | --- |
| Ledger, message reading and planning rules | `npm test` | 43 tests pass |
| Every feature, in a browser at phone size with invented data | `npm run web`, then `npm run test:browser` | 4 walkthroughs pass |
| Backup restored on another device | Browser walkthrough, using a second empty browser | Passes in the browser, not yet between phones |
| Android build, including the message reader's native code | See below | Not built yet |
| Real SMS, fingerprint, notifications, photo picker, file sharing, speed | On the S21 | Not tested yet |

The message formats come from invented examples, not from real messages, so expect some banks to need adjusting. Never put real messages, balances or backups in this repository: it is public.

## Build and install on the S21

Needs the Android SDK (platform 37, build tools 37, CMake and NDK 27.1) and JDK 17. In PowerShell, from this folder:

```powershell
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
npx expo prebuild --platform android
cd android
.\gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
```

The app is written to `android\app\build\outputs\apk\release\app-release.apk`. With USB debugging on, `adb install -r` installs it and keeps the existing data. Make a backup before every update.

Android may hold back SMS access for apps installed outside the Play Store. If the permission is greyed out, open App info for FinanceFlow, tap the three dots, choose "Allow restricted settings", then allow SMS under Permissions. Google Play Protect may also warn about, or block, apps from outside the store that ask for SMS.

## First run on the phone

1. Create the profile, turn on the fingerprint, lock and unlock.
2. Connect messages. Compare each account's balance with the real one.
3. Receive a new M-Pesa message with the app open, and another with it closed. Check that each is added once.
4. Add a bill due soon and check that its reminder arrives with the app closed.
5. Back up, send the file to another phone with the app installed, restore it and compare the totals.
6. Restart the phone and install an update over the app. Check that nothing is lost.

## Later

Loans and overdrafts, a dark theme, a home screen widget, an iPhone version (which cannot read SMS), and a private signing key if the app is ever shared.
