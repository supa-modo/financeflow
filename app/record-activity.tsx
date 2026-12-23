import React from "react";
import { useLocalSearchParams } from "expo-router";
import { RouteSheet } from "../components/finance/route-sheet";
import { MovementForm } from "../components/finance/ledger-forms";

export default function RecordActivity() {
  const { accountId } = useLocalSearchParams<{ accountId?: string }>();
  return <RouteSheet title="Record activity">{(close) => <MovementForm initialAccount={accountId} close={close} />}</RouteSheet>;
}
