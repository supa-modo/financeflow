import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useAppStore } from "../../lib/AppStore";
import { billTotals, billsNeedingAttention, closed, monthlyBills, reserveTarget } from "../../lib/bills";
import { displayDate, monthStart } from "../../lib/calendar";
import { percent } from "../../lib/finance";
import { inputFromMinor, minorFromText } from "../../lib/ledger";
import { requireThat } from "../../lib/ledger-schema";
import { budgetProgress, goalProgress, incomePlan } from "../../lib/plan";
import { setTab, useTabs, type PlanView } from "../../lib/tabs";
import { colors } from "../../lib/theme";
import { monthName, sameMonth } from "../../lib/view";
import { MonthSwitch } from "../month";
import { CategoryMark } from "../marks";
import { BillRow } from "../rows";
import { AmountField, Bar, Button, Card, Chip, Empty, Icon, IconButton, IconTile, Notice, Press, Row, Section, Segments, T } from "../ui/kit";
import { TabPage, useMoney } from "../ui/screen";
import { Sheet, useSave } from "../ui/sheet";

const VIEWS: { key: PlanView; label: string }[] = [{ key: "bills", label: "Bills" }, { key: "budgets", label: "Budgets" }, { key: "income", label: "Income" }, { key: "goals", label: "Goals" }];
const NEW = { bills: ["/edit-bill", "Add a bill"], budgets: ["/budget", "Add a budget"], income: ["/income", "Add an income"], goals: ["/goal", "Add a goal"] } as const;

export function PlanTab() {
  const { date } = useAppStore();
  const router = useRouter();
  const { plan } = useTabs();
  const [month, setMonth] = useState(monthStart(date));
  const [path, label] = NEW[plan];
  const View_ = { bills: Bills, budgets: Budgets, income: Income, goals: Goals }[plan];
  const frame: Frame = (hero, body) => <TabPage title="Plan" right={<View style={{ flexDirection: "row", alignItems: "center" }}>
    {plan === "goals" ? null : <MonthSwitch onDark month={month} onChange={setMonth} />}
    <IconButton name="add-circle-outline" color={colors.white} label={label} onPress={() => router.push(path)} />
  </View>} hero={<><Segments onDark items={VIEWS} value={plan} onChange={(view) => setTab("plan", view)} />{hero ? <View style={{ marginTop: 18 }}>{hero}</View> : null}</>}>{body}</TabPage>;
  return <View_ month={month} frame={frame} />;
}

/** Each view supplies what goes on the blue and what goes below it. */
type Frame = (hero: React.ReactNode, body: React.ReactNode) => React.ReactNode;

const Line = ({ label, value }: { label: string; value: string }) => <View style={{ flex: 1 }}><T v="tag" color="rgba(255,255,255,0.75)">{label}</T><T v="row" num bold color={colors.white} numberOfLines={1} fit={13}>{value}</T></View>;
const Track = ({ share }: { share: number }) => <View style={{ height: 7, borderRadius: 7, backgroundColor: "rgba(255,255,255,0.22)", marginVertical: 14, overflow: "hidden" }}><View style={{ width: `${Math.max(0, Math.min(1, share)) * 100}%`, height: 7, borderRadius: 7, backgroundColor: colors.white }} /></View>;

function Bills({ month, frame }: { month: string; frame: Frame }) {
  const { ledger, date, dispatch } = useAppStore();
  const { money } = useMoney();
  const router = useRouter();
  const [view, setView] = useState<"open" | "done">("open");
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState("");
  const save = useSave();
  const items = useMemo(() => monthlyBills(ledger, month), [ledger, month]);
  const earlier = useMemo(() => (sameMonth(month, date) ? billsNeedingAttention(ledger, date, 0).filter(({ due }) => due < month) : []), [ledger, month, date]);
  const counted = items.filter(({ status }) => status !== "skipped" && status !== "waived");
  const totals = billTotals(counted, date);
  const open = [...earlier, ...items.filter((item) => !closed(item))];
  const done = items.filter(closed);
  const shown = view === "open" ? open : done;
  const target = useMemo(() => reserveTarget(ledger, month), [ledger, month]);
  const aside = ledger.reserves[month.slice(0, 7)] ?? 0;
  const paused = ledger.bills.filter((bill) => bill.revisions.at(-1)!.status !== "active");

  if (!ledger.bills.length) return frame(null, <Section index={0}><Card><Empty icon="document-text-outline" title="No bills yet" detail="Add rent, electricity, internet and anything else that comes back. You will see what is due and get a reminder." action="Add a bill" onAction={() => router.push("/edit-bill")} /></Card></Section>);
  return frame(<>
      <T v="label" color="rgba(255,255,255,0.8)">Bills in {monthName(month, false)}</T>
      <T v="display" num color={colors.white} numberOfLines={1} fit={18}>{money(totals.expected)}</T>
      <Track share={totals.expected ? (totals.expected - totals.remaining) / totals.expected : 0} />
      <View style={{ flexDirection: "row", gap: 10 }}><Line label="Paid" value={money(totals.paid)} /><Line label="Still to pay" value={money(totals.remaining)} /><Line label="Late" value={money(totals.overdue + earlier.reduce((sum, item) => sum + item.remaining, 0))} /></View>
    </>, <>
    <Section index={1} style={{ marginTop: 20 }}>
      <View style={{ flexDirection: "row", gap: 8, marginBottom: 12 }}><Chip label="To pay" count={open.length} on={view === "open"} onPress={() => setView("open")} /><Chip label="Settled" count={done.length} on={view === "done"} onPress={() => setView("done")} /></View>
      <Card>{shown.length ? shown.map((item, index) => <BillRow key={item.id} item={item} last={index === shown.length - 1} />)
        : <Empty icon={view === "open" ? "checkmark-done-outline" : "time-outline"} title={view === "open" ? "Everything is paid" : "Nothing settled yet"} detail={view === "open" ? `No bills are waiting in ${monthName(month, false)}.` : "Bills you pay or skip will show here."} />}</Card>
    </Section>
    {target ? <Section title="Set aside for bills" index={2}><Card><Row icon="file-tray-full-outline" title={aside ? money(aside) + " set aside" : "Nothing set aside yet"} detail={`${money(target)} covers this month and a share of quarterly and yearly bills`} lines={2} chevron last
      onPress={() => { setAmount(inputFromMinor(aside || target)); setEditing(true); }} /></Card></Section> : null}
    {paused.length ? <Section title="Paused and ended"><Card>{paused.map((bill, index) => { const last = bill.revisions.at(-1)!; return <Row key={bill.id} last={index === paused.length - 1} left={<CategoryMark name={last.details.category} />} title={last.details.name} detail={last.status === "paused" ? "Paused" : "Ended"} chevron onPress={() => router.push({ pathname: "/bill", params: { id: bill.id } })} />; })}</Card></Section> : null}
    <Sheet open={editing} title={"Set aside in " + monthName(month, false)} onClose={() => setEditing(false)}>
      <T>This is a note for your own planning. It does not move any money.</T>
      <AmountField label="Amount" value={amount} onChange={setAmount} />
      <Notice message={save.error} />
      <Button label="Save" busy={save.busy} onPress={() => void save.run(async () => {
        const value = minorFromText(amount || "0");
        requireThat(value !== null, "Enter a valid amount.");
        await dispatch({ type: "reserve", month: month.slice(0, 7), amount: value });
        setEditing(false);
      })} />
    </Sheet>
  </>);
}

function Budgets({ month, frame }: { month: string; frame: Frame }) {
  const { ledger, date } = useAppStore();
  const { money, hidden } = useMoney();
  const router = useRouter();
  const budgets = useMemo(() => budgetProgress(ledger, month, date), [ledger, month, date]);
  const limit = budgets.reduce((sum, item) => sum + item.limit, 0);
  const used = budgets.reduce((sum, item) => sum + item.used, 0);
  if (!budgets.length) return frame(null, <Section index={0}><Card><Empty icon="pie-chart-outline" title="No budgets yet" detail="Set a monthly limit for food, transport or anything else, and see how much is left." action="Add a budget" onAction={() => router.push("/budget")} /></Card></Section>);
  return frame(<>
      <T v="label" color="rgba(255,255,255,0.8)">{used > limit ? "Over budget in " : "Left to spend in "}{monthName(month, false)}</T>
      <T v="display" num color={colors.white} numberOfLines={1} fit={18}>{money(Math.abs(limit - used))}</T>
      <Track share={used / limit} />
      <View style={{ flexDirection: "row", gap: 10 }}><Line label="Spent" value={money(used)} /><Line label="Budget" value={money(limit)} /></View>
    </>, <>
    <Section index={1} style={{ marginTop: 20, gap: 10 }}>{budgets.map((item) => {
      const income = ledger.incomes.find(({ id }) => id === item.incomeId);
      const over = item.left < 0;
      return <Press key={item.id} dim={0.8} accessibilityLabel={`${item.category} budget`} onPress={() => router.push({ pathname: "/budget", params: { id: item.id } })}><Card padded style={{ padding: 14 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 12 }}>
          <CategoryMark name={item.category} />
          <View style={{ flex: 1, minWidth: 0 }}><T v="row" numberOfLines={1}>{item.category}</T><T v="meta" numberOfLines={1}>{money(item.used)} of {money(item.limit)}{income ? " · from " + income.name : ""}</T></View>
          <View style={{ alignItems: "flex-end" }}><T v="row" num color={over ? colors.danger : undefined}>{money(Math.abs(item.left))}</T><T v="meta" color={over ? colors.danger : undefined}>{over ? "over" : "left"}</T></View>
        </View>
        <Bar share={item.share} color={over ? "#D92D20" : item.share > 0.85 ? "#EA7317" : colors.primary} />
        {hidden ? null : <T v="tag" style={{ marginTop: 6 }}>{percent(item.share)} used</T>}
      </Card></Press>;
    })}</Section>
  </>);
}

function Income({ month, frame }: { month: string; frame: Frame }) {
  const { ledger, date } = useAppStore();
  const { money } = useMoney();
  const router = useRouter();
  const plan = useMemo(() => incomePlan(ledger, month, date), [ledger, month, date]);
  if (!plan.sources.length) return frame(null, <Section index={0}><Card><Empty icon="cash-outline" title="No income sources yet" detail="Add your salary or side income. Then choose which one pays for each bill and budget, and see what is left." action="Add an income" onAction={() => router.push("/income")} /></Card></Section>);
  const covered = ({ bills, budgets }: Pick<typeof plan.unassigned, "bills" | "budgets">) => [
    ...bills.map((item) => ({ key: item.id, name: item.title, category: item.category, amount: item.expected, detail: "Bill, " + displayDate(item.due, { day: "numeric", month: "short" }), go: () => router.push({ pathname: "/bill", params: { id: item.billId, due: item.due } }) })),
    ...budgets.map((item) => ({ key: item.id, name: item.category, category: item.category, amount: item.limit, detail: "Budget", go: () => router.push({ pathname: "/budget", params: { id: item.id } }) })),
  ].sort((a, b) => b.amount - a.amount);
  const loose = covered(plan.unassigned);
  const list = (rows: ReturnType<typeof covered>) => rows.map((row, index) => <Row key={row.key} last={index === rows.length - 1} left={<CategoryMark name={row.category} size={32} />} title={row.name} detail={row.detail} value={money(row.amount)} onPress={row.go} />);
  return frame(<>
      <T v="label" color="rgba(255,255,255,0.8)">{plan.left < 0 ? "Short by" : "Free after your plan"}</T>
      <T v="display" num color={colors.white} numberOfLines={1} fit={18}>{money(Math.abs(plan.left))}</T>
      <Track share={plan.expected ? plan.committed / plan.expected : 0} />
      <View style={{ flexDirection: "row", gap: 10 }}><Line label="Expected income" value={money(plan.expected)} /><Line label="Bills and budgets" value={money(plan.committed)} /></View>
    </>, <>
    {plan.sources.map((income, index) => {
      const rows = covered(income);
      const account = ledger.accounts.find(({ id }) => id === income.accountId);
      return <Section key={income.id} index={index + 1} style={{ marginTop: 14 }}><Card>
        <Press dim={0.7} accessibilityLabel={`Edit ${income.name}`} onPress={() => router.push({ pathname: "/income", params: { id: income.id } })} style={{ padding: 14, gap: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <IconTile name="cash-outline" color="#12A150" tint={colors.successTint} />
            <View style={{ flex: 1, minWidth: 0 }}><T v="row" bold numberOfLines={1}>{income.name}</T><T v="meta" numberOfLines={1}>Around day {income.day}{account ? " into " + account.name : ""}</T></View>
            <View style={{ alignItems: "flex-end" }}><T v="row" num>{money(income.expected)}</T><T v="meta" color={income.received ? colors.success : undefined}>{income.received ? money(income.received) + " in" : "Not received yet"}</T></View>
          </View>
          <Bar share={income.committed / income.expected} color={income.left < 0 ? "#D92D20" : colors.primary} />
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}><T v="meta" num>{money(income.committed)} planned</T><T v="meta" num color={income.left < 0 ? colors.danger : colors.success}>{money(Math.abs(income.left))} {income.left < 0 ? "too much" : "free"}</T></View>
        </Press>
        {rows.length ? <View style={{ borderTopWidth: 1, borderTopColor: colors.line }}>{list(rows)}</View> : null}
      </Card></Section>;
    })}
    {loose.length ? <Section title="Not covered by any income" index={4}><Card>{list(loose)}</Card>
      <View style={{ flexDirection: "row", gap: 6, marginTop: 8 }}><Icon name="information-circle-outline" size={15} color={colors.faint} /><T v="meta" style={{ flex: 1 }}>Open a bill or budget to choose the income that pays for it.</T></View></Section> : null}
  </>);
}

function Goals({ frame }: { frame: Frame }) {
  const { ledger, date } = useAppStore();
  const { money, hidden } = useMoney();
  const router = useRouter();
  if (!ledger.goals.length) return frame(null, <Section index={0}><Card><Empty icon="flag-outline" title="No goals yet" detail="Save towards an emergency fund, school fees or a trip, and see how much to put away each month." action="Add a goal" onAction={() => router.push("/goal")} /></Card></Section>);
  const reached = ledger.goals.filter((goal) => !goalProgress(ledger, goal, date).left).length;
  return frame(<><T v="label" color="rgba(255,255,255,0.8)">Goals reached</T><T v="display" num color={colors.white}>{reached} of {ledger.goals.length}</T></>, <Section index={0} style={{ marginTop: 20, gap: 10 }}>{ledger.goals.map((goal) => {
    const progress = goalProgress(ledger, goal, date);
    const account = ledger.accounts.find(({ id }) => id === goal.accountId);
    return <Press key={goal.id} dim={0.8} accessibilityLabel={goal.name} onPress={() => router.push({ pathname: "/goal", params: { id: goal.id } })}><Card padded>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14 }}>
        <IconTile name={progress.left ? "flag-outline" : "trophy-outline"} color="#8B5CF6" tint="#F2EDFE" />
        <View style={{ flex: 1, minWidth: 0 }}><T v="row" bold numberOfLines={1}>{goal.name}</T><T v="meta" numberOfLines={1}>{goal.due ? "By " + displayDate(goal.due) : "No date"}{account ? " · " + account.name : ""}</T></View>
        <T v="heading" num>{hidden ? "••" : percent(progress.share)}</T>
      </View>
      <Bar share={progress.share} color="#8B5CF6" height={8} />
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 8 }}><T v="meta" num>{money(progress.saved)} of {money(goal.target)}</T>
        <T v="meta" num color={progress.left ? undefined : colors.success}>{!progress.left ? "Reached" : progress.monthly ? money(progress.monthly) + " a month" : money(progress.left) + " to go"}</T></View>
    </Card></Press>;
  })}</Section>);
}
