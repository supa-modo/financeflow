import { addDays, addMonths, daysBetween, displayDate, monthStart, timeOf } from "./calendar";
import { classificationNames, project, type Movement } from "./ledger";
import type { AccountRecord, Ledger } from "./ledger-schema";

export type AccountView = AccountRecord & { balance: number; checked: string; age: number };

export function accountViews(ledger: Ledger, date: string): AccountView[] {
  const { balances, last } = project(ledger, date);
  return ledger.accounts.map((account) => {
    const checked = last.get(account.id)?.date ?? date;
    return { ...account, balance: balances.get(account.id) ?? 0, checked, age: daysBetween(checked, date) };
  });
}
export const activeAccounts = (ledger: Ledger, date: string) => accountViews(ledger, date).filter(({ archived }) => !archived);

export const ranges = [{ key: "week", label: "1W" }, { key: "month", label: "1M" }, { key: "quarter", label: "3M" }, { key: "half", label: "6M" }, { key: "year", label: "1Y" }] as const;
export type Range = typeof ranges[number]["key"];
export function rangeStart(range: Range, date: string) {
  if (range === "week") return addDays(date, -7);
  return addMonths(date, range === "month" ? -1 : range === "quarter" ? -3 : range === "half" ? -6 : -12);
}
export const firstDay = (ledger: Ledger, date: string, accountId?: string) =>
  ledger.entries.reduce((first, entry) => ((!accountId || entry.accountId === accountId) && entry.date < first ? entry.date : first), date);

export const monthName = (day: string, year = true) => displayDate(day, year ? { month: "long", year: "numeric" } : { month: "long" });
export const sameMonth = (a: string, b: string) => monthStart(a) === monthStart(b);

export function dayLabel(day: string, date: string) {
  if (day === date) return "Today";
  if (day === addDays(date, -1)) return "Yesterday";
  return displayDate(day, day.slice(0, 4) === date.slice(0, 4) ? { weekday: "short", day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" });
}

/** One line about how a balance moved between two days. */
export function changeText(from: number, to: number, start: string, date: string, money: (cents: number) => string) {
  if (start === date) return "Tracking started today";
  const since = " since " + displayDate(start, { day: "numeric", month: "short" });
  return from === to ? "No change" + since : (to < from ? "Down " : "Up ") + money(Math.abs(to - from)) + since;
}

export const movementType = (item: Movement) => item.kind === "transfer" ? "Transfer" : item.category || (item.kind === "bill" ? "Bill" : item.kind === "expense" || item.kind === "money-in" ? "Needs a category" : classificationNames[item.kind]);
export const movementTime = (item: Movement) => (item.at ? timeOf(item.at) : "");
/** Direction of a transfer as seen from one account. */
export const signedFor = (item: Movement, accountId?: string) => (item.kind === "transfer" ? (accountId ? (item.toId === accountId ? item.amount : -item.amount) : 0) : item.amount);
