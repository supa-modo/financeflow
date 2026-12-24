import type { AccountType } from "../finance";

export type Source = {
  key: string; label: string; type: AccountType;
  /** Sender names as phones show them. Compared without case, spaces or punctuation. */
  senders: string[];
  /** Words that name this provider inside another provider's message. */
  words: RegExp;
};

export const SOURCES: Source[] = [
  { key: "mpesa", label: "M-Pesa", type: "mobile-money", senders: ["MPESA"], words: /m-?pesa/i },
  { key: "airtel", label: "Airtel Money", type: "mobile-money", senders: ["AirtelMoney", "Airtel Money"], words: /airtel money/i },
  { key: "mshwari", label: "M-Shwari", type: "bank", senders: [], words: /m-?shwari/i },
  { key: "kcbmpesa", label: "KCB M-Pesa", type: "bank", senders: [], words: /kcb m-?pesa/i },
  { key: "ziidi", label: "Ziidi", type: "money-market", senders: ["ZIIDI"], words: /ziidi/i },
  { key: "kcb", label: "KCB Bank", type: "bank", senders: ["KCB", "KCBGroup", "KCBBank"], words: /\bkcb\b(?! m-?pesa)/i },
  { key: "equity", label: "Equity Bank", type: "bank", senders: ["Equity Bank", "EquityBank", "Equity", "EQUITEL"], words: /\bequity\b|equitel/i },
  { key: "coop", label: "Co-operative Bank", type: "bank", senders: ["CoopBank", "Co-opBank", "Co-op Bank", "MCo-opCash"], words: /co-?op(?:erative)?\b/i },
  { key: "ncba", label: "NCBA Bank", type: "bank", senders: ["NCBA", "NCBABank", "NCBA_BANK", "NCBALoop", "LOOP"], words: /\bncba\b|\bloop\b/i },
  { key: "absa", label: "Absa Bank Kenya", type: "bank", senders: ["Absa", "AbsaKenya", "Absa_Kenya", "AbsaBank"], words: /\babsa\b/i },
  { key: "im", label: "I&M Bank", type: "bank", senders: ["I&M", "I&MBank", "IMBank"], words: /\bi ?& ?m\b/i },
  { key: "stanbic", label: "Stanbic Bank", type: "bank", senders: ["Stanbic", "StanbicBank", "StanbicKE"], words: /\bstanbic\b/i },
  { key: "stanchart", label: "Standard Chartered", type: "bank", senders: ["StanChart", "StanChartKE", "SC Kenya"], words: /standard chartered|stanchart/i },
  { key: "dtb", label: "DTB", type: "bank", senders: ["DTB", "DTBKenya", "DTB Bank"], words: /\bdtb\b|diamond trust/i },
  { key: "family", label: "Family Bank", type: "bank", senders: ["FamilyBank", "Family Bank", "PesaPap"], words: /family bank/i },
  { key: "cic", label: "CIC Invest", type: "money-market", senders: ["CIC", "CICGroup", "CICAsset", "CIC_AM"], words: /\bcic\b/i },
  { key: "sanlam", label: "Sanlam Money Market Fund", type: "money-market", senders: ["Sanlam", "SanlamInv", "SanlamKE"], words: /\bsanlam\b/i },
  { key: "etica", label: "Etica Capital", type: "money-market", senders: ["Etica", "EticaCap", "EticaCapital"], words: /\betica\b/i },
  { key: "britam", label: "Britam", type: "money-market", senders: ["Britam", "BritamAM"], words: /\bbritam\b/i },
  { key: "mzima", label: "Mzima SACCO", type: "sacco", senders: ["Mzima", "MzimaSacco", "Mzima_Sacco"], words: /\bmzima\b/i },
  { key: "stima", label: "Stima SACCO", type: "sacco", senders: ["StimaSacco", "Stima Sacco", "StimaDT"], words: /stima (?:dt )?sacco/i },
];

const norm = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
const bySender = new Map(SOURCES.flatMap((source) => source.senders.map((sender) => [norm(sender), source] as const)));

export const sourceOf = (sender: string) => bySender.get(norm(sender));
export const sourceByKey = (key: string) => SOURCES.find((source) => source.key === key);
/** Every sender name worth asking the phone for. */
export const SENDER_KEYS = [...bySender.keys()];
