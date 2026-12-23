import React, { useState } from "react";
import { View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { percent } from "../../lib/finance";
import { colors } from "../../lib/theme";
import { Press, T } from "../ui/kit";

export type Slice = { key: string; label: string; value: number; color: string };
const PALETTE = ["#1668E3", "#12A150", "#8B5CF6", "#EA7317", "#0891B2", "#DB2777"];
const OTHER = "#98A2B3";

/** Colours rows in a fixed order and folds the tail into one slice, so neighbours stay easy to tell apart. */
export function toSlices(rows: { key: string; label: string; value: number }[], color?: (key: string) => string): Slice[] {
  const sorted = rows.filter(({ value }) => value > 0).sort((a, b) => b.value - a.value);
  const top = sorted.slice(0, sorted.length > 7 ? 6 : 7);
  const rest = sorted.slice(top.length);
  const slices = top.map((row, index) => ({ ...row, color: color?.(row.key) ?? PALETTE[index] ?? OTHER }));
  return rest.length ? [...slices, { key: "rest", label: rest.length + " more", value: rest.reduce((sum, { value }) => sum + value, 0), color: OTHER }] : slices;
}

export function Donut({ slices, format, caption, size = 132, onOpen }: { slices: Slice[]; format: (value: number) => string; caption: string; size?: number; onOpen?: (key: string) => void }) {
  const [picked, setPicked] = useState<string | null>(null);
  const total = slices.reduce((sum, { value }) => sum + value, 0);
  const thick = 17, radius = (size - thick) / 2, round = 2 * Math.PI * radius;
  const focus = slices.find(({ key }) => key === picked);
  const centre = format(focus?.value ?? total);
  let offset = 0;
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 18 }}>
    <View accessible accessibilityRole="image" accessibilityLabel={`${caption}: ` + slices.map(({ label, value }) => `${label} ${percent(value / total)}`).join(", ")} style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: "-90deg" }] }}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={colors.fill} strokeWidth={thick} fill="none" />
        {slices.map(({ key, value, color }) => {
          const length = (value / total) * round;
          const start = offset;
          offset += length;
          const gap = slices.length > 1 ? Math.min(2, length / 2) : 0;
          return <Circle key={key} cx={size / 2} cy={size / 2} r={radius} stroke={color} strokeWidth={picked === key ? thick + 3 : thick} strokeOpacity={picked && picked !== key ? 0.3 : 1} fill="none"
            strokeDasharray={`${Math.max(0.5, length - gap)} ${round}`} strokeDashoffset={-start} />;
        })}
      </Svg>
      <View pointerEvents="none" style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center", paddingHorizontal: thick + 5 }}>
        <T v="tag" numberOfLines={1}>{focus ? focus.label : caption}</T>
        <T v="row" num bold numberOfLines={1} fit={10}>{centre}</T>
        {focus ? <T v="tag">{percent(focus.value / total)}</T> : null}
      </View>
    </View>
    <View style={{ flex: 1, minWidth: 0 }}>
      {slices.map(({ key, label, value, color }) => <Press key={key} haptic accessibilityState={{ selected: picked === key }} accessibilityLabel={`${label}, ${format(value)}, ${percent(value / total)}`}
        onPress={() => (picked === key && onOpen ? onOpen(key) : setPicked(picked === key ? null : key))} style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 30 }}>
        <View style={{ width: 9, height: 9, borderRadius: 3, backgroundColor: color }} />
        <T v="label" numberOfLines={1} bold={picked === key} style={{ flex: 1, minWidth: 0 }}>{label}</T>
        <T v="label" num color={colors.ink}>{percent(value / total)}</T>
      </Press>)}
    </View>
  </View>;
}
