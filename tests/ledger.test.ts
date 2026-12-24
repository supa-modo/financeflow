/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, addMonths, monthStart, today } from "../lib/calendar";
import { billsNeedingAttention, occurrences, paymentsBetween, reserveTarget, revisionOn } from "../lib/bills";
import { formatAmountInput } from "../lib/finance";
import { applyCommand, minorFromText, project, readLedger, trackedTotal, trendFor } from "../lib/ledger";
import { emptyLedger, type BillInput, type Ledger } from "../lib/ledger-schema";

const date = today();
const start = addDays(date, -10);
const input = { name: "M-Pesa", provider: "Safaricom", type: "mobile-money", label: "", note: "", includeInTotal: true } as const;
const bill: BillInput = {
  name: "Internet", category: "Utilities", note: "", reference: "",
  preferredAccountId: "mpesa", expected: 120_000, variable: false, firstDue: date, end: null,
  repeat: "monthly", intervalDays: 30, reminders: [7, 1, 0], incomeId: null,
};
const account = (balance = 850_000) => applyCommand(emptyLedger, { type: "save-account", input, balance, date: start }, "mpesa");
const payment = {
  type: "pay", billId: "internet", due: date, date, accountId: "mpesa", amount: 120_000, final: false, reference: "", note: "",
} as const;
const saveBill = (data: Ledger, details = bill) => applyCommand(data, { type: "save-bill", input: details }, "internet");
const checkIn = (data: Ledger, balance: number, expected: number, effective = date) => applyCommand(data, {
  type: "check-in", accountId: "mpesa", date: effective, balance, expected,
  splits: balance === expected ? [] : [{ kind: balance > expected ? "money-in" : "expense", category: "Other", amount: Math.abs(balance - expected) }],
  note: "",
}, "check-in");

test("minor-unit parsing preserves cents and rejects malformed or oversized amounts", () => {
  assert.equal(minorFromText("1,200.19"), 120_019);
  assert.equal(minorFromText("0.01"), 1);
  assert.equal(minorFromText("0.999"), null);
  assert.equal(minorFromText("999999999999999999"), null);
  assert.equal(minorFromText(formatAmountInput("-500")), null);
  assert.equal(minorFromText(formatAmountInput("1.234")), null);
  assert.equal(minorFromText(formatAmountInput("1.2.5")), null);
  assert.equal(minorFromText(formatAmountInput(".5")), 50);
});

test("known bill payment is deducted once and the check-in posts only its residual", () => {
  let ledger = saveBill(account());
  ledger = applyCommand(ledger, payment, "payment");
  ledger = checkIn(ledger, 690_000, 730_000);
  assert.equal(trackedTotal(ledger, date), 690_000);
  assert.deepEqual(project(ledger).movements.map(({ kind, amount }) => [kind, amount]), [["expense", -40_000], ["bill", -120_000]]);
  assert.equal(occurrences(ledger, date, date)[0]?.status, "paid");
});

test("a same-day payment already reflected in a check-in preserves the observed balance", () => {
  let ledger = checkIn(saveBill(account()), 730_000, 850_000);
  ledger = applyCommand(ledger, { ...payment, beforeSnapshotId: "check-in" }, "payment");
  assert.equal(trackedTotal(ledger, date), 730_000);
  assert.deepEqual(project(ledger).movements.map(({ kind, amount }) => [kind, amount]), [["bill", -120_000]]);
  assert.deepEqual(readLedger(JSON.parse(JSON.stringify(ledger))), ledger);
});

test("a paired transfer conserves tracked funds except for its fee", () => {
  let ledger = applyCommand(account(), { type: "save-account", input: { ...input, name: "MMF", type: "money-market" }, balance: 0 }, "mmf");
  ledger = applyCommand(ledger, { type: "transfer", accountId: "mpesa", toId: "mmf", date, amount: 300_000, fee: 500, note: "" }, "transfer");
  assert.equal(trackedTotal(ledger, date), 849_500);
  assert.equal(project(ledger).balances.get("mmf"), 300_000);
  assert.deepEqual(project(ledger).movements.map(({ kind }) => kind), ["expense", "transfer"]);
  assert.throws(() => applyCommand(ledger, { type: "archive-account", accountId: "mmf", archived: true }, "command"), /remaining balance/);
});

test("backdating uses earlier balances and leaves the latest observed balance intact", () => {
  const latest = checkIn(account(), 690_000, 850_000);
  const prior = addDays(date, -3);
  const ledger = applyCommand(latest, {
    type: "check-in", accountId: "mpesa", date: prior, balance: 700_000, expected: 850_000,
    splits: [{ kind: "expense", category: "Other", amount: 150_000 }], note: "",
  }, "prior");
  assert.equal(trackedTotal(ledger, prior), 700_000);
  assert.equal(trackedTotal(ledger, date), 690_000);
  assert.deepEqual(trendFor(ledger, addDays(date, -5), date, 2), [850_000, 690_000]);
  assert.equal(project(ledger).snapshots.get("check-in")?.variance, -10_000);
});

test("zero-balance accounts can reactivate and keep their opening records", () => {
  let ledger = applyCommand(account(0), { type: "archive-account", accountId: "mpesa", archived: true }, "archive");
  assert.equal(ledger.accounts[0]?.archived, true);
  assert.equal(ledger.entries.length, 1);
  assert.throws(() => checkIn(ledger, 100, 0), /active account/);
  ledger = applyCommand(ledger, { type: "archive-account", accountId: "mpesa", archived: false }, "reactivate");
  assert.equal(project(checkIn(ledger, 100, 0)).balances.get("mpesa"), 100);
});

test("variable bill allows partial settlement and retains its estimate after editing", () => {
  let ledger = saveBill(account(), { ...bill, variable: true, expected: 250_000 });
  ledger = applyCommand(ledger, { ...payment, amount: 100_000 }, "part-one");
  assert.equal(occurrences(ledger, date, date)[0]?.status, "partially paid");
  ledger = applyCommand(ledger, { ...payment, amount: 115_000, final: true }, "part-two");
  ledger = applyCommand(ledger, { type: "save-bill", billId: "internet", input: { ...bill, variable: true, expected: 300_000 } }, "edit");
  const current = occurrences(ledger, date, date)[0];
  assert.equal(current?.status, "paid");
  assert.equal(current?.paid, 215_000);
  assert.equal(current?.expected, 250_000);
  assert.equal(occurrences(ledger, addMonths(date, 1), addMonths(date, 1))[0]?.expected, 300_000);
  assert.throws(() => applyCommand(ledger, payment, "duplicate"), /closed/);
});

test("month-end schedules recover their original day and annual reserves do not change funds", () => {
  assert.equal(addMonths("2028-01-31", 1), "2028-02-29");
  assert.equal(addMonths("2028-01-31", 2), "2028-03-31");
  const ledger = saveBill(account(), { ...bill, expected: 2_400_000, repeat: "yearly", firstDue: addMonths(date, 4) });
  assert.equal(reserveTarget(ledger, monthStart(date)), 200_000);
  assert.equal(trackedTotal(ledger, date), 850_000);
});

test("restore rejects malformed, duplicate and dangling ledger records", () => {
  const ledger = account();
  assert.throws(() => readLedger({ ...ledger, version: 99 }), /invalid or unsupported/);
  assert.throws(() => readLedger({ ...ledger, accounts: [] }), /duplicate or missing/);
  assert.throws(() => readLedger({ ...ledger, entries: [...ledger.entries, ...ledger.entries] }), /duplicate or missing/);
});

test("version one data opens under the void-aware ledger format", () => {
  const legacy = { ...account(), version: 1 };
  const upgraded = readLedger(legacy);
  assert.equal(upgraded.version, 3);
  assert.deepEqual(upgraded.entries, legacy.entries);
  assert.equal(trackedTotal(upgraded, date), 850_000);
});

test("same-day transfers reconcile a different check-in for each account", () => {
  let ledger = applyCommand(account(), { type: "save-account", input: { ...input, name: "MMF", type: "money-market" }, balance: 0 }, "mmf");
  ledger = checkIn(ledger, 549_500, 850_000);
  ledger = applyCommand(ledger, { type: "check-in", accountId: "mmf", date, expected: 0, balance: 300_000,
    splits: [{ kind: "money-in", category: "", amount: 300_000 }], note: "" }, "mmf-check-in");
  const transfer = { type: "transfer", accountId: "mpesa", toId: "mmf", date, amount: 300_000, fee: 500,
    note: "", beforeSourceCheckIn: "check-in", beforeDestinationCheckIn: "mmf-check-in" } as const;
  assert.throws(() => applyCommand(ledger, { ...transfer, beforeDestinationCheckIn: "check-in" }, "bad"), /corresponding account/);
  ledger = applyCommand(ledger, transfer, "transfer");
  const projection = project(readLedger(JSON.parse(JSON.stringify(ledger))));
  assert.equal(projection.balances.get("mpesa"), 549_500);
  assert.equal(projection.balances.get("mmf"), 300_000);
  assert.deepEqual(projection.movements.map(({ kind, amount }) => [kind, amount]), [["expense", -500], ["transfer", 300_000]]);
});

test("a transfer can already appear in only one account's check-in", () => {
  let ledger = applyCommand(account(), { type: "save-account", input: { ...input, name: "MMF", type: "money-market" }, balance: 0 }, "mmf");
  ledger = checkIn(ledger, 550_000, 850_000);
  ledger = applyCommand(ledger, { type: "transfer", accountId: "mpesa", toId: "mmf", date, amount: 300_000, fee: 0,
    note: "", beforeSourceCheckIn: "check-in" }, "transfer");
  const projection = project(ledger);
  assert.equal(projection.balances.get("mpesa"), 550_000);
  assert.equal(projection.balances.get("mmf"), 300_000);
  assert.deepEqual(projection.movements.map(({ kind }) => kind), ["transfer"]);
});

test("fixed bills reject overpayments and a stale partial-payment draft", () => {
  let ledger = saveBill(account());
  assert.throws(() => applyCommand(ledger, { ...payment, amount: 120_001 }, "over"), /outstanding/);
  ledger = applyCommand(ledger, { ...payment, amount: 20_000, expectedPaid: 0 }, "first");
  assert.throws(() => applyCommand(ledger, { ...payment, amount: 20_000, expectedPaid: 0 }, "stale"), /Payments on this cycle changed/);
  ledger = applyCommand(ledger, { ...payment, amount: 100_000, expectedPaid: 20_000 }, "final");
  assert.equal(occurrences(ledger, date, date)[0]?.status, "paid");
});

test("voiding a payment retains the record and reopens the cycle", () => {
  let ledger = applyCommand(saveBill(account()), payment, "payment");
  ledger = applyCommand(ledger, { type: "void-entry", entryId: "payment" }, "void");
  assert.equal(ledger.entries.find(({ id }) => id === "payment")?.voidedOn, date);
  assert.equal(project(ledger).balances.get("mpesa"), 850_000);
  assert.equal(project(ledger).movements.length, 0);
  assert.equal(paymentsBetween(ledger, monthStart(date), date), 0);
  assert.equal(occurrences(ledger, date, date)[0]?.status, "due");
  assert.throws(() => applyCommand(ledger, { type: "void-entry", entryId: "mpesa:opening" }, "invalid"), /cannot be voided/);
  ledger = applyCommand(ledger, { type: "occurrence-status", billId: "internet", due: date, status: "skipped" }, "skip");
  assert.equal(occurrences(readLedger(JSON.parse(JSON.stringify(ledger))), date, date)[0]?.status, "skipped");
});

test("voiding an entry cannot make a later balance invalid or leave funds in an inactive account", () => {
  let ledger = applyCommand(account(120_000), { type: "record", accountId: "mpesa", date, amount: 120_000,
    direction: -1, kind: "expense", category: "", note: "" }, "expense");
  ledger = applyCommand(ledger, { type: "archive-account", accountId: "mpesa", archived: true }, "archive");
  assert.throws(() => applyCommand(ledger, { type: "void-entry", entryId: "expense" }, "invalid"), /Reactivate/);
  const inOrder = checkIn(account(), 750_000, 850_000);
  assert.throws(() => readLedger({ ...inOrder, entries: inOrder.entries.map((entry) => ({ ...entry, date })).reverse() }), /invalid account balance/);
});

test("previous-month overdue bills remain actionable and cash flow follows payment date", () => {
  const older = addDays(monthStart(date), -1);
  let ledger = saveBill(account(), { ...bill, firstDue: older });
  assert.ok(billsNeedingAttention(ledger, date).some((item) => item.due === older && item.status === "overdue"));
  ledger = applyCommand(ledger, { ...payment, due: older }, "late-payment");
  assert.ok(!billsNeedingAttention(ledger, date).some((item) => item.due === older));
  assert.equal(paymentsBetween(ledger, monthStart(date), date), payment.amount);
  assert.equal(paymentsBetween(ledger, monthStart(older), older), 0);
});

test("a scheduled edit preserves the reminder policy of today's cycle", () => {
  let ledger = saveBill(account());
  ledger = applyCommand(ledger, { type: "save-bill", billId: "internet", input: { ...bill, reminders: [5] } }, "change");
  assert.deepEqual(revisionOn(ledger.bills[0]!, date)?.details.reminders, bill.reminders);
  assert.deepEqual(revisionOn(ledger.bills[0]!, addDays(date, 1))?.details.reminders, [5]);
});

