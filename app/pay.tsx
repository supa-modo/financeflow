import React, { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { AccountField } from "../components/pickers";
import { BigAmount, Button, Card, Empty, Field, Notice, Section, T, Toggle } from "../components/ui/kit";
import { Page, useMoney } from "../components/ui/screen";
import { DateField, useSave } from "../components/ui/sheet";
import { useAppStore } from "../lib/AppStore";
import { closed, currentRevision, occurrences } from "../lib/bills";
import { displayDate } from "../lib/calendar";
import { formatAmountInput } from "../lib/finance";
import { success } from "../lib/haptics";
import { inputFromMinor, minorFromText } from "../lib/ledger";
import { requireThat } from "../lib/ledger-schema";
import { toast } from "../lib/toast";
import { activeAccounts } from "../lib/view";

export default function Pay() {
  const { billId = "", due = "" } = useLocalSearchParams<{ billId: string; due: string }>();
  const { ledger, date, dispatch } = useAppStore();
  const { money } = useMoney();
  const router = useRouter();
  const save = useSave();
  const bill = ledger.bills.find(({ id }) => id === billId);
  const item = occurrences(ledger, due, due, date, billId)[0];
  const accounts = activeAccounts(ledger, date);
  const [amount, setAmount] = useState(item ? formatAmountInput(inputFromMinor(item.remaining)) : "");
  const [accountId, setAccountId] = useState<string | null>(() => { const usual = bill && currentRevision(bill).details.preferredAccountId; return accounts.some(({ id }) => id === usual) ? usual! : accounts.length === 1 ? accounts[0]!.id : null; });
  const [day, setDay] = useState(date);
  const [reference, setReference] = useState("");
  const [final, setFinal] = useState(true);
  const [counted, setCounted] = useState(false);
  if (!item || closed(item)) return <Page title="Pay a bill"><Section><Card><Empty icon="checkmark-done-outline" title="Nothing to pay" detail="This bill is already settled." action="Go back" onAction={() => router.back()} /></Card></Section></Page>;
  const minor = minorFromText(amount) ?? 0;
  const account = accounts.find(({ id }) => id === accountId);
  const checkIn = ledger.entries.findLast((entry) => entry.type === "snapshot" && !entry.opening && !entry.voidedOn && entry.accountId === accountId && entry.date === day)?.id;

  const submit = () => save.run(async () => {
    requireThat(minor > 0, "Enter an amount.");
    requireThat(accountId, "Choose an account.");
    const id = await dispatch({ type: "pay", billId, due, accountId, date: day, amount: minor, final: item.variable ? final : minor === item.remaining, note: "", reference: reference.trim(), expectedPaid: item.paid, beforeSnapshotId: counted ? checkIn : undefined });
    success();
    router.back();
    toast(item.title + " payment saved", { label: "Undo", run: () => void dispatch({ type: "void-entry", entryId: id }).catch(() => toast("This can no longer be undone.")) });
  });
  return <Page title={"Pay " + item.title} error={save.error} footer={<Button label="Mark as paid" busy={save.busy} disabled={!minor} onPress={() => void submit()} />}>
    <Section style={{ marginTop: 6, gap: 16 }}>
      <BigAmount value={amount} onChange={setAmount} label={"Due " + displayDate(item.due)} />
      {!item.variable && minor > 0 && minor < item.remaining ? <Notice tone="amber" message={`${money(item.remaining - minor)} will still be due.`} /> : null}
      {account && day === date && minor > account.balance ? <Notice tone="amber" message={`${account.name} shows ${money(account.balance)}. Update its balance first if it holds more.`} /> : null}
      <AccountField label="Paid from" value={accountId} onChange={setAccountId} />
      <DateField label="Paid on" value={day} onChange={(next) => { setDay(next); setCounted(false); }} max={date} />
      {item.variable ? <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}><View style={{ flex: 1 }}><T v="label">This settles the bill</T><T v="meta">Turn off if you will pay more later.</T></View><Toggle label="This settles the bill" value={final} onChange={setFinal} /></View> : null}
      {checkIn ? <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}><View style={{ flex: 1 }}><T v="label">Already in the balance I entered that day</T><T v="meta">Turn on if you paid before updating the balance.</T></View><Toggle label="Already in the balance" value={counted} onChange={setCounted} /></View> : null}
      <Field label="Reference" optional value={reference} onChangeText={setReference} maxLength={100} autoCapitalize="characters" placeholder="For example, the M-Pesa code" />
    </Section>
  </Page>;
}
