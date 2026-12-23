import { addDays, dayOf } from "../calendar";
import { closed, currentRevision, occurrences } from "../bills";
import { accountInput, requireThat, type AccountRecord, type Entry, type Ledger, type MessageRecord, type Snapshot } from "../ledger-schema";
import { applyCommand, project, wellFunded } from "../ledger";
import { guessCategory, normalParty, properName, ruleFor } from "./categorize";
import { parseMessage, type RawMessage, type Txn } from "./parse";
import { sourceByKey } from "./sources";

export type ImportResult = { ledger: Ledger; posted: number; review: number; toSort: number; latest: number };
const PAIR_WINDOW = 45 * 60_000;
const COPY_WINDOW = 10 * 60_000;

/** Builds the working copy that one batch of messages is posted into. */
class Poster {
  accounts: AccountRecord[];
  entries: Entry[];
  messages: MessageRecord[];
  seen: Set<string>;
  posted = 0;
  review = 0;
  private balances: Map<string, number>;
  private last = new Map<string, { date: string; at: number }>();
  /** Recent one-sided entries that may turn out to be half of a transfer. */
  private recent: { id: string; txn: Txn; accountId: string }[] = [];

  constructor(private ledger: Ledger, private newId: () => string) {
    this.accounts = ledger.accounts;
    this.entries = [...ledger.entries];
    this.messages = [...ledger.messages];
    this.seen = new Set(ledger.messages.map(({ key }) => key));
    this.balances = new Map(project(ledger, "2099-12-31").balances);
    for (const entry of this.entries) if (!entry.voidedOn) this.touch(entry);
  }

  private touch(entry: Entry) {
    const ids = entry.type === "transfer" ? [entry.accountId, entry.toId] : [entry.accountId];
    for (const id of ids) {
      const known = this.last.get(id);
      const at = entry.at ?? 0;
      if (!known || entry.date > known.date || (entry.date === known.date && at > known.at)) this.last.set(id, { date: entry.date, at });
    }
  }

  private view(): Ledger { return { ...this.ledger, entries: this.entries, messages: this.messages }; }

  private record(txn: Pick<Txn, "key" | "at">, status: MessageRecord["status"], extra: Partial<MessageRecord> = {}) {
    this.seen.add(txn.key);
    this.messages.push({ key: txn.key, at: txn.at, status, ...extra });
  }

  hold(txn: { key: string; at: number; body: string; source: string }) {
    this.record(txn, "review", { sender: sourceByKey(txn.source)?.label ?? txn.source, body: txn.body });
    this.review += 1;
  }

  ignore(message: { key: string; at: number }) { this.record(message, "ignored"); }

  accountFor(source: string, hint: string) {
    const linked = this.accounts.filter((account) => account.sms?.source === source && !account.archived);
    return linked.find((account) => hint && account.sms!.hint === hint) ?? linked.find((account) => !account.sms!.hint || !hint);
  }

  private openedBy(accountId: string, at: number) {
    const opening = this.entries.find((entry) => entry.type === "snapshot" && entry.opening && entry.accountId === accountId);
    if (!opening) return false;
    const date = dayOf(at);
    return date > opening.date || (date === opening.date && at >= (opening.at ?? 0));
  }

  /** Index at which an entry with this time belongs, and whether it is the newest for the account. */
  private slot(accountId: string, date: string, at: number) {
    const last = this.last.get(accountId);
    const newest = !last || date > last.date || (date === last.date && at >= last.at);
    if (newest) return { index: this.entries.length, newest };
    const index = this.entries.findIndex((entry) => entry.date === date && (entry.at ?? 0) > at);
    return { index: index < 0 ? this.entries.length : index, newest };
  }

  private expectedAt(accountId: string, date: string, index: number, newest: boolean) {
    if (newest) return this.balances.get(accountId) ?? 0;
    const before = this.entries.filter((entry, position) => entry.date < date || (entry.date === date && position < index));
    return project({ ...this.ledger, entries: before }, date).balances.get(accountId) ?? 0;
  }

  /** Inserts entries together, keeping the running balances right. Undone if they leave any balance invalid. */
  private insert(index: number, newest: boolean, added: Entry[]) {
    const before = this.entries;
    this.entries = [...before.slice(0, index), ...added, ...before.slice(index)];
    const simple = newest && added.every((entry) => entry.type !== "transfer");
    if (simple) {
      for (const entry of added) {
        const balance = this.balances.get(entry.accountId) ?? 0;
        this.balances.set(entry.accountId, entry.type === "snapshot" ? entry.balance
          : entry.type === "activity" ? balance + entry.direction * entry.amount
          : entry.type === "payment" ? balance - entry.amount : balance);
      }
    } else {
      try { wellFunded(this.view()); } catch { this.entries = before; return false; }
      this.balances = new Map(project(this.view(), "2099-12-31").balances);
    }
    added.forEach((entry) => this.touch(entry));
    return true;
  }

  post(txn: Txn) {
    const account = this.accountFor(txn.source, txn.hint);
    if (!account || !this.openedBy(account.id, txn.at)) return;
    const accountId = account.id;
    const date = dayOf(txn.at);

    if (txn.kind === "fuliza") return this.postFuliza(txn);
    if (this.joinTransfer(txn, accountId)) return;
    const copy = !txn.balance && txn.source !== "mpesa" && this.recent.some((item) => item.accountId === accountId && item.txn.direction === txn.direction
      && item.txn.amount === txn.amount && Math.abs(item.txn.at - txn.at) <= COPY_WINDOW);
    if (copy) return this.hold(txn);

    const { index, newest } = this.slot(accountId, date, txn.at);
    const expected = this.expectedAt(accountId, date, index, newest);
    const delta = txn.direction * txn.amount - txn.fee;

    // Already typed in by hand: the balance is right without this message, so attach it instead of counting twice.
    const twin = this.entries.find((entry) => !entry.voidedOn && !entry.sms && !entry.ref && entry.accountId === accountId
      && (entry.type === "activity" ? entry.amount === txn.amount && entry.direction === txn.direction
        : (entry.type === "payment" || entry.type === "transfer") && entry.amount === txn.amount && txn.direction === -1)
      && entry.date >= addDays(date, -1) && entry.date <= addDays(date, 1));
    // Typed in after the message arrived, the entry is not in `expected` yet; typed in earlier, it is, perhaps without the fee.
    const later = Boolean(twin && (twin.date > date || (twin.date === date && (twin.at ?? 0) > txn.at)));
    const unpaidFee = twin && twin.type !== "transfer" ? txn.fee : 0;
    if (twin && (txn.balance === undefined || expected === txn.balance || expected - unpaidFee === txn.balance || (later && expected + delta === txn.balance))) {
      this.entries = this.entries.map((entry) => entry.id === twin.id ? { ...entry, ref: txn.ref || undefined, sms: true } : entry);
      const feeRecorded = !unpaidFee || (txn.balance !== undefined && !later && expected === txn.balance);
      if (!feeRecorded) this.insert(index, newest, [{ date, at: txn.at, ref: txn.ref || undefined, sms: true, note: "", type: "activity", id: twin.id + ":fee", accountId,
        kind: "expense", category: "Fees", amount: txn.fee, direction: -1, title: (sourceByKey(txn.source)?.label ?? "Transaction") + " fee" }]);
      this.record(txn, "posted", { entryId: twin.id });
      this.posted += 1;
      return;
    }

    const id = this.newId();
    const base = { date, at: txn.at, ref: txn.ref || undefined, sms: true as const, note: "" };
    const added: Entry[] = [];
    const previous = txn.balance === undefined ? Math.max(expected, -delta) : txn.balance - delta;
    if (previous < 0) return this.hold(txn);
    if (previous !== expected) {
      const gap: Snapshot = { ...base, type: "snapshot", id: id + ":gap", accountId, balance: previous, opening: false, signedVariance: previous - expected,
        note: "Balance difference found from a message", splits: [{ kind: "unclassified", category: "", amount: Math.abs(previous - expected) }] };
      added.push(gap);
    }
    const main = this.entryFor(txn, id, accountId, base);
    const options = main.type === "transfer" ? [main] : [main, ...(txn.fee ? [{ ...base, type: "activity", id: id + ":fee", accountId, kind: "expense",
      category: "Fees", amount: txn.fee, direction: -1, title: (sourceByKey(txn.source)?.label ?? "Transaction") + " fee" } satisfies Entry] : [])];
    if (!this.insert(index, newest, [...added, ...options])) {
      // The other account cannot take this transfer (for example it was opened later), so keep it as a plain entry.
      const plain = this.plain(txn, id, accountId, base);
      if (main.type === "activity" || !this.insert(index, newest, [...added, plain, ...(txn.fee ? [{ ...base, type: "activity", id: id + ":fee", accountId, kind: "expense",
        category: "Fees", amount: txn.fee, direction: -1, title: "Transaction fee" } satisfies Entry] : [])])) return this.hold(txn);
    }
    this.record(txn, "posted", { entryId: id });
    this.posted += 1;
    if (txn.other?.balance !== undefined && main.type === "transfer") this.matchOther(txn, id, date, base);
    this.recent = [...this.recent.filter((item) => txn.at - item.txn.at <= PAIR_WINDOW), { id, txn, accountId }];
  }

  /** The wallet's message also states the savings balance. A difference there is usually interest. */
  private matchOther(txn: Txn, id: string, date: string, base: Pick<Entry, "date" | "at" | "ref" | "sms" | "note">) {
    const account = this.accountFor(txn.other!.source, "");
    if (!account) return;
    const { index, newest } = this.slot(account.id, date, txn.at);
    const expected = this.expectedAt(account.id, date, index, newest);
    const difference = txn.other!.balance! - expected;
    if (newest && difference) this.insert(index, newest, [{ ...base, type: "snapshot", id: id + ":other", accountId: account.id, balance: txn.other!.balance!, opening: false, signedVariance: difference,
      note: "Balance difference found from a message", splits: [{ kind: "unclassified", category: "", amount: Math.abs(difference) }] }]);
  }

  private plain(txn: Txn, id: string, accountId: string, base: Pick<Entry, "date" | "at" | "ref" | "sms" | "note">): Entry {
    const rule = ruleFor(this.ledger.rules, txn.party, txn.direction);
    const expense = txn.direction === -1;
    const title = properName(txn.party) || (sourceByKey(txn.source)?.label ?? "Account") + (expense ? " payment" : " deposit");
    const [kind, category] = txn.kind === "savings" ? ["correction", "Savings"] as const
      : txn.kind === "fuliza-repay" ? ["correction", "Fuliza"] as const
      : txn.kind === "reversal" ? ["correction", "Reversal"] as const
      : txn.kind === "deposit" ? ["correction", "Cash deposit"] as const
      : txn.kind === "loan" ? ["expense", "Loan repayment"] as const
      : [expense ? "expense" : "money-in", rule?.category || (txn.kind === "withdraw" ? "Cash withdrawal" : txn.kind === "airtime" ? "Airtime & data"
        : guessCategory(txn.party + " " + txn.partyAccount + (txn.direction === 1 ? " " + txn.body : ""), txn.direction))] as const;
    return { ...base, type: "activity", id, accountId, kind, category, amount: txn.amount, direction: txn.direction, title };
  }

  private entryFor(txn: Txn, id: string, accountId: string, base: Pick<Entry, "date" | "at" | "ref" | "sms" | "note">): Entry {
    const rule = ruleFor(this.ledger.rules, txn.party, txn.direction);
    const cash = this.accounts.filter((account) => account.type === "cash" && !account.archived);
    const otherId = txn.other ? this.accountFor(txn.other.source, "")?.id
      : txn.kind === "withdraw" || txn.kind === "deposit" ? (cash.length === 1 ? cash[0]!.id : undefined)
      : rule?.toAccountId ?? this.ownAccount(txn);
    if (otherId && otherId !== accountId && this.openedBy(otherId, txn.at)) {
      const out = txn.direction === -1;
      return { ...base, type: "transfer", id, accountId: out ? accountId : otherId, toId: out ? otherId : accountId, amount: txn.amount, fee: txn.fee, title: properName(txn.party) || undefined };
    }
    if (txn.kind === "reversal" && txn.reverses) {
      // Money that came back was never really spent or earned, so neither side counts in reports.
      this.entries = this.entries.map((entry) => entry.type === "activity" && entry.ref === txn.reverses && !entry.id.endsWith(":fee")
        ? { ...entry, kind: "correction", category: "Reversal" } : entry);
    }
    return this.billPayment(txn, id, accountId, base, rule?.billId ?? null) ?? this.plain(txn, id, accountId, base);
  }

  /** A paybill payment whose account number is one of the owner's own accounts. */
  private ownAccount(txn: Txn) {
    if (txn.partyAccount.length < 6) return undefined;
    return this.accounts.find((account) => account.sms?.hint && !account.archived && sourceByKey(account.sms.source)?.words.test(txn.party)
      && txn.partyAccount.endsWith(account.sms.hint))?.id;
  }

  private billPayment(txn: Txn, id: string, accountId: string, base: Pick<Entry, "date" | "at" | "ref" | "sms" | "note">, ruleBill: string | null): Entry | null {
    if (txn.direction !== -1 || txn.kind !== "payment") return null;
    const party = normalParty(txn.party);
    const given = normalParty(txn.partyAccount);
    const bill = this.ledger.bills.find((item) => {
      const { details, status } = currentRevision(item);
      if (item.id === ruleBill) return true;
      if (status !== "active") return false;
      const reference = normalParty(details.reference);
      return reference.length >= 4 && (reference === given || party.includes(reference));
    });
    if (!bill) return null;
    const open = occurrences(this.view(), addDays(base.date, -45), addDays(base.date, 31), base.date, bill.id).filter((item) => !closed(item));
    const item = open.find((candidate) => candidate.variable || txn.amount <= candidate.remaining);
    if (!item) return null;
    const { id: key, billId, due, title, category, expected, variable } = item;
    return { ...base, type: "payment", id, accountId, amount: txn.amount, reference: txn.ref, final: variable,
      occurrence: { id: key, billId, due, title, category, expected, variable } };
  }

  /** Money leaving one linked account and reaching another shows up as two messages. Joins them into one transfer. */
  private joinTransfer(txn: Txn, accountId: string) {
    const match = this.recent.find((item) => item.accountId !== accountId && item.txn.direction === -txn.direction && item.txn.amount === txn.amount
      && Math.abs(item.txn.at - txn.at) <= PAIR_WINDOW && related(item.txn, txn));
    if (!match) return false;
    const index = this.entries.findIndex((entry) => entry.id === match.id);
    const entry = this.entries[index];
    if (entry?.type !== "activity") return false;
    const out = entry.direction === -1;
    const before = this.entries;
    const feeId = entry.id + ":fee";
    const fee = out ? match.txn.fee : txn.fee;
    this.entries = before.filter((item) => item.id !== feeId).map((item): Entry => item.id !== entry.id ? item : {
      type: "transfer", id: entry.id, date: entry.date, at: entry.at, ref: entry.ref, sms: true, note: "", title: undefined, amount: entry.amount, fee,
      accountId: out ? entry.accountId : accountId, toId: out ? accountId : entry.accountId,
    });
    try {
      requireThat(this.openedBy(accountId, match.txn.at), "Opened later.");
      wellFunded(this.view());
      const balance = project(this.view(), "2099-12-31").balances;
      requireThat(txn.balance === undefined || balance.get(accountId) === txn.balance, "Balances disagree.");
      this.balances = new Map(balance);
    } catch { this.entries = before; return false; }
    this.recent = this.recent.filter((item) => item !== match);
    this.record(txn, "posted", { entryId: entry.id });
    this.posted += 1;
    return true;
  }

  /** An overdraft tops the balance up before the payment, which first shows as an unexplained difference. */
  private postFuliza(txn: Txn) {
    const index = this.entries.findIndex((entry) => entry.type === "snapshot" && entry.sms && entry.ref === txn.ref);
    const gap = this.entries[index];
    if (gap?.type === "snapshot" && gap.signedVariance > 0) {
      const covered = Math.min(gap.signedVariance, txn.amount);
      const rest = gap.signedVariance - covered;
      const splits: Snapshot["splits"] = [{ kind: "correction", category: "Fuliza", amount: covered }];
      if (rest) splits.push({ kind: "unclassified", category: "", amount: rest });
      this.entries = this.entries.map((entry, position) => position === index ? { ...gap, splits, note: "Covered by Fuliza" } : entry);
    }
    this.record(txn, "posted");
  }

  finish(): Ledger { return wellFunded(this.view()); }
}

function related(a: Txn, b: Txn) {
  if (a.ref && (a.ref === b.ref || b.body.toUpperCase().includes(a.ref) || a.body.toUpperCase().includes(b.ref || "\u0000"))) return true;
  return Boolean(sourceByKey(b.source)?.words.test(a.body) || sourceByKey(a.source)?.words.test(b.body));
}

const order = (a: Txn, b: Txn) => a.at - b.at || Number(a.kind === "fuliza") - Number(b.kind === "fuliza");

export function importMessages(ledger: Ledger, raws: RawMessage[], newId: () => string): ImportResult {
  const poster = new Poster(ledger, newId);
  const txns: Txn[] = [];
  let latest = ledger.profile.smsSince;
  for (const raw of raws) {
    const parsed = parseMessage(raw);
    if (!parsed) continue;
    latest = Math.max(latest, raw.at);
    if (poster.seen.has(parsed.key)) continue;
    if (parsed.type === "ignore") continue;
    if (parsed.type === "review") {
      if (poster.accountFor(parsed.source, "") && raw.at >= ledger.profile.smsSince) poster.hold(parsed);
      else continue;
    } else if (!txns.some(({ key }) => key === parsed.key)) txns.push(parsed);
  }
  // A Fuliza notice can arrive before the payment it covers, so notices go last among messages with the same receipt.
  const main = txns.filter(({ kind }) => kind !== "fuliza").sort(order);
  for (const txn of main) poster.post(txn);
  for (const txn of txns.filter(({ kind }) => kind === "fuliza").sort(order)) poster.post(txn);
  const next = poster.posted || poster.review || latest !== ledger.profile.smsSince || poster.messages.length !== ledger.messages.length
    ? { ...poster.finish(), profile: { ...ledger.profile, smsSince: latest } } : ledger;
  return { ledger: next, posted: poster.posted, review: poster.review, latest, toSort: unsorted(next).length };
}

/** Imported spending and income still waiting for a category. */
export function unsorted(ledger: Ledger) {
  return ledger.entries.filter((entry): entry is Extract<Entry, { type: "activity" }> => entry.type === "activity" && Boolean(entry.sms) && !entry.voidedOn
    && !entry.category && (entry.kind === "expense" || entry.kind === "money-in"));
}

/** Files every waiting entry from the same person or business, and remembers the choice for next time. */
export function sortParty(ledger: Ledger, title: string, direction: 1 | -1, category: string, id: string): Ledger {
  const name = normalParty(title);
  requireThat(name.length >= 2 && category, "Choose a category.");
  const entries = ledger.entries.map((entry) => entry.type === "activity" && entry.sms && !entry.voidedOn && !entry.category
    && entry.direction === direction && normalParty(entry.title ?? "") === name ? { ...entry, category } : entry);
  const others = ledger.rules.filter((rule) => normalParty(rule.match) !== name || (rule.direction !== null && rule.direction !== direction));
  return { ...ledger, entries, rules: [...others, { id, match: title.slice(0, 100), category, direction, toAccountId: null, billId: null }] };
}

export type Detected = { source: string; hint: string; label: string; count: number; balance?: number; at: number };

/** Accounts that the phone's messages describe, newest balance included. */
export function detectAccounts(raws: RawMessage[]): Detected[] {
  const found = new Map<string, Detected>();
  const note = (source: string, hint: string, at: number, balance?: number) => {
    const key = source + "|" + hint;
    const label = sourceByKey(source)?.label ?? source;
    const item = found.get(key) ?? { source, hint, label: hint ? label + " ··" + hint : label, count: 0, at: 0 };
    item.count += 1;
    if (balance !== undefined && at >= item.at) { item.balance = balance; item.at = at; }
    else if (item.balance === undefined) item.at = Math.max(item.at, at);
    found.set(key, item);
  };
  for (const raw of raws) {
    const parsed = parseMessage(raw);
    if (parsed?.type !== "txn" || parsed.kind === "fuliza") continue;
    note(parsed.source, parsed.hint, parsed.at, parsed.balance);
    if (parsed.other) note(parsed.other.source, "", parsed.at, parsed.other.balance);
  }
  // Messages that leave out the account number belong to the bank's only known account.
  for (const item of [...found.values()]) {
    if (item.hint) continue;
    const named = [...found.values()].filter((other) => other.source === item.source && other.hint);
    if (named.length !== 1) continue;
    named[0]!.count += item.count;
    if (named[0]!.balance === undefined && item.balance !== undefined) { named[0]!.balance = item.balance; named[0]!.at = item.at; }
    found.delete(item.source + "|");
  }
  return [...found.values()].sort((a, b) => b.count - a.count);
}

/** `accountId` connects the messages to an account that already exists. */
export type AccountPick = { source: string; hint: string; name: string; balance?: number; accountId?: string };

/**
 * Opens an account for each pick and links it to its messages. When the messages show balances, the account starts
 * just before the first one after `since`, so its history fills in; otherwise it starts now with the balance given.
 */
export function openFromMessages(ledger: Ledger, picks: AccountPick[], raws: RawMessage[], since: number, now: number, newId: () => string): Ledger {
  const txns = raws.map(parseMessage).filter((item): item is Txn => item?.type === "txn" && item.at >= since).sort(order);
  let next = ledger;
  for (const pick of picks) {
    if (pick.accountId) {
      next = applyCommand(next, { type: "link-sms", accountId: pick.accountId, link: { source: pick.source, hint: pick.hint } }, "");
      continue;
    }
    const source = sourceByKey(pick.source);
    requireThat(source, "This provider is not supported.");
    // Savings such as M-Shwari only appear inside the wallet's messages.
    const inside = txns.find((txn) => txn.other?.source === pick.source && txn.other.balance !== undefined);
    const first = txns.find((txn) => txn.source === pick.source && (!pick.hint || !txn.hint || txn.hint === pick.hint) && txn.balance !== undefined && txn.kind !== "fuliza");
    const opened = first ? first.at : inside ? inside.at : now;
    const balance = first ? Math.max(0, first.balance! - first.direction * first.amount + first.fee) : inside ? Math.max(0, inside.other!.balance! + inside.direction * inside.amount) : pick.balance;
    requireThat(balance !== undefined, "Enter the current balance for " + pick.name + ".");
    const id = newId();
    const input = accountInput.parse({ name: pick.name, provider: source.label, type: source.type, label: "", note: "", includeInTotal: true });
    const opening: Snapshot = { type: "snapshot", id: id + ":opening", accountId: id, date: dayOf(opened), at: opened, balance, note: "", opening: true, signedVariance: 0, splits: [] };
    next = { ...next, accounts: [...next.accounts, { ...input, id, archived: false, sms: { source: pick.source, hint: pick.hint } }], entries: [...next.entries, opening] };
  }
  return next;
}

/** Connects the chosen accounts and brings in everything their messages show since `since`. */
export function connectMessages(ledger: Ledger, picks: AccountPick[], raws: RawMessage[], since: number, now: number, newId: () => string) {
  const opened = openFromMessages(ledger, picks, raws, since, now, newId);
  return importMessages({ ...opened, profile: { ...opened.profile, smsEnabled: true, smsSince: since } }, raws.filter(({ at }) => at >= since), newId);
}
