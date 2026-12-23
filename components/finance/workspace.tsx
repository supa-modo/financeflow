import React, { useRef, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ZodError } from "zod";
import { useRouter, type Href } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "../Text";
import { BottomNav, BOTTOM_NAV_HEIGHT, bottomNavOffset, type NavTab } from "../home/BottomNav";
import { FormInput, FieldShell } from "./FormField";
import { formatAmountInput, formatKES } from "../../lib/finance";
import { useAppStore } from "../../lib/AppStore";
import { movementLabel, type Movement } from "../../lib/ledger";

export type Icon = keyof typeof Ionicons.glyphMap;
export type Option = { value: string; label: string; detail?: string; icon?: Icon };
const tabPaths = { home: "/home", accounts: "/accounts", bills: "/bills", insights: "/insights" } as const;

export function useFinanceNav() {
  const router = useRouter();
  const [quick, setQuick] = useState(false);
  return { quick, setQuick, navigate: (tab: NavTab) => router.navigate(tabPaths[tab]) };
}

const actions: Array<{ icon: Icon; label: string; hint: string; path: Href }> = [
  { icon: "refresh-outline", label: "Update balance", hint: "Check in with a balance you observed", path: "/update-balance" },
  { icon: "swap-horizontal-outline", label: "Record transfer", hint: "Move money between tracked accounts", path: "/transfer" },
  { icon: "add-circle-outline", label: "Record activity", hint: "Log income, spending or an adjustment", path: "/record-activity" },
  { icon: "receipt-outline", label: "Record bill payment", hint: "Choose a bill and the account used", path: "/pay-bill" },
  { icon: "wallet-outline", label: "Add account", hint: "Track another place you keep money", path: "/add-account" },
  { icon: "calendar-outline", label: "Add recurring bill", hint: "Set up a new recurring payment", path: "/edit-bill" },
];

export function QuickActions({ open, close }: { open: boolean; close: () => void }) {
  const router = useRouter();
  return <Sheet open={open} close={close} title="Quick actions">
    <Card>{actions.map((item, index) => <Row key={item.label} icon={item.icon} title={item.label} detail={item.hint} last={index === actions.length - 1} onPress={() => { close(); router.push(item.path); }} />)}</Card>
  </Sheet>;
}

export function Screen({ title, subtitle, tab, action, children }: {
  title: string; subtitle?: string; tab?: NavTab; action?: React.ReactNode; children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const nav = useFinanceNav();
  return <View className="mx-auto w-full max-w-[480px] flex-1 bg-[#F7F8FB]" style={{ paddingTop: insets.top }}>
    <View className="min-h-[58px] flex-row items-center gap-3 border-b border-[#EBEEF4] bg-white px-5 py-2.5">
      {!tab ? <IconButton icon="chevron-back" label="Go back" onPress={() => router.canGoBack() ? router.back() : router.replace("/home")} /> : null}
      <View className="min-w-0 flex-1">
        <Text className="text-[20px] font-bold tracking-[-0.45px] text-ink" accessibilityRole="header">{title}</Text>
        {subtitle ? <Text className="mt-0.5 text-xs text-muted">{subtitle}</Text> : null}
      </View>
      {action}
    </View>
    <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: tab ? bottomNavOffset(insets.bottom) + BOTTOM_NAV_HEIGHT + 24 : insets.bottom + 24 }}>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
    {tab ? <><BottomNav active={tab} onSelect={nav.navigate} onQuickAction={() => nav.setQuick(true)} /><QuickActions open={nav.quick} close={() => nav.setQuick(false)} /></> : null}
  </View>;
}

export function Sheet({ open, close, title, subtitle, children }: { open: boolean; close: () => void; title: string; subtitle?: string; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return <Modal visible={open} transparent animationType="slide" onRequestClose={close}>
    <KeyboardAvoidingView className="flex-1 justify-end" behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Pressable accessibilityLabel="Dismiss" accessibilityRole="button" onPress={close} className="absolute inset-0 bg-[#071532]/50" />
      <View accessibilityViewIsModal className="mx-auto max-h-[91%] w-full max-w-[480px] rounded-t-[30px] bg-white" style={{ paddingBottom: Math.max(insets.bottom, 12) }}>
        <View className="mt-2.5 h-1 w-10 self-center rounded-full bg-[#D7DEE9]" />
        <View className="flex-row items-center gap-3 border-b border-[#EEF1F6] px-5 pb-3 pt-3">
          <View className="flex-1">
            <Text accessibilityRole="header" className="text-[21px] font-bold tracking-[-0.5px] text-ink">{title}</Text>
            {subtitle ? <Text className="mt-0.5 text-xs leading-4 text-muted">{subtitle}</Text> : null}
          </View>
          <IconButton icon="close" label="Close sheet" onPress={close} />
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 14 }}>
          {children}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}

export function IconButton({ icon, label, onPress, disabled = false }: { icon: Icon; label: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    className={`h-11 w-11 items-center justify-center rounded-full bg-[#F0F4FA] active:opacity-60 ${disabled ? "opacity-40" : ""}`}>
    <Ionicons name={icon} size={20} color="#0A66FF" />
  </Pressable>;
}

export function Button({ label, onPress, icon, secondary, disabled }: { label: string; onPress: () => void; icon?: Icon; secondary?: boolean; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    className={`min-h-[48px] flex-row items-center justify-center gap-2 rounded-[15px] px-4 py-2.5 active:opacity-75 ${secondary ? "border border-[#DCE7F8] bg-ice" : "bg-primary"} ${disabled ? "opacity-50" : ""}`}>
    {icon ? <Ionicons name={icon} size={17} color={secondary ? "#0A66FF" : "#FFFFFF"} /> : null}
    <Text className={`text-center text-sm font-semibold ${secondary ? "text-primary" : "text-white"}`}>{label}</Text>
  </Pressable>;
}

export function Card({ children, padded = false }: { children: React.ReactNode; padded?: boolean }) {
  return <View className={`overflow-hidden rounded-[19px] border border-[#E8EDF4] bg-white ${padded ? "gap-3.5 p-4" : ""}`}>{children}</View>;
}

export function Heading({ children }: { children: React.ReactNode }) {
  return <Text accessibilityRole="header" className="text-[16px] font-bold tracking-[-0.25px] text-ink">{children}</Text>;
}

export function Row({ icon, title, detail, value, onPress, last, trailing, danger }: {
  icon: Icon; title: string; detail?: string; value?: string; onPress?: () => void; last?: boolean; trailing?: React.ReactNode; danger?: boolean;
}) {
  const body = <><View className={`h-10 w-10 items-center justify-center rounded-[13px] ${danger ? "bg-[#FEECEB]" : "bg-ice"}`}><Ionicons name={icon} size={18} color={danger ? "#B42318" : "#0A66FF"} /></View>
    <View className="min-w-0 flex-1"><Text className={`text-[14px] font-semibold ${danger ? "text-[#B42318]" : "text-ink"}`}>{title}</Text>
    {detail ? <Text className="mt-0.5 text-xs leading-4 text-muted">{detail}</Text> : null}</View>
    {value ? <Text className="max-w-[40%] text-right text-[13px] font-bold text-ink" style={{ fontVariant: ["tabular-nums"] }}>{value}</Text> : null}
    {trailing ?? (onPress ? <Ionicons name="chevron-forward" size={16} color="#8A94A6" /> : null)}</>;
  const style = `min-h-[65px] flex-row items-center gap-3 px-3.5 py-2.5 ${last ? "" : "border-b border-[#EEF1F6]"}`;
  return onPress ? <Pressable accessibilityRole="button" onPress={onPress} className={style + " active:bg-[#F5F8FF]"}>{body}</Pressable> : <View className={style}>{body}</View>;
}

export function Empty({ icon, title, detail, action, onPress }: { icon: Icon; title: string; detail: string; action?: string; onPress?: () => void }) {
  return <View className="items-center gap-2 rounded-[19px] border border-[#E8EDF4] bg-white p-6">
    <View className="mb-1 h-12 w-12 items-center justify-center rounded-2xl bg-ice"><Ionicons name={icon} size={22} color="#0A66FF" /></View>
    <Text className="text-center text-base font-bold text-ink">{title}</Text>
    <Text className="text-center text-sm leading-5 text-muted">{detail}</Text>
    {action && onPress ? <Button label={action} secondary onPress={onPress} /> : null}
  </View>;
}

export function Segments({ value, options, onChange }: { value: string; options: Option[]; onChange: (value: string) => void }) {
  return <View accessibilityRole="tablist" className="flex-row flex-wrap gap-1 rounded-2xl bg-[#EAF0F9] p-1">
    {options.map((option) => <Pressable key={option.value} accessibilityRole="tab" accessibilityState={{ selected: option.value === value }} onPress={() => onChange(option.value)}
      className={`min-h-[42px] flex-1 items-center justify-center rounded-xl px-2 ${option.value === value ? "bg-white" : ""}`}>
      <Text className={`text-center text-xs font-semibold ${option.value === value ? "text-primary" : "text-muted"}`}>{option.label}</Text>
    </Pressable>)}
  </View>;
}

export function Select({ label, value, options, onChange, placeholder = "Select an option" }: { label: string; value: string; options: Option[]; onChange: (value: string) => void; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);
  return <FieldShell label={label}>
    <Pressable accessibilityRole="button" accessibilityLabel={label + ": " + (selected?.label ?? placeholder)} accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)}
      className={`min-h-[48px] flex-row items-center gap-3 border bg-white px-3.5 ${open ? "rounded-t-[13px] border-primary" : "rounded-[13px] border-[#DCE3ED]"}`}>
      {selected?.icon ? <Ionicons name={selected.icon} size={17} color="#0A66FF" /> : null}
      <Text className={`flex-1 py-2 text-sm ${selected ? "font-medium text-ink" : "text-muted"}`}>{selected?.label ?? placeholder}</Text>
      <Ionicons name={open ? "chevron-up" : "chevron-down"} size={16} color="#667085" />
    </Pressable>
    {open ? <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{ maxHeight: 214 }} className="rounded-b-[13px] border-x border-b border-[#DCE3ED] bg-white">
      {options.length === 0 ? <Text className="p-3 text-sm text-muted">No options available</Text> : options.map((option) => <Pressable key={option.value} accessibilityRole="button" accessibilityState={{ selected: option.value === value }}
        onPress={() => { onChange(option.value); setOpen(false); }} className={`min-h-[44px] flex-row items-center gap-2 px-3.5 py-2 ${option.value === value ? "bg-ice" : "active:bg-[#F5F8FF]"}`}>
        {option.icon ? <Ionicons name={option.icon} size={16} color="#0A66FF" /> : null}
        <View className="flex-1"><Text className="text-sm font-medium text-ink">{option.label}</Text>{option.detail ? <Text className="text-xs text-muted">{option.detail}</Text> : null}</View>
        {option.value === value ? <Ionicons name="checkmark" size={17} color="#0A66FF" /> : null}
      </Pressable>)}
    </ScrollView> : null}
  </FieldShell>;
}

export function Toggle({ value, onChange, label }: { value: boolean; onChange: (value: boolean) => void; label: string }) {
  return <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: value }} onPress={() => onChange(!value)} className="min-h-[44px] min-w-[48px] justify-center">
    <View className={`h-7 w-12 justify-center rounded-full px-[3px] ${value ? "items-end bg-primary" : "items-start bg-[#C9D2E0]"}`}><View className="h-[22px] w-[22px] rounded-full bg-white" /></View>
  </Pressable>;
}

export function Input({ label, value, onChange, placeholder, icon = "create-outline", mode, hint, maxLength }: {
  label: string; value: string; onChange: (value: string) => void; placeholder?: string; icon?: Icon; mode?: "amount" | "date" | "number"; hint?: string; maxLength?: number;
}) {
  return <FieldShell label={label} hint={hint}>
    <FormInput value={value} onChangeText={mode === "amount" ? (text) => onChange(formatAmountInput(text)) : onChange}
      placeholder={placeholder ?? (mode === "amount" ? "0.00" : mode === "date" ? "YYYY-MM-DD" : label)}
      prefix={mode === "amount" ? "KES" : undefined}
      keyboardType={mode === "amount" ? "decimal-pad" : mode === "number" ? "number-pad" : mode === "date" ? "numbers-and-punctuation" : "default"}
      icon={icon} maxLength={maxLength ?? (mode === "amount" ? 19 : mode === "date" ? 10 : 100)} />
  </FieldShell>;
}

export function Feedback({ message, success = false }: { message: string; success?: boolean }) {
  return message ? <Text accessibilityRole="alert" selectable className={`rounded-xl px-3 py-2.5 text-sm leading-5 ${success ? "bg-[#E8F8F0] text-[#067647]" : "bg-[#FFF1EF] text-[#B42318]"}`}>{message}</Text> : null;
}

export function useSave() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const running = useRef(false);
  async function run(action: () => Promise<unknown>) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError("");
    try { await action(); } catch (failure) {
      const message = failure instanceof ZodError ? failure.issues.map((issue) => issue.message).join(" ")
        : failure instanceof Error ? failure.message : "That change could not be saved. Try again.";
      setError(message);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  return { busy, error, run };
}

export function useMoney() {
  const { ledger } = useAppStore();
  return (minor: number, signed = false) => ledger.profile.masked ? "KES ••••••" : formatKES(minor / 100, { signed });
}

export function MovementRow({ item, onPress, accountId, last }: { item: Movement; onPress?: () => void; accountId?: string; last?: boolean }) {
  const money = useMoney();
  const icon: Icon = item.kind === "transfer" ? "swap-horizontal-outline" : item.kind === "bill" ? "receipt-outline" :
    item.kind === "unclassified" ? "help-circle-outline" : item.amount > 0 ? "arrow-down-outline" : "arrow-up-outline";
  const amount = accountId && item.kind === "transfer" && item.accountId === accountId ? -item.amount : item.amount;
  return <Row icon={icon} title={item.title} detail={movementLabel(item)} value={money(amount, item.kind !== "transfer" || Boolean(accountId))} onPress={onPress} last={last} />;
}

export function MonthPicker({ label, back, next, nextDisabled }: { label: string; back: () => void; next: () => void; nextDisabled?: boolean }) {
  return <View className="flex-row items-center justify-between rounded-[17px] border border-[#E8EDF4] bg-white p-1.5">
    <IconButton icon="chevron-back" label="Previous month" onPress={back} /><Heading>{label}</Heading><IconButton icon="chevron-forward" label="Next month" onPress={next} disabled={nextDisabled} />
  </View>;
}
