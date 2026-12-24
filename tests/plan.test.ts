/// <reference types="node" />
import assert from "node:assert/strict";
import { createDecipheriv, pbkdf2Sync } from "node:crypto";
import { test } from "node:test";
import { addMonths, today } from "../lib/calendar";
import { inspectBackup, openBackup, writeBackup } from "../lib/backup-format";
import { applyCommand, project } from "../lib/ledger";
import { emptyLedger, type Ledger } from "../lib/ledger-schema";
import { budgetProgress, cashFlow, goalProgress, incomePlan, spendingByCategory } from "../lib/plan";

const date = today();
const run = (ledger: Ledger, command: Parameters<typeof applyCommand>[1], id: string) => applyCommand(ledger, command, id);
const base = () => {
  let ledger = run(emptyLedger, { type: "save-account", input: { name: "Bank", provider: "", type: "bank", label: "", note: "", includeInTotal: true }, balance: 10_000_000, date }, "bank");
  ledger = run(ledger, { type: "save-income", input: { name: "Salary", expected: 8_000_000, accountId: "bank", day: 28 } }, "salary");
  ledger = run(ledger, { type: "save-bill", input: { name: "Rent", category: "Housing", note: "", reference: "", preferredAccountId: "bank", expected: 3_000_000, variable: false, firstDue: date,
    end: null, repeat: "monthly", intervalDays: 30, reminders: [], incomeId: "salary" } }, "rent");
  ledger = run(ledger, { type: "save-budget", input: { category: "Food", limit: 1_000_000, incomeId: "salary", accountId: null } }, "food");
  ledger = run(ledger, { type: "save-budget", input: { category: "Transport", limit: 500_000, incomeId: null, accountId: null } }, "transport");
  return run(ledger, { type: "record", accountId: "bank", date, kind: "expense", category: "Food", amount: 1_200_000, direction: -1, note: "" }, "meal");
};

test("each income source shows what it covers and what is left", () => {
  const plan = incomePlan(base(), date, date);
  assert.equal(plan.sources[0]?.committed, 4_000_000);
  assert.equal(plan.sources[0]?.left, 4_000_000);
  assert.equal(plan.unassigned.committed, 500_000);
  assert.equal(plan.left, 3_500_000);
  const removed = run(base(), { type: "remove", list: "incomes", id: "salary" }, "x");
  assert.equal(incomePlan(removed, date, date).unassigned.committed, 4_500_000);
});

test("budgets, cash flow and categories follow recorded spending", () => {
  const ledger = base();
  const [food] = budgetProgress(ledger, date, date);
  assert.deepEqual([food?.category, food?.used, food?.left], ["Food", 1_200_000, -200_000]);
  assert.equal(budgetProgress(ledger, addMonths(date, -1), date)[0]?.used, 0);
  assert.deepEqual([cashFlow(ledger, date, date).spending, cashFlow(ledger, date, date).income], [1_200_000, 0]);
  assert.deepEqual(spendingByCategory(project(ledger).movements), [{ label: "Food", amount: 1_200_000, count: 1 }]);
  assert.throws(() => run(ledger, { type: "save-budget", input: { category: "Food", limit: 5, incomeId: null, accountId: null } }, "again"), /already have a budget/);
});

test("goals follow a linked account or a manual amount", () => {
  const ledger = base();
  const goal = { id: "g", name: "Land", target: 17_600_000, due: addMonths(date, 4), accountId: "bank", saved: 0 };
  assert.deepEqual(goalProgress(ledger, goal, date), { saved: 8_800_000, left: 8_800_000, share: 0.5, monthly: 2_200_000 });
  assert.equal(goalProgress(ledger, { ...goal, accountId: null, saved: 17_600_000 }, date).share, 1);
});

test("an activity can be edited and turned into a transfer", () => {
  const mmf = { name: "MMF", provider: "", type: "money-market", label: "", note: "", includeInTotal: true } as const;
  const late = run(run(base(), { type: "save-account", input: mmf, balance: 1_200_000, date }, "mmf"), { type: "to-transfer", entryId: "meal", otherId: "mmf" }, "x");
  assert.deepEqual([project(late).balances.get("mmf"), cashFlow(late, date, date).spending], [1_200_000, 0]);
  let ledger = run(emptyLedger, { type: "save-account", input: mmf, balance: 0, date }, "mmf");
  ledger = run(ledger, { type: "save-account", input: { ...mmf, name: "Bank", type: "bank" }, balance: 10_000_000, date }, "bank");
  ledger = run(ledger, { type: "record", accountId: "bank", date, kind: "expense", category: "Food", amount: 1_200_000, direction: -1, note: "" }, "meal");
  ledger = run(ledger, { type: "edit-activity", entryId: "meal", accountId: "bank", date, kind: "expense", category: "Eating out", amount: 900_000, direction: -1, note: "", title: "Dinner" }, "x");
  assert.equal(project(ledger).balances.get("bank"), 9_100_000);
  ledger = run(ledger, { type: "to-transfer", entryId: "meal", otherId: "mmf" }, "x");
  assert.deepEqual([project(ledger).balances.get("bank"), project(ledger).balances.get("mmf")], [9_100_000, 900_000]);
  assert.equal(cashFlow(ledger, date, date).spending, 0);
});

test("a backup opens only with its password and carries everything", async () => {
  const content = { ledger: base(), images: { bank: "data:image/png;base64,AAAA" }, credential: { identifier: "a@b.co", salt: "0".repeat(32), verifier: "1".repeat(64) } };
  const text = await writeBackup(content, "correct horse");
  assert.ok(!text.includes("Salary") && !text.includes("a@b.co"));
  const file = inspectBackup(text);
  assert.ok("locked" in file);
  await assert.rejects(openBackup(file.locked, "wrong horse"), /does not open/);
  assert.deepEqual(JSON.parse(JSON.stringify(await openBackup(file.locked, "correct horse"))), JSON.parse(JSON.stringify(content)));
  const damaged = { ...file.locked, data: file.locked.data.slice(0, -8) + "AAAAAAA=" };
  await assert.rejects(openBackup(damaged, "correct horse"), /does not open/);
  // Any standard AES-256-GCM implementation, such as Android's, can open the same file.
  const bytes = Buffer.from(file.locked.data, "base64");
  const key = pbkdf2Sync("correct horse", Buffer.from(file.locked.salt, "base64"), file.locked.rounds, 32, "sha256");
  const decipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
  decipher.setAuthTag(bytes.subarray(-16));
  assert.equal(JSON.parse(decipher.update(bytes.subarray(12, -16)).toString("utf8") + decipher.final("utf8")).ledger.version, 3);
});

test("older readable backups still restore", () => {
  const ledger = base();
  const { incomes, budgets, goals, rules, messages, ...old } = ledger;
  const result = inspectBackup(JSON.stringify({ format: "financeflow-backup", exportedAt: "x", data: { ...old, version: 2, profile: { name: "Old", masked: false, reminders: false, freshnessDays: 0, monthlyReview: false } } }));
  assert.ok("content" in result && result.content.ledger.goals.length === 0 && result.content.ledger.profile.lockAfter === 1);
  assert.throws(() => inspectBackup("{}"), /not a FinanceFlow backup/);
});
