import React, { useId, useRef, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View, type ScrollViewInstance } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { StatusBar } from "expo-status-bar";
import Animated, { Extrapolation, interpolate, runOnJS, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppStore } from "../../lib/AppStore";
import { kes } from "../../lib/finance";
import { colors, floatShadow, font, gutter } from "../../lib/theme";
import { IconButton, IconTile, Notice, OnWhite, Press, T, type IconName } from "./kit";
import { KeyboardRoom, useKeyboard, useReveal } from "./keyboard";
import { useSheetOpen } from "./sheet";

/** Formats money, or hides it when the person has turned amounts off. */
export function useMoney() {
  const { masked } = useAppStore().ledger.profile;
  return { hidden: masked, money: (cents: number, options?: { sign?: boolean; plain?: boolean }) => (masked ? (options?.plain ? "••••" : "KES ••••") : kes(cents, options)) };
}

/** Keeps a page's own fields clear of the keyboard. A sheet over the page looks after itself. */
function useTypingRoom() {
  const { typing } = useKeyboard();
  const covered = useSheetOpen();
  const scroller = useRef<ScrollViewInstance>(null);
  const offset = useRef(0);
  useReveal(scroller, offset, covered);
  return { typing: typing && !covered, covered, scroller, offset };
}

/** Forms, lists and settings: white groups on a light page, with the main button held at the bottom. */
export function Page({ title, right, children, footer, error }: { title?: string; right?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode; error?: string }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { typing, covered, scroller, offset } = useTypingRoom();
  return <View style={[styles.page, { paddingTop: insets.top }]}>
    <StatusBar style="dark" />
    <View style={styles.header}>
      <IconButton name="arrow-back" label="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/home"))} />
      <T v="title" numberOfLines={1} accessibilityRole="header" style={{ flex: 1 }}>{title}</T>
      {right}
    </View>
    <ScrollView ref={scroller} style={{ flex: 1 }} onScroll={(event) => { offset.current = event.nativeEvent.contentOffset.y; }} scrollEventThrottle={16} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingTop: 2, paddingBottom: footer ? 20 : insets.bottom + 28 }}>{children}</ScrollView>
    {footer || error ? <View style={[styles.footer, { paddingBottom: typing ? 10 : insets.bottom + 12 }]}><Notice message={error} />{footer}</View> : null}
    <KeyboardRoom off={covered} />
  </View>;
}

const BAR = 50;
const LIP = 24;
/** The height the floating navigation takes above the bottom of the screen. */
export const DOCK = 94;

type BlueProps = {
  title?: string; subtitle?: string; /** A small logo before the title. */ mark?: React.ReactNode; header?: React.ReactNode; right?: React.ReactNode; back?: boolean;
  /** What sits on the blue. */
  hero?: React.ReactNode;
  /** A strip that lies half on the blue and half on the white. */
  float?: React.ReactNode;
  /** How much of that strip lies on the blue. */
  overlap?: number;
  footer?: React.ReactNode;
  error?: string;
  /** Replaces the subtitle once the hero has scrolled away, for example the balance. */
  scrolled?: string;
  children: React.ReactNode;
};

/** Blue from behind the status bar down to a white, rounded body that slides up over it. */
export function BluePage({ title, subtitle, mark, header, right, back, hero, float, overlap = 30, footer, error, scrolled, children, refreshControl }: BlueProps & { refreshControl?: React.ComponentProps<typeof ScrollView>["refreshControl"] }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const scroll = useSharedValue(0);
  const { typing, covered, scroller, offset } = useTypingRoom();
  const keep = (y: number) => { offset.current = y; };
  const onScroll = useAnimatedScrollHandler((event) => { scroll.value = event.contentOffset.y; if (footer) runOnJS(keep)(event.contentOffset.y); });
  const late = useAnimatedStyle(() => ({ opacity: interpolate(scroll.value, [44, 76], [0, 1], Extrapolation.CLAMP), transform: [{ translateY: interpolate(scroll.value, [44, 76], [5, 0], Extrapolation.CLAMP) }] }));
  const early = useAnimatedStyle(() => ({ opacity: scrolled ? interpolate(scroll.value, [26, 50], [1, 0], Extrapolation.CLAMP) : 1 }));
  return <View style={[styles.page, { backgroundColor: colors.white }]}>
    <View pointerEvents="none" style={styles.behind} />
    <Animated.ScrollView ref={scroller as never} style={{ flex: 1 }} onScroll={onScroll} scrollEventThrottle={16} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} refreshControl={refreshControl}
      contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + BAR }}>
      <View style={[styles.blue, { paddingBottom: LIP + (float ? overlap + 18 : 18) }]}>
        <Sheen />
        {hero}
      </View>
      <View style={{ flexGrow: 1, marginTop: -(LIP + (float ? overlap : 0)), paddingBottom: footer ? 20 : insets.bottom + (back ? 28 : DOCK + 20) }}>
        <View style={[styles.body, { top: float ? overlap : 0 }]} />
        <OnWhite value={false}>{float ? <View style={styles.float}>{float}</View> : null}</OnWhite>
        <OnWhite value={true}>{children}</OnWhite>
      </View>
    </Animated.ScrollView>
    {footer || error ? <View style={[styles.footer, { backgroundColor: colors.white, paddingBottom: typing ? 10 : insets.bottom + 12 }]}><Notice message={error} />{footer}</View> : null}
    <KeyboardRoom off={covered} />
    <View style={[styles.bar, { paddingTop: insets.top }]}>
      {header ?? <View style={[styles.header, { height: BAR }, !back && { paddingLeft: gutter }]}>
        {back ? <IconButton name="arrow-back" label="Go back" color={colors.white} onPress={() => (router.canGoBack() ? router.back() : router.replace("/home"))} /> : null}
        {mark ? <View style={{ marginRight: 7 }}>{mark}</View> : null}
        <View style={{ flex: 1, minWidth: 0 }}>
          <T v="title" color={colors.white} numberOfLines={1} accessibilityRole="header">{title}</T>
          {subtitle || scrolled ? <View>
            <Animated.View style={early}><T v="meta" color={onBlue.quiet} numberOfLines={1}>{subtitle ?? " "}</T></Animated.View>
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

export const onBlue = { quiet: "rgba(255,255,255,0.76)", soft: "rgba(255,255,255,0.9)", track: "rgba(255,255,255,0.2)" } as const;

/** The figure a page is about, set on the blue. */
export const HeroFigure = ({ label, value, large, children }: { label: string; value: string; large?: boolean; children?: React.ReactNode }) => <View>
  <T v="label" color={onBlue.quiet}>{label}</T>
  <T v="display" num color={colors.white} numberOfLines={1} fit={large ? undefined : 22} style={[{ marginTop: 1 }, large && { fontFamily: font.extrabold, fontSize: value.length > 16 ? 24 : 32, lineHeight: 40, letterSpacing: -1 }]}>{value}</T>
  {children}
</View>;

/** Small labelled amounts in a line under the main figure. */
export const HeroLine = ({ items }: { items: [label: string, value: string][] }) => <View style={{ flexDirection: "row", gap: 12, marginTop: 12 }}>{items.map(([label, value]) =>
  <View key={label} style={{ flex: 1, minWidth: 0 }}><T v="tag" color={onBlue.quiet}>{label}</T><T v="row" num bold color={colors.white} numberOfLines={1} fit={16}>{value}</T></View>)}</View>;

/** Starts at the exact colour of the bar above it, so the two read as one surface. */
function Sheen() {
  const id = "sheen" + useId().replace(/[^a-z0-9]/gi, "");
  return <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width="100%" height="100%">
    <Defs>
      <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={colors.hero} /><Stop offset="1" stopColor="#0D59DE" /></LinearGradient>
    </Defs>
    <Rect width="100%" height="100%" fill={`url(#${id})`} />
  </Svg>;
}

/** The four shortcuts under a balance. */
export const QuickActions = ({ items }: { items: [string, IconName, () => void][] }) => <View style={{ flexDirection: "row", paddingVertical: 10 }}>{items.map(([label, icon, go]) =>
  <Press key={label} onPress={go} style={{ flex: 1, alignItems: "center", gap: 5 }}><IconTile name={icon} size={34} /><T v="tag" color={colors.body}>{label}</T></Press>)}</View>;

const styles = StyleSheet.create({
  page: { flex: 1, width: "100%", maxWidth: 520, alignSelf: "center", backgroundColor: colors.canvas },
  header: { height: 48, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8 },
  footer: { gap: 8, paddingHorizontal: gutter, paddingTop: 8, backgroundColor: colors.canvas },
  behind: { position: "absolute", top: 0, left: 0, right: 0, height: 360, backgroundColor: colors.hero },
  blue: { paddingHorizontal: gutter + 2, paddingTop: 6, backgroundColor: colors.hero, overflow: "hidden" },
  body: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  float: { marginHorizontal: gutter, borderRadius: 18, backgroundColor: colors.white, ...floatShadow },
  bar: { position: "absolute", top: 0, left: 0, right: 0, backgroundColor: colors.hero },
});
