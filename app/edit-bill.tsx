import React, { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useAppStore } from "../lib/AppStore";
import { billCategories, currentRevision, repeatNames } from "../lib/bills";
import { inputFromMinor, minorFromText } from "../lib/ledger";
import { requireThat, type BillInput } from "../lib/ledger-schema";
import { useAccountOptions } from "../components/finance/ledger-forms";
import { Button, Card, Feedback, Input, Row, Screen, Select, Toggle, useSave } from "../components/finance/workspace";

export default function BillForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const { ledger, date, dispatch } = useAppStore();
  const bill = ledger.bills.find((item) => item.id === id);
  const existing = bill ? currentRevision(bill).details : null;
  const options = useAccountOptions();
  const [draft, setDraft] = useState<BillInput>(existing ?? {
    name: "", category: "Utilities", note: "", reference: "", expected: 0, variable: false, firstDue: date,
    end: null, repeat: "monthly", intervalDays: 30, reminders: [7, 1, 0], preferredAccountId: null,
  });
  const [amount, setAmount] = useState(existing ? inputFromMinor(existing.expected) : "");
  const [offsets, setOffsets] = useState(draft.reminders.join(", "));
  const [interval, setInterval] = useState(String(draft.intervalDays));
  const save = useSave();
  const patch = (update: Partial<BillInput>) => setDraft((value) => ({ ...value, ...update }));
  const preferred = ledger.accounts.find((account) => account.id === draft.preferredAccountId && account.archived);
  return <Screen title={existing ? "Edit recurring bill" : "Add recurring bill"} subtitle={existing ? "Changes apply to future cycles" : "Plan a regular household payment"}>
    <Card padded>
      <Input label="Bill name" value={draft.name} onChange={(name) => patch({ name })} placeholder="e.g. Home internet" icon="receipt-outline" />
      <Select label="Category" value={draft.category} onChange={(category) => patch({ category })}
        options={[...new Set([...billCategories, ...ledger.categories, draft.category])].map((label) => ({ value: label, label }))} />
      <Input label="Expected amount" value={amount} onChange={setAmount} mode="amount" icon="cash-outline" />
      <Select label="Preferred paying account" value={draft.preferredAccountId ?? ""} onChange={(value) => patch({ preferredAccountId: value || null })}
        options={[{ value: "", label: "Choose at payment time" }, ...options, ...(preferred ? [{ value: preferred.id, label: preferred.name + " (inactive)" }] : [])]} />
      <Input label="Provider or reference (optional)" value={draft.reference} onChange={(reference) => patch({ reference })} />
      <Input label="Note (optional)" value={draft.note} onChange={(note) => patch({ note })} maxLength={500} />
    </Card>
    <Card><Row title="Variable amount" icon="analytics-outline" detail="Mark each cycle paid when the actual bill is settled." last
      trailing={<Toggle label="Variable amount" value={draft.variable} onChange={(variable) => patch({ variable })} />} /></Card>
    <Card padded>
      <Select label="Repeat" value={draft.repeat} onChange={(repeat) => patch({ repeat: repeat as BillInput["repeat"] })}
        options={Object.entries(repeatNames).map(([value, label]) => ({ value, label }))} />
      {draft.repeat === "custom" ? <Input label="Repeat every N days" value={interval} onChange={setInterval} mode="number" maxLength={3} /> : null}
      <Input label="First due date" value={draft.firstDue} onChange={(firstDue) => patch({ firstDue })} mode="date" icon="calendar-outline" />
      <Input label="End date (optional)" value={draft.end ?? ""} onChange={(end) => patch({ end: end || null })} mode="date" icon="calendar-outline" />
      <Input label="Reminder days before due" value={offsets} onChange={setOffsets} maxLength={35} icon="notifications-outline" hint="Enter comma-separated offsets from 0 to 60. Use 0 for the due date or leave blank for no reminders." />
    </Card>
    <Feedback message={save.error} />
    <Button label={save.busy ? "Saving…" : existing ? "Save schedule" : "Create recurring bill"} disabled={save.busy} icon="checkmark" onPress={() => void save.run(async () => {
      const expected = minorFromText(amount);
      const reminders = offsets.trim() ? [...new Set(offsets.split(",").map((day) => /^\d+$/.test(day.trim()) ? Number(day.trim()) : NaN))] : [];
      requireThat(!!draft.name.trim() && expected !== null && expected > 0, "Enter a bill name and an expected amount.");
      requireThat(reminders.length <= 8 && reminders.every((day) => Number.isInteger(day) && day >= 0 && day <= 60), "Enter up to eight reminder offsets between 0 and 60.");
      const intervalDays = draft.repeat === "custom" ? Number(interval) : 30;
      requireThat(Number.isInteger(intervalDays) && intervalDays >= 1 && intervalDays <= 365, "Set a repeat interval between 1 and 365 days.");
      const created = await dispatch({ type: "save-bill", billId: id, input: { ...draft, expected, reminders, intervalDays } });
      if (id && router.canGoBack()) router.back();
      else router.replace({ pathname: "/bill", params: { id: id ?? created } });
    })} />
  </Screen>;
}
