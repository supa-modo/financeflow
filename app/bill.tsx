import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { CategoryMark } from "../components/marks";
import { billPill } from "../components/rows";
import { Button, Card, Empty, IconButton, Row, Section, T } from "../components/ui/kit";
import { DetailPage, HeroFigure, onBlue, Page, useMoney } from "../components/ui/screen";
import { withSkeleton } from "../components/ui/skeleton";
import { Confirm, OptionSheet } from "../components/ui/sheet";
import { useAppStore } from "../lib/AppStore";
import { closed, currentRevision, occurrences, repeatNames } from "../lib/bills";
import { addDays, addMonths, displayDate } from "../lib/calendar";
import { toast } from "../lib/toast";

export const reminderText = (days: number[]) => !days.length ? "None" : [...days].sort((a, b) => b - a).map((day) => (day ? (day === 1 ? "1 day before" : day + " days before") : "On the day")).join(", ");

function Bill() {
  const { id = "", due } = useLocalSearchParams<{ id: string; due?: string }>();
  const { ledger, date, dispatch } = useAppStore();
  const { money } = useMoney();
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const [ending, setEnding] = useState(false);
  const bill = ledger.bills.find((item) => item.id === id);
  const all = useMemo(() => (bill ? occurrences(ledger, bill.revisions[0]!.from, addMonths(date, 13), date, id) : []), [ledger, bill, date, id]);
  if (!bill) return <Page title="Bill"><Section style={{ marginTop: 4 }}><Card><Empty icon="document-text-outline" title="Bill not found" detail="It may have been removed." /></Card></Section></Page>;
  const { details, status } = currentRevision(bill);
  const item = (due && all.find((candidate) => candidate.due === due)) || all.find((candidate) => !closed(candidate));
  const account = ledger.accounts.find((candidate) => candidate.id === details.preferredAccountId);
  const income = ledger.incomes.find((candidate) => candidate.id === details.incomeId);
  const history = all.filter((candidate) => candidate.payments.length || candidate.status === "skipped" || candidate.status === "waived").reverse();
  const next = all.filter((candidate) => !closed(candidate) && candidate.id !== item?.id && candidate.due > (item?.due ?? date)).slice(0, 3);
  const run = (work: Promise<unknown>, message: string) => void work.then(() => toast(message), (error: Error) => toast(error.message));
  const mark = (state: "skipped" | "waived" | "reopen") => item && run(dispatch({ type: "occurrence-status", billId: id, due: item.due, status: state }), state === "reopen" ? "Bill is open again" : state === "skipped" ? "Skipped this time" : "Marked as not needed");
  const change = (state: "active" | "paused" | "archived", message: string) => run(dispatch({ type: "bill-status", billId: id, status: state }), message);

  return <DetailPage title={details.name} subtitle={`${details.category} · ${details.repeat === "custom" ? `Every ${details.intervalDays} days` : repeatNames[details.repeat]}`} right={<IconButton name="ellipsis-vertical" label="Bill options" color="#FFFFFF" onPress={() => setMenu(true)} />} hero={<>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
        <View style={{ flex: 1, minWidth: 0 }}><HeroFigure label={status === "active" ? (item ? "Due " + displayDate(item.due) : "No bills coming") : status === "paused" ? "Paused" : "Ended"} value={item && closed(item) && item.paid ? money(item.paid) : money(item?.remaining || item?.expected || details.expected)}>
          <T v="meta" color={onBlue.quiet} style={{ marginTop: 2 }}>{item?.status === "partially paid" ? `${money(item.paid)} of ${money(item.expected)} paid` : details.variable ? "The amount changes each time" : "Same amount each time"}</T></HeroFigure></View>
        <View style={{ alignItems: "flex-end", gap: 8 }}><View style={{ borderRadius: 30, backgroundColor: "#FFFFFF" }}><CategoryMark name={details.category} size={36} /></View>{item ? billPill(item, date) : null}</View>
      </View>
    </>}>
    {item ? <Section index={1} style={{ marginTop: 16, flexDirection: "row", gap: 8 }}>
      {closed(item) ? item.payments.length ? null : <Button style={{ flex: 1 }} kind="soft" label="Open it again" onPress={() => mark("reopen")} /> : <>
        <Button style={{ flex: 1 }} icon="checkmark-circle-outline" label="Mark as paid" onPress={() => router.push({ pathname: "/pay", params: { billId: id, due: item.due } })} />
        {item.payments.length ? null : <Button kind="soft" label="Skip" onPress={() => mark("skipped")} />}
      </>}
    </Section> : null}
    <Section title="Plan" index={2}><Card>
      <Row title="Paid from" value={account?.name ?? "Not chosen"} />
      <Row title="Covered by" value={income?.name ?? "Not decided"} />
      <Row title="Reminders" detail={reminderText(details.reminders)} lines={2} />
      {details.reference ? <Row title="Account number or paybill name" detail={details.reference} /> : null}
      <Row title="Ends" value={details.end ? displayDate(details.end) : "Never"} last={!details.note} />
      {details.note ? <Row title="Note" detail={details.note} lines={4} last /> : null}
    </Card></Section>
    {status === "active" && next.length ? <Section title="Coming up" index={3}><Card>{next.map((candidate, index) => <Row key={candidate.id} last={index === next.length - 1} title={displayDate(candidate.due)} value={money(candidate.remaining)} onPress={() => router.setParams({ due: candidate.due })} />)}</Card></Section> : null}
    <Section title="History" index={4}><Card>{history.length ? history.map((candidate, index) => <Row key={candidate.id} last={index === history.length - 1} title={displayDate(candidate.due)}
      detail={candidate.payments.length ? "Paid " + candidate.payments.map((payment) => displayDate(payment.date, { day: "numeric", month: "short" })).join(", ") : undefined} right={candidate.payments.length ? <T v="row" num>{money(candidate.paid)}</T> : billPill(candidate, date)}
      onPress={candidate.payments.length ? () => router.push({ pathname: "/entry", params: { id: candidate.payments.at(-1)!.id } }) : () => router.setParams({ due: candidate.due })} />) : <Empty icon="time-outline" title="No payments yet" detail="Each payment you record will be listed here." />}</Card></Section>
    <OptionSheet open={menu} title={details.name} onClose={() => setMenu(false)}
      onPick={(key) => { if (key === "edit") router.push({ pathname: "/edit-bill", params: { id } }); else if (key === "waive") mark("waived"); else if (key === "pause") change("paused", "Paused from " + displayDate(addDays(date, 1))); else if (key === "resume") change("active", "Resumes tomorrow"); else setEnding(true); }}
      options={[{ key: "edit", label: "Edit bill", icon: "create-outline" as const },
        ...(item && !closed(item) && !item.payments.length ? [{ key: "waive", label: "Not needed this time", detail: "For example, the landlord waived it", icon: "close-circle-outline" as const }] : []),
        status === "active" ? { key: "pause", label: "Pause", detail: "Stop it for a while", icon: "pause-outline" as const } : { key: "resume", label: "Start it again", icon: "play-outline" as const },
        ...(status === "archived" ? [] : [{ key: "end", label: "End this bill", detail: "Keeps its history", icon: "stop-circle-outline" as const, danger: true }])]} />
    <Confirm open={ending} title="End this bill?" message="No new dates are added from tomorrow. Payments already recorded stay." action="End bill" danger onClose={() => setEnding(false)} onConfirm={async () => { await dispatch({ type: "bill-status", billId: id, status: "archived" }); toast("Bill ended"); }} />
  </DetailPage>;
}

export default withSkeleton(Bill, "detail");
