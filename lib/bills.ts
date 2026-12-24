import { addDays, addMonths, daysBetween, monthStart, today } from "./calendar";
import type { Bill, BillInput, Ledger, Occurrence } from "./ledger-schema";

export const billCategories = ["Housing", "Utilities", "Internet", "Electricity", "Water", "Insurance", "Subscriptions", "Loan repayment", "Education", "Other"];
export const repeatNames = { weekly: "Weekly", monthly: "Monthly", quarterly: "Quarterly", yearly: "Yearly", custom: "Every N days" } as const;
export const occurrenceId = (billId: string, due: string) => billId + ":" + due;
export const currentRevision = (bill: Bill) => bill.revisions[bill.revisions.length - 1]!;
export const revisionOn = (bill: Bill, day: string) => bill.revisions.findLast(({ from }) => from <= day);
export const closed = (item: OccurrenceView) => ["paid", "skipped", "waived"].includes(item.status);

export function dueAt(details: BillInput, index: number) {
  const { repeat, firstDue, intervalDays } = details;
  if (repeat === "weekly" || repeat === "custom") return addDays(firstDue, index * (repeat === "weekly" ? 7 : intervalDays));
  return addMonths(firstDue, index * (repeat === "quarterly" ? 3 : repeat === "yearly" ? 12 : 1));
}

function firstIndex(details: BillInput, from: string) {
  if (from <= details.firstDue) return 0;
  if (details.repeat === "weekly" || details.repeat === "custom") {
    return Math.ceil(daysBetween(details.firstDue, from) / (details.repeat === "weekly" ? 7 : details.intervalDays));
  }
  const elapsedMonths = (Number(from.slice(0, 4)) - Number(details.firstDue.slice(0, 4))) * 12
    + Number(from.slice(5, 7)) - Number(details.firstDue.slice(5, 7));
  const interval = details.repeat === "quarterly" ? 3 : details.repeat === "yearly" ? 12 : 1;
  const index = Math.floor(elapsedMonths / interval);
  return dueAt(details, index) < from ? index + 1 : index;
}

export type OccurrenceView = Occurrence & {
  paid: number; remaining: number;
  status: "upcoming" | "due" | "overdue" | "partially paid" | "paid" | "skipped" | "waived";
  payments: Extract<Ledger["entries"][number], { type: "payment" }>[];
};

export function occurrences(ledger: Ledger, from: string, to: string, asOf = today(), billId?: string): OccurrenceView[] {
  const items = new Map<string, Occurrence>();
  const matches = (item: Occurrence) => (!billId || item.billId === billId) && item.due >= from && item.due <= to;
  for (const bill of ledger.bills) {
    if (billId && bill.id !== billId) continue;
    bill.revisions.forEach(({ from: effective, status, details }, revisionIndex) => {
      if (status !== "active") return;
      const next = bill.revisions[revisionIndex + 1]?.from;
      const lower = from > effective ? from : effective;
      const upper = [to, details.end, next ? addDays(next, -1) : null].filter((value): value is string => value !== null).sort()[0]!;
      if (lower > upper) return;
      for (let index = firstIndex(details, lower); ; index += 1) {
        const due = dueAt(details, index);
        if (due > upper) break;
        const id = occurrenceId(bill.id, due);
        items.set(id, { id, billId: bill.id, due, title: details.name, expected: details.expected, category: details.category, variable: details.variable });
      }
    });
  }
  const payments = new Map<string, OccurrenceView["payments"]>();
  for (const entry of ledger.entries) {
    if (entry.type !== "payment" || !matches(entry.occurrence)) continue;
    items.set(entry.occurrence.id, entry.occurrence);
    if (entry.voidedOn) continue;
    const group = payments.get(entry.occurrence.id) ?? [];
    group.push(entry);
    payments.set(entry.occurrence.id, group);
  }
  const overrides = new Map(ledger.overrides.map(({ occurrence, status }) => {
    if (matches(occurrence)) items.set(occurrence.id, occurrence);
    return [occurrence.id, status] as const;
  }));
  return [...items.values()].sort((a, b) => a.due.localeCompare(b.due) || a.title.localeCompare(b.title)).map((item) => {
    const records = payments.get(item.id) ?? [];
    const paid = records.reduce((sum, entry) => sum + entry.amount, 0);
    const final = records.some((entry) => entry.final);
    const status = overrides.get(item.id) ?? (final || (!item.variable && paid >= item.expected) ? "paid"
      : paid > 0 ? "partially paid" : item.due < asOf ? "overdue" : item.due === asOf ? "due" : "upcoming");
    return { ...item, paid, remaining: ["paid", "skipped", "waived"].includes(status) ? 0 : Math.max(0, item.expected - paid), status, payments: records };
  });
}

export function billsNeedingAttention(ledger: Ledger, date: string, daysAhead = 7) {
  const first = ledger.bills.map((bill) => bill.revisions[0]!.from).sort()[0] ?? date;
  return occurrences(ledger, first, addDays(date, daysAhead), date).filter((item) => !closed(item));
}

export function paymentsBetween(ledger: Ledger, from: string, through: string) {
  return ledger.entries.reduce((total, entry) => entry.type === "payment" && !entry.voidedOn
    && entry.date >= from && entry.date <= through ? total + entry.amount : total, 0);
}

export function monthlyBills(ledger: Ledger, day: string) {
  const start = monthStart(day);
  return occurrences(ledger, start, addDays(addMonths(start, 1), -1));
}

export function billTotals(items: OccurrenceView[], asOf = today()) {
  return items.reduce((totals, item) => ({
    expected: totals.expected + item.expected, paid: totals.paid + item.paid,
    remaining: totals.remaining + item.remaining,
    overdue: totals.overdue + (!closed(item) && item.due < asOf ? item.remaining : 0),
  }), { expected: 0, paid: 0, remaining: 0, overdue: 0 });
}

export function reserveTarget(ledger: Ledger, month: string) {
  const start = monthStart(month);
  const end = addDays(addMonths(start, 1), -1);
  const bills = new Map(ledger.bills.map((bill) => [bill.id, bill]));
  const recurring = monthlyBills(ledger, month).filter((item) => {
    const bill = bills.get(item.billId);
    const revision = bill ? revisionOn(bill, item.due) : undefined;
    return revision?.details.repeat !== "yearly" && revision?.details.repeat !== "quarterly";
  }).reduce((total, item) => total + item.expected, 0);
  const equivalents = ledger.bills.reduce((sum, bill) => {
    const revision = revisionOn(bill, end);
    if (!revision || revision.status !== "active" || (revision.details.end && revision.details.end < start)) return sum;
    const { repeat, expected } = revision.details;
    return sum + (repeat === "yearly" ? Math.round(expected / 12) : repeat === "quarterly" ? Math.round(expected / 3) : 0);
  }, 0);
  return recurring + equivalents;
}
