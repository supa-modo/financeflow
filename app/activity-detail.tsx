import React, { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useAppStore } from "../lib/AppStore";
import { displayDate } from "../lib/calendar";
import { classificationNames, project } from "../lib/ledger";
import { Text } from "../components/Text";
import { Button, Card, Empty, Feedback, Heading, Row, Screen, Sheet, useMoney, useSave } from "../components/finance/workspace";

export default function ActivityDetail() {
  const { id, entryId } = useLocalSearchParams<{ id?: string; entryId?: string }>();
  const router = useRouter();
  const { ledger, date, dispatch } = useAppStore();
  const money = useMoney();
  const [confirm, setConfirm] = useState(false);
  const save = useSave();
  const projection = project(ledger, date);
  const item = id ? projection.movements.find((movement) => movement.id === id) : undefined;
  const entry = ledger.entries.find((record) => record.id === (entryId ?? item?.entryId));
  const name = (accountId: string) => ledger.accounts.find((account) => account.id === accountId)?.name ?? "Account";
  if (!entry) return <Screen title="Activity"><Empty icon="list-outline" title="Activity unavailable" detail="Return to the activity list to see the latest ledger entries." /></Screen>;
  const snapshot = entry.type === "snapshot" ? projection.snapshots.get(entry.id) : undefined;
  const title = item?.title ?? (entry.type === "payment" ? entry.occurrence.title : name(entry.accountId));
  const amount = item?.amount ?? (entry.type === "snapshot" ? entry.balance : entry.type === "activity" ? entry.amount * entry.direction : entry.amount);
  const label = item && item.kind !== "bill" && item.kind !== "transfer" ? classificationNames[item.kind]
    : entry.type === "snapshot" ? (entry.opening ? "Opening balance" : "Balance check-in")
    : entry.type === "payment" ? "Bill payment" : entry.type === "transfer" ? "Transfer" : classificationNames[entry.kind];
  return <Screen title={title} subtitle={displayDate(entry.date)}>
    <Card padded>
      <Heading>{money(amount, Boolean(item && item.kind !== "transfer"))}</Heading>
      <Text className="text-sm text-muted">{label}{item?.category && item.category !== label ? " · " + item.category : ""}</Text>
      {entry.voidedOn ? <Text className="text-sm font-semibold text-[#B42318]">Voided on {displayDate(entry.voidedOn)}</Text> : null}
      {entry.note ? <Text selectable className="text-sm leading-5 text-ink">{entry.note}</Text> : null}
    </Card>
    <Card>
      <Row title={name(entry.accountId)} icon="wallet-outline" detail={entry.type === "transfer" ? "From account" : "Account"} last={entry.type !== "transfer"}
        onPress={() => router.push({ pathname: "/account", params: { id: entry.accountId } })} />
      {entry.type === "transfer" ? <Row title={name(entry.toId)} icon="wallet-outline" detail="To account" last
        onPress={() => router.push({ pathname: "/account", params: { id: entry.toId } })} /> : null}
    </Card>
    {snapshot?.variance ? <Button label="Review check-in classification" onPress={() => router.push({ pathname: "/update-balance", params: { snapshotId: entry.id } })} /> : null}
    {entry.type === "payment" ? <Button label="View bill cycle" onPress={() => router.push({ pathname: "/bill", params: { id: entry.occurrence.billId, due: entry.occurrence.due } })} /> : null}
    {!entry.voidedOn && (entry.type !== "snapshot" || !entry.opening) ? <Card><Row title="Void entry" icon="ban-outline" danger last onPress={() => setConfirm(true)} /></Card> : null}
    <Sheet open={confirm} title="Void this entry?" close={() => { if (!save.busy) setConfirm(false); }}>
      <Text className="text-sm leading-5 text-muted">FinanceFlow will keep the entry in your history and recalculate affected balances, bill totals and reports.</Text>
      <Feedback message={save.error} />
      <Button label={save.busy ? "Voiding…" : "Void entry"} disabled={save.busy} onPress={() => void save.run(async () => {
        await dispatch({ type: "void-entry", entryId: entry.id });
        setConfirm(false);
        router.replace({ pathname: "/activity-detail", params: { entryId: entry.id } });
      })} />
    </Sheet>
  </Screen>;
}
