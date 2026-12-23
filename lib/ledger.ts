import { addDays, daysBetween, displayDate, today, validDay } from "./calendar";
import { accountInput, billInput, ledgerSchema, MAX_AMOUNT, requireThat, reserveMonth, splitSchema } from "./ledger-schema";
import { closed, currentRevision, occurrenceId, occurrences } from "./bills";
import type { AccountInput, AccountRecord, BillInput, BillStatus, Classification, Entry, Ledger, Snapshot, Split, Transfer } from "./ledger-schema";

export const classificationNames: Record<Classification, string> = {
  "money-in": "Income", expense: "Spending", investment: "Investment return", correction: "Correction", unclassified: "Unclassified",
};
export const defaultCategories = ["Salary", "Side income", "Gift", "Food", "Transport", "Shopping", "Housing", "Utilities", "Internet", "Health", "Fees", "Interest", "Other"];
export type Movement = {
  id: string; entryId: string; date: string; accountId: string; toId?: string; kind: Classification | "transfer" | "bill";
  amount: number; category: string; note: string; title: string; snapshotId?: string; occurrenceId?: string;
};
export const isAmount = (value: number) => Number.isSafeInteger(value) && value >= 0 && value <= MAX_AMOUNT;

export function minorFromText(value: string) {
  const cleaned = value.replace(/[\s,]/g, "");
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  const [whole = "", fraction = ""] = cleaned.split(".");
  const minor = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return isAmount(minor) ? minor : null;
}

export const inputFromMinor = (value: number) => (value / 100).toFixed(value % 100 === 0 ? 0 : 2);

function reconcileSplits(snapshot: Snapshot, variance: number): Split[] {
  if (!variance || snapshot.opening) return [];
  const sameDirection = Math.sign(variance) === Math.sign(snapshot.signedVariance);
  const original = snapshot.splits.reduce((sum, split) => sum + split.amount, 0);
  const usable = sameDirection && original <= Math.abs(variance) ? snapshot.splits : [];
  const remainder = Math.abs(variance) - (usable.length ? original : 0);
  return remainder ? [...usable, { kind: "unclassified", category: "", amount: remainder }] : usable;
}

export function project(ledger: Ledger, through = today()) {
  const balances = new Map<string, number>();
  const snapshots = new Map<string, { entry: Snapshot; expected: number; variance: number }>();
  const last = new Map<string, Snapshot>();
  const movements: Movement[] = [];
  const accounts = new Map(ledger.accounts.map((account) => [account.id, account]));
  const sorted = [...ledger.entries].sort((a, b) => a.date.localeCompare(b.date));
  const beforeCheckIn = new Map<string, { accountId: string; delta: number }[]>();
  const place = (target: string | undefined, accountId: string, delta: number) => {
    if (!target) return;
    const prior = beforeCheckIn.get(target) ?? [];
    prior.push({ accountId, delta });
    beforeCheckIn.set(target, prior);
  };
  for (const entry of sorted) {
    if (entry.date > through) break;
    if (entry.type !== "transfer" || entry.voidedOn) continue;
    place(entry.beforeSourceCheckIn, entry.accountId, -entry.amount - entry.fee);
    place(entry.beforeDestinationCheckIn, entry.toId, entry.amount);
  }
  let invalidBalance = false;
  const adjust = (id: string, delta: number) => {
    const balance = (balances.get(id) ?? 0) + delta;
    if (!balances.has(id) || !isAmount(balance)) invalidBalance = true;
    balances.set(id, balance);
  };
  for (const entry of sorted) {
    if (entry.date > through) break;
    for (const leg of beforeCheckIn.get(entry.id) ?? []) adjust(leg.accountId, leg.delta);
    if (entry.voidedOn) continue;
    const name = accounts.get(entry.accountId)?.name ?? "Account";
    const base = { id: entry.id, entryId: entry.id, accountId: entry.accountId, date: entry.date, note: entry.note };
    if (entry.type === "snapshot") {
      if (balances.has(entry.accountId) === entry.opening) invalidBalance = true;
      const expected = balances.get(entry.accountId) ?? 0;
      const variance = entry.opening ? 0 : entry.balance - expected;
      snapshots.set(entry.id, { entry, expected, variance });
      balances.set(entry.accountId, entry.balance);
      last.set(entry.accountId, entry);
      reconcileSplits(entry, variance).forEach((split, index) => movements.push({
        ...base, id: entry.id + ":" + index, kind: split.kind, amount: split.amount * Math.sign(variance),
        category: split.category, title: name, snapshotId: entry.id,
      }));
    } else if (entry.type === "transfer") {
      if (!entry.beforeSourceCheckIn) adjust(entry.accountId, -entry.amount - entry.fee);
      if (!entry.beforeDestinationCheckIn) adjust(entry.toId, entry.amount);
      movements.push({ ...base, kind: "transfer", toId: entry.toId, amount: entry.amount, category: "Transfer", title: name + " → " + (accounts.get(entry.toId)?.name ?? "Account") });
      if (entry.fee) movements.push({ ...base, id: entry.id + ":fee", kind: "expense", amount: -entry.fee, category: "Fees", title: "Transfer fee" });
    } else if (entry.type === "payment") {
      adjust(entry.accountId, -entry.amount);
      movements.push({ ...base, kind: "bill", amount: -entry.amount, category: entry.occurrence.category, title: entry.occurrence.title, occurrenceId: entry.occurrence.id });
    } else {
      adjust(entry.accountId, entry.direction * entry.amount);
      movements.push({ ...base, kind: entry.kind, amount: entry.direction * entry.amount, category: entry.category, title: name });
    }
  }
  return { balances, snapshots, last, movements: movements.reverse(), invalidBalance };
}

export function trackedTotal(ledger: Ledger, date: string) {
  const { balances } = project(ledger, date);
  return ledger.accounts.filter((account) => account.includeInTotal).reduce((sum, account) => sum + (balances.get(account.id) ?? 0), 0);
}

export function trendFor(ledger: Ledger, start: string, end: string, points = 10) {
  const range = daysBetween(start, end);
  return Array.from({ length: points }, (_, index) => trackedTotal(ledger, addDays(start, Math.round((range * index) / (points - 1)))));
}

function activeAccount(ledger: Ledger, id: string) {
  const account = ledger.accounts.find((item) => item.id === id);
  requireThat(account && !account.archived, "Select an active account.");
  return account;
}

function checkDate(ledger: Ledger, accountId: string, date: string) {
  requireThat(validDay(date) && date <= today(), "Enter a date through today in YYYY-MM-DD format.");
  const opening = ledger.entries.find((entry) => entry.type === "snapshot" && entry.opening && entry.accountId === accountId);
  requireThat(opening && date >= opening.date, "The date must be on or after the account opened.");
}

function wellFunded(ledger: Ledger) {
  const { invalidBalance, balances } = project(ledger);
  requireThat(!invalidBalance, "This would make an account balance invalid. Check the date, amount and available balance.");
  requireThat(ledger.accounts.every((account) => !account.archived || balances.get(account.id) === 0), "Reactivate the affected account before changing its balance.");
  return ledger;
}

function matchesCheckIn(entry: Entry | undefined, accountId: string, date: string) {
  return entry?.type === "snapshot" && !entry.opening && entry.accountId === accountId && entry.date === date;
}

function transferPlacementValid(entry: Transfer, byId: Map<string, Entry>) {
  return (!entry.beforeSourceCheckIn || matchesCheckIn(byId.get(entry.beforeSourceCheckIn), entry.accountId, entry.date))
    && (!entry.beforeDestinationCheckIn || matchesCheckIn(byId.get(entry.beforeDestinationCheckIn), entry.toId, entry.date));
}

function assertSplits(splits: Split[], variance: number) {
  requireThat(splits.length <= 20 && splits.every((split) => splitSchema.safeParse(split).success), "Check the classification and amounts.");
  requireThat(splits.reduce((sum, split) => sum + split.amount, 0) === Math.abs(variance), "The classifications must add up to the balance difference.");
  requireThat(splits.every((split) => (split.kind !== "expense" || variance < 0) && (split.kind !== "money-in" || variance > 0)), "Income must increase the balance and spending must decrease it.");
}

export type Command =
  | { type: "save-account"; accountId?: string; input: AccountInput; balance?: number; date?: string }
  | { type: "archive-account"; accountId: string; archived: boolean }
  | { type: "check-in"; accountId: string; date: string; balance: number; expected: number; splits: Split[]; note: string }
  | { type: "classify"; snapshotId: string; variance: number; splits: Split[] }
  | { type: "record"; accountId: string; date: string; kind: Classification; category: string; amount: number; direction: 1 | -1; note: string; beforeSnapshotId?: string }
  | { type: "transfer"; accountId: string; toId: string; date: string; amount: number; fee: number; note: string; beforeSourceCheckIn?: string; beforeDestinationCheckIn?: string }
  | { type: "save-bill"; billId?: string; input: BillInput }
  | { type: "bill-status"; billId: string; status: BillStatus }
  | { type: "pay"; billId: string; due: string; accountId: string; date: string; amount: number; final: boolean; note: string; reference: string; beforeSnapshotId?: string; expectedPaid?: number }
  | { type: "void-entry"; entryId: string }
  | { type: "occurrence-status"; billId: string; due: string; status: "skipped" | "waived" | "reopen" }
  | { type: "profile"; updates: Partial<Ledger["profile"]> }
  | { type: "reserve"; month: string; amount: number }
  | { type: "custom"; list: "labels" | "categories"; name: string };

export function applyCommand(ledger: Ledger, command: Command, id: string): Ledger {
  const date = today();
  switch (command.type) {
    case "void-entry": {
      const item = ledger.entries.find((entry) => entry.id === command.entryId);
      requireThat(item && !item.voidedOn && !(item.type === "snapshot" && item.opening), "This entry cannot be voided.");
      return wellFunded({ ...ledger, entries: ledger.entries.map((entry) => entry.id === item.id ? { ...entry, voidedOn: date } : entry) });
    }
    case "save-account": {
      const input = accountInput.parse(command.input);
      if (command.accountId) {
        requireThat(ledger.accounts.some((item) => item.id === command.accountId), "Account was not found.");
        return { ...ledger, accounts: ledger.accounts.map((item) => item.id === command.accountId ? { ...item, ...input } : item) };
      }
      const start = command.date ?? date;
      const balance = command.balance ?? 0;
      requireThat(validDay(start) && start <= date && isAmount(balance), "Enter a valid opening balance and date.");
      const account: AccountRecord = { ...input, id, archived: false };
      const entry: Entry = { type: "snapshot", id: id + ":opening", accountId: id, date: start, balance, note: "", opening: true, signedVariance: 0, splits: [] };
      return { ...ledger, accounts: [account, ...ledger.accounts], entries: [...ledger.entries, entry] };
    }
    case "archive-account": {
      const account = ledger.accounts.find(({ id }) => id === command.accountId);
      requireThat(account, "Account was not found.");
      if (command.archived) requireThat(project(ledger).balances.get(account.id) === 0, "Move or reconcile the remaining balance before inactivating this account.");
      return { ...ledger, accounts: ledger.accounts.map((item) => item.id === account.id ? { ...item, archived: command.archived } : item) };
    }
    case "check-in": {
      activeAccount(ledger, command.accountId);
      checkDate(ledger, command.accountId, command.date);
      requireThat(isAmount(command.balance), "Enter a valid observed balance.");
      const expected = project(ledger, command.date).balances.get(command.accountId) ?? 0;
      requireThat(expected === command.expected, "The expected balance changed. Review the new difference before saving.");
      const signedVariance = command.balance - expected;
      assertSplits(command.splits, signedVariance);
      const entry: Snapshot = { type: "snapshot", id, accountId: command.accountId, date: command.date, balance: command.balance, note: command.note, opening: false, splits: command.splits, signedVariance };
      return wellFunded({ ...ledger, entries: [...ledger.entries, entry] });
    }
    case "classify": {
      const snapshot = project(ledger).snapshots.get(command.snapshotId);
      requireThat(snapshot && !snapshot.entry.opening && snapshot.variance === command.variance, "The difference changed. Reopen this check-in to review it.");
      assertSplits(command.splits, snapshot.variance);
      return { ...ledger, entries: ledger.entries.map((entry) => entry.type === "snapshot" && entry.id === command.snapshotId ? { ...entry, splits: command.splits, signedVariance: snapshot.variance } : entry) };
    }
    case "record":
    case "transfer":
    case "pay": {
      const { accountId, amount, note } = command;
      activeAccount(ledger, accountId);
      checkDate(ledger, accountId, command.date);
      requireThat(isAmount(amount) && amount > 0, "Enter an amount greater than zero.");
      const base = { id, accountId, amount, date: command.date, note };
      let entry: Entry;
      if (command.type === "transfer") {
        activeAccount(ledger, command.toId);
        checkDate(ledger, command.toId, command.date);
        requireThat(accountId !== command.toId && isAmount(command.fee), "Select two different accounts and enter a valid fee.");
        entry = { ...base, type: "transfer", toId: command.toId, fee: command.fee, beforeSourceCheckIn: command.beforeSourceCheckIn, beforeDestinationCheckIn: command.beforeDestinationCheckIn };
        const checkIns = new Map(ledger.entries.filter((item) => !item.voidedOn).map((item) => [item.id, item]));
        requireThat(transferPlacementValid(entry, checkIns), "Choose a check-in from the corresponding account and date.");
      } else if (command.type === "record") {
        assertSplits([{ kind: command.kind, category: command.category, amount }], command.direction * amount);
        entry = { ...base, type: "activity", kind: command.kind, category: command.category, direction: command.direction };
      } else {
        const item = occurrences(ledger, command.due, command.due, date, command.billId)[0];
        requireThat(item && !closed(item), "This bill cycle is closed.");
        requireThat(command.expectedPaid === undefined || item.paid === command.expectedPaid, "Payments on this cycle changed. Review the outstanding balance before saving.");
        requireThat(Number.isSafeInteger(item.paid + amount), "This payment exceeds the supported total.");
        requireThat(item.variable || (amount <= item.remaining && (!command.final || amount === item.remaining)),
          "For a fixed bill, enter an amount up to the outstanding balance. The cycle closes when fully paid.");
        const { id: occurrenceKey, billId, due, title, category, expected, variable } = item;
        entry = { ...base, type: "payment", occurrence: { id: occurrenceKey, billId, due, title, category, expected, variable }, reference: command.reference, final: command.final };
      }
      const entries = [...ledger.entries];
      if (command.type !== "transfer" && command.beforeSnapshotId) {
        const index = entries.findIndex((item) => item.id === command.beforeSnapshotId && !item.voidedOn && matchesCheckIn(item, accountId, command.date));
        requireThat(index >= 0, "Choose a check-in for the same date and account.");
        entries.splice(index, 0, entry);
      } else entries.push(entry);
      return wellFunded({ ...ledger, entries });
    }
    case "save-bill":
    case "bill-status": {
      const bill = ledger.bills.find((item) => item.id === command.billId);
      requireThat(!command.billId || bill, "Bill was not found.");
      const prior = bill ? currentRevision(bill) : null;
      const details = command.type === "save-bill" ? billInput.parse(command.input) : prior!.details;
      if (command.type === "save-bill" && details.preferredAccountId && details.preferredAccountId !== prior?.details.preferredAccountId) activeAccount(ledger, details.preferredAccountId);
      const status = command.type === "save-bill" ? prior?.status ?? "active" : command.status;
      const from = bill ? addDays(date, 1) : details.firstDue > date ? date : details.firstDue;
      const revision = { details, status, from };
      const updated = { id: bill?.id ?? id, revisions: [...(bill?.revisions.filter((item) => item.from < from) ?? []), revision] };
      return { ...ledger, bills: bill ? ledger.bills.map((item) => item.id === bill.id ? updated : item) : [updated, ...ledger.bills] };
    }
    case "occurrence-status": {
      const item = occurrences(ledger, command.due, command.due, date, command.billId)[0];
      requireThat(item && !item.payments.length, "Only unpaid bill cycles can be skipped or waived.");
      const overrides = ledger.overrides.filter(({ occurrence }) => occurrence.id !== item.id);
      if (command.status !== "reopen") {
        const { id, billId, due, title, category, expected, variable } = item;
        overrides.push({ occurrence: { id, billId, due, title, category, expected, variable }, status: command.status });
      }
      return { ...ledger, overrides };
    }
    case "profile":
      return { ...ledger, profile: ledgerSchema.shape.profile.parse({ ...ledger.profile, ...command.updates }) };
    case "reserve":
      requireThat(isAmount(command.amount) && reserveMonth.safeParse(command.month).success, "Enter a valid amount and month.");
      return { ...ledger, reserves: { ...ledger.reserves, [command.month]: command.amount } };
    case "custom": {
      const name = command.name.trim();
      requireThat(name.length > 0 && name.length <= 100, "Enter a name up to 100 characters.");
      requireThat(!ledger[command.list].some((item) => item.toLowerCase() === name.toLowerCase()), "That name already exists.");
      return { ...ledger, [command.list]: [...ledger[command.list], name] };
    }
  }
}

export function readLedger(value: unknown): Ledger {
  const result = ledgerSchema.safeParse(value);
  requireThat(result.success, "This file has an invalid or unsupported FinanceFlow format.");
  const ledger = result.data;
  const date = today();
  const accounts = new Map(ledger.accounts.map((item) => [item.id, item]));
  const bills = new Map(ledger.bills.map((item) => [item.id, item]));
  const entries = new Map(ledger.entries.map((item) => [item.id, item]));
  const overriddenCycles = new Set(ledger.overrides.map(({ occurrence }) => occurrence.id));
  const openings = new Map(ledger.entries.filter((entry): entry is Snapshot => entry.type === "snapshot" && entry.opening).map((entry) => [entry.accountId, entry.date]));
  const consistent = accounts.size === ledger.accounts.length && bills.size === ledger.bills.length
    && entries.size === ledger.entries.length
    && overriddenCycles.size === ledger.overrides.length
    && openings.size === ledger.accounts.length
    && ledger.entries.filter((entry) => entry.type === "snapshot" && entry.opening).length === accounts.size
    && ledger.bills.every((bill) => bill.revisions.every((revision, index) =>
      (!index || revision.from > bill.revisions[index - 1]!.from) && (!revision.details.preferredAccountId || accounts.has(revision.details.preferredAccountId))))
    && ledger.entries.every((entry) => accounts.has(entry.accountId) && entry.date >= (openings.get(entry.accountId) ?? "9999") && entry.date <= date
      && (!entry.voidedOn || (entry.voidedOn >= entry.date && !(entry.type === "snapshot" && entry.opening)))
      && (entry.type !== "transfer" || entry.toId !== entry.accountId && entry.date >= (openings.get(entry.toId) ?? "9999") && transferPlacementValid(entry, entries))
      && (entry.type !== "payment" || bills.has(entry.occurrence.billId) && entry.occurrence.id === occurrenceId(entry.occurrence.billId, entry.occurrence.due)))
    && ledger.overrides.every(({ occurrence }) => bills.has(occurrence.billId) && occurrence.id === occurrenceId(occurrence.billId, occurrence.due))
    && !ledger.entries.some((entry) => entry.type === "payment" && !entry.voidedOn && overriddenCycles.has(entry.occurrence.id));
  requireThat(consistent, "This data contains duplicate or missing account and bill records.");
  const projection = project(ledger);
  requireThat(!projection.invalidBalance && ledger.accounts.every((account) => !account.archived || projection.balances.get(account.id) === 0), "This data contains an invalid account balance.");
  ledger.entries.forEach((entry) => {
    if (entry.type === "snapshot") assertSplits(entry.splits, entry.opening ? 0 : entry.signedVariance);
    if (entry.type === "activity") assertSplits([{ kind: entry.kind, category: entry.category, amount: entry.amount }], entry.direction * entry.amount);
  });
  return { ...ledger, version: 2 };
}

export function movementLabel(item: Movement) {
  return [item.category || (item.kind === "bill" ? "Bill payment" : item.kind === "transfer" ? "Transfer" : classificationNames[item.kind]), displayDate(item.date, { day: "numeric", month: "short" })].join(" · ");
}
