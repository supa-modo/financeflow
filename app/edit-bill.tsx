import React, { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { AccountField, CategoryField, IncomeField } from "../components/pickers";
import { AmountField, Button, Caption, Card, Cell, Chip, Chips, Field, Notice, OnWhite, Row, Section, ToggleRow } from "../components/ui/kit";
import { Page } from "../components/ui/screen";
import { DateField, useSave } from "../components/ui/sheet";
import { useAppStore } from "../lib/AppStore";
import { currentRevision, repeatNames } from "../lib/bills";
import { formatAmountInput } from "../lib/finance";
import { inputFromMinor, minorFromText } from "../lib/ledger";
import { repeats, requireThat, type BillInput } from "../lib/ledger-schema";
import { requestReminderPermission } from "../lib/reminders";
import { toast } from "../lib/toast";

const DAYS = [[0, "On the day"], [1, "1 day before"], [3, "3 days before"], [7, "A week before"]] as const;

export default function EditBill() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { ledger, date, dispatch } = useAppStore();
  const router = useRouter();
  const save = useSave();
  const bill = ledger.bills.find((item) => item.id === id);
  const [draft, setDraft] = useState<BillInput>(() => bill ? currentRevision(bill).details : {
    name: "", category: "", note: "", reference: "", preferredAccountId: null, expected: 1, variable: false, firstDue: date, end: null, repeat: "monthly", intervalDays: 30, reminders: [1], incomeId: ledger.incomes.length === 1 ? ledger.incomes[0]!.id : null,
  });
  const [amount, setAmount] = useState(bill ? formatAmountInput(inputFromMinor(draft.expected)) : "");
  const [every, setEvery] = useState(String(draft.intervalDays));
  const set = (change: Partial<BillInput>) => setDraft((current) => ({ ...current, ...change }));

  const submit = () => save.run(async () => {
    const expected = minorFromText(amount);
    requireThat(draft.name.trim(), "Give the bill a name.");
    requireThat(expected, "Enter the amount.");
    requireThat(draft.category, "Choose a category.");
    requireThat(draft.repeat !== "custom" || (Number(every) >= 1 && Number(every) <= 365), "Enter between 1 and 365 days.");
    if (draft.reminders.length && !ledger.profile.reminders && (await requestReminderPermission())) await dispatch({ type: "profile", updates: { reminders: true } });
    await dispatch({ type: "save-bill", billId: bill?.id, input: { ...draft, name: draft.name.trim(), note: draft.note.trim(), reference: draft.reference.trim(), expected, intervalDays: Math.round(Number(every)) || 30 } });
    router.back();
    toast(bill ? "Bill saved" : "Bill added");
  });

  return <Page title={bill ? "Edit bill" : "Add a bill"} error={save.error} footer={<Button label={bill ? "Save changes" : "Add bill"} busy={save.busy} onPress={() => void submit()} />}>
    <Section style={{ marginTop: 4, gap: 10 }}>
      {bill ? <Notice tone="blue" message="Changes apply to bills due from tomorrow. Earlier ones stay as they were." /> : null}
      <Card>
        <Field label="Name" value={draft.name} onChangeText={(name) => set({ name })} maxLength={100} placeholder="For example, Rent" autoFocus={!bill} />
        <AmountField label="Amount" value={amount} onChange={setAmount} />
        <CategoryField kind="out" value={draft.category} onChange={(category) => set({ category })} />
        <ToggleRow title="The amount changes each time" detail="For bills such as electricity. The amount above is your estimate." value={draft.variable} onChange={(variable) => set({ variable })} />
      </Card>
    </Section>
    <Section title="When it is due"><Card>
      <Cell><Caption>How often</Caption><OnWhite value={true}><Chips>{repeats.map((repeat) => <Chip key={repeat} label={repeat === "custom" ? "Every few days" : repeatNames[repeat]} on={draft.repeat === repeat} onPress={() => set({ repeat })} />)}</Chips></OnWhite></Cell>
      {draft.repeat === "custom" ? <Field label="Days between bills" value={every} onChangeText={(text) => setEvery(text.replace(/\D/g, ""))} keyboardType="number-pad" maxLength={3} /> : null}
      <DateField label={bill ? "First due date" : "Next due date"} value={draft.firstDue} onChange={(firstDue) => set({ firstDue })} />
      <DateField label="Last due date" optional placeholder="Never ends" value={draft.end} min={draft.firstDue} onChange={(end) => set({ end })} />
      {draft.end ? <Row title="Never ends" icon="infinite-outline" onPress={() => set({ end: null })} /> : null}
      <Cell><Caption>Remind me</Caption><OnWhite value={true}><Chips>{DAYS.map(([day, label]) => { const on = draft.reminders.includes(day); return <Chip key={day} label={label} on={on} onPress={() => set({ reminders: on ? draft.reminders.filter((item) => item !== day) : [...draft.reminders, day] })} />; })}</Chips></OnWhite></Cell>
    </Card></Section>
    <Section title="How you pay it"><Card>
      <IncomeField value={draft.incomeId} onChange={(incomeId) => set({ incomeId })} />
      <AccountField label="Usually paid from" optional none="Not chosen" value={draft.preferredAccountId} onChange={(preferredAccountId) => set({ preferredAccountId })} />
      <Field label="Account number or paybill name" optional value={draft.reference} onChangeText={(reference) => set({ reference })} maxLength={100} hint="A payment message with this marks the bill as paid." />
      <Field label="Note" optional value={draft.note} onChangeText={(note) => set({ note })} multiline maxLength={500} />
    </Card></Section>
  </Page>;
}
