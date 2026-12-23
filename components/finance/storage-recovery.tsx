import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppStore } from "../../lib/AppStore";
import { pickBackup } from "../../lib/backup";
import type { Ledger } from "../../lib/ledger-schema";
import { validateLogin } from "../../lib/validation";
import { AuthField } from "../auth/AuthField";
import { Text } from "../Text";
import { Button, Card, Feedback, Heading, Input, useSave } from "./workspace";

export function StorageRecovery() {
  const { storageError, recover, retry } = useAppStore();
  const insets = useSafeAreaInsets();
  const [candidate, setCandidate] = useState<Ledger | null>(null);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const save = useSave();
  return <KeyboardAvoidingView className="flex-1 bg-[#F7F8FB]" behavior={Platform.OS === "ios" ? "padding" : undefined}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingHorizontal: 24, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }}>
      <Card padded>
        <Heading>Recover your data</Heading>
        <Feedback message={storageError} />
        {candidate ? <>
          <Text className="text-sm leading-5 text-muted">This backup will replace the unreadable copy with {candidate.accounts.length} accounts and {candidate.entries.length} ledger entries. Enter your local sign-in details to continue.</Text>
          <Input label="Email or phone" value={identifier} onChange={setIdentifier} icon="mail-outline" />
          <AuthField value={password} onChangeText={setPassword} placeholder="Local password" icon="password" secureTextEntry />
          <Button label={save.busy ? "Restoring…" : "Unlock and restore"} disabled={save.busy} onPress={() => void save.run(async () => {
            const errors = validateLogin(identifier, password);
            if (errors.identifier || errors.password) throw new Error(errors.identifier ?? errors.password);
            await recover(candidate, identifier, password);
          })} />
          <Button secondary label="Choose a different backup" disabled={save.busy} onPress={() => { setCandidate(null); setPassword(""); }} />
        </> : <>
          <Button label="Try loading again" disabled={save.busy} onPress={retry} />
          <Button secondary label="Choose a backup file" disabled={save.busy} onPress={() => void save.run(async () => setCandidate(await pickBackup()))} />
        </>}
        <Feedback message={save.error} />
      </Card>
    </ScrollView>
  </KeyboardAvoidingView>;
}
