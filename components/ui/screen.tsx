import React, { useId, useState } from "react";
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { StatusBar } from "expo-status-bar";
import Animated, { Extrapolation, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppStore } from "../../lib/AppStore";
import { kes } from "../../lib/finance";
import { colors, gutter } from "../../lib/theme";
import { IconButton, IconTile, Notice, OnWhite, Press, T, type IconName } from "./kit";

/** Formats money, or hides it when the person has turned amounts off. */
export function useMoney() {
  const { masked } = useAppStore().ledger.profile;
  return { hidden: masked, money: (cents: number, options?: { sign?: boolean; plain?: boolean }) => (masked ? (options?.plain ? "••••" : "KES ••••") : kes(cents, options)) };
}

export function Page({ title, right, children, footer, error, white, }: {
  title?: string; right?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode; error?: string; white?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  return <View style={[styles.page, { paddingTop: insets.top }, white && { backgroundColor: colors.white }]}>
    <StatusBar style="dark" />
    <View style={styles.header}>
      <IconButton name="arrow-back" label="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/home"))} />
      <T v="heading" numberOfLines={1} accessibilityRole="header" style={{ flex: 1 }}>{title}</T>
      {right}
    </View>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "web" ? undefined : "padding"}>
      <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 4, paddingBottom: footer ? 24 : insets.bottom + 32 }}>{children}</ScrollView>
      {footer || error ? <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}><Notice message={error} />{footer}</View> : null}
    </KeyboardAvoidingView>
  </View>;
}

const BAR = 56;
const LIP = 30;

type BlueProps = {
  title?: string; subtitle?: string; header?: React.ReactNode; right?: React.ReactNode; back?: boolean;
  /** What sits on the blue. */
  hero?: React.ReactNode;
  /** A strip that lies half on the blue and half on the white. */
  float?: React.ReactNode;
  /** Replaces the subtitle once the hero has scrolled away, for example the balance. */
  scrolled?: string;
  children: React.ReactNode;
};

/** Blue from behind the status bar down to a white, rounded body that slides up over it. */
export function BluePage({ title, subtitle, header, right, back, hero, float, scrolled, children, refreshControl }: BlueProps & { refreshControl?: React.ComponentProps<typeof ScrollView>["refreshControl"] }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const scroll = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => { scroll.value = event.contentOffset.y; });
  const late = useAnimatedStyle(() => ({ opacity: interpolate(scroll.value, [50, 90], [0, 1], Extrapolation.CLAMP), transform: [{ translateY: interpolate(scroll.value, [50, 90], [6, 0], Extrapolation.CLAMP) }] }));
  const early = useAnimatedStyle(() => ({ opacity: scrolled ? interpolate(scroll.value, [30, 60], [1, 0], Extrapolation.CLAMP) : 1 }));
  const quiet = "rgba(255,255,255,0.78)";
  return <View style={[styles.page, { backgroundColor: colors.white }]}>
    <View pointerEvents="none" style={styles.behind} />
    <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} refreshControl={refreshControl}
      contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + BAR }}>
      <View style={[styles.blue, { paddingBottom: LIP + (float ? 62 : 22) }]}>
        <Sheen />
        {hero}
      </View>
      <View style={{ flexGrow: 1, marginTop: -(LIP + (float ? 38 : 0)), paddingBottom: back ? insets.bottom + 32 : 32 }}>
        <View style={[styles.body, { top: float ? 38 : 0 }]} />
        <OnWhite value={false}>{float ? <View style={styles.float}>{float}</View> : null}</OnWhite>
        <OnWhite value={true}>{children}</OnWhite>
      </View>
    </Animated.ScrollView>
    <View style={[styles.bar, { paddingTop: insets.top }]}>
      {header ?? <View style={[styles.header, { height: BAR }, !back && { paddingLeft: gutter }]}>
        {back ? <IconButton name="arrow-back" label="Go back" color={colors.white} onPress={() => (router.canGoBack() ? router.back() : router.replace("/home"))} /> : null}
        <View style={{ flex: 1, minWidth: 0 }}>
          <T v={back ? "heading" : "title"} color={colors.white} numberOfLines={1} accessibilityRole="header">{title}</T>
          {subtitle || scrolled ? <View>
            <Animated.View style={early}><T v="meta" color={quiet} numberOfLines={1}>{subtitle ?? " "}</T></Animated.View>
            {scrolled ? <Animated.View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[{ position: "absolute", left: 0, right: 0 }, late]}><T v="meta" num bold color={colors.white} numberOfLines={1}>{scrolled}</T></Animated.View> : null}
          </View> : null}
        </View>
        {right}
      </View>}
    </View>
  </View>;
}

export function TabPage(props: Omit<BlueProps, "back">) {
  const insets = useSafeAreaInsets();
  const { sync, ledger } = useAppStore();
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => { setRefreshing(true); await sync().catch(() => {}); setRefreshing(false); };
  return <BluePage {...props} refreshControl={ledger.profile.smsEnabled ? <RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} progressViewOffset={insets.top + BAR} colors={[colors.primary]} tintColor={colors.white} /> : undefined} />;
}

/** A page opened from another page. Its status bar text is light while it is on top. */
export const DetailPage = (props: BlueProps) => <><StatusBar style="light" /><BluePage back {...props} /></>;

/** Starts at the exact colour of the bar above it, so the two read as one surface. */
function Sheen() {
  const id = "sheen" + useId().replace(/[^a-z0-9]/gi, "");
  return <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width="100%" height="100%">
  <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={colors.hero} /><Stop offset="1" stopColor="#0F62F2" /></LinearGradient></Defs>
  <Rect width="100%" height="100%" fill={`url(#${id})`} />
  <Circle cx="98%" cy="52%" r="120" fill="none" stroke="#FFFFFF" strokeOpacity={0.09} strokeWidth={1.5} /><Circle cx="98%" cy="52%" r="170" fill="none" stroke="#FFFFFF" strokeOpacity={0.07} strokeWidth={1.5} /><Circle cx="98%" cy="52%" r="225" fill="none" stroke="#FFFFFF" strokeOpacity={0.05} strokeWidth={1.5} />
  </Svg>;
}

/** The four shortcuts under a balance. */
export const QuickActions = ({ items }: { items: [string, IconName, () => void][] }) => <View style={{ flexDirection: "row", paddingVertical: 14 }}>{items.map(([label, icon, go]) =>
  <Press key={label} haptic onPress={go} style={{ flex: 1, alignItems: "center", gap: 6 }}><IconTile name={icon} size={42} /><T v="tag" color={colors.body}>{label}</T></Press>)}</View>;

const styles = StyleSheet.create({
  page: { flex: 1, width: "100%", maxWidth: 520, alignSelf: "center", backgroundColor: colors.canvas },
  header: { minHeight: 54, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10 },
  footer: { gap: 10, paddingHorizontal: gutter, paddingTop: 12, backgroundColor: colors.white, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.lineStrong },
  behind: { position: "absolute", top: 0, left: 0, right: 0, height: 420, backgroundColor: colors.hero },
  blue: { paddingHorizontal: gutter + 2, paddingTop: 6, backgroundColor: colors.hero, overflow: "hidden" },
  body: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: colors.white, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  float: { marginHorizontal: gutter, borderRadius: 20, backgroundColor: colors.white, boxShadow: "0 8px 24px rgba(10,20,48,0.10), 0 1px 3px rgba(10,20,48,0.06)" },
  bar: { position: "absolute", top: 0, left: 0, right: 0, backgroundColor: colors.hero },
});
