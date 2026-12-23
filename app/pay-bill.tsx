import React, { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useAppStore } from "../lib/AppStore";
import { addMonths, displayDate, validDay } from "../lib/calendar";
import { closed, occurrences, revisionOn } from "../lib/bills";
import { inputFromMinor, minorFromText } from "../lib/ledger";
import { requireThat } from "../lib/ledger-schema";
import { RouteSheet } from "../components/finance/route-sheet";
import { AmountReview, CheckInOrder, useAccountOptions } from "../components/finance/ledger-forms";
import { Button, Card, Empty, Feedback, Input, Row, Select, Toggle, useSave } from "../components/finance/workspace";

function Payment({ billId, due, close }: { billId?: string; due?: string; close: () => void }) {
  const { ledger, date: today, dispatch } = useAppStore();
  const router = useRouter();
  const options = useAccountOptions();
  const from = ledger.bills.map((bill) => bill.revisions[0]!.from).sort()[0] ?? today;
  const pinned = billId && due && validDay(due);
  const items = (pinned ? occurrences(ledger, due, due, today, billId) : occurrences(ledger, from, addMonths(today, 12), today, billId))
    .filter((item) => !closed(item));
  const initial = items[0];
  const [key, setKey] = useState(initial?.id ?? "");
  const current = items.find((item) => item.id === key);
  function preferred(id?: string, dueDate?: string) {
    const bill = ledger.bills.find((item) => item.id === id);
    const accountId = bill && dueDate ? revisionOn(bill, dueDate)?.details.preferredAccountId : null;
    return options.some(({ value }) => value === accountId) ? accountId! : "";
  }
  const [payer, setPayer] = useState(preferred(initial?.billId, initial?.due));
  const [date, setDate] = useState(today);
  const [amount, setAmount] = useState(initial?.remaining ? inputFromMinor(initial.remaining) : "");
  const [final, setFinal] = useState(false);
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [beforeSnapshotId, setBeforeSnapshotId] = useState("");
  const save = useSave();
  if (!items.length) return <Empty icon="receipt-outline" title="No unpaid bill cycles"
    detail={pinned ? "This cycle is already closed or unavailable." : "Open a bill from the calendar to record a payment against its selected cycle."}
    action={pinned ? "Close" : "Open bills"} onPress={pinned ? close : () => router.replace("/bills")} />;
  if (!options.length) return <Empty icon="wallet-outline" title="No paying account" detail="Add or reactivate the account used for the payment." action="Add account" onPress={() => router.replace("/add-account")} />;
  return <>
    {!pinned ? <Select label="Bill cycle" value={key} onChange={(id) => {
      const item = items.find((value) => value.id === id);
      setKey(id); setPayer(preferred(item?.billId, item?.due)); setAmount(item?.remaining ? inputFromMinor(item.remaining) : ""); setFinal(false); setBeforeSnapshotId("");
    }} options={items.map((item) => ({ value: item.id, label: item.title, detail: displayDate(item.due) }))} /> : null}
    {current ? <Card padded><Row icon="receipt-outline" title={current.title} detail={"Due " + displayDate(current.due)} last />
      <View className="flex-row gap-3"><AmountReview label={current.variable ? "Estimate" : "Expected"} amount={current.expected} /><AmountReview label="Already paid" amount={current.paid} /></View>
      {!current.variable ? <AmountReview label="Outstanding" amount={current.remaining} /> : null}
    </Card> : null}
    <Select label="Paid from" value={payer} options={options} onChange={(value) => { setPayer(value); setBeforeSnapshotId(""); }} placeholder="Choose the account you used" />
    <Input label="Amount paid" value={amount} onChange={setAmount} mode="amount" icon="cash-outline" />
    <Input label="Payment date" value={date} onChange={(value) => { setDate(value); setBeforeSnapshotId(""); }} mode="date" icon="calendar-outline" />
    <CheckInOrder accountId={payer} date={date} value={beforeSnapshotId} onChange={setBeforeSnapshotId} />
    {current?.variable ? <Card><Row icon="checkmark-circle-outline" title="This settles the bill" detail="Confirm when no further payment is due."
      last trailing={<Toggle label="This settles the bill" value={final} onChange={setFinal} />} /></Card> : null}
    <Input label="Payment reference (optional)" value={reference} onChange={setReference} />
    <Input label="Note (optional)" value={note} onChange={setNote} maxLength={500} />
    <Feedback message={save.error} />
    <Button label={save.busy ? "Saving…" : "Record payment"} icon="checkmark" disabled={save.busy} onPress={() => void save.run(async () => {
      const parsed = minorFromText(amount);
      requireThat(current && payer && parsed !== null && parsed > 0, "Choose a bill cycle and paying account, and enter the amount paid.");
      await dispatch({ type: "pay", billId: current.billId, due: current.due, accountId: payer, date, amount: parsed, final, reference, note, beforeSnapshotId, expectedPaid: current.paid });
      close();
    })} />
  </>;
}

export default function PayBill() {
  const { billId, due } = useLocalSearchParams<{ billId?: string; due?: string }>();
  return <RouteSheet title="Record bill payment" subtitle="Log a payment against the account you paid from.">
    {(close) => <Payment billId={billId} due={due} close={close} />}
  </RouteSheet>;
}
