import React, { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useAppStore } from "../lib/AppStore";
import { classificationNames, project } from "../lib/ledger";
import { displayDate, validDay } from "../lib/calendar";
import { Button, Card, Empty, Feedback, IconButton, Input, MovementRow, Row, Screen, Select, useMoney } from "../components/finance/workspace";

export default function Activity() {
  const router = useRouter();
  const { initialKind } = useLocalSearchParams<{ initialKind?: string }>();
  const { ledger, date } = useAppStore();
  const money = useMoney();
  const [kind, setKind] = useState(initialKind ?? "all");
  const [account, setAccount] = useState("");
  const [category, setCategory] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [limit, setLimit] = useState(30);
  const all = project(ledger, date).movements;
  const invalid = (from && !validDay(from)) || (to && !validDay(to)) || (from && to && from > to);
  const voided = kind !== "voided" || invalid ? [] : ledger.entries
    .filter((entry) => entry.voidedOn && (!account || entry.accountId === account || (entry.type === "transfer" && entry.toId === account))
      && (!from || entry.date >= from) && (!to || entry.date <= to))
    .sort((left, right) => right.date.localeCompare(left.date));
  const filtered = invalid ? [] : all.filter((item) => (kind === "all" || item.kind === kind)
    && (!account || item.accountId === account || item.toId === account) && (!category || item.category === category)
    && (!from || item.date >= from) && (!to || item.date <= to));
  return <Screen title="Activity" subtitle="Transactions and check-in adjustments"
    action={<IconButton icon="add" label="Record activity" onPress={() => router.push("/record-activity")} />}>
    <Card padded>
      <Select label="Type" value={kind} onChange={(value) => { setKind(value); setLimit(30); }} options={[{ value: "all", label: "All activity" }, ...Object.entries(classificationNames).map(([value, label]) => ({ value, label })), { value: "transfer", label: "Transfer" }, { value: "bill", label: "Bill payment" }, { value: "voided", label: "Voided entries" }]} />
      <Select label="Account" value={account} onChange={setAccount} options={[{ value: "", label: "All accounts" }, ...ledger.accounts.map(({ id, name }) => ({ value: id, label: name }))]} />
      {kind !== "voided" ? <Select label="Category" value={category} onChange={setCategory} options={[{ value: "", label: "All categories" }, ...[...new Set(all.map((item) => item.category).filter(Boolean))].sort().map((value) => ({ value, label: value }))]} /> : null}
      <Input label="From date (optional)" value={from} onChange={setFrom} mode="date" icon="calendar-outline" />
      <Input label="To date (optional)" value={to} onChange={setTo} mode="date" icon="calendar-outline" />
      <Feedback message={invalid ? "Enter a valid date range in YYYY-MM-DD format." : ""} />
    </Card>
    {kind === "voided" ? voided.length ? <>
      <Card>{voided.slice(0, limit).map((entry, index) => <Row key={entry.id} icon="ban-outline"
        title={entry.type === "payment" ? entry.occurrence.title : ledger.accounts.find((item) => item.id === entry.accountId)?.name ?? "Account"}
        detail={displayDate(entry.date) + " · Voided"} value={money(entry.type === "snapshot" ? entry.balance : entry.amount)}
        onPress={() => router.push({ pathname: "/activity-detail", params: { entryId: entry.id } })} last={index === Math.min(limit, voided.length) - 1} />)}</Card>
      {voided.length > limit ? <Button secondary label="Show more entries" onPress={() => setLimit(limit + 30)} /> : null}
    </> : <Empty icon="ban-outline" title="No matching voided entries" detail="Records you void stay available here for review." /> : filtered.length ? <>
      <Card>{filtered.slice(0, limit).map((item, index) => <MovementRow key={item.id} item={item} accountId={account || undefined}
        onPress={() => router.push({ pathname: "/activity-detail", params: { id: item.id } })} last={index === Math.min(limit, filtered.length) - 1} />)}</Card>
      {filtered.length > limit ? <Button secondary label="Show more activity" onPress={() => setLimit(limit + 30)} /> : null}
    </> : <Empty icon="list-outline" title={all.length ? "No matching activity" : "No activity yet"} detail={all.length ? "Change the dates or filters to see more results." : "Record a movement or check in with a new balance to start your history."} />}
  </Screen>;
}
