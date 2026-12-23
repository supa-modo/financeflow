import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useAppStore } from "../lib/AppStore";
import { addDays, addMonths, displayDate, monthStart } from "../lib/calendar";
import { billTotals, monthlyBills, paymentsBetween, reserveTarget } from "../lib/bills";
import { ACCOUNT_TYPE_ORDER, ACCOUNT_TYPES } from "../lib/finance";
import { project, trendFor, trackedTotal } from "../lib/ledger";
import { Text } from "../components/Text";
import { AmountReview } from "../components/finance/ledger-forms";
import { periodLabel } from "../components/finance/bill-rows";
import { Sparkline } from "../components/finance/Sparkline";
import { Button, Card, Empty, Heading, MonthPicker, Row, Screen, useMoney } from "../components/finance/workspace";

export default function Insights() {
  const router = useRouter();
  const { ledger, date, accounts } = useAppStore();
  const money = useMoney();
  const [month, setMonth] = useState(monthStart(date));
  const monthEnd = addDays(addMonths(month, 1), -1);
  const end = monthEnd < date ? monthEnd : date;
  const ledgerProjection = project(ledger, end);
  const period = ledgerProjection.movements.filter((item) => item.date >= month);
  const spend = -period.filter((item) => item.kind === "expense" || item.kind === "bill").reduce((sum, item) => sum + item.amount, 0);
  const income = period.filter((item) => item.kind === "money-in").reduce((sum, item) => sum + item.amount, 0);
  const unknown = period.filter((item) => item.kind === "unclassified").length;
  const total = trackedTotal(ledger, end);
  const prior = trackedTotal(ledger, addDays(month, -1));
  const allocation = ACCOUNT_TYPE_ORDER.map((type) => ({ type, amount: ledger.accounts.filter((account) => account.includeInTotal && account.type === type).reduce((sum, account) => sum + (ledgerProjection.balances.get(account.id) ?? 0), 0) })).filter((group) => group.amount > 0);
  const bills = monthlyBills(ledger, month);
  const totals = billTotals(bills, date);
  const categories = new Map<string, number>();
  period.filter((item) => item.kind === "bill" || item.kind === "expense").forEach((item) => {
    const category = item.category || "Other spending";
    categories.set(category, (categories.get(category) ?? 0) - item.amount);
  });
  return <Screen title="Insights" subtitle="Trends drawn from your FinanceFlow records" tab="insights">
    <MonthPicker label={periodLabel(month)} back={() => setMonth(addMonths(month, -1))} next={() => setMonth(addMonths(month, 1))} nextDisabled={month >= monthStart(date)} />
    {ledger.accounts.length ? <Card padded>
      <Heading>Tracked funds</Heading>
      <View className="flex-row gap-3"><AmountReview label={monthEnd <= date ? "Month end" : "Current"} amount={total} /><AmountReview label="Change this month" amount={total - prior} signed /></View>
      {!ledger.profile.masked ? <Sparkline id="insights-trend" values={trendFor(ledger, month, end)} width={280} height={66} color="#0A66FF" /> : null}
      <Text className="text-xs text-muted">Uses the latest check-in and subsequent recorded activity at each date.</Text>
    </Card> : <Empty icon="pie-chart-outline" title="Start tracking your balances" detail="Add your first account to see how your tracked funds change." action="Add account" onPress={() => router.push("/add-account")} />}
    <Card padded>
      <Heading>Classified cash flow</Heading>
      <View className="flex-row gap-3"><AmountReview label="Income" amount={income} /><AmountReview label="Spending" amount={spend} /></View>
      <Text className="text-xs leading-4 text-muted">{unknown ? unknown + " unclassified change" + (unknown === 1 ? " is" : "s are") + " excluded from these figures." : "Only classified income, spending and bill payments count here."}</Text>
      <Button secondary label="Open activity" icon="list-outline" onPress={() => router.push("/activity")} />
    </Card>
    {categories.size ? <><Heading>Spending by category</Heading><Card>{[...categories].sort((a, b) => b[1] - a[1]).map(([label, value], i) =>
      <Row key={label} icon="pricetag-outline" title={label} value={money(value)} last={i === categories.size - 1} />)}</Card></> : null}
    {allocation.length ? <><Heading>Where funds are held</Heading><Card>{allocation.map(({ type, amount }, i) =>
      <Row key={type} title={ACCOUNT_TYPES[type].label} icon={ACCOUNT_TYPES[type].icon}
        detail={ledger.profile.masked ? undefined : Math.round(100 * amount / total) + "% of tracked funds"} value={money(amount)} last={i === allocation.length - 1} />)}</Card></> : null}
    <Card padded>
      <Heading>Bills and reserves</Heading>
      <View className="flex-row gap-3"><AmountReview label="Expected for cycles due" amount={totals.expected} /><AmountReview label="Paid during month" amount={paymentsBetween(ledger, month, end)} /></View>
      <AmountReview label="Monthly set-aside target" amount={reserveTarget(ledger, month)} />
      {[2, 1, 0].map((offset) => {
        const period = addMonths(month, -offset);
        const paid = paymentsBetween(ledger, period, addDays(addMonths(period, 1), -1));
        return <View key={period} className="flex-row justify-between gap-2">
          <Text className="text-xs text-muted">{displayDate(period, { month: "short", year: "numeric" })}</Text>
          <Text className="text-xs font-semibold text-ink">{money(paid)}</Text>
        </View>;
      })}
    </Card>
    {accounts.length ? <Card><Row icon="time-outline" title="Account freshness" detail={accounts.filter((item) => item.lastVerifiedDaysAgo >= 30).length + " accounts due for a check-in"} last
      onPress={() => router.navigate("/accounts")} /></Card> : null}
  </Screen>;
}

