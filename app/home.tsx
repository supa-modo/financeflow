import React, { useCallback, useEffect, useRef, useState } from "react";
import { BackHandler, Platform, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Dock, type DockItem } from "../components/dock";
import { AccountsTab } from "../components/tabs/accounts";
import { HomeTab } from "../components/tabs/home";
import { InsightsTab } from "../components/tabs/insights";
import { PlanTab } from "../components/tabs/plan";
import { withSkeleton } from "../components/ui/skeleton";
import { TileSheet } from "../components/ui/sheet";
import { colors } from "../lib/theme";
import { setTab, useTabs, type Tab } from "../lib/tabs";
import { toast } from "../lib/toast";

const TABS: (DockItem<Tab> & { screen: React.ComponentType })[] = [
  {
    key: "home",
    label: "Home",
    icon: "home-outline",
    on: "home",
    screen: withSkeleton(HomeTab, "home"),
  },
  {
    key: "accounts",
    label: "Accounts",
    icon: "wallet-outline",
    on: "wallet",
    screen: withSkeleton(AccountsTab, "accounts"),
  },
  {
    key: "plan",
    label: "Plan",
    icon: "calendar-outline",
    on: "calendar",
    screen: withSkeleton(PlanTab, "plan"),
  },
  {
    key: "insights",
    label: "Insights",
    icon: "pie-chart-outline",
    on: "pie-chart",
    screen: withSkeleton(InsightsTab, "insights"),
  },
];

function useBackToExit(tab: Tab) {
  const pressedAt = useRef(0);
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== "android") return;
      const listener = BackHandler.addEventListener("hardwareBackPress", () => {
        if (tab !== "home") {
          setTab("home");
          return true;
        }
        if (Date.now() - pressedAt.current < 2000) return false;
        pressedAt.current = Date.now();
        toast("Press back again to leave FinanceFlow");
        return true;
      });
      return () => listener.remove();
    }, [tab]),
  );
}

/** Holds the four main pages. Each stays mounted after its first visit, so switching is instant and keeps its place. */
export default function Home() {
  const { tab } = useTabs();
  const router = useRouter();
  const [visited, setVisited] = useState<Tab[]>([tab]);
  const [adding, setAdding] = useState(false);
  useBackToExit(tab);
  useEffect(() => {
    setVisited((list) => (list.includes(tab) ? list : [...list, tab]));
  }, [tab]);
  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <StatusBar style="light" />
      <View style={{ flex: 1 }}>
        {TABS.map(({ key, screen: Screen }) =>
          key === tab || visited.includes(key) ? (
            <View
              key={key}
              style={{ flex: 1, display: key === tab ? "flex" : "none" }}
              accessibilityElementsHidden={key !== tab}
              importantForAccessibility={
                key === tab ? "auto" : "no-hide-descendants"
              }
            >
              <Screen />
            </View>
          ) : null,
        )}
      </View>
      <Dock
        items={TABS}
        value={tab}
        onChange={setTab}
        onAdd={() => setAdding(true)}
      />
      <TileSheet
        open={adding}
        title="Add"
        onClose={() => setAdding(false)}
        onPick={(key) =>
          key === "check"
            ? router.push("/check-in")
            : key === "bill"
              ? router.push("/edit-bill")
              : key === "account"
                ? router.push("/edit-account")
                : router.push({ pathname: "/record", params: { kind: key } })
        }
        options={[
          { key: "out", label: "Money out", icon: "arrow-up", tone: "#1668E3" },
          { key: "in", label: "Money in", icon: "arrow-down", tone: "#12A150" },
          {
            key: "move",
            label: "Transfer",
            icon: "swap-horizontal",
            tone: "#8B5CF6",
          },
          {
            key: "check",
            label: "Update a balance",
            icon: "refresh",
            tone: "#0891B2",
          },
          {
            key: "bill",
            label: "New bill",
            icon: "document-text-outline",
            tone: "#EA7317",
          },
          {
            key: "account",
            label: "New account",
            icon: "wallet-outline",
            tone: "#DB2777",
          },
        ]}
      />
    </View>
  );
}
