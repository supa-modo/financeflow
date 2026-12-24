import React, { useCallback, useEffect, useRef, useState } from "react";
import { BackHandler, Platform, Pressable, StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, withTiming } from "react-native-reanimated";
import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AccountsTab } from "../components/tabs/accounts";
import { HomeTab } from "../components/tabs/home";
import { InsightsTab } from "../components/tabs/insights";
import { PlanTab } from "../components/tabs/plan";
import { Icon, Press, T, type IconName } from "../components/ui/kit";
import { TileSheet } from "../components/ui/sheet";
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
  return <View style={{ flex: 1, backgroundColor: colors.white }}>
    <StatusBar style="light" />
    <View style={{ flex: 1 }}>
      {TABS.map(({ key, screen: Screen }) => key === tab || visited.includes(key) ? <View key={key} style={{ flex: 1, display: key === tab ? "flex" : "none" }}
        accessibilityElementsHidden={key !== tab} importantForAccessibility={key === tab ? "auto" : "no-hide-descendants"}><Screen /></View> : null)}
    </View>
    <View style={[styles.dock, { paddingBottom: insets.bottom }]}>
      <Press accessibilityLabel="Add a transaction" onPress={() => setAdding(true)} style={styles.add}><Icon name="add" size={22} color={colors.white} /></Press>
      <View accessibilityRole="tablist" style={styles.bar}>{TABS.map((item) => <TabButton key={item.key} item={item} active={item.key === tab} />)}</View>
    </View>
    <TileSheet open={adding} title="Add" onClose={() => setAdding(false)}
      onPick={(key) => (key === "check" ? router.push("/check-in") : key === "bill" ? router.push("/edit-bill") : key === "account" ? router.push("/edit-account") : router.push({ pathname: "/record", params: { kind: key } }))}
      options={[
        { key: "out", label: "Money out", icon: "arrow-up", tone: "#1668E3" },
        { key: "in", label: "Money in", icon: "arrow-down", tone: "#12A150" },
        { key: "move", label: "Transfer", icon: "swap-horizontal", tone: "#8B5CF6" },
        { key: "check", label: "Update a balance", icon: "refresh", tone: "#0891B2" },
        { key: "bill", label: "New bill", icon: "document-text-outline", tone: "#EA7317" },
        { key: "account", label: "New account", icon: "wallet-outline", tone: "#DB2777" },
      ]} />
  </View>;
}

/** The mark behind the chosen tab grows out from the middle, as in Google's own apps. */
function TabButton({ item: { key, label, icon, on }, active }: { item: typeof TABS[number]; active: boolean }) {
  const mark = useAnimatedStyle(() => ({ opacity: withTiming(active ? 1 : 0, { duration: 140 }), transform: [{ scaleX: withTiming(active ? 1 : 0.4, { duration: 220, easing: Easing.out(Easing.cubic) }) }] }));
  return <Pressable accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: active }} aria-selected={active} onPress={() => setTab(key)} style={styles.tab}>
    <View style={styles.mark}><Animated.View style={[StyleSheet.absoluteFill, styles.markOn, mark]} /><Icon name={active ? on : icon} size={18} color={active ? colors.primaryDark : colors.muted} /></View>
    <T v="tag" color={active ? colors.ink : colors.muted} style={active && { fontFamily: font.semibold }}>{label}</T>
  </Pressable>;
}

const styles = StyleSheet.create({
  dock: { backgroundColor: colors.white, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  bar: { flexDirection: "row", height: 56, width: "100%", maxWidth: 520, alignSelf: "center" },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", gap: 2 },
  mark: { width: 50, height: 25, alignItems: "center", justifyContent: "center" },
  markOn: { borderRadius: 13, backgroundColor: "#DCE8FF" },
  add: { position: "absolute", right: 16, top: -60, width: 46, height: 46, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary, boxShadow: "0 5px 14px rgba(11,95,240,0.32)" },
});
