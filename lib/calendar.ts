// Kenya keeps UTC+3 all year, so the day needs no time zone database.
export const dayOf = (at: number) => new Date(at + 3 * 3_600_000).toISOString().slice(0, 10);
export const today = () => dayOf(Date.now());
export const timeOf = (at: number) => new Date(at + 3 * 3_600_000).toISOString().slice(11, 16);

export function dateValue(day: string) {
  return new Date(`${day}T00:00:00Z`);
}

export function validDay(day: string) {
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(day)) return false;
  const date = dateValue(day);
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === day;
}

export function addDays(day: string, count: number) {
  const date = dateValue(day);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

export function addMonths(day: string, count: number) {
  const date = dateValue(day);
  const dayOfMonth = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + count);
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(dayOfMonth, lastDay));
  return date.toISOString().slice(0, 10);
}

export const monthStart = (day: string) => `${day.slice(0, 7)}-01`;
export const daysBetween = (from: string, to: string) => (+dateValue(to) - +dateValue(from)) / 86_400_000;

export function displayDate(day: string, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) {
  return dateValue(day).toLocaleDateString("en-KE", { ...options, timeZone: "UTC" });
}
