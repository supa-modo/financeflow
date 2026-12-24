import React, { useState } from "react";
import { Linking, View } from "react-native";
import { useRouter } from "expo-router";
import { isRunningInExpoGo } from "expo";
import { randomUUID } from "expo-crypto";
import { AccountMark, ProviderMark } from "../components/marks";
import { AmountField, Button, Card, Chip, Empty, IconTile, Notice, Picker, Row, Section, T, Toggle } from "../components/ui/kit";
import { Page, useMoney } from "../components/ui/screen";
import { OptionSheet, useSave } from "../components/ui/sheet";
import { useAppStore } from "../lib/AppStore";
import { expectToLeave } from "../lib/away";
import { displayDate, dayOf, timeOf } from "../lib/calendar";
import { success } from "../lib/haptics";
import { minorFromText } from "../lib/ledger";
import { requireThat } from "../lib/ledger-schema";
import { readMessages, requestSmsAccess, smsSupported } from "../lib/sms/device";
import { connectMessages, detectAccounts, type Detected } from "../lib/sms/import";
import type { RawMessage } from "../lib/sms/parse";
import { sourceByKey } from "../lib/sms/sources";
import { toast } from "../lib/toast";
import { activeAccounts } from "../lib/view";

const PERIODS = [[30, "1 month"], [90, "3 months"], [180, "6 months"], [365, "1 year"]] as const;
type Choice = Detected & { on: boolean; accountId: string; balanceText: string };

export default function Messages() {
  const { ledger, date, access, refreshAccess, update, dispatch, sync } = useAppStore();
  const { money } = useMoney();
  const router = useRouter();
  const save = useSave();
  const [days, setDays] = useState<number>(90);
  const [found, setFound] = useState<{ raws: RawMessage[]; since: number; choices: Choice[] } | null>(null);
  const [linking, setLinking] = useState<number | null>(null);
  const { profile } = ledger;
  const accounts = activeAccounts(ledger, date);
  const linked = accounts.filter(({ sms }) => sms);

  const allow = () => save.run(async () => { expectToLeave(); await requestSmsAccess(); await refreshAccess(); });
  const scan = () => save.run(async () => {
    const since = Date.now() - days * 86_400_000;
    const raws = await readMessages(since);
    const fresh = detectAccounts(raws).filter((item) => !linked.some(({ sms }) => sms!.source === item.source && (sms!.hint === item.hint || !item.hint)));
    requireThat(fresh.length || linked.length, "No M-Pesa or bank transaction messages were found in this period.");
    setFound({ raws, since, choices: fresh.map((item) => ({ ...item, on: true, accountId: "", balanceText: "" })) });
  });
  const change = (index: number, updates: Partial<Choice>) => setFound((current) => current && { ...current, choices: current.choices.map((item, at) => (at === index ? { ...item, ...updates } : item)) });
  const connect = () => save.run(async () => {
    const picks = found!.choices.filter(({ on }) => on).map(({ source, hint, label, balance, balanceText, accountId }) => ({ source, hint, name: label, balance: balance ?? minorFromText(balanceText || "x") ?? undefined, accountId: accountId || undefined }));
    let posted = 0;
    await update((current) => { const result = connectMessages(current, picks, found!.raws, found!.since, Date.now(), randomUUID); posted = result.posted; return result.ledger; });
    success();
    toast(`${posted} transactions added`);
    setFound(null);
    router.dismissTo("/home");
  });

  if (!smsSupported) return <Page title="Messages"><Section><Card><Empty icon="chatbubble-ellipses-outline" title="Not available here" detail={isRunningInExpoGo() ? "Expo Go cannot read messages. This starts working once FinanceFlow is installed as its own app. Until then, add activity yourself." : "Reading messages works in the FinanceFlow app installed on an Android phone. You can still add everything yourself."} /></Card></Section></Page>;

  if (access !== "granted") return <Page title="Messages" error={save.error} footer={access === "blocked" ? <Button label="Open phone settings" onPress={() => { expectToLeave(); void Linking.openSettings(); }} /> : <Button label="Allow access to messages" busy={save.busy} onPress={() => void allow()} />}>
    <Section style={{ marginTop: 6, gap: 16 }}>
      <View style={{ alignItems: "center", gap: 8, paddingVertical: 12 }}><IconTile name="chatbubble-ellipses-outline" size={64} /><T v="title" center style={{ marginTop: 8 }}>Let your messages do the typing</T><T center>FinanceFlow reads M-Pesa and bank messages and turns each one into a transaction.</T></View>
      <Card>
        <Row icon="funnel-outline" title="Only money messages" detail="It asks your phone for known banks, M-Pesa and funds. Personal chats are not read." lines={2} />
        <Row icon="phone-portrait-outline" title="Stays on this phone" detail="Nothing is sent anywhere. There is no server." lines={2} />
        <Row icon="hand-left-outline" title="You stay in charge" detail="Edit or remove anything, or turn this off at any time." lines={2} last />
      </Card>
      {access === "blocked" ? <Card padded style={{ gap: 6 }}><T v="row" bold>Your phone is blocking this</T>
        <T>1. Tap the button below to open the FinanceFlow page in your phone settings.</T><T>2. Tap the three dots at the top right, then “Allow restricted settings”. If you do not see it, skip this step.</T><T>3. Open Permissions, then SMS, and choose Allow.</T><T>4. Come back here.</T></Card> : null}
    </Section>
  </Page>;

  if (found) { const count = found.choices.filter(({ on }) => on).length; return <Page title="Accounts found" error={save.error} footer={<Button label={count ? `Connect ${count === 1 ? "1 account" : count + " accounts"}` : "Update my accounts"} busy={save.busy} onPress={() => void connect()} />}>
    <Section style={{ marginTop: 6, gap: 12 }}>
      <T>{found.choices.length ? "Turn off any you do not want to track. Their history is added from " : "All your accounts are already connected. Anything missing is added from "}{displayDate(dayOf(found.since))}.</T>
      {found.choices.map((item, index) => <Card key={item.source + item.hint} padded style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <ProviderMark provider={sourceByKey(item.source)!.label} type={sourceByKey(item.source)!.type} />
          <View style={{ flex: 1, minWidth: 0 }}><T v="row" numberOfLines={1}>{item.label}</T><T v="meta">{item.count === 1 ? "1 message" : item.count + " messages"}{item.balance === undefined ? "" : " · now " + money(item.balance)}</T></View>
          <Toggle label={"Track " + item.label} value={item.on} onChange={(on) => change(index, { on })} />
        </View>
        {item.on && accounts.some(({ sms }) => !sms) ? <Picker label="Add to" value={accounts.find(({ id }) => id === item.accountId)?.name ?? "A new account"} onPress={() => setLinking(index)} /> : null}
        {item.on && item.balance === undefined && !item.accountId ? <AmountField label="Balance now" hint="Its messages do not show a balance" value={item.balanceText} onChange={(balanceText) => change(index, { balanceText })} /> : null}
      </Card>)}
    </Section>
    <OptionSheet open={linking !== null} title="Add to" value={linking === null ? null : found.choices[linking]!.accountId} onClose={() => setLinking(null)} onPick={(accountId) => change(linking!, { accountId })}
      options={[{ key: "", label: "A new account", icon: "add-circle-outline" as const }, ...accounts.filter(({ sms, id }) => !sms && !found.choices.some((item, at) => at !== linking && item.accountId === id)).map((account) => ({ key: account.id, label: account.name, detail: money(account.balance), left: <AccountMark account={account} size={34} /> }))]} />
  </Page>; }

  return <Page title="Messages" error={save.error}>
    {profile.smsEnabled ? <>
      <Section style={{ marginTop: 6 }}><Card>
        <Row icon="flash-outline" title="Update from messages" detail="Checks each time you open the app, and while it is open" lines={2} right={<Toggle label="Update from messages" value onChange={() => void save.run(() => dispatch({ type: "profile", updates: { smsEnabled: false } }))} />} />
        <Row icon="time-outline" title="Newest message read" value={profile.smsSince ? displayDate(dayOf(profile.smsSince), { day: "numeric", month: "short" }) + ", " + timeOf(profile.smsSince) : "None"} last />
      </Card></Section>
      <Section title="Connected accounts"><Card>{linked.length ? linked.map((account, index) => <Row key={account.id} last={index === linked.length - 1} left={<AccountMark account={account} />} title={account.name} detail={sourceByKey(account.sms!.source)?.label} value={money(account.balance)} onPress={() => router.push({ pathname: "/account", params: { id: account.id } })} />) : <Row title="None yet" detail="Look for accounts below" last />}</Card></Section>
      <Section><Button kind="soft" icon="refresh" label="Check for new messages" busy={save.busy} onPress={() => void save.run(async () => { if (!(await sync(true))) toast("Nothing new"); else toast("Your accounts are up to date"); })} /></Section>
    </> : <Section style={{ marginTop: 6 }}><Notice tone="green" message="Access is on. Next, find your accounts." /></Section>}
    <Section title={profile.smsEnabled ? "Find more accounts" : "How far back should it look?"}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>{PERIODS.map(([value, label]) => <Chip key={value} label={label} on={days === value} onPress={() => setDays(value)} />)}</View>
      <Button kind={profile.smsEnabled ? "soft" : "primary"} icon="search" label="Find my accounts" busy={save.busy} onPress={() => void scan()} />
      {!profile.smsEnabled && linked.length ? <Button kind="plain" label="Turn updates back on" onPress={() => void save.run(() => dispatch({ type: "profile", updates: { smsEnabled: true } }))} /> : null}
    </Section>
    <T v="meta" style={{ paddingHorizontal: 20, marginTop: 18 }}>Works with M-Pesa, Airtel Money, M-Shwari, KCB, Equity, Co-op, NCBA, Absa, I&M, Stanbic, Standard Chartered, DTB, Family Bank and several money market funds. Messages it does not understand wait for you to check.</T>
  </Page>;
}
