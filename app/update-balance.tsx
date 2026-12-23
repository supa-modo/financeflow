import React from "react";
import { useLocalSearchParams } from "expo-router";
import { RouteSheet } from "../components/finance/route-sheet";
import { CheckInForm } from "../components/finance/ledger-forms";

export default function UpdateBalance() {
  const { accountId, snapshotId } = useLocalSearchParams<{ accountId?: string; snapshotId?: string }>();
  return <RouteSheet title={snapshotId ? "Review check-in" : "Update balance"} subtitle="Reconcile the balance with activity already recorded.">
    {(close) => <CheckInForm initialAccount={accountId} snapshotId={snapshotId} close={close} />}
  </RouteSheet>;
}
