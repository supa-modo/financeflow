import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { LineChart } from "../components/charts/line";
import { AccountMark } from "../components/marks";
import { MovementRow } from "../components/rows";
import { Card, Empty, Figures, IconButton, Row, Section, Segments, T, type IconName } from "../components/ui/kit";
import { DetailPage, HeroFigure, onBlue, Page, QuickActions, useMoney } from "../components/ui/screen";
import { Confirm, OptionSheet } from "../components/ui/sheet";
import { useAppStore } from "../lib/AppStore";
import { displayDate, monthStart } from "../lib/calendar";
import { ACCOUNT_TYPES, agoLabel } from "../lib/finance";
import { balanceSeries, project, sampleDates } from "../lib/ledger";
import { sourceByKey } from "../lib/sms/sources";
import { colors } from "../lib/theme";
import { toast } from "../lib/toast";
import { accountViews, changeText, firstDay, monthName, rangeStart, ranges, signedFor, type Range } from "../lib/view";

export default function Account() {
  const { id = "" } = useLocalSearchParams<{ id: string }>();
  const { ledger, date, dispatch } = useAppStore();
  const { money, hidden } = useMoney();
  const router = useRouter();
  const [range, setRange] = useState<Range>("month");
  const [spot, setSpot] = useState<number | null>(null);
  const [menu, setMenu] = useState(false);
  const [closing, setClosing] = useState(false);
  const [unlinking, setUnlinking] = useState(false);
  const account = useMemo(() => accountViews(ledger, date).find((item) => item.id === id), [ledger, date, id]);
  const chart = useMemo(() => {
    const start = rangeStart(range, date), first = firstDay(ledger, date, id);
    const dates = sampleDates(start > first ? start : first, date, 60);
    return { dates, values: balanceSeries(ledger, dates, id) };
  }, [ledger, date, range, id]);
  const movements = useMemo(() => project(ledger, date).movements.filter((item) => item.accountId === id || item.toId === id), [ledger, date, id]);
  if (!account) return <Page title="Account"><Section style={{ marginTop: 4 }}><Card><Empty icon="wallet-outline" title="Account not found" detail="It may have been removed." /></Card></Section></Page>;

  const month = movements.filter((item) => item.date >= monthStart(date));
  const sums = month.reduce((sum, item) => { const amount = signedFor(item, id); return amount > 0 ? { ...sum, in: sum.in + amount } : { ...sum, out: sum.out - amount }; }, { in: 0, out: 0 });
  const run = (work: Promise<unknown>) => void work.catch((error: Error) => toast(error.message));
  const actions: [string, IconName, () => void][] = [
    ["Spend", "arrow-up", () => router.push({ pathname: "/record", params: { kind: "out", accountId: id } })], ["Receive", "arrow-down", () => router.push({ pathname: "/record", params: { kind: "in", accountId: id } })],
    ["Transfer", "swap-horizontal", () => router.push({ pathname: "/record", params: { kind: "move", accountId: id } })], ["Update", "refresh", () => router.push({ pathname: "/check-in", params: { accountId: id } })],
  ];
  return <DetailPage title={account.name} subtitle={[account.provider && account.provider !== account.name ? account.provider : ACCOUNT_TYPES[account.type].label, account.label, "checked " + agoLabel(account.age)].filter(Boolean).join(" · ")} scrolled={money(account.balance)} right={<IconButton name="ellipsis-vertical" label="Account options" color={colors.white} onPress={() => setMenu(true)} />}
    float={account.archived ? undefined : <QuickActions items={actions} />} hero={<>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
        <View style={{ flex: 1, minWidth: 0 }}><HeroFigure label={spot === null ? "Balance" : displayDate(chart.dates[spot]!)} value={money(spot === null ? account.balance : chart.values[spot]!)}>
          <T v="meta" color={onBlue.soft} style={{ marginTop: 2, marginBottom: 12 }}>{changeText(chart.values[0]!, chart.values.at(-1)!, chart.dates[0]!, date, money)}</T></HeroFigure></View>
        <View style={{ borderRadius: 13, borderWidth: 1.5, borderColor: "rgba(255,255,255,0.85)" }}><AccountMark account={account} size={36} /></View>
      </View>
      <LineChart onDark height={96} dates={chart.dates} values={chart.values} hidden={hidden} format={money} onScrub={setSpot} summary={hidden ? "Balance over time" : `Balance went from ${money(chart.values[0]!)} to ${money(account.balance)}`} />
      <View style={{ marginTop: 10 }}><Segments onDark items={[...ranges]} value={range} onChange={setRange} /></View>
    </>}>

    <Section title={monthName(date, false) + " so far"} index={2} style={{ marginTop: 16 }}><Figures items={[{ label: "In", value: money(sums.in), icon: "arrow-down", tone: "#12A150" }, { label: "Out", value: money(sums.out), icon: "arrow-up" }]} /></Section>

    <Section title="Activity" action={movements.length > 8 ? "See all" : undefined} onAction={() => router.push({ pathname: "/activity", params: { accountId: id } })} index={3}><Card>
      {movements.length ? movements.slice(0, 8).map((item, index, list) => <MovementRow key={item.id} item={item} accountId={id} showDate last={index === list.length - 1} />) : <Empty icon="receipt-outline" title="No activity yet" detail="Money in and out of this account will show here." />}
    </Card></Section>

    <Section title="Details" index={4}><Card>
      <Row title="Updates from messages" detail={account.sms ? (sourceByKey(account.sms.source)?.label ?? account.sms.source) + (account.sms.hint ? ", ending " + account.sms.hint : "") : "Off. You update this account yourself"} onPress={account.sms ? () => setUnlinking(true) : () => router.push("/messages")} chevron />
      <Row title="Counted in total balance" value={account.includeInTotal ? "Yes" : "No"} last={!account.note} />
      {account.note ? <Row title="Note" detail={account.note} lines={4} last /> : null}
    </Card></Section>

    <OptionSheet open={menu} title={account.name} onClose={() => setMenu(false)}
      onPick={(key) => { if (key === "edit") router.push({ pathname: "/edit-account", params: { id } }); else if (key === "close") setClosing(true); else run(dispatch({ type: "archive-account", accountId: id, archived: false }).then(() => toast("Account reopened"))); }}
      options={[{ key: "edit", label: "Edit name, logo and details", icon: "create-outline" as const }, account.archived ? { key: "open", label: "Reopen this account", icon: "refresh-outline" as const }
        : { key: "close", label: "Close this account", detail: "Keeps its history. The balance must be zero", icon: "archive-outline" as const, danger: true }]} />
    <Confirm open={closing} title="Close this account?" message="It leaves your list and total. Its history stays, and you can reopen it at any time." action="Close account" danger onClose={() => setClosing(false)}
      onConfirm={async () => { await dispatch({ type: "archive-account", accountId: id, archived: true }); router.back(); toast("Account closed"); }} />
    <Confirm open={unlinking} title="Stop updating from messages?" message="Activity already added stays. New messages will no longer change this account." action="Stop updating" onClose={() => setUnlinking(false)}
      onConfirm={() => dispatch({ type: "link-sms", accountId: id, link: null })} />
  </DetailPage>;
}
