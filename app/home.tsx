import React, { useCallback, useEffect, useRef, useState } from "react";
import { BackHandler, Platform, StyleSheet, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AccountsTab } from "../components/tabs/accounts";
import { HomeTab } from "../components/tabs/home";
import { InsightsTab } from "../components/tabs/insights";
import { PlanTab } from "../components/tabs/plan";
import { Icon, Press, T, type IconName } from "../components/ui/kit";
import { OptionSheet } from "../components/ui/sheet";
import { colors, font } from "../lib/theme";
import { setTab, useTabs, type Tab } from "../lib/tabs";
import { toast } from "../lib/toast";

const TABS: { key: Tab; label: string; icon: IconName; on: IconName; screen: React.ComponentType }[] = [
  { key: "home", label: "Home", icon: "home-outline", on: "home", screen: HomeTab },
  { key: "accounts", label: "Accounts", icon: "wallet-outline", on: "wallet", screen: AccountsTab },
  { key: "plan", label: "Plan", icon: "calendar-outline", on: "calendar", screen: PlanTab },
  { key: "insights", label: "Insights", icon: "pie-chart-outline", on: "pie-chart", screen: InsightsTab },
];

function useBackToExit(tab: Tab) {
  const pressedAt = useRef(0);
  useFocusEffect(useCallback(() => {
    if (Platform.OS !== "android") return;
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      if (tab !== "home") { setTab("home"); return true; }
      if (Date.now() - pressedAt.current < 2000) return false;
      pressedAt.current = Date.now();
      toast("Press back again to leave FinanceFlow");
      return true;
    });
    return () => listener.remove();
  }, [tab]));
}

/** Holds the four main pages. Each stays mounted after its first visit, so switching is instant and keeps its place. */
export default function Home() {
  const { tab } = useTabs();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [visited, setVisited] = useState<Tab[]>([tab]);
  const [adding, setAdding] = useState(false);
  useBackToExit(tab);
  useEffect(() => { setVisited((list) => (list.includes(tab) ? list : [...list, tab])); }, [tab]);
  const button = ({ key, label, icon, on }: typeof TABS[number]) => {
    const active = key === tab;
    return <Press key={key} haptic accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: active }} aria-selected={active} onPress={() => setTab(key)} style={styles.tab}>
      <Icon name={active ? on : icon} size={22} color={active ? colors.primary : colors.faint} />
      <T v="tag" color={active ? colors.primary : colors.faint} style={{ fontSize: 10.5, fontFamily: active ? font.semibold : font.medium }}>{label}</T>
    </Press>;
  };
  return <View style={{ flex: 1, backgroundColor: colors.white }}>
    <StatusBar style="light" />
    <View style={{ flex: 1 }}>
      {TABS.map(({ key, screen: Screen }) => key === tab || visited.includes(key) ? <View key={key} style={{ flex: 1, display: key === tab ? "flex" : "none" }}
        accessibilityElementsHidden={key !== tab} importantForAccessibility={key === tab ? "auto" : "no-hide-descendants"}><Screen /></View> : null)}
    </View>
    <View style={[styles.dock, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      <View accessibilityRole="tablist" style={styles.bar}>
        {TABS.slice(0, 2).map(button)}
        <View style={styles.tab}><Press haptic accessibilityLabel="Add a transaction" onPress={() => setAdding(true)} style={styles.add}><Icon name="add" size={28} color={colors.white} /></Press></View>
        {TABS.slice(2).map(button)}
      </View>
    </View>
    <OptionSheet open={adding} title="Add" onClose={() => setAdding(false)}
      onPick={(key) => (key === "check" ? router.push("/check-in") : key === "bill" ? router.push("/edit-bill") : key === "account" ? router.push("/edit-account") : router.push({ pathname: "/record", params: { kind: key } }))}
      options={[
        { key: "out", label: "Money out", detail: "Something you paid for", icon: "arrow-up-circle-outline" },
        { key: "in", label: "Money in", detail: "Salary, a gift or any other income", icon: "arrow-down-circle-outline" },
        { key: "move", label: "Transfer", detail: "Between your own accounts", icon: "swap-horizontal-outline" },
        { key: "check", label: "Update a balance", detail: "Enter what an account holds right now", icon: "refresh-circle-outline" },
        { key: "bill", label: "New bill", detail: "Rent, electricity, internet and others", icon: "document-text-outline" },
        { key: "account", label: "New account", detail: "Bank, M-Pesa, money market, SACCO or cash", icon: "wallet-outline" },
      ]} />
  </View>;
}

const styles = StyleSheet.create({
  dock: { backgroundColor: colors.white, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.lineStrong, paddingTop: 5 },
  bar: { flexDirection: "row", height: 50, width: "100%", maxWidth: 520, alignSelf: "center" },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", gap: 3 },
  add: { width: 50, height: 50, borderRadius: 25, marginTop: -16, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary, boxShadow: "0 6px 16px rgba(11,95,240,0.35)" },
});
