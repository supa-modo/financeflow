import type { Ionicons } from "@expo/vector-icons";

export type AccountType =
  | "mobile-money"
  | "bank"
  | "money-market"
  | "sacco"
  | "cash"
  | "investment"
  | "fixed-deposit"
  | "other";

export type Account = {
  id: string;
  name: string;
  provider: string;
  type: AccountType;
  balance: number;
  previousBalance: number;
  lastVerifiedDaysAgo: number;
  includeInTotal: boolean;
  note?: string;
};

export type ActivityKind = "money-in" | "expense" | "transfer" | "bill" | "unclassified" | "investment" | "correction";

export type ActivityItem = {
  id: string;
  title: string;
  detail: string;
  amount: number;
  kind: ActivityKind;
  when: string;
};

type AccountTypeMeta = {
  label: string;
  shortLabel?: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  tint: string;
  liquid: boolean;
  providers: string[];
};

export const ACCOUNT_TYPES: Record<AccountType, AccountTypeMeta> = {
  "mobile-money": {
    label: "M-Pesa",
    icon: "phone-portrait-outline",
    color: "#12B76A",
    tint: "#E8F8F0",
    liquid: true,
    providers: ["Safaricom M-Pesa", "Airtel Money", "T-Kash"],
  },
  bank: {
    label: "Bank",
    icon: "business-outline",
    color: "#0A66FF",
    tint: "#EAF2FF",
    liquid: true,
    providers: [
      "KCB Bank",
      "Equity Bank",
      "Co-operative Bank",
      "NCBA Bank",
      "Absa Bank Kenya",
      "Standard Chartered",
      "Stanbic Bank",
      "I&M Bank",
      "Family Bank",
    ],
  },
  "money-market": {
    label: "Money Market",
    shortLabel: "MMF",
    icon: "bar-chart-outline",
    color: "#7A5AF8",
    tint: "#F1EDFE",
    liquid: false,
    providers: [
      "CIC Money Market Fund",
      "Sanlam Money Market Fund",
      "Etica Money Market Fund",
      "Britam Money Market Fund",
      "Old Mutual Money Market Fund",
      "Cytonn Money Market Fund",
    ],
  },
  sacco: {
    label: "SACCO",
    icon: "people-outline",
    color: "#F04438",
    tint: "#FEECEB",
    liquid: false,
    providers: ["Stima SACCO", "Mwalimu National SACCO", "Kenya Police SACCO", "Unaitas SACCO"],
  },
  cash: {
    label: "Cash",
    icon: "wallet-outline",
    color: "#F79009",
    tint: "#FEF4E6",
    liquid: true,
    providers: [],
  },
  investment: {
    label: "Investment",
    icon: "trending-up-outline",
    color: "#0E9384",
    tint: "#E6F6F4",
    liquid: false,
    providers: ["NSE Stocks (CDS)", "Treasury Bills", "Treasury Bonds", "Unit Trust"],
  },
  "fixed-deposit": {
    label: "Fixed Deposit",
    shortLabel: "Fixed Dep.",
    icon: "lock-closed-outline",
    color: "#444CE7",
    tint: "#EEF0FD",
    liquid: false,
    providers: ["KCB Bank", "Equity Bank", "Co-operative Bank", "NCBA Bank"],
  },
  other: {
    label: "Other",
    icon: "ellipsis-horizontal",
    color: "#667085",
    tint: "#F2F4F7",
    liquid: true,
    providers: [],
  },
};

export const ACCOUNT_TYPE_ORDER: AccountType[] = [
  "mobile-money",
  "bank",
  "money-market",
  "sacco",
  "cash",
  "investment",
  "fixed-deposit",
  "other",
];

export const STALE_AFTER_DAYS = 30;

export function formatKES(amount: number, options: { signed?: boolean } = {}): string {
  const rounded = Math.round(Math.abs(amount) * 100) / 100;
  const grouped = rounded.toFixed(Number.isInteger(rounded) ? 0 : 2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const sign = amount < 0 ? "-" : options.signed && amount > 0 ? "+" : "";
  return `${sign}KES ${grouped}`;
}

export function formatPercent(value: number): string {
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  return `${sign}${Math.abs(value).toFixed(1)}%`;
}

export function verifiedLabel(daysAgo: number): string {
  if (daysAgo <= 0) return "Checked today";
  if (daysAgo === 1) return "Checked yesterday";
  return `Checked ${daysAgo} days ago`;
}

export function dueLabel(days: number): string {
  if (days < 0) return `${Math.abs(days)}d overdue`;
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  return `In ${days} days`;
}

export function formatAmountInput(input: string): string {
  const cleaned = input.trim().replace(/,/g, "");
  if (!/^\d*(?:\.\d{0,2})?$/.test(cleaned)) return input;
  const [whole = "", decimals] = cleaned.split(".");
  const grouped = whole.replace(/^0+(?=\d)/, "").replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return decimals === undefined ? grouped : `${grouped || "0"}.${decimals}`;
}
