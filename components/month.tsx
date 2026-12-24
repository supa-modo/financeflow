import React from "react";
import { View } from "react-native";
import { addMonths, monthStart } from "../lib/calendar";
import { monthName } from "../lib/view";
import { colors } from "../lib/theme";
import { Icon, Press, T } from "./ui/kit";

export function MonthSwitch({ month, onChange, max }: { month: string; onChange: (month: string) => void; max?: string }) {
  const arrow = { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: colors.white } as const;
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
    <Press haptic accessibilityLabel="Previous month" style={arrow} onPress={() => onChange(addMonths(month, -1))}><Icon name="chevron-back" size={16} /></Press>
    <T v="label" bold center style={{ minWidth: 92 }}>{monthName(month)}</T>
    <Press haptic accessibilityLabel="Next month" style={arrow} disabled={Boolean(max && addMonths(month, 1) > monthStart(max))} onPress={() => onChange(addMonths(month, 1))}><Icon name="chevron-forward" size={16} /></Press>
  </View>;
}
