import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useAppStore } from "../../lib/AppStore";
import { addDays } from "../../lib/calendar";
import { ACCOUNT_TYPES, ACCOUNT_TYPE_ORDER, agoLabel, percent, type AccountType } from "../../lib/finance";
import { balanceSeries, sampleDates } from "../../lib/ledger";
import { colors, gutter } from "../../lib/theme";
import { accountViews, firstDay, type AccountView } from "../../lib/view";
import { Sparkline } from "../charts/line";
import { AccountMark } from "../marks";
import { Bar, Button, Card, Chip, Empty, IconButton, Rise, Row, Section, T } from "../ui/kit";
import { TabPage, useMoney } from "../ui/screen";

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
  const current = types.includes(filter as AccountType) ? filter : "all";
  const add = () => router.push("/edit-account");

  return <TabPage title="Accounts" subtitle={active.length === 1 ? "1 place holds your money" : active.length + " places hold your money"} right={<IconButton name="add-circle-outline" label="Add an account" color={colors.primary} onPress={add} />}>
    {active.length ? <>
      <Section index={0} style={{ marginTop: 6 }}><Card padded>
        <T v="meta">Total balance</T>
        <T v="display" num numberOfLines={1} fit={18} style={{ fontSize: 28, lineHeight: 34 }}>{money(total)}</T>
        <View style={{ marginTop: 12, marginBottom: 8 }}><Bar height={8} share={total ? ready / total : 0} /></View>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <T v="meta" num>Ready to spend {money(ready)}</T><T v="meta" num>Saved {money(total - ready)}</T>
        </View>
      </Card></Section>
      {types.length > 1 ? <Rise index={1} style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, paddingHorizontal: gutter, marginTop: 16 }}>
        <Chip label="All" count={active.length} on={current === "all"} onPress={() => setFilter("all")} />
        {types.map((type) => <Chip key={type} label={ACCOUNT_TYPES[type].label} count={active.filter((account) => account.type === type).length} on={current === type} onPress={() => setFilter(type)} />)}
      </Rise> : null}
      {types.filter((type) => current === "all" || current === type).map((type, index) => {
        const group = active.filter((account) => account.type === type).sort((a, b) => b.balance - a.balance);
        return <Section key={type} index={index + 2} style={{ marginTop: 18 }}>
          <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8, gap: 8 }}>
            <View style={{ width: 9, height: 9, borderRadius: 3, backgroundColor: ACCOUNT_TYPES[type].color }} />
            <T v="label" bold style={{ flex: 1 }}>{ACCOUNT_TYPES[type].label}</T>
            <T v="meta" num>{money(sum(group))}{total && !hidden ? "  ·  " + percent(sum(group.filter(({ includeInTotal }) => includeInTotal)) / total) : ""}</T>
          </View>
          <Card>{group.map((account, row) => <Row key={account.id} last={row === group.length - 1} left={<AccountMark account={account} />} title={account.name}
            detail={(account.includeInTotal ? "" : "Not in total · ") + (account.sms ? "Updates itself" : "Checked " + agoLabel(account.age))}
            onPress={() => router.push({ pathname: "/account", params: { id: account.id } })}
            right={<>{trends.get(account.id)?.length ? <Sparkline values={trends.get(account.id)!} width={44} color={ACCOUNT_TYPES[type].color} /> : null}<T v="row" num>{money(account.balance)}</T></>} />)}</Card>
        </Section>;
      })}
      <View style={{ paddingHorizontal: gutter, marginTop: 18 }}><Button kind="soft" icon="add" label="Add an account" onPress={add} /></View>
    </> : <Section index={0} style={{ marginTop: 6 }}><Card><Empty icon="wallet-outline" title="No accounts yet" detail="Add your bank, M-Pesa, money market fund, SACCO or cash." action="Add an account" onAction={add} /></Card></Section>}
    {archived.length ? <Section title="Closed accounts"><Card>{archived.map((account, index) => <Row key={account.id} last={index === archived.length - 1} left={<AccountMark account={account} size={34} />} title={account.name}
      detail="Closed. History is kept" chevron onPress={() => router.push({ pathname: "/account", params: { id: account.id } })} />)}</Card></Section> : null}
  </TabPage>;
}
