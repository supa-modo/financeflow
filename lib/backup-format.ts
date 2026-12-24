import { z } from "zod";
import { derive, fastDerive, open, randomKey, seal } from "./crypto";
import { readLedger } from "./ledger";
import { requireThat, type Ledger } from "./ledger-schema";
import { MIN_PASSWORD_LENGTH } from "./validation";

// A backup leaves the phone, so even Expo Go takes a few seconds over it.
const ROUNDS = fastDerive ? 600_000 : 100_000;
export const MAX_BACKUP = 40 * 1024 * 1024;
const image = z.string().startsWith("data:image/").max(600_000);
export const imagesSchema = z.record(z.string().max(100), image);
export type Images = z.infer<typeof imagesSchema>;
const credential = z.object({ identifier: z.string().min(1).max(200), salt: z.string().regex(/^[0-9a-f]{32}$/), verifier: z.string().regex(/^[0-9a-f]{64}$/), rounds: z.number().int().min(10_000).max(5_000_000).optional() });
export type BackupContent = { ledger: Ledger; images: Images; credential: z.infer<typeof credential> | null };

const locked = z.object({ format: z.literal("financeflow-backup"), version: z.literal(2), exportedAt: z.string(), salt: z.string(), rounds: z.number().int().min(100_000).max(5_000_000), data: z.string() });
export type LockedBackup = z.infer<typeof locked>;

export async function writeBackup(content: BackupContent, password: string) {
  requireThat(password.length >= MIN_PASSWORD_LENGTH, "Use a backup password with at least 8 characters.");
  const salt = randomKey(16);
  const data = await seal(await derive(password, salt, ROUNDS), JSON.stringify(content));
  const file: LockedBackup = { format: "financeflow-backup", version: 2, exportedAt: new Date().toISOString(), salt, rounds: ROUNDS, data };
  return JSON.stringify(file);
}

/** Checks the file. A locked backup still needs its password; an older readable one is returned complete. */
export function inspectBackup(text: string): { locked: LockedBackup } | { content: BackupContent } {
  requireThat(text.length <= MAX_BACKUP, "This backup file is too large.");
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { throw new Error("This file is not a FinanceFlow backup."); }
  const current = locked.safeParse(parsed);
  if (current.success) return { locked: current.data };
  requireThat(parsed && typeof parsed === "object" && "format" in parsed && parsed.format === "financeflow-backup" && "data" in parsed && typeof parsed.data === "object",
    "This file is not a FinanceFlow backup.");
  return { content: { ledger: readLedger(parsed.data), images: {}, credential: null } };
}

export async function openBackup(file: LockedBackup, password: string): Promise<BackupContent> {
  let text: string;
  try { text = await open(await derive(password, file.salt, file.rounds), file.data); } catch { throw new Error("That password does not open this backup, or the file is damaged."); }
  const value = JSON.parse(text) as { ledger: unknown; images: unknown; credential: unknown };
  return { ledger: readLedger(value.ledger), images: imagesSchema.parse(value.images ?? {}), credential: value.credential ? credential.parse(value.credential) : null };
}
