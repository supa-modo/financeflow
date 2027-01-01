import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { colors, font } from "../lib/theme";
import { Icon, Press, T, type IconName } from "./ui/kit";

export type DockItem<K extends string> = {
  key: K;
  label: string;
  icon: IconName;
  on: IconName;
};

const HEIGHT = 62;
const SPREAD = 16;
const BELOW = 12;
const PLUS = 52;
const EDGE = 12;
const GAP = 84;
const MARK = 46;
const quiet = "rgba(255,255,255,0.72)";

/** A pill whose top edge dips in the middle to hold the round button. */
function outline(width: number) {
  const r = HEIGHT / 2,
    c = width / 2;
  return `M${r},0H${c - 50}C${c - 34},0 ${c - 35},33 ${c},33C${c + 35},33 ${c + 34},0 ${c + 50},0H${width - r}A${r},${r} 0 0 1 ${width - r},${HEIGHT}H${r}A${r},${r} 0 0 1 ${r},0Z`;
}

/** The main navigation. It floats over the page, with the add button resting in the curve. */
export function Dock<K extends string>({
  items,
  value,
  onChange,
  onAdd,
}: {
  items: DockItem<K>[];
  value: K;
  onChange: (key: K) => void;
  onAdd: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const half = items.length / 2;
  const at = items.findIndex(({ key }) => key === value);
  const each = (width - EDGE * 2 - GAP) / items.length;
  const spot = EDGE + each * (at + 0.5) + (at >= half ? GAP : 0) - MARK / 2;
  const slide = useSharedValue(-1);
  useEffect(() => {
    if (!width) return;
    slide.value = slide.value < 0 ? spot : withSpring(spot, { damping: 19, stiffness: 210, mass: 0.8 });
  }, [spot, width, slide]);
  const mark = useAnimatedStyle(() => ({
    opacity: slide.value < 0 ? 0 : 1,
    transform: [{ translateX: Math.max(0, slide.value) }],
  }));
  const tab = (item: DockItem<K>) => (
    <DockTab
      key={item.key}
      item={item}
      active={item.key === value}
      onPress={() => onChange(item.key)}
    />
  );
  return (
    <View
      pointerEvents="box-none"
      style={[styles.place, { paddingBottom: insets.bottom + BELOW }]}
    >
      <Svg
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
        width="100%"
        height="100%"
      >
        <Defs>
          <LinearGradient id="dockfade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0} />
            <Stop offset="0.6" stopColor="#FFFFFF" stopOpacity={0.9} />
            <Stop offset="1" stopColor="#FFFFFF" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#dockfade)" />
      </Svg>
      <View
        style={styles.dock}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      >
        {width ? (
          <Svg
            pointerEvents="none"
            width={width + SPREAD * 2}
            height={HEIGHT + SPREAD + BELOW}
            viewBox={`${-SPREAD} ${-SPREAD} ${width + SPREAD * 2} ${HEIGHT + SPREAD + BELOW}`}
            style={{ position: "absolute", left: -SPREAD, top: -SPREAD }}
          >
            <Defs>
              <LinearGradient id="dockbar" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#1A56DB" />
                <Stop offset="0.5" stopColor="#0A3FB0" />
                <Stop offset="1" stopColor="#072B80" />
              </LinearGradient>
              <LinearGradient id="dockrim" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.38} />
                <Stop offset="0.6" stopColor="#FFFFFF" stopOpacity={0.04} />
              </LinearGradient>
            </Defs>
            {/* A soft shadow that follows the curve. */}
            {[20, 16, 12, 8, 4].map((spread) => (
              <Path
                key={spread}
                d={outline(width)}
                y={4}
                fill="none"
                stroke="#0A3FB0"
                strokeOpacity={0.032}
                strokeWidth={spread}
                strokeLinejoin="round"
              />
            ))}
            <Path
              d={outline(width)}
              fill="url(#dockbar)"
              stroke="url(#dockrim)"
              strokeWidth={1}
            />
          </Svg>
        ) : null}
        <Animated.View pointerEvents="none" style={[styles.mark, mark]} />
        <View accessibilityRole="tablist" style={styles.tabs}>
          {items.slice(0, half).map(tab)}
          <View style={{ width: GAP }} />
          {items.slice(half).map(tab)}
        </View>
        <View pointerEvents="box-none" style={styles.middle}>
          <Press
            accessibilityLabel="Add a transaction"
            onPress={onAdd}
            style={styles.plus}
          >
            <Icon name="add" size={27} color={colors.white} />
          </Press>
        </View>
      </View>
    </View>
  );
}

function DockTab<K extends string>({
  item: { label, icon, on },
  active,
  onPress,
}: {
  item: DockItem<K>;
  active: boolean;
  onPress: () => void;
}) {
  const size = useSharedValue(1);
  useEffect(() => {
    if (active)
      size.value = withSequence(
        withTiming(0.8, { duration: 90, easing: Easing.out(Easing.cubic) }),
        withSpring(1, { damping: 9, stiffness: 260 }),
      );
  }, [active, size]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }));
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      aria-selected={active}
      onPress={onPress}
      style={styles.tab}
    >
      <Animated.View style={[styles.icon, pop]}>
        <Icon
          name={active ? on : icon}
          size={19}
          color={active ? colors.hero : quiet}
        />
      </Animated.View>
      <T
        v="tag"
        numberOfLines={1}
        color={active ? colors.white : quiet}
        style={active && { fontFamily: font.bold }}
      >
        {label}
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  place: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 34,
    paddingHorizontal: 16,
  },
  dock: { height: HEIGHT, width: "100%", maxWidth: 440, alignSelf: "center" },
  tabs: { flex: 1, flexDirection: "row", paddingHorizontal: EDGE },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", gap: 3 },
  icon: {
    width: MARK,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  mark: {
    position: "absolute",
    left: 0,
    top: (HEIGHT - 28 - 3 - 12.5) / 2,
    width: MARK,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.white,
    boxShadow: "0 3px 10px rgba(3,18,66,0.35)",
  },
  middle: {
    position: "absolute",
    left: 0,
    right: 0,
    top: -PLUS / 2,
    alignItems: "center",
  },
  plus: {
    width: PLUS,
    height: PLUS,
    borderRadius: PLUS / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
    backgroundImage: "linear-gradient(145deg, #5AA2FF 0%, #1F6FF5 50%, #0B55DB 100%)",
    boxShadow: "0 7px 16px rgba(11,95,240,0.45)",
  },
});
