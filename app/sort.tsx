import React, { useMemo, useState } from "react";
import { useRouter } from "expo-router";
import { randomUUID } from "expo-crypto";
import { CategorySheet } from "../components/pickers";
import { Card, Empty, IconTile, Row, Section, T } from "../components/ui/kit";
import { Page, useMoney } from "../components/ui/screen";
import { withSkeleton } from "../components/ui/skeleton";
import { useAppStore } from "../lib/AppStore";
import { displayDate } from "../lib/calendar";
import { normalParty } from "../lib/sms/categorize";
import { sortParty, unsorted } from "../lib/sms/import";
import { colors } from "../lib/theme";
import { toast } from "../lib/toast";

type Group = { key: string; title: string; direction: 1 | -1; count: number; total: number; last: string };

/** One answer per person or business, however many payments there were. */
function Sort() {
  const { ledger, update } = useAppStore();
  const { money } = useMoney();
  const router = useRouter();
  const [open, setOpen] = useState<Group | null>(null);
  const groups = useMemo(() => {
    const found = new Map<string, Group>();
    for (const entry of unsorted(ledger)) {
      const title = entry.title ?? "Unknown";
      const key = entry.direction + normalParty(title);
      const group = found.get(key) ?? { key, title, direction: entry.direction, count: 0, total: 0, last: entry.date };
      found.set(key, { ...group, count: group.count + 1, total: group.total + entry.amount, last: entry.date > group.last ? entry.date : group.last });
    }
    return [...found.values()].sort((a, b) => b.total - a.total);
  }, [ledger]);
  return <Page title="Sort transactions">
    <Section style={{ marginTop: 4 }}>
      {groups.length ? <T style={{ marginBottom: 10 }}>Say once what each of these is for. FinanceFlow files the rest, and the next ones, the same way.</T> : null}
      <Card>{groups.length ? groups.map((group, index) => <Row key={group.key} last={index === groups.length - 1} title={group.title} left={<IconTile name={group.direction === 1 ? "arrow-down" : "arrow-up"} color={group.direction === 1 ? "#12A150" : "#D97706"} />}
        detail={(group.count === 1 ? "1 time" : group.count + " times") + ", last on " + displayDate(group.last, { day: "numeric", month: "short" })} value={money(group.total * group.direction, { sign: true })} chevron onPress={() => setOpen(group)} />)
        : <Empty icon="checkmark-done-outline" title="All sorted" detail="Every transaction has a category." action="Go back" onAction={() => router.back()} />}</Card>
    </Section>
    <CategorySheet open={Boolean(open)} title={open ? "What is " + open.title + " for?" : ""} kind={open?.direction === 1 ? "in" : "out"} onClose={() => setOpen(null)}
      onPick={(category) => { const group = open; if (group) void update((current) => sortParty(current, group.title, group.direction, category, randomUUID())).then(() => toast(`${group.count === 1 ? "Filed" : group.count + " filed"} under ${category}`), (error: Error) => toast(error.message)); }} />
  </Page>;
}

export default withSkeleton(Sort, "list");
