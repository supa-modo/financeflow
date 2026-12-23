import React, { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useAppStore } from "../lib/AppStore";
import { ACCOUNT_TYPES } from "../lib/finance";
import { displayDate } from "../lib/calendar";
import { project } from "../lib/ledger";
import { Sparkline } from "../components/finance/Sparkline";
import { Text } from "../components/Text";
import { Button, Card, Empty, Feedback, Heading, IconButton, MovementRow, Row, Screen, Segments, Sheet, useMoney, useSave } from "../components/finance/workspace";

export default function AccountDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { ledger, date, dispatch } = useAppStore();
  const money = useMoney();
  const account = ledger.accounts.find((item) => item.id === id);
  const projection = project(ledger, date);
  const snapshots = [...projection.snapshots.values()].filter(({ entry }) => entry.accountId === id);
  const history = projection.movements.filter((item) => item.accountId === id || item.toId === id);
  const balance = projection.balances.get(id) ?? 0;
  const [tab, setTab] = useState("activity");
  const [confirm, setConfirm] = useState(false);
  const save = useSave();
  if (!account) return <Screen title="Account"><Empty icon="wallet-outline" title="Account unavailable" detail="Return to Accounts and select a saved account." /></Screen>;
  return <Screen title={account.name} subtitle={account.provider || ACCOUNT_TYPES[account.type].label}
    action={<IconButton icon="create-outline" label="Edit account" onPress={() => router.push({ pathname: "/add-account", params: { id } })} />}>
    <View className="gap-2 overflow-hidden rounded-[23px] bg-[#0D2652] p-5">
      <Text className="text-xs font-semibold text-[#BFD6FF]">{account.archived ? "Inactive account" : "Current balance"}</Text>
      <Text selectable className="text-[29px] font-bold tracking-[-0.6px] text-white">{money(balance)}</Text>
      <Text className="text-xs text-[#D0DFFF]">{projection.last.get(id) ? "Last checked " + displayDate(projection.last.get(id)!.date) : "No check-ins"}</Text>
      {snapshots.length > 1 && !ledger.profile.masked ? <Sparkline id="account-balance" values={snapshots.map(({ entry }) => entry.balance)} width={280} height={54} color="#8CC7FF" /> : null}
    </View>
    {account.note ? <Card padded><Heading>Account notes</Heading><Text selectable className="text-sm leading-5 text-muted">{account.note}</Text></Card> : null}
    {!account.archived ? <View className="gap-2">
      <Button label="Update balance" icon="refresh-outline" onPress={() => router.push({ pathname: "/update-balance", params: { accountId: id } })} />
      <Button secondary label="Record activity" icon="add-circle-outline" onPress={() => router.push({ pathname: "/record-activity", params: { accountId: id } })} />
    </View> : null}
    <Segments value={tab} onChange={setTab} options={[{ value: "activity", label: "Transactions" }, { value: "snapshots", label: "Balance check-ins" }]} />
    {tab === "activity" ? history.length ? <Card>{history.map((item, index) => <MovementRow key={item.id} item={item} accountId={id} last={index === history.length - 1}
      onPress={() => router.push({ pathname: "/activity-detail", params: { id: item.id } })} />)}</Card>
      : <Empty icon="list-outline" title="No transactions yet" detail="Recorded activity and classified check-in differences will appear here." />
      : <Card>{[...snapshots].reverse().map(({ entry }, index) => <Row key={entry.id} icon={entry.opening ? "flag-outline" : "refresh-outline"}
        title={entry.opening ? "Opening balance" : "Observed balance"} detail={[displayDate(entry.date), entry.note].filter(Boolean).join(" · ")}
        value={money(entry.balance)} last={index === snapshots.length - 1}
        onPress={() => router.push({ pathname: "/activity-detail", params: { entryId: entry.id } })} />)}</Card>}
    <Card><Row icon={account.archived ? "refresh-outline" : "archive-outline"} title={account.archived ? "Reactivate account" : "Inactivate account"}
      detail={account.archived ? "Allow new updates and transactions." : balance ? "The balance must be zero before inactivation." : "Keep its history and stop new transactions."}
      last onPress={() => setConfirm(true)} /></Card>
    <Sheet open={confirm} close={() => { if (!save.busy) setConfirm(false); }} title={account.archived ? "Reactivate account" : "Inactivate account"}>
      <Text className="text-sm text-muted">{account.archived ? "This account will return to the active list." : "Only accounts with a zero balance can be inactivated. Its transactions and check-ins remain available."}</Text>
      <Feedback message={save.error} />
      <Button label={save.busy ? "Saving…" : account.archived ? "Reactivate" : "Inactivate"} disabled={save.busy || (!account.archived && balance !== 0)}
        onPress={() => void save.run(async () => { await dispatch({ type: "archive-account", accountId: id, archived: !account.archived }); setConfirm(false); })} />
    </Sheet>
  </Screen>;
}

