import { addDays, addMonths, monthStart } from "./calendar";
import { billTotals, monthlyBills, revisionOn } from "./bills";
import { project, type Movement } from "./ledger";
import type { Goal, Ledger } from "./ledger-schema";

export const monthEnd = (day: string) => addDays(addMonths(monthStart(day), 1), -1);
export const isSpending = (item: Movement) => item.kind === "expense" || item.kind === "bill";

export function movementsBetween(ledger: Ledger, from: string, to: string, through: string) {
  return project(ledger, through).movements.filter((item) => item.date >= from && item.date <= to);
}

/** Spending against each budget in the month holding `day`. */
export function budgetProgress(ledger: Ledger, day: string, today: string) {
  const spent = new Map<string, number>();
  for (const item of movementsBetween(ledger, monthStart(day), monthEnd(day), today)) {
    if (isSpending(item)) spent.set(item.category, (spent.get(item.category) ?? 0) - item.amount);
  }
  return ledger.budgets.map((budget) => {
    const used = Math.max(0, spent.get(budget.category) ?? 0);
    return { ...budget, used, left: budget.limit - used, share: used / budget.limit };
  }).sort((a, b) => b.share - a.share);
}

/** What each income source has to cover this month: the bills due and the budgets assigned to it. */
export function incomePlan(ledger: Ledger, day: string, today: string) {
  const bills = monthlyBills(ledger, day).filter(({ status }) => status !== "skipped" && status !== "waived");
  const byId = new Map(ledger.bills.map((bill) => [bill.id, bill]));
  const incomeOf = (billId: string, due: string) => {
    const bill = byId.get(billId);
    return (bill && revisionOn(bill, due)?.details.incomeId) || null;
  };
  const received = movementsBetween(ledger, monthStart(day), monthEnd(day), today).filter(({ kind }) => kind === "money-in");
  const collect = (incomeId: string | null) => {
    const own = bills.filter((item) => incomeOf(item.billId, item.due) === incomeId);
    const budgets = ledger.budgets.filter((budget) => budget.incomeId === incomeId);
    return { bills: own, budgets, committed: billTotals(own).expected + budgets.reduce((sum, { limit }) => sum + limit, 0) };
  };
  const sources = ledger.incomes.map((income) => {
    const plan = collect(income.id);
    return { ...income, ...plan, left: income.expected - plan.committed,
      received: received.filter((item) => item.category === income.name).reduce((sum, item) => sum + item.amount, 0) };
  });
  const expected = ledger.incomes.reduce((sum, item) => sum + item.expected, 0);
  const unassigned = collect(null);
  const committed = unassigned.committed + sources.reduce((sum, item) => sum + item.committed, 0);
  return { sources, unassigned, expected, committed, left: expected - committed };
}

/** A goal tied to an account follows its balance; otherwise it follows the amount set aside by hand. */
export function goalProgress(ledger: Ledger, goal: Goal, today: string) {
  const saved = goal.accountId ? project(ledger, today).balances.get(goal.accountId) ?? 0 : goal.saved;
  const left = Math.max(0, goal.target - saved);
  const months = goal.due && goal.due > today ? Math.max(1, (Number(goal.due.slice(0, 4)) - Number(today.slice(0, 4))) * 12 + Number(goal.due.slice(5, 7)) - Number(today.slice(5, 7))) : 0;
  return { saved, left, share: Math.min(1, saved / goal.target), monthly: months && left ? Math.ceil(left / months) : 0 };
}

export function cashFlow(ledger: Ledger, day: string, today: string) {
  let income = 0, spending = 0, unknown = 0;
  for (const item of movementsBetween(ledger, monthStart(day), monthEnd(day), today)) {
    if (item.kind === "money-in" || (item.kind === "investment" && item.amount > 0)) income += item.amount;
    else if (isSpending(item)) spending -= item.amount;
    else if (item.kind === "unclassified") unknown += 1;
  }
  return { month: monthStart(day), income, spending, net: income - spending, unknown };
}

export const recentCashFlow = (ledger: Ledger, day: string, today: string, months = 6) =>
  Array.from({ length: months }, (_, index) => cashFlow(ledger, addMonths(monthStart(day), index - months + 1), today));

function totals(items: Movement[], key: (item: Movement) => string) {
  const sums = new Map<string, { amount: number; count: number }>();
  for (const item of items) {
    const sum = sums.get(key(item)) ?? { amount: 0, count: 0 };
    sum.amount -= item.amount;
    sum.count += 1;
    sums.set(key(item), sum);
  }
  return [...sums].map(([label, value]) => ({ label, ...value })).filter(({ amount }) => amount > 0).sort((a, b) => b.amount - a.amount);
}
export const spendingByCategory = (items: Movement[]) => totals(items.filter(isSpending), (item) => item.category || "Not sorted");
export const spendingByPlace = (items: Movement[]) => totals(items.filter((item) => isSpending(item) && item.category !== "Fees"), (item) => item.title);
