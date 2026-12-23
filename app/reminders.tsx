import React from "react";
import { useRouter } from "expo-router";
import { useAppStore } from "../lib/AppStore";
import { displayDate } from "../lib/calendar";
import { billsNeedingAttention } from "../lib/bills";
import { BillRow } from "../components/finance/bill-rows";
import { Card, Empty, Heading, Row, Screen } from "../components/finance/workspace";

export default function Reminders() {
  const router = useRouter();
  const { ledger, accounts, date } = useAppStore();
  const items = billsNeedingAttention(ledger, date);
  const stale = accounts.filter((item) => item.lastVerifiedDaysAgo >= (ledger.profile.freshnessDays || 30));
  return <Screen title="Reminders" subtitle={"As of " + displayDate(date)}>
    {!items.length && !stale.length ? <Empty icon="notifications-outline" title="You’re up to date" detail="Overdue bills, bills due within seven days and stale balances will appear here." /> : null}
    {items.length ? <><Heading>Overdue and due this week</Heading><Card>{items.map((item, index) => <BillRow key={item.id} item={item} last={index === items.length - 1}
      onPress={() => router.push({ pathname: "/bill", params: { id: item.billId, due: item.due } })} />)}</Card></> : null}
    {stale.length ? <><Heading>Balance check-ins</Heading><Card>{stale.map((item, index) => <Row key={item.id} title={item.name} detail={item.lastVerifiedDaysAgo + " days since last check-in"}
      icon="time-outline" last={index === stale.length - 1} onPress={() => router.push({ pathname: "/update-balance", params: { accountId: item.id } })} />)}</Card></> : null}
  </Screen>;
}
