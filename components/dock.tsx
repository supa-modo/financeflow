import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { colors, font } from "../lib/theme";
import { Icon, Press, T, type IconName } from "./ui/kit";

export type DockItem<K extends string> = { key: K; label: string; icon: IconName; on: IconName };

const HEIGHT = 60;
const SPREAD = 16;
const BELOW = 12;
const PLUS = 50;

/** A pill whose top edge dips in the middle to hold the round button. */
function outline(width: number) {
  const r = HEIGHT / 2, c = width / 2;
  return `M${r},0H${c - 50}C${c - 34},0 ${c - 35},33 ${c},33C${c + 35},33 ${c + 34},0 ${c + 50},0H${width - r}A${r},${r} 0 0 1 ${width - r},${HEIGHT}H${r}A${r},${r} 0 0 1 ${r},0Z`;
}

/** The main navigation. It floats over the page, with the add button resting in the curve. */
export function Dock<K extends string>({ items, value, onChange, onAdd }: { items: DockItem<K>[]; value: K; onChange: (key: K) => void; onAdd: () => void }) {
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const half = items.length / 2;
  const tab = (item: DockItem<K>) => <DockTab key={item.key} item={item} active={item.key === value} onPress={() => onChange(item.key)} />;
  return <View pointerEvents="box-none" style={[styles.place, { paddingBottom: insets.bottom + BELOW }]}>
    <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width="100%" height="100%">
      <Defs><LinearGradient id="dockfade" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FFFFFF" stopOpacity={0} /><Stop offset="0.6" stopColor="#FFFFFF" stopOpacity={0.9} /><Stop offset="1" stopColor="#FFFFFF" /></LinearGradient></Defs>
      <Rect width="100%" height="100%" fill="url(#dockfade)" />
    </Svg>
    <View style={styles.dock} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {width ? <Svg pointerEvents="none" width={width + SPREAD * 2} height={HEIGHT + SPREAD + BELOW} viewBox={`${-SPREAD} ${-SPREAD} ${width + SPREAD * 2} ${HEIGHT + SPREAD + BELOW}`} style={{ position: "absolute", left: -SPREAD, top: -SPREAD }}>
        {/* A soft shadow that follows the curve. */}
        {[18, 14, 10, 6, 3].map((spread) => <Path key={spread} d={outline(width)} y={3} fill="none" stroke="#0D1E4C" strokeOpacity={0.022} strokeWidth={spread} strokeLinejoin="round" />)}
        <Path d={outline(width)} fill={colors.white} stroke="#E3E8F2" strokeWidth={1} />
      </Svg> : null}
      <View accessibilityRole="tablist" style={styles.tabs}>{items.slice(0, half).map(tab)}<View style={{ width: 82 }} />{items.slice(half).map(tab)}</View>
      <View pointerEvents="box-none" style={styles.middle}><Press accessibilityLabel="Add a transaction" onPress={onAdd} style={styles.plus}><Icon name="add" size={25} color={colors.white} /></Press></View>
    </View>
  </View>;
}

function DockTab<K extends string>({ item: { label, icon, on }, active, onPress }: { item: DockItem<K>; active: boolean; onPress: () => void }) {
  const mark = useAnimatedStyle(() => ({ opacity: withTiming(active ? 1 : 0, { duration: 150 }), transform: [{ scale: withTiming(active ? 1 : 0.5, { duration: 220, easing: Easing.out(Easing.cubic) }) }] }));
  return <Pressable accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: active }} aria-selected={active} onPress={onPress} style={styles.tab}>
    <View style={styles.icon}><Animated.View style={[StyleSheet.absoluteFill, styles.mark, mark]} /><Icon name={active ? on : icon} size={18} color={active ? colors.primary : colors.muted} /></View>
    <T v="tag" numberOfLines={1} color={active ? colors.primary : colors.muted} style={active && { fontFamily: font.semibold }}>{label}</T>
  </Pressable>;
}

const styles = StyleSheet.create({
  place: { position: "absolute", left: 0, right: 0, bottom: 0, paddingTop: 34, paddingHorizontal: 16 },
  dock: { height: HEIGHT, width: "100%", maxWidth: 440, alignSelf: "center" },
  tabs: { flex: 1, flexDirection: "row", paddingHorizontal: 12 },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", gap: 2 },
  icon: { width: 42, height: 26, alignItems: "center", justifyContent: "center" },
  mark: { borderRadius: 13, backgroundColor: colors.primaryTint },
  middle: { position: "absolute", left: 0, right: 0, top: -PLUS / 2, alignItems: "center" },
  plus: { width: PLUS, height: PLUS, borderRadius: PLUS / 2, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary, boxShadow: "0 6px 14px rgba(11,95,240,0.36)" },
});
