import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppStore } from "../../lib/AppStore";
import { kes } from "../../lib/finance";
import { colors, gutter, radius } from "../../lib/theme";
import { IconButton, Notice, T } from "./kit";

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

export function TabPage({ title, subtitle, header, right, children }: { title?: string; subtitle?: string; header?: React.ReactNode; right?: React.ReactNode; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const { sync, ledger } = useAppStore();
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => { setRefreshing(true); await sync().catch(() => {}); setRefreshing(false); };
  return <View style={[styles.page, { paddingTop: insets.top }]}>
    {header ?? <View style={[styles.header, { paddingLeft: gutter, minHeight: 60 }]}>
      <View style={{ flex: 1 }}><T v="title" accessibilityRole="header">{title}</T>{subtitle ? <T v="meta">{subtitle}</T> : null}</View>{right}
    </View>}
    <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 32 }}
      refreshControl={ledger.profile.smsEnabled ? <RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} colors={[colors.primary]} tintColor={colors.primary} /> : undefined}>{children}</ScrollView>
  </View>;
}

/** The blue card that carries the main figure of a page. */
export function Hero({ children }: { children: React.ReactNode }) {
  return <View style={styles.hero}>
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
      <Defs><LinearGradient id="hero" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#0A47C2" /><Stop offset="0.55" stopColor="#0F62F2" /><Stop offset="1" stopColor="#3B86FF" /></LinearGradient></Defs>
      <Rect width="100%" height="100%" fill="url(#hero)" />
      <Circle cx="96%" cy="4%" r="86" fill="#FFFFFF" fillOpacity={0.06} /><Circle cx="82%" cy="-6%" r="120" fill="#FFFFFF" fillOpacity={0.05} />
    </Svg>
    {children}
  </View>;
}

const styles = StyleSheet.create({
  page: { flex: 1, width: "100%", maxWidth: 520, alignSelf: "center", backgroundColor: colors.canvas },
  header: { minHeight: 54, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10 },
  footer: { gap: 10, paddingHorizontal: gutter, paddingTop: 12, backgroundColor: colors.white, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.lineStrong },
  hero: { borderRadius: radius.xl, overflow: "hidden", padding: 18, backgroundColor: "#0F62F2" },
});
