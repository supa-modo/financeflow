import React from "react";
import { View } from "react-native";
import { addMonths, monthStart } from "../lib/calendar";
import { monthName } from "../lib/view";
import { colors } from "../lib/theme";
import { Icon, Press, T } from "./ui/kit";

export function MonthSwitch({ month, onChange, max, onDark }: { month: string; onChange: (month: string) => void; max?: string; onDark?: boolean }) {
  const arrow = { width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: onDark ? "rgba(255,255,255,0.13)" : colors.white } as const;
  const ink = onDark ? colors.white : colors.ink;
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
    <Press hitSlop={9} accessibilityLabel="Previous month" style={arrow} onPress={() => onChange(addMonths(month, -1))}><Icon name="chevron-back" size={13} color={ink} /></Press>
    <T v="label" bold center color={ink} style={{ minWidth: 84 }}>{monthName(month)}</T>
    <Press hitSlop={9} accessibilityLabel="Next month" style={arrow} disabled={Boolean(max && addMonths(month, 1) > monthStart(max))} onPress={() => onChange(addMonths(month, 1))}><Icon name="chevron-forward" size={13} color={ink} /></Press>
  </View>;
}
