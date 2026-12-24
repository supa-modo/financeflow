import React, { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ProviderMark } from "../components/marks";
import { AmountField, Button, Card, Field, Icon, IconTile, Press, Section, T, ToggleRow } from "../components/ui/kit";
import { Page } from "../components/ui/screen";
import { DateField, OptionSheet, useSave } from "../components/ui/sheet";
import { useAppStore } from "../lib/AppStore";
import { ACCOUNT_TYPES, ACCOUNT_TYPE_ORDER, type AccountType } from "../lib/finance";
import { minorFromText } from "../lib/ledger";
import { requireThat } from "../lib/ledger-schema";
import { pickImage } from "../lib/pick-image";
import { colors, gutter, radius } from "../lib/theme";
import { toast } from "../lib/toast";

export default function EditAccount() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { ledger, images, date, dispatch, setImage } = useAppStore();
  const router = useRouter();
  const save = useSave();
  const picture = useSave();
  const account = ledger.accounts.find((item) => item.id === id);
  const [type, setType] = useState<AccountType>(account?.type ?? "mobile-money");
  const [name, setName] = useState(account?.name ?? "");
  const [provider, setProvider] = useState(account?.provider ?? "");
  const [label, setLabel] = useState(account?.label ?? "");
  const [note, setNote] = useState(account?.note ?? "");
  const [included, setIncluded] = useState(account?.includeInTotal ?? true);
  const [balance, setBalance] = useState("");
  const [opened, setOpened] = useState(date);
  const [logo, setLogo] = useState<string | null>(images[id ?? ""] ?? null);
  const [choosing, setChoosing] = useState(false);
  const { providers } = ACCOUNT_TYPES[type];

  // A provider chosen from the full list moves to the front, so the choice is always in view.
  const shown = provider && providers.indexOf(provider) > 5 ? [provider, ...providers.filter((key) => key !== provider)] : providers;
  const pick = (key: string) => { setProvider(key); if (key && (!name || providers.includes(name))) setName(key); };
  const submit = () => save.run(async () => {
    const input = { name: name.trim() || provider || ACCOUNT_TYPES[type].label, provider, type, label: label.trim(), note: note.trim(), includeInTotal: included };
    let accountId = id;
    if (account) await dispatch({ type: "save-account", accountId: account.id, input });
    else {
      const amount = minorFromText(balance || "0");
      requireThat(amount !== null, "Enter a valid balance.");
      accountId = await dispatch({ type: "save-account", input, balance: amount, date: opened });
    }
    if (logo !== (images[accountId!] ?? null)) await setImage(accountId!, logo);
    router.back();
    toast(account ? "Account saved" : "Account added");
  });
  const choose = () => picture.run(async () => { const uri = await pickImage("logo"); if (uri) setLogo(uri); });

  return <Page title={account ? "Edit account" : "Add an account"} error={save.error || picture.error} footer={<Button label={account ? "Save changes" : "Add account"} busy={save.busy} onPress={() => void submit()} />}>
    <Section style={{ marginTop: 4 }}>
      <View style={styles.card}>
        <Press accessibilityLabel="Choose a logo" onPress={() => void choose()}><ProviderMark provider={provider || name} type={type} size={44} uri={logo ?? undefined} />
          <View style={styles.edit}><Icon name="camera" size={10} color={colors.primary} /></View></Press>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T v="heading" color={colors.white} numberOfLines={1}>{name.trim() || provider || "New account"}</T>
          <T v="meta" color="rgba(255,255,255,0.78)" numberOfLines={1}>{[ACCOUNT_TYPES[type].label, label.trim()].filter(Boolean).join(" · ")}</T>
        </View>
        <Press accessibilityLabel={logo ? "Change logo" : "Upload a logo"} onPress={() => void choose()} hitSlop={10} style={styles.logo}><T v="tag" color={colors.white}>{picture.busy ? "Opening" : logo ? "Change logo" : "Upload a logo"}</T></Press>
      </View>
      {logo ? <Button small kind="plain" label="Remove logo" style={{ alignSelf: "flex-end", marginTop: 4 }} onPress={() => setLogo(null)} /> : null}
    </Section>

    <Section style={{ marginTop: 18, paddingHorizontal: 0 }}><T v="heading" accessibilityRole="header" style={{ marginBottom: 8, paddingHorizontal: gutter + 2 }}>Type</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingHorizontal: gutter }}>{ACCOUNT_TYPE_ORDER.map((key) => { const on = type === key; return <Press key={key} accessibilityLabel={ACCOUNT_TYPES[key].label} accessibilityState={{ selected: on }}
        onPress={() => { setType(key); if (!ACCOUNT_TYPES[key].providers.includes(provider)) setProvider(""); }} style={[styles.type, on && { borderColor: colors.primary, backgroundColor: colors.primaryTint }]}>
        <IconTile name={ACCOUNT_TYPES[key].icon} color={ACCOUNT_TYPES[key].color} tint={ACCOUNT_TYPES[key].tint} size={30} />
        <T v="tag" center numberOfLines={1} color={on ? colors.primaryDark : colors.body}>{ACCOUNT_TYPES[key].label}</T>
      </Press>; })}</ScrollView>
    </Section>

    {providers.length ? <Section style={{ paddingHorizontal: 0 }}>
      <View style={{ flexDirection: "row", paddingHorizontal: gutter + 2, marginBottom: 6 }}><T v="heading" accessibilityRole="header" style={{ flex: 1 }}>Bank or provider</T><Press hitSlop={14} accessibilityLabel="See all providers" onPress={() => setChoosing(true)}><T v="label" color={colors.primary}>See all</T></Press></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 4, paddingHorizontal: gutter - 4 }}>{shown.map((key) => { const on = key === provider; return <Press key={key} accessibilityLabel={key} accessibilityState={{ selected: on }} onPress={() => pick(on ? "" : key)} style={styles.provider}>
        <View style={[styles.ring, on && { borderColor: colors.primary }]}><ProviderMark provider={key} type={type} size={36} /></View>
        <T v="tag" center numberOfLines={1} color={on ? colors.primaryDark : colors.body}>{key}</T>
      </Press>; })}</ScrollView>
    </Section> : null}

    <Section title="Details"><Card>
      <Field label="Name" value={name} onChangeText={setName} maxLength={100} placeholder={provider || (type === "cash" ? "Wallet" : "For example, Salary account")} />
      {account ? null : <>
        <AmountField label="Balance" value={balance} onChange={setBalance} />
        <DateField label="Balance as of" value={opened} onChange={setOpened} max={date} />
      </>}
      <Field label="Account number or label" optional value={label} onChangeText={setLabel} maxLength={100} placeholder="For example, ending 314" />
      <Field label="Note" optional value={note} onChangeText={setNote} multiline maxLength={500} />
    </Card></Section>
    <Section style={{ marginTop: 12 }}><Card><ToggleRow title="Count in my total balance" detail="Turn off for money that is not yours to spend, such as a group’s funds." value={included} onChange={setIncluded} /></Card></Section>
    <OptionSheet search open={choosing} title="Bank or provider" value={provider} onClose={() => setChoosing(false)} onPick={(key) => pick(key === "-" ? "" : key)}
      options={[...providers.map((key) => ({ key, label: key, left: <ProviderMark provider={key} type={type} size={30} /> })), { key: "-", label: "Not listed", icon: "remove-outline" as const, tone: colors.muted }]} />
  </Page>;
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: 11, padding: 14, borderRadius: radius.lg, backgroundColor: colors.hero },
  edit: { position: "absolute", right: -4, bottom: -4, width: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: colors.white, boxShadow: "0 1px 3px rgba(13,30,76,0.3)" },
  logo: { paddingHorizontal: 10, height: 24, borderRadius: 12, justifyContent: "center", backgroundColor: "rgba(255,255,255,0.16)" },
  type: { width: 90, alignItems: "center", gap: 6, paddingVertical: 10, paddingHorizontal: 4, borderRadius: radius.md, borderWidth: 1, borderColor: "transparent", backgroundColor: colors.white },
  provider: { width: 72, alignItems: "center", gap: 4 },
  ring: { padding: 2, borderRadius: 15, borderWidth: 1.5, borderColor: "transparent" },
});
