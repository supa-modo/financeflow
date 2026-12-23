import React, { useCallback, useEffect, useRef, useState } from "react";
import { Keyboard, Modal, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppStore } from "../../lib/AppStore";
import { addDays, addMonths, displayDate, monthStart, dateValue } from "../../lib/calendar";
import { failure } from "../../lib/haptics";
import { colors, radius } from "../../lib/theme";
import { onToast, type Toast } from "../../lib/toast";
import { Button, Field, Icon, Picker, Press, T, type IconName } from "./kit";

/** How far a sheet must rise to clear the keyboard, whether or not Android already shrank the window for it. */
function useKeyboardLift(active: boolean, bottomInset: number) {
  const [keyboard, setKeyboard] = useState(0);
  const [height, setHeight] = useState(0);
  const tallest = useRef(0);
  useEffect(() => {
    if (!active || Platform.OS === "web") return;
    const show = Keyboard.addListener("keyboardDidShow", (event) => setKeyboard(event.endCoordinates.height));
    const hide = Keyboard.addListener("keyboardDidHide", () => setKeyboard(0));
    return () => { show.remove(); hide.remove(); setKeyboard(0); };
  }, [active]);
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.height;
    tallest.current = Math.max(tallest.current, next);
    setHeight(next);
  }, []);
  const reach = keyboard + (Platform.OS === "android" ? bottomInset : 0);
  return { typing: keyboard > 0, height, onLayout, lift: keyboard ? Math.max(0, Math.round(reach - Math.max(0, tallest.current - height))) : 0 };
}

export function Sheet({ open, title, onClose, children, scroll }: { open: boolean; title: string; onClose: () => void; children: React.ReactNode; scroll?: boolean }) {
  const { status } = useAppStore();
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const reduced = useReducedMotion();
  // Sheets are separate windows above the lock screen, so they hide while the app is locked.
  const visible = open && status !== "locked";
  const [mounted, setMounted] = useState(visible);
  const { typing, height, lift, onLayout } = useKeyboardLift(visible, Math.min(insets.bottom, 48));
  const shown = useSharedValue(0);
  const drag = useSharedValue(0);
  if (visible && !mounted) setMounted(true);
  useEffect(() => {
    const duration = reduced ? 0 : visible ? 260 : 180;
    if (visible) drag.value = 0; else Keyboard.dismiss();
    shown.value = withTiming(visible ? 1 : 0, { duration, easing: Easing.out(Easing.cubic) }, (finished) => { if (finished && !visible) runOnJS(setMounted)(false); });
  }, [visible, reduced, shown, drag]);
  const pan = Gesture.Pan().activeOffsetY(8).onUpdate((event) => { drag.value = Math.max(0, event.translationY); })
    .onEnd((event) => { if (event.translationY > 90 || event.velocityY > 900) runOnJS(onClose)(); else drag.value = withTiming(0, { duration: 160 }); });
  const backdrop = useAnimatedStyle(() => ({ opacity: shown.value }));
  const panel = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - shown.value) * screen.height * 0.7 + drag.value }] }));
  if (!mounted) return null;
  const max = typing && height ? Math.max(220, height - lift - insets.top - 12) : screen.height * 0.86;
  return <Modal transparent visible animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
    <GestureHandlerRootView style={{ flex: 1 }}>
      <View style={{ flex: 1, justifyContent: "flex-end", paddingBottom: lift }} onLayout={onLayout}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.backdrop }, backdrop]}><Pressable accessibilityLabel="Close" style={{ flex: 1 }} onPress={onClose} /></Animated.View>
        <Animated.View accessibilityViewIsModal role="dialog" aria-label={title} style={[styles.sheet, { maxHeight: max, paddingBottom: typing ? 14 : Math.max(16, insets.bottom + 10) }, panel]}>
          <GestureDetector gesture={pan}><View style={styles.head} collapsable={false}>
            <View style={styles.grabber} />
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <T v="heading" accessibilityRole="header" style={{ flex: 1, fontSize: 17 }}>{title}</T>
              <Press accessibilityLabel="Close" hitSlop={10} onPress={onClose} style={styles.close}><Icon name="close" size={18} color={colors.muted} /></Press>
            </View>
          </View></GestureDetector>
          {scroll ? <ScrollView style={{ flexShrink: 1 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{children}</ScrollView>
            : <View style={{ gap: 14, flexShrink: 1 }}>{children}</View>}
        </Animated.View>
      </View>
    </GestureHandlerRootView>
  </Modal>;
}

export type Option<K> = { key: K; label: string; detail?: string; left?: React.ReactNode; icon?: IconName; danger?: boolean };

export function OptionSheet<K extends string>({ open, title, options, value, onPick, onClose, search, footer }: {
  open: boolean; title: string; options: Option<K>[]; value?: K | null; onPick: (key: K) => void; onClose: () => void; search?: boolean; footer?: React.ReactNode;
}) {
  const [query, setQuery] = useState("");
  const found = query ? options.filter(({ label, detail }) => (label + " " + (detail ?? "")).toLowerCase().includes(query.trim().toLowerCase())) : options;
  useEffect(() => { if (open) setQuery(""); }, [open]);
  return <Sheet open={open} title={title} onClose={onClose}>
    {search ? <Field icon="search" placeholder="Search" value={query} onChangeText={setQuery} autoCorrect={false} /> : null}
    <ScrollView style={{ flexShrink: 1, marginHorizontal: -8 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      {found.map((option) => {
        const on = option.key === value;
        return <Pressable key={option.key} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { onClose(); onPick(option.key); }}
          style={({ pressed }) => [styles.option, (pressed || on) && { backgroundColor: on ? colors.primarySoft : colors.fill }]}>
          {option.left ?? (option.icon ? <Icon name={option.icon} size={20} color={option.danger ? colors.danger : colors.muted} /> : null)}
          <View style={{ flex: 1, minWidth: 0 }}>
            <T v="row" numberOfLines={1} color={option.danger ? colors.danger : undefined}>{option.label}</T>
            {option.detail ? <T v="meta" numberOfLines={2}>{option.detail}</T> : null}
          </View>
          {on ? <Icon name="checkmark" size={18} color={colors.primary} /> : null}
        </Pressable>;
      })}
      {found.length ? null : <T center style={{ paddingVertical: 20 }}>Nothing matches “{query}”.</T>}
    </ScrollView>
    {footer}
  </Sheet>;
}

export function Confirm({ open, title, message, action, danger, onConfirm, onClose }: { open: boolean; title: string; message: string; action: string; danger?: boolean; onConfirm: () => Promise<unknown> | void; onClose: () => void }) {
  const save = useSave();
  return <Sheet open={open} title={title} onClose={() => { if (!save.busy) { save.clear(); onClose(); } }}>
    <T>{message}</T>
    {save.error ? <T v="label" color={colors.danger}>{save.error}</T> : null}
    <View style={{ gap: 8 }}>
      <Button label={action} kind={danger ? "danger" : "primary"} busy={save.busy} onPress={() => void save.run(async () => { await onConfirm(); onClose(); })} />
      <Button kind="plain" label="Cancel" disabled={save.busy} onPress={onClose} />
    </View>
  </Sheet>;
}

/** Runs one save at a time and keeps its error for the form to show. */
export function useSave() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const running = useRef(false);
  const run = useCallback(async (work: () => Promise<unknown>) => {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    setError("");
    try { await work(); return true; } catch (reason) {
      failure();
      setError(messageOf(reason));
      return false;
    } finally { running.current = false; setBusy(false); }
  }, []);
  const clear = useCallback(() => setError(""), []);
  return { busy, error, run, clear, setError };
}

function messageOf(reason: unknown) {
  if (reason && typeof reason === "object" && "issues" in reason && Array.isArray(reason.issues)) {
    const issue = reason.issues[0] as { message?: string; path?: unknown[] } | undefined;
    if (issue?.message && !/^(Too|Invalid|Expected)/.test(issue.message)) return issue.message;
    return "Check the " + String(issue?.path?.[0] ?? "details") + " and try again.";
  }
  return reason instanceof Error ? reason.message : "Something went wrong. Try again.";
}

const WEEK = ["M", "T", "W", "T", "F", "S", "S"];
export function DateField({ label, value, onChange, max, min, optional, placeholder = "Choose a date" }: { label: string; value: string | null; onChange: (day: string) => void; max?: string; min?: string; optional?: boolean; placeholder?: string }) {
  const { date } = useAppStore();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(monthStart(value ?? date));
  const lead = (dateValue(month).getUTCDay() + 6) % 7;
  const count = dateValue(addDays(addMonths(month, 1), -1)).getUTCDate();
  const cells = [...Array.from({ length: lead }, () => null), ...Array.from({ length: count }, (_, index) => addDays(month, index))];
  const pick = (day: string) => { onChange(day); setOpen(false); };
  return <>
    <Picker label={label} optional={optional} icon="calendar-outline" placeholder={placeholder} value={value ? (value === date ? "Today, " : value === addDays(date, -1) ? "Yesterday, " : "") + displayDate(value) : undefined}
      onPress={() => { setMonth(monthStart(value ?? date)); setOpen(true); }} />
    <Sheet open={open} title={label} onClose={() => setOpen(false)}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Press accessibilityLabel="Previous month" style={styles.arrow} onPress={() => setMonth(addMonths(month, -1))}><Icon name="chevron-back" size={18} /></Press>
        <T v="row" center bold style={{ flex: 1 }}>{displayDate(month, { month: "long", year: "numeric" })}</T>
        <Press accessibilityLabel="Next month" style={styles.arrow} disabled={Boolean(max && addMonths(month, 1) > max)} onPress={() => setMonth(addMonths(month, 1))}><Icon name="chevron-forward" size={18} /></Press>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {WEEK.map((name, index) => <View key={index} style={styles.cell}><T v="tag" color={colors.faint}>{name}</T></View>)}
        {cells.map((day, index) => {
          if (!day) return <View key={index} style={styles.cell} />;
          const off = Boolean((max && day > max) || (min && day < min));
          const on = day === value;
          return <View key={index} style={styles.cell}><Pressable accessibilityRole="button" accessibilityLabel={displayDate(day)} accessibilityState={{ selected: on, disabled: off }} disabled={off} onPress={() => pick(day)}
            style={({ pressed }) => [styles.day, on && { backgroundColor: colors.primary }, pressed && !on && { backgroundColor: colors.fill }]}>
            <T v="row" num color={on ? colors.white : off ? colors.lineStrong : day === date ? colors.primary : colors.ink}>{Number(day.slice(8))}</T>
          </Pressable></View>;
        })}
      </View>
    </Sheet>
  </>;
}

export function ToastHost() {
  const insets = useSafeAreaInsets();
  const [current, setCurrent] = useState<Toast | null>(null);
  const shown = useSharedValue(0);
  useEffect(() => onToast((next) => setCurrent(next)), []);
  useEffect(() => {
    if (!current) return;
    shown.value = withTiming(1, { duration: 200 });
    const timer = setTimeout(() => {
      shown.value = withTiming(0, { duration: 180 }, (finished) => { if (finished) runOnJS(setCurrent)(null); });
    }, current.action ? 5000 : 2800);
    return () => clearTimeout(timer);
  }, [current, shown]);
  const style = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ translateY: (1 - shown.value) * 16 }] }));
  if (!current) return null;
  return <Animated.View pointerEvents="box-none" style={[{ position: "absolute", left: 16, right: 16, bottom: insets.bottom + 78, alignItems: "center" }, style]}>
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.toast}>
      <T v="label" color={colors.white} style={{ flexShrink: 1 }}>{current.message}</T>
      {current.action ? <Press hitSlop={12} onPress={() => { current.action!.run(); setCurrent(null); }}><T v="label" bold color="#8FBBFF">{current.action.label}</T></Press> : null}
    </View>
  </Animated.View>;
}

const styles = StyleSheet.create({
  sheet: { width: "100%", maxWidth: 520, alignSelf: "center", backgroundColor: colors.white, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, paddingHorizontal: 18 },
  head: { paddingTop: 8, paddingBottom: 12 },
  grabber: { alignSelf: "center", width: 38, height: 4, borderRadius: 2, backgroundColor: colors.lineStrong, marginBottom: 10 },
  close: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.fill, alignItems: "center", justifyContent: "center" },
  option: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52, paddingHorizontal: 10, paddingVertical: 8, borderRadius: radius.md },
  arrow: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: colors.fill },
  cell: { width: "14.2857%", height: 42, alignItems: "center", justifyContent: "center" },
  day: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  toast: { maxWidth: 480, flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 14, backgroundColor: colors.ink, boxShadow: "0 8px 24px rgba(10,20,48,0.25)" },
});
