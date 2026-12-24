import React, { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ProviderMark } from "../components/marks";
import { AmountField, Button, Card, Chip, Field, Picker, Press, Section, T, Toggle } from "../components/ui/kit";
import { Page } from "../components/ui/screen";
import { DateField, OptionSheet, useSave } from "../components/ui/sheet";
import { useAppStore } from "../lib/AppStore";
import { ACCOUNT_TYPES, ACCOUNT_TYPE_ORDER, type AccountType } from "../lib/finance";
import { success } from "../lib/haptics";
import { minorFromText } from "../lib/ledger";
import { requireThat } from "../lib/ledger-schema";
import { pickImage } from "../lib/pick-image";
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
    success();
    router.back();
    toast(account ? "Account saved" : "Account added");
  });
  const choose = () => picture.run(async () => { const uri = await pickImage("logo"); if (uri) setLogo(uri); });

  return <Page title={account ? "Edit account" : "Add an account"} error={save.error || picture.error} footer={<Button label={account ? "Save changes" : "Add account"} busy={save.busy} onPress={() => void submit()} />}>
    <Section style={{ marginTop: 6, gap: 18 }}>
      <View style={{ alignItems: "center", gap: 10 }}>
        <Press accessibilityLabel="Choose a logo" onPress={() => void choose()}><ProviderMark provider={provider || name} type={type} size={76} uri={logo ?? undefined} /></Press>
        <View style={{ flexDirection: "row", gap: 6 }}>
          <Button small kind="soft" icon="image-outline" label={logo ? "Change logo" : "Upload a logo"} busy={picture.busy} onPress={() => void choose()} />
          {logo ? <Button small kind="plain" label="Remove" onPress={() => setLogo(null)} /> : null}
        </View>
      </View>
      <View><T v="label" style={{ marginBottom: 8 }}>What kind of account is it?</T>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{ACCOUNT_TYPE_ORDER.map((key) => <Chip key={key} label={ACCOUNT_TYPES[key].label} on={type === key} onPress={() => { setType(key); if (!ACCOUNT_TYPES[key].providers.includes(provider)) setProvider(""); }} />)}</View>
      </View>
      {providers.length ? <Picker label="Bank or provider" optional value={provider || undefined} placeholder="Choose, or leave empty" left={provider ? <ProviderMark provider={provider} type={type} size={26} /> : undefined} onPress={() => setChoosing(true)} /> : null}
      <Field label="Name" value={name} onChangeText={setName} maxLength={100} placeholder={provider || (type === "cash" ? "Wallet" : "For example, Salary account")} hint="How you want to see it in the app" />
      {account ? null : <>
        <AmountField label="Balance" value={balance} onChange={setBalance} hint="How much it holds on the date below" />
        <DateField label="As of" value={opened} onChange={setOpened} max={date} />
      </>}
      <Field label="Account number or label" optional value={label} onChangeText={setLabel} maxLength={100} placeholder="For example, ending 314" />
      <Field label="Note" optional value={note} onChangeText={setNote} multiline maxLength={500} />
      <Card padded><View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ flex: 1 }}><T v="row">Count in my total balance</T><T v="meta">Turn off for money that is not yours to spend, such as a group’s funds.</T></View>
        <Toggle label="Count in my total balance" value={included} onChange={setIncluded} />
      </View></Card>
    </Section>
    <OptionSheet search open={choosing} title="Bank or provider" value={provider} onClose={() => setChoosing(false)} onPick={(key) => { setProvider(key === "-" ? "" : key); if (key !== "-" && (!name || providers.includes(name))) setName(key); }}
      options={[...providers.map((key) => ({ key, label: key, left: <ProviderMark provider={key} type={type} size={34} /> })), { key: "-", label: "Not listed", icon: "remove-circle-outline" as const }]} />
  </Page>;
}
