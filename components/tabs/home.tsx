import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useAppStore } from "../../lib/AppStore";
import { billsNeedingAttention } from "../../lib/bills";
import { daysBetween, displayDate } from "../../lib/calendar";
import { ACCOUNT_TYPES, compact } from "../../lib/finance";
import { balanceSeries, project, sampleDates } from "../../lib/ledger";
import { budgetProgress, cashFlow } from "../../lib/plan";
import { smsSupported } from "../../lib/sms/device";
import { unsorted } from "../../lib/sms/import";
import { setTab } from "../../lib/tabs";
import { colors, gutter } from "../../lib/theme";
import { activeAccounts, changeText, firstDay, monthName, rangeStart, ranges, type Range } from "../../lib/view";
import { Donut, toSlices } from "../charts/donut";
import { LineChart } from "../charts/line";
import { Avatar } from "../marks";
import { BillRow, MovementRow } from "../rows";
import { Bar, Button, Card, Empty, Icon, IconButton, IconTile, Press, Rise, Row, Section, Segments, T, type IconName } from "../ui/kit";
import { Hero, TabPage, useMoney } from "../ui/screen";

function greeting() {
  const hour = (new Date().getUTCHours() + 3) % 24;
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

export function HomeTab() {
  const { ledger, date, dispatch, access } = useAppStore();
  const { money, hidden } = useMoney();
  const router = useRouter();
  const [range, setRange] = useState<Range>("month");
  const [by, setBy] = useState<"type" | "account">("type");
  const [spot, setSpot] = useState<number | null>(null);

  const accounts = useMemo(() => activeAccounts(ledger, date), [ledger, date]);
  const counted = accounts.filter(({ includeInTotal }) => includeInTotal);
  const total = counted.reduce((sum, { balance }) => sum + balance, 0);
  const chart = useMemo(() => {
    const start = rangeStart(range, date);
    const first = firstDay(ledger, date);
    const dates = sampleDates(start > first ? start : first, date, 60);
    return { dates, values: balanceSeries(ledger, dates) };
  }, [ledger, date, range]);
  const flow = useMemo(() => cashFlow(ledger, date, date), [ledger, date]);
  const bills = useMemo(() => billsNeedingAttention(ledger, date, 14), [ledger, date]);
  const budgets = useMemo(() => budgetProgress(ledger, date, date), [ledger, date]);
  const recent = project(ledger, date).movements.slice(0, 6);
  const toSort = useMemo(() => unsorted(ledger).length, [ledger]);
  const toReview = ledger.messages.filter(({ status }) => status === "review").length;
  const { profile } = ledger;
  const change = chart.values.at(-1)! - chart.values[0]!;

  const slices = useMemo(() => {
    if (by === "account") return toSlices(counted.map(({ id, name, balance }) => ({ key: id, label: name, value: balance })));
    const sums = new Map<string, number>();
    counted.forEach(({ type, balance }) => sums.set(type, (sums.get(type) ?? 0) + balance));
    return toSlices([...sums].map(([key, value]) => ({ key, label: ACCOUNT_TYPES[key as keyof typeof ACCOUNT_TYPES].label, value })), (key) => ACCOUNT_TYPES[key as keyof typeof ACCOUNT_TYPES].color);
  }, [accounts, by]);

  const dismiss = (key: string) => void dispatch({ type: "profile", updates: { dismissed: [...profile.dismissed, key] } });
  const overdue = bills.filter(({ status }) => status === "overdue").length;
  const backupAge = profile.lastBackup ? daysBetween(profile.lastBackup, date) : null;
  const tasks: { key: string; icon: IconName; title: string; detail: string; go: () => void }[] = [];
  if (toSort) tasks.push({ key: "sort", icon: "pricetags-outline", title: `${toSort} to sort`, detail: "Say what each payment was for", go: () => router.push("/sort") });
  if (toReview) tasks.push({ key: "review", icon: "chatbox-ellipses-outline", title: `${toReview} ${toReview === 1 ? "message" : "messages"} to check`, detail: "FinanceFlow was not sure about these", go: () => router.push("/review") });
  if (overdue) tasks.push({ key: "late", icon: "alert-circle-outline", title: `${overdue} late ${overdue === 1 ? "bill" : "bills"}`, detail: "Mark as paid or pay now", go: () => setTab("plan", "bills") });
  if (profile.smsEnabled && (access === "denied" || access === "blocked")) tasks.push({ key: "sms", icon: "chatbubble-outline", title: "Messages are off", detail: "Allow SMS so accounts update themselves", go: () => router.push("/messages") });
  if (ledger.entries.length > 20 && (backupAge === null || backupAge > 30)) tasks.push({ key: "backup", icon: "cloud-download-outline", title: "Back up your data", detail: backupAge === null ? "You have no backup yet" : `Last backup ${backupAge} days ago`, go: () => router.push("/backup") });

  const header = <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingLeft: gutter, paddingRight: 10, minHeight: 60 }}>
    <Press accessibilityLabel="Open profile" onPress={() => router.push("/profile")}><Avatar size={40} /></Press>
    <View style={{ flex: 1, minWidth: 0 }}><T v="meta">{greeting()}</T><T v="heading" numberOfLines={1}>{profile.name}</T></View>
    <IconButton name={hidden ? "eye-off-outline" : "eye-outline"} label={hidden ? "Show amounts" : "Hide amounts"} onPress={() => void dispatch({ type: "profile", updates: { masked: !hidden } })} />
    <IconButton name="search-outline" label="Search activity" onPress={() => router.push("/activity")} />
    <IconButton name="settings-outline" label="Settings" onPress={() => router.push("/settings")} />
  </View>;

  if (!accounts.length) return <TabPage header={header}>
    <Section index={0} style={{ marginTop: 8 }}>
      <Hero>
        <T v="title" color={colors.white}>Let’s find your money</T>
        <T color="rgba(255,255,255,0.85)" style={{ marginTop: 6 }}>Add the places where you keep money. FinanceFlow then shows your full balance, where it goes, and which bills are coming.</T>
      </Hero>
    </Section>
    <Section title="Start here" index={1}>
      <Card>
        {smsSupported ? <Row icon="chatbubble-ellipses-outline" title="Set up from my messages" detail="Finds M-Pesa and bank accounts by itself" chevron onPress={() => router.push("/messages")} /> : null}
        <Row icon="create-outline" title="Add an account myself" detail="Name it and enter the balance" chevron onPress={() => router.push("/edit-account")} />
        <Row icon="cloud-upload-outline" title="Restore a backup" detail="Continue from another phone" chevron last onPress={() => router.push("/restore")} />
      </Card>
    </Section>
  </TabPage>;

  return <TabPage header={header}>
    <Section index={0} style={{ marginTop: 4 }}>
      <Hero>
        <T v="label" color="rgba(255,255,255,0.8)">{spot === null ? "Total balance" : displayDate(chart.dates[spot]!)}</T>
        <T v="display" num color={colors.white} numberOfLines={1} fit={18} style={{ marginTop: 2 }}>{money(spot === null ? total : chart.values[spot]!)}</T>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4, marginBottom: 14 }}>
          {change ? <Icon name={change < 0 ? "trending-down" : "trending-up"} size={15} color={colors.white} /> : null}
          <T v="label" num color="rgba(255,255,255,0.9)">{changeText(chart.values[0]!, chart.values.at(-1)!, chart.dates[0]!, date, money)}</T>
        </View>
        <LineChart onDark axis={false} height={92} dates={chart.dates} values={chart.values} hidden={hidden} format={money} onScrub={setSpot}
          summary={hidden ? "Balance over time" : `Balance went from ${money(chart.values[0]!)} to ${money(total)}`} />
        <View style={{ marginTop: 12 }}><Segments onDark items={[...ranges]} value={range} onChange={setRange} /></View>
      </Hero>
    </Section>

    <Rise index={1} style={{ flexDirection: "row", gap: 10, paddingHorizontal: gutter, marginTop: 12 }}>
      {([["Money in", flow.income, "arrow-down", "#12A150", "in"], ["Money out", flow.spending, "arrow-up", "#1668E3", "out"]] as const).map(([label, value, icon, color, kind]) =>
        <Press key={kind} dim={0.8} accessibilityLabel={`${label} in ${monthName(date, false)}, ${money(value)}`} onPress={() => router.push({ pathname: "/activity", params: { kind, month: date } })} style={{ flex: 1 }}>
          <Card padded style={{ padding: 13 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}><IconTile name={icon} size={24} color={color} tint={color + "1A"} /><T v="meta">{label}</T></View>
            <T v="heading" num numberOfLines={1} fit={16} style={{ marginTop: 7 }}>{money(value)}</T>
            <T v="tag" style={{ marginTop: 1 }}>{monthName(date, false)} so far</T>
          </Card>
        </Press>)}
    </Rise>

    <Rise index={2} style={{ flexDirection: "row", paddingHorizontal: gutter - 6, marginTop: 16 }}>
      {([["Spend", "arrow-up", () => router.push({ pathname: "/record", params: { kind: "out" } })], ["Receive", "arrow-down", () => router.push({ pathname: "/record", params: { kind: "in" } })],
        ["Transfer", "swap-horizontal", () => router.push({ pathname: "/record", params: { kind: "move" } })], ["Update", "refresh", () => router.push("/check-in")]] as [string, IconName, () => void][]).map(([label, icon, go]) =>
        <Press key={label} haptic onPress={go} style={{ flex: 1, alignItems: "center", gap: 6 }}><IconTile name={icon} size={46} /><T v="tag" color={colors.body}>{label}</T></Press>)}
    </Rise>

    {tasks.length ? <Section title="For you to do" index={3}><Card>{tasks.map((task, index) =>
      <Row key={task.key} icon={task.icon} title={task.title} detail={task.detail} chevron last={index === tasks.length - 1} onPress={task.go} />)}</Card></Section> : null}

    {smsSupported && !profile.smsEnabled && !profile.dismissed.includes("sms") ? <Section index={3}><Card padded>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <IconTile name="chatbubble-ellipses-outline" />
        <View style={{ flex: 1 }}><T v="row" bold>Let your messages do the typing</T><T v="meta" style={{ marginTop: 2 }}>FinanceFlow can read M-Pesa and bank SMS on this phone and add each transaction for you.</T></View>
      </View>
      <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}><Button small label="Set it up" onPress={() => router.push("/messages")} /><Button small kind="plain" label="Not now" onPress={() => dismiss("sms")} /></View>
    </Card></Section> : null}

    {total > 0 ? <Section title="Where your money is" index={4}><Card padded>
      <View style={{ marginBottom: 16 }}><Segments items={[{ key: "type", label: "By type" }, { key: "account", label: "By account" }]} value={by} onChange={setBy} /></View>
      <Donut key={by} slices={slices} caption="Total" format={(value) => (hidden ? "••••" : value >= 100_000_000 ? "KES " + compact(value) : money(value))} onOpen={by === "account" ? (id) => { if (id !== "rest") router.push({ pathname: "/account", params: { id } }); } : undefined} />
    </Card></Section> : null}

    <Section title="Upcoming bills" action={ledger.bills.length ? "See all" : undefined} onAction={() => setTab("plan", "bills")} index={5}><Card>
      {bills.length ? bills.slice(0, 4).map((item, index, list) => <BillRow key={item.id} item={item} last={index === list.length - 1} />)
        : ledger.bills.length ? <Row icon="checkmark-done-outline" title="Nothing due in the next two weeks" last />
        : <Row icon="document-text-outline" title="Add your first bill" detail="Rent, electricity, internet and others" chevron last onPress={() => router.push("/edit-bill")} />}
    </Card></Section>

    {budgets.length ? <Section title="Budgets" action="See all" onAction={() => setTab("plan", "budgets")} index={6}><Card padded style={{ gap: 14 }}>
      {budgets.slice(0, 3).map((item) => <View key={item.id}>
        <View style={{ flexDirection: "row", marginBottom: 7 }}><T v="row" style={{ flex: 1 }}>{item.category}</T><T v="meta" num color={item.left < 0 ? colors.danger : undefined}>{money(Math.abs(item.left))} {item.left < 0 ? "over" : "left"}</T></View>
        <Bar share={item.share} color={item.left < 0 ? "#D92D20" : item.share > 0.85 ? "#EA7317" : colors.primary} />
      </View>)}
    </Card></Section> : null}

    <Section title="Recent activity" action={recent.length ? "See all" : undefined} onAction={() => router.push("/activity")} index={6}><Card>
      {recent.length ? recent.map((item, index) => <MovementRow key={item.id} item={item} showDate last={index === recent.length - 1} />)
        : <Empty icon="receipt-outline" title="No activity yet" detail="Money you spend, receive or move will show here." action="Add a transaction" onAction={() => router.push({ pathname: "/record", params: { kind: "out" } })} />}
    </Card></Section>
  </TabPage>;
}
