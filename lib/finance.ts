import type { accountTypes } from "./ledger-schema";

export type AccountType = typeof accountTypes[number];

type IconName = keyof typeof import("@expo/vector-icons").Ionicons.glyphMap;
type AccountTypeMeta = {
  label: string;
  shortLabel?: string;
  icon: IconName;
  color: string;
  tint: string;
  liquid: boolean;
  providers: string[];
};

export const ACCOUNT_TYPES: Record<AccountType, AccountTypeMeta> = {
  "mobile-money": { label: "Mobile money", icon: "phone-portrait-outline", color: "#12A150", tint: "#E7F8EF", liquid: true, providers: ["M-Pesa", "Airtel Money", "T-Kash"] },
  bank: { label: "Bank", icon: "business-outline", color: "#1668E3", tint: "#EBF2FF", liquid: true,
    providers: ["KCB Bank", "I&M Bank", "Co-operative Bank", "NCBA Bank", "Equity Bank", "Absa Bank Kenya", "Stanbic Bank", "Standard Chartered", "DTB", "Family Bank", "M-Shwari", "KCB M-Pesa"] },
  "money-market": { label: "Money market", icon: "bar-chart-outline", color: "#8B5CF6", tint: "#F2EDFE", liquid: false,
    providers: ["Etica Capital", "CIC Invest", "Britam", "NCBA Money Market Fund", "Sanlam Money Market Fund", "Old Mutual Money Market Fund", "Cytonn Money Market Fund", "Ziidi"] },
  sacco: { label: "SACCO", icon: "people-outline", color: "#DB2777", tint: "#FDECF4", liquid: false, providers: ["Mzima SACCO", "Stima SACCO", "Mwalimu National SACCO", "Kenya Police SACCO", "Unaitas SACCO"] },
  cash: { label: "Cash", icon: "wallet-outline", color: "#EA7317", tint: "#FEF1E6", liquid: true, providers: [] },
  investment: { label: "Investment", icon: "trending-up-outline", color: "#0891B2", tint: "#E5F6FA", liquid: false, providers: ["NSE Stocks (CDS)", "Treasury Bills", "Treasury Bonds", "Unit Trust"] },
  "fixed-deposit": { label: "Fixed deposit", icon: "lock-closed-outline", color: "#B7860B", tint: "#FBF4E0", liquid: false, providers: ["KCB Bank", "Equity Bank", "Co-operative Bank", "NCBA Bank"] },
  other: { label: "Other", icon: "ellipsis-horizontal", color: "#667085", tint: "#F1F3F7", liquid: true, providers: [] },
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

const group = (text: string) => text.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

/** Money is kept in cents. Cents show only when there are some. */
export function kes(cents: number, { sign, plain }: { sign?: boolean; plain?: boolean } = {}) {
  const value = Math.abs(cents);
  const rest = value % 100;
  const mark = cents < 0 ? "-" : sign && cents > 0 ? "+" : "";
  return mark + (plain ? "" : "KES ") + group(String(Math.floor(value / 100))) + (rest ? "." + String(rest).padStart(2, "0") : "");
}

/** Short form for chart axes: 1.2M, 85K. */
export function compact(cents: number) {
  const value = Math.abs(cents) / 100;
  const trim = (number: number) => String(Number(number.toFixed(number < 10 ? 1 : 0)));
  const text = value >= 999_500 ? trim(value / 1_000_000) + "M" : value >= 1000 ? trim(value / 1000) + "K" : trim(value);
  return (cents < 0 ? "-" : "") + text;
}

export const percent = (share: number) => (share > 0 && share < 0.01 ? "<1%" : Math.round(share * 100) + "%");

export function agoLabel(days: number) {
  return days <= 0 ? "today" : days === 1 ? "yesterday" : days < 60 ? days + " days ago" : Math.round(days / 30) + " months ago";
}

export function dueLabel(days: number): string {
  if (days < 0) return `${Math.abs(days)} ${days === -1 ? "day" : "days"} late`;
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
