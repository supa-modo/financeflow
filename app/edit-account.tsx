import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { ProviderMark, providerColor } from "../components/marks";
import { AmountField, Button, Card, Field, Icon, IconTile, Press, Section, T, ToggleRow } from "../components/ui/kit";
import { DetailPage, useMoney } from "../components/ui/screen";
import { DateField, OptionSheet, useSave } from "../components/ui/sheet";
import { useAppStore } from "../lib/AppStore";
import { ACCOUNT_TYPES, ACCOUNT_TYPE_ORDER, type AccountType } from "../lib/finance";
import { minorFromText } from "../lib/ledger";
import { requireThat } from "../lib/ledger-schema";
import { pickImage } from "../lib/pick-image";
import { colors, font, gutter, radius } from "../lib/theme";
import { toast } from "../lib/toast";
import { accountViews } from "../lib/view";

/** The same colour, darker, for the far corner of the card. */
const deeper = (hex: string) => "#" + [1, 3, 5].map((at) => Math.round(parseInt(hex.slice(at, at + 2), 16) * 0.58).toString(16).padStart(2, "0")).join("");
const shortName = (name: string) => name.replace(/ (Money Market Fund|Bank Kenya|National SACCO)$/, "").replace("Co-operative", "Co-op");

export default function EditAccount() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { ledger, images, date, dispatch, setImage } = useAppStore();
  const { money } = useMoney();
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
  const shown = (providers.indexOf(provider) > 6 ? [provider, ...providers.filter((key) => key !== provider)] : providers).slice(0, 7);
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

  const held = account ? accountViews(ledger, date).find((item) => item.id === account.id)?.balance ?? 0 : minorFromText(balance || "0") ?? 0;
  const tint = providerColor(provider || name, type);

  return <DetailPage title={account ? "Edit account" : "Add an account"} subtitle={account ? "Changes show everywhere at once" : "Your card fills in as you go"} overlap={84}
    float={<View style={styles.card}>
      <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs><LinearGradient id={"card" + tint.slice(1)} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={tint} /><Stop offset="1" stopColor={deeper(tint)} /></LinearGradient></Defs>
        <Rect width="100%" height="100%" fill={`url(#card${tint.slice(1)})`} />
        {[70, 112, 154].map((r) => <Circle key={r} cx="100%" cy="0" r={r} fill="none" stroke="#FFFFFF" strokeOpacity={0.12} strokeWidth={1} />)}
      </Svg>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Press accessibilityLabel="Choose a logo" onPress={() => void choose()} style={styles.logo}><ProviderMark provider={provider || name} type={type} size={38} uri={logo ?? undefined} /></Press>
        <View style={{ flex: 1, minWidth: 0 }}><T v="heading" color={colors.white} numberOfLines={1}>{provider || ACCOUNT_TYPES[type].label}</T><T v="meta" color="rgba(255,255,255,0.8)" numberOfLines={1}>{ACCOUNT_TYPES[type].label}</T></View>
        <Press accessibilityLabel={logo ? "Change logo" : "Upload a logo"} onPress={() => void choose()} hitSlop={10} style={styles.upload}><Icon name="camera-outline" size={12} color={colors.white} /><T v="tag" color={colors.white}>{picture.busy ? "Opening" : logo ? "Change logo" : "Add logo"}</T></Press>
      </View>
      <View style={{ flex: 1 }} />
      <T v="title" color={colors.white} numberOfLines={1}>{name.trim() || provider || "New account"}</T>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 10, marginTop: 1 }}>
        <T v="meta" color="rgba(255,255,255,0.8)" numberOfLines={1} style={{ flex: 1, marginBottom: 3 }}>{label.trim() || (account ? "Balance now" : "Opening balance")}</T>
        <T v="title" num color={colors.white} numberOfLines={1} style={{ fontFamily: font.bold, fontSize: 20, lineHeight: 25 }}>{money(held)}</T>
      </View>
    </View>}
    error={save.error || picture.error} footer={<Button label={account ? "Save changes" : "Add account"} busy={save.busy} onPress={() => void submit()} />}>
    {logo ? <Button small kind="plain" label="Remove logo" style={{ alignSelf: "flex-end", marginTop: 6, marginRight: gutter }} onPress={() => setLogo(null)} /> : null}

    <Section title="What kind of account?" style={{ marginTop: logo ? 6 : 20 }}>
      <View style={styles.grid}>{ACCOUNT_TYPE_ORDER.map((key) => { const on = type === key; const { label: kind, icon, color, tint: pale } = ACCOUNT_TYPES[key]; return <Press key={key} accessibilityLabel={kind} accessibilityState={{ selected: on }} style={styles.quarter}
        onPress={() => { setType(key); if (!ACCOUNT_TYPES[key].providers.includes(provider)) setProvider(""); }}>
        <View style={[styles.type, on && { backgroundColor: color + "14", borderColor: color }]}>
          <IconTile name={icon} color={on ? colors.white : color} tint={on ? color : pale} size={30} />
          <T v="tag" center numberOfLines={1} color={on ? colors.ink : colors.body} style={on && { fontFamily: font.semibold }}>{kind}</T>
        </View>
      </Press>; })}</View>
    </Section>

    {providers.length ? <Section title="Who holds it?">
      <View style={styles.grid}>
        {shown.map((key) => { const on = key === provider; return <Press key={key} accessibilityLabel={key} accessibilityState={{ selected: on }} onPress={() => pick(on ? "" : key)} style={[styles.quarter, styles.provider]}>
          <View style={[styles.ring, on && { borderColor: colors.primary }]}><ProviderMark provider={key} type={type} size={40} />{on ? <View style={styles.tick}><Icon name="checkmark" size={10} color={colors.white} /></View> : null}</View>
          <T v="tag" center numberOfLines={2} color={on ? colors.primaryDark : colors.body}>{shortName(key)}</T>
        </Press>; })}
        <Press accessibilityLabel="See all providers" onPress={() => setChoosing(true)} style={[styles.quarter, styles.provider]}>
          <View style={styles.ring}><IconTile square name="search" size={40} /></View><T v="tag" center color={colors.primary}>{providers.length > shown.length ? "More" : "Search"}</T>
        </Press>
      </View>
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
  </DetailPage>;
}

const styles = StyleSheet.create({
  card: { height: 140, padding: 14, borderRadius: 18, overflow: "hidden" },
  logo: { padding: 2, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.95)" },
  upload: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 9, height: 24, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.18)" },
  grid: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -3, rowGap: 6 },
  quarter: { width: "25%", paddingHorizontal: 3 },
  type: { alignItems: "center", gap: 6, paddingVertical: 10, paddingHorizontal: 2, borderRadius: radius.md, borderWidth: 1, borderColor: "transparent", backgroundColor: colors.tonal },
  provider: { alignItems: "center", gap: 4, paddingTop: 2, paddingBottom: 4 },
  ring: { padding: 2, borderRadius: 16, borderWidth: 1.5, borderColor: "transparent" },
  tick: { position: "absolute", right: -4, top: -4, width: 16, height: 16, borderRadius: 8, borderWidth: 1.5, borderColor: colors.white, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary },
});
