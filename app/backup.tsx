import React, { useState } from "react";
import { Platform } from "react-native";
import { useAppStore } from "../lib/AppStore";
import { backupText, pickBackup, saveExport } from "../lib/backup";
import { project } from "../lib/ledger";
import type { Ledger } from "../lib/ledger-schema";
import { Text } from "../components/Text";
import { Button, Card, Feedback, Heading, Row, Screen, Sheet, useSave } from "../components/finance/workspace";

function csvField(value: string | number) {
  const text = typeof value === "string" && /^[\s]*[=+@\-]/.test(value) ? "'" + value : String(value);
  return '"' + text.replace(/"/g, '""') + '"';
}

export default function Backup() {
  const { ledger, date, restore } = useAppStore();
  const save = useSave();
  const [candidate, setCandidate] = useState<Ledger | null>(null);
  const [message, setMessage] = useState("");
  return <Screen title="Backup & restore" subtitle="Manage your FinanceFlow data files">
    <Card padded>
      <Heading>Keep a copy of your data</Heading>
      <Text className="text-sm leading-5 text-muted">A JSON backup includes your accounts, check-ins, activity, bills and preferences. Your sign-in credentials stay on this device. Keep backup files private.</Text>
    </Card>
    <Card>
      <Row icon="download-outline" title="Export backup" detail={Platform.OS === "web" ? "Download a restorable JSON file." : "Choose Save to Files or another local destination."} onPress={() => void save.run(async () => {
        setMessage("");
        await saveExport("FinanceFlow-" + date + ".json", backupText(ledger), "application/json");
      })} />
      <Row icon="document-text-outline" title="Export activity as CSV" detail="Open your transaction history in a spreadsheet." onPress={() => void save.run(async () => {
        setMessage("");
        const accounts = new Map(ledger.accounts.map((account) => [account.id, account.name]));
        const rows = project(ledger, date).movements.map((item) => [item.date, item.title, item.kind, item.category, accounts.get(item.accountId) ?? "", item.toId ? accounts.get(item.toId) ?? "" : "", item.amount / 100, item.note]);
        const header = ["Date", "Title", "Type", "Category", "Account", "Destination", "Amount (KES)", "Note"];
        await saveExport("FinanceFlow-activity-" + date + ".csv", [header, ...rows].map((row) => row.map(csvField).join(",")).join("\r\n"), "text/csv");
      })} />
      <Row icon="cloud-upload-outline" title="Restore from backup" detail="Review a backup file before replacing local data." last onPress={() => void save.run(async () => {
        setMessage("");
        const restored = await pickBackup();
        if (restored) setCandidate(restored);
      })} />
    </Card>
    {!candidate ? <Feedback message={save.error} /> : null}
    <Feedback message={message} success />
    <Sheet open={Boolean(candidate)} title="Restore this backup?" close={() => { if (!save.busy) setCandidate(null); }}>
      <Text className="text-sm leading-5 text-muted">Restoring replaces the current data on this device with {candidate?.accounts.length ?? 0} accounts, {candidate?.entries.length ?? 0} ledger entries and {candidate?.bills.length ?? 0} bill schedules. Export the current data first if you need to keep it.</Text>
      <Feedback message={save.error} />
      <Button label={save.busy ? "Restoring…" : "Replace data and restore"} disabled={save.busy} onPress={() => void save.run(async () => {
        if (!candidate) return;
        await restore(candidate);
        setCandidate(null);
        setMessage("Backup restored successfully.");
      })} />
    </Sheet>
  </Screen>;
}
