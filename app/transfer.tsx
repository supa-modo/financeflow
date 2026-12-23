import React from "react";
import { useLocalSearchParams } from "expo-router";
import { RouteSheet } from "../components/finance/route-sheet";
import { MovementForm } from "../components/finance/ledger-forms";

export default function Transfer() {
  const { accountId } = useLocalSearchParams<{ accountId?: string }>();
  return <RouteSheet title="Record transfer" subtitle="Log a transfer you made between your own accounts.">{(close) => <MovementForm initialAccount={accountId} transfer close={close} />}</RouteSheet>;
}
