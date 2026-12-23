import React, { useState } from "react";
import { useAppStore } from "../lib/AppStore";
import { pickBackup } from "../lib/backup";
import { inspectBackup, openBackup, type BackupContent, type LockedBackup } from "../lib/backup-format";
import { dayOf, displayDate } from "../lib/calendar";
import { kes } from "../lib/finance";
import { trackedTotal } from "../lib/ledger";
import { requireThat } from "../lib/ledger-schema";
import { toast } from "../lib/toast";
import { MIN_PASSWORD_LENGTH } from "../lib/validation";
import { Button, Card, Field, Icon, IconTile, Notice, Row, T } from "./ui/kit";
import { colors } from "../lib/theme";
import { useSave } from "./ui/sheet";
import { View } from "react-native";

/** Choose a file, unlock it, look at what is inside, then replace what is on this phone. */
export function RestoreFlow({ onDone }: { onDone?: () => void }) {
  const { restore, identifier, ledger, date } = useAppStore();
  const save = useSave();
  const [file, setFile] = useState<LockedBackup | null>(null);
  const [content, setContent] = useState<BackupContent | null>(null);
  const [password, setPassword] = useState("");
  const [login, setLogin] = useState("");
  const needsLogin = Boolean(content && !identifier && !content.credential);
  const choose = () => save.run(async () => {
    const text = await pickBackup();
    if (text === null) return;
    const found = inspectBackup(text);
    setPassword("");
    setFile("locked" in found ? found.locked : null);
    setContent("content" in found ? found.content : null);
  });
  const finish = () => save.run(async () => {
    if (needsLogin) requireThat(login.length >= MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters.`);
    await restore(content!, login);
    toast("Backup restored");
    onDone?.();
  });

  if (content) return <View style={{ gap: 16 }}>
    <Card>
      <Row icon="person-outline" title="Profile" value={content.ledger.profile.name} />
      <Row icon="cash-outline" title="Total balance" value={kes(trackedTotal(content.ledger, date))} />
      <Row icon="wallet-outline" title="Accounts" value={String(content.ledger.accounts.length)} />
      <Row icon="receipt-outline" title="Records" value={String(content.ledger.entries.length)} valueDetail={content.ledger.entries.length ? "Latest " + displayDate(content.ledger.entries.reduce((last, entry) => (entry.date > last ? entry.date : last), "2000-01-01")) : undefined} />
      <Row icon="document-text-outline" title="Bills" value={String(content.ledger.bills.length)} last />
    </Card>
    {ledger.entries.length ? <Notice tone="amber" message={`This replaces what is on this phone now: ${ledger.accounts.length} accounts and ${ledger.entries.length} records.`} /> : null}
    {needsLogin ? <Field label="Choose a password for this phone" secure value={login} onChangeText={setLogin} hint="This older backup has no sign-in details in it." /> : null}
    {!identifier && content.credential ? <T v="meta">Sign in on this phone with the same password as before.</T> : null}
    <Notice message={save.error} />
    <Button label="Restore this backup" busy={save.busy} onPress={() => void finish()} />
    <Button kind="plain" label="Choose another file" disabled={save.busy} onPress={() => void choose()} />
  </View>;

  if (file) return <View style={{ gap: 16 }}>
    <Card padded style={{ flexDirection: "row", alignItems: "center", gap: 12 }}><IconTile name="lock-closed-outline" /><View style={{ flex: 1 }}><T v="row">FinanceFlow backup</T><T v="meta">Made on {displayDate(dayOf(Date.parse(file.exportedAt) || Date.now()))}</T></View><Icon name="checkmark-circle" color={colors.success} /></Card>
    <Field label="Backup password" secure value={password} onChangeText={setPassword} hint="The password you typed when you made this backup" />
    <Notice message={save.error} />
    <Button label="Open backup" busy={save.busy} disabled={!password} onPress={() => void save.run(async () => setContent(await openBackup(file, password)))} />
    <Button kind="plain" label="Choose another file" disabled={save.busy} onPress={() => void choose()} />
  </View>;

  return <View style={{ gap: 16 }}>
    <T>Choose the FinanceFlow backup file that you saved or received. You can check what is inside before anything changes.</T>
    <Notice message={save.error} />
    <Button icon="folder-open-outline" label="Choose backup file" busy={save.busy} onPress={() => void choose()} />
  </View>;
}
