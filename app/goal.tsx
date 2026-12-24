import React, { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { AccountField } from "../components/pickers";
import { AmountField, Button, Card, Field, Notice, Row, Section } from "../components/ui/kit";
import { Page, useMoney } from "../components/ui/screen";
import { Confirm, DateField, useSave } from "../components/ui/sheet";
import { useAppStore } from "../lib/AppStore";
import { formatAmountInput } from "../lib/finance";
import { inputFromMinor, minorFromText } from "../lib/ledger";
import { requireThat } from "../lib/ledger-schema";
import { goalProgress } from "../lib/plan";
import { toast } from "../lib/toast";

export default function GoalPage() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { ledger, date, dispatch } = useAppStore();
  const { money } = useMoney();
  const router = useRouter();
  const save = useSave();
  const goal = ledger.goals.find((item) => item.id === id);
  const [name, setName] = useState(goal?.name ?? "");
  const [target, setTarget] = useState(goal ? formatAmountInput(inputFromMinor(goal.target)) : "");
  const [saved, setSaved] = useState(goal ? formatAmountInput(inputFromMinor(goal.saved)) : "");
  const [accountId, setAccountId] = useState(goal?.accountId ?? null);
  const [due, setDue] = useState(goal?.due ?? null);
  const [removing, setRemoving] = useState(false);
  const input = { name: name.trim() || "Goal", target: minorFromText(target) || 0, due, accountId, saved: accountId ? 0 : minorFromText(saved || "0") ?? 0 };
  const progress = input.target ? goalProgress(ledger, { ...input, id: "" }, date) : null;
  const submit = () => save.run(async () => {
    requireThat(name.trim(), "Give the goal a name.");
    requireThat(input.target, "Enter the amount you want to reach.");
    await dispatch({ type: "save-goal", id: goal?.id, input });
    router.back();
    toast("Goal saved");
  });
  return <Page title={goal ? "Edit goal" : "Add a goal"} error={save.error} footer={<Button label="Save goal" busy={save.busy} onPress={() => void submit()} />}>
    <Section style={{ marginTop: 4, gap: 10 }}><Card>
      <Field label="Name" value={name} onChangeText={setName} maxLength={100} placeholder="For example, Emergency fund" />
      <AmountField label="Amount to reach" value={target} onChange={setTarget} />
      <AccountField label="Follow an account" optional none="No, I will enter it myself" value={accountId} onChange={setAccountId} />
      {accountId ? null : <AmountField label="Saved so far" value={saved} onChange={setSaved} />}
      <DateField label="Reach it by" optional placeholder="No date" value={due} min={date} onChange={setDue} /></Card>
      {progress?.monthly ? <Notice tone="blue" message={`Put away ${money(progress.monthly)} a month to get there in time.`} /> : null}
      {goal ? <Card><Row danger icon="trash-outline" title="Delete goal" onPress={() => setRemoving(true)} /></Card> : null}
    </Section>
    <Confirm open={removing} title="Delete this goal?" message="Your money and accounts do not change." action="Delete" danger onClose={() => setRemoving(false)} onConfirm={async () => { await dispatch({ type: "remove", list: "goals", id: goal!.id }); router.back(); toast("Goal deleted"); }} />
  </Page>;
}
