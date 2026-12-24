import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useAppStore } from "../../lib/AppStore";
import { addMonths, displayDate, monthStart } from "../../lib/calendar";
import { percent } from "../../lib/finance";
import { balanceSeries, sampleDates } from "../../lib/ledger";
import { cashFlow, monthEnd, movementsBetween, recentCashFlow, spendingByCategory, spendingByPlace } from "../../lib/plan";
import { colors } from "../../lib/theme";
import { firstDay, monthName, rangeStart, ranges, type Range } from "../../lib/view";
import { PairBars } from "../charts/bars";
import { Donut, toSlices } from "../charts/donut";
import { LineChart } from "../charts/line";
import { CategoryMark } from "../marks";
import { MonthSwitch } from "../month";
import { Bar, Card, Empty, IconTile, Press, Row, Section, Segments, T } from "../ui/kit";
import { TabPage, useMoney } from "../ui/screen";

export function InsightsTab() {
  const { ledger, date } = useAppStore();
  const { money, hidden } = useMoney();
  const router = useRouter();
  const [month, setMonth] = useState(monthStart(date));
  const [range, setRange] = useState<Range>("quarter");
  const [all, setAll] = useState(false);
  const flow = useMemo(() => cashFlow(ledger, month, date), [ledger, month, date]);
  const before = useMemo(() => cashFlow(ledger, addMonths(month, -1), date), [ledger, month, date]);
  const last = month > addMonths(monthStart(date), -6) ? monthStart(date) : month;
  const flows = useMemo(() => recentCashFlow(ledger, last, date).filter((item, index) => index > 2 || item.month >= monthStart(firstDay(ledger, date))), [ledger, last, date]);
  const items = useMemo(() => movementsBetween(ledger, month, monthEnd(month), date), [ledger, month, date]);
  const categories = useMemo(() => spendingByCategory(items), [items]);
  const places = useMemo(() => spendingByPlace(items).slice(0, 5), [items]);
  const previous = useMemo(() => new Map(spendingByCategory(movementsBetween(ledger, addMonths(month, -1), addMonths(month, 0), date).filter((item) => item.date < month)).map(({ label, amount }) => [label, amount])), [ledger, month, date]);
  const chart = useMemo(() => {
    const start = rangeStart(range, date), first = firstDay(ledger, date);
    const dates = sampleDates(start > first ? start : first, date, 60);
    return { dates, values: balanceSeries(ledger, dates) };
  }, [ledger, date, range]);
  const slices = toSlices(categories.map(({ label, amount }) => ({ key: label, label, value: amount })));
  const saved = flow.income > 0 ? flow.net / flow.income : null;
  const change = before.spending ? (flow.spending - before.spending) / before.spending : null;
  const current = monthStart(date) === month;
  const openCategory = (category: string) => router.push({ pathname: "/activity", params: { month, category } });

  return <TabPage title="Insights" right={<MonthSwitch onDark month={month} onChange={setMonth} max={date} />}
    hero={ledger.entries.length ? <>
      <T v="label" color="rgba(255,255,255,0.8)">{current ? "Net so far in " + monthName(month, false) : (flow.net < 0 ? "Overspent in " : "Kept in ") + monthName(month, false)}</T>
      <T v="display" num color={colors.white} numberOfLines={1} fit={18} style={{ marginTop: 2 }}>{money(current ? flow.net : Math.abs(flow.net))}</T>
    </> : undefined}
    float={ledger.entries.length ? <View style={{ flexDirection: "row", paddingVertical: 15 }}>
      {([["Money in", flow.income, colors.success], ["Money out", flow.spending, colors.ink]] as const).map(([label, value, color], index) => <View key={label} style={{ flex: 1, paddingHorizontal: 16, borderLeftWidth: index ? 1 : 0, borderLeftColor: colors.line }}><T v="meta">{label}</T><T v="heading" num color={color} numberOfLines={1} fit={14} style={{ marginTop: 2 }}>{money(value)}</T></View>)}
    </View> : undefined}>
    {!ledger.entries.length ? <Section index={0}><Card><Empty icon="pie-chart-outline" title="Nothing to show yet" detail="Charts appear once you have accounts and activity." /></Card></Section> : <>
      {flow.spending || flow.income ? <Section index={1} style={{ marginTop: 18 }}><Card padded style={{ paddingVertical: 13 }}>
        <T v="label" style={{ lineHeight: 20 }}>{hidden ? "Amounts are hidden." : [
          saved === null || (current && saved < 0) ? "" : saved >= 0 ? `You kept ${percent(saved)} of what came in.` : "You spent more than came in.",
          change === null || current ? "" : `Spending was ${percent(Math.abs(change))} ${change < 0 ? "lower" : "higher"} than in ${monthName(before.month, false)}.`,
          categories[0] ? `${categories[0].label} took the most, at ${percent(categories[0].amount / flow.spending)}.` : "",
        ].filter(Boolean).join(" ")}</T>
      </Card></Section> : null}

      <Section title="Money in and out" index={2}><Card padded><PairBars rows={flows} selected={month} onSelect={setMonth} hidden={hidden} /></Card></Section>

      <Section title={"Spending in " + monthName(month, false)} index={3}><Card>
        {slices.length ? <>
          <View style={{ padding: 16 }}><Donut key={month} slices={slices} caption="Spent" format={money} onOpen={(key) => { if (key !== "rest") openCategory(key); }} /></View>
          <View style={{ borderTopWidth: 1, borderTopColor: colors.line }}>{(all ? categories : categories.slice(0, 5)).map(({ label, amount, count }) => {
            const was = previous.get(label);
            return <Press key={label} dim={0.7} accessibilityLabel={`${label}, ${money(amount)}`} onPress={() => openCategory(label)} style={{ flexDirection: "row", gap: 12, alignItems: "center", paddingHorizontal: 14, paddingVertical: 10 }}>
              <CategoryMark name={label === "Not sorted" ? "" : label} size={34} tone={slices.find(({ key }) => key === label)?.color ?? "#667085"} />
              <View style={{ flex: 1, gap: 6 }}>
                <View style={{ flexDirection: "row" }}><T v="row" numberOfLines={1} style={{ flex: 1 }}>{label}</T><T v="row" num>{money(amount)}</T></View>
                <Bar share={amount / categories[0]!.amount} height={5} color={slices.find(({ key }) => key === label)?.color ?? "#98A2B3"} />
                <T v="tag">{count === 1 ? "1 time" : count + " times"}{was && !current && !hidden ? ` · ${money(Math.abs(amount - was))} ${amount < was ? "less" : "more"} than the month before` : ""}</T>
              </View>
            </Press>;
          })}
          {categories.length > 5 ? <Press onPress={() => setAll(!all)} style={{ alignItems: "center", paddingVertical: 13 }}><T v="label" color={colors.primary}>{all ? "Show less" : `Show all ${categories.length}`}</T></Press> : null}</View>
        </> : <Empty icon="receipt-outline" title="No spending recorded" detail={`Nothing was spent in ${monthName(month, false)}.`} />}
      </Card></Section>

      {places.length ? <Section title="Where it went" index={4}><Card>{places.map(({ label, amount, count }, index) => <Row key={label} last={index === places.length - 1} left={<IconTile name="storefront-outline" size={36} />} title={label}
        detail={count === 1 ? "1 payment" : count + " payments"} value={money(amount)} onPress={() => router.push({ pathname: "/activity", params: { month, q: label } })} />)}</Card></Section> : null}

      <Section title="Balance over time" index={5}><Card padded>
        <LineChart dates={chart.dates} values={chart.values} hidden={hidden} format={money} summary={hidden ? "Balance over time" : `Total balance from ${displayDate(chart.dates[0]!)} to today, now ${money(chart.values.at(-1)!)}`} />
        <View style={{ marginTop: 14 }}><Segments items={[...ranges]} value={range} onChange={setRange} /></View>
      </Card></Section>
    </>}
  </TabPage>;
}
