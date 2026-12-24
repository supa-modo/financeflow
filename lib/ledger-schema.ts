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
/** SMS sender this account is updated from, plus the digits that tell two accounts at one bank apart. */
export const smsLink = z.object({ source: z.string().min(1).max(40), hint: z.string().max(12) });
const account = accountInput.extend({ id, archived: z.boolean(), sms: smsLink.nullable().default(null) });
export const splitSchema = z.object({ kind: z.enum(classifications), category: z.string().trim().max(100), amount: positive });
export const billInput = z.object({
  name: title, category: title, note, reference: z.string().max(100), preferredAccountId: id.nullable(),
  expected: positive, variable: z.boolean(), firstDue: day, end: day.nullable(),
  repeat: z.enum(repeats), intervalDays: z.number().int().min(1).max(365),
  reminders: z.array(z.number().int().min(0).max(60)).max(8),
  incomeId: id.nullable().default(null),
}).refine((v) => !v.end || v.end >= v.firstDue, "The end date must be on or after the first due date.");
const billRevision = z.object({ from: day, status: z.enum(["active", "paused", "archived"]), details: billInput });
const bill = z.object({ id, revisions: z.array(billRevision).min(1) });
const occurrence = z.object({ id, billId: id, due: day, title, category: title, expected: positive, variable: z.boolean() });
/** Where an entry came from. `at` orders entries within a day; `ref` is the receipt code in the message. */
const base = z.object({
  id, date: day, note, voidedOn: day.optional(),
  at: z.number().int().positive().optional(), ref: z.string().max(60).optional(),
  title: z.string().max(100).optional(), sms: z.boolean().optional(),
});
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
export const incomeInput = z.object({ name: title, expected: positive, accountId: id.nullable(), day: z.number().int().min(1).max(31) });
export const budgetInput = z.object({ category: title, limit: positive, incomeId: id.nullable(), accountId: id.nullable() });
export const goalInput = z.object({ name: title, target: positive, due: day.nullable(), accountId: id.nullable(), saved: amount });
export const ruleInput = z.object({
  match: z.string().trim().min(2).max(100),
  category: z.string().trim().max(100), toAccountId: id.nullable(), billId: id.nullable(),
  /** 1 for money received, -1 for money paid. Null covers both. */
  direction: z.union([z.literal(1), z.literal(-1)]).nullable().default(null),
});
/** Messages already handled, so none is counted twice, also after a restore. Text is kept only while one waits for review. */
const message = z.object({
  key: z.string().min(1).max(120), status: z.enum(["posted", "ignored", "review"]), at: z.number().int(),
  entryId: id.optional(), sender: z.string().max(40).optional(), body: z.string().max(2000).optional(),
});
const profile = z.object({
  name: title, masked: z.boolean(), reminders: z.boolean(),
  freshnessDays: z.union([z.literal(0), z.literal(7), z.literal(14), z.literal(30)]), monthlyReview: z.boolean(),
  email: z.string().max(200).default(""), phone: z.string().max(40).default(""),
  biometric: z.boolean().default(false), lockAfter: z.union([z.literal(0), z.literal(1), z.literal(5), z.literal(15)]).default(1),
  smsEnabled: z.boolean().default(false), smsSince: z.number().int().min(0).default(0), lastBackup: day.nullable().default(null),
  /** Suggestions the person has closed. */
  dismissed: z.array(z.string().max(40)).max(50).default([]),
});
export const ledgerSchema = z.object({
  version: z.union([z.literal(1), z.literal(2), z.literal(3)]), profile,
  accounts: z.array(account), entries: z.array(entry), bills: z.array(bill),
  overrides: z.array(override), reserves: z.record(reserveMonth, amount),
  labels: z.array(title), categories: z.array(title),
  incomes: z.array(incomeInput.extend({ id })).default([]), budgets: z.array(budgetInput.extend({ id })).default([]),
  goals: z.array(goalInput.extend({ id })).default([]), rules: z.array(ruleInput.extend({ id })).default([]),
  messages: z.array(message).default([]),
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
export type Income = z.infer<typeof incomeInput> & { id: string };
export type Budget = z.infer<typeof budgetInput> & { id: string };
export type Goal = z.infer<typeof goalInput> & { id: string };
export type Rule = z.infer<typeof ruleInput> & { id: string };
export type MessageRecord = z.infer<typeof message>;
export type SmsLink = z.infer<typeof smsLink>;

export const emptyLedger: Ledger = {
  version: 3,
  profile: {
    name: "there", masked: false, reminders: false, freshnessDays: 0, monthlyReview: false, email: "", phone: "",
    biometric: false, lockAfter: 1, smsEnabled: false, smsSince: 0, lastBackup: null, dismissed: [],
  },
  accounts: [], entries: [], bills: [], overrides: [], reserves: {}, labels: [], categories: [],
  incomes: [], budgets: [], goals: [], rules: [], messages: [],
};

export function requireThat(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
