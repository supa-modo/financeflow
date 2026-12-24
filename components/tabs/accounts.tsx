import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useAppStore } from "../../lib/AppStore";
import { addDays, displayDate } from "../../lib/calendar";
import { ACCOUNT_TYPES, ACCOUNT_TYPE_ORDER, agoLabel, percent, type AccountType } from "../../lib/finance";
import { balanceSeries, sampleDates, trackedTotal } from "../../lib/ledger";
import { colors, font, gutter, radius } from "../../lib/theme";
import { accountViews, firstDay, type AccountView } from "../../lib/view";
import { Sparkline } from "../charts/line";
import { AccountMark } from "../marks";
import { Button, Card, Chip, Empty, IconButton, Pill, Press, Row, Section, T, useSurface } from "../ui/kit";
import { HeroFigure, onBlue, TabPage, useMoney } from "../ui/screen";

export function AccountsTab() {
  const { ledger, date } = useAppStore();
  const { money, hidden } = useMoney();
  const router = useRouter();
  const [filter, setFilter] = useState<AccountType | "all">("all");
  const all = useMemo(() => accountViews(ledger, date), [ledger, date]);
  const trends = useMemo(() => {
    const month = addDays(date, -30);
    // The line starts when tracking did, so opening an account does not look like a sudden gain.
    return new Map(ledger.accounts.map(({ id }) => {
      const opened = firstDay(ledger, date, id);
      return [id, opened === date ? [] : balanceSeries(ledger, sampleDates(opened > month ? opened : month, date, 16), id)];
    }));
  }, [ledger, date]);
  const active = all.filter(({ archived }) => !archived);
  const archived = all.filter((account) => account.archived);
  const sum = (list: AccountView[]) => list.reduce((total, { balance }) => total + balance, 0);
  const total = sum(active.filter(({ includeInTotal }) => includeInTotal));
  const ready = sum(active.filter(({ type, includeInTotal }) => includeInTotal && ACCOUNT_TYPES[type].liquid));
  const types = ACCOUNT_TYPE_ORDER.filter((type) => active.some((account) => account.type === type));
  const inTotal = (type: AccountType) => sum(active.filter((account) => account.type === type && account.includeInTotal));
  const before = useMemo(() => trackedTotal(ledger, addDays(date, -30)), [ledger, date]);
  const moved = (change: number) => (firstDay(ledger, date) > addDays(date, -30) ? "Tracking since " + displayDate(firstDay(ledger, date)) : !change ? "Same as 30 days ago" : `${change > 0 ? "Up" : "Down"} ${money(Math.abs(change))} in 30 days`);
  const current = types.includes(filter as AccountType) ? filter : "all";
  const add = () => router.push("/edit-account");

  return <TabPage title="Accounts" subtitle={active.length === 1 ? "1 place holds your money" : active.length + " places hold your money"} right={<IconButton name="add" label="Add an account" color={colors.white} onPress={add} />} scrolled={active.length ? money(total) : undefined}
    hero={active.length ? <HeroFigure large label="Total balance" value={money(total)}><T v="meta" color={onBlue.soft} style={{ marginTop: 2 }}>{moved(total - before)}</T></HeroFigure> : <T color={onBlue.soft}>Everything you own, in one list.</T>}
    float={active.length ? <View style={{ padding: 14 }}>
      <View style={{ flexDirection: "row", gap: 2, height: 8, borderRadius: 4, overflow: "hidden", backgroundColor: colors.fill }}>
        {types.map((type) => { const held = inTotal(type); return held > 0 ? <View key={type} style={{ flex: held, backgroundColor: ACCOUNT_TYPES[type].color }} /> : null; })}
      </View>
      <View style={{ flexDirection: "row", gap: 12, marginTop: 12 }}>
        {([["Ready to spend", ready], ["Saved and invested", total - ready]] as const).map(([label, value]) => <View key={label} style={{ flex: 1, minWidth: 0 }}><T v="meta">{label}</T><T v="title" num numberOfLines={1} fit={18}>{money(value)}</T></View>)}
      </View>
    </View> : undefined}>
    {active.length ? <>
      {types.length > 1 ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 14, flexGrow: 0 }} contentContainerStyle={{ gap: 6, paddingHorizontal: gutter }}>
        <Chip label="All" count={active.length} on={current === "all"} onPress={() => setFilter("all")} />
        {types.map((type) => <Chip key={type} label={ACCOUNT_TYPES[type].label} count={active.filter((account) => account.type === type).length} on={current === type} onPress={() => setFilter(type)} />)}
      </ScrollView> : null}
      {types.filter((type) => current === "all" || current === type).map((type, index) => {
        const group = active.filter((account) => account.type === type).sort((a, b) => b.balance - a.balance);
        return <Section key={type} index={index + 2} style={{ marginTop: 18 }}>
          <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8, gap: 7, paddingHorizontal: 2 }}>
            <View style={{ width: 8, height: 8, borderRadius: 3, backgroundColor: ACCOUNT_TYPES[type].color }} />
            <T v="heading">{ACCOUNT_TYPES[type].label}</T>
            {total > 0 && !hidden ? <Pill label={percent(inTotal(type) / total)} /> : null}
            <View style={{ flex: 1 }} />
            {group.length > 1 ? <T v="label" num>{money(sum(group))}</T> : null}
          </View>
          <Card>{group.map((account) => { const trend = trends.get(account.id) ?? []; return <AccountRow key={account.id} account={account} amount={money(account.balance)} trend={hidden ? [] : trend} />; })}</Card>
        </Section>;
      })}
      <View style={{ alignItems: "flex-start", paddingHorizontal: gutter, marginTop: 14 }}><Button small kind="soft" icon="add" label="Add an account" onPress={add} /></View>
    </> : <Section index={0} style={{ marginTop: 16 }}><Card><Empty icon="wallet-outline" title="No accounts yet" detail="Add your bank, M-Pesa, money market fund, SACCO or cash." action="Add an account" onAction={add} /></Card></Section>}
    {archived.length ? <Section title="Closed accounts"><Card>{archived.map((account, index) => <Row key={account.id} last={index === archived.length - 1} left={<AccountMark account={account} />} title={account.name}
      detail="Closed. History is kept" chevron onPress={() => router.push({ pathname: "/account", params: { id: account.id } })} />)}</Card></Section> : null}
  </TabPage>;
}

/** One account: its logo, name and state, with the balance and its direction at the end. */
function AccountRow({ account, amount, trend }: { account: AccountView; amount: string; trend: number[] }) {
  const router = useRouter();
  const surface = useSurface();
  return <Press dim={0.75} onPress={() => router.push({ pathname: "/account", params: { id: account.id } })}
    style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 68, paddingVertical: 11, paddingHorizontal: 13, borderRadius: radius.cell, backgroundColor: surface }}>
    <AccountMark account={account} size={42} />
    <View style={{ flex: 1, minWidth: 0 }}>
      <T v="heading" numberOfLines={1}>{account.name}</T>
      <T v="meta" numberOfLines={1} style={{ marginTop: 2 }}>{(account.includeInTotal ? "" : "Not in total · ") + (account.sms ? "Updates itself" : "Checked " + agoLabel(account.age))}</T>
    </View>
    <View style={{ alignItems: "flex-end", gap: 5 }}>
      <T v="title" num style={{ fontFamily: font.bold }}>{amount}</T>
      {trend.length ? <Sparkline values={trend} width={54} height={14} color={ACCOUNT_TYPES[account.type].color} /> : null}
    </View>
  </Press>;
}
