import { z } from "zod";
import { validDay } from "./calendar";

const id = z.string().min(1).max(100);
const title = z.string().trim().min(1).max(100);
const note = z.string().max(500);
const day = z.string().refine(validDay, "Enter a valid date (YYYY-MM-DD).");
export const MAX_AMOUNT = 99_999_999_999_999;
const amount = z.number().int().min(0).max(MAX_AMOUNT);
const positive = amount.min(1);
export const reserveMonth = z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/);
export const accountTypes = ["mobile-money", "bank", "money-market", "sacco", "cash", "investment", "fixed-deposit", "other"] as const;
export const classifications = ["money-in", "expense", "investment", "correction", "unclassified"] as const;
export const repeats = ["weekly", "monthly", "quarterly", "yearly", "custom"] as const;

export const accountInput = z.object({
  name: title, provider: z.string().trim().max(100), type: z.enum(accountTypes),
  label: z.string().trim().max(100), note, includeInTotal: z.boolean(),
});
const account = accountInput.extend({ id, archived: z.boolean() });
export const splitSchema = z.object({ kind: z.enum(classifications), category: z.string().trim().max(100), amount: positive });
export const billInput = z.object({
  name: title, category: title, note, reference: z.string().max(100), preferredAccountId: id.nullable(),
  expected: positive, variable: z.boolean(), firstDue: day, end: day.nullable(),
  repeat: z.enum(repeats), intervalDays: z.number().int().min(1).max(365),
  reminders: z.array(z.number().int().min(0).max(60)).max(8),
}).refine((v) => !v.end || v.end >= v.firstDue, "The end date must be on or after the first due date.");
const billRevision = z.object({ from: day, status: z.enum(["active", "paused", "archived"]), details: billInput });
const bill = z.object({ id, revisions: z.array(billRevision).min(1) });
const occurrence = z.object({ id, billId: id, due: day, title, category: title, expected: positive, variable: z.boolean() });
const base = z.object({ id, date: day, note, voidedOn: day.optional() });
const snapshot = base.extend({
  type: z.literal("snapshot"), accountId: id, balance: amount, opening: z.boolean(),
  signedVariance: z.number().int().min(-MAX_AMOUNT).max(MAX_AMOUNT), splits: z.array(splitSchema).max(20),
});
const entry = z.discriminatedUnion("type", [
  snapshot,
  base.extend({ type: z.literal("activity"), accountId: id, kind: z.enum(classifications), category: z.string().trim().max(100), amount: positive, direction: z.union([z.literal(1), z.literal(-1)]) }),
  base.extend({ type: z.literal("transfer"), accountId: id, toId: id, amount: positive, fee: amount, beforeSourceCheckIn: id.optional(), beforeDestinationCheckIn: id.optional() }),
  base.extend({ type: z.literal("payment"), accountId: id, occurrence, amount: positive, reference: z.string().max(100), final: z.boolean() }),
]);
const override = z.object({ occurrence, status: z.enum(["skipped", "waived"]) });
export const ledgerSchema = z.object({
  version: z.union([z.literal(1), z.literal(2)]), profile: z.object({ name: title, masked: z.boolean(), reminders: z.boolean(), freshnessDays: z.union([z.literal(0), z.literal(7), z.literal(14), z.literal(30)]), monthlyReview: z.boolean() }),
  accounts: z.array(account), entries: z.array(entry), bills: z.array(bill),
  overrides: z.array(override), reserves: z.record(reserveMonth, amount),
  labels: z.array(title), categories: z.array(title),
});
export type Ledger = z.infer<typeof ledgerSchema>;
export type AccountInput = z.infer<typeof accountInput>;
export type AccountRecord = z.infer<typeof account>;
export type Entry = z.infer<typeof entry>;
export type Snapshot = z.infer<typeof snapshot>;
export type Transfer = Extract<Entry, { type: "transfer" }>;
export type Classification = typeof classifications[number];
export type Split = z.infer<typeof splitSchema>;
export type BillInput = z.infer<typeof billInput>;
export type Bill = z.infer<typeof bill>;
export type BillStatus = Bill["revisions"][number]["status"];
export type Occurrence = z.infer<typeof occurrence>;

export const emptyLedger: Ledger = {
  version: 2, profile: { name: "there", masked: false, reminders: false, freshnessDays: 0, monthlyReview: false },
  accounts: [], entries: [], bills: [], overrides: [], reserves: {}, labels: [], categories: [],
};

export function requireThat(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
