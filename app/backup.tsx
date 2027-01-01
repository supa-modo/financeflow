import React, { useState } from "react";
import { Platform } from "react-native";
import { Button, Card, Field, Row, Section, T } from "../components/ui/kit";
import { Page } from "../components/ui/screen";
import { withSkeleton } from "../components/ui/skeleton";
import { useSave } from "../components/ui/sheet";
import { useAppStore } from "../lib/AppStore";
import { saveExport } from "../lib/backup";
import { displayDate } from "../lib/calendar";
import { requireThat } from "../lib/ledger-schema";
import { toast } from "../lib/toast";
import { MIN_PASSWORD_LENGTH } from "../lib/validation";

function Backup() {
  const { ledger, images, date, makeBackup, checkPassword, dispatch } = useAppStore();
  const save = useSave();
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [different, setDifferent] = useState(false);
  const submit = () => save.run(async () => {
    requireThat(password.length >= MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters.`);
    // A typing mistake here would leave a file nobody can open.
    if (different) requireThat(password === again, "The two passwords do not match.");
    else requireThat(await checkPassword(password), "That is not your sign-in password.");
    await saveExport(`FinanceFlow-backup-${date}.json`, await makeBackup(password), "application/json");
    await dispatch({ type: "profile", updates: { lastBackup: date } });
    setPassword("");
    setAgain("");
    toast("Backup file ready");
  });
  return <Page title="Back up" error={save.error} footer={<Button icon="share-outline" label={Platform.OS === "web" ? "Download backup" : "Save or send backup"} busy={save.busy} disabled={!password} onPress={() => void submit()} />}>
    <Section style={{ marginTop: 4, gap: 12 }}>
      <T>Makes one file with everything in the app. Send it to another phone, open FinanceFlow there and choose Restore to continue where you left off.</T>
      <Card>
        <Row icon="wallet-outline" title="Accounts and logos" value={String(ledger.accounts.length)} valueDetail={Object.keys(images).length ? Object.keys(images).length + (Object.keys(images).length === 1 ? " picture" : " pictures") : undefined} />
        <Row tone="#12A150" icon="receipt-outline" title="Records" value={String(ledger.entries.length)} />
        <Row tone="#EA7317" icon="document-text-outline" title="Bills, budgets and goals" value={String(ledger.bills.length + ledger.budgets.length + ledger.goals.length)} />
        <Row tone="#0891B2" icon="time-outline" title="Last backup" value={ledger.profile.lastBackup ? displayDate(ledger.profile.lastBackup) : "Never"} last />
      </Card>
      <Card><Field label={different ? "Password for this backup" : "Your sign-in password"} secure value={password} onChangeText={setPassword} hint="The file is locked with this password. You need it to restore, and nobody can recover it for you." />
      {different ? <Field label="Password again" secure value={again} onChangeText={setAgain} /> : null}</Card>
      <Button small kind="plain" style={{ alignSelf: "center" }} label={different ? "Use my sign-in password" : "Use a different password"} onPress={() => { setDifferent(!different); save.clear(); }} />
    </Section>
  </Page>;
}

export default withSkeleton(Backup, "list");
