import { saveExport } from "./backup";
import { project } from "./ledger";
import type { Ledger } from "./ledger-schema";
import { movementTime } from "./view";

function csvField(value: string | number) {
  // A leading = + - or @ would run as a formula when a spreadsheet opens the file.
  const text = typeof value === "string" && /^\s*[=+@\-]/.test(value) ? "'" + value : String(value);
  return '"' + text.replace(/"/g, '""') + '"';
}

export function activityCsv(ledger: Ledger, date: string) {
  const names = new Map(ledger.accounts.map(({ id, name }) => [id, name]));
  const rows = project(ledger, date).movements.map((item) => [item.date, movementTime(item), item.title, item.kind, item.category, names.get(item.accountId) ?? "", item.toId ? names.get(item.toId) ?? "" : "", item.amount / 100, item.note]);
  // The mark at the start tells Excel the file is UTF-8.
  return "\uFEFF" + [["Date", "Time", "Title", "Type", "Category", "Account", "To account", "Amount (KES)", "Note"], ...rows].map((row) => row.map(csvField).join(",")).join("\r\n");
}
export const exportCsv = (ledger: Ledger, date: string) => saveExport(`FinanceFlow-activity-${date}.csv`, activityCsv(ledger, date), "text/csv");
