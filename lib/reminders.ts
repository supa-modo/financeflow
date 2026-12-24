import type { Ledger } from "./ledger-schema";

export async function requestReminderPermission() { return false; }
export async function syncReminders(_ledger: Ledger, _date: string) { return true; }
