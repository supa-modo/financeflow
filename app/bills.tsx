import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { useAppStore } from "../lib/AppStore";
import { addDays, addMonths, dateValue, displayDate, monthStart } from "../lib/calendar";
import { billsNeedingAttention, billTotals, closed, currentRevision, monthlyBills, occurrences, repeatNames, reserveTarget } from "../lib/bills";
import { inputFromMinor, minorFromText } from "../lib/ledger";
import { requireThat } from "../lib/ledger-schema";
import { Text } from "../components/Text";
import { BillRow, periodLabel } from "../components/finance/bill-rows";
import { AmountReview } from "../components/finance/ledger-forms";
import { Button, Card, Empty, Feedback, Heading, IconButton, Input, MonthPicker, Row, Screen, Segments, Sheet, useMoney, useSave } from "../components/finance/workspace";

export default function Bills() {
  const router = useRouter();
  const { ledger, date, dispatch } = useAppStore();
  const [month, setMonth] = useState(monthStart(date));
  const [mode, setMode] = useState("list");
  const [selected, setSelected] = useState(date);
  const [editingReserve, setEditingReserve] = useState(false);
  const [reserve, setReserve] = useState("");
  const [showTemplates, setShowTemplates] = useState(false);
  const money = useMoney();
  const save = useSave();
  const items = monthlyBills(ledger, month);
  const totals = billTotals(items, date);
  const carryover = month === monthStart(date) ? billsNeedingAttention(ledger, date, 0).filter((item) => item.due < month) : [];
  const earmarked = ledger.reserves[month.slice(0, 7)] ?? 0;
  const target = reserveTarget(ledger, month);
  const next = occurrences(ledger, date, addMonths(date, 12)).find((item) => !closed(item));
  const weekStart = (dateValue(month).getUTCDay() + 6) % 7;
  const days = dateValue(addDays(addMonths(month, 1), -1)).getUTCDate();
  const numberOfCells = Math.ceil((weekStart + days) / 7) * 7;
  const visible = mode === "calendar" ? items.filter((item) => item.due === selected) : items;
  const openBill = (id: string, due?: string) => router.push({ pathname: "/bill", params: due ? { id, due } : { id } });
  function moveMonth(offset: number) {
    const nextMonth = addMonths(month, offset);
    setMonth(nextMonth);
    setSelected(nextMonth);
  }
  return <Screen title="Bills" subtitle="Recurring payments and monthly commitments" tab="bills"
    action={<IconButton icon="add" label="Add recurring bill" onPress={() => router.push("/edit-bill")} />}>
    <MonthPicker label={periodLabel(month)} back={() => moveMonth(-1)} next={() => moveMonth(1)} />
    <Card padded>
      <View className="flex-row gap-2"><AmountReview label="Expected" amount={totals.expected} /><AmountReview label="Paid" amount={totals.paid} /></View>
      <View className="flex-row gap-2"><AmountReview label="Remaining" amount={totals.remaining} /><AmountReview label="Overdue this month" amount={totals.overdue} /></View>
    </Card>
    {next ? <Card><Row icon="calendar-outline" title="Next due" detail={next.title + " · " + displayDate(next.due)} last onPress={() => openBill(next.billId, next.due)} /></Card> : null}
    {carryover.length ? <><Heading>Overdue from earlier months</Heading>
      <Card>{carryover.slice(0, 5).map((item, index) => <BillRow key={item.id} item={item} last={index === Math.min(carryover.length, 5) - 1}
        onPress={() => openBill(item.billId, item.due)} />)}</Card>
      {carryover.length > 5 ? <Button secondary label="View all overdue bills" onPress={() => router.push("/reminders")} /> : null}
    </> : null}
    <Segments value={mode} onChange={setMode} options={[{ value: "list", label: "List" }, { value: "calendar", label: "Calendar" }]} />
    {mode === "calendar" ? <Card padded>
      <View className="flex-row">{["M", "T", "W", "T", "F", "S", "S"].map((day, i) => <Text key={i} className="flex-1 text-center text-xs font-semibold text-muted">{day}</Text>)}</View>
      {Array.from({ length: numberOfCells / 7 }, (_, row) => <View key={row} className="flex-row">
        {Array.from({ length: 7 }, (_, col) => {
          const index = row * 7 + col - weekStart;
          if (index < 0 || index >= days) return <View key={col} className="flex-1" />;
          const day = addDays(month, index);
          const count = items.filter((item) => item.due === day).length;
          return <Pressable key={col} accessibilityRole="button" accessibilityLabel={displayDate(day) + ", " + count + " bills"}
            accessibilityState={{ selected: day === selected }} onPress={() => setSelected(day)}
            className={`min-h-[43px] flex-1 items-center justify-center rounded-xl ${day === selected ? "bg-ice" : ""}`}>
            <Text className={`text-[13px] ${day === selected || count ? "font-bold text-primary" : "text-ink"}`}>{index + 1}</Text>
            {count ? <View className="mt-0.5 h-1 w-1 rounded-full bg-primary" /> : null}
          </Pressable>;
        })}
      </View>)}
    </Card> : null}
    {visible.length ? <Card>{visible.map((item, index) => <BillRow key={item.id} item={item} last={index === visible.length - 1} onPress={() => openBill(item.billId, item.due)} />)}</Card>
      : <Empty icon="calendar-outline" title={mode === "calendar" ? "No bills on this date" : "No bills for this month"}
        detail="Recurring bills appear here when their next payment falls in this period." />}
    <Card padded>
      <Heading>Monthly set-aside</Heading>
      <Text className="text-xs leading-4 text-muted">Includes monthly equivalents for quarterly and annual bills. Earmarking leaves account balances unchanged.</Text>
      <View className="flex-row gap-2"><AmountReview label="Target" amount={target} /><AmountReview label="Still to earmark" amount={Math.max(0, target - earmarked)} /></View>
      <Button secondary label={"Earmarked · " + money(earmarked)} icon="shield-outline" onPress={() => { setReserve(inputFromMinor(earmarked)); setEditingReserve(true); }} />
    </Card>
    <Button secondary label={showTemplates ? "Hide recurring schedules" : "Manage recurring schedules"} icon="settings-outline" onPress={() => setShowTemplates(!showTemplates)} />
    {showTemplates ? ledger.bills.length ? <Card>{ledger.bills.map((bill, index) => {
      const { status, details } = currentRevision(bill);
      return <Row key={bill.id} icon="repeat-outline" title={details.name} detail={repeatNames[details.repeat] + " · " + status}
        last={index === ledger.bills.length - 1} onPress={() => openBill(bill.id)} />;
    })}</Card> : <Empty icon="repeat-outline" title="No recurring schedules" detail="Create a schedule to plan bills across months." /> : null}
    <Sheet open={editingReserve} title="Set aside for bills" close={() => { if (!save.busy) setEditingReserve(false); }} subtitle={periodLabel(month)}>
      <Input label="Earmarked amount" value={reserve} onChange={setReserve} mode="amount" icon="cash-outline" />
      <Feedback message={save.error} />
      <Button label="Save earmark" disabled={save.busy} onPress={() => void save.run(async () => {
        const amount = minorFromText(reserve);
        requireThat(amount !== null, "Enter a valid amount.");
        await dispatch({ type: "reserve", month: month.slice(0, 7), amount });
        setEditingReserve(false);
      })} />
    </Sheet>
  </Screen>;
}

