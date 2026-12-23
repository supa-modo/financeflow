import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useAppStore } from "../lib/AppStore";
import { currentRevision, type OccurrenceView } from "../lib/bills";
import { daysBetween, displayDate } from "../lib/calendar";
import type { Movement } from "../lib/ledger";
import { colors } from "../lib/theme";
import { dueLabel } from "../lib/finance";
import { movementTime, movementType, signedFor } from "../lib/view";
import { CategoryMark, MovementMark } from "./marks";
import { Pill, Row, T, type Tone } from "./ui/kit";
import { useMoney } from "./ui/screen";

export const MovementRow = React.memo(function MovementRow({ item, last, accountId, showDate }: { item: Movement; last?: boolean; accountId?: string; showDate?: boolean }) {
  const { ledger } = useAppStore();
  const { money } = useMoney();
  const router = useRouter();
  const name = (id?: string) => ledger.accounts.find((account) => account.id === id)?.name ?? "Account";
  const amount = signedFor(item, accountId);
  const transfer = item.kind === "transfer";
  const waiting = !item.category && (item.kind === "expense" || item.kind === "money-in") || item.kind === "unclassified";
  const title = transfer ? (accountId ? (item.toId === accountId ? "From " + name(item.accountId) : "To " + name(item.toId)) : item.title) : item.snapshotId ? "Balance update" : item.title;
  const when = showDate ? displayDate(item.date, { day: "numeric", month: "short" }) : movementTime(item);
  return <Row last={last} left={<MovementMark item={item} />} title={title} onPress={() => router.push({ pathname: "/entry", params: { id: item.id } })}
    detail={[movementType(item) === title ? "" : movementType(item), accountId || transfer ? "" : name(item.accountId)].filter(Boolean).join(" · ")}
    value={transfer && !accountId ? money(item.amount) : money(amount, { sign: true })} valueColor={waiting ? colors.warning : amount > 0 ? colors.success : colors.ink} valueDetail={when || undefined} />;
});

const billTone: Record<OccurrenceView["status"], Tone> = { upcoming: "blue", due: "amber", overdue: "red", "partially paid": "amber", paid: "green", skipped: "neutral", waived: "neutral" };
export function billPill(item: OccurrenceView, date: string) {
  const label = item.status === "upcoming" || item.status === "overdue" || item.status === "due" ? dueLabel(daysBetween(date, item.due)) : item.status[0]!.toUpperCase() + item.status.slice(1);
  return <Pill label={label} tone={item.status === "upcoming" && daysBetween(date, item.due) > 7 ? "neutral" : billTone[item.status]} />;
}

export function BillRow({ item, last }: { item: OccurrenceView; last?: boolean }) {
  const { ledger, date } = useAppStore();
  const { money } = useMoney();
  const router = useRouter();
  const bill = ledger.bills.find(({ id }) => id === item.billId);
  const income = ledger.incomes.find(({ id }) => id === (bill && currentRevision(bill).details.incomeId));
  return <Row last={last} left={<CategoryMark name={item.category} />} title={item.title} onPress={() => router.push({ pathname: "/bill", params: { id: item.billId, due: item.due } })}
    detail={displayDate(item.due, { day: "numeric", month: "short" }) + (income ? " · from " + income.name : "")}
    right={<View style={{ alignItems: "flex-end", gap: 3 }}>
      <T v="row" num>{(item.variable && item.status !== "paid" ? "~" : "") + money(item.status === "paid" ? item.paid : item.remaining || item.expected)}</T>{billPill(item, date)}
    </View>} />;
}
