import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "../components/Text";
import { AccountTypeBadge } from "../components/finance/AccountTypeBadge";
import { FieldShell, FormInput, SelectField } from "../components/finance/FormField";
import { useAppStore } from "../lib/AppStore";
import {
  ACCOUNT_TYPES,
  ACCOUNT_TYPE_ORDER,
  formatAmountInput,
  formatKES,
  parseAmount,
  type AccountType,
} from "../lib/finance";

const OTHER_PROVIDER = "Other / not listed";
const MAX_BALANCE = 1_000_000_000_000;

type FormErrors = {
  name?: string;
  provider?: string;
  balance?: string;
};

const saveShadow = {
  shadowColor: "#0A66FF",
  shadowOpacity: 0.26,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 7 },
  elevation: 3,
} as const;

function needsProvider(type: AccountType): boolean {
  return type !== "cash";
}

export default function AddAccountScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { addAccount } = useAppStore();

  const [name, setName] = useState("");
  const [type, setType] = useState<AccountType>("mobile-money");
  const [provider, setProvider] = useState("");
  const [customProvider, setCustomProvider] = useState("");
  const [balance, setBalance] = useState("");
  const [note, setNote] = useState("");
  const [includeInTotal, setIncludeInTotal] = useState(true);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, []);

  const meta = ACCOUNT_TYPES[type];
  const providerOptions = [...meta.providers, OTHER_PROVIDER];
  const usesCustomProvider = provider === OTHER_PROVIDER || (type === "other" && meta.providers.length === 0);
  const resolvedProvider = !needsProvider(type)
    ? "Cash"
    : usesCustomProvider
      ? customProvider.trim()
      : provider;
  const parsedBalance = parseAmount(balance);

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace("/home");
  }

  function selectType(next: AccountType) {
    setType(next);
    if (!ACCOUNT_TYPES[next].providers.includes(provider)) {
      setProvider(next === "other" ? OTHER_PROVIDER : "");
    }
    setErrors((current) => ({ ...current, provider: undefined }));
  }

  function selectProvider(next: string) {
    setProvider(next);
    setPickerOpen(false);
    setErrors((current) => ({ ...current, provider: undefined }));
  }

  function validate(): FormErrors {
    const next: FormErrors = {};
    const trimmedName = name.trim();
    if (trimmedName.length === 0) next.name = "Give this account a name";
    else if (trimmedName.length < 2) next.name = "Use at least 2 characters";

    if (needsProvider(type) && type !== "other" && resolvedProvider.length === 0) {
      next.provider = usesCustomProvider
        ? "Enter the institution name"
        : "Select the bank, provider or institution";
    }

    if (balance.trim() === "") next.balance = "Enter the current balance (use 0 if empty)";
    else if (parsedBalance === null) next.balance = "Enter a valid amount, e.g. 12,500";
    else if (parsedBalance > MAX_BALANCE) next.balance = "That amount looks too large";

    return next;
  }

  function handleSave() {
    if (saving) return;
    const nextErrors = validate();
    setErrors(nextErrors);
    if (nextErrors.name || nextErrors.provider || nextErrors.balance || parsedBalance === null) return;

    setSaving(true);
    saveTimer.current = setTimeout(() => {
      addAccount({
        name: name.trim(),
        provider: resolvedProvider || meta.label,
        type,
        balance: parsedBalance,
        includeInTotal,
        note: note.trim() || undefined,
      });
      setSaving(false);
      goBack();
    }, 900);
  }

  return (
    <View className="mx-auto w-full max-w-[430px] flex-1 bg-[#F7F8FB]" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center px-5 pb-3 pt-2">
        <Pressable
          onPress={goBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          className="h-10 w-10 items-center justify-center rounded-xl border border-[#E4E8F0] bg-white active:opacity-80"
        >
          <Ionicons name="arrow-back" size={18} color="#0A1430" />
        </Pressable>
        <View className="flex-1 items-center pr-10">
          <Text className="text-[16px] font-extrabold tracking-[-0.3px] text-ink">Add New Account</Text>
          <Text className="mt-0.5 text-[11px] text-muted">Keep track of all your money in one place</Text>
        </View>
      </View>

      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 6, paddingBottom: 24 }}
        >
          <View className="flex-row items-center rounded-2xl border border-[#E4ECFB] bg-white px-4 py-3">
            <AccountTypeBadge type={type} size={40} />
            <View className="ml-3 flex-1">
              <Text className="text-[13px] font-bold text-ink" numberOfLines={1}>
                {name.trim() || "New account"}
              </Text>
              <Text className="mt-0.5 text-[11px] text-muted" numberOfLines={1}>
                {resolvedProvider || meta.label}
                {includeInTotal ? "" : " · excluded from total"}
              </Text>
            </View>
            <Text className="text-[14px] font-extrabold text-ink">{formatKES(parsedBalance ?? 0)}</Text>
          </View>

          <View className="mt-4 gap-5 rounded-[20px] border border-[#EEF0F4] bg-white p-4">
            <FieldShell
              label="Account name"
              hint="Give your account a name (e.g. Main M-Pesa, KCB Salary)"
              error={errors.name}
            >
              <FormInput
                value={name}
                onChangeText={(value) => {
                  setName(value);
                  if (errors.name) setErrors((current) => ({ ...current, name: undefined }));
                }}
                placeholder="Enter account name"
                icon="create-outline"
                autoCapitalize="words"
                maxLength={40}
                error={errors.name}
              />
            </FieldShell>

            <FieldShell label="Account type" hint="Choose the type of account">
              <View className="flex-row flex-wrap" style={{ marginHorizontal: -4 }}>
                {ACCOUNT_TYPE_ORDER.map((option) => {
                  const optionMeta = ACCOUNT_TYPES[option];
                  const selected = option === type;
                  return (
                    <View key={option} style={{ width: "25%", padding: 4 }}>
                      <Pressable
                        onPress={() => selectType(option)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        accessibilityLabel={optionMeta.label}
                        className={`items-center rounded-2xl border px-1 py-2.5 active:opacity-80 ${
                          selected ? "border-primary bg-[#F3F8FF]" : "border-[#EEF0F4] bg-white"
                        }`}
                      >
                        <AccountTypeBadge type={option} size={32} />
                        <Text
                          className={`mt-1.5 text-center text-[10px] ${
                            selected ? "font-semibold text-primary" : "font-medium text-ink"
                          }`}
                          numberOfLines={1}
                        >
                          {optionMeta.shortLabel ?? optionMeta.label}
                        </Text>
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            </FieldShell>

            {needsProvider(type) ? (
              <FieldShell
                label={type === "other" ? "Institution (optional)" : "Institution / provider"}
                hint="The bank, mobile money provider or institution"
                error={errors.provider}
              >
                {meta.providers.length > 0 ? (
                  <SelectField
                    value={provider}
                    placeholder="Select provider"
                    icon="business-outline"
                    error={usesCustomProvider ? undefined : errors.provider}
                    onPress={() => setPickerOpen(true)}
                  />
                ) : null}
                {usesCustomProvider ? (
                  <View className={meta.providers.length > 0 ? "mt-2" : undefined}>
                    <FormInput
                      value={customProvider}
                      onChangeText={(value) => {
                        setCustomProvider(value);
                        if (errors.provider) setErrors((current) => ({ ...current, provider: undefined }));
                      }}
                      placeholder="Institution name"
                      icon="business-outline"
                      autoCapitalize="words"
                      maxLength={50}
                      error={errors.provider}
                    />
                  </View>
                ) : null}
              </FieldShell>
            ) : null}

            <FieldShell
              label="Current balance"
              hint="What the account shows right now. You can update it anytime."
              error={errors.balance}
            >
              <FormInput
                value={balance}
                onChangeText={(value) => {
                  setBalance(formatAmountInput(value));
                  if (errors.balance) setErrors((current) => ({ ...current, balance: undefined }));
                }}
                placeholder="0"
                prefix="KES"
                icon="cash-outline"
                keyboardType="decimal-pad"
                maxLength={20}
                error={errors.balance}
              />
            </FieldShell>

            <FieldShell label="Note (optional)" hint="A short note for your reference (e.g. Salary account)">
              <FormInput
                value={note}
                onChangeText={setNote}
                placeholder="Enter a note"
                icon="document-text-outline"
                maxLength={120}
              />
            </FieldShell>
          </View>

          <View className="mt-4 flex-row items-center rounded-2xl border border-[#EEF0F4] bg-white px-4 py-3.5">
            <View className="flex-1 pr-3">
              <Text className="text-[13px] font-semibold text-ink">Include in total</Text>
              <Text className="mt-0.5 text-[11px] leading-[15px] text-muted">
                Count this balance in Total Tracked Funds and insights
              </Text>
            </View>
            <Switch
              value={includeInTotal}
              onValueChange={setIncludeInTotal}
              trackColor={{ false: "#D0D5DD", true: "#0A66FF" }}
              thumbColor="#FFFFFF"
              ios_backgroundColor="#D0D5DD"
              accessibilityLabel="Include in total"
            />
          </View>

          <View className="mt-3 flex-row items-start gap-2 px-1">
            <Ionicons name="lock-closed-outline" size={12} color="#98A2B3" />
            <Text className="flex-1 text-[10px] leading-[14px] text-[#98A2B3]">
              FinanceFlow never asks for account numbers or banking passwords. Balances stay private to
              you.
            </Text>
          </View>
        </ScrollView>

        <View
          className="border-t border-[#EEF0F4] bg-white px-5 pt-3"
          style={{ paddingBottom: insets.bottom + 12 }}
        >
          <Pressable
            onPress={handleSave}
            disabled={saving}
            accessibilityRole="button"
            accessibilityState={{ disabled: saving, busy: saving }}
            className="h-12 flex-row items-center justify-center gap-1.5 rounded-xl bg-primary active:opacity-90"
            style={saveShadow}
          >
            {saving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Text className="text-[13px] font-semibold text-white">Save account</Text>
                <Ionicons name="arrow-forward" size={15} color="#FFFFFF" />
              </>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      <Modal
        visible={pickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerOpen(false)}
      >
        <Pressable
          className="flex-1 bg-[#0A1430]/40"
          onPress={() => setPickerOpen(false)}
          accessibilityRole="button"
          accessibilityLabel="Close provider list"
        />
        <View
          className="mx-auto w-full max-w-[430px] rounded-t-[24px] bg-white px-5 pt-3"
          style={{ paddingBottom: insets.bottom + 16 }}
        >
          <View className="mb-3 h-1 w-10 self-center rounded-full bg-[#E4E8F0]" />
          <Text className="text-[15px] font-bold text-ink">Select provider</Text>
          <Text className="mt-0.5 text-[11px] text-muted">{meta.label} providers</Text>
          <ScrollView className="mt-3 max-h-[380px]" showsVerticalScrollIndicator={false}>
            {providerOptions.map((option) => {
              const selected = option === provider;
              return (
                <Pressable
                  key={option}
                  onPress={() => selectProvider(option)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  className={`mb-1.5 flex-row items-center rounded-xl px-3 py-3 active:opacity-80 ${
                    selected ? "bg-[#F3F8FF]" : "bg-white"
                  }`}
                >
                  {option === OTHER_PROVIDER ? (
                    <View className="h-8 w-8 items-center justify-center rounded-full bg-[#F2F4F7]">
                      <Ionicons name="create-outline" size={15} color="#667085" />
                    </View>
                  ) : (
                    <AccountTypeBadge type={type} size={32} />
                  )}
                  <Text
                    className={`ml-3 flex-1 text-[13px] ${selected ? "font-semibold text-primary" : "text-ink"}`}
                  >
                    {option}
                  </Text>
                  {selected ? <Ionicons name="checkmark-circle" size={18} color="#0A66FF" /> : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}
