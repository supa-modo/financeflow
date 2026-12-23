import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useAppStore } from "../../lib/AppStore";
import { ACCOUNT_TYPES } from "../../lib/finance";
import { displayDate, validDay } from "../../lib/calendar";
import { classificationNames, defaultCategories, inputFromMinor, minorFromText, project } from "../../lib/ledger";
import { requireThat, type Classification, type Snapshot, type Split } from "../../lib/ledger-schema";
import { Button, Card, Empty, Feedback, Heading, IconButton, Input, Select, useMoney, useSave } from "./workspace";
import { Text } from "../Text";

export const noteInputLimit = 500;
export function useAccountOptions() {
  const { accounts } = useAppStore();
  const money = useMoney();
  return accounts.map((account) => ({ value: account.id, label: account.name, detail: money(Math.round(account.balance * 100)), icon: ACCOUNT_TYPES[account.type].icon }));
}

export function AmountReview({ label, amount, signed = false }: { label: string; amount: number; signed?: boolean }) {
  const money = useMoney();
  return <View className="flex-1 gap-1"><Text className="text-xs text-muted">{label}</Text><Text selectable className="text-base font-bold text-ink">{money(amount, signed)}</Text></View>;
}

export function CheckInOrder({ accountId, date, value, onChange, label = "Order on this date" }: {
  accountId: string; date: string; value: string; onChange: (value: string) => void; label?: string;
}) {
  const { ledger } = useAppStore();
  const money = useMoney();
  const snapshots = ledger.entries.filter((entry): entry is Snapshot => entry.type === "snapshot" && !entry.opening
    && !entry.voidedOn && entry.date === date && entry.accountId === accountId);
  if (!snapshots.length) return null;
  return <Select label={label} value={value} onChange={onChange}
    options={[{ value: "", label: "After the recorded check-ins" }, ...snapshots.map((entry, index) => ({
      value: entry.id, label: "Already included in this check-in",
      detail: "Check-in " + (index + 1) + " · " + money(entry.balance),
    }))]} />;
}

type DraftSplit = { kind: Classification; amount: string; category: string };

function SplitFields({ variance, splitMode, setSplitMode, rows, setRows }: {
  variance: number; splitMode: boolean; setSplitMode: (value: boolean) => void;
  rows: DraftSplit[]; setRows: (value: DraftSplit[]) => void;
}) {
  const { ledger } = useAppStore();
  const options = [...new Set([...defaultCategories, ...ledger.categories])].map((label) => ({ value: label, label }));
  const suggested: Classification = variance < 0 ? "expense" : "money-in";
  const kinds: Classification[] = [suggested, "investment", "correction", "unclassified"];
  function change(index: number, patch: Partial<DraftSplit>) {
    setRows(rows.map((item, position) => position === index ? { ...item, ...patch } : item));
  }
  return <>
    <View className="flex-row items-center justify-between gap-2">
      <Heading>{splitMode ? "Split the difference" : "Classify the difference"}</Heading>
      <Button secondary label={splitMode ? "Use one" : "Split"} onPress={() => {
        setSplitMode(!splitMode);
        setRows([{ kind: rows[0]?.kind ?? suggested, amount: "", category: rows[0]?.category ?? "" }, ...(!splitMode ? [{ kind: suggested, amount: "", category: "" }] : [])]);
      }} />
    </View>
    {rows.map((row, index) => <Card key={index} padded>
      {splitMode ? <View className="flex-row items-center justify-between"><Heading>Part {index + 1}</Heading>
        {rows.length > 2 ? <IconButton label={"Remove part " + (index + 1)} icon="trash-outline" onPress={() => setRows(rows.filter((_, position) => position !== index))} /> : null}
      </View> : null}
      <Select label="Type" value={kinds.includes(row.kind) ? row.kind : suggested} onChange={(value) => change(index, { kind: value as Classification, category: "" })}
        options={kinds.map((kind) => ({ value: kind, label: classificationNames[kind] }))} />
      {row.kind !== "unclassified" ? <Select label="Category" value={row.category} onChange={(value) => change(index, { category: value })}
        options={[{ value: "", label: "No category" }, ...options]} /> : null}
      {splitMode ? <Input label="Amount" value={row.amount} onChange={(amount) => change(index, { amount })} mode="amount" icon="cash-outline" /> : null}
    </Card>)}
    {splitMode && rows.length < 20 ? <Button secondary label="Add split" icon="add" onPress={() => setRows([...rows, { kind: suggested, amount: "", category: "" }])} /> : null}
  </>;
}

export function CheckInForm({ initialAccount, snapshotId, close }: { initialAccount?: string; snapshotId?: string; close: () => void }) {
  const { ledger, date: today, dispatch } = useAppStore();
  const router = useRouter();
  const options = useAccountOptions();
  const history = snapshotId ? project(ledger, today) : undefined;
  const original = snapshotId ? history?.snapshots.get(snapshotId) : undefined;
  const existingRows = history?.movements.filter((item) => item.snapshotId === snapshotId).reverse()
    .map(({ kind, amount, category }) => ({ kind: kind as Classification, amount: inputFromMinor(Math.abs(amount)), category })) ?? [];
  const [accountId, setAccount] = useState(original?.entry.accountId ?? initialAccount ?? options[0]?.value ?? "");
  const [date, setDate] = useState(original?.entry.date ?? today);
  const [value, setValue] = useState(original ? inputFromMinor(original.entry.balance) : "");
  const [note, setNote] = useState("");
  const [splitMode, setSplitMode] = useState(existingRows.length > 1);
  const [rows, setRows] = useState<DraftSplit[]>(existingRows);
  const save = useSave();
  const parsed = minorFromText(value);
  const projection = validDay(date) ? project(ledger, date) : null;
  const expected = original?.expected ?? projection?.balances.get(accountId) ?? 0;
  const variance = parsed === null ? 0 : parsed - expected;
  const verified = projection?.last.get(accountId);
  const suggested: Classification = variance < 0 ? "expense" : "money-in";
  const draft: DraftSplit[] = rows.length ? rows : [{ kind: snapshotId ? "unclassified" : suggested, amount: "", category: "" }];
  const signedDraft = draft.map((row) => row.kind === "expense" && variance > 0 || row.kind === "money-in" && variance < 0
    ? { ...row, kind: suggested as Classification, category: "" } : row);
  if (snapshotId && (!original || original.entry.opening || !variance)) return <Empty icon="checkmark-circle-outline" title="Nothing to classify" detail="This check-in has no outstanding difference." />;
  if (!snapshotId && !options.length) return <Empty icon="wallet-outline" title="Add an account first" detail="A balance check-in belongs to a money account." action="Add account" onPress={() => router.replace("/add-account")} />;
  return <>
    {snapshotId ? <Text className="text-sm text-muted">{ledger.accounts.find((account) => account.id === accountId)?.name} · {displayDate(date)}</Text> : <>
      <Select label="Account" value={accountId} onChange={setAccount} options={options} />
      <Input label="Observed balance" value={value} onChange={setValue} mode="amount" icon="cash-outline" />
      <Input label="Effective date" value={date} onChange={setDate} mode="date" icon="calendar-outline" hint="Use YYYY-MM-DD for a balance from an earlier date." />
    </>}
    <Card padded>
      <View className="flex-row gap-3"><AmountReview label="Expected balance" amount={expected} /><AmountReview label="Difference" amount={variance} signed /></View>
      {verified && !snapshotId ? <Text className="text-xs leading-4 text-muted">Previous check-in on {displayDate(verified.date)}. Expected balance includes activity recorded since then.</Text> : null}
    </Card>
    {variance ? <SplitFields variance={variance} splitMode={splitMode} setSplitMode={setSplitMode} rows={signedDraft} setRows={setRows} /> : null}
    {!snapshotId ? <Input label="Note (optional)" value={note} onChange={setNote} maxLength={noteInputLimit} /> : null}
    <Feedback message={save.error} />
    <Button label={save.busy ? "Saving…" : snapshotId ? "Save classification" : "Save check-in"} disabled={save.busy} icon="checkmark" onPress={() => void save.run(async () => {
      requireThat(parsed !== null, "Enter the observed balance.");
      const splits: Split[] = variance ? signedDraft.map((row) => ({ kind: row.kind, category: row.category, amount: splitMode ? minorFromText(row.amount) ?? 0 : Math.abs(variance) })) : [];
      if (snapshotId) await dispatch({ type: "classify", snapshotId, variance, splits });
      else await dispatch({ type: "check-in", accountId, date, balance: parsed, expected, splits, note });
      close();
    })} />
  </>;
}

export function MovementForm({ transfer, initialAccount, close }: { transfer?: boolean; initialAccount?: string; close: () => void }) {
  const options = useAccountOptions();
  const { ledger, date: today, dispatch } = useAppStore();
  const router = useRouter();
  const [accountId, setAccount] = useState(initialAccount ?? options[0]?.value ?? "");
  const [toId, setTo] = useState("");
  const [date, setDate] = useState(today);
  const [amount, setAmount] = useState("");
  const [fee, setFee] = useState("");
  const [note, setNote] = useState("");
  const [category, setCategory] = useState("");
  const [kind, setKind] = useState<Classification>("expense");
  const [direction, setDirection] = useState("-1");
  const [beforeSnapshotId, setBeforeSnapshotId] = useState("");
  const [beforeDestinationCheckIn, setBeforeDestinationCheckIn] = useState("");
  const save = useSave();
  if (options.length < (transfer ? 2 : 1)) return <Empty icon="wallet-outline" title={transfer ? "Two active accounts are needed" : "Add an account first"}
    detail="Record money against an account you track in FinanceFlow." action="Add account" onPress={() => router.replace("/add-account")} />;
  return <>
    <Select label={transfer ? "From account" : "Account"} value={accountId} options={options} onChange={(id) => {
      setAccount(id); setBeforeSnapshotId("");
      if (toId === id) { setTo(""); setBeforeDestinationCheckIn(""); }
    }} />
    {transfer ? <Select label="To account" value={toId} options={options.filter(({ value }) => value !== accountId)} onChange={(id) => { setTo(id); setBeforeDestinationCheckIn(""); }} /> :
      <>
        <Select label="Type" value={kind} onChange={(value) => setKind(value as Classification)}
          options={Object.entries(classificationNames).map(([value, label]) => ({ value, label }))} />
        {kind !== "money-in" && kind !== "expense" ? <Select label="Balance change" value={direction} onChange={setDirection} options={[{ value: "1", label: "Increase" }, { value: "-1", label: "Decrease" }]} /> : null}
        <Select label="Category" value={category} onChange={setCategory} options={[{ value: "", label: "No category" }, ...[...new Set([...defaultCategories, ...ledger.categories])].map((label) => ({ value: label, label }))]} />
      </>}
    <Input label="Amount" value={amount} onChange={setAmount} mode="amount" icon="cash-outline" />
    {transfer ? <Input label="Fee (optional)" value={fee} onChange={setFee} mode="amount" icon="receipt-outline" hint="Any fee is recorded as separate spending from the source account." /> : null}
    <Input label="Date" value={date} onChange={(value) => { setDate(value); setBeforeSnapshotId(""); setBeforeDestinationCheckIn(""); }} mode="date" icon="calendar-outline" />
    <CheckInOrder accountId={accountId} date={date} value={beforeSnapshotId} onChange={setBeforeSnapshotId} label={transfer ? "Source account check-in" : undefined} />
    {transfer && toId ? <CheckInOrder accountId={toId} date={date} value={beforeDestinationCheckIn} onChange={setBeforeDestinationCheckIn} label="Destination account check-in" /> : null}
    <Input label="Note (optional)" value={note} onChange={setNote} maxLength={noteInputLimit} />
    <Feedback message={save.error} />
    <Button label={save.busy ? "Saving…" : transfer ? "Record transfer" : "Save activity"} disabled={save.busy} onPress={() => void save.run(async () => {
      const parsed = minorFromText(amount);
      requireThat(parsed !== null && parsed > 0, "Enter a valid amount.");
      if (transfer) {
        const parsedFee = fee ? minorFromText(fee) : 0;
        requireThat(parsedFee !== null, "Enter a valid fee.");
        await dispatch({ type: "transfer", toId, accountId, date, amount: parsed, fee: parsedFee, note,
          beforeSourceCheckIn: beforeSnapshotId || undefined, beforeDestinationCheckIn: beforeDestinationCheckIn || undefined });
      } else {
        const sign = kind === "money-in" || (kind !== "expense" && direction === "1") ? 1 : -1;
        await dispatch({ type: "record", accountId, date, amount: parsed, kind, category, direction: sign, note, beforeSnapshotId });
      }
      close();
    })} />
  </>;
}
