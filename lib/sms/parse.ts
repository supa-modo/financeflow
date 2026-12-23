import { sourceOf } from "./sources";

export type RawMessage = { sender: string; body: string; at: number };
export type TxnKind = "payment" | "withdraw" | "deposit" | "savings" | "loan" | "reversal" | "airtime" | "fuliza" | "fuliza-repay";
export type Txn = {
  type: "txn"; key: string; source: string; hint: string; at: number; ref: string; kind: TxnKind;
  direction: 1 | -1; amount: number; fee: number; balance?: number;
  /** Who was paid or who paid, as the message names them. */
  party: string;
  /** Account number given with a paybill payment. */
  partyAccount: string;
  /** A linked wallet named in the message (M-Shwari, KCB M-Pesa, Ziidi) and its balance. */
  other?: { source: string; balance?: number };
  reverses?: string;
  body: string;
};
export type Parsed = Txn | { type: "ignore"; key: string; at: number } | { type: "review"; key: string; at: number; source: string; sender: string; body: string };

const AMT = String.raw`([\d,]+(?:\.\d{1,2})?)`;
const KSH = String.raw`(?:Ksh?s?|KES)\.?\s*`;
const re = (pattern: string, flags = "i") => new RegExp(pattern.replace(/<KSH>/g, KSH).replace(/<AMT>/g, AMT), flags);

export function cents(text: string | undefined) {
  if (!text) return undefined;
  const [whole = "", fraction = ""] = text.replace(/,/g, "").split(".");
  const value = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(value) ? value : undefined;
}

/** Short stable fingerprint for messages with no receipt code. */
export function fingerprint(text: string) {
  let a = 0x811c9dc5, b = 0x1505;
  for (let i = 0; i < text.length; i += 1) {
    a = Math.imul(a ^ text.charCodeAt(i), 0x01000193);
    b = (Math.imul(b, 33) + text.charCodeAt(i)) | 0;
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

const tidy = (name: string) => name.replace(/\s+/g, " ").replace(/^[\s.,-]+|[\s.,-]+$/g, "").slice(0, 100);
/** Drops the phone number or till that follows a name. */
const person = (name: string) => tidy(name.replace(/\s+(?:\+?254|0)[\d*]{8,10}$/, "").replace(/\s+\d{5,7}$/, ""));

const NOT_MONEY = /\b(?:otp|one[- ]time|verification code|password|declined|failed|insufficient|unsuccessful|could not|not successful|cancelled|stm req|bal enq)\b/i;
const PROMO = /\b(?:enjoy|offer|qualify|limit (?:has been|is now)|is due on|reminder|statement request|apply)\b/i;
const MOVED = /debited|credited|received|you have sent|transferred|withdrawn/i;

export function parseMessage({ sender, body, at }: RawMessage): Parsed | null {
  const source = sourceOf(sender);
  if (!source) return null;
  const text = body.replace(/\s+/g, " ").trim();
  const fallbackKey = source.key + "|" + fingerprint(text) + "|" + Math.floor(at / 86_400_000);
  const result = source.key === "mpesa" ? mpesa(text) : bank(source.key, text);
  if (result === "ignore") return { type: "ignore", key: fallbackKey, at };
  if (result === "review") return { type: "review", key: fallbackKey, at, source: source.key, sender: sender.slice(0, 40), body: text.slice(0, 2000) };
  if (!result.amount) return { type: "ignore", key: fallbackKey, at };
  const key = result.ref ? [source.key, result.ref, result.kind, result.direction].join("|") : fallbackKey;
  return { fee: 0, party: "", partyAccount: "", hint: "", ...result, type: "txn", key, source: source.key, at, body: text.slice(0, 2000) } as Txn;
}

type Partial_ = Pick<Txn, "kind" | "direction" | "amount" | "ref"> & Partial<Txn>;
type Outcome = Partial_ | "ignore" | "review";

function mpesa(raw: string): Outcome {
  const text = raw.replace(/^(?:Spam Alert:|Congratulations!)\s*/i, "");
  const code = /^([A-Z0-9]{8,12})\s+confirmed\b/i.exec(text);
  if (!code) return "ignore"; // Offers, failures, reminders and codes never start with a receipt.
  const ref = code[1]!.toUpperCase();
  const balance = cents(re("M-PESA (?:account )?balance is (?:<KSH>)?<AMT>").exec(text)?.[1]);
  const fee = cents(re("Transaction cost,?\\s*<KSH><AMT>").exec(text)?.[1]) ?? 0;
  const make = (kind: TxnKind, direction: 1 | -1, amount: string, more: Partial<Txn> = {}): Partial_ =>
    ({ kind, direction, amount: cents(amount) ?? 0, ref, balance, fee: direction === -1 ? fee : 0, ...more });
  let m: RegExpExecArray | null;

  if ((m = re("Fuliza M-?PESA amount is <KSH><AMT>").exec(text))) return make("fuliza", 1, m[1]!, { balance: undefined });
  if ((m = re("<KSH><AMT> from your M-?PESA has been used to (?:fully|partially) pay your outstanding Fuliza").exec(text))) {
    return make("fuliza-repay", -1, m[1]!, { party: "Fuliza repayment" });
  }
  if ((m = re("Reversal of transaction ([A-Z0-9]{8,12}) has been successfully reversed.*?<KSH><AMT> is (credited|debited)").exec(text))) {
    return make("reversal", /credited/i.test(m[3]!) ? 1 : -1, m[2]!, { party: "Reversal", reverses: m[1]!.toUpperCase(), fee: 0 });
  }
  if (/Your account balance was|Deposit Account balance is/i.test(text)) return "ignore";
  if ((m = re("<KSH><AMT> transferred (to|from) (M-?Shwari|KCB M-?PESA|Ziidi)").exec(text))) {
    const other = /shwari/i.test(m[3]!) ? "mshwari" : /kcb/i.test(m[3]!) ? "kcbmpesa" : "ziidi";
    const otherBalance = other === "mshwari" ? cents(re("M-?Shwari (?:saving account )?balance is <KSH><AMT>").exec(text)?.[1]) : undefined;
    return make("savings", /to/i.test(m[2]!) ? -1 : 1, m[1]!, { party: tidy(m[3]!), other: { source: other, balance: otherBalance } });
  }
  if ((m = re("transfer+ed <KSH><AMT> (to|from) your (KCB M-?PESA|M-?Shwari|Ziidi)").exec(text))) {
    const other = /kcb/i.test(m[3]!) ? "kcbmpesa" : /shwari/i.test(m[3]!) ? "mshwari" : "ziidi";
    return make("savings", /to/i.test(m[2]!) ? -1 : 1, m[1]!, { party: tidy(m[3]!), other: { source: other } });
  }
  if ((m = re("loan repayment of <KSH><AMT> to (.+?) has been received").exec(text))) return make("loan", -1, m[1]!, { party: tidy(m[2]!) });
  if ((m = re("received <KSH><AMT> from (.+?)\\.? on \\d").exec(text))) {
    const party = person(m[2]!);
    const wallet = /^KCB M-?PESA/i.test(party) ? "kcbmpesa" : /^M-?Shwari/i.test(party) ? "mshwari" : /^Ziidi/i.test(party) ? "ziidi" : null;
    return wallet ? make("savings", 1, m[1]!, { party, other: { source: wallet } }) : make("payment", 1, m[1]!, { party });
  }
  if ((m = re("Withdraw\\s*<KSH><AMT> from (?:\\d+ - )?(.+?) New M-PESA").exec(text))) return make("withdraw", -1, m[1]!, { party: tidy(m[2]!) });
  if ((m = re("Give <KSH><AMT> cash to (.+?) New M-PESA").exec(text))) return make("deposit", 1, m[1]!, { party: tidy(m[2]!) });
  if ((m = re("bought <KSH><AMT> of airtime(?: for (\\d+))?").exec(text)) || (m = re("<KSH><AMT> of airtime(?: for (\\d+))?").exec(text))) {
    return make("airtime", -1, m[1]!, { party: "Safaricom airtime" });
  }
  if ((m = re("<KSH><AMT> (?:sent|paid) to (.+?) for account (.*?) ?on \\d").exec(text))) {
    return make("payment", -1, m[1]!, { party: person(m[2]!), partyAccount: tidy(m[3]!) });
  }
  if ((m = re("<KSH><AMT> (?:sent|paid) to (.+?)\\.? on \\d").exec(text))) return make("payment", -1, m[1]!, { party: person(m[2]!) });
  return "review";
}

const REF = /(?:M-?PESA\s+)?Ref(?:erence)?(?:\s*(?:No|Number))?\.?\s*[:.]?\s*([A-Z0-9]{8,})/i;

/** Last digits of the owner's account, when the message shows them. */
function accountHint(text: string) {
  const match = /(?:a\/c|acc(?:oun)?t?|card)(?: no\.?| number)?\s*(?:ending\s*)?[:.]?\s*([\dX*]{3,20})/i.exec(text);
  return match ? (/(\d{3,4})$/.exec(match[1]!)?.[1] ?? "") : "";
}

function bank(source: string, text: string): Outcome {
  const ref = REF.exec(text)?.[1]?.toUpperCase() ?? /^([A-Z0-9]{10,40}) (?:completed|confirmed)/i.exec(text)?.[1]?.toUpperCase() ?? "";
  const balance = cents(re("bal(?:ance)?\\.?\\s*(?:is|:)?\\s*(?:<KSH>)?<AMT>").exec(text)?.[1]);
  const fee = cents(re("Transaction cost,?:?\\s*<KSH><AMT>").exec(text)?.[1]) ?? 0;
  const make = (direction: 1 | -1, amount: string, party = "", more: Partial<Txn> = {}): Partial_ =>
    ({ kind: "payment", direction, amount: cents(amount) ?? 0, ref, balance, fee: direction === -1 ? fee : 0, party: person(party), hint: accountHint(text), ...more });
  let m: RegExpExecArray | null;

  if (NOT_MONEY.test(text) || (PROMO.test(text) && !MOVED.test(text))) return "ignore";
  // Second copies of money that M-Pesa, or the account message, reports itself.
  if (/on your M-?pesa from|Pay ?Bill \d+ for account .* has been received|completed\.\s*(?:KES|Ksh)[\s\d.,]+sent to M-PESA|confirmed\..*received from .* via kcb/i.test(text)) return "ignore";
  if (!re("(?:<KSH><AMT>|<AMT>\\s*(?:KES|Ksh))").test(text)) return /\b(?:USD|EUR|GBP)\b/.test(text) && /debited|credited|transaction|received|payment/i.test(text) ? "review" : "ignore";
  if (/\b(?:USD|EUR|GBP|UGX|TZS)\s*[\d,]+/i.test(text) && /transaction made|debited|credited|received/i.test(text)) return "review";

  if ((m = re("Card (PAYMENT|CASH) transaction dated \\S+ \\S+ of <KSH><AMT>\\s+(.+?)(?:>| Was )").exec(text))) {
    return make(-1, m[2]!, m[3]!, { kind: /cash/i.test(m[1]!) ? "withdraw" : "payment", hint: "" });
  }
  if ((m = re("<KSH><AMT> transaction made on .*?card \\S+ at (.+?) on \\d").exec(text))) {
    return make(-1, m[1]!, m[2]!, { kind: /^ATM\b/i.test(m[2]!) ? "withdraw" : "payment", hint: "" });
  }
  if ((m = re("SEND TO (?:M-PESA|PESALINK|\\w+) request of <KSH><AMT> from ([\\d*]+) to \\S+ - (.+?) at ").exec(text))) {
    return make(-1, m[1]!, m[3]!, { hint: /(\d{3,4})$/.exec(m[2]!)?.[1] ?? "" });
  }
  if ((m = re("transaction of <KSH><AMT> has been credited to\\s+(?:\\d+\\s+)?(.+?)\\.? Ref").exec(text))) return make(-1, m[1]!, m[2]!, { hint: "" });
  if ((m = re("(?:successfully )?transferred <KSH><AMT> (?:from \\S+ )?to \\S+?\\s?-\\s?(.+?) on ").exec(text))) return make(-1, m[1]!, m[2]!);
  if ((m = re("received (?:<KSH><AMT>|<AMT>\\s*KES) from (.+?)(?: [\\d*]{8,})? (?:to|into|on) ").exec(text))) {
    const own = /to your .*?account ([\d*]+)/i.exec(text)?.[1] ?? "";
    return make(1, (m[1] ?? m[2])!, m[3]!, { hint: /(\d{3,4})$/.exec(own)?.[1] ?? "" });
  }
  if ((m = re("(?:sent|paid) <KSH><AMT> to (.+?)(?: for (\\S+))? on ").exec(text)) || (m = re("<KSH><AMT> (?:sent|paid) to (.+?)(?: for (?:account )?(\\S+))? on ").exec(text))) {
    return make(-1, m[1]!, m[2]!, { partyAccount: tidy(m[3] ?? ""), hint: "" });
  }
  if ((m = re("<KSH><AMT> was debited from your .*? to repay your (.+?)\\.? ").exec(text))) return make(-1, m[1]!, "Loan repayment", { kind: "loan", balance: undefined, hint: "" });
  if ((m = re("(debited|credited)(?: with| by)?\\s*<KSH><AMT>(.*)").exec(text)) || (m = re("<KSH><AMT> (?:has been |was )?(?:successfully )?(debited|credited|withdrawn|deposited)(.*)").exec(text))) {
    const verbFirst = /ited|awn/i.test(m[1]!);
    const verb = verbFirst ? m[1]! : m[2]!;
    const amount = verbFirst ? m[2]! : m[1]!;
    const rest = m[3] ?? "";
    const direction = /credited|deposited/i.test(verb) ? 1 : -1;
    const named = /^\s*(?:from|to|at|by|for) (.+?)(?: on \d|\. |\.$| Ref| at \d)/i.exec(rest)?.[1] ?? /^\s*(?!on\b|at\b|by\b)([A-Za-z][A-Za-z ]+?) at /.exec(rest)?.[1] ?? "";
    const cash = /withdrawn|\bATM\b|agent/i.test(verb + " " + rest);
    return make(direction, amount, /^your\b/i.test(named) ? "" : named, cash && direction === -1 ? { kind: "withdraw" } : {});
  }
  if ((m = re("withdr(?:awn|awal)(?: of)? <KSH><AMT>").exec(text))) return make(-1, m[1]!, "", { kind: "withdraw" });
  if ((m = re("(?:deposit|top.?up|contribution|investment) of <KSH><AMT>").exec(text))) return make(1, m[1]!, "", { kind: "payment" });
  return "review";
}
