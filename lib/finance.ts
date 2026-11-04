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

export type BillStatus = "paid" | "upcoming" | "overdue";

export type BillOccurrence = {
  id: string;
  title: string;
  category: string;
  icon: keyof typeof Ionicons.glyphMap;
  expected: number;
  paid: number;
  dueInDays: number;
  status: BillStatus;
};

export type ActivityKind = "money-in" | "expense" | "transfer" | "bill" | "unclassified";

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

export const INITIAL_ACCOUNTS: Account[] = [
  {
    id: "acc-mpesa",
    name: "Main M-Pesa",
    provider: "Safaricom M-Pesa",
    type: "mobile-money",
    balance: 120350,
    previousBalance: 115350,
    lastVerifiedDaysAgo: 0,
    includeInTotal: true,
  },
  {
    id: "acc-kcb",
    name: "KCB Salary",
    provider: "KCB Bank",
    type: "bank",
    balance: 182400,
    previousBalance: 192400,
    lastVerifiedDaysAgo: 1,
    includeInTotal: true,
  },
  {
    id: "acc-equity",
    name: "Equity Savings",
    provider: "Equity Bank",
    type: "bank",
    balance: 67600,
    previousBalance: 70800,
    lastVerifiedDaysAgo: 4,
    includeInTotal: true,
  },
  {
    id: "acc-cic",
    name: "Emergency Fund",
    provider: "CIC Money Market Fund",
    type: "money-market",
    balance: 100000,
    previousBalance: 88900,
    lastVerifiedDaysAgo: 7,
    includeInTotal: true,
  },
  {
    id: "acc-stima",
    name: "Stima Deposits",
    provider: "Stima SACCO",
    type: "sacco",
    balance: 45000,
    previousBalance: 40000,
    lastVerifiedDaysAgo: 34,
    includeInTotal: true,
  },
  {
    id: "acc-cash",
    name: "Cash at Home",
    provider: "Cash",
    type: "cash",
    balance: 15400,
    previousBalance: 9100,
    lastVerifiedDaysAgo: 2,
    includeInTotal: true,
  },
];

export const BILLS_THIS_MONTH: BillOccurrence[] = [
  {
    id: "bill-fibre",
    title: "Safaricom Home Fibre",
    category: "Internet",
    icon: "wifi-outline",
    expected: 2999,
    paid: 0,
    dueInDays: 3,
    status: "upcoming",
  },
  {
    id: "bill-kplc",
    title: "KPLC Electricity",
    category: "Electricity · estimate",
    icon: "flash-outline",
    expected: 2500,
    paid: 0,
    dueInDays: 8,
    status: "upcoming",
  },
  {
    id: "bill-water",
    title: "Nairobi Water",
    category: "Water",
    icon: "water-outline",
    expected: 850,
    paid: 0,
    dueInDays: 12,
    status: "upcoming",
  },
  {
    id: "bill-rent",
    title: "Rent",
    category: "Housing",
    icon: "home-outline",
    expected: 15000,
    paid: 15000,
    dueInDays: -26,
    status: "paid",
  },
  {
    id: "bill-netflix",
    title: "Netflix",
    category: "Streaming",
    icon: "tv-outline",
    expected: 1100,
    paid: 1100,
    dueInDays: -12,
    status: "paid",
  },
];

/** Annual bills folded into a monthly set-aside amount (annual / 12). */
export const ANNUAL_BILLS_MONTHLY_EQUIVALENT = 24000 / 12;

export const RECENT_ACTIVITY: ActivityItem[] = [
  {
    id: "act-1",
    title: "M-Pesa balance updated",
    detail: "Money in · Side income",
    amount: 5000,
    kind: "money-in",
    when: "Today, 8:24 AM",
  },
  {
    id: "act-2",
    title: "KCB Salary → Emergency Fund",
    detail: "Transfer · total unchanged",
    amount: 10000,
    kind: "transfer",
    when: "Yesterday, 6:18 PM",
  },
  {
    id: "act-3",
    title: "Equity Savings changed",
    detail: "Unclassified · needs review",
    amount: -3200,
    kind: "unclassified",
    when: "Tue, 10:14 AM",
  },
  {
    id: "act-4",
    title: "KPLC Electricity",
    detail: "Bill payment · from M-Pesa",
    amount: -2150,
    kind: "bill",
    when: "Mon, 7:02 PM",
  },
];

/** Dummy month-end totals used for the trend sparkline. */
export const TREND_SERIES = [402000, 415500, 409800, 431200, 446900, 452300, 468100, 476400, 515550, 530750];

export function formatKES(amount: number, options: { signed?: boolean } = {}): string {
  const rounded = Math.round(Math.abs(amount));
  const grouped = String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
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

export function parseAmount(input: string): number | null {
  const cleaned = input.replace(/[,\s]/g, "");
  if (cleaned === "" || !/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  return Number(cleaned);
}

export function formatAmountInput(input: string): string {
  const cleaned = input.replace(/[^\d.]/g, "");
  const [whole = "", ...rest] = cleaned.split(".");
  const decimals = rest.join("").slice(0, 2);
  const grouped = whole.replace(/^0+(?=\d)/, "").replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return cleaned.includes(".") ? `${grouped}.${decimals}` : grouped;
}
