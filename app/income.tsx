import React, { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { AccountField } from "../components/pickers";
import { AmountField, Button, Card, Field, Row, Section } from "../components/ui/kit";
import { Page } from "../components/ui/screen";
import { Confirm, useSave } from "../components/ui/sheet";
import { useAppStore } from "../lib/AppStore";
import { formatAmountInput } from "../lib/finance";
import { inputFromMinor, minorFromText } from "../lib/ledger";
import { requireThat } from "../lib/ledger-schema";
import { toast } from "../lib/toast";

export default function IncomePage() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { ledger, dispatch } = useAppStore();
  const router = useRouter();
  const save = useSave();
  const income = ledger.incomes.find((item) => item.id === id);
  const [name, setName] = useState(income?.name ?? (ledger.incomes.length ? "" : "Salary"));
  const [amount, setAmount] = useState(income ? formatAmountInput(inputFromMinor(income.expected)) : "");
  const [accountId, setAccountId] = useState(income?.accountId ?? null);
  const [day, setDay] = useState(String(income?.day ?? 28));
  const [removing, setRemoving] = useState(false);
  const submit = () => save.run(async () => {
    const expected = minorFromText(amount);
    const on = Number(day);
    requireThat(name.trim(), "Give the income a name.");
    requireThat(expected, "Enter the monthly amount.");
    requireThat(on >= 1 && on <= 31, "Enter a day between 1 and 31.");
    requireThat(!ledger.incomes.some((item) => item.id !== id && item.name.toLowerCase() === name.trim().toLowerCase()), "You already have an income with this name.");
    await dispatch({ type: "save-income", id: income?.id, input: { name: name.trim(), expected, accountId, day: on } });
    router.back();
    toast("Income saved");
  });
  return <Page title={income ? "Edit income" : "Add an income"} error={save.error} footer={<Button label="Save income" busy={save.busy} onPress={() => void submit()} />}>
    <Section style={{ marginTop: 4, gap: 10 }}><Card>
      <Field label="Name" value={name} onChangeText={setName} maxLength={60} placeholder="For example, Salary" hint="Money in filed under this name counts as received." />
      <AmountField label="Amount each month" value={amount} onChange={setAmount} />
      <Field label="Day of the month it arrives" value={day} onChangeText={(text) => setDay(text.replace(/\D/g, ""))} keyboardType="number-pad" maxLength={2} />
      <AccountField label="Arrives in" optional none="Not chosen" value={accountId} onChange={setAccountId} /></Card>
      {income ? <Card><Row danger icon="trash-outline" title="Delete income" onPress={() => setRemoving(true)} /></Card> : null}
    </Section>
    <Confirm open={removing} title="Delete this income?" message="Bills and budgets it pays for stay, but will not be covered by any income." action="Delete" danger onClose={() => setRemoving(false)} onConfirm={async () => { await dispatch({ type: "remove", list: "incomes", id: income!.id }); router.back(); toast("Income deleted"); }} />
  </Page>;
}
