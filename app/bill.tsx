import React, { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useAppStore } from "../lib/AppStore";
import { addMonths, displayDate, validDay } from "../lib/calendar";
import { closed, currentRevision, occurrences, repeatNames } from "../lib/bills";
import { Text } from "../components/Text";
import { BillRow } from "../components/finance/bill-rows";
import { AmountReview } from "../components/finance/ledger-forms";
import { Button, Card, Empty, Feedback, Heading, IconButton, Row, Screen, Sheet, useMoney, useSave } from "../components/finance/workspace";

export default function BillDetail() {
  const { id, due } = useLocalSearchParams<{ id: string; due?: string }>();
  const router = useRouter();
  const { ledger, date, dispatch } = useAppStore();
  const [historyLimit, setLimit] = useState(8);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const save = useSave();
  const money = useMoney();
  const bill = ledger.bills.find((item) => item.id === id);
  if (!bill) return <Screen title="Bill"><Empty icon="receipt-outline" title="Bill unavailable" detail="Return to Bills and select a saved schedule." /></Screen>;
  const { status, details } = currentRevision(bill);
  const items = occurrences(ledger, bill.revisions[0]!.from, addMonths(date, 24), date, id);
  const current = (due && validDay(due) ? occurrences(ledger, due, due, date, id)[0] : undefined)
    ?? items.find((item) => !closed(item)) ?? items.findLast((item) => item.due <= date);
  const history = items.filter((item) => item.id !== current?.id && (item.due <= date || item.payments.length)).reverse();
  const nameOf = (accountId: string) => ledger.accounts.find((account) => account.id === accountId)?.name ?? "Account";
  return <Screen title={details.name} subtitle={repeatNames[details.repeat] + " · " + status}
    action={<IconButton icon="create-outline" label="Edit bill" onPress={() => router.push({ pathname: "/edit-bill", params: { id } })} />}>
    {current ? <>
      <Card padded>
        <Heading>{displayDate(current.due)}</Heading>
        <Text className="text-xs font-semibold capitalize text-primary">{current.status}{current.status === "partially paid" && current.due < date ? " · overdue" : ""}</Text>
        <View className="flex-row gap-4"><AmountReview label={current.variable ? "Estimate" : "Expected"} amount={current.expected} /><AmountReview label="Paid" amount={current.paid} /></View>
        {current.status === "paid" && current.variable ? <AmountReview label="Actual vs. estimate" amount={current.paid - current.expected} signed /> : null}
      </Card>
      {!closed(current) ? <Button icon="card-outline" label="Record payment" onPress={() => {
        if (due !== current.due) router.setParams({ due: current.due });
        router.push({ pathname: "/pay-bill", params: { billId: id, due: current.due } });
      }} /> : null}
      {current.payments.length ? <><Heading>Payment history</Heading><Card>
        {current.payments.map((payment, index) => <Row key={payment.id} icon="card-outline" title={nameOf(payment.accountId)}
          detail={[displayDate(payment.date), payment.reference, payment.note].filter(Boolean).join(" · ")}
          value={money(payment.amount)} last={index === current.payments.length - 1}
          onPress={() => router.push({ pathname: "/activity-detail", params: { entryId: payment.id } })} />)}
      </Card></> : null}
      {!current.payments.length ? <View className="gap-2">
        <Feedback message={save.error} />
        {current.status === "skipped" || current.status === "waived" ? <Button secondary label="Reopen cycle" disabled={save.busy} onPress={() => void save.run(() =>
          dispatch({ type: "occurrence-status", billId: id, due: current.due, status: "reopen" }))} /> :
          <View className="flex-row gap-2">
            <View className="flex-1"><Button secondary label="Skip cycle" disabled={save.busy} onPress={() => void save.run(() =>
              dispatch({ type: "occurrence-status", billId: id, due: current.due, status: "skipped" }))} /></View>
            <View className="flex-1"><Button secondary label="Waive cycle" disabled={save.busy} onPress={() => void save.run(() =>
              dispatch({ type: "occurrence-status", billId: id, due: current.due, status: "waived" }))} /></View>
          </View>}
      </View> : null}
    </> : <Empty icon="calendar-outline" title="No current bill cycle" detail="Edit or resume the schedule to create more due dates." />}
    <Heading>Schedule</Heading>
    <Card>
      <Row icon="repeat-outline" title={repeatNames[details.repeat]} detail={"First due " + displayDate(details.firstDue) + (details.end ? " · Ends " + displayDate(details.end) : "")} />
      <Row icon="wallet-outline" title="Preferred paying account" detail={details.preferredAccountId ? nameOf(details.preferredAccountId) : "Choose at payment time"} />
      <Row icon="settings-outline" title="Manage schedule" detail={[details.category, details.reference, details.note].filter(Boolean).join(" · ")} last onPress={() => setScheduleOpen(true)} />
    </Card>
    {history.length ? <><Heading>Earlier cycles</Heading><Card>{history.slice(0, historyLimit).map((item, index) =>
      <BillRow key={item.id} item={item} last={index === Math.min(history.length, historyLimit) - 1}
        onPress={() => router.setParams({ due: item.due })} />)}</Card>
      {history.length > historyLimit ? <Button secondary label="Show more cycles" onPress={() => setLimit(historyLimit + 12)} /> : null}</> : null}
    <Sheet open={scheduleOpen} close={() => setScheduleOpen(false)} title="Manage schedule" subtitle="Existing payments and prior cycles stay in history.">
      <Feedback message={save.error} />
      <Button secondary label={status === "active" ? "Pause future cycles" : "Resume schedule"} disabled={save.busy} onPress={() => void save.run(async () => {
        await dispatch({ type: "bill-status", billId: id, status: status === "active" ? "paused" : "active" });
        setScheduleOpen(false);
      })} />
      {status !== "archived" ? <Button secondary label="Archive schedule" disabled={save.busy} onPress={() => void save.run(async () => {
        await dispatch({ type: "bill-status", billId: id, status: "archived" });
        setScheduleOpen(false);
      })} /> : null}
    </Sheet>
  </Screen>;
}
