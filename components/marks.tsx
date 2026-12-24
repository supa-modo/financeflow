import React from "react";
import { Image, View } from "react-native";
import { useAppStore } from "../lib/AppStore";
import { ACCOUNT_TYPES } from "../lib/finance";
import type { AccountRecord } from "../lib/ledger-schema";
import type { Movement } from "../lib/ledger";
import { colors, font } from "../lib/theme";
import { IconTile, T, type IconName } from "./ui/kit";

/** Plain letters in each provider's colour. Anyone can upload the real logo for their own account. */
const PROVIDERS: [RegExp, string, string][] = [
  [/kcb m-?pesa/i, "KM", "#5E9732"], [/m-?shwari/i, "MS", "#2E7D32"], [/m-?pesa|safaricom/i, "M", "#43A047"], [/airtel/i, "A", "#D32F2F"], [/t-?kash|telkom/i, "TK", "#1E88C9"],
  [/kcb/i, "KCB", "#4C9A2A"], [/equity/i, "EQ", "#9C2A2A"], [/co-?op/i, "CO", "#00703C"], [/ncba/i, "NC", "#3A3A3A"], [/absa/i, "AB", "#C8102E"], [/i ?& ?m/i, "I&M", "#0B4DA2"],
  [/stanbic/i, "SB", "#0033A1"], [/standard chartered/i, "SC", "#0F7B5F"], [/dtb|diamond/i, "DTB", "#C62828"], [/family/i, "FB", "#0A5CA8"],
  [/cic/i, "CIC", "#A3123A"], [/sanlam/i, "SL", "#0075C9"], [/etica/i, "ET", "#1B4D3E"], [/britam/i, "BR", "#00539F"], [/old mutual/i, "OM", "#00843D"], [/cytonn/i, "CY", "#3B7A3B"],
  [/ziidi/i, "ZI", "#6A1B9A"], [/mzima/i, "MZ", "#00796B"], [/stima/i, "ST", "#1565C0"], [/mwalimu/i, "MW", "#2E5AAC"], [/police/i, "KP", "#1A237E"], [/unaitas/i, "UN", "#E65100"],
];
const providerMark = (name: string) => PROVIDERS.find(([pattern]) => pattern.test(name));

/** The colour a provider is known by, or the colour of the account type. */
export const providerColor = (provider: string, type: AccountRecord["type"]) => (type === "cash" ? undefined : providerMark(provider)?.[2]) ?? ACCOUNT_TYPES[type].color;

export function ProviderMark({ provider, type, size = 32, uri }: { provider: string; type: AccountRecord["type"]; size?: number; uri?: string }) {
  const corner = size * 0.3;
  if (uri) return <Image source={{ uri }} resizeMode="cover" accessibilityIgnoresInvertColors style={{ width: size, height: size, borderRadius: corner, backgroundColor: colors.fill }} />;
  const mark = type === "cash" ? undefined : providerMark(provider);
  if (!mark) return <IconTile square name={ACCOUNT_TYPES[type].icon} color={ACCOUNT_TYPES[type].color} tint={ACCOUNT_TYPES[type].tint} size={size} />;
  const [, letters, color] = mark;
  return <View style={{ width: size, height: size, borderRadius: corner, backgroundColor: color, alignItems: "center", justifyContent: "center" }}>
    <T color={colors.white} style={{ fontFamily: font.extrabold, fontSize: size * (letters.length > 2 ? 0.29 : 0.38), lineHeight: size * 0.5, letterSpacing: -0.4 }}>{letters}</T>
  </View>;
}

export function AccountMark({ account, size }: { account: AccountRecord; size?: number }) {
  const { images } = useAppStore();
  return <ProviderMark provider={account.provider || account.name} type={account.type} size={size} uri={images[account.id]} />;
}

export function Avatar({ size = 32 }: { size?: number }) {
  const { images, ledger } = useAppStore();
  if (images.avatar) return <Image source={{ uri: images.avatar }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.fill }} />;
  const initials = ledger.profile.name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]!.toUpperCase()).join("");
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: "#DCE7FB", alignItems: "center", justifyContent: "center" }}>
    <T color={colors.primaryDark} style={{ fontFamily: font.bold, fontSize: size * 0.36, lineHeight: size * 0.46 }}>{initials}</T>
  </View>;
}

const CATEGORY: Record<string, [IconName, string]> = {
  Salary: ["briefcase-outline", "#12A150"], "Side income": ["cash-outline", "#12A150"], Gift: ["gift-outline", "#DB2777"], Interest: ["trending-up-outline", "#0891B2"],
  Food: ["restaurant-outline", "#EA7317"], Groceries: ["cart-outline", "#12A150"], "Eating out": ["fast-food-outline", "#EA7317"], Transport: ["car-outline", "#1668E3"], Fuel: ["speedometer-outline", "#B7860B"],
  Shopping: ["bag-handle-outline", "#DB2777"], Housing: ["home-outline", "#8B5CF6"], Utilities: ["construct-outline", "#667085"], Electricity: ["flash-outline", "#B7860B"], Water: ["water-outline", "#0891B2"],
  Internet: ["wifi-outline", "#1668E3"], "Airtime & data": ["phone-portrait-outline", "#12A150"], Health: ["medkit-outline", "#DB2777"], Education: ["school-outline", "#8B5CF6"], Family: ["people-outline", "#EA7317"],
  Entertainment: ["game-controller-outline", "#8B5CF6"], Subscriptions: ["play-circle-outline", "#DB2777"], Insurance: ["shield-checkmark-outline", "#0891B2"], "Loan repayment": ["card-outline", "#667085"],
  "Cash withdrawal": ["wallet-outline", "#EA7317"], Fees: ["receipt-outline", "#667085"],
};
export const categoryColor = (name: string) => CATEGORY[name]?.[1] ?? "#667085";

export function CategoryMark({ name, size = 32, tone }: { name: string; size?: number; tone?: string }) {
  const [icon, own] = CATEGORY[name] ?? (name ? ["pricetag-outline", "#667085"] as const : ["help-outline", "#935008"] as const);
  const color = tone ?? own;
  return <IconTile name={icon} color={color} tint={color + "18"} size={size} />;
}

export function MovementMark({ item, size = 32 }: { item: Movement; size?: number }) {
  if (item.kind === "transfer") return <IconTile name="swap-horizontal" color={colors.primary} tint={colors.primaryTint} size={size} />;
  if (item.kind === "correction") return <IconTile name="construct-outline" color="#667085" tint={colors.fill} size={size} />;
  if (item.kind === "investment") return <IconTile name="trending-up-outline" color="#0891B2" tint="#E5F6FA" size={size} />;
  if (item.kind === "money-in" && !CATEGORY[item.category]) return <IconTile name="arrow-down-outline" color="#12A150" tint={colors.successTint} size={size} />;
  return <CategoryMark name={item.category} size={size} />;
}
