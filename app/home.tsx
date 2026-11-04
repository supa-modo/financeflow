import React, { useEffect, useMemo, useRef, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Rect,
  Stop,
} from "react-native-svg";
import { Text } from "../components/Text";
import { AccountTypeBadge } from "../components/finance/AccountTypeBadge";
import { Sparkline } from "../components/finance/Sparkline";
import {
  BOTTOM_NAV_HEIGHT,
  BottomNav,
  bottomNavOffset,
  type NavTab,
} from "../components/home/BottomNav";
import { useAppStore } from "../lib/AppStore";
import {
  ACCOUNT_TYPES,
  ACCOUNT_TYPE_ORDER,
  ANNUAL_BILLS_MONTHLY_EQUIVALENT,
  BILLS_THIS_MONTH,
  RECENT_ACTIVITY,
  STALE_AFTER_DAYS,
  TREND_SERIES,
  dueLabel,
  formatKES,
  formatPercent,
  type AccountType,
  type ActivityItem,
  type ActivityKind,
} from "../lib/finance";

const logoIcon = require("../assets/images/logo_icon.png");

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const HIDDEN_AMOUNT = "KES ••••••";

const heroShadow = {
  shadowColor: "#0A66FF",
  shadowOpacity: 0.28,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 10 },
  elevation: 6,
} as const;

type QuickAction = {
  key: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
};

const QUICK_ACTIONS: QuickAction[] = [
  { key: "update", label: "Update\nbalance", icon: "refresh" },
  { key: "add", label: "Add\naccount", icon: "add" },
  { key: "payment", label: "Record\npayment", icon: "receipt-outline" },
  { key: "transfer", label: "Transfer", icon: "swap-horizontal" },
];

const ACTIVITY_STYLE: Record<
  ActivityKind,
  {
    icon: keyof typeof Ionicons.glyphMap;
    color: string;
    tint: string;
    amountClass: string;
  }
> = {
  "money-in": {
    icon: "arrow-down",
    color: "#12B76A",
    tint: "#E8F8F0",
    amountClass: "text-[#039855]",
  },
  expense: {
    icon: "arrow-up",
    color: "#F04438",
    tint: "#FEECEB",
    amountClass: "text-ink",
  },
  bill: {
    icon: "receipt-outline",
    color: "#0A66FF",
    tint: "#EAF2FF",
    amountClass: "text-ink",
  },
  transfer: {
    icon: "swap-horizontal",
    color: "#667085",
    tint: "#F2F4F7",
    amountClass: "text-muted",
  },
  unclassified: {
    icon: "help",
    color: "#DC6803",
    tint: "#FEF4E6",
    amountClass: "text-ink",
  },
};

function greetingFor(date: Date): string {
  const hour = date.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function SectionHeader({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View className="mb-3 flex-row items-center justify-between">
      <Text className="text-[15px] font-bold tracking-[-0.2px] text-ink">
        {title}
      </Text>
      {action ? (
        <Pressable
          onPress={onAction}
          hitSlop={8}
          className="flex-row items-center active:opacity-70"
        >
          <Text className="text-[12px] font-semibold text-primary">
            {action}
          </Text>
          <Ionicons name="chevron-forward" size={13} color="#0A66FF" />
        </Pressable>
      ) : null}
    </View>
  );
}

function HeroBackground() {
  return (
    <Svg
      pointerEvents="none"
      width="100%"
      height="100%"
      style={StyleSheet.absoluteFill}
    >
      <Defs>
        <LinearGradient id="heroGradient" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#2F86FF" />
          <Stop offset="0.55" stopColor="#0A66FF" />
          <Stop offset="1" stopColor="#0047D1" />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#heroGradient)" />
      <Circle cx="92%" cy="-6%" r="110" fill="#FFFFFF" fillOpacity="0.07" />
      <Circle cx="104%" cy="38%" r="70" fill="#FFFFFF" fillOpacity="0.05" />
    </Svg>
  );
}

function ActivityRow({
  item,
  masked,
}: {
  item: ActivityItem;
  masked: boolean;
}) {
  const style = ACTIVITY_STYLE[item.kind];
  const signed = item.kind !== "transfer";
  return (
    <View className="flex-row items-center py-3">
      <View
        className="h-9 w-9 items-center justify-center rounded-full"
        style={{ backgroundColor: style.tint }}
      >
        <Ionicons name={style.icon} size={16} color={style.color} />
      </View>
      <View className="ml-3 flex-1">
        <Text className="text-[13px] font-semibold text-ink" numberOfLines={1}>
          {item.title}
        </Text>
        <Text className="mt-0.5 text-[11px] text-muted" numberOfLines={1}>
          {item.detail}
        </Text>
      </View>
      <View className="ml-3 items-end">
        <Text className={`text-[13px] font-bold ${style.amountClass}`}>
          {masked ? HIDDEN_AMOUNT : formatKES(item.amount, { signed })}
        </Text>
        {item.kind === "unclassified" ? (
          <View className="mt-1 rounded-full bg-[#FEF4E6] px-2 py-0.5">
            <Text className="text-[10px] font-semibold text-[#B54708]">
              Review
            </Text>
          </View>
        ) : (
          <Text className="mt-0.5 text-[10px] text-[#98A2B3]">{item.when}</Text>
        )}
      </View>
    </View>
  );
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { userName, accounts } = useAppStore();
  const [masked, setMasked] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
    };
  }, []);

  const now = new Date();
  const monthName = MONTHS[now.getMonth()] ?? "";
  const dateLabel = `${WEEKDAYS[now.getDay()] ?? ""}, ${now.getDate()} ${monthName}`;

  const summary = useMemo(() => {
    const included = accounts.filter((account) => account.includeInTotal);
    const total = included.reduce((sum, account) => sum + account.balance, 0);
    const previous = included.reduce(
      (sum, account) => sum + account.previousBalance,
      0,
    );
    const liquid = included
      .filter((account) => ACCOUNT_TYPES[account.type].liquid)
      .reduce((sum, account) => sum + account.balance, 0);

    const groups = ACCOUNT_TYPE_ORDER.map((type) => {
      const members = included.filter((account) => account.type === type);
      return {
        type,
        count: members.length,
        amount: members.reduce((sum, account) => sum + account.balance, 0),
      };
    }).filter((group) => group.count > 0);

    const stale = accounts.filter(
      (account) => account.lastVerifiedDaysAgo > STALE_AFTER_DAYS,
    );

    return {
      total,
      change: total - previous,
      changePercent: previous > 0 ? ((total - previous) / previous) * 100 : 0,
      liquid,
      invested: total - liquid,
      groups,
      stale,
      trend: [...TREND_SERIES.slice(0, -1), total],
    };
  }, [accounts]);

  const bills = useMemo(() => {
    const expected = BILLS_THIS_MONTH.reduce(
      (sum, bill) => sum + bill.expected,
      0,
    );
    const paid = BILLS_THIS_MONTH.reduce((sum, bill) => sum + bill.paid, 0);
    const upcoming = BILLS_THIS_MONTH.filter(
      (bill) => bill.status !== "paid",
    ).sort((a, b) => a.dueInDays - b.dueInDays);
    return {
      expected,
      paid,
      remaining: expected - paid,
      progress: expected > 0 ? paid / expected : 0,
      upcoming,
      setAside: expected + ANNUAL_BILLS_MONTHLY_EQUIVALENT,
    };
  }, []);

  const unclassifiedCount = RECENT_ACTIVITY.filter(
    (item) => item.kind === "unclassified",
  ).length;
  const money = (amount: number) =>
    masked ? HIDDEN_AMOUNT : formatKES(amount);
  const trendUp = summary.change >= 0;

  function showNotice(message: string) {
    setNotice(message);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(null), 2200);
  }

  function openAddAccount() {
    router.push("/add-account");
  }

  function handleQuickAction(key: string) {
    if (key === "add") {
      openAddAccount();
      return;
    }
    showNotice("This flow is coming in the next build");
  }

  function handleTab(tab: NavTab) {
    if (tab === "home") return;
    showNotice("This section is coming in the next build");
  }

  return (
    <View className="mx-auto w-full max-w-[430px] flex-1 bg-[#F7F8FB]">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingBottom:
            bottomNavOffset(insets.bottom) + BOTTOM_NAV_HEIGHT + 28,
        }}
      >
        <View className="flex-row items-center px-6 mt-2">
          <Image
            source={logoIcon}
            resizeMode="contain"
            style={styles.logoIcon}
          />
          <View className="flex-1">
            <Text className="ml-3 mt-1 text-xs text-[#98A2B3]">
              {dateLabel}
            </Text>

            <View className="ml-3 mt-safe-or-14flex-1 flex-row items-end gap-1">
              <Text className="text-[0.8rem] text-muted">
                {greetingFor(now)},
              </Text>
              <Text
                className="text-lg -mb-1 font-extrabold tracking-[-0.4px] text-ink"
                numberOfLines={1}
              >
                {userName === "there" ? "Welcome back" : userName}
              </Text>
            </View>
          </View>
          <Pressable
            onPress={() => showNotice("No new notifications")}
            accessibilityRole="button"
            accessibilityLabel="Notifications"
            className="h-10 w-10 items-center justify-center rounded-full border border-[#EAECF0] bg-white active:opacity-80"
          >
            <Ionicons name="notifications-outline" size={18} color="#0A1430" />
            <View className="absolute right-[11px] top-[10px] h-2 w-2 rounded-full border border-white bg-[#F04438]" />
          </Pressable>
          <Pressable
            onPress={() => router.replace("/")}
            accessibilityRole="button"
            accessibilityLabel="Profile and settings"
            className="ml-2 h-10 w-10 items-center justify-center rounded-full bg-[#E6EEFF] active:opacity-80"
          >
            <Text className="text-[13px] font-bold text-primary">
              {(userName === "there"
                ? "FF"
                : userName.slice(0, 2)
              ).toUpperCase()}
            </Text>
          </Pressable>
        </View>

        <View
          className="mx-5 mt-5 overflow-hidden rounded-[24px]"
          style={heroShadow}
        >
          <HeroBackground />
          <View className="p-5">
            <View className="flex-row items-center justify-between">
              <Text className="text-[12px] font-medium text-white/80">
                Total Tracked Funds
              </Text>
              <Pressable
                onPress={() => setMasked((current) => !current)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={masked ? "Show balances" : "Hide balances"}
                className="h-7 w-7 items-center justify-center rounded-full bg-white/15 active:opacity-80"
              >
                <Ionicons
                  name={masked ? "eye-off-outline" : "eye-outline"}
                  size={14}
                  color="#FFFFFF"
                />
              </Pressable>
            </View>

            <View className="mt-2 flex-row items-end justify-between">
              <View className="flex-1">
                <Text
                  className="text-[28px] font-extrabold tracking-[-0.8px] text-white"
                  numberOfLines={1}
                >
                  {money(summary.total)}
                </Text>
                <View className="mt-2 flex-row items-center">
                  <View className="flex-row items-center gap-1 rounded-full bg-white/20 px-2 py-1">
                    <Ionicons
                      name={trendUp ? "trending-up" : "trending-down"}
                      size={12}
                      color="#FFFFFF"
                    />
                    <Text className="text-[11px] font-semibold text-white">
                      {formatPercent(summary.changePercent)}
                    </Text>
                  </View>
                  <Text
                    className="ml-2 text-[11px] text-white/80"
                    numberOfLines={1}
                  >
                    {masked
                      ? "vs last month"
                      : `${formatKES(summary.change, { signed: true })} vs last month`}
                  </Text>
                </View>
              </View>
              <Sparkline
                id="heroTrend"
                values={summary.trend}
                width={92}
                height={46}
              />
            </View>

            <View
              className="mt-4 flex-row rounded-2xl bg-white/12 p-3"
              style={styles.heroSplit}
            >
              <View className="flex-1">
                <View className="flex-row items-center gap-1.5">
                  <View className="h-1.5 w-1.5 rounded-full bg-[#7CE0B0]" />
                  <Text className="text-[10px] text-white/75">Liquid</Text>
                </View>
                <Text className="mt-1 text-[13px] font-bold text-white">
                  {money(summary.liquid)}
                </Text>
              </View>
              <View className="mx-3 w-px bg-white/20" />
              <View className="flex-1">
                <View className="flex-row items-center gap-1.5">
                  <View className="h-1.5 w-1.5 rounded-full bg-[#B9A6FF]" />
                  <Text className="text-[10px] text-white/75">
                    Invested & locked
                  </Text>
                </View>
                <Text className="mt-1 text-[13px] font-bold text-white">
                  {money(summary.invested)}
                </Text>
              </View>
            </View>
          </View>
        </View>

        <View className="mt-5 flex-row justify-between px-5">
          {QUICK_ACTIONS.map((action) => (
            <Pressable
              key={action.key}
              onPress={() => handleQuickAction(action.key)}
              accessibilityRole="button"
              accessibilityLabel={action.label.replace("\n", " ")}
              className="w-[22%] items-center active:opacity-70"
            >
              <View className="h-12 w-12 items-center justify-center rounded-2xl border border-[#E4ECFB] bg-white">
                <Ionicons name={action.icon} size={20} color="#0A66FF" />
              </View>
              <Text className="mt-1.5 text-center text-[10.5px] font-medium leading-[13px] text-ink">
                {action.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {summary.stale.length > 0 || unclassifiedCount > 0 ? (
          <View className="mx-5 mt-6 rounded-2xl border border-[#FDE7C3] bg-[#FFFAF0] px-4 py-3">
            {summary.stale.map((account) => (
              <Pressable
                key={account.id}
                onPress={() =>
                  showNotice("Balance check-in is coming in the next build")
                }
                className="flex-row items-center py-1 active:opacity-70"
              >
                <Ionicons name="time-outline" size={16} color="#DC6803" />
                <Text
                  className="ml-2 flex-1 text-[12px] leading-[16px] text-[#7A2E0E]"
                  numberOfLines={2}
                >
                  <Text className="font-semibold text-[#7A2E0E]">
                    {account.name}
                  </Text>{" "}
                  not checked in {account.lastVerifiedDaysAgo} days
                </Text>
                <Text className="ml-2 text-[12px] font-semibold text-[#B54708]">
                  Update
                </Text>
              </Pressable>
            ))}
            {unclassifiedCount > 0 ? (
              <Pressable
                onPress={() =>
                  showNotice("Change review is coming in the next build")
                }
                className="flex-row items-center py-1 active:opacity-70"
              >
                <Ionicons
                  name="help-circle-outline"
                  size={16}
                  color="#DC6803"
                />
                <Text className="ml-2 flex-1 text-[12px] leading-[16px] text-[#7A2E0E]">
                  {unclassifiedCount} balance change
                  {unclassifiedCount > 1 ? "s" : ""} to classify
                </Text>
                <Text className="ml-2 text-[12px] font-semibold text-[#B54708]">
                  Review
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <View className="mx-5 mt-6">
          <SectionHeader
            title="Where your money is"
            action="All accounts"
            onAction={() => handleTab("accounts")}
          />
          <View className="rounded-[20px] border border-[#EEF0F4] bg-white p-4">
            <View className="h-2.5 flex-row gap-[3px] overflow-hidden rounded-full">
              {summary.groups.map((group) => (
                <View
                  key={group.type}
                  style={{
                    flex: group.amount || 0.0001,
                    backgroundColor: ACCOUNT_TYPES[group.type].color,
                  }}
                />
              ))}
            </View>

            <View className="mt-2">
              {summary.groups.map((group, index) => (
                <AllocationRow
                  key={group.type}
                  type={group.type}
                  count={group.count}
                  amount={group.amount}
                  share={summary.total > 0 ? group.amount / summary.total : 0}
                  masked={masked}
                  last={index === summary.groups.length - 1}
                />
              ))}
            </View>
          </View>
        </View>

        <View className="mx-5 mt-6">
          <SectionHeader
            title={`${monthName} bills`}
            action="See all"
            onAction={() => handleTab("bills")}
          />
          <View className="rounded-[20px] border border-[#EEF0F4] bg-white p-4">
            <View className="flex-row">
              <BillStat label="Expected" value={money(bills.expected)} />
              <BillStat
                label="Paid"
                value={money(bills.paid)}
                valueClass="text-[#039855]"
              />
              <BillStat
                label="Remaining"
                value={money(bills.remaining)}
                valueClass="text-primary"
              />
            </View>
            <View className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#EEF2F7]">
              <View
                className="h-full rounded-full bg-[#12B76A]"
                style={{ width: `${Math.round(bills.progress * 100)}%` }}
              />
            </View>
            <Text className="mt-1.5 text-[10px] text-[#98A2B3]">
              {Math.round(bills.progress * 100)}% of this month's bills paid
            </Text>

            <View className="mt-3 border-t border-[#F2F4F7]">
              {bills.upcoming.map((bill) => {
                const urgent = bill.dueInDays <= 3;
                return (
                  <View key={bill.id} className="flex-row items-center pt-3">
                    <View className="h-9 w-9 items-center justify-center rounded-full bg-[#F2F6FF]">
                      <Ionicons name={bill.icon} size={16} color="#0A66FF" />
                    </View>
                    <View className="ml-3 flex-1">
                      <Text
                        className="text-[13px] font-semibold text-ink"
                        numberOfLines={1}
                      >
                        {bill.title}
                      </Text>
                      <Text className="mt-0.5 text-[11px] text-muted">
                        {bill.category}
                      </Text>
                    </View>
                    <View className="items-end">
                      <Text className="text-[13px] font-bold text-ink">
                        {money(bill.expected)}
                      </Text>
                      <View
                        className={`mt-1 rounded-full px-2 py-0.5 ${urgent ? "bg-[#FEECEB]" : "bg-[#EEF4FF]"}`}
                      >
                        <Text
                          className={`text-[10px] font-semibold ${urgent ? "text-[#D92D20]" : "text-primary"}`}
                        >
                          {dueLabel(bill.dueInDays)}
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>

            <View className="mt-4 flex-row items-center rounded-2xl bg-[#F5F8FF] px-3 py-2.5">
              <Ionicons
                name="shield-checkmark-outline"
                size={16}
                color="#0A66FF"
              />
              <View className="ml-2 flex-1">
                <Text className="text-[11px] text-muted">
                  Set aside next month
                </Text>
                <Text className="text-[13px] font-bold text-ink">
                  {money(bills.setAside)}
                </Text>
              </View>
              <Text className="max-w-[44%] text-right text-[10px] leading-[13px] text-[#98A2B3]">
                Includes {formatKES(ANNUAL_BILLS_MONTHLY_EQUIVALENT)}/mo for
                annual insurance
              </Text>
            </View>
          </View>
        </View>

        <View className="mx-5 mt-6">
          <SectionHeader
            title="Recent activity"
            action="See all"
            onAction={() => handleTab("insights")}
          />
          <View className="rounded-[20px] border border-[#EEF0F4] bg-white px-4 py-1">
            {RECENT_ACTIVITY.map((item, index) => (
              <View
                key={item.id}
                className={index > 0 ? "border-t border-[#F2F4F7]" : undefined}
              >
                <ActivityRow item={item} masked={masked} />
              </View>
            ))}
          </View>
          <Text className="mt-2 px-1 text-[10px] leading-[14px] text-[#98A2B3]">
            Balance check-ins are observed snapshots. Only classified changes
            count toward income and spending.
          </Text>
        </View>
      </ScrollView>

      {notice ? (
        <View
          pointerEvents="none"
          className="absolute left-5 right-5 items-center"
          style={{
            bottom: bottomNavOffset(insets.bottom) + BOTTOM_NAV_HEIGHT + 14,
          }}
        >
          <View className="rounded-full bg-ink px-4 py-2">
            <Text className="text-[12px] font-medium text-white">{notice}</Text>
          </View>
        </View>
      ) : null}

      <BottomNav
        active="home"
        onSelect={handleTab}
        onQuickAction={openAddAccount}
      />
    </View>
  );
}

function AllocationRow({
  type,
  count,
  amount,
  share,
  masked,
  last,
}: {
  type: AccountType;
  count: number;
  amount: number;
  share: number;
  masked: boolean;
  last: boolean;
}) {
  const meta = ACCOUNT_TYPES[type];
  return (
    <View
      className={`flex-row items-center py-2.5 ${last ? "" : "border-b border-[#F2F4F7]"}`}
    >
      <AccountTypeBadge type={type} size={34} />
      <View className="ml-3 flex-1">
        <Text className="text-[13px] font-semibold text-ink">{meta.label}</Text>
        <Text className="mt-0.5 text-[11px] text-muted">
          {count} account{count > 1 ? "s" : ""}
        </Text>
      </View>
      <View className="items-end">
        <Text className="text-[13px] font-bold text-ink">
          {masked ? HIDDEN_AMOUNT : formatKES(amount)}
        </Text>
        <Text
          className="mt-0.5 text-[11px] font-medium"
          style={{ color: meta.color }}
        >
          {Math.round(share * 100)}%
        </Text>
      </View>
    </View>
  );
}

function BillStat({
  label,
  value,
  valueClass = "text-ink",
}: {
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <View className="flex-1">
      <Text className="text-[11px] text-muted">{label}</Text>
      <Text
        className={`mt-0.5 text-[13px] font-bold ${valueClass}`}
        numberOfLines={1}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  logoIcon: {
    width: 30,
    height: 30 * (1012 / 763),
  },
  heroSplit: {
    backgroundColor: "rgba(255,255,255,0.12)",
  },
});
