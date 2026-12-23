import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useAppStore } from "../lib/AppStore";
import { ACCOUNT_TYPE_ORDER, ACCOUNT_TYPES, verifiedLabel } from "../lib/finance";
import { project } from "../lib/ledger";
import { Button, Card, Empty, Heading, IconButton, Input, Row, Screen, Segments, useMoney } from "../components/finance/workspace";

export default function Accounts() {
  const router = useRouter();
  const { ledger, accounts, date } = useAppStore();
  const money = useMoney();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("active");
  const projection = project(ledger, date);
  const filtered = ledger.accounts.filter((account) => account.archived === (status === "inactive")
    && [account.name, account.provider, account.label, ACCOUNT_TYPES[account.type].label].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  return <Screen title="Accounts" subtitle="Balances across the places you keep money" tab="accounts"
    action={<IconButton icon="add" label="Add account" onPress={() => router.push("/add-account")} />}>
    <Input label="Find an account" value={query} onChange={setQuery} placeholder="Search by name, provider or label" icon="search-outline" />
    <Segments value={status} onChange={setStatus} options={[{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }]} />
    {filtered.length ? ACCOUNT_TYPE_ORDER.map((type) => {
      const group = filtered.filter((account) => account.type === type);
      if (!group.length) return null;
      return <View key={type} className="gap-2">
        <Heading>{ACCOUNT_TYPES[type].label}</Heading>
        <Card>{group.map((account, index) => {
          const active = accounts.find(({ id }) => id === account.id);
          return <Row key={account.id} icon={ACCOUNT_TYPES[account.type].icon} title={account.name}
            detail={[account.provider, account.label, active && verifiedLabel(active.lastVerifiedDaysAgo)].filter(Boolean).join(" · ")}
            value={money(projection.balances.get(account.id) ?? 0)} last={index === group.length - 1}
            onPress={() => router.push({ pathname: "/account", params: { id: account.id } })} />;
        })}</Card>
      </View>;
    }) : <Empty icon="wallet-outline" title={query ? "No matching accounts" : status === "inactive" ? "No inactive accounts" : "No accounts yet"}
      detail={query ? "Try searching by a different name or provider." : status === "inactive" ? "Inactivated accounts and their history appear here." : "Start with your M-Pesa, a bank account, an MMF or cash."}
      action={query || status === "inactive" ? undefined : "Add account"} onPress={() => router.push("/add-account")} />}
    <Button label="View all activity" secondary icon="list-outline" onPress={() => router.push("/activity")} />
  </Screen>;
}
