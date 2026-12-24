import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { AccountField, CategoryField } from "../components/pickers";
import { AmountField, BigAmount, Button, Card, Empty, Field, Notice, Section, Segments, T, Toggle } from "../components/ui/kit";
import { Page, useMoney } from "../components/ui/screen";
import { DateField, useSave } from "../components/ui/sheet";
import { useAppStore } from "../lib/AppStore";
import { displayDate } from "../lib/calendar";
import { success } from "../lib/haptics";
import { inputFromMinor, minorFromText, project } from "../lib/ledger";
import { requireThat, type Entry } from "../lib/ledger-schema";
import { sourceByKey } from "../lib/sms/sources";
import { colors } from "../lib/theme";
import { toast } from "../lib/toast";
import { activeAccounts } from "../lib/view";

type Kind = "out" | "in" | "move";
const KINDS: { key: Kind; label: string }[] = [{ key: "out", label: "Money out" }, { key: "in", label: "Money in" }, { key: "move", label: "Transfer" }];

export default function Record() {
  const params = useLocalSearchParams<{ kind?: Kind; accountId?: string; entryId?: string; messageKey?: string }>();
  const { ledger, date, dispatch } = useAppStore();
  const { money } = useMoney();
  const router = useRouter();
  const save = useSave();
  const editing = ledger.entries.find((entry): entry is Extract<Entry, { type: "activity" }> => entry.id === params.entryId && entry.type === "activity");
  const message = ledger.messages.find(({ key, body }) => key === params.messageKey && body);
  const accounts = useMemo(() => activeAccounts(ledger, date), [ledger, date]);
  const [kind, setKind] = useState<Kind>(editing ? (editing.direction === 1 ? "in" : "out") : params.kind ?? "out");
  const [amount, setAmount] = useState(editing ? inputFromMinor(editing.amount).replace(/\B(?=(\d{3})+(?!\d))/g, ",") : "");
  const [accountId, setAccountId] = useState<string | null>(() => editing?.accountId ?? params.accountId
    ?? accounts.find(({ sms }) => message && sms && sourceByKey(sms.source)?.label === message.sender)?.id
    ?? project(ledger, date).movements.find((item) => accounts.some(({ id }) => id === item.accountId))?.accountId ?? accounts[0]?.id ?? null);
  const [toId, setToId] = useState<string | null>(null);
  const [fee, setFee] = useState("");
  const [category, setCategory] = useState(editing?.category ?? "");
  const [title, setTitle] = useState(editing?.title ?? "");
  const [day, setDay] = useState(editing?.date ?? date);
  const [note, setNote] = useState(editing?.note ?? "");
  const [counted, setCounted] = useState(false);

  const checkIns = ledger.entries.filter((entry) => entry.type === "snapshot" && !entry.opening && !entry.voidedOn);
  const checkIn = (id: string | null) => checkIns.findLast((entry) => entry.accountId === id && entry.date === day)?.id;
  const sameDay = !editing && (checkIn(accountId) || (kind === "move" && checkIn(toId)));
  const later = checkIns.some((entry) => entry.accountId === accountId && entry.date > day);
  const minor = minorFromText(amount) ?? 0;
  const account = accounts.find(({ id }) => id === accountId);

  const submit = () => save.run(async () => {
    requireThat(minor > 0, "Enter an amount.");
    requireThat(accountId, "Choose an account.");
    let id: string;
    if (kind === "move") {
      const cost = minorFromText(fee || "0");
      requireThat(toId, "Choose where the money went.");
      requireThat(cost !== null, "Enter a valid fee.");
      id = await dispatch({ type: "transfer", accountId, toId, date: day, amount: minor, fee: cost, note: note.trim(), ...(counted ? { beforeSourceCheckIn: checkIn(accountId), beforeDestinationCheckIn: checkIn(toId) } : {}) });
    } else {
      requireThat(category, "Choose a category.");
      const direction = kind === "in" ? 1 : -1;
      const shared = { accountId, date: day, kind: kind === "in" ? "money-in" : "expense", category, amount: minor, direction, note: note.trim(), title: title.trim() } as const;
      id = editing ? editing.id : "";
      if (editing) await dispatch({ type: "edit-activity", entryId: editing.id, ...shared });
      else id = await dispatch({ type: "record", ...shared, beforeSnapshotId: counted ? checkIn(accountId) : undefined });
    }
    if (message) await dispatch({ type: "message", key: message.key, status: "ignored" });
    success();
    router.back();
    if (editing) toast("Changes saved");
    else toast(kind === "move" ? "Transfer saved" : kind === "in" ? "Income saved" : "Spending saved", { label: "Undo", run: () => void dispatch({ type: "void-entry", entryId: id }).catch(() => toast("This can no longer be undone.")) });
  });

  if (!accounts.length) return <Page title="Add a transaction"><Section><Card><Empty icon="wallet-outline" title="Add an account first" detail="A transaction needs an account to come from or go to." action="Add an account" onAction={() => router.replace("/edit-account")} /></Card></Section></Page>;
  return <Page title={editing ? "Edit transaction" : "Add a transaction"} error={save.error}
    footer={<Button label={editing ? "Save changes" : kind === "move" ? "Save transfer" : "Save"} busy={save.busy} disabled={!minor} onPress={() => void submit()} />}>
    <Section style={{ marginTop: 6, gap: 16 }}>
      <Segments items={editing ? KINDS.slice(0, 2) : KINDS} value={kind} onChange={(next) => { setKind(next); setCategory(""); save.clear(); }} />
      {message ? <Card padded><T v="meta" style={{ marginBottom: 4 }}>{message.sender}</T><T v="label" selectable>{message.body}</T></Card> : null}
      <BigAmount value={amount} onChange={setAmount} autoFocus={!editing} color={kind === "in" ? colors.success : colors.ink} />
      <AccountField label={kind === "in" ? "Into" : kind === "move" ? "From" : "Paid from"} value={accountId} onChange={setAccountId} exclude={kind === "move" ? toId : null} />
      {account && kind !== "in" && !editing && day === date && minor > account.balance ? <Notice tone="amber" message={`${account.name} shows ${money(account.balance)}. Update its balance first if it holds more.`} /> : null}
      {kind === "move" ? <>
        <AccountField label="To" value={toId} onChange={setToId} exclude={accountId} />
        <AmountField label="Fee" optional value={fee} onChange={setFee} />
      </> : <>
        <CategoryField kind={kind} value={category} onChange={setCategory} />
        <Field label={kind === "in" ? "Received from" : "Paid to"} optional value={title} onChangeText={setTitle} maxLength={100} placeholder={kind === "in" ? "For example, my employer" : "For example, Naivas"} />
      </>}
      <DateField label="Date" value={day} onChange={(next) => { setDay(next); setCounted(false); }} max={date} />
      {sameDay ? <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
        <View style={{ flex: 1 }}><T v="label">Already in the balance I entered that day</T><T v="meta">Turn on if this happened before you updated the balance on {displayDate(day, { day: "numeric", month: "short" })}.</T></View>
        <Toggle label="Already in the balance" value={counted} onChange={setCounted} />
      </View> : later ? <Notice tone="blue" message="You updated this balance after this date, so this explains earlier money and leaves today’s balance as it is." /> : null}
      <Field label="Note" optional value={note} onChangeText={setNote} multiline maxLength={500} />
    </Section>
  </Page>;
}
