import React, { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { MovementMark } from "../components/marks";
import { CategorySheet } from "../components/pickers";
import { Card, Empty, Row, Section, T } from "../components/ui/kit";
import { DetailPage, Page, useMoney } from "../components/ui/screen";
import { withSkeleton } from "../components/ui/skeleton";
import { Confirm, OptionSheet } from "../components/ui/sheet";
import { AccountMark } from "../components/marks";
import { useAppStore } from "../lib/AppStore";
import { displayDate } from "../lib/calendar";
import { classificationNames, project } from "../lib/ledger";
import { colors } from "../lib/theme";
import { toast } from "../lib/toast";
import { activeAccounts, movementTime, movementType } from "../lib/view";

function EntryPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { ledger, date, dispatch } = useAppStore();
  const { money } = useMoney();
  const router = useRouter();
  const [sorting, setSorting] = useState(false);
  const [moving, setMoving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const item = project(ledger, date).movements.find((movement) => movement.id === id);
  const entry = ledger.entries.find((candidate) => candidate.id === item?.entryId);
  if (!item || !entry) return <Page title="Transaction"><Section style={{ marginTop: 4 }}><Card><Empty icon="receipt-outline" title="This transaction was removed" detail="Your balances no longer include it." action="Go back" onAction={() => router.back()} /></Card></Section></Page>;

  const account = (accountId: string) => ledger.accounts.find((candidate) => candidate.id === accountId);
  const editable = entry.type === "activity" && !account(entry.accountId)?.archived;
  const sortable = editable && (entry.kind === "expense" || entry.kind === "money-in");
  const direction = entry.type === "activity" ? entry.direction : -1;
  const setCategory = (category: string) => {
    if (entry.type !== "activity") return;
    const { accountId, date: day, kind, amount, note, title = "" } = entry;
    dispatch({ type: "edit-activity", entryId: entry.id, accountId, date: day, kind, category, amount, direction: entry.direction, note, title }).then(() => {
      if (!entry.sms || title.length < 2) return toast("Filed under " + category);
      toast("Filed under " + category, { label: "Always for " + (title.length > 16 ? title.slice(0, 15) + "…" : title), run: () => void dispatch({ type: "save-rule", input: { match: title, category, direction: entry.direction, toAccountId: null, billId: null } }) });
    }).catch((error: Error) => toast(error.message));
  };
  const others = activeAccounts(ledger, date).filter((candidate) => candidate.id !== entry.accountId);
  const shown = item.kind === "transfer" ? item.amount : item.amount;
  const details: { title: string; value: string }[] = [
    { title: "Date", value: displayDate(item.date) + (movementTime(item) ? ", " + movementTime(item) : "") },
    ...(entry.type === "transfer" ? [{ title: "Fee", value: money(entry.fee) }] : []),
    ...(entry.ref || (entry.type === "payment" && entry.reference) ? [{ title: "Reference", value: entry.ref || (entry.type === "payment" ? entry.reference : "") }] : []),
    { title: "Added", value: entry.sms ? "From a message" : "By you" },
  ];
  return <DetailPage title="Transaction" hero={<View style={{ alignItems: "center", paddingBottom: 4, gap: 2 }}>
      <View style={{ borderRadius: 30, backgroundColor: "#FFFFFF" }}><MovementMark item={item} size={40} /></View>
      <T v="heading" center color="#FFFFFF" style={{ marginTop: 8 }}>{item.snapshotId ? "Balance update" : item.title}</T>
      <T v="display" num color="#FFFFFF">{money(shown, { sign: item.kind !== "transfer" })}</T>
      <T v="meta" color="rgba(255,255,255,0.8)">{item.kind === "transfer" ? "Between your accounts" : item.kind === "bill" ? "Bill payment" : classificationNames[item.kind]}</T>
    </View>}>
    <Section style={{ marginTop: 16 }}><Card>
      {item.kind === "transfer" ? null : <Row title="Category" value={movementType(item)} valueColor={!item.category && sortable ? colors.warning : undefined} chevron={sortable} onPress={sortable ? () => setSorting(true) : undefined} />}
      {[entry.accountId, ...(entry.type === "transfer" ? [entry.toId] : [])].map((accountId, index) => { const found = account(accountId); return found ? <Row key={accountId} left={<AccountMark account={found} />} title={found.name} detail={entry.type === "transfer" ? (index ? "To" : "From") : "Account"} chevron onPress={() => router.push({ pathname: "/account", params: { id: accountId } })} /> : null; })}
      {details.map((detail, index) => <Row key={detail.title} title={detail.title} value={detail.value} last={index === details.length - 1 && !item.note} />)}
      {item.note ? <Row title="Note" detail={item.note} lines={6} last /> : null}
    </Card></Section>
    <Section style={{ marginTop: 12 }}><Card>
      {item.snapshotId ? <Row icon="help-buoy-outline" title="Explain this difference" chevron onPress={() => router.push({ pathname: "/check-in", params: { snapshotId: entry.id } })} /> : null}
      {editable ? <Row icon="create-outline" title="Edit" chevron onPress={() => router.push({ pathname: "/record", params: { entryId: entry.id } })} /> : null}
      {editable && others.length ? <Row icon="swap-horizontal" tone="#8B5CF6" title="This was between my own accounts" chevron onPress={() => setMoving(true)} /> : null}
      <Row danger icon="trash-outline" title="Remove" onPress={() => setRemoving(true)} />
    </Card></Section>
    <CategorySheet open={sorting} kind={direction === 1 ? "in" : "out"} value={item.category} onClose={() => setSorting(false)} onPick={setCategory} />
    <OptionSheet open={moving} title={direction === 1 ? "It came from" : "It went to"} onClose={() => setMoving(false)} options={others.map((candidate) => ({ key: candidate.id, label: candidate.name, left: <AccountMark account={candidate} size={30} /> }))}
      onPick={(otherId) => void dispatch({ type: "to-transfer", entryId: entry.id, otherId }).then(() => toast("Changed to a transfer"), (error: Error) => toast(error.message))} />
    <Confirm open={removing} title="Remove this?" danger action="Remove" onClose={() => setRemoving(false)}
      message={item.snapshotId ? "The whole balance update goes, and the account returns to the balance worked out from its activity." : "The account balance changes as if this never happened." + (entry.sms ? " It will not be added again from your messages." : "")}
      onConfirm={async () => { await dispatch({ type: "void-entry", entryId: entry.id }); router.back(); toast("Removed"); }} />
  </DetailPage>;
}

export default withSkeleton(EntryPage, "list");
