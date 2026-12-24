import React from "react";
import { Pressable, View } from "react-native";
import { compact } from "../../lib/finance";
import { displayDate } from "../../lib/calendar";
import { colors } from "../../lib/theme";
import { T } from "../ui/kit";

const IN = "#12A150", OUT = "#1668E3";

/** Money in beside money out, one pair a month. Tap a month to read it. */
export function PairBars({ rows, selected, onSelect, hidden, height = 130 }: { rows: { month: string; income: number; spending: number }[]; selected: string; onSelect: (month: string) => void; hidden?: boolean; height?: number }) {
  const top = Math.max(1, ...rows.flatMap(({ income, spending }) => [income, spending]));
  return <View>
    <View style={{ flexDirection: "row", gap: 16, marginBottom: 14 }}>
      {([["Money in", IN], ["Money out", OUT]] as const).map(([label, color]) => <View key={label} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <View style={{ width: 9, height: 9, borderRadius: 3, backgroundColor: color }} /><T v="meta">{label}</T>
      </View>)}
      <T v="meta" style={{ marginLeft: "auto" }}>{hidden ? "" : "Highest " + compact(top)}</T>
    </View>
    <View style={{ flexDirection: "row", borderBottomWidth: 1, borderBottomColor: colors.line }}>
      {rows.map(({ month, income, spending }) => <Pressable key={month} accessibilityRole="button" accessibilityState={{ selected: month === selected }} onPress={() => onSelect(month)}
        accessibilityLabel={displayDate(month, { month: "long" }) + (hidden ? "" : `: in ${compact(income)}, out ${compact(spending)}`)}
        style={{ flex: 1, height, flexDirection: "row", alignItems: "flex-end", justifyContent: "center", gap: 2, borderTopLeftRadius: 10, borderTopRightRadius: 10, backgroundColor: month === selected ? colors.primarySoft : "transparent" }}>
        {([[income, IN], [spending, OUT]] as const).map(([value, color]) => <View key={color} style={{ width: 13, height: value ? Math.max(3, (value / top) * (height - 10)) : 0, backgroundColor: color, borderTopLeftRadius: 4, borderTopRightRadius: 4 }} />)}
      </Pressable>)}
    </View>
    <View style={{ flexDirection: "row", marginTop: 6 }}>
      {rows.map(({ month }) => <T key={month} v="tag" center bold={month === selected} color={month === selected ? colors.ink : undefined} style={{ flex: 1 }}>{displayDate(month, { month: "short" })}</T>)}
    </View>
  </View>;
}
