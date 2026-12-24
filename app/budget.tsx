import React, { useMemo, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { CategoryField, IncomeField } from "../components/pickers";
import { AmountField, Button, Card, Notice, Press, Row, Section, T } from "../components/ui/kit";
import { Page, useMoney } from "../components/ui/screen";
import { Confirm, useSave } from "../components/ui/sheet";
import { useAppStore } from "../lib/AppStore";
import { addMonths, monthStart } from "../lib/calendar";
import { formatAmountInput } from "../lib/finance";
import { inputFromMinor, minorFromText } from "../lib/ledger";
import { requireThat } from "../lib/ledger-schema";
import { monthEnd, movementsBetween, spendingByCategory } from "../lib/plan";
import { toast } from "../lib/toast";

export default function BudgetPage() {
  const { id, category: given } = useLocalSearchParams<{ id?: string; category?: string }>();
  const { ledger, date, dispatch } = useAppStore();
  const { money } = useMoney();
  const router = useRouter();
  const save = useSave();
  const budget = ledger.budgets.find((item) => item.id === id);
  const [category, setCategory] = useState(budget?.category ?? given ?? "");
  const [limit, setLimit] = useState(budget ? formatAmountInput(inputFromMinor(budget.limit)) : "");
  const [incomeId, setIncomeId] = useState(budget ? budget.incomeId : ledger.incomes.length === 1 ? ledger.incomes[0]!.id : null);
  const [removing, setRemoving] = useState(false);
  const usual = useMemo(() => {
    if (!category) return 0;
    const months = [1, 2, 3].map((back) => addMonths(monthStart(date), -back)).map((month) => spendingByCategory(movementsBetween(ledger, month, monthEnd(month), date)).find(({ label }) => label === category)?.amount ?? 0).filter(Boolean);
    return months.length ? Math.round(months.reduce((sum, value) => sum + value, 0) / months.length / 100) * 100 : 0;
  }, [ledger, category, date]);
  const submit = () => save.run(async () => {
    const amount = minorFromText(limit);
    requireThat(category, "Choose a category.");
    requireThat(amount, "Enter a monthly limit.");
    await dispatch({ type: "save-budget", id: budget?.id, input: { category, limit: amount, incomeId, accountId: null } });
    router.back();
    toast("Budget saved");
  });
  return <Page title={budget ? "Edit budget" : "Add a budget"} error={save.error} footer={<Button label="Save budget" busy={save.busy} onPress={() => void submit()} />}>
    <Section style={{ marginTop: 4, gap: 10 }}>
      <Card>
        <CategoryField kind="out" value={category} onChange={setCategory} />
        <AmountField label="Monthly limit" value={limit} onChange={setLimit} />
        <IncomeField value={incomeId} onChange={setIncomeId} />
      </Card>
      {usual ? <Press onPress={() => setLimit(formatAmountInput(inputFromMinor(usual)))}><Notice tone="blue" icon="sparkles" message={`You usually spend ${money(usual)} a month on this. Tap to use it.`} /></Press> : null}
      {ledger.bills.some((bill) => bill.revisions.at(-1)!.details.category === category && bill.revisions.at(-1)!.status === "active") ? <T v="meta" style={{ paddingHorizontal: 2 }}>Bills in this category count towards the budget when you pay them, and are also listed on their own in your income plan.</T> : null}
      {budget ? <Card><Row danger icon="trash-outline" title="Delete budget" onPress={() => setRemoving(true)} /></Card> : null}
    </Section>
    <Confirm open={removing} title="Delete this budget?" message="Your spending stays. Only the limit goes." action="Delete" danger onClose={() => setRemoving(false)} onConfirm={async () => { await dispatch({ type: "remove", list: "budgets", id: budget!.id }); router.back(); toast("Budget deleted"); }} />
  </Page>;
}
