import React, { useDeferredValue, useMemo, useState } from "react";
import { ScrollView, SectionList, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { MovementRow } from "../components/rows";
import { Chip, Empty, IconButton, T } from "../components/ui/kit";
import { useMoney } from "../components/ui/screen";
import { withSkeleton } from "../components/ui/skeleton";
import { OptionSheet, SearchField } from "../components/ui/sheet";
import { AccountMark } from "../components/marks";
import { useAppStore } from "../lib/AppStore";
import { addMonths, monthStart } from "../lib/calendar";
import { project, type Movement } from "../lib/ledger";
import { isSpending, monthEnd } from "../lib/plan";
import { colors, gutter, radius } from "../lib/theme";
import { dayLabel, firstDay, monthName, signedFor } from "../lib/view";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type Kind = "all" | "in" | "out" | "move" | "bill" | "other";
const KINDS: [Kind, string][] = [["all", "All"], ["in", "Money in"], ["out", "Money out"], ["move", "Transfers"], ["bill", "Bills"], ["other", "Differences"]];
const matches: Record<Kind, (item: Movement) => boolean> = {
  all: () => true, in: ({ kind, amount }) => kind === "money-in" || (kind === "investment" && amount > 0), out: isSpending, move: ({ kind }) => kind === "transfer", bill: ({ kind }) => kind === "bill", other: ({ kind }) => kind === "unclassified" || kind === "correction",
};

function Activity() {
  const params = useLocalSearchParams<{ kind?: Kind; month?: string; category?: string; q?: string; accountId?: string }>();
  const { ledger, date } = useAppStore();
  const { money } = useMoney();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [kind, setKind] = useState<Kind>(params.kind ?? "all");
  const [query, setQuery] = useState(params.q ?? "");
  const [month, setMonth] = useState(params.month ? monthStart(params.month) : "");
  const [accountId, setAccountId] = useState(params.accountId ?? "");
  const [category, setCategory] = useState(params.category ?? "");
  const [picking, setPicking] = useState<"month" | "account" | null>(null);
  const search = useDeferredValue(query.trim().toLowerCase());

  const names = useMemo(() => new Map(ledger.accounts.map(({ id, name }) => [id, name])), [ledger]);
  const found = useMemo(() => project(ledger, date).movements.filter((item) => matches[kind](item)
    && (!month || (item.date >= month && item.date <= monthEnd(month))) && (!accountId || item.accountId === accountId || item.toId === accountId)
    && (!category || (isSpending(item) && (item.category || "Not sorted") === category))
    && (!search || [item.title, item.category, item.note, names.get(item.accountId), item.toId && names.get(item.toId), String(Math.abs(item.amount) / 100)].join(" ").toLowerCase().includes(search))), [ledger, date, kind, month, accountId, category, search, names]);
  const sections = useMemo(() => {
    const days = new Map<string, Movement[]>();
    for (const item of found) { const list = days.get(item.date); if (list) list.push(item); else days.set(item.date, [item]); }
    return [...days].map(([day, data]) => ({ day, data, net: data.reduce((sum, item) => sum + signedFor(item, accountId || undefined), 0) }));
  }, [found, accountId]);
  const totals = useMemo(() => found.reduce((sum, item) => { const amount = signedFor(item, accountId || undefined); return amount > 0 ? { ...sum, in: sum.in + amount } : { ...sum, out: sum.out - amount }; }, { in: 0, out: 0 }), [found, accountId]);
  const months = useMemo(() => {
    const first = monthStart(firstDay(ledger, date));
    const list: string[] = [];
    for (let item = monthStart(date); item >= first && list.length < 60; item = addMonths(item, -1)) list.push(item);
    return list;
  }, [ledger, date]);

  return <View style={{ flex: 1, width: "100%", maxWidth: 520, alignSelf: "center", backgroundColor: colors.canvas, paddingTop: insets.top }}>
    <View style={{ height: 48, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8 }}>
      <IconButton name="arrow-back" label="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/home"))} />
      <T v="title" accessibilityRole="header" style={{ flex: 1 }}>Activity</T>
      <IconButton name="add" label="Add a transaction" onPress={() => router.push({ pathname: "/record", params: { kind: "out" } })} />
    </View>
    <SectionList sections={sections} keyExtractor={(item) => item.id} stickySectionHeadersEnabled={false} keyboardShouldPersistTaps="handled" initialNumToRender={14} windowSize={9} removeClippedSubviews showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      ListHeaderComponent={<View style={{ gap: 10, paddingTop: 2, paddingBottom: 2 }}>
        <View style={{ paddingHorizontal: gutter }}><SearchField placeholder="Search names, notes or amounts" value={query} onChange={setQuery} /></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 6, paddingHorizontal: gutter }}>
          {KINDS.map(([key, label]) => <Chip key={key} label={label} on={kind === key} onPress={() => setKind(key)} />)}
          <Chip label={month ? monthName(month) : "Any month"} on={Boolean(month)} onPress={() => setPicking("month")} />
          <Chip label={accountId ? names.get(accountId) ?? "Account" : "Any account"} on={Boolean(accountId)} onPress={() => setPicking("account")} />
          {category ? <Chip label={category + "  ×"} on onPress={() => setCategory("")} /> : null}
        </ScrollView>
        {found.length ? <T v="meta" num style={{ paddingHorizontal: gutter + 2 }}>{found.length === 1 ? "1 item" : found.length + " items"} · {money(totals.in)} in · {money(totals.out)} out</T> : null}
      </View>}
      renderSectionHeader={({ section }) => <View style={{ flexDirection: "row", paddingHorizontal: gutter + 2, paddingTop: 14, paddingBottom: 6 }}><T v="heading" style={{ flex: 1 }}>{dayLabel(section.day, date)}</T>{section.net ? <T v="meta" num>{money(section.net, { sign: true })}</T> : null}</View>}
      renderItem={({ item, index, section }) => { const last = index === section.data.length - 1; return <View style={{ marginHorizontal: gutter, marginBottom: last ? 0 : 2, overflow: "hidden",
        borderTopLeftRadius: index ? radius.cell : radius.lg, borderTopRightRadius: index ? radius.cell : radius.lg, borderBottomLeftRadius: last ? radius.lg : radius.cell, borderBottomRightRadius: last ? radius.lg : radius.cell }}><MovementRow item={item} accountId={accountId || undefined} last={last} /></View>; }}
      ListEmptyComponent={<View style={{ margin: gutter, borderRadius: radius.lg, overflow: "hidden" }}><Empty icon="search-outline" title="Nothing found" detail={ledger.entries.length ? "Try another word, month or account." : "Money you spend, receive or move will show here."} /></View>} />
    <OptionSheet open={picking === "month"} title="Month" value={month} onClose={() => setPicking(null)} onPick={setMonth} options={[{ key: "", label: "Any month" }, ...months.map((key) => ({ key, label: monthName(key) }))]} />
    <OptionSheet open={picking === "account"} title="Account" value={accountId} onClose={() => setPicking(null)} onPick={setAccountId} options={[{ key: "", label: "Any account" }, ...ledger.accounts.map((account) => ({ key: account.id, label: account.name, left: <AccountMark account={account} size={30} /> }))]} />
  </View>;
}

export default withSkeleton(Activity, "list");
