import React, { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ACCOUNT_TYPE_ORDER, ACCOUNT_TYPES } from "../lib/finance";
import { useAppStore } from "../lib/AppStore";
import { inputFromMinor, minorFromText } from "../lib/ledger";
import { requireThat, type AccountInput } from "../lib/ledger-schema";
import { AmountReview } from "../components/finance/ledger-forms";
import { Button, Card, Feedback, Heading, Input, Row, Screen, Select, Toggle, useSave } from "../components/finance/workspace";
import { Text } from "../components/Text";

export default function AccountForm() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { ledger, date, dispatch } = useAppStore();
  const existing = ledger.accounts.find((account) => account.id === id);
  const [draft, setDraft] = useState<AccountInput>(existing ?? { name: "", provider: "", type: "mobile-money", label: "", note: "", includeInTotal: true });
  const [balance, setBalance] = useState(inputFromMinor(0));
  const [opening, setOpening] = useState(date);
  const save = useSave();
  const meta = ACCOUNT_TYPES[draft.type];
  const patch = (updates: Partial<AccountInput>) => setDraft((prior) => ({ ...prior, ...updates }));
  return <Screen title={existing ? "Edit account" : "Add account"} subtitle="Choose where your money is held">
    <View className="gap-2 rounded-[21px] border border-[#DCE7F8] bg-ice p-4">
      <Heading>{draft.name.trim() || "New account"}</Heading>
      <Text className="text-sm text-muted">{meta.label}{draft.provider ? " · " + draft.provider : ""}</Text>
      {!existing ? <AmountReview label="Opening balance" amount={minorFromText(balance) ?? 0} /> : null}
    </View>
    <Card padded>
      <Select label="Account type" value={draft.type} onChange={(type) => patch({ type: type as AccountInput["type"], provider: "" })}
        options={ACCOUNT_TYPE_ORDER.map((value) => ({ value, label: ACCOUNT_TYPES[value].label, icon: ACCOUNT_TYPES[value].icon }))} />
      <Input label="Account name" value={draft.name} onChange={(name) => patch({ name })} placeholder="e.g. Salary account" icon="wallet-outline" />
      {meta.providers.length ? <Select label="Suggested providers" value={draft.provider} onChange={(provider) => patch({ provider })} placeholder="Choose or enter a provider"
        options={meta.providers.map((value) => ({ value, label: value }))} /> : null}
      <Input label="Provider (optional)" value={draft.provider} onChange={(provider) => patch({ provider })} icon="business-outline" />
      <Select label="Account label" value={draft.label} onChange={(label) => patch({ label })}
        options={[{ value: "", label: "No label" }, ...[...new Set([...ledger.labels, ...(draft.label ? [draft.label] : [])])].map((value) => ({ value, label: value }))]} />
      <Input label="Notes or savings purpose" value={draft.note} onChange={(note) => patch({ note })} maxLength={500} />
    </Card>
    {!existing ? <Card padded>
      <Input label="Opening balance" value={balance} onChange={setBalance} mode="amount" icon="cash-outline" />
      <Input label="Opening date" value={opening} onChange={setOpening} mode="date" icon="calendar-outline" />
    </Card> : null}
    <Card><Row icon="pie-chart-outline" title="Include in tracked funds" detail="Count this balance in portfolio totals." last
      trailing={<Toggle label="Include in tracked funds" value={draft.includeInTotal} onChange={(includeInTotal) => patch({ includeInTotal })} />} /></Card>
    <Feedback message={save.error} />
    <Button label={save.busy ? "Saving…" : existing ? "Save changes" : "Create account"} icon="checkmark" disabled={save.busy} onPress={() => void save.run(async () => {
      requireThat(!id || existing, "This account no longer exists.");
      requireThat(draft.name.trim(), "Enter an account name.");
      const parsed = minorFromText(balance);
      requireThat(parsed !== null, "Enter a valid opening balance.");
      const created = await dispatch({ type: "save-account", accountId: existing?.id, input: draft, balance: parsed, date: opening });
      if (existing && router.canGoBack()) router.back();
      else router.replace({ pathname: "/account", params: { id: existing?.id ?? created } });
    })} />
  </Screen>;
}
