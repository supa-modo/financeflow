import React, { createContext, startTransition, use, useEffect, useState } from "react";
import { Platform, StyleSheet, View, type DimensionValue } from "react-native";
import Animated, { FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, floatShadow, gutter, radius } from "../../lib/theme";

type Shape = "home" | "accounts" | "plan" | "insights" | "detail" | "list";

/** Long enough to cover the page sliding in, and short enough not to hold anyone up. */
const HOLD = 220;

/** Shows the shape of a page at once, then builds the real page behind it and swaps it in when it is ready. */
export function withSkeleton(Screen: React.ComponentType, shape: Shape) {
  return function Loaded() {
    const [ready, setReady] = useState(false);
    const reduced = useReducedMotion();
    useEffect(() => {
      const timer = setTimeout(() => startTransition(() => setReady(true)), HOLD);
      return () => clearTimeout(timer);
    }, []);
    if (!ready) return <PageSkeleton shape={shape} />;
    return <Animated.View style={{ flex: 1 }} entering={reduced || Platform.OS === "web" ? undefined : FadeIn.duration(160)}><Screen /></Animated.View>;
  };
}

const Pulse = createContext<ReturnType<typeof usePulse> | undefined>(undefined);
function usePulse() {
  const reduced = useReducedMotion();
  const pulse = useSharedValue(1);
  useEffect(() => { if (!reduced) pulse.value = withRepeat(withTiming(0.5, { duration: 750 }), -1, true); }, [pulse, reduced]);
  return useAnimatedStyle(() => ({ opacity: pulse.value }));
}

/** Only the bones pulse. Fading whole cards would let the blue show through them. */
function Bone({ w, h, r = h / 2, blue, bright }: { w: DimensionValue; h: number; r?: number; blue?: boolean; bright?: boolean }) {
  return <Animated.View style={[{ width: w, height: h, borderRadius: r, backgroundColor: blue ? (bright ? "rgba(255,255,255,0.36)" : "rgba(255,255,255,0.22)") : "#DDE4EF" }, use(Pulse)]} />;
}

const Figure = ({ chart }: { chart?: boolean }) => <>
  <Bone blue w={84} h={9} /><View style={{ height: 8 }} /><Bone blue bright w={176} h={26} r={8} /><View style={{ height: 8 }} /><Bone blue w={128} h={9} />
  {chart ? <><View style={{ height: 24 }} /><Bone blue w="100%" h={56} r={14} /><View style={{ height: 24 }} /><Bone blue w="100%" h={32} /></> : null}
</>;
const Actions = () => <View style={{ flexDirection: "row", paddingVertical: 10 }}>{[0, 1, 2, 3].map((key) => <View key={key} style={{ flex: 1, alignItems: "center", gap: 7 }}><Bone w={34} h={34} /><Bone w={40} h={8} /></View>)}</View>;
const Split = () => <View style={{ flexDirection: "row", padding: 14 }}>{[0, 1].map((key) => <View key={key} style={{ flex: 1, gap: 7 }}><Bone w={68} h={8} /><Bone w={96} h={13} /></View>)}</View>;
const Title = ({ w = 104 }: { w?: number }) => <View style={{ marginTop: 22, marginBottom: 10, marginLeft: gutter + 2 }}><Bone w={w} h={11} /></View>;

function Rows({ count, tall, white, plain }: { count: number; tall?: boolean; white?: boolean; plain?: boolean }) {
  const mark = tall ? 42 : 32;
  return <View style={styles.card}>{Array.from({ length: count }, (_, index) => <View key={index} style={[styles.row, { minHeight: tall ? 68 : 49, backgroundColor: white ? colors.white : colors.tonal }]}>
    {plain ? null : <Bone w={mark} h={mark} r={tall ? 12 : 16} />}
    <View style={{ flex: 1, gap: 7 }}><Bone w={index % 2 ? "46%" : "62%"} h={10} /><Bone w={index % 2 ? "58%" : "38%"} h={8} /></View>
    <Bone w={tall ? 76 : 54} h={tall ? 13 : 10} />
  </View>)}</View>;
}
const Panel = ({ height }: { height: number }) => <View style={[styles.card, styles.panel, { height }]}><Bone w="100%" h={32} /><View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 22 }}><Bone w={96} h={96} /><View style={{ flex: 1, gap: 12 }}><Bone w="90%" h={10} /><Bone w="70%" h={10} /><Bone w="80%" h={10} /></View></View></View>;

/** A page's outline, drawn while the page itself is still being prepared. */
export function PageSkeleton({ shape }: { shape: Shape }) {
  const insets = useSafeAreaInsets();
  const pulse = usePulse();
  const access = { accessible: true, accessibilityRole: "progressbar" as const, accessibilityLabel: "Loading", testID: "skeleton" };
  if (shape === "list") return <Pulse value={pulse}><View {...access} style={[styles.page, { paddingTop: insets.top, backgroundColor: colors.canvas }]}>
    <StatusBar style="dark" />
    <View style={styles.header}><Bone w={22} h={22} /><Bone w={120} h={13} /></View>
    <View style={{ height: 6 }} /><Rows white count={1} /><Title /><Rows white count={3} /><Title w={132} /><Rows white count={4} /><Title w={88} /><Rows white count={3} />
  </View></Pulse>;

  const float = shape === "plan" ? null : shape === "home" || shape === "detail" ? <Actions /> : <Split />;
  return <Pulse value={pulse}><View {...access} style={[styles.page, { backgroundColor: colors.white }]}>
    <StatusBar style="light" />
    <View style={{ backgroundColor: colors.hero, paddingTop: insets.top, paddingBottom: float ? 72 : 42 }}>
      <View style={[styles.header, { height: 50, paddingHorizontal: gutter }]}>
        {shape === "home" || shape === "detail" ? <Bone blue w={32} h={32} /> : null}
        <View style={{ flex: 1, gap: 6 }}><Bone blue bright w={104} h={11} />{shape === "plan" || shape === "insights" ? null : <Bone blue w={74} h={8} />}</View>
        <Bone blue w={22} h={22} />
      </View>
      <View style={{ paddingHorizontal: gutter + 2, paddingTop: 6 }}>{shape === "plan" ? <><Bone blue w="100%" h={32} /><View style={{ height: 18 }} /></> : null}<Figure chart={shape === "home" || shape === "detail"} /></View>
    </View>
    <View style={styles.body}>
      {float ? <View style={styles.float}>{float}</View> : <View style={{ height: 4 }} />}
      {shape === "home" ? <><Title /><Rows count={1} /><Title w={88} /><Rows count={3} /><Title w={124} /><Panel height={190} /></>
        : shape === "accounts" ? <><Title /><Rows tall count={1} /><Title w={72} /><Rows tall count={2} /><Title w={96} /><Rows tall count={1} /></>
        : shape === "insights" ? <><Title /><Panel height={200} /><Title w={124} /><Rows count={4} /></>
        : shape === "detail" ? <><Title /><Rows count={1} plain /><Title w={72} /><Rows count={5} /></>
        : <><Title w={150} /><Rows count={5} /></>}
    </View>
  </View></Pulse>;
}

const styles = StyleSheet.create({
  page: { flex: 1, width: "100%", maxWidth: 520, alignSelf: "center", overflow: "hidden" },
  header: { height: 48, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14 },
  body: { flex: 1, marginTop: -24, backgroundColor: colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  float: { marginTop: -30, marginHorizontal: gutter, borderRadius: 18, backgroundColor: colors.white, ...floatShadow },
  card: { marginHorizontal: gutter, borderRadius: radius.lg, overflow: "hidden", gap: 2 },
  row: { flexDirection: "row", alignItems: "center", gap: 11, paddingHorizontal: 13, borderRadius: radius.cell },
  panel: { backgroundColor: colors.tonal, padding: 14 },
});
