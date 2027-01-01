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
import { Avatar, CategoryMark } from "../marks";
import { BillRow, MovementRow } from "../rows";
import { Bar, Button, Card, Empty, Figures, Icon, IconButton, IconTile, Press, Row, Section, Segments, T, type IconName } from "../ui/kit";
import { HeroFigure, onBlue, QuickActions, TabPage, useMoney } from "../ui/screen";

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
  const tasks: { key: string; icon: IconName; tone: string; title: string; detail: string; go: () => void }[] = [];
  if (toSort) tasks.push({ key: "sort", icon: "pricetags-outline", tone: "#8B5CF6", title: `${toSort} to sort`, detail: "Say what each payment was for", go: () => router.push("/sort") });
  if (toReview) tasks.push({ key: "review", icon: "chatbox-ellipses-outline", tone: "#0891B2", title: `${toReview} ${toReview === 1 ? "message" : "messages"} to check`, detail: "FinanceFlow was not sure about these", go: () => router.push("/review") });
  if (overdue) tasks.push({ key: "late", icon: "alert-circle-outline", tone: "#D92D20", title: `${overdue} late ${overdue === 1 ? "bill" : "bills"}`, detail: "Mark as paid or pay now", go: () => setTab("plan", "bills") });
  if (profile.smsEnabled && (access === "denied" || access === "blocked")) tasks.push({ key: "sms", icon: "chatbubble-outline", tone: "#EA7317", title: "Messages are off", detail: "Allow SMS so accounts update themselves", go: () => router.push("/messages") });
  if (ledger.entries.length > 20 && (backupAge === null || backupAge > 30)) tasks.push({ key: "backup", icon: "cloud-download-outline", tone: "#1668E3", title: "Back up your data", detail: backupAge === null ? "You have no backup yet" : `Last backup ${backupAge} days ago`, go: () => router.push("/backup") });

  const header = <View style={{ flexDirection: "row", alignItems: "center", gap: 9, paddingLeft: gutter, paddingRight: 8, height: 50 }}>
    <Press accessibilityLabel="Open profile" onPress={() => router.push("/profile")}><Avatar size={32} /></Press>
    <View style={{ flex: 1, minWidth: 0 }}><T v="tag" color={onBlue.quiet}>{greeting()}</T><T v="heading" color={colors.white} numberOfLines={1}>{profile.name}</T></View>
    <IconButton name={hidden ? "eye-off-outline" : "eye-outline"} label={hidden ? "Show amounts" : "Hide amounts"} color={colors.white} onPress={() => void dispatch({ type: "profile", updates: { masked: !hidden } })} />
    <IconButton name="search-outline" label="Search activity" color={colors.white} onPress={() => router.push("/activity")} />
    <IconButton name="settings-outline" label="Settings" color={colors.white} onPress={() => router.push("/settings")} />
  </View>;

  if (!accounts.length) return <TabPage header={header} hero={<>
        <T v="title" color={colors.white}>Let’s find your money</T>
        <T color={onBlue.soft} style={{ marginTop: 4 }}>Add the places where you keep money. You will see your full balance, where it goes and which bills are coming.</T>
      </>}>
    <Section title="Start here" index={1}>
      <Card>
        {smsSupported ? <Row icon="chatbubble-ellipses-outline" title="Set up from my messages" detail="Finds M-Pesa and bank accounts by itself" chevron onPress={() => router.push("/messages")} /> : null}
        <Row tone="#12A150" icon="create-outline" title="Add an account myself" detail="Name it and enter the balance" chevron onPress={() => router.push("/edit-account")} />
        <Row tone="#8B5CF6" icon="cloud-upload-outline" title="Restore a backup" detail="Continue from another phone" chevron last onPress={() => router.push("/restore")} />
      </Card>
    </Section>
  </TabPage>;

  return <TabPage header={header} float={<QuickActions items={[["Spend", "arrow-up", () => router.push({ pathname: "/record", params: { kind: "out" } })], ["Receive", "arrow-down", () => router.push({ pathname: "/record", params: { kind: "in" } })],
      ["Transfer", "swap-horizontal", () => router.push({ pathname: "/record", params: { kind: "move" } })], ["Update", "refresh", () => router.push("/check-in")]]} />}
    hero={<>
        <HeroFigure label={spot === null ? "Total balance" : displayDate(chart.dates[spot]!)} value={money(spot === null ? total : chart.values[spot]!)}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2, marginBottom: 10 }}>
            {change ? <Icon name={change < 0 ? "trending-down" : "trending-up"} size={12} color={onBlue.soft} /> : null}
            <T v="meta" num color={onBlue.soft}>{changeText(chart.values[0]!, chart.values.at(-1)!, chart.dates[0]!, date, money)}</T>
          </View>
        </HeroFigure>
        <LineChart onDark axis={false} height={68} dates={chart.dates} values={chart.values} hidden={hidden} format={money} onScrub={setSpot}
          summary={hidden ? "Balance over time" : `Balance went from ${money(chart.values[0]!)} to ${money(total)}`} />
        <View style={{ marginTop: 10 }}><Segments onDark items={[...ranges]} value={range} onChange={setRange} /></View>
      </>}>
    <Section title={monthName(date, false) + " so far"} index={1} style={{ marginTop: 16 }}><Figures items={([["Money in", flow.income, "arrow-down", "#12A150", "in"], ["Money out", flow.spending, "arrow-up", "#1668E3", "out"]] as const).map(([label, value, icon, tone, kind]) =>
      ({ label, value: money(value), icon, tone, access: `${label} in ${monthName(date, false)}, ${money(value)}`, onPress: () => router.push({ pathname: "/activity", params: { kind, month: date } }) }))} /></Section>

    {tasks.length ? <Section title="For you to do" index={3}><Card>{tasks.map((task, index) =>
      <Row key={task.key} icon={task.icon} tone={task.tone} title={task.title} detail={task.detail} chevron last={index === tasks.length - 1} onPress={task.go} />)}</Card></Section> : null}

    {smsSupported && !profile.smsEnabled && !profile.dismissed.includes("sms") ? <Section index={3}><Card padded>
      <View style={{ flexDirection: "row", gap: 11 }}>
        <IconTile name="chatbubble-ellipses-outline" />
        <View style={{ flex: 1 }}><T v="heading">Let your messages do the typing</T><T style={{ marginTop: 2 }}>FinanceFlow can read M-Pesa and bank SMS on this phone and add each transaction for you.</T>
          <View style={{ flexDirection: "row", gap: 4, marginTop: 10 }}><Button small label="Set it up" onPress={() => router.push("/messages")} /><Button small kind="plain" label="Not now" onPress={() => dismiss("sms")} /></View></View>
      </View>
    </Card></Section> : null}

    {total > 0 ? <Section title="Where your money is" index={4}><Card padded>
      <View style={{ marginBottom: 14 }}><Segments items={[{ key: "type", label: "By type" }, { key: "account", label: "By account" }]} value={by} onChange={setBy} /></View>
      <Donut key={by} slices={slices} caption="Total" format={(value) => (hidden ? "••••" : value >= 100_000_000 ? "KES " + compact(value) : money(value))} onOpen={by === "account" ? (id) => { if (id !== "rest") router.push({ pathname: "/account", params: { id } }); } : undefined} />
    </Card></Section> : null}

    <Section title="Upcoming bills" action={ledger.bills.length ? "See all" : undefined} onAction={() => setTab("plan", "bills")} index={5}><Card>
      {bills.length ? bills.slice(0, 4).map((item, index, list) => <BillRow key={item.id} item={item} last={index === list.length - 1} />)
        : ledger.bills.length ? <Row icon="checkmark-done-outline" title="Nothing due in the next two weeks" last />
        : <Row icon="document-text-outline" title="Add your first bill" detail="Rent, electricity, internet and others" chevron last onPress={() => router.push("/edit-bill")} />}
    </Card></Section>

    {budgets.length ? <Section title="Budgets" action="See all" onAction={() => setTab("plan", "budgets")} index={6}><Card padded style={{ gap: 13 }}>
      {budgets.slice(0, 3).map((item) => <View key={item.id} style={{ flexDirection: "row", alignItems: "center", gap: 11 }}>
        <CategoryMark name={item.category} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: "row", marginBottom: 6 }}><T v="row" numberOfLines={1} style={{ flex: 1 }}>{item.category}</T><T v="meta" num color={item.left < 0 ? colors.danger : undefined}>{money(Math.abs(item.left))} {item.left < 0 ? "over" : "left"}</T></View>
          <Bar share={item.share} color={item.left < 0 ? "#D92D20" : item.share > 0.85 ? "#EA7317" : colors.primary} />
        </View>
      </View>)}
    </Card></Section> : null}

    <Section title="Recent activity" action={recent.length ? "See all" : undefined} onAction={() => router.push("/activity")} index={6}><Card>
      {recent.length ? recent.map((item, index) => <MovementRow key={item.id} item={item} showDate last={index === recent.length - 1} />)
        : <Empty icon="receipt-outline" title="No activity yet" detail="Money you spend, receive or move will show here." action="Add a transaction" onAction={() => router.push({ pathname: "/record", params: { kind: "out" } })} />}
    </Card></Section>
  </TabPage>;
}
