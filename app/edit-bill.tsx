import React, { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { AccountField, CategoryField, IncomeField } from "../components/pickers";
import { AmountField, Button, Chip, Field, Notice, Press, Section, T, Toggle } from "../components/ui/kit";
import { Page } from "../components/ui/screen";
import { DateField, useSave } from "../components/ui/sheet";
import { useAppStore } from "../lib/AppStore";
import { currentRevision, repeatNames } from "../lib/bills";
import { formatAmountInput } from "../lib/finance";
import { success } from "../lib/haptics";
import { inputFromMinor, minorFromText } from "../lib/ledger";
import { repeats, requireThat, type BillInput } from "../lib/ledger-schema";
import { requestReminderPermission } from "../lib/reminders";
import { colors } from "../lib/theme";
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
    success();
    router.back();
    toast(bill ? "Bill saved" : "Bill added");
  });

  return <Page title={bill ? "Edit bill" : "Add a bill"} error={save.error} footer={<Button label={bill ? "Save changes" : "Add bill"} busy={save.busy} onPress={() => void submit()} />}>
    <Section style={{ marginTop: 6, gap: 18 }}>
      {bill ? <Notice tone="blue" message="Changes apply to bills due from tomorrow. Earlier ones stay as they were." /> : null}
      <Field label="Name" value={draft.name} onChangeText={(name) => set({ name })} maxLength={100} placeholder="For example, Rent" autoFocus={!bill} />
      <AmountField label="Amount" value={amount} onChange={setAmount} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ flex: 1 }}><T v="label">The amount changes each time</T><T v="meta">For bills such as electricity. The amount above is your estimate.</T></View>
        <Toggle label="The amount changes each time" value={draft.variable} onChange={(variable) => set({ variable })} />
      </View>
      <CategoryField kind="out" value={draft.category} onChange={(category) => set({ category })} />
      <View><T v="label" style={{ marginBottom: 8 }}>How often</T><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{repeats.map((repeat) => <Chip key={repeat} label={repeat === "custom" ? "Every few days" : repeatNames[repeat]} on={draft.repeat === repeat} onPress={() => set({ repeat })} />)}</View></View>
      {draft.repeat === "custom" ? <Field label="Days between bills" value={every} onChangeText={(text) => setEvery(text.replace(/\D/g, ""))} keyboardType="number-pad" maxLength={3} /> : null}
      <DateField label={bill ? "First due date" : "Next due date"} value={draft.firstDue} onChange={(firstDue) => set({ firstDue })} />
      <View>
        <DateField label="Last due date" optional placeholder="Never ends" value={draft.end} min={draft.firstDue} onChange={(end) => set({ end })} />
        {draft.end ? <Press hitSlop={8} style={{ marginTop: 6 }} onPress={() => set({ end: null })}><T v="label" color={colors.primary}>Never ends</T></Press> : null}
      </View>
      <IncomeField value={draft.incomeId} onChange={(incomeId) => set({ incomeId })} />
      <AccountField label="Usually paid from" optional none="Not chosen" value={draft.preferredAccountId} onChange={(preferredAccountId) => set({ preferredAccountId })} />
      <View><T v="label" style={{ marginBottom: 8 }}>Remind me</T><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{DAYS.map(([day, label]) => { const on = draft.reminders.includes(day); return <Chip key={day} label={label} on={on} onPress={() => set({ reminders: on ? draft.reminders.filter((item) => item !== day) : [...draft.reminders, day] })} />; })}</View></View>
      <Field label="Account number or paybill name" optional value={draft.reference} onChangeText={(reference) => set({ reference })} maxLength={100} hint="When a payment message contains this, the bill is marked as paid for you." />
      <Field label="Note" optional value={draft.note} onChangeText={(note) => set({ note })} multiline maxLength={500} />
    </Section>
  </Page>;
}
