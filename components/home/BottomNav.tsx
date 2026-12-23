import React from "react";
import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "../Text";

export type NavTab = "home" | "accounts" | "bills" | "insights";

type TabConfig = {
  key: NavTab;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
};

const TABS: TabConfig[] = [
  { key: "home", label: "Home", icon: "home-outline", activeIcon: "home" },
  { key: "accounts", label: "Accounts", icon: "wallet-outline", activeIcon: "wallet" },
  { key: "bills", label: "Bills", icon: "receipt-outline", activeIcon: "receipt" },
  { key: "insights", label: "Insights", icon: "pie-chart-outline", activeIcon: "pie-chart" },
];

export const BOTTOM_NAV_HEIGHT = 64;
const MIN_FLOAT_GAP = 14;

/** Distance from the bottom of the screen to the bottom edge of the floating bar. */
export function bottomNavOffset(safeAreaBottom: number): number {
  return Math.max(safeAreaBottom, MIN_FLOAT_GAP);
}

type BottomNavProps = {
  active: NavTab;
  onSelect: (tab: NavTab) => void;
  onQuickAction: () => void;
};

const pillShadow = {
  shadowColor: "#0A1430",
  shadowOpacity: 0.14,
  shadowRadius: 22,
  shadowOffset: { width: 0, height: 10 },
  elevation: 14,
} as const;

const fabShadow = {
  shadowColor: "#0A66FF",
  shadowOpacity: 0.4,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 4 },
  elevation: 5,
} as const;

function TabButton({
  tab,
  active,
  onPress,
}: {
  tab: TabConfig;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityLabel={tab.label}
      accessibilityState={{ selected: active }}
      className="h-full flex-1 items-center justify-center active:opacity-70"
    >
      <View
        className={`h-[50px] w-full items-center justify-center gap-0.5 rounded-full ${
          active ? "bg-ice" : ""
        }`}
      >
        <Ionicons
          name={active ? tab.activeIcon : tab.icon}
          size={19}
          color={active ? "#0A66FF" : "#8A94A6"}
        />
        <Text
          className={`text-[9.5px] ${active ? "font-semibold text-primary" : "font-medium text-[#8A94A6]"}`}
          numberOfLines={1}
        >
          {tab.label}
        </Text>
      </View>
    </Pressable>
  );
}

export function BottomNav({ active, onSelect, onQuickAction }: BottomNavProps) {
  const insets = useSafeAreaInsets();
  const [first, second, third, fourth] = TABS;

  return (
    <View
      pointerEvents="box-none"
      className="absolute left-0 right-0 items-center px-4"
      style={{ bottom: bottomNavOffset(insets.bottom) }}
    >
      <View
        className="w-full max-w-[400px] flex-row items-center rounded-full border border-[#EEF0F4] bg-white/95 px-1.5"
        style={[pillShadow, { height: BOTTOM_NAV_HEIGHT }]}
      >
        {first ? <TabButton tab={first} active={active === first.key} onPress={() => onSelect(first.key)} /> : null}
        {second ? <TabButton tab={second} active={active === second.key} onPress={() => onSelect(second.key)} /> : null}
        <View className="w-[64px] items-center justify-center">
          <Pressable
            onPress={onQuickAction}
            accessibilityRole="button"
            accessibilityLabel="Quick actions"
            className="h-[46px] w-[46px] items-center justify-center rounded-full bg-primary active:opacity-90"
            style={fabShadow}
          >
            <Ionicons name="add" size={24} color="#FFFFFF" />
          </Pressable>
        </View>
        {third ? <TabButton tab={third} active={active === third.key} onPress={() => onSelect(third.key)} /> : null}
        {fourth ? <TabButton tab={fourth} active={active === fourth.key} onPress={() => onSelect(fourth.key)} /> : null}
      </View>
    </View>
  );
}
