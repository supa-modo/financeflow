import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { AccountField } from "../components/pickers";
import { newPart, SplitEditor, toSplits, type Part } from "../components/splits";
import { BigAmount, Button, Card, Empty, Field, Notice, Section, T } from "../components/ui/kit";
import { Page, useMoney } from "../components/ui/screen";
import { DateField, useSave } from "../components/ui/sheet";
import { useAppStore } from "../lib/AppStore";
import { displayDate } from "../lib/calendar";
import { inputFromMinor, minorFromText, project } from "../lib/ledger";
import { requireThat } from "../lib/ledger-schema";
import { toast } from "../lib/toast";
import { activeAccounts } from "../lib/view";

/** Enter what an account really holds, or explain a difference that was found earlier. */
export default function CheckIn() {
  const params = useLocalSearchParams<{ accountId?: string; snapshotId?: string }>();
  const { ledger, date, dispatch } = useAppStore();
  const { money } = useMoney();
  const router = useRouter();
  const save = useSave();
  const known = params.snapshotId ? project(ledger, date).snapshots.get(params.snapshotId) : undefined;
  const accounts = useMemo(() => activeAccounts(ledger, date), [ledger, date]);
  const [accountId, setAccountId] = useState<string | null>(params.accountId ?? (accounts.length === 1 ? accounts[0]!.id : null));
  const [amount, setAmount] = useState("");
  const [day, setDay] = useState(date);
  const [note, setNote] = useState("");
  const [parts, setParts] = useState<Part[]>(() => known?.entry.splits.length ? known.entry.splits.map(({ kind, category, amount }) => ({ kind, category, amount: inputFromMinor(amount) })) : [newPart()]);

  const expected = project(ledger, day).balances.get(accountId ?? "") ?? 0;
  const balance = minorFromText(amount);
  const difference = known ? known.variance : balance === null || !accountId ? 0 : balance - expected;

  const submit = () => save.run(async () => {
    if (known) await dispatch({ type: "classify", snapshotId: known.entry.id, variance: known.variance, splits: toSplits(parts, known.variance) });
    else {
      requireThat(accountId, "Choose an account.");
      requireThat(balance !== null, "Enter the balance.");
      await dispatch({ type: "check-in", accountId, date: day, balance, expected, splits: difference ? toSplits(parts, difference) : [], note: note.trim() });
    }
    router.back();
    toast(known ? "Difference explained" : "Balance updated");
  });

  if (!accounts.length && !known) return <Page title="Update a balance"><Section style={{ marginTop: 4 }}><Card><Empty icon="wallet-outline" title="Add an account first" detail="Then you can update its balance here." action="Add an account" onAction={() => router.replace("/edit-account")} /></Card></Section></Page>;
  return <Page title={known ? "Explain the difference" : "Update a balance"} error={save.error} footer={<Button label="Save" busy={save.busy} disabled={!known && (balance === null || !accountId)} onPress={() => void submit()} />}>
    <Section style={{ marginTop: 4, gap: 10 }}>
      {known ? <T>On {displayDate(known.entry.date)} the balance was {money(known.entry.balance)}, but FinanceFlow expected {money(known.expected)}.</T> : <>
        {accountId ? <View><BigAmount key={accountId} label="Balance right now" value={amount} onChange={setAmount} autoFocus /><T center v="meta" style={{ marginTop: -6, marginBottom: 6 }}>FinanceFlow expects {money(expected)}</T></View> : null}
        <Card>
          <AccountField value={accountId} onChange={setAccountId} />
          <DateField label="Date of this balance" value={day} onChange={setDay} max={date} />
          <Field label="Note" optional value={note} onChangeText={setNote} multiline maxLength={500} />
        </Card>
      </>}
      {difference ? <>
        <Notice tone={difference > 0 ? "green" : "amber"} icon={difference > 0 ? "arrow-up-circle" : "arrow-down-circle"} message={`${money(Math.abs(difference))} ${difference > 0 ? "more" : "less"} than expected. What was it?`} />
        <SplitEditor parts={parts} onChange={setParts} difference={difference} money={money} />
      </> : balance !== null && accountId && !known ? <Notice tone="green" message="This matches what FinanceFlow expected." /> : null}
    </Section>
  </Page>;
}
