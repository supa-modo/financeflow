// Walks through every feature the way a person would, using invented data only.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pause } from "./driver.mjs";

const PASSWORD = "sample-pass-1";
const day = (offset = 0) => new Date(Date.now() + 3 * 3_600_000 + offset * 86_400_000).toISOString().slice(0, 10);
const spoken = (date) => new Date(date + "T00:00:00Z").toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

async function join(app) {
  await app.open("/");
  await app.see("Create my profile", 40_000);
  await pause(1300); await app.shot("01-welcome");
  await app.tap("Create my profile"); await app.shot("01-create");
  await app.type("Your name", "Sample Person"); await app.type("Email or phone", "sample@example.test");
  await app.type("Password", PASSWORD); await app.type("Password again", PASSWORD);
  await app.tap("Create profile", true);
  await app.see("find your money"); await app.shot("02-empty");
}
const add = async (app, what) => { await app.tap("Add a transaction"); await app.see("Update a balance"); await app.tap(what); };
const choose = async (app, field, option) => { await app.tap(field + ":"); await pause(200); await app.tap(option); };
async function account(app, { kind, provider, name, balance }) {
  await add(app, "New account");
  await app.tap(kind, true);
  if (provider) await app.tap(provider, true);
  if (provider === "KCB Bank") await app.shot("form-1-account", true);
  await app.type("Name", name); await app.type("Balance", String(balance));
  await app.tap("Add account", true); await app.see("Account added");
}
/** Stands in a 300 point keyboard and checks that the sheet's content ends exactly on it with its field in view. */
async function aboveKeyboard(app, field, shot) {
  await app.run("__keyboard(300)");
  await app.until(() => app.run(`Math.abs([...document.querySelectorAll("[role=dialog] [data-testid=keyboard-room]")].at(-1).getBoundingClientRect().top - 554) <= 1`), "the sheet to rest on the keyboard", 4000);
  await pause(250);
  const { bottom, top } = await app.run(`(() => { const { bottom, top } = [...document.querySelectorAll("input")].filter((el) => (el.getAttribute("aria-label") || el.placeholder) === ${JSON.stringify(field)}).at(-1).getBoundingClientRect(); return { bottom, top }; })()`);
  assert.ok(top > 0 && bottom < 554, "the field should be in view");
  await app.shot(shot); await app.run("__keyboard(0)"); await pause(350);
}
/**
 * Android slides the window up when a covered field is focused, which leaves a gap. So by the time a field gets the
 * focus it has to be above where the keyboard will be. This taps a field the way a finger does and checks that order.
 */
async function roomFirst(app, field) {
  await app.run(`__focusedAt = null; document.addEventListener("focusin", ({ target }) => { if (__focusedAt === null && target.matches("input,textarea")) __focusedAt = target.getBoundingClientRect().bottom; })`);
  const before = await app.run(`(() => { const el = [...document.querySelectorAll("input,textarea")].filter((el) => (el.getAttribute("aria-label") || el.placeholder) === ${JSON.stringify(field)}).at(-1); el.scrollIntoView({ block: "end" }); const { left, top, width, height, bottom } = el.getBoundingClientRect(); return { x: left + width / 2, y: top + height / 2, bottom }; })()`);
  for (const type of ["mousePressed", "mouseReleased"]) await app.send("Input.dispatchMouseEvent", { type, x: before.x, y: before.y, button: "left", clickCount: 1 });
  await app.until(() => app.run("__focusedAt !== null"), field + " to be focused", 3000);
  const at = await app.run("__focusedAt");
  assert.ok(at < 554, `${field} was focused at ${at}, where the keyboard would cover it`);
  await app.run("__keyboard(300)"); await pause(500);
  const now = await app.run(`[document.activeElement.getBoundingClientRect().bottom, Math.min(...[...document.querySelectorAll("[data-testid=keyboard-room]")].filter((el) => el.offsetParent && el.offsetHeight).map((el) => el.getBoundingClientRect().top))]`);
  assert.ok(now[0] < 554 && Math.abs(now[1] - 554) <= 1, `${field} should end above the keyboard with no gap, not ${now}`);
  return before.bottom;
}
export async function keyboard(app) {
  await app.send("Page.addScriptToEvaluateOnNewDocument", { source: "globalThis.__roomFirst = true" });
  await join(app);
  const close = async () => { await app.run("__keyboard(0)"); await pause(400); assert.equal(await app.run("document.activeElement === document.body"), true, "closing the keyboard should leave the field"); };
  await add(app, "New account"); await pause(400);
  assert.ok(await roomFirst(app, "Note") > 554, "the note should start out where the keyboard goes"); await app.shot("keyboard-1-page"); await close();
  await roomFirst(app, "Name"); await close();
  await app.tap("Go back"); await add(app, "New bill"); await pause(1000);
  assert.equal(await app.run(`document.activeElement.getAttribute("aria-label")`), "Name", "a new bill should start in its name"); await app.run("__keyboard(300)"); await pause(400); await close();
  await app.tap("Category:"); await pause(400); await app.tap("New category"); await pause(1000);
  assert.equal(await app.run(`document.activeElement.getAttribute("aria-label")`), "Name"); await app.run("__keyboard(300)"); await pause(500); await app.shot("keyboard-2-sheet"); await close();
  await app.open("/"); await app.see("Welcome back", 30_000); await pause(1200); await centredLogin(app);
}
/** The login card sits in the middle of the screen, and in the middle of what is left once the keyboard is open. */
async function centredLogin(app) {
  const look = () => app.run(`(() => { const { top, bottom } = document.querySelector("[data-testid=auth-panel]").getBoundingClientRect(); return { top, bottom, middle: (top + bottom) / 2 }; })()`);
  const middle = await app.run("innerHeight / 2");
  const at = await look();
  assert.ok(Math.abs(at.middle - middle) <= 1, `the login card should be centred on ${middle}, not ${at.middle}`);
  await roomFirst(app, "Password"); await app.shot("keyboard-3-login");
  const typing = await look();
  assert.ok(typing.top >= 0 && typing.bottom < 554 && Math.abs(typing.middle - 277) <= 1, `the login card should be centred above the keyboard, not at ${JSON.stringify(typing)}`);
  await app.run("__keyboard(0)"); await pause(400);
  assert.ok(Math.abs((await look()).middle - middle) <= 1, "the login card should return to the middle");
}
/** Freezes each page on its loading outline, checks it, then lets the page through. */
export async function loading(app) {
  await app.send("Page.addScriptToEvaluateOnNewDocument", { source: `{ const real = setTimeout; globalThis.__held = []; globalThis.setTimeout = (work, ms, ...rest) => globalThis.__hold && ms === 220 ? __held.push(work) : real(work, ms, ...rest); }` });
  await join(app);
  await account(app, { kind: "Bank", provider: "KCB Bank", name: "Main bank", balance: 60000 });
  const outline = async (open, name, ready) => {
    await app.run("__hold = true"); await open();
    const shown = () => app.run(`[...document.querySelectorAll("[data-testid=skeleton]")].some((el) => el.getBoundingClientRect().width && !el.closest('[aria-hidden="true"]'))`);
    await app.until(shown, name + " to show its outline"); await pause(300); await app.shot("loading-" + name);
    await app.run("__hold = false; __held.splice(0).forEach((work) => work())");
    await app.until(async () => !(await shown()), name + " to finish loading"); await app.see(ready);
  };
  await outline(() => app.tap("Accounts", true), "accounts", "1 place holds your money");
  await outline(() => app.tap("Main bank"), "account", "Counted in total balance"); await app.tap("Go back");
  await outline(() => app.tap("Plan", true), "plan", "No bills yet");
  await outline(() => app.tap("Insights", true), "insights", "Balance over time");
  await app.tap("Home", true); await outline(() => app.tap("Settings"), "settings", "Security and privacy");
  await app.tap("Lock now"); await app.see("Welcome back"); await app.open("/"); await app.see("Welcome back", 30_000); await pause(1200);
  await outline(() => unlock(app, PASSWORD), "home", "Where your money is");
}
const unlock = async (app, password) => { await app.type("Password", password); await app.tap("Unlock", true); };

export async function messages(app) {
  await join(app);
  await app.tap("Set up from my messages"); await app.shot("sms-1-ask");
  await app.tap("Allow access to messages"); await app.tap("Find my accounts"); await app.see("Accounts found"); await app.shot("sms-2-found");
  await app.tap("Connect 3 accounts"); await app.see("Total balance"); await app.gone("transactions added"); await app.shot("sms-3-home", true);
  await app.tap("Accounts", true); await app.see("3 places hold your money"); await app.shot("sms-4-accounts");
  await app.tap("Insights", true); await app.see("Money in and out"); await app.shot("sms-5-insights", true);
  await app.tap("Home", true);
  await app.tap("to sort"); await app.see("Mama Njeri"); await app.shot("sms-6-sort");
  await app.tap("Mama Njeri"); await app.see("What is Mama Njeri for?"); await app.type("Search", "foo"); await aboveKeyboard(app, "Search", "sheet-2-search"); await app.tap("Food", true); await app.see("filed under Food"); await app.gone("What is Mama Njeri");
  await app.tap("Go back"); await app.tap("message to check"); await app.see("reward points"); await app.shot("sms-7-review"); await app.tap("Ignore", true); await app.see("Nothing to check"); await app.tap("Go back", true);
  // A new message while the app is open.
  const balance = await app.run(`Number(document.body.innerText.match(/Total balance\\nKES ([\\d,.]+)/)[1].replace(/,/g, ""))`);
  await app.tap("Accounts", true);
  const mpesa = await app.run(`Number([...document.querySelectorAll("[role=button]")].map((el) => el.innerText).find((text) => /\\nM-Pesa\\n/.test(text)).match(/KES ([\\d,.]+)/)[1].replace(/,/g, ""))`);
  const left = (mpesa - 500).toLocaleString("en-US", { minimumFractionDigits: 2 });
  await app.run(`__receiveMessage("MPESA", "SMPNEW0001 Confirmed. Ksh500.00 paid to MAMA NJERI. on 1/12/26 at 9:15 AM New M-PESA balance is Ksh${left}. Transaction cost, Ksh0.00.")`);
  await app.see("1 new transaction added");
  await app.tap("Home", true); await app.see("KES " + (balance - 500).toLocaleString("en-US"));
  await app.tap("Add a transaction"); await app.see("New bill"); await app.shot("sheet-1-add"); await app.tap("Close"); await pause(300);
  await app.tap("See all"); await app.see("Activity"); await app.shot("sms-8-activity");
  assert.ok(await app.has("Food · M-Pesa"), "the rule should file the new payment");
  await app.type("Search names, notes or amounts", "uber"); await pause(400); assert.ok(!(await app.has("Mama Njeri")), "search should narrow the list");
  await app.tap("Uber Kenya"); await app.see("From a message"); await app.shot("sms-9-entry");
  await app.tap("Category"); await app.see("New category"); await app.tap("Family", true); await app.see("Always for Uber Kenya"); await app.tap("Always for Uber Kenya");
  await app.tap("Go back"); await app.tap("Go back"); await app.see("Total balance");
  await app.tap("Settings", true); await app.tap("Categories and rules"); await app.see("Uber Kenya"); await app.shot("sms-10-rules"); await app.tap("Remove rule for Uber Kenya"); await app.see("Removed");
  await app.tap("Go back"); await app.tap("Messages"); await app.see("Connected accounts"); await app.shot("sms-11-messages"); await app.tap("Check for new messages"); await app.see("Nothing new");
}

export async function money(app, { logo }) {
  await join(app);
  await account(app, { kind: "Bank", provider: "KCB Bank", name: "Salary account", balance: "50,000" });
  await account(app, { kind: "Mobile money", provider: "M-Pesa", name: "My M-Pesa", balance: "5000" });
  await account(app, { kind: "Money market", provider: "CIC Invest", name: "Emergency MMF", balance: "120000.50" });
  await app.see("175,000.50");
  await app.tap("Spend", true); await app.type("Amount", "1250"); await choose(app, "Paid from", "My M-Pesa"); await choose(app, "Category", "Groceries"); await app.type("Paid to", "Corner Shop"); await app.shot("money-1-spend");
  await app.tap("Save", true); await app.see("Spending saved"); await app.see("173,750.50");
  await app.tap("Undo"); await app.see("175,000.50");
  await app.tap("Spend", true); await app.type("Amount", "9,000"); await choose(app, "Paid from", "My M-Pesa"); await app.see("shows KES 5,000"); await choose(app, "Category", "Food"); await app.tap("Save", true); await app.see("below zero"); await app.shot("money-2-too-much");
  await app.type("Amount", "750"); await app.type("Paid to", "Cafe Sample"); await app.tap("Save", true); await app.see("174,250.50");
  await app.tap("Receive", true); await app.type("Amount", "20000"); await choose(app, "Into", "Salary account"); await choose(app, "Category", "Salary"); await app.tap("Save", true); await app.see("Income saved"); await app.see("194,250.50");
  await app.tap("Transfer", true); await app.type("Amount", "10000"); await choose(app, "From", "Salary account"); await choose(app, "To", "Emergency MMF"); await app.type("Fee", "50"); await app.shot("money-3-transfer"); await app.tap("Save transfer"); await app.see("Transfer saved"); await app.see("194,200.50");
  await app.shot("money-4-home", true);
  // Edit, then turn into a transfer.
  await app.tap("Cafe Sample"); await app.tap("Edit", true); await app.type("Amount", "800"); await app.tap("Save changes"); await app.see("Changes saved"); await app.see("KES 800"); await app.shot("money-5-entry");
  await app.tap("This was between my own accounts"); await app.tap("Salary account"); await app.see("Changed to a transfer"); await app.tap("Go back"); await app.see("194,950.50");
  // Balance update explained in two parts.
  await app.tap("Accounts", true); await app.shot("money-6-accounts"); await app.tap("Emergency MMF"); await app.see("Activity"); await app.shot("money-7-account", true);
  await app.tap("Update", true); await app.see("expects KES 130,000.50"); await app.type("Balance right now", "131500.50"); await app.see("1,500 more than expected"); await app.tap("Interest or growth"); await app.tap("Split into parts"); await app.type("Amount", "900"); await app.see("The rest: KES 600"); await app.tap("Income", true); await choose(app, "Category", "Gift"); await app.shot("money-8-check-in", true);
  await app.tap("Save", true); await app.see("Balance updated"); await app.see("131,500.50");
  // Logo.
  await app.tap("Account options"); await app.tap("Edit name, logo and details"); await app.upload("Upload a logo", logo); await app.see("Change logo"); await app.shot("money-9-logo"); await app.tap("Save changes"); await app.see("Account saved");
  assert.ok(await app.run(`[...document.querySelectorAll("img")].some((img) => img.src.startsWith("data:image/png"))`), "the uploaded logo should show");
  // An account with money cannot be closed; an empty one can.
  await app.tap("Account options"); await app.tap("Close this account"); await app.tap("Close account"); await app.see("Move or reconcile"); await app.tap("Cancel", true); await app.tap("Go back"); await app.tap("Home", true);
  await account(app, { kind: "Cash", name: "Old wallet", balance: "0" }); await app.tap("Accounts", true); await app.tap("Old wallet"); await app.tap("Account options"); await app.tap("Close this account"); await app.tap("Close account"); await app.see("Account closed"); await app.see("Closed accounts");
  // Remove.
  await app.tap("Home", true); await app.tap("Search activity"); await app.tap("Money in", true); await app.tap("Salary account"); await app.see("By you"); await app.tap("Remove", true); await app.see("Remove this?"); await pause(250); await app.shot("sheet-7-confirm"); await app.tap("Remove", true); await app.see("Removed"); await app.tap("Go back"); await app.see("176,450.50");
  await app.tap("Hide amounts"); await app.see("KES ••••"); assert.ok(!(await app.has("176,450")), "amounts should be hidden"); await app.shot("money-10-hidden", true); await app.tap("Show amounts"); await app.see("176,450.50");
  // Everything is still there after a restart.
  await app.open("/"); await app.see("Welcome back", 30_000); await pause(1200); await unlock(app, PASSWORD); await app.see("176,450.50");
}

export async function plan(app) {
  await join(app);
  await account(app, { kind: "Bank", provider: "Equity Bank", name: "Main bank", balance: "100000" });
  await app.tap("Plan", true); await app.tap("Income", true); await app.tap("Add an income"); await app.type("Name", "Salary"); await app.type("Amount each month", "90000"); await app.tap("Save income"); await app.see("Income saved"); await app.see("Free after your plan");
  await app.tap("Bills", true); await app.tap("Add a bill"); await app.type("Name", "Rent"); await app.type("Amount", "25000"); await app.tap("Category:"); await pause(300); await app.shot("sheet-3-category"); await app.tap("New category"); await app.see("Add category"); await aboveKeyboard(app, "Name", "sheet-4-new-category"); await app.tap("Close"); await pause(300); await choose(app, "Category", "Housing"); await app.tap("Next due date:"); await pause(300); await app.shot("sheet-5-date"); await app.tap("Close"); await pause(300); await app.shot("plan-1-bill-form", true); await choose(app, "Usually paid from", "Main bank"); await app.tap("Add bill", true); await app.see("Bill added"); await app.see("Bills in");
  await app.tap("Add a bill"); await app.type("Name", "Power"); await app.type("Amount", "3000"); await app.tap("The amount changes each time"); await choose(app, "Category", "Electricity"); await app.tap("Add bill", true); await app.see("Bill added"); await app.see("28,000"); await app.shot("plan-2-bills", true);
  await app.tap("Rent"); await app.see("Mark as paid"); await app.tap("Bill options"); await pause(300); await app.shot("sheet-6-options"); await app.tap("Close"); await pause(300); await app.shot("plan-3-bill", true); await app.tap("Mark as paid"); await app.shot("form-2-pay"); await app.type("Due " + spoken(day()), "10000"); await app.see("15,000 will still be due"); await app.tap("Mark as paid", true); await app.see("Rent payment saved"); await app.see("10,000 of KES 25,000 paid");
  await app.tap("Mark as paid", true); await app.tap("Mark as paid", true); await app.see("payment saved"); await pause(300); await app.tap("Go back");
  await app.tap("Power"); await app.tap("Skip", true); await app.see("Skipped this time"); await app.tap("Open it again"); await app.see("Bill is open again"); await app.tap("Mark as paid"); await app.type("Due " + spoken(day()), "2,400"); await app.tap("Mark as paid", true); await app.see("Power payment saved"); await app.tap("Go back");
  await app.see("Everything is paid"); await app.tap("Settled"); await app.see("Paid");
  await app.tap("Budgets", true); await app.tap("Add a budget"); await choose(app, "Category", "Transport"); await app.type("Monthly limit", "8000"); await app.shot("form-3-budget"); await app.tap("Save budget"); await app.see("Budget saved");
  await app.tap("Home", true); await app.tap("Spend", true); await app.type("Amount", "8600"); await choose(app, "Category", "Transport"); await app.tap("Save", true); await app.see("Spending saved"); await app.see("KES 600 over");
  await app.tap("Plan", true); await app.see("Over budget in"); await app.shot("plan-4-budgets");
  await app.tap("Income", true); await app.see("54,000"); await app.shot("plan-5-income", true);
  await app.tap("Goals", true); await app.tap("Add a goal"); await app.type("Name", "Emergency fund"); await app.type("Amount to reach", "200000"); await choose(app, "Follow an account", "Main bank"); await app.tap("Save goal"); await app.see("Goal saved"); await app.see("32%"); await app.shot("plan-6-goals");
  await app.tap("Insights", true); await app.see("Spending in"); await app.shot("plan-7-insights", true); await app.tap("Housing"); await app.see("Rent"); assert.ok(!(await app.has("Power")), "only the chosen category should show");
}

export async function data(app, { photo, fresh }) {
  await join(app);
  await account(app, { kind: "Bank", provider: "NCBA Bank", name: "Backed up bank", balance: "64321" });
  await app.tap("Spend", true); await app.type("Amount", "321"); await choose(app, "Category", "Food"); await app.type("Paid to", "=Sample"); await app.tap("Save", true); await app.see("64,000");
  await app.tap("Open profile"); await app.upload("Add a photo", photo); await app.see("Change photo"); await app.type("Phone", "123"); await app.tap("Save changes"); await app.see("Enter a valid phone"); await app.type("Phone", "0712 345 678"); await app.tap("Save changes"); await app.see("Profile saved");
  await app.tap("Open profile"); await app.shot("data-1-profile"); await app.tap("Open settings"); await app.see("Security and privacy"); await app.shot("data-2-settings", true);
  await app.tap("Change password"); await app.type("Current password", "wrong-one"); await app.type("New password", "sample-pass-2"); await app.type("New password again", "sample-pass-2"); await app.tap("Change password", true); await app.see("current password is not right"); await app.type("Current password", PASSWORD); await app.tap("Change password", true); await app.see("Password changed");
  await app.tap("Lock when I leave"); await app.tap("After 5 minutes"); await app.see("After 5 minutes");
  await app.tap("Lock now"); await app.see("Welcome back"); await app.shot("data-3-lock"); await unlock(app, PASSWORD); await app.see("not right"); await unlock(app, "sample-pass-2"); await app.see("Security and privacy");
  await app.tap("Export to a spreadsheet"); await app.until(() => app.files().length === 1, "the CSV file");
  const csv = readFileSync(app.files()[0], "utf8"); assert.match(csv, /"'=Sample"/, "text that looks like a formula must be made safe"); assert.match(csv, /"-321"|"'-321"/);
  await app.tap("Back up"); await app.type("Your sign-in password", "nope-nope"); await app.tap("Download backup"); await app.see("not your sign-in password"); await app.type("Your sign-in password", "sample-pass-2"); await app.shot("data-4-backup"); await app.tap("Download backup"); await app.see("Backup file ready"); await app.until(() => app.files().length === 2, "the backup file");
  const backup = app.files().find((name) => name.includes("backup")); const raw = readFileSync(backup, "utf8"); assert.ok(!raw.includes("Backed up bank") && !raw.includes("Sample"), "the backup must not be readable");

  // Another phone: a browser with nothing in it.
  const other = await fresh();
  try {
    await other.open("/"); await other.see("Restore from a backup", 60_000); await pause(1300); await other.tap("Restore from a backup");
    const damaged = path.join(app.downloads, "..", "damaged.json"); writeFileSync(damaged, "hello"); await other.upload("Choose backup file", damaged); await other.see("not a FinanceFlow backup");
    await other.upload("Choose backup file", backup); await other.see("Backup password"); await other.type("Backup password", "wrong-pass"); await other.tap("Open backup"); await other.see("does not open this backup");
    await other.type("Backup password", "sample-pass-2"); await other.tap("Open backup"); await other.see("KES 64,000"); await other.shot("data-5-restore"); await other.tap("Restore this backup"); await other.see("Total balance"); await other.see("64,000"); await other.shot("data-6-restored", true);
    assert.ok(await other.run(`[...document.querySelectorAll("img")].some((img) => img.src.startsWith("data:image/jpeg"))`), "the photo should come along");
    await other.open("/"); await other.see("Welcome back", 30_000); await pause(1200); await unlock(other, "sample-pass-2"); await other.see("64,000");
    assert.deepEqual(other.errors, []);
  } finally { await other.close(); }

  await app.tap("Go back"); await app.tap("Restore a backup"); await app.upload("Choose backup file", backup); await app.type("Backup password", "sample-pass-2"); await app.tap("Open backup"); await app.see("This replaces what is on this phone"); await app.tap("Restore this backup"); await app.see("Backup restored"); await app.see("Total balance");
  await app.tap("Settings", true); await app.tap("Erase everything"); await app.type("Enter your password to confirm", "sample-pass-2"); await app.shot("data-7-erase"); await app.tap("Erase everything", true); await app.see("Create my profile");
  await app.open("/"); await app.see("Create my profile", 30_000);
}
